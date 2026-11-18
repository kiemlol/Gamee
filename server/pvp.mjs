import { HEROES } from '../dist/src/data/heroes.js';
import { FRAME_RE, packLog, unpackLog } from '../dist/src/game/pvp_input.js';

const copy = value => structuredClone(value);
const reply = (data, status = 200) => ({ status, data });
const fail = (code, error, status = 400) => reply({ ok: false, code, error }, status);
const other = side => side === 'blue' ? 'red' : 'blue';
const MAX_TICKS = 20000;
const userView = user => ({id:user.id,level:'player',code:user.code,charges:user.charges||[],atCharges:user.atCharges||[],blocked:user.blocked||[]});
const userKey = id => 'pvp:user:' + id;
const matchKey = id => 'pvp:match:' + id;
const freshUser = id => ({ id, name: id, heroId: null, team: [], score: 1000, weekWins: 0, weekLosses: 0, history: [], notices: [], replays: [], bp: false });

/** Independent rank arena. Results require matching reports for live matches;
 * this relay does not claim the original service's authoritative anti-cheat. */
export function createPvpService({ store, now = Date.now }) {
  let tail = Promise.resolve();
  const serial = fn => { const run = tail.then(fn, fn); tail = run.catch(() => {}); return run; };
  const loadUser = async id => (await store.get(userKey(id))) || freshUser(id);
  async function mutate(key, initial, change) {
    for (let i = 0; i < 12; i++) {
      const before = await store.get(key);
      const next = copy(before ?? initial);
      const result = await change(next);
      if (result?.stop) return result.value;
      if (await store.compareAndSet(key, before ?? null, next)) return result;
    }
    throw new Error('PvP state conflict; retry request');
  }
  async function publicState(user) {
    const p = await loadUser(user.id);
    const queue = (await store.get('pvp:queue')) || {};
    return { ...p, history: undefined, replays: undefined, notices: p.notices, penalties: [], unseen: p.notices.filter(x => !x.seen).length,
      searching: queue[user.id]?.mode || null, replayLimit: p.bp ? 5 : 1,
      team: p.team.map(h => h.heroId), teamBuilds: p.team, power: p.team.reduce((n,h) => n + (h.build?.level || 1) * 100, 0) };
  }
  function sideOf(m, user) { return m.blue.id === user.id ? 'blue' : m.red.id === user.id ? 'red' : null; }
  function payload(m, user) {
    const side = sideOf(m, user);
    return { ok: true, status: 'matched', match: { id: m.id, token: m.tokens[side], side, mode: m.mode, kind: m.kind, seed: m.seed, at: m.at, host: 'blue' }, blue: m.blue, red: m.red, serverTime: now() };
  }
  function participant(p) { return { id: p.id, name: p.name || p.id, heroId: p.heroId, score: p.score, team: copy(p.team), bot: false }; }
  async function makeMatch(a, b, kind = 'live', fixedId = null) {
    const id = fixedId || crypto.randomUUID();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const m = { id, mode: 'rank', kind, seed, at: now(), status: 'fighting', blue: participant(a), red: participant(b), tokens: { blue: crypto.randomUUID(), red: crypto.randomUUID() }, frames: { blue: [], red: [] }, seen: {blue: now(), red: now()}, lags: {}, reports: {} };
    await store.set(matchKey(id), m);
    for (const side of kind === 'live' ? ['blue','red'] : ['blue']) {
      const accountKey = 'user:' + m[side].id.toLowerCase();
      if (await store.get(accountKey)) await mutate(accountKey, null, account => {
        account.atCharges ||= [];
        if (!account.atCharges.some(c=>c.id===id)) account.atCharges.push({id,n:1});
      });
    }
    return m;
  }
  async function search(user, mode) {
    const p = await loadUser(user.id);
    if (!p.team.length) return fail('noteam', 'Upload a team first.');
    let found = null;
    await mutate('pvp:queue', {}, q => {
      found = null;
      for (const id of Object.keys(q)) if (!q[id].matchId && now() - q[id].since > 120000) delete q[id];
      if (q[user.id]?.matchId) { found = { id: q[user.id].matchId }; return { stop: true, value: null }; }
      const candidate = Object.keys(q).find(id => id !== user.id && q[id].mode === mode && !q[id].matchId);
      if (candidate) {
        const id = crypto.randomUUID();
        q[user.id] = { mode, since: now(), matchId: id };
        q[candidate] = { ...q[candidate], matchId: id };
        found = { id, candidate };
      } else q[user.id] = { mode, since: q[user.id]?.since || now() };
    });
    if (found?.candidate) {
      const b = await loadUser(found.candidate);
      const m = await makeMatch(p, b, 'live', found.id);
      return reply(payload(m, user));
    }
    if (found) {
      const m = await store.get(matchKey(found.id));
      if (m?.status === 'fighting') return reply(payload(m, user));
    }
    return reply({ ok: true, status: 'waiting', elapsed: 0, mode, serverTime: now() });
  }
  async function finish(m, winner, reason = 'report') {
    if (m.status === 'done') return m;
    m.status = 'done'; m.result = { winner, reason, fightT: m.reports.blue?.fightT || m.reports.red?.fightT || 0 }; m.doneAt = now();
    m.replayId = m.id;
    for (const side of ['blue', 'red']) {
      const owner = m[side].id, opp = m[other(side)];
      await mutate(userKey(owner), freshUser(owner), p => {
        const previous = p.history.find(h => h.id === m.id);
        if (previous) { m.outcomes ||= {}; m.outcomes[side] = copy(previous.outcome); return { stop: true, value: null }; }
        const won = winner === side, delta = won ? 25 : -20, before = p.score;
        p.score = Math.max(0, p.score + delta); if (won) p.weekWins++; else p.weekLosses++;
        const entry = { id: m.id, at: now(), kind: m.kind, mode: m.mode, result: won ? 'win' : 'lose', delta, replay: m.id,
          opp: { id: opp.id, name: opp.name, heroId: opp.heroId, team: opp.team.filter(h => !h.summon).map(h => h.heroId) }, my: p.team.filter(h => !h.summon).map(h => h.heroId), role: side === 'blue' ? 'attack' : 'defend' };
        p.history.unshift(entry); p.history = p.history.slice(0, 100);
        if (side === 'red') { p.notices.unshift({ ...entry, by: m.blue.name, byId: m.blue.id, byHero: m.blue.heroId, byTeam: m.blue.team.map(h => h.heroId) }); p.notices = p.notices.slice(0, 100); }
        p.replays.unshift(m.id); p.replays = p.replays.slice(0, p.bp ? 5 : 1);
        m.outcomes ||= {};
        m.outcomes[side] = { result: won ? 'win' : 'lose', mode: m.mode, reason, scoreBefore: before, scoreAfter: p.score, delta, opponent: opp.name, replayId: m.id };
        entry.outcome = copy(m.outcomes[side]);
      });
    }
    if (m.outcomes) for (const side of ['blue', 'red']) if (m.outcomes[side]) m.outcomes[side].oppScoreAfter = (await loadUser(m[other(side)].id)).score;
    await mutate('pvp:queue', {}, q => { for (const side of ['blue','red']) if(q[m[side].id]?.matchId === m.id) delete q[m[side].id]; });
    return m;
  }
  async function getMatch(id, user, token) {
    const m = await store.get(matchKey(id || ''));
    if (!m || !sideOf(m, user)) return null;
    if (token !== undefined && token !== m.tokens[sideOf(m, user)]) return null;
    return m;
  }
  async function handle(path, method, body = {}, user, url = new URL('http://localhost' + path)) {
    if (!path.startsWith('/api/pvp/')) return null;
    if (!user?.id) return fail('unauthorized', 'Sign in first.', 401);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('badrequest','Expected a JSON object.');
    return serial(async () => {
      const p = await loadUser(user.id);
      if (path === '/api/pvp/team' && method === 'POST') {
        if (!Array.isArray(body.team) || !body.team.length || body.team.length > 15 || (body.summons?.length || 0) > 12) return fail('badteam', 'A team needs 1–15 heroes and at most 12 summons.');
        const entries = body.team.concat((body.summons || []).map(h => ({...h,summon:true})));
        if (new Set(body.team.map(h=>h?.heroId)).size !== body.team.length) return fail('badteam','A hero may appear only once in the main team.');
        if (entries.some(h => !h || !HEROES[h.heroId] || typeof h.build !== 'object' || !Number.isFinite(+h.build.level) || +h.build.level < 1 || +h.build.level > 60)) return fail('badteam','Unknown hero or invalid build level.');
        p.team = copy(entries); p.name = String(body.profile?.name || user.id).slice(0,40); p.heroId = body.profile?.heroId || entries[0].heroId; p.bp = !!body.bp;
        await store.set(userKey(user.id),p);
        const registry = await store.get('pvp:players') || [];
        if(!registry.includes(user.id)) await mutate('pvp:players',[],ids=>{if(!ids.includes(user.id))ids.push(user.id);});
        return reply({ok:true,user:userView(user),pvp:await publicState(user),serverTime:now()});
      }
      if(path === '/api/pvp/board' && method === 'GET') {
        const ids = await store.get('pvp:players') || [];
        const players = await Promise.all(ids.map(loadUser));
        const rows = players.sort((a,b)=>b.score-a.score).slice(0,30).map((v,i)=>({id:v.id,name:v.name,heroId:v.heroId,score:v.score,pos:i+1,me:v.id===user.id,shieldMs:0}));
        const q=await store.get('pvp:queue')||{};
        return reply({ok:true,rows,feed:[],searching:Object.values(q).filter(x=>!x.matchId).length,serverTime:now()});
      }
      if(path === '/api/pvp/player' && method === 'GET') {
        const target=await store.get(userKey(url.searchParams.get('id')||''));
        return target?reply({ok:true,player:participant(target)}):fail('notfound','Player not found.',404);
      }
      if(path === '/api/pvp/search' && method === 'POST') {
        if(body.mode && body.mode!=='rank')return fail('mode_off','Hardcore is disabled on this independent server.',503);
        if(!Number.isFinite(+body.at)||+body.at<1)return fail('noat','ATpower is required.');
        return search(user,'rank');
      }
      if(path === '/api/pvp/search' && method === 'GET') {
        const q=await store.get('pvp:queue')||{},item=q[user.id];
        if(item?.matchId){const m=await getMatch(item.matchId,user);if(m?.status==='fighting')return reply(payload(m,user));}
        return reply({ok:true,status:item?'waiting':'idle',elapsed:item?now()-item.since:0,mode:item?.mode,serverTime:now()});
      }
      if(path === '/api/pvp/search/cancel' && method === 'POST') {
        const q=await store.get('pvp:queue')||{};
        if(q[user.id]?.matchId){const m=await getMatch(q[user.id].matchId,user);if(m?.status==='fighting')return reply(payload(m,user));}
        await mutate('pvp:queue',{},q=>{delete q[user.id];});return reply({ok:true,status:'idle'});
      }
      if(path === '/api/pvp/revenge' && method === 'POST') {
        if(body.mode && body.mode!=='rank')return fail('mode_off','Hardcore is disabled.',503);
        if(+body.at<1)return fail('noat','ATpower is required.');
        const ref=p.history.find(h=>h.id===body.ref&&h.result==='lose'&&h.opp.id===body.target&&!h.revenged);
        const target=await store.get(userKey(body.target||''));
        if(!ref||!target||!p.team.length||!target.team.length)return fail('revenge_invalid','A valid unavenged loss and both teams are required.');
        ref.revenged=true;await store.set(userKey(user.id),p);
        const m=await makeMatch(p,target,'revenge');return reply(payload(m,user));
      }
      if(path === '/api/pvp/history' && method==='GET')return reply({ok:true,history:p.history,notices:p.notices});
      if(path === '/api/pvp/ack' && method==='POST'){if(body.notices){p.notices.forEach(n=>n.seen=true);await store.set(userKey(user.id),p);}return reply({ok:true,user:userView(user),pvp:await publicState(user)});}
      if(path === '/api/pvp/at/ack' && method==='POST') {
        const ids = new Set(Array.isArray(body.ids) ? body.ids : []), key = 'user:' + user.id.toLowerCase();
        if (await store.get(key)) await mutate(key,user,account=>{account.atCharges=(account.atCharges||[]).filter(c=>!ids.has(c.id));});
        return reply({ok:true,user:userView(await store.get(key)||user),pvp:await publicState(user)});
      }
      if(path === '/api/pvp/replays' && method==='GET') {
        const matches=await Promise.all(p.replays.map(id=>store.get(matchKey(id))));
        const compact=s=>({...s,team:s.team.map(h=>h.heroId)});
        return reply({ok:true,bp:p.bp,limit:p.bp?5:1,replays:matches.filter(Boolean).map(m=>({id:m.id,at:m.at,mode:m.mode,kind:m.kind,side:sideOf(m,user),blue:compact(m.blue),red:compact(m.red),result:m.result}))});
      }
      if(path === '/api/pvp/replay' && method==='GET') {
        const id=url.searchParams.get('id');if(!p.replays.includes(id))return fail('notfound','Replay not found.',404);
        const m=await getMatch(id,user);if(!m)return fail('notfound','Replay not found.',404);
        return reply({ok:true,side:sideOf(m,user),replay:{id:m.id,v:5,at:m.at,kind:m.kind,mode:m.mode,seed:m.seed,blue:m.blue,red:m.red,result:m.result,inputs:{blue:packLog(m.frames.blue),...(m.kind==='live'?{red:packLog(m.frames.red)}:{})}}});
      }
      if(path === '/api/pvp/match' && method==='GET') {
        let m=await getMatch(url.searchParams.get('id'),user);if(!m)return fail('notfound','Match not found.',404);
        const side=sideOf(m,user),opp=other(side);
        if(m.status!=='done'&&m.kind==='live'&&now()-m.seen[opp]>30000&&now()-m.seen[side]<10000){await mutate(matchKey(m.id),m,async next=>{await finish(next,side,'left');});m=await getMatch(m.id,user);}
        return reply({ok:true,status:m.status,oppFresh:now()-m.seen[opp]<10000,outcome:m.outcomes?.[side]||null,pvp:await publicState(user)});
      }
      if(path === '/api/pvp/input' && method==='POST') {
        const m=await getMatch(body.id,user,body.token);if(!m)return fail('notfound','Match or token not found.',404);
        if(!Array.isArray(body.frames)||body.frames.length>600||body.frames.some(f=>typeof f!=='string'||!FRAME_RE.test(f))||!Number.isInteger(body.from)||body.from<0||!Number.isInteger(body.have)||body.have<0)return fail('badframes','Invalid frame batch.');
        const side=sideOf(m,user),opp=other(side);
        await mutate(matchKey(m.id),m,next=>{
          const frames=next.frames[side];
          if(body.from<=frames.length){for(let i=Math.max(0,frames.length-body.from);i<body.frames.length&&frames.length<MAX_TICKS;i++)frames.push(body.frames[i]);}
          next.seen[side]=now();next.lags[side]=Math.min(10000,Math.max(0,+body.lag||0));
        });
        const updated=await getMatch(m.id,user);
        return reply({ok:true,mine:updated.frames[side].length,from:body.have,opp:updated.frames[opp].slice(body.have,body.have+600),lag:updated.lags[opp]||0,status:updated.status});
      }
      if(path === '/api/pvp/result' && method==='POST') {
        let m=await getMatch(body.id,user,body.token);if(!m)return fail('notfound','Match or token not found.',404);
        const side=sideOf(m,user);
        if(m.status==='done')return reply({ok:true,outcome:m.outcomes?.[side],pvp:await publicState(user)});
        if(body.result!=='forfeit'&&(!['blue','red'].includes(body.winner)||!Number.isFinite(body.fightT)||body.fightT<0||body.fightT>600))return fail('badresult','Invalid battle result.');
        if(body.inputs?.blue && !unpackLog(body.inputs.blue,MAX_TICKS))return fail('badframes','Invalid replay input log.');
        await mutate(matchKey(m.id),m,async next=>{
          if(next.status==='done')return;
          if(body.result==='forfeit'){await finish(next,other(side),'forfeit');return;}
          next.reports[side]={winner:body.winner,fightT:body.fightT,ticks:Math.min(MAX_TICKS,+body.ticks||0)};
          if(next.kind!=='live'){if(body.inputs?.blue)next.frames.blue=unpackLog(body.inputs.blue,MAX_TICKS);await finish(next,body.winner);}
          else if(next.reports.blue&&next.reports.red&&next.reports.blue.winner===next.reports.red.winner)await finish(next,body.winner);
        });
        m=await getMatch(m.id,user);
        return reply({ok:true,pending:m.status!=='done',outcome:m.outcomes?.[side]||null,pvp:await publicState(user)});
      }
      return fail('not_implemented','This PvP route or method is not implemented.',501);
    });
  }
  return {handle,publicState};
}
