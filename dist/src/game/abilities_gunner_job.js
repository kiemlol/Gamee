// MAIN JOB GUNNER (class gunner, code GU; MyTeam Warlords 2026-10-23). Art = gunner round 2 picks: M6 Moon Shadow =
// base look, F1 Twin Peony = look 'f' (assets/src/gunner/install_gunner_job.py; the look is chosen per profile).
// Gunner kit rule (user): twin pistols -> trait fires 2 bullets per shot; long gun -> trait +10% crit (combat.js).
//   gunner_basic  Twin Shot     2 parallel bullets (trait.shots) per shot; Quick Draw makes them fly rangeMul x farther.
//   gunner_skill  Quick Draw    for `dur` s: attack speed +aspd (buffs.aspd), range x rangeMul, +crit (combat.js reads
//                               p._gunUntil / p._gunCrit). A thin silver ring turns at the hero's feet.
//   gunner_ult    Bullet Storm  spins and fires all around: `waves` waves `gap` s apart, every live foe within r takes dmg
//                               per wave; radial bullet streaks drawn as one top-layer effect.
import { teamRangeMul } from './abilities_archer_job.js';
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';

const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const gone = (a) => !a || a.dead || a.downed || a.out;
const TAU = Math.PI * 2;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Quick Draw on right now? */
export const quickDrawOn = (p, world) => !!(p && p._gunUntil > world.time);
/** Bullet range right now (x rangeMul under Quick Draw). */
export function bulletRange(p, world) { const b = S(p).basic, s = S(p).skill; return b.range * (quickDrawOn(p, world) ? s.rangeMul : 1) * teamRangeMul(p, world); }

export const ABILITIES_GUNNER_JOB = {
  gunner_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, T = p.hero.trait || {}, on = quickDrawOn(p, world);
    const shots = (T.shots || 1) * (p.stats.projectiles || 1), R = bulletRange(p, world);
    const nx = -Math.sin(aim.angle), ny = Math.cos(aim.angle);   // side offset: the two pistols fire side by side
    for (let i = 0; i < shots; i++) {
      const off = (i - (shots - 1) / 2) * 12, m = handPos(p, aim.angle);
      world.add(new HeroProjectile({ x: m.x + nx * off, y: m.y + ny * off * 0.6, z: m.z, angle: aim.angle, team: 'player', source: p, style: 'bullet',
        speed: b.speed, dmg: b.dmg, color: on ? '#ffe08a' : F.main, core: F.core, glow: on ? 90 : 60, life: R / b.speed, radius: 8, kind: 'phys', knockback: 8,
        delay: i * 0.05, onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, F.alt, 0.5); } }));
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, on ? '#ffe08a' : F.alt, 0.6);
    sfx(world, 'thunder', p.x, { pitch: 2.4 + Math.random() * 0.2, vol: 0.22, duck: false });
  } },

  gunner_skill: { cast(world, p) {
    const b = S(p).skill;
    p._gunUntil = world.time + b.dur; p._gunCrit = b.crit;
    const A = p.buffs && p.buffs.aspd;
    if (A) { A.v = Math.max(A.t > 0 ? A.v : 0, b.aspd); A.t = Math.max(A.t, b.dur); }
    floatLabel(world, p, 'QUICK DRAW', '#ffe08a');
    world.fx.ring(p.x, p.y, 8, 100, '#d8e4ff', 0.3, 5);
    sfx(world, 'blessing', p.x, { vol: 0.35, pitch: 1.8 });
    shout(p, 'quick', 0.6, 1.3);
    if (p._gunFx && !p._gunFx.dead) p._gunFx.t = p._gunFx.life;
    p._gunFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e) { if (gone(p) || p._gunFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      render(e, ctx) {
        if (p._gunFx !== e) return;
        // thin silver-gold ring with two turning tick marks at the feet
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3), r = 46;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 2;
        ctx.strokeStyle = rgba('#d8e4ff', 0.4 * k); ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.36, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba('#ffe08a', 0.7 * k);
        for (let i = 0; i < 2; i++) { const a = e.t * 3 + i * Math.PI; ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.36, 0, a, a + 0.6); ctx.stroke(); }
        ctx.restore();
      } });
  } },

  gunner_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    p.casting = Math.max(p.casting || 0, b.waves * b.gap + 0.15);
    p.poseF = 3; p.poseT = b.waves * b.gap + 0.2;
    shout(p, 'storm', 0.9, 1.5, true);
    floatLabel(world, p, 'BULLET STORM', '#ffe08a');
    const run = { waves: 0, hits: 0 };
    p._gunUlt = run;
    spawnEffect(world, { x: p.x, y: p.y, life: b.waves * b.gap + 0.3, topLayer: true, data: { next: 0, flashes: [] }, update(e, w) {
      const d = e.data;
      e.x = p.x; e.y = p.y;
      while (d.next < b.waves && e.t >= d.next * b.gap) {
        const rot = d.next * (Math.PI / b.bullets);
        d.flashes.push({ t0: e.t, rot });
        for (const o of targetsFor(w, p.team || 'player')) {
          if (!liveA(o) || Math.hypot(o.x - p.x, (o.y - p.y) * 1.3) > b.r) continue;
          dealDamage(w, o, b.dmg, { source: p, kind: 'phys', isUlt: true, knockback: 22, color: '#ffe08a', aoe: true });
          impactFx(w, o.x, hy(o), F.alt, 0.7); run.hits++;
        }
        w.fx.ring(p.x, p.y, 10, b.r, '#ffe08a', 0.22, 4);
        sfx(w, 'thunder', p.x, { pitch: 2.0 + d.next * 0.15, vol: 0.3, duck: false });
        w.shake(2, 0.08);
        d.next++; run.waves = d.next;
      }
    }, top(e, ctx) {
      // radial bullet streaks per wave (fly out to r over 0.16 s)
      const cy = p.y - (p.height || 100) * 0.45;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const f of e.data.flashes) {
        const u = (e.t - f.t0) / 0.16; if (u > 1.4) continue;
        const k = Math.min(1, u), fade = Math.max(0, 1 - Math.max(0, u - 1) / 0.4);
        for (let i = 0; i < b.bullets; i++) {
          const a = f.rot + (i / b.bullets) * TAU, r1 = b.r * k, r0 = Math.max(0, r1 - 60);
          const x0 = p.x + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0 * 0.5, x1 = p.x + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1 * 0.5;
          ctx.strokeStyle = rgba('#ffe08a', 0.75 * fade); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          glow(ctx, x1, y1, 10, '#ffffff', 0.7 * fade);
        }
        if (u < 0.3) glow(ctx, p.x, cy, 70, '#ffe08a', 0.5 * (1 - u / 0.3));
      }
      ctx.restore();
    } });
    return run;
  } },
};
