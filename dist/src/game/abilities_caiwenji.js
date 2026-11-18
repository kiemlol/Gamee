// CAI WENJI ไช่เหวินจี (C045, class mage = AD, plum-blossom folding fan; MyTeam Warlords 2026-10-31). Art = design c045_caiwenji #1 (+ costumes
// #7 / #10, assets/src/c045_caiwenji/install_cwj_hero.py / install_cwj_skins.py). User kit: "สกิล น้ำวนเรืองแสงสวยๆบนพื้น ดูดศัตรูบนพื้นเข้าหา
// ศูนย์กลาง 5 วิ / อัลติ ระเบิดน้ำหมู่แรงมาก ติดเปียกเลเวล 10 ตอนระเบิดสตั้น 2 วิ ออกแบบสวยๆเรืองแสง ทำ 3 แบบ".
//   caiwenji_basic  Water Note   a small glowing water orb from the fan (HeroProjectile 'orb'), `dmg` magic
//   caiwenji_skill  Whirlpool    a glowing WATER WHIRLPOOL opens on the ground at the aim (<= reach, radius r) for `dur` s: every GROUND foe
//                                inside slides toward the centre (`pull` px/s, faster near the middle; bosses x bossPull, knockResist
//                                trims normal foes up to half; FLYING foes are not pulled), every `tick` s `dmg` magic to foes inside.
//                                The pull stops when the whirlpool ends.
//   caiwenji_ult    Tidal Burst  water rises from the ground into a huge glowing sphere at the aim (<= reach) for `gather` s, then it BURSTS:
//                                every foe within r takes `dmg` magic, is soaked up to WET level `wetLv` (10; effects.js 'wet', the
//                                shared status - Zhen Ji's soak()) and STUNNED `stun` s (combat.js applyStatus: ccResist shortens it,
//                                bosses resist like every other stun; normal monsters are interrupted).
//   Trait Flowing Verse          her Water Notes deal +`poolBonus` (20%) to foes caught in her Whirlpool (KIT_HOOKS.outgoing.caiwenji)
// Skill looks (stats.skill.style, colour themes): a Moonlit Tide (default, aqua + lilac)  b Sapphire Deep  c Plum Spring  (CWJ_LOOK)
// Ult DESIGNS (stats.ult.style, independent of the skill look): a Tidal Fountain  b Water Dragon  c Lotus Tsunami  (CWJ_ULT)
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { KIT_HOOKS, dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { soak } from './abilities_zhenji.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const CWJ_LOOK = {
  a: { name: 'Moonlit Tide', c: '#5ae6ff', c2: '#e8fbff', c3: '#c89aff', solid: '#1a4a8a', d: '#0a1a3a', petal: null },
  b: { name: 'Sapphire Deep', c: '#3a8cff', c2: '#dff0ff', c3: '#7af0ff', solid: '#0e2a7a', d: '#050f30', petal: null },
  c: { name: 'Plum Spring', c: '#6af0e0', c2: '#fff4fa', c3: '#ff8ac8', solid: '#16606a', d: '#0a2a30', petal: '#ffb0d8' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const hy = (t) => t.y - (t.height || 80) * (t.scaleK || 1) * 0.5;
const lookOf = (style) => CWJ_LOOK[style] || CWJ_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function areaFoesOf(world, p) { return targetsFor(world, p.team || 'player').filter(liveA); }
function aimAt(p, aim, reach) {
  let dx = (aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300) - p.x, dy = (aim && aim.y != null ? aim.y : p.y) - p.y; const dl = Math.hypot(dx, dy) || 1;
  if (dl > reach) { dx *= reach / dl; dy *= reach / dl; }
  return { x: p.x + dx, y: p.y + dy, dx };
}

// trait Flowing Verse: +poolBonus on her basic hits against foes inside her Whirlpool
KIT_HOOKS.outgoing.caiwenji = (world, src, target, dmg, opts) => {
  const T = src && src.hero && src.hero.trait;
  if (!T || !T.poolBonus || opts.isSkill || opts.isUlt || opts.isDot || !(target && target._cwjPool > world.time)) return dmg;
  return dmg * (1 + T.poolBonus);
};

/** A water droplet: solid under-layer, a glow and a white glint. */
function drop(ctx, x, y, r, L, a) {
  if (r < 0.8 || a <= 0.01) return;
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.8 * a); ctx.beginPath(); ctx.arc(x, y, r * 1.15, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c, 0.95 * a); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(WHITE, 0.9 * a); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, TAU); ctx.fill();
}
/** A plum petal (look c). */
function petal(ctx, x, y, s, rot, col, a) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(col, 0.9 * a); ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.6, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(WHITE, 0.5 * a); ctx.beginPath(); ctx.ellipse(-s * 0.2, -s * 0.15, s * 0.45, s * 0.22, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

/** One water jet from the ground: a solid deep-blue body, a bright water core, white foam edges and a foamy crown on top. */
function jet(ctx, x, y, w, h, lean, L, k, T) {
  if (h < 4 || k <= 0.01) return;
  const sw = Math.sin(T * 7 + x * 0.01) * w * 0.15, tx = x + lean * h + sw, ty = y - h;
  const edge = (s) => {   // narrow at the ground, swelling upward, a rounded crown
    ctx.beginPath(); ctx.moveTo(x - w * s * 0.45, y);
    ctx.bezierCurveTo(x - w * s * 0.3, y - h * 0.45, tx - w * s * 1.15 + sw, ty + h * 0.35, tx - w * s * 0.95, ty + w * 0.25);
    ctx.quadraticCurveTo(tx, ty - w * 0.55 * s, tx + w * s * 0.95, ty + w * 0.25);
    ctx.bezierCurveTo(tx + w * s * 1.15 + sw, ty + h * 0.35, x + w * s * 0.3, y - h * 0.45, x + w * s * 0.45, y); ctx.closePath();
  };
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createLinearGradient(x, y, tx, ty); g.addColorStop(0, rgba(L.d, 0.95 * k)); g.addColorStop(0.4, rgba(L.solid, 0.92 * k)); g.addColorStop(1, rgba(L.c, 0.9 * k));
  ctx.fillStyle = g; edge(1); ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.85 * k); ctx.lineWidth = 2.5; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  const g2 = ctx.createLinearGradient(x, y, tx, ty); g2.addColorStop(0, rgba(L.c, 0.15 * k)); g2.addColorStop(0.7, rgba(L.c, 0.35 * k)); g2.addColorStop(1, rgba(L.c2, 0.5 * k));
  ctx.fillStyle = g2; edge(0.6); ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.7 * k); ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {   // white streaks rushing up the jet
    const u = (T * 2.2 + i / 3 + x * 0.003) % 1, off = (i - 1) * w * 0.35, yy = y - h * u, xx = x + (tx - x) * u + off * (0.5 + u * 0.6);
    ctx.beginPath(); ctx.moveTo(xx, yy + h * 0.12); ctx.lineTo(xx + lean * h * 0.1, yy); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 6; i++) {   // the foam crown: white puffs with a blue rim
    const a = -Math.PI / 2 + (i - 2.5) * 0.55 + Math.sin(T * 6 + i) * 0.1, r = w * (0.32 + 0.1 * ((i * 37) % 3)), d = w * 0.7;
    const px = tx + Math.cos(a) * d, py = ty + w * 0.35 + Math.sin(a) * d * 0.6;
    ctx.fillStyle = rgba(L.solid, 0.9 * k); ctx.beginPath(); ctx.arc(px, py, r * 1.15, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(WHITE, 0.95 * k); ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(L.c2, 0.9 * k); ctx.beginPath(); ctx.arc(px + r * 0.2, py + r * 0.25, r * 0.55, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, tx, ty + w * 0.3, w * 1.5, L.c, 0.22 * k);
}
const JETS = [[-0.62, 0.12, 150, -0.35], [0.62, 0.12, 160, 0.35], [-0.3, 0.15, 230, -0.15], [0.3, 0.15, 220, 0.18], [0, 0.22, 340, 0]];   // [x / r, width / r, height px, lean]

// ================================================================================================== basic: Water Note
function basic(world, p, aim) {
  const b = S(p).basic, L = lookOf((S(p).skill || {}).style), m = handPos(p, aim.angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'orb', speed: b.speed, dmg: b.dmg,
    color: L.c, core: WHITE, streak: L.solid, glow: 90, kind: 'ice', life: b.range / b.speed, radius: 14, size: 0.8,
    onHit(w, t, q) { w.particles.burst('spark', q.x, q.y - q.z, 8, { colors: [WHITE, L.c2, L.c], speed: 0.9 }); } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.5);
  sfx(world, 'ice', p.x, { vol: 0.22, pitch: 1.7 + Math.random() * 0.2 });
}

// ================================================================================================== skill: Whirlpool
function skill(world, p, aim) {
  const b = S(p).skill, L = lookOf(b.style), A = aimAt(p, aim, b.reach), X = A.x, Y = A.y, R = b.r;
  p.facing = A.dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'WHIRLPOOL', L.c2); shout(p, 'whirl', 0.8, 1.4);
  sfx(world, 'portal', X, { pitch: 1.3, vol: 0.45 }); sfx(world, 'ice', X, { pitch: 0.7, vol: 0.4 });
  world.fx.ring(X, Y, 10, R, L.solid, 0.4, 8); world.fx.ring(X, Y, 10, R * 0.95, L.c, 0.4, 5);
  const run = { x: X, y: Y, pulled: new Set(), moved: 0, ticks: 0, hits: 0, on: true, endT: world.time + b.dur };
  const FOAM = []; for (let i = 0; i < 26; i++) FOAM.push([Math.random() * TAU, 0.15 + Math.random() * 0.85, 2 + Math.random() * 4, Math.random()]);
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.8, data: { tick: b.tick }, update(e, w, dt) {
    if (e.t >= b.dur) { run.on = false; return; }   // the pull stops with the whirlpool
    for (const t of foesOf(w, p)) {
      const dx = X - t.x, dy = Y - t.y, dl = Math.hypot(dx, dy);
      if (dl > R) continue;
      t._cwjPool = w.time + 0.25;
      if (t.flying || dl < 8) continue;   // flyers float over the water; at the centre already
      const mul = t.boss ? b.bossPull : 1 - Math.min(0.5, t.knockResist || 0);
      const sp = b.pull * mul * (0.6 + 0.4 * (1 - dl / R)) * dt, mv = Math.min(sp, dl - 6);
      if (mv <= 0) continue;
      t.x += dx / dl * mv; t.y += dy / dl * mv; run.moved += mv; run.pulled.add(t);
      if (Math.random() < dt * 5) w.particles.emit('spark', t.x, t.y - 6, { n: 1, colors: [WHITE, L.c2, L.c], speed: 0.4 });
    }
    e.data.tick -= dt;
    if (e.data.tick <= 0) {
      e.data.tick += b.tick; run.ticks++;
      for (const t of areaFoesOf(w, p)) { if (Math.hypot(t.x - X, t.y - Y) > R) continue; if (dealDamage(w, t, b.dmg, { source: p, kind: 'ice', dmgType: 'magic', isSkill: true, crit: false, color: L.c, flash: 0.06, aoe: true }) > 0) run.hits++; }   // AREA tick
      sfx(w, 'ice', X, { pitch: 1.2 + Math.random() * 0.3, vol: 0.2 });
    }
  }, ground(e, ctx, w) {   // the whirlpool: a solid deep-water disc, glowing spiral arms, foam rings, a bright eye
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 3) * (e.t < b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / 0.8));
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over';
    const g0 = ctx.createRadialGradient(0, 0, R * 0.05, 0, 0, R);
    g0.addColorStop(0, rgba(L.d, 0.97 * k)); g0.addColorStop(0.5, rgba(L.solid, 0.92 * k)); g0.addColorStop(0.9, rgba(L.solid, 0.82 * k)); g0.addColorStop(1, rgba(L.solid, 0.5 * k));
    ctx.fillStyle = g0; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.solid, 0.9 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, R * 0.97, 0, TAU); ctx.stroke();
    ctx.lineCap = 'round';
    const g1 = ctx.createRadialGradient(0, 0, 0, 0, 0, R); g1.addColorStop(0, rgba(L.c, 0.55 * k)); g1.addColorStop(0.35, rgba(L.c, 0.2 * k)); g1.addColorStop(1, rgba(L.c, 0.06 * k));
    ctx.fillStyle = g1; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    const spin = T * 2.6;
    for (let arm = 0; arm < 4; arm++) {   // 4 logarithmic spiral arms turning inward
      const a0 = spin + arm * TAU / 4;
      for (const [lw, col, al, comp] of [[12, L.solid, 0.95, 'source-over'], [7, L.c, 0.95, 'source-over'], [3, L.c2, 0.8, 'lighter']]) {
        ctx.globalCompositeOperation = comp; ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = lw; ctx.beginPath();
        for (let i = 0; i <= 26; i++) { const u = i / 26, r = R * (0.08 + 0.88 * u), a = a0 + u * 4.2; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.stroke();
      }
    }
    for (let i = 0; i < 3; i++) { const u = ((T * 0.6 + i / 3) % 1), r = R * (1 - u); ctx.strokeStyle = rgba(i === 1 ? L.c3 : L.c2, 0.7 * k * Math.sin(u * Math.PI)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, spin * 1.5 + i, spin * 1.5 + i + 4.6); ctx.stroke(); }   // foam rings closing in
    for (const [a0, r0, s, ph] of FOAM) { const u = (ph + T * 0.35) % 1, r = R * r0 * (1 - u * 0.85), a = a0 + spin * (1.8 + (1 - r0) * 2) + u * 3; ctx.fillStyle = rgba(WHITE, 0.85 * k * Math.sin(u * Math.PI)); ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, R * 0.3, L.c2, 0.7 * k); glow(ctx, 0, 0, R * 0.7, L.c3, 0.18 * k);
    ctx.restore();
  }, top(e, ctx, w) {   // a low spray of glowing droplets spinning above the water (+ plum petals in look c)
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 3) * (e.t < b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / 0.8));
    if (k <= 0.01) return;
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const u = (T * 0.5 + i / 14) % 1, a = i * 2.39 + T * 3 + u * 4, r = R * (0.95 - u * 0.8);
      const x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r * SQ - 10 - Math.sin(u * Math.PI) * 26;
      if (L.petal && i % 2) petal(ctx, x, y, 6, a * 2, L.petal, k * Math.sin(u * Math.PI)); else drop(ctx, x, y, 3 + 2 * (1 - u), L, k * Math.sin(u * Math.PI));
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const t of run.pulled) if (live(t) && e.t < b.dur && Math.hypot(t.x - X, t.y - Y) <= R) {   // a swirl of water round the ankles of everyone caught
      const a0 = T * 6 + (t.id || 0); ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(t.x, t.y - 6, 26, 9, 0, a0, a0 + 3.6); ctx.stroke();
    }
    ctx.restore();
  }, lights(e, Lt) { if (e.t < b.dur + 0.3) Lt.add(X, Y - 20, R * 1.2, { color: L.c, intensity: 0.45, glow: 0.3 }); } });
  return run;
}

// ================================================================================================== ult: Tidal Burst (3 DESIGNS)
// stats.ult.style picks one of 3 different DESIGNS (independent of stats.skill.style; user 2026-10-31: ult looks = different designs):
//   a Tidal Fountain  water spirals up into a glowing sphere, then bursts into a column of jets with foam crowns
//   b Water Dragon    a sapphire water dragon coils up out of the circle, dives and crashes: a ring of jets bursts outward
//   c Lotus Tsunami   a giant water lotus bud rises, blooms open and releases a ring tsunami that rolls outward
// Same mechanics for all three: at `gather` s every foe within r takes dmg, WET up to wetLv, STUN stun s.
export const CWJ_ULT = {
  a: { name: 'Tidal Fountain', c: '#5ae6ff', c2: '#e8fbff', c3: '#c89aff', solid: '#1a4a8a', d: '#0a1a3a', petal: null },
  b: { name: 'Water Dragon', c: '#3a9cff', c2: '#e0f4ff', c3: '#ffd66a', solid: '#0e2a7a', d: '#050f30', petal: null },
  c: { name: 'Lotus Tsunami', c: '#5ae6e0', c2: '#f4fffd', c3: '#ff8ac8', solid: '#155a6a', d: '#08262e', petal: '#ffb0d8' },
};

/** A thick glowing water stroke along pts [[x, y, width], ...]: solid dark rim, water body, white core. */
function waterRope(ctx, pts, L, k) {
  if (pts.length < 2 || k <= 0.01) return;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [add, col, al, comp, mul] of [[8, L.d, 0.9, 'source-over', 1], [0, L.solid, 0.95, 'source-over', 1], [0, L.c, 0.95, 'source-over', 0.7], [0, WHITE, 0.6, 'lighter', 0.25]]) {
    ctx.globalCompositeOperation = comp; ctx.strokeStyle = rgba(col, al * k);
    for (let i = 1; i < pts.length; i++) { ctx.lineWidth = (pts[i][2] * mul) + add; ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); }
  }
}

/** The dragon head at (x, y) looking along angle a, size s: snout, jaw, gold horns + whiskers, a glowing eye. */
function dragonHead(ctx, x, y, a, s, L, k, T) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (Math.cos(a) < 0) ctx.scale(1, -1);
  ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round';
  for (let i = 0; i < 6; i++) {   // a mane of white foam flames streaming back
    const a = 2.3 + i * 0.32 + Math.sin(T * 9 + i) * 0.12, l = s * (0.8 + 0.25 * (i % 2));
    ctx.fillStyle = rgba(L.solid, 0.9 * k); ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.05); ctx.lineTo(-s * 0.2 + Math.cos(a - 0.2) * l * 0.5, -s * 0.05 + Math.sin(a - 0.2) * l * 0.5); ctx.lineTo(-s * 0.2 + Math.cos(a) * l, -s * 0.05 + Math.sin(a) * l); ctx.lineTo(-s * 0.2 + Math.cos(a + 0.25) * l * 0.5, -s * 0.05 + Math.sin(a + 0.25) * l * 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba(L.c2, 0.95 * k); ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.05); ctx.lineTo(-s * 0.2 + Math.cos(a) * l * 0.85, -s * 0.05 + Math.sin(a) * l * 0.85); ctx.lineTo(-s * 0.2 + Math.cos(a + 0.15) * l * 0.4, -s * 0.05 + Math.sin(a + 0.15) * l * 0.4); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = rgba(L.c3, 0.95 * k); ctx.lineWidth = s * 0.12; ctx.lineCap = 'round';   // gold horns
  ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.3); ctx.quadraticCurveTo(-s * 0.6, -s * 0.9, -s * 1.05, -s * 0.7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.05, -s * 0.32); ctx.quadraticCurveTo(-s * 0.3, -s * 0.95, -s * 0.7, -s * 1.0); ctx.stroke();
  const head = () => { ctx.beginPath(); ctx.moveTo(-s * 0.45, -s * 0.4); ctx.quadraticCurveTo(s * 0.3, -s * 0.5, s * 0.95, -s * 0.12); ctx.lineTo(s * 1.0, s * 0.05); ctx.quadraticCurveTo(s * 0.5, s * 0.08, s * 0.3, s * 0.18); ctx.lineTo(s * 0.85, s * 0.32); ctx.quadraticCurveTo(s * 0.2, s * 0.55, -s * 0.45, s * 0.4); ctx.closePath(); };
  ctx.fillStyle = rgba(L.solid, 0.97 * k); head(); ctx.fill(); ctx.strokeStyle = rgba(L.d, 0.9 * k); ctx.lineWidth = 4; ctx.stroke();
  const g = ctx.createLinearGradient(0, -s * 0.5, 0, s * 0.4); g.addColorStop(0, rgba(L.c2, 0.95 * k)); g.addColorStop(0.5, rgba(L.c, 0.9 * k)); g.addColorStop(1, rgba(L.solid, 0.6 * k));
  ctx.save(); ctx.scale(0.86, 0.8); ctx.fillStyle = g; head(); ctx.fill(); ctx.restore();
  ctx.strokeStyle = rgba(L.c3, 0.9 * k); ctx.lineWidth = s * 0.05;   // whiskers
  for (const sg of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 0.8, s * 0.02); ctx.quadraticCurveTo(s * 1.2, s * 0.3 * sg + Math.sin(T * 8) * s * 0.1, s * 1.6, s * 0.15 * sg); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, s * 0.25, -s * 0.2, s * 0.4, L.c3, 0.9 * k);
  ctx.fillStyle = rgba(WHITE, k); ctx.beginPath(); ctx.ellipse(s * 0.25, -s * 0.2, s * 0.12, s * 0.07, 0.3, 0, TAU); ctx.fill();
  ctx.restore();
}

/** One lotus petal of water from the base (x, y) along screen angle a (0 = straight up), length l, width wd. */
function lotusPetal(ctx, x, y, a, l, wd, L, k, back) {
  if (l < 3 || k <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const shape = (m) => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-wd * m, -l * 0.3, -wd * 0.8 * m, -l * 0.8, 0, -l * (0.6 + 0.4 * m)); ctx.bezierCurveTo(wd * 0.8 * m, -l * 0.8, wd * m, -l * 0.3, 0, 0); ctx.closePath(); };
  ctx.globalCompositeOperation = 'source-over';
  const go = ctx.createLinearGradient(0, 0, 0, -l); go.addColorStop(0, rgba(back ? L.d : L.solid, 0.97 * k)); go.addColorStop(0.55, rgba(back ? L.solid : L.c, 0.95 * k)); go.addColorStop(1, rgba(L.c3, 0.97 * k));
  ctx.fillStyle = go; shape(1); ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.85 * k); ctx.lineWidth = 2.5; ctx.stroke();
  const g = ctx.createLinearGradient(0, 0, 0, -l); g.addColorStop(0, rgba(L.c, (back ? 0.5 : 0.85) * k)); g.addColorStop(0.7, rgba(L.c2, (back ? 0.5 : 0.85) * k)); g.addColorStop(1, rgba(L.c3, 0.95 * k));
  ctx.fillStyle = g; shape(0.62); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.6 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -l * 0.1); ctx.lineTo(0, -l * 0.75); ctx.stroke();
  ctx.restore();
}

/** Half of the ring tsunami (front = the half nearer the camera): a rolling water band with a white foam crest. */
function tsunamiHalf(ctx, X, Y, r, hgt, L, k, T, front) {
  if (r < 4 || k <= 0.01) return;
  const N = 40, a0 = front ? 0 : Math.PI, base = [], crest = [];
  for (let i = 0; i <= N; i++) {
    const a = a0 + i / N * Math.PI, wob = 1 + 0.12 * Math.sin(a * 9 + T * 10);
    base.push([X + Math.cos(a) * r, Y + Math.sin(a) * r * SQ]);
    crest.push([X + Math.cos(a) * r * 0.94, Y + Math.sin(a) * r * 0.94 * SQ - hgt * wob]);
  }
  const band = () => { ctx.beginPath(); ctx.moveTo(base[0][0], base[0][1]); for (const q of base) ctx.lineTo(q[0], q[1]); for (let i = crest.length - 1; i >= 0; i--) ctx.lineTo(crest[i][0], crest[i][1]); ctx.closePath(); };
  ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createLinearGradient(X, Y + (front ? r * SQ : -r * SQ), X, Y + (front ? r * SQ : -r * SQ) - hgt);
  g.addColorStop(0, rgba(L.d, 0.95 * k)); g.addColorStop(0.5, rgba(L.solid, 0.95 * k)); g.addColorStop(1, rgba(L.c, 0.95 * k));
  ctx.fillStyle = g; band(); ctx.fill(); ctx.strokeStyle = rgba(L.d, 0.8 * k); ctx.lineWidth = 3; ctx.stroke();
  ctx.lineCap = 'round'; ctx.strokeStyle = rgba(WHITE, 0.95 * k); ctx.lineWidth = 6;   // the foam crest
  ctx.beginPath(); crest.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
  ctx.fillStyle = rgba(WHITE, 0.95 * k);
  for (let i = 0; i < crest.length; i += 3) { const q = crest[i]; ctx.beginPath(); ctx.arc(q[0], q[1] - 3, 4 + 3 * ((i * 7) % 3), 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.6 * k); ctx.lineWidth = 3;
  ctx.beginPath(); crest.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1] + hgt * 0.35) : ctx.moveTo(q[0], q[1] + hgt * 0.35))); ctx.stroke();
}

// ---- design a: Tidal Fountain
function fountainTop(ctx, D) {
  const { e, X, Y, R, H, G, L, T, STR } = D;
  if (e.t < G) {   // GATHER: streams of water spiral up from the circle into a swelling glowing sphere
    const u = e.t / G, cy = Y - H, r = 18 + 52 * u * u;
    for (const [a0, s] of STR) {
      ctx.lineCap = 'round';
      for (const [lw, col, al, comp] of [[10, L.solid, 0.7, 'source-over'], [6, L.c, 0.9, 'lighter'], [2, WHITE, 0.9, 'lighter']]) {
        ctx.globalCompositeOperation = comp; ctx.strokeStyle = rgba(col, al * Math.min(1, u * 3)); ctx.lineWidth = lw * s; ctx.beginPath();
        for (let i = 0; i <= 14; i++) { const v = i / 14, a = a0 + T * 3 + v * 2.2, rr = R * (1 - v) + r * 0.6 * v; const x = X + Math.cos(a) * rr, y = Y + Math.sin(a) * rr * SQ - v * H; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.8); ctx.beginPath(); ctx.arc(X, cy, r * 1.08, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, cy, r * 3, L.c, 0.8);
    const g = ctx.createRadialGradient(X - r * 0.3, cy - r * 0.35, r * 0.1, X, cy, r); g.addColorStop(0, rgba(WHITE, 0.95)); g.addColorStop(0.5, rgba(L.c, 0.8)); g.addColorStop(1, rgba(L.c3, 0.9));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, cy, r * (1 + 0.04 * Math.sin(T * 20)), 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.95); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X, cy, r * 1.05, T * 5, T * 5 + 4); ctx.stroke();
    return;
  }
  // BURST: a towering column of water jets with foam crowns, a crown splash wall, droplets raining back down
  const v = Math.min(1, (e.t - G) / 1.6), k = 1 - v, rise = Math.min(1, (e.t - G) * 6) * (1 - v * 0.6);
  if (k <= 0.01) return;
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 120 * rise, R * 1.1, L.c, 0.2 * k);
  for (const [ox, w0, h0, lean] of JETS) jet(ctx, X + ox * R, Y + Math.abs(ox) * 20, w0 * R, h0 * rise, lean * (1 + v), L, Math.max(0, Math.min(1, 2.2 * (1 - v) - 0.6)), T);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 20, R * 0.5, L.c2, 0.3 * k);
  for (let i = 0; i < 3; i++) { const rr = R * (0.5 + v * 1.2) + i * 18; ctx.globalCompositeOperation = i === 2 ? 'source-over' : 'lighter'; ctx.strokeStyle = rgba(i === 2 ? L.solid : i ? L.c : L.c2, 0.85 * k); ctx.lineWidth = i === 2 ? 7 : 5 - i; ctx.beginPath(); ctx.ellipse(X, Y, rr, rr * SQ, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke(); }
  splashDrops(ctx, D, v, k);
}

// ---- design b: Water Dragon
/** Head position of the dragon at time tau (0..G): coils up around the centre, then dives onto it. */
function dragonAt(D, tau) {
  const { X, Y, R, G } = D, up = 0.62 * G;
  if (tau <= 0) return [X + R * 0.85, Y + 6, 0];
  if (tau < up) { const q = tau / up, a = q * 2.6 * Math.PI, rr = R * (0.85 - 0.45 * q); return [X + Math.cos(a) * rr, Y + Math.sin(a) * rr * SQ - q * q * 250 - q * 40, q]; }
  const q = Math.min(1, (tau - up) / (G - up)), s = q * q, a = 2.6 * Math.PI, r0 = R * 0.4, x0 = X + Math.cos(a) * r0, y0 = Y + Math.sin(a) * r0 * SQ - 290;
  return [x0 + (X - x0) * s, y0 + (Y - 10 - y0) * s - Math.sin(q * Math.PI) * 60, 1];
}
function dragonTop(ctx, D) {
  const { e, X, Y, R, G, L, T } = D;
  if (e.t < G + 0.05) {   // the water dragon: a trail of its own past head positions = the body
    const N = 30, lag = 0.42, pts = [];
    for (let i = N; i >= 0; i--) { const tau = Math.min(e.t, G) - lag * i / N, q = dragonAt(D, tau); pts.push([q[0], q[1], 10 + 38 * Math.sin(Math.min(1, (1 - i / N) * 1.4) * Math.PI * 0.5) + 6 * Math.sin(i * 0.9 + T * 12) * (1 - i / N)]); }
    const k = Math.min(1, e.t * 6);
    ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < pts.length; i += 5) glow(ctx, pts[i][0], pts[i][1], 50, L.c, 0.25 * k);
    waterRope(ctx, pts, L, k);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.c2, 0.95 * k);   // dorsal fins
    for (let i = 4; i < pts.length - 3; i += 4) { const [x, y, wd] = pts[i], [x2, y2] = pts[i + 1], a = Math.atan2(y2 - y, x2 - x) - Math.PI / 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * wd * 0.4, y + Math.sin(a) * wd * 0.4); ctx.lineTo(x + Math.cos(a) * wd * 1.1 - Math.cos(a + 1.57) * 8, y + Math.sin(a) * wd * 1.1 - Math.sin(a + 1.57) * 8); ctx.lineTo(x2 + Math.cos(a) * wd * 0.4, y2 + Math.sin(a) * wd * 0.4); ctx.closePath(); ctx.fill(); }
    const h = pts[pts.length - 1], h0 = pts[pts.length - 3];
    dragonHead(ctx, h[0], h[1], Math.atan2(h[1] - h0[1], h[0] - h0[0]), 78, L, k, T);
    for (let i = 0; i < 3; i++) { const q = pts[Math.max(0, pts.length - 1 - i * 8)]; if (Math.random() < 0.5) drop(ctx, q[0] + (Math.random() - 0.5) * 30, q[1] + Math.random() * 20, 3, L, k); }
    if (e.t < G) return;
  }
  // CRASH: a ring of jets bursting OUTWARD around the impact, a dome splash at the centre, droplets
  const v = Math.min(1, (e.t - G) / 1.6), k = 1 - v, rise = Math.min(1, (e.t - G) * 6) * (1 - v * 0.6), kj = Math.max(0, Math.min(1, 2.2 * (1 - v) - 0.6));
  if (k <= 0.01) return;
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 60, R * 1.2, L.c, 0.25 * k);
  const ring = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3; ring.push([a, Math.sin(a)]); }
  ring.sort((p1, p2) => p1[1] - p2[1]);   // back jets first
  for (const [a] of ring) jet(ctx, X + Math.cos(a) * R * 0.62, Y + Math.sin(a) * R * 0.62 * SQ, R * 0.1, (120 + 50 * Math.abs(Math.cos(a * 3))) * rise, Math.cos(a) * 0.7 * (1 + v), L, kj, T);
  const dr = R * 0.42 * (0.6 + rise * 0.5), dh = 110 * rise;   // the dome
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.92 * kj); ctx.beginPath(); ctx.ellipse(X, Y, dr, dh, 0, Math.PI, TAU); ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.9 * kj); ctx.lineWidth = 3; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; const gd = ctx.createRadialGradient(X - dr * 0.3, Y - dh * 0.7, 4, X, Y - dh * 0.4, dr); gd.addColorStop(0, rgba(WHITE, 0.8 * kj)); gd.addColorStop(1, rgba(L.c, 0.3 * kj));
  ctx.fillStyle = gd; ctx.beginPath(); ctx.ellipse(X, Y, dr * 0.9, dh * 0.92, 0, Math.PI, TAU); ctx.fill();
  for (let i = 0; i < 2; i++) { const rr = R * (0.6 + v * 1.4) + i * 22; ctx.globalCompositeOperation = i ? 'lighter' : 'source-over'; ctx.strokeStyle = rgba(i ? L.c2 : L.solid, 0.85 * k); ctx.lineWidth = i ? 4 : 8; ctx.beginPath(); ctx.ellipse(X, Y, rr, rr * SQ, 0, 0, TAU); ctx.stroke(); }
  splashDrops(ctx, D, v, k);
}

// ---- design c: Lotus Tsunami
function lotusGround(ctx, D, k) {   // lotus pads floating on the flooded circle
  const { X, Y, R, L } = D;
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + 0.4, x = X + Math.cos(a) * R * 0.72, y = Y + Math.sin(a) * R * 0.72 * SQ, r = 26 + (i % 3) * 6;
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.85 * k); ctx.beginPath(); ctx.ellipse(x, y, r, r * SQ, 0, 0.35, TAU - 0.05); ctx.lineTo(x, y); ctx.fill();
    ctx.fillStyle = rgba(L.c, 0.75 * k); ctx.beginPath(); ctx.ellipse(x, y, r * 0.8, r * 0.8 * SQ, 0, 0.4, TAU - 0.1); ctx.lineTo(x, y); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.6 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r * 0.8, r * 0.8 * SQ, 0, 0.4, TAU - 0.1); ctx.stroke();
  }
}
function lotusTop(ctx, D) {
  const { e, X, Y, R, G, L, T } = D;
  const pre = e.t < G, u = Math.min(1, e.t / G), post = Math.max(0, e.t - G);
  // the flower: a closed bud rising and swelling, then it blooms wide open and fades
  const grow = pre ? 0.45 + 0.55 * u : 1, open = pre ? 0.18 + 0.25 * u : Math.min(1.45, 0.43 + post * 5), fk = pre ? Math.min(1, e.t * 5) : Math.max(0, 1 - post / 0.9);
  const bx = X, by = Y - 14 - (pre ? 40 * u : 40 + Math.min(0.5, post) * 80), L0 = 200 * grow;
  const v = Math.min(1, post / 1.6), k = 1 - v, r = R * (0.25 + 1.15 * (1 - Math.pow(1 - Math.min(1, post / 0.9), 2))), hgt = 70 * (1 - Math.min(1, post / 1.4));
  if (!pre && k > 0.01) tsunamiHalf(ctx, X, Y, r, hgt, L, Math.min(1, k * 1.4), T, false);   // the back half of the ring wave
  if (!pre && k > 0.01) {
    tsunamiHalf(ctx, X, Y, r, hgt, L, Math.min(1, k * 1.4), T, true);                                                     // the front half
    for (let i = 0; i < 14; i++) {                                                                                          // petals blown out on the wave
      const a = i / 14 * TAU + i, rr = r * (0.7 + 0.3 * ((i * 5) % 3) / 2), x = X + Math.cos(a) * rr, y = Y + Math.sin(a) * rr * SQ - hgt * 0.8 - 20 * Math.sin(post * 4 + i);
      petal(ctx, x, y, 7, a + T * 4, L.petal || L.c3, k);
    }
    splashDrops(ctx, D, v, k);
  }
  if (fk > 0.01) {
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, bx, by - L0 * 0.5, L0 * 1.2, L.c, 0.45 * fk); glow(ctx, bx, by - L0 * 0.4, L0 * 0.6, L.c3, 0.35 * fk);
    for (let i = 0; i < 6; i++) lotusPetal(ctx, bx + (i - 2.5) * L0 * 0.07, by, (i - 2.5) / 2.5 * open * 0.85, L0 * 0.9, L0 * 0.34, L, fk, true);   // back row
    for (const i of [0, 4, 1, 3, 2]) lotusPetal(ctx, bx + (i - 2) * L0 * 0.09, by + 6, (i - 2) / 2 * open, L0 * (i === 2 ? 1 : 0.94), L0 * 0.4, L, fk, false);              // front row
    if (!pre) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, bx, by - 30, 60, '#fff0a0', 0.8 * fk); }               // the golden heart as it opens
  }
}

/** Droplets thrown out by a burst, arcing up and falling back (+ petals in a petal palette). */
function splashDrops(ctx, D, v, k) {
  const { e, X, Y, G, L, T, SPL } = D;
  for (const [dx, dy, up, r, ci] of SPL) {
    const s = Math.min(1, (e.t - G) * 1.4), x = X + dx * s, y = Y + dy * s - up * Math.sin(Math.min(1, s * 1.1) * Math.PI) * (1 - v * 0.3);
    if (L.petal && ci === 4) petal(ctx, x, y, 7, x * 0.05 + T * 3, L.petal, k); else drop(ctx, x, y, r, L, k);
  }
}

const ULT_TOP = { a: fountainTop, b: dragonTop, c: lotusTop };

function ult(world, p, aim) {
  const b = S(p).ult, look = CWJ_ULT[b.style] ? b.style : 'a', L = CWJ_ULT[look], A = aimAt(p, aim, b.reach), X = A.x, Y = A.y, R = b.r, H = 90;
  p.facing = A.dx >= 0 ? 1 : -1; p.poseF = 2; p.poseT = 0.7; p.casting = Math.max(p.casting || 0, 0.45);
  floatLabel(world, p, 'TIDAL BURST', L.c2); shout(p, 'burst', 1, 2.2, true);
  world.fx.flashScreen && world.fx.flashScreen(L.c2, 0.18, 0.3);
  sfx(world, 'portal', X, { pitch: 0.6, vol: 0.55 }); sfx(world, 'holy', X, { pitch: 0.8, vol: 0.35 });
  const run = { x: X, y: Y, look, burst: false, hit: [], wet: [], stunned: 0 };
  const SPL = []; for (let i = 0; i < 46; i++) { const q = Math.random() * TAU, v = R * (0.5 + Math.random() * 0.9); SPL.push([Math.cos(q) * v, Math.sin(q) * v * SQ, 140 + Math.random() * 260, 3 + Math.random() * 5, i % 5]); }
  const STR = []; for (let i = 0; i < 10; i++) STR.push([i / 10 * TAU + Math.random() * 0.3, 0.7 + Math.random() * 0.3]);
  const G = b.gather, D = { e: null, X, Y, R, H, G, L, T: 0, SPL, STR, run };
  spawnEffect(world, { x: X, y: Y, life: G + 1.6, topLayer: true, update(e, w, dt) {
    if (e.t < G) { if (Math.random() < dt * 30) { const q = Math.random() * TAU; w.particles.emit('spark', X + Math.cos(q) * R, Y + Math.sin(q) * R * SQ, { n: 1, colors: [WHITE, L.c2, L.c], speed: 0.4 }); } return; }
    if (run.burst) return;
    run.burst = true;
    for (const t of areaFoesOf(w, p)) {   // AREA burst
      if (Math.hypot(t.x - X, t.y - Y) > R) continue;
      const d = dealDamage(w, t, b.dmg, { source: p, kind: 'ice', dmgType: 'magic', isUlt: true, crit: false, color: L.c2, flash: 0.2, aoe: true }) || 0;
      run.hit.push([t, d]);
      if (!live(t)) continue;
      const lv = soak(t, p, b.wetLv); run.wet.push([t, lv]);
      applyStatus(t, { stun: b.stun, source: p });
      if (t.status && t.status.stun > 0) run.stunned++;
      floatLabel(w, t, `WET Lv${lv} + STUN`, L.c2);
    }
    w.fx.ring(X, Y, 10, R * 1.25, L.solid, 0.55, 12); w.fx.ring(X, Y, 10, R * 1.15, L.c, 0.5, 8); w.fx.ring(X, Y, 6, R * 0.7, L.c2, 0.4, 6);
    w.particles.burst('spark', X, Y - H, 60, { colors: [WHITE, L.c2, L.c, L.c3], speed: 3.2 });
    w.shake && w.shake(10, 0.35); w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.22, 0.15);
    sfx(w, 'explosion', X, { pitch: 0.7, vol: 0.7 }); sfx(w, 'ice', X, { pitch: 0.5, vol: 0.6 }); sfx(w, 'holy', X, { pitch: 1.4, vol: 0.4 });
  }, ground(e, ctx, w) {   // the telegraph: a glowing tide circle filling in, then the flooded ground fading
    const T = (w && w.time) || e.t, u = Math.min(1, e.t / G), post = Math.max(0, e.t - G), k = e.t < G ? Math.min(1, e.t * 4) : Math.max(0, 1 - post / 1.6);
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(L.solid, (e.t < G ? 0.45 + 0.35 * u : 0.8) * k); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.solid, 0.95 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    if (e.t < G) { ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * u, 0, TAU); ctx.stroke(); }
    for (let i = 0; i < 3; i++) { const v = (T * 0.8 + i / 3) % 1; ctx.strokeStyle = rgba(i === 1 ? L.c3 : L.c, 0.6 * k * (1 - v)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * (0.3 + 0.7 * v), 0, TAU); ctx.stroke(); }
    glow(ctx, 0, 0, R, L.c, 0.18 * k);
    ctx.restore();
    if (look === 'c') { ctx.save(); lotusGround(ctx, D, k); ctx.restore(); }
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t; D.e = e; D.T = T;
    ctx.save();
    ULT_TOP[look](ctx, D);
    if (e.t >= G) {   // soaked + stunned foes: a soft glow and water drops circling over the head
      const k = 1 - Math.min(1, (e.t - G) / 1.6);
      ctx.globalCompositeOperation = 'lighter';
      for (const [t] of run.wet) {
        if (!live(t)) continue; const th = (t.height || 80) * (t.scaleK || 1), st = t.status && t.status.stun > 0 ? 1 : 0.3, kk = Math.min(1, st + k);
        glow(ctx, t.x, t.y - th * 0.5, th * 0.6, L.c, 0.2 * kk);
        for (let i = 0; i < 3; i++) { const a = T * 5 + i * TAU / 3; drop(ctx, t.x + Math.cos(a) * 20, t.y - th - 10 + Math.sin(a) * 6, 4, L, kk); ctx.globalCompositeOperation = 'lighter'; }
      }
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X, Y - 60, R * (e.t < G ? 1.1 : 1.6), { color: L.c, intensity: e.t < G ? 0.45 : 0.6, glow: 0.35 }); } });
  return run;
}

export const ABILITIES_CAIWENJI = {
  caiwenji_basic: { cast: basic },
  caiwenji_skill: { cast: skill },
  caiwenji_ult: { cast: ult },
};
