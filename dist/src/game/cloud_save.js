// LOGIN + SAVE ON THE SERVER, step 1 of the anti-cheat plan (user 2026-11-05: "บังคับล็อกอิน"). Nobody plays without an account; the save belongs to the account and lives on the server (POST / GET /api/save, server/online.mjs), localStorage is only a copy for this browser.
// The client still decides its own numbers until step 3 (money + bags on the server): this step moves the storage, the server only clamps totals.
// Which copy wins at login: the server's, unless this browser holds changes made on top of that same revision and not sent yet (closed the tab, lost the net). A browser save never used with an account goes to the first account that logs in; after that it is that account's alone.
// Tests and tools: headless runs and ?scene= links on this computer skip all of this, and their saves are never sent.
import { online, api, restoreToken, noteBan, refreshMe, startLive, stopLive, googlePickup, guestStart } from './online.js';
import { defaultSave, mergeDeep, SAVE_KEY } from '../core/engine.js';
import { storage } from '../core/env.js';
import { loadProfiles, activeProfile } from './profile.js';

const LOCAL_ONLY = ['account', 'settings', 'ban', 'cloudOwner', 'cloudRev', 'cloudDirty', 'cloudWipe'];
const SEND_AFTER = 4000;
const cloud = { on: false, game: null, timer: 0, busy: false, again: false, base: null, hold: 0, reload: false, conflict: false, lost: [] };
// WHY THE GAME LEFT BY ITSELF (user 2026-11-09: "เกมบางครั้งเด้งออกเอง" during AUTO): the reason is kept here, then told to the server log on the next start.
const EXIT_KEY = 'boh_exit', LIVE_KEY = 'boh_live', LIVE_MS = 15000;
const exitInfo = (game, why) => ({ why, at: Date.now(), scene: game.sceneName || '', auto: game.autoplay && game.autoplay.state && game.autoplay.state.on ? 1 : 0, run: game.run ? 1 : 0 });
export function noteExit(game, why) { storage.set(EXIT_KEY, exitInfo(game, why)); }
function sendExit(game, i) { api('/api/perf', { body: { why: 'exit', dev: game.device || 'pc', ua: String((globalThis.navigator && navigator.userAgent) || ''), scene: i.scene, note: `${i.why} auto=${i.auto} run=${i.run} ${Math.round((Date.now() - i.at) / 1000)}s ago` } }).catch(() => null); }
function reportExit(game) {
  const e = storage.get(EXIT_KEY), L = storage.get(LIVE_KEY);
  storage.remove(EXIT_KEY); storage.remove(LIVE_KEY);
  const i = e || (L && Date.now() - L.at < LIVE_MS * 8 ? Object.assign(L, { why: 'killed' }) : null);   // still marked as playing, no goodbye: the browser or the OS ended the page
  if (i) sendExit(game, i);
}
/** Another device really has the account: the server's copy is the real one, but a fight on screen runs to its end first. */
function reloadWhenFree(game, why) {
  if (cloud.conflict) return;
  cloud.conflict = true;
  let t = 0;
  const go = () => {
    if (game.run) return;
    if (t) clearInterval(t);
    game.save.cloudDirty = false; writeLocal(game); noteExit(game, why);
    if (globalThis.location) globalThis.location.reload();
  };
  if (game.run) t = setInterval(go, 500); else go();
}
export const cloudOn = () => cloud.on;
const isLocalHost = () => { const h = globalThis.location && globalThis.location.hostname; return h === 'localhost' || h === '127.0.0.1' || h === '[::1]'; };
/** Test links: ?scene=... on this computer, or a headless tool. */
export const cloudSkipped = (game) => !!globalThis.__HEADLESS__ || (isLocalHost() && !!(game && game.params && game.params.scene));

function forServer(save) { const o = {}; for (const k of Object.keys(save)) if (!LOCAL_ONLY.includes(k)) o[k] = save[k]; return o; }
function writeLocal(game) { storage.set(SAVE_KEY, game.save); }
/** Every game.persist(): this browser's copy now, the server a moment later. */
function watch(game) {
  if (cloud.game === game) return;
  cloud.game = game; cloud.on = true; cloud.base = game.persist;
  game.persist = function persist() { const s = this.save; if (s) s.cloudDirty = true; cloud.base.call(this); if (!cloud.timer) cloud.timer = setTimeout(() => { cloud.timer = 0; sendSave(game); }, SEND_AFTER); };
  if (globalThis.addEventListener) globalThis.addEventListener('pagehide', () => { storage.remove(LIVE_KEY); sendSave(game, true); });
  if (game.ctx && game.ctx.isGL) game.ctx.onGl = (why) => { if (why === 'failed') noteExit(game, 'gl-failed'); else sendExit(game, exitInfo(game, 'gl-restored')); };
  if (!globalThis.__HEADLESS__ && globalThis.document) {
    setInterval(() => { if (!document.hidden) storage.set(LIVE_KEY, exitInfo(game, '')); }, LIVE_MS);
    document.addEventListener('visibilitychange', () => { if (document.hidden) storage.remove(LIVE_KEY); });
  }
}
/** The server's word on Star Tokens + gacha state (the wallet): what it did not accept is taken back, what was earned while this was on its way stays. */
function applyWallet(s, sent, wallet) {
  if (!wallet) return;
  for (const p of s.profiles || []) {
    const w = wallet[p.id]; if (!w) continue;
    const was = (sent.profiles || []).find((x) => x.id === p.id);
    p.stars = Math.max(0, w.stars + ((+p.stars || 0) - (was ? +was.stars || 0 : w.stars)));
    if (w.stamina) { p.stamina = Object.assign(p.stamina || {}, w.stamina); }
    if (w.exp != null) p.exp = Math.max(0, w.exp + ((+p.exp || 0) - (was ? +was.exp || 0 : w.exp)));
    p.gold = Math.max(0, w.gold + ((+p.gold || 0) - (was ? +was.gold || 0 : w.gold)));
    if (!p.shrine || typeof p.shrine !== 'object') p.shrine = {};
    const wasS = was && was.shrine ? +was.shrine.feathers || 0 : w.silver;
    p.shrine.feathers = Math.max(0, w.silver + ((+p.shrine.feathers || 0) - wasS));
    if (w.gacha) p.gacha = Object.assign(p.gacha && typeof p.gacha === 'object' ? p.gacha : {}, w.gacha);
    if (w.gachaGot) import('./market_heroes.js').then((M) => M.syncGachaMarks(p, w.gachaGot)).catch(() => null);   // the server's gacha counts -> sellable generals
  }
}
/** Send everything now and wait (before a call that reads the save on the server). */
export async function syncNow(game) {
  if (cloud.timer) { clearTimeout(cloud.timer); cloud.timer = 0; }
  for (let i = 0; i < 100 && cloud.busy; i++) await new Promise((r) => setTimeout(r, 30));
  return sendSave(game);
}
/** Send the save if it changed. -> 'sent' | 'clean' | 'busy' | 'failed' | 'conflict' */
export async function sendSave(game, leaving = false) {
  const s = game.save;
  if (cloud.conflict) return 'conflict';   // the server's copy wins: reloadWhenFree is waiting for the fight to end
  if (cloud.hold > 0 && !leaving) { cloud.again = true; return 'busy'; }   // a ticket is on its way: it goes first
  if (!cloud.on || !s || !s.cloudDirty || !online.token) return 'clean';
  if (cloud.busy) { cloud.again = true; return 'busy'; }
  cloud.busy = true;
  const sentAt = JSON.stringify(forServer(s));
  let out = 'failed';
  const sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const lostAnswer = () => { cloud.lost.push(sid); if (cloud.lost.length > 8) cloud.lost.shift(); };   // it may have arrived: the next send names it, so the server knows the newer rev was ours
  try {
    const r = await api('/api/save', { body: { rev: +s.cloudRev || 0, wipe: +s.cloudWipe || 0, save: JSON.parse(sentAt), sid, lost: cloud.lost }, keepalive: leaving });
    if (r.offline) lostAnswer();
    if (r.ok) {
      cloud.lost = [];
      s.cloudRev = r.data.rev; out = 'sent';
      const same = JSON.stringify(forServer(s)) === sentAt;   // compared BEFORE the wallet (user 2026-11-09 "ส่งเซฟไม่สำเร็จ"): the server's own Stamina clock always differs, so every save stayed "dirty", went again every 4 s and a press cost 4 sends (limit 60 a minute)
      applyWallet(s, JSON.parse(sentAt), r.data.wallet);
      if (r.data.reload) cloud.reload = true;   // the server took something out: load its copy as soon as no fight is running
      if (same) s.cloudDirty = false;   // changed while sending: it goes again
      writeLocal(game);
    } else if (r.status === 409) {   // played on another device since: the server's copy is the real one
      out = 'conflict'; s.cloudDirty = false;
      if (r.data && r.data.fresh) s.cloudWipe = +r.data.wipe || 0;   // the account was reset: keep the stamp so the fresh save is accepted
      writeLocal(game);
      if (!leaving) reloadWhenFree(game, r.data && r.data.fresh ? 'reset' : 'conflict');
    } else if (r.data && r.data.banned) noteBan(game, r.data);
  } catch (e) { console.warn('[cloud] send failed', e); lostAnswer(); }
  cloud.busy = false;
  if (cloud.reload && !game.run && globalThis.location && !leaving && !globalThis.__HEADLESS__) { s.cloudDirty = false; writeLocal(game); noteExit(game, 'server-cut'); globalThis.location.reload(); return out; }
  if (out === 'sent' && (cloud.again || s.cloudDirty)) { cloud.again = false; if (!cloud.timer) cloud.timer = setTimeout(() => { cloud.timer = 0; sendSave(game); }, SEND_AFTER); }
  return out;
}
/** After login: put the account's save in the game. -> true, or false when the server cannot be reached. */
export async function loadServerSave(game) {
  const r = await api('/api/save');
  if (!r.ok) return false;
  const key = String(online.user.id).toLowerCase(), local = game.save, keep = { account: local.account, settings: local.settings };
  const mine = local.cloudOwner === key, srv = r.data.save, rev = +r.data.rev || 0;
  const wipe = Math.floor(+r.data.wipe || 0);
  const use = (data, dirty) => {
    game.save = mergeDeep(defaultSave(), data);
    Object.assign(game.save, keep, { cloudOwner: key, cloudRev: rev, cloudDirty: dirty, cloudWipe: wipe });
    loadProfiles(game); writeLocal(game);
  };
  // THE ACCOUNT WAS RESET ON THE SERVER (user 2026-11-15): start over here too, whatever this browser still holds. Without this the
  // old local save would be pushed back up and the reset would undo itself on the next login.
  if (wipe && Math.floor(+local.cloudWipe || 0) !== wipe) {
    use(srv || {}, false);
    watch(game); startLive(game); reportExit(game);
    { const N = await import('./market_net.js'); game.marketBackend = new N.ServerBackend(game); game.market = null; }
    { const A = await import('./acts.js'); A.setActLink(actLink); }
    return true;
  }
  if (srv) { if (mine && local.cloudDirty && (+local.cloudRev || 0) === rev) { local.cloudOwner = key; loadProfiles(game); } else use(srv, false); }
  else if (!local.cloudOwner) { local.cloudOwner = key; local.cloudRev = 0; local.cloudDirty = true; writeLocal(game); }   // the first login of this browser: its old save moves to this account
  else if (mine) { local.cloudRev = 0; local.cloudDirty = true; writeLocal(game); }
  else use({}, false);   // this browser's save is another account's: a new account starts empty
  watch(game); startLive(game); reportExit(game);
  { const N = await import('./market_net.js'); game.marketBackend = new N.ServerBackend(game); game.market = null; }
  { const A = await import('./acts.js'); A.setActLink(actLink); }
  const sent = game.save.cloudDirty ? await sendSave(game) : 'clean';
  if (sent === 'failed') console.warn('[cloud] the first send failed, it will be sent again');
  return true;
}
/** Boot: may this player go on? -> 'ok' | 'login' | 'banned' | 'down' */
export async function cloudGate(game) {
  if (cloudSkipped(game)) return 'ok';
  if (await googlePickup(game) === 'banned') return 'banned';   // back from Sign in with Google (#glogin=<one-time code>)
  restoreToken(game);
  // เปิดเกมครั้งแรก: ขอบัญชีชั่วคราวจากเซิร์ฟเวอร์ให้เลย แอปจะได้เข้าเกมได้เสมอ ไม่ค้างหน้าบังคับกรอก
  // (Google Play ตีตก 2026-11-26 "แอปไม่เปิดหรือโหลด" เพราะคนรีวิวค้างที่หน้าล็อกอิน) ผูกบัญชีถาวรทีหลังได้
  if (!online.token) {
    const g = await guestStart(game).catch(() => null);
    if (!g || !g.ok || !online.token) return g && g.offline ? 'down' : 'login';
  }
  const r = await api('/api/me');
  if (r.data && r.data.banned) { noteBan(game, r.data); return 'banned'; }
  if (r.offline) return 'down';
  if (!r.ok) { online.token = null; return 'login'; }
  online.user = r.data.user; online.pvp = r.data.pvp;
  if (!await loadServerSave(game)) return 'down';
  await refreshMe(game).catch(() => null);   // postage etc. on the real save
  import('./play_billing.js').then((B) => B.resumePurchases(game)).catch(() => null);   // Android app: a top-up whose answer never arrived
  return 'ok';
}
/** A fight or a trip started: the ticket from the server (1 Stamina, this fight's rewards). The game goes on while it comes; saves wait for it, so the rewards never get there first. */
export async function askTicket(game, kind, cost = 1) {
  if (!cloud.on || !online.token) return null;
  const p = activeProfile(game); if (!p) return null;
  const boss = game._huntBoss || null; game._huntBoss = null;   // a hunt from the Hunt Book: the server counts them per day
  cloud.hold = (cloud.hold || 0) + 1;
  let r = null;
  try { r = await api('/api/run/start', { body: { pid: p.id, kind, cost, boss } }); } catch (e) { console.warn('[cloud] ticket failed', e); }
  cloud.hold--;
  if (r && r.data && r.data.stamina) p.stamina = Object.assign(p.stamina || {}, r.data.stamina);
  if (r && r.status === 402) console.warn('[cloud] no Stamina on the server: this fight has no ticket');
  if (cloud.again) { cloud.again = false; sendSave(game); }
  return r;
}
/** Acts (game/acts.js): the save goes first, then the server runs the act; saves wait until this client has run it too. */
const actLink = {
  on: () => cloud.on && !!online.token,
  async ask(game, name, args, pid, now) {
    // fix 2026-11-06 (user: "กดรับพลังมันขึ้นแบบนี้ ไม่สำเร็จ", "กดคุยกับ npc ... กดไม่ได้"): a save that changed a little WHILE it was being
    // sent (a running buff timer, Stamina ticking) stayed "dirty", so every act said "ส่งเซฟไม่สำเร็จ". Now: send again a few times; a save the
    // server took ('sent') is enough - the rest goes with the next save. Only a real failure / conflict (or a save still waiting) stops the act.
    let out = 'clean';
    for (let i = 0; i < 4; i++) {
      out = await syncNow(game);
      if (!game.save.cloudDirty || out === 'failed' || out === 'conflict') break;
      await new Promise((r) => setTimeout(r, 120));
    }
    if (out === 'failed' || out === 'conflict' || (game.save.cloudDirty && out !== 'sent')) return { error: 'ส่งเซฟไม่สำเร็จ ลองอีกครั้ง' };
    cloud.hold = (cloud.hold || 0) + 1;
    const r = await api('/api/act', { body: { act: name, pid, args, now, rev: +game.save.cloudRev || 0 } });
    if (!r.ok || !r.data || !r.data.tape) return { error: r.error || 'ต่อเซิร์ฟเวอร์ไม่ได้ ลองอีกครั้ง' };
    return { tape: r.data.tape, now: r.data.now };
  },
  done(game) { cloud.hold = Math.max(0, (cloud.hold || 0) - 1); if (cloud.again) { cloud.again = false; sendSave(game); } },
};
/** Saves wait while the server moves goods (market): the goods must be on its books before the save that shows them. */
export async function whileHolding(game, fn) {
  cloud.hold = (cloud.hold || 0) + 1;
  try { return await fn(); } finally { cloud.hold--; if (cloud.again) { cloud.again = false; sendSave(game); } }
}
/** Log out button: send what is left first. */
export async function flushSave(game) { stopLive(); if (cloud.timer) { clearTimeout(cloud.timer); cloud.timer = 0; } return sendSave(game); }
