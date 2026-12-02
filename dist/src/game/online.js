// ONLINE client: the account session + PVP calls to this game's own server (server/online.mjs, same origin; other
// players connect to the same server). Offline play never needs any of this: every call resolves to
// {ok:false, offline:true} when the server cannot be reached, and nothing here throws.
//   online.user {id} | null, online.pvp (GET /api/me "pvp" block), online.status 'unknown'|'online'|'offline'
//   The session token is an HttpOnly cookie (browser) and is also kept as game.account = {id, token} +
//   game.save.account (so game/mail.js fetchServerMail can send "Authorization: Bearer" after a reload). Logout clears it.
// The local adventurer links to the account: profile.account = account ID (set on login / register).
import { wsCall, wsOpen, wsStart, wsStop } from './ws.js';
import { withoutPremium } from './premium.js';
import { activeProfile, heroBuild, heroUnlocked, heroList, addStars, partySlots, summonSlots, armyIds, armyTeam, armyRows } from './profile.js';
import { isAway } from './expedition.js';   // heroes out exploring are not in the camp: no PvP (user 2026-10-20)
import { MAX_PARTY } from '../data/config.js';
import { inventoryOf, removeId, removeAt, grantLoot, equippedMap, countOf } from './inventory.js';
import { tradeableId, tradeableGear, MAIL_ATTACH_MAX, STACK_SEND_MAX } from '../data/trade.js';
import { addMail as addLocalMail, MAIL_FROM_CAMP, MAIL_TEXT } from './mail.js';
import { tickAt, addAt } from './atpower.js';   // ATpower (PvP energy): 1 per match, charged by the server
import { isMythicContent, STAR_ID, GOLD_ID, tabOf } from '../data/items.js';
import { HEROES } from '../data/heroes.js';

export const PVP_TEAM_SIZE = 4;   // (v3 / legacy only: v4 teams follow the lead's LDS - pvpSlots, user 2026-10-20)
export const SHIELD_MIN = 10;
export const online = { user: null, token: null, pvp: null, status: 'unknown', err: '', at: 0, busy: false, serverOffset: 0, googleLogin: false, googleErr: '' };

const base = () => String(globalThis.__BOH_API__ || '');

/** fetch wrapper -> {ok, status, data, offline, error}. */
export async function api(path, opts = {}) {
  if (path === '/api/pvp/input' && wsOpen()) {   // PvP inputs take the live line; HTTP below when it is down
    const v = await wsCall('pvp/input', opts.body);
    if (v) { if (v.data && v.data.serverTime) online.serverOffset = v.data.serverTime - Date.now(); return { ok: !!v.ok, status: v.status, data: v.data || { ok: false, error: v.error }, offline: false, error: v.error || '' }; }
  }
  const f = globalThis.fetch;
  if (typeof f !== 'function') return { ok: false, offline: true, status: 0, error: 'Server offline', data: null };
  const headers = { 'Content-Type': 'application/json' };
  if (online.token) headers.Authorization = 'Bearer ' + online.token;
  let r;
  try {
    r = await f(base() + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, credentials: 'same-origin', body: opts.body ? JSON.stringify(opts.body) : undefined, keepalive: !!opts.keepalive });
  } catch (e) { online.status = 'offline'; return { ok: false, offline: true, status: 0, error: 'Server offline', data: null }; }
  let data = null;
  try { data = await r.json(); } catch (e) { data = null; }
  if (!data || typeof data !== 'object') { online.status = 'offline'; return { ok: false, offline: true, status: r.status || 0, error: 'Server offline', data: null }; }
  online.status = 'online';
  if (data.serverTime) online.serverOffset = data.serverTime - Date.now();
  if (r.status === 401 && path !== '/api/login') { online.user = null; online.pvp = null; }
  return { ok: !!data.ok && r.ok !== false, status: r.status, data, offline: false, error: data.error || (data.ok ? '' : 'Request failed') };
}
/** Human-readable error for a failed api() result. */
export function errText(res) {
  if (!res) return '';
  if (res.offline) return 'Server offline';
  if (res.status === 401 && !/Wrong ID/.test(res.error || '')) return 'Not logged in - log in to use PVP';
  return res.error || 'Something went wrong';
}
// ACCOUNT LEVELS + BANS (user 2026-11-05). The level comes from the server and is kept in the save for when it is offline; no account = a normal player.
export function accountLevel(game) {
  const a = online.user || (game && (game.account || (game.save && game.save.account))), v = a && a.level;
  return v === 'staff' || v === 'gm' ? v : 'player';
}
/** Fights against bots at the camp's straw dummy: staff and GM. */
export const canBotBattle = (game) => accountLevel(game) !== 'player';
/** ?scene=... test links away from this computer: GM only. */
export function testUrlOk(game) {
  const h = globalThis.location && globalThis.location.hostname;
  return !h || h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || accountLevel(game) === 'gm';
}
/** The ban kept in the save, or null; a ban whose time is up is removed here. */
export function banOf(game) {
  const b = game && game.save && game.save.ban;
  if (!b) return null;
  if (+b.until > Date.now()) return b;
  delete game.save.ban; if (game.persist) game.persist();
  return null;
}
export function noteBan(game, data) {
  if (!game || !game.save) return;
  game.save.ban = { id: data.id || '', until: +data.until, reason: data.reason || '' };
  if (game.persist) game.persist();
  if (game.goto && game.sceneName !== 'banned' && game.sceneName !== 'boot') game.goto('banned', {}, 'fade');
}
function clearBan(game) { if (game && game.save && game.save.ban) { delete game.save.ban; if (game.persist) game.persist(); } }
/** Boot and the banned screen: ask the server when there is an account (a few seconds at most), else trust the save. -> the ban or null */
export async function banGate(game) {
  const a = game && (game.account || (game.save && game.save.account));
  if (a) await Promise.race([refreshMe(game).catch(() => null), new Promise((r) => setTimeout(r, 4000))]);
  return banOf(game);
}
/** "3 วัน", under a day "5 ชั่วโมง", under an hour "12 นาที". */
export function banLeftText(until) {
  const ms = +until - Date.now();
  if (ms >= 82800000) return `${Math.ceil(ms / 86400000)} วัน`;   // a fresh 1 day ban reads 1 day, not 24 hours
  if (ms >= 3600000) return `${Math.ceil(ms / 3600000)} ชั่วโมง`;
  return `${Math.max(1, Math.ceil(ms / 60000))} นาที`;
}
/** Remember / forget the session for game/mail.js (game.account + game.save.account). */
function keepSession(game, token) {
  if (!game) return;
  if (token && online.user) { game.account = { id: online.user.id, token, level: online.user.level }; if (game.save) game.save.account = { id: online.user.id, token, level: online.user.level }; }
  else { game.account = null; if (game.save) delete game.save.account; }
  if (game.persist) game.persist();
}
export function restoreToken(game) {
  if (online.token || !game) return;
  const a = game.account || (game.save && game.save.account);
  if (a && typeof a.token === 'string') online.token = a.token;
}
const setMe = (data) => { if (data && data.user) online.user = data.user; if (data && data.pvp) online.pvp = data.pvp; online.at = Date.now(); };

/** GET /api/me (keeps online.user / online.pvp fresh). */
export async function refreshMe(game) {
  restoreToken(game);
  const r = await api('/api/me');
  if (r.data && typeof r.data.googleLogin === 'boolean') online.googleLogin = r.data.googleLogin;   // (logged out: is Sign in with Google on?)
  if (r.ok) {
    setMe(r.data); linkProfile(game); if (game && !game.account && online.token) game.account = { id: online.user.id, token: online.token };
    clearBan(game);
    if (game && game.account) game.account.level = online.user.level;
    if (game && game.save && game.save.account && game.save.account.level !== online.user.level) { game.save.account.level = online.user.level; if (game.persist) game.persist(); }
    if (online.user && online.user.charges && online.user.charges.length) await applyMailCharges(game);   // postage not paid yet
    if (online.user && online.user.atCharges && online.user.atCharges.length) await applyAtCharges(game);   // PvP matches started
    const pp = activeProfile(game);
    if (pp && Array.isArray(pp.mailOutbox) && pp.mailOutbox.length) await resolveOutbox(game);   // letters whose answer got lost
  }
  else if (r.data && r.data.banned) { online.user = null; online.pvp = null; noteBan(game, r.data); }   // the session stays: it works again when the time is up
  else if (!r.offline) { online.user = null; online.pvp = null; if (online.token) { online.token = null; keepSession(game, null); } }
  return r;
}
export async function login(game, id, password) {
  const r = await api('/api/login', { body: { id, password } });
  if (r.ok) { online.token = r.data.token || null; setMe(r.data); linkProfile(game); keepSession(game, online.token); clearBan(game); }
  else if (r.data && r.data.banned) noteBan(game, r.data);
  return r;
}
export async function register(game, id, password) {
  const r = await api('/api/register', { body: { id, password } });
  if (r.ok) { online.token = r.data.token || null; setMe(r.data); linkProfile(game); keepSession(game, online.token); }
  return r;
}
/** เข้าเล่นทันทีด้วยบัญชีชั่วคราวของเซิร์ฟเวอร์ (ไม่ต้องกรอกอะไร) - ใช้ตอนเปิดเกมครั้งแรก */
export async function guestStart(game) {
  const r = await api('/api/guest', { body: {} });
  if (r.ok) { online.token = r.data.token || null; setMe(r.data); linkProfile(game); keepSession(game, online.token); }
  return r;
}
// SIGN IN WITH GOOGLE (user 2026-11-06, server/google_auth.mjs): the button opens /auth/google; Google sends the browser back
// to /#glogin=<one-time code> (swapped here for the normal session, POST /auth/google/claim) or /#gerr=<why>.
export function googleStart() { if (globalThis.location) globalThis.location.href = base() + '/auth/google'; }
const GERR = {
  cancel: ['Google sign-in was cancelled.', 'ยกเลิกการเข้าสู่ระบบด้วย Google แล้ว'],
  limit: ['Too many new accounts from this computer - try again later.', 'สร้างบัญชีใหม่จากเครื่องนี้มากเกินไป ลองใหม่ภายหลัง'],
  off: ['Google sign-in is not set up on this server.', 'ยังไม่เปิดการเข้าสู่ระบบด้วย Google'],
  expired: ['Google sign-in expired - try again.', 'การเข้าสู่ระบบด้วย Google หมดเวลา ลองใหม่อีกครั้ง'],
  other: ['Google sign-in failed - try again.', 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ ลองใหม่อีกครั้ง'],
};
/** [en, th] of a Google sign-in error code. */
export const googleErrText = (code) => GERR[code] || (code === 'state' ? GERR.expired : GERR.other);
/** Boot: a #glogin / #gerr the server sent back. -> 'ok' | 'banned' | 'fail' | null (nothing in the address). */
export async function googlePickup(game) {
  const loc = globalThis.location, h = loc && typeof loc.hash === 'string' ? loc.hash : '';
  const m = /^#(glogin|gerr)=([A-Za-z0-9_-]{1,64})$/.exec(h);
  if (!m) return null;
  try { if (globalThis.history && globalThis.history.replaceState) globalThis.history.replaceState(null, '', loc.pathname + loc.search); else loc.hash = ''; } catch (e) { /* */ }
  if (m[1] === 'gerr') { online.googleErr = m[2]; return 'fail'; }
  const r = await api('/auth/google/claim', { body: { code: m[2] } });
  if (r.ok) { online.token = r.data.token || null; setMe(r.data); linkProfile(game); keepSession(game, online.token); clearBan(game); return 'ok'; }
  if (r.data && r.data.banned) { noteBan(game, r.data); return 'banned'; }
  online.googleErr = r.offline ? 'other' : 'expired';
  return 'fail';
}
export async function logout(game) {
  const r = await api('/api/logout', { body: {} });
  online.user = null; online.pvp = null; online.token = null;
  keepSession(game, null);
  return r;
}
/** The local adventurer remembers which account it belongs to (profile.account). */
export function linkProfile(game) {
  const p = game && activeProfile(game);
  if (!p || !online.user) return;
  if (p.account !== online.user.id) { p.account = online.user.id; if (game.persist) game.persist(); }
}
export const loggedIn = () => !!online.user;

// ------------------------------------------------------------------ PVP team + stake
// TEAM SIZE (user 2026-10-20: "ถ้าอีกฝ่าย lds เยอะก็ลงไป 8 ตัวรวมซัมม่อนอีก ให้เค้าเลือกได้ให้หมด"): the same slot rules as
// the adventure LOADOUTS - heroes = profile.partySlots(p, lead).cap = min(MAX_PARTY, partyBase + whole LDS of the lead
// hero incl. "+1 Summon" pets), plus summonSlots(p, lead) summons on top (game/pvp.js spawns them as SUMMON allies).
// Only owned heroes (heroUnlocked), each once. server/online.mjs cleanTeam checks the sizes again from the lead's build.
/** Can this hero fight in PvP right now? Owned AND at the camp (not away on an Expedition) - user 2026-10-20:
 *  "ตัวที่ส่งไปสำรวจ หรือไม่อยู่ที่ค่าย ไม่ควรเอาลง pvp ได้". */
export function pvpAvailable(p, id) { return !!(HEROES[id] && heroUnlocked(p, id) && !(p && isAway(p, id))); }
/** {heroes, summons, base, lds} slots of a lead hero (pvpSlots(p, team[0])). */
export function pvpSlots(p, lead) {
  const ps = partySlots(p, lead || null);
  return { heroes: ps.cap, summons: 0, base: ps.base, lds: ps.lds, max: ps.max };   // MYTEAM: summon allies off (their slots became army seats)
}
/** The adventurer's PVP team (hero ids): profile.pvpTeam (owned, no repeats), filled up to the lead's slots with the
 *  highest-level owned heroes (the adventurer's own hero leads an empty team). */
export function pvpTeam(p) {
  const ok = (id) => pvpAvailable(p, id);   // owned + at the camp
  if (armyIds(p).some(ok)) {   // MYTEAM army page sets the team (lead = the adventurer's hero; the PvP LDS cap stays)
    const lead = ok(p.heroId) ? p.heroId : armyIds(p).find(ok), lv = (id) => (p.heroes && p.heroes[id] ? p.heroes[id].level : 0);
    return armyTeam(p, lead, pvpSlots(p, lead).heroes, ok);   // the army only: lead + army heroes, no auto fill
  }
  const t = Array.isArray(p && p.pvpTeam) ? p.pvpTeam.filter((id, i, a) => ok(id) && a.indexOf(id) === i) : [];
  const lv = (id) => (p && p.heroes && p.heroes[id] ? p.heroes[id].level : 0);
  const pool = heroList().filter((id) => ok(id) && !t.includes(id));
  if (p && p.heroId && pool.includes(p.heroId) && !t.length) { t.push(p.heroId); pool.splice(pool.indexOf(p.heroId), 1); }
  if (!t.length && pool.length) { pool.sort((a, b) => lv(b) - lv(a)); t.push(pool.shift()); }
  const cap = pvpSlots(p, t[0]).heroes;
  pool.sort((a, b) => lv(b) - lv(a));
  while (t.length < cap && pool.length) t.push(pool.shift());
  return t.slice(0, cap);
}
/** The PVP summons (hero ids): profile.pvpSummons (owned, not in the team, no repeats), filled up to summonSlots of the
 *  lead with the highest-level owned heroes left. team = pvpTeam(p) when omitted. */
export function pvpSummons(p, team = null) {
  const T = team || pvpTeam(p), max = T.length ? pvpSlots(p, T[0]).summons : 0;
  if (!max) return [];
  const ok = (id) => pvpAvailable(p, id) && !T.includes(id);
  const s = Array.isArray(p && p.pvpSummons) ? p.pvpSummons.filter((id, i, a) => ok(id) && a.indexOf(id) === i) : [];
  const lv = (id) => (p && p.heroes && p.heroes[id] ? p.heroes[id].level : 0);
  const pool = heroList().filter((id) => ok(id) && !s.includes(id)).sort((a, b) => lv(b) - lv(a));
  while (s.length < max && pool.length) s.push(pool.shift());
  return s.slice(0, max);
}
export function setPvpTeam(game, p, ids, summons = null) {
  p.pvpTeam = ids.slice(0, MAX_PARTY);
  if (Array.isArray(summons)) p.pvpSummons = summons.filter((id) => !p.pvpTeam.includes(id));
  if (game && game.persist) game.persist();
}
/** Fresh builds (level, AP, worn gear with +N / options, pet, skill levels) of the PVP team + summons, read from the
 *  profile NOW (user 2026-10-20: "ดึงค่าพลังเลเวลไอเทมสวมใส่ของคนนั้นๆมาด้วย") -> the /api/pvp/team body's team array
 *  (summons = entries with summon: true are sent separately as `summons`). */
export function pvpTeamUpload(p) { return withoutPremium(() => pvpTeamBody(p)); }   // Jinli's Premium buff never goes to PvP
function pvpTeamBody(p) {
  const ids = pvpTeam(p), sums = pvpSummons(p, ids);
  const rows = armyRows(p);   // MYTEAM army line + its buff (the fight lines up front / middle / back like the march, game/pvp.js)
  return { team: ids.map((heroId) => Object.assign({ heroId, build: heroBuild(p, heroId) }, rows.rowOf[heroId] ? { row: rows.rowOf[heroId], lineBuff: rows.buffs[rows.rowOf[heroId]] || null } : {})), summons: sums.map((heroId) => ({ heroId, build: heroBuild(p, heroId) })) };
}
/** Hardcore stake: the bag stacks that may drop (consumables / materials; never gear, Star / Gold Tokens or Mythic content). */
export function stakeOf(p) {
  const inv = inventoryOf(p), out = [];
  for (const tab of ['consumable', 'material']) for (const s of inv[tab]) if (s.id !== STAR_ID && s.id !== GOLD_ID && !isMythicContent(s.id)) out.push({ id: s.id, n: s.n });
  return out;
}
/** POST /api/pvp/team: the team snapshot (levels / gear builds) others fight, the hardcore stake + Battle Pass Premium
 *  (replay slots: Premium keeps the last 5 replays, everyone else the latest 1). */
export async function uploadTeam(game) {
  try { const C = await import('./cloud_save.js'); if (C.cloudOn()) await C.syncNow(game); } catch (e) { /* the upload still tries */ }   // the server checks the team against the save it holds
  const p = activeProfile(game);
  if (!p) return { ok: false, error: 'No adventurer selected' };
  const { team, summons } = pvpTeamUpload(p);   // builds re-read from the profile on every upload (lobby open, Save Team, search, revenge)
  let bp = false;
  try { const B = await import('../data/battlepass.js'); bp = !!(B.bpOf && B.bpOf(p).premium); } catch (e) { /* no battle pass */ }
  const r = await api('/api/pvp/team', { body: { profile: { name: p.name, heroId: p.heroId, level: p.level }, team, summons, stake: stakeOf(p), bp } });
  if (r.ok) setMe(r.data);
  return r;
}
export const fetchBoard = (type) => api('/api/pvp/board?type=' + encodeURIComponent(type));
/** BOSS HUNTERS board: a Hunt Book boss was beaten (no account = nothing happens). */
export const reportHuntWin = (boss) => (online.token ? api('/api/hunt/win', { body: { boss } }) : Promise.resolve(null));
/** HUNTER RANKS: the player's rank points, for the Hall of Hunters + the name colour others see. */
export const reportHunterPts = (pts) => (online.token ? api('/api/hunt/rank', { body: { pts } }) : Promise.resolve(null));
export const playerInfo = (id) => api('/api/pvp/player?id=' + encodeURIComponent(id));
// ---- PVP v2 matchmaking: search -> waiting room -> matched {match, blue, red} (game/pvp.js liveSpec)
/** at = the adventurer's ATpower now (the server refuses below 1; the match itself records the charge). */
export const searchStart = (mode, at) => api('/api/pvp/search', { body: { mode, confirm: mode === 'hardcore', at } });
export const searchPoll = () => api('/api/pvp/search');
export const searchCancel = () => api('/api/pvp/search/cancel', { body: {} });
export const matchStatus = (id) => api('/api/pvp/match?id=' + encodeURIComponent(id));
export const revenge = (target, ref, mode = 'rank', at) => api('/api/pvp/revenge', { body: { target, ref, mode, at } });
export const fetchHistory = () => api('/api/pvp/history');
export const fetchReplays = () => api('/api/pvp/replays');
export const fetchReplay = (id) => api('/api/pvp/replay?id=' + encodeURIComponent(id));
/** res: {winner: 'blue'|'red', fightT, blueAlive, redAlive, timeUp} | {result: 'forfeit'} */
export function reportResult(match, res) {
  return api('/api/pvp/result', { body: Object.assign({ id: match.id, token: match.token }, res) });
}

/** Hardcore items this adventurer lost (as attacker or defender): remove them from the local bag, then ack. */
export async function applyPenalties(game, list = null) {
  const p = activeProfile(game);
  const pens = list || (online.pvp && online.pvp.penalties) || [];
  if (!p || !pens.length) return [];
  const removed = [];
  // each penalty is taken ONCE per adventurer: the ack can fail / lag (pvpEnd and the lobby both call this), so the ids
  // already applied are remembered in the save (p.pvpPenDone, last 100)
  const done = Array.isArray(p.pvpPenDone) ? p.pvpPenDone : (p.pvpPenDone = []);
  for (const pen of pens) {
    if (pen && pen.id != null) { if (done.includes(String(pen.id))) continue; done.push(String(pen.id)); if (done.length > 100) done.splice(0, done.length - 100); }
    for (const e of pen.items || []) {
      if (e.id && tabOf(e.id) !== 'currency' && tabOf(e.id) !== 'equipment') {
        const k = removeId(game, p, e.id, e.n || 1);
        if (k > 0) removed.push({ id: e.id, n: k });
      }
    }
  }
  if (game && game.persist) game.persist();
  const r = await api('/api/pvp/ack', { body: { penalties: pens.map((x) => x.id) } });
  if (r.ok) setMe(r.data);
  return removed;
}
export async function ackNotices() { const r = await api('/api/pvp/ack', { body: { notices: true } }); if (r.ok) setMe(r.data); return r; }

// ------------------------------------------------------------------ formatting
export function fmtMs(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
export function fmtUntil(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
}

// ------------------------------------------------------------------ player codes + player mail
// Every account has a 6-character player code (online.user.code). A letter to another player costs MAIL_COST Star
// Tokens. Star Tokens live in the local save, so the server refuses when the client reports fewer than the cost and
// records a CHARGE; the client deducts it at once (applyMailCharges, idempotent by charge id: p.mailChargesDone) and
// acks it. A charge that was not applied yet (crash / reload) stays in GET /api/me until it is.
export const MAIL_COST = 10;
export const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
export const normCode = (v) => String(v == null ? '' : v).toUpperCase().replace(/[\s-]/g, '').slice(0, 12);
export const lookupCode = (c) => api('/api/player/code?c=' + encodeURIComponent(normCode(c)));
export const blockCode = (code, block = true) => api('/api/mail/block', { body: { code, block } });
/**
 * Send a letter to a player code, optionally with up to MAIL_ATTACH_MAX attachments
 * (attach = [{uid} (an unequipped gear piece) | {id, n} (a consumable / material stack)]).
 * ESCROW: the items leave the bag into p.mailOutbox[{nonce, ...}] and the save is persisted BEFORE the request. Server
 * answer: ok -> the outbox entry is dropped; a refusal (4xx) -> the items go back to the bag (bag full: a "Kept for you"
 * letter); no answer (offline / 5xx / lost) -> the entry stays and resolveOutbox() re-sends it with the SAME nonce later
 * (the server answers a known nonce with the first result: never two letters, never lost items).
 * -> api result | {ok:false, short:true} (too few Star Tokens) | {ok:false, error} (bad attachment)
 */
export async function sendPlayerMail(game, to, title, body, replyTo = null, attach = []) {
  const p = activeProfile(game);
  if (!p) return { ok: false, error: 'No adventurer selected' };
  if ((+p.stars || 0) < MAIL_COST) return { ok: false, short: true, error: `Not enough Star Tokens (${MAIL_COST} needed)` };
  attach = Array.isArray(attach) ? attach : [];
  if (attach.length > MAIL_ATTACH_MAX) return { ok: false, error: `Up to ${MAIL_ATTACH_MAX} attachments` };
  const inv = inventoryOf(p), worn = equippedMap(p), need = {};
  for (const a of attach) {
    if (a && a.uid) {
      const g = inv.equipment.find((e) => e.uid === a.uid);
      if (!g || worn.has(a.uid) || !tradeableGear(g)) return { ok: false, error: 'That item cannot be sent' };
      if (attach.filter((x) => x && x.uid === a.uid).length > 1) return { ok: false, error: 'That item is attached twice' };
    } else {
      const n = Math.floor(+(a && a.n));
      if (!a || !tradeableId(a.id) || !(n >= 1 && n <= STACK_SEND_MAX)) return { ok: false, error: 'That item cannot be sent' };
      need[a.id] = (need[a.id] || 0) + n;
    }
  }
  for (const id in need) if (countOf(p, id) < need[id]) return { ok: false, error: 'You do not have that many' };
  // escrow: out of the bag first, saved, then the request
  const items = [];
  for (const a of attach) {
    if (a.uid) { const i = inv.equipment.findIndex((e) => e.uid === a.uid); const g = inv.equipment[i]; removeAt(null, p, 'equipment', i); items.push(g); }
    else { const k = removeId(null, p, a.id, Math.floor(+a.n)); items.push({ id: a.id, n: k }); }
  }
  const o = { nonce: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10), to: normCode(to), title, body, replyTo, items, at: Date.now() };
  (Array.isArray(p.mailOutbox) ? p.mailOutbox : (p.mailOutbox = [])).push(o);
  if (game && game.persist) game.persist();
  return postOutbox(game, p, o);
}
async function postOutbox(game, p, o) {
  const wire = o.items.map((e) => (e.base ? Object.assign({ base: e.base, slot: e.slot, rarity: e.rarity, stats: Object.assign({}, e.stats) }, e.plus > 0 ? { plus: e.plus } : null, Array.isArray(e.opts) && e.opts.length ? { opts: e.opts } : null) : { id: e.id, n: e.n }));
  const r = await api('/api/mail/send', { body: { to: o.to, title: o.title, body: o.body, stars: +p.stars || 0, replyTo: o.replyTo, items: wire, nonce: o.nonce } });
  const drop = () => { p.mailOutbox = (p.mailOutbox || []).filter((x) => x.nonce !== o.nonce); };
  if (r.ok) {
    drop();
    if (game && game.persist) game.persist();
    if (r.data.user) { online.user = Object.assign({}, online.user, r.data.user); await applyMailCharges(game); }
  } else if (!r.offline && r.status >= 400 && r.status < 500) {   // refused: the items come back
    drop();
    restoreItems(game, p, o.items);
  }   // else: no answer - kept for resolveOutbox (same nonce)
  return r;
}
function restoreItems(game, p, items) {
  if (!items.length) { if (game && game.persist) game.persist(); return; }
  const r = grantLoot(null, p, items.map((e) => (e.base ? Object.assign({}, e, { stats: Object.assign({}, e.stats) }) : { id: e.id, n: e.n })));
  if (r.lost.length) addLocalMail(p, { from: MAIL_FROM_CAMP, title: MAIL_TEXT.bagTitle, body: MAIL_TEXT.bagBody, items: r.lost });   // bag full
  if (game && game.persist) game.persist();
}
/** Re-send letters still in escrow (their first answer never arrived). */
export async function resolveOutbox(game) {
  const p = activeProfile(game);
  if (!p || !Array.isArray(p.mailOutbox)) return 0;
  let done = 0;
  for (const o of p.mailOutbox.slice()) { const r = await postOutbox(game, p, o); if (!r.offline && !(r.status >= 500)) done++; }
  return done;
}
/** Deduct the postage the server recorded (once per charge id), then ack it. -> Star Tokens paid now */
export async function applyMailCharges(game) {
  const p = activeProfile(game), list = (online.user && online.user.charges) || [];
  if (!p || !list.length) return 0;
  const done = Array.isArray(p.mailChargesDone) ? p.mailChargesDone : (p.mailChargesDone = []);
  let paid = 0;
  for (const c of list) {
    if (!c || !c.id || done.includes(String(c.id))) continue;
    addStars(p, -Math.max(0, Math.floor(+c.n) || 0));
    paid += Math.max(0, Math.floor(+c.n) || 0);
    done.push(String(c.id)); if (done.length > 100) done.splice(0, done.length - 100);
  }
  if (game && game.persist) game.persist();
  const r = await api('/api/mail/charges/ack', { body: { ids: list.map((c) => c.id) } });
  if (r.ok && r.data.user) online.user = Object.assign({}, online.user, r.data.user);
  return paid;
}

/** Pay the ATpower the server charged for started PvP matches (once per charge id: p.atChargesDone), then ack.
 *  -> ATpower paid now */
export async function applyAtCharges(game) {
  const p = activeProfile(game), list = (online.user && online.user.atCharges) || [];
  if (!p || !list.length) return 0;
  const done = Array.isArray(p.atChargesDone) ? p.atChargesDone : (p.atChargesDone = []);
  let paid = 0;
  for (const c of list) {
    if (!c || !c.id || done.includes(String(c.id))) continue;
    const n = Math.max(0, Math.floor(+c.n) || 0);
    addAt(p, -n); paid += n;
    done.push(String(c.id)); if (done.length > 200) done.splice(0, done.length - 200);
  }
  if (game && game.persist) game.persist();
  const r = await api('/api/pvp/at/ack', { body: { ids: list.map((c) => c.id) } });
  if (r.ok && r.data.user) online.user = Object.assign({}, online.user, r.data.user);
  return paid;
}
export const atNow = (game) => { const p = activeProfile(game); return p ? tickAt(p).cur : 0; };

/** The live line for a player in the real game (game/ws.js): what the server pushes. */
export function startLive(game) {
  import('./world_chat.js').then((W) => W.chatStart(game, api)).catch(() => null);   // WORLD CHAT panel + the last lines (2026-11-06)
  wsStart(game, {
    token: () => online.token,
    onOpen: (m) => { if (online.user && m.level) online.user.level = m.level; },
    onPush: (m) => {
      if (m.t === 'ban') { online.user = null; noteBan(game, m); }
      else if (m.t === 'kick') { import('./cloud_save.js').then((C) => C.noteExit(game, 'kick:' + (m.why || 'elsewhere'))).catch(() => null); stopLive(); game.goto('serverdown', { kicked: m.why || 'elsewhere' }, 'fade'); }
      else if (m.t === 'me') refreshMe(game).catch(() => null);
      else if (m.t === 'mail') import('./mail.js').then((M) => M.fetchServerMail(game, { p: activeProfile(game) })).then(() => { if (game.persist) game.persist(); }).catch(() => null);
      else if (m.t === 'chat' || m.t === 'chatDel' || m.t === 'chatErr') import('./world_chat.js').then((W) => W.chatPush(m)).catch(() => null);   // WORLD CHAT (2026-11-06)
      else if (m.t === 'ann') import('./announce.js').then((A) => { setTimeout(() => { A.ANN.lastPoll = -1e9; }, Math.random() * 5000); }).catch(() => null);   // spread over 5 s: not every player at the same moment
    },
  });
}
export const stopLive = () => wsStop();
