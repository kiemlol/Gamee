// PANDA EVENT foes (user 2026-11-01: "ออกแบบอีเว้น เอาเป็นบอสแพนด้า อยากให้ ออกแบบบริวารมันด้วยสัก 9 แบบ", "เริ่มวาดเลย", "ผ่าน ทำท่าต่อ", "ทำต่อเลย").
// Art assets/src/panda_foes (designs, make_poses_pdm.py, make_walks_pdm.py, install_pdm.py -> enemies/pdm_N_0..3 + _walk_0..6; PDM_SIZE from its
// install.json). Moves borrow the old AIs (enemy_ai.js). The boss = the old panda sage art with a Milo walk (bosses/panda_sage_walk_0..6), its kit
// game/bosses_ch1.js KITS.ev_panda + the attack numbers merged in data/enemies.js. Merged into data/enemies.js MARCH_FOES / BOSSES; the event:
// game/qilin_event.js EVENTS.panda, the drops game/panda_event.js.
export const PDM_SIZE = {pdm_1: {height: 109, walkK: 0.972}, pdm_2: {height: 116, walkK: 0.971}, pdm_3: {height: 120, walkK: 0.968}, pdm_4: {height: 120, walkK: 0.978}, pdm_5: {height: 126, walkK: 0.935}, pdm_6: {height: 152, walkK: 0.812}, pdm_7: {height: 159, walkK: 0.742}, pdm_8: {height: 211, walkK: 0.789}, pdm_9: {height: 170, walkK: 0.968}};   // assets/src/panda_foes/install.json
const base = { biome: 'march', blood: '#c0392b', death: 'smoke', panda: true };
const elite = { elite: true, mass: 7, knockResist: 0.8, ccResist: 0.45, glowR: 150 };
const F = (n, name, th, o) => { const id = 'pdm_' + n; return Object.assign({}, base, { id, name, th, boss: false, elite: !!o.elite, sprite: 'enemies/' + id, walk: 7 }, o); };
const melee = (o) => Object.assign({ ai: 'chaser', windup: 0.5, range: 110, arc: 100, cooldown: 1.4 }, o);
const archer = (o) => Object.assign({ ai: 'archer', keepDist: 420, aimTime: 0.6, cooldown: 2.0, projSpeed: 760, arrowColor: '#b8f07a' }, o);
export const PANDA_FOES = {
  pdm_1: F(1, 'Rolling Panda Cub', 'แพนด้าน้อยกลิ้ง', { hp: 34, speed: 175, dmg: 10, dashDmg: 13, r: 20, height: 120,
    ai: 'knight', comboHits: 1, arc: 110, range: 105, windup: 0.3, comboTime: 0.24, dashTime: 0.5, dashDist: 460, dashSpeed: 1150, cooldown: 1.2, dashEvery: 3 }),
  pdm_2: F(2, 'Panda Novice', 'แพนด้าเณรไม้เท้าไผ่', melee({ hp: 56, speed: 125, dmg: 13, r: 24, height: 126, range: 165, arc: 50, windup: 0.5, cooldown: 1.4 })),
  pdm_3: F(3, 'Red Panda Dart Hunter', 'แพนด้าแดงเป่าลูกดอก', archer({ hp: 30, speed: 130, dmg: 12, r: 22, height: 124, aimTime: 0.6, cooldown: 2.0, projSpeed: 880 })),
  pdm_4: F(4, 'Red Panda Teapot Thrower', 'แพนด้าแดงปาหม้อชา', { hp: 34, speed: 128, dmg: 13, r: 22, height: 124,
    ai: 'fireimp', keepDist: 380, blinkEvery: 999, blinkTime: 0.4, castTime: 0.55, cooldown: 2.6, lobTime: 0.9, lobR: 115, burn: { dps: 5, dur: 3 }, glow: '#ff8a3a', glowR: 80 }),
  pdm_5: F(5, 'Golden Monkey Thief', 'ลิงทองนักล้วง', { hp: 42, speed: 168, dmg: 9, dashDmg: 14, r: 21, height: 124,
    ai: 'knight', comboHits: 3, arc: 110, range: 115, windup: 0.3, comboTime: 0.24, dashTime: 0.5, dashDist: 420, dashSpeed: 1150, cooldown: 1.3, dashEvery: 5 }),
  pdm_6: F(6, 'Panda Wok Cook', 'แพนด้าพ่อครัวกระทะเหล็ก', { hp: 140, speed: 98, dmg: 17, swingDmg: 12, chargeDmg: 16, r: 32, height: 130,
    ai: 'brute', slamR: 140, slamTime: 0.8, chargeTime: 0.6, chargeSpeed: 680, chargeDist: 460, range: 120, arc: 110, windup: 0.55, cooldown: 1.6, slamEvery: 5, chargeEvery: 9, mass: 5, knockResist: 0.6, ccResist: 0.3 }),
  pdm_7: F(7, 'Panda Herbalist', 'แพนด้าหมอยาน้ำเต้า', { hp: 42, speed: 110, dmg: 3, r: 22, height: 130,
    ai: 'shaman', keepDist: 420, healR: 240, heal: 12, healEvery: 5, orbSpeed: 290, castTime: 0.5, cooldown: 2.4, glow: '#9ae08a', glowR: 80 }),
  pdm_8: F(8, 'Pot-Lid Big Brother', 'พี่ใหญ่โล่ฝาหม้อ', Object.assign({}, elite, { hp: 520, speed: 105, dmg: 17, sweepDmg: 17, thrustDmg: 16, r: 46, height: 190,
    ai: 'anubis', dashTime: 0.7, dashDist: 440, dashSpeed: 980, dashEvery: 6, sweepR: 185, sweepTime: 0.8, sweepEvery: 5, range: 150, arc: 90, windup: 0.55, cooldown: 1.7, shield: 0.6, glow: '#ffb060' })),
  pdm_9: F(9, 'Drunken Fist Panda', 'แพนด้าเมาหมัดเหล้า', Object.assign({}, elite, { hp: 430, speed: 135, dmg: 16, dashDmg: 22, r: 40, height: 185,
    ai: 'knight', comboHits: 4, arc: 130, range: 140, windup: 0.4, comboTime: 0.3, dashTime: 0.6, dashDist: 560, dashSpeed: 1200, cooldown: 1.5, dashEvery: 5, glow: '#ff9a5a' })),
};
for (const id in PDM_SIZE) Object.assign(PANDA_FOES[id], PDM_SIZE[id]);
export const PANDA_BOSSES = {
  ev_panda: { id: 'ev_panda', name: 'Bamboro the Panda Master', th: 'ปรมาจารย์แพนด้า บัมโบโร่', subtitle: 'Master of Mount Emei', biome: 'forest', ai: 'boss', boss: true, panda: true,
    hp: 1300, speed: 115, dmg: 20, r: 62, height: 250, sprite: 'bosses/panda_sage', walk: 7, walkK: 0.9, mass: 70, knockResist: 1, ccResist: 0.75, keepDist: 200, aura: '#9ae08a', blood: '#c0392b', music: 'boss',
    phase2Sticker: 'BAMBOO FURY!', gap: [1.6, 2.4], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.75 } },
};
export const PANDA_POOL = ['pdm_1', 'pdm_2', 'pdm_1', 'pdm_3', 'pdm_5', 'pdm_4', 'pdm_2', 'pdm_6', 'pdm_7'];
export const PANDA_ELITES = ['pdm_8', 'pdm_9'];
