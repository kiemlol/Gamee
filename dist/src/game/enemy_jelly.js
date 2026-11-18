// STARRY SEA skills (user 2026-11-03: "อยากให้บริวารและบอสแมงกระพุนปล่อยสกิลสีสันสวยงามเรืองแสง เกี่ยวกับดวงดาวและท้องทะเล ให้โหดๆหน่อย สกิลยากๆสวยๆ"). Added to the AI 'fish' skill table (game/enemy_fish.js), used by data/enemies_jelly.js def.skills.
// Minions: starfan (fan of star shots), meteor (falling stars), tidering (rings to dash through), constellation (star points, then beams between them), starmine (stars that chase, then burst), pearlbeam (one long beam).
// The boss moves (KITS.ev_jelly, bosses_ch1.js): jellyConstellation, jellyGalaxy, jellyAbyss, jellySupernova. Supernova hits the whole field except two glowing bubbles of sea, and breaking her weak point (boss_weak.js) stops it. All telegraphed, and a dash gets through. Must NOT import enemy.js.
import { spawnEffect } from './entity.js';
import { hitCircle, hitLine, dealDamage, applyStatus } from './combat.js';
import { rgba } from '../core/render.js';
import { sfx, TAU } from './enemy_ai.js';
import { chargeAura, bloom, glowOrb } from './bosses_v4_fx.js';
import { glowZone, pillar, meteor, glowWave, beamCharge, beamFire, vortex, castAura } from './boss_sig_fx.js';
import { SKILLS } from './enemy_fish.js';
import { rng } from '../core/math.js';

export const VIO = '#b98aff', AQUA = '#5ff0ff', STAR = '#ffe9a0', WHITE = '#ffffff';
const alive = (t) => t && !t.dead && !t.downed;
const clampIn = (w, x, y) => { const b = w.arena && w.arena.bounds; return b ? [Math.max(b.x + 20, Math.min(b.x + b.w - 20, x)), Math.max(b.y + 10, Math.min(b.y + b.h - 10, y))] : [x, y]; };
/** A four-pointed star of light that opens and fades. */
export function sparkle(w, x, y, size, color, life = 0.5) {
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = ef.t / life, k = Math.sin(Math.min(1, u) * Math.PI), R = size * (0.5 + 0.7 * u), r = R * 0.12;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.rotate(u * 0.8);
    const G = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.7); G.addColorStop(0, rgba(color, 0.6 * k)); G.addColorStop(1, rgba(color, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R * 0.7, 0, TAU); ctx.fill();
    for (const [c, m, a] of [[color, 1, 0.9], [WHITE, 0.6, 1]]) { ctx.fillStyle = rgba(c, a * k); ctx.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * m : R * m, a2 = (i / 8) * TAU; ctx.lineTo(Math.cos(a2) * q, Math.sin(a2) * q * 0.9); } ctx.closePath(); ctx.fill(); }
    ctx.restore();
  } });
}
function act(e, windup, color, go, part = 'holy') {
  if (e.target) e.faceTo(e.target);
  e.startAction({ windup, pose: 2, light: color, active: 0.15, recover: 0.35, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color, part); }, strike: go });
}
/** One falling star on a marked spot. */
function fallStar(w, e, x, y, o) {
  const c = o.color || VIO;
  glowZone(w, x, y, o.r, o.time, c); meteor(w, x, y, o.time, c);
  e.trackTel(w.fx.telegraphCircle(x, y, o.r, o.time, { color: c, alpha: 0.3, light: false, onDone: (w2) => {
    if (e._killed) return;
    hitCircle(w2, e, x, y, o.r, e.dmg(o.dmg), { team: 'enemy', kind: 'magic', color: c, stun: o.stun, slow: o.slow });
    pillar(w2, x, y, o.r, c, 0.9); sparkle(w2, x, y - 30, o.r * 1.1, STAR, 0.5);
    w2.particles.burst('spark', x, y - 20, 12, { colors: [WHITE, STAR, c], speed: 1.8 }); sfx(w2, 'portal', x, { vol: 0.3, pitch: 1.6 });
  } }));
}
/** Star points joined by beams: shown first, fired when the time is up. `pts` in world space. */
function drawConstellation(w, e, pts, o) {
  const c = o.color || VIO;
  for (const p of pts) sparkle(w, p[0], p[1] - 20, 40, STAR, o.time + 0.15);
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    beamCharge(w, x0, y0, x1, y1, o.width, o.time, c);
    e.trackTel(w.fx.telegraphLine(x0, y0, x1, y1, o.width, o.time, { color: c, alpha: 0.25, light: false, onDone: (w2) => {
      if (e._killed) return;
      hitLine(w2, e, x0, y0, x1, y1, o.width, e.dmg(o.dmg), { team: 'enemy', kind: 'magic', color: c, slow: o.slow, stun: o.stun });
      beamFire(w2, x0, y0, x1, y1, o.width, c);
      if (i === 0) { if (w2.shake) w2.shake(3, 0.1); sfx(w2, 'portal', x0, { vol: 0.35, pitch: 1.8 }); }
    } }));
  }
}
const zigzag = (w, x, y, n, step) => { const out = [], a = rng.range(0, TAU), dx = Math.cos(a), dy = Math.sin(a) * 0.6, mid = (n - 1) / 2; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, d = (i - mid) * step; out.push(clampIn(w, x + dx * d - dy * s * step * 0.5, y + dy * d + dx * s * step * 0.3)); } return out; };
/** Rolling rings from a point; each hits a hero once. */
function tideRings(w, e, X, Y, o) {
  spawnEffect(w, { x: X, y: Y, life: o.n * o.gap + o.life + 0.1, update(ef, w2) {
    const R = ef.rings = ef.rings || [];
    while (R.length < o.n && ef.t >= R.length * o.gap) { R.push({ t0: ef.t, hit: new Set() }); glowWave(w2, X, Y, o.speed, o.life, o.width, R.length % 2 ? VIO : AQUA); sfx(w2, 'ice', X, { vol: 0.4, pitch: 0.7 }); }
    if (e._killed) return;
    for (const r of R) { const age = ef.t - r.t0; if (age > o.life) continue; const rad = age * o.speed;
      for (const q of w2.alivePlayers()) { if (r.hit.has(q) || Math.abs(Math.hypot(q.x - X, (q.y - Y) * 1.6) - rad) > o.width * 0.5 + (q.r || 0)) continue; r.hit.add(q);
        dealDamage(w2, q, e.dmg(o.dmg), { source: e, team: 'enemy', kind: 'ice', color: AQUA, slow: o.slow || { amt: 0.3, dur: 1.2 }, aoe: true }); } }
  } });
}
/** Stars that follow a hero, then stop and burst. */
function chaseMine(w, e, t, o) {
  let x = e.x, y = e.y; const c = o.color || STAR, end = o.follow + o.lock;
  spawnEffect(w, { x, y, life: end + 0.1, topLayer: true,
    update(ef, w2, dt) {
      if (e._killed) { ef.life = 0; return; }
      if (ef.t < o.follow && alive(t)) { const dx = t.x - x, dy = t.y - y, d = Math.hypot(dx, dy) || 1, v = Math.min(d, o.speed * dt); x += (dx / d) * v; y += (dy / d) * v; }
      if (ef.t >= o.follow && !ef.tel) { ef.tel = true; e.trackTel(w2.fx.telegraphCircle(x, y, o.r, o.lock, { color: c, alpha: 0.35, light: false })); }
      if (ef.t >= end && !ef.boom) { ef.boom = true; hitCircle(w2, e, x, y, o.r, e.dmg(o.dmg), { team: 'enemy', kind: 'magic', color: c, stun: o.stun }); pillar(w2, x, y, o.r, c, 0.8); sparkle(w2, x, y - 40, o.r, WHITE, 0.45); sfx(w2, 'portal', x, { vol: 0.35, pitch: 1.5 }); }
    },
    top(ef, ctx, w2) {
      const T = (w2 && w2.time) || ef.t, R = 15 + 3 * Math.sin(T * 9), Y = y - 46;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const G = ctx.createRadialGradient(x, Y, 0, x, Y, R * 3.2); G.addColorStop(0, rgba(WHITE, 0.95)); G.addColorStop(0.3, rgba(c, 0.8)); G.addColorStop(1, rgba(VIO, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(x, Y, R * 3.2, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(WHITE, 0.95); ctx.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? R * 0.3 : R * 1.5, a = (i / 8) * TAU + T * 2; ctx.lineTo(x + Math.cos(a) * q, Y + Math.sin(a) * q); } ctx.closePath(); ctx.fill();
      ctx.restore();
    },
    lights(ef, L) { L.add(x, y - 46, 130, { color: c, intensity: 0.5, glow: 0.3 }); } });
}
Object.assign(SKILLS, {
  starfan(w, e, t, S) {
    act(e, 0.45, VIO, (w2, en) => { const a0 = en.angleTo(alive(en.target) ? en.target : t), mid = (S.n - 1) / 2; for (let i = 0; i < S.n; i++) glowOrb(w2, en, { x: en.x, y: en.y, angle: a0 + (i - mid) * S.spread, speed: S.speed || 480, dmg: en.def.dmg * 0.75, color: i % 2 ? AQUA : VIO, core: WHITE, life: 2.2, radius: 12, size: 1.1, kind: 'magic', z: en.drawH * 0.5 }); sparkle(w2, en.x, en.y - en.drawH * 0.5, 50, STAR, 0.35); sfx(w2, 'portal', en.x, { vol: 0.3, pitch: 1.7 }); });
  },
  meteor(w, e, t, S) {
    if (S.label && w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 30, S.label, STAR);
    const tx = t.x, ty = t.y;
    act(e, 0.55, VIO, (w2, en) => { for (let i = 0; i < S.n; i++) { const a = rng.range(0, TAU), d = i ? rng.range(S.spread * 0.3, S.spread) : 0, q = clampIn(w2, tx + Math.cos(a) * d, ty + Math.sin(a) * d * 0.6); fallStar(w2, en, q[0], q[1], { r: S.r, time: S.time + i * 0.14, dmg: en.def.dmg, stun: S.stun }); } });
  },
  tidering(w, e, t, S) {
    act(e, 0.5, AQUA, (w2, en) => { bloom(w2, en.x, en.y, 200, AQUA, 12); tideRings(w2, en, en.x, en.y, { n: S.n, gap: S.gap || 0.6, speed: S.speed || 480, life: S.life || 1.2, width: S.width || 50, dmg: en.def.dmg }); }, 'frost');
  },
  constellation(w, e, t, S) {
    const x = t.x, y = t.y;
    act(e, 0.45, VIO, (w2, en) => drawConstellation(w2, en, zigzag(w2, x, y, S.n, S.step || 170), { time: S.time, width: S.width || 40, dmg: en.def.dmg, slow: { amt: 0.25, dur: 1 } }));
  },
  starmine(w, e, t, S) {
    act(e, 0.45, STAR, (w2, en) => { const L = w2.alivePlayers(); for (let i = 0; i < S.n; i++) chaseMine(w2, en, L[i % L.length] || t, { follow: S.follow || 1.6, lock: S.lock || 0.45, speed: S.speed || 210, r: S.r, dmg: en.def.dmg, stun: S.stun }); });
  },
  pearlbeam(w, e, t, S) {
    const a = e.angleTo(t), x0 = e.x, y0 = e.y, x1 = x0 + Math.cos(a) * S.len, y1 = y0 + Math.sin(a) * S.len;
    const q = clampIn(w, x1, y1);
    e.faceTo(t); beamCharge(w, x0, y0, q[0], q[1], S.width, S.time, STAR);
    e.trackTel(w.fx.telegraphLine(x0, y0, q[0], q[1], S.width, S.time, { color: STAR, alpha: 0.28, light: false }));
    e.startAction({ windup: S.time, pose: 2, light: STAR, active: 0.15, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, STAR, 'holy'); },
      strike(w2, en) { hitLine(w2, en, x0, y0, q[0], q[1], S.width, en.dmg(en.def.dmg * 1.2), { team: 'enemy', kind: 'magic', color: STAR }); beamFire(w2, x0, y0, q[0], q[1], S.width, STAR); sparkle(w2, x0, y0 - 40, 90, WHITE, 0.4); sfx(w2, 'portal', x0, { vol: 0.5, pitch: 1.3 }); } });
  },
});
// ---- the boss
function bossCast(w, e, t, P, color, mem, part, go) {
  e.mem[mem] = P.cd; e.faceTo(t);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, color);
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 1.3 });
  castAura(w, e, P.cast, color);
  e.startAction({ windup: P.cast, pose: 2, light: color, active: 0.2, recover: 0.6, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color, part); }, strike: go });
}
/** A constellation around every hero, round after round, each where the hero stands then. */
export function jellyConstellation(w, e, t) {
  const P = e.def.attacks.constellation, n = P.rounds + (e.phase === 2 ? 1 : 0);
  bossCast(w, e, t, P, VIO, 'consCd', 'holy', (w2, en) => {
    if (w2.fx.flashScreen) w2.fx.flashScreen(VIO, 0.18, 0.25);
    spawnEffect(w2, { x: en.x, y: en.y, life: n * P.gap + 0.1, update(ef, w3) { const i = Math.floor(ef.t / P.gap); while ((ef.done || 0) <= i && (ef.done || 0) < n && !en._killed) { ef.done = (ef.done || 0) + 1; for (const q of w3.alivePlayers().slice(0, P.max)) drawConstellation(w3, en, zigzag(w3, q.x, q.y, P.pts, P.step), { time: P.time, width: P.width, dmg: P.dmg, slow: { amt: 0.3, dur: 1.2 } }); } } });
  });
}
/** Arms of stars spin out of her in a spiral: walk through the gaps. */
export function jellyGalaxy(w, e, t) {
  const P = e.def.attacks.galaxy, arms = P.arms + (e.phase === 2 ? 1 : 0);
  bossCast(w, e, t, P, AQUA, 'galaxyCd', 'holy', (w2, en) => {
    bloom(w2, en.x, en.y - en.drawH * 0.5, 360, VIO, 18);
    const dir = rng.chance(0.5) ? 1 : -1, a0 = rng.range(0, TAU);
    spawnEffect(w2, { x: en.x, y: en.y, life: P.shots * P.gap + 0.1, update(ef, w3) {
      const i = Math.floor(ef.t / P.gap);
      while ((ef.done || 0) <= i && (ef.done || 0) < P.shots && !en._killed) {
        const k = ef.done = (ef.done || 0) + 1;
        for (let m = 0; m < arms; m++) glowOrb(w3, en, { x: en.x, y: en.y, angle: a0 + dir * k * P.spin + (m / arms) * TAU, speed: P.speed, dmg: P.dmg, color: m % 2 ? AQUA : VIO, core: WHITE, life: P.life, radius: 13, size: 1.15, kind: 'magic', z: en.drawH * 0.5 });
        if (k % 3 === 0) sfx(w3, 'portal', en.x, { vol: 0.25, pitch: 1.9 });
      }
    } });
  });
}
/** Everyone is dragged toward the deep, stars fall on them, then rings of sea roll out. */
export function jellyAbyss(w, e, t) {
  const P = e.def.attacks.abyss;
  bossCast(w, e, t, P, AQUA, 'abyssCd', 'frost', (w2, en) => {
    const X = en.x, Y = en.y;
    vortex(w2, X, Y, P.r, P.time, AQUA);
    spawnEffect(w2, { x: X, y: Y, life: P.time, update(ef, w3, dt) { if (en._killed) return; for (const q of w3.alivePlayers()) { if (q.dashing) continue; const dx = X - q.x, dy = Y - q.y, d = Math.hypot(dx, dy); if (d > 60) { q.x += (dx / d) * P.force * dt; q.y += (dy / d) * P.force * dt; } } } });
    for (const q of w2.alivePlayers()) fallStar(w2, en, q.x + (X - q.x) * 0.35, q.y + (Y - q.y) * 0.35, { r: P.starR, time: P.time, dmg: P.dmg, color: VIO });
    spawnEffect(w2, { x: X, y: Y, life: P.time + 0.1, update(ef, w3) { if (ef.t >= P.time && !ef.go && !en._killed) { ef.go = true; pillar(w3, X, Y, P.r * 0.5, AQUA, 1.2); tideRings(w3, en, X, Y, { n: P.rings + (en.phase === 2 ? 1 : 0), gap: P.gap, speed: P.speed, life: P.life, width: P.width, dmg: P.dmg }); } } });
  });
}
/** SUPERNOVA (phase 2): a long charge, then the whole field burns except two bubbles of sea. Stand in one, dash through it, or break her weak point: that stops the charge. */
export function jellySupernova(w, e, t) {
  const P = e.def.attacks.supernova; e.mem.novaCd = P.cd; e.faceTo(t);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, STAR);
  sfx(w, 'boss_roar', e.x, { vol: 1, pitch: 0.8 }); castAura(w, e, P.cast, STAR);
  if (w.fx.flashScreen) w.fx.flashScreen(VIO, 0.25, 0.4);
  const a = rng.range(0, TAU), safe = [];
  for (let i = 0; i < P.safe; i++) { const an = a + (i / P.safe) * TAU, q = clampIn(w, e.x + Math.cos(an) * P.safeDist, e.y + Math.sin(an) * P.safeDist * 0.5); safe.push(q); }
  e.mem.novaSafe = safe;
  for (const [x, y] of safe) { glowZone(w, x, y, P.safeR, P.cast, AQUA); sparkle(w, x, y - 60, 70, AQUA, 0.7); e.trackTel(w.fx.telegraphCircle(x, y, P.safeR, P.cast, { color: AQUA, alpha: 0.35, light: false })); }
  e.startAction({ windup: P.cast, pose: 2, light: STAR, active: 0.2, recover: 1.2,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, STAR, 'holy'); if (Math.random() < dt * 8) sparkle(w2, en.x + rng.range(-1, 1) * en.r * 2.4, en.y - rng.range(0, 1) * en.drawH * 1.2, 50 + 50 * k, k > 0.6 ? WHITE : STAR, 0.4); },
    strike(w2, en) {
      for (const q of w2.alivePlayers()) { if (safe.some(([x, y]) => Math.hypot(q.x - x, (q.y - y) * 1.6) <= P.safeR + (q.r || 0))) continue; dealDamage(w2, q, en.dmg(P.dmg), { source: en, team: 'enemy', kind: 'magic', color: STAR, aoe: true }); if (q.status) applyStatus(q, { burn: true, source: en }); }
      if (w2.fx.flashScreen) w2.fx.flashScreen('#fff6d8', 0.7, 0.5); if (w2.shake) w2.shake(24, 0.7); if (w2.hitstop) w2.hitstop(0.1);
      bloom(w2, en.x, en.chestY(), 900, STAR, 40);
      for (const c of [VIO, AQUA, STAR]) glowWave(w2, en.x, en.y, 1100 + rng.range(-200, 200), 0.9, 60, c);
      for (let i = 0; i < 14; i++) sparkle(w2, en.x + rng.range(-700, 700), en.y - rng.range(-160, 480), rng.range(60, 150), i % 2 ? STAR : AQUA, rng.range(0.4, 0.9));
      sfx(w2, 'explosion', en.x, { vol: 1, pitch: 0.5 });
    } });
}
