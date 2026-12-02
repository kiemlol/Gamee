// Independent backend reconstructed from the publicly shipped client contracts.
// No production credentials, database, or private server implementation is used.
const encoder = new TextEncoder();
const json = (value, status = 200, headers = {}) => new Response(JSON.stringify({ serverTime: Date.now(), ...value }), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
const fail = (error, status = 400, extra = {}) => json({ ok: false, error, ...extra }, status);
const copy = (v) => JSON.parse(JSON.stringify(v));
const hex = (a) => [...a].map((n) => n.toString(16).padStart(2, '0')).join('');
const random = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const LOCAL_KEYS = new Set(['account', 'settings', 'ban', 'cloudOwner', 'cloudRev', 'cloudDirty', 'cloudWipe']);
const active = (save, pid) => (save?.profiles || []).find((p) => p.id === (pid || save.activeProfile));

async function passwordHash(password, salt, iterations = 100000) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: encoder.encode(salt), iterations, hash: 'SHA-256' }, key, 256)));
}
function same(a, b) { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let n = 0; for (let i = 0; i < a.length; i++) n |= a.charCodeAt(i) ^ b.charCodeAt(i); return n === 0; }
function userView(u) { return { id: u.id, level: 'player', guest: !!u.guest, code: u.code, createdAt: u.createdAt, charges: u.charges || [], atCharges: u.atCharges || [], blocked: u.blocked || [] }; }
function pvpView(record) { return { score: record?.score || 0, wins: record?.wins || 0, losses: record?.losses || 0, shieldUntil: 0, penalties: [], unseen: 0, searching: null, bp: false }; }
function cookie(token, request, maxAge = SESSION_MS / 1000) { return `samkok_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`; }
function cleanSave(input, userId) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !Array.isArray(input.profiles) || input.profiles.length > 8) throw new Error('Invalid save: profiles must be an array of at most 8 adventurers');
  const value = copy(input);
  for (const key of LOCAL_KEYS) delete value[key];
  const seen = new Set();
  for (const p of value.profiles) {
    if (!p || typeof p.id !== 'string' || !p.id || p.id.length > 128 || seen.has(p.id)) throw new Error('Invalid adventurer ID');
    seen.add(p.id); p.account = userId;
    p.name = String(p.name || 'Adventurer').slice(0, 40);
    for (const field of ['gold', 'stars', 'exp']) if (p[field] != null) p[field] = Math.max(0, Math.min(1e12, Math.floor(Number(p[field]) || 0)));
  }
  if (value.activeProfile && !seen.has(value.activeProfile)) value.activeProfile = value.profiles[0]?.id || null;
  return value;
}

/**
 * store: async get/set/delete/list(prefix)->[{key,value}], compareAndSet(key,prior,next)->bool.
 * runAct: async ({save,pid,name,args,now})->{save,result,tape,now}.
 * publish: optional (userId|null,message) for websocket notifications.
 */
export function createApiHandler({ store, runAct, runEconomy, runMarket, prepareMailAttachments, pvpService, worldEvents, publish = () => {} }) {
  const locks = new Map();
  const attempts = new Map();
  const serial = async (key, fn) => {
    const previous = locks.get(key) || Promise.resolve();
    let release; const current = new Promise((r) => { release = r; }); locks.set(key, current);
    await previous; try { return await fn(); } finally { release(); if (locks.get(key) === current) locks.delete(key); }
  };
  const authenticate = async (request) => {
    const bearer = request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
    const token = bearer || request.headers.get('Cookie')?.match(/(?:^|;\s*)samkok_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    if (!token) return null;
    const session = await store.get(`session:${token}`);
    if (!session || session.expiresAt <= Date.now()) return null;
    const user = await store.get(`user:${session.userId}`);
    return user ? { user, token } : null;
  };
  const sessionResult = async (u, request) => {
    const token = random(); await store.set(`session:${token}`, { userId: u.key, expiresAt: Date.now() + SESSION_MS });
    const pv = pvpService ? await pvpService.publicState(u) : pvpView(await store.get(`pvp:${u.key}`));
    return json({ ok: true, token, user: userView(u), pvp: pv, googleLogin: false }, 200, { 'Set-Cookie': cookie(token, request) });
  };
  const authLimited = (request, id) => {
    const key = `${request.headers.get('cf-connecting-ip') || 'local'}:${id}`;
    const now = Date.now(), old = attempts.get(key); const item = old && old.until > now ? old : { count: 0, until: now + 60000 };
    item.count++; attempts.set(key, item);
    if (attempts.size > 10000) for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
    return item.count > 30;
  };
  const saveRecord = async (key) => await store.get(`save:${key}`) || { rev: 0, wipe: 0, save: null, sids: [] };
  const boardRows = async (me, type) => {
    const saves = await store.list('save:');
    const rows = [];
    for (const row of saves) {
      const key = row.key.slice(5), s = row.value.save, p = active(s);
      if (!p) continue;
      const u = await store.get(`user:${key}`), pv = await store.get(`pvp:${key}`) || {}, h = await store.get(`hunt:${key}`) || {};
      rows.push({ id: u?.id || key, name: p.name, heroId: p.heroId, level: p.level || 1, score: pv.score || 0, wins: pv.wins || 0, hunt: h.wins || 0, huntTotal: h.wins || 0, hunterPts: h.points || 0, hasTeam: !!pv.team?.length, me: key === me, shieldMs: 0 });
    }
    const field = type === 'hunt' ? 'hunt' : type === 'wins' ? 'wins' : 'score';
    rows.sort((a, b) => b[field] - a[field] || a.id.localeCompare(b.id));
    rows.forEach((r, i) => { r.pos = i + 1; }); return rows;
  };

  async function handle(request) {
    const url = new URL(request.url), path = url.pathname, method = request.method;
    if (path === '/api/health') return json({ ok: true, service: 'samkok-independent-server', version: 1, storage: 'persistent', capabilities: ['accounts', 'cloud-save', 'server-actions', 'run-tickets', 'leaderboard', 'text-mail', 'chat'] });
    if (path === '/auth/google') return Response.redirect(`${url.origin}/#gerr=off`, 302);
    if (path === '/auth/google/claim') return fail('Google OAuth is not configured on this independent server', 501, { code: 'off' });
    if (!path.startsWith('/api/')) return fail('Not found', 404);
    if (!['GET', 'POST', 'HEAD'].includes(method)) return fail('Method not allowed', 405);
    if (method === 'POST' && request.headers.get('Origin') && request.headers.get('Origin') !== url.origin) return fail('Cross-origin writes are not permitted', 403);
    let body = {};
    if (method === 'POST') {
      const raw = await request.text();
      if (raw.length > 8 * 1024 * 1024) return fail('Request is too large', 413);
      try { body = raw ? JSON.parse(raw) : {}; } catch { return fail('Invalid JSON'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('JSON object required');
    }
    if (path === '/api/guest') {
      if (method !== 'POST') return fail('POST required', 405);
      const existing = await authenticate(request);
      if (existing) {
        const pv = pvpService ? await pvpService.publicState(existing.user) : pvpView(await store.get(`pvp:${existing.user.key}`));
        return json({ ok: true, token: existing.token, user: userView(existing.user), pvp: pv, googleLogin: false });
      }
      if (authLimited(request, 'guest')) return fail('Too many attempts. Try again in one minute.', 429);
      const id = 'Guest_' + random(5), key = id.toLowerCase(), alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code;
      do { code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => alphabet[n % alphabet.length]).join(''); } while (await store.get(`code:${code}`));
      const user = { key, id, guest: true, code, createdAt: Date.now(), charges: [], blocked: [] };
      if (!await store.compareAndSet(`user:${key}`, null, user)) return fail('Please retry guest creation', 409);
      await store.set(`code:${code}`, key);
      return sessionResult(user, request);
    }
    if (path === '/api/register' || path === '/api/login') {
      if (method !== 'POST') return fail('POST required', 405);
      const id = String(body.id || '').trim(), key = id.toLowerCase(), password = String(body.password || '');
      if (!/^[A-Za-z0-9_]{3,16}$/.test(id) || password.length < 6 || password.length > 72) return fail('ID: 3–16 letters, numbers or _. Password: 6–72 characters.');
      if (authLimited(request, key)) return fail('Too many attempts. Try again in one minute.', 429);
      if (path === '/api/register') {
        const salt = random(16), hash = await passwordHash(password, salt), alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code;
        do { code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => alphabet[n % alphabet.length]).join(''); } while (await store.get(`code:${code}`));
        const user = { key, id, salt, hash, iterations: 100000, code, createdAt: Date.now(), charges: [], blocked: [] };
        if (!await store.compareAndSet(`user:${key}`, null, user)) return fail('This Player ID is already registered', 409);
        await store.set(`code:${code}`, key); return sessionResult(user, request);
      }
      const user = await store.get(`user:${key}`);
      const hash = await passwordHash(password, user?.salt || 'nonexistent-account-salt', user?.iterations || 100000);
      if (!user || !same(hash, user.hash)) return fail('Wrong ID or password', 401);
      return sessionResult(user, request);
    }
    if (path === '/api/announce') return json({ ok: true, lines: [], list: [], text: 'Independent Samkok server — your account and progress belong to this installation.' });
    const auth = await authenticate(request);
    if (!auth) return fail('Not logged in', 401, { googleLogin: false });
    const { user, token } = auth, key = user.key;
    if (path === '/api/me') return json({ ok: true, user: userView(user), pvp: pvpService ? await pvpService.publicState(user) : pvpView(await store.get(`pvp:${key}`)), googleLogin: false });
    if (path === '/api/logout' && method === 'POST') { await store.delete(`session:${token}`); return json({ ok: true }, 200, { 'Set-Cookie': cookie('', request, 0) }); }
    if (path === '/api/save' && method === 'GET') { const r = await saveRecord(key); return json({ ok: true, save: r.save, rev: r.rev, wipe: r.wipe }); }
    if (path === '/api/save' && method === 'POST') return serial(key, async () => {
      const before = await store.get(`save:${key}`), r = before || { rev: 0, wipe: 0, save: null, sids: [] };
      const sid = String(body.sid || '').slice(0, 128);
      if (sid && r.sids?.includes(sid)) return json({ ok: true, rev: r.rev, duplicate: true });
      if (+body.rev !== r.rev || (+body.wipe || 0) !== r.wipe) return fail('Save changed on another session. Reload this page.', 409, { rev: r.rev, wipe: r.wipe });
      let save; try { save = cleanSave(body.save, user.id); } catch (e) { return fail(e.message); }
      const next = { ...r, rev: r.rev + 1, save, sids: sid ? [...(r.sids || []).slice(-31), sid] : r.sids || [], updatedAt: Date.now() };
      if (!await store.compareAndSet(`save:${key}`, before, next)) return fail('Save changed while it was being sent. Reload and try again.', 409);
      return json({ ok: true, rev: next.rev, wipe: next.wipe });
    });
    if (path === '/api/act' && method === 'POST') return serial(key, async () => {
      if (!runAct) return fail('Server action runtime is unavailable', 503);
      const before = await store.get(`save:${key}`), r = before || { rev: 0, save: null };
      if (!r.save || !active(r.save, body.pid)) return fail('Save your adventurer before using an action', 409);
      if (+body.rev !== r.rev) return fail('Save revision changed. Save and try again.', 409);
      try {
        const result = await runAct({ save: copy(r.save), pid: body.pid, name: String(body.act), args: body.args || {}, now: Date.now() });
        if (!result || !result.tape || !result.save) return fail('Invalid action runtime result', 500);
        if (!await store.compareAndSet(`save:${key}`, before, { ...r, save: result.save, updatedAt: Date.now() })) return fail('Save changed during action. Try again.', 409);
        return json({ ok: true, tape: result.tape, now: result.now, result: result.result });
      } catch (e) { return fail(e.message || 'Action failed', e.code === 'unknown_act' ? 400 : 503); }
    });
    if (path === '/api/run/start' && method === 'POST') return serial(key, async () => {
      const before = await store.get(`save:${key}`), r = before && copy(before), p = active(r?.save, body.pid);
      if (!p) return fail('No saved adventurer', 409);
      if (!['march', 'story', 'hunt', 'expedition'].includes(body.kind)) return fail('Unknown run kind');
      const cost = Math.max(1, Math.min(10, Math.floor(+body.cost || 1))), now = Date.now();
      const stamina = p.stamina || { cur: 20, max: 20, last: now };
      if (stamina.cur < stamina.max) { const n = Math.max(0, Math.floor((now - stamina.last) / 3600000)); stamina.cur = Math.min(stamina.max, stamina.cur + n); if (n) stamina.last += n * 3600000; }
      if (stamina.cur < cost) return fail('Not enough Stamina', 402, { stamina });
      if (stamina.cur >= stamina.max) stamina.last = now;
      stamina.cur -= cost; p.stamina = stamina;
      const ticket = random(16);
      if (!await store.compareAndSet(`save:${key}`, before, r)) return fail('Save changed. Try again.', 409);
      await store.set(`run:${key}:${ticket}`, { pid: p.id, kind: body.kind, boss: body.boss || null, startedAt: now, cost });
      return json({ ok: true, ticket, stamina });
    });
    if (['/api/gacha/pull', '/api/gacha/exchange', '/api/trait/reroll'].includes(path) && method === 'POST') return serial(key, async () => {
      if (!runEconomy) return fail('Economy runtime is unavailable', 503);
      if (path === '/api/gacha/pull' && ![1, 10].includes(body.n)) return fail('Choose a single pull or 10 pulls');
      if (path === '/api/gacha/exchange' && (!['SSR', 'SS', 'A'].includes(body.tier) || typeof body.id !== 'string')) return fail('Invalid ticket exchange');
      if (path === '/api/trait/reroll' && (![0, 1, 2].includes(body.slot) || typeof body.hero !== 'string')) return fail('Invalid trait slot');
      const nonce = path === '/api/gacha/pull' ? String(body.nonce || '') : '';
      if (path === '/api/gacha/pull' && (!nonce || nonce.length > 160)) return fail('A unique pull nonce is required');
      const before = await store.get(`save:${key}`), r = before || { rev: 0, save: null };
      if (nonce && r.economy?.[nonce]) return json(r.economy[nonce]);
      if (!active(r.save, body.pid)) return fail('Save your adventurer first', 409);
      const result = await runEconomy({ save: copy(r.save), pid: body.pid, path, body, now: Date.now() });
      if (!result.payload.ok) return fail(result.payload.msg || 'Economy action refused', 400, { reason: result.payload.reason });
      const economy = { ...(r.economy || {}) };
      if (nonce) { economy[nonce] = result.payload; for (const old of Object.keys(economy).slice(0, -32)) delete economy[old]; }
      if (!await store.compareAndSet(`save:${key}`, before, { ...r, save: result.save, economy, updatedAt: Date.now() })) return fail('Save changed during this action. Try again.', 409);
      return json(result.payload);
    });
    if (path === '/api/market' && method === 'POST') {
      if (!runMarket) return fail('Shared market trading is not yet implemented on this server', 501, { reason: 'unsupported' });
      return runMarket({ key, user, body, store });
    }
    if (pvpService && path.startsWith('/api/pvp/')) {
      const result = await pvpService.handle(path, method, body, user, url);
      if (result) return json(result.data, result.status || 200);
    }
    if (path === '/api/pvp/team' && method === 'POST') {
      if (!Array.isArray(body.team) || body.team.length > 12) return fail('Invalid team');
      const r = await store.get(`pvp:${key}`) || {}; await store.set(`pvp:${key}`, { ...r, team: body.team, profile: body.profile, summons: body.summons || [], updatedAt: Date.now() });
      return json({ ok: true, user: userView(user), pvp: pvpView(r) });
    }
    if (path === '/api/pvp/board') { const rows = await boardRows(key, url.searchParams.get('type')); return json({ ok: true, rows: rows.slice(0, 100), me: rows.find((r) => r.me) || null, feed: [], searching: 0, lastWeek: null }); }
    if (path === '/api/hunt/win' && method === 'POST') { const r = await store.get(`hunt:${key}`) || {}; await store.set(`hunt:${key}`, { ...r, wins: (r.wins || 0) + 1 }); return json({ ok: true }); }
    if (path === '/api/hunt/rank' && method === 'POST') { const r = await store.get(`hunt:${key}`) || {}; await store.set(`hunt:${key}`, { ...r, points: Math.max(r.points || 0, Math.min(1e9, +body.pts || 0)) }); return json({ ok: true }); }
    if (path === '/api/pvp/player') { const name = String(url.searchParams.get('id') || '').toLowerCase(), u = await store.get(`user:${name}`), s = await saveRecord(name), p = active(s.save); if (!u || !p) return fail('Player not found', 404); return json({ ok: true, player: { id: u.id, name: p.name, heroId: p.heroId, level: p.level }, pvp: pvpView(await store.get(`pvp:${name}`)) }); }
    if (path === '/api/pvp/history') return json({ ok: true, history: [], notices: [] });
    if (path === '/api/pvp/replays') return json({ ok: true, replays: [], limit: 1, bp: false });
    if (['/api/pvp/ack', '/api/pvp/at/ack', '/api/perf'].includes(path)) return json({ ok: true, user: userView(user) });
    if (path === '/api/pvp/search/cancel') return json({ ok: true, status: 'idle' });
    if (path === '/api/pvp/search' && method === 'GET') return json({ ok: true, status: 'idle' });
    if (path.startsWith('/api/pvp/')) return fail('Live PvP is not implemented on this independent server', 501, { code: 'unsupported_pvp' });
    if (path === '/api/chat') return json({ ok: true, list: await store.get('chat:recent') || [] });
    if (path === '/api/mail' && method === 'GET') return json({ ok: true, mail: (await store.list(`mail:${key}:`)).map((r) => r.value).slice(-200) });
    if (path === '/api/player/code') {
      const code = String(url.searchParams.get('c') || '').toUpperCase(), other = await store.get(`code:${code}`), u = other && await store.get(`user:${other}`);
      if (!u) return fail('Player code not found', 404);
      const p = active((await saveRecord(other)).save); return json({ ok: true, player: { id: u.id, code: u.code, name: p?.name || u.id, heroId: p?.heroId, level: p?.level || 1 } });
    }
    if (path === '/api/mail/block' && method === 'POST') {
      const code = String(body.code || '').toUpperCase(), blocked = new Set(user.blocked || []); if (body.block === false) blocked.delete(code); else blocked.add(code);
      user.blocked = [...blocked].slice(-200); await store.set(`user:${key}`, user); return json({ ok: true, user: userView(user) });
    }
    if (path === '/api/mail/charges/ack' && method === 'POST') { const ids = new Set(Array.isArray(body.ids) ? body.ids : []); user.charges = (user.charges || []).filter((c) => !ids.has(c.id)); await store.set(`user:${key}`, user); return json({ ok: true, user: userView(user) }); }
    if (path === '/api/mail/send' && method === 'POST') return serial(key, async () => {
      const nonce = String(body.nonce || ''); if (!/^[A-Za-z0-9_-]{6,100}$/.test(nonce)) return fail('Invalid letter ID');
      const before = await store.get(`save:${key}`);
      const deliver = async (operation, duplicate = false) => {
        await store.set(`mail:${operation.to}:${operation.id}`, operation.letter);
        const currentUser = await store.get(`user:${key}`);
        if (!(currentUser.charges || []).some((charge) => charge.id === operation.id)) {
          const profile = active((await store.get(`save:${key}`))?.save);
          if (!duplicate || !profile?.mailChargesDone?.includes(operation.id)) { currentUser.charges = [...(currentUser.charges || []), { id: operation.id, n: 10, at: operation.letter.at }]; await store.set(`user:${key}`, currentUser); }
        }
        publish(operation.to, { t: 'mail' });
        return json({ ok: true, id: operation.id, user: userView(currentUser), ...(duplicate ? { duplicate: true } : {}) });
      };
      const sent = before?.mailSends?.[nonce]; if (sent) return deliver(sent, true);
      const to = await store.get(`code:${String(body.to || '').toUpperCase()}`), target = to && await store.get(`user:${to}`);
      if (!target || target.blocked?.includes(user.code)) return fail('Recipient not found or not accepting mail', 404);
      const title = String(body.title || '').trim().slice(0, 100), text = String(body.body || '').trim().slice(0, 4000);
      if (!title || !text) return fail('Title and message are required');
      const next = before && copy(before); let p = active(next?.save);
      if (!p || p.stars < 10) return fail('Not enough Star Tokens (10 needed)', 402);
      let items = [];
      const requested = body.items || [];
      if (!Array.isArray(requested)) return fail('Invalid attachments');
      if (requested.length) {
        if (!prepareMailAttachments) return fail('Attachment runtime unavailable', 503);
        const recent = (next.mailAttachmentTimes || []).filter((r) => r.at > Date.now() - 86400000);
        if (recent.reduce((n, r) => n + r.n, 0) + requested.length > 50) return fail('At most 50 attachment slots may be sent per 24 hours', 429);
        try { const prepared = await prepareMailAttachments({ save: next.save, pid: p.id, nonce, items: requested }); next.save = prepared.save; items = prepared.items; }
        catch (e) { return fail(e.message); }
        next.mailAttachmentTimes = [...recent, { at: Date.now(), n: items.length }]; p = active(next.save);
      }
      const id = random(12), at = Date.now(); p.stars -= 10;
      p.mailOutbox = (p.mailOutbox || []).filter((item) => item.nonce !== nonce);
      p.mailChargesDone = [...(p.mailChargesDone || []).filter((charge) => charge !== id).slice(-99), id];
      const letter = { id, kind: 'player', fromId: user.id, from: p.name || user.id, fromCode: user.code, title, body: text, items, at, t: at, replyTo: body.replyTo || null };
      const operation = { id, to, letter };
      next.mailSends = { ...(next.mailSends || {}), [nonce]: operation };
      for (const old of Object.keys(next.mailSends).slice(0, -128)) delete next.mailSends[old];
      if (!await store.compareAndSet(`save:${key}`, before, next)) return fail('Save changed. Try again.', 409);
      return deliver(operation);
    });
    if (worldEvents && (path.startsWith('/api/wboss') || path.startsWith('/api/wpoints'))) {
      const result = await worldEvents({ path, method, body, url, user, key }); if (result) return result;
    }
    if (path === '/api/wboss') return json({ ok: true, enabled: false, test: false, me: { tickets: 0 }, pool: { hp: 0, hpMax: 1, frac: 0, level: 1 }, week: null, rules: {} });
    if (path === '/api/wboss/board') return json({ ok: true, rows: [], scope: url.searchParams.get('scope') || 'week' });
    if (path === '/api/wboss/calendar') return json({ ok: true, calendar: [], days: [] });
    if (path.startsWith('/api/wboss/')) return fail('Shared world-boss events are not implemented on this server', 501, { code: 'unsupported_world_boss' });
    if (path.startsWith('/api/wpoints')) return fail('Shared war-point territory is not implemented on this server', 501, { code: 'unsupported_war_points' });
    return fail('Endpoint not implemented on this independent server', 501, { path, code: 'unsupported_endpoint' });
  }
  const handler = async (request) => { try { return await handle(request); } catch (e) { console.error('API error:', e); return fail('Server error', 500); } };
  handler.authenticate = authenticate;
  handler.chat = async (userKey, text) => serial('chat', async () => {
    const u = await store.get(`user:${userKey}`); if (!u) return null;
    const save = (await saveRecord(userKey)).save, p = active(save), value = String(text || '').trim().slice(0, 400); if (!value) return null;
    const m = { id: random(8), t: Date.now(), at: Date.now(), k: 'say', kind: 'say', name: p?.name || u.id, lv: p?.level || 1, level: p?.level || 1, text: value, code: u.code };
    await store.set('chat:recent', [...(await store.get('chat:recent') || []).slice(-99), m]); publish(null, { t: 'chat', m }); return m;
  });
  return handler;
}
