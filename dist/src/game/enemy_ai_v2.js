// V2 monster behaviors (GDD_V2 §4 table): Frostfang Peaks, Sunscorch Dunes, Cinder Forge. Merged into the AI table
// by enemy.js. Same contract as enemy_ai.js: think(world, enemy, dt, target, speedMul) runs while the monster is free;
// every attack shows a >= 0.35 s wind-up (pose 2) and a red fill-up telegraph before it can hurt.
// Optional hooks read by enemy.js: setup(w,e), incoming(e, dmg, opts, w, source) -> dmg (armor / shields),
// onDie(w, e, killer) (magma split), render(ctx, w, e) -> true = replaces the sprite (burrowed worm), ground, top.
// Must NOT import enemy.js.
import { rng, clamp } from '../core/math.js';
import { hitCircle, hitLine, applyStatus } from './combat.js';
import { drawShadow, glow, rgba } from '../core/render.js';
import { sfx, rayToBounds, inBounds, setLine, approach, kite, meleeSwing, impactFx, blink, lightPush, LIGHT_PT, TAU } from './enemy_ai.js';
import { landed, isNight, applyPoison, groundHazard, lobShot, iceSpikes, fireTrail, sandBurst, snowBurst, SAND } from './enemy_v2_fx.js';

function scaleOf(e) { return e.promoted ? e.drawH / (e.def.height || 100) : 1; }
const live = (e, t) => (e.target && !e.target.downed && !e.target.dead ? e.target : t);
/** onHit helper for meleeSwing: apply statuses to the heroes that actually took the hit. */
const statusOnHit = (st) => (w, en, hit) => { for (const p of landed(w, en, hit)) applyStatus(p, st); };

// =================================================================== shared V2 attack builders
/**
 * Line-telegraphed dash / leap that hits each hero once. o {dist, speed, time, width, dmg, kind, kb, hit (extra
 * dealDamage opts: chill, stun, burn...), toTarget (stop just past the target), overshoot, arcZ (leap height), color,
 * recover, pitch, trail(w,e,dt), onHit(w,e,hit), end(w,e), cancel(w,e), ghost=true}
 */
export function dashAttack(world, e, t, o) {
  const a = e.angleTo(t);
  const want = o.toTarget ? e.distTo(t) + (o.overshoot != null ? o.overshoot : 70) : o.dist;
  const len = Math.max(70, Math.min(want, o.dist, rayToBounds(world, e.x, e.y, a, e.r + 8)));
  const width = (o.width || e.r * 2 + 22), wu = Math.max(0.35, o.time || 0.5);
  const tel = world.fx.telegraphLine(e.x, e.y, e.x + Math.cos(a) * len, e.y + Math.sin(a) * len, width, wu);
  e.aimAngle = a; e.faceAngle(a);
  const hitSet = new Set();
  let trav = 0, ghost = 0;
  sfx(world, 'boss_roar', e.x, { vol: 0.2, pitch: o.pitch || 1.9 });
  e.cd = Math.max(e.cd, 0.7);
  return e.startAction({ windup: wu, tel, pose: 2, active: len / o.speed + 0.3, recover: o.recover != null ? o.recover : 0.55,
    windupTick(w, en, dt, k) {
      en.syMul = 1 - 0.1 * k; en.sxMul = 1 + 0.06 * k;
      if (Math.random() < dt * 12) w.particles.emit('dust', en.x - Math.cos(a) * en.r, en.y, { n: 1 });
    },
    strike(w, en) { en.sxMul = en.syMul = 1; sfx(w, 'dash', en.x, { vol: 0.5, pitch: o.dashPitch || 1 }); },
    during(w, en, dt) {
      const step = Math.min(o.speed * dt, len - trav);
      trav += step;
      en.x += Math.cos(a) * step; en.y += Math.sin(a) * step;
      en.moving = true;
      if (o.arcZ) en.z = Math.sin(clamp(trav / len, 0, 1) * Math.PI) * o.arcZ;
      const ho = Object.assign({ team: 'enemy', exclude: hitSet, knockback: o.kb != null ? o.kb : 150, kind: o.kind || 'phys' }, o.hit || null);
      const hit = hitCircle(w, en, en.x, en.y, width * 0.5, en.dmg(o.dmg), ho);
      if (hit.length && o.onHit) o.onHit(w, en, hit);
      if (o.trail) o.trail(w, en, dt);
      ghost -= dt;
      if (ghost <= 0 && o.ghost !== false) {
        ghost = 0.05;
        w.fx.afterimage(en.frames[3], en.x, en.y - (en.flying ? en.hover : 0) - en.z, { h: en.drawH, flip: en.facing < 0, color: o.color || '#ff6a5a', dur: 0.2, alpha: 0.4 });
      }
      return trav >= len - 0.5;
    },
    end(w, en) { en.z = 0; if (o.end) o.end(w, en); },
    cancel(w, en) { en.z = 0; if (o.cancel) o.cancel(w, en); },
  });
}
/** Circle slam around the monster. o {r, time, dmg, kind, hit (extra opts), kb, color, recover, after(w,e)} */
export function slamV2(world, e, o) {
  const r = o.r * scaleOf(e);
  const tel = world.fx.telegraphCircle(e.x, e.y, r, o.time, { follow: e });
  sfx(world, 'boss_roar', e.x, { vol: 0.35, pitch: o.pitch || 1.5 });
  return e.startAction({ windup: Math.max(0.35, o.time), tel, pose: 2, light: o.light || null, active: 0.25, recover: o.recover != null ? o.recover : 0.7,
    windupTick(w, en, dt, k) { en.syMul = 1 + 0.05 * k; },
    strike(w, en) {
      en.syMul = 1;
      hitCircle(w, en, en.x, en.y, r, en.dmg(o.dmg), Object.assign({ team: 'enemy', knockback: o.kb || 220, heavy: true, kind: o.kind || 'phys' }, o.hit || null));
      impactFx(w, en.x, en.y, r, o.color || '#ffcf8a');
      if (o.after) o.after(w, en, r);
    } });
}
/** Cast (pose 2 glow) then lob `n` arcing shots at the target (+ scatter). o {style, kind, chill, burn, color, n} */
function lobCast(w, e, t, o) {
  const def = e.def, wu = Math.max(0.35, def.castTime || 0.5);
  e.cd = (def.cooldown || 2.5) + wu;
  e.faceTo(t);
  e.startAction({ windup: wu, pose: 2, light: o.color, active: 0.15, recover: 0.4,
    windupTick(w2, en, dt) { if (Math.random() < dt * 16) w2.particles.emit(o.style === 'snow' ? 'frost' : 'ember', en.x + en.facing * 26, en.chestY() - 20, { n: 1 }); },
    strike(w2, en) {
      const tg = live(en, t), n = o.n || (en.elite ? 3 : 1);
      for (let i = 0; i < n; i++) {
        let x = tg.x, y = tg.y;
        if (i) { const a = rng.range(0, TAU), r = rng.range(90, 170); x += Math.cos(a) * r; y += Math.sin(a) * r * 0.75; }
        const q = inBounds(w2, x, y, 50);
        lobShot(w2, en, q.x, q.y, { r: (def.lobR || 80) * scaleOf(en), time: (def.lobTime || 0.9) + i * 0.12, dmg: def.dmg, style: o.style,
          kind: o.kind, chill: o.chill, burn: o.burn, knockback: 90, fromX: en.x + en.facing * 26, fromY: en.y, fromZ: en.drawH * 0.7 });
      }
      sfx(w2, 'dash', en.x, { vol: 0.35, pitch: 1.6 });
    } });
}

// =================================================================== snow
function cubCombo(w, e, t, i) {
  const def = e.def, reach = (def.range || 76) * scaleOf(e);
  meleeSwing(w, e, t, { windup: i === 0 ? def.windup : def.comboTime, flip: i === 1, step: 14, kb: i ? 120 : 50, color: '#e8f8ff',
    sfx: i ? 'hit_heavy' : 'hit', pitch: i ? 0.8 : 1.1, vol: 0.4, recover: i ? 0.55 : 0.06, cooldown: def.cooldown,
    end: i ? null : (w2, en) => { const tg = en.target; if (tg && !tg.downed && en.distTo(tg) < reach * 2) cubCombo(w2, en, tg, 1); } });
}
function spikeLine(w, e, t) {
  const def = e.def, a = e.angleTo(t), s = scaleOf(e);
  const x0 = e.x + Math.cos(a) * e.r * 0.8, y0 = e.y + Math.sin(a) * e.r * 0.8;
  const len = Math.max(120, Math.min(def.spikeLen || 640, rayToBounds(w, x0, y0, a, 30))), wd = (def.spikeWidth || 74) * s;
  const tel = w.fx.telegraphLine(x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len, wd, def.spikeTime || 1.0);
  e.aimAngle = a; e.faceAngle(a);
  sfx(w, 'boss_roar', e.x, { vol: 0.35, pitch: 1.2 });
  e.startAction({ windup: Math.max(0.35, def.spikeTime || 1.0), tel, pose: 2, light: '#9fe8ff', active: 0.3, recover: 0.7,
    windupTick(w2, en, dt) { if (Math.random() < dt * 20) w2.particles.emit('frost', en.x + en.facing * 40, en.y - en.drawH * 0.5, { n: 1 }); },
    strike(w2, en) {
      hitLine(w2, en, x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len, wd, en.dmg(def.spikeDmg), { team: 'enemy', kind: 'ice', chill: def.chill || 2, knockback: 140 });
      iceSpikes(w2, x0, y0, a, len, wd);
      impactFx(w2, x0, y0, 90, '#cfefff', 8);
      sfx(w2, 'ice', en.x, { vol: 0.8, pitch: 0.6 });
    } });
}

// =================================================================== desert
function throwBoomerang(w, e, t) {
  const def = e.def, wu = Math.max(0.35, def.aimTime || 0.5), sp0 = def.boomSpeed || 780;
  e.aimAngle = e.angleTo(t); e.faceAngle(e.aimAngle);
  let len = Math.min(def.boomDist || 560, rayToBounds(w, e.x, e.y, e.aimAngle, 24));
  const tel = w.fx.telegraphLine(e.x, e.y, e.x, e.y, 34, wu, { alpha: 0.9 });
  setLine(tel, e.x, e.y, e.aimAngle, len);
  e.cd = (def.cooldown || 2.2) + wu;
  sfx(w, 'step', e.x, { vol: 0.3, pitch: 1.7 });
  const B = { p: null, back: false, t: 0, bt: 0, x0: 0, y0: 0, a: 0 };
  e.startAction({ windup: wu, tel, pose: 2, active: 4, recover: 0.35,
    windupTick(w2, en, dt, k) {
      if (k < 0.6 && en.target) { en.aimAngle = en.angleTo(en.target); en.faceAngle(en.aimAngle); }
      len = Math.min(def.boomDist || 560, rayToBounds(w2, en.x, en.y, en.aimAngle, 24));
      setLine(tel, en.x, en.y, en.aimAngle, len);
    },
    strike(w2, en) {
      const a = B.a = en.aimAngle;
      B.x0 = en.x; B.y0 = en.y;
      const p = B.p = w2.spawnProjectile({ x: en.x + Math.cos(a) * 18, y: en.y + Math.sin(a) * 8, angle: a, speed: sp0, dmg: en.dmg(), team: 'enemy',
        source: en, draw: 'orb', color: '#ffd27a', glow: 40, radius: 16, life: 6, pierce: 999, z: en.drawH * 0.45, knockback: 60, trail: false });
      if (p) p.render = drawScimitar;
      sfx(w2, 'slash', en.x, { vol: 0.45, pitch: 1.3 });
    },
    during(w2, en, dt) {
      const p = B.p;
      if (!p || p.dead) return true;
      B.t += dt;
      if (!B.back) {
        const k = clamp(Math.hypot(p.x - B.x0, p.y - B.y0) / Math.max(1, len), 0, 1);
        const sp = Math.max(170, sp0 * Math.sqrt(1 - k * 0.95));
        p.vx = Math.cos(B.a) * sp; p.vy = Math.sin(B.a) * sp;
        if (k >= 0.98 || B.t > 2.2) { B.back = true; p.hits.clear(); B.bt = 0; }
      } else {
        B.bt += dt;
        const dx = en.x - p.x, dy = en.y - p.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(sp0, 170 + B.bt * sp0 * 2.2);
        p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
        if (d < 34 || B.bt > 2.5) {
          p.dead = true; p.expired = true;
          w2.particles.burst('spark', en.x + en.facing * 16, en.chestY(), 5, {});
          sfx(w2, 'shield', en.x, { vol: 0.3, pitch: 1.8 });
          return true;
        }
      }
      return false;
    },
    cancel() { const p = B.p; if (p && !p.dead) p.life = Math.min(p.life, 0.45); },
  });
}
/** Spinning scimitar (replaces Projectile.render on the boomerang; `this` = projectile). */
function drawScimitar(ctx) {
  const x = this.x, y = this.y - this.z, a = this.age * 20;
  drawShadow(ctx, this.x, this.y, 16, 6, 0.3);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255,214,120,0.35)'; ctx.lineWidth = 7;     // spin blur
  ctx.beginPath(); ctx.arc(x, y, 31, a, a + 2.2); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.translate(x, y); ctx.rotate(a); ctx.scale(1.25, 1.25);
  ctx.fillStyle = '#eef3f8'; ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, 25, -0.25, Math.PI * 0.95); ctx.arc(-5, -7, 18, Math.PI * 0.9, -0.15, true); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9a6a2a'; ctx.fillRect(18, -5, 11, 9); ctx.strokeRect(18, -5, 11, 9);
  ctx.fillStyle = '#ffd25a'; ctx.beginPath(); ctx.arc(30, -0.5, 3.5, 0, TAU); ctx.fill();
  ctx.restore();
}
function wormDig(w, e) {
  const m = e.mem;
  m.phase = 'dig'; m.digT = 0.45;
  sandBurst(w, e.x, e.y, 8, 30);
  sfx(w, 'step', e.x, { vol: 0.45, pitch: 0.5 });
}
function wormSurface(w, e, t) {
  const def = e.def, s = scaleOf(e), R = (def.surfaceR || 105) * s, wu = Math.max(0.35, def.surfaceTime || 0.8);
  const x = t.x, y = t.y;
  const tel = w.fx.telegraphCircle(x, y, R, wu);
  sfx(w, 'step', x, { vol: 0.55, pitch: 0.35 });
  e.startAction({ windup: wu, tel, pose: 2, active: 0.3, recover: 0.45,
    windupTick(w2, en, dt, k) {
      const f = Math.min(1, dt * 9);
      en.x += (x - en.x) * f; en.y += (y - en.y) * f;
      en.mem.rise = k;
      if (Math.random() < dt * 30) { const a = Math.random() * TAU, d = Math.random() * R; w2.particles.emit('dust', x + Math.cos(a) * d, y + Math.sin(a) * d, { n: 1, colors: SAND }); }
      if (Math.random() < dt * 5) w2.shake(2, 0.08);
    },
    strike(w2, en) {
      const m = en.mem;
      m.phase = 'up'; m.upT = def.upTime || 2; m.rise = 0;
      en.x = x; en.y = y; en.untargetable = false; en.flying = false; en.solid = true;
      w2.clampToArena(en);
      en.syMul = 1.3; en.sxMul = 0.82;
      hitCircle(w2, en, x, y, R, en.dmg(), { team: 'enemy', knockback: 110, stun: 0.45, heavy: true });
      sandBurst(w2, x, y, 14, R * 0.6);
      w2.fx.ring(x, y, 20, R * 1.1, '#f0dcae', 0.35, 10);
      w2.fx.decal(x, y, R * 0.7, 'rgba(40,24,8,0.4)', 4);
      w2.shake(8, 0.25);
      sfx(w2, 'hit_heavy', x, { vol: 0.8, pitch: 0.6 });
    },
    during(w2, en, dt, k) { en.syMul = 1 + 0.3 * (1 - k); en.sxMul = 1 - 0.18 * (1 - k); },
    cancel(w2, en) { const m = en.mem; m.phase = 'up'; m.upT = 1; m.rise = 0; en.untargetable = false; en.flying = false; en.solid = true; },
  });
}

// =================================================================== volcano
function slimeHop(w, e, t) {
  const def = e.def, s = scaleOf(e), a = e.angleTo(t), dist = Math.min(e.distTo(t), def.hopDist || 240);
  const q = inBounds(w, e.x + Math.cos(a) * dist, e.y + Math.sin(a) * dist, 40), tx = q.x, ty = q.y;
  const R = (def.hopR || 80) * s, wu = Math.max(0.35, def.hopTime || 0.5), J = 0.32;
  const tel = w.fx.telegraphCircle(tx, ty, R, wu + J);
  e.cd = (def.cooldown || 1) + wu + 0.5;
  e.faceTo(t);
  const x0 = e.x, y0 = e.y;
  let jt = 0;
  e.startAction({ windup: wu, tel, pose: 2, active: J + 0.1, recover: 0.35,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.3 * k; en.sxMul = 1 + 0.22 * k; en.z = 0; },
    strike(w2, en) { en.sxMul = 0.85; en.syMul = 1.25; sfx(w2, 'dash', en.x, { vol: 0.3, pitch: 1.8 }); },
    during(w2, en, dt) {
      jt += dt;
      const k = clamp(jt / J, 0, 1);
      en.x = x0 + (tx - x0) * k; en.y = y0 + (ty - y0) * k; en.z = Math.sin(k * Math.PI) * 110 * s;
      if (k < 1) return false;
      en.z = 0; en.sxMul = 1.3; en.syMul = 0.72;
      hitCircle(w2, en, tx, ty, R, en.dmg(), { team: 'enemy', kind: 'fire', knockback: 120, burn: { dps: 3, dur: 1.5 } });
      w2.particles.burst('blood_goo', tx, ty - 10, 8, { color: '#ff6a1a' });
      w2.particles.burst('ember', tx, ty - 10, 6, { r: R * 0.5 });
      w2.fx.ring(tx, ty, 10, R, '#ff9a4a', 0.25, 7);
      w2.fx.decal(tx, ty, R * 0.6, 'rgba(30,10,4,0.4)', 3);
      w2.shake(3, 0.12);
      sfx(w2, 'hit', tx, { vol: 0.5, pitch: 0.55 });
      return true;
    },
    cancel(w2, en) { en.z = 0; } });
}
function golemErupt(w, e, t) {
  const def = e.def, n = rng.int(def.eruptCount[0], def.eruptCount[1]), R = (def.eruptR || 95) * scaleOf(e);
  const ps = w.alivePlayers().length ? w.alivePlayers() : [t], spots = [];
  for (let i = 0; i < n; i++) {
    const p = ps[i % ps.length];
    let x = p.x, y = p.y;
    if (i >= ps.length) { const a = rng.range(0, TAU), r = rng.range(110, 260); x += Math.cos(a) * r; y += Math.sin(a) * r * 0.75; }
    const q = inBounds(w, x, y, 60), sx = q.x, sy = q.y;
    spots.push(sx, sy);
    e.trackTel(w.fx.telegraphCircle(sx, sy, R, (def.eruptTime || 1.0) + i * 0.07, { onDone: (w2) => {
      if (e._killed) return;
      hitCircle(w2, e, sx, sy, R, e.dmg(def.eruptDmg), { team: 'enemy', kind: 'fire', knockback: 160, burn: def.burn });
      w2.fx.burst(sx, sy - 20, R, '#ff7a2a');
      w2.particles.burst('fire', sx, sy - 20, 10, { r: R * 0.3 });
      w2.particles.burst('debris', sx, sy, 6, { colors: ['#2a2024', '#4a3a38', '#ff7a2a'], r: R * 0.3 });
      groundHazard(w2, e, sx, sy, { kind: 'lava', r: R * 0.72, life: 2.6, dps: 5, burn: { dps: 3, dur: 1.5 } });
      w2.shake(4, 0.15);
      sfx(w2, 'explosion', sx, { vol: 0.4, pitch: 0.9 });
    } }));
  }
  sfx(w, 'boss_roar', e.x, { vol: 0.35, pitch: 0.8 });
  e.startAction({ windup: 0.6, pose: 2, light: '#ff7a2a', active: 0.35, recover: 0.6,
    windupTick(w2, en, dt) {
      for (let i = 0; i < spots.length; i += 2) if (Math.random() < dt * 8) w2.particles.emit('ember', spots[i] + rng.range(-30, 30), spots[i + 1], { n: 1 });
    },
    strike(w2, en) { impactFx(w2, en.x + en.facing * 50, en.y, 110, '#ff9a4a', 8); } });
}

// =================================================================== the V2 AI table
export const AI_V2 = {
  // ------------------------------------------------------------- snow
  frostwolf: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd3 <= 0 && d > 150 && d < (def.leapDist || 420)) {
        e.cd3 = (def.leapEvery || 2.8) + rng.range(0, 1);
        dashAttack(w, e, t, { toTarget: true, overshoot: 60, dist: (def.leapDist || 420) + 60, speed: def.leapSpeed || 1150, time: def.leapTime || 0.5,
          width: e.r * 2 + 18, dmg: def.dmg, kind: 'ice', hit: { chill: def.chill || 1.4 }, kb: 130, arcZ: 60, color: '#9fe8ff', recover: 0.5, pitch: 2.2,
          end: (w2, en) => snowBurst(w2, en.x, en.y, 4, 22) });
        return;
      }
      if (e.cd <= 0 && d < (def.range || 66) * scaleOf(e) + t.r) {
        meleeSwing(w, e, t, { dmg: def.biteDmg, kind: 'ice', color: '#bfefff', step: 16, sfx: 'hit', pitch: 1.5, vol: 0.35, onHit: statusOnHit({ chill: (def.chill || 1.4) * 0.6 }) });
        return;
      }
      if (e.cd3 > 0.6 && d < 440) {                                  // circle the prey between leaps
        const a = Math.atan2(e.y - t.y, e.x - t.x) + e.strafeDir * 0.55;
        e.steerTo(w, t.x + Math.cos(a) * 260, t.y + Math.sin(a) * 210, e.speed * 0.7 * sm, dt);
        e.faceTo(t);
      } else approach(w, e, t, dt, sm, (def.range || 66) * 0.7);
      if (e.moving && Math.random() < dt * 4) w.particles.emit('frost', e.x, e.y - 8, { n: 1 });
    },
  },
  yeticub: {
    think(w, e, dt, t, sm) {
      const reach = (e.def.range || 76) * scaleOf(e), d = e.distTo(t);
      if (e.cd <= 0 && d < reach + t.r) { cubCombo(w, e, t, 0); return; }
      approach(w, e, t, dt, sm, reach * 0.75);
    },
  },
  snowshaman: {
    think(w, e, dt, t, sm) {
      const def = e.def, keep = def.keepDist || 420, d = e.distTo(t);
      if (e.cd <= 0 && d < keep + 300 && d > 60) { lobCast(w, e, t, { style: 'snow', kind: 'ice', chill: def.chill || 1.8, color: '#bfefff' }); return; }
      kite(w, e, t, dt, sm, keep);
    },
  },
  wraith: {
    think(w, e, dt, t, sm) {
      const def = e.def, m = e.mem, night = isNight(w);
      e.alpha = 0.8 + 0.14 * Math.sin(e.age * 5 + e.wob);
      if (night && lightPush(w, e.x, e.y, 10)) {                    // flag light burns at night: flee outward
        e.steerTo(w, LIGHT_PT.x, LIGHT_PT.y, e.speed * 1.25 * sm, dt);
        if (Math.random() < dt * 10) w.particles.emit('holy', e.x, e.chestY(), { n: 1, speed: 0.4 });
        return;
      }
      if (m.flee > 0) m.flee -= dt;
      const d = e.distTo(t);
      if (e.cd <= 0 && !(m.flee > 0) && d < (def.range || 62) + t.r + 10 && !(night && w.isInLight(t.x, t.y))) {
        meleeSwing(w, e, t, { kind: 'ice', color: '#bfefff', sfx: 'ice', vol: 0.3, pitch: 1.7, step: 18, onHit: statusOnHit({ chill: def.chill || 1.2 }),
          end(w2, en) { en.mem.flee = 0.8; } });
        return;
      }
      let tx, ty;
      if (m.flee > 0) { const a = Math.atan2(e.y - t.y, e.x - t.x); tx = t.x + Math.cos(a) * 260; ty = t.y + Math.sin(a) * 200; }
      else {                                                        // weave in on a sine path
        const a = Math.atan2(t.y - e.y, t.x - e.x), side = Math.sin(e.age * 3.2 + e.wob) * Math.min(130, d * 0.45);
        tx = t.x - Math.sin(a) * side; ty = t.y + Math.cos(a) * side;
      }
      if (night && lightPush(w, tx, ty, 40)) { tx = LIGHT_PT.x; ty = LIGHT_PT.y; }
      e.steerTo(w, tx, ty, e.speed * sm, dt);
      if (Math.random() < dt * 6) w.particles.emit('frost', e.x + rng.range(-12, 12), e.chestY() + 20, { n: 1 });
    },
  },
  troll: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd2 <= 0 && d < def.slamR * 0.8 + t.r) {
        e.cd2 = def.slamEvery || 5;
        slamV2(w, e, { r: def.slamR, time: def.slamTime, dmg: def.dmg, kind: 'ice', hit: { chill: def.chill || 2 }, color: '#cfefff', light: '#9fe8ff',
          after: (w2, en, r) => snowBurst(w2, en.x, en.y, 10, r * 0.5) });
        return;
      }
      if (e.cd3 <= 0 && d > 170 && d < (def.spikeLen || 640) + 60) { e.cd3 = def.spikeEvery || 6.5; spikeLine(w, e, t); return; }
      if (e.cd <= 0 && d < def.range + t.r) {
        meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 150, step: 18, sfx: 'hit_heavy', vol: 0.45, pitch: 0.7, color: '#dff6ff', recover: 0.5, kind: 'ice' });
        return;
      }
      approach(w, e, t, dt, sm, def.range * 0.7);
    },
  },
  // ------------------------------------------------------------- desert
  scorpion: {
    think(w, e, dt, t, sm) {
      const def = e.def, reach = (def.range || 70) * scaleOf(e), d = e.distTo(t);
      if (e.cd <= 0 && d < reach + t.r) {
        const P = def.poison || { dps: 4, dur: 3 };
        meleeSwing(w, e, t, { color: '#d8f070', sfx: 'slash', pitch: 1.4, vol: 0.35, step: 14, kb: 60,
          onHit: (w2, en, hit) => { for (const p of landed(w2, en, hit)) applyPoison(w2, p, P.dps, P.dur, en); } });
        return;
      }
      approach(w, e, t, dt, sm * (0.85 + 0.4 * Math.max(0, Math.sin(e.age * 9 + e.wob))), reach * 0.75);   // skittering
    },
  },
  mummy: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t), reach = (def.range || 72) * scaleOf(e);
      if (e.cd3 <= 0 && d > 90 && d < (def.grabDist || 210) + 40) {
        e.cd3 = (def.grabEvery || 4.5) + rng.range(0, 1.2);
        sfx(w, 'curse', e.x, { vol: 0.3, pitch: 0.45 });
        dashAttack(w, e, t, { toTarget: true, overshoot: 30, dist: def.grabDist || 210, speed: def.grabSpeed || 720, time: def.grabTime || 0.6,
          width: e.r * 2 + 22, dmg: def.dmg, kb: 30, hit: { stun: def.stun || 1 }, color: '#e8d8a8', recover: 0.6, pitch: 0.9,
          onHit: (w2, en, hit) => {
            for (const p of landed(w2, en, hit)) {
              w2.fx.number(p.x, p.y - (p.height || 100) - 24, 0, { text: 'GRABBED!', color: '#f0e0b0' });
              w2.particles.burst('dust', p.x, p.y - 40, 5, { colors: ['#efe2bf', '#d8c8a0'], r: 26 });
            }
          } });
        return;
      }
      if (e.cd <= 0 && d < reach + t.r) { meleeSwing(w, e, t, { dmg: def.swingDmg, color: '#f0e0b0', pitch: 0.7, step: 8 }); return; }
      approach(w, e, t, dt, sm, reach * 0.75);
      if (Math.random() < dt * 0.15) sfx(w, 'curse', e.x, { vol: 0.15, pitch: 0.4 });
    },
  },
  raider: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd <= 0 && d < (def.boomDist || 560) + 40 && d > 70) { throwBoomerang(w, e, t); return; }
      kite(w, e, t, dt, sm, def.keepDist || 400);
    },
  },
  worm: {
    setup(w, e) { e.mem.phase = 'up'; e.mem.upT = 0.5; e.mem.trail = []; },
    think(w, e, dt, t, sm) {
      const def = e.def, m = e.mem;
      if (m.phase === 'up') {
        m.upT -= dt; e.faceTo(t);
        if (Math.random() < dt * 5) w.particles.emit('dust', e.x + rng.range(-20, 20), e.y, { n: 1, colors: SAND });
        if (m.upT <= 0) wormDig(w, e);
        return;
      }
      if (m.phase === 'dig') {
        m.digT -= dt;
        const k = clamp(1 - m.digT / 0.45, 0, 1);
        e.syMul = 1 - 0.85 * k; e.alpha = 1 - 0.9 * k;
        if (Math.random() < dt * 30) w.particles.emit('dust', e.x + rng.range(-24, 24), e.y, { n: 1, colors: SAND });
        if (m.digT <= 0) { m.phase = 'under'; m.underT = 0; e.syMul = 1; e.alpha = 1; m.trailT = 0; }
        return;
      }
      wormUnder(w, e, dt, t, sm);
    },
    idle(w, e, dt, sm) { if (e.mem.phase === 'under') wormUnder(w, e, dt, null, sm); else e.wander(w, dt, sm); },
    render(ctx, w, e) {
      const m = e.mem;
      if (m.phase !== 'under' || e._killed) return false;
      const s = scaleOf(e), x = e.x, y = e.y, k = m.rise || 0;
      const wob = Math.sin(e.age * 20) * (1.5 + k * 3), rx = (48 + 16 * k) * s, ry = (20 + 10 * k) * s + wob;
      drawShadow(ctx, x, y + 3, rx * 1.2, rx * 0.42, 0.4);
      ctx.save();
      ctx.fillStyle = '#c99c5e'; ctx.strokeStyle = '#4a3218'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ecd29a';
      ctx.beginPath(); ctx.ellipse(x - rx * 0.18, y - ry * 0.58, rx * 0.5, ry * 0.3, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6a4a24'; ctx.lineWidth = 2.5;                // cracks in the sand
      ctx.beginPath(); ctx.moveTo(x - rx * 0.5, y - ry * 0.3); ctx.lineTo(x - rx * 0.15, y - ry * 0.7); ctx.lineTo(x + rx * 0.1, y - ry * 0.45);
      ctx.moveTo(x + rx * 0.25, y - ry * 0.8); ctx.lineTo(x + rx * 0.5, y - ry * 0.35); ctx.stroke();
      ctx.fillStyle = '#8a6434';
      for (let i = 0; i < 5; i++) { const a = e.age * 3 + i * 1.3; ctx.beginPath(); ctx.arc(x + Math.cos(a) * rx * 0.75, y - Math.abs(Math.sin(a)) * ry * 1.1, 3.5 * s, 0, TAU); ctx.fill(); }
      ctx.restore();
      return true;
    },
    ground(ctx, w, e) {
      const L = e.mem.trail;
      if (!L || !L.length) return;
      ctx.save();
      for (let i = 0; i < L.length; i += 3) {
        const age = w.time - L[i + 2];
        if (age > 1.4) continue;
        const f = 1 - age / 1.4;
        ctx.fillStyle = rgba('#5a3e1e', 0.28 * f);
        ctx.beginPath(); ctx.ellipse(L[i], L[i + 1], 26 * f + 8, 9 * f + 3, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    },
    onDie(w, e) { e.mem.phase = 'up'; e.flying = false; },
    /** Frames: 0 mound, 1 peeking, 2 fully up, 3 lunge. */
    pose(e) {
      const m = e.mem;
      if (e._killed) return 2;
      if (e.state === 'strike') return 3;
      if (e.state === 'recover') return e.recoverDur - e.stateT < 0.25 ? 3 : 2;
      if (m.phase === 'dig') return m.digT > 0.22 ? 1 : 0;
      if (m.phase === 'up') return e.state === 'spawn' ? 1 : 2;
      return 0;
    },
  },
  anubis: {
    /** Shield: frontal projectiles deal 50 %. Projectile hits carry the shot velocity in kx/ky and no `from`. */
    incoming(e, dmg, opts, w) {
      if (opts.isDot || opts.from || opts.kx == null || e.stunned) return dmg;
      const l = Math.hypot(opts.kx, opts.ky);
      if (l < 60 || (opts.kx / l) * e.facing > -0.3) return dmg;
      e.mem.blockT = 0.3;
      if (w && w.time - (e.mem.blockFx || -9) > 0.35) {
        e.mem.blockFx = w.time;
        w.fx.number(e.x + e.facing * 30, e.y - e.drawH * 0.85, 0, { text: 'BLOCK', color: '#ffe08a' });
        w.particles.burst('spark', e.x + e.facing * e.r, e.chestY(), 6, {});
        sfx(w, 'shield', e.x, { vol: 0.4, pitch: 1.3 });
      }
      return dmg * (e.def.shield || 0.5);
    },
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.mem.blockT > 0) e.mem.blockT -= dt;
      if (e.cd2 <= 0 && d < def.sweepR * 0.9 + t.r) {
        e.cd2 = def.sweepEvery || 5;
        slamV2(w, e, { r: def.sweepR, time: def.sweepTime, dmg: def.sweepDmg, kb: 200, color: '#ffe08a', pitch: 1.8, recover: 0.6,
          after: (w2, en, r) => {
            w2.fx.slash(en.x, en.y - en.drawH * 0.35, 0, r * 0.9, 6.0, '#ffe08a', 0.24);
            w2.fx.slash(en.x, en.y - en.drawH * 0.35, Math.PI, r * 0.75, 6.0, '#ffffff', 0.2, { flip: true, width: 0.2 });
            sfx(w2, 'slash', en.x, { vol: 0.7, pitch: 0.7 });
          } });
        return;
      }
      if (e.cd3 <= 0 && d > 220 && d < (def.dashDist || 520) + 60) {
        e.cd3 = def.dashEvery || 6;
        dashAttack(w, e, t, { dist: def.dashDist || 520, speed: def.dashSpeed || 1100, time: def.dashTime || 0.7, width: 92, dmg: def.dmg, kb: 210,
          color: '#ffd060', recover: 0.7, pitch: 1.3, end: (w2, en) => w2.fx.slash(en.x, en.y - en.drawH * 0.4, en.aimAngle, 150, 1.6, '#ffe08a', 0.2) });
        return;
      }
      if (e.cd <= 0 && d < (def.range || 155) * scaleOf(e) + t.r) {
        meleeSwing(w, e, t, { reach: def.range, arc: def.arc, dmg: def.thrustDmg, kb: 120, step: 26, color: '#ffe08a', sfx: 'slash', pitch: 1.1, recover: 0.45 });
        return;
      }
      approach(w, e, t, dt, sm, (def.range || 155) * 0.65);
    },
    top(ctx, w, e) {
      if (!(e.mem.blockT > 0)) return;
      glow(ctx, e.x + e.facing * e.r * 0.9, e.chestY(), 70, '#ffe08a', 0.8 * Math.min(1, e.mem.blockT / 0.15));
    },
  },
  // ------------------------------------------------------------- volcano
  fireimp: {
    think(w, e, dt, t, sm) {
      const def = e.def, keep = def.keepDist || 360, d = e.distTo(t);
      if (e.cd3 <= 0 && (d < 200 || d > keep + 280)) {
        e.cd3 = (def.blinkEvery || 4.5) + rng.range(0, 1);
        blink(w, e, t, { dist: keep * rng.range(0.8, 1.05), time: def.blinkTime || 0.4, color: '#ff8a3a', size: 0.7 });
        return;
      }
      if (e.cd <= 0 && d < keep + 320 && d > 60) { lobCast(w, e, t, { style: 'fire', kind: 'fire', burn: def.burn, color: '#ff8a3a' }); return; }
      kite(w, e, t, dt, sm, keep);
      if (Math.random() < dt * 5) w.particles.emit('ember', e.x + rng.range(-10, 10), e.chestY(), { n: 1 });
    },
  },
  slime: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t), m = e.mem;
      if (e.cd <= 0 && d < (def.hopDist || 240) + t.r && d > 18) { slimeHop(w, e, t); return; }
      m.ph = (m.ph || 0) + dt * 2.6;
      const ph = m.ph % 1, k = Math.sin(ph * Math.PI);
      e.z = k * 14 * scaleOf(e);
      approach(w, e, t, dt, sm * (0.35 + 1.1 * k), 30);
      if (ph < (m.lastPh || 0) && Math.random() < 0.6) w.particles.emit('ember', e.x, e.y - 4, { n: 2 });
      m.lastPh = ph;
    },
    /** Magma slime splits into two slimelets (not when the room is over or it exploded). */
    onDie(w, e) {
      e.z = 0;
      const sp = e.def.split;
      if (!sp || w.over || e.exploded) return;
      const n = sp.n || 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rng.range(-0.5, 0.5);
        const q = inBounds(w, e.x + Math.cos(a) * 26, e.y + Math.sin(a) * 18, 40);
        const c = w.spawnEnemy(sp.id, q.x, q.y, { portal: false, wave: e.wave });
        if (!c) continue;
        c.noSpawnFx = true; c.spawnTint = '#ff6a1a'; c.stateT = 0.3;
        c.status.knock.x = Math.cos(a) * 340; c.status.knock.y = Math.sin(a) * 250;
        c.cd = 0.9 + i * 0.25;
      }
      w.particles.burst('ember', e.x, e.y - 20, 10, { r: 30 });
    },
  },
  salamander: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd3 <= 0 && d > 140 && d < (def.dashDist || 460) + 40) {
        e.cd3 = (def.dashEvery || 3.2) + rng.range(0, 1);
        const T = def.trail || { dps: 6, life: 3 }, sp = def.dashSpeed || 1000;
        let trail = null, acc = 0;
        dashAttack(w, e, t, { toTarget: true, overshoot: 130, dist: def.dashDist || 460, speed: sp, time: def.dashTime || 0.5, width: e.r * 2 + 16,
          dmg: def.dmg, kind: 'fire', hit: { burn: { dps: 3, dur: 2 } }, kb: 120, color: '#ff8a3a', recover: 0.6, pitch: 2.4,
          trail(w2, en, dt2) {
            if (!trail) { trail = fireTrail(w2, en, { dps: T.dps, life: T.life }); trail.add(en.x, en.y); }
            acc += sp * dt2;
            if (acc >= 34) { acc = 0; trail.add(en.x, en.y); }
          },
          end() { if (trail) trail.close(); }, cancel() { if (trail) trail.close(); } });
        return;
      }
      if (e.cd <= 0 && d < (def.range || 66) * scaleOf(e) + t.r) { meleeSwing(w, e, t, { kind: 'fire', color: '#ffb060', step: 14, pitch: 1.4 }); return; }
      approach(w, e, t, dt, sm, (def.range || 66) * 0.7);
      if (e.moving && Math.random() < dt * 6) w.particles.emit('ember', e.x - e.facing * 20, e.y - 10, { n: 1 });
    },
  },
  beetle: {
    /** Obsidian shell: damage from the front (the side it faces) x0.6; DoTs ignore it. */
    incoming(e, dmg, opts, w, source) {
      if (opts.isDot || e.stunned) return dmg;
      let dx, dy;
      if (opts.kx != null && !opts.from && Math.hypot(opts.kx, opts.ky) > 60) { dx = -opts.kx; dy = -opts.ky; }
      else { const f = opts.from || source; if (!f) return dmg; dx = f.x - e.x; dy = f.y - e.y; }
      const l = Math.hypot(dx, dy);
      if (l < 1 || (dx / l) * e.facing < 0.25) return dmg;
      if (w && w.time - (e.mem.armorFx || -9) > 0.4) {
        e.mem.armorFx = w.time;
        w.particles.burst('spark', e.x + e.facing * e.r, e.chestY(), 6, {});
        w.fx.number(e.x + e.facing * 26, e.y - e.drawH - 10, 0, { text: 'ARMOR', color: '#c8b8e0' });
        sfx(w, 'shield', e.x, { vol: 0.35, pitch: 0.6 });
      }
      return dmg * (e.def.armor || 0.6);
    },
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t), m = e.mem, f0 = e.facing;
      if (e.cd3 <= 0 && d > 160 && d < (def.chargeDist || 520) + 60) {
        e.cd3 = (def.chargeEvery || 4.5) + rng.range(0, 1);
        dashAttack(w, e, t, { dist: def.chargeDist || 520, speed: def.chargeSpeed || 900, time: def.chargeTime || 0.7, width: e.r * 2 + 24, dmg: def.dmg,
          kb: 240, color: '#b080ff', recover: 0.75, pitch: 0.8, hit: { heavy: true } });
        return;
      }
      if (e.cd <= 0 && d < (def.range || 80) * scaleOf(e) + t.r && (t.x - e.x) * e.facing > -10) {
        meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 140, step: 12, color: '#d0b0ff', sfx: 'hit_heavy', pitch: 0.9, vol: 0.4, recover: 0.5 });
        return;
      }
      approach(w, e, t, dt, sm, (def.range || 80) * 0.7);
      if (e.facing !== f0) {                                         // heavy shell: slow to turn around
        m.turn = (m.turn || 0) + dt;
        if (m.turn < 0.6) e.facing = f0; else m.turn = 0;
      } else m.turn = 0;
    },
  },
  golem: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd2 <= 0 && d < def.slamR * 0.8 + t.r) {
        e.cd2 = def.slamEvery || 5;
        slamV2(w, e, { r: def.slamR, time: def.slamTime, dmg: def.dmg, kind: 'fire', hit: { burn: def.burn }, color: '#ff9a4a', light: '#ff7a2a',
          after: (w2, en, r) => { w2.particles.burst('ember', en.x, en.y - 20, 14, { r: r * 0.5 }); w2.particles.burst('fire', en.x, en.y - 10, 8, { r: r * 0.4 }); } });
        return;
      }
      if (e.cd3 <= 0 && d < 900) { e.cd3 = def.eruptEvery || 7; golemErupt(w, e, t); return; }
      if (e.cd <= 0 && d < def.range + t.r) {
        meleeSwing(w, e, t, { dmg: def.punchDmg, kb: 170, step: 20, sfx: 'hit_heavy', vol: 0.5, pitch: 0.65, color: '#ffb070', recover: 0.55, kind: 'fire' });
        return;
      }
      approach(w, e, t, dt, sm, def.range * 0.7);
      if (Math.random() < dt * 8) w.particles.emit('ember', e.x + rng.range(-30, 30), e.y - rng.range(40, e.drawH * 0.8), { n: 1 });
    },
  },
};

function wormUnder(w, e, dt, t, sm) {
  const def = e.def, m = e.mem;
  e.untargetable = true; e.flying = true; e.solid = false;
  m.underT = (m.underT || 0) + dt;
  m.trailT = (m.trailT || 0) - dt;
  if (m.trailT <= 0) {
    m.trailT = 0.08;
    const L = m.trail || (m.trail = []);
    L.push(e.x, e.y, w.time);
    if (L.length > 48) L.splice(0, 3);
    w.particles.emit('dust', e.x + rng.range(-14, 14), e.y, { n: 2, colors: SAND });
    if (Math.random() < 0.3) w.particles.emit('debris', e.x, e.y - 6, { n: 1, colors: ['#c9a46a', '#a8844e'] });
  }
  if (Math.random() < dt * 2.5) sfx(w, 'step', e.x, { vol: 0.14, pitch: 0.35 });
  if (!t) { e.wander(w, dt, sm); return; }
  const d = e.steerTo(w, t.x, t.y, (def.burrowSpeed || 280) * sm, dt, 0);
  if ((m.underT > (def.minUnder || 1.4) && d < 40) || m.underT > (def.maxUnder || 4.5)) wormSurface(w, e, t);
}
