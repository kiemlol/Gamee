// V8 Book "Drops": what each monster / boss can leave behind (shown on its Book page, data only - no game rule here).
// The game rolls loot per WON ROOM (items.rollRoomLoot: biome-flavoured materials, a random equipment piece, small
// consumables; elites +1 piece, bosses a Rare+ piece + Treasure Box + extras, room.js) and a 25 % Star Token per boss
// room (profile.computeRunStars). This module picks a small, deterministic, themed showcase per monster from those REAL
// tables and computes each item's real chance per won room (Normal, Act 1) in the monster's home land, from the same
// weights rollRoomLoot uses - so the Book never promises a drop the game cannot give.
//   dropsFor(id) -> [{id, kind, chance (0..1), n?: [lo, hi], rarities?: [lo, hi], room: 'battle'|'elite'|'boss'}]
// Node-safe; imports only plain data modules.
import { MATERIALS, EQUIPMENT, EQUIP_BY_SLOT, RARE_BY_SLOT, MYTHIC_BY_SLOT, SLOTS, materialRarity, materialRollable, bossMythicChance, STAR_ID, MYTHIC_DROPS, MONSTER_GEAR_MAX, LOOT_RULES, ROOM_DROPS, gearWeight, NO_OLD_GEAR } from './items.js';
import { ENEMIES, MINIONS, BOSSES } from './enemies.js';
import { itemDef } from './items.js';
import { OV } from './override_state.js';   // dev Balance Editor custom drops (empty unless balance_overrides.json sets some)
import { adventureDropRate } from './config.js';   // GAME_RULES.dropRate: Adventure item drop rule (user 2026-10-20, 0.5 = half)
import { STAR_REWARD } from './shop.js';   // boss: 0 = no boss Star Token

/** Themed showcase per monster: materials (any MATERIALS id) + equipment bases (classic bases; bosses may add 1 Mythic). */
export const MONSTER_DROPS = {
  // forest
  goblin_grunt: { mats: ['leather_strap', 'wood', 'monster_fang'], gear: [] },
  goblin_archer: { mats: ['wood', 'leather', 'herb'], gear: [] },
  goblin_shaman: { mats: ['herb', 'mushroom_cap', 'emerald_shard'], gear: [] },
  mushroom_bomber: { mats: ['mushroom_cap', 'slime_gel', 'glow_moss'], gear: ['lucky_charm'] },
  goblin_brute: { mats: ['leather_strap', 'troll_hide', 'monster_fang', 'oak_plank'], gear: [] },
  shadow_wisp: { mats: ['shadow_dust', 'ghost_essence', 'glow_moss'], gear: ['blue_cloak'] },
  // castle
  skeleton_warrior: { mats: ['bone', 'skull_fragment', 'iron_ore'], gear: [] },
  skeleton_archer: { mats: ['bone', 'cloth', 'ancient_bone'], gear: [] },
  skeleton_mage: { mats: ['skull_fragment', 'magic_ink', 'rune_stone'], gear: [] },
  vampire_bat: { mats: ['monster_fang', 'cloth', 'ruby_shard'], gear: ['ruby_ring'] },
  cursed_knight: { mats: ['iron_ingot', 'ghost_essence', 'skull_fragment', 'rune_stone'], gear: [] },
  // rift
  void_imp: { mats: ['shadow_dust', 'amethyst_shard', 'bone'], gear: ['gem_purple'] },
  shadow_hound: { mats: ['shadow_dust', 'monster_fang', 'skull_fragment'], gear: [] },
  eye_watcher: { mats: ['crystal_shard', 'ancient_rune', 'ghost_essence'], gear: ['sapphire_ring'] },
  nightmare_reaper: { mats: ['ghost_essence', 'shadow_dust', 'ancient_bone', 'dragon_scale'], gear: ['gem_purple'] },
  // snow
  frost_wolf: { mats: ['wolf_pelt', 'monster_fang', 'frost_crystal'], gear: ['feather_cape'] },
  yeti_cub: { mats: ['wolf_pelt', 'beast_horn', 'silver_ore'], gear: ['amulet'] },
  snow_shaman: { mats: ['frost_crystal', 'sapphire_shard', 'crystal_shard'], gear: [] },
  ice_wraith: { mats: ['frost_crystal', 'moon_stone', 'crystal_shard'], gear: ['blue_cloak'] },
  frost_troll: { mats: ['beast_horn', 'frost_crystal', 'silver_ore', 'moon_stone'], gear: ['gem_blue'] },
  // desert
  sand_scorpion: { mats: ['leather', 'seashell', 'copper_ore'], gear: [] },
  mummy: { mats: ['cloth', 'ancient_bone', 'parchment'], gear: [] },
  dune_raider: { mats: ['leather_strap', 'gold_dust', 'topaz_shard'], gear: ['red_cloak'] },
  sand_worm: { mats: ['sand_glass', 'beast_horn', 'gold_ore'], gear: ['gem_yellow'] },
  anubis_guard: { mats: ['gold_ingot', 'ancient_bone', 'sun_stone', 'topaz_shard'], gear: ['gold_ring'] },
  // volcano
  fire_imp: { mats: ['coal', 'ruby_shard', 'obsidian_chunk'], gear: ['ruby_ring'] },
  magma_slime: { mats: ['slime_core', 'coal', 'magma_core'], gear: ['gem_red'] },
  lava_salamander: { mats: ['obsidian_chunk', 'iron_ore', 'sun_stone'], gear: ['bracelet'] },
  obsidian_beetle: { mats: ['obsidian_chunk', 'iron_ingot', 'coal'], gear: [] },
  lava_golem: { mats: ['magma_core', 'obsidian_chunk', 'iron_ingot', 'dragon_scale'], gear: ['gem_red'] },
  // mire
  swamp_frog: { mats: ['slime_gel', 'venom_sac', 'swamp_lily'], gear: ['gem_green'] },
  bog_ghoul: { mats: ['troll_hide', 'glow_moss', 'pearl'], gear: [] },
  bog_troll: { mats: ['troll_hide', 'venom_sac', 'coral', 'pearl'], gear: ['amulet'] },
  // sky
  harpy: { mats: ['griffin_feather', 'silk_thread', 'sakura_petal'], gear: ['feather_cape'] },
  storm_sprite: { mats: ['storm_feather', 'star_dust', 'topaz_shard'], gear: ['feather_cape'] },
  stone_gargoyle: { mats: ['rune_stone', 'mithril_ore', 'storm_feather', 'gold_ore'], gear: ['gem_rainbow'] },
  // crystal
  cave_spider: { mats: ['spider_silk', 'venom_sac', 'crystal_shard'], gear: [] },
  crystal_golemite: { mats: ['crystal_shard', 'mithril_ore', 'sapphire_shard'], gear: ['gem_blue'] },
  crystal_golem: { mats: ['crystal_shard', 'mithril_ingot', 'diamond', 'magic_ink'], gear: ['sapphire_ring'] },
  // bosses: themed materials + a Rare+ piece base + a Mythic base (tiny real chance)
  goblin_king: { mats: ['gold_dust', 'leather_strap', 'troll_hide'], gear: [] },
  bone_duke: { mats: ['ghost_essence', 'ancient_bone', 'rune_stone'], gear: [], mythic: 'ghost_shroud' },
  eclipse_colossus: { mats: ['shadow_dust', 'star_dust', 'dragon_scale'], gear: ['gem_purple'] },
  yeti_king: { mats: ['wolf_pelt', 'frost_crystal', 'moon_stone'], gear: [] },
  scorpion_queen: { mats: ['venom_sac', 'gold_ingot', 'sun_stone'], gear: [] },
  cinder_drake: { mats: ['magma_core', 'dragon_scale', 'phoenix_ash'], gear: ['red_cloak'] },
  toad_king: { mats: ['venom_sac', 'pearl', 'swamp_lily'], gear: ['amulet'], mythic: 'lucky_cat_charm' },
  storm_griffin: { mats: ['griffin_feather', 'storm_feather', 'mithril_ore'], gear: [] },
  crystal_spider: { mats: ['spider_silk', 'diamond', 'mithril_ingot'], gear: ['sapphire_ring'] },
  // V4 / V5 rotation bosses (same boss-room rules: Rare+ showcase piece, tiny Mythic chance when Mythic is on)
  jade_dragon: { mats: ['emerald_shard', 'storm_feather', 'dragon_scale'], gear: ['gem_green'], mythic: 'dragon_eye_ring' },
  white_tiger: { mats: ['silver_ore', 'beast_horn', 'iron_ingot'], gear: [] },
  black_tortoise: { mats: ['pearl', 'rune_stone', 'coral'], gear: [] },
  vermilion_phoenix: { mats: ['phoenix_ash', 'sun_stone', 'ruby_shard'], gear: ['red_cloak'], mythic: 'phoenix_cloak' },
  thunder_qilin: { mats: ['topaz_shard', 'storm_feather', 'beast_horn'], gear: [] },
  panda_sage: { mats: ['wood', 'herb', 'oak_plank'], gear: [], mythic: 'holy_rosary' },
  lotus_koi: { mats: ['pearl', 'seashell', 'swamp_lily'], gear: ['blue_cloak'], mythic: 'void_pearl' },
  dream_baku: { mats: ['shadow_dust', 'amethyst_shard', 'silk_thread'], gear: [], mythic: 'hourglass_pendant' },
  lion_dog: { mats: ['ancient_rune', 'gold_dust', 'rune_stone'], gear: ['bracelet'], mythic: 'war_medal' },
  scarab_pharaoh: { mats: ['sun_stone', 'gold_ingot', 'sand_glass'], gear: ['gem_yellow'], mythic: 'sunfire_ring' },
  cloud_whale: { mats: ['pearl', 'storm_feather', 'seashell'], gear: ['gem_blue'], mythic: 'star_cape' },
  star_jelly: { mats: ['star_dust', 'diamond', 'moon_stone'], gear: ['gem_rainbow'], mythic: 'starlight_band' },
};
// V9 story-only monsters (docs/STORY_V9.md §9; registered at run time into ALL_ENEMIES by game/explore_monsters_v9.js, never
// ENEMIES / BOSSES): vol = their Explore volume (their materials only roll in rooms of that page: items.rollRoomLoot ctx.vol),
// room = the room they lead. Gear stays at most Rare for normal / elite rooms (MONSTER_GEAR_MAX); bosses use the normal
// boss-room rules (their gear = the cloned base boss' showcase piece, no Mythic). Minions (ink_blotlet, ink_pot) drop nothing.
const V9 = (vol, room, mats, gear) => ({ mats, gear, vol, room });
Object.assign(MONSTER_DROPS, {
  // ---- Volume 2 · The Three Kingdoms
  ink_spearman: V9(2, 'battle', ['parchment', 'shadow_dust', 'ink_stone'], []),
  ink_crossbow: V9(2, 'battle', ['parchment', 'wood', 'shadow_dust'], []),
  paper_tiger: V9(2, 'battle', ['parchment', 'bamboo', 'monster_fang'], []),
  lantern_ghost: V9(2, 'battle', ['glow_moss', 'cloth', 'ghost_essence'], ['lucky_charm']),
  straw_hat_rebel: V9(2, 'battle', ['cloth', 'leather_strap', 'gold_dust'], ['red_cloak']),
  jade_lion_pup: V9(2, 'battle', ['emerald_shard', 'crystal_shard', 'rune_stone'], ['gem_green']),
  ink_crow: V9(2, 'battle', ['shadow_dust', 'monster_fang', 'parchment'], ['feather_cape']),
  jade_lion: V9(2, 'elite', ['emerald_shard', 'ink_stone', 'iron_ingot', 'gold_dust'], ['gem_green']),
  hollow_general: V9(2, 'elite', ['ink_stone', 'iron_ingot', 'shadow_dust', 'troll_hide'], []),
  peerless_rider: V9(2, 'elite', ['beast_horn', 'iron_ingot', 'ink_stone', 'leather_strap'], []),
  dong_mo: V9(2, 'boss', ['ink_stone', 'gold_ingot', 'torn_page', 'shadow_dust'], []),
  mojiao: V9(2, 'boss', ['dragon_scale', 'ink_stone', 'torn_page', 'pearl'], []),
  // ---- Volume 3 · The Neverdawn Sea
  storm_gull: V9(3, 'battle', ['storm_feather', 'seashell', 'cloth'], ['feather_cape']),
  drowned_deckhand: V9(3, 'battle', ['silk_thread', 'ghost_essence', 'pearl'], []),
  cannon_crab: V9(3, 'battle', ['coal', 'seashell', 'sea_glass'], []),
  puffer_bomb: V9(3, 'battle', ['venom_sac', 'sea_glass', 'slime_gel'], ['lucky_charm']),
  ink_shark: V9(3, 'battle', ['kraken_ink', 'monster_fang', 'sea_glass'], []),
  sky_jelly: V9(3, 'battle', ['storm_feather', 'glow_moss', 'pearl'], ['blue_cloak']),
  sky_angler: V9(3, 'battle', ['glow_moss', 'pearl', 'sapphire_shard'], ['sapphire_ring']),
  figurehead: V9(3, 'elite', ['oak_plank', 'pearl', 'gold_dust', 'ghost_essence'], ['amulet']),
  bosun_barnacle: V9(3, 'elite', ['iron_ingot', 'coal', 'troll_hide', 'pearl'], []),
  coral_colossus: V9(3, 'elite', ['coral', 'pearl', 'venom_sac', 'troll_hide'], ['amulet']),
  old_inkjaw: V9(3, 'boss', ['kraken_ink', 'pearl', 'coral', 'torn_page'], ['amulet']),
  captain_neverdawn: V9(3, 'boss', ['storm_feather', 'kraken_ink', 'torn_page', 'ghost_essence'], []),
  // ---- Volume 4 · The Last Page
  frost_moth: V9(4, 'battle', ['paper_scrap', 'frost_crystal', 'moon_stone'], ['blue_cloak']),
  inkling: V9(4, 'battle', ['shadow_dust', 'magic_ink', 'paper_scrap'], ['sapphire_ring']),
  bookworm: V9(4, 'battle', ['paper_scrap', 'leather', 'torn_page'], []),
  tin_soldier: V9(4, 'battle', ['iron_ingot', 'silver_ore', 'gold_dust'], []),
  frost_scribe: V9(4, 'battle', ['magic_ink', 'frost_crystal', 'parchment'], []),
  encyclopedia: V9(4, 'battle', ['leather', 'ancient_rune', 'parchment'], []),
  ink_blot: V9(4, 'battle', ['slime_gel', 'shadow_dust', 'magic_ink'], ['gem_purple']),
  bookend_golem: V9(4, 'elite', ['iron_ingot', 'leather', 'gold_ingot', 'rune_stone'], ['gem_yellow']),
  shelf_troll: V9(4, 'elite', ['frost_crystal', 'beast_horn', 'oak_plank', 'silver_ore'], ['gem_blue']),
  red_ink_reaper: V9(4, 'elite', ['magic_ink', 'ancient_rune', 'ghost_essence', 'ruby_shard'], ['gem_red']),
  hush_owl: V9(4, 'boss', ['frost_crystal', 'star_ink', 'torn_page', 'star_dust'], []),
  quillan_unending: V9(4, 'boss', ['star_ink', 'torn_page', 'phoenix_ash', 'diamond'], ['gem_purple']),
});
/** Ids of the V9 story monsters with a showcase (36). */
export const V9_DROP_IDS = Object.keys(MONSTER_DROPS).filter((id) => MONSTER_DROPS[id].vol);

// ------------------------------------------------------------------ real chances (mirror items.rollRoomLoot, V10)
// A won room drops anything with LOOT_RULES.roomChance (20 %), then 1-3 items (uniform); each item is equipment 80 %
// (random slot, random base; the blue `_r` tier 15 % from the 2nd act on) or else 50 / 50 a material / a small consumable
// (ROOM_DROPS weights). The per-act (3) / per-run (9) caps are ignored here (they only cut the tail).
// The Adventure item drop rule (config GAME_RULES.dropRate, items.runDropRate) scales the room chance: every chance below
// takes `rate` (default adventureDropRate(); V9 Explore-only monsters / volumes use 1 - Explore keeps its own rules).
const MAT_W = { common: 1, rare: 0.35, epic: 0.1, legendary: 0.025 };   // items.MAT_W at act 0
/** Chance that a won room gives at least one of an item rolled with probability q per dropped item. */
function perRoom(q, type = 'battle', rate = adventureDropRate()) {
  if (q <= 0 || rate <= 0) return 0;
  if (type === 'treasure') return rate >= 1 ? 1 - (1 - q) * (1 - Math.min(1, rate - 1) * q) : q * rate;   // > 100 %: a 2nd item
  let s = 0;
  for (let c = 1; c <= LOOT_RULES.perRoom; c++) s += 1 - Math.pow(1 - q, c);
  return Math.min(1, LOOT_RULES.roomChance * rate) * (s / LOOT_RULES.perRoom);
}
const OTHER = 1 - LOOT_RULES.equipShare;
/** Chance a won room in `biome` gives material `id` (V10 rules; biome x3). vol = Explore volume of the room (V9
 *  materials only roll from their volume on, items.materialRollable). */
export function materialChance(id, biome, vol = 1, rate = vol > 1 ? 1 : adventureDropRate()) {
  if (!MATERIALS[id] || !materialRollable(id, vol)) return 0;
  const w = (m) => (MAT_W[materialRarity(m)] || 1) * (biome && MATERIALS[m].biomes && MATERIALS[m].biomes.includes(biome) ? 3 : 1) * (Number.isFinite(MATERIALS[m].dropWeight) ? Math.max(0, MATERIALS[m].dropWeight) : 1);   // dropWeight: Items tab
  let tot = 0;
  for (const m in MATERIALS) if (materialRollable(m, vol)) tot += w(m);
  return perRoom(OTHER * LOOT_RULES.matShare * (w(id) / tot), 'battle', rate);
}
// (live total: the Balance Editor Items tab may change a consumable's room weight after this module loaded)
const roomDropTot = () => ROOM_DROPS.reduce((a, [, x]) => a + x, 0) || 1;
/** Chance a won room gives the small consumable `id` (ROOM_DROPS). */
export function consumableChance(id, type = 'battle', rate = adventureDropRate()) {
  const w = (ROOM_DROPS.find(([x]) => x === id) || [])[1] || 0;
  return perRoom(OTHER * (1 - LOOT_RULES.matShare) * (w / roomDropTot()), type, rate);
}
/** Chance a random equipment roll is piece `id` at act `act` (random slot, then random base of its tier). */
function basePick(id, act = 0) {
  const b = EQUIPMENT[id];
  if (!b || b.mythic) return 0;
  const rare = act >= LOOT_RULES.rareFromAct ? LOOT_RULES.rareShare : 0;
  const pool = b.of ? RARE_BY_SLOT[b.slot] : EQUIP_BY_SLOT[b.slot];
  if (!pool || !pool.length) return 0;
  const tot = pool.reduce((a, x) => a + gearWeight(x), 0);   // Items tab drop weights (default 1 each = uniform)
  return tot > 0 ? (b.of ? rare : 1 - rare) / SLOTS.length * (gearWeight(id) / tot) : 0;
}
/** Chance a won room of `type` at `act` (0 = Act 1) gives equipment piece `id` (Mythic: 0 while MYTHIC_DROPS is off). */
export function equipChance(id, type = 'battle', act = 0, rate = adventureDropRate()) {
  const b = EQUIPMENT[id];
  if (!b || NO_OLD_GEAR) return 0;   // NO_OLD_GEAR: rooms never roll an old piece (items.rollEquipment -> null), so the Book shows no gear chance (2026-11-06)
  if (b.mythic) return MYTHIC_DROPS && type === 'boss' ? Math.min(1, bossMythicChance(act, 'normal') * rate) / SLOTS.length / (MYTHIC_BY_SLOT[b.slot] || [1]).length : 0;
  return perRoom(LOOT_RULES.equipShare * basePick(id, act), type, rate);
}
/** Act index the blue `_r` pieces are shown at in the Book (they only drop from the 2nd act on). */
export const RARE_SHOW_ACT = LOOT_RULES.rareFromAct;

const roomOf = (id) => (BOSSES[id] ? 'boss' : ENEMIES[id] && ENEMIES[id].elite ? 'elite' : 'battle');
const homeOf = (def) => (def && def.biome && def.biome !== 'all' ? def.biome : null);
const CACHE = new Map();
/** Showcase drops of a monster / boss id (deterministic). Summoned helpers -> []. Equipment: each showcase piece (Act 1
 *  chance) + its blue `_r` twin (act: 2 = Act 2+ chance); bosses: the Star Token (20 %, max 1 per run). */
export function dropsFor(id) {
  const ov = OV.drops[id];   // dev Balance Editor: this monster's edited drop list (data/overrides.js), else the default
  if (Array.isArray(ov)) {
    const room = roomOf(id), rate = MONSTER_DROPS[id] && MONSTER_DROPS[id].vol ? 1 : adventureDropRate();   // rows x the Adventure drop rule (room.js roomDrops)
    return ov.map((r) => {
      const d = itemDef(r.item), kind = (d && d.kind) || 'material';
      const chance = r.item === STAR_ID ? r.chance / 100 : Math.min(1, r.chance / 100 * rate);   // the Star Token is a token, not an item drop
      return kind === 'equipment' ? { id: r.item, kind, chance, rarities: [d.rarity || 'common', d.rarity || 'common'], n: [r.min, r.max], room }
        : { id: r.item, kind, chance, n: [r.min, r.max], room };
    });
  }
  return defaultDropsFor(id);
}
/** Is the drop list of `id` edited in the dev Balance Editor? */
export function hasDropOverride(id) { return Array.isArray(OV.drops[id]); }
/** The game's own drop list of `id` (ignores the Balance Editor). `rate` = item drop multiplier the chances include
 *  (default: the Adventure rule GAME_RULES.dropRate; V9 Explore-only monsters 1). The Balance Editor passes 1: its drop
 *  rows are BASE chances and the game applies the rule on top (room.js roomDrops). */
export function defaultDropsFor(id, rate) {
  const v9 = MONSTER_DROPS[id] && MONSTER_DROPS[id].vol ? MONSTER_DROPS[id] : null;   // V9 story monster (not in ENEMIES / BOSSES)
  if (rate == null) rate = v9 ? 1 : adventureDropRate();   // Explore-only monsters keep their rules; Adventure ones x GAME_RULES.dropRate
  const ck = id + '|' + rate;   // the rule can change at runtime (Balance Editor overrides, tests)
  if (CACHE.has(ck)) return CACHE.get(ck);
  const def = BOSSES[id] || ENEMIES[id] || MINIONS[id] || (v9 ? {} : null);
  const out = [];
  if (def && !MINIONS[id]) {
    const room = (v9 && v9.room) || roomOf(id), biome = homeOf(def), vol = (v9 && v9.vol) || 1;
    const t = MONSTER_DROPS[id] || { mats: Object.keys(MATERIALS).filter((m) => biome && (MATERIALS[m].biomes || []).includes(biome)).slice(0, 3), gear: [] };
    const gear = NO_OLD_GEAR ? [] : (t.gear || []).filter((g) => EQUIPMENT[g] && !EQUIPMENT[g].mythic);   // NO_OLD_GEAR: no gear rows (they never drop)
    if (room === 'boss' && STAR_REWARD.boss > 0) out.push({ id: STAR_ID, kind: 'currency', chance: LOOT_RULES.bossStar, n: [1, 1], room, perRun: LOOT_RULES.starsPerRun });
    // Blacksmith scrolls: every boss, 12 % each (game/forge.js BOSS_SCROLL_CHANCE, rolled in scenes/room.js)
    if (room === 'boss') for (const sid of ['anti_break_scroll', 'option_lock_scroll']) if (MATERIALS[sid]) out.push({ id: sid, kind: 'material', chance: 0.12 * rate, n: [1, 1], room });
    for (const g of gear) out.push({ id: g, kind: 'equipment', chance: equipChance(g, room, 0, rate), rarities: [EQUIPMENT[g].rarity, EQUIPMENT[g].rarity], room });
    for (const g of gear) {
      const r = EQUIPMENT[g].upgrade;
      if (r && EQUIPMENT[r]) out.push({ id: r, kind: 'equipment', chance: equipChance(r, room, RARE_SHOW_ACT, rate), rarities: [EQUIPMENT[r].rarity, EQUIPMENT[r].rarity], room, act: RARE_SHOW_ACT + 1 });
    }
    for (const m of t.mats || []) if (MATERIALS[m]) out.push({ id: m, kind: 'material', chance: materialChance(m, biome, vol, rate), n: [1, 1], room });
    if (MYTHIC_DROPS && room === 'boss' && t.mythic && EQUIPMENT[t.mythic]) out.push({ id: t.mythic, kind: 'equipment', chance: equipChance(t.mythic, 'boss', 0, rate), rarities: ['mythic', 'mythic'], room });
  }
  CACHE.set(ck, out);
  return out;
}
/** "12%" / "0.4%" / "<0.1%" */
export function chanceText(c) {
  const p = c * 100;
  if (p >= 99.5) return '100%';
  if (p >= 10) return Math.round(p) + '%';
  if (p >= 1) return (Math.round(p * 10) / 10) + '%';
  if (p >= 0.1) return (Math.round(p * 100) / 100) + '%';
  return '<0.1%';
}
