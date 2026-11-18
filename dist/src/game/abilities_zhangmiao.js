// ZHANG MIAO (เตียวเมา, C142, class gunner, flintlock long gun; MyTeamWarlords 2026-10-27). Art = gunner3 #5 (assets/src/c142_zhangmiao/install_zm_hero.py).
// User kit: "สกิล บัฟเพิ่มระยะยิง critical+20 / อัลติ ยิงเป้าหมายเดียวแบบล็อคเป้าที่หัว ติด critical 100% ศัตรูติด stun 2 วิ".
// Long gun trait = +10% Crit (memory feedback-gunner-kit-rule).
//   zhangmiao_basic  Musket Shot     gunner_basic; while Eagle Sight is on the bullet flies `rangeMul` x farther and glows
//   zhangmiao_skill  Eagle Sight     buff for `dur` s: basic range x `rangeMul`, +`crit` Critical (_zmCrit, combat.js), a glowing scope ring on him
//   zhangmiao_ult    Headshot        locks a red reticle on the foe nearest the aim (<= range) for `lock` s, then fires one huge glowing bullet at
//                                    its HEAD: a sure CRITICAL (crit: true) for dmg, and the foe is STUNNED `stun` (2) s (bosses `bossStun`)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Silver Moon (silver + cyan)   b Crimson (red + gold)   c Night (violet + white)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { ABILITIES_GUNNER_JOB } from './abilities_gunner_job.js';
import { teamRangeMul } from './abilities_archer_job.js';

const TAU = Math.PI * 2;
const LOOK = {
  a: { c: '#8ad8ff', c2: '#f0faff' },
  b: { c: '#ff4a3a', c2: '#ffe08a' },
  c: { c: '#b07aff', c2: '#f4ecff' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const headY = (t) => t.y - (t.height || 80) * 0.85 - (t.z || 0);
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
/** The basic range right now (x rangeMul under Eagle Sight). */
export const zmRange = (p, world) => S(p).basic.range * (p._zmUntil > world.time ? S(p).skill.rangeMul : 1) * teamRangeMul(p, world);

export const ABILITIES_ZHANGMIAO = {
  zhangmiao_basic: { cast(world, p, aim) {
    if (!(p._zmUntil > world.time)) return ABILITIES_GUNNER_JOB.gunner_basic.cast(world, p, aim);
    const b = S(p).basic, L = LOOK[S(p).skill.style] || LOOK.a, R = zmRange(p, world), m = handPos(p, aim.angle);
    world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'bullet',
      speed: b.speed * 1.2, dmg: b.dmg, color: L.c, core: L.c2, glow: 110, life: R / (b.speed * 1.2), radius: 9, kind: 'phys', knockback: 10, size: 1.3,
      onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, L.c, 0.7); } }));
    muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.9);
    sfx(world, 'thunder', p.x, { pitch: 2.2 + Math.random() * 0.2, vol: 0.26, duck: false });
  } },

  zhangmiao_skill: { cast(world, p) {
    const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
    p._zmUntil = world.time + b.dur; p._zmCrit = b.crit;
    floatLabel(world, p, `EAGLE SIGHT  RANGE x${b.rangeMul}  CRIT +${b.crit}`, L.c2); shout(p, 'sight', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 140, L.c, 0.4, 8); sfx(world, 'blessing', p.x, { pitch: 1.6, vol: 0.4 });
    if (p._zmFx && !p._zmFx.dead) p._zmFx.t = p._zmFx.life;
    p._zmFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._zmUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {   // a glowing scope ring at his feet with crosshair ticks
        const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5, (p._zmUntil - w.time) * 3); if (k <= 0) return;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.4); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 12;
        ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 54, 0, TAU); ctx.stroke();
        ctx.rotate(T * 0.8); ctx.lineWidth = 4; for (let i = 0; i < 4; i++) { const a = i * TAU / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 42, Math.sin(a) * 42); ctx.lineTo(Math.cos(a) * 66, Math.sin(a) * 66); ctx.stroke(); }
        ctx.restore();
      }, top(e, ctx, w) {   // a glowing eye sparkle + a light line along the barrel
        const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5, (p._zmUntil - w.time) * 3); if (k <= 0 || p.vanishT > 0) return;
        const f = p.facing || 1, ex = p.x + f * 14, ey = p.y - p.height * 0.72;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, ex, ey, 14 + 3 * Math.sin(T * 6), L.c, 0.8 * k); glow(ctx, ex, ey, 5, L.c2, k); ctx.restore();
      } });
    return { until: p._zmUntil };
  } },

  zhangmiao_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
    const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 400, ay = aim && aim.y != null ? aim.y : p.y;
    let tgt = null, best = Infinity;
    for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.range) continue; const d = Math.hypot(f.x - ax, f.y - ay); if (d < best) { best = d; tgt = f; } }
    const run = { tgt, fired: false, crit: false, dmg: 0 };
    if (!tgt) return run;
    p.facing = tgt.x >= p.x ? 1 : -1; p.poseF = 2; p.poseT = b.lock + 0.4; p.casting = Math.max(p.casting || 0, b.lock + 0.2);
    floatLabel(world, p, 'HEADSHOT', L.c2); shout(p, 'headshot', 1, 1.6, true);
    sfx(world, 'blessing', p.x, { pitch: 2, vol: 0.4 });
    spawnEffect(world, { x: tgt.x, y: tgt.y, life: b.lock + 0.7, topLayer: true, update(e, w) {
      if (run.fired || e.t < b.lock) return;
      run.fired = true; p.poseF = 3; p.poseT = 0.4;
      if (!live(tgt) || gone(p)) return;
      const a = Math.atan2(headY(tgt) - (p.y - p.height * 0.6), tgt.x - p.x), m = handPos(p, a);
      muzzleFx(w, m.x, m.y - m.z, a, L.c, 2); w.shake && w.shake(8, 0.2); sfx(w, 'explosion', p.x, { pitch: 1.6, vol: 0.6 }); sfx(w, 'thunder', p.x, { pitch: 1.2, vol: 0.5, duck: false });
      run.dmg = dealDamage(w, tgt, b.dmg, { source: p, kind: 'phys', isUlt: true, crit: true, knockback: 60, flash: 0.25, color: L.c2 });   // a sure CRITICAL
      run.crit = true; run.sx = m.x; run.sy = m.y - m.z; run.ex = tgt.x; run.ey = headY(tgt);
      if (live(tgt)) { const s = tgt.boss ? b.bossStun : b.stun; applyStatus(tgt, { stun: s, source: p }); if (tgt.status) tgt.status.stun = Math.max(tgt.status.stun || 0, s); w.fx.number(tgt.x, tgt.y - (tgt.height || 80) - 24, 0, { text: 'HEADSHOT!', color: L.c2 }); }
      impactFx(w, tgt.x, headY(tgt), L.c, 2); w.particles.burst('spark', tgt.x, headY(tgt), 30, { colors: [L.c2, L.c, '#ffffff'], speed: 3 });
    }, top(e, ctx, w) {
      const T = (w && w.time) || e.t;
      if (!run.fired) {   // the lock-on: a red reticle closing in on the head, a thin laser from the gun
        if (!live(tgt)) return;
        const u = e.t / b.lock, x = tgt.x, y = headY(tgt), r = 60 - 34 * u;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = '#ff3a3a'; ctx.shadowBlur = 12;
        ctx.strokeStyle = rgba('#ff3a3a', 0.6 + 0.4 * u); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        ctx.save(); ctx.translate(x, y); ctx.rotate(T * 2 * (1 - u)); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r - 10), Math.sin(a) * (r - 10)); ctx.lineTo(Math.cos(a) * (r + 12), Math.sin(a) * (r + 12)); ctx.stroke(); } ctx.restore();
        glow(ctx, x, y, 8, '#ff3a3a', 0.6 + 0.4 * Math.sin(T * 20));
        const a = Math.atan2(y - (p.y - p.height * 0.6), x - p.x), m = handPos(p, a);
        ctx.strokeStyle = rgba('#ff3a3a', 0.35 + 0.3 * u); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(m.x, m.y - m.z); ctx.lineTo(x, y); ctx.stroke();
        ctx.restore(); return;
      }
      const q = (e.t - b.lock) / 0.7; if (q > 1 || run.sx == null) return;   // the shot: a thick glowing tracer + a burst at the head
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 20;
      ctx.strokeStyle = rgba(L.c, 0.9 * (1 - q)); ctx.lineWidth = 12 * (1 - q) + 2; ctx.beginPath(); ctx.moveTo(run.sx, run.sy); ctx.lineTo(run.ex, run.ey); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 1 - q); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(run.sx, run.sy); ctx.lineTo(run.ex, run.ey); ctx.stroke();
      glow(ctx, run.ex, run.ey, 70 * (1 - q * 0.5), L.c2, 1 - q);
      ctx.restore();
    } });
    return run;
  } },
};
