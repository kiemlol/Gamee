// V9 story-only monsters of Explore Volumes 2-4 (docs/STORY_V9.md §9, §11e). Pure data, merged into
// game/explore_monsters.js EXPLORE_MONSTERS and registered by registerExploreMonsters() into data/enemies.js ALL_ENEMIES
// only (never ENEMIES / MINIONS / BOSSES), so roguelite biome pools, the Codex lists and the main game never spawn them.
// Each def CLONES an existing monster (its AI + attack numbers) and overrides name / look / stats: no new AI code.
//   base   cloned monster id          kind  'enemies' | 'bosses' | 'minions' (art folder: enemies/<id>, bosses/<id>;
//                                            minions: over.sprite or enemies/<id>; static minions: props/<id>)
//   vol    Explore volume (map page) - VOL_SCALE in rooms, Rare gear cap, the Book's "Story Monsters" page
//   kit    boss attack kit to reuse (KITS[id] = KITS[kit])     attacks  deep-merged into the cloned `attacks` (summon pools)
//   minions {baseMinionId: newId} summoned minion swap (eclipse kit: void_crystal -> ink_pot)
//   sticker phase-2 sticker text (def.phase2Sticker, read by the 9 boss kits)
// Stats are "Normal, Act 1" numbers like data/enemies.js; rooms add ACT_MULT (place danger) and VOL_SCALE (page).
// Art: enemies/<id>_0..3 and bosses/<id>_0..3 (all 36 drawn); a missing sheet falls back to the base frames + `tint`.

export const EXPLORE_MONSTERS_V9 = {
  // ---------------------------------------------------------------- Volume 2 · The Three Kingdoms
  ink_spearman: { base: 'skeleton_warrior', kind: 'enemies', vol: 2,
    over: { name: 'Ink Spearman', hp: 46, dmg: 11, speed: 128, range: 96, arc: 70, reassembleChance: 0.35, reassembleTime: 2.2, height: 110, blood: '#2a2050', death: 'smoke', glow: '#7a6bff', glowR: 60, tint: '#3a2a7a' } },
  ink_crossbow: { base: 'skeleton_archer', kind: 'enemies', vol: 2,
    over: { name: 'Ink Crossbowman', hp: 30, dmg: 9, speed: 120, keepDist: 400, projSpeed: 700, volley3Every: 3, arrowColor: '#9b8bff', height: 106, blood: '#2a2050', death: 'smoke', tint: '#3a2a7a' } },
  paper_tiger: { base: 'shadow_hound', kind: 'enemies', vol: 2,
    over: { name: 'Paper Tiger', hp: 38, dmg: 12, speed: 240, pounceDist: 420, fireVuln: 1.5, height: 86, blood: '#f1e6c8', death: 'smoke', glow: '#ffb03a', glowR: 50, tint: '#d8b070' } },
  lantern_ghost: { base: 'shadow_wisp', kind: 'enemies', vol: 2,
    over: { name: 'Lantern Ghost', hp: 20, dmg: 5, speed: 220, sanityDmg: 12, lightVuln: 2, height: 82, blood: '#ff8a5a', glow: '#ff7a3a', glowR: 120, tint: '#c04020' } },
  straw_hat_rebel: { base: 'dune_raider', kind: 'enemies', vol: 2,
    over: { name: 'Straw-Hat Rebel', hp: 28, dmg: 9, speed: 150, boomDist: 520, height: 104, blood: '#c03030', death: 'smoke', tint: '#c8a030' } },
  jade_lion_pup: { base: 'crystal_golemite', kind: 'enemies', vol: 2,
    over: { name: 'Jade Lion Pup', hp: 64, dmg: 11, speed: 100, slamDmg: 12, shell: 0.5, shellHp: 0.45, height: 96, blood: '#7fe0a0', death: 'crystal', glow: '#7fffb0', glowR: 70, tint: '#3a9a5a' } },
  ink_crow: { base: 'vampire_bat', kind: 'enemies', vol: 2,
    over: { name: 'Ink Crow', hp: 14, dmg: 5, speed: 260, swarm: [4, 6], lifesteal: 1, height: 70, blood: '#2a2050', death: 'smoke', glow: '#7a6bff', glowR: 30, tint: '#2a2a4a' } },
  jade_lion: { base: 'crystal_golem', kind: 'enemies', vol: 2,
    over: { name: 'Jade Guardian Lion', subtitle: 'Guardian of the Jade Gate', hp: 400, dmg: 24, speed: 95, punchDmg: 15, spikeDmg: 18, shardDmg: 11, height: 200, blood: '#7fe0a0', death: 'crystal', glow: '#7fffb0', glowR: 160, tint: '#3a9a5a', elite: true } },
  hollow_general: { base: 'goblin_brute', kind: 'enemies', vol: 2,
    over: { name: 'The Hollow General', subtitle: 'An Ink Copy Without a Name', hp: 520, dmg: 24, speed: 100, swingDmg: 15, chargeDmg: 19, r: 40, height: 176, blood: '#2a2050', death: 'smoke', glow: '#7a6bff', glowR: 140, tint: '#2a4a3a', elite: true } },
  peerless_rider: { base: 'cursed_knight', kind: 'enemies', vol: 2,
    over: { name: 'Zhan the Peerless Rider', subtitle: 'Holder of Tiger Gate Pass', hp: 600, dmg: 18, speed: 125, dashDmg: 26, dashDist: 560, dashSpeed: 1250, dashEvery: 5, r: 42, height: 190, blood: '#c03030', death: 'smoke', glow: '#ff5a3a', glowR: 140, tint: '#a02020', elite: true } },
  dong_mo: { base: 'goblin_king', kind: 'bosses', vol: 2, kit: 'goblin_king',
    over: { name: 'Dong Mo the Ink Tyrant', subtitle: 'Tyrant of the Endless War', hp: 2600, dmg: 26, speed: 120, aura: '#7a6bff', blood: '#2a2050', tint: '#3a2a7a' },
    attacks: { horn: { pool: ['ink_spearman', 'ink_spearman', 'ink_crossbow', 'straw_hat_rebel'] } }, sticker: 'THE WAR NEVER ENDS!' },
  mojiao: { base: 'storm_griffin', kind: 'bosses', vol: 2, kit: 'storm_griffin',
    over: { name: 'Mojiao, the Ink Dragon of the River', subtitle: 'The River Made of Ink', hp: 3000, dmg: 28, speed: 140, aura: '#7a6bff', blood: '#2a2050', tint: '#3a2a7a' },
    sticker: 'THE RIVER RISES!' },
  // ---------------------------------------------------------------- Volume 3 · The Neverdawn Sea
  storm_gull: { base: 'harpy', kind: 'enemies', vol: 3,
    over: { name: 'Storm Gull', hp: 24, dmg: 9, speed: 230, clawDmg: 7, height: 86, blood: '#f0f0f0', death: 'feathers', tint: '#a0a8b8' } },
  drowned_deckhand: { base: 'mummy', kind: 'enemies', vol: 3,
    over: { name: 'Drowned Deckhand', hp: 64, dmg: 10, speed: 95, swingDmg: 7, fireVuln: 1.3, height: 112, blood: '#5ad8c8', death: 'smoke', glow: '#5affd0', glowR: 60, tint: '#3a8a8a' } },
  cannon_crab: { base: 'swamp_frog', kind: 'enemies', vol: 3,   // cannonballs: no poison (applyPoison skips dps 0)
    over: { name: 'Cannon Crab', hp: 30, dmg: 8, speed: 150, keepDist: 380, spitSpeed: 600, poison: { dps: 0, dur: 0 }, height: 78, blood: '#ff7a3a', death: 'goo', tint: '#c04020' } },
  puffer_bomb: { base: 'mushroom_bomber', kind: 'enemies', vol: 3,
    over: { name: 'Puffer Bomb', hp: 22, dmg: 20, speed: 130, blastR: 115, height: 76, blood: '#ffd23f', death: 'goo', tint: '#d8b030' } },
  ink_shark: { base: 'sand_worm', kind: 'enemies', vol: 3,
    over: { name: 'Ink Shark', hp: 44, dmg: 15, height: 170, spriteH: 60, blood: '#3a2a6a', death: 'smoke', glow: '#7a6bff', glowR: 60, tint: '#2a3a6a' } },
  sky_jelly: { base: 'storm_sprite', kind: 'enemies', vol: 3,
    over: { name: 'Sky Jelly', hp: 24, dmg: 10, speed: 150, height: 90, death: 'storm', glow: '#9fe0ff', glowR: 120, tint: '#7ab8e0' } },
  sky_angler: { base: 'eye_watcher', kind: 'enemies', vol: 3,
    over: { name: 'Lantern Angler', hp: 42, dmg: 15, speed: 80, height: 100, blood: '#3a6a9a', death: 'goo', glow: '#ffe08a', glowR: 150, tint: '#2a4a7a' } },
  figurehead: { base: 'stone_gargoyle', kind: 'enemies', vol: 3,
    over: { name: 'The Figurehead', subtitle: 'Guardian of the Drowned Flagship', hp: 560, dmg: 22, speed: 115, clawDmg: 14, gustDmg: 12, height: 196, blood: '#c8a878', death: 'stone', glow: '#5affd0', glowR: 120, tint: '#8a6a4a', elite: true } },
  bosun_barnacle: { base: 'goblin_brute', kind: 'enemies', vol: 3,
    over: { name: 'Bosun Barnacle', subtitle: 'Bosun of the Neverdawn', hp: 560, dmg: 24, speed: 100, swingDmg: 15, chargeDmg: 20, height: 182, blood: '#5ad8c8', death: 'smoke', glow: '#5affd0', glowR: 100, tint: '#3a7a7a', elite: true } },
  coral_colossus: { base: 'bog_troll', kind: 'enemies', vol: 3,
    over: { name: 'Coral Colossus', subtitle: 'Thief of the Sirens\' Song', hp: 580, dmg: 22, speed: 100, hurlDmg: 16, regen: 0.012, regenStop: 3, height: 196, blood: '#ff8a6a', death: 'stone', glow: '#7a6bff', glowR: 110, tint: '#c05a3a', elite: true } },
  old_inkjaw: { base: 'toad_king', kind: 'bosses', vol: 3, kit: 'toad_king',
    over: { name: 'Old Inkjaw the Kraken', subtitle: 'At the Bottom of the Whirlpool', hp: 3200, dmg: 26, speed: 110, aura: '#7a6bff', blood: '#3a2a6a', tint: '#3a3a8a' },
    attacks: { croak: { pool: ['cannon_crab'] } }, sticker: 'INK CLOUD!' },
  captain_neverdawn: { base: 'bone_duke', kind: 'bosses', vol: 3, kit: 'bone_duke',
    over: { name: 'Captain Neverdawn', subtitle: 'Master of the Eternal Night', hp: 3400, dmg: 28, speed: 125, aura: '#5affd0', blood: '#2a3a6a', tint: '#2a3a5a' },
    attacks: { raise: { pool: ['drowned_deckhand'] } }, sticker: 'NO DAWN!' },
  // ---------------------------------------------------------------- Volume 4 · The Last Page
  frost_moth: { base: 'ice_wraith', kind: 'enemies', vol: 4,
    over: { name: 'Frost Moth', hp: 22, dmg: 7, speed: 200, chill: 1.2, height: 84, blood: '#dff2ff', death: 'frost', glow: '#bfe8ff', glowR: 110, tint: '#bfe8ff' } },
  inkling: { base: 'void_imp', kind: 'enemies', vol: 4,
    over: { name: 'Inkling', hp: 28, dmg: 9, speed: 170, height: 80, blood: '#2a2050', death: 'smoke', glow: '#7a6bff', glowR: 80, tint: '#2a2a5a' } },
  bookworm: { base: 'lava_salamander', kind: 'enemies', vol: 4,
    over: { name: 'Bookworm', hp: 34, dmg: 9, speed: 230, trail: { dps: 5, life: 3 }, fireVuln: 1.3, height: 74, blood: '#2a2050', death: 'smoke', glow: '#7a6bff', glowR: 40, tint: '#7a5a3a' } },
  tin_soldier: { base: 'yeti_cub', kind: 'enemies', vol: 4,
    over: { name: 'Tin Soldier', hp: 52, dmg: 10, speed: 125, height: 104, blood: '#c0c8d8', death: 'shards', tint: '#c03a3a' } },
  frost_scribe: { base: 'snow_shaman', kind: 'enemies', vol: 4,
    over: { name: 'Frost Scribe', hp: 30, dmg: 10, speed: 105, lobR: 85, chill: 1.8, height: 108, blood: '#bfe6ff', death: 'frost', glow: '#9fe8ff', glowR: 110, tint: '#9fc8e8' } },
  encyclopedia: { base: 'obsidian_beetle', kind: 'enemies', vol: 4,
    over: { name: 'Encyclopedia Beetle', hp: 80, dmg: 14, speed: 110, swingDmg: 9, armor: 0.6, height: 92, blood: '#8a6a4a', death: 'shards', tint: '#7a4a2a' } },
  ink_blot: { base: 'magma_slime', kind: 'enemies', vol: 4,
    over: { name: 'Ink Blot', hp: 36, dmg: 10, speed: 120, split: { id: 'ink_blotlet', n: 2 }, height: 80, blood: '#2a2050', death: 'smoke', glow: '#7a6bff', glowR: 80, tint: '#2a2a5a' } },
  ink_blotlet: { base: 'magma_slimelet', kind: 'minions', vol: 4,   // no own art: the Ink Blot sheet, drawn small
    over: { name: 'Ink Blotlet', sprite: 'enemies/ink_blot', hp: 12, dmg: 5, speed: 150, height: 50, blood: '#2a2050', death: 'smoke', glow: '#7a6bff', glowR: 40, tint: '#2a2a5a' } },
  bookend_golem: { base: 'lava_golem', kind: 'enemies', vol: 4,
    over: { name: 'Bookend Golem', subtitle: 'Keeper of the Bindery', hp: 600, dmg: 24, speed: 100, punchDmg: 15, eruptDmg: 16, burn: null, height: 200, blood: '#c8a050', death: 'rock', glow: '#ffb050', glowR: 150, tint: '#a08050', elite: true } },
  shelf_troll: { base: 'frost_troll', kind: 'enemies', vol: 4,
    over: { name: 'Shelf Troll', subtitle: 'Quillan\'s Doorkeeper', hp: 640, dmg: 24, speed: 105, swingDmg: 15, spikeDmg: 18, height: 196, blood: '#bfe6ff', death: 'frost', glow: '#bfe8ff', glowR: 120, tint: '#8a9ab8', elite: true } },
  red_ink_reaper: { base: 'nightmare_reaper', kind: 'enemies', vol: 4,
    over: { name: 'The Red-Ink Reaper', subtitle: 'The Editor Who Crosses Everything Out', hp: 620, dmg: 22, speed: 130, height: 196, blood: '#c02020', death: 'smoke', glow: '#ff3a3a', glowR: 160, tint: '#a02020', elite: true } },
  hush_owl: { base: 'yeti_king', kind: 'bosses', vol: 4, kit: 'yeti_king',
    over: { name: 'Hush, the Gloom-Bound Owl', subtitle: 'The Silence of the Stacks', hp: 3200, dmg: 26, speed: 120, aura: '#bfe8ff', blood: '#dff2ff', tint: '#8aa8d8' },
    attacks: { howl: { pool: ['frost_moth'] } }, sticker: 'SHHHHHH!' },
  quillan_unending: { base: 'eclipse_colossus', kind: 'bosses', vol: 4, kit: 'eclipse_colossus',
    over: { name: 'Quillan, the Unending', subtitle: 'Every Unfinished Story', hp: 4200, dmg: 30, speed: 70, aura: '#7a6bff', blood: '#2a2050', tint: '#3a2a7a' },
    minions: { void_crystal: 'ink_pot' }, sticker: 'NO ENDINGS!' },
  ink_pot: { base: 'void_crystal', kind: 'minions', vol: 4,   // Quillan's crystals: drain like the Void Crystal (art props/ink_pot)
    over: { name: 'Ink Pot', sprite: 'props/ink_pot', glow: '#7a6bff', blood: '#2a2050', tint: '#3a2a7a' } },
};
