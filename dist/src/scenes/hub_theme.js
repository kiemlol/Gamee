// V4 camp themes in the hub (GDD_V4 §6): ambient particles per theme (petals, sakura, leaves, sparkles, sprinkles,
// spores, bubbles, confetti) and the in-camp THEME picker (T / the "Camp Theme" pill). Catalog: src/data/hub_themes.js.
// Cosmetic only (Math.random is fine here). Used by src/scenes/hub.js.
import { W, H } from '../core/engine.js';
import { createCanvas } from '../core/env.js';   // camp petal sprites (bitSprite)
import { assets } from '../core/assets.js';
import { text, drawCover, glow, roundRect, rgba, panel, measure } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { HUB_THEMES, THEME_ORDER, themeOf, themeBg, themeReady, themeLocked, themeList } from '../data/hub_themes.js';
import { assets as _assets } from '../core/assets.js';
import { chunky, ink, glyph, INK_SOFT } from './screens_ui.js';
import { backButton } from './hub_items.js';
import { T as descT } from './codex_text.js';   // descriptions: Thai in Thai mode (labels stay English)

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ ambient particles
export class Ambient {
  /** opts.lights = false skips the V5.1 festive garlands (e.g. a menu backdrop). */
  constructor(theme, opts = {}) { this.parts = []; this.acc = 0; this.time = 0; this.opts = opts; this.setTheme(theme); }
  setTheme(theme) {
    this.theme = themeOf(theme && theme.id ? theme.id : theme);
    this.cfg = this.theme.ambient || { kind: 'fireflies' };
    this.parts.length = 0;
    // pre-fill so the camp does not start empty
    if (this.cfg.kind !== 'fireflies') for (let i = 0; i < Math.round((this.cfg.rate || 8) * 5); i++) this.spawn(true);
  }
  spawn(anywhere = false) {
    const c = this.cfg, k = c.kind, cols = c.colors || ['#ffffff'], sz = c.size || 1;
    const p = { kind: k, color: cols[(Math.random() * cols.length) | 0], t: 0, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 3,
      ph: Math.random() * TAU, size: sz * (0.7 + Math.random() * 0.6) };
    if (k === 'bubbles' || k === 'spores' || k === 'sparkles') {
      p.x = Math.random() * W; p.y = anywhere ? Math.random() * H : H + 20;
      p.vx = (Math.random() - 0.5) * 20; p.vy = -(k === 'bubbles' ? 40 + Math.random() * 40 : 14 + Math.random() * 26);
      if (k === 'sparkles') { p.y = anywhere ? Math.random() * H : 60 + Math.random() * (H - 200); p.vy = -6 - Math.random() * 10; p.life = 1.4 + Math.random() * 2.2; }
      else p.life = 9 + Math.random() * 6;
    } else {
      // falling things drift from the top / top-left with the breeze
      p.x = anywhere ? Math.random() * W : -40 + Math.random() * (W + 300);
      p.y = anywhere ? Math.random() * H : -30 - Math.random() * 60;
      p.vx = -20 - Math.random() * 45 + (k === 'confetti' || k === 'sprinkles' ? 30 : 0); p.vy = 38 + Math.random() * 42;
      if (k === 'leaves') { p.vy = 55 + Math.random() * 45; p.vr = (Math.random() - 0.5) * 5; }
      if (k === 'snow') { p.vx = -10 - Math.random() * 20; p.vy = 34 + Math.random() * 40; }
      p.life = 40;
    }
    this.parts.push(p);
  }
  update(dt) {
    const c = this.cfg;
    this.time += dt;
    if (c.kind === 'fireflies') return;
    this.acc += dt * (c.rate || 8);
    while (this.acc >= 1) { this.acc -= 1; if (this.parts.length < 160) this.spawn(false); }
    for (const p of this.parts) {
      p.t += dt;
      p.x += (p.vx + Math.sin(p.t * 1.7 + p.ph) * (p.kind === 'bubbles' ? 18 : 34)) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.parts = this.parts.filter((p) => p.t < p.life && p.y < H + 40 && p.y > -120 && p.x > -120 && p.x < W + 120);
  }
  render(ctx) {
    if (this.theme.lights && this.opts.lights !== false) festiveLights(ctx, this.theme.lights, this.time);
    if (!this.parts.length) return;
    ctx.save();
    for (const p of this.parts) {
      const fade = Math.min(1, p.t / 0.6) * Math.min(1, (p.life - p.t) / 0.8);
      if (fade <= 0) continue;
      ctx.globalAlpha = fade;
      drawBit(ctx, p);
    }
    ctx.restore();
  }
}
// ------------------------------------------------------------------ V5.1 festive lights (Christmas camp)
/** Bulb garlands swagging across the top of the camp + twinkling fairy lights on the painted pine trees. */
const GLINTS = (() => {
  let a = 1234567;
  const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  const out = [];
  for (let i = 0; i < 26; i++) out.push({ x: 20 + r() * 300, y: 560 + r() * 460, ph: r() * TAU, c: i });
  for (let i = 0; i < 26; i++) out.push({ x: 1600 + r() * 300, y: 300 + r() * 720, ph: r() * TAU, c: i + 1 });
  for (let i = 0; i < 10; i++) out.push({ x: 940 + r() * 380, y: 4 + r() * 110, ph: r() * TAU, c: i + 2 });
  return out;
})();
export function festiveLights(ctx, cfg, t) {
  const cols = (cfg && cfg.colors) || ['#ff3a3a', '#ffd23f', '#3ad06a', '#4aa8ff'];
  ctx.save();
  for (const gl of GLINTS) {
    const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.2 + gl.ph));
    const col = cols[gl.c % cols.length];
    glow(ctx, gl.x, gl.y, 16, col, 0.45 * a);
    ctx.globalAlpha = 0.85 * a; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(gl.x, gl.y, 2.2, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  const swags = [[-40, 470, 58], [430, 980, 74], [940, 1500, 74], [1460, 1960, 58]];
  let k = 0;
  for (const [x0, x1, sag] of swags) {
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(24,44,28,0.95)';
    ctx.beginPath(); ctx.moveTo(x0, 2); ctx.quadraticCurveTo((x0 + x1) / 2, 2 + sag * 2, x1, 2); ctx.stroke();
    const n = Math.max(4, Math.round((x1 - x0) / 44));
    for (let i = 1; i < n; i++, k++) {
      const u = i / n, x = x0 + (x1 - x0) * u, y = 2 + 4 * u * (1 - u) * sag;
      const col = cols[k % cols.length], a = 0.55 + 0.45 * Math.sin(t * 3 + k * 1.7);
      glow(ctx, x, y + 11, 26, col, 0.55 * a);
      ctx.fillStyle = '#2a3a2a'; ctx.fillRect(x - 3, y, 6, 5);
      ctx.fillStyle = col; ctx.globalAlpha = 0.65 + 0.35 * a;
      ctx.beginPath(); ctx.ellipse(x, y + 11, 5.5, 8, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.8 * a; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - 1.8, y + 8, 1.8, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

// camp petals / leaves baked once per colour at size 1 (3x pixels): {c, hw, hh} = canvas + half size in size-1 units
const BITS = new Map();
function bitSprite(kind, color) {
  const key = kind + color; if (BITS.has(key)) return BITS.get(key);
  let r = null;
  try {
    const K = 3, hw = kind === 'leaves' ? 10 : kind === 'sakura' ? 8 : 7, hh = kind === 'leaves' ? 5 : kind === 'sakura' ? 8 : 4.4;
    const c = createCanvas(Math.ceil(hw * 2 * K), Math.ceil(hh * 2 * K)), g = c && c.getContext('2d');
    if (g) {
      g.scale(K, K); g.translate(hw, hh); g.fillStyle = color; g.beginPath();
      if (kind === 'sakura') { g.moveTo(0, -7); g.quadraticCurveTo(7, -3, 2, 7); g.lineTo(0, 4); g.lineTo(-2, 7); g.quadraticCurveTo(-7, -3, 0, -7); }
      else if (kind === 'petals') g.ellipse(0, 0, 6, 3.4, 0, 0, TAU);
      else { g.moveTo(-9, 0); g.quadraticCurveTo(0, -7, 9, 0); g.quadraticCurveTo(0, 7, -9, 0); }
      g.fill();
      if (kind === 'leaves') { g.strokeStyle = 'rgba(80,30,10,0.55)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.stroke(); }
      else { g.lineWidth = 1; g.strokeStyle = 'rgba(120,40,70,0.25)'; g.stroke(); }
      r = { c, hw, hh };
    }
  } catch (e) { r = null; }
  if (BITS.size > 120) BITS.clear();
  BITS.set(key, r);
  return r;
}
function drawBit(ctx, p) {
  const s = p.size;
  ctx.save(); ctx.translate(p.x, p.y);
  switch (p.kind) {
    case 'petals':
    case 'sakura': {
      ctx.rotate(p.rot); ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.t * 3 + p.ph)));
      const B = bitSprite(p.kind, p.color);   // baked once per colour (2026-11-07 phone perf: the notched petal was a 2-pass stencil fill, ~90 a frame)
      if (B) { ctx.drawImage(B.c, -B.hw * s, -B.hh * s, B.hw * 2 * s, B.hh * 2 * s); break; }
      ctx.fillStyle = p.color; ctx.beginPath();
      if (p.kind === 'sakura') { ctx.moveTo(0, -7 * s); ctx.quadraticCurveTo(7 * s, -3 * s, 2 * s, 7 * s); ctx.lineTo(0, 4 * s); ctx.lineTo(-2 * s, 7 * s); ctx.quadraticCurveTo(-7 * s, -3 * s, 0, -7 * s); }
      else ctx.ellipse(0, 0, 6 * s, 3.4 * s, 0, 0, TAU);
      ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(120,40,70,0.25)'; ctx.stroke();
      break;
    }
    case 'leaves': {
      ctx.rotate(p.rot); ctx.scale(1, 0.5 + 0.5 * Math.abs(Math.sin(p.t * 2.4 + p.ph)));
      const B = bitSprite('leaves', p.color);
      if (B) { ctx.drawImage(B.c, -B.hw * s, -B.hh * s, B.hw * 2 * s, B.hh * 2 * s); break; }
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(-9 * s, 0); ctx.quadraticCurveTo(0, -7 * s, 9 * s, 0); ctx.quadraticCurveTo(0, 7 * s, -9 * s, 0); ctx.fill();
      ctx.strokeStyle = 'rgba(80,30,10,0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-8 * s, 0); ctx.lineTo(8 * s, 0); ctx.stroke();
      break;
    }
    case 'sparkles': {
      const k = 0.5 + 0.5 * Math.sin(p.t * 6 + p.ph);
      glow(ctx, 0, 0, 16 * s, p.color, 0.35 * k);
      ctx.fillStyle = rgba('#ffffff', 0.9); ctx.rotate(p.rot * 0.2);
      const r = (4 + 4 * k) * s;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.22, -r * 0.22); ctx.lineTo(r, 0); ctx.lineTo(r * 0.22, r * 0.22); ctx.lineTo(0, r); ctx.lineTo(-r * 0.22, r * 0.22); ctx.lineTo(-r, 0); ctx.lineTo(-r * 0.22, -r * 0.22); ctx.closePath();
      ctx.fill(); ctx.fillStyle = rgba(p.color, 0.8); ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, TAU); ctx.fill();
      break;
    }
    case 'sprinkles':
    case 'confetti': {
      ctx.rotate(p.rot); ctx.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(p.t * 4 + p.ph)));
      ctx.fillStyle = p.color;
      if (p.kind === 'sprinkles') { roundRect(ctx, -6 * s, -2 * s, 12 * s, 4 * s, 2 * s); ctx.fill(); }
      else ctx.fillRect(-5 * s, -3.5 * s, 10 * s, 7 * s);
      break;
    }
    case 'snow': {
      glow(ctx, 0, 0, 9 * s, '#ffffff', 0.3);
      ctx.fillStyle = rgba(p.color, 0.95); ctx.beginPath(); ctx.arc(0, 0, 2.8 * s, 0, TAU); ctx.fill();
      break;
    }
    case 'spores': {
      glow(ctx, 0, 0, 14 * s, p.color, 0.45);
      ctx.fillStyle = rgba(p.color, 0.9); ctx.beginPath(); ctx.arc(0, 0, 2.6 * s, 0, TAU); ctx.fill();
      break;
    }
    case 'bubbles': {
      const r = 7 * s;
      ctx.strokeStyle = rgba('#ffffff', 0.75); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba(p.color, 0.18); ctx.fill();
      ctx.fillStyle = rgba('#ffffff', 0.85); ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.22, 0, TAU); ctx.fill();
      break;
    }
    default:
  }
  ctx.restore();
}

// ------------------------------------------------------------------ theme thumbnail + picker
/** A theme preview card image: the background art (cover-cropped) or the theme's two swatch colours. */
export function drawThemeThumb(ctx, theme, x, y, w, h, t = 0) {
  const th = themeOf(theme && theme.id ? theme.id : theme);
  ctx.save();
  roundRect(ctx, x, y, w, h, 12); ctx.clip();
  if (themeReady(th, (id) => assets.has(id))) drawCover(ctx, th.bg, x, y, w, h, { zoom: 1.15 });
  else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, th.swatch ? th.swatch[0] : '#5a8a3a'); g.addColorStop(1, th.swatch ? th.swatch[1] : '#c8a050');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    text(ctx, 'Art coming soon', x + w / 2, y + h / 2, { size: 18, font: 'body', weight: 800, color: '#fff8e0', stroke: '#2a1406', sw: 4 });
  }
  if (!th.bright) { ctx.fillStyle = 'rgba(20,10,40,0.28)'; ctx.fillRect(x, y, w, h); }
  // a tiny campfire marker so it reads as "the camp"
  glow(ctx, x + w / 2, y + h * 0.55, w * 0.18, '#ffb060', th.bright ? 0.35 : 0.6 + Math.sin(t * 6) * 0.05);
  ctx.restore();
}

/** In-hub overlay listing every theme (live preview on the camp behind it). */
export class ThemePicker {
  /** profile: V5.1 locked themes (Battle Pass) show a padlock and cannot be applied (update returns 'locked'). */
  constructor(current, profile = null) {
    this.t = 0; this.rects = []; this.closeR = null; this.profile = profile; this.shakeT = 0;
    this.list = themeList(profile);   // hidden festival camps appear only once owned
    this.start = current; this.sel = Math.max(0, this.list.indexOf(current));
  }
  locked(id = this.id()) { return themeLocked(this.profile, id); }
  lockHint(id = this.id()) { return (HUB_THEMES[id] && HUB_THEMES[id].lockHint) || 'Battle Pass'; }
  id() { return this.list[this.sel]; }
  /** m = input.menuAny(), p = Pointer state. -> 'apply' | 'cancel' | 'move' | null */
  update(dt, m, p) {
    this.t += dt;
    const n = this.list.length, C = 4;
    let s = this.sel;
    if (m.left) s = (s + n - 1) % n;
    if (m.right) s = (s + 1) % n;
    if (m.up) s = s - C >= 0 ? s - C : s;
    if (m.down) s = Math.min(n - 1, s + C);
    if (p.moved) { const k = p.pick(this.rects); if (k >= 0) s = k; }
    let res = null;
    if (s !== this.sel) { this.sel = s; res = 'move'; }
    if (m.back || (p.click && this.closeR && p.in(this.closeR))) return 'cancel';
    this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.t > 0.12 && (m.confirm || (p.click && p.pick(this.rects) >= 0))) {
      if (p.click) this.sel = p.pick(this.rects);
      if (this.locked()) { this.shakeT = 0.4; return 'locked'; }
      return 'apply';
    }
    return res;
  }
  render(ctx, t, ptr) {
    const k = easeOutBack(clamp(this.t / 0.25, 0, 1));
    ctx.fillStyle = `rgba(6,3,8,${0.45 * Math.min(1, this.t * 5)})`; ctx.fillRect(0, 0, W, H);
    const pw = 1500, ph = 820, px = W / 2 - pw / 2, py = 120;
    ctx.save(); ctx.translate(W / 2, py + ph / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -(py + ph / 2));
    panel(ctx, px, py, pw, ph, 'parchment', { seed: 71 });
    chunky(ctx, 'CAMP THEME', W / 2, py + 56, 56);
    ink(ctx, 'The campfire and every station stay where they are — only the scenery changes.', W / 2, py + 104, 22, { italic: true, color: INK_SOFT });
    this.closeR = backButton(ctx, px + pw - 44, py + 44, 32, ptr && ptr.in({ x: px + pw - 80, y: py + 8, w: 72, h: 72 }));
    const C = 4, cw = 330, ch = 186, gx = 22, gy = 34;
    const x0 = W / 2 - (C * cw + (C - 1) * gx) / 2, y0 = py + 140;
    this.rects = [];
    this.list.forEach((id, i) => {
      const th = HUB_THEMES[id], c = i % C, r = Math.floor(i / C);
      const x = x0 + c * (cw + gx), y = y0 + r * (ch + gy), sel = i === this.sel;
      this.rects.push({ x, y, w: cw, h: ch });
      if (sel) glow(ctx, x + cw / 2, y + ch / 2, cw * 0.7, '#ffd23f', 0.4);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, x + 5, y + 6, cw, ch, 14); ctx.fill();
      drawThemeThumb(ctx, th, x, y, cw, ch - 44, t);
      ctx.fillStyle = sel ? '#5a3010' : 'rgba(40,24,14,0.92)'; roundRect(ctx, x, y + ch - 48, cw, 48, 12); ctx.fill();
      text(ctx, th.name, x + cw / 2, y + ch - 24, { size: 26, color: sel ? '#ffe27a' : '#f6ead0', stroke: '#1a0d06', sw: 4, maxWidth: cw - 70 });
      ctx.lineWidth = sel ? 5 : 2.5; ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(90,58,28,0.6)'; roundRect(ctx, x, y, cw, ch, 14); ctx.stroke();
      if (id === this.start) {
        ctx.fillStyle = '#2e9447'; roundRect(ctx, x + 10, y + 10, 104, 30, 15); ctx.fill();
        text(ctx, 'CURRENT', x + 62, y + 26, { size: 17, color: '#fff8e0', sw: 0 });
      }
      if (th.bright) glyph(ctx, 'sun', x + cw - 26, y + 26, 26, '#ffd23f');
      if (this.locked(id)) {   // V5.1 Battle Pass theme
        ctx.save(); if (sel && this.shakeT > 0) ctx.translate(Math.sin(t * 60) * 8 * this.shakeT, 0);
        ctx.fillStyle = 'rgba(10,6,16,0.5)'; roundRect(ctx, x, y, cw, ch - 48, 14); ctx.fill();
        if (_assets.has('icons/hero_lock')) { const img = _assets.img('icons/hero_lock'), kk = 64 / Math.max(img.width, img.height); ctx.drawImage(img, x + cw / 2 - img.width * kk / 2, y + 48 - img.height * kk / 2, img.width * kk, img.height * kk); }
        ctx.fillStyle = 'rgba(90,20,120,0.92)'; roundRect(ctx, x + 18, y + ch - 92, cw - 36, 34, 17); ctx.fill();
        text(ctx, th.lockHint || 'Locked', x + cw / 2, y + ch - 75, { size: 18, font: 'body', weight: 800, color: '#f0d8ff', sw: 0, maxWidth: cw - 50 });
        ctx.restore();
      }
    });
    const th = HUB_THEMES[this.id()];
    const desc = this.locked() ? `${descT(th.desc || '')}  —  Unlock: ${th.lockHint || 'Battle Pass'}` : descT(th.desc || '');
    const dy = y0 + 3 * (ch + gy) - 6;
    text(ctx, desc, W / 2, dy, { size: 24, font: 'body', weight: 800, italic: true, color: '#5a3a1c', sw: 0, maxWidth: pw - 120 });
    void measure;
    ctx.restore();
  }
}

export { themeOf, themeBg, themeReady, THEME_ORDER, HUB_THEMES };
