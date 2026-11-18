// CHAPTER 1 enemies (user 2026-10-25: the 30-stage Yellow Turban chapter, docs/chapter1/chapter1_plan.md). Merged into
// data/enemies.js ALL_ENEMIES. Hero-art enemies use the playable hero's own frames (heroes/<id>_0..3 = idle, run, wind-up,
// strike) and its Milo walk (anim/<id>/walk_0..6, walkPrefix); `bot` = the hero id, so a captured one joins as that hero
// (data/heroes.js captiveHeroOf).
//   CH1_BOSSES     stage 10 Zhang Liang (archer), stage 20 Zhang Bao (great sword), stage 30 Zhang Jiao (lightning) - x1.6 hero size,
//                  kits game/bosses_ch1.js
//   CH1_CHAMPIONS  the duel generals of the boss stages, one picked at random (user: "c101 c139 c140 c143") - x1.2 hero size
//   CH1_FOES       the 5 plague-infected bandits (green-purple blobs, assets/src/yt_zombie2_m), stage 11 on
const hero = (id) => ({ sprite: 'heroes/' + id, walkPrefix: `anim/${id}/walk_`, walk: 7, walkK: 1, bot: id });

export const CH1_BOSSES = {
  ch1_zhangliang: Object.assign(hero('zhangliang'), {
    id: 'ch1_zhangliang', name: 'Zhang Liang', th: 'เตียวเหลียง', subtitle: 'General of Men', biome: 'forest', hp: 1700, speed: 135, dmg: 24,
    r: 50, height: 177, ai: 'boss', boss: true, mass: 50, knockResist: 1, ccResist: 0.75, keepDist: 420, aura: '#ffd23f', blood: '#c0392b',
    phase2Sticker: 'YIN-YANG ARROW STORM!',
    attacks: {
      volley: { n: 5, spread: 0.7, time: 0.6, speed: 820, len: 950, dmg: 12 },
      embers: { count: [5, 7], r: 95, time: 1.1, dmg: 14, burn: { dps: 3, dur: 2 } },
      horn: { summon: [2, 4], pool: ['yt_archer', 'yt_archer', 'yt_spear'], max: 8 },
    },
    gap: [1.6, 2.5], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.78 }, music: 'boss',
  }),
  ch1_zhangbao: Object.assign(hero('zhangbao'), {
    id: 'ch1_zhangbao', name: 'Zhang Bao', th: 'เตียวโป้', subtitle: 'General of Earth', biome: 'forest', hp: 2000, speed: 128, dmg: 28,
    r: 56, height: 185, ai: 'boss',   /* was 168 (user 2026-10-30: a little bigger) */ boss: true, mass: 60, knockResist: 1, ccResist: 0.75, keepDist: 160, aura: '#ff8a3a', blood: '#c0392b',
    phase2Sticker: 'SWORD STORM!',
    attacks: {
      slam: { r: 230, time: 1.0, dmg: 30, wave: { r1: 600, speed: 470, width: 56, dmg: 14 } },
      charge: { time: 0.8, speed: 960, dmg: 24, width: 160 },
      spin: { r: 240, time: 0.85, dmg: 15, hits: 3, gap: 0.28 },
      horn: { summon: [3, 5], pool: ['yt_greatsword', 'yt_spear', 'ytz2_1'], max: 9 },
    },
    gap: [1.4, 2.3], phase2: { at: 0.5, speedMul: 1.25, gapMul: 0.75 }, music: 'boss',
  }),
  ch1_zhangjiao: Object.assign(hero('zhangjiao'), {
    id: 'ch1_zhangjiao', name: 'Zhang Jiao', th: 'เตียวก๊ก', subtitle: 'Great Teacher of the Way of Peace', biome: 'forest', hp: 4600, speed: 120, dmg: 56,   /* HP and damage x2, user 2026-11-05 */
    r: 54, height: 168, ai: 'boss', boss: true, mass: 60, knockResist: 1, ccResist: 0.8, keepDist: 320, aura: '#ffe45a', blood: '#c0392b',
    phase2Sticker: 'THE YELLOW SKY HAS COME!',
    attacks: {
      lightning: { count: [5, 7], r: 100, time: 1.1, dmg: 36, stun: 0.35 },
      orbs: { n: 3, speed: 260, dmg: 28, life: 5, homing: 1.6, chain: 2, chainR: 300, chainDmg: 16 },
      horn: { summon: [3, 5], pool: ['ytz2_1', 'ytz2_2', 'yt_priest'], max: 10 },
    },
    gap: [1.5, 2.4], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 }, music: 'boss',
  }),
};

const champ = { biome: 'march', elite: true, champion: true, mass: 8, knockResist: 0.85, ccResist: 0.5, blood: '#c0392b', death: 'smoke', glowR: 140 };
export const CH1_CHAMPIONS = {
  duel_liaohua: Object.assign(hero('liaohua'), champ, {   // C101 Liao Hua: poison-bow archer
    id: 'duel_liaohua', name: 'Liao Hua', th: 'เลียวฮัว', hp: 300, speed: 135, dmg: 12, r: 26, height: 136,
    ai: 'archer', keepDist: 380, aimTime: 0.5, cooldown: 1.3, projSpeed: 760, arrowColor: '#b8f07a', glow: '#b8f07a',
  }),
  duel_guanhai: Object.assign(hero('guanhai'), champ, {   // C139 Guan Hai: Yellow Turban captain, dao combo + dash
    id: 'duel_guanhai', name: 'Guan Hai', th: 'กวนไฮ', hp: 330, speed: 128, dmg: 12, dashDmg: 17, r: 28, height: 120,
    ai: 'knight', comboHits: 3, arc: 120, range: 140, windup: 0.5, comboTime: 0.36, dashTime: 0.65, dashDist: 460, dashSpeed: 1100,
    cooldown: 1.6, dashEvery: 5, glow: '#ff8a3a',
  }),
  duel_heyi: Object.assign(hero('heyi'), champ, {   // C140 He Yi: sword + shield, blocks shots from the front
    id: 'duel_heyi', name: 'He Yi', th: 'โฮงี', hp: 360, speed: 118, dmg: 12, sweepDmg: 12, thrustDmg: 11, r: 28, height: 121,
    ai: 'anubis', dashTime: 0.6, dashDist: 380, dashSpeed: 950, dashEvery: 7, sweepR: 140, sweepTime: 0.6, sweepEvery: 6,
    range: 115, arc: 90, windup: 0.5, cooldown: 1.5, shield: 0.5, glow: '#e0c060',
  }),
  duel_dengmao: Object.assign(hero('dengmao'), champ, {   // C143 Deng Mao: Yellow Turban archer
    id: 'duel_dengmao', name: 'Deng Mao', th: 'เต่งเม่า', hp: 280, speed: 135, dmg: 11, r: 26, height: 120,
    ai: 'archer', keepDist: 400, aimTime: 0.5, cooldown: 1.2, projSpeed: 740, arrowColor: '#f1dfb0', glow: '#ffd060',
  }),
};
export const CH1_DUEL_POOL = Object.keys(CH1_CHAMPIONS);

// Infected bandits: the bandits who ate the dead (Chapter 1 story, stage 11 on). Art assets/src/yt_zombie2_m (enemies/ytz2_N_*).
const goo = { biome: 'march', blood: '#9ad83a', death: 'goo', glow: '#b8f04a', glowR: 90 };
export const CH1_FOES = {
  ytz2_1: Object.assign({}, goo, { id: 'ytz2_1', name: 'Infected Swordsman', th: 'โจรติดเชื้อดาบ', hp: 46, speed: 140, dmg: 11, r: 22, height: 119,
    ai: 'chaser', windup: 0.5, range: 100, arc: 90, cooldown: 1.3 }),
  ytz2_2: Object.assign({}, goo, { id: 'ytz2_2', name: 'Infected Spearman', th: 'โจรติดเชื้อหอก', hp: 50, speed: 135, dmg: 12, r: 24, height: 137,
    ai: 'chaser', windup: 0.5, range: 110, arc: 60, cooldown: 1.3 }),
  ytz2_3: Object.assign({}, goo, { id: 'ytz2_3', name: 'Spore Bomber', th: 'โจรติดเชื้อระเบิดสปอร์', hp: 34, speed: 135, dmg: 12, r: 22, height: 119,
    ai: 'fireimp', keepDist: 380, blinkEvery: 999, blinkTime: 0.4, castTime: 0.55, cooldown: 2.8, lobTime: 0.95, lobR: 110, burn: { dps: 4, dur: 3 } }),
  ytz2_4: Object.assign({}, goo, { id: 'ytz2_4', name: 'Blob-Arm Brute', th: 'ยักษ์แขนก้อนติดเชื้อ', hp: 280, speed: 100, dmg: 24, swingDmg: 15, chargeDmg: 19,
    r: 42, height: 166, ai: 'brute', elite: true, slamR: 180, slamTime: 0.9, chargeTime: 0.7, chargeSpeed: 720, chargeDist: 560, range: 125, arc: 110,
    windup: 0.6, cooldown: 1.6, slamEvery: 5, chargeEvery: 7, mass: 6, knockResist: 0.75, ccResist: 0.4, glowR: 140 }),
  ytz2_5: Object.assign({}, goo, { id: 'ytz2_5', name: 'Slime Bandit', th: 'โจรร่างสไลม์', hp: 95, speed: 110, dmg: 13, r: 30, height: 122,
    ai: 'chaser', windup: 0.55, range: 105, arc: 110, cooldown: 1.4, mass: 4, knockResist: 0.5 }),
};
// Zombie BEASTS (user 2026-10-25: "ทำพวกสัตว์ซอมบี้ด้วยเช่นหมาป่า หมู่ป่า เสือ"): animals that ate the plague dead. Art assets/src/yt_zombie_beasts.
Object.assign(CH1_FOES, {
  ytzb_1: Object.assign({}, goo, { id: 'ytzb_1', name: 'Zombie Wolf', th: 'หมาป่าซอมบี้', hp: 40, speed: 195, dmg: 10, r: 26, height: 95,
    ai: 'chaser', windup: 0.35, range: 90, arc: 80, cooldown: 1.0 }),
  ytzb_2: Object.assign({}, goo, { id: 'ytzb_2', name: 'Zombie Boar', th: 'หมูป่าซอมบี้', hp: 130, speed: 120, dmg: 18, swingDmg: 12, chargeDmg: 20,
    r: 38, height: 115, ai: 'brute', slamR: 140, slamTime: 0.8, chargeTime: 0.6, chargeSpeed: 820, chargeDist: 600, range: 100, arc: 100,
    windup: 0.5, cooldown: 1.5, slamEvery: 9, chargeEvery: 4, mass: 5, knockResist: 0.6, ccResist: 0.3 }),
  ytzb_3: Object.assign({}, goo, { id: 'ytzb_3', name: 'Zombie Tiger', th: 'เสือซอมบี้', hp: 300, speed: 150, dmg: 14, dashDmg: 20, r: 40, height: 135,
    ai: 'knight', elite: true, comboHits: 3, arc: 120, range: 130, windup: 0.4, comboTime: 0.3, dashTime: 0.55, dashDist: 520, dashSpeed: 1250,
    cooldown: 1.5, dashEvery: 5, mass: 6, knockResist: 0.7, ccResist: 0.4, glowR: 150 }),
});
for (const k in CH1_FOES) { const e = CH1_FOES[k]; e.sprite = 'enemies/' + k; e.boss = false; e.elite = !!e.elite; }
// Milo-rule 7-frame walks (assets/src/yt_zombie2_m/make_walks_ytz2.py): walkK = H(walk_0) / H(idle)
const CH1_WALK_K = {'ytz2_1': 0.997, 'ytz2_2': 1.0, 'ytz2_3': 0.977, 'ytz2_4': 1.0, 'ytz2_5': 0.99};
for (const k in CH1_WALK_K) Object.assign(CH1_FOES[k], { walk: 7, walkK: CH1_WALK_K[k] });
for (const k of ['ytzb_1', 'ytzb_2', 'ytzb_3']) Object.assign(CH1_FOES[k], { walk: 7, walkK: 1 });   // beast walks: own cut, scaled to the idle height
for (const k in CH1_CHAMPIONS) { const e = CH1_CHAMPIONS[k]; e.boss = false; }
