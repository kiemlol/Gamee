// LADY MI บิฮูหยิน (C091, class mage = AD, long moon-rabbit staff; MyTeam Warlords 2026-10-31). Art = design c091_ladymi #6 redrawn upright
// (assets/src/c091_ladymi/install_lmi_hero.py). DB passive = power of stone / earth element. User kit: "สกิล Stone Dance ร่ายลงพื้น มีหินโผล่
// ขึ้นมาหมุนรอบจุดนั้น ทำดาเมจกระแทก สตั้น 3 วิ / อัลติ สาปศัตรูกลายเป็นหิน คริสตัลหินงอกขึ้นมาจับศัตรู สวยๆเรืองแสง สตั้น 5 วิ / 3 แบบ".
//   ladymi_basic  Moon Pebble   a small glowing moonstone pebble from the staff (HeroProjectile 'orb'), `dmg` magic
//   ladymi_skill  Stone Dance   rocks rise out of the ground at the aim (<= reach) and SPIN around that spot (radius r) for `dur` s; every
//                               `tick` s each foe inside takes `dmg` magic (impact). A foe is STUNNED `stun` s the FIRST time the rocks hit it
//                               in this cast only (combat.js applyStatus, the shared stun: ccResist shortens it, bosses resist) - no stunlock,
//                               the rocks keep hitting for damage. Nothing happens after `dur`.
//   ladymi_ult    Petrify       stone crystals rise in a circle at the aim (<= reach, r) for `rise` s, then grip the `max` foes nearest the
//                               centre: `dmg` magic + STUN `stun` s (the same shared stun; ccResist shortens it on bosses). While the stun
//                               holds the foe is encased (own design per look) and tinted to stone (entity.js statusTint: _petrify).
//   Trait Heart of Stone        her Moon Pebbles deal +`stunBonus` (25%) to stunned foes (KIT_HOOKS.outgoing.ladymi)
// Skill looks (stats.skill.style, colour themes of the same rock dance): a Moon Amber (default)  b Jade Earth  c Plum Moonstone (LMI_LOOK)
// Ult DESIGNS (stats.ult.style, independent of the skill look): a Moonstone Prison  b Jade Mountain Seal  c Amethyst Bloom (LMI_ULT)
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { KIT_HOOKS, dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', GOLD = '#ffd65a';
export const LMI_LOOK = {
  a: { name: 'Moon Amber', c: '#ffc24a', c2: '#fff4d0', c3: '#ffe9a0', rock: '#8a5a32', rockL: '#d0975c', rockD: '#3a2010', solid: '#4a2a12', d: '#1e1006' },
  b: { name: 'Jade Earth', c: '#5affc0', c2: '#e8fff4', c3: '#ffd66a', rock: '#2e6a52', rockL: '#62b090', rockD: '#0e2a1e', solid: '#123a2c', d: '#06180f' },
  c: { name: 'Plum Moonstone', c: '#ff8ad8', c2: '#fff0fa', c3: '#d8b0ff', rock: '#6a2a5a', rockL: '#b066a0', rockD: '#2a0a24', solid: '#3a1030', d: '#180616' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const lookOf = (style) => LMI_LOOK[style] || LMI_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
function areaFoesOf(world, p) { return targetsFor(world, p.team || 'player').filter(liveA); }
function aimAt(p, aim, reach) {
  let dx = (aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300) - p.x, dy = (aim && aim.y != null ? aim.y : p.y) - p.y; const dl = Math.hypot(dx, dy) || 1;
  if (dl > reach) { dx *= reach / dl; dy *= reach / dl; }
  return { x: p.x + dx, y: p.y + dy, dx };
}
const hgt = (t) => (t.height || 80) * (t.scaleK || 1);
const bodyW = (t) => Math.max(34, Math.min(110, (t.r || 22) * 1.9, hgt(t) * 0.55));

// trait Heart of Stone: +stunBonus on her basic hits against stunned foes
KIT_HOOKS.outgoing.ladymi = (world, src, target, dmg, opts) => {
  const T = src && src.hero && src.hero.trait;
  if (!T || !T.stunBonus || opts.isSkill || opts.isUlt || opts.isDot || !(target && target.status && target.status.stun > 0)) return dmg;
  return dmg * (1 + T.stunBonus);
};

/** Stun t for `sec` s with the shared stun (ccResist shortens it). -> the seconds it got. */
function stunFoe(world, p, t, sec) {
  if (!live(t) || !t.status) return 0;
  applyStatus(t, { stun: sec, source: p });
  const got = t.status.stun || 0;
  if (t.effects && t.effects.stun) t.effects.stun.t = Math.max(got, 0.01);
  if (typeof t.interrupt === 'function' && t.kind !== 'player' && got > 0) t.interrupt(world);
  return got;
}

/** A random rock outline (unit radius): [[angle, radius], ...]. */
function rockShape(n = 7) { const v = []; for (let i = 0; i < n; i++) v.push([i / n * TAU + (Math.random() - 0.5) * 0.5, 0.72 + Math.random() * 0.32]); return v; }
/** One glowing rock: a dark rim, the stone body, a lit facet, a glowing rune crack, a soft glow. */
function rock(ctx, x, y, s, rot, shape, L, a) {
  if (s < 1 || a <= 0.01) return;
  const path = (k) => { ctx.beginPath(); shape.forEach(([q, r], i) => { const px = x + Math.cos(q + rot) * r * s * k, py = y + Math.sin(q + rot) * r * s * k * 0.85; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath(); };
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, s * 2.2, L.c, 0.35 * a);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.rockD, 0.95 * a); path(1.18); ctx.fill();
  const g = ctx.createLinearGradient(x - s, y - s, x + s, y + s); g.addColorStop(0, rgba(L.rockL, a)); g.addColorStop(0.55, rgba(L.rock, a)); g.addColorStop(1, rgba(L.rockD, a));
  ctx.fillStyle = g; path(1); ctx.fill();
  ctx.fillStyle = rgba(L.rockL, 0.75 * a); ctx.beginPath(); ctx.moveTo(x - s * 0.55, y - s * 0.1); ctx.lineTo(x - s * 0.15, y - s * 0.6); ctx.lineTo(x + s * 0.25, y - s * 0.35); ctx.lineTo(x - s * 0.1, y + s * 0.05); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.95 * a); ctx.lineWidth = Math.max(1.5, s * 0.14); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + Math.cos(rot) * s * 0.6, y + Math.sin(rot) * s * 0.5); ctx.lineTo(x + Math.cos(rot + 2.4) * s * 0.1, y + Math.sin(rot + 2.4) * s * 0.1); ctx.lineTo(x + Math.cos(rot + 3.6) * s * 0.55, y + Math.sin(rot + 3.6) * s * 0.45); ctx.stroke();
  ctx.strokeStyle = rgba(L.c2, 0.8 * a); ctx.lineWidth = Math.max(1, s * 0.06); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
}
/** A crescent moon: solid dark rim, gold body, glow. */
function crescent(ctx, x, y, r, rot, col, rim, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const path = (k) => { ctx.beginPath(); ctx.arc(0, 0, r * k, -Math.PI * 0.62, Math.PI * 0.62, false); ctx.arc(r * 0.42 * k, 0, r * 0.78 * k, Math.PI * 0.55, -Math.PI * 0.55, true); ctx.closePath(); };
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, r * 2.4, col, 0.45 * a);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(rim, 0.95 * a); path(1.14); ctx.fill();
  ctx.fillStyle = rgba(col, a); path(1); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(WHITE, 0.55 * a); path(0.6); ctx.fill();
  ctx.restore(); ctx.globalCompositeOperation = 'source-over';
}

// ================================================================================================== basic: Moon Pebble
function basic(world, p, aim) {
  const b = S(p).basic, L = lookOf((S(p).skill || {}).style), m = handPos(p, aim.angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'orb', speed: b.speed, dmg: b.dmg,
    color: L.c, core: WHITE, streak: L.rock, glow: 90, kind: 'magic', life: b.range / b.speed, radius: 14, size: 0.8,
    onHit(w, t, q) { w.particles.burst('spark', q.x, q.y - q.z, 8, { colors: [WHITE, L.c2, L.c], speed: 0.9 }); } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.5);
  sfx(world, 'magic', p.x, { vol: 0.22, pitch: 1.5 + Math.random() * 0.2 });
}

/** Three little glowing pebbles circling the head of a foe stunned by the Stone Dance, while the stun holds. */
function pebbleDizzy(world, t, L) {
  if (t._lmiDizzy && !t._lmiDizzy.dead) return;
  const SH = [rockShape(6), rockShape(6), rockShape(6)];
  t._lmiDizzy = spawnEffect(world, { x: t.x, y: t.y, life: 30, topLayer: true, update(e) { if (!live(t) || !(t.status && t.status.stun > 0)) e.t = Math.max(e.t, e.life - 0.2); else { e.x = t.x; e.y = t.y; } }, top(e, ctx, w) {
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) / 0.2), hy = t.y - hgt(t) - 14;
    ctx.save();
    for (let i = 0; i < 3; i++) { const a = -T * 4 + i * TAU / 3; rock(ctx, t.x + Math.cos(a) * 30, hy + Math.sin(a) * 9, 6, T * 5 + i, SH[i], L, k); }
    ctx.restore();
  } });
}

// ================================================================================================== skill: Stone Dance
function skill(world, p, aim) {
  const b = S(p).skill, L = lookOf(b.style), A = aimAt(p, aim, b.reach), X = A.x, Y = A.y, R = b.r;
  p.facing = A.dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'STONE DANCE', L.c2); shout(p, 'dance', 0.8, 1.4);
  sfx(world, 'hit_heavy', X, { pitch: 1.2, vol: 0.45 }); sfx(world, 'magic', X, { pitch: 0.8, vol: 0.35 });
  world.fx.ring(X, Y, 10, R, L.solid, 0.4, 8); world.fx.ring(X, Y, 10, R * 0.95, L.c, 0.4, 5);
  world.particles.burst('debris', X, Y, 14, { colors: [L.rock, L.rockL, L.rockD] });
  const run = { x: X, y: Y, ticks: 0, hits: 0, stunned: new Set(), on: true, endT: world.time + b.dur };
  const N = b.rocks || 9, ROCKS = [];
  for (let i = 0; i < N; i++) ROCKS.push({ a: i / N * TAU, r: R * (0.5 + (i % 3) * 0.2 + Math.random() * 0.08), h: 26 + (i % 4) * 14, s: 11 + (i % 3) * 4 + Math.random() * 3, sh: rockShape(7), ph: Math.random() * TAU, spin: (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 3) });
  const CR = []; for (let i = 0; i < 9; i++) CR.push([i / 9 * TAU + Math.random() * 0.3, 0.35 + Math.random() * 0.25]);
  const SPIN = 2.8;
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.7, data: { tick: Math.min(b.tick, 0.3) }, update(e, w, dt) {
    if (e.t >= b.dur) { if (run.on) { run.on = false; w.particles.burst('debris', X, Y - 20, 18, { colors: [L.rock, L.rockL, L.rockD] }); w.particles.burst('dust', X, Y, 8); } return; }
    e.data.tick -= dt;
    if (e.data.tick <= 0) {
      e.data.tick += b.tick; run.ticks++;
      for (const t of areaFoesOf(w, p)) {
        if (Math.hypot(t.x - X, (t.y - Y)) > R) continue;
        if (dealDamage(w, t, b.dmg, { source: p, kind: 'magic', dmgType: 'magic', isSkill: true, crit: false, color: L.c, flash: 0.08, aoe: true }) > 0) run.hits++;
        w.particles.burst('spark', t.x, t.y - hgt(t) * 0.5, 5, { colors: [WHITE, L.c2, L.c], speed: 0.8 });
        if (liveA(t) && !run.stunned.has(t)) {   // once per cast: the first rock that hits a foe stuns it
          run.stunned.add(t);
          if (stunFoe(w, p, t, b.stun) > 0) { pebbleDizzy(w, t, L); floatLabel(w, t, 'STUN', L.c2); }
        }
      }
      sfx(w, 'hit', X, { pitch: 0.6 + Math.random() * 0.2, vol: 0.2 });
    }
    if (Math.random() < dt * 8) w.particles.emit('dust', X + (Math.random() - 0.5) * R * 1.6, Y + (Math.random() - 0.5) * R * 0.8, { n: 1 });
  }, ground(e, ctx, w) {   // the earth circle: a solid dark-earth disc, glowing cracks, a rune ring with a crescent moon, rock shadows
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * (e.t < b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / 0.7));
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over';
    const g0 = ctx.createRadialGradient(0, 0, R * 0.05, 0, 0, R);
    g0.addColorStop(0, rgba(L.d, 0.95 * k)); g0.addColorStop(0.6, rgba(L.solid, 0.9 * k)); g0.addColorStop(1, rgba(L.solid, 0.55 * k));
    ctx.fillStyle = g0; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.rockD, 0.95 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R * 0.98, 0, TAU); ctx.stroke();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [lw, col, al, comp] of [[6, L.rockD, 0.95, 'source-over'], [3, L.c, 0.95, 'lighter'], [1.2, L.c2, 0.9, 'lighter']]) {   // glowing radial cracks
      ctx.globalCompositeOperation = comp; ctx.strokeStyle = rgba(col, al * k * (comp === 'lighter' ? 0.75 + 0.25 * Math.sin(T * 6) : 1)); ctx.lineWidth = lw;
      for (const [a, j] of CR) { ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.18, Math.sin(a) * R * 0.18); ctx.lineTo(Math.cos(a + j * 0.4) * R * 0.55, Math.sin(a + j * 0.4) * R * 0.55); ctx.lineTo(Math.cos(a - j * 0.2) * R * 0.92, Math.sin(a - j * 0.2) * R * 0.92); ctx.stroke(); }
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, R * 0.98, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c3, 0.7 * k); ctx.lineWidth = 2; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); ctx.arc(0, 0, R * 0.8, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    glow(ctx, 0, 0, R * 0.45, L.c, 0.5 * k); glow(ctx, 0, 0, R, L.c, 0.15 * k);
    ctx.restore();
    crescent(ctx, X, Y - 4, R * 0.16, -0.5 + Math.sin(T * 2) * 0.1, GOLD, L.rockD, 0.9 * k);
    ctx.save(); ctx.globalCompositeOperation = 'source-over';
    const rise = Math.min(1, e.t / 0.35);
    for (const q of ROCKS) { const a = q.a + T * SPIN; ctx.fillStyle = rgba('#000000', 0.32 * k * rise); ctx.beginPath(); ctx.ellipse(X + Math.cos(a) * q.r, Y + Math.sin(a) * q.r * SQ, q.s * 1.1, q.s * 0.4, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
  }, top(e, ctx, w) {   // the rocks dancing round the spot with glowing trails
    const T = (w && w.time) || e.t, k = e.t < b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / 0.5);
    if (k <= 0.01) return;
    const rise = Math.min(1, e.t / 0.35), up = 1 - Math.pow(1 - rise, 3);
    ctx.save(); ctx.lineCap = 'round';
    const pos = (q, a) => [X + Math.cos(a) * q.r, Y + Math.sin(a) * q.r * SQ - (q.h + Math.sin(T * 3 + q.ph) * 10) * up];
    for (const q of ROCKS) {   // trail: solid under-stroke + glow arc behind each rock
      const a = q.a + T * SPIN;
      for (const [lw, col, al, comp] of [[q.s * 0.9, L.solid, 0.55, 'source-over'], [q.s * 0.55, L.c, 0.7, 'lighter'], [q.s * 0.2, L.c2, 0.7, 'lighter']]) {
        ctx.globalCompositeOperation = comp; ctx.strokeStyle = rgba(col, al * k * rise); ctx.lineWidth = lw; ctx.beginPath();
        for (let i = 0; i <= 8; i++) { const [px, py] = pos(q, a - i * 0.07); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
      }
    }
    const order = ROCKS.map((q) => [q, Math.sin(q.a + T * SPIN)]).sort((u, v) => u[1] - v[1]);   // back rocks first
    for (const [q] of order) { const [px, py] = pos(q, q.a + T * SPIN); rock(ctx, px, py, q.s * (0.4 + 0.6 * up), T * q.spin + q.ph, q.sh, L, k); }
    ctx.restore();
  }, lights(e, Lt) { if (e.t < b.dur + 0.3) Lt.add(X, Y - 30, R * 1.3, { color: L.c, intensity: 0.45, glow: 0.3 }); } });
  return run;
}

// ================================================================================================== ult: Petrify (3 DESIGNS)
// stats.ult.style picks one of 3 different DESIGNS (independent of stats.skill.style; user: the 3 ult looks = different designs):
//   a Moonstone Prison    pale moon-quartz crystal spires rise round each foe and lock it in, a gold crescent moon glows above
//   b Jade Mountain Seal  dark-jade stone steles with glowing gold runes SLAM up on every side, a gold seal sigil burns on the ground
//   c Amethyst Bloom      purple crystal petals grow up round each foe and close into a glittering crystal flower bud
// Same mechanics for all three: after `rise` s the `max` foes nearest the centre within r: dmg + STUN stun s (the shared stun).
export const LMI_ULT = {
  a: { name: 'Moonstone Prison', c: '#9cc8ff', c2: '#f4f8ff', c3: GOLD, body: '#c8dcff', solid: '#2a3a7a', d: '#0c1430', stone: '#c4cce0' },
  b: { name: 'Jade Mountain Seal', c: '#5affb8', c2: '#eafff4', c3: GOLD, body: '#2f8a68', solid: '#0f3a2a', d: '#051a12', stone: '#8a9a90' },
  c: { name: 'Amethyst Bloom', c: '#d08aff', c2: '#fbf0ff', c3: '#ff9ad8', body: '#9a5ad8', solid: '#3a1660', d: '#160828', stone: '#b4a4c8' },
};

/** A crystal spire: base centre (x, y), width w, height h, lean (x shift at the tip per px of height). Solid rim, translucent body, ridge glint. */
function spire(ctx, x, y, w, h, lean, L, a, bodyA = 0.9) {
  if (h < 2 || a <= 0.01) return;
  const tx = x + lean * h, ty = y - h, sx = lean * h * 0.72;
  const pts = [[x - w / 2, y], [x - w / 2 + sx, y - h * 0.72], [tx, ty], [x + w / 2 + sx, y - h * 0.72], [x + w / 2, y]];
  const path = () => { ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); };
  ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(L.solid, 0.95 * a); ctx.lineWidth = 4; path(); ctx.stroke();
  const g = ctx.createLinearGradient(x, y, tx, ty); g.addColorStop(0, rgba(L.solid, bodyA * a)); g.addColorStop(0.45, rgba(L.body, bodyA * a)); g.addColorStop(1, rgba(L.c2, bodyA * a));
  ctx.fillStyle = g; path(); ctx.fill();
  ctx.fillStyle = rgba(L.solid, 0.3 * a); ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2 + sx, y - h * 0.72); ctx.lineTo(tx, ty); ctx.lineTo(x + sx * 0.5, y - h * 0.5); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(L.c2, 0.85 * a); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sx * 0.5, y - h * 0.5); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.strokeStyle = rgba(L.c, 0.7 * a); ctx.lineWidth = 2.5; path(); ctx.stroke();
  glow(ctx, tx, ty + 4, w * 0.9, L.c2, 0.5 * a);
  ctx.globalCompositeOperation = 'source-over';
}
/** A jade stele: rounded slab with a solid rim, jade body and glowing gold runes. */
function stele(ctx, x, y, w, h, L, a, bodyA, seed, T) {
  if (h < 2 || a <= 0.01) return;
  const r = Math.min(8, w * 0.2), path = (k) => { const ww = w * k, hh = h + (k - 1) * 6; ctx.beginPath(); ctx.moveTo(x - ww / 2, y); ctx.lineTo(x - ww / 2, y - hh + r); ctx.quadraticCurveTo(x - ww / 2, y - hh, x - ww / 2 + r, y - hh); ctx.lineTo(x + ww / 2 - r, y - hh); ctx.quadraticCurveTo(x + ww / 2, y - hh, x + ww / 2, y - hh + r); ctx.lineTo(x + ww / 2, y); ctx.closePath(); };
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.d, 0.95 * a); path(1.14); ctx.fill();
  const g = ctx.createLinearGradient(x - w / 2, y - h, x + w / 2, y); g.addColorStop(0, rgba(L.c, bodyA * a)); g.addColorStop(0.35, rgba(L.body, bodyA * a)); g.addColorStop(1, rgba(L.solid, bodyA * a));
  ctx.fillStyle = g; path(1); ctx.fill();
  ctx.fillStyle = rgba(WHITE, 0.18 * a); ctx.fillRect(x - w / 2 + 3, y - h + 3, w * 0.22, h - 6);
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c3, (0.75 + 0.25 * Math.sin(T * 5 + seed)) * a); ctx.lineWidth = Math.max(1.5, w * 0.07); ctx.lineCap = 'round';
  const n = Math.max(2, Math.floor(h / 26));
  for (let i = 0; i < n; i++) {   // simple seal-script runes
    const cy = y - h + 14 + i * (h - 20) / n, cx = x, s = Math.min(w * 0.28, 9), m = (seed * 7 + i * 3) % 4;
    ctx.beginPath();
    if (m === 0) { ctx.moveTo(cx - s, cy); ctx.lineTo(cx + s, cy); ctx.moveTo(cx, cy - s); ctx.lineTo(cx, cy + s); }
    else if (m === 1) { ctx.rect(cx - s * 0.7, cy - s * 0.7, s * 1.4, s * 1.4); }
    else if (m === 2) { ctx.moveTo(cx - s, cy - s * 0.6); ctx.lineTo(cx + s, cy - s * 0.6); ctx.moveTo(cx - s * 0.6, cy + s * 0.6); ctx.lineTo(cx + s * 0.6, cy + s * 0.6); ctx.moveTo(cx, cy - s * 0.6); ctx.lineTo(cx, cy + s); }
    else { ctx.arc(cx, cy, s * 0.7, 0, TAU); ctx.moveTo(cx, cy - s); ctx.lineTo(cx, cy + s); }
    ctx.stroke();
  }
  glow(ctx, x, y - h * 0.5, w * 0.9, L.c3, 0.18 * a);
  ctx.strokeStyle = rgba(L.c, 0.6 * a); ctx.lineWidth = 2; path(1); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
}
/** A small 5-petal crystal flower (Amethyst Bloom crown). */
function flower(ctx, x, y, s, rot, L, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, s * 2.6, L.c, 0.5 * a);
  for (let i = 0; i < 5; i++) {
    ctx.save(); ctx.rotate(i * TAU / 5);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.95 * a); ctx.beginPath(); ctx.ellipse(0, -s * 0.62, s * 0.42, s * 0.72, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(L.body, a); ctx.beginPath(); ctx.ellipse(0, -s * 0.6, s * 0.32, s * 0.6, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c2, 0.55 * a); ctx.beginPath(); ctx.ellipse(0, -s * 0.72, s * 0.12, s * 0.35, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.c3, a); ctx.beginPath(); ctx.arc(0, 0, s * 0.28, 0, TAU); ctx.fill();
  ctx.restore(); ctx.globalCompositeOperation = 'source-over';
}

// ---- per-design cage pieces round one foe (D: x, y, h = foe height, w = body width, g = growth 0..1, a = alpha, T, seed)
// [dx (x w/2), dy (px, + = in front), height (x h), width (x w), lean]
const PRISON = { back: [[-0.95, -7, 0.75, 0.42, -0.2], [-0.42, -10, 1.12, 0.46, -0.06], [0.2, -10, 1.22, 0.5, 0.05], [0.8, -7, 0.88, 0.42, 0.18]],
  front: [[-1.05, 6, 0.55, 0.38, -0.28], [-0.48, 9, 0.78, 0.42, -0.1], [0.32, 9, 0.72, 0.42, 0.12], [1.0, 6, 0.5, 0.36, 0.3], [-0.05, 12, 0.4, 0.36, 0]] };
const CAGE = {
  a: {   // Moonstone Prison
    back(ctx, D, L) { for (const [dx, dy, hh, ww, ln] of PRISON.back) spire(ctx, D.x + dx * D.w * 0.5, D.y + dy, D.w * ww, D.h * hh * D.g, ln, L, D.a, 0.95); },
    front(ctx, D, L) {
      for (const [dx, dy, hh, ww, ln] of PRISON.front) spire(ctx, D.x + dx * D.w * 0.5, D.y + dy, D.w * ww, D.h * hh * D.g, ln, L, D.a, 0.62);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, D.x, D.y - D.h * 0.5, D.h * 0.7, L.c, 0.22 * D.a); ctx.globalCompositeOperation = 'source-over';
      crescent(ctx, D.x + Math.sin(D.T * 1.5 + D.seed) * 4, D.y - D.h * 1.25 - 12 + Math.sin(D.T * 2.2 + D.seed) * 4, 13, -0.45, GOLD, L.solid, D.a * D.g);
    },
  },
  b: {   // Jade Mountain Seal: slabs slam up (overshoot)
    back(ctx, D, L) {
      const g = D.g, k = g < 1 ? Math.min(1.12, g * 1.12) : 1;
      stele(ctx, D.x - D.w * 0.6, D.y - 6, D.w * 0.42, D.h * 0.95 * k, L, D.a, 0.97, D.seed + 1, D.T);
      stele(ctx, D.x + D.w * 0.6, D.y - 6, D.w * 0.42, D.h * 0.95 * k, L, D.a, 0.97, D.seed + 2, D.T);
      stele(ctx, D.x, D.y - 12, D.w * 0.62, D.h * 1.18 * k, L, D.a, 0.97, D.seed + 3, D.T);
    },
    front(ctx, D, L) {
      const g = D.g, k = g < 1 ? Math.min(1.12, g * 1.12) : 1;
      stele(ctx, D.x - D.w * 0.32, D.y + 10, D.w * 0.46, D.h * 0.5 * k, L, D.a, 0.85, D.seed + 4, D.T);
      stele(ctx, D.x + D.w * 0.32, D.y + 10, D.w * 0.46, D.h * 0.42 * k, L, D.a, 0.85, D.seed + 5, D.T);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, D.x, D.y - D.h * 0.5, D.h * 0.7, L.c3, 0.16 * D.a);
      // a glowing gold talisman seal over the chest
      const sy = D.y - D.h * 0.62, s = Math.max(10, D.w * 0.22);
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.85 * D.a * D.g); ctx.fillRect(D.x - s - 2, sy - s - 2, s * 2 + 4, s * 2 + 4);
      ctx.fillStyle = rgba('#c8902a', 0.95 * D.a * D.g); ctx.fillRect(D.x - s, sy - s, s * 2, s * 2);
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba('#fff2b0', 0.95 * D.a * D.g); ctx.lineWidth = 2;
      ctx.strokeRect(D.x - s * 0.7, sy - s * 0.7, s * 1.4, s * 1.4); ctx.beginPath(); ctx.moveTo(D.x - s * 0.7, sy); ctx.lineTo(D.x + s * 0.7, sy); ctx.moveTo(D.x, sy - s * 0.7); ctx.lineTo(D.x, sy + s * 0.7); ctx.stroke();
      glow(ctx, D.x, sy, s * 2.4, L.c3, 0.4 * D.a * D.g); ctx.globalCompositeOperation = 'source-over';
    },
  },
  c: {   // Amethyst Bloom: petals grow from wide-open to closed round the foe; a crystal flower crowns the bud
    petals(ctx, D, L, front) {
      const n = 8, close = Math.min(1, D.g * 1.2);
      for (let i = 0; i < n; i++) {
        const q = i / n * TAU + 0.2, s = Math.sin(q); if ((s > 0) !== front) continue;
        const bx = D.x + Math.cos(q) * D.w * 0.62, by = D.y + s * D.w * 0.22, ln = -Math.cos(q) * (0.55 - 0.42 * close);
        spire(ctx, bx, by, D.w * 0.55, D.h * (0.95 + 0.2 * (i % 2)) * D.g, ln, L, D.a, front ? 0.6 : 0.95);
      }
    },
    back(ctx, D, L) { this.petals(ctx, D, L, false); },
    front(ctx, D, L) {
      this.petals(ctx, D, L, true);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, D.x, D.y - D.h * 0.5, D.h * 0.7, L.c, 0.22 * D.a);
      for (let i = 0; i < 5; i++) { const a = D.T * 2 + i * TAU / 5 + D.seed, px = D.x + Math.cos(a) * D.w * 0.7, py = D.y - D.h * (0.3 + 0.12 * i) + Math.sin(a) * 6; glow(ctx, px, py, 7, L.c2, 0.8 * D.a * D.g); }
      ctx.globalCompositeOperation = 'source-over';
      flower(ctx, D.x, D.y - D.h * 1.12 * D.g - 6, 11, D.T * 0.8 + D.seed, L, D.a * D.g);
    },
  },
};

/** Encase foe t while its stun holds (sec s): a back piece behind it and a front piece over it (world sort by y), stone tint, shatter at the end. */
function encase(world, t, look, sec) {
  const L = LMI_ULT[look], C = CAGE[look], seed = Math.random() * 10, st = { end: -1 };
  t._petrify = L.stone; t._petrifyEnd = (t.age || 0) + sec;
  const D = () => ({ x: t.x, y: t.y, h: hgt(t), w: bodyW(t), T: world.time, seed, g: 0, a: 1 });
  const k = (e) => { const D0 = D(); D0.g = 1 - Math.pow(1 - Math.min(1, e.t / 0.32), 3); D0.a = st.end < 0 ? 1 : Math.max(0, 1 - (e.t - st.end) / 0.35); D0.T = world.time; return D0; };
  const back = spawnEffect(world, { x: t.x, y: t.y, life: sec + 2, sortBias: -3, update(e) { e.x = t.x; e.y = t.y; if (st.end >= 0 && e.t > st.end + 0.4) e.t = e.life; }, render(e, ctx) { ctx.save(); C.back(ctx, k(e), L); ctx.restore(); } });
  spawnEffect(world, { x: t.x, y: t.y, life: sec + 2, sortBias: 3, update(e, w) {
    e.x = t.x; e.y = t.y;
    if (st.end < 0 && e.t > 0.2 && (!live(t) || !(t.status && t.status.stun > 0))) {   // stun over: the stone shatters
      st.end = e.t; t._petrify = null;
      w.particles.burst('ice', t.x, t.y - hgt(t) * 0.5, 16, { colors: [WHITE, L.c2, L.c, L.body] });
      w.particles.burst('debris', t.x, t.y - 10, 8, { colors: [L.body, L.solid, L.stone] });
      sfx(w, 'ice', t.x, { pitch: 1.3, vol: 0.25 });
    }
    if (st.end >= 0 && e.t > st.end + 0.4) e.t = e.life;
  }, render(e, ctx) { ctx.save(); C.front(ctx, k(e), L); ctx.restore(); }, end() { if (t._petrify === L.stone && st.end < 0) t._petrify = null; back.t = back.life; } });
}

function ult(world, p, aim) {
  const b = S(p).ult, look = LMI_ULT[b.style] ? b.style : 'a', L = LMI_ULT[look], A = aimAt(p, aim, b.reach), X = A.x, Y = A.y, R = b.r, G = b.rise;
  p.facing = A.dx >= 0 ? 1 : -1; p.poseF = 2; p.poseT = 0.7; p.casting = Math.max(p.casting || 0, 0.45);
  floatLabel(world, p, 'PETRIFY', L.c2); shout(p, 'petrify', 1, 2.2, true);
  world.fx.flashScreen && world.fx.flashScreen(L.c2, 0.16, 0.3);
  sfx(world, 'hit_heavy', X, { pitch: 0.7, vol: 0.5 }); sfx(world, 'holy', X, { pitch: 0.7, vol: 0.35 });
  const run = { x: X, y: Y, look, done: false, hit: [], stunned: [] };
  const SPR = []; for (let i = 0; i < 16; i++) { const q = Math.random() * TAU, v = R * (0.25 + Math.random() * 0.75); SPR.push([Math.cos(q) * v, Math.sin(q) * v * SQ, 0.35 + Math.random() * 0.45, (Math.random() - 0.5) * 0.4, Math.random() * 0.4]); }
  SPR.sort((u, v) => u[1] - v[1]);
  spawnEffect(world, { x: X, y: Y, life: G + 1.4, update(e, w, dt) {
    if (e.t < G) { if (Math.random() < dt * 24) { const q = Math.random() * TAU; w.particles.emit('spark', X + Math.cos(q) * R, Y + Math.sin(q) * R * SQ, { n: 1, colors: [WHITE, L.c2, L.c], speed: 0.4 }); } return; }
    if (run.done) return;
    run.done = true;
    const inR = areaFoesOf(w, p).map((t) => [t, Math.hypot(t.x - X, t.y - Y)]).filter(([, d]) => d <= R).sort((u, v) => u[1] - v[1]).slice(0, b.max);
    for (const [t] of inR) {
      const d = dealDamage(w, t, b.dmg, { source: p, kind: 'magic', dmgType: 'magic', isUlt: true, crit: false, color: L.c2, flash: 0.2, aoe: true }) || 0;
      run.hit.push([t, d]);
      const got = stunFoe(w, p, t, b.stun);
      if (got > 0) { run.stunned.push([t, got]); encase(w, t, look, got); floatLabel(w, t, 'PETRIFIED', L.c2); }
    }
    w.fx.ring(X, Y, 10, R * 1.2, L.solid, 0.55, 12); w.fx.ring(X, Y, 10, R * 1.1, L.c, 0.5, 8);
    w.particles.burst('ice', X, Y - 40, 30, { colors: [WHITE, L.c2, L.c, L.body] });
    w.particles.burst('debris', X, Y, 16, { colors: [L.body, L.solid, L.stone] });
    w.shake && w.shake(9, 0.3); w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.2, 0.15);
    sfx(w, 'explosion', X, { pitch: 0.8, vol: 0.55 }); sfx(w, 'ice', X, { pitch: 0.6, vol: 0.55 });
  }, ground(e, ctx, w) {   // the telegraph circle filling in (design-specific sigil), then fading
    const T = (w && w.time) || e.t, u = Math.min(1, e.t / G), post = Math.max(0, e.t - G), k = e.t < G ? Math.min(1, e.t * 4) : Math.max(0, 1 - post / 1.4);
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(L.solid, (e.t < G ? 0.5 + 0.3 * u : 0.8) * k); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.95 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    if (e.t < G) { ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * u, 0, TAU); ctx.stroke(); }
    ctx.rotate(T * 0.6);
    if (look === 'a') {   // a crescent-and-stars moon circle
      ctx.strokeStyle = rgba(L.c3, 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * 0.72, 0, TAU); ctx.stroke();
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; glow(ctx, Math.cos(a) * R * 0.72, Math.sin(a) * R * 0.72, 12, L.c2, 0.8 * k); }
    } else if (look === 'b') {   // a square seal inside the circle with rune ticks
      ctx.strokeStyle = rgba(L.c3, 0.85 * k); ctx.lineWidth = 4; const s = R * 0.62; ctx.strokeRect(-s, -s, s * 2, s * 2); ctx.rotate(Math.PI / 4); ctx.strokeRect(-s * 0.8, -s * 0.8, s * 1.6, s * 1.6);
      ctx.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86); ctx.lineTo(Math.cos(a) * R * 0.96, Math.sin(a) * R * 0.96); ctx.stroke(); }
    } else {   // a big 8-petal crystal flower outline
      ctx.strokeStyle = rgba(L.c3, 0.8 * k); ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * TAU / 8); ctx.beginPath(); ctx.ellipse(R * 0.45, 0, R * 0.42, R * 0.14, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
    }
    glow(ctx, 0, 0, R, L.c, 0.2 * k);
    ctx.restore();
  }, top(e, ctx, w) {   // crystals sprouting across the circle while it charges, a design-specific centrepiece
    const T = (w && w.time) || e.t, u = Math.min(1, e.t / G), post = Math.max(0, e.t - G), k = e.t < G ? 1 : Math.max(0, 1 - post / 0.9);
    if (k <= 0.01) return;
    ctx.save();
    for (const [dx, dy, hh, ln, dl] of SPR) {
      const g = Math.max(0, Math.min(1, (u - dl) / 0.5)); if (g <= 0) continue;
      if (look === 'b') stele(ctx, X + dx, Y + dy, 14, 46 * hh * g, L, k, 0.95, dx | 0, T);
      else spire(ctx, X + dx, Y + dy, 13, 64 * hh * g, ln, L, k, 0.9);
    }
    if (look === 'a') {   // moonlight column + a big crescent above the circle
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createLinearGradient(X, Y - 420, X, Y); gr.addColorStop(0, rgba(L.c, 0)); gr.addColorStop(1, rgba(L.c2, 0.35 * k * (e.t < G ? u : 1)));
      ctx.fillStyle = gr; ctx.fillRect(X - R * 0.35, Y - 420, R * 0.7, 420);
      crescent(ctx, X, Y - 230 - (1 - u) * 40, 38, -0.4, GOLD, L.solid, k);
    } else if (look === 'b') {   // a gold seal stamp descending onto the circle
      const sy = Y - 60 - (1 - u) * 160, s = 30;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.9 * k); ctx.fillRect(X - s - 4, sy - s - 4, s * 2 + 8, s * 2 + 8);
      ctx.fillStyle = rgba('#c8902a', k); ctx.fillRect(X - s, sy - s, s * 2, s * 2);
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba('#fff2b0', k); ctx.lineWidth = 3; ctx.strokeRect(X - s * 0.7, sy - s * 0.7, s * 1.4, s * 1.4);
      ctx.beginPath(); ctx.moveTo(X - s * 0.7, sy); ctx.lineTo(X + s * 0.7, sy); ctx.moveTo(X, sy - s * 0.7); ctx.lineTo(X, sy + s * 0.7); ctx.stroke();
      glow(ctx, X, sy, 90, L.c3, 0.45 * k);
    } else {   // a giant crystal flower blooming over the centre
      flower(ctx, X, Y - 120, 18 + 22 * u, T * 0.7, L, k);
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X, Y - 60, R * (e.t < G ? 1.2 : 1.6), { color: L.c, intensity: e.t < G ? 0.45 : 0.6, glow: 0.35 }); } });
  return run;
}

export const ABILITIES_LADYMI = {
  ladymi_basic: { cast: basic },
  ladymi_skill: { cast: skill },
  ladymi_ult: { cast: ult },
};
