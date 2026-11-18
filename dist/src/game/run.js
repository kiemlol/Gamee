// Run state, act maps and scene routing (GDD §2, §4.8; V2 §4), owned by the Run/Biomes agent.
// Routing: map -> enterNode(node) -> room | nightmare(event) | rest ; a finished node calls afterRoom(game, result)
// which goes to blessing / map / next-act dialogue -> nightmare -> map / victory dialogue -> results.
// V2/V3: Act 1 and Act 2 each draw a random distinct biome from ACT_BIOMES (8 biomes since V3: forest, castle, snow,
// desert, volcano, mire, sky, crystal), Act 3 is always the rift (run.biomes[act]). Wild Rifts may pick any of them.
// 15 % of battle/survive nodes are "Wild Rift" rooms (node.wild = biome id; node.biome is set to it so the room,
// arena and spawner use that biome; node.home = the act's biome). Node type 'altar' is presented as "Flag Capture".
import { rng as globalRng, createRng } from '../core/math.js';
import { assets } from '../core/assets.js';
import { BLESSINGS, BLESSING_IDS } from '../data/blessings.js';
import { CURSE_IDS } from '../data/curses.js';
import { BIOMES, BIOME_ORDER, ACT_BIOMES, BOSS_NAMES } from '../data/biomes.js';
import { BOSSES, BOSS_BY_BIOME, BOSS_ROTATION } from '../data/enemies.js';
import { graceValue, fortuneRerolls } from './shrine.js';
import { DIFFICULTY, MAP_WEIGHTS, MAP_COLUMNS, FEATHERS, QUEST_HEADINGS, REROLLS_PER_ACT, GRACE, CURSE_FEATHERS, MAX_PARTY, coinRules, storySilverRate } from '../data/config.js';
import { prepareStory, actScriptId, playStory } from '../data/story.js';
import { captureBackdrop } from './run_ui.js';
import { MODE } from './mode_hook.js';   // optional mission modes (src/game/modes/; MODE.api null when absent / off)

let nodeSeq = 1;
const COMBAT_TYPES = ['battle', 'survive', 'altar', 'elite', 'boss'];
export const WILD_CHANCE = 0.15;
export const WILD_FEATHERS = 2;

// ------------------------------------------------------------------ act layouts over the painted world maps (1536 x 1024 px)
export const WORLD_MAP_SIZE = { w: 1536, h: 1024 };
/** Legacy 3-region map (bg/world_map): one layout per act index (used until bg/world_map_6 exists).
 *  start = where the party token waits before column 0, end = boss node, bend = perpendicular curve (px). */
export const ACT_LAYOUT = [
  { biome: 'forest', start: { x: 232, y: 748 }, end: { x: 826, y: 512 }, bend: 46, spread: 122 },
  { biome: 'castle', start: { x: 470, y: 640 }, end: { x: 928, y: 300 }, bend: -42, spread: 118 },
  { biome: 'rift', start: { x: 935, y: 612 }, end: { x: 1298, y: 168 }, bend: 52, spread: 112 },
];
/** Six-region map (bg/world_map_6): forest bottom-left, snow top-left, desert bottom-centre, castle centre,
 *  volcano top-centre, rift far right. One layout per biome (an act is laid out inside its biome's region). */
export const MAP6_LAYOUT = {
  forest: { biome: 'forest', start: { x: 115, y: 900 }, end: { x: 484, y: 482 }, bend: 40, spread: 100 },
  snow: { biome: 'snow', start: { x: 108, y: 364 }, end: { x: 507, y: 122 }, bend: -36, spread: 90 },
  desert: { biome: 'desert', start: { x: 614, y: 860 }, end: { x: 1229, y: 717 }, bend: -30, spread: 84 },
  castle: { biome: 'castle', start: { x: 568, y: 600 }, end: { x: 922, y: 412 }, bend: -34, spread: 88 },
  volcano: { biome: 'volcano', start: { x: 600, y: 292 }, end: { x: 1010, y: 158 }, bend: -26, spread: 78 },
  rift: { biome: 'rift', start: { x: 1137, y: 640 }, end: { x: 1330, y: 175 }, bend: 50, spread: 98 },
};
export const WORLD_MAP6 = 'bg/world_map_6';
/** V3 nine-region map (bg/world_map_9): snow top-left, volcano top-centre, sky islands top-right, forest mid-left,
 *  castle centre, crystal mountains mid-right, marsh bottom-left, desert bottom-centre, rift bottom-right. */
export const MAP9_LAYOUT = {
  snow: { biome: 'snow', start: { x: 72, y: 296 }, end: { x: 478, y: 92 }, bend: -26, spread: 70 },
  volcano: { biome: 'volcano', start: { x: 562, y: 300 }, end: { x: 930, y: 128 }, bend: -22, spread: 64 },
  sky: { biome: 'sky', start: { x: 985, y: 262 }, end: { x: 1338, y: 128 }, bend: -16, spread: 54 },
  forest: { biome: 'forest', start: { x: 62, y: 598 }, end: { x: 452, y: 388 }, bend: 28, spread: 70 },
  castle: { biome: 'castle', start: { x: 540, y: 548 }, end: { x: 928, y: 336 }, bend: -26, spread: 66 },
  crystal: { biome: 'crystal', start: { x: 1072, y: 566 }, end: { x: 1420, y: 400 }, bend: 26, spread: 66 },
  mire: { biome: 'mire', start: { x: 62, y: 964 }, end: { x: 470, y: 692 }, bend: -28, spread: 80 },
  desert: { biome: 'desert', start: { x: 548, y: 958 }, end: { x: 1036, y: 690 }, bend: 28, spread: 72 },
  rift: { biome: 'rift', start: { x: 1112, y: 962 }, end: { x: 1398, y: 676 }, bend: 30, spread: 66 },
};
export const WORLD_MAP9 = 'bg/world_map_9';
/** The six-region map has no marsh / sky / crystal region: lay those acts out in a neighbouring region instead. */
const MAP6_STANDIN = { mire: 'forest', sky: 'snow', crystal: 'volcano' };
/** Which painted world map a new act map is laid out on (world_map_9 > world_map_6 > legacy world_map). */
export function worldMapId() { return assets.has(WORLD_MAP9) ? WORLD_MAP9 : assets.has(WORLD_MAP6) ? WORLD_MAP6 : 'bg/world_map'; }
/** Layout (start/end/bend/spread in map px) of an act on the given world map. */
export function actLayout(act, biome, mapId = worldMapId()) {
  if (mapId === WORLD_MAP9 && MAP9_LAYOUT[biome]) return MAP9_LAYOUT[biome];
  if (mapId === WORLD_MAP6) { const L = MAP6_LAYOUT[biome] || MAP6_LAYOUT[MAP6_STANDIN[biome]]; if (L) return L; }
  return ACT_LAYOUT[Math.max(0, Math.min(2, act | 0))];
}
export const ACT_NAMES = ['ACT I', 'ACT II', 'ACT III'];
/** 'ACT II · Frostfang Peaks' */
export function actTitle(run, act) {
  const a = act != null ? act : (run ? run.act : 0) || 0;
  const b = (run && run.biomes && run.biomes[a]) || (run && run.map && run.map.act === a && run.map.biome) || BIOME_ORDER[a] || 'forest';
  return (ACT_NAMES[a] || 'ACT') + ' · ' + ((BIOMES[b] || BIOMES.forest).name);
}
/** Player-facing names of node types (altar = Flag Capture since V2). */
export const NODE_TYPE_NAME = {
  battle: 'Battle', survive: 'Survival', altar: 'Flag Capture', elite: 'Mighty Monster', boss: 'Boss',
  treasure: 'Treasure', event: 'Nightmare', rest: 'Campfire',
};

// ------------------------------------------------------------------ flavor text
const QUEST_NAMES = {
  forest: {
    battle: ['Stop the Goblin Uprising', 'Lost in a Forest', 'The Goblin Toll Road', 'Mushroom Mayhem', 'Trouble at the Old Mill', 'Bandits of Bramble Hollow', 'Dark Wood\'s Reclamation'],
    survive: ['The Long Howl', 'Hold the Woodcutter Camp', 'Sleepy Hollow Patrol', 'The Goblin Stampede'],
    altar: ['Banners of the Whisperwood', 'Raise the Three Banners', 'Plant the Glade Flags', 'Colours of the Old Ways'],
    elite: ['The Brute of Bramblegate', 'Big Trouble, Bigger Club', 'The Mossback Menace'],
    treasure: ['A Glint in the Roots', 'The Squirrel King\'s Hoard', 'Forgotten Picnic Basket'],
    event: ['A Voice in the Fog', 'The Crooked Signpost', 'Eyes in the Canopy'],
    rest: ['Woodcutter\'s Campfire', 'The Quiet Glade', 'Firefly Clearing'],
  },
  castle: {
    battle: ['Rattle the Bones', 'Halls of the Restless', 'The Duke\'s Guard', 'Candles in the Crypt', 'Clear the Courtyard', 'Dust and Bones'],
    survive: ['Siege of the Gatehouse', 'The Long Watch', 'Bats in the Belfry', 'Rise of the Restless'],
    altar: ['Raise the Castle Colours', 'Three Banners for the Dead', 'Take the Ramparts', 'Flags Over the Crypt'],
    elite: ['Unravel the Knight of Myth', 'The Knight Who Wouldn\'t Die', 'Steel and Sorrow'],
    treasure: ['The Duke\'s Lost Vault', 'The Dusty Armory', 'A Chest Full of Rattles'],
    event: ['The Whispering Portrait', 'A Bargain in Bone', 'The Mirror Hall'],
    rest: ['Embers in the Barracks', 'The Broken Hearth', 'Quiet Ramparts'],
  },
  snow: {
    battle: ['Wolves at the Pass', 'Trouble on Frostfang Trail', 'The Snowdrift Ambush', 'Cold Paws, Sharp Teeth', 'Avalanche of Fur', 'The Frozen Toll Bridge'],
    survive: ['The Long Blizzard', 'Hold the Mountain Hut', 'Whiteout', 'The Howling Peaks'],
    altar: ['Banners in the Blizzard', 'Plant the Summit Flags', 'Colours on the Ice', 'Three Flags, One Mountain'],
    elite: ['The Troll Under the Ice Bridge', 'Big Club, Bigger Chill', 'The Frostbitten Brute'],
    treasure: ['The Frozen Strongbox', 'A Glint Under the Ice', 'The Lost Sled\'s Cargo'],
    event: ['Voices in the Snow', 'The Frozen Mirror', 'Footprints That Stop'],
    rest: ['The Warm Cave', 'Hot Cocoa Camp', 'Shelter From the Storm'],
  },
  desert: {
    battle: ['Sting in the Sand', 'Raiders of the Dunes', 'The Scorching Road', 'Tomb Robbers\' Folly', 'Mirage of Monsters', 'Dust and Daggers'],
    survive: ['The Sandstorm', 'Hold the Oasis', 'Sand in Every Boot', 'The Tomb Awakens'],
    altar: ['Flags Over the Oasis', 'Claim the Three Dunes', 'Banners of the Sun', 'Colours in the Sand'],
    elite: ['The Jackal Guard', 'Spear of the Pharaoh', 'Warden of the Tombs'],
    treasure: ['The Pharaoh\'s Pocket Change', 'A Cursed Chest (Probably Fine)', 'Gold Under the Dunes'],
    event: ['The Sphinx\'s Riddle', 'Whispers of the Sand', 'A Mirage That Talks'],
    rest: ['The Quiet Oasis', 'Shade of the Palms', 'Starry Dune Camp'],
  },
  volcano: {
    battle: ['Imps in the Smithy', 'The Bubbling Path', 'Sparks Fly', 'Slime Time at the Forge', 'Through the Ash', 'Hot Coals, Cold Steel'],
    survive: ['The Eruption', 'Hold the Anvil', 'Rain of Cinders', 'When the Mountain Wakes'],
    altar: ['Flags in the Furnace', 'Banners Through the Smoke', 'Claim the Three Anvils', 'Colours Over the Caldera'],
    elite: ['The Living Forge', 'Golem of the Deep Fire', 'Molten Fists'],
    treasure: ['The Smith\'s Last Masterpiece', 'A Chest of Cooling Gold', 'Treasure in the Ash'],
    event: ['The Ember Oracle', 'A Bargain in Brimstone', 'The Smoke Speaks'],
    rest: ['The Cooling Pools', 'Ashfall Shelter', 'The Old Smith\'s Hearth'],
  },
  mire: {
    battle: ['Croaks in the Fog', 'The Sunken Boardwalk', 'Bog Bodies', 'Knee-Deep in Trouble', 'Ribbit Riot', 'Something in the Reeds'],
    survive: ['The Rising Bog', 'Hold the Stilt Hut', 'Night of a Thousand Croaks', "The Mire Won't Let Go"],
    altar: ['Flags Above the Muck', 'Plant the Marsh Banners', 'Colours in the Fog', 'Three Flags, One Bog'],
    elite: ["The Troll Who Wouldn't Stay Down", 'Mud, Moss and Muscle', 'The Bog Belcher'],
    treasure: ["The Sunken Smuggler's Chest", 'A Glint in the Lily Pads', 'Treasure in the Rotten Boat'],
    event: ['The Whispering Totem', 'Lights in the Fog', "A Frog Prince's Bargain"],
    rest: ['The Dry Hummock', 'Firefly Hollow', "The Old Boatman's Fire"],
  },
  sky: {
    battle: ['Harpies on the Wind', 'Bridges in the Clouds', 'Feathers and Fury', 'The Broken Colonnade', 'Mind the Gap', 'Lightning in a Bottle'],
    survive: ['The Thunderhead', 'Hold the Wind Temple', 'Eye of the Gale', 'When the Sky Falls'],
    altar: ['Flags Above the Clouds', 'Banners on the Wind', 'Raise the Sky Colours', 'Three Flags, Four Winds'],
    elite: ['The Gargoyle Awakens', 'Stone Wings, Stone Heart', 'Guardian of the Arches'],
    treasure: ["The Cloud Keeper's Hoard", 'Gold on a Floating Stone', 'The Wind Chime Cache'],
    event: ['The Singing Wind Chimes', 'A Feather from Nowhere', 'The Oracle of Clouds'],
    rest: ['Above the Clouds', 'The Sunlit Terrace', 'The Quiet Bridge'],
  },
  crystal: {
    battle: ['Webs in the Dark', 'The Glittering Deep', 'Eight Legs Too Many', 'Shards and Shadows', 'Down the Old Mine', 'Something Skitters'],
    survive: ['Echoes Below', 'Hold the Mine Cart Depot', 'The Cave-In', 'The Swarm in the Walls'],
    altar: ['Flags in the Geode', 'Banners in the Deep', 'Light the Crystal Halls', 'Three Flags Underground'],
    elite: ['The Living Geode', 'Golem of the Glimmerdeep', 'Crystal Fists'],
    treasure: ["The Miner's Last Haul", 'A Geode Full of Gold', 'The Forgotten Ore Cart'],
    event: ['The Singing Crystal', 'Reflections That Move', 'Silk and Whispers'],
    rest: ['The Glowcap Grotto', 'The Lantern by the Lake', "The Miners' Camp"],
  },
  rift: {
    battle: ['Into the Eclipse', 'Edge of the World', 'The Hungry Dark', 'Shards of Night', 'Where Stars Fall'],
    survive: ['Where Light Goes to Die', 'The Endless Night', 'Hold the Last Bridge', 'Tide of Shadows'],
    altar: ['Banners at the Edge', 'Plant the Last Flags', 'Flags Against the Void', 'Colours Against Eternity'],
    elite: ['The Reaper\'s Toll', 'Shadow of the Scythe', 'The Thing Between Stars'],
    treasure: ['Starfall Cache', 'Fragments of the Sun', 'A Pocket of Daylight'],
    event: ['The Eclipse Speaks', 'Mirror of Dread', 'A Deal with the Dark'],
    rest: ['A Spark Against the Dark', 'The Last Campfire', 'Starlit Hollow'],
  },
};
const PLACES = {
  forest: ['the Whisperwood', 'the goblin trails', 'the mossy hollow', 'Bramblegate', 'the old mill road'],
  castle: ['the Ruined Castle', 'the crypt halls', 'the castle courtyard', 'the Duke\'s chapel', 'the broken ramparts'],
  snow: ['Frostfang Peaks', 'the frozen pass', 'the icefall', 'the snowbound hamlet', 'the yeti trails'],
  desert: ['the Sunscorch Dunes', 'the sunken tombs', 'the dry oasis', 'the pharaoh\'s road', 'the scorpion flats'],
  volcano: ['the Cinder Forge', 'the lava fields', 'the ashen slopes', 'the great anvil', 'the magma falls'],
  mire: ['Gloomfen Marsh', 'the sunken boardwalk', 'the lily bogs', 'the mangrove maze', 'the frogspawn pools'],
  sky: ['the Skyreach Ruins', 'the cloud bridges', 'the wind temple', 'the shattered spires', 'the floating stones'],
  crystal: ['the Glimmerdeep Caverns', 'the crystal lake', 'the old mine shafts', 'the geode halls', 'the spider tunnels'],
  rift: ['the Eclipse Rift', 'the shattered cliffs', 'the edge of the world', 'the void bridges', 'the starless wastes'],
};
const BOSS_QUEST = {
  forest: 'End of the Goblin Road', castle: 'The Duke\'s Last Dance', rift: 'End of the Road',
  snow: 'King of the Mountain', desert: 'Sting of the Queen', volcano: 'Wings of the Forge',
  mire: 'Crown of the Bog', sky: 'Eye of the Storm', crystal: 'Heart of the Glimmerdeep',
};
/** V4: quest names of the rotation bosses (by boss id; the classic boss keeps its biome's BOSS_QUEST). */
const BOSS_QUEST_ALT = {
  jade_dragon: 'Pearl of the Storm', white_tiger: 'Claws of the Keep', black_tortoise: 'Shell of the Deep',
  vermilion_phoenix: 'Wings of Rebirth', thunder_qilin: 'Horn of Thunder', panda_sage: 'Way of the Bamboo',
  lotus_koi: 'Bloom of the Lotus', dream_baku: 'Eater of Dreams', lion_dog: 'The Thousand Steps', scarab_pharaoh: 'Tomb of the Sun',
  cloud_whale: 'Song of the Sky Whale', star_jelly: 'Lagoon of Falling Stars',
};
/**
 * V4 boss rotation: one boss per act biome, rolled once per run from BOSS_ROTATION (own RNG stream, so the map / curse
 * rolls of a seed stay the same as before). Debug: ?boss=<id> forces that boss for its biome.
 */
function rollBossPicks(seed, biomes, force = null) {
  const r = createRng((seed ^ 0x2c1b3c6d) >>> 0), out = {};
  for (const b of biomes || []) {
    const pool = BOSS_ROTATION[b];
    if (pool && pool.length) out[b] = r.pick(pool);
  }
  if (force && BOSSES[force]) out[BOSSES[force].biome] = force;   // any boss def (BOSS_ROTATION is empty since the old run bosses left, 2026-10-30)
  return out;
}
const WILD_TITLES = [(n) => `A Rift to ${n}!`, (n) => `A Rift to ${n}!`, (n) => `Pulled into ${n}`, (n) => `Wild Rift: ${n}`];
export const NODE_OBJECTIVE = {
  battle: 'Eliminate the monster waves', survive: 'Survive the monster raid', altar: 'Capture the 3 flags',
  elite: 'Defeat the mighty monster', boss: 'Defeat the boss', treasure: 'Claim the hidden treasure',
  event: 'Strike an Eclipse Bargain', rest: 'Rest by the campfire',
};
const DESCS = {
  battle: (pl) => `Monsters are swarming **${pl}**. Capture a **flag** for light and **defeat 3 waves** of monsters.`,
  survive: (pl) => `A monster raid is coming to **${pl}**! **Hold out until the timer ends**, and keep your flag flying.`,
  altar: (pl) => `The old war **flags** of ${pl} have fallen. **Capture all 3 flags** while the monsters close in.`,
  elite: (pl) => `A **mighty monster** prowls ${pl}. Bring it down to earn a **rare blessing**.`,
  treasure: (pl) => `Something glitters in ${pl}. **Open the chest** and choose a **free rare blessing**.`,
  event: () => `The eclipse whispers a bargain... Accept a **shared curse** and earn **Challenge Rewards**.`,
  rest: () => `A safe fire in the dark. **Heal 50% HP**, restore **courage** and choose a small boon.`,
  boss: (pl, boss) => `**${boss}** waits at the end of the road. Defeat it to push back the eclipse!`,
};
const WILD_DESCS = {
  battle: (name) => `A **wild rift** tore open to **${name}**! Clear out its monsters and earn **+${WILD_FEATHERS} Silver Tokens**.`,
  survive: (name) => `A **wild rift** tore open to **${name}**! **Survive** the raid pouring through it for **+${WILD_FEATHERS} Silver Tokens**.`,
};

// ------------------------------------------------------------------ run
/** Act 1 and 2: two distinct random biomes; act 3: the rift. Optional forced biome for an act (debug). */
function rollBiomes(rng, force = null, forceAct = 0) {
  const pool = ACT_BIOMES.slice();
  const a = rng.pick(pool);
  const b = rng.pick(pool.filter((x) => x !== a));
  const out = [a, b, 'rift'];
  if (force && BIOMES[force] && forceAct >= 0 && forceAct < 2 && ACT_BIOMES.includes(force)) {
    const other = 1 - forceAct;
    out[forceAct] = force;
    if (out[other] === force) out[other] = rng.pick(pool.filter((x) => x !== force));
  }
  return out;
}

/** players: [{heroId, dev, isBot, colorIdx}] -> run (docs/ARCH.md §4.1, §8). opts.biomes = [act1, act2] to force. */
export function newRun(game, { players = [], difficulty = 'normal', seed, biomes, profile, maxParty } = {}) {   // maxParty: FORMATION prototype (9 heroes)
  const s = seed != null && !Number.isNaN(+seed) ? (+seed >>> 0) : ((Math.random() * 1e9) >>> 0);
  globalRng.seed(s);
  const grace = Object.assign({}, (game && game.save && game.save.grace) || {});
  const fortune = grace.grace_fortune || 0;
  const prof = profile || (game && game.profile) || null;
  const veteran = !!(game && game.save && game.save.stats && game.save.stats.runs > 0) || !!(prof && prof.stats && prof.stats.runs > 0);
  const run = {
    seed: s, difficulty: DIFFICULTY[difficulty] ? difficulty : 'normal',
    players: players.slice(0, maxParty || MAX_PARTY).map((p, i) => ({   // V4.3: up to MAX_PARTY heroes (config.js)
      slot: i, heroId: p.heroId || 'bram', dev: p.dev || (p.isBot ? 'bot' + i : 'kb1'), isBot: !!p.isBot, profile: !!p.profile,
      colorIdx: p.colorIdx != null ? p.colorIdx : i, hpFrac: 1, sanity: 100, energy: 0, maxHpBonus: 0,
      row: p.row || null, lineBuff: p.lineBuff || null,   // MYTEAM army row (scenes/army.js) -> world.setup lines the party up
      build: p.build || null,   // fix 2026-10-25 (user: "ดาเมจยังใช้ไม่ได้จริง ในด่าน"): the hero's level / gear / hero-page stats travel into the stage (they were dropped here)
      track: { dmg: 0, taken: 0, heal: 0, kills: 0, prays: 0, revives: 0 },
    })),
    act: 0, map: { nodes: [], current: null }, depth: 0,
    blessings: {}, curses: {}, grace,
    rerolls: 0, reflipRefills: 0, feathers: 0,
    nightmare: 0, log: [], startedAt: game ? game.time : 0, result: null,
    roomLog: [], roomTime: 0, veteran,
    profileId: prof ? prof.id : null, profileName: prof ? prof.name : null, profileLevel: prof ? (prof.level || 1) : 1,
    rng: createRng(s ^ 0x5bd1e995),
  };
  addReflips(run, REROLLS_PER_ACT); addReflips(run, fortuneRerolls(fortune), true);   // held Re-flips capped (coinReflipMax); Fortune extras wait as refills
  // debug quick-start (?scene=map&biome=snow[&act=1]) forces that biome for its act
  const P = (game && game.params) || {};
  const forced = P.biome && ACT_BIOMES.includes(P.biome) ? P.biome : null;
  const forcedAct = P.act != null ? +P.act : (P.biome === 'castle' ? 1 : 0);
  run.biomes = rollBiomes(run.rng, forced, forcedAct);
  if (Array.isArray(biomes)) biomes.slice(0, 2).forEach((b, i) => { if (ACT_BIOMES.includes(b)) run.biomes[i] = b; });
  if (run.biomes[0] === run.biomes[1]) run.biomes[1] = run.rng.pick(ACT_BIOMES.filter((x) => x !== run.biomes[0]));
  run.bossPick = rollBossPicks(s, run.biomes, P.boss || null);   // V4: which rotation boss guards each act biome
  const start = DIFFICULTY[run.difficulty].startCurses || 0;
  for (const id of rollCurses(run, start)) addCurse(run, id, { silent: true });
  if (MODE.api) MODE.api.prepareRun(game, run);   // mission modes: which may roll this run (nothing when switched off)
  generateActMap(run, 0);
  if (game && game.save) { game.save.stats = game.save.stats || {}; game.save.stats.runs = (game.save.stats.runs || 0) + 1; game.persist && game.persist(); }
  return run;
}

/** Story scripts for this run's biomes (intro / act2 / act3 + the per-act ids used by afterRoom). */
function storyFor(run) {
  const mapId = (run.map && run.map.mapId) || worldMapId();
  const focus = (run.biomes || []).map((b, act) => {
    const L = actLayout(act, b, mapId);
    // a point 60 % of the way from the act's start toward its boss, zoomed in
    return [(L.start.x + (L.end.x - L.start.x) * 0.6) / WORLD_MAP_SIZE.w, (L.start.y + (L.end.y - L.start.y) * 0.6) / WORLD_MAP_SIZE.h, 1.45 + act * 0.08];
  });
  try { prepareStory(run.biomes, { bg: mapId, focus, short: !!run.veteran, bosses: run.bossPick || null }); } catch (e) { /* story is cosmetic */ }
}

function pickTitle(run, biome, type, used) {
  const pool = ((QUEST_NAMES[biome] || QUEST_NAMES.forest)[type]) || (BIOMES[biome] || BIOMES.forest).quests || ['Quest'];
  const free = pool.filter((t) => !used.has(t));
  const t = run.rng.pick(free.length ? free : pool);
  used.add(t);
  return t;
}

/** Boss definition (or a light stand-in while data/enemies.js has no entry for it yet). V4: the run's rotation pick. */
export function bossInfo(biome, run = null) {
  const pick = run && run.bossPick && run.bossPick[biome];
  const id = (pick && BOSSES[pick] ? pick : null) || BOSS_BY_BIOME[biome] || (BIOMES[biome] && BIOMES[biome].boss) || null;
  const b = id && BOSSES[id];
  if (b) return { id, name: b.name, subtitle: b.subtitle };
  const nm = (id && BOSS_NAMES[id]) || null;
  return { id, name: nm ? nm.name : 'The Boss', subtitle: nm ? nm.subtitle : null };
}

/** Create a node object (not inserted in the map). */
export function makeNode(run, type, biome, col = 0, row = 0, used = new Set()) {
  biome = BIOMES[biome] && biome !== 'camp' ? biome : 'forest';
  const n = { id: 'n' + (nodeSeq++), col, row, type, x: 0.5, y: 0.5, next: [], biome, home: biome, done: false };
  const place = run.rng.pick(PLACES[biome] || PLACES.forest);
  if (type === 'boss') {
    const b = bossInfo(biome, run);
    n.title = b.name; n.bossId = b.id;
    n.quest = BOSS_QUEST_ALT[b.id] || BOSS_QUEST[biome] || b.subtitle || 'The Final Stand';
    n.desc = DESCS.boss(place, b.name);
    n.objective = 'Defeat ' + b.name.split(' the ')[0];
  } else {
    n.title = pickTitle(run, biome, type, used);
    n.quest = n.title;
    n.desc = (DESCS[type] || DESCS.battle)(place);
    n.objective = NODE_OBJECTIVE[type] || '';
  }
  n.heading = type === 'altar' ? 'Flag Capture' : (QUEST_HEADINGS[type] || '');
  n.typeName = NODE_TYPE_NAME[type] || type;
  return n;
}

/** Turn a battle/survive node into a "Wild Rift" room of another biome (it plays with that biome's arena + pool). */
export function makeWild(run, n, wild) {
  if (!n || !BIOMES[wild] || wild === n.home) return n;
  const name = BIOMES[wild].name;
  n.wild = wild; n.biome = wild;
  n.title = run.rng.pick(WILD_TITLES)(name);
  n.quest = n.title;
  n.desc = (WILD_DESCS[n.type] || WILD_DESCS.battle)(name);
  return n;
}

/** A random biome other than `home` for a Wild Rift (biomes this run never visits are twice as likely). */
function wildBiome(run, home) {
  const w = {};
  for (const b of ACT_BIOMES) if (b !== home) w[b] = (run.biomes || []).includes(b) ? 1 : 2;
  if (home !== 'rift' && run.act >= 1) w.rift = 0.5;
  return run.rng.weighted(w);
}

/** Column node types (GDD §4.8 weights) with a few pacing rules. */
function columnTypes(run, c, counts) {
  const r = run.rng;
  if (c === 0) return ['battle'];
  if (c === MAP_COLUMNS - 1) return ['boss'];
  const n = r.int(2, 3);
  const weights = Object.assign({}, MAP_WEIGHTS);
  if (c === 1) { delete weights.elite; delete weights.rest; }
  if (c === MAP_COLUMNS - 2) delete weights.rest;
  if (counts.treasure >= 1) delete weights.treasure;
  if (counts.event >= 2) delete weights.event;
  const types = [];
  for (let i = 0; i < n; i++) {
    let t = r.weighted(weights);
    for (let k = 0; k < 4 && types.includes(t); k++) t = r.weighted(weights);
    types.push(t);
    if (t === 'treasure') delete weights.treasure;
    counts[t] = (counts[t] || 0) + 1;
  }
  if (c === MAP_COLUMNS - 2) types[r.int(0, n - 1)] = 'rest';          // col 4 always offers a rest
  else if (!types.some((t) => COMBAT_TYPES.includes(t))) types[r.int(0, n - 1)] = 'battle';
  return types;
}

/** All monotone (non-crossing) edge sets between columns of size n and m; picks a branchy one. */
function staircase(run, n, m) {
  const all = [];
  const rec = (i, j, path) => {
    path.push([i, j]);
    if (i === n - 1 && j === m - 1) all.push(path.slice());
    else {
      if (i < n - 1 && j < m - 1) rec(i + 1, j + 1, path);
      if (i < n - 1) rec(i + 1, j, path);
      if (j < m - 1) rec(i, j + 1, path);
    }
    path.pop();
  };
  rec(0, 0, []);
  const ok = all.filter((p) => {
    const outD = new Array(n).fill(0), inD = new Array(m).fill(0);
    for (const [i, j] of p) { outD[i]++; inD[j]++; }
    return (n === 1 || outD.every((d) => d <= 2)) && (m === 1 || inD.every((d) => d <= 2));
  });
  const list = ok.length ? ok : all;
  const items = list.map((p) => ({ item: p, weight: Math.pow(p.length, 1.6) }));
  return run.rng.weighted(items);
}

/** Branching 6-column map (GDD §4.8) laid out over the act's biome region of the world map. Sets run.map. */
export function generateActMap(run, act, forceBiome) {
  act = Math.max(0, Math.min(2, act | 0));
  const r = run.rng;
  if (!Array.isArray(run.biomes) || run.biomes.length < 3) run.biomes = rollBiomes(r);
  if (forceBiome && BIOMES[forceBiome] && forceBiome !== 'camp') run.biomes[act] = forceBiome;
  const biome = run.biomes[act] || BIOME_ORDER[act];
  const mapId = worldMapId();
  const L = actLayout(act, biome, mapId);
  const prev = run.map && run.map.layout && run.map.act !== act ? run.map.layout : null;
  run.act = act;
  const used = new Set();
  const counts = {};
  const cols = [];
  for (let c = 0; c < MAP_COLUMNS; c++) cols.push(columnTypes(run, c, counts).map((t, i) => makeNode(run, t, biome, c, i, used)));
  // Wild Rift rooms (never the first room, at most 2 per act)
  let wilds = 0;
  for (const col of cols) {
    for (const n of col) {
      if (n.col < 1 || wilds >= 2 || (n.type !== 'battle' && n.type !== 'survive')) continue;
      if (r.chance(WILD_CHANCE)) { makeWild(run, n, wildBiome(run, biome)); wilds++; }
    }
  }
  if (MODE.api) MODE.api.assignModes(run, cols, act);   // mission modes (own RNG stream; no-op unless prepareRun set run.modeCfg)
  // edges
  for (let c = 0; c < cols.length - 1; c++) {
    const A = cols[c], B = cols[c + 1];
    for (const [i, j] of staircase(run, A.length, B.length)) if (!A[i].next.includes(B[j].id)) A[i].next.push(B[j].id);
  }
  // positions (image px -> normalized over the world map)
  const dx = L.end.x - L.start.x, dy = L.end.y - L.start.y, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;   // perpendicular (rows are ordered along it -> edges never cross)
  for (let c = 0; c < cols.length; c++) {
    const t = 0.16 + (c / (MAP_COLUMNS - 1)) * 0.84;
    const bend = Math.sin(t * Math.PI) * L.bend;
    const ax = L.start.x + dx * t + nx * bend, ay = L.start.y + dy * t + ny * bend;
    const k = cols[c].length;
    cols[c].forEach((node, i) => {
      const off = (i - (k - 1) / 2) * L.spread * (k === 2 ? 1.1 : 1);
      const jx = k > 1 ? r.range(-12, 12) : 0, jy = k > 1 ? r.range(-10, 10) : 0;
      node.px = Math.max(40, Math.min(WORLD_MAP_SIZE.w - 40, ax + nx * off + jx));
      node.py = Math.max(60, Math.min(WORLD_MAP_SIZE.h - 50, ay + ny * off + jy));
      node.x = node.px / WORLD_MAP_SIZE.w; node.y = node.py / WORLD_MAP_SIZE.h;
    });
  }
  if (act > 0) addReflips(run, REROLLS_PER_ACT);   // per-act refill: tops up to coinReflipMax (user 2026-10-21: max 1)
  run.map = {
    nodes: cols.flat(), current: null, biome, act, layout: L, mapId,
    start: { x: L.start.x / WORLD_MAP_SIZE.w, y: L.start.y / WORLD_MAP_SIZE.h }, prevLayout: prev, intro: true,
    title: actTitle(run, act),
  };
  storyFor(run);
  return run.map;
}

export function nodeById(run, id) { return run && run.map ? run.map.nodes.find((n) => n.id === id) || null : null; }
export function currentNode(run) { return run && run.map ? nodeById(run, run.map.current) : null; }
/** Nodes the party may enter next. */
export function availableNodes(run) {
  if (!run || !run.map) return [];
  const cur = currentNode(run);
  if (!cur) return run.map.nodes.filter((n) => n.col === 0);
  if (!cur.done) return [cur];
  return cur.next.map((id) => nodeById(run, id)).filter(Boolean);
}
/** Ids of nodes still reachable from the party's position (for dimming dead branches on the map). */
export function reachableIds(run) {
  const out = new Set();
  const stack = availableNodes(run).slice();
  while (stack.length) {
    const n = stack.pop();
    if (!n || out.has(n.id)) continue;
    out.add(n.id);
    for (const id of n.next) stack.push(nodeById(run, id));
  }
  return out;
}

/** Mark the current node done: depth, feathers, log. */
export function completeNode(run, result = 'win') {
  const n = currentNode(run);
  if (!n || n.done) return n;
  n.done = true; n.result = result;
  if (result === 'win') {
    if (COMBAT_TYPES.includes(n.type)) run.depth++;
    if (n.type !== 'event') run.feathers += feathersFor(n, run.difficulty, run);   // events pay out in the nightmare scene
  }
  run.log.push({ id: n.id, type: n.type, title: n.title, result, act: run.act, biome: n.biome, wild: n.wild || null });
  return n;
}

export function addBlessing(run, id) {
  if (!BLESSINGS[id]) return 0;
  run.blessings[id] = (run.blessings[id] || 0) + 1;
  run.log.push({ blessing: id, act: run.act });
  return run.blessings[id];
}
export function addCurse(run, id, opts = {}) {
  run.curses[id] = (run.curses[id] || 0) + 1;
  run.nightmare = Object.values(run.curses).reduce((a, b) => a + b, 0);
  if (!opts.silent) run.log.push({ curse: id, act: run.act });
  return run.curses[id];
}
/** Feathers paid by a curse pick (Challenge Rewards), difficulty-scaled. */
export function curseReward(run) { return Math.round(CURSE_FEATHERS * ((DIFFICULTY[run && run.difficulty] || DIFFICULTY.normal).feathers)); }

/** n distinct blessing ids; rare=true favors rare cards. Avoids repeating the previous offer when possible. */
export function rollBlessings(run, n = 3, rare = false, exclude = []) {
  const pool = {};
  for (const id of BLESSING_IDS) {
    let w = BLESSINGS[id].rare ? (rare ? 3 : 0.6) : (rare ? 0.6 : 1);
    if ((run.blessings[id] || 0) >= 3) w *= 0.3;   // diminishing offers of heavily stacked cards
    if (exclude.includes(id)) w *= 0.05;
    pool[id] = w;
  }
  const out = [];
  while (out.length < n && Object.keys(pool).length) { const id = run.rng.weighted(pool); out.push(id); delete pool[id]; }
  return out;
}
export function rollCurses(run, n = 2) { return run.rng.shuffle(CURSE_IDS.slice()).slice(0, n); }
/**
 * STORYBOOK BLESSING coin decks (user 2026-10-21). A deck variant says, per coin side, what is dealt and how the roulette
 * picks: (run, rules) -> { blessings, curses, picks, blessWeight, curseWeight }. Blessings sit in the middle, curse
 * (red) cards are split left / right; the roulette picks `picks` different cards, each by weight (kind weight).
 *   normal: HEADS = rules.dealMin..dealMax blessings (seeded), 2 picks; TAILS = 1 blessing between `red` curses, 1 pick.
 *   boss:   after an act boss - coinBoss* rules (6 red + 2 blessings; HEADS = a blessing only, TAILS = any card).
 */
export const COIN_DECKS = {
  normal: {
    headsChance: (R) => R.headsChance,
    heads: (run, R) => ({ blessings: R.dealMin + Math.floor(run.rng.next() * (R.dealMax - R.dealMin + 1)), curses: 0, picks: R.picks, blessWeight: 1, curseWeight: 1 }),
    tails: (run, R) => ({ blessings: 1, curses: R.red, picks: 1, blessWeight: R.blessWeight, curseWeight: 1 }),
  },
  // after an act boss (user 2026-10-21): 6 red + 2 blessings; HEADS picks only a blessing, TAILS any card (equal weight)
  boss: {
    headsChance: (R) => R.boss.headsChance,
    heads: (run, R) => ({ blessings: R.boss.bless, curses: R.boss.red, picks: R.boss.picks, blessWeight: 1, curseWeight: 0 }),
    tails: (run, R) => ({ blessings: R.boss.bless, curses: R.boss.red, picks: 1, blessWeight: R.boss.blessWeight, curseWeight: 1 }),
  },
};
/**
 * Re-flips (run.rerolls) held at once are capped by coinReflipMax (user 2026-10-21: "จาก 4 ให้เหลือแค่ 1"). Per-act and
 * campfire refills just top up to the cap; `spare` ones (Fortune shrine) wait in run.reflipRefills and top the Re-flip back
 * up after one is spent (applyCoinBlessing). Returns how many were added to the held Re-flips.
 */
export function addReflips(run, n, spare = false) {
  const cap = coinRules().reflipMax, have = Math.max(0, run.rerolls | 0), add = Math.max(0, Math.min(n | 0, cap - have));
  run.rerolls = Math.min(Math.max(have, cap), have + add);
  if (spare && n > add) run.reflipRefills = (run.reflipRefills | 0) + (n - add);
  return add;
}
/** Can the party take one more Re-flip (campfire card)? */
export const reflipsFull = (run) => (run.rerolls | 0) >= coinRules().reflipMax;
/** Deal a deck spec: [curses left.., blessings.., curses right..] + weighted picks without repeats (roulette order). */
export function dealCoinDeck(run, spec, rare = false) {
  const r = run.rng;
  const bl = rollBlessings(run, Math.max(0, spec.blessings | 0), rare), cu = rollCurses(run, Math.max(0, spec.curses | 0)), nl = Math.floor(cu.length / 2);
  const K = (kind) => (id) => ({ id, kind });
  const cards = [...cu.slice(0, nl).map(K('curse')), ...bl.map(K('blessing')), ...cu.slice(nl).map(K('curse'))];
  const w = cards.map((c) => Math.max(0, c.kind === 'blessing' ? +spec.blessWeight || 0 : spec.curseWeight == null ? 1 : +spec.curseWeight || 0));
  const left = cards.map((c, i) => i), picks = [];
  const n = Math.min(Math.max(0, spec.picks | 0), cards.length);
  while (picks.length < n) {
    const tot = left.reduce((a, i) => a + w[i], 0);
    let k = -1;
    if (tot > 0) { let x = r.next() * tot; for (const i of left) { x -= w[i]; if (x < 0 && w[i] > 0) { k = i; break; } } }
    if (k < 0) k = left.find((i) => cards[i].kind === 'blessing' && w[i] > 0) ?? left.find((i) => w[i] > 0) ?? left.find((i) => cards[i].kind === 'blessing') ?? left[0];
    picks.push(k); left.splice(left.indexOf(k), 1);
  }
  return { cards, picks, pickable: cards.map((c, i) => i).filter((i) => w[i] > 0) };
}
/**
 * STORYBOOK BLESSING coin flip (rules: config.js coinRules / GAME_RULES.coin*). Everything comes from the run's seeded
 * rng, rolled once when the screen opens, so co-op / replays agree (the scene only animates it):
 *   flips: [true = HEADS, ...]: every TAILS while a Reroll token is left flips again (reflips = tokens spent); the last
 *          flip decides which side of COIN_DECKS[variant] is dealt (dealCoinDeck).
 *   picks: card indices in roulette order; seed: visual-only roulette hop seed. Nothing is applied: applyCoinBlessing.
 */
export function rollCoinBlessing(run, rare = false, rules = coinRules(), variant = 'normal') {
  const r = run.rng, flips = [], deck = COIN_DECKS[variant] || COIN_DECKS.normal;
  let left = Math.max(0, run.rerolls | 0);
  const hc = deck.headsChance ? deck.headsChance(rules) : rules.headsChance;
  for (;;) { const h = r.next() < hc; flips.push(h); if (!h && left > 0) { left--; continue; } break; }
  const heads = flips[flips.length - 1];
  const { cards, picks, pickable } = dealCoinDeck(run, (heads ? deck.heads : deck.tails)(run, rules), rare);
  return { flips, heads, reflips: flips.length - 1, cards, picks, pickable, seed: Math.floor(r.next() * 4294967296) >>> 0, rare: !!rare, variant: COIN_DECKS[variant] ? variant : 'normal' };
}
/** Apply a rollCoinBlessing plan: picked blessings level up / picked curses stack, spent Reroll tokens leave. */
export function applyCoinBlessing(run, plan) {
  if (!plan || plan.applied) return [];
  plan.applied = true;
  run.rerolls = Math.max(0, (run.rerolls | 0) - plan.reflips);
  while ((run.reflipRefills | 0) > 0 && (run.rerolls | 0) < coinRules().reflipMax) { run.reflipRefills--; run.rerolls++; }   // Fortune spares top it up
  return plan.picks.map((i) => {
    const c = plan.cards[i], out = { ...c, level: c.kind === 'curse' ? addCurse(run, c.id) : addBlessing(run, c.id) };
    if (c.kind === 'curse' && plan.variant === 'boss') { out.feathers = curseReward(run); run.feathers += out.feathers; }   // boss curse keeps the old Challenge Silver Tokens
    return out;
  });
}
export function feathersFor(node, difficulty = 'normal', run = null) {
  if (!node) return 0;
  const base = (node.type === 'event' ? CURSE_FEATHERS : (FEATHERS[node.type] || 0)) + (node.wild ? WILD_FEATHERS : 0) + (node.modeFeathers || 0);
  return Math.round(base * ((DIFFICULTY[difficulty] || DIFFICULTY.normal).feathers));
}

// ------------------------------------------------------------------ routing
/** Enter a map node: sets it current and goes to its scene. */
export function enterNode(game, node) {
  const run = game.run;
  if (!run || !node) return;
  run.map.current = node.id;
  run.map.intro = false;
  if (node.type === 'event') game.goto('nightmare', { source: 'event' });
  else if (node.type === 'rest') game.goto('rest', {});
  else game.goto('room', { node }, 'iris');
}

/** Called when a node is finished (room won/lost, rest/event done). Decides the next scene (GDD §2). */
export function afterRoom(game, result) {
  const run = game.run;
  if (!run) { game.goto('title'); return; }
  if (game.sceneName === 'room') captureBackdrop(game);   // blurred room behind the card screens
  const node = currentNode(run);
  if (result === 'lose') { completeNode(run, 'lose'); finishRun(game, 'lose'); return; }
  completeNode(run, 'win');
  if (!node) { game.goto('map'); return; }
  switch (node.type) {
    case 'boss': {
      for (const p of run.players) { p.hpFrac = 1; p.sanity = 100; }
      if (run.act >= 2) { finishRun(game, 'win'); return; }
      const next = run.act + 1;
      generateActMap(run, next);
      let script = next === 1 ? 'act2' : 'act3';
      try { script = actScriptId(next, run.biomes[next], run.biomes[next - 1], run.bossPick || null) || script; } catch (e) { /* keep the generic id */ }
      playStory(game, { script, next: 'blessing', nextParams: { variant: 'boss', source: 'boss' } });   // BOSS coin (user 2026-10-21; was the ECLIPSE BARGAIN vote)
      return;
    }
    case 'event': case 'rest':
      game.goto('map');
      return;
    default:
      game.goto('blessing', { rare: node.type === 'treasure' || node.type === 'elite' || !!node.rare, source: node.type });
  }
}

/** End the run: bank feathers + stats, then (victory dialogue ->) results. */
export function finishRun(game, result, opts = {}) {
  const run = game.run;
  if (!run || run.result) return;
  run.result = result;
  if (run.test) {   // BATTLE TEST (?scene=battletest): nothing is saved; the next test fight (next background) starts
    if (opts.go === false) return;
    game.battleTestLog = (game.battleTestLog || []).concat([{ bg: (game.battleTest || {}).bg, result, t: Math.round((game.scene && game.scene.world && game.scene.world.time) || 0) }]);
    if (game.battleTestNext) game.battleTestNext(result);   // set by march.js startBattleTest (no import loop)
    return;
  }
  const fortune = (run.grace && run.grace.grace_fortune) || (game.save.grace && game.save.grace.grace_fortune) || 0;
  run.feathersBanked = Math.round(run.feathers * (1 + graceValue('grace_fortune', fortune)) * (run.march ? storySilverRate() : 1));   // Shrine Fortune (game/shrine.js); story stages x storySilverRate (user 2026-11-01: -50%)   // Shrine Fortune (game/shrine.js)
  game.save.feathers = (game.save.feathers || 0) + run.feathersBanked;
  game.save.stats = game.save.stats || {};
  if (result === 'win') game.save.stats.wins = (game.save.stats.wins || 0) + 1;
  game.save.stats.bestDepth = Math.max(game.save.stats.bestDepth || 0, run.depth);
  game.persist();
  if (opts.go === false) return;
  if (result === 'win') playStory(game, { script: 'victory', next: 'results', nextParams: { result } });
  else game.goto('results', { result }, 'fade');
}

/** Hero ids in the party (dialogue speakers etc.). */
export function partyHeroes(run) { return run ? run.players.map((p) => p.heroId) : []; }
