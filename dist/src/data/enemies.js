import { PANDA_FOES, PANDA_BOSSES, PANDA_POOL } from './enemies_panda.js';
import { TIGER_FOES, TIGER_BOSSES } from './enemies_tiger.js';
import { FISH_FOES, fishBoss } from './enemies_fish.js';
import { WHALE_FOES, whaleBoss } from './enemies_whale.js';
import { JELLY_FOES, jellyBoss } from './enemies_jelly.js';
import { NB_BOSSES } from './enemies_nb.js';
import { CH1_BOSSES, CH1_CHAMPIONS, CH1_FOES } from './enemies_ch1.js';
import { DRAGON_FOES, DRAGON_BOSSES, DRAGON_BORROW } from './enemies_dragon.js';
import { QILIN_FOES, QILIN_BOSSES } from './enemies_qilin.js';
import { WILD_FOES, WILD_ALPHAS } from './enemies_wild.js';   // natural wild animals (assets/src/wild_beasts), not in any pool yet
import { YTN_FOES } from './enemies_ytn.js';
import { ZS2_FOES, ZS2_BOSSES } from './enemies_zs2.js';   // Chapter 2 (Zhongshan) remnants + undead + 3 bosses
import { BANDIT_FOES, BANDIT_BOSSES } from './enemies_bandit.js';   // forest bandits in black (assets/src/black_bandits), not in any pool yet
import { EXD_FOES, EXD_BOSSES } from './enemies_exd.js';   // Explore dungeons (Zombie Mine / Waterfall Cave): only game/exp_dungeon.js spawns them
// Monsters (GDD §4.5) — stats for Normal, Act 1 — minions and bosses (§4.6). Pure data.
// Scaling (applied in src/game/enemy.js): HP x DIFFICULTY.hp x ACT_MULT.hp[act] (bosses: x BOSS_HP_MULT[players-1]),
// damage x DIFFICULTY.dmg x ACT_MULT.dmg[act], then world.mods.enemyStat(e, 'hp'|'speed'|'attackSpeed'|'damage').
//
// Common fields: id, name, biome, hp, speed, dmg, r (feet radius), height (on-screen px of frame 0), ai, cooldown (s),
//   windup (s, >= 0.35), range (melee reach px), arc (melee cone deg), flying, hover (px), mass, knockResist, ccResist,
//   blood (death goo color), death: 'goo'|'bones'|'smoke'|'spores'|'shards', glow (eye/aura light color), glowR.
// ai: chaser | archer | shaman | wisp | bomber | brute | skeleton | mage | bat | knight | imp | hound | eye | reaper |
//     crystal | boss  (behaviors live in src/game/enemy_ai.js, bosses in src/game/bosses*.js)
// V2 ai (src/game/enemy_ai_v2.js): frostwolf | yeticub | snowshaman | wraith | troll | scorpion | mummy | raider | worm |
//     anubis | fireimp | slime | salamander | beetle | golem.  V2 fields: chill (s), poison {dps,dur}, burn {dps,dur},
//     fireVuln (x fire damage taken), lightVulnNight (lightVuln only at night), armor (frontal damage mult),
//     shield (frontal projectile damage mult), split {id, n}, spriteH (sprite scale when frame 0 is not the full body),
//     lob*/leap*/dash* attack tunables.
// V3 ai (src/game/enemy_ai_v3.js): frog | ghoul | bogtroll | harpy | sprite | gargoyle | cavespider | golemite |
//     crystalgolem. V3 fields: regen (troll, frac of max HP / s, stopped regenStop s by fire), stone (gargoyle damage mult
//     while not attacking), shell / shellHp (golemite: damage mult until shellHp x max HP is soaked), webEvery / webSlow,
//     hold (ghoul grab), grabReach. Death styles add 'mud' | 'feathers' | 'storm' | 'stone' | 'crystal'.

export const ENEMIES = {};   // the old TK4 monsters (goblins, skeletons, biome beasts...) are out: backup/old_game/src/data/enemies.js (user 2026-10-30)

/** Boss-summoned helpers (not part of biome pools). */
export const MINIONS = {   // only the World Boss beasts' helpers stay (the old TK4 run minions are out: backup/old_game)
  /** Baihu's war-roar cubs (V4): a little white tiger (the boss art, small), fast pouncers. */
  tiger_cub: {
    id: 'tiger_cub', name: 'Tiger Cub', biome: 'castle', hp: 22, speed: 230, dmg: 7, r: 22, height: 105,
    ai: 'chaser', sprite: 'bosses/white_tiger', windup: 0.35, range: 64, arc: 100, cooldown: 0.9, blood: '#f0f4ff', death: 'goo',
  },
  // V5 boss minions: little versions of their boss (same art, small) unless noted
  dream_plush: {
    id: 'dream_plush', name: 'Nightmare Plush', biome: 'mire', hp: 22, speed: 190, dmg: 7, r: 22, height: 100,
    ai: 'chaser', sprite: 'bosses/dream_baku', windup: 0.4, range: 66, arc: 100, cooldown: 1.0, blood: '#c8a0ff', death: 'goo',
  },
  /** Shishimaru's twin pup: sturdy, copies the guardian's roar slams (bosses_v5.js). */
  stone_pup: {
    id: 'stone_pup', name: 'Stone Pup', biome: 'castle', hp: 160, speed: 150, dmg: 10, r: 40, height: 190,
    ai: 'chaser', sprite: 'bosses/lion_dog', windup: 0.5, range: 90, arc: 110, cooldown: 1.3, mass: 8, knockResist: 0.7, ccResist: 0.5,
    blood: '#ffd88a', death: 'shards',
  },
  beetle_guard: {
    id: 'beetle_guard', name: 'Beetle Guard', biome: 'desert', hp: 26, speed: 170, dmg: 8, r: 24, height: 110,
    ai: 'chaser', sprite: 'bosses/scarab_pharaoh', windup: 0.45, range: 70, arc: 100, cooldown: 1.1, blood: '#c8e05a', death: 'goo',
  },
  /** Lumedusa's split-off: floats near a hero and pulses small shock circles (AI 'jellyzap', bosses_v5.js). */
  mini_jelly: {
    id: 'mini_jelly', name: 'Mini Star Jelly', biome: 'crystal', hp: 90, speed: 140, dmg: 12, r: 30, height: 150, hover: 10,
    ai: 'jellyzap', sprite: 'bosses/star_jelly', zapEvery: 3.2, zapR: 110, mass: 4, knockResist: 0.4, blood: '#9fd8ff', death: 'frost',
    glow: '#9fd8ff', glowR: 120,
  },
};

export const BOSSES = {
  // ------------------------------------------------------------------ MARCH (game/march.js): Yellow Turban bandit chief = Xu Zhu 6 (assets/BOT/xuzhu_xz_06)
  yt_xuzhu: {
    id: 'yt_xuzhu', name: 'Xu Zhu the Tiger Fool', th: 'เคาทู', bot: 'xuzhu_xz_06', subtitle: 'Yellow Turban Bandit Chief', biome: 'forest', hp: 2200, speed: 125, dmg: 28,
    r: 66, height: 235, sprite: 'bosses/yt_xuzhu', ai: 'boss', boss: true, mass: 60, knockResist: 1, ccResist: 0.75,
    keepDist: 160, aura: '#ffcc33', blood: '#c0392b', phase2Sticker: 'TIGER RAGE!',
    attacks: {
      slam: { r: 230, time: 1.0, dmg: 32, wave: { r1: 620, speed: 470, width: 56, dmg: 15 } },
      charge: { time: 0.8, speed: 960, dmg: 26, width: 160 },
      horn: { summon: [3, 5], pool: ['yt_spear', 'yt_spear', 'yt_archer'], max: 8 },
    },
    gap: [1.4, 2.3], phase2: { at: 0.5, speedMul: 1.3, gapMul: 0.72 }, music: 'boss',
  },
  // the old TK4 run bosses (goblin_king ... crystal_spider) are out: backup/old_game/src/data/enemies.js (user 2026-10-30);
  // the 12 World Boss beasts below stay (user 2026-10-30: "บอสโลกไม่ต้องย้าย")
  // ------------------------------------------------------------------ V4 guardian-beast bosses (kits in src/game/bosses_v4.js)
  // Alternate bosses: each shares a biome with an older boss (BOSS_ROTATION below; a run picks one per act).
  jade_dragon: {
    id: 'jade_dragon', name: 'Jadeon the Jade Sky Dragon', subtitle: 'Jade Cloud Temple', biome: 'sky', hp: 2500, speed: 125, dmg: 28,
    r: 117, height: 442, sprite: 'bosses/jade_dragon', ai: 'boss', boss: true, mass: 70, knockResist: 1, ccResist: 0.75,
    keepDist: 280, hover: 8, aura: '#7dffb0', blood: '#b8ffd8',
    attacks: {
      beam: { time: 1.0, dur: 1.8, dmg: 14, width: 46, len: 1300, sweep: 1.5 },
      whirl: { n: 2, r: 140, time: 0.9, dmg: 10, life: 5, dps: 8, pull: 130, cd: 9 },
      bolts: { count: [5, 7], r: 100, time: 1.1, dmg: 16, stun: 0.3 },
      dive: { rise: 0.7, passes: 3, time: 0.85, speed: 1700, width: 170, dmg: 24, cd: 15, land: { r: 220, time: 0.9, dmg: 18 } },
    },
    gap: [1.5, 2.5], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.78 }, music: 'boss',
  },
  white_tiger: {
    id: 'white_tiger', name: 'Baihu the White Tiger Warlord', subtitle: 'Ironclaw Keep', biome: 'castle', hp: 2500, speed: 135, dmg: 28,
    r: 84, height: 340, sprite: 'bosses/white_tiger', ai: 'boss', boss: true, mass: 60, knockResist: 1, ccResist: 0.75,
    keepDist: 200, aura: '#bfe6ff', blood: '#f0f4ff',
    attacks: {
      claws: { n: 3, dist: 560, speed: 1500, time: 0.55, width: 130, dmg: 18 },
      sweep: { arc: 180, r: 290, time: 0.8, dmg: 30 },
      waves: { n: 3, spread: 0.6, time: 0.7, speed: 760, len: 1000, dmg: 16 },
      roar: { summon: 3, pool: ['tiger_cub'], max: 7, cd: 16 },
    },
    gap: [1.4, 2.4], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.8 }, music: 'boss',
  },
  black_tortoise: {
    id: 'black_tortoise', name: 'Old Shellmund the Black Tortoise', subtitle: 'Sunken Rune Grotto', biome: 'crystal', hp: 2800, speed: 95,
    dmg: 28, r: 100, height: 320, sprite: 'bosses/black_tortoise', ai: 'boss', boss: true, mass: 90, knockResist: 1, ccResist: 0.85,
    keepDist: 220, aura: '#5ff0e0', blood: '#9ffff0',
    attacks: {
      roll: { dist: 1400, speed: 880, time: 0.9, width: 170, dmg: 26 },
      pound: { r: 230, time: 1.0, dmg: 28, wave: { r1: 680, speed: 430, width: 56, dmg: 14 } },
      spit: { count: 3, r: 110, time: 1.0, dmg: 10, life: 5, dps: 4, poison: { dps: 4, dur: 2.5 } },
      shell: { dur: 4, dr: 0.25, cd: 14 },
      geyser: { r: 95, time: 1.0, dmg: 18, every: 1.0 },
    },
    gap: [1.6, 2.6], phase2: { at: 0.5, speedMul: 1.1, gapMul: 0.8 }, music: 'boss',
  },
  vermilion_phoenix: {
    id: 'vermilion_phoenix', name: 'Solara the Vermilion Phoenix', subtitle: 'Sunfire Caldera', biome: 'volcano', hp: 2200, speed: 130,
    dmg: 28, r: 86, height: 330, sprite: 'bosses/vermilion_phoenix', ai: 'boss', boss: true, mass: 60, knockResist: 1, ccResist: 0.75,
    keepDist: 240, aura: '#ff8a2a', blood: '#ffb040',
    attacks: {
      feathers: { n: 7, spread: 1.0, time: 0.65, speed: 800, len: 950, dmg: 11, burn: { dps: 3, dur: 2 } },
      dive: { dist: 1000, speed: 1400, time: 0.8, width: 150, dmg: 24, trailDps: 6, trailLife: 3.5, burn: { dps: 4, dur: 2 }, cd: 6 },
      embers: { count: [6, 8], r: 95, time: 1.1, dmg: 15, burn: { dps: 3, dur: 2 } },
      rebirth: { eggPct: 0.12, time: 8, revivePct: 0.3, nova: { r: 360, time: 0.9, dmg: 30 } },
    },
    gap: [1.5, 2.5], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.8 }, music: 'boss',
  },
  thunder_qilin: {
    id: 'thunder_qilin', name: 'Lumikai the Thunder Qilin', subtitle: 'Thunderhorn Summit', biome: 'snow', hp: 2100, speed: 145, dmg: 26,
    r: 84, height: 330, sprite: 'bosses/thunder_qilin', ai: 'boss', boss: true, mass: 60, knockResist: 1, ccResist: 0.75,
    keepDist: 200, aura: '#ffe45a', blood: '#fff6c0',
    attacks: {
      stomp: { r: 220, time: 0.9, dmg: 26, stun: 0.5 },
      zigzag: { legs: 3, leg: 380, angle: 35, speed: 1500, time: 0.5, width: 130, dmg: 18 },
      orbs: { n: 3, speed: 260, dmg: 14, life: 5, homing: 1.6, chain: 2, chainR: 300, chainDmg: 8 },
      halo: { every: 2.6, r: 110, time: 1.0, dmg: 16 },
    },
    gap: [1.5, 2.5], phase2: { at: 0.5, speedMul: 1.2, gapMul: 0.78 }, music: 'boss',
  },
  panda_sage: {
    id: 'panda_sage', name: 'Bamboro the Panda Sage', subtitle: 'Whispering Bamboo Grove', biome: 'forest', hp: 1900, speed: 115, dmg: 26,
    r: 86, height: 340, sprite: 'bosses/panda_sage', ai: 'boss', boss: true, mass: 70, knockResist: 1, ccResist: 0.7,
    keepDist: 170, aura: '#a8f070', blood: '#e8f8d0',
    attacks: {
      spin: { r: 240, time: 0.85, dmg: 16, hits: 2, gap: 0.3 },
      roll: { time: 0.85, speed: 900, width: 160, dmg: 24 },
      spikes: { n: 3, len: 900, width: 90, time: 0.9, dmg: 20, root: 0.6 },
      meditate: { time: 3.0, healPct: 0.15, breakPct: 0.07, cd: 16, stagger: 1.8, dazedTaken: 1.25 },
    },
    gap: [1.5, 2.5], phase2: { at: 0.5, speedMul: 1.2, gapMul: 0.75 }, music: 'boss',
  },
  lotus_koi: {
    id: 'lotus_koi', name: 'Rinnari the Lotus Koi Empress', subtitle: 'Lotus Bog Palace', biome: 'mire', hp: 2200, speed: 125, dmg: 26,
    r: 90, height: 320, sprite: 'bosses/lotus_koi', ai: 'boss', boss: true, mass: 70, knockResist: 1, ccResist: 0.75,
    keepDist: 260, hover: 10, aura: '#7fd8ff', blood: '#bff0ff',
    attacks: {
      bubbles: { n: 10, speed: 300, dmg: 9, life: 4, slow: 0.35 },
      jet: { time: 0.85, dur: 1.3, dmg: 12, width: 40, len: 1100, sweep: 0.7 },
      splash: { dig: 0.6, speed: 600, maxT: 1.6, r: 200, time: 0.95, dmg: 28, cd: 9 },
    },
    gap: [1.5, 2.5], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.8 }, music: 'boss',
  },
  // ------------------------------------------------------------------ V5 beast bosses (kits in src/game/bosses_v5.js)
  dream_baku: {
    id: 'dream_baku', name: 'Mumu the Dream-Eater Baku', subtitle: 'Dreamveil Grove', biome: 'mire', hp: 2200, speed: 110, dmg: 26,
    r: 92, height: 330, sprite: 'bosses/dream_baku', ai: 'boss', boss: true, mass: 70, knockResist: 1, ccResist: 0.75,
    keepDist: 240, aura: '#c8a0ff', blood: '#e0c8ff',
    attacks: {
      bubbles: { n: 8, speed: 200, dmg: 12, life: 5, spin: 0.5, slow: 0.25 },
      snore: { r: 220, time: 1.0, dmg: 24, wave: { r1: 700, speed: 380, width: 60, dmg: 14 } },
      puddles: { count: 3, r: 120, time: 1.0, dmg: 8, life: 6, slow: 0.45 },
      plush: { summon: 3, pool: ['dream_plush'], max: 7, cd: 14 },
    },
    gap: [1.5, 2.5], phase2: { at: 0.5, speedMul: 1.15, gapMul: 0.8 }, music: 'boss',
  },
  lion_dog: {
    id: 'lion_dog', name: 'Shishimaru the Lion-Dog Guardian', subtitle: 'Thousand-Step Shrine', biome: 'castle', hp: 2500, speed: 125, dmg: 28,
    r: 88, height: 330, sprite: 'bosses/lion_dog', ai: 'boss', boss: true, mass: 70, knockResist: 1, ccResist: 0.8,
    keepDist: 200, aura: '#ffd88a', blood: '#ffe8b0',
    attacks: {
      roll: { time: 0.85, speed: 1000, width: 170, dmg: 26 },
      roar: { r: 230, time: 0.95, dmg: 26, wave: { r1: 680, speed: 450, width: 56, dmg: 14 } },
      rockfall: { count: [6, 8], r: 100, time: 1.1, dmg: 16 },
      pup: { summon: 1, pool: ['stone_pup'], max: 9, cd: 30 },
    },
    gap: [1.5, 2.5], phase2: { at: 0.5, speedMul: 1.12, gapMul: 0.8 }, music: 'boss',
  },
  scarab_pharaoh: {
    id: 'scarab_pharaoh', name: 'Scarabus the Sun-Beetle Pharaoh', subtitle: 'Sunken Dune Tomb', biome: 'desert', hp: 2500, speed: 120, dmg: 28,
    r: 92, height: 330, sprite: 'bosses/scarab_pharaoh', ai: 'boss', boss: true, mass: 80, knockResist: 1, ccResist: 0.8,
    keepDist: 230, aura: '#ffd24a', blood: '#c8e05a',
    attacks: {
      burrow: { dig: 0.6, speed: 560, maxT: 1.6, r: 210, time: 0.95, dmg: 30, cd: 9 },
      sunball: { time: 0.9, speed: 900, width: 180, dmg: 26 },
      vortex: { n: 2, r: 130, time: 0.9, life: 5, dps: 8, pull: 120, cd: 9 },
      laser: { time: 1.0, dur: 2.0, dmg: 14, width: 48, len: 1300, sweep: 1.6 },
      guards: { summon: 3, pool: ['beetle_guard'], max: 7, cd: 15 },
    },
    gap: [1.5, 2.5], phase2: { at: 0.5, speedMul: 1.12, gapMul: 0.8 }, music: 'boss',
  },
  cloud_whale: {
    id: 'cloud_whale', name: 'Nimbulo the Cloud Whale', subtitle: 'Skyharbor', biome: 'sky', hp: 2600, speed: 110, dmg: 28,
    r: 100, height: 320, sprite: 'bosses/cloud_whale', ai: 'boss', boss: true, mass: 90, knockResist: 1, ccResist: 0.8,
    keepDist: 260, hover: 12, aura: '#8fd0ff', blood: '#dff4ff',
    attacks: {
      spout: { count: [7, 9], r: 95, time: 1.1, dmg: 14 },
      dive: { rise: 0.7, passes: 2, time: 0.85, speed: 1600, width: 200, dmg: 24, cd: 13, land: { r: 230, time: 0.9, dmg: 20 } },
      tail: { r: 260, time: 0.85, dmg: 24, wave: { r1: 640, speed: 420, width: 56, dmg: 13 } },
      storm: { every: 3, count: 3, r: 100, time: 1.0, dmg: 16, stun: 0.5 },
    },
    gap: [1.6, 2.6], phase2: { at: 0.5, speedMul: 1.12, gapMul: 0.8 }, music: 'boss',
  },
  star_jelly: {
    id: 'star_jelly', name: 'Lumedusa the Star Jelly', subtitle: 'Starfall Lagoon', biome: 'crystal', hp: 2400, speed: 115, dmg: 26,
    r: 86, height: 330, sprite: 'bosses/star_jelly', ai: 'boss', boss: true, mass: 60, knockResist: 1, ccResist: 0.75,
    keepDist: 230, hover: 14, aura: '#9fd8ff', blood: '#dff4ff',
    attacks: {
      tentacle: { r: 230, time: 0.9, dmg: 22, stun: 0.6 },
      starfall: { count: [6, 8], r: 95, time: 1.1, dmg: 15 },
      orbit: { n: 6, r: 230, dur: 5, dmg: 10, speed: 1.6, cd: 10 },
      chain: { time: 0.8, dmg: 14, n: 2, chainR: 320, chainDmg: 9 },
      split: { n: 3, minion: 'mini_jelly' },
    },
    gap: [1.5, 2.5], phase2: { at: 0.5, speedMul: 1.12, gapMul: 0.8 }, music: 'boss',
  },
};

/** Global balance knobs on top of the GDD numbers (1 = GDD). Boss fights with 4 CPU heroes last ~20-40 s at 1.0. */
// bossHp 1.8: with GDD boss HP, parties melted bosses in ~25 s; 1.8 gives ~45-70 s fights.
export const ENEMY_TUNING = { monsterHp: 1, eliteHp: 1, bossHp: 1.8, dmg: 1 };

for (const k in ENEMIES) { const e = ENEMIES[k]; e.sprite = e.sprite || 'enemies/' + k; e.boss = false; e.elite = !!e.elite; }
for (const k in MINIONS) { const e = MINIONS[k]; e.boss = false; e.elite = false; }
/** MARCH mode (game/march.js): Yellow Turban rebels - humans only, never in the random biome pools. */
export const MARCH_FOES = {
  yt_spear: {
    id: 'yt_spear', name: 'Yellow Turban Spearman', biome: 'march', hp: 34, speed: 150, dmg: 9, r: 24, height: 119,
    ai: 'chaser', windup: 0.45, range: 92, arc: 70, cooldown: 1.15, blood: '#c0392b', death: 'smoke',
  },
  yt_archer: {
    id: 'yt_archer', name: 'Yellow Turban Archer', biome: 'march', hp: 24, speed: 125, dmg: 8, r: 20, height: 122,
    ai: 'archer', keepDist: 400, aimTime: 0.6, cooldown: 2.0, projSpeed: 680, arrowColor: '#f1dfb0', blood: '#c0392b', death: 'smoke',
  },
  yt_brute: {
    id: 'yt_brute', name: 'Yellow Turban Brute', biome: 'march', hp: 240, speed: 105, dmg: 22, swingDmg: 14, chargeDmg: 18,
    r: 44, height: 211, ai: 'brute', elite: true, slamR: 170, slamTime: 0.9, chargeTime: 0.7, chargeSpeed: 740,
    chargeDist: 600, range: 120, arc: 110, windup: 0.6, cooldown: 1.6, slamEvery: 5, chargeEvery: 7,
    mass: 6, knockResist: 0.75, ccResist: 0.4, blood: '#c0392b', death: 'smoke',
  },
  // 2026-10-24 (user: "แต่ละด่านควรมีตัว elite มาสู้ ให้ออกแบบตัวมอนสเตอร์เพิ่มและอีลิตใหม่ๆ"): 2 regulars + 2 elites
  yt_raider: {   // throws a spinning hand-axe that flies back to him
    id: 'yt_raider', name: 'Yellow Turban Axe Raider', biome: 'march', hp: 28, speed: 155, dmg: 9, r: 20, height: 120,
    ai: 'raider', keepDist: 380, aimTime: 0.5, cooldown: 2.2, boomDist: 540, boomSpeed: 760, blood: '#c0392b', death: 'smoke',
  },
  yt_priest: {   // Taoist healer: patches up the bandits around him, throws talisman orbs
    id: 'yt_priest', name: 'Yellow Turban Taoist Priest', biome: 'march', hp: 30, speed: 110, dmg: 9, r: 20, height: 155,
    ai: 'shaman', keepDist: 430, healR: 240, heal: 14, healEvery: 4, orbSpeed: 300, castTime: 0.5, cooldown: 2.6,
    blood: '#c0392b', death: 'smoke', glow: '#ffd84a', glowR: 120,
  },
  yt_captain: {   // ELITE: armoured officer, 3-hit dao combo + shield dash
    id: 'yt_captain', name: 'Yellow Turban Captain', biome: 'march', hp: 320, speed: 118, dmg: 14, dashDmg: 20, r: 42, height: 206,
    ai: 'knight', elite: true, comboHits: 3, arc: 110, range: 145, windup: 0.5, comboTime: 0.38, dashTime: 0.7,
    dashDist: 460, dashSpeed: 1100, cooldown: 1.8, dashEvery: 6, mass: 6, knockResist: 0.75, ccResist: 0.4,
    blood: '#c0392b', death: 'smoke', glow: '#ffcc33', glowR: 140,
  },
  yt_sorcerer: {   // ELITE: Zhang Jiao's disciple - homing lightning talismans, calls 2 spearmen at a time
    id: 'yt_sorcerer', name: 'Yellow Turban Sorcerer', biome: 'march', hp: 210, speed: 105, dmg: 13, r: 30, height: 179,
    ai: 'mage', elite: true, keepDist: 440, orbSpeed: 290, homing: 1.8, castTime: 0.6, cooldown: 2.4, orbColor: '#ffe04a',
    summonId: 'yt_spear', summonEvery: 9, summonCount: 2, summonMax: 6,
    mass: 4, knockResist: 0.5, ccResist: 0.3, blood: '#c0392b', death: 'smoke', glow: '#ffe04a', glowR: 160,
  },
  // 2026-10-24 (user: "ลองสร้างเพิ่มโจรผ้าเหลือง ดาบใหญ่ ดาบโล่ ระเบิด อีลิตเพิ่ม2 ตัว"): 3 regulars + 2 elites, each with 4 poses + a Milo walk
  yt_greatsword: {   // two-handed great dao: slow, wide, heavy cut
    id: 'yt_greatsword', name: 'Yellow Turban Great-Sword', th: 'โจรผ้าเหลืองดาบใหญ่', biome: 'march', hp: 48, speed: 135, dmg: 16, r: 24, height: 143,
    ai: 'chaser', windup: 0.65, range: 125, arc: 130, cooldown: 1.6, mass: 2, knockResist: 0.3, blood: '#c0392b', death: 'smoke',
  },
  yt_shield: {   // sabre + sun shield: blocks shots from the front (60 % off), a shield rush and a sabre sweep
    id: 'yt_shield', name: 'Yellow Turban Shieldman', th: 'โจรผ้าเหลืองดาบโล่', biome: 'march', hp: 50, speed: 125, dmg: 11, sweepDmg: 10, thrustDmg: 10,
    r: 24, height: 121, ai: 'anubis', dashTime: 0.6, dashDist: 360, dashSpeed: 900, dashEvery: 9, sweepR: 125, sweepTime: 0.6, sweepEvery: 8,
    range: 110, arc: 90, windup: 0.5, cooldown: 1.5, shield: 0.4, mass: 3, knockResist: 0.4, blood: '#c0392b', death: 'smoke',
  },
  yt_bomber: {   // lobs clay fire-pots that burst and burn; keeps his distance
    id: 'yt_bomber', name: 'Yellow Turban Bomber', th: 'โจรผ้าเหลืองมือระเบิด', biome: 'march', hp: 26, speed: 140, dmg: 11, r: 20, height: 119,
    ai: 'fireimp', keepDist: 380, blinkEvery: 999, blinkTime: 0.4, castTime: 0.55, cooldown: 2.8, lobTime: 0.95, lobR: 95,
    burn: { dps: 4, dur: 3 }, blood: '#c0392b', death: 'smoke',
  },
  yt_berserker: {   // ELITE: twin axes, a fast 4-hit chop flurry + a leaping rush
    id: 'yt_berserker', name: 'Yellow Turban Berserker', th: 'คลั่งผ้าเหลือง', biome: 'march', hp: 300, speed: 140, dmg: 12, dashDmg: 18, r: 40, height: 195,
    ai: 'knight', elite: true, comboHits: 4, arc: 120, range: 135, windup: 0.4, comboTime: 0.3, dashTime: 0.6,
    dashDist: 480, dashSpeed: 1200, cooldown: 1.6, dashEvery: 5, mass: 6, knockResist: 0.7, ccResist: 0.4,
    blood: '#c0392b', death: 'smoke', glow: '#ff9a3a', glowR: 140,
  },
  yt_general: {   // ELITE: armoured ji general - big halberd sweep, charge, armour blocks frontal shots (50 % off)
    id: 'yt_general', name: 'Yellow Turban General', th: 'ขุนพลผ้าเหลือง', biome: 'march', hp: 380, speed: 115, dmg: 20, sweepDmg: 17, thrustDmg: 14,
    r: 44, height: 209, ai: 'anubis', elite: true, dashTime: 0.7, dashDist: 500, dashSpeed: 1100, dashEvery: 6,
    sweepR: 185, sweepTime: 0.8, sweepEvery: 5, range: 165, arc: 60, windup: 0.5, cooldown: 1.6, shield: 0.5,
    mass: 7, knockResist: 0.8, ccResist: 0.45, blood: '#c0392b', death: 'smoke', glow: '#ffd060', glowR: 150,
  },
  // DUEL champion of stage 1 (user 2026-10-24: "ของบอทด่าน 1 ให้ดึงตัว Dianwei 5 มา ให้ตัวใหญ่ขึ้นแค่ 20%"): art
  // assets/BOT/dianwei_dw_05 (idle / walk / windup / strike padded to one canvas); height = the Dian Wei hero x1.2
  duel_dianwei: {
    id: 'duel_dianwei', name: 'Dian Wei', th: 'เตียนอุย', bot: 'dianwei_dw_05', biome: 'march', hp: 330, speed: 125, dmg: 12, dashDmg: 17,
    r: 30, height: 152, ai: 'knight', elite: true, champion: true, comboHits: 3, arc: 120, range: 150, windup: 0.5, comboTime: 0.36,
    dashTime: 0.65, dashDist: 460, dashSpeed: 1100, cooldown: 1.6, dashEvery: 5, mass: 8, knockResist: 0.85, ccResist: 0.5,
    blood: '#c0392b', death: 'smoke', glow: '#ff8a3a', glowR: 140,
  },
};
for (const k in MARCH_FOES) { const e = MARCH_FOES[k]; e.sprite = 'enemies/' + k; e.boss = false; e.elite = !!e.elite; }
// Milo-rule 7-frame walks (assets/src/march/make_walks_foes.py + cut_walks_foes.py): walk = frame count, walkK = H(walk_0) / H(idle)
const MARCH_WALK_K = {'yt_spear': 0.987, 'yt_archer': 0.99, 'yt_raider': 0.997, 'yt_priest': 1.0, 'yt_brute': 1.0, 'yt_captain': 0.98, 'yt_sorcerer': 0.993, 'yt_greatsword': 0.996, 'yt_shield': 1.0, 'yt_berserker': 1.0, 'yt_bomber': 0.983, 'yt_general': 1.0};
for (const k in MARCH_WALK_K) if (MARCH_FOES[k]) Object.assign(MARCH_FOES[k], { walk: 7, walkK: MARCH_WALK_K[k] });
Object.assign(MARCH_FOES, CH1_FOES, CH1_CHAMPIONS); Object.assign(BOSSES, CH1_BOSSES); Object.assign(MARCH_FOES, ZS2_FOES); Object.assign(BOSSES, ZS2_BOSSES); Object.assign(MARCH_FOES, PANDA_FOES); Object.assign(BOSSES, PANDA_BOSSES); Object.assign(MARCH_FOES, FISH_FOES); Object.assign(BOSSES, fishBoss(BOSSES.lotus_koi)); Object.assign(MARCH_FOES, WHALE_FOES); Object.assign(BOSSES, whaleBoss(BOSSES.cloud_whale)); Object.assign(MARCH_FOES, JELLY_FOES); Object.assign(BOSSES, jellyBoss(BOSSES.star_jelly)); Object.assign(MARCH_FOES, TIGER_FOES); Object.assign(BOSSES, TIGER_BOSSES); Object.assign(BOSSES, NB_BOSSES);
BOSSES.ev_panda.attacks = Object.assign({}, BOSSES.panda_sage.attacks, { embers: { count: [5, 7], r: 110, time: 1.1, dmg: 16, burn: { dps: 4, dur: 3 } }, horn: { summon: [2, 3], pool: PANDA_POOL.slice(0, 5), max: 5 } });   // the panda event boss: the old kit + teapot rain + the war drum

Object.assign(MARCH_FOES, EXD_FOES); Object.assign(BOSSES, EXD_BOSSES);   // after the sprite / walk pass above: the dungeon foes keep their own art sizes   // Chapter 1 (data/enemies_ch1.js)
Object.assign(MARCH_FOES, DRAGON_FOES, QILIN_FOES, YTN_FOES, WILD_FOES, BANDIT_FOES); Object.assign(BOSSES, DRAGON_BOSSES, QILIN_BOSSES, WILD_ALPHAS, BANDIT_BOSSES);   // (the BOT Yellow Turbans, data/enemies_ytbot.js, are out since 2026-10-29: "เอาตัวจาก bot ออกทั้งหมด ไม่ใช้")  · the dragon stage (data/enemies_dragon.js)
for (const id in DRAGON_BORROW) for (const src in DRAGON_BORROW[id]) for (const a of DRAGON_BORROW[id][src]) if (BOSSES[src]) BOSSES[id].attacks[a] = BOSSES[src].attacks[a];   // borrowed move numbers (only Xu Zhu's now; the rest are written in data/enemies_dragon.js)
// GIANTS (user 2026-11-01: "ตัวละครยักษ์ ยังไม่เห็นเพิ่มขนาดตัวจริงๆเลย เพิ่มเลย"): the giant foes are drawn clearly bigger than the
// other elites (height x k, body radius x sqrt k); the walk keeps its own walkK so it scales with them.
export const GIANT_SCALE = { zs2_34: 1.4, ytz2_4: 1.35, ytn_e3: 1.3 };
for (const id in GIANT_SCALE) { const e = MARCH_FOES[id]; if (!e) continue; const k = GIANT_SCALE[id]; e.height = Math.round(e.height * k); e.r = Math.round((e.r || 30) * Math.sqrt(k)); e.mass = (e.mass || 3) * k; }
// POSE SIZE = WALK SIZE (user 2026-11-01: "มอนเตอร์ตอนจะโจมตีมันตัวใหญ่มาก ปรับให้มันขนาดเดิม"): the install scripts set height from the tallest pose canvas and walkK brought the walk back down,
// but drawSprite scales every pose from frame 0's box, so standing / attacking drew up to 1.39x the walk. height now = the walking size for all poses (hero-art foes with walkPrefix are tuned on their own).
for (const T of [MARCH_FOES, BOSSES]) for (const id in T) { const d = T[id]; if (d.walk && d.walkK && d.walkK < 1 && !d.walkPrefix) { d.height = Math.round(d.height * d.walkK); if (d.spriteH) d.spriteH = Math.round(d.spriteH * d.walkK); d.walkK = 1; } }
export const ALL_ENEMIES = Object.assign({}, ENEMIES, MINIONS, MARCH_FOES, BOSSES);
export const ENEMY_IDS = Object.keys(ENEMIES);
export const BOSS_BY_BIOME = {};   // old TK4 biome bosses: out (2026-10-30)
/**
 * V4: boss rotation per biome (first = the classic boss). A run rolls one boss per act biome (run.bossPick, game/run.js),
 * so every boss here is reachable in normal Adventure play. Volcano and the rift keep their single boss.
 */
export const BOSS_ROTATION = {};   // old TK4 biome bosses: out (2026-10-30)

/**
 * World Boss prep (docs/design/story_territory_worldboss.md §5): every boss def carries `worldBoss` tunables, OFF by
 * default. A future World Boss room sets world.worldBoss = {on: true, players, ...overrides}; game/bosses.js setupBoss
 * then scales HP (hpScale x (1 + perPlayerHp x (players - 1))) and damage (dmgScale), starts the enrage timer
 * (enrageAt s -> x enrageDmg damage, x enrageSpeed attack speed) and, with noDeath, keeps the boss alive at 1 HP
 * (the shared HP pool lives on the server). Normal Adventure / Explore fights never set world.worldBoss.
 */
export const WORLD_BOSS_DEFAULTS = { hpScale: 1, dmgScale: 1, perPlayerHp: 0, enrageAt: 0, enrageDmg: 2, enrageSpeed: 1.3, noDeath: false };
for (const k in BOSSES) BOSSES[k].worldBoss = Object.assign({}, WORLD_BOSS_DEFAULTS, BOSSES[k].worldBoss || null);
// Bamboro's copies (game/enemy_panda.js): his art tinted, not in BOSSES so the codex never lists them; panda: false = no event loot; phase2.at -1 = never turns phase 2
ALL_ENEMIES.ev_panda_clone = Object.assign({}, BOSSES.ev_panda, { id: 'ev_panda_clone', th: 'ร่างแยกบัมโบโร่', name: 'Bamboro Copy', clone: true, panda: false, cloneTint: '#5ad06a', music: null, phase2: { at: -1 },
  attacks: Object.assign({}, BOSSES.ev_panda.attacks, { horn: undefined }) });
/** Ids of the monsters tagged with a biome (normal + elite), e.g. enemiesOfBiome('snow'). */
export function enemiesOfBiome(biome) { return ENEMY_IDS.filter((id) => ENEMIES[id].biome === biome); }
/**
 * Suggested V2 spawn rosters (same shape as data/biomes.js pool / elites / boss / unlock / cost).
 * 4 normal monsters + 1 elite + boss per biome, like the first three biomes.
 */
export const BIOME_ROSTER = {};   // old TK4 biome rosters: out (2026-10-30)
