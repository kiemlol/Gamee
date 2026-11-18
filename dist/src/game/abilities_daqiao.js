// DA QIAO ไต้เกี้ยว (C046, class mage = AD, open folding fan; MyTeam Warlords 2026-10-31). Art = design c046_daqiao #1 (upright redraw;
// + costumes #2 / #6, assets/src/c046_daqiao/install_dq_hero.py / install_dq_skins.py). User kit: "สกิล ปล่อยเสาไฟลงพื้น เสาไฟหมุนวนติดไฟ
// อยู่ 8 วิ ใครโดนติดไฟไหม้ +3 เลเวลต่อครั้ง / อัลติ ร่าย 3 วิ เรียกอุกกาบาตหลายลูกตกใส่พื้นที่เป้าหมายขนาดใหญ่ ใครโดนติดไฟไหม้ และ stun 2 วิ
// ออกแบบสวยๆเรืองแสง ทำสกิล 3 แบบ".
//   daqiao_basic  Ember Petal   a small glowing fire orb from the fan (HeroProjectile 'orb'), `dmg` magic
//   daqiao_skill  Fire Pillar   a SWIRLING, SPINNING column of fire bursts up from the ground at the foe nearest the aim (<= reach; no foe:
//                               the aim point) and burns there for `dur` (8) s: every `tick` (1) s EVERY foe inside `r` takes `dmg` magic and
//                               BURN +`burnLv` (3) levels (effects.js 'burn', the shared stacking status: +1 level per addEffect).
//                               The pillar stays where it was cast (foes can walk out of it).
//   daqiao_ult    Meteor Rain   CASTS `charge` (3) s in place - a big glowing TARGET CIRCLE (r `r`) shows on the ground where the meteors
//                               will land; like Huang Yueying's Elemental Barrage the cast can NOT be interrupted (stun / knockback do not
//                               cancel it), only going down during the cast loses it. Then `count` blazing meteors fall `gap` s apart
//                               (each `fall` s from the sky): first one aimed at every foe inside the circle, the rest scattered in it.
//                               EVERY impact is its own hit (user 2026-10-31): each foe within `blastR` takes `dmg` magic + BURN +`burnLv`
//                               levels (a foe under 3 meteors takes 3 hits), and has a `stunChance` (30%) roll to be STUNNED `stun` (2) s
//                               (combat.js applyStatus: boss ccResist shortens it; a new stun refreshes, never stacks past `stun`).
//   Trait Blossom Flame         her basic / skill / ult hits deal +`burnBonus` (10%) to BURNING foes (KIT_HOOKS.outgoing.daqiao; never the
//                               burn ticks themselves)
// Skill looks (stats.skill.style, colour themes DQ_LOOK): a Phoenix Flame (orange-gold, default)  b Sakura Flame (pink-crimson)  c Azure Flame
// Ult DESIGNS (stats.ult.style, chosen on their own - DQ_ULT; user 2026-10-31: the 3 ult looks are different designs, not colours):
//   a Comet Rain      flaming comets: tapered fire tails, a flame head round a small rock, fire blasts + scorch marks
//   b Phoenix Plume   phoenix-fire meteors: a fan of feather-flame plumes + swept flame wings, pink petal embers, a blossom burst and a
//                     five-petal fire mark on the ground; petal glyphs turn in the target circle
//   c Molten Boulder  giant tumbling molten rocks with glowing lava cracks and a smoke tail; each lands in a cracked lava crater with a
//                     ground shockwave and flying debris; lava cracks spread through the target circle during the cast
// Same mechanics in all three (cast, count, numbers, burn + stun).
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { KIT_HOOKS, dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const DQ_LOOK = {
  a: { name: 'Phoenix Flame', c: '#ff7a1a', c2: '#ffd860', hot: '#fff6c8', solid: '#9a2a00', d: '#3a0a00', cols: ['#ff5a1a', '#ffb030', '#ffe070', '#ff8a3a'] },
  b: { name: 'Sakura Flame', c: '#ff4a7a', c2: '#ffb0c8', hot: '#fff0f4', solid: '#8a0a3a', d: '#3a0018', cols: ['#ff3a6a', '#ff8ab0', '#ffc0d8', '#ff7a4a'] },
  c: { name: 'Azure Flame', c: '#3aa0ff', c2: '#a8e4ff', hot: '#f0fbff', solid: '#0a3a8a', d: '#04122e', cols: ['#3a8aff', '#7ad0ff', '#c8f0ff', '#8a7aff'] },
};
const METEOR_K = 3;   // user 2026-10-31: the meteors several times bigger (hero-sized heads, huge tails) - visual only, blastR unchanged
export const DQ_ULT = {
  a: { name: 'Comet Rain', kind: 'comet', L: DQ_LOOK.a },
  b: { name: 'Phoenix Plume', kind: 'phoenix', L: { c: '#ff5a8a', c2: '#ffd27a', hot: '#fff4e0', solid: '#9a1a4a', d: '#3a0820', cols: ['#ff4a7a', '#ffb84a', '#ffc8dc', '#ff7a3a'] } },
  c: { name: 'Molten Boulder', kind: 'molten', L: { c: '#ff6a10', c2: '#ffb040', hot: '#ffe8a0', solid: '#7a1800', d: '#241410', rock: '#4a3630', rock2: '#7a5a4a', cols: ['#ff5a10', '#ff9a20', '#ffcc50', '#e03a00'] } },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const hy = (t) => t.y - (t.height || 80) * (t.scaleK || 1) * 0.5;
const lookOf = (style) => DQ_LOOK[style] || DQ_LOOK.a;
const inR = (t, X, Y, r) => Math.hypot(t.x - X, (t.y - Y) / SQ) <= r;   // ground ellipse (r wide, r * SQ deep)
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function areaFoesOf(world, p) { return targetsFor(world, p.team || 'player').filter(liveA); }

/** BURN +n levels (effects.js 'burn'): the first through applyStatus (vanish / immunity rules, the flame tint), the rest addEffect. -> level now. */
export function burnUp(t, src, n) {
  if (!live(t) || !t.status) return 0;
  applyStatus(t, { burn: true, source: src });
  for (let i = 1; i < n; i++) addEffect(t, 'burn', src);
  return effectLvl(t, 'burn');
}

// trait Blossom Flame: +burnBonus on her own hits against BURNING foes (the burn DoT ticks untouched)
KIT_HOOKS.outgoing.daqiao = (world, src, target, dmg, opts) => {
  const T = src && src.hero && src.hero.trait;
  if (!T || !T.burnBonus || opts.isDot || opts.effectTick || !(effectLvl(target, 'burn') > 0)) return dmg;
  return dmg * (1 + T.burnBonus);
};

/** A clamped ground point toward the aim (<= reach). */
function aimPoint(world, p, aim, reach) {
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 300, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  if (dl > reach) { dx *= reach / dl; dy *= reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  return [X, Y];
}

/** A flaming ground circle: solid dark disc + solid rim under the glow, flame tongues turning round the rim, embers inside. */
function fireRing(ctx, X, Y, R, L, k, T, spin = 1) {
  if (k <= 0.01) return;
  ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.d, 0.42 * k); ctx.beginPath(); ctx.arc(0, 0, R * 1.08, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(L.solid, 0.9 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, rgba(L.c2, 0.35 * k)); g.addColorStop(0.45, rgba(L.c, 0.28 * k)); g.addColorStop(1, rgba(L.c, 0.05 * k));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  for (let i = 0; i < 16; i++) {   // flame tongues licking up off the rim, turning
    const a = i * TAU / 16 + T * 1.6 * spin, f = 0.6 + 0.4 * Math.sin(T * 9 + i * 2.1), x = Math.cos(a) * R, y = Math.sin(a) * R;
    glow(ctx, x, y, 16 + 8 * f, L.cols[i % L.cols.length], 0.75 * k * f);
  }
  ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {   // embers inside the circle
    const a = i * 2.39996 + T * 0.3, q = Math.sqrt((i * 0.618) % 1), ex = X + Math.cos(a) * R * q * 0.9, ey = Y + Math.sin(a) * R * q * 0.9 * SQ, f = 0.5 + 0.5 * Math.sin(T * 6 + i * 1.7);
    glow(ctx, ex, ey, 6, L.c2, 0.8 * k * f); glow(ctx, ex, ey, 2.2, L.hot, k * f);
  }
  ctx.restore();
}

/** The spinning fire column standing on (X, Y): a dark outline + a SOLID saturated flame body (source-over, so it reads on snow), 4 twisting
 *  flame ribbons (solid colour, a hot line on the front half), a soft additive glow, embers spiralling up. H = height, R = base radius.
 *  The column sways: its centre line snakes with the height and the time (the swirl). */
function drawPillar(ctx, X, Y, H, R, L, k, T) {
  if (k <= 0.01) return;
  const wd = (u) => R * (0.36 + 0.8 * u * u + 0.12 * u) * (1 + 0.07 * Math.sin(T * 11 + u * 13));
  const cx = (u) => X + Math.sin(u * 4.5 - T * 3.2) * R * 0.22 * u;
  const N = 20, HH = H * k;
  const edge = (side, grow) => { const pts = []; for (let i = 0; i <= N; i++) { const u = i / N; pts.push([cx(u) + side * (wd(u) + grow) + Math.sin(T * 7 + u * 9) * 5, Y - u * HH]); } return pts; };
  const body = (grow) => {   // the column outline with a row of flickering flame tips across the top
    const Lp = edge(-1, grow), Rp = edge(1, grow), l = Lp[N], r = Rp[N];
    ctx.beginPath(); ctx.moveTo(Lp[0][0], Lp[0][1]); for (const q of Lp) ctx.lineTo(q[0], q[1]);
    for (let i = 1; i < 8; i++) { const u = i / 8, f = 0.55 + 0.45 * Math.sin(T * 12 + i * 2.3); ctx.lineTo(l[0] + (r[0] - l[0]) * u, l[1] - (i % 2 ? (26 + grow) * f * k : -6)); }
    for (let i = Rp.length - 1; i >= 0; i--) ctx.lineTo(Rp[i][0], Rp[i][1]); ctx.closePath();
  };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - HH * 0.5, R * 2.6, L.c, 0.45 * k);   // a soft aura round the column
  ctx.globalCompositeOperation = 'source-over';
  const gd = ctx.createLinearGradient(X, Y, X, Y - HH); gd.addColorStop(0, rgba(L.d, 0.55 * k)); gd.addColorStop(1, rgba(L.d, 0.15 * k));
  ctx.fillStyle = gd; body(5); ctx.fill();   // dark outline (fading out toward the top)
  const g = ctx.createLinearGradient(X, Y, X, Y - HH);
  g.addColorStop(0, rgba(L.cols[1], 0.82 * k)); g.addColorStop(0.35, rgba(L.c, 0.72 * k)); g.addColorStop(0.75, rgba(L.cols[0], 0.6 * k)); g.addColorStop(1, rgba(L.solid, 0.3 * k));
  ctx.fillStyle = g; body(0); ctx.fill();   // the solid flame body (reads on snow)
  ctx.globalCompositeOperation = 'lighter';
  const g2 = ctx.createLinearGradient(X, Y, X, Y - HH);
  g2.addColorStop(0, rgba(L.hot, 0.55 * k)); g2.addColorStop(0.5, rgba(L.c2, 0.35 * k)); g2.addColorStop(1, rgba(L.c, 0.15 * k));
  ctx.fillStyle = g2; body(-6); ctx.fill();   // the glowing inner flame
  // the twisting flame ribbons: back half in the dark solid colour, front half in bright flame colours with a hot line
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 4; i++) {
    const col = L.cols[i % L.cols.length];
    for (let s2 = 0; s2 < N; s2++) {
      const u0 = s2 / N, u1 = (s2 + 1) / N, p0 = u0 * 8 - T * 10 + i * TAU / 4, p1 = u1 * 8 - T * 10 + i * TAU / 4;
      const front = Math.sin((p0 + p1) / 2) > 0; if (front !== (pass === 1)) continue;
      const a = k * (1 - u0 * 0.45);
      const x0 = cx(u0) + Math.cos(p0) * wd(u0), y0 = Y - u0 * HH + Math.sin(p0) * wd(u0) * 0.22, x1 = cx(u1) + Math.cos(p1) * wd(u1), y1 = Y - u1 * HH + Math.sin(p1) * wd(u1) * 0.22;
      ctx.globalCompositeOperation = 'source-over';
      if (!front) { ctx.strokeStyle = rgba(L.solid, 0.45 * a); ctx.lineWidth = 6 * (1 - u0 * 0.4); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); continue; }
      ctx.strokeStyle = rgba(L.solid, 0.75 * a); ctx.lineWidth = 10 * (1 - u0 * 0.4); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = rgba(col, a); ctx.lineWidth = 6 * (1 - u0 * 0.4); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.hot, 0.85 * a); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let j = 0; j <= 5; j++) { const u = j / 5; glow(ctx, cx(u), Y - u * HH, wd(u) * 0.8, L.c2, 0.28 * k * (1 - u * 0.6)); }   // the burning core
  glow(ctx, X, Y - 8, R * 0.8, L.c2, 0.5 * k);   // the root
  // flame tongues flicking off the rim at the top
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7 + T * 4, tx = cx(1) + Math.cos(a) * wd(1), ty = Y - HH + Math.sin(a) * wd(1) * 0.22, f = 0.5 + 0.5 * Math.sin(T * 13 + i * 2);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.c, 0.8 * k * f); ctx.beginPath(); ctx.ellipse(tx, ty - 10 * f, 6, 14 * f + 4, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, tx, ty - 10 * f, 14, L.c2, 0.6 * k * f);
  }
  for (let i = 0; i < 18; i++) {   // embers spiralling up round the column
    const u = (i / 18 + T * 0.55) % 1, a = i * 2.4 + T * 7 + u * 9, r = wd(u) * (1.2 + 0.25 * Math.sin(i)), x = cx(u) + Math.cos(a) * r, y = Y - u * HH * 1.12 + Math.sin(a) * r * 0.22;
    const f = Math.sin(u * Math.PI);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.85 * k * f); ctx.beginPath(); ctx.arc(x, y, 4.2, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(L.cols[i % 4], k * f); ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 10, L.cols[i % 4], 0.8 * k * f);
  }
  ctx.restore();
}

function blastFx(world, X, Y, L, size = 1) {
  world.fx.ring(X, Y, 10, 120 * size, L.solid, 0.4, 9); world.fx.ring(X, Y, 10, 110 * size, L.c2, 0.4, 6);
  world.particles.burst('spark', X, Y - 20, Math.round(22 * size), { colors: [L.hot, L.c2, ...L.cols], speed: 3 * size });
  for (let i = 0; i < 4; i++) world.particles.emit('fire', X + (Math.random() - 0.5) * 60 * size, Y - Math.random() * 30, { n: 1, size: 1.1 });
  spawnEffect(world, { x: X, y: Y, life: 0.45, topLayer: true, top(e, ctx) {
    const u = e.t / 0.45, k = 1 - u;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.7 * k); ctx.beginPath(); ctx.ellipse(X, Y - 18, 56 * size * (0.6 + u), 40 * size * (0.6 + u), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(L.c, 0.8 * k); ctx.beginPath(); ctx.ellipse(X, Y - 20, 40 * size * (0.6 + u), 28 * size * (0.6 + u), 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.3, r = 70 * size * (0.3 + u); ctx.fillStyle = rgba(L.cols[i % 4], 0.85 * k); ctx.beginPath(); ctx.arc(X + Math.cos(a) * r, Y - 20 + Math.sin(a) * r * 0.6 - u * 30, 11 * size * k + 2, 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 18, 110 * size * (0.6 + u * 0.6), L.c, 0.7 * k); glow(ctx, X, Y - 18, 30 * size, L.c2, k);
    ctx.restore();
  } });
}

// ================================================================================================== basic: Ember Petal
function basic(world, p, aim) {
  const b = S(p).basic, L = lookOf((S(p).skill || {}).style), m = handPos(p, aim.angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'orb', speed: b.speed, dmg: b.dmg,
    color: L.c, core: L.hot, streak: L.solid, glow: 90, kind: 'fire', life: b.range / b.speed, radius: 14, size: 0.8,
    onHit(w, t, q) { w.particles.burst('spark', q.x, q.y - q.z, 8, { colors: [L.hot, L.c2, L.c], speed: 1.4 }); } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.5);
  sfx(world, 'fire', p.x, { vol: 0.22, pitch: 1.6 + Math.random() * 0.2 });
}

// ================================================================================================== skill: Fire Pillar
function skill(world, p, aim) {
  const b = S(p).skill, L = lookOf(b.style);
  let tgt = null, best = Infinity;
  const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, ay = aim && aim.y != null ? aim.y : p.y;
  for (const f of foesOf(world, p)) { if (Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - ax, f.y - ay); if (d < best) { best = d; tgt = f; } }
  const [X, Y] = tgt ? [tgt.x, tgt.y] : aimPoint(world, p, aim, b.reach);
  p.facing = X >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'FIRE PILLAR', L.c2); shout(p, 'pillar', 0.8, 1.4);
  sfx(world, 'fire', X, { pitch: 0.7, vol: 0.6 }); sfx(world, 'whoosh', X, { pitch: 0.6, vol: 0.4 });
  blastFx(world, X, Y, L, 0.8);
  const run = { x: X, y: Y, ticks: 0, hits: 0, burns: new Map(), ended: false, tickAt: [] };
  p._dqPillar = run;
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.6, data: { next: b.first }, update(e, w) {
    const d = e.data;
    if (e.t >= b.dur) { if (!run.ended) { run.ended = true; w.particles.burst('spark', X, Y - 60, 18, { colors: [L.hot, L.c2, L.c], speed: 2 }); } return; }
    if (Math.random() < 0.5) w.particles.emit('fire', X + (Math.random() - 0.5) * b.r, Y - Math.random() * 40, { n: 1, size: 0.9 });
    while (e.t >= d.next && d.next < b.dur) {   // one burn tick: every foe inside the pillar
      d.next += b.tick; run.ticks++; run.tickAt.push(+e.t.toFixed(2));
      for (const t of areaFoesOf(w, p)) {   // AREA pillar tick
        if (!inR(t, X, Y, b.r)) continue;
        const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'fire', dmgType: 'magic', isSkill: true, crit: false, color: L.c2, flash: 0.08, knockback: 0, aoe: true });
        if (dd > 0) run.hits++;
        const lv = burnUp(t, p, b.burnLv); run.burns.set(t, (run.burns.get(t) || 0) + 1);
        floatLabel(w, t, `BURN Lv${lv}`, L.c2);
        w.particles.burst('spark', t.x, hy(t), 6, { colors: [L.hot, L.c2, L.c], speed: 1.6 });
      }
      sfx(w, 'fire', X, { pitch: 1 + Math.random() * 0.3, vol: 0.25 });
    }
  }, ground(e, ctx, w) {
    const k = Math.min(1, e.t * 5) * Math.min(1, (b.dur + 0.6 - e.t) / 0.6), T = (w && w.time) || e.t;
    fireRing(ctx, X, Y, b.r, L, k, T, 1.4);
  }, top(e, ctx, w) {
    const rise = Math.min(1, e.t / 0.25), k = rise * Math.min(1, Math.max(0, (b.dur + 0.6 - e.t) / 0.6)), T = (w && w.time) || e.t;
    drawPillar(ctx, X, Y, b.h, b.r * 0.9, L, k, T);
  }, lights(e, Lt) { if (e.t < b.dur + 0.3) Lt.add(X, Y - b.h * 0.5, 280, { color: L.c, intensity: 0.85, glow: 0.55 }); } });
  return run;
}

// ================================================================================================== ult: Meteor Rain
/** One meteor drawn at (x, y) falling along (dx, dy) (unit): a TAPERED comet tail (a dark solid band, a saturated flame band, a hot band,
 *  all source-over so it reads on snow, then an additive glow), flame licks trailing off it, a small dark rock in a big flame head. */
function drawMeteor(ctx, x, y, dx, dy, L, k, s, T) {
  const len = 320 * s, nx = -dy, ny = dx;
  const cone = (w, l, col, a, op) => {   // a tapered tail: w wide at the head, a point l behind it
    ctx.globalCompositeOperation = op; const g = ctx.createLinearGradient(x, y, x - dx * l, y - dy * l); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.55, rgba(col, a * 0.6)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + nx * w + dx * w * 0.3, y + ny * w + dy * w * 0.3); ctx.lineTo(x - dx * l + nx * Math.sin(T * 30) * 4, y - dy * l + ny * Math.sin(T * 30) * 4); ctx.lineTo(x - nx * w + dx * w * 0.3, y - ny * w + dy * w * 0.3); ctx.closePath(); ctx.fill();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x - dx * len * 0.25, y - dy * len * 0.25, 80 * s, L.c, 0.4 * k);
  cone(34 * s, len, L.d, 0.55 * k, 'source-over'); cone(28 * s, len * 0.92, L.solid, 0.85 * k, 'source-over'); cone(21 * s, len * 0.8, L.c, 0.95 * k, 'source-over');
  cone(12 * s, len * 0.6, L.c2, 0.95 * k, 'source-over'); cone(6 * s, len * 0.4, L.hot, 0.9 * k, 'lighter');
  for (let i = 1; i < 8; i++) {   // flame licks peeling off the tail
    const u = i / 9, w = Math.sin(T * 25 + i * 1.9) * 20 * s * (1 - u * 0.5), px = x - dx * len * u + nx * w, py = y - dy * len * u + ny * w;
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.cols[i % 4], 0.9 * k * (1 - u)); ctx.beginPath(); ctx.arc(px, py, (8 - i * 0.6) * s, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, px, py, 14 * s, L.c2, 0.5 * k * (1 - u));
  }
  for (let i = 0; i < 9; i++) {   // flame tongues licking back off the head
    const a = Math.atan2(-dy, -dx) + (i - 4) * 0.32, f = 0.7 + 0.3 * Math.sin(T * 20 + i * 2.2), l = (34 + (4 - Math.abs(i - 4)) * 9) * s * f;
    ctx.save(); ctx.translate(x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55); ctx.rotate(a); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(L.solid, 0.85 * k); ctx.beginPath(); ctx.ellipse(0, 0, l * 0.6, 10 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(L.cols[i % 4], 0.95 * k); ctx.beginPath(); ctx.ellipse(0, 0, l * 0.5, 6.5 * s, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.solid, 0.95 * k); ctx.beginPath(); ctx.arc(x, y, 30 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(L.c, k); ctx.beginPath(); ctx.arc(x, y, 25 * s, 0, TAU); ctx.fill();   // the flame head
  ctx.fillStyle = rgba(L.c2, k); ctx.beginPath(); ctx.arc(x + dx * 4 * s, y + dy * 4 * s, 17 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(L.d, 0.95 * k); ctx.beginPath(); ctx.arc(x + dx * 7 * s, y + dy * 7 * s, 10 * s, 0, TAU); ctx.fill();   // the rock
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 80 * s, L.c, 0.7 * k); glow(ctx, x - dx * 4 * s, y - dy * 4 * s, 14 * s, L.hot, 0.8 * k);
  ctx.restore();
}

/** A flower petal (solid outline layer under the colour, source-over) at (x, y), radius r, turned by rot. */
function petal(ctx, x, y, r, rot, col, solid, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(solid, 0.9 * a); ctx.beginPath(); ctx.ellipse(0, 0, r + 2, r * 0.55 + 2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(col, a); ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.55, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(WHITE, 0.5 * a); ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 0.12, r * 0.4, r * 0.18, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

/** ULT design b: a phoenix-fire meteor - 5 feather-flame plumes fanning out behind (solid, colour, a hot spine), 2 swept flame wings
 *  at the head, a glowing head with a petal crest, pink petal embers drifting off the tail. */
function drawPhoenix(ctx, x, y, dx, dy, L, k, s, T) {
  const len = 260 * s, bx = -dx, by = -dy, nx = -dy, ny = dx;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + bx * len * 0.3, y + by * len * 0.3, 90 * s, L.c, 0.4 * k);
  const feather = (ang, l, w, col, sway) => {   // a long curved feather of flame from the head, `ang` off the back direction
    const ca = Math.cos(ang), sa = Math.sin(ang), fx = bx * ca - by * sa, fy = bx * sa + by * ca, gx = -fy, gy = fx;
    const tx = x + fx * l + gx * sway, ty = y + fy * l + gy * sway, mx = x + fx * l * 0.45, my = y + fy * l * 0.45;
    const shape = (ww) => { ctx.beginPath(); ctx.moveTo(x + gx * ww * 0.3, y + gy * ww * 0.3); ctx.quadraticCurveTo(mx + gx * ww, my + gy * ww, tx, ty); ctx.quadraticCurveTo(mx - gx * ww, my - gy * ww, x - gx * ww * 0.3, y - gy * ww * 0.3); ctx.closePath(); };
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.85 * k); shape(w + 4 * s); ctx.fill();
    const g = ctx.createLinearGradient(x, y, tx, ty); g.addColorStop(0, rgba(L.c2, k)); g.addColorStop(0.5, rgba(col, 0.95 * k)); g.addColorStop(1, rgba(col, 0.2 * k));
    ctx.fillStyle = g; shape(w); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.hot, 0.8 * k); ctx.lineWidth = 2.2 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx, my, tx, ty); ctx.stroke();
  };
  for (let j = -2; j <= 2; j++) feather(j * 0.2, len * (1 - Math.abs(j) * 0.16), 15 * s * (1 - Math.abs(j) * 0.18), L.cols[(j + 4) % 4], Math.sin(T * 12 + j * 1.3) * 14 * s);
  for (const sd of [-1, 1]) feather(sd * 0.95, 85 * s, 13 * s, L.cols[1], Math.sin(T * 18 + sd) * 10 * s);   // the swept wings
  for (let i = 0; i < 8; i++) {   // petal embers drifting off behind
    const u = ((i / 8) + T * 1.4) % 1, w = Math.sin(T * 7 + i * 2) * 26 * s;
    petal(ctx, x + bx * len * (0.25 + u * 0.8) + nx * w, y + by * len * (0.25 + u * 0.8) + ny * w, 7 * s, T * 6 + i, L.cols[2], L.solid, k * (1 - u));
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.solid, k); ctx.beginPath(); ctx.arc(x, y, 22 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(L.c, k); ctx.beginPath(); ctx.arc(x, y, 18 * s, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(L.c2, k); ctx.beginPath(); ctx.arc(x + dx * 3 * s, y + dy * 3 * s, 11 * s, 0, TAU); ctx.fill();
  const back = Math.atan2(by, bx);
  for (let i = -1; i <= 1; i++) { const a = back + Math.PI + i * 0.6; petal(ctx, x + Math.cos(a) * 18 * s, y + Math.sin(a) * 18 * s, 8 * s, a, L.cols[1], L.solid, k); }   // the crest
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 70 * s, L.c, 0.75 * k); glow(ctx, x, y, 16 * s, L.hot, 0.9 * k);
  ctx.restore();
}

/** ULT design c: a giant tumbling MOLTEN BOULDER - a dark smoke tail with a fire core, an irregular rock (solid) turning as it falls with
 *  glowing lava cracks, a molten leading edge, smoke puffs and lava drops flung off behind. */
const ROCK = [1, 0.82, 0.95, 0.78, 1.04, 0.86, 0.97, 0.8, 0.92];
const CRACKS = [[0.2, 0.1, 0.9, 0.8], [1.9, 0.0, 0.8, 0.9], [3.7, 0.2, 0.9, 0.7], [5.0, 0.1, 0.7, 0.85]];
function drawBoulder(ctx, x, y, dx, dy, L, k, s, T) {
  const len = 280 * s, nx = -dy, ny = dx, R = 34 * s;
  const cone = (w, l, col, a, op) => {
    ctx.globalCompositeOperation = op; const g = ctx.createLinearGradient(x, y, x - dx * l, y - dy * l); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + nx * w, y + ny * w); ctx.lineTo(x - dx * l + nx * w * 0.35, y - dy * l + ny * w * 0.35); ctx.lineTo(x - dx * l - nx * w * 0.35, y - dy * l - ny * w * 0.35); ctx.lineTo(x - nx * w, y - ny * w); ctx.closePath(); ctx.fill();
  };
  ctx.save();
  cone(R * 1.25, len, L.d, 0.6 * k, 'source-over'); cone(R * 0.95, len * 0.75, L.solid, 0.75 * k, 'source-over'); cone(R * 0.6, len * 0.55, L.c, 0.85 * k, 'source-over'); cone(R * 0.3, len * 0.35, L.hot, 0.7 * k, 'lighter');
  for (let i = 0; i < 6; i++) {   // smoke puffs + lava drops off the tail
    const u = ((i / 6) + T * 2) % 1, w = Math.sin(i * 2.7 + T * 5) * R * 0.9, px = x - dx * len * (0.2 + u * 0.7) + nx * w, py = y - dy * len * (0.2 + u * 0.7) + ny * w;
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.45 * k * (1 - u)); ctx.beginPath(); ctx.arc(px, py, R * (0.35 + u * 0.4), 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(L.cols[i % 4], 0.9 * k * (1 - u)); ctx.beginPath(); ctx.arc(px - nx * w * 0.4, py - ny * w * 0.4, 4 * s, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + dx * R * 0.5, y + dy * R * 0.5, R * 2.6, L.c, 0.6 * k);   // the molten leading edge
  ctx.save(); ctx.translate(x, y); ctx.rotate(T * 3.5);
  const rock = (g) => { ctx.beginPath(); for (let i = 0; i < ROCK.length; i++) { const a = i * TAU / ROCK.length, r = R * ROCK[i] + g; if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); };
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.d, k); rock(4 * s); ctx.fill();
  ctx.fillStyle = rgba(L.rock, k); rock(0); ctx.fill();
  ctx.fillStyle = rgba(L.rock2, 0.8 * k); ctx.beginPath(); ctx.arc(-R * 0.3, -R * 0.3, R * 0.35, 0, TAU); ctx.fill();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [a, r0, r1, wd] of CRACKS) {   // glowing lava cracks
    const pts = [[Math.cos(a) * R * r0, Math.sin(a) * R * r0], [Math.cos(a + 0.35) * R * 0.5, Math.sin(a + 0.35) * R * 0.5], [Math.cos(a - 0.1) * R * r1, Math.sin(a - 0.1) * R * r1]];
    const line = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.stroke(); };
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.c, k); ctx.lineWidth = 5 * s * wd; line();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.hot, 0.9 * k * (0.7 + 0.3 * Math.sin(T * 9 + a))); ctx.lineWidth = 2 * s; line();
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + dx * R * 0.7, y + dy * R * 0.7, R * 0.8, L.c2, 0.7 * k);
  ctx.restore();
}

/** Impact of a phoenix meteor: the fire blast + a ring of petals flying out spinning + a fan of feather flares. */
function petalBurst(world, X, Y, L, size) {
  blastFx(world, X, Y, L, size * 0.85);
  const P = []; for (let i = 0; i < 14; i++) { const a = i * TAU / 14 + Math.random() * 0.3; P.push([Math.cos(a) * (110 + Math.random() * 70) * size, Math.sin(a) * (60 + Math.random() * 40) * size - 40 * size, Math.random() * TAU, L.cols[i % 4]]); }
  spawnEffect(world, { x: X, y: Y, life: 0.75, topLayer: true, top(e, ctx) {
    const u = e.t / 0.75, k = 1 - u;
    for (const [vx, vy, r0, c] of P) petal(ctx, X + vx * u, Y - 20 * size + vy * u + 60 * size * u * u, 9 * size, r0 + u * 8, c, L.solid, k);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.45; glow(ctx, X + Math.cos(a) * 60 * size * u, Y - 20 * size + Math.sin(a) * 70 * size * u, 26 * size, L.c2, 0.7 * k); }
    ctx.restore();
  } });
}

/** Impact of a molten boulder: a fire blast + a GROUND SHOCKWAVE (a solid dark ring under a lava ring and a glowing line, spreading) +
 *  rock debris flung out in arcs + dust. */
function craterFx(world, X, Y, L, size) {
  blastFx(world, X, Y, L, size * 0.75);
  world.particles.burst('dust', X, Y, 18, { r: 50 * size });
  const D = []; for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + Math.random() * 0.4; D.push([Math.cos(a) * (90 + Math.random() * 80) * size, Math.sin(a) * (40 + Math.random() * 30) * size, (5 + Math.random() * 6) * size, Math.random() * TAU]); }
  spawnEffect(world, { x: X, y: Y, life: 0.7, ground(e, ctx) {
    const u = e.t / 0.7, k = 1 - u, R = (40 + 150 * u) * size;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.8 * k); ctx.lineWidth = (16 * k + 2) * size; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = (7 * k + 1) * size; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.hot, 0.8 * k); ctx.lineWidth = 2.5 * size; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.restore();
  }, top(e, ctx) {
    const u = e.t / 0.7, k = Math.min(1, (1 - u) * 3);
    for (const [vx, vy, r, a0] of D) {
      const x = X + vx * u, y = Y - 10 + vy * u - 160 * size * u * (1 - u);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a0 + u * 9);
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = i * TAU / 6, rr = r * ROCK[(i + Math.round(a0 * 3)) % ROCK.length]; if (i) ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr * 0.8); else ctx.moveTo(Math.cos(q) * rr, Math.sin(q) * rr * 0.8); } ctx.closePath();
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.rock, k); ctx.fill();
      ctx.strokeStyle = rgba(L.c, k); ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    }
  } });
}

function ult(world, p, aim) {
  const b = S(p).ult, key = DQ_ULT[b.style] ? b.style : 'a', UD = DQ_ULT[key], L = UD.L;   // the ult DESIGN, independent of the skill look
  const [X, Y] = aimPoint(world, p, aim, b.reach);
  p.facing = X >= p.x ? 1 : -1;
  p.casting = Math.max(p.casting || 0, b.charge + 0.1);   // locked in place for the cast: NOT cancellable (as Huang Yueying's barrage)
  p.poseF = 2; p.poseT = b.charge;
  shout(p, 'meteor', 1, 2, true); floatLabel(world, p, 'CASTING...', L.c2);
  sfx(world, 'buff', p.x, { pitch: 0.55, vol: 0.5 }); sfx(world, 'fire', X, { pitch: 0.5, vol: 0.35 });
  const run = { design: key, kind: UD.kind, x: X, y: Y, r: b.r, charged: false, cancelled: false, fell: 0, landed: 0, hits: 0, burned: new Set(), stunned: new Set(), hitsBy: new Map(), rolls: 0, stuns: 0, landAt: [] };
  p._dqUlt = run;
  const M = [], side = p.facing || 1;
  run.meteors = M;   // (tests: where each meteor landed)
  const end = b.charge + (b.count - 1) * b.gap + b.fall + 1.6;
  spawnEffect(world, { x: X, y: Y, life: end, topLayer: true, update(e, w) {
    if (!run.charged) {
      if (gone(p)) { run.cancelled = true; e.t = e.life; return; }
      if (e.t < b.charge) { if (Math.random() < 0.35) w.particles.burst('spark', p.x + side * 26, p.y - 70, 1, { colors: [L.hot, L.c2, L.c], speed: 0.8 }); return; }
      run.charged = true; p.poseF = 3; p.poseT = 0.5;
      floatLabel(w, p, 'METEOR RAIN!', L.c2); w.shake && w.shake(4, 0.2); sfx(w, 'boss_roar', X, { pitch: 1.6, vol: 0.3 });
      // pick the landing spots: one on every foe inside the circle (nearest the centre first), the rest scattered in it
      const inside = foesOf(w, p).filter((t) => inR(t, X, Y, b.r)).sort((a, c) => Math.hypot(a.x - X, a.y - Y) - Math.hypot(c.x - X, c.y - Y));
      for (let i = 0; i < b.count; i++) {
        let tx, ty, foe = inside[i] || null;
        if (foe) { tx = foe.x; ty = foe.y; } else { const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * b.r * 0.92; tx = X + Math.cos(a) * q; ty = Y + Math.sin(a) * q * SQ; }
        M.push({ foe, tx, ty, t0: b.charge + i * b.gap, s: (0.9 + Math.random() * 0.35) * METEOR_K * (UD.kind === 'molten' ? 1.1 : 1), sx: 0, sy: 0, done: false, started: false });
      }
    }
    for (const m of M) {
      if (m.done || e.t < m.t0) continue;
      if (!m.started) {   // a meteor aimed at a foe follows it until it starts falling
        m.started = true; if (m.foe && live(m.foe)) { m.tx = m.foe.x; m.ty = m.foe.y; }
        m.sx = m.tx - side * (420 + Math.random() * 140); m.sy = m.ty - 1250; run.fell++;
        sfx(w, 'whoosh', m.tx, { pitch: 0.5 + Math.random() * 0.2, vol: 0.25 });
      }
      if (e.t < m.t0 + b.fall) continue;
      m.done = true; run.landed++; run.landAt.push(+e.t.toFixed(2));
      for (const t of areaFoesOf(w, p)) {   // AREA meteor blast
        if (!inR(t, m.tx, m.ty, b.blastR)) continue;
        const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'fire', dmgType: 'magic', isUlt: true, crit: false, color: L.c2, flash: 0.15, knockback: 0, aoe: true });
        if (dd > 0) run.hits++;
        run.hitsBy.set(t, (run.hitsBy.get(t) || 0) + 1);   // every meteor = its own hit on every foe in its blast (no per-cast dedupe)
        if (!live(t)) continue;
        burnUp(t, p, b.burnLv); run.burned.add(t);
        run.rolls++;
        if (Math.random() < (b.stunChance ?? 0.3)) {   // per-impact stun chance; applyStatus keeps max(current, stun x (1 - ccResist)): refresh, no stacking
          run.stuns++; run.stunned.add(t); applyStatus(t, { stun: b.stun, source: p }); floatLabel(w, t, 'STUN!', L.c2);
        }
      }
      if (UD.kind === 'phoenix') petalBurst(w, m.tx, m.ty, L, m.s * 0.8); else if (UD.kind === 'molten') craterFx(w, m.tx, m.ty, L, m.s * 0.8); else blastFx(w, m.tx, m.ty, L, m.s * 0.8);
      w.shake && w.shake(UD.kind === 'molten' ? 7 : 5, 0.16); sfx(w, 'explosion', m.tx, { pitch: 0.9 + Math.random() * 0.3, vol: 0.35 });
    }
  }, ground(e, ctx, w) {
    // the TARGET CIRCLE: during the cast it fills (an inner disc growing to the rim) with turning rune dashes and 4 arrows pointing in;
    // while the meteors fall it stays as a burning field, then fades. Every scorched landing spot glows for a while.
    if (run.cancelled) return;
    const T = (w && w.time) || e.t, u = Math.min(1, e.t / b.charge), k = Math.min(1, e.t * 4) * Math.min(1, (end - e.t) / 0.8);
    fireRing(ctx, X, Y, b.r, L, k * (run.charged ? 0.8 : 1), T, 0.6);
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    if (!run.charged) {
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.22 * k); ctx.beginPath(); ctx.arc(0, 0, b.r * u, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.hot, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, b.r * u, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba(L.c, 0.16 * k); ctx.beginPath(); ctx.arc(0, 0, b.r * u, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.save(); ctx.rotate(T * 0.9); ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.82, a, a + 0.32); ctx.stroke(); }
    ctx.restore();
    ctx.save(); ctx.rotate(-T * 1.4); ctx.strokeStyle = rgba(L.cols[1], 0.7 * k); ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.55, a, a + 0.45); ctx.stroke(); }
    ctx.restore();
    if (UD.kind === 'phoenix') for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + T * 0.7; petal(ctx, Math.cos(a) * b.r * 0.68, Math.sin(a) * b.r * 0.68, 20, a + Math.PI / 2, L.cols[i % 4], L.solid, 0.9 * k); }   // turning petal glyphs
    if (UD.kind === 'molten') {   // lava cracks spreading out from the centre as the cast fills
      ctx.lineCap = 'round';
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.3, r1 = b.r * (0.55 + 0.4 * ((i * 0.618) % 1)) * Math.min(1, u * 1.3 + (run.charged ? 1 : 0));
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.8 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a + 0.15) * r1 * 0.55, Math.sin(a + 0.15) * r1 * 0.55); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
        ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 4; ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.hot, 0.7 * k * (0.7 + 0.3 * Math.sin(T * 7 + i))); ctx.lineWidth = 1.6; ctx.stroke(); }
    }
    if (!run.charged) for (let i = 0; i < 4; i++) {   // 4 arrows pointing in, pulsing toward the centre
      const a = i * TAU / 4 + Math.PI / 4, q = b.r * (1.18 - 0.1 * ((T * 2) % 1));
      ctx.save(); ctx.rotate(a); ctx.translate(q, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.9 * k); ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(10, -16); ctx.lineTo(10, 16); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c2, 0.9 * k); ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(6, -10); ctx.lineTo(6, 10); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, X, Y, b.r * 0.6, L.c, (0.25 + 0.35 * u) * k * (0.85 + 0.15 * Math.sin(T * 6)));
    for (const m of M) {
      if (!m.started) continue;
      if (!m.done) {   // a shrinking aim ring where this meteor will land
        const q = Math.min(1, (e.t - m.t0) / b.fall);
        ctx.save(); ctx.translate(m.tx, m.ty); ctx.scale(1, SQ);
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.8 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, b.blastR * (1.3 - 0.5 * q), 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.hot, 0.9 * k); ctx.lineWidth = 2.5; ctx.stroke();
        ctx.restore();
      } else {   // scorch: a glowing crater cooling off
        const c = Math.max(0, 1 - (e.t - m.t0 - b.fall) / (UD.kind === 'molten' ? 2.4 : 1.4)), z = m.s * 0.8;
        if (c > 0 && UD.kind === 'molten') {   // a cracked lava crater: dark pit, a rocky rim, radial glowing cracks
          ctx.save(); ctx.translate(m.tx, m.ty); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = rgba(L.d, 0.7 * c * k); ctx.beginPath(); ctx.arc(0, 0, 52 * z, 0, TAU); ctx.fill();
          ctx.strokeStyle = rgba(L.rock2, 0.85 * c * k); ctx.lineWidth = 7 * z; ctx.beginPath(); ctx.arc(0, 0, 52 * z, 0, TAU); ctx.stroke();
          for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + m.s * 3, r1 = (70 + (i % 3) * 18) * z; ctx.strokeStyle = rgba(L.c, 0.9 * c * k); ctx.lineWidth = 4 * z; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20 * z, Math.sin(a) * 20 * z); ctx.lineTo(Math.cos(a + 0.2) * r1 * 0.6, Math.sin(a + 0.2) * r1 * 0.6); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke(); }
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c, 0.5 * c * k); ctx.beginPath(); ctx.arc(0, 0, 30 * z, 0, TAU); ctx.fill();
          ctx.restore(); glow(ctx, m.tx, m.ty, 50 * z, L.c, 0.7 * c * k);
        } else if (c > 0 && UD.kind === 'phoenix') {   // a five-petal fire blossom burnt into the ground
          ctx.save(); ctx.translate(m.tx, m.ty); ctx.scale(1, SQ);
          for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + m.s * 2; ctx.save(); ctx.rotate(a); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.55 * c * k); ctx.beginPath(); ctx.ellipse(30 * z, 0, 30 * z, 15 * z, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.cols[i % 4], 0.5 * c * k); ctx.beginPath(); ctx.ellipse(30 * z, 0, 22 * z, 10 * z, 0, 0, TAU); ctx.fill(); ctx.restore(); }
          ctx.restore(); glow(ctx, m.tx, m.ty, 20 * z, L.c2, c * k);
        } else if (c > 0) { ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.5 * c * k); ctx.beginPath(); ctx.ellipse(m.tx, m.ty, 46 * z, 23 * z, 0, 0, TAU); ctx.fill(); ctx.restore(); glow(ctx, m.tx, m.ty, 40 * z, L.c, 0.8 * c * k); glow(ctx, m.tx, m.ty, 14 * z, L.hot, c * k); }
      }
    }
    ctx.restore();
  }, top(e, ctx, w) {
    if (run.cancelled) return;
    const T = (w && w.time) || e.t;
    if (!run.charged && !gone(p)) {   // the cast: a glowing fire halo round her raised fan + a cast bar arc over her head
      const u = Math.min(1, e.t / b.charge), k = Math.min(1, e.t * 4), h = (p.height || 108) * (p.scaleK || 1);
      const hx = p.x + side * 30, hy2 = p.y - h * 1.05, R = 16 + 16 * u;   // over her raised fan, above her head line
      ctx.save();
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.85 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(hx, hy2, R + 4, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, hx, hy2, R * 2.4, L.c, (0.35 + 0.5 * u) * k); glow(ctx, hx, hy2, 8 + 12 * u, L.hot, k);
      for (let i = 0; i < 6; i++) { const a = T * 3 + i * TAU / 6, r = (R + 30) * (1 - 0.7 * u) + 10; glow(ctx, hx + Math.cos(a) * r, hy2 + Math.sin(a) * r * 0.8, 12, L.cols[i % 4], k); }
      const bx = p.x - side * 30, by = p.y - h - 22;
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(bx, by, 16, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by, 16, -Math.PI / 2, -Math.PI / 2 + TAU * u); ctx.stroke();
      ctx.restore();
    }
    // the falling meteors
    for (const m of M) {
      if (!m.started || m.done) continue;
      const q = Math.min(1, (e.t - m.t0) / b.fall), ee = q * q * 0.4 + q * 0.6, x = m.sx + (m.tx - m.sx) * ee, y = m.sy + (m.ty - m.sy) * ee;
      const dx = m.tx - m.sx, dy = m.ty - m.sy, dl = Math.hypot(dx, dy) || 1;
      (UD.kind === 'phoenix' ? drawPhoenix : UD.kind === 'molten' ? drawBoulder : drawMeteor)(ctx, x, y, dx / dl, dy / dl, L, Math.min(1, q * 5), m.s, T);
    }
  }, lights(e, Lt) { if (!run.cancelled) Lt.add(X, Y, b.r * 1.3, { color: L.c, intensity: run.charged ? 0.9 : 0.5, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_DAQIAO = {
  daqiao_basic: { cast: basic },
  daqiao_skill: { cast: skill },
  daqiao_ult: { cast: ult },
};
