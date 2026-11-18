// Monster behaviors (GDD §4.5). AI[def.ai].think(world, enemy, dt, target, speedMul) runs when the enemy is free
// (not spawning, stunned or mid-attack). Attacks go through enemy.startAction() (see enemy.js header) and always
// show a >= 0.35 s wind-up (pose 2) plus a red ground telegraph that fills up before it hits.
// This module must NOT import enemy.js (enemy.js imports it). Shared helpers are exported for the boss kits.
import { rng, clamp } from '../core/math.js';
import { ENEMY_SCALE } from '../data/config.js';
import { hitArc, hitCircle, hitLine, heal } from './combat.js';
import { rgba } from '../core/render.js';

export const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// ==================================================================== shared helpers
export function sfx(world, name, x, o = {}) {
  const g = world.game;
  if (!g) return;
  o.pan = g.audio.panFor(x, world.camera.x);
  g.audio.sfx(name, o);
}
/** Distance from (x,y) along angle a to the arena bounds (minus margin). */
export function rayToBounds(world, x, y, a, margin = 0) {
  const b = world.arena.bounds, c = Math.cos(a), s = Math.sin(a);
  let t = 1e5;
  if (c > 1e-6) t = Math.min(t, (b.x + b.w - margin - x) / c); else if (c < -1e-6) t = Math.min(t, (b.x + margin - x) / c);
  if (s > 1e-6) t = Math.min(t, (b.y + b.h - margin * 0.5 - y) / s); else if (s < -1e-6) t = Math.min(t, (b.y + margin * 0.5 - y) / s);
  return Math.max(0, t);
}
const TMP = { x: 0, y: 0 };
/** Shared result point of inBounds() / lightPush() (read right after the call). */
export const LIGHT_PT = TMP;
/** Clamp a point inside the arena bounds (returns shared TMP). */
export function inBounds(world, x, y, margin = 40) {
  const b = world.arena.bounds;
  TMP.x = clamp(x, b.x + margin, b.x + b.w - margin); TMP.y = clamp(y, b.y + margin * 0.6, b.y + b.h - margin * 0.6);
  return TMP;
}
/** If (x,y) is inside a light pool (+margin), put the nearest point outside it in TMP and return true. */
export function lightPush(world, x, y, margin) {
  for (const a of world.altars) {
    if (!a.lit) continue;
    const R = a.radius ? a.radius() : 0;
    if (R > 0 && pushOut(x, y, a.x, a.y, R + margin)) return true;
  }
  for (const s of world.lightSources) if (pushOut(x, y, s.x, s.y, s.r + margin)) return true;
  return false;
}
function pushOut(x, y, cx, cy, R) {
  const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
  if (d2 >= R * R) return false;
  const d = Math.sqrt(d2) || 1;
  TMP.x = cx + (d2 > 1 ? dx / d : 1) * (R + 6); TMP.y = cy + (d2 > 1 ? dy / d : 0) * (R + 6);
  return true;
}
/** Point telegraph line `tel` from (x,y) along angle a for len px. */
export function setLine(tel, x, y, a, len) {
  tel.x = tel.x1 = x; tel.y = tel.y1 = y;
  tel.x2 = x + Math.cos(a) * len; tel.y2 = y + Math.sin(a) * len;
}
/** Living (or emerging) monsters of a type. */
export function countType(world, id) {
  let n = 0;
  for (const e of world.enemies) if (e.type === id && !e._killed && !e.dead) n++;
  for (const p of world.pending) if (p.enemy && p.enemy.type === id) n++;
  return n;
}
function scaleOf(e) { return e.promoted ? e.drawH / (e.def.height || 100) : 1; }

// ==================================================================== movement patterns
/** Close in on the target; from afar aim at a flanking point so crowds encircle the heroes. */
export function approach(world, e, t, dt, sm, stop) {
  const d = e.distTo(t);
  let tx = t.x, ty = t.y;
  if (d > 200) {
    const a = Math.atan2(e.y - t.y, e.x - t.x) + e.flank * 0.9, r = Math.min(d * 0.5, 180);
    tx = t.x + Math.cos(a) * r; ty = t.y + Math.sin(a) * r;
  }
  e.steerTo(world, tx, ty, e.speed * sm, dt, d > 200 ? 0 : stop);
  if (d < 320) e.faceTo(t);
  return d;
}
/** Ranged spacing: back off when too close, close in when too far, strafe around the target otherwise. */
export function kite(world, e, t, dt, sm, keep) {
  const dx = e.x - t.x, dy = e.y - t.y, d = Math.hypot(dx, dy) || 1;
  const sp = e.speed * sm, m = e.mem;
  m.strafeT = (m.strafeT || rng.range(1.5, 3)) - dt;
  if (m.strafeT <= 0) { m.strafeT = rng.range(1.5, 3.2); e.strafeDir = -e.strafeDir; }
  if (d < keep - 110) {
    e.steerTo(world, e.x + (dx / d) * 120 - (dy / d) * e.strafeDir * 60, e.y + (dy / d) * 120 + (dx / d) * e.strafeDir * 60, sp * 0.9, dt);
  } else if (d > keep + 70) {
    approach(world, e, t, dt, sm, keep);
  } else {
    const a = Math.atan2(dy, dx) + e.strafeDir * 0.55;
    e.steerTo(world, t.x + Math.cos(a) * keep, t.y + Math.sin(a) * keep, sp * 0.45, dt);
  }
  e.faceTo(t);
}

// ==================================================================== attack builders
/**
 * Telegraphed melee cone. o {reach, arc (deg), windup, dmg, kb, kind, sanity, heavy, step, color, flip, sfx, pitch, vol,
 *   active, recover, cooldown, angle, onHit(w,e,hit), end(w,e)}
 */
export function meleeSwing(world, e, t, o = {}) {
  const def = e.def;
  const reach = (o.reach || def.range || 70) * scaleOf(e);
  const arc = (o.arc || def.arc || 100) * DEG;
  const wu = Math.max(0.35, o.windup || def.windup || 0.45);
  const ang = o.angle != null ? o.angle : e.angleTo(t);
  e.aimAngle = ang; e.faceAngle(ang);
  const tel = world.fx.telegraphCone(e.x, e.y, ang, arc, reach + 10, wu, { follow: e });
  e.cd = (o.cooldown != null ? o.cooldown : def.cooldown || 1.2) + wu;
  return e.startAction({ windup: wu, tel, pose: 2, active: o.active || 0.14, recover: o.recover != null ? o.recover : 0.38,
    strike(w, en) {
      const a = en.aimAngle, st = o.step != null ? o.step : 10;
      en.x += Math.cos(a) * st; en.y += Math.sin(a) * st;
      const hit = hitArc(w, en, en.x, en.y, a, arc, reach + 10, en.dmg(o.dmg), { team: 'enemy', knockback: o.kb != null ? o.kb : 80,
        kind: o.kind || 'phys', sanity: o.sanity || 0, heavy: !!o.heavy, basic: !o.area });   // basic swing: a vanish-hidden hero is NOT hit (stealth rule); o.area = a wide special cone
      const cy = en.y - (en.flying ? en.hover : 0) - en.drawH * 0.32;
      w.fx.slash(en.x + Math.cos(a) * reach * 0.25, cy + Math.sin(a) * reach * 0.2, a, reach * 0.85, Math.min(arc + 0.35, 5.2), o.color || '#ffb4a0', 0.17, { flip: !!o.flip });
      sfx(w, o.sfx || 'slash', en.x, { vol: o.vol || 0.35, pitch: o.pitch || 0.85 });
      if (o.onHit) o.onHit(w, en, hit);
    },
    end: o.end || null,
  });
}
/** Ground slam around the enemy (circle telegraph). o {r, time, dmg, kb, color, recover, after(w,e)} */
export function slam(world, e, o) {
  const r = o.r * scaleOf(e);
  const tel = world.fx.telegraphCircle(e.x, e.y, r, o.time, { follow: e });
  sfx(world, 'boss_roar', e.x, { vol: 0.35, pitch: 1.5 });
  return e.startAction({ windup: o.time, tel, pose: 2, active: 0.25, recover: o.recover != null ? o.recover : 0.7,
    strike(w, en) {
      hitCircle(w, en, en.x, en.y, r, en.dmg(o.dmg), { team: 'enemy', knockback: o.kb || 220, heavy: true });
      impactFx(w, en.x, en.y, r, o.color || '#ffcf8a');
      if (o.after) o.after(w, en);
    } });
}
/** Big ground impact visuals. */
export function impactFx(w, x, y, r, color = '#ffcf8a', shake = 12) {
  w.fx.ring(x, y, 30, r * 1.05, color, 0.35, 12);
  w.fx.decal(x, y, r * 0.7, 'rgba(18,10,8,0.42)', 5);
  w.particles.burst('debris', x, y, Math.round(10 + r / 14), { r: r * 0.45 });
  w.particles.burst('dust', x, y, Math.round(8 + r / 20), { r: r * 0.6 });
  w.fx.light(x, y - 20, r * 1.4, color, 0.3, 0.8);
  w.shake(shake, 0.3);
  sfx(w, 'hit_heavy', x, { vol: 0.8, pitch: 0.75 });
}
/**
 * Line telegraph then a straight dash/charge that hits each hero once.
 * o {dmg, speed, dist, time, width, recover, kb, color, slash, wallStun}
 */
export function charge(world, e, t, o) {
  const a = e.angleTo(t);
  const len = Math.max(60, Math.min(o.dist, rayToBounds(world, e.x, e.y, a, e.r + 8)));
  const width = o.width || e.r * 2 + 24;
  const tel = world.fx.telegraphLine(e.x, e.y, e.x + Math.cos(a) * len, e.y + Math.sin(a) * len, width, o.time);
  e.aimAngle = a; e.faceAngle(a);
  const hitSet = new Set();
  let trav = 0, ghost = 0;
  const hitWall = len < o.dist - 4;
  return e.startAction({ windup: o.time, tel, pose: 2, active: len / o.speed + 0.3, recover: o.recover != null ? o.recover : 0.6,
    windupTick(w, en, dt, k) {
      en.syMul = 1 - 0.08 * k; en.sxMul = 1 + 0.05 * k;
      if (Math.random() < dt * 14) w.particles.emit('dust', en.x - Math.cos(a) * en.r, en.y, { n: 1 });
    },
    strike(w, en) { en.sxMul = en.syMul = 1; sfx(w, 'dash', en.x, { pitch: 0.6, vol: 0.6 }); },
    during(w, en, dt) {
      const step = Math.min(o.speed * dt, len - trav);
      trav += step;
      en.x += Math.cos(a) * step; en.y += Math.sin(a) * step;
      en.moving = true;
      hitCircle(w, en, en.x, en.y, width * 0.5, en.dmg(o.dmg), { team: 'enemy', exclude: hitSet, knockback: o.kb || 220, heavy: true });
      ghost -= dt;
      if (ghost <= 0) {
        ghost = 0.045;
        w.fx.afterimage(en.frames[3], en.x, en.y - (en.flying ? en.hover : 0), { h: en.drawH, flip: en.facing < 0, color: o.color || '#ff6a5a', dur: 0.22, alpha: 0.45 });
        w.particles.emit('dust', en.x, en.y, { n: 1 });
      }
      return trav >= len - 0.5;
    },
    end(w, en) {
      if (o.slash) w.fx.slash(en.x, en.y - en.drawH * 0.35, a, 150, 2.6, o.color || '#e0a0ff', 0.2);
      if (hitWall) impactFx(w, en.x + Math.cos(a) * en.r, en.y + Math.sin(a) * en.r, en.boss ? 150 : 90, '#ffd0a0', en.boss ? 16 : 10);
    },
  });
}
/** Vanish, show the arrival point (portal), reappear next to the hero; `then(w,e,target)` chains an attack. */
export function blink(world, e, t, o) {
  const a = rng.range(0, TAU);
  const p = inBounds(world, t.x + Math.cos(a) * o.dist, t.y + Math.sin(a) * o.dist * 0.75, 50);
  const dx = p.x, dy = p.y;
  world.fx.portal(dx, dy, o.time + 0.35, { size: o.size || 0.75, color: o.color || '#9b6bff' });
  sfx(world, 'portal', e.x, { vol: 0.45, pitch: 1.5 });
  return e.startAction({ windup: o.time, pose: 2, active: 0.05, recover: 0.05,
    windupTick(w, en, dt, k) {
      en.alpha = 1 - 0.92 * k;
      if (k > 0.6) en.untargetable = true;
      if (Math.random() < dt * 24) w.particles.emit('shadow', en.x + rng.range(-16, 16), en.chestY(), { n: 1 });
    },
    strike(w, en) {
      w.particles.burst('shadow', en.x, en.chestY(), 10, { r: 20 });
      en.x = dx; en.y = dy;
      w.clampToArena(en);
      en.alpha = 1; en.untargetable = false;
      w.particles.burst('shadow', en.x, en.chestY(), 12, { r: 24 });
      w.particles.burst('magic', en.x, en.chestY(), 8, { color: o.color || '#9b6bff' });
      if (en.target) en.faceTo(en.target);
    },
    end(w, en) { const tg = en.target; if (o.then && tg && !tg.downed) o.then(w, en, tg); },
    cancel(w, en) { en.alpha = 1; en.untargetable = false; },
  });
}
/** Ranged cast (pose 2 glow at the staff), then a magic orb. o {color, speed, homing, life, kind} */
export function castOrb(world, e, t, o) {
  const def = e.def, wu = Math.max(0.35, def.castTime || 0.55);
  e.cd = (def.cooldown || 2.6) + wu;
  e.faceTo(t);
  return e.startAction({ windup: wu, pose: 2, light: o.color, active: 0.15, recover: 0.4,
    strike(w, en) {
      const tg = en.target || t, a = en.angleTo(tg);
      w.spawnProjectile({ x: en.x + en.facing * 22, y: en.y + 2, angle: a, speed: o.speed, dmg: en.dmg(), team: 'enemy', source: en,
        draw: 'orb', color: o.color, glow: 110, homing: o.homing || 0, homingRange: 900, life: o.life || 3, radius: 14,
        z: en.drawH * 0.55, kind: o.kind || 'dark', size: 1.15 });
      w.particles.burst('magic', en.x + en.facing * 24, en.chestY(), 6, { color: o.color });
      sfx(w, 'portal', en.x, { vol: 0.35, pitch: 1.9 });
    } });
}

// ==================================================================== per-monster attacks
function archerShot(w, e, t) {
  const def = e.def, m = e.mem;
  m.volley = (m.volley || 0) + 1;
  const n = def.volley3Every && m.volley % def.volley3Every === 0 ? 3 : 1;
  const spread = def.spread || 0.2, wu = Math.max(0.35, def.aimTime || 0.6);
  const len = clamp(e.distTo(t) + 160, 440, 800);
  e.aimAngle = e.angleTo(t); e.faceAngle(e.aimAngle);
  const tels = [];
  for (let i = 0; i < n; i++) {
    const tel = w.fx.telegraphLine(e.x, e.y, e.x, e.y, 10, wu, { alpha: 0.9 });
    setLine(tel, e.x, e.y, e.aimAngle + (i - (n - 1) / 2) * spread, len);
    tels.push(tel);
  }
  e.cd = (def.cooldown || 2) + wu;
  sfx(w, 'step', e.x, { vol: 0.3, pitch: 1.6 });
  e.startAction({ windup: wu, tels, pose: 2, active: 0.12, recover: 0.4,
    windupTick(w2, en, dt, k) {
      if (k < 0.55 && en.target) { en.aimAngle = en.angleTo(en.target); en.faceAngle(en.aimAngle); }
      for (let i = 0; i < n; i++) setLine(tels[i], en.x, en.y, en.aimAngle + (i - (n - 1) / 2) * spread, len);
    },
    strike(w2, en) {
      const speed = def.projSpeed || 640;
      for (let i = 0; i < n; i++) {
        const a = en.aimAngle + (i - (n - 1) / 2) * spread;
        w2.spawnProjectile({ x: en.x + Math.cos(a) * 24, y: en.y + Math.sin(a) * 10, angle: a, speed, dmg: en.dmg(), team: 'enemy', source: en,
          draw: 'arrow', color: def.arrowColor || '#f1dfb0', glow: 55, radius: 9, life: len / speed + 0.05, z: en.drawH * 0.42, knockback: 30 });
      }
      sfx(w2, 'arrow', en.x, { vol: 0.45, pitch: 0.85 });
    } });
}
function shamanHeal(w, e) {
  const def = e.def, R = def.healR || 220;
  e.cd2 = def.healEvery || 4;
  e.startAction({ windup: 0.5, pose: 2, light: '#7dff8a', active: 0.2, recover: 0.35,
    windupTick(w2, en, dt) { if (Math.random() < dt * 20) w2.particles.emit('heal', en.x + rng.range(-20, 20), en.chestY() - 20, { n: 1 }); },
    strike(w2, en) {
      for (const a of w2.enemiesInRadius(en.x, en.y, R)) {
        if (a.hp >= a.maxHp || a.boss || a.def.static) continue;
        heal(w2, a, (def.heal || 12) * ENEMY_SCALE, en);   // enemy HP is x ENEMY_SCALE
        w2.particles.emit('heal', a.x, a.chestY(), { n: 7 });
      }
      w2.fx.ring(en.x, en.y, 30, R, '#7dff8a', 0.5, 6);
      w2.fx.light(en.x, en.y - 40, R, '#7dff8a', 0.5, 0.8);
      sfx(w2, 'heal', en.x, { vol: 0.4, pitch: 0.8 });
    } });
}
function hurtAllyNear(w, e, R) {
  for (const a of w.enemiesInRadius(e.x, e.y, R)) if (a.hp < a.maxHp && !a.boss && !a.def.static) return true;
  return false;
}
function bomberSwell(w, e) {
  const def = e.def, R = def.blastR || 110, wu = Math.max(0.35, def.swell || 0.8);
  const tel = w.fx.telegraphCircle(e.x, e.y, R, wu, { follow: e });
  sfx(w, 'fire', e.x, { vol: 0.4, pitch: 0.6 });
  e.startAction({ windup: wu, tel, pose: 2, light: '#ff4020',
    windupTick(w2, en, dt, k) {
      en.sxMul = 1 + 0.3 * k + Math.sin(en.age * 40) * 0.05 * k; en.syMul = 1 + 0.22 * k;
      if (Math.random() < dt * 18) w2.particles.emit('spark', en.x + rng.range(-10, 10), en.y - en.drawH * 1.05, { n: 1 });
    },
    strike(w2, en) {
      hitCircle(w2, en, en.x, en.y, R, en.dmg(def.dmg), { team: 'enemy', knockback: 170, kind: 'fire' });
      w2.fx.burst(en.x, en.y - 30, R, '#ff8a3a');
      w2.particles.burst('smoke', en.x, en.y - 30, 10, { colors: ['#e9d9b0', '#c8b890', '#5a4a3a'], r: R * 0.5 });
      w2.particles.burst('blood_goo', en.x, en.y - 30, 12, { color: def.blood || '#e05a4a' });
      w2.fx.decal(en.x, en.y, R * 0.8, 'rgba(25,12,10,0.42)', 4);
      w2.shake(8, 0.25);
      sfx(w2, 'explosion', en.x, { vol: 0.7 });
      en.exploded = true; en.hp = 0; en._killed = true;
      en.die(w2, null);
    } });
}
function mageSummon(w, e) {
  const def = e.def;
  const sid = def.summonId || 'skeleton_warrior', col = def.orbColor || '#b07aff';   // MARCH sorcerer: calls Yellow Turban spearmen
  const n = Math.min(def.summonCount || 2, (def.summonMax || 6) - countType(w, sid));
  const spots = [];
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, TAU), p = inBounds(w, e.x + Math.cos(a) * rng.range(80, 140), e.y + Math.sin(a) * rng.range(50, 90), 50);
    spots.push({ x: p.x, y: p.y });
    w.spawnEnemy(sid, p.x, p.y, { delay: 0.85 });
  }
  e.startAction({ windup: 0.85, pose: 2, light: col, active: 0.25, recover: 0.4,
    windupTick(w2, en, dt) {
      for (const s of spots) if (Math.random() < dt * 12) w2.particles.emit('magic', s.x + rng.range(-20, 20), s.y - 10, { n: 1, color: col });
    },
    strike(w2, en) {
      for (const s of spots) w2.fx.ring(s.x, s.y, 10, 90, col, 0.4, 6);
      sfx(w2, 'curse', en.x, { vol: 0.35, pitch: 1.4 });
    } });
}
function eyeLaser(w, e, t) {
  const def = e.def, wu = Math.max(0.35, def.aimTime || 1.0);
  const tel = w.fx.telegraphLine(e.x, e.y, e.x, e.y, 16, wu, { alpha: 0.95 });
  e.aimAngle = e.angleTo(t);
  e.cd = (def.cooldown || 3) + wu;
  const L = { len: 0, x2: 0, y2: 0, hit: null };
  const aim = (en) => {
    L.len = Math.min(def.beamLen || 900, rayToBounds(w, en.x, en.y, en.aimAngle, 0));
    setLine(tel, en.x, en.y, en.aimAngle, L.len);
  };
  aim(e);
  sfx(w, 'laser', e.x, { vol: 0.25, pitch: 1.8 });
  e.startAction({ windup: wu, tel, pose: 2, light: '#ff3050', active: def.beamTime || 0.3, recover: 0.5,
    windupTick(w2, en, dt, k) {
      if (k < 0.6 && en.target) en.aimAngle = en.angleTo(en.target);
      en.faceAngle(en.aimAngle);
      aim(en);
    },
    strike(w2, en) {
      aim(en);
      L.x2 = en.x + Math.cos(en.aimAngle) * L.len; L.y2 = en.y + Math.sin(en.aimAngle) * L.len;
      L.hit = new Set();
      const ey = en.y - en.hover - en.drawH * 0.5;
      w2.fx.beam(en.x + en.facing * 6, ey, L.x2, L.y2 - 24, 24, '#ff3050', (def.beamTime || 0.3) + 0.08);
      w2.fx.light((en.x + L.x2) / 2, (en.y + L.y2) / 2, L.len * 0.6, '#ff3050', 0.35, 0.9);
      w2.particles.burst('fire', L.x2, L.y2 - 20, 8, { color: '#ff5070' });
      w2.shake(3, 0.12);
      sfx(w2, 'laser', en.x, { vol: 0.65 });
    },
    during(w2, en) {
      hitLine(w2, en, en.x, en.y, L.x2, L.y2, 34, en.dmg(), { team: 'enemy', exclude: L.hit, kind: 'fire', knockback: 60 });
    } });
}
function pounce(w, e, t) {
  const def = e.def, a = e.angleTo(t);
  const len = Math.max(80, Math.min(e.distTo(t) + 70, (def.pounceDist || 400) + 60, rayToBounds(w, e.x, e.y, a, e.r + 6)));
  const wu = Math.max(0.35, def.pounceTime || 0.5);
  const tel = w.fx.telegraphLine(e.x, e.y, e.x + Math.cos(a) * len, e.y + Math.sin(a) * len, e.r * 2 + 18, wu);
  e.aimAngle = a; e.faceAngle(a);
  sfx(w, 'boss_roar', e.x, { vol: 0.25, pitch: 2.2 });
  const hitSet = new Set(), sp = def.pounceSpeed || 1100;
  let trav = 0;
  e.startAction({ windup: wu, tel, pose: 2, active: len / sp + 0.2, recover: 0.5,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.14 * k; en.sxMul = 1 + 0.08 * k; },
    strike(w2, en) { en.sxMul = en.syMul = 1; sfx(w2, 'dash', en.x, { vol: 0.5, pitch: 1.2 }); },
    during(w2, en, dt) {
      const step = Math.min(sp * dt, len - trav);
      trav += step;
      en.x += Math.cos(a) * step; en.y += Math.sin(a) * step;
      en.z = Math.sin(clamp(trav / len, 0, 1) * Math.PI) * 55;
      hitCircle(w2, en, en.x, en.y, en.r + 16, en.dmg(), { team: 'enemy', exclude: hitSet, knockback: 130, kind: 'dark' });
      return trav >= len - 0.5;
    },
    end(w2, en) { en.z = 0; w2.particles.burst('dust', en.x, en.y, 6, { r: 20 }); },
    cancel(w2, en) { en.z = 0; },
  });
}
function darkPulse(w, e) {
  const def = e.def, shrink = def.pulseShrink || 35;
  sfx(w, 'curse', e.x, { vol: 0.4, pitch: 0.7 });
  w.fx.sticker(e.x, e.y - e.drawH - 50, 'DARK PULSE', '#b07aff');
  e.startAction({ windup: Math.max(0.35, def.pulseTime || 1.0), pose: 2, light: '#8a4dff', active: 0.4, recover: 0.5,
    windupTick(w2, en, dt, k) {
      if (Math.random() < dt * 40) {
        const a = rng.range(0, TAU), r = 190 * (1 - k) + 30;
        w2.particles.emit('shadow', en.x + Math.cos(a) * r, en.chestY() + Math.sin(a) * r * 0.6, { n: 1 });
      }
    },
    strike(w2, en) {
      w2.fx.ring(en.x, en.y, 30, 900, '#6a2aff', 0.7, 16);
      w2.fx.flashScreen('#1a0030', 0.35, 0.35);
      for (const a of w2.altars) {
        if (!a.lit || flagPower(a) <= 0) continue;
        const R = a.radius ? a.radius() : 300;
        a.addLight(-shrink);
        w2.fx.ring(a.x, a.y, R + 60, 40, '#8a4dff', 0.6, 10);
        w2.particles.burst('shadow', a.x, a.y - 120, 14, { r: 40 });
        w2.fx.number(a.x, a.y - 230, 0, { text: '-' + shrink + (a.hold != null ? ' HOLD' : ' LIGHT'), color: '#c49aff' });
      }
      w2.shake(6, 0.3);
      sfx(w2, 'thunder', en.x, { vol: 0.5, pitch: 0.6 });
    } });
}

// ==================================================================== the AI table
const chaserThink = (w, e, dt, t, sm) => {
  const reach = (e.def.range || 70) * scaleOf(e);
  const d = e.distTo(t);
  if (e.cd <= 0 && d < reach + t.r) { meleeSwing(w, e, t); return; }
  approach(w, e, t, dt, sm, reach * 0.75);
};

export const AI = {
  chaser: { think: chaserThink },
  skeleton: { think: chaserThink },

  archer: {
    think(w, e, dt, t, sm) {
      const keep = e.def.keepDist || 380, d = e.distTo(t);
      if (e.cd <= 0 && d < keep + 280 && d > 50) { archerShot(w, e, t); return; }
      kite(w, e, t, dt, sm, keep);
    },
  },

  shaman: {
    think(w, e, dt, t, sm) {
      const def = e.def;
      if (e.cd2 <= 0) {
        if (hurtAllyNear(w, e, def.healR || 220)) { shamanHeal(w, e); return; }
        e.cd2 = 0.6;
      }
      if (e.cd <= 0 && e.distTo(t) < (def.keepDist || 430) + 300) { castOrb(w, e, t, { color: '#7dff8a', speed: def.orbSpeed || 300, life: 3, kind: 'phys' }); return; }
      kite(w, e, t, dt, sm, def.keepDist || 430);
    },
  },

  wisp: {
    think(w, e, dt, t, sm) {
      const def = e.def, m = e.mem;
      if (lightPush(w, e.x, e.y, 10)) {                         // caught in the light: flee outward, sizzling
        e.steerTo(w, TMP.x, TMP.y, e.speed * 1.25 * sm, dt);
        if (Math.random() < dt * 10) w.particles.emit('holy', e.x, e.chestY(), { n: 1, speed: 0.4 });
        return;
      }
      m.jt = (m.jt || 0) - dt;
      if (m.jt <= 0) { m.jt = rng.range(0.25, 0.6); m.ja = rng.range(0, TAU); m.jr = rng.range(30, 150); }
      if (m.flee > 0) m.flee -= dt;
      const d = e.distTo(t);
      if (e.cd <= 0 && !(m.flee > 0) && d < (def.range || 58) + t.r + 10 && !w.isInLight(t.x, t.y)) {
        meleeSwing(w, e, t, { kind: 'dark', sanity: def.sanityDmg || 15, color: '#a070ff', sfx: 'curse', vol: 0.3, pitch: 1.8, step: 16,
          end(w2, en) { en.mem.flee = 0.7; } });
        return;
      }
      let tx, ty;
      if (m.flee > 0) { const a = Math.atan2(e.y - t.y, e.x - t.x); tx = t.x + Math.cos(a) * 260; ty = t.y + Math.sin(a) * 200; }
      else { tx = t.x + Math.cos(m.ja) * m.jr; ty = t.y + Math.sin(m.ja) * m.jr * 0.7; }
      if (lightPush(w, tx, ty, 50)) { tx = TMP.x; ty = TMP.y; }
      e.steerTo(w, tx, ty, e.speed * sm, dt);
    },
  },

  bomber: {
    think(w, e, dt, t, sm) {
      const d = e.distTo(t);
      if (d < (e.def.triggerDist || 80) + t.r) { bomberSwell(w, e); return; }
      e.steerTo(w, t.x, t.y, e.speed * sm, dt, 4);
    },
  },

  brute: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd2 <= 0 && d < def.slamR * 0.8 + t.r) { e.cd2 = def.slamEvery || 5; slam(w, e, { r: def.slamR, time: def.slamTime, dmg: def.dmg }); return; }
      if (e.cd3 <= 0 && d > 240 && d < (def.chargeDist || 620) + 120) {
        e.cd3 = def.chargeEvery || 7;
        charge(w, e, t, { dmg: def.chargeDmg, speed: def.chargeSpeed || 760, dist: def.chargeDist || 620, time: def.chargeTime || 0.7, width: e.r * 2 + 30, recover: 0.8, color: '#ffb070' });
        return;
      }
      if (e.cd <= 0 && d < def.range + t.r) {
        meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 150, step: 18, sfx: 'hit_heavy', vol: 0.4, pitch: 0.7, color: '#ffd0a0', recover: 0.5 });
        return;
      }
      approach(w, e, t, dt, sm, def.range * 0.7);
    },
  },

  mage: {
    think(w, e, dt, t, sm) {
      const def = e.def;
      if (e.cd2 <= 0) {
        e.cd2 = def.summonEvery || 9;
        if (countType(w, def.summonId || 'skeleton_warrior') < (def.summonMax || 6)) { mageSummon(w, e); return; }
      }
      if (e.cd <= 0 && e.distTo(t) < (def.keepDist || 430) + 320) { castOrb(w, e, t, { color: def.orbColor || '#b07aff', speed: def.orbSpeed || 260, homing: def.homing || 1.6, life: 3.6 }); return; }
      kite(w, e, t, dt, sm, def.keepDist || 430);
    },
  },

  bat: {
    think(w, e, dt, t, sm) {
      const def = e.def, m = e.mem;
      if (m.oa == null) { m.oa = rng.range(0, TAU); m.od = e.strafeDir; m.flee = 0; }
      m.oa += dt * (1.6 + Math.sin(e.age * 0.7 + e.wob) * 0.6) * m.od;
      if (m.flee > 0) m.flee -= dt;
      const d = e.distTo(t);
      if (e.cd <= 0 && m.flee <= 0) {
        if (d < (def.range || 56) + t.r + 6) {
          meleeSwing(w, e, t, { color: '#ff6080', sfx: 'hit', pitch: 1.7, vol: 0.3, step: 14,
            onHit(w2, en, hit) {
              if (!hit.length) return;
              heal(w2, en, en.dmg() * (def.lifesteal || 1) * ENEMY_SCALE, en);
              w2.particles.burst('blood_goo', en.x, en.chestY(), 5, { color: '#c02040' });
            },
            end(w2, en) { en.mem.flee = rng.range(0.6, 1.0); } });
          return;
        }
        e.steerTo(w, t.x, t.y, e.speed * sm, dt);                  // dive in
        return;
      }
      const R = (m.flee > 0 ? 230 : 130) + Math.sin(e.age * 2.1 + e.wob) * 40;
      const jx = Math.sin(e.age * 7.3 + e.wob) * 26, jy = Math.cos(e.age * 6.1 + e.wob) * 20;
      e.steerTo(w, t.x + Math.cos(m.oa) * R + jx, t.y + Math.sin(m.oa) * R * 0.7 + jy, e.speed * sm, dt);
    },
  },

  knight: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd3 <= 0 && d > 230 && d < (def.dashDist || 480) + 80) {
        e.cd3 = def.dashEvery || 6;
        charge(w, e, t, { dmg: def.dashDmg, speed: def.dashSpeed || 1150, dist: def.dashDist || 480, time: def.dashTime || 0.7, width: 96, recover: 0.6, slash: true, color: '#d080ff', kb: 160 });
        return;
      }
      if (e.cd <= 0 && d < def.range + t.r) { knightCombo(w, e, t, 0); return; }
      approach(w, e, t, dt, sm, def.range * 0.6);
    },
  },

  imp: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd3 <= 0 && d > 220) {
        e.cd3 = def.blinkEvery || 4;
        blink(w, e, t, { dist: 95, time: def.blinkTime || 0.4, then: (w2, en, tg) => meleeSwing(w2, en, tg, { kind: 'dark', color: '#b07aff' }) });
        return;
      }
      if (e.cd <= 0 && d < (def.range || 70) + t.r + 4) { meleeSwing(w, e, t, { kind: 'dark', color: '#b07aff' }); return; }
      approach(w, e, t, dt, sm, (def.range || 70) * 0.75);
    },
  },

  hound: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd3 <= 0 && d > 150 && d < (def.pounceDist || 400)) { e.cd3 = (def.pounceEvery || 2.6) + rng.range(0, 1); pounce(w, e, t); return; }
      if (e.cd <= 0 && d < (def.range || 64) + t.r) { meleeSwing(w, e, t, { kind: 'dark', color: '#d080ff', step: 16 }); return; }
      if (e.cd3 > 0.6 && d < 430) {                                  // prowl around the prey
        const a = Math.atan2(e.y - t.y, e.x - t.x) + e.strafeDir * 0.5;
        e.steerTo(w, t.x + Math.cos(a) * 270, t.y + Math.sin(a) * 220, e.speed * 0.7 * sm, dt);
        e.faceTo(t);
      } else approach(w, e, t, dt, sm, (def.range || 64) * 0.7);
    },
  },

  eye: {
    think(w, e, dt, t, sm) {
      const def = e.def;
      if (e.cd <= 0 && e.distTo(t) < (def.beamLen || 900) * 0.85) { eyeLaser(w, e, t); return; }
      kite(w, e, t, dt, sm, def.keepDist || 470);
    },
  },

  reaper: {
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd2 <= 0) {
        e.cd2 = def.pulseEvery || 12;
        if (w.altars.some((a) => a.lit && flagPower(a) > 5)) { darkPulse(w, e); return; }
      }
      if (e.cd3 <= 0 && d > 240) {
        e.cd3 = def.teleportEvery || 6;
        blink(w, e, t, { dist: 150, time: 0.5, size: 1.3, color: '#8a4dff', then: (w2, en, tg) => reaperSweep(w2, en, tg, 0.6) });
        return;
      }
      if (e.cd <= 0 && d < def.sweepR * 0.85 + t.r) { reaperSweep(w, e, t, def.sweepTime || 0.7); return; }
      approach(w, e, t, dt, sm, def.sweepR * 0.55);
    },
  },

  crystal: {
    think(w, e, dt) { crystalDrain(w, e, dt); },
    idle(w, e, dt) { crystalDrain(w, e, dt); },
    ground(ctx, w, e) {
      const R = e.def.drainR || 330, p = 0.5 + 0.5 * Math.sin(e.age * 3);
      ctx.save();
      ctx.fillStyle = rgba('#7a3aff', 0.07 + 0.04 * p);
      ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU); ctx.fill();
      ctx.setLineDash([18, 14]); ctx.lineDashOffset = -e.age * 30;
      ctx.lineWidth = 3; ctx.strokeStyle = rgba('#b08aff', 0.35 + 0.2 * p);
      ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU); ctx.stroke();
      ctx.restore();
    },
    top(ctx, w, e) {
      const list = e.mem.drain;
      if (!list || !list.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const x1 = e.x, y1 = e.y - e.drawH * 0.6;
      for (const p of list) {
        const x2 = p.x, y2 = p.y - 50, mx = (x1 + x2) / 2 + Math.sin(w.time * 7 + p.x * 0.01) * 26, my = (y1 + y2) / 2 - 40;
        ctx.strokeStyle = rgba('#9a60ff', 0.35); ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
        ctx.strokeStyle = rgba('#efe0ff', 0.7); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
      }
      ctx.restore();
    },
  },
};

function knightCombo(w, e, t, i) {
  const def = e.def, n = def.comboHits || 3, last = i === n - 1;
  meleeSwing(w, e, t, { reach: def.range, arc: def.arc, windup: i === 0 ? def.windup : def.comboTime, dmg: def.dmg, kb: last ? 170 : 70,
    heavy: last, step: 34, flip: i % 2 === 1, color: '#e0a0ff', sfx: last ? 'hit_heavy' : 'slash', pitch: 0.7 + i * 0.1, vol: 0.5,
    recover: last ? 0.7 : 0.1, cooldown: def.cooldown,
    end: last ? null : (w2, en) => {
      const tg = en.target;
      if (tg && !tg.downed && en.distTo(tg) < def.range * 2) knightCombo(w2, en, tg, i + 1);
    } });
}
function reaperSweep(w, e, t, wu) {
  const def = e.def;
  meleeSwing(w, e, t, { reach: def.sweepR, arc: def.sweepArc, windup: wu, dmg: def.dmg, kb: 170, heavy: true, step: 20,
    color: '#c090ff', sfx: 'slash', pitch: 0.55, vol: 0.6, recover: 0.6, kind: 'dark' });
}
/** Captured-flag strength (V2 flags: Hold 0..100; V1 altars: Light 0..100). */
function flagPower(a) { return a.hold != null ? a.hold : a.light || 0; }
function crystalDrain(w, e, dt) {
  const def = e.def, m = e.mem, list = m.drain || (m.drain = []);
  list.length = 0;
  const R = def.drainR || 330;
  for (const p of w.players) {
    if (p.dead || p.downed) continue;
    if ((p.x - e.x) * (p.x - e.x) + (p.y - e.y) * (p.y - e.y) > R * R) continue;
    if (p.sanity != null) p.sanity = Math.max(0, p.sanity - (def.drainRate || 9) * dt);
    list.push(p);
  }
  if (Math.random() < dt * 6) w.particles.emit('magic', e.x + rng.range(-24, 24), e.y - rng.range(20, 110), { n: 1, color: '#c8a0ff' });
}
