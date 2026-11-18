// STORM CLAN skills (user 2026-11-03: "ให้ออกแบบ บริวารและบอสมีสกิลหลากหลาย ปล่อยสายฟ้าปล่อยน้ำ"). Added to the AI 'fish' skill table (game/enemy_fish.js), used by data/enemies_whale.js def.skills.
// Lightning: bolt, stormcall, chain, nova. Water: fan, geyser, rainfall. The boss moves (KITS.ev_whale, bosses_ch1.js): whaleThunderfall, whaleTsunami, whaleChainstorm. All glow (boss_sig_fx) and all are telegraphed except the chain, which a dash or distance beats.
import { spawnEffect } from './entity.js';
import { hitCircle, applyStatus, dealDamage } from './combat.js';
import { rgba } from '../core/render.js';
import { sfx, TAU } from './enemy_ai.js';
import { lightningStrike, groundHazard } from './enemy_v2_fx.js';
import { chargeAura, bloom, glowOrb } from './bosses_v4_fx.js';
import { glowZone, pillar, glowWave, castAura } from './boss_sig_fx.js';
import { SKILLS } from './enemy_fish.js';
import { rng } from '../core/math.js';

const WATER = '#6fd8ff', WATER2 = '#d8f8ff', BOLT = '#ffe07a', BOLT2 = '#fff6b0', WHITE = '#ffffff';
const alive = (t) => t && !t.dead && !t.downed;
const chest = (q) => q.y - (q.drawH || q.height || 90) * 0.5;
const clampIn = (w, x, y) => { const b = w.arena && w.arena.bounds; return b ? [Math.max(b.x + 20, Math.min(b.x + b.w - 20, x)), Math.max(b.y + 10, Math.min(b.y + b.h - 10, y))] : [x, y]; };
function act(e, windup, color, strike, part = 'spark') {
  if (e.target) e.faceTo(e.target);
  e.startAction({ windup, pose: 2, light: color, active: 0.15, recover: 0.35, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color, part); }, strike });
}
/** One glowing bolt from the sky onto a marked spot. */
function strike(w, e, x, y, o) {
  glowZone(w, x, y, o.r, o.time, BOLT);
  lightningStrike(w, e, x, y, { r: o.r, time: o.time, dmg: o.dmg, stun: o.stun, color: BOLT });
  spawnEffect(w, { x, y, life: o.time + 0.1, update(ef, w2) { if (ef.t >= o.time && !ef.done && !e._killed) { ef.done = true; pillar(w2, x, y, o.r, BOLT, 0.8); } } });
}
/** A bolt jumps from one to the next: `hops` heroes, nearest first, one hit each. */
function chainFrom(w, e, o) {
  let from = { x: e.x, y: e.y - (e.drawH || 100) * 0.5 }, left = o.hops, wait = 0; const hit = new Set();
  sfx(w, 'thunder', e.x, { vol: 0.5, pitch: 1.5 });
  spawnEffect(w, { x: e.x, y: e.y, life: o.hops * o.gap + 0.3, update(ef, w2, dt) {
    if (e._killed || left <= 0) return;
    wait -= dt; if (wait > 0) return; wait = o.gap;
    const L = w2.alivePlayers().filter((q) => !hit.has(q) && Math.hypot(q.x - from.x, q.y - from.y) < o.reach).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
    left--; const t = L[0]; if (!t) { hit.clear(); return; }   // nobody new in reach: it may come back to the first hero on its next jump
    hit.add(t); const y2 = chest(t);
    w2.fx.lightning(from.x, from.y, t.x, y2, BOLT, 0.26); w2.fx.lightning(from.x, from.y, t.x, y2, WHITE, 0.16);
    w2.fx.light(t.x, y2, 180, BOLT, 0.4, 1); w2.particles.burst('spark', t.x, y2, 10, { colors: [WHITE, BOLT, BOLT2], speed: 1.6 });
    hitCircle(w2, e, t.x, t.y, 34, e.dmg(o.dmg), { team: 'enemy', kind: 'lightning', stun: o.stun, knockback: 40 });
    sfx(w2, 'thunder', t.x, { vol: 0.3, pitch: 1.7 });
    from = { x: t.x, y: y2 };
  } });
}
Object.assign(SKILLS, {
  // ---- lightning
  bolt(w, e, t, S) { const x = t.x, y = t.y; act(e, 0.4, BOLT, (w2, en) => strike(w2, en, x, y, { r: S.r, time: S.time, dmg: en.def.dmg, stun: S.stun })); },
  stormcall(w, e, t, S) {
    if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 30, S.label, BOLT2);
    const tx = t.x, ty = t.y;
    act(e, 0.7, BOLT, (w2, en) => { for (let i = 0; i < S.n; i++) { const a = rng.range(0, TAU), d = i ? rng.range(S.spread * 0.3, S.spread) : 0, q = clampIn(w2, tx + Math.cos(a) * d, ty + Math.sin(a) * d * 0.6); strike(w2, en, q[0], q[1], { r: S.r, time: S.time + i * 0.14, dmg: en.def.dmg, stun: S.stun }); } });
  },
  chain(w, e, t, S) { act(e, 0.55, BOLT, (w2, en) => chainFrom(w2, en, { hops: S.hops, gap: 0.14, reach: S.reach, dmg: en.def.dmg, stun: S.stun })); },
  nova(w, e, t, S) {
    e.trackTel(w.fx.telegraphCircle(e.x, e.y, S.r, S.time, { color: BOLT })); e.faceTo(t);
    e.startAction({ windup: S.time, pose: 2, light: BOLT, active: 0.2, recover: 0.5, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, BOLT, 'spark'); },
      strike(w2, en) {
        hitCircle(w2, en, en.x, en.y, S.r, en.dmg(en.def.dmg), { team: 'enemy', kind: 'lightning', color: BOLT, stun: S.stun });
        w2.fx.ring(en.x, en.y, 20, S.r, BOLT, 0.45, 8); bloom(w2, en.x, en.y - 40, S.r, BOLT, 12);
        for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; w2.fx.lightning(en.x, en.y - 40, en.x + Math.cos(a) * S.r, en.y + Math.sin(a) * S.r * 0.6, i % 2 ? WHITE : BOLT, 0.24); }
        sfx(w2, 'thunder', en.x, { vol: 0.5, pitch: 1.4 });
      } });
  },
  // ---- water
  fan(w, e, t, S) {
    act(e, 0.45, WATER, (w2, en) => { const a0 = en.angleTo(alive(en.target) ? en.target : t), mid = (S.n - 1) / 2; for (let i = 0; i < S.n; i++) glowOrb(w2, en, { x: en.x, y: en.y, angle: a0 + (i - mid) * S.spread, speed: 460, dmg: en.def.dmg * 0.7, color: WATER, core: WATER2, life: 2.2, radius: 12, size: 1, kind: 'ice', z: en.drawH * 0.5, hitOpts: { slow: { amt: 0.2, dur: 1.2 } } }); sfx(w2, 'ice', en.x, { vol: 0.35, pitch: 1.4 }); }, 'frost');
  },
  geyser(w, e, t, S) {
    const a = e.angleTo(t), x0 = t.x, y0 = t.y;
    act(e, 0.4, WATER, (w2, en) => { for (let i = 0; i < S.n; i++) { const q = clampIn(w2, x0 + Math.cos(a) * i * S.r * 1.4, y0 + Math.sin(a) * i * S.r * 0.9), T = S.time + i * S.gap;
      glowZone(w2, q[0], q[1], S.r, T, WATER);
      en.trackTel(w2.fx.telegraphCircle(q[0], q[1], S.r, T, { color: WATER, alpha: 0.3, light: false, onDone: (w3) => { if (en._killed) return; hitCircle(w3, en, q[0], q[1], S.r, en.dmg(en.def.dmg), { team: 'enemy', kind: 'ice', color: WATER, knockback: 120, slow: { amt: 0.3, dur: 1.5 } }); pillar(w3, q[0], q[1], S.r, WATER, 0.9); sfx(w3, 'ice', q[0], { vol: 0.35, pitch: 0.8 }); } })); } }, 'frost');
  },
  rainfall(w, e, t, S) {
    const x = t.x, y = t.y;
    act(e, 0.5, WATER, (w2, en) => {
      groundHazard(w2, en, x, y, { kind: 'ice', r: S.r, life: S.life, tick: 0.5, dps: S.dps });
      spawnEffect(w2, { x, y, life: S.life, topLayer: true,
        update(ef, w3, dt) { for (const q of w3.alivePlayers()) if (Math.hypot(q.x - x, (q.y - y) * 1.6) < S.r) { if (q.status) applyStatus(q, { slow: { amt: 0.25, dur: 0.5 } }); } },
        top(ef, ctx) {
          const k = Math.min(1, ef.t * 4) * Math.min(1, (S.life - ef.t) * 3); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WATER2, 0.7 * k); ctx.lineWidth = 2.5;
          for (let i = 0; i < 26; i++) { const u = (ef.t * 1.6 + i * 0.137) % 1, X = x + Math.sin(i * 12.9) * S.r, Y = y + Math.cos(i * 7.3) * S.r * 0.55 - (1 - u) * 300; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X - 5, Y + 26); ctx.stroke(); }
          ctx.restore();
        } });
      sfx(w2, 'ice', x, { vol: 0.3, pitch: 0.6 });
    }, 'frost');
  },
});
// ---- the boss
function bossCast(w, e, t, P, color, mem, part, go) {
  e.mem[mem] = P.cd; e.faceTo(t);
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 40, P.label, color);
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 1.1 });
  castAura(w, e, P.cast, color);
  e.startAction({ windup: P.cast, pose: 2, light: color, active: 0.2, recover: 0.6, windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color, part); }, strike: go });
}
/** Bolts on every hero, round after round, each round where they stand then. */
export function whaleThunderfall(w, e, t) {
  const P = e.def.attacks.thunderfall, n = P.rounds + (e.phase === 2 ? 1 : 0);
  bossCast(w, e, t, P, BOLT, 'thunderCd', 'spark', (w2, en) => {
    if (w2.fx.flashScreen) w2.fx.flashScreen(BOLT2, 0.2, 0.25);
    spawnEffect(w2, { x: en.x, y: en.y, life: n * P.gap + 0.1, update(ef, w3) { const i = Math.floor(ef.t / P.gap); while ((ef.done || 0) <= i && (ef.done || 0) < n && !en._killed) { ef.done = (ef.done || 0) + 1; for (const q of w3.alivePlayers()) strike(w3, en, q.x, q.y, { r: P.r, time: P.time, dmg: P.dmg, stun: P.stun }); } } });
  });
}
/** Rings of water roll out from the whale, one after another; jump the ring with a dash. Each ring hits a hero once and soaks him. */
export function whaleTsunami(w, e, t) {
  const P = e.def.attacks.tsunami, n = P.n + (e.phase === 2 ? 1 : 0);
  bossCast(w, e, t, P, WATER, 'tsunamiCd', 'frost', (w2, en) => {
    bloom(w2, en.x, en.y, 320, WATER, 18); sfx(w2, 'portal', en.x, { vol: 0.6, pitch: 0.6 });
    const X = en.x, Y = en.y;
    spawnEffect(w2, { x: X, y: Y, life: n * P.gap + P.life + 0.1, update(ef, w3) {
      const R = ef.rings = ef.rings || [];
      while (R.length < n && ef.t >= R.length * P.gap) { R.push({ t0: ef.t, hit: new Set() }); glowWave(w3, X, Y, P.speed, P.life, P.width, WATER); sfx(w3, 'ice', X, { vol: 0.5, pitch: 0.5 }); }
      if (en._killed) return;
      for (const r of R) { const age = ef.t - r.t0; if (age > P.life) continue; const rad = age * P.speed;
        for (const q of w3.alivePlayers()) { if (r.hit.has(q) || Math.abs(Math.hypot(q.x - X, (q.y - Y) * 1.6) - rad) > P.width * 0.5 + (q.r || 0)) continue; r.hit.add(q);
          const before = q.hp; dealDamage(w3, q, en.dmg(P.dmg), { source: en, team: 'enemy', kind: 'ice', color: WATER, slow: { amt: 0.35, dur: 1.5 }, aoe: true }); if (q.hp < before && q.status) applyStatus(q, { wet: true, source: en }); } }
    } });
  });
}
/** The big chain: a bolt leaps between the heroes and comes back again. */
export function whaleChainstorm(w, e, t) {
  const P = e.def.attacks.chainstorm;
  bossCast(w, e, t, P, BOLT, 'chainCd', 'spark', (w2, en) => chainFrom(w2, en, { hops: P.hops + (en.phase === 2 ? 2 : 0), gap: P.gap, reach: P.reach, dmg: P.dmg, stun: P.stun }));
}
