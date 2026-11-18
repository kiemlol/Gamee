// Pooled particle system. emit(preset,x,y,opts) spawns the preset's default count; burst(preset,x,y,n,opts) spawns
// exactly n (scaled down automatically when the pool is busy). World space (or screen space for menu scenes).
// Additive presets glow and are drawn after lighting (renderOver); smoke/dust/debris/goo/confetti are lit normally
// (renderUnder). All looks come from small sprites cached once per (shape, color) — no per-frame allocations.
// Quality (core/quality.js): Q.particles scales every emission (stochastic rounding), Q.maxParticles is a hard cap on
// live particles, additive particles fade with Q.fxA, and particles outside `this.view` (world rect set by
// world.render) are skipped when drawing.
import { starPath, parseColor, shade } from './render.js';
import { createCanvas } from './env.js';
import { Q } from './quality.js';

const TAU = Math.PI * 2;
const MAX = 2400;
// Particles draw their spread / colour / spin from the Math.random captured at load (like core/audio.js), never from a
// seeded stream swapped in later: how many particles a client spawns depends on its graphics options (Q.particles,
// the pool cap), so drawing from a fight's seeded stream would let them shift the fight (PvP lockstep / replays,
// game/pvp.js - user 2026-10-20).
const rnd = Math.random;

// [min,max] helpers
const R = (a) => (Array.isArray(a) ? a[0] + rnd() * (a[1] - a[0]) : a);

const CONFETTI = ['#ff4d4d', '#3fa9ff', '#4ee36a', '#ffd23f', '#ffffff', '#ff8ad8', '#b07aff'];

export const PRESETS = {
  spark: { n: 8, life: [0.16, 0.38], speed: [300, 720], size: [2.4, 4.2], size1: 0.35, colors: ['#fff6c8', '#ffd85a', '#ffffff'], shape: 'streak', add: true, drag: 5.5 },
  hit: { n: 9, life: [0.13, 0.3], speed: [220, 620], size: [2.8, 5], size1: 0.25, colors: ['#ffffff', '#fff2b0', '#ffd24d'], shape: 'streak', add: true, drag: 7, flare: { color: '#fff1c2', size: 30 } },
  ember: { n: 6, life: [0.7, 1.6], speed: [15, 70], size: [2, 3.8], size1: 0.25, colors: ['#ffb347', '#ff7a2a', '#ffd36b'], shape: 'hot', add: true, drag: 1.2, rise: 55, wobble: 2.5, twinkle: 0.4 },
  smoke: { n: 5, life: [0.7, 1.3], speed: [20, 75], size: [16, 28], size1: 2.4, colors: ['#2c2438', '#3b3149', '#241d2e'], shape: 'puff', alpha: 0.55, drag: 2, rise: 26 },
  dust: { n: 5, life: [0.3, 0.65], speed: [40, 130], size: [8, 14], size1: 2.2, colors: ['#b9a68c', '#9c8b74', '#cdbfa6'], shape: 'puff', alpha: 0.42, drag: 5, rise: 8 },
  magic: { n: 8, life: [0.5, 1.0], speed: [40, 190], size: [4, 8], size1: 0.25, colors: ['#c38bff', '#8f6bff', '#e6d2ff', '#7fb8ff'], shape: 'twinkle', add: true, drag: 2.5, rise: 40, twinkle: 1 },
  heal: { n: 8, life: [0.7, 1.2], speed: [20, 90], size: [6, 10], size1: 0.55, colors: ['#7dff8a', '#c8ffc0', '#3fe36a'], shape: 'plus', add: true, drag: 2, rise: 85, wobble: 1.5 },
  ice: { n: 9, life: [0.35, 0.75], speed: [140, 440], size: [5, 10], size1: 0.45, colors: ['#c6f6ff', '#7fd8ff', '#ffffff'], shape: 'shard', add: true, drag: 4, spin: 9, sub: { preset: 'frost', frac: 0.35 } },
  frost: { n: 4, life: [0.5, 0.9], speed: [10, 50], size: [10, 18], size1: 1.8, colors: ['#9fe4ff', '#d8f6ff'], shape: 'soft', add: true, alpha: 0.35, drag: 2, rise: 12 },
  fire: { n: 9, life: [0.3, 0.7], speed: [40, 200], size: [8, 15], size1: 0.2, colors: ['#ffd25a', '#ff8a2a', '#ff4d1a'], ramp: ['#fff2b0', '#ffc23a', '#ff7a1e', '#d9361a'], shape: 'hot', add: true, drag: 3, rise: 125, wobble: 1 },
  holy: { n: 10, life: [0.45, 0.95], speed: [60, 240], size: [4, 8], size1: 0.25, colors: ['#fff3b0', '#ffd84d', '#ffffff'], shape: 'twinkle', add: true, drag: 3, rise: 30, twinkle: 1, sub: { preset: 'ray', frac: 0.25 } },
  ray: { n: 3, life: [0.5, 0.9], speed: [0, 20], size: [5, 9], size1: 1, colors: ['#fff3b0', '#ffe27a'], shape: 'ray', add: true, alpha: 0.7, drag: 2, rise: 40, fadeIn: true },
  shadow: { n: 6, life: [0.6, 1.1], speed: [20, 90], size: [12, 22], size1: 1.9, colors: ['#2a0f40', '#4a1f6a', '#160820'], shape: 'puff', alpha: 0.78, drag: 2, rise: 34, wobble: 3, sub: { preset: 'void', frac: 0.6 } },
  void: { n: 4, life: [0.4, 0.9], speed: [20, 110], size: [2, 3.6], size1: 0.3, colors: ['#b07aff', '#7b4dff', '#d6b8ff'], shape: 'hot', add: true, drag: 2.5, rise: 50, wobble: 2 },
  confetti: { n: 36, life: [2.2, 3.4], speed: [80, 320], size: [6, 10], size1: 1, colors: CONFETTI, shape: 'confetti', drag: 1.2, vz: [380, 760], grav: 760, term: 130, sway: 40, spin: 7, through: true },
  // V2 biome weather (world.js ambient): drifting snowflakes, wind-blown sand grains
  snowflake: { n: 1, life: [3.2, 5.0], speed: [0, 12], size: [2.2, 4.8], size1: 0.85, colors: ['#ffffff', '#eef8ff', '#d4ecff'], shape: 'soft', alpha: 0.85, drag: 0.1, wobble: 20, fadeIn: true },
  sandgrain: { n: 1, life: [1.0, 1.9], speed: [0, 14], size: [1.4, 2.8], size1: 1, colors: ['#f6dca4', '#e6bf7e', '#fff2cf'], shape: 'streak', alpha: 0.75, drag: 0.05, wobble: 5, fadeIn: true },
  mote: { n: 1, life: [2.2, 4.2], speed: [5, 25], size: [1.6, 3.4], size1: 1, colors: ['#fff1a8', '#ffe07a', '#bfefff'], shape: 'hot', add: true, drag: 0.2, rise: 12, wobble: 14, fadeIn: true, twinkle: 0.5 },
  blood_goo: { n: 8, life: [0.6, 1.0], speed: [60, 240], size: [4, 8], size1: 0.85, colors: ['#5d9a2c', '#7ab83a', '#3e6e1e'], shape: 'goo', drag: 1.5, vz: [140, 360], grav: 1000 },
  debris: { n: 8, life: [0.7, 1.2], speed: [80, 300], size: [4, 9], size1: 0.85, colors: ['#6b5a48', '#8a7a64', '#4a3f34'], shape: 'chunk', drag: 1.5, vz: [180, 460], grav: 1200, spin: 10, bounce: 0.3 },
  note: { n: 3, life: [0.8, 1.3], speed: [20, 60], size: [20, 28], size1: 0.9, colors: ['#ffe14d', '#ff8ad8', '#7fdcff', '#9dff8a'], shape: 'note', drag: 1, rise: 70, wobble: 3 },
  flare: { n: 1, life: [0.12, 0.17], speed: [0, 0], size: [26, 34], size1: 1, colors: ['#fff1c2'], shape: 'flare', add: true },
};

// ------------------------------------------------------------------ sprite cache (built once per shape+color)
const SPR = new Map();
function rgbaS(c, a) { const [r, g, b] = parseColor(c); return `rgba(${r | 0},${g | 0},${b | 0},${a})`; }
function radial(g, cx, cy, r, stops) {
  const grd = g.createRadialGradient(cx, cy, 0, cx, cy, r);
  for (const [o, c] of stops) grd.addColorStop(o, c);
  return grd;
}
function buildSprite(kind, color) {
  const big = kind === 'flare' || kind === 'note';
  const w = kind === 'streak' ? 64 : kind === 'ray' ? 16 : big ? 96 : 64;
  const h = kind === 'streak' ? 16 : kind === 'ray' ? 128 : w;
  const c = createCanvas(w, h);
  if (!c) return null;
  const g = c.getContext('2d');
  const cx = w / 2, cy = h / 2;
  try {
    switch (kind) {
      case 'goo': case 'goo_l': {
        // blob + highlight (was two ellipse fills per particle per frame)
        const flat = kind === 'goo_l';
        g.fillStyle = color;
        g.beginPath(); g.ellipse(cx, cy, w * 0.46, flat ? h * 0.17 : h * 0.42, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.4)';
        g.beginPath(); g.ellipse(cx - w * 0.1, cy - (flat ? h * 0.04 : h * 0.15), w * 0.1, flat ? h * 0.06 : h * 0.09, 0, 0, TAU); g.fill();
        break;
      }
      case 'hot':
        g.fillStyle = radial(g, cx, cy, cx, [[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(255,255,250,0.95)'], [0.24, rgbaS(color, 1)], [0.46, rgbaS(color, 0.34)], [1, rgbaS(color, 0)]]);
        g.fillRect(0, 0, w, h); break;
      case 'soft':
        g.fillStyle = radial(g, cx, cy, cx, [[0, rgbaS(color, 1)], [0.35, rgbaS(color, 0.5)], [1, rgbaS(color, 0)]]);
        g.fillRect(0, 0, w, h); break;
      case 'puff': {
        const blobs = [[0, 0, 0.62], [-0.22, 0.08, 0.42], [0.24, 0.1, 0.44], [0.06, -0.2, 0.42], [-0.08, 0.22, 0.36]];
        for (const [ox, oy, rr] of blobs) {
          const x = cx + ox * w, y = cy + oy * h, r = rr * w * 0.8;
          g.fillStyle = radial(g, x, y, r, [[0, rgbaS(color, 0.62)], [0.55, rgbaS(color, 0.38)], [1, rgbaS(color, 0)]]);
          g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        }
        break;
      }
      case 'twinkle': {
        g.fillStyle = radial(g, cx, cy, cx, [[0, rgbaS(color, 0.55)], [0.3, rgbaS(color, 0.18)], [1, rgbaS(color, 0)]]);
        g.fillRect(0, 0, w, h);
        g.fillStyle = rgbaS(color, 1);
        starPath(g, cx, cy, cx * 0.95, 0.16, 4, 0); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.95)';
        starPath(g, cx, cy, cx * 0.55, 0.2, 4, 0); g.fill();
        break;
      }
      case 'streak': {
        const lg = g.createLinearGradient(0, 0, w, 0);
        lg.addColorStop(0, rgbaS(color, 0)); lg.addColorStop(0.6, rgbaS(color, 0.75)); lg.addColorStop(1, rgbaS(color, 1));
        g.fillStyle = lg;
        g.beginPath(); g.moveTo(0, cy); g.quadraticCurveTo(w * 0.7, 0, w - 2, cy); g.quadraticCurveTo(w * 0.7, h, 0, cy); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.95)';
        g.beginPath(); g.ellipse(w * 0.8, cy, w * 0.17, h * 0.17, 0, 0, TAU); g.fill();
        break;
      }
      case 'shard': {
        g.fillStyle = radial(g, cx, cy, cx, [[0, rgbaS(color, 0.4)], [1, rgbaS(color, 0)]]);
        g.fillRect(0, 0, w, h);
        const lg = g.createLinearGradient(cx - 8, 0, cx + 8, 0);
        lg.addColorStop(0, rgbaS(color, 0.95)); lg.addColorStop(0.5, 'rgba(255,255,255,1)'); lg.addColorStop(1, rgbaS(shade(color, -0.25), 0.95));
        g.fillStyle = lg;
        g.beginPath(); g.moveTo(cx, 4); g.lineTo(cx + 8, cy); g.lineTo(cx, h - 4); g.lineTo(cx - 8, cy); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.5; g.stroke();
        break;
      }
      case 'plus': {
        g.fillStyle = radial(g, cx, cy, cx, [[0, rgbaS(color, 0.5)], [1, rgbaS(color, 0)]]);
        g.fillRect(0, 0, w, h);
        const a = w * 0.36, b = w * 0.12;
        g.fillStyle = rgbaS(color, 1);
        g.fillRect(cx - a, cy - b, a * 2, b * 2); g.fillRect(cx - b, cy - a, b * 2, a * 2);
        g.fillStyle = 'rgba(255,255,255,0.95)';
        g.fillRect(cx - a * 0.7, cy - b * 0.45, a * 1.4, b * 0.9); g.fillRect(cx - b * 0.45, cy - a * 0.7, b * 0.9, a * 1.4);
        break;
      }
      case 'flare': {
        g.fillStyle = radial(g, cx, cy, cx, [[0, rgbaS(color, 0.9)], [0.22, rgbaS(color, 0.3)], [1, rgbaS(color, 0)]]);
        g.fillRect(0, 0, w, h);
        g.fillStyle = rgbaS(color, 0.9);
        starPath(g, cx, cy, cx * 0.98, 0.09, 4, 0); g.fill();
        g.fillStyle = 'rgba(255,255,255,1)';
        starPath(g, cx, cy, cx * 0.7, 0.1, 4, 0); g.fill();
        starPath(g, cx, cy, cx * 0.4, 0.14, 4, Math.PI / 4); g.fill();
        break;
      }
      case 'ray': {
        const v = g.createLinearGradient(0, 0, 0, h);
        v.addColorStop(0, rgbaS(color, 0)); v.addColorStop(0.45, rgbaS(color, 0.9)); v.addColorStop(0.7, rgbaS(color, 0.7)); v.addColorStop(1, rgbaS(color, 0));
        g.fillStyle = v; g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'destination-in';
        const hz = g.createLinearGradient(0, 0, w, 0);
        hz.addColorStop(0, 'rgba(0,0,0,0)'); hz.addColorStop(0.5, 'rgba(0,0,0,1)'); hz.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = hz; g.fillRect(0, 0, w, h);
        break;
      }
      case 'note': {
        g.font = `700 ${Math.round(w * 0.7)}px Georgia, "Times New Roman", serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#1a1020';
        g.strokeText('♪', cx, cy + 2);
        g.fillStyle = color; g.fillText('♪', cx, cy + 2);
        g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.strokeText('♪', cx - 1, cy + 1);
        break;
      }
      default: break;
    }
  } catch (e) { /* stub canvas */ }
  return c;
}
function spr(kind, color) {
  const key = kind + '|' + color;
  let c = SPR.get(key);
  if (c === undefined) {
    if (SPR.size > 600) SPR.clear();
    c = buildSprite(kind, color);
    SPR.set(key, c);
  }
  return c;
}
/** gpu_warm.js: build the preset particle sprites ahead (one thunk each -> its canvas), so a first spark / hit mid-fight is not a new
 *  canvas + GPU upload (2026-11-08: those uploads stall old Android GPUs). */
export function particleWarmList() {
  const L = [];
  for (const P of Object.values(PRESETS)) {
    if (!SPRITE_SHAPES[P.shape]) continue;
    for (const c of new Set([...(P.colors || []), ...(P.ramp || [])])) L.push(() => spr(P.shape, c));
    if (P.flare) L.push(() => spr('flare', P.flare.color));
  }
  return L;
}
const ROT_SHAPES = { streak: 1, shard: 1, confetti: 1, chunk: 1 };
const SPRITE_SHAPES = { hot: 1, soft: 1, puff: 1, twinkle: 1, streak: 1, shard: 1, plus: 1, flare: 1, ray: 1, note: 1 };

function makeParticle() {
  return { on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: 0, rise: 0, bounce: 0, life: 0, max: 1, size: 1, size1: 1,
    color: '#fff', color2: '#ccc', img: null, ramp: null, alpha: 1, shape: 'dot', add: false, drag: 0, rot: 0, spin: 0, wobble: 0, ph: 0,
    fadeIn: false, twinkle: 0, term: 0, sway: 0, landed: false, through: false };
}

export class Particles {
  constructor() {
    this.pool = new Array(MAX);
    for (let i = 0; i < MAX; i++) this.pool[i] = makeParticle();
    this.next = 0;
    this.alive = 0;
    this.time = 0;
    this._fT = -1; this._fX = 0; this._fY = 0;
    this.view = null;        // {x,y,w,h} world rect: particles outside are not drawn (world.render sets it)
  }
  /** Live particle count (perf tools). */
  get count() { return this.alive; }
  _spawn() {
    // ring buffer: reuse the oldest slot when exhausted
    for (let k = 0; k < 64; k++) {
      const p = this.pool[this.next];
      this.next = (this.next + 1) % MAX;
      if (!p.on) return p;
    }
    const p = this.pool[this.next];
    this.next = (this.next + 1) % MAX;
    if (p.on) this.alive--;
    return p;
  }
  /** Spawn the preset's default amount (opts.n overrides). */
  emit(preset, x, y, opts = {}) {
    const P = PRESETS[preset] || PRESETS.spark;
    return this.burst(preset, x, y, opts.n != null ? opts.n : P.n, opts);
  }
  /**
   * Spawn n particles. opts: {color, colors, speed (mul), size (mul), life (mul), angle, spread (rad), vx, vy, z,
   *  r (spawn radius), add (force additive), rise (override), grav, rain (confetti: no upward pop, just flutter down)}
   */
  burst(preset, x, y, n = 8, opts = {}) {
    const P = PRESETS[preset] || PRESETS.spark;
    if (!(n > 0)) return;
    const mul = Q.particles;
    if (mul < 1) {   // Options: particle amount (stochastic rounding keeps single-particle emitters alive at low %)
      if (mul <= 0) return;
      const f = n * mul, fl = Math.floor(f);
      n = fl + (rnd() < f - fl ? 1 : 0);
      if (n <= 0) return;
    }
    const cap = Math.min(MAX, Q.maxParticles);
    const load = this.alive / cap;
    if (load >= 1) return;
    if (load > 0.92) n = Math.min(n, 1); else if (load > 0.7) n = Math.ceil(n * 0.5);
    for (let i = 0; i < n; i++) {
      this._one(P, x, y, opts);
      if (P.sub && rnd() < P.sub.frac) { const S = PRESETS[P.sub.preset]; if (S) this._one(S, x, y, SUB_OPTS(opts)); }
    }
    if (P.flare && !(this.time - this._fT < 0.035 && Math.abs(x - this._fX) < 70 && Math.abs(y - this._fY) < 70)) {
      this._fT = this.time; this._fX = x; this._fY = y;   // simultaneous hits on one spot share one impact star
      const f = this._one(PRESETS.flare, x, y, FLARE_OPTS);
      f.color = opts.color || P.flare.color; f.img = spr('flare', f.color);
      f.size = P.flare.size * (opts.size || 1) * (0.85 + rnd() * 0.3);
    }
  }
  _one(P, x, y, opts) {
    const p = this._spawn();
    p.on = true;
    const colors = opts.colors || (opts.color ? null : P.colors);
    const spd = opts.speed || 1, sz = opts.size || 1, lf = opts.life || 1;
    const a = opts.angle != null ? opts.angle + (rnd() - 0.5) * (opts.spread != null ? opts.spread : TAU) : rnd() * TAU;
    const s = R(P.speed) * spd;
    const rr = opts.r ? Math.sqrt(rnd()) * opts.r : 0, ra = rnd() * TAU;
    p.x = x + Math.cos(ra) * rr; p.y = y + Math.sin(ra) * rr * 0.6;
    p.z = opts.z != null ? opts.z : (P.vz ? 10 : 0);
    p.vx = Math.cos(a) * s + (opts.vx || 0);
    p.vy = Math.sin(a) * s * (P.vz ? 0.6 : 1) + (opts.vy || 0);
    p.vz = P.vz ? (opts.rain ? -R(P.vz) * 0.15 : R(P.vz)) : 0;
    if (opts.rain) { p.vx *= 0.3; p.vy = Math.abs(p.vy) * 0.3; }
    p.grav = opts.grav != null ? opts.grav : (P.grav || 0);
    p.rise = opts.rise != null ? opts.rise : (P.rise || 0);
    p.bounce = P.bounce || 0;
    p.max = p.life = Math.max(0.02, R(P.life) * lf);
    p.size = R(P.size) * sz; p.size1 = P.size1 == null ? 1 : P.size1;
    p.color = colors ? colors[(rnd() * colors.length) | 0] : opts.color;
    p.alpha = P.alpha == null ? 1 : P.alpha;
    p.shape = P.shape; p.add = opts.add != null ? opts.add : !!P.add;
    p.drag = P.drag || 0;
    p.rot = rnd() * TAU; p.spin = (P.spin || 0) * (rnd() - 0.5) * 2;
    p.wobble = P.wobble || 0; p.ph = rnd() * TAU;
    p.fadeIn = !!P.fadeIn; p.twinkle = P.twinkle || 0;
    p.term = P.term || 0; p.sway = P.sway || 0; p.landed = false; p.through = !!P.through;
    p.color2 = p.shape === 'confetti' ? shade(p.color, -0.3) : p.color;
    if (P.ramp && !opts.color && !opts.colors) {
      if (!P._rampImgs) P._rampImgs = P.ramp.map((c) => spr(P.shape, c));
      p.ramp = P._rampImgs; p.img = p.ramp[0];
    } else {
      p.ramp = null;
      p.img = SPRITE_SHAPES[p.shape] ? spr(p.shape, p.color) : null;
    }
    this.alive++;
    return p;
  }
  /** Ambient floating motes around a point (call occasionally). */
  ambient(x, y, w, h, preset = 'mote') {
    this.emit(preset, x + (rnd() - 0.5) * w, y + (rnd() - 0.5) * h);
  }
  clear() { for (const p of this.pool) p.on = false; this.alive = 0; }
  update(dt) {
    this.time += dt;
    let alive = 0;
    const pool = this.pool, time = this.time;
    for (let i = 0; i < MAX; i++) {
      const p = pool[i];
      if (!p.on) continue;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; continue; }
      alive++;
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.wobble) p.x += Math.sin(time * 3 + p.ph) * p.wobble * dt * 10;
      if (p.rise) p.z += p.rise * dt;
      if (p.grav) {
        p.vz -= p.grav * dt;
        if (p.term && p.vz < -p.term) p.vz = -p.term;
        p.z += p.vz * dt;
        if (p.sway && p.vz < 0) p.x += Math.sin(time * 5 + p.ph) * p.sway * dt * 2;
        if (p.z < 0) {
          p.z = 0;
          // confetti keeps fluttering down the screen past its spawn line instead of piling up mid-air
          if (p.through) { p.grav = 0; p.vz = 0; p.drag = 0; p.vx *= 0.5; p.vy = p.term; }
          else if (p.bounce > 0 && Math.abs(p.vz) > 60) { p.vz = -p.vz * p.bounce; p.vx *= 0.6; p.vy *= 0.6; }
          else { p.vz = 0; p.vx *= 0.3; p.vy *= 0.3; p.grav = 0; p.spin *= 0.2; p.landed = true; }
        }
      }
      else if (p.through && p.sway) p.x += Math.sin(time * 5 + p.ph) * p.sway * dt * 2;
      if (p.spin) p.rot += p.spin * dt;
    }
    this.alive = alive;
  }
  /** Normal-blend particles (smoke, dust, debris, goo, confetti) — draw before lighting. */
  renderUnder(ctx) { this._render(ctx, false); }
  /** Additive / glowing particles — draw after lighting. */
  renderOver(ctx) { this._render(ctx, true); }
  render(ctx) { this._render(ctx, false); this._render(ctx, true); }

  _render(ctx, additive) {
    if (!this.alive) return;
    const op = ctx.globalCompositeOperation, a0 = ctx.globalAlpha;
    if (additive) ctx.globalCompositeOperation = 'lighter';
    const aMul = additive ? a0 * Q.fxA : a0;   // effects opacity dims the glowing particles
    const V = this.view;
    const vx0 = V ? V.x : -1e9, vy0 = V ? V.y : -1e9, vx1 = V ? V.x + V.w : 1e9, vy1 = V ? V.y + V.h : 1e9;
    const m = ctx.getTransform ? ctx.getTransform() : null;
    const ma = m ? m.a : 1, mb = m ? m.b : 0, mc = m ? m.c : 0, md = m ? m.d : 1, me = m ? m.e : 0, mf = m ? m.f : 0;
    let moved = false;
    const pool = this.pool, time = this.time;
    for (let i = 0; i < MAX; i++) {
      const p = pool[i];
      if (!p.on || p.add !== additive) continue;
      const t = 1 - p.life / p.max; // 0 -> 1
      let a = p.alpha * (p.fadeIn ? Math.sin(Math.PI * t) : (t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35));
      if (a <= 0.01) continue;
      let s = p.size * (1 + (p.size1 - 1) * t);
      if (p.twinkle) s *= 1 - p.twinkle * 0.5 + p.twinkle * 0.5 * Math.sin(time * 22 + p.ph * 3);
      const x = p.x, y = p.y - p.z;
      if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;   // off-screen
      ctx.globalAlpha = aMul * a;
      const rotShape = ROT_SHAPES[p.shape] === 1;
      if (moved && !rotShape) { ctx.setTransform(ma, mb, mc, md, me, mf); moved = false; }
      let img = p.img;
      if (p.ramp) img = p.ramp[Math.min(p.ramp.length - 1, (t * p.ramp.length) | 0)];
      switch (p.shape) {
        case 'hot': case 'soft': {
          if (!img) break;
          const r = s * (p.shape === 'hot' ? 2.6 : 1.4);
          ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
          break;
        }
        case 'puff': {
          if (!img) break;
          const r = s * 1.15;
          ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
          break;
        }
        case 'twinkle': case 'plus': {
          if (!img) break;
          const r = s * (p.shape === 'twinkle' ? 2.3 : 1.6);
          ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
          break;
        }
        case 'note': {
          if (!img) break;
          const r = s * 1.1;
          ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
          break;
        }
        case 'ray': {
          if (!img) break;
          const hh = s * 16, ww = s * 2.4;
          ctx.drawImage(img, x - ww / 2, y - hh * 0.8, ww, hh);
          break;
        }
        case 'flare': {
          if (!img) break;
          const f = t < 0.3 ? t / 0.3 : 1 - (t - 0.3) / 0.7;
          const r = s * (0.4 + 0.8 * f);
          ctx.globalAlpha = aMul * Math.min(1, f * 1.6);
          ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
          break;
        }
        case 'streak': {
          if (!img) break;
          const sp = Math.hypot(p.vx, p.vy);
          const len = Math.max(s * 2.5, Math.min(48, sp * 0.05 + s * 3));
          setRT(ctx, ma, mb, mc, md, me, mf, x, y, Math.atan2(p.vy, p.vx)); moved = true;
          ctx.drawImage(img, -len * 0.8, -s * 1.1, len, s * 2.2);
          break;
        }
        case 'shard': {
          if (!img) break;
          setRT(ctx, ma, mb, mc, md, me, mf, x, y, p.rot); moved = true;
          const hh = s * 2.6;
          ctx.drawImage(img, -hh / 2, -hh / 2, hh, hh);
          break;
        }
        case 'confetti': {
          setRT(ctx, ma, mb, mc, md, me, mf, x, y, p.rot); moved = true;
          const flip = Math.cos(p.rot * 1.7 + p.ph);
          const ww = s * Math.max(0.15, Math.abs(flip)), hh = s * 0.62;
          ctx.fillStyle = flip > 0 ? p.color : p.color2;
          ctx.fillRect(-ww / 2, -hh / 2, ww, hh);
          break;
        }
        case 'chunk': {
          setRT(ctx, ma, mb, mc, md, me, mf, x, y, p.rot); moved = true;
          ctx.fillStyle = p.color;
          ctx.fillRect(-s / 2, -s * 0.4, s, s * 0.8);
          ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(22,14,12,0.65)';
          ctx.strokeRect(-s / 2, -s * 0.4, s, s * 0.8);
          break;
        }
        case 'goo': {
          const gi = spr(p.landed ? 'goo_l' : 'goo', p.color);
          if (!gi) break;
          const r = p.landed ? s * 1.63 : s * 1.09;   // sprite ellipse spans 92% of the box
          ctx.drawImage(gi, x - r, y - r, r * 2, r * 2);
          break;
        }
        default: {
          ctx.fillStyle = p.color || '#fff'; ctx.fillRect(x - s / 2, y - s / 2, s, s);
        }
      }
    }
    if (moved) ctx.setTransform(ma, mb, mc, md, me, mf);
    ctx.globalCompositeOperation = op; ctx.globalAlpha = a0;
  }
}

const SUB_EMPTY = {};
function SUB_OPTS(opts) { return opts.r ? { r: opts.r } : SUB_EMPTY; }
const FLARE_OPTS = { speed: 0 };

/** setTransform(base * translate(x,y) * rotate(rot)) without allocating. */
function setRT(ctx, a, b, c, d, e, f, x, y, rot) {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  ctx.setTransform(a * cs + c * sn, b * cs + d * sn, c * cs - a * sn, d * cs - b * sn, a * x + c * y + e, b * x + d * y + f);
}
