// RIFLEMAN job kit for the AK-47 TEST heroes ak1..ak6 (data/heroes_ak.js, kitId 'akrifle'; user 2026-10-29: "ลองออกแบบ อาชีพและการยิง
// แล้วลองใส่ในเกมให้เทส"). A Gunner with a long gun: trait +10% crit (heroes_ak.js), buff skill + AoE ult (memory feedback-gunner-kit-rule).
//   akrifle_basic  Burst Fire    `burst` fast tracer rounds `gap` s apart, each turned up to +-`spread` deg (5 rounds under Full Auto)
//   akrifle_skill  Full Auto     buff for `dur` s: +`aspd` attack speed (buffs.aspd), bursts of `burstUp`, +`crit` crit (combat.js _akCrit)
//   akrifle_ult    Bullet Storm  holds the trigger `dur` s: `shots` piercing rounds sweeping a `sweep` deg arc back and forth around the aim
// Each hero's tracer colours = hero.fx (main / core / alt).
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';

const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const autoOn = (p, w) => p._akUntil > w.time;
function shout(p, key, chance, dur = 1.4, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** One rifle round (a thin bright tracer). */
function round(world, p, angle, o = {}) {
  const b = S(p).basic, F = p.hero.fx, m = handPos(p, angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle, team: p.team || 'player', source: p, style: 'bullet',
    speed: o.speed || b.speed, dmg: o.dmg || b.dmg, color: F.main, core: F.core, glow: o.glow || 70, life: (o.range || b.range) / (o.speed || b.speed),
    radius: o.radius || 7, kind: 'phys', knockback: o.knockback || 4, size: o.size || 1, pierce: o.pierce || 0, delay: o.delay || 0, hitOpts: o.hitOpts,
    onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, F.alt, o.big ? 0.7 : 0.4); } }));
  return m;
}

export const ABILITIES_AKRIFLE = {
  akrifle_basic: { cast(world, p, aim) {
    const b = S(p).basic, k = S(p).skill, F = p.hero.fx, n = autoOn(p, world) ? k.burstUp : b.burst, sp = b.spread * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (Math.random() * 2 - 1) * sp * (i ? 1 : 0.3);
      const m = round(world, p, a, { delay: i * b.gap });
      if (i === 0) muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.6);
    }
    for (let i = 0; i < n; i++) spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, update(e) { if (e.t >= e.life - 0.02 && !e.done) { e.done = true; sfx(world, 'thunder', p.x, { pitch: 3 + Math.random() * 0.3, vol: 0.12, duck: false }); } } });
  } },

  akrifle_skill: { cast(world, p) {
    const b = S(p).skill, F = p.hero.fx;
    p._akUntil = world.time + b.dur; p._akCrit = b.crit;
    const A = p.buffs && p.buffs.aspd; if (A) { A.v = Math.max(A.t > 0 ? A.v : 0, b.aspd); A.t = Math.max(A.t, b.dur); }
    floatLabel(world, p, `FULL AUTO  ASPD +${Math.round(b.aspd * 100)}%  CRIT +${Math.round(b.crit * 100)}%`, F.core); shout(p, 'auto', 0.8);
    world.fx.ring(p.x, p.y, 10, 120, F.main, 0.4, 8); world.particles.burst('spark', p.x, p.y - 50, 18, { colors: ['#ffffff', F.core, F.main], speed: 2 });
    sfx(world, 'buff', p.x, { pitch: 1.4, vol: 0.5 });
    const until = p._akUntil;   // a glowing ammo-belt ring turning at the feet while Full Auto lasts
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e) { if (gone(p) || !(p._akUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; }, ground(e, ctx, w) {
      if (p.vanishT > 0) return; const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5, (until - w.time) * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) { const a = T * 2.4 + i * Math.PI / 5; glow(ctx, e.x + Math.cos(a) * 46, e.y + Math.sin(a) * 14, 7, F.main, 0.55 * k); }
      ctx.strokeStyle = rgba(F.alt, 0.5 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(e.x, e.y, 46, 14, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } });
    return { until };
  } },

  akrifle_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
    p.facing = Math.cos(ang) >= 0 ? 1 : -1; p.casting = Math.max(p.casting || 0, b.dur * 0.9);
    floatLabel(world, p, 'BULLET STORM', F.core); shout(p, 'storm', 1, 1.6, true);
    const run = { hits: 0, fired: 0 }, sw = b.sweep * Math.PI / 180, step = b.dur / b.shots;
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.05, update(e) {
      if (gone(p)) { e.t = e.life; return; }
      p.poseF = 3; p.poseT = 0.15; p.facing = Math.cos(ang) >= 0 ? 1 : -1;
      while (run.fired < b.shots && e.t >= run.fired * step) {
        const u = run.fired / Math.max(1, b.shots - 1), a = ang + Math.sin(u * Math.PI * 3) * sw / 2;   // sweep left-right-left
        const m = round(world, p, a, { speed: b.speed, dmg: b.dmg, range: b.range, pierce: b.pierce, radius: 9, size: 1.3, glow: 110, knockback: 6, big: true, hitOpts: { isUlt: true } });
        if (run.fired % 3 === 0) { muzzleFx(world, m.x, m.y - m.z, a, F.main, 1.1); sfx(world, 'thunder', p.x, { pitch: 2.6 + Math.random() * 0.3, vol: 0.2, duck: false }); }
        run.fired++;
      }
      if (world.shake && Math.random() < 0.3) world.shake(1.5, 0.05);
    }, top(e, ctx) {   // muzzle glow while the trigger is held
      if (gone(p)) return; const m = handPos(p, ang), k = 0.6 + 0.4 * Math.sin(e.t * 40);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, m.x + Math.cos(ang) * 30, m.y - m.z, 46, F.main, 0.5 * k); ctx.restore();
    } });
    sfx(world, 'whoosh', p.x, { pitch: 1.4, vol: 0.4 });
    return run;
  } },
};
