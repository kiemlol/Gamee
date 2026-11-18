// LADY DU ตู้ฮูหยิน (C093, class bomber = BM, ONE round silver rose bomb; MyTeam Warlords 2026-10-31). Art = design c093_dufuren #5
// (+ costume d09). User kit: "สกิล ระเบิดดอกไม้ ปาระเบิดดอกไม้หลากสีเรืองแสงลงพื้น ระเบิด stun 2 วิ / อัลติ ปาระเบิดดอกไม้ใส่ศัตรู ยังไม่ระเบิด
// ติดตัวศัตรูเคลื่อนที่ตาม เรืองแสงนับถอยหลัง 3 วิ แล้วระเบิดรุนแรง stun 3 วิ โดนทุกคนรอบๆ ดอกไม้หลากสีเรืองแสงพุ่งออกมา / skill 3 แบบ ult 3 แบบ".
//   basic        bomber_basic (Bomb Toss, the BM job basic) + trait Blast Splash (the BM job trait) - unchanged
//   dufuren_skill  Flower Bomb   lobs a glowing multi-coloured flower bomb (arc, `flight` s) to the aim point (<= `reach`; a bot aims at
//                                its target); it bursts on the ground: every foe within `r` takes `dmg` and is STUNNED `stun` (2) s
//                                (combat.js applyStatus: boss ccResist shortens it).
//   dufuren_ult    Blooming Time-Bomb   lobs a flower bomb AT the foe nearest the aim (<= `reach`); it does NOT explode - it STICKS to that
//                                foe and moves with it, glowing, with a 3-2-1 COUNTDOWN (big numbers + a shrinking ring + a ground ring
//                                showing the blast) for `fuse` (3) s, then explodes: every foe within `r` of the bomb takes `dmg` and is
//                                STUNNED `stun` (3) s, and glowing multi-coloured flowers burst out.
//                                If the stuck foe dies (or vanishes from the world) before the fuse ends, the bomb DROPS where the foe was
//                                and keeps counting there - it still explodes on time at that spot. No foe in reach: it lands on the
//                                aim point and counts down on the ground.
// Skill looks (stats.skill.style, colour themes DFR_LOOK): a Rainbow Bouquet (default)  b Sakura Dream  c Twilight Orchid
// Ult DESIGNS (stats.ult.style, chosen on their own - DFR_ULT; different designs, not colours):
//   a Rose Time-Bomb   a glowing ROSE BUD stuck on the foe that OPENS petal by petal as it counts down, then a spiralling rose-petal storm
//   b Peony Firework   a round red-gold PEONY LANTERN-bomb with a burning fuse spark; it bursts like FIREWORKS - streaks of sparks shooting
//                      out, each ending in a small flower burst, plus a big peony flash
//   c Lotus Seal       a LOTUS OF LIGHT whose petals rise up round the foe and close over it, a turning seal circle on the ground; it
//                      erupts in a RAINBOW LOTUS BURST - big lotus petals springing up from the ground in a ring + a pillar of light
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { lob } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const DFR_LOOK = {
  a: { name: 'Rainbow Bouquet', c: '#ff5aa8', c2: '#ffe27a', hot: '#fff8fc', solid: '#7a1050', d: '#2a0820', cols: ['#ff4f9a', '#ffc83a', '#a46bff', '#4fc8ff', '#ff8a4a', '#ffffff'] },
  b: { name: 'Sakura Dream', c: '#ff7ab8', c2: '#fff0f6', hot: '#ffffff', solid: '#8a1a5a', d: '#2e0a22', cols: ['#ff8ac0', '#ffffff', '#c89aff', '#ffb0d0', '#ff5a8a', '#fff0a0'] },
  c: { name: 'Twilight Orchid', c: '#b46bff', c2: '#a8f0ff', hot: '#f6f0ff', solid: '#3a1478', d: '#120828', cols: ['#b46bff', '#5ad8ff', '#ff6ad0', '#e0c8ff', '#6a8aff', '#ffffff'] },
};
export const DFR_ULT = {
  a: { name: 'Rose Time-Bomb', kind: 'rose', L: { c: '#ff3a6a', c2: '#ffd0e0', hot: '#fff6f8', solid: '#7a0a2a', d: '#2a0410', leaf: '#2a7a3a', cols: ['#ff2a5a', '#ff8ab0', '#ffd23a', '#c86bff', '#ffffff', '#ff7a3a'] } },
  b: { name: 'Peony Firework', kind: 'peony', L: { c: '#ff4a3a', c2: '#ffd86a', hot: '#fffbe6', solid: '#7a1408', d: '#2a0804', gold: '#e8b030', cols: ['#ff4a3a', '#ffd23a', '#ff6ad0', '#5ad0ff', '#9aff8a', '#ffffff'] } },
  c: { name: 'Lotus Seal', kind: 'lotus', L: { c: '#ff8ad8', c2: '#c8f4ff', hot: '#ffffff', solid: '#5a1a7a', d: '#160a2a', cols: ['#ff8ad8', '#8ad8ff', '#ffe08a', '#b48aff', '#8affc8', '#ffffff'] } },
};
const BOMB_K = 1.45;   // the stuck bomb drawn bigger than its throw size so the countdown reads in a crowd
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * (t.scaleK || 1) * 0.5;
const lookOf = (style) => DFR_LOOK[style] || DFR_LOOK.a;
const inR = (t, X, Y, r) => Math.hypot(t.x - X, (t.y - Y) / SQ) <= r;   // ground ellipse (r wide, r * SQ deep)
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
function inWorld(world, t) { return !!t && (!world.enemies || world.enemies.includes(t) || (world.players && world.players.includes(t))); }

/** A clamped ground point toward the aim (<= reach). */
function aimPoint(world, p, aim, reach) {
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 300, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  if (dl > reach) { dx *= reach / dl; dy *= reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  return [X, Y];
}

/** A SOLID colour halo (source-over radial fade) - the under-layer that keeps a glow visible on white snow, where 'lighter' vanishes. */
function halo(ctx, x, y, R, col, a) {
  if (a <= 0.01 || R <= 1) return;
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.55, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); ctx.restore();
}
/** A flower of n petals at (x, y), radius r, turned by rot; each petal its own colour from cols; a SOLID dark petal layer under the
 *  colours (source-over), then a soft glow + a hot centre. open (0..1) = how far the petals are spread. */
export function flower(ctx, x, y, r, rot, cols, solid, a, n = 5, open = 1, flat = 1) {
  if (a <= 0.01 || r <= 0.5) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(1, flat); ctx.rotate(rot);
  const off = r * (0.25 + 0.35 * open), pr = r * (0.38 + 0.2 * open), pw = r * (0.24 + 0.1 * open);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(solid, 0.9 * a);
  for (let i = 0; i < n; i++) { const q = i * TAU / n; ctx.beginPath(); ctx.ellipse(Math.cos(q) * off, Math.sin(q) * off, pr + 2.5, pw + 2.5, q, 0, TAU); ctx.fill(); }
  for (let i = 0; i < n; i++) { const q = i * TAU / n; ctx.fillStyle = rgba(cols[i % cols.length], a); ctx.beginPath(); ctx.ellipse(Math.cos(q) * off, Math.sin(q) * off, pr, pw, q, 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) { const q = i * TAU / n; ctx.fillStyle = rgba(WHITE, 0.35 * a); ctx.beginPath(); ctx.ellipse(Math.cos(q) * off * 0.8, Math.sin(q) * off * 0.8, pr * 0.45, pw * 0.4, q, 0, TAU); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(solid, a); ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba('#ffe27a', a); ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, TAU); ctx.fill();
  ctx.restore();
}
/** A single petal (solid outline under the colour). */
function petal(ctx, x, y, r, rot, col, solid, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(solid, 0.85 * a); ctx.beginPath(); ctx.ellipse(0, 0, r + 2, r * 0.55 + 2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(col, a); ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.55, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(WHITE, 0.45 * a); ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 0.12, r * 0.4, r * 0.18, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

/** Her flower bomb in flight: a round silver bomb wrapped in a ring of tiny multi-coloured blossoms, a lit fuse, a soft rainbow glow. */
function drawFlowerBomb(L) {
  return (ctx, x, y, r, t) => {
    halo(ctx, x, y, r * 3.2, L.c, 0.45);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3.6, L.c, 0.55); glow(ctx, x, y, r * 2, L.c2, 0.4);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = L.d; ctx.beginPath(); ctx.arc(x, y, r + 2.5, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#d8d4e4'); g.addColorStop(1, '#7a748a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    for (let i = 0; i < 5; i++) { const q = i * TAU / 5 + t * 6; flower(ctx, x + Math.cos(q) * r * 0.95, y + Math.sin(q) * r * 0.95, r * 0.55, q, [L.cols[i % L.cols.length]], L.solid, 1, 5); }
    ctx.strokeStyle = '#c8a060'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + r * 0.4, y - r * 0.8); ctx.quadraticCurveTo(x + r, y - r * 1.5, x + r * 0.5, y - r * 1.8); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + r * 0.5, y - r * 1.8, 10 + Math.sin(t * 40) * 3, L.c2, 0.95);
    ctx.restore();
  };
}

/** The flower-bomb burst (skill, and the base of every ult blast): a solid dark disc + a solid colour bloom under the glow, a big
 *  multi-coloured flower opening, a ring of flowers flying out, petals scattering, sparks; a flower mark stays on the ground a moment. */
function bloomBurst(world, X, Y, R, L, size = 1, life = 0.75) {
  world.fx.ring(X, Y, 10, R * 1.05, L.solid, 0.42, 10); world.fx.ring(X, Y, 10, R, L.c2, 0.42, 5);
  world.particles.burst('spark', X, Y - 24, Math.round(26 * size), { colors: [L.hot, L.c2, ...L.cols], speed: 3 * size });
  world.fx.light && world.fx.light(X, Y - 20, R * 2.4, L.c, 0.5, 0.9);
  const F = []; for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + Math.random() * 0.3; F.push([Math.cos(a) * R * (0.7 + Math.random() * 0.35), Math.sin(a) * R * SQ * (0.7 + Math.random() * 0.35), Math.random() * TAU, i]); }
  const P = []; for (let i = 0; i < 16; i++) { const a = Math.random() * TAU; P.push([Math.cos(a) * R * (0.4 + Math.random()), Math.sin(a) * R * 0.5 * (0.4 + Math.random()) - 30 * size, Math.random() * TAU, i]); }
  spawnEffect(world, { x: X, y: Y, life: life + 0.9, ground(e, ctx) {   // the flower mark on the ground (fades)
    const k = Math.min(1, e.t * 6) * Math.max(0, 1 - e.t / (life + 0.9));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.38 * k); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.solid, 0.85 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.restore();
    flower(ctx, X, Y, R * 0.75, 0.3, L.cols, L.solid, 0.55 * k, 6, 1, SQ);
  }, top(e, ctx) {
    const u = Math.min(1, e.t / life), k = Math.max(0, 1 - u), z = size;
    if (k <= 0) return;
    halo(ctx, X, Y - 30 * z, R * (0.9 + u * 0.5), L.c, 0.55 * k); halo(ctx, X, Y - 30 * z, R * 0.5, L.cols[2] || L.c, 0.4 * k);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.65 * k); ctx.beginPath(); ctx.ellipse(X, Y - 26 * z, 60 * z * (0.5 + u), 44 * z * (0.5 + u), 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 26 * z, R * (0.8 + u * 0.6), L.c, 0.8 * k); glow(ctx, X, Y - 26 * z, 34 * z, L.hot, k);
    ctx.restore();
    flower(ctx, X, Y - 30 * z, 85 * z * (0.4 + u * 0.9), u * 2, L.cols, L.solid, k, 6, Math.min(1, u * 2.5));   // the big bloom
    flower(ctx, X, Y - 30 * z, 45 * z * (0.4 + u * 0.9), -u * 3 + 0.5, L.cols.slice(2).concat(L.cols.slice(0, 2)), L.solid, k, 6, Math.min(1, u * 3));
    for (const [vx, vy, r0, i] of F) flower(ctx, X + vx * u, Y - 20 * z + vy * u - 50 * z * Math.sin(u * Math.PI), 26 * z * (0.6 + 0.4 * k), r0 + u * 5, [L.cols[i % L.cols.length], L.cols[(i + 2) % L.cols.length]], L.solid, k, 5);
    for (const [vx, vy, r0, i] of P) petal(ctx, X + vx * u, Y - 30 * z + vy * u + 40 * z * u * u, 10 * z, r0 + u * 9, L.cols[i % L.cols.length], L.solid, k);
  } });
}

// ================================================================================================== skill: Flower Bomb
function skill(world, p, aim) {
  const b = S(p).skill, L = lookOf(b.style);
  const [X, Y] = aimPoint(world, p, aim, b.reach);
  p.facing = X >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, 'FLOWER BOMB', L.c); shout(p, 'flower', 0.7, 1.4);
  sfx(world, 'slash', p.x, { vol: 0.3, pitch: 1.3 });
  const run = { x: X, y: Y, landed: false, hits: 0, stunned: new Set(), look: b.style || 'a' };
  p._dfrSkill = run;
  lob(world, p, X, Y, b.flight, (w) => {
    run.landed = true;
    for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {
      if (!inR(t, X, Y, b.r)) continue;
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isSkill: true, color: L.c2, flash: 0.1, knockback: 0, aoe: true });
      if (dd > 0) run.hits++;
      if (!liveA(t)) continue;
      applyStatus(t, { stun: b.stun, source: p }); run.stunned.add(t);
      floatLabel(w, t, 'STUN', L.c2);
    }
    bloomBurst(w, X, Y, b.r, L, 1);
    w.shake && w.shake(3, 0.12); sfx(w, 'explosion', X, { vol: 0.35, pitch: 1.3 }); sfx(w, 'buff', X, { vol: 0.25, pitch: 1.6 });
  }, 11, drawFlowerBomb(L));
  return run;
}

// ================================================================================================== ult: Blooming Time-Bomb
/** The big 3-2-1 number over the bomb (dark outline + colour + glow) and a ring that shrinks over each second. */
function countdown(ctx, x, y, left, L, k) {
  const n = Math.max(1, Math.ceil(left - 1e-6));
  const frac = left % 1 === 0 ? 1 : left % 1, pop = 1 + 0.35 * Math.max(0, frac - 0.75) * 4;   // each new number pops in big
  ctx.save();
  ctx.translate(x, y); ctx.scale(pop, pop);
  ctx.font = '900 60px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 46, L.c, 0.8 * k); halo(ctx, 0, 0, 44, L.c, 0.5 * k);
  ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = rgba(L.d, k); ctx.strokeText(String(n), 0, 2);
  ctx.lineWidth = 5; ctx.strokeStyle = rgba(WHITE, k); ctx.strokeText(String(n), 0, 2);
  ctx.fillStyle = rgba(n === 1 ? '#ff2a2a' : L.c, k); ctx.fillText(String(n), 0, 2);
  ctx.restore();
}
function timerRing(ctx, x, y, R, frac, L, k) {   // a ring of light round the bomb that shrinks / empties over each second
  ctx.save();
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(L.solid, 0.9 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + TAU * frac); ctx.stroke();
  ctx.restore();
}

/** design a: a rose bud stuck on the foe that opens as it counts down (u 0 -> 1). */
function drawRose(ctx, x, y, L, u, T, k) {
  const pulse = 0.85 + 0.15 * Math.sin(T * (8 + u * 18)), R = 15 + 6 * u;
  halo(ctx, x, y, 50 + 25 * u, L.c, (0.45 + 0.25 * u) * k * pulse);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 46 + 30 * u, L.c, (0.55 + 0.4 * u) * k * pulse); ctx.restore();
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'source-over';
  for (const sd of [-1, 1]) {   // two leaves
    ctx.save(); ctx.rotate(sd * 1.1 + Math.PI / 2); ctx.fillStyle = rgba(L.d, k); ctx.beginPath(); ctx.ellipse(0, R * 0.9, 6, 13, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(L.leaf, k); ctx.beginPath(); ctx.ellipse(0, R * 0.9, 4, 11, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  const open = u;   // outer petals spread out as the fuse burns
  for (let ring = 2; ring >= 0; ring--) {
    const n = 5, rr = R * (0.45 + ring * 0.3) * (ring ? 0.6 + open * 0.6 : 1), col = L.cols[ring === 0 ? 0 : ring === 1 ? 1 : 3];
    for (let i = 0; i < n; i++) {
      const q = i * TAU / n + ring * 0.6 + T * 0.4 * (ring - 1);
      const ox = Math.cos(q) * rr * 0.55, oy = Math.sin(q) * rr * 0.55;
      ctx.fillStyle = rgba(L.solid, 0.95 * k); ctx.beginPath(); ctx.ellipse(ox, oy, rr * 0.62 + 2, rr * 0.45 + 2, q, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(col, k); ctx.beginPath(); ctx.ellipse(ox, oy, rr * 0.62, rr * 0.45, q, 0, TAU); ctx.fill();
    }
  }
  ctx.fillStyle = rgba(L.solid, k); ctx.beginPath(); ctx.arc(0, 0, R * 0.32, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(L.c, k); ctx.beginPath(); ctx.arc(0, 0, R * 0.24, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, R * 0.8, L.hot, (0.5 + 0.5 * u) * k * pulse);
  ctx.restore();
  for (let i = 0; i < 6; i++) {   // petals orbiting the bud
    const q = T * 2.5 + i * TAU / 6, rr = 30 + 10 * Math.sin(T * 3 + i);
    petal(ctx, x + Math.cos(q) * rr, y + Math.sin(q) * rr * 0.6, 6, q * 2, L.cols[i % L.cols.length], L.solid, 0.9 * k);
  }
}
/** design b: a round red-gold peony lantern bomb with gold ribs, a tassel, a fuse spark burning DOWN as it counts. */
function drawLantern(ctx, x, y, L, u, T, k) {
  const R = 17, pulse = 0.8 + 0.2 * Math.sin(T * (10 + u * 20));
  halo(ctx, x, y, 52 + 25 * u, L.c2, (0.5 + 0.2 * u) * k * pulse); halo(ctx, x, y, 34, L.c, 0.45 * k);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 50 + 30 * u, L.c, 0.6 * k * pulse); glow(ctx, x, y, 26, L.c2, 0.6 * k); ctx.restore();
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.d, k); ctx.beginPath(); ctx.ellipse(0, 0, R + 3, R * 0.85 + 3, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-5, -5, 2, 0, 0, R); g.addColorStop(0, rgba(L.c2, k)); g.addColorStop(0.5, rgba(L.c, k)); g.addColorStop(1, rgba(L.solid, k));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.85, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(L.gold, k); ctx.lineWidth = 1.6;
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(i) * R * 0.35 + 1, R * 0.85, 0, 0, TAU); ctx.stroke(); }
  flower(ctx, 0, 0, 10, T, [L.cols[2], '#ffffff'], L.solid, k, 6);   // the painted peony
  ctx.fillStyle = rgba(L.gold, k); ctx.fillRect(-7, -R * 0.85 - 4, 14, 5); ctx.fillRect(-7, R * 0.85 - 1, 14, 5);
  ctx.strokeStyle = rgba(L.c, k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, R * 0.85 + 4); ctx.lineTo(Math.sin(T * 5) * 3, R * 0.85 + 18); ctx.stroke();   // tassel
  const fl = 22 * (1 - u) + 3, fx = 8 + fl * 0.4, fy = -R * 0.85 - 4 - fl;   // fuse burning down
  ctx.strokeStyle = rgba('#c8a060', k); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, -R * 0.85 - 4); ctx.quadraticCurveTo(fx, -R - fl * 0.5, fx * 0.6, fy); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, fx * 0.6, fy, 14 + Math.sin(T * 40) * 4, L.c2, k); glow(ctx, fx * 0.6, fy, 5, WHITE, k);
  ctx.restore();
}
/** design c: a lotus of light round the foe: petals rise from its feet and close over it as it counts (u 0 -> 1). */
function drawLotusCage(ctx, t, x, y, gy, L, u, T, k) {
  const h = (t && t.height ? t.height * (t.scaleK || 1) : 80), n = 8;
  ctx.save();
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {   // back petals first, then front petals
    const q = i * TAU / n + T * 0.3, front = Math.sin(q) > 0; if (front !== (pass === 1)) continue;
    const bx = x + Math.cos(q) * 44, by = gy + Math.sin(q) * 14, lean = (1 - u) * 0.9 + 0.12, len = h * (0.55 + 0.45 * u);
    const tx = bx + (x - bx) * (1 - lean), ty = gy - len;
    ctx.save(); ctx.globalCompositeOperation = 'source-over';
    const shape = (w) => { ctx.beginPath(); ctx.moveTo(bx - w * 0.3, by); ctx.quadraticCurveTo(bx - w, by - len * 0.55, tx, ty); ctx.quadraticCurveTo(bx + w, by - len * 0.55, bx + w * 0.3, by); ctx.closePath(); };
    ctx.fillStyle = rgba(L.solid, (front ? 0.75 : 0.5) * k); shape(19); ctx.fill();
    const g = ctx.createLinearGradient(bx, by, tx, ty); g.addColorStop(0, rgba(L.cols[i % L.cols.length], (front ? 0.85 : 0.6) * k)); g.addColorStop(0.7, rgba(L.cols[(i + 1) % L.cols.length], (front ? 0.7 : 0.5) * k)); g.addColorStop(1, rgba(L.hot, (front ? 0.7 : 0.45) * k));
    ctx.fillStyle = g; shape(15); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.hot, 0.8 * k); ctx.lineWidth = 2; shape(15); ctx.stroke();
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 40 + 30 * u, L.c, (0.4 + 0.4 * u) * k * (0.85 + 0.15 * Math.sin(T * (8 + 16 * u))));
  ctx.restore();
  halo(ctx, x, y, 36 + 20 * u, L.c, (0.4 + 0.3 * u) * k);
  // the glowing seed of light on the foe (the bomb itself)
  ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, k); ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(L.c, k); ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 22, L.hot, k); ctx.restore();
}
function lotusSeal(ctx, X, Y, R, L, k, T) {   // the turning seal circle on the ground (design c)
  ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
  ctx.globalCompositeOperation = 'lighter'; ctx.save(); ctx.rotate(T * 0.8); ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.ellipse(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * 0.42, R * 0.16, a, 0, TAU); ctx.stroke(); }
  ctx.restore();
  ctx.save(); ctx.rotate(-T * 1.2); ctx.strokeStyle = rgba(L.cols[0], 0.8 * k); ctx.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.beginPath(); ctx.arc(0, 0, R * 0.9, a, a + 0.3); ctx.stroke(); } ctx.restore();
  ctx.restore();
}

/** The ult explosions (one per design). R = blast radius. */
function blastRose(world, X, Y, R, L) {
  bloomBurst(world, X, Y, R, L, 1.5, 0.9);
  const P = []; for (let i = 0; i < 56; i++) P.push([Math.random() * TAU, 0.3 + Math.random() * 0.8, Math.random() * TAU, i, 0.6 + Math.random() * 0.6]);
  spawnEffect(world, { x: X, y: Y, life: 1.3, topLayer: true, top(e, ctx) {   // a spiralling rose-petal storm
    const u = e.t / 1.3, k = 1 - u;
    for (const [a0, q, r0, i, s] of P) {
      const a = a0 + u * 5 * (i % 2 ? 1 : -1), rr = R * q * (0.2 + u * 1.1);
      petal(ctx, X + Math.cos(a) * rr, Y - 40 + Math.sin(a) * rr * 0.55 - 70 * u * q, 15 * s, r0 + u * 12, L.cols[i % L.cols.length], L.solid, k);
    }
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + u * 3; flower(ctx, X + Math.cos(a) * R * 0.8 * u, Y - 40 + Math.sin(a) * R * 0.4 * u - 40 * u, 44 * k + 8, a, [L.cols[i], L.cols[(i + 1) % 6]], L.solid, k, 7, 0.8); }
  } });
}
function blastFirework(world, X, Y, R, L) {
  bloomBurst(world, X, Y, R, L, 1.3, 0.7);
  const S2 = []; for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + (i - 6.5) * 0.24 + (Math.random() - 0.5) * 0.15; S2.push([a, R * (0.9 + Math.random() * 0.6), L.cols[i % L.cols.length], 0.25 + Math.random() * 0.15]); }
  spawnEffect(world, { x: X, y: Y, life: 1.5, topLayer: true, top(e, ctx) {
    const T = e.t;
    // a big peony flash at the start
    if (T < 0.5) { const u = T / 0.5; flower(ctx, X, Y - 60, R * 0.6 * (0.3 + u), u, L.cols, L.solid, 1 - u, 10, 1); }
    for (const [a, len, col, d] of S2) {   // streaks of sparks shooting out in an arc fan, each popping into a small flower
      const u = Math.min(1, T / d), ex = X + Math.cos(a) * len * u, ey = Y - 40 + Math.sin(a) * len * 0.8 * u + 30 * u * u;
      if (T < d + 0.1) {
        ctx.save(); ctx.lineCap = 'round';
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.8); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(X + (ex - X) * 0.6, Y - 40 + (ey - Y + 40) * 0.6); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = rgba(col, 1); ctx.lineWidth = 4; ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, ex, ey, 16, col, 0.9); ctx.restore();
      } else {
        const v = Math.min(1, (T - d) / 0.9), k = 1 - v;
        flower(ctx, ex, ey + 30 * v * v, 10 + 22 * Math.min(1, v * 3), v * 2, [col, '#ffffff', col], L.solid, k, 6, 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let j = 0; j < 8; j++) { const q = j * TAU / 8, rr = 10 + 34 * v; glow(ctx, ex + Math.cos(q) * rr, ey + Math.sin(q) * rr + 30 * v * v, 6, col, k); }
        ctx.restore();
      }
    }
  } });
}
function blastLotus(world, X, Y, R, L) {
  bloomBurst(world, X, Y, R, L, 1.3, 0.8);
  spawnEffect(world, { x: X, y: Y, life: 1.3, topLayer: true, ground(e, ctx) {
    const k = 1 - e.t / 1.3; lotusSeal(ctx, X, Y, R * (0.9 + e.t * 0.3), L, k, e.t * 3);
  }, top(e, ctx) {
    const u = Math.min(1, e.t / 0.35), k = Math.max(0, 1 - e.t / 1.3);
    ctx.save();   // the pillar of light
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.5 * k); ctx.fillRect(X - 34, Y - 420 * u, 68, 420 * u);
    const g = ctx.createLinearGradient(X - 30, 0, X + 30, 0); g.addColorStop(0, rgba(L.cols[1], 0)); g.addColorStop(0.5, rgba(L.hot, 0.85 * k)); g.addColorStop(1, rgba(L.cols[3], 0));
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(X - 30, Y - 420 * u, 60, 420 * u);
    ctx.restore();
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 12; i++) {   // big lotus petals springing up in a ring
      const q = i * TAU / 12, front = Math.sin(q) > 0; if (front !== (pass === 1)) continue;
      const bx = X + Math.cos(q) * R * 0.75 * u, by = Y + Math.sin(q) * R * 0.75 * SQ * u, len = 110 * u * (0.7 + 0.3 * k), out = 0.5 + 0.6 * Math.min(1, e.t / 0.8);
      const tx = bx + Math.cos(q) * len * out * 0.5, ty = by - len;
      ctx.save(); ctx.globalCompositeOperation = 'source-over';
      const shape = (w) => { ctx.beginPath(); ctx.moveTo(bx - w * 0.3, by); ctx.quadraticCurveTo(bx - w, by - len * 0.5, tx, ty); ctx.quadraticCurveTo(bx + w, by - len * 0.5, bx + w * 0.3, by); ctx.closePath(); };
      ctx.fillStyle = rgba(L.solid, 0.85 * k); shape(30); ctx.fill();
      const g2 = ctx.createLinearGradient(bx, by, tx, ty); g2.addColorStop(0, rgba(L.cols[i % L.cols.length], 0.95 * k)); g2.addColorStop(1, rgba(L.hot, 0.9 * k));
      ctx.fillStyle = g2; shape(25); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, tx, ty, 18, L.cols[i % L.cols.length], 0.8 * k);
      ctx.restore();
    }
    for (let i = 0; i < 14; i++) { const q = i * 2.4 + e.t * 2, rr = R * 0.3 + e.t * R * 0.7; petal(ctx, X + Math.cos(q) * rr, Y - 60 - e.t * 140 + Math.sin(q) * rr * 0.4, 8, q, L.cols[i % L.cols.length], L.solid, k); }
  } });
}

function ult(world, p, aim) {
  const b = S(p).ult, key = DFR_ULT[b.style] ? b.style : 'a', UD = DFR_ULT[key], L = UD.L;
  // the foe nearest the aim point within reach of her (else the nearest foe in reach), else the ground at the aim point
  const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, ay = aim && aim.y != null ? aim.y : p.y;
  let tgt = null, best = Infinity;
  for (const f of foesOf(world, p)) { if (Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - ax, f.y - ay); if (d < best) { best = d; tgt = f; } }
  let [X, Y] = tgt ? [tgt.x, tgt.y] : aimPoint(world, p, aim, b.reach);
  p.facing = X >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'BLOOMING TIME-BOMB', L.c2); shout(p, 'bloom', 1, 2, true);
  sfx(world, 'slash', p.x, { vol: 0.35, pitch: 1.1 });
  const run = { design: key, kind: UD.kind, target: tgt, stuck: false, onGround: false, dropped: false, boomed: false, x: X, y: Y, stuckAt: -1, boomAt: -1, path: [], hits: 0, stunned: new Set() };
  p._dfrUlt = run;
  lob(world, p, X, Y, b.flight, (w) => {
    const t = run.target;
    if (t && live(t) && inWorld(w, t)) { run.stuck = true; run.x = t.x; run.y = t.y; floatLabel(w, t, 'STUCK!', L.c2); }
    else { run.onGround = true; run.target = null; }
    run.stuckAt = w.time;
    sfx(w, 'pickup', run.x, { vol: 0.4, pitch: 1.4 });
    // the stuck bomb: follows the foe for `fuse` s, then explodes where it is
    let last = 3;
    spawnEffect(w, { x: run.x, y: run.y, life: b.fuse + 0.05, topLayer: true, update(e, w2) {
      const tt = run.target;
      if (run.stuck && !run.dropped) {
        if (tt && !tt.dead && !tt._killed && !(tt.hp <= 0) && inWorld(w2, tt)) { run.x = tt.x; run.y = tt.y; }
        else { run.dropped = true; floatLabel(w2, p, 'DROPPED', L.c2); }   // its foe died: it drops where the foe was and keeps counting
      }
      e.x = run.x; e.y = run.y;
      if (e.t % 0.25 < (1 / 60)) run.path.push([+run.x.toFixed(1), +run.y.toFixed(1)]);
      const left = b.fuse - e.t, n = Math.ceil(left);
      if (n < last && n >= 1) { last = n; sfx(w2, 'pickup', run.x, { vol: 0.35, pitch: 1 + (3 - n) * 0.25 }); }
      if (Math.random() < 0.4) w2.particles.burst('spark', run.x, (run.stuck && !run.dropped && tt ? hy(tt) : run.y - 12), 1, { colors: [L.hot, L.c2, ...L.cols], speed: 0.9 });
    }, end(e, w2) {
      if (run.boomed) return;
      run.boomed = true; run.boomAt = w2.time;
      const X2 = run.x, Y2 = run.y;
      for (const t2 of targetsFor(w2, p.team || 'player').filter(liveA)) {
        if (!inR(t2, X2, Y2, b.r)) continue;
        const dd = dealDamage(w2, t2, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.18, knockback: 0, aoe: true });
        if (dd > 0) run.hits++;
        if (!liveA(t2)) continue;
        applyStatus(t2, { stun: b.stun, source: p }); run.stunned.add(t2);
        floatLabel(w2, t2, 'STUN', L.c2);
      }
      if (UD.kind === 'peony') blastFirework(w2, X2, Y2, b.r, L); else if (UD.kind === 'lotus') blastLotus(w2, X2, Y2, b.r, L); else blastRose(w2, X2, Y2, b.r, L);
      w2.shake && w2.shake(8, 0.25); sfx(w2, 'explosion', X2, { vol: 0.6, pitch: 0.85 }); sfx(w2, 'buff', X2, { vol: 0.3, pitch: 1.5 });
    }, ground(e, ctx, w2) {   // the blast area: a pulsing ring on the ground round the bomb (it speeds up as the count ends)
      const T = (w2 && w2.time) || e.t, u = Math.min(1, e.t / b.fuse), k = Math.min(1, e.t * 5), pulse = 0.6 + 0.4 * Math.sin(T * (5 + 20 * u));
      ctx.save(); ctx.translate(run.x, run.y); ctx.scale(1, SQ);
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, 0.22 * k); ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.solid, 0.85 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.9 * k * pulse); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba(L.c, 0.12 * k * pulse); ctx.beginPath(); ctx.arc(0, 0, b.r * u, 0, TAU); ctx.fill();   // fills up as the fuse burns
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.c, 0.16 * k); ctx.beginPath(); ctx.arc(0, 0, b.r * u, 0, TAU); ctx.fill();
      ctx.restore();
      for (let i = 0; i < 10; i++) { const q = i * TAU / 10 + T * 0.6; flower(ctx, run.x + Math.cos(q) * b.r, run.y + Math.sin(q) * b.r * SQ, 11, q, [L.cols[i % L.cols.length]], L.solid, 0.9 * k, 5, 1, 0.7); }   // flowers turning round the rim
      if (UD.kind === 'lotus') lotusSeal(ctx, run.x, run.y, b.r * 0.6, L, k, T);
    }, top(e, ctx, w2) {
      const T = (w2 && w2.time) || e.t, u = Math.min(1, e.t / b.fuse), k = Math.min(1, e.t * 6), left = Math.max(0.01, b.fuse - e.t);
      const tt = run.target, onFoe = run.stuck && !run.dropped && tt;
      const bx = run.x, by = onFoe ? hy(tt) : run.y - 14, headY = onFoe ? tt.y - (tt.height || 80) * (tt.scaleK || 1) - 34 : run.y - 70;
      if (UD.kind === 'lotus') drawLotusCage(ctx, onFoe ? tt : null, bx, by, run.y, L, u, T, k);
      else { ctx.save(); ctx.translate(bx, by); ctx.scale(BOMB_K, BOMB_K); ctx.translate(-bx, -by); (UD.kind === 'peony' ? drawLantern : drawRose)(ctx, bx, by, L, u, T, k); ctx.restore(); }
      timerRing(ctx, bx, by, 44, left % 1 || 1, L, k);
      countdown(ctx, bx, headY, left, L, k);
    }, lights(e, Lt) { Lt.add(run.x, run.y - 40, b.r * 1.2, { color: L.c, intensity: 0.5 + 0.4 * Math.min(1, e.t / b.fuse), glow: 0.5 }); } });
  }, 12, drawFlowerBomb(L));
  return run;
}

export const ABILITIES_DUFUREN = {
  dufuren_skill: { cast: skill },
  dufuren_ult: { cast: ult },
};
