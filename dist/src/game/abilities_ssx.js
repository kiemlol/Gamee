// SUN SHANGXIANG ซุนซ่างเซียง (C048, class archer = AC, ONE black-and-gold recurve bow; MyTeam Warlords 2026-10-31). Art = design
// c048_sunshangxiang #3 (+ costume d04 = design #4). User kit: skill = a 10 s self-buff: her basic shots become FIRE ARROWS in a 3-way
// spread that BURN; ult = LOCKS ON to a target, CHARGES 3 s, then 3 HOMING fire arrows, each BURN +3 levels; 3 looks + 3 icons each.
//   sunshangxiang_basic  Arrow Shot      one arrow (`range` px x Zhu Jun's team range banner), `dmg` phys. While Flame Volley is on:
//                                        `arrows` (3) FIRE ARROWS fanned `spreadDeg` (12) deg apart, each `dmg` x `arrowMul` (0.8) and
//                                        +1 BURN level on hit (effects.js 'burn', the shared stacking status) - skill arrows only push a
//                                        foe's burn up to `burnCap` (10; above that they just refresh its timer) so a 10 s volley on one
//                                        foe stays in line with Deng Mao's Fire Arrows. Multishot items (p.stats.projectiles) still add.
//   sunshangxiang_skill  Flame Volley    self-buff for `dur` (10) s (p._ssxUntil): a fire ring at her feet, flame tongues + embers round
//                                        her and a burning bow hand (solid under-layer + glow).
//   sunshangxiang_ult    Phoenix Lock-On LOCKS ON the foe nearest the aim (<= `range`): a turning crosshair sigil on it for the whole
//                                        ult; she CHARGES `charge` (3) s in place (fire gathering at the bow, a charge arc over her head).
//                                        Like Huang Yueying's Elemental Barrage the charge can NOT be cancelled (stuns do not break it;
//                                        only going down ends it, and then nothing fires). Then `count` (3) HOMING fire arrows, `gap` s
//                                        apart, launched in a fan that curves onto the target; they fly past other foes to ITS target
//                                        (if it dies first, the next arrows lock the foe nearest the aim). Each: `dmg` phys (isUlt) +
//                                        BURN +`burnLv` (3) levels (no cap) -> +9 levels from a full ult.
//   Trait Hunter's Patience (combat.js: +10% crit vs foes farther than 450 px) kept.
// SKILL looks (stats.skill.style, SSX_LOOK - colour themes of the volley aura + fire arrows): a Crimson Phoenix (default)  b Azure Flame
//   c Violet Wildfire.
// ULT designs (stats.ult.style, SSX_ULT - chosen independently of the skill look; the SAME mechanics, different DESIGNS):
//   a Phoenix Feather  crosshair lock sigil, a fire ring + feather motes charging at the bow, burning arrows with flame trails (crimson)
//   b Azure Dragon     a dragon-eye lock (slit pupil narrowing) + a light pillar on the target, a spinning vortex of rings + a serpent
//                      ribbon spiralling into the bow, dragon-head bolts with twin twisting ribbon trails (blue)
//   c Violet Comet     a ground target (shrinking rings under the foe) + a bobbing chevron over its head, 3 comet orbs forming over her
//                      head one per second (the charge timer), round star comets with long sparkling tails (violet)
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { targetsFor, applyStatus } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { MTW_FORMULA as MF } from '../data/config.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { teamRangeMul } from './abilities_archer_job.js';

const TAU = Math.PI * 2, WHITE = '#ffffff';
export const SSX_LOOK = {
  a: { name: 'Crimson Phoenix', c: '#ff7a2a', c2: '#ffd25a', hot: '#fff2c0', solid: '#a02400', d: '#3a0a00' },
  b: { name: 'Azure Flame', c: '#3aa8ff', c2: '#9ae6ff', hot: '#f0fbff', solid: '#0a4a9a', d: '#041a3a' },
  c: { name: 'Violet Wildfire', c: '#c25aff', c2: '#ff9ae0', hot: '#fff0ff', solid: '#5a128a', d: '#200638' },
};
export const SSX_ULT = {
  a: { name: 'Phoenix Feather', arrow: 'arrow', c: '#ff7a2a', c2: '#ffd25a', hot: '#fff2c0', solid: '#a02400', d: '#3a0a00' },
  b: { name: 'Azure Dragon', arrow: 'dragon', c: '#3aa8ff', c2: '#9ae6ff', hot: '#f0fbff', solid: '#0a4a9a', d: '#041a3a' },
  c: { name: 'Violet Comet', arrow: 'comet', c: '#c25aff', c2: '#ff9ae0', hot: '#fff0ff', solid: '#5a128a', d: '#200638' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const hy = (t) => t.y - (t.height || 80) * (t.scaleK || 1) * 0.5;
const look = (st) => SSX_LOOK[st && st.style] || SSX_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** Flame Volley on right now? */
export const ssxVolleyOn = (p, world) => !!(p && p._ssxUntil > world.time);

/** +n BURN levels on t (applyStatus: vanish / immunity rules apply). cap > 0: never push it past that level (only refresh the timer). */
export function ssxBurn(t, src, n, cap = 0) {
  if (!live(t) || !t.status) return 0;
  let added = 0;
  for (let i = 0; i < n; i++) {
    if (cap > 0 && effectLvl(t, 'burn') >= cap) {   // at the cap: refresh the 10 s timer only
      const f = t.effects && t.effects.burn; if (f) { f.t = MF.effects.dur; if (t.status.burn) t.status.burn.t = MF.effects.dur; }
      break;
    }
    const before = effectLvl(t, 'burn');
    applyStatus(t, { burn: true, source: src });
    if (effectLvl(t, 'burn') > before) added++;
  }
  return added;
}

/** The foe to lock: the live foe nearest the aim point (within 260 px of it), else the nearest foe roughly in front within range. */
export function ssxTarget(world, p, aim, range) {
  const foes = targetsFor(world, p.team || 'player').filter((t) => live(t) && Math.hypot(t.x - p.x, t.y - p.y) <= range);
  if (!foes.length) return null;
  if (aim && aim.x != null) {
    let best = null, bd = 260;
    for (const t of foes) { const d = Math.hypot(t.x - aim.x, t.y - aim.y); if (d < bd) { bd = d; best = t; } }
    if (best) return best;
  }
  const ang = aim && aim.angle != null ? aim.angle : ((p.facing || 1) > 0 ? 0 : Math.PI);
  let best = null, bd = Infinity;
  for (const t of foes) {
    const dx = t.x - p.x, dy = t.y - p.y, a = Math.atan2(dy, dx), off = Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang)));
    const d = Math.hypot(dx, dy) * (1 + off);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

/** A fire arrow: a SOLID dark streak under an additive flame trail (flickering flame blobs), a dark shaft with a white-hot head.
 *  Optional `lock`: homes on that foe only and flies past the others. */
class FireArrow extends HeroProjectile {
  constructor(o) { super(Object.assign({ style: 'arrow' }, o)); this.L = o.L; this.big = o.big || 1; this.lock = o.lock || null; this.design = o.design || 'arrow'; }
  _homeTarget(world) { return this.lock && live(this.lock) ? this.lock : (this.lock ? null : super._homeTarget(world)); }
  hitTarget(world, t) { if (this.lock && live(this.lock) && t !== this.lock) return; super.hitTarget(world, t); }
  render(ctx) {
    if (this.delay > 0) return;
    const L = this.L, s = this.big, x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a);
    const pts = [[x, y]]; this._trail((tx, ty) => pts.push([tx, ty]));
    const len = Math.min(this.age * this.speed, 70 * s);
    if (pts.length < 3) pts.push([x - ca * len, y - sa * len]);
    if (this.design === 'dragon') return this._dragon(ctx, pts, x, y, a, s, L);
    if (this.design === 'comet') return this._comet(ctx, pts, x, y, a, s, L);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const line = (w, col, al) => { ctx.strokeStyle = rgba(col, al); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); };
    ctx.globalCompositeOperation = 'source-over'; line(12 * s, L.solid, 0.6); line(6 * s, L.c, 0.85);   // solid colour reads on snow
    ctx.globalCompositeOperation = 'lighter'; line(20 * s, L.c, 0.22); line(8 * s, L.c, 0.7); line(3 * s, L.hot, 0.95);
    const T = this.age * 30 + this.seed;
    for (let i = 1; i < pts.length; i++) { const k = 1 - i / pts.length; glow(ctx, pts[i][0] + Math.sin(T + i * 1.9) * 4 * s, pts[i][1] + Math.cos(T * 0.7 + i) * 4 * s, (9 + 8 * k) * s, i % 2 ? L.c : L.c2, 0.75 * k); }
    // the shaft (dark outline) + a burning head
    ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
    ctx.lineCap = 'butt'; ctx.strokeStyle = '#1a0a06'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.strokeStyle = '#3a2216'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.fillStyle = L.c; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-30, -6); ctx.lineTo(-26, 0); ctx.lineTo(-30, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(L.solid, 0.95); ctx.beginPath(); ctx.arc(14, 0, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = L.hot; ctx.strokeStyle = '#1a0a06'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(11, -6); ctx.lineTo(11, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x + ca * 12 * s, y + sa * 12 * s, 34 * s, L.c, 0.95); glow(ctx, x + ca * 12 * s, y + sa * 12 * s, 13 * s, WHITE, 0.95);
    ctx.restore();
  }
  /** ult design b: a dragon-head bolt with two twisting ribbon trails (solid under each ribbon) and glinting scales. */
  _dragon(ctx, pts, x, y, a, s, L) {
    const T = this.age * 14 + this.seed;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const ph of [0, Math.PI]) {
      const rib = pts.map((q, i) => { const k = 1 - i / pts.length, n = i ? Math.atan2(pts[i - 1][1] - q[1], pts[i - 1][0] - q[0]) : a, o = Math.sin(T + i * 0.95 + ph) * 13 * s * (0.3 + k); return [q[0] - Math.sin(n) * o, q[1] + Math.cos(n) * o, k]; });
      const draw = (w, col, al) => { ctx.strokeStyle = rgba(col, al); ctx.lineWidth = w; ctx.beginPath(); rib.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); };
      ctx.globalCompositeOperation = 'source-over'; draw(9 * s, L.solid, 0.65); draw(4 * s, ph ? L.c2 : L.c, 0.85);
      ctx.globalCompositeOperation = 'lighter'; draw(14 * s, L.c, 0.25); draw(5 * s, ph ? L.c2 : L.c, 0.85); draw(1.8 * s, L.hot, 0.9);
      for (let i = 2; i < rib.length; i += 2) glow(ctx, rib[i][0], rib[i][1], 8 * s, L.hot, 0.6 * rib[i][2]);
    }
    // the head: a solid dark diamond under a glowing horned dragon head with two bright eyes
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
    const head = () => { ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(8, -9); ctx.lineTo(-6, -18); ctx.lineTo(-2, -7); ctx.lineTo(-12, 0); ctx.lineTo(-2, 7); ctx.lineTo(-6, 18); ctx.lineTo(8, 9); ctx.closePath(); };
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.9); ctx.strokeStyle = rgba(L.solid, 1); ctx.lineWidth = 5; head(); ctx.stroke(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c, 0.85); head(); ctx.fill(); ctx.strokeStyle = rgba(L.hot, 0.95); ctx.lineWidth = 2; head(); ctx.stroke();
    glow(ctx, 8, -4, 6, WHITE, 1); glow(ctx, 8, 4, 6, WHITE, 1);
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 44 * s, L.c, 0.9); glow(ctx, x, y, 14 * s, L.hot, 0.8);
    ctx.restore();
  }
  /** ult design c: a round star comet - solid dark discs under a long tapering glowing tail, a turning 5-point star head, sparkles. */
  _comet(ctx, pts, x, y, a, s, L) {
    const T = this.age * 8 + this.seed;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (let i = pts.length - 1; i >= 1; i--) { const k = 1 - i / pts.length; ctx.fillStyle = rgba(L.solid, 0.4 * k); ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], (20 * k + 4) * s, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(L.c, 0.5 * k); ctx.beginPath(); ctx.arc(pts[i][0], pts[i][1], (12 * k + 2) * s, 0, TAU); ctx.fill(); }
    ctx.fillStyle = rgba(L.d, 0.9); ctx.beginPath(); ctx.arc(x, y, 15 * s, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = pts.length - 1; i >= 1; i--) { const k = 1 - i / pts.length; glow(ctx, pts[i][0], pts[i][1], (30 * k + 8) * s, i % 2 ? L.c : L.c2, 0.7 * k); if (i % 2) glow(ctx, pts[i][0] + Math.sin(T * 3 + i) * 14 * s, pts[i][1] + Math.cos(T * 2 + i) * 14 * s, 5 * s, WHITE, 0.9 * k); }
    glow(ctx, x, y, 52 * s, L.c, 0.95); glow(ctx, x, y, 20 * s, L.hot, 1);
    ctx.save(); ctx.translate(x, y); ctx.rotate(T); ctx.fillStyle = rgba(WHITE, 0.95); ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = (i % 2 ? 6 : 15) * s, q = i * Math.PI / 5; i ? ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r) : ctx.moveTo(Math.cos(q) * r, Math.sin(q) * r); }
    ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.restore();
  }
}

/** Fire burst on a hit foe: a solid dark disc under a flame glow + a ring + sparks. */
function fireHit(world, t, L, size = 1) {
  if (!t) return;
  const X = t.x, Y = hy(t);
  world.fx.ring(t.x, t.y, 6, 70 * size, L.solid, 0.3, 7); world.fx.ring(t.x, t.y, 6, 64 * size, L.c, 0.3, 4);
  world.particles.burst('spark', X, Y, Math.round(12 * size), { colors: [WHITE, L.c2, L.c], speed: 2 * size });
  if (world.particles.emit) world.particles.emit('fire', X, Y, { n: Math.round(3 * size), size: 0.6 * size, speed: 0.4 });
  spawnEffect(world, { x: t.x, y: t.y + 200, life: 0.32, topLayer: true, top(e, ctx) {
    const k = e.t / 0.32;
    ctx.save(); ctx.fillStyle = rgba(L.solid, 0.5 * (1 - k)); ctx.beginPath(); ctx.arc(X, Y, 24 * size * (0.6 + k), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y, 70 * size * (0.6 + k * 0.6), L.c, 0.95 * (1 - k)); glow(ctx, X, Y, 24 * size, L.hot, 1 - k);
    ctx.restore();
  } });
}

// ================================================================================================== basic: Arrow Shot / fire arrows
function basic(world, p, aim) {
  const b = S(p).basic, sk = S(p).skill, on = ssxVolleyOn(p, world), L = SSX_LOOK[p._ssxLook] || look(sk), F = p.hero.fx;
  const R = b.range * teamRangeMul(p, world), extra = p.stats && p.stats.projectiles || 1;
  const n = on ? Math.max(sk.arrows, extra) : extra, step = (on ? sk.spreadDeg : 8) * Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const a = aim.angle + (n > 1 ? (i - (n - 1) / 2) * step : 0), m = handPos(p, a);
    if (on) {
      world.add(new FireArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg * sk.arrowMul, L, big: 0.85,
        glow: 60, life: R / b.speed, radius: 9, kind: 'phys', knockback: 8,
        onHit(w, t) { const k = ssxBurn(t, p, 1, sk.burnCap); p._ssxBurns = (p._ssxBurns || 0) + k; fireHit(w, t, L, 0.6); } }));
    } else {
      world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, style: 'arrow', speed: b.speed, dmg: b.dmg,
        color: F.main, streak: F.alt, fletch: F.dark, glow: 0, life: R / b.speed, radius: 8, kind: 'phys', knockback: 10,
        onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, '#ffffff', 0.5); } }));
    }
  }
  const m = handPos(p, aim.angle);
  muzzleFx(world, m.x, m.y - m.z, aim.angle, on ? L.c : F.alt, on ? 0.9 : 0.5);
  sfx(world, 'arrow', p.x, { vol: 0.5, pitch: (on ? 0.85 : 0.95) + Math.random() * 0.15 });
  return { n, fire: on };
}

// ================================================================================================== skill: Flame Volley (self-buff)
function skill(world, p) {
  const b = S(p).skill, L = look(b);
  p._ssxUntil = world.time + b.dur; p._ssxLook = b.style || 'a';
  p.poseF = 3; p.poseT = 0.3;
  floatLabel(world, p, 'FLAME VOLLEY!', L.c2); shout(p, 'flame', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 130, L.solid, 0.4, 8); world.fx.ring(p.x, p.y, 10, 120, L.c, 0.4, 5);
  world.particles.burst('spark', p.x, p.y - 50, 20, { colors: [L.c, L.c2, WHITE], speed: 1.6 });
  sfx(world, 'blessing', p.x, { vol: 0.4, pitch: 1.3 }); sfx(world, 'whoosh', p.x, { pitch: 0.8, vol: 0.3 });
  if (p._ssxAura && !p._ssxAura.dead) p._ssxAura.t = p._ssxAura.life;
  const run = { until: p._ssxUntil };
  p._ssxAura = spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.3, topLayer: true, data: { em: 0 }, update(e, w, dt) {
    if (gone(p) || p._ssxAura !== e || !(p._ssxUntil > w.time - 0.25)) { e.t = Math.max(e.t, e.life); return; }
    e.x = p.x; e.y = p.y;
    e.data.em += dt || 0;
    if (e.data.em > 0.08 && p._ssxUntil > w.time) { e.data.em = 0; w.particles.burst('spark', p.x + (Math.random() - 0.5) * 50, p.y - 20 - Math.random() * (p.height || 100) * 0.8, 1, { colors: [L.c, L.c2], speed: 0.6 }); }
  }, ground(e, ctx, w) {
    // a fire ring at her feet: solid dark ellipse under a glowing flame ring
    if (gone(p) || p._ssxAura !== e) return;
    const k = Math.min(1, e.t * 5, Math.max(0, p._ssxUntil - w.time) * 3), T = (w && w.time) || e.t, R = 56, X = p.x, Y = p.y;
    if (k <= 0) return;
    ctx.save();
    ctx.fillStyle = rgba(L.d, 0.35 * k); ctx.beginPath(); ctx.ellipse(X, Y, R + 8, (R + 8) * 0.4, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.solid, 0.9 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(X, Y, R, R * 0.4, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(X, Y, R, R * 0.4, 0, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(X, Y, R, R * 0.4, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 10; i++) { const a = T * 1.6 + i * TAU / 10; glow(ctx, X + Math.cos(a) * R, Y + Math.sin(a) * R * 0.4, 12, i % 2 ? L.c2 : L.c, 0.8 * k); }
    ctx.restore();
  }, top(e, ctx, w) {
    // flame tongues licking up round her silhouette + a burning bow hand (3 flame motes = 3 arrows)
    if (gone(p) || p._ssxAura !== e) return;
    const k = Math.min(1, e.t * 5, Math.max(0, p._ssxUntil - w.time) * 3), T = (w && w.time) || e.t;
    if (k <= 0) return;
    const h = (p.height || 100) * (p.scaleK || 1), X = p.x, Y = p.y;
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.5) / 7, side = i % 2 ? 1 : -1, ph = (T * 2.2 + i * 0.37) % 1;
      const fx = X + side * (h * 0.32 + Math.sin(T * 3 + i) * 5) * (1 - u * 0.35), fy = Y - h * u * 0.9 - ph * 26, r = (19 - u * 6) * (1 - ph * 0.55);
      const tongue = () => { ctx.beginPath(); ctx.moveTo(fx, fy - r * 1.5); ctx.quadraticCurveTo(fx + r * 0.75, fy, fx, fy + r * 0.8); ctx.quadraticCurveTo(fx - r * 0.75, fy, fx, fy - r * 1.5); ctx.closePath(); };
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.55 * k * (1 - ph)); tongue(); ctx.fill();
      ctx.fillStyle = rgba(L.c, 0.6 * k * (1 - ph)); ctx.save(); ctx.translate(fx, fy); ctx.scale(0.6, 0.6); ctx.translate(-fx, -fy); tongue(); ctx.fill(); ctx.restore();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, fx, fy, r * 2.2, L.c, 0.7 * k * (1 - ph)); glow(ctx, fx, fy - r * 0.3, r * 0.8, L.c2, 0.6 * k * (1 - ph));
    }
    const m = handPos(p, (p.facing || 1) > 0 ? 0 : Math.PI), bx = m.x, by = m.y - m.z;
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.5 * k); ctx.beginPath(); ctx.arc(bx, by, 14, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, bx, by, 46, L.c, 0.7 * k); glow(ctx, bx, by, 14, L.hot, 0.9 * k);
    for (let i = 0; i < 3; i++) { const q = T * 4 + i * TAU / 3; glow(ctx, bx + Math.cos(q) * 26, by + Math.sin(q) * 20, 9, i === 1 ? L.hot : L.c2, 0.9 * k); }
    ctx.restore();
  }, lights(e, Lt) { if (!gone(p) && p._ssxUntil > world.time) Lt.add(p.x, p.y - 50, 170, { color: L.c, intensity: 0.5, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Phoenix Lock-On
/** a Phoenix Feather lock: solid dark rings under a glowing turning crosshair; 4 corner brackets close in as the charge fills. */
function lockCross(ctx, t, L, k, u, T) {
  const h = (t.height || 80) * (t.scaleK || 1), X = t.x, Y = t.y - h * 0.5, R = Math.max(40, h * 0.55) * (1.5 - 0.5 * u);
  ctx.save(); ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(L.d, 0.8 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.stroke();
  ctx.lineWidth = 7;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * (R - 14), Y + Math.sin(a) * (R - 14)); ctx.lineTo(X + Math.cos(a) * (R + 16), Y + Math.sin(a) * (R + 16)); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, X, Y, R * 1.3, L.c, 0.25 * k * (0.8 + 0.2 * Math.sin(T * 8)));
  ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 3.5;
  ctx.save(); ctx.translate(X, Y); ctx.rotate(T * 1.8);
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3; ctx.beginPath(); ctx.arc(0, 0, R, a, a + 1.5); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = rgba(L.c2, k); ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * (R - 14), Y + Math.sin(a) * (R - 14)); ctx.lineTo(X + Math.cos(a) * (R + 16), Y + Math.sin(a) * (R + 16)); ctx.stroke(); }
  // corner brackets closing in
  const B = R * (1.25 - 0.35 * u), bl = 16;
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 7;
  const br = () => { for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(X + sx * B, Y + sy * (B - bl)); ctx.lineTo(X + sx * B, Y + sy * B); ctx.lineTo(X + sx * (B - bl), Y + sy * B); ctx.stroke(); } };
  br(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.hot, k); ctx.lineWidth = 3; br();
  glow(ctx, X, Y, 14, L.hot, 0.9 * k);
  ctx.restore();
}

/** Charge arc over her head (the 3 s timer). */
function chargeArc(ctx, p, L, k, u) {
  const h = (p.height || 100) * (p.scaleK || 1), bx = p.x, by = p.y - h - 22;
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(bx, by, 16, 0, TAU); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by, 16, -Math.PI / 2, -Math.PI / 2 + TAU * u); ctx.stroke();
}
const CHARGE = {
  /** a Phoenix Feather: a fire ring at the bow hand + feather-flames spiralling in + the charge arc. */
  arrow(ctx, p, L, k, u, T) {
    const m = handPos(p, (p.facing || 1) > 0 ? 0 : Math.PI), X = m.x, Y = m.y - m.z, R = 30 + 26 * u;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(L.d, 0.35 * k); ctx.beginPath(); ctx.arc(X, Y, R + 10, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.solid, 0.85 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(X, Y, R + 4, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, X, Y, R * 2.3, L.c, (0.3 + 0.5 * u) * k); glow(ctx, X, Y, 16 + 24 * u, L.hot, (0.4 + 0.6 * u) * k);
    ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X, Y, R + 4, 0, TAU); ctx.stroke();
    ctx.save(); ctx.translate(X, Y); ctx.rotate(-T * 3); ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ctx.beginPath(); ctx.arc(0, 0, R * 0.6, a, a + 0.8); ctx.stroke(); }
    ctx.restore();
    // feather-flames spiralling in (3 big ones = the 3 arrows)
    for (let i = 0; i < 6; i++) {
      const a = T * 3 + i * TAU / 6, r = (R + 40) * (1 - 0.75 * u) + 6, x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r * 0.8, big = i % 2 === 0;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.9 * k); ctx.beginPath(); ctx.arc(x, y, big ? 7 : 4.5, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, big ? 24 : 14, big ? L.c : L.c2, k); glow(ctx, x, y, 7, WHITE, k);
    }
    const h = (p.height || 100) * (p.scaleK || 1), bx = p.x, by = p.y - h - 22;
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(bx, by, 16, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by, 16, -Math.PI / 2, -Math.PI / 2 + TAU * u); ctx.stroke();
    ctx.restore();
  },
  /** b Azure Dragon: a spinning vortex of 3 tilted rings round the bow hand + a serpent ribbon spiralling in + the charge arc. */
  dragon(ctx, p, L, k, u, T) {
    const m = handPos(p, (p.facing || 1) > 0 ? 0 : Math.PI), X = m.x, Y = m.y - m.z, R = 62 - 22 * u;
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const rot = T * (2 + i) + i * 1.05, rr = R * (1 - i * 0.18);
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.8 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(X, Y, rr, rr * 0.35, rot, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(i === 1 ? L.c2 : L.c, 0.95 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(X, Y, rr, rr * 0.35, rot, 0, TAU); ctx.stroke();
    }
    // the serpent ribbon: a spiral that winds in tighter as the charge fills
    const N = 26, pts = [];
    for (let j = 0; j < N; j++) { const q = j / N, a = -T * 4 + q * 9, r = (R + 60) * (1 - q) * (1 - 0.5 * u) + 8; pts.push([X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.75, q]); }
    const rib = (w, col, al) => { ctx.strokeStyle = rgba(col, al); ctx.lineWidth = w; ctx.beginPath(); pts.forEach((q, j) => (j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); };
    ctx.globalCompositeOperation = 'source-over'; rib(9, L.solid, 0.6 * k);
    ctx.globalCompositeOperation = 'lighter'; rib(5, L.c, 0.85 * k); rib(1.8, L.hot, 0.9 * k);
    glow(ctx, pts[0][0], pts[0][1], 20, L.c2, k); glow(ctx, X, Y, 30 + 40 * u, L.c, (0.4 + 0.5 * u) * k); glow(ctx, X, Y, 12 + 16 * u, WHITE, (0.5 + 0.5 * u) * k);
    chargeArc(ctx, p, L, k, u);
    ctx.restore();
  },
  /** c Violet Comet: 3 comet orbs form over her head one per second (they ARE the charge timer), joined by a sparkle ring. */
  comet(ctx, p, L, k, u, T) {
    const h = (p.height || 100) * (p.scaleK || 1), cy = p.y - h - 46;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.7 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(p.x, cy, 58, 16, 0, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, cy, 58, 16, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 8; i++) { const a = T * 2 + i * TAU / 8; glow(ctx, p.x + Math.cos(a) * 58, cy + Math.sin(a) * 16, 6, i % 2 ? L.c : WHITE, 0.8 * k); }
    for (let i = 0; i < 3; i++) {
      const g = Math.max(0, Math.min(1, u * 3 - i)); if (g <= 0) continue;
      const x = p.x + (i - 1) * 40, y = cy - 4 + Math.sin(T * 4 + i) * 4, r = 6 + 9 * g;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.9 * k); ctx.beginPath(); ctx.arc(x, y, r + 3, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3.2, L.c, k); glow(ctx, x, y, r * 1.2, L.hot, k);
      ctx.save(); ctx.translate(x, y); ctx.rotate(T * 3 + i); ctx.fillStyle = rgba(WHITE, 0.95 * k); ctx.beginPath();
      for (let j = 0; j < 10; j++) { const rr = (j % 2 ? 0.4 : 1) * r, q = j * Math.PI / 5; j ? ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr) : ctx.moveTo(Math.cos(q) * rr, Math.sin(q) * rr); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    const m = handPos(p, (p.facing || 1) > 0 ? 0 : Math.PI);   // the bow hand glows too
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.5 * k); ctx.beginPath(); ctx.arc(m.x, m.y - m.z, 12, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, m.x, m.y - m.z, 40 + 30 * u, L.c, 0.7 * k);
    ctx.restore();
  },
};

/** b Azure Dragon lock: a light pillar falling on the target + a dragon eye round it whose slit pupil narrows as the charge fills. */
function lockEye(ctx, t, L, k, u, T) {
  const h = (t.height || 80) * (t.scaleK || 1), X = t.x, Y = t.y - h * 0.5, W = Math.max(50, h * 0.75) * (1.25 - 0.25 * u), E = W * 0.5;
  ctx.save(); ctx.lineCap = 'round';
  // the pillar
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.22 * k); ctx.fillRect(X - 26, Y - h * 2.2, 52, h * 2.2 + h * 0.5);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, Y - h * 2.2, 0, t.y); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(1, rgba(L.c, 0.45 * k));
  ctx.fillStyle = g; ctx.fillRect(X - 18, Y - h * 2.2, 36, h * 2.2 + h * 0.5); ctx.fillStyle = rgba(L.hot, 0.25 * k); ctx.fillRect(X - 4, Y - h * 2.2, 8, h * 2.2 + h * 0.5);
  // the eye
  const eye = () => { ctx.beginPath(); ctx.moveTo(X - W, Y); ctx.quadraticCurveTo(X, Y - E * 1.6, X + W, Y); ctx.quadraticCurveTo(X, Y + E * 1.6, X - W, Y); ctx.closePath(); };
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 9; eye(); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y, W * 1.2, L.c, 0.3 * k * (0.8 + 0.2 * Math.sin(T * 7)));
  ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 4; eye(); ctx.stroke(); ctx.strokeStyle = rgba(L.hot, 0.8 * k); ctx.lineWidth = 1.5; eye(); ctx.stroke();
  const pw = E * (0.55 - 0.4 * u);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.9 * k); ctx.beginPath(); ctx.ellipse(X, Y, pw + 3, E * 0.95, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c2, 0.95 * k); ctx.beginPath(); ctx.ellipse(X, Y, pw, E * 0.85, 0, 0, TAU); ctx.fill();
  // 4 spines flaring out, turning
  for (let i = 0; i < 4; i++) { const a = T * 1.2 + i * Math.PI / 2, r0 = W * 1.15, r1 = W * 1.4; ctx.strokeStyle = rgba(L.d, 0.8 * k); ctx.globalCompositeOperation = 'source-over'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * r0, Y + Math.sin(a) * r0 * 0.6); ctx.lineTo(X + Math.cos(a) * r1, Y + Math.sin(a) * r1 * 0.6); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, k); ctx.lineWidth = 2.5; ctx.stroke(); }
  ctx.restore();
}
/** c Violet Comet lock: target rings on the ground under the foe (shrinking with the charge) + a bobbing chevron over its head. */
function lockGround(ctx, t, L, k, u, T) {
  const h = (t.height || 80) * (t.scaleK || 1), X = t.x, Y = t.y, R = Math.max(44, (t.r || 24) * 2.2) * (1.4 - 0.4 * u);
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const r = R * (1 - i * 0.3);
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.75 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(X, Y, r, r * 0.38, 0, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(i === 1 ? L.c2 : L.c, 0.95 * k); ctx.lineWidth = 3;
    ctx.setLineDash(i === 0 ? [14, 10] : []); ctx.lineDashOffset = -T * 40; ctx.beginPath(); ctx.ellipse(X, Y, r, r * 0.38, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  glow(ctx, X, Y, R * 0.8, L.c, 0.35 * k);
  for (let i = 0; i < 4; i++) { const a = -T * 2 + i * Math.PI / 2; glow(ctx, X + Math.cos(a) * R, Y + Math.sin(a) * R * 0.38, 8, WHITE, 0.9 * k); }
  // the chevron over the head
  const cy = t.y - h - 34 + Math.sin(T * 6) * 6, cw = 18;
  const chev = () => { ctx.beginPath(); ctx.moveTo(X - cw, cy - cw); ctx.lineTo(X, cy); ctx.lineTo(X + cw, cy - cw); ctx.lineTo(X + cw * 0.5, cy - cw); ctx.lineTo(X, cy - cw * 0.5); ctx.lineTo(X - cw * 0.5, cy - cw); ctx.closePath(); };
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.9 * k); ctx.strokeStyle = rgba(L.d, 0.9 * k); ctx.lineWidth = 6; chev(); ctx.stroke(); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c2, k); chev(); ctx.fill(); glow(ctx, X, cy - 8, 26, L.c, 0.8 * k);
  ctx.restore();
}
const LOCK = { arrow: lockCross, dragon: lockEye, comet: lockGround };

function ult(world, p, aim) {
  const b = S(p).ult, L = SSX_ULT[b.style] || SSX_ULT.a;
  let t = ssxTarget(world, p, aim, b.range);
  if (t) p.facing = t.x >= p.x ? 1 : -1;
  const fireT = b.charge, end = b.charge + (b.count - 1) * b.gap + b.range / b.speed + 1;
  p.casting = Math.max(p.casting || 0, b.charge + (b.count - 1) * b.gap + 0.15);   // locked in place: NOT cancellable (same as Huang Yueying)
  p.poseF = 2; p.poseT = b.charge;
  shout(p, 'lockon', 1, 1.6, true); floatLabel(world, p, 'CHARGING...', L.c2);
  if (t) floatLabel(world, t, 'LOCKED!', L.c2);
  sfx(world, 'buff', p.x, { pitch: 0.7, vol: 0.5 });
  const run = { charged: false, fired: 0, hits: 0, burnAdded: 0, target: t, lockT: t, cancelled: false, x: aim.x, y: aim.y, landed: 0 };
  p._ssxUlt = run;
  spawnEffect(world, { x: p.x, y: p.y, life: end, topLayer: true, data: { next: 0 }, update(e, w) {
    e.x = p.x; e.y = p.y;
    if (gone(p) && !run.charged) { run.cancelled = true; e.t = e.life; return; }
    if (run.fired >= b.count && (run.landed >= b.count || !live(run.lockT))) { e.t = Math.max(e.t, e.life - 0.05); }
    if (e.t < fireT) { if (Math.random() < 0.35) { const m = handPos(p, (p.facing || 1) > 0 ? 0 : Math.PI); w.particles.burst('spark', m.x + (Math.random() - 0.5) * 90, m.y - m.z + (Math.random() - 0.5) * 70, 1, { colors: [L.c, L.c2], speed: 0.5 }); } return; }
    if (!run.charged) { run.charged = true; floatLabel(w, p, 'PHOENIX LOCK-ON!', L.c2); w.shake && w.shake(3, 0.15); sfx(w, 'blessing', p.x, { pitch: 1.2, vol: 0.5 }); }
    const d = e.data;
    while (d.next < b.count && e.t >= fireT + d.next * b.gap) {
      if (gone(p)) { d.next = b.count; break; }
      if (!live(t)) { t = ssxTarget(w, p, { x: run.x, y: run.y, angle: (p.facing || 1) > 0 ? 0 : Math.PI }, b.range); run.lockT = t; }
      const base = t ? Math.atan2(hy(t) - p.y + 40, t.x - p.x) : ((p.facing || 1) > 0 ? 0 : Math.PI);
      if (t) p.facing = t.x >= p.x ? 1 : -1;
      const off = (d.next - (b.count - 1) / 2) * b.fanDeg * Math.PI / 180, ang = base + off;   // launched in a fan, they curve back onto the target
      p.poseF = 3; p.poseT = b.gap + 0.1;
      const m = handPos(p, ang), lockT = t;
      w.add(new FireArrow({ x: m.x, y: m.y, z: m.z, angle: ang, team: 'player', source: p, speed: b.speed, dmg: b.dmg, L, design: L.arrow, big: 1.25,
        lock: lockT, homing: lockT ? b.homing : 0, homingRange: 2000, glow: 100, life: b.range / b.speed + 0.9, radius: 11, kind: 'phys', knockback: 12, hitOpts: { isUlt: true },
        onHit(w2, q) {
          run.hits++;
          const k = ssxBurn(q, p, b.burnLv, 0); run.burnAdded += k;
          fireHit(w2, q, L, 1.15);
          floatLabel(w2, q, 'BURN +3', L.c2);
          w2.fx.ring(q.x, q.y, 10, 100, L.c, 0.35, 6);
        },
        onExpire() { run.landed++; } }));
      muzzleFx(w, m.x, m.y - m.z, ang, L.c, 1);
      sfx(w, 'arrow', p.x, { vol: 0.65, pitch: 1.1 + d.next * 0.1 });
      d.next++; run.fired = d.next;
    }
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t, u = Math.min(1, e.t / fireT);
    // the lock-on sigil on the target, from the cast until the arrows have landed
    const lt = run.lockT;
    if (live(lt) && !run.cancelled) (LOCK[L.arrow] || lockCross)(ctx, lt, L, Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 4), run.charged ? 1 : u, T);
    // the charge (per design): it fades out 0.35 s after the shots start
    if (gone(p) || e.t >= fireT + 0.35) return;
    const out = e.t < fireT ? 1 : Math.max(0, 1 - (e.t - fireT) / 0.35), k = Math.min(1, e.t * 4) * out;
    (CHARGE[L.arrow] || CHARGE.arrow)(ctx, p, L, k, u, T);
  }, lights(e, Lt) { if (!gone(p) && e.t < fireT + 0.4) Lt.add(p.x, p.y - 60, 150 + 120 * Math.min(1, e.t / fireT), { color: L.c, intensity: 0.6, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_SSX = {
  sunshangxiang_basic: { cast: basic },
  sunshangxiang_skill: { cast: skill },
  sunshangxiang_ult: { cast: ult },
};
