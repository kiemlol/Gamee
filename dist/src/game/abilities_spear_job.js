// MAIN JOB SPEARMAN (class spearman, code SP; MyTeam Warlords 2026-10-23). Art = spear round-1 picks: boy #3 White Horse
// Lancer = base look, girl #1 Plum Blossom Spear = look 'f' (assets/src/spear/install_spear_job.py).
// User kit: skill = charge in with a glowing thrust; ult = an attack all around him with a chance to make foes bleed.
// Trait (designed here): Piercing Thrust - the basic thrust hits EVERY foe on its line, not only the first.
//   spear_basic  Spear Thrust     a straight thrust along the aim: hitLine (range, width), every foe on the line.
//   spear_skill  Comet Lance      dash `dist` px in `dur` s (brief invuln, foes touched take `dmg` once), then a glowing
//                                 thrust ahead (thrustR x thrustW, thrustDmg). Leaves a shining light trail.
//   spear_ult    Blossom Whirl    `spins` sweeps all around him (hitCircle r, dmg each, `gap` s apart); each foe hit rolls
//                                 bleedChance once per sweep -> bleed: bleedDps every 0.5 s for bleedDur s (refreshes, no stack).
import { spawnEffect } from './entity.js';
import { hitCircle, hitLine, dealDamage } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel } from './abilities_fx.js';
import { addEffect } from './effects.js';

const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const TAU = Math.PI * 2;
const chestY = (p) => p.y - p.height * (p.scaleK || 1) * 0.42;
const hy = (t) => t.y - (t.height || 60) * 0.5;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}

/** Glowing spear beam from (x, y) along angle a, `len` long: white core + coloured glow, fades over `life` s. */
function thrustFx(world, x, y, a, len, F, o = {}) {
  const life = o.life || 0.18, w0 = o.w || 1;
  spawnEffect(world, { x, y, life, topLayer: true, top(e, ctx) {
    const k = 1 - e.t / life, ca = Math.cos(a), sa = Math.sin(a), ex = x + ca * len * (0.6 + 0.4 * Math.min(1, e.t * 12)), ey = y + sa * len * 0.8;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(F.main, 0.35 * k); ctx.lineWidth = 22 * w0; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = rgba(F.alt, 0.6 * k); ctx.lineWidth = 9 * w0; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = rgba(F.core, 0.95 * k); ctx.lineWidth = 3 * w0; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
    glow(ctx, ex, ey, 26 * w0, F.core, 0.9 * k);   // the shining spear point
    ctx.restore();
  }, lights(e, L) { L.add(x + Math.cos(a) * len * 0.6, y, len, { color: F.main, intensity: 0.4 * (1 - e.t / life), glow: 0.3 }); } });
}

/** Bleed on a foe: bleedDps every tick for dur s (a new bleed refreshes the timer, the strongest dps stays). */
function applyBleed(world, p, t, dps, dur, tick = 0.5) {
  addEffect(t, 'bleed', p);   // ONE status system: BLEEDING levels (game/effects.js) do the damage
  if (t._spBleed && !t._spBleed.dead) { const d = t._spBleed.data; d.dps = Math.max(d.dps, dps); t._spBleed.t = 0; t._spBleed.life = Math.max(t._spBleed.life, dur); return t._spBleed; }
  floatLabel(world, t, 'BLEED', '#ff4a5a');
  t._spBleed = spawnEffect(world, { x: t.x, y: t.y, life: dur, data: { dps, acc: 0 }, update(e, w, dt) {
    if (t.dead || t._killed) { e.t = e.life; return; }
    e.x = t.x; e.y = t.y; e.data.acc += dt || 1 / 60;
    if (e.data.acc >= tick) e.data.acc -= tick;
    if (Math.random() < 0.3) w.particles.burst('spark', t.x + (Math.random() - 0.5) * (t.r || 20), hy(t), 1, { colors: ['#c81e2e', '#ff4a5a'], speed: 0.4 });
  } });
  return t._spBleed;
}

export const ABILITIES_SPEAR_JOB = {
  spear_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, a = aim.angle || 0, ca = Math.cos(a), sa = Math.sin(a);
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    const x2 = p.x + ca * b.range, y2 = p.y + sa * b.range * 0.8;
    // Piercing Thrust (trait): every foe on the line is hit
    const hs = hitLine(world, p, p.x, p.y, x2, y2, b.width, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    thrustFx(world, p.x + ca * 16, chestY(p) + sa * 8, a, b.range, F, { life: 0.14, w: 0.7 });
    for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.7);
    sfx(world, 'slash', p.x, { pitch: 1.3 + Math.random() * 0.2, vol: hs.length ? 0.34 : 0.2 });
    return hs;
  } },

  spear_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle || 0, ca = Math.cos(a), sa = Math.sin(a), sp = b.dist / b.dur;
    const hit = new Set(), run = { touched: 0, thrust: 0 };
    p.casting = b.dur + 0.15; p.invuln = Math.max(p.invuln, b.dur + 0.05); p.bashing = b.dur;
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    p.aimAngle = a; p.poseF = 3; p.poseT = b.dur + 0.3;
    floatLabel(world, p, 'COMET LANCE', F.core); shout(p, 'charge', 0.6);
    world.particles.burst('dust', p.x, p.y, 8, { r: 16 });
    world.fx.ring(p.x, p.y, 8, 90, F.main, 0.25, 6);
    sfx(world, 'dash', p.x, { pitch: 1.1 }); sfx(world, 'holy', p.x, { pitch: 1.5, vol: 0.4 });
    const x0 = p.x, y0 = p.y;
    // the light trail left behind the charge
    spawnEffect(world, { x: x0, y: y0, life: b.dur + 0.45, topLayer: true, data: { ex: x0, ey: y0 }, update(e) { if (e.t <= b.dur && !gone(p)) { e.data.ex = p.x; e.data.ey = p.y; } },
      top(e, ctx) {
        const k = Math.min(1, (e.life - e.t) * 2.5), cy = -p.height * 0.42;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (const [c, wd, al] of [[F.main, 30, 0.25], [F.alt, 12, 0.5], [F.core, 4, 0.9]]) {
          ctx.strokeStyle = rgba(c, al * k); ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(x0, y0 + cy); ctx.lineTo(e.data.ex, e.data.ey + cy); ctx.stroke();
        }
        ctx.restore();
      } });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { after: 0 }, update(e, w, dt) {
      if (gone(p)) { e.t = e.life; return; }
      p.x += ca * sp * dt; p.y += sa * sp * dt; if (w.clampToArena) w.clampToArena(p);
      const hs = hitCircle(w, p, p.x + ca * 30, p.y + sa * 20, b.hitR, b.dmg, { exclude: hit, kx: ca, ky: sa, knockback: b.knockback, isSkill: true, kind: 'phys', color: F.main, flash: 0.06 });
      for (const t of hs) { run.touched++; impactFx(w, t.x, hy(t), F.core, 1.1); w.particles.burst('spark', t.x, hy(t), 6, { colors: ['#ffffff', F.main, F.alt] }); }
      e.data.after -= dt;
      if (e.data.after <= 0 && w.fx.afterimage) { e.data.after = 0.06; w.fx.afterimage(`${p.hero.sprite}_3`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: F.main, dur: 0.22, alpha: 0.3 }); }
      if (Math.random() < 0.8) w.particles.emit('holy', p.x - ca * 20, chestY(p) + (Math.random() - 0.5) * 40, { n: 1 });
    }, end(e, w) {
      p.bashing = 0;
      if (gone(p)) return;
      // the finishing glowing thrust straight ahead
      const ex = new Set();
      const hs = hitLine(w, p, p.x, p.y, p.x + ca * b.thrustR, p.y + sa * b.thrustR * 0.8, b.thrustW, b.thrustDmg, { exclude: ex, knockback: b.knockback * 1.6, kind: 'phys', isSkill: true, heavy: true, color: F.core });
      run.thrust = hs.length;
      thrustFx(w, p.x + ca * 16, chestY(p) + sa * 8, a, b.thrustR + 30, F, { life: 0.3, w: 1.6 });
      w.fx.flashScreen && w.fx.flashScreen('#ffffff', 0.1, 0.16);
      for (const t of hs) { impactFx(w, t.x, hy(t), F.core, 1.4); w.particles.burst('spark', t.x, hy(t), 8, { colors: ['#ffffff', F.main, F.alt], speed: 1.3 }); }
      w.shake(4 + Math.min(4, hs.length), 0.14);
      sfx(w, 'slash', p.x, { pitch: 0.9, vol: 0.6 });
    } });
    return run;
  } },

  spear_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx, run = { sweeps: 0, hits: 0, bleeds: 0 };
    const total = b.spins * b.gap;
    p.casting = Math.max(p.casting || 0, total + 0.15); p.poseF = 3; p.poseT = total + 0.2; p.whirl = total;
    floatLabel(world, p, 'BLOSSOM WHIRL', F.alt); shout(p, 'whirl', 0.9, 1.5, true);
    world.fx.flashScreen && world.fx.flashScreen(F.main, 0.1, 0.2);
    p._spUlt = run;
    for (let i = 0; i < b.spins; i++) {
      spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
        if (gone(p)) return;
        run.sweeps++;
        const hs = hitCircle(w, p, p.x, p.y, b.r, b.dmg, { knockback: i === b.spins - 1 ? b.knockback : 8, kind: 'phys', isUlt: true, color: F.main });
        for (const t of hs) {
          run.hits++; impactFx(w, t.x, hy(t), F.main, 0.9);
          if (Math.random() < b.bleedChance) { run.bleeds++; applyBleed(w, p, t, b.bleedDps, b.bleedDur); }
        }
        w.fx.ring(p.x, p.y, b.r * 0.4, b.r, F.alt, 0.22, 5);
        sfx(w, 'slash', p.x, { pitch: 1 + i * 0.08, vol: 0.4 });
        if (i === b.spins - 1) w.shake(4, 0.16);
      } });
    }
    // the glowing spinning blade ring around him
    spawnEffect(world, { x: p.x, y: p.y, life: total + 0.25, topLayer: true, update(e) { if (gone(p)) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      top(e, ctx) {
        const k = Math.min(1, e.t * 6) * Math.min(1, (e.life - e.t) * 4), cy = p.y - p.height * 0.35, rr = b.r * 0.85, a0 = e.t * 16;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (const [c, wd, al, len] of [[F.main, 26, 0.3, 2.4], [F.alt, 10, 0.55, 2.0], [F.core, 3, 0.95, 1.6]]) {
          ctx.strokeStyle = rgba(c, al * k); ctx.lineWidth = wd;
          ctx.beginPath(); ctx.ellipse(p.x, cy, rr, rr * 0.45, 0, a0, a0 + len); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(p.x, cy, rr, rr * 0.45, 0, a0 + Math.PI, a0 + Math.PI + len); ctx.stroke();
        }
        // petals flying out (plum blossom)
        for (let j = 0; j < 8; j++) {
          const q = (e.t * 1.8 + j / 8) % 1, aa = j * 0.8 + e.t * 3;
          ctx.fillStyle = rgba(j % 2 ? F.alt : F.core, 0.7 * k * (1 - q));
          ctx.beginPath(); ctx.ellipse(p.x + Math.cos(aa) * rr * (0.4 + q), cy + Math.sin(aa) * rr * 0.45 * (0.4 + q), 5, 3, aa, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }, ground(e, ctx) {
        const k = Math.min(1, e.t * 6) * Math.min(1, (e.life - e.t) * 4);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, b.r);
        g.addColorStop(0, rgba(F.main, 0.3 * k)); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, b.r, b.r * 0.55, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }, lights(e, L) { L.add(p.x, p.y - 30, b.r * 2, { color: F.main, intensity: 0.5, glow: 0.35 }); } });
    return run;
  } },
};
