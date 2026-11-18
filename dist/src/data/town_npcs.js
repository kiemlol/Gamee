// TOWN FRIENDSHIP (data): the two camp townsfolk you can befriend by DONATING materials (a big material sink) and
// chatting once a day. Logic: game/town_bonds.js (pure). Save: profile.town = {neko: {lv, given, talk, talkDay}, margaret}.
//   Friendship % of the current level = donation progress (rarity weighted, TOWN_WEIGHT) + daily talk (+2 %, max 10 %),
//   clamped to 100. At 100 % the player presses "Level Up!" (lv + 1; given / talk start over for the next level).
//   Neko (camp shop keeper): 3 levels -> Sun-Token shop prices down, sell prices up (NEKO_PERKS, applied in game/inventory.js).
//   Margaret (Explore scout): 2 levels -> Explore parties = 1 + lv (replaces the old Explore Camp upgrade, game/expedition.js).
//   Misa (the summon keeper since 2026-10-31, data/mybook.js): 4 levels of paper, ink, quills and tea -> misaPerkOf (SUMMON price -%, free daily x1; was hero discount, Daily
//   Bookmark, cheaper book unlocks, Star Token back; applied in game/mybook.js).
//   Pip (Fashion Shop stylist, data/costumes.js): 4 levels of fabrics, thread, feathers and gems -> PIP_PERKS (costume
//   discount, Star Tokens back, Daily Style Tip, exclusive costumes; applied in game/costumes.js).
// Speech lines (talk) need Thai: src/i18n/th_town.js (Pip: th_costumes.js).
import { MATERIALS, materialRarity } from './items.js';
import { MISA, MISA_ART, misaPerkLines, MISA_TALK_LINES } from './mybook.js';   // MyBook bookkeeper Misa (NPC3)
import { PIP, PIP_ART, PIP_PERK_TEXT, PIP_TALK_LINES } from './costumes.js';   // Fashion Shop stylist Pip (NPC3)

/** Donation weight per material rarity (rarer gifts count more toward the bar). */
export const TOWN_WEIGHT = { common: 1, rare: 3, epic: 8, legendary: 20 };
/** Daily talk: +TALK_PCT % of the level bar, at most TALK_MAX % per level. */
export const TALK_PCT = 2;
export const TALK_MAX = 10;

/** Neko perks per friendship level: buy = shop price discount, sell = bonus on what Neko pays (fractions). */
export const NEKO_PERKS = [
  { buy: 0, sell: 0 },
  { buy: 0.05, sell: 0.10 },
  { buy: 0.10, sell: 0.20 },
  { buy: 0.15, sell: 0.30 },
];

export const NEKO_TALK_LINES = [
  'Meow! You came just to chat? That is the sweetest thing all week.',
  'I counted every coin in the till twice today. Purr-fect math!',
  'Secret: the shiny potions sell out first. Shiny wins every time.',
  'My tail knows when a customer is about to buy. It is twitching right now!',
  'If you see a sleepy cat on the counter, that is me. Do not ring the bell.',
  'Friends get better prices. That is the Neko rule!',
  'I tried to sell a box of air once. Nobody bought it. Rude!',
];
export const MARGARET_TALK_LINES = [
  'I polished every gem on the map table this morning. The mountains sparkle now!',
  'A good scout listens to the wind. The wind says: send more parties!',
  'Found a pebble shaped like a heart today. I named it Pebbleton.',
  'Rune Stones hum when the fog is near. Spooky, but useful!',
  'Maps and jewels have one thing in common: the details matter.',
  'More friends means more parties out there. I like more!',
  'My spyglass saw a cloud shaped like Neko. Do not tell her.',
];

export const CHIEF_TALK_LINES = [
  'Sit, sit! Honey tea is good for heroes and for old knees.',
  'When I was young I could climb Thornback Ridge before breakfast. Now I need two breakfasts.',
  'Nell says the monkeys are just hungry. That girl has a big heart.',
  'Odo guards the gate all night. I bring him soup at midnight.',
  'My great-grandfather made this bell. It rings for every good deed in Dowbrook.',
  'A fence is like a friendship: check it often and fix it with care.',
]
/** Said when you donate (both NPCs) / when the friendship levels up. */
export const TOWN_THANKS_LINES = [
  'Oh! For me? Thank you so much!',
  'You are too kind. I will put these to good use!',
  'Wow, that is a big pile! You are the best!',
  'Every gift makes my heart a little warmer.',
];
export const TOWN_LEVELUP_LINES = [
  'We are real friends now! I am so happy!',
  'Our friendship just grew! Let me show you how much!',
];

/**
 * TOWN_NPCS[id] ={name, title, sprite (eye-locked portrait art base), levels: [{need: [[itemId, n], ...], perk}], perks
 * (text per level 0..max), talk (speech lines), color}. levels[i] = what reaching Lv i+1 costs.
 */
export const TOWN_NPCS = {
  neko: {
    id: 'neko', name: 'Neko', title: 'Shopkeeper', sprite: 'heroes/skins/snowjade', color: '#8ad8ff',
    levels: [
      { need: [['herb', 300], ['slime_gel', 300], ['cloth', 200], ['honeycomb', 200], ['swamp_lily', 100], ['magic_ink', 100]] },
      { need: [['cactus_flower', 200], ['spider_silk', 200], ['venom_sac', 150], ['pearl', 100], ['moon_stone', 100]] },
      { need: [['star_dust', 200], ['sun_stone', 200], ['phoenix_ash', 100], ['diamond', 100]] },
    ],
    perks: ['No shop perk yet', 'Shop: -5% buy  ·  +10% sell', 'Shop: -10% buy  ·  +20% sell', 'Shop: -15% buy  ·  +30% sell'],
    talk: NEKO_TALK_LINES,
  },
  margaret: {
    id: 'margaret', name: 'Margaret', title: 'Explore Scout', sprite: 'heroes/skins/ironbloom', color: '#7fd08a',
    levels: [
      { need: [['wood', 300], ['iron_ore', 300], ['leather', 200], ['parchment', 200], ['ancient_rune', 100], ['rune_stone', 100]] },
      { need: [['copper_ore', 300], ['oak_plank', 300], ['silk_thread', 200], ['coal', 200], ['troll_hide', 100], ['beast_horn', 100]] },
    ],
    perks: ['Explore Lv 1: 1 party at once', 'Explore Lv 2: 2 parties at once', 'Explore Lv 3: 3 parties at once'],
    talk: MARGARET_TALK_LINES,
  },
  misa: {
    id: 'misa', name: MISA.name, title: MISA.title, color: MISA.color,
    get sprite() { return MISA_ART.sprite(); },   // art pending: placeholder skin until props/npc_misa_0 exists
    // she loves paper, ink, quills (feathers) and tea (herb leaves, honey, sakura petals)
    levels: [
      { need: [['parchment', 200], ['paper_scrap', 200], ['herb', 150], ['sakura_petal', 150], ['honeycomb', 100], ['magic_ink', 100]] },
      { need: [['torn_page', 150], ['ink_stone', 150], ['kraken_ink', 100], ['griffin_feather', 100]] },
      { need: [['ancient_rune', 150], ['star_ink', 100], ['storm_feather', 100], ['moon_stone', 100]] },
      { need: [['star_ink', 150], ['star_dust', 150], ['phoenix_ash', 100]] },
    ],
    get perks() { return misaPerkLines(); },   // SUMMON perks (2026-10-31): pull price -% per level + free daily x1 at max (Gacha rules, หลังบ้าน)
    talk: MISA_TALK_LINES,
  },
  // COSTUMES (user 2026-10-20): Pip the Stylist of the camp Fashion Shop (NPC3 bond rule). Loves fabrics, thread, dyes
  // (inks, petals), feathers for hats and gems for buttons.
  pip: {
    id: 'pip', name: PIP.name, title: `${PIP.title} · Fashion Shop`, color: PIP.color,
    get sprite() { return PIP_ART.sprite(); },
    levels: [
      { need: [['cloth', 250], ['silk_thread', 200], ['leather', 150], ['sakura_petal', 150], ['spider_silk', 100], ['magic_ink', 100]] },
      { need: [['spider_silk', 200], ['cactus_flower', 150], ['kraken_ink', 120], ['griffin_feather', 100], ['pearl', 100]] },
      { need: [['magic_ink', 150], ['emerald_shard', 150], ['storm_feather', 120], ['moon_stone', 100]] },
      { need: [['star_dust', 150], ['diamond', 100], ['phoenix_ash', 100]] },
    ],
    perks: PIP_PERK_TEXT,
    talk: PIP_TALK_LINES,
  },
  // STORY mode (docs/design/story_territory_worldboss.md §3.1): Chief Alder of Dowbrook (no camp spot since 2026-10-21: his bond opens from Town Bonds) (NPC3
  // bond rule). Loves honey tea and fixing fences: Honeycomb, Herb, Oak Plank first. Perks: Story Gold Tokens +5 %
  // (game/story_mode.js chiefSunMul); Lv 2-4 perks belong to Territory / World Boss (not built yet: listed as coming).
  chief: {
    id: 'chief', name: 'Seera', title: 'Chief of Dowbrook', sprite: 'props/npc_chief', color: '#ffc870',
    levels: [
      { need: [['honeycomb', 200], ['herb', 200], ['oak_plank', 150], ['troll_hide', 100]] },
      { need: [['oak_plank', 300], ['iron_ingot', 200], ['beast_horn', 120], ['swamp_lily', 100]] },
      { need: [['beast_horn', 200], ['emerald_shard', 150], ['pearl', 100], ['sun_stone', 100]] },
      { need: [['sun_stone', 150], ['pearl', 150], ['phoenix_ash', 100]] },
    ],
    perks: ['No village perk yet', 'Neighbour: Story Gold Tokens +5%', 'Trusted Friend: Story Sun +5%  ·  Territory Garrison +1 level (coming soon)',
      'Family: + Territory storehouse +4 h (coming soon)', "Chief's Right Hand: + World Boss ticket +1 per week (coming soon)"],
    talk: CHIEF_TALK_LINES,
  },
};
export const TOWN_ORDER = ['neko', 'margaret', 'misa', 'pip', 'chief'];
export const townMax = (id) => (TOWN_NPCS[id] ? TOWN_NPCS[id].levels.length : 0);
export const townWeight = (itemId) => TOWN_WEIGHT[materialRarity(itemId)] || 1;
export const isTownMaterial = (itemId) => !!MATERIALS[itemId];

/** Neko's perk for a profile (reads profile.town.neko.lv without repairing anything; Node-safe, no imports of game/). */
export function nekoPerkOf(p) {
  const lv = Math.floor(+(p && p.town && p.town.neko && p.town.neko.lv) || 0);
  return NEKO_PERKS[Math.max(0, Math.min(NEKO_PERKS.length - 1, lv))];
}
/** Shop price after Neko's discount (integer, at least 1). */
export function nekoBuyPrice(price, perk) { return perk && perk.buy ? Math.max(1, Math.round(price * (1 - perk.buy))) : price; }
/** What Neko pays after the friendship bonus (integer, at least 1 when the base is > 0). */
export function nekoSellPrice(price, perk) { return price > 0 && perk && perk.sell ? Math.max(1, Math.round(price * (1 + perk.sell))) : price; }
