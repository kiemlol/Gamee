// LI JUE (C086, class gunner, flintlock long gun; MyTeamWarlords 2026-10-27). Art = c086_lijue #3 (assets/src/c086_lijue/install_lijue_hero.py).
// User kit: "สกิล เมื่อบัฟ จะยิงเป็นกระสุนพิษ ศัตรูติดพิษ 100% เพิ่มความแรงในการโจมตี 15% / อัลติ ยิงกระสุนพิษออกไป 3 นัด เมื่อโดนจะติดพิษ +3 เลเวล
// ต่อนัด ความแรงเพิ่มขึ้นด้วยค่า DEX ทำสกิลสวยๆเรืองแสง". Long gun trait = +10% Crit (memory feedback-gunner-kit-rule).
//   lijue_basic  Venom Shot      gunner_basic (one musket ball); while Venom Rounds is on, the ball is a glowing POISON bullet:
//                                every hit POISONS (+1 stack, 100%)
//   lijue_skill  Venom Rounds    buff for `dur` s: poison bullets (above) and +`atk` (15%) attack damage (_ljAtk, combat.js), a toxic glow on
//                                the gun
//   lijue_ult    Triple Venom    he fires `shots` (3) big glowing poison bullets along the aim, `gap` s apart: each hit deals dmg x DEX
//                                boost (1 + DEX/2 %) and adds `poison` (3) poison stacks
// Looks (stats.skill.style / stats.ult.style, 3 each): a Toxic Green   b Violet Venom   c Acid Yellow
import { spawnEffect } from './entity.js';
import { addEffect } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { ABILITIES_GUNNER_JOB, bulletRange } from './abilities_gunner_job.js';

const TAU = Math.PI * 2;
export const VENOM = {
  a: { c: '#6aff3a', c2: '#d8ffa0', d: '#1a4a08' },
  b: { c: '#c05aff', c2: '#f0c8ff', d: '#2a0a4a' },
  c: { c: '#e8ff2a', c2: '#fbffb0', d: '#4a4a00' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
/** User 2026-10-27: "ความแรงเพิ่มขึ้นด้วยค่า DEX" - like intBoost: +DEX/2 % (DEX 40 = +20%). */
export const dexOf = (p) => (p.cs && ((p.cs.sheet && p.cs.sheet.DEX) || p.cs.dex)) || 0;
export const dexBoost = (p) => 1 + dexOf(p) / 2 / 100;

/** A buffed basic shot of an elemental gunner (Li Jue poison / Guo Si fire): one glowing bullet that adds `effect` on hit. */
export function elementShot(world, p, aim, L, effect, n = 1) {
  const b = S(p).basic, R = bulletRange(p, world), m = handPos(p, aim.angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'bullet',
    speed: b.speed, dmg: b.dmg, color: L.c, core: L.c2, glow: 110, life: R / b.speed, radius: 9, kind: 'phys', knockback: 8, size: 1.3,
    onHit(w, t, q) { for (let i = 0; i < n; i++) addEffect(t, effect, p); impactFx(w, q.x, q.y - q.z, L.c, 0.7); w.particles.burst('spark', q.x, q.y - q.z, 8, { colors: [L.c2, L.c], speed: 1.4 }); } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.8);
  sfx(world, 'thunder', p.x, { pitch: 2.2 + Math.random() * 0.2, vol: 0.24, duck: false });
}
/** The buff glow on the gun barrel: a pulsing elemental aura + drips / embers rising. */
export function gunAura(world, p, untilKey, L, kind) {
  return spawnEffect(world, { x: p.x, y: p.y, life: 99, topLayer: true, update(e) { if (gone(p) || !(p[untilKey] > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
    ground(e, ctx, w) {
      const k = Math.min(1, e.t * 5, (p[untilKey] - w.time) * 3), T = (w && w.time) || e.t; if (k <= 0) return;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.4); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(L.c, 0.7 * k); ctx.lineWidth = 3; ctx.shadowColor = L.c; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(0, 0, 50, 0, TAU); ctx.stroke(); ctx.rotate(T * 2);
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, 50, i * TAU / 3, i * TAU / 3 + 0.6); ctx.lineWidth = 6; ctx.stroke(); }
      ctx.restore();
    }, top(e, ctx, w) {
      const k = Math.min(1, e.t * 5, (p[untilKey] - w.time) * 3), T = (w && w.time) || e.t; if (k <= 0 || p.vanishT > 0) return;
      const f = p.facing || 1, gx = p.x + f * 30, gy = p.y - p.height * 0.62;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y - p.height * 0.5, p.height * 0.75, L.c, 0.14 * k);   // a soft elemental aura round him
      glow(ctx, gx, gy, 46 + 6 * Math.sin(T * 8), L.c, 0.7 * k); glow(ctx, gx, gy, 14, L.c2, 0.95 * k);
      for (let i = 0; i < 9; i++) { const u = (T * 1.3 + i / 9) % 1; glow(ctx, gx + Math.sin(i * 2.1 + T * 3) * 14, gy + (kind === 'drip' ? u * 60 : -u * 70), 5, L.c2, 0.95 * k * (1 - u)); }
      ctx.restore();
    } });
}

export const ABILITIES_LIJUE = {
  lijue_basic: { cast(world, p, aim) {
    if (p._ljUntil > world.time) return elementShot(world, p, aim, VENOM[S(p).skill.style] || VENOM.a, 'poison');
    return ABILITIES_GUNNER_JOB.gunner_basic.cast(world, p, aim);
  } },

  lijue_skill: { cast(world, p) {
    const b = S(p).skill, L = VENOM[b.style] || VENOM.a;
    p._ljUntil = world.time + b.dur; p._ljAtk = b.atk;
    floatLabel(world, p, `VENOM ROUNDS  ATK +${Math.round(b.atk * 100)}%`, L.c2); shout(p, 'venom', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 110, L.c, 0.35, 8); world.particles.burst('spark', p.x, p.y - 50, 18, { colors: [L.c2, L.c], speed: 1.8 });
    sfx(world, 'poison', p.x, { pitch: 1.1, vol: 0.5 }); sfx(world, 'buff', p.x, { pitch: 1.2, vol: 0.4 });
    if (p._ljFx && !p._ljFx.dead) p._ljFx.t = p._ljFx.life;
    p._ljFx = gunAura(world, p, '_ljUntil', L, 'drip');
    return { until: p._ljUntil };
  } },

  lijue_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = VENOM[b.style] || VENOM.a;
    const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
    p.facing = Math.cos(ang) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = b.shots * b.gap + 0.2; p.casting = Math.max(p.casting || 0, b.shots * b.gap);
    floatLabel(world, p, 'TRIPLE VENOM', L.c2); shout(p, 'triple', 1, 1.6, true);
    const run = { shots: 0, hits: 0 };
    for (let i = 0; i < b.shots; i++) {
      const m = handPos(p, ang);
      world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: ang, team: p.team || 'player', source: p, style: 'bullet', delay: i * b.gap,
        speed: b.speed, dmg: b.dmg * dexBoost(p), color: L.c, core: L.c2, glow: 170, life: b.range / b.speed, radius: 16, kind: 'phys', knockback: 30, size: 2.2,
        hitOpts: { isUlt: true },
        onHit(w, t, q) {
          run.hits++; for (let k = 0; k < b.poison; k++) addEffect(t, 'poison', p);
          impactFx(w, q.x, q.y - q.z, L.c, 1.3); w.fx.ring(q.x, q.y, 6, 70, L.c, 0.35, 6);
          w.particles.burst('spark', q.x, q.y - q.z, 18, { colors: [L.c2, L.c, '#ffffff'], speed: 2.4 }); w.particles.burst('smoke', q.x, q.y - q.z, 4, { r: 20 });
        } }));
      spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
        if (gone(p)) return; run.shots++; const mm = handPos(p, ang);
        muzzleFx(w, mm.x, mm.y - mm.z, ang, L.c, 1.3); w.particles.burst('smoke', mm.x, mm.y - mm.z, 5, { r: 14 });
        w.shake && w.shake(4, 0.12); sfx(w, 'thunder', p.x, { pitch: 1.4, vol: 0.45, duck: false }); sfx(w, 'poison', p.x, { pitch: 0.9, vol: 0.4 });
      } });
    }
    spawnEffect(world, { x: p.x, y: p.y, life: b.shots * b.gap + 0.3, topLayer: true, top(e, ctx, w) {   // a toxic charge glow round the muzzle
      const k = Math.min(1, e.t * 6) * Math.max(0, Math.min(1, (e.life - e.t) / 0.3)), m = handPos(p, ang);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, m.x, m.y - m.z, 46, L.c, 0.6 * k); glow(ctx, m.x, m.y - m.z, 16, L.c2, 0.9 * k); ctx.restore();
    } });
    return run;
  } },
};
