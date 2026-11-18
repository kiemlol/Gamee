// ZHANG XINGCAI เตียวซี (C096, class mage = AD, ONE open white folding fan painted with a red sun; MyTeam Warlords 2026-10-31). Art = design
// c096_xingcai #9. User kit: "สกิล Fan Burst ปาพัดเรืองแสงออกไป 5 ทิศแบบกระจาย พัดโดนศัตรูแล้วระเบิดใส่ + ติดสตั้น 2 วิ /
// อัลติ ปล่อยพัดเรืองแสงหลายสิบอันบินออกไปโจมตีศัตรูรอบๆ ทำให้สวยๆ / สกิล 3 แบบ อัลติ 3 แบบ (คนละดีไซน์) + icon อย่างละ 3".
//   xingcai_basic  Sun Fan Petal  a small spinning glowing fan from her fan (HeroProjectile drawn as an open fan), `dmg` magic
//   xingcai_skill  Fan Burst      FIVE glowing open fans thrown in a 5-way spread (`spread` rad apart, centre on the aim), spinning as they fly
//                                 (`speed` px/s, up to `range` px). A fan that touches a foe (ground ellipse `hitR`) EXPLODES on it: every foe
//                                 within `r` takes `dmg` magic (combat.js hitCircle) and is STUNNED `stun` (2) s (applyStatus: the shared stun,
//                                 boss ccResist shortens it). Stun ONCE PER CAST: a foe caught by 2-5 fan blasts of the same cast takes each
//                                 blast's damage but is stunned only by the first (no stunlock). Explosion = abilities_fx.js explosionFx + a
//                                 fan-petal burst drawn on top.
//   xingcai_ult    Thousand Fan Storm  `count` (36) glowing fans gather round her for `form` s, then fly out one after another over `dur` s,
//                                 each homing on a foe within `r` px of her (the foe with the fewest fans so far, then the nearest); each fan hit
//                                 = `dmg` magic. A foe takes at most `perFoe` fans per cast (the rest go to other foes, or scatter with no damage
//                                 when nobody else is near). No stun (spec: damage only). Foes farther than `r` are never targeted.
//   Trait Rising Sun Heart        her basic / skill hits deal +`stunBonus` (15%) to STUNNED foes (KIT_HOOKS.outgoing.xingcai; never the ult)
// SKILL looks (stats.skill.style): a Red Sun (default)  b Silver Moon  c Plum Blossom  (XC_LOOK: fan colour + painted motif)
// ULT designs (stats.ult.style, chosen independently of the skill look) - same mechanics, three DIFFERENT formations + drawings (XC_ULT):
//   a Sun Fan Storm    white red-sun fans spiral round her in a whirling vortex in front of a great glowing red sun disc with turning rays,
//                      then whirl out at the foes
//   b Phoenix Fan Wings  gold-flame fans lock together into two huge burning phoenix WINGS behind her that beat; the fans peel off the wing
//                      tips, swooping in high arcs at the foes, a phoenix-flame crest over her head
//   c Peony Fan Blossom  rose fans bloom petal by petal into a giant three-ring PEONY over her head (rings turning opposite ways, golden
//                      stamen heart), then the petals scatter outward at the foes, petal confetti on every hit
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { KIT_HOOKS, dealDamage, targetsFor, applyStatus, hitCircle } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx, explosionFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
//   leaf = fan paper, motif = painted sign colour, mk = motif kind, edge = gold rim, g = glow, c = main effect colour, solid = dark under-layer
export const XC_LOOK = {
  a: { name: 'Red Sun', leaf: '#fff6ea', motif: '#e8202a', mk: 'sun', edge: '#ffc840', g: '#ffa030', c: '#ff5a2a', h: '#fff8e0', solid: '#6a0a0a' },
  b: { name: 'Silver Moon', leaf: '#eef4ff', motif: '#4a7aff', mk: 'moon', edge: '#d8ecff', g: '#7ab8ff', c: '#4a8aff', h: '#f4faff', solid: '#0e1a4a' },
  c: { name: 'Plum Blossom', leaf: '#ffeaf4', motif: '#d8206a', mk: 'blossom', edge: '#ffd070', g: '#ff70b8', c: '#ff3a8a', h: '#fff0f8', solid: '#5a0830' },
};
export const XC_ULT = {
  a: Object.assign({}, XC_LOOK.a, { name: 'Sun Fan Storm', kind: 'storm', aura: '#ff4a2a' }),
  b: { name: 'Phoenix Fan Wings', kind: 'wings', leaf: '#ffe2a0', motif: '#ff5a10', mk: 'feather', edge: '#fff0a0', g: '#ff8a1a', c: '#ff6a10', h: '#fff8d0', solid: '#5a1600', aura: '#ffb020' },
  c: { name: 'Peony Fan Blossom', kind: 'peony', leaf: '#ffe4f0', motif: '#e8307a', mk: 'blossom', edge: '#ffd070', g: '#ff6ab0', c: '#ff4a9a', h: '#ffffff', solid: '#5a0830', aura: '#ff8ac8' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const hy = (t) => t.y - (t.height || 80) * (t.scaleK || 1) * 0.5;
const lookOf = (style) => XC_LOOK[style] || XC_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }

// trait Rising Sun Heart: +stunBonus on her own basic / skill hits against STUNNED foes (never the ult, never DoT ticks)
KIT_HOOKS.outgoing.xingcai = (world, src, target, dmg, opts) => {
  const T = src && src.hero && src.hero.trait;
  if (!T || !T.stunBonus || opts.isUlt || opts.isDot || opts.weather || !(target && target.status && target.status.stun > 0)) return dmg;
  return dmg * (1 + T.stunBonus);
};

/** One open folding fan centred at (x, y), its "up" turned by rot, radius R: a SOLID dark sector under it (reads on snow), a soft glow,
 *  the paper leaf with ribs, the painted motif (sun / moon / blossom / feather streaks), gold rim + guard sticks, a white-hot edge line. */
export function drawFan(ctx, x, y, rot, R, F, a = 1, glowK = 1) {
  if (a <= 0.01 || R < 1) return;
  const PY = R * 0.42, A0 = -Math.PI / 2 - 1.12, A1 = -Math.PI / 2 + 1.12, r0 = R * 0.3;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const sector = (rad, rin) => { ctx.beginPath(); ctx.arc(0, PY, rad, A0, A1); ctx.arc(0, PY, rin, A1, A0, true); ctx.closePath(); };
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -R * 0.1, R * 1.7, F.g, 0.5 * a * glowK);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(F.solid, 0.85 * a); sector(R * 1.12 + 2, r0 * 0.6); ctx.fill();
  ctx.fillStyle = rgba(F.c, 0.9 * a); sector(R * 1.06 + 1, r0 * 0.8); ctx.fill();   // a saturated coloured rim (reads on snow)
  ctx.fillStyle = rgba(F.leaf, a); sector(R, r0); ctx.fill();
  ctx.strokeStyle = rgba(F.solid, 0.35 * a); ctx.lineWidth = Math.max(0.8, R * 0.035);
  for (let i = 1; i < 8; i++) { const q = A0 + (A1 - A0) * i / 8; ctx.beginPath(); ctx.moveTo(Math.cos(q) * r0, PY + Math.sin(q) * r0); ctx.lineTo(Math.cos(q) * R, PY + Math.sin(q) * R); ctx.stroke(); }
  const mx = 0, my = PY - R * 0.68, mr = R * 0.2;
  ctx.fillStyle = rgba(F.motif, a);
  if (F.mk === 'sun') { ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill(); }
  else if (F.mk === 'moon') { ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(F.leaf, a); ctx.beginPath(); ctx.arc(mx + mr * 0.45, my - mr * 0.2, mr * 0.85, 0, TAU); ctx.fill(); }
  else if (F.mk === 'blossom') { for (let i = 0; i < 5; i++) { const q = i * TAU / 5 - Math.PI / 2; ctx.beginPath(); ctx.arc(mx + Math.cos(q) * mr * 0.6, my + Math.sin(q) * mr * 0.6, mr * 0.5, 0, TAU); ctx.fill(); } ctx.fillStyle = rgba(F.edge, a); ctx.beginPath(); ctx.arc(mx, my, mr * 0.32, 0, TAU); ctx.fill(); }
  else { ctx.strokeStyle = rgba(F.motif, 0.9 * a); ctx.lineWidth = Math.max(1, R * 0.08); for (let i = 0; i < 5; i++) { const q = A0 + 0.25 + (A1 - A0 - 0.5) * i / 4; ctx.beginPath(); ctx.moveTo(Math.cos(q) * R * 0.45, PY + Math.sin(q) * R * 0.45); ctx.lineTo(Math.cos(q) * R * 0.92, PY + Math.sin(q) * R * 0.92); ctx.stroke(); } }
  ctx.strokeStyle = rgba(F.solid, 0.9 * a); ctx.lineWidth = Math.max(1.5, R * 0.1);
  for (const q of [A0, A1]) { ctx.beginPath(); ctx.moveTo(0, PY); ctx.lineTo(Math.cos(q) * R, PY + Math.sin(q) * R); ctx.stroke(); }
  ctx.strokeStyle = rgba(F.edge, a); ctx.lineWidth = Math.max(1.2, R * 0.08); ctx.beginPath(); ctx.arc(0, PY, R, A0, A1); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(F.h, 0.7 * a * glowK); ctx.lineWidth = Math.max(1, R * 0.04); ctx.beginPath(); ctx.arc(0, PY, R * 1.04, A0, A1); ctx.stroke();
  glow(ctx, mx, my, mr * 2.4, F.g, 0.55 * a * glowK);
  glow(ctx, 0, PY, R * 0.28, F.h, 0.6 * a * glowK);
  ctx.restore();
}
/** A glowing trail behind a flying fan: a solid under-stroke + a glow stroke + a white core over the last positions. */
function fanTrail(ctx, tr, F, a, w = 1) {
  if (tr.length < 2) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const path = () => { ctx.beginPath(); ctx.moveTo(tr[0][0], tr[0][1]); for (const q of tr) ctx.lineTo(q[0], q[1]); };
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(F.solid, 0.45 * a); ctx.lineWidth = 12 * w; path(); ctx.stroke();
  ctx.strokeStyle = rgba(F.c, 0.75 * a); ctx.lineWidth = 7 * w; path(); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(F.g, 0.5 * a); ctx.lineWidth = 11 * w; path(); ctx.stroke();
  ctx.strokeStyle = rgba(F.h, 0.6 * a); ctx.lineWidth = 2.5 * w; path(); ctx.stroke();
  ctx.restore();
}
/** A fan-petal burst (the explosion's top layer): a solid ring, six fan petals flung outward, sparks, a white flash. k = 0..1 progress. */
function fanBurst(ctx, x, y, r, F, k, T) {
  const a = 1 - k, R = r * (0.35 + 0.75 * Math.sqrt(k));
  ctx.save();
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(F.solid, 0.7 * a); ctx.lineWidth = 10 * a + 2; ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.62, 0, 0, TAU); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(F.g, a); ctx.lineWidth = 5 * a + 1; ctx.stroke();
  ctx.strokeStyle = rgba(F.h, a); ctx.lineWidth = 2; ctx.stroke();
  glow(ctx, x, y, r * 1.2 * (1 - k * 0.4), F.c, 0.8 * a); glow(ctx, x, y, r * 0.5, F.h, a * a);
  ctx.restore();
  for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + 0.3, d = R * 0.85; drawFan(ctx, x + Math.cos(q) * d, y + Math.sin(q) * d * 0.62, q + Math.PI / 2 + T * 6, 13 * (1 - k * 0.5), F, a, 0.8); }
}
/** The stun mark over a stunned foe's head while it stays stunned: a solid halo ring, 2 tiny fans + 3 gold stars circling. */
function stunMark(world, t, F) {
  if (t._xcSeal && !t._xcSeal.dead) t._xcSeal.t = t._xcSeal.life;
  t._xcSeal = spawnEffect(world, { x: t.x, y: t.y, life: 30, topLayer: true, update(se) { if (!live(t) || !(t.status && t.status.stun > 0)) se.t = Math.max(se.t, se.life - 0.2); else { se.x = t.x; se.y = t.y; } }, top(se, ctx, w) {
    const k = Math.min(1, se.t * 6) * Math.min(1, (se.life - se.t) * 5), h = (t.height || 80) * (t.scaleK || 1), T = (w && w.time) || se.t;
    const X = t.x, Y = t.y - h - 14, R = Math.max(26, (t.r || 24) * 0.9);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(F.solid, 0.9 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(X, Y, R, R * 0.36, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(F.c, k); ctx.lineWidth = 4; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y, R * 1.6, F.g, 0.4 * k); ctx.strokeStyle = rgba(F.h, 0.85 * k); ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    for (let i = 0; i < 5; i++) {
      const q = T * 4 + i * TAU / 5, x = X + Math.cos(q) * R, y = Y + Math.sin(q) * R * 0.36;
      if (i < 2) { drawFan(ctx, x, y, T * 9 + i, 11, F, k, 0.7); continue; }
      ctx.save(); ctx.globalCompositeOperation = 'source-over';
      const st5 = (r0, r1) => { ctx.beginPath(); for (let j = 0; j < 10; j++) { const b2 = T * 3 + j * Math.PI / 5, r = j % 2 ? r0 : r1; ctx.lineTo(x + Math.cos(b2) * r, y + Math.sin(b2) * r); } ctx.closePath(); };
      ctx.fillStyle = rgba(F.solid, 0.9 * k); st5(5, 11); ctx.fill(); ctx.fillStyle = rgba('#ffd23a', k); st5(3, 8); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 18, '#ffe07a', k); glow(ctx, x, y, 6, WHITE, k); ctx.restore();
    }
  } });
  return t._xcSeal;
}
/** Stun t for `sec` s (the shared stun, ccResist shortens it). -> the seconds it got. */
function stun(world, p, t, sec, F) {
  if (!live(t) || !t.status) return 0;
  applyStatus(t, { stun: sec, source: p });
  const got = t.status.stun || 0;
  if (t.effects && t.effects.stun) t.effects.stun.t = Math.max(got, 0.01);
  if (typeof t.interrupt === 'function' && t.kind !== 'player' && got > 0) t.interrupt(world);
  if (got > 0) { stunMark(world, t, F); floatLabel(world, t, 'STUN', F.h); }
  return got;
}

// ================================================================================================== basic: Sun Fan Petal
class FanShot extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const F = this.fanLook, x = this.x, y = this.y - this.z, tr = [];
    this._trail((tx, ty) => tr.push([tx, ty]));
    tr.reverse(); tr.push([x, y]);
    fanTrail(ctx, tr, F, 0.8, 0.6);
    drawFan(ctx, x, y, (this.age || 0) * 16 + this.seed, 15 * this.size, F, 1);
  }
}
function basic(world, p, aim) {
  const b = S(p).basic, F = lookOf((S(p).skill || {}).style), m = handPos(p, aim.angle);
  const pr = new FanShot({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'orb', speed: b.speed, dmg: b.dmg,
    color: F.c, core: F.h, glow: 90, kind: 'fire', life: b.range / b.speed, radius: 14, size: 1,
    onHit(w, t, q) { w.particles.burst('spark', q.x, q.y - q.z, 8, { colors: [WHITE, F.g, F.motif], speed: 1 }); } });
  pr.fanLook = F; world.add(pr);
  muzzleFx(world, m.x, m.y - m.z, aim.angle, F.g, 0.5);
  sfx(world, 'whoosh', p.x, { vol: 0.22, pitch: 1.6 + Math.random() * 0.2 });
}

// ================================================================================================== skill: Fan Burst
function skill(world, p, aim) {
  const b = S(p).skill, F = lookOf(b.style);
  const ang0 = aim && aim.angle != null ? aim.angle : ((p.facing || 1) > 0 ? 0 : Math.PI);
  p.facing = Math.cos(ang0) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.22);
  floatLabel(world, p, 'FAN BURST', F.h); shout(p, 'fanburst', 0.8, 1.4);
  sfx(world, 'whoosh', p.x, { pitch: 0.9, vol: 0.5 }); sfx(world, 'magic', p.x, { pitch: 1.4, vol: 0.35 });
  const m = handPos(p, ang0), z0 = m.z;
  world.fx.ring(m.x, m.y, 8, 90, F.solid, 0.3, 6); world.fx.ring(m.x, m.y, 8, 80, F.g, 0.3, 4);
  const run = { fans: [], explosions: 0, hitFoes: new Set(), stunned: new Set(), stunSecs: [] };
  const explode = (w, x, y) => {
    run.explosions++;
    const hit = hitCircle(w, p, x, y, b.r, b.dmg, { kind: 'fire', dmgType: 'magic', isSkill: true, aoe: true, crit: false, color: F.c, flash: 0.1 });   // stealth rule: the fan explosion is an AREA hit (lands on + reveals vanish-hidden heroes)
    for (const t of hit) {
      run.hitFoes.add(t);
      if (!run.stunned.has(t)) { run.stunned.add(t); run.stunSecs.push(stun(w, p, t, b.stun, F)); }   // stun ONCE per cast
    }
    explosionFx(w, x, y, b.r, { main: F.c, alt: F.g }, 0.5);
    w.particles.burst('spark', x, y - 40, 16, { colors: [WHITE, F.h, F.g, F.motif], speed: 1.8 });
    sfx(w, 'explosion', x, { pitch: 1.4 + Math.random() * 0.2, vol: 0.35 });
    spawnEffect(w, { x, y, life: 0.45, topLayer: true, top(e, ctx, w2) { fanBurst(ctx, x, y - 34, b.r, F, e.t / 0.45, (w2 && w2.time) || e.t); },
      lights(e, Lt) { Lt.add(x, y - 30, b.r * 2.2, { color: F.g, intensity: 0.9 * (1 - e.t / 0.45), glow: 0.5 }); } });
  };
  for (let k = 0; k < b.count; k++) {
    const a = ang0 + (k - (b.count - 1) / 2) * b.spread, dx = Math.cos(a), dy = Math.sin(a) * SQ;   // ground plane: depth squashed
    const fan = { x: m.x, y: m.y, z: z0, dx, dy, dist: 0, done: false, hit: null, seed: k * 1.3, trail: [] };
    run.fans.push(fan);
    spawnEffect(world, { x: fan.x, y: fan.y, life: b.range / b.speed + 0.6, topLayer: true, update(e, w, dt) {
      if (fan.done) return;
      const st = b.speed * dt; fan.x += fan.dx * st; fan.y += fan.dy * st; fan.dist += st; e.x = fan.x; e.y = fan.y;
      fan.z = z0 * (1 - Math.min(1, fan.dist / 260) * 0.45);   // the fans glide down toward chest height
      fan.trail.push([fan.x, fan.y - fan.z]); if (fan.trail.length > 7) fan.trail.shift();
      for (const f of foesOf(w, p)) {
        const ex = (f.x - fan.x) / b.hitR, ey = (f.y - fan.y) / (b.hitR * SQ);
        if (ex * ex + ey * ey > 1) continue;
        fan.hit = f; fan.done = true; fan.endT = e.t; explode(w, f.x, f.y); return;
      }
      if (fan.dist >= b.range) { fan.done = true; fan.endT = e.t; w.particles.burst('spark', fan.x, fan.y - fan.z, 6, { colors: [WHITE, F.g], speed: 0.8 }); }
    }, top(e, ctx, w) {
      const T = (w && w.time) || e.t, fade = fan.done ? Math.max(0, 1 - (e.t - fan.endT) / (fan.hit ? 0.08 : 0.3)) : Math.min(1, e.t / 0.06);
      if (fade <= 0) return;
      fanTrail(ctx, fan.trail, F, fade);
      drawFan(ctx, fan.x, fan.y - fan.z, T * 15 + fan.seed, 28 * b.size, F, fade);
    }, lights(e, Lt) { if (!fan.done) Lt.add(fan.x, fan.y - fan.z, 120, { color: F.g, intensity: 0.6, glow: 0.4 }); } });
  }
  return run;
}

// ================================================================================================== ult: Thousand Fan Storm
/** Formation spot of fan i (of N) for design kind at time t (s since cast): {x, y, rot, s (size mul), spin}. cx / cy = her chest. */
/** Phoenix wing point (relative to her chest) at k (0 shoulder .. 1 tip) on row 0 (leading edge) or row 1 (hanging feathers). */
function wingPt(side, k, row, t, eo) {
  const flap = Math.sin(t * 6) * 0.13 * (0.3 + k), sp = 0.3 + 0.7 * eo;
  let x = (15 + 215 * k) * sp, y = (-30 - 330 * k + 270 * k * k) * sp, rot = 0.35 + 0.9 * k;   // right wing; rot = the fan's 'up' tilted outward
  if (row) { const d = (45 + 55 * k) * sp; y += d; x += 18 * k * sp; rot = Math.PI * 0.62 + 0.3 * k; }   // feathers hang down-out
  const c = Math.cos(flap), sn = Math.sin(flap), rx = x * c + y * sn, ry = -x * sn + y * c;   // flap = turn the wing up round the shoulder
  return { x: side * rx, y: ry, rot: side * (rot - flap) };
}
function formSpot(kind, i, N, t, cx, cy, h, form) {
  const g = Math.min(1, t / Math.max(0.05, form)), eo = 1 - Math.pow(1 - g, 3);
  if (kind === 'wings') {   // two phoenix wings: row 0 = fans along the leading edge, row 1 = longer flight 'feathers' hanging below it
    const side = i % 2 ? 1 : -1, M = Math.ceil(N / 2), j = Math.floor(i / 2), row = j % 2, k = (Math.floor(j / 2) + 0.5) / Math.ceil(M / 2);
    const w = wingPt(side, k, row, t, eo);
    return { x: cx + w.x, y: cy + w.y, rot: w.rot, s: row ? 1.2 : 1.05, spin: 0 };
  }
  if (kind === 'peony') {
    const ring = i < 8 ? 0 : i < 20 ? 1 : 2, idx = ring === 0 ? i : ring === 1 ? i - 8 : i - 20, cnt = ring === 0 ? 8 : ring === 1 ? 12 : Math.max(1, N - 20);
    const dir = ring === 1 ? -1 : 1, q = idx * TAU / cnt + ring * 0.26 + dir * t * (0.9 - ring * 0.2), r = [36, 80, 128][ring] * eo;
    return { x: cx + Math.cos(q) * r, y: cy - h * 1.05 + Math.sin(q) * r * 0.82, rot: q + Math.PI / 2, s: [0.85, 1.05, 1.25][ring], spin: 0 };
  }
  // storm: a golden-angle spiral whirling round her
  const q = i * 2.39996 + t * 3.4, r = (55 + 165 * Math.sqrt((i + 0.5) / N)) * (0.3 + 0.7 * eo);
  return { x: cx + Math.cos(q) * r, y: cy + Math.sin(q) * r * 0.55, rot: q + Math.PI / 2, s: 1, spin: 9 };
}
function ult(world, p, aim) {
  const b = S(p).ult, D = XC_ULT[b.style] || XC_ULT.a, h = (p.height || 108) * (p.scaleK || 1), N = b.count;
  const run = { fans: [], hits: 0, launched: 0, strays: 0, perFoe: new Map(), design: D.kind, done: false };
  p.casting = Math.max(p.casting || 0, b.form * 0.9); p.poseF = 2; p.poseT = b.form;
  floatLabel(world, p, 'THOUSAND FAN STORM', D.h); shout(p, 'fanstorm', 1, 2.2, true);
  world.fx.flashScreen && world.fx.flashScreen(D.g, 0.16, 0.3);
  sfx(world, 'magic', p.x, { pitch: 0.7, vol: 0.55 }); sfx(world, 'whoosh', p.x, { pitch: 0.6, vol: 0.5 });
  const assigned = new Map();
  for (let i = 0; i < N; i++) run.fans.push({ i, st: 'form', x: p.x, y: p.y - h * 0.5, rot: 0, s: 1, appear: (i / N) * b.form * 0.75, launchAt: b.form + i * b.dur / N, seed: Math.random() * TAU, trail: [] });
  const pick = (w) => {
    let best = null, bc = Infinity, bd = Infinity;
    for (const f of foesOf(w, p)) {
      const d = Math.hypot(f.x - p.x, f.y - p.y); if (d > b.r) continue;
      const c = assigned.get(f) || 0; if (c >= b.perFoe) continue;
      if (c < bc || (c === bc && d < bd)) { best = f; bc = c; bd = d; }
    }
    return best;
  };
  const o = { t: 0, end: false };
  const life = b.form + b.dur + 1.6;
  spawnEffect(world, { x: p.x, y: p.y, life, topLayer: true, update(e, w, dt) {
    o.t += dt; e.x = p.x; e.y = p.y;
    const dead = gone(p), cx = p.x, cy = p.y - h * 0.55;
    if (o.t < b.form && Math.random() < 0.5) w.particles.emit('spark', p.x + (Math.random() - 0.5) * 120, p.y - Math.random() * h * 1.4, { n: 1, colors: [WHITE, D.g, D.aura], speed: 0.4 });
    let alive = 0;
    for (const fn of run.fans) {
      if (fn.st === 'form') {
        if (dead) { fn.st = 'gone'; continue; }
        const sp = formSpot(D.kind, fn.i, N, o.t, cx, cy, h, b.form); fn.x = sp.x; fn.y = sp.y; fn.rot = sp.rot + sp.spin * o.t; fn.s = sp.s;
        if (o.t >= fn.launchAt) {
          const t = pick(w); run.launched++;
          fn.x0 = fn.x; fn.y0 = fn.y; fn.t0 = o.t;
          if (t) {
            assigned.set(t, (assigned.get(t) || 0) + 1);
            fn.st = 'fly'; fn.tgt = t;
            const d = Math.hypot(t.x - fn.x, hy(t) - fn.y);
            fn.dur = Math.max(0.16, d / b.speed);
            // the curve of the flight = the design: storm whirls sideways, wings swoop high, peony scatters outward from the flower
            const sgn = fn.i % 2 ? 1 : -1;
            fn.bend = D.kind === 'storm' ? [sgn * 0.45, 0] : D.kind === 'wings' ? [0, -0.55] : [(fn.x - cx) / 140, (fn.y - (cy - h * 1.05)) / 140];
          } else {   // nobody (left) in reach: the fan scatters outward and fades, no damage
            fn.st = 'stray'; run.strays++; const q = Math.atan2(fn.y - cy, fn.x - cx) || fn.seed; fn.vx = Math.cos(q) * b.speed * 0.6; fn.vy = Math.sin(q) * b.speed * 0.45; fn.dur = 0.45;
          }
          if (fn.i % 4 === 0) sfx(w, 'whoosh', p.x, { pitch: 1.3 + Math.random() * 0.4, vol: 0.18 });
        }
      } else if (fn.st === 'fly') {
        const t = fn.tgt;
        if (!live(t)) {   // its foe fell mid-flight: re-aim at another one in reach, else scatter
          const nt = pick(w);
          if (nt) { assigned.set(nt, (assigned.get(nt) || 0) + 1); fn.tgt = nt; fn.x0 = fn.x; fn.y0 = fn.y; fn.t0 = o.t; fn.dur = Math.max(0.12, Math.hypot(nt.x - fn.x, hy(nt) - fn.y) / b.speed); }
          else { fn.st = 'stray'; run.strays++; fn.t0 = o.t; fn.vx = (fn.x - (fn.px || fn.x)) / Math.max(dt, 1e-3) * 0.5 || 200; fn.vy = 0; fn.dur = 0.35; }
          continue;
        }
        const u = Math.min(1, (o.t - fn.t0) / fn.dur), tx = t.x, ty = hy(t), mx = (fn.x0 + tx) / 2, my = (fn.y0 + ty) / 2, L = Math.hypot(tx - fn.x0, ty - fn.y0);
        const nx = -(ty - fn.y0) / (L || 1), ny = (tx - fn.x0) / (L || 1);
        const qx = D.kind === 'peony' ? fn.x0 + fn.bend[0] * L * 0.5 : mx + nx * fn.bend[0] * L, qy = D.kind === 'peony' ? fn.y0 + fn.bend[1] * L * 0.5 : my + ny * fn.bend[0] * L + fn.bend[1] * L;
        const v = 1 - u; fn.px = fn.x; fn.x = v * v * fn.x0 + 2 * v * u * qx + u * u * tx; fn.y = v * v * fn.y0 + 2 * v * u * qy + u * u * ty; fn.rot += dt * 16; fn.s = 1;
        fn.trail.push([fn.x, fn.y]); if (fn.trail.length > 6) fn.trail.shift();
        if (u >= 1) {
          const got = dealDamage(w, t, b.dmg, { source: p, kind: 'fire', dmgType: 'magic', isUlt: true, crit: false, color: D.c, flash: 0.05 }) || 0;
          run.hits++; run.perFoe.set(t, (run.perFoe.get(t) || 0) + 1); run.dmg = (run.dmg || 0) + got;
          fn.st = 'pop'; fn.t0 = o.t;
          w.particles.burst('spark', fn.x, fn.y, 7, { colors: [WHITE, D.h, D.g, D.motif], speed: 1.3 });
          if (run.hits % 3 === 1) sfx(w, 'hit', t.x, { pitch: 1.5 + Math.random() * 0.3, vol: 0.2 });
        }
      } else if (fn.st === 'stray') {
        fn.x += fn.vx * dt; fn.y += fn.vy * dt; fn.rot += dt * 14;
        if (o.t - fn.t0 > fn.dur) fn.st = 'gone';
      } else if (fn.st === 'pop') { if (o.t - fn.t0 > 0.3) fn.st = 'gone'; }
      if (fn.st !== 'gone') alive++;
    }
    if (o.t > b.form && !alive && !run.done) { run.done = true; o.end = true; o.endT = o.t; e.life = Math.min(e.life, e.t + 0.5); }
    if (dead && !o.end) { o.end = true; o.endT = o.t; }
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t, fadeOut = o.end ? Math.max(0, 1 - (o.t - o.endT) / 0.45) : 1, ch = Math.min(1, o.t / Math.max(0.05, b.form));
    const cx = p.x, cy = p.y - h * 0.55, act = o.t < b.form + b.dur ? 1 : Math.max(0, 1 - (o.t - b.form - b.dur) / 0.8);
    const A = fadeOut * act;
    ctx.save(); ctx.lineCap = 'round';
    // ---- ground ring under her: solid + glowing turning arcs (all designs)
    const R = 80 + 30 * ch;
    if (A > 0.01) {
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(D.solid, 0.25 * A); ctx.beginPath(); ctx.ellipse(p.x, p.y, R, R * SQ, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(D.solid, 0.6 * A); ctx.lineWidth = 9; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(D.aura, A); ctx.lineWidth = 3.5;
      for (let i = 0; i < 4; i++) { const a0 = T * 2.2 + i * TAU / 4; ctx.beginPath(); ctx.ellipse(p.x, p.y, R, R * SQ, 0, a0, a0 + 1.1); ctx.stroke(); }
    }
    // ---- the design backdrop
    if (A > 0.01 && D.kind === 'storm') {   // a great red sun disc behind her with turning rays
      const SR = 70 + 50 * ch;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(D.motif, 0.1 * A); ctx.beginPath(); ctx.arc(cx, cy, SR, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(D.solid, 0.7 * A); ctx.lineWidth = 14; ctx.stroke(); ctx.strokeStyle = rgba(D.motif, 0.95 * A); ctx.lineWidth = 8; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy, SR * 2.2, D.aura, 0.3 * A); ctx.strokeStyle = rgba(D.edge, 0.9 * A); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, SR, 0, TAU); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const q = T * 0.8 + i * TAU / 12, r0 = SR * 1.1, r1 = SR * (1.6 + 0.2 * Math.sin(T * 5 + i));
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(D.solid, 0.75 * A); ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(cx + Math.cos(q) * r0, cy + Math.sin(q) * r0); ctx.lineTo(cx + Math.cos(q) * r1, cy + Math.sin(q) * r1); ctx.stroke();
        ctx.strokeStyle = rgba(i % 2 ? D.c : D.motif, 0.95 * A); ctx.lineWidth = 6; ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(i % 2 ? D.g : D.edge, 0.9 * A); ctx.lineWidth = 2.5; ctx.stroke();
      }
    } else if (A > 0.01 && D.kind === 'wings') {   // flame glow along both wings + a phoenix crest flame over her head
      for (const side of [-1, 1]) {   // the wing membrane: leading edge out to the tip, back along the feather tips (solid + glow)
        const pts = [];
        for (let k = 0; k <= 8; k++) pts.push(wingPt(side, k / 8, 0, T, ch));
        for (let k = 8; k >= 0; k--) { const q = wingPt(side, k / 8, 1, T, ch); pts.push({ x: q.x + side * 10 * k / 8, y: q.y + 26 }); }
        const poly = () => { ctx.beginPath(); pts.forEach((q, n) => (n ? ctx.lineTo(cx + q.x, cy + q.y) : ctx.moveTo(cx + q.x, cy + q.y))); ctx.closePath(); };
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(D.solid, 0.45 * A); poly(); ctx.fill();
        ctx.fillStyle = rgba(D.c, 0.35 * A); poly(); ctx.fill();
        ctx.strokeStyle = rgba(D.solid, 0.7 * A); ctx.lineWidth = 7; ctx.lineJoin = 'round'; poly(); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(D.g, 0.9 * A); ctx.lineWidth = 3; poly(); ctx.stroke();
        for (let k = 1; k <= 8; k += 1) { const q = wingPt(side, k / 8, 0, T, ch); glow(ctx, cx + q.x, cy + q.y, 30, k % 2 ? D.g : D.c, 0.45 * A); }
      }
      const hx = cx, hyy = cy - h * 0.75;
      for (let k = 0; k < 5; k++) { const q = -Math.PI / 2 + (k - 2) * 0.32 + Math.sin(T * 8 + k) * 0.05, ln = 34 + (2 - Math.abs(k - 2)) * 14;
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(D.solid, 0.6 * A); ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(hx, hyy); ctx.lineTo(hx + Math.cos(q) * ln, hyy + Math.sin(q) * ln); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(k % 2 ? D.g : D.edge, A); ctx.lineWidth = 4; ctx.stroke(); glow(ctx, hx + Math.cos(q) * ln, hyy + Math.sin(q) * ln, 14, D.c, 0.8 * A); }
    } else if (A > 0.01 && D.kind === 'peony') {   // the flower's glowing heart: soft petal glow + golden stamen dots
      const fx = cx, fy = cy - h * 1.05, PR = 150 * ch;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(D.solid, 0.3 * A); ctx.beginPath(); ctx.ellipse(fx, fy, PR, PR * 0.82, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, fx, fy, PR * 1.5, D.aura, 0.4 * A); glow(ctx, fx, fy, 40, D.edge, 0.8 * A);
      for (let i = 0; i < 10; i++) { const q = -T * 1.5 + i * TAU / 10, r = 16 + 4 * Math.sin(T * 6 + i);
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(D.solid, 0.7 * A); ctx.beginPath(); ctx.arc(fx + Math.cos(q) * r, fy + Math.sin(q) * r * 0.82, 5, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, fx + Math.cos(q) * r, fy + Math.sin(q) * r * 0.82, 9, '#ffe070', A); }
    }
    ctx.restore();
    // ---- the fans (formation, flying with trails, popping)
    for (const fn of run.fans) {
      if (fn.st === 'gone' || o.t < fn.appear) continue;
      const grow = Math.min(1, (o.t - fn.appear) / 0.2);
      if (fn.st === 'form') drawFan(ctx, fn.x, fn.y, fn.rot, 20 * fn.s * (0.4 + 0.6 * grow), D, grow * fadeOut);
      else if (fn.st === 'fly') { fanTrail(ctx, fn.trail, D, fadeOut, 0.8); drawFan(ctx, fn.x, fn.y, fn.rot, 19, D, fadeOut); }
      else if (fn.st === 'stray') { const k = Math.max(0, 1 - (o.t - fn.t0) / fn.dur); drawFan(ctx, fn.x, fn.y, fn.rot, 17, D, k * fadeOut); }
      else if (fn.st === 'pop') {
        const k = Math.min(1, (o.t - fn.t0) / 0.3);
        ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(D.solid, 0.6 * (1 - k)); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(fn.x, fn.y, 8 + 30 * k, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(D.g, 1 - k); ctx.lineWidth = 3; ctx.stroke(); glow(ctx, fn.x, fn.y, 40 * (1 - k * 0.5), D.c, 0.8 * (1 - k)); glow(ctx, fn.x, fn.y, 14, D.h, 1 - k);
        if (D.kind === 'peony') for (let i = 0; i < 5; i++) { const q = fn.seed + i * TAU / 5, d = 10 + 34 * k; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(D.motif, 0.9 * (1 - k)); ctx.beginPath(); ctx.ellipse(fn.x + Math.cos(q) * d, fn.y + Math.sin(q) * d + 20 * k * k, 6, 3, q + k * 4, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
    }
  }, lights(e, Lt) {
    if (o.end) return;
    Lt.add(p.x, p.y - h * 0.6, 260, { color: D.aura, intensity: 0.7, glow: 0.45 });
  } });
  return run;
}

export const ABILITIES_XINGCAI = {
  xingcai_basic: { cast: basic },
  xingcai_skill: { cast: skill },
  xingcai_ult: { cast: ult },
};
