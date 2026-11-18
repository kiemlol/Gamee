// Blacksmith forge rules (camp NPC Bruno, scenes/forge.js UI). Pure + Node-safe; every mutating call persists via
// game.persist() when a game is passed (inventory.js). Instance fields live on the equipment entry in the profile:
//   item.plus (0..10) and item.opts ([{k, v}] x 3) - see data/items.js (enhanceStats / OPTION_POOLS / forgedStats).
// Tabs:
//   Upgrade   +1..+10, 1 ore per attempt (Emberstone = weapons, Elustone = everything else); +1..+4 always succeed, then
//             +5 70 % / +6 60 % / +7 50 % / +8 40 % / +9 30 % / +10 20 %. A failed attempt DESTROYS the item unless an
//             Anti-Break Scroll is in the third slot (item kept at its level, scroll used up). Success never uses the scroll.
//   Options   1 Sun Ore per roll: all 3 option slots are rerolled; an Option Lock Scroll keeps one chosen slot (used up).
//   Fusion    3 FREE hunt copies (2026-11-06) -> 1 new free copy of a random hunt piece: 80 % the LOWEST rarity among them,
//             20 % one rarity higher (capped at the best rarity of the pool). It starts at +0 with no options; the inputs'
//             +levels and options are lost. Old gear is not taken any more (no old piece can be made: NO_OLD_GEAR).
//   Exchange  common / rare / epic materials -> Sun Ore / Emberstone / Elustone (EXCHANGE below).
import { huntForgeSet, huntPiece, huntOptsSet, huntFusionPool, huntAddFree, huntEntry, huntIcon } from './hunt_equip.js';   // Yellow Turban pieces in the Upgrade tab (2026-10-30)
import { EQUIPMENT, MATERIALS, materialRarity, isDraftItem, ENHANCE_MAX, enhanceLevel, itemOptions, rollOption, OPTION_SLOTS, rollEquipment, itemName, makeGear, MYTHIC_DROPS } from '../data/items.js';
import { inventoryOf, countOf, removeId, addItem, itemByUid, whoEquips, removeAt, equipItem } from './inventory.js';
import { spendStars, addStars } from './profile.js';
import { withoutNew } from './newitems.js';   // demo seeding is never NEW
import { questEvent } from './quest_events.js';   // camp UI v2.1 daily / weekly quest progress

/** Either scroll slot can be paid with Star Tokens instead (same effect; Anti-Break: only spent on a failure). */
export const STAR_COST = 10;
/** Star Token price of the Anti-Break protection for the next upgrade: (target - 4) x 10 (+5 = 10 ... +12 = 80); 0 = no risk. */
export function antiBreakStarCost(item) { const target = enhanceLevel(item) + 1; return target > 4 ? (target - 4) * 10 : 0; }
export function starsOf(p) { return Math.max(0, Math.floor(+(p && p.stars) || 0)); }

export const EMBERSTONE = 'emberstone', ELUSTONE = 'elustone', SUN_ORE = 'sun_ore';
export const ANTI_BREAK = 'anti_break_scroll', LOCK_SCROLL = 'option_lock_scroll';
/** Success chance of reaching +N (index = target level). */
export const UPGRADE_RATE = [1, 1, 1, 1, 1, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.15, 0.1];   // +11 / +12: Bond Lv 5 only
/** Highest upgrade that never fails. */
export const SAFE_LEVEL = 4;
/** Boss rooms: each drop rolls on its own (data independent of the room loot caps). */
export const BOSS_SCROLL_CHANCE = { [ANTI_BREAK]: 0.12, [LOCK_SCROLL]: 0.12 };
/** Fusion: chance the result is one rarity higher. FUSION_TIERS = equipment rarity ladder of the game (V10 gear is
 *  Common Lv 1 / Rare Lv 10 `_r` / Mythic; legacy Epic / Legendary count as Rare). */
export const FUSION_UP = 0.2;
export const FUSION_TIERS = ['common', 'rare', 'mythic'];

/** Equipped pieces are locked out of every forge action (the hero must take them off on the Heroes screen first). */
export const EQUIPPED_MSG = 'Unequip it first (Heroes screen).';
export function isEquipped(p, uid) { return !!whoEquips(p, uid); }

const save = (game) => { if (game && game.persist) game.persist(); };
const fail = (msg) => ({ ok: false, msg });

/** Ore an upgrade of this piece needs. */
export function oreFor(item) {
  const slot = item && (item.slot || (EQUIPMENT[item.base] && EQUIPMENT[item.base].slot));
  return slot === 'weapon' ? EMBERSTONE : ELUSTONE;
}
/** Balance Editor Items tab per-piece forge rules (absent = the global rules): highest + level, ores per attempt. */
export function itemMaxPlus(item) { const d = item && EQUIPMENT[item.base]; return d && Number.isInteger(d.maxPlus) ? Math.max(0, Math.min(ENHANCE_MAX, d.maxPlus)) : ENHANCE_MAX; }
export function oreCostFor(item) { const d = item && EQUIPMENT[item.base]; return d && Number.isInteger(d.oreCost) && d.oreCost > 0 ? d.oreCost : 1; }
/** Chance (0..1) of the next upgrade (0 at +10). */
export function upgradeChance(item, p = null) {
  const n = enhanceLevel(item);
  if (n >= Math.min(maxPlus(p), itemMaxPlus(item))) return 0;
  const r = UPGRADE_RATE[n + 1];
  return r >= 1 ? 1 : Math.min(1, r + bondUpgradeBonus(p));
}
/** Highest upgrade the forge allows for this profile: +10, or +12 at Bruno Bond Lv 5. */
export function maxPlus(p) { return bondLevel(p) >= 5 ? Math.min(ENHANCE_MAX, 12) : 10; }
/** Can the next upgrade break the item? */
export function canBreak(item) { return enhanceLevel(item) + 1 > SAFE_LEVEL; }

/** Pre-check for the Upgrade tab. -> {ok, msg, ore, have, chance, target, risky, scroll (owned + wanted)} */
export function upgradeInfo(p, uid, useScroll = false, pay = 'scroll') {
  const it = itemByUid(p, uid);
  if (!it) return Object.assign(fail('Put a piece of equipment in the first slot.'), { empty: true });
  if (whoEquips(p, it.uid)) return Object.assign(fail(EQUIPPED_MSG), { equipped: true });   // worn gear never enters the forge
  const n = enhanceLevel(it), ore = oreFor(it), have = countOf(p, ore);
  const oreN = oreCostFor(it);
  const base = { ore, oreN, have, target: n + 1, chance: upgradeChance(it, p), bond: n + 1 > SAFE_LEVEL ? bondUpgradeBonus(p) : 0, risky: canBreak(it), scrolls: countOf(p, ANTI_BREAK) };
  base.pay = pay === 'stars' ? 'stars' : 'scroll'; base.stars = starsOf(p);
  base.starCost = antiBreakStarCost(it);
  base.scroll = !!useScroll && (base.pay === 'stars' ? base.starCost > 0 && base.stars >= base.starCost : base.scrolls > 0);
  const icap = itemMaxPlus(it), cap = Math.min(maxPlus(p), icap);
  if (n >= cap) return Object.assign(base, fail(icap < maxPlus(p) ? `Already +${cap}. It cannot go higher!` : cap < ENHANCE_MAX ? `+${cap} is the limit. Bond Lv 5 with Bruno unlocks +11 and +12.` : `Already +${cap}. It cannot go higher!`), { max: true });
  if (have < oreN) return Object.assign(base, fail(`Needs ${oreN} ${MATERIALS[ore].name}.`));
  return Object.assign(base, { ok: true, msg: '' });
}
/**
 * One upgrade attempt. opts {scroll: bool (use an Anti-Break Scroll if owned), rand}.
 * -> {ok, result: 'success' | 'kept' | 'destroyed', level, item, usedScroll, msg}
 */
export function upgradeItem(game, p, uid, opts = {}) {
  const rand = opts.rand || Math.random;
  const info = upgradeInfo(p, uid, opts.scroll, opts.pay);
  if (!info.ok) return info;
  const it = itemByUid(p, uid), name = itemName(it);
  removeId(null, p, info.ore, info.oreN || 1);
  const n = enhanceLevel(it);
  // Star Token Anti-Break: always paid up front (success or failure); the scroll is only used on a failure
  const paidStars = info.scroll && info.pay === 'stars' ? info.starCost : 0;
  if (paidStars) spendStars(p, paidStars);
  if (rand() < info.chance) {
    it.plus = n + 1;
    if (it.hunt) huntForgeSet(p, it.uid, it.plus);   // a Yellow Turban copy: its +level lives in the hunt bag
    save(game);
    questEvent(p, 'forge', 1); return { ok: true, result: 'success', level: it.plus, item: it, usedScroll: false, paidStars, msg: `Success! ${itemName(it)}` + (paidStars ? ` (${paidStars} Star Tokens used)` : '') };
  }
  if (info.scroll) {
    const stars = info.pay === 'stars';
    if (!stars) removeId(null, p, ANTI_BREAK, 1);
    save(game);
    questEvent(p, 'forge', 1); return { ok: true, result: 'kept', level: n, item: it, usedScroll: !stars, paidStars,
      msg: stars ? `Failed... ${paidStars} Star Tokens saved ${name}.` : `Failed... the Anti-Break Scroll saved ${name}.` };
  }
  if (it.hunt) huntForgeSet(p, it.uid, null);   // the broken Yellow Turban copy leaves the bag
  const list = inventoryOf(p).equipment, idx = list.indexOf(it);
  if (idx >= 0) removeAt(null, p, 'equipment', idx);
  save(game);
  questEvent(p, 'forge', 1); return { ok: true, result: 'destroyed', level: n, item: it, usedScroll: false, msg: `Failed! ${name} broke into pieces.` };
}

/** Reroll all option slots (1 Sun Ore). opts {lock: slot index | null (uses 1 Option Lock Scroll), rand}.
 *  -> {ok, msg, opts, locked} */
export function rerollOptions(game, p, uid, opts = {}) {
  const rand = opts.rand || Math.random;
  const it = itemByUid(p, uid);
  if (!it) return fail('Put a piece of equipment in the first slot.');
  if (whoEquips(p, it.uid)) return Object.assign(fail(EQUIPPED_MSG), { equipped: true });
  if (countOf(p, SUN_ORE) < 1) return fail('Needs 1 Sun Ore.');
  const cur = itemOptions(it);
  let lock = opts.lock == null || opts.lock < 0 ? -1 : Math.floor(opts.lock);
  if (lock >= 0) {
    if (lock >= OPTION_SLOTS || !cur[lock]) return fail('That slot has no option to lock yet.');
    if (opts.lockPay === 'stars') { if (starsOf(p) < STAR_COST) return fail(`Needs ${STAR_COST} Star Tokens.`); }
    else if (countOf(p, LOCK_SCROLL) < 1) return fail('Needs 1 Option Lock Scroll.');
  }
  const free = bondLevel(p) >= 4 && rand() < BOND_FREE_ROLL;   // Bond Lv 4: sometimes Bruno rolls for free
  if (!free) removeId(null, p, SUN_ORE, 1);
  if (lock >= 0) { if (opts.lockPay === 'stars') spendStars(p, STAR_COST); else removeId(null, p, LOCK_SCROLL, 1); }
  const next = [];
  for (let i = 0; i < OPTION_SLOTS; i++) next.push(i === lock ? cur[i] : rollOption(rand, i));
  it.opts = next;
  if (it.hunt) huntOptsSet(p, it.uid, next);   // a hunt copy (free or worn): its options live in the hunt bag / on the general
  save(game);
  questEvent(p, 'forge', 1); return { ok: true, msg: free ? 'New options! (free roll - Bond)' : 'New options!', opts: next, locked: lock, free, paidStars: lock >= 0 && opts.lockPay === 'stars' ? STAR_COST : 0 };
}

/** Fusion tier of a rarity id (legacy Epic / Legendary = Rare). */
export function fusionTier(rarity) { return rarity === 'common' || !rarity ? 0 : rarity === 'mythic' ? 2 : 1; }
/** Result rarity range of 3 pieces: {base, up} (rarity ids). */
export function fusionOdds(items) {
  let top = MYTHIC_DROPS ? FUSION_TIERS.length - 1 : 1;   // V11 (user): Mythic off -> Rare is the best fusion result
  if (items.length && items.every((it) => it && it.hunt)) top = huntTop();   // hunt copies: the best rarity the hunt pool has
  const t = Math.min(top, ...items.map((it) => fusionTier(it && it.rarity)));
  return { base: FUSION_TIERS[t], up: FUSION_TIERS[Math.min(top, t + 1)], chanceUp: t + 1 <= top ? FUSION_UP : 0 };
}
/** Highest fusion tier the hunt pool holds (Rare today: hunt pieces are Common basics or Rare set pieces). */
function huntTop() { let t = 0; for (let i = 0; i < FUSION_TIERS.length; i++) if (huntFusionPool(FUSION_TIERS[i]).length) t = i; return t; }
/** A random hunt piece id of rarity r (falls down to a lower rarity if the pool has none). */
export function rollHuntFused(rand, r) {
  for (let t = FUSION_TIERS.indexOf(r); t >= 0; t--) { const L = huntFusionPool(FUSION_TIERS[t]); if (L.length) return L[Math.min(L.length - 1, Math.floor(rand() * L.length))]; }
  return null;
}
/** A random new piece of rarity r (old gear: null under NO_OLD_GEAR). */
export function rollFused(rand, r) {
  if (r === 'mythic') return rollEquipment(rand, { rarity: 'mythic' });
  if (r === 'rare') return rollEquipment(rand, { tier: 'rare' });
  return rollEquipment(rand, { max: 'common' });
}
/** Fuse 3 FREE hunt copies (uids 'hunt:<id>:<j>'). -> {ok, msg, item (the new copy's forge entry), up, lost} */
export function fuseItems(game, p, uids, opts = {}) {
  const rand = opts.rand || Math.random;
  const set = [...new Set(Array.isArray(uids) ? uids.map(String) : [])];
  if (set.length !== 3) return fail('Put 3 pieces of equipment in the slots.');
  const bad = (u) => u.startsWith('hunt:') && !(/^hunt:[a-z0-9_]+:(0|[1-9][0-9]{0,4})$/.test(u) && huntPiece(u.split(':')[1]));   // one copy, one name
  const items = set.map((u) => (bad(u) ? null : itemByUid(p, u)));
  if (items.some((x) => !x)) return fail('One of the pieces is missing.');
  if (items.some((x) => whoEquips(p, x.uid))) return Object.assign(fail(EQUIPPED_MSG), { equipped: true });
  if (items.some((x) => !x.hunt || !String(x.uid).startsWith('hunt:'))) return fail('Only free set / basic gear can be fused.');   // worn copies ('huntw:') and old gear never
  if (set.some((u, i) => u !== items[i].uid) || new Set(items.map((x) => x.uid)).size !== 3) return fail('One of the pieces is missing.');   // 'hunt:x:01' / 'hunt:x:-1': one copy named twice
  { const pool = new Set(huntFusionPool()); if (items.some((x) => !pool.has(x.huntId))) return fail('Boss relics and event gear cannot be fused.'); }   // inputs = the same pool as the results: a boss-only relic or a closed-event piece never melts
  const odds = fusionOdds(items);
  const up = odds.chanceUp > 0 && rand() < odds.chanceUp;
  const id = rollHuntFused(rand, up ? odds.up : odds.base);
  if (!id) return fail('The forge fizzled.');
  const lost = items.some((x) => enhanceLevel(x) > 0 || itemOptions(x).some(Boolean));
  // highest copy index first, so the other uids of the same piece still point at the right copies
  const order = items.slice().sort((a, b) => String(a.huntId).localeCompare(String(b.huntId)) || b.huntIdx - a.huntIdx);
  for (const x of order) huntForgeSet(p, x.uid, null);
  const uid = huntAddFree(p, id);
  const [, , j] = uid.split(':');
  const made = huntEntry(id, +j, 0, huntIcon, []);
  save(game);
  questEvent(p, 'forge', 1); return { ok: true, msg: `${itemName(made)}!`, item: made, up, lost };
}

// ------------------------------------------------------------------ Exchange
/** Material groups the smith takes. cost x material -> give x output. */
export const EXCHANGE_GROUPS = {
  common: { ids: ['iron_ore', 'crystal_shard', 'copper_ore', 'silver_ore', 'coal', 'iron_ingot'], sun: [10, 1], ore: [20, 1] },
  rare: { ids: ['gold_ore', 'ruby_shard', 'sapphire_shard', 'emerald_shard', 'amethyst_shard', 'topaz_shard', 'obsidian_chunk', 'frost_crystal'], sun: [1, 1], ore: [2, 1] },
  epic: { ids: ['mithril_ore', 'magma_core', 'moon_stone', 'sun_stone', 'gold_ingot'], sun: [1, 2], ore: [1, 1] },
};
export const EXCHANGE_OUT = [SUN_ORE, EMBERSTONE, ELUSTONE];
/** Every material id the smith takes, in table order. */
export const EXCHANGE_IDS = [].concat(...Object.values(EXCHANGE_GROUPS).map((g) => g.ids)).filter((id) => MATERIALS[id]);
/** Group key of a material id (null = not exchangeable). */
export function exchangeGroup(id) { for (const k in EXCHANGE_GROUPS) if (EXCHANGE_GROUPS[k].ids.includes(id)) return k; return null; }
/** {cost, give} of one trade of `id` into `out`, or null. */
export function exchangeRate(id, out) {
  const g = EXCHANGE_GROUPS[exchangeGroup(id)];
  if (!g || !EXCHANGE_OUT.includes(out)) return null;
  const [cost, give] = out === SUN_ORE ? g.sun : g.ore;
  return { cost, give };
}
/** How many trades of `id` -> `out` the profile can afford. */
export function exchangeMax(p, id, out) { const r = exchangeRate(id, out); return r ? Math.floor(countOf(p, id) / r.cost) : 0; }
/** Trade `times` x. -> {ok, msg, spent, got} */
export function exchange(game, p, id, out, times = 1, rand = Math.random) {
  const r = exchangeRate(id, out);
  if (!r) return fail('The blacksmith does not take that.');
  const n = Math.max(1, Math.floor(+times || 1));
  if (exchangeMax(p, id, out) < n) return fail(`Needs ${r.cost * n} ${MATERIALS[id].name}.`);
  const spent = removeId(null, p, id, r.cost * n);
  let bonus = 0;   // Bond Lv 1: each trade has a 5 % chance of 1 extra ore
  if (bondLevel(p) >= 1) for (let i = 0; i < n; i++) if (rand() < BOND_EXCHANGE_BONUS) bonus++;
  const res = addItem(null, p, { id: out, n: r.give * n + bonus });
  const lostTrades = Math.ceil(Math.max(0, res.lost - bonus) / r.give);   // the Bond bonus ore is lost first (never refunded)
  if (lostTrades > 0) withoutNew(() => addItem(null, p, { id, n: lostTrades * r.cost }));   // bag full: refund (not NEW)
  save(game);
  return { ok: res.stored > 0, msg: `+${res.stored} ${MATERIALS[out].name}` + (bonus ? `  (+${bonus} Bond bonus)` : ''), spent, got: res.stored, bonus };
}

// ------------------------------------------------------------------ boss drops
/** Extra boss-room drops (Anti-Break / Option Lock Scroll, 12 % each x `rate`: the Adventure item drop rule,
 *  items.runDropRate). Entries carry `_bonus` so they never count against the run's loot caps (items.lootLeft / results.js). */
export function bossScrollDrops(rand, rate = 1) {
  const out = [];
  for (const id in BOSS_SCROLL_CHANCE) if (rand() < BOSS_SCROLL_CHANCE[id] * rate) out.push({ id, n: 1, _bonus: true });
  return out;
}

// ------------------------------------------------------------------ debug / screenshots (?scene=forge&forgedemo=1)
/** Sample forge stock: a +6 Knight Sword with options, a few spare pieces and every forge material. Once per profile. */
/** (demo seeding never marks items NEW) */
export function forgeDemo(...a) { return withoutNew(() => forgeDemo_(...a)); }
function forgeDemo_(game, p) {
  if (!p || p._forgeDemo) return;
  p._forgeDemo = true;
  const g = (base, extra) => { const it = makeGear(base); if (it) addItem(null, p, Object.assign(it, extra || {})); };
  g('red_cloak', { plus: 6, opts: [{ k: 'str', v: 7 }, { k: 'hp', v: 55 }, { k: 'boss', v: 6 }] });   // (old weapons / armour removed 2026-11-01)
  g('amulet', { plus: 3 });
  const worn = inventoryOf(p).equipment[inventoryOf(p).equipment.length - 1];
  if (worn && p.heroId) equipItem(null, p, p.heroId, worn.uid);   // one worn piece: shows the 'Equipped' lock
  for (const b of ['ruby_ring', 'blue_cloak', 'gem_red']) g(b);
  g('red_cloak_r');
  if (starsOf(p) < 30) addStars(p, 30 - starsOf(p));   // Star Token payment for the scroll slots
  for (const [id, n] of [[EMBERSTONE, 12], [ELUSTONE, 9], [SUN_ORE, 15], [ANTI_BREAK, 3], [LOCK_SCROLL, 2], ['iron_ore', 46], ['gold_ore', 7], ['magma_core', 3], ['coal', 12]]) addItem(null, p, { id, n });
  save(game);
}

// ------------------------------------------------------------------ Bond with Bruno (NPC3: camp service NPC)
// Gifts are pieces of EQUIPMENT (never ores): unequipped only. Points = rarity value x (1 + 0.25 x plus), x2 for the
// gear he loves (heavy weapons + heavy armor, BRUNO_LOVES). Saved as p.smithBond = {pts, seen} (old saves: 0).
export const BOND_THRESHOLDS = [50, 150, 350, 700, 1200];
export const BOND_MAX = BOND_THRESHOLDS.length;
export const BOND_GIFT_VALUE = { common: 10, rare: 30, epic: 30, legendary: 30, mythic: 100 };
export const BOND_LOVE_MUL = 2;
export const BOND_EXCHANGE_BONUS = 0.05, BOND_FREE_ROLL = 0.1;
/** Bruno's favourite gear: axes / maces / greatswords and plate-style heavy armor (real item ids). */
export const BRUNO_LOVES = [];   // (2026-11-01: every old weapon / armour piece was removed - his loves are BRUNO_LOVES_SET / _MATS)
// NEW GIFTS (user 2026-10-31: "หน้า blacksmith ตรง bond ให้ส่งไอเทมพวกผ้าเหลืองและไอเทมใหม่ๆให้ npc ได้ด้วย"): the old gear is out of
// MTW, so Bruno also takes (1) the free copies of the wearable SET pieces (Yellow Turban / basic Lv 1 / Explore dungeon / bandit gear,
// profile.huntBags.yt.gear, uid 'hunt:<id>:<j>') and (2) MATERIALS from the main bag (uid 'mat:<id>', given 1 / 10 / all at once).
// Never the forge's own ores and scrolls (they pay for his work) and never draft items. A smith loves metal: ores, ingots, iron, coal,
// the heavy blades / hammers / plate (x2).
export const BOND_MAT_VALUE = { common: 2, rare: 6, epic: 15, legendary: 40, mythic: 60 };
export const BOND_SET_VALUE = 30, BOND_BASIC_VALUE = 10;   // a set piece (Rare) / a basic Lv 1 piece (Common)
export const NO_GIFT_MATS = ['emberstone', 'elustone', 'sun_ore', 'anti_break_scroll', 'option_lock_scroll'];
export const BRUNO_LOVES_MATS = ['iron_ore', 'copper_ore', 'silver_ore', 'gold_ore', 'mithril_ore', 'coal', 'iron_ingot', 'gold_ingot', 'mithril_ingot',
  'obsidian_chunk', 'magma_core', 'rusty_iron', 'halberd_shard', 'gunpowder', 'earth_seal', 'ex_ghost_jade'];
export const BRUNO_LOVES_SET = ['yt_blade', 'yt_guard', 'yt_hammer', 'yt_armor', 'iron_sword', 'iron_hammer', 'buckler_sabre', 'zm_jade_plate', 'zm_dead_plate'];
/** Can this material be given to Bruno? */
export const giftableMat = (id) => !!MATERIALS[id] && !NO_GIFT_MATS.includes(id) && !isDraftItem(id);
/** The gift a Bond uid stands for: a material {id, n, uid, mat}, a free set piece (hunt entry) or a piece of old gear. */
export function giftEntry(p, uid) {
  if (typeof uid === 'string' && uid.startsWith('mat:')) { const id = uid.slice(4), n = countOf(p, id); return giftableMat(id) && n > 0 ? { id, n, uid, mat: true } : null; }
  return itemByUid(p, uid);
}
/** Perks per level (index = level - 1). */
export const BOND_PERKS = [
  { lv: 1, text: 'Exchange: 5% chance of 1 bonus ore per trade' },
  { lv: 2, text: 'Upgrade success +2%' },
  { lv: 3, text: 'Upgrade success +3% more (+5% total)' },
  { lv: 4, text: 'Options: 10% chance of a free roll (no Sun Ore)' },
  { lv: 5, text: 'Upgrade limit +2: +11 (15%) and +12 (10%)' },
];
function bondOf(p) {
  if (!p) return { pts: 0, seen: 0 };
  const b = p.smithBond && typeof p.smithBond === 'object' ? p.smithBond : (p.smithBond = { pts: 0, seen: 0 });
  b.pts = Math.max(0, Math.floor(+b.pts || 0)); b.seen = Math.max(0, Math.min(BOND_MAX, Math.floor(+b.seen || 0)));
  return b;
}
/** Bond level 0..5 of a profile. */
export function bondLevel(p) { const pts = bondOf(p).pts; let lv = 0; for (const t of BOND_THRESHOLDS) if (pts >= t) lv++; return lv; }
/** {lv, pts, prev, next, frac, max} for the meter. */
export function bondInfo(p) {
  const pts = bondOf(p).pts, lv = bondLevel(p), max = lv >= BOND_MAX;
  const prev = lv ? BOND_THRESHOLDS[lv - 1] : 0, next = max ? prev : BOND_THRESHOLDS[lv];
  return { lv, pts, prev, next, frac: max ? 1 : (pts - prev) / (next - prev), max };
}
/** Upgrade success bonus from the Bond (Lv 2: +2 %, Lv 3+: +5 %). Applies to risky upgrades (+5 and up). */
export function bondUpgradeBonus(p) { const lv = bondLevel(p); return lv >= 3 ? 0.05 : lv >= 2 ? 0.02 : 0; }
/** Does Bruno love this piece (x2 points)? */
export function brunoLoves(x) {
  if (x && x.mat) return BRUNO_LOVES_MATS.includes(x.id);
  if (x && x.hunt) return BRUNO_LOVES_SET.includes(x.huntId);
  const id = typeof x === 'string' ? x : x && x.base; return BRUNO_LOVES.includes(id);
}
/** Bond points a gift is worth. */
export function giftValue(item, qty = 1) {
  if (item && item.mat) return Math.max(1, Math.round((BOND_MAT_VALUE[materialRarity(item.id)] || 2) * (brunoLoves(item) ? BOND_LOVE_MUL : 1))) * Math.max(1, Math.min(qty, item.n));
  if (item && item.hunt) { const g = huntPiece(item.huntId); return Math.round((g && g.set ? BOND_SET_VALUE : BOND_BASIC_VALUE) * (1 + 0.25 * enhanceLevel(item)) * (brunoLoves(item) ? BOND_LOVE_MUL : 1)); }
  if (!item || !item.base) return 0;
  const base = BOND_GIFT_VALUE[item.rarity] || BOND_GIFT_VALUE.common;
  return Math.round(base * (1 + 0.25 * enhanceLevel(item)) * (brunoLoves(item) ? BOND_LOVE_MUL : 1));
}
/** Does giving this piece need a confirm step (upgraded or Rare+)? */
export function giftNeedsConfirm(item, qty = 1) {
  if (item && item.mat) { const r = materialRarity(item.id); return r === 'epic' || r === 'legendary' || r === 'mythic' || Math.min(qty, item.n) >= 10; }
  return !!item && (enhanceLevel(item) > 0 || (item.rarity && item.rarity !== 'common') || itemOptions(item).some(Boolean)); }
/** Give a piece to Bruno. -> {ok, msg, pts, loved, lv, levelUp, perks: [perks reached]} */
export function giftItem(game, p, uid, qty = 1) {
  const it = giftEntry(p, uid);
  if (!it) return fail('Pick a gift to give.');
  if (!it.mat && !it.hunt && whoEquips(p, it.uid)) return Object.assign(fail(EQUIPPED_MSG), { equipped: true });
  const n = it.mat ? Math.max(1, Math.min(qty, it.n)) : 1;
  const b = bondOf(p), before = bondLevel(p), pts = giftValue(it, n), loved = brunoLoves(it), name = it.mat ? `${MATERIALS[it.id].name} x${n}` : itemName(it);
  if (it.mat) removeId(null, p, it.id, n);
  else if (it.hunt) huntForgeSet(p, it.uid, null);   // the free copy leaves the bag (same as a broken upgrade)
  else { const list = inventoryOf(p).equipment, idx = list.indexOf(it); if (idx >= 0) removeAt(null, p, 'equipment', idx); }
  b.pts += pts;
  const lv = bondLevel(p);
  b.seen = lv;
  save(game);
  questEvent(p, 'gift', 1); return { ok: true, msg: `${name} given: +${pts} Bond${loved ? ' (He loves it!)' : ''}`, pts, loved, lv, levelUp: lv > before, perks: BOND_PERKS.filter((x) => x.lv > before && x.lv <= lv), item: it };
}
