// WATER CLAN skills (user 2026-11-02: "ให้พวกบริวาร ปล่อยสกิลได้บ้าง รวมถึงบอส ปล่อยสกิลธาตุน้ำสุดโหด แบบน้ำจับขัง นานๆ").
// AI 'fish' = a floating minion's base AI (def.fishBase: harpy / shaman / sprite) + its own water skill (def.skill {id, cd, ...}) on a timer.
// waterPrison: a circle under the prey, whoever is still inside is shut in a water sphere: cannot move or act for `hold` s and loses a share of its max HP (never the last point, the real damage is what her army does meanwhile); safe from a new prison for a few seconds after. The boss's move = KITS.ev_koi (bosses_ch1.js).
import { spawnEffect } from './entity.js';
import { hitCircle, hitLine, applyStatus } from './combat.js';
import { rgba } from '../core/render.js';
import { sfx, rayToBounds, TAU } from './enemy_ai.js';
import { groundHazard } from './enemy_v2_fx.js';
import { chargeAura, bloom, glowOrb } from './bosses_v4_fx.js';
import { glowZone, pillar, castAura } from './boss_sig_fx.js';
import { rng } from '../core/math.js';

const C = '#6fd8ff', C2 = '#d8f8ff', WHITE = '#ffffff';
const alive = (t) => t && !t.dead && !t.downed;

/** Shut one hero in a water sphere (the look of Chen Gong's Water Prison, in the enemy's colours). */
function shut(w, src, t, hold, pct) {   // pct = share of max HP lost per second inside, so it scales with the player and never kills from full on its own
  if (!alive(t) || !t.status) return false;
  t.status.stun = Math.max(t.status.stun || 0, hold);
  applyStatus(t, { wet: true, source: src });
  t._prisonSafe = w.time + hold + 5;
  const X = t.x, Y = t.y, h = (t.height || 90) * (t.scaleK || 1); let tick = 0;
  sfx(w, 'ice', X, { pitch: 0.55, vol: 0.7 });
  w.particles.burst('spark', X, Y - h * 0.5, 18, { colors: [WHITE, C2, C], speed: 1.6 });
  spawnEffect(w, { x: X, y: Y, life: hold + 0.4, topLayer: true,
    update(e, w2, dt) {
      if (e.t >= hold || !alive(t)) { if (!e.burst) { e.burst = true; e.life = e.t + 0.4; e.end = e.t; w2.particles.burst('spark', X, Y - h * 0.5, 20, { colors: [WHITE, C2, C], speed: 1.8 }); sfx(w2, 'ice', X, { pitch: 1.4, vol: 0.4 }); } return; }
      t.x = X; t.y = Y; t.vx = t.vy = 0;
      tick -= dt;
      if (tick <= 0) { tick = 0.5; const hurt = Math.max(1, Math.round((t.maxHp || 100) * pct * 0.5)); t.hp = Math.max(1, t.hp - hurt); w2.fx.number(t.x, t.y - h - 20, hurt, { color: C }); }
    },
    top(e, ctx, w2) {
      const u = e.end != null ? (e.t - e.end) / 0.4 : 0, k = Math.min(1, e.t * 6) * (1 - u), T = (w2 && w2.time) || e.t, R = h * 0.72 * (1 + u * 0.6), cy = Y - h * 0.5, wob = 1 + 0.04 * Math.sin(T * 7);
      if (k <= 0.01) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(X - R * 0.3, cy - R * 0.3, R * 0.1, X, cy, R);
      g.addColorStop(0, rgba(C2, 0.35 * k)); g.addColorStop(0.7, rgba(C, 0.25 * k)); g.addColorStop(1, rgba(C, 0.55 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X, cy, R * wob, R / wob, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(C2, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(X, cy, R * wob, R / wob, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba(WHITE, 0.7 * k); ctx.beginPath(); ctx.ellipse(X - R * 0.35, cy - R * 0.45, R * 0.22, R * 0.1, -0.6, 0, TAU); ctx.fill();
      for (let i = 0; i < 7; i++) { const q = (T * 0.9 + i / 7) % 1; ctx.strokeStyle = rgba(C2, 0.8 * k * Math.sin(q * Math.PI)); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X + Math.sin(i * 2.3) * R * 0.5, cy + R * 0.6 - q * R * 1.2, 3 + (i % 3) * 2, 0, TAU); ctx.stroke(); }
      ctx.restore();
    },
    lights(e, L) { L.add(X, Y - h * 0.5, 180, { color: C, intensity: 0.6, glow: 0.4 }); } });
  return true;
}
/** Circles under up to n heroes; when they close, whoever stands inside is caught. -> how many circles. */
export function waterPrison(w, src, o) {
  const prey = w.alivePlayers().filter((t) => !(t._prisonSafe > w.time)).sort(() => Math.random() - 0.5).slice(0, o.n);
  for (const t of prey) {
    const x = t.x, y = t.y;
    glowZone(w, x, y, o.r, o.time, C); if (o.onMark) o.onMark(w, x, y);
    src.trackTel(w.fx.telegraphCircle(x, y, o.r, o.time, { color: C, alpha: 0.3, light: false, onDone: (w2) => {
      if (src._killed) return;
      pillar(w2, x, y, o.r, C, 1.2); if (o.onClose) o.onClose(w2, x, y);
      for (const q of w2.alivePlayers()) if (Math.hypot(q.x - x, (q.y - y) * 1.6) <= o.r + (q.r || 0) && !(q._prisonSafe > w2.time) && shut(w2, src, q, o.hold, o.pct) && o.onCaught) o.onCaught(w2, q, o.hold);
    } }));
  }
  return prey.length;
}
/** The boss move, KITS.ev_koi. */
export function koiPrison(w, e, t) {
  const P = e.def.attacks.prison, n = P.n + (e.phase === 2 ? 2 : 0), m = e.mem;
  m.prisonCd = P.cd;
  e.faceTo(t); sfx(w, 'ice', e.x, { vol: 0.7, pitch: 0.4 });
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, C2);
  castAura(w, e, P.cast, C);
  e.startAction({ windup: P.cast, pose: 2, light: C, active: 0.2, recover: 0.7,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, C, 'frost'); },
    strike(w2, en) { waterPrison(w2, en, { n, r: P.r, time: P.time, hold: P.hold, pct: P.pct }); bloom(w2, en.x, en.chestY(), 300, C, 18); if (w2.fx.flashScreen) w2.fx.flashScreen(C, 0.25, 0.3); sfx(w2, 'portal', en.x, { vol: 0.6, pitch: 0.7 }); } });
}
const orb = (w, en, a, o) => glowOrb(w, en, { x: en.x + Math.cos(a) * 26, y: en.y + Math.sin(a) * 16, angle: a, speed: o.speed, dmg: o.dmg, color: o.color || C, core: C2, life: o.life || 2.6, radius: o.radius || 13, size: o.size || 1, kind: 'ice', z: en.drawH * 0.5, homing: o.homing || 0, homingRange: 700, hitOpts: o.hitOpts });
/** One cast of a minion's own skill. */
export const SKILLS = {
  spray(w, e, t, S) { act(e, 0.45, C, (w2, en) => { const a0 = en.angleTo(alive(en.target) ? en.target : t); for (let i = -1; i <= 1; i++) orb(w2, en, a0 + i * 0.28, { speed: 430, dmg: en.def.dmg * 0.7, hitOpts: { slow: { amt: 0.2, dur: 1.2 } } }); }); },
  spikes(w, e, t, S) { act(e, 0.65, '#ffe07a', (w2, en) => { for (let i = 0; i < S.n; i++) orb(w2, en, (i / S.n) * TAU, { speed: 460, dmg: en.def.dmg, color: '#ffe07a', radius: 11, life: 1.6 }); w2.fx.ring(en.x, en.y, 20, 150, '#ffe07a', 0.4, 5); }); },
  jet(w, e, t, S) {
    const a = e.angleTo(t), len = Math.min(S.len, rayToBounds(w, e.x, e.y, a, 0)), x2 = e.x + Math.cos(a) * len, y2 = e.y + Math.sin(a) * len;
    e.trackTel(w.fx.telegraphLine(e.x, e.y, x2, y2, 46, S.time)); e.faceTo(t);
    e.startAction({ windup: S.time, pose: 2, light: C, active: 0.2, recover: 0.4,
      strike(w2, en) { hitLine(w2, en, en.x, en.y, x2, y2, 46, en.dmg(en.def.dmg), { kind: 'ice', color: C, slow: { amt: 0.25, dur: 1.2 } }); for (let i = 1; i <= 6; i++) w2.particles.burst('spark', en.x + (x2 - en.x) * i / 6, en.y + (y2 - en.y) * i / 6 - 30, 3, { colors: [WHITE, C], speed: 1.2 }); sfx(w2, 'ice', en.x, { vol: 0.4, pitch: 1.5 }); } });
  },
  wave(w, e, t, S) {
    e.trackTel(w.fx.telegraphCircle(e.x, e.y, S.r, S.time, { color: C })); e.faceTo(t);
    e.startAction({ windup: S.time, pose: 2, light: C, active: 0.2, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, C, 'frost'); },
      strike(w2, en) { hitCircle(w2, en, en.x, en.y, S.r, en.dmg(en.def.dmg), { kind: 'ice', color: C, slow: { amt: 0.3, dur: 2 } }); w2.fx.ring(en.x, en.y, 20, S.r, C, 0.5, 8); sfx(w2, 'ice', en.x, { vol: 0.5, pitch: 0.8 }); } });
  },
  bubble(w, e, t, S) { act(e, 0.5, C, (w2, en) => orb(w2, en, en.angleTo(alive(en.target) ? en.target : t), { speed: 300, dmg: en.def.dmg, radius: 20, size: 1.5, life: 3.4, homing: 2, hitOpts: { slow: { amt: 0.35, dur: 2 } } })); },
  sting(w, e, t, S) {
    e.trackTel(w.fx.telegraphCircle(t.x, t.y, S.r, S.time, { color: '#ff9ac8' })); const x = t.x, y = t.y; e.faceTo(t);
    e.startAction({ windup: 0.4, pose: 2, light: '#ff9ac8', active: 0.1, recover: 0.4, strike() {} });
    spawnEffect(w, { x, y, life: S.time + 0.1, update(ef, w2) { if (ef.t >= S.time && !ef.done && !e._killed) { ef.done = true; hitCircle(w2, e, x, y, S.r, e.dmg(e.def.dmg || 6), { kind: 'ice', color: '#ff9ac8', stun: S.stun }); w2.fx.ring(x, y, 10, S.r, '#ff9ac8', 0.4, 5); } } });
  },
  whirl(w, e, t, S) {
    const x = t.x, y = t.y;
    e.trackTel(w.fx.telegraphCircle(x, y, S.r, S.time, { color: C })); e.faceTo(t);
    e.startAction({ windup: S.time, pose: 2, light: C, active: 0.2, recover: 0.5,
      strike(w2, en) {
        groundHazard(w2, en, x, y, { kind: 'ice', r: S.r, life: S.life, tick: 0.5, dps: S.dps });
        spawnEffect(w2, { x, y, life: S.life, update(ef, w3, dt) { for (const q of w3.alivePlayers()) { const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy); if (d < S.r && d > 12) { q.x += (dx / d) * S.pull * dt; q.y += (dy / d) * S.pull * dt; } } if (Math.random() < 0.6) w3.fx.ring(x, y, S.r, 18, C, 0.35, 3); } });
        sfx(w2, 'ice', x, { vol: 0.5, pitch: 0.5 });
      } });
  },
  trap(w, e, t, S) {
    e.faceTo(t); if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 30, S.label, C2);
    e.startAction({ windup: 0.6, pose: 2, light: C, active: 0.2, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, C, 'frost'); },
      strike(w2, en) { waterPrison(w2, en, { n: 1, r: 95, time: S.time, hold: S.hold, pct: S.pct }); } });
  },
};
function act(e, windup, color, strike) {
  if (e.target) e.faceTo(e.target);
  e.startAction({ windup, pose: 2, light: color, active: 0.15, recover: 0.35, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color, 'frost'); }, strike });
}
let BASE = null;
export const AI_FISH = {
  fish: {
    think(w, e, dt, t, sm) {
      const def = e.def, m = e.mem, S = def.skills ? def.skills[(m.ski || 0) % def.skills.length] : def.skill;   // def.skills: taken in turn (data/enemies_whale.js)
      if (m.sk == null) m.sk = rng.range(1, S.cd);
      m.sk -= dt;
      if (m.sk <= 0 && e.distTo(t) < (S.reach || 620)) { m.sk = S.cd + rng.range(0, 1.5); m.ski = (m.ski || 0) + 1; SKILLS[S.id](w, e, t, S); return; }
      BASE[def.fishBase || 'harpy'].think(w, e, dt, t, sm);
    },
  },
};
/** enemy.js hands in the shared AI table (no import cycle). */
export function fishUseTable(AI) { BASE = AI; }
