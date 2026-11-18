// WATER CLAN foes of the fish boss (user 2026-11-02: "ทำบริวาร บอสปลา 9 ตัว", "ไม่ยืนเหมือนคน ลอยๆแทน", "ตัว 3 เอาออก", "ให้พวกบริวาร ปล่อยสกิลได้บ้าง รวมถึงบอส ปล่อยสกิลธาตุน้ำสุดโหด แบบน้ำจับขัง นานๆ").
// Art assets/src/fish_boss (make_poses_ffn.py, install_ffn.py -> enemies/ffn_N_0..3 + _walk_0..6; numbers keep their design: there is no ffn_3). They float (flying + hover) with the AI 'fish' (game/enemy_fish.js): a base AI + one water skill.
// The boss ev_koi = the old Lotus Koi Empress + the WATER PRISON (KITS.ev_koi in game/bosses_ch1.js). Merged into data/enemies.js; the event game/qilin_event.js EVENTS.fish, levels fe<n> in game/march.js, drops game/panda_event.js.
export const FFN_SIZE = {ffn_1: {height: 87, walkK: 0.959}, ffn_2: {height: 95, walkK: 0.915}, ffn_4: {height: 83, walkK: 0.99}, ffn_5: {height: 89, walkK: 1.02}, ffn_6: {height: 106, walkK: 0.855}, ffn_7: {height: 108, walkK: 0.836}, ffn_8: {height: 142, walkK: 0.996}, ffn_9: {height: 161, walkK: 0.857}};
const F = (n, name, th, o) => { const id = 'ffn_' + n; return Object.assign({ id, name, th, boss: false, elite: false, sprite: 'enemies/' + id, walk: 7, biome: 'march', blood: '#7fd8ff', death: 'smoke', fishEv: true, flying: true, hover: 46, ai: 'fish' }, o); };
const diver = (o) => Object.assign({ fishBase: 'harpy', diveTime: 0.6, diveDist: 460, diveSpeed: 950, diveEvery: 4, windup: 0.42, range: 70, arc: 110, cooldown: 1.4 }, o);
const elite = { elite: true, mass: 7, knockResist: 0.8, ccResist: 0.45, glowR: 150 };
export const FISH_FOES = {
  ffn_1: F(1, 'Goldfish Fry', 'ลูกปลาทองลอยน้ำ', diver({ hp: 32, speed: 190, dmg: 10, clawDmg: 7, r: 20, height: 90, skill: { id: 'spray', cd: 6 } })),
  ffn_2: F(2, 'Puffer Spirit', 'ปลาปักเป้าลม', diver({ hp: 58, speed: 120, dmg: 12, clawDmg: 9, r: 26, height: 96, diveEvery: 6, skill: { id: 'spikes', cd: 7, n: 8, reach: 460 } })),
  ffn_4: F(4, 'Spirit Shrimp', 'กุ้งวิญญาณน้ำ', diver({ hp: 38, speed: 180, dmg: 13, clawDmg: 8, r: 22, height: 90, skill: { id: 'jet', cd: 6, len: 520, time: 0.65 } })),
  ffn_5: F(5, 'Lotus Turtle', 'เต่าบัวลอยน้ำ', diver({ hp: 130, speed: 96, dmg: 14, clawDmg: 11, r: 30, height: 100, mass: 5, knockResist: 0.6, ccResist: 0.3, diveEvery: 7, skill: { id: 'wave', cd: 7, r: 175, time: 0.8, reach: 240 } })),
  ffn_6: F(6, 'Bubble Seahorse', 'ม้าน้ำพ่นฟอง', { fishBase: 'archer', keepDist: 430, aimTime: 0.65, cooldown: 2.4, projSpeed: 700, arrowColor: '#8fe6ff', hp: 30, speed: 124, dmg: 11, r: 22, height: 96, skill: { id: 'bubble', cd: 5, reach: 760 } }),
  ffn_7: F(7, 'Lotus Jellyfish', 'แมงกะพรุนบัว', { fishBase: 'shaman', keepDist: 430, healR: 240, heal: 11, healEvery: 5, orbSpeed: 280, castTime: 0.5, cooldown: 2.6, hp: 42, speed: 104, dmg: 6, r: 24, height: 100, glow: '#ff9ac8', glowR: 80, skill: { id: 'sting', cd: 8, r: 130, time: 0.9, stun: 0.8, reach: 700 } }),
  ffn_8: F(8, 'Giant Catfish', 'ปลาดุกยักษ์', diver(Object.assign({}, elite, { hp: 500, speed: 100, dmg: 18, clawDmg: 14, r: 44, height: 150, hover: 52, diveEvery: 7, glow: '#6fb8ff', skill: { id: 'whirl', cd: 9, r: 210, time: 0.9, life: 3.2, dps: 8, pull: 170, reach: 700 } }))),
  ffn_9: F(9, 'Lotus Manta', 'กระเบนบึงบัว', diver(Object.assign({}, elite, { hp: 460, speed: 115, dmg: 17, clawDmg: 13, r: 44, height: 150, hover: 60, diveEvery: 5, glow: '#7fe0c8', skill: { id: 'trap', cd: 12, time: 0.9, hold: 2.5, pct: 0.03, label: 'กับดักน้ำ!', reach: 760 } }))),
};
for (const id in FFN_SIZE) Object.assign(FISH_FOES[id], FFN_SIZE[id]);
export const FISH_POOL = ['ffn_1', 'ffn_4', 'ffn_1', 'ffn_6', 'ffn_2', 'ffn_5', 'ffn_4', 'ffn_7'];
export const FISH_ELITES = ['ffn_8', 'ffn_9'];
/** The event boss: the old koi empress (art, rig, moves) with softer numbers + the prison. */
export const fishBoss = (koi) => ({ ev_koi: Object.assign({}, koi, { id: 'ev_koi', name: 'Rinnari the Lotus Koi Empress', th: 'จักรพรรดินีปลาคาร์ปบัว', subtitle: 'Queen of the Lotus Bog', biome: 'forest', fishEv: true, hp: 1300, speed: 115, dmg: 20, phase2Sticker: 'KOI DRAGON!',
  attacks: Object.assign({}, koi.attacks, { prison: { n: 2, r: 115, cast: 0.8, time: 1.0, hold: 6, pct: 0.05, cd: 15, label: 'คุกน้ำ!' } }) }) });
