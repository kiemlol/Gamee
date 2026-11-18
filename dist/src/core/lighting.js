// 2D lighting. Two modes:
//  * grade (V2 default for rooms, beginGrade): the time-of-day colour grade — a half-resolution tint layer
//    (multiply-style, + tinted vignette) where every light punches a soft hole (true colours inside light pools),
//    then a 'screen' lift so night stays a readable moonlit blue (never near-black), a faint sky glow, and the
//    additive coloured glows. Day is basically untinted.
//  * dark (V1, begin): darkness layer with destination-out holes (kept for scenes that still want a dark overlay).
// Cheap enough for ~40+ lights: everything is cached sprites, no per-frame allocations.
import { W, H } from './engine.js';
import { createCanvas, now } from './env.js';
import { rgba, glowSprite } from './render.js';
import { Q } from './quality.js';
// Quality (core/quality.js): buffers are allocated at Q.lightScale (0.5 high/medium, 0.35 low, 0.25 potato); at most
// Q.maxLights visible lights are drawn per frame (the biggest ones; tiny sparks go first); Q.glow = false skips the
// additive glow pass entirely (the darkness / day-night tint layer stays).

const holeSprites = new Map();
function holeSprite(soft) {
  const key = Math.round(soft * 10);
  let c = holeSprites.get(key);
  if (!c) {
    c = createCanvas(256, 256);
    const g = c.getContext('2d');
    try {
      const s = Math.max(0.05, Math.min(0.95, key / 10));
      const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      grd.addColorStop(0, 'rgba(0,0,0,1)');
      grd.addColorStop(1 - s, 'rgba(0,0,0,1)');
      grd.addColorStop(1 - s * 0.55, 'rgba(0,0,0,0.62)');
      grd.addColorStop(1 - s * 0.22, 'rgba(0,0,0,0.2)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    } catch (e) { /* */ }
    holeSprites.set(key, c);
  }
  return c;
}
/** White radial alpha mask: transparent centre -> opaque corners (tinted vignette inside the grade layer). */
let VIG = null;
function vigMask() {
  if (VIG) return VIG;
  VIG = createCanvas(320, 180);
  const g = VIG && VIG.getContext('2d');
  try {
    const grd = g.createRadialGradient(160, 90, 40, 160, 90, 200);
    grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    grd.addColorStop(0.75, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = grd; g.fillRect(0, 0, 320, 180);
  } catch (e) { /* */ }
  return VIG;
}
/** Vignette mask recoloured once per grade colour (source-in), cached by colour string. */
const vigTints = new Map();
function vigTint(color) {
  let c = vigTints.get(color);
  if (c) return c;
  const m = vigMask();
  c = createCanvas(320, 180);
  const g = c && c.getContext('2d');
  try {
    g.drawImage(m, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color; g.fillRect(0, 0, 320, 180);
  } catch (e) { /* */ }
  if (vigTints.size > 64) vigTints.clear();
  vigTints.set(color, c);
  return c;
}

export class Lighting {
  constructor(game = null) {
    this.game = game;
    this.scale = Q.lightScale || 0.5;
    this.cw = Math.round(W * this.scale); this.ch = Math.round(H * this.scale);
    this.canvas = createCanvas(this.cw, this.ch);
    this.g = this.canvas ? this.canvas.getContext('2d') : null;
    // additive glows are accumulated at half resolution too, then added in one blit (4x less fill-rate)
    this.glowCanvas = createCanvas(this.cw, this.ch);
    this.gg = this.glowCanvas ? this.glowCanvas.getContext('2d') : null;
    this.lights = [];
    this.count = 0;
    this.mode = 'dark';
    this.ambient = 0.82;
    this.color = '#0b0717';
    this.grade = { color: '#ffffff', strength: 0, lift: '#000000', liftA: 0, vig: 0, sky: '#ffffff', skyA: 0 };
    this.glowScale = 1;        // global multiplier for additive glows
    this.enabled = true;
    this._radii = new Float32Array(256);
    this.minR = 0;             // lights smaller than this (screen px) are skipped this frame (light cap)
  }
  /** Start a frame in V1 darkness mode. ambient: 0 (no darkness) .. 1 (black). */
  begin(ambient = 0.82, color = '#0b0717') {
    this.mode = 'dark';
    this.ambient = ambient; this.color = color; this.count = 0;
  }
  /**
   * Start a frame in V2 colour-grade mode. grade {color, strength 0..1, lift, liftA, vig, sky, skyA}
   * (world.daynight.grade); mul scales the tint strength (e.g. a boss deepening / lifting the eclipse).
   */
  beginGrade(grade, mul = 1) {
    this.mode = 'grade';
    const G = this.grade;
    G.color = grade.color || '#ffffff';
    G.strength = Math.max(0, Math.min(0.85, (grade.strength || 0) * mul));
    G.lift = grade.lift || '#000000'; G.liftA = grade.liftA || 0;
    G.vig = Math.max(0, (grade.vig || 0) * Math.min(1.3, mul));
    G.sky = grade.sky || '#ffffff'; G.skyA = grade.skyA || 0;
    this.ambient = G.strength;        // legacy readers: "how dark is it"
    this.count = 0;
  }
  /**
   * Add a light in world coords. opts: {color='#ffd890', intensity=1, flicker=0, soft=0.55, glow=1 (additive glow
   * strength multiplier, 0 = only cut darkness), cut=1 (darkness / tint removal multiplier)}
   */
  add(x, y, radius, opts) {
    if (!(radius > 0)) return;
    let L = this.lights[this.count];
    if (!L) L = this.lights[this.count] = { x: 0, y: 0, r: 0, color: '', intensity: 1, flicker: 0, soft: 0.55, glow: 1, cut: 1 };
    this.count++;
    L.x = x; L.y = y; L.r = radius;
    if (opts) {
      L.color = opts.color || '#ffd890'; L.intensity = opts.intensity == null ? 1 : opts.intensity;
      L.flicker = opts.flicker || 0; L.soft = opts.soft == null ? 0.55 : opts.soft;
      L.glow = opts.glow == null ? 1 : opts.glow; L.cut = opts.cut == null ? 1 : opts.cut;
    } else { L.color = '#ffd890'; L.intensity = 1; L.flicker = 0; L.soft = 0.55; L.glow = 1; L.cut = 1; }
  }
  /** Composite onto ctx (screen space, logical 1920x1080). */
  render(ctx, camera) {
    if (!this.enabled) return;
    this.minR = 0;
    const t = this.game ? this.game.time : now();
    const z = camera ? camera.zoom : 1;
    const cx = camera ? camera.x - camera.sx - camera.kickX : W / 2, cy = camera ? camera.y - camera.sy - camera.kickY : H / 2;
    const n = this.count, Ls = this.lights;
    // per-light screen data
    for (let i = 0; i < n; i++) {
      const L = Ls[i];
      L.sx = (L.x - cx) * z + W / 2; L.sy = (L.y - cy) * z + H / 2; L.sr = L.r * z;
      L.vis = L.sx + L.sr > 0 && L.sx - L.sr < W && L.sy + L.sr > 0 && L.sy - L.sr < H;
      let f = 1;
      if (L.flicker) {
        const seed = L.x * 0.0131 + L.y * 0.0071;
        const nz = 0.5 + 0.5 * (0.6 * Math.sin(t * 9.7 + seed * 7) + 0.4 * Math.sin(t * 23.3 + seed * 13));
        f = 1 - L.flicker * nz;
      }
      L.f = Math.max(0, Math.min(1, L.intensity * f));
    }
    this._capLights();
    let gs;
    if (this.mode === 'grade') gs = this._renderGrade(ctx);
    else {
      if (this.ambient > 0.001 && this.g) {
        this._layer(rgba(this.color, Math.min(1, this.ambient)), 0, null);
        const q = ctx.imageSmoothingQuality;
        ctx.imageSmoothingQuality = 'low';   // smooth gradients: bilinear upscale is plenty (and much cheaper)
        ctx.drawImage(this.canvas, 0, 0, W, H);
        ctx.imageSmoothingQuality = q;
      }
      gs = this.glowScale * (0.35 + this.ambient * 0.25);
    }
    if (Q.glow) this._renderGlows(ctx, gs);
  }

  /** Light cap: with more than Q.maxLights visible lights, keep the biggest (sets this.minR). */
  _capLights() {
    const n = this.count, Ls = this.lights, cap = Q.maxLights || 9999;
    if (n <= cap) return;
    let R = this._radii;
    if (R.length < n) R = this._radii = new Float32Array(n * 2);
    let m = 0;
    for (let i = 0; i < n; i++) if (Ls[i].vis) R[m++] = Ls[i].sr;
    if (m <= cap) return;
    const sub = R.subarray(0, m);
    sub.sort();
    this.minR = sub[m - cap];   // ascending: keep the `cap` largest
  }

  /** Fill the half-res layer with `fill` (+ tinted vignette) and punch the light holes. */
  _layer(fill, vig, vigColor) {
    const g = this.g, s = this.scale, n = this.count, Ls = this.lights;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, this.cw, this.ch);
    g.fillStyle = fill;
    g.fillRect(0, 0, this.cw, this.ch);
    if (vig > 0.005 && vigColor) { g.globalAlpha = Math.min(1, vig); g.drawImage(vigTint(vigColor), 0, 0, this.cw, this.ch); g.globalAlpha = 1; }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < n; i++) {
      const L = Ls[i];
      if (!L.vis || L.cut <= 0 || L.sr < this.minR) continue;
      const a = Math.min(1, L.f * L.cut);
      if (a <= 0.01) continue;
      g.globalAlpha = a;
      const r = L.sr * s;
      g.drawImage(holeSprite(L.soft), L.sx * s - r, L.sy * s - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }

  /** V2 colour grade. Returns the glow scale for this frame. */
  _renderGrade(ctx) {
    const G = this.grade, st = G.strength;
    const op = ctx.globalCompositeOperation, a0 = ctx.globalAlpha, q = ctx.imageSmoothingQuality;
    ctx.imageSmoothingQuality = 'low';
    // 1) multiply tint (+ tinted vignette) with holes where lights shine: true colours inside light pools
    if (this.g && (st > 0.004 || G.vig > 0.004)) {
      this._layer(rgba(G.color, st), G.vig, G.color);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 1;
      ctx.drawImage(this.canvas, 0, 0, W, H);
    }
    // 2) lift the shadows towards the phase colour (moonlit blue instead of black)
    if (G.liftA > 0.004) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 1;
      ctx.fillStyle = rgba(G.lift, Math.min(1, G.liftA));
      ctx.fillRect(0, 0, W, H);
    }
    // 3) faint sky glow from the upper left (sun / moon): PERF - drawn into the half-res additive glow buffer by
    //    _renderGlows (additive draws commute, so the result matches; 4x less fill than a full-res 2500 px sprite).
    //    Off with Options > Lighting Glow.
    this._sky = G.skyA > 0.004 && Q.glow;
    ctx.globalCompositeOperation = op; ctx.globalAlpha = a0; ctx.imageSmoothingQuality = q;
    return this.glowScale * (0.3 + st * 0.55);
  }

  /** Additive glows (half-res accumulation buffer -> one additive blit). */
  _renderGlows(ctx, gs) {
    const n = this.count, Ls = this.lights;
    // WebGL (core/gl2d.js, ctx.gl): the glows go straight onto the GPU canvas ('lighter' = additive blend). The half-res 2D buffer was
    // drawn by the CPU and uploaded as a 960x540 texture EVERY frame - the biggest cost on phones (user 2026-11-07 "ยังกระตุกอยู่").
    const gg = ctx.gl ? null : this.gg, s = this.scale;
    const target = gg || ctx, k = gg ? s : 1;
    if (gg) { gg.setTransform(1, 0, 0, 1, 0, 0); gg.globalAlpha = 1; gg.globalCompositeOperation = 'source-over'; gg.clearRect(0, 0, this.cw, this.ch); }
    const op = target.globalCompositeOperation, a0 = target.globalAlpha;
    target.globalCompositeOperation = 'lighter';
    let drew = 0;
    if (this.mode === 'grade' && this._sky) {
      const G = this.grade, r = 1250 * k;
      target.globalAlpha = Math.min(1, G.skyA);
      target.drawImage(glowSprite(G.sky), W * 0.12 * k - r, -H * 0.28 * k - r, r * 2, r * 2);
      drew++;
    }
    for (let i = 0; i < n; i++) {
      const L = Ls[i];
      if (!L.vis || L.glow <= 0 || L.sr < this.minR) continue;
      const a = L.f * L.glow * gs;
      if (a <= 0.01) continue;
      target.globalAlpha = Math.min(1, a);
      const r = L.sr * 0.92 * k;
      target.drawImage(glowSprite(L.color), L.sx * k - r, L.sy * k - r, r * 2, r * 2);
      drew++;
    }
    target.globalCompositeOperation = op; target.globalAlpha = a0;
    if (gg && drew) {
      const op2 = ctx.globalCompositeOperation;
      const q = ctx.imageSmoothingQuality;
      ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingQuality = 'low';
      ctx.drawImage(this.glowCanvas, 0, 0, W, H);
      ctx.globalCompositeOperation = op2; ctx.imageSmoothingQuality = q;
    }
  }
}
