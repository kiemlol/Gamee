// Camp corner of the EXPEDITIONS (docs/ARCH.md §20): Margaret's map easel (props/margaret_map_board, station 'expedition',
// key X; the old map table was removed 2026-10-21) and Margaret the scout standing in front of it (props/expedition_scout_0|1: idle / spyglass-pointing), her speech
// bubbles (Thai via speechBubble -> i18n.say), a "!" badge over the easel when parties are back (+ a toast on entering
// the camp) or an hourglass with the next return time. Used by hub.js (expeditionHubUpdate / expeditionHubRender) and
// hub_layout.js (PROPS draw hook drawWren). Cosmetic only: Math.random is fine here.
// NPC2 camp townsfolk (CampNpc) stand idle at their spots and go on fetch trips (game/npc_fetch.js): gift marker + HUD
// badge when back, E nearby / click to collect, "away - back in Xh" tag at an empty spot. Debug: ?npcfetch=, ?npcff=,
// window.__game.npcFetch.ff(h) / .force(st) / .state().
import { drawSprite, drawShadow, text, glow, roundRect } from '../core/render.js';
import { assets } from '../core/assets.js';
import { EYE_K } from '../data/eyes.js';
import { tr } from '../core/i18n.js';
import { speechBubble } from './hub_ui.js';
import { glyph } from './screens_ui.js';
import { activeProfile } from '../game/profile.js';
import { expOf, progressOf, readyCount, fightCount, fmtDur, seedDemo } from '../game/expedition.js';
import { campNpcs, seedBondsDemo } from '../game/explore_bonds.js';
import { NPC_ROSTER, CAMP_SPOTS } from '../data/explore_npcs.js';
import { drawNpc, artHeight } from './explore_art.js';
import { addExpVisitors, updateExpVisitors } from './hub_exp_visitors.js';
import { fightAlert } from './expedition_ui.js';
import { input } from '../core/input.js';
import { itemName } from '../data/items.js';
import {
  syncFetch, fetchOf, collectFetch, fastForward, forceFetch, giftsWaiting, fetchState, pick, HOUR,
  FETCH_LEAVE_LINES, FETCH_BACK_LINES, FETCH_GIVE_LINES, FETCH_FULL_LINE,
} from '../game/npc_fetch.js';

// ------------------------------------------------------------------ Explore v2: NPCs living in the camp
/** A befriended NPC (bond 100 %, invited) standing at its camp spot (idle only: NPC2 have no walk cycle), chatting in
 *  speech bubbles (Thai). Fetch trips (game/npc_fetch.js): it fades out when it leaves to gather its liked materials,
 *  fades back in when it returns and shows a gift marker until the player collects the haul (E nearby / click it). */
const FETCH_NEAR = 150;   // px: E collects within this range of a returned NPC
class CampNpc {
  constructor(id, spot, st = 'home') {
    this.id = id; this.N = NPC_ROSTER[id]; this.x = spot.x; this.y = spot.y; this.home = spot;
    this.facing = Math.random() < 0.5 ? -1 : 1;
    this.bubble = null; this.lineCd = 4 + Math.random() * 8; this.moving = false; this.wave = 0;
    this.isPlayer = false; this.h = artHeight(this.N.art);
    this.talkF = this.N.art && this.N.art.frames === 4 ? 3 : 1;   // 4-pose sheets: 1 = walk (never used), 3 = talk
    this.st = st; this.vis = st === 'away' ? 0 : 1; this.leaveT = 0; this.giftT = Math.random() * 3;
    this.sitting = st === 'away';   // hub_npc separate() skips 'sitting' actors: an away NPC pushes nobody
  }
  say(text, dur = 3) { this.bubble = { text, t: 0, dur }; }
  /** game/npc_fetch.js events: 'left' (say goodbye, then fade out) / 'back' (fade in, "I brought something!"). */
  setFetch(st, ev) {
    if (ev === 'left' && this.vis > 0.5) { this.say(pick(FETCH_LEAVE_LINES), 2.8); this.wave = 1.2; this.leaveT = 2.6; }
    else if (ev === 'back') { this.vis = Math.min(this.vis, 0.05); this.say(pick(FETCH_BACK_LINES), 3.4); this.wave = 1.4; }
    this.st = st;
    if (st !== 'away') { this.sitting = false; this.leaveT = 0; if (this.vis <= 0) this.vis = 0.05; }
  }
  update(dt, hub) {
    this.wave = Math.max(0, this.wave - dt); this.lineCd -= dt; this.giftT += dt;
    if (this.bubble) { this.bubble.t += dt; if (this.bubble.t > this.bubble.dur) this.bubble = null; }
    if (this.st === 'away') {
      if (this.leaveT > 0) this.leaveT -= dt;
      else { this.vis = Math.max(0, this.vis - dt * 1.6); if (this.vis <= 0) { this.sitting = true; this.bubble = null; } }
    } else this.vis = Math.min(1, this.vis + dt * 1.6);
    // idle only: drift back to the spot when separate() nudged us
    this.x += (this.home.x - this.x) * Math.min(1, dt * 6); this.y += (this.home.y - this.y) * Math.min(1, dt * 6);
    if (this.st === 'away') return;
    const P = hub.player, near = P && Math.hypot(P.x - this.x, P.y - this.y) < 200;
    if (near && P && !this.bubble) this.facing = P.x >= this.x ? 1 : -1;
    if (this.lineCd <= 0 && !this.bubble && (near || Math.random() < dt * 0.05)) {
      this.lineCd = 10 + Math.random() * 10; this.wave = near ? 1.2 : 0;
      if (near && P) this.facing = P.x >= this.x ? 1 : -1;
      this.say(this.st === 'back' ? pick(FETCH_BACK_LINES) : this.N.camp[Math.floor(Math.random() * this.N.camp.length)], 3.2);
    }
  }
  /** Mouse over the NPC body or its gift marker. */
  hit(mx, my) {
    if (this.vis < 0.5) return false;
    if (Math.abs(mx - this.x) < 44 && my > this.y - this.h && my < this.y + 10) return true;
    return this.st === 'back' && Math.hypot(mx - this.x, my - (this.y - this.h - 40)) < 34;
  }
  draw(ctx, t) {
    if (this.vis <= 0.01) return;
    ctx.save(); ctx.globalAlpha *= this.vis;
    drawNpc(ctx, this.id, this.x, this.y, { flip: this.facing < 0, frame: this.wave > 0 ? 2 : this.bubble ? this.talkF : 0, sy: 1 + Math.sin(t * 2.3 + this.x) * 0.015 });
    ctx.restore();
  }
  drawBubble(ctx) {
    const b = this.bubble;
    if (b && this.vis > 0.05) speechBubble(ctx, b.text, this.x, this.y - this.h - 14, { size: 20, maxW: 280, pop: Math.max(0.2, Math.min(1, b.t / 0.15)), alpha: Math.min(this.vis, (b.dur - b.t) / 0.3), border: this.N.color ? '#2a1a0e' : undefined });
    else if (this.st === 'back' && this.vis > 0.05) giftMarker(ctx, this.x, this.y - this.h - 40 + Math.sin(this.giftT * 4) * 5, this.giftT, this.vis);
  }
}

/** The "a present for you" marker over a returned NPC: a glowing gold disc with a little gift box and a "!" tag. */
function giftMarker(ctx, x, y, t, alpha = 1, k = 1) {
  const s = (1 + Math.sin(t * 6) * 0.07) * k;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.scale(s, s);
  glow(ctx, 0, 0, 64, '#ffd23f', 0.42);
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fillStyle = '#ffd23f'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#2a1406'; ctx.stroke();
  // gift box
  ctx.lineWidth = 2.5;
  ctx.fillStyle = '#e8463a'; roundRect(ctx, -13, -4, 26, 17, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff6a5a'; roundRect(ctx, -15, -11, 30, 8, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe9a0'; ctx.fillRect(-3, -11, 6, 24);
  ctx.beginPath(); ctx.ellipse(-6, -14, 6, 4, -0.5, 0, Math.PI * 2); ctx.ellipse(6, -14, 6, 4, 0.5, 0, Math.PI * 2); ctx.fillStyle = '#ffe9a0'; ctx.fill(); ctx.stroke();
  // "!" tag
  ctx.beginPath(); ctx.arc(21, -19, 11, 0, Math.PI * 2); ctx.fillStyle = '#c2361c'; ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, '!', 21, -18, { size: 17, color: '#fff', sw: 0 });
  ctx.restore();
}

/** Where the table and Margaret stand (hub_layout PROPS / STATIONS read these). */
// V8.1: Explore moved to the old Shrine spot (left side); the scout is now MIRO the jeweler (Milo's Jeweler
// costume art, user pick #4) - she replaces Margaret everywhere. Eye-line size rule: Milo's camp height x her eye factor.
export const WREN = { x: 272, y: 790, h: Math.round(150 * 108 / 110 * (EYE_K['heroes/skins/ironbloom'] || 1)) };   // Margaret, LEFT of the table, facing it
// (user 2026-10-21: the map table was removed; Margaret's Map Pinboard Easel (props/margaret_map_board, backdrop #4 of
// docs/margaret_backdrops) stands snug BEHIND her, peeking out a little on her right - it is now the Explore station prop)
export const MAP_BOARD = { x: WREN.x + 40, y: WREN.y - 24, h: 150, r: 30 };
export const EXP_STATION = { x: 400, y: 806, label: 'Explore', icon: 'eye', key: 'X' };   // right of Margaret + her easel (was 492, 812 by the table)
const SPR = 'heroes/skins/ironbloom_';   // Iron Bloom (NPCTOWN bomber_b2_10, user 2026-10-29: "margaret เปลี่ยนเป็น Iron Bloom"): frame 0 idle, frame 3 pose   // frame 0 idle wave, frame 3 pointing
export const SCOUT_NAME = 'Margaret';

const FIGHT_LINE = 'Commander! A party is waiting for your orders. Battle time!';   // Explore v2: a battle waits
const W = { t: 0, point: 0, pointCd: 4, bubble: null, lineCd: 3, greetCd: 0, ready: 0, fights: 0, active: 0, next: 0, scanT: 0, near: false, started: false, nameA: 0 };
const IDLE_LINES = [
  'I mapped every rock around here. Well, almost every rock.',
  'Bring a pickaxe to the mines. Trust me.',
  'Cautious, balanced or greedy? Pick a stance before they leave!',
  'The fog hides so many secrets. Scout a place to see what is next to it.',
  'Every road in Arcadus leads to a new story. Some lead to two!',
  'I polish gems in the morning and maps in the evening. Busy, busy!',
  'The Gloom smudged my map again. More question marks!',
  'Injured heroes heal at camp. Faster with a few Herbs. Just saying!',
  'A friend on the road is worth ten maps. Help the villagers you meet!',
  'Neko wanted to buy my best gem. I said no. She purred at me for an hour.',
  'A party back from a long trip deserves a warm meal. And a long nap.',
  'Greedy parties bring home more loot. And use more bandages. Choose wisely!',
];
const say = (s, dur = 3.2) => { W.bubble = { text: s, t: 0, dur }; };

/** PROPS draw hook: Margaret behind the map table (faces the camp; spyglass pose now and then / when parties are back). */
export function drawWren(ctx, p, t) {
  const f = W.point > 0 ? 3 : 0;
  drawShadow(ctx, p.x, p.y, 30, 10, 0.34);
  const id = SPR + f;
  if (!assets.has(id)) {   // stand-in until the art exists: a little explorer hat on a stick figure
    ctx.save(); ctx.fillStyle = '#7a4a24'; ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = 4;
    roundRect(ctx, p.x - 18, p.y - 90, 36, 90, 12); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y - 108, 26, 0, Math.PI * 2); ctx.fillStyle = '#f2c8a0'; ctx.fill(); ctx.stroke();
    ctx.restore();
    return;
  }
  const sy = 1 + (0.5 + 0.5 * Math.sin(t * 2.2)) * 0.02;
  drawSprite(ctx, id, p.x, p.y, { h: p.h || WREN.h, flip: false, sy });   // stands left of the table, facing it
}

/** Called from HubScene.update. */
export function expeditionHubUpdate(hub, dt) {
  const p = hub.profile || activeProfile(hub.game);
  if (!p || !hub.player) return;
  W.t += dt; W.point = Math.max(0, W.point - dt); W.pointCd -= dt; W.lineCd -= dt; W.greetCd -= dt; W.scanT -= dt;
  if (W.bubble) { W.bubble.t += dt; if (W.bubble.t >= W.bubble.dur) W.bubble = null; }
  if (!W.started || hub._expHub !== true) {
    W.started = true; hub._expHub = true; W.scanT = 0; W.greetCd = 1.5;
    const gp = hub.game && hub.game.params;
    if (gp && gp.expdemo && gp.expdemo !== '0') seedDemo(hub.game, p, Date.now(), +gp.expdemo || 1);   // debug / shots (4: a battle waits)
    if (gp && gp.expbonds) seedBondsDemo(hub.game, p, gp.expbonds);                               // debug / shots: camp NPCs
    // NPC2 fetch trips (game/npc_fetch.js): debug ?npcfetch=back|away|home, ?npcff=<hours>; then bring the clocks up to now
    const now0 = Date.now();
    if (gp && ['back', 'away', 'home'].includes(gp.npcfetch) && !hub._npcFetchForced) { hub._npcFetchForced = true; forceFetch(p, gp.npcfetch, now0); }
    if (gp && gp.npcff && !hub._npcFetchFF) { hub._npcFetchFF = true; fastForward(p, (+gp.npcff || 0) * HOUR, now0); }
    syncFetch(p, now0);
    if (hub.game && hub.game.persist) hub.game.persist();
    // Explore v2: befriended NPCs living in the camp join the depth-sorted actors (bubbles drawn by the hub)
    hub._expNpcs = campNpcs(p).map((id, i) => new CampNpc(id, CAMP_SPOTS[i % CAMP_SPOTS.length], fetchOf(p, id, now0).st));
    if (Array.isArray(hub.actors)) hub.actors.push(...hub._expNpcs);
    // (the Explore story townsfolk now live in the camp as CampNpc above - campNpcs - with gifts and gathering trips; the
    // walking visitors of hub_exp_visitors.js are no longer added, 2026-10-30)
    const gifts = giftsWaiting(p).length;
    if (gifts && hub.toast) hub.toast('Gifts waiting!', `${gifts} friend${gifts > 1 ? 's are' : ' is'} back with presents  ·  walk over and press E`, '#ffb84a', 'exp');
    if (hub.game) hub.game.npcFetch = npcFetchDebug(hub, p);
    const sp = hub.params && hub.params.spot;
    if (sp === 'expedition' || (hub.params && hub.params.from === 'expedition')) {
      hub.player.x = EXP_STATION.x + 30; hub.player.y = EXP_STATION.y - 10; hub.player.facing = -1;
    }
    if (sp === 'margaret') { hub.player.x = WREN.x + 70; hub.player.y = WREN.y + 8; hub.player.facing = -1; }   // shots: by Margaret (Town Friendship)
  }
  if (W.scanT <= 0) {
    W.scanT = 0.5;
    const now = Date.now();
    const e = p.expedition ? expOf(p) : null;
    const was = W.ready;
    W.ready = e ? readyCount(p, now) : 0;
    const wasF = W.fights;
    W.fights = e ? fightCount(p, now) : 0;
    if (W.fights > 0 && (wasF === 0 || !hub._expFightToast)) {
      hub._expFightToast = true;
      if (hub.toast && !(hub.params && hub.params.from === 'expedition')) hub.toast('Battle waiting!', `${W.fights} part${W.fights > 1 ? 'ies need' : 'y needs'} your orders  ·  map table (X)`, '#ff6a5a', 'exp');
      W.point = 2.2; say(FIGHT_LINE, 3.4);
    }
    W.active = e ? e.active.length : 0;
    W.next = 0;
    if (e) for (const a of e.active) { const pr = progressOf(a, now); if (!pr.done && (!W.next || pr.remainMs < W.next)) W.next = pr.remainMs; }
    if (W.ready > 0 && (was === 0 || !hub._expToast)) {
      hub._expToast = true;
      if (hub.toast && !(hub.params && hub.params.from === 'expedition')) hub.toast('Explorers back!', `${W.ready} part${W.ready > 1 ? 'ies are' : 'y is'} home with loot  ·  map table (X)`, '#ffd23f', 'exp');
      W.point = 2.2; if (!W.fights) say('A party is back! Come hear their story!', 3.4);
    }
  }
  const P = hub.player, d = Math.hypot(P.x - WREN.x, P.y - WREN.y);
  W.near = d < 260;
  W.nameA += ((W.near ? 1 : 0) - W.nameA) * Math.min(1, dt * 6);
  if (W.near && W.greetCd <= 0 && !W.bubble) {
    W.greetCd = 16 + Math.random() * 8; W.point = 1.6;
    say(W.fights ? FIGHT_LINE : W.ready ? 'A party is back! Come hear their story!' : W.active ? 'Your heroes are still out there. Brave little explorers!'
      : Math.random() < 0.5 ? 'New lands beyond the hills! Want to send a party, {name}?' : 'Margaret, jeweler and scout, at your service!', 3.2);
  } else if (W.near && W.lineCd <= 0 && !W.bubble && Math.random() < dt * 0.4) {
    W.lineCd = 8 + Math.random() * 6;
    say(IDLE_LINES[Math.floor(Math.random() * IDLE_LINES.length)], 3.4);
  }
  if (W.pointCd <= 0) { W.pointCd = 6 + Math.random() * 6; if (!W.point) W.point = 1.4; }
  for (const n of hub._expNpcs || []) n.update(dt, hub);
  updateExpVisitors(hub, dt);
  fetchHubUpdate(hub, p, dt);
}

// ------------------------------------------------------------------ NPC2 fetch trips in the camp
const F = { scanT: 0, near: null };
/** Re-sync the trip clocks twice a second (leave / return lines), E or a click collects a returned NPC's haul. */
function fetchHubUpdate(hub, p, dt) {
  const list = hub._expNpcs || [];
  if (!list.length) { F.near = null; return; }
  F.scanT -= dt;
  if (F.scanT <= 0) {
    F.scanT = 0.5;
    fetchEvents(hub, p, syncFetch(p, Date.now()));
  }
  // nearest returned NPC in reach (stations / Neko / Margaret keep their E when the player stands by them)
  const P = hub.player;
  let best = null, bd = FETCH_NEAR;
  for (const n of list) {
    if (n.st !== 'back' || n.vis < 0.5) continue;
    const d = Math.hypot(P.x - n.x, P.y - n.y);
    if (d < bd) { bd = d; best = n; }
  }
  F.near = best && !hub.near ? best : null;
  if (hub.leaving || hub.themePick) return;
  let press = false;
  for (const dev of input.connected()) { const st = input.state(dev); if (input.isPad(dev) ? st.ultP : st.interactP) press = true; }
  if (press && F.near) { collectAt(hub, p, F.near); return; }
  // mouse: click a returned NPC (or its gift) -> collect when close, else walk over (hub.js moves the player to the click)
  const mm = input.menu('kb1'), mouse = input.mouse;
  if (mm.click) {
    const n = list.find((x) => x.st === 'back' && x.hit(mouse.x, mouse.y));
    if (n) { if (Math.hypot(P.x - n.x, P.y - n.y) < 260) collectAt(hub, p, n); else F.pending = n; }
    else F.pending = null;
  }
  if (F.pending && F.pending.st === 'back' && Math.hypot(P.x - F.pending.x, P.y - F.pending.y) < FETCH_NEAR) { const n = F.pending; F.pending = null; collectAt(hub, p, n); }
}
/** Trip events -> the camp: the NPC says goodbye / hello (its last event wins) and one toast per return batch. */
function fetchEvents(hub, p, ev) {
  if (!ev.length) return;
  const list = hub._expNpcs || [], last = {};
  for (const e of ev) last[e.id] = e.ev;
  const back = [];
  for (const id in last) {
    const n = list.find((x) => x.id === id);
    if (n) n.setFetch(fetchOf(p, id).st, last[id]);
    if (last[id] === 'back') back.push(n ? n.N.name : id);
  }
  if (back.length && hub.toast) hub.toast(back.length > 1 ? `${back.length} friends are back!` : `${back[0]} is back!`, 'Brought presents from the wilds  ·  walk over and press E', '#ffb84a', 'exp');
  if (hub.game && hub.game.persist) hub.game.persist();
}
/** Collect a returned NPC's haul (E nearby / click) and open the gift popup (scenes/npc_gift.js). Exported for tests. */
export function collectAt(hub, p, n) {
  const r = collectFetch(hub.game, p, n.id, Date.now());
  const g = hub.game, au = g && g.audio;
  if (!r.ok) { n.say(FETCH_FULL_LINE, 3); if (au) au.sfx('ui_back'); if (hub.toast) hub.toast('Bag full!', 'Make room in your bag, then come back', '#ff8a6a', 'exp'); return null; }
  n.st = r.full ? 'back' : 'home';
  const line = r.full ? FETCH_FULL_LINE : pick(FETCH_GIVE_LINES);
  n.wave = 1.4; n.bubble = null;
  n.facing = hub.player.x >= n.x ? 1 : -1;
  hub.moveTarget = null; hub.pending = null; hub.player.moving = false; F.pending = null; F.near = null;
  if (hub.parts) hub.parts.burst('confetti', n.x, n.y - n.h - 30, 28, { r: 70 });
  const pop = g && g.pushOverlay ? g.pushOverlay('npcgift', { id: n.id, got: r.got, kept: r.kept, line, flavor: r.flavor, onClose: () => { n.say(line, 3); n.wave = 1.2; } }) : null;
  if (!pop) {   // no overlay (scene missing): the old toast
    n.say(line, 3.2);
    if (au) au.sfx('pickup');
    if (hub.toast) hub.toast(`Gifts from ${n.N.name}!`, r.got.map(([id, k]) => `+${k} ${itemName(id)}`).join('  ·  '), '#ffd23f', 'exp');
  }
  return r;
}
export const FETCH_BADGE = { x: 140, y: 312 };   // HUD badge (screen px): "N gifts" while friends wait with presents
/** World UI: "Away - back in 3h 12m" at an empty spot the player stands by, E Collect, and the HUD gift badge. */
function fetchHubRender(ctx, hub, p, t) {
  const list = hub._expNpcs || [];
  if (!list.length) return;
  const P = hub.player, now = Date.now();
  let gifts = 0;
  for (const n of list) {
    if (n.st === 'back') gifts++;
    if (n.st !== 'away' || n.vis > 0.3) continue;
    const d = Math.hypot(P.x - n.home.x, P.y - n.home.y), a = Math.max(0, Math.min(1, (260 - d) / 80)) * (1 - n.vis);
    if (a <= 0.02) continue;
    const f = fetchOf(p, n.id, now), x = n.home.x, y = n.home.y - 40;
    const l1 = `${n.N.name} is away`, l2 = `Gathering  ·  back in ${fmtDur(f.remainMs)}`;
    ctx.save(); ctx.globalAlpha *= a;
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); ctx.ellipse(x, n.home.y, 34, 11, 0, 0, Math.PI * 2); ctx.fill();   // the empty spot
    ctx.fillStyle = 'rgba(16,8,6,0.8)'; roundRect(ctx, x - 150, y - 30, 300, 60, 16); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,210,140,0.6)'; ctx.stroke();
    glyph(ctx, 'hourglass', x - 124, y, 24, '#ffe08a');
    text(ctx, l1, x + 12, y - 11, { size: 20, font: 'body', weight: 800, color: '#ffe8c8', sw: 0, maxWidth: 250 });
    text(ctx, l2, x + 12, y + 13, { size: 17, font: 'body', weight: 700, color: '#ffd27a', sw: 0, maxWidth: 250 });
    ctx.restore();
  }
  if (F.near && hub._showAt) hub._showAt(F.near.x, F.near.y + 52, 'Collect', true);
  if (gifts > 0) {   // HUD badge: friends waiting with presents
    const { x, y } = FETCH_BADGE, s = 1 + Math.sin(t * 5) * 0.04, label = `${gifts} gift${gifts > 1 ? 's' : ''} waiting`;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(16,8,6,0.82)'; roundRect(ctx, -110, -24, 220, 48, 24); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
    ctx.restore();
    giftMarker(ctx, x - 82, y, t, 1, 0.72);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    text(ctx, label, 22, 1, { size: 21, font: 'body', weight: 800, color: '#ffe8a0', sw: 0, maxWidth: 150 });
    ctx.restore();
  }
}
/** window.__game.npcFetch: ff(hours) fast-forwards every camp NPC's trip clock, force('back'|'away'|'home'), state(). */
function npcFetchDebug(hub, p) {
  const apply = () => { for (const n of hub._expNpcs || []) { const st = fetchOf(p, n.id).st; if (st !== n.st) n.setFetch(st, st === 'away' ? 'left' : st === 'back' ? 'back' : null); } if (hub.game.persist) hub.game.persist(); };
  return {
    ff(hours = 1) { const ev = fastForward(p, hours * HOUR, Date.now()); fetchEvents(hub, p, ev); apply(); return ev; },
    force(st = 'back') { forceFetch(p, st, Date.now()); apply(); return this.state(); },
    state() { const now = Date.now(); return Object.fromEntries(Object.entries(fetchState(p)).map(([id, r]) => [id, { st: r.st, inMin: Math.round((r.until - now) / 60000), loot: r.loot, trips: r.trips }])); },
  };
}

/** Called from HubScene.render (screen UI pass): badge over the table, Margaret's name tag + bubble. */
export function expeditionHubRender(ctx, hub) {
  const p = hub.profile;
  if (!p || !hub.player) return;
  const t = W.t;
  const bx = MAP_BOARD.x + 40, by = MAP_BOARD.y - MAP_BOARD.h - 14 + Math.sin(t * 4) * 4;   // a marker over Margaret's map easel
  if (W.fights > 0) fightAlert(ctx, bx, by, 22, t);   // Explore v2: a battle waits for the player
  else if (W.ready > 0) {
    const s = 1 + Math.sin(t * 6) * 0.08;
    ctx.save(); ctx.translate(bx, by); ctx.scale(s, s);
    glow(ctx, 0, 0, 70, '#ffd23f', 0.45);
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fillStyle = '#ffd23f'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#2a1406'; ctx.stroke();
    text(ctx, '!', 0, 1, { size: 32, color: '#2a1406', sw: 0 });
    if (W.ready > 1) { ctx.beginPath(); ctx.arc(20, -18, 13, 0, Math.PI * 2); ctx.fillStyle = '#c2361c'; ctx.fill(); text(ctx, String(W.ready), 20, -17, { size: 16, color: '#fff', sw: 0 }); }
    ctx.restore();
  } else if (W.active > 0 && W.next > 0 && hub.near !== 'expedition') {
    const label = fmtDur(W.next);
    ctx.save();
    ctx.fillStyle = 'rgba(16,8,6,0.78)'; roundRect(ctx, bx - 62, by - 18, 124, 36, 18); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,210,140,0.6)'; ctx.stroke();
    glyph(ctx, 'hourglass', bx - 40, by, 22, '#ffe08a');
    text(ctx, label, bx + 10, by + 1, { size: 20, font: 'body', weight: 800, color: '#ffe08a', sw: 0 });
    ctx.restore();
  }
  fetchHubRender(ctx, hub, p, t);
  if (W.bubble) {
    const b = W.bubble, pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
    const str = tr(String(b.text)).replace('{name}', p.name || '');   // translate the template, then fill the name
    speechBubble(ctx, str, WREN.x, WREN.y - WREN.h - 12, { size: 21, maxW: 290, pop: Math.max(0.2, pop), alpha: Math.min(1, (b.dur - b.t) / 0.3), fill: '#f4fff0', border: '#2a4a1a' });
  } else if (W.nameA > 0.02) {
    text(ctx, SCOUT_NAME, WREN.x, WREN.y - WREN.h - 18, { size: 22, font: 'body', weight: 800, color: '#e8ffd8', stroke: '#14280a', sw: 5, alpha: W.nameA });
  }
}
