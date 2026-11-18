// CENTRAL MARKET (ตลาดกลาง) — player trading. Pure + Node-safe (storage via core/env.js, nothing at import time).
//
//   Market (facade, client side)  — owns the adventurer's wallet + bag: removes items when posting, pays deposits,
//                                   checks tokens / bag room, spends tokens on a buy, collects the mailbox.
//   MarketBackend (adapter)        — owns everything shared: listings, mailboxes, receipts, trade history, NPC traders.
//                                   LocalBackend below = every adventurer on this computer shares one market, persisted
//                                   with env.storage (localStorage in the browser, in-memory in Node / headless tools),
//                                   key `glowup_market_v1`. An online server can replace it with the same methods.
//
// MarketBackend interface (every method may return a value OR a Promise — callers use `when(x, fn)` / `await`):
//   sync(now)                               -> {ok, events[]}  advance the NPC simulation (local) / refresh (online)
//   list(query, now)                        -> {rows[listing], total, page, pages}   query {text, cat, rarity, cur, sort,
//                                              page, per, key, sellerId, hideSeller}
//   search(text, query, now)                -> list() with a text filter
//   post(seller{id,name}, {key, entry, qty, unit, cur, durH, deposit}, now) -> {ok, reason, listing}
//   cancel(sellerId, listingId, now)        -> {ok, reason, listing}   (item -> the seller's mailbox)
//   buy(buyer{id,name}, listingId, qty, now, {maxUnit}) -> {ok, reason, qty, total, fee, cur, key}  (item -> buyer mailbox)
//   history(key, from, to, now)             -> [{t, unit, qty, cur, npc}]  (background NPC trades + stored real trades)
//   stats(key, now)                         -> {lowest{gold,star}, count, listed, avg24{..}, avg7{..}, vol24, vol7, last}
//   mailbox(profileId) / claim(profileId, claims[{id, qty?}]) / receipts(profileId) / news(n) / burned()
// Listing: {id, key, entry (1 unit), qty, qty0, unit, cur 'gold'|'star', postedAt, expiresAt, durH, deposit,
//           depRefunded, feePaid, sold, seller{id, name, npc, trader}}
// Fees: each sale pays feeOf(cumulative sold value) - fee already paid (so the fees of partial sales add up to exactly
// 7 % of the whole, rounded up, min 1). Fees and forfeited deposits are BURNED (only counted in state.fees / state.depBurned).
import { storage } from '../core/env.js';
import {
  MARKET_CFG, FEE_RATE, DURATIONS, MAX_LISTINGS, MIN_RUNS_TO_SELL, MAX_UNIT, CURRENCIES, TRADERS, TRADER_BY_ID, PENNY,
  feeOf, depositOf, quote, hash32, unit01, prng, catalog, keyInfo, keyOf, keyName, keyKindLabel, boundReason, entryName,
  fairSun, toSun, fromSun, attract, npcHour, traderFor, HOUR, STAR_VALUE, STAR_MIN_VALUE,
} from '../data/market.js';
import { stackMax } from '../data/items.js';
import { tabOf, EQUIPMENT, INV_SLOTS, STACK_MAX, rollEquipment, makeRand, RARITY_ORDER, MYTHIC_DROPS, renameItemIds, ITEM_RENAMES_V } from '../data/items.js';
import { PETS, petStart } from '../data/pets.js';
import { inventoryOf, removeAt, removeId, countOf, equippedMap, petCount, petFree, addPet } from './inventory.js';
import { storeEntry, addGold, addStars, spendGold, spendStars } from './profile.js';
import { withoutNew } from './newitems.js';   // demo seeding is never NEW
import { sellableHeroes, takeHero, giveHero, heroSellReason, traitsOfHero } from './market_heroes.js';   // GENERALS in the market (user 2026-11-06)

export { FEE_RATE, DURATIONS, MAX_LISTINGS, quote, feeOf, depositOf, keyOf, keyName };
export const MARKET_KEY = 'glowup_market_v1';
export const TICK = 10 * 60 * 1000;            // NPC simulation step (10 min)
const TPD = (24 * HOUR) / TICK;                // ticks per day
const SIM_BACK = 4 * TPD;                      // at most 4 days are simulated on one sync
const NPC_BOOK = { low: 70, high: 150 };
const TRADES_KEEP = 900, TRADES_DAYS = 31, RECEIPTS_KEEP = 80, NEWS_KEEP = 30, MAIL_KEEP = 200;

/** Call fn with a value or the resolution of a Promise (local backends answer synchronously). */
export function when(x, fn) { return x && typeof x.then === 'function' ? x.then(fn) : fn(x); }
const clone = (o) => JSON.parse(JSON.stringify(o));

function blankState() {
  return { v: 1, seq: 1, tick: null, listings: [], mail: {}, receipts: {}, trades: [], news: [], fees: { gold: 0, star: 0 }, depBurned: 0, created: 0 };
}
function fixState(s) {
  const b = blankState();
  if (!s || typeof s !== 'object' || s.v !== 1) return b;
  for (const k in b) if (k !== 'tick' && (s[k] == null || typeof s[k] !== typeof b[k] || Array.isArray(b[k]) !== Array.isArray(s[k]))) s[k] = b[k];
  if (!Number.isFinite(s.tick)) s.tick = null;
  s.fees = Object.assign({ gold: 0, star: 0 }, s.fees);
  // renamed item ids (items.ITEM_RENAMES): listings, mailboxes, receipts, trade history - once, before the key check below
  if ((+s.idRenameV || 0) < ITEM_RENAMES_V) { renameItemIds(s); s.idRenameV = ITEM_RENAMES_V; }
  s.listings = s.listings.filter((L) => L && L.id && keyInfo(L.key) && L.qty > 0 && L.seller);
  return s;
}

// weighted key picker for NPC postings (gear / pets get extra weight so the book is not only materials)
let PICK = null;
function pickKey(r) {
  if (!PICK) {
    PICK = { keys: [], cum: [] };
    let acc = 0;
    for (const [key, k] of catalog()) { acc += k.liq * (k.kind === 'equipment' ? 2.6 : k.kind === 'pet' ? 4 : 1); PICK.keys.push(key); PICK.cum.push(acc); }
  }
  const x = r() * PICK.cum[PICK.cum.length - 1];
  let lo = 0, hi = PICK.cum.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (PICK.cum[mid] < x) lo = mid + 1; else hi = mid; }
  return PICK.keys[lo];
}
function lineOf(list, h) { return list && list.length ? list[h % list.length] : ''; }

// ==================================================================== LocalBackend
export class LocalBackend {
  /** opts {key, storage ({get,set}), now () => ms} */
  constructor(opts = {}) {
    this.key = opts.key || MARKET_KEY;
    this.store = opts.storage || storage;
    this.clock = opts.now || (() => Date.now());
    this.local = true;
    this.state = null;
  }
  load() {
    this.state = fixState(this.store.get(this.key, null));
    // V11 (user): Mythic is off -> NPC listings of Mythic content from older saves leave the book (players' own stay)
    if (!MYTHIC_DROPS) this.state.listings = this.state.listings.filter((L) => !(L.seller && L.seller.npc && (keyInfo(L.key) || {}).mythic));
    if (!MARKET_CFG.npcTraders) {   // bots off: their listings, chatter and background trades leave the market (players' stay)
      const st = this.state;
      st.listings = st.listings.filter((L) => !(L.seller && L.seller.npc));
      st.news = st.news.filter((x) => x.who === 'player');
      st.trades = st.trades.filter((x) => !x.sn && !x.bn);
    }
    return this.state;
  }
  save() { this.store.set(this.key, this.state); }
  /** Fresh state + simulation up to `now` (every public call starts here, so other tabs / profiles are seen). */
  begin(now) { this.load(); this.events = []; this.simulate(now); return this.state; }
  /** Wipe the shared market (debug / tests). */
  reset() { this.state = blankState(); this.save(); }

  // ------------------------------------------------------------ simulation
  simulate(now) {
    const st = this.state, nowTick = Math.floor(now / TICK);
    if (!st.created) st.created = now;
    let start = st.tick == null ? nowTick - 2 * TPD : st.tick + 1;
    start = Math.max(start, nowTick - SIM_BACK);
    if (start <= nowTick) {
      this.pbuys = this.playerBuys();
      for (let k = start; k <= nowTick; k++) this.tick(k);
      st.tick = nowTick;
    }
    this.expire(now);
    const old = now - TRADES_DAYS * 24 * HOUR;
    if (st.trades.length > TRADES_KEEP || (st.trades[0] && st.trades[0].t < old)) st.trades = st.trades.filter((x) => x.t >= old).slice(-TRADES_KEEP);
  }
  playerBuys() {
    const m = new Map();
    for (const x of this.state.trades) if (!x.bn) { if (!m.has(x.key)) m.set(x.key, []); m.get(x.key).push(x.t); }
    return m;
  }
  /** Live supply / demand pressure on the fair price: more listings of the key -> lower, recent player buys -> higher. */
  pressure(key, count, t) {
    const n = count.get(key) || 0;
    const supply = Math.max(0.85, Math.min(1.05, 1 - 0.035 * (n - 1)));
    const buys = (this.pbuys && this.pbuys.get(key)) || [];
    let recent = 0;
    for (const bt of buys) if (bt <= t && bt > t - 24 * HOUR) recent++;
    return supply * (1 + Math.min(0.12, recent * 0.03));
  }
  tick(k) {
    const st = this.state, t = k * TICK, r = prng(hash32('tick', k));
    this.expire(t);
    if (!MARKET_CFG.npcTraders) return;   // bots off: nobody but real players posts or buys
    const count = new Map();
    for (const L of st.listings) count.set(L.key, (count.get(L.key) || 0) + 1);
    // NPC buyers (one seeded roll per listing per tick -> independent of list order)
    for (const L of st.listings.slice()) {
      if (L.postedAt >= t || L.qty <= 0) continue;
      const info = keyInfo(L.key);
      if (!info) continue;
      const fair = Math.max(1, fairSun(L.key, t) * this.pressure(L.key, count, t));
      const prob = (info.liq / TPD) * attract(toSun(L.unit, L.cur) / fair) * (L.seller.npc ? 0.55 : 1);
      if (unit01(hash32('buy', k, L.id)) >= prob) continue;
      const lot = info.lot > 1 ? Math.min(L.qty, 1 + Math.floor(unit01(hash32('lot', k, L.id)) * Math.max(1, Math.round(info.lot * 0.6)))) : 1;
      const tr = TRADERS[hash32('who', k, L.id) % TRADERS.length];
      this.sell(L, lot, { id: 'npc:' + tr.id, name: tr.name, npc: true, trader: tr.id }, t);
    }
    // NPC sellers keep the book stocked
    const npcN = st.listings.reduce((a, L) => a + (L.seller.npc ? 1 : 0), 0);
    const posts = npcN < NPC_BOOK.low ? 3 : npcN > NPC_BOOK.high ? 0 : (r() < 0.78 ? 1 : 0) + (r() < 0.22 ? 1 : 0);
    for (let i = 0; i < posts; i++) this.npcPost(k, i, t, count);
    if (r() < 0.08) { const tr = TRADERS[Math.floor(r() * TRADERS.length)]; this.newsAdd({ t, who: tr.id, name: tr.name, say: lineOf(tr.lines.idle, hash32('idle', k)) }); }
  }
  npcPost(k, i, t, count) {
    const st = this.state, rr = prng(hash32('post', k, i));
    const key = pickKey(rr), info = keyInfo(key);
    if (!info || !(info.liq > 0)) return;   // V11: never post a key NPCs do not trade (Mythic while it is off, Vol 2-4 mats)
    const tr = traderFor(key, k);
    const cur = info.starOk && rr() < 0.32 ? 'star' : 'gold';
    const markup = -0.06 + Math.pow(rr(), 1.6) * 0.32;
    const unit = fromSun(fairSun(key, t) * this.pressure(key, count, t) * (1 + markup), cur);
    const qty = info.lot > 1 ? 1 + Math.floor(rr() * info.lot) : 1;
    const durH = DURATIONS[Math.floor(rr() * DURATIONS.length) % DURATIONS.length];
    let entry;
    if (info.kind === 'equipment') { entry = rollEquipment(makeRand(hash32('eq', k, i)), { base: info.base }); if (!entry) return; delete entry.uid; }   // NO_OLD_GEAR: no piece, no post   // the piece's own tier (rarity may be Items-tab edited)
    else if (info.kind === 'pet') entry = { pet: info.id };
    else entry = { id: info.id, n: 1 };
    const L = {
      id: 'N' + k.toString(36) + '_' + i, key, entry, qty, qty0: qty, unit, cur, postedAt: t, expiresAt: t + durH * HOUR, durH,
      deposit: 0, depRefunded: 0, feePaid: 0, sold: 0, seller: { id: 'npc:' + tr.id, name: tr.name, npc: true, trader: tr.id },
    };
    st.listings.push(L);
    count.set(key, (count.get(key) || 0) + 1);
    if (rr() < 0.18) this.newsAdd({ t, who: tr.id, name: tr.name, say: lineOf(tr.lines.hawk, hash32('hawk', k, i)), key });
  }
  /** One sale of `qty` units of listing L to `buyer` at time t (NPC or player). Returns the receipt numbers. */
  sell(L, qty, buyer, t) {
    const st = this.state;
    qty = Math.max(1, Math.min(L.qty, Math.floor(qty)));
    const total = qty * L.unit;
    L.qty -= qty; L.sold = (L.sold || 0) + qty;
    const feeAll = feeOf(L.sold * L.unit), fee = Math.max(0, Math.min(total, feeAll - (L.feePaid || 0)));
    L.feePaid = (L.feePaid || 0) + fee;
    const net = total - fee;
    if (!L.seller.npc || !buyer.npc) st.fees[L.cur] = (st.fees[L.cur] || 0) + fee;   // NPC-to-NPC trades are background only
    let dep = 0;
    if (!L.seller.npc && L.deposit > 0) {
      const due = L.qty <= 0 ? L.deposit : Math.floor((L.deposit * L.sold) / Math.max(1, L.qty0));
      dep = Math.max(0, due - (L.depRefunded || 0)); L.depRefunded = (L.depRefunded || 0) + dep;
    }
    const name = keyName(L.key);
    if (!L.seller.npc || !buyer.npc) {
      st.trades.push({ t, key: L.key, unit: L.unit, qty, cur: L.cur, sn: L.seller.npc ? 1 : 0, bn: buyer.npc ? 1 : 0, s: L.seller.name, b: buyer.name });
    }
    if (!L.seller.npc) {
      this.mailAdd(L.seller.id, { t, kind: 'sale', cur: L.cur, amount: net, deposit: dep, key: L.key, qty, unit: L.unit, fee, from: buyer.name, lid: L.id });
      this.receiptAdd(L.seller.id, { t, kind: 'sold', key: L.key, name, qty, unit: L.unit, cur: L.cur, total, fee, net, deposit: dep, other: buyer.name });
      this.events.push({ kind: 'sold', sellerId: L.seller.id, key: L.key, qty, net, fee, cur: L.cur, buyer: buyer.name, npc: !!buyer.npc, t });
      if (buyer.npc && buyer.trader && TRADER_BY_ID[buyer.trader]) {
        const tr = TRADER_BY_ID[buyer.trader];
        this.newsAdd({ t, who: tr.id, name: tr.name, say: lineOf(tr.lines.thanks, hash32('thx', L.id, L.sold)), key: L.key, to: L.seller.name });
      }
    }
    if (L.qty <= 0) st.listings = st.listings.filter((x) => x !== L);
    return { qty, total, fee, net, dep };
  }
  expire(t) {
    const st = this.state;
    if (!st.listings.some((L) => L.expiresAt <= t)) return;
    const keep = [];
    for (const L of st.listings) {
      if (L.expiresAt > t) { keep.push(L); continue; }
      if (L.seller.npc) continue;
      const left = Math.max(0, (L.deposit || 0) - (L.depRefunded || 0));
      st.depBurned += left;
      this.mailAdd(L.seller.id, { t: L.expiresAt, kind: 'item', note: 'expired', key: L.key, qty: L.qty, entry: L.entry, lid: L.id });
      this.receiptAdd(L.seller.id, { t: L.expiresAt, kind: 'expired', key: L.key, name: keyName(L.key), qty: L.qty, unit: L.unit, cur: L.cur, deposit: left });
      this.events.push({ kind: 'expired', sellerId: L.seller.id, key: L.key, qty: L.qty, t: L.expiresAt });
    }
    st.listings = keep;
  }
  mailAdd(pid, m) {
    const st = this.state, box = st.mail[pid] || (st.mail[pid] = []);
    box.push(Object.assign({ id: 'M' + (st.seq++).toString(36) }, m));
    if (box.length > MAIL_KEEP) box.splice(0, box.length - MAIL_KEEP);
  }
  receiptAdd(pid, r) {
    const st = this.state, list = st.receipts[pid] || (st.receipts[pid] = []);
    list.push(Object.assign({ id: 'R' + (st.seq++).toString(36) }, r));
    if (list.length > RECEIPTS_KEEP) list.splice(0, list.length - RECEIPTS_KEEP);
  }
  newsAdd(n) {
    const st = this.state;
    st.news.push(n);
    if (st.news.length > NEWS_KEEP) st.news.splice(0, st.news.length - NEWS_KEEP);
  }

  // ------------------------------------------------------------ public API (synchronous here)
  sync(now = this.clock()) { this.begin(now); this.save(); return { ok: true, events: this.events.slice() }; }
  list(q = {}, now = this.clock()) {
    this.begin(now); this.save();
    return pageOf(this.state.listings.filter((L) => matches(L, q)).sort(sorter(q.sort)), q);
  }
  search(text, q = {}, now = this.clock()) { return this.list(Object.assign({}, q, { text }), now); }
  mine(sellerId, now = this.clock()) {
    this.begin(now); this.save();
    return this.state.listings.filter((L) => L.seller.id === sellerId).sort((a, b) => a.expiresAt - b.expiresAt).map(clone);
  }
  get(listingId, now = this.clock()) { this.begin(now); this.save(); const L = this.state.listings.find((x) => x.id === listingId); return L ? clone(L) : null; }
  post(seller, o, now = this.clock()) {
    this.begin(now);
    const st = this.state;
    if (!seller || !seller.id) return { ok: false, reason: 'bad' };
    if (!keyInfo(o.key) || keyOf(o.entry) !== o.key) return { ok: false, reason: 'bad' };
    if (!CURRENCIES.includes(o.cur) || !DURATIONS.includes(o.durH)) return { ok: false, reason: 'bad' };
    if (!(o.unit >= 1 && o.unit <= MAX_UNIT[o.cur]) || !(o.qty >= 1)) return { ok: false, reason: 'price' };
    if (st.listings.filter((L) => L.seller.id === seller.id).length >= MAX_LISTINGS) return { ok: false, reason: 'slots' };
    const L = {
      id: 'P' + (st.seq++).toString(36), key: o.key, entry: clone(o.entry), qty: Math.floor(o.qty), qty0: Math.floor(o.qty), unit: Math.floor(o.unit),
      cur: o.cur, postedAt: now, expiresAt: now + o.durH * HOUR, durH: o.durH, deposit: Math.max(0, Math.floor(o.deposit || 0)), depRefunded: 0, feePaid: 0, sold: 0,
      seller: { id: seller.id, name: seller.name || 'Adventurer', npc: false },
    };
    if (L.entry && L.entry.uid) delete L.entry.uid;
    st.listings.push(L);
    this.receiptAdd(seller.id, { t: now, kind: 'listed', key: L.key, name: keyName(L.key), qty: L.qty, unit: L.unit, cur: L.cur, deposit: L.deposit, durH: L.durH });
    this.newsAdd({ t: now, who: 'player', name: L.seller.name, text: `${L.seller.name} listed ${L.qty > 1 ? L.qty + 'x ' : ''}${keyName(L.key)}`, key: L.key });
    this.save();
    return { ok: true, listing: clone(L) };
  }
  cancel(sellerId, listingId, now = this.clock()) {
    this.begin(now);
    const st = this.state, L = st.listings.find((x) => x.id === listingId);
    if (!L) { this.save(); return { ok: false, reason: 'gone' }; }
    if (L.seller.id !== sellerId) { this.save(); return { ok: false, reason: 'notyours' }; }
    st.listings = st.listings.filter((x) => x !== L);
    const left = Math.max(0, (L.deposit || 0) - (L.depRefunded || 0));
    st.depBurned += left;
    this.mailAdd(sellerId, { t: now, kind: 'item', note: 'cancelled', key: L.key, qty: L.qty, entry: L.entry, lid: L.id });
    this.receiptAdd(sellerId, { t: now, kind: 'cancelled', key: L.key, name: keyName(L.key), qty: L.qty, unit: L.unit, cur: L.cur, deposit: left });
    this.save();
    return { ok: true, listing: clone(L), depositLost: left };
  }
  buy(buyer, listingId, qty = 1, now = this.clock(), opts = {}) {
    this.begin(now);
    const st = this.state, L = st.listings.find((x) => x.id === listingId);
    if (!buyer || !buyer.id) { this.save(); return { ok: false, reason: 'bad' }; }
    if (!L) { this.save(); return { ok: false, reason: 'gone' }; }
    if (L.seller.id === buyer.id) { this.save(); return { ok: false, reason: 'own' }; }
    qty = Math.max(1, Math.floor(+qty || 1));
    if (qty > L.qty) { this.save(); return { ok: false, reason: 'qty', left: L.qty }; }
    if (opts.maxUnit != null && L.unit > opts.maxUnit) { this.save(); return { ok: false, reason: 'price', unit: L.unit }; }
    const entry = clone(L.entry), key = L.key, cur = L.cur, unit = L.unit, sellerName = L.seller.name;
    const s = this.sell(L, qty, { id: buyer.id, name: buyer.name || 'Adventurer', npc: false }, now);
    this.mailAdd(buyer.id, { t: now, kind: 'item', note: 'bought', key, qty: s.qty, entry, lid: listingId });
    this.receiptAdd(buyer.id, { t: now, kind: 'bought', key, name: keyName(key), qty: s.qty, unit, cur, total: s.total, other: sellerName });
    this.newsAdd({ t: now, who: 'player', name: buyer.name, text: `${buyer.name} bought ${s.qty > 1 ? s.qty + 'x ' : ''}${keyName(key)}`, key });
    this.save();
    return { ok: true, qty: s.qty, total: s.total, fee: s.fee, cur, key, unit, entry, seller: sellerName };
  }
  history(key, from, to, now = this.clock()) {
    this.begin(now); this.save();
    to = Math.min(to, now);
    const out = [];
    if (MARKET_CFG.npcTraders) for (let h = Math.floor(from / HOUR); h <= Math.floor(to / HOUR); h++) for (const x of npcHour(key, h)) if (x.t >= from && x.t <= to) out.push(x);
    for (const x of this.state.trades) if (x.key === key && x.t >= from && x.t <= to) out.push({ t: x.t, unit: x.unit, qty: x.qty, cur: x.cur, npc: false, s: x.s, b: x.b });
    return out.sort((a, b) => a.t - b.t);
  }
  stats(key, now = this.clock()) {
    const tr7 = this.history(key, now - 7 * 24 * HOUR, now, now);   // (begin() inside)
    const out = { lowest: { gold: null, star: null }, count: 0, listed: 0, avg24: { gold: null, star: null }, avg7: { gold: null, star: null }, vol24: 0, vol7: 0, n24: 0, n7: 0, last: tr7[tr7.length - 1] || null };
    for (const L of this.state.listings) {
      if (L.key !== key) continue;
      out.count++; out.listed += L.qty;
      if (out.lowest[L.cur] == null || L.unit < out.lowest[L.cur]) out.lowest[L.cur] = L.unit;
    }
    const acc = { d: { gold: [0, 0], star: [0, 0] }, w: { gold: [0, 0], star: [0, 0] } };
    for (const x of tr7) {
      acc.w[x.cur][0] += x.unit * x.qty; acc.w[x.cur][1] += x.qty; out.vol7 += x.qty; out.n7++;
      if (x.t >= now - 24 * HOUR) { acc.d[x.cur][0] += x.unit * x.qty; acc.d[x.cur][1] += x.qty; out.vol24 += x.qty; out.n24++; }
    }
    for (const c of CURRENCIES) {
      if (acc.d[c][1]) out.avg24[c] = acc.d[c][0] / acc.d[c][1];
      if (acc.w[c][1]) out.avg7[c] = acc.w[c][0] / acc.w[c][1];
    }
    return out;
  }
  mailbox(pid, now = this.clock()) { this.begin(now); this.save(); return clone(this.state.mail[pid] || []); }
  /** Remove collected mail: claims [{id, qty?}] (qty = units taken from an item entry; omitted = the whole entry). */
  claim(pid, claims, now = this.clock()) {
    this.begin(now);
    const box = this.state.mail[pid] || [];
    for (const c of claims || []) {
      const i = box.findIndex((m) => m.id === c.id);
      if (i < 0) continue;
      if (c.qty != null && box[i].kind === 'item' && c.qty < box[i].qty) box[i].qty -= c.qty; else box.splice(i, 1);
    }
    if (!box.length) delete this.state.mail[pid]; else this.state.mail[pid] = box;
    this.save();
    return { ok: true, left: box.length };
  }
  receipts(pid, now = this.clock()) { this.begin(now); this.save(); return clone(this.state.receipts[pid] || []).reverse(); }
  news(n = 12, now = this.clock()) { this.begin(now); this.save(); return clone(this.state.news.slice(-n)).reverse(); }
  burned(now = this.clock()) { this.begin(now); this.save(); return { fees: Object.assign({}, this.state.fees), deposits: this.state.depBurned }; }
  /** Count of uncollected mail + Gold / Star waiting (camp badge). */
  pending(pid, now = this.clock()) {
    this.begin(now); this.save();
    const box = this.state.mail[pid] || [];
    const out = { n: box.length, gold: 0, star: 0, items: 0, events: this.events.filter((e) => e.sellerId === pid) };
    for (const m of box) { if (m.kind === 'sale') { out[m.cur] += m.amount; out.gold += m.deposit || 0; } else out.items++; }
    return out;
  }
}

function matches(L, q) {
  if (q.key && L.key !== q.key) return false;
  if (q.sellerId && L.seller.id !== q.sellerId) return false;
  if (q.hideSeller && L.seller.id === q.hideSeller) return false;
  if (q.cur && q.cur !== 'both' && L.cur !== q.cur) return false;
  const info = keyInfo(L.key);
  if (!info) return false;
  if (q.cat && q.cat !== 'all' && info.kind !== q.cat) return false;
  if (q.rarity && q.rarity !== 'any' && info.rarity !== q.rarity) return false;
  if (q.text) {
    const hay = (keyName(L.key) + ' ' + keyKindLabel(L.key) + ' ' + L.seller.name + ' ' + info.id.replace(/_/g, ' ')).toLowerCase();
    for (const w of String(q.text).toLowerCase().split(/\s+/)) if (w && !hay.includes(w)) return false;
  }
  return true;
}
function sorter(sort) {
  if (sort === 'new') return (a, b) => b.postedAt - a.postedAt || (a.id < b.id ? -1 : 1);
  if (sort === 'ending') return (a, b) => a.expiresAt - b.expiresAt || (a.id < b.id ? -1 : 1);
  return (a, b) => toSun(a.unit, a.cur) - toSun(b.unit, b.cur) || b.postedAt - a.postedAt || (a.id < b.id ? -1 : 1);
}
function pageOf(all, q) {
  const per = Math.max(1, q.per || 8), pages = Math.max(1, Math.ceil(all.length / per));
  const page = Math.max(0, Math.min(pages - 1, q.page || 0));
  return { rows: all.slice(page * per, page * per + per).map(clone), total: all.length, page, pages };
}

// ==================================================================== Market facade (wallet + bag of an adventurer)
let SHARED = null;
/** The game's market (one LocalBackend shared by every adventurer on this computer). */
export function getMarket(game) {
  if (game && game.market) return game.market;
  const m = new Market(game, (game && game.marketBackend) || SHARED || (SHARED = new LocalBackend()));   // the real game: game/market_net.js, set by game/cloud_save.js
  if (game) game.market = m;
  return m;
}

export class Market {
  constructor(game, backend) { this.game = game; this.backend = backend; }
  get local() { return !!this.backend.local; }
  persist() { if (this.game && this.game.persist) this.game.persist(); }
  seller(p) { return { id: p.id, name: p.name }; }

  // ------------------------------------------------------------ bag helpers
  /** Tradable bag entries: [{kind, key, entry, qty (available), tab?, index?, uid?}] (unworn gear, stacks, spare pets). */
  sellables(p) {
    const inv = inventoryOf(p), eqm = equippedMap(p), out = [];
    inv.equipment.forEach((e, index) => { if (!eqm.has(e.uid) && EQUIPMENT[e.base]) out.push({ kind: 'equipment', key: keyOf(e), entry: e, qty: 1, tab: 'equipment', index, uid: e.uid }); });
    const seen = new Set();
    for (const tab of ['material', 'consumable']) {
      for (const s of inv[tab]) {
        if (seen.has(s.id) || boundReason(s) || !keyInfo(s.id)) continue;
        seen.add(s.id);
        out.push({ kind: tab, key: s.id, entry: { id: s.id, n: 1 }, qty: countOf(p, s.id), tab });
      }
    }
    for (const id of Object.keys(PETS)) {
      const n = Math.min(petFree(p, id), petCount(p, id) - petStart(id));
      if (n > 0) out.push({ kind: 'pet', key: 'pet:' + id, entry: { pet: id }, qty: n });
    }
    for (const h of sellableHeroes(p)) out.push(h);   // gacha generals that are free (not in the army, exploring or guarding)
    return out;
  }
  /** Units of an entry the bag can still take. */
  roomFor(p, entry, qty = 1) {
    const inv = inventoryOf(p);
    if (entry.pet) return Math.max(0, 99 - petCount(p, entry.pet));
    if (entry.hero) return 1;   // a bought general is a new row of its own (a copy when one is owned)
    if (entry.base) return Math.max(0, INV_SLOTS - inv.equipment.length);
    const list = inv[tabOf(entry)] || [];
    const cap = stackMax(entry.id);   // per-item stack cap (Items tab)
    let room = (INV_SLOTS - list.length) * cap;
    for (const s of list) if (s.id === entry.id) room += Math.max(0, cap - s.n);
    return room;
  }
  canSell(p) {
    if (!p) return { ok: false, reason: 'No adventurer.' };
    const runs = (p.stats && p.stats.runs) || 0;
    if (runs < MIN_RUNS_TO_SELL) return { ok: false, reason: 'Finish your first adventure to unlock selling.' };
    return { ok: true };
  }
  balance(p, cur) { return cur === 'star' ? p.stars || 0 : p.gold || 0; }

  // ------------------------------------------------------------ reads (value or Promise)
  sync(now) { return this.backend.sync(now); }
  list(q, now) { return this.backend.list(q, now); }
  mine(p, now) { return this.backend.mine(p.id, now); }
  stats(key, now) { return this.backend.stats(key, now); }
  history(key, from, to, now) { return this.backend.history(key, from, to, now); }
  mailbox(p, now) { return this.backend.mailbox(p.id, now); }
  receipts(p, now) { return this.backend.receipts(p.id, now); }
  news(n, now) { return this.backend.news(n, now); }
  burned(now) { return this.backend.burned(now); }
  pending(p, now) { return this.backend.pending(p.id, now); }
  /** Suggested unit price for posting key in cur: recent average (24h, else 7d, else the fair model), never far above the
   *  cheapest live listing. -> {unit, avg, lowest, basis} */
  suggest(key, cur, now = Date.now()) {
    return when(this.stats(key, now), (s) => {
      const avg = s.avg24[cur] != null ? s.avg24[cur] : s.avg7[cur];
      const basis = s.avg24[cur] != null ? '24h average' : s.avg7[cur] != null ? '7-day average' : 'market estimate';
      let base = avg != null ? avg : (cur === 'star' ? fromSun(fairSun(key, now), 'star') : fairSun(key, now));
      const low = s.lowest[cur];
      if (low != null && low < base) base = Math.max(base * 0.85, cur === 'star' ? low : low - 1);
      return { unit: Math.max(1, Math.round(base)), avg, lowest: low, basis, stats: s };
    });
  }

  // ------------------------------------------------------------ actions
  /**
   * List `qty` of a sellable (from sellables()) at `unit` per item. -> {ok, reason, msg, listing, quote}
   * Removes the items from the bag and pays the Gold deposit first; both are given back if the backend refuses.
   */
  post(p, sel, o = {}, now = Date.now()) { return this.backend.ready ? when(this.backend.ready(), () => this.postNow(p, sel, o, now)) : this.postNow(p, sel, o, now); }   // a server backend checks goods against the save it holds: the latest goes first
  postNow(p, sel, { qty = 1, unit, cur = 'gold', durH = 24 } = {}, now = Date.now()) {
    const can = this.canSell(p);
    if (!can.ok) return { ok: false, reason: 'locked', msg: can.reason };
    if (!sel || !sel.entry) return { ok: false, reason: 'bad', msg: 'Pick an item first.' };
    const why = boundReason(sel.entry);
    if (why) return { ok: false, reason: 'bound', msg: why };
    if (!CURRENCIES.includes(cur)) return { ok: false, reason: 'bad', msg: 'Unknown currency.' };
    const kinfo = keyInfo(keyOf(sel.entry));
    if (!kinfo) return { ok: false, reason: 'bound', msg: 'This item cannot be traded.' };
    if (cur === 'star' && !kinfo.starOk) return { ok: false, reason: 'cur', msg: `Only items worth ${STAR_MIN_VALUE}+ Gold can be listed for Star Tokens.` };
    if (!DURATIONS.includes(durH)) return { ok: false, reason: 'bad', msg: 'Unknown duration.' };
    unit = Math.floor(+unit || 0); qty = Math.floor(+qty || 0);
    if (unit < 1 || unit > MAX_UNIT[cur]) return { ok: false, reason: 'price', msg: 'Set a price of at least 1.' };
    if (qty < 1) return { ok: false, reason: 'qty', msg: 'Pick a quantity.' };
    const q = quote({ unit, qty, cur, durH });
    if ((p.gold || 0) < q.deposit) return { ok: false, reason: 'deposit', msg: `The listing deposit is ${q.deposit} Gold Tokens.`, quote: q };
    // take the goods
    let entry, undoHero = null;
    if (sel.kind === 'equipment' || (sel.entry && sel.entry.base)) {
      if (qty !== 1) return { ok: false, reason: 'qty', msg: 'Equipment is listed one piece at a time.' };
      const list = inventoryOf(p).equipment, index = list.findIndex((e) => e.uid === (sel.uid || sel.entry.uid));
      if (index < 0) return { ok: false, reason: 'gone', msg: 'That item is no longer in your bag.' };
      if (equippedMap(p).has(list[index].uid)) return { ok: false, reason: 'worn', msg: 'A hero is wearing that. Take it off first.' };
      entry = clone(list[index]);
      removeAt(null, p, 'equipment', index, 1);
    } else if (sel.kind === 'hero' || sel.entry.hero) {
      if (qty !== 1) return { ok: false, reason: 'qty', msg: 'Generals are listed one at a time.' };
      const why = heroSellReason(p, sel.heroId);
      if (why) return { ok: false, reason: 'bound', msg: why };
      const tr0 = traitsOfHero(p, sel.heroId);   // the general's own traits go with it (user 2026-11-07: buyers pick by the traits)
      undoHero = takeHero(p, sel.heroId);
      if (!undoHero) return { ok: false, reason: 'bound', msg: 'This general cannot be sold.' };
      entry = { hero: sel.entry.hero, traits: tr0 };
    } else if (sel.kind === 'pet' || sel.entry.pet) {
      const id = sel.entry.pet, n = Math.min(petFree(p, id), petCount(p, id) - petStart(id));
      if (qty > n) return { ok: false, reason: 'qty', msg: n > 0 ? `You can list ${n} spare cop${n === 1 ? 'y' : 'ies'}.` : 'Starter / worn pets cannot be sold.' };
      p.pets[id] -= qty;
      entry = { pet: id };
    } else {
      const have = countOf(p, sel.entry.id);
      if (qty > have) return { ok: false, reason: 'qty', msg: `You only have ${have}.` };
      removeId(null, p, sel.entry.id, qty);
      entry = { id: sel.entry.id, n: 1 };
    }
    spendGold(p, q.deposit);
    const key = keyOf(entry);
    const give = () => withoutNew(() => {   // undo (gives back what was taken: not NEW)
      if (entry.hero) { if (undoHero) undoHero(); }
      else if (entry.pet) p.pets[entry.pet] = (p.pets[entry.pet] || 0) + qty;
      else if (entry.base) storeEntry(p, entry);
      else storeEntry(p, { id: entry.id, n: qty });
      addGold(p, q.deposit);
    });
    this.persist();
    return when(this.backend.post(this.seller(p), { key, entry: entry.base ? Object.assign({}, entry, { uid: undefined, isNew: undefined }) : entry.hero ? { hero: entry.hero, heroId: sel.heroId, traits: entry.traits || null } : entry, qty, unit, cur, durH, deposit: q.deposit }, now), (r) => {
      if (!r || !r.ok) {
        give(); this.persist();
        const msg = r && r.reason === 'slots' ? `You already have ${MAX_LISTINGS} listings. Cancel one or wait.` : (r && r.msg) || 'The market refused that listing.';   // the server's own reason (2026-11-07)
        return { ok: false, reason: (r && r.reason) || 'bad', msg };
      }
      return { ok: true, listing: r.listing, quote: q };
    });
  }
  /** Take a listing off the market: the items come back (bag, or the mailbox when the bag is full). */
  cancel(p, listingId, now = Date.now()) {
    return when(this.backend.cancel(p.id, listingId, now), (r) => {
      if (!r.ok) return { ok: false, reason: r.reason, msg: r.reason === 'gone' ? 'That listing already sold or ended.' : 'Not your listing.' };
      return when(this.collect(p, now), (c) => ({ ok: true, listing: r.listing, depositLost: r.depositLost || 0, inMail: c.left > 0, collected: c }));
    });
  }
  /** Buy qty units of a listing: checks tokens + bag room, pays, then collects the item from the mailbox. */
  buy(p, listing, qty = 1, now = Date.now()) {
    if (!p || !listing) return { ok: false, reason: 'gone', msg: 'That listing is gone.' };
    if (listing.seller && listing.seller.id === p.id) return { ok: false, reason: 'own', msg: 'You cannot buy your own listing.' };
    qty = Math.max(1, Math.floor(+qty || 1));
    const total = listing.unit * qty, cur = listing.cur;
    if (this.balance(p, cur) < total) return { ok: false, reason: 'poor', msg: `Not enough ${cur === 'star' ? 'Star' : 'Gold'} Tokens: you need ${total - this.balance(p, cur)} more.` };
    if (listing.entry && listing.entry.hero && qty !== 1) return { ok: false, reason: 'qty', msg: 'One general at a time.' };
    if (this.roomFor(p, listing.entry, qty) < qty) return { ok: false, reason: 'full', msg: listing.entry.pet ? 'You cannot keep more copies of that pet.' : 'Your bag is full! Make some room first.' };
    return when(this.backend.buy(this.seller(p), listing.id, qty, now, { maxUnit: listing.unit }), (r) => {
      if (!r.ok) {
        const msg = r.reason === 'gone' ? 'Too late! Someone else bought it.' : r.reason === 'qty' ? `Only ${r.left} left now.` : r.reason === 'own' ? 'You cannot buy your own listing.' : r.reason === 'price' ? 'The price changed.' : 'That did not work.';
        return { ok: false, reason: r.reason, msg };
      }
      if (cur === 'star') spendStars(p, r.total); else spendGold(p, r.total);
      this.persist();
      return when(this.collect(p, now), (c) => Object.assign({ ok: true, collected: c }, r));
    });
  }
  /**
   * Collect the mailbox into the wallet / bag: sale proceeds (+ refunded deposits), returned and bought items.
   * Items that do not fit stay in the mailbox. -> {gold, star, items[{key, qty, note}], sales[mail], left}
   */
  collect(p, now = Date.now()) {
    return when(this.backend.mailbox(p.id, now), (box) => {
      const out = { gold: 0, star: 0, items: [], sales: [], left: 0, claims: [] };
      for (const m of box) {
        if (m.kind === 'sale') {
          if (m.cur === 'star') addStars(p, m.amount); else addGold(p, m.amount);
          if (m.deposit) addGold(p, m.deposit);
          out[m.cur] += m.amount; out.gold += m.deposit || 0;
          out.sales.push(m); out.claims.push({ id: m.id });
          continue;
        }
        const e = m.entry || {};
        let got = 0;
        if (e.hero) got = giveHero(p, e.hero, m.note, e.traits) ? 1 : 0;   // bought: a fresh Lv 1 general; cancelled / expired: the same general back
        else if (e.pet) { const room = Math.max(0, 99 - petCount(p, e.pet)); got = Math.min(room, m.qty); if (got) addPet(null, p, e.pet, got); }
        else if (e.base) got = storeEntry(p, clone(e)) > 0 ? 1 : 0;
        else got = storeEntry(p, { id: e.id, n: m.qty });
        if (got > 0) { out.items.push({ key: m.key, qty: got, note: m.note, entry: e }); out.claims.push({ id: m.id, qty: got }); }
        if (got < m.qty) out.left++;
      }
      if (!out.claims.length) return out;
      this.persist();
      return when(this.backend.claim(p.id, out.claims, now), () => out);
    });
  }
}

// ==================================================================== debug / screenshots (?mktdemo=1)
/**
 * Sample market life for the active adventurer (in-memory in tools; only with ?mktdemo=1 in a browser):
 * gives tokens + a few goods, lists 3 items, adds a second adventurer "Mika" whose listings show up in Browse,
 * Mika buys one of ours (-> our mailbox), and one of ours expires (-> our mailbox).
 */
/** (demo seeding never marks items NEW) */
export function seedMarketDemo(...a) { return withoutNew(() => seedMarketDemo_(...a)); }
function seedMarketDemo_(game, p, profilesApi, now = Date.now()) {
  const m = getMarket(game), b = m.backend;
  if (!p || !b.local) return;
  b.reset();
  b.sync(now);
  p.stats = p.stats || {}; p.stats.runs = Math.max(1, p.stats.runs || 0);
  p.gold = Math.max(p.gold || 0, 24800); p.stars = Math.max(p.stars || 0, 42);
  storeEntry(p, { id: 'herb', n: 40 }); storeEntry(p, { id: 'iron_ore', n: 25 }); storeEntry(p, { id: 'crystal_shard', n: 8 }); storeEntry(p, { id: 'exp_scroll', n: 3 });
  const r = makeRand(4242);
  storeEntry(p, rollEquipment(r, { base: 'ruby_ring_r' })   /* V10 fixed tiers */);
  storeEntry(p, rollEquipment(r, { base: 'feather_cape' }));
  const find = (pred) => m.sellables(p).find(pred);
  const t0 = now - 30 * HOUR;
  // ours: one that will expire, one Mika buys, two still active
  m.post(p, find((s) => s.key === 'crystal_shard'), { qty: 4, unit: 95, cur: 'gold', durH: 12 }, t0);
  const herb = m.post(p, find((s) => s.key === 'herb'), { qty: 20, unit: 13, cur: 'gold', durH: 48 }, now - 3 * HOUR);
  m.post(p, find((s) => s.kind === 'equipment' && s.entry.base === 'ruby_ring_r'), { qty: 1, unit: 4, cur: 'star', durH: 24 }, now - 2 * HOUR);
  m.post(p, find((s) => s.key === 'iron_ore'), { qty: 10, unit: 30, cur: 'gold', durH: 24 }, now - HOUR);
  // a second local adventurer with listings of their own
  if (profilesApi && profilesApi.createProfile && profilesApi.setActive) {
    const keep = p.id;
    const mika = profilesApi.list().find((x) => x.name === 'Mika') || profilesApi.createProfile('Mika', 'sora');
    if (mika) {
      mika.stats.runs = Math.max(1, mika.stats.runs || 0); mika.gold = Math.max(mika.gold || 0, 9000);
      storeEntry(mika, { id: 'gold_ore', n: 6 }); storeEntry(mika, rollEquipment(r, { base: 'red_cloak_r' })   /* V10: the Star Wand was removed */);
      m.post(mika, m.sellables(mika).find((s) => s.key === 'gold_ore'), { qty: 6, unit: 66, cur: 'gold', durH: 24 }, now - 5 * HOUR);
      m.post(mika, m.sellables(mika).find((s) => s.kind === 'equipment' && s.entry.base === 'red_cloak_r'), { qty: 1, unit: 9, cur: 'star', durH: 48 }, now - 4 * HOUR);
      if (herb && herb.ok) m.buy(mika, herb.listing, 8, now - 90 * 60 * 1000);
      profilesApi.setActive(keep);
    }
  }
  game.persist && game.persist();
}
export { keyInfo, keyKindLabel, entryName, STAR_VALUE, TRADER_BY_ID, PENNY, RARITY_ORDER };
