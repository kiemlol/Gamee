// Modern prologue "zapped into the Book" (present day). ~40 s, the default intro for NEW adventurers (profile.js) and the
// title's Prologue entry; the classic book-on-a-stand prologue (scenes/intro.js) stays reachable with ?intro=classic.
// Skip: HOLD Esc / Enter / Space / pad A, B or Start (~0.8 s, ring on the Skip button) or click the Skip button.
//   a  0.0 s  night, cosy gamer corner lit by the monitor; slow pan from the window / gamer across the desk to the monitor,
//             hold on the screen (the AI Game Dev Thailand group page, intro_modern/monitor_screen), pull back wide
//   b 10.0 s  the gamer yawns, nods, falls asleep with the hand on the mouse; insert on the wall clock (3:00); screen dims
//   c 15.8 s  close on the hand + mouse: crackles, then a big ELECTRIC SHOCK (arcs, flash, shake, shocked pose); the screen
//             flickers to static / glitch, then shows the glowing Book of Heroes (ui/logo)
//   d 22.4 s  suction: the room twirls into the monitor, pixels + pages spiral in, the gamer is pulled (stretch + spiral)
//   e 26.6 s  white flash -> falling down a tunnel of book pages (intro_modern/tunnel) -> ARCADUS sky + logo (bg/intro_world)
//             -> lands in the camp clearing (bg/hub_camp) -> fade to params.next (profile: 'hub', title: 'title')
// Art: assets/img/intro_modern/* (sources + prompts in assets/src/intro_modern/). Narration = story text: say() -> Thai
// from src/i18n/th_intro.js (keep in sync). The Skip button / hold hint are UI (English).
// Debug: ?scene=intro_modern | tools/shot.mjs --scene intro_modern --at 6,12,18.5,21,24.5,29,34,38 [--lang th]
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { createCanvas } from '../core/env.js';
import { Particles } from '../core/particles.js';
import { text, glow, drawSprite, drawCover, vignette, wrapText, measure, roundRect } from '../core/render.js';
import { clamp, lerp, easeOutCubic, easeInCubic, easeInOutQuad, easeOutBack } from '../core/math.js';
import { say } from '../core/i18n.js';
import { activeProfile } from '../game/profile.js';
import { Pointer, letterbox, lightRays, chunky, drawKeys, keysWidth, anyTok } from './screens_ui.js';

const TAU = Math.PI * 2;
// ---- timeline (seconds)
export const T = {
  WIDE: 10.0, YAWN: 10.6, NOD: 12.1, SLEEP: 12.9, CLOCK: 13.8, HAND: 15.8, CRACKLE: 16.7, ZAP: 17.8, GLITCH: 18.3, BOOK: 19.9,
  SUCK: 22.4, PULL: 23.1, FLASH: 26.6, TUNNEL: 26.8, WORLD: 32.4, CAMP: 35.8, LAND: 36.5, END: 40.5,
};
const HOLD_SKIP = 0.8;   // seconds a skip key must be held
const BAR = 64;          // letterbox bar height
// ---- room art (intro_modern/room: 1774 x 887) -- world coords are the painting's pixels
const RW = 1774, RH = 887;
const QUAD = [[831, 254], [1355, 248], [1353, 509], [830, 496]];   // monitor screen TL TR BR BL (the green key area)
const SCR = { x: 1092, y: 378 };                                      // screen centre
const GAMER = { x: 236, y: 264, w: 505, h: 621 };                    // gamer_N top-left / size in room px (chair base on the floor)
const MOUSE = { x: 682, y: 636 };                                     // the gamer's hand on the mouse (gamer_N sprite 446,372)
const CLOCK = { x: 1660, y: 106 };
const SW = 1048, SH = 512;   // offscreen monitor picture
const ZMIN = Math.max(W / RW, H / RH);

/** Narration (story text, translated with say(); keep th_intro.js in sync). head = big gold headline, sub = lore line. */
export const MODERN_LINES = [
  { at: 0.7, end: 3.9, text: 'Present day. Long past bedtime...' },
  { at: 4.9, end: 8.6, text: 'Just one more scroll through AI Game Dev Thailand...' },
  { at: 10.5, end: 12.8, text: '*yaaawn*... five more minutes...' },
  { at: 14.0, end: 15.7, text: '3:00 AM.' },
  { at: 17.85, end: 19.4, text: 'ZZZZT--!!' },
  { at: 20.2, end: 22.3, text: 'Wait... what is THAT on the screen?' },
  { at: 22.8, end: 26.3, text: 'The Chronicle of Heroes is pulling you in!' },
  { at: 27.6, end: 30.4, text: 'You fall through a storm of pages... through every story ever written...' },
  { at: 30.6, end: 32.3, text: '...toward a world that has been waiting for you.' },
  { at: 36.9, end: 99, text: 'Welcome to the world of the Book!', head: true, anon: true },
  { at: 36.9, end: 99, text: 'Welcome to the world of the Book, {name}!', head: true, named: true },
  { at: 37.7, end: 99, text: 'Your adventure begins now.', sub: true },
];

// ---- camera keys: [t, x, y, zoom, cut?] (room px at the screen centre); eased between keys, 'cut' = jump
const CAM = [
  [0, 560, 430, 1.75], [3.3, 700, 430, 1.62], [4.9, SCR.x, SCR.y + 4, 3.2], [8.2, SCR.x, SCR.y + 2, 3.08], [T.WIDE, 880, 450, ZMIN],
  [13.1, 860, 452, 1.32], [T.CLOCK, CLOCK.x - 60, CLOCK.y + 90, 2.5, true], [T.HAND - 0.01, CLOCK.x - 70, CLOCK.y + 96, 2.65],
  [T.HAND, MOUSE.x - 40, MOUSE.y - 70, 2.3, true], [T.ZAP, MOUSE.x - 30, MOUSE.y - 76, 2.45], [T.GLITCH, 900, 440, 1.45, true],
  [T.BOOK, 1000, 410, 1.6], [T.SUCK, SCR.x - 30, SCR.y + 20, 1.75],
];

// ------------------------------------------------------------------ helpers
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const isMark = (c) => c === 0x0e31 || (c >= 0x0e34 && c <= 0x0e3a) || (c >= 0x0e47 && c <= 0x0e4e);
function cut(s, n) { n = Math.max(0, Math.min(s.length, n)); while (n < s.length && isMark(s.charCodeAt(n))) n++; return s.slice(0, n); }
const ART = new Map();
function art(key, w, h, paint) {
  if (ART.has(key)) return ART.get(key);
  const c = createCanvas(w, h);
  ART.set(key, c);
  if (c) { try { paint(c.getContext('2d'), w, h); } catch (e) { console.warn('[intro_modern] art ' + key, e); } }
  return c;
}
function paintSmallPage(g, w, h) {
  g.fillStyle = '#f4e4bf'; g.fillRect(0, 0, w, h);
  const sg = g.createLinearGradient(0, 0, w, 0); sg.addColorStop(0, 'rgba(110,60,20,0.35)'); sg.addColorStop(0.3, 'rgba(110,60,20,0)'); sg.addColorStop(1, 'rgba(255,255,255,0.15)');
  g.fillStyle = sg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(70,40,20,0.55)';
  const R = rng(5);
  for (let y = 12; y < h - 8; y += 7) g.fillRect(8, y, 12 + R() * (w - 22), 2);
  g.strokeStyle = '#b89a68'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
}
function paintNoise(g, w, h, seed) {
  const R = rng(seed), id = g.createImageData(w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const v = (R() * 255) | 0, tint = R() < 0.04; d[i] = tint ? 80 : v; d[i + 1] = tint ? 220 : v; d[i + 2] = tint ? 255 : v; d[i + 3] = 255; }
  g.putImageData(id, 0, 0);
}
/** Draw img (sw x sh) into a 4-corner quad: a grid of small cells, each one affine (3 corners) and clipped to its
 *  slightly grown cell polygon so neighbours overlap (no seams; good for a near-rectangle like the monitor). */
function warpQuad(ctx, img, sw, sh, q, nx = 8, ny = 4) {
  const P = (u, v) => {
    const tx = lerp(q[0][0], q[1][0], u), ty = lerp(q[0][1], q[1][1], u), bx = lerp(q[3][0], q[2][0], u), by = lerp(q[3][1], q[2][1], u);
    return [lerp(tx, bx, v), lerp(ty, by, v)];
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const u0 = i / nx, u1 = (i + 1) / nx, v0 = j / ny, v1 = (j + 1) / ny;
    const d00 = P(u0, v0), d10 = P(u1, v0), d01 = P(u0, v1), d11 = P(u1, v1);
    const ux = (u1 - u0) * sw, vy = (v1 - v0) * sh;
    const a = (d10[0] - d00[0]) / ux, b = (d10[1] - d00[1]) / ux, c = (d01[0] - d00[0]) / vy, d = (d01[1] - d00[1]) / vy;
    const e = d00[0] - a * u0 * sw - c * v0 * sh, f = d00[1] - b * u0 * sw - d * v0 * sh;
    const gx = i + 1 < nx ? 1 : 0, gy = j + 1 < ny ? 1 : 0;   // grow right / down edges into the neighbour (outer edges stay exact)
    ctx.save();
    ctx.beginPath(); ctx.moveTo(d00[0], d00[1]); ctx.lineTo(d10[0] + gx, d10[1]); ctx.lineTo(d11[0] + gx, d11[1] + gy); ctx.lineTo(d01[0], d01[1] + gy); ctx.closePath(); ctx.clip();
    ctx.transform(a, b, c, d, e, f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }
}
/** Jagged lightning polyline from (x0,y0) to (x1,y1). */
function bolt(ctx, x0, y0, x1, y1, R, segs = 9, jag = 26, w = 3, col = '#bff6ff') {
  ctx.beginPath(); ctx.moveTo(x0, y0);
  const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1;
  for (let i = 1; i < segs; i++) { const k = i / segs, o = (R() - 0.5) * 2 * jag; ctx.lineTo(lerp(x0, x1, k) + nx / l * o, lerp(y0, y1, k) + ny / l * o); }
  ctx.lineTo(x1, y1);
  ctx.lineWidth = w * 3.2; ctx.strokeStyle = 'rgba(90,200,255,0.35)'; ctx.stroke();
  ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke();
}

export default class IntroModernScene {
  constructor(game) {
    this.game = game; this.t = 0; this.leaving = false; this.params = {};
    this.ps = new Particles(); this.ptr = new Pointer(); this.skipRect = null; this.hold = 0; this.hintT = 0;
    const R = this.R = rng(4242);
    this.suckers = Array.from({ length: 70 }, (_, i) => ({ r: 200 + R() * 1300, a: R() * TAU, s: 0.5 + R() * 0.9, page: i % 3 === 0, spin: (R() - 0.5) * 8, rot: R() * TAU,
      col: ['#1877f2', '#ffffff', '#e4e6eb', '#ff4d6a', '#7fd8ff', '#ffd27a'][i % 6] }));
    this.fly = Array.from({ length: 40 }, () => ({ d: R() * 900, a: R() * TAU, v: 0.6 + R() * 0.8, rot: R() * TAU, spin: (R() - 0.5) * 5, s: 0.6 + R() * 0.8 }));
    this.lines = Array.from({ length: 56 }, () => ({ a: R() * TAU, d: R() * 1300, v: 500 + R() * 900, gold: R() < 0.45 }));
    // timed sounds / bursts
    this.events = [];
    const ev = (at, fn) => this.events.push([at, fn]);
    const A = game.audio;
    const E = rng(31), rp = (lo, hi) => lo + E() * (hi - lo);   // deterministic pitch / timing spread
    // ---- a + b: night room bed (PC hum + room tone / crickets), mouse clicks + scroll ticks while browsing
    for (let at = 0.2; at < T.SUCK; at += 2.0) ev(at, () => A.sfx('im_hum', { vol: this.t < T.SLEEP ? 0.75 : 0.55 }));
    for (let at = 0.4; at < T.ZAP; at += 2.3) ev(at, () => A.sfx('im_night', { vol: this.t > T.CLOCK && this.t < T.HAND ? 1.2 : 1.8 }));
    { let at = 0.6;
      while (at < T.NOD - 0.3) { const burst = 1 + ((E() * 4) | 0), p0 = rp(0.8, 1.25); for (let i = 0; i < burst; i++) ev(at + i * 0.09, () => A.sfx('im_click', { vol: 1.3, pitch: p0 })); at += 0.55 + E() * 1.0; }
    }
    ev(4.4, () => A.sfx('im_swell', { vol: 0.45, pitch: 1.4 }));   // the camera glides onto the bright screen
    ev(T.YAWN + 0.05, () => A.sfx('im_yawn', { vol: 2.2 }));
    ev(T.NOD + 0.45, () => A.sfx('im_yawn', { vol: 1.2, pitch: 0.75 }));   // sleepy sigh
    ev(T.SLEEP + 0.2, () => A.sfx('im_click', { vol: 0.3, pitch: 0.7 }));  // the hand settles on the mouse
    // clock insert: tick-tock (keeps going softly into the hand close-up)
    for (let i = 0; i < 9; i++) { const at = T.CLOCK + 0.1 + i * 0.5; ev(at, () => A.sfx(i % 2 ? 'im_tock' : 'im_tick', { vol: at < T.HAND ? 2.0 : 1.0 })); }
    // ---- c: crackle build-up -> ZAP -> glitch / static -> the Book appears
    ev(T.HAND + 0.35, () => A.sfx('im_swell', { vol: 0.5, pitch: 0.9 }));
    ev(T.CRACKLE, () => { A.sfx('im_crackle', { vol: 0.7 }); A.sfx('im_zap', { vol: 0.2, pitch: 1.8 }); this.sparkAtMouse(6); });
    ev(T.CRACKLE + 0.5, () => { A.sfx('im_crackle', { vol: 0.9, pitch: 1.1 }); A.sfx('im_zap', { vol: 0.28, pitch: 1.5 }); this.sparkAtMouse(8); });
    ev(T.ZAP - 0.3, () => A.sfx('im_crackle', { vol: 1, pitch: 1.25 }));
    ev(T.ZAP, () => { A.sfx('im_zap', { vol: 1.5 }); A.sfx('thunder', { vol: 0.9 }); A.sfx('im_static', { vol: 0.7, pitch: 1.3 }); A.duck(0.5, 1); this.sparkAtMouse(40); });
    ev(T.ZAP + 0.25, () => A.sfx('im_zap', { vol: 0.55, pitch: 0.8 }));
    ev(T.ZAP + 0.6, () => A.sfx('im_crackle', { vol: 0.6, pitch: 0.9 }));
    ev(T.GLITCH, () => { A.sfx('im_static', { vol: 0.9 }); A.sfx('laser', { vol: 0.18, pitch: 0.5 }); });
    ev(T.GLITCH + 0.8, () => A.sfx('im_static', { vol: 0.75, pitch: 0.9 }));
    ev(T.BOOK - 0.6, () => A.sfx('im_swell', { vol: 0.7, pitch: 1.1 }));   // monitor hum swells...
    ev(T.BOOK, () => { A.sfx('blessing', { vol: 0.7 }); A.sfx('im_sparkle', { vol: 0.9 }); A.sfx('holy', { vol: 0.45 }); });   // ...the Book glows
    ev(T.BOOK + 1.1, () => A.sfx('im_sparkle', { vol: 0.6, pitch: 1.2 }));
    ev(T.SUCK - 0.8, () => A.sfx('im_swell', { vol: 0.8, pitch: 0.7 }));
    // ---- d: suction (whoosh + vortex + rising wind, pages flapping in)
    ev(T.SUCK, () => { A.sfx('im_whoosh', { vol: 0.9 }); A.sfx('portal', { vol: 0.7, pitch: 0.8 }); });
    for (let i = 0; i < 4; i++) ev(T.SUCK + 0.3 + i * 1.0, () => A.sfx('im_wind', { vol: 0.5 + i * 0.15, pitch: 1 + i * 0.12 }));
    ev(T.PULL, () => { A.sfx('im_whoosh', { vol: 1, pitch: 1.3 }); A.sfx('dash', { vol: 0.5 }); });
    for (let at = T.SUCK + 0.4; at < T.FLASH - 0.2; at += 0.42) { const p0 = rp(0.85, 1.3); ev(at, () => A.sfx('im_flutter', { vol: 0.6, pitch: p0 })); }
    ev(24.6, () => A.sfx('portal', { vol: 0.8, pitch: 1.2 }));
    ev(T.FLASH - 0.15, () => { A.sfx('level_up', { vol: 0.7 }); A.sfx('holy', { vol: 0.8 }); this.ps.burst('holy', W / 2, H / 2, 60, { r: 300, speed: 2 }); });
    // ---- e: tunnel fall (title music, wind, pages), the world, the landing + welcome
    ev(T.TUNNEL, () => A.music('title'));
    for (let at = T.TUNNEL + 0.1; at < T.WORLD - 0.2; at += 1.2) ev(at, () => A.sfx('im_wind', { vol: 0.55 }));
    for (let at = T.TUNNEL + 0.4; at < T.WORLD - 0.3; at += 0.5) { const p0 = rp(0.8, 1.3); ev(at, () => A.sfx(E() < 0.75 ? 'im_flutter' : 'ui_card', { vol: 0.45, pitch: p0 })); }
    ev(T.WORLD - 0.1, () => { A.sfx('blessing', { vol: 0.6 }); A.sfx('im_sparkle', { vol: 0.8 }); this.ps.burst('holy', W / 2, 330, 46, { r: 380 }); });
    for (let at = T.WORLD + 0.4; at < T.CAMP - 0.3; at += 1.3) ev(at, () => A.sfx('im_wind', { vol: 0.3, pitch: 1.2 }));
    ev(T.CAMP + 0.1, () => A.sfx('im_whoosh', { vol: 0.5, pitch: 1.6 }));
    ev(T.LAND, () => { A.sfx('im_thud', { vol: 0.9 }); A.sfx('step', { vol: 0.6, pitch: 0.7 }); A.sfx('im_chime', { vol: 0.7 }); this.ps.burst('dust', 960, 790, 26, { r: 110 }); this.ps.burst('holy', 960, 700, 30, { r: 200 }); });
    ev(T.LAND + 0.4, () => A.sfx('im_sparkle', { vol: 0.5, pitch: 1.3 }));   // dizzy stars
    ev(36.9, () => A.sfx('im_fanfare', { vol: 0.8 }));   // "Welcome to the world of the Book!"
    this.events.sort((a, b) => a[0] - b[0]);
    this.evI = 0;
  }
  enter(params = {}) {
    this.params = params || {};
    const pr = activeProfile(this.game), name = pr && pr.name ? String(pr.name) : '';
    this.lines = MODERN_LINES.filter((l) => (l.named ? !!name : l.anon ? !name : true))
      .map((l) => Object.assign({}, l, { str: say(l.text.replace('{name}', name)) }));
    this.game.run = null;
    this.game.audio.music(null);
    this.screen = createCanvas(SW, SH);
    this.buf = createCanvas(W, H);
    for (let i = 0; i < 3; i++) art('noise' + i, 192, 96, (g, w, h) => paintNoise(g, w, h, 11 + i * 7));
    art('page', 64, 84, paintSmallPage);
  }

  // ------------------------------------------------------------------ timeline queries
  cam(t) {
    let i = 0;
    while (i < CAM.length - 1 && CAM[i + 1][0] <= t) i++;
    let x, y, z;
    const a = CAM[i], b = CAM[i + 1];
    if (!b || b[4]) { [, x, y, z] = a; } else {
      const k = easeInOutQuad(clamp((t - a[0]) / (b[0] - a[0]), 0, 1));
      x = lerp(a[1], b[1], k); y = lerp(a[2], b[2], k); z = a[3] * Math.pow(b[3] / a[3], k);
    }
    if (t > T.SUCK) {   // suction: dive into the screen
      const k = easeInCubic(clamp((t - T.SUCK) / (T.FLASH - T.SUCK), 0, 1));
      x = lerp(x, SCR.x, Math.min(1, k * 3)); y = lerp(y, SCR.y, Math.min(1, k * 3)); z *= Math.pow(7, k);
    }
    z = Math.max(ZMIN, z);
    const hw = W / 2 / z, hh = H / 2 / z;
    return { x: clamp(x, hw, RW - hw), y: clamp(y, hh, RH - hh), z };
  }
  toScreen(c, x, y) { return [W / 2 + (x - c.x) * c.z, H / 2 + (y - c.y) * c.z]; }
  shake(t) {
    let amp = 0;
    if (t > T.CRACKLE && t < T.CRACKLE + 0.25) amp = 4;
    if (t > T.CRACKLE + 0.5 && t < T.CRACKLE + 0.75) amp = 5;
    if (t > T.ZAP && t < T.ZAP + 0.9) amp = 22 * (1 - (t - T.ZAP) / 0.9);
    if (t > T.SUCK && t < T.FLASH) amp = Math.max(amp, 3 + 14 * clamp((t - T.SUCK) / (T.FLASH - T.SUCK), 0, 1));
    if (t > T.LAND && t < T.LAND + 0.35) amp = 10 * (1 - (t - T.LAND) / 0.35);
    return [amp * Math.sin(t * 61) * Math.cos(t * 23), amp * Math.cos(t * 53) * Math.sin(t * 29 + 1)];
  }
  sparkAtMouse(n) {
    const [sx, sy] = this.toScreen(this.cam(this.t), MOUSE.x, MOUSE.y);
    this.ps.burst('spark', sx, sy, n, { colors: ['#e8fbff', '#7fe0ff', '#ffffff', '#fff6a0'], speed: 1.6, size: 1.4 });
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    this.t += dt;
    const t = this.t;
    while (this.evI < this.events.length && this.events[this.evI][0] <= t) { try { this.events[this.evI][1](); } catch (e) { /* cosmetic */ } this.evI++; }
    this.ps.update(dt);
    if (t > T.ZAP && t < T.SUCK && Math.random() < dt * (t < T.ZAP + 1 ? 30 : 6)) this.sparkAtMouse(2);
    if (t > T.SUCK && t < T.FLASH) {
      const sp = 1 + clamp((t - T.SUCK) / 2, 0, 1) * 1.8;
      for (const p of this.suckers) { p.r -= (160 + p.r * 0.9) * dt * sp; p.a += (1.0 + 300 / (p.r + 80)) * dt * sp; p.rot += p.spin * dt; if (p.r < 20) { p.r = 1100 + Math.random() * 400; p.a = Math.random() * TAU; } }
    }
    if (t > T.TUNNEL - 0.3 && t < T.WORLD) {
      for (const p of this.fly) { p.d += (60 + p.d * 1.5) * p.v * dt; p.rot += p.spin * dt; if (p.d > 1500) { p.d = 10 + Math.random() * 60; p.a = Math.random() * TAU; } }
      for (const l of this.lines) { l.d += l.v * dt * (0.4 + l.d / 700); if (l.d > 1400) { l.d = 30 + Math.random() * 140; l.a = Math.random() * TAU; } }
    }
    if (t > T.WORLD && Math.random() < dt * 8) this.ps.emit('mote', Math.random() * W, 560 + Math.random() * 480, { n: 1 });
    // skip: HOLD a skip key / button, or click the Skip button
    const p = this.ptr.update();
    let held = input.isDown('Escape') || input.isDown('Enter') || input.isDown('Space') || input.isDown('NumpadEnter');
    for (const id in input.devs || {}) { const d = input.devs[id]; if (id.startsWith('pad') && d && d.prevHeld && (d.prevHeld.start || d.prevHeld.confirm || d.prevHeld.back)) held = true; }
    const m = input.menuAny();
    if (m.confirm || m.back || m.start || input.anyKeyPressed()) this.hintT = 2.2;
    this.hintT = Math.max(0, this.hintT - dt);
    this.hold = held && t > 0.3 ? this.hold + dt : Math.max(0, this.hold - dt * 3);
    if (!this.leaving && this.hold >= HOLD_SKIP) this.finish(true);
    if (!this.leaving && p.click && this.skipRect && p.in(this.skipRect)) this.finish(true);
    if (!this.leaving && t >= T.END) this.finish(false);
  }
  finish(skipped) {
    if (this.leaving) return;
    this.leaving = true;
    const g = this.game;
    g.save.seenIntro = true;
    try { g.persist(); } catch (e) { /* storage full / blocked */ }
    if (skipped) g.audio.sfx('ui_back', { vol: 0.6 });
    const next = this.params.next || 'title';
    g.goto(next, this.params.nextParams || (next === 'title' && this.params.sel != null ? { phase: 'menu', sel: this.params.sel } : {}), 'fade');
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const [shx, shy] = this.shake(t);
    ctx.save(); ctx.translate(shx, shy);
    if (t < T.FLASH + 0.2) {
      if (t > T.SUCK && this.buf) { const b = this.buf.getContext('2d'); b.fillStyle = '#000'; b.fillRect(0, 0, W, H); this.renderRoom(b, t); this.renderTwirl(ctx, t); } else this.renderRoom(ctx, t);
      if (t > T.SUCK) this.renderSuction(ctx, t);
    } else if (t < T.WORLD) this.renderTunnel(ctx, t);
    else if (t < T.CAMP) this.renderWorld(ctx, t);
    else this.renderCamp(ctx, t);
    ctx.restore();
    this.ps.render(ctx);
    // flashes: shock (white-cyan pops), the dive (white), world -> camp (soft gold)
    let fa = 0;
    if (t > T.ZAP && t < T.ZAP + 0.5) fa = Math.max(0, 0.85 * (1 - (t - T.ZAP) / 0.5)) * (0.6 + 0.4 * Math.sin(t * 90));
    if (t > T.FLASH - 0.25 && t < T.FLASH) fa = (t - (T.FLASH - 0.25)) / 0.25;
    else if (t >= T.FLASH && t < T.FLASH + 1.0) fa = t < T.FLASH + 0.25 ? 1 : 1 - (t - T.FLASH - 0.25) / 0.75;
    if (t > T.WORLD - 0.35 && t < T.WORLD + 0.6) fa = Math.max(fa, t < T.WORLD ? (t - (T.WORLD - 0.35)) / 0.35 : 1 - (t - T.WORLD) / 0.6);
    if (t > T.CAMP - 0.35 && t < T.CAMP + 0.6) fa = Math.max(fa, t < T.CAMP ? (t - (T.CAMP - 0.35)) / 0.35 : 1 - (t - T.CAMP) / 0.6);
    if (fa > 0) { ctx.fillStyle = t < T.ZAP + 0.6 ? `rgba(220,248,255,${Math.min(1, fa).toFixed(3)})` : `rgba(255,250,236,${Math.min(1, fa).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    letterbox(ctx, 1 - easeOutCubic(clamp((t - T.WORLD) / 0.6, 0, 1)), BAR);
    this.renderCaptions(ctx, t);
    this.renderSkip(ctx, t);
    if (t < 1.0) { ctx.fillStyle = `rgba(0,0,0,${(1 - t / 1.0).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    if (t > T.END - 0.6) { ctx.fillStyle = `rgba(0,0,0,${clamp((t - (T.END - 0.6)) / 0.6, 0, 1).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  }

  /** Brightness of the monitor 0..1 (dims while the gamer sleeps). */
  screenLight(t) {
    if (t < T.SLEEP + 0.6) return 1;
    if (t < T.CRACKLE) return lerp(1, 0.32, clamp((t - T.SLEEP - 0.6) / 1.4, 0, 1));
    if (t < T.ZAP) return 0.32 + (Math.sin(t * 70) > 0.4 ? 0.4 : 0);
    if (t < T.BOOK) return 0.6 + 0.4 * (Math.sin(t * 47) > -0.2 ? 1 : 0);
    return 1 + 0.6 * clamp((t - T.BOOK) / 2, 0, 1);
  }
  /** Paint the monitor picture for time t into this.screen. */
  paintScreen(t) {
    const c = this.screen;
    if (!c) return null;
    const g = c.getContext('2d'), R = Math.random;
    g.save();
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const glitch = t > T.ZAP && t < T.BOOK, book = t >= T.BOOK;
    if (!book) {
      // browser chrome + the page (contain, never cropped / altered)
      g.fillStyle = '#f0f2f5'; g.fillRect(0, 0, SW, SH);
      const bar = 24;
      g.fillStyle = '#202124'; g.fillRect(0, 0, SW, bar);
      g.fillStyle = '#35363a'; roundRect(g, 10, 4, 170, bar - 4, 6); g.fill();
      g.fillStyle = '#1877f2'; g.beginPath(); g.arc(24, 14, 6, 0, TAU); g.fill();
      g.fillStyle = '#9aa0a6'; g.fillRect(36, 12, 110, 4);
      g.fillStyle = '#35363a'; roundRect(g, 240, 5, 560, bar - 9, 7); g.fill();
      if (assets.has('intro_modern/monitor_screen')) {
        const img = assets.img('intro_modern/monitor_screen'), ah = SH - bar, aw = Math.min(SW, ah * img.width / img.height);
        g.drawImage(img, (SW - aw) / 2, bar + (ah - aw * img.height / img.width) / 2, aw, aw * img.height / img.width);
      }
      if (glitch) {
        // RGB tearing slices + static
        const strong = t < T.GLITCH + 1.0 ? 1 : 0.6;
        for (let i = 0; i < 9 * strong; i++) {
          const y = R() * SH, h = 8 + R() * 50, dx = (R() - 0.5) * 120 * strong;
          g.drawImage(c, 0, y, SW, h, dx, y, SW, h);
          g.fillStyle = R() < 0.5 ? 'rgba(255,0,90,0.25)' : 'rgba(0,240,255,0.25)'; g.fillRect(0, y, SW, h * 0.4);
        }
        const nz = art('noise' + ((t * 24) | 0) % 3, 192, 96, () => {});
        if (nz) { g.globalAlpha = t < T.GLITCH ? 0.35 : 0.55 + 0.4 * Math.sin(t * 31); g.drawImage(nz, 0, 0, SW, SH); g.globalAlpha = 1; }
      }
    } else {
      // the glowing open Book of Heroes
      const k = clamp((t - T.BOOK) / 0.6, 0, 1);
      const bg = g.createRadialGradient(SW / 2, SH / 2, 10, SW / 2, SH / 2, SW * 0.6);
      bg.addColorStop(0, '#fff3c8'); bg.addColorStop(0.18, '#ffc860'); bg.addColorStop(0.5, '#3a2a8a'); bg.addColorStop(1, '#0a0a2a');
      g.fillStyle = bg; g.fillRect(0, 0, SW, SH);
      g.save(); g.translate(SW / 2, SH / 2); g.rotate(t * 0.6); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); g.fillStyle = 'rgba(255,220,140,0.10)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-40, -SW); g.lineTo(40, -SW); g.closePath(); g.fill(); }
      g.restore();
      if (assets.has('ui/logo')) {
        const img = assets.img('ui/logo'), h = SH * 0.86 * (0.85 + 0.15 * easeOutBack(k)) * (1 + 0.02 * Math.sin(t * 5)), w = h * img.width / img.height;
        g.globalAlpha = k; g.drawImage(img, SW / 2 - w / 2, SH / 2 - h / 2, w, h); g.globalAlpha = 1;
      }
      if (t < T.BOOK + 0.25) { const nz = art('noise1', 192, 96, () => {}); if (nz) { g.globalAlpha = 1 - (t - T.BOOK) / 0.25; g.drawImage(nz, 0, 0, SW, SH); g.globalAlpha = 1; } }
    }
    // scanlines + glass reflection + brightness
    g.fillStyle = 'rgba(0,0,0,0.07)';
    for (let y = 0; y < SH; y += 4) g.fillRect(0, y, SW, 1.5);
    const rf = g.createLinearGradient(0, 0, SW, SH);
    rf.addColorStop(0, 'rgba(255,255,255,0)'); rf.addColorStop(0.32, 'rgba(255,255,255,0)'); rf.addColorStop(0.36, 'rgba(255,255,255,0.10)'); rf.addColorStop(0.44, 'rgba(255,255,255,0.03)'); rf.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.fillStyle = rf; g.fillRect(0, 0, SW, SH);
    const lit = Math.min(1, this.screenLight(t));
    if (lit < 1) { g.fillStyle = `rgba(4,6,16,${(1 - lit).toFixed(3)})`; g.fillRect(0, 0, SW, SH); }
    const vg = g.createRadialGradient(SW / 2, SH / 2, SH * 0.4, SW / 2, SH / 2, SW * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,20,0.22)');
    g.fillStyle = vg; g.fillRect(0, 0, SW, SH);
    g.restore();
    return c;
  }
  gamerPose(t) {
    if (t < T.SLEEP) return 'intro_modern/gamer_0';
    if (t < T.ZAP) return 'intro_modern/gamer_1';
    return 'intro_modern/gamer_2';
  }
  renderRoom(ctx, t) {
    const c = this.cam(t);
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(c.z, c.z); ctx.translate(-c.x, -c.y);
    if (assets.has('intro_modern/room')) ctx.drawImage(assets.img('intro_modern/room'), 0, 0, RW, RH);
    else { ctx.fillStyle = '#121a30'; ctx.fillRect(0, 0, RW, RH); ctx.fillStyle = '#3a2416'; ctx.fillRect(0, 590, RW, 300); }
    // the monitor picture, warped into the screen quad
    const scr = this.paintScreen(t);
    if (scr) warpQuad(ctx, scr, SW, SH, QUAD);
    const lit = this.screenLight(t), book = t >= T.BOOK;
    // the screen's light spilling into the room (cool blue / gold once the Book appears)
    glow(ctx, SCR.x, SCR.y + 40, 620, book ? '#ffcf6a' : '#8fc8ff', (book ? 0.35 : 0.22) * lit);
    glow(ctx, SCR.x, SCR.y, 330, book ? '#fff0c0' : '#cfe8ff', (book ? 0.3 : 0.12) * lit);
    if (book) lightRays(ctx, SCR.x, SCR.y, 760, t, 0.3 * clamp((t - T.BOOK) / 1.2, 0, 1));
    // the room darkens as the screen dims (sleep)
    const dark = t > T.SLEEP && t < T.ZAP ? 0.35 * clamp((t - T.SLEEP - 0.6) / 1.4, 0, 1) : 0;
    if (dark > 0) { ctx.fillStyle = `rgba(2,3,12,${dark.toFixed(3)})`; ctx.fillRect(0, 0, RW, RH); if (scr) { ctx.globalAlpha = 0.85; warpQuad(ctx, scr, SW, SH, QUAD); ctx.globalAlpha = 1; } }
    // the gamer (chair + hand on the mouse); pulled out of the chair from T.PULL
    if (t < T.PULL) this.renderGamer(ctx, t);
    // mouse LED blink + shock arcs (room space)
    if (t > T.CRACKLE - 0.6 && t < T.SUCK + 0.4) {
      const R = rng(((t * 30) | 0) + 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const crack = (t > T.CRACKLE && t < T.CRACKLE + 0.25) || (t > T.CRACKLE + 0.5 && t < T.CRACKLE + 0.75);
      if (crack) for (let i = 0; i < 3; i++) { const a = R() * TAU, r = 18 + R() * 30; bolt(ctx, MOUSE.x, MOUSE.y, MOUSE.x + Math.cos(a) * r, MOUSE.y + Math.sin(a) * r, R, 4, 6, 1.6); }
      if (t > T.ZAP && t < T.ZAP + 1.4) {
        const k = 1 - (t - T.ZAP) / 1.4;
        glow(ctx, MOUSE.x, MOUSE.y, 220 * k + 60, '#9ff0ff', 0.8 * k);
        for (let i = 0; i < 6; i++) { const a = R() * TAU, r = 40 + R() * 120 * k; bolt(ctx, MOUSE.x, MOUSE.y, MOUSE.x + Math.cos(a) * r, MOUSE.y + Math.sin(a) * r, R, 6, 12, 2.2); }
        // the charge runs up the cable into the monitor
        bolt(ctx, MOUSE.x, MOUSE.y, SCR.x - 60, 560, R, 10, 18, 2.6, '#e6fdff');
        bolt(ctx, SCR.x - 60, 560, SCR.x, SCR.y + 60, R, 6, 14, 2.2, '#e6fdff');
        // through the gamer (body crackle)
        for (let i = 0; i < 3; i++) bolt(ctx, MOUSE.x, MOUSE.y, GAMER.x + 120 + R() * 200, GAMER.y + 60 + R() * 280, R, 8, 16, 1.6);
      } else if (t > T.ZAP && Math.sin(t * 23) > 0.6) {
        for (let i = 0; i < 2; i++) { const a = R() * TAU, r = 20 + R() * 40; bolt(ctx, MOUSE.x, MOUSE.y, MOUSE.x + Math.cos(a) * r, MOUSE.y + Math.sin(a) * r, R, 4, 8, 1.4); }
      }
      ctx.restore();
    }
    ctx.restore();
    vignette(ctx, 0.45);
  }
  renderGamer(ctx, t) {
    const id = this.gamerPose(t);
    if (!assets.has(id)) return;
    const img = assets.img(id), bx = GAMER.x + 140, by = GAMER.y + GAMER.h;   // pivot = chair base
    let rot = 0, sx = 1, sy = 1, ox = 0, oy = 0;
    if (t < T.SLEEP) {
      sy = 1 + 0.006 * Math.sin(t * 2.2);
      if (t > T.YAWN && t < T.NOD) { const k = Math.sin(Math.PI * (t - T.YAWN) / (T.NOD - T.YAWN)); sy += 0.035 * k; sx -= 0.015 * k; rot = -0.03 * k; }
      if (t > T.NOD) { const k = (t - T.NOD) / (T.SLEEP - T.NOD); rot = 0.05 * Math.sin(k * Math.PI * 2.5) * k; oy = 6 * k; }
    } else if (t < T.ZAP) sy = 1 + 0.012 * Math.sin(t * 1.8);
    else if (t < T.ZAP + 1.2) { ox = Math.sin(t * 97) * 5; oy = -8 * (1 - (t - T.ZAP) / 1.2); }
    else if (t > T.SUCK) { const k = clamp((t - T.SUCK) / (T.PULL - T.SUCK), 0, 1); rot = 0.12 * k; sx = 1 + 0.12 * k; sy = 1 - 0.06 * k; ox = 30 * k + Math.sin(t * 80) * 4 * k; }
    ctx.save(); ctx.translate(bx + ox, by + oy); ctx.rotate(rot); ctx.scale(sx, sy);
    ctx.drawImage(img, -140, -GAMER.h, GAMER.w, GAMER.h);
    if (t > T.ZAP && t < T.ZAP + 1.2 && Math.sin(t * 60) > 0) {   // electrified flicker
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35; ctx.drawImage(img, -140, -GAMER.h, GAMER.w, GAMER.h);
    }
    ctx.restore();
  }
  /** Suction: the room buffer twirled into the screen (rings rotated more toward the centre) + zoom-blur ghosts. */
  renderTwirl(ctx, t) {
    const k = clamp((t - T.SUCK) / (T.FLASH - T.SUCK), 0, 1), c = this.cam(t), [cx, cy] = this.toScreen(c, SCR.x, SCR.y);
    const RINGS = 10, maxR = 1300;
    for (let i = RINGS; i >= 1; i--) {
      const r = maxR * i / RINGS, ang = (1 - i / RINGS) * 2.6 * k * k + 0.25 * k;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
      ctx.translate(cx, cy); ctx.rotate(ang); ctx.translate(-cx, -cy);
      ctx.drawImage(this.buf, 0, 0);
      ctx.restore();
    }
    for (let i = 1; i <= 3; i++) {
      const s = 1 + 0.06 * i * k;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.16 * k; ctx.translate(cx, cy); ctx.scale(s, s); ctx.rotate(0.05 * i * k); ctx.translate(-cx, -cy);
      ctx.drawImage(this.buf, 0, 0);
      ctx.restore();
    }
  }
  renderSuction(ctx, t) {
    const k = clamp((t - T.SUCK) / (T.FLASH - T.SUCK), 0, 1), c = this.cam(t), [cx, cy] = this.toScreen(c, SCR.x, SCR.y);
    glow(ctx, cx, cy, 200 + 900 * k * k, '#fff2c8', 0.5 + 0.4 * k);
    // spiral light arms
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(cx, cy);
    for (let a = 0; a < 6; a++) {
      ctx.beginPath();
      for (let i = 0; i <= 30; i++) { const r = 20 + i * 45, ang = a * TAU / 6 + t * 3 + i * 0.16; i ? ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r) : ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r); }
      ctx.lineWidth = 6 + 10 * k; ctx.strokeStyle = ['rgba(255,214,120,', 'rgba(140,210,255,', 'rgba(255,150,220,'][a % 3] + (0.25 * Math.min(1, k * 2)).toFixed(3) + ')'; ctx.stroke();
    }
    ctx.restore();
    // pixels + pages spiralling in
    const pg = art('page', 64, 84, paintSmallPage), a0 = Math.min(1, (t - T.SUCK) * 1.5);
    for (const p of this.suckers) {
      const x = cx + Math.cos(p.a) * p.r, y = cy + Math.sin(p.a) * p.r * 0.85, s = (0.25 + p.r / 1100) * p.s;
      ctx.save(); ctx.globalAlpha = a0 * clamp(p.r / 200, 0, 1); ctx.translate(x, y); ctx.rotate(p.rot);
      if (p.page && pg) { ctx.scale(s * Math.max(0.2, Math.abs(Math.cos(p.rot))), s); ctx.drawImage(pg, -32, -42, 64, 84); } else { ctx.fillStyle = p.col; const q = 26 * s; ctx.fillRect(-q / 2, -q / 2, q, q); }
      ctx.restore();
    }
    // the gamer pulled into the screen: lifted out of the chair, stretched, spiralling inward
    if (t > T.PULL && assets.has('intro_modern/gamer_fly_0')) {
      const img = assets.img('intro_modern/gamer_fly_0'), u = clamp((t - T.PULL) / (T.FLASH - 0.15 - T.PULL), 0, 1), e = easeInCubic(u);
      const gx = 560, gy = 650;   // lifted out of the chair (screen space, lower-left of the screen)
      const ang = 2.6 * e, rad = Math.pow(1 - e, 1.2);
      const px = cx + (gx - cx) * rad * Math.cos(ang) - (gy - cy) * rad * Math.sin(ang), py = cy + (gx - cx) * rad * Math.sin(ang) + (gy - cy) * rad * Math.cos(ang);
      const sc = 0.95 * (1 - 0.93 * e), dir = Math.atan2(cy - py, cx - px);
      ctx.save(); ctx.translate(px, py); ctx.rotate(dir - 0.6 + e * 2.5);
      ctx.scale(sc * (1 + 0.8 * u), sc * (1 - 0.35 * u));
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
      if (u < 0.15) glow(ctx, gx, gy, 260, '#fff6d0', 0.8 * (1 - u / 0.15));
    }
    vignette(ctx, 0.5 + 0.6 * k);
  }
  renderTunnel(ctx, t) {
    const u = clamp((t - T.TUNNEL) / (T.WORLD - T.TUNNEL), 0, 1), cx = W / 2, cy = H / 2;
    if (assets.has('intro_modern/tunnel')) {
      const img = assets.img('intro_modern/tunnel'), base = Math.max(W / img.width, H / img.height) * 1.32;
      // two layers: the far one zooms in and hands over to the near one (endless fall)
      for (let L = 0; L < 2; L++) {
        const ph = (u * 2.2 + L * 0.5) % 1, s = base * Math.pow(2.1, ph), a = L === 0 ? 1 : Math.sin(Math.PI * ph) * 0.45;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(cx, cy); ctx.rotate(t * 0.22 + L * 1.3); ctx.scale(s, s);
        ctx.drawImage(img, -800, -430); ctx.restore();
      }
    } else { ctx.fillStyle = '#2a1850'; ctx.fillRect(0, 0, W, H); }
    glow(ctx, cx, cy, 240 + 260 * u + 900 * clamp((u - 0.8) / 0.2, 0, 1), '#fff6dc', 0.85);
    // speed lines
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const gold of [false, true]) {
      ctx.beginPath();
      for (const l of this.lines) { if (l.gold !== gold) continue; const len = 30 + l.d * 0.3, c = Math.cos(l.a), s = Math.sin(l.a); ctx.moveTo(cx + c * l.d, cy + s * l.d * 0.9); ctx.lineTo(cx + c * (l.d + len), cy + s * (l.d + len) * 0.9); }
      ctx.strokeStyle = gold ? 'rgba(255,214,120,0.5)' : 'rgba(240,240,255,0.4)'; ctx.lineWidth = gold ? 4 : 2.5; ctx.stroke();
    }
    ctx.restore();
    // pages flying past (out from the centre, growing)
    const pg = art('page', 64, 84, paintSmallPage);
    if (pg) for (const p of this.fly) {
      const s = (0.2 + p.d / 260) * p.s, x = cx + Math.cos(p.a) * p.d, y = cy + Math.sin(p.a) * p.d * 0.85;
      ctx.save(); ctx.globalAlpha = clamp(p.d / 120, 0, 1); ctx.translate(x, y); ctx.rotate(p.rot); ctx.scale(s * Math.max(0.2, Math.abs(Math.cos(p.rot * 1.3))), s);
      ctx.drawImage(pg, -32, -42, 64, 84); ctx.restore();
    }
    // the gamer tumbling down the tunnel (comes in from the top, then floats in the middle)
    if (assets.has('intro_modern/gamer_fly_1')) {
      const img = assets.img('intro_modern/gamer_fly_1'), e = easeOutCubic(clamp((t - T.TUNNEL) / 1.2, 0, 1));
      const x = cx + Math.sin(t * 0.9) * 120, y = lerp(-200, cy + 120, e) + Math.sin(t * 1.7) * 30;
      const s = 0.62 + 0.06 * Math.sin(t * 2.1) - 0.25 * clamp((u - 0.75) / 0.25, 0, 1);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.3) * 0.5 + t * 0.4);
      ctx.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s); ctx.restore();
    }
    vignette(ctx, 0.55);
  }
  renderWorld(ctx, t) {
    const u = clamp((t - T.WORLD) / (T.CAMP - T.WORLD), 0, 1), e = easeOutCubic(u);
    if (assets.has('bg/intro_world')) drawCover(ctx, 'bg/intro_world', 0, 0, W, H, { zoom: 1.14 - 0.08 * e, oy: 30 * (1 - e) });
    else { ctx.fillStyle = '#1a1446'; ctx.fillRect(0, 0, W, H); }
    // logo
    const lk = clamp((t - T.WORLD - 0.2) / 0.8, 0, 1);
    if (lk > 0) {
      const sc = 0.55 + 0.45 * easeOutBack(lk), a = Math.min(1, lk * 2.2), ly = 330 + Math.sin(t * 1.3) * 6;
      lightRays(ctx, W / 2, ly, 760, t, 0.3 * a);
      glow(ctx, W / 2, ly, 600, '#ffcf6a', 0.3 * a);
      if (assets.has('ui/logo')) drawSprite(ctx, 'ui/logo', W / 2, ly, { ax: 0.5, ay: 0.5, h: 470, scale: sc, alpha: a });
      else chunky(ctx, 'SAMKOK MONSTER', W / 2, ly, 110 * sc, { alpha: a });
    }
    // the gamer falls down toward the giant book on the horizon (a tiny tumbling figure with a light trail)
    if (assets.has('intro_modern/gamer_fly_1')) {
      const img = assets.img('intro_modern/gamer_fly_1'), x = lerp(1500, 1120, u), y = lerp(80, 900, easeInCubic(u)), s = 0.3 - 0.18 * u;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const tr = ctx.createLinearGradient(x, y, x + 140, y - 260); tr.addColorStop(0, 'rgba(255,230,160,0.55)'); tr.addColorStop(1, 'rgba(255,230,160,0)');
      ctx.strokeStyle = tr; ctx.lineWidth = 14 * s / 0.3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 140, y - 260); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 2.2); ctx.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s); ctx.restore();
    }
  }
  renderCamp(ctx, t) {
    const u = clamp((t - T.CAMP) / (T.END - T.CAMP), 0, 1);
    const bg = assets.has('bg/arena_camp_sakura_bright') ? 'bg/arena_camp_sakura_bright' : 'bg/camp';
    if (assets.has(bg)) drawCover(ctx, bg, 0, 0, W, H, { zoom: 1.3 - 0.18 * easeOutCubic(u), oy: 40 * (1 - easeOutCubic(u)) });
    else { ctx.fillStyle = '#5a6a2a'; ctx.fillRect(0, 0, W, H); }
    // morning light
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createLinearGradient(0, 0, W * 0.6, H); lg.addColorStop(0, 'rgba(255,220,150,0.28)'); lg.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H); ctx.restore();
    glow(ctx, 960, 720, 420, '#fff0b0', 0.22);
    const GX = 960, GY = 800;
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#1a1006';
    const fall = clamp((t - T.CAMP) / (T.LAND - T.CAMP), 0, 1);
    ctx.beginPath(); ctx.ellipse(GX, GY, 150 * (0.3 + 0.7 * fall), 30 * (0.3 + 0.7 * fall), 0, 0, TAU); ctx.fill(); ctx.restore();
    if (t < T.LAND) {
      if (assets.has('intro_modern/gamer_fly_1')) {
        const img = assets.img('intro_modern/gamer_fly_1'), y = lerp(-300, GY - 230, easeInCubic(fall)), s = 0.75;
        ctx.save(); ctx.translate(GX, y); ctx.rotate(0.3 * Math.sin(t * 6)); ctx.drawImage(img, -img.width * s / 2, -img.height * s / 2, img.width * s, img.height * s); ctx.restore();
      }
    } else if (assets.has('intro_modern/gamer_fly_2')) {
      const img = assets.img('intro_modern/gamer_fly_2'), b = t - T.LAND, sq = b < 0.35 ? 1 - 0.18 * Math.sin(Math.PI * b / 0.35) : 1, s = 0.82;
      ctx.save(); ctx.translate(GX, GY + 10); ctx.scale(s * (2 - sq), s * sq);
      ctx.drawImage(img, -img.width / 2, -img.height + 20); ctx.restore();
      // little dizzy stars over the head (small, stays inside the character's silhouette area)
      if (b > 0.3 && b < 2.6) for (let i = 0; i < 3; i++) { const a = b * 4 + i * TAU / 3; glow(ctx, GX - 20 + Math.cos(a) * 70, GY - 410 + Math.sin(a) * 16, 22, '#fff4b0', 0.9, 0.6); }
    }
    vignette(ctx, 0.4);
  }
  renderCaptions(ctx, t) {
    let scrim = 0;
    for (const l of this.lines || []) if ((l.sub || l.head) && t > l.at && t < l.end) scrim = Math.max(scrim, Math.min(1, (t - l.at) / 0.5, (l.end - t) / 0.4));
    if (scrim > 0) {
      ctx.save(); ctx.globalAlpha *= 0.55 * scrim; ctx.translate(W / 2, 140); ctx.scale(1, 0.16);
      const sg = ctx.createRadialGradient(0, 0, 60, 0, 0, 900);
      sg.addColorStop(0, 'rgba(6,4,22,0.85)'); sg.addColorStop(0.6, 'rgba(6,4,22,0.5)'); sg.addColorStop(1, 'rgba(6,4,22,0)');
      ctx.fillStyle = sg; ctx.fillRect(-900, -900, 1800, 1800);
      ctx.restore();
    }
    for (const l of this.lines || []) {
      const age = t - l.at, left = l.end - t;
      if (age <= 0 || left <= 0) continue;
      if (l.head) {
        const a = Math.min(1, age / 0.35), s = 0.7 + 0.3 * easeOutBack(Math.min(1, age / 0.5));
        ctx.save(); ctx.translate(W / 2, 112); ctx.scale(s, s);
        glow(ctx, 0, 0, 520, '#ffd27a', 0.18 * a);
        chunky(ctx, l.str, 0, 0, 70, { gradient: ['#fffbea', '#ffd45a'], alpha: a, maxWidth: 1600 });
        ctx.restore();
      } else if (l.sub) {
        const a = Math.min(1, age / 0.5, left / 0.4);
        wrapText(ctx, l.str, W / 2, 192, 1560, 46, { size: 36, font: 'body', weight: 700, italic: true, color: '#fff4dc', stroke: '#0a0612', sw: 6, align: 'center', alpha: a });
      } else {
        const a = Math.min(1, age / 0.25, left / 0.4), size = 44;
        const shown = cut(l.str, Math.floor(age * 32));
        const full = Math.min(1700, measure(ctx, l.str, size, 'body', 800, true));
        text(ctx, shown, W / 2 - full / 2, H - BAR - 60, { size, font: 'body', weight: 800, italic: true, color: '#fff1d0', stroke: '#0a0612', sw: 7, align: 'left', alpha: a });
      }
    }
  }
  renderSkip(ctx, t) {
    const a = clamp((t - 0.6) / 0.5, 0, 1);
    if (a <= 0 || this.leaving) return;
    const tok = anyTok('start'), size = 26, label = 'Hold to Skip';
    const lw = measure(ctx, label, size, 'body', 800), kw = keysWidth(ctx, [tok], 22);
    const w = lw + kw + 46 + 40, h = 46, x = W - 28 - w, y = H - BAR / 2 - h / 2;
    const hover = this.ptr.x >= x && this.ptr.x <= x + w && this.ptr.y >= y && this.ptr.y <= y + h;
    const hot = hover || this.hold > 0 || this.hintT > 0;
    ctx.save(); ctx.globalAlpha = a * (hot ? 1 : 0.75);
    roundRect(ctx, x, y, w, h, 23); ctx.fillStyle = hot ? 'rgba(40,30,70,0.88)' : 'rgba(10,8,22,0.7)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = hot ? '#ffd27a' : 'rgba(255,214,140,0.55)'; ctx.stroke();
    drawKeys(ctx, [tok], x + 16, y + h / 2, 22);
    text(ctx, label, x + 16 + kw + 12, y + h / 2 + 1, { size, font: 'body', weight: 800, color: '#fff3d6', stroke: '#0a0612', sw: 4, align: 'left' });
    // hold ring
    const rx = x + w - 26, ry = y + h / 2, k = clamp(this.hold / HOLD_SKIP, 0, 1);
    ctx.beginPath(); ctx.arc(rx, ry, 12, 0, TAU); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.stroke();
    if (k > 0) { ctx.beginPath(); ctx.arc(rx, ry, 12, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.strokeStyle = '#ffd27a'; ctx.stroke(); }
    ctx.restore();
    this.skipRect = { x, y, w, h };
  }
}
