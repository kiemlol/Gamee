// SERVER ANNOUNCEMENT MARQUEE (user 2026-10-21, "ตัวหนังสือวิ่ง"): the server (server/announce.mjs) publishes short
// announcements - World Boss spawn (Sunday 12:00), server level kill / rise again, 1 hour left, next week's beast,
// custom texts from the back office. Every client polls GET /api/announce (every POLL_MS) and shows each new one ONCE
// (ids remembered in the save: game.save.annSeen) as a scrolling bar near the top of the screen: dark translucent bar,
// gold trim, the World Boss badge at the start, text sliding in from the RIGHT edge to the LEFT, `passes` times, then
// it hides. It is drawn over every scene (engine.js annRender) but WAITS while a PvP fight, a World Boss hunt, a
// cutscene / dialogue or a boss intro is on screen, and shows afterwards. Clicking it (outside fights) opens the World
// Boss lobby. Text = the player's language (EN / TH template + {boss} {place} {level} {next} {name} {nextBoss} {nextPlace}).
import { W } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, roundRect, glow, measure, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { wsOpen } from './ws.js';
import { isThai, tr } from '../core/i18n.js';
import { BOSSES } from '../data/enemies.js';
import { WB_PLACE } from '../data/world_boss.js';

export const POLL_MS = 20000;
const POLL_LIVE_MS = 300000;   // the live line brings each new one (t: 'ann'), so asking is only a safety net (user 2026-11-06: server traffic)
export const BAR = { x: 636, y: 104, w: 724, h: 46 };   // between the camp profile card (left) and the top-right icons
const SEEN_MAX = 80;
const ICON = 'icons/hub/worldboss_v1';
export const ANN = { queue: [], cur: null, lastPoll: -1e9, polling: false, fetch: null, hidden: false };

const bossN = (id) => { const b = BOSSES[id]; return b && b.th && isThai() ? b.th : tr((b && b.name) || id || ''); };   // the Three Kingdoms beasts carry their Thai name (th)
const placeN = (id) => tr(WB_PLACE[id] || '');
/** Announcement -> the text in the current language. */
export function annText(a, thai = isThai()) {
  const v = (a && a.vars) || {};
  const t = String((thai ? a.th || a.en : a.en || a.th) || '');
  const vars = { boss: bossN(v.bossId), place: placeN(v.bossId), level: v.level, next: v.next != null ? v.next : v.level, name: v.name || '', nextBoss: bossN(v.nextBoss || v.bossId), nextPlace: placeN(v.nextBoss || v.bossId) };
  return t.replace(/\{(\w+)\}/g, (all, k) => (vars[k] != null ? String(vars[k]) : all));
}
const seenOf = (game) => { const s = game && game.save; if (!s) return []; if (!Array.isArray(s.annSeen)) s.annSeen = []; return s.annSeen; };
/** New announcements from the server list -> queued (each id once per save). -> number queued */
export function ingest(game, list, nowMs = Date.now()) {
  const seen = seenOf(game);
  let n = 0;
  for (const a of Array.isArray(list) ? list : []) {
    if (!a || typeof a.id !== 'string' || seen.includes(a.id) || ANN.queue.some((q) => q.id === a.id) || (ANN.cur && ANN.cur.id === a.id)) continue;
    if (a.until && nowMs > a.until + 60000) continue;   // (clock skew slack)
    ANN.queue.push(Object.assign({}, a));
    n++;
  }
  ANN.queue.sort((x, y) => x.at - y.at);
  return n;
}
/** A moment where a marquee must wait (fights, cutscenes, dialogue). */
export function busyScene(game) {
  if (!game) return true;
  const n = game.sceneName, sc = game.scene, run = game.run;
  if (['intro', 'intro_modern', 'boot', 'dialogue'].includes(n)) return true;
  if (n === 'room' && run && ((run.training && run.training.pvp) || run.worldBoss)) return true;
  const w = sc && sc.world;
  if (w && ((w.cinematicT || 0) > 0 || (w.letterbox || 0) > 0.05)) return true;
  if (game.overlays && game.overlays.some((o) => o && /dialog|cutscene|story/i.test(o.constructor && o.constructor.name || ''))) return true;
  return false;
}
/** Width the text needs (cached per announcement). */
function textW(ctx, a) { if (a._w == null || a._lang !== isThai()) { a._lang = isThai(); a._txt = annText(a); a._w = ctx ? measure(ctx, a._txt, 26, 'body', 800) : a._txt.length * 13; } return a._w; }
/** Start the next queued announcement (when nothing runs and the scene allows it). */
export function annUpdate(game, dt) {
  const t = (game && game.time) || 0;
  if (ANN.fetch && !ANN.polling && t * 1000 - ANN.lastPoll >= (wsOpen() ? POLL_LIVE_MS : POLL_MS)) {
    ANN.polling = true; ANN.lastPoll = t * 1000;
    Promise.resolve(ANN.fetch()).then((r) => { if (r && r.ok && r.data) ingest(game, r.data.list, Date.now() + ((r.data.serverTime || Date.now()) - Date.now())); }).catch(() => {}).finally(() => { ANN.polling = false; });
  }
  const busy = busyScene(game);
  if (!ANN.cur && ANN.queue.length && !busy) {
    ANN.cur = ANN.queue.shift();
    ANN.cur.x = 0; ANN.cur.pass = 0; ANN.cur.fade = 0; ANN.cur.out = 0;
    const seen = seenOf(game); seen.push(ANN.cur.id); if (seen.length > SEEN_MAX) seen.splice(0, seen.length - SEEN_MAX);
    if (game.persist) game.persist();
    if (game.audio) game.audio.sfx('ui_card', { vol: 0.6 });
  }
  const a = ANN.cur;
  if (!a) return;
  if (busy) { a.pauseFade = Math.min(1, (a.pauseFade || 0) + dt * 4); return; }   // a fight / cutscene started: freeze + hide, resume after
  a.pauseFade = Math.max(0, (a.pauseFade || 0) - dt * 4);
  a.fade = Math.min(1, a.fade + dt * 3);
  if (a.done) { a.out += dt * 3; if (a.out >= 1) ANN.cur = null; return; }
  const tw = a._w || 600, span = BAR.w - 70 + tw;
  a.x += (a.speed || 170) * dt;
  if (a.x >= span) { a.x = 0; a.pass++; if (a.pass >= Math.max(1, a.passes || 2)) a.done = true; }
  // click = World Boss lobby (only on menu scenes - never in the middle of a run)
  const m = input.mouse, mm = input.menu ? input.menu('kb1') : null;
  if (mm && mm.click && m && m.x >= BAR.x && m.x <= BAR.x + BAR.w && m.y >= BAR.y && m.y <= BAR.y + BAR.h && !game.run && game.scenes && game.scenes.worldboss && game.sceneName !== 'worldboss' && !game.overlays.length) {
    if (a.type === 'wpoint') return;   // a war map capture: no World Boss lobby
    a.done = true;
    game.goto('worldboss', { back: game.sceneName === 'hub' ? 'hub' : 'hub' }, 'fade');
  }
}
/** Draw the marquee (engine.js render, over every scene). */
export function annRender(ctx, game) {
  const a = ANN.cur;
  if (!a) return;
  const k = a.fade * (1 - Math.min(1, a.out || 0)) * (1 - (a.pauseFade || 0));
  if (k <= 0.01) return;
  const w0 = game && game.sceneName === 'room' && game.scene && game.scene.world;
  const tw = textW(ctx, a), B = (w0 && w0.boss) || (game && game.sceneName === 'worldboss') ? Object.assign({}, BAR, { y: BAR.y + 30 + (w0 ? 32 : 0) })
    : game && game.sceneName === 'warmap' ? Object.assign({}, BAR, { y: 158 }) : BAR;   // the war map: under its carved header sign   // a boss room: under the boss HP bar; the lobby: under its title plank
  ctx.save();
  ctx.globalAlpha *= k;
  glow(ctx, B.x + B.w / 2, B.y + B.h / 2, B.w * 0.55, '#ffcf70', 0.18);
  ctx.fillStyle = 'rgba(14,8,10,0.82)'; roundRect(ctx, B.x, B.y, B.w, B.h, B.h / 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#e8b44a'; ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,230,160,0.55)'; roundRect(ctx, B.x + 4, B.y + 4, B.w - 8, B.h - 8, (B.h - 8) / 2); ctx.stroke();
  // scrolling text, clipped to the bar (right of the badge)
  ctx.save();
  ctx.beginPath(); roundRect(ctx, B.x + 62, B.y + 2, B.w - 66, B.h - 4, (B.h - 4) / 2); ctx.clip();
  const x = B.x + B.w - a.x;
  text(ctx, a._txt, x, B.y + B.h / 2 + 1, { size: 26, font: 'body', weight: 800, color: a.type === 'kill' ? '#ffd0a0' : '#fff2c8', stroke: '#1a0c06', sw: 4, align: 'left' });
  ctx.restore();
  // the World Boss badge at the start of the bar (custom texts too: it is the server's voice)
  const cx = B.x + 30, cy = B.y + B.h / 2;
  glow(ctx, cx, cy, 44, '#ff6a4a', 0.35 + 0.15 * Math.sin(((game && game.time) || 0) * 5));
  const ic = a.type === 'wpoint' ? 'icons/place/watchtower' : ICON;   // war map captures: the tower badge
  if (assets.has(ic)) drawSprite(ctx, ic, cx, cy + 27, { h: 54 });
  else { ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fillStyle = '#a0202a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffd36a'; ctx.stroke(); text(ctx, '!', cx, cy + 1, { size: 26, color: '#fff', sw: 0 }); }
  ctx.restore();
  void tw;
}
/** Install on a game: engine hooks + the poll (fetchFn() -> api('/api/announce') result). */
export function installAnnouncements(game, fetchFn) {
  if (!game || game._annInstalled) return;
  game._annInstalled = true;
  ANN.fetch = fetchFn || null;
  game.annUpdate = (dt) => { try { annUpdate(game, dt); } catch (e) { /* never breaks the game */ } };
  game.annRender = (ctx) => { try { annRender(ctx, game); } catch (e) { /* */ } };
}
void W;
