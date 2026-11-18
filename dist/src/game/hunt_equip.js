// WEARING THE HUNT GEAR (user 2026-10-29: "ไอเทมสวมใส่ผ้าเหลือง ... ทำเลย"): the Yellow Turban Set pieces and the Lv 1 basic pieces the
// adventurer owns (profile.huntBags.yt.gear {id: count}, game/qilin_hunt.js) can be worn by the generals. Worn pieces live in
// profile.heroes[id].huntEquip {slot: gearId}; a piece is worn by at most as many generals as copies owned. The worn pieces join the
// hero's build as plain stat items (profile.js heroBuild / battleSheet -> game/stats.js computeStats), the Yellow Turban SET bonus as
// one more item with % effects: 2 pieces HP +5 %, 4 pieces Damage +5 % (ATK and M.ATK), 6 pieces attack speed +8 %.
// Weapons fit one job (the DB row's Job, or the job hero's class); the other slots fit every job. Edited on the smith's Yellow
// Turban Set bench (scenes/qilincraft.js).
import { YT_GEAR, YT_BASIC } from '../data/yt_items.js';
import { EX_GEAR, exIcon } from '../data/exp_items.js';
import { ytIcon } from '../data/yt_items.js';   // Explore dungeon gear (green armour, monkey jewellery): worn from the same bag
import { HEROES as DB } from '../data/heroes_db.js';
import { DB_ROW } from '../mtw/db_battle.js';
import { HEROES } from '../data/heroes.js';
import { hbItem } from './hunt_book.js';   // the Hunt Book's permanent buffs travel as one more build item
import { itemOptions } from '../data/items.js';   // Blacksmith random options on every copy (2026-11-01)

/** Icon of any wearable set piece (Yellow Turban / basic: items/yt, Explore dungeon + bandit gear: items/ex). */
export const huntIcon = (id) => (EX_GEAR[id] ? exIcon(id) : ytIcon(id));
export const HUNT_SLOTS = ['weapon', 'armor', 'cloak', 'ring', 'accessory', 'gem'];
const CLASS_JOB = { swordman: 'SW', spearman: 'SP', archer: 'AC', thief: 'AS', mage: 'AD', acolyte: 'AD', shieldman: 'SH', merchant: 'MC', bomber: 'BM', gunner: 'GU' };
/** A wearable hunt piece: {id, name, th, slot, job, stats, set?} or null. */
export function huntPiece(id) {
  const g = YT_GEAR[id]; if (g) return Object.assign({ set: 'yt' }, g);
  if (EX_GEAR[id]) return Object.assign({}, EX_GEAR[id]);   // set 'zombie' | 'monkey'
  return YT_BASIC[id] || null;
}
const SET_TH = { yt: 'ชุดผ้าเหลือง', zombie: 'ชุดเหมืองซอมบี้', monkey: 'ชุดถ้ำน้ำตก', panda: 'ชุดปรมาจารย์แพนด้า', tiger: 'ชุดพยัคฆ์', relic: 'ไอเทมพิเศษ' };
/** What kind of piece it is, for the item cards. */
export const huntKindTh = (g) => (g && g.set ? SET_TH[g.set] || 'ชุดพิเศษ' : 'ของพื้นฐาน');
/** The pieces that glow gold in the lists: a Yellow Turban set piece or a Hunt Book relic. */
export const huntGlows = (g) => !!g && (g.set === 'yt' || g.set === 'relic');
/** The job code (SW, SP, ...) of a general. */
export function heroJob(heroId) {
  const no = DB_ROW[heroId], row = no && DB[no];
  if (row && row.Job) return row.Job;
  const h = HEROES[heroId]; return (h && CLASS_JOB[h.class]) || null;
}
/** Can this general wear the piece? -> {ok, msg} */
export function canWearHunt(heroId, id) {
  const g = huntPiece(id); if (!g) return { ok: false, msg: 'ใส่ไม่ได้' };
  if (Array.isArray(g.jobs) ? !g.jobs.includes(heroJob(heroId)) : g.job && g.job !== 'ALL' && g.job !== heroJob(heroId)) return { ok: false, msg: g.slot === 'armor' ? 'เกราะนี้ไม่ใช่ของอาชีพนี้' : 'อาวุธนี้ไม่ใช่ของอาชีพนี้' };
  return { ok: true };
}
const bagOf = (p) => (p && p.huntBags && p.huntBags.yt) || { gear: {} };
const wornOf = (p, heroId) => { const h = p && p.heroes && p.heroes[heroId]; if (!h) return {}; if (!h.huntEquip || typeof h.huntEquip !== 'object') h.huntEquip = {}; return h.huntEquip; };
/** How many copies of a piece are worn right now (all generals). */
export function wornCount(p, id) { let n = 0; for (const hid in (p && p.heroes) || {}) { const e = p.heroes[hid].huntEquip; if (e) for (const s in e) if (e[s] === id) n++; } return n; }
/** Copies of a piece not worn by anybody. */
export function freeCount(p, id) { return Math.max(0, ((bagOf(p).gear || {})[id] || 0) - wornCount(p, id)); }
/** Who wears it (hero ids). */
export function wearers(p, id) { const out = []; for (const hid in (p && p.heroes) || {}) { const e = p.heroes[hid].huntEquip; if (e && Object.values(e).includes(id)) out.push(hid); } return out; }
/** Every owned COPY of a piece on its own (user 2026-10-29: "ไอเทมสวมใส่ มันต้องแยกชิ้น มันจะซ้อนกันไม่ได้"): [{id, k, by}],
 *  by = the general wearing that copy (the worn copies come first), null = free; j = its place among the free copies (freeOptsOf, wearHunt). */
export function huntCopies(p, id) {
  const n = (bagOf(p).gear || {})[id] || 0, ws = wearers(p, id);
  return Array.from({ length: n }, (_, k) => ({ id, k, by: ws[k] || null, j: ws[k] ? null : k - ws.length }));
}
/** Move a worn copy from one general to another: that very copy, with its +level and options (user 2026-11-09: "จะได้เลือกใส่ถูก"). -> {ok, msg} */
export function moveHunt(p, fromId, toId, id) {
  const g = huntPiece(id), c = canWearHunt(toId, id);
  if (!c.ok) return c;
  if (!fromId || wornOf(p, fromId)[g.slot] !== id) return wearHunt(p, toId, id);
  const S = g.slot, Et = wornOf(p, toId), both = Et[S] === id;
  if (Et[S] && !both) plusOff(p, toId, S, Et[S]);   // what the new wearer had goes back to the free copies
  const hold = (h) => ({ n: plusOf(p, h)[S], o: optsOf(p, h)[S] }), put = (h, v) => { if (v.n) plusOf(p, h)[S] = v.n; else delete plusOf(p, h)[S]; if (v.o) optsOf(p, h)[S] = v.o; else delete optsOf(p, h)[S]; };
  const a = hold(fromId), b = both ? hold(toId) : { n: 0, o: null };
  put(toId, a); put(fromId, b);   // both wear this piece: they trade copies
  if (!both) delete wornOf(p, fromId)[S];
  Et[S] = id; return { ok: true };
}
/** Put a piece on a general (replaces what sat in that slot). j = which free copy (default: the best one); with j, a general already wearing this piece trades copies. -> {ok, msg} */
export function wearHunt(p, heroId, id, j = null) {
  const g = huntPiece(id), c = canWearHunt(heroId, id);
  if (!c.ok) return c;
  const E = wornOf(p, heroId);
  if (E[g.slot] === id) { if (j != null) tradeFree(p, heroId, g.slot, id, j); return { ok: true }; }
  if (freeCount(p, id) <= 0) return { ok: false, msg: 'ไม่มีชิ้นว่าง (มีคนใส่อยู่ครบแล้ว)' };
  if (E[g.slot]) plusOff(p, heroId, g.slot, E[g.slot]);   // the piece it replaces goes back with its +level
  freePlusOf(p, id); plusOn(p, heroId, id, j || 0);
  E[g.slot] = id; return { ok: true };
}
/** The worn copy and free copy j of the same piece change places. */
function tradeFree(p, heroId, slot, id, j) {
  const L = freePlusOf(p, id), O = bagOf(p).freeOpts[id] || [];
  if (!(j >= 0 && j < L.length)) return;
  const P = plusOf(p, heroId), W = optsOf(p, heroId), n = Math.max(0, Math.floor(+P[slot] || 0)), o = cleanOpts(W[slot]) || [];
  if (L[j]) P[slot] = L[j]; else delete P[slot];
  if (O[j] && O[j].length) W[slot] = O[j]; else delete W[slot];
  L[j] = n; O[j] = o; bagOf(p).freeOpts[id] = O;
  freePlusOf(p, id);
}
export function takeOffHunt(p, heroId, slot) { const E = wornOf(p, heroId), id = E[slot]; delete E[slot]; plusOff(p, heroId, slot, id); }
/** The worn pieces of a general (a piece the bag no longer holds just does not count; nothing is removed here). */
export function huntWorn(p, heroId) {
  const E = wornOf(p, heroId), out = [];
  for (const s of HUNT_SLOTS) { const id = E[s]; if (!id) continue; const g = huntPiece(id); if (!g || !((bagOf(p).gear || {})[id] > 0) || !canWearHunt(heroId, id).ok) continue; out.push(g); }   // never taken off by itself (user 2026-10-29: "มันถอดของเองได้หรอ") - only the player takes gear off
  return out;
}
/** Yellow Turban Set pieces worn -> the set bonus effects (stats.js computeStats item effects). */
export function setBonusOf(pieces) {
  const n = new Set(pieces.filter((g) => g.set === 'yt').map((g) => g.id)).size, ef = [];
  if (n >= 2) ef.push({ type: 'pct', stat: 'hp', v: 5 });
  if (n >= 4) ef.push({ type: 'pct', stat: 'atk', v: 5 }, { type: 'pct', stat: 'matk', v: 5 });
  const pd = new Set(pieces.filter((g) => g.set === 'panda').map((g) => g.id)).size;   // Panda Master set: 2 = HP +5 %; 4 and 6 heal in the fight (game/panda_event.js pandaSetTick)
  if (pd >= 2) ef.push({ type: 'pct', stat: 'hp', v: 5 });
  const tg = new Set(pieces.filter((g) => g.set === 'tiger').map((g) => g.id)).size;   // Tiger King set (data/exp_items.js)
  if (tg >= 2) ef.push({ type: 'pct', stat: 'hp', v: 5 });
  if (tg >= 4) ef.push({ type: 'pct', stat: 'atk', v: 5 }, { type: 'pct', stat: 'matk', v: 5 });
  const m = new Set(pieces.filter((g) => g.set === 'monkey').map((g) => g.id)).size;   // Waterfall Cave jewellery (data/exp_items.js EX_SET_BONUS)
  return { n, m, effects: ef, aspd: (n >= 6 ? 0.08 : 0) + (m >= 3 ? 0.06 : 0) + (tg >= 5 ? 0.06 : 0), crit: m >= 2 ? 0.03 : 0 };   // crit: flat +3 % (0.03, like the gear stats)
}
/** The build items of the worn hunt gear (+ the set bonus item): plain stat items computeStats reads. */
export function huntItems(p, heroId) {
  const W = huntWorn(p, heroId), book = hbItem(p); if (!W.length) return book ? [book] : [];
  const items = W.map((g) => { const n = wornPlus(p, heroId, g.slot), o = wornOpts(p, heroId, g.slot, g.id); return Object.assign({ base: 'hunt:' + g.id, slot: g.slot, rarity: g.set ? 'rare' : 'common', stats: Object.assign({}, g.stats), hunt: true }, g.sheetStats ? { sheetStats: Object.assign({}, g.sheetStats) } : null, n ? { plus: n } : null, o ? { opts: o.map((x) => (x ? { k: x.k, v: x.v } : null)) } : null); });   // opts: the copy's Blacksmith options   // +N: stats.js applies it (forgedStats), like the old gear
  const B = setBonusOf(W);
  if (B.effects.length || B.aspd || B.crit) items.push({ base: 'hunt:set_yt', slot: 'set', rarity: 'rare', stats: Object.assign(B.aspd ? { aspd: B.aspd } : {}, B.crit ? { crit: B.crit } : {}), effects: B.effects, hunt: true });
  if (book) items.push(book);
  return items;
}

// ------------------------------------------------------------------ +N UPGRADES (user 2026-10-30: "ในหน้า blacksmith ทำไมไอเทมของพวกผ้าเหลืองถึงยังเอามาตีบวกอัพเกรดไม่ได้ เอามาใส่เลย")
// Every copy keeps its own +level: a WORN copy on the general (profile.heroes[id].huntPlus {slot: n}), the FREE copies in the bag
// (huntBags.yt.freePlus {id: [n, n, ...]}, one entry per free copy, kept in step with freeCount). Wearing takes the best free copy,
// taking off puts it back. Bruno's forge upgrades free copies only (worn gear never enters the forge), with the same rates / ores as
// the old gear (game/forge.js). A +N piece adds ENHANCE_FLAT x N (data/items.js enhanceStats).
// RANDOM OPTIONS PER COPY (2026-11-01, the Blacksmith Options tab): every copy also has its own 3 options (data/items.js OPTION_POOLS),
// stored next to its +level: free copies huntBags.yt.freeOpts {id: [opts, ...]} (same order as freePlus), a worn copy
// profile.heroes[id].huntOpts {slot: opts}. A copy without options yet (a new drop / craft / box, or an old save) rolls them ONCE, seeded
// (piece id + the bag's roll counter, or hero + slot + piece for a worn copy) and saved, so the roll never changes by itself.
// NO OPTIONS AT THE START (user 2026-11-06: "แหวนยังไม่ได้สุ่มออปชันแล้ว ออปชันมาจากไหน" -> "เริ่มไม่มีออปชัน"): a new copy has none until the Blacksmith rolls them
// (game/forge.js rerollOptions); options a copy already has stay.
const newOpts = () => [];
const cleanOpts = (o) => (Array.isArray(o) ? itemOptions({ opts: o }) : null);
export function freePlusOf(p, id) {
  const bag = bagOf(p); if (!bag.freePlus || typeof bag.freePlus !== 'object') bag.freePlus = {};
  if (!bag.freeOpts || typeof bag.freeOpts !== 'object') bag.freeOpts = {};
  const L0 = Array.isArray(bag.freePlus[id]) ? bag.freePlus[id].map((n) => Math.max(0, Math.floor(+n || 0))) : [];
  // options only for the copies freePlus lists: options past that (left behind when the last copy went, or written by hand) never pass to a NEW copy
  const O0 = Array.isArray(bag.freeOpts[id]) ? bag.freeOpts[id].slice(0, L0.length) : [];
  const want = freeCount(p, id);
  while (L0.length < want) L0.push(0);
  let pairs = L0.map((n, i) => [n, cleanOpts(O0[i])]);
  pairs.sort((a, b) => b[0] - a[0]);   // stable: equal levels keep their order (and their options)
  if (pairs.length > want) pairs = pairs.slice(0, want);   // a copy that left the bag (crafting / selling): the lowest levels go first
  for (const q of pairs) if (!q[1] || !q[1].length) q[1] = newOpts(bag, id);
  const L = pairs.map((q) => q[0]);
  bag.freePlus[id] = L; bag.freeOpts[id] = pairs.map((q) => q[1]);
  return L;
}
/** Options of free copy j of a piece (rolled on first look). */
export function freeOptsOf(p, id, j) { freePlusOf(p, id); const O = bagOf(p).freeOpts[id] || []; return O[j] || null; }
const optsOf = (p, heroId) => { const h = p && p.heroes && p.heroes[heroId]; if (!h) return {}; if (!h.huntOpts || typeof h.huntOpts !== 'object') h.huntOpts = {}; return h.huntOpts; };
/** Options of the copy a general wears in a slot (an old save's worn copy rolls once, seeded by hero + slot + piece). */
export function wornOpts(p, heroId, slot, id) {
  const O = optsOf(p, heroId), cur = cleanOpts(O[slot]);
  if (cur && cur.length) { O[slot] = cur; return cur; }
  if (!id) return null;
  O[slot] = []; return O[slot];   // no options until the Blacksmith rolls them (see newOpts)
}
const plusOf = (p, heroId) => { const h = p && p.heroes && p.heroes[heroId]; if (!h) return {}; if (!h.huntPlus || typeof h.huntPlus !== 'object') h.huntPlus = {}; return h.huntPlus; };
/** +level of the copy a general wears in a slot. */
export function wornPlus(p, heroId, slot) { return Math.max(0, Math.floor(+plusOf(p, heroId)[slot] || 0)); }
/** Called right before a copy goes ON (free copy j; 0 = the best one). */
export function plusOn(p, heroId, id, j = 0) {
  const g = huntPiece(id); if (!g) return;
  const L = freePlusOf(p, id), O = bagOf(p).freeOpts[id] || [], at = j > 0 && j < L.length ? j : 0;
  plusOf(p, heroId)[g.slot] = L.length ? L.splice(at, 1)[0] : 0; bagOf(p).freePlus[id] = L;
  const o = O.length ? O.splice(at, 1)[0] : null; bagOf(p).freeOpts[id] = O;
  if (o) optsOf(p, heroId)[g.slot] = o; else delete optsOf(p, heroId)[g.slot];   // the copy's options go on with it
}
/** Called right after a copy comes OFF (its level goes back to the free copies). */
export function plusOff(p, heroId, slot, id) {
  const P = plusOf(p, heroId), n = Math.max(0, Math.floor(+P[slot] || 0)); delete P[slot];
  const o = id ? wornOpts(p, heroId, slot, id) : null; delete optsOf(p, heroId)[slot];
  if (!id) return;
  const bag = bagOf(p); if (!bag.freePlus) bag.freePlus = {};
  // line the free lists up WITHOUT the returning copy first (it is already back in freeCount), then add it as one pair
  const L = Array.isArray(bag.freePlus[id]) ? bag.freePlus[id] : []; L.push(n); bag.freePlus[id] = L;
  if (!bag.freeOpts) bag.freeOpts = {};
  const O = Array.isArray(bag.freeOpts[id]) ? bag.freeOpts[id] : [];
  while (O.length < L.length - 1) O.push(null);
  O.length = L.length - 1; O.push(o); bag.freeOpts[id] = O;
  freePlusOf(p, id);
}
/** The free copies of every owned piece as forge entries: [{uid: 'hunt:<id>:<j>', base: id, slot, rarity, stats, plus, hunt, name, icon}]. */
export function huntForgeEntries(p, iconOf) {
  const own = (bagOf(p).gear) || {}, out = [];
  for (const id of Object.keys(own)) {
    const g = huntPiece(id); if (!g) continue;
    freePlusOf(p, id).forEach((n, j) => out.push(huntEntry(id, j, n, iconOf, freeOptsOf(p, id, j))));
  }
  return out;
}
export function huntEntry(id, j, n, iconOf, opts = null) {
  const g = huntPiece(id);
  return Object.assign({ uid: `hunt:${id}:${j}`, base: 'hunt:' + id, huntId: id, huntIdx: j, slot: g.slot, rarity: g.set ? 'rare' : 'common', stats: Object.assign({}, g.stats), plus: n, hunt: true, name: g.th || g.name || id, icon: iconOf ? iconOf(id) : null },
    opts ? { opts: opts.map((o) => (o ? { k: o.k, v: o.v } : null)) } : null);
}
// FUSION (user 2026-11-06: "ให้หลอมเป็นชิ้นใหม่ได้พอ"): Bruno's Fusion tab melts 3 FREE copies into 1 new free copy of a random piece.
// The pool = the pieces a player normally gets: the Lv 1 basic gear (Common) + the Yellow Turban Set, the Explore dungeon gear and the
// bandit drops (Rare). Never the Hunt Book relics (boss drop only) or the timed-event sets (panda / tiger: their events are closed).
export const FUSION_NO_SETS = ['relic', 'panda', 'tiger'];
/** Rarity of a hunt piece in the forge (the same rule as huntEntry). */
export const huntRarity = (id) => { const g = huntPiece(id); return g && g.set ? 'rare' : 'common'; };
/** The fusion pool of one rarity ('common' | 'rare'), or of every rarity (null). */
export function huntFusionPool(rarity = null) {
  const ids = Object.keys(YT_BASIC).concat(Object.keys(YT_GEAR), Object.keys(EX_GEAR).filter((id) => !FUSION_NO_SETS.includes(EX_GEAR[id].set)));
  return [...new Set(ids)].filter((id) => huntPiece(id) && (!rarity || huntRarity(id) === rarity));
}
/** One more FREE copy of a piece in the wearable bag, at +0 with no options. -> its forge uid 'hunt:<id>:<j>' */
export function huntAddFree(p, id) {
  if (!p.huntBags || typeof p.huntBags !== 'object') p.huntBags = {};
  const bag = p.huntBags.yt && typeof p.huntBags.yt === 'object' ? p.huntBags.yt : (p.huntBags.yt = {});
  if (!bag.gear || typeof bag.gear !== 'object') bag.gear = {};
  freePlusOf(p, id);   // line the lists up first, so the new copy cannot pick up a stale +level or options
  bag.gear[id] = (bag.gear[id] || 0) + 1;
  bag.freePlus[id].push(0); bag.freeOpts[id].push([]);
  const L = freePlusOf(p, id);   // stable sort: the new +0 copy is the last one
  return `hunt:${id}:${L.length - 1}`;
}
/** The copies the generals WEAR as forge entries (Options tab only: uid 'huntw:<heroId>:<slot>'; their options can be rerolled while worn). */
export function huntWornEntries(p, iconOf) {
  const out = [];
  for (const hid in (p && p.heroes) || {}) for (const g of huntWorn(p, hid)) out.push(huntWornEntry(p, hid, g.slot, iconOf));
  return out.filter(Boolean);
}
export function huntWornEntry(p, heroId, slot, iconOf) {
  const id = wornOf(p, heroId)[slot], g = id && huntPiece(id);
  if (!g || !huntWorn(p, heroId).some((x) => x.slot === slot)) return null;
  return Object.assign(huntEntry(id, 0, wornPlus(p, heroId, slot), iconOf, wornOpts(p, heroId, slot, id)), { uid: `huntw:${heroId}:${slot}`, wornBy: heroId });
}
/** Options-tab result on a copy (free 'hunt:<id>:<j>' or worn 'huntw:<heroId>:<slot>'): store its new options. */
export function huntOptsSet(p, uid, opts) {
  const a = String(uid).split(':'), o = (opts || []).map((x) => (x ? { k: x.k, v: x.v } : null));
  if (a[0] === 'huntw') { optsOf(p, a[1])[a[2]] = o; return; }
  freePlusOf(p, a[1]); const O = bagOf(p).freeOpts[a[1]] || []; if (+a[2] < O.length) O[+a[2]] = o; bagOf(p).freeOpts[a[1]] = O;
}
/** Forge result on a free copy: success -> level n, destroyed -> the copy is gone from the bag. */
export function huntForgeSet(p, uid, level) {
  const [, id, j] = String(uid).split(':'); const L = freePlusOf(p, id), k = +j;
  if (level == null) {   // destroyed
    const bag = bagOf(p); bag.gear[id] = Math.max(0, (bag.gear[id] || 0) - 1); L.splice(k, 1); bag.freePlus[id] = L;
    const O = bag.freeOpts && bag.freeOpts[id]; if (Array.isArray(O)) O.splice(k, 1);   // its options leave with it
    freePlusOf(p, id);
  } else { L[k] = level; bagOf(p).freePlus[id] = L; }
}
