// MAIN JOB #3 MAGE (class mage, magic damage): two heroes with different kits, both shown as "MAGE"
// (art = assets/JOB/mage, installed by assets/src/mages_v1/install_mage_job.py):
//   magefire  (1C, Flame)  magefire_basic  Fire Bolt        a small fire bolt from the staff orb (+ trait burn).
//                          magefire_skill  Fireball Rain    Raija's Lightning Strike pattern: locks the foe nearest the
//                                                           aim point (<= reach, search px), `balls` glowing fireballs
//                                                           fall on it `gap` s apart (each lands after `fall` s): dmg to
//                                                           every foe within hitR; ONE ORANGE "MAGIC!" badge per cast
//                                                           (fx.critBadge style 'magic_fire') = the running sum.
//                          magefire_ult    Meteor Fall      `meteors` meteors crash into the aimed area (<= reach) after
//                                                           a `tel` s telegraph: each explosion hits every foe within r
//                                                           for dmg + BURN (burnDps for burnDur s) and the ground keeps
//                                                           a FIRE PATCH (patchR) for patchDur s: foes inside take
//                                                           patchDmg every patchTick s.
//   mageice   (15A, Frost) mageice_basic   Ice Shard        a small ice shard (+ trait chill).
//                          mageice_skill   Icicle Rain      the same 5-strike pattern with thin sharp icicles; ONE BLUE
//                                                           "MAGIC!" badge per cast (style 'magic_ice').
//                          mageice_ult     Frost Prison     a small icy circle (r, smaller than a group AoE) lands on
//                                                           the aimed spot after `tel` s: every foe inside is FROZEN for
//                                                           `freeze` s (applyStatus freeze: cannot move or act; ccResist
//                                                           shortens it, so bosses / elites get less and bosses are
//                                                           never interrupted) and takes tickDmg every `tick` s while
//                                                           frozen; twinkling ice crystals on the ground.
// Written from the party's point of view (targetsFor), so Bot Battle's runAs and the PvP v2 arena work; random parts
// use rng / Math.random (seeded in the PvP arena).
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba, starPath } from '../core/render.js';
import { impactFx, sfx, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const foes = (w, p) => targetsFor(w, p.team || 'player').filter(live);

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Damage every foe within r of (x, y) (ellipse on the ground); returns [total dealt, hit list]. */
function blast(w, p, x, y, r, dmg, o) {
  let sum = 0; const hit = [];
  for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {   // AREA (stealth rule)
    const rr = r + (t.r || 0), ex = (t.x - x) / rr, ey = (t.y - y) / (rr * 0.75);
    if (ex * ex + ey * ey > 1) continue;
    sum += dealDamage(w, t, dmg, Object.assign({ source: p, from: { x, y } }, o, { aoe: true })) || 0;
    hit.push(t);
  }
  return [sum, hit];
}
/** Aim point clamped to reach. */
function aimAt(p, aim, reach, dist) {
  let ax = aim.x != null ? aim.x : p.x + Math.cos(aim.angle) * dist, ay = aim.y != null ? aim.y : p.y + Math.sin(aim.angle) * dist;
  const dx = ax - p.x, dy = ay - p.y, dl = Math.hypot(dx, dy);
  if (dl > reach) { ax = p.x + dx / dl * reach; ay = p.y + dy / dl * reach; }
  return [ax, ay];
}

// ------------------------------------------------------------------ falling missiles (fireball / icicle)
/** Draw one falling missile at screen point (x, y) moving down-left at angle `a` (fire: glowing ball + trail; ice: thin icicle). */
function drawMissile(ctx, x, y, kind, s, a, t) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (kind === 'fire') {
    for (let i = 1; i <= 6; i++) glow(ctx, x - Math.cos(a) * i * 9 * s, y - Math.sin(a) * i * 9 * s, (16 - i * 2) * s, i < 3 ? '#ffd27a' : '#ff6a1a', 0.55 - i * 0.07);
    glow(ctx, x, y, 34 * s, '#ff7a1a', 0.75);
    glow(ctx, x, y, 14 * s, '#fff2c0', 0.95);
  } else {
    glow(ctx, x, y, 26 * s, '#7fd0ff', 0.5);
    ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = rgba('#e8f8ff', 0.95);
    ctx.beginPath(); ctx.moveTo(14 * s, 0); ctx.lineTo(-30 * s, -4 * s); ctx.lineTo(-34 * s, 0); ctx.lineTo(-30 * s, 4 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba('#8fd8ff', 0.9); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.7); ctx.fillRect(-26 * s, -1, 30 * s, 1.5);
    void t;
  }
  ctx.restore();
}
/** Missile from the sky onto (x, y): lands after `fall` s, then onLand(world). */
function dropMissile(w, x, y, kind, fall, s, onLand) {
  const h = 460, dx = 140;
  return spawnEffect(w, { x, y, life: fall, topLayer: true, end(e, w2) { onLand(w2); }, top(e, ctx) {
    const u = Math.min(1, e.t / fall), mx = x + dx * (1 - u), my = y - 10 - h * (1 - u);
    drawMissile(ctx, mx, my, kind, s, Math.atan2(h, -dx), e.t);
  } });
}

/** Raija-pattern strike (shared by both mages): returns the run record {n, sum, badge}. */
function strikeRain(world, p, aim, kind) {
  const b = S(p).skill, F = p.hero.fx, fire = kind === 'fire';
  const [ax, ay] = aimAt(p, aim, b.reach, fire ? TN('magefire', 'skill', 'aimDist') : TN('mageice', 'skill', 'aimDist'));
  let tgt = null, bd = b.search * b.search;
  const reachPad = fire ? TN('magefire', 'skill', 'reachPad') : TN('mageice', 'skill', 'reachPad');
  for (const o of foes(world, p)) {
    if (Math.hypot(o.x - p.x, o.y - p.y) > b.reach + reachPad) continue;
    const dd = (o.x - ax) ** 2 + (o.y - ay) ** 2; if (dd < bd) { bd = dd; tgt = o; }
  }
  p.casting = Math.max(p.casting || 0, fire ? TN('magefire', 'skill', 'castLock') : TN('mageice', 'skill', 'castLock'));
  p.poseF = 3; p.poseT = 0.4;
  shout(p, 'rain', 0.5, 1.4);
  world.fx.light(p.x, p.y - (p.height || 108) * 0.7, 220, F.main, 0.35, 0.8);
  const run = { n: 0, landed: 0, sum: 0, badge: null, target: tgt };
  const style = kind === 'fire' ? 'magic_fire' : 'magic_ice';
  spawnEffect(world, { x: ax, y: ay, life: b.count * b.gap + b.fall + 0.1, data: { tick: 0, x: tgt ? tgt.x : ax, y: tgt ? tgt.y : ay }, update(e, w, dt) {
    const d = e.data;
    if (tgt && live(tgt)) { d.x = tgt.x; d.y = tgt.y; }
    d.tick -= dt;
    while (d.tick <= 0 && run.n < b.count) {
      d.tick += b.gap;
      const i = run.n++, last = run.n === b.count;
      const jx = fire ? TN('magefire', 'skill', 'jitterX') : TN('mageice', 'skill', 'jitterX'), jy = fire ? TN('magefire', 'skill', 'jitterY') : TN('mageice', 'skill', 'jitterY');
      const lx = d.x + rng.range(-jx, jx), ly = d.y + rng.range(-jy, jy);
      dropMissile(w, lx, ly, kind, b.fall, last ? 1.25 : 1, (w2) => {
        const x = tgt && live(tgt) ? tgt.x : lx, y = tgt && live(tgt) ? tgt.y : ly;
        const [dealt] = blast(w2, p, x, y, b.hitR, b.dmg, { kind: kind === 'fire' ? 'fire' : 'ice', isSkill: true, color: F.main, knockback: last ? (fire ? TN('magefire', 'skill', 'lastKnockback') : TN('mageice', 'skill', 'lastKnockback')) : 0, heavy: last, noNumber: true });
        run.landed++; run.sum += dealt;
        if (dealt > 0) {
          if (!run.badge && w2.fx.critBadge) run.badge = w2.fx.critBadge(x, y - ((tgt && tgt.height) || 80) * 0.95, dealt, { style, target: tgt });
          else if (run.badge) w2.fx.badgeAdd(run.badge, dealt);
        }
        if (kind === 'fire') { w2.particles.burst('fire', x, y - 20, 8, { r: 22 }); w2.particles.burst('ember', x, y - 10, 6, { speed: 1.2 }); }
        else { w2.particles.burst('spark', x, y - 16, 8, { colors: ['#ffffff', '#bfe8ff', '#7fd0ff'], speed: 1 }); }
        w2.fx.ring(x, y, 6, 50 * (last ? 1.3 : 1), F.alt, 0.22, 4);
        w2.fx.light(x, y - 30, 180, F.main, 0.2, 1);
        if (last) w2.shake(4, 0.12);
        sfx(w2, kind === 'fire' ? 'fire' : 'ice', x, { vol: 0.32, pitch: 1.1 + i * 0.06 });
      });
    }
  } });
  return run;
}

function shootBasic(world, p, aim, style, kind, hitOpts) {
  const fire = kind === 'fire';
  const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1, fan = (n - 1) * (fire ? TN('magefire', 'basic', 'fanDeg') : TN('mageice', 'basic', 'fanDeg')) * Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
    world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, style, speed: b.speed, dmg: b.dmg,
      color: F.main, core: F.core, streak: F.dark, glow: 100, kind, life: b.range * (p._zjRangeUntil > world.time ? p._zjRange || 1 : 1) / b.speed, radius: fire ? TN('magefire', 'basic', 'boltRadius') : TN('mageice', 'basic', 'boltRadius'), size: 0.8, hitOpts,
      onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, F.main, 0.6); } }));
  }
  const m = handPos(p, aim.angle);
  muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.5);
  sfx(world, kind === 'fire' ? 'fire' : 'ice', p.x, { vol: 0.25, pitch: 1.6 + Math.random() * 0.2 });
}

export const ABILITIES_MAGE = {
  // ================================================================== Flame mage (magefire, JOB 1C)
  magefire_basic: { cast(world, p, aim) {
    const T = p.hero.trait || {};
    shootBasic(world, p, aim, 'firebolt', 'fire', T.burnDps ? { burn: { dps: T.burnDps, dur: T.burnDur } } : null);
  } },
  magefire_skill: { cast(world, p, aim) { return strikeRain(world, p, aim, 'fire'); } },
  magefire_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    let [cx, cy] = aimAt(p, aim, b.reach, TN('magefire', 'ult', 'aimDist'));
    if (world.clampPoint) { const c = world.clampPoint(cx, cy); if (c) { cx = c.x; cy = c.y; } }
    p.casting = Math.max(p.casting || 0, TN('magefire', 'ult', 'castLock')); p.poseF = 3; p.poseT = 0.5;
    shout(p, 'meteor', 1, 1.8, true);
    world.fx.telegraphCircle(cx, cy, b.r, b.tel, { color: F.main, team: 'player', alpha: 0.7 });
    const run = { booms: 0, hit: 0, patchTicks: 0, patchDealt: 0, x: cx, y: cy };
    p._mfMeteor = run;
    for (let i = 0; i < b.meteors; i++) {
      const q = (i / b.meteors) * TAU + 0.6, rr = i === 0 ? 0 : b.scatter;
      const mx = cx + Math.cos(q) * rr, my = cy + Math.sin(q) * rr * SQ;
      spawnEffect(world, { x: mx, y: my, life: b.tel + i * b.stagger, end(e, w) {
        dropMissile(w, mx, my, 'fire', TN('magefire', 'ult', 'fallTime'), 2.2, (w2) => {
          const [, hit] = blast(w2, p, mx, my, b.r, b.dmg, { kind: 'fire', isUlt: true, color: F.main, knockback: TN('magefire', 'ult', 'knockback'), heavy: true, burn: { dps: b.burnDps, dur: b.burnDur } });
          run.booms++; run.hit += hit.length;
          w2.fx.ring(mx, my, 20, b.r, '#ff9a3a', 0.45, 10);
          w2.fx.ring(mx, my, 10, b.r * 0.6, '#fff2c0', 0.35, 6);
          w2.fx.light(mx, my - 40, b.r * 2.4, '#ff8a2a', 0.6, 0.7);
          w2.fx.decal(mx, my, b.r * 0.5, 'rgba(40,20,10,0.4)', 4);
          w2.particles.burst('fire', mx, my - 20, 22, { r: b.r * 0.45 });
          w2.particles.burst('ember', mx, my - 10, 16, { speed: 1.6 });
          w2.particles.burst('smoke', mx, my - 30, 8, { r: 40 });
          w2.shake(7, 0.2);
          sfx(w2, 'explosion', mx, { vol: 0.55, pitch: 0.9 + i * 0.08 });
        });
      } });
    }
    // the fire patch: from the first impact for patchDur s
    const t0 = b.tel + TN('magefire', 'ult', 'fallTime');
    spawnEffect(world, { x: cx, y: cy, life: t0 + b.patchDur, data: { next: t0 + b.patchTick }, update(e, w) {
      if (e.t < t0) return;
      while (e.t >= e.data.next && e.data.next <= t0 + b.patchDur + 1e-6) {
        e.data.next += b.patchTick; run.patchTicks++;
        const [d] = blast(w, p, cx, cy, b.patchR, b.patchDmg, { kind: 'fire', isUlt: true, isDot: true, proc: true, crit: false, color: '#ff9a3a', noFx: true });
        run.patchDealt += d;
      }
      if (Math.random() < 0.5) w.particles.emit('ember', cx + rng.range(-b.patchR, b.patchR) * 0.8, cy + rng.range(-b.patchR, b.patchR) * 0.35, { n: 1, speed: 0.6 });
    }, ground(e, ctx) {
      if (e.t < t0) return;
      const left = t0 + b.patchDur - e.t, k = Math.min(1, (e.t - t0) * 4) * Math.min(1, left * 1.5), fl = 0.85 + 0.15 * Math.sin(e.t * 13);
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, b.patchR * 0.1, 0, 0, b.patchR);
      g.addColorStop(0, rgba('#ffcf6a', 0.5 * k * fl)); g.addColorStop(0.55, rgba('#ff6a1a', 0.32 * k * fl)); g.addColorStop(1, rgba('#ff3a0a', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.patchR, 0, TAU); ctx.fill();
      for (let i = 0; i < 7; i++) {   // little flame tongues
        const q = i * 0.9 + e.t * 0.3, rr = b.patchR * (0.25 + (i % 3) * 0.22);
        glow(ctx, Math.cos(q) * rr, Math.sin(q) * rr, 26 + 8 * Math.sin(e.t * 9 + i), '#ff8a2a', 0.35 * k);
      }
      ctx.restore();
    }, lights(e, L) { if (e.t >= t0) L.add(cx, cy - 20, b.patchR * 1.8, { color: '#ff7a2a', intensity: 0.45, glow: 0.3, flicker: 0.3 }); } });
    return run;
  } },

  // ================================================================== Frost mage (mageice, JOB 15A)
  mageice_basic: { cast(world, p, aim) {
    const T = p.hero.trait || {};
    shootBasic(world, p, aim, 'shard', 'ice', T.chill ? { chill: T.chill } : null);
  } },
  mageice_skill: { cast(world, p, aim) { return strikeRain(world, p, aim, 'ice'); } },
  mageice_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    let [cx, cy] = aimAt(p, aim, b.reach, TN('mageice', 'ult', 'aimDist'));
    if (world.clampPoint) { const c = world.clampPoint(cx, cy); if (c) { cx = c.x; cy = c.y; } }
    p.casting = Math.max(p.casting || 0, TN('mageice', 'ult', 'castLock')); p.poseF = 3; p.poseT = 0.5;
    shout(p, 'prison', 1, 1.8, true);
    world.fx.telegraphCircle(cx, cy, b.r, b.tel, { color: F.main, team: 'player', alpha: 0.7 });
    const run = { frozen: [], ticks: 0, dealt: 0, x: cx, y: cy };
    p._miPrison = run;
    // twinkling crystal layout (fixed per cast)
    const crystals = [];
    for (let i = 0; i < 12; i++) { const q = rng.next() * TAU, rr = Math.sqrt(rng.next()) * b.r * 0.9; crystals.push([Math.cos(q) * rr, Math.sin(q) * rr * SQ, 0.6 + rng.next() * 0.6, rng.next() * 6]); }
    const life = b.tel + b.freeze + 0.6;
    spawnEffect(world, { x: cx, y: cy, life, data: { landed: false, next: 0 }, update(e, w) {
      const d = e.data;
      if (!d.landed && e.t >= b.tel) {
        d.landed = true; d.next = e.t + b.tick * TN('mageice', 'ult', 'firstTickFrac');   // ticks at 0.5, 1.5 .. 4.5 s: freeze / tick ticks while frozen
        const [, hit] = blast(w, p, cx, cy, b.r, b.dmg, { kind: 'ice', isUlt: true, color: F.main, freeze: b.freeze });
        run.frozen = hit;
        for (const t of hit) w.particles.burst('spark', t.x, hy(t), 10, { colors: ['#ffffff', '#bfe8ff', '#7fd0ff'], speed: 1.2 });
        w.fx.ring(cx, cy, 10, b.r, '#bfe8ff', 0.4, 8);
        w.fx.light(cx, cy - 30, b.r * 2.4, '#7fd0ff', 0.55, 0.8);
        w.fx.flashScreen('#e8f8ff', 0.12, 0.2);
        sfx(w, 'ice', cx, { vol: 0.6, pitch: 0.8 });
      }
      // every `tick` s: each foe still frozen loses tickDmg
      if (d.landed) while (e.t >= d.next && run.ticks < Math.round(b.freeze / b.tick)) {
        d.next += b.tick; run.ticks++;
        for (const t of run.frozen) {
          if (!live(t) || !(t.status && t.status.freeze > 0)) continue;
          run.dealt += dealDamage(w, t, b.tickDmg, { source: p, kind: 'ice', isUlt: true, isDot: true, proc: true, crit: false, color: F.main }) || 0;
          w.particles.burst('spark', t.x, hy(t), 3, { colors: ['#ffffff', '#bfe8ff'], speed: 0.6 });
        }
      }
    }, ground(e, ctx) {
      const landed = e.t >= b.tel, k = landed ? Math.min(1, (e.t - b.tel) * 5) * Math.min(1, (life - e.t) * 2) : e.t / b.tel * 0.4;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, b.r * 0.1, 0, 0, b.r);
      g.addColorStop(0, rgba('#e8f8ff', 0.35 * k)); g.addColorStop(0.7, rgba('#7fd0ff', 0.25 * k)); g.addColorStop(1, rgba('#7fd0ff', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#d8f2ff', 0.6 * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      ctx.restore();
    }, top(e, ctx) {
      if (e.t < b.tel) return;
      const k = Math.min(1, (e.t - b.tel) * 5) * Math.min(1, (life - e.t) * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [ox, oy, s, ph] of crystals) {   // little ice crystals standing on the ground, each twinkling
        const x = cx + ox, y = cy + oy, tw = 0.6 + 0.4 * Math.sin(e.t * 4 + ph);
        ctx.fillStyle = rgba('#d8f2ff', 0.75 * k);
        ctx.beginPath(); ctx.moveTo(x, y - 26 * s); ctx.lineTo(x + 6 * s, y - 6 * s); ctx.lineTo(x, y); ctx.lineTo(x - 6 * s, y - 6 * s); ctx.closePath(); ctx.fill();
        glow(ctx, x, y - 14 * s, 18 * s, '#9fdcff', 0.4 * k * tw);
        if (tw > 0.95) { ctx.fillStyle = rgba('#ffffff', k); starPath(ctx, x, y - 24 * s, 5, 0.3, 4, ph); ctx.fill(); }
      }
      ctx.restore();
    }, lights(e, L) { if (e.t >= b.tel) L.add(cx, cy - 20, b.r * 2, { color: '#9fdcff', intensity: 0.4, glow: 0.25 }); } });
    return run;
  } },
};
