// V3 monster behaviors (GDD_V3 §10): Gloomfen Marsh (mire), Skyreach Ruins (sky), Glimmerdeep Caverns (crystal).
// Merged into the AI table by enemy.js (after AI_V2). Same contract as enemy_ai.js / enemy_ai_v2.js: think(world, enemy,
// dt, target, speedMul) runs while the monster is free; every attack shows a >= 0.35 s wind-up (pose 2) and a red
// fill-up telegraph before it can hurt. Optional hooks: setup, idle, incoming (damage taken), onDie, pose, ground, top.
//   frog          swamp_frog: hop-kites, spits a poison glob along an aim line (poison DoT); leaps away from melee
//   ghoul         bog_ghoul: slow shambler, muddy swipe (slow), long mud-arm GRAB (line) -> holds + drags + bites
//   bogtroll      bog_troll (elite): club, slam (mud pools), hurled mud boulder; regenerates unless recently burned
//   harpy         harpy: circles overhead, dive-swoops through the target (line), climbs away
//   sprite        storm_sprite: kites, calls lightning onto a red circle (shock stun), zips away when crowded
//   gargoyle      stone_gargoyle (elite): STONE SKIN (x0.5 damage unless mid-attack), dive crash (circle), wing gust ring
//   cavespider    cave_spider / spiderling: fast skittering biter, web shot (slow + web patch on the ground)
//   golemite      crystal_golemite: crystal shell absorbs half of every hit until it SHATTERS (then faster)
//   crystalgolem  crystal_golem (elite): slam, crystal spike line, 8-way shard burst, punch
// Must NOT import enemy.js.
import { rng, clamp } from '../core/math.js';
import { hitCircle, hitLine, dealDamage, applyStatus } from './combat.js';
import { glow } from '../core/render.js';
import { sfx, rayToBounds, inBounds, setLine, approach, kite, meleeSwing, impactFx, blink, TAU } from './enemy_ai.js';
import { dashAttack, slamV2 } from './enemy_ai_v2.js';
import { landed, applyPoison, groundHazard, lobShot, lightningStrike, crystalSpikes, MUD, CRYSTAL, FEATHERS } from './enemy_v2_fx.js';

function scaleOf(e) { return e.promoted ? e.drawH / (e.def.height || 100) : 1; }
const live = (e, t) => (e.target && !e.target.downed && !e.target.dead ? e.target : t);
const statusOnHit = (st) => (w, en, hit) => { for (const p of landed(w, en, hit)) applyStatus(p, st); };
export const STONE = ['#9a96a8', '#c8c4d4', '#6a6678'];
export function mudBurst(w, x, y, n, r) {
  w.particles.burst('dust', x, y, n, { colors: MUD, r });
  w.particles.burst('blood_goo', x, y - 6, Math.ceil(n * 0.6), { color: '#4a3a1e' });
}
export function crystalBurst(w, x, y, n, r) {
  w.particles.burst('ice', x, y, n, { colors: CRYSTAL, r });
  w.particles.burst('magic', x, y, Math.ceil(n * 0.5), { colors: CRYSTAL });
}
export function featherPuff(w, x, y, n) { w.particles.burst('confetti', x, y, n, { colors: FEATHERS, rain: true, size: 0.8, speed: 0.6 }); }

// =================================================================== mire
function frogSpit(w, e, t) {
  const def = e.def, wu = Math.max(0.35, def.aimTime || 0.5), n = e.elite ? 3 : 1, spread = 0.24, sp = def.spitSpeed || 560;
  const len = clamp(e.distTo(t) + 140, 380, 720), P = def.poison || { dps: 3, dur: 3 };
  e.aimAngle = e.angleTo(t); e.faceAngle(e.aimAngle);
  const tels = [];
  for (let i = 0; i < n; i++) {
    const tel = w.fx.telegraphLine(e.x, e.y, e.x, e.y, 26, wu, { alpha: 0.9 });
    setLine(tel, e.x, e.y, e.aimAngle + (i - (n - 1) / 2) * spread, len);
    tels.push(tel);
  }
  e.cd = (def.cooldown || 2.3) + wu;
  sfx(w, 'curse', e.x, { vol: 0.22, pitch: 1.9 });                   // croak
  e.startAction({ windup: wu, tels, pose: 2, light: '#c8f070', active: 0.12, recover: 0.4,
    windupTick(w2, en, dt, k) {
      en.z = Math.max(0, en.z - dt * 220);
      if (k < 0.55 && en.target) { en.aimAngle = en.angleTo(en.target); en.faceAngle(en.aimAngle); }
      for (let i = 0; i < n; i++) setLine(tels[i], en.x, en.y, en.aimAngle + (i - (n - 1) / 2) * spread, len);
      en.sxMul = 1 + 0.14 * k; en.syMul = 1 - 0.06 * k;                // throat puffs up
    },
    strike(w2, en) {
      en.sxMul = en.syMul = 1;
      for (let i = 0; i < n; i++) {
        const a = en.aimAngle + (i - (n - 1) / 2) * spread;
        w2.spawnProjectile({ x: en.x + Math.cos(a) * 22, y: en.y + Math.sin(a) * 8, angle: a, speed: sp, dmg: en.dmg(), team: 'enemy', source: en,
          draw: 'orb', color: '#9be04a', glow: 60, radius: 13, life: len / sp + 0.05, z: en.drawH * 0.42, kind: 'poison', knockback: 40,
          onHit: (w3, tg) => {
            if (tg.lastHitBy === en && tg.lastHitT === w3.time) applyPoison(w3, tg, P.dps, P.dur, en);
            w3.particles.burst('blood_goo', tg.x, tg.y - 40, 6, { color: '#7ac03a' });
          } });
      }
      w2.particles.burst('blood_goo', en.x + en.facing * 24, en.chestY(), 5, { color: '#9be04a' });
      sfx(w2, 'hit', en.x, { vol: 0.35, pitch: 0.6 });
    } });
}
/** Hop away from a hero in melee range (movement only, no damage). */
function frogLeap(w, e, t) {
  const a = Math.atan2(e.y - t.y, e.x - t.x) + rng.range(-0.6, 0.6), dist = 240, J = 0.42;
  const q = inBounds(w, e.x + Math.cos(a) * dist, e.y + Math.sin(a) * dist * 0.8, 60), tx = q.x, ty = q.y, x0 = e.x, y0 = e.y;
  let jt = 0;
  if (Math.abs(tx - x0) > 8) e.facing = tx > x0 ? 1 : -1;
  e.startAction({ windup: 0.15, pose: 2, active: J, recover: 0.2,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.25 * k; en.sxMul = 1 + 0.15 * k; },
    strike(w2, en) { en.sxMul = 0.85; en.syMul = 1.2; sfx(w2, 'dash', en.x, { vol: 0.25, pitch: 2 }); },
    during(w2, en, dt) {
      jt += dt;
      const k = clamp(jt / J, 0, 1);
      en.x = x0 + (tx - x0) * k; en.y = y0 + (ty - y0) * k; en.z = Math.sin(k * Math.PI) * 90; en.moving = true;
      if (k < 1) return false;
      en.z = 0; en.sxMul = 1.2; en.syMul = 0.8;
      mudBurst(w2, en.x, en.y, 5, 22);
      return true;
    },
    cancel(w2, en) { en.z = 0; } });
}

function ghoulGrab(w, e, t) {
  const def = e.def, s = scaleOf(e), a = e.angleTo(t), wu = Math.max(0.35, def.grabTime || 0.6), hold = def.hold || 1.1;
  const reach = Math.max(90, Math.min((def.grabReach || 240) * s, rayToBounds(w, e.x, e.y, a, 10) + 40)), wd = 60 * s;
  const tel = w.fx.telegraphLine(e.x, e.y, e.x + Math.cos(a) * reach, e.y + Math.sin(a) * reach, wd, wu);
  e.aimAngle = a; e.faceAngle(a);
  sfx(w, 'curse', e.x, { vol: 0.35, pitch: 0.4 });
  const G = { p: null, t: 0, bit: false };
  e.startAction({ windup: wu, tel, pose: 2, active: 0.3 + hold, recover: 0.6,
    windupTick(w2, en, dt, k) {
      en.sxMul = 1 - 0.06 * k;
      if (Math.random() < dt * 14) w2.particles.emit('dust', en.x + rng.range(-20, 20), en.y, { n: 1, colors: MUD });
    },
    strike(w2, en) {
      en.sxMul = 1.1;
      const x2 = en.x + Math.cos(a) * reach, y2 = en.y + Math.sin(a) * reach;
      const hit = hitLine(w2, en, en.x, en.y, x2, y2, wd, en.dmg(), { team: 'enemy', knockback: 0, stun: hold, slow: def.slow });
      G.p = landed(w2, en, hit).sort((p, q) => en.distTo(p) - en.distTo(q))[0] || null;
      G.t = 0;
      if (G.p) {
        w2.fx.number(G.p.x, G.p.y - (G.p.height || 100) - 24, 0, { text: 'GRABBED!', color: '#c8d890' });
        sfx(w2, 'hit_heavy', en.x, { vol: 0.5, pitch: 0.6 });
      } else sfx(w2, 'slash', en.x, { vol: 0.35, pitch: 0.5 });
      mudBurst(w2, x2, y2, 6, 30);
    },
    during(w2, en, dt) {
      G.t += dt;
      const p = G.p;
      if (!p) return G.t > 0.3;
      if (p.dead || p.downed) return true;
      const f = Math.min(1, dt * 10), off = en.r + (p.r || 20) + 6;   // drag the hero in front of the ghoul
      p.x += (en.x + Math.cos(a) * off - p.x) * f; p.y += (en.y + Math.sin(a) * off * 0.8 - p.y) * f;
      if (G.t < 0.3 + hold * 0.55) return false;
      G.bit = true;                                                    // ...and bite
      dealDamage(w2, p, en.dmg(def.biteDmg), { source: en, knockback: 170, from: en, heavy: true });
      w2.particles.burst('blood_goo', p.x, p.y - 50, 8, { color: '#5a6a3a' });
      w2.fx.slash(p.x, p.y - 50, a, 60, 2.4, '#c8d890', 0.18);
      sfx(w2, 'hit_heavy', p.x, { vol: 0.6, pitch: 0.8 });
      return true;
    },
    end(w2, en) { en.sxMul = 1; G.p = null; },
    cancel() { G.p = null; },
    top(ctx, w2, en) {                                                 // the mud arm reaching out
      if (en.state !== 'strike' || G.bit) return;
      const k = Math.min(1, G.t / 0.12), sx = en.x + en.facing * en.r * 0.4, sy = en.y - en.drawH * 0.45;
      const p = G.p, ex = p ? p.x : en.x + Math.cos(a) * reach * k, ey = p ? p.y - (p.height || 100) * 0.45 : en.y + Math.sin(a) * reach * k - en.drawH * 0.3;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#1e160a'; ctx.lineWidth = 17;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + ex) / 2, (sy + ey) / 2 - 30, ex, ey); ctx.stroke();
      ctx.strokeStyle = '#5a4a2a'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + ex) / 2, (sy + ey) / 2 - 30, ex, ey); ctx.stroke();
      ctx.fillStyle = '#6e5a34'; ctx.strokeStyle = '#1e160a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ex, ey, 11, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    } });
}

function trollRegen(w, e, dt) {
  const def = e.def, m = e.mem, burning = !!(e.status && e.status.burn && e.status.burn.t > 0);
  if (burning) m.burnT = w.time;
  const was = m.regenOn;
  m.regenOn = !burning && w.time - (m.burnT != null ? m.burnT : -99) > (def.regenStop || 3) && e.hp < e.maxHp;
  if (was && !m.regenOn && m.burnT === w.time) w.fx.number(e.x, e.y - e.drawH - 14, 0, { text: 'REGEN STOPPED', color: '#ffa04a' });
  if (!m.regenOn) return;
  if (!was && w.time - (m.regenFx || -9) > 5) { m.regenFx = w.time; w.fx.number(e.x, e.y - e.drawH - 14, 0, { text: 'REGENERATING', color: '#7dff8a' }); }
  m.acc = (m.acc || 0) + e.maxHp * (def.regen || 0.012) * dt;
  if (m.acc >= 1) { const h = Math.floor(m.acc); m.acc -= h; e.hp = Math.min(e.maxHp, e.hp + h); e._lastHp = e.hp; }
  if (Math.random() < dt * 4) w.particles.emit('heal', e.x + rng.range(-30, 30), e.chestY(), { n: 1 });
}
function trollHurl(w, e, t) {
  const def = e.def, s = scaleOf(e);
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.3, pitch: 1.0 });
  e.startAction({ windup: 0.5, pose: 2, light: '#c8f070', active: 0.2, recover: 0.5,
    windupTick(w2, en, dt) { if (Math.random() < dt * 16) w2.particles.emit('dust', en.x + en.facing * 30, en.y - 10, { n: 1, colors: MUD }); },
    strike(w2, en) {
      const p = live(en, t), q = inBounds(w2, p.x, p.y, 50);
      lobShot(w2, en, q.x, q.y, { style: 'mud', r: (def.hurlR || 110) * s, time: def.hurlTime || 1.0, dmg: def.hurlDmg, kind: 'phys', knockback: 160, size: 2.2 * s,
        slow: { amt: 0.35, dur: 1.5 }, fromX: en.x + en.facing * 40, fromY: en.y, fromZ: en.drawH * 0.9,
        hazard: { kind: 'mud', r: 90 * s, life: 3.5, slow: { amt: 0.35, dur: 0.6 } } });
      sfx(w2, 'dash', en.x, { vol: 0.5, pitch: 0.5 });
    } });
}

// =================================================================== sky
function spriteCast(w, e, t) {
  const def = e.def, wu = Math.max(0.35, def.castTime || 0.5), n = e.elite ? 3 : 1;
  e.cd = (def.cooldown || 2.6) + wu;
  e.faceTo(t);
  sfx(w, 'laser', e.x, { vol: 0.2, pitch: 2.2 });
  e.startAction({ windup: wu, pose: 2, light: '#9fe0ff', active: 0.15, recover: 0.4,
    windupTick(w2, en, dt) { if (Math.random() < dt * 22) w2.particles.emit('spark', en.x + rng.range(-16, 16), en.chestY() - 20, { n: 1, colors: ['#ffffff', '#9fe0ff'], speed: 0.3 }); },
    strike(w2, en) {
      const tg = live(en, t);
      for (let i = 0; i < n; i++) {
        let x = tg.x, y = tg.y;
        if (i) { const a = rng.range(0, TAU), r = rng.range(110, 190); x += Math.cos(a) * r; y += Math.sin(a) * r * 0.75; }
        const q = inBounds(w2, x, y, 50);
        lightningStrike(w2, en, q.x, q.y, { r: (def.boltR || 80) * scaleOf(en), time: (def.boltTime || 0.95) + i * 0.15, dmg: def.dmg, stun: def.stun || 0.3, color: '#9fe0ff' });
      }
      w2.fx.lightning(en.x, en.chestY() - 10, en.x + rng.range(-30, 30), en.chestY() - 150, '#bfe8ff', 0.18);
    } });
}
function gargoyleDive(w, e, t) {
  const def = e.def, s = scaleOf(e), R = (def.diveR || 170) * s, wu = Math.max(0.35, def.diveTime || 1.0);
  const q = inBounds(w, t.x, t.y, 60), tx = q.x, ty = q.y, x0 = e.x, y0 = e.y;
  const tel = w.fx.telegraphCircle(tx, ty, R, wu);
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.35, pitch: 1.3 });
  e.startAction({ windup: wu, tel, pose: 2, light: '#ffcf6a', active: 0.25, recover: 0.8,
    windupTick(w2, en, dt, k) {
      if (k < 0.25) { en.syMul = 1 - 0.4 * k; return; }                // crouch, then leap and glide over the circle
      const p = (k - 0.25) / 0.75;
      en.syMul = 1; en.x = x0 + (tx - x0) * p; en.y = y0 + (ty - y0) * p; en.z = Math.sin(p * Math.PI) * 260;
      en.untargetable = en.z > 140;
      if (Math.random() < dt * 10) w2.particles.emit('dust', en.x, en.y, { n: 1 });
    },
    strike(w2, en) {
      en.x = tx; en.y = ty; en.z = 0; en.untargetable = false;
      w2.clampToArena(en);
      hitCircle(w2, en, tx, ty, R, en.dmg(def.dmg), { team: 'enemy', knockback: 260, heavy: true, stun: 0.4 });
      impactFx(w2, tx, ty, R, '#e8e4f4', 12);
      w2.particles.burst('debris', tx, ty, 12, { colors: STONE, r: R * 0.4 });
    },
    cancel(w2, en) { en.z = 0; en.untargetable = false; } });
}

// =================================================================== crystal
function webShot(w, e, t) {
  const def = e.def, wu = Math.max(0.35, def.webTime || 0.45), sp = def.webSpeed || 620, S = def.webSlow || { amt: 0.4, dur: 2 };
  const len = clamp(e.distTo(t) + 120, 300, 640);
  e.aimAngle = e.angleTo(t); e.faceAngle(e.aimAngle);
  const tel = w.fx.telegraphLine(e.x, e.y, e.x, e.y, 30, wu, { alpha: 0.9 });
  setLine(tel, e.x, e.y, e.aimAngle, len);
  sfx(w, 'step', e.x, { vol: 0.3, pitch: 2 });
  e.startAction({ windup: wu, tel, pose: 2, active: 0.12, recover: 0.35,
    windupTick(w2, en, dt, k) {
      if (k < 0.6 && en.target) { en.aimAngle = en.angleTo(en.target); en.faceAngle(en.aimAngle); }
      setLine(tel, en.x, en.y, en.aimAngle, len);
      en.syMul = 1 - 0.1 * k;
    },
    strike(w2, en) {
      en.syMul = 1;
      const a = en.aimAngle;
      let placed = false;
      const web = (w3, x, y) => { if (placed) return; placed = true; groundHazard(w3, en, x, y, { kind: 'web', r: 64, life: 4, slow: { amt: 0.35, dur: 0.5 } }); };
      w2.spawnProjectile({ x: en.x + Math.cos(a) * 20, y: en.y + Math.sin(a) * 8, angle: a, speed: sp, dmg: en.dmg(def.webDmg || 4), team: 'enemy', source: en,
        draw: 'orb', color: '#f0f0ff', glow: 50, radius: 14, life: len / sp + 0.05, z: en.drawH * 0.3, kind: 'phys', knockback: 20, hitOpts: { slow: S },
        onHit: (w3, tg) => web(w3, tg.x, tg.y), onExpire: (w3, p) => web(w3, p.x, p.y) });
      sfx(w2, 'arrow', en.x, { vol: 0.3, pitch: 1.6 });
    } });
}
function shatterShell(w, e) {
  const m = e.mem;
  m.shell = 0; m.broken = true;
  e.speed *= 1.3; e.atkSpeed *= 1.2; e.lightR *= 0.6;
  crystalBurst(w, e.x, e.chestY(), 18, 30);
  w.fx.number(e.x, e.y - e.drawH - 16, 0, { text: 'SHATTERED!', color: '#e0c8ff' });
  w.fx.light(e.x, e.chestY(), 220, '#c070ff', 0.35, 0.8);
  sfx(w, 'ice', e.x, { vol: 0.6, pitch: 0.8 });
}
function golemSpikes(w, e, t) {
  const def = e.def, a = e.angleTo(t), s = scaleOf(e);
  const x0 = e.x + Math.cos(a) * e.r * 0.8, y0 = e.y + Math.sin(a) * e.r * 0.8;
  const len = Math.max(120, Math.min(def.spikeLen || 660, rayToBounds(w, x0, y0, a, 30))), wd = (def.spikeWidth || 80) * s;
  const wu = Math.max(0.35, def.spikeTime || 1.0);
  const tel = w.fx.telegraphLine(x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len, wd, wu);
  e.aimAngle = a; e.faceAngle(a);
  sfx(w, 'boss_roar', e.x, { vol: 0.35, pitch: 1.0 });
  e.startAction({ windup: wu, tel, pose: 2, light: '#c070ff', active: 0.3, recover: 0.7,
    windupTick(w2, en, dt) { if (Math.random() < dt * 20) w2.particles.emit('magic', en.x + en.facing * 40, en.y - en.drawH * 0.5, { n: 1, colors: CRYSTAL }); },
    strike(w2, en) {
      hitLine(w2, en, x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len, wd, en.dmg(def.spikeDmg), { team: 'enemy', knockback: 150, slow: { amt: 0.25, dur: 1.5 } });
      crystalSpikes(w2, x0, y0, a, len, wd);
      impactFx(w2, x0, y0, 90, '#e0c8ff', 8);
      sfx(w2, 'ice', en.x, { vol: 0.8, pitch: 0.5 });
    } });
}
function golemShards(w, e, t) {
  const def = e.def, n = def.shardN || 8, wu = Math.max(0.35, def.shardTime || 0.8), sp = def.shardSpeed || 520, L = def.shardLen || 560;
  const a0 = e.angleTo(t), tels = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU, tel = w.fx.telegraphLine(e.x, e.y, e.x, e.y, 30, wu, { alpha: 0.85 });
    setLine(tel, e.x, e.y, a, Math.min(L, rayToBounds(w, e.x, e.y, a, 0) + 40));
    tels.push(tel);
  }
  sfx(w, 'ice', e.x, { vol: 0.45, pitch: 0.4 });
  e.startAction({ windup: wu, tels, pose: 2, light: '#c070ff', active: 0.2, recover: 0.6,
    windupTick(w2, en, dt, k) {
      en.syMul = 1 + 0.06 * k;
      if (Math.random() < dt * 30) { const a = rng.range(0, TAU), r = 160 * (1 - k) + 30; w2.particles.emit('magic', en.x + Math.cos(a) * r, en.chestY() + Math.sin(a) * r * 0.6, { n: 1, colors: CRYSTAL }); }
    },
    strike(w2, en) {
      en.syMul = 1;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * TAU;
        w2.spawnProjectile({ x: en.x + Math.cos(a) * 30, y: en.y + Math.sin(a) * 14, angle: a, speed: sp, dmg: en.dmg(def.shardDmg), team: 'enemy', source: en,
          draw: 'shard', color: '#d8b8ff', glow: 70, radius: 13, life: L / sp, z: en.drawH * 0.35, kind: 'phys', knockback: 60 });
      }
      crystalBurst(w2, en.x, en.chestY(), 14, 40);
      w2.fx.ring(en.x, en.y, 20, 220, '#e0c8ff', 0.3, 8);
      sfx(w2, 'ice', en.x, { vol: 0.7, pitch: 0.7 });
    } });
}

// =================================================================== the V3 AI table
export const AI_V3 = {
  // ------------------------------------------------------------- mire
  frog: {
    think(w, e, dt, t, sm) {
      const def = e.def, keep = def.keepDist || 360, d = e.distTo(t), m = e.mem;
      if (e.cd2 <= 0 && d < 160) { e.cd2 = rng.range(2.4, 3.4); frogLeap(w, e, t); return; }
      if (e.cd <= 0 && d < keep + 260 && d > 60) { frogSpit(w, e, t); return; }
      m.ph = (m.ph || 0) + dt * (def.hopRate || 2.2);                   // hop, hop, hop
      const ph = m.ph % 1, k = Math.sin(ph * Math.PI);
      e.z = k * 18 * scaleOf(e);
      kite(w, e, t, dt, sm * (0.2 + 1.25 * k), keep);
      if (ph < (m.lastPh || 0)) w.particles.emit('dust', e.x, e.y - 2, { n: 2, colors: MUD });
      m.lastPh = ph;
    },
    idle(w, e, dt, sm) { e.z = 0; e.wander(w, dt, sm); },
    pose(e) { return !e.action && !e._killed && e.state !== 'spawn' ? (e.z > 5 ? 1 : 0) : null; },
    onDie(w, e) { e.z = 0; },
  },
  ghoul: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t), s = scaleOf(e), reach = (def.range || 76) * s;
      if (e.cd3 <= 0 && d > 110 && d < (def.grabReach || 240) * s + 20) { e.cd3 = (def.grabEvery || 5) + rng.range(0, 1.5); ghoulGrab(w, e, t); return; }
      if (e.cd <= 0 && d < reach + t.r) {
        meleeSwing(w, e, t, { color: '#a8b878', sfx: 'slash', pitch: 0.6, vol: 0.4, step: 10, onHit: statusOnHit({ slow: def.slow || { amt: 0.3, dur: 1.5 } }) });
        return;
      }
      approach(w, e, t, dt, sm * (0.75 + 0.4 * Math.abs(Math.sin(e.age * 2.2 + e.wob))), reach * 0.75);   // lurching shamble
      if (e.moving && Math.random() < dt * 3) w.particles.emit('dust', e.x, e.y - 2, { n: 1, colors: MUD });
      if (Math.random() < dt * 0.12) sfx(w, 'curse', e.x, { vol: 0.12, pitch: 0.35 });
    },
  },
  bogtroll: {
    incoming(e, dmg, opts, w) { if (opts.kind === 'fire' && w) e.mem.burnT = w.time; return dmg; },
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      trollRegen(w, e, dt);
      if (e.cd2 <= 0 && d < def.slamR * 0.8 + t.r) {
        e.cd2 = def.slamEvery || 5;
        slamV2(w, e, { r: def.slamR, time: def.slamTime, dmg: def.dmg, kb: 240, color: '#a89060', light: '#c8f070', pitch: 1.1,
          after: (w2, en, r) => {
            mudBurst(w2, en.x, en.y, 12, r * 0.5);
            for (let i = 0; i < 3; i++) {
              const a = rng.range(0, TAU), q = inBounds(w2, en.x + Math.cos(a) * r * 0.7, en.y + Math.sin(a) * r * 0.5, 50);
              groundHazard(w2, en, q.x, q.y, { kind: 'mud', r: 80, life: 4, slow: { amt: 0.35, dur: 0.6 } });
            }
          } });
        return;
      }
      if (e.cd3 <= 0 && d > 220 && d < 820) { e.cd3 = def.hurlEvery || 6; trollHurl(w, e, t); return; }
      if (e.cd <= 0 && d < def.range + t.r) {
        meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 150, step: 18, sfx: 'hit_heavy', vol: 0.45, pitch: 0.65, color: '#c8d890', recover: 0.5 });
        return;
      }
      approach(w, e, t, dt, sm, def.range * 0.7);
    },
    top(ctx, w, e) { if (e.mem.regenOn) glow(ctx, e.x, e.chestY(), 70, '#7dff8a', 0.18 + 0.1 * Math.sin(e.age * 6)); },
  },
  // ------------------------------------------------------------- sky
  harpy: {
    think(w, e, dt, t, sm) {
      const def = e.def, m = e.mem, d = e.distTo(t);
      if (m.oa == null) { m.oa = rng.range(0, TAU); m.flee = 0; }
      m.oa += dt * 1.3 * e.strafeDir;
      if (m.flee > 0) m.flee -= dt;
      if (e.cd3 <= 0 && m.flee <= 0 && d > 140 && d < (def.diveDist || 540)) {
        e.cd3 = (def.diveEvery || 3.2) + rng.range(0, 1.2);
        sfx(w, 'curse', e.x, { vol: 0.25, pitch: 2.2 });                 // screech
        dashAttack(w, e, t, { toTarget: true, overshoot: 170, dist: (def.diveDist || 540) + 170, speed: def.diveSpeed || 1150, time: def.diveTime || 0.55,
          width: e.r * 2 + 26, dmg: def.dmg, kb: 150, arcZ: -(e.hover * 0.8), color: '#f0e0c0', recover: 0.35, pitch: 2.6,
          end: (w2, en) => { en.mem.flee = 1.1; featherPuff(w2, en.x, en.chestY(), 4); } });
        return;
      }
      if (e.cd <= 0 && m.flee <= 0 && d < (def.range || 62) + t.r + 8) {
        meleeSwing(w, e, t, { dmg: def.clawDmg, color: '#f0e0c0', sfx: 'slash', pitch: 1.6, vol: 0.3, step: 14, end(w2, en) { en.mem.flee = 0.8; } });
        return;
      }
      const R = (m.flee > 0 ? 300 : 230) + Math.sin(e.age * 1.7 + e.wob) * 40;   // circle the prey overhead
      e.steerTo(w, t.x + Math.cos(m.oa) * R, t.y + Math.sin(m.oa) * R * 0.7, e.speed * sm * (m.flee > 0 ? 1.1 : 0.8), dt);
      if (Math.random() < dt * 0.8) featherPuff(w, e.x, e.chestY(), 1);
    },
  },
  sprite: {
    think(w, e, dt, t, sm) {
      const def = e.def, keep = def.keepDist || 420, d = e.distTo(t);
      if (e.cd3 <= 0 && (d < 200 || d > keep + 300)) {
        e.cd3 = (def.zipEvery || 4) + rng.range(0, 1);
        blink(w, e, t, { dist: keep * rng.range(0.8, 1.05), time: def.zipTime || 0.35, color: '#9fe0ff', size: 0.6 });
        return;
      }
      if (e.cd <= 0 && d < keep + 320 && d > 50) { spriteCast(w, e, t); return; }
      kite(w, e, t, dt, sm, keep);
      if (Math.random() < dt * 4) w.particles.emit('spark', e.x + rng.range(-12, 12), e.chestY(), { n: 1, colors: ['#ffffff', '#9fe0ff'], speed: 0.25 });
    },
  },
  gargoyle: {
    /** STONE SKIN: x0.5 damage while it is not attacking (wind-ups / strikes / recoveries are the openings). */
    incoming(e, dmg, opts, w) {
      if (opts.isDot || e.action || e.stunned) return dmg;
      if (w && w.time - (e.mem.stoneFx || -9) > 0.45) {
        e.mem.stoneFx = w.time;
        w.particles.burst('debris', e.x, e.chestY(), 4, { colors: STONE, r: 16 });
        w.fx.number(e.x, e.y - e.drawH - 10, 0, { text: 'STONE SKIN', color: '#c8c4d4' });
        sfx(w, 'shield', e.x, { vol: 0.3, pitch: 0.5 });
      }
      return dmg * (e.def.stone || 0.5);
    },
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd2 <= 0 && d > 160 && d < 760) { e.cd2 = def.diveEvery || 6; gargoyleDive(w, e, t); return; }
      if (e.cd3 <= 0 && d < (def.gustR || 230) * 0.9 + t.r) {
        e.cd3 = def.gustEvery || 7;
        slamV2(w, e, { r: def.gustR || 230, time: def.gustTime || 0.8, dmg: def.gustDmg, kb: 560, color: '#e8f4ff', light: '#ffcf6a', pitch: 1.7, recover: 0.6,
          after: (w2, en, r) => {
            w2.fx.ring(en.x, en.y, 30, r * 1.6, '#ffffff', 0.4, 14);
            w2.particles.burst('dust', en.x, en.y, 16, { r: r * 0.7 });
            featherPuff(w2, en.x, en.chestY(), 6);
            sfx(w2, 'dash', en.x, { vol: 0.8, pitch: 0.45 });
          } });
        return;
      }
      if (e.cd <= 0 && d < def.range + t.r) {
        meleeSwing(w, e, t, { dmg: def.clawDmg, kb: 140, step: 18, sfx: 'slash', vol: 0.45, pitch: 0.7, color: '#e8e4f4', recover: 0.5 });
        return;
      }
      approach(w, e, t, dt, sm, def.range * 0.7);
    },
    top(ctx, w, e) {                                                   // stone sheen while armoured
      if (e.action || e._killed) return;
      glow(ctx, e.x, e.chestY(), e.drawH * 0.32, '#d8d4e8', 0.1 + 0.05 * Math.sin(e.age * 3));
    },
  },
  // ------------------------------------------------------------- crystal
  cavespider: {
    /** Hit and run: bite, skitter back out of reach, web the hero from range, dart back in. */
    think(w, e, dt, t, sm) {
      const def = e.def, reach = (def.range || 66) * scaleOf(e), d = e.distTo(t), m = e.mem;
      if (m.back > 0) m.back -= dt;
      if (def.webEvery > 0 && e.cd3 <= 0 && d > 130 && d < 560) { e.cd3 = def.webEvery + rng.range(0, 1.2); m.back = 0; webShot(w, e, t); return; }
      if (m.back > 0) {
        const a = Math.atan2(e.y - t.y, e.x - t.x) + e.strafeDir * 0.6;
        e.steerTo(w, t.x + Math.cos(a) * 280, t.y + Math.sin(a) * 210, e.speed * sm, dt);
        return;
      }
      if (e.cd <= 0 && d < reach + t.r) {
        meleeSwing(w, e, t, { color: '#d8f0a0', sfx: 'slash', pitch: 1.7, vol: 0.3, step: 16, kb: 50,
          end(w2, en) { if (en.def.webEvery > 0 && rng.chance(0.6)) en.mem.back = rng.range(0.6, 1.0); } });
        return;
      }
      approach(w, e, t, dt, sm * (0.75 + 0.5 * Math.max(0, Math.sin(e.age * 11 + e.wob))), reach * 0.75);   // skittering
    },
  },
  golemite: {
    setup(w, e) { e.mem.shell = e.maxHp * (e.def.shellHp || 0.45); },
    /** Crystal shell: halves every hit until it has soaked shellHp x max HP, then SHATTERS (faster, full damage). */
    incoming(e, dmg, opts, w) {
      const m = e.mem;
      if (!(m.shell > 0) || opts.isDot) return dmg;
      m.shell -= dmg;
      if (w && w.time - (m.shellFx || -9) > 0.4) {
        m.shellFx = w.time;
        w.particles.burst('ice', e.x, e.chestY(), 4, { colors: CRYSTAL, r: 14 });
        sfx(w, 'shield', e.x, { vol: 0.25, pitch: 1.4 });
      }
      if (m.shell <= 0 && w) shatterShell(w, e);
      return dmg * (e.def.shell || 0.5);
    },
    think(w, e, dt, t, sm) {
      const def = e.def, reach = (def.range || 78) * scaleOf(e), d = e.distTo(t);
      if (e.cd2 <= 0 && d < def.slamR * 0.9 + t.r) {
        e.cd2 = def.slamEvery || 5;
        slamV2(w, e, { r: def.slamR, time: def.slamTime, dmg: def.slamDmg, kb: 180, color: '#d8b8ff', light: '#c070ff', pitch: 1.6, recover: 0.6,
          after: (w2, en, r) => crystalBurst(w2, en.x, en.y - 10, 10, r * 0.5) });
        return;
      }
      if (e.cd <= 0 && d < reach + t.r) { meleeSwing(w, e, t, { kb: 120, step: 12, sfx: 'hit_heavy', vol: 0.4, pitch: 1.0, color: '#e0c8ff', recover: 0.5 }); return; }
      approach(w, e, t, dt, sm, reach * 0.7);
    },
    top(ctx, w, e) {
      if (!(e.mem.shell > 0) || e._killed) return;
      glow(ctx, e.x, e.chestY(), e.drawH * 0.42, '#c8a0ff', 0.22 + 0.1 * Math.sin(e.age * 4 + e.wob));
    },
  },
  crystalgolem: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t), m = e.mem;
      m.shardT = (m.shardT != null ? m.shardT : 3.5) - dt;
      if (e.cd2 <= 0 && d < def.slamR * 0.8 + t.r) {
        e.cd2 = def.slamEvery || 5;
        slamV2(w, e, { r: def.slamR, time: def.slamTime, dmg: def.dmg, kb: 240, color: '#e0c8ff', light: '#c070ff',
          after: (w2, en, r) => crystalBurst(w2, en.x, en.y - 10, 14, r * 0.5) });
        return;
      }
      if (m.shardT <= 0 && d < 620) { m.shardT = def.shardEvery || 8; golemShards(w, e, t); return; }
      if (e.cd3 <= 0 && d > 170 && d < (def.spikeLen || 660) + 60) { e.cd3 = def.spikeEvery || 6.5; golemSpikes(w, e, t); return; }
      if (e.cd <= 0 && d < def.range + t.r) {
        meleeSwing(w, e, t, { dmg: def.punchDmg, kb: 170, step: 20, sfx: 'hit_heavy', vol: 0.5, pitch: 0.7, color: '#e0c8ff', recover: 0.55 });
        return;
      }
      approach(w, e, t, dt, sm, def.range * 0.7);
      if (Math.random() < dt * 5) w.particles.emit('magic', e.x + rng.range(-30, 30), e.y - rng.range(40, e.drawH * 0.8), { n: 1, colors: CRYSTAL });
    },
  },
};
