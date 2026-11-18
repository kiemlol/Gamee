// CHAPTER 2 FOES - Zhongshan / Anxi county (user 2026-11-01: "ให้ออกแบบ โจรโพกผ้าเหลืองเซ็ทใหม่มา 12 ตัว โจรผ้าเหลืองตัวใหม่ ซอมบี้ 12 ตัว
// รวมพวกอีลิท"). Designs assets/src/zs_foes2 (make_zs_foes2.py, codex zs2_NN): 1-12 Yellow Turban remnants (10-12 elite), 13-24 undead,
// each its own folk-tale kind. User 2026-11-01 cut #3, #9-14, #16-24 and added Yellow Turban skeletons 25-35 like #15 (33-35 elite); bosses: ZS2_BOSSES below. Moves borrow the old AIs (enemy_ai.js). Merged into data/enemies.js MARCH_FOES / BOSSES;
// stage pools: game/chapter2.js.
// ART: until a foe's own poses + Milo walk are installed (enemies/zs2_N_0..3 + _walk_0..6, then its id goes into ZS2_ART), it fights
// with the sprite of an old foe of the same kind (STAND_IN) so the chapter is playable now.
import { YTN_FOES } from './enemies_ytn.js';
import { CH1_FOES } from './enemies_ch1.js';

/** Foes whose own art is installed (enemies/<id>_0..3 + _walk_0..6). */
export const ZS2_ART = new Set(['zs2_1', 'zs2_2', 'zs2_4', 'zs2_5', 'zs2_6', 'zs2_7', 'zs2_8', 'zs2_15', 'zs2_25', 'zs2_26', 'zs2_27', 'zs2_28', 'zs2_29', 'zs2_30', 'zs2_31', 'zs2_32', 'zs2_33', 'zs2_34', 'zs2_35']);
export const ZS2_WALK_K = { zs2_1: 0.981, zs2_2: 0.907, zs2_4: 0.977, zs2_5: 0.789, zs2_6: 0.968, zs2_7: 0.938, zs2_8: 0.965, zs2_15: 0.959, zs2_25: 0.857, zs2_26: 0.974, zs2_27: 0.933, zs2_28: 0.917, zs2_29: 0.725, zs2_30: 0.968, zs2_31: 0.868, zs2_32: 0.847, zs2_33: 0.947, zs2_34: 0.833, zs2_35: 0.76 };   // install_zs2.py install.json
export const ZS2_H = { zs2_1: 120, zs2_2: 129, zs2_4: 120, zs2_5: 148, zs2_6: 114, zs2_7: 124, zs2_8: 120, zs2_15: 123, zs2_25: 138, zs2_26: 120, zs2_27: 126, zs2_28: 130, zs2_29: 160, zs2_30: 120, zs2_31: 135, zs2_32: 139, zs2_33: 177, zs2_34: 204, zs2_35: 220 };   // canvas height so the idle stands 116 (elite 165) px

const yt = { biome: 'march', blood: '#c0392b', death: 'smoke' };
const dead = { biome: 'march', blood: '#9ad83a', death: 'goo', glow: '#b8f04a', glowR: 90 };
const skel = { biome: 'march', blood: '#e8e0c8', death: 'smoke', glow: '#ffe04a', glowR: 90 };
const elite = { elite: true, mass: 7, knockResist: 0.8, ccResist: 0.45, glowR: 150 };
const F = (base, n, name, th, o) => Object.assign({}, base, { id: 'zs2_' + n, name, th, boss: false, elite: !!o.elite }, o);
const archer = (o) => Object.assign({ ai: 'archer', keepDist: 420, aimTime: 0.6, cooldown: 2.0, projSpeed: 760, arrowColor: '#f1dfb0' }, o);
const melee = (o) => Object.assign({ ai: 'chaser', windup: 0.5, range: 110, arc: 100, cooldown: 1.4 }, o);

export const ZS2_FOES = {
  // ---- 1-8 Yellow Turban remnants hiding in the county
  zs2_1: F(yt, 1, 'Farmer Spy', 'สายลับชาวนา', melee({ hp: 44, speed: 140, dmg: 12, r: 22, height: 124, windup: 0.4, cooldown: 1.2 })),
  zs2_2: F(yt, 2, 'Mine Thug', 'นักเลงเหมือง', melee({ hp: 78, speed: 115, dmg: 18, r: 28, height: 128, windup: 0.65, range: 120, arc: 110, cooldown: 1.7, mass: 3, knockResist: 0.4 })),
  zs2_4: F(yt, 4, 'Rooftop Crossbowman', 'มือหน้าไม้หลังคา', archer({ hp: 30, speed: 120, dmg: 12, r: 20, height: 125, aimTime: 0.7, cooldown: 2.2, projSpeed: 940, arrowColor: '#d8c890' })),
  zs2_5: F(yt, 5, 'Yellow Turban Folk Priest', 'นักพรตผ้าเหลือง', { hp: 40, speed: 110, dmg: 11, r: 22, height: 140,
    ai: 'shaman', keepDist: 430, healR: 240, heal: 12, healEvery: 5, orbSpeed: 300, castTime: 0.5, cooldown: 2.4 }),
  zs2_6: F(yt, 6, 'Teahouse Spy', 'สายลับสาวโรงน้ำชา', { hp: 40, speed: 165, dmg: 9, dashDmg: 14, r: 20, height: 120,
    ai: 'knight', comboHits: 3, arc: 110, range: 115, windup: 0.3, comboTime: 0.24, dashTime: 0.5, dashDist: 420, dashSpeed: 1150, cooldown: 1.3, dashEvery: 5 }),
  zs2_7: F(yt, 7, 'Camp Gate Guard', 'ทหารยามค่ายโจร', { hp: 70, speed: 115, dmg: 12, sweepDmg: 11, thrustDmg: 12, r: 26, height: 124,
    ai: 'anubis', dashTime: 0.6, dashDist: 360, dashSpeed: 900, dashEvery: 8, sweepR: 120, sweepTime: 0.6, sweepEvery: 9, range: 110, arc: 90, windup: 0.5, cooldown: 1.6, shield: 0.6, mass: 3, knockResist: 0.5 }),
  zs2_8: F(yt, 8, 'Mine Overseer', 'ผู้คุมเหมือง', melee({ hp: 58, speed: 120, dmg: 14, r: 24, height: 126, range: 170, arc: 50, windup: 0.55, cooldown: 1.5 })),
  zs2_15: F(dead, 15, 'Skeleton Crossbowman', 'โครงกระดูกหน้าไม้', archer({ hp: 32, speed: 115, dmg: 12, r: 20, height: 124, aimTime: 0.7, cooldown: 2.2, projSpeed: 900, arrowColor: '#bfe8ff', glow: '#9ad0ff' })),
  // ---- 25-32 Yellow Turban skeletons like 15 (user 2026-11-01), 33-35 skeleton elites
  zs2_25: F(skel, 25, 'Skeleton Turban Swordsman', 'โครงกระดูกดาบผ้าเหลือง', melee({ hp: 46, speed: 140, dmg: 12, r: 22, height: 124, windup: 0.42, cooldown: 1.25 })),
  zs2_26: F(skel, 26, 'Skeleton Turban Spearman', 'โครงกระดูกหอกผ้าเหลือง', melee({ hp: 50, speed: 125, dmg: 13, r: 22, height: 126, range: 165, arc: 50, windup: 0.55, cooldown: 1.5 })),
  zs2_27: F(skel, 27, 'Skeleton Shield Bearer', 'โครงกระดูกโล่ผ้าเหลือง', { hp: 74, speed: 112, dmg: 12, sweepDmg: 11, thrustDmg: 12, r: 26, height: 124,
    ai: 'anubis', dashTime: 0.6, dashDist: 340, dashSpeed: 880, dashEvery: 8, sweepR: 120, sweepTime: 0.6, sweepEvery: 9, range: 110, arc: 90, windup: 0.5, cooldown: 1.6, shield: 0.6, mass: 3, knockResist: 0.5 }),
  zs2_28: F(skel, 28, 'Skeleton Fire-Pot Thrower', 'โครงกระดูกหม้อไฟ', { hp: 34, speed: 128, dmg: 13, r: 22, height: 124,
    ai: 'fireimp', keepDist: 380, blinkEvery: 999, blinkTime: 0.4, castTime: 0.55, cooldown: 2.6, lobTime: 0.9, lobR: 115, burn: { dps: 5, dur: 3 }, glow: '#ff8a3a' }),
  zs2_29: F(skel, 29, 'Skeleton Turban Priest', 'โครงกระดูกนักพรต', { hp: 40, speed: 110, dmg: 11, r: 22, height: 132,
    ai: 'shaman', keepDist: 420, healR: 230, heal: 11, healEvery: 5, orbSpeed: 295, castTime: 0.5, cooldown: 2.4 }),
  zs2_30: F(skel, 30, 'Skeleton Hatchet Raider', 'โครงกระดูกขวานคู่', { hp: 42, speed: 165, dmg: 9, dashDmg: 14, r: 20, height: 122,
    ai: 'knight', comboHits: 3, arc: 110, range: 115, windup: 0.3, comboTime: 0.24, dashTime: 0.5, dashDist: 420, dashSpeed: 1150, cooldown: 1.3, dashEvery: 5, glow: '#7ae8ff' }),
  zs2_31: F(skel, 31, 'Skeleton Miner', 'โครงกระดูกคนงานเหมือง', melee({ hp: 80, speed: 112, dmg: 17, r: 28, height: 128, windup: 0.65, range: 120, arc: 110, cooldown: 1.7, mass: 3, knockResist: 0.45 })),
  zs2_32: F(skel, 32, 'Skeleton Standard Bearer', 'โครงกระดูกถือธง', { hp: 60, speed: 115, dmg: 10, r: 24, height: 130,
    ai: 'shaman', keepDist: 300, healR: 280, heal: 8, healEvery: 4, orbSpeed: 280, castTime: 0.5, cooldown: 2.6, mass: 3, knockResist: 0.4 }),
  zs2_33: F(skel, 33, 'Skeleton Turban General', 'ขุนพลโครงกระดูก', Object.assign({}, elite, { hp: 440, speed: 118, dmg: 20, sweepDmg: 17, thrustDmg: 16, r: 42, height: 200,
    ai: 'anubis', dashTime: 0.6, dashDist: 520, dashSpeed: 1150, dashEvery: 5, sweepR: 185, sweepTime: 0.75, sweepEvery: 5, range: 170, arc: 60, windup: 0.45, cooldown: 1.5, shield: 0.4, glow: '#ffd060' })),
  zs2_34: F(skel, 34, 'Giant Skeleton Brute', 'โครงกระดูกยักษ์', Object.assign({}, elite, { hp: 540, speed: 100, dmg: 25, swingDmg: 17, chargeDmg: 21, r: 48, height: 200,
    ai: 'brute', slamR: 200, slamTime: 0.9, chargeTime: 0.7, chargeSpeed: 740, chargeDist: 580, range: 135, arc: 110, windup: 0.6, cooldown: 1.6, slamEvery: 4, chargeEvery: 7, mass: 9, knockResist: 0.9, glow: '#ff5a4a' })),
  zs2_35: F(skel, 35, 'Skeleton Turban Sorcerer', 'จอมเวทโครงกระดูก', Object.assign({}, elite, { hp: 320, speed: 106, dmg: 15, r: 32, height: 190,
    ai: 'mage', keepDist: 440, orbSpeed: 300, homing: 1.9, castTime: 0.55, cooldown: 2.2, orbColor: '#9ad83a',
    summonId: 'zs2_25', summonEvery: 9, summonCount: 2, summonMax: 6, mass: 4, knockResist: 0.5, ccResist: 0.35, glow: '#9ad83a', glowR: 170 })),
};

// Old foes whose art stands in until the zs2 art is installed (same kind of fighter, close in size)
const STAND_IN = {
  zs2_1: 'ytn_a3', zs2_2: 'ytn_z5', zs2_4: 'ytn_a1', zs2_5: 'ytn_z4', zs2_6: 'ytz2_1', zs2_7: 'ytn_z6', zs2_8: 'ytz2_2', zs2_15: 'ytn_z1',
  zs2_25: 'ytn_z1', zs2_26: 'ytn_z6', zs2_27: 'ytn_z6', zs2_28: 'ytz2_3', zs2_29: 'ytn_z4', zs2_30: 'ytz2_1', zs2_31: 'ytn_z5', zs2_32: 'ytn_z2',
  zs2_33: 'ytn_e1', zs2_34: 'ytn_e3', zs2_35: 'ytn_e4',
};
const OLD = Object.assign({}, YTN_FOES, CH1_FOES);
export function zs2Sprite(id) {
  if (ZS2_ART.has(id)) return { sprite: 'enemies/' + id, walk: 7, walkK: ZS2_WALK_K[id] || 1 };
  const o = OLD[STAND_IN[id]] || {};
  return { sprite: o.sprite || 'enemies/' + STAND_IN[id], walk: o.walk, walkK: o.walkK || 1, height: Math.max(o.height || 0, 0) || undefined };
}
for (const id in ZS2_FOES) {
  const s = zs2Sprite(id), e = ZS2_FOES[id];
  Object.assign(e, { sprite: s.sprite, walk: s.walk, walkK: s.walkK });
  if (ZS2_ART.has(id)) e.height = ZS2_H[id];
  else if (s.height) e.height = Math.round(s.height * (e.elite ? 1 : 1));   // the stand-in keeps its own drawn size
}

// ---- the chapter bosses (user 2026-11-01: "บอสด่านแรกของแค้วนนี้คือเตียวก๊ก แล้วมี เตียวโป้ เตียวเหลีง มาครบ", "บอสที่ 2 เป็นทั้ง 3 มาแจม
// แต่บอสหลักคือ จิวฉอง", "บอสที่ 3 คือ ทุกตัวมาแจม สุดท้ายคือ ซิหลง"): stage 7 = the three Zhang brothers (data/enemies_ch1.js CH1_BOSSES),
// stage 14 = Zhou Cang + the brothers, stage 20 = Xu Huang + everyone (game/chapter2.js BOSS, L.bossFirst / bossHelp). Zhou Cang and
// Xu Huang use the playable heroes' own frames + Milo walk like the Chapter 1 bosses; kits game/bosses_ch1.js addCh1Kits.
const hero = (id) => ({ sprite: 'heroes/' + id, walkPrefix: `anim/${id}/walk_`, walk: 7, walkK: 1, bot: id });
const boss = (id, h, o) => Object.assign(hero(h), { id, biome: 'forest', ai: 'boss', boss: true, mass: 60, knockResist: 1, ccResist: 0.8, blood: '#c0392b', music: 'boss' }, o);
export const ZS2_BOSSES = {
  ch2_zhoucang: boss('ch2_zhoucang', 'zhoucang', { name: 'Zhou Cang', th: 'จิวฉอง', subtitle: 'Black Blade of the Iron Mine', hp: 2900, speed: 128, dmg: 30,
    r: 56, height: 185, keepDist: 160, aura: '#ff8a3a', phase2Sticker: 'THE MINE IS MINE!',
    attacks: { slam: { r: 235, time: 1.0, dmg: 31, wave: { r1: 610, speed: 480, width: 58, dmg: 15 } },
      charge: { time: 0.8, speed: 980, dmg: 26, width: 165 },
      spin: { r: 245, time: 0.85, dmg: 16, hits: 3, gap: 0.28 },
      horn: { summon: [3, 5], pool: ['zs2_2', 'zs2_8', 'zs2_31'], max: 10 } },
    gap: [1.4, 2.2], phase2: { at: 0.5, speedMul: 1.25, gapMul: 0.75 } }),
  ch2_xuhuang: boss('ch2_xuhuang', 'xuhuang', { name: 'Xu Huang', th: 'ซิหลง', subtitle: 'Great Axe in the Green Mist', hp: 3500, speed: 125, dmg: 33,
    r: 58, height: 190, keepDist: 170, aura: '#b8f04a', blood: '#c0392b', phase2Sticker: 'THE AXE FALLS!',
    attacks: { slam: { r: 250, time: 1.0, dmg: 33, wave: { r1: 640, speed: 500, width: 62, dmg: 16 } },
      charge: { time: 0.8, speed: 1000, dmg: 28, width: 170 },
      spin: { r: 255, time: 0.85, dmg: 17, hits: 3, gap: 0.26 },
      horn: { summon: [3, 5], pool: ['zs2_25', 'zs2_27', 'zs2_30'], max: 10 } },
    gap: [1.3, 2.1], phase2: { at: 0.5, speedMul: 1.25, gapMul: 0.72 } }),
};
