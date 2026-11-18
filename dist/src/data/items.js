// V3 items (GDD_V3 §7): equipment bases for the 6 slots, rarities + stat rolls, consumables, materials, loot tables.
// Pure data + functions (Node-safe; only imports data/pets.js for the Pet Egg box table). Icons: 'items/<id>' (procedural placeholders until the art lands).
// Item kinds:
//   equipment instance {uid?, base, slot, rarity, stats:{atk,matk,def,mdef,hp,spd,aspd(-s),lucky,str,agi,int,luk}}
//   stack entry {id, n}  (consumables / materials; max 999 per inventory slot)
// stats.js itemStats(item) reads item.stats (ASPD stored negative = faster).
import { PETS, PET_TRADE_ORDER, PET_EGG_POOL, petEggWeight } from './pets.js';   // Pet Egg box table (BOX_DEFAULTS.pet_egg)
import { adventureDropRate } from './config.js';   // GAME_RULES.dropRate: Adventure item drop multiplier (user 2026-10-20)
import { BOSS_GEAR, BOSS_CONSUMABLES, BOSS_MATERIALS } from './boss_items.js';
import { YT_MATS, YT_BASIC, statLine } from './yt_items.js';
import { QILIN_MATS } from './qilin_items.js';
import { EX_MATS } from './exp_items.js';   // Explore dungeon materials (Zombie Mine / Waterfall Cave) = main-bag materials   // Yellow Turban materials = main-bag materials (below)   // DRAFT boss items (back office only, isDraftItem)

// V5.1: MYTHIC (tier 4) sits above Legendary: only the 50 mythic bases (MYTHIC_EQUIPMENT) roll it, never the random
// room-rarity roll (rollRarity stays 4-tier); sources = Mythic Box, boss drops (small chance), Neko, Battle Pass.
export const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary', 'mythic'];
export const RARITIES = {
  common: { id: 'common', name: 'Common', tier: 0, color: '#f2efe6', dark: '#6a6458', glow: '#ffffff' },
  rare: { id: 'rare', name: 'Rare', tier: 1, color: '#4aa8ff', dark: '#163e7a', glow: '#7fc4ff' },
  epic: { id: 'epic', name: 'Epic', tier: 2, color: '#b65cff', dark: '#46187a', glow: '#d49aff' },
  legendary: { id: 'legendary', name: 'Legendary', tier: 3, color: '#ffc531', dark: '#7a4a06', glow: '#ffe27a' },
  // crimson-to-gold gradient border + sparkles (hub_ui.itemTile / mythicStroke)
  mythic: { id: 'mythic', name: 'Mythic', tier: 4, color: '#ff3d5e', dark: '#5a0818', glow: '#ff9a5a', grad: ['#ff2a4a', '#ff7a3a', '#ffd23f'], ink: '#a0102c' },
};
/** Canvas gradient for Mythic borders / names (crimson -> gold), or the flat rarity colour. */
export function rarityStroke(ctx, rar, x, y, w, h) {
  if (!rar || !rar.grad || !ctx || !ctx.createLinearGradient) return rar ? rar.color : '#a08860';
  const g = ctx.createLinearGradient(x, y + h, x + w, y);
  rar.grad.forEach((c, i) => g.addColorStop(i / (rar.grad.length - 1), c));
  return g;
}
export const SLOTS = ['weapon', 'armor', 'cloak', 'ring', 'accessory', 'gem'];
export const SLOT_NAMES = { weapon: 'Weapon', armor: 'Armor', cloak: 'Cloak', ring: 'Ring', accessory: 'Accessory', gem: 'Gem' };
export const STAT_ORDER = ['hp', 'atk', 'matk', 'def', 'mdef', 'spd', 'aspd', 'lucky', 'str', 'agi', 'int', 'luk'];
// the hero page names (user 2026-11-06: "ธนูมันบวก atk ได้ไง มันต้อง บวก damage เกมเก่ามันเป็น atk"): a piece adds these numbers 1:1 to the sheet
export const STAT_NAMES = { hp: 'MaxHP', atk: 'Damage', matk: 'M.Dmg', def: 'Armor', mdef: 'M.Def', spd: 'SPD', aspd: 'ASPD', lucky: 'LUCKY', str: 'STR', agi: 'AGI', int: 'INT', luk: 'LUK', crit: 'CRIT', summons: 'SUMMON', lds: 'LDS' };
export const TABS = ['consumable', 'equipment', 'material'];
export const TAB_NAMES = { consumable: 'Consumables', equipment: 'Equipment', material: 'Materials' };
export const INV_SLOTS = 200;
export const STACK_MAX = 999;
/** Stack cap of one item id: its own `stack` (Balance Editor Items tab, 1..STACK_MAX) or the global STACK_MAX. */
export function stackMax(id) { const d = CONSUMABLES[id] || MATERIALS[id]; const n = d && d.stack; return Number.isInteger(n) && n >= 1 && n <= STACK_MAX ? n : STACK_MAX; }

// ------------------------------------------------------------------ equipment bases
// V10 (equipment overhaul): every classic piece is ONE fixed tier with FIXED stats (no rarity roll), a TYPE that decides
// which hero classes may wear it (GEAR_TYPES) and a required hero LEVEL. Each of the 25 bases has a stronger blue
// 'rare' twin `<base>_r` (Lv 10, same type / classes). Instances keep {base, slot, rarity, stats} (stats = the fixed
// stats) so the bag / market / stats code stays the same. Removed in V10: wand, spellbook, lute (old saves are migrated
// by game/inventory.migrateGear). Icons: items/<id>; an `_r` piece without its own art yet borrows the base icon with a
// blue aura (setIconProbe + the `icon` / `tint` getters below).
export const ALL_CLASSES = ['swordman', 'mage', 'archer', 'acolyte', 'thief', 'merchant', 'spearman', 'gunner'];
/** Display names of the classes (data/heroes.CLASSES, copied so this module stays import-free). */
export const CLASS_NAMES = { shieldman: 'Guardian', bomber: 'Bomber', swordman: 'Swordman', mage: 'Mage', archer: 'Archer', acolyte: 'Acolyte', thief: 'Thief', merchant: 'Merchant', spearman: 'Spearman', gunner: 'Gunner' };
const CLASS_PLURAL = { shieldman: 'Guardians', bomber: 'Bombers', swordman: 'Swordmen', mage: 'Mages', archer: 'Archers', acolyte: 'Acolytes', thief: 'Thieves', merchant: 'Merchants', spearman: 'Spearmen', gunner: 'Gunners' };
/** Gear types: name, plural (refusal messages) and the classes that may use them. */
export const GEAR_TYPES = {
  sword: { name: 'Sword', plural: 'Swords', classes: ['swordman', 'merchant', 'thief'] },
  axe: { name: 'Axe', plural: 'Axes', classes: ['swordman', 'merchant', 'acolyte'] },
  bow: { name: 'Bow', plural: 'Bows', classes: ['archer'] },
  gun: { name: 'Gun', plural: 'Guns', classes: ['gunner'] },
  dagger: { name: 'Dagger', plural: 'Daggers', classes: ['swordman', 'merchant', 'thief'] },
  staff: { name: 'Staff', plural: 'Staffs', classes: ['mage', 'acolyte'] },
  spear: { name: 'Spear', plural: 'Spears', classes: ['spearman'] },
  // V10.1 (class lock for Mythic pieces): the three Mythic-only weapon families
  mace: { name: 'Mace', plural: 'Maces', classes: ['acolyte', 'merchant'] },
  lute: { name: 'Lute', plural: 'Lutes', classes: ['merchant', 'acolyte'] },
  tome: { name: 'Tome', plural: 'Tomes', classes: ['mage', 'acolyte'] },
  leather: { name: 'Leather', plural: 'Leather Armor', classes: ['swordman', 'gunner', 'thief', 'archer', 'merchant', 'spearman', 'acolyte'] },
  plate: { name: 'Plate', plural: 'Plate Armor', classes: ['swordman', 'merchant', 'spearman'] },
  robe: { name: 'Robe', plural: 'Robes', classes: ['mage', 'acolyte', 'archer', 'gunner'] },
  cloak: { name: 'Cloak', plural: 'Cloaks', classes: ALL_CLASSES },
  ring: { name: 'Ring', plural: 'Rings', classes: ALL_CLASSES },
  accessory: { name: 'Accessory', plural: 'Accessories', classes: ALL_CLASSES },
  gem: { name: 'Gem', plural: 'Gems', classes: ALL_CLASSES },
};
/** Required hero level of the blue `_r` tier. */
export const RARE_GEAR_LEVEL = 10;
/** V10.1: required hero level of every Mythic piece (the top tier; HERO_MAX_LEVEL is 30). */
export const MYTHIC_GEAR_LEVEL = 20;
// E(name, slot, type, stats, color, desc, [upgrade name, upgrade stats, upgrade desc]) -> the base (Lv 1) + its `_r` twin.
const E = (name, slot, type, stats, color, desc, up) => ({ name, slot, type, stats, color, desc, up });
const BASES = {
  // cloaks
  red_cloak: E('Red Cloak', 'cloak', 'cloak', { spd: 10, mdef: 2 }, '#d03a2a', 'Dashing. In every sense.',
    ['Crimson Cape', { spd: 19, mdef: 5, atk: 5 }, 'It snaps like a battle flag when you charge.']),
  blue_cloak: E('Blue Cloak', 'cloak', 'cloak', { mdef: 4, lucky: 2 }, '#3a7ad0', 'Spells slide right off.',
    ['Azure Mantle', { mdef: 9, lucky: 3, matk: 6 }, 'Deep sea blue. Spells fizzle against it.']),
  feather_cape: E('Feather Cape', 'cloak', 'cloak', { spd: 11, lucky: 2 }, '#f0e0b0', 'Light as a feather. Literally.',
    ['Swan Feather Cape', { spd: 20, lucky: 4, agi: 2 }, 'White swan feathers. Your feet barely touch the ground.']),
  // rings
  gold_ring: E('Gold Ring', 'ring', 'ring', { lucky: 3 }, '#ffd23f', 'Shiny! Fortune smiles on the wearer.',
    ['Sunburst Ring', { lucky: 6, luk: 2 }, 'A tiny sun on your finger. Fortune grins.']),
  ruby_ring: E('Ruby Ring', 'ring', 'ring', { atk: 7 }, '#e0304a', 'Burns with a warrior\'s heart.',
    ['Blazing Ruby Ring', { atk: 14, str: 2 }, 'The ruby glows hotter with every swing.']),
  sapphire_ring: E('Sapphire Ring', 'ring', 'ring', { matk: 7 }, '#3a6aff', 'Cool to the touch, hot to cast.',
    ['Tidal Sapphire Ring', { matk: 14, int: 2 }, 'Waves of magic roll inside the stone.']),
  // accessories
  amulet: E('Life Amulet', 'accessory', 'accessory', { hp: 35 }, '#4ad0a0', 'A warm heartbeat in a pendant.',
    ['Heartstone Amulet', { hp: 70, def: 3, mdef: 3 }, 'It beats a little faster when you are in danger.']),
  lucky_charm: E('Lucky Charm', 'accessory', 'accessory', { luk: 2, lucky: 2 }, '#7ad04a', 'Four leaves. Five, on good days.',
    ['Four-Leaf Talisman', { luk: 4, lucky: 3, hp: 25 }, 'Pressed clover in gold. Luck follows you around.']),
  bracelet: E('Swift Bracelet', 'accessory', 'accessory', { aspd: -0.02 }, '#d0b04a', 'Your hands feel faster already.',
    ['Quicksilver Bracelet', { aspd: -0.04, agi: 2 }, 'Liquid silver swirls around the band. So fast!']),
  // gems
  gem_red: E('Ruby Gem', 'gem', 'gem', { str: 4 }, '#e0304a', 'Strength, crystallised.',
    ['Flawless Ruby', { str: 8 }, 'Not a single crack. Pure strength.']),
  gem_green: E('Emerald Gem', 'gem', 'gem', { agi: 4 }, '#3ac060', 'Quick as the wind.',
    ['Flawless Emerald', { agi: 8 }, 'Clear as spring water, quick as a hummingbird.']),
  gem_blue: E('Sapphire Gem', 'gem', 'gem', { int: 4 }, '#3a6aff', 'Clear thoughts, big spells.',
    ['Flawless Sapphire', { int: 8 }, 'Deep blue and perfectly clear. Big thoughts fit inside.']),
  gem_yellow: E('Topaz Gem', 'gem', 'gem', { luk: 4 }, '#ffd23f', 'Lucky little sparkle.',
    ['Flawless Topaz', { luk: 8 }, 'A golden drop of pure luck.']),
  gem_purple: E('Amethyst Gem', 'gem', 'gem', { int: 3, luk: 2 }, '#a04ae0', 'Wisdom and fortune in one stone.',
    ['Flawless Amethyst', { int: 5, luk: 5 }, 'Wisdom and fortune in perfect balance.']),
  gem_rainbow: E('Rainbow Gem', 'gem', 'gem', { str: 1, agi: 1, int: 1, luk: 1 }, '#ff8ad0', 'A little bit of every blessing.',
    ['Prismatic Gem', { str: 2, agi: 2, int: 2, luk: 2 }, 'Every colour at once. Every blessing at once.']),
};
export const EQUIPMENT = {};
/** The 25 classic bases (Lv 1) and their 25 blue twins (Lv 10), in Book order. */
export const COMMON_GEAR_IDS = Object.keys(BASES);
export const RARE_GEAR_IDS = COMMON_GEAR_IDS.map((id) => id + '_r');
for (const id of COMMON_GEAR_IDS) {
  const b = BASES[id], [rn, rs, rd] = b.up;
  EQUIPMENT[id] = { name: b.name, slot: b.slot, type: b.type, stats: b.stats, lv: 1, rarity: 'common', color: b.color, desc: b.desc, upgrade: id + '_r' };
  EQUIPMENT[id + '_r'] = { name: rn, slot: b.slot, type: b.type, stats: rs, lv: RARE_GEAR_LEVEL, rarity: 'rare', color: b.color, desc: rd, of: id };
}
/** Bases removed in V10 (old saves: game/inventory.migrateGear). */
export const REMOVED_GEAR = ['wand', 'spellbook', 'lute',
  // OLD WEAPONS + ARMOUR removed 2026-11-01 (user: "ระบบหลังบ้าน เข้าไปลบไอเทมที่เป็น อาวุธและชุดเกราะเท่านั้น" -> "ลบออกจากเกมทั้งหมด"); MTW gear = data/yt_items.js / exp_items.js
  'sword', 'sword_r', 'battle_axe', 'battle_axe_r', 'bow', 'bow_r', 'musket', 'musket_r', 'dagger', 'dagger_r', 'magic_staff', 'magic_staff_r', 'spear', 'spear_r', 'leather_armor', 'leather_armor_r', 'plate_armor', 'plate_armor_r', 'mage_robe', 'mage_robe_r', 'dragon_greatsword', 'frost_brand', 'flame_katana', 'twin_crescent_daggers', 'holy_mace', 'thunder_spear', 'storm_bow', 'starlight_staff', 'void_scepter', 'golden_hand_cannon', 'celestial_lute', 'ancient_tome', 'dragon_scale_mail', 'mithril_plate', 'archmage_robe', 'shadow_leathers', 'paladin_plate', 'frost_guard_armor', 'phoenix_vestment', 'crystal_armor', 'samurai_armor'];
// ------------------------------------------------------------------ V5.1 MYTHIC equipment (docs/items_v51.json)
// main / extra = Mythic ranges (rolled uniformly; one tier above the Legendary maxima of the same slot), 3 bonus lines
// from `extra` at 50 % strength. cls = classes it suits (tooltip "Best for"). Always rarity 'mythic'.
const M = (name, slot, main, extra, color, cls, desc) => ({ name, slot, main, extra, color, cls, desc, mythic: true });
export const MYTHIC_EQUIPMENT = {
  // cloaks (Legendary max: SPD 25, M.DEF 12, LUCKY 6)
  phoenix_cloak: M('Phoenix Cloak', 'cloak', { spd: [27, 33], atk: [10, 16] }, { hp: [40, 80], mdef: [6, 10], matk: [10, 16] }, '#ff6a2a', ['swordman', 'gunner', 'archer'], 'Leaves little embers wherever you dash.'),
  night_cloak: M('Night Cloak', 'cloak', { mdef: [13, 17], lucky: [6, 9] }, { agi: [3, 5], spd: [10, 18], crit: [0.02, 0.04] }, '#2a3a8a', ['thief', 'mage'], 'Woven from a moonless sky.'),
  star_cape: M('Star Cape', 'cloak', { lucky: [7, 10], spd: [24, 30] }, { luk: [2, 4], mdef: [6, 10], hp: [40, 70] }, '#fff1c8', ['merchant', 'archer', 'acolyte'], 'Gold stars twinkle on white silk. Lucky!'),
  frost_mantle: M('Frost Mantle', 'cloak', { mdef: [14, 18], hp: [50, 80] }, { def: [4, 8], spd: [10, 18], int: [2, 4] }, '#e8f8ff', ['swordman', 'acolyte'], 'Ice crystals that never melt.'),
  royal_cape: M('Royal Cape', 'cloak', { mdef: [13, 17], luk: [3, 5] }, { hp: [40, 70], lucky: [3, 5], matk: [10, 16] }, '#8a3ad0', ['merchant', 'mage'], 'Ermine trim. Bow, peasants. (Kindly.)'),
  wind_cloak: M('Wind Cloak', 'cloak', { spd: [30, 38] }, { agi: [3, 6], lucky: [3, 5], aspd: [-0.02, -0.03] }, '#6ae08a', ['archer', 'thief'], 'The wind carries you a step ahead.'),
  dragon_wing_cape: M('Dragon Wing Cape', 'cloak', { spd: [26, 32], def: [6, 10] }, { str: [2, 5], hp: [40, 80], atk: [10, 16] }, '#a02a2a', ['swordman', 'gunner', 'spearman'], 'Flaps menacingly when you charge.'),
  ghost_shroud: M('Ghost Shroud', 'cloak', { mdef: [13, 17], lucky: [6, 9] }, { int: [2, 5], spd: [10, 18], hp: [30, 60] }, '#d8e8f0', ['mage', 'acolyte', 'thief'], 'Half here, half somewhere else. Hard to hit.'),
  // rings (Legendary max: ATK / M.ATK 20, LUCKY 8)
  dragon_eye_ring: M('Dragon Eye Ring', 'ring', { atk: [23, 29] }, { crit: [0.03, 0.05], str: [2, 4], lucky: [3, 5] }, '#ffb020', ['swordman', 'gunner', 'archer', 'spearman'], 'The eye blinks before a critical hit.'),
  moonstone_ring: M('Moonstone Ring', 'ring', { matk: [23, 29], mdef: [4, 7] }, { int: [2, 4], hp: [30, 60], lucky: [3, 5] }, '#e0e8ff', ['mage', 'acolyte'], 'Glows softly in the dark.'),
  sunfire_ring: M('Sunfire Ring', 'ring', { atk: [16, 22], matk: [16, 22] }, { str: [2, 4], int: [2, 4], crit: [0.02, 0.04] }, '#ff8a2a', ['merchant', 'acolyte', 'swordman'], 'Warm as a summer noon.'),
  void_ring: M('Void Ring', 'ring', { matk: [25, 31] }, { int: [2, 4], crit: [0.03, 0.05], luk: [2, 3] }, '#7a2ad0', ['mage'], 'A tiny galaxy swirls inside the gem.'),
  twin_snake_ring: M('Twin Snake Ring', 'ring', { lucky: [9, 12] }, { agi: [2, 4], atk: [8, 14], crit: [0.03, 0.05] }, '#ffd23f', ['thief', 'merchant'], 'Two gold snakes, one very lucky finger.'),
  crown_signet: M('Crown Signet', 'ring', { hp: [70, 100], def: [6, 10] }, { str: [2, 4], mdef: [5, 9], luk: [2, 3] }, '#ffc531', ['swordman', 'acolyte'], 'Heavy with the weight of royalty.'),
  starlight_band: M('Starlight Band', 'ring', { lucky: [8, 11], luk: [2, 4] }, { matk: [8, 14], atk: [8, 14], spd: [8, 16] }, '#fff4a8', ['merchant', 'archer'], 'Tiny stars wink when fortune is near.'),
  // accessories (Legendary max: HP 100, ASPD -0.06, LUK 5)
  phoenix_amulet: M('Phoenix Amulet', 'accessory', { hp: [115, 145], mdef: [6, 10] }, { def: [5, 9], luk: [2, 4], int: [2, 4] }, '#ff7a2a', ['swordman', 'mage', 'archer', 'acolyte', 'thief', 'merchant', 'gunner', 'spearman'], 'Warm, like a tiny sunrise on your chest.'),
  dragon_tooth_necklace: M('Dragon Tooth Necklace', 'accessory', { atk: [14, 20], hp: [70, 100] }, { str: [3, 5], crit: [0.03, 0.05], def: [4, 8] }, '#f0e6d0', ['swordman', 'gunner', 'spearman'], 'The dragon wanted it back. It lost.'),
  hourglass_pendant: M('Hourglass Pendant', 'accessory', { aspd: [-0.065, -0.085] }, { agi: [2, 5], hp: [40, 70], spd: [8, 16] }, '#ffd23f', ['archer', 'thief', 'gunner', 'merchant'], 'Time runs a little faster for you.'),
  crystal_earrings: M('Crystal Earrings', 'accessory', { matk: [14, 20], int: [3, 5] }, { mdef: [5, 9], hp: [40, 70], lucky: [3, 5] }, '#bfefff', ['mage', 'acolyte'], 'They chime when a spell is ready.'),
  holy_rosary: M('Holy Rosary', 'accessory', { mdef: [12, 16], hp: [85, 115] }, { int: [2, 4], def: [4, 8], luk: [2, 3] }, '#fff1a8', ['acolyte'], 'Each bead is a small prayer of light.'),
  war_medal: M('War Medal', 'accessory', { def: [10, 14], hp: [80, 110] }, { str: [2, 5], atk: [8, 14], mdef: [4, 8] }, '#ffc531', ['swordman', 'gunner', 'spearman'], 'For bravery beyond the call of snacks.'),
  lucky_cat_charm: M('Lucky Cat Charm', 'accessory', { luk: [6, 8], lucky: [5, 7] }, { hp: [40, 70], spd: [8, 16], crit: [0.02, 0.04] }, '#ffe8f0', ['merchant', 'thief'], 'Neko swears it is not a portrait of her.'),
  // gems (Legendary max: 10)
  mythic_ruby: M('Mythic Ruby', 'gem', { str: [11, 14] }, { hp: [40, 70], atk: [6, 10], crit: [0.02, 0.03] }, '#ff2a4a', ['swordman', 'gunner', 'spearman'], 'A heart of raw courage.'),
  mythic_sapphire: M('Mythic Sapphire', 'gem', { int: [11, 14] }, { mdef: [4, 8], matk: [8, 14], hp: [30, 60] }, '#3a6aff', ['mage', 'acolyte'], 'Deep blue, deep thoughts.'),
  mythic_emerald: M('Mythic Emerald', 'gem', { agi: [11, 14] }, { spd: [8, 16], lucky: [3, 5], crit: [0.02, 0.03] }, '#2ae070', ['archer', 'thief'], 'Swift as spring wind.'),
  mythic_topaz: M('Mythic Topaz', 'gem', { luk: [11, 14] }, { lucky: [3, 5], hp: [30, 60], spd: [8, 14] }, '#ffd23f', ['merchant'], 'Fortune, polished to a shine.'),
  mythic_amethyst: M('Mythic Amethyst', 'gem', { int: [7, 10], luk: [7, 10] }, { mdef: [4, 8], lucky: [3, 5], matk: [6, 10] }, '#b04aff', ['mage', 'merchant', 'acolyte'], 'Wisdom and luck, fused by starlight.'),
  prism_heart: M('Prism Heart', 'gem', { str: [9, 12], agi: [9, 12], int: [9, 12] }, { luk: [3, 5], hp: [30, 60], lucky: [2, 4] }, '#ff8ad0', ['swordman', 'mage', 'archer', 'acolyte', 'thief', 'merchant', 'gunner', 'spearman'], 'Three blessings at once. Every hero loves it.'),
  void_pearl: M('Void Pearl', 'gem', { int: [9, 12], agi: [8, 11] }, { mdef: [4, 8], crit: [0.02, 0.04], luk: [2, 4] }, '#5a3a9a', ['mage', 'thief'], 'A galaxy sleeps inside. Do not wake it.'),
};
/** V10.1: gear TYPE of each Mythic weapon / armor (-> GEAR_TYPES class lock). Mythic cloaks / rings / accessories / gems
 *  use their slot type (every class); their `cls` list stays a "Best for" hint, trimmed to the classes that may wear it. */
export const MYTHIC_TYPES = {};   // (2026-11-01: every Mythic weapon / armor was removed with the old gear)
for (const id in MYTHIC_EQUIPMENT) {
  const m = MYTHIC_EQUIPMENT[id];
  m.type = MYTHIC_TYPES[id] || m.slot;
  const allow = (GEAR_TYPES[m.type] || {}).classes || ALL_CLASSES;
  const best = (m.cls || []).filter((c) => allow.includes(c));
  m.cls = best.length ? best : allow.slice();
}
Object.assign(EQUIPMENT, MYTHIC_EQUIPMENT);
Object.assign(EQUIPMENT, BOSS_GEAR);   // DRAFT boss gear: fixed stats + passive effects, never in a roll pool (isDraftItem)
// V10 icons: a piece whose own art is not loaded yet borrows a fallback (spear -> the Thunder Spear art, `_r` -> its
// base) and gets a blue `tint` aura (hub_ui.itemTile). The probe (assets.has) is set by scenes/hub_items.js; in Node
// (no probe) every piece keeps its own 'items/<id>' id.
let ICON_PROBE = null;
/** fn(artId) -> bool: is that art loaded? (scenes/hub_items.js passes assets.has). */
export function setIconProbe(fn) { ICON_PROBE = typeof fn === 'function' ? fn : null; }
const ICON_FALLBACK = {};   // (the Thunder Spear art fallback went with the old weapons 2026-11-01)
function iconOf(id) {
  const ov = EQUIPMENT[id] && EQUIPMENT[id].iconOf;   // Balance Editor Items tab: use another item's icon
  if (ov && ov !== id) { const o = itemDef(ov); if (o) return o.icon; }
  let cur = id;
  for (let i = 0; i < 4 && cur; i++) {
    if (!ICON_PROBE || ICON_PROBE('items/' + cur)) return 'items/' + cur;
    const d = EQUIPMENT[cur];
    cur = (d && d.of) || ICON_FALLBACK[cur] || null;
  }
  return 'items/' + id;
}
for (const id in EQUIPMENT) {
  const b = EQUIPMENT[id]; b.id = id; b.kind = 'equipment';
  if (b.mythic) { b.lv = MYTHIC_GEAR_LEVEL; b.rarity = 'mythic'; }
  // the piece's TIER rarity (never changes): market keys 'eq:<base>:<tierRarity>' stay stable when the Balance Editor
  // Items tab changes its (display / price / fusion) rarity
  Object.defineProperty(b, 'tierRarity', { value: b.rarity, enumerable: false, writable: false });
  if (b.mythic && !ICON_FALLBACK[id] && !b.of) { Object.defineProperty(b, 'icon', { get() { return iconOf(id); }, enumerable: true, configurable: true }); continue; }
  Object.defineProperty(b, 'icon', { get() { return iconOf(id); }, enumerable: true, configurable: true });
  if (b.of) Object.defineProperty(b, 'tint', { get() { return ICON_PROBE && !ICON_PROBE('items/' + id) ? '#4aa8ff' : undefined; }, enumerable: false, configurable: true });
}
/** Random-roll pools per slot: the 25 Lv 1 bases (EQUIP_BY_SLOT) and their blue Lv 10 twins (RARE_BY_SLOT). */
export const EQUIP_BY_SLOT = {};
for (const s of SLOTS) EQUIP_BY_SLOT[s] = COMMON_GEAR_IDS.filter((id) => EQUIPMENT[id].slot === s);
export const RARE_BY_SLOT = {};
for (const s of SLOTS) RARE_BY_SLOT[s] = RARE_GEAR_IDS.filter((id) => EQUIPMENT[id].slot === s);
/** Rebuild the per-slot roll pools after the Balance Editor Items tab moved a piece to another slot (arrays kept). */
export function rebuildGearPools() {
  for (const s of SLOTS) {
    EQUIP_BY_SLOT[s].splice(0, Infinity, ...COMMON_GEAR_IDS.filter((id) => EQUIPMENT[id].slot === s));
    RARE_BY_SLOT[s].splice(0, Infinity, ...RARE_GEAR_IDS.filter((id) => EQUIPMENT[id].slot === s));
    MYTHIC_BY_SLOT[s].splice(0, Infinity, ...MYTHIC_IDS.filter((id) => EQUIPMENT[id].slot === s));
  }
}
// ------------------------------------------------------------------ V10 type / class / level rules
/** Gear type record of an item / base id (V10.1: Mythic pieces too, MYTHIC_TYPES). */
export function gearType(x) { const d = itemDef(x); return d && d.kind === 'equipment' && d.type ? GEAR_TYPES[d.type] || null : null; }
/** Class ids allowed to wear a piece. */
export function gearClasses(x) { const t = gearType(x); return t ? t.classes.slice() : ALL_CLASSES.slice(); }
/** Required hero level of a piece (1 for the classic bases, 10 for `_r`, 20 for Mythic). */
export function gearLevel(x) { const d = itemDef(x); return (d && d.kind === 'equipment' && d.lv) || 1; }
/** "Swordman, Merchant, Thief" | "All classes". */
export function gearClassText(x) { const c = gearClasses(x); return c.length >= ALL_CLASSES.length ? 'All classes' : c.map((k) => CLASS_NAMES[k] || k).join(', '); }
/**
 * Can a hero of class `cls` at `level` wear piece x? -> {ok, reason: null | 'class' | 'level' | 'unknown', msg}
 * msg: "Requires Lv 10" / "Mages cannot use Axes" (the class rule is checked first).
 */
export function canEquip(x, cls, level = 1) {
  const d = itemDef(x);
  if (!d || d.kind !== 'equipment') return { ok: false, reason: 'unknown', msg: 'This item cannot be equipped.' };
  const t = gearType(d);
  if (cls === 'bomber') cls = 'gunner';
  if (cls === 'shieldman') cls = 'swordman';   // MyTeam Warlords: the Guardian wears what a Swordman wears (no shield gear yet)   // MyTeam Warlords: the Bomber wears what a Gunner wears (no bomber gear yet)
  if (t && cls && !t.classes.includes(cls)) return { ok: false, reason: 'class', msg: `${CLASS_PLURAL[cls] || cls} cannot use ${t.plural}` };
  const lv = gearLevel(d);
  if ((+level || 1) < lv) return { ok: false, reason: 'level', msg: `Requires Lv ${lv}` };
  return { ok: true, reason: null, msg: '' };
}
export const MYTHIC_BY_SLOT = {};
for (const s of SLOTS) MYTHIC_BY_SLOT[s] = Object.keys(MYTHIC_EQUIPMENT).filter((id) => MYTHIC_EQUIPMENT[id].slot === s);
export const MYTHIC_IDS = Object.keys(MYTHIC_EQUIPMENT);
/** Mythic weapon per hero class (Battle Pass Premium Lv 100 "your class" weapon). */
export const CLASS_MYTHIC_WEAPON = {};   // (2026-11-01: the Mythic weapons are gone - no class weapon reward)

// ------------------------------------------------------------------ consumables & materials
export const CONSUMABLES = {
  stamina_potion: { name: 'ATpower Potion', use: 'atpower', amount: 5, color: '#5ad0ff', desc: '+5 ATpower (PvP energy). Can go above 20 (max 99).' },   // ids kept (saves); restores ATpower since 2026-10-20
  grand_stamina_potion: { name: 'Grand ATpower Potion', use: 'atpower', amount: 20, color: '#3a8aff', desc: '+20 ATpower (PvP energy). Can go above 20 (max 99).' },
  exp_scroll: { name: 'EXP Scroll', use: 'exp', amount: 500, hero: true, color: '#ffd23f', desc: '+500 EXP to the selected hero.' },
  treasure_box: { name: 'Treasure Box', use: 'box', box: 'treasure', color: '#c88a3a', desc: 'Open it: 1 equipment piece and some materials.' },
  golden_box: { name: 'Golden Treasure Box', use: 'box', box: 'golden', color: '#ffc531', desc: 'Open it: 1-2 blue Lv 10 equipment pieces, materials and maybe a potion.' },
  legendary_box: { name: 'Legendary Equipment Box', use: 'box', box: 'legendary', color: '#ff7ad8', art: 'items/golden_box', tint: '#ff7ad8', desc: 'Open it: 1 guaranteed blue Lv 10 equipment piece.' },
  ap_reset_scroll: { name: 'AP Reset Scroll', use: 'apReset', hero: true, color: '#b65cff', desc: 'Refunds all AP spent by the selected hero.' },
  pet_treat: { name: 'Pet Treat', use: 'treat', amount: 100, hero: true, color: '#ff9ac0', desc: 'A crunchy snack for the selected hero\'s pet. Happy pet = +100 EXP to the hero.' },
  // ---- V5.1 (docs/items_v51.json). use: stamina | exp | levelup | gold | shard | feathers | bpxp | box | key | petEgg |
  //      treat | boost (next adventure, profile.nextRun) | rename | sk | party | snack | stars. rarity = tile frame tint.
  minor_stamina_potion: { name: 'Minor ATpower Potion', use: 'atpower', amount: 2, color: '#7fe08a', desc: '+2 ATpower. A quick sip before the next PvP match.' },
  mega_stamina_potion: { name: 'Mega ATpower Potion', use: 'atpower', amount: 50, color: '#3ac05a', rarity: 'epic', desc: '+50 ATpower! Can go above 20 (max 99).' },
  stamina_cookie: { name: 'ATpower Cookie', use: 'atpower', amount: 3, color: '#e0a050', desc: 'A crunchy lightning-bolt cookie: +3 ATpower.' },
  bubbling_tonic: { name: 'Bubbling Tonic', use: 'atpower', amount: 10, color: '#ff9a3a', rarity: 'rare', desc: 'Fizzy, orange and loud: +10 ATpower.' },
  exp_scroll_small: { name: 'Small EXP Scroll', use: 'exp', amount: 200, hero: true, color: '#9ad0ff', desc: '+200 EXP to the selected hero.' },
  exp_scroll_large: { name: 'Large EXP Scroll', use: 'exp', amount: 2000, hero: true, color: '#ffd23f', rarity: 'rare', desc: '+2,000 EXP to the selected hero.' },
  exp_tome: { name: 'EXP Tome', use: 'exp', amount: 6000, hero: true, color: '#ffe27a', rarity: 'epic', desc: '+6,000 EXP to the selected hero. Heavy reading!' },
  hero_candy: { name: 'Hero Candy', use: 'levelup', hero: true, color: '#ff8ad0', rarity: 'epic', desc: 'Rainbow sugar rush: the selected hero instantly gains 1 level.' },
  gold_pouch: { name: 'Gold Token Pouch', use: 'gold', amount: [300, 700], color: '#c89a4a', desc: 'Open it: 300-700 Gold Tokens.' },
  gold_chest_small: { name: 'Small Gold Chest', use: 'gold', amount: [1500, 2500], color: '#ffc531', rarity: 'rare', desc: 'Open it: 1,500-2,500 Gold Tokens!' },
  star_shard: { name: 'Star Shard', use: 'shard', cost: 10, color: '#c890ff', desc: 'A sliver of a Star Token. Use 10 shards to fuse 1 Star Token.' },
  feather_bundle: { name: 'Silver Token Bundle', use: 'feathers', amount: 25, color: '#ffe08a', desc: '+25 Silver Tokens to spend at the Shrine.' },
  bp_xp_ticket: { name: 'BP XP Ticket', use: 'bpxp', amount: 500, color: '#5a9aff', rarity: 'rare', desc: '+500 Battle Pass XP (half a level).' },
  bp_xp_ticket_gold: { name: 'Golden BP XP Ticket', use: 'bpxp', amount: 2000, color: '#ffc531', rarity: 'legendary', desc: '+2,000 Battle Pass XP (two whole levels!).' },
  wooden_box: { name: 'Wooden Box', use: 'box', box: 'wooden', color: '#a0703c', desc: 'Open it: a Common/Rare piece of gear or a snack, materials and a few Gold Tokens.' },
  silver_box: { name: 'Silver Box', use: 'box', box: 'silver', key: 'key_silver', color: '#c8d4e0', rarity: 'rare', desc: 'LOCKED (Silver Key). Open it: 1-2 blue Lv 10 gear pieces, materials, Gold Tokens and a treat.' },
  mythic_box: { name: 'Mythic Box', use: 'box', box: 'mythic', key: 'key_gold', color: '#ff3d5e', rarity: 'mythic', desc: 'LOCKED (Gold Key). Open it: 1 guaranteed MYTHIC equipment piece!' },
  material_crate: { name: 'Material Crate', use: 'box', box: 'material', key: 'key_bronze', color: '#8a6a3a', desc: 'LOCKED (Bronze Key). Open it: 10-16 materials, rare ones included.' },
  gem_pouch: { name: 'Gem Pouch', use: 'box', box: 'gem', color: '#b65cff', rarity: 'rare', desc: 'Open it: a blue Lv 10 gem and raw gem shards.' },
  boss_pet_egg: { name: 'Boss Beast Egg', use: 'petEgg', color: '#ffb84a', rarity: 'mythic', tradable: false, desc: 'Hatches into a random boss pet.' },   // the Store (data/store.js)
  store_food: { name: 'Harbor Feast Basket', use: 'stamina', amount: 20, color: '#e98a3a', rarity: 'rare', tradable: false, desc: 'A full basket of food: use it for +20 Stamina. Can go above 20 (max 99).' },   // the Store
  pet_egg: { name: 'Pet Egg', use: 'petEgg', color: '#ffe8c0', rarity: 'epic', desc: 'Hatches into a random pet copy (Kitten, Raccoon and Panda are rarer).' },
  pet_food_bowl: { name: 'Pet Food Bowl', use: 'treat', amount: 300, hero: true, color: '#ff9ac0', desc: 'A feast for the selected hero\'s pet. Happy pet = +300 EXP to the hero.' },
  elixir_might: { name: 'Elixir of Might', use: 'boost', boost: 'might', color: '#ff4a3a', rarity: 'rare', desc: 'Next adventure: +15% ATK and M.ATK for your hero.' },
  elixir_guard: { name: 'Elixir of Guard', use: 'boost', boost: 'guard', color: '#3a8aff', rarity: 'rare', desc: 'Next adventure: +20% DEF / M.DEF and +10% HP for your hero.' },
  elixir_swift: { name: 'Elixir of Swiftness', use: 'boost', boost: 'swift', color: '#ffd23f', rarity: 'rare', desc: 'Next adventure: +12% move speed and 8% faster attacks.' },
  elixir_luck: { name: 'Elixir of Luck', use: 'boost', boost: 'luck', color: '#5ac04a', rarity: 'rare', desc: 'Next adventure: +10 LUCKY.' },
  elixir_wisdom: { name: 'Elixir of Wisdom', use: 'boost', boost: 'wisdom', color: '#a04ae0', rarity: 'rare', desc: 'Next adventure: +50% EXP for your adventurer and heroes.' },
  phoenix_feather: { name: 'Phoenix Feather', use: 'boost', boost: 'phoenix', color: '#ff7a2a', rarity: 'legendary', desc: 'Next adventure: the first time your hero falls, they rise again in a burst of flame (60% HP).' },
  lucky_coin: { name: 'Lucky Coin', use: 'boost', boost: 'coin', color: '#ffd23f', desc: 'Next adventure: +50% Gold Tokens from won rooms.' },
  rename_quill: { name: 'Rename Quill', use: 'rename', color: '#8a5aff', desc: 'Opens the adventurer editor so you can pick a brand-new name.' },
  skill_book: { name: 'Skill Book', use: 'sk', amount: 3, hero: true, color: '#5a7aff', rarity: 'epic', desc: '+3 SK (skill points) for the selected hero.' },
  sk_scroll: { name: 'SK Scroll', use: 'sk', amount: 1, hero: true, color: '#9ad0ff', rarity: 'rare', desc: '+1 SK (skill point) for the selected hero.' },
  return_stone: { name: 'Return Stone', use: 'boost', boost: 'return', color: '#5ab8ff', rarity: 'rare', desc: 'Next adventure: if you retreat or fall, you keep 100% EXP (not 70%) and get 1 Stamina back.' },
  camp_lantern: { name: 'Camp Lantern', use: 'boost', boost: 'lantern', color: '#ffb84a', desc: 'Next adventure: +25% Battle Pass XP.' },
  firework: { name: 'Firework', use: 'party', amount: 150, color: '#ff5a7a', desc: 'Launch it over the camp: +150 EXP to EVERY hero you own (below Lv 30)!' },
  cake_slice: { name: 'Strawberry Cake', use: 'snack', atpower: 4, color: '#ff9ac0', desc: 'Sweet and fluffy: +4 ATpower.' },
  hot_cocoa: { name: 'Hot Cocoa', use: 'snack', atpower: 3, color: '#8a5a3a', desc: 'With marshmallows: +3 ATpower.' },
  honey_jar: { name: 'Honey Jar', use: 'treat', amount: 200, hero: true, color: '#ffc531', desc: 'Pets go wild for it: +200 EXP to the selected hero (needs a pet).' },
  apple_pie: { name: 'Apple Pie', use: 'snack', atpower: 5, color: '#e0a050', desc: 'Golden crust: +5 ATpower.' },
  // WAR MAP FOOD (user 2026-11-01: "เสบียง วาดใหม่ให้ดรอปเป็นไอเทม กดใช้งานแทน ... ในหมู่บ้านให้ดรอปเป็นอาหาร เป็นปลา"): the ONLY Stamina items (user-approved).
  // Given only by the war map towers / world villages (game/wp_play.js wpClaim, one per food portion) - never in drops, boxes, shops or the market
  // (use 'stamina' is account-bound). amount = the หลังบ้าน rule `rule` (wpStamina / wpvStamina), else `amount`. Stamina may overfill to 99 (addStamina).
  wp_fruit_basket: { name: 'Supply Fruit Basket', use: 'stamina', amount: 5, rule: 'wpStamina', color: '#e98a3a', rarity: 'rare', tradable: false, wpFood: true,
    desc: 'Supplies from a beacon tower you hold: use it for +5 Stamina. Can go above 20 (max 99).' },
  wp_grilled_fish: { name: 'Village Grilled Fish', use: 'stamina', amount: 5, rule: 'wpvStamina', color: '#d8a050', rarity: 'rare', tradable: false, wpFood: true,
    desc: 'Food from a village you hold: use it for +5 Stamina. Can go above 20 (max 99).' },
  rice_ball: { name: 'Rice Ball', use: 'snack', atpower: 2, color: '#f2efe6', desc: 'A trusty snack: +2 ATpower.' },
  grilled_meat: { name: 'Grilled Meat', th: 'เนื้อย่าง', use: 'snack', atpower: 3, color: '#c8603a', desc: 'Fresh from the butcher: +3 ATpower.' },
  dumpling: { name: 'Dumpling', use: 'snack', atpower: 2, exp: 50, hero: true, color: '#f0e0c0', desc: 'Steamy: +2 ATpower and +50 EXP to the selected hero.' },
  tea_cup: { name: 'Green Tea', use: 'snack', exp: 150, hero: true, color: '#7ac05a', desc: 'Calm focus: +150 EXP to the selected hero.' },
  candy_cane: { name: 'Candy Cane', use: 'snack', atpower: 2, color: '#ff4a4a', desc: 'Minty: +2 ATpower.' },
  gingerbread: { name: 'Gingerbread Hero', use: 'snack', atpower: 3, exp: 80, hero: true, color: '#c8803a', desc: 'He looks brave. +3 ATpower and +80 EXP to the selected hero.' },
  snow_globe: { name: 'Snow Globe', use: 'box', box: 'snow', color: '#bfefff', rarity: 'rare', desc: 'Shake it: winter treats, frost materials, Gold Tokens and a small chance of Mythic winter gear.' },
  present_box: { name: 'Present Box', use: 'box', box: 'present', color: '#ff4a5a', rarity: 'epic', desc: 'Unwrap it: 3-5 surprise goodies, Gold Tokens, and maybe something very shiny.' },
  golden_ticket: { name: 'Golden Ticket', use: 'stars', amount: 2, color: '#ffc531', rarity: 'legendary', desc: 'Neko trades it for 2 Star Tokens. Use it in the Inventory.' },
  key_bronze: { name: 'Bronze Key', use: 'key', opens: 'material_crate', color: '#c87a3a', desc: 'Opens a Material Crate. Use the crate (or this key) in the Inventory.' },
  key_silver: { name: 'Silver Key', use: 'key', opens: 'silver_box', color: '#c8d4e0', rarity: 'rare', desc: 'Opens a Silver Box. Use the box (or this key) in the Inventory.' },
  key_gold: { name: 'Gold Key', use: 'key', opens: 'mythic_box', color: '#ffc531', rarity: 'legendary', desc: 'Opens a Mythic Box. Use the box (or this key) in the Inventory.' },
  moon_cake: { name: 'Moon Cake', use: 'snack', atpower: 3, exp: 300, hero: true, color: '#d0a050', rarity: 'rare', desc: '+3 ATpower and +300 EXP to the selected hero.' },
  // Expeditions (game/expedition.js): not usable from the bag - a party sent to a Mine takes one along (map table, X)
  miners_pickaxe: { name: 'Miner\'s Pickaxe', use: 'tool', color: '#c8d4e0', desc: 'Explore tool: a party sent to a Mine with it digs 60% more ore. Used up per trip. Craft: 3 Iron Ore + 2 Wood at the map table.' },
};
/** V5.1 next-adventure boosts (profile.nextRun -> run.boosts): HUD buff icons + effects (profile.applyRunBoosts / awardRun). */
export const RUN_BOOSTS = {
  might: { name: 'Might', icon: 'items/elixir_might', color: '#ff4a3a', short: '+15% ATK' },
  guard: { name: 'Guard', icon: 'items/elixir_guard', color: '#3a8aff', short: '+20% DEF' },
  swift: { name: 'Swift', icon: 'items/elixir_swift', color: '#ffd23f', short: '+12% SPD' },
  luck: { name: 'Luck', icon: 'items/elixir_luck', color: '#5ac04a', short: '+10 LUCKY' },
  wisdom: { name: 'Wisdom', icon: 'items/elixir_wisdom', color: '#a04ae0', short: '+50% EXP' },
  phoenix: { name: 'Phoenix', icon: 'items/phoenix_feather', color: '#ff7a2a', short: 'Revive x1' },
  coin: { name: 'Lucky Coin', icon: 'items/lucky_coin', color: '#ffd23f', short: '+50% Gold Tokens' },
  return: { name: 'Return Stone', icon: 'items/return_stone', color: '#5ab8ff', short: 'Safe retreat' },
  lantern: { name: 'Lantern', icon: 'items/camp_lantern', color: '#ffb84a', short: '+25% BP XP' },
};
export const BOOST_ORDER = ['might', 'guard', 'swift', 'luck', 'wisdom', 'phoenix', 'coin', 'return', 'lantern'];
/** [{id, ...RUN_BOOSTS[id], n}] of a run (run.boosts) or a profile's queued boosts (p.nextRun). */
export function boostList(src) {
  const b = src && typeof src === 'object' ? (src.boosts || src.nextRun || (src.players || src.heroes ? {} : src)) : {};
  return BOOST_ORDER.filter((id) => b[id] > 0).map((id) => Object.assign({ id, n: b[id] }, RUN_BOOSTS[id]));
}
export const MATERIALS = {
  wood: { name: 'Wood', color: '#a0703c', biomes: ['forest', 'mire'], desc: 'Sturdy planks for future crafting.' },
  iron_ore: { name: 'Iron Ore', color: '#8a8a94', biomes: ['castle', 'volcano'], desc: 'Heavy grey ore.' },
  leather: { name: 'Leather', color: '#8a5a2a', biomes: ['forest', 'desert'], desc: 'Tough hide.' },
  crystal_shard: { name: 'Crystal Shard', color: '#7fe8ff', biomes: ['crystal', 'snow', 'rift'], desc: 'Hums with a faint light.' },
  herb: { name: 'Herb', color: '#5ac04a', biomes: ['forest', 'mire'], desc: 'Smells like a healing potion waiting to happen.' },
  monster_fang: { name: 'Monster Fang', color: '#f0e6d0', biomes: ['castle', 'snow', 'volcano'], desc: 'Pointy trophy of a defeated foe.' },
  gold_dust: { name: 'Gold Dust', color: '#ffd23f', biomes: ['desert', 'sky'], desc: 'Glittering and a little sneezy.' },
  ancient_rune: { name: 'Ancient Rune', color: '#b65cff', biomes: ['rift', 'sky', 'crystal'], desc: 'Old magic scratched in stone.', rare: true },
  slime_gel: { name: 'Slime Gel', color: '#7fe07f', biomes: ['forest', 'mire'], desc: 'Wobbly. Do not eat.' },
  bone: { name: 'Bone', color: '#efe6d0', biomes: ['castle', 'rift', 'desert'], desc: 'Rattles when shaken.' },
  cloth: { name: 'Cloth', color: '#d0c0e0', biomes: ['castle', 'sky'], desc: 'Soft fabric scraps.' },
  // ---- V5.1 materials (docs/items_v51.json): rarity common | rare | epic | legendary (drop weight + tile tint), price = sell Gold
  copper_ore: { name: 'Copper Ore', color: '#c87a4a', biomes: ['desert', 'castle'], rarity: 'common', price: 8, desc: 'Soft, orange and easy to dig.' },
  silver_ore: { name: 'Silver Ore', color: '#c8d4e0', biomes: ['snow', 'castle'], rarity: 'common', price: 15, desc: 'Cool grey ore with a bright streak.' },
  gold_ore: { name: 'Gold Ore', color: '#ffd23f', biomes: ['desert', 'sky'], rarity: 'rare', price: 35, desc: 'Neko gets very interested when you carry this.' },
  mithril_ore: { name: 'Mithril Ore', color: '#9ad8ff', biomes: ['crystal', 'sky'], rarity: 'epic', price: 90, desc: 'Blue-silver and feather light.' },
  coal: { name: 'Coal', color: '#3a3a42', biomes: ['volcano', 'castle'], rarity: 'common', price: 5, desc: 'Burns long and warm.' },
  ruby_shard: { name: 'Ruby Shard', color: '#e0304a', biomes: ['volcano', 'desert'], rarity: 'rare', price: 30, desc: 'A raw red gem chip.' },
  sapphire_shard: { name: 'Sapphire Shard', color: '#3a6aff', biomes: ['crystal', 'snow'], rarity: 'rare', price: 30, desc: 'A raw blue gem chip.' },
  emerald_shard: { name: 'Emerald Shard', color: '#3ac060', biomes: ['forest', 'mire'], rarity: 'rare', price: 30, desc: 'A raw green gem chip.' },
  amethyst_shard: { name: 'Amethyst Shard', color: '#a04ae0', biomes: ['rift', 'crystal'], rarity: 'rare', price: 30, desc: 'A raw purple gem chip.' },
  topaz_shard: { name: 'Topaz Shard', color: '#ffc531', biomes: ['desert', 'sky'], rarity: 'rare', price: 30, desc: 'A raw yellow gem chip.' },
  diamond: { name: 'Diamond', color: '#e8f8ff', biomes: ['crystal'], rarity: 'legendary', price: 300, desc: 'Sparkles even in the dark. Very valuable.' },
  pearl: { name: 'Pearl', color: '#f6f0ff', biomes: ['mire', 'sky'], rarity: 'epic', price: 80, desc: 'Smooth, white and perfectly round.' },
  coral: { name: 'Red Coral', color: '#ff6a5a', biomes: ['mire'], rarity: 'rare', price: 25, desc: 'A branch from a faraway reef.' },
  seashell: { name: 'Seashell', color: '#ffd8c0', biomes: ['mire', 'desert'], rarity: 'common', price: 6, desc: 'Hold it to your ear: waves!' },
  sand_glass: { name: 'Sea Glass', color: '#9af0e0', biomes: ['desert', 'mire'], rarity: 'common', price: 10, desc: 'Frosted green glass, smoothed by the sea.' },
  obsidian_chunk: { name: 'Obsidian Chunk', color: '#2a1e3a', biomes: ['volcano'], rarity: 'rare', price: 28, desc: 'Glossy volcanic glass, sharp edges.' },
  magma_core: { name: 'Magma Core', color: '#ff6a1a', biomes: ['volcano'], rarity: 'epic', price: 95, desc: 'Still warm. Keep away from the tent.' },
  frost_crystal: { name: 'Frost Crystal', color: '#9ae0ff', biomes: ['snow', 'crystal'], rarity: 'rare', price: 32, desc: 'Never melts, never stops being cold.' },
  storm_feather: { name: 'Storm Feather', color: '#5a8aff', biomes: ['sky'], rarity: 'epic', price: 85, desc: 'Crackles with static. Do not pet.' },
  griffin_feather: { name: 'Griffin Feather', color: '#fff1c8', biomes: ['sky', 'castle'], rarity: 'epic', price: 100, desc: 'White and gold, from a proud griffin.' },
  dragon_scale: { name: 'Dragon Scale', color: '#d03a2a', biomes: ['volcano', 'rift'], rarity: 'legendary', price: 260, desc: 'Harder than steel, hotter than soup.' },
  troll_hide: { name: 'Troll Hide', color: '#5a8a3a', biomes: ['mire', 'forest'], rarity: 'rare', price: 26, desc: 'Thick, green and a bit smelly.' },
  wolf_pelt: { name: 'Wolf Pelt', color: '#9a9aa4', biomes: ['snow', 'forest'], rarity: 'common', price: 14, desc: 'Warm grey fur.' },
  spider_silk: { name: 'Spider Silk', color: '#e8e8f8', biomes: ['forest', 'rift'], rarity: 'rare', price: 24, desc: 'Strong as wire, light as air.' },
  slime_core: { name: 'Slime Core', color: '#7fe07f', biomes: ['forest', 'mire'], rarity: 'common', price: 12, desc: 'The squishy heart of a slime. It wobbles.' },
  mushroom_cap: { name: 'Mushroom Cap', color: '#e0483a', biomes: ['forest', 'mire'], rarity: 'common', price: 6, desc: 'Red with white spots. Probably not for soup.' },
  glow_moss: { name: 'Glow Moss', color: '#b8ff7a', biomes: ['mire', 'crystal'], rarity: 'common', price: 9, desc: 'Lights up a dark pocket.' },
  swamp_lily: { name: 'Swamp Lily', color: '#b07aff', biomes: ['mire'], rarity: 'rare', price: 22, desc: 'Blooms only in the murkiest water.' },
  cactus_flower: { name: 'Cactus Flower', color: '#ff8ac0', biomes: ['desert'], rarity: 'rare', price: 22, desc: 'A pink surprise on a prickly plant.' },
  sakura_petal: { name: 'Sakura Petals', color: '#ffc0d8', biomes: ['sky', 'forest'], rarity: 'common', price: 10, desc: 'A handful of spring.' },
  ancient_bone: { name: 'Ancient Bone', color: '#efe0c0', biomes: ['castle', 'desert', 'rift'], rarity: 'rare', price: 28, desc: 'Carved with symbols nobody remembers.' },
  skull_fragment: { name: 'Skull Fragment', color: '#e8e0d0', biomes: ['castle', 'rift'], rarity: 'common', price: 12, desc: 'Spooky, but mostly harmless now.' },
  ghost_essence: { name: 'Ghost Essence', color: '#d8f0ff', biomes: ['castle', 'rift'], rarity: 'epic', price: 75, desc: 'A pale wisp in a vial. It sighs sometimes.' },
  shadow_dust: { name: 'Shadow Dust', color: '#6a3a9a', biomes: ['rift'], rarity: 'rare', price: 34, desc: 'Darkness you can pour.' },
  star_dust: { name: 'Star Dust', color: '#fff4a8', biomes: ['sky', 'crystal'], rarity: 'epic', price: 110, desc: 'Fell from a shooting star. Sparkly!' },
  moon_stone: { name: 'Moonstone', color: '#e0e8ff', biomes: ['snow', 'sky'], rarity: 'epic', price: 90, desc: 'Glows softly at night.' },
  sun_stone: { name: 'Sunstone', color: '#ffa03a', biomes: ['desert', 'volcano'], rarity: 'epic', price: 90, desc: 'Warm as a summer afternoon.' },
  rune_stone: { name: 'Rune Stone', color: '#9a9aa4', biomes: ['castle', 'rift'], rarity: 'rare', price: 40, desc: 'A carved rune still faintly glowing.' },
  magic_ink: { name: 'Magic Ink', color: '#4a6aff', biomes: ['castle', 'crystal'], rarity: 'rare', price: 30, desc: 'Writes by itself if you let it.' },
  parchment: { name: 'Parchment', color: '#efe2c4', biomes: ['castle', 'desert'], rarity: 'common', price: 6, desc: 'Fresh sheets for scrolls and maps.' },
  oak_plank: { name: 'Oak Plank', color: '#a0703c', biomes: ['forest'], rarity: 'common', price: 7, desc: 'Solid oak, smells like the woods.' },
  iron_ingot: { name: 'Iron Ingot', color: '#8a8a94', biomes: ['castle', 'volcano'], rarity: 'common', price: 18, desc: 'Smelted and ready for the anvil.' },
  gold_ingot: { name: 'Gold Ingot', color: '#ffd23f', biomes: ['desert', 'castle'], rarity: 'epic', price: 120, desc: 'A whole bar of gold. Neko is purring.' },
  mithril_ingot: { name: 'Mithril Ingot', color: '#9ad8ff', biomes: ['crystal', 'sky'], rarity: 'legendary', price: 240, desc: 'The finest metal in the world.' },
  silk_thread: { name: 'Silk Thread', color: '#ff9ad0', biomes: ['sky', 'castle'], rarity: 'common', price: 12, desc: 'A spool of rainbow thread.' },
  leather_strap: { name: 'Leather Strap', color: '#8a5a2a', biomes: ['forest', 'desert'], rarity: 'common', price: 10, desc: 'Buckled and sturdy.' },
  beast_horn: { name: 'Beast Horn', color: '#e0d0b0', biomes: ['snow', 'volcano', 'desert'], rarity: 'rare', price: 26, desc: 'A curved trophy horn.' },
  venom_sac: { name: 'Venom Sac', color: '#7ad04a', biomes: ['mire', 'rift'], rarity: 'rare', price: 24, desc: 'Handle with gloves.' },
  honeycomb: { name: 'Honeycomb', color: '#ffc531', biomes: ['forest'], rarity: 'common', price: 12, desc: 'Sticky, sweet, buzz-free (now).' },
  phoenix_ash: { name: 'Phoenix Ash', color: '#ff8a3a', biomes: ['volcano', 'sky'], rarity: 'legendary', price: 280, desc: 'Still glowing. Life itself, in a pinch of ash.' },
  // ---- V9 Explore Volumes 2-4 (docs/STORY_V9.md Appendix A). vol = first Explore volume (map page) of the material: it is
  //      gathered on that page's places / trips / story rooms and only joins RANDOM rolls that ask for that volume or a
  //      later one (rollMaterials opts.vol, materialRollable), so roguelite rooms, boxes and Vol 1 keep their old tables.
  //      biomes = the arena biomes of the places that give it (data/expeditions.js LOCATION_ROOMS). Icons: items/<id>
  //      (prompts_v9/items_v9_a/b.txt); until the art lands hub_ui.itemTile draws the material glyph in `color`.
  //      sea_glass is named 'Sea Glass Pebbles': the Vol 1 material sand_glass is already called 'Sea Glass'.
  bamboo: { name: 'Bamboo Stalk', color: '#7ac04a', biomes: ['forest', 'mire', 'castle'], rarity: 'common', price: 8, vol: 2, desc: 'Three green stalks tied with a red string. Hollow, light and good for everything.' },
  ink_stone: { name: 'Inkstone', color: '#3a3448', biomes: ['crystal', 'castle', 'rift'], rarity: 'rare', price: 36, vol: 2, desc: 'A carved black slab with a little pool of glossy ink. A tiny dragon guards the edge.' },
  sea_glass: { name: 'Sea Glass Pebbles', color: '#5ad0c0', biomes: ['desert', 'mire', 'sky'], rarity: 'common', price: 10, vol: 3, desc: 'Smooth frosted pebbles of teal, green and blue glass from the Neverdawn Sea.' },
  kraken_ink: { name: 'Kraken Ink', color: '#3a2a7a', biomes: ['crystal', 'rift'], rarity: 'rare', price: 38, vol: 3, desc: 'Deep-indigo ink swirling in a corked bottle. Something with tentacles wants it back.' },
  paper_scrap: { name: 'Paper Scrap', color: '#efe6d0', biomes: ['castle', 'snow', 'sky'], rarity: 'common', price: 6, vol: 4, desc: 'Crumpled cream scraps from the Great Library. Some still remember their words.' },
  star_ink: { name: 'Star Ink', color: '#2a3a8a', biomes: ['sky', 'snow', 'rift'], rarity: 'epic', price: 120, vol: 4, desc: 'Midnight-blue ink with tiny stars swimming inside. It only writes true things.' },
  torn_page: { name: 'Torn Page', color: '#e8d49a', biomes: ['castle', 'rift'], rarity: 'rare', price: 45, vol: 2, desc: 'A page torn out of a story, its edges glowing gold. It wants to go home.' },
  // ---- STORY mode (docs/design/story_territory_worldboss.md §3.7): Old Blackback's fang (Chapter 1 boss first clear, rare
  //      boss replay drop, 30-star chest). noRoll = never in random material rolls. Later: Territory Garrison Lv 5 material.
  blackback_fang: { name: 'Blackback Fang', color: '#f2ead8', biomes: [], rarity: 'epic', price: 120, noRoll: true, desc: 'A huge curved fang on a leather cord. Old Blackback let it go when the troop went home. Proof that you are a Ridge Keeper.' },
  frostmane_tuft: { name: 'Frostmane Tuft', color: '#dfe9f2', biomes: [], rarity: 'epic', price: 160, noRoll: true, desc: 'A thick tuft of silver mane, tied with a blue-grey band. Frostmane left it at the Moon Pool when the white troop went home. Proof that you are a Glowwood Warden.' },
  colossus_fang: { name: 'Colossus Fang', color: '#f4e2c8', biomes: [], rarity: 'legendary', price: 300, noRoll: true, desc: 'A huge curved fang with a cracked bronze ring, as long as your arm. The Red Colossus put it down in front of the camp. Proof that you are a Colossus Breaker.' },
  // ---- Blacksmith forge (src/game/forge.js, scenes/forge.js). noRoll = never part of random material rolls (boxes /
  //      rooms / trips keep their old tables); they come from the smith's Exchange tab and boss drops (scrolls).
  emberstone: { name: 'Emberstone', color: '#5a6aff', biomes: [], rarity: 'rare', price: 60, noRoll: true, forge: true, desc: 'A deep-blue crystal with a spark of forge fire inside. The blacksmith uses 1 per WEAPON upgrade attempt.' },
  elustone: { name: 'Elustone', color: '#5ad0b0', biomes: [], rarity: 'rare', price: 60, noRoll: true, forge: true, desc: 'A sea-green guardian crystal that hardens whatever it touches. The blacksmith uses 1 per ARMOR / CLOAK / RING / ACCESSORY / GEM upgrade attempt.' },
  sun_ore: { name: 'Sun Ore', color: '#ffb030', biomes: [], rarity: 'rare', price: 40, noRoll: true, forge: true, desc: 'A warm golden nugget. 1 Sun Ore rerolls all random options of a piece of equipment.' },
  anti_break_scroll: { name: 'Anti-Break Scroll', color: '#b65cff', biomes: [], rarity: 'epic', price: 150, noRoll: true, forge: true, desc: 'Protects equipment during a +5..+10 upgrade: a failed attempt keeps the item (the scroll is used up). Bosses drop it (12%).' },
  option_lock_scroll: { name: 'Option Lock Scroll', color: '#ffc531', biomes: [], rarity: 'epic', price: 150, noRoll: true, forge: true, desc: 'Locks one random-option slot so it stays the same for one reroll (the scroll is used up). Bosses drop it (12%).' },
};
MATERIALS.ancient_rune.rarity = 'rare';
// JOB STARTER BOXES (user 2026-10-30: "กล่องเริ่มต้น ให้ทุกอาชีพเริ่มต้น เปิดแล้วได้อุปกรณ์สวมใส่ครบเซ็ต ขายกล่องละ 80 Star Token"; NOT the Yellow
// Turban set: "ไม่ได้ขายผ้าเหลือง"): Neko's Star tab (data/shop.js STAR_OFFERS); opening one puts the job's full Lv 1 BASIC set (its starter weapon
// + padded coat, straw cape, copper ring, wooden charm, plain jade - data/yt_items.js YT_BASIC) into the wearable bag profile.huntBags.yt.gear
// (game/inventory.js useItem 'jobBox'). Icons items/starter_box_<job>.png (assets/src/starter_box).
export const STARTER_BOX_JOBS = [['SW', 'Swordsman', '#e0503a'], ['SP', 'Spearman', '#3a7aff'], ['SH', 'Shieldman', '#3aa89a'], ['MC', 'Merchant', '#ffc531'],
  ['AC', 'Archer', '#5ac04a'], ['AS', 'Assassin', '#a04ae0'], ['GU', 'Gunner', '#ff8a2a'], ['BM', 'Bomber', '#c8402a'], ['AD', 'Mage & Acolyte', '#4ad0e0']];
export const starterBoxId = (job) => 'starter_box_' + String(job).toLowerCase();
/** Forge level of the pieces a starter box gives, by slot (user 2026-10-30: "ปรับให้ อาวุธและเกราะ+4"); other slots +0. */
export const STARTER_BOX_PLUS = { weapon: 4, armor: 4 };
/** The basic piece ids a job's starter box gives: [job weapon, coat, cape, ring, charm, jade]. */
export function starterBoxGear(job) {
  const w = Object.values(YT_BASIC).find((g) => g.slot === 'weapon' && g.job === job);
  return w ? [w.id].concat(Object.values(YT_BASIC).filter((g) => g.job === 'ALL').map((g) => g.id)) : [];
}
for (const [job, nm, color] of STARTER_BOX_JOBS) {
  const w = Object.values(YT_BASIC).find((g) => g.slot === 'weapon' && g.job === job);
  CONSUMABLES[starterBoxId(job)] = { name: `${nm} Starter Box`, use: 'jobBox', job, color, rarity: 'epic',
    desc: `Open it: a full starter set for the ${nm} job - +4 ${w ? w.name : 'job weapon'}, +4 Padded Coat, Straw Cape, Copper Ring, Wooden Charm and Plain Jade (6 wearable pieces).` };
}
Object.assign(CONSUMABLES, BOSS_CONSUMABLES);   // DRAFT boss boosts
Object.assign(MATERIALS, BOSS_MATERIALS);   // DRAFT boss trophies (noRoll)
for (const id in CONSUMABLES) Object.assign(CONSUMABLES[id], { id, kind: 'consumable', icon: CONSUMABLES[id].art || 'items/' + id });
// V4 (GDD_V4 §8): Gold. Not a bag item — profile.storeEntry adds a {id: 'gold_coin', n} entry to profile.gold, so loot /
// box lists can carry gold and show it as a coin tile.
export const GOLD_ID = 'gold_coin';
export const GOLD = { id: GOLD_ID, name: 'Gold Token', kind: 'currency', icon: 'items/gold_coin', color: '#ffd23f', desc: "Shiny coins. Spend them at Neko's shop in the camp." };
// V4.1: Star Token (premium currency, items/star_token). Also a pseudo item: storeEntry({id:'star_token', n}) adds to
// profile.stars; earned per boss / victory / first win of the day (profile.computeRunStars), spent in Neko's Star tab.
export const STAR_ID = 'star_token';
export const STAR = { id: STAR_ID, name: 'Star Token', kind: 'currency', icon: 'items/star_token', color: '#c890ff', desc: "A seven-colour crystal star. Comes from daily rewards, expeditions and the Battle Pass; Neko's Star tab takes them." };
/** Gold found inside opened boxes [min, max]. */
export const BOX_GOLD = { treasure: [30, 80], golden: [120, 260], wooden: [20, 60], silver: [150, 320], snow: [60, 160], present: [100, 300] };
export function rollBoxGold(rand, box = 'treasure') { const [a, b] = BOX_GOLD[box] || BOX_GOLD.treasure; return Math.round((a + (b - a) * rand()) / 5) * 5; }
for (const id in MATERIALS) Object.assign(MATERIALS[id], { id, kind: 'material', icon: 'items/' + id });
// the YELLOW TURBAN materials (data/yt_items.js) live in the MAIN bag (user 2026-10-29: "แร่ต่างๆที่ได้จากหน้าผ้าเหลืองหายไปไหนหมดไม่เข้ากระเป๋าหลัก"):
// Chapter 1 drops store them here and the smith's Yellow Turban Set bench crafts from here (game/qilin_hunt.js)
const YT_RARITY = { common: 'common', token: 'rare', rare: 'rare', legend: 'legendary' };
for (const id in EX_MATS) if (!MATERIALS[id]) MATERIALS[id] = { id, kind: 'material', name: EX_MATS[id].name, th: EX_MATS[id].th, icon: 'items/ex/' + id, color: EX_MATS[id].from === 'zombie' ? '#7aff8a' : '#7ad8ff',
  rarity: YT_RARITY[EX_MATS[id].tier] || 'common', noRoll: true, desc: EX_MATS[id].from === 'tiger' ? 'Tiger event material: crafts the Tiger King Set at the smith.' : EX_MATS[id].from === 'panda' ? 'Panda event material: crafts the Panda Master Set at the smith.' : EX_MATS[id].from === 'zombie' ? 'Zombie Mine material: crafts green armour at the smith.' : 'Waterfall Cave material: crafts rings and charms at the smith.' };
// the QILIN materials live in the main bag too (user 2026-11-01: the Qilin Raid event loot must really reach the player - game/qilin_event.js)
for (const id in QILIN_MATS) if (!MATERIALS[id]) MATERIALS[id] = { id, kind: 'material', name: QILIN_MATS[id].name, th: QILIN_MATS[id].th, icon: 'items/qilin/' + id, color: '#7ae0c8',
  rarity: YT_RARITY[QILIN_MATS[id].tier] || 'common', noRoll: true, desc: 'Qilin material: dropped by the Qilin Raid event.' };
for (const id in YT_MATS) if (!MATERIALS[id]) MATERIALS[id] = { id, kind: 'material', name: YT_MATS[id].name, th: YT_MATS[id].th, icon: 'items/yt/' + id, color: '#ffd84a',
  rarity: YT_RARITY[YT_MATS[id].tier] || 'common', noRoll: true, desc: 'Yellow Turban material: crafts the Yellow Turban Set at the smith.' };

/** DRAFT item (data/boss_items.js, user 2026-10-21): editable in the back office Items tab, kept out of the game's lists
 *  (Book, Central Market, test bags) until its `draft` flag is removed. */
export function isDraftItem(x) { const d = itemDef(x); return !!(d && d.draft); }
/** Definition of an item id, base id or instance. */
export function itemDef(x) {
  const id = typeof x === 'string' ? x : x && (x.base || x.id);
  return EQUIPMENT[id] || CONSUMABLES[id] || MATERIALS[id] || (id === GOLD_ID ? GOLD : id === STAR_ID ? STAR : null);
}
/** Inventory tab of an id / entry: 'equipment' | 'consumable' | 'material' ('currency' for gold — never stored in the bag). */
export function tabOf(x) {
  if (x && typeof x === 'object' && x.base) return 'equipment';
  const d = itemDef(x);
  return d ? (d.kind === 'equipment' ? 'equipment' : d.kind) : 'material';
}
export function itemName(x) {
  const d = itemDef(x);
  const n = x && typeof x === 'object' && x.base ? enhanceLevel(x) : 0;   // Blacksmith: "+7 Knight Sword"
  if (x && x.hunt && x.name) return (n > 0 ? `+${n} ` : '') + x.name;   // a Yellow Turban piece in the forge (game/hunt_equip.js)
  return (n > 0 ? `+${n} ` : '') + (d ? d.name : String((x && (x.base || x.id)) || x || '?'));
}
export function rarityOf(x) { return RARITIES[(x && x.rarity) || 'common'] || RARITIES.common; }
/** V5.1: rarity shown for any entry: equipment rarity, or a consumable / material's own `rarity` (null = plain stack). */
export function entryRarity(x) {
  if (!x) return null;
  if (typeof x === 'object' && x.base) return rarityOf(x);
  const d = itemDef(x), r = d && (d.rarity || (d.kind === 'material' && d.rare ? 'rare' : null));
  return r && r !== 'common' && RARITIES[r] ? RARITIES[r] : null;
}
export function itemIcon(x) { const d = itemDef(x); return d ? d.icon : 'items/missing'; }

/** [{key, label, value, text}] for the tooltip (ordered). */
export function statLines(item) {
  // Blacksmith: equipment shows its stats WITH the +N upgrade bonus (random options are listed separately: optionText)
  const s = (item && item.base && enhanceLevel(item) ? forgedStats(item, false) : item && item.stats) || {};
  const out = [];
  for (const k of STAT_ORDER.concat(['crit', 'lds'])) {
    const v = s[k];
    if (!v) continue;
    const txt = k === 'aspd' ? `${v < 0 ? '-' : '+'}${Math.abs(v).toFixed(2)}s` : k === 'crit' ? `+${Math.round(v * 100)}%` : k === 'lds' ? `+${(+v).toFixed(1)}` : `${v > 0 ? '+' : ''}${v}`;
    out.push({ key: k, label: STAT_NAMES[k] || k.toUpperCase(), value: v, text: txt });
  }
  return out;
}

// ------------------------------------------------------------------ Blacksmith: +1..+10 upgrades and random options
// Instance fields (saved in the profile, both optional = old saves load unchanged):
//   plus: 0..10            upgrade level (src/game/forge.js upgrade rules)
//   opts: [{k, v}] x 0..3  random options (slot 1 main stat, slot 2 combat stat, slot 3 special): MTW hero-sheet keys, v an
//         integer (OPTION_POOLS below; ASPD = hundredths of a second faster). stats.js itemStats(item) adds the +N upgrade; the
//         options reach the hero page and the battle through optionBonus (see OPTION_POOLS).
export const ENHANCE_MAX = 12;   // data cap; the forge allows +10, +12 at Bruno Bond Lv 5 (game/forge.js maxPlus)
/** Upgrade level of an instance (0..10). */
export function enhanceLevel(item) { const n = Math.floor(+(item && item.plus) || 0); return Math.max(0, Math.min(ENHANCE_MAX, n)); }
const r3 = (v) => Math.round(v * 1000) / 1000;
/** Each + level (user 2026-11-09): a weapon adds exactly this much atk + matk (Damage, M.Dmg); every other piece def + mdef (Armor, M.Def). Nothing else. */
export const ENHANCE_FLAT = 5;
/** Stat bonus of the +N upgrade only. */
export function enhanceStats(item) {
  const n = enhanceLevel(item), out = {};
  if (!n) return out;
  const dd = item && item.base ? EQUIPMENT[item.base] : null;
  const keys = ((item && item.slot) || (dd && dd.slot)) === 'weapon' ? ['atk', 'matk'] : ['def', 'mdef'];
  for (const k of keys) out[k] = ENHANCE_FLAT * n;
  return out;
}
/** Random-option pools per slot: [key, min, max] (integers). MTW pools (user 2026-11-01), keys = the hero-sheet keys of
 *  src/mtw/stats.js (BASE / COMBAT) + the 3 target kinds:
 *    slot 1 main stats    STR / AGI / INT / LUK / HP / DEF / DEX / SPD +1..10   (count like spent stat points: mtw/hero_sheet.js sheetStats)
 *    slot 2 combat stats  MaxHP / Damage / M.Dmg / Armor / M.Def / Hit / Flee +10..50   (flat on the hero page: profile.battleSheet)
 *    slot 3 special       Critical / Lucky / Block / Counter +1..5 (% points, flat on the page), Speed +10..50 (flat),
 *                         ASPD 5..10 = basic attacks 0.05..0.10 s faster (game/player.js), monster / boss / human +1..10 % damage vs
 *                         monsters / bosses / heroes (PvP, Bot Battle) (game/combat.js through computeStats().forge)
 *  Battle: game/stats.js computeStats (optionBonus) gives the same numbers as the hero page. */
export const OPTION_POOLS = [
  [['STR', 1, 10], ['AGI', 1, 10], ['INT', 1, 10], ['LUK', 1, 10], ['HP', 1, 10], ['DEF', 1, 10], ['DEX', 1, 10], ['SPD', 1, 10]],
  [['MaxHP', 10, 50], ['Damage', 10, 50], ['M.Dmg', 10, 50], ['Armor', 10, 50], ['M.Def', 10, 50], ['Hit', 10, 50], ['Flee', 10, 50]],
  [['Critical', 1, 5], ['Lucky', 1, 5], ['ASPD', 5, 10], ['Block', 1, 5], ['Counter', 1, 5], ['Speed', 10, 50], ['monster', 1, 10], ['boss', 1, 10], ['human', 1, 10]],
];
export const OPTION_SLOTS = OPTION_POOLS.length;
/** key -> {en, th, kind: 'base' | 'sheet' | 'aspd' | 'race', pct (shown with %)} */
export const OPTION_INFO = {
  STR: { en: 'STR', th: 'พลังกาย', kind: 'base' }, AGI: { en: 'AGI', th: 'ว่องไว', kind: 'base' }, INT: { en: 'INT', th: 'ปัญญา', kind: 'base' },
  LUK: { en: 'LUK', th: 'โชค', kind: 'base' }, HP: { en: 'HP', th: 'พลังชีวิต', kind: 'base' }, DEF: { en: 'DEF', th: 'ป้องกัน', kind: 'base' },
  DEX: { en: 'DEX', th: 'แม่นยำ', kind: 'base' }, SPD: { en: 'SPD', th: 'ความเร็ว', kind: 'base' },
  MaxHP: { en: 'MaxHP', th: 'เลือดสูงสุด', kind: 'sheet' }, Damage: { en: 'Damage', th: 'พลังโจมตี', kind: 'sheet' },
  'M.Dmg': { en: 'M.Dmg', th: 'พลังเวท', kind: 'sheet' }, Armor: { en: 'Armor', th: 'เกราะ', kind: 'sheet' },
  'M.Def': { en: 'M.Def', th: 'ต้านเวท', kind: 'sheet' }, Hit: { en: 'Hit', th: 'ความแม่น', kind: 'sheet' }, Flee: { en: 'Flee', th: 'หลบหลีก', kind: 'sheet' },
  Critical: { en: 'Critical', th: 'คริติคอล', kind: 'sheet', pct: true }, Lucky: { en: 'Lucky', th: 'ดวง (ต้านคริ)', kind: 'sheet', pct: true },
  Block: { en: 'Block', th: 'บล็อก', kind: 'sheet', pct: true }, Counter: { en: 'Counter', th: 'สวนกลับ', kind: 'sheet', pct: true },
  Speed: { en: 'Speed', th: 'ความเร็วเดิน', kind: 'sheet' }, ASPD: { en: 'ASPD', th: 'ความเร็วโจมตี', kind: 'aspd' },
  monster: { en: 'Damage vs Monsters', th: 'ดาเมจใส่มอนสเตอร์', kind: 'race', pct: true },
  boss: { en: 'Damage vs Bosses', th: 'ดาเมจใส่บอส', kind: 'race', pct: true },
  human: { en: 'Damage vs Heroes', th: 'ดาเมจใส่ขุนพล (PvP)', kind: 'race', pct: true },
};
export const OPTION_NAMES = Object.fromEntries(Object.entries(OPTION_INFO).map(([k, v]) => [k, v.en]));
export const OPTION_NAMES_TH = Object.fromEntries(Object.entries(OPTION_INFO).map(([k, v]) => [k, v.th]));
/** Slot headers of the forge Options tab: [en, th]. */
export const OPTION_SLOT_NAMES = [
  ['Slot 1  ·  Main stat +1~10', 'ช่อง 1 ค่าหลัก'],
  ['Slot 2  ·  Combat stat +10~50', 'ช่อง 2 ค่ารอง'],
  ['Slot 3  ·  Special (%, s, Speed)', 'ช่อง 3 พิเศษ'],
];
/** Special options that are not sheet stats: % more damage vs normal monsters / bosses / heroes (PvP, Bot Battle). */
export const RACE_OPTIONS = ['monster', 'boss', 'human'];
// OLD SAVES (TK4 pools: str agi int luk | hp atk matk def mdef spd | crit lucky aspd lds monster boss human): an old key is read as the
// closest new key of the SAME slot, its value moved proportionally from the old range into the new one (atk 1..10 -> Damage 10..50,
// hp 10..100 -> MaxHP 10..50, str 7 -> STR 7, aspd 7 -> ASPD 7). An old key with no same-slot match (spd in slot 2, lds in slot 3) or
// any unknown key is REROLLED in that slot with a seed made from the piece (uid / base) + slot + the old entry, so every read gives the
// same new option; inventory.js writes the result back once per load (migrateItemOptions). Empty slots stay empty; the piece is kept.
export const LEGACY_OPTIONS = {
  str: [0, 'STR', 1, 10], agi: [0, 'AGI', 1, 10], int: [0, 'INT', 1, 10], luk: [0, 'LUK', 1, 10],
  hp: [1, 'MaxHP', 10, 100], atk: [1, 'Damage', 1, 10], matk: [1, 'M.Dmg', 1, 10], def: [1, 'Armor', 1, 10], mdef: [1, 'M.Def', 1, 10],
  crit: [2, 'Critical', 1, 5], lucky: [2, 'Lucky', 1, 5], aspd: [2, 'ASPD', 5, 10],
};
const optHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** One stored option entry of slot i -> a valid {k, v} (see OLD SAVES above), or null for an empty slot. */
export function fixOption(e, i, item = null) {
  if (!e || typeof e !== 'object') return null;
  const pool = OPTION_POOLS[i];
  if (!pool) return null;
  const def = pool.find((q) => q[0] === e.k);
  if (def) { const v = Math.round(+e.v); return { k: e.k, v: Math.max(def[1], Math.min(def[2], Number.isFinite(v) ? v : def[1])) }; }
  const L = Object.prototype.hasOwnProperty.call(LEGACY_OPTIONS, e.k) ? LEGACY_OPTIONS[e.k] : null;
  if (L && L[0] === i) {
    const nd = pool.find((q) => q[0] === L[1]), v0 = Number.isFinite(+e.v) ? +e.v : L[2];
    const f = (Math.max(L[2], Math.min(L[3], v0)) - L[2]) / (L[3] - L[2]);
    return { k: nd[0], v: Math.max(nd[1], Math.min(nd[2], Math.round(nd[1] + f * (nd[2] - nd[1])))) };
  }
  return rollOption(makeRand(optHash(`${(item && (item.uid || item.base)) || ''}|${i}|${e.k}|${e.v}`)), i);
}
/** Clean option list of an instance: valid MTW options (clamped to the pool ranges), old TK4 keys migrated (fixOption). */
export function itemOptions(item) {
  const o = item && item.opts;
  if (!Array.isArray(o)) return [];
  const out = [];
  for (let i = 0; i < Math.min(OPTION_SLOTS, o.length); i++) out.push(fixOption(o[i], i, item));
  return out;
}
/** Old saves: rewrite item.opts with the migrated entries. -> true when something changed. Never throws, never drops the item. */
export function migrateItemOptions(item) {
  try {
    if (!item || !Array.isArray(item.opts)) return false;
    const next = itemOptions(item);
    if (JSON.stringify(next) === JSON.stringify(item.opts)) return false;
    item.opts = next; return true;
  } catch (e) { return false; }
}
/** Roll one option for slot i. */
export function rollOption(rand, i) {
  const pool = OPTION_POOLS[i], [k, a, b] = pool[Math.floor(rand() * pool.length) % pool.length];
  return { k, v: a + Math.floor(rand() * (b - a + 1)) };
}
/** 3 fresh options (one per slot) from a seed string: the same seed always gives the same roll (hunt gear copies, game/hunt_equip.js). */
export function rollItemOptions(seed) {
  const R = makeRand(optHash(String(seed)));
  return OPTION_POOLS.map((_, i) => rollOption(R, i));
}
/** What one option adds: {kind, key, v} - base / sheet: + v of that sheet key, aspd: v / 100 s faster, race: + v %. */
export function optionStat(o) {
  const I = o && OPTION_INFO[o.k];
  if (!I) return null;
  return { kind: I.kind, key: o.k, v: I.kind === 'aspd' ? o.v / 100 : o.v };
}
/** "STR +7" / "MaxHP +35" / "Critical +3%" / "ASPD -0.07s" / "Damage vs Bosses +6%"; th: "พลังกาย STR +7" / "ความเร็วโจมตี เร็วขึ้น 0.07 วิ" */
export function optionText(o, th = false) {
  if (!o) return '—';
  const I = OPTION_INFO[o.k];
  if (!I) return `${o.k} +${o.v}`;
  if (I.kind === 'aspd') return th ? `${I.th} เร็วขึ้น ${(o.v / 100).toFixed(2)} วิ` : `${I.en} -${(o.v / 100).toFixed(2)}s`;
  const val = `+${o.v}${I.pct ? '%' : ''}`;
  if (!th) return `${I.en} ${val}`;
  return I.kind === 'race' ? `${I.th} ${val}` : `${I.th} ${I.en} ${val}`;
}
/** Everything a hunt piece gives, as set in the back office: its gear stats + its hero page stats (sheetStats). The one line every screen shows. */
export function gearLine(g) {
  if (!g) return '';
  const S = g.sheetStats || {};
  return [statLine(g.stats), ...Object.keys(S).map((k) => optionText({ k, v: S[k] }))].filter(Boolean).join(' · ');
}
/** Sum of the options of worn items: {base: {STR ..}, sheet: {MaxHP .. Speed}, aspd (s faster), race: {monster, boss, human}}. */
/** The hero page stats of a piece itself (back office Items tab, data/sheet_stats.js) as option-like {k, v}: a server-cleaned build carries them, else the item's data. */
export function itemSheetList(it) {
  const S = it && (it.sheetStats || (EQUIPMENT[it.base] && EQUIPMENT[it.base].sheetStats));
  return S ? Object.keys(S).map((k) => ({ k, v: S[k] })) : [];
}
export function optionBonus(items) {
  const out = { base: {}, sheet: {}, aspd: 0, race: { monster: 0, boss: 0, human: 0 } };
  for (const it of items || []) {
    if (!it) continue;
    const list = itemSheetList(it).concat(it.opts ? itemOptions(it) : []);   // the piece's own hero page stats (back office) + its random options
    for (const o of list) {
      const s = optionStat(o);
      if (!s) continue;
      if (s.kind === 'base' || s.kind === 'sheet') out[s.kind][s.key] = (out[s.kind][s.key] || 0) + s.v;
      else if (s.kind === 'aspd') out.aspd = r3(out.aspd + s.v);
      else out.race[s.key] += s.v;
    }
  }
  return out;
}
/** % bonuses of an instance's options that combat.js reads through computeStats().forge: {crit (0: Critical is a sheet stat now),
 *  monster, boss, human} (percent points). */
export function optionSpecials(item) {
  const r = optionBonus([item]).race;
  return { crit: 0, monster: r.monster, boss: r.boss, human: r.human };
}
/** Full stats of an instance in the old item units: base + upgrade bonus. The MTW random options are hero-sheet stats and live in
 *  optionBonus instead (withOpts is kept for old callers and ignored). */
export function forgedStats(item, withOpts = true) {   // eslint-disable-line no-unused-vars
  const out = Object.assign({}, (item && item.stats) || {});
  const add = (s) => { if (s) for (const k in s) { const v = (+out[k] || 0) + s[k]; out[k] = k === 'aspd' || k === 'crit' || k === 'lds' ? r3(v) : v; } };
  add(enhanceStats(item));
  return out;
}
/** Rough single-number power of an item (compare arrows / sorting). */
const POWER_W = { hp: 0.25, atk: 1, matk: 0.7, def: 1.4, mdef: 1.2, spd: 0.5, aspd: -300, lucky: 2, str: 4, agi: 3, int: 3.5, luk: 3, crit: 200, lds: 20 };
const OPT_POWER_W = { STR: 4, AGI: 3, INT: 3.5, LUK: 3, HP: 3, DEF: 3, DEX: 3, SPD: 3, MaxHP: 0.25, Damage: 1, 'M.Dmg': 1, Armor: 1.2, 'M.Def': 1, Hit: 0.5, Flee: 0.5,
  Critical: 4, Lucky: 3, Block: 4, Counter: 4, Speed: 0.5, ASPD: 3, monster: 2, boss: 2, human: 2 };   // per option point (sorting only)
export function itemPower(item) {
  const s = (item && item.base && (item.plus || item.opts) ? forgedStats(item) : item && item.stats) || {};
  let p = 0;
  for (const k in s) p += (POWER_W[k] || 0) * (+s[k] || 0);
  if (item && Array.isArray(item.opts)) for (const o of itemOptions(item)) if (o) p += (OPT_POWER_W[o.k] || 0) * o.v;
  return Math.round(p);
}

// ------------------------------------------------------------------ rolling
/** Seeded float RNG (mulberry32) -> () => [0,1). */
export function makeRand(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pickOf = (rand, arr) => arr[Math.floor(rand() * arr.length) % arr.length];
/** Random-roll weight of an equipment base (Items tab `dropWeight`, default 1; 0 = never from random rolls). */
export function gearWeight(id) { const d = EQUIPMENT[id]; return d && Number.isFinite(d.dropWeight) ? Math.max(0, d.dropWeight) : 1; }
/** Pick a base from a slot pool: uniform (same rand() draw as before) unless a piece of the pool has an edited weight. */
function pickGear(rand, arr) {
  if (!arr.some((id) => EQUIPMENT[id] && EQUIPMENT[id].dropWeight != null)) return pickOf(rand, arr);
  const tot = arr.reduce((a, id) => a + gearWeight(id), 0);
  if (!(tot > 0)) return pickOf(rand, arr);
  let r = rand() * tot;
  for (const id of arr) { r -= gearWeight(id); if (r < 0) return id; }
  return arr.filter((id) => gearWeight(id) > 0).pop();
}
const DIFF_SHIFT = { normal: 0, hard: 1, extreme: 2 };
/** Rarity for a drop: better with the act (0..2), the difficulty and `bonus` (0..3 steps); never below `min`. */
export function rollRarity(rand, { act = 0, difficulty = 'normal', min = 'common', max = 'legendary', bonus = 0 } = {}) {
  const a = Math.max(0, Math.min(3, act | 0)), d = DIFF_SHIFT[difficulty] || 0, b = Math.max(0, bonus);
  const w = [70 - 12 * a - 8 * d - 10 * b, 24 + 5 * a + 3 * d + 4 * b, 5 + 5 * a + 3 * d + 4 * b, 1 + 2 * a + 2 * d + 2 * b].map((x) => Math.max(0, x));
  const lo = Math.max(0, RARITY_ORDER.indexOf(min));
  for (let i = 0; i < lo; i++) w[i] = 0;
  const hi = RARITY_ORDER.indexOf(max) >= 0 ? RARITY_ORDER.indexOf(max) : 3;   // V8.1 cap (monster drops: rare at most)
  for (let i = Math.max(hi, lo) + 1; i < 4; i++) w[i] = 0;
  const tot = w.reduce((s, x) => s + x, 0) || 1;
  let r = rand() * tot;
  for (let i = 0; i < 4; i++) { if (r < w[i]) return RARITY_ORDER[i]; r -= w[i]; }
  return RARITY_ORDER[lo] || 'common';
}
/** V5.1 Mythic bases: uniform roll inside the Mythic range (no quarters). */
function rollMythicStat(rand, k, [a, b], strength = 1) {
  const v = (a + (b - a) * rand()) * strength;
  if (k === 'aspd') return -Math.max(0.005, Math.round(Math.abs(v) * 200) / 200);
  if (k === 'crit') return Math.max(0.01, Math.round(v * 100) / 100);
  return Math.max(1, Math.round(v));
}
const RANK = (r) => RARITY_ORDER.indexOf(r);
/**
 * V10: classic base for a legacy (base, rarity) pair: Common / Rare -> the Lv 1 base, Epic / Legendary -> its blue `_r`
 * twin; an `_r` id stays itself; a removed base (wand / spellbook / lute) -> null.
 */
export function fixedBaseOf(baseId, rarity = null) {
  const d = EQUIPMENT[baseId];
  if (!d || d.mythic) return d ? baseId : null;
  if (d.of) return baseId;
  return RANK(rarity) >= RANK('epic') && RANK(rarity) <= RANK('legendary') ? d.upgrade : baseId;
}
/** Balance Editor Items tab (data/overrides.js applyItem): bases whose fixed stats / rarity / slot were overridden. Instances in a
 *  bag keep a copy of their stats, so profiles re-sync those pieces (game/inventory.js inventoryOf, profile.storeEntry).
 *  Empty = no item override: nothing is touched (old behaviour, bit-identical). */
export const GEAR_STATS_EDITED = new Set();
/** Re-sync one instance of an overridden classic base with the live fixed stats -> true when it changed. */
export function syncGearStats(e) {
  if (!e || !e.base || !GEAR_STATS_EDITED.has(e.base)) return false;
  const d = EQUIPMENT[e.base];
  if (!d) return false;
  let ch = false;
  if (d.rarity && e.rarity !== d.rarity) { e.rarity = d.rarity; ch = true; }   // edited rarity (frame colour / price / fusion tier)
  if (d.slot && e.slot !== d.slot) { e.slot = d.slot; ch = true; }             // edited equip slot
  if (!d.mythic && d.stats && JSON.stringify(e.stats || {}) !== JSON.stringify(d.stats)) { e.stats = Object.assign({}, d.stats); ch = true; }
  return ch;
}
/** Fixed-stat instance of a classic / `_r` base (no uid). */
export function makeGear(baseId) {
  const d = EQUIPMENT[baseId];
  if (!d || d.mythic) return null;
  return { base: baseId, slot: d.slot, rarity: d.rarity, stats: Object.assign({}, d.stats) };
}
/** V10: share of random equipment drops that are the blue `_r` tier (adventure rooms, act 2+ only). */
export const RARE_GEAR_CHANCE = 0.15;
/**
 * New equipment instance (no uid yet). V10: classic gear is FIXED (no stat rolls). opts {base, slot, rarity, min, tier,
 * rareChance}: with a base -> that piece (a legacy Epic / Legendary request upgrades it to `_r`); without -> random slot +
 * base, the blue `_r` tier when tier 'rare' / rarity rare+ / min rare+ is asked or rand() < rareChance. rarity 'mythic'
 * (or a Mythic base) still rolls a Mythic piece (Mythic stays disabled for drops: MYTHIC_DROPS).
 */
/** THE OLD EQUIPMENT IS OUT (user 2026-10-29: "ยังเปิดกล่องสุ่มได้ไอเทม สวมใส่เก่าๆอยุ่เลย", "มีไอเทมที่ติดตัวจาก bram ด้วย ... แก้ไข"): no old gear piece is rolled anywhere any more (boxes, room loot, expeditions, shops,
 *  starter kits) - every caller already skips a null roll. Old pieces still in a save are archived once (game/inventory.js). */
export const NO_OLD_GEAR = true;
export function rollEquipment(rand, opts = {}) {
  if (NO_OLD_GEAR && !opts.force) return null;
  let baseId = opts.base && EQUIPMENT[opts.base] ? opts.base : null;
  const mythic = opts.rarity === 'mythic' || (baseId && EQUIPMENT[baseId].mythic);
  if (mythic && !MYTHIC_DROPS) {   // V11 (user): Mythic is off -> the next-best piece: a blue `_r` piece of the same slot
    const ms = baseId && EQUIPMENT[baseId].mythic ? EQUIPMENT[baseId].slot : opts.slot;
    const slot = ms && RARE_BY_SLOT[ms] && RARE_BY_SLOT[ms].length ? ms : pickOf(rand, SLOTS);
    return makeGear(pickGear(rand, RARE_BY_SLOT[slot]));
  }
  if (mythic) {
    if (!baseId || !EQUIPMENT[baseId].mythic) {
      const slot = opts.slot && MYTHIC_BY_SLOT[opts.slot] && MYTHIC_BY_SLOT[opts.slot].length ? opts.slot : pickOf(rand, SLOTS);
      baseId = pickGear(rand, MYTHIC_BY_SLOT[slot]);
    }
    const base = EQUIPMENT[baseId], stats = {};
    for (const k in base.main) stats[k] = rollMythicStat(rand, k, base.main[k]);
    const pool = Object.keys(base.extra || {});
    for (let i = 0; i < 3 && pool.length; i++) {
      const k = pool.splice(Math.floor(rand() * pool.length) % pool.length, 1)[0];
      const v = rollMythicStat(rand, k, base.extra[k], 0.75);
      stats[k] = k === 'crit' || k === 'aspd' ? Math.round(((stats[k] || 0) + v) * 1000) / 1000 : (stats[k] || 0) + v;
    }
    return { base: baseId, slot: base.slot, rarity: base.rarity || 'mythic', stats };   // rarity: Items tab may change it
  }
  if (baseId) return makeGear(fixedBaseOf(baseId, opts.rarity));
  const capped = opts.max && RANK(opts.max) >= 0 && RANK(opts.max) < RANK('rare');
  const rare = !capped && (opts.tier === 'rare' || (opts.rarity && opts.rarity !== 'common' && RANK(opts.rarity) >= RANK('rare'))
    || (opts.min && RANK(opts.min) >= RANK('rare')) || (opts.rareChance > 0 && rand() < opts.rareChance));
  const pool = rare ? RARE_BY_SLOT : EQUIP_BY_SLOT;
  const slot = opts.slot && pool[opts.slot] && pool[opts.slot].length ? opts.slot : pickOf(rand, SLOTS);
  return makeGear(pickGear(rand, pool[slot]));
}
/** Drop weight of a material by rarity (better acts find more rare ones). */
const MAT_W = { common: () => 1, rare: (a) => 0.35 + 0.25 * a, epic: (a) => 0.1 + 0.08 * a, legendary: (a) => 0.025 + 0.025 * a };
export function materialRarity(id) { const m = MATERIALS[id]; return (m && (m.rarity || (m.rare ? 'rare' : 'common'))) || 'common'; }
/** V9: can material `id` come out of a RANDOM roll for Explore volume `vol` (1 = roguelite / Vol 1 / no volume)? A
 *  material with a `vol` (Volumes 2-4) only rolls from its own page on, so the old tables (and seeded results) stay put. */
export function materialRollable(id, vol = 1) { const m = MATERIALS[id]; return !!m && !m.noRoll && (!m.vol || (+vol || 1) >= m.vol); }
/** n random material stacks (biome-flavoured). -> [{id, n}]. opts.minRarity skips lower tiers (crates); opts.vol = the
 *  Explore volume of the room / trip (V9 materials join from their volume on; default 1 = the classic table). */
export function rollMaterials(rand, count, { biome = null, act = 0, minRarity = null, vol = 1 } = {}) {
  const lo = minRarity ? RARITY_ORDER.indexOf(minRarity) : 0;
  const ids = Object.keys(MATERIALS).filter((id) => materialRollable(id, vol) && RARITY_ORDER.indexOf(materialRarity(id)) >= lo);
  const weight = (id) => {
    const m = MATERIALS[id];
    let w = (MAT_W[materialRarity(id)] || MAT_W.common)(act) * (Number.isFinite(m.dropWeight) ? Math.max(0, m.dropWeight) : 1);   // dropWeight: Items tab
    if (biome && m.biomes && m.biomes.includes(biome)) w *= 3;
    return w;
  };
  const tot = ids.reduce((s, id) => s + weight(id), 0);
  const out = new Map();
  for (let i = 0; i < count; i++) {
    let r = rand() * tot, pick = ids[0];
    for (const id of ids) { r -= weight(id); if (r <= 0) { pick = id; break; } }
    const common = materialRarity(pick) === 'common';
    out.set(pick, (out.get(pick) || 0) + 1 + (common && rand() < 0.25 ? 1 : 0));
  }
  return [...out].map(([id, n]) => ({ id, n }));
}
/** V5.1 small consumable drops from won rooms (weighted). */
export const ROOM_DROPS = [['stamina_cookie', 3], ['minor_stamina_potion', 3], ['exp_scroll_small', 3], ['star_shard', 3], ['rice_ball', 2], ['dumpling', 2],
  ['tea_cup', 2], ['candy_cane', 1], ['gingerbread', 1], ['honey_jar', 1], ['wooden_box', 2], ['key_bronze', 1.5], ['gold_pouch', 1], ['feather_bundle', 0.6],
  ['elixir_might', 0.4], ['elixir_guard', 0.4], ['elixir_swift', 0.4], ['bp_xp_ticket', 0.5], ['sk_scroll', 0.3]];
function pickWeighted(rand, table) {
  const tot = table.reduce((a, [, w]) => a + w, 0);
  let r = rand() * tot;
  for (const [id, w] of table) { r -= w; if (r <= 0) return id; }
  return table[0][0];
}
const DIFF_K = { normal: 0, hard: 1, extreme: 2 };
/** Chance that a won boss room drops a Mythic piece: 1.5 % + 1 % per act + 1 % per difficulty step. */
export function bossMythicChance(act = 0, difficulty = 'normal') { return 0.015 + 0.01 * Math.max(0, Math.min(2, act | 0)) + 0.01 * (DIFF_K[difficulty] || 0); }

/** V8.1 (user): no MYTHIC (red) drops yet (boss rooms, gem pouches); the Book hides mythic items while this is false.
 *  V11 (user): THE one Mythic switch. While false NOTHING creates a Mythic piece or a Mythic-only item: rollEquipment
 *  turns every Mythic request into a blue `_r` piece of the same slot, boxes / presents / snow globes / fusion / Battle
 *  Pass / market NPCs skip Mythic, and the UI (Book, Battle Pass, market filter) stops advertising it. Pieces a player
 *  already owns stay in the bag and stay usable. Flip only with setMythicEnabled (tests). */
export let MYTHIC_DROPS = false;
/** TEST-ONLY: turn the Mythic switch on / off at runtime (tools/no_mythic_test.mjs). */
export function setMythicEnabled(on) { MYTHIC_DROPS = !!on; }
/** Consumables that only exist for Mythic (the Mythic Box and its Gold Key): not given / sold / listed while Mythic is off. */
export const MYTHIC_ONLY_ITEMS = ['mythic_box', 'key_gold'];
/** Is this item id / base Mythic-only content (hidden + never granted while MYTHIC_DROPS is false)? */
export function isMythicContent(id) { return !!id && (MYTHIC_ONLY_ITEMS.includes(id) || !!(EQUIPMENT[id] && EQUIPMENT[id].mythic)); }
// V11: Mythic off -> the Snow Globe stops promising Mythic winter gear (its 5 % roll gives a blue piece instead)
if (!MYTHIC_DROPS && CONSUMABLES.snow_globe) CONSUMABLES.snow_globe.desc = 'Shake it: winter treats, frost materials, Gold Tokens and sometimes a blue Lv 10 gear piece.';
/** V8.1 (user): highest rarity of equipment dropped by normal monsters and elites (V10: the blue `_r` tier). */
export const MONSTER_GEAR_MAX = 'rare';
/**
 * V10 adventure loot rules (user): a won room drops anything only 20 % of the time (treasure rooms: always 1 item), then
 * 1-3 items; each item is equipment 80 % (blue `_r` 15 % of those, from the 2nd act on) or something else 20 % (a
 * material or a small consumable, 50 / 50). Caps: 3 items per act (stage) and 9 per run (scenes/room.js lootLeft;
 * results.js trims run.loot again). Bosses: a Star Token 20 %, at most ONE per run (room.js / profile.computeRunStars).
 * Adventure runs scale the room chance and the caps by the item drop rule (config GAME_RULES.dropRate, runDropRate / lootCaps).
 */
export const LOOT_RULES = { roomChance: 0.2, perRoom: 3, perAct: 3, perRun: 9, equipShare: 0.8, matShare: 0.5, rareShare: RARE_GEAR_CHANCE, rareFromAct: 1, bossStar: 0.2, starsPerRun: 1 };
/** The run's loot caps {perAct, perRun}: LOOT_RULES x the item drop rule (runDropRate; Adventure 0.5 -> 2 per act /
 *  5 per run, rounded), so the AMOUNT a run can collect shrinks with the chance (else the old caps would hide the cut). */
export function lootCaps(run) {
  const k = runDropRate(run);
  return { perAct: Math.round(LOOT_RULES.perAct * k), perRun: Math.round(LOOT_RULES.perRun * k) };
}
/** Items a run may still drop in its current act (0..3): min(per room, act cap - this act's drops, run cap - all drops).
 *  Counts run.loot entries (room.js tags each with `_act`). Caps scale with the item drop rule (lootCaps). */
export function lootLeft(run) {
  const L = (run && Array.isArray(run.loot) ? run.loot : []).filter((e) => e && !e._bonus);
  const act = (run && run.act) || 0;
  const inAct = L.filter((e) => (e._act || 0) === act).length;
  const cap = lootCaps(run);
  return Math.max(0, Math.min(LOOT_RULES.perRoom, cap.perAct - inAct, cap.perRun - L.length));
}
/**
 * Item drop multiplier of a run (GAME_RULES.dropRate rule, user 2026-10-20): Adventure runs -> adventureDropRate() (0.5 =
 * half the items); Explore battles, Training / Bot Battle / PvP and no run -> 1 (their own rules). Every Adventure item
 * drop source scales by it (rollRoomLoot ctx.rate, boss scrolls, Heat Gauntlet bonus loot, edited monster drop lists).
 */
export function runDropRate(run) {
  if (!run || run.explore || run.training || run.tutorial) return 1;
  return adventureDropRate();
}
/**
 * Loot for one WON room (V10 rules above). ctx {type, act, difficulty, biome, vol (V9 Explore page: its materials join),
 * left (items still allowed, lootLeft; default 3), max (gear rarity cap: 'common' = no `_r`), rate (item drop multiplier,
 * runDropRate; default 1)}. -> entries[] (stacks n = 1)
 * rate scales the chance that the room drops anything (20 % x rate; treasure 100 % x rate), so the expected item count
 * scales by `rate` while the 1-3 count roll stays the same; the rand() stream is used exactly as before (same draws per
 * seed). A chance above 100 % (rate > 1 on a treasure room) turns into a chance of one extra item.
 */
export function rollRoomLoot(rand, ctx = {}) {
  const type = ctx.type || 'battle', act = ctx.act || 0, R = LOOT_RULES;
  const left = ctx.left == null ? R.perRoom : Math.max(0, Math.min(R.perRoom, ctx.left | 0));
  const rate = ctx.rate == null ? 1 : Math.max(0, +ctx.rate || 0);
  const out = [];
  if (!left) return out;
  const p = (type === 'treasure' ? 1 : R.roomChance) * rate;
  if (rand() >= p) return out;
  const n = Math.min(left, type === 'treasure' ? 1 + (p > 1 && rand() < p - 1 ? 1 : 0) : 1 + Math.floor(rand() * R.perRoom));
  for (let i = 0; i < n; i++) {
    if (rand() < R.equipShare) { const g = rollEquipment(rand, { rareChance: act >= R.rareFromAct ? R.rareShare : 0, max: ctx.max }); if (g) out.push(g); }   // NO_OLD_GEAR: null (bug 2026-10-29: room loot crashed)
    else if (rand() < R.matShare) { const m = rollMaterials(rand, 1, { biome: ctx.biome, act, vol: ctx.vol })[0]; if (m) out.push({ id: m.id, n: 1 }); }
    else out.push({ id: pickWeighted(rand, ROOM_DROPS), n: 1 });
  }
  return out;
}
// ------------------------------------------------------------------ BOX TABLES (Balance Editor "Boxes" tab, 2026-10-20)
/**
 * Every openable box / chest / pouch / egg rolls from a TABLE (the editor shows it with its odds; balance overrides
 * replace it: data/overrides.js boxes section). The key that opens a box is the box item's own `key` field
 * (CONSUMABLES[id].key, null = no key; overrides may change it):
 *   table = { groups: [group] }
 *   group = { label?, chance: 0-100 (% that the group gives anything per open; 100 = guaranteed),
 *             mode: 'all' (every entry, each with its own chance p %) | 'pick' (rolls [a, b] weighted picks, weight w),
 *             rolls?: [a, b] (pick), entries: [entry] }
 *   entry = { item, n: [a, b], step? }  a stack item / Gold Token (gold_coin, step = round to 5 / 10) / Star Token / 'pet:<id>'
 *                                       (a pet copy) / an equipment base (n pieces of exactly that piece)
 *         | { gear: 'common' | 'rare' | 'mythic', slot?, n? }   random piece of that tier (random slot unless `slot`)
 *         | { mats: [a, b], act?, minRarity? }   a..b random material picks (rollMaterials weights; act 0-3)
 *         | { none: true }   "nothing" (pick groups)
 *     + w (pick weight, default 1) | p (all-mode chance %, default 100)
 * Mythic off (MYTHIC_DROPS): Mythic gear requests give a blue `_r` piece of the same slot (rollEquipment) and Mythic-only
 * items (Mythic Box / Gold Key) leave every table (never granted, odds shown without them). Same-id stacks are merged.
 */
export const SNACKS = ['cake_slice', 'hot_cocoa', 'apple_pie', 'rice_ball', 'dumpling', 'tea_cup', 'candy_cane', 'gingerbread', 'moon_cake', 'stamina_cookie'];
export const WINTER = ['candy_cane', 'gingerbread', 'hot_cocoa', 'stamina_cookie'];
export const WINTER_MYTHIC = ['frost_mantle', 'moonstone_ring', 'starlight_band'];
export const PRESENT_GOODIES = [['stamina_potion', 3], ['exp_scroll', 3], ['exp_scroll_large', 1], ['elixir_might', 1], ['elixir_guard', 1], ['elixir_swift', 1],
  ['elixir_luck', 1], ['elixir_wisdom', 1], ['lucky_coin', 1], ['star_shard', 2], ['key_bronze', 1.5], ['key_silver', 1], ['bp_xp_ticket', 1.5],
  ['pet_food_bowl', 1], ['cake_slice', 2], ['firework', 1], ['moon_cake', 1], ['phoenix_feather', 0.3], ['hero_candy', 0.4], ['pet_egg', 0.3]];
const ALL = (entries, o = {}) => Object.assign({ mode: 'all', chance: 100, entries }, o);
const PICK = (entries, o = {}) => Object.assign({ mode: 'pick', chance: 100, rolls: [1, 1], entries }, o);
const GOLDE = (box) => ({ item: GOLD_ID, n: BOX_GOLD[box].slice(), step: 5 });
/** The game's own box tables (pristine; never patched). Order = the editor's list order. */
export const BOX_DEFAULTS = {
  treasure_box: { groups: [
    ALL([{ gear: 'common' }, { mats: [2, 4] }], { label: 'Gear + materials' }),
    PICK([{ item: 'pet_treat', n: [1, 1] }, { item: 'stamina_potion', n: [1, 1] }], { chance: 12, label: 'Treat or potion' }),
    PICK(SNACKS.map((id) => ({ item: id, n: [1, 1] })), { chance: 15, label: 'Snack' }),
    ALL([GOLDE('treasure')], { label: 'Gold Tokens' })] },
  wooden_box: { groups: [
    PICK([{ gear: 'common', w: 41.25 }, { gear: 'rare', w: 13.75 }].concat(SNACKS.map((id) => ({ item: id, n: [1, 2], w: 4.5 }))), { label: 'Gear or a snack' }),
    ALL([{ mats: [1, 3] }, GOLDE('wooden')], { label: 'Materials + Gold Tokens' })] },
  golden_box: { groups: [
    ALL([{ gear: 'rare' }, { gear: 'rare', p: 40 }, { mats: [3, 5], act: 1 }], { label: 'Blue gear + materials' }),
    PICK([{ item: 'grand_stamina_potion', n: [1, 1], w: 20 }, { item: 'exp_scroll', n: [1, 1], w: 40 }, { item: 'stamina_potion', n: [1, 1], w: 40 }], { chance: 35, label: 'Potion or scroll' }),
    PICK([{ item: 'star_shard', n: [1, 2] }, { item: 'key_bronze', n: [1, 2] }], { chance: 25, label: 'Shard or key' }),
    ALL([GOLDE('golden')], { label: 'Gold Tokens' })] },
  silver_box: { groups: [
    ALL([{ gear: 'rare' }, { gear: 'rare', p: 35 }, { mats: [3, 5], act: 2 }], { label: 'Blue gear + materials' }),
    PICK(['exp_scroll', 'stamina_potion', 'star_shard', 'pet_treat', 'bubbling_tonic'].map((id) => ({ item: id, n: [1, 2] })), { label: 'Treat' }),
    ALL([GOLDE('silver')], { label: 'Gold Tokens' })] },
  material_crate: { groups: [ALL([{ mats: [10, 16], act: 2 }, { mats: [1, 1], act: 2, minRarity: 'epic' }], { label: 'Materials' })] },
  gem_pouch: { groups: [
    PICK([{ gear: 'mythic', slot: 'gem', w: 5 }, { gear: 'rare', slot: 'gem', w: 95 }], { label: 'Gem' }),
    ALL(['ruby_shard', 'sapphire_shard', 'emerald_shard', 'amethyst_shard', 'topaz_shard'].map((id) => ({ item: id, n: [1, 3], p: 45 })).concat([{ item: 'diamond', n: [1, 1], p: 8 }]), { label: 'Gem shards' })] },
  snow_globe: { groups: [
    PICK(WINTER.map((id) => ({ item: id, n: [2, 3] })), { label: 'Winter treat' }),
    ALL([{ item: 'frost_crystal', n: [1, 3] }, { item: 'moon_stone', n: [1, 1], p: 40 }], { label: 'Frost materials' }),
    PICK(WINTER_MYTHIC.map((id) => ({ item: id, n: [1, 1], w: 1 })).concat([{ gear: 'rare', w: 28.5 }, { none: true, w: 66.5 }]), { label: 'Gear (sometimes)' }),
    ALL([GOLDE('snow')], { label: 'Gold Tokens' })] },
  present_box: { groups: [
    PICK(PRESENT_GOODIES.map(([id, w]) => ({ item: id, n: [1, 1], w })), { rolls: [3, 5], label: 'Goodies' }),
    PICK([{ gear: 'mythic', w: 4 }, { gear: 'rare', w: 56 }, { none: true, w: 40 }], { label: 'Something shiny' }),
    ALL([GOLDE('present')], { label: 'Gold Tokens' })] },
  legendary_box: { groups: [ALL([{ gear: 'rare' }], { label: 'Blue Lv 10 piece' })] },
  mythic_box: { groups: [ALL([{ gear: 'mythic' }, { item: 'star_shard', n: [3, 6], p: 50 }], { label: 'Mythic piece' })] },
  gold_pouch: { groups: [ALL([{ item: GOLD_ID, n: [300, 700], step: 10 }], { label: 'Gold Tokens' })] },
  gold_chest_small: { groups: [ALL([{ item: GOLD_ID, n: [1500, 2500], step: 10 }], { label: 'Gold Tokens' })] },
  boss_pet_egg: { groups: [PICK(PET_EGG_POOL.filter((id) => PETS[id] && PETS[id].bossPet).map((id) => ({ item: 'pet:' + id, n: [1, 1], w: 1 })), { label: 'Pet' })] },
  pet_egg: { groups: [PICK(PET_EGG_POOL.filter((id) => PETS[id]).map((id) => ({ item: 'pet:' + id, n: [1, 1], w: petEggWeight(id) })), { label: 'Pet' })] },
};
/** Box item ids in list order. */
export const BOX_IDS = Object.keys(BOX_DEFAULTS).filter((id) => CONSUMABLES[id]);
/** The key each box needs by default (captured before any override): id -> key id | null. */
export const BOX_DEFAULT_KEYS = Object.fromEntries(BOX_IDS.map((id) => [id, CONSUMABLES[id].key || null]));
const KEY_DEFAULT_OPENS = {};
for (const id in CONSUMABLES) if (CONSUMABLES[id].use === 'key') KEY_DEFAULT_OPENS[id] = CONSUMABLES[id].opens || null;
/** Edited tables (data/overrides.js applies the boxes section): id -> table. */
export const BOX_TABLES = {};
/** Live table of box `id` (edited or the default), null if it is no box. */
export function boxTable(id) { return BOX_TABLES[id] || BOX_DEFAULTS[id] || null; }
/** Replace (table) or restore (null) the table of a box. */
export function setBoxTable(id, table) { if (table) BOX_TABLES[id] = table; else delete BOX_TABLES[id]; }
/** Key item id a box needs (live), or null. */
export function boxKey(id) { const d = CONSUMABLES[id]; return (d && BOX_DEFAULTS[id] && d.key) || null; }
/** Set (key id) or clear (null) the key of a box; keys' `opens` follow (refreshKeyTargets). */
export function setBoxKey(id, key) {
  const d = CONSUMABLES[id];
  if (!d) return;
  if (key) d.key = key; else delete d.key;
  refreshKeyTargets();
}
/** Boxes (list order) that need key `keyId`. */
export function boxesForKey(keyId) { return BOX_IDS.filter((id) => boxKey(id) === keyId); }
/** Every key item's `opens` = its default box while that box still needs it, else the first box that does (or null). */
export function refreshKeyTargets() {
  for (const id in CONSUMABLES) {
    const d = CONSUMABLES[id];
    if (d.use !== 'key') continue;
    const def = KEY_DEFAULT_OPENS[id];
    d.opens = def && boxKey(def) === id ? def : boxesForKey(id)[0] || null;
  }
}
/** Box item id for a legacy box kind ('treasure', 'silver', ...) or an item id. */
export function boxIdOf(box) {
  if (BOX_DEFAULTS[box]) return box;
  for (const id of BOX_IDS) if (CONSUMABLES[id].box === box) return id;
  return 'treasure_box';
}
/** Is a table entry still given (Mythic-only items leave while Mythic is off; unknown ids never roll)? */
export function boxEntryLive(e) {
  if (!e || typeof e !== 'object') return false;
  if (e.none || e.gear || e.mats) return true;
  const id = e.item;
  if (typeof id !== 'string') return false;
  if (/^pet:/.test(id)) return !!PETS[id.slice(4)];
  if (!(EQUIPMENT[id] || CONSUMABLES[id] || MATERIALS[id] || id === GOLD_ID || id === STAR_ID)) return false;
  return MYTHIC_DROPS || EQUIPMENT[id] || !isMythicContent(id);
}
const boxW = (e) => (e.w == null ? 1 : +e.w || 0);
/** Amount roll [a, b]: whole numbers a..b, or (step > 1) a continuous roll rounded to the step (Gold Tokens). */
export function rollAmount(rand, n, step = 0) {
  const a = (n && n[0]) || 1, b = n && n[1] != null ? n[1] : a;
  if (b <= a) return a;
  if (step > 1) return Math.round((a + (b - a) * rand()) / step) * step;
  return a + Math.floor(rand() * (b - a + 1));
}
const GEAR_REQ = { common: { rarity: 'common' }, rare: { min: 'rare' }, mythic: { rarity: 'mythic' } };
function giveBoxEntry(rand, e, out) {
  if (e.none) return;
  if (e.gear) {
    const k = rollAmount(rand, e.n || [1, 1]);
    for (let i = 0; i < k; i++) { const g = rollEquipment(rand, Object.assign({ slot: e.slot }, GEAR_REQ[e.gear] || GEAR_REQ.common)); if (g) out.push(g); }
    return;
  }
  if (e.mats) { out.push(...rollMaterials(rand, rollAmount(rand, e.mats), { act: e.act || 0, minRarity: e.minRarity || null })); return; }
  if (EQUIPMENT[e.item]) {
    const k = rollAmount(rand, e.n || [1, 1]);
    for (let i = 0; i < k; i++) { const g = rollEquipment(rand, { base: e.item }); if (g) out.push(g); }
    return;
  }
  out.push({ id: e.item, n: rollAmount(rand, e.n || [1, 1], e.step) });
}
/**
 * Roll one open of a box table -> entries[] (gear instances, {id, n} stacks incl. gold_coin / star_token, {id:'pet:<id>', n}).
 * opts.trace (array): gets [groupIndex, entryIndex] for every entry that fired (tests compare it with boxOdds).
 */
export function rollBoxTable(rand, table, opts = {}) {
  const out = [], tr = opts.trace;
  const groups = (table && Array.isArray(table.groups)) ? table.groups : [];
  groups.forEach((g, gi) => {
    if (!g || !Array.isArray(g.entries)) return;
    const c = g.chance == null ? 100 : g.chance;
    if (c < 100 && !(rand() * 100 < c)) return;
    const live = g.entries.map((e, ei) => [e, ei]).filter(([e]) => boxEntryLive(e));
    if (g.mode === 'pick') {
      const tot = live.reduce((a, [e]) => a + boxW(e), 0);
      if (!(tot > 0)) return;
      const k = rollAmount(rand, g.rolls || [1, 1]);
      for (let i = 0; i < k; i++) {
        let r = rand() * tot, pick = live[live.length - 1];
        for (const x of live) { r -= boxW(x[0]); if (r <= 0) { pick = x; break; } }
        if (tr) tr.push([gi, pick[1]]);
        giveBoxEntry(rand, pick[0], out);
      }
      return;
    }
    for (const [e, ei] of live) {
      const p = e.p == null ? 100 : e.p;
      if (p < 100 && !(rand() * 100 < p)) continue;
      if (tr) tr.push([gi, ei]);
      giveBoxEntry(rand, e, out);
    }
  });
  // same-id stacks merged (first position kept)
  const res = [], at = new Map();
  for (const e of out) {
    if (e.base) { res.push(e); continue; }
    if (at.has(e.id)) res[at.get(e.id)].n += e.n; else { at.set(e.id, res.length); res.push(e); }
  }
  return res;
}
/** Roll box item `id` (its live table). */
export function rollBoxItem(rand, id) { return rollBoxTable(rand, boxTable(id)); }
/** Contents of an opened box. box = an item id or a legacy kind 'treasure' | 'golden' | 'legendary' | 'wooden' | 'silver'
 *  | 'mythic' | 'material' | 'gem' | 'snow' | 'present' -> entries[] (ctx kept for old callers; unused). */
export function rollBoxContents(rand, box = 'treasure', ctx = {}) { return rollBoxItem(rand, boxIdOf(box)); }
/**
 * Odds of a table as the roller uses them (Mythic-only items left out while Mythic is off):
 * -> {groups: [{chance, mode, rolls, total (pick weight sum), entries: [{live, perRoll (pick: w / total), perOpen (chance
 *    the entry fires at least once per open), expected (fires per open)}]}]}
 */
export function boxOdds(table) {
  const groups = (table && Array.isArray(table.groups)) ? table.groups : [];
  return {
    groups: groups.map((g) => {
      const P = Math.max(0, Math.min(100, g.chance == null ? 100 : g.chance)) / 100;
      const es = Array.isArray(g.entries) ? g.entries : [];
      if (g.mode === 'pick') {
        const total = es.reduce((a, e) => a + (boxEntryLive(e) ? boxW(e) : 0), 0);
        const [a0, b0] = g.rolls || [1, 1], a = a0 || 1, b = Math.max(a, b0 == null ? a : b0);
        const ks = []; for (let k = a; k <= b; k++) ks.push(k);
        const meanK = (a + b) / 2;
        return { chance: P * 100, mode: 'pick', rolls: [a, b], total, entries: es.map((e) => {
          const live = boxEntryLive(e), q = live && total > 0 ? boxW(e) / total : 0;
          const none = ks.reduce((s, k) => s + Math.pow(1 - q, k), 0) / ks.length;
          return { live, perRoll: q, perOpen: total > 0 ? P * (1 - none) : 0, expected: total > 0 ? P * meanK * q : 0 };
        }) };
      }
      return { chance: P * 100, mode: 'all', entries: es.map((e) => {
        const live = boxEntryLive(e), p = live ? Math.max(0, Math.min(100, e.p == null ? 100 : e.p)) / 100 : 0;
        return { live, perRoll: null, perOpen: P * p, expected: P * p };
      }) };
    }),
  };
}
/** What a random-material rule can give: [{id, share}] (share of one pick; rollMaterials weights). */
export function materialShares({ act = 0, minRarity = null, vol = 1 } = {}) {
  const lo = minRarity ? RARITY_ORDER.indexOf(minRarity) : 0;
  const ids = Object.keys(MATERIALS).filter((id) => materialRollable(id, vol) && RARITY_ORDER.indexOf(materialRarity(id)) >= lo);
  const w = ids.map((id) => (MAT_W[materialRarity(id)] || MAT_W.common)(act));
  const tot = w.reduce((a, x) => a + x, 0) || 1;
  return ids.map((id, i) => ({ id, share: w[i] / tot }));
}
/** What a random-gear rule can give: [{id, share}] (random slot, then a random piece of that slot). */
export function gearShares(tier = 'common', slot = null) {
  const pool = tier === 'mythic' ? (MYTHIC_DROPS ? MYTHIC_BY_SLOT : RARE_BY_SLOT) : tier === 'rare' ? RARE_BY_SLOT : EQUIP_BY_SLOT;
  const slots = slot && pool[slot] && pool[slot].length ? [slot] : SLOTS;
  const out = [];
  for (const s of slots) for (const id of pool[s] || []) out.push({ id, share: 1 / slots.length / pool[s].length });
  return out;
}

/** Starter weapon base per hero (new profiles get a Common one, equipped). */
export const STARTER_WEAPON = {};   // (2026-11-01: the old weapons are gone; MTW starter gear = data/yt_items.js YT_BASIC)
/** V10: Lv 1 weapon of each class (starter weapons of heroes without an entry above, migrated wand / spellbook / lute). */
export const CLASS_STARTER = {};
/** V10.1: default armor per class (synthetic sim / screenshot builds, stats.debugBuild) - always one the class may wear. */
export const CLASS_ARMOR = {};
/** V10.1: class-legal base per slot for a hero of class `cls` at level L (blue `_r` twin from RARE_GEAR_LEVEL).
 *  `magic` picks the M.ATK ring / INT gem. -> {weapon, armor, cloak, ring, accessory, gem} base ids. */
export function classKit(cls, L = 1, magic = false, heroWeapon = null) {
  const r = (id) => ((+L || 1) >= RARE_GEAR_LEVEL && EQUIPMENT[id + '_r'] ? id + '_r' : id);
  const w = heroWeapon && canEquip(heroWeapon, cls, 1).ok ? heroWeapon : CLASS_STARTER[cls] || 'sword';
  return { weapon: r(w), armor: r(CLASS_ARMOR[cls] || 'leather_armor'), cloak: r('red_cloak'), ring: r(magic ? 'sapphire_ring' : 'ruby_ring'),
    accessory: r('amulet'), gem: r(magic ? 'gem_blue' : 'gem_red') };
}
/** New-profile kit (§7): Common weapon for the hero, 3 Stamina Potions, 1 Treasure Box. -> {weapon, entries[]} */
export function starterKit(heroId, rand = Math.random, cls = null) {   // cls: the hero's class - heroes without a STARTER_WEAPON row get their class weapon (fix 2026-10-25: Miko the spear girl got a sword)
  const weapon = rollEquipment(rand, { base: STARTER_WEAPON[heroId] || CLASS_STARTER[cls] || 'sword', rarity: 'common' });
  return { weapon, entries: [weapon, { id: 'stamina_potion', n: 3 }, { id: 'treasure_box', n: 1 }] };
}
// ------------------------------------------------------------------ renamed item ids (old saves)
/** Item ids that were renamed: old id -> new id (2026-10-20: the two forge upgrade ores got new names). */
export const ITEM_RENAMES = { oridecon: 'emberstone', elunium: 'elustone', emberite: 'emberstone', wardstone: 'elustone' };   // v2 (user 2026-10-20): final names Emberstone / Elustone
/** Version of ITEM_RENAMES; a save / market state stores the version it was migrated to (idRenameV). */
export const ITEM_RENAMES_V = 2;
const RENAME_SKIP = new Set(['name', 'text', 'body', 'title', 'msg', 'from', 'note']);   // free text a player typed: never touched
/**
 * One-time save migration: walks a plain JSON object (profile, market state, server records) and replaces every renamed
 * item id - string values equal to an old id ({id}, listing key, drop item...) and object keys equal to an old id
 * (count maps such as newIds; a number already stored under the new key is added up). Free-text fields
 * (RENAME_SKIP) are left alone. Mutates in place -> number of changes.
 */
export function renameItemIds(o, map = ITEM_RENAMES) {
  let n = 0;
  const seen = new Set();
  const walk = (x) => {
    if (!x || typeof x !== 'object' || seen.has(x)) return;
    seen.add(x);
    if (Array.isArray(x)) {
      for (let i = 0; i < x.length; i++) {
        const v = x[i];
        if (typeof v === 'string' && Object.prototype.hasOwnProperty.call(map, v)) { x[i] = map[v]; n++; } else walk(v);
      }
      return;
    }
    for (const k of Object.keys(x)) {
      let v = x[k];
      if (typeof v === 'string' && !RENAME_SKIP.has(k) && Object.prototype.hasOwnProperty.call(map, v)) { x[k] = v = map[v]; n++; }
      else walk(v);
      if (Object.prototype.hasOwnProperty.call(map, k)) {
        const nk = map[k];
        if (typeof v === 'number' && typeof x[nk] === 'number') x[nk] += v; else if (!(nk in x)) x[nk] = v;
        delete x[k]; n++;
      }
    }
  };
  walk(o);
  return n;
}
