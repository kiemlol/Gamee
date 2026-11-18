// ZHONG HUI (จงโฮย, C121, class gunner, twin flintlock pistols; MyTeamWarlords 2026-10-27). Art = gunner3 #9 (assets/src/c121_zhonghui/install_zh_hero.py).
// User kit: "สกิล บัฟเพิ่มความเร็วในการโจมตี, เพิ่มพลังโจมตี 20% ยิงแล้วติดเลือดไหล / อัลติ ยิงกระสุนลม 3 แฉก 3 ครั้ง ติดเลือดไหล".
// Twin pistols trait = 2 bullets per shot (memory feedback-gunner-kit-rule).
//   zhonghui_basic  Twin Shot      gunner_basic (2 bullets); while Blood Rush is on, both bullets are glowing BLEED bullets (+1 bleed each hit)
//   zhonghui_skill  Blood Rush     buff for `dur` s: +`aspd` attack speed (buffs.aspd), +`atk` attack damage (_zhAtk, combat.js) and bleed bullets
//   zhonghui_ult    Gale Volley    three volleys (`volleys`, `gap` s apart) of glowing WIND bullets, each volley a 3-way spread (`spread` deg)
//                                  from both pistols: each bullet pierces (`pierce`) and every hit deals dmg and adds `bleed` bleed stacks
// Looks (stats.skill.style / stats.ult.style, 3 each): a Jade Wind (green + gold)   b Crimson (red + gold)   c Azure (cyan + white)
import { spawnEffect } from './entity.js';
import { addEffect } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { ABILITIES_GUNNER_JOB, bulletRange } from './abilities_gunner_job.js';
import { gunAura } from './abilities_lijue.js';

const TAU = Math.PI * 2;
const LOOK = {
  a: { c: '#5aff8a', c2: '#fff0a0' },
  b: { c: '#ff3a4a', c2: '#ffd08a' },
  c: { c: '#5ae0ff', c2: '#effcff' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** One glowing bullet (from the hand at aim angle a, side offset off) that adds `bleed` stacks on hit. */
function bullet(world, p, a, off, o) {
  const m = handPos(p, a), nx = -Math.sin(a), ny = Math.cos(a);
  world.add(new HeroProjectile({ x: m.x + nx * off, y: m.y + ny * off * 0.6, z: m.z, angle: a, team: p.team || 'player', source: p, style: 'bullet', delay: o.delay || 0,
    speed: o.speed, dmg: o.dmg, color: o.L.c, core: o.L.c2, glow: o.glow || 100, life: o.range / o.speed, radius: o.radius || 9, kind: 'phys', knockback: 8, size: o.size || 1.3, pierce: o.pierce || 0,
    hitOpts: o.ult ? { isUlt: true } : undefined,
    onHit(w, t, q) {
      for (let i = 0; i < o.bleed; i++) addEffect(t, 'bleed', p);
      if (o.run) o.run.hits++;
      impactFx(w, q.x, q.y - q.z, o.L.c, o.ult ? 1 : 0.6); w.particles.burst('spark', q.x, q.y - q.z, o.ult ? 10 : 6, { colors: [o.L.c2, o.L.c, '#ff3a3a'], speed: 1.6 });
    } }));
}

export const ABILITIES_ZHONGHUI = {
  zhonghui_basic: { cast(world, p, aim) {
    if (!(p._zhUntil > world.time)) return ABILITIES_GUNNER_JOB.gunner_basic.cast(world, p, aim);
    const b = S(p).basic, L = LOOK[S(p).skill.style] || LOOK.a, R = bulletRange(p, world), shots = (p.hero.trait && p.hero.trait.shots) || 2;
    for (let i = 0; i < shots; i++) bullet(world, p, aim.angle, (i - (shots - 1) / 2) * 12, { L, speed: b.speed, dmg: b.dmg, range: R, bleed: 1, delay: i * 0.05 });
    const m = handPos(p, aim.angle); muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.8);
    sfx(world, 'thunder', p.x, { pitch: 2.4 + Math.random() * 0.2, vol: 0.24, duck: false });
  } },

  zhonghui_skill: { cast(world, p) {
    const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
    p._zhUntil = world.time + b.dur; p._zhAtk = b.atk;
    const A = p.buffs && p.buffs.aspd; if (A) { A.v = Math.max(A.t > 0 ? A.v : 0, b.aspd); A.t = Math.max(A.t, b.dur); }
    floatLabel(world, p, `BLOOD RUSH  ASPD +${Math.round(b.aspd * 100)}%  ATK +${Math.round(b.atk * 100)}%`, L.c2); shout(p, 'rush', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 110, L.c, 0.35, 8); world.particles.burst('spark', p.x, p.y - 50, 18, { colors: [L.c2, L.c, '#ff3a3a'], speed: 1.8 });
    sfx(world, 'buff', p.x, { pitch: 1.3, vol: 0.5 }); sfx(world, 'slash', p.x, { pitch: 1.6, vol: 0.3 });
    if (p._zhFx && !p._zhFx.dead) p._zhFx.t = p._zhFx.life;
    p._zhFx = gunAura(world, p, '_zhUntil', L, 'drip');
    return { until: p._zhUntil };
  } },

  zhonghui_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
    const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
    p.facing = Math.cos(ang) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = b.volleys * b.gap + 0.2; p.casting = Math.max(p.casting || 0, b.volleys * b.gap);
    floatLabel(world, p, 'GALE VOLLEY', L.c2); shout(p, 'gale', 1, 1.6, true);
    const run = { volleys: 0, hits: 0 }, sp = b.spread * Math.PI / 180;
    for (let v = 0; v < b.volleys; v++) {
      for (let k = -1; k <= 1; k++) for (const off of [-10, 10])
        bullet(world, p, ang + k * sp, off, { L, speed: b.speed, dmg: b.dmg, range: b.range, bleed: b.bleed, delay: v * b.gap, glow: 150, radius: 13, size: 1.9, pierce: b.pierce, ult: true, run });
      spawnEffect(world, { x: p.x, y: p.y, life: v * b.gap + 0.01, end(e, w) {
        if (gone(p)) return; run.volleys++; const m = handPos(p, ang);
        muzzleFx(w, m.x, m.y - m.z, ang, L.c, 1.4); w.particles.burst('spark', m.x, m.y - m.z, 14, { colors: [L.c2, L.c, '#ffffff'], speed: 2.4 });
        w.shake && w.shake(3, 0.1); sfx(w, 'whoosh', p.x, { pitch: 1.4, vol: 0.5 }); sfx(w, 'thunder', p.x, { pitch: 1.9, vol: 0.35, duck: false });
      } });
    }
    spawnEffect(world, { x: p.x, y: p.y, life: b.volleys * b.gap + 0.4, topLayer: true, top(e, ctx, w) {   // wind swirling round the pistols while he fires
      const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6) * Math.max(0, Math.min(1, (e.life - e.t) / 0.3)), m = handPos(p, ang), x = m.x, y = m.y - m.z;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 40, L.c, 0.5 * k);
      ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3; ctx.shadowColor = L.c; ctx.shadowBlur = 12;
      for (let i = 0; i < 3; i++) { const r = 22 + i * 10, a0 = T * 9 + i * 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, ang, a0, a0 + 2.6); ctx.stroke(); }
      ctx.restore();
    } });
    return run;
  } },
};
