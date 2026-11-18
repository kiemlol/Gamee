import { MTW_PLACES, MTW_LINES, MTW_FOES, MTW_PLACE_FOES } from './expeditions_mtw.js';   // MyTeam Warlords: own place text + trip lines
// EXPEDITIONS (idle "send your heroes out" layer, docs/ARCH.md §20): world-map locations, location types, party stances,
// foes, NPC encounters, story-line templates and the Expedition Camp upgrade table. Pure data (Node-safe, no imports).
// Logic lives in src/game/expedition.js, the map scene in src/scenes/expedition.js. Story lines / NPC texts / location
// blurbs are English templates ({hero}, {hero2}, {foe}, {n}, {item}, {place}) with Thai in src/i18n/th_expedition.js.
// Map art: bg/expedition_map (3:2, x / y below are fractions of the painting), pins: icons/exp_<type>.
// V9 (docs/STORY_V9.md): Explore Volumes 2-4 = three more map pages (MAPS, bg/expedition_map_v2..v4); their places carry
// `vol`, Volume 1 exports (LOCATION_ORDER, START_UNLOCKED, CAMP) stay Volume 1 only.

/** Location types: pin icon, colour, what they give, and event weights (see game/expedition.js planOf). */
export const EXP_TYPES = {
  mine: { id: 'mine', name: 'Mine', icon: 'icons/exp_mine', color: '#9ad0ff', gives: 'Ore, gems, crystal shards', tip: 'STR digs more. A Miner\'s Pickaxe digs +60%.', events: { mine: 5, battle: 1.4, npc: 1.1, find: 0.9, rare: 0.5, rest: 0.7 } },
  forest: { id: 'forest', name: 'Forest', icon: 'icons/exp_forest', color: '#7fe07f', gives: 'Wood, herbs, honey', tip: 'AGI and INT find more.', events: { gather: 5, battle: 1.3, npc: 1.1, find: 1.1, rare: 0.5, rest: 0.9 } },
  ruins: { id: 'ruins', name: 'Ruins', icon: 'icons/exp_ruins', color: '#e8d08a', gives: 'Relics, runes, Gold Tokens', tip: 'INT and LUK read the old stones.', events: { relic: 4.5, battle: 1.8, npc: 0.8, find: 1.4, rare: 0.8, rest: 0.6 } },
  village: { id: 'village', name: 'Village', icon: 'icons/exp_village', color: '#ffb070', gives: 'Trades, quests, snacks', tip: 'Friendly folk: many NPC encounters.', events: { npc: 3.6, village: 2.6, find: 0.8, rest: 1.2, battle: 0.4, rare: 0.4 } },
  lair: { id: 'lair', name: 'Monster Lair', icon: 'icons/exp_lair', color: '#ff7a6a', gives: 'Fights, better loot, gear', tip: 'Lots of battles. Bring your strongest heroes.', events: { battle: 5, find: 1.6, rare: 1.1, npc: 0.5, rest: 0.5 } },
  shrine: { id: 'shrine', name: 'Shrine', icon: 'icons/exp_shrine', color: '#a8d8ff', gives: 'Silver Tokens, blessings', tip: 'Prayers give Silver Tokens and heal the party.', events: { shrine: 4, npc: 1.4, battle: 0.9, find: 1, rare: 0.9, rest: 0.6 } },
};
export const TYPE_ORDER = ['mine', 'forest', 'ruins', 'village', 'lair', 'shrine'];

/** Party stance = the pre-set answer to every NPC choice + how the party treats danger. */
export const STANCES = {
  cautious: {
    id: 'cautious', name: 'Cautious', color: '#7fd0ff', choice: 0,
    desc: 'Sneaks past many fights and heads home when hurt. A bit less loot, few injuries.',
    lootMul: 0.85, rareMul: 0.8, injuryMul: 0.5, avoid: 0.4, retreat: 0.45, fightW: 0.8, hurtMul: 0.85,
  },
  balanced: {
    id: 'balanced', name: 'Balanced', color: '#b8f07a', choice: 1,
    desc: 'Fights when it must, retreats only when badly hurt. The steady choice.',
    lootMul: 1, rareMul: 1, injuryMul: 1, avoid: 0.12, retreat: 0.2, fightW: 1, hurtMul: 1,
  },
  greedy: {
    id: 'greedy', name: 'Greedy', color: '#ffb03a', choice: 2,
    desc: 'Grabs everything, picks fights and takes the risky NPC choices. Big loot, more injuries.',
    lootMul: 1.3, rareMul: 1.6, injuryMul: 1.6, avoid: 0, retreat: 0, fightW: 1.35, hurtMul: 1.15,
  },
};
export const STANCE_ORDER = ['cautious', 'balanced', 'greedy'];

/** Danger 1..5: label + colour (detail card stars). */
export const DANGER = [null,
  { name: 'Calm', color: '#5cc84a' }, { name: 'Risky', color: '#f2b51c' }, { name: 'Dangerous', color: '#f27a1c' },
  { name: 'Deadly', color: '#e2402a' }, { name: 'Legendary', color: '#d02a8a' }];

export const CAMP_ID = 'camp';
/** The camp pin (home): start of every path. */
export const CAMP = { id: 'camp', name: 'Adventurers\' Camp', type: 'camp', icon: 'icons/exp_camp', x: 0.423, y: 0.772 };

/**
 * Destinations. x / y = pin position on bg/expedition_map (fractions), danger 1-5, rec = recommended party power,
 * minutes = real-time trip length, links = neighbour ids (paths), mats = [[material, weight]], gold = [min, max] per
 * Gold Token find, foes / npcs = encounter pools, region = flavour (coast lines, snow / volcano foes), blurb = story text.
 */
export const LOCATIONS = {
  quarry: {
    name: 'East Crag Mine', type: 'mine', region: 'hills', x: 0.865, y: 0.35, danger: 1, rec: 90, minutes: 5,
    links: ['frostvein', 'maw'], mats: [['copper_ore', 5], ['iron_ore', 4], ['coal', 3], ['crystal_shard', 1]], gold: [20, 45],
    foes: ['slimes', 'golem', 'bramble_boars'], npcs: ['dwarf', 'merchant', 'hermit'],
    blurb: 'A sunny little quarry just below the camp. Easy digging, and the slimes here are mostly friendly.',
  },
  meadow: {
    name: 'Old Well Village', type: 'village', region: 'farm', x: 0.154, y: 0.85, danger: 1, rec: 80, minutes: 10,
    links: ['camp', 'ruins'], mats: [['wood', 4], ['herb', 4], ['honeycomb', 2], ['cloth', 2], ['leather', 2]], gold: [25, 50],
    foes: ['bandits', 'slimes', 'bramble_boars'], npcs: ['elder', 'merchant', 'goblin', 'hermit', 'scarecrow', 'well'],
    blurb: 'Windmills, pie smells and very chatty farmers. Everybody here needs a hand with something.',
  },
  thicket: {
    name: 'Oak Woods', type: 'forest', region: 'forest', x: 0.273, y: 0.45, danger: 1, rec: 100, minutes: 15,
    links: ['ruins', 'lair', 'glimmerwood'], mats: [['wood', 5], ['herb', 4], ['mushroom_cap', 3], ['oak_plank', 2], ['honeycomb', 1]], gold: [20, 45],
    foes: ['slimes', 'bear', 'wolves', 'gloom_pack'], npcs: ['pup', 'hermit', 'rivals', 'lostkid', 'bridge'],
    blurb: 'A twisty green wood between the camp and the old ruins. Bears guard the best honey.',
  },
  harbor: {
    name: 'East Village', type: 'village', region: 'coast', x: 0.746, y: 0.85, danger: 1, rec: 110, minutes: 20,
    links: ['camp', 'wreck', 'frostvein'], mats: [['seashell', 5], ['sand_glass', 3], ['coral', 2], ['pearl', 1], ['cloth', 2]], gold: [30, 60],
    foes: ['crabs', 'bandits'], npcs: ['fisher', 'merchant', 'goblin', 'lighthouse'],
    blurb: 'A breezy fishing town under the lighthouse. Sailors trade shells, gossip and very fresh fish.',
  },
  ruins: {
    name: 'Old Ruins', type: 'ruins', region: 'ruins', x: 0.036, y: 0.55, danger: 2, rec: 220, minutes: 30,
    links: ['meadow', 'thicket'], mats: [['ancient_rune', 2], ['rune_stone', 3], ['ancient_bone', 3], ['parchment', 3], ['skull_fragment', 3], ['gold_dust', 2]], gold: [50, 110],
    foes: ['skeletons', 'mimic', 'goblins'], npcs: ['hermit', 'fortune', 'rivals'],
    blurb: 'A sun temple older than the kingdom. Its doors still open at noon, and the skeletons still keep watch.',
  },
  glimmerwood: {
    name: 'Hill Forest', type: 'forest', region: 'forest', x: 0.273, y: 0.15, danger: 2, rec: 240, minutes: 45,
    links: ['thicket', 'moonwell', 'frostpeak'], mats: [['herb', 4], ['glow_moss', 4], ['oak_plank', 3], ['emerald_shard', 1], ['spider_silk', 2], ['mushroom_cap', 2]], gold: [40, 90],
    foes: ['spiders', 'wolves', 'wisps', 'gloom_pack'], npcs: ['spirit', 'pup', 'hermit', 'lostkid'],
    blurb: 'Giant trees and mushrooms that glow blue at night. Easy to get lost, easy to find treasure.',
  },
  wreck: {
    name: 'Farm Village', type: 'village', region: 'coast', x: 0.628, y: 0.65, danger: 2, rec: 260, minutes: 45,
    links: ['camp', 'harbor', 'lair', 'frostvein'], mats: [['wood', 4], ['herb', 4], ['honeycomb', 2], ['cloth', 2], ['leather', 2]], gold: [70, 140],
    foes: ['crabs', 'pirates'], npcs: ['fisher', 'rivals', 'fortune'],
    blurb: 'The wreck of the Golden Gull lies on the beach. Ghost pirates still argue about who gets the chest.',
  },
  moonwell: {
    name: 'Hill Pavilion', type: 'shrine', region: 'shrine', x: 0.036, y: 0.15, danger: 2, rec: 250, minutes: 40,
    links: ['glimmerwood'], mats: [['moon_stone', 1], ['glow_moss', 3], ['herb', 3], ['crystal_shard', 3], ['sakura_petal', 2]], gold: [30, 70],
    foes: ['wisps', 'wolves'], npcs: ['spirit', 'fortune', 'hermit'],
    blurb: 'A white shrine with a crystal that drinks moonlight. Pilgrims say it answers polite wishes.',
  },
  mines: {
    name: 'Fort Quarry', type: 'mine', region: 'mountain', vol: 2, x: 0.616, y: 0.31, danger: 2, rec: 280, minutes: 60,
    links: [], mats: [['iron_ore', 5], ['copper_ore', 3], ['silver_ore', 3], ['crystal_shard', 3], ['gold_ore', 1], ['sapphire_shard', 1], ['coal', 2]], gold: [40, 90],
    foes: ['golem', 'spiders', 'goblins'], npcs: ['dwarf', 'rivals', 'merchant'],
    blurb: 'Rails, ladders and old scaffolds all over the grey mountain. The deep shafts glitter with crystal.',
  },
  lair: {
    name: 'Turban Stockade', type: 'lair', region: 'lair', x: 0.51, y: 0.45, danger: 3, rec: 450, minutes: 90,
    links: ['wreck', 'thicket', 'frostpeak', 'maw'], mats: [['monster_fang', 4], ['bone', 4], ['shadow_dust', 2], ['troll_hide', 2], ['beast_horn', 2], ['ghost_essence', 1]], gold: [90, 180],
    foes: ['ogre', 'shadow', 'goblins', 'skeletons', 'gloom_pack'], npcs: ['rivals', 'goblin'],
    blurb: 'A cave shaped like a giant skull, in woods where nothing grows. Monsters hoard their loot inside.',
  },
  frostvein: {
    name: 'River Woods', type: 'forest', region: 'snow', x: 0.865, y: 0.65, danger: 3, rec: 480, minutes: 120,
    links: ['harbor', 'wreck', 'quarry'], mats: [['herb', 4], ['glow_moss', 4], ['oak_plank', 3], ['emerald_shard', 1], ['spider_silk', 2], ['mushroom_cap', 2]], gold: [70, 140],
    foes: ['yeti', 'wolves', 'gloom_pack'], npcs: ['dwarf', 'hermit', 'spirit'],
    blurb: 'Blue crystal veins run right under the frozen lake. Dig fast, the yetis do not like visitors.',
  },
  ember: {
    name: 'East Crags', type: 'mine', region: 'volcano', vol: 2, x: 0.829, y: 0.48, danger: 4, rec: 720, minutes: 150,
    links: [], mats: [['obsidian_chunk', 4], ['coal', 3], ['ruby_shard', 3], ['magma_core', 2], ['gold_ore', 2], ['sun_stone', 1], ['mithril_ore', 1]], gold: [120, 240],
    foes: ['imps', 'drake', 'golem'], npcs: ['dwarf', 'rivals'],
    blurb: 'An old dwarf forge on the volcano\'s flank. The lava keeps the ore hot and the fire imps grumpy.',
  },
  frostpeak: {
    name: 'Mountain Gate Shrine', type: 'shrine', region: 'snow', x: 0.51, y: 0.15, danger: 4, rec: 760, minutes: 180,
    links: ['lair', 'glimmerwood', 'maw'], mats: [['frost_crystal', 4], ['moon_stone', 2], ['star_dust', 1], ['crystal_shard', 3], ['wolf_pelt', 2]], gold: [100, 200],
    foes: ['yeti', 'wisps'], npcs: ['spirit', 'hermit', 'fortune'],
    blurb: 'An ice temple on the highest peak, where the moon feels close enough to touch.',
  },
  maw: {
    name: 'East Fortress', type: 'lair', region: 'volcano', x: 0.746, y: 0.25, danger: 5, rec: 1100, minutes: 240,
    links: ['lair', 'frostpeak', 'quarry'], mats: [['dragon_scale', 2], ['magma_core', 3], ['obsidian_chunk', 3], ['phoenix_ash', 1], ['ruby_shard', 3], ['sun_stone', 2]], gold: [200, 400],
    foes: ['drake', 'imps', 'dragon'], npcs: ['rivals'],
    blurb: 'A cave like a dragon skull at the foot of the volcano. Something huge sleeps on a pile of gold in there.',
  },
};
// ==================================================================== V9: Explore Volumes 2-4 (docs/STORY_V9.md §3.1 / §4.1 / §5.1)
// One painted map per volume = one page of the Atlas of Arcadus (MAPS below). Every place has `vol` (the Vol 1 places above
// get vol 1 in the loop below). 'camp' inside a page's links = THAT page's camp (MAPS[vol].camp). x / y = fractions of the
// page's painting (bg/expedition_map_v2..v4; the right ~11 % is under the UI column). LOCATION_ORDER / START_UNLOCKED /
// CAMP stay Volume 1 only (the Vol 1 map, routes and fog use them); ALL_LOCATION_ORDER / locsOfVol / START_UNLOCKED_BY_VOL
// cover every page. Region note: only beaches use region 'coast' (coast log lines + Marlo's coast perk).
const V9_LOCATIONS = {
  // ---------------------------------------------------------------- Volume 2 · The Three Kingdoms (page II)
  greenwater: { name: 'Greenwater Village', type: 'village', region: 'farm', vol: 2, x: 0.18, y: 0.80, danger: 2, rec: 620, minutes: 20,
    links: ['camp', 'bamboo', 'peach'], mats: [['herb', 4], ['bamboo', 4], ['cloth', 3], ['honeycomb', 2], ['silk_thread', 2]], gold: [60, 110],
    foes: ['scarf_rebels', 'ink_soldiers', 'ink_crows'], npcs: ['bao', 'wen', 'merchant'],
    blurb: 'Rice terraces, water buffalo and the best dumplings in the saga. The villagers bow to everyone, even the ink soldiers. Especially the ink soldiers.' },
  bamboo: { name: 'Whispering Bamboo Grove', type: 'forest', region: 'forest', vol: 2, x: 0.07, y: 0.55, danger: 2, rec: 680, minutes: 30,
    links: ['greenwater', 'sleeping_hill', 'jade_mine'], mats: [['bamboo', 5], ['herb', 3], ['wood', 3], ['glow_moss', 2], ['emerald_shard', 1]], gold: [50, 100],
    foes: ['paper_tigers', 'lantern_ghosts', 'scarf_rebels'], npcs: ['momo', 'lanying', 'hermit'],
    blurb: 'Bamboo so tall it whispers secrets to the wind. Paper tigers prowl between the stalks. You can hear them rustle.' },
  peach: { name: 'Peach Garden', type: 'shrine', region: 'shrine', vol: 2, x: 0.34, y: 0.62, danger: 2, rec: 650, minutes: 25,
    links: ['camp', 'greenwater', 'sleeping_hill', 'jade_gate'], mats: [['sakura_petal', 5], ['honeycomb', 3], ['herb', 3], ['torn_page', 1], ['moon_stone', 1]], gold: [40, 90],
    foes: ['lantern_ghosts', 'ink_crows'], npcs: ['wen', 'lanying', 'spirit'],
    blurb: 'Where three brothers once swore to be born on different days but die on the same day. The blossoms have turned grey, and the oath stone is a blot of violet ink.' },
  sleeping_hill: { name: 'Sleeping Dragon Hill', type: 'shrine', region: 'shrine', vol: 2, x: 0.22, y: 0.36, danger: 3, rec: 860, minutes: 50,
    links: ['bamboo', 'peach', 'jade_mine', 'tiger_pass'], mats: [['herb', 4], ['silk_thread', 3], ['parchment', 3], ['magic_ink', 2], ['moon_stone', 1], ['star_dust', 1]], gold: [50, 100],
    foes: ['paper_tigers', 'lantern_ghosts'], npcs: ['lanying', 'hermit', 'wen'],
    blurb: 'A misty hill with a thatched cottage, a pine tree and a sign: DO NOT DISTURB. The greatest strategist of the saga lives here. She is asleep.' },
  jade_mine: { name: 'Jade Dragon Mine', type: 'mine', region: 'mountain', vol: 2, x: 0.09, y: 0.19, danger: 3, rec: 900, minutes: 60,
    links: ['bamboo', 'sleeping_hill'], mats: [['emerald_shard', 3], ['ink_stone', 2], ['iron_ore', 4], ['crystal_shard', 3], ['silver_ore', 2], ['coal', 2]], gold: [70, 130],
    foes: ['jade_lions', 'ink_crows', 'paper_tigers'], npcs: ['dwarf', 'goblin', 'rivals'],
    blurb: 'Green veins of jade run through the karst cliffs. The miners left when the stone lions at the gate started to growl.' },
  long_bridge: { name: 'Long Slope Bridge', type: 'ruins', region: 'gorge', vol: 2, x: 0.58, y: 0.72, danger: 3, rec: 820, minutes: 45,
    links: ['camp', 'jade_gate', 'red_cliffs'], mats: [['oak_plank', 4], ['iron_ore', 3], ['leather_strap', 3], ['rune_stone', 1], ['torn_page', 1]], gold: [70, 130],
    foes: ['ink_soldiers', 'scarf_rebels', 'ink_crows'], npcs: ['rivals', 'momo', 'merchant'],
    blurb: 'A single wooden bridge over a dizzy gorge. Legend says one roaring general once held it against an entire army.' },
  jade_gate: { name: 'Jade Gate City', type: 'village', region: 'city', vol: 2, x: 0.52, y: 0.46, danger: 3, rec: 950, minutes: 60,
    links: ['peach', 'long_bridge', 'tiger_pass', 'endless_field'], mats: [['cloth', 4], ['silk_thread', 4], ['iron_ingot', 2], ['gold_dust', 2], ['bamboo', 2]], gold: [90, 170],
    foes: ['ink_soldiers', 'scarf_rebels', 'jade_lions'], npcs: ['momo', 'bao', 'goblin', 'merchant'],
    blurb: 'A walled city of red gates and golden roofs, besieged by an army that never sleeps, never eats and never, ever goes home.' },
  tiger_pass: { name: 'Tiger Gate Pass', type: 'lair', region: 'mountain', vol: 2, x: 0.34, y: 0.15, danger: 4, rec: 1150, minutes: 120,
    links: ['sleeping_hill', 'jade_gate', 'inkstone_palace'], mats: [['iron_ingot', 3], ['monster_fang', 3], ['beast_horn', 2], ['troll_hide', 2], ['ink_stone', 1]], gold: [120, 220],
    foes: ['ink_soldiers', 'jade_lions', 'paper_tigers'], npcs: ['rivals', 'wen'],
    blurb: 'A fortress gate between two mountains. Whoever holds it holds the road to the capital, and right now an unbeatable rider holds it.' },
  endless_field: { name: 'The Endless Battlefield', type: 'lair', region: 'plains', vol: 2, x: 0.71, y: 0.42, danger: 4, rec: 1250, minutes: 150,
    links: ['jade_gate', 'cloud_pagoda', 'red_cliffs'], mats: [['iron_ore', 4], ['leather_strap', 3], ['shadow_dust', 3], ['bone', 3], ['torn_page', 1]], gold: [130, 240],
    foes: ['ink_soldiers', 'ink_crows', 'scarf_rebels'], npcs: ['rivals', 'wen'],
    blurb: 'Torn banners, broken carts and ink rain. Two armies charge across this plain every dawn, and every dawn the page starts over.' },
  cloud_pagoda: { name: 'Cloud Pagoda', type: 'shrine', region: 'sky', vol: 2, x: 0.78, y: 0.17, danger: 4, rec: 1200, minutes: 120,
    links: ['endless_field', 'inkstone_palace'], mats: [['moon_stone', 2], ['glow_moss', 3], ['sakura_petal', 3], ['star_dust', 1], ['ancient_rune', 1]], gold: [80, 160],
    foes: ['lantern_ghosts', 'ink_crows'], npcs: ['wen', 'lanying', 'spirit'],
    blurb: 'Nine roofs stacked on a stone pillar above the clouds. Its bells ring by themselves whenever a story is about to change.' },
  inkstone_palace: { name: 'The Inkstone Palace', type: 'lair', region: 'palace', vol: 2, x: 0.56, y: 0.09, danger: 5, rec: 1700, minutes: 270,
    links: ['tiger_pass', 'cloud_pagoda'], mats: [['ink_stone', 3], ['shadow_dust', 3], ['gold_dust', 3], ['torn_page', 2], ['gold_ingot', 1], ['ghost_essence', 1]], gold: [200, 380],
    foes: ['ink_soldiers', 'jade_lions', 'ink_crows'], npcs: ['rivals'],
    blurb: 'The emperor\'s palace, painted over in violet ink. A tyrant who was never in the saga sits on its throne and rewrites the war every night.' },
  red_cliffs: { name: 'Red Cliffs', type: 'lair', region: 'river', vol: 2, x: 0.82, y: 0.72, danger: 5, rec: 1600, minutes: 240,
    links: ['long_bridge', 'endless_field'], mats: [['oak_plank', 3], ['wood', 3], ['coal', 3], ['magma_core', 1], ['dragon_scale', 1], ['torn_page', 1]], gold: [180, 340],
    foes: ['ink_soldiers', 'lantern_ghosts', 'ink_crows'], npcs: ['rivals', 'fisher'],
    blurb: 'Red stone cliffs above the great river, where a thousand chained warships wait for a wind that never comes.' },
  // ---------------------------------------------------------------- Volume 3 · The Neverdawn Sea (page III)
  driftwood_port: { name: 'Driftwood Port', type: 'village', region: 'coast', vol: 3, x: 0.12, y: 0.70, danger: 3, rec: 1250, minutes: 30,
    links: ['camp', 'coral_lagoon', 'sea_cave'], mats: [['seashell', 4], ['sea_glass', 4], ['silk_thread', 3], ['cloth', 3], ['gold_dust', 2]], gold: [110, 200],
    foes: ['storm_gulls', 'drowned_crew', 'cannon_crabs'], npcs: ['polly', 'saffron', 'merchant', 'rivals'],
    blurb: 'A pirate town on stilts, lit by a thousand lanterns because the sun has not risen for a hundred pages. Everyone here is grumpy and sleepy.' },
  shellby: { name: 'Shellby\'s Back', type: 'village', region: 'coast', vol: 3, x: 0.50, y: 0.80, danger: 3, rec: 1300, minutes: 40,
    links: ['camp', 'coral_lagoon', 'wreck_graveyard', 'siren_rock'], mats: [['seashell', 4], ['sea_glass', 3], ['herb', 3], ['coral', 2], ['honeycomb', 2]], gold: [90, 170],
    foes: ['storm_gulls', 'puffer_school'], npcs: ['shellby', 'polly', 'fisher'],
    blurb: 'A cosy island village with palm trees, three huts and a tiny lighthouse. The island snores. The island is a turtle.' },
  coral_lagoon: { name: 'Coral Lagoon', type: 'forest', region: 'coast', vol: 3, x: 0.32, y: 0.58, danger: 3, rec: 1300, minutes: 45,
    links: ['camp', 'driftwood_port', 'shellby', 'cannon_isle'], mats: [['coral', 3], ['sea_glass', 4], ['seashell', 3], ['glow_moss', 3], ['pearl', 1]], gold: [80, 160],
    foes: ['puffer_school', 'ink_sharks', 'sky_jellies'], npcs: ['shellby', 'fisher', 'spirit'],
    blurb: 'A glowing reef in a quiet lagoon. Kelp sways like a slow forest, and the fish whisper about sharks made of ink.' },
  sea_cave: { name: 'Smuggler\'s Grotto', type: 'mine', region: 'cave', vol: 3, x: 0.07, y: 0.40, danger: 3, rec: 1400, minutes: 60,
    links: ['driftwood_port', 'lighthouse'], mats: [['crystal_shard', 4], ['silver_ore', 3], ['sea_glass', 3], ['sapphire_shard', 2], ['pearl', 1], ['kraken_ink', 1]], gold: [120, 220],
    foes: ['cannon_crabs', 'ink_sharks', 'sky_anglers'], npcs: ['goblin', 'rivals', 'polly'],
    blurb: 'Sea caves full of smuggled crates, glittering crystal and very suspicious crabs.' },
  lighthouse: { name: 'The Last Lighthouse', type: 'shrine', region: 'cliff', vol: 3, x: 0.20, y: 0.20, danger: 4, rec: 1650, minutes: 100,
    links: ['sea_cave', 'cannon_isle', 'cloud_isles'], mats: [['sand_glass', 4], ['coal', 3], ['sea_glass', 3], ['moon_stone', 1], ['sun_stone', 1]], gold: [100, 190],
    foes: ['storm_gulls', 'sky_jellies', 'drowned_crew'], npcs: ['tidewick', 'fortune', 'polly'],
    blurb: 'The lighthouse that once lit the dawn for the whole saga. Its lamp is dark, but its keeper still climbs the stairs every night, just in case.' },
  cannon_isle: { name: 'Cannonball Isle', type: 'mine', region: 'volcano', vol: 3, x: 0.44, y: 0.40, danger: 4, rec: 1600, minutes: 90,
    links: ['coral_lagoon', 'lighthouse', 'wreck_graveyard', 'cloud_isles'], mats: [['coal', 5], ['iron_ore', 4], ['obsidian_chunk', 3], ['iron_ingot', 2], ['magma_core', 1]], gold: [120, 220],
    foes: ['cannon_crabs', 'puffer_school', 'drowned_crew'], npcs: ['rivals', 'dwarf', 'saffron'],
    blurb: 'A smoking volcano island where pirates dig black powder. Every rock here has been a cannonball at least once.' },
  wreck_graveyard: { name: 'Graveyard of Ships', type: 'ruins', region: 'wrecks', vol: 3, x: 0.64, y: 0.60, danger: 4, rec: 1700, minutes: 120,
    links: ['shellby', 'cannon_isle', 'siren_rock', 'kraken_trench'], mats: [['oak_plank', 4], ['silk_thread', 3], ['gold_dust', 3], ['pearl', 1], ['ghost_essence', 1], ['torn_page', 1]], gold: [150, 280],
    foes: ['drowned_crew', 'ink_sharks', 'storm_gulls'], npcs: ['fisher', 'fortune', 'saffron'],
    blurb: 'Hundreds of ships tangled together on a sandbar, every one lost in the eternal storm. Some of their crews never noticed they sank.' },
  siren_rock: { name: 'Siren Rock', type: 'shrine', region: 'coast', vol: 3, x: 0.80, y: 0.82, danger: 4, rec: 1750, minutes: 120,
    links: ['shellby', 'wreck_graveyard'], mats: [['pearl', 2], ['coral', 3], ['sea_glass', 3], ['glow_moss', 2], ['moon_stone', 1]], gold: [90, 180],
    foes: ['sky_jellies', 'ink_sharks'], npcs: ['fortune', 'spirit', 'shellby'],
    blurb: 'A singing rock where the sea-sirens gather. Since the Gloom stole their voices, the rock only hums, very sadly.' },
  cloud_isles: { name: 'Cloudanchor Isles', type: 'ruins', region: 'sky', vol: 3, x: 0.40, y: 0.13, danger: 4, rec: 1900, minutes: 150,
    links: ['lighthouse', 'cannon_isle', 'storm_eye'], mats: [['rune_stone', 3], ['crystal_shard', 3], ['ancient_rune', 1], ['storm_feather', 1], ['griffin_feather', 1]], gold: [140, 260],
    foes: ['storm_gulls', 'sky_jellies', 'sky_anglers'], npcs: ['fortune', 'hermit', 'polly'],
    blurb: 'Ruined islands float in the sky, chained to the sea by enormous anchors. Waterfalls pour off their edges and never reach the bottom.' },
  kraken_trench: { name: 'The Kraken\'s Whirlpool', type: 'lair', region: 'deep', vol: 3, x: 0.74, y: 0.36, danger: 5, rec: 2300, minutes: 240,
    links: ['wreck_graveyard', 'storm_eye'], mats: [['kraken_ink', 2], ['pearl', 2], ['coral', 3], ['ghost_essence', 1], ['dragon_scale', 1]], gold: [200, 380],
    foes: ['ink_sharks', 'sky_anglers', 'puffer_school'], npcs: ['rivals'],
    blurb: 'A whirlpool as wide as a town. Something at the bottom keeps the sea spinning, and it is very, very hungry.' },
  storm_eye: { name: 'The Eye of the Neverdawn', type: 'lair', region: 'storm', vol: 3, x: 0.62, y: 0.08, danger: 5, rec: 2500, minutes: 300,
    links: ['cloud_isles', 'kraken_trench'], mats: [['storm_feather', 2], ['kraken_ink', 2], ['torn_page', 2], ['ghost_essence', 1], ['star_dust', 1], ['phoenix_ash', 1]], gold: [220, 420],
    foes: ['drowned_crew', 'sky_jellies', 'storm_gulls'], npcs: ['rivals'],
    blurb: 'The quiet heart of the eternal storm. A black ghost ship circles it forever, and on its deck a captain laughs at the dawn.' },
  // ---------------------------------------------------------------- Volume 4 · The Great Library (page IV)
  reading_room: { name: 'The Frozen Reading Room', type: 'village', region: 'library', vol: 4, x: 0.22, y: 0.74, danger: 4, rec: 2000, minutes: 45,
    links: ['camp', 'paper_snow', 'forgotten_ward', 'margins'], mats: [['parchment', 5], ['paper_scrap', 4], ['cloth', 3], ['magic_ink', 2], ['torn_page', 1]], gold: [140, 260],
    foes: ['inklings', 'frost_moths', 'tin_soldiers'], npcs: ['vellum', 'smudge', 'hermit'],
    blurb: 'Long tables, green lamps and readers frozen mid-page. Paper snow hangs in the air and never lands.' },
  margins: { name: 'The Margins', type: 'shrine', region: 'margin', vol: 4, x: 0.06, y: 0.86, danger: 4, rec: 2300, minutes: 120,
    links: ['reading_room', 'paper_snow'], mats: [['paper_scrap', 4], ['parchment', 3], ['torn_page', 2], ['star_dust', 1], ['moon_stone', 1]], gold: [100, 200],
    foes: ['frost_moths', 'ink_blots'], npcs: ['fortune', 'spirit', 'dot'],
    blurb: 'The white edge of the page, where the Margin Road runs between the books. Lost words drift here like snowflakes.' },
  paper_snow: { name: 'Papersnow Terraces', type: 'forest', region: 'snow', vol: 4, x: 0.10, y: 0.48, danger: 4, rec: 2150, minutes: 75,
    links: ['reading_room', 'margins', 'star_dome'], mats: [['paper_scrap', 5], ['frost_crystal', 3], ['wood', 3], ['oak_plank', 3], ['glow_moss', 2]], gold: [100, 200],
    foes: ['frost_moths', 'bookworms', 'frost_scribes'], npcs: ['hush', 'dot', 'pup'],
    blurb: 'Terraces of bookshelves buried in paper snow, like a forest of books in winter. Bookworms burrow through the drifts.' },
  forgotten_ward: { name: 'The Forgotten Ward', type: 'village', region: 'sketch', vol: 4, x: 0.36, y: 0.56, danger: 4, rec: 2100, minutes: 60,
    links: ['camp', 'reading_room', 'clock_tower', 'hush_belfry'], mats: [['paper_scrap', 4], ['parchment', 3], ['magic_ink', 2], ['sakura_petal', 2], ['torn_page', 1]], gold: [90, 180],
    foes: ['ink_blots', 'inklings'], npcs: ['dot', 'smudge', 'spirit'],
    blurb: 'A grey district drawn in pencil, where characters cut from old drafts live. They are kind, quiet and a little bit see-through.' },
  bindery: { name: 'The Bindery Forge', type: 'mine', region: 'forge', vol: 4, x: 0.58, y: 0.74, danger: 4, rec: 2200, minutes: 90,
    links: ['camp', 'index', 'clock_tower'], mats: [['leather', 4], ['coal', 4], ['iron_ingot', 3], ['silver_ore', 3], ['gold_ingot', 1], ['mithril_ore', 1]], gold: [140, 260],
    foes: ['tin_soldiers', 'encyclopedias', 'inklings'], npcs: ['dwarf', 'goblin', 'smudge'],
    blurb: 'Where books are stitched, pressed and bound in leather and gold. The great presses stopped when the Library froze.' },
  index: { name: 'The Index Catacombs', type: 'ruins', region: 'catacomb', vol: 4, x: 0.76, y: 0.62, danger: 4, rec: 2400, minutes: 120,
    links: ['bindery', 'clock_tower', 'ink_falls'], mats: [['parchment', 4], ['rune_stone', 3], ['torn_page', 2], ['ancient_rune', 1], ['ancient_bone', 1]], gold: [160, 300],
    foes: ['encyclopedias', 'bookworms', 'frost_scribes'], npcs: ['hermit', 'fortune', 'vellum'],
    blurb: 'Endless drawers of index cards, one for every book ever written. Somewhere down here is a card with your name on it.' },
  clock_tower: { name: 'The Chapter Clock', type: 'ruins', region: 'clock', vol: 4, x: 0.60, y: 0.40, danger: 5, rec: 2700, minutes: 180,
    links: ['forgotten_ward', 'bindery', 'index', 'ink_well'], mats: [['iron_ingot', 3], ['silver_ore', 3], ['torn_page', 2], ['gold_ingot', 1], ['sun_stone', 1], ['star_dust', 1]], gold: [180, 340],
    foes: ['tin_soldiers', 'inklings', 'encyclopedias'], npcs: ['hermit', 'smudge'],
    blurb: 'The giant clock that turns the Library\'s chapters. Its hands are frozen at one minute to midnight.' },
  star_dome: { name: 'The Star Dome', type: 'shrine', region: 'stars', vol: 4, x: 0.18, y: 0.20, danger: 4, rec: 2350, minutes: 120,
    links: ['paper_snow', 'hush_belfry'], mats: [['crystal_shard', 3], ['frost_crystal', 2], ['star_dust', 2], ['moon_stone', 2], ['star_ink', 1]], gold: [120, 220],
    foes: ['frost_moths', 'frost_scribes'], npcs: ['spirit', 'fortune', 'hush'],
    blurb: 'A glass observatory where every star is a book. Bright stars are stories being read right now. Too many have gone dark.' },
  hush_belfry: { name: 'The Owl\'s Belfry', type: 'lair', region: 'tower', vol: 4, x: 0.40, y: 0.24, danger: 5, rec: 2900, minutes: 210,
    links: ['star_dome', 'forgotten_ward', 'ink_well'], mats: [['frost_crystal', 4], ['silver_ore', 3], ['star_dust', 1], ['storm_feather', 1], ['star_ink', 1]], gold: [180, 340],
    foes: ['frost_moths', 'frost_scribes', 'tin_soldiers'], npcs: ['hush', 'pup'],
    blurb: 'A bell tower above the highest shelves. Every bell is muffled with frost, and something huge with white wings whispers "shhh".' },
  ink_falls: { name: 'The Ink Falls', type: 'lair', region: 'ink', vol: 4, x: 0.82, y: 0.30, danger: 5, rec: 3100, minutes: 240,
    links: ['index', 'ink_well'], mats: [['shadow_dust', 4], ['magic_ink', 3], ['torn_page', 2], ['star_ink', 1], ['ghost_essence', 1]], gold: [200, 380],
    foes: ['ink_blots', 'inklings', 'bookworms'], npcs: ['smudge', 'rivals'],
    blurb: 'A frozen waterfall of violet ink pouring off a cliff of shelves. Inklings slide down it for fun, and for war.' },
  ink_well: { name: 'The Ink Well', type: 'lair', region: 'ink', vol: 4, x: 0.58, y: 0.10, danger: 5, rec: 3600, minutes: 360,
    links: ['clock_tower', 'hush_belfry', 'ink_falls'], mats: [['shadow_dust', 4], ['torn_page', 3], ['star_ink', 2], ['phoenix_ash', 1], ['dragon_scale', 1], ['diamond', 1]], gold: [260, 480],
    foes: ['ink_blots', 'inklings', 'encyclopedias'], npcs: ['rivals'],
    blurb: 'The deep well at the heart of Arcadus where all ink comes from. A spiral stair winds down into violet dark, and someone is writing at the bottom.' },
};
Object.assign(LOCATIONS, V9_LOCATIONS);
for (const id in LOCATIONS) { LOCATIONS[id].id = id; if (!LOCATIONS[id].vol) LOCATIONS[id].vol = 1; }
/** Explore v2 room battles: the arena biome of each place + the Explore monsters that join its monster pool. */
export const LOCATION_ROOMS = {
  quarry: { biome: 'crystal', monsters: { bramble_boar: 2 } },
  meadow: { biome: 'forest', monsters: { bramble_boar: 2 } },
  thicket: { biome: 'forest', monsters: { gloom_wolf: 2, bramble_boar: 1 } },
  harbor: { biome: 'desert', monsters: {} },
  ruins: { biome: 'castle', monsters: { gloom_wolf: 1 } },
  glimmerwood: { biome: 'mire', monsters: { gloom_wolf: 2 } },
  wreck: { biome: 'desert', monsters: { gloom_shaman: 1 } },
  moonwell: { biome: 'sky', monsters: { gloom_wolf: 1 } },
  mines: { biome: 'crystal', monsters: { bramble_boar: 1 } },
  lair: { biome: 'rift', monsters: { gloom_shaman: 3, gloom_wolf: 2 } },
  frostvein: { biome: 'snow', monsters: { gloom_wolf: 2 } },
  ember: { biome: 'volcano', monsters: { gloom_shaman: 1 } },
  frostpeak: { biome: 'snow', monsters: { gloom_wolf: 1 } },
  maw: { biome: 'volcano', monsters: { gloom_shaman: 2, gloom_wolf: 2 } },
};
/** V9 room arena tint per page (optional, for the room scene): warm ink-wash sepia / night blue / cold white-blue. */
export const VOL_TINT = { 2: 'rgba(120,90,60,0.12)', 3: 'rgba(20,40,90,0.18)', 4: 'rgba(200,220,255,0.10)' };
const VR = (vol, biome, monsters) => ({ biome, monsters, tint: VOL_TINT[vol] });
Object.assign(LOCATION_ROOMS, {
  // Volume 2 (existing biomes + the V9 story monsters, docs/STORY_V9.md §3.1)
  greenwater: VR(2, 'mire', { ink_spearman: 2, straw_hat_rebel: 2 }),
  bamboo: VR(2, 'forest', { paper_tiger: 2, lantern_ghost: 1 }),
  peach: VR(2, 'forest', { lantern_ghost: 2, ink_crow: 1 }),
  sleeping_hill: VR(2, 'forest', { paper_tiger: 2, lantern_ghost: 2 }),
  jade_mine: VR(2, 'crystal', { jade_lion_pup: 3, ink_crow: 1 }),
  long_bridge: VR(2, 'sky', { ink_spearman: 2, ink_crossbow: 2 }),
  jade_gate: VR(2, 'castle', { ink_spearman: 3, ink_crossbow: 2, jade_lion_pup: 1 }),
  tiger_pass: VR(2, 'castle', { ink_spearman: 2, paper_tiger: 2, jade_lion_pup: 1 }),
  endless_field: VR(2, 'rift', { ink_spearman: 3, ink_crossbow: 2, ink_crow: 2 }),
  cloud_pagoda: VR(2, 'sky', { lantern_ghost: 3, ink_crow: 2 }),
  inkstone_palace: VR(2, 'rift', { ink_spearman: 2, ink_crossbow: 2, jade_lion_pup: 2 }),
  red_cliffs: VR(2, 'volcano', { ink_crossbow: 2, lantern_ghost: 2, ink_crow: 2 }),
  // Volume 3 (§4.1)
  driftwood_port: VR(3, 'desert', { drowned_deckhand: 2, storm_gull: 2 }),
  shellby: VR(3, 'forest', { storm_gull: 2, puffer_bomb: 2 }),
  coral_lagoon: VR(3, 'mire', { puffer_bomb: 2, sky_jelly: 2 }),
  sea_cave: VR(3, 'crystal', { cannon_crab: 2, sky_angler: 2 }),
  lighthouse: VR(3, 'sky', { storm_gull: 2, sky_jelly: 2 }),
  cannon_isle: VR(3, 'volcano', { cannon_crab: 3, puffer_bomb: 1 }),
  wreck_graveyard: VR(3, 'desert', { drowned_deckhand: 3, ink_shark: 1 }),
  siren_rock: VR(3, 'mire', { sky_jelly: 2, ink_shark: 2 }),
  cloud_isles: VR(3, 'sky', { storm_gull: 2, sky_jelly: 2, sky_angler: 1 }),
  kraken_trench: VR(3, 'rift', { ink_shark: 3, sky_angler: 2 }),
  storm_eye: VR(3, 'rift', { drowned_deckhand: 3, sky_jelly: 2 }),
  // Volume 4 (§5.1)
  reading_room: VR(4, 'castle', { inkling: 2, tin_soldier: 2 }),
  margins: VR(4, 'sky', { frost_moth: 3, ink_blot: 1 }),
  paper_snow: VR(4, 'snow', { frost_moth: 2, bookworm: 2 }),
  forgotten_ward: VR(4, 'snow', { ink_blot: 2, inkling: 2 }),
  bindery: VR(4, 'volcano', { tin_soldier: 3, encyclopedia: 1 }),
  index: VR(4, 'castle', { encyclopedia: 2, bookworm: 2 }),
  clock_tower: VR(4, 'castle', { tin_soldier: 3, inkling: 2 }),
  star_dome: VR(4, 'sky', { frost_moth: 3, frost_scribe: 2 }),
  hush_belfry: VR(4, 'snow', { frost_moth: 3, frost_scribe: 2 }),
  ink_falls: VR(4, 'rift', { ink_blot: 3, inkling: 3 }),
  ink_well: VR(4, 'rift', { ink_blot: 3, inkling: 2, encyclopedia: 1 }),
});
/**
 * V9 story-only monsters (docs/STORY_V9.md §9, Appendix B): id -> {vol, kind: 'normal'|'elite'|'boss'|'minion'}. They are
 * registered at run time into ALL_ENEMIES (never ENEMIES) by game/explore_monsters_v9.js (work package L4); this index lets
 * the data tests check every room / pool / boss id before the registrar exists (tools/story_v9_test.mjs).
 */
export const V9_MONSTERS = {};
for (const [vol, kind, ids] of [
  [2, 'normal', 'ink_spearman ink_crossbow paper_tiger lantern_ghost straw_hat_rebel jade_lion_pup ink_crow'], [2, 'elite', 'jade_lion hollow_general peerless_rider'], [2, 'boss', 'dong_mo mojiao'],
  [3, 'normal', 'storm_gull drowned_deckhand cannon_crab puffer_bomb ink_shark sky_jelly sky_angler'], [3, 'elite', 'figurehead bosun_barnacle coral_colossus'], [3, 'boss', 'old_inkjaw captain_neverdawn'],
  [4, 'normal', 'frost_moth inkling bookworm tin_soldier frost_scribe encyclopedia ink_blot'], [4, 'elite', 'bookend_golem shelf_troll red_ink_reaper'], [4, 'boss', 'hush_owl quillan_unending'],
  [4, 'minion', 'ink_blotlet ink_pot'],
]) for (const id of ids.split(' ')) V9_MONSTERS[id] = { vol, kind };
/** Volume 1 places only (the Vol 1 map / routes / fog / tests use it; Vol 2-4 places: ALL_LOCATION_ORDER, locsOfVol). */
export const LOCATION_ORDER = Object.keys(LOCATIONS).filter((id) => LOCATIONS[id].vol === 1);
/** Unlocked from the start (the camp's neighbours). The rest is fog until a neighbour is scouted. (Volume 1 page.) */
export const START_UNLOCKED = LOCATION_ORDER.filter((id) => LOCATIONS[id].links.includes(CAMP_ID));   // the dungeons stay in the fog until explored (user 2026-10-30: "ปิดหมอกไว้เลย ทำตามการสำรวจไปจนเปิด ค่อยเจอ")

// ------------------------------------------------------------------ V9: map pages (docs/STORY_V9.md §11a)
/** One painted map per volume = one page of the Atlas of Arcadus. camp = that page's camp pin (fractions); ribbon = the
 *  bookmark tab colour; seal = the volume's first beat (null = open from the start). A page stays sealed until the previous
 *  volume's finale (c4_dawn / v2_oath / v3_dawn, objective {volume: v}) has been reached and its scene watched (§11a). */
export const MAPS = {
  // (2026-10-30, user: "แผนที่สำรวจ ใช้ตัวเดียวกับ story"): page 1 = the Jizhou story map (bg/region_ji, drawn at `fit`), new pins
  1: { vol: 1, title: 'Sakura Land', book: 'Sakura Land', art: 'bg/region_ji', fit: { x: -230, y: 0, w: 1919, h: 1080 }, camp: { x: 0.462, y: 0.775 }, ribbon: '#5cc84a', seal: null },
  2: { vol: 2, title: 'The Three Kingdoms', book: 'Book II', art: 'bg/expedition_map_v2', camp: { x: 0.40, y: 0.86 }, ribbon: '#d04a3a', seal: 'v2_tear' },
  3: { vol: 3, title: 'The Neverdawn Sea', book: 'Book III', art: 'bg/expedition_map_v3', camp: { x: 0.30, y: 0.86 }, ribbon: '#2aa8a0', seal: 'v3_parrot' },
  4: { vol: 4, title: 'The Great Library', book: 'Book IV', art: 'bg/expedition_map_v4', camp: { x: 0.42, y: 0.88 }, ribbon: '#3a4aa8', seal: 'v4_letter' },
};
export const MAP_ORDER = [1];   // Books II-IV (their stories + bosses) are out for now (user 2026-10-30: "เนื้อเรื่องและบอสทั้ง 4 เอาออกก่อนทั้งหมด")
/** Every place of every page (Vol 1 first, in page order). */
export const ALL_LOCATION_ORDER = Object.keys(LOCATIONS).sort((a, b) => LOCATIONS[a].vol - LOCATIONS[b].vol);
/** Volume (map page) of a place; unknown ids / the camp -> 1. */
export const volOf = (locId) => (LOCATIONS[locId] && LOCATIONS[locId].vol) || 1;
/** Places of one page, in data order. */
export const locsOfVol = (v) => ALL_LOCATION_ORDER.filter((id) => volOf(id) === v);
/** Unlocked from the start of each page = that page's camp neighbours (START_UNLOCKED_BY_VOL[1] = START_UNLOCKED). */
export const START_UNLOCKED_BY_VOL = Object.fromEntries(MAP_ORDER.map((v) => [v, locsOfVol(v).filter((id) => LOCATIONS[id].links.includes(CAMP_ID))]));

/** Monsters met on the road: power multiplier vs the location's recommended power and spoils. */
export const FOES = {
  slimes: { name: 'a wobbly slime gang', pow: 0.75, loot: [['slime_gel', 3], ['slime_core', 2]] },
  bear: { name: 'a grumpy honey bear', pow: 0.95, loot: [['leather', 3], ['honeycomb', 2]] },
  wolves: { name: 'a pack of grey wolves', pow: 0.9, loot: [['wolf_pelt', 3], ['monster_fang', 2]] },
  spiders: { name: 'giant cave spiders', pow: 0.9, loot: [['spider_silk', 3], ['venom_sac', 2]] },
  golem: { name: 'a sleepy rock golem', pow: 1, loot: [['iron_ore', 3], ['crystal_shard', 2]] },
  skeletons: { name: 'rattling skeleton guards', pow: 0.9, loot: [['bone', 3], ['skull_fragment', 2]] },
  mimic: { name: 'a hungry mimic chest', pow: 1.05, loot: [['gold_dust', 2], ['ancient_bone', 1]], gold: 1.5 },
  goblins: { name: 'a goblin war band', pow: 0.95, loot: [['leather_strap', 3], ['monster_fang', 2]] },
  ogre: { name: 'a big hungry ogre', pow: 1.1, loot: [['troll_hide', 3], ['beast_horn', 2]] },
  shadow: { name: 'a shadow beast', pow: 1.05, loot: [['shadow_dust', 3], ['ghost_essence', 1]] },
  crabs: { name: 'giant angry crabs', pow: 0.8, loot: [['seashell', 3], ['coral', 2]] },
  pirates: { name: 'ghost pirates', pow: 1, loot: [['ghost_essence', 1], ['silk_thread', 2]], gold: 1.4 },
  imps: { name: 'cackling fire imps', pow: 0.95, loot: [['coal', 3], ['obsidian_chunk', 2]] },
  drake: { name: 'a young lava drake', pow: 1.1, loot: [['magma_core', 2], ['dragon_scale', 1]] },
  yeti: { name: 'a frosty yeti', pow: 1.05, loot: [['wolf_pelt', 2], ['frost_crystal', 2]] },
  wisps: { name: 'restless wisps', pow: 0.8, loot: [['glow_moss', 3], ['moon_stone', 1]] },
  bandits: { name: 'the pie bandits', pow: 0.8, loot: [['cloth', 3], ['leather', 2]] },
  dragon: { name: 'the ancient Ember Dragon', pow: 1.35, loot: [['dragon_scale', 2], ['phoenix_ash', 1]], gold: 2.5 },
  // Explore v2 gloom foes (story battle foes: data/explore_story.js STORY_FOES)
  bramble_boars: { name: 'a herd of bramble boars', pow: 0.9, loot: [['leather', 3], ['herb', 2]] },
  gloom_pack: { name: 'gloom-touched wolves', pow: 0.95, loot: [['wolf_pelt', 3], ['shadow_dust', 1]] },
  // V9 trip foes of Volumes 2-4 (docs/STORY_V9.md §3.1 / §4.1 / §5.1; vol = their page; room monsters: V9_FOE_ROOMS)
  ink_soldiers: { name: 'an ink soldier patrol', pow: 0.95, loot: [['parchment', 3], ['shadow_dust', 1]], vol: 2 },
  paper_tigers: { name: 'a pride of paper tigers', pow: 1, loot: [['parchment', 3], ['bamboo', 2]], vol: 2 },
  lantern_ghosts: { name: 'drifting lantern ghosts', pow: 0.85, loot: [['glow_moss', 3], ['ghost_essence', 1]], vol: 2 },
  scarf_rebels: { name: 'the straw-hat rebels', pow: 0.9, loot: [['cloth', 3], ['leather_strap', 2]], gold: 1.3, vol: 2 },
  jade_lions: { name: 'jade guardian lions', pow: 1.05, loot: [['crystal_shard', 3], ['emerald_shard', 1]], vol: 2 },
  ink_crows: { name: 'a flock of ink crows', pow: 0.85, loot: [['monster_fang', 2], ['shadow_dust', 1]], vol: 2 },
  storm_gulls: { name: 'a gang of hat-stealing storm gulls', pow: 0.85, loot: [['seashell', 3], ['storm_feather', 1]], vol: 3 },
  drowned_crew: { name: 'the drowned crew', pow: 1, loot: [['silk_thread', 3], ['ghost_essence', 1]], gold: 1.3, vol: 3 },
  cannon_crabs: { name: 'a squad of cannon crabs', pow: 0.95, loot: [['coal', 3], ['sea_glass', 2]], vol: 3 },
  puffer_school: { name: 'a school of puffer bombs', pow: 0.9, loot: [['sea_glass', 3], ['venom_sac', 1]], vol: 3 },
  ink_sharks: { name: 'ink sharks circling the shallows', pow: 1.05, loot: [['monster_fang', 3], ['kraken_ink', 1]], vol: 3 },
  sky_jellies: { name: 'a bloom of sky jellyfish', pow: 0.9, loot: [['glow_moss', 3], ['storm_feather', 1]], vol: 3 },
  sky_anglers: { name: 'lantern anglerfish', pow: 1, loot: [['glow_moss', 2], ['pearl', 1]], vol: 3 },
  frost_moths: { name: 'a cloud of frost moths', pow: 0.85, loot: [['paper_scrap', 4], ['frost_crystal', 1]], vol: 4 },
  inklings: { name: 'a gang of inklings', pow: 0.95, loot: [['shadow_dust', 2], ['magic_ink', 1]], vol: 4 },
  bookworms: { name: 'a hungry bookworm', pow: 1, loot: [['paper_scrap', 4], ['torn_page', 1]], vol: 4 },
  tin_soldiers: { name: 'a tin soldier platoon', pow: 1, loot: [['iron_ingot', 2], ['silver_ore', 2]], vol: 4 },
  frost_scribes: { name: 'a pair of frost scribes', pow: 0.95, loot: [['frost_crystal', 2], ['magic_ink', 1]], vol: 4 },
  encyclopedias: { name: 'an armoured encyclopedia', pow: 1.1, loot: [['leather', 3], ['ancient_rune', 1]], vol: 4 },
  ink_blots: { name: 'creeping ink blots', pow: 0.9, loot: [['slime_gel', 3], ['shadow_dust', 1]], vol: 4 },
};
/** V9: featured room monsters of the Vol 2-4 trip foes (for game/explore_battle.js FOE_ROOMS: Object.assign them there). */
export const V9_FOE_ROOMS = {
  ink_soldiers: { pool: { ink_spearman: 3, ink_crossbow: 2 } }, paper_tigers: { pool: { paper_tiger: 4 } }, lantern_ghosts: { pool: { lantern_ghost: 4 } },
  scarf_rebels: { pool: { straw_hat_rebel: 3, ink_spearman: 1 } }, jade_lions: { pool: { jade_lion_pup: 3 }, elite: 'jade_lion' }, ink_crows: { pool: { ink_crow: 5 } },
  storm_gulls: { pool: { storm_gull: 4 } }, drowned_crew: { pool: { drowned_deckhand: 3, storm_gull: 1 } }, cannon_crabs: { pool: { cannon_crab: 4 } },
  puffer_school: { pool: { puffer_bomb: 3, cannon_crab: 1 } }, ink_sharks: { pool: { ink_shark: 3 } }, sky_jellies: { pool: { sky_jelly: 4 } },
  sky_anglers: { pool: { sky_angler: 3, sky_jelly: 1 }, elite: 'coral_colossus' },
  frost_moths: { pool: { frost_moth: 5 } }, inklings: { pool: { inkling: 4, ink_blot: 1 } }, bookworms: { pool: { bookworm: 3 } },
  tin_soldiers: { pool: { tin_soldier: 4 } }, frost_scribes: { pool: { frost_scribe: 3, frost_moth: 2 } },
  encyclopedias: { pool: { encyclopedia: 2, bookworm: 1 }, elite: 'bookend_golem' }, ink_blots: { pool: { ink_blot: 4 } },
};

/**
 * NPC encounters: intro + 3 choices (stance cautious / balanced / greedy picks choice 0 / 1 / 2).
 * A choice: {label, ok: effect, fail?: effect, chance? (success, + party LUK bonus), fight? (foe id: a battle decides)}.
 * effect: {line, gold:[a,b], items:[[id, a, b]] (all), oneOf:[[id, a, b]] (one of them), loc: n (n of the location's
 *          materials), exp: n (each hero), heal, hurt, injure (chance per hero), moon:[a,b], star: n, pick:[ids] (one
 *          random consumable), gear: rarity}
 * Every encounter id is a townsfolk NPC (data/explore_npcs.js, bonds) except `villager: true` ones (V9): anonymous
 * villagers who need a hand, met like any encounter but with no bond behind them (meetNpc ignores unknown ids).
 */
export const NPCS = {
  merchant: {
    name: 'Pell the merchant', intro: 'A lost merchant waves from his wobbly cart: "Friends! Which way to town?"',
    choices: [
      { label: 'Point him home.', ok: { line: 'He tips his hat and pays {n} Gold Tokens for the help.', gold: [20, 45] } },
      { label: 'Trade supplies with him.', ok: { line: 'A fair trade! The party gets {item}.', pick: ['rice_ball', 'stamina_cookie', 'tea_cup', 'exp_scroll_small', 'dumpling'] } },
      { label: 'Haggle like a pirate.', chance: 0.55, ok: { line: 'Pell gives up and sells his lucky goods cheap: {n} Gold Tokens of profit!', gold: [90, 180] }, fail: { line: 'Pell is offended and rattles away. Nothing gained.' } },
    ],
  },
  pup: {
    name: 'a wolf pup', intro: 'A hungry wolf pup sniffs at the party\'s bags.',
    choices: [
      { label: 'Back away slowly.', ok: { line: 'The pup loses interest. Safe and sound.', exp: 15 } },
      { label: 'Share a snack.', ok: { line: 'The pup wags its tail and leads them to {n} {item}.', items: [['herb', 3, 6]] } },
      { label: 'Follow it to its den.', chance: 0.5, ok: { line: 'The den is empty! Old bones and {n} {item} inside.', items: [['wolf_pelt', 2, 4]] }, fail: { line: 'Mama wolf is home. RUN! {hero} gets nipped.', hurt: 0.25, injure: 0.35 } },
    ],
  },
  hermit: {
    name: 'Old Hob', intro: 'An old hermit sits on a rock: "Want to hear a story, young ones?"',
    choices: [
      { label: 'Listen politely.', ok: { line: 'A long story about turnips. Strangely wise. +{n} EXP each.', exp: 30 } },
      { label: 'Help chop his firewood.', ok: { line: 'He thanks them with {n} {item}.', items: [['wood', 4, 8]], exp: 15 } },
      { label: 'Ask for his greatest secret.', chance: 0.45, ok: { line: 'He whispers a secret and hands over {n} {item}!', items: [['star_shard', 2, 3]] }, fail: { line: 'He bonks {hero} with his cane. "Too nosy!"', hurt: 0.12 } },
    ],
  },
  fortune: {
    name: 'Madame Mist', intro: 'A fortune teller with a crystal ball appears out of the fog.',
    choices: [
      { label: 'Politely decline.', ok: { line: 'She smiles: "Wise choice." The fog clears and the party feels rested.', heal: 0.2 } },
      { label: 'Ask about the road ahead.', ok: { line: 'She points the way to a hidden cache: {n} Gold Tokens.', gold: [50, 110] } },
      { label: 'Peek into the crystal ball.', chance: 0.35, ok: { line: 'The ball flashes. A Star Token falls out of it!', star: 1 }, fail: { line: 'The ball shows something spooky. Everyone shivers.', hurt: 0.2 } },
    ],
  },
  elder: {
    name: 'the village elder', intro: 'The village elder needs help: "Bandits keep stealing our pies!"',
    choices: [
      { label: 'Mend the village fence.', ok: { line: 'The fence is fixed. Payment: {n} Gold Tokens and a warm pie.', gold: [25, 50], items: [['apple_pie', 1, 1]] } },
      { label: 'Guard the bakery tonight.', ok: { line: 'No bandits came, but the baker pays well: {n} Gold Tokens.', gold: [60, 110] } },
      { label: 'Raid the bandit hideout!', fight: 'bandits', ok: { line: 'The pies are saved! The elder gives {item} as a reward.', gear: 'rare' }, fail: { line: 'The bandits were ready. The party flees, covered in pie.', hurt: 0.3 } },
    ],
  },
  goblin: {
    name: 'Snik the peddler', intro: 'A goblin peddler grins: "Shiny things! Cheap! Mostly not stolen!"',
    choices: [
      { label: 'Buy a snack.', ok: { line: 'A slightly squashed {item}. Still tasty.', pick: ['rice_ball', 'dumpling', 'cake_slice'] } },
      { label: 'Swap junk for a key.', ok: { line: 'The party trades old buttons for a {item}.', pick: ['key_bronze'] } },
      { label: 'Challenge him to a riddle game.', chance: 0.5, ok: { line: 'The goblin loses and pays up: {item}!', pick: ['gold_pouch'] }, fail: { line: 'The goblin wins and runs off giggling. The party feels very silly.' } },
    ],
  },
  fisher: {
    name: 'Marlo the fisher', intro: 'A stranded fisher waves: "Help! My boat is stuck on the sand!"',
    choices: [
      { label: 'Push the boat free.', ok: { line: 'Splash! The grateful fisher gives {n} {item}.', items: [['seashell', 3, 6]] } },
      { label: 'Go fishing together.', ok: { line: 'A great catch, and inside one fish: {n} {item}!', items: [['pearl', 1, 1]] } },
      { label: 'Dive for the sunken chest.', chance: 0.5, ok: { line: 'Bubbles... then {hero} bursts up holding a chest: {n} Gold Tokens!', gold: [120, 220], items: [['coral', 1, 3]] }, fail: { line: 'A crab grabs {hero}\'s nose! Ouch.', hurt: 0.15, injure: 0.2 } },
    ],
  },
  spirit: {
    name: 'a moon spirit', intro: 'A gentle glowing spirit floats above the path.',
    choices: [
      { label: 'Bow and say a prayer.', ok: { line: 'The spirit hums happily: +{n} Silver Tokens.', moon: [3, 6] } },
      { label: 'Offer it some herbs.', ok: { line: 'The spirit glows brighter and heals the whole party.', heal: 1, moon: [1, 3] } },
      { label: 'Touch its shining orb.', chance: 0.4, ok: { line: 'A wish granted! A Star Token appears.', star: 1 }, fail: { line: 'Zap! Everyone\'s hair stands on end.', hurt: 0.25 } },
    ],
  },
  rivals: {
    name: 'the Rusty Swords', intro: 'A rival adventurer party blocks the road: "This treasure is OURS!"',
    choices: [
      { label: 'Share the campfire instead.', ok: { line: 'They become friends and swap stories. +{n} EXP each.', exp: 40 } },
      { label: 'Friendly sparring match.', fight: 'rivals', ok: { line: 'The party wins the spar and the bet: {n} Gold Tokens.', gold: [60, 120], exp: 20 }, fail: { line: 'The rivals win this time. "Next time!" shouts {hero}.', hurt: 0.15 } },
      { label: 'Race them to the treasure!', chance: 0.5, ok: { line: '{hero} gets there first: {item}!', pick: ['wooden_box', 'wooden_box', 'silver_box'] }, fail: { line: '{hero} trips into a bush. The rivals laugh and take the treasure.' } },
    ],
  },
  dwarf: {
    name: 'Grumbo the dwarf', intro: 'A grumpy dwarf miner blocks the tunnel: "Mind yer heads!"',
    choices: [
      { label: 'Ask for directions.', ok: { line: 'He grumbles but shows a safe tunnel. +{n} EXP each.', exp: 25, heal: 0.1 } },
      { label: 'Lend him a hand.', ok: { line: 'Hard work pays: he shares {n} {item}.', loc: 4 } },
      { label: 'Take the deep, dark tunnel.', chance: 0.55, ok: { line: 'Jackpot! A glittering vein: {n} {item}!', oneOf: [['sapphire_shard', 1, 3], ['ruby_shard', 1, 3], ['gold_ore', 1, 3]] }, fail: { line: 'Cave-in! The party digs itself out, coughing.', hurt: 0.3, injure: 0.3 } },
    ],
  },
  // V9 villagers (villager: true = an anonymous villager to help: no townsfolk NPC / bond behind it)
  scarecrow: {
    name: 'a worried farmer', villager: true,
    intro: 'A farmer runs up, out of breath: "The Gloom smudged my scarecrow purple, and now it chases ME instead of the crows!"',
    choices: [
      { label: 'Shoo the crows away yourselves.', ok: { line: 'Arms flapping, the party guards the field all morning. The farmer pays {n} Gold Tokens.', gold: [25, 50] } },
      { label: 'Scrub the purple off the scarecrow.', ok: { line: 'One bucket and a lot of scrubbing later, the scarecrow chases crows again. The farmer gives {n} {item}.', items: [['cloth', 2, 4]] } },
      { label: 'Wrestle the scarecrow down!', chance: 0.5, ok: { line: '{hero} tackles the scarecrow into a haystack! Out falls a hidden pouch: {n} Gold Tokens.', gold: [80, 160] }, fail: { line: 'The scarecrow wins. {hero} spends the afternoon picking straw out of their ears.', hurt: 0.15 } },
    ],
  },
  lostkid: {
    name: 'a lost child', villager: true,
    intro: 'A little girl sniffles under a tree: "I followed a butterfly, and now I cannot find my village!"',
    choices: [
      { label: 'Walk her home the safe way.', ok: { line: 'Her whole family runs out to hug the party. +{n} EXP each.', exp: 30, heal: 0.1 } },
      { label: 'Turn the trip home into a game.', ok: { line: 'They play "spot the mushroom" all the way home. Her grandma gives the party {item}.', pick: ['apple_pie', 'cake_slice', 'rice_ball'] } },
      { label: 'Take the shortcut through the brambles.', chance: 0.5, ok: { line: 'The shortcut works! On the way, she points out {n} {item} for the party.', items: [['honeycomb', 1, 3]] }, fail: { line: 'Thorns everywhere! {hero} carries her through and gets scratched all over.', hurt: 0.2, injure: 0.15 } },
    ],
  },
  well: {
    name: 'the village well', villager: true,
    intro: 'Villagers crowd around the old well: "Something down there keeps throwing our buckets back up!"',
    choices: [
      { label: 'Fix the rope and pulley.', ok: { line: 'Fresh rope, an oiled pulley and very happy villagers. They pay {n} Gold Tokens.', gold: [20, 45] } },
      { label: 'Lower a lantern and take a look.', ok: { line: 'Down below lives a lonely slime who only wanted to play catch. It gives {n} {item} as thanks.', items: [['slime_gel', 2, 4]] } },
      { label: 'Climb all the way down.', chance: 0.5, ok: { line: 'A forgotten wishing-well hoard! {n} Gold Tokens of old wishes.', gold: [90, 170] }, fail: { line: 'Splash! {hero} falls in and climbs out smelling of frog.', hurt: 0.1 } },
    ],
  },
  bridge: {
    name: 'a stranded cart driver', villager: true,
    intro: 'A storm washed the village bridge away. An apple cart is stuck on the far bank, and its driver looks very sad.',
    choices: [
      { label: 'Carry the apples across, basket by basket.', ok: { line: 'It takes all afternoon, but every apple crosses the river. The driver gives the party {item}.', pick: ['apple_pie'] } },
      { label: 'Build a new bridge together.', ok: { line: 'Hammers, rope and teamwork: a brand-new bridge! The village pays {n} Gold Tokens.', gold: [50, 100], exp: 10 } },
      { label: 'Swing across on a vine!', chance: 0.5, ok: { line: '{hero} swings across like the hero of a storybook and finds {n} {item} on the far bank.', items: [['oak_plank', 2, 4]] }, fail: { line: '{hero} lets go too early. Splash! The villagers politely pretend not to see.', hurt: 0.1 } },
    ],
  },
  lighthouse: {
    name: 'the lighthouse keeper', villager: true,
    intro: 'The lighthouse keeper waves frantically: "My lamp went out, and the fishing boats are still at sea!"',
    choices: [
      { label: 'Line the pier with lanterns.', ok: { line: 'Lantern by lantern, the pier glows and every boat finds its way home. +{n} EXP each.', exp: 25 } },
      { label: 'Climb up and fix the lamp.', ok: { line: 'Click, whoosh, LIGHT! The grateful keeper gives {n} {item}.', items: [['sand_glass', 2, 3]] } },
      { label: 'Row out and guide the boats in.', chance: 0.55, ok: { line: 'The party guides every boat home. The happy captains toss them {n} Gold Tokens.', gold: [80, 150] }, fail: { line: 'A big wave flips the rowboat. {hero} swims back, very wet and very grumpy.', hurt: 0.15, injure: 0.1 } },
    ],
  },
};
/** Pseudo foe of the "Friendly sparring match" (rivals). */
FOES.rivals = { name: 'the Rusty Swords', pow: 0.85, loot: [] };

/**
 * Story-line templates per event (variants picked by the seeded RNG). Every string needs Thai (th_expedition.js).
 * Named *_LINES so tools/speechcheck.mjs --static checks them too.
 */
export const EXP_LINES = {
  depart: ['The party sets off for {place}. {hero} leads the way, humming.', '{hero} checks the map twice. Off to {place}!', 'Boots laced, snacks packed. {hero} waves goodbye to the camp.',
    '{hero} tucks a bookmark into the map and points: "To {place}!"',
    'The party marches out of camp singing. {hero2} forgets the words by verse two.',
    '{hero} checks the snacks, then the weapons, then the snacks again. Off to {place}!',
    'Margaret waves her spyglass as the party heads for {place}.',
    'A fresh page of the adventure begins. Destination: {place}.',
    '{hero} and {hero2} argue about the shortest road to {place}. They take the longest.',
    'Neko slips a fish cracker into {hero}\'s bag "for luck". The party sets off for {place}.'],
  mine: ['{hero} swings a pickaxe: clang, clang, CLANG! {n} {item} dug out.', 'A shiny vein in the rock! The party mines {n} {item}.', '{hero} finds {n} {item} in an old mine cart. Lucky!',
    '{hero} taps the rock and listens. "This one sounds rich." {n} {item}!',
    'Dust, sweat and one very loud CLANG: {n} {item}.',
    'A sleepy bat points a wing at a glittering wall. {n} {item} mined!',
    '{hero} follows an old miner\'s chalk arrows straight to {n} {item}.',
    'The tunnel walls sparkle like ink on a fresh page. The party digs out {n} {item}.',
    '{hero} hums a mining song in rhythm with the pickaxe: {n} {item}.'],
  mineTool: ['{hero} digs with the Miner\'s Pickaxe. {n} {item}, twice as fast!', 'The trusty pickaxe bites deep: {n} {item}!',
    'The Miner\'s Pickaxe glows a little. {hero} digs {n} {item} in no time!',
    '{hero} spins the pickaxe like a hero on a book cover. {n} {item}!',
    'Clink, clink, CRACK! The good pickaxe splits a boulder: {n} {item}.',
    'With a proper pickaxe, even {hero} looks like a dwarf. {n} {item} dug out.',
    'The pickaxe finds a seam the party would have missed: {n} {item}.',
    '{hero} thanks the pickaxe out loud. It has earned it: {n} {item}.'],
  gather: ['{hero} gathers {n} {item} under the tall trees.', 'The forest is generous today: {n} {item}.', '{hero} climbs a tree and comes down with {n} {item}.',
    'A friendly squirrel shows {hero} its secret stash: {n} {item}.',
    '{hero} fills every pocket with {n} {item}. Then a hat. Then a boot.',
    'The leaves rustle like turning pages. Under them: {n} {item}.',
    'The party follows a trail of bees and finds {n} {item}.',
    '{hero} picks {n} {item} and only sneezes twice.',
    'A mossy log hides {n} {item}. {hero} says thank you to the log.'],
  relic: ['{hero} brushes dust off old stones and finds {n} {item}.', 'A hidden room behind a cracked wall! Inside: {n} {item}.', '{hero} reads strange runes out loud. Nothing explodes. {n} {item} found.',
    'An old mural shows heroes from a forgotten book. Behind it: {n} {item}.',
    '{hero} solves a stone puzzle by pure luck. A drawer slides open: {n} {item}.',
    'A purple smudge of Gloom covers an old carving. {hero} wipes it clean and finds {n} {item}.',
    'The party politely asks a sleeping statue to move. It does! {n} {item}.',
    '{hero} reads the ancient warning sign very carefully. Then finds {n} {item} anyway.',
    'Dusty shelves full of stone books! Tucked between them: {n} {item}.'],
  coast: ['{hero} combs the beach and fills a pouch with {n} {item}.', 'The tide goes out and leaves {n} {item} on the sand.',
    '{hero} builds a sandcastle and digs up {n} {item} by accident.',
    'A crab trades {n} {item} for one shiny button. Fair deal.',
    'The waves whisper old sea stories and wash up {n} {item}.',
    '{hero} wades into the shallows and comes back with {n} {item} and one confused fish.',
    'Seagulls fight over a sandwich while the party quietly collects {n} {item}.',
    'Footprints of a pirate from another book lead to {n} {item}.'],
  village: ['The villagers share their harvest: {n} {item}.', '{hero} helps fix a roof. The grateful family gives {n} {item}.', 'Market day! {hero} trades stories for {n} {item}.',
    '{hero} helps an old lady carry her shopping. She insists on giving {n} {item}.',
    'The village kids ask {hero} for a hero story. They pay in {n} {item}.',
    'The party helps catch a runaway goat. The farmer gives {n} {item}.',
    '{hero} judges the village pie contest. Everyone wins. The party gets {n} {item}.',
    'The town scribe asks the party to retell their adventure for her book. Payment: {n} {item}.',
    '{hero} fixes a squeaky windmill. The miller is so happy he gives {n} {item}.'],
  shrine: ['The party prays at the shrine. The moon answers: +{n} Silver Tokens.', '{hero} lights a candle. Silver light falls like snow: +{n} Silver Tokens.',
    '{hero} rings the shrine bell softly. The echo turns silver: +{n} Silver Tokens.',
    'The party sweeps the shrine steps clean. The moon notices: +{n} Silver Tokens.',
    '{hero} leaves a rice ball as an offering. Something giggles: +{n} Silver Tokens.',
    'A paper crane flutters off the altar and lands in {hero}\'s hands: +{n} Silver Tokens.',
    'The shrine\'s old prayer book glows where a page was torn out: +{n} Silver Tokens.',
    'Everyone makes a polite wish. Most of them are about snacks. +{n} Silver Tokens.'],
  gold: ['{hero} trips over a buried pouch: {n} Gold Tokens!', 'Coins in an old boot! {n} Gold Tokens.',
    'A squirrel drops a coin pouch on {hero}\'s head: {n} Gold Tokens!',
    'An abandoned book uses Gold Tokens as bookmarks! {hero} collects {n} of them.',
    'Under a loose floorboard: {n} Gold Tokens and a note saying "for emergencies".',
    '{hero} wins a coin-toss contest against a goblin: {n} Gold Tokens!',
    'A wishing fountain overflows. The party scoops out {n} Gold Tokens and makes a wish too.',
    'Something jingles inside a hollow tree: {n} Gold Tokens!'],
  chest: ['A treasure chest! {hero} opens it carefully: {item}.', '{hero} spots something shiny in the bushes: {item}.',
    'A chest with a "Do Not Open" sign! {hero} opens it: {item}.',
    '{hero} knocks politely on a chest. It is not a mimic. Inside: {item}.',
    'A dusty chest with the crest of an old storybook kingdom: {item}.',
    'The party finds a chest stuck up a tree. {hero} climbs up: {item}!',
    'A chest half-buried in sand, with a map that leads... right here. Inside: {item}.',
    'Behind a waterfall, a little chest is waiting: {item}!'],
  battleWin: ['Ambush! {foe} jumps out, but {hero} strikes first. Victory!', 'The party fights {foe}. A tough battle, but they win!', '{hero} and {hero2} team up against {foe}. Easy win!',
    '{foe} charges! {hero} sidesteps and the party wins in a flash.',
    '{hero2} distracts {foe} with a silly dance while {hero} strikes. Victory!',
    'The party fights {foe} back to back. Not a scratch!',
    '{foe} tries a sneak attack, but {hero} saw it coming three pages ago. Win!',
    '{hero} shouts a battle cry so loud that {foe} trips over. Easy victory!',
    'A clean fight against {foe}. The party bows, then grabs the loot.'],
  battleClose: ['{foe} hits hard! The party wins, but only barely.',
    '{foe} nearly wins! {hero} lands the last hit just in time.',
    'A long, messy fight with {foe}. The party wins, panting.',
    '{hero} gets knocked into a bush, climbs out and finishes {foe}. Close one!',
    '{foe} fights like the villain of a very thick book. The party barely wins.',
    'Bandages, bruises and a victory over {foe}. Just barely.',
    '{hero2} pulls {hero} out of trouble at the last second. {foe} is beaten!'],
  battleLose: ['{foe} is too strong! The party is beaten and limps home.', 'Outnumbered by {foe}! {hero} shouts: "Retreat!"',
    '{foe} is having a very good day. The party is not. Back to camp!',
    '{hero} trips at the worst moment. {foe} chases the party away.',
    '{foe} wins this chapter. The party limps home to write a better one.',
    'The party fights bravely, but {foe} fights better. Home to heal!',
    '{hero} waves a white handkerchief. {foe} accepts. The party runs.',
    'Ouch! {foe} sends the party tumbling all the way down the hill.',
    '{hero2} yells "Plan B!" There is no plan B. {foe} wins.'],
  sneak: ['The party tiptoes past {foe}. Nobody saw anything.', '{hero} spots {foe} first. The party takes the long way around.',
    '{hero} whispers "shh" so loudly that everyone freezes. {foe} walks right past.',
    'The party hides behind a big rock until {foe} gets bored and leaves.',
    '{hero} throws a pebble the other way. {foe} falls for the oldest trick in the book.',
    'Everyone holds their breath. {foe} sniffs the air... and wanders off.',
    'The party disguises itself as a bush. {foe} is not impressed, but leaves anyway.',
    '{hero} spots {foe} snoring by the road. The party tiptoes past.'],
  injury: ['{hero} got hurt and needs some rest at camp.',
    '{hero} twisted an ankle and will rest at camp for a while.',
    '{hero} needs bandages, a blanket and a long nap at camp.',
    'Ouch. {hero} must sit out for a while and heal.',
    '{hero} limps home bravely. Rest first, heroics later.',
    '{hero} got a nasty bump and needs a few quiet hours by the campfire.',
    'Bruised but smiling, {hero} heads to the camp tent to recover.'],
  retreat: ['Too many bruises. Being careful, the party heads home early with everything they found.',
    '{hero} calls it: "Enough for today!" The party heads home with its finds.',
    'Better a short story than a sad one. The party turns back early.',
    'Bruised and tired, the party marks the page and heads home.',
    '{hero2} spots dark clouds ahead. The party wisely returns to camp.',
    '{hero} counts the bandages left: zero. Time to go home!',
    'The party retreats in good order, loot bags held tight.'],
  rest: ['The party camps under the stars. {hero} tells a scary story; {hero2} pretends not to be scared.', 'Lunch break! {hero} shares a sandwich. Everyone feels better.', '{hero} gets lost for a while, then finds the path again. Nobody mentions it.', 'A rainy night. The party huddles in a cave and plays cards. {hero} wins every round.',
    '{hero} reads a bedtime story out loud. Halfway through, everyone is asleep, including {hero}.',
    'The party stops by a stream. {hero2} tries to catch a fish with bare hands. The fish wins.',
    '{hero} and {hero2} trade snacks by the fire. Nobody gets the good one.',
    'A quiet afternoon nap under a big tree. Even {hero} stops talking.',
    'The party finds a lost page from a storybook and reads it together. It ends happily.',
    '{hero} teaches the party a campfire song. It is mostly humming.',
    'Tea break! {hero} brews something that smells like socks but tastes fine.'],
  star: ['A falling star lands nearby! {hero} picks up a Star Token, still warm.',
    'Something falls from the sky with a tiny "ping". {hero} catches a Star Token!',
    'A star slips off the night page and lands in {hero}\'s boot. A Star Token!',
    '{hero} wishes on a shooting star. It answers by landing nearby: a Star Token!',
    'A glowing pebble hums a little tune. It is a Star Token!',
    'The party follows a sparkle across the field and finds a Star Token in the grass.',
    'A sleepy owl drops a Star Token at {hero}\'s feet and flies away.'],
  treat: ['{hero} finds a {item}. Some pet back home will be very happy.',
    '{hero} finds a {item} and promises to save it for the pets.',
    'A {item}! {hero} sniffs it and decides it is definitely for pets.',
    'Under a bush: a {item}. A pet back home will do a happy dance.',
    '{hero} trades a joke with a squirrel for a {item}.',
    'Neko would pay good tokens for this {item}. {hero} keeps it for the pets anyway.',
    'A little bundle by the road holds a {item}. Lucky pets!'],
  gear: ['Hidden in the moss: {item}! {hero} cannot stop grinning.', 'An old adventurer\'s stash! Inside: {item}.',
    '{hero} pulls {item} out of an old suit of armour. It still shines!',
    'A knight from another story left {item} here. Finders keepers!',
    '{item} hangs on a branch like a forgotten coat. {hero} takes it home.',
    'Wrapped in oilcloth under a stone: {item}!',
    'A grateful ghost hands {hero} {item} and vanishes with a smile.',
    '{hero} trips over {item}. Best trip of the day.'],
  shard: ['Something twinkles in the dirt: {n} {item}.',
    'A sparkle under a leaf: {n} {item}!',
    '{hero} shakes a dusty old book and {n} {item} fall out.',
    'The ground glitters where a falling star once landed: {n} {item}.',
    'A magpie drops {n} {item} and squawks angrily.',
    '{n} {item} twinkle at the bottom of a puddle.',
    '{hero} finds {n} {item} stuck to a muddy boot. Not even their own boot.'],
  home: ['The party returns to camp, tired, dirty and happy. Spare finds sell for {n} Gold Tokens.', 'Home at last! {hero} sells the extra loot for {n} Gold Tokens and plans the next trip.',
    'Back at camp! {hero} tells the story three times, bigger each time. Spare finds sell for {n} Gold Tokens.',
    'The campfire never looked so good. Spare loot goes to the Market for {n} Gold Tokens.',
    '{hero} hugs the first tent in sight. The leftovers sell for {n} Gold Tokens.',
    'Home sweet camp! Margaret writes down every detail. Spare finds: {n} Gold Tokens.',
    'The party marches home like heroes from a storybook. Odds and ends sell for {n} Gold Tokens.',
    '{hero} and {hero2} race each other the last mile home. Extra loot: {n} Gold Tokens.'],
  homeBeaten: ['The party drags itself back to camp. Better luck next time!',
    'The party limps into camp. Hot soup and warm blankets fix almost everything.',
    '{hero} drops onto a bedroll and groans. Tomorrow is a new page.',
    'Muddy, bruised and grumpy, but home. Next time!',
    'Not every chapter ends well. The party rests and plans a rematch.',
    '{hero2} carries {hero} the last mile. That is what friends are for.',
    'The party sneaks back into camp, hoping nobody notices. Everybody notices.'],
  discover: ['From {place} the party spots new lands: {n} new places on the map!',
    'Climbing a hill near {place}, the party spots {n} new places on the map!',
    'The map grows! Beyond {place} lie {n} new places to explore.',
    'From the tallest tree at {place}, the party sees {n} new places.',
    'A friendly traveller near {place} draws {n} new places on the party\'s map.',
    'Past {place}, the fog lifts like a turning page: {n} new places revealed!',
    'The party\'s map gains {n} new places, thanks to the view from {place}.'],
  discover1: ['From {place} the party spots new land: a new place on the map!',
    'Climbing a hill near {place}, the party spots a new place on the map!',
    'The map grows! Beyond {place} lies a new place to explore.',
    'From the tallest tree at {place}, the party sees somewhere new.',
    'A friendly traveller near {place} draws a new place on the party\'s map.',
    'Past {place}, the fog lifts like a turning page: a new place revealed!',
    'A path past {place} leads somewhere nobody has mapped yet.'],
  // Explore v2: battles the player fights (game/explore_battle.js)
  ambush: ['Ambush! {foe} blocks the path. The party waits for your orders!', '{hero} spots {foe} ahead and raises a hand: "Commander, your call!"',
    '{foe} bursts out of the bushes! The party looks to you, Commander.',
    '{hero} raises a shield: "{foe}! Orders, Commander?"',
    'The road is blocked by {foe}. Nobody moves without your word.',
    '{hero2} whispers: "{foe}, dead ahead. What do we do?"',
    'A twig snaps. {foe} surrounds the party! Your call, Commander.',
    '{foe} wants a fight. The party waits for your signal.'],
  storyAmbush: ['This is it: {foe}! The party will not move without you.',
    'The moment the party trained for: {foe}! They wait for you.',
    '{foe} stands in the way, darker than a smudged page. Lead them, Commander!',
    '{hero} grips their weapon: "This is the big one. We go on your word."',
    'The story holds its breath. {foe} is here. Your orders?',
    'Every hero in the party turns to you. {foe} awaits.',
    '{hero2} nods at {hero}: "Not without the Commander." {foe} is waiting.'],
  fightWin: ['Under your command, {hero} and the party beat {foe}! A glorious victory.', 'You led the charge against {foe}, and the party cheered your name!',
    'Your orders were perfect. {foe} never stood a chance!',
    '{hero} follows your plan to the letter, and {foe} falls!',
    'Flanked, outsmarted and beaten: {foe} will remember your tactics.',
    'The party cheers: "Commander! Commander!" {foe} is defeated.',
    'You read {foe} like an open book. Victory!',
    '{hero2} grins at {hero}: "Did you see that plan?" {foe} is beaten!'],
  storyWin: ['{foe} falls! The party will be singing about this fight for weeks.',
    '{foe} is beaten! This page of the story is finally bright again.',
    'The Gloom around {foe} fades away. The party has written a happy ending!',
    '{hero} raises a fist. {foe} is down, and the whole camp will hear of it.',
    'Victory over {foe}! Somewhere, a smudged story gets its colours back.',
    'A legendary fight. {foe} falls, and {hero2} is already planning the song.',
    '{foe} is defeated! The Chronicle of Heroes glows a little brighter tonight.'],
  fightAuto: ['{hero} handles {foe} without orders. Messy, but it works.', 'The party fights {foe} on their own and wins, a little bruised.',
    'Without orders, {hero} just yells and charges. Somehow, {foe} loses.',
    'The party argues about tactics the whole fight, but still beats {foe}.',
    '{hero2} improvises a plan. It is a bad plan. It works on {foe} anyway.',
    'No Commander? No problem! Well, a few problems. {foe} is beaten.',
    '{foe} goes down after a long scuffle. The party wishes you had been there.',
    '{hero} beats {foe} the hard way: lots of running and a little screaming.'],
};

/** Explore levels: parties that can be out at once. Upgrade Explore = befriend Margaret (Town Friendship,
 *  data/town_npcs.js + game/town_bonds.js): Explore Lv = 1 + Margaret's level. (profile.expedition.camp mirrors it.) */
export const CAMP_LEVELS = [null,
  { level: 1, parties: 1 },
  { level: 2, parties: 2 },
  { level: 3, parties: 3 },
];
export const MAX_CAMP = CAMP_LEVELS.length - 1;
/** Miner's Pickaxe (consumable 'miners_pickaxe', used up by one Mine trip) + its workshop recipe. */
export const PICKAXE_ID = 'miners_pickaxe';
export const PICKAXE_RECIPE = [['iron_ore', 3], ['wood', 2]];
export const PICKAXE_BONUS = 0.6;
/** Healing an injured hero at once costs this many Herbs. */
export const HEAL_HERBS = 3;
export const PARTY_MAX = 3;
/** Logs kept per adventurer (newest last). */
export const LOG_KEEP = 12;
/** Pseudo item id for Silver Tokens in expedition loot (claim adds them to save.feathers). */
export const MOON_ID = 'moon_token';

// ------------------------------------------------------------------ V9: volume scaling + randomised encounters
/** Monster scaling per volume on top of ACT_MULT (room battles: hp / dmg of every spawned enemy) and the loot multiplier
 *  of trips on that page (materials + Gold Tokens). docs/STORY_V9.md §7.2. */
export const VOL_SCALE = {
  1: { hp: 1.00, dmg: 1.00, loot: 1.00 },
  2: { hp: 1.35, dmg: 1.15, loot: 1.15 },
  3: { hp: 1.80, dmg: 1.30, loot: 1.30 },
  4: { hp: 2.40, dmg: 1.45, loot: 1.45 },
};
/** Who can wander each page (townsfolk ids + new V9 NPC ids; hero NPCs only through their tales). §11b */
export const VOL_WANDERERS = {
  1: ['merchant', 'pup', 'hermit', 'fortune', 'elder', 'goblin', 'fisher', 'spirit', 'rivals', 'dwarf'],
  2: ['wen', 'lanying', 'bao', 'momo', 'merchant', 'goblin', 'rivals', 'hermit', 'elder'],
  3: ['saffron', 'shellby', 'polly', 'tidewick', 'fisher', 'fortune', 'merchant', 'rivals', 'goblin'],
  4: ['vellum', 'smudge', 'dot', 'hush', 'hermit', 'spirit', 'pup', 'goblin', 'dwarf', 'merchant'],
};
/** A new NPC only wanders once the story has revealed them (beat id, data/explore_story.js). */
export const NPC_GATES = { wen: 'v2_wen', bao: 'v2_wen', lanying: 'v2_visit3', momo: 'v2_momo', polly: 'v2_oath',
  shellby: 'v3_turtle', saffron: 'v3_figurehead', tidewick: 'v3_tidewick', smudge: 'v4_smudge', dot: 'v4_ward',
  vellum: 'v4_vellum', hush: 'v4_vellum' };
/** Encounter tiers: weight of the tier when an 'npc' event slot fires (resident = L.npcs, guest = this player's weekly
 *  guests of L, wanderer = VOL_WANDERERS[v] past its gate, visitor = an NPC from another open page, legendary = the page's
 *  legendary event, max once per real day). */
export const ENC_TIERS = { resident: 60, guest: 28, wanderer: 9, visitor: 2.5, legendary: 0.5 };
/** NPC events without a visitor / legendary -> the next one is forced 'visitor'. */
export const ENC_PITY = 12;

// MYTEAM WARLORDS (2026-10-30, data/expeditions_mtw.js): page-1 places get Three Kingdoms blurbs, no old monsters / NPCs, and the trip
// log speaks Thai Han-era lines (the old-game lines stay only for keys MTW does not use).
Object.assign(FOES, MTW_FOES);
for (const [id, o] of Object.entries(MTW_PLACES)) if (LOCATIONS[id]) Object.assign(LOCATIONS[id], o, { foes: (MTW_PLACE_FOES[id] || ['exp_monkeys']).slice(), npcs: [] });
Object.assign(EXP_LINES, MTW_LINES);
