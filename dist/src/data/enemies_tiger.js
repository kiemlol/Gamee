// TIGER EVENT foes (user 2026-11-01: "ทำอีเว้นใหม่อีก เป็นบอสเสือ ... ออกแบบบอสเสือและบริวาร 9 ตัว แล้วทำอีเว้นบอสเสือ เอาง่ายๆแบบแพนด้า ของระดับ เลเวล1", "ผ่าน ทำต่อเลย").
// Art assets/src/tiger_foes (make_poses_tgm.py, make_walks_tgm.py, install_tgm.py -> enemies/tgm_N_0..3 + _walk_0..6 for the 9 minions, TGM_SIZE from its install.json). Moves borrow the old AIs
// (enemy_ai.js). Merged into data/enemies.js MARCH_FOES / BOSSES; the boss kit game/bosses_ch1.js KITS.ev_tiger; the event game/qilin_event.js EVENTS.tiger, drops game/panda_event.js.
export const TGM_SIZE = {tgm_1: {height: 109, walkK: 0.972}, tgm_2: {height: 116, walkK: 0.974}, tgm_3: {height: 120, walkK: 0.984}, tgm_4: {height: 128, walkK: 0.931}, tgm_5: {height: 120, walkK: 0.981}, tgm_6: {height: 143, walkK: 0.855}, tgm_7: {height: 155, walkK: 0.749}, tgm_8: {height: 205, walkK: 0.809}, tgm_9: {height: 216, walkK: 0.771}};
const base = { biome: 'march', blood: '#c0392b', death: 'smoke', tigerEv: true };
const elite = { elite: true, mass: 7, knockResist: 0.8, ccResist: 0.45, glowR: 150 };
const F = (n, name, th, o) => { const id = 'tgm_' + n; return Object.assign({}, base, { id, name, th, boss: false, elite: !!o.elite, sprite: 'enemies/' + id, walk: 7 }, o); };
const melee = (o) => Object.assign({ ai: 'chaser', windup: 0.5, range: 110, arc: 100, cooldown: 1.4 }, o);
export const TIGER_FOES = {
  tgm_1: F(1, 'Pouncing Tiger Cub', 'ลูกเสือกระโจน', { hp: 34, speed: 175, dmg: 10, dashDmg: 13, r: 20, height: 120,
    ai: 'knight', comboHits: 1, arc: 110, range: 105, windup: 0.3, comboTime: 0.24, dashTime: 0.5, dashDist: 460, dashSpeed: 1150, cooldown: 1.2, dashEvery: 3 }),
  tgm_2: F(2, 'Young Tiger Spearman', 'พลหอกเสือหนุ่ม', melee({ hp: 56, speed: 125, dmg: 13, r: 24, height: 126, range: 165, arc: 50, windup: 0.5, cooldown: 1.4 })),
  tgm_3: F(3, 'Lynx Archer', 'แมวป่าธนู', { ai: 'archer', keepDist: 420, aimTime: 0.6, cooldown: 2.0, projSpeed: 820, arrowColor: '#f1dfb0', hp: 30, speed: 130, dmg: 12, r: 22, height: 124 }),
  tgm_4: F(4, 'Leopard Assassin', 'เสือดาวมีดคู่', { hp: 42, speed: 168, dmg: 9, dashDmg: 14, r: 21, height: 124,
    ai: 'knight', comboHits: 3, arc: 110, range: 115, windup: 0.3, comboTime: 0.24, dashTime: 0.5, dashDist: 420, dashSpeed: 1150, cooldown: 1.3, dashEvery: 5 }),
  tgm_5: F(5, 'Civet Pot Thrower', 'ชะมดปาหม้อดิน', { hp: 34, speed: 128, dmg: 13, r: 22, height: 124,
    ai: 'fireimp', keepDist: 380, blinkEvery: 999, blinkTime: 0.4, castTime: 0.55, cooldown: 2.6, lobTime: 0.9, lobR: 115, burn: { dps: 5, dur: 3 }, glow: '#ff8a3a', glowR: 80 }),
  tgm_6: F(6, 'Tiger Hammer Warrior', 'เสือค้อนหิน', { hp: 140, speed: 98, dmg: 17, swingDmg: 12, chargeDmg: 16, r: 32, height: 130,
    ai: 'brute', slamR: 140, slamTime: 0.8, chargeTime: 0.6, chargeSpeed: 680, chargeDist: 460, range: 120, arc: 110, windup: 0.55, cooldown: 1.6, slamEvery: 5, chargeEvery: 9, mass: 5, knockResist: 0.6, ccResist: 0.3 }),
  tgm_7: F(7, 'Black Panther Shaman', 'หมอผีเสือดำ', { hp: 42, speed: 110, dmg: 3, r: 22, height: 130,
    ai: 'shaman', keepDist: 420, healR: 240, heal: 12, healEvery: 5, orbSpeed: 290, castTime: 0.5, cooldown: 2.4, glow: '#ff7a5a', glowR: 80 }),
  tgm_8: F(8, 'White Tiger Guard', 'องครักษ์เสือขาว', Object.assign({}, elite, { hp: 520, speed: 105, dmg: 17, sweepDmg: 17, thrustDmg: 16, r: 46, height: 190,
    ai: 'anubis', dashTime: 0.7, dashDist: 440, dashSpeed: 980, dashEvery: 6, sweepR: 185, sweepTime: 0.8, sweepEvery: 5, range: 150, arc: 90, windup: 0.55, cooldown: 1.7, shield: 0.6, glow: '#bfe0ff' })),
  tgm_9: F(9, 'Flame Tiger Berserker', 'เสือไฟขวานใหญ่', Object.assign({}, elite, { hp: 480, speed: 108, dmg: 20, swingDmg: 15, chargeDmg: 18, r: 44, height: 190,
    ai: 'brute', slamR: 190, slamTime: 0.9, chargeTime: 0.7, chargeSpeed: 720, chargeDist: 540, range: 150, arc: 110, windup: 0.6, cooldown: 1.7, slamEvery: 5, chargeEvery: 8, glow: '#ff7a3a' })),
};
for (const id in TGM_SIZE) Object.assign(TIGER_FOES[id], TGM_SIZE[id]);
export const TIGER_BOSSES = {
  ev_tiger: { id: 'ev_tiger', name: 'Baihu the White Tiger Warlord', th: 'ไป๋หู่ ขุนพลเสือขาว', subtitle: 'Lord of the Mountain Clan', biome: 'forest', ai: 'boss', boss: true, tigerEv: true,
    hp: 1300, speed: 120, dmg: 20, r: 70, height: 300, sprite: 'bosses/white_tiger', mass: 70, knockResist: 1, ccResist: 0.75, keepDist: 170, aura: '#bfe6ff', blood: '#f0f4ff', music: 'boss',
    phase2Sticker: 'TIGER RAGE!', gap: [1.6, 2.4], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 },
    // (user 2026-11-01: "บอสเสือตัวนี้ไม่เอา ไปเอาเสือบอสเวิดมาแทน ตัวนี้ลบไป"): the World Boss white tiger's art and moves, softer numbers, his roar calls the tiger army
    attacks: { claws: { n: 3, dist: 520, speed: 1300, time: 0.6, width: 120, dmg: 14 }, sweep: { arc: 180, r: 270, time: 0.85, dmg: 24 }, waves: { n: 3, spread: 0.6, time: 0.75, speed: 680, len: 900, dmg: 12 },
      roar: { summon: 3, pool: ['tgm_1', 'tgm_2', 'tgm_3', 'tgm_4'], max: 5, cd: 16 } } },
};
export const TIGER_POOL = ['tgm_1', 'tgm_2', 'tgm_1', 'tgm_3', 'tgm_4', 'tgm_5', 'tgm_2', 'tgm_6', 'tgm_7'];
