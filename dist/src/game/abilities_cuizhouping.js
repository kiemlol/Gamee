// CUI ZHOUPING ซุยเป๋ง (C100, class mage = AD, ONE open black-and-white feather fan; costume windchime = a hermit staff; MyTeam Warlords
// 2026-10-31). Art = design c100_cuizhouping #5 (assets/src/c100_cuizhouping/install_czp_hero.py). User kit: "สกิลกับอัลติเหมือน ZENVOKER
// เกมเก่า แต่ออกแบบใหม่" = the SAME mechanics + numbers as Zenvoker (abilities_invo_zen.js, left untouched), NEW visuals for the carefree
// hermit friend of Zhuge Liang who wanders the mountains and speaks of Heaven's cycles: wind, clouds, mountain mist, ink-wash, feathers,
// starlight; slate blue / white / silver.
//   cuizhouping_basic  Feather Gust          a small glowing feather bolt (FeatherBolt), the colour cycling WIND (sky blue) -> CLOUD (white) ->
//                                            STAR (gold); every trait.every-th one (the star) bursts for trait.splash x dmg in trait.splashR
//                                            around the foe it hits (trait Heaven's Cycle = Zenvoker's Starveil Resonance).
//   cuizhouping_skill  Heaven's Gale Pillar  a pillar of wind + starlight from the sky into a circle (r) at the aim point - anywhere on the
//                                            VISIBLE SCREEN (aim clamped to the camera view); after `delay` s it hits everything inside (dmg,
//                                            isSkill), nothing outside (= Starfall Beam).
//   cuizhouping_ult    Mist-Mountain Sanctum a field covers a circle (r, <= reach) at the aim point for `dur` s: spikes burst up (spikeDmg once),
//                                            every foe INSIDE is slowed `slow` (re-applied every step with a tiny duration, so it ends as soon as
//                                            the foe leaves) and takes fieldDps every `tick` s while it stays inside (= Glacial Sanctum).
// Skill looks (stats.skill.style, the same gale pillar in 3 colour themes): a Sky Gale (default) / b Starlit Silver / c Twilight Ink (CZP_LOOK)
// Ult DESIGNS (stats.ult.style, independent of the skill look; different designs, not recolours) (CZP_ULT):
//   a Frost-Mist Peak    icy mountain mist rolls over a frosted field, crystal ice spikes + ice-peak clusters burst up round the rim
//   b Cloud Sea          a swirling sea of clouds with a spiral wind; crescent WIND BLADES rise and turn; foes stand waist-deep in cloud
//   c Ink-Wash Mountain  an ink painting of layered mountains (with a red seal) spreads on the ground; black INK SPIKES + ink peaks rise
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { hitCircle, applyStatus, dealDamage, targetsFor, areaFoe } from './combat.js';
import { rng, easeOutCubic } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';

const TAU = Math.PI * 2, WHITE = '#ffffff', INK = '#16181e';
// tuning copied from Zenvoker's kit_tuning (data/kit_tuning/group_g.js zenvoker) so the feel is identical
const K = { fanDeg: 10, projR: 12, projRBig: 15, skillLock: 0.3, knockback: 30, screenReach: 1400, ultLock: 0.4, spikeDelay: 0.12, gripDur: 0.12 };
export const CZP_LOOK = {
  a: { name: 'Sky Gale', c: '#4fb4ff', c2: '#eaf6ff', c3: '#9ad8ff', star: '#fff0b8', solid: '#1d4a80', d: '#0c1a30' },   // sky blue + white
  b: { name: 'Starlit Silver', c: '#cfd8ea', c2: '#ffffff', c3: '#ffd96a', star: '#ffc83a', solid: '#2c3450', d: '#10141f' },   // silver with GOLD star strands
  c: { name: 'Twilight Ink', c: '#6c6cf2', c2: '#ece4ff', c3: '#b89cff', star: '#9ff0ff', solid: '#1a1650', d: '#08061c' },   // twilight violet + cyan stars
};
export const CZP_ULT = {
  a: { name: 'Frost-Mist Peak', kind: 'frost', L: { c: '#9fdcff', c2: '#f2fbff', c3: '#cfe8ff', solid: '#1f4f86', d: '#0b1e3c' } },
  b: { name: 'Cloud Sea', kind: 'cloud', L: { c: '#8fc8ff', c2: '#ffffff', c3: '#d6e6ff', solid: '#2c4a72', d: '#101e36' } },
  c: { name: 'Ink-Wash Mountain', kind: 'ink', L: { c: '#a8c8f0', c2: '#f4f6fa', c3: '#c23a2e', solid: '#2a2f3a', d: '#0d0f14' } },
};
// the three Heaven's Cycle colours of his basic bolt: wind, cloud, star (solid = the under-layer)
const CYCLE = [{ c: '#7cc8ff', solid: '#1e4a7a', name: 'wind' }, { c: '#f2f6ff', solid: '#3e4f6e', name: 'cloud' }, { c: '#ffd76a', solid: '#7a5a18', name: 'star' }];
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const lookOf = (s) => CZP_LOOK[s] || CZP_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function clampReach(p, aim, reach) {
  let ax = aim.x, ay = aim.y;
  const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy);
  if (d > reach) { ax = p.x + dx / d * reach; ay = p.y + dy / d * reach; }
  return [ax, ay];
}
const foesOf = (w, p) => targetsFor(w, p.team || 'player');
/** Clamp a point into the camera's visible rect (whole screen = cast range); no camera -> plain reach. */
function onScreen(world, p, x, y, reach) {
  const cam = world.camera;
  if (cam && typeof cam.viewRect === 'function' && cam._v !== undefined) {
    let v = null;
    try { v = cam.viewRect(0); } catch (err) { v = null; }
    if (v && v.w > 0) return [Math.max(v.x + 20, Math.min(v.x + v.w - 20, x)), Math.max(v.y + 20, Math.min(v.y + v.h - 20, y))];
  }
  return clampReach(p, { x, y }, reach || K.screenReach);
}
function visible(world, p, x, y, reach) {
  const cam = world.camera;
  if (cam && typeof cam.onScreen === 'function') return cam.onScreen(x, y, 0);
  return Math.hypot(x - p.x, y - p.y) <= (reach || K.screenReach);
}

// ================================================================================================== drawing helpers
/** A SOLID colour halo (source-over radial fade) - the under-layer that keeps a glow visible on white snow, where 'lighter' vanishes. */
function halo(ctx, x, y, R, col, a) {
  if (a <= 0.01 || R <= 1) return;
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.55, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); ctx.restore();
}
/** A white feather with a black tip (his fan's feathers): dark outline, white vane, coloured quill, `len` long, pointing along `rot`. */
function feather(ctx, x, y, len, rot, L, a) {
  if (a <= 0.01 || len < 2) return;
  const vane = (m) => { ctx.beginPath(); ctx.moveTo(-len * 0.5, 0); ctx.quadraticCurveTo(-len * 0.05, -len * 0.24 * m, len * 0.5, 0); ctx.quadraticCurveTo(-len * 0.05, len * 0.2 * m, -len * 0.5, 0); ctx.closePath(); };
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.d || INK, 0.85 * a); vane(1.35); ctx.fill();
  ctx.fillStyle = rgba(WHITE, 0.97 * a); vane(1); ctx.fill();
  ctx.save(); vane(1); ctx.clip(); ctx.fillStyle = rgba(INK, 0.9 * a); ctx.fillRect(len * 0.18, -len, len, len * 2); ctx.restore();   // black tip
  ctx.strokeStyle = rgba(L.c, 0.95 * a); ctx.lineWidth = Math.max(1, len * 0.06); ctx.beginPath(); ctx.moveTo(-len * 0.62, 0); ctx.lineTo(len * 0.42, 0); ctx.stroke();
  ctx.restore();
}
/** A soft cartoon cloud puff: solid shaded under-layer, a white body, a light top. */
const PUFF = [[-0.9, 0.15, 0.55], [-0.42, -0.2, 0.72], [0.22, -0.32, 0.8], [0.82, 0.08, 0.58], [0, 0.22, 0.7]];
function cloud(ctx, x, y, r, L, a, body = WHITE) {
  if (a <= 0.01 || r < 1) return;
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.solid, 0.8 * a); for (const [u, v, s] of PUFF) { ctx.beginPath(); ctx.arc(x + u * r, y + v * r + r * 0.14, s * r + 2.5, 0, TAU); ctx.fill(); }
  ctx.fillStyle = rgba(L.c3 || L.c, 0.95 * a); for (const [u, v, s] of PUFF) { ctx.beginPath(); ctx.arc(x + u * r, y + v * r + r * 0.06, s * r, 0, TAU); ctx.fill(); }
  ctx.fillStyle = rgba(body, 0.95 * a); for (const [u, v, s] of PUFF) { ctx.beginPath(); ctx.arc(x + u * r - r * 0.05, y + v * r - r * 0.06, s * r * 0.86, 0, TAU); ctx.fill(); }
  ctx.restore();
}
/** A four-point star glint (solid under, white over). */
function star4(ctx, x, y, s, col, solid, a) {
  if (a <= 0.01 || s < 1) return;
  const pth = (k) => { ctx.beginPath(); ctx.moveTo(x, y - s * k); ctx.lineTo(x + s * 0.22 * k, y - s * 0.22 * k); ctx.lineTo(x + s * k, y); ctx.lineTo(x + s * 0.22 * k, y + s * 0.22 * k); ctx.lineTo(x, y + s * k); ctx.lineTo(x - s * 0.22 * k, y + s * 0.22 * k); ctx.lineTo(x - s * k, y); ctx.lineTo(x - s * 0.22 * k, y - s * 0.22 * k); ctx.closePath(); };
  ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(solid, 0.8 * a); pth(1.3); ctx.fill();
  ctx.fillStyle = rgba(col, a); pth(1); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(WHITE, 0.9 * a); pth(0.5); ctx.fill(); ctx.restore();
}

// ================================================================================================== basic: Feather Gust
/** A small glowing feather bolt riding a puff of wind; colour = its Heaven's Cycle step (wind / cloud / star). */
class FeatherBolt extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, C = this.cyc, T = this.age * 14 + this.seed, a = Math.atan2(this.vy, this.vx), big = this.big;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(C.solid, 0.45 * k); ctx.beginPath(); ctx.arc(tx, ty, 7 * k + 2, 0, TAU); ctx.fill(); });
    ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(C.c, 0.4 * k); ctx.beginPath(); ctx.arc(tx, ty, 6 * k + 1, 0, TAU); ctx.fill(); });
    ctx.restore();
    halo(ctx, x, y, big ? 30 : 22, C.solid, 0.55);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, big ? 66 : 46, C.c, 0.7); ctx.restore();
    // a little wind swirl round the bolt
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(C.solid, 0.8); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(-4, 0, big ? 18 : 14, big ? 9 : 7, 0, T * 0.6, T * 0.6 + 4); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(C.c, 0.95); ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    feather(ctx, x, y, big ? 26 : 20, a, { c: C.c, d: C.solid }, 1);
    if (C.name === 'star') star4(ctx, x + Math.cos(T) * 12, y + Math.sin(T) * 6, big ? 8 : 6, C.c, C.solid, 1);
    else if (C.name === 'cloud') cloud(ctx, x - Math.cos(a) * 12, y + 4, 6, { solid: C.solid, c: '#c8d8f0', c3: '#dde8f8' }, 0.9);
  }
}
function basic(world, p, aim) {
  const b = S(p).basic, tr = p.hero.trait || {}, n = p.stats.projectiles || 1, fan = (n - 1) * K.fanDeg * Math.PI / 180;
  const k = p._czpOrb = ((p._czpOrb || 0) + 1);
  const big = k % (tr.every || 3) === 0, C = CYCLE[(k - 1) % 3];
  for (let i = 0; i < n; i++) {
    const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
    const pr = new FeatherBolt({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'wind', life: b.range / b.speed, radius: big ? K.projRBig : K.projR, glow: 100, color: C.c, homing: b.homing || 0, homingRange: b.range,
      onHit(w, t, q) {
        impactFx(w, q.x, q.y - q.z, C.c, big ? 1 : 0.7);
        w.particles.burst('spark', q.x, q.y - q.z, big ? 9 : 4, { colors: [WHITE, C.c, '#bfe0ff'], speed: big ? 1.3 : 0.8 });
        if (big && tr.splash > 0) {   // Heaven's Cycle: the star bolt bursts
          hitCircle(w, p, q.x, q.y, tr.splashR || 80, b.dmg * tr.splash, { kind: 'wind', color: C.c, exclude: new Set(t ? [t] : []), noFx: true });
          starBurst(w, q.x, q.y, tr.splashR || 80, C);
        }
      } });
    pr.cyc = C; pr.big = big;
    world.add(pr);
  }
  const m = handPos(p, aim.angle);
  muzzleFx(world, m.x, m.y - m.z, aim.angle, C.c, 0.6);
  sfx(world, 'holy', p.x, { vol: 0.26, pitch: 2 + (k % 3) * 0.15 });
}
/** The star bolt's splash: a gold ring on the ground + 4-point stars flying out. */
function starBurst(world, X, Y, R, C) {
  const P = []; for (let i = 0; i < 7; i++) P.push([i * TAU / 7 + Math.random() * 0.4, 0.6 + Math.random() * 0.4]);
  spawnEffect(world, { x: X, y: Y, life: 0.45, topLayer: true, ground(e, ctx) {
    const u = e.t / 0.45, k = 1 - u, rr = R * (0.3 + 0.8 * u);
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, 0.5);
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(C.solid, 0.8 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(C.c, 0.9 * k); ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }, top(e, ctx) {
    const u = e.t / 0.45, k = 1 - u;
    for (const [q, s] of P) star4(ctx, X + Math.cos(q) * R * s * u, Y - 30 + Math.sin(q) * R * s * u * 0.6, 7 * k + 2, C.c, C.solid, k);
  } });
}

// ================================================================================================== skill: Heaven's Gale Pillar
function skill(world, p, aim) {
  const b = S(p).skill, L = lookOf(b.style), h = p.height || 108;
  let tx = aim.x, ty = aim.y;
  // keyboard auto-aim without a target in the cone: pick the nearest foe anywhere on screen instead of a spot ahead
  if (p.aimMode === 'auto' && !p.autoTarget) {
    let best = null, bd = Infinity;
    for (const t of foesOf(world, p)) {
      if (!live(t) || !visible(world, p, t.x, t.y, b.reach)) continue;
      const dd = Math.hypot(t.x - p.x, t.y - p.y);
      if (dd < bd) { bd = dd; best = t; }
    }
    if (best) { tx = best.x; ty = best.y; }
  }
  const [ax, ay] = onScreen(world, p, tx, ty, b.reach), R = b.r;
  p.casting = Math.max(p.casting || 0, K.skillLock);
  p.poseF = 3; p.poseT = 0.45;
  shout(p, 'gale', 0.55, 1.5);
  world.particles.burst('spark', p.x, p.y - h * 0.9, 8, { colors: [WHITE, L.c, L.c2, L.star], speed: 0.9 });
  sfx(world, 'holy', ax, { pitch: 0.9, vol: 0.4 }); sfx(world, 'swing', ax, { pitch: 0.6, vol: 0.35 });
  const FE = Array.from({ length: 12 }, (_, i) => ({ q: i * TAU / 12 + Math.random() * 0.3, h: Math.random(), s: 0.8 + Math.random() * 0.5 }));
  return spawnEffect(world, { x: ax, y: ay, life: b.delay + 0.7, topLayer: true, data: { fired: false, hit: [], x: ax, y: ay }, update(e, w) {
    const d = e.data;
    if (!d.fired && e.t >= b.delay) {
      d.fired = true;
      d.hit = hitCircle(w, p, ax, ay, R, b.dmg, { isSkill: true, kind: 'wind', color: L.c2, flash: 0.14, knockback: K.knockback });
      for (const t of d.hit) w.particles.burst('spark', t.x, hy(t), 6, { colors: [WHITE, L.c, L.star], speed: 1.4 });
      w.fx.ring(ax, ay, 20, R * 1.25, L.c, 0.4, 10);
      w.fx.light(ax, ay - 60, R * 3, L.c, 0.6, 1);
      w.particles.burst('spark', ax, ay - 30, 22, { colors: [WHITE, L.c, L.c2, L.star], speed: 1.8 });
      w.particles.burst('smoke', ax, ay - 10, 10, { r: R * 0.6 });
      w.shake(d.hit.length ? 7 : 4, 0.2);
      if (d.hit.length) w.hitstop(0.04);
      sfx(w, 'explosion', ax, { vol: 0.5, pitch: 1.4 }); sfx(w, 'holy', ax, { pitch: 0.6, vol: 0.5 });
    }
  }, ground(e, ctx, w) {   // the wind circle: solid dark disc, rim, closing ring, three turning gust spirals; after the strike gust streaks fly out
    const T = (w && w.time) || e.t, d = e.data;
    const a = d.fired ? Math.max(0, 1 - (e.t - b.delay) / 0.6) : Math.min(1, e.t * 6);
    if (a <= 0.01) return;
    const u = Math.min(1, e.t / b.delay);
    ctx.save(); ctx.translate(ax, ay); ctx.scale(1, 0.46);
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, R); g.addColorStop(0, rgba(L.d, (d.fired ? 0.55 : 0.25 + 0.25 * u) * a)); g.addColorStop(0.8, rgba(L.solid, (d.fired ? 0.5 : 0.22 + 0.2 * u) * a)); g.addColorStop(1, rgba(L.solid, 0.1 * a));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.85 * a); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(L.c, 0.95 * a); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c2, 0.75 * a); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, R * (1 - u * 0.9) + 4, 0, TAU); ctx.stroke();
    for (let i = 0; i < 3; i++) {   // gust spirals
      const q0 = T * 3 + i * TAU / 3;
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.8 * a); ctx.lineWidth = 7; ctx.beginPath();
      for (let j = 0; j <= 16; j++) { const v = j / 16, rr = R * (0.15 + 0.75 * v), q = q0 + v * 2.6; j ? ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr) : ctx.moveTo(Math.cos(q) * rr, Math.sin(q) * rr); }
      ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(i ? L.c : L.c2, 0.9 * a); ctx.lineWidth = 3; ctx.stroke();
    }
    if (d.fired) {   // gust streaks blowing outward
      const v = (e.t - b.delay) / 0.6;
      for (let i = 0; i < 14; i++) { const q = i * TAU / 14 + 0.2, r0 = R * (0.4 + 0.7 * v), r1 = r0 + R * 0.35; ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.7 * a); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(Math.cos(q) * r0, Math.sin(q) * r0); ctx.lineTo(Math.cos(q + 0.12) * r1, Math.sin(q + 0.12) * r1); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.85 * a); ctx.lineWidth = 2.5; ctx.stroke(); }
    }
    glow(ctx, 0, 0, R * 0.8, L.c, 0.3 * a);
    ctx.restore();
  }, render(e, ctx, w) {
    const d = e.data, T = (w && w.time) || e.t;
    if (!d.fired) {
      // the clouds part high above + a thin guiding ray of wind + feathers spiralling down into the circle
      const u = e.t / b.delay, wd = 5 + u * 12, cy = ay - 560;
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.35 * u); ctx.fillRect(ax - wd - 3, cy, wd * 2 + 6, ay - cy); ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c, 0.35 * u); ctx.fillRect(ax - wd, cy, wd * 2, ay - cy); glow(ctx, ax, cy, 60 + u * 40, L.c2, 0.6 * u); ctx.restore();
      for (let i = 0; i < 6; i++) { const q = T * 1.5 + i * TAU / 6, rr = 60 + (1 - u) * 90; cloud(ctx, ax + Math.cos(q) * rr * 1.4, cy + Math.sin(q) * rr * 0.3, 24, L, Math.min(1, u * 2)); }
      for (const f of FE) { const q = f.q + T * 4, rr = R * (1 - u) * 0.9 + 12, fy = ay - 40 - (1 - u) * 300 * f.h - 20; feather(ctx, ax + Math.cos(q) * rr, fy + Math.sin(q) * rr * 0.3, 18 * f.s, q + Math.PI / 2, L, Math.min(1, u * 3)); }
      return;
    }
    const k = (e.t - b.delay) / 0.7, f = Math.max(0, 1 - k), wd = R * 0.62 * (0.6 + 0.4 * f) * (1 + 0.05 * Math.sin(T * 40)), top = ay - 1000;
    // solid under-column, then the glowing gale
    ctx.save(); ctx.globalCompositeOperation = 'source-over';
    let g = ctx.createLinearGradient(ax - wd * 1.15, 0, ax + wd * 1.15, 0);
    g.addColorStop(0, rgba(L.d, 0)); g.addColorStop(0.15, rgba(L.solid, 0.7 * f)); g.addColorStop(0.5, rgba(L.solid, 0.85 * f)); g.addColorStop(0.85, rgba(L.solid, 0.7 * f)); g.addColorStop(1, rgba(L.d, 0));
    ctx.fillStyle = g; ctx.fillRect(ax - wd * 1.15, top, wd * 2.3, ay - top);
    g = ctx.createLinearGradient(ax - wd * 0.8, 0, ax + wd * 0.8, 0);   // the coloured body of the gale (source-over: keeps its colour on snow)
    g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.3, rgba(L.c, 0.75 * f)); g.addColorStop(0.5, rgba(L.c3, 0.85 * f)); g.addColorStop(0.7, rgba(L.c, 0.75 * f)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.fillRect(ax - wd * 0.8, top, wd * 1.6, ay - top);
    ctx.globalCompositeOperation = 'lighter';
    g = ctx.createLinearGradient(ax - wd * 0.35, 0, ax + wd * 0.35, 0);
    g.addColorStop(0, rgba(L.c2, 0)); g.addColorStop(0.5, rgba(L.c2, 0.8 * f)); g.addColorStop(1, rgba(L.c2, 0));
    ctx.fillStyle = g; ctx.fillRect(ax - wd * 0.35, top, wd * 0.7, ay - top);
    ctx.restore();
    // spiral wind streaks wrapping the column
    ctx.save(); ctx.lineCap = 'round';
    // a turning helix of wind: the front half of each strand bright + thick, the back half faint (dark pass first, then the light pass)
    for (const pass of [0, 1]) for (let i = 0; i < 4; i++) {
      let px = 0, py = 0;
      for (let j = 0; j <= 40; j++) {
        const yy = ay - j * 22, ph = yy * 0.012 + T * 14 + i * TAU / 4, xx = ax + Math.sin(ph) * wd * (0.95 - j * 0.004), front = Math.cos(ph) > 0;
        if (j) {
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(xx, yy);
          if (!pass) { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, (front ? 0.7 : 0.2) * f); ctx.lineWidth = front ? 9 : 4; }
          else { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(i % 2 ? L.c3 : WHITE, (front ? 0.95 : 0.3) * f); ctx.lineWidth = front ? 4 : 1.5; }
          ctx.stroke();
        }
        px = xx; py = yy;
      }
    }
    ctx.restore();
    for (const fe of FE) { const q = fe.q + T * 9, yy = ay - 40 - ((fe.h + k * 1.2) % 1) * 520; feather(ctx, ax + Math.cos(q) * wd * 1.05, yy, 22 * fe.s, q * 0.5 + Math.PI / 2, L, f); }
    for (let i = 0; i < 5; i++) star4(ctx, ax + Math.cos(i * 2.4 + T * 3) * wd * 0.7, ay - 120 - i * 110, 9 + 4 * Math.sin(T * 12 + i), L.star, L.solid, f);
    // the strike at the base: a puff ring of cloud + glow
    for (let i = 0; i < 7; i++) { const q = i * TAU / 7 + 0.4, rr = R * (0.8 + 0.6 * k); cloud(ctx, ax + Math.cos(q) * rr, ay + Math.sin(q) * rr * 0.46 - 6, 15 * (1 - k * 0.6), L, Math.max(0, 1 - k * 1.6)); }   // a puff ring blown outward
    halo(ctx, ax, ay - 20, R * 0.9, L.solid, 0.45 * f);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, ax, ay - 20, R * 1.3, L.c, 0.7 * f); glow(ctx, ax, ay - 20, R * 0.6, WHITE, 0.8 * f); ctx.restore();
  }, lights(e, Lt) {
    if (e.data.fired) Lt.add(ax, ay - 30, R * 2.6, { color: L.c, intensity: 0.9 * Math.max(0, 1 - (e.t - b.delay) / 0.7), glow: 0.4 });
    else Lt.add(ax, ay - 20, R * 1.4, { color: L.c, intensity: 0.3, glow: 0.2 });
  } });
}

// ================================================================================================== ult: Mist-Mountain Sanctum (3 DESIGNS)
/** Frost crystal spike (design a): solid dark outline, ice body, white facet, glow. */
function crystal(ctx, x, y, hgt, wd, lean, L, al) {
  if (hgt < 1 || al <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  const pth = (m) => { ctx.beginPath(); ctx.moveTo(x - wd * m, y); ctx.lineTo(x + lean * hgt, y - hgt * (m > 1 ? 1.05 : 1)); ctx.lineTo(x + wd * m, y); ctx.lineTo(x + wd * 0.2, y + wd * 0.3); ctx.closePath(); };
  ctx.fillStyle = rgba(L.d, 0.8 * al); pth(1.3); ctx.fill();
  ctx.fillStyle = rgba(L.c, 0.92 * al); pth(1); ctx.fill();
  ctx.fillStyle = rgba(WHITE, 0.6 * al); ctx.beginPath(); ctx.moveTo(x - wd * 0.2, y); ctx.lineTo(x + lean * hgt, y - hgt); ctx.lineTo(x + wd * 0.35, y); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + lean * hgt * 0.5, y - hgt * 0.5, hgt * 0.6, L.c2, 0.25 * al);
  ctx.restore();
}
/** Crescent wind blade standing up (design b): solid outline, white blade, sky-blue edge glow; `turn` tilts it. */
function windBlade(ctx, x, y, hgt, turn, L, al) {
  if (hgt < 1 || al <= 0.01) return;
  ctx.save(); ctx.translate(x, y - hgt * 0.5); ctx.rotate(Math.sin(turn) * 0.35); ctx.scale(0.6 + 0.4 * Math.abs(Math.cos(turn)), 1);
  const pth = (m) => { ctx.beginPath(); ctx.moveTo(0, hgt * 0.5 * m); ctx.quadraticCurveTo(hgt * 0.5 * m, 0, 0, -hgt * 0.5 * m); ctx.quadraticCurveTo(hgt * 0.2 * m, 0, 0, hgt * 0.5 * m); ctx.closePath(); };
  ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(L.d, 0.9 * al); ctx.lineWidth = 5; pth(1); ctx.stroke();
  const g = ctx.createLinearGradient(0, 0, hgt * 0.3, 0); g.addColorStop(0, rgba(L.c, 0.97 * al)); g.addColorStop(1, rgba(L.c2, 0.97 * al));
  ctx.fillStyle = g; pth(1); ctx.fill();
  ctx.fillStyle = rgba(WHITE, 0.9 * al); ctx.beginPath(); ctx.moveTo(hgt * 0.06, hgt * 0.36); ctx.quadraticCurveTo(hgt * 0.3, 0, hgt * 0.06, -hgt * 0.36); ctx.quadraticCurveTo(hgt * 0.2, 0, hgt * 0.06, hgt * 0.36); ctx.fill();   // bright cutting edge
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, hgt * 0.15, 0, hgt * 0.6, L.c, 0.35 * al);
  ctx.restore();
}
/** Tapered black brush-stroke spike (design c) with a silver glowing edge and ink splatter at its foot. */
function inkSpike(ctx, x, y, hgt, wd, lean, L, al) {
  if (hgt < 1 || al <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  const tx = x + lean * hgt, ty = y - hgt;
  ctx.fillStyle = rgba(L.c2, 0.55 * al); ctx.beginPath(); ctx.moveTo(x - wd * 1.3, y + 2); ctx.quadraticCurveTo(x - wd * 0.2, y - hgt * 0.5, tx, ty - 3); ctx.quadraticCurveTo(x + wd * 0.5, y - hgt * 0.45, x + wd * 1.3, y + 2); ctx.closePath(); ctx.fill();   // pale rim (reads on dark ground)
  ctx.fillStyle = rgba(INK, 0.95 * al); ctx.beginPath(); ctx.moveTo(x - wd, y); ctx.quadraticCurveTo(x - wd * 0.15, y - hgt * 0.5, tx, ty); ctx.quadraticCurveTo(x + wd * 0.45, y - hgt * 0.45, x + wd, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba('#4a5260', 0.8 * al); ctx.beginPath(); ctx.moveTo(x + wd * 0.1, y); ctx.quadraticCurveTo(x + wd * 0.2, y - hgt * 0.45, tx, ty); ctx.quadraticCurveTo(x + wd * 0.5, y - hgt * 0.4, x + wd * 0.8, y); ctx.closePath(); ctx.fill();   // brush grain
  ctx.fillStyle = rgba(INK, 0.9 * al); for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + (i - 1.5) * wd * 0.9, y + 3 + (i % 2) * 3, wd * 0.22, 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.85 * al); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x - wd, y); ctx.quadraticCurveTo(x - wd * 0.15, y - hgt * 0.5, tx, ty); ctx.stroke();
  glow(ctx, tx, ty + hgt * 0.2, hgt * 0.35, L.c, 0.25 * al);
  ctx.restore();
}
/** An ink-painted mountain peak (design c rim): grey ink body, black ridge stroke, white snow tip. */
function inkPeak(ctx, x, y, hgt, wd, L, al) {
  if (hgt < 1 || al <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  const pth = () => { ctx.beginPath(); ctx.moveTo(x - wd, y); ctx.quadraticCurveTo(x - wd * 0.4, y - hgt * 0.55, x - wd * 0.08, y - hgt); ctx.lineTo(x + wd * 0.1, y - hgt * 0.92); ctx.quadraticCurveTo(x + wd * 0.45, y - hgt * 0.5, x + wd, y); ctx.closePath(); };
  ctx.fillStyle = rgba(L.c2, 0.6 * al); ctx.save(); ctx.translate(0, 0); ctx.lineWidth = 6; ctx.strokeStyle = rgba(L.c2, 0.55 * al); pth(); ctx.stroke(); ctx.restore();
  const g = ctx.createLinearGradient(x, y - hgt, x, y); g.addColorStop(0, rgba('#5a6272', 0.95 * al)); g.addColorStop(1, rgba(INK, 0.95 * al));
  ctx.fillStyle = g; pth(); ctx.fill();
  ctx.fillStyle = rgba(WHITE, 0.95 * al); ctx.beginPath(); ctx.moveTo(x - wd * 0.08, y - hgt); ctx.lineTo(x - wd * 0.3, y - hgt * 0.72); ctx.lineTo(x - wd * 0.1, y - hgt * 0.78); ctx.lineTo(x + wd * 0.05, y - hgt * 0.7); ctx.lineTo(x + wd * 0.25, y - hgt * 0.75); ctx.lineTo(x + wd * 0.1, y - hgt * 0.92); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - hgt * 0.8, hgt * 0.4, L.c, 0.2 * al);
  ctx.restore();
}

/** Ground layer of each ult design: the field + its pattern + the grips round the feet of the held foes. */
function fieldGround(kind, ctx, cx, cy, r, ry, L, a, T, held, ridges) {
  const pulse = 0.85 + 0.15 * Math.sin(T * 3);
  ctx.save();
  if (kind === 'frost') {
    ctx.globalCompositeOperation = 'source-over';
    let g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r); g.addColorStop(0, rgba('#eafaff', 0.55 * a)); g.addColorStop(0.55, rgba(L.c, 0.5 * a)); g.addColorStop(0.9, rgba(L.solid, 0.55 * a)); g.addColorStop(1, rgba(L.d, 0.45 * a));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.85 * a); ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(L.c2, 0.85 * a * pulse); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, 0, TAU); ctx.stroke();
    // frost cracks (solid dark under + white over)
    for (const [col, lw, mode] of [[L.solid, 4, 'source-over'], [WHITE, 1.6, 'lighter']]) {
      ctx.globalCompositeOperation = mode; ctx.strokeStyle = rgba(col, 0.75 * a); ctx.lineWidth = lw; ctx.beginPath();
      for (let i = 0; i < 7; i++) { const q = i * TAU / 7 + 0.3; ctx.moveTo(cx + Math.cos(q) * r * 0.12, cy + Math.sin(q) * ry * 0.12); ctx.lineTo(cx + Math.cos(q + 0.15) * r * 0.55, cy + Math.sin(q + 0.15) * ry * 0.55); ctx.lineTo(cx + Math.cos(q - 0.1) * r * 0.85, cy + Math.sin(q - 0.1) * ry * 0.85); }
      ctx.stroke();
    }
    // snowflake glyphs slowly turning round the field
    for (let i = 0; i < 8; i++) {
      const q = i * TAU / 8 + T * 0.2, fx = cx + Math.cos(q) * r * 0.62, fy = cy + Math.sin(q) * ry * 0.62, s = 12;
      for (const [col, lw, mode] of [[L.solid, 5, 'source-over'], [WHITE, 2, 'lighter']]) { ctx.globalCompositeOperation = mode; ctx.strokeStyle = rgba(col, 0.85 * a); ctx.lineWidth = lw; ctx.beginPath(); for (let j = 0; j < 3; j++) { const v = j * Math.PI / 3 + T; ctx.moveTo(fx - Math.cos(v) * s, fy - Math.sin(v) * s * 0.5); ctx.lineTo(fx + Math.cos(v) * s, fy + Math.sin(v) * s * 0.5); } ctx.stroke(); }
    }
    glow(ctx, cx, cy, r * 0.9, L.c2, 0.22 * a * pulse);
  } else if (kind === 'cloud') {
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r); g.addColorStop(0, rgba(L.c3, 0.6 * a)); g.addColorStop(0.6, rgba(L.c, 0.45 * a)); g.addColorStop(1, rgba(L.solid, 0.55 * a));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, 0, TAU); ctx.fill();
    // the spiral wind of the cloud sea (4 arms turning)
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / Math.max(1, r));
    for (let i = 0; i < 4; i++) {
      const q0 = T * 0.9 + i * TAU / 4, arm = () => { ctx.beginPath(); for (let j = 0; j <= 20; j++) { const v = j / 20, rr = r * (0.08 + 0.85 * v), q = q0 + v * 3.2; j ? ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr) : ctx.moveTo(Math.cos(q) * rr, Math.sin(q) * rr); } };
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.75 * a); ctx.lineWidth = 9; arm(); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.8 * a); ctx.lineWidth = 3.5; arm(); ctx.stroke();
    }
    ctx.restore();
    // drifting cloud puffs over the back half + the rim
    for (let i = 0; i < 16; i++) { const q = i * TAU / 16 + T * 0.18, s = Math.sin(q); if (s > 0.15) continue; cloud(ctx, cx + Math.cos(q) * r * 0.95, cy + s * ry * 0.95, 26 + 6 * Math.sin(i * 2.3), L, a); }
    for (let i = 0; i < 5; i++) { const q = i * 1.7 - T * 0.25, rr = 0.25 + 0.35 * ((i * 0.37) % 1); cloud(ctx, cx + Math.cos(q) * r * rr, cy + Math.sin(q) * ry * rr, 20, L, 0.85 * a); }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy, r * 0.85, L.c, 0.2 * a * pulse);
  } else {   // ink: an ink-wash painting of mountains spread on the ground
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r); g.addColorStop(0, rgba('#e8ecf2', 0.7 * a)); g.addColorStop(0.7, rgba('#c8ced8', 0.62 * a)); g.addColorStop(0.92, rgba('#8a92a0', 0.55 * a)); g.addColorStop(1, rgba(L.d, 0.4 * a));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, r - 3), Math.max(1, ry - 2), 0, 0, TAU); ctx.clip();
    for (const RG of ridges) {   // layered ink mountain ridges, far = pale, near = dark, with white mist between
      ctx.fillStyle = rgba(RG.col, RG.al * a); ctx.beginPath(); ctx.moveTo(cx - r, cy + ry);
      for (const [u, v] of RG.pts) ctx.lineTo(cx + u * r, cy + RG.base * ry - v * ry * 0.9);
      ctx.lineTo(cx + r, cy + ry); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(WHITE, 0.32 * a); ctx.fillRect(cx - r, cy + RG.base * ry + ry * 0.04 + Math.sin(T * 0.6 + RG.base * 5) * 3, r * 2, ry * 0.07);
    }
    ctx.restore();
    // brush-stroke rim: thick black ink ring of varying width + silver glow line
    for (let i = 0; i < 18; i++) { const q0 = i * TAU / 18, lw = 6 + 6 * Math.abs(Math.sin(i * 1.9)); ctx.strokeStyle = rgba(INK, 0.9 * a); ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, q0, q0 + TAU / 18 + 0.03); ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.75 * a * pulse); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.02, ry * 1.02, 0, 0, TAU); ctx.stroke();
    // red seal stamp at the right edge
    ctx.globalCompositeOperation = 'source-over'; const sx = cx + r * 0.68, sy = cy + ry * 0.38, ss = 15;
    ctx.fillStyle = rgba(L.c3, 0.92 * a); ctx.fillRect(sx - ss, sy - ss * 0.7, ss * 2, ss * 1.4);
    ctx.strokeStyle = rgba('#fff0e8', 0.85 * a); ctx.lineWidth = 2; ctx.strokeRect(sx - ss * 0.7, sy - ss * 0.45, ss * 1.4, ss * 0.9); ctx.beginPath(); ctx.moveTo(sx, sy - ss * 0.45); ctx.lineTo(sx, sy + ss * 0.45); ctx.moveTo(sx - ss * 0.7, sy); ctx.lineTo(sx + ss * 0.7, sy); ctx.stroke();
  }
  // grips round the feet of every foe held inside
  for (const t of held) {
    const rr = (t.r || 16) * 1.2;
    if (kind === 'frost') {
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 5; i++) { const q = i * TAU / 5 + 0.3, bx = t.x + Math.cos(q) * rr, by = t.y + Math.sin(q) * rr * 0.45; crystal(ctx, bx, by, 26, 6, Math.cos(q) * 0.2, L, a); }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, t.x, t.y - 6, rr * 1.6, L.c, 0.35 * a);
    } else if (kind === 'cloud') {
      for (let i = 0; i < 2; i++) { const q0 = T * 4 + i * Math.PI; ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.85 * a); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(t.x, t.y - 8 - i * 14, rr * 1.4, rr * 0.45, 0, q0, q0 + 4.2); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.9 * a); ctx.lineWidth = 2.5; ctx.stroke(); }
    } else {
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const q = i * TAU / 4 + 0.5, bx = t.x + Math.cos(q) * rr, by = t.y + Math.sin(q) * rr * 0.45, tw = Math.sin(T * 5 + i) * 6;
        const pth = () => { ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + 10 + tw, by - 14, t.x + Math.cos(q) * rr * 0.4, by - 30); };
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.c2, 0.6 * a); ctx.lineWidth = 8; pth(); ctx.stroke(); ctx.strokeStyle = rgba(INK, 0.95 * a); ctx.lineWidth = 5; pth(); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, t.x, t.y - 10, rr * 1.4, L.c, 0.3 * a);
    }
  }
  ctx.restore();
}

function ult(world, p, aim) {
  const b = S(p).ult, key = CZP_ULT[b.style] ? b.style : 'a', UD = CZP_ULT[key], L = UD.L, kind = UD.kind;
  const [cx, cy] = clampReach(p, aim, b.reach), R = b.r, RY = R * 0.5;
  const inside = (t) => { const dx = t.x - cx, dy = (t.y - cy) / 0.5; return dx * dx + dy * dy <= (R + (t.r || 0)) * (R + (t.r || 0)); };
  const spikes = Array.from({ length: kind === 'cloud' ? 16 : 24 }, (_, i) => {
    const q = rng.next() * TAU, rr = Math.sqrt(rng.next()) * R * 0.9;
    return { x: cx + Math.cos(q) * rr, y: cy + Math.sin(q) * rr * 0.5, s: 0.6 + rng.next() * 0.8, at: 0.05 + rng.next() * 0.35, lean: rng.range(-0.3, 0.3), i };
  }).sort((a, b2) => a.y - b2.y);
  const ring = Array.from({ length: 12 }, (_, i) => ({ q: i * TAU / 12 + rng.range(-0.1, 0.1), s: 0.7 + rng.next() * 0.6 }));
  const ridges = [[0.05, '#9aa2b0', 0.75], [0.35, '#5a6272', 0.85], [0.7, '#262a32', 0.9]].map(([base, col, al]) => {
    const pts = []; for (let u = -1; u <= 1.001; u += 0.1) pts.push([u, 0.15 + 0.35 * Math.abs(Math.sin(u * 3.1 + base * 7)) * (0.6 + 0.4 * rng.next())]);
    return { base, col, al, pts };
  });
  p.casting = Math.max(p.casting || 0, K.ultLock);
  p.poseF = 2; p.poseT = 0.55;
  shout(p, 'sanctum', 1, 2.2, true);
  floatLabel(world, p, 'MIST-MOUNTAIN SANCTUM', L.c2);
  world.fx.flashScreen(kind === 'ink' ? '#e8ecf2' : '#d8efff', 0.22, 0.14);
  sfx(world, 'shield', cx, { pitch: 0.5, vol: 0.6 }); sfx(world, 'holy', cx, { pitch: 1.2, vol: 0.4 });
  return spawnEffect(world, { x: cx, y: cy, life: b.dur, data: { design: key, kind, burst: false, tick: b.tick, ticks: 0, dealt: 0, held: new Set(), x: cx, y: cy }, update(e, w, dt) {
    const d = e.data;
    if (!d.burst && e.t >= K.spikeDelay) {
      d.burst = true;
      hitCircle(w, p, cx, cy, R, b.spikeDmg, { isUlt: true, kind: 'ice', color: L.c, flash: 0.1, filter: inside });
      w.particles.burst(kind === 'ink' ? 'smoke' : 'ice', cx, cy - 20, 30, { r: R * 0.7 });
      w.fx.ring(cx, cy, 20, R * 1.1, L.c, 0.4, 10);
      w.shake(8, 0.25);
      sfx(w, 'hit_heavy', cx, { pitch: 1.3, vol: 0.5 });
    }
    // grip: everybody inside is slowed (refreshed every step with a tiny duration: it ends as soon as they step out)
    d.held.clear();
    for (const t of foesOf(w, p)) {
      if (!liveA(t) || !inside(t)) continue;   // AREA field (its ticks hit + reveal vanish-hidden heroes)
      applyStatus(t, { slow: { amt: b.slow, dur: K.gripDur } });
      d.held.add(t);
    }
    d.tick -= dt;
    if (d.tick <= 0) {
      d.tick += b.tick;
      d.ticks++;
      for (const t of d.held) d.dealt += dealDamage(w, t, b.fieldDps * b.tick, { source: p, isUlt: true, kind: 'ice', color: L.c, flash: 0.06, noFx: true, aoe: true });
    }
    if (Math.random() < dt * 14) { const q = Math.random() * TAU, r = Math.sqrt(Math.random()) * R; w.particles.emit('spark', cx + Math.cos(q) * r, cy + Math.sin(q) * r * 0.5 - 10, { n: 1, speed: 0.25, colors: [WHITE, L.c, L.c2] }); }
    if (kind === 'frost' && Math.random() < dt * 8) { const q = Math.random() * TAU, r = Math.sqrt(Math.random()) * R; w.particles.emit('frost', cx + Math.cos(q) * r, cy + Math.sin(q) * r * 0.5, { n: 1 }); }
  }, end(e, w) {
    w.particles.burst('spark', cx, cy - 10, 26, { colors: [WHITE, L.c, L.c2], speed: 1.2 });
    w.fx.ring(cx, cy, R, R * 0.3, L.c, 0.4, 6);
  }, ground(e, ctx, w) {
    const T = (w && w.time) || e.t, grow = easeOutCubic(Math.min(1, e.t / 0.3)), a = Math.min(1, (e.life - e.t) / 0.6);
    if (a <= 0.01) return;
    fieldGround(kind, ctx, cx, cy, Math.max(1, R * grow), Math.max(1, RY * grow), L, a, T, e.data.held, ridges);
  }, render(e, ctx, w) {
    const T = (w && w.time) || e.t, a = Math.min(1, (e.life - e.t) / 0.6);
    if (a <= 0.01) return;
    ctx.save();
    for (const s of spikes) {
      const k = easeOutCubic(Math.min(1, Math.max(0, (e.t - s.at) / 0.18)));
      if (k <= 0) continue;
      const shim = 0.85 + 0.15 * Math.sin(T * 4 + s.i);
      if (kind === 'frost') crystal(ctx, s.x, s.y, 46 * s.s * k, 9 * s.s, s.lean, L, a * shim);
      else if (kind === 'cloud') windBlade(ctx, s.x, s.y - 6 * Math.sin(T * 3 + s.i), 52 * s.s * k, s.lean + T * 1.6 + s.i, L, a * shim);
      else inkSpike(ctx, s.x, s.y, 50 * s.s * k, 8 * s.s, s.lean, L, a);
    }
    for (const q of ring) {
      const k = easeOutCubic(Math.min(1, Math.max(0, (e.t - 0.08) / 0.2)));
      if (k <= 0) continue;
      const x = cx + Math.cos(q.q) * R * 0.98, y = cy + Math.sin(q.q) * RY * 0.98;
      if (kind === 'frost') {   // ice-peak clusters: a tall crystal flanked by two short ones
        crystal(ctx, x - 14 * q.s, y + 2, 36 * q.s * k, 9 * q.s, -0.2, L, a); crystal(ctx, x + 14 * q.s, y + 2, 32 * q.s * k, 8 * q.s, 0.2, L, a);
        crystal(ctx, x, y, 66 * q.s * k, 13 * q.s, Math.cos(q.q) * 0.2, L, a);
      } else if (kind === 'cloud') {   // big turning blades over cloud tufts on the rim
        windBlade(ctx, x, y, 70 * q.s * k, Math.cos(q.q) * 0.4 + Math.sin(T * 2 + q.q) * 0.5, L, a);
      } else inkPeak(ctx, x, y, 62 * q.s * k, 28 * q.s, L, a);
    }
    if (kind === 'cloud') {   // the near half of the cloud sea in front: foes look waist-deep in cloud
      for (let i = 0; i < 16; i++) { const q = i * TAU / 16 + T * 0.18, s = Math.sin(q); if (s <= 0.15) continue; cloud(ctx, cx + Math.cos(q) * R * 0.95, cy + s * RY * 0.95, 30 + 6 * Math.sin(i * 2.3), L, a); }
      for (const t of e.data.held) cloud(ctx, t.x, t.y - 6, 22, L, 0.9 * a);
    }
    // mist drifting over the field (white for frost / cloud, pale ink-grey wash for ink)
    for (let i = 0; i < 6; i++) {
      const q = T * 0.25 + i * 1.05, mx = cx + Math.cos(q) * R * 0.6, my = cy + Math.sin(q * 1.3) * RY * 0.6 - 18;
      halo(ctx, mx, my, R * 0.35, kind === 'ink' ? '#dfe4ea' : '#eef8ff', 0.16 * a);
    }
    if (kind === 'frost') { ctx.fillStyle = rgba(WHITE, 0.9 * a); for (let i = 0; i < 18; i++) { const fx = cx + ((i * 97) % (R * 2)) - R, fy = cy - 160 + ((T * 40 + i * 53) % 170); ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, TAU); ctx.fill(); } }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(cx, cy - 20, R * 1.5, { color: L.c, intensity: 0.7 * Math.min(1, (e.life - e.t) / 0.6), glow: 0.3 }); } });
}

export const ABILITIES_CUIZHOUPING = {
  cuizhouping_basic: { cast: basic },
  cuizhouping_skill: { cast: skill },
  cuizhouping_ult: { cast: ult },
};
