// FOREST BANDITS IN BLACK (approved 2026-10-30, assets/src/black_bandits/black_bandits_v1.png): 5 masked Han-era outlaws + their hooded
// guandao chief (BOSS). Art assets/src/black_bandits (make_poses_bb.py -> tools/pose_cut.py -> make_walks_bb.py -> tools/walk_cut.py ->
// install_bb.py): enemies/<id>_0..3 = idle, run, wind-up, strike + <id>_walk_0..6. Built like the Explore dungeon minions (data/enemies_exd.js).
// Merged into data/enemies.js MARCH_FOES / BOSSES / ALL_ENEMIES; not in any spawn pool yet (Explore wires them itself).
const bb = { biome: 'march', blood: '#c0392b', death: 'smoke', bandit: true };
const F = (id, name, th, o) => Object.assign({}, bb, { id, name, th, sprite: 'enemies/' + id, boss: false, elite: false }, o);
const archer = (o) => Object.assign({ ai: 'archer', keepDist: 420, aimTime: 0.7, cooldown: 2.2, projSpeed: 900, arrowColor: '#d8c890' }, o);

export const BANDIT_FOES = {
  bb_saber: F('bb_saber', 'Saber Bandit', 'โจรดาบโค้ง', { hp: 90, speed: 135, dmg: 17, r: 24, ai: 'chaser', windup: 0.45, range: 120, arc: 110, cooldown: 1.15 }),
  bb_spear: F('bb_spear', 'Spear Bandit', 'โจรทวน', { hp: 85, speed: 130, dmg: 15, sweepDmg: 12, thrustDmg: 18, r: 24,
    ai: 'anubis', dashTime: 0.55, dashDist: 440, dashSpeed: 1050, dashEvery: 7, sweepR: 140, sweepTime: 0.65, sweepEvery: 8, range: 165, arc: 50, windup: 0.45, cooldown: 1.4 }),
  bb_dagger: F('bb_dagger', 'Twin-Dagger Bandit', 'โจรมีดคู่', { hp: 65, speed: 175, dmg: 9, dashDmg: 15, r: 21,
    ai: 'knight', comboHits: 3, arc: 120, range: 120, windup: 0.3, comboTime: 0.24, dashTime: 0.5, dashDist: 480, dashSpeed: 1250, cooldown: 1.2, dashEvery: 4 }),
  bb_xbow: F('bb_xbow', 'Crossbow Bandit', 'โจรหน้าไม้', archer({ hp: 60, speed: 120, dmg: 16, r: 22 })),
  bb_club: F('bb_club', 'Club-and-Shield Bandit', 'โจรกระบองโล่', { hp: 150, speed: 105, dmg: 16, sweepDmg: 12, thrustDmg: 14, r: 30,
    ai: 'anubis', dashTime: 0.7, dashDist: 380, dashSpeed: 900, dashEvery: 8, sweepR: 130, sweepTime: 0.7, sweepEvery: 9, range: 120, arc: 90, windup: 0.6, cooldown: 1.7, shield: 0.6, mass: 4, knockResist: 0.5 }),
};
export const BANDIT_IDS = Object.keys(BANDIT_FOES);

// the chief: generic boss AI with Zhang Bao's melee kit (game/bosses.js kitOf): guandao SLAM + shock wave, CHARGE, SPIN, and a
// HORN that calls 2-3 bandits.
export const BANDIT_BOSSES = {
  bb_chief: Object.assign({}, bb, { id: 'bb_chief', name: 'Bandit Chief', th: 'หัวหน้าโจรง้าว', subtitle: 'Guandao of the Black Forest', kitOf: 'ch1_zhangbao',
    sprite: 'enemies/bb_chief', ai: 'boss', boss: true, elite: false, hp: 2300, speed: 135, dmg: 28, r: 54, keepDist: 170, aura: '#8a8a9a',
    mass: 60, knockResist: 1, ccResist: 0.75, gap: [1.4, 2.3], phase2: { at: 0.5, speedMul: 1.2, gapMul: 0.75 }, music: 'boss', phase2Sticker: 'BANDITS, TO ME!',
    attacks: { slam: { r: 220, time: 0.95, dmg: 30, wave: { r1: 580, speed: 480, width: 54, dmg: 14 } }, charge: { time: 0.75, speed: 1050, dmg: 26, width: 160 },
      spin: { r: 250, time: 0.8, dmg: 15, hits: 3, gap: 0.26 }, horn: { summon: [2, 3], pool: ['bb_saber', 'bb_spear', 'bb_dagger', 'bb_xbow', 'bb_club'], max: 8 } } }),
};
export const BANDIT_BOSS_IDS = Object.keys(BANDIT_BOSSES);

// art sizes (assets/src/black_bandits/install.json): height = the 4-pose canvas drawn so the idle EYES stand at Milo's eye line (chief x1.5);
// walkK = the walk drawn so its eyes stay on the idle's eye line (walk = idle rule)
const ART = { bb_saber: [115, 0.818], bb_spear: [103, 0.896], bb_dagger: [105, 0.917], bb_xbow: [107, 0.867], bb_club: [135, 0.739], bb_chief: [195, 0.77] };
for (const [id, [h, k]] of Object.entries(ART)) Object.assign(BANDIT_FOES[id] || BANDIT_BOSSES[id], { height: h, walk: 7, walkK: k });
