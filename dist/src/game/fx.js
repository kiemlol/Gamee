// World visual effects: crescent slashes, rings, explosions, beams, lightning, impacts, damage numbers, comic stickers,
// telegraphs (enemy/hero AoE warnings), portals, speech bubbles, decals, afterimages, screen flashes, timed lights.
// Signatures follow ARCH §fx.js; everything is drawn procedurally from cached sprites (no per-frame canvases).
import { easeOutCubic, easeOutBack, easeOutElastic, easeInQuad, clamp, lerp } from '../core/math.js';
import { text, textCached, ctxScale, glow, glowSprite, rgba, shade, roundRect, drawSprite, measure, drawShadow, bake, bakeScale } from '../core/render.js';
import { Q } from '../core/quality.js';
import { warTag } from './war_banner.js';
import { W, H } from '../core/engine.js';
import { createCanvas } from '../core/env.js';
import { say as speak, tr } from '../core/i18n.js';
import {
  TAU, teleDisc, teleStrip, portalCore, flareSprite, shaftSprite, edgeColor, crescentPath, polyPath, burstRadii, burstPath,
} from './fx_draw.js';

const SQUASH = 0.78;            // 3/4 camera: swipes are flattened toward the ground plane
const DARK = '#160b12';         // outline ink (numbers, stickers, bubbles)
const DASH = [16, 11];
const NO_DASH = [];
const BOLT_SEG = 16;            // lightning segments (power of two)
// Critical badge (basic-attack crits; always on, the Classic option was removed): "CRITICAL!" burst + red number
const CB = {
  dur: 0.95, max: 10,           // max live badges (the oldest fades early when more arrive)
  rise: 210,                    // every crit is its own badge that shoots up fast (no merging)
  scale: 0.8, crowdScale: 0.66, // base scale / when 3+ badges are up
  ry: 84, label: 46, num: 58,   // burst half-height, CRITICAL! / number font sizes (badge space)
  fill: '#e3182a', rim: '#ff8a7a', inner: '#fff6dc', ink: DARK,
  numGrad: ['#ff7a62', '#d80d12'], labelGrad: ['#ffffff', shade('#ff2a3a', 0.4)],   // same lettering as the skill CRITICAL! sticker (Rei)
};
// Badge styles (critBadge opts.style): 'crit' = the red basic-attack CRITICAL! badge (default, unchanged); 'magic' = the
// lightning-yellow MAGIC! badge of skill damage sums (V10 Raija's Lightning Strike: one badge per cast, its number is
// the running total, updated + re-popped by fx.badgeAdd). Each style is baked / cached separately.
const CB_STYLES = {
  crit: { label: 'CRITICAL!', fill: CB.fill, rim: CB.rim, inner: CB.inner, numGrad: CB.numGrad, labelGrad: CB.labelGrad, glow: '#ff1a2a', bang: true },
  // THIEF main job: the black & white DOUBLE! badge of a double attack (number = the doubled hit; a crit adds a small red
  // CRIT! tag on the badge, it.tag)
  double: { label: 'DOUBLE!', fill: '#141418', rim: '#ffffff', inner: '#2e2e36', numGrad: ['#ffffff', '#9a9aa6'], labelGrad: ['#ffffff', '#c4c4cc'], glow: '#e8e8f0', bang: true },
  // MAIN JOB MAGE: the same MAGIC! sum badge in ORANGE (Flame mage's Fireball Rain) and BLUE (Frost mage's Icicle Rain)
  magic_fire: { label: 'MAGIC!', fill: '#f2700a', rim: '#ffc27a', inner: '#fff1e0', numGrad: ['#ffd27a', '#ff4a0a'], labelGrad: ['#ffffff', '#ffcf8a'], glow: '#ff7a1a', bang: false, rise: 54, dur: 1.25 },
  magic_ice: { label: 'MAGIC!', fill: '#2a8ae8', rim: '#a8e0ff', inner: '#eef8ff', numGrad: ['#c8f0ff', '#2a7ae0'], labelGrad: ['#ffffff', '#bfe8ff'], glow: '#4ab0ff', bang: false, rise: 54, dur: 1.25 },
  magic: { label: 'MAGIC!', fill: '#f2b705', rim: '#fff07a', inner: '#fffbe2', numGrad: ['#ffe45a', '#ff8a12'], labelGrad: ['#ffffff', '#fff27a'], glow: '#ffd21a', bang: false, rise: 54, dur: 1.25 },
};
const CB_RADII = [];            // a few fixed burst outlines (variety without per-badge shapes)
const CB_CACHE = new Map();     // `${variant}|${len}|${res}` -> baked burst + label sprite
const cbRx = (len) => Math.max(150, len * CB.num * 0.3 + 60);
function cbRadii(v) {
  while (CB_RADII.length < 3) CB_RADII.push(burstRadii(15));
  return CB_RADII[v % CB_RADII.length];
}

class Telegraph {
  constructor(type, o) {
    Object.assign(this, o);
    this.type = type;
    this.t = 0; this.done = false; this.cancelled = false; this.linger = 0.16; this.removed = false;
  }
  get progress() { return clamp(this.t / this.dur, 0, 1); }
  cancel() { this.cancelled = true; this.done = true; this.linger = 0; }
}

export class FX {
  constructor(world) {
    this.world = world;
    this.top = [];        // slashes, rings, bursts, beams, lightning, impacts, afterimages
    this.ground = [];     // decals, portals
    this.telegraphs = [];
    this.texts = [];      // numbers + stickers
    this.bubbles = [];
    this.screen = [];     // screen flashes
    this.lights = [];     // timed lights
    this.time = 0;
  }

  get _p() { return this.world && this.world.particles; }

  // ------------------------------------------------------------------ spawners
  /** Crescent arc swipe. 8th arg opts: {flip, width (0..1 thickness), core, edge} */
  slash(x, y, angle, radius, arc, color = '#fff', dur = 0.18, opts = {}) {
    const edge = opts.edge || edgeColor(color);
    const life = Math.max(0.2, dur) + 0.12;
    this.top.push({ k: 'slash', x, y, angle, radius, arc: Math.min(arc, TAU * 0.95), color, edge, dur: life, sweep: Math.max(0.08, dur * 0.6), t: 0,
      flip: !!opts.flip, width: opts.width || 0.4, core: opts.core || '#fffbe6' });
    const dir = opts.flip ? -1 : 1;
    const ha = angle + (dir * arc) / 2;
    const hx = x + Math.cos(ha) * radius, hy = y + Math.sin(ha) * radius * SQUASH;
    const P = this._p;
    if (P) P.burst('spark', hx, hy, 3, { color: edge, angle: ha + dir * Math.PI / 2, spread: 0.7, speed: 0.75 });
    this.light(x + Math.cos(angle) * radius * 0.6, y + Math.sin(angle) * radius * 0.6, radius * 1.5, edge, life, 0.65);
  }
  /** Expanding ring. */
  ring(x, y, r0, r1, color = '#fff', dur = 0.35, width = 6) {
    this.top.push({ k: 'ring', x, y, r0, r1, color, dur, t: 0, width });
  }
  /** Explosion: white flash, fireball puffs, shockwave ring, sparks/debris/smoke, temporary light, scorch. */
  burst(x, y, r, color = '#ffb347') {
    r = Math.max(10, r || 60);
    const n = clamp(Math.round(4 + r / 28), 5, 10);
    const puffs = new Float32Array(n * 5);
    for (let i = 0; i < n; i++) {
      const o = i * 5;
      puffs[o] = Math.random() * TAU;                 // angle
      puffs[o + 1] = r * (0.12 + Math.random() * 0.5); // travel
      puffs[o + 2] = r * (0.32 + Math.random() * 0.3); // size
      puffs[o + 3] = 20 + Math.random() * 50;           // rise
      puffs[o + 4] = Math.random() * 0.07;              // delay
    }
    this.top.push({ k: 'burst', x, y, r, color, hot: shade(color, 0.55), smoke: shade(color, -0.72), dur: 0.62, t: 0, puffs, n });
    this.top.push({ k: 'shock', x, y, r: r * 1.35, color: shade(color, 0.35), dur: 0.38, t: 0 });
    const P = this._p;
    if (P) {
      const warm = isWarm(color);
      P.burst('spark', x, y - 24, Math.min(28, 10 + (r / 9) | 0), { color: shade(color, 0.45), speed: 1.2 });
      P.burst(warm ? 'fire' : 'magic', x, y - 14, Math.min(20, 6 + (r / 14) | 0), { colors: warm ? null : [color, shade(color, 0.5), '#ffffff'], r: r * 0.35 });
      P.burst('smoke', x, y - 10, Math.min(12, 4 + (r / 26) | 0), { r: r * 0.45 });
      if (warm) P.burst('ember', x, y - 20, Math.min(14, 4 + (r / 20) | 0), { r: r * 0.4, speed: 2.5 });
      if (r > 70) P.burst('debris', x, y, Math.min(12, (r / 18) | 0), { r: r * 0.25 });
    }
    this.light(x, y - 10, r * 2.8, color, 0.5, 1.15);
    this.light(x, y - 10, r * 1.3, '#fff2d0', 0.16, 1);
    this.decal(x, y, r * 0.85, 'rgba(20,10,10,0.5)', 3);
    if (r > 80 && this.world && this.world.shake) this.world.shake(Math.min(12, r * 0.05), 0.22);
  }
  /** Small impact star + sparks (extra helper; also used by beams/lightning). */
  impact(x, y, color = '#fff4c8', scale = 1) {
    this.top.push({ k: 'impact', x, y, color, scale, dur: 0.2, t: 0, rot: (Math.random() - 0.5) * 0.6 });
    const P = this._p;
    if (P) P.burst('spark', x, y, (5 * scale) | 0, { color: shade(color, 0.3) });
  }
  /** Laser / beam segment with glow, jittering core and impact flare. */
  beam(x1, y1, x2, y2, width = 20, color = '#ff4060', dur = 0.3) {
    this.top.push({ k: 'beam', x1, y1, x2, y2, width, color, dur: Math.max(0.08, dur), t: 0, em: 0, seed: Math.random() * 10 });
    const n = Math.max(2, Math.min(6, Math.round(Math.hypot(x2 - x1, y2 - y1) / 260)));
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      this.light(x1 + (x2 - x1) * u, y1 + (y2 - y1) * u, width * 5 + 70, color, dur, 0.75);
    }
    this.impact(x2, y2, shade(color, 0.5), 1.2);
  }
  /** Jagged lightning bolt (purple/white by default). */
  lightning(x1, y1, x2, y2, color = '#b48cff', dur = 0.26) {
    const it = { k: 'lightning', x1, y1, x2, y2, color, dur, t: 0, regen: 0,
      pts: new Float32Array((BOLT_SEG + 1) * 2), br: [new Float32Array(12), new Float32Array(12)], brn: 2 };
    this._bolt(it);
    this.top.push(it);
    this.light(x2, y2, 260, color, dur + 0.12, 1.1);
    this.light(x1, y1, 170, color, dur, 0.7);
    this.impact(x2, y2, '#efe2ff', 1.3);
    const P = this._p;
    if (P) P.burst('magic', x2, y2, 6, { colors: [color, '#ffffff', '#7fb4ff'], speed: 1.4 });
  }
  _bolt(it) {
    const P = it.pts, S = BOLT_SEG;
    const dx = it.x2 - it.x1, dy = it.y2 - it.y1, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    P[0] = it.x1; P[1] = it.y1; P[S * 2] = it.x2; P[S * 2 + 1] = it.y2;
    let amp = Math.min(70, len * 0.16);
    for (let step = S; step > 1; step >>= 1) {
      const half = step >> 1;
      for (let i = half; i < S; i += step) {
        const a = i - half, b = i + half, off = (Math.random() - 0.5) * 2 * amp;
        P[i * 2] = (P[a * 2] + P[b * 2]) / 2 + nx * off;
        P[i * 2 + 1] = (P[a * 2 + 1] + P[b * 2 + 1]) / 2 + ny * off;
      }
      amp *= 0.55;
    }
    const base = Math.atan2(dy, dx);
    for (let b = 0; b < it.brn; b++) {
      const B = it.br[b];
      const bi = 3 + Math.floor(Math.random() * (S - 6));
      let bx = P[bi * 2], by = P[bi * 2 + 1];
      const ba = base + (b % 2 ? -1 : 1) * (0.35 + Math.random() * 0.6);
      const seg = len * (0.05 + Math.random() * 0.05);
      for (let j = 0; j < 6; j++) {
        B[j * 2] = bx; B[j * 2 + 1] = by;
        const ja = ba + (Math.random() - 0.5) * 1.1;
        bx += Math.cos(ja) * seg; by += Math.sin(ja) * seg;
      }
    }
  }
  /** Floating damage number / text. opts {crit, heal, color, text, small, size} */
  number(x, y, value, opts = {}) {
    const crit = !!opts.crit, healN = !!opts.heal;
    // Options > Graphics > Damage numbers: 'crits' keeps crits + heals, 'off' hides every number (word labels stay)
    if (opts.text == null && Q.dmgNumbers !== 'all' && (Q.dmgNumbers === 'off' || !(crit || healN))) return;
    if (this.texts.length > 120) this._dropOldestText();
    let str = opts.text != null ? tr(String(opts.text)) : String(Math.max(0, Math.round(value)));   // combat words follow the language
    if (healN && opts.text == null) str = '+' + str;
    if (crit && opts.text == null) str += '!';
    const size = opts.size || (crit ? 50 : opts.small ? 25 : healN ? 34 : opts.text != null ? 30 : 36);
    let grad = null, color = opts.color || '#ffffff';
    if (opts.color) grad = opts.color === '#ffffff' ? null : [shade(opts.color, 0.62), opts.color];
    else if (crit) grad = ['#fffbd2', '#ffbe1c'];
    else if (healN) grad = ['#e6ffd9', '#3fe063'];
    // stacking: a new number on the same target bumps the younger ones above it (clean column, no overlap)
    let n = 0;
    for (let i = 0; i < this.texts.length; i++) {
      const o = this.texts[i];
      if (o.k === 'num' && o.t < 0.4 && Math.abs(o.x0 - x) < 80 && Math.abs(o.y0 - y) < 70) { o.push = Math.min(o.push + size * 0.62, 170); n++; }
    }
    if (n) x += (n % 2 ? 1 : -1) * Math.min(n, 3) * 16;   // volleys fan out sideways instead of building a tower
    this.texts.push({ k: 'num', x, y, x0: x, y0: y, push: 0, py: 0, str, size, color, grad, t: 0, dur: crit ? 1.05 : 0.85,
      vx: (Math.random() - 0.5) * (crit ? 70 : 46), rise: crit ? 82 : 58, crit, heal: healN, rot: crit ? (Math.random() - 0.5) * 0.22 : 0 });
  }
  /** Basic-attack Critical badge: one "CRITICAL!" burst with the red damage number inside it. Every crit gets its own
   *  badge that shoots straight up (rapid crits stream upward as separate badges); caps live badges (the oldest fades
   *  early). Returns true when handled (false = draw the classic number instead). */
  critBadge(x, y, value, opts = {}) {
    if (Q.dmgNumbers === 'off') return true;   // numbers hidden: nothing to draw (the puk-puk still plays)
    const st = CB_STYLES[opts.style] ? opts.style : 'crit', S = CB_STYLES[st];
    const tgt = opts.target || null;
    let live = 0, oldest = null, young = 0;
    for (let i = 0; i < this.texts.length; i++) {
      const o = this.texts[i];
      if (o.k !== 'critb') continue;
      if (tgt && o.target === tgt && o.t < 0.1) young++;   // same-swing hits on one target: stack, don't overlap
      if (o.t < o.dur * 0.75) { live++; if (!oldest || o.t > oldest.t) oldest = o; }
    }
    // too many up: the oldest one fades out now (the crowd stays capped, the newest hit always shows)
    if (live >= CB.max && oldest) { oldest.t = Math.max(oldest.t, oldest.dur * 0.78); live--; }
    if (this.texts.length > 120) this._dropOldestText();
    const str = String(Math.max(0, Math.round(value))) + (S.bang ? '!' : '');
    const sc = live >= 3 ? CB.crowdScale : CB.scale;
    x += (Math.random() - 0.5) * 60; y -= 40 + young * CB.ry * 1.35 * sc;
    const it = { k: 'critb', st, x, y, target: tgt, val: value, str, t: 0, dur: S.dur || CB.dur, sc, pop: 0, hits: 1, tag: opts.tag || null,
      drift: S.rise ? 0 : (Math.random() - 0.5) * 50, rise: (S.rise || CB.rise) * (0.9 + Math.random() * 0.25),
      v: (Math.random() * 3) | 0, rot: (Math.random() - 0.5) * 0.16, ph: Math.random() * 6 };
    this.texts.push(it);
    return it;
  }
  /** Add to a live badge (critBadge(..., {style}) return value): number += value, re-pop + shake, life restarted.
   *  No-op for `true` (Damage Numbers Off) / a badge already gone. */
  badgeAdd(it, value) {
    if (!it || it === true || !this.texts.includes(it)) return false;
    it.val += value; it.hits++;
    it.str = String(Math.max(0, Math.round(it.val))) + (CB_STYLES[it.st].bang ? '!' : '');
    it.t = Math.min(it.t, 0.05); it.pop = 1;
    return true;
  }
  _dropOldestText() { for (let i = 0; i < this.texts.length; i++) if (this.texts[i].k === 'num') { this.texts.splice(i, 1); return; } this.texts.shift(); }
  /** A short shouted notice over a fighter. */
  sticker(x, y, str, color = '#ff6ad5') {
    if (this.texts.length > 120) this._dropOldestText();
    // keep simultaneous stickers from overlapping
    for (const o of this.texts) if (o.k === 'sticker' && o.t < 0.6 && Math.abs(o.x - x) < 200 && Math.abs(o.y - y) < 90) y = o.y - 96;
    this.texts.push({ k: 'sticker', x, y, str: tr(String(str)), color, t: 0, dur: 1.15, w: 0 });
  }
  /** Red fill-up circle (enemy) / colored (hero). opts {color, follow, onDone(world,tel), light=true, team, alpha} */
  telegraphCircle(x, y, r, dur, opts = {}) {
    const t = new Telegraph('circle', Object.assign({ x, y, r, dur: Math.max(0.05, dur), color: '#ff2e3c' }, opts));
    this.telegraphs.push(t);
    return t;
  }
  telegraphCone(x, y, angle, arc, r, dur, opts = {}) {
    const t = new Telegraph('cone', Object.assign({ x, y, angle, arc, r, dur: Math.max(0.05, dur), color: '#ff2e3c' }, opts));
    this.telegraphs.push(t);
    return t;
  }
  telegraphLine(x1, y1, x2, y2, width, dur, opts = {}) {
    const t = new Telegraph('line', Object.assign({ x: x1, y: y1, x1, y1, x2, y2, width, dur: Math.max(0.05, dur), color: '#ff2e3c' }, opts));
    this.telegraphs.push(t);
    return t;
  }
  /** Spawn portal swirl on the ground. opts {size, color} */
  portal(x, y, dur = 0.6, opts = {}) {
    const size = opts.size || 1, color = opts.color || '#6d4dff';
    this.ground.push({ k: 'portal', x, y, dur: Math.max(0.2, dur), t: 0, size, color, em: 0 });
    this.light(x, y - 20, 210 * size, color, dur + 0.3, 0.95);
    const P = this._p;
    if (P) P.burst('shadow', x, y, (5 + 3 * size) | 0, { r: 36 * size });
  }
  /** Speech bubble above an entity. */
  bubble(entity, str, dur = 2.5) {
    str = speak(String(str));   // character speech: translated (whole sentence) before it is word-wrapped
    for (const b of this.bubbles) if (b.entity === entity) { if (b.str !== str) { b.str = str; b.lines = null; b.t = 0; } b.dur = Math.max(dur, b.t + dur); return b; }
    const b = { entity, str, t: 0, dur, lines: null, w: 0 };
    this.bubbles.push(b);
    return b;
  }
  /** Full-screen color flash. */
  flashScreen(color = '#ffffff', dur = 0.25, alpha = 0.6) { this.screen.push({ color, t: 0, dur: Math.max(0.05, dur), alpha }); }
  /** Timed light (added to the lighting pass). */
  light(x, y, radius, color = '#ffd890', dur = 0.3, intensity = 1) {
    if (this.lights.length > 90) this.lights.shift();
    this.lights.push({ x, y, radius, color, dur: Math.max(0.02, dur), t: 0, intensity });
  }
  /** Ground scorch / splat mark. */
  decal(x, y, r, color = 'rgba(20,10,10,0.45)', dur = 3) {
    if (this.ground.length > 70) { const i = this.ground.findIndex((g) => g.k === 'decal'); if (i >= 0) this.ground.splice(i, 1); }
    this.ground.push({ k: 'decal', x, y, r, color, dur, t: 0 });
  }
  /** Fading tinted copy of a sprite (dash trails). opts {h, flip, color, dur, alpha} */
  afterimage(spriteId, x, y, opts = {}) {
    if (this.top.length > 260) return;
    this.top.push({ k: 'after', id: spriteId, x, y, h: opts.h || 110, flip: !!opts.flip, color: opts.color || '#9fd4ff', dur: opts.dur || 0.25, t: 0, alpha: opts.alpha || 0.6 });
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const w = this.world;
    this.time += dt;
    step(this.top, dt); step(this.ground, dt); step(this.texts, dt); step(this.screen, dt); step(this.lights, dt);
    const kp = Math.min(1, dt * 16);
    for (const o of this.texts) {
      if (o.k === 'num' && o.push !== o.py) o.py += (o.push - o.py) * kp;
      else if (o.k === 'critb' && o.pop > 0) o.pop = Math.max(0, o.pop - dt * 5);
    }
    const P = this._p;
    for (const it of this.top) {
      if (it.k === 'lightning') { it.regen -= dt; if (it.regen <= 0) { it.regen = 0.05; this._bolt(it); } }
      else if (it.k === 'beam' && P) {
        it.em += dt;
        if (it.em > 0.05 && it.t < it.dur * 0.8) {
          it.em = 0;
          const a = Math.atan2(it.y1 - it.y2, it.x1 - it.x2);
          P.burst('spark', it.x2, it.y2, 2, { color: shade(it.color, 0.4), angle: a, spread: 2.2 });
        }
      }
    }
    if (P) {
      for (const g of this.ground) {
        if (g.k !== 'portal') continue;
        g.em += dt * 26 * g.size;
        while (g.em >= 1) {
          g.em -= 1;
          const a = Math.random() * TAU;
          P.burst('magic', g.x + Math.cos(a) * 62 * g.size, g.y + Math.sin(a) * 26 * g.size, 1,
            { colors: ['#9b7bff', '#c9b4ff', '#5f7bff'], vx: -Math.cos(a) * 40, vy: -Math.sin(a) * 20, speed: 0.4 });
        }
      }
    }
    let j = 0;
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i]; b.t += dt;
      if (b.t < b.dur && !(b.entity && b.entity.dead && !b.entity.keep)) this.bubbles[j++] = b;
    }
    this.bubbles.length = j;
    j = 0;
    for (let i = 0; i < this.telegraphs.length; i++) {
      const t = this.telegraphs[i];
      if (!t.done) {
        t.t += dt;
        if (t.follow && !t.follow.dead) { t.x = t.follow.x; t.y = t.follow.y; }
        if (t.t >= t.dur) {
          t.done = true;
          if (t.onDone) t.onDone(w, t);
        }
      } else t.linger -= dt;
      if (t.linger > 0) this.telegraphs[j++] = t;
    }
    this.telegraphs.length = j;
  }

  addLights(lighting) {
    for (const L of this.lights) {
      const k = 1 - L.t / L.dur;
      lighting.add(L.x, L.y, L.radius * (0.7 + 0.3 * k), { color: L.color, intensity: L.intensity * k, glow: 0.8, soft: 0.8 });
    }
    for (const t of this.telegraphs) {
      if (t.light === false || t.cancelled) continue;
      const r = t.type === 'line' ? Math.hypot(t.x2 - t.x1, t.y2 - t.y1) * 0.55 : t.r;
      const cx = t.type === 'line' ? (t.x1 + t.x2) / 2 : t.type === 'cone' ? t.x + Math.cos(t.angle) * t.r * 0.5 : t.x;
      const cy = t.type === 'line' ? (t.y1 + t.y2) / 2 : t.type === 'cone' ? t.y + Math.sin(t.angle) * t.r * 0.5 : t.y;
      lighting.add(cx, cy, r * 1.25 + 40, { color: t.color, intensity: 0.42 + 0.38 * t.progress, glow: 0.32, soft: 0.6 });
    }
    for (const g of this.ground) if (g.k === 'portal') lighting.add(g.x, g.y - 10, 170 * g.size, { color: g.color, intensity: 0.85, glow: 0.9 });
  }

  // ------------------------------------------------------------------ render: ground layer
  renderGround(ctx) {
    for (const g of this.ground) {
      if (g.k === 'decal') {
        const k = g.t / g.dur;
        drawShadow(ctx, g.x, g.y, g.r, g.r * 0.62, 0.34 * (k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3));
      } else if (g.k === 'portal') this._portal(ctx, g);
    }
    for (const t of this.telegraphs) this._telegraph(ctx, t);
  }

  _portal(ctx, g) {
    const k = g.t / g.dur;
    const open = k < 0.22 ? easeOutBack(k / 0.22) : k > 0.82 ? 1 - easeInQuad((k - 0.82) / 0.18) : 1;
    const s = g.size * Math.max(0, open);
    const rx = 70 * s, ry = 29 * s;
    if (rx <= 1) return;
    const op = ctx.globalCompositeOperation;
    glow(ctx, g.x, g.y, rx * 1.7, g.color, 0.5);
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.scale(1, ry / rx);
    const core = portalCore(g.color);
    if (core) ctx.drawImage(core, -rx * 1.08, -rx * 1.08, rx * 2.16, rx * 2.16);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const spin = g.t * 7.5;
    for (let i = 0; i < 6; i++) {
      const rr = rx * (0.92 - (i % 3) * 0.2);
      const a = spin * (1 + (i % 3) * 0.35) + (i * TAU) / 6;
      ctx.lineWidth = Math.max(1, (5.5 - (i % 3) * 1.4) * g.size);
      ctx.strokeStyle = i % 2 ? 'rgba(220,205,255,0.85)' : rgba(g.color, 0.95);
      ctx.beginPath(); ctx.arc(0, 0, rr, a, a + 1.5); ctx.stroke();
    }
    ctx.restore();
    ctx.globalCompositeOperation = op;
    // rising shaft of indigo light
    const sh = shaftSprite(g.color);
    if (sh) {
      ctx.globalCompositeOperation = 'lighter';
      const a0 = ctx.globalAlpha;
      ctx.globalAlpha = a0 * 0.55 * Math.max(0, open);
      ctx.drawImage(sh, g.x - rx * 0.8, g.y - 150 * s, rx * 1.6, 150 * s);
      ctx.globalAlpha = a0;
      ctx.globalCompositeOperation = op;
    }
  }

  _telegraph(ctx, t) {
    if (t.cancelled) return;
    const p = t.progress;
    const fl = t.done ? clamp(t.linger / 0.16, 0, 1) : 0;
    const c = t.color;
    const hot = shade(c, 0.45);
    const pulse = 0.5 + 0.5 * Math.sin(t.t * (7 + 12 * p));
    const A = t.alpha != null ? t.alpha : 1;
    const a0 = ctx.globalAlpha;
    const player = t.team === 'player';
    ctx.save();
    ctx.lineJoin = 'round';
    if (t.type === 'circle') {
      const disc = teleDisc(c);
      const r = t.r;
      if (disc) {
        ctx.globalAlpha = a0 * A * (0.6 + 0.18 * pulse);
        ctx.drawImage(disc, t.x - r, t.y - r, r * 2, r * 2);
        const rp = r * (t.done ? 1 : p);
        if (rp > 1) {
          ctx.globalAlpha = a0 * A * (0.95 + fl * 0.6);
          ctx.drawImage(disc, t.x - rp, t.y - rp, rp * 2, rp * 2);
        }
      }
      ctx.globalAlpha = a0 * A;
      if (!t.done && p > 0.02) {
        ctx.beginPath(); ctx.arc(t.x, t.y, r * p, 0, TAU);
        ctx.lineWidth = 3; ctx.strokeStyle = rgba(hot, 0.55 + 0.35 * p); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(t.x, t.y, r, 0, TAU);
      ctx.lineWidth = 11; ctx.strokeStyle = rgba(c, 0.14 + 0.12 * pulse); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = rgba(hot, 0.75 + 0.25 * pulse * p); ctx.stroke();
      if (fl > 0) { ctx.fillStyle = rgba(hot, 0.5 * fl); ctx.beginPath(); ctx.arc(t.x, t.y, r * (1 + 0.06 * (1 - fl)), 0, TAU); ctx.fill(); }
      if (player) this._dashRing(ctx, t, t.x, t.y, r + 9, hot);
    } else if (t.type === 'cone') {
      const a0c = t.angle - t.arc / 2, a1c = t.angle + t.arc / 2, r = t.r;
      const disc = teleDisc(c);
      ctx.save();
      wedge(ctx, t.x, t.y, r + 2, a0c, a1c);
      ctx.clip();
      if (disc) {
        ctx.globalAlpha = a0 * A * (0.6 + 0.18 * pulse);
        ctx.drawImage(disc, t.x - r, t.y - r, r * 2, r * 2);
        const rp = r * (t.done ? 1 : p);
        if (rp > 1) { ctx.globalAlpha = a0 * A * (0.95 + fl * 0.6); ctx.drawImage(disc, t.x - rp, t.y - rp, rp * 2, rp * 2); }
      }
      ctx.restore();
      ctx.globalAlpha = a0 * A;
      if (!t.done && p > 0.02) {
        ctx.beginPath(); ctx.arc(t.x, t.y, r * p, a0c, a1c);
        ctx.lineWidth = 3; ctx.strokeStyle = rgba(hot, 0.55 + 0.35 * p); ctx.stroke();
      }
      wedge(ctx, t.x, t.y, r, a0c, a1c);
      ctx.lineWidth = 10; ctx.strokeStyle = rgba(c, 0.14 + 0.12 * pulse); ctx.stroke();
      ctx.lineWidth = 3.5; ctx.strokeStyle = rgba(hot, 0.75 + 0.25 * pulse * p); ctx.stroke();
      if (fl > 0) { ctx.fillStyle = rgba(hot, 0.5 * fl); ctx.fill(); }
    } else if (t.type === 'line') {
      const dx = t.x2 - t.x1, dy = t.y2 - t.y1, len = Math.hypot(dx, dy) || 1;
      ctx.translate(t.x1, t.y1); ctx.rotate(Math.atan2(dy, dx));
      const hw = t.width / 2;
      const strip = teleStrip(c);
      if (strip) {
        ctx.globalAlpha = a0 * A * (0.65 + 0.2 * pulse);
        ctx.drawImage(strip, 0, -hw, len, t.width);
        const lp = len * (t.done ? 1 : p);
        if (lp > 1) { ctx.globalAlpha = a0 * A * (1 + fl * 0.5); ctx.drawImage(strip, 0, -hw, lp, t.width); ctx.drawImage(strip, 0, -hw * 0.5, lp, hw); }
      }
      ctx.globalAlpha = a0 * A;
      if (!t.done && p > 0.02) {
        ctx.fillStyle = rgba(hot, 0.7 + 0.3 * p); ctx.fillRect(len * p - 2, -hw, 4, t.width);
      }
      if (t.width >= 16) {
        ctx.lineWidth = 9; ctx.strokeStyle = rgba(c, 0.12 + 0.1 * pulse); ctx.strokeRect(0, -hw, len, t.width);
        ctx.lineWidth = 3; ctx.strokeStyle = rgba(hot, 0.75 + 0.25 * pulse * p); ctx.strokeRect(0, -hw, len, t.width);
        // chevrons flowing along the attack direction
        ctx.strokeStyle = rgba(hot, 0.5); ctx.lineWidth = 3;
        const cw = Math.min(hw * 0.5, 22);
        for (let x = 30 + ((t.t * 240) % 64); x < len - 12; x += 64) {
          ctx.beginPath(); ctx.moveTo(x - cw, -cw); ctx.lineTo(x, 0); ctx.lineTo(x - cw, cw); ctx.stroke();
        }
      } else {
        ctx.lineWidth = 2; ctx.strokeStyle = rgba(hot, 0.6 + 0.3 * pulse); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
      }
      if (fl > 0) { ctx.fillStyle = rgba(hot, 0.55 * fl); ctx.fillRect(0, -hw * (1 + 0.15 * (1 - fl)), len, t.width * (1 + 0.15 * (1 - fl))); }
    }
    ctx.restore();
    ctx.globalAlpha = a0;
  }

  _dashRing(ctx, t, x, y, r, color) {
    if (!ctx.setLineDash) return;
    ctx.setLineDash(DASH);
    ctx.lineDashOffset = -t.t * 70;
    ctx.lineWidth = 3; ctx.strokeStyle = rgba(color, 0.75);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.setLineDash(NO_DASH);
  }

  // ------------------------------------------------------------------ render: glow layer (after lighting)
  renderTop(ctx) {
    this._teleEcho(ctx);
    for (const it of this.top) {
      switch (it.k) {
        case 'slash': this._slash(ctx, it); break;
        case 'ring': this._ring(ctx, it); break;
        case 'burst': this._burst(ctx, it); break;
        case 'shock': this._shock(ctx, it); break;
        case 'impact': this._impact(ctx, it); break;
        case 'beam': this._beam(ctx, it); break;
        case 'lightning': this._lightning(ctx, it); break;
        case 'after': {
          const k = it.t / it.dur;
          drawSprite(ctx, it.id, it.x, it.y, { h: it.h, flip: it.flip, alpha: it.alpha * (1 - k), tint: it.color, tintAlpha: 0.85 });
          break;
        }
        default: break;
      }
    }
  }

  /** Faint additive rim over telegraphs that sit in darkness, so warnings stay readable outside the light. */
  _teleEcho(ctx) {
    if (!this.telegraphs.length) return;
    const w = this.world;
    const op = ctx.globalCompositeOperation, a0 = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter';
    for (const t of this.telegraphs) {
      if (t.cancelled || t.done) continue;
      const lit = w && w.lightAt ? w.lightAt(t.x, t.y) : 0;
      if (lit > 0.6) continue;
      const k = (1 - lit) * (t.alpha != null ? t.alpha : 1) * (0.22 + 0.25 * t.progress);
      ctx.globalAlpha = a0 * k;
      ctx.strokeStyle = shade(t.color, 0.3);
      ctx.lineWidth = 3;
      if (t.type === 'circle') { ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, TAU); ctx.stroke(); }
      else if (t.type === 'cone') { wedge(ctx, t.x, t.y, t.r, t.angle - t.arc / 2, t.angle + t.arc / 2); ctx.stroke(); }
      else { ctx.lineWidth = Math.max(2, Math.min(6, t.width * 0.25)); ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke(); }
    }
    ctx.globalCompositeOperation = op; ctx.globalAlpha = a0;
  }

  _slash(ctx, it) {
    const t = it.t, k = t / it.dur;
    const head = easeOutCubic(Math.min(1, t / it.sweep));
    const tail = easeInQuad(clamp((t - it.sweep * 0.35) / (it.dur - it.sweep * 0.35), 0, 1));
    if (head - tail < 0.02) return;
    const dir = it.flip ? -1 : 1;
    const a0 = it.angle - (dir * it.arc) / 2;
    const at = a0 + dir * it.arc * tail, ah = a0 + dir * it.arc * head;
    const R = it.radius * (0.9 + 0.12 * head);
    const thick = it.radius * it.width * (1.1 - 0.45 * k);
    const fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
    const N = 22;
    const op = ctx.globalCompositeOperation, ga = ctx.globalAlpha;
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.scale(1, SQUASH);
    ctx.globalCompositeOperation = 'lighter';
    // soft colored bloom
    crescentPath(ctx, at, ah, R, thick * 0.22, thick * 1.35, N);
    ctx.fillStyle = rgba(it.edge, 0.2 * fade); ctx.fill();
    // motion smear: a ghost band trailing behind the head
    const sm = a0 + dir * it.arc * Math.max(tail, head - 0.55);
    crescentPath(ctx, at, sm + (ah - sm) * 0.6, R * 0.97, thick * 0.05, thick * 0.9, 14);
    ctx.fillStyle = rgba(it.edge, 0.25 * fade); ctx.fill();
    // colored edge band
    crescentPath(ctx, at, ah, R, thick * 0.08, thick, N);
    ctx.fillStyle = rgba(it.edge, 0.85 * fade); ctx.fill();
    // white/yellow core along the leading rim
    crescentPath(ctx, at, ah, R, 0, thick * 0.55, N);
    ctx.fillStyle = rgba(it.core, 0.95 * fade); ctx.fill();
    crescentPath(ctx, at, ah, R + 1, 0, thick * 0.16, N);
    ctx.fillStyle = rgba('#ffffff', fade); ctx.fill();
    // speed lines outside the arc
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(it.core, 0.55 * fade);
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const rr = R + 8 + i * 9, span = Math.abs(ah - at) * (0.55 - i * 0.13);
      ctx.beginPath(); ctx.arc(0, 0, rr, dir > 0 ? ah - span : ah, dir > 0 ? ah : ah + span); ctx.stroke();
    }
    ctx.restore();
    // head flare
    if (k < 0.6) {
      const hx = it.x + Math.cos(ah) * R, hy = it.y + Math.sin(ah) * R * SQUASH;
      glow(ctx, hx, hy, thick * 1.6, it.core, 0.7 * (1 - k / 0.6), 0.5);
    }
    ctx.globalCompositeOperation = op; ctx.globalAlpha = ga;
  }

  _ring(ctx, it) {
    const k = it.t / it.dur;
    const r = it.r0 + (it.r1 - it.r0) * easeOutCubic(k);
    const a = 1 - k;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    if (k < 0.35) glow(ctx, it.x, it.y, r * 1.05, it.color, 0.22 * (1 - k / 0.35));
    ctx.beginPath(); ctx.arc(it.x, it.y, Math.max(1, r), 0, TAU);
    ctx.lineWidth = it.width * (1 - k * 0.6) * 2.6; ctx.strokeStyle = rgba(it.color, 0.25 * a); ctx.stroke();
    ctx.lineWidth = it.width * (1 - k * 0.6); ctx.strokeStyle = rgba(it.color, 0.9 * a); ctx.stroke();
    ctx.lineWidth = Math.max(1, it.width * 0.32 * (1 - k)); ctx.strokeStyle = rgba('#ffffff', 0.85 * a); ctx.stroke();
    ctx.globalCompositeOperation = op;
  }

  _burst(ctx, it) {
    const t = it.t, k = t / it.dur, r = it.r;
    // white-hot flash
    if (t < 0.12) {
      const f = 1 - t / 0.12;
      glow(ctx, it.x, it.y - 20, r * (0.9 + 0.8 * (1 - f)), '#ffffff', f, 0.6);
    }
    glow(ctx, it.x, it.y - 20, r * (1.1 + 0.9 * easeOutCubic(k)), it.color, 0.4 * (1 - k), 0.3);
    // fireball puffs: white -> hot -> color, expanding and rising
    const P = it.puffs;
    const a0 = ctx.globalAlpha;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < it.n; i++) {
        const o = i * 5;
        const kp = clamp((t - P[o + 4]) / (it.dur * 0.85), 0, 1);
        if (kp <= 0 || kp >= 1) continue;
        const e = easeOutCubic(kp);
        const px = it.x + Math.cos(P[o]) * P[o + 1] * e;
        const py = it.y - 22 + Math.sin(P[o]) * P[o + 1] * 0.55 * e - P[o + 3] * kp;
        const s = P[o + 2] * (0.45 + 0.75 * e);
        if (pass === 0) {
          // body: saturated fire ball that darkens into smoke (normal blend keeps the hue from washing out)
          const spr = glowSpriteFor(kp < 0.4 ? it.color : it.smoke);
          if (!spr) continue;
          ctx.globalAlpha = a0 * Math.pow(1 - kp, 1.2) * (kp < 0.4 ? 0.9 : 0.7);
          ctx.drawImage(spr, px - s, py - s, s * 2, s * 2);
        } else if (kp < 0.55) {
          // hot additive core
          glow(ctx, px, py, s * (0.75 - kp * 0.6), kp < 0.18 ? '#fff6dc' : it.hot, (1 - kp / 0.55) * 0.85, 0.55);
        }
      }
    }
    ctx.globalAlpha = a0;
  }

  _shock(ctx, it) {
    const k = it.t / it.dur;
    const r = it.r * easeOutCubic(k);
    const a = 1 - k;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath(); ctx.ellipse(it.x, it.y, Math.max(1, r), Math.max(1, r * 0.72), 0, 0, TAU);
    ctx.lineWidth = 16 * a + 2; ctx.strokeStyle = rgba(it.color, 0.28 * a); ctx.stroke();
    ctx.lineWidth = 4 * a + 1; ctx.strokeStyle = rgba('#ffffff', 0.8 * a); ctx.stroke();
    ctx.globalCompositeOperation = op;
  }

  _impact(ctx, it) {
    const k = it.t / it.dur;
    const s = (k < 0.25 ? easeOutBack(k / 0.25) : 1 - (k - 0.25) / 0.75) * 46 * it.scale;
    if (s <= 1) return;
    const spr = flareSprite(it.color);
    glow(ctx, it.x, it.y, s * 1.6, it.color, 0.5 * (1 - k));
    if (!spr) return;
    const op = ctx.globalCompositeOperation, a0 = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.save();
    ctx.translate(it.x, it.y); ctx.rotate(it.rot);
    ctx.drawImage(spr, -s, -s, s * 2, s * 2);
    ctx.restore();
    ctx.globalCompositeOperation = op; ctx.globalAlpha = a0;
  }

  _beam(ctx, it) {
    const k = it.t / it.dur;
    const open = Math.min(1, it.t / 0.06);
    const fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    const wv = it.width * (0.92 + 0.16 * Math.sin(it.t * 60 + it.seed)) * open * (k < 0.7 ? 1 : 0.35 + 0.65 * fade);
    const dx = it.x2 - it.x1, dy = it.y2 - it.y1, len = Math.hypot(dx, dy) || 1;
    const op = ctx.globalCompositeOperation;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(it.x1, it.y1); ctx.rotate(Math.atan2(dy, dx));
    ctx.lineCap = 'round';
    hline(ctx, len, wv * 2.6, rgba(it.color, 0.2 * fade));
    hline(ctx, len, wv * 1.35, rgba(it.color, 0.75 * fade));
    // jittering hot core
    ctx.beginPath();
    const seg = Math.max(4, Math.min(24, (len / 40) | 0));
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, x = u * len;
      const y = Math.sin(u * 22 + it.t * 70 + it.seed) * wv * 0.12 * Math.sin(Math.PI * u);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.lineWidth = wv * 0.5; ctx.strokeStyle = rgba('#ffffff', 0.95 * fade); ctx.stroke();
    // energy rings travelling down the beam
    ctx.strokeStyle = rgba(shade(it.color, 0.6), 0.5 * fade); ctx.lineWidth = 2;
    for (let x = (it.t * 900) % 90; x < len; x += 90) {
      ctx.beginPath(); ctx.ellipse(x, 0, wv * 0.18, wv * 0.85, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    ctx.globalCompositeOperation = op;
    glow(ctx, it.x1, it.y1, wv * 2.4 + 20, it.color, 0.75 * fade, 0.4);
    glow(ctx, it.x1, it.y1, wv * 0.9 + 8, '#ffffff', 0.8 * fade, 0.6);
    glow(ctx, it.x2, it.y2, wv * 3 + 30, it.color, 0.8 * fade, 0.4);
  }

  _lightning(ctx, it) {
    const k = it.t / it.dur;
    const a = k < 0.15 ? 1 : 1 - (k - 0.15) / 0.85;
    const op = ctx.globalCompositeOperation;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const n = BOLT_SEG + 1;
    // offset blue strand (bolts mix purple, blue and white)
    ctx.save(); ctx.translate(5, -3);
    polyPath(ctx, it.pts, n); ctx.lineWidth = 3; ctx.strokeStyle = rgba('#6f9bff', 0.55 * a); ctx.stroke();
    ctx.restore();
    polyPath(ctx, it.pts, n);
    ctx.lineWidth = 28; ctx.strokeStyle = rgba(it.color, 0.18 * a); ctx.stroke();
    ctx.lineWidth = 11; ctx.strokeStyle = rgba(it.color, 0.85 * a); ctx.stroke();
    ctx.lineWidth = 4.5; ctx.strokeStyle = rgba('#ffffff', a); ctx.stroke();
    for (let b = 0; b < it.brn; b++) {
      polyPath(ctx, it.br[b], 6);
      ctx.lineWidth = 6; ctx.strokeStyle = rgba(it.color, 0.65 * a); ctx.stroke();
      ctx.lineWidth = 2.2; ctx.strokeStyle = rgba('#ffffff', 0.9 * a); ctx.stroke();
    }
    ctx.restore();
    ctx.globalCompositeOperation = op;
    glow(ctx, it.x2, it.y2, 90, it.color, 0.85 * a, 0.3);
    glow(ctx, it.x1, it.y1, 50, it.color, 0.6 * a, 0.3);
  }

  // ------------------------------------------------------------------ render: text layer (unlit)
  /** Numbers, stickers, speech bubbles (drawn last in world space). */
  renderText(ctx) {
    this._res = ctxScale(ctx);   // bake resolution of the cached number / sticker sprites
    for (let i = 0; i < this.texts.length; i++) {
      const it = this.texts[i];
      if (it.k === 'num') this._num(ctx, it);
      else if (it.k === 'sticker') this._sticker(ctx, it);
      else if (it.k === 'critb') this._critBadge(ctx, it);
    }
    if (!Q.bubbles) return;   // Options > Graphics > Speech & emote bubbles
    if (this.bubbles.length > 1) {
      this._stackBubbles(ctx);
      // lifted bubbles first, so the lower bubbles cover their long tails
      const order = this._order || (this._order = []);
      order.length = 0;
      for (const b of this.bubbles) order.push(b);
      order.sort((a, b) => (b.lift || 0) - (a.lift || 0));
      for (const b of order) this._bubble(ctx, b);
    } else for (const b of this.bubbles) this._bubble(ctx, b);
  }

  /** Heroes standing close together: lift later bubbles above earlier ones so they never overlap. */
  _stackBubbles(ctx) {
    const placed = this._placed || (this._placed = []);
    let n = 0;
    for (const b of this.bubbles) {
      const e = b.entity;
      if (!e) continue;
      this._bubbleMeasure(ctx, b);
      const w = b.w + 40, h = b.lines.length * Math.round((b.size || 27) * 1.22) + 20;
      const bx = e.x + 6 - 34, by0 = e.y - (e.height || 100) - 44 - 18 - h;
      let lift = 0;
      for (let pass = 0; pass < 4; pass++) {
        let moved = false;
        const by = by0 - lift;
        for (let i = 0; i < n; i++) {
          const q = placed[i];
          if (bx < q.x + q.w + 8 && bx + w + 8 > q.x && by < q.y + q.h + 30 && by + h + 30 > q.y) { lift += by + h + 30 - q.y; moved = true; break; }
        }
        if (!moved) break;
      }
      b.lift = (b.lift || 0) + (lift - (b.lift || 0)) * 0.3;
      const q = placed[n] || (placed[n] = { x: 0, y: 0, w: 0, h: 0 });
      q.x = bx; q.y = by0 - b.lift; q.w = w; q.h = h; n++;
    }
  }

  _num(ctx, it) {
    const t = it.t, k = t / it.dur;
    const peak = it.crit ? 1.85 : it.heal ? 1.35 : 1.5;
    let s;
    if (t < 0.07) s = lerp(0.35, peak, t / 0.07);
    else if (t < 0.22) s = lerp(peak, 1, easeOutCubic((t - 0.07) / 0.15));
    else s = 1 - Math.max(0, k - 0.78) * 1.2;
    const y = it.y - it.py - it.rise * easeOutCubic(Math.min(1, t / 0.65)) - 14 * k;
    const x = it.x + it.vx * easeOutCubic(k);
    const a = k < 0.72 ? 1 : 1 - (k - 0.72) / 0.28;
    if (a <= 0 || s <= 0) return;
    if (it.crit) glow(ctx, x, y, it.size * 1.25 * s, '#ffa51c', 0.55 * a);
    ctx.save();
    ctx.translate(x, y);
    if (it.rot) ctx.rotate(it.rot * (t < 0.2 ? 1 + Math.sin(t * 60) * 0.6 : 1));
    ctx.scale(s, s);
    // cached sprite: outlined + gradient text baked once per number (was strokeText + fillText + gradient per frame)
    textCached(ctx, it.str, 0, 0, { size: it.size, color: it.color, stroke: DARK, sw: Math.max(6, it.size * 0.24), alpha: a, gradient: it.grad, res: this._res });
    ctx.restore();
  }

  _sticker(ctx, it) {   // a slim lacquer tag (game/war_banner.js), not the old comic burst
    const t = it.t, k = t / it.dur, a = Math.min(1, t / 0.12) * (k < 0.78 ? 1 : 1 - (k - 0.78) / 0.22);
    if (a <= 0) return;
    if (!it.w) it.w = measure(ctx, it.str, 40, 'body', 800) || it.str.length * 22;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(it.x, it.y - 26 * easeOutCubic(k));
    const size = warTag(ctx, it.str, it.color, it.w);
    textCached(ctx, it.str, 0, 0, { size, font: 'body', weight: 800, color: '#fbf0d6', stroke: '#160a08', sw: 4, res: this._res });
    ctx.restore();
  }

  /** Baked burst + "CRITICAL!" label for a badge variant / number length (cached per size + resolution). */
  _critBg(v, len, res, st = 'crit') {
    res = Math.min(3, Math.max(0.5, Math.ceil(res * 4) / 4));
    const lbl = tr(CB_STYLES[st].label), key = st + '|' + v + '|' + len + '|' + res + '|' + lbl;   // label follows the language (Thai: คริติคอล! / เวทมนตร์!)
    let e = CB_CACHE.get(key);
    if (e !== undefined) return e;
    const rx = cbRx(len), ry = CB.ry, pw = rx * 1.12 + 26, ph = ry * 1.12 + 26 + 30;   // + room for the label above
    const c = createCanvas(pw * 2 * res, ph * 2 * res), g = c && c.getContext ? c.getContext('2d') : null;
    e = null;
    if (g) {
      g.scale(res, res); g.translate(pw, ph);
      this._critBurst(g, v, rx, ry, lbl, st);
      e = { c, w: pw * 2, h: ph * 2 };
    }
    if (CB_CACHE.size > 48) CB_CACHE.delete(CB_CACHE.keys().next().value);
    CB_CACHE.set(key, e);
    return e;
  }
  _critBurst(g, v, rx, ry, lbl = 'CRITICAL!', st = 'crit') {
    const R = cbRadii(v), S = CB_STYLES[st];
    g.lineJoin = 'round';
    burstPath(g, R, rx, ry);
    g.lineWidth = 12; g.strokeStyle = CB.ink; g.stroke();
    g.fillStyle = S.fill; g.fill();
    g.lineWidth = 4; g.strokeStyle = S.rim; g.stroke();
    burstPath(g, R, rx * 0.78, ry * 0.7);
    g.fillStyle = S.inner; g.fill();
    // label: lettering of the skill CRITICAL! sticker (white -> light red, dark ink outline + drop shadow) across the top of the burst
    textCached(g, lbl, 2, -ry * 0.48 + 4, { size: CB.label, color: DARK, stroke: DARK, sw: 11 });
    textCached(g, lbl, 0, -ry * 0.48, { size: CB.label, color: '#ffffff', stroke: DARK, sw: 8.5, gradient: S.labelGrad });
  }
  _critBadge(ctx, it) {
    const t = it.t, k = t / it.dur;
    let s;
    if (t < 0.08) s = lerp(0.3, 1.32, t / 0.08);
    else if (t < 0.22) s = lerp(1.32, 0.94, easeOutCubic((t - 0.08) / 0.14));
    else if (t < 0.32) s = lerp(0.94, 1, (t - 0.22) / 0.1);
    else s = 1 - Math.max(0, k - 0.8) * 0.8;
    s = (s + it.pop * 0.2) * it.sc;
    const a = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
    if (a <= 0 || s <= 0) return;
    const sh = t < 0.3 ? 1 - t / 0.3 : 0;
    const up = easeOutCubic(Math.min(1, k * 1.15));   // shoots up fast, slows near the top
    const x = it.x + (it.drift || 0) * up + Math.sin(t * 95 + it.ph) * 7 * sh;
    const y = it.y - (it.rise || 46) * up + Math.cos(t * 83 + it.ph) * 3 * sh;
    const st = it.st || 'crit', S = CB_STYLES[st];
    const len = Math.min(8, it.str.length), rx = cbRx(len), ry = CB.ry;
    glow(ctx, x, y, rx * 1.25 * s, S.glow, 0.5 * a);
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(x, y);
    ctx.rotate(it.rot + Math.sin(t * 60) * 0.08 * sh);
    ctx.scale(s, s);
    // comic action lines (first moments only)
    if (t < 0.32) {
      const f = 1 - t / 0.32;
      ctx.strokeStyle = rgba('#ffffff', 0.9 * f); ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * TAU + it.ph, r0 = 1.08 + (1 - f) * 0.35, r1 = r0 + 0.3;
        ctx.moveTo(Math.cos(ang) * rx * r0, Math.sin(ang) * ry * r0);
        ctx.lineTo(Math.cos(ang) * rx * r1, Math.sin(ang) * ry * r1);
      }
      ctx.stroke();
    }
    const res = (this._res || 1) * it.sc;
    const bg = this._critBg(it.v, len, res, st);
    if (bg) ctx.drawImage(bg.c, -bg.w / 2, -bg.h / 2, bg.w, bg.h);
    else this._critBurst(ctx, it.v, rx, ry, tr(S.label), st);   // no offscreen canvas (headless without one): draw live
    // red damage number inside the burst
    textCached(ctx, it.str, 3, ry * 0.2 + 5, { size: CB.num, color: CB.ink, stroke: CB.ink, sw: 15, res });
    textCached(ctx, it.str, 0, ry * 0.2, { size: CB.num, color: S.numGrad[1], stroke: CB.ink, sw: 11, gradient: S.numGrad, res });
    if (it.tag) {   // small tag on the badge's top-right (THIEF double attack that also crit: red CRIT!)
      const tl = tr(it.tag), tx = rx * 0.66, ty = -ry * 0.98;
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(0.18);
      textCached(ctx, tl, 2, 3, { size: 30, color: CB.ink, stroke: CB.ink, sw: 9, res });
      textCached(ctx, tl, 0, 0, { size: 30, color: '#ff3a3a', stroke: CB.ink, sw: 7, gradient: CB_STYLES.crit.labelGrad, res });
      ctx.restore();
    }
    ctx.restore();
  }

  /** Wrap a bubble's text once (b.lines, b.w, b.size). Thai has no spaces (user 2026-10-25: "อย่าให้ข้อความที่ตัวละครพูดหลุดออกจาก
   *  กรอบ ทำบรรทัดสองหรือสาม"): break at Thai word boundaries (Intl.Segmenter) or spaces, greedy up to maxW, at most 3 lines (a
   *  longer line shrinks the font a step until it fits). */
  _bubbleMeasure(ctx, b) {
    if (b.lines) return;
    const maxW = 400;
    const units = bubbleUnits(String(b.str));
    for (const size of [27, 24, 21, 19]) {
      const lines = []; let cur = '';
      for (const u of units) {
        const t = cur + u;
        if (cur && measure(ctx, t.trim(), size, 'body', 700) > maxW) { lines.push(cur.trim()); cur = u.trimStart(); } else cur = t;
      }
      if (cur.trim()) lines.push(cur.trim());
      if (lines.length <= 3 || size === 19) { b.lines = lines.slice(0, 3); b.size = size; break; }
    }
    b.w = 0;
    for (const l of b.lines) b.w = Math.max(b.w, Math.min(maxW, measure(ctx, l, b.size, 'body', 700)));
    // typewriter steps at WORD ends (2026-11-08): a new prefix each frame was a new text bitmap + GPU upload each frame; Thai words also keep
    // their vowel / tone marks together
    b.cuts = b.lines.map((l) => { const c = []; let n = 0; for (const u of bubbleUnits(l)) { n += u.length; c.push(n); } return c; });
  }

  _bubble(ctx, b) {
    const e = b.entity;
    if (!e) return;
    this._bubbleMeasure(ctx, b);
    const size = b.size || 27, lh = Math.round(size * 1.22);
    const k = b.t / b.dur;
    const s = b.t < 0.2 ? easeOutBack(b.t / 0.2) : 1;
    const a = k > 0.9 ? 1 - (k - 0.9) / 0.1 : 1;
    if (a <= 0 || s <= 0) return;
    const w = b.w + 40, h = b.lines.length * lh + 20;
    const ax = e.x + 6, ay = e.y - (e.height || 100) - 44;      // tail tip
    const L = Math.round(b.lift || 0);                           // lifted above neighbours (whole px: the baked box below is reused)
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.translate(ax, ay);
    const sc = bakeScale(ctx);
    ctx.scale(s, s);
    // box + tail drawn around the tail tip (0, 0): BAKED once per size / lift (2026-11-08: rounded outline + tail were built every frame), then
    // only scaled (pop-in) and faded
    const bx = -34, by = -18 - h - L;
    bake(ctx, 'fxb:' + w + '|' + h + '|' + L, 'b', bx - 8, by - 8, w + 22, h + 30 + L, (ctx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';   // drop shadow
      roundRect(ctx, bx + 5, by + 7, w, h, 12); ctx.fill();
      ctx.lineJoin = 'round';   // outline + body + tail
      ctx.fillStyle = '#fbf6ea'; ctx.strokeStyle = '#1c1218'; ctx.lineWidth = 5;
      ctx.beginPath(); roundRectPath(ctx, bx, by, w, h, 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx + 22, by + h - 2); ctx.lineTo(-2, 0); ctx.lineTo(bx + 52, by + h - 2); ctx.closePath();
      ctx.stroke(); ctx.fill();
      ctx.beginPath(); roundRectPath(ctx, bx, by, w, h, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(190,170,140,0.45)'; ctx.lineWidth = 2;   // inner bevel
      ctx.beginPath(); ctx.moveTo(bx + 12, by + h - 5); ctx.lineTo(bx + w - 12, by + h - 5); ctx.stroke();
    }, 8, sc);
    // typewriter text, a word at a time
    let left = Math.floor(b.t * 48);
    for (let i = 0; i < b.lines.length && left > 0; i++) {
      const line = b.lines[i];
      let n = line.length;
      if (left < line.length) { n = 0; const C = (b.cuts && b.cuts[i]) || []; for (const c of C) { if (c <= left) n = c; else break; } }
      left -= line.length;
      if (n > 0) text(ctx, n >= line.length ? line : line.slice(0, n), bx + 20, by + 10 + lh * 0.5 + i * lh + 1, { size, font: 'body', weight: 700, color: '#2a1a1e', sw: 0, align: 'left' });
    }
    ctx.restore();
  }

  /** Screen-space overlays (flashes). Called after the camera transform is removed. */
  renderScreen(ctx) {
    if (!this.screen.length) return;
    for (const f of this.screen) {
      const k = f.t / f.dur;
      const a = k < 0.08 ? f.alpha * (k / 0.08) : f.alpha * Math.pow(1 - (k - 0.08) / 0.92, 1.6);
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = f.color;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.globalAlpha = 1;
  }

  clear() {
    this.top.length = 0; this.ground.length = 0; this.telegraphs.length = 0; this.texts.length = 0;
    this.bubbles.length = 0; this.screen.length = 0; this.lights.length = 0;
  }
}

// ------------------------------------------------------------------ module helpers (no per-frame closures)
function glowSpriteFor(c) { return glowSprite(c, 0.55); }
function step(arr, dt) {
  let j = 0;
  for (let i = 0; i < arr.length; i++) { const it = arr[i]; it.t += dt; if (it.t < it.dur) arr[j++] = it; }
  arr.length = j;
}
function wedge(ctx, x, y, r, a0, a1) {
  ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a0, a1); ctx.closePath();
}
function hline(ctx, len, lw, style) {
  ctx.lineWidth = Math.max(0.5, lw); ctx.strokeStyle = style;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
}
function roundRectPath(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const warmCache = new Map();
function isWarm(c) {
  let v = warmCache.get(c);
  if (v === undefined) {
    const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(c || '');
    if (m) { const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16); v = r > 180 && r >= g && b < 150; }
    else v = true;
    warmCache.set(c, v);
  }
  return v;
}

/** Break points of a bubble line: words (Thai via Intl.Segmenter), each keeping its trailing spaces. */
const SEG = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
function bubbleUnits(str) {
  if (SEG) return Array.from(SEG.segment(str), (x) => x.segment);
  return str.split(/(?<= )/);
}
