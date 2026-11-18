// EXPLORE DUNGEON foes (user 2026-10-30: "อยากได้สู้กันแบบมอนเตอร์เก่งหน่อยนะ แล้วใช้แต่พวกนี้แยกกับโหมต story ห้ามเอาไปสู้รวมกับพวกนั้น"):
// the Zombie Mine (Yellow Turban zombies) and the Waterfall Cave (monkeys), 5 minions + 5 bosses each. Art assets/src/exp_mobs_anim
// (4 poses enemies/<id>_0..3 + 7-frame walk _walk_0..6; height / walkK from its install.json). Only the dungeons spawn them
// (game/exp_dungeon.js); they are never in Chapter 1 / story pools. Bosses use the generic boss AI with the attack kit of a
// Chapter 1 Zhang brother (kitOf, game/bosses.js) and their own numbers + their own minions to call.
const zom = { biome: 'march', blood: '#9ad83a', death: 'goo', glow: '#7aff6a', glowR: 80 };
const mon = { biome: 'march', blood: '#c0392b', death: 'smoke' };
const F = (base, id, name, th, o) => Object.assign({}, base, { id, name, th, sprite: 'enemies/' + id, boss: false, elite: false, exd: true }, o);
const archer = (o) => Object.assign({ ai: 'archer', keepDist: 420, aimTime: 0.55, cooldown: 1.9, projSpeed: 760 }, o);

export const EXD_FOES = {
  // ---- Zombie Mine minions (a bit tougher than Chapter 1's infected)
  exz_m1: F(zom, 'exz_m1', 'Zombie Miner', 'ซอมบี้คนงานเหมือง', { hp: 95, speed: 125, dmg: 18, r: 24, ai: 'chaser', windup: 0.55, range: 120, arc: 100, cooldown: 1.3 }),
  exz_m2: F(zom, 'exz_m2', 'Zombie Spearman', 'ซอมบี้ทวน', { hp: 90, speed: 120, dmg: 16, sweepDmg: 13, thrustDmg: 18, r: 24,
    ai: 'anubis', dashTime: 0.6, dashDist: 420, dashSpeed: 1000, dashEvery: 7, sweepR: 140, sweepTime: 0.7, sweepEvery: 8, range: 165, arc: 50, windup: 0.5, cooldown: 1.5 }),
  exz_m3: F(zom, 'exz_m3', 'Clawing Zombie', 'ซอมบี้กรงเล็บ', { hp: 75, speed: 165, dmg: 14, r: 22, ai: 'chaser', windup: 0.35, range: 105, arc: 110, cooldown: 0.9 }),
  exz_m4: F(zom, 'exz_m4', 'Cart-Wheel Zombie', 'ซอมบี้โล่ล้อเกวียน', { hp: 150, speed: 100, dmg: 15, sweepDmg: 12, thrustDmg: 14, r: 30,
    ai: 'anubis', dashTime: 0.7, dashDist: 380, dashSpeed: 900, dashEvery: 8, sweepR: 130, sweepTime: 0.7, sweepEvery: 9, range: 120, arc: 90, windup: 0.6, cooldown: 1.7, shield: 0.6, mass: 4, knockResist: 0.5 }),
  exz_m5: F(zom, 'exz_m5', 'Zombie Archer', 'ซอมบี้ธนู', archer({ hp: 60, speed: 115, dmg: 15, r: 22, arrowColor: '#b8f04a' })),
  // ---- Waterfall Cave minions (fast and nimble)
  exm_m1: F(mon, 'exm_m1', 'Club Monkey', 'ลิงกระบอง', { hp: 80, speed: 160, dmg: 16, r: 22, ai: 'chaser', windup: 0.45, range: 115, arc: 110, cooldown: 1.1 }),
  exm_m2: F(mon, 'exm_m2', 'Sling Monkey', 'ลิงหนังสติ๊ก', archer({ hp: 55, speed: 150, dmg: 14, r: 20, keepDist: 380, cooldown: 1.6, projSpeed: 700, arrowColor: '#9a8a7a' })),
  exm_m3: F(mon, 'exm_m3', 'Spear Monkey', 'ลิงหอก', { hp: 75, speed: 155, dmg: 15, sweepDmg: 12, thrustDmg: 17, r: 22,
    ai: 'anubis', dashTime: 0.5, dashDist: 460, dashSpeed: 1150, dashEvery: 6, sweepR: 130, sweepTime: 0.6, sweepEvery: 8, range: 160, arc: 50, windup: 0.4, cooldown: 1.3 }),
  exm_m4: F(mon, 'exm_m4', 'Stone-Shield Monkey', 'ลิงโล่หิน', { hp: 130, speed: 120, dmg: 14, sweepDmg: 11, thrustDmg: 13, r: 26,
    ai: 'anubis', dashTime: 0.6, dashDist: 380, dashSpeed: 950, dashEvery: 8, sweepR: 120, sweepTime: 0.6, sweepEvery: 9, range: 110, arc: 90, windup: 0.5, cooldown: 1.6, shield: 0.55, mass: 3, knockResist: 0.4 }),
  exm_m5: F(mon, 'exm_m5', 'Twin-Dagger Monkey', 'ลิงมีดคู่', { hp: 65, speed: 175, dmg: 9, dashDmg: 15, r: 20,
    ai: 'knight', comboHits: 3, arc: 120, range: 120, windup: 0.3, comboTime: 0.24, dashTime: 0.5, dashDist: 480, dashSpeed: 1250, cooldown: 1.2, dashEvery: 4 }),
};

const B = (base, id, name, th, subtitle, kitOf, o) => Object.assign({}, base, { id, name, th, subtitle, kitOf, sprite: 'enemies/' + id, ai: 'boss', boss: true, exd: true,
  mass: 60, knockResist: 1, ccResist: 0.75, gap: [1.4, 2.3], phase2: { at: 0.5, speedMul: 1.2, gapMul: 0.75 }, music: 'boss' }, o);
const ZM = ['exz_m1', 'exz_m2', 'exz_m3', 'exz_m4', 'exz_m5'], MM = ['exm_m1', 'exm_m2', 'exm_m3', 'exm_m4', 'exm_m5'];
export const EXD_BOSSES = {
  // ---- Zombie Mine bosses (one of the 5 at random each run; the story fight = exz_b1)
  exz_b1: B(zom, 'exz_b1', 'Zombie General', 'แม่ทัพซอมบี้', 'Ghost-Fire Blade of the Mine', 'ch1_zhangbao', { hp: 2400, speed: 128, dmg: 30, r: 56, keepDist: 160, aura: '#7aff6a',
    phase2Sticker: 'GHOST-FIRE BLADE!', attacks: { slam: { r: 230, time: 1.0, dmg: 32, wave: { r1: 600, speed: 470, width: 56, dmg: 15 } }, charge: { time: 0.8, speed: 960, dmg: 26, width: 160 },
      spin: { r: 240, time: 0.85, dmg: 16, hits: 3, gap: 0.28 }, horn: { summon: [3, 5], pool: ['exz_m1', 'exz_m2', 'exz_m3'], max: 9 } } }),
  exz_b2: B(zom, 'exz_b2', 'Zombie Taoist', 'นักพรตซอมบี้', 'Keeper of the Talismans', 'ch1_zhangjiao', { hp: 2100, speed: 118, dmg: 28, r: 50, keepDist: 320, aura: '#b8f04a', ccResist: 0.8,
    phase2Sticker: 'TALISMAN STORM!', attacks: { lightning: { count: [5, 7], r: 100, time: 1.1, dmg: 19, stun: 0.35 }, orbs: { n: 3, speed: 260, dmg: 15, life: 5, homing: 1.6, chain: 2, chainR: 300, chainDmg: 9 },
      horn: { summon: [3, 5], pool: ['exz_m3', 'exz_m5', 'exz_m1'], max: 10 } } }),
  exz_b3: B(zom, 'exz_b3', 'Chained Brute', 'ยักษ์ซอมบี้ล่ามโซ่', 'The Hammer in the Dark', 'ch1_zhangbao', { hp: 2800, speed: 112, dmg: 34, r: 64, keepDist: 150, aura: '#5ad06a',
    phase2Sticker: 'CHAINS BREAK!', attacks: { slam: { r: 260, time: 1.1, dmg: 36, wave: { r1: 650, speed: 440, width: 64, dmg: 17 } }, charge: { time: 0.9, speed: 880, dmg: 28, width: 180 },
      spin: { r: 220, time: 0.9, dmg: 15, hits: 3, gap: 0.3 }, horn: { summon: [2, 4], pool: ['exz_m4', 'exz_m1'], max: 8 } } }),
  exz_b4: B(zom, 'exz_b4', 'Zombie Captain', 'นายกองซอมบี้', 'Banner of the Fallen', 'ch1_zhangbao', { hp: 2300, speed: 135, dmg: 28, r: 54, keepDist: 180, aura: '#ffd84a',
    phase2Sticker: 'RISE, FALLEN ONES!', attacks: { slam: { r: 210, time: 0.9, dmg: 28, wave: { r1: 560, speed: 500, width: 52, dmg: 14 } }, charge: { time: 0.7, speed: 1050, dmg: 26, width: 150 },
      spin: { r: 250, time: 0.8, dmg: 15, hits: 3, gap: 0.26 }, horn: { summon: [4, 6], pool: ['exz_m2', 'exz_m5', 'exz_m2'], max: 11 } } }),
  exz_b5: B(zom, 'exz_b5', 'Zombie Shaman', 'หมอผีซอมบี้', 'Drum of the Restless Dead', 'ch1_zhangjiao', { hp: 2000, speed: 115, dmg: 27, r: 50, keepDist: 340, aura: '#7aff6a', ccResist: 0.8,
    phase2Sticker: 'THE DEAD DANCE!', attacks: { lightning: { count: [6, 8], r: 95, time: 1.15, dmg: 17, stun: 0.3 }, orbs: { n: 4, speed: 240, dmg: 13, life: 5, homing: 1.8, chain: 2, chainR: 280, chainDmg: 8 },
      horn: { summon: [4, 6], pool: ['exz_m3', 'exz_m1', 'exz_m3'], max: 12 } } }),
  // ---- Waterfall Cave bosses (the story fight = exm_b1)
  exm_b1: B(mon, 'exm_b1', 'Golden Monkey King', 'ราชาวานรทอง', 'Iron Staff of the Waterfall', 'ch1_zhangbao', { hp: 2500, speed: 140, dmg: 30, r: 58, keepDist: 170, aura: '#ffd23f',
    phase2Sticker: 'KING OF THE CAVE!', attacks: { slam: { r: 240, time: 0.95, dmg: 32, wave: { r1: 620, speed: 500, width: 56, dmg: 15 } }, charge: { time: 0.7, speed: 1100, dmg: 26, width: 160 },
      spin: { r: 260, time: 0.8, dmg: 16, hits: 4, gap: 0.24 }, horn: { summon: [3, 5], pool: ['exm_m1', 'exm_m3', 'exm_m5'], max: 10 } } }),
  exm_b2: B(mon, 'exm_b2', 'Grey Ape Chief', 'จ่าฝูงลิงเทา', 'Rock-Club Smasher', 'ch1_zhangbao', { hp: 2900, speed: 115, dmg: 34, r: 62, keepDist: 150, aura: '#c8c0b0',
    phase2Sticker: 'ROCKS FALL!', attacks: { slam: { r: 270, time: 1.1, dmg: 36, wave: { r1: 650, speed: 430, width: 64, dmg: 17 } }, charge: { time: 0.9, speed: 880, dmg: 28, width: 180 },
      spin: { r: 220, time: 0.9, dmg: 15, hits: 3, gap: 0.3 }, horn: { summon: [2, 4], pool: ['exm_m4', 'exm_m1'], max: 8 } } }),
  exm_b3: B(mon, 'exm_b3', 'Red Blade Monkey', 'ลิงแดงดาบคู่', 'Twin Crescent Blades', 'ch1_zhangbao', { hp: 2100, speed: 160, dmg: 26, r: 50, keepDist: 150, aura: '#ff5a3a',
    phase2Sticker: 'BLADE WHIRLWIND!', attacks: { slam: { r: 200, time: 0.8, dmg: 26, wave: { r1: 520, speed: 540, width: 48, dmg: 13 } }, charge: { time: 0.6, speed: 1250, dmg: 24, width: 140 },
      spin: { r: 270, time: 0.7, dmg: 14, hits: 5, gap: 0.2 }, horn: { summon: [3, 5], pool: ['exm_m5', 'exm_m3'], max: 10 } } }),
  exm_b4: B(mon, 'exm_b4', 'Boulder Ape', 'ลิงยักษ์ขว้างหิน', 'Shield of the Cliff', 'ch1_zhangliang', { hp: 2700, speed: 120, dmg: 30, r: 62, keepDist: 380, aura: '#a8a090',
    phase2Sticker: 'AVALANCHE!', attacks: { volley: { n: 4, spread: 0.6, time: 0.7, speed: 700, len: 900, dmg: 16 }, embers: { count: [5, 7], r: 100, time: 1.2, dmg: 16 },
      horn: { summon: [3, 5], pool: ['exm_m2', 'exm_m4', 'exm_m2'], max: 9 } } }),
  exm_b5: B(mon, 'exm_b5', 'Old Monkey Sage', 'ลิงเฒ่าเวทลม', 'Gourd of the Four Winds', 'ch1_zhangjiao', { hp: 2000, speed: 125, dmg: 27, r: 50, keepDist: 340, aura: '#9ad8ff', ccResist: 0.8,
    phase2Sticker: 'THE WIND HOWLS!', attacks: { lightning: { count: [5, 7], r: 105, time: 1.1, dmg: 17, stun: 0.3 }, orbs: { n: 4, speed: 300, dmg: 13, life: 5, homing: 1.4, chain: 2, chainR: 320, chainDmg: 8 },
      horn: { summon: [3, 5], pool: ['exm_m2', 'exm_m5', 'exm_m1'], max: 10 } } }),
};
// art sizes (assets/src/exp_mobs_anim/install.json: height = the canvas drawn so the idle figure stands its IDLE size; walkK = walk / idle)
const ART = { exz_m1: [129, 0.913], exz_m2: [120, 0.968], exz_m3: [116, 0.953], exz_m4: [127, 0.946], exz_m5: [118, 0.968], exz_b1: [208, 0.863], exz_b2: [203, 0.834],
  exz_b3: [228, 0.83], exz_b4: [178, 0.984], exz_b5: [191, 0.874], exm_m1: [108, 0.95], exm_m2: [107, 0.936], exm_m3: [103, 0.991], exm_m4: [111, 0.966], exm_m5: [98, 0.978],
  exm_b1: [213, 0.858], exm_b2: [207, 0.905], exm_b3: [176, 0.974], exm_b4: [235, 0.786], exm_b5: [193, 0.905] };
for (const [id, [h, k]] of Object.entries(ART)) { const e = EXD_FOES[id] || EXD_BOSSES[id]; Object.assign(e, { height: h, walk: 7, walkK: k }); }
export const EXD_MINIONS = { zombie: ZM, monkey: MM };
export const EXD_BOSS_IDS = { zombie: ['exz_b1', 'exz_b2', 'exz_b3', 'exz_b4', 'exz_b5'], monkey: ['exm_b1', 'exm_b2', 'exm_b3', 'exm_b4', 'exm_b5'] };
