// AUTO adventure (user 2026-10-20: "ใส่ปุ่ม ออโต้ เมื่อกด มันจะเล่นเองจนจบ จนกลับมาหน้าหลักถึงจะหยุด").
// PREMIUM ONLY since 2026-11-05 (user: "ระบบ auto ตอนแรกถ้าปลด battle pass แล้วถึงใช้ได้ ให้เปลี่ยนใหม่ ต้องเป็นพรีเมี่ยมเท่านั้นถึงใช้งานได้"): Jinli's Premium account (game/premium.js), the Battle Pass no longer gives it.
// The AUTO button (lobby top bar, in-run toggle: rooms bottom-left / menus top-right, key Z) plays the whole adventure
// by itself: P1 (the adventurer, slot.profile) is steered by the CPU ally brain (bot.js botThink via player.js autoDrives),
// every menu / choice screen auto-picks after a short visible delay (lobby READY, difficulty, dialogue lines, map node,
// blessing / curse / rest votes, results pages) and the run goes on through wins AND defeats until the camp (hub) is reached
// - AUTO switches itself off there (or on any other non-run scene). Any manual key / click / pad button cancels it.
// Gate: isPremium(profile) (game/premium.js); ?autoplay=1 unlocks it without Premium (debug / stills),
// ?autoplay=on also switches it on in the lobby. Hooks: engine.js autoUpdate (before the scene update) / autoRender.
// FEATURE SWITCH (user 2026-10-20: "ระบบออโต้เล่น ทำให้เปิดปิดได้ เผื่อจะเอาออก ไม่ต้องให้ผู้เล่นเลือก"): data/config.js
// GAME_RULES.autoplay (Balance Editor Rules tab) - false = the whole feature is gone: autoScene() false (no button on any
// screen, Z ignored), startAuto refuses, autoDrives never steers P1, a running AUTO is switched off. A developer switch, not a player option.
// LOOP (user 2026-10-20: "เล่นต่อเนื่องจนกว่าจะกดหยุดเอง ... กลับหน้าหลักแล้วก็ไปเล่นต่อจนกว่าพลังงานจะหมด"): back at the camp AUTO
// stays on, closes any popups, waits ~2.5 s and walks into the next adventure (hub.activate('adventure') -> lobby with the
// same party) - until Stamina runs out (stop 'stamina') or the player presses any key / clicks (stop 'manual').
import { input } from '../core/input.js';
import { W, H } from '../core/engine.js';
import { text, roundRect, glow } from '../core/render.js';
import { assets } from '../core/assets.js';
import { tr } from '../core/i18n.js';
import { isPremium } from './premium.js';
import { autoplayEnabled } from '../data/config.js';   // developer ON/OFF switch (user 2026-10-20)
import { canAdventure } from './profile.js';   // camp loop: next adventure only with Stamina left
export { autoplayEnabled };

export const AUTO_KEY = 'KeyZ';   // keyboard toggle (free in rooms + run menus; user 2026-10-20)
export const AUTO_ICON = 'icons/hub/auto_v1';   // Codex "auto sword" icon (sword in a cyan loop arrow)
/** Scenes of an adventure run: AUTO lives only here (anything else = it stops). */
export const RUN_SCENES = new Set(['lobby', 'difficulty', 'dialogue', 'map', 'room', 'blessing', 'nightmare', 'rest', 'results']);
const VOTE_SCENES = new Set(['blessing', 'nightmare', 'rest']);
/** Live state (one game per page; installAutoplay resets it). log = [{t, ev, scene}] for tools/autoplay_test.mjs. */
export const AUTO = { on: false, scene: null, sc: null, sceneT: 0, next: 0, plan: null, ovT: 0, taps: new Set(), toast: null, pulse: 0, rect: null, forced: false, stopped: '', log: [] };

/** Premium member (or the ?autoplay=1|on debug unlock). */
export function autoAllowed(game) {
  if (!autoplayEnabled()) return false;   // feature switched off (config GAME_RULES.autoplay)
  const p = game && game.profile;
  if (!p) return false;
  const q = game.params && game.params.autoplay;
  if (q === '1' || q === 'on' || q === true) return true;
  return isPremium(p);
}
/** A plain adventure run (no Explore battle, tutorial or Training Arena) - or the lobby before one starts. */
function adventure(game) { const r = game.run; return !r || !(r.explore || r.tutorial || r.training || r.story || r.worldBoss); }   // WORLD BOSS: no AUTO   // STORY stages: no AUTO (docs §2.6: MVP)
/** Is AUTO available on this screen at all (button shown)? */
export function autoScene(game) {
  const sc = game.scene;
  if (!autoplayEnabled()) return false;   // feature switched off: no button anywhere, Z does nothing
  if (!sc || !game.profile || !RUN_SCENES.has(game.sceneName) || !adventure(game)) return false;
  return game.sceneName !== 'lobby' || !!(sc.p1 && sc.p1());   // lobby: only with the adventurer seated (from the camp)
}
/** player.js: does AUTO steer this hero? (the adventurer = slot.profile; quick-start runs without one: slot 0) */
export function autoDrives(p) {
  if (!AUTO.on || !p || p.isBot || !autoplayEnabled()) return false;
  const s = p.slotData;
  if (s && s.pvpHuman) return false;   // PvP: the player steers their lead hero by hand - AUTO never (user 2026-10-20)
  if (p.world && p.world.run && p.world.run.story) return false;   // STORY stages: the player always steers (no AUTO)
  return !!(s && (s.profile || s.slot === 0));
}

function sfx(game, n, o) { try { if (game.audio) game.audio.sfx(n, o); } catch (e) { /* headless */ } }
function toast(msg, color = '#9ff0ff') { AUTO.toast = { s: msg, t: 2.8, color }; }
function log(ev) { AUTO.log.push({ ev, scene: AUTO.scene }); if (AUTO.log.length > 400) AUTO.log.shift(); }

export function startAuto(game) {
  if (!autoplayEnabled()) { AUTO.on = false; return false; }   // feature switched off: silently nothing
  if (AUTO.on) return true;
  if (!autoScene(game)) { toast('AUTO only works in Adventure runs', '#ffb0a0'); sfx(game, 'ui_back', { vol: 0.6 }); return false; }
  if (!autoAllowed(game)) { toast('AUTO is for Premium members. Join at Jinli in the camp!', '#e0b0ff'); sfx(game, 'ui_back', { vol: 0.6 }); log('locked'); return false; }
  AUTO.on = true; AUTO.stopped = ''; AUTO.sc = null; AUTO.taps.clear();
  toast('AUTO ON: adventure after adventure until you stop it or Stamina runs out');
  sfx(game, 'ui_confirm'); sfx(game, 'holy', { vol: 0.45, pitch: 1.2 });
  log('on');
  return true;
}
export function stopAuto(game, why = 'off') {
  if (!AUTO.on) return;
  AUTO.on = false; AUTO.stopped = why; AUTO.plan = null; AUTO.taps.clear();
  toast(why === 'camp' ? 'AUTO stopped: back at camp' : why === 'manual' ? 'AUTO stopped (manual input)' : why === 'stamina' ? 'AUTO stopped: out of Stamina' : why === 'premium' ? 'AUTO stopped: Premium ended' : 'AUTO OFF', '#ffe08a');
  sfx(game, 'ui_back', { vol: 0.6 });
  log('off:' + why);
}
export function toggleAuto(game) { if (AUTO.on) stopAuto(game, 'off'); else startAuto(game); }

/** Button rect for the current screen: lobby = big pill in the top bar, rooms = toggle bottom-left, menus = top-right. */
export function autoRect(game) {
  if (game.sceneName === 'lobby') return { x: 1232, y: 14, w: 452, h: 70, big: true };
  // PHONE / TABLET (user 2026-11-06: "ปุ่ม auto ในมือถือต้องขยับไปตรงไหนยังไง"): in fights the thumbs own both bottom corners (joystick left,
  // attack / skill / dash right), so AUTO moves up to the top-right, right under the minimap, as a round icon a thumb still reaches
  if (game.sceneName === 'room' && (game.device === 'phone' || game.device === 'tablet' || (game.params && game.params.touch === '1'))) { const S = 88; return { x: 1556 - 32 - 14 - S, y: 14, w: S, h: S, iconOnly: true }; }   // (user 2026-11-07 "ปุ่ม auto ก็ไปทับด้านบน": under the minimap it sat on the loot / quest rows -> top bar, left of PAUSE)
  if (game.sceneName === 'room' && game.run && game.run.march) {   // MARCH: a small icon-only button on top of the rear line (user 2026-10-29: "เอาปุ่ม auto เหลือแค่ icon ... ย้ายมาอยู่บนทัพหลัง ให้เหลือแค่ปุ่มกดเล็กๆ")
    const A = game.scene && game.scene.world && game.scene.world._autoAnchor, S = 84;   // bigger, at the right edge, a bit higher (user 2026-10-29 "เล็กไปหน่อย ขยายแล้วขยับไปชิดขวา ขึ้นบนอีกหน่อย")
    if (A) return { x: W - 24 - S, y: A.y - S - 28, w: S, h: S, iconOnly: true };
    return { x: W - 24 - S, y: H - 260, w: S, h: S, iconOnly: true };
  }
  if (game.sceneName === 'room') return { x: 18, y: H - 104, w: 296, h: 80, big: false };   // free HUD corner in rooms
  if (game.sceneName === 'map') return { x: W - 142, y: H - 222, w: 116, h: 116, iconOnly: true };   // user 2026-10-20: icon only, bottom-right above the Menu hint
  return { x: W - 316, y: game.sceneName === 'map' ? 238 : 112, w: 296, h: 80, big: false };   // map: under its DIFFICULTY sign   // map / cards / dialogue / results: top-right under the header
}
const inRect = (r, x, y) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
/** Blocked by a lobby picker / pause menu etc. (the button is not clickable then) */
function busy(game) { const sc = game.scene; return game.overlays.length > 0 || !!(sc && (sc.hpick || sc.spick || sc.lock)); }

/** Tap a key the way a player would (latched like a real keydown); remembered so it never counts as manual input. */
function tap(code) { input.tapKey(code); AUTO.taps.add(code); }
/** Did a human touch anything this step? (keys other than our own taps / the toggle, mouse buttons, pad buttons) */
function manualInput(prevTaps) {
  for (const c of input.frameHits) if (!prevTaps.has(c) && c !== AUTO_KEY) return true;
  const mk = input.menu('kb1');
  if (mk.click || mk.rclick || input._mouseHit || input._mouseRHit || input._mouseMHit) return true;   // any mouse button (user 2026-10-20: a click stops AUTO at once)
  if (input.touch && input.touch.hitStep) return true;   // a finger on the joystick / a touch button (core/touch.js, user 2026-10-20)
  return !!(input.framePress && input.framePress.kind === 'pad');
}

// ------------------------------------------------------------------ per-screen drivers
function p1Index(players) {
  const i = players.findIndex((p) => p && p.profile && !p.isBot);
  return i >= 0 ? i : players.findIndex((p) => p && !p.isBot);
}
function partyHp(game) {
  const ps = (game.run && game.run.players) || [];
  if (!ps.length) return 1;
  return ps.reduce((a, p) => a + (p.hpFrac == null ? 1 : p.hpFrac), 0) / ps.length;
}
/** Map: weigh the open nodes (rest when hurt, treasure / fights otherwise, elites only when healthy). */
function pickNode(game, avail) {
  const hp = partyHp(game);
  const W8 = { rest: hp < 0.55 ? 3.2 : 0.4, treasure: 2.6, battle: 2, survive: 1.9, altar: 1.9, event: 1.2, elite: hp > 0.7 ? 1.8 : 0.5, boss: 5 };
  let best = 0, bs = -1;
  avail.forEach((n, i) => { const s = (W8[n.type] != null ? W8[n.type] : 1.5) + Math.random() * 0.8; if (s > bs) { bs = s; best = i; } });
  return best;
}
/** Vote screens: rest = +10 max HP (option 0), blessings / curses = a random card. */
function pickCard(name, n) { return name === 'rest' ? 0 : Math.floor(Math.random() * Math.max(1, n)); }

function drive(game, name, sc, dt) {
  const T = AUTO.sceneT;
  if (name === 'room') return;   // P1 is steered by botThink (player.js autoDrives); the room ends / leaves by itself
  if (name === 'lobby') {
    if (T < 1.2 || T < AUTO.next) return;
    AUTO.next = T + 2;
    const p1 = sc.p1 && sc.p1();
    if (p1 && p1.ready) return;
    if (typeof sc.autoReady === 'function' && !sc.autoReady()) stopAuto(game, 'stamina');
    else log('ready');
    return;
  }
  if (name === 'map') {
    if (sc.travel || T < 1.1) return;
    const avail = sc.sortedAvail ? sc.sortedAvail() : [];
    if (!avail.length) return;
    if (AUTO.plan == null) { AUTO.plan = pickNode(game, avail); sc.sel = AUTO.plan; sc.selAnim = 0; sfx(game, 'ui_move'); AUTO.next = T + 0.8; return; }
    if (T >= AUTO.next) { sc.sel = Math.min(AUTO.plan, avail.length - 1); tap('Enter'); AUTO.next = T + 1.2; log('map:' + (avail[sc.sel] && avail[sc.sel].type)); }
    return;
  }
  if (name === 'blessing' && sc.plan) {   // STORYBOOK BLESSING coin flip (user 2026-10-21): toss it; the roulette + exit run by themselves
    if (sc.phase === 'ready' && T > 0.8) { sc.flip(); log('blessing:flip'); }
    return;
  }
  if (VOTE_SCENES.has(name)) {
    const v = sc.vote;
    if (!v || sc.phase !== 'vote' || v.phase !== 'vote') return;
    const i = p1Index(v.players);
    if (i < 0 || v.votes[i] >= 0) return;
    const pt = sc.phaseT || 0;
    if (AUTO.plan == null && pt > 0.7) { AUTO.plan = pickCard(name, v.n); v.cursor[i] = AUTO.plan; sfx(game, 'ui_move'); return; }
    if (AUTO.plan != null && pt > 1.5) { v.cursor[i] = AUTO.plan; v.votes[i] = AUTO.plan; sfx(game, 'ui_card'); log(name + ':' + AUTO.plan); }
    return;
  }
  // difficulty (keeps the highlighted sign), dialogue lines, results pages: a confirm press now and then
  const first = name === 'results' ? 1.6 : name === 'dialogue' ? 1.0 : 1.2;
  const every = name === 'dialogue' ? 0.9 : 1.0;
  if (T >= first && T >= AUTO.next) { tap('Enter'); AUTO.next = T + every; }
}

/** An event or Hunt Book fight is one fight (user 2026-11-01: "กด ออโต้ในการสู้อีเว้น พอสู้จบให้หยุด มันไปสู้บอทเนื้อเรื่องต่อเอง"): AUTO stops when it ends instead of walking into the last story stage. */
function stopAfterEvent(game) {
  if (!AUTO.eventRun) return false;
  AUTO.eventRun = false; stopAuto(game, 'event'); toast('AUTO หยุดแล้ว: จบอีเว้น', '#ffe08a');
  return true;
}
/** Back at the camp with AUTO on: close popups, pause a moment, then the next adventure (or stop when out of Stamina). */
function campLoop(game, sc, dt, prevTaps) {
  if (manualInput(prevTaps)) { stopAuto(game, 'manual'); return; }
  if (stopAfterEvent(game)) return;
  if (sc !== AUTO.sc) {
    AUTO.sc = sc; AUTO.scene = 'hub'; AUTO.sceneT = 0; AUTO.next = 0; AUTO.plan = null; AUTO.ovT = 0; log('scene');
    toast(canAdventure(game, game.profile) ? 'AUTO: next adventure soon (any key = stop)' : 'AUTO stopped: out of Stamina');
  }
  AUTO.sceneT += dt;
  if (sc.leaving) return;   // already walking out to the lobby
  if (game.overlays.length) {   // level-up / reward popups after the run: confirm them like a player would
    if (AUTO.sceneT >= AUTO.next) { tap('Enter'); AUTO.next = AUTO.sceneT + 1; }
    if (AUTO.sceneT > 15) stopAuto(game, 'camp');   // a popup that will not close: hand control back
    return;
  }
  if (AUTO.sceneT < 2.5) return;
  if (!canAdventure(game, game.profile)) { stopAuto(game, 'stamina'); return; }
  if (typeof sc.activate !== 'function') { stopAuto(game, 'camp'); return; }
  sc.activate('adventure');
  if (sc.leaving) { AUTO.runs = (AUTO.runs || 0) + 1; log('again'); } else if (AUTO.sceneT > 6) stopAuto(game, 'camp');
}

/** The War Map with AUTO on (user 2026-10-30: "เมื่อสู้จบ ระบบออโต้ มันจะไปค้างที่หน้า แคว้น ... ให้มันจำว่าด่านที่สู้ล่าสุดด่านอะไร ให้มันเลือกด่าน
 *  เดิม เล่นจนกว่า stamina จะหมด"): open the region of profile.lastStage (saved by warmap.go), pick that stage and go - until Stamina runs out. */
function mapLoop(game, sc, dt, prevTaps) {
  if (manualInput(prevTaps)) { stopAuto(game, 'manual'); return; }
  if (stopAfterEvent(game)) return;
  const prof = game.profile, L = prof && prof.lastStage;
  if (sc !== AUTO.sc) {
    AUTO.sc = sc; AUTO.scene = 'warmap'; AUTO.sceneT = 0; AUTO.next = 0; AUTO.plan = null; log('scene');
    if (L) toast(`AUTO: ด่าน ${L.no || ''} อีกครั้ง (กดปุ่มใดก็ได้ = หยุด)`);
  }
  AUTO.sceneT += dt;
  if (sc.done || sc.zoom || game.overlays.length || AUTO.sceneT < 1.2) return;
  if (!canAdventure(game, prof)) { stopAuto(game, 'stamina'); return; }
  if (!L || !L.level) { stopAuto(game, 'camp'); toast('AUTO: เลือกด่านเองก่อน 1 ครั้ง แล้วระบบจะจำด่านนั้น', '#ffe08a'); return; }
  if (L.region && (sc.view !== 'region' || sc.region !== L.region)) { sc.view = 'region'; sc.region = L.region; sc.pins0 = null; }
  const k = sc.places().findIndex((q) => q.level === L.level);
  if (k < 0) { stopAuto(game, 'camp'); return; }
  if (AUTO.plan == null) { AUTO.plan = k; sc.sel = k; sc.open = true; sfx(game, 'ui_move'); AUTO.next = AUTO.sceneT + 0.8; return; }
  if (AUTO.sceneT < AUTO.next) return;
  sc.sel = k; sc.open = true; sc.go(); AUTO.next = AUTO.sceneT + 2;
  if (sc.done) { AUTO.runs = (AUTO.runs || 0) + 1; log('stage:' + L.level); }
}

/** Is a march popup open (the duel pick / the prisoner choice)? */
function marchPopup(game) { const o = game.scene && game.scene.world && game.scene.world.objective; return !!(o && (o.pick || o.captivePop)); }
/** engine.autoUpdate: runs every fixed step after input.update, before the scene / overlay update. */
export function autoUpdate(game, dt) {
  AUTO.pulse += dt;
  if (AUTO.toast && (AUTO.toast.t -= dt) <= 0) AUTO.toast = null;
  const prevTaps = new Set(AUTO.taps); AUTO.taps.clear();
  if (!autoplayEnabled()) { AUTO.rect = null; if (AUTO.on) { AUTO.on = false; AUTO.plan = null; AUTO.stopped = 'disabled'; } return; }   // feature off
  if (AUTO.on && game.profile && !autoAllowed(game)) stopAuto(game, 'premium');   // the month ran out during a long AUTO session
  const name = game.sceneName, sc = game.scene;
  if (game.transition && game.transition.phase === 'out') return;
  const show = sc && autoScene(game);
  if (show && game.run) AUTO.eventRun = !!game.run.eventKind;   // remembered: the run is gone by the time the camp shows
  AUTO.rect = show ? autoRect(game) : null;
  // ?autoplay=on (stills / tests): switch on once in the first run screen
  if (!AUTO.forced && show && game.params && game.params.autoplay === 'on') { AUTO.forced = true; startAuto(game); }
  // the button / Z key
  if (show && !busy(game)) {
    const mk = input.menu('kb1'), m = input.mouse;
    const clickBtn = mk.click && inRect(AUTO.rect, m.x, m.y);
    if (clickBtn || input.pressedKey(AUTO_KEY)) {
      if (clickBtn) {   // the click belongs to the button: no attack / column pick / join
        mk.click = false;
        const st = input.devs.kb1 && input.devs.kb1.state; if (st) { st.attack = false; st.attackP = false; }
      }
      toggleAuto(game);
      return;
    }
  }
  if (!AUTO.on) return;
  if (!show && name === 'hub' && sc && game.profile) { campLoop(game, sc, dt, prevTaps); return; }   // loop: next adventure
  if (!show && name === 'warmap' && sc && game.profile) { mapLoop(game, sc, dt, prevTaps); return; }   // ... into the last stage again
  if (!show) { stopAuto(game, name === 'hub' || name === 'title' ? 'camp' : 'scene'); return; }
  // a march popup (the duel pick, the prisoner popup) answers itself under AUTO (march_duel.js duelUi): a click or key there never
  // switches AUTO off (user 2026-11-06: the lead picked for a duel stopped AUTO)
  if (manualInput(prevTaps) && !marchPopup(game)) { stopAuto(game, 'manual'); return; }
  if (sc !== AUTO.sc) { AUTO.sc = sc; AUTO.scene = name; AUTO.sceneT = 0; AUTO.next = 0; AUTO.plan = null; AUTO.ovT = 0; log('scene'); }
  // overlays on top of a run screen (pause after the tab was hidden, the TAB board): close them after a moment
  if (game.overlays.length) {
    const o = game.overlays[game.overlays.length - 1];
    if ((AUTO.ovT += dt) > 1) {
      AUTO.ovT = 0;
      if (o.name === 'pause' && typeof o.resume === 'function' && o.view === 'menu') o.resume();
      else if (o.name === 'scoreboard') game.popOverlay();
    }
    return;
  }
  AUTO.ovT = 0;
  AUTO.sceneT += dt;
  drive(game, name, sc, dt);
}

// ------------------------------------------------------------------ drawing
function padlock(ctx, x, y, s) {
  ctx.save();
  ctx.lineWidth = s * 0.16; ctx.strokeStyle = '#1a0d06';
  ctx.beginPath(); ctx.arc(x, y - s * 0.12, s * 0.3, Math.PI, 0); ctx.stroke();
  ctx.lineWidth = s * 0.09; ctx.strokeStyle = '#d8d0c8';
  ctx.beginPath(); ctx.arc(x, y - s * 0.12, s * 0.3, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#1a0d06'; roundRect(ctx, x - s * 0.46, y - s * 0.16, s * 0.92, s * 0.7, s * 0.14); ctx.fill();
  ctx.fillStyle = '#ffc93a'; roundRect(ctx, x - s * 0.38, y - s * 0.09, s * 0.76, s * 0.56, s * 0.1); ctx.fill();
  ctx.fillStyle = '#1a0d06'; ctx.beginPath(); ctx.arc(x, y + s * 0.12, s * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function keyCap(ctx, label, x, y, s) {
  ctx.fillStyle = '#1a0d06'; roundRect(ctx, x - s / 2, y - s / 2 + 3, s, s, 7); ctx.fill();
  ctx.fillStyle = '#f4ead6'; roundRect(ctx, x - s / 2, y - s / 2, s, s - 3, 7); ctx.fill();
  text(ctx, label, x, y - 1, { size: s * 0.56, font: 'display', color: '#2a1a0c', sw: 0 });
}

/** engine.autoRender: the AUTO button / badge (+ toast), drawn over the scene and its overlays. */
export function autoRender(game, ctx) {
  const r = AUTO.rect, t = AUTO.pulse;
  if (r && !(game.scene && game.scene.world && game.scene.world.hudHidden)) {
    const on = AUTO.on, locked = !autoAllowed(game), hover = inRect(r, input.mouse.x, input.mouse.y) && !busy(game);
    ctx.save();
    if (r.iconOnly) {   // just the round icon: cyan pulse ring while AUTO runs, padlock without Premium
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2, R = r.w / 2;
      if (on) glow(ctx, cx, cy, R * 1.5, '#3ad8ff', 0.3 + 0.15 * Math.sin(t * 5));
      ctx.save(); ctx.translate(cx, cy);
      const k0 = hover ? 1.06 : 1; ctx.scale(k0, k0);
      if (on) { ctx.rotate(Math.sin(t * 2.4) * 0.12); const k = 1 + 0.06 * Math.sin(t * 6); ctx.scale(k, k); }
      if (locked) ctx.globalAlpha *= 0.55;
      if (assets.has(AUTO_ICON)) { const img = assets.img(AUTO_ICON), k = (R * 2) / Math.max(img.width, img.height); ctx.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); }
      else { ctx.beginPath(); ctx.arc(0, 0, R * 0.84, 0, Math.PI * 2); ctx.fillStyle = '#3ad8ff'; ctx.fill(); }
      ctx.restore();
      if (on) { ctx.beginPath(); ctx.arc(cx, cy, R + 4, 0, Math.PI * 2); ctx.lineWidth = 4; ctx.strokeStyle = `rgba(130,240,255,${0.6 + 0.35 * Math.sin(t * 6)})`; ctx.stroke(); }
      if (locked) padlock(ctx, cx + R * 0.55, cy + R * 0.5, 32);
      ctx.restore();
    } else {
    if (on) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.75, '#3ad8ff', 0.28 + 0.14 * Math.sin(t * 5));
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, r.x + 3, r.y + 5, r.w, r.h, r.h / 2); ctx.fill();
    ctx.fillStyle = on ? '#0f5a86' : locked ? '#3a3040' : '#2a2238'; roundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2); ctx.fill();
    ctx.lineWidth = on ? 5 : hover ? 4 : 3;
    ctx.strokeStyle = on ? `rgba(130,240,255,${0.75 + 0.25 * Math.sin(t * 6)})` : hover ? '#ffd23f' : '#c9a24a'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.13)'; roundRect(ctx, r.x + 8, r.y + 5, r.w - 16, r.h * 0.36, r.h * 0.18); ctx.fill();
    // icon: spins gently while AUTO runs
    const is = r.h + 14, ix = r.x + r.h / 2 + 2, iy = r.y + r.h / 2;
    ctx.save(); ctx.translate(ix, iy);
    if (on) { ctx.rotate(Math.sin(t * 2.4) * 0.12); const k = 1 + 0.06 * Math.sin(t * 6); ctx.scale(k, k); }
    if (locked) ctx.globalAlpha *= 0.55;
    if (assets.has(AUTO_ICON)) { const img = assets.img(AUTO_ICON), k = is / Math.max(img.width, img.height); ctx.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); }
    else { ctx.beginPath(); ctx.arc(0, 0, is * 0.42, 0, Math.PI * 2); ctx.fillStyle = '#3ad8ff'; ctx.fill(); }
    ctx.restore();
    if (locked) padlock(ctx, ix + is * 0.3, iy + is * 0.26, r.big ? 34 : 30);
    const tx = r.x + r.h + 18, big = r.big;
    text(ctx, on ? 'AUTO ON' : 'AUTO', tx, r.y + r.h * (big ? 0.38 : 0.36), { size: big ? 36 : 32, align: 'left', color: on ? '#bff6ff' : locked ? '#b8ab98' : '#fff3c8', stroke: '#1a0d06', sw: 5 });
    const sub = locked ? tr('Premium only') : on ? (big ? 'until you stop it / no Stamina' : 'any key = stop') : (big ? 'let the party play itself' : 'tap to play itself');
    text(ctx, sub, tx, r.y + r.h * 0.76, { size: big ? 20 : 17, font: 'body', weight: 800, align: 'left', color: locked ? '#e0b0ff' : on ? '#9fe8ff' : '#e8dcc0', stroke: '#1a0d06', sw: 3, maxWidth: r.x + r.w - tx - (big ? 54 : 46) });
    keyCap(ctx, 'Z', r.x + r.w - (big ? 34 : 28), r.y + r.h / 2, big ? 36 : 30);
    ctx.restore();
    }
  }
  const ts = AUTO.toast;
  if (ts) {
    const a = Math.min(1, ts.t * 3), s = tr(ts.s);
    ctx.save(); ctx.globalAlpha *= a;
    const w = Math.min(W - 120, 120 + s.length * 15), x = W / 2 - w / 2, y = 112;
    ctx.fillStyle = 'rgba(10,6,16,0.82)'; roundRect(ctx, x, y, w, 60, 30); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = ts.color; ctx.stroke();
    text(ctx, s, W / 2, y + 31, { size: 26, font: 'body', weight: 800, color: ts.color, stroke: '#0a0608', sw: 4, maxWidth: w - 40 });
    ctx.restore();
  }
}

/** main.js createGame: hook AUTO into the engine loop (fresh state per game). */
export function installAutoplay(game) {
  Object.assign(AUTO, { runs: 0, on: false, scene: null, sc: null, sceneT: 0, next: 0, plan: null, ovT: 0, toast: null, rect: null, forced: false, stopped: '', log: [] });
  AUTO.taps = new Set();
  game.autoUpdate = (dt) => { try { autoUpdate(game, dt); } catch (e) { console.warn('[autoplay]', e); AUTO.on = false; } };
  game.autoRender = (ctx) => { try { autoRender(game, ctx); } catch (e) { /* cosmetic */ } };
  game.autoplay = { state: AUTO, start: () => startAuto(game), stop: (why) => stopAuto(game, why), toggle: () => toggleAuto(game), allowed: () => autoAllowed(game) };
}
