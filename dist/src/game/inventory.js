import { GAME_RULES } from '../data/config.js';   // war map food: Stamina amount from the หลังบ้าน rules
// V3 inventory operations (GDD_V3 §7) on profile.inventory = {consumable:[{id,n}], equipment:[item], material:[{id,n}]}
// (3 tabs x 200 slots, stacks to 999). Pure + Node-safe. Every mutating call persists via game.persist() when a game
// is passed. Equipped items stay in the Equipment tab; profile.heroes[h].equip[slot] holds their uid (one hero each).
import { freePlusOf, freeOptsOf, huntEntry, huntWornEntry, huntIcon } from './hunt_equip.js';   // hunt gear in the forge
import { ytIcon } from '../data/yt_items.js';
import {
  NO_OLD_GEAR, TABS, INV_SLOTS, STACK_MAX, EQUIPMENT, CONSUMABLES, MATERIALS, RARITY_ORDER, SLOTS, tabOf, itemDef, itemName,
  rollBoxContents, rollEquipment, rollMaterials, makeRand, MYTHIC_IDS, STAR_ID, STARTER_WEAPON,
  rollBoxItem, boxKey, BOX_DEFAULTS,   // box tables + keys (Balance Editor Boxes tab, 2026-10-20)
  CLASS_STARTER, canEquip, fixedBaseOf, makeGear, COMMON_GEAR_IDS, RARE_GEAR_IDS, RUN_BOOSTS, STAT_NAMES, stackMax,
} from '../data/items.js';
import { PETS, PET_ORDER, PET_TRADE_ORDER, PET_EGG_POOL, petEggWeight } from '../data/pets.js';
import { HEROES } from '../data/heroes.js';
import {
  heroData, storeEntry, addHeroExp, addStamina, resetAP, HERO_MAX_LEVEL, fixPets, addGold, spendGold, spendStars, addStars, tickStamina,
  STAMINA_MAX, heroExpToNext,
  grantCopy, noteNewHeroes,   // hero copies: a reward hero you own already = a real extra copy (user 2026-10-28)
} from './profile.js';
import { SUPPLIES, PET_PRICE, petPrice, dailyStock, dayKey, sellPrice, MAX_BUY, STAR_OFFERS, dailySpecials, RARITY_PRICE, SELL_RATE } from '../data/shop.js';
import { GOLD_ID, entryRarity, GEAR_STATS_EDITED, syncGearStats, isDraftItem, starterBoxGear, STARTER_BOX_PLUS, migrateItemOptions } from '../data/items.js';   // GEAR_STATS_EDITED: Balance Editor Items tab
import { nekoPerkOf, nekoBuyPrice, nekoSellPrice } from '../data/town_npcs.js';
import { bpOf, bpLevel, bpRewards, claimState, addBpXp, classWeapon, BP_SEASON, BP_MAX } from '../data/battlepass.js';
import { withoutNew, markSeen, markIdSeen, newUnits, isNew, newCount, markAllSeen, pruneNew, SeenDwell, SEEN_DWELL } from './newitems.js';
import { questEvent } from './quest_events.js';   // camp UI v2.1 daily / weekly quest progress
import { tickAt, addAt, AT_MAX, AT_CAP } from './atpower.js';   // ATpower (PvP energy): the former Stamina items restore it

export { isNew, newCount, markAllSeen, markSeen, SeenDwell, SEEN_DWELL, withoutNew };
/** Drop the NEW tag of a stack id once none of it is left in the bag. */
function dropGoneNew(p, id) { if (p.newIds && p.newIds[id] && !countOf(p, id)) delete p.newIds[id]; }
/** Undo the NEW units a failed buy added (the stack was taken back out). */
function restoreNew(p, id, had) { if (!p.newIds) return; if (had > 0) p.newIds[id] = had; else delete p.newIds[id]; }

export { TABS, INV_SLOTS, STACK_MAX };

const GEAR_SYNCED = new WeakSet();
const OPTS_MIGRATED = new WeakSet();
export function inventoryOf(p) {
  if (!p.inventory || typeof p.inventory !== 'object') p.inventory = { consumable: [], equipment: [], material: [] };
  for (const t of TABS) if (!Array.isArray(p.inventory[t])) p.inventory[t] = [];
  if (NO_OLD_GEAR && !p.oldGearOut && p.inventory.equipment.length) {   // the old equipment is out: worn + bagged pieces move to p.oldGearArchive once (kept, not deleted)
    p.oldGearArchive = (p.oldGearArchive || []).concat(p.inventory.equipment); p.inventory.equipment = [];
    for (const id in p.heroes || {}) { const h = p.heroes[id]; if (h && h.equip) for (const s in h.equip) h.equip[s] = null; }
  }
  if (NO_OLD_GEAR) p.oldGearOut = true;
  if (p.inventory.consumable.some((e) => e && e.id === 'legendary_box')) p.inventory.consumable = p.inventory.consumable.filter((e) => !(e && e.id === 'legendary_box'));   // 2026-11-06 user: "ลบ กล่อง Legendary ทิ้ง" (it only held the removed old gear)
  if ((+p.gearV || 0) < GEAR_VERSION) {   // once per profile per rule version (old saves)
    if ((+p.gearV || 0) < 10) migrateGear(p);   // V10: fixed tiers + class / level rules
    else { p.gearV = GEAR_VERSION; enforceGearRules(p); }   // V10.1: Mythic class / level lock -> worn misfits back to the bag
  }
  // Balance Editor Items tab: classic pieces whose fixed stats were overridden take the live numbers (once per profile
  // object per page load; nothing happens without an item override)
  if (GEAR_STATS_EDITED.size && !GEAR_SYNCED.has(p)) { GEAR_SYNCED.add(p); for (const e of p.inventory.equipment) syncGearStats(e); }
  // MTW random options (2026-11-01): old TK4 option keys (atk, hp, lds ...) -> the new hero-sheet options, once per profile object per
  // page load (data/items.js migrateItemOptions: same-slot key + value moved into the new range, or a seeded reroll; pieces are kept)
  if (!OPTS_MIGRATED.has(p)) { OPTS_MIGRATED.add(p); for (const e of p.inventory.equipment.concat(Array.isArray(p.oldGearArchive) ? p.oldGearArchive : [])) migrateItemOptions(e); }
  return p.inventory;
}

// ------------------------------------------------------------------ V10 equipment migration (old saves)
/** Equipment data version of a profile (p.gearV). 11 = V10.1 (Mythic pieces get a class + Lv 20 lock). Bump it whenever
 *  the class / level rules change so enforceGearRules re-checks every worn piece once. */
export const GEAR_VERSION = 12;   // 12 = Mei Thief -> Swordman (2026-10-18): re-check worn gear once (misfits -> bag + notice)
/** Hero class id (data/heroes.js). */
function classOf(heroId) { return (HEROES[heroId] || {}).class || null; }
/**
 * V10 save migration (runs once, from inventoryOf): every classic piece becomes its fixed tier with fixed stats -
 * Common / Rare -> the Lv 1 base, Epic / Legendary -> the blue Lv 10 `_r` twin (items.fixedBaseOf); Mythic pieces are
 * kept as they are. Removed bases (wand / spellbook / lute): a piece a hero WEARS turns into that hero's class weapon
 * (same tier rule, Lv 1 base if the hero is below Lv 10); an unworn one is refunded in Gold Tokens at its old sell value
 * (RARITY_PRICE x SELL_RATE). Unknown bases are refunded the same way. Finally every worn piece the hero may no longer
 * wear (class / level, items.canEquip) goes back to the bag. -> report {converted, upgraded, replaced, refunded, gold,
 * unequipped} (also kept in p.gearMigration).
 */
export function migrateGear(p) {
  p.gearV = GEAR_VERSION;
  const rep = { converted: 0, upgraded: 0, replaced: 0, refunded: 0, gold: 0, unequipped: 0 };
  const inv = p.inventory;
  if (!inv || !Array.isArray(inv.equipment)) return rep;
  const wearer = equippedMap(p);
  const set = (e, g) => { e.base = g.base; e.slot = g.slot; e.rarity = g.rarity; e.stats = g.stats; };
  for (let i = inv.equipment.length - 1; i >= 0; i--) {
    const e = inv.equipment[i];
    if (!e || !e.base) continue;
    const d = EQUIPMENT[e.base];
    if (d && d.mythic) continue;
    if (!d) {
      const who = wearer.get(e.uid);
      if (who && e.slot === 'weapon') {
        const lv = (p.heroes[who] && p.heroes[who].level) || 1;
        let nb = fixedBaseOf(CLASS_STARTER[classOf(who)] || 'sword', e.rarity);
        if (!canEquip(nb, classOf(who), lv).ok) nb = EQUIPMENT[nb].of || nb;
        set(e, makeGear(nb)); rep.replaced++;
        continue;
      }
      const gold = Math.max(1, Math.round((RARITY_PRICE[e.rarity] || RARITY_PRICE.common) * SELL_RATE));
      unequipUid(p, e.uid);
      inv.equipment.splice(i, 1);
      addGold(p, gold); rep.refunded++; rep.gold += gold;
      continue;
    }
    const g = makeGear(fixedBaseOf(e.base, e.rarity));
    if (g.base !== e.base) rep.upgraded++;
    if (g.base !== e.base || g.rarity !== e.rarity || g.slot !== e.slot || JSON.stringify(g.stats) !== JSON.stringify(e.stats || {})) { set(e, g); rep.converted++; }
  }
  rep.unequipped = enforceGearRules(p).length;
  p.gearMigration = rep;
  return rep;
}
/**
 * V10.1: every worn piece the hero may not wear (class / level, items.canEquip) is taken OFF and stays in the bag (never
 * deleted). The moves are queued in p.gearNotice = [{hero, uid, base, msg}] for a one-time camp toast (takeGearNotice).
 * -> the list of moves made by this call.
 */
export function enforceGearRules(p) {
  const moved = [];
  const list = (p && p.inventory && p.inventory.equipment) || [];
  for (const id in (p && p.heroes) || {}) {
    const h = p.heroes[id], eq = h && h.equip;
    if (!eq) continue;
    let lostWeapon = false;
    for (const k in eq) {
      const it = eq[k] ? list.find((x) => x.uid === eq[k]) : null;
      if (!it) continue;
      const chk = canEquip(it, classOf(id), h.level || 1);
      if (!chk.ok) { eq[k] = null; moved.push({ hero: id, uid: it.uid, base: it.base, msg: chk.msg }); if (k === 'weapon') lostWeapon = true; }
    }
    // fix 2026-10-25 (user: "miko เป็นอาชีพทวนแต่ใส่ดาบมาได้ยังไง"): a hero left with no weapon after that (its wrong-class starter went
    // to the bag) gets the common starter weapon of its own class, once
    if (lostWeapon && !eq.weapon) {
      const cls = classOf(id), base = STARTER_WEAPON[id] || CLASS_STARTER[cls];
      const w = base && canEquip(base, cls, h.level || 1).ok ? rollEquipment(Math.random, { base, rarity: 'common' }) : null;
      if (w && storeEntry(p, w)) eq.weapon = w.uid;
    }
  }
  if (moved.length) p.gearNotice = (Array.isArray(p.gearNotice) ? p.gearNotice : []).concat(moved);
  return moved;
}
/** One-time notice of pieces enforceGearRules took off (cleared once read; the caller persists). -> [] | [{hero, uid, base, msg}] */
export function takeGearNotice(p) {
  const n = p && Array.isArray(p.gearNotice) ? p.gearNotice : [];
  if (p && p.gearNotice) delete p.gearNotice;
  return n;
}
/** Can hero `heroId` of profile p wear item x now? -> {ok, reason, msg} (items.canEquip with the hero's class + level). */
export function canHeroEquip(p, heroId, x) {
  const h = p && p.heroes && p.heroes[heroId];
  return canEquip(x, classOf(heroId), (h && h.level) || 1);
}
const save = (game) => { if (game && game.persist) game.persist(); };

/** Total count of an item id (stacks summed; equipment = number of pieces of that base). */
export function countOf(p, id) {
  const inv = inventoryOf(p);
  if (EQUIPMENT[id]) return inv.equipment.filter((e) => e.base === id).length;
  return inv[tabOf(id)].reduce((a, s) => a + (s.id === id ? s.n : 0), 0);
}
export function freeSlots(p, tab) { return INV_SLOTS - inventoryOf(p)[tab].length; }

/** Add one entry (equipment instance or {id, n}). -> {ok, stored, lost} */
export function addItem(game, p, entry) {
  inventoryOf(p);
  const want = tabOf(entry) === 'equipment' ? 1 : Math.max(0, Math.floor(entry.n == null ? 1 : +entry.n || 0));
  const stored = storeEntry(p, entry);
  save(game);
  return { ok: stored > 0, stored, lost: want - stored };
}
/** Grant a loot list (results / box). -> {got:[entries stored], lost:[entries that did not fit]} */
export function grantLoot(game, p, entries) {
  const got = [], lost = [];
  inventoryOf(p);
  for (const e00 of entries || []) {
    if (!e00) continue;
    // a gear id without an instance (Mailbox letters keep {id, n} only): forge real pieces, never a base-less entry
    const parts = tabOf(e00) === 'equipment' && !e00.base ? Array.from({ length: Math.max(1, Math.floor(+e00.n || 1)) }, () => rollEquipment(Math.random, { base: e00.id })).filter(Boolean) : [e00];
    for (const e0 of parts) {
      const e = tabOf(e0) === 'equipment' ? Object.assign({}, e0, { stats: Object.assign({}, e0.stats) }) : { id: e0.id, n: e0.n || 1 };
      delete e._act; delete e._bonus;   // V10 room-loot tags (room.js)
      const want = tabOf(e) === 'equipment' ? 1 : e.n;
      const k = storeEntry(p, e);
      if (k > 0) got.push(tabOf(e) === 'equipment' ? e : { id: e.id, n: k });
      if (k < want) lost.push(tabOf(e) === 'equipment' ? e : { id: e.id, n: want - k });
    }
  }
  save(game);
  return { got, lost };
}
/** Remove n of a stack at tab[index] (or the equipment piece). Returns the removed amount. */
export function removeAt(game, p, tab, index, n = 1) {
  const list = inventoryOf(p)[tab], s = list[index];
  if (!s) return 0;
  if (tab === 'equipment') {
    unequipUid(p, s.uid);
    list.splice(index, 1);
    save(game);
    return 1;
  }
  const k = Math.min(s.n, Math.max(1, n));
  s.n -= k;
  if (s.n <= 0) { list.splice(index, 1); dropGoneNew(p, s.id); }
  save(game);
  return k;
}
/** Remove n of an id from the stacks (first stacks first). Returns the removed amount. */
export function removeId(game, p, id, n = 1) {
  const list = inventoryOf(p)[tabOf(id)];
  let left = n;
  for (let i = list.length - 1; i >= 0 && left > 0; i--) {
    if (list[i].id !== id) continue;
    const k = Math.min(left, list[i].n); list[i].n -= k; left -= k;
    if (list[i].n <= 0) list.splice(i, 1);
  }
  dropGoneNew(p, id);
  save(game);
  return n - left;
}

// ------------------------------------------------------------------ equipment
/** heroId wearing item uid, or null. */
export function whoEquips(p, uid) {
  if (!uid || !p.heroes) return null;
  for (const id in p.heroes) { const eq = p.heroes[id].equip; for (const k in eq) if (eq[k] === uid) return id; }
  return null;
}
/** Map uid -> heroId for every worn item (fast lookups in grids). */
export function equippedMap(p) {
  const m = new Map();
  for (const id in p.heroes || {}) { const eq = p.heroes[id].equip; for (const k in eq) if (eq[k]) m.set(eq[k], id); }
  return m;
}
export function itemByUid(p, uid) {
  if (typeof uid === 'string' && uid.startsWith('hunt:')) {   // a free Yellow Turban copy in Bruno's forge (game/hunt_equip.js huntForgeSet)
    const [, id, j] = uid.split(':'), L = freePlusOf(p, id); return +j < L.length ? huntEntry(id, +j, L[+j], huntIcon, freeOptsOf(p, id, +j)) : null;
  }
  if (typeof uid === 'string' && uid.startsWith('huntw:')) { const [, hid, slot] = uid.split(':'); return huntWornEntry(p, hid, slot, huntIcon); }   // a WORN hunt copy (Options tab)
  return uid ? inventoryOf(p).equipment.find((e) => e.uid === uid) || null : null;
}
function unequipUid(p, uid) {
  for (const id in p.heroes || {}) { const eq = p.heroes[id].equip; for (const k in eq) if (eq[k] === uid) eq[k] = null; }
}
/** Put item uid on a hero (takes it off whoever wore it). -> {ok, slot, replaced: item|null, from: heroId|null}
 *  V10: refused when the hero's class may not use the piece's type or the hero is below its level -> {ok: false,
 *  reason: 'class' | 'level', msg: "Mages cannot use Axes" | "Requires Lv 10"}. */
export function equipItem(game, p, heroId, uid) {
  const it = itemByUid(p, uid);
  if (!it) return { ok: false, msg: 'Nothing there.' };
  const slot = it.slot || (EQUIPMENT[it.base] && EQUIPMENT[it.base].slot);
  if (!SLOTS.includes(slot)) return { ok: false, msg: 'This item cannot be equipped.' };
  const chk = canHeroEquip(p, heroId, it);
  if (!chk.ok) return { ok: false, reason: chk.reason, msg: chk.msg };
  const from = whoEquips(p, uid);
  unequipUid(p, uid);
  const h = heroData(p, heroId);
  const replaced = itemByUid(p, h.equip[slot]);
  h.equip[slot] = uid;
  markSeen(p, it);   // equipping counts as seeing it
  save(game);
  return { ok: true, slot, replaced, from: from !== heroId ? from : null };
}
export function unequipSlot(game, p, heroId, slot) {
  const h = heroData(p, heroId);
  const it = itemByUid(p, h.equip[slot]);
  h.equip[slot] = null;
  save(game);
  return it;
}
// ------------------------------------------------------------------ V4 pets with quantities (GDD_V4 §7)
/** Copies of a pet owned. */
export function petCount(p, petId) { if (!p.pets) fixPets(p); return (p.pets && p.pets[petId]) || 0; }
/** Heroes wearing a pet (profile.heroes order). */
export function petUsers(p, petId) { return Object.keys(p.heroes || {}).filter((id) => p.heroes[id] && p.heroes[id].pet === petId); }
/** Copies not worn by any hero. */
export function petFree(p, petId) { return Math.max(0, petCount(p, petId) - petUsers(p, petId).length); }
/** "x2 (1 free)" picker label. */
export function petCountLabel(p, petId) { return `x${petCount(p, petId)} (${petFree(p, petId)} free)`; }
/** +n copies (shop). */
export function addPet(game, p, petId, n = 1) {
  if (!PETS[petId]) return 0;
  if (!p.pets) fixPets(p);
  p.pets[petId] = Math.min(99, (p.pets[petId] || 0) + Math.max(1, n | 0));
  save(game);
  return p.pets[petId];
}
/**
 * Equip a pet on a hero (null = none), limited by the copies owned: with no free copy the pet MOVES from another hero
 * (the first other wearer in profile order). -> {ok, moved: heroId|null, same, none (not owned)}
 */
export function setPet(game, p, heroId, petId) {
  const h = heroData(p, heroId);
  if (!petId || !PETS[petId]) { h.pet = null; save(game); return { ok: true, moved: null }; }
  if (h.pet === petId) return { ok: true, moved: null, same: true };
  if (petCount(p, petId) < 1) return { ok: false, none: true, moved: null };
  let moved = null;
  if (petFree(p, petId) < 1) {
    moved = petUsers(p, petId).find((id) => id !== heroId) || null;
    if (moved) heroData(p, moved).pet = null;
  }
  h.pet = petId;
  save(game);
  return { ok: true, moved };
}

// ------------------------------------------------------------------ consumables
/**
 * Use the consumable at consumable[index] (heroId = the selected hero for EXP / AP reset / treat / SK).
 * -> {ok, msg, color, gained:[entries] (boxes / BP), exp:{...addHeroExp}, stamina, goto?:{scene, params} (rename),
 *     fx?: 'firework' | 'stars' | 'egg' | 'boost'}
 * V5.1: stamina / snack / levelup / gold / shard (10 -> 1 Star Token) / feathers / bpxp / box (+ key: a locked box needs
 * its key, which is used up) / key (opens a matching box) / petEgg / boost (next adventure) / rename / sk / party / stars.
 */
export function useItem(game, p, index, heroId, rand = Math.random, tab = 'consumable') {
  // tab 'material': a material made usable in the Balance Editor Items tab (MATERIALS[id].effects)
  const list = inventoryOf(p)[tab === 'material' ? 'material' : 'consumable'], s = list[index];
  if (!s) return { ok: false, msg: 'Nothing there.' };
  const d = tab === 'material' ? (MATERIALS[s.id] && Array.isArray(MATERIALS[s.id].effects) ? MATERIALS[s.id] : null) : CONSUMABLES[s.id];
  if (!d) return { ok: false, msg: 'This cannot be used.' };
  const hero = heroId || p.heroId;
  markIdSeen(p, s.id);   // using an item counts as seeing it (also when the use is refused)
  let res = { ok: true, msg: '', color: '#ffe08a' };
  let cost = 1;
  // Boxes / pouches / eggs roll their (editable) table (items.BOX_DEFAULTS / BOX_TABLES); 'pet:<id>' entries are pet copies
  const openBox = (boxDef) => {
    const rolled = rollBoxItem(rand, boxDef.id);
    const pets = rolled.filter((e) => /^pet:/.test(e.id) && PETS[e.id.slice(4)]);
    const g = grantLoot(null, p, rolled.filter((e) => !/^pet:/.test(e.id)));
    for (const e of pets) addPet(null, p, e.id.slice(4), e.n || 1);
    questEvent(p, 'box', 1);
    const gold = g.got.filter((e) => e.id === GOLD_ID).reduce((a, e) => a + (e.n || 0), 0);
    const r = { ok: true, msg: `${boxDef.name} opened!`, color: '#ffd23f', gained: g.got, lost: g.lost, gold, box: boxDef.id };
    if (pets.length) { r.pets = pets.map((e) => e.id.slice(4)); r.pet = r.pets[0]; }
    return r;
  };
  // A box that needs a key (CONSUMABLES[id].key, editable in the Balance Editor) uses up exactly one; without one it stays shut.
  const needKey = BOX_DEFAULTS[s.id] ? boxKey(s.id) : null;
  if (needKey && countOf(p, needKey) < 1) return { ok: false, msg: `Locked! It needs a ${itemName(needKey)}.`, locked: needKey };
  const takeKey = () => { if (needKey) removeId(null, p, needKey, 1); };
  if (Array.isArray(d.effects)) {   // Balance Editor Items tab: an edited effect list replaces the item's own `use`
    const r = runEffects(game, p, s, d, hero, rand, openBox);
    if (!r.ok) return r;
    takeKey();
    res = r; cost = r.cost || 1; delete r.cost;
  } else switch (d.use) {
    case 'atpower': {   // (2026-10-20) the former Stamina potions / cookie / tonic
      const before = tickAt(p).cur;
      if (before >= AT_CAP) return { ok: false, msg: `ATpower is already overflowing (${AT_CAP})!` };
      const now = addAt(p, d.amount);
      res = { ok: true, msg: `ATpower +${now - before}  (${now})`, color: '#ff8a7a', atpower: now };
      break;
    }
    case 'stamina': {   // only the war map food (wp_fruit_basket / wp_grilled_fish, user 2026-11-01); amount = its หลังบ้าน rule (d.rule)
      const before = (p.stamina && p.stamina.cur) || 0;
      if (before >= 99) return { ok: false, msg: 'Stamina is already overflowing (99)!' };
      const amt = d.rule && Number.isFinite(+GAME_RULES[d.rule]) ? Math.max(0, Math.floor(+GAME_RULES[d.rule])) : d.amount;
      const now = addStamina(p, amt);
      res = { ok: true, msg: `Stamina +${now - before}  (${now})`, color: '#7fe8ff', stamina: now };
      break;
    }
    case 'snack': {
      const h = heroData(p, hero), before = tickAt(p).cur;
      const wantSt = d.atpower && before < AT_CAP, wantExp = d.exp && h.level < HERO_MAX_LEVEL;
      if (!wantSt && !wantExp) return { ok: false, msg: d.atpower ? `ATpower is already overflowing (${AT_CAP})!` : 'This hero is already level 30!' };
      const parts = [];
      let r = null;
      if (wantSt) { const now = addAt(p, d.atpower); parts.push(`ATpower +${now - before}`); res.atpower = now; }
      if (wantExp) { r = addHeroExp(p, hero, d.exp); parts.push(`+${r.gained} EXP` + (r.levels ? `  ·  LEVEL UP! Lv ${r.newLevel}` : '')); }
      res = Object.assign(res, { ok: true, msg: `Yum! ${parts.join('  ·  ')}`, color: '#ffb0c8', exp: r });
      break;
    }
    case 'exp': {
      const h = heroData(p, hero);
      if (h.level >= HERO_MAX_LEVEL) return { ok: false, msg: 'This hero is already level 30!' };
      const r = addHeroExp(p, hero, d.amount);
      res = { ok: true, msg: `+${r.gained} EXP` + (r.levels ? `  ·  LEVEL UP! Lv ${r.newLevel}  (+${r.ap} AP)` : ''), color: '#ffd23f', exp: r };
      break;
    }
    case 'levelup': {
      const h = heroData(p, hero);
      if (h.level >= HERO_MAX_LEVEL) return { ok: false, msg: 'This hero is already level 30!' };
      const r = addHeroExp(p, hero, heroExpToNext(h.level) - h.exp);
      res = { ok: true, msg: `Sugar rush! LEVEL UP! Lv ${r.newLevel}  (+${r.ap} AP, +${r.sk} SK)`, color: '#ff8ad0', exp: r };
      break;
    }
    case 'party': {
      const ids = Object.keys(p.heroes || {}).filter((id) => p.heroes[id].level < HERO_MAX_LEVEL);
      if (!ids.length) return { ok: false, msg: 'Every hero is already level 30!' };
      let ups = 0;
      for (const id of ids) ups += addHeroExp(p, id, d.amount).levels;
      res = { ok: true, msg: `BOOM! Fireworks! +${d.amount} EXP to ${ids.length} hero${ids.length > 1 ? 'es' : ''}` + (ups ? `  ·  ${ups} level up${ups > 1 ? 's' : ''}!` : ''), color: '#ff8ad0', fx: 'firework' };
      break;
    }
    case 'gold': {
      const rolled = rollBoxItem(rand, s.id);
      if (!(rolled.length === 1 && rolled[0].id === GOLD_ID)) { takeKey(); res = openBox(d); break; }   // edited pouch: more than Gold Tokens
      const n = rolled[0].n;
      takeKey();
      addGold(p, n);
      questEvent(p, 'box', 1);   // Gold Token pouches / chests count for "Open N boxes or chests"
      res = { ok: true, msg: `+${n} Gold Tokens!  (${p.gold} total)`, color: '#ffd23f', gold: n, gained: [{ id: GOLD_ID, n }] };
      break;
    }
    case 'shard': {
      cost = d.cost || 10;
      if (s.n < cost && countOf(p, s.id) < cost) return { ok: false, msg: `Need ${cost} Star Shards to fuse a Star Token (you have ${countOf(p, s.id)}).` };
      addStars(p, 1);
      res = { ok: true, msg: `${cost} Star Shards fused into 1 Star Token!  (${p.stars} total)`, color: '#d8a8ff', fx: 'stars', gained: [{ id: STAR_ID, n: 1 }] };
      break;
    }
    case 'stars': {
      addStars(p, d.amount);
      res = { ok: true, msg: `Neko gives you ${d.amount} Star Tokens!  (${p.stars} total)`, color: '#d8a8ff', fx: 'stars', gained: [{ id: STAR_ID, n: d.amount }] };
      break;
    }
    case 'feathers': {
      if (!game || !game.save) return { ok: false, msg: 'Silver Tokens can only be added in the camp.' };
      game.save.feathers = (game.save.feathers || 0) + d.amount;
      res = { ok: true, msg: `+${d.amount} Silver Tokens  (${game.save.feathers})  ·  spend them at the shrine (G)`, color: '#ffe08a' };
      break;
    }
    case 'bpxp': {
      const r = addBpXp(p, d.amount);
      if (!r.gained) return { ok: false, msg: 'Your Battle Pass is already maxed out!' };
      res = { ok: true, msg: `+${r.gained} Battle Pass XP` + (r.levels ? `  ·  BP Level ${r.newLevel}!` : ''), color: '#7ab8ff', bp: r };
      break;
    }
    case 'treat': {
      const h = heroData(p, hero);
      if (!h.pet) return { ok: false, msg: 'This hero has no pet equipped.' };
      if (h.level >= HERO_MAX_LEVEL) return { ok: false, msg: 'This hero is already level 30!' };
      const r = addHeroExp(p, hero, d.amount);
      res = { ok: true, msg: `${PETS[h.pet].name} loves it! +${r.gained} EXP` + (r.levels ? `  ·  Lv ${r.newLevel}` : ''), color: '#ff9ac0', exp: r, treat: h.pet };
      break;
    }
    case 'apReset': {   // AP Reset Scroll (sold by Neko): refund every AP the selected hero spent
      const h = heroData(p, hero);
      if (!Object.values(h.alloc || {}).some((v) => v > 0)) return { ok: false, msg: 'This hero has no AP spent yet.' };
      const n = resetAP(p, hero);
      res = { ok: true, msg: `AP reset! +${n} AP back for ${heroName(hero)}  (${h.ap} AP)`, color: '#d8a8ff' };
      break;
    }
    case 'sk': {
      const h = heroData(p, hero);
      h.sk += d.amount;
      res = { ok: true, msg: `+${d.amount} SK for ${heroName(hero)}  (${h.sk} SK)`, color: '#9ad0ff' };
      break;
    }
    case 'petEgg': {
      const rolled = rollBoxItem(rand, s.id);
      if (!(rolled.length === 1 && /^pet:/.test(rolled[0].id) && PETS[rolled[0].id.slice(4)] && (rolled[0].n || 1) === 1)) { takeKey(); res = openBox(d); break; }   // edited egg
      const pet = rolled[0].id.slice(4);
      if (petCount(p, pet) >= 99) return { ok: false, msg: 'Your pen is full of that pet already!' };
      takeKey();
      addPet(null, p, pet, 1);
      res = { ok: true, msg: `The egg hatched: ${PETS[pet].name}!  (x${petCount(p, pet)})`, color: '#ffe8a0', pet, fx: 'egg' };
      break;
    }
    case 'boost': {
      if (!p.nextRun || typeof p.nextRun !== 'object') p.nextRun = {};
      if (p.nextRun[d.boost] > 0) return { ok: false, msg: `${d.name} is already waiting for your next adventure!` };
      p.nextRun[d.boost] = 1;
      res = { ok: true, msg: `${d.name}: active on your next adventure!`, color: '#b8f07a', fx: 'boost', boost: d.boost };
      break;
    }
    case 'rename':
      res = { ok: true, msg: 'Pick a new name for your adventurer!', color: '#c8a8ff', goto: { scene: 'profile', params: { mode: 'edit', back: 'inventory' } } };
      break;
    case 'key': {   // a key opens a box that needs it (its own box first): exactly the box's own open (uses this key up)
      let bi = d.opens && boxKey(d.opens) === s.id ? list.findIndex((e) => e.id === d.opens) : -1;
      if (bi < 0) bi = list.findIndex((e) => boxKey(e.id) === s.id);
      if (bi < 0) return { ok: false, msg: d.opens ? `No ${itemName(d.opens)} to open. Find one first!` : 'No box needs this key right now.' };
      return useItem(game, p, bi, heroId, rand);
    }
    case 'box': {
      takeKey();
      res = openBox(d);
      break;
    }
    case 'jobBox': {   // job starter box (Neko's Star tab): the job's full Lv 1 basic set into the wearable bag (huntBags.yt.gear)
      const ids = starterBoxGear(d.job);
      if (!ids.length) return { ok: false, msg: 'This box is empty.' };
      if (!p.huntBags || typeof p.huntBags !== 'object') p.huntBags = {};
      const b = p.huntBags.yt = p.huntBags.yt && typeof p.huntBags.yt === 'object' ? p.huntBags.yt : {};
      b.gear = b.gear || {};
      const plus = (id) => STARTER_BOX_PLUS[(huntEntry(id, 0, 0).slot)] || 0;
      for (const id of ids) {   // the new copy keeps its own +level (weapon / armour +4): freePlus list of the free copies
        const L = freePlusOf(p, id).slice();
        b.gear[id] = (b.gear[id] || 0) + 1;
        b.freePlus[id] = L.concat(plus(id)); freePlusOf(p, id);
      }
      questEvent(p, 'box', 1);
      res = { ok: true, msg: `${d.name} opened!  ${ids.length} gear pieces went to your wearable bag.`, color: '#ffd23f', box: s.id,
        gained: ids.map((id) => huntEntry(id, 0, plus(id), ytIcon)) };
      break;
    }
    default: return { ok: false, msg: 'This cannot be used.' };
  }
  // Balance Editor Items tab (user 2026-10-21): an item may also restore Stamina (CONSUMABLES[id].stamina; 0 / absent =
  // none - no shipped item has it). Added on top of the item's own effect, up to the Stamina cap.
  if (res && res.ok && d.use !== 'stamina' && +d.stamina > 0) {
    const before = tickStamina(p).cur, now = addStamina(p, d.stamina);
    if (now > before) { res.msg = `${res.msg}  ·  Stamina +${now - before}  (${now})`; res.stamina = now; }
  }
  // consume `cost` units (stack first, then other stacks of the same id)
  let left = cost;
  if (list.includes(s)) { const k = Math.min(left, s.n); s.n -= k; left -= k; if (s.n <= 0) list.splice(list.indexOf(s), 1); }
  if (left > 0) removeId(null, p, s.id, left);
  save(game);
  return res;
}
// ------------------------------------------------------------------ edited effect lists (Balance Editor Items tab)
/** Effects of the Items tab (data/overrides_schema.js ITEM_USE_EFFECTS). Each runs on its own; the use succeeds when at
 *  least one does (the others report why not). -> {ok, msg (parts joined by '  •  '), ...extras, cost} */
export function runEffects(game, p, s, d, hero, rand, openBox) {
  const parts = [], fails = [], res = { ok: true, color: '#ffe08a' };
  let cost = 1, any = false;
  const h = () => heroData(p, hero);
  for (const e of d.effects) {
    let m = null, err = null;
    switch (e.type) {
      case 'atpower': { const b = tickAt(p).cur; if (b >= AT_CAP) err = `ATpower is already overflowing (${AT_CAP})!`; else { const now = addAt(p, e.n); m = `ATpower +${now - b}  (${now})`; res.atpower = now; } break; }
      case 'stamina': { const b = tickStamina(p).cur; if (b >= 99) err = 'Stamina is already overflowing (99)!'; else { const now = addStamina(p, e.n); m = `Stamina +${now - b}  (${now})`; res.stamina = now; } break; }
      case 'exp': case 'treat': {
        if (e.type === 'treat' && !h().pet) { err = 'This hero has no pet equipped.'; break; }
        if (h().level >= HERO_MAX_LEVEL) { err = 'This hero is already level 30!'; break; }
        const r = addHeroExp(p, hero, e.n); res.exp = r; m = `+${r.gained} EXP` + (r.levels ? `  ·  LEVEL UP! Lv ${r.newLevel}` : ''); break;
      }
      case 'levelup': { const x = h(); if (x.level >= HERO_MAX_LEVEL) { err = 'This hero is already level 30!'; break; } const r = addHeroExp(p, hero, heroExpToNext(x.level) - x.exp); res.exp = r; m = `LEVEL UP! Lv ${r.newLevel}`; break; }
      case 'party': {
        const ids = Object.keys(p.heroes || {}).filter((id) => p.heroes[id].level < HERO_MAX_LEVEL);
        if (!ids.length) { err = 'Every hero is already level 30!'; break; }
        for (const id of ids) addHeroExp(p, id, e.n);
        m = `+${e.n} EXP to ${ids.length} hero${ids.length > 1 ? 'es' : ''}`; res.fx = 'firework'; break;
      }
      case 'sk': { const x = h(); x.sk = (x.sk || 0) + e.n; m = `+${e.n} SK for ${heroName(hero)}  (${x.sk} SK)`; break; }
      case 'apReset': { const x = h(); if (!Object.values(x.alloc || {}).some((v) => v > 0)) { err = 'This hero has no AP spent yet.'; break; } const n = resetAP(p, hero); m = `AP reset! +${n} AP back for ${heroName(hero)}  (${x.ap} AP)`; break; }
      case 'bpxp': { const r = addBpXp(p, e.n); if (!r.gained) { err = 'Your Battle Pass is already maxed out!'; break; } m = `+${r.gained} Battle Pass XP`; res.bp = r; break; }
      case 'stars': addStars(p, e.n); m = `+${e.n} Star Tokens  (${p.stars} total)`; res.fx = 'stars'; (res.gained = res.gained || []).push({ id: STAR_ID, n: e.n }); break;
      case 'feathers': if (!game || !game.save) { err = 'Silver Tokens can only be added in the camp.'; break; } game.save.feathers = (game.save.feathers || 0) + e.n; m = `+${e.n} Silver Tokens  (${game.save.feathers})`; break;
      case 'gold': { const [a, b] = Array.isArray(e.n) ? e.n : [e.n, e.n]; const n = a + Math.floor(rand() * (b - a + 1)); addGold(p, n); m = `+${n} Gold Tokens!  (${p.gold} total)`; res.gold = (res.gold || 0) + n; (res.gained = res.gained || []).push({ id: GOLD_ID, n }); break; }
      case 'give': { const g = grantLoot(null, p, [{ id: e.item, n: e.n || 1 }]); if (!g.got.length) { err = 'Your bag is full!'; break; } m = `+${e.n || 1} ${itemName(e.item)}`; (res.gained = res.gained || []).push(...g.got); break; }
      case 'fuse': { const c = e.n || 10; if (countOf(p, s.id) < c) { err = `Need ${c} ${d.name} (you have ${countOf(p, s.id)}).`; break; } addStars(p, 1); cost = Math.max(cost, c); m = `${c} ${d.name} fused into 1 Star Token!`; res.fx = 'stars'; break; }
      case 'boost': {
        if (!p.nextRun || typeof p.nextRun !== 'object') p.nextRun = {};
        if (p.nextRun[e.boost] > 0) { err = `${d.name} is already waiting for your next adventure!`; break; }
        p.nextRun[e.boost] = 1; m = `${(RUN_BOOSTS[e.boost] || {}).name || e.boost}: active on your next adventure!`; res.boost = e.boost; break;
      }
      case 'buff': {
        const q = Array.isArray(p.nextBuffs) ? p.nextBuffs : [];
        if (q.length >= 8) { err = 'Too many buffs are already waiting!'; break; }
        p.nextBuffs = q.concat([{ stat: e.stat, v: e.v || 0, pct: e.pct || 0, runs: e.runs || 1 }]);
        m = `${STAT_NAMES[e.stat] || e.stat} ${e.pct ? `+${e.pct}%` : `+${e.v}`} for the next ${e.runs || 1} adventure${(e.runs || 1) > 1 ? 's' : ''}`; break;
      }
      case 'box': {
        const bd = CONSUMABLES[e.box];
        if (!bd) { err = 'This cannot be used.'; break; }
        const r = openBox(bd); m = r.msg;
        for (const k of ['gained', 'lost']) if (Array.isArray(r[k])) res[k] = (res[k] || []).concat(r[k]);
        for (const k of ['pets', 'pet', 'box']) if (r[k] != null) res[k] = r[k];
        res.gold = (res.gold || 0) + (r.gold || 0); break;
      }
      case 'rename': m = 'Pick a new name for your adventurer!'; res.goto = { scene: 'profile', params: { mode: 'edit', back: 'inventory' } }; break;
      default: err = 'This cannot be used.';
    }
    if (m != null) { any = true; parts.push(m); } else if (err) fails.push(err);
  }
  if (!any) return { ok: false, msg: fails[0] || 'Nothing happens.' };
  return Object.assign(res, { ok: true, msg: parts.join('  •  '), cost });
}

// ------------------------------------------------------------------ OPEN ALL (bulk box opening)
/** Can stack `id` be opened (a box, locked box or Gold Token pouch / chest)? */
export function isOpenable(id) { const d = CONSUMABLES[id]; return !!d && (d.use === 'box' || d.use === 'gold'); }
/** Box id a stack stands for: the box itself, or the box a key opens (keys open their box). */
export function openTarget(id) { const d = CONSUMABLES[id]; return d && d.use === 'key' && d.opens ? d.opens : id; }
/** How many of box `id` can be opened now. -> {id, have, key, keys, can, needKey (boxes waiting for a key)} */
export function openAllInfo(p, id) {
  id = openTarget(id);
  const d = CONSUMABLES[id], have = isOpenable(id) ? countOf(p, id) : 0;
  const key = boxKey(id);   // live (Balance Editor may change / add / remove a box's key)
  const keys = key ? countOf(p, key) : Infinity;
  const can = Math.min(have, keys);
  return { id, have, key, keys: key ? keys : null, can, needKey: have - can };
}
/** Every openable stack in the bag (inventory order, one row per id): [{id, have, key, keys, can, needKey}] */
export function openableList(p) {
  const seen = new Set(), out = [];
  for (const s of inventoryOf(p).consumable) {
    if (!s || seen.has(s.id) || !isOpenable(s.id)) continue;
    seen.add(s.id); out.push(openAllInfo(p, s.id));
  }
  return out;
}
/** Merge loot entries for a summary: gear pieces of the same base + rarity + upgrade stack, stacks of an id add up.
 *  -> {items:[{key, item, n, tier}] (best rarity first, then count, then name), gold, stars} */
export function mergeLoot(entries) {
  const map = new Map();
  let gold = 0, stars = 0;
  for (const e of entries || []) {
    if (!e) continue;
    if (e.id === GOLD_ID) { gold += e.n || 0; continue; }
    if (e.id === STAR_ID) { stars += e.n || 0; continue; }
    const key = e.base ? `g:${e.base}:${e.rarity || 'common'}:${e.plus || 0}` : `s:${e.id}`;
    const m = map.get(key);
    const n = e.base ? 1 : (e.n || 1);
    if (m) m.n += n;
    else {
      const r = entryRarity(e);
      map.set(key, { key, item: e.base ? e : { id: e.id, n: 1 }, n, tier: r ? r.tier : 0, gear: !!e.base });
    }
  }
  const items = [...map.values()].sort((a, b) => b.tier - a.tier || b.n - a.n || (b.gear - a.gear) || itemName(a.item).localeCompare(itemName(b.item)));
  return { items, gold, stars };
}
const FREE_SAFE = 24;   // more free slots in every tab than any one box can fill -> no rollback snapshot needed
/**
 * OPEN ALL: open box `id` (or the box a key opens) one by one through useItem, so every roll is exactly the single-open
 * roll. Locked boxes stop when the keys run out. If a box's loot does not fit in the bag, that box is rolled back (box,
 * key, loot, Gold Tokens - it stays unopened) and opening stops. Persists once at the end.
 * opts {max (cap, default all), heroId}
 * -> {ok, id, name, tried, opened, left, needKey, key, bagFull, gained:[raw entries], items, gold, stars, msg, color}
 */
export function openAll(game, p, id, rand = Math.random, opts = {}) {
  const info = openAllInfo(p, id);
  id = info.id;
  const d = CONSUMABLES[id];
  const name = d ? d.name : itemName(id);
  const max = opts.max == null ? Infinity : Math.max(0, opts.max | 0);
  const want = Math.min(info.can, max);
  const gained = [];
  let opened = 0, bagFull = false;
  const list = inventoryOf(p).consumable;
  for (let i = 0; i < want; i++) {
    const idx = list.findIndex((e) => e.id === id);
    if (idx < 0) break;
    const tight = TABS.some((t) => freeSlots(p, t) < FREE_SAFE);
    const snap = tight ? { inv: JSON.stringify(p.inventory), gold: p.gold, stars: p.stars, uid: p.nextUid, nids: JSON.stringify(p.newIds || {}), quests: p.quests ? JSON.stringify(p.quests) : null } : null;
    const r = useItem(null, p, idx, opts.heroId, rand);
    if (!r.ok) break;
    if (r.lost && r.lost.length) {
      if (snap) {
        const inv = JSON.parse(snap.inv);
        for (const t of TABS) p.inventory[t] = inv[t];
        p.gold = snap.gold; p.stars = snap.stars; p.nextUid = snap.uid; p.newIds = JSON.parse(snap.nids);
        if (snap.quests) p.quests = JSON.parse(snap.quests);   // the rolled-back box never counted for the quests
      }
      bagFull = true;
      break;
    }
    opened++;
    for (const e of r.gained || []) gained.push(e);
  }
  if (opened) save(game);
  const after = openAllInfo(p, id);
  const m = mergeLoot(gained);
  const parts = [`${opened} opened`];
  if (after.needKey && info.key) parts.push(`${after.needKey} need${after.needKey === 1 ? "s" : ""} a ${itemName(info.key)}`);
  if (bagFull) parts.push(`bag full - ${after.have} kept unopened`);
  const ok = opened > 0;
  return {
    ok, id, name, tried: want, opened, left: after.have, needKey: after.needKey, key: info.key, bagFull, gained,
    items: m.items, gold: m.gold, stars: m.stars,
    msg: ok ? parts.join('  ·  ') : bagFull ? 'Bag full! Make room before opening more boxes.' : info.key && !info.keys ? `Locked! It needs a ${itemName(info.key)}.` : `No ${name} to open.`,
    color: ok ? (bagFull || after.needKey ? '#ffd08a' : '#ffd23f') : '#ffb0a0',
  };
}
/** OPEN ALL BOXES: openAll for every openable stack (bag order); stops at a full bag.
 *  -> {ok, opened, kinds:[{id, name, opened}], needKey:[{id, key, n}], bagFull, items, gold, stars, gained, msg, color} */
export function openAllBoxes(game, p, rand = Math.random, opts = {}) {
  const kinds = [], needKey = [], gained = [];
  let opened = 0, bagFull = false;
  for (const o of openableList(p)) {
    if (!o.can) { if (o.needKey) needKey.push({ id: o.id, key: o.key, n: o.needKey }); continue; }
    const r = openAll(null, p, o.id, rand, { heroId: opts.heroId });
    if (r.opened) kinds.push({ id: o.id, name: r.name, opened: r.opened });
    opened += r.opened;
    gained.push(...r.gained);
    if (r.needKey) needKey.push({ id: o.id, key: r.key, n: r.needKey });
    if (r.bagFull) { bagFull = true; break; }
  }
  if (opened) save(game);
  const m = mergeLoot(gained);
  const left = openableList(p).reduce((a, o) => a + o.have, 0);
  const parts = [`${opened} opened`];
  const nk = needKey.reduce((a, x) => a + x.n, 0);
  if (nk) parts.push(`${nk} need${nk === 1 ? "s" : ""} a key`);
  if (bagFull) parts.push(`bag full - ${left} kept unopened`);
  return {
    ok: opened > 0, opened, kinds, needKey, bagFull, left, gained, items: m.items, gold: m.gold, stars: m.stars,
    msg: opened ? parts.join('  ·  ') : bagFull ? 'Bag full! Make room before opening more boxes.' : nk ? 'Every box left needs a key.' : 'No boxes to open.',
    color: opened ? (bagFull || nk ? '#ffd08a' : '#ffd23f') : '#ffb0a0',
  };
}

/** V5.1 Pet Egg: weight by rarity (data/pets.js PET_EGG_WEIGHT: Common 4, Rare starter pets 3, Epic "+1 Summon" pets 1). */
export function rollPetEgg(rand = Math.random) {
  const w = PET_EGG_POOL.filter((id) => PETS[id]).map((id) => [id, petEggWeight(id)]);
  const tot = w.reduce((a, [, x]) => a + x, 0);
  let r = rand() * tot;
  for (const [id, x] of w) { r -= x; if (r <= 0) return id; }
  return w[0][0];
}
function heroName(id) { return (HEROES[id] && HEROES[id].name) || id; }

// ------------------------------------------------------------------ V4 shop (GDD_V4 §8)
/** V10: today's buff / material stock with what is left: [{idx, id, price, qty, left, mat, sold}] (p.shop resets every
 *  local day; p.shop.bought[idx] = units bought today). */
export function shopStock(p, now = Date.now()) {
  const day = dayKey(now);
  if (!p.shop || p.shop.day !== day) p.shop = { day, sold: [], bought: {} };
  if (!p.shop.bought || typeof p.shop.bought !== 'object') p.shop.bought = {};
  return dailyStock(day).map((o) => { const left = Math.max(0, o.qty - (+p.shop.bought[o.idx] || 0)); return Object.assign(o, { left, sold: left <= 0 }); });
}
/** All buy offers: supplies (+ 2 daily specials), pets, today's buff stock, Star tab goods.
 *  [{kind:'supply'|'pet'|'daily'|'star', id, price, base?, idx?, qty?, left?, sold?}] */
// Town Friendship (data/town_npcs.js): Neko's level lowers every Sun-Token price (supplies, daily specials, pets, today's
// stock; NOT the Star tab) and raises what she pays (sellables / sellEntry). `base` keeps the undiscounted price for the UI.
// V10: no equipment for sale any more (no daily gear, no Mythic of the Day, no gear boxes in the Star tab).
export function shopOffers(p, now = Date.now()) {
  const perk = nekoPerkOf(p), sun = (price) => nekoBuyPrice(price, perk);
  const out = SUPPLIES.filter((s) => !(NO_OLD_GEAR && EQUIPMENT[s.id])).map((s) => ({ kind: 'supply', id: s.id, price: sun(s.price), base: s.price }));   // NO_OLD_GEAR (2026-11-06): an editor-listed classic piece cannot be made, so it is not offered
  for (const sp of dailySpecials(dayKey(now))) out.push({ kind: 'supply', id: sp.id, price: sun(sp.price), base: sp.price, special: true });   // V5.1 Daily Specials
  for (const id of PET_TRADE_ORDER) { const pp = petPrice(id); if (PETS[id] && pp > 0) out.push({ kind: 'pet', id, price: sun(pp), base: pp }); }   // Balance Editor: per-pet price, 0 = not sold
  for (const o of shopStock(p, now)) out.push({ kind: 'daily', id: o.id, idx: o.idx, price: sun(o.price), base: o.price, qty: o.qty, left: o.left, mat: o.mat, sold: o.sold });
  // V4.1 Star tab: premium offers paid in Star Tokens (cur 'star')
  for (const so of STAR_OFFERS) out.push({ kind: 'star', cur: 'star', id: so.id, so, price: so.price, pet: so.pet || null, item: null });
  return out;
}
/** Most of an offer the player could buy now (gold, bag room, sold-out). */
export function maxBuy(p, offer) {
  if (!offer || offer.sold) return 0;
  if (offer.kind === 'star') {
    const so = offer.so, af = Math.floor((+p.stars || 0) / Math.max(1, offer.price));
    if (so.give === 'stamina') return staminaFull(p) ? 0 : Math.min(1, af);
    if (so.give === 'atpower') return tickAt(p).cur >= AT_MAX ? 0 : Math.min(1, af);
    if (so.give === 'gear') return Math.min(1, af, freeSlots(p, 'equipment') > 0 ? 1 : 0);
    if (so.give === 'pet') return Math.max(0, Math.min(af, 99 - petCount(p, so.pet), MAX_BUY));
    if (so.give === 'item' && EQUIPMENT[so.item]) return Math.max(0, Math.min(af, Math.floor(freeSlots(p, 'equipment') / Math.max(1, so.n || 1)), MAX_BUY));
    return Math.min(af, MAX_BUY);
  }
  const afford = Math.floor((+p.gold || 0) / Math.max(1, offer.price));
  if (offer.kind === 'daily') { const st = shopStock(p).find((o) => o.idx === offer.idx && o.id === offer.id); return st ? Math.min(afford, st.left) : 0; }
  if (offer.kind === 'pet') return Math.max(0, Math.min(afford, 99 - petCount(p, offer.id), MAX_BUY));
  if (EQUIPMENT[offer.id]) return Math.max(0, Math.min(afford, freeSlots(p, 'equipment'), MAX_BUY));   // editor-listed gear: 1 bag slot each
  return Math.min(afford, MAX_BUY);
}
/** Put n of a shop good into the bag: a stack item as one entry, equipment (the Balance Editor may list gear in a shop)
 *  as n freshly rolled pieces of that base. All or nothing -> true when everything fit. */
function grantGoods(p, id, n, rand = Math.random) {
  if (EQUIPMENT[id]) {
    if (freeSlots(p, 'equipment') < n) return false;
    const pieces = Array.from({ length: n }, () => rollEquipment(rand, { base: id }));
    if (pieces.some((g) => !g)) return false;   // fix 2026-11-06: NO_OLD_GEAR rolls no piece -> nothing bought (was: Gold Tokens paid, nothing given)
    for (const g of pieces) storeEntry(p, g);
    return true;
  }
  const had = newUnits(p, id), k = storeEntry(p, { id, n });
  if (k < n) { if (k > 0) removeId(null, p, id, k); restoreNew(p, id, had); return false; }
  return true;
}
function staminaFull(p) { try { tickStamina(p); } catch (e) { /* */ } return !!(p.stamina && p.stamina.cur >= STAMINA_MAX); }
/** V4.1: buy n of a Star tab offer. -> {ok, reason:'stars'|'full'|'bad', cost, n, stars} */
function buyStar(game, p, offer, n) {
  const so = offer.so;
  if (so.give === 'stamina' || so.give === 'atpower') n = 1;
  const cost = offer.price * n;
  if ((+p.stars || 0) < cost) return { ok: false, reason: 'stars', cost, stars: p.stars };
  if (so.give === 'atpower') {
    const a = tickAt(p);
    if (a.cur >= AT_MAX) return { ok: false, reason: 'full' };
    a.cur = AT_MAX; a.last = Date.now();
  } else if (so.give === 'stamina') {
    if (staminaFull(p)) return { ok: false, reason: 'full' };
    p.stamina.cur = STAMINA_MAX; p.stamina.last = Date.now();
  } else if (so.give === 'pet') {
    if (petCount(p, so.pet) + n > 99) return { ok: false, reason: 'full' };
    addPet(null, p, so.pet, n);
  } else if (so.give === 'item') {
    if (!grantGoods(p, so.item, (so.n || 1) * n)) return { ok: false, reason: 'full' };
    for (const e of so.extra || []) storeEntry(p, { id: e.id, n: (e.n || 1) * n });   // V5.1 bundles (Mythic Box + Gold Key)
  } else return { ok: false, reason: 'bad' };   // V10: no gear in the Star tab (Mythic of the Day removed)
  spendStars(p, cost);
  save(game);
  return { ok: true, cost, n, stars: p.stars, gold: p.gold, item: null };
}
/** Buy n of an offer. -> {ok, reason:'gold'|'stars'|'sold'|'full'|'bad', cost, n, gold (balance), item?} */
export function buyOffer(game, p, offer, n = 1) {
  n = Math.max(1, Math.floor(+n || 1));
  if (!offer) return { ok: false, reason: 'bad' };
  if (offer.kind === 'star' && !STAR_OFFERS.some((so) => so === offer.so || (offer.so && so.id === offer.so.id))) return { ok: false, reason: 'bad' };   // no longer sold
  if (offer.kind === 'star') return buyStar(game, p, offer, n);
  if (offer.kind === 'supply' && !shopOffers(p).some((o) => o.kind === 'supply' && o.id === offer.id)) return { ok: false, reason: 'bad' };   // no longer sold
  let st = null;
  if (offer.kind === 'daily') {   // V10 daily buff / material stock: n <= what is left today
    st = shopStock(p).find((o) => o.idx === offer.idx && o.id === offer.id);
    if (!st || st.left <= 0) return { ok: false, reason: 'sold' };
    n = Math.min(n, st.left);
  }
  const cost = offer.price * n;
  if ((+p.gold || 0) < cost) return { ok: false, reason: 'gold', cost, gold: p.gold };
  let item = null;
  if (offer.kind === 'supply' || offer.kind === 'daily') {
    if (!grantGoods(p, offer.id, n)) return { ok: false, reason: 'full' };
    if (st) p.shop.bought[st.idx] = (+p.shop.bought[st.idx] || 0) + n;
  } else if (offer.kind === 'pet') {
    if (!shopOffers(p).some((o) => o.kind === 'pet' && o.id === offer.id)) return { ok: false, reason: 'bad' };   // no longer sold
    if (petCount(p, offer.id) + n > 99) return { ok: false, reason: 'full' };
    addPet(null, p, offer.id, n);
  } else return { ok: false, reason: 'bad' };
  spendGold(p, cost);
  save(game);
  return { ok: true, cost, n, gold: p.gold, item };
}
/** Sellable bag entries: equipment nobody wears + material stacks. [{tab, index, entry, price}] */
export function sellables(p) {
  const inv = inventoryOf(p), eqm = equippedMap(p), out = [];
  inv.equipment.forEach((e, index) => { const pr = nekoSellUnit(p, e); if (!eqm.has(e.uid) && pr > 0) out.push({ tab: 'equipment', index, entry: e, price: pr, base: sellPrice(e) }); });
  inv.material.forEach((e, index) => { const pr = nekoSellUnit(p, e); if (pr > 0) out.push({ tab: 'material', index, entry: e, price: pr, base: sellPrice(e) }); });
  // Items tab: a consumable with an edited sell price (none by default) can be sold too
  inv.consumable.forEach((e, index) => { const pr = nekoSellUnit(p, e); if (pr > 0) out.push({ tab: 'consumable', index, entry: e, price: pr, base: sellPrice(e) }); });
  return out;
}
/** What Neko pays for one unit of an entry (sellPrice + her Town Friendship bonus). */
export function nekoSellUnit(p, entry) { return nekoSellPrice(sellPrice(entry), nekoPerkOf(p)); }
/** Sell n units of a sellable (from sellables()). Worn equipment cannot be sold. -> {ok, gain, gold, n} */
export function sellEntry(game, p, s, n = 1) {
  if (!s || !s.entry) return { ok: false, reason: 'bad' };
  const list = inventoryOf(p)[s.tab];
  const index = list.indexOf(s.entry);
  if (index < 0) return { ok: false, reason: 'bad' };
  if (s.tab === 'equipment' && whoEquips(p, s.entry.uid)) return { ok: false, reason: 'worn' };
  const unit = nekoSellUnit(p, s.entry);
  if (unit <= 0) return { ok: false, reason: 'bad' };
  const k = removeAt(null, p, s.tab, index, s.tab === 'equipment' ? 1 : Math.max(1, Math.floor(+n || 1)));
  const gain = unit * k;
  addGold(p, gain);
  save(game);
  return { ok: k > 0, gain, gold: p.gold, n: k };
}

/** Sort a tab: consumables / materials by table order, equipment by slot then rarity (best first). */
export function sortTab(game, p, tab) {
  const list = inventoryOf(p)[tab];
  if (tab === 'equipment') {
    list.sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity) || String(a.base).localeCompare(String(b.base)));
  } else {
    const order = Object.keys(tab === 'consumable' ? CONSUMABLES : MATERIALS);
    list.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id) || b.n - a.n);
  }
  save(game);
}

/** quickStart ?rich=1 (screenshots / testing): hero levels + AP, a pile of items of every rarity, materials, pets.
 *  Nothing is marked NEW unless opts.markNew (?newdemo=1). */
export function debugFill(game, p, seed = 7, opts = {}) {
  if (!opts.markNew) return withoutNew(() => debugFill(game, p, seed, { markNew: true, _inner: true }));
  const rand = makeRand(seed);
  const heroes = ['bram', 'mira', 'fen', 'rosa', 'yuki', 'gus', 'brakka', 'sera', 'garrick'];
  heroes.forEach((id, i) => { const h = heroData(p, id); if (h.level < 2) addHeroExp(p, id, [9000, 2400, 900, 4000, 300, 1500, 600, 12000, 150][i] || 100); });
  const me = heroData(p, p.heroId);
  addHeroExp(p, p.heroId, 30000);
  // spend most AP on the main hero, with enough LUK for 1-2 summon slots
  const ap = me.ap;
  me.alloc.luk += Math.min(ap, 20); me.ap -= Math.min(ap, 20);
  const half = Math.floor(me.ap / 2); me.alloc.str += half; me.ap -= half;
  for (let i = 0; i < 12; i++) storeEntry(p, rollEquipment(rand, { tier: i % 3 ? 'common' : 'rare' }));
  for (const id of COMMON_GEAR_IDS.concat(RARE_GEAR_IDS)) storeEntry(p, rollEquipment(rand, { base: id }));   // V10: every classic + blue piece
  for (const id of MYTHIC_IDS.filter((x, i) => i % 5 === 0)) storeEntry(p, rollEquipment(rand, { base: id }));   // V5.1: 10 Mythic pieces
  for (const id of Object.keys(CONSUMABLES)) if (!isDraftItem(id)) storeEntry(p, { id, n: 1 + Math.floor(rand() * 6) });
  storeEntry(p, { id: 'star_shard', n: 24 });
  for (const e of rollMaterials(rand, 40, {})) storeEntry(p, e);
  storeEntry(p, { id: 'wood', n: 999 }); storeEntry(p, { id: 'wood', n: 120 });
  // dress the main hero: best piece per slot it may wear (V10 class / level rules)
  const eq = inventoryOf(p).equipment;
  for (const s of SLOTS) {
    const best = eq.filter((e) => e.slot === s && canHeroEquip(p, p.heroId, e).ok).sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity))[0];
    if (best) equipItem(null, p, p.heroId, best.uid);
  }
  const rival = heroes.find((h) => h !== p.heroId);
  const ring = eq.find((e) => e.slot === 'ring' && !whoEquips(p, e.uid) && canHeroEquip(p, rival, e).ok);
  if (ring) equipItem(null, p, rival, ring.uid);
  // V4: some gold and a second Mochi (pickers show "x2 (1 free)")
  addGold(p, 3200);
  if (!p.pets) fixPets(p);
  p.pets.mochi = Math.max(2, p.pets.mochi || 0);
  for (const id in p.heroes) p.heroes[id].pet = null;
  me.pet = 'sparky';
  heroData(p, rival).pet = 'mochi';
  if (p.heroId !== 'mira' && rival !== 'mira') heroData(p, 'mira').pet = 'hoot';
  fixPets(p);
  save(game);
  return p;
}

// ------------------------------------------------------------------ V5.1 Battle Pass (data/battlepass.js)
/** Starter weapon base for a hero unlocked from the pass (STARTER_WEAPON, else by class). */
function starterFor(heroId) { const h = HEROES[heroId] || {}; return STARTER_WEAPON[heroId] || CLASS_STARTER[h.class] || 'sword'; }
/** Buy the Premium track for BP_SEASON.premiumPrice Star Tokens (once per season). -> {ok, reason:'owned'|'stars', stars} */
export function buyBpPremium(game, p) {
  const b = bpOf(p), price = BP_SEASON.premiumPrice;
  if (b.premium) return { ok: false, reason: 'owned' };
  if ((+p.stars || 0) < price) return { ok: false, reason: 'stars', stars: p.stars || 0, price };
  spendStars(p, price);
  b.premium = true;
  save(game);
  return { ok: true, stars: p.stars, price };
}
/**
 * Claim one Battle Pass cell. -> {ok, reason:'claimed'|'level'|'premium'|'full', level, track, got:[entries (items / gear
 * / gold / stars) + {hero} / {theme} / {pet}], unlocks:[{hero}|{theme}]}
 * Hero unlock (Premium Lv 1) also gives that hero a Common starter weapon. Mythic gear 'class' = the Mythic weapon of the
 * adventurer's main hero class.
 */
export function claimBpReward(game, p, level, track, rand = Math.random) {
  const st = claimState(p, level, track);
  if (st !== 'ready') return { ok: false, reason: st, level, track };
  const list = bpRewards(level, track);
  // room check first (nothing is granted when the bag cannot take it)
  const needEq = list.filter((r) => r.gear || r.hero).length;
  if (needEq && freeSlots(p, 'equipment') < needEq) return { ok: false, reason: 'full', level, track };
  // fix 2026-10-25: count the slots ALL items of the cell need together (was per item -> 2nd item lost in a nearly full bag)
  const want = {}, need = { equipment: needEq };
  for (const r of list) { if (r.id && r.id !== GOLD_ID && r.id !== STAR_ID) want[r.id] = (want[r.id] || 0) + (r.n || 1); }
  for (const [id, n] of Object.entries(want)) {
    const tab = tabOf(id), inv = inventoryOf(p)[tab]; if (!inv) continue;
    if (tab === 'equipment') { need.equipment += n; continue; }
    const cap = stackMax(id), room = inv.reduce((a, e) => a + (e.id === id ? Math.max(0, cap - e.n) : 0), 0);
    need[tab] = (need[tab] || 0) + Math.ceil(Math.max(0, n - room) / cap);
  }
  for (const [tab, n] of Object.entries(need)) if (n && freeSlots(p, tab) < n) return { ok: false, reason: 'full', level, track };
  const got = [], unlocks = [];
  for (const r of list) {
    if (r.hero) {
      if (!Array.isArray(p.unlockedHeroes)) p.unlockedHeroes = [];
      // owned already (e.g. Liu Bei from the Battle Pass): a REAL extra copy (user 2026-10-28: "รวมถึงเล่าปี่ใน battle pass ด้วย")
      if (p.unlockedHeroes.includes(r.hero)) { grantCopy(p, r.hero); noteNewHeroes(p, [r.hero], 'battlepass'); unlocks.push({ hero: r.hero }); got.push({ hero: r.hero, copy: true }); continue; }
      p.unlockedHeroes.push(r.hero);
      if (Array.isArray(p.dismissedHeroes)) p.dismissedHeroes = p.dismissedHeroes.filter((x) => x !== r.hero);   // fix 2026-10-25 (user: "กดรับเล่าปี่ใน battle pass แล้วไม่ได้เล่าปี่"): a dismissed hero comes back when claimed
      const w = rollEquipment(rand, { base: starterFor(r.hero), rarity: 'common' });
      if (storeEntry(p, w)) { const h = heroData(p, r.hero); if (!h.equip.weapon) h.equip.weapon = w.uid; }
      unlocks.push({ hero: r.hero }); got.push({ hero: r.hero });
    } else if (r.theme) {
      if (!Array.isArray(p.unlockedThemes)) p.unlockedThemes = [];
      if (!p.unlockedThemes.includes(r.theme)) p.unlockedThemes.push(r.theme);
      unlocks.push({ theme: r.theme }); got.push({ theme: r.theme });
    } else if (r.gear) {
      const cls = (HEROES[p.heroId] || {}).class;
      const item = rollEquipment(rand, { base: r.gear === 'class' ? classWeapon(cls) : r.gear });
      if (storeEntry(p, item)) got.push(item);
    } else if (r.pet) {
      if (PETS[r.pet]) { addPet(null, p, r.pet, 1); got.push({ pet: r.pet }); }
    } else {
      const k = storeEntry(p, { id: r.id, n: r.n || 1 });
      if (k > 0) got.push({ id: r.id, n: k });
    }
  }
  const b = bpOf(p), arr = track === 'premium' ? b.prem : b.free;
  if (!arr.includes(level)) { arr.push(level); arr.sort((x, y) => x - y); }
  save(game);
  return { ok: true, level, track, got, unlocks };
}
/** Claim every ready cell (free, then premium, level order). -> {ok, n, got[], unlocks[], full: bool} */
export function claimAllBp(game, p, rand = Math.random) {
  const L = bpLevel(p), got = [], unlocks = [], cells = [];
  let full = false;
  for (let lv = 1; lv <= L && !full; lv++) {
    for (const track of ['free', 'premium']) {
      if (claimState(p, lv, track) !== 'ready') continue;
      const r = claimBpReward(null, p, lv, track, rand);
      if (r.ok) { got.push(...r.got); unlocks.push(...r.unlocks); cells.push({ level: lv, track }); } else if (r.reason === 'full') { full = true; break; }
    }
  }
  save(game);
  return { ok: cells.length > 0, n: cells.length, cells, got, unlocks, full };
}
export { bpOf, bpLevel, addBpXp, BP_MAX };

export { PET_ORDER, itemDef, itemName, addGold, spendGold };
