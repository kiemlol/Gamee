// STAR JELLY foes (user 2026-11-03: "ทำบริวารบอสแมงกระพุน", "อยากให้บริวารและบอสแมงกระพุนปล่อยสกิลสีสันสวยงามเรืองแสง เกี่ยวกับดวงดาวและท้องทะเล").
// Art assets/src/jelly_boss (make_poses_jfn.py, install -> enemies/jfn_N_0..3 + _walk_0..6). They float with the AI 'fish' (game/enemy_fish.js): a base AI + def.skills taken in turn (game/enemy_jelly.js).
// The boss ev_jelly = Lumedusa the Star Jelly + four moves (KITS.ev_jelly in game/bosses_ch1.js). Merged into data/enemies.js; the event game/qilin_event.js EVENTS.jelly, levels je<n> in game/march.js, drops game/panda_event.js.
export const JFN_SIZE = {"jfn_1": {"height": 83, "walkK": 1.023}, "jfn_2": {"height": 120, "walkK": 0.829}, "jfn_3": {"height": 95, "walkK": 1.077}, "jfn_4": {"height": 90, "walkK": 0.97}, "jfn_5": {"height": 93, "walkK": 0.915}, "jfn_6": {"height": 112, "walkK": 0.847}, "jfn_7": {"height": 86, "walkK": 1.003}, "jfn_8": {"height": 157, "walkK": 0.942}, "jfn_9": {"height": 146, "walkK": 0.972}};
const F = (n, name, th, o) => { const id = 'jfn_' + n; return Object.assign({ id, name, th, boss: false, elite: false, sprite: 'enemies/' + id, walk: 7, biome: 'march', blood: '#bfe8ff', death: 'smoke', jellyEv: true, flying: true, hover: 46, ai: 'fish' }, o); };
const diver = (o) => Object.assign({ fishBase: 'harpy', diveTime: 0.6, diveDist: 460, diveSpeed: 950, diveEvery: 4, windup: 0.42, range: 70, arc: 110, cooldown: 1.4 }, o);
const elite = { elite: true, mass: 7, knockResist: 0.8, ccResist: 0.45, glowR: 150 };
export const JELLY_FOES = {
  jfn_1: F(1, 'Star Jellyling', 'ลูกแมงกะพรุนดาว', diver({ hp: 42, speed: 160, dmg: 12, clawDmg: 8, r: 24, height: 92, skills: [{ id: 'starfan', cd: 6, n: 3, spread: 0.3 }, { id: 'tidering', cd: 8, n: 1, reach: 360 }] })),
  jfn_2: F(2, 'Moon Jelly', 'แมงกะพรุนจันทร์', { fishBase: 'shaman', keepDist: 430, healR: 240, heal: 11, healEvery: 5, orbSpeed: 280, castTime: 0.5, cooldown: 2.6, hp: 46, speed: 104, dmg: 10, r: 26, height: 104, glow: '#dcd0ff', glowR: 80, skills: [{ id: 'meteor', cd: 8, n: 3, r: 90, time: 0.9, spread: 200, reach: 760 }, { id: 'constellation', cd: 10, n: 3, step: 170, time: 0.9, reach: 720 }] }),
  jfn_3: F(3, 'Comet Seahorse', 'ม้าน้ำดาวตก', { fishBase: 'archer', keepDist: 430, aimTime: 0.65, cooldown: 2.4, projSpeed: 700, arrowColor: '#ffe9a0', hp: 34, speed: 128, dmg: 12, r: 24, height: 98, skills: [{ id: 'pearlbeam', cd: 7, len: 760, width: 34, time: 0.7, reach: 700 }, { id: 'starfan', cd: 6, n: 5, spread: 0.2, speed: 560 }] }),
  jfn_4: F(4, 'Night Starfish', 'ดาวทะเลราตรี', diver({ hp: 62, speed: 130, dmg: 13, clawDmg: 9, r: 28, height: 98, diveEvery: 6, skills: [{ id: 'starmine', cd: 8, n: 2, r: 95, stun: 0.3, reach: 720 }, { id: 'spikes', cd: 7, n: 8, reach: 460 }] })),
  jfn_5: F(5, 'Pearl Clam', 'หอยมุกดารา', diver({ hp: 130, speed: 92, dmg: 14, clawDmg: 11, r: 32, height: 100, mass: 5, knockResist: 0.6, ccResist: 0.3, diveEvery: 7, skills: [{ id: 'pearlbeam', cd: 6, len: 900, width: 44, time: 0.85, reach: 760 }, { id: 'geyser', cd: 8, n: 3, r: 80, time: 0.8, gap: 0.3, reach: 640 }] })),
  jfn_6: F(6, 'Nebula Angelfish', 'ปลาเทวดาเนบิวลา', diver({ hp: 30, speed: 195, dmg: 12, clawDmg: 7, r: 22, height: 96, diveEvery: 3, skills: [{ id: 'constellation', cd: 8, n: 3, step: 150, time: 0.75, reach: 700 }, { id: 'starfan', cd: 6, n: 3, spread: 0.25 }] })),
  jfn_7: F(7, 'Aurora Sea Slug', 'ทากทะเลแสงเหนือ', diver({ hp: 90, speed: 104, dmg: 12, clawDmg: 9, r: 30, height: 92, diveEvery: 7, skills: [{ id: 'rainfall', cd: 10, r: 160, life: 3, dps: 5, reach: 620 }, { id: 'tidering', cd: 7, n: 2, reach: 420 }] })),
  jfn_8: F(8, 'Thunderbell Jelly', 'แมงกะพรุนระฆังสายฟ้า', diver(Object.assign({}, elite, { hp: 540, speed: 100, dmg: 18, clawDmg: 14, r: 44, height: 150, hover: 52, diveEvery: 6, glow: '#ffe07a', skills: [{ id: 'stormcall', cd: 9, n: 4, r: 100, time: 0.9, spread: 300, stun: 0.5, reach: 800, label: 'ระฆังสายฟ้า!' }, { id: 'tidering', cd: 8, n: 3, reach: 460, width: 56 }, { id: 'nova', cd: 9, r: 200, time: 0.85, stun: 0.5, reach: 260 }] }))),
  jfn_9: F(9, 'Cosmos Manta', 'กระเบนจักรวาล', diver(Object.assign({}, elite, { hp: 520, speed: 112, dmg: 18, clawDmg: 13, r: 48, height: 150, hover: 60, diveEvery: 5, glow: '#b98aff', skills: [{ id: 'meteor', cd: 8, n: 6, r: 105, time: 0.9, spread: 320, stun: 0.3, reach: 820, label: 'ฝนดาวตก!' }, { id: 'whirl', cd: 11, r: 210, time: 0.9, life: 3.2, dps: 8, pull: 170, reach: 700 }, { id: 'constellation', cd: 9, n: 5, step: 170, time: 0.85, width: 46, reach: 760 }] }))),
};
for (const id in JFN_SIZE) Object.assign(JELLY_FOES[id], JFN_SIZE[id]);
export const JELLY_POOL = ['jfn_1', 'jfn_6', 'jfn_1', 'jfn_3', 'jfn_4', 'jfn_5', 'jfn_7', 'jfn_2'];
export const JELLY_ELITES = ['jfn_8', 'jfn_9'];
/** The event boss: the old star jelly (art, rig, moves) + her starry sea moves. */
export const jellyBoss = (sj) => ({ ev_jelly: Object.assign({}, sj, { id: 'ev_jelly', th: 'ลูเมดูซ่า ราชินีแมงกะพรุนดาว', subtitle: 'Queen of the Starry Sea', biome: 'forest', jellyEv: true, hp: 1400, speed: 110, dmg: 20, phase2Sticker: 'STARRY TIDE!',
  attacks: Object.assign({}, sj.attacks, {
    constellation: { rounds: 3, gap: 1.1, pts: 4, step: 190, width: 46, time: 0.9, dmg: 18, max: 4, cast: 0.7, cd: 12, label: 'กรงกลุ่มดาว!' },
    galaxy: { arms: 3, shots: 22, gap: 0.14, spin: 0.26, speed: 330, life: 3, dmg: 13, cast: 0.8, cd: 14, label: 'ทะเลดาราหมุน!' },
    abyss: { r: 420, time: 1.5, force: 300, starR: 110, rings: 2, gap: 0.7, speed: 560, life: 1.5, width: 64, dmg: 18, cast: 0.6, cd: 16, label: 'ห้วงลึกดูดกลืน!' },
    supernova: { cast: 3.2, safe: 2, safeR: 130, safeDist: 480, dmg: 55, cd: 26, label: 'ซูเปอร์โนวา!' },
  }) }) });
