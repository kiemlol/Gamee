// CENTRAL MARKET (ตลาดกลาง) — pure data + the deterministic price model. Node-safe, no state, no storage.
// Logic (listings, mailbox, NPC simulation, profile bookkeeping) lives in src/game/market.js; the scene in
// src/scenes/market.js. See docs/ARCH.md "Central Market".
//
// Item keys (one price history per key):
//   stack items  '<id>'                 (materials, tradable consumables)
//   equipment    'eq:<base>:<rarity>'   (every rolled piece of that base + rarity shares one market)
//   pets         'pet:<id>'             (one pet copy)
// Prices: `cur` 'gold' = Gold Token (items/gold_coin), 'star' = Star Token. Reference values are in Gold Tokens;
// Star prices use STAR_VALUE Gold per Star.
import {
  EQUIPMENT, CONSUMABLES, MATERIALS, RARITIES, RARITY_ORDER, fixedBaseOf, itemName, entryRarity, materialRarity, rarityOf, tabOf, SLOT_NAMES,
  MYTHIC_DROPS, isMythicContent, isDraftItem,
} from './items.js';
import { RARITY_PRICE, SUPPLIES, SPECIALS, PET_PRICE, MATERIAL_PRICE, materialPrice } from './shop.js';   // materialPrice: Items tab sell value
import { PETS, PET_TRADE_ORDER, petStart, petRarityId } from './pets.js';
import { HEROES } from './heroes.js';
import { gachaPool, tierOf } from '../game/gacha_rules.js';   // GENERALS in the market (user 2026-11-06): gacha generals + captured prisoners trade
import { HEROES as HERO_DB } from './heroes_db.js';
import { DB_ROW } from '../mtw/db_battle.js';
import { CAPTIVE_HEROES, STORY_HEROES } from './heroes.js';
import { isJobHero } from './jobs.js';

// ------------------------------------------------------------------ rules
// user 2026-10-20: NPC traders (bots) no longer post, buy or fill the price history - the market is for real players.
// Set npcTraders: true to bring the old simulation back (tests flip it to keep covering that code).
export const MARKET_CFG = { npcTraders: false };
export const FEE_RATE = 7;                 // % of every sale, rounded UP, min 1 — burned (removed from the economy)
export const DURATIONS = [12, 24, 48];     // listing durations (hours)
export const DEPOSIT_RATE = { 12: 0.5, 24: 1, 48: 2 };   // % of the listing value (in Gold), min 1, max DEPOSIT_MAX
export const DEPOSIT_MAX = 500;
export const MAX_LISTINGS = 10;            // active listings per adventurer
export const MIN_RUNS_TO_SELL = 1;         // anti new-profile farming: sell after the first adventure (buying is always open)
export const MAX_UNIT = { gold: 9999999, star: 99999 };
export const STAR_VALUE = 400;             // Gold Tokens per Star Token (NPC valuation, deposits of Star listings)
export const STAR_MIN_VALUE = 300;         // items worth at least this many Gold may be listed for Star Tokens
export const CURRENCIES = ['gold', 'star'];
export const CUR_NAME = { gold: 'Gold Tokens', star: 'Star Tokens' };
export const CUR_SHORT = { gold: 'Gold', star: 'Star' };
/** Consumable `use`s that are account-bound (never tradable): stamina, currencies in disguise, battle pass, rename. */
export const BOUND_USES = new Set(['stamina', 'atpower', 'stars', 'shard', 'feathers', 'bpxp', 'rename', 'gold']);   // atpower = the former Stamina items
export const CATEGORIES = [
  { id: 'all', name: 'All' }, { id: 'equipment', name: 'Gear' }, { id: 'material', name: 'Materials' },
  { id: 'consumable', name: 'Consumables' }, { id: 'pet', name: 'Pets' }, { id: 'hero', name: 'Generals' },
];
export const RARITY_FILTER = ['any'].concat(RARITY_ORDER.filter((r) => MYTHIC_DROPS || r !== 'mythic'));   // V11: no Mythic chip while Mythic is off
export const SORTS = [{ id: 'price', name: 'Lowest price' }, { id: 'new', name: 'Newest' }, { id: 'ending', name: 'Ending soon' }];

/** Market fee of a sale total (integer math: 7 %, rounded up, min 1; 0 for a 0 total). */
export function feeOf(total) {
  total = Math.max(0, Math.floor(+total || 0));
  return total > 0 ? Math.max(1, Math.floor((total * FEE_RATE + 99) / 100)) : 0;
}
/** Listing deposit (Gold Tokens) for a listing worth `total` in `cur` for `durH` hours. */
export function depositOf(total, cur, durH) {
  const sun = Math.max(0, Math.floor(+total || 0)) * (cur === 'star' ? STAR_VALUE : 1);
  const rate = DEPOSIT_RATE[durH] != null ? DEPOSIT_RATE[durH] : DEPOSIT_RATE[24];
  return Math.min(DEPOSIT_MAX, Math.max(1, Math.ceil((sun * rate) / 100)));
}
/** Price / fee / payout / deposit breakdown shown before posting. */
export function quote({ unit, qty = 1, cur = 'gold', durH = 24 }) {
  unit = Math.max(0, Math.floor(+unit || 0)); qty = Math.max(1, Math.floor(+qty || 1));
  const total = unit * qty, fee = feeOf(total);
  return { unit, qty, cur, durH, total, fee, net: Math.max(0, total - fee), deposit: depositOf(total, cur, durH) };
}

// ------------------------------------------------------------------ hashing / seeded randomness
/** FNV-1a 32-bit over the joined parts (deterministic everywhere). */
export function hash32(...parts) {
  const s = parts.join('|');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12;
  return h >>> 0;
}
export function unit01(h) { return (h >>> 0) / 4294967296; }
/** mulberry32 PRNG from a 32-bit seed -> () => [0, 1). */
export function prng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ catalog (tradable item keys)
const SHOP_PRICE = new Map(SUPPLIES.concat(SPECIALS).map((s) => [s.id, s.price]));
const CONS_VALUE = { common: 140, rare: 480, epic: 1400, legendary: 3800, mythic: 9000 };
const LIQ = {   // NPC sales per day for one item key
  material: { common: 14, rare: 7, epic: 3, legendary: 1.2, mythic: 0.5 },
  consumable: { common: 6, rare: 3.5, epic: 1.6, legendary: 0.8, mythic: 0.3 },
  equipment: { common: 2.2, rare: 1.5, epic: 0.9, legendary: 0.45, mythic: 0.12 },
};
const LOT = { material: { common: 20, rare: 10, epic: 4, legendary: 2, mythic: 1 }, consumable: { common: 5, rare: 3, epic: 1, legendary: 1, mythic: 1 } };

/** Is a consumable id tradable? (not account-bound) */
export function consumableTradable(id) { const d = CONSUMABLES[id]; return !!d && (typeof d.tradable === 'boolean' ? d.tradable : !BOUND_USES.has(d.use)); }   // d.tradable: Items tab
/** Why an entry cannot be listed (null = tradable). Pets / worn gear are checked by game/market.js. */
export function boundReason(entry) {
  if (!entry) return 'Nothing selected.';
  if (entry.pet) return PETS[entry.pet] ? null : 'Unknown pet.';
  if (entry.hero) return heroTradable(entry.hero) ? null : 'This general cannot be traded.';
  if (entry.base) return !EQUIPMENT[entry.base] ? 'Unknown item.' : EQUIPMENT[entry.base].tradable === false ? 'This item cannot be traded.' : null;
  if (MATERIALS[entry.id] && MATERIALS[entry.id].tradable === false) return 'This item cannot be traded.';   // Items tab
  const tab = tabOf(entry);
  if (tab === 'currency') return 'Tokens cannot be listed.';
  if (tab === 'consumable' && !consumableTradable(entry.id)) return 'Account-bound: this item cannot be traded.';
  if (tab !== 'consumable' && tab !== 'material') return 'This item cannot be traded.';
  return null;
}
/** Market key of an inventory entry / listing entry. */
export function keyOf(entry) {
  if (!entry) return null;
  if (entry.pet) return 'pet:' + entry.pet;
  if (entry.hero) return 'hero:' + entry.hero;
  if (entry.base) {   // stable key per base: an Items-tab rarity change keeps the piece in its old market (tierRarity)
    const d = EQUIPMENT[entry.base], r = entry.rarity || 'common';
    return `eq:${entry.base}:${d && d.tierRarity && r === d.rarity ? d.tierRarity : r}`;
  }
  return entry.id || null;
}

let CAT = null;
function addInfo(map, info) {
  const lot = info.lot || 1;
  // V11 (user): Mythic gear / Mythic Box / Gold Key: NPC traders never post, buy or trade them while Mythic is off
  // (players may still list pieces they already own)
  if (isMythicContent(info.base || info.id)) { info.mythic = true; if (!MYTHIC_DROPS) info.liq = 0; }
  info.starOk = info.value >= STAR_MIN_VALUE;
  info.lot = lot;
  map.set(info.key, info);
}
const HERO_TIER_RARITY = { SSR: 'legendary', SS: 'epic', A: 'rare', B: 'rare', C: 'common' }, HERO_VALUE = { SSR: 40000, SS: 12000, A: 3000, B: 1500, C: 800 };
/** Gacha generals (the only generals that trade). */
// which KINDS can trade (user 2026-11-06 "ตัวละครที่จับเป็นเชลยได้ ก็เอามาขายได้นะ ไม่ใช่ตัวแจก"): every database general and captive general except
// the job heroes and the story girls (Nami / Miko ...). Which ROW may be sold is the per-general mark (game/market_heroes.js: gacha or captured).
export function heroTradeIds() {
  const P = gachaPool(), out = new Set([...P.SSR, ...P.SS, ...P.A]);
  for (const id of Object.keys(DB_ROW).concat(Object.keys(CAPTIVE_HEROES))) if (HEROES[id] && !isJobHero(id) && !STORY_HEROES[id]) out.add(id);
  return [...out];
}
/** Tier of a general for the market: its gacha tier, else its database Class (B / C), else C. */
export function heroTier(id) { const P = gachaPool(); if (P.SSR.includes(id)) return 'SSR'; if (P.SS.includes(id)) return 'SS'; if (P.A.includes(id)) return 'A'; const no = DB_ROW[id] || (CAPTIVE_HEROES[id] && CAPTIVE_HEROES[id].no), c = no && HERO_DB[no] && HERO_DB[no].Class; return HERO_VALUE[c] ? c : 'C'; }
let TRADE_SET = null;
/** Is this general's kind tradable at all (a gacha general)? Who may sell one is checked by game/market.js + the server. */
export function heroTradable(id) { if (!TRADE_SET) TRADE_SET = new Set(heroTradeIds()); return TRADE_SET.has(String(id)); }
/** Map key -> info {key, kind, id, base, rarity, name, value (Gold), liq (NPC sales/day), lot (max NPC stack), starOk, slot}. */
export function catalog() {
  if (CAT) return CAT;
  const m = new Map();
  for (const id in MATERIALS) {
    if (isDraftItem(id)) continue;   // DRAFT boss items (data/boss_items.js): not traded until live
    const r = materialRarity(id), sell = materialPrice(id) || 5;
    // V9: materials of Explore Volumes 2-4 (MATERIALS[id].vol > 1) are never traded by the NPC traders (no NPC postings,
    // NPC purchases or background trades: liq 0) - they come from their own map page; players can still list them.
    const npc = !(MATERIALS[id].vol > 1) && !MATERIALS[id].noRoll;   // forge materials (Emberstone, scrolls...): players only
    const mv = MATERIALS[id].marketValue;   // Items tab market value override
    addInfo(m, { key: id, kind: 'material', id, rarity: r, name: MATERIALS[id].name, value: Number.isInteger(mv) && mv > 0 ? mv : Math.max(4, Math.round(sell * 2)), liq: npc ? LIQ.material[r] || 4 : 0, lot: LOT.material[r] || 5, npc });
  }
  for (const id in CONSUMABLES) {
    if (!consumableTradable(id) || isDraftItem(id)) continue;
    const d = CONSUMABLES[id], r = d.rarity && RARITIES[d.rarity] ? d.rarity : 'common';
    const shop = SHOP_PRICE.get(id);
    const value = Number.isInteger(d.marketValue) && d.marketValue > 0 ? d.marketValue : shop ? Math.round(shop * 0.85) : CONS_VALUE[r];
    addInfo(m, { key: id, kind: 'consumable', id, rarity: r, name: d.name, value, liq: LIQ.consumable[r] || 2, lot: LOT.consumable[r] || 1 });
  }
  for (const base in EQUIPMENT) {
    const b = EQUIPMENT[base];
    if (b.draft) continue;
    // V10: one fixed tier per classic piece (`_r` = rare). Key = the TIER rarity (stable); rarity / value = the live
    // (Items tab) rarity, sell value x3 or market value override
    const r = b.rarity || 'common', key = `eq:${base}:${b.tierRarity || r}`;
    const value = Number.isInteger(b.marketValue) && b.marketValue > 0 ? b.marketValue : Number.isInteger(b.sell) && b.sell > 0 ? b.sell * 3 : Math.round((RARITY_PRICE[r] || 120) * 0.75);
    addInfo(m, { key, kind: 'equipment', id: base, base, rarity: r, slot: b.slot, name: b.name, value, liq: LIQ.equipment[r] || 1 });
  }
  for (const id of PET_TRADE_ORDER) {
    if (!PETS[id]) continue;
    const r = petRarityId(id);   // V12: common pets (Pomchi / Nibbles / Sprout) trade cheaper and faster
    addInfo(m, { key: 'pet:' + id, kind: 'pet', id, pet: id, rarity: r, name: PETS[id].name, value: Math.round(PET_PRICE * (r === 'epic' ? 1.15 : r === 'common' ? 0.55 : 0.8)), liq: r === 'epic' ? 0.35 : r === 'common' ? 0.9 : 0.6 });
  }
  // GENERALS (user 2026-11-06: "ใน market ให้เลือกขุนพลที่จะขายได้ด้วย ... ตัวที่ซื้อขายได้คือตัวที่เปิดจาก กาชา สุ่มมาเท่านั้น"): one key per gacha general
  // (SSR / SS / A of game/gacha_rules.js). Players only: NPC traders never post or buy them (liq 0).
  for (const id of heroTradeIds()) {
    const t = heroTier(id), r = HERO_TIER_RARITY[t] || 'rare';
    addInfo(m, { key: 'hero:' + id, kind: 'hero', id, hero: id, rarity: r, tier: t, name: (HEROES[id] && HEROES[id].name) || id, value: HERO_VALUE[t] || 3000, liq: 0 });
  }
  CAT = m;
  return m;
}
export function keyInfo(key) {
  const c = catalog(), k = c.get(key);
  if (k || typeof key !== 'string' || !key.startsWith('eq:')) return k || null;
  // V10: legacy gear keys of old listings ('eq:sword:epic') resolve to the fixed piece ('eq:sword_r:rare')
  const [, base, rar] = key.split(':');
  const d0 = EQUIPMENT[base];   // live rarity of an Items-tab edited piece -> its stable tier key
  if (d0 && d0.tierRarity && rar === d0.rarity) return c.get(`eq:${base}:${d0.tierRarity}`) || null;
  const nb = fixedBaseOf(base, rar);
  return (nb && EQUIPMENT[nb] && c.get(`eq:${nb}:${EQUIPMENT[nb].rarity || 'common'}`)) || null;
}
/** Display entry for a key (tile drawing): equipment -> {base, rarity, slot}, pet -> {pet}, stack -> {id, n}. */
export function keyEntry(key, n = 1) {
  const k = keyInfo(key);
  if (!k) return null;
  if (k.kind === 'equipment') return { base: k.base, rarity: k.rarity, slot: k.slot, stats: Object.assign({}, (EQUIPMENT[k.base] && !EQUIPMENT[k.base].mythic && EQUIPMENT[k.base].stats) || {}) };
  if (k.kind === 'pet') return { pet: k.id };
  if (k.kind === 'hero') return { hero: k.id };
  return { id: k.id, n };
}
/** Short display name of a key: "Knight Sword (Rare)", "Herb", "Piglet (pet)". */
export function keyName(key) {
  const k = keyInfo(key);
  if (!k) return String(key);
  if (k.kind === 'equipment') return `${k.name} (${RARITIES[k.rarity].name})`;
  if (k.kind === 'pet') return `${k.name} (pet)`;
  if (k.kind === 'hero') return `${k.name} (${k.tier})`;
  return k.name;
}
/** Category label of a key (detail panel). */
export function keyKindLabel(key) {
  const k = keyInfo(key);
  if (!k) return '';
  if (k.kind === 'equipment') return `${RARITIES[k.rarity].name} ${SLOT_NAMES[k.slot] || 'Gear'}`;
  if (k.kind === 'pet') return 'Pet copy';
  if (k.kind === 'hero') return `General  ·  ${k.tier}  ·  arrives at Lv 1`;
  const r = RARITIES[k.rarity];
  return `${k.kind === 'material' ? 'Material' : 'Consumable'}${r && r.tier ? '  ·  ' + r.name : ''}`;
}
/** Rarity id used by the rarity filter for any entry. */
export function entryRarityId(entry) {
  if (!entry) return 'common';
  if (entry.pet) { const k = keyInfo('pet:' + entry.pet); return k ? k.rarity : 'rare'; }
  if (entry.hero) { const k = keyInfo('hero:' + entry.hero); return k ? k.rarity : 'rare'; }
  if (entry.base) return rarityOf(entry).id;
  const r = entryRarity(entry);
  return r ? r.id : 'common';
}
export function entryName(entry) { return entry && entry.hero ? ((HEROES[entry.hero] && HEROES[entry.hero].name) || entry.hero) : entry && entry.pet ? (PETS[entry.pet] ? PETS[entry.pet].name : entry.pet) : itemName(entry); }

// ------------------------------------------------------------------ deterministic price model
export const HOUR = 3600 * 1000;
const KNOT_FAST = 6 * HOUR, KNOT_SLOW = 48 * HOUR, KNOT_MARKET = 72 * HOUR;
function knot(key, layer, k) { return unit01(hash32('dn', key, layer, k)) * 2 - 1; }
function smooth(key, layer, x) {
  const k = Math.floor(x), f = x - k;
  const a = knot(key, layer, k), b = knot(key, layer, k + 1), s = (1 - Math.cos(f * Math.PI)) / 2;
  return a + (b - a) * s;
}
/** Slow seeded demand swing of an item at time t (ms): ~0.76 .. 1.24. Same on every machine. */
export function demand(key, t) {
  return 1 + 0.10 * smooth(key, 1, t / KNOT_FAST) + 0.09 * smooth(key, 2, t / KNOT_SLOW) + 0.05 * smooth('market', 3, t / KNOT_MARKET);
}
/** Fair unit price in Gold Tokens at time t (before live supply / demand pressure). */
export function fairSun(key, t) { const k = keyInfo(key); return k ? k.value * demand(key, t) : 0; }
/** Convert a unit price to Gold for comparisons. */
export function toSun(unit, cur) { return (+unit || 0) * (cur === 'star' ? STAR_VALUE : 1); }
/** Round a Gold price into a currency (star: >= 1). */
export function fromSun(sun, cur) { return cur === 'star' ? Math.max(1, Math.round(sun / STAR_VALUE)) : Math.max(1, Math.round(sun)); }
/** How much NPC buyers like a price: ratio = asked / fair (both Gold). 0.85 -> 2.2, 1 -> ~0.96, 1.2 -> 0.32, 1.5 -> 0.06. */
export function attract(ratio) { return Math.max(0, Math.min(4, 2.2 * Math.exp(-5.5 * (ratio - 0.85)))); }

const hourCache = new Map();
/**
 * Background NPC trades of one item key inside hour index h (= floor(t / HOUR)): [{t, unit, qty, cur, npc: true}].
 * Pure function of (key, h): the "market before you arrived" and between player trades. Cached.
 */
export function npcHour(key, h) {
  const ck = key + '@' + h;
  let out = hourCache.get(ck);
  if (out) return out;
  out = [];
  const k = keyInfo(key);
  if (k) {
    const lam = k.liq / 24, r = prng(hash32('nh', key, h));
    let n = 0, p = Math.exp(-lam), s = p;
    const u = r();
    while (u > s && n < 14) { n++; p *= lam / n; s += p; }
    for (let i = 0; i < n; i++) {
      const t = h * HOUR + Math.floor(r() * HOUR);
      const jit = (r() * 2 - 1) * 0.07;
      const star = k.starOk && r() < 0.3;
      const qty = k.lot > 1 ? 1 + Math.floor(Math.pow(r(), 2) * k.lot) : 1;
      const sun = fairSun(key, t) * (1 + jit);
      out.push({ t, unit: fromSun(sun, star ? 'star' : 'gold'), qty, cur: star ? 'star' : 'gold', npc: true });
    }
    out.sort((a, b) => a.t - b.t);
  }
  if (hourCache.size > 40000) hourCache.clear();
  hourCache.set(ck, out);
  return out;
}

// ------------------------------------------------------------------ NPC traders (names stay Latin; lines are speech -> Thai)
// deals(info) = what they post; lines: hawk (posting), thanks (they bought YOUR listing), idle (ticker chatter).
export const TRADERS = [
  { id: 'barnaby', name: 'Barnaby Brassbuckle', title: 'Dwarf smith', color: '#d0703a', deals: (k) => k.kind === 'equipment' && ['weapon', 'armor'].includes(k.slot) && k.rarity !== 'mythic',
    lines: { hawk: ['Fresh from the forge! Mind the sparks.', 'Steel that never says no!', 'Hammered it myself. Twice!'], thanks: ['Good metal finds good hands. Thanks!', 'A fine piece. Barnaby approves!'], idle: ['My anvil misses me already.', 'Who needs sleep when there is iron?'] } },
  { id: 'saffron', name: 'Lady Saffron', title: 'Collector', color: '#c890ff', deals: (k) => k.kind === 'equipment' && (k.rarity === 'legendary' || k.rarity === 'mythic'),
    lines: { hawk: ['Only the finest for my collection... and yours.', 'Rare treasures, darling. Star Tokens preferred.'], thanks: ['Exquisite! It will shine in my gallery.', 'Darling, you have taste. Sold!'], idle: ['Common things bore me terribly.', 'I collect stars. Literally.'] } },
  { id: 'marta', name: 'Old Marta', title: 'Herbalist', color: '#5ac04a', deals: (k) => (k.kind === 'material' && /herb|lily|flower|moss|mushroom|petal|honey|wood|plank|silk|seashell|coral|pearl/.test(k.id)) || (k.kind === 'consumable' && /snack|treat|cake|cocoa|pie|rice|dumpling|tea|candy|gingerbread|moon_cake/.test(k.id + (CONSUMABLES[k.id] || {}).use)),
    lines: { hawk: ['Fresh herbs, picked at dawn!', 'Good for the belly, good for the soul.', 'Mind the slime gel, dearie. It wiggles.'], thanks: ['Bless you, dearie. Just what I needed.', 'Oh, lovely! Into the soup it goes.'], idle: ['Back in my day, potions cost a feather.', 'My knees say rain is coming.'] } },
  { id: 'grumble', name: 'Grumble', title: 'Orc miner', color: '#8a8a94', deals: (k) => k.kind === 'material' && /ore|coal|shard|diamond|ingot|obsidian|magma|crystal|stone|rune|dust|bone|skull|fang|horn|scale/.test(k.id),
    lines: { hawk: ['Rocks! Shiny rocks! Buy rocks!', 'Grumble dig deep. Grumble sell cheap.'], thanks: ['Grumble like you. You good trader.', 'Hrrm! Fair price. Grumble happy.'], idle: ['Grumble not grumpy. Grumble just name.', 'Cave was loud today.'] } },
  { id: 'pip', name: 'Pip Quickfingers', title: 'Halfling dealer', color: '#ffd23f', deals: (k) => k.kind === 'consumable' && /box|key|crate|pouch|globe|present|egg|firework/.test(k.id),
    lines: { hawk: ['Boxes! Keys! Surprises! No questions asked!', 'What is inside? Only one way to find out!'], thanks: ['Ooh, a bargain! Pip thanks you kindly.', 'Into my pocket it goes. Pleasure!'], idle: ['I definitely did not pick that lock.', 'Psst. Want to buy a mystery?'] } },
  { id: 'quill', name: 'Professor Quill', title: 'Scholar', color: '#4a6aff', deals: (k) => k.kind === 'consumable' && /scroll|tome|book|elixir|candy|ink|coin|lantern|stone|feather|sk_/.test(k.id) || (k.kind === 'material' && /ink|parchment|rune/.test(k.id)),
    lines: { hawk: ['Knowledge, bottled and bound! Fair prices!', 'One scroll a day keeps ignorance away.'], thanks: ['Fascinating! A most valuable addition.', 'Splendid. I shall write a footnote about you.'], idle: ['Did you know slimes can count to three?', 'I misplaced my glasses. They are on my head.'] } },
  { id: 'bun', name: 'Auntie Bun', title: 'Pet breeder', color: '#ff9ac0', deals: (k) => k.kind === 'pet' || (k.kind === 'consumable' && /treat|bowl|honey|egg/.test(k.id)),
    lines: { hawk: ['Fluffy friends looking for a home!', 'Every pet comes with a free cuddle.'], thanks: ['They will be loved here, I promise!', 'Aww! Thank you, sweetie.'], idle: ['Mochi bit my bonnet again.', 'Never feed Sparky after midnight.'] } },
  { id: 'gale', name: 'Captain Gale', title: 'Sky trader', color: '#5ab8ff', deals: (k) => (k.kind === 'equipment' && ['cloak', 'ring', 'accessory', 'gem'].includes(k.slot) && k.rarity !== 'mythic') || (k.kind === 'material' && /feather|cloth|thread|leather|pelt|hide|silk|venom|sac|essence|ghost|shadow|star/.test(k.id)),
    lines: { hawk: ['Fresh off the sky ship! Exotic goods!', 'From the cloud isles, with love.'], thanks: ['Fair winds, friend! A fine trade.', 'That will sell well in the cloud isles.'], idle: ['The wind smells like profit today.', 'My parrot handles the accounting.'] } },
];
export const TRADER_BY_ID = Object.fromEntries(TRADERS.map((t) => [t.id, t]));
/** Trader that would post a key (deterministic pick among the specialists). */
export function traderFor(key, salt = 0) {
  const k = keyInfo(key);
  const list = k ? TRADERS.filter((t) => { try { return t.deals(k); } catch (e) { return false; } }) : [];
  const pool = list.length ? list : TRADERS;
  return pool[hash32('tr', key, salt) % pool.length];
}

// ------------------------------------------------------------------ Penny, the camp market broker (hub + market scene)
export const PENNY = { id: 'penny', name: 'Jin Bao', title: 'Market broker', color: '#2fa89a' };
export const PENNY_LINES = {
  greet: ['Welcome to the market, {name}!', 'Hello, {name}! Buying or selling today?', 'Ah, {name}! The prices are lively today.'],
  idle: ['Buy low, sell high, smile always!', 'Every sale pays a little fee to the market.', 'Seven percent for the market, the rest for you!', 'Fresh listings every few minutes!', 'Need tokens? Sell what you do not use!'],
  wave: ['Over here! Market is open!', 'Trade with the whole camp!', 'Check the price charts!', 'Press M anywhere in camp to open the market!'],
  sold: ['Psst! Something of yours sold!', 'Good news! Your mailbox has tokens!', 'Your listing found a buyer!'],
  buy: ['A fine purchase!', 'Enjoy your new treasure!', 'Pleasure doing business!'],
  post: ['Listed! Now we wait for a buyer.', 'Up on the board it goes!', 'Nice price. It should sell soon.'],
  cancel: ['Taken off the board. No harm done.', 'Changed your mind? That is fine.'],
  poor: ['Not enough tokens for that one.', 'Your purse is a little light.'],
  full: ['Your bag is full! Make some room first.'],
  bye: ['Come back soon!', 'Happy trading!', 'Mind your purse out there!'],
};
export function pennyLine(kind, name, rand = Math.random) {
  const L = PENNY_LINES[kind] || PENNY_LINES.idle;
  return L[Math.floor(rand() * L.length) % L.length].replace(/\{name\}/g, name || 'friend');
}
