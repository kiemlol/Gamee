// Dev balance overrides: loads src/data/balance_overrides.json (written by the Balance Editor, editor.html, through
// server.js POST /api/dev/overrides) and patches the in-memory data tables BEFORE the game reads them.
//   Browser: src/overrides_boot.js (the page entry) awaits loadOverridesJson() + applyOverrides(json), then imports
//   main.js, then applyExploreOverrides(json, EXPLORE_MONSTERS) once game/explore_monsters.js is loaded.
//   Node tools: never auto-loaded (sims / tests keep the shipped numbers); tests call applyOverrides(obj) themselves.
// Every entry is validated (data/overrides_schema.js); invalid entries are skipped and listed in OV.errors.
// An empty / missing file changes nothing. Patches are deep-merged into the live defs (ENEMIES / MINIONS / BOSSES /
// HEROES objects are shared with ALL_ENEMIES, so spawns, the Book and the HUD all see the new numbers):
//   monsters / bosses: any numeric field of the def (hp, dmg, speed, cooldown, ... boss attacks.*), name, subtitle
//   heroes: name, title, role, texts, hp, speed, skillCd (kept in sync with stats.skill.cd), stats.basic/skill/ult.*,
//           trait numbers, primary {str, agi, int, luk} (-> hero._primary, read by game/stats.js HERO_BASE)
//   drops: a monster's full edited drop list -> OV.drops (data/drops.js dropsFor shows it in the Book; scenes/room.js
//          roomDrops / starChance make a won room give exactly those items at those chances)
//   books: a MyBook book's edited record (title / sub / blurb, hero currency, unlock rule, hero list + prices), patched
//          into data/mybook.js BOOKS in place (game/mybook.js + scenes/mybook.js read the live objects)
//   pets: a pet's full stat bonus list (data/pets.js PETS[id].stats, read live by game/stats.js computeStats) and its
//         Gold Token price in Neko's Buy tab (data/shop.js PET_PRICES / petPrice; 0 = not sold for Gold Tokens)
//   battlepass: season length / start / number (data/battlepass.js BP_SEASON -> bpSeasonInfo: a season past its end
//         rolls over and resets every profile's pass), XP per level, Premium price, edited reward cells (setBpRewards)
//   keys: NEW key items -> real consumables (use 'key', customKey) in data/items.js CONSUMABLES (+ Thai name)
//   costumes: a costume's Fashion Shop rules (price / currency / on sale / bond-only / order / NEW) -> data/costumes.js
//         COSTUME_CONFIG[hero:skin] (game/costumes.js reads it live; a re-apply replaces, never stacks)
//   items: an item's texts (+ Thai), rarity / sell price / biomes (materials), effect numbers + room-drop weight
//         (consumables), required level / gear type / sell price / fixed stats or Mythic roll ranges (equipment), patched
//         into the live data/items.js defs (EQUIPMENT / CONSUMABLES / MATERIALS, ROOM_DROPS); overridden fixed stats are
//         re-synced into owned pieces (items.GEAR_STATS_EDITED -> game/inventory.js inventoryOf, profile.storeEntry)
//   boxes: a box's edited table -> items.setBoxTable (game/inventory.js useItem / openAll roll it) and its key ->
//         CONSUMABLES[id].key (items.setBoxKey; keys' `opens` follow, the box text's "LOCKED (...)" part too)
import { isHuntKey, applyHunt } from './hunt_catalog.js';   // back office: Yellow Turban / Qilin / Explore gear (user 2026-11-01)
import { ENEMIES, MINIONS, BOSSES, ALL_ENEMIES } from './enemies.js';
import { HEROES } from './heroes.js';
import { EQUIPMENT, CONSUMABLES, MATERIALS, rollEquipment, itemDef, STAR_ID, STAR, GOLD_ID, GOLD, MYTHIC_DROPS, isMythicContent, renameItemIds } from './items.js';
import { ROOM_DROPS, GEAR_TYPES, ALL_CLASSES, GEAR_STATS_EDITED, rebuildGearPools } from './items.js';   // Items tab (items section)
import { BOX_DEFAULTS, BOX_DEFAULT_KEYS, setBoxTable, setBoxKey, refreshKeyTargets } from './items.js';   // Boxes tab (boxes / keys sections)
import { defaultDropsFor } from './drops.js';
import { SUPPLIES, SPECIALS, SPECIAL_POOL, DAILY_BUFFS, STAR_OFFERS, PET_PRICES } from './shop.js';
import { BP_SEASON, BP_MAX, setBpRewards, setBpXpPerLevel } from './battlepass.js';   // battlepass section
import { THEME_ORDER } from './hub_themes.js';
import { PETS, PET_ORDER } from './pets.js';
import { EXPLORE_MONSTERS_V9 } from '../game/explore_monsters_v9.js';
import { validateOverrides, buildCatalog, isEmptyOverrides, SHOPS, STAMINA_REFILL, HERO_EFFECTS } from './overrides_schema.js';
import { KIT_TUNING } from './kit_tuning/index.js';
import { TH } from '../i18n/index.js';
import { OV } from './override_state.js';
import { BOOKS, BOOKS_DEFAULT, BOOK_ART_SETS } from './mybook.js';   // MyBook shelf (books section)
import { isJobHero } from './jobs.js';
import { GAME_RULES } from './config.js';   // rules section: game rules / feature switches (user 2026-10-20)
import { ALL_STORY_STAGES as CH1_STAGES } from './story_mode.js';   // story section: STORY mode stages of every chapter (Balance Editor Story tab; ids s1..s30 are unique)
import { costumeList, COSTUME_CONFIG } from './costumes.js';
import { setExtraRecipes } from './craft_extra.js';   // crafts section: Bruno's Craft recipes (Balance Editor Craft tab)   // costumes section: Fashion Shop rules (Balance Editor Costumes tab)

export { OV };
export const OVERRIDES_URL = 'src/data/balance_overrides.json';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const clone = (o) => JSON.parse(JSON.stringify(o));
function deepMerge(dst, src) {
  for (const k in src) {
    const v = src[k];
    if (isObj(v) && isObj(dst[k])) deepMerge(dst[k], v);
    else dst[k] = isObj(v) || Array.isArray(v) ? clone(v) : v;
  }
  return dst;
}

/** The game's own consumables (key items registered from the overrides' keys section left out: they are validated as
 *  NEW ids, data/overrides_schema.js withNewKeys adds them back to every list). */
function baseConsumables() { const o = {}; for (const id in CONSUMABLES) if (!CONSUMABLES[id].customKey) o[id] = CONSUMABLES[id]; return o; }
/** All item ids a drop row may name. */
export function dropItemIds() { return Object.assign({ [STAR_ID]: STAR }, MATERIALS, baseConsumables(), EQUIPMENT); }
/** What a box may hold: Sun / Star Tokens, stack items, equipment. Pets go as 'pet:<id>' (catalog.pets); Stamina items
 *  are left out by the schema. Mythic content stays valid (the default Snow Globe lists Mythic winter pieces): while
 *  Mythic is off the roller gives a blue piece instead / skips Mythic-only items, and the editor hides them. */
export function boxItemIds() { return Object.assign({ [GOLD_ID]: GOLD, [STAR_ID]: STAR }, MATERIALS, baseConsumables(), EQUIPMENT); }
/** Items that may be a box's key (and whose icon a new key may use): every stack item. */
export function keyItemIds() { return Object.assign({}, MATERIALS, baseConsumables()); }

/** Items a shop row may sell: stack items + equipment (rolled when bought; Mythic pieces only while Mythic is on).
 *  Items that restore Stamina are left out by the schema (house rule). */
export function shopItemIds() {
  const gear = {};
  for (const id in EQUIPMENT) if (MYTHIC_DROPS || !isMythicContent(id)) gear[id] = EQUIPMENT[id];
  return Object.assign({}, MATERIALS, baseConsumables(), gear);
}
/** Items a Battle Pass cell may give as {id, n}: Sun / Star Tokens + stack items (equipment goes as {gear}). */
export function bpItemIds() { return Object.assign({ [GOLD_ID]: GOLD, [STAR_ID]: STAR }, MATERIALS, baseConsumables()); }

// ------------------------------------------------------------------ Neko's shop lists (data/shop.js, patched in place)
const PRISTINE = {   // captured at import, before any override is applied
  supplies: SUPPLIES.map((s) => ({ item: s.id, price: s.price })),
  specials: SPECIAL_POOL.map((s) => ({ item: s.id, price: s.price })),
  daily: DAILY_BUFFS.map((s) => ({ item: s.id, price: s.price, weight: s.w })),
  star: STAR_OFFERS.map((o) => ({ item: o.give === 'stamina' || o.give === 'atpower' ? STAMINA_REFILL : o.give === 'pet' ? 'pet:' + o.pet : o.item, price: o.price, n: o.give === 'item' ? o.n || 1 : 1 })),
};
const STAR_PRISTINE = STAR_OFFERS.slice();
/** The game's own list of a shop as editable rows. */
export function defaultShopRows(shop) { return (PRISTINE[shop] || []).map((r) => Object.assign({}, r)); }
function starOffer(r) {
  const same = STAR_PRISTINE.find((o, i) => PRISTINE.star[i].item === r.item && PRISTINE.star[i].n === (r.n || 1));
  if (same) return Object.assign({}, same, { price: r.price });
  if (r.item === STAMINA_REFILL) return { id: 'star_stamina', name: 'Full ATpower Refill', give: 'atpower', price: r.price, tile: 'grand_stamina_potion', desc: 'Refills your ATpower (PvP energy) to full (20) right now.' };
  if (/^pet:/.test(r.item)) { const pet = r.item.slice(4); return { id: 'star_pet_' + pet, name: (PETS[pet] || {}).name || pet, give: 'pet', pet, price: r.price, desc: 'One more copy of this pet.' }; }
  const d = itemDef(r.item) || {}, n = r.n || 1;
  return { id: `star_item_${r.item}_${n}`, name: (d.name || r.item) + (n > 1 ? ` x${n}` : ''), give: 'item', item: r.item, n, price: r.price, desc: d.desc || '' };
}
/** Replace a shop's live list (arrays shared with game/inventory.js shopOffers / buyOffer and the Book). */
function applyShop(shop, rows) {
  const put = (arr, list) => arr.splice(0, arr.length, ...list);
  if (shop === 'supplies') put(SUPPLIES, rows.map((r) => ({ id: r.item, price: r.price })));
  else if (shop === 'specials') {
    put(SPECIAL_POOL, rows.map((r) => ({ id: r.item, price: r.price })));
    for (const r of rows) { const x = SPECIALS.find((s) => s.id === r.item); if (x) x.price = r.price; else SPECIALS.push({ id: r.item, price: r.price }); }   // Central Market reference prices
  } else if (shop === 'daily') put(DAILY_BUFFS, rows.map((r) => ({ id: r.item, price: r.price, w: r.weight == null ? 1 : r.weight })));
  else if (shop === 'star') put(STAR_OFFERS, rows.map(starOffer));
}

// ------------------------------------------------------------------ STORY mode stages (data/story_ch1.js, patched in place)
const STORY_PRISTINE = clone(CH1_STAGES);   // shipped stages (captured at import): the editor's defaults, never re-stacked
/** The shipped record of a story stage (editor "default"). */
export function defaultStoryStage(id) { const s = STORY_PRISTINE.find((x) => x.id === id); return s ? clone(s) : null; }
function applyStory(id, rec) {
  const s = CH1_STAGES.find((x) => x.id === id), d = STORY_PRISTINE.find((x) => x.id === id);
  if (!s || !d) return false;
  for (const k of ['hpMul', 'dmgMul', 'count', 'stamina', 'time']) if (rec[k] != null) s[k] = rec[k];
  if (Array.isArray(rec.stars)) rec.stars.forEach((r, i) => { if (s.stars[i] && r.v != null) s.stars[i].v = r.v; });
  if (Array.isArray(rec.waves)) s.waves = clone(rec.waves);
  if (rec.firstReward) s.firstReward = Object.assign(clone(d.firstReward), clone(rec.firstReward));
  return true;
}

/** Catalog of the editable data (explore = extra {id: {base, kind, over, attacks}} story monsters, V9 always included). */
export function catalogOf(explore = null) {
  return buildCatalog({ ENEMIES, MINIONS, BOSSES, HEROES, EXPLORE: Object.assign({}, EXPLORE_MONSTERS_V9, explore || {}), ITEMS: dropItemIds(),
    SHOP_ITEMS: shopItemIds(), PETS: PET_ORDER.filter((id) => PETS[id]), TUNE: KIT_TUNING, BOOKS: BOOKS_DEFAULT, BOOK_HEROES: bookHeroIds(), BOOK_ARTS: Object.keys(BOOK_ART_SETS),
    BP_ITEMS: bpItemIds(), BP_CURRENCY: [GOLD_ID, STAR_ID], GEAR: EQUIPMENT, THEMES: THEME_ORDER, BP_LEVELS: BP_MAX,
    BOXES: BOX_DEFAULTS, BOX_ITEMS: boxItemIds(), KEY_ITEMS: keyItemIds(), STORY: STORY_PRISTINE, COSTUMES: costumeList().map((c) => c.key) });
}
/** Heroes a MyBook book may sell: every hero except the main jobs (one per adventurer, data/jobs.js). */
export function bookHeroIds() { return Object.keys(HEROES).filter((id) => !isJobHero(id)); }
/** Patch a live MyBook book (data/mybook.js BOOKS entry) with a cleaned record. */
/** Heroes ADDED to a shipped book after the overrides file was saved (row.added ISO date > savedAt, data/mybook.js)
 *  and listed in no edited book: appended to their shipped book, so a new hero is never hidden by an older Balance
 *  Editor hero list (the next editor save decides for good). */
function appendNewBookHeroes(books, savedAt) {
  const t0 = Date.parse(savedAt || '') || 0;
  const listed = new Set();
  for (const id in books) for (const r of (books[id] && books[id].heroes) || []) listed.add(r.id);
  for (const def of BOOKS_DEFAULT) for (const row of def.heroes) {
    if (!row.added || listed.has(row.id) || !(Date.parse(row.added) > t0)) continue;
    const b = BOOKS.find((x) => x.id === def.id);
    if (b && !b.heroes.some((r) => r.id === row.id)) b.heroes.push(Object.assign({}, row));
  }
}
function applyBook(id, rec) {
  const b = BOOKS.find((x) => x.id === id);
  if (!b) return false;
  for (const k of ['title', 'sub', 'blurb', 'currency', 'art']) if (rec[k] != null) b[k] = rec[k];
  if (rec.unlock !== undefined) b.unlock = rec.unlock ? { cost: rec.unlock.cost, currency: rec.unlock.currency } : null;
  if (Array.isArray(rec.heroes)) b.heroes = rec.heroes.map((r) => Object.assign({}, r));
  return true;
}

// ------------------------------------------------------------------ pets + Battle Pass
const PET_PRISTINE = {};   // shipped pet stats (captured at import), so a re-apply never stacks
for (const id of PET_ORDER) if (PETS[id]) PET_PRISTINE[id] = Object.assign({}, PETS[id].stats || {});
/** The shipped stat bonuses of a pet (editor "default"). */
export function defaultPetStats(id) { return Object.assign({}, PET_PRISTINE[id] || {}); }
/** Patch a live pet: stats replaced as a whole (game/stats.js petStats reads PETS[id].stats), Sun price into PET_PRICES. */
function applyPet(id, rec) {
  const pet = PETS[id];
  if (!pet) return false;
  if (rec.stats) pet.stats = Object.assign({}, rec.stats);
  if (rec.price != null) PET_PRICES[id] = rec.price;
  return true;
}
/** Patch the live pass: season settings into BP_SEASON (bpSeasonInfo reads them), XP per level, edited reward cells. */
function applyBattlepass(rec) {
  for (const k of ['days', 'start', 'premiumPrice']) if (rec[k] != null) BP_SEASON[k] = rec[k];
  if (rec.season != null) { BP_SEASON.id = rec.season; BP_SEASON.name = 'Season ' + rec.season; }
  if (rec.xpPerLevel != null) setBpXpPerLevel(rec.xpPerLevel);
  for (const L in rec.levels || {}) for (const t of ['free', 'premium']) if (Array.isArray(rec.levels[L][t])) setBpRewards(+L, t, rec.levels[L][t]);
}

// ------------------------------------------------------------------ boxes + keys (Balance Editor Boxes tab)
/** Description of a NEW key item (Thai: i18n/th_ui_game.js). */
export const KEY_DESC = 'A special key for locked boxes. Use the box (or this key) in the Inventory.';
/** Register a NEW key item (keys section) as a real consumable. */
/** The consumable def of a NEW key (keys section record); the editor uses it for its drafts too. */
export function keyItemDef(id, rec) {
  const src = itemDef(rec.icon) || {};
  const d = { id, kind: 'consumable', name: rec.name || id, use: 'key', opens: null, color: rec.color || src.color || '#ffc531', icon: src.icon || 'items/' + rec.icon, desc: KEY_DESC, customKey: true };
  if (rec.rarity && rec.rarity !== 'common') d.rarity = rec.rarity;
  if (rec.color) d.tint = rec.color;
  return d;
}
function applyKey(id, rec) {
  if (CONSUMABLES[id] && !CONSUMABLES[id].customKey) return false;
  CONSUMABLES[id] = keyItemDef(id, rec);
  if (rec.nameTh) TH[rec.name] = rec.nameTh;
  return true;
}
const BOX_DESC = {};   // the shipped box texts (captured before a key change rewrites the "LOCKED (...)" part)
const LOCK_EN = /^LOCKED \([^)]*\)\.\s*/, LOCK_TH = /^ล็อกอยู่\s*\([^)]*\)\s*/;
/** Patch a box: its table (full list) and / or its key; the text's "LOCKED (Key)." part follows the key. */
function applyBox(id, rec) {
  const d = CONSUMABLES[id];
  if (!d || !BOX_DEFAULTS[id]) return false;
  if (Array.isArray(rec.groups)) setBoxTable(id, clone({ groups: rec.groups }));
  if (Object.prototype.hasOwnProperty.call(rec, 'key') && (rec.key || null) !== BOX_DEFAULT_KEYS[id]) {
    setBoxKey(id, rec.key || null);
    if (!BOX_DESC[id]) BOX_DESC[id] = d.desc;
    const en0 = BOX_DESC[id] || '', th0 = TH[en0];
    const kn = rec.key ? (itemDef(rec.key) || {}).name || rec.key : null;
    d.desc = (kn ? `LOCKED (${kn}). ` : '') + en0.replace(LOCK_EN, '');
    if (typeof th0 === 'string') TH[d.desc] = (kn ? `ล็อกอยู่ (${TH[kn] || kn}) ` : '') + th0.replace(LOCK_TH, '');
  }
  return true;
}

// ------------------------------------------------------------------ items (Balance Editor Items tab)
/** Patch one live item def (data/items.js) with a cleaned record (overrides_schema.cleanItem). */
function applyItem(id, rec) {
  const d = EQUIPMENT[id] || CONSUMABLES[id] || MATERIALS[id];
  if (!d || d.customKey) return false;
  // texts: the Thai of the old English text follows a renamed text unless the record brings its own Thai
  for (const [k, kTh] of [['name', 'nameTh'], ['desc', 'descTh']]) {
    const before = d[k];
    if (rec[k] != null) d[k] = rec[k];
    if (rec[kTh] != null) TH[d[k]] = rec[kTh];
    else if (rec[k] != null && typeof TH[before] === 'string' && TH[d[k]] == null) TH[d[k]] = TH[before];
  }
  const eq = d.kind === 'equipment';
  // rarity: tile frame / tooltip / sell price / market tier / fusion tier; owned pieces re-sync (market keys stay on the
  // piece's tier, items.tierRarity). The roll pools (Lv 1 / blue `_r` / Mythic) still follow the piece's TIER.
  if (rec.rarity != null) { d.rarity = rec.rarity; if (eq) GEAR_STATS_EDITED.add(id); }
  if (rec.price != null) { if (eq) d.sell = rec.price; else d.price = rec.price; }   // sell value (data/shop.js sellPrice)
  for (const k of ['amount', 'atpower', 'exp', 'cost', 'lv', 'stack', 'dropWeight', 'marketValue', 'sellable', 'tradable', 'noRoll', 'stamina', 'upPer', 'maxPlus', 'oreCost', 'color']) if (rec[k] != null) d[k] = rec[k];
  if (rec.icon != null) {   // use another item's icon
    if (eq) d.iconOf = rec.icon;
    else { const src = itemDef(rec.icon); if (src) Object.defineProperty(d, 'icon', { value: src.icon, writable: true, enumerable: true, configurable: true }); }
  }
  if (Array.isArray(rec.effects)) {   // effect list (consumables / materials: use effects, game/inventory.js runEffects; gear: passives)
    d.effects = clone(rec.effects);
    if (!eq) d.hero = d.effects.some((e) => HERO_EFFECTS.includes(e.type));
  }
  if (rec.slot != null && eq && rec.slot !== d.slot) { d.slot = rec.slot; GEAR_STATS_EDITED.add(id); rebuildGearPools(); }
  if (rec.biomes) d.biomes = rec.biomes.slice();
  if (rec.roomWeight != null) {   // the won-room small-consumable table (items.ROOM_DROPS, read by rollRoomLoot + the Book)
    const i = ROOM_DROPS.findIndex(([x]) => x === id);
    if (rec.roomWeight > 0) { if (i >= 0) ROOM_DROPS[i] = [id, rec.roomWeight]; else ROOM_DROPS.push([id, rec.roomWeight]); }
    else if (i >= 0) ROOM_DROPS.splice(i, 1);
  }
  if (rec.type != null) {
    d.type = rec.type;
    if (d.mythic) { const allow = (GEAR_TYPES[d.type] || {}).classes || ALL_CLASSES, best = (d.cls || []).filter((c) => allow.includes(c)); d.cls = best.length ? best : allow.slice(); }
  }
  if (rec.stats && !d.mythic) { d.stats = Object.assign({}, rec.stats); GEAR_STATS_EDITED.add(id); }
  if (rec.sheetStats && eq) d.sheetStats = Object.assign({}, rec.sheetStats);
  if (rec.main && d.mythic) d.main = clone(rec.main);
  if (rec.extra && d.mythic) d.extra = clone(rec.extra);
  return true;
}

/** Fetch the overrides file (browser). Missing / broken file -> null. */
export async function loadOverridesJson(base = '') {
  try {
    if (typeof fetch !== 'function') return null;
    const r = await fetch(base + OVERRIDES_URL, { cache: 'no-cache' });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
}

/** Fill {placeholders} in a hero text from its (tuned) numbers: {skill.dmg} {ult.r} {tune.skill.hitR} {trait.every}
 *  {hp} {speed} {skillCd}; a trailing *100 shows a fraction as a percent number ({tune.skill.slowPct*100}). Unknown
 *  placeholders stay as written. */
export function fillHeroText(h, text) {
  if (typeof text !== 'string' || text.indexOf('{') < 0) return text;
  return text.replace(/\{([A-Za-z0-9_.]+)(\*100)?\}/g, (m, path, pct) => {
    const parts = path.split('.');
    let v;
    if (parts[0] === 'tune') v = TUNE_VALUE(h, parts[1], parts[2]);
    else if (parts.length === 1) v = h[parts[0]];
    else if (parts[0] === 'trait') v = h.trait && h.trait[parts[1]];
    else v = h.stats && h.stats[parts[0]] && h.stats[parts[0]][parts[1]];
    if (typeof v !== 'number' || !Number.isFinite(v)) return m;
    if (pct) v *= 100;
    return String(Math.round(v * 1000) / 1000);
  });
}
function TUNE_VALUE(h, slot, key) {
  const o = h.tune && h.tune[slot];
  if (o && typeof o[key] === 'number') return o[key];
  const d = KIT_TUNING[h.id] && KIT_TUNING[h.id][slot] && KIT_TUNING[h.id][slot][key];
  return d ? d.v : undefined;
}
const TEXT_FIELDS = ['name', 'title', 'role', 'desc', 'basicName', 'basicDesc', 'skillName', 'skillDesc', 'ultName', 'ultDesc'];
function applyHero(h, patch) {
  const p = clone(patch);
  if (p.primary) { h._primary = Object.assign({}, h._primary || {}, p.primary); delete p.primary; }
  const th = {};
  for (const k of Object.keys(p)) if (/Th$/.test(k)) { th[k] = p[k]; delete p[k]; }
  const before = {};   // English texts before the patch (their Thai stays registered under the old text)
  for (const k of TEXT_FIELDS) before[k] = h[k];
  if (h.trait) { before.traitName = h.trait.name; before.traitDesc = h.trait.desc; }
  deepMerge(h, p);
  // {placeholders} in edited texts -> numbers; Thai texts: registered for the (final) English text
  for (const k of TEXT_FIELDS) if (patch[k] != null) h[k] = fillHeroText(h, h[k]);
  if (h.trait && patch.trait) for (const k of ['name', 'desc']) if (patch.trait[k] != null) h.trait[k] = fillHeroText(h, h.trait[k]);
  const enOf = (k) => (k === 'traitNameTh' ? h.trait && h.trait.name : k === 'traitDescTh' ? h.trait && h.trait.desc : h[k.slice(0, -2)]);
  for (const k in th) { const en = enOf(k); if (typeof en === 'string' && en) TH[en] = fillHeroText(h, th[k]); }
  // the game reads hero.skillCd first and stats.skill.cd as a fallback: keep both equal
  const sk = h.stats && h.stats.skill;
  if (patch.skillCd != null && sk && typeof sk.cd === 'number') sk.cd = patch.skillCd;
  else if (patch.stats && patch.stats.skill && patch.stats.skill.cd != null && typeof h.skillCd === 'number') h.skillCd = patch.stats.skill.cd;
}

/** Patch an Explore story monster: top-level numbers / texts into m.over, nested objects merged (attacks -> m.attacks). */
function applyExplore(m, merged, patch) {
  m.over = m.over || {};
  for (const k in patch) {
    if (k === 'attacks') m.attacks = deepMerge(m.attacks || {}, patch.attacks);
    else if (isObj(patch[k])) m.over[k] = deepMerge(clone(merged[k] || {}), patch[k]);
    else m.over[k] = Array.isArray(patch[k]) ? patch[k].slice() : patch[k];
  }
  // already registered into ALL_ENEMIES (game/explore_monsters.js registerExploreMonsters): patch the live def too
  const live = ALL_ENEMIES[merged.id];
  if (live && live.explore) deepMerge(live, patch);
}

function applyClean(clean, catalog, explore) {
  for (const id in clean.keys || {}) {   // new key items first: boxes / shops / drops / the pass may name them
    const key = `keys.${id}`;
    if (OV.applied.includes(key)) continue;
    if (applyKey(id, clean.keys[id])) OV.applied.push(key);
  }
  {   // MTW hunt gear / Qilin materials (data/hunt_catalog.js): replaced from the shipped values on every apply
    const hunt = {};
    for (const id in clean.items || {}) if (isHuntKey(id)) hunt[id] = clean.items[id];
    for (const k of applyHunt(hunt)) if (!OV.applied.includes(`items.${k}`)) OV.applied.push(`items.${k}`);
  }
  for (const id in clean.items || {}) {   // item defs before shops / boxes read their names / prices
    if (isHuntKey(id)) continue;
    const key = `items.${id}`;
    if (OV.applied.includes(key)) continue;
    if (applyItem(id, clean.items[id])) OV.applied.push(key);
  }
  for (const id in clean.boxes || {}) {
    const key = `boxes.${id}`;
    if (OV.applied.includes(key)) continue;
    if (applyBox(id, clean.boxes[id])) OV.applied.push(key);
  }
  if (Object.keys(clean.keys || {}).length) refreshKeyTargets();
  for (const sec of ['monsters', 'bosses']) {
    for (const id in clean[sec]) {
      const key = `${sec}.${id}`;
      if (OV.applied.includes(key)) continue;
      const live = ENEMIES[id] || MINIONS[id] || BOSSES[id];
      const ex = explore[id];
      if (live && !catalog[sec][id].explore) deepMerge(live, clean[sec][id]);
      else if (ex) applyExplore(ex, catalog[sec][id], clean[sec][id]);
      else continue;
      OV.applied.push(key);
    }
  }
  for (const id in clean.heroes) {
    const key = `heroes.${id}`;
    if (OV.applied.includes(key) || !HEROES[id]) continue;
    applyHero(HEROES[id], clean.heroes[id]);
    OV.applied.push(key);
  }
  for (const id in clean.drops) OV.drops[id] = clean.drops[id];
  for (const id in clean.shops || {}) {
    const key = `shops.${id}`;
    if (OV.applied.includes(key) || !SHOPS[id]) continue;
    applyShop(id, clean.shops[id]);
    OV.applied.push(key);
  }
  for (const id in clean.books || {}) {
    const key = `books.${id}`;
    if (OV.applied.includes(key)) continue;
    if (applyBook(id, clean.books[id])) OV.applied.push(key);
  }
  if (clean.books) appendNewBookHeroes(clean.books, OV.savedAt);
  for (const id in clean.rules || {}) {   // GAME_RULES is live (config.js partyBase() / autoplayEnabled() read it)
    const key = `rules.${id}`;
    if (OV.applied.includes(key) || !Object.prototype.hasOwnProperty.call(GAME_RULES, id)) continue;
    GAME_RULES[id] = clean.rules[id].value;
    OV.applied.push(key);
  }
  for (const id in clean.pets || {}) {
    const key = `pets.${id}`;
    if (OV.applied.includes(key)) continue;
    if (applyPet(id, clean.pets[id])) OV.applied.push(key);
  }
  for (const id in clean.story || {}) {
    const key = `story.${id}`;
    if (OV.applied.includes(key)) continue;
    if (applyStory(id, clean.story[id])) OV.applied.push(key);
  }
  setExtraRecipes(clean.crafts || {});   // Craft recipes: the whole list is replaced every apply (never stacks)
  for (const id in clean.costumes || {}) {   // Fashion Shop rules (replaced as a whole: the record is the full patch)
    const key = `costumes.${id}`;
    if (OV.applied.includes(key)) continue;
    COSTUME_CONFIG[id] = Object.assign({}, clean.costumes[id]);
    OV.applied.push(key);
  }
  if (clean.battlepass && Object.keys(clean.battlepass).length && !OV.applied.includes('battlepass')) {
    applyBattlepass(clean.battlepass);
    OV.applied.push('battlepass');
  }
  OV.active = OV.applied.length > 0 || Object.keys(OV.drops).length > 0;
}

/**
 * Apply an overrides object to the live data tables (core monsters, bosses, minions, V9 story monsters, heroes, drops).
 * Explore v2 monsters (game/explore_monsters.js) are applied later by applyExploreOverrides. Returns {applied, errors}.
 */
export function applyOverrides(json) {
  if (!isObj(json) || isEmptyOverrides(json)) return { applied: [], errors: [] };
  renameItemIds(json);   // an overrides file written before an item id was renamed (items.ITEM_RENAMES)
  const catalog = catalogOf();
  const { clean, errors } = validateOverrides(json, catalog);
  OV.savedAt = json.savedAt || null;   // MyBook: heroes added after this save still show (appendNewBookHeroes)
  applyClean(clean, catalog, EXPLORE_MONSTERS_V9);
  // ids of monsters registered later (Explore v2) are not errors yet
  OV.errors = errors.filter((e) => !/unknown (monster|boss|monster \/ boss)( id)?$/.test(e));
  OV.pending = errors.filter((e) => /unknown (monster|boss|monster \/ boss)( id)?$/.test(e)).length;
  return { applied: OV.applied.slice(), errors: OV.errors.slice() };
}

/** Second pass once game/explore_monsters.js is loaded: its v2 story monsters (+ their drops). */
export function applyExploreOverrides(json, EXPLORE_MONSTERS) {
  if (!isObj(json) || isEmptyOverrides(json) || !EXPLORE_MONSTERS) return { applied: OV.applied.slice(), errors: OV.errors.slice() };
  const catalog = catalogOf(EXPLORE_MONSTERS);
  const { clean, errors } = validateOverrides(json, catalog);
  applyClean(clean, catalog, EXPLORE_MONSTERS);
  OV.errors = errors; OV.pending = 0;
  return { applied: OV.applied.slice(), errors };
}

const keyOf = (e) => (e && (e.base || e.id)) || null;
/** Monster ids (killed in the room) whose drop list is edited. */
function editedKilled(kills) { return Object.keys(kills || {}).filter((id) => (kills[id] | 0) > 0 && Array.isArray(OV.drops[id])); }

/**
 * Loot of a won room with edited drop lists. kills {monsterId: count}, got = the room's normal loot (random room roll +
 * boss scrolls), rand () => [0, 1). For every killed monster whose list is edited: the items of its DEFAULT list (and of
 * its edited list) leave the normal roll - unless an unedited monster killed in the same room also lists them - and its
 * edited rows are rolled once for the room (chance %, quantity min..max), the same "chance per won room" the Book shows.
 * No edited monster killed -> `got` unchanged. -> new loot entries (rolled rows tagged _bonus: outside the room caps)
 */
export function roomDrops(kills, got, rand, rate = 1) {   // rate: Adventure item drop rule (items.runDropRate) x each row's chance
  const ed = editedKilled(kills);
  if (!ed.length) return got;
  const keep = new Set();
  for (const id of Object.keys(kills)) if ((kills[id] | 0) > 0 && !ed.includes(id)) for (const d of defaultDropsFor(id)) keep.add(d.id);
  const blocked = new Set();
  for (const id of ed) {
    for (const d of defaultDropsFor(id)) if (!keep.has(d.id)) blocked.add(d.id);
    for (const r of OV.drops[id]) if (!keep.has(r.item)) blocked.add(r.item);
  }
  const out = got.filter((e) => !blocked.has(keyOf(e)));
  for (const id of ed) {
    for (const r of OV.drops[id]) {
      if (r.item === STAR_ID) continue;   // the boss Star Token keeps its own per-run roll (starChance)
      if (rand() * 100 >= r.chance * rate) continue;
      const n = r.min + Math.floor(rand() * (r.max - r.min + 1));
      const d = itemDef(r.item);
      if (!d) continue;
      if (d.kind === 'equipment') { for (let j = 0; j < n; j++) { const g = rollEquipment(rand, { base: r.item }); if (g) { g._bonus = true; out.push(g); } } }
      else out.push({ id: r.item, n, _bonus: true });
    }
  }
  return out;
}

/** Star Token chance (0-100) of a won boss room from edited lists: null = no edited boss killed (normal roll),
 *  0 = removed from the list, else the row's chance. */
export function starChance(kills) {
  const ed = editedKilled(kills).filter((id) => defaultDropsFor(id).some((d) => d.id === STAR_ID) || OV.drops[id].some((r) => r.item === STAR_ID));
  if (!ed.length) return null;
  let c = 0;
  for (const id of ed) { const r = OV.drops[id].find((x) => x.item === STAR_ID); if (r) c = Math.max(c, r.chance); }
  return c;
}
/** Seeded Star roll like data/shop.js bossStarRoll with chance c (0-100). */
export function starRollWith(seed, idx, c) {
  let h = ((seed >>> 0) ^ 0x5174a7) + (idx | 0) * 0x9e3779b1;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296 < c / 100;
}
