// LADY CAI ชัวฮูหยิน (C095, class mage = AD, ONE open gold phoenix folding fan; MyTeam Warlords 2026-10-31). MAIN look = design c095_caifuren #3
// Golden Phoenix (assets/src/c095_caifuren/swap_main_cfr3.py); costumes plumfan (#8) / hanriver (#6) - the effects never depend on the costume.
// User kit: "สกิล ปล่อยผีเสื้อหลากสีเรืองแสง 8 วิ ฮีลพันธมิตรรอบตัวและตัวเอง 1% ทุกวินาที / อัลติ ดอกไม้เรืองแสงบานบนพื้น จับศัตรู ดูดเลือด 1% ต่อวิ
// 5 วิ จากศัตรูทุกตัวที่ถูกจับ เข้าตัวเธอ / สกิล 3 แบบ อัลติ 3 ดีไซน์".
//   caifuren_basic  Plum Petal       a glowing petal bolt from the fan (HeroProjectile 'shard'), `dmg` magic
//   caifuren_skill  Butterfly Waltz  glowing MULTI-COLOURED BUTTERFLIES circle her for `dur` (8) s: an AURA that FOLLOWS her (radius `r`);
//                                    every `tick` (1) s every ally inside it AND herself heals `pct` (1 %) of their OWN max HP (combat.js heal:
//                                    capped at missing HP, downed allies are not healed). Ends early if she is downed.
//   caifuren_ult    Blossom Snare    glowing flowers bloom on the ground at the aim (<= `reach`, radius `r`) after `tel` s: every foe inside is
//                                    GRABBED - ROOTED (applyStatus root, cannot walk, can still attack; ccResist shortens it on bosses) for
//                                    `dur` (5) s and pinned in place - and every `tick` (1) s for `dur` s loses `pct` (1 %) of ITS max HP (bosses /
//                                    elites `bossPct` 0.5 %; every tick capped at `capK` x HER max HP), a final-number tick (dealDamage
//                                    effectTick + isDot: no DEF, no crit, no procs). What she drains HEALS HER (capped at her missing HP).
//   Trait Spring Overflow            drained HP she cannot take (already full) flows on: `spill` (50 %) of it heals the most-hurt ally within
//                                    `spillR` px of her.
// Looks: stats.skill.style (CF_SKILL_LOOK a Rainbow Wings / b Painted Fan Butterflies / c Spirit Light Butterflies) and stats.ult.style
// (CF_ULT_LOOK, picked on its own, 3 DIFFERENT DESIGNS, same mechanics) a Plum Blossom Snare (plum-blossom vines coil up the foes, a stream of
// petals flows to her) / b Peony Bloom Trap (a giant crimson peony opens under each foe and its petals close round it, a gold-crimson ribbon
// to her) / c Jade Lotus Bind (jade lotus pads rise under the foes and lotus petals grip their legs, red life-threads to her).
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { heal, dealDamage, applyStatus, targetsFor, hiddenHero } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { dcAllies } from './abilities_diaochan.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const CF_SKILL_LOOK = {
  a: { name: 'Rainbow Wings', motif: 'rainbow', c: '#7ad8ff', c2: '#fffbe8', c3: '#ffd24a', solid: '#1f3c6a', d: '#0a1428', cols: ['#4ac8ff', '#5aff9a', '#ffd24a', '#ff8a3a', '#3ae8d0', '#ff5a5a', '#8ab0ff'] },
  b: { name: 'Painted Fan Butterflies', motif: 'fan', c: '#ffd24a', c2: '#fff6dc', c3: '#e8a020', solid: '#5a3a0a', d: '#201406', cols: ['#ffd24a', '#5ae0a0', '#4ab8ff', '#ff7a4a', '#f0f0ff', '#3ad0c8'] },
  c: { name: 'Spirit Light Butterflies', motif: 'spirit', c: '#8affe8', c2: '#f0fffb', c3: '#c8b0ff', solid: '#0e4a52', d: '#041a1e', cols: ['#7affe0', '#8ac8ff', '#ffe27a', '#b0ff7a', '#ffb07a', '#ffffff'] },
};
export const CF_ULT_LOOK = {
  a: { name: 'Plum Blossom Snare', design: 'plum', c: '#ffb0c8', c2: '#fff4f6', c3: '#ff4a6a', solid: '#4a1a22', d: '#1e080c', vine: '#6a3a22', cols: ['#ffffff', '#ffc8d8', '#ff8aa8', '#ffe27a'] },
  b: { name: 'Peony Bloom Trap', design: 'peony', c: '#ff4a7a', c2: '#ffe4ec', c3: '#ffd24a', solid: '#5a0a24', d: '#22040e', vine: '#2a6a2a', cols: ['#ff3a6a', '#ff7a9a', '#ffb0c4', '#ffd24a'] },
  c: { name: 'Jade Lotus Bind', design: 'lotus', c: '#5affb8', c2: '#effff8', c3: '#ff3a4a', solid: '#0a4a3a', d: '#031c16', vine: '#1a6a4a', cols: ['#5affb8', '#b8ffe0', '#ffd0e0', '#ff3a4a'] },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out));
const skLook = (style) => CF_SKILL_LOOK[style] || CF_SKILL_LOOK.a;
const ulLook = (style) => CF_ULT_LOOK[style] || CF_ULT_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
export const cfAllies = dcAllies;
function aimAt(world, p, aim, reach) {
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 300, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  if (dl > reach) { dx *= reach / dl; dy *= reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  p.facing = dx >= 0 ? 1 : -1; return [X, Y];
}
/** Trait Spring Overflow: drained HP she could not take -> `spill` of it heals the most-hurt ally near her. -> HP restored. */
function overflow(world, p, extra) {
  const T = p.hero.trait; if (!(T && T.spill > 0) || !(extra > 0)) return 0;
  let best = null, bf = 1;
  for (const a of cfAllies(world, p)) { if (a === p || Math.hypot(a.x - p.x, a.y - p.y) > (T.spillR || 300)) continue; const f = a.hp / Math.max(1, a.maxHp); if (f < bf) { bf = f; best = a; } }
  return best ? heal(world, best, extra * T.spill, p) || 0 : 0;
}
/** One drain tick on one grabbed foe -> [damage dealt, healed to her, spilled to an ally]. */
export function cfDrainAmount(p, f, B) { const pc = (f.boss || f.elite) ? B.bossPct : B.pct; let a = (f.maxHp || 0) * pc; if (B.capK > 0) a = Math.min(a, (p.maxHp || 0) * B.capK); return Math.max(1, a); }

// ---------------------------------------------------------------------------------------------------- drawing helpers
/** A glowing butterfly (wings flap with `flap`): solid dark wing shapes under it, the coloured wings, white spots, a soft glow. */
function butterfly(ctx, x, y, s, flap, rot, col, L, a) {
  if (s < 1 || a <= 0.01) return;
  const fx = 0.5 + 0.5 * Math.abs(Math.cos(flap));
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const wings = (k, fill) => {
    ctx.fillStyle = fill;
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.scale(sd * fx, 1);
      if (L.motif === 'fan') {   // painted fan wings: two sectors with gold ribs
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, s * 1.3 * k, -Math.PI * 0.42, Math.PI * 0.02); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, s * 0.95 * k, Math.PI * 0.08, Math.PI * 0.42); ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath(); ctx.ellipse(s * 0.62, -s * 0.42, s * 0.72 * k, s * 0.55 * k, -0.5, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.ellipse(s * 0.45, s * 0.38, s * 0.48 * k, s * 0.4 * k, 0.6, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  };
  ctx.globalCompositeOperation = 'source-over';
  if (L.motif !== 'spirit') wings(1.22, rgba(L.solid, 0.92 * a));   // solid under-layer (bright maps)
  else wings(1.18, rgba(L.solid, 0.85 * a));
  wings(1, rgba(col, (L.motif === 'spirit' ? 0.8 : 0.95) * a));
  if (L.motif === 'fan') {   // gold ribs + a gold edge on the fan wings
    ctx.strokeStyle = rgba(L.c3, 0.95 * a); ctx.lineWidth = Math.max(1, s * 0.09);
    for (const sd of [-1, 1]) { ctx.save(); ctx.scale(sd * fx, 1); for (let i = 0; i < 4; i++) { const q = -Math.PI * 0.42 + i * Math.PI * 0.147; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q) * s * 1.25, Math.sin(q) * s * 1.25); ctx.stroke(); } ctx.beginPath(); ctx.arc(0, 0, s * 1.27, -Math.PI * 0.42, Math.PI * 0.02); ctx.stroke(); ctx.restore(); }
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(WHITE, 0.7 * a);
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * fx * s * 0.7, -s * 0.48, s * 0.15, 0, TAU); ctx.fill(); }
  glow(ctx, 0, 0, s * (L.motif === 'spirit' ? 3.4 : 2.4), col, (L.motif === 'spirit' ? 0.6 : 0.42) * a);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.d, a); ctx.fillRect(-s * 0.1, -s * 0.55, s * 0.2, s * 1.1);   // body
  ctx.restore();
}
/** A five-petal plum blossom (white / pink petals, red heart), solid rim under it. */
function plum(ctx, x, y, s, rot, col, L, a) {
  if (s < 1 || a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.globalCompositeOperation = 'source-over';
  for (const [k, c, al] of [[1.25, L.solid, 0.9], [1, col, 0.97]]) { ctx.fillStyle = rgba(c, al * a); for (let i = 0; i < 5; i++) { const q = i * TAU / 5; ctx.beginPath(); ctx.arc(Math.cos(q) * s * 0.55, Math.sin(q) * s * 0.55, s * 0.5 * k, 0, TAU); ctx.fill(); } }
  ctx.fillStyle = rgba(L.c3, a); ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba('#ffe27a', 0.9 * a); for (let i = 0; i < 5; i++) { const q = i * TAU / 5 + 0.6; ctx.beginPath(); ctx.arc(Math.cos(q) * s * 0.3, Math.sin(q) * s * 0.3, s * 0.07, 0, TAU); ctx.fill(); }
  glow(ctx, 0, 0, s * 2, L.c, 0.4 * a);
  ctx.restore();
}
/** One big teardrop petal from (0,0) pointing up, length h, width w (peony / lotus). */
function petal(ctx, h, w) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-w, -h * 0.3, -w * 0.7, -h * 0.9, 0, -h); ctx.bezierCurveTo(w * 0.7, -h * 0.9, w, -h * 0.3, 0, 0); ctx.fill(); }
/** A ring of petals round (x, y): front = only the petals facing the viewer (drawn over the foe), back = the rest. */
function petalRing(ctx, x, y, R, h, w, n, open, cols, solid, a, front, rot0 = 0) {
  for (let i = 0; i < n; i++) {
    const q = rot0 + i * TAU / n, sn = Math.sin(q); if (front ? sn < 0 : sn >= 0) continue;
    const px = x + Math.cos(q) * R, py = y + sn * R * SQ, lean = Math.cos(q) * (0.25 + 0.9 * open);
    ctx.save(); ctx.translate(px, py); ctx.rotate(lean);
    ctx.fillStyle = rgba(solid, 0.92 * a); ctx.save(); ctx.scale(1.14, 1.08); petal(ctx, h, w); ctx.restore();
    const g = ctx.createLinearGradient(0, 0, 0, -h); g.addColorStop(0, rgba(cols[0], a)); g.addColorStop(1, rgba(cols[1], a)); ctx.fillStyle = g; petal(ctx, h, w);
    ctx.restore();
  }
}
/** The life flow from a grabbed foe to her: a curved path with the design's own carrier (petals / ribbon / red threads). */
function lifeFlow(ctx, L, fx, fy, tx, ty, T, k, seed) {
  const mx = (fx + tx) / 2, my = Math.min(fy, ty) - 70 - 20 * Math.sin(seed);
  const pt = (u) => { const v = 1 - u; return [v * v * fx + 2 * v * u * mx + u * u * tx, v * v * fy + 2 * v * u * my + u * u * ty]; };
  ctx.save(); ctx.lineCap = 'round';
  const path = () => { ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(mx, my, tx, ty); };
  if (L.design === 'plum') {   // a) a thin vine of light with plum petals flowing along it
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.55 * k); ctx.lineWidth = 5; path(); ctx.stroke();
    ctx.strokeStyle = rgba(L.c3, 0.75 * k); ctx.lineWidth = 2.5; path(); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.6 * k); ctx.lineWidth = 1.2; path(); ctx.stroke();
    for (let i = 0; i < 5; i++) { const u = (T * 0.55 + i / 5 + seed * 0.13) % 1, [x, y] = pt(u); plum(ctx, x, y, 8, T * 3 + i, L.cols[i % 3], L, k * Math.sin(u * Math.PI)); }
  } else if (L.design === 'peony') {   // b) a gold-crimson silk ribbon rippling toward her
    for (const [lw, col, al, comp] of [[11, L.solid, 0.6, 'source-over'], [6, L.c, 0.8, 'source-over'], [2.5, L.c3, 0.9, 'lighter']]) {
      ctx.globalCompositeOperation = comp; ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = lw; ctx.beginPath();
      for (let j = 0; j <= 24; j++) { const u = j / 24, [x, y] = pt(u), off = Math.sin(u * 12 - T * 8 + seed) * 6 * Math.sin(u * Math.PI); j ? ctx.lineTo(x, y + off) : ctx.moveTo(x, y + off); }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const u = (T * 0.8 + i / 3 + seed * 0.1) % 1, [x, y] = pt(u); glow(ctx, x, y, 14, L.c3, 0.8 * k * Math.sin(u * Math.PI)); }
  } else {   // c) three red life-threads with glowing drops running to her
    for (let t = 0; t < 3; t++) {
      const dy = (t - 1) * 8;
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba('#3a0408', 0.6 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(fx, fy + dy); ctx.quadraticCurveTo(mx, my + dy * 2, tx, ty); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c3, 0.75 * k); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(fx, fy + dy); ctx.quadraticCurveTo(mx, my + dy * 2, tx, ty); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const u = (T * 0.7 + i / 4 + seed * 0.1) % 1, [x, y] = pt(u); glow(ctx, x, y, 11, L.c3, 0.9 * k * Math.sin(u * Math.PI)); glow(ctx, x, y, 4, WHITE, 0.8 * k * Math.sin(u * Math.PI)); }
  }
  ctx.restore();
}

// ================================================================================================== basic: Plum Petal
function basic(world, p, aim) {
  const b = S(p).basic, L = skLook((S(p).skill || {}).style), m = handPos(p, aim.angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'shard', speed: b.speed, dmg: b.dmg,
    color: L.c, core: WHITE, streak: L.solid, glow: 80, kind: 'magic', life: b.range / b.speed, radius: 12, size: 0.65,
    onHit(w, t, q) { w.particles.burst('spark', q.x, q.y - q.z, 7, { colors: [WHITE, L.c2, ...L.cols], speed: 0.9 }); } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.45);
  sfx(world, 'holy', p.x, { vol: 0.2, pitch: 1.8 + Math.random() * 0.2 });
}

// ================================================================================================== skill: Butterfly Waltz
function skill(world, p) {
  const b = S(p).skill, L = skLook(b.style), R = b.r;
  p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'BUTTERFLY WALTZ', L.c2); shout(p, 'waltz', 0.8, 1.4);
  sfx(world, 'heal', p.x, { vol: 0.5, pitch: 1.15 }); sfx(world, 'holy', p.x, { vol: 0.35, pitch: 1.5 });
  world.fx.ring(p.x, p.y, 10, R, L.solid, 0.4, 8); world.fx.ring(p.x, p.y, 10, R * 0.95, L.c, 0.4, 5);
  world.particles.burst('spark', p.x, p.y - (p.height || 100) * 0.6, 20, { colors: [WHITE, ...L.cols], speed: 1.5 });
  const run = { ticks: 0, healed: new Map(), self: 0, look: b.style, src: p, r: R, until: world.time + b.dur };
  // fixed seeds (no per-frame allocation): orbit angle, radius share, height, size, colour, speed, flap phase
  const BF = []; for (let i = 0; i < 18; i++) BF.push([Math.random() * TAU, 0.35 + Math.random() * 0.62, 20 + Math.random() * 125, 11 + Math.random() * 6, i % L.cols.length, (0.5 + Math.random() * 0.6) * (i % 2 ? 1 : -1), Math.random() * TAU]);
  let x0 = p.x, y0 = p.y, fade = 1;
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.8, data: { tick: b.tick, run }, update(e, w, dt) {
    if (!gone(p)) { x0 = p.x; y0 = p.y; e.x = x0; e.y = y0; }
    const nT = Math.round(b.dur / b.tick), on = (e.t < b.dur || run.ticks < nT) && e.t < b.dur + 0.1 && !gone(p);
    fade = on ? Math.min(1, e.t * 4) : Math.max(0, fade - dt / 0.8);
    if (!on) { if (fade <= 0) e.t = e.life; return; }
    e.data.tick -= dt;
    if (e.data.tick <= 1e-6 && run.ticks < nT) {   // every tick: 1 % of their own max HP to every ally inside the aura, and to her
      e.data.tick += b.tick; run.ticks++;
      for (const a of cfAllies(w, p)) {
        if (a !== p && Math.hypot(a.x - p.x, a.y - p.y) > R) continue;
        const got = heal(w, a, Math.max(1, (a.maxHp || 0) * b.pct), p) || 0;
        run.healed.set(a, (run.healed.get(a) || 0) + got); if (a === p) run.self += got;
        if (got > 0) w.particles.burst('spark', a.x, a.y - (a.height || 100) * 0.5, 5, { colors: [WHITE, ...L.cols], speed: 0.7 });
      }
    }
    if (Math.random() < dt * 10) { const q = Math.random() * TAU, rr = Math.random() * R; w.particles.emit('spark', x0 + Math.cos(q) * rr, y0 + Math.sin(q) * rr * SQ - 4, { n: 1, colors: [WHITE, L.c2, ...L.cols], speed: 0.3 }); }
  }, ground(e, ctx, w) {   // the aura round her: a solid deep disc, a glowing rim, a dashed turning ring, wing-shaped light petals
    const T = (w && w.time) || e.t, k = fade; if (k <= 0.01) return;
    ctx.save(); ctx.translate(x0, y0); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over';
    const g0 = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
    g0.addColorStop(0, rgba(L.solid, 0.72 * k)); g0.addColorStop(0.8, rgba(L.solid, 0.6 * k)); g0.addColorStop(1, rgba(L.d, 0.45 * k));
    ctx.fillStyle = g0; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, 0, R, L.c, 0.32 * k);
    for (const comp of ['source-over', 'lighter']) { ctx.globalCompositeOperation = comp; for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + T * 0.4; ctx.strokeStyle = rgba(L.cols[i % L.cols.length], (comp === 'lighter' ? 0.6 : 0.95) * k); ctx.lineWidth = comp === 'lighter' ? 3 : 7; ctx.beginPath(); ctx.arc(0, 0, R, q, q + TAU / 6 - 0.12); ctx.stroke(); } }   // a rim of many colours (solid, then glowing)
    ctx.strokeStyle = rgba(L.c3, 0.7 * k); ctx.lineWidth = 2.5; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -T * 30; ctx.beginPath(); ctx.arc(0, 0, R * 0.8, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 2; i++) { const u = (T * 0.6 + i * 0.5) % 1; ctx.strokeStyle = rgba(L.c2, 0.5 * k * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * u, 0, TAU); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';   // four big wing shapes of colour turning slowly on the aura (a butterfly seen from above)
    for (let i = 0; i < 4; i++) { const q = i * TAU / 4 + T * 0.25; ctx.save(); ctx.rotate(q); ctx.fillStyle = rgba(L.cols[i], 0.4 * k); ctx.beginPath(); ctx.ellipse(R * 0.42, 0, R * 0.32, R * 0.17, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.cols[i], 0.25 * k); ctx.beginPath(); ctx.ellipse(R * 0.42, 0, R * 0.2, R * 0.09, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.restore(); }
    ctx.restore();
  }, top(e, ctx, w) {   // the butterflies: orbiting her at many heights, bobbing; the spirit look trails light behind each one
    const T = (w && w.time) || e.t, k = fade; if (k <= 0.01) return;
    ctx.save();
    for (const [q0, rr, hh, s, ci, sp, ph] of BF) {
      const q = q0 + T * sp, x = x0 + Math.cos(q) * R * rr, y = y0 + Math.sin(q) * R * rr * SQ - hh - Math.sin(T * 2.2 + ph) * 12, col = L.cols[ci];
      if (L.motif === 'spirit') for (let j = 4; j >= 1; j--) { const qq = q - sp * j * 0.09, tx = x0 + Math.cos(qq) * R * rr, ty = y0 + Math.sin(qq) * R * rr * SQ - hh - Math.sin(T * 2.2 + ph - j * 0.2) * 12; ctx.globalCompositeOperation = 'lighter'; glow(ctx, tx, ty, s * (1.6 - j * 0.25), col, 0.35 * k * (1 - j / 5)); }
      butterfly(ctx, x, y, s, T * 9 + ph, Math.cos(q) * 0.35 * Math.sign(sp), col, L, k);
    }
    for (const a of cfAllies(w, p)) {   // a soft glow on everyone being healed
      if (a !== p && Math.hypot(a.x - x0, a.y - y0) > R) continue;
      const h = (a.height || 100) * (a.scaleK || 1); ctx.globalCompositeOperation = 'lighter'; glow(ctx, a.x, a.y - h * 0.45, h * 0.55, L.c, 0.18 * k);
    }
    ctx.restore();
  }, lights(e, Lt) { if (fade > 0.05) Lt.add(x0, y0 - 40, R * 1.2, { color: L.c, intensity: 0.45 * fade, glow: 0.35 }); } });
  return run;
}

// ================================================================================================== ult: Blossom Snare
function ult(world, p, aim) {
  const b = S(p).ult, L = ulLook(b.style), [X, Y] = aimAt(world, p, aim, b.reach), R = b.r;
  p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 3; p.poseT = 0.6;
  floatLabel(world, p, 'BLOSSOM SNARE', L.c2); shout(p, 'snare', 1, 2.2, true);
  sfx(world, 'curse', X, { vol: 0.5, pitch: 1.2 }); sfx(world, 'whoosh', X, { vol: 0.4, pitch: 1.3 });
  world.fx.ring(X, Y, 10, R, L.solid, 0.5, 9); world.fx.ring(X, Y, 10, R * 0.95, L.c, 0.5, 6);
  const run = { grabbed: [], ticks: 0, dealt: 0, healed: 0, spilled: 0, look: b.style, x: X, y: Y, r: R, bloomed: false };
  const life = b.tel + b.dur + 0.8;
  const SEED = []; for (let i = 0; i < 22; i++) SEED.push([Math.random() * TAU, 0.3 + Math.random() * 0.68, 9 + Math.random() * 7, i % L.cols.length, Math.random() * TAU]);
  spawnEffect(world, { x: X, y: Y, life, data: { tick: b.tick }, update(e, w, dt) {
    if (!run.bloomed) {
      if (e.t < b.tel) return;
      run.bloomed = true; run.t0 = w.time;
      for (const t of targetsFor(w, p.team || 'player')) {   // the grab: every foe inside the bloom
        if (!live(t) || (t.untargetable && !hiddenHero(t)) || Math.hypot(t.x - X, t.y - Y) > R + (t.r || 0)) continue;   // stealth rule: the bloom is an AREA zone - it grabs vanish-hidden heroes too (the drain reveals them)
        applyStatus(t, { root: b.dur, source: p });
        run.grabbed.push({ f: t, x: t.x, y: t.y, seed: run.grabbed.length * 1.7 + Math.random(), drained: 0 });
        w.fx.number(t.x, t.y - (t.height || 80) - 10, 0, { text: 'GRABBED', color: L.c2 });
        w.particles.burst('spark', t.x, t.y - 10, 10, { colors: [WHITE, ...L.cols], speed: 1.3 });
      }
      w.fx.ring(X, Y, 10, R, L.c2, 0.45, 10); sfx(w, 'hit', X, { pitch: 1.4, vol: 0.4 });
      return;
    }
    for (const G of run.grabbed) if (live(G.f) && G.f.status && G.f.status.root > 0) { G.f.x = G.x; G.f.y = G.y; }   // the flowers hold them in place
    if (run.ticks >= Math.round(b.dur / b.tick)) return;
    e.data.tick -= dt;
    if (e.data.tick > 1e-6) return;
    e.data.tick += b.tick; run.ticks++;
    for (const G of run.grabbed) {   // the drain: pct of THEIR max HP each, a final-number tick, healed into her
      const f = G.f; if (!live(f)) continue;
      const got = dealDamage(w, f, cfDrainAmount(p, f, b), { source: p, kind: 'magic', dmgType: 'magic', isUlt: true, effectTick: true, isDot: true, crit: false, color: L.c, knockback: 0, aoe: true }) || 0;
      G.drained += got; run.dealt += got;
      if (got > 0 && !gone(p)) { const h = heal(w, p, got, p) || 0; run.healed += h; run.spilled += overflow(w, p, got - h); }
      if (got > 0) w.particles.burst('spark', f.x, f.y - (f.height || 80) * 0.5, 5, { colors: [WHITE, L.c3, ...L.cols], speed: 0.8 });
    }
    if (run.grabbed.length) sfx(w, 'heal', p.x, { vol: 0.25, pitch: 1.5 });
  }, ground(e, ctx, w) {   // the bloom field at the aim + under each grabbed foe its own flower base (the design's back layer)
    const T = (w && w.time) || e.t, grow = Math.min(1, e.t / Math.max(0.05, b.tel)), k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (life - e.t) / 0.8));
    if (k <= 0.01) return;
    const RR = R * (0.25 + 0.75 * grow);
    ctx.save(); ctx.translate(X, Y);
    ctx.save(); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over';
    const g0 = ctx.createRadialGradient(0, 0, RR * 0.1, 0, 0, RR); g0.addColorStop(0, rgba(L.solid, 0.7 * k)); g0.addColorStop(0.8, rgba(L.solid, 0.5 * k)); g0.addColorStop(1, rgba(L.d, 0.35 * k));
    ctx.fillStyle = g0; ctx.beginPath(); ctx.arc(0, 0, RR, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.9 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, RR, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, RR * 1.05, L.c, 0.4 * k);
    ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, RR, 0, TAU); ctx.stroke();
    if (L.design === 'plum') {   // a) a ring of dark plum branches with glowing blossoms round the field
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.c3, 0.28 * k); ctx.beginPath(); ctx.arc(0, 0, RR * 0.9, 0, TAU); ctx.fill();   // a rosy blush on the field
      ctx.strokeStyle = rgba(L.vine, 0.95 * k); ctx.lineWidth = 8; ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) { const q = i * TAU / 7 + 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(q) * RR * 0.95, Math.sin(q) * RR * 0.95); ctx.quadraticCurveTo(Math.cos(q + 0.3) * RR * 0.6, Math.sin(q + 0.3) * RR * 0.6, Math.cos(q + 0.55) * RR * 0.35, Math.sin(q + 0.55) * RR * 0.35); ctx.stroke(); }
    } else if (L.design === 'peony') {   // b) a giant flat peony rosette opening on the field
      ctx.globalCompositeOperation = 'source-over';
      for (const [n, rr, c, al] of [[10, 0.95, L.solid, 0.9], [10, 0.88, L.cols[0], 0.7], [8, 0.62, L.cols[1], 0.75], [6, 0.38, L.cols[2], 0.8]]) for (let i = 0; i < n; i++) { const q = i * TAU / n + rr * 2 + T * 0.1; ctx.save(); ctx.rotate(q); ctx.fillStyle = rgba(c, al * k); ctx.beginPath(); ctx.ellipse(RR * rr * 0.55, 0, RR * rr * 0.45, RR * rr * 0.2, 0, 0, TAU); ctx.fill(); ctx.restore(); }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, RR * 0.25, L.c3, 0.8 * k);
    } else {   // c) a jade pond: ripples and floating lotus pads
      for (let i = 0; i < 3; i++) { const u = (T * 0.5 + i / 3) % 1; ctx.strokeStyle = rgba(L.c2, 0.55 * k * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, RR * u, 0, TAU); ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + 0.4, x = Math.cos(q) * RR * 0.66, y = Math.sin(q) * RR * 0.66; ctx.fillStyle = rgba(L.solid, 0.95 * k); ctx.beginPath(); ctx.arc(x, y, RR * 0.17, 0.3, TAU); ctx.lineTo(x, y); ctx.fill(); ctx.fillStyle = rgba(L.vine, 0.95 * k); ctx.beginPath(); ctx.arc(x, y, RR * 0.14, 0.35, TAU - 0.05); ctx.lineTo(x, y); ctx.fill(); }
    }
    ctx.restore();
    if (L.design === 'plum') for (const [q, rr, s, ci, rot] of SEED) plum(ctx, Math.cos(q) * RR * rr, Math.sin(q) * RR * rr * SQ, s, rot + T * 0.3, L.cols[ci % 3], L, k * grow);
    ctx.restore();
    if (!run.bloomed) return;
    const gk = Math.min(1, (w.time - run.t0) * 3);
    for (const G of run.grabbed) {
      const f = G.f; if (!live(f)) continue; const wv = (f.r || 22) + 18, kk = k * gk;
      if (L.design === 'peony') { ctx.save(); petalRing(ctx, f.x, f.y, wv * 0.8, 46 + 20 * gk, 22, 8, 1 - gk * 0.7, [L.solid, L.cols[0]], L.d, kk, false); ctx.restore(); }
      else if (L.design === 'lotus') { ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.95 * kk); ctx.beginPath(); ctx.ellipse(f.x, f.y + 2, wv * 1.25, wv * 0.55, 0, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(L.vine, kk); ctx.beginPath(); ctx.ellipse(f.x, f.y + 1, wv * 1.1, wv * 0.46, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, f.x, f.y, wv * 1.4, L.c, 0.5 * kk); ctx.restore(); }
      else { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, f.x, f.y, wv * 1.3, L.c, 0.5 * kk); ctx.restore(); }
    }
  }, top(e, ctx, w) {   // the grab on each foe (vines / closing peony / lotus petals) + the life flow from each foe to her
    if (!run.bloomed) return;
    const T = (w && w.time) || e.t, k = Math.max(0, Math.min(1, (life - e.t) / 0.8)), gk = Math.min(1, (w.time - run.t0) * 3), draining = run.ticks < Math.round(b.dur / b.tick);
    ctx.save();
    for (const G of run.grabbed) {
      const f = G.f; if (!live(f)) continue;
      const h = (f.height || 80) * (f.scaleK || 1), wv = (f.r || 22) + 16, kk = k * gk;
      ctx.globalCompositeOperation = 'source-over';   // (the last foe's glow left 'lighter' on)
      if (L.design === 'plum') {   // a) two plum vines coiling up the body with blossoms
        ctx.lineCap = 'round';
        for (let v = 0; v < 2; v++) {
          for (const [lw, col, al, comp] of [[10, L.d, 0.9, 'source-over'], [6, L.vine, 1, 'source-over'], [3, L.c3, 0.9, 'source-over'], [1.6, L.c2, 0.9, 'lighter']]) {
            ctx.globalCompositeOperation = comp; ctx.strokeStyle = rgba(col, al * kk); ctx.lineWidth = lw; ctx.beginPath();
            for (let j = 0; j <= 22; j++) { const u = j / 22 * gk, q = u * 9 + v * Math.PI + T * 0.6, x = f.x + Math.cos(q) * wv * (1 - u * 0.35), y = f.y + 4 - u * h * 0.78 + Math.sin(q) * 5; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
            ctx.stroke();
          }
          for (let j = 1; j <= 4; j++) { const u = j / 5 * gk, q = u * 9 + v * Math.PI + T * 0.6; plum(ctx, f.x + Math.cos(q) * wv * (1 - u * 0.35), f.y + 4 - u * h * 0.78 + Math.sin(q) * 5, 9.5, q, L.cols[(j + v) % 3], L, kk); }
        }
      } else if (L.design === 'peony') {   // b) the front petals of the giant peony closing round the foe
        petalRing(ctx, f.x, f.y, wv * 0.8, 46 + 20 * gk, 22, 8, 1 - gk * 0.7, [L.solid, L.cols[0]], L.d, kk, true);
        petalRing(ctx, f.x, f.y + 2, wv * 0.55, 30 + 10 * gk, 16, 6, 1 - gk * 0.8, [L.cols[0], L.cols[2]], L.solid, kk, true, 0.5);
        ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const q = i * TAU / 5 + T; glow(ctx, f.x + Math.cos(q) * wv * 0.5, f.y - 30 * gk + Math.sin(q) * 6, 7, L.c3, 0.7 * kk); }
      } else {   // c) jade lotus petals rising from the pad and gripping the legs
        ctx.globalCompositeOperation = 'source-over';
        petalRing(ctx, f.x, f.y, wv * 0.85, 26 + 12 * gk, 13, 9, 0.15, [L.vine, L.c], L.d, kk, true);
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.6 * kk); ctx.lineWidth = 2;
        for (let j = 0; j < 2; j++) { ctx.beginPath(); ctx.ellipse(f.x, f.y - h * (0.12 + j * 0.16), wv * (0.8 - j * 0.12), 6, 0, 0, TAU); ctx.stroke(); }
      }
      if (draining && !gone(p)) lifeFlow(ctx, L, f.x, f.y - h * 0.55, p.x, p.y - (p.height || 100) * 0.55, T, kk, G.seed);
    }
    if (draining && run.grabbed.length && !gone(p)) { const ph = (p.height || 100) * (p.scaleK || 1); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - ph * 0.5, ph * 0.6, L.c3, 0.3 * k * (0.7 + 0.3 * Math.sin(T * 6))); }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X, Y - 20, R * 1.3, { color: L.c, intensity: 0.5, glow: 0.4 }); } });
  return run;
}

export const ABILITIES_CAIFUREN = {
  caifuren_basic: { cast: basic },
  caifuren_skill: { cast: skill },
  caifuren_ult: { cast: ult },
};
