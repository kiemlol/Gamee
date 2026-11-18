// Shared look & navigation helpers for the front-end screens (Screens agent): title, lobby, difficulty,
// dialogue, results, grace, pause, options. Everything expensive is cached into offscreen canvases.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { createCanvas } from '../core/env.js';
import { text, glow, drawCover, keyPrompt, keyHintsHidden, roundRect, panel, shade, rgba, measure, starPath, tri } from '../core/render.js';
import { PLAYER_COLORS, partyColor, MAX_PARTY } from '../core/ui.js';
import { getLang } from '../core/i18n.js';

const TAU = Math.PI * 2;
export const INK = '#2a1a0e';
export const INK_SOFT = '#6b4a2c';
export const CREAM = '#fff3c4';
export const PAPER = '#efe2c4';
export const GOLD = '#ffd23f';
export const ORANGE = '#ff9a2a';

// ------------------------------------------------------------------ text styles
/** Big yellow chunky title text (hero names / banners). */
export function chunky(ctx, str, x, y, size, opts = {}) {
  text(ctx, str, x, y, {
    size, font: 'display', color: opts.color || '#ffe23a', gradient: opts.gradient === null ? null : (opts.gradient || ['#fff68a', '#ffc414']),
    stroke: opts.stroke || '#1a0d06', sw: opts.sw != null ? opts.sw : Math.max(5, size * 0.16), shadow: opts.shadow !== false,
    align: opts.align || 'center', alpha: opts.alpha == null ? 1 : opts.alpha, maxWidth: opts.maxWidth,
  });
}
/** Cream outlined menu text. */
export function cream(ctx, str, x, y, size, opts = {}) {
  text(ctx, str, x, y, Object.assign({ size, font: 'display', color: CREAM, stroke: '#1a0d06', sw: Math.max(4, size * 0.14) }, opts));
}
/** Dark ink text on parchment. */
export function ink(ctx, str, x, y, size, opts = {}) {
  text(ctx, str, x, y, Object.assign({ size, font: 'body', weight: 800, color: INK, sw: 0 }, opts));
}

// ------------------------------------------------------------------ backgrounds
/** Full-screen background art (cover) with a dark wash; graceful gradient when the art is missing. */
export function screenBg(ctx, id, dark = 0.6, opts = {}) {
  ctx.fillStyle = '#0b0712'; ctx.fillRect(0, 0, W, H);
  if (id && assets.has(id)) drawCover(ctx, id, 0, 0, W, H, { zoom: opts.zoom || 1, ox: opts.ox || 0, oy: opts.oy || 0 });
  else ctx.drawImage(gradientCanvas(), 0, 0, W, H);
  if (dark > 0) { ctx.fillStyle = rgba(opts.tint || '#0a0612', dark); ctx.fillRect(0, 0, W, H); }
}
let gradC = null;
/** Navy -> violet -> magenta key-art style gradient (cached, 480x270). */
export function gradientCanvas() {
  if (gradC) return gradC;
  gradC = createCanvas(480, 270);
  try {
    const g = gradC.getContext('2d');
    const lg = g.createLinearGradient(0, 0, 480, 270);
    lg.addColorStop(0, '#0b1440'); lg.addColorStop(0.45, '#2a1c66'); lg.addColorStop(0.78, '#7a2384'); lg.addColorStop(1, '#c22f86');
    g.fillStyle = lg; g.fillRect(0, 0, 480, 270);
    const rg = g.createRadialGradient(330, 50, 4, 330, 50, 220);
    rg.addColorStop(0, 'rgba(255,236,150,0.95)'); rg.addColorStop(0.18, 'rgba(255,200,90,0.5)'); rg.addColorStop(1, 'rgba(255,120,60,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 480, 270);
    const cg = g.createRadialGradient(120, 220, 10, 120, 220, 260);
    cg.addColorStop(0, 'rgba(40,160,200,0.35)'); cg.addColorStop(1, 'rgba(40,160,200,0)');
    g.fillStyle = cg; g.fillRect(0, 0, 480, 270);
  } catch (e) { /* stub */ }
  return gradC;
}
let sideC = null;
/** Left-side dark navy band (logo / menu legibility). */
export function sideShade(ctx, alpha = 1, width = 1100) {
  if (!sideC) {
    sideC = createCanvas(256, 4);
    try {
      const g = sideC.getContext('2d');
      const lg = g.createLinearGradient(0, 0, 256, 0);
      lg.addColorStop(0, 'rgba(6,8,28,0.92)'); lg.addColorStop(0.45, 'rgba(6,8,28,0.6)'); lg.addColorStop(1, 'rgba(6,8,28,0)');
      g.fillStyle = lg; g.fillRect(0, 0, 256, 4);
    } catch (e) { /* */ }
  }
  const a = ctx.globalAlpha; ctx.globalAlpha = a * alpha;
  ctx.drawImage(sideC, 0, 0, width, H);
  ctx.globalAlpha = a;
}
/** Cinematic letterbox bars (0..1). */
export function letterbox(ctx, k, size = 56) {
  if (k <= 0) return;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, size * k); ctx.fillRect(0, H - size * k, W, size * k);
}

// ------------------------------------------------------------------ light rays + motes
let rayC = null;
function rayCanvas() {
  if (rayC) return rayC;
  rayC = createCanvas(512, 512);
  try {
    const g = rayC.getContext('2d');
    const rg = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    rg.addColorStop(0, 'rgba(255,240,190,0.9)'); rg.addColorStop(0.35, 'rgba(255,214,130,0.35)'); rg.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = rg;
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ((i * 7) % 5) * 0.05, w = 0.05 + ((i * 13) % 7) * 0.012;
      g.beginPath(); g.moveTo(256, 256);
      g.lineTo(256 + Math.cos(a - w) * 256, 256 + Math.sin(a - w) * 256);
      g.lineTo(256 + Math.cos(a + w) * 256, 256 + Math.sin(a + w) * 256);
      g.closePath(); g.fill();
    }
  } catch (e) { /* */ }
  return rayC;
}
/** Two counter-rotating additive ray layers (god-ray shimmer). */
export function lightRays(ctx, x, y, r, t, alpha = 0.35) {
  const c = rayCanvas();
  if (!c || alpha <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.rotate(t * 0.045);
  ctx.globalAlpha = alpha * (0.85 + 0.15 * Math.sin(t * 1.3));
  ctx.drawImage(c, -r, -r, r * 2, r * 2);
  ctx.rotate(-t * 0.11 + 0.3);
  ctx.globalAlpha = alpha * 0.55 * (0.8 + 0.2 * Math.sin(t * 0.9 + 1));
  ctx.drawImage(c, -r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
  ctx.restore();
}

/** Screen-space drifting light motes (no allocation per frame). */
export class Motes {
  constructor(n = 60, opts = {}) {
    this.t = 0; this.colors = opts.colors || ['#fff1a8', '#ffe07a', '#bfefff', '#ffd0f0'];
    this.dir = opts.dir || -1; // -1 rise, +1 fall
    this.area = opts.area || { x: 0, y: 0, w: W, h: H };
    this.speed = opts.speed || 1; this.size = opts.size || 1;
    this.list = [];
    for (let i = 0; i < n; i++) { const m = {}; this._reset(m, true); this.list.push(m); }
  }
  _reset(m, init) {
    const A = this.area;
    m.x = A.x + Math.random() * A.w;
    m.y = init ? A.y + Math.random() * A.h : (this.dir < 0 ? A.y + A.h + 10 : A.y - 10);
    m.v = (12 + Math.random() * 38) * this.speed; m.vx = (Math.random() - 0.5) * 16;
    m.r = (2 + Math.random() * 4.5) * this.size; m.ph = Math.random() * TAU; m.a = 0.35 + Math.random() * 0.6;
    m.c = this.colors[(Math.random() * this.colors.length) | 0];
  }
  update(dt) {
    this.t += dt;
    const A = this.area;
    for (const m of this.list) {
      m.y += this.dir * m.v * dt;
      m.x += (m.vx + Math.sin(this.t * 0.7 + m.ph) * 16) * dt;
      if (m.y < A.y - 20 || m.y > A.y + A.h + 20) this._reset(m, false);
    }
  }
  render(ctx, alpha = 1) {
    const op = ctx.globalCompositeOperation;
    for (const m of this.list) {
      const tw = 0.55 + 0.45 * Math.sin(this.t * 2.6 + m.ph);
      glow(ctx, m.x, m.y, m.r * 5, m.c, m.a * tw * alpha, 0.55);
    }
    ctx.globalCompositeOperation = op;
  }
}

// ------------------------------------------------------------------ shapes
/** Thick chunky orange chevron arrow (< >). dir 'left' | 'right' | 'up' | 'down'. */
export function chevron(ctx, x, y, s, dir = 'right', color = ORANGE, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(dir === 'left' ? Math.PI : dir === 'up' ? -Math.PI / 2 : dir === 'down' ? Math.PI / 2 : 0);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.42, -s * 0.9); ctx.lineTo(s * 0.42, 0); ctx.lineTo(-s * 0.42, s * 0.9);
  ctx.lineWidth = s * 0.5 + 8; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  ctx.lineWidth = s * 0.5; ctx.strokeStyle = color; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.42, -s * 0.9); ctx.lineTo(s * 0.3, -s * 0.12);
  ctx.lineWidth = s * 0.14; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();
  ctx.restore();
}
/** Colored floor spotlight under a hero (squashed glow). */
export function spotlight(ctx, x, y, rx, color, alpha = 0.8) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, 0.3);
  glow(ctx, 0, 0, rx, color, alpha, 0.35);
  glow(ctx, 0, 0, rx * 0.5, '#ffffff', alpha * 0.22, 0.2);
  ctx.restore();
}
/** Little crown (MVP / party leader). */
export function crown(ctx, x, y, s = 30, color = GOLD) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(-s, s * 0.45); ctx.lineTo(-s, -s * 0.35); ctx.lineTo(-s * 0.5, s * 0.05); ctx.lineTo(0, -s * 0.62);
  ctx.lineTo(s * 0.5, s * 0.05); ctx.lineTo(s, -s * 0.35); ctx.lineTo(s, s * 0.45); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, s * 0.18); ctx.strokeStyle = '#2a1608'; ctx.stroke();
  ctx.fillStyle = color; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-s * 0.85, s * 0.12, s * 1.7, s * 0.14);
  for (const [px, py] of [[-s, -s * 0.38], [0, -s * 0.66], [s, -s * 0.38]]) { ctx.beginPath(); ctx.arc(px, py, s * 0.16, 0, TAU); ctx.fillStyle = '#ff5a4a'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); }
  ctx.restore();
}
/** Gamepad face button (colored circle with a letter). */
export function padButton(ctx, label, x, y, r = 16) {
  const col = { A: '#46c35a', B: '#e2483c', X: '#3f8fe0', Y: '#e8b92a' }[label] || '#6a6070';
  ctx.beginPath(); ctx.arc(x, y + 2, r + 2, 0, TAU); ctx.fillStyle = '#120a10'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = col; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - r * 0.25, r * 0.7, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, x, y + 1, { size: r * 1.2, color: '#fff', stroke: '#120a10', sw: 3 });
  return r * 2 + 4;
}
/**
 * Inline key token: 'A' 'Enter' (keycap), 'pad:A' (colored face button), 'arrow:left' (keycap with a drawn arrow),
 * 'or' / '/' (small separator). Returns width. Draws centered vertically at y, starting at x (left).
 */
export function keyToken(ctx, tok, x, y, size = 24, opts = {}) {
  if (tok === '/' || tok === 'or' || tok === '·') {
    const s = tok === '/' ? '/' : tok;
    const w = measure(ctx, s, size * 0.85, 'body', 800) + 10;
    text(ctx, s, x + w / 2, y, { size: size * 0.85, font: 'body', weight: 800, color: opts.sepColor || INK_SOFT, sw: 0 });
    return w;
  }
  if (tok.startsWith('pad:')) { const r = size * 0.62; padButton(ctx, tok.slice(4), x + r, y, r); return r * 2 + 4; }
  if (tok === 'RMB' || tok === 'LMB') return mouseToken(ctx, tok, x, y, size);
  if (tok.startsWith('key:')) tok = tok.slice(4);
  if (tok.startsWith('arrow:')) {
    const w = size * 1.25;
    keyPrompt(ctx, ' ', x + w / 2, y, { size });
    tri(ctx, x + w / 2, y - 1, size * 0.28, tok.slice(6), '#1a1020', null, 0);
    return w + 2;
  }
  return keyPrompt(ctx, tok, x + Math.max(size * 1.25, measure(ctx, tok, size * 0.8, 'display') + size * 0.7) / 2, y, { size }) + 2;
}
/** V4: mouse icon with the left / right button lit (Skill = RMB). Returns width. */
function mouseToken(ctx, tok, x, y, size) {
  const w = size * 0.95, h = size * 1.3, cx = x + w / 2, top = y - h / 2;
  ctx.save();
  ctx.lineWidth = Math.max(2, size * 0.1); ctx.strokeStyle = '#1a1020';
  ctx.fillStyle = '#f4ecdc'; roundRect(ctx, cx - w / 2 + 1, top, w - 2, h, w * 0.45); ctx.fill();
  ctx.save(); roundRect(ctx, cx - w / 2 + 1, top, w - 2, h, w * 0.45); ctx.clip();
  ctx.fillStyle = '#ff9a2a'; ctx.fillRect(tok === 'RMB' ? cx : cx - w / 2, top, w / 2, h * 0.42);
  ctx.restore();
  roundRect(ctx, cx - w / 2 + 1, top, w - 2, h, w * 0.45); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, top + h * 0.42); ctx.moveTo(cx - w / 2 + 1, top + h * 0.42); ctx.lineTo(cx + w / 2 - 1, top + h * 0.42); ctx.stroke();
  ctx.restore();
  return w + 2;
}
/** Width of a token list. */
export function keysWidth(ctx, toks, size = 24) {
  let w = 0;
  for (const t of toks) {
    if (t === '/' || t === 'or' || t === '·') w += measure(ctx, t, size * 0.85, 'body', 800) + 10;
    else if (t.startsWith('pad:')) w += size * 1.24 + 4;
    else if (t === 'RMB' || t === 'LMB') w += size * 0.95 + 2;
    else if (t.startsWith('arrow:')) w += size * 1.25 + 2;
    else if (t.startsWith('key:')) w += Math.max(size * 1.25, measure(ctx, t.slice(4), size * 0.8, 'display') + size * 0.7) + 2;
    else w += Math.max(size * 1.25, measure(ctx, t, size * 0.8, 'display') + size * 0.7) + 2;
    w += 4;
  }
  return w - 4;
}
/** Draw a token list; align 'left' | 'center' | 'right'. Returns width. */
export function drawKeys(ctx, toks, x, y, size = 24, align = 'left', opts) {
  const w = keysWidth(ctx, toks, size);
  // phones / tablets with no game pad: keyboard key hints mean nothing there (and were ~6 % of a camp frame on a slow tablet, 2026-11-08)
  if (keyHintsHidden()) return w;
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  for (const t of toks) cx += keyToken(ctx, t, cx, y, size, opts) + 4;
  return w;
}
/** The game runs on a phone / tablet (core/touch.js detectKind sets <html data-device>). */
export function onTouchDevice() { try { const d = document.documentElement.dataset.device; return d === 'phone' || d === 'tablet'; } catch (e) { return false; } }
/** Device-aware token for a menu action (pads get colored buttons). */
export function promptTok(dev, action) {
  const p = input.promptFor(dev, action);
  if (input.isPad(dev) && ['A', 'B', 'X', 'Y'].includes(p)) return 'pad:' + p;
  if (p === 'Num↵') return 'NumEnt';
  if (p === '←↑↓→') return 'Arrows';
  return p;
}
/** Token for "whoever is playing" (menus). */
export function anyTok(action) {
  const dev = input.lastKind === 'pad' ? (input.connected().find((d) => d.startsWith('pad')) || 'kb1') : 'kb1';
  return promptTok(dev, action);
}
/** Footer hint row (bottom-right), tokens version: [[tokens[], label], ...] */
export function hintRow(ctx, hints, opts = {}) {
  if (onTouchDevice()) return;   // phones / tablets (2026-11-06): no keyboard key hints - everything there is a tap
  const size = opts.size || 28, y = opts.y || H - 38;
  let x = opts.x || W - 44;
  for (let i = hints.length - 1; i >= 0; i--) {
    const [toks, label] = hints[i];
    const lw = measure(ctx, label, size, 'body', 800);
    text(ctx, label, x, y, { size, font: 'body', weight: 800, color: opts.color || '#f6efd8', stroke: '#120a10', sw: 5, align: 'right' });
    x -= lw + 12;
    const kw = keysWidth(ctx, toks, 24);
    drawKeys(ctx, toks, x - kw, y, 24);
    x -= kw + 30;
  }
}

/** Device display name. */
export function deviceName(dev) {
  if (dev === 'kb1') return 'Keyboard 1';
  if (dev === 'kb2') return 'Keyboard 2';
  if (typeof dev === 'string' && dev.startsWith('pad')) return 'Gamepad ' + (+dev.slice(3) + 1);
  return 'Hero Ally';
}

// ------------------------------------------------------------------ parchment strip with P-tag (lobby / results)
/** Slanted cream strip with a colored "P1" tag and a label (e.g. "P1 Bram"). */
export function tagStrip(ctx, idx, x, y, w, label, opts = {}) {
  const h = opts.h || 52, sk = 14;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + sk, y - h / 2); ctx.lineTo(x + w, y - h / 2); ctx.lineTo(x + w - sk, y + h / 2); ctx.lineTo(x, y + h / 2); ctx.closePath();
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.save(); ctx.translate(4, 5); ctx.fill(); ctx.restore();
  const lg = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  lg.addColorStop(0, '#f7ecd2'); lg.addColorStop(1, '#dccaa2');
  ctx.fillStyle = lg; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#3a2412'; ctx.stroke();
  // P tag block
  const col = opts.color || partyColor(idx);
  const tw = opts.tagW || 64;
  ctx.beginPath();
  ctx.moveTo(x + sk + 2, y - h / 2 + 3); ctx.lineTo(x + sk + tw, y - h / 2 + 3); ctx.lineTo(x + tw - 2, y + h / 2 - 3); ctx.lineTo(x + 4, y + h / 2 - 3); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  text(ctx, opts.tag || 'H' + (idx + 1), x + tw / 2 + sk / 2 + 1, y + 1, { size: h * 0.58, color: '#fff', stroke: '#1a0d06', sw: 5 });
  ink(ctx, label, x + tw + 22, y + 1, opts.size || 28, { align: 'left', maxWidth: w - tw - 40 });
  ctx.restore();
}

// ------------------------------------------------------------------ READY stamp
const stampCache = new Map();
/** Rotated grungy rubber stamp (READY / CPU / MVP ...). */
export function stamp(ctx, label, x, y, scale = 1, alpha = 1, rot = -0.14, color = '#e9c43c') {
  const key = label + '|' + color + '|' + getLang();

  let c = stampCache.get(key);
  if (!c) {
    c = createCanvas(420, 300);
    if (!c) return;
    try {
      const g = c.getContext('2d');
      const dark = shade(color, -0.55);
      g.translate(210, 110);
      // sun-burst emblem
      g.save();
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU, r1 = i % 2 ? 70 : 96;
        g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      }
      g.closePath(); g.fillStyle = color; g.fill(); g.lineWidth = 7; g.strokeStyle = dark; g.stroke();
      g.beginPath(); g.arc(0, 0, 58, 0, TAU); g.fillStyle = dark; g.fill();
      g.beginPath(); g.arc(0, 0, 50, 0, TAU); g.fillStyle = color; g.fill();
      starPath(g, 0, 0, 40, 0.42, 8); g.fillStyle = dark; g.fill();
      starPath(g, 0, 0, 26, 0.45, 4); g.fillStyle = color; g.fill();
      g.restore();
      // label plate
      g.font = `400 ${label.length > 7 ? 72 : 92}px "Lilita One", "Kanit", "Arial Black", sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = dark; g.strokeText(label, 0, 112);
      g.fillStyle = color; g.fillText(label, 0, 112);
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,220,0.5)'; g.strokeText(label, -2, 108);
      // grunge specks
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'destination-out';
      let s = 1234 + label.length * 97;
      const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 260; i++) { g.globalAlpha = 0.35 + r() * 0.65; g.beginPath(); g.arc(r() * 420, r() * 300, 0.8 + r() * 3.2, 0, TAU); g.fill(); }
      for (let i = 0; i < 9; i++) { g.globalAlpha = 0.5; g.fillRect(r() * 420, r() * 300, 20 + r() * 70, 2 + r() * 3); }
    } catch (e) { /* */ }
    stampCache.set(key, c);
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.drawImage(c, -210, -150);
  ctx.restore();
}

// ------------------------------------------------------------------ vector glyph icons (fallbacks)
/** Simple ink glyphs for missing icon art: heart sword eye shield feather hourglass star skull flame sun plus. */
export function glyph(ctx, kind, x, y, s, color = INK, fill = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = color; ctx.fillStyle = fill || color;
  ctx.lineWidth = Math.max(2, s * 0.09);
  const k = s / 2;
  ctx.beginPath();
  switch (kind) {
    case 'logout':   // a door frame with an arrow leaving it (Options > Log Out)
      ctx.lineWidth = s * 0.11;
      ctx.moveTo(k * 0.1, -k * 0.9); ctx.lineTo(-k * 0.8, -k * 0.9); ctx.lineTo(-k * 0.8, k * 0.9); ctx.lineTo(k * 0.1, k * 0.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-k * 0.2, 0); ctx.lineTo(k * 0.9, 0); ctx.moveTo(k * 0.45, -k * 0.45); ctx.lineTo(k * 0.9, 0); ctx.lineTo(k * 0.45, k * 0.45); ctx.stroke(); break;
    case 'heart':
      ctx.moveTo(0, k * 0.8);
      ctx.bezierCurveTo(-k * 1.2, -k * 0.1, -k * 0.7, -k * 1.0, 0, -k * 0.45);
      ctx.bezierCurveTo(k * 0.7, -k * 1.0, k * 1.2, -k * 0.1, 0, k * 0.8);
      ctx.fill(); break;
    case 'sword':
      ctx.moveTo(-k * 0.75, k * 0.75); ctx.lineTo(k * 0.7, -k * 0.7); ctx.lineWidth = s * 0.16; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-k * 0.65, k * 0.25); ctx.lineTo(-k * 0.25, k * 0.65); ctx.lineWidth = s * 0.12; ctx.stroke();
      ctx.beginPath(); ctx.arc(-k * 0.82, k * 0.82, s * 0.08, 0, TAU); ctx.fill(); break;
    case 'eye':
      ctx.moveTo(-k, 0); ctx.quadraticCurveTo(0, -k * 0.95, k, 0); ctx.quadraticCurveTo(0, k * 0.95, -k, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, k * 0.36, 0, TAU); ctx.fill(); break;
    case 'shield':
      ctx.moveTo(0, -k * 0.9); ctx.lineTo(k * 0.8, -k * 0.55); ctx.quadraticCurveTo(k * 0.75, k * 0.45, 0, k * 0.95);
      ctx.quadraticCurveTo(-k * 0.75, k * 0.45, -k * 0.8, -k * 0.55); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -k * 0.5); ctx.lineTo(0, k * 0.55); ctx.moveTo(-k * 0.38, -k * 0.05); ctx.lineTo(k * 0.38, -k * 0.05);
      ctx.strokeStyle = fill ? color : PAPER; ctx.lineWidth = s * 0.08; ctx.stroke(); break;
    case 'feather':
      ctx.moveTo(k * 0.75, -k * 0.95); ctx.quadraticCurveTo(-k * 0.6, -k * 0.6, -k * 0.55, k * 0.55);
      ctx.quadraticCurveTo(k * 0.55, k * 0.35, k * 0.75, -k * 0.95); ctx.fill();
      ctx.beginPath(); ctx.moveTo(k * 0.6, -k * 0.75); ctx.lineTo(-k * 0.85, k * 0.95);
      ctx.strokeStyle = fill ? color : PAPER; ctx.lineWidth = s * 0.06; ctx.stroke(); break;
    case 'hourglass':
      ctx.moveTo(-k * 0.6, -k * 0.85); ctx.lineTo(k * 0.6, -k * 0.85); ctx.lineTo(0, 0); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-k * 0.6, k * 0.85); ctx.lineTo(k * 0.6, k * 0.85); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-k * 0.75, -k * 0.85); ctx.lineTo(k * 0.75, -k * 0.85); ctx.moveTo(-k * 0.75, k * 0.85); ctx.lineTo(k * 0.75, k * 0.85);
      ctx.lineWidth = s * 0.12; ctx.stroke(); break;
    case 'skull':
      ctx.arc(0, -k * 0.15, k * 0.7, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(k * 0.4, k * 0.75); ctx.lineTo(-k * 0.4, k * 0.75); ctx.closePath(); ctx.fill();
      ctx.fillStyle = fill ? color : PAPER;
      ctx.beginPath(); ctx.arc(-k * 0.28, -k * 0.1, k * 0.18, 0, TAU); ctx.arc(k * 0.28, -k * 0.1, k * 0.18, 0, TAU); ctx.fill(); break;
    case 'flame':
      ctx.moveTo(0, -k); ctx.bezierCurveTo(k * 0.9, -k * 0.2, k * 0.8, k * 0.9, 0, k * 0.9);
      ctx.bezierCurveTo(-k * 0.8, k * 0.9, -k * 0.9, 0, -k * 0.2, -k * 0.35); ctx.quadraticCurveTo(-k * 0.05, -k * 0.1, 0, -k); ctx.fill(); break;
    case 'sun':
      ctx.arc(0, 0, k * 0.45, 0, TAU); ctx.fill();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.moveTo(Math.cos(a) * k * 0.62, Math.sin(a) * k * 0.62); ctx.lineTo(Math.cos(a) * k * 0.95, Math.sin(a) * k * 0.95); }
      ctx.stroke(); break;
    case 'plus':
      ctx.moveTo(0, -k * 0.7); ctx.lineTo(0, k * 0.7); ctx.moveTo(-k * 0.7, 0); ctx.lineTo(k * 0.7, 0); ctx.lineWidth = s * 0.22; ctx.stroke(); break;
    case 'minus':
      ctx.moveTo(-k * 0.7, 0); ctx.lineTo(k * 0.7, 0); ctx.lineWidth = s * 0.22; ctx.stroke(); break;
    default:
      starPath(ctx, 0, 0, k * 0.95, 0.45, 5); ctx.fill();
  }
  ctx.restore();
}
/** Icon art fitted into a box, or a vector glyph fallback. */
export function icon(ctx, id, x, y, size, fallback = 'star', color = INK, opts = {}) {
  if (id && assets.has(id)) {
    const img = assets.img(id);
    const k = size / Math.max(img.width, img.height);
    const a = ctx.globalAlpha;
    if (opts.alpha != null) ctx.globalAlpha = a * opts.alpha;
    ctx.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k);
    ctx.globalAlpha = a;
    return true;
  }
  glyph(ctx, fallback, x, y, size * 0.8, color, opts.fill);
  return false;
}
/** Round skill medallion (lobby, results). Uses icons/<id> if present, else a colored disc with an initial. */
export function medallion(ctx, id, x, y, r, color, letter, opts = {}) {
  ctx.beginPath(); ctx.arc(x, y + 2, r + 4, 0, TAU); ctx.fillStyle = 'rgba(40,24,10,0.55)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r + 3, 0, TAU); ctx.fillStyle = '#3a2412'; ctx.fill();
  if (id && assets.has(id)) {
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    const img = assets.img(id); const k = (r * 2.1) / Math.max(1, Math.min(img.width, img.height));
    ctx.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k);
    ctx.restore();
  } else {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, shade(color, 0.55)); g.addColorStop(0.6, color); g.addColorStop(1, shade(color, -0.55));
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = g; ctx.fill();
    if (opts.glyph) glyph(ctx, opts.glyph, x, y, r * 1.15, '#fff8e0');
    else text(ctx, letter || '?', x, y + 1, { size: r * 1.15, color: '#fff8e0', stroke: '#2a1608', sw: 5 });
  }
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = opts.ring || '#e6cf96'; ctx.stroke();
}

// ------------------------------------------------------------------ pointer (kb1 mouse) helper
export class Pointer {
  constructor() { this.x = -1; this.y = -1; this.moved = false; this.click = false; }
  update() {
    const m = input.mouse || { x: -1, y: -1 };
    this.moved = (m.x !== this.x || m.y !== this.y) && this.x !== -1;
    this.x = m.x; this.y = m.y;
    this.click = !!input.menu('kb1').click;
    return this;
  }
  in(r) { return this.x >= r.x && this.x <= r.x + r.w && this.y >= r.y && this.y <= r.y + r.h; }
  /** index of the rect under the pointer, or -1 */
  pick(rects) { for (let i = 0; i < rects.length; i++) if (rects[i] && this.in(rects[i])) return i; return -1; }
}

/** Vertical/horizontal list navigation with sfx. Returns the new index. */
export function navList(game, sel, n, m, axis = 'y', wrap = true) {
  const prev = axis === 'y' ? m.up : m.left, next = axis === 'y' ? m.down : m.right;
  let s = sel;
  if (prev) s = wrap ? (s + n - 1) % n : Math.max(0, s - 1);
  if (next) s = wrap ? (s + 1) % n : Math.min(n - 1, s + 1);
  if (s !== sel) game.audio.sfx('ui_move');
  return s;
}

// ------------------------------------------------------------------ chunky menu list (title / pause)
/**
 * Draw a chunky menu. items [{label, color?, danger?}], sel index, layout {x, y, gap, align, w}. anim(i) -> 0..1 slide-in.
 * Returns hit rects for the pointer.
 */
export function chunkyMenu(ctx, items, sel, L, t, anim = null) {
  const rects = [];
  items.forEach((it, i) => {
    const k = anim ? anim(i) : 1;
    const isSel = i === sel;
    const y = L.y + i * L.gap;
    const off = (1 - k) * -420;
    const w = L.w || 520, h = L.h || 80;
    const cx = (L.align === 'left' ? L.x + w / 2 : L.x) + off;
    rects.push({ x: cx - w / 2, y: y - h / 2, w, h });
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha *= Math.min(1, k * 1.5);
    if (isSel) {
      const pulse = 1 + Math.sin(t * 5) * 0.015;
      ctx.save(); ctx.translate(cx, y); ctx.scale(pulse, pulse);
      glow(ctx, 0, 0, w * 0.62, it.danger ? '#ff5a3a' : '#ffb84a', 0.32);
      panel(ctx, -w / 2, -h / 2, w, h, 'wood', { seed: 5 + i });
      ctx.restore();
      chevron(ctx, cx - w / 2 - 26 + Math.sin(t * 7) * 5, y, 18, 'right', it.danger ? '#ff6a4a' : ORANGE);
      chevron(ctx, cx + w / 2 + 26 - Math.sin(t * 7) * 5, y, 18, 'left', it.danger ? '#ff6a4a' : ORANGE);
      chunky(ctx, it.label, cx, y + 2, L.selSize || 52, it.danger ? { gradient: ['#ffb6a0', '#ff4a32'] } : {});
    } else {
      cream(ctx, it.label, cx, y + 2, L.size || 42, { alpha: it.disabled ? 0.45 : 0.9, color: it.danger ? '#ffb0a0' : CREAM });
    }
    ctx.restore();
  });
  return rects;
}

// ------------------------------------------------------------------ controls chart (title + pause)
const CTRL_ROWS = [
  ['Move', ['W', 'A', 'S', 'D'], ['arrow:left', 'arrow:up', 'arrow:down', 'arrow:right'], ['LS', 'or', 'D-pad']],
  ['Aim', ['Mouse'], ['~auto-aim'], ['RS']],
  ['Attack (hold)', ['J', '/', 'LMB'], ['Num1', '/', ','], ['pad:X', '/', 'RT']],
  ['Skill', ['RMB'], ['Num2', '/', '.'], ['pad:B']],
  ['Ultimate', ['Q', '/', 'L'], ['Num3', '/', 'key:/'], ['pad:Y', '/', 'LT']],
  ['Dash', ['Space', '/', 'Shift'], ['Num0', '/', 'RShift'], ['pad:A']],
  ['Capture flag / Revive (hold)', ['E'], ['NumEnt', '/', 'RCtrl'], ['RB', '/', 'LB']],
  ['Pause', ['Esc'], ['Esc'], ['Start']],
  ['Menu OK / Back', ['Enter', '·', 'Esc'], ['NumEnt', '·', 'Num.'], ['pad:A', '·', 'pad:B']],
];
/** Parchment controls chart for Keyboard 1 / Keyboard 2 / Gamepad. (x,y) = top-left. */
export function controlsChart(ctx, x, y, w, h, opts = {}) {
  panel(ctx, x, y, w, h, 'parchment', { seed: 61 });
  const cx = x + w / 2;
  chunky(ctx, 'CONTROLS', cx, y + 64, 66);
  text(ctx, `1-${MAX_PARTY} heroes  ·  2 keyboards + up to 4 gamepads (hero allies fill the rest)  ·  join in the Loadouts screen`, cx, y + 118, { size: 24, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 });
  const col0 = x + 70, colW = (w - 140 - 300) / 3;
  const top = y + 175, rowH = Math.min(64, (h - 260) / CTRL_ROWS.length);
  const heads = [['Keyboard 1', PLAYER_COLORS[0]], ['Keyboard 2', PLAYER_COLORS[1]], ['Gamepad', PLAYER_COLORS[2]]];
  heads.forEach(([label, col], j) => {
    const hx = col0 + 300 + colW * j + colW / 2;
    ctx.fillStyle = rgba(col, 0.9); roundRect(ctx, hx - 110, top - 24, 220, 46, 10); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#2a1608'; ctx.stroke();
    text(ctx, label, hx, top, { size: 28, color: '#fff', stroke: '#1a0d06', sw: 5 });
  });
  CTRL_ROWS.forEach((row, i) => {
    const ry = top + 54 + i * rowH;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(120,80,30,0.10)'; ctx.fillRect(col0 - 20, ry - rowH / 2, w - 100, rowH); }
    ink(ctx, row[0], col0, ry, 27, { align: 'left' });
    for (let j = 0; j < 3; j++) {
      const toks = row[j + 1];
      const mx = col0 + 300 + colW * j + colW / 2;
      if (toks.length === 1 && toks[0].startsWith('~')) { ink(ctx, toks[0].slice(1), mx, ry, 24, { italic: true, color: INK_SOFT }); continue; }
      const fixed = toks.map((tk) => (tk.startsWith('~') ? 'auto' : tk));
      drawKeys(ctx, fixed, mx, ry, 24, 'center');
    }
  });
  if (opts.footer !== false) {
    text(ctx, 'Hold Interact next to a flag to CAPTURE it, or next to a fallen friend to LIFT them up!', cx, y + h - 46,
      { size: 25, font: 'body', weight: 800, color: '#8a2a10', sw: 0, maxWidth: w - 120 });
  }
}
