// V4 shop (GDD_V4 §8): Neko's prices and stock rules. Pure data + seeded functions (Node-safe).
// Gold (items/gold_coin) is earned per won room (battle 20, survive/flag/altar 25, elite 40, boss 100) x act x difficulty,
// from boxes and from selling. Buying / selling lives in game/inventory.js (buyOffer / sellEntry).
// V10 (user): Neko no longer sells equipment (nor boxes that hold gear): the daily row is 6 adventure BUFF items
// (elixirs, boosts, stamina / EXP items) and sometimes materials, each with a stock of 1-5 per day (dailyStock).
import { EQUIPMENT, RARITY_ORDER, rollEquipment, makeRand, CONSUMABLES, MATERIALS, BOX_GOLD, rollBoxGold, GOLD, GOLD_ID, materialRarity, materialRollable, LOOT_RULES, MYTHIC_DROPS, STARTER_BOX_JOBS, starterBoxId } from './items.js';
import { PETS, PET_TRADE_ORDER } from './pets.js';

/** Supplies (always in stock): id -> price. */
export const SUPPLIES = [
  { id: 'stamina_potion', price: 150 },
  { id: 'grand_stamina_potion', price: 600 },
  { id: 'exp_scroll', price: 300 },
  { id: 'ap_reset_scroll', price: 500 },
  { id: 'pet_treat', price: 50 },
].filter((s) => CONSUMABLES[s.id]);
/** V5.1 price list of Neko's extra goods (also the Central Market's reference prices). V10: the two rotating "Daily
 *  Specials" come from SPECIAL_POOL only (no gear boxes, no buffs - the buffs are in the daily stock). */
export const SPECIALS = [
  { id: 'stamina_cookie', price: 80 }, { id: 'bubbling_tonic', price: 350 }, { id: 'exp_scroll_large', price: 1000 }, { id: 'wooden_box', price: 150 },
  { id: 'key_bronze', price: 250 }, { id: 'key_silver', price: 900 }, { id: 'silver_box', price: 1200 }, { id: 'material_crate', price: 600 },
  { id: 'elixir_might', price: 400 }, { id: 'elixir_guard', price: 400 }, { id: 'elixir_swift', price: 400 }, { id: 'elixir_luck', price: 500 },
  { id: 'elixir_wisdom', price: 600 }, { id: 'lucky_coin', price: 450 }, { id: 'camp_lantern', price: 350 }, { id: 'return_stone', price: 500 },
  { id: 'pet_food_bowl', price: 140 }, { id: 'gem_pouch', price: 1500 }, { id: 'bp_xp_ticket', price: 800 }, { id: 'snow_globe', price: 700 },
  { id: 'present_box', price: 1500 }, { id: 'firework', price: 300 }, { id: 'moon_cake', price: 200 }, { id: 'sk_scroll', price: 1200 },
].filter((s) => CONSUMABLES[s.id]);
export const SPECIALS_COUNT = 2;
/** V10: boxes that hold equipment - never sold by Neko any more. */
export const GEAR_BOXES = ['treasure_box', 'golden_box', 'wooden_box', 'silver_box', 'gem_pouch', 'snow_globe', 'present_box', 'mythic_box'];
/** V10: adventure buffs + stamina / EXP items of the daily stock: {id, price (Gold Tokens), w (pick weight)}. */
export const DAILY_BUFFS = [
  { id: 'elixir_might', price: 400, w: 3 }, { id: 'elixir_guard', price: 400, w: 3 }, { id: 'elixir_swift', price: 400, w: 3 },
  { id: 'elixir_luck', price: 500, w: 2 }, { id: 'elixir_wisdom', price: 600, w: 3 }, { id: 'lucky_coin', price: 450, w: 2 },
  { id: 'camp_lantern', price: 350, w: 2 }, { id: 'return_stone', price: 500, w: 2 }, { id: 'phoenix_feather', price: 2500, w: 0.6 },
  { id: 'bubbling_tonic', price: 350, w: 2 }, { id: 'stamina_cookie', price: 80, w: 2 }, { id: 'exp_scroll_small', price: 120, w: 2 },
  { id: 'exp_scroll_large', price: 1000, w: 1.5 },
].filter((s) => CONSUMABLES[s.id]);
const DAILY_IDS = new Set(DAILY_BUFFS.map((s) => s.id));
/** V10: Daily Specials pool (SPECIALS minus gear boxes and the daily-stock buffs). */
export const SPECIAL_POOL = SPECIALS.filter((s) => !GEAR_BOXES.includes(s.id) && !DAILY_IDS.has(s.id) && CONSUMABLES[s.id].use !== 'boost');
/** V10 daily stock: 6 cards, each 1-5 in stock; card 6 (45 %) and card 5 (25 %) may be a material instead. */
export const DAILY_STOCK = { count: 6, qty: [1, 5], matChance: 0.45, mat2Chance: 0.25, matPriceMul: 3 };
export const PET_PRICE = 1500;
export const PETS_FOR_SALE = PET_TRADE_ORDER.filter((id) => PETS[id]);
/** Per-pet Gold Token price in Neko's Buy tab (Balance Editor, Pets tab: balance_overrides.json pets.<id>.price);
 *  absent = PET_PRICE, 0 = that pet is not sold for Gold Tokens. */
export const PET_PRICES = {};
export function petPrice(id) { const v = PET_PRICES[id]; return Number.isInteger(v) && v >= 0 ? v : PET_PRICE; }
/** Daily gear price by rarity; selling equipment pays SELL_RATE of it. */
export const RARITY_PRICE = { common: 120, rare: 450, epic: 1500, legendary: 5000, mythic: 25000 };
export const SELL_RATE = 0.25;
/** Materials sell for 5-40 Gold each. */
export const MATERIAL_PRICE = {
  wood: 5, slime_gel: 5, herb: 6, leather: 8, bone: 8, cloth: 10, iron_ore: 12, monster_fang: 15, crystal_shard: 20, gold_dust: 25, ancient_rune: 40,
};
export const DAILY_COUNT = 6;
/** V5.1 Star tab "Mythic of the Day" (one seeded Mythic piece per local day) price in Star Tokens. */
export const MYTHIC_DAILY_STARS = 30;
/** Gold per won room type (x (act + 1) x difficulty multiplier). */
export const ROOM_GOLD = { battle: 20, survive: 25, flag: 25, altar: 25, elite: 40, boss: 100, treasure: 30 };
export const GOLD_DIFF_MUL = { normal: 1, hard: 1.4, extreme: 1.8 };
export { BOX_GOLD, GOLD, GOLD_ID };
export const MAX_GOLD = 9999999;
export const MAX_BUY = 99;
// V4.1 Star Tokens (premium currency, items/star_token): earned in profile.computeRunStars, spent in Neko's Star tab.
export const MAX_STARS = 99999;
// V10 (user): boss Star chance 20 % and at most ONE boss Star Token per run (room.js / profile.computeRunStars).
// victory / daily 0 too (user 2026-10-25: "star token ไม่ดรอปอีกต่อไป") - no Star Tokens from adventures at all
// boss: 0 (user 2026-10-25: "ไม่ดรอป star token กับบอสในด่านอีกแล้ว ปรับให้หมด") - bosses never drop Star Tokens
export const STAR_REWARD = { boss: 0, bossChance: LOOT_RULES.bossStar, bossMax: LOOT_RULES.starsPerRun, victory: 0, daily: 0, diffMul: { normal: 1, hard: 1.5, extreme: 2 } };
/** V4.2: does the boss room at run.roomLog index `idx` drop a Star Token? Seeded per run + room (V10: 20 %). */
export function bossStarRoll(seed, idx) {
  let h = ((seed >>> 0) ^ 0x5174a7) + (idx | 0) * 0x9e3779b1;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296 < STAR_REWARD.bossChance;
}
/** V10: Star Token of the won boss room at run.roomLog index `idx` -> {star, lucky?}. None once an earlier boss room of
 *  this run gave one (STAR_REWARD.bossMax = 1 per run); else the seeded 20 % roll, then the Elixir of Luck re-roll. */
export function runStarRoll(run, idx) {
  const had = ((run && run.roomLog) || []).filter((r) => r && r.type === 'boss' && r.star).length;
  if (!run || had >= STAR_REWARD.bossMax) return { star: false };
  if (bossStarRoll(run.seed, idx)) return { star: true };
  if (run.boosts && run.boosts.luck && bossStarRoll((run.seed ^ 0x1ac4) >>> 0, idx)) return { star: true, lucky: true };
  return { star: false };
}
/** Star tab offers: give 'atpower' (refill to full) | 'item' (+n of a consumable) | 'pet' (+1 copy). Prices in Star Tokens. */
export const STAR_OFFERS = [
  { id: 'star_stamina', name: 'Full ATpower Refill', give: 'atpower', price: 5, tile: 'grand_stamina_potion', desc: 'Refills your ATpower (PvP energy) to full (20) right now.' },   // id kept; was a Stamina refill (2026-10-20)
  { id: 'star_ap_reset', name: 'AP Reset Scroll', give: 'item', item: 'ap_reset_scroll', n: 1, price: 3, desc: 'Refunds all AP spent by one hero.' },
  { id: 'star_exp3', name: 'EXP Scroll x3', give: 'item', item: 'exp_scroll', n: 3, price: 4, desc: 'Three EXP Scrolls (+500 EXP to a hero each).' },
  // V5.1
  { id: 'star_bp_gold', name: 'Golden BP XP Ticket', give: 'item', item: 'bp_xp_ticket_gold', n: 1, price: 4, desc: '+2,000 Battle Pass XP (two levels) when used.' },
  // job starter boxes (user 2026-10-30): the job's full Lv 1 basic set, 80 Star Tokens each (data/items.js STARTER_BOX_JOBS)
].concat(STARTER_BOX_JOBS.map(([job, nm]) => ({ id: 'star_' + starterBoxId(job), name: nm + ' Box', give: 'item', item: starterBoxId(job), n: 1, price: 80, starterBox: true,
  desc: `A full starter set for the ${nm} job: +4 weapon, +4 armour and 4 more pieces.` }))).concat(PET_TRADE_ORDER.filter((id) => PETS[id]).map((id) => ({ id: 'star_pet_' + id, name: PETS[id].name, give: 'pet', pet: id, price: 10, desc: 'One more copy of this pet.' })));

export function supplyPrice(id) { const s = SUPPLIES.find((x) => x.id === id); return s ? s.price : 0; }
export function gearPrice(item) { return RARITY_PRICE[(item && item.rarity) || 'common'] || RARITY_PRICE.common; }
/** Sell value of one material (MATERIALS[id].price, the old MATERIAL_PRICE table, else 5; Items tab may set 0 = unsellable). */
export function materialPrice(id) { const m = MATERIALS[id]; return !m ? 0 : Number.isFinite(m.price) ? m.price : MATERIAL_PRICE[id] || 5; }
/** Sell value of one unit of an inventory entry (equipment instance or {id}). 0 = cannot be sold. */
export function sellPrice(entry) {
  if (!entry) return 0;
  // Balance Editor Items tab: d.sell / d.price = sell value (0 = cannot be sold), d.sellable === false = never sold
  if (entry.base) { const d = EQUIPMENT[entry.base]; return d && d.sellable !== false ? (Number.isInteger(d.sell) ? d.sell : Math.max(1, Math.round(gearPrice(entry) * SELL_RATE))) : 0; }
  if (MATERIALS[entry.id]) return MATERIALS[entry.id].sellable === false ? 0 : materialPrice(entry.id);
  const cd = CONSUMABLES[entry.id];   // consumables: sold only with an edited price
  if (cd && cd.sellable !== false && Number.isInteger(cd.price)) return cd.price;
  return 0;
}

/** Local calendar day key 'YYYY-MM-DD' (the daily stock and its sold-out marks reset at local midnight). */
export function dayKey(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** ms until the next local midnight (new stock). */
export function msToRestock(now = Date.now()) {
  const d = new Date(now); const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, next.getTime() - now);
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const SLOT_CYCLE = ['weapon', 'armor', 'cloak', 'ring', 'accessory', 'gem'];
/** V10: today's daily stock (same for everyone on that day): [{idx, id, price, qty, mat}] - buffs / stamina / EXP items
 *  (distinct, weighted) and sometimes a material (card 6: 45 %, card 5: 25 %), each 1-5 in stock. */
export function dailyStock(day = dayKey()) {
  const rand = makeRand(hashStr('neko-stock-' + day)), D = DAILY_STOCK;
  const pool = DAILY_BUFFS.slice(), out = [];
  const mats = Object.keys(MATERIALS).filter((id) => materialRollable(id, 1) && materialRarity(id) !== 'legendary');
  for (let i = 0; i < D.count; i++) {
    const qty = D.qty[0] + Math.floor(rand() * (D.qty[1] - D.qty[0] + 1));
    const matHere = (i === D.count - 1 && rand() < D.matChance) || (i === D.count - 2 && rand() < D.mat2Chance);
    if (matHere || !pool.length) {
      const id = mats[Math.floor(rand() * mats.length) % mats.length];
      const unit = materialPrice(id) || 5;
      out.push({ idx: i, id, price: Math.max(10, Math.round(unit * D.matPriceMul / 5) * 5), qty, mat: true });
      continue;
    }
    const tot = pool.reduce((x, y) => x + y.w, 0);
    let r = rand() * tot, k = 0;
    for (; k < pool.length - 1; k++) { r -= pool[k].w; if (r <= 0) break; }
    const pick = pool.splice(k, 1)[0];
    out.push({ idx: i, id: pick.id, price: pick.price, qty, mat: false });
  }
  return out;
}
/** V5.1: today's 2 Daily Specials [{id, price}] (same for everyone that day). */
export function dailySpecials(day = dayKey()) {
  const rand = makeRand(hashStr('neko-special-' + day));
  const pool = SPECIAL_POOL.slice(), out = [];
  for (let i = 0; i < SPECIALS_COUNT && pool.length; i++) out.push(pool.splice(Math.floor(rand() * pool.length) % pool.length, 1)[0]);
  return out;
}
/** V5.1: the Star tab's Mythic of the Day (seeded per local day). -> {item, price} */
export function dailyMythic(day = dayKey()) {
  if (!MYTHIC_DROPS) return null;   // V11 (user): Mythic is off (and the offer is not shown since V10 anyway)
  const rand = makeRand(hashStr('neko-mythic-' + day));
  return { item: rollEquipment(rand, { rarity: 'mythic' }), price: MYTHIC_DAILY_STARS };
}
/** Gold inside an opened box (seeded by the caller's rand). */
export const boxGold = rollBoxGold;

// ------------------------------------------------------------------ Neko (shop keeper) lines
export const NEKO_LINES = {
  idle: ['Nya~ Fresh potions, purr-fectly priced!', 'Gold Tokens for goods, goods for Gold Tokens, nya!', 'Psst! Today\'s elixirs are extra fizzy.', 'Mrrow... business is slow. Buy something?', 'I sharpen my claws on bargains!', 'Come see, come see! Neko\'s shop is open!', 'No refunds. Only purrs.', 'Mochi, Sparky, Hoot... I have friends for sale, nya~',
    'Nya~ Goods from every book in Arcadus! Well, the nice ones.', 'Milo says his prices are better. Milo also sells used spoons, nya.', 'Kitty tried to pick my lock. I sold her a better lock, nya~', 'The Market is big, but my shop has purrs. Purrs are free!', 'Mrrow... a nap in the sun, then more selling. Purr-fect plan.', 'Margaret\'s explorers always come back hungry. Snacks, nya!'],
  greet: ['Welcome, {name}! Nya~', 'Ooh, {name}! Your purse looks heavy today.', 'Hello hello, {name}! Come browse!', 'Nya~! {name}, you smell like adventure. And mud.', '{name}! My favourite customer! ...Do not tell Milo.'],
  wave: ['Over here, nya~!', 'Shop is open!', 'Shiny things! Shiny!', 'Psst! Over here! New stock, nya~', 'Yoo-hoo! Shiny things this way!'],
  buy: ['Thank you, nya~!', 'A purr-fect choice!', 'Pleasure doing business!', 'Mrrr, good taste!', 'Yay! More Gold Tokens for my fish fund!'],
  buyPet: ['A new friend! Treat them well, nya~', 'They already love you!', 'Hehe, they purr like me!'],
  sell: ['I\'ll take it! Nya~', 'Ooh, shiny. Sold!', 'Fair price, fair paws.', 'Into my sack it goes!'],
  poor: ['Nya... not enough Gold Tokens!', 'Come back with more coins, nya~', 'My prices are fair, your purse is not!', 'Win some rooms first, nya!'],
  soldOut: ['Sold out! New stock tomorrow, nya~'],
  browse: ['Take your time, nya~', 'Everything is hand-picked!', 'This one? Good eye!', 'Ooh, that one is lucky. Probably. Nya~', 'Mrrr, the shiny ones go fast!'],
  bye: ['Come back soon, nya~!', 'Bye-bye! Stay shiny!', 'Mrrow! See you!'],
};
export function nekoLine(kind, name, rand = Math.random) {
  const L = NEKO_LINES[kind] || NEKO_LINES.idle;
  return L[Math.floor(rand() * L.length) % L.length].replace(/\{name\}/g, name || 'friend');
}
