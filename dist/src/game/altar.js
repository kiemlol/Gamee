// Capture FLAG (Rules agent, V2 — GDD_V2 §2). The V1 Light Altar keeps its code identity (class Altar, kind 'altar',
// world.altars, pray(), _prayDone(), extinguish(), addLight(), lit / light / everLit / main / quest / radiusMul /
// decayMul / prayProgress) so every other module keeps working, but the player only ever sees a FLAG:
//  * neutral = torn grey cloth (props/flag_neutral). Hold Interact within 130 px to capture: 1.4 / 1.1 / 0.9 / 0.75 s
//    for 1-4 capturers (prayRate mods + Rosa's trait apply). An enemy within 130 px CONTESTS it (progress pauses).
//  * V2.1 TYPES: every flag has a fixed `type` (green / blue / red / yellow, rolled by arena.js; flag_zone.js has the
//    effects). Neutral = grey cloth faintly tinted + a type emblem and a faint dashed zone ring; captured = the cloth in
//    the type colour (props/flag_<type>), a subtle coloured ground ring at the zone edge (zoneR 380). Flags give NO
//    light (no pool / glow / god-rays): night is never punched open by a flag. The first yellow capture of a room
//    summons a spirit ally (spirit.js). Capture: burst + confetti + "FLAG CAPTURED!", feathers +1 (first capture).
//  * no time decay: `light` is the flag's HOLD (0..100, ring under the flag). Monsters within 150 px with no hero within
//    150 px drain 12/s each (max 30/s, x decayMul); heroes holding Interact restore it fast; guarded flags regain it
//    slowly. At 0 the flag FALLS: back to neutral grey, light out, "FLAG LOST!" (events 'flagLost').
//  * extinguish() tears a flag down to neutral; addLight(-x) drains x Hold (Dark Pulse); addLight(+x) on a neutral flag
//    adds capture progress.
// The cloth waves procedurally: the sprite's cloth area is drawn in vertical slices displaced by a travelling sine
// (amplitude grows away from the pole) with shaded troughs / lit crests; the pole, rope and stone base stay still.
import { tr } from '../core/i18n.js';
import { Entity } from './entity.js';
import { drawShadow, text, ring, keyPrompt, diamond, arrowMarker } from '../core/render.js';
import { assets } from '../core/assets.js';
import { createCanvas } from '../core/env.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { clamp, rng } from '../core/math.js';
import { ALTAR, COMBAT, TRAITS, PLAYER_COLORS, FLAG_COLORS, partyColor, prayTimeFor } from '../data/config.js';
import { heal } from './combat.js';
import { FLAG_TYPES, flagType } from './flag_zone.js';
import { summonSpirit } from './spirit.js';
import { drawIcon } from './hud_util.js';
import { spawnFeathers } from './pickups.js';
import { scoreFlag, scoreLight } from './scoreboard.js';   // TAB scoreboard counters

const TAU = Math.PI * 2;
export const FLAG_H = 236;        // on-screen height of the flag sprite (pole tip to base)
const CLOTH_K = 0.72;             // cloth centre height as a fraction of FLAG_H (beams, glows, labels)
const TOP_K = 0.97;               // pole tip
const LOW = 35;                   // "they're taking our flag" warning threshold (Hold)
const NEUTRAL_COL = '#c9c4d6';
const CAPTURE_LINES = ['Raise the flag!', 'This spot is ours!', 'Flag time!', 'Hold it right here!'];
const LOST_LINES = ['They took our flag!', 'Our flag fell!', 'Get it back!'];
const WON_LINES = ['Flag up!', 'Raise it high!', 'Ours now!'];

const typeIdx = (t) => Math.max(0, FLAG_COLORS.indexOf(t));
const ownerColor = (i) => (i >= 0 ? partyColor(i) : NEUTRAL_COL);
const colorIdxOf = (p) => (p ? (p.colorIdx != null ? p.colorIdx : p.slot || 0) : 3);

// ------------------------------------------------------------------ cached sprites (built once, never per frame)
const SPR = {};
/** Small round stone platform the flag stands on (radial slabs). */
function padSprite() {
  if (SPR.pad !== undefined) return SPR.pad;
  const Wd = 400, Hd = 220, c = createCanvas(Wd, Hd);
  SPR.pad = c;
  if (!c) return c;
  const g = c.getContext('2d');
  try {
    const cx = Wd / 2, cy = Hd / 2 - 4, RX = 186, RY = 96, ry = RY / RX;
    g.save(); g.translate(cx, cy); g.scale(1, ry);
    g.fillStyle = 'rgba(20,12,18,0.55)'; g.beginPath(); g.arc(0, 12 / ry, RX + 4, 0, TAU); g.fill();
    g.fillStyle = '#3a3036'; g.beginPath(); g.arc(0, 7 / ry, RX, 0, TAU); g.fill();
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + 0.03, a1 = ((i + 1) / n) * TAU - 0.03;
      g.beginPath(); g.arc(0, 0, RX - 4, a0, a1); g.arc(0, 0, RX * 0.52, a1, a0, true); g.closePath();
      g.fillStyle = i % 2 ? '#8e8478' : '#9b9183'; g.fill();
      g.lineWidth = 6; g.strokeStyle = '#2a2026'; g.stroke();
    }
    g.beginPath(); g.arc(0, 0, RX * 0.52, 0, TAU); g.fillStyle = '#b1a692'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#2a2026'; g.stroke();
    g.beginPath(); g.arc(0, 0, RX - 8, Math.PI * 1.08, Math.PI * 1.92); g.lineWidth = 5; g.strokeStyle = 'rgba(255,240,210,0.35)'; g.stroke();
    g.restore();
  } catch (e) { /* */ }
  return c;
}
/** Solid-colour silhouette of an image (cloth shading / capture flash). */
const SIL = new WeakMap();
function silhouette(img, color) {
  let m = SIL.get(img);
  if (!m) { m = {}; SIL.set(img, m); }
  if (m[color] !== undefined) return m[color];
  const c = createCanvas(img.width, img.height);
  m[color] = c;
  if (!c) return c;
  const g = c.getContext('2d');
  try { g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); } catch (e) { /* */ }
  return c;
}
/**
 * Where the cloth is inside a flag image: u0 = first waving column (just right of the pole + rope), v1 = cloth bottom
 * row. Measured once per image from its alpha (pole = the tallest opaque column); defaults fit the V2 art.
 */
const LAYOUT = new WeakMap();
function layoutOf(img) {
  let L = LAYOUT.get(img);
  if (L) return L;
  const w = img.width || 1, h = img.height || 1;
  L = { u0: Math.round(w * 0.22), v1: Math.round(h * 0.6) };
  try {
    if (w > 32 && h > 32 && w * h < 4e6) {
      const c = createCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, w, h).data;
      if (d && d.length >= w * h * 4) {
        const y0 = Math.round(h * 0.05), y1 = Math.round(h * 0.75), col = new Array(w).fill(0);
        for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) col[x]++;
        let pole = 0;
        for (let x = 1; x < w; x++) if (col[x] > col[pole]) pole = x;
        if (col[pole] > (y1 - y0) * 0.8 && pole < w * 0.6) {
          const u0 = Math.min(w - 8, pole + Math.round(w * 0.07)), xs = pole + Math.round(w * 0.13);
          let top = -1, v1 = -1;
          for (let y = Math.round(h * 0.03); y < h * 0.9; y++) {
            let any = false;
            for (let x = xs; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { any = true; break; }
            if (any && top < 0) top = y;
            else if (!any && top >= 0) { v1 = y; break; }
          }
          if (v1 > h * 0.25) L = { u0, v1: Math.min(h, v1 + 4) };
        }
      }
    }
  } catch (e) { /* headless stub: keep defaults */ }
  LAYOUT.set(img, L);
  return L;
}

/**
 * Draw a flag sprite with its cloth waving. o {t (wave phase time), amp (world px at the tip), speed, flash (0..1 white),
 * tint ('#rgb' overlay colour), tintA, sx/sy (squash), alpha, zoom}
 */
export function drawWavingFlag(ctx, id, x, y, h, o = {}) {
  if (!assets.has(id)) { drawFallbackFlag(ctx, x, y, h, o, id); return; }
  const img = assets.img(id);
  if (!img || !img.width) return;
  const b = assets.bounds(id);
  const sc = (h / Math.max(1, b.h)) * (o.sy || 1), scx = (h / Math.max(1, b.h)) * (o.sx || 1);
  const L = layoutOf(img);
  const iw = img.width, ih = img.height;
  const ox = x - b.footX * scx, oy = y - (b.y + b.h) * sc;
  const a0 = ctx.globalAlpha;
  if (o.alpha != null) ctx.globalAlpha = a0 * o.alpha;
  // still parts: pole + rope (left of u0, full height) and everything below the cloth
  ctx.drawImage(img, 0, 0, L.u0, ih, ox, oy, L.u0 * scx, ih * sc);
  if (L.v1 < ih) ctx.drawImage(img, L.u0, L.v1, iw - L.u0, ih - L.v1, ox + L.u0 * scx, oy + L.v1 * sc, (iw - L.u0) * scx, (ih - L.v1) * sc);
  // waving cloth strips
  const n = 16, sw = (iw - L.u0) / n, t = o.t || 0, amp = o.amp == null ? 5 : o.amp, sp = o.speed || 5.5;
  const dark = silhouette(img, '#1a0f1e'), lite = silhouette(img, '#ffffff');
  const tint = o.tint ? silhouette(img, o.tint) : null;
  const flash = o.flash || 0;
  for (let i = 0; i < n; i++) {
    const sx = L.u0 + i * sw, k = (i + 0.5) / n, env = Math.pow(k, 1.25);
    const ph = t * sp - k * 5.2;
    const dy = Math.sin(ph) * amp * env, dx = -(1 - Math.cos(ph)) * amp * 0.18 * env;
    const X = ox + sx * scx + dx, Y = oy + dy, Wd = (sw + 0.8) * scx, Hd = L.v1 * sc;
    ctx.drawImage(img, sx, 0, sw + 0.8, L.v1, X, Y, Wd, Hd);
    const slope = Math.cos(ph) * env;             // + : crest facing the light, - : trough
    if (dark && slope < -0.05) { ctx.globalAlpha = a0 * (o.alpha != null ? o.alpha : 1) * Math.min(0.3, -slope * 0.32); ctx.drawImage(dark, sx, 0, sw + 0.8, L.v1, X, Y, Wd, Hd); }
    else if (lite && slope > 0.25) { ctx.globalAlpha = a0 * (o.alpha != null ? o.alpha : 1) * Math.min(0.14, (slope - 0.25) * 0.2); ctx.drawImage(lite, sx, 0, sw + 0.8, L.v1, X, Y, Wd, Hd); }
    if (tint && o.tintA > 0) { ctx.globalAlpha = a0 * o.tintA; ctx.drawImage(tint, sx, 0, sw + 0.8, L.v1, X, Y, Wd, Hd); }
    if (flash > 0 && lite) { ctx.globalAlpha = a0 * Math.min(1, flash); ctx.drawImage(lite, sx, 0, sw + 0.8, L.v1, X, Y, Wd, Hd); }
    ctx.globalAlpha = a0 * (o.alpha != null ? o.alpha : 1);
  }
  if (flash > 0 && lite) {   // the still parts flash too
    ctx.globalAlpha = a0 * Math.min(1, flash) * 0.8;
    ctx.drawImage(lite, 0, 0, L.u0, ih, ox, oy, L.u0 * scx, ih * sc);
  }
  ctx.globalAlpha = a0;
}

/** Procedural flag for when the sprite is missing (keeps the look until the art loads). */
function drawFallbackFlag(ctx, x, y, h, o, id) {
  const neutral = /neutral/.test(id);
  const ci = FLAG_COLORS.findIndex((c) => id.endsWith(c));
  const col = neutral ? '#8d8a96' : PLAYER_COLORS[ci >= 0 ? ci : 3];
  const t = o.t || 0, amp = o.amp == null ? 5 : o.amp, sp = o.speed || 5.5;
  const px = x - 6, top = y - h, a0 = ctx.globalAlpha;
  ctx.save();
  ctx.lineJoin = 'round';
  // stone base
  ctx.fillStyle = '#7d756c'; ctx.strokeStyle = '#2a2026'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(x, y - 12, 30, 14, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillRect(x - 30, y - 26, 60, 14); ctx.strokeRect(x - 30, y - 26, 60, 14);
  ctx.beginPath(); ctx.ellipse(x, y - 26, 30, 13, 0, 0, TAU); ctx.fillStyle = '#9b9183'; ctx.fill(); ctx.stroke();
  // pole
  ctx.fillStyle = '#5a3b26'; ctx.fillRect(px - 5, top + 14, 10, h - 36); ctx.strokeRect(px - 5, top + 14, 10, h - 36);
  ctx.beginPath(); ctx.moveTo(px - 7, top + 16); ctx.lineTo(px, top); ctx.lineTo(px + 7, top + 16); ctx.closePath(); ctx.fillStyle = '#8a6a48'; ctx.fill(); ctx.stroke();
  // cloth
  const cw = h * 0.42, ch = h * 0.36, cy0 = top + h * 0.12, steps = 10;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) { const k = i / steps; ctx.lineTo(px + 5 + k * cw, cy0 + Math.sin(t * sp - k * 5.2) * amp * k); }
  for (let i = steps; i >= 0; i--) { const k = i / steps; ctx.lineTo(px + 5 + k * cw - (neutral && i % 2 ? 8 : 0), cy0 + ch + Math.sin(t * sp - k * 5.2) * amp * k); }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(px + 5 + cw * 0.45, cy0 + ch * 0.5 + Math.sin(t * sp - 2.3) * amp * 0.45, ch * 0.18, 0, TAU);
  ctx.fillStyle = neutral ? '#d8d4dc' : '#ffcf3a'; ctx.fill();
  if (o.flash > 0) { ctx.globalAlpha = a0 * Math.min(1, o.flash); ctx.fillStyle = '#fff'; ctx.fillRect(px - 8, top, cw + 16, h); }
  ctx.restore();
}

export class Altar extends Entity {
  constructor(world, o = {}) {
    super({ kind: 'altar', x: o.x, y: o.y, r: ALTAR.bodyR || 30, team: 'neutral', height: FLAG_H });
    this.solid = false;
    this.isFlag = true;
    this.lit = o.lit !== false;                       // captured
    this.type = FLAG_TYPES[o.type] ? o.type : 'green';   // V2.1 fixed flag type (flag_zone.js)
    this.owner = this.lit ? typeIdx(this.type) : -1;   // colour index of the cloth (= the type colour)
    this.light = this.lit ? (o.light != null ? clamp(o.light, 1, 100) : 100) : 0;   // HOLD
    this.main = !!o.main;
    this.quest = !!o.quest;      // Flag Capture target
    this.prayProgress = 0;       // capture progress 0..1
    this.prayers = [];           // players capturing / restoring this step (filled by pray())
    this._praying = [];          // last step's (rendering)
    this.contrib = new Map();    // player -> capture contribution (owner = biggest)
    this.everLit = this.lit;
    this.cycle = o.cycle || 0;   // (V1 compat, flags do not decay)
    this.decayMul = 1;           // Hold drain multiplier (bosses / effects)
    this.radiusMul = 1;          // e.g. eclipse phase 2 (-30 %)
    this.flare = 0;              // capture flash 1 -> 0
    this.bloom = 0;              // 0.25 s zone bloom on capture
    this.grow = this.lit ? 1 : 0;
    this.ghostR = 0;             // collapsing zone after a fall
    this.contested = false; this.contestN = 0;
    this.draining = false; this.drainRate = 0; this.corrupt = 0;
    this.guarded = false;
    this.fallT = 0;              // "FLAG LOST" shake
    this.snap = 0;               // extra cloth wave after a capture
    this.lowWarned = false;
    this.windT = Math.random() * 10; this.windSp = 0.9 + Math.random() * 0.2;
    this._tick = 0;
  }

  // ------------------------------------------------------------------ API (V1 names)
  /** Full zone radius when captured, 0 when neutral. Instant — no fade-in. */
  baseRadius() {
    if (!this.lit) return 0;
    let R = ALTAR.baseRadius;
    const w = this.world;
    if (w && w.mods) R = w.mods.stat(null, 'altarRadius', R);
    return R * this.radiusMul;
  }
  /** Current zone radius (0 when neutral). Used by flag_zone.js (buffs, courage), bots and enemy AI. */
  radius() { return this.baseRadius(); }
  /** Zone radius whether captured or not (neutral flags preview it). */
  get zoneR() {
    let R = ALTAR.baseRadius;
    if (this.world && this.world.mods) R = this.world.mods.stat(null, 'altarRadius', R);
    return R * this.radiusMul;
  }
  /** Type definition {id, name, col, dark, icon, desc} and colour. */
  get typeDef() { return flagType(this.type); }
  get typeColor() { return flagType(this.type).col; }
  /** Register a hero holding Interact at this flag for this step (player.js). */
  pray(player) { if (!this.prayers.includes(player)) this.prayers.push(player); }
  /** Owner's player colour ('#rrggbb'), neutral grey when not captured. */
  color() { return ownerColor(this.lit ? this.owner : -1); }
  /** Hold as 0..1. */
  holdFrac() { return this.lit ? clamp(this.light / 100, 0, 1) : 0; }
  /** Hold 0..100 (0 when neutral) — HUD contract. */
  get hold() { return this.lit ? this.light : 0; }
  /** Cloth colour while captured (null when neutral) — HUD contract. */
  get flagColor() { return this.lit ? ownerColor(this.owner) : null; }
  /** Owner's colour index (-1 neutral). */
  get colorIdx() { return this.lit ? this.owner : -1; }
  /** v < 0: drain Hold (Dark Pulse) / capture progress; v > 0: restore Hold / add capture progress. */
  addLight(v) {
    const w = this.world;
    if (!(v)) return;
    if (!this.lit) {
      this.prayProgress = clamp(this.prayProgress + v / 100, 0, 1);
      if (this.prayProgress >= 1 && w) this._prayDone(w);
      return;
    }
    this.light = clamp(this.light + v, 0, 100);
    if (v < 0 && w) {
      this.corrupt = 1;
      w.fx.ring(this.x, this.y, 150, 40, '#8a4cff', 0.45, 10);
      w.particles.burst('shadow', this.x, this.y - FLAG_H * CLOTH_K, 10, { r: 30 });
    }
    if (this.light <= 0) this._fall(w);
  }
  /** Tear the flag down to neutral (Bone Duke's Extinguish). */
  extinguish() { if (this.lit || this.light > 0) this._fall(this.world, { torn: true }); }
  /** Set captured / neutral without the celebration (room setup, solo assist). */
  setCaptured(colorIdx = 3, hold = 100) {   // (colorIdx ignored since V2.1: the cloth shows the flag type)
    this.lit = true; this.owner = typeIdx(this.type); this.light = clamp(hold, 1, 100); this.everLit = true;
    this.prayProgress = 0; this.grow = 1;
  }

  // ------------------------------------------------------------------ update
  update(dt, world) {
    this.age += dt;
    this.flare = Math.max(0, this.flare - dt * 1.6);
    this.bloom = Math.max(0, this.bloom - dt / 0.25);
    this.snap = Math.max(0, this.snap - dt * 1.2);
    this.fallT = Math.max(0, this.fallT - dt * 2);
    this.corrupt = Math.max(0, this.corrupt - dt * 2.5);
    if (this.ghostR > 0) this.ghostR = Math.max(0, this.ghostR - dt * 1100);
    this.windT += dt * this.windSp * (this.lit ? 1 : 0.7);
    // who is around
    const R2 = ALTAR.holdRange * ALTAR.holdRange, C2 = ALTAR.contestRange * ALTAR.contestRange;
    let monsters = 0, contest = 0, heroes = 0;
    for (const e of world.enemies) {
      if (e.dead || e._killed || e.untargetable || e.hp <= 0) continue;
      const dx = e.x - this.x, dy = e.y - this.y, d2 = dx * dx + dy * dy;
      if (d2 < R2) monsters++;
      if (d2 < C2) contest++;
    }
    for (const p of world.players) {
      if (p.dead || p.downed) continue;
      const dx = p.x - this.x, dy = p.y - this.y;
      if (dx * dx + dy * dy < R2) heroes++;
    }
    this.contestN = contest;
    this.guarded = heroes > 0;
    const n = this.prayers.length;
    // Flag Capture quest flags open when the quest starts (not during the intro card)
    const obj = world.objective;
    this.locked = this.quest && !this.lit && !!obj && obj.started === false;
    this.contested = (contest > 0 || this.locked) && n > 0 && !this.lit;
    this.draining = false; this.drainRate = 0;
    if (!this.lit) {
      if (n > 0 && !world.over) {
        if (this.locked) { /* quest intro: wait for the start */ }
        else if (this.contested) {
          this._tick -= dt;
          if (this._tick <= 0 && world.game) { this._tick = 0.5; world.game.audio.sfx('ui_back', { vol: 0.35, pitch: 0.7 }); }
          if (Math.random() < dt * 14) world.particles.emit('spark', this.x + (Math.random() - 0.5) * 70, this.y - 20 - Math.random() * 40, { n: 1, color: '#ff4a4a' });
        } else {
          const rate = this._rate(world);
          const t = prayTimeFor(n);   // V4.3: 1..MAX_PARTY capturers (config PARTY_SCALE.pray)
          const step = (dt / t) * rate;
          this.prayProgress = Math.min(1, this.prayProgress + step);
          for (const p of this.prayers) { this.contrib.set(p, (this.contrib.get(p) || 0) + step / n); scoreLight(p, (step / n) * 100); }
          this._tick -= dt;
          if (this._tick <= 0 && world.game) { this._tick = 0.32; world.game.audio.sfx('pray', { vol: 0.5, pitch: 0.9 + this.prayProgress * 0.5 }); }
          if (Math.random() < dt * 26) {
            const p = rng.pick(this.prayers);
            world.particles.emit('spark', this.x + (Math.random() - 0.5) * 60, this.y - 10 - Math.random() * 30, { n: 1, color: ownerColor(colorIdxOf(p)) });
          }
          if (Math.random() < dt * 14) world.particles.emit('holy', this.x + 20 + (Math.random() - 0.3) * 90, this.y - FLAG_H * CLOTH_K + (Math.random() - 0.5) * 50, { n: 1 });
          if (this.prayProgress >= 1) this._prayDone(world);
        }
        for (const p of this.prayers) {
          if (!this._praying.includes(p) && p.say && Math.random() < 0.25) p.say((p.hero && p.hero.voice && p.hero.voice.capture) || rng.pick(CAPTURE_LINES), 1.8);
        }
      } else if (this.prayProgress > 0) this.prayProgress = Math.max(0, this.prayProgress - dt * ALTAR.decayProgress);
    } else if (!world.over) {
      if (n > 0 && this.light < 100) {
        // heroes holding Interact pull the flag back up
        const l0 = this.light;
        this.light = Math.min(100, this.light + ALTAR.holdRestore * this._rate(world) * n * dt);
        for (const p of this.prayers) scoreLight(p, (this.light - l0) / n);
        if (Math.random() < dt * 18) world.particles.emit('holy', this.x + (Math.random() - 0.5) * 60, this.y - 30 - Math.random() * FLAG_H * 0.6, { n: 1 });
        this._tick -= dt;
        if (this._tick <= 0 && world.game) { this._tick = 0.35; world.game.audio.sfx('pray', { vol: 0.4, pitch: 1 + this.light / 200 }); }
        if (this.light >= 100) { world.fx.ring(this.x, this.y, 30, 160, ownerColor(this.owner), 0.4, 8); if (world.game) world.game.audio.sfx('pray_done', { vol: 0.5, pitch: 1.3 }); }
      } else if (monsters > 0 && heroes === 0) {
        // monster corruption
        this.drainRate = Math.min(ALTAR.holdDrainMax, ALTAR.holdDrain * monsters) * this.decayMul;
        this.draining = true;
        this.light -= this.drainRate * dt;
        this.corrupt = Math.min(1, this.corrupt + dt * 4);
        if (Math.random() < dt * 16) world.particles.emit('shadow', this.x + (Math.random() - 0.5) * 80, this.y - Math.random() * FLAG_H * 0.8, { n: 1 });
        if (this.light < LOW && !this.lowWarned) {
          this.lowWarned = true;
          if (world.game) world.game.audio.sfx('curse', { vol: 0.35, pitch: 1.4 });
          const ps = world.players.filter((p) => !p.downed && !p.dead && !p.isBot);
          const sp = ps.length ? rng.pick(ps) : null;
          if (sp && sp.say) sp.say("They're taking our flag!", 2.4, true);
        }
        if (this.light <= 0) this._fall(world);
      } else if (heroes > 0 && monsters === 0 && this.light < 100) {
        this.light = Math.min(100, this.light + ALTAR.holdRegen * dt);
      }
      if (this.light > 60) this.lowWarned = false;
    }
    this._praying.length = 0;
    for (const p of this.prayers) this._praying.push(p);
    this.prayers.length = 0;
  }

  /** Average capture-rate multiplier of this step's capturers (prayRate mods, Rosa's trait). */
  _rate(world) {
    let rate = 0;
    for (const p of this.prayers) {
      let r = world.mods.stat(p, 'prayRate', 1);
      if (p.hero && p.hero.id === 'rosa') r *= TRAITS.rosa.prayMul;
      rate += r;
    }
    return this.prayers.length ? rate / this.prayers.length : 1;
  }

  /** Capture complete (V1 name kept: other code listens for 'prayDone'). */
  _prayDone(world) {
    const players = this.prayers.slice();
    let best = null, bv = -1;
    for (const [p, v] of this.contrib) if (v > bv && players.includes(p)) { bv = v; best = p; }
    if (!best) best = players[0] || null;
    const first = !this.everLit;
    this.lit = true; this.owner = typeIdx(this.type);
    this.light = 100; this.prayProgress = 0; this.contrib.clear();
    this.flare = 1; this.bloom = 1; this.snap = 1; this.grow = 1; this.ghostR = 0; this.lowWarned = false;
    this.everLit = true;
    for (const p of players) {
      if (p.track) { p.track.prays = (p.track.prays || 0) + 1; p.track.flags = (p.track.flags || 0) + 1; }
      scoreFlag(p);
      if (p.energy != null) p.energy = Math.min(COMBAT.ultMax, p.energy + COMBAT.ultPerPray * world.mods.stat(p, 'ultGain', 1) * (p.ultChargeMul || 1));
      const fs = world.mods.has('faithful_step');
      if (fs) heal(world, p, 15 * fs, p);
    }
    const R = this.baseRadius(), col = this.typeColor, T = this.typeDef;
    const cy = this.y - FLAG_H * CLOTH_K;
    // the zone appears at once: coloured ring out to the edge + burst + confetti (no light since V2.1)
    world.fx.ring(this.x, this.y, 40, R, col, 0.5, 16);
    world.fx.ring(this.x, this.y, 20, R * 0.6, '#ffffff', 0.25, 8);
    world.particles.burst('holy', this.x + 20, cy, 30, { r: 40 });
    world.particles.burst('confetti', this.x + 20, cy - 20, 34, { r: 50 });
    world.particles.burst('spark', this.x + 20, cy, 18, { r: 24, color: col });
    world.shake(6, 0.25);
    if (world.game) { world.game.audio.sfx('pray_done'); world.game.audio.sfx('level_up', { vol: 0.45, pitch: 1.35 }); }
    world.fx.sticker(this.x, this.y - FLAG_H - 70, 'FLAG CAPTURED!', col);
    world.fx.number(this.x, this.y - FLAG_H - 20, 0, { text: T.name + ': ' + T.desc, color: col });
    if (this.type === 'yellow' && !world._spiritSummoned) summonSpirit(world, this);
    if (first && world.run && !world.over) {
      const run = world.run;
      spawnFeathers(world, this.x + 20, cy, 1, (w, v) => { run.feathers = (run.feathers || 0) + v; });
    }
    if (best && best.say && Math.random() < 0.6) best.say(rng.pick(WON_LINES), 1.8);
    world.events.emit('prayDone', { altar: this, flag: this, players, lit: true });
    world.events.emit('flagCaptured', { flag: this, altar: this, players, owner: this.owner });
  }

  /** The flag falls back to neutral (Hold 0, extinguish). */
  _fall(world, opts = {}) {
    const was = this.lit;
    this.ghostR = Math.max(this.ghostR, was ? this.radius() : 0);
    this.lit = false; this.light = 0; this.prayProgress = 0; this.owner = -1; this.contrib.clear();
    this.fallT = 1; this.snap = 0.6; this.lowWarned = false;
    if (!world || !was) return;
    const cy = this.y - FLAG_H * CLOTH_K;
    world.particles.burst('smoke', this.x + 20, cy, 14, { r: 30 });
    world.particles.burst('shadow', this.x, this.y - FLAG_H * 0.4, 12, { r: 40 });
    world.fx.ring(this.x, this.y, this.ghostR || 300, 40, '#8a4cff', 0.5, 12);
    world.shake(4, 0.2);
    if (world.game) world.game.audio.sfx('curse', { vol: 0.55 });
    if (!world.over) {
      world.fx.sticker(this.x, this.y - FLAG_H - 70, 'FLAG LOST!', '#ff5a6a');
      const ps = world.players.filter((p) => !p.downed && !p.dead);
      if (ps.length && !opts.torn) { const p = rng.pick(ps); if (p.say) p.say(rng.pick(LOST_LINES), 2.4); }
    }
    world.events.emit('flagLost', { flag: this, altar: this, torn: !!opts.torn });
  }

  // ------------------------------------------------------------------ rendering
  /** Radius used for drawing (instant zone + 0.25 s bloom pop + collapsing ghost after a fall). */
  visR() {
    let R = this.radius();
    if (R > 0 && this.bloom > 0) R *= 1 + 0.07 * Math.sin((1 - this.bloom) * Math.PI);
    return Math.max(R, this.ghostR);
  }
  renderGround(ctx, world) {
    const R = this.visR(), t = this.age, col = this.typeColor;
    const a = ctx.globalAlpha;
    // stone platform
    const pad = padSprite();
    if (pad) ctx.drawImage(pad, this.x - 92, this.y - 50 + 8, 184, 101);
    if (R > 1) {
      // subtle coloured ground ring at the zone edge (no light / glow): faint fill + solid rim + dashed inner ring
      const k = this.lit ? 1 : 0.5 * (this.ghostR / 400);
      ctx.globalAlpha = a * 0.07 * k; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(this.x, this.y, R, 0, TAU); ctx.fill();
      const red = this.lit && this.corrupt > 0.05;
      ctx.globalAlpha = a * (0.55 + 0.15 * Math.sin(t * 2.2) + this.bloom * 0.3) * k;
      ctx.strokeStyle = red && Math.sin(t * 9) > 0 ? '#ff4a4a' : col; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(this.x, this.y, R, 0, TAU); ctx.stroke();
      ctx.globalAlpha = a * 0.3 * k; ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.x, this.y, R + 3.5, 0, TAU); ctx.stroke();
      if (this.lit) {
        ctx.globalAlpha = a * 0.35;
        ctx.setLineDash([34, 22]); ctx.lineDashOffset = -t * 26;
        ctx.strokeStyle = col; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(this.x, this.y, R * 0.95, 0, TAU); ctx.stroke();
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
      ctx.globalAlpha = a;
    } else if (!this.lit) {
      // neutral: faint dashed preview of the zone it would give, in the type colour
      const zr = this.zoneR;
      ctx.globalAlpha = a * 0.28;
      ctx.setLineDash([18, 26]); ctx.lineDashOffset = t * 10;
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(this.x, this.y, zr, 0, TAU); ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
      ctx.globalAlpha = a;
    }
    // capture range: dashed circle while a hero is close to a neutral flag (or it is being captured / contested)
    if (!this.lit && !world.over) {
      let near = this.prayProgress > 0.01 || this._praying.length > 0;
      if (!near) for (const p of world.players) { if (!p.dead && !p.downed && !p.isBot && Math.hypot(p.x - this.x, p.y - this.y) < 360) { near = true; break; } }
      if (near) {
        const cr = ALTAR.prayRange, contested = this.contestN > 0 && this._praying.length > 0;
        ctx.globalAlpha = a * (contested ? 0.55 + 0.35 * Math.abs(Math.sin(t * 8)) : 0.5);
        ctx.setLineDash([16, 12]); ctx.lineDashOffset = t * 30;
        ctx.strokeStyle = contested ? '#ff4a4a' : '#fff3c4'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(this.x, this.y, cr, cr * 0.62, 0, 0, TAU); ctx.stroke();
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
        ctx.globalAlpha = a;
      }
    }
    // Hold ring around the platform
    if (this.lit) {
      const f = this.holdFrac(), col = this.draining && Math.sin(t * 14) > 0 ? '#ff4a4a' : this.color();
      ctx.lineCap = 'round';
      ctx.globalAlpha = a * 0.75; ctx.strokeStyle = 'rgba(20,10,20,0.75)'; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.ellipse(this.x, this.y + 4, 84, 44, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 6;
      if (f > 0.002) {
        ctx.beginPath();
        if (f >= 0.999) ctx.ellipse(this.x, this.y + 4, 84, 44, 0, 0, TAU);   // (a full sweep from -90deg vanishes in some canvases)
        else ctx.ellipse(this.x, this.y + 4, 84, 44, 0, -Math.PI / 2, -Math.PI / 2 + TAU * f);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
    ctx.globalAlpha = a;
  }
  render(ctx, world) {
    drawShadow(ctx, this.x + 4, this.y + 2, 40, 13, 0.45);
    const t = this.windT;
    const shake = this.fallT > 0 ? Math.sin(this.age * 50) * 5 * this.fallT : 0;
    const pop = this.flare > 0.6 ? 1 + (this.flare - 0.6) * 0.3 : 1;
    const amp = (this.lit ? 5.5 : 3.6) + this.snap * 9 + (this.draining ? 2 : 0);
    const id = this.lit ? 'props/flag_' + this.type : 'props/flag_neutral';
    const corr = this.corrupt > 0.05;
    drawWavingFlag(ctx, id, this.x + shake, this.y + 4, FLAG_H, {
      t, amp, speed: this.lit ? 5.6 : 4.2, sy: pop, sx: 2 - pop,
      flash: this.flare > 0.55 ? (this.flare - 0.55) * 2 : 0,
      tint: corr ? '#4a1a6a' : this.lit ? null : this.typeColor, tintA: corr ? this.corrupt * 0.35 : this.lit ? 0 : 0.2,
    });
  }
  /** After lighting: capture / restore beams only (V2.1: flags give no glow / god-rays). */
  renderTop(ctx, world) {
    const t = this.age;
    const cx = this.x + 24, cy = this.y - FLAG_H * CLOTH_K;
    // capture / restore beams (hero chest -> cloth) in each hero's colour
    if (this._praying.length) {
      const op = ctx.globalCompositeOperation, a0 = ctx.globalAlpha;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const blocked = this.contestN > 0 && !this.lit;
      for (const p of this._praying) {
        const px = p.x, py = p.y - (p.height || 100) * 0.55;
        const wob = Math.sin(t * 14 + p.x) * 0.15;
        ctx.globalAlpha = a0 * (blocked ? 0.18 : 0.35 + wob);
        ctx.strokeStyle = blocked ? '#ff4a4a' : ownerColor(colorIdxOf(p));
        ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy); ctx.stroke();
        ctx.globalAlpha = a0 * (blocked ? 0.3 : 0.8); ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy); ctx.stroke();
      }
      ctx.lineCap = 'butt';
      ctx.globalCompositeOperation = op; ctx.globalAlpha = a0;
    }
  }
  /** V2.1: flags emit no light at all (night stays night; Courage uses zone membership). */
  addLights() {}
  /** Type emblem: coloured disc + icon, pinned on the cloth (drawn unlit so it reads at night). */
  _emblem(ctx) {
    const T = this.typeDef, r = this.lit ? 19 : 22;
    const ex = this.x + 34, ey = this.y - FLAG_H * CLOTH_K - 4 + Math.sin(this.windT * 5 - 2) * 2;
    ctx.beginPath(); ctx.arc(ex, ey, r + 3, 0, TAU); ctx.fillStyle = '#1a1020'; ctx.fill();
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, TAU); ctx.fillStyle = this.lit ? T.dark : T.col; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = this.lit ? T.col : '#fff6dc'; ctx.stroke();
    drawIcon(ctx, T.icon, ex, ey, r * 1.35);
  }
  renderOverhead(ctx, world) {
    const oy = this.y - FLAG_H - 40;
    const t = this.age;
    const ry = this.y - FLAG_H * CLOTH_K, rx = this.x + 20;
    const busy = this._praying.length > 0;
    this._emblem(ctx);
    if (!this.lit && (this.prayProgress > 0.01 || busy)) {
      // capture ring around the cloth + CAPTURE / CONTESTED label + one pip per capturing hero
      const contested = this.contestN > 0 && busy;
      ring(ctx, rx, ry, 52, this.prayProgress, contested ? '#ff5a5a' : '#ffe08a', 10, 'rgba(20,10,20,0.6)');
      if (contested) {
        const s = 1 + 0.06 * Math.sin(t * 12);
        ctx.save(); ctx.translate(this.x, oy - 34); ctx.scale(s, s);
        text(ctx, tr('CONTESTED'), 0, 0, { size: 34, color: '#ff5a5a', sw: 7, stroke: '#2a0610' });
        ctx.restore();
      } else text(ctx, this.locked ? 'READY...' : 'CAPTURE', this.x, oy - 34, { size: 34, color: '#fff3c4', sw: 6 });
      const n = this._praying.length;
      for (let i = 0; i < n; i++) diamond(ctx, this.x + (i - (n - 1) / 2) * 24, oy - 4, 8, ownerColor(colorIdxOf(this._praying[i])), '#1a1020', 2);
      return;
    }
    if (this.lit && busy && this.light < 100) {
      ring(ctx, rx, ry, 52, this.holdFrac(), this.color(), 10, 'rgba(20,10,20,0.6)');
      text(ctx, tr('RESTORE'), this.x, oy - 34, { size: 32, color: '#fff3c4', sw: 6 });
      return;
    }
    if (this.lit && this.draining) {
      // being corrupted: pulsing warning above the flag
      const s = 1 + 0.12 * Math.abs(Math.sin(t * 8));
      ctx.save(); ctx.translate(this.x, oy - 6); ctx.scale(s, s);
      diamond(ctx, 0, 0, 24, '#ff4a4a', '#1a1020', 4);
      text(ctx, '!', 0, 1, { size: 32, color: '#fff', sw: 0 });
      ctx.restore();
    }
    if (this.quest && !this.everLit) this._questMarker(ctx, world, oy);
    if (this.lit && this.light >= 92) return;
    // key prompt for the nearest human hero in range
    let near = null, bd = (ALTAR.prayRange + 70) ** 2;
    for (const p of world.players) {
      if (p.downed || p.dead || p.isBot) continue;
      const d = (p.x - this.x) ** 2 + (p.y - this.y) ** 2;
      if (d < bd) { bd = d; near = p; }
    }
    if (!near) return;
    const bob = Math.sin(t * 5) * 3;
    const lbl = input.promptFor(near.dev, 'interact');
    const word = this.lit ? 'RESTORE' : 'CAPTURE';
    const kw = keyPrompt(ctx, lbl, this.x - 70, oy + bob, { size: 30 });
    text(ctx, word, this.x - 70 + kw / 2 + 10, oy + 1 + bob, { size: 34, color: '#fff3c4', sw: 6, align: 'left' });
    if (!this.lit) { const T = this.typeDef; text(ctx, T.name + ' - ' + T.desc, this.x, oy - 36 + bob, { size: 22, color: T.col, sw: 5 }); }
  }
  /** Bobbing objective marker above an uncaptured quest flag + an edge arrow when it is off-screen. */
  _questMarker(ctx, world, oy) {
    const t = this.age, bob = Math.sin(t * 3) * 8;
    const my = oy - 40 + bob;
    diamond(ctx, this.x, my, 22, '#ffd23f', '#1a1020', 4);
    text(ctx, '!', this.x, my + 1, { size: 30, color: '#1a1020', sw: 0 });
    const cam = world.camera;
    const s = cam.toScreen(this.x, my);
    const m = 70;
    if (s.x > 0 && s.x < W && s.y > 0 && s.y < H) return;   // the marker itself is visible
    const sx = clamp(s.x, m, W - m), sy = clamp(s.y, m, H - 240);
    const wp = cam.toWorld(sx, sy);
    const z = 1 / Math.max(0.3, cam.zoom);
    const ang = Math.atan2(s.y - sy, s.x - sx);
    ctx.save();
    ctx.translate(wp.x, wp.y); ctx.scale(z, z);
    diamond(ctx, 0, 0, 24, '#ffd23f', '#1a1020', 4);
    text(ctx, '!', 0, 1, { size: 30, color: '#1a1020', sw: 0 });
    ctx.rotate(ang - Math.PI / 2);
    arrowMarker(ctx, 0, 40, 14, '#ffd23f');
    ctx.restore();
  }
}

/** V2 name. */
export const Flag = Altar;
