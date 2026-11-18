// SNOW JADE (snowjade, class gunner, long musket; MyTeam Warlords 2026-10-29). Art = the NPCTOWN Snow Jade (gunner_g2f_04), who is
// also the camp shopkeeper (she replaced Neko). User kit: "สกิล บัฟเพิ่ม critical+50 12 วิ อัลติ บัฟ ยิงกระสุนออก 3 แฉก เพิ่มความเสียหาย 25%
// 10 วิ" + "neko อาชีพปืน". Long gun trait = +10% Crit (memory feedback-gunner-kit-rule).
//   snowjade_basic  Frost Shot     gunner_basic (one musket ball); under Winter Volley: THREE balls in a fan (spread rad apart)
//   snowjade_skill  Ice Focus      buff for `dur` s: +`crit` Critical points (combat.js _sjCrit / 100 crit chance)
//   snowjade_ult    Winter Volley  buff for `dur` s: every shot fires 3 balls in a fan and she deals +`atk` damage (combat.js _sjAtk)
import { sfx, floatLabel } from './abilities_fx.js';
import { ABILITIES_GUNNER_JOB } from './abilities_gunner_job.js';
import { gunAura } from './abilities_lijue.js';

const S = (p) => p.skStats || p.hero.stats;
const ICE = { c: '#7fd8ff', c2: '#e8fbff', d: '#0a2a4a' };
const GOLD = { c: '#ffd86a', c2: '#fff6d0', d: '#4a3008' };
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

export const ABILITIES_SNOWJADE = {
  snowjade_basic: { cast(world, p, aim) {
    const base = ABILITIES_GUNNER_JOB.gunner_basic;
    if (!(p._sjUltUntil > world.time) || !aim || !Number.isFinite(aim.angle)) return base.cast(world, p, aim);
    const sp = S(p).ult.spread || 0.2;
    for (const k of [-1, 0, 1]) base.cast(world, p, Object.assign({}, aim, { angle: aim.angle + k * sp }));
  } },

  snowjade_skill: { cast(world, p) {
    const b = S(p).skill;
    p._sjCritUntil = world.time + b.dur; p._sjCrit = b.crit;
    floatLabel(world, p, `ICE FOCUS  CRIT +${b.crit}`, ICE.c2); shout(p, 'focus', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 110, ICE.c, 0.35, 8); world.particles.burst('spark', p.x, p.y - 50, 18, { colors: [ICE.c2, ICE.c], speed: 1.8 });
    sfx(world, 'blessing', p.x, { pitch: 1.6, vol: 0.4 });
    if (p._sjCritFx && !p._sjCritFx.dead) p._sjCritFx.t = p._sjCritFx.life;
    p._sjCritFx = gunAura(world, p, '_sjCritUntil', ICE, 'drip');
    return { until: p._sjCritUntil };
  } },

  snowjade_ult: { cast(world, p) {
    const b = S(p).ult;
    p._sjUltUntil = world.time + b.dur; p._sjAtk = b.atk;
    p.poseF = 3; p.poseT = 0.4;
    floatLabel(world, p, `WINTER VOLLEY  x3  DMG +${Math.round(b.atk * 100)}%`, GOLD.c2); shout(p, 'volley', 1, 1.6, true);
    world.fx.ring(p.x, p.y, 20, 180, GOLD.c, 0.5, 10); world.particles.burst('spark', p.x, p.y - 60, 30, { colors: [GOLD.c2, GOLD.c, ICE.c], speed: 2.4 });
    world.shake && world.shake(4, 0.15); sfx(world, 'level_up', p.x, { pitch: 1.2, vol: 0.5 });
    if (p._sjUltFx && !p._sjUltFx.dead) p._sjUltFx.t = p._sjUltFx.life;
    p._sjUltFx = gunAura(world, p, '_sjUltUntil', GOLD, 'ember');
    return { until: p._sjUltUntil };
  } },
};
