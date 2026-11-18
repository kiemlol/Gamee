// WILD BEASTS (approved 2026-10-30, assets/src/wild_beasts/wild_beasts_v1.png): 8 natural wild animals - no flames, clouds or armour.
// Art assets/src/wild_beasts (enemies/<id>_0..3 = idle, run, wind-up, strike, <id>_walk_0..6). Built like the qilin minions
// (data/enemies_qilin.js): the boar / buffalo charge, the wolf / leopard are fast pouncers, the bear / panda are tanky, the stag is light.
// Merged into data/enemies.js MARCH_FOES / ALL_ENEMIES; not in any spawn pool yet (Explore wires them itself).
const scale = { biome: 'march', death: 'smoke', wild: true };
const chaser = (o) => Object.assign({ ai: 'chaser', windup: 0.38, range: 85, arc: 90, cooldown: 1.05 }, o);
const hound = (o) => Object.assign({ ai: 'hound', pounceTime: 0.5, pounceDist: 420, pounceSpeed: 1100, pounceEvery: 3.0, windup: 0.4, range: 72, arc: 100, cooldown: 1.2 }, o);
const brute = (o) => Object.assign({ ai: 'brute', elite: true, slamR: 150, slamTime: 0.85, chargeTime: 0.65, chargeSpeed: 700, chargeDist: 480, range: 105, arc: 110,
  windup: 0.55, cooldown: 1.6, slamEvery: 6, chargeEvery: 6, mass: 6, knockResist: 0.7, ccResist: 0.35 }, o);
const F = (id, name, th, o) => Object.assign({}, scale, { id, name, th }, o);
export const WILD_FOES = {
  wb_boar:    F('wb_boar', 'Wild Boar', 'หมูป่า', brute({ hp: 150, speed: 125, dmg: 16, swingDmg: 11, chargeDmg: 20, r: 38, height: 112, chargeEvery: 4, slamEvery: 10, blood: '#c0392b' })),
  wb_tiger:   F('wb_tiger', 'Tiger', 'เสือ', hound({ hp: 60, speed: 235, dmg: 14, r: 28, height: 104, blood: '#c0392b' })),
  wb_panda:   F('wb_panda', 'Wild Panda', 'แพนด้า', brute({ hp: 210, speed: 95, dmg: 17, swingDmg: 13, chargeDmg: 15, r: 42, height: 116, slamEvery: 5, chargeEvery: 9, mass: 7, knockResist: 0.8, blood: '#c0392b' })),
  wb_wolf:    F('wb_wolf', 'Grey Wolf', 'หมาป่าเทา', hound({ hp: 46, speed: 245, dmg: 11, r: 26, height: 100, pounceEvery: 2.6, blood: '#c0392b' })),
  wb_bear:    F('wb_bear', 'Black Bear', 'หมีดำ', brute({ hp: 240, speed: 90, dmg: 19, swingDmg: 14, chargeDmg: 16, r: 44, height: 120, slamEvery: 5, chargeEvery: 9, mass: 8, knockResist: 0.85, blood: '#c0392b' })),
  wb_leopard: F('wb_leopard', 'Leopard', 'เสือดาว', hound({ hp: 48, speed: 255, dmg: 12, r: 26, height: 100, pounceEvery: 2.4, cooldown: 1.0, blood: '#c0392b' })),
  wb_buffalo: F('wb_buffalo', 'Wild Buffalo', 'ควายป่า', brute({ hp: 200, speed: 110, dmg: 18, swingDmg: 12, chargeDmg: 22, r: 42, height: 120, chargeEvery: 4, slamEvery: 10, mass: 8, knockResist: 0.8, blood: '#c0392b' })),
  wb_stag:    F('wb_stag', 'Spotted Stag', 'กวางดาว', chaser({ hp: 36, speed: 220, dmg: 10, r: 24, height: 108, range: 95, blood: '#c0392b' })),
};
export const WILD_IDS = Object.keys(WILD_FOES);
for (const k in WILD_FOES) { const e = WILD_FOES[k]; e.sprite = 'enemies/' + k; e.boss = false; e.elite = !!e.elite; }
// 5 ALPHA beasts (bosses, approved 2026-10-30, assets/src/wild_beasts/wild_beasts_alpha_v2.png - its 6th, the buffalo, was rejected):
// boss size like the baby qilin (ql_*), NO elements - kit game/bosses_ch1.js addWildKit: CHARGE, MAUL (ground slam) and a ROAR that
// calls 2-3 normal wild beasts (attacks.horn pool). Registered into data/enemies.js BOSSES.
const alpha = (id, name, th, subtitle, sticker, pool, o) => Object.assign({ id, name, th, subtitle, biome: 'march', death: 'smoke', wild: true, alpha: true,
  sprite: 'enemies/' + id, ai: 'boss', boss: true, elite: false, hp: 2200, speed: 140, dmg: 26, r: 66, height: 230, mass: 60, knockResist: 1, ccResist: 0.75,
  keepDist: 170, aura: '#c8a070', blood: '#c0392b', phase2Sticker: sticker,
  attacks: { slam: { r: 220, time: 0.95, dmg: 28, wave: { r1: 560, speed: 460, width: 54, dmg: 13 } }, charge: { time: 0.75, speed: 1000, dmg: 24, width: 150 },
    horn: { summon: [2, 3], pool, max: 7 } },
  gap: [1.4, 2.3], phase2: { at: 0.5, speedMul: 1.2, gapMul: 0.75 }, music: 'boss' }, o);
export const WILD_ALPHAS = {
  wa_boar:    alpha('wa_boar', 'Ironfang Boar Lord', 'พญาหมูป่าเขี้ยวเหล็ก', 'Lord of the Thorn Thicket', 'IRON TUSKS!', ['wb_boar', 'wb_boar', 'wb_wolf'],
    { hp: 2400, speed: 135, attacks: { slam: { r: 210, time: 0.95, dmg: 26, wave: { r1: 520, speed: 440, width: 54, dmg: 12 } }, charge: { time: 0.85, speed: 1080, dmg: 30, width: 170 }, horn: { summon: [2, 3], pool: ['wb_boar', 'wb_boar', 'wb_wolf'], max: 7 } } }),
  wa_tiger:   alpha('wa_tiger', 'Scarface Tiger King', 'ราชาเสือแผลขาว', 'King of the Bamboo Ridge', 'THE KING ROARS!', ['wb_tiger', 'wb_leopard', 'wb_wolf'], { hp: 2200, speed: 160, dmg: 28 }),
  wa_wolf:    alpha('wa_wolf', 'Pack-Leader Wolf', 'หมาป่าจ่าฝูง', 'Alpha of the Grey Pack', 'THE PACK HUNTS!', ['wb_wolf', 'wb_wolf', 'wb_wolf'],
    { hp: 1900, speed: 175, dmg: 24, r: 60, height: 220, gap: [1.2, 2.0], attacks: { slam: { r: 190, time: 0.8, dmg: 22, wave: { r1: 480, speed: 480, width: 48, dmg: 11 } }, charge: { time: 0.65, speed: 1150, dmg: 22, width: 140 }, horn: { summon: [2, 3], pool: ['wb_wolf', 'wb_wolf', 'wb_wolf'], max: 8 } } }),
  wa_bear:    alpha('wa_bear', 'Mountain Chief Bear', 'หมีหัวหน้าภูเขา', 'Chief of the High Peaks', 'MOUNTAIN FURY!', ['wb_bear', 'wb_panda', 'wb_boar'],
    { hp: 2800, speed: 120, dmg: 30, r: 72, height: 240, attacks: { slam: { r: 250, time: 1.05, dmg: 34, wave: { r1: 640, speed: 440, width: 62, dmg: 16 } }, charge: { time: 0.8, speed: 900, dmg: 26, width: 170 }, horn: { summon: [2, 3], pool: ['wb_bear', 'wb_panda', 'wb_boar'], max: 6 } } }),
  wa_panther: alpha('wa_panther', 'Shadow Panther', 'เสือดำเงา', 'Hunter of the Night Forest', 'FROM THE SHADOWS!', ['wb_leopard', 'wb_leopard', 'wb_tiger'],
    { hp: 1900, speed: 180, dmg: 26, r: 60, height: 220, gap: [1.1, 1.9], attacks: { slam: { r: 190, time: 0.8, dmg: 22, wave: { r1: 480, speed: 480, width: 48, dmg: 11 } }, charge: { time: 0.6, speed: 1200, dmg: 26, width: 140 }, horn: { summon: [2, 3], pool: ['wb_leopard', 'wb_leopard', 'wb_tiger'], max: 7 } } }),
};
export const WILD_ALPHA_IDS = Object.keys(WILD_ALPHAS);
// walkK = H(walk_0) / H(idle) from assets/src/wild_beasts/install.py
export const WILD_WALK_K = { wb_boar: 1.0, wb_tiger: 0.977, wb_panda: 0.993, wb_wolf: 0.937, wb_bear: 0.967, wb_leopard: 0.967, wb_buffalo: 0.89, wb_stag: 1.0,
  wa_boar: 0.927, wa_tiger: 0.947, wa_wolf: 0.87, wa_bear: 0.89, wa_panther: 0.954 };
for (const k in WILD_WALK_K) Object.assign(WILD_FOES[k] || WILD_ALPHAS[k], { walk: 7, walkK: WILD_WALK_K[k] });
