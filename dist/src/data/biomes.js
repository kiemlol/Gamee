// Biomes, arena backgrounds and their hand-measured layouts (used by src/game/arena.js).
// Layout coordinates are NORMALIZED (0..1) over the painted 1536x1024 background; arena.js multiplies them by the
// world size (bg px x ARENA_SCALE = 2458 x 1638 world px), so the arena is larger than one screen (the camera scrolls).
//   bounds   walkable rect inside the painted walls/edges
//   obstacles painted solid things / irregular edges as circles {x, y, r} (r is a fraction of the world WIDTH)
//   lights   painted light sources {x, y, r (world px), color, i (intensity), flicker, fire (embers)}
//   torches  where to stand the biome's torch prop (torch_post / brazier / obelisk) — light + collision
//   props    hand-placed decorative sprites {id, x, y, h (world px), r (collision world px, 0 = none), flip, light}
//   altar    main altar (battle / survive / elite / treasure);  altars3 = Altar Capture;  bossAltars = boss rooms
//            (first = main, bottom-center where the party starts at bossPlayer)
//   player / bossSpawn / chest   spawn spots;  spawns = extra portal spots (painted gaps / entrances)

/** Background px -> world px. */
export const ARENA_SCALE = 1.6;

export const BIOMES = {
  forest: {
    id: 'forest', name: 'Whisperwood', act: 0,
    arenas: ['bg/arena_forest_1', 'bg/arena_forest_2'], bossBg: 'bg/boss_forest',
    ambient: 0.72, ambientColor: '#08102c', music: 'battle', bossMusic: 'boss',
    pool: { goblin_grunt: 40, goblin_archer: 22, goblin_shaman: 10, mushroom_bomber: 14, shadow_wisp: 10 },
    // enemy id -> first map column it can appear in (early rooms are gentler)
    unlock: { mushroom_bomber: 1, goblin_shaman: 2 },
    cost: { goblin_grunt: 1, goblin_archer: 1, goblin_shaman: 1.4, mushroom_bomber: 1, shadow_wisp: 0.7 },
    elites: ['goblin_brute'], boss: 'goblin_king',
    decor: ['props/tree_big', 'props/tree_pine', 'props/bush', 'props/rock_mossy', 'props/stump', 'props/mushrooms_glow', 'props/fence_broken'],
    clutter: ['props/mushrooms_glow', 'props/bush', 'props/rock_mossy', 'props/stump'],
    torch: 'props/torch_post', torchLight: '#ffb050', glowColor: '#7fc8ff', portalColor: '#7a4cff', mapColor: '#c8f59a', emblem: 'leaf',
    quests: ['Lost in a Forest', 'Stop the Goblin Uprising', 'Mushroom Mayhem', 'Whispers in the Woods', 'The Goblin Toll Road', 'Sleepy Hollow Patrol'],
  },
  // OUR CAMP prototype (user 2026-10-22, docs/camp_arena design 2): a walled camp on a cliff, ONE gate on the right and a
  // rope bridge over the chasm. Not in any run roll (not in ACT / FIGHT_BIOMES): ?scene=training&biome=campfort
  campfort: {
    id: 'campfort', name: 'Our Camp', act: 0,
    arenas: ['bg/arena_camp_chasm'], bossBg: 'bg/arena_camp_chasm',
    ambient: 0.72, ambientColor: '#08102c', music: 'battle', bossMusic: 'boss',
    pool: { goblin_grunt: 40, goblin_archer: 22, goblin_shaman: 10, mushroom_bomber: 14, shadow_wisp: 10 },
    unlock: { mushroom_bomber: 1, goblin_shaman: 2 },
    cost: { goblin_grunt: 1, goblin_archer: 1, goblin_shaman: 1.4, mushroom_bomber: 1, shadow_wisp: 0.7 },
    elites: ['goblin_brute'], boss: 'goblin_king',
    decor: [], clutter: [],
    torch: 'props/torch_post', torchLight: '#ffb050', glowColor: '#7fc8ff', portalColor: '#7a4cff', mapColor: '#c8f59a', emblem: 'leaf',
    quests: ['Hold the Gate'],
  },
  // OUR CAMP v2 prototype (user 2026-10-22, docs/camp_arena design 1): log palisade camp, ONE gate on the right, plank
  // bridge over a river. Not in any run roll: ?scene=training&biome=campriver
  campriver: {
    id: 'campriver', name: 'Our Camp (River)', act: 0,
    arenas: ['bg/arena_camp_river'], bossBg: 'bg/arena_camp_river',
    ambient: 0.72, ambientColor: '#08102c', music: 'battle', bossMusic: 'boss',
    pool: { goblin_grunt: 40, goblin_archer: 22, goblin_shaman: 10, mushroom_bomber: 14, shadow_wisp: 10 },
    unlock: { mushroom_bomber: 1, goblin_shaman: 2 },
    cost: { goblin_grunt: 1, goblin_archer: 1, goblin_shaman: 1.4, mushroom_bomber: 1, shadow_wisp: 0.7 },
    elites: ['goblin_brute'], boss: 'goblin_king',
    decor: [], clutter: [],
    torch: 'props/torch_post', torchLight: '#ffb050', glowColor: '#7fc8ff', portalColor: '#7a4cff', mapColor: '#c8f59a', emblem: 'leaf',
    quests: ['Hold the Gate'],
  },
  // OUR CAMP v2 prototype (user 2026-10-22, docs/camp_arena design 1): log palisade camp, ONE gate on the right, plank
  // bridge over a river. Not in any run roll: ?scene=training&biome=campriver
  campsakura: {
    id: 'campsakura', name: 'Our Camp (Sakura)', act: 0,
    calm: true,   // training here: no flag pole / straw dummies (user 2026-10-22: future farm / chicken yard)
    arenas: ['bg/arena_camp_sakura'], bossBg: 'bg/arena_camp_sakura',
    ambient: 0.72, ambientColor: '#08102c', music: 'sakura', bossMusic: 'boss',   // NEW farm tune (core/audio.js 'sakura')
   
    pool: { goblin_grunt: 40, goblin_archer: 22, goblin_shaman: 10, mushroom_bomber: 14, shadow_wisp: 10 },
    unlock: { mushroom_bomber: 1, goblin_shaman: 2 },
    cost: { goblin_grunt: 1, goblin_archer: 1, goblin_shaman: 1.4, mushroom_bomber: 1, shadow_wisp: 0.7 },
    elites: ['goblin_brute'], boss: 'goblin_king',
    decor: [], clutter: [],
    torch: 'props/torch_post', torchLight: '#ffb050', glowColor: '#7fc8ff', portalColor: '#7a4cff', mapColor: '#c8f59a', emblem: 'leaf',
    quests: ['Hold the Gate'],
  },
  // OUR CAMP v2 prototype (user 2026-10-22, docs/camp_arena design 1): log palisade camp, ONE gate on the right, plank
  // bridge over a river. Not in any run roll: ?scene=training&biome=campriver
  castle: {
    id: 'castle', name: 'Ruined Castle', act: 1,
    arenas: ['bg/arena_castle_1', 'bg/arena_castle_2'], bossBg: 'bg/boss_castle',
    ambient: 0.74, ambientColor: '#110a24', music: 'battle', bossMusic: 'boss',
    pool: { skeleton_warrior: 38, skeleton_archer: 22, skeleton_mage: 12, vampire_bat: 16, shadow_wisp: 10 },
    unlock: { vampire_bat: 1, skeleton_mage: 2 },
    cost: { skeleton_warrior: 1, skeleton_archer: 1, skeleton_mage: 1.6, vampire_bat: 1.6, shadow_wisp: 0.7 },
    elites: ['cursed_knight'], boss: 'bone_duke',
    decor: ['props/pillar', 'props/pillar_broken', 'props/gravestone', 'props/barrel', 'props/crate', 'props/iron_cage', 'props/candles', 'props/rubble'],
    clutter: ['props/candles', 'props/rubble', 'props/barrel', 'props/crate', 'props/gravestone'],
    torch: 'props/brazier', torchLight: '#ff9a40', glowColor: '#ffb070', portalColor: '#8a4cff', mapColor: '#e6dcff', emblem: 'crown',
    quests: ['Unravel the Knight of Myth', 'Rattle the Bones', 'Halls of the Restless', 'The Duke\'s Guard', 'Candles in the Crypt', 'Exploring the Ruined Castle'],
  },
  rift: {
    id: 'rift', name: 'Eclipse Rift', act: 2,
    arenas: ['bg/arena_rift_1', 'bg/arena_rift_2'], bossBg: 'bg/boss_rift',
    ambient: 0.78, ambientColor: '#150826', music: 'battle', bossMusic: 'boss',
    pool: { void_imp: 30, shadow_hound: 26, eye_watcher: 16, shadow_wisp: 20 },
    unlock: { eye_watcher: 1 },
    cost: { void_imp: 1.1, shadow_hound: 1.2, eye_watcher: 1.6, shadow_wisp: 0.7 },
    elites: ['nightmare_reaper'], boss: 'eclipse_colossus',
    decor: ['props/crystal_cluster', 'props/floating_rock', 'props/statue_broken', 'props/void_thorns', 'props/dead_tree', 'props/obelisk'],
    clutter: ['props/crystal_cluster', 'props/void_thorns', 'props/rubble'],
    torch: 'props/obelisk', torchLight: '#8fb4ff', glowColor: '#b07aff', portalColor: '#b04cff', mapColor: '#dcb0ff', emblem: 'moon',
    quests: ['End of the Road', 'Into the Eclipse', 'Edge of the World', 'Where Light Goes to Die', 'The Hungry Dark'],
  },
  // ---- V2 biomes (Act 1 / Act 2 draw two distinct biomes from ACT_BIOMES; any biome works in any act)
  snow: {
    id: 'snow', name: 'Frostfang Peaks', act: 1,
    arenas: ['bg/arena_snow_1', 'bg/arena_snow_2'], bossBg: 'bg/boss_snow',
    ambient: 0.66, ambientColor: '#0a1a3c', music: 'battle', bossMusic: 'boss', weather: 'snow',
    pool: { frost_wolf: 30, yeti_cub: 34, snow_shaman: 18, ice_wraith: 18 },
    unlock: { snow_shaman: 1, ice_wraith: 2 },
    cost: { frost_wolf: 1.2, yeti_cub: 1.3, snow_shaman: 1.4, ice_wraith: 1 },
    elites: ['frost_troll'], boss: 'yeti_king',
    decor: ['props/snow_pine', 'props/ice_rock', 'props/snowman_broken', 'props/ice_crystal', 'props/frozen_barrel', 'props/sled'],
    clutter: ['props/ice_rock', 'props/ice_crystal', 'props/frozen_barrel', 'props/snowman_broken'],
    torch: 'props/lantern_post', torchLight: '#ffc070', glowColor: '#8fe8ff', portalColor: '#3ab8ff',
    mapColor: '#bfe8ff', emblem: 'snow',
    quests: ['Wolves at the Pass', 'Trouble on Frostfang Trail', 'The Long Blizzard', 'Banners in the Blizzard', 'King of the Mountain'],
  },
  desert: {
    id: 'desert', name: 'Sunscorch Dunes', act: 1,
    arenas: ['bg/arena_desert_1', 'bg/arena_desert_2'], bossBg: 'bg/boss_desert',
    ambient: 0.6, ambientColor: '#1c0f14', music: 'battle', bossMusic: 'boss', weather: 'sand',
    pool: { sand_scorpion: 36, mummy: 26, dune_raider: 22, sand_worm: 16 },
    unlock: { dune_raider: 1, sand_worm: 2 },
    cost: { sand_scorpion: 1, mummy: 1.5, dune_raider: 1.2, sand_worm: 1.5 },
    elites: ['anubis_guard'], boss: 'scorpion_queen',
    decor: ['props/palm_tree', 'props/cactus', 'props/sandstone_pillar', 'props/pharaoh_statue', 'props/clay_pots', 'props/skull_bones'],
    clutter: ['props/clay_pots', 'props/skull_bones', 'props/cactus'],
    torch: 'props/brazier', torchLight: '#ffa040', glowColor: '#ffd07a', portalColor: '#ff8a3a',
    mapColor: '#ffd890', emblem: 'sun',
    quests: ['Sting in the Sand', 'Raiders of the Dunes', 'The Sandstorm', 'Flags Over the Oasis', 'Sting of the Queen'],
  },
  volcano: {
    id: 'volcano', name: 'Cinder Forge', act: 1,
    arenas: ['bg/arena_volcano_1', 'bg/arena_volcano_2'], bossBg: 'bg/boss_volcano',
    ambient: 0.7, ambientColor: '#1e0806', music: 'battle', bossMusic: 'boss', weather: 'embers',
    pool: { magma_slime: 32, fire_imp: 26, lava_salamander: 22, obsidian_beetle: 18 },
    unlock: { lava_salamander: 1, obsidian_beetle: 2 },
    cost: { magma_slime: 1.3, fire_imp: 1.2, lava_salamander: 1.2, obsidian_beetle: 1.7 },
    elites: ['lava_golem'], boss: 'cinder_drake',
    decor: ['props/lava_rock', 'props/obsidian_spire', 'props/anvil', 'props/forge_chimney', 'props/charred_tree', 'props/magma_vent'],
    clutter: ['props/lava_rock', 'props/skull_bones', 'props/anvil'],
    torch: 'props/magma_vent', torchLight: '#ff7a2a', glowColor: '#ff8a3a', portalColor: '#ff4a2a',
    mapColor: '#ffb070', emblem: 'flame',
    quests: ['Imps in the Smithy', 'The Bubbling Path', 'The Eruption', 'Flags in the Furnace', 'Wings of the Forge'],
  },
  // ---- V3 biomes (GDD_V3 §10): Act 1 / Act 2 now draw from 8 biomes
  mire: {
    id: 'mire', name: 'Gloomfen Marsh', act: 1,
    arenas: ['bg/arena_mire_1', 'bg/arena_mire_2'], bossBg: 'bg/boss_mire',
    ambient: 0.7, ambientColor: '#0a1a10', music: 'battle', bossMusic: 'boss', weather: 'mist',
    pool: { swamp_frog: 34, bog_ghoul: 30, mushroom_bomber: 14, shadow_wisp: 12 },
    unlock: { mushroom_bomber: 1, shadow_wisp: 2 },
    cost: { swamp_frog: 1.1, bog_ghoul: 1.4, mushroom_bomber: 1, shadow_wisp: 0.7 },
    elites: ['bog_troll'], boss: 'toad_king',
    decor: ['props/mangrove_tree', 'props/lily_pond', 'props/reed_clump', 'props/swamp_stump', 'props/rotten_boat', 'props/frog_totem'],
    clutter: ['props/reed_clump', 'props/swamp_stump', 'props/reed_clump'],
    torch: 'props/lantern_post', torchLight: '#ffc070', glowColor: '#c8f070', portalColor: '#5ad04a',
    mapColor: '#c8f0a0', emblem: 'frog',
    quests: ['Croaks in the Fog', 'The Sunken Boardwalk', 'Bog Bodies', 'Flags Above the Muck', 'Crown of the Bog'],
  },
  sky: {
    id: 'sky', name: 'Skyreach Ruins', act: 1,
    arenas: ['bg/arena_sky_1', 'bg/arena_sky_2'], bossBg: 'bg/boss_sky',
    ambient: 0.56, ambientColor: '#141c46', music: 'battle', bossMusic: 'boss', weather: 'clouds',
    pool: { harpy: 32, storm_sprite: 24, skeleton_warrior: 22, ice_wraith: 12 },
    unlock: { storm_sprite: 1, ice_wraith: 2 },
    cost: { harpy: 1.1, storm_sprite: 1.3, skeleton_warrior: 1, ice_wraith: 0.9 },
    elites: ['stone_gargoyle'], boss: 'storm_griffin',
    decor: ['props/marble_column', 'props/cloud_puff', 'props/wind_chime_arch', 'props/broken_statue_wing', 'props/sky_crystal', 'props/floating_stone'],
    clutter: ['props/sky_crystal'],
    torch: 'props/brazier', torchLight: '#ffb050', glowColor: '#7fd8ff', portalColor: '#6ad0ff',
    mapColor: '#dff2ff', emblem: 'cloud',
    quests: ['Harpies on the Wind', 'Bridges in the Clouds', 'The Thunderhead', 'Flags Above the Clouds', 'Eye of the Storm'],
  },
  crystal: {
    id: 'crystal', name: 'Glimmerdeep Caverns', act: 1,
    arenas: ['bg/arena_crystal_1', 'bg/arena_crystal_2'], bossBg: 'bg/boss_crystal',
    ambient: 0.76, ambientColor: '#120a2e', music: 'battle', bossMusic: 'boss', weather: 'sparkle',
    pool: { cave_spider: 34, crystal_golemite: 26, vampire_bat: 14, obsidian_beetle: 12 },
    unlock: { vampire_bat: 1, obsidian_beetle: 2 },
    cost: { cave_spider: 1, crystal_golemite: 1.5, vampire_bat: 1.6, obsidian_beetle: 1.7 },
    elites: ['crystal_golem'], boss: 'crystal_spider',
    decor: ['props/crystal_spire', 'props/glow_mushrooms_violet', 'props/cave_rock', 'props/mine_cart', 'props/crystal_geode', 'props/stalagmite'],
    clutter: ['props/cave_rock', 'props/crystal_geode', 'props/stalagmite'],
    torch: 'props/crystal_spire', torchLight: '#7fd8ff', glowColor: '#b070ff', portalColor: '#b070ff',
    mapColor: '#e2c8ff', emblem: 'gem',
    quests: ['Webs in the Dark', 'The Glittering Deep', 'Echoes Below', 'Flags in the Geode', 'Heart of the Glimmerdeep'],
  },
  camp: {
    id: 'camp', name: 'Campfire', act: -1,
    arenas: ['bg/camp'], bossBg: 'bg/camp',
    ambient: 0.55, ambientColor: '#0b0717', music: 'calm',
    pool: {}, unlock: {}, cost: {}, elites: [], boss: null, decor: ['props/tree_pine', 'props/bush', 'props/stump'], clutter: [],
    torch: 'props/campfire', torchLight: '#ffb050', glowColor: '#ffb050', portalColor: '#7a4cff', quests: ['Campfire'],
  },
};
/** Legacy act order (also the fallback when a run has no run.biomes). */
export const BIOME_ORDER = ['forest', 'castle', 'rift'];
/** V2/V3: Act 1 and Act 2 each draw a random distinct biome from this list (8 biomes); Act 3 is always the rift. */
export const ACT_BIOMES = ['forest', 'castle', 'snow', 'desert', 'volcano', 'mire', 'sky', 'crystal'];
/** Every fightable biome (wild rifts, debug menus). */
export const FIGHT_BIOMES = ['forest', 'castle', 'snow', 'desert', 'volcano', 'mire', 'sky', 'crystal', 'rift'];
/** Boss names for map text while data/enemies.js has no entry yet (enemies.js stays the source of truth). */
export const BOSS_NAMES = {
  goblin_king: { name: 'Grubnak the Goblin King', subtitle: 'Goblin Fortress' },
  bone_duke: { name: 'Duke Rattlebones', subtitle: 'Lord of the Ruined Castle' },
  eclipse_colossus: { name: 'The Eclipse Colossus', subtitle: 'Heart of the Eclipse' },
  yeti_king: { name: 'Bjornak the Yeti King', subtitle: 'Frostfang Peaks' },
  scorpion_queen: { name: 'Sekhara the Scorpion Queen', subtitle: 'Sunscorch Dunes' },
  cinder_drake: { name: 'Pyrax the Cinder Drake', subtitle: 'Cinder Forge' },
  toad_king: { name: 'Grogg the Toad King', subtitle: 'Gloomfen Marsh' },
  storm_griffin: { name: 'Zephyra the Storm Griffin', subtitle: 'Skyreach Ruins' },
  crystal_spider: { name: 'Queen Arachnia the Crystal Spider', subtitle: 'Glimmerdeep Caverns' },
  // V4 / V5 rotation bosses (data/enemies.js BOSS_ROTATION)
  jade_dragon: { name: 'Jadeon the Jade Sky Dragon', subtitle: 'Jade Cloud Temple' },
  white_tiger: { name: 'Baihu the White Tiger Warlord', subtitle: 'Ironclaw Keep' },
  black_tortoise: { name: 'Old Shellmund the Black Tortoise', subtitle: 'Sunken Rune Grotto' },
  vermilion_phoenix: { name: 'Solara the Vermilion Phoenix', subtitle: 'Sunfire Caldera' },
  thunder_qilin: { name: 'Lumikai the Thunder Qilin', subtitle: 'Thunderhorn Summit' },
  panda_sage: { name: 'Bamboro the Panda Sage', subtitle: 'Whispering Bamboo Grove' },
  lotus_koi: { name: 'Rinnari the Lotus Koi Empress', subtitle: 'Lotus Bog Palace' },
  dream_baku: { name: 'Mumu the Dream-Eater Baku', subtitle: 'Dreamveil Grove' },
  lion_dog: { name: 'Shishimaru the Lion-Dog Guardian', subtitle: 'Thousand-Step Shrine' },
  scarab_pharaoh: { name: 'Scarabus the Sun-Beetle Pharaoh', subtitle: 'Sunken Dune Tomb' },
  cloud_whale: { name: 'Nimbulo the Cloud Whale', subtitle: 'Skyharbor' },
  star_jelly: { name: 'Lumedusa the Star Jelly', subtitle: 'Starfall Lagoon' },
};

// Biome-torch light presets (offset oy is a fraction of the prop height above its feet).
export const TORCH_STYLE = {
  'props/torch_post': { h: 175, r: 22, light: { radius: 330, color: '#ffa848', intensity: 0.95, flicker: 0.22, oyK: 0.9 }, fire: true },
  'props/brazier': { h: 150, r: 26, light: { radius: 360, color: '#ff9a40', intensity: 1, flicker: 0.22, oyK: 0.84 }, fire: true },
  'props/obelisk': { h: 230, r: 30, light: { radius: 300, color: '#7fb8ff', intensity: 0.75, flicker: 0.06, oyK: 0.5 }, fire: false },
  'props/campfire': { h: 110, r: 40, light: { radius: 420, color: '#ffb050', intensity: 1, flicker: 0.25, oyK: 0.45 }, fire: true },
  'props/lantern_post': { h: 185, r: 20, light: { radius: 320, color: '#ffc070', intensity: 0.9, flicker: 0.14, oyK: 0.8 }, fire: false },
  'props/magma_vent': { h: 92, r: 34, light: { radius: 330, color: '#ff7a2a', intensity: 0.95, flicker: 0.2, oyK: 0.35 }, fire: true },
  'props/crystal_spire': { h: 165, r: 28, light: { radius: 330, color: '#7fd8ff', intensity: 0.85, flicker: 0.05, oyK: 0.55 }, fire: false },
};

const MUSH = '#6fc8ff', FIRE = '#ff9a40', CANDLE = '#ffb050', CRYSTAL = '#c070ff', BLUEFIRE = '#5fa0ff', LANTERN = '#ffc070';
const ICE = '#8fe8ff', LAVA = '#ff6a1a', MAGMA = '#ff8a2a', SUN = '#ffd890';
// V3
const FIREFLY = '#d8f080', TOADSTOOL = '#ffa860', CYAN = '#6fd8ff', VIOLET = '#b070ff', MAGENTA = '#ff60d0', LAKE = '#3ad0ff', STORM = '#a8c8ff';

/**
 * Per-background layout. Unknown backgrounds use DEFAULT_LAYOUT.
 */
export const DEFAULT_LAYOUT = {
  bounds: { x: 0.08, y: 0.16, w: 0.84, h: 0.70 },
  obstacles: [], lights: [], props: [], spawns: [],
  torches: [{ x: 0.1, y: 0.17 }, { x: 0.9, y: 0.17 }, { x: 0.06, y: 0.8 }, { x: 0.94, y: 0.8 }],
  altar: { x: 0.5, y: 0.46 }, altars3: [[0.25, 0.34], [0.75, 0.34], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
  player: { x: 0.5, y: 0.64 }, bossSpawn: { x: 0.5, y: 0.32 }, chest: { x: 0.5, y: 0.3 },
};

/** Circles every `step` along a line (walls / cliff edges): {x, y, r} in layout units. */
function wall(x0, y0, x1, y1, r = 0.014, step = 0.012) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, (y1 - y0) * 0.667) / step));
  return Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n, r }));
}

export const LAYOUTS = {
  // OUR CAMP (campfort): stone-and-timber wall, gate at x 0.65 / y 0.37-0.48, rope bridge y 0.40-0.48 over the chasm
  // (x 0.69-0.93) to a small ledge on the right edge. The chasm and the walls are solid; the bridge is the only way in.
  // OUR CAMP v2 (campriver, docs/camp_arena design 1): log palisade, gate x 0.70 / y 0.38-0.49, plank bridge y 0.40-0.50
  // over the river (x 0.72-0.91) to the far bank. Palisade and river are solid; the bridge is the only way in.
  // OUR CAMP v3 (campsakura, docs/camp_arena2 design 6): white plaster castle walls, gate x 0.77 / y 0.37-0.49, red arched
  // bridge y 0.39-0.49 over the koi moat (x 0.81-0.97). Walls, cut corners and moat are solid; the bridge is the only way in.
  'bg/arena_camp_sakura': {
    bounds: { x: 0.03, y: 0.1, w: 0.95, h: 0.76 },
    // camp gate (game/gate.js): overlay box (assets/img/farm/gate_*.png) + the blocking line across the gateway
    towers: [[0.722, 0.2], [0.75, 0.62]],   // archer platforms (walkable): ranged generals climb them when the camp is attacked
    gate: { box: [1130 / 1536, 300 / 1024, 1280 / 1536, 520 / 1024], line: [[0.772, 0.37], [0.772, 0.49]] },   // gate stands ACROSS the walkway
    obstacles: [
      ...wall(0.6, 0.07, 0.765, 0.17), ...wall(0.765, 0.17, 0.765, 0.365),     // top-right corner + right wall to the gate
      ...wall(0.785, 0.5, 0.785, 0.75), ...wall(0.785, 0.75, 0.62, 0.88),       // gate to the bottom-right corner
      ...[0.1, 0.16, 0.22, 0.28, 0.34, 0.55, 0.61, 0.67, 0.73, 0.79, 0.85].flatMap((y) => wall(0.8, y, 0.99, y, 0.022, 0.03)),   // moat + far bank
      ...wall(0.79, 0.385, 0.97, 0.385, 0.012, 0.02), ...wall(0.79, 0.505, 0.97, 0.505, 0.012, 0.02),   // bridge rails
      { x: 0.06, y: 0.18, r: 0.05 }, { x: 0.11, y: 0.14, r: 0.04 }, { x: 0.03, y: 0.26, r: 0.03 },      // tents (top-left)
      { x: 0.06, y: 0.71, r: 0.05 }, { x: 0.12, y: 0.8, r: 0.05 }, { x: 0.19, y: 0.85, r: 0.03 },       // tents (bottom-left)
    ],
    lights: [{ x: 0.1, y: 0.18, r: 300, color: FIRE, i: 0.9, flicker: 0.25, fire: true }],
    // centre bonfire (user 2026-10-22, docs/campfire design 4 without banners / bench): lit, solid; the farm's eating spot
    campfire: { x: 0.45, y: 0.63 },
    torches: [], props: [{ id: 'camp_bonfire', x: 0.45, y: 0.63, h: 150, r: 46, fire: true, light: { radius: 420, color: FIRE, intensity: 1, flicker: 0.25, oyK: 0.45 } }], spawns: [{ x: 0.96, y: 0.44 }],
    formation: { blue: { front: 0.66, mid: 0.5, back: 0.32, y: [0.2, 0.78] }, red: { front: 0.83, mid: 0.9, back: 0.96, y: [0.42, 0.47] } },
    altar: { x: 0.4, y: 0.47 }, altars3: [[0.22, 0.3], [0.55, 0.3], [0.4, 0.72]], bossAltars: [[0.35, 0.72], [0.2, 0.47], [0.55, 0.47]], bossPlayer: { x: 0.35, y: 0.62 },
    player: { x: 0.4, y: 0.5 }, bossSpawn: { x: 0.95, y: 0.44 }, chest: { x: 0.3, y: 0.3 },
  },
  'bg/arena_camp_river': {
    bounds: { x: 0.03, y: 0.12, w: 0.95, h: 0.68 },
    obstacles: [
      ...wall(0.695, 0.1, 0.695, 0.375), ...wall(0.712, 0.5, 0.712, 0.81),     // right palisade (gate between)
      { x: 0.655, y: 0.27, r: 0.035 }, { x: 0.68, y: 0.585, r: 0.035 },         // archer platforms
      ...[0.13, 0.19, 0.25, 0.31, 0.37, 0.53, 0.59, 0.65, 0.71, 0.77].flatMap((y) => wall(0.725, y, 0.99, y, 0.022, 0.03)),   // river + far bank
      ...wall(0.72, 0.395, 0.92, 0.395, 0.012, 0.02), ...wall(0.72, 0.505, 0.92, 0.505, 0.012, 0.02),   // bridge edges
      { x: 0.12, y: 0.12, r: 0.05 }, { x: 0.06, y: 0.2, r: 0.04 }, { x: 0.18, y: 0.19, r: 0.015 },      // tents + campfire (top-left)
      { x: 0.08, y: 0.69, r: 0.05 }, { x: 0.16, y: 0.72, r: 0.025 }, { x: 0.05, y: 0.58, r: 0.025 },   // tents / racks (bottom-left)
    ],
    lights: [{ x: 0.18, y: 0.19, r: 300, color: FIRE, i: 0.9, flicker: 0.25, fire: true }],
    torches: [], props: [], spawns: [{ x: 0.95, y: 0.45 }],
    formation: { blue: { front: 0.6, mid: 0.47, back: 0.32, y: [0.22, 0.72] }, red: { front: 0.77, mid: 0.85, back: 0.94, y: [0.43, 0.47] } },
    altar: { x: 0.35, y: 0.45 }, altars3: [[0.2, 0.3], [0.45, 0.3], [0.35, 0.7]], bossAltars: [[0.3, 0.7], [0.18, 0.45], [0.45, 0.45]], bossPlayer: { x: 0.3, y: 0.62 },
    player: { x: 0.35, y: 0.48 }, bossSpawn: { x: 0.94, y: 0.45 }, chest: { x: 0.28, y: 0.3 },
  },
  'bg/arena_camp_chasm': {
    bounds: { x: 0.03, y: 0.1, w: 0.96, h: 0.72 },
    obstacles: [
      ...wall(0.585, 0.1, 0.655, 0.13), ...wall(0.655, 0.13, 0.655, 0.355),   // top-right wall to the gate
      ...wall(0.675, 0.49, 0.69, 0.74), ...wall(0.69, 0.74, 0.62, 0.81),      // gate to the bottom-right corner
      ...wall(0.68, 0.12, 0.68, 0.37), ...wall(0.7, 0.5, 0.7, 0.82),         // seal wall <-> chasm gaps
      { x: 0.61, y: 0.19, r: 0.03 }, { x: 0.665, y: 0.62, r: 0.03 },          // archer platforms
      // the chasm (everything right of the wall except the bridge band) and the far cliffs
      ...[0.1, 0.16, 0.22, 0.28, 0.34, 0.52, 0.58, 0.64, 0.7, 0.76, 0.82].flatMap((y) => wall(0.7, y, 0.99, y, 0.022, 0.03)),
      ...wall(0.69, 0.385, 0.93, 0.385, 0.012, 0.02), ...wall(0.69, 0.495, 0.93, 0.495, 0.012, 0.02),   // bridge ropes
      { x: 0.05, y: 0.15, r: 0.05 }, { x: 0.02, y: 0.27, r: 0.03 },          // tents (top-left)
      { x: 0.03, y: 0.66, r: 0.04 }, { x: 0.06, y: 0.76, r: 0.05 }, { x: 0.13, y: 0.8, r: 0.04 },   // tents (bottom-left)
    ],
    lights: [
      { x: 0.12, y: 0.2, r: 300, color: FIRE, i: 0.9, flicker: 0.25, fire: true },
      { x: 0.66, y: 0.345, r: 200, color: LANTERN, i: 0.7, flicker: 0.15 }, { x: 0.68, y: 0.49, r: 200, color: LANTERN, i: 0.7, flicker: 0.15 },
    ],
    torches: [], props: [], spawns: [{ x: 0.96, y: 0.44 }],
    // formation.html start lines: we hold the camp (front line at the gate), the attackers queue up on the bridge
    formation: { blue: { front: 0.56, mid: 0.44, back: 0.3, y: [0.2, 0.72] }, red: { front: 0.74, mid: 0.84, back: 0.95, y: [0.415, 0.465] } },
    altar: { x: 0.33, y: 0.45 }, altars3: [[0.2, 0.3], [0.45, 0.3], [0.33, 0.7]], bossAltars: [[0.3, 0.7], [0.18, 0.45], [0.45, 0.45]], bossPlayer: { x: 0.3, y: 0.62 },
    player: { x: 0.3, y: 0.5 }, bossSpawn: { x: 0.95, y: 0.44 }, chest: { x: 0.25, y: 0.3 },
  },
  // Blue moonlit clearing with ruins and glowing mushrooms.
  'bg/arena_forest_1': {
    bounds: { x: 0.06, y: 0.11, w: 0.875, h: 0.77 },
    obstacles: [
      { x: 0.11, y: 0.86, r: 0.07 }, { x: 0.02, y: 0.66, r: 0.04 }, { x: 0.035, y: 0.48, r: 0.03 },
      { x: 0.93, y: 0.72, r: 0.04 }, { x: 0.905, y: 0.86, r: 0.05 }, { x: 0.85, y: 0.105, r: 0.035 },
      { x: 0.19, y: 0.075, r: 0.03 }, { x: 0.105, y: 0.2, r: 0.028 }, { x: 0.955, y: 0.18, r: 0.035 },
    ],
    lights: [
      { x: 0.025, y: 0.27, r: 190, color: MUSH, i: 0.6 }, { x: 0.14, y: 0.125, r: 140, color: MUSH, i: 0.5 },
      { x: 0.205, y: 0.86, r: 160, color: MUSH, i: 0.55 }, { x: 0.77, y: 0.105, r: 140, color: MUSH, i: 0.5 },
      { x: 0.975, y: 0.33, r: 180, color: MUSH, i: 0.6 }, { x: 0.975, y: 0.575, r: 160, color: MUSH, i: 0.55 },
      { x: 0.965, y: 0.78, r: 170, color: MUSH, i: 0.55 },
    ],
    torches: [{ x: 0.3, y: 0.115 }, { x: 0.66, y: 0.115 }],
    props: [
      { id: 'tree_big', x: 0.035, y: 1.02, h: 560, r: 0, sway: 0.012 },
      { id: 'tree_pine', x: 0.985, y: 0.16, h: 470, r: 0, flip: true, sway: 0.01 },
      { id: 'tree_pine', x: 0.02, y: 0.12, h: 420, r: 0, sway: 0.01 },
      { id: 'bush', x: 0.36, y: 0.93, h: 120, r: 0 }, { id: 'bush', x: 0.64, y: 0.945, h: 130, r: 0, flip: true },
      { id: 'mushrooms_glow', x: 0.935, y: 0.5, h: 90, r: 0, light: { radius: 160, color: MUSH, intensity: 0.6, flicker: 0.05, oyK: 0.5 } },
      { id: 'stump', x: 0.79, y: 0.155, h: 80, r: 26 },
      { id: 'rock_mossy', x: 0.07, y: 0.36, h: 110, r: 34, flip: true },
    ],
    spawns: [],
    altar: { x: 0.5, y: 0.45 }, altars3: [[0.24, 0.33], [0.76, 0.34], [0.5, 0.75]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.62 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.29 },
  },
  // Goblin camp: dirt ring, palisade stakes, skull banners, painted campfire.
  'bg/arena_forest_2': {
    bounds: { x: 0.07, y: 0.15, w: 0.86, h: 0.72 },
    obstacles: [
      { x: 0.18, y: 0.27, r: 0.03 }, { x: 0.225, y: 0.175, r: 0.02 }, { x: 0.075, y: 0.26, r: 0.028 },
      { x: 0.775, y: 0.145, r: 0.022 }, { x: 0.86, y: 0.25, r: 0.026 }, { x: 0.91, y: 0.29, r: 0.022 },
      { x: 0.03, y: 0.45, r: 0.05 }, { x: 0.15, y: 0.94, r: 0.08 }, { x: 0.04, y: 0.82, r: 0.05 },
      { x: 0.97, y: 0.45, r: 0.05 }, { x: 0.85, y: 0.9, r: 0.08 }, { x: 0.97, y: 0.8, r: 0.05 },
      { x: 0.12, y: 0.12, r: 0.05 }, { x: 0.9, y: 0.12, r: 0.05 },
    ],
    lights: [{ x: 0.18, y: 0.255, r: 340, color: FIRE, i: 0.95, flicker: 0.25, fire: true }],
    torches: [{ x: 0.33, y: 0.14 }, { x: 0.63, y: 0.14 }, { x: 0.535, y: 0.885 }, { x: 0.67, y: 0.875 }],   // bottom-left torch moved right of the broken fence (user 2026-10-20; was 0.33, 0.875)
    props: [
      { id: 'goblin_tent', x: 0.045, y: 0.64, h: 230, r: 0 },
      { id: 'goblin_tent', x: 0.958, y: 0.64, h: 230, r: 0, flip: true },
      { id: 'fence_broken', x: 0.44, y: 0.905, h: 105, r: 0 },
      { id: 'barrel', x: 0.27, y: 0.16, h: 100, r: 26 },
      { id: 'crate', x: 0.72, y: 0.16, h: 95, r: 28, flip: true },
      { id: 'tree_big', x: 0.995, y: 1.03, h: 540, r: 0, flip: true, sway: 0.012 },
    ],
    spawns: [{ x: 0.55, y: 0.86 }, { x: 0.5, y: 0.17 }],
    altar: { x: 0.5, y: 0.47 }, altars3: [[0.27, 0.37], [0.74, 0.37], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.65 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.3 },
  },
  // Grubnak's palisade arena with the bone throne at the top.
  'bg/boss_forest': {
    bounds: { x: 0.05, y: 0.15, w: 0.9, h: 0.72 },
    obstacles: [
      { x: 0.04, y: 0.17, r: 0.09 }, { x: 0.96, y: 0.19, r: 0.09 }, { x: 0.03, y: 0.82, r: 0.1 }, { x: 0.15, y: 0.96, r: 0.08 },
      { x: 0.97, y: 0.82, r: 0.1 }, { x: 0.85, y: 0.96, r: 0.08 }, { x: 0.5, y: 0.07, r: 0.06 },
      { x: 0.13, y: 0.1, r: 0.05 }, { x: 0.87, y: 0.1, r: 0.05 },
    ],
    lights: [],
    torches: [{ x: 0.24, y: 0.15 }, { x: 0.76, y: 0.15 }, { x: 0.065, y: 0.52 }, { x: 0.935, y: 0.52 }, { x: 0.3, y: 0.88 }, { x: 0.7, y: 0.88 }],
    props: [
      { id: 'goblin_tent', x: 0.0, y: 0.5, h: 230, r: 0 },
      { id: 'goblin_tent', x: 1.0, y: 0.5, h: 230, r: 0, flip: true },
    ],
    spawns: [{ x: 0.5, y: 0.18 }],
    altar: { x: 0.5, y: 0.5 }, altars3: [[0.25, 0.35], [0.75, 0.35], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.78 }, bossSpawn: { x: 0.5, y: 0.32 }, chest: { x: 0.5, y: 0.3 },
  },
  // Castle courtyard: painted braziers in the 4 corners, floor medallion in the center.
  'bg/arena_castle_1': {
    bounds: { x: 0.05, y: 0.15, w: 0.9, h: 0.73 },
    obstacles: [
      { x: 0.075, y: 0.165, r: 0.025 }, { x: 0.02, y: 0.22, r: 0.04 }, { x: 0.94, y: 0.185, r: 0.025 }, { x: 0.985, y: 0.22, r: 0.04 },
      { x: 0.065, y: 0.8, r: 0.05 }, { x: 0.13, y: 0.885, r: 0.045 }, { x: 0.2, y: 0.935, r: 0.04 },
      { x: 0.82, y: 0.885, r: 0.045 }, { x: 0.925, y: 0.8, r: 0.05 }, { x: 0.975, y: 0.72, r: 0.03 }, { x: 0.02, y: 0.72, r: 0.03 },
    ],
    lights: [
      { x: 0.072, y: 0.115, r: 330, color: FIRE, i: 0.95, flicker: 0.25, fire: true },
      { x: 0.94, y: 0.14, r: 330, color: FIRE, i: 0.95, flicker: 0.25, fire: true },
      { x: 0.02, y: 0.7, r: 300, color: FIRE, i: 0.9, flicker: 0.25, fire: true },
      { x: 0.925, y: 0.76, r: 300, color: FIRE, i: 0.9, flicker: 0.25, fire: true },
    ],
    torches: [{ x: 0.3, y: 0.145 }, { x: 0.7, y: 0.145 }],
    props: [
      { id: 'iron_cage', x: 0.16, y: 0.165, h: 175, r: 30 },
      { id: 'candles', x: 0.41, y: 0.15, h: 70, r: 0, light: { radius: 170, color: CANDLE, intensity: 0.75, flicker: 0.2, oyK: 0.7 } },
      { id: 'candles', x: 0.59, y: 0.15, h: 62, r: 0, flip: true, light: { radius: 160, color: CANDLE, intensity: 0.75, flicker: 0.2, oyK: 0.7 } },
      { id: 'pillar_broken', x: 0.27, y: 0.955, h: 270, r: 0 },
      { id: 'rubble', x: 0.63, y: 0.94, h: 100, r: 0, flip: true },
      { id: 'crate', x: 0.855, y: 0.2, h: 95, r: 28 }, { id: 'barrel', x: 0.83, y: 0.24, h: 95, r: 25 },
    ],
    spawns: [{ x: 0.5, y: 0.87 }, { x: 0.4, y: 0.87 }, { x: 0.6, y: 0.87 }],
    altar: { x: 0.5, y: 0.46 }, altars3: [[0.25, 0.35], [0.75, 0.35], [0.5, 0.77]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.65 }, bossSpawn: { x: 0.5, y: 0.32 }, chest: { x: 0.5, y: 0.28 },
  },
  // Cathedral nave: red carpet, stained glass, pews along the walls, candles.
  'bg/arena_castle_2': {
    bounds: { x: 0.055, y: 0.15, w: 0.89, h: 0.79 },
    obstacles: [
      { x: 0.025, y: 0.3, r: 0.04 }, { x: 0.025, y: 0.5, r: 0.04 }, { x: 0.02, y: 0.72, r: 0.04 }, { x: 0.03, y: 0.9, r: 0.04 },
      { x: 0.975, y: 0.3, r: 0.04 }, { x: 0.975, y: 0.5, r: 0.04 }, { x: 0.98, y: 0.75, r: 0.04 }, { x: 0.97, y: 0.92, r: 0.04 },
      { x: 0.1, y: 0.14, r: 0.015 }, { x: 0.9, y: 0.14, r: 0.015 }, { x: 0.935, y: 0.3, r: 0.015 }, { x: 0.035, y: 0.665, r: 0.015 },
    ],
    lights: [
      { x: 0.1, y: 0.12, r: 210, color: CANDLE, i: 0.8, flicker: 0.2 }, { x: 0.9, y: 0.12, r: 210, color: CANDLE, i: 0.8, flicker: 0.2 },
      { x: 0.935, y: 0.28, r: 200, color: CANDLE, i: 0.8, flicker: 0.2 }, { x: 0.03, y: 0.645, r: 200, color: CANDLE, i: 0.8, flicker: 0.2 },
      { x: 0.25, y: 0.06, r: 300, color: '#8f80ff', i: 0.5 }, { x: 0.5, y: 0.06, r: 320, color: '#a58cff', i: 0.55 }, { x: 0.75, y: 0.06, r: 300, color: '#8f80ff', i: 0.5 },
    ],
    torches: [{ x: 0.37, y: 0.15 }, { x: 0.63, y: 0.15 }],
    props: [
      { id: 'pillar', x: 0.2, y: 0.985, h: 330, r: 0 }, { id: 'pillar', x: 0.8, y: 0.985, h: 330, r: 0, flip: true },
      { id: 'statue_broken', x: 0.075, y: 0.4, h: 210, r: 34 },
      { id: 'candles', x: 0.42, y: 0.93, h: 66, r: 0, light: { radius: 170, color: CANDLE, intensity: 0.75, flicker: 0.2, oyK: 0.7 } },
      { id: 'rubble', x: 0.11, y: 0.96, h: 95, r: 0 }, { id: 'rubble', x: 0.9, y: 0.96, h: 95, r: 0, flip: true },
      { id: 'gravestone', x: 0.93, y: 0.62, h: 110, r: 28, flip: true },
      { id: 'candles', x: 0.075, y: 0.56, h: 64, r: 0, light: { radius: 190, color: CANDLE, intensity: 0.8, flicker: 0.2, oyK: 0.7 } },
      { id: 'candles', x: 0.925, y: 0.44, h: 70, r: 0, flip: true, light: { radius: 190, color: CANDLE, intensity: 0.8, flicker: 0.2, oyK: 0.7 } },
      { id: 'candles', x: 0.58, y: 0.93, h: 60, r: 0, flip: true, light: { radius: 160, color: CANDLE, intensity: 0.75, flicker: 0.2, oyK: 0.7 } },
    ],
    spawns: [{ x: 0.5, y: 0.93 }, { x: 0.35, y: 0.93 }, { x: 0.65, y: 0.93 }],
    altar: { x: 0.5, y: 0.5 }, altars3: [[0.24, 0.38], [0.76, 0.38], [0.5, 0.8]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.7 }, bossSpawn: { x: 0.5, y: 0.32 }, chest: { x: 0.5, y: 0.3 },
  },
  // Duke Rattlebones' round throne room.
  'bg/boss_castle': {
    bounds: { x: 0.06, y: 0.13, w: 0.88, h: 0.75 },
    obstacles: [
      { x: 0.03, y: 0.2, r: 0.05 }, { x: 0.04, y: 0.32, r: 0.03 }, { x: 0.03, y: 0.68, r: 0.05 }, { x: 0.12, y: 0.8, r: 0.05 },
      { x: 0.08, y: 0.9, r: 0.06 }, { x: 0.22, y: 0.93, r: 0.05 },
      { x: 0.97, y: 0.2, r: 0.05 }, { x: 0.96, y: 0.32, r: 0.03 }, { x: 0.97, y: 0.68, r: 0.05 }, { x: 0.88, y: 0.8, r: 0.05 },
      { x: 0.92, y: 0.9, r: 0.06 }, { x: 0.78, y: 0.93, r: 0.05 },
      { x: 0.5, y: 0.06, r: 0.07 }, { x: 0.15, y: 0.1, r: 0.04 }, { x: 0.85, y: 0.1, r: 0.04 },
    ],
    lights: [],
    torches: [{ x: 0.21, y: 0.135 }, { x: 0.79, y: 0.135 }, { x: 0.075, y: 0.5 }, { x: 0.925, y: 0.5 }],
    props: [
      { id: 'candles', x: 0.4, y: 0.12, h: 70, r: 0, light: { radius: 170, color: CANDLE, intensity: 0.75, flicker: 0.2, oyK: 0.7 } },
      { id: 'candles', x: 0.6, y: 0.12, h: 70, r: 0, flip: true, light: { radius: 170, color: CANDLE, intensity: 0.75, flicker: 0.2, oyK: 0.7 } },
    ],
    spawns: [{ x: 0.5, y: 0.86 }],
    altar: { x: 0.5, y: 0.5 }, altars3: [[0.25, 0.36], [0.75, 0.36], [0.5, 0.77]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.8 }, bossSpawn: { x: 0.5, y: 0.33 }, chest: { x: 0.5, y: 0.3 },
  },
  // Floating island of cracked stone over the void, purple crystals, the eclipse in the corner.
  'bg/arena_rift_1': {
    bounds: { x: 0.09, y: 0.08, w: 0.82, h: 0.78 },
    obstacles: [
      { x: 0.02, y: 0.45, r: 0.08 }, { x: 0.06, y: 0.22, r: 0.05 }, { x: 0.15, y: 0.07, r: 0.05 },
      { x: 0.11, y: 0.84, r: 0.1 }, { x: 0.27, y: 0.93, r: 0.07 }, { x: 0.185, y: 0.71, r: 0.025 },
      { x: 0.98, y: 0.45, r: 0.08 }, { x: 0.925, y: 0.27, r: 0.04 }, { x: 0.845, y: 0.1, r: 0.04 },
      { x: 0.9, y: 0.83, r: 0.08 }, { x: 0.73, y: 0.94, r: 0.06 }, { x: 0.5, y: 0.02, r: 0.05 },
    ],
    lights: [
      { x: 0.17, y: 0.05, r: 230, color: CRYSTAL, i: 0.7 }, { x: 0.075, y: 0.215, r: 160, color: CRYSTAL, i: 0.6 },
      { x: 0.19, y: 0.69, r: 180, color: CRYSTAL, i: 0.65 }, { x: 0.77, y: 0.13, r: 150, color: CRYSTAL, i: 0.55 },
      { x: 0.89, y: 0.3, r: 180, color: CRYSTAL, i: 0.6 }, { x: 0.955, y: 0.415, r: 160, color: CRYSTAL, i: 0.6 },
      { x: 0.905, y: 0.79, r: 260, color: CRYSTAL, i: 0.8 }, { x: 0.63, y: 0.865, r: 130, color: CRYSTAL, i: 0.5 },
      { x: 0.95, y: 0.06, r: 320, color: '#ff60ff', i: 0.55 },
    ],
    torches: [{ x: 0.32, y: 0.09 }, { x: 0.66, y: 0.09 }],
    props: [
      { id: 'crystal_cluster', x: 0.36, y: 0.875, h: 150, r: 34, light: { radius: 200, color: CRYSTAL, intensity: 0.7, flicker: 0.05, oyK: 0.5 } },
      { id: 'floating_rock', x: 0.03, y: 0.66, h: 160, r: 0, float: true },
      { id: 'floating_rock', x: 0.975, y: 0.62, h: 140, r: 0, float: true, flip: true },
      { id: 'dead_tree', x: 0.83, y: 0.215, h: 290, r: 26, flip: true },
      { id: 'void_thorns', x: 0.56, y: 0.895, h: 115, r: 0 },
    ],
    spawns: [],
    altar: { x: 0.5, y: 0.45 }, altars3: [[0.27, 0.31], [0.73, 0.32], [0.5, 0.74]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.62 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.28 },
  },
  // Swamp island: wooden docks, lanterns, reeds and the boat.
  'bg/arena_rift_2': {
    bounds: { x: 0.08, y: 0.1, w: 0.84, h: 0.77 },
    obstacles: [
      { x: 0.06, y: 0.17, r: 0.06 }, { x: 0.22, y: 0.06, r: 0.04 }, { x: 0.3, y: 0.075, r: 0.02 }, { x: 0.29, y: 0.12, r: 0.015 },
      { x: 0.18, y: 0.19, r: 0.016 }, { x: 0.12, y: 0.47, r: 0.035 }, { x: 0.06, y: 0.38, r: 0.04 }, { x: 0.065, y: 0.58, r: 0.04 },
      { x: 0.06, y: 0.76, r: 0.06 }, { x: 0.2, y: 0.8, r: 0.045 }, { x: 0.33, y: 0.83, r: 0.04 }, { x: 0.445, y: 0.81, r: 0.012 },
      { x: 0.85, y: 0.88, r: 0.07 }, { x: 0.74, y: 0.87, r: 0.04 }, { x: 0.9, y: 0.6, r: 0.055 }, { x: 0.85, y: 0.06, r: 0.04 },
      { x: 0.95, y: 0.27, r: 0.05 },
    ],
    lights: [
      { x: 0.05, y: 0.09, r: 190, color: LANTERN, i: 0.8, flicker: 0.12 }, { x: 0.59, y: 0.03, r: 190, color: LANTERN, i: 0.8, flicker: 0.12 },
      { x: 0.985, y: 0.205, r: 190, color: LANTERN, i: 0.8, flicker: 0.12 }, { x: 0.445, y: 0.8, r: 210, color: LANTERN, i: 0.85, flicker: 0.12 },
    ],
    torches: [],
    props: [
      { id: 'crystal_cluster', x: 0.925, y: 0.42, h: 140, r: 32, flip: true, light: { radius: 200, color: CRYSTAL, intensity: 0.7, flicker: 0.05, oyK: 0.5 } },
      { id: 'crystal_cluster', x: 0.14, y: 0.66, h: 115, r: 28, light: { radius: 170, color: CRYSTAL, intensity: 0.65, flicker: 0.05, oyK: 0.5 } },
      { id: 'void_thorns', x: 0.64, y: 0.915, h: 115, r: 0 },
      { id: 'obelisk', x: 0.37, y: 0.12, h: 220, r: 28, light: { radius: 260, color: '#7fb8ff', intensity: 0.7, flicker: 0.06, oyK: 0.5 } },
      { id: 'dead_tree', x: 0.975, y: 0.98, h: 330, r: 0, flip: true },
    ],
    spawns: [{ x: 0.49, y: 0.86 }, { x: 0.5, y: 0.11 }],
    altar: { x: 0.5, y: 0.46 }, altars3: [[0.26, 0.33], [0.74, 0.34], [0.5, 0.74]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.64 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.28 },
  },
  // The Eclipse Colossus' sky platform: rune circle, blue-fire braziers, arches.
  'bg/boss_rift': {
    bounds: { x: 0.07, y: 0.13, w: 0.86, h: 0.72 },
    obstacles: [
      { x: 0.13, y: 0.1, r: 0.08 }, { x: 0.05, y: 0.25, r: 0.05 }, { x: 0.255, y: 0.12, r: 0.025 }, { x: 0.795, y: 0.125, r: 0.025 },
      { x: 0.9, y: 0.1, r: 0.08 }, { x: 0.95, y: 0.25, r: 0.05 }, { x: 0.135, y: 0.69, r: 0.03 }, { x: 0.96, y: 0.58, r: 0.03 },
      { x: 0.07, y: 0.8, r: 0.1 }, { x: 0.2, y: 0.9, r: 0.08 }, { x: 0.93, y: 0.78, r: 0.1 }, { x: 0.82, y: 0.9, r: 0.08 },
      { x: 0.02, y: 0.5, r: 0.05 }, { x: 0.985, y: 0.45, r: 0.04 }, { x: 0.5, y: 0.02, r: 0.06 },
    ],
    lights: [
      { x: 0.255, y: 0.07, r: 280, color: BLUEFIRE, i: 0.9, flicker: 0.2, fire: true }, { x: 0.795, y: 0.08, r: 280, color: BLUEFIRE, i: 0.9, flicker: 0.2, fire: true },
      { x: 0.135, y: 0.63, r: 280, color: BLUEFIRE, i: 0.9, flicker: 0.2, fire: true }, { x: 0.955, y: 0.525, r: 280, color: BLUEFIRE, i: 0.9, flicker: 0.2, fire: true },
      { x: 0.69, y: 0.03, r: 340, color: '#ff90ff', i: 0.5 }, { x: 0.5, y: 0.44, r: 240, color: '#ffc060', i: 0.25 },
    ],
    torches: [],
    props: [
      { id: 'floating_rock', x: 0.02, y: 0.9, h: 170, r: 0, float: true },
      { id: 'floating_rock', x: 0.985, y: 0.92, h: 150, r: 0, float: true, flip: true },
    ],
    spawns: [{ x: 0.5, y: 0.17 }, { x: 0.5, y: 0.84 }],
    altar: { x: 0.5, y: 0.5 }, altars3: [[0.25, 0.36], [0.75, 0.36], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.78 }, bossSpawn: { x: 0.5, y: 0.4 }, chest: { x: 0.5, y: 0.3 },
  },
  // ------------------------------------------------------------------ V2: Frostfang Peaks
  // Frozen lake clearing ringed by snowy pines, rocks and ice crystals; open gap at the bottom middle.
  'bg/arena_snow_1': {
    bounds: { x: 0.07, y: 0.1, w: 0.86, h: 0.78 },
    obstacles: [
      { x: 0.04, y: 0.12, r: 0.05 }, { x: 0.13, y: 0.07, r: 0.04 }, { x: 0.115, y: 0.14, r: 0.022 }, { x: 0.035, y: 0.35, r: 0.03 },
      { x: 0.02, y: 0.45, r: 0.035 }, { x: 0.04, y: 0.66, r: 0.05 }, { x: 0.06, y: 0.82, r: 0.07 }, { x: 0.16, y: 0.95, r: 0.06 },
      { x: 0.26, y: 0.95, r: 0.05 }, { x: 0.38, y: 0.96, r: 0.025 }, { x: 0.45, y: 0.02, r: 0.04 }, { x: 0.53, y: 0.04, r: 0.025 },
      { x: 0.78, y: 0.04, r: 0.04 }, { x: 0.84, y: 0.06, r: 0.03 }, { x: 0.97, y: 0.08, r: 0.05 }, { x: 0.96, y: 0.25, r: 0.04 },
      { x: 0.98, y: 0.45, r: 0.04 }, { x: 0.96, y: 0.69, r: 0.045 }, { x: 0.87, y: 0.86, r: 0.07 }, { x: 0.97, y: 0.84, r: 0.05 },
      { x: 0.72, y: 0.96, r: 0.05 },
    ],
    lights: [
      { x: 0.115, y: 0.11, r: 170, color: ICE, i: 0.5, flicker: 0.04 }, { x: 0.04, y: 0.34, r: 160, color: ICE, i: 0.5, flicker: 0.04 },
      { x: 0.84, y: 0.05, r: 180, color: ICE, i: 0.55, flicker: 0.04 }, { x: 0.97, y: 0.66, r: 160, color: ICE, i: 0.5, flicker: 0.04 },
      { x: 0.87, y: 0.8, r: 190, color: ICE, i: 0.55, flicker: 0.04 }, { x: 0.38, y: 0.94, r: 150, color: ICE, i: 0.45, flicker: 0.04 },
    ],
    torches: [{ x: 0.3, y: 0.11 }, { x: 0.68, y: 0.11 }],
    props: [
      { id: 'snow_pine', x: 0.03, y: 1.03, h: 500, r: 0, sway: 0.008 },
      { id: 'snow_pine', x: 0.985, y: 0.2, h: 430, r: 0, flip: true, sway: 0.008 },
      { id: 'snowman_broken', x: 0.19, y: 0.15, h: 125, r: 30 },
      { id: 'sled', x: 0.83, y: 0.17, h: 85, r: 30, flip: true },
      { id: 'ice_crystal', x: 0.925, y: 0.52, h: 130, r: 30, light: { radius: 190, color: ICE, intensity: 0.6, flicker: 0.04, oyK: 0.5 } },
    ],
    spawns: [{ x: 0.5, y: 0.89 }, { x: 0.62, y: 0.1 }],
    altar: { x: 0.5, y: 0.45 }, altars3: [[0.25, 0.33], [0.75, 0.34], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.63 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.28 },
  },
  // Big frozen lake: sled and rocks top-left, fishing dock + cabin top-right, crystal rocks in the lower corners.
  'bg/arena_snow_2': {
    bounds: { x: 0.06, y: 0.1, w: 0.88, h: 0.8 },
    obstacles: [
      { x: 0.06, y: 0.08, r: 0.07 }, { x: 0.15, y: 0.16, r: 0.045 }, { x: 0.02, y: 0.22, r: 0.04 }, { x: 0.26, y: 0.05, r: 0.05 },
      { x: 0.29, y: 0.11, r: 0.025 }, { x: 0.32, y: 0.04, r: 0.03 }, { x: 0.77, y: 0.02, r: 0.035 }, { x: 0.77, y: 0.1, r: 0.012 },
      { x: 0.785, y: 0.125, r: 0.012 }, { x: 0.835, y: 0.1, r: 0.015 }, { x: 0.92, y: 0.09, r: 0.08 }, { x: 0.88, y: 0.18, r: 0.035 },
      { x: 0.98, y: 0.22, r: 0.03 }, { x: 0.02, y: 0.6, r: 0.04 }, { x: 0.04, y: 0.72, r: 0.05 }, { x: 0.08, y: 0.86, r: 0.07 },
      { x: 0.13, y: 0.83, r: 0.03 }, { x: 0.18, y: 0.95, r: 0.06 }, { x: 0.98, y: 0.58, r: 0.04 }, { x: 0.95, y: 0.7, r: 0.05 },
      { x: 0.9, y: 0.82, r: 0.05 }, { x: 0.84, y: 0.95, r: 0.06 }, { x: 0.97, y: 0.9, r: 0.06 },
    ],
    lights: [
      { x: 0.875, y: 0.14, r: 220, color: LANTERN, i: 0.8, flicker: 0.12 },
      { x: 0.32, y: 0.04, r: 170, color: ICE, i: 0.5, flicker: 0.04 }, { x: 0.8, y: 0.04, r: 160, color: ICE, i: 0.5, flicker: 0.04 },
      { x: 0.98, y: 0.23, r: 150, color: ICE, i: 0.45, flicker: 0.04 }, { x: 0.035, y: 0.76, r: 170, color: ICE, i: 0.5, flicker: 0.04 },
      { x: 0.14, y: 0.83, r: 200, color: ICE, i: 0.55, flicker: 0.04 }, { x: 0.89, y: 0.79, r: 200, color: ICE, i: 0.55, flicker: 0.04 },
    ],
    torches: [{ x: 0.42, y: 0.1 }, { x: 0.62, y: 0.1 }],
    props: [
      { id: 'snow_pine', x: 0.985, y: 1.03, h: 470, r: 0, flip: true, sway: 0.008 },
      { id: 'ice_rock', x: 0.36, y: 0.965, h: 105, r: 0 },
      { id: 'frozen_barrel', x: 0.71, y: 0.1, h: 90, r: 24, flip: true },
    ],
    spawns: [{ x: 0.5, y: 0.9 }, { x: 0.94, y: 0.38 }, { x: 0.55, y: 0.1 }],
    altar: { x: 0.5, y: 0.46 }, altars3: [[0.26, 0.36], [0.74, 0.36], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.64 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.28 },
  },
  // Bjornak's ice cave: crystal throne at the top, frozen bones in the corners, crystal walls all around.
  'bg/boss_snow': {
    bounds: { x: 0.07, y: 0.15, w: 0.86, h: 0.74 },
    obstacles: [
      { x: 0.5, y: 0.08, r: 0.07 }, { x: 0.15, y: 0.07, r: 0.05 }, { x: 0.3, y: 0.06, r: 0.05 }, { x: 0.7, y: 0.06, r: 0.05 },
      { x: 0.85, y: 0.06, r: 0.05 }, { x: 0.03, y: 0.2, r: 0.06 }, { x: 0.06, y: 0.32, r: 0.04 }, { x: 0.11, y: 0.2, r: 0.035 },
      { x: 0.88, y: 0.18, r: 0.045 }, { x: 0.97, y: 0.25, r: 0.05 }, { x: 0.95, y: 0.36, r: 0.03 }, { x: 0.02, y: 0.5, r: 0.03 },
      { x: 0.03, y: 0.7, r: 0.05 }, { x: 0.06, y: 0.84, r: 0.06 }, { x: 0.16, y: 0.93, r: 0.06 }, { x: 0.97, y: 0.68, r: 0.05 },
      { x: 0.92, y: 0.85, r: 0.06 }, { x: 0.82, y: 0.94, r: 0.05 }, { x: 0.73, y: 0.97, r: 0.04 }, { x: 0.88, y: 0.8, r: 0.03 },
    ],
    lights: [
      { x: 0.5, y: 0.06, r: 320, color: '#9fdcff', i: 0.6, flicker: 0.04 }, { x: 0.04, y: 0.12, r: 230, color: ICE, i: 0.55, flicker: 0.04 },
      { x: 0.13, y: 0.08, r: 170, color: ICE, i: 0.5, flicker: 0.04 }, { x: 0.37, y: 0.07, r: 170, color: ICE, i: 0.5, flicker: 0.04 },
      { x: 0.62, y: 0.06, r: 180, color: ICE, i: 0.5, flicker: 0.04 }, { x: 0.97, y: 0.6, r: 230, color: ICE, i: 0.55, flicker: 0.04 },
      { x: 0.06, y: 0.88, r: 210, color: ICE, i: 0.55, flicker: 0.04 }, { x: 0.86, y: 0.9, r: 200, color: ICE, i: 0.5, flicker: 0.04 },
    ],
    torches: [{ x: 0.25, y: 0.16 }, { x: 0.75, y: 0.16 }, { x: 0.075, y: 0.56 }, { x: 0.925, y: 0.5 }],
    props: [],
    spawns: [{ x: 0.5, y: 0.18 }, { x: 0.5, y: 0.88 }],
    altar: { x: 0.5, y: 0.5 }, altars3: [[0.25, 0.36], [0.75, 0.36], [0.5, 0.77]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.72 },
    player: { x: 0.5, y: 0.78 }, bossSpawn: { x: 0.5, y: 0.33 }, chest: { x: 0.5, y: 0.3 },
  },
  // ------------------------------------------------------------------ V2: Sunscorch Dunes
  // Sun-baked temple courtyard: ruined walls, a red sun banner, fallen columns, palms and cacti.
  'bg/arena_desert_1': {
    bounds: { x: 0.06, y: 0.14, w: 0.88, h: 0.74 },
    obstacles: [
      { x: 0.04, y: 0.15, r: 0.06 }, { x: 0.13, y: 0.08, r: 0.05 }, { x: 0.21, y: 0.1, r: 0.03 }, { x: 0.3, y: 0.06, r: 0.04 },
      { x: 0.245, y: 0.165, r: 0.018 }, { x: 0.78, y: 0.09, r: 0.05 }, { x: 0.86, y: 0.16, r: 0.03 }, { x: 0.9, y: 0.08, r: 0.05 },
      { x: 0.97, y: 0.08, r: 0.04 }, { x: 0.98, y: 0.3, r: 0.04 }, { x: 0.94, y: 0.37, r: 0.02 }, { x: 0.98, y: 0.58, r: 0.03 },
      { x: 0.03, y: 0.47, r: 0.035 }, { x: 0.02, y: 0.6, r: 0.03 }, { x: 0.02, y: 0.78, r: 0.04 }, { x: 0.11, y: 0.9, r: 0.06 },
      { x: 0.05, y: 0.95, r: 0.05 }, { x: 0.27, y: 0.94, r: 0.05 }, { x: 0.37, y: 0.96, r: 0.03 }, { x: 0.88, y: 0.9, r: 0.06 },
      { x: 0.97, y: 0.85, r: 0.05 }, { x: 0.72, y: 0.97, r: 0.03 },
    ],
    lights: [{ x: 0.13, y: 0.07, r: 200, color: SUN, i: 0.35 }, { x: 0.78, y: 0.08, r: 220, color: SUN, i: 0.35 }],
    torches: [{ x: 0.36, y: 0.15 }, { x: 0.64, y: 0.15 }],
    props: [
      { id: 'palm_tree', x: 0.985, y: 1.03, h: 500, r: 0, flip: true, sway: 0.012 },
      { id: 'pharaoh_statue', x: 0.075, y: 0.36, h: 250, r: 32 },
      { id: 'clay_pots', x: 0.925, y: 0.46, h: 88, r: 24, flip: true },
      { id: 'cactus', x: 0.62, y: 0.955, h: 120, r: 0 },
    ],
    spawns: [{ x: 0.55, y: 0.9 }, { x: 0.55, y: 0.13 }],
    altar: { x: 0.5, y: 0.47 }, altars3: [[0.25, 0.36], [0.75, 0.36], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.64 }, bossSpawn: { x: 0.5, y: 0.32 }, chest: { x: 0.5, y: 0.3 },
  },
  // Oasis camp: a pool and palms on the left, striped merchant tents top + right, a painted campfire at the top.
  'bg/arena_desert_2': {
    bounds: { x: 0.07, y: 0.13, w: 0.86, h: 0.76 },
    obstacles: [
      { x: 0.06, y: 0.06, r: 0.06 }, { x: 0.08, y: 0.33, r: 0.1 }, { x: 0.15, y: 0.27, r: 0.045 }, { x: 0.05, y: 0.48, r: 0.06 },
      { x: 0.17, y: 0.41, r: 0.025 }, { x: 0.19, y: 0.08, r: 0.04 }, { x: 0.26, y: 0.04, r: 0.05 }, { x: 0.35, y: 0.05, r: 0.02 },
      { x: 0.45, y: 0.06, r: 0.035 }, { x: 0.37, y: 0.06, r: 0.03 }, { x: 0.63, y: 0.03, r: 0.03 }, { x: 0.67, y: 0.05, r: 0.03 },
      { x: 0.78, y: 0.06, r: 0.05 }, { x: 0.87, y: 0.08, r: 0.06 }, { x: 0.95, y: 0.18, r: 0.06 }, { x: 0.93, y: 0.3, r: 0.05 },
      { x: 0.88, y: 0.32, r: 0.025 }, { x: 0.86, y: 0.18, r: 0.025 }, { x: 0.04, y: 0.68, r: 0.05 }, { x: 0.03, y: 0.8, r: 0.05 },
      { x: 0.1, y: 0.9, r: 0.07 }, { x: 0.2, y: 0.95, r: 0.05 }, { x: 0.95, y: 0.62, r: 0.04 }, { x: 0.86, y: 0.82, r: 0.04 },
      { x: 0.92, y: 0.88, r: 0.05 }, { x: 0.82, y: 0.93, r: 0.04 }, { x: 0.98, y: 0.95, r: 0.05 },
    ],
    lights: [{ x: 0.445, y: 0.06, r: 340, color: FIRE, i: 0.95, flicker: 0.25, fire: true }, { x: 0.1, y: 0.36, r: 260, color: '#7fe8ff', i: 0.35 }],
    torches: [{ x: 0.28, y: 0.14 }, { x: 0.72, y: 0.14 }],
    props: [
      { id: 'palm_tree', x: 0.02, y: 1.03, h: 500, r: 0, sway: 0.012 },
      { id: 'clay_pots', x: 0.6, y: 0.94, h: 80, r: 0, flip: true },
    ],
    spawns: [{ x: 0.5, y: 0.9 }, { x: 0.56, y: 0.12 }],
    altar: { x: 0.52, y: 0.47 }, altars3: [[0.31, 0.33], [0.76, 0.38], [0.52, 0.76]], bossAltars: [[0.5, 0.8], [0.27, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.52, y: 0.64 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.52, y: 0.28 },
  },
  // Sekhara's sunken temple: scorpion mosaic floor, jackal statues and painted columns around the ring.
  'bg/boss_desert': {
    bounds: { x: 0.07, y: 0.14, w: 0.86, h: 0.74 },
    obstacles: [
      { x: 0.05, y: 0.12, r: 0.07 }, { x: 0.15, y: 0.06, r: 0.04 }, { x: 0.38, y: 0.04, r: 0.03 }, { x: 0.5, y: 0.03, r: 0.05 },
      { x: 0.62, y: 0.04, r: 0.03 }, { x: 0.84, y: 0.1, r: 0.04 }, { x: 0.95, y: 0.14, r: 0.07 }, { x: 0.04, y: 0.3, r: 0.04 },
      { x: 0.97, y: 0.32, r: 0.03 }, { x: 0.02, y: 0.52, r: 0.035 }, { x: 0.04, y: 0.64, r: 0.03 }, { x: 0.08, y: 0.8, r: 0.06 },
      { x: 0.06, y: 0.93, r: 0.05 }, { x: 0.2, y: 0.92, r: 0.05 }, { x: 0.32, y: 0.95, r: 0.04 }, { x: 0.98, y: 0.5, r: 0.035 },
      { x: 0.96, y: 0.64, r: 0.03 }, { x: 0.91, y: 0.8, r: 0.06 }, { x: 0.94, y: 0.93, r: 0.05 }, { x: 0.75, y: 0.93, r: 0.06 },
      { x: 0.62, y: 0.96, r: 0.03 },
    ],
    lights: [{ x: 0.5, y: 0.45, r: 360, color: SUN, i: 0.22 }],
    torches: [{ x: 0.25, y: 0.15 }, { x: 0.75, y: 0.15 }, { x: 0.075, y: 0.42 }, { x: 0.925, y: 0.42 }],
    props: [],
    spawns: [{ x: 0.5, y: 0.15 }, { x: 0.5, y: 0.88 }],
    altar: { x: 0.5, y: 0.5 }, altars3: [[0.25, 0.36], [0.75, 0.36], [0.5, 0.77]], bossAltars: [[0.5, 0.8], [0.24, 0.5], [0.76, 0.5]], bossPlayer: { x: 0.5, y: 0.72 },
    player: { x: 0.5, y: 0.78 }, bossSpawn: { x: 0.5, y: 0.36 }, chest: { x: 0.5, y: 0.3 },
  },
  // ------------------------------------------------------------------ V2: Cinder Forge
  // Cracked basalt plateau: a lava fall top-left, lava rivers in three corners.
  'bg/arena_volcano_1': {
    bounds: { x: 0.06, y: 0.1, w: 0.88, h: 0.8 },
    obstacles: [
      { x: 0.07, y: 0.08, r: 0.08 }, { x: 0.17, y: 0.12, r: 0.04 }, { x: 0.28, y: 0.03, r: 0.04 }, { x: 0.36, y: 0.05, r: 0.025 },
      { x: 0.75, y: 0.03, r: 0.04 }, { x: 0.87, y: 0.06, r: 0.05 }, { x: 0.95, y: 0.18, r: 0.06 }, { x: 0.98, y: 0.32, r: 0.03 },
      { x: 0.03, y: 0.3, r: 0.04 }, { x: 0.02, y: 0.42, r: 0.035 }, { x: 0.97, y: 0.45, r: 0.03 }, { x: 0.98, y: 0.62, r: 0.04 },
      { x: 0.04, y: 0.72, r: 0.06 }, { x: 0.09, y: 0.86, r: 0.07 }, { x: 0.2, y: 0.93, r: 0.06 }, { x: 0.29, y: 0.97, r: 0.04 },
      { x: 0.96, y: 0.78, r: 0.04 }, { x: 0.92, y: 0.9, r: 0.07 }, { x: 0.8, y: 0.93, r: 0.04 }, { x: 0.63, y: 0.97, r: 0.025 },
    ],
    lights: [
      { x: 0.06, y: 0.1, r: 320, color: LAVA, i: 0.9, flicker: 0.12, fire: true }, { x: 0.95, y: 0.2, r: 290, color: LAVA, i: 0.85, flicker: 0.12 },
      { x: 0.97, y: 0.04, r: 220, color: LAVA, i: 0.8, flicker: 0.12 }, { x: 0.05, y: 0.82, r: 300, color: LAVA, i: 0.85, flicker: 0.12, fire: true },
      { x: 0.19, y: 0.9, r: 230, color: LAVA, i: 0.8, flicker: 0.12 }, { x: 0.93, y: 0.88, r: 300, color: LAVA, i: 0.9, flicker: 0.12, fire: true },
      { x: 0.98, y: 0.66, r: 190, color: LAVA, i: 0.75, flicker: 0.12 },
    ],
    torches: [{ x: 0.3, y: 0.12 }, { x: 0.68, y: 0.12 }],
    props: [
      { id: 'charred_tree', x: 0.115, y: 0.33, h: 330, r: 22, sway: 0.004 },
      { id: 'anvil', x: 0.885, y: 0.47, h: 92, r: 30, flip: true },
      { id: 'obsidian_spire', x: 0.75, y: 0.985, h: 250, r: 0 },
      { id: 'lava_rock', x: 0.47, y: 0.975, h: 110, r: 0 },
    ],
    spawns: [{ x: 0.45, y: 0.9 }, { x: 0.55, y: 0.1 }],
    altar: { x: 0.5, y: 0.46 }, altars3: [[0.26, 0.34], [0.74, 0.35], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.63 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.28 },
  },
  // Dwarven forge hall: two furnaces + cauldrons along the top wall, iron floor grates, gates top and bottom.
  'bg/arena_volcano_2': {
    bounds: { x: 0.08, y: 0.16, w: 0.84, h: 0.68 },
    obstacles: [
      { x: 0.05, y: 0.12, r: 0.06 }, { x: 0.13, y: 0.17, r: 0.04 }, { x: 0.21, y: 0.07, r: 0.04 }, { x: 0.29, y: 0.1, r: 0.03 },
      { x: 0.5, y: 0.05, r: 0.05 }, { x: 0.67, y: 0.08, r: 0.03 }, { x: 0.79, y: 0.07, r: 0.04 }, { x: 0.88, y: 0.15, r: 0.04 },
      { x: 0.97, y: 0.15, r: 0.05 }, { x: 0.92, y: 0.27, r: 0.03 }, { x: 0.02, y: 0.25, r: 0.04 }, { x: 0.03, y: 0.38, r: 0.035 },
      { x: 0.02, y: 0.5, r: 0.035 }, { x: 0.04, y: 0.62, r: 0.04 }, { x: 0.06, y: 0.78, r: 0.06 }, { x: 0.15, y: 0.85, r: 0.05 },
      { x: 0.1, y: 0.95, r: 0.06 }, { x: 0.3, y: 0.89, r: 0.04 }, { x: 0.4, y: 0.94, r: 0.04 }, { x: 0.5, y: 0.94, r: 0.03 },
      { x: 0.6, y: 0.94, r: 0.04 }, { x: 0.69, y: 0.89, r: 0.035 }, { x: 0.98, y: 0.38, r: 0.035 }, { x: 0.98, y: 0.55, r: 0.035 },
      { x: 0.97, y: 0.68, r: 0.04 }, { x: 0.83, y: 0.83, r: 0.05 }, { x: 0.92, y: 0.85, r: 0.06 }, { x: 0.97, y: 0.95, r: 0.05 },
      { x: 0.8, y: 0.95, r: 0.04 },
    ],
    lights: [
      { x: 0.21, y: 0.08, r: 300, color: MAGMA, i: 0.9, flicker: 0.2, fire: true }, { x: 0.79, y: 0.08, r: 300, color: MAGMA, i: 0.9, flicker: 0.2, fire: true },
      { x: 0.05, y: 0.11, r: 230, color: LAVA, i: 0.8, flicker: 0.12 }, { x: 0.1, y: 0.19, r: 190, color: LAVA, i: 0.7, flicker: 0.12 },
      { x: 0.92, y: 0.25, r: 210, color: LAVA, i: 0.75, flicker: 0.12 }, { x: 0.03, y: 0.76, r: 230, color: LAVA, i: 0.8, flicker: 0.12 },
      { x: 0.08, y: 0.95, r: 230, color: LAVA, i: 0.8, flicker: 0.12 }, { x: 0.98, y: 0.8, r: 250, color: LAVA, i: 0.85, flicker: 0.12 },
    ],
    torches: [],
    props: [
      { id: 'anvil', x: 0.36, y: 0.2, h: 92, r: 30 },
      { id: 'forge_chimney', x: 0.975, y: 1.0, h: 330, r: 0, flip: true, fire: true, light: { radius: 260, color: MAGMA, intensity: 0.8, flicker: 0.2, oyK: 0.3 } },
    ],
    spawns: [{ x: 0.5, y: 0.17 }, { x: 0.5, y: 0.84 }],
    altar: { x: 0.5, y: 0.48 }, altars3: [[0.27, 0.36], [0.73, 0.36], [0.5, 0.74]], bossAltars: [[0.5, 0.78], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.7 },
    player: { x: 0.5, y: 0.64 }, bossSpawn: { x: 0.5, y: 0.32 }, chest: { x: 0.5, y: 0.3 },
  },
  // Pyrax's lair: a basalt island in a lava lake, giant ribs on the left and a dragon skull top-right.
  'bg/boss_volcano': {
    bounds: { x: 0.08, y: 0.14, w: 0.84, h: 0.7 },
    obstacles: [
      { x: 0.08, y: 0.15, r: 0.09 }, { x: 0.2, y: 0.05, r: 0.05 }, { x: 0.25, y: 0.09, r: 0.03 }, { x: 0.4, y: 0.05, r: 0.05 },
      { x: 0.62, y: 0.08, r: 0.03 }, { x: 0.68, y: 0.03, r: 0.04 }, { x: 0.86, y: 0.1, r: 0.08 }, { x: 0.96, y: 0.25, r: 0.06 },
      { x: 0.97, y: 0.4, r: 0.04 }, { x: 0.94, y: 0.52, r: 0.04 }, { x: 0.94, y: 0.66, r: 0.05 }, { x: 0.03, y: 0.38, r: 0.05 },
      { x: 0.03, y: 0.55, r: 0.05 }, { x: 0.07, y: 0.68, r: 0.06 }, { x: 0.13, y: 0.8, r: 0.07 }, { x: 0.26, y: 0.88, r: 0.05 },
      { x: 0.38, y: 0.95, r: 0.04 }, { x: 0.54, y: 0.95, r: 0.04 }, { x: 0.7, y: 0.92, r: 0.05 }, { x: 0.82, y: 0.83, r: 0.05 },
      { x: 0.9, y: 0.78, r: 0.05 }, { x: 0.79, y: 0.73, r: 0.025 },
    ],
    lights: [
      { x: 0.05, y: 0.05, r: 290, color: LAVA, i: 0.85, flicker: 0.12 }, { x: 0.41, y: 0.04, r: 230, color: LAVA, i: 0.8, flicker: 0.15, fire: true },
      { x: 0.95, y: 0.17, r: 300, color: LAVA, i: 0.9, flicker: 0.12, fire: true }, { x: 0.97, y: 0.46, r: 260, color: LAVA, i: 0.8, flicker: 0.12 },
      { x: 0.02, y: 0.5, r: 240, color: LAVA, i: 0.8, flicker: 0.12 }, { x: 0.1, y: 0.78, r: 300, color: LAVA, i: 0.9, flicker: 0.12, fire: true },
      { x: 0.35, y: 0.9, r: 250, color: LAVA, i: 0.8, flicker: 0.15, fire: true }, { x: 0.92, y: 0.88, r: 300, color: LAVA, i: 0.85, flicker: 0.12 },
    ],
    torches: [],
    props: [],
    spawns: [{ x: 0.5, y: 0.16 }, { x: 0.5, y: 0.84 }],
    altar: { x: 0.5, y: 0.5 }, altars3: [[0.26, 0.36], [0.74, 0.36], [0.5, 0.76]], bossAltars: [[0.5, 0.78], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.7 },
    player: { x: 0.5, y: 0.76 }, bossSpawn: { x: 0.5, y: 0.36 }, chest: { x: 0.5, y: 0.3 },
  },
  // ------------------------------------------------------------------ V3: Gloomfen Marsh
  // Mud island in a lily-pad bog: mangrove roots top-left / bottom-right, stumps, reeds and rocks on every shore.
  'bg/arena_mire_1': {
    bounds: { x: 0.075, y: 0.11, w: 0.85, h: 0.77 },
    obstacles: [
      { x: 0.1, y: 0.09, r: 0.07 }, { x: 0.225, y: 0.1, r: 0.025 }, { x: 0.28, y: 0.04, r: 0.03 }, { x: 0.41, y: 0.04, r: 0.03 },
      { x: 0.6, y: 0.05, r: 0.03 }, { x: 0.71, y: 0.09, r: 0.028 }, { x: 0.8, y: 0.07, r: 0.04 }, { x: 0.86, y: 0.08, r: 0.03 },
      { x: 0.88, y: 0.23, r: 0.022 }, { x: 0.935, y: 0.32, r: 0.018 }, { x: 0.975, y: 0.45, r: 0.03 }, { x: 0.87, y: 0.65, r: 0.026 },
      { x: 0.94, y: 0.7, r: 0.06 }, { x: 0.88, y: 0.83, r: 0.06 }, { x: 0.76, y: 0.88, r: 0.04 }, { x: 0.57, y: 0.93, r: 0.035 },
      { x: 0.45, y: 0.89, r: 0.025 }, { x: 0.2, y: 0.86, r: 0.045 }, { x: 0.15, y: 0.8, r: 0.045 }, { x: 0.12, y: 0.71, r: 0.03 },
      { x: 0.065, y: 0.68, r: 0.03 }, { x: 0.03, y: 0.47, r: 0.035 }, { x: 0.09, y: 0.48, r: 0.022 }, { x: 0.08, y: 0.3, r: 0.025 },
      { x: 0.03, y: 0.88, r: 0.06 },
    ],
    lights: [
      { x: 0.03, y: 0.2, r: 170, color: FIREFLY, i: 0.35, flicker: 0.1 }, { x: 0.95, y: 0.26, r: 170, color: FIREFLY, i: 0.35, flicker: 0.1 },
      { x: 0.98, y: 0.6, r: 160, color: FIREFLY, i: 0.32, flicker: 0.1 }, { x: 0.32, y: 0.95, r: 170, color: FIREFLY, i: 0.32, flicker: 0.1 },
      { x: 0.02, y: 0.62, r: 160, color: FIREFLY, i: 0.32, flicker: 0.1 }, { x: 0.66, y: 0.03, r: 150, color: FIREFLY, i: 0.3, flicker: 0.1 },
    ],
    torches: [{ x: 0.33, y: 0.12 }, { x: 0.66, y: 0.12 }],
    props: [
      { id: 'mangrove_tree', x: 0.985, y: 1.04, h: 470, r: 0, flip: true, sway: 0.006 },
      { id: 'reed_clump', x: 0.62, y: 0.965, h: 130, r: 0 },
      { id: 'lily_pond', x: 0.06, y: 1.0, h: 150, r: 0 },
      { id: 'frog_totem', x: 0.9, y: 0.5, h: 160, r: 24, light: { radius: 150, color: FIREFLY, intensity: 0.4, flicker: 0.08, oyK: 0.7 } },
      { id: 'reed_clump', x: 0.04, y: 0.36, h: 120, r: 0, flip: true },
    ],
    spawns: [{ x: 0.5, y: 0.12 }, { x: 0.5, y: 0.87 }, { x: 0.93, y: 0.4 }],
    altar: { x: 0.5, y: 0.47 }, altars3: [[0.26, 0.35], [0.74, 0.35], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.64 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.29 },
  },
  // Mangrove clearing: a boardwalk winds through the water on the left, a jetty top-right, root tangles in the corners.
  'bg/arena_mire_2': {
    bounds: { x: 0.13, y: 0.1, w: 0.81, h: 0.8 },
    obstacles: [
      { x: 0.14, y: 0.08, r: 0.07 }, { x: 0.24, y: 0.1, r: 0.04 }, { x: 0.29, y: 0.04, r: 0.03 }, { x: 0.35, y: 0.04, r: 0.025 },
      { x: 0.42, y: 0.03, r: 0.025 }, { x: 0.69, y: 0.08, r: 0.025 }, { x: 0.71, y: 0.03, r: 0.02 }, { x: 0.79, y: 0.06, r: 0.04 },
      { x: 0.86, y: 0.13, r: 0.03 }, { x: 0.95, y: 0.15, r: 0.07 }, { x: 0.88, y: 0.23, r: 0.035 }, { x: 0.88, y: 0.28, r: 0.022 },
      { x: 0.94, y: 0.4, r: 0.03 }, { x: 0.97, y: 0.55, r: 0.035 }, { x: 0.92, y: 0.68, r: 0.04 }, { x: 0.9, y: 0.74, r: 0.03 },
      { x: 0.97, y: 0.8, r: 0.05 }, { x: 0.88, y: 0.88, r: 0.06 }, { x: 0.82, y: 0.86, r: 0.03 }, { x: 0.785, y: 0.9, r: 0.016 },
      { x: 0.68, y: 0.93, r: 0.035 }, { x: 0.35, y: 0.94, r: 0.03 }, { x: 0.3, y: 0.87, r: 0.025 }, { x: 0.245, y: 0.83, r: 0.016 },
      { x: 0.17, y: 0.8, r: 0.035 }, { x: 0.06, y: 0.92, r: 0.08 }, { x: 0.12, y: 0.55, r: 0.025 }, { x: 0.09, y: 0.38, r: 0.03 },
      { x: 0.14, y: 0.26, r: 0.018 },
    ],
    lights: [
      { x: 0.08, y: 0.5, r: 170, color: FIREFLY, i: 0.32, flicker: 0.1 }, { x: 0.52, y: 0.03, r: 170, color: FIREFLY, i: 0.32, flicker: 0.1 },
      { x: 0.97, y: 0.35, r: 170, color: FIREFLY, i: 0.32, flicker: 0.1 }, { x: 0.52, y: 0.97, r: 160, color: FIREFLY, i: 0.3, flicker: 0.1 },
      { x: 0.1, y: 0.85, r: 170, color: FIREFLY, i: 0.32, flicker: 0.1 },
    ],
    torches: [{ x: 0.35, y: 0.12 }, { x: 0.62, y: 0.11 }],
    props: [
      { id: 'rotten_boat', x: 0.05, y: 0.73, h: 150, r: 0 },
      { id: 'reed_clump', x: 0.5, y: 0.975, h: 130, r: 0, flip: true },
      { id: 'frog_totem', x: 0.2, y: 0.47, h: 150, r: 24, light: { radius: 150, color: FIREFLY, intensity: 0.4, flicker: 0.08, oyK: 0.7 } },
      { id: 'swamp_stump', x: 0.62, y: 0.13, h: 105, r: 26, flip: true },
    ],
    spawns: [{ x: 0.16, y: 0.32 }, { x: 0.2, y: 0.71 }, { x: 0.78, y: 0.13 }, { x: 0.55, y: 0.9 }],
    altar: { x: 0.54, y: 0.47 }, altars3: [[0.33, 0.35], [0.76, 0.36], [0.54, 0.76]], bossAltars: [[0.54, 0.8], [0.3, 0.5], [0.78, 0.5]], bossPlayer: { x: 0.54, y: 0.71 },
    player: { x: 0.54, y: 0.64 }, bossSpawn: { x: 0.54, y: 0.3 }, chest: { x: 0.54, y: 0.29 },
  },
  // Grogg's court: an oval mud ring walled by mossy stone blocks, his toadstool throne at the top, lily pads all around.
  'bg/boss_mire': {
    bounds: { x: 0.07, y: 0.14, w: 0.86, h: 0.73 },
    obstacles: [
      { x: 0.5, y: 0.07, r: 0.07 }, { x: 0.4, y: 0.06, r: 0.03 }, { x: 0.62, y: 0.06, r: 0.03 }, { x: 0.31, y: 0.08, r: 0.03 },
      { x: 0.25, y: 0.11, r: 0.035 }, { x: 0.15, y: 0.17, r: 0.05 }, { x: 0.06, y: 0.26, r: 0.05 }, { x: 0.03, y: 0.42, r: 0.035 },
      { x: 0.04, y: 0.58, r: 0.04 }, { x: 0.1, y: 0.68, r: 0.04 }, { x: 0.17, y: 0.79, r: 0.04 }, { x: 0.26, y: 0.87, r: 0.04 },
      { x: 0.38, y: 0.92, r: 0.035 }, { x: 0.48, y: 0.94, r: 0.035 }, { x: 0.58, y: 0.94, r: 0.035 }, { x: 0.67, y: 0.9, r: 0.04 },
      { x: 0.78, y: 0.84, r: 0.05 }, { x: 0.86, y: 0.72, r: 0.05 }, { x: 0.93, y: 0.62, r: 0.035 }, { x: 0.96, y: 0.46, r: 0.03 },
      { x: 0.94, y: 0.31, r: 0.03 }, { x: 0.9, y: 0.22, r: 0.05 }, { x: 0.8, y: 0.13, r: 0.035 }, { x: 0.72, y: 0.09, r: 0.035 },
    ],
    lights: [
      { x: 0.41, y: 0.04, r: 190, color: TOADSTOOL, i: 0.55, flicker: 0.06 }, { x: 0.57, y: 0.02, r: 190, color: TOADSTOOL, i: 0.55, flicker: 0.06 },
      { x: 0.64, y: 0.07, r: 160, color: TOADSTOOL, i: 0.5, flicker: 0.06 }, { x: 0.91, y: 0.33, r: 170, color: TOADSTOOL, i: 0.5, flicker: 0.06 },
      { x: 0.01, y: 0.53, r: 170, color: TOADSTOOL, i: 0.5, flicker: 0.06 }, { x: 0.93, y: 0.7, r: 170, color: TOADSTOOL, i: 0.5, flicker: 0.06 },
      { x: 0.17, y: 0.2, r: 150, color: TOADSTOOL, i: 0.45, flicker: 0.06 }, { x: 0.12, y: 0.82, r: 160, color: FIREFLY, i: 0.3, flicker: 0.1 },
      { x: 0.5, y: 0.5, r: 360, color: '#9be04a', i: 0.12 },
    ],
    torches: [{ x: 0.27, y: 0.17 }, { x: 0.73, y: 0.17 }, { x: 0.085, y: 0.5 }, { x: 0.915, y: 0.5 }],
    props: [{ id: 'lily_pond', x: 0.95, y: 1.02, h: 160, r: 0, flip: true }],
    spawns: [{ x: 0.5, y: 0.16 }, { x: 0.5, y: 0.86 }],
    altar: { x: 0.5, y: 0.5 }, altars3: [[0.25, 0.36], [0.75, 0.36], [0.5, 0.77]], bossAltars: [[0.5, 0.78], [0.24, 0.5], [0.76, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.76 }, bossSpawn: { x: 0.5, y: 0.32 }, chest: { x: 0.5, y: 0.3 },
  },
  // ------------------------------------------------------------------ V3: Skyreach Ruins
  // Marble plaza above the clouds: a gold compass rose in the middle, broken pillars and balustrades on the rim.
  'bg/arena_sky_1': {
    bounds: { x: 0.06, y: 0.14, w: 0.88, h: 0.75 },
    obstacles: [
      { x: 0.08, y: 0.15, r: 0.06 }, { x: 0.13, y: 0.1, r: 0.04 }, { x: 0.04, y: 0.28, r: 0.04 }, { x: 0.18, y: 0.06, r: 0.04 },
      { x: 0.27, y: 0.07, r: 0.04 }, { x: 0.385, y: 0.08, r: 0.03 }, { x: 0.49, y: 0.09, r: 0.025 }, { x: 0.62, y: 0.08, r: 0.03 },
      { x: 0.7, y: 0.06, r: 0.03 }, { x: 0.77, y: 0.07, r: 0.03 }, { x: 0.83, y: 0.08, r: 0.04 }, { x: 0.88, y: 0.15, r: 0.04 },
      { x: 0.93, y: 0.2, r: 0.04 }, { x: 0.96, y: 0.3, r: 0.035 }, { x: 0.985, y: 0.42, r: 0.03 }, { x: 0.99, y: 0.55, r: 0.025 },
      { x: 0.97, y: 0.69, r: 0.03 }, { x: 0.93, y: 0.77, r: 0.045 }, { x: 0.86, y: 0.86, r: 0.04 }, { x: 0.74, y: 0.91, r: 0.05 },
      { x: 0.66, y: 0.95, r: 0.03 }, { x: 0.33, y: 0.97, r: 0.03 }, { x: 0.27, y: 0.95, r: 0.035 }, { x: 0.18, y: 0.92, r: 0.05 },
      { x: 0.13, y: 0.85, r: 0.04 }, { x: 0.07, y: 0.75, r: 0.045 }, { x: 0.03, y: 0.62, r: 0.03 }, { x: 0.015, y: 0.45, r: 0.03 },
    ],
    lights: [
      { x: 0.5, y: 0.45, r: 360, color: SUN, i: 0.16 }, { x: 0.03, y: 0.06, r: 220, color: STORM, i: 0.25 },
      { x: 0.97, y: 0.06, r: 220, color: STORM, i: 0.25 },
    ],
    torches: [{ x: 0.36, y: 0.15 }, { x: 0.64, y: 0.15 }],
    props: [
      { id: 'cloud_puff', x: 0.03, y: 0.99, h: 170, r: 0, float: true },
      { id: 'cloud_puff', x: 0.97, y: 0.995, h: 150, r: 0, float: true, flip: true },
      { id: 'broken_statue_wing', x: 0.105, y: 0.47, h: 150, r: 30 },
      { id: 'sky_crystal', x: 0.925, y: 0.52, h: 135, r: 22, light: { radius: 200, color: CYAN, intensity: 0.6, flicker: 0.05, oyK: 0.5 } },
    ],
    spawns: [{ x: 0.5, y: 0.15 }, { x: 0.5, y: 0.89 }],
    altar: { x: 0.5, y: 0.46 }, altars3: [[0.25, 0.36], [0.75, 0.36], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.64 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.29 },
  },
  // Wind temple: a round marble disc with a wind-spiral mosaic, banner pillars on the rim, four bridges out to the sky.
  'bg/arena_sky_2': {
    bounds: { x: 0.08, y: 0.13, w: 0.84, h: 0.75 },
    obstacles: [
      { x: 0.17, y: 0.11, r: 0.05 }, { x: 0.26, y: 0.1, r: 0.035 }, { x: 0.1, y: 0.21, r: 0.04 }, { x: 0.33, y: 0.09, r: 0.03 },
      { x: 0.38, y: 0.07, r: 0.03 }, { x: 0.415, y: 0.05, r: 0.03 }, { x: 0.585, y: 0.05, r: 0.03 }, { x: 0.67, y: 0.08, r: 0.03 },
      { x: 0.72, y: 0.1, r: 0.03 }, { x: 0.8, y: 0.1, r: 0.05 }, { x: 0.86, y: 0.17, r: 0.04 }, { x: 0.9, y: 0.25, r: 0.03 },
      { x: 0.05, y: 0.43, r: 0.03 }, { x: 0.04, y: 0.58, r: 0.05 }, { x: 0.08, y: 0.7, r: 0.04 }, { x: 0.13, y: 0.8, r: 0.05 },
      { x: 0.2, y: 0.88, r: 0.045 }, { x: 0.14, y: 0.94, r: 0.05 }, { x: 0.27, y: 0.91, r: 0.04 }, { x: 0.36, y: 0.94, r: 0.035 },
      { x: 0.405, y: 0.96, r: 0.025 }, { x: 0.6, y: 0.96, r: 0.025 }, { x: 0.65, y: 0.94, r: 0.035 }, { x: 0.78, y: 0.87, r: 0.04 },
      { x: 0.83, y: 0.9, r: 0.035 }, { x: 0.86, y: 0.79, r: 0.05 }, { x: 0.92, y: 0.7, r: 0.04 }, { x: 0.95, y: 0.6, r: 0.05 },
      { x: 0.95, y: 0.43, r: 0.03 },
    ],
    lights: [{ x: 0.5, y: 0.48, r: 380, color: CYAN, i: 0.14 }, { x: 0.98, y: 0.1, r: 220, color: STORM, i: 0.25 }, { x: 0.02, y: 0.08, r: 220, color: STORM, i: 0.25 }],
    torches: [{ x: 0.3, y: 0.17 }, { x: 0.7, y: 0.17 }],
    props: [
      { id: 'cloud_puff', x: 0.04, y: 0.86, h: 150, r: 0, float: true },
      { id: 'cloud_puff', x: 0.96, y: 0.99, h: 170, r: 0, float: true, flip: true },
      { id: 'sky_crystal', x: 0.11, y: 0.5, h: 125, r: 22, light: { radius: 200, color: CYAN, intensity: 0.6, flicker: 0.05, oyK: 0.5 } },
      { id: 'floating_stone', x: 0.985, y: 0.24, h: 120, r: 0, float: true, flip: true },
    ],
    spawns: [{ x: 0.5, y: 0.13 }, { x: 0.5, y: 0.88 }, { x: 0.1, y: 0.33 }, { x: 0.9, y: 0.36 }],
    altar: { x: 0.5, y: 0.49 }, altars3: [[0.26, 0.38], [0.74, 0.38], [0.5, 0.76]], bossAltars: [[0.5, 0.78], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.7 },
    player: { x: 0.5, y: 0.65 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.3 },
  },
  // Zephyra's eyrie: a storm-lashed stone disc, her golden-twig nest at the top, sun banners and balustrades around.
  'bg/boss_sky': {
    bounds: { x: 0.08, y: 0.18, w: 0.85, h: 0.66 },
    obstacles: [
      { x: 0.5, y: 0.08, r: 0.09 }, { x: 0.38, y: 0.12, r: 0.04 }, { x: 0.63, y: 0.12, r: 0.04 }, { x: 0.285, y: 0.1, r: 0.03 },
      { x: 0.7, y: 0.09, r: 0.03 }, { x: 0.33, y: 0.15, r: 0.025 }, { x: 0.66, y: 0.15, r: 0.025 }, { x: 0.13, y: 0.2, r: 0.05 },
      { x: 0.19, y: 0.15, r: 0.04 }, { x: 0.06, y: 0.3, r: 0.04 }, { x: 0.78, y: 0.15, r: 0.04 }, { x: 0.87, y: 0.18, r: 0.05 },
      { x: 0.92, y: 0.27, r: 0.04 }, { x: 0.03, y: 0.4, r: 0.04 }, { x: 0.03, y: 0.55, r: 0.035 }, { x: 0.07, y: 0.66, r: 0.045 },
      { x: 0.13, y: 0.72, r: 0.04 }, { x: 0.2, y: 0.78, r: 0.04 }, { x: 0.28, y: 0.83, r: 0.04 }, { x: 0.35, y: 0.87, r: 0.035 },
      { x: 0.42, y: 0.9, r: 0.04 }, { x: 0.5, y: 0.91, r: 0.04 }, { x: 0.58, y: 0.9, r: 0.04 }, { x: 0.66, y: 0.87, r: 0.04 },
      { x: 0.74, y: 0.83, r: 0.04 }, { x: 0.8, y: 0.78, r: 0.04 }, { x: 0.88, y: 0.69, r: 0.045 }, { x: 0.94, y: 0.58, r: 0.035 },
      { x: 0.97, y: 0.42, r: 0.04 },
    ],
    lights: [
      { x: 0.15, y: 0.17, r: 200, color: SUN, i: 0.35 }, { x: 0.86, y: 0.15, r: 200, color: SUN, i: 0.35 },
      { x: 0.03, y: 0.1, r: 260, color: STORM, i: 0.4, flicker: 0.3 }, { x: 0.97, y: 0.12, r: 260, color: STORM, i: 0.4, flicker: 0.3 },
      { x: 0.5, y: 0.08, r: 260, color: SUN, i: 0.3 },
    ],
    torches: [{ x: 0.26, y: 0.2 }, { x: 0.74, y: 0.2 }, { x: 0.11, y: 0.5 }, { x: 0.89, y: 0.5 }],
    props: [{ id: 'cloud_puff', x: 0.05, y: 1.0, h: 190, r: 0, float: true }, { id: 'cloud_puff', x: 0.95, y: 0.98, h: 170, r: 0, float: true, flip: true }],
    spawns: [{ x: 0.5, y: 0.2 }, { x: 0.5, y: 0.82 }],
    altar: { x: 0.5, y: 0.5 }, altars3: [[0.26, 0.38], [0.74, 0.38], [0.5, 0.74]], bossAltars: [[0.5, 0.74], [0.24, 0.5], [0.76, 0.5]], bossPlayer: { x: 0.5, y: 0.68 },
    player: { x: 0.5, y: 0.74 }, bossSpawn: { x: 0.5, y: 0.36 }, chest: { x: 0.5, y: 0.32 },
  },
  // ------------------------------------------------------------------ V3: Glimmerdeep Caverns
  // Crystal cave floor: cyan crystal clusters top-left / bottom-right, violet ones top-right / bottom-left, glowing caps.
  'bg/arena_crystal_1': {
    bounds: { x: 0.05, y: 0.08, w: 0.9, h: 0.8 },
    obstacles: [
      { x: 0.07, y: 0.1, r: 0.07 }, { x: 0.02, y: 0.21, r: 0.04 }, { x: 0.13, y: 0.04, r: 0.04 }, { x: 0.2, y: 0.03, r: 0.04 },
      { x: 0.31, y: 0.03, r: 0.03 }, { x: 0.4, y: 0.02, r: 0.03 }, { x: 0.62, y: 0.02, r: 0.035 }, { x: 0.7, y: 0.03, r: 0.03 },
      { x: 0.79, y: 0.04, r: 0.03 }, { x: 0.88, y: 0.08, r: 0.07 }, { x: 0.95, y: 0.15, r: 0.05 }, { x: 0.97, y: 0.25, r: 0.035 },
      { x: 0.99, y: 0.37, r: 0.025 }, { x: 0.985, y: 0.58, r: 0.035 }, { x: 0.98, y: 0.67, r: 0.03 }, { x: 0.97, y: 0.78, r: 0.04 },
      { x: 0.91, y: 0.86, r: 0.07 }, { x: 0.83, y: 0.94, r: 0.04 }, { x: 0.74, y: 0.93, r: 0.05 }, { x: 0.65, y: 0.97, r: 0.03 },
      { x: 0.38, y: 0.97, r: 0.04 }, { x: 0.23, y: 0.93, r: 0.05 }, { x: 0.15, y: 0.89, r: 0.05 }, { x: 0.07, y: 0.83, r: 0.07 },
      { x: 0.03, y: 0.95, r: 0.05 }, { x: 0.01, y: 0.5, r: 0.03 },
    ],
    lights: [
      { x: 0.07, y: 0.07, r: 280, color: CYAN, i: 0.8, flicker: 0.04 }, { x: 0.31, y: 0.02, r: 170, color: CYAN, i: 0.6, flicker: 0.04 },
      { x: 0.88, y: 0.06, r: 280, color: VIOLET, i: 0.8, flicker: 0.04 }, { x: 0.06, y: 0.8, r: 280, color: VIOLET, i: 0.8, flicker: 0.04 },
      { x: 0.92, y: 0.82, r: 290, color: CYAN, i: 0.85, flicker: 0.04 }, { x: 0.02, y: 0.26, r: 140, color: CYAN, i: 0.5, flicker: 0.05 },
      { x: 0.03, y: 0.58, r: 140, color: CYAN, i: 0.5, flicker: 0.05 }, { x: 0.95, y: 0.26, r: 150, color: CYAN, i: 0.5, flicker: 0.05 },
      { x: 0.96, y: 0.63, r: 140, color: CYAN, i: 0.5, flicker: 0.05 }, { x: 0.16, y: 0.89, r: 150, color: VIOLET, i: 0.55, flicker: 0.05 },
      { x: 0.22, y: 0.11, r: 120, color: CYAN, i: 0.45, flicker: 0.05 }, { x: 0.71, y: 0.04, r: 140, color: VIOLET, i: 0.5, flicker: 0.05 },
    ],
    torches: [{ x: 0.3, y: 0.1 }, { x: 0.68, y: 0.1 }],
    props: [
      { id: 'stalagmite', x: 0.53, y: 0.99, h: 230, r: 0 },
      { id: 'glow_mushrooms_violet', x: 0.065, y: 0.4, h: 100, r: 22, light: { radius: 170, color: VIOLET, intensity: 0.6, flicker: 0.06, oyK: 0.5 } },
      { id: 'mine_cart', x: 0.93, y: 0.46, h: 110, r: 30, flip: true },
    ],
    spawns: [{ x: 0.5, y: 0.09 }, { x: 0.5, y: 0.88 }],
    altar: { x: 0.5, y: 0.47 }, altars3: [[0.25, 0.35], [0.75, 0.35], [0.5, 0.76]], bossAltars: [[0.5, 0.8], [0.25, 0.5], [0.75, 0.5]], bossPlayer: { x: 0.5, y: 0.71 },
    player: { x: 0.5, y: 0.64 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.28 },
  },
  // Underground crystal lake: an old mine entrance + rails on the left, the glowing lake beyond the right-hand cliff.
  'bg/arena_crystal_2': {
    bounds: { x: 0.05, y: 0.09, w: 0.77, h: 0.79 },
    obstacles: [
      { x: 0.12, y: 0.06, r: 0.06 }, { x: 0.06, y: 0.1, r: 0.05 }, { x: 0.13, y: 0.15, r: 0.035 }, { x: 0.06, y: 0.2, r: 0.03 },
      { x: 0.21, y: 0.04, r: 0.04 }, { x: 0.01, y: 0.31, r: 0.035 }, { x: 0.27, y: 0.02, r: 0.03 }, { x: 0.5, y: 0.02, r: 0.03 },
      { x: 0.51, y: 0.07, r: 0.028 }, { x: 0.6, y: 0.02, r: 0.03 }, { x: 0.73, y: 0.05, r: 0.05 }, { x: 0.79, y: 0.08, r: 0.05 },
      { x: 0.8, y: 0.14, r: 0.03 }, { x: 0.845, y: 0.2, r: 0.03 }, { x: 0.85, y: 0.3, r: 0.03 }, { x: 0.84, y: 0.4, r: 0.03 },
      { x: 0.825, y: 0.47, r: 0.025 }, { x: 0.84, y: 0.55, r: 0.03 }, { x: 0.86, y: 0.63, r: 0.03 }, { x: 0.88, y: 0.72, r: 0.035 },
      { x: 0.91, y: 0.78, r: 0.04 }, { x: 0.85, y: 0.86, r: 0.04 }, { x: 0.79, y: 0.91, r: 0.04 }, { x: 0.89, y: 0.9, r: 0.04 },
      { x: 0.65, y: 0.95, r: 0.04 }, { x: 0.5, y: 0.97, r: 0.03 }, { x: 0.3, y: 0.94, r: 0.04 }, { x: 0.21, y: 0.9, r: 0.04 },
      { x: 0.15, y: 0.88, r: 0.04 }, { x: 0.05, y: 0.9, r: 0.06 }, { x: 0.06, y: 0.68, r: 0.035 }, { x: 0.09, y: 0.78, r: 0.03 },
    ],
    lights: [
      { x: 0.07, y: 0.07, r: 240, color: '#8f9cff', i: 0.75, flicker: 0.04 }, { x: 0.22, y: 0.04, r: 180, color: VIOLET, i: 0.6, flicker: 0.04 },
      { x: 0.6, y: 0.02, r: 150, color: CYAN, i: 0.5, flicker: 0.04 }, { x: 0.75, y: 0.05, r: 290, color: '#7fc8ff', i: 0.8, flicker: 0.04 },
      { x: 0.84, y: 0.18, r: 180, color: CYAN, i: 0.55, flicker: 0.04 }, { x: 0.93, y: 0.35, r: 380, color: LAKE, i: 0.55, flicker: 0.06 },
      { x: 0.94, y: 0.62, r: 340, color: LAKE, i: 0.55, flicker: 0.06 }, { x: 0.91, y: 0.76, r: 220, color: '#7fa8ff', i: 0.65, flicker: 0.04 },
      { x: 0.79, y: 0.88, r: 200, color: '#7fa8ff', i: 0.6, flicker: 0.04 }, { x: 0.15, y: 0.85, r: 220, color: '#7fa8ff', i: 0.65, flicker: 0.04 },
      { x: 0.01, y: 0.3, r: 160, color: '#7fa8ff', i: 0.5, flicker: 0.04 }, { x: 0.11, y: 0.08, r: 150, color: LANTERN, i: 0.6, flicker: 0.15 },
    ],
    torches: [{ x: 0.33, y: 0.1 }, { x: 0.63, y: 0.1 }],
    props: [
      { id: 'stalagmite', x: 0.4, y: 0.99, h: 220, r: 0, flip: true },
      { id: 'crystal_geode', x: 0.07, y: 0.47, h: 105, r: 26, light: { radius: 190, color: VIOLET, intensity: 0.65, flicker: 0.05, oyK: 0.45 } },
    ],
    spawns: [{ x: 0.15, y: 0.15 }, { x: 0.4, y: 0.09 }, { x: 0.55, y: 0.88 }],
    altar: { x: 0.44, y: 0.47 }, altars3: [[0.24, 0.35], [0.66, 0.35], [0.44, 0.76]], bossAltars: [[0.44, 0.78], [0.22, 0.5], [0.66, 0.5]], bossPlayer: { x: 0.44, y: 0.7 },
    player: { x: 0.44, y: 0.64 }, bossSpawn: { x: 0.44, y: 0.3 }, chest: { x: 0.44, y: 0.28 },
  },
  // Queen Arachnia's lair: a webbed cave rotunda, her crystal throne at the top, magenta / cyan / violet crystals around.
  'bg/boss_crystal': {
    bounds: { x: 0.06, y: 0.14, w: 0.88, h: 0.76 },
    obstacles: [
      { x: 0.5, y: 0.06, r: 0.08 }, { x: 0.4, y: 0.08, r: 0.035 }, { x: 0.6, y: 0.08, r: 0.035 }, { x: 0.13, y: 0.06, r: 0.04 },
      { x: 0.2, y: 0.08, r: 0.04 }, { x: 0.27, y: 0.04, r: 0.03 }, { x: 0.03, y: 0.15, r: 0.06 }, { x: 0.05, y: 0.25, r: 0.04 },
      { x: 0.02, y: 0.38, r: 0.03 }, { x: 0.01, y: 0.55, r: 0.03 }, { x: 0.03, y: 0.66, r: 0.05 }, { x: 0.09, y: 0.8, r: 0.045 },
      { x: 0.07, y: 0.92, r: 0.05 }, { x: 0.18, y: 0.86, r: 0.04 }, { x: 0.22, y: 0.93, r: 0.04 }, { x: 0.3, y: 0.97, r: 0.03 },
      { x: 0.76, y: 0.93, r: 0.035 }, { x: 0.8, y: 0.88, r: 0.04 }, { x: 0.92, y: 0.85, r: 0.06 }, { x: 0.93, y: 0.7, r: 0.04 },
      { x: 0.96, y: 0.64, r: 0.04 }, { x: 0.99, y: 0.5, r: 0.02 }, { x: 0.98, y: 0.33, r: 0.03 }, { x: 0.96, y: 0.24, r: 0.04 },
      { x: 0.92, y: 0.12, r: 0.05 }, { x: 0.82, y: 0.08, r: 0.035 }, { x: 0.79, y: 0.03, r: 0.04 },
    ],
    lights: [
      { x: 0.03, y: 0.12, r: 260, color: MAGENTA, i: 0.7, flicker: 0.04 }, { x: 0.17, y: 0.05, r: 200, color: MAGENTA, i: 0.6, flicker: 0.04 },
      { x: 0.3, y: 0.03, r: 180, color: CYAN, i: 0.6, flicker: 0.04 }, { x: 0.5, y: 0.04, r: 320, color: VIOLET, i: 0.75, flicker: 0.04 },
      { x: 0.79, y: 0.03, r: 200, color: CYAN, i: 0.6, flicker: 0.04 }, { x: 0.95, y: 0.08, r: 240, color: MAGENTA, i: 0.65, flicker: 0.04 },
      { x: 0.98, y: 0.28, r: 200, color: CYAN, i: 0.6, flicker: 0.04 }, { x: 0.01, y: 0.53, r: 180, color: MAGENTA, i: 0.55, flicker: 0.04 },
      { x: 0.09, y: 0.77, r: 230, color: CYAN, i: 0.65, flicker: 0.04 }, { x: 0.22, y: 0.92, r: 220, color: VIOLET, i: 0.65, flicker: 0.04 },
      { x: 0.9, y: 0.82, r: 260, color: CYAN, i: 0.7, flicker: 0.04 }, { x: 0.96, y: 0.8, r: 220, color: VIOLET, i: 0.6, flicker: 0.04 },
      { x: 0.77, y: 0.92, r: 180, color: VIOLET, i: 0.55, flicker: 0.04 },
    ],
    torches: [{ x: 0.27, y: 0.16 }, { x: 0.73, y: 0.16 }],
    props: [],
    spawns: [{ x: 0.5, y: 0.16 }, { x: 0.5, y: 0.89 }],
    altar: { x: 0.5, y: 0.5 }, altars3: [[0.25, 0.36], [0.75, 0.36], [0.5, 0.77]], bossAltars: [[0.5, 0.77], [0.24, 0.5], [0.76, 0.5]], bossPlayer: { x: 0.5, y: 0.72 },
    player: { x: 0.5, y: 0.78 }, bossSpawn: { x: 0.5, y: 0.34 }, chest: { x: 0.5, y: 0.3 },
  },
  // Rest-site campsite (the campfire is a sanity light source).
  'bg/camp': {
    bounds: { x: 0.08, y: 0.1, w: 0.84, h: 0.78 },
    obstacles: [
      { x: 0.5, y: 0.45, r: 0.03 }, { x: 0.33, y: 0.1, r: 0.04 }, { x: 0.68, y: 0.15, r: 0.035 }, { x: 0.77, y: 0.08, r: 0.05 },
      { x: 0.12, y: 0.53, r: 0.03 }, { x: 0.07, y: 0.4, r: 0.04 }, { x: 0.91, y: 0.45, r: 0.025 }, { x: 0.26, y: 0.82, r: 0.04 },
      { x: 0.74, y: 0.86, r: 0.05 }, { x: 0.04, y: 0.7, r: 0.06 }, { x: 0.95, y: 0.75, r: 0.06 },
    ],
    lights: [{ x: 0.5, y: 0.43, r: 440, color: '#ffb050', i: 1, flicker: 0.25, fire: true }],
    torches: [], props: [], spawns: [],
    altar: null, altars3: [], bossAltars: [], campfire: { x: 0.5, y: 0.45, r: 330 },
    player: { x: 0.5, y: 0.6 }, bossSpawn: { x: 0.5, y: 0.3 }, chest: { x: 0.5, y: 0.3 },
  },
};

export function layoutFor(bgId) { return LAYOUTS[bgId] || DEFAULT_LAYOUT; }
