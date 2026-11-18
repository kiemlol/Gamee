// The new beast bosses' moves (data/enemies_nb.js, kits in game/bosses_ch1.js). Every move is telegraphed and a dash gets through (dealDamage skips a dashing hero). Must NOT import enemy.js.
// NB_1 the nine-tailed fox: the user's fire ball move in the two looks they picked (user 2026-11-04: "ลูกไฟ พุ่งกระจายทั่วๆจอ", "เอา a และ c เลย"): foxFireRain (tails shoot up, balls fall on marked spots all over the field) and foxSpirits (fox-shaped flames bounce around the field and split).
// Solid colour first, then a thin additive core: pure additive light washes out on the bright sand (see boss_sig_fx.js).
import { spawnEffect } from './entity.js';
import { hitCircle, hitLine, dealDamage, applyStatus } from './combat.js';
import { dashAttack } from './enemy_ai_v2.js';
import { rgba, drawSprite } from '../core/render.js';
import { sfx, TAU } from './enemy_ai.js';
import { chargeAura, bloom, glowOrb } from './bosses_v4_fx.js';
import { glowZone, pillar } from './boss_sig_fx.js';
import { rng } from '../core/math.js';
import { addEffect } from './effects.js';
import { waterPrison } from './enemy_fish.js';
import { auraOn, motes as glowMotes, lightBurst, shards, glowCrack, crackStar, waterCrown, flowBeam, gloryBeam, prismCut, glowLane } from './enemy_nb_glow.js';   // user 2026-11-08: the moves made prettier

const FIRE = '#ff7a1a', DEEP = '#d63a10', GOLD = '#ffd23f', WHITE = '#ffffff';
const more = (e, n) => (e.phase === 2 ? Math.ceil(n * 1.35) : n);
const ICE_MIST = ['#bff0ff', '#e8fbff', '#7fd8ff'], FROST_PAL = ['#4fb8e8', '#bff0ff', '#ffffff'];
/** Power around the boss for the whole move: the aura + glowing specks (ice: crystals). */
const dress = (w, e, time, pal, ice) => { auraOn(w, e, time, pal); glowMotes(w, e.x, e.y, e.r * 2.6, time, ice ? ICE_MIST : [pal[1], pal[2]], { follow: e, n: 20, ice: !!ice, H: e.drawH }); };
/** The part of the field a move may use: around the boss, inside the arena. */
function field(w, e, reach) {
  const b = w.arena && w.arena.bounds;
  if (!b) return { x1: e.x - reach, x2: e.x + reach, y1: e.y - 200, y2: e.y + 200 };
  return { x1: Math.max(b.x + 20, e.x - reach), x2: Math.min(b.x + b.w - 20, e.x + reach), y1: b.y + 10, y2: b.y + b.h - 10 };
}
function cast(w, e, t, P, color, mem, part, go) {
  e.mem[mem] = P.cd; e.faceTo(t);
  if (P.label && w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, color);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.4 });
  e.startAction({ windup: P.cast, pose: 2, light: color, active: 0.2, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color, 'fire'); if (part) part(w2, en, dt, k); }, strike: go });
}
// ---- A: fire rain
/** A round ball of fire with a long tail, from (x0, y0) to (x1, y1) over `time`. */
function ball(w, x0, y0, x1, y1, time, R, onEnd) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  spawnEffect(w, { x: x1, y: y1, life: time, topLayer: true,
    update(ef, w2) { if (onEnd && ef.t >= time - 0.02 && !ef.end) { ef.end = true; onEnd(w2); } },
    top(ef, ctx) {
      const u = Math.min(1, ef.t / time), x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, L = R * 6;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = rgba(DEEP, 0.9); ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(-R, -R * 1.15, 0, -R); ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2); ctx.quadraticCurveTo(-R, R * 1.15, -L, 0); ctx.fill();
      ctx.fillStyle = FIRE; ctx.beginPath(); ctx.moveTo(-L * 0.7, 0); ctx.quadraticCurveTo(-R * 0.8, -R * 0.8, 0, -R * 0.78); ctx.arc(0, 0, R * 0.78, -Math.PI / 2, Math.PI / 2); ctx.quadraticCurveTo(-R * 0.8, R * 0.8, -L * 0.7, 0); ctx.fill();
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(0, 0, R * 0.58, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      const G = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 2.1); G.addColorStop(0, rgba(WHITE, 0.95)); G.addColorStop(0.28, rgba(GOLD, 0.6)); G.addColorStop(1, rgba(FIRE, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R * 2.1, 0, TAU); ctx.fill();
      ctx.restore();
    } });
}
/** The warning on the ground: a solid orange ring that closes in, readable on pale floors too. */
function fireMark(w, x, y, r, time) {
  spawnEffect(w, { x, y, life: time, ground(ef, ctx) {
    const u = Math.min(1, ef.t / time), H = 0.55;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, H);
    ctx.fillStyle = rgba(FIRE, 0.16 + 0.2 * u); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(DEEP, 0.95); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgba(FIRE, 0.55); ctx.beginPath(); ctx.arc(0, 0, r * u, 0, TAU); ctx.fill();
    ctx.restore();
  } });
}
/** Where a ball lands: tongues of solid flame, a small hot core. */
function flameBurst(w, x, y, r) {
  const life = 0.42, seed = Math.random() * 9;
  bloom(w, x, y - 20, r * 0.6, GOLD, 6);
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), k = Math.sin(u * Math.PI), R = r * (0.5 + 0.55 * u), n = 9;
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = Math.min(1, 1.6 - 1.6 * u);
    for (const [c, m] of [[DEEP, 1], [FIRE, 0.76], [GOLD, 0.48]]) {
      ctx.fillStyle = c; ctx.beginPath();
      for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI, up = i % 2 ? 1.05 + 0.5 * Math.sin(seed + i * 2.3) : 0.42; ctx.lineTo(-Math.cos(a) * R * m * (i % 2 ? 0.95 : 1), -Math.sin(a) * R * m * up * (0.7 + 1.1 * k)); }
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, R * m, R * m * 0.32, 0, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter'; const G = ctx.createRadialGradient(0, -12, 0, 0, -12, R * 0.55); G.addColorStop(0, rgba(WHITE, 0.85 * k)); G.addColorStop(1, rgba(GOLD, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, -12, R * 0.55, 0, TAU); ctx.fill();
    ctx.restore();
  } });
}
function fallFire(w, e, x, y, P) {
  const R = 16 + P.r * 0.1, H = 860, dx = 260 * (rng.chance(0.5) ? 1 : -1);
  fireMark(w, x, y, P.r, P.time);
  ball(w, x + dx, y - H, x, y, P.time, R);
  spawnEffect(w, { x, y, life: P.time + 0.05, update(ef, w2) {
    if (ef.t < P.time || ef.done) return;
    ef.done = true; if (e._killed) return;
    hitCircle(w2, e, x, y, P.r, e.dmg(P.dmg), { team: 'enemy', kind: 'magic', color: FIRE });
    flameBurst(w2, x, y, P.r);
    w2.particles.burst('spark', x, y - 20, 9, { colors: [WHITE, GOLD, FIRE], speed: 1.9 });
    sfx(w2, 'explosion', x, { vol: 0.16, pitch: 1.5 });
  } });
}
/** Nine balls leave the tail tips one by one during the cast. */
function tailShots(w, e, time) {
  const back = (e.target && e.target.x > e.x) ? -1 : 1;
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI * 0.8 + Math.PI * 0.1, x0 = e.x + back * (40 + Math.sin(a) * e.drawH * 0.42), y0 = e.y - e.drawH * 0.16 - Math.sin(a) * e.drawH * 0.26 - (i % 3) * 22;
    spawnEffect(w, { x: x0, y: y0, life: (i / 9) * time + 0.01, update(ef, w2) { if (ef.t >= (i / 9) * time - 0.02 && !ef.go && !e._killed) { ef.go = true; ball(w2, x0, y0, x0 + back * rng.range(10, 110), y0 - 760, 0.55, 13); sfx(w2, 'portal', x0, { vol: 0.14, pitch: 1.9 }); } } });
  }
}
export function foxFireRain(w, e, t) {
  const P = e.def.attacks.firerain;
  tailShots(w, e, P.cast);
  cast(w, e, t, P, FIRE, 'rainCd', null, (w2, en) => {
    if (w2.fx.flashScreen) w2.fx.flashScreen(FIRE, 0.14, 0.25);
    const F = field(w2, en, P.reach), n = more(en, P.n);
    spawnEffect(w2, { x: en.x, y: en.y, life: n * P.gap + 0.1, update(ef, w3) {
      const i = Math.floor(ef.t / P.gap);
      while ((ef.done || 0) <= i && (ef.done || 0) < n && !en._killed) {
        const k = ef.done = (ef.done || 0) + 1, L = w3.alivePlayers();
        // one in four falls on a hero, the rest anywhere on the field
        const q = k % 4 === 0 && L.length ? L[rng.int(0, L.length - 1)] : null;
        fallFire(w3, en, q ? q.x : rng.range(F.x1, F.x2), q ? q.y : rng.range(F.y1, F.y2), P);
      }
    } });
  });
}
// ---- C: bouncing fox spirits
/** (user 2026-11-04: "จิ้งจอกควรจะใสๆแล้วเรืองแสง") a see-through fox of light: one body path so the overlaps stay even, a bright rim, a hot core. A soft colour halo first, so it still shows on pale floors. */
function drawSpirit(ctx, s, T) {
  const dir = s.vx >= 0 ? 1 : -1, k = s.size * 1.45, wag = Math.sin(T * 16 + s.seed) * 5, y = s.y - 34, pulse = 0.85 + 0.15 * Math.sin(T * 9 + s.seed);
  if (s.trail.length > 1) {
    for (const [c, W, op, al] of [[FIRE, 11 * k, 'source-over', 0.3], [GOLD, 4 * k, 'lighter', 0.7]]) {
      ctx.save(); ctx.globalCompositeOperation = op; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 1; i < s.trail.length; i++) { const u = i / s.trail.length; ctx.strokeStyle = rgba(c, u * al); ctx.lineWidth = W * u; ctx.beginPath(); ctx.moveTo(s.trail[i - 1][0], s.trail[i - 1][1] - 34); ctx.lineTo(s.trail[i][0], s.trail[i][1] - 34); ctx.stroke(); }
      ctx.restore();
    }
  }
  ctx.save(); ctx.translate(s.x, y); ctx.scale(dir * k, k); ctx.rotate(Math.atan2(s.vy, Math.abs(s.vx)) * 0.5);
  const H = ctx.createRadialGradient(2, -4, 4, 2, -4, 66); H.addColorStop(0, rgba(FIRE, 0.3 * pulse)); H.addColorStop(0.55, rgba(FIRE, 0.13 * pulse)); H.addColorStop(1, rgba(FIRE, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(2, -4, 66, 0, TAU); ctx.fill();
  const fox = () => {
    ctx.beginPath();
    ctx.moveTo(-14, -6); ctx.quadraticCurveTo(-34, -18, -60, -13 + wag); ctx.quadraticCurveTo(-45, -2, -62, 9 - wag); ctx.quadraticCurveTo(-34, 13, -14, 7); ctx.closePath();   // tail
    ctx.moveTo(25, 0); ctx.ellipse(0, 0, 25, 12, 0, 0, TAU);   // body
    for (const lx of [-13, -5, 9, 16]) { const L = 12 + Math.sin(T * 22 + lx) * 4; ctx.moveTo(lx + 3, 6); ctx.lineTo(lx + 2, 7 + L); ctx.lineTo(lx - 2, 7 + L); ctx.lineTo(lx - 3, 6); ctx.closePath(); }   // legs
    ctx.moveTo(16, -18); ctx.lineTo(19, -32); ctx.lineTo(25, -21); ctx.lineTo(31, -32); ctx.lineTo(34, -17); ctx.lineTo(44, -6); ctx.lineTo(30, 3); ctx.quadraticCurveTo(15, 2, 13, -8); ctx.closePath();   // head + ears
  };
  const B = ctx.createLinearGradient(-60, 0, 44, 0); B.addColorStop(0, rgba(DEEP, 0.28)); B.addColorStop(0.5, rgba(FIRE, 0.42)); B.addColorStop(1, rgba(FIRE, 0.55));
  fox(); ctx.fillStyle = B; ctx.fill('nonzero');
  ctx.lineJoin = 'round'; ctx.strokeStyle = rgba(DEEP, 0.95); ctx.lineWidth = 2.8; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  fox(); ctx.strokeStyle = rgba(GOLD, 0.8 * pulse); ctx.lineWidth = 1.1; ctx.stroke();
  for (const [x0, y0, R, c, al] of [[2, -1, 20, WHITE, 0.26], [27, -10, 10, WHITE, 0.34], [-36, -2, 12, GOLD, 0.22]]) { const G = ctx.createRadialGradient(x0, y0, 0, x0, y0, R); G.addColorStop(0, rgba(c, al * pulse)); G.addColorStop(1, rgba(GOLD, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(x0, y0, R, 0, TAU); ctx.fill(); }
  ctx.fillStyle = rgba(WHITE, 1); ctx.beginPath(); ctx.arc(31, -11, 2.2, 0, TAU); ctx.fill();
  ctx.restore();
}
function spawnSpirit(w, e, P, F, x, y, a, size, canSplit) {
  const s = { x, y, vx: Math.cos(a) * P.speed, vy: Math.sin(a) * P.speed * 0.62, size, trail: [], seed: Math.random() * 9, next: new Map() };
  spawnEffect(w, { x, y, life: P.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      let hit = false;
      if (s.x < F.x1) { s.x = F.x1; s.vx = Math.abs(s.vx); hit = true; } else if (s.x > F.x2) { s.x = F.x2; s.vx = -Math.abs(s.vx); hit = true; }
      if (s.y < F.y1) { s.y = F.y1; s.vy = Math.abs(s.vy); hit = true; } else if (s.y > F.y2) { s.y = F.y2; s.vy = -Math.abs(s.vy); hit = true; }
      s.trail.push([s.x, s.y]); if (s.trail.length > 22) s.trail.shift();
      ef.x = s.x; ef.y = s.y;
      if (hit) {
        bloom(w2, s.x, s.y - 30, 70, GOLD, 8); w2.particles.burst('spark', s.x, s.y - 30, 7, { colors: [WHITE, GOLD, FIRE], speed: 1.6 }); sfx(w2, 'portal', s.x, { vol: 0.14, pitch: 2 });
        if (canSplit) { canSplit = false; const left = P.life - ef.t, A = Math.atan2(s.vy / 0.62, s.vx); spawnSpirit(w2, e, Object.assign({}, P, { life: left }), F, s.x, s.y, A + 0.75, size * 0.8, false); s.vx = Math.cos(A - 0.4) * P.speed; s.vy = Math.sin(A - 0.4) * P.speed * 0.62; }
      }
      for (const q of w2.alivePlayers()) {
        if (Math.hypot(q.x - s.x, (q.y - s.y) * 1.6) > P.r * size + (q.r || 0) || (s.next.get(q) || 0) > ef.t) continue;
        s.next.set(q, ef.t + P.hitGap);
        dealDamage(w2, q, e.dmg(P.dmg), { source: e, team: 'enemy', kind: 'magic', color: FIRE, aoe: true });
      }
    },
    top(ef, ctx, w2) { drawSpirit(ctx, s, (w2 && w2.time) || ef.t); },
    lights(ef, L) { L.add(s.x, s.y - 30, 120, { color: FIRE, intensity: 0.5, glow: 0.3 }); } });
}
export function foxSpirits(w, e, t) {
  const P = e.def.attacks.spirits;
  cast(w, e, t, P, GOLD, 'spiritCd', null, (w2, en) => {
    const F = field(w2, en, P.reach), n = more(en, P.n), a0 = rng.range(0, TAU);
    bloom(w2, en.x, en.chestY(), 120, FIRE, 8); sfx(w2, 'portal', en.x, { vol: 0.45, pitch: 1.1 });
    for (let i = 0; i < n; i++) spawnSpirit(w2, en, P, F, en.x, en.y, a0 + (i / n) * TAU, 1, true);
  });
}
// ---- the moves I chose for it: a fan of fire, a trick, a sweep of the tails
export function foxFan(w, e, t) {
  const P = e.def.attacks.fan;
  e.faceTo(t);
  e.startAction({ windup: P.cast, pose: 2, light: FIRE, active: 0.15, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, FIRE, 'fire'); },
    strike(w2, en) {
      const a0 = en.angleTo(en.target && !en.target.dead ? en.target : t), n = more(en, P.n), mid = (n - 1) / 2;
      for (let i = 0; i < n; i++) glowOrb(w2, en, { x: en.x, y: en.y, angle: a0 + (i - mid) * P.spread, speed: P.speed, dmg: P.dmg, color: FIRE, core: WHITE, life: P.life, radius: 13, size: 1.15, kind: 'magic', z: en.drawH * 0.5 });
      bloom(w2, en.x, en.chestY(), 90, GOLD, 8); sfx(w2, 'portal', en.x, { vol: 0.3, pitch: 1.6 });
    } });
}
/** Vanishes in a puff of fire, leaving a blast where it stood, and comes back on another side of the hero. */
export function foxBlink(w, e, t) {
  const P = e.def.attacks.blink;
  cast(w, e, t, P, GOLD, 'blinkCd', null, (w2, en) => {
    const x0 = en.x, y0 = en.y, F = field(w2, en, 2000), q = en.target && !en.target.dead ? en.target : t, side = rng.chance(0.5) ? 1 : -1;
    glowZone(w2, x0, y0, P.r, P.time, FIRE);
    en.trackTel(w2.fx.telegraphCircle(x0, y0, P.r, P.time, { color: FIRE, alpha: 0.32, light: false, onDone: (w3) => { if (en._killed) return; hitCircle(w3, en, x0, y0, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', color: FIRE }); pillar(w3, x0, y0, P.r * 0.8, FIRE, 0.6); sfx(w3, 'explosion', x0, { vol: 0.3, pitch: 1.2 }); } }));
    bloom(w2, x0, y0 - en.drawH * 0.4, 90, GOLD, 8);
    en.x = Math.max(F.x1, Math.min(F.x2, q.x + side * P.dist)); en.y = Math.max(F.y1, Math.min(F.y2, q.y + rng.range(-70, 70)));
    en.faceTo(q); bloom(w2, en.x, en.y - en.drawH * 0.4, 90, GOLD, 8); sfx(w2, 'portal', en.x, { vol: 0.4, pitch: 1.5 });
  });
}
/** Heroes too close: the nine tails sweep all around it. */
export function foxSweep(w, e, t) {
  const P = e.def.attacks.sweep; e.mem.sweepCd = P.cd; e.faceTo(t);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, FIRE);
  glowZone(w, e.x, e.y, P.r, P.time, FIRE);
  e.trackTel(w.fx.telegraphCircle(e.x, e.y, P.r, P.time, { color: FIRE, alpha: 0.3, light: false }));
  e.startAction({ windup: P.time, pose: 2, light: FIRE, active: 0.15, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, FIRE, 'fire'); },
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', color: FIRE, knockback: 260 }); w2.fx.ring(en.x, en.y, 40, P.r, FIRE, 0.3, 14); bloom(w2, en.x, en.y - 40, P.r * 0.8, GOLD, 14); if (w2.shake) w2.shake(5, 0.15); sfx(w2, 'explosion', en.x, { vol: 0.3, pitch: 1.3 }); } });
}
export const foxNear = (w, e, R) => w.alivePlayers().some((q) => Math.hypot(q.x - e.x, q.y - e.y) < R);
// ---- NB_2 the buffalo: the user's moves (user 2026-11-04: "พุ่งชนแบบรวดเร็ว สีรุ้งเรืองแสง และท่ากระโดดลงมากระทืบแผ่นดินแตก"): bullCharge and bullStomp; bullChop, bullFissure, bullRoar are the moves I chose for it.
const RAINBOW = ['#ff4d4d', '#ff9a3a', '#ffe14d', '#4de06a', '#4dc3ff', '#6a7dff', '#c46aff'];
const ROCK_D = '#35261a';
const pick = (e, t) => (e.target && !e.target.dead && !e.target.downed ? e.target : t);
/** Seven bands along a line on the ground. `pts` grows while the boss runs; `life` s, fades at the end. Colour first, a thin white centre on top: it must not wash out. */
function rainbowRibbon(w, pts, W, life) {
  return spawnEffect(w, { x: pts[0][0], y: pts[0][1], life, ground(ef, ctx) {
    if (pts.length < 2) return;
    const fade = Math.min(1, (life - ef.t) / (life * 0.5)), n = RAINBOW.length, band = W / n;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const path = (off) => { ctx.beginPath(); for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(i - 1, 0)], a = Math.atan2(q[1] - r[1], q[0] - r[0]), x = p[0] - Math.sin(a) * off, y = p[1] + Math.cos(a) * off * 0.6; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } };
    for (let i = 0; i < n; i++) { ctx.strokeStyle = rgba(RAINBOW[i], 0.82 * fade); ctx.lineWidth = band + 1; path((i - (n - 1) / 2) * band); ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.5 * fade); ctx.lineWidth = band * 0.8; path(0); ctx.stroke();
    ctx.restore();
  } });
}
/** The lane it is about to run down: thin rainbow edges that fill in. */
function rainbowLane(w, x0, y0, x1, y1, W, time) {
  spawnEffect(w, { x: x0, y: y0, life: time, ground(ef, ctx) {
    const u = Math.min(1, ef.t / time), n = RAINBOW.length, band = W / n, a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
    for (let i = 0; i < n; i++) { ctx.fillStyle = rgba(RAINBOW[i], 0.2 + 0.32 * u); ctx.fillRect(0, (i - n / 2) * band * 0.7, L * u, band * 0.7); }
    ctx.strokeStyle = rgba(WHITE, 0.8); ctx.lineWidth = 3; ctx.strokeRect(0, -W * 0.35, L, W * 0.7);
    ctx.restore();
  } });
}
/** Rainbow bursts while it runs and where it stops. */
function rainbowBurst(w, x, y, r) {
  RAINBOW.forEach((c, i) => w.fx.ring(x, y, 12 + i * 6, r * (0.55 + i * 0.09), c, 0.34, 7));
  w.particles.burst('spark', x, y - 30, 14, { colors: RAINBOW, speed: 2.2 });
}
export function bullCharge(w, e, t) {
  const P = e.def.attacks.charge; e.mem.chargeCd = P.cd;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, RAINBOW[2]);
  let left = more(e, P.n), hue = 0;
  const go = (w2) => {
    if (e._killed || left-- <= 0 || !w2.alivePlayers().length) return;
    const q = pick(e, t), a = e.angleTo(q), F = field(w2, e, 3000), L = Math.min(P.dist, e.distTo(q) + P.over);
    const x1 = Math.max(F.x1, Math.min(F.x2, e.x + Math.cos(a) * L)), y1 = Math.max(F.y1, Math.min(F.y2, e.y + Math.sin(a) * L));
    rainbowLane(w2, e.x, e.y, x1, y1, e.r * 2.4, P.time);
    const pts = [[e.x, e.y]]; let ribbon = null, spark = 0;
    dashAttack(w2, e, q, { toTarget: true, overshoot: P.over, dist: P.dist, speed: P.speed, time: P.time, width: e.r * 2 + 40, dmg: P.dmg, kb: 240, color: RAINBOW[hue++ % RAINBOW.length], recover: 0.06, pitch: 0.8,
      trail(w3, en, dt) {
        pts.push([en.x, en.y]); if (!ribbon) ribbon = rainbowRibbon(w3, pts, en.r * 2.2, 1.5);
        spark -= dt; if (spark <= 0) { spark = 0.035; w3.particles.burst('spark', en.x, en.y - en.drawH * rng.range(0.1, 0.7), 2, { colors: RAINBOW, speed: 1.4 }); }
      },
      end(w3) { rainbowBurst(w3, e.x, e.y, e.r * 2.6); if (w3.shake) w3.shake(5, 0.12); sfx(w3, 'explosion', e.x, { vol: 0.25, pitch: 1.5 }); go(w3); } });
  };
  go(w);
}
// (user 2026-11-04: "ไม่ให้พื้นเป็นแบบเหลี่ยมๆ ไม่สวยเลย ให้เป็น เอฟเฟกสวยๆ ดินแตกเรืองแสง") no plates, no rocks: the earth splits along thin lines of light, and light bursts out of them.
const SPARKS = [WHITE, GOLD, FIRE];
/** Light bursts up along a line, one spout after another. Hits the whole line once. */
function eruptLine(w, e, x0, y0, x1, y1, W, dmg, o = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.round(L / 62)), life = 0.8, seed = Math.random() * 9;
  if (!e._killed) hitLine(w, e, x0, y0, x1, y1, W, e.dmg(dmg), { team: 'enemy', color: FIRE, stun: o.stun, knockback: 110 });
  spawnEffect(w, { x: (x0 + x1) / 2, y: Math.max(y0, y1), life, topLayer: true, top(ef, ctx) {
    ctx.save();
    for (let i = 0; i < n; i++) {
      const p = (i + 0.5) / n, u = (ef.t - p * 0.22) / 0.52; if (u <= 0 || u >= 1) continue;
      const k = Math.sin(u * Math.PI), s0 = Math.sin(seed + i * 2.4), x = x0 + (x1 - x0) * p + s0 * 10, y = y0 + (y1 - y0) * p, h = (120 + 110 * Math.abs(s0)) * Math.pow(k, 0.7), b = W * 0.3 * k;
      const spout = (m, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - b * m, y); ctx.quadraticCurveTo(x - b * m * 0.7, y - h * 0.55, x + s0 * 6, y - h * m); ctx.quadraticCurveTo(x + b * m * 0.7, y - h * 0.55, x + b * m, y); ctx.quadraticCurveTo(x, y + b * m * 0.4, x - b * m, y); ctx.fill(); };
      ctx.globalCompositeOperation = 'source-over'; spout(1, rgba(DEEP, 0.62 * k)); spout(0.74, rgba(FIRE, 0.85 * k)); spout(0.46, rgba(GOLD, 0.95 * k));
      ctx.globalCompositeOperation = 'lighter'; spout(0.2, rgba(WHITE, 0.9 * k));
      const G = ctx.createRadialGradient(x, y - h * 0.3, 0, x, y - h * 0.3, h * 0.55); G.addColorStop(0, rgba(GOLD, 0.3 * k)); G.addColorStop(1, rgba(FIRE, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(x, y - h * 0.3, h * 0.55, 0, TAU); ctx.fill();
    }
    ctx.restore();
  } });
  for (let i = 0; i < 5; i++) { const p = Math.random(); w.particles.burst('spark', x0 + (x1 - x0) * p, y0 + (y1 - y0) * p - 20, 5, { colors: SPARKS, speed: 2.1 }); }
}
/** One jagged line of light: a soft glow on the floor, dark split earth, a hot core. */
function strokeCrack(ctx, pts, m, W, flare) {
  const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= m; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'source-over';
  path(); ctx.strokeStyle = rgba(FIRE, 0.16 + 0.2 * flare); ctx.lineWidth = W * 1.5; ctx.stroke();
  path(); ctx.strokeStyle = rgba(FIRE, 0.28 + 0.25 * flare); ctx.lineWidth = W * 0.8; ctx.stroke();
  path(); ctx.strokeStyle = rgba(ROCK_D, 0.9); ctx.lineWidth = W * 0.3; ctx.stroke();
  path(); ctx.strokeStyle = FIRE; ctx.lineWidth = W * 0.17; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  path(); ctx.strokeStyle = rgba(GOLD, 0.95); ctx.lineWidth = W * 0.09; ctx.stroke();
  path(); ctx.strokeStyle = rgba(WHITE, 0.45 + 0.5 * flare); ctx.lineWidth = W * 0.035 + 1; ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
}
const jag = (x0, y0, a, len, n, amp) => { const pts = [], seed = Math.random() * 9; for (let i = 0; i <= n; i++) { const d = (i / n) * len, q = i && i < n ? Math.sin(seed + i * 2.1) * amp : 0; pts.push([x0 + Math.cos(a) * d - Math.sin(a) * q, y0 + (Math.sin(a) * d + Math.cos(a) * q) * 0.62]); } return pts; };
/** A crack in the ground that grows in `grow` s, glows, flares up at `grow`, and cools over `life` s. It forks twice. */
function crackLine(w, x0, y0, a, len, W, life, grow) {
  const n = 10, main = jag(x0, y0, a, len, n, 24), forks = [3, 6].map((i, k) => ({ at: i / n, pts: jag(main[i][0], (main[i][1] - y0) + y0, a + (k ? -0.62 : 0.62), len * 0.26, 4, 12) }));
  spawnEffect(w, { x: x0, y: y0, life,
    update(ef, w2) { if (Math.random() < 0.25 * (1 - ef.t / life)) { const p = main[Math.floor(Math.random() * (n + 1))]; w2.particles.burst('spark', p[0], p[1] - 6, 1, { colors: SPARKS, speed: 0.9 }); } },
    ground(ef, ctx) {
      const u = Math.min(1, ef.t / grow), cool = Math.min(1, (life - ef.t) / (life * 0.45)), flare = Math.max(0, 1 - Math.abs(ef.t - grow) / 0.5);
      ctx.save(); ctx.globalAlpha = cool;
      strokeCrack(ctx, main, Math.max(1, Math.round(u * n)), W, flare);
      for (const f of forks) if (u > f.at) strokeCrack(ctx, f.pts, Math.max(1, Math.round(Math.min(1, (u - f.at) / 0.4) * 4)), W * 0.55, flare);
      ctx.restore();
    } });
}
/** The landing: a web of fine glowing cracks in a hot patch of earth. */
function brokenGround(w, x, y, r, life) {
  const web = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + Math.random() * 0.25, d0 = r * (0.05 + Math.random() * 0.12); web.push(jag(x + Math.cos(a) * d0, y + Math.sin(a) * d0 * 0.62, a, r * (0.5 + Math.random() * 0.5), 5, 12)); }
  spawnEffect(w, { x, y, life, ground(ef, ctx) {
    const cool = Math.min(1, (life - ef.t) / (life * 0.45)), hot = Math.max(0, 1 - ef.t / 1.2), u = Math.min(1, ef.t / 0.25);
    ctx.save(); ctx.globalAlpha = cool;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.58);
    const G = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.05); G.addColorStop(0, rgba(GOLD, 0.35 + 0.45 * hot)); G.addColorStop(0.45, rgba(FIRE, 0.28 + 0.3 * hot)); G.addColorStop(1, rgba(DEEP, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, TAU); ctx.fill();
    ctx.restore();
    for (const pts of web) strokeCrack(ctx, pts, Math.max(1, Math.round(u * 5)), 26, hot);
    ctx.restore();
  } });
}
/** The warning where it will land. */
function landMark(w, x, y, r, time) {
  spawnEffect(w, { x, y, life: time, ground(ef, ctx) {
    const u = Math.min(1, ef.t / time);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.55);
    ctx.fillStyle = rgba(DEEP, 0.14 + 0.2 * u); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(ROCK_D, 0.95); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = FIRE; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgba(FIRE, 0.45); ctx.beginPath(); ctx.arc(0, 0, r * u, 0, TAU); ctx.fill();
    ctx.restore();
  } });
}
/** Crouches, leaps out of the picture, falls on the mark: the ground breaks, cracks run out, then light bursts out of each crack. Stand between the cracks, or dash. */
export function bullStomp(w, e, t) {
  const P = e.def.attacks.stomp, q = pick(e, t), F = field(w, e, 3000), tx = Math.max(F.x1, Math.min(F.x2, q.x)), ty = Math.max(F.y1, Math.min(F.y2, q.y)), x0 = e.x, y0 = e.y, wu = P.crouch + P.air, cu = P.crouch / wu;
  e.mem.stompCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, FIRE);
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 0.8 });
  landMark(w, tx, ty, P.r, wu);
  const tel = w.fx.telegraphCircle(tx, ty, P.r, wu, { color: FIRE, alpha: 0.18, light: false });
  e.startAction({ windup: wu, tel, pose: 2, light: FIRE, active: 0.2, recover: 0.8,
    windupTick(w2, en, dt, k) {
      if (k < cu) { en.syMul = 1 - 0.28 * (k / cu); en.sxMul = 1 + 0.12 * (k / cu); return; }
      const p = (k - cu) / (1 - cu), fall = p * p * (3 - 2 * p);
      if (!en.mem.leapt) { en.mem.leapt = true; w2.particles.burst('spark', en.x, en.y, 12, { colors: SPARKS, speed: 1.8 }); sfx(w2, 'dash', en.x, { vol: 0.6, pitch: 0.6 }); }
      en.syMul = 1.06; en.sxMul = 0.96; en.x = x0 + (tx - x0) * fall; en.y = y0 + (ty - y0) * fall; en.z = Math.sin(p * Math.PI) * P.high; en.untargetable = en.z > 150;
    },
    strike(w2, en) {
      en.mem.leapt = false; en.x = tx; en.y = ty; en.z = 0; en.syMul = 0.8; en.sxMul = 1.18; en.untargetable = false; if (w2.clampToArena) w2.clampToArena(en);
      hitCircle(w2, en, tx, ty, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 300, heavy: true, stun: P.stun, color: FIRE });
      if (w2.shake) w2.shake(24, 0.55); if (w2.hitstop) w2.hitstop(0.08); if (w2.fx.flashScreen) w2.fx.flashScreen('#ffd9a0', 0.22, 0.25);
      sfx(w2, 'explosion', tx, { vol: 1, pitch: 0.55 });
      brokenGround(w2, tx, ty, P.r, 4.2); flameBurst(w2, tx, ty, P.r * 0.7);
      w2.fx.ring(tx, ty, 30, P.r * 1.2, GOLD, 0.4, 12); w2.particles.burst('spark', tx, ty - 20, 30, { colors: SPARKS, speed: 2.6 });
      const n = more(en, P.cracks), a0 = rng.range(0, TAU), delay = P.delay;
      for (let i = 0; i < n; i++) {
        // a crack stops at the edge of the walkable floor, never up the wall behind it
        const a = a0 + (i / n) * TAU, sn = Math.sin(a) * 0.62, cs = Math.cos(a), B = field(w2, en, 3000), len = Math.max(120, Math.min(P.len, sn < 0 ? (ty - B.y1) / -sn : sn > 0 ? (B.y2 - ty) / sn : P.len, cs < 0 ? (tx - B.x1) / -cs : cs > 0 ? (B.x2 - tx) / cs : P.len)), X = tx + cs * len, Y = ty + sn * len;
        crackLine(w2, tx, ty, a, len, P.width, 4, delay * 0.7);
        spawnEffect(w2, { x: tx, y: ty, life: delay + 0.05, update(ef, w3) { if (ef.t >= delay && !ef.go) { ef.go = true; eruptLine(w3, en, tx, ty, X, Y, P.width, P.crackDmg); if (i === 0) { if (w3.shake) w3.shake(10, 0.2); sfx(w3, 'explosion', tx, { vol: 0.5, pitch: 0.8 }); } } } });
      }
    },
    end(w2, en) { en.syMul = en.sxMul = 1; },
    cancel(w2, en) { en.z = 0; en.untargetable = false; en.syMul = en.sxMul = 1; en.mem.leapt = false; } });
}
export function bullChop(w, e, t) {
  const P = e.def.attacks.chop, q = pick(e, t); e.mem.chopCd = P.cd; e.faceTo(q);
  const a = e.angleTo(q), x = e.x + Math.cos(a) * P.reach, y = e.y + Math.sin(a) * P.reach * 0.62;
  landMark(w, x, y, P.r, P.time);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(x, y, P.r, P.time, { color: FIRE, alpha: 0.18, light: false }), pose: 2, light: FIRE, active: 0.15, recover: 0.45,
    strike(w2, en) { hitCircle(w2, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 220, heavy: true, stun: P.stun, color: FIRE }); crackLine(w2, x, y, a, 220, 40, 1.6, 0.1); w2.particles.burst('spark', x, y - 16, 14, { colors: SPARKS, speed: 2 }); if (w2.shake) w2.shake(8, 0.15); sfx(w2, 'explosion', x, { vol: 0.35, pitch: 1.1 }); } });
}
/** The axe hits the floor: a crack runs at the hero, and light bursts out of it. */
export function bullFissure(w, e, t) {
  const P = e.def.attacks.fissure, q = pick(e, t), a = e.angleTo(q), F = field(w, e, 3000); e.faceTo(q);
  const x1 = Math.max(F.x1, Math.min(F.x2, e.x + Math.cos(a) * P.len)), y1 = Math.max(F.y1, Math.min(F.y2, e.y + Math.sin(a) * P.len)), x0 = e.x, y0 = e.y;
  e.startAction({ windup: P.cast, tel: w.fx.telegraphLine(x0, y0, x1, y1, P.width, P.cast + P.time, { color: FIRE, alpha: 0.26, light: false }), pose: 2, light: FIRE, active: 0.15, recover: 0.5,
    strike(w2, en) {
      crackLine(w2, x0, y0, Math.atan2((y1 - y0) / 0.62, x1 - x0), Math.hypot(x1 - x0, (y1 - y0) / 0.62), P.width, 2.4, P.time * 0.8); if (w2.shake) w2.shake(6, 0.12); sfx(w2, 'explosion', x0, { vol: 0.3, pitch: 1.2 });
      spawnEffect(w2, { x: x0, y: y0, life: P.time + 0.05, update(ef, w3) { if (ef.t >= P.time && !ef.go) { ef.go = true; eruptLine(w3, en, x0, y0, x1, y1, P.width, P.dmg); } } });
    } });
}
/** The thrown axe: see-through glass with a bright rim that runs through the rainbow, two fading copies behind for the spin. */
function drawAxe(ctx, x, y, R, spin, T, pal = RAINBOW) {
  const hue = pal[Math.floor(T * 9) % pal.length], next = pal[(Math.floor(T * 9) + 2) % pal.length];
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-R * 0.055, R); ctx.lineTo(-R * 0.055, -R * 0.1); ctx.lineTo(R * 0.055, -R * 0.1); ctx.lineTo(R * 0.055, R); ctx.closePath();   // the shaft
    ctx.moveTo(-R * 0.09, -R * 0.82); ctx.lineTo(R * 0.12, -R * 0.82);   // the head: a big crescent
    ctx.quadraticCurveTo(R * 0.42, -R * 0.82, R * 0.72, -R * 1.02); ctx.quadraticCurveTo(R * 1.12, -R * 0.5, R * 0.76, R * 0.08); ctx.quadraticCurveTo(R * 0.42, -R * 0.2, R * 0.12, -R * 0.18); ctx.lineTo(-R * 0.09, -R * 0.18); ctx.closePath();
  };
  ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.82);
  const H = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 1.5); H.addColorStop(0, rgba(hue, 0.32)); H.addColorStop(0.6, rgba(next, 0.14)); H.addColorStop(1, rgba(next, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(0, 0, R * 1.5, 0, TAU); ctx.fill();
  for (const [back, al] of [[0.7, 0.14], [0.35, 0.28]]) { ctx.save(); ctx.rotate(spin - back); shape(); ctx.fillStyle = rgba(hue, al); ctx.fill(); ctx.restore(); }
  ctx.rotate(spin);
  const B = ctx.createLinearGradient(-R * 0.1, -R, R, R * 0.2); B.addColorStop(0, rgba(next, 0.55)); B.addColorStop(0.5, rgba(hue, 0.46)); B.addColorStop(1, rgba(WHITE, 0.62));
  shape(); ctx.fillStyle = B; ctx.fill();
  ctx.lineJoin = 'round'; ctx.strokeStyle = rgba(hue, 0.95); ctx.lineWidth = 4; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; shape(); ctx.strokeStyle = rgba(WHITE, 0.85); ctx.lineWidth = 1.6; ctx.stroke();
  const G = ctx.createRadialGradient(R * 0.45, -R * 0.45, 0, R * 0.45, -R * 0.45, R * 0.6); G.addColorStop(0, rgba(WHITE, 0.4)); G.addColorStop(1, rgba(hue, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(R * 0.45, -R * 0.45, R * 0.6, 0, TAU); ctx.fill();
  ctx.restore();
}
function throwAxe(w, e, P, x1, y1) {
  const x0 = e.x, y0 = e.y, L = Math.hypot(x1 - x0, y1 - y0) || 1, out = L / P.speed, seen = new Map();
  let x = x0, y = y0, trail = [];
  spawnEffect(w, { x, y, life: out + 3.5, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      if (ef.t < out) { const u = ef.t / out, q = 1 - (1 - u) * (1 - u); x = x0 + (x1 - x0) * q; y = y0 + (y1 - y0) * q; }
      else { const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy); if (d < P.R * 0.9) { ef.life = 0; bloom(w2, e.x, e.chestY(), 80, P.pal ? P.pal[0] : GOLD, 6); return; } const v = Math.min(d, P.back * dt); x += (dx / d) * v; y += (dy / d) * v; }
      ef.x = x; ef.y = y; trail.push([x, y]); if (trail.length > 14) trail.shift();
      for (const q of w2.alivePlayers()) {
        if (Math.hypot(q.x - x, (q.y - y) * 1.5) > P.R * 0.85 + (q.r || 0) || (seen.get(q) || 0) > ef.t) continue;
        seen.set(q, ef.t + P.hitGap); dealDamage(w2, q, e.dmg(P.dmg), { source: e, team: 'enemy', kind: 'magic', color: (P.pal || RAINBOW)[2], aoe: true, knockback: 120 });
      }
      if (Math.random() < dt * 22) w2.particles.burst('spark', x, y - 60, 1, { colors: P.pal || RAINBOW, speed: 1.2 });
      ef.sfxT = (ef.sfxT || 0) - dt; if (ef.sfxT <= 0) { ef.sfxT = 0.28; sfx(w2, 'dash', x, { vol: 0.16, pitch: 1.5 }); }
    },
    top(ef, ctx, w2) {
      const T = (w2 && w2.time) || ef.t;
      ctx.save(); ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) { const u = i / trail.length; const pl = P.pal || RAINBOW; ctx.strokeStyle = rgba(pl[i % pl.length], u * 0.45); ctx.lineWidth = 16 * u; ctx.beginPath(); ctx.moveTo(trail[i - 1][0], trail[i - 1][1] - 60); ctx.lineTo(trail[i][0], trail[i][1] - 60); ctx.stroke(); }
      ctx.restore();
      drawAxe(ctx, x, y - 60, P.R, ef.t * 15, T, P.pal);
    },
    lights(ef, L) { L.add(x, y - 60, 170, { color: RAINBOW[2], intensity: 0.5, glow: 0.3 }); } });
}
/** Throws its axe spinning at the hero, and it flies back: dodge it twice. Three axes in phase 2. */
export function bullAxe(w, e, t) {
  const P = e.def.attacks.axe, q = pick(e, t); e.mem.axeCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, RAINBOW[4]);
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 1.2 });
  const a0 = e.angleTo(q), F = field(w, e, 3000), ends = (e.phase === 2 ? [-P.fan, 0, P.fan] : [0]).map((d) => { const a = a0 + d; return [Math.max(F.x1, Math.min(F.x2, e.x + Math.cos(a) * P.dist)), Math.max(F.y1, Math.min(F.y2, e.y + Math.sin(a) * P.dist))]; });
  const tels = ends.map(([x, y]) => e.trackTel(w.fx.telegraphLine(e.x, e.y, x, y, P.R * 1.4, P.cast, { color: RAINBOW[4], alpha: 0.26, light: false })));
  e.startAction({ windup: P.cast, tel: tels[0], pose: 2, light: RAINBOW[4], active: 0.15, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, RAINBOW[Math.floor(k * 6.9)], 'holy'); },
    strike(w2, en) { for (const [x, y] of ends) throwAxe(w2, en, P, x, y); rainbowBurst(w2, en.x, en.chestY(), 110); sfx(w2, 'dash', en.x, { vol: 0.6, pitch: 0.9 }); } });
}
/** Everyone near is thrown back and slowed. */
export function bullRoar(w, e, t) {
  const P = e.def.attacks.roar; e.mem.roarCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, RAINBOW[2]);
  sfx(w, 'boss_roar', e.x, { vol: 0.9, pitch: 0.7 }); landMark(w, e.x, e.y, P.r, P.time);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(e.x, e.y, P.r, P.time, { color: FIRE, alpha: 0.18, light: false, follow: e }), pose: 2, light: GOLD, active: 0.2, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, GOLD, 'fire'); },
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: P.knock, slow: P.slow, color: GOLD }); rainbowBurst(w2, en.x, en.y, P.r); if (w2.shake) w2.shake(10, 0.2); } });
}
// ---- NB_3 the bear: the user's moves (user 2026-11-04: "หมุนๆ โจมตีรอบๆ ตัวเองจะถึกขึ้น 80% ขณะหมุน กระโดดไปฟาดกระบองใส่ศัตรู"): bearSpin and bearLeap; bearSwing and bearHoney are the moves I chose for it.
const LEAF = '#7ed957', LEAF_D = '#2f8a3a', AMBER = '#ffc23f', HONEY = '#f0a020', BEAR_PAL = [LEAF_D, AMBER, '#fff6c8'];
const endSpin = (e) => { e.dmgShield = e.mem.spinShield0 || null; e.mem.spinning = false; e.mem.spinShield0 = null; };
/** The storm around the bear: a ring on the ground, sweeping bands of leaf light and the club's glowing ghost. Solid colour first. */
function spinStorm(w, e, P) {
  spawnEffect(w, { x: e.x, y: e.y, life: P.time + 0.1, topLayer: true,
    update(ef, w2) { if (e._killed || !e.mem.spinning) { ef.life = 0; return; } ef.x = e.x; ef.y = e.y; if (Math.random() < 0.5) w2.particles.burst('spark', e.x + rng.range(-1, 1) * P.r, e.y + rng.range(-0.5, 0.5) * P.r * 0.6 - 20, 1, { colors: [LEAF, AMBER, WHITE], speed: 1.4 }); },
    ground(ef, ctx) {
      const a = ef.t * 11;
      ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, 0.55);
      const G = ctx.createRadialGradient(0, 0, P.r * 0.2, 0, 0, P.r); G.addColorStop(0, rgba(LEAF, 0.1)); G.addColorStop(0.75, rgba(LEAF, 0.26)); G.addColorStop(1, rgba(AMBER, 0.42)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, P.r, 0, TAU); ctx.fill();
      ctx.lineCap = 'round';
      for (const [c, W, m] of [[LEAF_D, 11, 1], [LEAF, 7, 1], [AMBER, 3, 1]]) { ctx.strokeStyle = c; ctx.lineWidth = W; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, P.r * m, a + (i / 3) * TAU, a + (i / 3) * TAU + 1.25); ctx.stroke(); } }
      ctx.restore();
    },
    top(ef, ctx) {
      const a = ef.t * 15, cy = e.y - e.drawH * 0.42, RX = P.r * 0.8, RY = P.r * 0.3;
      ctx.save(); ctx.translate(e.x, cy); ctx.lineCap = 'round';
      for (let k = 0; k < 2; k++) {
        const a0 = a + k * Math.PI;
        for (const [c, W, op, al] of [[LEAF_D, 26, 'source-over', 0.34], [LEAF, 15, 'source-over', 0.5], [AMBER, 6, 'lighter', 0.85]]) { ctx.globalCompositeOperation = op; ctx.strokeStyle = rgba(c, al); ctx.lineWidth = W; ctx.beginPath(); ctx.ellipse(0, 0, RX, RY, 0, a0, a0 + 1.5); ctx.stroke(); }
      }
      // the toughness: an amber shell over the body
      ctx.globalCompositeOperation = 'source-over'; const pulse = 0.8 + 0.2 * Math.sin(ef.t * 10);
      const S = ctx.createRadialGradient(0, 0, e.drawH * 0.25, 0, 0, e.drawH * 0.62); S.addColorStop(0, rgba(AMBER, 0)); S.addColorStop(0.82, rgba(AMBER, 0.14 * pulse)); S.addColorStop(1, rgba(AMBER, 0.45 * pulse)); ctx.fillStyle = S; ctx.beginPath(); ctx.ellipse(0, 0, e.drawH * 0.56, e.drawH * 0.62, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(AMBER, 0.85 * pulse); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, e.drawH * 0.56, e.drawH * 0.62, 0, 0, TAU); ctx.stroke();
      // the club's ghost, flying round at arm's length
      const cx = Math.cos(a) * RX, cyy = Math.sin(a) * RY;
      ctx.save(); ctx.translate(cx, cyy); ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = rgba(HONEY, 0.75); ctx.strokeStyle = rgba(WHITE, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, -18, 15, 36, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = rgba(WHITE, 0.95); for (const [sx, sy] of [[-16, -34], [16, -34], [-16, -8], [16, -8], [0, -56]]) { ctx.beginPath(); ctx.moveTo(sx - 5, sy + 4); ctx.lineTo(sx * 1.5, sy - 8); ctx.lineTo(sx + 5, sy + 4); ctx.closePath(); ctx.fill(); }
      ctx.restore(); ctx.restore();
    },
    lights(ef, L) { L.add(e.x, e.y - 60, P.r * 1.2, { color: LEAF, intensity: 0.4, glow: 0.2 }); } });
}
/** Spins for a few seconds, drifting after the nearest hero, hitting everything around it. It takes `tough` less damage until it stops: stay away and wait, or dash through. */
export function bearSpin(w, e, t) {
  const P = e.def.attacks.spin; e.mem.spinCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, LEAF);
  sfx(w, 'boss_roar', e.x, { vol: 0.55, pitch: 1.1 });
  e.startAction({ windup: P.cast, tel: w.fx.telegraphCircle(e.x, e.y, P.r, P.cast, { color: LEAF, alpha: 0.3, light: false, follow: e }), pose: 2, active: P.time, recover: 0.7, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, LEAF, 'spark'); en.syMul = 1 - 0.14 * k; en.sxMul = 1 + 0.08 * k; },
    strike(w2, en) {
      en.syMul = en.sxMul = 1; if (!en.mem.spinning) en.mem.spinShield0 = en.dmgShield || null; en.dmgShield = (en.mem.spinShield0 || 1) * (1 - P.tough); en.mem.spinning = true; en.mem.spinT = 0; en.mem.spinFlip = 0;
      if (w2.fx.sticker) w2.fx.sticker(en.x, en.y - en.drawH - 90, `ถึกขึ้น ${Math.round(P.tough * 100)}%`, AMBER);
      spinStorm(w2, en, P);
    },
    during(w2, en, dt) {
      const m = en.mem; m.spinT -= dt; m.spinFlip -= dt;
      if (m.spinFlip <= 0) { m.spinFlip = 0.09; en.facing = -(en.facing || 1); }
      if (m.spinT <= 0) { m.spinT = P.tick; hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', color: LEAF, knockback: 150 }); sfx(w2, 'dash', en.x, { vol: 0.22, pitch: 1.25 }); }
      const L = w2.alivePlayers(); let near = null, D = 1e9; for (const q of L) { const d = Math.hypot(q.x - en.x, q.y - en.y); if (d < D) { D = d; near = q; } }
      if (near && D > 10) { const v = P.chase * dt / D; en.x += (near.x - en.x) * v; en.y += (near.y - en.y) * v; en.moving = true; if (w2.clampToArena) w2.clampToArena(en); }
    },
    end(w2, en) { endSpin(en); bloom(w2, en.x, en.chestY(), 110, LEAF, 8); },
    cancel(w2, en) { en.syMul = en.sxMul = 1; if (en.mem.spinning) endSpin(en); } });
}
/** The club lands: a burst of solid gold rays, a ring of leaf light, short glowing cracks. */
function clubImpact(w, x, y, r, cracks) {
  const life = 0.5, rays = 12, seed = Math.random() * 9;
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), k = Math.sin(u * Math.PI);
    ctx.save(); ctx.translate(x, y - 16); ctx.scale(1, 0.62);
    if (!cracks) for (const [c, m] of [[LEAF_D, 1], [AMBER, 0.72], [WHITE, 0.36]]) { ctx.fillStyle = rgba(c, Math.min(1, k * 1.3)); ctx.beginPath(); for (let i = 0; i < rays * 2; i++) { const a = (i / (rays * 2)) * TAU, q = i % 2 ? r * 0.26 * m : r * m * (0.6 + 0.4 * Math.abs(Math.sin(seed + i))) * (0.5 + 0.6 * u); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = rgba(LEAF, k); ctx.lineWidth = 10 * (1 - u) + 2; ctx.beginPath(); ctx.arc(0, 0, r * (0.3 + 0.9 * u), 0, TAU); ctx.stroke();
    ctx.restore();
  } });
  for (let i = 0; i < cracks; i++) crackLine(w, x, y, (i / cracks) * TAU + seed, r * 1.3, 38, 2.2, 0.12);
  w.particles.burst('spark', x, y - 20, 26, { colors: [WHITE, AMBER, LEAF], speed: 2.6 });
  if (cracks) { lightBurst(w, x, y, r * 1.15, BEAR_PAL, { rays: 11 }); shards(w, x, y, 14, BEAR_PAL, { R: 24 }); glowMotes(w, x, y, r * 1.1, 1.2, [AMBER, LEAF, '#fff6c8'], { n: 20, H: 240 }); }   // user 2026-11-08: beams of light burst up
}
function leapOnce(w, e, t, P, left) {
  const q = pick(e, t), F = field(w, e, 3000), tx = Math.max(F.x1, Math.min(F.x2, q.x)), ty = Math.max(F.y1, Math.min(F.y2, q.y)), x0 = e.x, y0 = e.y, wu = P.crouch + P.air, cu = P.crouch / wu;
  e.faceTo(q); sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 1.2 });
  landMark(w, tx, ty, P.r, wu);
  e.startAction({ windup: wu, tel: w.fx.telegraphCircle(tx, ty, P.r, wu, { color: LEAF, alpha: 0.2, light: false }), pose: 2, active: 0.2, recover: left > 1 ? 0.15 : 0.7,
    windupTick(w2, en, dt, k) {
      if (k < cu) { en.syMul = 1 - 0.26 * (k / cu); en.sxMul = 1 + 0.1 * (k / cu); return; }
      const p = (k - cu) / (1 - cu); en.syMul = 1.05; en.sxMul = 0.97; en.x = x0 + (tx - x0) * p; en.y = y0 + (ty - y0) * p; en.z = Math.sin(p * Math.PI) * P.high; en.untargetable = en.z > 120;
    },
    strike(w2, en) {
      en.x = tx; en.y = ty; en.z = 0; en.syMul = 0.82; en.sxMul = 1.14; en.untargetable = false; if (w2.clampToArena) w2.clampToArena(en);
      hitCircle(w2, en, tx, ty, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 260, heavy: true, stun: P.stun, color: AMBER });
      clubImpact(w2, tx, ty, P.r, P.cracks);
      if (w2.shake) w2.shake(16, 0.35); if (w2.hitstop) w2.hitstop(0.06); sfx(w2, 'explosion', tx, { vol: 0.75, pitch: 0.8 });
    },
    end(w2, en) { en.syMul = en.sxMul = 1; if (left > 1 && !en._killed && w2.alivePlayers().length) leapOnce(w2, en, t, P, left - 1); },
    cancel(w2, en) { en.z = 0; en.untargetable = false; en.syMul = en.sxMul = 1; } });
}
export function bearLeap(w, e, t) {
  const P = e.def.attacks.leap; e.mem.leapCd = P.cd;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, AMBER);
  leapOnce(w, e, t, P, e.phase === 2 ? 2 : 1);
}
export function bearSwing(w, e, t) {
  const P = e.def.attacks.swing, q = pick(e, t); e.mem.swingCd = P.cd; e.faceTo(q);
  const a = e.angleTo(q), x = e.x + Math.cos(a) * P.reach, y = e.y + Math.sin(a) * P.reach * 0.62;
  landMark(w, x, y, P.r, P.time);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(x, y, P.r, P.time, { color: LEAF, alpha: 0.2, light: false }), pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { hitCircle(w2, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 240, heavy: true, color: AMBER }); clubImpact(w2, x, y, P.r * 0.8, 0); if (w2.shake) w2.shake(7, 0.14); sfx(w2, 'explosion', x, { vol: 0.3, pitch: 1.2 }); } });
}
/** A puddle of honey: slows and stings whoever stands in it. */
function honeyPool(w, e, x, y, P) {
  spawnEffect(w, { x, y, life: P.life,
    update(ef, w2) { if (ef.t >= (ef.hitAt || 0) && !e._killed) { ef.hitAt = ef.t + P.tick; hitCircle(w2, e, x, y, P.r, e.dmg(P.dmg), { team: 'enemy', color: HONEY, slow: P.slow, knockback: 0 }); } },
    ground(ef, ctx) {
      const fade = Math.min(1, (P.life - ef.t) / 0.6), u = Math.min(1, ef.t / 0.2);
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(x, y); ctx.scale(1, 0.56);
      const G = ctx.createRadialGradient(-P.r * 0.2, -P.r * 0.2, 4, 0, 0, P.r * u); G.addColorStop(0, rgba('#ffe68a', 0.9)); G.addColorStop(0.6, rgba(HONEY, 0.72)); G.addColorStop(1, rgba('#b86a10', 0.55)); ctx.fillStyle = G;
      ctx.beginPath(); for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU, q = P.r * u * (0.88 + 0.12 * Math.sin(i * 2.7 + x)); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(WHITE, 0.55); ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    } });
}
/** Honey jars lobbed at the heroes: dashing out of the puddle beats the slow. */
export function bearHoney(w, e, t) {
  const P = e.def.attacks.honey; e.mem.honeyCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, AMBER);
  e.startAction({ windup: P.cast, pose: 2, light: AMBER, active: 0.15, recover: 0.45, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, AMBER, 'spark'); },
    strike(w2, en) {
      const q = pick(en, t), F = field(w2, en, P.reach + 400), n = more(en, P.n), x0 = en.x, y0 = en.y - en.drawH * 0.7;
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, TAU), d = i ? P.spread : 0, x = Math.max(F.x1, Math.min(F.x2, q.x + Math.cos(a) * d)), y = Math.max(F.y1, Math.min(F.y2, q.y + Math.sin(a) * d * 0.6)), fly = P.fly + i * 0.12;
        landMark(w2, x, y, P.r, fly);
        spawnEffect(w2, { x, y, life: fly, topLayer: true, top(ef, ctx) {
          const u = Math.min(1, ef.t / fly), X = x0 + (x - x0) * u, Y = y0 + (y - y0) * u - Math.sin(u * Math.PI) * 240;
          ctx.save(); ctx.translate(X, Y); ctx.rotate(ef.t * 9); ctx.strokeStyle = '#6a3c10'; ctx.lineWidth = 3;
          ctx.fillStyle = HONEY; ctx.beginPath(); ctx.ellipse(0, 3, 17, 19, 0, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = LEAF; ctx.fillRect(-11, -20, 22, 9); ctx.strokeRect(-11, -20, 22, 9);
          ctx.fillStyle = rgba(WHITE, 0.7); ctx.beginPath(); ctx.ellipse(-5, -2, 4, 7, 0.3, 0, TAU); ctx.fill();
          ctx.restore();
        } });
        spawnEffect(w2, { x, y, life: fly + 0.05, update(ef, w3) { if (ef.t >= fly && !ef.done) { ef.done = true; if (en._killed) return; honeyPool(w3, en, x, y, P); w3.particles.burst('spark', x, y - 12, 10, { colors: ['#ffe68a', HONEY, WHITE], speed: 1.8 }); sfx(w3, 'portal', x, { vol: 0.2, pitch: 1.4 }); } } });
      }
    } });
}
// ---- NB_5 the silver wolf: the user's moves (user 2026-11-04: "สกิลฟัน หลายทิศทาง สีน้ำเงินเรืองแสง สกิลสวยๆ มีออร่า / กระหน่ำแทงรัวๆ ด้วยรำแสงสีน้ำเงิน สวยๆ"): wolfSlash and wolfThrust; wolfLunge and wolfSweep are the moves I chose for it.
const BLUE = '#3f9dff', BLUE_D = '#1743a8', ICE = '#a8e4ff', WOLF_PAL = [BLUE_D, BLUE, ICE];
/** Blue fire around the wolf while it uses a big move: a pool of light under it, tongues rising past it. */
function wolfAura(w, e, time) {
  const tongues = []; for (let i = 0; i < 12; i++) tongues.push([(i % 2 ? 1 : -1) * rng.range(0.5, 1.15), rng.range(0.45, 1.1), Math.random() * 9]);
  spawnEffect(w, { x: e.x, y: e.y, life: time, topLayer: true,
    update(ef, w2) { if (e._killed) { ef.life = 0; return; } ef.x = e.x; ef.y = e.y; if (Math.random() < 0.45) w2.particles.burst('spark', e.x + rng.range(-1, 1) * e.r * 1.4, e.y - rng.range(0, 1) * e.drawH, 1, { colors: [WHITE, ICE, BLUE], speed: 1 }); },
    ground(ef, ctx) {
      const k = Math.min(1, ef.t / 0.2, (time - ef.t) / 0.25), R = e.r * 2.7 * (0.92 + 0.08 * Math.sin(ef.t * 9));
      ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, 0.5);
      const G = ctx.createRadialGradient(0, 0, 4, 0, 0, R); G.addColorStop(0, rgba(ICE, 0.85 * k)); G.addColorStop(0.55, rgba(BLUE, 0.72 * k)); G.addColorStop(1, rgba(BLUE_D, 0.08 * k)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(ICE, 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * 0.82, ef.t * 3, ef.t * 3 + 4.4); ctx.stroke();
      ctx.restore();
    },
    top(ef, ctx) {
      const k = Math.min(1, ef.t / 0.2, (time - ef.t) / 0.25), H = e.drawH;
      ctx.save(); ctx.translate(e.x, e.y);
      for (const [px, h0, seed] of tongues) {
        const x = px * e.r * 1.25, t2 = (ef.t * 1.6 + seed) % 1, h = H * h0 * (0.55 + 0.75 * t2), al = Math.sin(t2 * Math.PI) * k, sway = Math.sin(ef.t * 6 + seed) * 16, W = 15 + 10 * h0;
        for (const [c, m, a2] of [[BLUE_D, 1, 0.34], [BLUE, 0.68, 0.55], [ICE, 0.3, 0.8]]) { ctx.fillStyle = rgba(c, a2 * al); ctx.beginPath(); ctx.moveTo(x - W * m, 0); ctx.quadraticCurveTo(x - W * m * 0.8 + sway * 0.4, -h * 0.5, x + sway, -h * (0.55 + 0.45 * m)); ctx.quadraticCurveTo(x + W * m * 0.8 + sway * 0.4, -h * 0.5, x + W * m, 0); ctx.quadraticCurveTo(x, W * m * 0.25, x - W * m, 0); ctx.fill(); }
      }
      ctx.restore();
    },
    lights(ef, L) { L.add(e.x, e.y - 80, 260, { color: BLUE, intensity: 0.5, glow: 0.25 }); } });
}
/** A blade of light along a line, thin at both ends. `thick` = half width at the middle. */
function bladeShape(ctx, L, thick, m) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.45, -thick * m, L, 0); ctx.quadraticCurveTo(L * 0.45, thick * m * 0.55, 0, 0); ctx.fill(); }
function slashFlash(w, x0, y0, a, L, W) {
  const life = 0.32;
  spawnEffect(w, { x: x0, y: y0, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), g = Math.min(1, u * 4), al = 1 - u * u, th = W * 1.15 * (1 - u * 0.5);
    ctx.save(); ctx.translate(x0, y0 - 40); ctx.rotate(a); ctx.scale(g, 1);
    ctx.fillStyle = rgba(BLUE_D, 0.8 * al); bladeShape(ctx, L, th, 1);
    ctx.fillStyle = rgba(BLUE, 0.95 * al); bladeShape(ctx, L, th, 0.72);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(ICE, al); bladeShape(ctx, L, th, 0.4); ctx.fillStyle = rgba(WHITE, al); bladeShape(ctx, L, th, 0.16);
    ctx.restore();
  } });
}
/** The lane a slash will cut: a thin blue line that fills up. */
function slashLane(w, x0, y0, a, L, W, time) {
  spawnEffect(w, { x: x0, y: y0, life: time, ground(ef, ctx) {
    const u = Math.min(1, ef.t / time);
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
    ctx.fillStyle = rgba(BLUE, 0.14 + 0.2 * u); ctx.fillRect(0, -W * 0.5, L, W);
    ctx.fillStyle = rgba(BLUE, 0.5); ctx.fillRect(0, -W * 0.5, L * u, W);
    ctx.strokeStyle = rgba(ICE, 0.9); ctx.lineWidth = 2.5; ctx.strokeRect(0, -W * 0.5, L, W);
    ctx.restore();
  } });
}
/** Round after round of slashes in all directions, each round turned, so the safe lanes move: walk with them or dash. */
export function wolfSlash(w, e, t) {
  const P = e.def.attacks.slash, rounds = more(e, P.rounds), total = P.cast + rounds * P.gap + P.time + 0.3; e.mem.slashCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ICE);
  sfx(w, 'boss_roar', e.x, { vol: 0.55, pitch: 1.5 });
  wolfAura(w, e, total + 0.4);
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + P.time, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, ICE, 'spark'); },
    strike(w2, en) { en.mem.slashN = 0; en.mem.slashT = 0; en.mem.slashA = rng.range(0, TAU); },
    during(w2, en, dt) {
      const m = en.mem; m.slashT -= dt;
      if (m.slashT > 0 || m.slashN >= rounds) return;
      m.slashT = P.gap; const a0 = m.slashA + m.slashN * P.turn, X = en.x, Y = en.y; m.slashN++;
      for (let i = 0; i < P.dirs; i++) {
        const a = a0 + (i / P.dirs) * TAU, x1 = X + Math.cos(a) * P.len, y1 = Y + Math.sin(a) * P.len;
        glowLane(w2, X, Y, a, P.len, P.width, P.time, WOLF_PAL);
        spawnEffect(w2, { x: X, y: Y, life: P.time + 0.05, update(ef, w3) { if (ef.t >= P.time && !ef.go) { ef.go = true; if (en._killed) return; hitLine(w3, en, X, Y, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', color: BLUE, knockback: 60 }); slashFlash(w3, X, Y, a, P.len, P.width); glowCrack(w3, X, Y, a, P.len * 0.92, 40, 1.25, 0.14, WOLF_PAL, 1); shards(w3, x1, y1, 3, WOLF_PAL, { R: 22, speed: 300 }); if (i === 0) { lightBurst(w3, X, Y, 150, WOLF_PAL, { rays: 7 }); shards(w3, X, Y, 10, WOLF_PAL, { R: 24 }); sfx(w3, 'dash', X, { vol: 0.5, pitch: 1.7 }); if (w3.shake) w3.shake(4, 0.08); } } } });
      }
    } });
}
/** A spear of blue light, fast and thin. */
function thrustBeam(w, x0, y0, a, L, W, C = [BLUE_D, BLUE, ICE]) {
  const life = 0.2;
  spawnEffect(w, { x: x0, y: y0, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), g = Math.min(1, u * 5), al = 1 - u * u;
    ctx.save(); ctx.translate(x0, y0 - 70); ctx.rotate(a);
    const spear = (th, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -th * 0.35); ctx.lineTo(L * g * 0.86, -th); ctx.lineTo(L * g, 0); ctx.lineTo(L * g * 0.86, th); ctx.lineTo(0, th * 0.35); ctx.closePath(); ctx.fill(); };
    spear(W * 0.55, rgba(C[0], 0.8 * al)); spear(W * 0.38, rgba(C[1], 0.95 * al));
    ctx.globalCompositeOperation = 'lighter'; spear(W * 0.2, rgba(C[2], al)); spear(W * 0.08, rgba(WHITE, al));
    ctx.restore();
  } });
}
/** Plants its feet and stabs again and again into a cone: the cone is shown first, stand outside it or dash across. */
export function wolfThrust(w, e, t) {
  const P = e.def.attacks.thrust, n = more(e, P.n), q = pick(e, t), a0 = e.angleTo(q), X = e.x, Y = e.y, total = P.cast + n * P.gap; e.mem.thrustCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ICE);
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 1.7 });
  wolfAura(w, e, total + 0.4);
  spawnEffect(w, { x: X, y: Y, life: total, ground(ef, ctx) {
    const u = Math.min(1, ef.t / P.cast), fade = Math.min(1, (total - ef.t) / 0.2);
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(X, Y); ctx.rotate(a0);
    const G = ctx.createRadialGradient(0, 0, 0, 0, 0, P.len); G.addColorStop(0, rgba(BLUE, 0.6)); G.addColorStop(1, rgba(BLUE, 0.16)); ctx.fillStyle = G;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, P.len * (0.3 + 0.7 * u), -P.cone, P.cone); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(ICE, 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, P.len, -P.cone, P.cone); ctx.closePath(); ctx.stroke();
    ctx.restore();
  } });
  e.startAction({ windup: P.cast, pose: 2, active: n * P.gap + 0.05, recover: 0.55, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, ICE, 'spark'); },
    strike(w2, en) { en.mem.thrustN = 0; en.mem.thrustT = 0; },
    during(w2, en, dt) {
      const m = en.mem; m.thrustT -= dt;
      if (m.thrustT > 0 || m.thrustN >= n) return;
      m.thrustT = P.gap; m.thrustN++;
      const a = a0 + rng.range(-P.cone, P.cone), x1 = X + Math.cos(a) * P.len, y1 = Y + Math.sin(a) * P.len;
      hitLine(w2, en, X, Y, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', color: BLUE, knockback: 30 });
      flowBeam(w2, X, Y, a, P.len, P.width * 1.15, WOLF_PAL, { life: 0.24 }); if (m.thrustN % 2) { glowCrack(w2, X, Y, a, P.len * 0.85, 36, 1.1, 0.1, WOLF_PAL, 1); shards(w2, x1, y1, 4, WOLF_PAL, { R: 20, speed: 320 }); sfx(w2, 'dash', X, { vol: 0.3, pitch: 2 }); } if (m.thrustN === n) { crackStar(w2, X, Y, 270, 8, WOLF_PAL); lightBurst(w2, X, Y, 170, WOLF_PAL, { rays: 9 }); if (w2.shake) w2.shake(10, 0.18); }
    } });
}
export function wolfLunge(w, e, t) {
  const P = e.def.attacks.lunge, q = pick(e, t); e.mem.lungeCd = P.cd;
  dashAttack(w, e, q, { toTarget: true, overshoot: P.over, dist: P.dist, speed: P.speed, time: P.time, width: e.r * 2 + 20, dmg: P.dmg, kb: 180, color: BLUE, recover: 0.4, pitch: 1.5,
    end(w2) { bloom(w2, e.x, e.y - 40, 90, BLUE, 8); sfx(w2, 'portal', e.x, { vol: 0.2, pitch: 1.7 }); } });
}
export function wolfSweep(w, e, t) {
  const P = e.def.attacks.sweep; e.mem.sweepCd = P.cd; e.faceTo(pick(e, t));
  landMark(w, e.x, e.y, P.r, P.time);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(e.x, e.y, P.r, P.time, { color: BLUE, alpha: 0.2, light: false, follow: e }), pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', knockback: 240, color: BLUE }); for (let i = 0; i < 4; i++) slashFlash(w2, en.x, en.y, (i / 4) * TAU + 0.4, P.r, 44); sfx(w2, 'dash', en.x, { vol: 0.5, pitch: 1.3 }); } });
}
// ---- NB_10 the crocodile: the user's moves (user 2026-11-04: "สกิลพายุน้ำ หมุนซัดไปทั่ว ... คุกน้ำจับ ... แทงรัวๆด้วยหอก แสงสีเขียวและฟ้าสลับกัน"): crocStorm, the koi's water prison (KITS.nb_10) and crocSpear; crocBite and crocGeyser are the moves I chose for it.
const AQUA = '#39d6e0', AQUA_D = '#0f6f9e', FOAM = '#c8fbff', GREEN = '#5fe07a', GREEN_D = '#14824a', WATER_PAL = [AQUA_D, AQUA, FOAM];
/** A spinning column of water: rings that widen as they rise, solid first, a thin bright line on top, foam at the foot. */
function drawTwister(ctx, x, y, R, H, T, seed) {
  const n = 9, sway = Math.sin(T * 2.2 + seed) * 16;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = rgba(AQUA, 0.3); ctx.beginPath(); ctx.ellipse(0, 0, R * 1.05, R * 0.46, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(FOAM, 0.7); for (let i = 0; i < 7; i++) { const a = T * 5 + i * 0.9 + seed; ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.34, 5 + (i % 3) * 3, 0, TAU); ctx.fill(); }
  // the body: back half first, front half after
  ctx.lineCap = 'round';
  for (const [from, to, al] of [[Math.PI, TAU, 0.6], [0, Math.PI, 1]]) for (let i = 0; i < n; i++) {
    const u = i / (n - 1), r = R * (0.28 + 0.8 * u * u + 0.14 * Math.sin(T * 6 + i)), yy = -H * u, xx = sway * u + Math.sin(T * 7 + i * 0.8 + seed) * 6, s0 = T * 9 + i * 0.7;
    for (const [c, W, A] of [[AQUA_D, 13, 0.55], [AQUA, 8, 0.75], [FOAM, 2.4, 0.95]]) { ctx.strokeStyle = rgba(c, A * al * (0.75 + 0.25 * Math.sin(s0))); ctx.lineWidth = W; ctx.beginPath(); ctx.ellipse(xx, yy, r, r * 0.3, 0, from + s0 * 0.12, to + s0 * 0.12); ctx.stroke(); }
  }
  ctx.globalCompositeOperation = 'lighter';
  const G = ctx.createRadialGradient(sway * 0.5, -H * 0.5, 0, sway * 0.5, -H * 0.5, H * 0.62); G.addColorStop(0, rgba(FOAM, 0.28)); G.addColorStop(1, rgba(AQUA, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(sway * 0.5, -H * 0.5, H * 0.62, 0, TAU); ctx.fill();
  ctx.restore();
}
function spawnTwister(w, e, P, F, a) {
  const s = { x: e.x, y: e.y, vx: Math.cos(a) * P.speed, vy: Math.sin(a) * P.speed * 0.62, seed: Math.random() * 9, turn: rng.range(0.7, 1.3) * (rng.chance(0.5) ? 1 : -1), next: new Map() };
  spawnEffect(w, { x: s.x, y: s.y, life: P.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      // it sweeps in curves and turns back at the edges of the field
      const c = Math.cos(s.turn * dt), n = Math.sin(s.turn * dt), vx = s.vx * c - s.vy / 0.62 * n, vy = (s.vx * n + s.vy / 0.62 * c) * 0.62; s.vx = vx; s.vy = vy;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x < F.x1) { s.x = F.x1; s.vx = Math.abs(s.vx); } else if (s.x > F.x2) { s.x = F.x2; s.vx = -Math.abs(s.vx); }
      if (s.y < F.y1) { s.y = F.y1; s.vy = Math.abs(s.vy); } else if (s.y > F.y2) { s.y = F.y2; s.vy = -Math.abs(s.vy); }
      ef.x = s.x; ef.y = s.y;
      if (Math.random() < 0.5) w2.particles.burst('spark', s.x + rng.range(-1, 1) * P.r, s.y - rng.range(0, 200), 1, { colors: [WHITE, FOAM, AQUA], speed: 1.3 });
      for (const q of w2.alivePlayers()) {
        const dx = s.x - q.x, dy = s.y - q.y, d = Math.hypot(dx, dy * 1.6);
        if (d < P.r * 2 && !q.dashing && d > 8) { q.x += (dx / d) * P.pull * dt; q.y += (dy / d) * P.pull * dt; }
        if (d > P.r + (q.r || 0) || (s.next.get(q) || 0) > ef.t) continue;
        s.next.set(q, ef.t + P.hitGap); dealDamage(w2, q, e.dmg(P.dmg), { source: e, team: 'enemy', kind: 'ice', color: AQUA, aoe: true, slow: { amt: 0.25, dur: 1 } });
      }
    },
    top(ef, ctx, w2) { const k = Math.min(1, ef.t / 0.3, (P.life - ef.t) / 0.4); drawTwister(ctx, s.x, s.y, P.r * Math.max(0.1, k), 280 * Math.max(0.1, k), (w2 && w2.time) || ef.t, s.seed); },
    lights(ef, L) { L.add(s.x, s.y - 100, 190, { color: AQUA, intensity: 0.45, glow: 0.25 }); } });
}
export function crocStorm(w, e, t) {
  const P = e.def.attacks.storm; e.mem.stormCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, AQUA);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.0 }); sfx(w, 'ice', e.x, { vol: 0.6, pitch: 0.5 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.2, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, AQUA, 'frost'); },
    strike(w2, en) {
      const F = field(w2, en, P.reach), n = more(en, P.n), a0 = en.angleTo(pick(en, t));
      for (let i = 0; i < n; i++) spawnTwister(w2, en, P, F, a0 + (i - (n - 1) / 2) * 0.7);
      w2.fx.ring(en.x, en.y, 30, 230, AQUA, 0.4, 10); sfx(w2, 'portal', en.x, { vol: 0.4, pitch: 0.8 });
    } });
}
/** Stabs the trident again and again into a shown cone, green and blue in turn. */
export function crocSpear(w, e, t) {
  const P = e.def.attacks.spear, n = more(e, P.n), q = pick(e, t), a0 = e.angleTo(q), X = e.x, Y = e.y, total = P.cast + n * P.gap; e.mem.spearCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, GREEN);
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 1.4 });
  spawnEffect(w, { x: X, y: Y, life: total, ground(ef, ctx) {
    const u = Math.min(1, ef.t / P.cast), fade = Math.min(1, (total - ef.t) / 0.2);
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(X, Y); ctx.rotate(a0);
    const G = ctx.createLinearGradient(0, -P.len * P.cone, 0, P.len * P.cone); G.addColorStop(0, rgba(GREEN, 0.42)); G.addColorStop(1, rgba(AQUA, 0.42)); ctx.fillStyle = G;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, P.len * (0.3 + 0.7 * u), -P.cone, P.cone); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(FOAM, 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, P.len, -P.cone, P.cone); ctx.closePath(); ctx.stroke();
    ctx.restore();
  } });
  e.startAction({ windup: P.cast, pose: 2, active: n * P.gap + 0.05, recover: 0.55, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, GREEN, 'spark'); },
    strike(w2, en) { en.mem.spearN = 0; en.mem.spearT = 0; },
    during(w2, en, dt) {
      const m = en.mem; m.spearT -= dt;
      if (m.spearT > 0 || m.spearN >= n) return;
      m.spearT = P.gap; m.spearN++;
      const a = a0 + rng.range(-P.cone, P.cone), green = m.spearN % 2 === 0, x1 = X + Math.cos(a) * P.len, y1 = Y + Math.sin(a) * P.len;
      hitLine(w2, en, X, Y, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', color: green ? GREEN : AQUA, knockback: 30 });
      const wp = green ? [GREEN_D, GREEN, '#c8ffd0'] : WATER_PAL; flowBeam(w2, X, Y, a, P.len, P.width * 1.3, wp, { wave: 0.22, life: 0.3 }); if (m.spearN % 3 === 0) waterCrown(w2, x1, y1, 84, wp, { n: 8, life: 0.5 }); if (m.spearN === n) { waterCrown(w2, X, Y, 200, WATER_PAL); if (w2.shake) w2.shake(9, 0.16); } if (m.spearN % 2) sfx(w2, 'dash', X, { vol: 0.3, pitch: 1.9 });
    } });
}
export function crocBite(w, e, t) {
  const P = e.def.attacks.bite, q = pick(e, t); e.mem.biteCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, AQUA);
  const a = e.angleTo(q), x = e.x + Math.cos(a) * P.reach, y = e.y + Math.sin(a) * P.reach * 0.62;
  landMark(w, x, y, P.r, P.time);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(x, y, P.r, P.time, { color: AQUA, alpha: 0.2, light: false }), pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { hitCircle(w2, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 200, heavy: true, color: AQUA }); waterSpout(w2, x, y, P.r * 0.8); waterCrown(w2, x, y, P.r * 1.25, WATER_PAL, { n: 20 }); lightBurst(w2, x, y, P.r * 0.8, WATER_PAL, { rays: 7 }); glowMotes(w2, x, y, P.r, 1.1, [AQUA, FOAM], { n: 14 }); if (w2.shake) w2.shake(13, 0.2); sfx(w2, 'ice', x, { vol: 0.5, pitch: 0.9 }); } });
}
/** Water running round a hero shut in the prison, and bubbles going up (over the koi's sphere). */
function prisonSwirl(w, q, hold) {
  const h = (q.height || 90) * (q.scaleK || 1), X = q.x, Y = q.y, R = h * 0.82, cy = Y - h * 0.5;
  spawnEffect(w, { x: X, y: Y, life: hold, topLayer: true, top(ef, ctx) {
    const k = Math.min(1, ef.t * 5, (hold - ef.t) * 4); ctx.save(); ctx.translate(X, cy); ctx.lineCap = 'round';
    ctx.fillStyle = rgba(AQUA, 0.26 * k); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    for (let i = 0; i < 4; i++) { const a = ef.t * 3.4 + (i / 4) * TAU, sq = 0.4 + 0.5 * Math.abs(Math.sin(i * 1.7)); ctx.save(); ctx.scale(1, sq); ctx.strokeStyle = rgba(AQUA_D, 0.7 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, R * 1.02, a, a + 1.5); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(FOAM, k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * 1.02, a, a + 1.5); ctx.stroke(); ctx.restore(); }
    ctx.restore();
  } });
}
/** The nb_10 water prison: the koi's rule (game/enemy_fish.js), more water and more light (user 2026-11-08). */
export function crocPrison(w, e, t) {
  const P = e.def.attacks.prison, n = P.n + (e.phase === 2 ? 2 : 0); e.mem.prisonCd = P.cd; e.faceTo(t); sfx(w, 'ice', e.x, { vol: 0.7, pitch: 0.4 });
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, FOAM);
  dress(w, e, P.cast + 0.5, WATER_PAL);
  e.startAction({ windup: P.cast, pose: 2, light: AQUA, active: 0.2, recover: 0.7, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, AQUA, 'frost'); },
    strike(w2, en) { waterPrison(w2, en, { n, r: P.r, time: P.time, hold: P.hold, pct: P.pct, onMark(w3, x, y) { glowMotes(w3, x, y, P.r, P.time, [AQUA, FOAM], { n: 14, H: 150 }); }, onClose(w3, x, y) { waterCrown(w3, x, y, P.r * 1.35, WATER_PAL, { n: 18 }); }, onCaught: prisonSwirl }); waterCrown(w2, en.x, en.y, 250, WATER_PAL, { n: 20 }); if (w2.shake) w2.shake(8, 0.16); sfx(w2, 'portal', en.x, { vol: 0.6, pitch: 0.7 }); } });
}
/** A column of water that bursts up and falls: smooth shapes, a bright core. */
function waterSpout(w, x, y, r) {
  const life = 0.6, seed = Math.random() * 9;
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), k = Math.sin(u * Math.PI), H = r * 3 * Math.pow(k, 0.6);
    ctx.save(); ctx.translate(x, y);
    const col = (m, c) => { const W = r * 0.62 * m * (0.6 + 0.4 * k); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-W, 0); ctx.bezierCurveTo(-W * 0.5, -H * 0.4, -W * 0.7, -H * 0.8, Math.sin(seed) * 10, -H * m); ctx.bezierCurveTo(W * 0.7, -H * 0.8, W * 0.5, -H * 0.4, W, 0); ctx.quadraticCurveTo(0, W * 0.4, -W, 0); ctx.fill(); };
    ctx.fillStyle = rgba(FOAM, 0.7 * k); ctx.beginPath(); ctx.ellipse(0, 0, r * (0.7 + 0.4 * u), r * (0.32 + 0.16 * u), 0, 0, TAU); ctx.fill();
    col(1, rgba(AQUA_D, 0.75 * k)); col(0.74, rgba(AQUA, 0.88 * k)); col(0.46, rgba(FOAM, 0.95 * k));
    ctx.globalCompositeOperation = 'lighter'; col(0.2, rgba(WHITE, 0.8 * k));
    ctx.restore();
  } });
  w.particles.burst('spark', x, y - 30, 14, { colors: [WHITE, FOAM, AQUA], speed: 2.3 });
}
export function crocGeyser(w, e, t) {
  const P = e.def.attacks.geyser; e.mem.geyserCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, AQUA);
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.45, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, AQUA, 'frost'); },
    strike(w2, en) {
      const F = field(w2, en, 3000), q = pick(en, t), n = more(en, P.n);
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, TAU), d = i ? P.spread * rng.range(0.4, 1) : 0, x = Math.max(F.x1, Math.min(F.x2, q.x + Math.cos(a) * d)), y = Math.max(F.y1, Math.min(F.y2, q.y + Math.sin(a) * d * 0.6)), T = P.time + i * P.gap;
        fireMarkWater(w2, x, y, P.r, T);
        spawnEffect(w2, { x, y, life: T + 0.05, update(ef, w3) { if (ef.t >= T && !ef.go) { ef.go = true; if (en._killed) return; hitCircle(w3, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'ice', color: AQUA, knockback: 120, slow: { amt: 0.25, dur: 1 } }); waterSpout(w3, x, y, P.r); sfx(w3, 'ice', x, { vol: 0.35, pitch: 1.1 }); } } });
      }
    } });
}
function fireMarkWater(w, x, y, r, time) {
  spawnEffect(w, { x, y, life: time, ground(ef, ctx) {
    const u = Math.min(1, ef.t / time);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.55);
    ctx.fillStyle = rgba(AQUA, 0.16 + 0.2 * u); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(AQUA_D, 0.95); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = FOAM; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgba(AQUA, 0.55); ctx.beginPath(); ctx.arc(0, 0, r * u, 0, TAU); ctx.fill();
    ctx.restore();
  } });
}
// ---- NB_12 the turtle: the user's moves (user 2026-11-04: "สกิลบัฟเกราะเต่า จะสะท้อนดาเมจกายภาพ 10% / พุ่ง หมุนตัวชน / กระโดดเอากระดองกระแทกพื้น ปล่อยฟองเรืองแสงหลากสี โจมตีศัตรู ติดเปียก"): turtleShell, turtleSpin, turtleSlam; turtleMace and turtleSpit are the moves I chose for it.
const SHELL = '#7ed957', SHELL_D = '#1f7a45', SHELL_G = '#ffe07a';
const BUBBLE = ['#ff8ac4', '#ffc25a', '#fff07a', '#7df0a0', '#6fdcff', '#9aa8ff', '#d39aff'];
/** The shell armour: a smooth dome of green light with a gold rim that shines round it, for as long as the reflect lasts. */
export function turtleShell(w, e, t) {
  const P = e.def.attacks.shell; e.mem.shellCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, SHELL);
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 0.8 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, SHELL, 'spark'); },
    strike(w2, en) {
      en._nbReflect = P.reflect; en._nbReflectUntil = w2.time + P.time;
      if (w2.fx.sticker) w2.fx.sticker(en.x, en.y - en.drawH - 90, `สะท้อนกายภาพ ${Math.round(P.reflect * 100)}%`, SHELL_G);
      bloom(w2, en.x, en.chestY(), 150, SHELL, 10); sfx(w2, 'portal', en.x, { vol: 0.4, pitch: 0.7 });
      spawnEffect(w2, { x: en.x, y: en.y, life: P.time, topLayer: true,
        update(ef) { if (en._killed) { ef.life = 0; return; } ef.x = en.x; ef.y = en.y; },
        top(ef, ctx) {
          const k = Math.min(1, ef.t / 0.2, (P.time - ef.t) / 0.4), RX = en.drawH * 0.6, RY = en.drawH * 0.62, cy = en.y - en.z - en.drawH * 0.46, pulse = 0.85 + 0.15 * Math.sin(ef.t * 6);
          ctx.save(); ctx.translate(en.x, cy); ctx.globalAlpha = k;
          const G = ctx.createRadialGradient(-RX * 0.25, -RY * 0.3, RX * 0.1, 0, 0, RX * 1.05); G.addColorStop(0, rgba(SHELL, 0.03)); G.addColorStop(0.72, rgba(SHELL, 0.14 * pulse)); G.addColorStop(1, rgba(SHELL_D, 0.5 * pulse)); ctx.fillStyle = G; ctx.beginPath(); ctx.ellipse(0, 0, RX, RY, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = rgba(SHELL_D, 0.85); ctx.lineWidth = 6; ctx.stroke();
          ctx.strokeStyle = rgba(SHELL_G, 0.95); ctx.lineWidth = 2.5; ctx.stroke();
          ctx.globalCompositeOperation = 'lighter'; const a = ef.t * 2.6;
          ctx.strokeStyle = rgba(WHITE, 0.85); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(0, 0, RX, RY, 0, a, a + 0.9); ctx.stroke();
          ctx.fillStyle = rgba(WHITE, 0.3); ctx.beginPath(); ctx.ellipse(-RX * 0.42, -RY * 0.5, RX * 0.2, RY * 0.11, -0.6, 0, TAU); ctx.fill();
          ctx.restore();
        },
        lights(ef, L) { L.add(en.x, en.y - 100, 220, { color: SHELL, intensity: 0.4, glow: 0.2 }); } });
    } });
}
/** Pulls in and spins, a green disc of light, and charges several times. */
export function turtleSpin(w, e, t) {
  const P = e.def.attacks.spin; e.mem.tSpinCd = P.cd;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, SHELL);
  let left = more(e, P.n);
  const total = (P.time + P.dist / P.speed + 0.3) * left;
  spawnEffect(w, { x: e.x, y: e.y, life: total, topLayer: true,
    update(ef) { if (e._killed || (left <= 0 && e.state !== 'strike')) { ef.life = 0; return; } ef.x = e.x; ef.y = e.y; },
    top(ef, ctx) {
      const a = ef.t * 19, RX = e.drawH * 0.55, RY = RX * 0.42, cy = e.y - e.z - e.drawH * 0.34;
      ctx.save(); ctx.translate(e.x, cy); ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const a0 = a + (i / 3) * TAU; for (const [c, W, op, al] of [[SHELL_D, 20, 'source-over', 0.5], [SHELL, 12, 'source-over', 0.72], [SHELL_G, 4, 'lighter', 0.95]]) { ctx.globalCompositeOperation = op; ctx.strokeStyle = rgba(c, al); ctx.lineWidth = W; ctx.beginPath(); ctx.ellipse(0, 0, RX, RY, 0, a0, a0 + 1.5); ctx.stroke(); } }
      ctx.restore();
    } });
  const go = (w2) => {
    if (e._killed || left-- <= 0 || !w2.alivePlayers().length) return;
    const q = pick(e, t); let flip = 0;
    dashAttack(w2, e, q, { toTarget: true, overshoot: P.over, dist: P.dist, speed: P.speed, time: P.time, width: e.r * 2 + 30, dmg: P.dmg, kb: 230, color: SHELL, recover: 0.08, pitch: 0.7,
      trail(w3, en, dt) { flip -= dt; if (flip <= 0) { flip = 0.07; en.facing = -(en.facing || 1); } if (Math.random() < 0.5) w3.particles.burst('spark', en.x, en.y - 40, 2, { colors: [SHELL, SHELL_G, WHITE], speed: 1.5 }); },
      end(w3) { bloom(w3, e.x, e.y - 30, 110, SHELL, 8); if (w3.shake) w3.shake(6, 0.12); sfx(w3, 'explosion', e.x, { vol: 0.25, pitch: 1.2 }); go(w3); } });
  };
  go(w);
}
/** One glowing bubble of colour: see-through, a bright rim, a highlight. It drifts out, wobbles, and pops on a hero: damage + WET. */
function spawnBubble(w, e, x0, y0, a, P, dmg, color, seed) {
  const s = { x: x0, y: y0, vx: Math.cos(a) * P.speed, vy: Math.sin(a) * P.speed * 0.62 };
  spawnEffect(w, { x: x0, y: y0, life: P.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      s.x += s.vx * dt; s.y += s.vy * dt; const drag = 1 - 0.28 * dt; s.vx *= drag; s.vy *= drag; ef.x = s.x; ef.y = s.y;
      for (const q of w2.alivePlayers()) {
        if (Math.hypot(q.x - s.x, (q.y - s.y) * 1.5) > P.R + (q.r || 0)) continue;
        if (q.dashing) continue;
        dealDamage(w2, q, e.dmg(dmg), { source: e, team: 'enemy', kind: 'ice', color, aoe: true }); applyStatus(q, { wet: true, source: e });
        pop(w2, s.x, s.y, P.R, color); ef.life = 0; return;
      }
    },
    top(ef, ctx) {
      const u = ef.t / P.life, grow = Math.min(1, ef.t / 0.2), R = P.R * grow * (1 + Math.sin(ef.t * 7 + seed) * 0.08), fade = Math.min(1, (P.life - ef.t) / 0.3), x = s.x + Math.sin(ef.t * 3.2 + seed) * 10, y = s.y - 48 + Math.cos(ef.t * 4 + seed) * 8;
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(x, y);
      const H = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 1.7); H.addColorStop(0, rgba(color, 0.3)); H.addColorStop(1, rgba(color, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(0, 0, R * 1.7, 0, TAU); ctx.fill();
      const G = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R); G.addColorStop(0, rgba(WHITE, 0.3)); G.addColorStop(0.65, rgba(color, 0.22)); G.addColorStop(1, rgba(color, 0.62)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(color, 1); ctx.lineWidth = 3; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.6); ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = rgba(WHITE, 0.9); ctx.beginPath(); ctx.ellipse(-R * 0.36, -R * 0.42, R * 0.2, R * 0.12, -0.7, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(R * 0.32, R * 0.36, R * 0.07, 0, TAU); ctx.fill();
      ctx.restore();
    } });
}
function pop(w, x, y, R, color) { w.fx.ring(x, y - 48, R * 0.4, R * 1.4, color, 0.25, 5); w.particles.burst('spark', x, y - 48, 7, { colors: [WHITE, color], speed: 1.5 }); sfx(w, 'ice', x, { vol: 0.2, pitch: 1.9 }); }
function burstBubbles(w, e, x, y, P) {
  const n = more(e, P.bubbles), a0 = rng.range(0, TAU);
  for (let i = 0; i < n; i++) spawnBubble(w, e, x, y, a0 + (i / n) * TAU + rng.range(-0.08, 0.08), { speed: P.speed * rng.range(0.7, 1.25), life: P.life, R: P.R * rng.range(0.75, 1.15) }, P.bubbleDmg, BUBBLE[i % BUBBLE.length], Math.random() * 9);
}
/** Jumps, turns over and lands on its shell: the ground shakes, glowing cracks, bubbles of every colour fly out. */
export function turtleSlam(w, e, t) {
  const P = e.def.attacks.slam, q = pick(e, t), F = field(w, e, 3000), tx = Math.max(F.x1, Math.min(F.x2, q.x)), ty = Math.max(F.y1, Math.min(F.y2, q.y)), x0 = e.x, y0 = e.y, wu = P.crouch + P.air, cu = P.crouch / wu;
  e.mem.slamCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, SHELL);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 0.7 });
  landMark(w, tx, ty, P.r, wu);
  e.startAction({ windup: wu, tel: w.fx.telegraphCircle(tx, ty, P.r, wu, { color: SHELL, alpha: 0.2, light: false }), pose: 2, active: 0.2, recover: 0.8,
    windupTick(w2, en, dt, k) {
      if (k < cu) { en.syMul = 1 - 0.26 * (k / cu); en.sxMul = 1 + 0.1 * (k / cu); return; }
      const p = (k - cu) / (1 - cu); en.syMul = 1.05; en.sxMul = 0.97; en.x = x0 + (tx - x0) * p; en.y = y0 + (ty - y0) * p; en.z = Math.sin(p * Math.PI) * P.high; en.untargetable = en.z > 130;
    },
    strike(w2, en) {
      en.x = tx; en.y = ty; en.z = 0; en.syMul = 0.8; en.sxMul = 1.16; en.untargetable = false; if (w2.clampToArena) w2.clampToArena(en);
      hitCircle(w2, en, tx, ty, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 260, heavy: true, stun: P.stun, color: SHELL });
      w2.fx.ring(tx, ty, 30, P.r * 1.2, SHELL, 0.4, 12); bloom(w2, tx, ty - 20, P.r * 0.6, SHELL_G, 10);
      for (let i = 0; i < 6; i++) crackLine(w2, tx, ty, (i / 6) * TAU + 0.3, P.r * 1.2, 34, 2.4, 0.14);
      burstBubbles(w2, en, tx, ty, P);
      if (w2.shake) w2.shake(18, 0.4); if (w2.hitstop) w2.hitstop(0.06); sfx(w2, 'explosion', tx, { vol: 0.8, pitch: 0.7 });
    },
    end(w2, en) { en.syMul = en.sxMul = 1; },
    cancel(w2, en) { en.z = 0; en.untargetable = false; en.syMul = en.sxMul = 1; } });
}
export function turtleMace(w, e, t) {
  const P = e.def.attacks.mace, q = pick(e, t); e.mem.maceCd = P.cd; e.faceTo(q);
  const a = e.angleTo(q), x = e.x + Math.cos(a) * P.reach, y = e.y + Math.sin(a) * P.reach * 0.62;
  landMark(w, x, y, P.r, P.time);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(x, y, P.r, P.time, { color: SHELL, alpha: 0.2, light: false }), pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { hitCircle(w2, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 220, heavy: true, color: SHELL_G }); w2.fx.ring(x, y, 20, P.r, SHELL_G, 0.3, 9); w2.particles.burst('spark', x, y - 16, 12, { colors: [WHITE, SHELL_G, SHELL], speed: 2 }); if (w2.shake) w2.shake(7, 0.14); sfx(w2, 'explosion', x, { vol: 0.3, pitch: 1.1 }); } });
}
/** Spits a fan of bubbles at a hero. */
export function turtleSpit(w, e, t) {
  const P = e.def.attacks.spit; e.faceTo(pick(e, t));
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, SHELL, 'spark'); },
    strike(w2, en) { const a0 = en.angleTo(pick(en, t)), n = more(en, P.n), mid = (n - 1) / 2; for (let i = 0; i < n; i++) spawnBubble(w2, en, en.x, en.y, a0 + (i - mid) * P.spread, P, P.dmg, BUBBLE[(i * 2) % BUBBLE.length], Math.random() * 9); sfx(w2, 'ice', en.x, { vol: 0.4, pitch: 1.4 }); } });
}
// ---- the general swing of every new boss: steps in and swings its weapon twice, an arc in the boss's own colour
function swingArc(w, x, y, a, r, c) {
  const life = 0.26;
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), al = 1 - u * u, s0 = a - 1.15 + u * 0.5, s1 = a + 1.15 * Math.min(1, u * 3);
    ctx.save(); ctx.translate(x, y - 50); ctx.scale(1, 0.7); ctx.lineCap = 'round';
    for (const [col, W, op, A] of [[c, 30, 'source-over', 0.45], [c, 17, 'source-over', 0.85], [WHITE, 6, 'lighter', 0.95]]) { ctx.globalCompositeOperation = op; ctx.strokeStyle = rgba(col, A * al); ctx.lineWidth = W; ctx.beginPath(); ctx.arc(0, 0, r * 0.85, s0, s1); ctx.stroke(); }
    ctx.restore();
  } });
}
export function nbSwing(w, e, t) {
  const P = e.def.attacks.basic, q = pick(e, t), c = e.def.aura || GOLD; e.mem.basicCd = P.cd; e.faceTo(q);
  const a = e.angleTo(q), F = field(w, e, 3000), d0 = e.distTo(q), step = Math.max(0, Math.min(P.step, d0 - P.reach)), x0 = e.x, y0 = e.y, x1 = Math.max(F.x1, Math.min(F.x2, x0 + Math.cos(a) * step)), y1 = Math.max(F.y1, Math.min(F.y2, y0 + Math.sin(a) * step));
  const hit = (w2, en, k) => { const ax = en.x + Math.cos(a) * P.reach, ay = en.y + Math.sin(a) * P.reach * 0.62; hitCircle(w2, en, ax, ay, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: k, color: c }); swingArc(w2, en.x, en.y, a, en.r + P.reach, c); sfx(w2, 'dash', en.x, { vol: 0.4, pitch: 1.4 }); };
  e.startAction({ windup: P.time, pose: 2, active: P.gap + 0.05, recover: 0.4,
    windupTick(w2, en, dt, k) { en.x = x0 + (x1 - x0) * k; en.y = y0 + (y1 - y0) * k; en.moving = step > 4; },
    strike(w2, en) { en.mem.swingT = P.gap; en.mem.swingLeft = (P.n || 2) - 1; hit(w2, en, 110); },
    during(w2, en, dt) { const m = en.mem; if (m.swingLeft <= 0) return; m.swingT -= dt; if (m.swingT <= 0) { m.swingLeft--; hit(w2, en, 220); } } });
}
// ---- NB_13 the deer: the user's moves (user 2026-11-04: "ยิงธนู ทั่วๆหลายกสีเรืองแสง และมีสกิลช๊าดรุนแรง ยิงติดตาม 1 เป้าเป็นลูกธนูรุ้งเรืองแสงสวยๆ"): deerVolley and deerRainbow; deerFan and deerHop are the moves I chose for it.
const ARROW_C = ['#ff5a6a', '#ff9a3a', '#ffe14d', '#5fe07a', '#4dc3ff', '#7a8cff', '#d07aff'];
/** A glowing arrow: a soft halo, a solid shaft and head of its colour, a white-hot core. S = size. */
function drawArrow(ctx, x, y, a, S, c, tail) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.lineCap = 'round';
  const H = ctx.createRadialGradient(0, 0, 2, 0, 0, S * 1.3); H.addColorStop(0, rgba(c, 0.45)); H.addColorStop(1, rgba(c, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.ellipse(-S * 0.1, 0, S * 1.3, S * 0.55, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(c, 0.35); ctx.lineWidth = S * 0.2; ctx.beginPath(); ctx.moveTo(-S * 0.5, 0); ctx.lineTo(-S * tail, 0); ctx.stroke();
  ctx.strokeStyle = c; ctx.lineWidth = S * 0.11; ctx.beginPath(); ctx.moveTo(-S * 0.75, 0); ctx.lineTo(S * 0.55, 0); ctx.stroke();
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(S, 0); ctx.lineTo(S * 0.42, -S * 0.26); ctx.lineTo(S * 0.52, 0); ctx.lineTo(S * 0.42, S * 0.26); ctx.closePath(); ctx.fill();
  for (const k of [1, -1]) { ctx.beginPath(); ctx.moveTo(-S * 0.45, 0); ctx.lineTo(-S * 0.85, k * S * 0.24); ctx.lineTo(-S * 0.72, 0); ctx.closePath(); ctx.fill(); }
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.95); ctx.lineWidth = S * 0.045; ctx.beginPath(); ctx.moveTo(-S * 0.6, 0); ctx.lineTo(S * 0.85, 0); ctx.stroke();
  ctx.restore();
}
/** A straight arrow that hits the first hero it meets. */
function shootArrow(w, e, x, y, a, o) {
  let X = x, Y = y; const vx = Math.cos(a) * o.speed, vy = Math.sin(a) * o.speed * 0.72, an = Math.atan2(vy, vx);
  spawnEffect(w, { x, y, life: o.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      X += vx * dt; Y += vy * dt; ef.x = X; ef.y = Y;
      for (const q of w2.alivePlayers()) {
        if (Math.hypot(q.x - X, (q.y - Y) * 1.5) > o.r + (q.r || 0)) continue;
        if (q.dashing) continue;
        dealDamage(w2, q, e.dmg(o.dmg), { source: e, team: 'enemy', color: o.c, knockback: 50 }); w2.particles.burst('spark', X, Y - 60, 6, { colors: [WHITE, o.c], speed: 1.4 }); ef.life = 0; return;
      }
    },
    top(ef, ctx) { drawArrow(ctx, X, Y - 60, an, 46, o.c, 2.3); } });
}
/** Round after round of arrows in every direction, each round turned and in new colours: find the gaps. */
export function deerVolley(w, e, t) {
  const P = e.def.attacks.volley, rounds = more(e, P.rounds); e.mem.volleyCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[2]);
  sfx(w, 'arrow', e.x, { vol: 0.6, pitch: 0.8 });
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, ARROW_C[Math.floor(k * 6.9)], 'spark'); },
    strike(w2, en) { en.mem.volN = 0; en.mem.volT = 0; en.mem.volA = rng.range(0, TAU); },
    during(w2, en, dt) {
      const m = en.mem; m.volT -= dt; if (m.volT > 0 || m.volN >= rounds) return;
      m.volT = P.gap; const k = m.volN++;
      for (let i = 0; i < P.n; i++) { const a = m.volA + k * P.turn + (i / P.n) * TAU; shootArrow(w2, en, en.x + Math.cos(a) * 40, en.y + Math.sin(a) * 24, a, { speed: P.speed, life: P.life, r: P.r, dmg: P.dmg, c: ARROW_C[(i + k) % ARROW_C.length] }); }
      sfx(w2, 'arrow', en.x, { vol: 0.5, pitch: 1.1 });
    } });
}
/** The rainbow arrow: seven coloured bands along a curved tail, a big bright head. */
function drawRainbowArrow(ctx, s, T) {
  const P = s.trail, n = ARROW_C.length, band = 5;
  if (P.length > 1) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let c = 0; c < n; c++) {
      const off = (c - (n - 1) / 2) * band;
      for (let i = 1; i < P.length; i++) { const u = i / P.length; ctx.strokeStyle = rgba(ARROW_C[c], 0.85 * u); ctx.lineWidth = band * (0.5 + 0.7 * u); ctx.beginPath(); ctx.moveTo(P[i - 1][0], P[i - 1][1] - 70 + off * u); ctx.lineTo(P[i][0], P[i][1] - 70 + off * u); ctx.stroke(); }
    }
    ctx.restore();
  }
  drawArrow(ctx, s.x, s.y - 70, s.a, 66, ARROW_C[Math.floor(T * 14) % n], 1);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const G = ctx.createRadialGradient(s.x, s.y - 70, 2, s.x, s.y - 70, 64); G.addColorStop(0, rgba(WHITE, 0.55)); G.addColorStop(1, rgba(GOLD, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(s.x, s.y - 70, 64, 0, TAU); ctx.fill(); ctx.restore();
}
/** A long charge with a rainbow ring round the chosen hero, then one arrow that turns after them. A dash lets it fly past: it curves back until its time is up. */
export function deerRainbow(w, e, t) {
  const P = e.def.attacks.rainbow, q = pick(e, t); e.mem.rainbowCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[3]);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.6 });
  spawnEffect(w, { x: q.x, y: q.y, life: P.charge, topLayer: true, top(ef, ctx) {
    if (q.dead || q.downed) return;
    const u = Math.min(1, ef.t / P.charge), R = 90 - 40 * u, cy = q.y - 50;
    ctx.save(); ctx.translate(q.x, cy); ctx.rotate(ef.t * 3); ctx.lineCap = 'round';
    ARROW_C.forEach((c, i) => { const a = (i / 7) * TAU; ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, R, a, a + (TAU / 7) * 0.8); ctx.stroke(); });
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.8); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.restore();
  } });
  e.startAction({ windup: P.charge, pose: 2, active: 0.15, recover: 0.6,
    windupTick(w2, en, dt, k) { en.faceTo(q); chargeAura(w2, en, dt, k, ARROW_C[Math.floor(k * 6.9)], 'spark'); if (Math.random() < dt * 14) w2.particles.burst('spark', en.x + rng.range(-1, 1) * en.r, en.y - en.drawH * rng.range(0.2, 0.9), 1, { colors: ARROW_C, speed: 1.2 }); },
    strike(w2, en) {
      const s = { x: en.x, y: en.y, a: en.angleTo(q), trail: [] }; sfx(w2, 'arrow', en.x, { vol: 1, pitch: 0.7 }); rainbowBurst(w2, en.x, en.chestY(), 130); if (w2.shake) w2.shake(6, 0.12);
      spawnEffect(w2, { x: s.x, y: s.y, life: P.life, topLayer: true,
        update(ef, w3, dt) {
          if (en._killed) { ef.life = 0; return; }
          const L = w3.alivePlayers(), T = !q.dead && !q.downed ? q : L[0]; if (!T) { ef.life = 0; return; }
          let d = Math.atan2(T.y - s.y, T.x - s.x) - s.a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
          s.a += Math.max(-P.turn * dt, Math.min(P.turn * dt, d));
          s.x += Math.cos(s.a) * P.speed * dt; s.y += Math.sin(s.a) * P.speed * dt; ef.x = s.x; ef.y = s.y;
          s.trail.push([s.x, s.y]); if (s.trail.length > 26) s.trail.shift();
          if (Math.random() < 0.7) w3.particles.burst('spark', s.x, s.y - 70, 1, { colors: ARROW_C, speed: 1 });
          if (Math.hypot(T.x - s.x, (T.y - s.y) * 1.5) <= P.r + (T.r || 0) && !T.dashing) {
            dealDamage(w3, T, en.dmg(P.dmg), { source: en, team: 'enemy', kind: 'magic', color: ARROW_C[3], knockback: 200, heavy: true });
            rainbowBurst(w3, T.x, T.y - 40, 170); if (w3.shake) w3.shake(12, 0.25); sfx(w3, 'explosion', T.x, { vol: 0.7, pitch: 1.2 }); ef.life = 0;
          }
        },
        top(ef, ctx, w3) { drawRainbowArrow(ctx, s, (w3 && w3.time) || ef.t); },
        lights(ef, L) { L.add(s.x, s.y - 70, 200, { color: ARROW_C[2], intensity: 0.5, glow: 0.3 }); } });
    } });
}
/** Three to five aimed arrows, close together. */
export function deerFan(w, e, t) {
  const P = e.def.attacks.fan, q = pick(e, t); e.mem.fanCd = P.cd; e.faceTo(q);
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { const a0 = en.angleTo(q), n = more(en, P.n), mid = (n - 1) / 2; for (let i = 0; i < n; i++) shootArrow(w2, en, en.x, en.y, a0 + (i - mid) * P.spread, { speed: P.speed, life: P.life, r: P.r, dmg: P.dmg, c: ARROW_C[(i * 2 + 1) % ARROW_C.length] }); sfx(w2, 'arrow', en.x, { vol: 0.6, pitch: 1 }); } });
}
/** A hero is too close: leaps back and shoots on the way. */
export function deerHop(w, e, t) {
  const P = e.def.attacks.hop, q = pick(e, t), F = field(w, e, 3000), a = e.angleTo(q) + Math.PI, x0 = e.x, y0 = e.y, x1 = Math.max(F.x1, Math.min(F.x2, x0 + Math.cos(a) * P.dist)), y1 = Math.max(F.y1, Math.min(F.y2, y0 + Math.sin(a) * P.dist * 0.62));
  e.mem.hopCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[3]);
  e.startAction({ windup: P.cast + P.air, pose: 2, active: 0.1, recover: 0.35,
    windupTick(w2, en, dt, k) { const c = P.cast / (P.cast + P.air); if (k < c) { en.syMul = 1 - 0.2 * (k / c); return; } const p = (k - c) / (1 - c); en.syMul = 1; en.x = x0 + (x1 - x0) * p; en.y = y0 + (y1 - y0) * p; en.z = Math.sin(p * Math.PI) * P.high; en.faceTo(q); },
    strike(w2, en) { en.z = 0; en.syMul = 1; const a0 = en.angleTo(q), mid = (P.n - 1) / 2; for (let i = 0; i < P.n; i++) shootArrow(w2, en, en.x, en.y, a0 + (i - mid) * P.spread, { speed: P.speed, life: P.life, r: P.r, dmg: P.dmg, c: ARROW_C[(i * 2 + 3) % ARROW_C.length] }); sfx(w2, 'arrow', en.x, { vol: 0.6, pitch: 1.2 }); },
    cancel(w2, en) { en.z = 0; en.syMul = 1; } });
}
// ---- NB_14 the owl: the user's moves (user 2026-11-04: "ทำจอมืด 3 วิ ทุกคนติดตาบอดเลเวล 5 / จันทราดวงดาว ยิงดาวเรืองแสงสวยๆทั่วๆ"): owlDark and owlStars; owlFeathers and owlSwoop are the moves I chose for it.
const NIGHT = '#050818', MOON = '#fff3c0', STAR_C = ['#ffe68a', '#9fd8ff', '#ffb3e0', '#b9a8ff', '#ffffff'];
/** Night falls over the whole picture for `time` s: only the owl's two eyes and a few stars still shine. Every hero goes blind straight to level lvl. */
export function owlDark(w, e, t) {
  const P = e.def.attacks.dark; e.mem.darkCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, '#b9a8ff');
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 0.7 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.2, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, '#8fa8ff', 'spark'); },
    strike(w2, en) {
      for (const q of w2.alivePlayers()) { for (let i = 0; i < P.lvl; i++) addEffect(q, 'blind', en); w2.particles.burst('spark', q.x, q.y - 60, 6, { colors: ['#8fa8ff', WHITE], speed: 1.1 }); }
      sfx(w2, 'portal', en.x, { vol: 0.6, pitch: 0.5 });
      const dots = []; for (let i = 0; i < 40; i++) dots.push([rng.range(-1500, 1500), rng.range(-620, 300), rng.range(1, 3), Math.random() * 9]);
      spawnEffect(w2, { x: en.x, y: en.y, life: P.time, topLayer: true, sortBias: 99999,
        update(ef) { ef.x = en.x; ef.y = en.y; if (en._killed) ef.life = 0; },
        top(ef, ctx) {
          const k = Math.min(1, ef.t / 0.3, (P.time - ef.t) / 0.45);
          ctx.save(); ctx.fillStyle = rgba(NIGHT, 0.93 * k); ctx.fillRect(en.x - 6000, en.y - 4000, 12000, 8000);
          ctx.translate(en.x, en.y - en.drawH * 0.2);
          for (const [x, y, r, sd] of dots) { ctx.fillStyle = rgba(WHITE, k * (0.4 + 0.5 * Math.abs(Math.sin(ef.t * 2.4 + sd)))); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
          ctx.globalCompositeOperation = 'lighter';
          const ey = en.y - en.z - en.drawH * 0.74 - (en.y - en.drawH * 0.2), f = en.facing || 1;
          for (const dx of [-30, 30]) { const x = dx + f * 14, G = ctx.createRadialGradient(x, ey, 1, x, ey, 34); G.addColorStop(0, rgba(WHITE, k)); G.addColorStop(0.28, rgba('#ffb52a', k)); G.addColorStop(1, rgba('#ffb52a', 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(x, ey, 34, 0, TAU); ctx.fill(); }
          ctx.restore();
        } });
    } });
}
/** A five-pointed star of light with soft points. */
function drawStar(ctx, x, y, S, spin, c) {
  ctx.save(); ctx.translate(x, y);
  const H = ctx.createRadialGradient(0, 0, 2, 0, 0, S * 1.9); H.addColorStop(0, rgba(c, 0.6)); H.addColorStop(1, rgba(c, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(0, 0, S * 1.9, 0, TAU); ctx.fill();
  ctx.rotate(spin); ctx.lineJoin = 'round';
  const star = (m) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, q = (i % 2 ? S * 0.45 : S) * m; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); };
  star(1); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = rgba(c, 0.85); ctx.lineWidth = S * 0.2; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; star(0.55); ctx.fillStyle = rgba(WHITE, 0.95); ctx.fill();
  ctx.restore();
}
function shootStar(w, e, x, y, a, o) {
  let X = x, Y = y; const vx = Math.cos(a) * o.speed, vy = Math.sin(a) * o.speed * 0.72, sd = Math.random() * 9;
  spawnEffect(w, { x, y, life: o.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      X += vx * dt; Y += vy * dt; ef.x = X; ef.y = Y;
      if (Math.random() < 0.18) w2.particles.burst('spark', X, Y - 60, 1, { colors: [WHITE, o.c], speed: 0.6 });
      for (const q of w2.alivePlayers()) {
        if (Math.hypot(q.x - X, (q.y - Y) * 1.5) > o.r + (q.r || 0) || q.dashing) continue;
        dealDamage(w2, q, e.dmg(o.dmg), { source: e, team: 'enemy', kind: 'magic', color: o.c, knockback: 40, aoe: true }); w2.particles.burst('spark', X, Y - 60, 7, { colors: [WHITE, o.c], speed: 1.5 }); ef.life = 0; return;
      }
    },
    top(ef, ctx) { drawStar(ctx, X, Y - 60 + Math.sin(ef.t * 6 + sd) * 5, o.S * (1 + 0.1 * Math.sin(ef.t * 9 + sd)), ef.t * 4 + sd, o.c); } });
}
/** A big crescent moon rises over the owl and pours out round after round of stars in every direction. */
export function owlStars(w, e, t) {
  const P = e.def.attacks.stars, rounds = more(e, P.rounds), total = P.cast + rounds * P.gap + 0.5; e.mem.starsCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, MOON);
  sfx(w, 'portal', e.x, { vol: 0.5, pitch: 0.8 });
  spawnEffect(w, { x: e.x, y: e.y, life: total, topLayer: true,
    update(ef) { ef.x = e.x; ef.y = e.y; if (e._killed) ef.life = 0; },
    top(ef, ctx) {
      const k = Math.min(1, ef.t / 0.4, (total - ef.t) / 0.35), R = 90, cy = e.y - e.drawH - 60;
      ctx.save(); ctx.translate(e.x, cy); ctx.globalAlpha = k;
      const G = ctx.createRadialGradient(0, 0, 10, 0, 0, R * 2.1); G.addColorStop(0, rgba(MOON, 0.55)); G.addColorStop(1, rgba('#8fa8ff', 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R * 2.1, 0, TAU); ctx.fill();
      ctx.rotate(-0.4); ctx.fillStyle = MOON; ctx.beginPath(); ctx.arc(0, 0, R, 0.55, TAU - 0.55); ctx.quadraticCurveTo(R * 0.15, 0, Math.cos(0.55) * R, Math.sin(0.55) * R); ctx.closePath(); ctx.fill(); ctx.strokeStyle = rgba(WHITE, 0.9); ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    },
    lights(ef, L) { L.add(e.x, e.y - e.drawH - 60, 280, { color: MOON, intensity: 0.5, glow: 0.3 }); } });
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, MOON, 'spark'); },
    strike(w2, en) { en.mem.starN = 0; en.mem.starT = 0; en.mem.starA = rng.range(0, TAU); },
    during(w2, en, dt) {
      const m = en.mem; m.starT -= dt; if (m.starT > 0 || m.starN >= rounds) return;
      m.starT = P.gap; const k = m.starN++;
      for (let i = 0; i < P.n; i++) { const a = m.starA + k * P.turn + (i / P.n) * TAU; shootStar(w2, en, en.x + Math.cos(a) * 30, en.y + Math.sin(a) * 18, a, { speed: P.speed * (i % 2 ? 1 : 0.8), life: P.life, r: P.r, S: P.S, dmg: P.dmg, c: STAR_C[(i + k) % STAR_C.length] }); }
      sfx(w2, 'portal', en.x, { vol: 0.25, pitch: 1.8 });
    } });
}
export function owlFeathers(w, e, t) {
  const P = e.def.attacks.feathers, q = pick(e, t); e.mem.featherCd = P.cd; e.faceTo(q);
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { const a0 = en.angleTo(q), n = more(en, P.n), mid = (n - 1) / 2; for (let i = 0; i < n; i++) shootStar(w2, en, en.x, en.y, a0 + (i - mid) * P.spread, { speed: P.speed, life: P.life, r: P.r, S: P.S, dmg: P.dmg, c: STAR_C[i % STAR_C.length] }); sfx(w2, 'portal', en.x, { vol: 0.3, pitch: 1.6 }); } });
}
export function owlSwoop(w, e, t) {
  const P = e.def.attacks.swoop, q = pick(e, t); e.mem.swoopCd = P.cd;
  dashAttack(w, e, q, { toTarget: true, overshoot: P.over, dist: P.dist, speed: P.speed, time: P.time, width: e.r * 2 + 20, dmg: P.dmg, kb: 170, color: '#8fa8ff', recover: 0.4, pitch: 1.3, arcZ: P.high,
    end(w2) { w2.particles.burst('spark', e.x, e.y - 40, 14, { colors: STAR_C, speed: 2 }); } });
}
// ---- NB_26 the yak: the user's moves (user 2026-11-04: "ค้อนสายฟ้าฟาดไปทั่วๆ / เรียกสายฟ้าได้ เรืองแสงสวยๆ ฟ้าลงรัวๆ"): yakHammer and yakStorm; yakStomp and yakZap are the moves I chose for it.
const VOLT = '#4fc3ff', VOLT_D = '#1a5fd0', VOLT_L = '#d8f6ff', VOLT_Y = '#fff27a';
/** A jagged line of points between two spots. */
const zig = (x0, y0, x1, y1, n, amp) => { const pts = [[x0, y0]], a = Math.atan2(y1 - y0, x1 - x0); for (let i = 1; i < n; i++) { const u = i / n, q = rng.range(-amp, amp); pts.push([x0 + (x1 - x0) * u - Math.sin(a) * q, y0 + (y1 - y0) * u + Math.cos(a) * q]); } pts.push([x1, y1]); return pts; };
function strokeBolt(ctx, pts, W, al) {
  const path = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'source-over';
  path(); ctx.strokeStyle = rgba(VOLT_D, 0.55 * al); ctx.lineWidth = W * 2.3; ctx.stroke();
  path(); ctx.strokeStyle = rgba(VOLT, 0.95 * al); ctx.lineWidth = W; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  path(); ctx.strokeStyle = rgba(VOLT_L, al); ctx.lineWidth = W * 0.5; ctx.stroke();
  path(); ctx.strokeStyle = rgba(WHITE, al); ctx.lineWidth = Math.max(1.5, W * 0.2); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
}
/** A bolt from the sky onto (x, y): forks, a pool of light, sparks. */
function skyBolt(w, x, y, r) {
  const life = 0.34, H = 900, main = zig(x + rng.range(-120, 120), y - H, x, y, 11, 34), forks = [3, 6].map((i) => { const p = main[i], s = rng.chance(0.5) ? 1 : -1; return zig(p[0], p[1], p[0] + s * rng.range(70, 150), p[1] + rng.range(90, 170), 5, 14); });
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = ef.t / life, al = u < 0.5 ? 1 : (1 - u) * 2, fl = Math.floor(ef.t * 40) % 2 ? 1 : 0.72;
    ctx.save();
    strokeBolt(ctx, main, 10 * fl, al); for (const f of forks) strokeBolt(ctx, f, 4.5, al * 0.85);
    ctx.translate(x, y); ctx.scale(1, 0.5);
    const G = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.15); G.addColorStop(0, rgba(WHITE, 0.95 * al)); G.addColorStop(0.3, rgba(VOLT_L, 0.8 * al)); G.addColorStop(0.7, rgba(VOLT, 0.5 * al)); G.addColorStop(1, rgba(VOLT_D, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, TAU); ctx.fill();
    ctx.restore();
  } });
  w.particles.burst('spark', x, y - 16, 10, { colors: [WHITE, VOLT_L, VOLT, VOLT_Y], speed: 2.3 });
  w.fx.light(x, y - 60, r * 3, VOLT, 0.25, 1);
}
function voltMark(w, x, y, r, time) {
  spawnEffect(w, { x, y, life: time, ground(ef, ctx) {
    const u = Math.min(1, ef.t / time);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.55);
    ctx.fillStyle = rgba(VOLT, 0.14 + 0.2 * u); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(VOLT_D, 0.95); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = VOLT_L; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgba(VOLT, 0.5); ctx.beginPath(); ctx.arc(0, 0, r * u, 0, TAU); ctx.fill();
    ctx.restore();
  } });
}
/** Lightning that runs along the floor. */
function groundBolt(w, x0, y0, x1, y1, W) {
  const life = 0.34, a = zig(x0, y0, x1, y1, 12, 24), b = zig(x0, y0, x1, y1, 12, 30);
  spawnEffect(w, { x: x0, y: y0, life, topLayer: true, top(ef, ctx) {
    const u = ef.t / life, al = u < 0.5 ? 1 : (1 - u) * 2, m = Math.max(1, Math.ceil(Math.min(1, u * 5) * 12));
    ctx.save(); strokeBolt(ctx, a.slice(0, m + 1), W * 0.2, al); strokeBolt(ctx, b.slice(0, m + 1), W * 0.09, al * 0.8); ctx.restore();
  } });
}
/** Three great blows of the hammer: each one bursts around the yak and sends lightning along the floor in every direction, turned a little each time. */
export function yakHammer(w, e, t) {
  const P = e.def.attacks.hammer, slams = more(e, P.slams); e.mem.hammerCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, VOLT_L);
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 0.9 });
  const a0 = rng.range(0, TAU);
  const blow = (w2, en, k) => {
    const X = en.x, Y = en.y, F = field(w2, en, 3000), turn = a0 + k * 0.39, ends = [];
    voltMark(w2, X, Y, P.r, P.tel);
    for (let i = 0; i < P.dirs; i++) { const a = turn + (i / P.dirs) * TAU, s = Math.sin(a) * 0.62, c = Math.cos(a), L = Math.max(160, Math.min(P.len, s < 0 ? (Y - F.y1) / -s : s > 0 ? (F.y2 - Y) / s : P.len, c < 0 ? (X - F.x1) / -c : c > 0 ? (F.x2 - X) / c : P.len)); ends.push([X + c * L, Y + s * L]); slashLaneVolt(w2, X, Y, ends[i][0], ends[i][1], P.width, P.tel); }
    spawnEffect(w2, { x: X, y: Y, life: P.tel + 0.05, update(ef, w3) {
      if (ef.t < P.tel || ef.go) return; ef.go = true; if (en._killed) return;
      hitCircle(w3, en, X, Y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', knockback: 240, heavy: true, stun: P.stun, color: VOLT });
      for (const [x, y] of ends) { hitLine(w3, en, X, Y, x, y, P.width, en.dmg(P.boltDmg), { team: 'enemy', kind: 'magic', color: VOLT, knockback: 40 }); groundBolt(w3, X, Y, x, y, P.width); }
      skyBolt(w3, X, Y, P.r); if (w3.shake) w3.shake(14, 0.28); if (w3.hitstop) w3.hitstop(0.05); sfx(w3, 'explosion', X, { vol: 0.8, pitch: 1 });
    } });
  };
  e.startAction({ windup: P.cast, pose: 2, active: slams * P.gap + P.tel, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, VOLT, 'spark'); },
    strike(w2, en) { en.mem.yakN = 0; en.mem.yakT = 0; },
    during(w2, en, dt) { const m = en.mem; m.yakT -= dt; if (m.yakT > 0 || m.yakN >= slams) return; m.yakT = P.gap; blow(w2, en, m.yakN++); } });
}
function slashLaneVolt(w, x0, y0, x1, y1, W, time) {
  const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0);
  spawnEffect(w, { x: x0, y: y0, life: time, ground(ef, ctx) {
    const u = Math.min(1, ef.t / time);
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
    ctx.fillStyle = rgba(VOLT, 0.13 + 0.16 * u); ctx.fillRect(0, -W * 0.5, L, W);
    ctx.fillStyle = rgba(VOLT, 0.42); ctx.fillRect(0, -W * 0.5, L * u, W);
    ctx.strokeStyle = rgba(VOLT_L, 0.85); ctx.lineWidth = 2; ctx.strokeRect(0, -W * 0.5, L, W);
    ctx.restore();
  } });
}
/** Lifts the hammer and calls the storm: bolts come down one after another all over the field, some on the heroes. */
export function yakStorm(w, e, t) {
  const P = e.def.attacks.storm, n = more(e, P.n); e.mem.stormCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, VOLT_Y);
  sfx(w, 'boss_roar', e.x, { vol: 0.7, pitch: 0.75 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.2, recover: 0.5,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, VOLT, 'spark'); if (Math.random() < dt * 12) { const x = en.x + rng.range(-1, 1) * en.r * 1.5, y = en.y - en.drawH * rng.range(0.4, 1.1); w2.particles.burst('spark', x, y, 2, { colors: [WHITE, VOLT_L, VOLT], speed: 1.2 }); } },
    strike(w2, en) {
      if (w2.fx.flashScreen) w2.fx.flashScreen(VOLT_D, 0.2, 0.3); sfx(w2, 'explosion', en.x, { vol: 0.5, pitch: 1.5 });
      const F = field(w2, en, P.reach);
      spawnEffect(w2, { x: en.x, y: en.y, life: n * P.gap + P.time + 0.2, update(ef, w3) {
        const i = Math.floor(ef.t / P.gap);
        while ((ef.done || 0) <= i && (ef.done || 0) < n && !en._killed) {
          const k = ef.done = (ef.done || 0) + 1, L = w3.alivePlayers(), q = k % 3 === 0 && L.length ? L[rng.int(0, L.length - 1)] : null, x = q ? q.x : rng.range(F.x1, F.x2), y = q ? q.y : rng.range(F.y1, F.y2);
          voltMark(w3, x, y, P.r, P.time);
          spawnEffect(w3, { x, y, life: P.time + 0.05, update(ef2, w4) { if (ef2.t < P.time || ef2.go) return; ef2.go = true; if (en._killed) return; hitCircle(w4, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', color: VOLT, knockback: 50 }); skyBolt(w4, x, y, P.r); if (w4.shake) w4.shake(3, 0.07); sfx(w4, 'portal', x, { vol: 0.2, pitch: 2 }); } });
        }
      } });
    } });
}
export function yakStomp(w, e, t) {
  const P = e.def.attacks.stomp; e.mem.stompCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, VOLT_L);
  voltMark(w, e.x, e.y, P.r, P.time);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(e.x, e.y, P.r, P.time, { color: VOLT, alpha: 0.2, light: false, follow: e }), pose: 2, active: 0.15, recover: 0.45,
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', knockback: 260, heavy: true, stun: P.stun, color: VOLT }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; groundBolt(w2, en.x, en.y, en.x + Math.cos(a) * P.r, en.y + Math.sin(a) * P.r * 0.62, 50); } if (w2.shake) w2.shake(8, 0.16); sfx(w2, 'explosion', en.x, { vol: 0.4, pitch: 1.2 }); } });
}
/** One marked bolt on each hero. */
export function yakZap(w, e, t) {
  const P = e.def.attacks.zap; e.mem.zapCd = P.cd; e.faceTo(pick(e, t));
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, VOLT, 'spark'); },
    strike(w2, en) { for (const q of w2.alivePlayers().slice(0, 6)) { const x = q.x, y = q.y; voltMark(w2, x, y, P.r, P.time); spawnEffect(w2, { x, y, life: P.time + 0.05, update(ef, w3) { if (ef.t < P.time || ef.go) return; ef.go = true; if (en._killed) return; hitCircle(w3, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', color: VOLT, knockback: 50 }); skyBolt(w3, x, y, P.r); sfx(w3, 'portal', x, { vol: 0.25, pitch: 1.9 }); } }); } } });
}
// ---- NB_28 the crane: the user's move (user 2026-11-04: "แทงดาบทั่วทิศ เป็นตัวโจมตีระยะใกล้รวดเร็วรุนแรง ออกแบบเลย ขอสวยๆสกิลเรืองแสง"): craneFlurry; craneDance and craneLotus are the moves I chose for it. Jade, white and a little gold.
const JADE = '#3fe0a0', JADE_D = '#0f8a68', JADE_L = '#d4ffe8', CRANE_G = '#ffe07a';
const JADE_BEAM = [JADE_D, JADE, JADE_L], GOLD_BEAM = ['#b8861a', CRANE_G, '#fff6c8'];
/** Thrusts all around it, one after another too fast to count, while it keeps walking at the nearest hero. The ring on the ground shows how far they reach: get out of it or dash. */
export function craneFlurry(w, e, t) {
  const P = e.def.attacks.flurry, n = more(e, P.n), total = P.cast + n * P.gap; e.mem.flurryCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, JADE);
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 1.8 });
  spawnEffect(w, { x: e.x, y: e.y, life: total, ground(ef, ctx) {
    const k = Math.min(1, ef.t / 0.2, (total - ef.t) / 0.15), a = ef.t * 5;
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, 0.62); ctx.globalAlpha = k;
    const G = ctx.createRadialGradient(0, 0, 10, 0, 0, P.len); G.addColorStop(0, rgba(JADE, 0.5)); G.addColorStop(0.75, rgba(JADE, 0.2)); G.addColorStop(1, rgba(JADE_L, 0.36)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, P.len, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(JADE_D, 0.9); ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = JADE_L; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = rgba(CRANE_G, 0.85); ctx.lineWidth = 4; ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, P.len * 0.74, a + (i / 3) * TAU, a + (i / 3) * TAU + 1.1); ctx.stroke(); }
    ctx.restore();
  } });
  e.startAction({ windup: P.cast, pose: 2, active: n * P.gap + 0.05, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, JADE, 'spark'); },
    strike(w2, en) { en.mem.flN = 0; en.mem.flT = 0; en.mem.flA = rng.range(0, TAU); },
    during(w2, en, dt) {
      const m = en.mem, L = w2.alivePlayers(); let near = null, D = 1e9; for (const q of L) { const d = Math.hypot(q.x - en.x, q.y - en.y); if (d < D) { D = d; near = q; } }
      if (near && D > 40) { const v = P.chase * dt / D; en.x += (near.x - en.x) * v; en.y += (near.y - en.y) * v; en.moving = true; if (w2.clampToArena) w2.clampToArena(en); en.faceTo(near); }
      m.flT -= dt; if (m.flT > 0 || m.flN >= n) return;
      m.flT = P.gap; const k = m.flN++, a = m.flA + k * 2.4, x1 = en.x + Math.cos(a) * P.len, y1 = en.y + Math.sin(a) * P.len * 0.62, gold = k % 5 === 4;
      hitLine(w2, en, en.x, en.y, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', color: gold ? CRANE_G : JADE, knockback: 30 });
      thrustBeam(w2, en.x, en.y, Math.atan2(y1 - en.y, x1 - en.x), Math.hypot(x1 - en.x, y1 - en.y), P.width, gold ? GOLD_BEAM : JADE_BEAM);
      if (k % 2) sfx(w2, 'dash', en.x, { vol: 0.28, pitch: 2.1 });
    } });
}
/** Flashes through the heroes several times, a white feather trail behind each dash. */
export function craneDance(w, e, t) {
  const P = e.def.attacks.dance; e.mem.danceCd = P.cd;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, JADE_L);
  let left = more(e, P.n);
  const go = (w2) => {
    if (e._killed || left-- <= 0 || !w2.alivePlayers().length) return;
    const L = w2.alivePlayers(), q = L[rng.int(0, L.length - 1)], pts = [[e.x, e.y]]; let ribbon = null;
    dashAttack(w2, e, q, { toTarget: true, overshoot: P.over, dist: P.dist, speed: P.speed, time: P.time, width: e.r * 2 + 20, dmg: P.dmg, kb: 150, color: JADE, recover: 0.03, pitch: 1.7,
      trail(w3, en) { pts.push([en.x, en.y]); if (!ribbon) { ribbon = true; spawnEffect(w3, { x: pts[0][0], y: pts[0][1], life: 0.8, ground(ef, ctx) { if (pts.length < 2) return; const al = 1 - ef.t / 0.8; const path = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); }; ctx.save(); ctx.lineCap = 'round'; path(); ctx.strokeStyle = rgba(JADE_D, 0.5 * al); ctx.lineWidth = 34; ctx.stroke(); path(); ctx.strokeStyle = rgba(JADE, 0.8 * al); ctx.lineWidth = 18; ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; path(); ctx.strokeStyle = rgba(WHITE, 0.9 * al); ctx.lineWidth = 5; ctx.stroke(); ctx.restore(); } }); } if (Math.random() < 0.5) w3.particles.burst('spark', en.x, en.y - 50, 2, { colors: [WHITE, JADE_L, JADE], speed: 1.3 }); },
      end(w3) { swingArc(w3, e.x, e.y, rng.range(0, TAU), e.r + 110, JADE); go(w3); } });
  };
  go(w);
}
/** Rings of sword light open round it like a lotus, one after another. */
export function craneLotus(w, e, t) {
  const P = e.def.attacks.lotus; e.mem.lotusCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, CRANE_G);
  const tel = w.fx.telegraphCircle(e.x, e.y, P.r, P.cast, { color: JADE, alpha: 0.26, light: false, follow: e });
  e.startAction({ windup: P.cast, tel, pose: 2, active: P.ring * P.gap + 0.05, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, CRANE_G, 'spark'); },
    strike(w2, en) { en.mem.loN = 0; en.mem.loT = 0; },
    during(w2, en, dt) {
      const m = en.mem; m.loT -= dt; if (m.loT > 0 || m.loN >= P.ring) return;
      m.loT = P.gap; const k = m.loN++;
      hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', color: JADE, knockback: 120 });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + k * 0.39; swingArc(w2, en.x, en.y + 40, a, P.r * (0.7 + k * 0.15), k % 2 ? CRANE_G : JADE); }
      sfx(w2, 'dash', en.x, { vol: 0.45, pitch: 1.5 + k * 0.2 });
    } });
}
// ---- NB_29 the cat: the user's moves (user 2026-11-04: "สกิลพุ่งใช้พุงกระแทก / ฟันๆรอบๆหลากๆสีสวยงาม"): catBelly and catSlash; catPounce and catYarn are the moves I chose for it.
const CAT = '#ffb347', CAT_D = '#c9601a', CAT_L = '#fff0c8';
/** The belly swells, it runs, and everyone it meets bounces off. Where it stops, a soft round shock wave. */
export function catBelly(w, e, t) {
  const P = e.def.attacks.belly; e.mem.bellyCd = P.cd;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, CAT);
  let left = more(e, P.n);
  const go = (w2) => {
    if (e._killed || left-- <= 0 || !w2.alivePlayers().length) { e.sxMul = e.syMul = 1; return; }
    const q = pick(e, t), pts = [[e.x, e.y]]; let ribbon = null;
    dashAttack(w2, e, q, { toTarget: true, overshoot: P.over, dist: P.dist, speed: P.speed, time: P.time, width: e.r * 2 + 44, dmg: P.dmg, kb: P.kb, color: CAT, recover: 0.08, pitch: 0.6, hit: { heavy: true, stun: P.stun },
      trail(w3, en) {
        en.sxMul = 1.2; en.syMul = 0.92; pts.push([en.x, en.y]);
        if (!ribbon) { ribbon = true; spawnEffect(w3, { x: pts[0][0], y: pts[0][1], life: 0.8, ground(ef, ctx) { if (pts.length < 2) return; const al = 1 - ef.t / 0.8, path = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); }; ctx.save(); ctx.lineCap = 'round'; path(); ctx.strokeStyle = rgba(CAT_D, 0.5 * al); ctx.lineWidth = 60; ctx.stroke(); path(); ctx.strokeStyle = rgba(CAT, 0.75 * al); ctx.lineWidth = 34; ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; path(); ctx.strokeStyle = rgba(CAT_L, 0.8 * al); ctx.lineWidth = 10; ctx.stroke(); ctx.restore(); } }); }
        if (Math.random() < 0.6) w3.particles.burst('spark', en.x, en.y - 30, 2, { colors: [CAT_L, CAT, WHITE], speed: 1.5 });
      },
      end(w3, en) {
        en.sxMul = en.syMul = 1;
        hitCircle(w3, en, en.x, en.y, P.r, en.dmg(P.waveDmg), { team: 'enemy', color: CAT, knockback: 300 });
        catBurst(w3, en.x, en.y, P.r); if (w3.shake) w3.shake(9, 0.18); sfx(w3, 'explosion', en.x, { vol: 0.4, pitch: 0.9 }); go(w3);
      },
      cancel(w3, en) { en.sxMul = en.syMul = 1; } });
  };
  go(w);
}
/** A soft round shock wave: a filled glow and a ring, no sharp edges. */
function catBurst(w, x, y, r) {
  const life = 0.42;
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), al = 1 - u, R = r * (0.3 + 0.8 * u);
    ctx.save(); ctx.translate(x, y - 10); ctx.scale(1, 0.55);
    const G = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R); G.addColorStop(0, rgba(CAT_L, 0.75 * al)); G.addColorStop(0.7, rgba(CAT, 0.55 * al)); G.addColorStop(1, rgba(CAT_D, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(CAT_D, 0.85 * al); ctx.lineWidth = 10 * al + 2; ctx.stroke(); ctx.strokeStyle = rgba(WHITE, al); ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  } });
  w.particles.burst('spark', x, y - 20, 14, { colors: [WHITE, CAT_L, CAT], speed: 2.2 });
}
/** Whirls the fork all around it for a few seconds, each cut another colour, drifting after the nearest hero. Keep out of the ring or dash. */
export function catSlash(w, e, t) {
  const P = e.def.attacks.slash; e.mem.slashCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[4]);
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 1.5 });
  const total = P.cast + P.time;
  spawnEffect(w, { x: e.x, y: e.y, life: total, ground(ef, ctx) {
    const k = Math.min(1, ef.t / 0.2, (total - ef.t) / 0.15), a = ef.t * 4;
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, 0.58); ctx.globalAlpha = k;
    ctx.fillStyle = rgba(WHITE, 0.14); ctx.beginPath(); ctx.arc(0, 0, P.r, 0, TAU); ctx.fill();
    ctx.lineCap = 'round'; ctx.lineWidth = 7; ARROW_C.forEach((c, i) => { const s0 = a + (i / 7) * TAU; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(0, 0, P.r, s0, s0 + (TAU / 7) * 0.84); ctx.stroke(); });
    ctx.restore();
  } });
  e.startAction({ windup: P.cast, pose: 2, active: P.time, recover: 0.45, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, ARROW_C[Math.floor(k * 6.9)], 'spark'); },
    strike(w2, en) { en.mem.csT = 0; en.mem.csN = 0; },
    during(w2, en, dt) {
      const m = en.mem, L = w2.alivePlayers(); m.csT -= dt;
      let near = null, D = 1e9; for (const q of L) { const d = Math.hypot(q.x - en.x, q.y - en.y); if (d < D) { D = d; near = q; } }
      if (near && D > 30) { const v = P.chase * dt / D; en.x += (near.x - en.x) * v; en.y += (near.y - en.y) * v; en.moving = true; if (w2.clampToArena) w2.clampToArena(en); }
      if (m.csT > 0) return;
      m.csT = P.tick; const k = m.csN++, c = ARROW_C[k % ARROW_C.length], a = k * 2.2;
      en.facing = k % 2 ? 1 : -1;
      hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', color: c, knockback: 70 });
      swingArc(w2, en.x, en.y, a, P.r * 0.9, c); swingArc(w2, en.x, en.y, a + Math.PI, P.r * 0.75, ARROW_C[(k + 3) % ARROW_C.length]);
      w2.particles.burst('spark', en.x + Math.cos(a) * P.r * 0.7, en.y + Math.sin(a) * P.r * 0.4 - 50, 4, { colors: [WHITE, c], speed: 1.6 });
      if (k % 2) sfx(w2, 'dash', en.x, { vol: 0.32, pitch: 1.5 + (k % 5) * 0.12 });
    } });
}
/** A cat's jump onto a hero. */
export function catPounce(w, e, t) {
  const P = e.def.attacks.pounce, q = pick(e, t), F = field(w, e, 3000), tx = Math.max(F.x1, Math.min(F.x2, q.x)), ty = Math.max(F.y1, Math.min(F.y2, q.y)), x0 = e.x, y0 = e.y, wu = P.crouch + P.air, cu = P.crouch / wu;
  e.mem.pounceCd = P.cd; e.faceTo(q);
  landMark(w, tx, ty, P.r, wu);
  e.startAction({ windup: wu, tel: w.fx.telegraphCircle(tx, ty, P.r, wu, { color: CAT, alpha: 0.2, light: false }), pose: 2, active: 0.15, recover: 0.5,
    windupTick(w2, en, dt, k) { if (k < cu) { en.syMul = 1 - 0.25 * (k / cu); en.sxMul = 1 + 0.12 * (k / cu); return; } const p = (k - cu) / (1 - cu); en.syMul = 1.05; en.sxMul = 0.97; en.x = x0 + (tx - x0) * p; en.y = y0 + (ty - y0) * p; en.z = Math.sin(p * Math.PI) * P.high; },
    strike(w2, en) { en.x = tx; en.y = ty; en.z = 0; en.syMul = en.sxMul = 1; if (w2.clampToArena) w2.clampToArena(en); hitCircle(w2, en, tx, ty, P.r, en.dmg(P.dmg), { team: 'enemy', color: CAT, knockback: 240, heavy: true }); catBurst(w2, tx, ty, P.r); if (w2.shake) w2.shake(9, 0.16); sfx(w2, 'explosion', tx, { vol: 0.4, pitch: 1.1 }); },
    cancel(w2, en) { en.z = 0; en.syMul = en.sxMul = 1; } });
}
/** Balls of glowing yarn lobbed around a hero. */
export function catYarn(w, e, t) {
  const P = e.def.attacks.yarn; e.mem.yarnCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[6]);
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.45, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, CAT, 'spark'); },
    strike(w2, en) {
      const q = pick(en, t), F = field(w2, en, 3000), n = more(en, P.n), x0 = en.x, y0 = en.y - en.drawH * 0.6;
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, TAU), d = i ? P.spread * rng.range(0.4, 1) : 0, x = Math.max(F.x1, Math.min(F.x2, q.x + Math.cos(a) * d)), y = Math.max(F.y1, Math.min(F.y2, q.y + Math.sin(a) * d * 0.6)), fly = P.fly + i * 0.1, c = ARROW_C[(i * 2) % ARROW_C.length];
        landMark(w2, x, y, P.r, fly);
        spawnEffect(w2, { x, y, life: fly + 0.03, topLayer: true,
          update(ef, w3) { if (ef.t < fly || ef.go) return; ef.go = true; if (en._killed) return; hitCircle(w3, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', color: c, knockback: 90 }); RAINBOW.forEach((rc, k) => w3.fx.ring(x, y, 8 + k * 4, P.r * (0.5 + k * 0.1), rc, 0.28, 6)); w3.particles.burst('spark', x, y - 14, 12, { colors: [WHITE, c], speed: 2 }); sfx(w3, 'portal', x, { vol: 0.25, pitch: 1.6 }); },
          top(ef, ctx) {
            const u = Math.min(1, ef.t / fly), X = x0 + (x - x0) * u, Y = y0 + (y - y0) * u - Math.sin(u * Math.PI) * 230, R = 22;
            ctx.save(); ctx.translate(X, Y);
            const H = ctx.createRadialGradient(0, 0, 4, 0, 0, R * 1.9); H.addColorStop(0, rgba(c, 0.5)); H.addColorStop(1, rgba(c, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(0, 0, R * 1.9, 0, TAU); ctx.fill();
            ctx.rotate(ef.t * 7); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
            ctx.strokeStyle = rgba(WHITE, 0.8); ctx.lineWidth = 2.5; for (const q0 of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.ellipse(0, 0, R * 0.92, R * (0.35 + Math.abs(q0)), q0 * 2, 0, TAU); ctx.stroke(); }
            ctx.restore();
          } });
      }
    } });
}
// ---- NB_39 the gorilla: the user's moves (user 2026-11-04: "โจมตีด้วย ก้อนหิน ใหญ่ วาดใหม่ เรืองแสงสวยๆ ทุ่มหินปาหินโยนหิน / กระโดดทุบ"): gorThrow, gorHurl, gorRoll, gorLeap; gorBeat is the move I chose for it. The rocks are new art: assets/img/fx/nb_rock_0..2 (assets/src/new_bosses/skills/cut_rock.py).
const ROCK_GOLD = '#ffc23f', ROCK_HOT = '#ff8a2a';
/** A rock sprite, centred, with a soft gold glow behind it. */
function drawRock(ctx, i, x, y, S, rot) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const G = ctx.createRadialGradient(x, y, S * 0.2, x, y, S * 0.85); G.addColorStop(0, rgba(ROCK_GOLD, 0.55)); G.addColorStop(1, rgba(ROCK_HOT, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(x, y, S * 0.85, 0, TAU); ctx.fill(); ctx.restore();
  drawSprite(ctx, 'fx/nb_rock_' + i, x, y, { ax: 0.5, ay: 0.5, h: S, rot, raw: true });
}
/** Where a rock lands: a burst of gold light, glowing cracks, sparks. No flying polygons. */
function rockImpact(w, x, y, r, cracks) {
  catBurstGold(w, x, y, r);
  for (let i = 0; i < cracks; i++) crackLine(w, x, y, (i / cracks) * TAU + rng.range(0, 0.5), r * 1.25, 38, 2.4, 0.14);
  w.particles.burst('spark', x, y - 24, 22, { colors: [WHITE, ROCK_GOLD, ROCK_HOT], speed: 2.6 });
}
function catBurstGold(w, x, y, r) {
  const life = 0.46;
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), al = 1 - u, R = r * (0.3 + 0.85 * u);
    ctx.save(); ctx.translate(x, y - 8); ctx.scale(1, 0.56);
    const G = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R); G.addColorStop(0, rgba(WHITE, 0.85 * al)); G.addColorStop(0.35, rgba(ROCK_GOLD, 0.75 * al)); G.addColorStop(0.8, rgba(ROCK_HOT, 0.45 * al)); G.addColorStop(1, rgba(ROCK_HOT, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(DEEP, 0.8 * al); ctx.lineWidth = 9 * al + 2; ctx.stroke(); ctx.strokeStyle = rgba(WHITE, al); ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  } });
}
/** One rock in a high arc from the gorilla's hands onto a marked spot. */
function lobRock(w, e, x, y, o) {
  const x0 = e.x, y0 = e.y - e.drawH * 0.85, spin = (rng.chance(0.5) ? 1 : -1) * rng.range(3, 6), kind = o.kind == null ? rng.int(0, 2) : o.kind;
  landMark(w, x, y, o.r, o.fly);
  spawnEffect(w, { x, y, life: o.fly + 0.03, topLayer: true,
    update(ef, w2) {
      if (ef.t < o.fly || ef.go) return; ef.go = true; if (e._killed) return;
      hitCircle(w2, e, x, y, o.r, e.dmg(o.dmg), { team: 'enemy', knockback: o.big ? 300 : 200, heavy: true, stun: o.stun, color: ROCK_GOLD });
      rockImpact(w2, x, y, o.r, o.cracks || 4); if (w2.shake) w2.shake(o.big ? 24 : 9, o.big ? 0.5 : 0.18); if (o.big && w2.hitstop) w2.hitstop(0.08);
      sfx(w2, 'explosion', x, { vol: o.big ? 1 : 0.5, pitch: o.big ? 0.55 : 0.9 });
    },
    top(ef, ctx) { const u = Math.min(1, ef.t / o.fly), X = x0 + (x - x0) * u, Y = y0 + (y - y0) * u - Math.sin(u * Math.PI) * (o.big ? 560 : 330); drawRock(ctx, kind, X, Y - o.size * 0.3 * (1 - u), o.size, ef.t * spin); } });
}
/** Rock after rock thrown at where the heroes are. */
export function gorThrow(w, e, t) {
  const P = e.def.attacks.throw, n = more(e, P.n); e.mem.throwCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ROCK_GOLD);
  e.startAction({ windup: P.cast, pose: 2, active: n * P.gap + 0.05, recover: 0.45,
    strike(w2, en) { en.mem.grN = 0; en.mem.grT = 0; },
    during(w2, en, dt) {
      const m = en.mem; m.grT -= dt; if (m.grT > 0 || m.grN >= n) return;
      m.grT = P.gap; const k = m.grN++, L = w2.alivePlayers(); if (!L.length) return;
      const q = L[k % L.length], F = field(w2, en, 3000); en.faceTo(q);
      lobRock(w2, en, Math.max(F.x1, Math.min(F.x2, q.x + (q.vx || 0) * 0.35)), Math.max(F.y1, Math.min(F.y2, q.y + (q.vy || 0) * 0.35)), { r: P.r, fly: P.fly, dmg: P.dmg, stun: P.stun, size: P.size });
      sfx(w2, 'dash', en.x, { vol: 0.45, pitch: 0.8 });
    } });
}
/** Holds a huge rock high over its head, then hurls it: a wide mark, a long warning, a very heavy hit. */
export function gorHurl(w, e, t) {
  const P = e.def.attacks.hurl, q = pick(e, t); e.mem.hurlCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ROCK_HOT);
  sfx(w, 'boss_roar', e.x, { vol: 0.7, pitch: 0.7 });
  const held = spawnEffect(w, { x: e.x, y: e.y, life: P.cast, topLayer: true, update(ef) { ef.x = e.x; ef.y = e.y; }, top(ef, ctx) { const k = Math.min(1, ef.t / 0.3); drawRock(ctx, 2, e.x, e.y - e.drawH - P.size * 0.34, P.size * (0.5 + 0.5 * k), Math.sin(ef.t * 5) * 0.05); } });
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.8, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, ROCK_GOLD, 'spark'); en.faceTo(q); },
    strike(w2, en) { const F = field(w2, en, 3000); lobRock(w2, en, Math.max(F.x1, Math.min(F.x2, q.x)), Math.max(F.y1, Math.min(F.y2, q.y)), { r: P.r, fly: P.fly, dmg: P.dmg, stun: P.stun, size: P.size, big: true, kind: 2, cracks: P.cracks }); sfx(w2, 'dash', en.x, { vol: 0.8, pitch: 0.5 }); },
    cancel() { if (held) held.life = 0; } });
}
/** Bowls rocks along the ground: they roll fast and bounce off the edges of the field. */
export function gorRoll(w, e, t) {
  const P = e.def.attacks.roll, q = pick(e, t), a0 = e.angleTo(q); e.mem.rollCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ROCK_GOLD);
  e.startAction({ windup: P.cast, tel: w.fx.telegraphLine(e.x, e.y, e.x + Math.cos(a0) * 900, e.y + Math.sin(a0) * 900, P.r * 2, P.cast, { color: ROCK_GOLD, alpha: 0.24, light: false }), pose: 2, active: 0.15, recover: 0.45,
    strike(w2, en) {
      const F = field(w2, en, 3000), n = more(en, P.n), mid = (n - 1) / 2;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i - mid) * P.spread, s = { x: en.x + Math.cos(a) * 80, y: en.y + Math.sin(a) * 50, vx: Math.cos(a) * P.speed, vy: Math.sin(a) * P.speed * 0.72, next: new Map(), kind: i % 3 };
        spawnEffect(w2, { x: s.x, y: s.y, life: P.life, topLayer: true,
          update(ef, w3, dt) {
            if (en._killed) { ef.life = 0; return; }
            s.x += s.vx * dt; s.y += s.vy * dt; let b = false;
            if (s.x < F.x1) { s.x = F.x1; s.vx = Math.abs(s.vx); b = true; } else if (s.x > F.x2) { s.x = F.x2; s.vx = -Math.abs(s.vx); b = true; }
            if (s.y < F.y1) { s.y = F.y1; s.vy = Math.abs(s.vy); b = true; } else if (s.y > F.y2) { s.y = F.y2; s.vy = -Math.abs(s.vy); b = true; }
            ef.x = s.x; ef.y = s.y;
            if (b) { catBurstGold(w3, s.x, s.y, 90); if (w3.shake) w3.shake(4, 0.08); sfx(w3, 'explosion', s.x, { vol: 0.2, pitch: 1.3 }); }
            if (Math.random() < 0.5) w3.particles.burst('spark', s.x, s.y - 8, 1, { colors: [ROCK_GOLD, ROCK_HOT], speed: 1 });
            for (const h2 of w3.alivePlayers()) { if (Math.hypot(h2.x - s.x, (h2.y - s.y) * 1.5) > P.r + (h2.r || 0) || (s.next.get(h2) || 0) > ef.t) continue; s.next.set(h2, ef.t + P.hitGap); dealDamage(w3, h2, en.dmg(P.dmg), { source: en, team: 'enemy', color: ROCK_GOLD, knockback: 240, heavy: true, aoe: true }); }
          },
          ground(ef, ctx) { ctx.save(); ctx.fillStyle = rgba(ROCK_HOT, 0.3); ctx.beginPath(); ctx.ellipse(s.x, s.y, P.r * 1.1, P.r * 0.44, 0, 0, TAU); ctx.fill(); ctx.restore(); },
          top(ef, ctx) { drawRock(ctx, s.kind, s.x, s.y - P.size * 0.42, P.size, ef.t * (s.vx >= 0 ? 7 : -7)); } });
      }
      sfx(w2, 'dash', en.x, { vol: 0.7, pitch: 0.6 });
    } });
}
/** Jumps high and comes down with both fists. */
export function gorLeap(w, e, t) {
  const P = e.def.attacks.leap, q = pick(e, t), F = field(w, e, 3000), tx = Math.max(F.x1, Math.min(F.x2, q.x)), ty = Math.max(F.y1, Math.min(F.y2, q.y)), x0 = e.x, y0 = e.y, wu = P.crouch + P.air, cu = P.crouch / wu;
  e.mem.leapCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ROCK_HOT);
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 0.8 });
  landMark(w, tx, ty, P.r, wu);
  e.startAction({ windup: wu, tel: w.fx.telegraphCircle(tx, ty, P.r, wu, { color: ROCK_GOLD, alpha: 0.18, light: false }), pose: 2, active: 0.2, recover: 0.75,
    windupTick(w2, en, dt, k) { if (k < cu) { en.syMul = 1 - 0.26 * (k / cu); en.sxMul = 1 + 0.12 * (k / cu); return; } const p = (k - cu) / (1 - cu); en.syMul = 1.05; en.sxMul = 0.96; en.x = x0 + (tx - x0) * p; en.y = y0 + (ty - y0) * p; en.z = Math.sin(p * Math.PI) * P.high; en.untargetable = en.z > 150; },
    strike(w2, en) { en.x = tx; en.y = ty; en.z = 0; en.syMul = 0.8; en.sxMul = 1.16; en.untargetable = false; if (w2.clampToArena) w2.clampToArena(en); hitCircle(w2, en, tx, ty, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 300, heavy: true, stun: P.stun, color: ROCK_GOLD }); rockImpact(w2, tx, ty, P.r, P.cracks); if (w2.shake) w2.shake(22, 0.45); if (w2.hitstop) w2.hitstop(0.07); sfx(w2, 'explosion', tx, { vol: 0.9, pitch: 0.6 }); },
    end(w2, en) { en.syMul = en.sxMul = 1; },
    cancel(w2, en) { en.z = 0; en.untargetable = false; en.syMul = en.sxMul = 1; } });
}
/** Beats its chest: a ring of force throws everyone near away. */
export function gorBeat(w, e, t) {
  const P = e.def.attacks.beat; e.mem.beatCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ROCK_GOLD);
  sfx(w, 'boss_roar', e.x, { vol: 0.8, pitch: 0.65 }); landMark(w, e.x, e.y, P.r, P.time);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(e.x, e.y, P.r, P.time, { color: ROCK_GOLD, alpha: 0.18, light: false, follow: e }), pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: P.knock, color: ROCK_GOLD }); catBurstGold(w2, en.x, en.y, P.r); if (w2.shake) w2.shake(10, 0.2); } });
}
// ---- NB_52 the ice bear: the user's moves (user 2026-11-04: "ปาขวานเรืองแสงทั่วๆ สกิลน้ำแข็งพุ่งเสียบ เรืองแสงสวยๆ"): iceAxes and iceSpikes; iceNova and iceShards are the moves I chose for it.
const ICE_L = '#d8f6ff', ICE_M = '#6fd0ff', ICE_D = '#1d6fc0', ICE_PAL = ['#a8e4ff', '#6fd0ff', '#d8f6ff', '#8fb8ff', '#bff4ff'];
/** Axes of ice thrown out in a ring, then a second ring turned half a step: they all fly back to him. Stand in the gaps. */
export function iceAxes(w, e, t) {
  const P = Object.assign({}, e.def.attacks.axes, { pal: ICE_PAL }), rounds = more(e, P.rounds), a0 = rng.range(0, TAU); e.mem.axesCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ICE_L);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.1 });
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, ICE_M, 'frost'); },
    strike(w2, en) { en.mem.iaN = 0; en.mem.iaT = 0; },
    during(w2, en, dt) {
      const m = en.mem; m.iaT -= dt; if (m.iaT > 0 || m.iaN >= rounds) return;
      m.iaT = P.gap; const k = m.iaN++, F = field(w2, en, 3000);
      for (let i = 0; i < P.n; i++) { const a = a0 + ((i + k * 0.5) / P.n) * TAU; throwAxe(w2, en, P, Math.max(F.x1, Math.min(F.x2, en.x + Math.cos(a) * P.dist)), Math.max(F.y1, Math.min(F.y2, en.y + Math.sin(a) * P.dist * 0.72))); }
      w2.fx.ring(en.x, en.y, 30, 200, ICE_M, 0.35, 8); sfx(w2, 'dash', en.x, { vol: 0.6, pitch: 0.95 });
    } });
}
/** A cluster of see-through crystal (art: assets/img/fx/nb_ice_0..2, assets/src/new_bosses/skills/cut_ice.py) that shoots out of the ground, shines and melts away. */
function iceSpear(w, x, y, H) {
  const life = 0.85, i = rng.int(0, 2), flip = rng.chance(0.5) ? -1 : 1, sd = Math.random() * 9;
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), rise = u < 0.13 ? (u / 0.13) * (2 - u / 0.13) : 1, fade = u > 0.68 ? (1 - u) / 0.32 : 1, shine = 0.22 + 0.2 * Math.sin(ef.t * 14 + sd), h = H * rise;
    ctx.save(); ctx.translate(x, y);
    const G = ctx.createRadialGradient(0, -h * 0.4, 2, 0, -h * 0.4, H * 0.68); G.addColorStop(0, rgba(ICE_M, 0.55 * fade)); G.addColorStop(1, rgba(ICE_M, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, -h * 0.4, H * 0.68, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(ICE_L, 0.6 * fade); ctx.beginPath(); ctx.ellipse(0, 0, H * 0.36, H * 0.1, 0, 0, TAU); ctx.fill();
    ctx.scale(flip, rise); ctx.globalAlpha = fade;
    drawSprite(ctx, 'fx/nb_ice_' + i, 0, 6, { ax: 0.5, ay: 1, h: H, raw: true });
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade * (u < 0.2 ? 0.8 : shine);
    drawSprite(ctx, 'fx/nb_ice_' + i, 0, 6, { ax: 0.5, ay: 1, h: H, raw: true });
    ctx.restore();
  } });
}
/** Lines of ice run along the ground at each hero, spear after spear, each marked first. A hit holds the hero for a moment. */
export function iceSpikes(w, e, t) {
  const P = e.def.attacks.spikes; e.mem.spikesCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ICE_L);
  sfx(w, 'ice', e.x, { vol: 0.7, pitch: 0.6 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.2, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, ICE_M, 'frost'); },
    strike(w2, en) {
      const L = w2.alivePlayers().slice(0, more(en, P.rows)), F = field(w2, en, 3000), X = en.x, Y = en.y;
      L.forEach((q, r) => {
        const a = Math.atan2(q.y - Y, q.x - X), d = Math.hypot(q.x - X, q.y - Y), n = Math.max(P.n, Math.ceil((d + 120) / P.step));
        for (let i = 0; i < n; i++) {
          const dist = (i + 1) * P.step, x = Math.max(F.x1, Math.min(F.x2, X + Math.cos(a) * dist)), y = Math.max(F.y1, Math.min(F.y2, Y + Math.sin(a) * dist)), wait = i * P.gap + r * 0.05, T = wait + P.tel;
          spawnEffect(w2, { x, y, life: T + 0.05, update(ef, w3) {
            if (ef.t >= wait && !ef.m) { ef.m = true; if (!en._killed) iceMark(w3, x, y, P.r, P.tel); }
            if (ef.t >= T && !ef.go) { ef.go = true; if (en._killed) return; hitCircle(w3, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'ice', color: ICE_M, stun: P.stun, knockback: 40 }); iceSpear(w3, x, y, 180 + (i % 3) * 35); if (i % 2 === 0) w3.particles.burst('spark', x, y - 40, 7, { colors: [WHITE, ICE_L, ICE_M], speed: 1.8 }); if (i % 3 === 0) sfx(w3, 'ice', x, { vol: 0.3, pitch: 1.4 }); }
          } });
        }
      });
    } });
}
function iceMark(w, x, y, r, time, [fill, edge, core] = [ICE_M, ICE_D, ICE_L]) {
  spawnEffect(w, { x, y, life: time, ground(ef, ctx) {
    const u = Math.min(1, ef.t / time);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.55);
    ctx.fillStyle = rgba(fill, 0.16 + 0.22 * u); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(edge, 0.9); ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = core; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  } });
}
/** A burst of freezing air around it: slows everyone it reaches. */
export function iceNova(w, e, t) {
  const P = e.def.attacks.nova; e.mem.novaCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ICE_L);
  iceMark(w, e.x, e.y, P.r, P.time);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(e.x, e.y, P.r, P.time, { color: ICE_M, alpha: 0.18, light: false, follow: e }), pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'ice', knockback: 200, slow: P.slow, color: ICE_M }); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, d = P.r * 0.72; iceSpear(w2, en.x + Math.cos(a) * d, en.y + Math.sin(a) * d * 0.58, 175); } sfx(w2, 'ice', en.x, { vol: 0.7, pitch: 0.8 }); if (w2.shake) w2.shake(7, 0.14); } });
}
/** Three long shards of ice shot at a hero: lanes shown first. */
export function iceShards(w, e, t) {
  const P = e.def.attacks.shards, q = pick(e, t), a0 = e.angleTo(q), X = e.x, Y = e.y, n = more(e, P.n), mid = (n - 1) / 2; e.mem.shardsCd = P.cd; e.faceTo(q);
  const lanes = []; for (let i = 0; i < n; i++) { const a = a0 + (i - mid) * P.spread; lanes.push([a, X + Math.cos(a) * P.len, Y + Math.sin(a) * P.len]); }
  const tels = lanes.map(([, x1, y1]) => w.fx.telegraphLine(X, Y, x1, y1, P.width, P.cast, { color: ICE_M, alpha: 0.28, light: false }));
  e.startAction({ windup: P.cast, tels, pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { for (const [a, x1, y1] of lanes) { hitLine(w2, en, X, Y, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', kind: 'ice', color: ICE_M, knockback: 80, slow: { amt: 0.25, dur: 1.2 } }); thrustBeam(w2, X, Y, a, P.len, P.width * 1.2, [ICE_D, ICE_M, ICE_L]); } sfx(w2, 'ice', X, { vol: 0.6, pitch: 1.3 }); } });
}
// ---- Critical cuts, shared by NB_55 and NB_61: a thin bright slash and a CRITICAL! tag on a hit. crit: true = a sure Critical (no block, no miss).
function critSlash(w, x, y, a, L, W, [dark, mid, light]) {
  const life = 0.24, c = Math.cos(a), s = Math.sin(a);
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), k = Math.min(1, u * 4), al = 1 - u * u, H = W * (1 - u * 0.6);
    const lens = (m, col) => { const h = H * m, l = L * k * (0.5 + 0.5 * m); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.quadraticCurveTo(0, -h, l, 0); ctx.quadraticCurveTo(0, h, -l, 0); ctx.fill(); };
    ctx.save(); ctx.translate(x, y - 60); ctx.transform(c, s * 0.75, -s, c * 0.75, 0, 0);
    lens(1.5, rgba(dark, 0.55 * al)); lens(1, rgba(mid, 0.9 * al)); lens(0.55, rgba(light, al));
    ctx.globalCompositeOperation = 'lighter'; lens(0.22, rgba(WHITE, al));
    ctx.restore();
  } });
}
function critCut(w, en, x, y, r, dmg, a, pal, kb = 50) {
  const L = hitCircle(w, en, x, y, r, en.dmg(dmg), { team: 'enemy', crit: true, knockback: kb, color: pal[1] });
  critSlash(w, x, y, a + rng.range(-0.5, 0.5) + (rng.chance(0.5) ? Math.PI / 2 : 0), r * 1.35, 26, pal);
  if (L.length) { const q = L[0]; if (w.fx.sticker) w.fx.sticker(q.x, q.y - 150, 'CRITICAL!', pal[2]); w.particles.burst('spark', q.x, q.y - 60, 8, { colors: [WHITE, pal[2], pal[1]], speed: 2 }); if (w.shake) w.shake(4, 0.07); }
  sfx(w, 'dash', x, { vol: 0.45, pitch: 1.7 });
  return L;
}
/** A band of light behind a running boss. */
function runTrail(w, en, time, [dark, mid, light]) {
  const pts = [];
  spawnEffect(w, { x: en.x, y: en.y, life: time + 0.3, topLayer: true,
    update(ef) { if (ef.t < time && !en._killed) { pts.push([en.x, en.y - en.drawH * 0.4]); if (pts.length > 16) pts.shift(); } else pts.shift(); ef.x = en.x; ef.y = en.y; },
    top(ef, ctx) {
      if (pts.length < 2) return;
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 1; i < pts.length; i++) { const u = i / pts.length; for (const [c, W, A] of [[dark, 64, 0.3], [mid, 34, 0.5], [light, 10, 0.75]]) { ctx.strokeStyle = rgba(c, A * u); ctx.lineWidth = W * u; ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); } }
      ctx.restore();
    } });
}
/** Runs at a hero, follows it, then cuts again and again. */
function critFlurry(w, e, t, P, pal, gapK = 1) {
  const n = more(e, P.n), gap = P.gap * gapK; let q = pick(e, t), cuts = 0, cutT = 0;
  e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, pal[2]);
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 1.7 });
  e.startAction({ windup: P.time * gapK, pose: 2, active: P.maxRun + n * gap + 0.1, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, pal[1], 'spark'); },
    strike(w2, en) { runTrail(w2, en, P.maxRun + n * gap, pal); },
    during(w2, en, dt) {
      if (q.dead || q.downed) { const L = w2.alivePlayers(); if (!L.length) return true; q = L[0]; }
      const a = en.angleTo(q), d = en.distTo(q); en.faceTo(q);
      if (!cuts && d > P.reach) { const v = Math.min(P.run * dt, d - P.reach + 4); en.x += Math.cos(a) * v; en.y += Math.sin(a) * v; en.moving = true; if (Math.random() < dt * 24) w2.particles.burst('spark', en.x, en.y - en.drawH * 0.4, 1, { colors: pal, speed: 1.2 }); return; }
      en.moving = false; cutT -= dt; if (cutT > 0) return;
      cutT = gap; cuts++;
      if (d > P.reach) { const v = Math.min(70, d - P.reach); en.x += Math.cos(a) * v; en.y += Math.sin(a) * v; }
      critCut(w2, en, en.x + Math.cos(a) * P.reach, en.y + Math.sin(a) * P.reach * 0.62, P.r, P.dmg, a, pal);
      return cuts >= n;
    } });
}
// ---- NB_55 the raccoon: the user's moves (user 2026-11-04: "ปล่อยควันพิษสีเขียววงกว้างทำให้ติดพิษ ฟัน critical รวดเร็วรุนแรง"): coonSmoke and coonCrit; coonBombs and coonTail are the moves I chose for it.
const POISON = '#7dff5a', POISON_PAL = ['#1f7a3a', '#5fe05a', '#d8ff8a'];
const PUFF = {};
function puff(col, A) {
  const k = col + A; if (PUFF[k]) return PUFF[k];
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), G = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  G.addColorStop(0, rgba(col, A)); G.addColorStop(0.55, rgba(col, A * 0.6)); G.addColorStop(1, rgba(col, 0)); x.fillStyle = G; x.fillRect(0, 0, 128, 128);
  return (PUFF[k] = c);
}
/** A slow rolling cloud of glowing green smoke. Everyone inside takes a little damage and the poison climbs a level on each tick. */
function poisonCloud(w, e, x, y, P) {
  const F = field(w, e, 4000), n = Math.round(P.r / 8), S = 0.56, puffs = [], motes = [];
  glowMotes(w, x, y, P.r, P.life, ICE_MIST, { n: Math.round(P.r / 9) + 6, ice: true, H: 150 });
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()); puffs.push([a, d, rng.range(0.42, 0.68) * P.r, Math.random() * TAU, rng.range(0.25, 0.6)]); }
  for (let i = 0; i < n * 1.4; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()); motes.push([Math.cos(a) * d * P.r, Math.sin(a) * d * P.r * S, Math.random() * TAU, rng.range(1.5, 3.6)]); }
  spawnEffect(w, { x, y, life: P.life, topLayer: true,
    update(ef, w2) {
      if (e._killed) { ef.life = Math.min(ef.life, ef.t + 0.5); return; }
      if (ef.t < 0.3 || ef.t < (ef.hitAt || 0)) return;
      ef.hitAt = ef.t + P.tick;
      for (const q of w2.alivePlayers()) { if (Math.hypot(q.x - x, (q.y - y) / S) > P.r) continue; dealDamage(w2, q, e.dmg(P.dmg), { source: e, team: 'enemy', kind: 'poison', dmgType: 'magic', color: POISON, aoe: true, knockback: 0 }); addEffect(q, 'poison', e); w2.particles.burst('spark', q.x, q.y - 70, 3, { colors: [POISON, '#d8ff8a'], speed: 1 }); }
    },
    ground(ef, ctx) {
      const g = Math.min(1, ef.t / 0.55), fade = Math.min(1, (P.life - ef.t) / 0.8), R = P.r * g;
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(x, y); ctx.scale(1, S);
      const G = ctx.createRadialGradient(0, 0, R * 0.3, 0, 0, R); G.addColorStop(0, rgba('#1f7a3a', 0.2)); G.addColorStop(0.8, rgba('#2f9a48', 0.14)); G.addColorStop(1, rgba(POISON, 0.3)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#1f7a3a', 0.55); ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = rgba('#d8ff8a', 0.7); ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    },
    top(ef, ctx) {
      const g = Math.min(1, ef.t / 0.55), fade = Math.min(1, (P.life - ef.t) / 0.8, ef.t / 0.2), body = puff('#2fae52', 0.9), glow = puff('#b6ff6a', 0.8);
      ctx.save(); ctx.globalAlpha = 1;
      for (const [a0, d, Z, ph, sp] of puffs) {
        const a = a0 + ef.t * sp * 0.25, px = x + Math.cos(a) * d * P.r * g + Math.sin(ef.t * sp + ph) * 22, py = Math.max(F.y1 - 110, y + Math.sin(a) * d * P.r * S * g - 34 + Math.cos(ef.t * sp + ph) * 12), R = Z * (0.8 + 0.2 * Math.sin(ef.t * 1.4 + ph)) * g;
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.28 * fade; ctx.drawImage(body, px - R, py - R, R * 2, R * 2);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.2 * fade; ctx.drawImage(glow, px - R * 0.5, py - R * 0.62, R, R);
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const [mx, my, ph, Z] of motes) { const v = 0.5 + 0.5 * Math.sin(ef.t * 2.6 + ph); ctx.globalAlpha = fade * v * 0.9; ctx.fillStyle = '#d8ff8a'; ctx.beginPath(); ctx.arc(x + mx * g, y + my * g - 26 - ((ef.t * 28 + ph * 20) % 90), Z, 0, TAU); ctx.fill(); }
      ctx.restore();
    } });
}
/** A small ring of poison smoke under each hero's feet; step out of it. Phase 2: a second ring beside each. */
export function coonSmoke(w, e, t) {
  const P = e.def.attacks.smoke; e.mem.smokeCd = P.cd; e.faceTo(pick(e, t)); dress(w, e, P.cast + 0.5, POISON_PAL, true);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, POISON);
  sfx(w, 'portal', e.x, { vol: 0.5, pitch: 0.6 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, POISON, 'spark'); },
    strike(w2, en) { for (const q of w2.alivePlayers()) { poisonCloud(w2, en, q.x, q.y, P); if (en.phase === 2) poisonCloud(w2, en, q.x + rng.range(-220, 220), q.y + rng.range(-70, 70), P); } sfx(w2, 'explosion', en.x, { vol: 0.35, pitch: 0.7 }); } });
}
export function coonCrit(w, e, t) { const P = e.def.attacks.crit; e.mem.critCd = P.cd; dress(w, e, more(e, P.n) * P.gap + 1, POISON_PAL, true); critFlurry(w, e, t, P, POISON_PAL); }
/** Pouches of poison thrown at every hero: each bursts where it lands and leaves a small cloud. */
export function coonBombs(w, e, t) {
  const P = e.def.attacks.bombs; e.mem.bombsCd = P.cd; e.faceTo(pick(e, t)); dress(w, e, P.cast + 0.6, POISON_PAL, true);
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, POISON, 'spark'); },
    strike(w2, en) {
      const X = en.x, Y = en.y - 90;
      for (const q of w2.alivePlayers()) {
        const x = q.x, y = q.y; iceMark(w2, x, y, P.r, P.flight, ['#5fe05a', '#1f7a3a', '#d8ff8a']);
        spawnEffect(w2, { x: X, y: Y, life: P.flight + 0.02, topLayer: true,
          update(ef, w3) { if (ef.t >= P.flight && !ef.go) { ef.go = true; if (en._killed) return; hitCircle(w3, en, x, y, P.r, en.dmg(P.burst), { team: 'enemy', kind: 'poison', dmgType: 'magic', color: POISON, knockback: 60 }); poisonCloud(w3, en, x, y, P); lightBurst(w3, x, y, P.r * 0.8, POISON_PAL, { rays: 6 }); shards(w3, x, y, 7, FROST_PAL, { R: 18, speed: 340 }); sfx(w3, 'explosion', x, { vol: 0.25, pitch: 1.4 }); } },
          top(ef, ctx) { const u = Math.min(1, ef.t / P.flight), px = X + (x - X) * u, py = Y + (y - 30 - Y) * u - Math.sin(u * Math.PI) * 220; const H = ctx.createRadialGradient(px, py, 3, px, py, 38); H.addColorStop(0, rgba(POISON, 0.75)); H.addColorStop(1, rgba(POISON, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(px, py, 38, 0, TAU); ctx.fill(); ctx.fillStyle = '#c98a3a'; ctx.strokeStyle = '#3d2a14'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, 15, 0, TAU); ctx.fill(); ctx.stroke(); } });
      }
      sfx(w2, 'dash', X, { vol: 0.4, pitch: 1.1 });
    } });
}
/** Heroes too close: the big ringed tail sweeps all around it. */
export function coonTail(w, e, t) {
  const P = e.def.attacks.tail; e.mem.tailCd = P.cd; e.faceTo(pick(e, t)); dress(w, e, P.time + 0.5, POISON_PAL, true);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(e.x, e.y, P.r, P.time, { color: POISON, alpha: 0.2, light: false, follow: e }), pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 240, color: POISON }); for (let i = 0; i < 4; i++) swingArc(w2, en.x, en.y, (i / 4) * TAU, P.r, POISON); lightBurst(w2, en.x, en.y, P.r * 0.7, POISON_PAL, { rays: 8 }); shards(w2, en.x, en.y, 9, FROST_PAL, { R: 20, speed: 420 }); sfx(w2, 'dash', en.x, { vol: 0.6, pitch: 0.9 }); } });
}
// ---- NB_61 the black panther: the user's moves (user 2026-11-04: "ฟัน critical รัวๆ และเน้นวิ่งไปฟัน บัฟเพิ่มเร็ว ฟันเร็ว โจมตีเร็ว วาปไปฟันหลังได้"): panRush, panHaste, panWarp; panChain is the move I chose for it.
const SHADOW = '#a56bff', SHADOW_PAL = ['#2a1458', '#a56bff', '#f0dcff'];
const hasteK = (e, f) => (e.mem.hasteT > 0 ? e.def.attacks.haste[f] : 1);
/** The speed buff runs here: feet, cooldowns and the pause between attacks. */
export function panUpdate(w, e, dt) {
  const m = e.mem, H = e.def.attacks.haste, K = m.hasteT > 0 ? H.cdK : 1;
  m.hasteCd -= dt; m.rushCd -= dt * K; m.warpCd -= dt * K; m.chainCd -= dt * K;
  if (m.hasteT > 0) { m.hasteT -= dt; e.atkCd -= dt * (H.cdK - 1); }
  e.speed = e.baseSpeed * (e.phase === 2 ? e.def.phase2.speedMul : 1) * (m.hasteT > 0 ? H.speedK : 1);
}
function shadowAura(w, e, time) {
  const wisps = []; for (let i = 0; i < 16; i++) wisps.push([Math.random() * TAU, rng.range(0.5, 1.1), Math.random(), rng.range(0.7, 1.4)]);
  spawnEffect(w, { x: e.x, y: e.y, life: time, topLayer: true,
    update(ef) { ef.x = e.x; ef.y = e.y; if (e._killed) ef.life = 0; },
    ground(ef, ctx) {
      const fade = Math.min(1, (time - ef.t) / 0.4, ef.t / 0.2), R = e.r * 2.2 * (1 + Math.sin(ef.t * 9) * 0.05);
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(e.x, e.y); ctx.scale(1, 0.5);
      const G = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R); G.addColorStop(0, rgba('#2a1458', 0.75)); G.addColorStop(0.75, rgba(SHADOW, 0.4)); G.addColorStop(1, rgba(SHADOW, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.restore();
    },
    top(ef, ctx) {
      const fade = Math.min(1, (time - ef.t) / 0.4, ef.t / 0.2), H = e.drawH * 1.05;
      ctx.save(); ctx.lineCap = 'round';
      for (const [a, K, ph, sp] of wisps) {
        const u = (ef.t * sp * 0.9 + ph) % 1, x = e.x + Math.cos(a + u * 2) * e.r * K, y = e.y - u * H, al = fade * Math.sin(u * Math.PI);
        ctx.strokeStyle = rgba(SHADOW, 0.75 * al); ctx.lineWidth = 11 * (1 - u) + 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(u * 9) * 8, y - 44); ctx.stroke();
        ctx.strokeStyle = rgba('#f0dcff', 0.9 * al); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(u * 9) * 8, y - 40); ctx.stroke();
      }
      ctx.restore();
    } });
}
export function panHaste(w, e, t) {
  const P = e.def.attacks.haste; e.mem.hasteCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, SHADOW_PAL[2]);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.6 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.1, recover: 0.1, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, SHADOW, 'spark'); },
    strike(w2, en) { en.mem.hasteT = P.time; shadowAura(w2, en, P.time); bloom(w2, en.x, en.chestY(), 110, SHADOW, 9); w2.fx.ring(en.x, en.y, 30, 240, SHADOW, 0.35, 8); } });
}
export function panRush(w, e, t) { const P = e.def.attacks.rush; e.mem.rushCd = P.cd; critFlurry(w, e, t, P, SHADOW_PAL, hasteK(e, 'gapK')); }
function shadowPuff(w, x, y) {
  bloom(w, x, y - 80, 100, SHADOW, 7);
  w.particles.burst('spark', x, y - 70, 14, { colors: ['#2a1458', SHADOW, SHADOW_PAL[2]], speed: 2.2 });
}
/** Vanishes in shadow, comes out behind a hero and cuts it twice: a short mark shows where. */
export function panWarp(w, e, t) {
  const P = e.def.attacks.warp, q = pick(e, t), k = hasteK(e, 'gapK'); e.mem.warpCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, SHADOW_PAL[2]);
  let done = 0, wait = 0, X, Y, a = 0;
  e.startAction({ windup: P.cast * k, pose: 2, active: P.tel * k + P.n * 0.14 + 0.05, recover: 0.35, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, SHADOW, 'spark'); },
    strike(w2, en) {
      const F = field(w2, en, 4000), back = -(q.facing || 1);
      shadowPuff(w2, en.x, en.y);
      en.x = Math.max(F.x1, Math.min(F.x2, q.x + back * P.behind)); en.y = Math.max(F.y1, Math.min(F.y2, q.y)); en.faceTo(q);
      shadowPuff(w2, en.x, en.y); sfx(w2, 'portal', en.x, { vol: 0.5, pitch: 1.6 });
      a = en.angleTo(q); X = q.x; Y = q.y; wait = P.tel * k;
      en.trackTel(w2.fx.telegraphCircle(X, Y, P.r, wait, { color: SHADOW, alpha: 0.3, light: false }));
    },
    during(w2, en, dt) { wait -= dt; if (wait > 0) return; wait = 0.14; done++; critCut(w2, en, X, Y, P.r, P.dmg, a + done * 1.1, SHADOW_PAL, 70); return done >= P.n; } });
}
/** Runs straight through one hero after another, a critical cut on each. */
export function panChain(w, e, t) {
  const P = e.def.attacks.chain, k = hasteK(e, 'gapK'); e.mem.chainCd = P.cd;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, SHADOW_PAL[2]);
  let left = more(e, P.n), i = 0;
  const go = (w2) => {
    const L = w2.alivePlayers(); if (e._killed || left-- <= 0 || !L.length) return;
    const q = L[i++ % L.length], a = e.angleTo(q), pts = [];
    runTrail(w2, e, 0.6, SHADOW_PAL);
    dashAttack(w2, e, q, { toTarget: true, overshoot: P.over, dist: P.dist, speed: P.speed, time: P.time * k, width: e.r * 2 + 30, dmg: P.dmg, kb: 120, color: SHADOW, recover: 0.05, pitch: 1.5, hit: { crit: true, color: SHADOW },
      onHit(w3, en, hit) { for (const h of hit) { critSlash(w3, h.x, h.y, a + 1.2, 150, 26, SHADOW_PAL); if (w3.fx.sticker) w3.fx.sticker(h.x, h.y - 150, 'CRITICAL!', SHADOW_PAL[2]); } },
      end(w3) { go(w3); } });
  };
  go(w);
}
// ---- NB_64 the ram: the user's moves (user 2026-11-04: "หมุนตัวแล้วช๊อดสายฟ้าสีเหลือง มีสกิลปล่อยสำแสงสีทองทั่วๆ /ปล่อยสกิลลูกบอลแสง"): ramSpin, ramBeams, ramOrbs; ramBell is the move I chose for it.
const GOLD_D = '#b86a00', GOLD_M = '#ffd21e', GOLD_L = '#fff4a8', GOLD_PAL = [GOLD_D, GOLD_M, GOLD_L];
function strokeGold(ctx, pts, W, al) {
  const path = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(GOLD_D, 0.55 * al); ctx.lineWidth = W * 2.4; path(); ctx.stroke();
  ctx.strokeStyle = rgba(GOLD_M, al); ctx.lineWidth = W; path(); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, al); ctx.lineWidth = W * 0.35; path(); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
}
function goldBolt(w, x0, y0, x1, y1, W) {
  const life = 0.24, a = zig(x0, y0, x1, y1, 9, 26), b = zig(x0, y0, x1, y1, 9, 34);
  spawnEffect(w, { x: x0, y: y0, life, topLayer: true, top(ef, ctx) { const u = ef.t / life, al = u < 0.5 ? 1 : (1 - u) * 2; ctx.save(); strokeGold(ctx, a, W, al); strokeGold(ctx, b, W * 0.45, al * 0.8); ctx.restore(); } });
}
/** Spins on the spot, sliding after a hero: yellow lightning jumps to everyone in the ring. */
export function ramSpin(w, e, t) {
  const P = e.def.attacks.spin; e.mem.spinCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, GOLD_L);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.2 });
  let flip = 0, tick = 0; const S = 0.55;
  e.startAction({ windup: P.cast, tel: w.fx.telegraphCircle(e.x, e.y, P.R, P.cast, { color: GOLD_M, alpha: 0.28, light: false, follow: e }), pose: 2, active: P.time, recover: 0.6, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, GOLD_M, 'spark'); },
    strike(w2, en) {
      spawnEffect(w2, { x: en.x, y: en.y, life: P.time, topLayer: true,
        update(ef) { ef.x = en.x; ef.y = en.y; if (en._killed || en.action == null) ef.life = 0; ef.jit = (ef.jit || 0) - 1 / 60; if (ef.jit <= 0) { ef.jit = 0.07; ef.pts = []; for (let i = 0; i <= 44; i++) { const a = (i / 44) * TAU, r = P.R + rng.range(-16, 16); ef.pts.push([Math.cos(a) * r, Math.sin(a) * r * S]); } } },
        ground(ef, ctx) { const G = ctx.createRadialGradient(en.x, en.y, 10, en.x, en.y, P.R); G.addColorStop(0, rgba(GOLD_M, 0.28)); G.addColorStop(1, rgba(GOLD_M, 0.05)); ctx.save(); ctx.translate(0, en.y * (1 - S)); ctx.scale(1, S); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(en.x, en.y, P.R, 0, TAU); ctx.fill(); ctx.restore(); },
        top(ef, ctx) { if (!ef.pts) return; ctx.save(); ctx.translate(en.x, en.y); strokeGold(ctx, ef.pts, 4, 0.9); ctx.restore(); } });
    },
    during(w2, en, dt) {
      flip -= dt; tick -= dt; if (flip <= 0) { flip = 0.085; en.facing = -(en.facing || 1); }
      const q = pick(en, t), d = en.distTo(q);
      if (d > 60) { const a = en.angleTo(q), v = P.run * dt; en.x += Math.cos(a) * v; en.y += Math.sin(a) * v; en.moving = true; }
      if (tick > 0) return; tick = P.tick;
      const X = en.x, Y = en.y - en.drawH * 0.45;
      for (let i = 0; i < 3; i++) { const a = rng.range(0, TAU), r = P.R * rng.range(0.55, 1); goldBolt(w2, X, Y, en.x + Math.cos(a) * r, en.y + Math.sin(a) * r * S, 7); }
      for (const h of w2.alivePlayers()) { if (Math.hypot(h.x - en.x, (h.y - en.y) / S) > P.R) continue; dealDamage(w2, h, en.dmg(P.dmg), { source: en, team: 'enemy', kind: 'lightning', color: GOLD_M, aoe: true, knockback: 0, stun: P.stun }); goldBolt(w2, X, Y, h.x, h.y - 55, 11); w2.particles.burst('spark', h.x, h.y - 55, 7, { colors: [WHITE, GOLD_L, GOLD_M], speed: 1.8 }); }
      sfx(w2, 'lightning', en.x, { vol: 0.28, pitch: 1.3 });
    } });
}
/** Rays of gold all around it, three times, turned half a step each time. Stand between the marked lanes. */
export function ramBeams(w, e, t) {
  const P = e.def.attacks.beams, rounds = more(e, P.rounds), a0 = rng.range(0, TAU); e.mem.beamsCd = P.cd; e.faceTo(pick(e, t)); dress(w, e, P.cast + rounds * P.gap + P.tel + 0.7, GOLD_PAL);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, GOLD_L);
  sfx(w, 'portal', e.x, { vol: 0.5, pitch: 1.2 });
  let k = 0, wait = 0;
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + P.tel + 0.1, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, GOLD_M, 'spark'); },
    during(w2, en, dt) {
      wait -= dt; if (wait > 0 || k >= rounds) return;
      wait = P.gap; const X = en.x, Y = en.y, turn = a0 + (k++ * Math.PI) / P.n;
      for (let i = 0; i < P.n; i++) {
        const a = turn + (i / P.n) * TAU, x1 = X + Math.cos(a) * P.len, y1 = Y + Math.sin(a) * P.len * 0.62;
        w2.fx.telegraphLine(X, Y, x1, y1, P.width, P.tel, { color: GOLD_M, alpha: 0.26, light: false });
        spawnEffect(w2, { x: X, y: Y, life: P.tel + 0.05, update(ef, w3) { if (ef.t >= P.tel && !ef.go) { ef.go = true; if (en._killed) return; hitLine(w3, en, X, Y, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', kind: 'holy', dmgType: 'magic', color: GOLD_M, knockback: 70 }); gloryBeam(w3, X, Y, x1, y1, P.width * 1.25, GOLD_PAL); if (i === 0) { glowMotes(w3, X, Y, P.len * 0.6, 1.1, [GOLD_M, GOLD_L], { n: 26, H: 200 }); sfx(w3, 'explosion', X, { vol: 0.3, pitch: 1.7 }); if (w3.shake) w3.shake(5, 0.1); } } } });
      }
    } });
}
/** One ball of light: it flies out, then curves after a hero and bursts. It can be outrun. */
function lightBall(w, e, a, P) {
  let X = e.x, Y = e.y, vx = Math.cos(a) * P.speed * 1.6, vy = Math.sin(a) * P.speed * 1.1, q = null; const sd = Math.random() * 9;
  const burst = (w2, ef) => { ef.life = 0; hitCircle(w2, e, X, Y, P.blast, e.dmg(P.dmg), { team: 'enemy', kind: 'holy', dmgType: 'magic', color: GOLD_M, knockback: 110 }); bloom(w2, X, Y - 55, P.blast, GOLD_M, 10); w2.fx.ring(X, Y, 20, P.blast, GOLD_L, 0.3, 6); sfx(w2, 'explosion', X, { vol: 0.3, pitch: 1.5 }); };
  spawnEffect(w, { x: X, y: Y, life: P.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      const L = w2.alivePlayers(); if (!L.length) { ef.life = 0; return; }
      if (!q || q.dead || q.downed) q = L[rng.int(0, L.length - 1)];
      if (ef.t > 0.55) { const h = Math.atan2(q.y - Y, q.x - X), v = Math.hypot(vx, vy), c = Math.atan2(vy, vx); let dA = h - c; while (dA > Math.PI) dA -= TAU; while (dA < -Math.PI) dA += TAU; const n = c + Math.max(-P.turn * dt, Math.min(P.turn * dt, dA)), s = v + (P.speed - v) * Math.min(1, dt * 2); vx = Math.cos(n) * s; vy = Math.sin(n) * s; }
      X += vx * dt; Y += vy * dt; ef.x = X; ef.y = Y;
      if (Math.random() < dt * 16) w2.particles.burst('spark', X, Y - 55, 1, { colors: [WHITE, GOLD_L, GOLD_M], speed: 0.7 });
      if (ef.t > 0.4 && L.some((h) => Math.hypot(h.x - X, (h.y - Y) * 1.5) < P.R + (h.r || 0))) burst(w2, ef); else if (ef.t >= P.life - 0.03) burst(w2, ef);
    },
    top(ef, ctx) {
      const R = P.R * Math.min(1, ef.t / 0.25) * (1 + Math.sin(ef.t * 8 + sd) * 0.07), y = Y - 55;
      ctx.save();
      const H = ctx.createRadialGradient(X, y, R * 0.5, X, y, R * 2.7); H.addColorStop(0, rgba(GOLD_M, 0.55)); H.addColorStop(1, rgba(GOLD_M, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(X, y, R * 2.7, 0, TAU); ctx.fill();
      const G = ctx.createRadialGradient(X - R * 0.25, y - R * 0.3, R * 0.05, X, y, R); G.addColorStop(0, WHITE); G.addColorStop(0.45, GOLD_L); G.addColorStop(0.85, GOLD_M); G.addColorStop(1, rgba(GOLD_D, 0.95)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(X, y, R, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) { const a = ef.t * 5 + sd + (i * TAU) / 3, ox = Math.cos(a) * R * 1.45, oy = Math.sin(a) * R * 0.55; ctx.fillStyle = rgba(GOLD_L, 0.95); ctx.beginPath(); ctx.arc(X + ox, y + oy, R * 0.14, 0, TAU); ctx.fill(); }
      ctx.restore();
    } });
}
export function ramOrbs(w, e, t) {
  const P = e.def.attacks.orbs, n = more(e, P.n), a0 = rng.range(0, TAU); e.mem.orbsCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, GOLD_L);
  sfx(w, 'portal', e.x, { vol: 0.5, pitch: 1.5 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, GOLD_M, 'spark'); },
    strike(w2, en) { for (let i = 0; i < n; i++) lightBall(w2, en, a0 + (i / n) * TAU, P); bloom(w2, en.x, en.chestY(), 100, GOLD_M, 8); } });
}
/** Heroes too close: the big bell rings, gold waves shove and stun them. */
export function ramBell(w, e, t) {
  const P = e.def.attacks.bell; e.mem.bellCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, GOLD_L);
  iceMark(w, e.x, e.y, P.r, P.time, [GOLD_M, GOLD_D, GOLD_L]);
  e.startAction({ windup: P.time, pose: 2, active: 0.15, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, GOLD_M, 'spark'); },
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'sound', dmgType: 'magic', knockback: 300, stun: P.stun, color: GOLD_M }); [0, 0.1, 0.2].forEach((d, i) => spawnEffect(w2, { x: en.x, y: en.y, life: d + 0.02, update(ef, w3) { if (ef.t >= d && !ef.go) { ef.go = true; w3.fx.ring(en.x, en.y, 40, P.r, i ? GOLD_L : GOLD_M, 0.4, 12 - i * 3); } } })); sfx(w2, 'explosion', en.x, { vol: 0.45, pitch: 1.8 }); if (w2.shake) w2.shake(8, 0.16); } });
}
// ---- NB_66 the hawk: the user's moves (user 2026-11-04: "ยิงธนูทั่วๆสาดลูกธนูหมู่ รัวๆยิงรัวๆ สกิลเรืองแสงหลากสี"): hawkRain, hawkBarrage, hawkSpiral; hawkGust is the move I chose for it.
/** One arrow falling from the sky onto a marked spot, in its own colour. */
function fallArrow(w, e, x, y, P, c) {
  const dx = rng.range(-140, 140), H = 780;
  iceMark(w, x, y, P.r, P.tel, [c, c, WHITE]);
  spawnEffect(w, { x, y, life: P.tel + 0.02, topLayer: true,
    update(ef, w2) { if (ef.t >= P.tel && !ef.go) { ef.go = true; if (e._killed) return; hitCircle(w2, e, x, y, P.r, e.dmg(P.dmg), { team: 'enemy', color: c, knockback: 40 }); w2.particles.burst('spark', x, y - 12, 8, { colors: [WHITE, c], speed: 1.8 }); w2.fx.ring(x, y, 12, P.r, c, 0.22, 5); } },
    top(ef, ctx) { const u = Math.min(1, ef.t / P.tel), k = u * u; drawArrow(ctx, x + dx * (1 - k), y - H * (1 - k) - 12, Math.atan2(H, -dx), 50, c, 2.8); } });
}
/** Arrows over the whole field, one colour after another; every few fall on a hero. */
export function hawkRain(w, e, t) {
  const P = e.def.attacks.rain, n = more(e, P.n); e.mem.rainCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[2]);
  sfx(w, 'arrow', e.x, { vol: 0.7, pitch: 0.7 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.2, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, ARROW_C[Math.floor(k * 6.9)], 'spark'); },
    strike(w2, en) {
      const F = field(w2, en, 4000);
      spawnEffect(w2, { x: en.x, y: en.y, life: P.time + 0.1, update(ef, w3) {
        const want = Math.min(n, Math.floor((ef.t / P.time) * n));
        while ((ef.done || 0) < want && !en._killed) { const k = ef.done = (ef.done || 0) + 1, L = w3.alivePlayers(), q = k % 4 === 0 && L.length ? L[rng.int(0, L.length - 1)] : null; fallArrow(w3, en, q ? q.x : rng.range(F.x1, F.x2), q ? q.y : rng.range(F.y1, F.y2), P, ARROW_C[k % ARROW_C.length]); if (k % 5 === 0) sfx(w3, 'arrow', en.x, { vol: 0.25, pitch: 1.2 }); }
      } });
    } });
}
/** Shoots and shoots at one hero, the bow swaying side to side, every arrow the next colour. */
export function hawkBarrage(w, e, t) {
  const P = e.def.attacks.barrage, n = more(e, P.n); e.mem.barrageCd = P.cd; let q = pick(e, t), k = 0, wait = 0; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[0]);
  e.startAction({ windup: P.cast, pose: 2, active: n * P.gap + 0.1, recover: 0.4, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, ARROW_C[Math.floor(u * 6.9)], 'spark'); },
    during(w2, en, dt) {
      if (q.dead || q.downed) { const L = w2.alivePlayers(); if (!L.length) return true; q = L[0]; }
      wait -= dt; if (wait > 0 || k >= n) return; wait = P.gap; en.faceTo(q);
      shootArrow(w2, en, en.x + en.facing * 30, en.y, en.angleTo(q) + Math.sin(k * 0.75) * P.sway, { speed: P.speed, life: P.life, r: P.r, dmg: P.dmg, c: ARROW_C[k % ARROW_C.length] }); k++;
      if (k % 2) sfx(w2, 'arrow', en.x, { vol: 0.32, pitch: 1.4 });
    } });
}
/** Turns on the spot and sends arrows out in a two-armed rainbow spiral. */
export function hawkSpiral(w, e, t) {
  const P = e.def.attacks.spiral, n = more(e, P.n), a0 = rng.range(0, TAU); e.mem.spiralCd = P.cd; e.faceTo(pick(e, t)); let k = 0, wait = 0;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[4]);
  e.startAction({ windup: P.cast, pose: 2, active: n * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, ARROW_C[Math.floor(u * 6.9)], 'spark'); },
    during(w2, en, dt) {
      wait -= dt; while (wait <= 0 && k < n) { wait += P.gap; const a = a0 + (k / n) * P.turns * TAU; for (let i = 0; i < P.arms; i++) { const b = a + (i / P.arms) * TAU; shootArrow(w2, en, en.x + Math.cos(b) * 40, en.y + Math.sin(b) * 24, b, { speed: P.speed, life: P.life, r: P.r, dmg: P.dmg, c: ARROW_C[(k + i * 3) % ARROW_C.length] }); } k++; if (k % 4 === 0) sfx(w2, 'arrow', en.x, { vol: 0.28, pitch: 1.2 }); }
      en.facing = Math.floor(k / 6) % 2 ? 1 : -1;
    } });
}
/** Heroes too close: its wings blow them away and throw arrows all around. */
export function hawkGust(w, e, t) {
  const P = e.def.attacks.gust; e.mem.gustCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[3]);
  e.startAction({ windup: P.time, tel: w.fx.telegraphCircle(e.x, e.y, P.r, P.time, { color: ARROW_C[3], alpha: 0.2, light: false, follow: e }), pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 420, color: ARROW_C[3] }); for (let i = 0; i < P.n; i++) { const a = (i / P.n) * TAU; shootArrow(w2, en, en.x, en.y, a, { speed: P.speed, life: P.life, r: 28, dmg: P.dmg, c: ARROW_C[i % ARROW_C.length] }); } w2.fx.ring(en.x, en.y, 30, P.r, ARROW_C[3], 0.3, 10); sfx(w2, 'dash', en.x, { vol: 0.7, pitch: 0.8 }); } });
}
// ---- NB_83 the golden tiger: the user's moves (user 2026-11-04: "ปล่อยลูกไฟ ปล่อย ลาวาที่พื้นเรืองแสงสวยๆ"): tigerFire and tigerLava; tigerPounce and tigerClaw are the moves I chose for it.
const LAVA_D = '#4a0f05', LAVA_R = '#e8320f', LAVA_O = '#ff8a14', LAVA_Y = '#ffe14d', LAVA_PAL = [LAVA_R, LAVA_O, LAVA_Y];
/** A pool of molten rock: soft round edges, dark crust, a bright moving heart and bubbles. Anyone standing in it takes damage and burns. */
function lavaPool(w, e, x, y, r, life, tick, dmg) {
  const S = 0.56, N = 14, shape = []; for (let i = 0; i < N; i++) shape.push(rng.range(0.78, 1.08));
  const bubbles = []; for (let i = 0; i < Math.round(r / 11); i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * 0.8; bubbles.push([Math.cos(a) * d * r, Math.sin(a) * d * r, Math.random(), rng.range(0.5, 1.1), rng.range(4, 10)]); }
  const veins = []; for (let i = 0; i < 5; i++) veins.push([Math.random() * TAU, rng.range(0.45, 0.8), Math.random() * TAU]);
  const blob = (ctx, R) => { const P = (i) => { const a = (i / N) * TAU, q = R * shape[((i % N) + N) % N]; return [Math.cos(a) * q, Math.sin(a) * q]; }; let p = P(0), o = P(N - 1); ctx.beginPath(); ctx.moveTo((p[0] + o[0]) / 2, (p[1] + o[1]) / 2); for (let i = 0; i < N; i++) { p = P(i); const n = P(i + 1); ctx.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); } ctx.closePath(); };
  spawnEffect(w, { x, y, life,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = Math.min(ef.life, ef.t + 0.5); return; }
      if (Math.random() < dt * (r / 22)) { const a = Math.random() * TAU, d = Math.random() * r * 0.85; w2.particles.burst('spark', x + Math.cos(a) * d, y + Math.sin(a) * d * S, 1, { colors: [LAVA_Y, LAVA_O, LAVA_R], speed: 0.9 }); }
      if (ef.t < 0.3 || ef.t < (ef.hitAt || 0)) return;
      ef.hitAt = ef.t + tick;
      for (const q of w2.alivePlayers()) { if (Math.hypot(q.x - x, (q.y - y) / S) > r * 0.92) continue; dealDamage(w2, q, e.dmg(dmg), { source: e, team: 'enemy', kind: 'fire', color: LAVA_O, aoe: true, knockback: 0 }); addEffect(q, 'burn', e); }
    },
    ground(ef, ctx) {
      const g = Math.min(1, ef.t / 0.35), fade = Math.min(1, (life - ef.t) / 0.9), R = r * g * (0.5 + 0.5 * g), T = ef.t, pulse = 0.5 + 0.5 * Math.sin(T * 3);
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(x, y); ctx.scale(1, S);
      const H = ctx.createRadialGradient(0, 0, R * 0.55, 0, 0, R * 1.55 + 1); H.addColorStop(0, rgba(LAVA_O, 0.42)); H.addColorStop(1, rgba(LAVA_O, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(0, 0, R * 1.55 + 1, 0, TAU); ctx.fill();
      const G = ctx.createRadialGradient(0, 0, 2, 0, 0, R + 1); G.addColorStop(0, rgba(LAVA_Y, 0.62)); G.addColorStop(0.5, rgba(LAVA_O, 0.42)); G.addColorStop(1, rgba(LAVA_R, 0.34)); blob(ctx, R); ctx.fillStyle = G; ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (const [a0, d, ph] of veins) { const b = a0 + T * 0.35 + ph, ox = Math.cos(b) * R * d * 0.5, oy = Math.sin(b) * R * d * 0.5, Z = R * (0.3 + 0.08 * Math.sin(T * 2 + ph)); const F = ctx.createRadialGradient(ox, oy, 1, ox, oy, Z); F.addColorStop(0, rgba(LAVA_Y, 0.55)); F.addColorStop(0.6, rgba(LAVA_O, 0.28)); F.addColorStop(1, rgba(LAVA_O, 0)); ctx.fillStyle = F; ctx.beginPath(); ctx.arc(ox, oy, Z, 0, TAU); ctx.fill(); }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const [a0, d, ph] of veins) { const b = a0 + Math.sin(T * 0.8 + ph) * 0.3; ctx.strokeStyle = rgba(LAVA_Y, 0.55 + 0.3 * pulse); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(Math.cos(b) * R * d * 0.3, Math.sin(b) * R * d * 0.3); ctx.quadraticCurveTo(Math.cos(b + 0.6) * R * d * 0.7, Math.sin(b + 0.6) * R * d * 0.7, Math.cos(b + 0.2) * R * d, Math.sin(b + 0.2) * R * d); ctx.stroke(); }
      blob(ctx, R); ctx.strokeStyle = rgba(LAVA_O, 0.75); ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = rgba(LAVA_Y, 0.95); ctx.lineWidth = 2.5; ctx.stroke();
      for (const [bx, by, ph, sp, Z] of bubbles) { const u = (T * sp + ph) % 1, z = Z * u * g; ctx.strokeStyle = rgba(WHITE, 0.8 * (1 - u)); ctx.fillStyle = rgba(LAVA_Y, 0.8 * (1 - u)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx * g, by * g, z, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    } });
}
/** A burst of flame where something lands. */
function fireBlast(w, x, y, r) {
  const life = 0.32;
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = ef.t / life, R = r * (0.45 + 0.75 * u), al = 1 - u * u;
    ctx.save(); ctx.translate(x, y - 22); ctx.scale(1, 0.7);
    const G = ctx.createRadialGradient(0, 0, 2, 0, 0, R); G.addColorStop(0, rgba(WHITE, al)); G.addColorStop(0.3, rgba(LAVA_Y, al)); G.addColorStop(0.65, rgba(LAVA_O, 0.85 * al)); G.addColorStop(1, rgba(LAVA_R, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.restore();
  } });
  w.particles.burst('spark', x, y - 24, 10, { colors: [WHITE, LAVA_Y, LAVA_O, LAVA_R], speed: 2.2 });
}
/** A fireball with a long tail. It bursts on a hero or at the end of its flight; some leave a little lava behind. */
function fireball(w, e, a, P, pool) {
  let X = e.x + Math.cos(a) * 50, Y = e.y + Math.sin(a) * 30; const vx = Math.cos(a) * P.speed, vy = Math.sin(a) * P.speed * 0.72, sd = Math.random() * 9, trail = [];
  const burst = (w2, ef) => { ef.life = 0; hitCircle(w2, e, X, Y, P.blast, e.dmg(P.dmg), { team: 'enemy', kind: 'fire', color: LAVA_O, knockback: 70 }); fireBlast(w2, X, Y, P.blast); if (pool) lavaPool(w2, e, X, Y, P.poolR, P.poolLife, P.tick, P.poolDmg); };
  spawnEffect(w, { x: X, y: Y, life: P.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      X += vx * dt; Y += vy * dt; ef.x = X; ef.y = Y; trail.push([X, Y - 55]); if (trail.length > 13) trail.shift();
      if (Math.random() < dt * 20) w2.particles.burst('spark', X, Y - 55, 1, { colors: [LAVA_Y, LAVA_O, LAVA_R], speed: 0.8 });
      const F = field(w2, e, 4000);
      if (ef.t >= P.life - 0.03 || Y < F.y1 || Y > F.y2 || w2.alivePlayers().some((q) => !q.dashing && Math.hypot(q.x - X, (q.y - Y) * 1.5) < P.R + (q.r || 0))) burst(w2, ef);
    },
    top(ef, ctx) {
      const R = P.R * (1 + Math.sin(ef.t * 16 + sd) * 0.08);
      ctx.save();
      for (let i = 0; i < trail.length; i++) { const u = (i + 1) / trail.length, z = R * (0.25 + 0.85 * u) * (1 + Math.sin(ef.t * 30 + i) * 0.1); ctx.fillStyle = rgba(u > 0.7 ? LAVA_O : LAVA_R, 0.32 * u); ctx.beginPath(); ctx.arc(trail[i][0], trail[i][1], z, 0, TAU); ctx.fill(); }
      ctx.translate(X, Y - 55);
      const H = ctx.createRadialGradient(0, 0, R * 0.4, 0, 0, R * 2.3); H.addColorStop(0, rgba(LAVA_O, 0.55)); H.addColorStop(1, rgba(LAVA_O, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(0, 0, R * 2.3, 0, TAU); ctx.fill();
      const G = ctx.createRadialGradient(R * 0.2, 0, 1, 0, 0, R); G.addColorStop(0, WHITE); G.addColorStop(0.45, LAVA_Y); G.addColorStop(0.85, LAVA_O); G.addColorStop(1, LAVA_R); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.restore();
    } });
}
/** Rings of fireballs, each ring turned a little, so there is always a way through. */
export function tigerFire(w, e, t) {
  const P = e.def.attacks.fireballs, rounds = more(e, P.rounds), a0 = rng.range(0, TAU); e.mem.fireballsCd = P.cd; e.faceTo(pick(e, t)); let k = 0, wait = 0, c = 0;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, LAVA_Y);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1 });
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, LAVA_O, 'spark'); },
    during(w2, en, dt) {
      wait -= dt; if (wait > 0 || k >= rounds) return; wait = P.gap;
      for (let i = 0; i < P.n; i++) fireball(w2, en, a0 + k * P.turn + (i / P.n) * TAU, P, ++c % P.poolEvery === 0);
      k++; sfx(w2, 'explosion', en.x, { vol: 0.25, pitch: 1.5 });
    } });
}
/** Lava bursts out under every hero and all over the field: marked first, then it stays and burns. */
export function tigerLava(w, e, t) {
  const P = e.def.attacks.lava, n = more(e, P.n); e.mem.lavaCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, LAVA_Y);
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 0.8 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.2, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, LAVA_O, 'spark'); },
    strike(w2, en) {
      const F = field(w2, en, 4000), spots = w2.alivePlayers().map((q) => [q.x, q.y]);
      for (let i = 0; i < n; i++) spots.push([rng.range(F.x1, F.x2), rng.range(F.y1, F.y2)]);
      if (w2.shake) w2.shake(7, 0.2); sfx(w2, 'explosion', en.x, { vol: 0.45, pitch: 0.7 });
      spots.forEach(([x, y], i) => {
        const wait = i * 0.05, T = wait + P.tel;
        spawnEffect(w2, { x, y, life: T + 0.05, update(ef, w3) {
          if (ef.t >= wait && !ef.m) { ef.m = true; if (!en._killed) iceMark(w3, x, y, P.r, P.tel, [LAVA_O, LAVA_R, LAVA_Y]); }
          if (ef.t >= T && !ef.go) { ef.go = true; if (en._killed) return; hitCircle(w3, en, x, y, P.r, en.dmg(P.burst), { team: 'enemy', kind: 'fire', color: LAVA_O, knockback: 60 }); fireBlast(w3, x, y, P.r); lavaPool(w3, en, x, y, P.r, P.life, P.tick, P.dmg); }
        } });
      });
    } });
}
/** Leaps at a hero and lands in a ring of flame, leaving lava. */
export function tigerPounce(w, e, t) {
  const P = e.def.attacks.pounce, q = pick(e, t), F = field(w, e, 4000), x0 = e.x, y0 = e.y, x1 = Math.max(F.x1, Math.min(F.x2, q.x)), y1 = Math.max(F.y1, Math.min(F.y2, q.y)), c = P.cast / (P.cast + P.air); e.mem.pounceCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, LAVA_Y);
  iceMark(w, x1, y1, P.r, P.cast + P.air, [LAVA_O, LAVA_R, LAVA_Y]);
  e.startAction({ windup: P.cast + P.air, pose: 2, active: 0.12, recover: 0.5,
    windupTick(w2, en, dt, k) { if (k < c) { en.syMul = 1 - 0.2 * (k / c); chargeAura(w2, en, dt, k / c, LAVA_O, 'spark'); return; } const u = (k - c) / (1 - c); en.syMul = 1; en.x = x0 + (x1 - x0) * u; en.y = y0 + (y1 - y0) * u; en.z = Math.sin(u * Math.PI) * P.high; },
    strike(w2, en) { en.z = 0; en.syMul = 1; hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'fire', knockback: 240, color: LAVA_O }); fireBlast(w2, en.x, en.y, P.r * 1.1); lavaPool(w2, en, en.x, en.y, P.poolR, P.poolLife, P.tick, P.poolDmg); w2.fx.ring(en.x, en.y, 30, P.r, LAVA_Y, 0.3, 9); sfx(w2, 'explosion', en.x, { vol: 0.5, pitch: 0.9 }); if (w2.shake) w2.shake(10, 0.2); },
    cancel(w2, en) { en.z = 0; en.syMul = 1; } });
}
/** Heroes too close: three flaming claw cuts in front of it. */
export function tigerClaw(w, e, t) {
  const P = e.def.attacks.claw, q = pick(e, t), a = e.angleTo(q), x = e.x + Math.cos(a) * P.reach, y = e.y + Math.sin(a) * P.reach * 0.62; e.mem.clawCd = P.cd; e.faceTo(q);
  iceMark(w, x, y, P.r, P.time, [LAVA_O, LAVA_R, LAVA_Y]);
  e.startAction({ windup: P.time, pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) { hitCircle(w2, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'fire', knockback: 160, color: LAVA_O }); for (const d of [-44, 0, 44]) critSlash(w2, x + d, y, 1.1, P.r * 1.15, 24, LAVA_PAL); sfx(w2, 'dash', x, { vol: 0.55, pitch: 1.1 }); } });
}
// ---- NB_85 the saber tiger: the user's moves (user 2026-11-04: "ปาขวานแบบล๊อคเป้าหมาย พุ่งกระแทก"): sabAxes and sabRam; sabCleave and sabRoar are the moves I chose for it.
const SAB_D = '#a8480c', SAB_M = '#ff9a2a', SAB_L = '#ffe9a0', SAB_PAL = [SAB_D, SAB_M, SAB_L], AXE_PAL = ['#ffb03a', '#ff7a1a', '#ffe14d', '#fff4a8', '#ff9a2a'];
/** The lock: a turning sight that stays on the hero until `lock.done`. */
function lockSight(w, q, lock) {
  spawnEffect(w, { x: q.x, y: q.y, life: 6, topLayer: true,
    update(ef) { ef.x = q.x; ef.y = q.y; if (lock.done || q.dead) ef.life = 0; },
    ground(ef, ctx) { ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, 0.55); const R = 88 + Math.sin(ef.t * 9) * 6; ctx.fillStyle = rgba('#ff3a1a', 0.2); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.strokeStyle = rgba(SAB_D, 0.9); ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = SAB_L; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); },
    top(ef, ctx) {
      const R = 50 + Math.sin(ef.t * 9) * 4, y = q.y - 62;
      ctx.save(); ctx.translate(q.x, y); ctx.rotate(ef.t * 2.4); ctx.lineCap = 'round';
      for (const [c, W, A] of [[SAB_D, 9, 0.7], ['#ff5a1a', 5, 1], [SAB_L, 1.8, 1]]) { ctx.strokeStyle = rgba(c, A); ctx.lineWidth = W; for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; ctx.beginPath(); ctx.arc(0, 0, R, a + 0.25, a + TAU / 4 - 0.25); ctx.stroke(); ctx.beginPath(); ctx.moveTo(Math.cos(a) * (R - 14), Math.sin(a) * (R - 14)); ctx.lineTo(Math.cos(a) * (R + 14), Math.sin(a) * (R + 14)); ctx.stroke(); } }
      ctx.restore();
    } });
}
/** An axe that keeps turning after its locked hero. It can be dodged with a dash; then it flies home. */
function lockedAxe(w, e, q, P, lock) {
  let x = e.x, y = e.y, a = e.angleTo(q) + rng.range(-0.8, 0.8), home = false; const trail = [];
  spawnEffect(w, { x, y, life: P.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; lock.done = true; return; }
      if (ef.t >= P.life - 0.05) lock.done = true;
      if (home && Math.hypot(e.x - x, e.y - y) < 70) { ef.life = 0; return; }
      const T = home ? e : q, wanted = Math.atan2(T.y - y, T.x - x); let d = wanted - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
      const tr = P.turn * (1 + ef.t * 1.6) * dt; a += Math.max(-tr, Math.min(tr, d)); const v = (home ? P.speed * 1.5 : P.speed) * dt; x += Math.cos(a) * v; y += Math.sin(a) * v; ef.x = x; ef.y = y;
      trail.push([x, y - 60]); if (trail.length > 14) trail.shift();
      if (Math.random() < dt * 22) w2.particles.burst('spark', x, y - 60, 1, { colors: AXE_PAL, speed: 1.1 });
      ef.s = (ef.s || 0) - dt; if (ef.s <= 0) { ef.s = 0.26; sfx(w2, 'dash', x, { vol: 0.16, pitch: 1.3 }); }
      if (home) return;
      if (q.dead || q.downed) { home = true; lock.done = true; return; }
      if (!q.dashing && Math.hypot(q.x - x, (q.y - y) * 1.5) < P.R * 0.8 + (q.r || 0)) { dealDamage(w2, q, e.dmg(P.dmg), { source: e, team: 'enemy', kind: 'phys', color: SAB_M, knockback: 170, aoe: true }); bloom(w2, q.x, q.y - 60, 90, SAB_M, 8); if (w2.shake) w2.shake(5, 0.1); sfx(w2, 'explosion', x, { vol: 0.3, pitch: 1.4 }); home = true; lock.done = true; }
    },
    top(ef, ctx, w2) {
      ctx.save(); ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) { const u = i / trail.length; ctx.strokeStyle = rgba(AXE_PAL[i % AXE_PAL.length], u * 0.5); ctx.lineWidth = 18 * u; ctx.beginPath(); ctx.moveTo(trail[i - 1][0], trail[i - 1][1]); ctx.lineTo(trail[i][0], trail[i][1]); ctx.stroke(); }
      ctx.restore();
      drawAxe(ctx, x, y - 60, P.R, ef.t * 16, (w2 && w2.time) || ef.t, AXE_PAL);
    } });
}
/** Locks a sight on each hero in turn, then throws an axe at every sight. */
export function sabAxes(w, e, t) {
  const P = e.def.attacks.axes, n = more(e, P.n), L = w.alivePlayers(), first = pick(e, t), order = [first, ...L.filter((q) => q !== first)], list = []; e.mem.axesCd = P.cd; e.faceTo(first);
  for (let i = 0; i < n && order.length; i++) { const q = order[i % order.length], lock = { done: false }; list.push([q, lock]); lockSight(w, q, lock); }
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, SAB_L);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.25 }); let k = 0, wait = 0;
  e.startAction({ windup: P.cast, pose: 2, active: n * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, SAB_M, 'spark'); },
    during(w2, en, dt) { wait -= dt; if (wait > 0 || k >= list.length) return; wait = P.gap; const [q, lock] = list[k++]; en.faceTo(q); lockedAxe(w2, en, q, P, lock); sfx(w2, 'dash', en.x, { vol: 0.6, pitch: 0.9 }); },
    cancel() { for (const [, lock] of list.slice(k)) lock.done = true; } });
}
/** Lowers its head and charges a hero, twice: the end of each charge slams the ground. */
export function sabRam(w, e, t) {
  const P = e.def.attacks.ram; e.mem.ramCd = P.cd; let left = more(e, P.n);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, SAB_L);
  const go = (w2) => {
    if (e._killed || left-- <= 0 || !w2.alivePlayers().length) return;
    const q = pick(e, t);
    runTrail(w2, e, P.time + P.dist / P.speed, SAB_PAL);
    dashAttack(w2, e, q, { toTarget: true, overshoot: P.over, dist: P.dist, speed: P.speed, time: P.time, width: P.width, dmg: P.dmg, kb: 260, color: SAB_M, recover: 0.12, pitch: 0.8,
      trail(w3, en, dt) { if (Math.random() < dt * 26) w3.particles.burst('spark', en.x, en.y - en.drawH * rng.range(0.1, 0.6), 2, { colors: [SAB_L, SAB_M, SAB_D], speed: 1.5 }); },
      end(w3, en) { hitCircle(w3, en, en.x, en.y, P.r, en.dmg(P.burst), { team: 'enemy', knockback: 220, stun: P.stun, color: SAB_M }); bloom(w3, en.x, en.y - 40, P.r * 0.7, SAB_M, 12); w3.fx.ring(en.x, en.y, 30, P.r, SAB_L, 0.3, 10); for (let i = 0; i < 6; i++) crackLine(w3, en.x, en.y, (i / 6) * TAU + rng.range(-0.3, 0.3), rng.range(170, 280), 12, 0.9, 0.12); sfx(w3, 'explosion', en.x, { vol: 0.5, pitch: 0.8 }); if (w3.shake) w3.shake(11, 0.2); go(w3); } });
  };
  go(w);
}
/** Heroes close by: one huge axe blow in front of it. */
export function sabCleave(w, e, t) {
  const P = e.def.attacks.cleave, q = pick(e, t), a = e.angleTo(q), x = e.x + Math.cos(a) * P.reach, y = e.y + Math.sin(a) * P.reach * 0.62; e.mem.cleaveCd = P.cd; e.faceTo(q);
  iceMark(w, x, y, P.r, P.time, [SAB_M, SAB_D, SAB_L]);
  e.startAction({ windup: P.time, pose: 2, active: 0.15, recover: 0.45, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, SAB_M, 'spark'); },
    strike(w2, en) { hitCircle(w2, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 230, heavy: true, color: SAB_M }); critSlash(w2, x, y, 1.05, P.r * 1.5, 40, SAB_PAL); swingArc(w2, en.x, en.y, a, en.r + P.reach, SAB_M); sfx(w2, 'explosion', x, { vol: 0.35, pitch: 1.2 }); if (w2.shake) w2.shake(7, 0.14); } });
}
/** A roar in rings: everyone it reaches slows down. */
export function sabRoar(w, e, t) {
  const P = e.def.attacks.roar; e.mem.roarCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, SAB_L);
  iceMark(w, e.x, e.y, P.r, P.cast, [SAB_M, SAB_D, SAB_L]);
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, SAB_M, 'spark'); },
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'sound', knockback: 120, slow: P.slow, color: SAB_M }); [40, 170, 300].forEach((r0, i) => w2.fx.ring(en.x, en.y, r0, P.r, i ? SAB_L : SAB_M, 0.45, 12 - i * 3)); sfx(w2, 'boss_roar', en.x, { vol: 0.8, pitch: 0.8 }); if (w2.shake) w2.shake(8, 0.2); } });
}
// ---- NB_102 the frog: the user's moves (user 2026-11-04: "ปล่อยฟองน้ำหลากสีเรืองแสง ปาหอกไม้ไผ่เรืองแสงสวยๆ"): frogBubbles and frogSpears; frogTongue and frogHop are the moves I chose for it.
const BAM_D = '#1f7a35', BAM_M = '#7be05a', BAM_L = '#e8ffb0';
/** A bamboo spear in light: jointed green shaft, a bright steel head, a halo. Passes through everyone it hits. */
function bambooSpear(w, e, a, P) {
  let X = e.x, Y = e.y; const vx = Math.cos(a) * P.speed, vy = Math.sin(a) * P.speed * 0.72, an = Math.atan2(vy, vx), seen = new Set(), trail = [];
  spawnEffect(w, { x: X, y: Y, life: P.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      X += vx * dt; Y += vy * dt; ef.x = X; ef.y = Y; trail.push([X, Y - 60]); if (trail.length > 9) trail.shift();
      for (const q of w2.alivePlayers()) { if (seen.has(q) || q.dashing || Math.hypot(q.x - X, (q.y - Y) * 1.5) > 38 + (q.r || 0)) continue; seen.add(q); dealDamage(w2, q, e.dmg(P.dmg), { source: e, team: 'enemy', color: BAM_M, knockback: 80 }); w2.particles.burst('spark', q.x, q.y - 60, 7, { colors: [WHITE, BAM_L, BAM_M], speed: 1.7 }); }
    },
    top(ef, ctx) {
      const L = 86;
      ctx.save(); ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) { const u = i / trail.length; ctx.strokeStyle = rgba(BAM_M, 0.45 * u); ctx.lineWidth = 16 * u; ctx.beginPath(); ctx.moveTo(trail[i - 1][0], trail[i - 1][1]); ctx.lineTo(trail[i][0], trail[i][1]); ctx.stroke(); }
      ctx.translate(X, Y - 60); ctx.rotate(an);
      const H = ctx.createRadialGradient(0, 0, 3, 0, 0, L * 1.1); H.addColorStop(0, rgba(BAM_M, 0.6)); H.addColorStop(1, rgba(BAM_M, 0)); ctx.fillStyle = H; ctx.save(); ctx.scale(1, 0.34); ctx.beginPath(); ctx.arc(0, 0, L * 1.1, 0, TAU); ctx.fill(); ctx.restore();
      ctx.strokeStyle = BAM_D; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L * 0.62, 0); ctx.stroke();
      ctx.strokeStyle = BAM_M; ctx.lineWidth = 7; ctx.stroke();
      ctx.strokeStyle = BAM_D; ctx.lineWidth = 4; for (let i = 0; i < 4; i++) { const px = -L * 0.75 + i * L * 0.42; ctx.beginPath(); ctx.moveTo(px, -6); ctx.lineTo(px, 6); ctx.stroke(); }
      ctx.fillStyle = '#d8f2ff'; ctx.strokeStyle = BAM_D; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(L * 1.05, 0); ctx.quadraticCurveTo(L * 0.8, -12, L * 0.58, -9); ctx.lineTo(L * 0.58, 9); ctx.quadraticCurveTo(L * 0.8, 12, L * 1.05, 0); ctx.fill(); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(BAM_L, 0.95); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-L, -1); ctx.lineTo(L * 0.95, -1); ctx.stroke();
      ctx.restore();
    } });
}
/** Rings of glowing bubbles of every colour, drifting slowly over the field. They soak whoever they touch. */
export function frogBubbles(w, e, t) {
  const P = e.def.attacks.bubbles, rounds = more(e, P.rounds), a0 = rng.range(0, TAU); e.mem.bubblesCd = P.cd; e.faceTo(pick(e, t)); let k = 0, wait = 0;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, BUBBLE[4]);
  sfx(w, 'ice', e.x, { vol: 0.6, pitch: 1.1 });
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, BUBBLE[Math.floor(u * 6.9)], 'spark'); },
    during(w2, en, dt) {
      wait -= dt; if (wait > 0 || k >= rounds) return; wait = P.gap;
      for (let i = 0; i < P.n; i++) spawnBubble(w2, en, en.x, en.y, a0 + k * P.turn + (i / P.n) * TAU, { speed: P.speed * rng.range(0.8, 1.2), life: P.life, R: P.R * rng.range(0.75, 1.2) }, P.dmg, BUBBLE[(i + k) % BUBBLE.length], Math.random() * 9);
      k++; sfx(w2, 'ice', en.x, { vol: 0.35, pitch: 1.5 });
    } });
}
/** Throws three spears at every hero, three times: thin lanes show the middle spear first. */
export function frogSpears(w, e, t) {
  const P = e.def.attacks.spears, rounds = more(e, P.rounds); e.mem.spearsCd = P.cd; e.faceTo(pick(e, t)); let k = 0, wait = 0;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, BAM_L);
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + P.tel + 0.1, recover: 0.45, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, BAM_M, 'spark'); },
    during(w2, en, dt) {
      wait -= dt; if (wait > 0 || k >= rounds) return; wait = P.gap; k++;
      const L = w2.alivePlayers(); if (!L.length) return; en.faceTo(L[0]); const X = en.x, Y = en.y;
      for (const q of L) {
        const a = Math.atan2(q.y - Y, q.x - X);
        w2.fx.telegraphLine(X, Y, X + Math.cos(a) * P.len, Y + Math.sin(a) * P.len * 0.72, P.width, P.tel, { color: BAM_M, alpha: 0.22, light: false });
        spawnEffect(w2, { x: X, y: Y, life: P.tel + 0.03, update(ef, w3) { if (ef.t >= P.tel && !ef.go) { ef.go = true; if (en._killed) return; for (const d of [-P.spread, 0, P.spread]) bambooSpear(w3, en, a + d, P); sfx(w3, 'dash', X, { vol: 0.4, pitch: 1.5 }); } } });
      }
    } });
}
/** The long tongue shoots along a marked line and pulls the hero it catches in. */
export function frogTongue(w, e, t) {
  const P = e.def.attacks.tongue, q = pick(e, t), a = e.angleTo(q), X = e.x, Y = e.y, x1 = X + Math.cos(a) * P.len, y1 = Y + Math.sin(a) * P.len * 0.72; e.mem.tongueCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, '#ff8ac4');
  e.startAction({ windup: P.time, tel: w.fx.telegraphLine(X, Y, x1, y1, P.width, P.time, { color: '#ff8ac4', alpha: 0.28, light: false }), pose: 2, active: 0.15, recover: 0.4,
    strike(w2, en) {
      const L = hitLine(w2, en, X, Y, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', color: '#ff8ac4', knockback: 0 }) || [];
      for (const h of L) if (h.applyKnockback) h.applyKnockback(X - h.x, Y - h.y, P.pull);
      const life = 0.26, sx = en.x + en.facing * 26, sy = en.y - en.drawH * 0.6;
      spawnEffect(w2, { x: X, y: Y, life, topLayer: true, top(ef, ctx) { const u = ef.t / life, k = u < 0.4 ? u / 0.4 : (1 - u) / 0.6, ex = sx + (x1 - sx) * k, ey = sy + (y1 - 50 - sy) * k; ctx.save(); ctx.lineCap = 'round'; for (const [c, W] of [['#a8285c', 26], ['#ff6aa8', 18], ['#ffc4dc', 5]]) { ctx.strokeStyle = c; ctx.lineWidth = W; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke(); } ctx.fillStyle = '#ff6aa8'; ctx.beginPath(); ctx.arc(ex, ey, 17, 0, TAU); ctx.fill(); ctx.restore(); } });
      sfx(w2, 'dash', X, { vol: 0.55, pitch: 1.7 });
    } });
}
/** A great hop onto a hero: the landing throws bubbles out all around. */
export function frogHop(w, e, t) {
  const P = e.def.attacks.hop, q = pick(e, t), F = field(w, e, 4000), x0 = e.x, y0 = e.y, x1 = Math.max(F.x1, Math.min(F.x2, q.x)), y1 = Math.max(F.y1, Math.min(F.y2, q.y)), c = P.cast / (P.cast + P.air); e.mem.hopCd = P.cd; e.faceTo(q);
  iceMark(w, x1, y1, P.r, P.cast + P.air, [BAM_M, BAM_D, BAM_L]);
  e.startAction({ windup: P.cast + P.air, pose: 2, active: 0.12, recover: 0.45,
    windupTick(w2, en, dt, k) { if (k < c) { en.syMul = 1 - 0.25 * (k / c); return; } const u = (k - c) / (1 - c); en.syMul = 1; en.x = x0 + (x1 - x0) * u; en.y = y0 + (y1 - y0) * u; en.z = Math.sin(u * Math.PI) * P.high; },
    strike(w2, en) { en.z = 0; en.syMul = 1; hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 240, wet: true, color: BUBBLE[4] }); for (let i = 0; i < P.n; i++) spawnBubble(w2, en, en.x, en.y, (i / P.n) * TAU, P, P.dmg * 0.6, BUBBLE[i % BUBBLE.length], Math.random() * 9); w2.fx.ring(en.x, en.y, 30, P.r, BUBBLE[4], 0.3, 9); sfx(w2, 'explosion', en.x, { vol: 0.45, pitch: 1.2 }); if (w2.shake) w2.shake(9, 0.18); },
    cancel(w2, en) { en.z = 0; en.syMul = 1; } });
}
// ---- Chase and cut, shared by NB_123 and NB_125: runs at a hero, then keeps following it and cutting. pal(k) = the colours of cut k.
function chaseChop(w, e, t, P, pal, { gapK = 1, dmgK = 1, onCut = null } = {}) {
  const n = more(e, P.n), gap = P.gap * gapK; let q = pick(e, t), cuts = 0, cutT = 0; e.faceTo(q);
  if (P.label && w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, pal(0)[2]);
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 1.4 });
  e.startAction({ windup: P.time * gapK, pose: 2, active: P.maxTime, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, pal(0)[1], 'spark'); },
    strike(w2, en) { runTrail(w2, en, P.maxTime, pal(0)); },
    during(w2, en, dt) {
      if (q.dead || q.downed) { const L = w2.alivePlayers(); if (!L.length) return true; q = L[0]; }
      const a = en.angleTo(q), d = en.distTo(q); en.faceTo(q); cutT -= dt;
      if (d > P.reach) { const v = Math.min((cuts ? P.run * 0.55 : P.run) * dt, d - P.reach + 4); en.x += Math.cos(a) * v; en.y += Math.sin(a) * v; en.moving = true; if (d > P.reach + 70) return; } else en.moving = false;
      if (cutT > 0) return;
      cutT = gap; const C = pal(cuts), x = en.x + Math.cos(a) * P.reach, y = en.y + Math.sin(a) * P.reach * 0.62; cuts++;
      hitCircle(w2, en, x, y, P.r, en.dmg(P.dmg * dmgK), { team: 'enemy', knockback: 40, color: C[1] });
      critSlash(w2, x, y, a + (cuts % 2 ? 1.1 : -1.1) + rng.range(-0.25, 0.25), P.r * 1.4, 28, C);
      w2.particles.burst('spark', x, y - 60, 5, { colors: [WHITE, C[2], C[1]], speed: 1.6 }); sfx(w2, 'dash', x, { vol: 0.4, pitch: 1.5 }); if (w2.shake) w2.shake(3, 0.05);
      if (onCut) onCut(w2, en, a, cuts);
      return cuts >= n;
    } });
}
// ---- NB_123 the black bear: the user's moves (user 2026-11-04: "สับรัวๆ คลื่นพลังสีดำ ขาว เรืองแสงสวยๆ ทั่วจอ"): yinChop and yinWaves; yinWall and yinBurst are the moves I chose for it.
const YIN_PAL = ['#ffffff', '#16121f', '#e8e8ff'], YANG_PAL = ['#5a6cff', '#ffffff', '#ffffff'];
/** A crescent of force that sweeps forward through everyone. Black ones wear a white glow, white ones a blue one. */
function yinWave(w, e, x0, y0, a, P, black, dmg = P.dmg) {
  let X = x0, Y = y0; const vx = Math.cos(a) * P.speed, vy = Math.sin(a) * P.speed * 0.72, an = Math.atan2(vy, vx), seen = new Set(), R = P.R, life = P.life;
  spawnEffect(w, { x: X, y: Y, life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      X += vx * dt; Y += vy * dt; ef.x = X; ef.y = Y;
      if (Math.random() < dt * 14) w2.particles.burst('spark', X, Y - 55, 1, { colors: black ? [WHITE, '#b8b8ff'] : [WHITE, '#9ab8ff'], speed: 0.8 });
      for (const q of w2.alivePlayers()) { if (seen.has(q) || q.dashing || Math.hypot(q.x - X, (q.y - Y) * 1.4) > R * 0.72 + (q.r || 0)) continue; seen.add(q); dealDamage(w2, q, e.dmg(dmg), { source: e, team: 'enemy', kind: 'magic', color: black ? '#b8b8ff' : WHITE, knockback: 90, aoe: true }); w2.particles.burst('spark', q.x, q.y - 60, 7, { colors: [WHITE, '#b8b8ff', '#16121f'], speed: 1.7 }); }
    },
    top(ef, ctx) {
      const g = Math.min(1, ef.t / 0.12), fade = Math.min(1, (life - ef.t) / 0.25), h = R * g;
      const moon = (m, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-R * 0.18, -h * m); ctx.quadraticCurveTo(R * (0.3 + 0.62 * m), 0, -R * 0.18, h * m); ctx.quadraticCurveTo(R * 0.34 * m, 0, -R * 0.18, -h * m); ctx.fill(); };
      ctx.save(); ctx.translate(X, Y - 55); ctx.scale(1, 0.78); ctx.rotate(an); ctx.globalAlpha = fade;
      const G = ctx.createRadialGradient(R * 0.2, 0, 3, R * 0.2, 0, R * 1.15); G.addColorStop(0, rgba(black ? '#d8d8ff' : '#9ab8ff', 0.5)); G.addColorStop(1, rgba(black ? '#d8d8ff' : '#9ab8ff', 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(R * 0.2, 0, R * 1.15, 0, TAU); ctx.fill();
      if (black) { moon(1.14, rgba(WHITE, 0.9)); moon(1, '#16121f'); ctx.globalCompositeOperation = 'lighter'; moon(0.42, rgba('#6a5cff', 0.75)); }
      else { moon(1.14, rgba('#5a6cff', 0.85)); moon(1, '#f4f6ff'); ctx.globalCompositeOperation = 'lighter'; moon(0.5, rgba(WHITE, 0.95)); }
      ctx.restore();
    } });
}
export function yinChop(w, e, t) {
  const P = e.def.attacks.chop; e.mem.chopCd = P.cd;
  chaseChop(w, e, t, P, (k) => (k % 2 ? YANG_PAL : YIN_PAL), { onCut(w2, en, a, k) { yinWave(w2, en, en.x, en.y, a, { speed: P.speed, life: P.waveLife, R: P.waveR }, k % 2 === 0, P.waveDmg); } });
}
/** Rings of black and white crescents, one after another, out over the whole screen. */
export function yinWaves(w, e, t) {
  const P = e.def.attacks.waves, rounds = more(e, P.rounds), a0 = rng.range(0, TAU); e.mem.wavesCd = P.cd; e.faceTo(pick(e, t)); let k = 0, wait = 0;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, WHITE);
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 0.9 });
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, k % 2 ? WHITE : '#6a5cff', 'spark'); },
    during(w2, en, dt) {
      wait -= dt; if (wait > 0 || k >= rounds) return; wait = P.gap;
      for (let i = 0; i < P.n; i++) yinWave(w2, en, en.x, en.y, a0 + k * P.turn + (i / P.n) * TAU, P, (i + k) % 2 === 0);
      k++; sfx(w2, 'dash', en.x, { vol: 0.6, pitch: 0.8 }); if (w2.shake) w2.shake(4, 0.08);
    } });
}
/** A wall of crescents goes left and right across the field, each wall with a gap to stand in. */
export function yinWall(w, e, t) {
  const P = e.def.attacks.wall, rounds = more(e, P.rounds); e.mem.wallCd = P.cd; e.faceTo(pick(e, t)); let k = 0, wait = 0;
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, WHITE);
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, WHITE, 'spark'); },
    during(w2, en, dt) {
      wait -= dt; if (wait > 0 || k >= rounds) return; wait = P.gap; k++;
      const F = field(w2, en, 4000), hole = rng.int(0, P.rows - P.holes);
      for (let i = 0; i < P.rows; i++) { if (i >= hole && i < hole + P.holes) continue; const y = F.y1 + ((i + 0.5) / P.rows) * (F.y2 - F.y1); for (const a of [0, Math.PI]) yinWave(w2, en, en.x, y, a, P, (i + k) % 2 === 0); }
      sfx(w2, 'dash', en.x, { vol: 0.6, pitch: 0.7 }); if (w2.shake) w2.shake(5, 0.1);
    } });
}
/** Heroes too close: a burst of black and white around it. */
export function yinBurst(w, e, t) {
  const P = e.def.attacks.burst; e.mem.burstCd = P.cd; e.faceTo(pick(e, t));
  iceMark(w, e.x, e.y, P.r, P.time, ['#16121f', '#16121f', WHITE]);
  e.startAction({ windup: P.time, pose: 2, active: 0.15, recover: 0.4, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, WHITE, 'spark'); },
    strike(w2, en) { hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', knockback: 260, color: WHITE }); w2.fx.ring(en.x, en.y, 30, P.r, WHITE, 0.32, 12); w2.fx.ring(en.x, en.y, 15, P.r * 0.8, '#16121f', 0.32, 12); bloom(w2, en.x, en.chestY(), 110, WHITE, 9); sfx(w2, 'explosion', en.x, { vol: 0.45, pitch: 1.1 }); if (w2.shake) w2.shake(7, 0.14); } });
}
// ---- NB_125 the twin-axe bear: the user's moves (user 2026-11-04: "บัฟเพิ่มพลังเร็วการฟันไล่ฟันรัวๆ"): warRage and warChase; warWhirl and warCross are the moves I chose for it.
const WAR_PAL = ['#1d4fc0', '#4fa8ff', '#e0f4ff'], WAR_C = '#4fa8ff';
const rageK = (e, f) => (e.mem.rageT > 0 ? e.def.attacks.rage[f] : 1);
/** The buff runs here: feet, cooldowns and the pause between attacks. */
export function warUpdate(w, e, dt) {
  const m = e.mem, H = e.def.attacks.rage, K = m.rageT > 0 ? H.cdK : 1;
  m.rageCd -= dt; m.chaseCd -= dt * K; m.whirlCd -= dt * K; m.crossCd -= dt * K;
  if (m.rageT > 0) { m.rageT -= dt; e.atkCd -= dt * (H.cdK - 1); }
  e.speed = e.baseSpeed * (e.phase === 2 ? e.def.phase2.speedMul : 1) * (m.rageT > 0 ? H.speedK : 1);
}
function warAura(w, e, time) {
  const wisps = []; for (let i = 0; i < 14; i++) wisps.push([Math.random() * TAU, rng.range(0.5, 1.15), Math.random(), rng.range(0.8, 1.5)]);
  spawnEffect(w, { x: e.x, y: e.y, life: time, topLayer: true,
    update(ef) { ef.x = e.x; ef.y = e.y; if (e._killed) ef.life = 0; },
    ground(ef, ctx) { const fade = Math.min(1, (time - ef.t) / 0.4, ef.t / 0.2), R = e.r * 2.3 * (1 + Math.sin(ef.t * 9) * 0.05); ctx.save(); ctx.globalAlpha = fade; ctx.translate(e.x, e.y); ctx.scale(1, 0.5); const G = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R); G.addColorStop(0, rgba(WAR_PAL[0], 0.6)); G.addColorStop(0.75, rgba(WAR_C, 0.4)); G.addColorStop(1, rgba(WAR_C, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.restore(); },
    top(ef, ctx) {
      const fade = Math.min(1, (time - ef.t) / 0.4, ef.t / 0.2), H = e.drawH * 1.05;
      ctx.save(); ctx.lineCap = 'round';
      for (const [a, K, ph, sp] of wisps) { const u = (ef.t * sp * 0.9 + ph) % 1, x = e.x + Math.cos(a + u * 2) * e.r * K, y = e.y - u * H, al = fade * Math.sin(u * Math.PI); ctx.strokeStyle = rgba(WAR_C, 0.75 * al); ctx.lineWidth = 11 * (1 - u) + 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(u * 9) * 8, y - 44); ctx.stroke(); ctx.strokeStyle = rgba(WAR_PAL[2], 0.9 * al); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(u * 9) * 8, y - 40); ctx.stroke(); }
      ctx.restore();
    } });
}
export function warRage(w, e, t) {
  const P = e.def.attacks.rage; e.mem.rageCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, WAR_PAL[2]);
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 1 });
  e.startAction({ windup: P.cast, pose: 2, active: 0.1, recover: 0.1, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, WAR_C, 'spark'); },
    strike(w2, en) { en.mem.rageT = P.time; warAura(w2, en, P.time); dress(w2, en, P.time, WAR_PAL); lightBurst(w2, en.x, en.y, 190, WAR_PAL, { rays: 9 }); bloom(w2, en.x, en.chestY(), 120, WAR_C, 9); w2.fx.ring(en.x, en.y, 30, 260, WAR_C, 0.35, 9); } });
}
export function warChase(w, e, t) { const P = e.def.attacks.chase; e.mem.chaseCd = P.cd; dress(w, e, Math.min(P.maxTime, 3) + P.time, WAR_PAL); chaseChop(w, e, t, P, () => WAR_PAL, { gapK: rageK(e, 'gapK'), dmgK: rageK(e, 'dmgK') }); }
/** Both axes out, it spins after a hero, cutting everything around it. */
export function warWhirl(w, e, t) {
  const P = e.def.attacks.whirl; e.mem.whirlCd = P.cd; e.faceTo(pick(e, t)); let flip = 0, tick = 0, turn = 0; dress(w, e, P.cast + P.time + 0.4, WAR_PAL);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, WAR_PAL[2]);
  e.startAction({ windup: P.cast, tel: w.fx.telegraphCircle(e.x, e.y, P.r, P.cast, { color: WAR_C, alpha: 0.24, light: false, follow: e }), pose: 2, active: P.time, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, WAR_C, 'spark'); },
    during(w2, en, dt) {
      flip -= dt; tick -= dt; if (flip <= 0) { flip = 0.08; en.facing = -(en.facing || 1); }
      const q = pick(en, t); if (en.distTo(q) > 50) { const a = en.angleTo(q), v = P.run * rageK(en, 'speedK') * dt; en.x += Math.cos(a) * v; en.y += Math.sin(a) * v; en.moving = true; }
      if (tick > 0) return; tick = P.tick * rageK(en, 'gapK'); turn += 0.9;
      hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg * rageK(en, 'dmgK')), { team: 'enemy', knockback: 70, color: WAR_C });
      for (let i = 0; i < 3; i++) swingArc(w2, en.x, en.y, turn + (i / 3) * TAU, P.r, WAR_C); shards(w2, en.x, en.y, 3, WAR_PAL, { R: 18, speed: 420 });
      sfx(w2, 'dash', en.x, { vol: 0.35, pitch: 1.2 });
    } });
}
/** Leaps at a hero and brings both axes down in an X. */
export function warCross(w, e, t) {
  const P = e.def.attacks.cross, q = pick(e, t), F = field(w, e, 4000), x0 = e.x, y0 = e.y, x1 = Math.max(F.x1, Math.min(F.x2, q.x)), y1 = Math.max(F.y1, Math.min(F.y2, q.y)), c = P.cast / (P.cast + P.air); e.mem.crossCd = P.cd; e.faceTo(q); dress(w, e, P.cast + P.air + 0.5, WAR_PAL);
  iceMark(w, x1, y1, P.r, P.cast + P.air, [WAR_C, WAR_PAL[0], WAR_PAL[2]]);
  e.startAction({ windup: P.cast + P.air, pose: 2, active: 0.12, recover: 0.5,
    windupTick(w2, en, dt, k) { if (k < c) { en.syMul = 1 - 0.2 * (k / c); return; } const u = (k - c) / (1 - c); en.syMul = 1; en.x = x0 + (x1 - x0) * u; en.y = y0 + (y1 - y0) * u; en.z = Math.sin(u * Math.PI) * P.high; },
    strike(w2, en) { en.z = 0; en.syMul = 1; hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg * rageK(en, 'dmgK')), { team: 'enemy', knockback: 250, color: WAR_C }); critSlash(w2, en.x, en.y, 0.8, P.r * 1.5, 40, WAR_PAL); critSlash(w2, en.x, en.y, -0.8, P.r * 1.5, 40, WAR_PAL); lightBurst(w2, en.x, en.y, P.r, WAR_PAL, { rays: 9 }); crackStar(w2, en.x, en.y, P.r * 1.2, 6, WAR_PAL); shards(w2, en.x, en.y, 12, WAR_PAL, { R: 22 }); w2.fx.ring(en.x, en.y, 30, P.r, WAR_PAL[2], 0.3, 9); sfx(w2, 'explosion', en.x, { vol: 0.5, pitch: 1 }); if (w2.shake) w2.shake(10, 0.18); },
    cancel(w2, en) { en.z = 0; en.syMul = 1; } });
}
// ---- A giant glowing staff swung around the boss, shared by NB_140 and NB_151. pal = [dark, mid, light].
function staffSweep(w, e, a, L, [dark, mid, light]) {
  const life = 0.28;
  spawnEffect(w, { x: e.x, y: e.y, life, topLayer: true, top(ef, ctx) {
    const u = Math.min(1, ef.t / life), k = Math.min(1, u * 2.4), s0 = a - 1.5, b = s0 + 3 * k * (2 - k), al = 1 - u * u * u, X = e.x, Y = e.y - e.drawH * 0.42;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, 0.72); ctx.lineCap = 'round';
    for (const [c, W, A] of [[dark, L * 0.3, 0.32], [mid, L * 0.19, 0.5], [light, L * 0.07, 0.75]]) { ctx.strokeStyle = rgba(c, A * al); ctx.lineWidth = W; ctx.beginPath(); ctx.arc(0, 0, L * 0.82, Math.max(s0, b - 1.9), b); ctx.stroke(); }
    ctx.rotate(b);
    const rod = (W, c) => { ctx.strokeStyle = c; ctx.lineWidth = W; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.stroke(); };
    rod(30, rgba(mid, 0.4 * al)); rod(17, rgba(dark, al)); rod(11, rgba(mid, al));
    ctx.globalCompositeOperation = 'lighter'; rod(4, rgba(WHITE, al));
    ctx.fillStyle = rgba(light, al); ctx.beginPath(); ctx.arc(L, 0, 15, 0, TAU); ctx.fill();
    ctx.restore();
  } });
}
/** Swings n times; on each swing the lanes are marked, then `fire(w, en, a, X, Y)` runs on each after P.tel. */
function laneSwings(w, e, t, P, n, pal, fire) {
  dress(w, e, P.cast + n * P.gap + P.tel + 0.6, pal);
  let k = 0, wait = 0; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, pal[2]);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.2 });
  e.startAction({ windup: P.cast, pose: 2, active: n * P.gap + P.tel + 0.1, recover: 0.45, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, pal[1], 'spark'); },
    during(w2, en, dt) {
      wait -= dt; if (wait > 0 || k >= n) return; wait = P.gap; k++;
      const q = pick(en, t), a0 = en.angleTo(q), X = en.x, Y = en.y; en.faceTo(q);
      staffSweep(w2, en, a0, 210, pal); sfx(w2, 'dash', X, { vol: 0.55, pitch: 0.9 });
      for (const d of P.fan) { const a = a0 + d; w2.fx.telegraphLine(X, Y, X + Math.cos(a) * P.len, Y + Math.sin(a) * P.len * 0.72, P.width, P.tel, { color: pal[1], alpha: 0.24, light: false }); spawnEffect(w2, { x: X, y: Y, life: P.tel + 0.03, update(ef, w3) { if (ef.t >= P.tel && !ef.go) { ef.go = true; if (!en._killed) fire(w3, en, a, X, Y); } } }); }
    } });
}
// ---- NB_140 the monkey: the user's moves (user 2026-11-04: "กระบองสายฟ้า และ กระบองไฟ ฟาดฟันเรืองแสงสวยๆ"): apeThunder and apeFlame; apePillar and apeFlurry are the moves I chose for it.
const APE_VOLT = [VOLT_D, VOLT, VOLT_L], APE_FIRE = [LAVA_R, LAVA_O, LAVA_Y];
export function apeThunder(w, e, t) {
  const P = e.def.attacks.thunder; e.mem.thunderCd = P.cd;
  laneSwings(w, e, t, P, more(e, P.n), APE_VOLT, (w3, en, a, X, Y) => { const x1 = X + Math.cos(a) * P.len, y1 = Y + Math.sin(a) * P.len * 0.72; hitLine(w3, en, X, Y, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', kind: 'lightning', color: VOLT, stun: P.stun, knockback: 50 }); groundBolt(w3, X, Y - 30, x1, y1 - 30, 60); gloryBeam(w3, X, Y, x1, y1, P.width * 0.7, APE_VOLT, { lift: 30 }); lightBurst(w3, x1, y1, 90, APE_VOLT, { rays: 5 }); shards(w3, x1, y1, 4, APE_VOLT, { R: 18, speed: 340 }); sfx(w3, 'lightning', X, { vol: 0.25, pitch: 1.2 }); });
}
export function apeFlame(w, e, t) {
  const P = e.def.attacks.flame; e.mem.flameCd = P.cd;
  laneSwings(w, e, t, P, more(e, P.n), APE_FIRE, (w3, en, a, X, Y) => {
    const x1 = X + Math.cos(a) * P.len, y1 = Y + Math.sin(a) * P.len * 0.72, L = hitLine(w3, en, X, Y, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', kind: 'fire', color: LAVA_O, knockback: 70 }) || [];
    for (const h of L) addEffect(h, 'burn', en);
    gloryBeam(w3, X, Y, x1, y1, P.width * 0.7, APE_FIRE, { lift: 30 }); glowMotes(w3, (X + x1) / 2, (Y + y1) / 2, P.len * 0.45, 1, [LAVA_O, LAVA_Y], { n: 14, H: 160 });
    spawnEffect(w3, { x: X, y: Y, life: P.blasts * 0.045 + 0.05, update(ef, w4) { const want = Math.min(P.blasts, Math.floor(ef.t / 0.045) + 1); while ((ef.n || 0) < want) { const i = ef.n = (ef.n || 0) + 1, u = i / P.blasts; fireBlast(w4, X + (x1 - X) * u, Y + (y1 - Y) * u, 62 + i * 9); } } });
    sfx(w3, 'explosion', X, { vol: 0.2, pitch: 1.3 });
  });
}
/** A giant staff of fire and lightning falls on each hero's marked spot. */
export function apePillar(w, e, t) {
  const P = e.def.attacks.pillar; e.mem.pillarCd = P.cd; e.faceTo(pick(e, t)); dress(w, e, P.cast + 0.5, APE_FIRE);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, LAVA_Y);
  e.startAction({ windup: P.cast, pose: 2, active: 0.15, recover: 0.4, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, LAVA_O, 'spark'); },
    strike(w2, en) {
      for (const q of w2.alivePlayers()) {
        const x = q.x, y = q.y, H = 1000; iceMark(w2, x, y, P.r, P.tel, [LAVA_O, LAVA_R, LAVA_Y]);
        spawnEffect(w2, { x, y, life: P.tel + 0.32, topLayer: true,
          update(ef, w3) { if (ef.t >= P.tel && !ef.go) { ef.go = true; if (en._killed) return; hitCircle(w3, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'fire', stun: P.stun, knockback: 170, color: LAVA_O }); fireBlast(w3, x, y, P.r * 1.2); skyBolt(w3, x, y, P.r); lightBurst(w3, x, y, P.r * 1.05, APE_FIRE, { rays: 9 }); crackStar(w3, x, y, P.r * 1.3, 5, APE_FIRE); shards(w3, x, y, 10, APE_VOLT, { R: 22 }); glowMotes(w3, x, y, P.r, 1.1, [LAVA_O, LAVA_Y, VOLT_L], { n: 16, H: 240 }); sfx(w3, 'explosion', x, { vol: 0.4, pitch: 0.9 }); if (w3.shake) w3.shake(8, 0.15); } },
          top(ef, ctx) {
            const u = Math.min(1, ef.t / P.tel), f = u * u * u, al = ef.t > P.tel ? Math.max(0, 1 - (ef.t - P.tel) / 0.32) : Math.min(1, u * 5), yB = y - 8 - H * (1 - f);
            ctx.save(); ctx.lineCap = 'round'; ctx.globalAlpha = al;
            for (const [c, W] of [[rgba(LAVA_O, 0.4), 78], [VOLT_D, 44], [LAVA_R, 34], [LAVA_O, 22]]) { ctx.strokeStyle = c; ctx.lineWidth = W; ctx.beginPath(); ctx.moveTo(x, yB - H); ctx.lineTo(x, yB); ctx.stroke(); }
            ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = VOLT_L; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x, yB - H); ctx.lineTo(x, yB); ctx.stroke();
            ctx.restore();
          } });
      }
    } });
}
export function apeFlurry(w, e, t) { const P = e.def.attacks.flurry; e.mem.flurryCd = P.cd; dress(w, e, Math.min(P.maxTime, 3) + P.time, APE_FIRE); chaseChop(w, e, t, P, (k) => (k % 2 ? APE_VOLT : APE_FIRE), { onCut(w2, en, a, k) { staffSweep(w2, en, a, 190, k % 2 ? APE_FIRE : APE_VOLT); shards(w2, en.x + Math.cos(a) * 170, en.y + Math.sin(a) * 110, 4, k % 2 ? APE_FIRE : APE_VOLT, { R: 18, speed: 340 }); } }); }
// ---- NB_151 the wandering tiger: all my moves (user 2026-11-04: "ออกแบบได้เลยขอสกิลเรืองแสงๆ"): a walker with a jade light; leaves, the bundle from his staff, the staff itself, footprints of light.
const JADE_PAL = ['#0f8a7a', '#5ff0d8', '#e0fff6'], TABI_C = '#5ff0d8';
/** A glowing jade leaf that spirals out from where it was thrown. */
function jadeLeaf(w, e, X0, Y0, a0, P, dir) {
  let X = X0, Y = Y0; const seen = new Set(), sd = Math.random() * 9;
  spawnEffect(w, { x: X, y: Y, life: P.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      const r = 40 + P.speed * ef.t, a = a0 + dir * P.spin * ef.t; X = X0 + Math.cos(a) * r; Y = Y0 + Math.sin(a) * r * 0.62; ef.x = X; ef.y = Y;
      if (Math.random() < dt * 6) w2.particles.burst('spark', X, Y - 55, 1, { colors: [WHITE, TABI_C], speed: 0.6 });
      for (const q of w2.alivePlayers()) { if (seen.has(q) || q.dashing || Math.hypot(q.x - X, (q.y - Y) * 1.5) > P.R + (q.r || 0)) continue; seen.add(q); dealDamage(w2, q, e.dmg(P.dmg), { source: e, team: 'enemy', kind: 'magic', color: TABI_C, knockback: 50, aoe: true }); w2.particles.burst('spark', q.x, q.y - 60, 6, { colors: [WHITE, TABI_C], speed: 1.5 }); }
    },
    top(ef, ctx) {
      const S = P.R * 1.25 * Math.min(1, ef.t / 0.15), fade = Math.min(1, (P.life - ef.t) / 0.3), rot = ef.t * 7 * dir + sd;
      const leaf = (m, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-S * m, 0); ctx.quadraticCurveTo(0, -S * 0.72 * m, S * m, 0); ctx.quadraticCurveTo(0, S * 0.72 * m, -S * m, 0); ctx.fill(); };
      ctx.save(); ctx.translate(X, Y - 55); ctx.globalAlpha = fade;
      const G = ctx.createRadialGradient(0, 0, 2, 0, 0, S * 1.7); G.addColorStop(0, rgba(TABI_C, 0.6)); G.addColorStop(1, rgba(TABI_C, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, S * 1.7, 0, TAU); ctx.fill();
      ctx.rotate(rot); leaf(1.08, JADE_PAL[0]); leaf(0.9, TABI_C); leaf(0.5, JADE_PAL[2]);
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.9); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-S * 0.9, 0); ctx.lineTo(S * 0.9, 0); ctx.stroke();
      ctx.restore();
    } });
}
export function jadeLeaves(w, e, t) {
  const P = e.def.attacks.leaves, rings = more(e, P.rings), a0 = rng.range(0, TAU); e.mem.leavesCd = P.cd; e.faceTo(pick(e, t)); let k = 0, wait = 0; dress(w, e, P.cast + rings * P.gap + 0.7, JADE_PAL);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, JADE_PAL[2]);
  sfx(w, 'portal', e.x, { vol: 0.5, pitch: 1.3 });
  e.startAction({ windup: P.cast, pose: 2, active: rings * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, TABI_C, 'spark'); },
    during(w2, en, dt) { wait -= dt; if (wait > 0 || k >= rings) return; wait = P.gap; for (let i = 0; i < P.n; i++) jadeLeaf(w2, en, en.x, en.y, a0 + k * 0.3 + (i / P.n) * TAU, P, k % 2 ? -1 : 1); k++; sfx(w2, 'dash', en.x, { vol: 0.45, pitch: 1.5 }); } });
}
/** The bundle on its staff flies up and bursts: seeds of light fall over the field onto marked spots. */
export function jadeBundle(w, e, t) {
  const P = e.def.attacks.bundle, n = more(e, P.n); e.mem.bundleCd = P.cd; e.faceTo(pick(e, t)); dress(w, e, P.cast + 0.8, JADE_PAL);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, JADE_PAL[2]);
  e.startAction({ windup: P.cast, pose: 2, active: 0.2, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, TABI_C, 'spark'); },
    strike(w2, en) {
      const F = field(w2, en, 4000), X = en.x, Y = en.y - en.drawH;
      bloom(w2, X, Y, 130, TABI_C, 12); w2.fx.ring(X, Y + en.drawH, 30, 240, TABI_C, 0.35, 8); sfx(w2, 'explosion', X, { vol: 0.35, pitch: 1.6 });
      spawnEffect(w2, { x: X, y: en.y, life: P.time + 0.1, update(ef, w3) {
        const want = Math.min(n, Math.floor((ef.t / P.time) * n));
        while ((ef.done || 0) < want && !en._killed) {
          const k = ef.done = (ef.done || 0) + 1, L = w3.alivePlayers(), q = k % 3 === 0 && L.length ? L[rng.int(0, L.length - 1)] : null, x = q ? q.x : rng.range(F.x1, F.x2), y = q ? q.y : rng.range(F.y1, F.y2), dx = rng.range(-120, 120);
          iceMark(w3, x, y, P.r, P.tel, [TABI_C, JADE_PAL[0], JADE_PAL[2]]);
          spawnEffect(w3, { x, y, life: P.tel + 0.02, topLayer: true,
            update(e2, w4) { if (e2.t >= P.tel && !e2.go) { e2.go = true; if (en._killed) return; hitCircle(w4, en, x, y, P.r, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', color: TABI_C, knockback: 60 }); lightBurst(w4, x, y, P.r * 0.7, JADE_PAL, { rays: 5 }); shards(w4, x, y, 3, JADE_PAL, { R: 16, speed: 280 }); bloom(w4, x, y - 24, P.r, TABI_C, 7); w4.fx.ring(x, y, 12, P.r, JADE_PAL[2], 0.24, 5); } },
            top(e2, ctx) { const u = Math.min(1, e2.t / P.tel), f = u * u, px = x + dx * (1 - f), py = y - 12 - 760 * (1 - f); const G = ctx.createRadialGradient(px, py, 2, px, py, 44); G.addColorStop(0, WHITE); G.addColorStop(0.3, JADE_PAL[2]); G.addColorStop(0.6, rgba(TABI_C, 0.7)); G.addColorStop(1, rgba(TABI_C, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(px, py, 44, 0, TAU); ctx.fill(); } });
        }
      } });
    } });
}
export function jadeStaff(w, e, t) {
  const P = e.def.attacks.staff; e.mem.staffCd = P.cd;
  laneSwings(w, e, t, P, more(e, P.rounds), JADE_PAL, (w3, en, a, X, Y) => { const x1 = X + Math.cos(a) * P.len, y1 = Y + Math.sin(a) * P.len * 0.72; hitLine(w3, en, X, Y, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', kind: 'magic', color: TABI_C, knockback: 70 }); critSlash(w3, (X + x1) / 2, (Y + y1) / 2 + 30, Math.atan2(y1 - Y, x1 - X), Math.hypot(x1 - X, y1 - Y) / 2, P.width * 0.75, JADE_PAL); gloryBeam(w3, X, Y, x1, y1, P.width * 0.6, JADE_PAL, { lift: 30 }); });
}
/** A footprint of light on the ground that bursts when its fuse runs out. */
function jadeStep(w, e, x, y, P, left) {
  spawnEffect(w, { x, y, life: P.fuse + 0.05,
    update(ef, w2) { if (ef.t >= P.fuse && !ef.go) { ef.go = true; if (e._killed) return; hitCircle(w2, e, x, y, P.r, e.dmg(P.burst), { team: 'enemy', kind: 'magic', color: TABI_C, knockback: 90 }); lightBurst(w2, x, y, P.r * 0.65, JADE_PAL, { rays: 4 }); glowMotes(w2, x, y, P.r, 0.8, [TABI_C, JADE_PAL[2]], { n: 8, H: 140 }); bloom(w2, x, y - 26, P.r, TABI_C, 8); w2.fx.ring(x, y, 12, P.r, JADE_PAL[2], 0.26, 6); } },
    ground(ef, ctx) {
      const u = Math.min(1, ef.t / P.fuse), R = P.r * (0.5 + 0.5 * u), pulse = 0.6 + 0.4 * Math.sin(ef.t * 20);
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.55);
      const G = ctx.createRadialGradient(0, 0, 2, 0, 0, R); G.addColorStop(0, rgba(JADE_PAL[2], 0.9 * pulse)); G.addColorStop(0.5, rgba(TABI_C, 0.6)); G.addColorStop(1, rgba(TABI_C, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.translate(left ? -9 : 9, 0); ctx.fillStyle = rgba(WHITE, 0.95); ctx.beginPath(); ctx.ellipse(0, 0, 19, 25, 0, 0, TAU); ctx.fill(); for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(i * 15, -32 + Math.abs(i) * 5, 7, 0, TAU); ctx.fill(); }
      ctx.restore();
    } });
}
/** Runs through a hero, twice; every step leaves a footprint of light that bursts behind it. */
export function jadeSteps(w, e, t) {
  const P = e.def.attacks.steps; e.mem.stepsCd = P.cd; let left = more(e, P.n), i = 0; dress(w, e, more(e, P.n) * (P.time + 0.5) + 0.6, JADE_PAL);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, JADE_PAL[2]);
  const go = (w2) => {
    const L = w2.alivePlayers(); if (e._killed || left-- <= 0 || !L.length) return;
    const q = L[i++ % L.length]; let lx = e.x, ly = e.y, side = false;
    runTrail(w2, e, 0.8, JADE_PAL);
    dashAttack(w2, e, q, { toTarget: true, overshoot: P.over, dist: P.dist, speed: P.speed, time: P.time, width: e.r * 2 + 24, dmg: P.dmg, kb: 130, color: TABI_C, recover: 0.1, pitch: 1.3,
      trail(w3, en) { if (Math.hypot(en.x - lx, en.y - ly) >= P.every) { lx = en.x; ly = en.y; side = !side; jadeStep(w3, en, lx, ly, P, side); } },
      end(w3) { go(w3); } });
  };
  go(w);
}

// ---- NEW MOVES (user 2026-11-08 after seeing the in-game stills)
function drawClub(ctx, x, y, R, rot, [dark, mid, light]) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.lineCap = 'round';
  const G = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 2.1); G.addColorStop(0, rgba(mid, 0.6)); G.addColorStop(1, rgba(mid, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R * 2.1, 0, TAU); ctx.fill();
  const rod = (W, c) => { ctx.strokeStyle = c; ctx.lineWidth = W; ctx.beginPath(); ctx.moveTo(-R * 1.1, 0); ctx.lineTo(R * 0.7, 0); ctx.stroke(); };
  rod(R * 0.62, rgba(dark, 0.6)); rod(R * 0.42, rgba(mid, 0.85));
  ctx.fillStyle = rgba(dark, 0.72); ctx.beginPath(); ctx.ellipse(R * 0.78, 0, R * 0.68, R * 0.52, 0, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(mid, 0.9); ctx.beginPath(); ctx.ellipse(R * 0.78, 0, R * 0.52, R * 0.38, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; rod(R * 0.12, rgba(light, 1)); ctx.fillStyle = rgba(light, 0.95); ctx.beginPath(); ctx.ellipse(R * 0.84, -R * 0.08, R * 0.26, R * 0.16, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
function clubShot(w, e, q, P, lock) {
  let x = e.x, y = e.y; const trail = [], v = Math.max(1400, e.distTo(q) / P.fly);
  spawnEffect(w, { x, y, life: P.fly + 0.5, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed || q.dead || q.downed) { ef.life = 0; lock.done = true; return; }
      const a = Math.atan2(q.y - y, q.x - x), s = v * dt; x += Math.cos(a) * s; y += Math.sin(a) * s; ef.x = x; ef.y = y; trail.push([x, y - 80]); if (trail.length > 12) trail.shift();
      if (ef.t >= P.fly + 0.46) lock.done = true;
      if (ef.done || q.dashing || Math.hypot(q.x - x, q.y - y) > 44 + (q.r || 0)) return;
      ef.done = true; ef.life = Math.min(ef.life, ef.t + 0.02); lock.done = true;
      dealDamage(w2, q, e.dmg(P.dmg), { source: e, team: 'enemy', kind: 'phys', color: AMBER, knockback: 340, aoe: true, heavy: true, stun: P.stun });
      lightBurst(w2, q.x, q.y, 150, BEAR_PAL, { rays: 9 }); shards(w2, q.x, q.y, 12, BEAR_PAL, { R: 24 }); crackStar(w2, q.x, q.y, 190, 6, BEAR_PAL); if (w2.shake) w2.shake(15, 0.26); if (w2.hitstop) w2.hitstop(0.06); sfx(w2, 'explosion', q.x, { vol: 0.8, pitch: 0.75 });
    },
    top(ef, ctx) {
      ctx.save(); ctx.lineCap = 'round'; for (let i = 1; i < trail.length; i++) { const u = i / trail.length; ctx.strokeStyle = rgba(AMBER, u * 0.55); ctx.lineWidth = 30 * u; ctx.beginPath(); ctx.moveTo(trail[i - 1][0], trail[i - 1][1]); ctx.lineTo(trail[i][0], trail[i][1]); ctx.stroke(); } ctx.restore();
      drawClub(ctx, x, y - 80, 58, ef.t * 22, BEAR_PAL);
    } });
}
/** NB_3: rushes at one locked hero and throws its club at them with all its strength. */
export function bearHurl(w, e, t) {
  const P = e.def.attacks.hurl, q = pick(e, t), lock = { done: false }, v = P.dist / P.dash; let T = 0, thrown = false; e.mem.hurlCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, AMBER);
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 1 }); lockSight(w, q, lock); dress(w, e, P.cast + P.dash + 0.7, BEAR_PAL);
  e.startAction({ windup: P.cast, pose: 2, active: P.dash + 0.06, recover: 0.75, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, AMBER, 'spark'); },
    during(w2, en, dt) {
      if (thrown) return; T += dt;
      if (q.dead || q.downed) { thrown = true; lock.done = true; return; }
      if (en.distTo(q) > P.stop && T < P.dash) { const a = en.angleTo(q), m = v * dt; en.x += Math.cos(a) * m; en.y += Math.sin(a) * m; en.moving = true; en.faceTo(q); if (w2.clampToArena) w2.clampToArena(en); w2.particles.burst('spark', en.x, en.y - 20, 2, { colors: [WHITE, AMBER, LEAF], speed: 1.1 }); return; }
      thrown = true; en.faceTo(q); clubShot(w2, en, q, P, lock); sfx(w2, 'dash', en.x, { vol: 0.8, pitch: 0.8 });
    },
    cancel() { lock.done = true; } });
}
/** NB_28: glowing sword cuts of every colour, all over the field. Each is marked first. */
export function craneBlades(w, e, t) {
  const P = e.def.attacks.blades, rounds = more(e, P.rounds); let k = 0, wait = 0; e.mem.bladesCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[2]);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.7 }); dress(w, e, P.cast + rounds * P.gap + P.tel + 0.5, JADE_BEAM);
  e.startAction({ windup: P.cast, pose: 2, active: rounds * P.gap + P.tel + 0.1, recover: 0.45, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, ARROW_C[Math.floor(u * 6.9)], 'spark'); },
    during(w2, en, dt) {
      wait -= dt; if (wait > 0 || k >= rounds) return; wait = P.gap;
      const F = field(w2, en, P.reach), L = w2.alivePlayers();
      for (let i = 0; i < P.n; i++) {
        const q = i < 2 && L.length ? L[(k + i) % L.length] : null, cx = q ? q.x : rng.range(F.x1, F.x2), cy = q ? q.y : rng.range(F.y1, F.y2), a = rng.range(0, Math.PI), c = ARROW_C[(k * 2 + i) % ARROW_C.length], H = P.len / 2, x0 = cx - Math.cos(a) * H, y0 = cy - Math.sin(a) * H, x1 = cx + Math.cos(a) * H, y1 = cy + Math.sin(a) * H, pal = [c, c, '#ffffff'];
        glowLane(w2, x0, y0, a, P.len, P.width, P.tel, pal);
        spawnEffect(w2, { x: cx, y: cy, life: P.tel + 0.05, update(ef, w3) { if (ef.t < P.tel || ef.go) return; ef.go = true; if (en._killed) return; hitLine(w3, en, x0, y0, x1, y1, P.width, en.dmg(P.dmg), { team: 'enemy', color: c, knockback: 40 }); prismCut(w3, cx, cy, a, P.len * 1.15, P.width * 1.1, c); shards(w3, cx, cy, 4, pal, { R: 16, speed: 300 }); if (i === 0) sfx(w3, 'dash', cx, { vol: 0.5, pitch: 1.8 }); } });
      }
      k++;
    } });
}
/** NB_29: rings of light in seven colours, shot all around. */
export function catPrism(w, e, t) {
  const P = e.def.attacks.prism, rings = more(e, P.rings); let k = 0, wait = 0; e.mem.prismCd = P.cd; e.faceTo(pick(e, t));
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, ARROW_C[2]);
  sfx(w, 'portal', e.x, { vol: 0.6, pitch: 1.5 }); auraOn(w, e, P.cast + rings * P.gap + 0.6, ['#7a3cff', '#ff9a3a', '#fff4c8']); glowMotes(w, e.x, e.y, e.r * 3, P.cast + rings * P.gap + 0.6, ARROW_C, { follow: e, n: 28, H: e.drawH });
  e.startAction({ windup: P.cast, pose: 2, active: rings * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, ARROW_C[Math.floor(u * 6.9)], 'spark'); },
    during(w2, en, dt) {
      wait -= dt; if (wait > 0 || k >= rings) return; wait = P.gap;
      for (let i = 0; i < P.n; i++) { const a = (i / P.n) * TAU + k * 0.2, c = ARROW_C[(i + k) % ARROW_C.length]; glowOrb(w2, en, { x: en.x + Math.cos(a) * 40, y: en.y + Math.sin(a) * 24, angle: a, speed: P.speed, dmg: P.dmg, color: c, core: '#ffffff', life: P.life, radius: P.radius, size: 1.25, kind: 'magic', z: en.drawH * 0.5 }); }
      lightBurst(w2, en.x, en.y, 120, ['#7a3cff', ARROW_C[k % ARROW_C.length], '#ffffff'], { rays: 6, life: 0.4 }); k++; sfx(w2, 'dash', en.x, { vol: 0.5, pitch: 1.6 });
    } });
}
/** One glowing fang that curves after its locked hero. A dash goes through it. */
function fangShot(w, e, q, a0, P, c) {
  let x = e.x, y = e.y - e.drawH * 0.1, a = a0; const trail = [], pal = [c, c, '#ffffff'];
  spawnEffect(w, { x, y, life: P.life, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      if (!ef.spent && !q.dead && !q.downed) { const want = Math.atan2(q.y - y, q.x - x); let d = want - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; const tr = P.turn * (1 + ef.t) * dt; a += Math.max(-tr, Math.min(tr, d)); }
      x += Math.cos(a) * P.speed * dt; y += Math.sin(a) * P.speed * dt; ef.x = x; ef.y = y; trail.push([x, y - 60]); if (trail.length > 10) trail.shift();
      if (ef.spent || q.dead || q.downed || q.dashing || Math.hypot(q.x - x, (q.y - y) * 1.4) > P.R + (q.r || 0)) return;
      ef.spent = true; ef.life = Math.min(ef.life, ef.t + 0.02);
      dealDamage(w2, q, e.dmg(P.dmg), { source: e, team: 'enemy', kind: 'magic', dmgType: 'magic', color: c, knockback: 110, aoe: true }); lightBurst(w2, q.x, q.y, 80, pal, { rays: 5, life: 0.4 }); shards(w2, q.x, q.y, 4, pal, { R: 16, speed: 300 }); sfx(w2, 'explosion', q.x, { vol: 0.25, pitch: 1.6 });
    },
    top(ef, ctx) {
      const R = P.R * 1.15 * Math.min(1, ef.t / 0.1); ctx.save(); ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) { const u = i / trail.length; ctx.strokeStyle = rgba(c, u * 0.5); ctx.lineWidth = 16 * u; ctx.beginPath(); ctx.moveTo(trail[i - 1][0], trail[i - 1][1]); ctx.lineTo(trail[i][0], trail[i][1]); ctx.stroke(); }
      ctx.translate(x, y - 60); ctx.rotate(a);
      const H = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 1.9); H.addColorStop(0, rgba(c, 0.6)); H.addColorStop(1, rgba(c, 0)); ctx.fillStyle = H; ctx.beginPath(); ctx.arc(0, 0, R * 1.9, 0, TAU); ctx.fill();
      const fang = (L, B, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(L, 0); ctx.quadraticCurveTo(L * 0.1, -B * 1.3, -L, -B * 0.5); ctx.quadraticCurveTo(-L * 0.7, B * 0.1, -L, B * 0.5); ctx.quadraticCurveTo(L * 0.1, B * 0.25, L, 0); ctx.fill(); };
      fang(R, R * 0.72, rgba(c, 0.55)); fang(R * 0.86, R * 0.56, rgba(c, 0.95)); ctx.globalCompositeOperation = 'lighter'; fang(R * 0.68, R * 0.3, rgba('#ffffff', 0.95));
      ctx.restore();
    } });
}
/** NB_85: locks on one hero and shoots a fan of glowing fangs in every colour at them. */
export function sabFangs(w, e, t) {
  const P = e.def.attacks.fangs, n = more(e, P.n), q = pick(e, t), lock = { done: false }; let k = 0, wait = 0; e.mem.fangsCd = P.cd; e.faceTo(q);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, SAB_L);
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 1.4 }); lockSight(w, q, lock); dress(w, e, P.cast + n * P.gap + 0.5, SAB_PAL);
  e.startAction({ windup: P.cast, pose: 2, active: n * P.gap + 0.1, recover: 0.5, windupTick(w2, en, dt, u) { chargeAura(w2, en, dt, u, ARROW_C[Math.floor(u * 6.9)], 'spark'); },
    during(w2, en, dt) {
      wait -= dt; if (wait > 0 || k >= n) return; wait = P.gap; en.faceTo(q);
      fangShot(w2, en, q, en.angleTo(q) + (k / Math.max(1, n - 1) - 0.5) * 1.5, P, ARROW_C[k % ARROW_C.length]); k++; if (k >= n) lock.done = true; sfx(w2, 'dash', en.x, { vol: 0.45, pitch: 1.5 + k * 0.05 });
    },
    cancel() { lock.done = true; } });
}
