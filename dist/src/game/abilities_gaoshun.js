// GAO SHUN (C112, class spearman, halberd; MyTeam Warlords 2026-10-27). Art = c085_mateng design #4 (assets/src/c112_gaoshun/install_gs_hero.py).
// User kit: "สกิล ซ่อนร่าง เพิ่มความเร็วในการเคลื่อนที่ 15% / อัลติ ขี่ม้าสีดำ ทำม้าให้ใสเรืองแสง ความเร็วในการโจมตี, พลังโจมตีกายภาพ +20% ม้าชนจะสร้างความเสียหาย".
//   basic         guanyu_basic (a wide halberd sweep), his own basic stats
//   gaoshun_skill Trap-Breaker's Shadow  = yanliang_ult's stealth (the stealth rule) for `dur` s and +`speed` (15%) move speed (buffs.speed)
//   gaoshun_ult   Black Steed            rides a see-through glowing BLACK spirit horse (props/gs_horse_0..2, cut from codex mt_blackhorse by
//                                        assets/src/c085_mateng/cut_blackhorse.py) via abilities_mateng.js spiritRide for `dur` s: +`aspd` (20%)
//                                        attack speed, +`atk` (20%) PHYSICAL damage, immune to slows, the horse tramples foes it runs into
// Looks (stats.ult.style, 3): a Night (blue-violet + white)   b Storm (cyan + white)   c Blood Moon (crimson + pink)
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { ABILITIES_YANLIANG } from './abilities_yanliang.js';
import { spiritRide } from './abilities_mateng.js';

const WHITE = '#ffffff';
const LOOK = {
  a: { c: '#7a6aff', c2: '#e0dcff' },
  b: { c: '#3ac8ff', c2: '#e8f8ff' },
  c: { c: '#ff3a5a', c2: '#ffc8d8' },
};
const HORSE = (i) => `props/gs_horse_${i}`;
const S = (p) => p.skStats || p.hero.stats;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

export const ABILITIES_GAOSHUN = {
  gaoshun_skill: { cast(world, p) {
    const b = S(p).skill;
    const B = p.buffs && p.buffs.speed; if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.speed); B.t = Math.max(B.t, b.dur); }
    const prev = p.skStats; p.skStats = { ult: { dur: b.dur, crit: 0 } };   // yanliang_ult reads S(p).ult: hand it the skill's numbers
    let r; try { r = ABILITIES_YANLIANG.yanliang_ult.cast(world, p); } finally { p.skStats = prev; }
    floatLabel(world, p, `TRAP-BREAKER'S SHADOW  SPEED +${Math.round(b.speed * 100)}%`, '#c8c0ff');
    world.particles.burst('spark', p.x, p.y - 50, 18, { colors: [WHITE, '#c8c0ff', '#6a5aff'], speed: 1.8 });
    sfx(world, 'whoosh', p.x, { pitch: 1.2, vol: 0.4 });
    shout(p, 'shadow', 0.8, 1.4);
    return r;
  } },
  gaoshun_ult: { cast(world, p) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
    return spiritRide(world, p, b, L, { horse: HORSE, label: `BLACK STEED  ATK/SPD +${Math.round(b.atk * 100)}%`, voice: 'steed' });
  } },
};
