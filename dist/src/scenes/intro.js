// Prologue cutscene "sucked into the Book of Heroes" (Book of Heroes: Bound by Destiny). ~16 s, skippable any time:
// Esc / Enter / Space / click / pad A, B or Start, or the "Skip" button bottom-right.
//   beat 1  0.0 s  a dark cozy room at night; an old navy-and-gold book glows on its reading stand  "Some books are read..."
//   beat 2  3.0 s  the book lifts, flips open on its own, pages flutter, golden letters rise   "...and some books read YOU."
//   beat 3  6.4 s  a whirlpool forms on the page, the camera dives in: vortex of pages + light, speed lines, shake
//   beat 4  9.4 s  white flash -> ARCADUS: a starry library-sky over a giant pop-up book, floating books, the logo
//   end    16.0 s  fade to params.next ('title'). Sets save.seenIntro (boot.js auto-plays the prologue once per save).
// Played by boot.js (first start, after the "Ready!" click), title.js > Prologue (params {replay, sel}) and
// ?scene=intro / tools/shot.mjs --scene intro --at 1,4,8,12 [--lang th].
// Optional art (drawn when present, else everything is procedural): bg/intro_room (room, empty reading stand centre),
// bg/intro_vortex (head-on vortex tunnel, slowly rotated), bg/intro_world (ARCADUS sky; replaces the procedural sky).
// Narration captions are story text: say() -> Thai from src/i18n/th_intro.js. The Skip button is UI (English).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { createCanvas } from '../core/env.js';
import { Particles } from '../core/particles.js';
import { text, glow, drawSprite, drawCover, vignette, starPath, wrapText, measure, roundRect } from '../core/render.js';
import { clamp, lerp, easeOutCubic, easeInCubic, easeInOutQuad, easeOutBack } from '../core/math.js';
import { say } from '../core/i18n.js';
import { Pointer, letterbox, lightRays, chunky, drawKeys, keysWidth, anyTok } from './screens_ui.js';

const TAU = Math.PI * 2;
// timeline (seconds)
const T_OPEN = 3.0, T_FLIP0 = 3.75, T_SWIRL = 5.3, T_VORTEX = 6.4, T_REVEAL = 6.75, T_DIVE = 7.5, T_FLASH = 9.4, T_WORLD = 9.6, T_LOGO = 9.85, T_END = 16.0;
const CW = 360, CH = 470;            // book cover
const PW = 346, PH = 448;            // page
const BASE_Y = 776;                  // bottom of the book resting on its stand
const CANDLE = { x: 1495, y: 644 };  // wick tip (procedural room)
const LOGO_Y = 336, LOGO_H = 520;    // beat 4 logo (ui/logo 1536x1024 -> 780 x 520)
const BAR = 64;                      // letterbox bar height (beats 1-3)
const PAGES = 7;                     // pages that flutter over
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Narration (story text: translated with say(); keep th_intro.js in sync). head = big gold headline, sub = lore line. */
export const INTRO_LINES = [
  { at: 0.45, end: 2.9, text: 'Some books are read...' },
  { at: 3.35, end: 6.3, text: '...and some books read YOU.' },
  { at: 6.75, end: 9.25, text: 'The story pulls you in...' },
  { at: 10.3, end: 99, text: 'Welcome to ARCADUS', head: true },
  { at: 11.0, end: 13.55, text: 'A great library-world where every story ever written lives: legends of the Three Kingdoms, pirate sagas, frost tales...', sub: true },
  { at: 13.55, end: 99, text: 'But a Gloom is smudging the stories... and the Chronicle of Heroes has chosen YOU.', sub: true },
];

// ------------------------------------------------------------------ helpers
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const ART = new Map();
/** Offscreen picture painted once (null-safe: stub canvases in tools/sim just no-op). */
function art(key, w, h, paint) {
  if (ART.has(key)) return ART.get(key);
  const c = createCanvas(w, h);
  ART.set(key, c);
  if (c) { try { paint(c.getContext('2d'), w, h); } catch (e) { console.warn('[intro] art ' + key, e); } }
  return c;
}
const isMark = (c) => c === 0x0e31 || (c >= 0x0e34 && c <= 0x0e3a) || (c >= 0x0e47 && c <= 0x0e4e);
/** First n characters, never splitting a Thai vowel / tone mark from its consonant (typewriter). */
function cut(s, n) { n = Math.max(0, Math.min(s.length, n)); while (n < s.length && isMark(s.charCodeAt(n))) n++; return s.slice(0, n); }
const SYL = ['ar', 'ca', 'dus', 'lum', 'en', 'ra', 'tor', 'vel', 'is', 'ae', 'mon', 'qua', 'li', 'ber', 'her', 'os', 'fa', 'ta', 'sol', 'nox', 'ri', 'um', 'des', 'ti', 'no', 'sa', 'go'];
function word(R) { let w = ''; const k = 1 + ((R() * 3) | 0); for (let j = 0; j < k; j++) w += SYL[(R() * SYL.length) | 0]; return w; }
const SERIF = '"Alegreya", Georgia, serif';

/** 8-point compass star (4 long + 4 short kite points, light / dark facets). */
function compass(g, cx, cy, R1, R2, ri, light = '#fff0a8', dark = '#c8891e', line = '#5a3a0e') {
  for (let pass = 0; pass < 2; pass++) {
    for (let k = pass === 0 ? 1 : 0; k < 8; k += 2) {
      const a = -Math.PI / 2 + k * Math.PI / 4, r = k % 2 ? R2 : R1, rb = k % 2 ? ri * 0.8 : ri;
      const tx = cx + Math.cos(a) * r, ty = cy + Math.sin(a) * r;
      const lx = cx + Math.cos(a - Math.PI / 4) * rb, ly = cy + Math.sin(a - Math.PI / 4) * rb;
      const rx = cx + Math.cos(a + Math.PI / 4) * rb, ry = cy + Math.sin(a + Math.PI / 4) * rb;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(lx, ly); g.lineTo(tx, ty); g.closePath(); g.fillStyle = light; g.fill();
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(tx, ty); g.lineTo(rx, ry); g.closePath(); g.fillStyle = dark; g.fill();
      if (line) { g.beginPath(); g.moveTo(lx, ly); g.lineTo(tx, ty); g.lineTo(rx, ry); g.lineWidth = Math.max(1, R1 * 0.016); g.strokeStyle = line; g.stroke(); }
    }
  }
}
function goldGrad(g, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, '#fff0a8'); gr.addColorStop(0.45, '#e6ac40'); gr.addColorStop(1, '#a86e1c');
  return gr;
}
/** The Book of Heroes emblem: star-field disc + compass star + blue gem (cover, logo motif). */
function emblem(g, cx, cy, s, gold) {
  g.beginPath(); g.arc(cx, cy, 98 * s, 0, TAU); g.fillStyle = '#0a1036'; g.fill();
  g.lineWidth = 6 * s; g.strokeStyle = gold; g.stroke();
  g.beginPath(); g.arc(cx, cy, 86 * s, 0, TAU); g.lineWidth = 1.5 * s; g.stroke();
  for (let i = 0; i < 32; i++) {
    const a = i * TAU / 32, r1 = (i % 4 ? 81 : 75) * s;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * 86 * s, cy + Math.sin(a) * 86 * s); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
  }
  const R = rng(8);
  g.fillStyle = 'rgba(255,230,160,0.8)';
  for (let i = 0; i < 18; i++) { const a = R() * TAU, d = (30 + R() * 44) * s; starPath(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d, (2 + R() * 3) * s, 0.35, 4); g.fill(); }
  compass(g, cx, cy, 128 * s, 70 * s, 13 * s);
  const gg = g.createRadialGradient(cx - 4 * s, cy - 4 * s, 1, cx, cy, 16 * s);
  gg.addColorStop(0, '#e8f6ff'); gg.addColorStop(0.35, '#5a9cff'); gg.addColorStop(1, '#0f2a8a');
  g.beginPath(); g.arc(cx, cy, 15 * s, 0, TAU); g.fillStyle = gg; g.fill(); g.lineWidth = 3 * s; g.strokeStyle = gold; g.stroke();
}

// ------------------------------------------------------------------ book pictures
function paintCover(g, w, h) {
  const lg = g.createLinearGradient(0, 0, w, h);
  lg.addColorStop(0, '#24327e'); lg.addColorStop(0.55, '#17215c'); lg.addColorStop(1, '#0c1238');
  roundRect(g, 0, 0, w, h, 12); g.fillStyle = lg; g.fill();
  const R = rng(3);
  for (let i = 0; i < 1400; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)'; g.fillRect(R() * w, R() * h, 2, 2); }
  const sg = g.createLinearGradient(0, 0, 46, 0); sg.addColorStop(0, 'rgba(0,0,0,0.6)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sg; g.fillRect(0, 0, 46, h);
  g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 8); g.lineTo(30, h - 8); g.stroke();
  g.strokeStyle = 'rgba(150,170,255,0.14)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(33, 8); g.lineTo(33, h - 8); g.stroke();
  const gold = goldGrad(g, 0, 0, w, h);
  g.strokeStyle = gold; g.lineWidth = 7; g.strokeRect(48, 22, w - 70, h - 44);
  g.lineWidth = 2; g.strokeRect(60, 34, w - 94, h - 68);
  g.fillStyle = gold;
  for (const [x, y] of [[60, 34], [w - 34, 34], [60, h - 34], [w - 34, h - 34]]) { starPath(g, x, y, 13, 0.35, 4); g.fill(); }
  // metal corners on the free edge
  for (const y of [0, h]) {
    const d = y ? -1 : 1;
    g.beginPath(); g.moveTo(w - 58, y); g.lineTo(w, y); g.lineTo(w, y + 58 * d); g.closePath(); g.fillStyle = gold; g.fill();
    g.lineWidth = 2; g.strokeStyle = '#6a4410'; g.stroke();
    g.beginPath(); g.arc(w - 14, y + 14 * d, 4, 0, TAU); g.fillStyle = '#6a4410'; g.fill();
  }
  // title plate
  const px = w / 2 + 10;
  roundRect(g, px - 104, 56, 208, 38, 8); g.fillStyle = 'rgba(6,10,40,0.6)'; g.fill(); g.strokeStyle = gold; g.lineWidth = 2; g.stroke();
  g.font = `800 18px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = gold;
  g.fillText('HERO CHRONICLE', px, 76);
  emblem(g, px, h / 2 + 20, 1, gold);
  // bottom band: a row of little stars
  for (let i = -3; i <= 3; i++) { starPath(g, px + i * 26, h - 66, i ? 5 : 8, 0.4, 4); g.fillStyle = gold; g.fill(); }
}
function paintEmblemGlow(g, w, h) {
  const rg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  rg.addColorStop(0, 'rgba(255,214,120,0.55)'); rg.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = rg; g.fillRect(0, 0, w, h);
  compass(g, w / 2, h / 2, 128, 70, 13, '#fff6c8', '#ffcf60', null);
}
/** Inside of the front cover: leather turn-in + a navy star-chart endpaper (spine / gutter on the RIGHT). */
function paintEndpaper(g, w, h) {
  roundRect(g, 0, 0, w, h, 12); g.fillStyle = '#141c50'; g.fill();
  const x0 = 14, y0 = 14, y1 = h - 14;
  const pg = g.createRadialGradient(w * 0.45, h * 0.45, 20, w * 0.45, h * 0.45, h * 0.7);
  pg.addColorStop(0, '#20307c'); pg.addColorStop(1, '#0b1238');
  g.fillStyle = pg; g.fillRect(x0, y0, w - x0, y1 - y0);
  const cx = w * 0.5, cy = h * 0.5;
  g.strokeStyle = 'rgba(232,184,90,0.38)'; g.lineWidth = 1.5;
  for (const r of [56, 104, 150]) { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); }
  for (let i = 0; i < 16; i++) { const a = i * TAU / 16; g.beginPath(); g.moveTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56); g.lineTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150); g.stroke(); }
  const R = rng(21);
  for (let c = 0; c < 6; c++) {
    const bx = x0 + 30 + R() * (w - 90), by = y0 + 30 + R() * (y1 - y0 - 60), pts = [];
    for (let i = 0; i < 4 + ((R() * 3) | 0); i++) pts.push([bx + (R() - 0.5) * 110, by + (R() - 0.5) * 90]);
    g.strokeStyle = 'rgba(255,214,130,0.55)'; g.lineWidth = 1.2; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.fillStyle = '#ffe7a8';
    for (const [x, y] of pts) { starPath(g, x, y, 4 + R() * 3, 0.38, 4); g.fill(); }
  }
  g.fillStyle = 'rgba(255,240,200,0.6)';
  for (let i = 0; i < 90; i++) g.fillRect(x0 + R() * (w - x0), y0 + R() * (y1 - y0), 1.5, 1.5);
  compass(g, cx, cy, 40, 22, 6, 'rgba(255,230,150,0.75)', 'rgba(200,140,40,0.75)', null);
  const gg = g.createLinearGradient(w - 54, 0, w, 0); gg.addColorStop(0, 'rgba(0,0,0,0)'); gg.addColorStop(1, 'rgba(0,0,0,0.6)');
  g.fillStyle = gg; g.fillRect(w - 54, y0, 54, y1 - y0);
}
/**
 * Page picture at 2x. side 'R' = right-hand page (gutter on the left), 'L' = left-hand page (gutter on the right).
 * ink = true paints ONLY the writing in glowing gold on transparent (additive overlay, same layout).
 */
function paintPage(g, w, h, side, ink) {
  g.scale(2, 2);
  const pw = w / 2, ph = h / 2, right = side === 'R';
  if (!ink) {
    const pg = g.createLinearGradient(0, 0, 0, ph); pg.addColorStop(0, '#f8eacb'); pg.addColorStop(1, '#ecd4a4');
    g.fillStyle = pg; g.fillRect(0, 0, pw, ph);
    const R = rng(right ? 13 : 17);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(150,100,40,${(0.03 + R() * 0.05).toFixed(3)})`; g.beginPath(); g.arc(R() * pw, R() * ph, 3 + R() * 16, 0, TAU); g.fill(); }
    const eg = g.createRadialGradient(pw / 2, ph / 2, ph * 0.3, pw / 2, ph / 2, ph * 0.78);
    eg.addColorStop(0, 'rgba(120,70,20,0)'); eg.addColorStop(1, 'rgba(120,70,20,0.3)');
    g.fillStyle = eg; g.fillRect(0, 0, pw, ph);
    const gx0 = right ? 0 : pw - 48, gg = g.createLinearGradient(right ? 0 : pw, 0, right ? 48 : pw - 48, 0);
    gg.addColorStop(0, 'rgba(80,40,10,0.5)'); gg.addColorStop(1, 'rgba(80,40,10,0)');
    g.fillStyle = gg; g.fillRect(gx0, 0, 48, ph);
  }
  const T = rng(right ? 5 : 9);
  const inkCol = ink ? '#ffe7a0' : '#4a2a14', redCol = ink ? '#fff4c8' : '#8a1e14';
  const mx0 = right ? 40 : 26, mx1 = pw - (right ? 26 : 40);
  g.textBaseline = 'alphabetic';
  let y = 54, capW = 0;
  if (right) {
    g.font = `italic 700 24px ${SERIF}`; g.textAlign = 'center'; g.fillStyle = redCol;
    g.fillText('Chapter One', (mx0 + mx1) / 2, y);
    g.strokeStyle = redCol; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(mx0 + 40, y + 14); g.lineTo(mx1 - 40, y + 14); g.stroke();
    starPath(g, (mx0 + mx1) / 2, y + 14, 6, 0.4, 4); g.fillStyle = redCol; g.fill();
    y += 50;
    g.font = `800 56px ${SERIF}`; g.textAlign = 'left'; g.fillStyle = redCol; g.fillText('O', mx0, y + 30);
    capW = 50;
  } else {
    g.strokeStyle = inkCol; g.lineWidth = 1.6;
    g.strokeRect(mx0, 30, mx1 - mx0, 150);
    g.beginPath(); g.moveTo(mx0 + 4, 168); g.lineTo(mx0 + 56, 104); g.lineTo(mx0 + 96, 142); g.lineTo(mx0 + 150, 82); g.lineTo(mx0 + 214, 150); g.lineTo(mx1 - 4, 122); g.stroke();
    g.strokeRect(mx1 - 96, 104, 26, 62);
    g.beginPath(); g.moveTo(mx1 - 100, 104); g.lineTo(mx1 - 83, 80); g.lineTo(mx1 - 66, 104); g.stroke();
    starPath(g, mx0 + 150, 56, 16, 0.38, 4); g.stroke();
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(mx0 + 10 + i * 34, 176); g.quadraticCurveTo(mx0 + 27 + i * 34, 170, mx0 + 44 + i * 34, 176); g.stroke(); }
    y = 214;
  }
  g.font = `500 15px ${SERIF}`; g.fillStyle = inkCol; g.textAlign = 'left';
  for (let line = 0; y < ph - 48; line++, y += 21) {
    let x = mx0 + (right && line < 3 ? capW : 0);
    for (let k = 0; k < 24; k++) {
      const wd = word(T), ww = g.measureText(wd).width || wd.length * 7;
      if (x + ww > mx1) break;
      g.fillText(wd, x, y); x += ww + 5;
    }
    if (line > 3 && T() < 0.12) y += 12;
  }
  g.font = `italic 600 13px ${SERIF}`; g.textAlign = 'center';
  g.fillText(right ? '1' : 'ii', pw / 2, ph - 20);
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
/** Golden letter sprite (soft halo + glyph) for the letters lifting off the pages. */
function paintGlyph(g, w, h, ch) {
  const rg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  rg.addColorStop(0, 'rgba(255,200,90,0.5)'); rg.addColorStop(1, 'rgba(255,160,40,0)');
  g.fillStyle = rg; g.fillRect(0, 0, w, h);
  g.font = `italic 800 46px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 3; g.strokeStyle = 'rgba(200,120,30,0.9)'; g.strokeText(ch, w / 2, h / 2 + 2);
  g.fillStyle = '#fff3c0'; g.fillText(ch, w / 2, h / 2 + 2);
}
const glyphArt = (ch) => art('glyph_' + ch, 72, 72, (g, w, h) => paintGlyph(g, w, h, ch));

// ------------------------------------------------------------------ the room (beat 1-2)
function curtain(g, x0, x1, top, bot) {
  const tieY = 470, mid = x0 + (x1 - x0) * 0.42;
  const path = () => {
    g.beginPath(); g.moveTo(x0, top); g.lineTo(x1, top);
    g.quadraticCurveTo(x1 - (x1 - x0) * 0.12, tieY - 150, mid, tieY);
    g.quadraticCurveTo(x0 + (x1 - x0) * 0.78, bot - 130, x0 + (x1 - x0) * 0.92, bot);
    g.lineTo(x0, bot); g.closePath();
  };
  path();
  const cg = g.createLinearGradient(Math.min(x0, x1), 0, Math.max(x0, x1), 0);
  cg.addColorStop(0, '#2a0f26'); cg.addColorStop(0.5, '#4c1b3e'); cg.addColorStop(1, '#25091f');
  g.fillStyle = cg; g.fill();
  g.save(); path(); g.clip();
  g.strokeStyle = 'rgba(8,2,8,0.55)'; g.lineWidth = 5;
  for (let i = 1; i < 5; i++) {
    const tx = x0 + (x1 - x0) * i / 5, bx = x0 + (x1 - x0) * 0.92 * i / 5;
    g.beginPath(); g.moveTo(tx, top); g.quadraticCurveTo(lerp(tx, mid, 0.6), tieY - 80, lerp(mid, x0, 0.12 * (5 - i)), tieY); g.quadraticCurveTo(lerp(mid, bx, 0.5), bot - 140, bx, bot); g.stroke();
  }
  g.restore();
  g.fillStyle = '#c8963a'; g.beginPath(); g.ellipse(mid, tieY, 30, 9, 0, 0, TAU); g.fill();
  g.strokeStyle = '#6a4a1a'; g.lineWidth = 2; g.stroke();
}
function paintRoom(g, w, h) {
  const R = rng(11);
  let lg = g.createLinearGradient(0, 0, 0, h);
  lg.addColorStop(0, '#08061a'); lg.addColorStop(0.55, '#171029'); lg.addColorStop(1, '#0c0814');
  g.fillStyle = lg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(170,150,255,0.03)';
  for (let x = 20; x < w; x += 72) g.fillRect(x, 0, 26, 700);
  g.fillStyle = '#120b16'; g.fillRect(0, 700, w, 80);
  g.fillStyle = 'rgba(255,200,140,0.06)'; g.fillRect(0, 698, w, 4);
  // ---- window + moonlit town
  const wx0 = 190, wx1 = 610, wy0 = 120, wy1 = 600, wr = (wx1 - wx0) / 2, wcx = (wx0 + wx1) / 2;
  const win = () => { g.beginPath(); g.moveTo(wx0, wy1); g.lineTo(wx0, wy0 + wr); g.arc(wcx, wy0 + wr, wr, Math.PI, 0); g.lineTo(wx1, wy1); g.closePath(); };
  g.save(); win(); g.clip();
  const sk = g.createLinearGradient(0, wy0, 0, wy1); sk.addColorStop(0, '#1d2f70'); sk.addColorStop(0.7, '#14205a'); sk.addColorStop(1, '#2c2a6c');
  g.fillStyle = sk; g.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,240,${(0.3 + R() * 0.6).toFixed(2)})`; g.beginPath(); g.arc(wx0 + R() * (wx1 - wx0), wy0 + R() * 330, 0.8 + R() * 1.6, 0, TAU); g.fill(); }
  const mx = 474, my = 252;
  const mg = g.createRadialGradient(mx, my, 20, mx, my, 230); mg.addColorStop(0, 'rgba(220,230,255,0.55)'); mg.addColorStop(1, 'rgba(120,140,255,0)');
  g.fillStyle = mg; g.fillRect(wx0, wy0, wx1 - wx0, wy1 - wy0);
  g.fillStyle = '#f6f0d8'; g.beginPath(); g.arc(mx, my, 54, 0, TAU); g.fill();
  g.fillStyle = 'rgba(190,180,150,0.35)';
  for (const [dx, dy, r] of [[-16, -10, 12], [14, 12, 9], [8, -22, 6], [-6, 20, 7]]) { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(120,130,200,0.25)';
  for (const [cx, cy, rw] of [[300, 330, 120], [520, 300, 90], [400, 384, 150]]) { g.beginPath(); g.ellipse(cx, cy, rw, 12, 0, 0, TAU); g.fill(); }
  g.fillStyle = '#0b0e2a'; g.beginPath(); g.moveTo(wx0, wy1);
  for (let x = wx0; x < wx1;) { const bw = 40 + R() * 60, bh = 60 + R() * 90; g.lineTo(x, wy1 - bh); g.lineTo(x + bw * 0.5, wy1 - bh - 24 - R() * 22); g.lineTo(x + bw, wy1 - bh); x += bw; }
  g.lineTo(wx1, wy1); g.closePath(); g.fill();
  for (let i = 0; i < 12; i++) { g.fillStyle = R() < 0.6 ? 'rgba(255,200,110,0.85)' : 'rgba(255,230,160,0.6)'; g.fillRect(wx0 + 20 + R() * (wx1 - wx0 - 40), wy1 - 18 - R() * 50, 5, 7); }
  g.restore();
  g.lineJoin = 'round'; g.strokeStyle = '#1c1210'; g.lineWidth = 22; win(); g.stroke();
  g.lineWidth = 12; g.beginPath(); g.moveTo(wcx, wy0); g.lineTo(wcx, wy1); g.moveTo(wx0, 360); g.lineTo(wx1, 360); g.stroke();
  g.strokeStyle = 'rgba(160,180,255,0.2)'; g.lineWidth = 2; win(); g.stroke();
  g.fillStyle = '#2a1a14'; g.fillRect(wx0 - 34, wy1, wx1 - wx0 + 68, 22);
  g.fillStyle = 'rgba(170,190,255,0.25)'; g.fillRect(wx0 - 34, wy1, wx1 - wx0 + 68, 3);
  curtain(g, 96, 236, 70, 740); curtain(g, 704, 564, 70, 740);
  g.fillStyle = '#3a2a1a'; g.fillRect(70, 60, 680, 12);
  for (const x of [70, 750]) { g.beginPath(); g.arc(x, 66, 12, 0, TAU); g.fill(); }
  // ---- old map on the wall (behind the book)
  g.fillStyle = '#1e130c'; g.fillRect(806, 128, 308, 220);
  const mp = g.createLinearGradient(0, 140, 0, 340); mp.addColorStop(0, '#5a4a32'); mp.addColorStop(1, '#3e3222');
  g.fillStyle = mp; g.fillRect(820, 142, 280, 192);
  g.strokeStyle = 'rgba(30,20,10,0.6)'; g.lineWidth = 2;
  for (let c = 0; c < 4; c++) {
    const cx = 860 + R() * 200, cy = 180 + R() * 120; g.beginPath();
    for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, r = 18 + R() * 22; i ? g.lineTo(cx + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r) : g.moveTo(cx + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r); }
    g.closePath(); g.stroke();
  }
  compass(g, 1062, 300, 22, 12, 4, 'rgba(200,170,110,0.6)', 'rgba(120,90,50,0.6)', null);
  // ---- bookshelf (right)
  const bx0 = 1320, bx1 = 1890, by0 = 36, by1 = 790;
  g.fillStyle = '#1c110b'; g.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
  g.fillStyle = '#0d0705'; g.fillRect(bx0 + 22, by0 + 22, bx1 - bx0 - 44, by1 - by0 - 44);
  const BOOKS = ['#5a1e1e', '#2a3a5e', '#3a4a2a', '#5e4220', '#3c2a4e', '#6a3a1a', '#24404c', '#4c1a2c', '#6a5a3a'];
  const shelves = [200, 360, 520, 680];
  let rowTop = by0 + 22;
  for (const sy of shelves) {
    let x = bx0 + 28;
    while (x < bx1 - 60) {
      if (R() < 0.08) { x += 20 + R() * 30; continue; }
      const bw = 16 + R() * 26, bh = (sy - rowTop - 10) * (0.68 + R() * 0.3), col = BOOKS[(R() * BOOKS.length) | 0];
      const lean = R() < 0.07 ? 0.18 : 0;
      g.save(); g.translate(x + bw / 2, sy); g.rotate(lean);
      g.fillStyle = col; g.fillRect(-bw / 2, -bh, bw, bh);
      g.fillStyle = 'rgba(255,210,120,0.22)'; g.fillRect(-bw / 2 + 2, -bh + 10, bw - 4, 2); g.fillRect(-bw / 2 + 2, -18, bw - 4, 2);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(bw / 2 - 4, -bh, 4, bh);
      g.restore();
      x += bw + (lean ? 12 : 1);
    }
    g.fillStyle = '#2c1c12'; g.fillRect(bx0, sy, bx1 - bx0, 16);
    g.fillStyle = 'rgba(255,190,120,0.12)'; g.fillRect(bx0, sy, bx1 - bx0, 2);
    rowTop = sy + 16;
  }
  g.fillStyle = '#2c1c12'; g.fillRect(bx0, by0, 22, by1 - by0); g.fillRect(bx1 - 22, by0, 22, by1 - by0); g.fillRect(bx0 - 10, by0 - 10, bx1 - bx0 + 20, 26);
  // shelf + left wall fall into shadow toward the top
  const shade = g.createLinearGradient(0, 0, 0, 760); shade.addColorStop(0, 'rgba(4,2,10,0.6)'); shade.addColorStop(1, 'rgba(4,2,10,0)');
  g.fillStyle = shade; g.fillRect(0, 0, w, 760);
  // ---- desk
  const dg = g.createLinearGradient(0, 776, 0, h); dg.addColorStop(0, '#4c2e1a'); dg.addColorStop(0.25, '#3a2212'); dg.addColorStop(1, '#170c06');
  g.fillStyle = dg; g.fillRect(0, 776, w, h - 776);
  g.fillStyle = 'rgba(255,190,120,0.14)'; g.fillRect(0, 776, w, 3);
  g.strokeStyle = 'rgba(20,8,2,0.35)'; g.lineWidth = 2;
  for (let i = 0; i < 26; i++) { const y = 792 + i * 11 + R() * 6; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 160) g.lineTo(x, y + Math.sin(x * 0.004 + i) * 4); g.stroke(); }
  // book stack (left)
  const STACK = [['#5a2a1a', 250], ['#2a3a5a', 228], ['#4a3a20', 240], ['#3a2244', 206]];
  let stackY = 812;
  STACK.forEach(([col, bw], i) => {
    const bh = 30 + (i % 2) * 6, x = 400 + (i % 2 ? 14 : -10) - bw / 2;
    g.fillStyle = col; g.fillRect(x, stackY - bh, bw, bh);
    g.fillStyle = '#e8d6b0'; g.fillRect(x + 8, stackY - bh + 5, bw - 16, bh - 10);
    g.fillStyle = 'rgba(120,90,50,0.5)'; for (let k = 0; k < 4; k++) g.fillRect(x + 8, stackY - bh + 8 + k * ((bh - 14) / 4), bw - 16, 1);
    g.fillStyle = 'rgba(255,210,130,0.25)'; g.fillRect(x, stackY - bh, bw, 2);
    stackY -= bh;
  });
  // rolled scroll + inkwell + quill
  g.fillStyle = '#d8c49a'; g.beginPath(); g.ellipse(660, 846, 80, 12, -0.05, 0, TAU); g.fill();
  g.fillStyle = '#a88a5a'; g.beginPath(); g.ellipse(582, 850, 8, 13, 0, 0, TAU); g.fill();
  g.fillStyle = '#10141e'; roundRect(g, 1262, 772, 54, 46, 10); g.fill();
  g.fillStyle = 'rgba(160,190,255,0.3)'; g.fillRect(1272, 780, 6, 26);
  g.strokeStyle = '#efe6d2'; g.lineWidth = 4; g.beginPath(); g.moveTo(1288, 780); g.quadraticCurveTo(1316, 700, 1366, 650); g.stroke();
  g.fillStyle = 'rgba(240,232,214,0.9)'; g.beginPath(); g.moveTo(1366, 650); g.quadraticCurveTo(1328, 678, 1312, 734); g.quadraticCurveTo(1352, 700, 1366, 650); g.fill();
  // candle (the flame is drawn live)
  g.fillStyle = '#7a5a26'; g.beginPath(); g.ellipse(CANDLE.x, 806, 62, 15, 0, 0, TAU); g.fill();
  g.fillStyle = '#c8963a'; g.beginPath(); g.ellipse(CANDLE.x, 800, 56, 12, 0, 0, TAU); g.fill();
  const cg = g.createLinearGradient(CANDLE.x - 20, 0, CANDLE.x + 20, 0); cg.addColorStop(0, '#f6ecd0'); cg.addColorStop(1, '#b8a888');
  g.fillStyle = cg; g.fillRect(CANDLE.x - 19, 654, 38, 146);
  g.beginPath(); g.ellipse(CANDLE.x, 654, 19, 6, 0, 0, TAU); g.fillStyle = '#fff6e0'; g.fill();
  g.fillStyle = '#efe2c0';
  for (const [dx, len] of [[-12, 30], [9, 46], [15, 18]]) { roundRect(g, CANDLE.x + dx - 3, 652, 7, len, 3); g.fill(); }
  g.strokeStyle = '#1a1010'; g.lineWidth = 3; g.beginPath(); g.moveTo(CANDLE.x, 654); g.lineTo(CANDLE.x + 1, CANDLE.y); g.stroke();
  // reading stand under the book
  g.fillStyle = '#2a170c'; g.fillRect(700, 774, 520, 22);
  g.fillStyle = 'rgba(255,190,120,0.18)'; g.fillRect(700, 774, 520, 3);
  g.fillStyle = '#1e1008'; g.fillRect(730, 796, 30, 18); g.fillRect(1160, 796, 30, 18);
  // corners into shadow
  const vg = g.createRadialGradient(w / 2, h * 0.55, h * 0.35, w / 2, h * 0.55, h * 1.05);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.65)');
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
}

// ------------------------------------------------------------------ ARCADUS (beat 4)
function bookIsle(g, x, y, s, R, tint) {
  const cols = tint ? ['#3a2e6a', '#33285e', '#41336e', '#2e2558'] : ['#7a2a2a', '#2a4a7a', '#3a6a3a', '#6a4a8a'];
  g.fillStyle = tint ? '#251d48' : '#3a2a20';
  g.beginPath(); g.moveTo(x - 92 * s, y); g.lineTo(x + 96 * s, y); g.lineTo(x + 30 * s, y + 70 * s); g.lineTo(x + 6 * s, y + 120 * s); g.lineTo(x - 20 * s, y + 66 * s); g.closePath(); g.fill();
  let yy = y;
  for (let i = 0; i < 4; i++) {
    const bw = (190 - i * 26 + R() * 30) * s, bh = (26 + R() * 12) * s, bx = x - bw / 2 + (R() - 0.5) * 20 * s;
    g.fillStyle = cols[i % cols.length]; g.fillRect(bx, yy - bh, bw, bh);
    g.fillStyle = tint ? 'rgba(200,180,255,0.18)' : '#e8d6b0'; g.fillRect(bx + 4 * s, yy - bh + 4 * s, bw - 8 * s, bh - 8 * s);
    g.fillStyle = tint ? 'rgba(255,200,150,0.28)' : 'rgba(255,220,150,0.4)'; g.fillRect(bx, yy - bh, bw, Math.max(1, 2 * s));
    yy -= bh;
  }
  g.fillStyle = tint ? '#2a2252' : '#2f5a2a';
  g.beginPath(); g.arc(x - 20 * s, yy - 22 * s, 22 * s, 0, TAU); g.arc(x - 2 * s, yy - 34 * s, 18 * s, 0, TAU); g.fill();
  g.fillStyle = tint ? '#2c2456' : '#5a4a3a'; g.fillRect(x + 24 * s, yy - 50 * s, 18 * s, 50 * s);
  g.beginPath(); g.moveTo(x + 20 * s, yy - 50 * s); g.lineTo(x + 33 * s, yy - 72 * s); g.lineTo(x + 46 * s, yy - 50 * s); g.closePath(); g.fill();
  if (tint) { g.fillStyle = 'rgba(255,214,140,0.7)'; g.fillRect(x + 30 * s, yy - 40 * s, Math.max(1.5, 4 * s), Math.max(2, 6 * s)); }
}
function pagoda(g, x, base, s, col) {
  g.fillStyle = col;
  let y = base;
  for (let i = 0; i < 3; i++) {
    const bw = (52 - i * 12) * s, bh = 16 * s, rw = (74 - i * 16) * s, rh = 12 * s;
    g.fillRect(x - bw / 2, y - bh, bw, bh); y -= bh;
    g.beginPath(); g.moveTo(x - rw / 2, y + 2 * s); g.quadraticCurveTo(x - rw * 0.32, y - 2 * s, x - rw * 0.22, y - rh); g.lineTo(x + rw * 0.22, y - rh);
    g.quadraticCurveTo(x + rw * 0.32, y - 2 * s, x + rw / 2, y + 2 * s); g.closePath(); g.fill(); y -= rh;
  }
  g.fillRect(x - 1.5 * s, y - 16 * s, 3 * s, 16 * s);
}
function ship(g, x, base, s, col, sail) {
  g.fillStyle = col;
  g.beginPath(); g.moveTo(x - 70 * s, base - 22 * s); g.lineTo(x + 78 * s, base - 26 * s); g.lineTo(x + 56 * s, base); g.lineTo(x - 52 * s, base); g.closePath(); g.fill();
  g.fillRect(x - 70 * s, base - 34 * s, 22 * s, 14 * s);
  g.strokeStyle = col; g.lineWidth = 3 * s;
  for (const [mx, mh] of [[-34, 92], [8, 116], [48, 84]]) {
    g.beginPath(); g.moveTo(x + mx * s, base - 22 * s); g.lineTo(x + mx * s, base - mh * s); g.stroke();
    g.fillStyle = sail;
    for (let k = 0; k < 2; k++) {
      const top = base - mh * s + 8 * s + k * 34 * s, sw = (34 - k * 4) * s;
      g.beginPath(); g.moveTo(x + mx * s - sw / 2, top); g.lineTo(x + mx * s + sw / 2, top); g.quadraticCurveTo(x + mx * s + sw / 2 + 6 * s, top + 14 * s, x + mx * s + sw / 2, top + 26 * s);
      g.lineTo(x + mx * s - sw / 2, top + 26 * s); g.quadraticCurveTo(x + mx * s - sw / 2 + 6 * s, top + 14 * s, x + mx * s - sw / 2, top); g.fill();
    }
    g.fillStyle = col;
  }
  g.beginPath(); g.moveTo(x + 8 * s, base - 116 * s); g.lineTo(x + 30 * s, base - 110 * s); g.lineTo(x + 8 * s, base - 104 * s); g.closePath(); g.fill();
}
/** Giant open pop-up book on the horizon: realms stand on its pages (forest, Three Kingdoms, pirate sea, frost peaks). */
function horizonBook(g, w, h, R) {
  const gx = w / 2, gy = h - 64, peak = h - 168;
  const yTop = (x) => { const d = Math.abs(x - gx) / 1150; return d < 0.36 ? gy - (gy - peak) * Math.sin((d / 0.36) * Math.PI / 2) : peak + (d - 0.36) * 120; };
  const surf = () => { g.beginPath(); g.moveTo(-10, h + 10); for (let x = -10; x <= w + 10; x += 16) g.lineTo(x, yTop(x)); g.lineTo(w + 10, h + 10); g.closePath(); };
  // realm silhouettes stand behind the page edge (drawn first, the page surface covers their feet)
  const SIL = '#1b1a44';
  g.fillStyle = SIL;
  for (let i = 0; i < 7; i++) { const x = 70 + i * 40 + R() * 16, b = yTop(x) + 8, th = 34 + R() * 26; g.fillRect(x - 3, b - th * 0.5, 6, th * 0.5); g.beginPath(); g.arc(x, b - th * 0.6, 12 + R() * 8, 0, TAU); g.arc(x + 8, b - th * 0.75, 10 + R() * 6, 0, TAU); g.fill(); }
  g.beginPath(); g.moveTo(370, yTop(370) + 10);
  for (let x = 370; x <= 800; x += 30) g.lineTo(x + 15, yTop(x + 15) - 44 - R() * 50);
  g.lineTo(810, yTop(810) + 10); g.closePath(); g.fill();
  const wb = yTop(470) + 6; g.fillRect(420, wb - 40, 110, 40);
  for (let x = 420; x < 530; x += 16) g.fillRect(x, wb - 50, 9, 10);
  pagoda(g, 650, yTop(650) + 6, 1.15, SIL);
  for (const fx of [440, 512]) { g.fillRect(fx, wb - 76, 3, 36); g.beginPath(); g.moveTo(fx + 3, wb - 76); g.lineTo(fx + 24, wb - 70); g.lineTo(fx + 3, wb - 63); g.closePath(); g.fill(); }
  g.fillStyle = '#1a2450';
  g.beginPath(); g.moveTo(1120, yTop(1120) + 10);
  for (let x = 1120; x <= 1500; x += 20) g.lineTo(x, yTop(x) - 14 - Math.sin(x * 0.09) * 7);
  g.lineTo(1500, yTop(1500) + 10); g.closePath(); g.fill();
  ship(g, 1316, yTop(1316) - 10, 0.95, SIL, '#2a2c5e');
  for (const [x, ph, pw] of [[1600, 108, 90], [1700, 140, 110], [1810, 96, 90], [1880, 120, 80]]) {
    const b = yTop(x) + 8;
    g.fillStyle = '#2a3a7a'; g.beginPath(); g.moveTo(x - pw / 2, b); g.lineTo(x, b - ph); g.lineTo(x + pw / 2, b); g.closePath(); g.fill();
    g.fillStyle = 'rgba(232,244,255,0.92)'; g.beginPath(); g.moveTo(x - pw * 0.17, b - ph * 0.66); g.lineTo(x, b - ph); g.lineTo(x + pw * 0.17, b - ph * 0.66);
    g.lineTo(x + pw * 0.06, b - ph * 0.72); g.lineTo(x - pw * 0.04, b - ph * 0.62); g.closePath(); g.fill();
  }
  // navy cover rim + page surface
  g.fillStyle = '#121a4a'; g.beginPath(); g.moveTo(-10, h + 10); for (let x = -10; x <= w + 10; x += 16) g.lineTo(x, yTop(x) + 12); g.lineTo(w + 10, h + 10); g.closePath(); g.fill();
  surf();
  const pg = g.createLinearGradient(0, peak, 0, h); pg.addColorStop(0, '#fff0c8'); pg.addColorStop(0.45, '#e8c48a'); pg.addColorStop(1, '#a87444');
  g.fillStyle = pg; g.fill();
  g.save(); surf(); g.clip();
  const gg = g.createLinearGradient(gx - 140, 0, gx + 140, 0);
  gg.addColorStop(0, 'rgba(90,40,30,0)'); gg.addColorStop(0.5, 'rgba(90,40,30,0.5)'); gg.addColorStop(1, 'rgba(90,40,30,0)');
  g.fillStyle = gg; g.fillRect(gx - 140, peak - 10, 280, h - peak + 20);
  g.strokeStyle = 'rgba(110,70,30,0.16)'; g.lineWidth = 2;
  for (let row = 1; row < 7; row++) for (const side of [-1, 1]) {
    g.beginPath();
    for (let k = 0; k <= 40; k++) { const x = gx + side * (60 + k * 24), y = yTop(x) + row * 22; k ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  g.restore();
  g.strokeStyle = 'rgba(255,240,200,0.7)'; g.lineWidth = 2; g.beginPath();
  for (let x = -10; x <= w + 10; x += 16) (x === -10 ? g.moveTo(x, yTop(x)) : g.lineTo(x, yTop(x))); g.stroke();
}
function paintSky(g, w, h) {
  const R = rng(99);
  const sg = g.createLinearGradient(0, 0, 0, h);
  sg.addColorStop(0, '#040720'); sg.addColorStop(0.42, '#141446'); sg.addColorStop(0.7, '#33215e'); sg.addColorStop(0.86, '#8a4a74'); sg.addColorStop(1, '#e8a46a');
  g.fillStyle = sg; g.fillRect(0, 0, w, h);
  for (const [x, y, r, c] of [[420, 260, 430, 'rgba(120,80,220,0.22)'], [1500, 210, 480, 'rgba(60,140,220,0.18)'], [980, 520, 520, 'rgba(255,140,190,0.1)'], [240, 660, 360, 'rgba(80,200,200,0.1)'], [1700, 640, 380, 'rgba(255,180,90,0.1)']]) {
    const ng = g.createRadialGradient(x, y, 0, x, y, r); ng.addColorStop(0, c); ng.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ng; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 950; i++) {
    let x, y;
    if (i < 480) { const u = R(); x = u * w; y = 110 + u * 360 + (R() - 0.5) * 170 * (0.4 + R()); } else { x = R() * w; y = R() * h * 0.86; }
    const a = 0.25 + R() * 0.65, r = R() < 0.92 ? 0.7 + R() * 1.1 : 1.6 + R() * 1.2;
    g.fillStyle = `rgba(255,${(232 + R() * 23) | 0},${(200 + R() * 55) | 0},${a.toFixed(2)})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  for (const [x, y, s] of [[170, 610, 0.55], [470, 720, 0.38], [1460, 700, 0.42], [1790, 600, 0.6], [1200, 655, 0.3], [760, 668, 0.3]]) bookIsle(g, x, y, s, R, true);
  const hz = g.createLinearGradient(0, h * 0.7, 0, h); hz.addColorStop(0, 'rgba(255,190,140,0)'); hz.addColorStop(1, 'rgba(255,200,150,0.35)');
  g.fillStyle = hz; g.fillRect(0, h * 0.7, w, h * 0.3);
  horizonBook(g, w, h, R);
}
const REALMS = {
  kingdoms: { c: '#8c1c1c', c2: '#4e0c10', glow: '#ff7a5a' },   // legends of the Three Kingdoms (jade disc)
  pirates: { c: '#0f5566', c2: '#072a36', glow: '#5ad8ff' },    // pirate sagas (ship's wheel)
  frost: { c: '#5d9ed4', c2: '#2a5690', glow: '#c8ecff' },      // frost tales (snowflake)
  forest: { c: '#2f6d36', c2: '#143a1a', glow: '#9dff8a' },     // forest fables (leaf)
};
/** Closed realm book seen from the front (cover + page block peeking out top-right). */
function paintRealm(g, w, h, id) {
  const T = REALMS[id], cw = w - 14, top = 10;
  g.fillStyle = '#e9d9b4'; g.beginPath(); g.moveTo(10, top); g.lineTo(w - 4, 2); g.lineTo(w - 4, h - 14); g.lineTo(cw, h); g.lineTo(cw, top); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(120,90,50,0.45)'; g.lineWidth = 1;
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(cw + 2, top + 2 + i * 2); g.lineTo(w - 4, 2 + i * 2); g.stroke(); }
  const cg = g.createLinearGradient(0, top, cw, h); cg.addColorStop(0, T.c); cg.addColorStop(1, T.c2);
  roundRect(g, 0, top, cw, h - top, 8); g.fillStyle = cg; g.fill();
  const sg = g.createLinearGradient(0, 0, 22, 0); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sg; g.fillRect(0, top, 22, h - top);
  const gold = goldGrad(g, 0, 0, w, h);
  g.strokeStyle = gold; g.lineWidth = 4; g.strokeRect(22, top + 12, cw - 34, h - top - 24);
  const cx = 22 + (cw - 34) / 2, cy = top + (h - top) / 2;
  g.lineCap = 'round';
  if (id === 'kingdoms') {
    g.beginPath(); g.arc(cx, cy, 34, 0, TAU); g.moveTo(cx + 11, cy); g.arc(cx, cy, 11, 0, TAU, true); g.fillStyle = '#46c08c'; g.fill('evenodd');
    g.beginPath(); g.arc(cx, cy, 34, 0, TAU); g.lineWidth = 4; g.strokeStyle = gold; g.stroke();
    g.beginPath(); g.arc(cx, cy, 22, 0, TAU); g.lineWidth = 1.5; g.strokeStyle = 'rgba(20,80,50,0.6)'; g.stroke();
    g.strokeStyle = '#e8b040'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy + 34); g.lineTo(cx, cy + 62); g.stroke();
    g.fillStyle = '#d23a2a'; g.fillRect(cx - 5, cy + 60, 10, 18);
  } else if (id === 'pirates') {
    g.strokeStyle = gold; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, 26, 0, TAU); g.stroke();
    g.lineWidth = 4;
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.beginPath(); g.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8); g.lineTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40); g.stroke(); g.beginPath(); g.arc(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42, 4.5, 0, TAU); g.fillStyle = gold; g.fill(); }
    g.beginPath(); g.arc(cx, cy, 8, 0, TAU); g.fillStyle = gold; g.fill();
  } else if (id === 'frost') {
    g.strokeStyle = '#f4fbff'; g.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6, ex = cx + Math.cos(a) * 38, ey = cy + Math.sin(a) * 38;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
      for (const k of [0.45, 0.72]) {
        const bx = cx + Math.cos(a) * 38 * k, by = cy + Math.sin(a) * 38 * k;
        for (const sgn of [-1, 1]) { const b = a + sgn * 0.7; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(b) * 11, by + Math.sin(b) * 11); g.stroke(); }
      }
    }
  } else {
    g.beginPath(); g.moveTo(cx, cy - 42); g.quadraticCurveTo(cx + 36, cy - 6, cx, cy + 40); g.quadraticCurveTo(cx - 36, cy - 6, cx, cy - 42); g.fillStyle = gold; g.fill();
    g.strokeStyle = T.c2; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx, cy - 36); g.lineTo(cx, cy + 46); g.stroke();
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(cx, cy - 18 + i * 16); g.lineTo(cx + 13, cy - 26 + i * 16); g.moveTo(cx, cy - 18 + i * 16); g.lineTo(cx - 13, cy - 26 + i * 16); g.stroke(); }
  }
  g.lineCap = 'butt';
}
const REALM_SPOTS = [   // [realm, x, y, h, rot, phase] — the four corners around the logo / captions
  ['kingdoms', 250, 255, 210, -0.14, 0], ['pirates', 1672, 245, 200, 0.12, 1.7], ['frost', 205, 585, 160, 0.1, 3.1], ['forest', 1718, 575, 160, -0.1, 4.4],
];

// ------------------------------------------------------------------ live drawing helpers
/**
 * A face hinged at the spine x = sx, rotating ang (0 = lying flat to the RIGHT, PI = flat to the LEFT). front: spine on
 * its left edge (seen while it is on the right), back: spine on its right edge. Taller while it swings toward the camera.
 */
function face(ctx, front, back, sx, cy, ang, w, h, edge = '#e8d6ac', shade = 0.55) {
  const c = Math.cos(ang), k = Math.abs(c), sy = 1 + 0.07 * Math.sin(ang);
  if (k < 0.03) { ctx.fillStyle = edge; ctx.fillRect(sx - 2.5, cy - h * sy / 2, 5, h * sy); return; }
  ctx.save(); ctx.translate(sx, cy); ctx.scale(k, sy);
  const x = c >= 0 ? 0 : -w, img = c >= 0 ? front : back;
  if (img) ctx.drawImage(img, x, -h / 2, w, h);
  const d = 1 - k;
  if (shade > 0 && d > 0.02) { ctx.fillStyle = `rgba(16,8,28,${(shade * d * d).toFixed(3)})`; ctx.fillRect(x, -h / 2, w, h); }
  ctx.restore();
}
/** Spiral light arms as filled ribbons (thin at the centre, wide outside). */
function spiralArms(ctx, cx, cy, R, rot, n, alpha, cols, widthK = 1) {
  if (alpha <= 0) return;
  const op = ctx.globalCompositeOperation, a0 = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  const N = 34;
  for (let pass = 0; pass < 2; pass++) {
    for (let a = 0; a < n; a++) {
      const base = rot + a * TAU / n;
      ctx.beginPath();
      for (let side = 0; side < 2; side++) {
        for (let j = 0; j <= N; j++) {
          const i = side ? N - j : j, u = i / N, r = R * Math.pow(u, 1.45), ang = base + (1 - u) * 4.6;
          const wdt = (pass ? 0.028 : 0.1) * r * widthK * (side ? -1 : 1) + (side ? -1 : 1) * 1.5;
          const x = cx + Math.cos(ang) * (r + wdt), y = cy + Math.sin(ang) * (r + wdt) * 0.9;
          if (j === 0 && side === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
      }
      ctx.closePath();
      ctx.globalAlpha = a0 * alpha * (pass ? 0.55 : 0.13);
      ctx.fillStyle = cols[a % cols.length]; ctx.fill();
    }
  }
  ctx.globalAlpha = a0; ctx.globalCompositeOperation = op;
}

export default class IntroScene {
  constructor(game) {
    this.game = game; this.t = 0; this.leaving = false; this.params = {};
    this.pw = new Particles(); this.ps = new Particles();   // world space (room / book) | screen space (vortex, ARCADUS)
    this.ptr = new Pointer(); this.skipRect = null; this.glyphs = [];
    const R = this.R = rng(1234);
    this.vpages = Array.from({ length: 34 }, () => ({ r: 80 + R() * 1150, a: R() * TAU, spin: (R() - 0.5) * 6, rot: R() * TAU, s: 0.7 + R() * 0.6 }));
    this.vletters = Array.from({ length: 22 }, () => ({ r: 120 + R() * 1100, a: R() * TAU, ch: LETTERS[(R() * 26) | 0], s: 0.6 + R() * 0.7 }));
    this.vlines = Array.from({ length: 64 }, () => ({ a: R() * TAU, d: R() * 1300, v: 500 + R() * 900, gold: R() < 0.4 }));
    this.stars = Array.from({ length: 46 }, () => ({ x: R() * W, y: R() * H * 0.62, r: 5 + R() * 8, ph: R() * TAU, sp: 1.5 + R() * 3 }));
    this.birds = Array.from({ length: 6 }, (_, i) => ({ x: R() * W, y: 120 + R() * 420, v: 40 + R() * 50, w: 70 + R() * 40, ph: R() * TAU, col: ['#8c1c1c', '#0f5566', '#5d4a9a', '#2f6d36', '#a8701c', '#24327e'][i] }));
    // timed sounds / bursts
    this.events = [];
    const ev = (at, fn) => this.events.push([at, fn]);
    const A = game.audio;
    ev(1.2, () => A.sfx('holy', { vol: 0.25, pitch: 0.8 }));
    ev(2.2, () => A.sfx('pray', { vol: 0.45 }));
    ev(T_OPEN, () => { A.sfx('blessing', { vol: 0.75 }); A.duck(0.6, 1); });
    ev(T_OPEN + 0.5, () => { const b = this.book(this.t); this.pw.burst('holy', b.sx, b.cy, 34, { r: 170 }); this.pw.burst('magic', b.sx, b.cy, 18, { r: 120 }); });
    ev(T_OPEN + 0.55, () => A.sfx('dash', { vol: 0.35, pitch: 0.7 }));
    for (let i = 0; i < PAGES; i++) ev(this.pageStart(i), () => A.sfx('ui_card', { vol: 0.55, pitch: 0.85 + i * 0.05 }));
    ev(4.6, () => A.sfx('holy', { vol: 0.5 }));
    ev(T_SWIRL, () => A.sfx('portal', { vol: 0.45 }));
    ev(T_VORTEX, () => { A.sfx('portal', { vol: 0.85, pitch: 0.8 }); A.music(null); });
    for (let at = T_VORTEX + 0.7; at < T_FLASH - 0.2; at += 0.42) ev(at, () => A.sfx('dash', { vol: 0.4, pitch: 0.7 + Math.random() * 0.4 }));
    ev(7.7, () => A.sfx('thunder', { vol: 0.45 }));
    ev(T_FLASH - 0.12, () => { A.sfx('level_up', { vol: 0.8 }); A.sfx('holy', { vol: 0.8 }); this.ps.burst('holy', W / 2, H / 2, 70, { r: 320, speed: 2 }); });
    ev(T_WORLD, () => A.music('title'));
    ev(T_LOGO + 0.15, () => { A.sfx('blessing', { vol: 0.6 }); this.ps.burst('holy', W / 2, LOGO_Y, 46, { r: 400 }); });
    this.events.sort((a, b) => a[0] - b[0]);
    this.evI = 0;
  }
  enter(params = {}) {
    this.params = params || {};
    this.lines = INTRO_LINES.map((l) => Object.assign({}, l, { str: say(l.text) }));
    this.game.run = null;
    this.game.audio.music('calm');
    // paint every procedural picture now (fonts are loaded by boot) so the cutscene never hitches mid-way
    if (!assets.has('bg/intro_room')) art('room', W, H, paintRoom);
    art('cover', CW, CH, paintCover); art('endpaper', CW, CH, paintEndpaper); art('emblemGlow', 300, 300, paintEmblemGlow);
    for (const side of ['R', 'L']) for (const ink of [false, true]) art((ink ? 'ink' : 'page') + side, PW * 2, PH * 2, (g, w, h) => paintPage(g, w, h, side, ink));
    art('smallPage', 64, 84, paintSmallPage);
    if (!assets.has('bg/intro_world')) art('sky', W, H, paintSky);
    for (const id in REALMS) art('realm_' + id, 170, 224, (g, w, h) => paintRealm(g, w, h, id));
    for (const ch of LETTERS) glyphArt(ch);
  }
  pageStart(i) { return T_FLIP0 + i * 0.19 + (i % 2) * 0.03; }
  /** Book pose at time t (world coords). */
  book(t) {
    let lift = t < 1.9 ? 0 : 46 * easeInOutQuad((t - 1.9) / 1.3);
    if (t > 3.2) lift += Math.sin((t - 3.2) * 2.2) * 5;
    const ko = clamp((t - T_OPEN) / 0.95, 0, 1);
    const sx = lerp(780, 960, easeInOutQuad(clamp((t - T_OPEN) / 1.2, 0, 1)));
    const tremble = t > 2.0 && t < 3.4 ? Math.sin(t * 47) * 2.2 * Math.sin(Math.PI * (t - 2.0) / 1.4) : 0;
    const cy = BASE_Y - CH / 2 - lift;
    const pages = [];
    for (let i = 0; i < PAGES; i++) pages.push(Math.PI * easeInOutQuad(clamp((t - this.pageStart(i)) / (0.5 - i * 0.012), 0, 1)));
    return { sx: sx + tremble, cy, lift, ko, cover: Math.PI * easeInOutQuad(ko), pages };
  }
  swirl(b) { return { x: b.sx + PW * 0.5, y: b.cy - 8 }; }
  camera(t, b) {
    let s, fx, fy;
    const y0 = 540 + (BASE_Y - CH / 2 - 540) * 0.3;
    if (t < T_OPEN) { const k = easeInOutQuad(t / T_OPEN); s = 1 + 0.06 * k; fx = 960; fy = lerp(540, y0, k); }
    else if (t < T_VORTEX) { const k = easeInOutQuad((t - T_OPEN) / (T_VORTEX - T_OPEN)); s = 1.06 + 0.2 * k; fx = 960; fy = lerp(y0, b.cy, k); }
    else {
      const k = clamp((t - T_VORTEX) / (T_DIVE - T_VORTEX), 0, 1), e = easeInCubic(k), m = easeOutCubic(k), sw = this.swirl(b);
      s = 1.26 * Math.pow(11 / 1.26, e); fx = lerp(960, sw.x, m); fy = lerp(b.cy, sw.y, m);
    }
    const hw = W / 2 / s, hh = H / 2 / s;
    return { s, fx: clamp(fx, hw, W - hw), fy: clamp(fy, hh, H - hh) };
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    this.t += dt;
    const t = this.t;
    while (this.evI < this.events.length && this.events[this.evI][0] <= t) { try { this.events[this.evI][1](); } catch (e) { /* cosmetic */ } this.evI++; }
    this.pw.update(dt); this.ps.update(dt);
    const b = this.book(t);
    // world particles: dust motes in beat 1, sparkles off the open pages, candle smoke
    if (t < T_DIVE) {
      if (Math.random() < dt * 5) this.pw.emit('mote', 960 + (Math.random() - 0.5) * 760, 560 + (Math.random() - 0.5) * 420);
      if (b.ko > 0.4 && Math.random() < dt * 12) this.pw.emit('holy', b.sx + (Math.random() - 0.5) * PW * 1.8, b.cy + (Math.random() - 0.5) * PH * 0.8, { n: 2 });
      const out = t - (T_OPEN + 0.6);
      if (out > 0 && out < 1.6 && Math.random() < dt * 14) this.pw.emit('smoke', CANDLE.x + 2, CANDLE.y - 4, { n: 1, size: 0.35, speed: 0.25 });
    }
    this.updateGlyphs(dt, t, b);
    if (t >= T_VORTEX) this.updateVortex(dt, t);
    if (t >= T_VORTEX && t < T_FLASH) this.ps.burst('spark', W / 2, H / 2, 2, { speed: 2.4, size: 1.6 });
    if (t >= T_WORLD) {
      if (Math.random() < dt * 9) this.ps.emit('mote', Math.random() * W, 560 + Math.random() * 480, { n: 1 });
      for (const bd of this.birds) { bd.x += bd.v * dt; if (bd.x > W + 120) { bd.x = -120; bd.y = 120 + Math.random() * 420; } }
    }
    // skip
    const m = input.menuAny(), p = this.ptr.update();
    const keys = input.pressedKey('Escape') || input.pressedKey('Enter') || input.pressedKey('Space') || input.pressedKey('NumpadEnter');
    if (!this.leaving && t > 0.35 && (m.confirm || m.back || m.start || p.click || keys)) this.finish(true);
    if (!this.leaving && t >= T_END) this.finish(false);
  }
  updateGlyphs(dt, t, b) {
    // spawn golden letters off the open pages, then (whirlpool) pull them into the swirl point
    if (t > T_OPEN + 0.9 && t < T_DIVE && this.glyphs.length < 90 && Math.random() < dt * (t < T_SWIRL ? 20 : 30)) {
      const R = Math.random;
      this.glyphs.push({ x: b.sx + (R() - 0.5) * 2 * (PW - 40), y: b.cy + (R() - 0.5) * (PH - 80), vx: (R() - 0.5) * 40, vy: -20 - R() * 40, age: 0,
        life: 2.2 + R() * 1.4, ch: LETTERS[(R() * 26) | 0], s: 26 + R() * 22, rot: (R() - 0.5) * 0.6, vr: (R() - 0.5) * 1.4, ph: R() * TAU });
    }
    const sw = this.swirl(b);
    for (let i = this.glyphs.length - 1; i >= 0; i--) {
      const q = this.glyphs[i];
      q.age += dt; q.rot += q.vr * dt;
      if (t < T_SWIRL) {
        q.vy -= 34 * dt; q.x += (q.vx + Math.sin(t * 2 + q.ph) * 24) * dt; q.y += q.vy * dt;
      } else {
        const dx = sw.x - q.x, dy = sw.y - q.y, d = Math.hypot(dx, dy) || 1;
        q.vx += (dx / d * 900 - dy / d * 520) * dt; q.vy += (dy / d * 900 + dx / d * 520) * dt;
        const k = Math.exp(-2.2 * dt); q.vx *= k; q.vy *= k;
        q.x += q.vx * dt; q.y += q.vy * dt;
        if (d < 14) q.life = 0;
        q.s *= Math.exp(-0.5 * dt);
      }
      if (q.age >= q.life) this.glyphs.splice(i, 1);
    }
  }
  updateVortex(dt, t) {
    const R = this.R, sp = 1 + clamp((t - T_VORTEX) / 3, 0, 1) * 1.6;
    for (const p of this.vpages) {
      p.r -= (140 + p.r * 0.9) * dt * sp; p.a += (0.9 + 260 / (p.r + 80)) * dt * sp; p.rot += p.spin * dt;
      if (p.r < 40) { p.r = 1150 + R() * 300; p.a = R() * TAU; }
    }
    for (const l of this.vletters) {
      l.r -= (120 + l.r * 1.1) * dt * sp; l.a += (1.1 + 300 / (l.r + 80)) * dt * sp;
      if (l.r < 30) { l.r = 1000 + R() * 300; l.a = R() * TAU; l.ch = LETTERS[(R() * 26) | 0]; }
    }
    for (const l of this.vlines) { l.d += l.v * dt * sp * (0.4 + l.d / 700); if (l.d > 1400) { l.d = 30 + R() * 140; l.a = R() * TAU; } }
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
    // screen shake: the book trembles, the vortex rumbles harder and harder
    let amp = 0;
    if (t > T_OPEN && t < T_OPEN + 0.6) amp = 3 * (1 - (t - T_OPEN) / 0.6);
    if (t > T_SWIRL && t < T_FLASH) amp = Math.max(amp, 2 + 13 * clamp((t - T_SWIRL) / (T_FLASH - T_SWIRL), 0, 1));
    const shx = amp * Math.sin(t * 61) * Math.cos(t * 23), shy = amp * Math.cos(t * 53) * Math.sin(t * 29 + 1);
    ctx.save(); ctx.translate(shx, shy);
    if (t < T_DIVE) this.renderRoom(ctx, t);
    // the whirlpool on the page tears open: the vortex shows through a growing hole centred on it
    const rv = clamp((t - T_REVEAL) / (T_DIVE - T_REVEAL), 0, 1);
    if (rv > 0 && t < T_WORLD) {
      const b = this.book(t), cam = this.camera(t, b), sw = this.swirl(b);
      const vx = lerp(W / 2 + (sw.x - cam.fx) * cam.s, W / 2, rv), vy = lerp(H / 2 + (sw.y - cam.fy) * cam.s, H / 2, rv);
      if (rv < 1) {
        const r = 30 + 1180 * easeInCubic(rv);
        ctx.save(); ctx.beginPath(); ctx.arc(vx, vy, r, 0, TAU); ctx.clip();
        this.renderVortex(ctx, t, 1, vx, vy);
        ctx.restore();
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath(); ctx.arc(vx, vy, r, 0, TAU); ctx.lineWidth = 26; ctx.strokeStyle = 'rgba(255,214,130,0.35)'; ctx.stroke();
        ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255,246,220,0.85)'; ctx.stroke();
        ctx.restore();
      } else this.renderVortex(ctx, t, 1, vx, vy);
    }
    if (t >= T_WORLD) this.renderWorld(ctx, t);
    ctx.restore();
    this.ps.render(ctx);
    // white flash
    let fa = 0;
    if (t > T_FLASH - 0.18 && t < T_FLASH) fa = (t - (T_FLASH - 0.18)) / 0.18;
    else if (t >= T_FLASH) fa = t < T_WORLD + 0.05 ? 1 : Math.max(0, 1 - (t - T_WORLD - 0.05) / 0.9);
    if (fa > 0) { ctx.fillStyle = `rgba(255,250,236,${Math.min(1, fa).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    // cinematic bars (beats 1-3), retracting for ARCADUS
    letterbox(ctx, 1 - easeOutCubic(clamp((t - T_WORLD) / 0.6, 0, 1)), BAR);
    this.renderCaptions(ctx, t);
    this.renderSkip(ctx, t);
    if (t < 0.9) { ctx.fillStyle = `rgba(0,0,0,${(1 - t / 0.9).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  }
  renderRoom(ctx, t) {
    const b = this.book(t), cam = this.camera(t, b);
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(cam.s, cam.s); ctx.translate(-cam.fx, -cam.fy);
    const painted = assets.has('bg/intro_room');
    if (painted) drawCover(ctx, 'bg/intro_room', 0, 0, W, H);
    else { const room = art('room', W, H, paintRoom); if (room) ctx.drawImage(room, 0, 0, W, H); }
    const out = clamp((t - (T_OPEN + 0.55)) / 0.3, 0, 1);
    if (!painted) {
      // moonbeam through the window + the candle (snuffed by the gust when the book opens)
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const mb = ctx.createLinearGradient(420, 380, 860, 940); mb.addColorStop(0, 'rgba(150,170,255,0.05)'); mb.addColorStop(1, 'rgba(150,170,255,0)');
      ctx.fillStyle = mb;
      for (const [a, b2, c, d] of [[[220, 420], [610, 340], [1120, 900], [500, 990]], [[300, 440], [560, 390], [990, 880], [640, 940]]]) {
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      if (out > 0) { ctx.fillStyle = `rgba(3,2,12,${(0.32 * out).toFixed(3)})`; ctx.fillRect(-20, -20, W + 40, H + 40); }
      this.renderCandle(ctx, t, out);
    }
    this.renderBook(ctx, t, b);
    this.pw.render(ctx);
    // the letters (world space, additive)
    if (this.glyphs.length) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const q of this.glyphs) {
        const a = Math.min(1, q.age * 3, (q.life - q.age) * 2);
        if (a <= 0.01) continue;
        const img = glyphArt(q.ch);
        if (!img) continue;
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.globalAlpha = a;
        ctx.drawImage(img, -q.s * 0.75, -q.s * 0.75, q.s * 1.5, q.s * 1.5);
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
    // diving in: the edges fall into darkness
    if (t > T_VORTEX) vignette(ctx, clamp((t - T_VORTEX) / 0.8, 0, 1) * 1.2);
    vignette(ctx, 0.35);
  }
  renderCandle(ctx, t, out) {
    const { x, y } = CANDLE, k = 1 - out;
    const fl = 0.86 + 0.09 * Math.sin(t * 13) + 0.05 * Math.sin(t * 31 + 1);
    glow(ctx, x, y - 22, 560 * fl, '#ff9a40', 0.36 * k);
    glow(ctx, x, y - 22, 170, '#ffe2a0', 0.5 * k * fl);
    if (k <= 0.01) return;
    const lean = clamp((t - T_OPEN) / 0.55, 0, 1);
    const fh = (34 + 6 * Math.sin(t * 17)) * k * (1 - lean * 0.35), fw = 9 * k, sway = Math.sin(t * 9) * 2 + lean * 18;
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(-fw * 1.5, -fh * 0.35, sway, -fh); ctx.quadraticCurveTo(fw * 1.5, -fh * 0.35, 0, 2); ctx.closePath();
    const fg = ctx.createRadialGradient(0, -fh * 0.25, 1, 0, -fh * 0.3, fh * 0.9);
    fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.3, '#fff0a0'); fg.addColorStop(0.7, '#ffa030'); fg.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = fg; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -3, fw * 0.6, fw * 0.9, 0, 0, TAU); ctx.fillStyle = 'rgba(90,140,255,0.5)'; ctx.fill();
    ctx.restore();
  }
  renderBook(ctx, t, b) {
    const cover = art('cover', CW, CH, paintCover), endp = art('endpaper', CW, CH, paintEndpaper);
    const pageR = art('pageR', PW * 2, PH * 2, (g, w, h) => paintPage(g, w, h, 'R', false));
    const pageL = art('pageL', PW * 2, PH * 2, (g, w, h) => paintPage(g, w, h, 'L', false));
    const inkR = art('inkR', PW * 2, PH * 2, (g, w, h) => paintPage(g, w, h, 'R', true));
    const inkL = art('inkL', PW * 2, PH * 2, (g, w, h) => paintPage(g, w, h, 'L', true));
    const eglow = art('emblemGlow', 300, 300, paintEmblemGlow);
    const { sx, cy, ko } = b, top = cy - CH / 2, bot = cy + CH / 2, py = cy - PH / 2;
    const pulse = clamp((t - 0.6) / 1.8, 0, 1) * (0.6 + 0.4 * Math.sin(t * 3.2));
    const open = easeOutCubic(clamp((t - T_OPEN - 0.25) / 0.8, 0, 1));
    const midX = sx + CW / 2 * (1 - ko);
    // shadow on the stand, warm aura behind
    ctx.save(); ctx.globalAlpha = Math.max(0.12, 0.5 - b.lift * 0.007);
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(midX, BASE_Y + 4, 220 + b.lift * 1.5, 18 + b.lift * 0.2, 0, 0, TAU); ctx.fill();
    ctx.restore();
    glow(ctx, midX, cy, 420 + 260 * open, '#ffc860', 0.18 + 0.22 * pulse + 0.35 * open);
    if (open > 0) lightRays(ctx, sx, cy - 30, 760, t, 0.42 * open);
    // back board + page block (right)
    ctx.fillStyle = '#121a4a'; roundRect(ctx, sx, top, CW, CH, 12); ctx.fill();
    ctx.fillStyle = '#e8d8b0'; ctx.fillRect(sx + 6, top - 10, PW - 10, 12);
    ctx.fillStyle = 'rgba(120,90,50,0.5)'; for (let i = 0; i < 4; i++) ctx.fillRect(sx + 6, top - 9 + i * 3, PW - 10, 1);
    if (pageR) ctx.drawImage(pageR, sx, py, PW, PH);
    // left side once the cover has swung over: endpaper, then the pages that landed
    if (b.cover > Math.PI / 2) {
      if (b.cover >= Math.PI - 0.001) {
        ctx.fillStyle = '#e8d8b0'; ctx.fillRect(sx - PW + 4, top - 10, PW - 10, 12);
        if (endp) ctx.drawImage(endp, sx - CW, top, CW, CH);
      } else face(ctx, cover, endp, sx, cy, b.cover, CW, CH, '#1a2460');
    }
    const landed = b.pages.filter((a) => a >= Math.PI - 0.001).length;
    if (landed && pageL) ctx.drawImage(pageL, sx - PW, py, PW, PH);
    // glowing writing
    if (open > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = open * (0.2 + 0.12 * Math.sin(t * 4.1));
      if (inkR) ctx.drawImage(inkR, sx, py, PW, PH);
      if (landed && inkL) ctx.drawImage(inkL, sx - PW, py, PW, PH);
      ctx.restore();
    }
    // pages in flight: farthest from upright first
    const moving = [];
    b.pages.forEach((a) => { if (a > 0.001 && a < Math.PI - 0.001) moving.push(a); });
    moving.sort((p, q) => Math.abs(q - Math.PI / 2) - Math.abs(p - Math.PI / 2));
    for (const a of moving) face(ctx, pageR, pageL, sx, cy, a, PW, PH);
    // the front cover while it is still on the right (closed / opening)
    if (b.cover <= Math.PI / 2) {
      // spine (seen while closed)
      if (b.cover < 0.3) {
        ctx.fillStyle = '#0e1540'; roundRect(ctx, sx - 18, top - 4, 24, CH + 8, 10); ctx.fill();
        ctx.fillStyle = '#d9a640'; for (const yy of [top + 40, top + 70, bot - 70, bot - 40]) ctx.fillRect(sx - 16, yy, 20, 4);
      }
      face(ctx, cover, endp, sx, cy, b.cover, CW, CH, '#1a2460', 0.45);
      const k = Math.cos(b.cover);
      if (k > 0.05 && eglow) {   // the emblem pulses with light (follows the cover as it swings)
        ctx.save(); ctx.translate(sx, cy); ctx.scale(k, 1 + 0.07 * Math.sin(b.cover));
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = pulse * 0.8;
        ctx.drawImage(eglow, CW / 2 + 10 - 150, 20 - 150, 300, 300);
        ctx.restore();
        glow(ctx, sx + (CW / 2 + 10) * k, cy + 20, 200, '#ffd27a', 0.45 * pulse);
      }
      // light leaking out of the page edges just before it opens
      const leak = clamp((t - 2.1) / 0.9, 0, 1) * (1 - ko);
      if (leak > 0) { glow(ctx, sx + CW * k, cy, 260, '#fff0b0', 0.55 * leak); glow(ctx, midX, top, 240, '#fff0b0', 0.4 * leak); }
    }
    // the whirlpool forming on the right page
    const sw = clamp((t - T_SWIRL) / (T_VORTEX - T_SWIRL + 0.6), 0, 1);
    if (sw > 0) {
      const p = this.swirl(b), tt = t - T_SWIRL;
      glow(ctx, p.x, p.y, 40 + 220 * sw, '#fff2c0', 0.7 * sw);
      spiralArms(ctx, p.x, p.y, 30 + 190 * easeOutCubic(sw), tt * (1.6 + tt * 0.7), 6, sw, ['#ffd27a', '#8fd0ff', '#ff9ad8'], 1.2);
      glow(ctx, p.x, p.y, 26 + 60 * sw, '#ffffff', 0.9 * sw);
    }
  }
  renderVortex(ctx, t, alpha, cx = W / 2, cy = H / 2) {
    const tt = t - T_VORTEX, rot = tt * (1.6 + tt * 0.7);
    ctx.save(); ctx.globalAlpha = alpha;
    if (assets.has('bg/intro_vortex')) {
      const img = assets.img('bg/intro_vortex'), k = 2300 / Math.max(1, Math.min(img.width, img.height)) * (1 + 0.05 * Math.sin(t * 3));
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot * 0.35); ctx.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); ctx.restore();
    } else {
      const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 1250);
      bg.addColorStop(0, '#fff4d0'); bg.addColorStop(0.05, '#ffcf70'); bg.addColorStop(0.18, '#a050d0'); bg.addColorStop(0.42, '#3a1a7a'); bg.addColorStop(0.75, '#140a3a'); bg.addColorStop(1, '#05030f');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    }
    spiralArms(ctx, cx, cy, 1300, rot, 6, 0.95, ['#ffd27a', '#8fd0ff', '#ff9ad8']);
    spiralArms(ctx, cx, cy, 1250, rot * 1.6 + 0.5, 9, 0.7, ['#fff2c0', '#ffd27a', '#c8f0ff'], 0.45);
    // speed lines (flying forward)
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const gold of [false, true]) {
      ctx.beginPath();
      for (const l of this.vlines) {
        if (l.gold !== gold) continue;
        const len = 30 + l.d * 0.28, c = Math.cos(l.a), s = Math.sin(l.a);
        ctx.moveTo(cx + c * l.d, cy + s * l.d * 0.9); ctx.lineTo(cx + c * (l.d + len), cy + s * (l.d + len) * 0.9);
      }
      ctx.strokeStyle = gold ? 'rgba(255,214,120,0.55)' : 'rgba(230,240,255,0.42)'; ctx.lineWidth = gold ? 4 : 2.5; ctx.stroke();
    }
    ctx.restore();
    // pages + letters sucked into the centre
    const sp = art('smallPage', 64, 84, paintSmallPage);
    for (const p of this.vpages) {
      const k = 0.22 + p.r / 900, a = clamp(p.r / 260, 0, 1);
      if (!sp) break;
      ctx.save(); ctx.translate(cx + Math.cos(p.a) * p.r, cy + Math.sin(p.a) * p.r * 0.9); ctx.rotate(p.rot);
      ctx.scale(k * p.s * Math.max(0.15, Math.abs(Math.cos(p.rot * 1.3))), k * p.s);
      ctx.globalAlpha = alpha * a; ctx.drawImage(sp, -32, -42, 64, 84);
      ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const l of this.vletters) {
      const img = glyphArt(l.ch), k = (28 + l.r * 0.06) * l.s;
      if (!img) break;
      ctx.globalAlpha = alpha * clamp(l.r / 200, 0, 1);
      ctx.drawImage(img, cx + Math.cos(l.a) * l.r - k, cy + Math.sin(l.a) * l.r * 0.9 - k, k * 2, k * 2);
    }
    ctx.restore();
    const ck = clamp(tt / (T_FLASH - T_VORTEX), 0, 1);
    glow(ctx, cx, cy, 170 + 640 * ck * ck, '#fff2d0', 0.85);
    glow(ctx, cx, cy, 70 + 260 * ck, '#ffffff', 1);
    ctx.restore();
    vignette(ctx, 0.7 * alpha);
  }
  renderWorld(ctx, t) {
    const k = clamp((t - T_WORLD) / (T_END - T_WORLD), 0, 1), e = easeOutCubic(k);
    const painted = assets.has('bg/intro_world');
    if (painted) drawCover(ctx, 'bg/intro_world', 0, 0, W, H, { zoom: 1.12 - 0.08 * e, oy: 26 * (1 - e) });
    else {
      const sky = art('sky', W, H, paintSky), z = 1.1 - 0.08 * e;
      if (sky) ctx.drawImage(sky, W / 2 - W * z / 2, H / 2 - H * z / 2 + 30 * (1 - e), W * z, H * z);
      // light pillar rising out of the giant book's gutter (the logo is born in it)
      const pa = 0.45 + 0.12 * Math.sin(t * 2.3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const bg = ctx.createLinearGradient(0, H, 0, 0); bg.addColorStop(0, `rgba(255,230,170,${pa.toFixed(3)})`); bg.addColorStop(0.55, 'rgba(255,220,150,0.12)'); bg.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(W / 2 - 90, H - 40); ctx.lineTo(W / 2 + 90, H - 40); ctx.lineTo(W / 2 + 26, 0); ctx.lineTo(W / 2 - 26, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
      glow(ctx, W / 2, H - 70, 260, '#fff0c0', 0.6);
    }
    for (const s of this.stars) {
      const tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
      glow(ctx, s.x, s.y, s.r * (0.6 + 0.6 * tw), '#fff6dc', 0.55 * tw, 0.6);
    }
    // book birds: little open books flapping across the sky (the painted bg/intro_world already has its own)
    if (!assets.has('bg/intro_world')) for (const bd of this.birds) {
      const f = Math.sin(t * 7 + bd.ph), y = bd.y + Math.sin(t * 0.9 + bd.ph) * 18, hw = bd.w / 2, hh = bd.w * 0.3;
      const ex = hw * (0.55 + 0.45 * Math.abs(Math.cos(t * 7 + bd.ph))), ey = -f * hh * 0.9;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(bd.x, y - hh / 2); ctx.lineTo(bd.x + side * (ex + 3), y - hh / 2 + ey - 2); ctx.lineTo(bd.x + side * (ex + 3), y + hh / 2 + ey + 2); ctx.lineTo(bd.x, y + hh / 2 + 2); ctx.closePath();
        ctx.fillStyle = bd.col; ctx.fill();
        ctx.beginPath(); ctx.moveTo(bd.x, y - hh / 2 + 2); ctx.lineTo(bd.x + side * ex, y - hh / 2 + ey + 1); ctx.lineTo(bd.x + side * ex, y + hh / 2 + ey - 2); ctx.lineTo(bd.x, y + hh / 2 - 1); ctx.closePath();
        ctx.fillStyle = side < 0 ? '#f4e6c4' : '#e6d2a6'; ctx.fill();
      }
    }
    // the realm books (Three Kingdoms, pirate sagas, frost tales, forest fables) bobbing around the logo
    for (const [id, x, y, h, rot, ph] of REALM_SPOTS) {
      const img = art('realm_' + id, 170, 224, (g, w, hh) => paintRealm(g, w, hh, id));
      const by = y + Math.sin(t * 1.1 + ph) * 12, a = clamp((t - T_WORLD - 0.2 - ph * 0.05) / 0.6, 0, 1);
      if (!img || a <= 0) continue;
      glow(ctx, x, by, h * 0.9, REALMS[id].glow, 0.28 * a);
      ctx.save(); ctx.translate(x, by); ctx.rotate(rot + Math.sin(t * 0.7 + ph) * 0.05); ctx.globalAlpha = a;
      const w = h * 170 / 224; ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
    // logo
    const lk = clamp((t - T_LOGO) / 0.9, 0, 1);
    if (lk > 0) {
      const sc = 0.55 + 0.45 * easeOutBack(lk), a = Math.min(1, lk * 2.2), ly = LOGO_Y + Math.sin(t * 1.3) * 6;
      lightRays(ctx, W / 2, ly, 780, t, 0.3 * a);
      glow(ctx, W / 2, ly, 640, '#ffcf6a', 0.3 * a);
      glow(ctx, W / 2, ly - 90, 380, '#8fb0ff', 0.18 * a);
      if (assets.has('ui/logo')) drawSprite(ctx, 'ui/logo', W / 2, ly, { ax: 0.5, ay: 0.5, h: LOGO_H, scale: sc, alpha: a });
      else {
        ctx.save(); ctx.translate(W / 2, ly); ctx.scale(sc, sc); ctx.globalAlpha *= a;
        chunky(ctx, 'SAMKOK MONSTER', 0, -20, 120, { gradient: ['#fff6d0', '#e8a62a'] });
        text(ctx, 'THREE KINGDOMS', 0, 90, { size: 46, font: 'body', weight: 800, color: '#ffe8b0', stroke: '#0d1030', sw: 6 });
        ctx.restore();
      }
    }
  }
  renderCaptions(ctx, t) {
    // soft dark scrim under the lore lines (drawn first so it never dims the headline above them)
    let scrim = 0;
    for (const l of this.lines || []) if (l.sub && t > l.at && t < l.end) scrim = Math.max(scrim, Math.min(1, (t - l.at) / 0.5, (l.end - t) / 0.4));
    if (scrim > 0) {
      ctx.save(); ctx.globalAlpha *= 0.6 * scrim; ctx.translate(W / 2, 768); ctx.scale(1, 0.12);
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
        ctx.save(); ctx.translate(W / 2, 668); ctx.scale(s, s);
        glow(ctx, 0, 0, 520, '#ffd27a', 0.18 * a);
        chunky(ctx, l.str, 0, 0, 72, { gradient: ['#fffbea', '#ffd45a'], alpha: a, maxWidth: 1500 });
        ctx.restore();
      } else if (l.sub) {
        const a = Math.min(1, age / 0.5, left / 0.4);
        wrapText(ctx, l.str, W / 2, 742, 1560, 46, { size: 34, font: 'body', weight: 700, italic: true, color: '#f4eaff', stroke: '#0a0612', sw: 6, align: 'center', alpha: a });
      } else {
        const a = Math.min(1, age / 0.25, left / 0.4), size = 46;
        const shown = cut(l.str, Math.floor(age * 30));
        const full = Math.min(1700, measure(ctx, l.str, size, 'body', 800, true));
        text(ctx, shown, W / 2 - full / 2, H - BAR - 64, { size, font: 'body', weight: 800, italic: true, color: '#fff1d0', stroke: '#0a0612', sw: 7, align: 'left', alpha: a });
      }
    }
  }
  renderSkip(ctx, t) {
    const a = clamp((t - 0.6) / 0.5, 0, 1);
    if (a <= 0 || this.leaving) return;
    const tok = anyTok('start'), size = 26;
    const lw = measure(ctx, 'Skip', size, 'body', 800), kw = keysWidth(ctx, [tok], 22);
    const w = lw + kw + 46, h = 46, x = W - 28 - w, y = H - BAR / 2 - h / 2;
    const hover = this.ptr.x >= x && this.ptr.x <= x + w && this.ptr.y >= y && this.ptr.y <= y + h;
    ctx.save(); ctx.globalAlpha = a * (hover ? 1 : 0.8);
    roundRect(ctx, x, y, w, h, 23); ctx.fillStyle = hover ? 'rgba(40,30,70,0.85)' : 'rgba(10,8,22,0.7)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = hover ? '#ffd27a' : 'rgba(255,214,140,0.55)'; ctx.stroke();
    drawKeys(ctx, [tok], x + 16, y + h / 2, 22);
    text(ctx, 'Skip', x + 16 + kw + 12, y + h / 2 + 1, { size, font: 'body', weight: 800, color: '#fff3d6', stroke: '#0a0612', sw: 4, align: 'left' });
    ctx.restore();
    this.skipRect = { x, y, w, h };
  }
}
