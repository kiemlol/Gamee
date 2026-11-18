// KONG RONG (ขงหยง, C149, class gunner, flintlock long gun; MyTeamWarlords 2026-10-27). Art = gunner3 #4 (assets/src/c149_kongrong/install_kr_hero.py).
// User kit: "สกิล บัฟเพิ่มความเร็วในการโจมตี,เพิ่มพลังโจมตี 20% ยิงแล้วติดแช่แข็ง 25% / อัลติ ยิงกระสุนลม 5 แฉก ติดแช่แข็ง 2 วิ".
// Long gun trait = +10% Crit (memory feedback-gunner-kit-rule).
//   kongrong_basic  Musket Shot     gunner_basic; while Frost Rounds is on, the bullet is a glowing FROST bullet: `chance` (25%) to FREEZE `freeze` s
//   kongrong_skill  Frost Rounds    buff for `dur` s: +`aspd` attack speed (buffs.aspd), +`atk` attack damage (_krAtk, combat.js), frost bullets
//   kongrong_ult    Frost Gale      one 5-way spread (`shots`, `spread` deg apart) of big glowing WIND bullets: each pierces (`pierce`), deals dmg
//                                   and FREEZES every foe it hits for `freeze` (2) s (bosses `bossFreeze`)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Ice (ice blue + white)   b Jade Frost (mint + white)   c Snow Violet (lilac + white)
import { spawnEffect } from './entity.js';
import { applyStatus } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { ABILITIES_GUNNER_JOB, bulletRange } from './abilities_gunner_job.js';
import { gunAura } from './abilities_lijue.js';

const LOOK = {
  a: { c: '#7ad8ff', c2: '#f0fbff' },
  b: { c: '#5affc8', c2: '#effff8' },
  c: { c: '#b89aff', c2: '#f6f0ff' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** Freeze a foe for s seconds (bosses bs) with an ice burst. */
function freeze(w, t, p, s, L) {
  applyStatus(t, { freeze: s, source: p }); if (t.status) t.status.freeze = Math.max(t.status.freeze || 0, s);
  w.particles.burst('spark', t.x, t.y - (t.height || 80) * 0.5, 14, { colors: ['#ffffff', L.c2, L.c], speed: 2 });
  w.fx.number(t.x, t.y - (t.height || 80) - 20, 0, { text: 'FROZEN', color: L.c2 });
}

export const ABILITIES_KONGRONG = {
  kongrong_basic: { cast(world, p, aim) {
    if (!(p._krUntil > world.time)) return ABILITIES_GUNNER_JOB.gunner_basic.cast(world, p, aim);
    const b = S(p).basic, k = S(p).skill, L = LOOK[k.style] || LOOK.a, R = bulletRange(p, world), m = handPos(p, aim.angle);
    world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'bullet',
      speed: b.speed, dmg: b.dmg, color: L.c, core: L.c2, glow: 120, life: R / b.speed, radius: 10, kind: 'phys', knockback: 10, size: 1.4,
      onHit(w, t, q) {
        impactFx(w, q.x, q.y - q.z, L.c, 0.7); w.particles.burst('spark', q.x, q.y - q.z, 6, { colors: ['#ffffff', L.c2, L.c], speed: 1.6 });
        if (Math.random() < (p._krChance != null ? p._krChance : k.chance)) freeze(w, t, p, t.boss ? k.bossFreeze : k.freeze, L);
      } }));
    muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.9);
    sfx(world, 'thunder', p.x, { pitch: 2.2 + Math.random() * 0.2, vol: 0.26, duck: false });
  } },

  kongrong_skill: { cast(world, p) {
    const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
    p._krUntil = world.time + b.dur; p._krAtk = b.atk;
    const A = p.buffs && p.buffs.aspd; if (A) { A.v = Math.max(A.t > 0 ? A.v : 0, b.aspd); A.t = Math.max(A.t, b.dur); }
    floatLabel(world, p, `FROST ROUNDS  ASPD +${Math.round(b.aspd * 100)}%  ATK +${Math.round(b.atk * 100)}%`, L.c2); shout(p, 'frost', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 120, L.c, 0.4, 8); world.particles.burst('spark', p.x, p.y - 50, 22, { colors: ['#ffffff', L.c2, L.c], speed: 2 });
    sfx(world, 'buff', p.x, { pitch: 1.3, vol: 0.5 }); sfx(world, 'blessing', p.x, { pitch: 1.8, vol: 0.3 });
    if (p._krFx && !p._krFx.dead) p._krFx.t = p._krFx.life;
    p._krFx = gunAura(world, p, '_krUntil', L, 'ember');
    const until = p._krUntil;   // snowflakes drifting round him while it lasts
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._krUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; }, top(e, ctx, w) {
      const T = (w && w.time) || e.t; if (p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (until - w.time) * 3), H = p.height;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 2; ctx.shadowColor = L.c; ctx.shadowBlur = 10;
      for (let i = 0; i < 4; i++) {
        const a = T * 1.6 + i * Math.PI / 2, x = p.x + Math.cos(a) * 34, y = p.y - H * (0.25 + 0.5 * ((T * 0.4 + i * 0.25) % 1)), r = 6;
        for (let j = 0; j < 3; j++) { const b2 = j * Math.PI / 3 + T; ctx.beginPath(); ctx.moveTo(x - Math.cos(b2) * r, y - Math.sin(b2) * r); ctx.lineTo(x + Math.cos(b2) * r, y + Math.sin(b2) * r); ctx.stroke(); }
        glow(ctx, x, y, 8, L.c, 0.5 * k);
      }
      ctx.restore();
    } });
    return { until };
  } },

  kongrong_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
    const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
    p.facing = Math.cos(ang) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
    floatLabel(world, p, 'FROST GALE', L.c2); shout(p, 'gale', 1, 1.6, true);
    const run = { hits: 0, frozen: new Set() }, sp = b.spread * Math.PI / 180, m = handPos(p, ang);
    for (let i = 0; i < b.shots; i++) {
      const a = ang + (i - (b.shots - 1) / 2) * sp;
      world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, style: 'bullet',
        speed: b.speed, dmg: b.dmg, color: L.c, core: '#ffffff', glow: 170, life: b.range / b.speed, radius: 14, kind: 'phys', knockback: 12, size: 2.1, pierce: b.pierce,
        hitOpts: { isUlt: true },
        onHit(w, t, q) {
          run.hits++; run.frozen.add(t); freeze(w, t, p, t.boss ? b.bossFreeze : b.freeze, L);
          impactFx(w, q.x, q.y - q.z, L.c, 1.1); w.particles.burst('spark', q.x, q.y - q.z, 10, { colors: ['#ffffff', L.c2, L.c], speed: 2 });
        } }));
    }
    muzzleFx(world, m.x, m.y - m.z, ang, L.c, 1.8); world.particles.burst('spark', m.x, m.y - m.z, 20, { colors: ['#ffffff', L.c2, L.c], speed: 2.6 });
    world.shake && world.shake(4, 0.15); sfx(world, 'whoosh', p.x, { pitch: 1.2, vol: 0.55 }); sfx(world, 'thunder', p.x, { pitch: 1.6, vol: 0.45, duck: false });
    spawnEffect(world, { x: m.x, y: m.y - m.z, life: 0.6, topLayer: true, top(e, ctx) {   // a fan of frosty wind streaks from the barrel
      const q = e.t / e.life, k = 1 - q;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 14;
      glow(ctx, e.x, e.y, 50 * (1 - q * 0.5), L.c2, 0.8 * k);
      for (let i = 0; i < b.shots; i++) {
        const a = ang + (i - (b.shots - 1) / 2) * sp, r0 = 20 + 120 * q, r1 = r0 + 70;
        ctx.strokeStyle = rgba(L.c, 0.7 * k); ctx.lineWidth = 6 * k + 1;
        ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * r0, e.y + Math.sin(a) * r0 * 0.6); ctx.lineTo(e.x + Math.cos(a) * r1, e.y + Math.sin(a) * r1 * 0.6); ctx.stroke();
      }
      ctx.restore();
    } });
    return run;
  } },
};
