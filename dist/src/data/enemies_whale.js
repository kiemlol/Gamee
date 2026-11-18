// CLOUD WHALE foes (user 2026-11-03: "ทำบริวารบอสปลาวาฬ", "ทำอีเว้นเลย", "ให้ออกแบบ บริวารและบอสมีสกิลหลากหลาย ปล่อยสายฟ้าปล่อยน้ำ").
// Art assets/src/whale_boss (make_poses_wfn.py, install_wfn.py -> enemies/wfn_N_0..3 + _walk_0..6). They float with the AI 'fish' (game/enemy_fish.js): a base AI + def.skills taken in turn, one water and one lightning move each (game/enemy_whale.js).
// The boss ev_whale = Nimbulo the Cloud Whale + three storm moves (KITS.ev_whale in game/bosses_ch1.js). Merged into data/enemies.js; the event game/qilin_event.js EVENTS.whale, levels we<n> in game/march.js, drops game/panda_event.js.
export const WFN_SIZE = {wfn_1: {height: 92, walkK: 1.029}, wfn_2: {height: 90, walkK: 0.972}, wfn_3: {height: 104, walkK: 0.973}, wfn_4: {height: 95, walkK: 0.927}, wfn_5: {height: 98, walkK: 0.917}, wfn_6: {height: 89, walkK: 1.01}, wfn_7: {height: 104, walkK: 0.854}, wfn_8: {height: 141, walkK: 1.152}, wfn_9: {height: 161, walkK: 0.897}};
const F = (n, name, th, o) => { const id = 'wfn_' + n; return Object.assign({ id, name, th, boss: false, elite: false, sprite: 'enemies/' + id, walk: 7, biome: 'march', blood: '#bfe8ff', death: 'smoke', whaleEv: true, flying: true, hover: 46, ai: 'fish' }, o); };
const diver = (o) => Object.assign({ fishBase: 'harpy', diveTime: 0.6, diveDist: 460, diveSpeed: 950, diveEvery: 4, windup: 0.42, range: 70, arc: 110, cooldown: 1.4 }, o);
const elite = { elite: true, mass: 7, knockResist: 0.8, ccResist: 0.45, glowR: 150 };
export const WHALE_FOES = {
  wfn_1: F(1, 'Cloud Calf', 'ลูกวาฬเมฆ', diver({ hp: 42, speed: 165, dmg: 11, clawDmg: 8, r: 24, height: 92, skills: [{ id: 'spray', cd: 6 }, { id: 'bolt', cd: 7, r: 95, time: 0.9, stun: 0.3, reach: 700 }] })),
  wfn_2: F(2, 'Rain Flyfish', 'ปลาบินสายฝน', diver({ hp: 30, speed: 195, dmg: 11, clawDmg: 7, r: 22, height: 90, diveEvery: 3, skills: [{ id: 'fan', cd: 6, n: 5, spread: 0.26 }, { id: 'jet', cd: 6, len: 560, time: 0.6 }] })),
  wfn_3: F(3, 'Raincloud Jelly', 'แมงกะพรุนเมฆฝน', { fishBase: 'shaman', keepDist: 430, healR: 240, heal: 11, healEvery: 5, orbSpeed: 280, castTime: 0.5, cooldown: 2.6, hp: 44, speed: 104, dmg: 7, r: 26, height: 104, glow: '#8fd0ff', glowR: 80, skills: [{ id: 'rainfall', cd: 9, r: 170, life: 3.5, dps: 5, reach: 720 }, { id: 'bolt', cd: 7, r: 105, time: 0.9, stun: 0.5, reach: 720 }] }),
  wfn_4: F(4, 'Gale Dolphin', 'โลมาลมกรด', diver({ hp: 40, speed: 180, dmg: 13, clawDmg: 9, r: 24, height: 95, skills: [{ id: 'geyser', cd: 7, n: 3, r: 80, time: 0.8, gap: 0.3, reach: 700 }, { id: 'jet', cd: 7, len: 520, time: 0.6 }] })),
  wfn_5: F(5, 'Mist Squid', 'ปลาหมึกหมอก', { fishBase: 'archer', keepDist: 430, aimTime: 0.65, cooldown: 2.4, projSpeed: 700, arrowColor: '#d0c8ff', hp: 32, speed: 124, dmg: 11, r: 24, height: 98, skills: [{ id: 'bubble', cd: 5, reach: 760 }, { id: 'chain', cd: 9, hops: 2, reach: 620, stun: 0.3 }] }),
  wfn_6: F(6, 'Nimbus Turtle', 'เต่าเมฆ', diver({ hp: 130, speed: 96, dmg: 14, clawDmg: 11, r: 32, height: 100, mass: 5, knockResist: 0.6, ccResist: 0.3, diveEvery: 7, skills: [{ id: 'wave', cd: 7, r: 175, time: 0.8, reach: 240 }, { id: 'rainfall', cd: 10, r: 160, life: 3, dps: 5, reach: 620 }] })),
  wfn_7: F(7, 'Thunder Puffer', 'ปลาปักเป้าสายฟ้า', diver({ hp: 62, speed: 120, dmg: 13, clawDmg: 9, r: 28, height: 104, diveEvery: 6, skills: [{ id: 'nova', cd: 8, r: 190, time: 0.8, stun: 0.5, reach: 260 }, { id: 'spikes', cd: 7, n: 8, reach: 460 }] })),
  wfn_8: F(8, 'Storm Shark', 'ฉลามพายุ', diver(Object.assign({}, elite, { hp: 520, speed: 112, dmg: 18, clawDmg: 14, r: 44, height: 150, hover: 52, diveEvery: 5, glow: '#ffe07a', skills: [{ id: 'chain', cd: 8, hops: 4, reach: 760, stun: 0.5 }, { id: 'jet', cd: 7, len: 720, time: 0.7 }] }))),
  wfn_9: F(9, 'Thunder Humpback', 'วาฬหลังค่อมฟ้าคำราม', diver(Object.assign({}, elite, { hp: 560, speed: 96, dmg: 17, clawDmg: 13, r: 48, height: 160, hover: 60, diveEvery: 7, glow: '#8fd0ff', skills: [{ id: 'stormcall', cd: 9, n: 4, r: 100, time: 0.9, spread: 300, stun: 0.5, reach: 800, label: 'เรียกพายุ!' }, { id: 'whirl', cd: 11, r: 210, time: 0.9, life: 3.2, dps: 8, pull: 170, reach: 700 }] }))),
};
for (const id in WFN_SIZE) Object.assign(WHALE_FOES[id], WFN_SIZE[id]);
export const WHALE_POOL = ['wfn_1', 'wfn_2', 'wfn_1', 'wfn_5', 'wfn_7', 'wfn_6', 'wfn_4', 'wfn_3'];
export const WHALE_ELITES = ['wfn_8', 'wfn_9'];
/** The event boss: the old cloud whale (art, rig, moves) with softer numbers + its storm moves. */
export const whaleBoss = (cw) => ({ ev_whale: Object.assign({}, cw, { id: 'ev_whale', height: cw.height * 2, r: cw.r * 2, th: 'นิมบูโล วาฬเมฆ', subtitle: 'Lord of the Storm Clouds', biome: 'forest', whaleEv: true, hp: 1400, speed: 110, dmg: 20, phase2Sticker: 'THUNDERSTORM!',
  attacks: Object.assign({}, cw.attacks, {
    thunderfall: { rounds: 3, gap: 0.55, r: 115, time: 0.85, dmg: 18, stun: 0.5, cast: 0.7, cd: 11, label: 'สายฟ้าฟาด!' },
    tsunami: { n: 3, gap: 0.8, speed: 560, life: 1.6, width: 70, dmg: 18, cast: 0.8, cd: 13, label: 'คลื่นยักษ์!' },
    chainstorm: { hops: 6, gap: 0.14, reach: 900, dmg: 15, stun: 0.6, cast: 0.6, cd: 12, label: 'สายฟ้าลูกโซ่!' },
  }) }) });
