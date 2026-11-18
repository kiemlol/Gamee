// Independent event server. Uses the published game rules; result validation is
// bounded, ticket-based validation, not the original private anti-cheat service.
import {WB_DEFAULTS as CFG, WB_V, WB_CALENDAR, weekAt, ticketsNow, nextTicketAt, poolHp, roomConfig, gradeOf, parOf, resolveRewards, killRewards, wbUnlockedStory} from '../dist/src/data/world_boss.js';
import {WP_ORDER, WAR_POINTS, blankPoint, fixPoint, capturePoint, cleanGuard, cleanUnlocked, claimPoint, claimInfo, wpUnlocked, fallLetter, foodOf} from '../dist/src/game/war_points.js';
import {HEROES} from '../dist/src/data/heroes.js';
import {heroBuild,heroUnlocked} from '../dist/src/game/profile.js';
import {pvpSlots,pvpAvailable} from '../dist/src/game/online.js';
const copy=v=>JSON.parse(JSON.stringify(v));
const id=()=>crypto.randomUUID();
const response=(body,status=200)=>new Response(JSON.stringify({serverTime:Date.now(),...body}),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
const bad=(error,status=400)=>response({ok:false,error},status);
const THAI=7*3600000, WEEK=7*86400000;
const weekOf=now=>{const w=weekAt(now+THAI);return {...w,start:w.start-THAI,end:w.end-THAI};};
const active=s=>(s?.profiles||[]).find(p=>p.id===s.activeProfile)||s?.profiles?.[0];
function emptyWeek(w){const hpMax=poolHp(1,0);return {week:w,pool:{hp:hpMax,hpMax,level:1,kills:[]},players:{},attempts:{}};}
const poolView=pool=>({...pool,frac:pool.hp/pool.hpMax,frenzy:pool.hp/pool.hpMax<CFG.room.frenzyAt});
function rowsOf(state,key){const total=Object.values(state.players).reduce((n,p)=>n+(p.total||0),0);return Object.entries(state.players).filter(([,p])=>p.hunts>0).map(([k,p])=>({id:k,name:p.name,heads:p.heads||[],hunts:p.hunts,best:p.best,total:p.total,score:p.total,share:total?p.total/total:0,beastbane:p.beastbane||0,me:k===key})).sort((a,b)=>b.total-a.total||a.id.localeCompare(b.id)).map((p,i)=>({...p,rank:i+1}));}
function meOf(s,key,now){const p=s.players[key]||{},tk=ticketsNow(p.tickets,now+THAI);return {tickets:tk.left,perDay:CFG.hunt.ticketsPerDay,bank:CFG.hunt.ticketBank,nextAt:nextTicketAt(now+THAI)-THAI,best:p.best||0,total:p.total||0,hunts:p.hunts||0,rank:rowsOf(s,key).find(p=>p.me)?.rank||0,milestones:p.milestones||[]};}
const pointView=(point,key)=>({...point,owner:point.owner?{name:point.owner.name,heroId:point.owner.heroId,mine:point.owner.key===key}:null});
/** Authenticated extension for createApiHandler. No production network calls. */
export function createWorldEvents({store,now=Date.now}){
 async function mutate(key,blank,fn){for(let i=0;i<12;i++){const old=await store.get(key),next=copy(old||blank);const out=await fn(next);if(out?.error)return {error:out.error,status:out.status||400};if(await store.compareAndSet(key,old,next))return {state:next,...out};}return {error:'Event changed concurrently. Try again.',status:409};}
 async function letter(key,letterId,data){await store.set(`mail:${key}:${letterId}`,{id:letterId,from:'World Events',at:now(),t:now(),items:[],...data});}
 async function current(w){return await store.get(`world:wb:${w.no}`)||emptyWeek(w);}
 return async function handle({path,method,body={},url,user,key}){
  if(!path.startsWith('/api/wboss')&&!path.startsWith('/api/wpoints'))return null;
  const clock=now(),w=weekOf(clock),wk=`world:wb:${w.no}`;
  if(path.startsWith('/api/wboss')){
   const state=await current(w),me=meOf(state,key,clock),rows=rowsOf(state,key);
   if(path==='/api/wboss'&&method==='GET')return response({ok:true,enabled:true,test:false,week:{...w,hunters:rows.length},pool:poolView(state.pool),me,top:rows.slice(0,10),feed:state.pool.kills.map(k=>({...k,kind:'kill'})).slice(-10),rules:{...CFG.hunt,...CFG.room,grades:CFG.grades,par:parOf(CFG,w.bossId),schedule:CFG.schedule,resultValidation:'ticket-and-bounds'},rewards:{hunt:resolveRewards(CFG.rewards.hunt,w.bossId),kill:killRewards(CFG,state.pool.level,w.bossId),milestones:CFG.rewards.milestones.map(m=>({...m,items:resolveRewards(m.items,w.bossId)}))}});
   if(path==='/api/wboss/calendar'&&method==='GET'){const weeks=[];for(let i=0;i<12;i++){const next=weekOf(clock+i*WEEK);weeks.push({...next,state:i===0?'now':'future'});}return response({ok:true,schedule:CFG.schedule,weeks});}
   if(path==='/api/wboss/board'&&method==='GET'){const scope=url.searchParams.get('scope')||'week';if(scope==='last'){const last=await current(weekOf(clock-WEEK));return response({ok:true,scope,last:{week:last.week,top:rowsOf(last,key)},rows:rowsOf(last,key),me:meOf(last,key,clock)});}if(scope==='kills')return response({ok:true,scope,kills:state.pool.kills,rows:state.pool.kills});return response({ok:true,scope,rows,week:w,me,pool:poolView(state.pool)});}
   const rec=await store.get(`save:${key}`),profile=active(rec?.save);
   if(!profile)return bad('Create an adventurer before joining an event',409);
   if(path==='/api/wboss/start'&&method==='POST'){
    if(!wbUnlockedStory(profile))return bad('Clear Chapter 1 stage 8 to unlock World Boss',403);
    const main=Array.isArray(body.team)?body.team:[],summons=Array.isArray(body.summons)?body.summons:[],slots=pvpSlots(profile,main[0]?.heroId),seen=new Set(),team=[];
    if(main.length<1||main.length>slots.heroes||summons.length>slots.summons)return bad('Invalid hunt team size');
    for(const [list,isSummon]of [[main,false],[summons,true]])for(const h of list){if(!h||!HEROES[h.heroId]||!pvpAvailable(profile,h.heroId)||seen.has(h.heroId))return bad('Hunt team contains unavailable heroes');seen.add(h.heroId);team.push({heroId:h.heroId,build:heroBuild(profile,h.heroId),...(isSummon?{summon:true}:{}),...(['front','mid','back'].includes(h.row)?{row:h.row}:{})});}
    const attemptId=id(),token=id(),seed=crypto.getRandomValues(new Uint32Array(1))[0];
    const m=await mutate(wk,emptyWeek(w),s=>{const p=s.players[key]||(s.players[key]={name:profile.name||user.id,heads:[],total:0,best:0,hunts:0,milestones:[]});const ticket=ticketsNow(p.tickets,clock+THAI);if(ticket.left<1)return {error:'No Hunt Tickets remaining',status:402};ticket.left--;p.tickets=ticket;p.name=profile.name||user.id;p.heads=main.map(h=>h.heroId);const attempt={id:attemptId,token,seed,secs:CFG.hunt.attemptSecs,at:clock,owner:key,pid:profile.id,week:w.no,team,boss:{id:w.bossId,level:s.pool.level,poolFrac:s.pool.hp/s.pool.hpMax},room:roomConfig(CFG,w.bossId,s.pool.hp/s.pool.hpMax)};s.attempts[attemptId]=attempt;return {attempt};});
    if(m.error)return bad(m.error,m.status);const a=m.attempt;return response({ok:true,attempt:{id:a.id,token:a.token,seed:a.seed,secs:a.secs},boss:a.boss,room:a.room,team:a.team,me:meOf(m.state,key,clock)});
   }
   if(path==='/api/wboss/result'&&method==='POST'){
    const m=await mutate(wk,emptyWeek(w),s=>{const a=s.attempts[body.attemptId];if(!a||a.owner!==key||a.token!==body.token)return {error:'Unknown hunt attempt',status:403};if(a.outcome)return {repeat:true,outcome:a.outcome};const age=clock-a.at;if(age<CFG.anti.minSecs*1000||age>(a.secs+25+CFG.anti.lateSecs)*1000)return {error:'Hunt result outside permitted time window'};const ticks=+body.ticks,dmg=+body.dmg;if(body.v!==WB_V||!Number.isInteger(ticks)||ticks<1||ticks>(a.secs+25)*60||!Number.isFinite(dmg)||dmg<0)return {error:'Invalid hunt result'};if(!Array.isArray(body.perSec)||body.perSec.length>a.secs+26||body.perSec.some(n=>!Number.isFinite(n)||n<0))return {error:'Invalid damage timeline'};const sum=body.perSec.reduce((n,v)=>n+v,0);if(Math.abs(sum-dmg)>Math.max(2,dmg*.01))return {error:'Damage timeline does not match total'};const capped=Math.min(CFG.anti.capAbs,Math.floor(dmg)),p=s.players[key],prior=p.total,grade=gradeOf(capped,w.bossId);p.total+=capped;p.best=Math.max(p.best,capped);p.hunts++;const items=resolveRewards([...CFG.rewards.hunt,...(CFG.rewards.grade[grade]||[])],w.bossId);for(const mm of CFG.rewards.milestones)if(prior<mm.at&&p.total>=mm.at){p.milestones.push(mm.at);items.push(...resolveRewards(mm.items,w.bossId));}
    p.hitLevels=Array.isArray(p.hitLevels)?p.hitLevels:[];if(capped>0&&!p.hitLevels.includes(s.pool.level))p.hitLevels.push(s.pool.level);const killed=[],killMails=[];let damage=capped;while(damage>=s.pool.hp&&s.pool.level<CFG.pool.maxLevel){damage-=s.pool.hp;const level=s.pool.level;killed.push(level);s.pool.kills.push({id:id(),name:p.name,level,at:clock,bossId:w.bossId});p.beastbane=(p.beastbane||0)+1;for(const [who,hunter]of Object.entries(s.players))if(hunter.hitLevels?.includes(level))killMails.push({who,level,items:killRewards(CFG,level,w.bossId)});s.pool.level++;s.pool.hpMax=poolHp(s.pool.level,0);s.pool.hp=s.pool.hpMax;if(damage>0&&!p.hitLevels.includes(s.pool.level))p.hitLevels.push(s.pool.level);}
    s.pool.hp=Math.max(1,s.pool.hp-damage);const outcome={dmg:capped,applied:capped,grade,total:p.total,rank:rowsOf(s,key).find(r=>r.me)?.rank||1,killed,pool:poolView(s.pool),items,...(capped<dmg?{flag:'cap'}:{})};a.outcome=outcome;a.finishedAt=clock;return {outcome,killMails};});
    if(m.error)return bad(m.error,m.status);if(!m.repeat){await letter(key,`wb_${body.attemptId}`,{title:'World Boss hunt rewards',body:`${w.bossId}: ${m.outcome.dmg} damage, grade ${m.outcome.grade}`,items:m.outcome.items});for(const k of m.killMails||[])await letter(k.who,`wbkill_${w.no}_${k.level}`,{title:'World Boss defeated',body:`Hunters defeated ${w.bossId} Lv ${k.level}`,items:k.items});}return response({ok:true,outcome:m.outcome,repeat:!!m.repeat,me:meOf(m.state,key,clock)});
   }
   return bad('Unknown World Boss route',404);
  }
  const pointKey='world:points',blank={points:Object.fromEntries(WP_ORDER.map(id=>[id,blankPoint(id)])),attacks:{}};
  const rec=await store.get(`save:${key}`),profile=active(rec?.save);
  if(!profile)return bad('Create an adventurer before opening the war map',409);
  if(path==='/api/wpoints'&&method==='GET'){const state=await store.get(pointKey)||blank;return response({ok:true,points:Object.fromEntries(WP_ORDER.map(id=>[id,pointView(fixPoint(id,state.points[id]),key)]))});}
  if(!wpUnlocked(profile))return bad('Clear the last Chapter 1 stage before capturing territory',403);
  if(path==='/api/wpoints/attack'&&method==='POST'){
   if(!WAR_POINTS[body.id])return bad('Unknown capture point');const aid=id();
   const m=await mutate(pointKey,blank,s=>{const point=fixPoint(body.id,s.points[body.id]);if(point.owner?.key===key)return {error:'You already own this point'};if(point.shieldUntil>clock)return {error:'This point is shielded'};s.attacks[aid]={id:body.id,owner:key,pid:profile.id,at:clock,capturedAt:point.capturedAt,priorOwner:point.owner?.key||null};for(const [k,a]of Object.entries(s.attacks))if(clock-a.at>1200000)delete s.attacks[k];return {point};});
   return m.error?bad(m.error,m.status):response({ok:true,aid,point:pointView(m.point,key)});
  }
  if(path==='/api/wpoints/result'&&method==='POST'){
   const m=await mutate(pointKey,blank,s=>{const a=s.attacks[body.aid];if(!a||a.owner!==key||a.pid!==profile.id)return {error:'Unknown attack',status:403};if(a.resolved)return {repeat:true,point:s.points[a.id]};const age=clock-a.at;if(age<1000||age>1200000||!Number.isFinite(+body.fightT)||+body.fightT<1||+body.fightT>1200)return {error:'Attack timing is invalid'};if(body.won!==true){a.resolved=true;return {point:s.points[a.id]};}const point=fixPoint(a.id,s.points[a.id]);if(point.capturedAt!==a.capturedAt||(point.owner?.key||null)!==a.priorOwner)return {error:'This point changed hands during the attack',status:409};if(point.shieldUntil>clock)return {error:'This point is shielded'};const old=point.owner,oldGuard=point.guard.map(h=>h.heroId);capturePoint(point,{key,name:profile.name||user.id,heroId:profile.heroId},clock);s.points[a.id]=point;a.resolved=true;return {point,old,oldGuard};});
   if(m.error)return bad(m.error,m.status);if(m.old&&!m.repeat)await letter(m.old.key,`wpfell_${body.aid}`,fallLetter(m.point.id,profile.name,m.oldGuard));return response({ok:true,repeat:!!m.repeat,point:pointView(m.point,key)});
  }
  if(path==='/api/wpoints/station'&&method==='POST'){
   if(!WAR_POINTS[body.id])return bad('Unknown capture point');
   const m=await mutate(pointKey,blank,s=>{const point=fixPoint(body.id,s.points[body.id]);if(point.owner?.key!==key)return {error:'You do not own this point',status:403};const elsewhere=new Set(WP_ORDER.filter(id=>id!==body.id&&s.points[id].owner?.key===key).flatMap(id=>s.points[id].guard.map(h=>h.heroId)));const unlocked=cleanUnlocked(body.unlocked);const heroes=cleanGuard(body.heroes,h=>!!HEROES[h]&&heroUnlocked(profile,h)&&h!==profile.heroId&&!elsewhere.has(h),unlocked).map(h=>({...h,level:profile.heroes?.[h.heroId]?.level||1}));point.guard=heroes;point.unlocked=unlocked;s.points[body.id]=point;return {point};});return m.error?bad(m.error,m.status):response({ok:true,point:pointView(m.point,key)});
  }
  if(path==='/api/wpoints/claim'&&method==='POST'){
   if(!WAR_POINTS[body.id])return bad('Unknown capture point');
   const m=await mutate(pointKey,blank,s=>{const point=fixPoint(body.id,s.points[body.id]);if(point.owner?.key!==key)return {error:'You do not own this point',status:403};const portions=claimPoint(point,clock);if(!portions)return {error:'No supplies are ready'};s.points[body.id]=point;return {point,portions};});return m.error?bad(m.error,m.status):response({ok:true,portions:m.portions,item:foodOf(body.id),point:pointView(m.point,key)});
  }
  return bad('Unknown war-map route',404);
 };
}
