// V5 boss kits: five more beast bosses (alternate biome bosses, see BOSS_ROTATION in data/enemies.js). Same contract
// as bosses_v4.js and merged into KITS by bosses.js. All numbers live in BOSSES[id].attacks (editor Bosses tab).
//   Mumu      dream-bubble spiral, snore shockwave, drowsy dream puddles (slow). P2: plush minions, double bubbles.
//   Shishimaru stone-ball roll, roar slam + wave, shrine rockfall. P2: a stone pup that copies his slams.
//   Scarabus  burrow ambush, sun-ball charge, sand vortexes. P2: sun-disk laser + beetle guards.
//   Nimbulo   blowhole rain, cloud dive passes, tail-splash wave. P2 THUNDERSTORM: stunning lightning keeps falling.
//   Lumedusa  tentacle shock (stun), starfall, orbiting star orbs. P2 SPLIT: 3 mini jellies pop off + chain lightning.
// Must NOT import enemy.js.
import { rng, clamp } from '../core/math.js';
import { hitCircle, kill } from './combat.js';
import { rgba, glow, drawShadow } from '../core/render.js';
import { AI, sfx, impactFx, inBounds, rayToBounds, TAU } from './enemy_ai.js';
import { dashAttack } from './enemy_ai_v2.js';
import { lightningStrike } from './enemy_v2_fx.js';
import { live, spotsAround, summon, hide } from './bosses_v2.js';
import { shockwave } from './bosses_fx.js';
import { spawnEffect } from './entity.js';
import { runeDisc, sparkle, chargeAura, bloom, glowOrb, glowBeam, whirlpool, chainZap, glowPool, glowRain } from './bosses_v4_fx.js';

const DEG = Math.PI / 180;
const C = {
  dream: '#c8a0ff', stone: '#ffd88a', sun: '#ffd24a', rain: '#8fd0ff', star: '#9fd8ff',
};
const SAND_PAL = { floor: '#3a2410', a: '#e0c48a', b: '#c9a46a', line: '#3a2410', hi: '#fff0c0', dust: ['#e0c48a', '#c9a46a', '#f0dcae'] };
/** Rune disc under the boss while it winds up (kit.ground). */
function windupDisc(ctx, w, e, color) {
  if (e._killed || e.mem.hidden) return;
  if (e.state === 'windup' && e.charge) runeDisc(ctx, e.x, e.y, e.r * 1.9, w.time * 2, e.charge || color, 0.35 + 0.65 * e.chargeK);
  else if (e.phase === 2) runeDisc(ctx, e.x, e.y, e.r * 1.7, w.time, color, 0.18, 8);
}
const airShadow = (ctx, e, top) => {
  if (!(e.mem.hidden && e.z > 0) || e._killed) return;
  const k = clamp(1 - e.z / top, 0, 1), R = 60 + 90 * k;
  drawShadow(ctx, e.x, e.y, R * 1.3, R * 0.5, 0.2 + 0.35 * k);
};

// =================================================================== generic telegraphed building blocks
/** Circle slam around the boss (+ optional shockwave ring + extra on-hit fn). A {r, time, dmg, wave?, stun?} */
function slamAt(w, e, t, A, color, o = {}) {
  const wu = e.phase === 2 ? A.time * 0.85 : A.time;
  const tel = w.fx.telegraphCircle(e.x, e.y, A.r, wu, { follow: e });
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: o.pitch || 1.0 });
  e.startAction({ windup: wu, tel, pose: 2, light: color, active: 0.3, recover: 0.8,
    windupTick(w2, en, dt, k) { en.syMul = 1 + 0.06 * k; chargeAura(w2, en, dt, k, color, o.part || 'spark'); },
    strike(w2, en) {
      en.syMul = 1;
      hitCircle(w2, en, en.x, en.y, A.r, en.dmg(A.dmg), Object.assign({ team: 'enemy', knockback: 260, heavy: true, kind: o.kind || 'phys' }, A.stun ? { stun: A.stun } : null, o.hit || null));
      impactFx(w2, en.x, en.y, A.r, color, 14);
      bloom(w2, en.x, en.y, A.r * 1.2, color, 16);
      if (A.wave) shockwave(w2, en, en.x, en.y, { r0: A.r, r1: A.wave.r1, speed: A.wave.speed, width: A.wave.width, dmg: A.wave.dmg, color, delay: 0.3, kind: o.kind || 'phys' });
      if (o.after) o.after(w2, en);
    } });
}
/** n glowing drops on and around the heroes. A {count, r, time, dmg} */
function rainOn(w, e, t, A, color, o = {}) {
  const n = (Array.isArray(A.count) ? rng.int(A.count[0], A.count[1]) : A.count) + (e.phase === 2 ? (o.p2 || 2) : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 110, 360);
  sfx(w, o.sound || 'boss_roar', e.x, { vol: 0.5, pitch: o.pitch || 1.3 });
  e.startAction({ windup: o.wu || 0.65, pose: 2, light: color, active: 0.4, recover: 0.5,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color, o.part || 'spark'); },
    strike(w2, en) {
      spots.forEach((q, i) => glowRain(w2, en, q.x, q.y, { r: A.r, time: A.time + i * 0.09, dmg: A.dmg, color, core: o.core, kind: o.kind || 'magic', hit: o.hit, size: o.size || 1.1, onLand: o.onLand }));
      bloom(w2, en.x, en.y - en.drawH * 0.8, 240, color, 12);
    } });
}
/** Lobbed puddle-makers. A {count, r, time, dmg, life, slow?, dps?} */
function lobPools(w, e, t, A, color, deep, o = {}) {
  const n = (Array.isArray(A.count) ? rng.int(A.count[0], A.count[1]) : A.count) + (e.phase === 2 ? 1 : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 140, 330);
  e.startAction({ windup: 0.5, pose: 2, light: color, active: 0.3, recover: 0.45,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color, o.part || 'spark'); },
    strike(w2, en) {
      spots.forEach((q, i) => glowRain(w2, en, q.x, q.y, { r: A.r, time: A.time + i * 0.12, dmg: A.dmg, color, kind: o.kind || 'magic', size: 1.2,
        onLand: (w3, x, y) => glowPool(w3, en, x, y, { r: A.r, life: A.life, color, deep, dps: A.dps || 0, slow: A.slow ? { amt: A.slow, dur: 0.7 } : null, kind: o.kind || 'magic', healEnemies: o.healEnemies || 0 }) }));
      sfx(w2, 'hit', en.x, { vol: 0.6, pitch: 0.6 });
    } });
}
/** Summon action. A {summon, pool, max, cd} */
function callMinions(w, e, t, A, label, color, cdKey) {
  e.mem[cdKey] = A.cd || 15;
  e.faceTo(t);
  let ringT = 0;
  e.startAction({ windup: 0.7, pose: 2, light: color, active: 0.9, recover: 0.4,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color); },
    strike(w2, en) { summon(w2, en, A, label, color); w2.shake(6, 0.5); sfx(w2, 'boss_roar', en.x, { vol: 0.9, pitch: 1.3 }); },
    during(w2, en, dt) { ringT -= dt; if (ringT <= 0) { ringT = 0.2; w2.fx.ring(en.x, en.y - en.drawH * 0.6, 20, 300, color, 0.5, 7); } } });
}
const canSummon = (w, e, A, cdKey) => e.mem[cdKey] <= 0 && w.enemyCount() < A.max - 2;
/** Glowing ring of orbs (optionally spiralling). A {n, speed, dmg, life, spin?, slow?} */
function orbRing(w, e, t, A, color, o = {}) {
  e.faceTo(t);
  sfx(w, 'portal', e.x, { vol: 0.5, pitch: 1.4 });
  let second = null;
  e.startAction({ windup: 0.7, pose: 2, light: color, active: o.double ? 0.8 : 0.3, recover: 0.5,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color, o.part || 'magic'); },
    strike(w2, en) {
      const off = rng.range(0, TAU), spin = (A.spin || 0) * (rng.chance(0.5) ? 1 : -1);
      fire(w2, en, off, spin);
      if (o.double) second = { t: 0.45, off: off + Math.PI / A.n, spin: -spin };
      bloom(w2, en.x, en.chestY(), 180, color, 12);
    },
    during(w2, en, dt) { if (!second) return; second.t -= dt; if (second.t <= 0) { fire(w2, en, second.off, second.spin); second = null; } } });
  function fire(w2, en, off, spin) {
    const list = [];
    for (let i = 0; i < A.n; i++) {
      const a = off + (i / A.n) * TAU;
      const p = glowOrb(w2, en, { x: en.x + Math.cos(a) * 40, y: en.y + Math.sin(a) * 24, angle: a, speed: A.speed, dmg: A.dmg, color, life: A.life, radius: 15, size: 1.2,
        kind: o.kind || 'magic', z: en.drawH * 0.4, hitOpts: A.slow ? { slow: { amt: A.slow, dur: 1.2 } } : null });
      if (p) list.push(p);
    }
    if (spin) spinOrbs(w2, list, spin, A.life);
    sfx(w2, 'portal', en.x, { vol: 0.6, pitch: 1.1 });
  }
}
/** Bend live orbs into spirals (rad/s) for their lifetime. */
function spinOrbs(w, list, spin, life) {
  return spawnEffect(w, { x: 0, y: 0, life, update(e, w2, dt) {
    for (const p of list) { if (p.dead) continue; p.angle += spin * dt; p.vx = Math.cos(p.angle) * p.speed; p.vy = Math.sin(p.angle) * p.speed; }
  } });
}
/** Glowing sweeping beam action. A {time, dur, dmg, width, len, sweep} */
function beamAct(w, e, t, A, color, o = {}) {
  const a0 = e.angleTo(t), dir = rng.chance(0.5) ? 1 : -1, sweep = A.sweep * dir, start = a0 - sweep * 0.35;
  const len = Math.min(A.len, rayToBounds(w, e.x, e.y, start, 0));
  const tels = [w.fx.telegraphLine(e.x, e.y, e.x + Math.cos(start) * len, e.y + Math.sin(start) * len, A.width + 24, A.time),
    w.fx.telegraphCone(e.x, e.y, start + sweep / 2, Math.abs(sweep), Math.min(1000, len), A.time, { alpha: 0.3, light: false })];
  e.faceTo(t);
  sfx(w, 'laser', e.x, { vol: 0.4, pitch: 0.9 });
  e.startAction({ windup: A.time, tels, pose: 2, light: color, active: A.dur, recover: 0.7,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, color, 'holy'); },
    strike(w2, en) {
      glowBeam(w2, en, { angle: start, sweep, dur: A.dur, dmg: A.dmg, width: A.width, len: A.len, color, kind: o.kind || 'magic', mouth: o.mouth || 0.5, hit: o.hit });
      w2.shake(6, 0.4);
      sfx(w2, 'laser', en.x, { vol: 1, pitch: 0.8 });
    } });
}
/** Underground ambush (burrow / dive): tunnel toward a hero, rumble under a red circle, erupt. A {dig, speed, maxT, r, time, dmg} */
function burrowAct(w, e, t, A, color, dust, o = {}) {
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 0.9 });
  let ph = 0, T = 0, tx = 0, ty = 0, trailT = 0;
  e.startAction({ windup: A.dig, pose: 2, light: color, active: A.maxT + A.time + 0.6, recover: 0.9,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.7 * k; en.alpha = 1 - 0.85 * k; if (Math.random() < dt * 40) w2.particles.emit('dust', en.x + rng.range(-en.r, en.r), en.y, { n: 1, colors: dust }); },
    strike(w2, en) { hide(en, true); en.alpha = 0; w2.particles.burst('dust', en.x, en.y, 16, { colors: dust, r: en.r }); sfx(w2, 'explosion', en.x, { vol: 0.35, pitch: 0.5 }); },
    during(w2, en, dt) {
      T += dt;
      trailT -= dt;
      if (trailT <= 0) { trailT = 0.07; w2.particles.emit('dust', en.x, en.y, { n: 2, colors: dust }); w2.fx.ring(en.x, en.y, 8, 70, color, 0.35, 3); }
      if (ph === 0) {
        const tg = live(en, t);
        const d = en.steerTo(w2, tg.x, tg.y, A.speed, dt, 0);
        if (d < 30 || T > A.maxT) { ph = 1; T = 0; tx = tg.x; ty = tg.y; en.trackTel(w2.fx.telegraphCircle(tx, ty, A.r, A.time)); }
        return false;
      }
      if (ph === 1) {
        const f = Math.min(1, dt * 8);
        en.x += (tx - en.x) * f; en.y += (ty - en.y) * f;
        if (Math.random() < dt * 40) { const a = Math.random() * TAU, d = Math.random() * A.r; w2.particles.emit('dust', tx + Math.cos(a) * d, ty + Math.sin(a) * d * 0.6, { n: 1, colors: dust }); }
        if (T < A.time) return false;
        en.x = tx; en.y = ty; hide(en, false); w2.clampToArena(en); en.syMul = 1.15;
        hitCircle(w2, en, tx, ty, A.r, en.dmg(A.dmg), { team: 'enemy', knockback: 300, heavy: true, stun: 0.35 });
        impactFx(w2, tx, ty, A.r, color, 16);
        bloom(w2, tx, ty, A.r * 1.2, color, 16);
        if (o.after) o.after(w2, en, tx, ty);
        ph = 2;
        return true;
      }
      return true;
    },
    cancel(w2, en) { hide(en, false); } });
}
/** Chain of line charges (stampede / zig-zag). A {n?, time, speed, width, dmg} */
function chargeChain(w, e, t, A, color, n, i = 0, o = {}) {
  dashAttack(w, e, live(e, t), { dist: 1400, speed: A.speed, time: i ? A.time * 0.7 : A.time, width: A.width, dmg: A.dmg, kb: 280, color, recover: i + 1 < n ? 0.05 : 0.9,
    pitch: 0.8, dashPitch: 0.6, hit: { heavy: true }, kind: o.kind,
    trail: (w2, en, dt) => { if (Math.random() < dt * 40) w2.particles.emit(o.part || 'dust', en.x, en.y - 10, { n: 1, colors: [color, '#ffffff'] }); if (o.trail) o.trail(w2, en, dt); },
    end: (w2, en) => { impactFx(w2, en.x, en.y, 160, color, 10); if (i + 1 < n && !en._killed && w2.alivePlayers().length) chargeChain(w2, en, t, A, color, n, i + 1, o); } });
}

// =================================================================== Shishimaru the Lion-Dog Guardian (castle)
function ldRoar(w, e, t) {
  const A = e.def.attacks.roar;
  slamAt(w, e, t, A, C.stone, { pitch: 1.1, part: 'dust',
    after: (w2, en) => {                                         // the stone pup copies the slam
      for (const p of w2.enemies) {
        if (p._killed || p.type !== 'stone_pup') continue;
        const tel = w2.fx.telegraphCircle(p.x, p.y, A.r * 0.6, 0.6, { onDone: (w3) => {
          if (p._killed || en._killed) return;
          hitCircle(w3, en, p.x, p.y, A.r * 0.6, en.dmg(A.dmg * 0.6), { team: 'enemy', knockback: 200 });
          bloom(w3, p.x, p.y, A.r * 0.7, C.stone, 10);
        } });
        en.trackTel(tel);
      }
    } });
}

// =================================================================== Lumedusa the Star Jelly (crystal)
function sjTentacle(w, e, t) {
  const A = e.def.attacks.tentacle;
  slamAt(w, e, t, A, C.star, { kind: 'lightning', part: 'spark', pitch: 1.6,
    after: (w2, en) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; w2.fx.lightning(en.x, en.y - 30, en.x + Math.cos(a) * A.r, en.y + Math.sin(a) * A.r * 0.6, i % 2 ? '#ffffff' : C.star, 0.25); } } });
}
/** Orbiting star orbs: a ring of glowing stars circles the jelly for a while (each hero hit at most every 0.6 s). */
function sjOrbit(w, e, t) {
  const A = e.def.attacks.orbit, n = A.n + (e.phase === 2 ? 2 : 0);
  e.mem.orbitCd = A.cd || 10;
  sfx(w, 'portal', e.x, { vol: 0.6, pitch: 1.5 });
  e.startAction({ windup: 0.6, pose: 2, light: C.star, active: 0.3, recover: 0.4,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, C.star, 'holy'); },
    strike(w2, en) {
      const hitT = new Map(), off = rng.range(0, TAU), dir = rng.chance(0.5) ? 1 : -1;
      spawnEffect(w2, { x: en.x, y: en.y, life: A.dur,
        update(ef, w3, dt) {
          if (en._killed) { ef.dead = true; return; }
          const rr = A.r * Math.min(1, ef.t / 0.5);
          for (let i = 0; i < n; i++) {
            const a = off + dir * ef.t * A.speed + (i / n) * TAU, ox = en.x + Math.cos(a) * rr, oy = en.y + Math.sin(a) * rr * 0.6;
            for (const p of w3.players) {
              if (p.dead || p.downed) continue;
              if ((p.x - ox) ** 2 + (p.y - oy) ** 2 > (26 + p.r) ** 2) continue;
              const last = hitT.get(p);
              if (last != null && w3.time - last < 0.6) continue;
              hitT.set(p, w3.time);
              hitCircle(w3, en, ox, oy, 26, en.dmg(A.dmg), { team: 'enemy', kind: 'lightning', knockback: 120, stun: 0.15 });
            }
          }
        },
        top(ef, ctx, w3) {
          const rr = A.r * Math.min(1, ef.t / 0.5), f = Math.min(1, (A.dur - ef.t) / 0.3);
          for (let i = 0; i < n; i++) {
            const a = off + dir * ef.t * A.speed + (i / n) * TAU, ox = en.x + Math.cos(a) * rr, oy = en.y + Math.sin(a) * rr * 0.6 - 60;
            glow(ctx, ox, oy, 60, C.star, 0.8 * f);
            sparkle(ctx, ox, oy, 22 + 4 * Math.sin(w3.time * 10 + i), '#ffffff', 0.95 * f);
          }
        },
        ground(ef, ctx, w3) { const rr = A.r * Math.min(1, ef.t / 0.5); ctx.save(); ctx.strokeStyle = rgba(C.star, 0.35); ctx.lineWidth = 4; ctx.setLineDash([12, 10]); ctx.lineDashOffset = -w3.time * 40 * dir; ctx.beginPath(); ctx.ellipse(en.x, en.y, rr, rr * 0.6, 0, 0, TAU); ctx.stroke(); ctx.restore(); },
      });
    } });
}
function sjChain(w, e, t) {
  const A = e.def.attacks.chain;
  e.faceTo(t);
  const tg = live(e, t);
  const tel = w.fx.telegraphCircle(tg.x, tg.y, 90, A.time);
  e.startAction({ windup: A.time, tel, pose: 2, light: C.star, active: 0.3, recover: 0.5,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, C.star, 'spark'); tel.x = tg.x; tel.y = tg.y; },
    strike(w2, en) {
      w2.fx.lightning(en.x, en.y - en.drawH * 0.5, tg.x, tg.y - 50, C.star, 0.3);
      w2.fx.lightning(en.x, en.y - en.drawH * 0.5, tg.x, tg.y - 50, '#ffffff', 0.25);
      hitCircle(w2, en, tg.x, tg.y, 90, en.dmg(A.dmg), { team: 'enemy', kind: 'lightning', stun: 0.3, knockback: 80 });
      chainZap(w2, en, tg, A.n, A.chainR, A.chainDmg, C.star);
      sfx(w2, 'thunder', tg.x, { vol: 0.8, pitch: 1.4 });
    } });
}
/** Mini jelly AI: floats near a hero; every few seconds it charges a small shock circle around itself. */
AI.jellyzap = {
  think(w, e, dt, t, sm) {
    const m = e.mem;
    m.zapT = (m.zapT == null ? 1.5 + Math.random() * 1.5 : m.zapT) - dt;
    if (m.zapT <= 0 && e.distTo(t) < 260) {
      m.zapT = e.def.zapEvery || 3.2;
      const r = e.def.zapR || 110;
      const tel = w.fx.telegraphCircle(e.x, e.y, r, 0.8, { follow: e });
      e.startAction({ windup: 0.8, tel, pose: 2, light: C.star, active: 0.2, recover: 0.4,
        strike(w2, en) {
          hitCircle(w2, en, en.x, en.y, r, en.dmg(e.def.dmg), { team: 'enemy', kind: 'lightning', stun: 0.25, knockback: 80 });
          bloom(w2, en.x, en.y, r, C.star, 8);
          for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; w2.fx.lightning(en.x, en.y - 30, en.x + Math.cos(a) * r, en.y + Math.sin(a) * r * 0.6, C.star, 0.2); }
        } });
      return;
    }
    e.steerTo(w, t.x + Math.cos(e.wob) * 120, t.y + Math.sin(e.wob) * 80, e.speed * sm, dt, 40);
    e.faceTo(t);
  },
};

// =================================================================== kits
const near = (w, e, r) => w.playersInRadius(e.x, e.y, r).length > 0;
function cds(e, keys) { const m = e.mem; for (const k in keys) if (m[k] == null) m[k] = keys[k]; }
function tick(e, dt, keys) { const m = e.mem; for (const k of keys) m[k] -= dt; }
const p2Sticker = (w, e, txt, col, flash) => { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || txt, col); w.fx.flashScreen(flash || col, 0.4, 0.35); sfx(w, 'boss_roar', e.x, { vol: 1, pitch: 1.0 }); };
const deathBloom = (col) => (w, e) => { e.dmgShield = null; bloom(w, e.x, e.y - e.drawH * 0.4, 340, col, 26); };

export const KITS_V5 = {
  dream_baku: {
    aura: 'magic',
    attacks: [
      { id: 'bubbles', weight: () => 3, start: (w, e, t) => orbRing(w, e, t, e.def.attacks.bubbles, C.dream, { double: e.phase === 2, part: 'magic' }) },
      { id: 'snore', weight: (w, e, d) => (d < 360 ? 4 : 1), start: (w, e, t) => slamAt(w, e, t, e.def.attacks.snore, C.dream, { part: 'magic', kind: 'magic', pitch: 0.6 }) },
      { id: 'puddles', weight: () => 2.6, start: (w, e, t) => lobPools(w, e, t, e.def.attacks.puddles, C.dream, '#4a2a8a', { part: 'magic' }) },
      { id: 'plush', weight: (w, e) => (e.phase === 2 && canSummon(w, e, e.def.attacks.plush, 'plushCd') ? 3 : 0), start: (w, e, t) => callMinions(w, e, t, e.def.attacks.plush, 'NIGHTMARE PLUSHIES!', '#e0c8ff', 'plushCd') },
    ],
    update(w, e, dt) { cds(e, { plushCd: 0 }); tick(e, dt, ['plushCd']); },
    phase2(w, e) { e.mem.plushCd = 1; p2Sticker(w, e, 'SWEET DREAMS!', '#e0c8ff'); },
    death: deathBloom(C.dream),
    ground(ctx, w, e) { windupDisc(ctx, w, e, C.dream); },
    top(ctx, w, e) {                                                    // drifting "Zzz"
      if (e._killed) return;
      ctx.save(); ctx.font = '900 30px sans-serif'; ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) { const k = (w.time * 0.4 + i / 3) % 1; ctx.globalAlpha = 0.8 * (1 - k); ctx.fillStyle = '#e8d8ff'; ctx.strokeStyle = '#3a1a6a'; ctx.lineWidth = 4; const x = e.x + e.facing * (60 + 30 * k), y = e.y - e.drawH * 0.95 - k * 70; ctx.strokeText('z', x, y); ctx.fillText('z', x, y); }
      ctx.restore();
    },
  },
  lion_dog: {
    aura: 'dust',
    attacks: [
      { id: 'roll', weight: (w, e, d) => (d > 240 ? 3.2 : 1), start: (w, e, t) => chargeChain(w, e, t, e.def.attacks.roll, C.stone, 1, 0, { part: 'dust' }) },
      { id: 'roar', weight: (w, e, d) => (d < 360 ? 4 : 1), start: ldRoar },
      { id: 'rockfall', weight: () => 2.8, start: (w, e, t) => rainOn(w, e, t, e.def.attacks.rockfall, C.stone, { kind: 'phys', part: 'dust', pitch: 0.8 }) },
      { id: 'pup', weight: (w, e) => (e.phase === 2 && e.mem.pupCd <= 0 && !w.enemies.some((x) => x.type === 'stone_pup' && !x._killed) ? 4 : 0),
        start: (w, e, t) => callMinions(w, e, t, e.def.attacks.pup, 'STONE PUP!', '#ffe0a0', 'pupCd') },
    ],
    update(w, e, dt) { cds(e, { pupCd: 0 }); tick(e, dt, ['pupCd']); },
    phase2(w, e) { e.mem.pupCd = 0.5; p2Sticker(w, e, 'GUARDIAN TWINS!', '#ffe0a0'); },
    death(w, e) { for (const c of w.enemies) if (c.type === 'stone_pup' && !c._killed) kill(w, c, null); bloom(w, e.x, e.y - e.drawH * 0.4, 340, C.stone, 26); },
    ground(ctx, w, e) { windupDisc(ctx, w, e, C.stone); },
  },
  scarab_pharaoh: {
    aura: 'dust',
    attacks: [
      { id: 'burrow', weight: (w, e, d) => (e.mem.burrowCd <= 0 ? (d > 300 ? 3.4 : 1.5) : 0), start: (w, e, t) => { e.mem.burrowCd = e.def.attacks.burrow.cd || 9; burrowAct(w, e, t, e.def.attacks.burrow, C.sun, SAND_PAL.dust); } },
      { id: 'sunball', weight: (w, e, d) => (d > 240 ? 3 : 1), start: (w, e, t) => chargeChain(w, e, t, e.def.attacks.sunball, C.sun, 1, 0, { part: 'fire' }) },
      { id: 'vortex', weight: (w, e) => (e.mem.vortexCd <= 0 ? 2.8 : 0), start: (w, e, t) => {
        const V = e.def.attacks.vortex; e.mem.vortexCd = V.cd || 9;
        const spots = spotsAround(w, t, V.n, 160, 320, 140), tels = spots.map((q) => w.fx.telegraphCircle(q.x, q.y, V.r, V.time));
        e.startAction({ windup: V.time, tels, pose: 2, light: C.sun, active: 0.4, recover: 0.5,
          windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, C.sun, 'dust'); },
          strike(w2, en) { for (const q of spots) whirlpool(w2, en, q.x, q.y, { r: V.r, life: V.life, dmg: V.dps * 0.5, pull: V.pull, color: '#f0d090', deep: '#5a3a14', kind: 'phys' }); } });
      } },
      { id: 'laser', weight: (w, e) => (e.phase === 2 ? 3.2 : 0), start: (w, e, t) => beamAct(w, e, t, e.def.attacks.laser, C.sun, { kind: 'fire', mouth: 0.7, hit: { burn: { dps: 3, dur: 2 } } }) },
      { id: 'guards', weight: (w, e) => (e.phase === 2 && canSummon(w, e, e.def.attacks.guards, 'guardCd') ? 2.6 : 0), start: (w, e, t) => callMinions(w, e, t, e.def.attacks.guards, 'ROYAL GUARD!', '#ffe08a', 'guardCd') },
    ],
    update(w, e, dt) { cds(e, { burrowCd: 4, vortexCd: 2, guardCd: 0 }); tick(e, dt, ['burrowCd', 'vortexCd', 'guardCd']); },
    phase2(w, e) { e.mem.guardCd = 1; p2Sticker(w, e, 'SUN DISK!', '#ffe08a'); },
    death: deathBloom(C.sun),
    ground(ctx, w, e) { windupDisc(ctx, w, e, C.sun); },
  },
  cloud_whale: {
    aura: 'frost',
    attacks: [
      { id: 'spout', weight: () => 3, start: (w, e, t) => rainOn(w, e, t, e.def.attacks.spout, C.rain, { kind: 'ice', part: 'frost', sound: 'ice', pitch: 0.7 }) },
      { id: 'dive', weight: (w, e, d) => (e.mem.diveCd <= 0 ? 3.4 : 0), start: (w, e, t) => { const F = e.def.attacks.dive; e.mem.diveCd = F.cd || 13; w.fx.sticker(e.x, e.y - e.drawH - 40, 'INTO THE CLOUDS!', '#dff4ff'); cloudDive(w, e, t, F); } },
      { id: 'tail', weight: (w, e, d) => (d < 380 ? 4 : 1), start: (w, e, t) => slamAt(w, e, t, e.def.attacks.tail, C.rain, { part: 'frost', kind: 'ice', pitch: 0.7 }) },
    ],
    update(w, e, dt) {
      cds(e, { diveCd: 4, stormT: 3 }); tick(e, dt, ['diveCd']);
      if (e.phase !== 2 || e._killed || !e.introDone) return;
      e.mem.stormT -= dt;
      if (e.mem.stormT <= 0) {
        const S = e.def.attacks.storm; e.mem.stormT = S.every || 3;
        spotsAround(w, e.target, S.count, 100, 360).forEach((q, i) => lightningStrike(w, e, q.x, q.y, { r: S.r, time: S.time + i * 0.12, dmg: S.dmg, stun: S.stun, color: '#bfe8ff' }));
      }
    },
    phase2(w, e) { e.mem.stormT = 1; p2Sticker(w, e, 'THUNDERSTORM!', '#dff4ff'); sfx(w, 'thunder', e.x, { vol: 1, pitch: 0.7 }); },
    death: deathBloom(C.rain),
    ground(ctx, w, e) { windupDisc(ctx, w, e, C.rain); airShadow(ctx, e, 1200); },
  },
  star_jelly: {
    aura: 'spark',
    attacks: [
      { id: 'tentacle', weight: (w, e, d) => (d < 320 ? 4 : 0.8), start: sjTentacle },
      { id: 'starfall', weight: () => 2.8, start: (w, e, t) => rainOn(w, e, t, e.def.attacks.starfall, C.star, { kind: 'magic', part: 'holy', core: '#ffffff' }) },
      { id: 'orbit', weight: (w, e) => (e.mem.orbitCd <= 0 ? 3 : 0), start: sjOrbit },
      { id: 'chain', weight: (w, e) => (e.phase === 2 ? 3 : 0), start: sjChain },
    ],
    update(w, e, dt) { cds(e, { orbitCd: 2 }); tick(e, dt, ['orbitCd']); },
    /** Phase 2 SPLIT: three mini jellies pop off her bell (each fights on its own) + chain lightning. */
    phase2(w, e) {
      const S = e.def.attacks.split;
      for (let i = 0; i < S.n; i++) {
        const a = (i / S.n) * TAU + rng.range(-0.3, 0.3), q = inBounds(w, e.x + Math.cos(a) * 200, e.y + Math.sin(a) * 140, 80);
        const j = w.spawnEnemy(S.minion || 'mini_jelly', q.x, q.y, { delay: 0.2 + i * 0.1 });
        if (j) j.noSpawnFx = true;
        bloom(w, q.x, q.y, 140, C.star, 12);
        w.fx.lightning(e.x, e.y - e.drawH * 0.5, q.x, q.y - 60, C.star, 0.3);
      }
      p2Sticker(w, e, 'STAR SPLIT!', '#dff4ff');
      sfx(w, 'thunder', e.x, { vol: 1, pitch: 1.2 });
    },
    death(w, e) { for (const c of w.enemies) if (c.type === 'mini_jelly' && !c._killed) kill(w, c, null); bloom(w, e.x, e.y - e.drawH * 0.4, 360, C.star, 30); },
    ground(ctx, w, e) { windupDisc(ctx, w, e, C.star); },
  },
};

/** Cloud dive: up into the clouds, telegraphed strafing passes (rain falls as he passes), crash landing. */
function cloudDive(w, e, t, F) {
  const LD = F.land;
  let ph = 'rise', T = 0, pass = 0, P = null, land = null, ghost = 0;
  const newPass = (w2, en) => {
    const tg = live(en, t), dir = rng.chance(0.5) ? 0 : Math.PI, ang = dir + rng.range(-0.35, 0.35);
    const back = rayToBounds(w2, tg.x, tg.y, ang + Math.PI, 0), fwd = rayToBounds(w2, tg.x, tg.y, ang, 0);
    const x1 = tg.x - Math.cos(ang) * back, y1 = tg.y - Math.sin(ang) * back;
    en.trackTel(w2.fx.telegraphLine(x1, y1, tg.x + Math.cos(ang) * fwd, tg.y + Math.sin(ang) * fwd, F.width, F.time));
    P = { ang, len: back + fwd, trav: 0, hit: new Set() };
    en.x = x1; en.y = y1; en.faceAngle(ang);
  };
  e.startAction({ windup: F.rise, pose: 2, light: C.rain, active: 30, recover: 0.9,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.15 * k; chargeAura(w2, en, dt, k, C.rain, 'frost'); },
    strike(w2, en) { en.syMul = 1; hide(en, true); bloom(w2, en.x, en.y, 300, C.rain, 16); w2.particles.burst('smoke', en.x, en.y - 40, 16, { colors: ['#ffffff', '#e8f4ff'], r: en.r }); sfx(w2, 'dash', en.x, { vol: 1, pitch: 0.35 }); },
    during(w2, en, dt) {
      T += dt;
      if (ph === 'rise' || ph === 'rise2') { en.z = Math.min(1200, en.z + dt * 2600); if (T > (ph === 'rise' ? 0.5 : 0.3)) { ph = 'tel'; T = 0; newPass(w2, en); } return false; }
      if (ph === 'tel') { en.z = 1200; if (T >= F.time) { ph = 'swoop'; T = 0; en.z = 70; } return false; }
      if (ph === 'swoop') {
        const step = Math.min(F.speed * dt, P.len - P.trav);
        P.trav += step; en.x += Math.cos(P.ang) * step; en.y += Math.sin(P.ang) * step; en.moving = true;
        hitCircle(w2, en, en.x, en.y, F.width * 0.5, en.dmg(F.dmg), { team: 'enemy', exclude: P.hit, knockback: 260, heavy: true });
        ghost -= dt;
        if (ghost <= 0) { ghost = 0.05; w2.fx.afterimage(en.frames[3], en.x, en.y - en.z, { h: en.drawH, flip: en.facing < 0, color: C.rain, dur: 0.24, alpha: 0.45 }); w2.particles.emit('frost', en.x, en.y - 30, { n: 2, colors: ['#ffffff', C.rain] }); }
        if (P.trav < P.len - 0.5) return false;
        pass++; ph = pass < F.passes ? 'rise2' : 'land'; T = 0;
        return false;
      }
      if (ph === 'land') {
        if (!land) { const tg = live(en, t); const q = inBounds(w2, tg.x, tg.y, 140); land = q; en.trackTel(w2.fx.telegraphCircle(q.x, q.y, LD.r, LD.time)); en.x = q.x; en.y = q.y; }
        const k = clamp(T / LD.time, 0, 1);
        en.z = 1200 * (1 - k) * (1 - k);
        if (k < 1) return false;
        en.z = 0; hide(en, false); w2.clampToArena(en);
        hitCircle(w2, en, land.x, land.y, LD.r, en.dmg(LD.dmg), { team: 'enemy', knockback: 320, heavy: true });
        impactFx(w2, land.x, land.y, LD.r, C.rain, 18);
        shockwave(w2, en, land.x, land.y, { r0: LD.r, r1: LD.r * 3, speed: 420, width: 54, dmg: Math.round(LD.dmg * 0.6), color: C.rain, delay: 0.2, kind: 'ice' });
        return true;
      }
      return true;
    },
    cancel(w2, en) { hide(en, false); en.z = 0; } });
}
