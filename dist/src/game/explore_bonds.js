// EXPLORE v2 — Bonds with the NPC cast (docs/ARCH.md §21). Pure + Node-safe. State lives in profile.expedition.bonds:
//   bonds[npcId] = {met, pts 0-100, metAt, q (current quest index, 3 = all done), qBase (counter when it started),
//                   qDone[], talkDay, giftDay, gifts, lines[] (recent chat), recruited, recruitedAt,
//                   qGive {itemId: n} (V9: what was handed over for the current fetch favour), frac (V9: point carry)}
// Points: first meeting / meeting again / an encounter answer they like / daily talk / gifts of liked materials /
// quests (data/explore_npcs.js BOND_GAIN). At 100 % the NPC can be invited to live in the camp: it wanders there
// (scenes/hub_expedition.js) and its perk applies to new trips (perksOf, snapshotted by game/expedition.js).
// V8 hero NPCs (data/explore_heroes.js): a `gate` freezes the bond until tale battles are won (Rook: the ambush,
// Morgash: 3 duels; gateOf); the invite also needs their Hero Tale finished and UNLOCKS the hero (profile.unlockedHeroes)
// instead of moving a wanderer into the camp (they become real camp heroes: scenes/hub.js lists unlocked heroes).
// V9 (docs/STORY_V9.md §11c): the NPCs of Explore Volumes 2-4 use a harder BOND_CURVE (record `bondCurve`, default
// 'v1' = Vol 1 townsfolk + V8 heroes, unchanged): `gain` scales meet / liked / talk / gift / story points (fractions carry
// over in b.frac), gifts cost `giftCost` liked items, favours give `quest` points, and `caps` hold the bond at 40 % until
// favour 1 is done, 70 % until favour 2, below 100 % until favour 3 (bondCap). A `loved` gift = ONE item for LOVED_GAIN
// points (giveLoved; one of the daily gifts). Favours: 'fetch' {items: [[id, n], ...]} with partial hand-ins (giveFetch,
// remembered in b.qGive), 'explore' / 'win' with a count `n`; the 'library' camp perk trims fetch needs by 10 %.
import { EXPLORE_NPCS } from '../data/config.js';   // Explore NPCs off (2026-10-30)
import {
  NPC_ROSTER, NPC_ORDER, NPC_ORDER_ALL, BOND_TIERS, BOND_GAIN, GIFT_COST, GIFTS_PER_DAY, TRADE_IN, PERKS, BOND_CURVE, LOVED_GAIN,
} from '../data/explore_npcs.js';
import { ARC_BY_ID } from '../data/explore_heroes.js';
import { LOCATIONS, ALL_LOCATION_ORDER, volOf } from '../data/expeditions.js';
import { MATERIALS, materialRarity } from '../data/items.js';
import { storeEntry, addGold } from './profile.js';
import { countOf, removeId } from './inventory.js';
import { dayKey } from '../data/shop.js';
import { withoutNew } from './newitems.js';   // demo seeding is never NEW
import { questEvent } from './quest_events.js';   // camp UI v2.1 daily / weekly quest progress
import { addMail, MAIL_FROM_CAMP, MAIL_TEXT } from './mail.js';   // favour rewards that do not fit wait in the Mailbox

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const persist = (game) => { if (game && game.persist) game.persist(); };

export function blankBond() { return { met: false, pts: 0, metAt: 0, q: 0, qBase: 0, qDone: [], talkDay: '', giftDay: '', gifts: 0, lines: [], recruited: false, recruitedAt: 0, qGive: {}, frac: 0 }; }
/** Repair profile.expedition.bonds (called from expOf). Every bondable NPC is kept (the V9 cast too, even while
 *  V9_BONDS hides them from the Bonds list), so story meetings / hand-ins are never lost. */
export function fixBonds(e) {
  const src = e.bonds && typeof e.bonds === 'object' ? e.bonds : {};
  const out = {};
  for (const id of NPC_ORDER_ALL) {
    const b = Object.assign(blankBond(), src[id] && typeof src[id] === 'object' ? src[id] : {});
    b.pts = clamp(Math.floor(+b.pts || 0), 0, 100);
    b.q = clamp(Math.floor(+b.q || 0), 0, NPC_ROSTER[id].quests.length);
    b.qBase = Math.max(0, Math.floor(+b.qBase || 0));
    b.qDone = Array.isArray(b.qDone) ? b.qDone.filter((x) => typeof x === 'string') : [];
    b.lines = Array.isArray(b.lines) ? b.lines.filter((x) => typeof x === 'string').slice(-3) : [];
    b.met = !!b.met; b.recruited = !!b.recruited && b.met;
    const g = b.qGive && typeof b.qGive === 'object' && !Array.isArray(b.qGive) ? b.qGive : {};
    b.qGive = {};
    for (const k in g) { const n = Math.floor(+g[k] || 0); if (n > 0) b.qGive[k] = n; }
    b.frac = clamp(+b.frac || 0, 0, 0.999);
    out[id] = b;
  }
  e.bonds = out;
  if (!e.visits || typeof e.visits !== 'object') e.visits = {};
  if (!e.wins || typeof e.wins !== 'object') e.wins = {};
  return out;
}
const E = (p) => p.expedition;
export function bondOf(p, id) {
  const e = E(p); if (!e.bonds) fixBonds(e);
  const b = e.bonds[id] || (e.bonds[id] = blankBond());
  if (!b.met && expTownsfolk(p).includes(id)) { b.met = true; b.recruited = true; }   // MTW story townsfolk: met in the Explore story = met + living in the camp
  return b;
}
export function tierOf(pts) { let t = BOND_TIERS[0]; for (const x of BOND_TIERS) if (pts >= x.min) t = x; return t; }
export function hearts(pts) { return Math.floor(clamp(pts, 0, 100) / 20); }
export function metCount(p) { return NPC_ORDER.filter((id) => bondOf(p, id).met).length; }

// ------------------------------------------------------------------ V9: bond curve, caps, loved gifts
/** The bond curve of an NPC (data/explore_npcs.js BOND_CURVE; 'v1' for the Vol 1 townsfolk and the V8 heroes). */
export function curveOf(id) { const N = NPC_ROSTER[id]; return (N && BOND_CURVE[N.bondCurve]) || BOND_CURVE.v1; }
/** Liked materials one gift costs for this NPC (3 for Vol 1 / V8, 5-8 for the V9 cast). */
export function giftCostOf(id) { const C = curveOf(id); return C.giftCost || GIFT_COST; }
/** Points of an action for this NPC: BOND_GAIN[kind] x the curve's gain (may be fractional; addBond carries it). */
export function gainOf(id, kind) { return (BOND_GAIN[kind] || 0) * (curveOf(id).gain || 1); }
/** V9: the padlock line on a capped bond (static English source for the Thai dictionary). */
export const CAP_TEXT = 'Help them with a favour to grow closer.';
/**
 * V9: the favour lock on a bond (the padlock on the hearts bar) or null (no lock: Vol 1 / V8 NPCs, or all favours done).
 * -> {max (highest % for now), need (favours needed to lift it), done (favours done), text}
 * caps [[40, 1], [70, 2], [100, 3]]: max 40 % until favour 1, 70 % until favour 2, 99 % until favour 3 (100 % needs it).
 */
export function bondCap(p, id) {
  const C = curveOf(id), N = NPC_ROSTER[id];
  if (!C.caps || !N) return null;
  const done = bondOf(p, id).q;
  for (const [max, need] of C.caps) {
    if (done < need) return { max: max >= 100 ? 99 : max, need, done, text: CAP_TEXT };
  }
  return null;
}

/** V8: the bond gate of a hero NPC that is still closed: {have, need, text, arc} (null = open / no gate). */
export function gateOf(p, id) {
  const N = NPC_ROSTER[id], g = N && N.gate;
  if (!g) return null;
  const st = p && p.expedition && p.expedition.arcs && p.expedition.arcs[g.arc];
  const have = g.won.filter((w) => st && st.won && st.won[w]).length;
  return have >= g.won.length ? null : { have, need: g.won.length, text: g.text, arc: g.arc };
}
/** V8: a hero NPC's Hero Tale reached its epilogue (needed for the invite). Townsfolk: always true. */
export function taleDone(p, id) {
  const N = NPC_ROSTER[id], a = N && N.arc && ARC_BY_ID[N.arc];
  if (!a) return true;
  const st = p && p.expedition && p.expedition.arcs && p.expedition.arcs[a.id];
  return !!st && st.step >= a.steps.length - 1;
}
/** Raise a bond (capped at 100, V9: at the favour cap). n may be fractional (V9 gains): the fraction carries over in
 *  b.frac. -> whole points actually gained. */
export function addBond(p, id, n) {
  const b = bondOf(p, id);
  if (!b.met || gateOf(p, id)) return 0;   // V8: a closed gate freezes the bond
  const before = b.pts, cap = bondCap(p, id);
  const max = Math.max(before, cap ? cap.max : 100);
  const raw = before + (+b.frac || 0) + (+n || 0);
  const whole = Math.floor(raw + 1e-9);
  if (whole >= max) { b.pts = clamp(max, 0, 100); b.frac = 0; }
  else { b.pts = clamp(whole, 0, 100); b.frac = Math.round(clamp(raw - whole, 0, 0.999) * 1000) / 1000; }
  return b.pts - before;
}
/** Counter a quest watches: trips home from loc (explore) or fights won there (win). */
function counter(p, q) {
  const e = E(p);
  if (!q) return 0;
  if (q.type === 'explore') return (e.visits && e.visits[q.loc]) || 0;
  if (q.type === 'win') return (e.wins && e.wins[q.loc]) || 0;
  return 0;
}
/** Meet an NPC (trip encounter or story scene). opts {choice (encounter answer), story}. -> {first, gained} */
export function meetNpc(p, id, opts = {}) {
  if (!EXPLORE_NPCS) return { met: false, pts: 0, gain: 0, first: false };
  const N = NPC_ROSTER[id];
  if (!N || N.noBond) return { first: false, gained: 0 };
  const b = bondOf(p, id), first = !b.met;
  if (first) { b.met = true; b.metAt = opts.now || Date.now(); b.q = 0; b.qBase = counter(p, N.quests[0]); b.qGive = {}; }
  let n = first ? BOND_GAIN.firstMeet : opts.story ? BOND_GAIN.story : BOND_GAIN.meet;
  if (opts.choice != null && opts.choice === N.likesChoice) n += BOND_GAIN.liked;
  return { first, gained: addBond(p, id, n * (curveOf(id).gain || 1)), liked: opts.choice != null && opts.choice === N.likesChoice };
}

/** Talk: a line that fits the bond level (+ points once per local day). -> {line, gained, capped} */
export function talkNpc(game, p, id, now = Date.now(), rand = Math.random) {
  const N = NPC_ROSTER[id], b = bondOf(p, id);
  if (!N || !b.met) return { line: null, gained: 0 };
  if (gateOf(p, id) && N.gateTalk) {   // V8: still hostile (Rook / Morgash) - no points until the gate opens
    const pool = N.gateTalk.filter((l) => l !== b.lines[b.lines.length - 1]);
    const line = pool[Math.floor(rand() * pool.length) % pool.length] || N.gateTalk[0];
    b.lines.push(line); if (b.lines.length > 3) b.lines.shift();
    persist(game);
    return { line, gained: 0, gated: true };
  }
  const tier = b.pts >= 80 ? 3 : b.pts >= 50 ? 2 : b.pts >= 25 ? 1 : 0;
  const pool = N.talk[tier].filter((l) => l !== b.lines[b.lines.length - 1]);
  const line = pool[Math.floor(rand() * pool.length) % pool.length] || N.talk[tier][0];
  b.lines.push(line); if (b.lines.length > 3) b.lines.shift();
  let gained = 0;
  const day = dayKey(now);
  if (b.talkDay !== day) { b.talkDay = day; gained = addBond(p, id, gainOf(id, 'talk')); questEvent(p, 'talk', 1, now); }
  persist(game);
  const cap = bondCap(p, id);
  return { line, gained, capped: !!(cap && b.pts >= cap.max) };
}
/** Which liked material a gift uses (the one you have most of) + how many gifts are left today.
 *  V9: cost = the curve's giftCost; gain = points of one gift; loved {id, have, gain, ok} = the loved-gift option (or
 *  null); cap = bondCap (gifts stop at the favour cap: capped). */
export function giftInfo(p, id, now = Date.now()) {
  const N = NPC_ROSTER[id], b = bondOf(p, id), cost = giftCostOf(id);
  const items = N.likes.map((m) => ({ id: m, have: countOf(p, m) })).sort((x, y) => y.have - x.have);
  const left = b.giftDay === dayKey(now) ? Math.max(0, GIFTS_PER_DAY - b.gifts) : GIFTS_PER_DAY;
  const best = items[0] || { id: null, have: 0 };
  const cap = bondCap(p, id), capped = !!(cap && b.pts >= cap.max);
  const open = b.met && b.pts < 100 && left > 0 && !gateOf(p, id) && !capped;
  const loved = N.loved ? { id: N.loved, have: countOf(p, N.loved), gain: LOVED_GAIN, ok: open && countOf(p, N.loved) >= 1 } : null;
  return { items, item: best.id, have: best.have, cost, left, gain: gainOf(id, 'gift'), loved, cap, capped, ok: open && best.have >= cost };
}
export function giveGift(game, p, id, itemId = null, now = Date.now()) {
  const N = NPC_ROSTER[id], b = bondOf(p, id), gi = giftInfo(p, id, now), cost = gi.cost;
  if (itemId && N.loved === itemId && !N.likes.includes(itemId)) return giveLoved(game, p, id, now);   // V9: a loved item
  const item = itemId && N.likes.includes(itemId) ? itemId : gi.item;
  if (!b.met) return { ok: false, msg: 'You have not met them yet.' };
  if (gateOf(p, id)) return { ok: false, msg: gateOf(p, id).text };
  if (b.pts >= 100) return { ok: false, msg: 'They already love you!' };
  if (gi.capped) return { ok: false, msg: gi.cap.text, capped: true };
  if (gi.left <= 0) return { ok: false, msg: 'That is enough gifts for today.' };
  if (countOf(p, item) < cost) return { ok: false, msg: `A gift needs ${cost} of something they like.` };
  removeId(null, p, item, cost);
  const day = dayKey(now);
  if (b.giftDay !== day) { b.giftDay = day; b.gifts = 0; }
  b.gifts += 1;
  const gained = addBond(p, id, gainOf(id, 'gift'));
  questEvent(p, 'gift', 1, now);
  persist(game);
  return { ok: true, item, n: cost, gained };
}
/** V9: give ONE loved item (data NPC `loved`) for LOVED_GAIN points (flat, not scaled by the curve's gain; still capped
 *  by the favour lock). Counts as one of the daily gifts. -> {ok, msg, item, gained} */
export function giveLoved(game, p, id, now = Date.now()) {
  const N = NPC_ROSTER[id], b = bondOf(p, id), gi = giftInfo(p, id, now);
  if (!N || !N.loved) return { ok: false, msg: 'They have no special favourite.' };
  if (!b.met) return { ok: false, msg: 'You have not met them yet.' };
  if (gateOf(p, id)) return { ok: false, msg: gateOf(p, id).text };
  if (b.pts >= 100) return { ok: false, msg: 'They already love you!' };
  if (gi.capped) return { ok: false, msg: gi.cap.text, capped: true };
  if (gi.left <= 0) return { ok: false, msg: 'That is enough gifts for today.' };
  if (countOf(p, N.loved) < 1) return { ok: false, msg: 'You do not have their favourite thing.' };
  removeId(null, p, N.loved, 1);
  const day = dayKey(now);
  if (b.giftDay !== day) { b.giftDay = day; b.gifts = 0; }
  b.gifts += 1;
  const gained = addBond(p, id, LOVED_GAIN);
  questEvent(p, 'gift', 1, now);
  persist(game);
  return { ok: true, item: N.loved, n: 1, gained, loved: true };
}

// ------------------------------------------------------------------ favours (quests)
/** Items a fetch favour asks for after the 'library' camp perk (Vellum): ceil(n x (1 - v)), at least 1. */
export function fetchNeed(p, n) { const lib = perksOf(p).library || 0; return Math.max(1, Math.ceil(n * (1 - lib) - 1e-9)); }
/** Places (any page up to the NPC's own) whose finds include a material, for the "Track" pin. -> [locId] */
export function whereToFind(itemId, maxVol = 4) {
  return ALL_LOCATION_ORDER.filter((l) => volOf(l) <= maxVol && (LOCATIONS[l].mats || []).some((m) => m[0] === itemId));
}
/**
 * Current quest: {index, quest, state: 'active'|'ready'|'locked'|'complete', have, need}
 *   'bring'   have = items in the bag (all handed in at turn-in)
 *   'explore' / 'win'   have = trips home / fights won there since it started (V9: up to `n`, default 1)
 *   'fetch' (V9)   + items [{id, need, given, bag, left}] (given = already handed over, b.qGive; bag = in the bag now),
 *                  have / need = sums, canGive (something in the bag can be handed over now), fetch: true
 */
export function questOf(p, id) {
  const N = NPC_ROSTER[id], b = bondOf(p, id);
  if (!b.met) return { index: 0, quest: N.quests[0] || null, state: 'locked', have: 0, need: 1 };
  if (gateOf(p, id)) return { index: b.q, quest: N.quests[b.q] || null, state: 'locked', gate: true, have: 0, need: 1 };
  if (b.q >= N.quests.length) return { index: b.q, quest: null, state: 'complete', have: 0, need: 0 };
  const q = N.quests[b.q];
  if (q.type === 'bring') { const have = countOf(p, q.item); return { index: b.q, quest: q, state: have >= q.n ? 'ready' : 'active', have, need: q.n }; }
  if (q.type === 'fetch') {
    const given = b.qGive || {};
    const items = q.items.map(([iid, n]) => {
      const need = fetchNeed(p, n), g = Math.min(need, given[iid] || 0);
      return { id: iid, need, given: g, bag: countOf(p, iid), left: need - g };
    });
    const have = items.reduce((s, x) => s + x.given, 0), need = items.reduce((s, x) => s + x.need, 0);
    return { index: b.q, quest: q, state: items.every((x) => x.left <= 0) ? 'ready' : 'active', have, need, items, fetch: true,
      canGive: items.some((x) => x.left > 0 && x.bag > 0) };
  }
  const n = Math.max(1, Math.floor(+q.n || 1));
  const have = Math.max(0, counter(p, q) - b.qBase);
  return { index: b.q, quest: q, state: have >= n ? 'ready' : 'active', have: Math.min(n, have), need: n };
}
/** V9: the fetch favour checklist for the Bonds page (null when the current favour is not a fetch favour).
 *  -> {items [{id, need, given, bag, left, where: [locId]}], have, need, ready, canGive, giveN (items "Hand over" moves)} */
export function fetchInfo(p, id) {
  const qi = questOf(p, id);
  if (!qi.fetch || qi.state === 'locked') return null;
  const vol = (NPC_ROSTER[id] && NPC_ROSTER[id].vol) || 4;
  const items = qi.items.map((x) => Object.assign({ where: x.left > 0 ? whereToFind(x.id, vol) : [] }, x));
  return { items, have: qi.have, need: qi.need, ready: qi.state === 'ready', canGive: qi.canGive,
    giveN: items.reduce((s, x) => s + Math.max(0, Math.min(x.left, x.bag)), 0), quest: qi.quest, index: qi.index };
}
/**
 * V9: hand over materials for the current fetch favour: as much of every still-needed item as the bag holds (or only
 * `itemId`). The hand-in is remembered (b.qGive, saved) until the favour completes. -> {ok, msg, given [{id, n}], ready}
 */
export function giveFetch(game, p, id, itemId = null) {
  const qi = questOf(p, id);
  if (qi.state === 'locked') return { ok: false, msg: 'You have not met them yet.', given: [] };
  if (!qi.fetch) return { ok: false, msg: qi.state === 'complete' ? 'No more favours to ask.' : 'This favour needs no items.', given: [] };
  if (qi.state === 'ready') return { ok: false, msg: 'Everything is here. Complete the favour!', given: [], ready: true };
  const b = bondOf(p, id);
  if (!b.qGive || typeof b.qGive !== 'object') b.qGive = {};
  const given = [];
  for (const x of qi.items) {
    if (itemId && x.id !== itemId) continue;
    const want = Math.min(x.left, x.bag);
    if (want <= 0) continue;
    const n = removeId(null, p, x.id, want);
    if (n > 0) { b.qGive[x.id] = (b.qGive[x.id] || 0) + n; given.push({ id: x.id, n }); }
  }
  if (!given.length) return { ok: false, msg: 'You have none of the items they still need.', given };
  persist(game);
  const after = questOf(p, id);
  return { ok: true, given, ready: after.state === 'ready', have: after.have, need: after.need };
}
/** Hand in the current quest. -> {ok, msg, quest, gained, reward} */
export function turnInQuest(game, p, id) {
  const N = NPC_ROSTER[id], b = bondOf(p, id), qi = questOf(p, id);
  if (qi.state !== 'ready') return { ok: false, msg: qi.state === 'complete' ? 'No more favours to ask.' : 'Not finished yet.' };
  const q = qi.quest;
  if (q.type === 'bring') removeId(null, p, q.item, q.n);
  const rw = q.reward || {};
  if (rw.gold) addGold(p, rw.gold);
  const got = [];
  const over = [];
  for (const [item, n] of rw.items || []) { const k = storeEntry(p, { id: item, n }); if (k) got.push({ id: item, n: k }); if (k < n) over.push({ id: item, n: n - k }); }
  if (over.length) addMail(p, { id: 'favour-' + q.id, from: MAIL_FROM_CAMP, title: MAIL_TEXT.bagTitle, body: MAIL_TEXT.bagBody, items: over });   // bag full: nothing is lost
  b.qDone.push(q.id);
  b.q += 1;
  b.qGive = {};   // V9: the next favour starts with an empty hand-in
  if (b.q < N.quests.length) b.qBase = counter(p, N.quests[b.q]);
  const C = curveOf(id);
  const gained = addBond(p, id, C.quest != null ? C.quest : BOND_GAIN.quest);
  persist(game);
  return { ok: true, quest: q, gained, gold: rw.gold || 0, got };
}
/** A favour (quest id) is done - any NPC, the V9 cast included while V9_BONDS hides them (story objectives). */
export function questDone(p, questId) { for (const id of NPC_ORDER_ALL) if (bondOf(p, id).qDone.includes(questId)) return true; return false; }

export function canInvite(p, id) { const b = bondOf(p, id); return b.met && b.pts >= 100 && !b.recruited && !gateOf(p, id) && taleDone(p, id); }
/** V8: put a hero id into profile.unlockedHeroes (playable from now on). -> true when newly unlocked. */
export function unlockHero(p, heroId) {
  if (!p || !heroId) return false;
  if (!Array.isArray(p.unlockedHeroes)) p.unlockedHeroes = [];
  if (p.unlockedHeroes.includes(heroId)) return false;
  p.unlockedHeroes.push(heroId);
  return true;
}
/** Invite at 100 %: townsfolk move into the camp (perk); a V8 hero NPC JOINS THE PARTY (the hero is unlocked). */
export function inviteNpc(game, p, id, now = Date.now()) {
  if (!canInvite(p, id)) return { ok: false, msg: !taleDone(p, id) ? 'Finish their Hero Tale first.' : 'Reach 100% bond first.' };
  const b = bondOf(p, id), N = NPC_ROSTER[id];
  b.recruited = true; b.recruitedAt = now;
  const hero = N.hero || null;
  if (hero) unlockHero(p, hero);
  persist(game);
  return { ok: true, perk: PERKS[N.perk], hero };
}
/** Townsfolk ids living in the camp (camp wanderers + trip perks). Recruited hero NPCs are camp HEROES instead. */
/** MTW Explore story townsfolk LIVING IN THE CAMP (profile.expStory.camp: met in the story + their quest done). */
export const expTownsfolk = (p) => ((p && p.expStory && Array.isArray(p.expStory.camp)) ? p.expStory.camp : []).filter((id) => NPC_ROSTER[id]);   // only after their townsfolk quest (game/exp_story.js expTownsfolkTry)
export function campNpcs(p) { if (!EXPLORE_NPCS) return expTownsfolk(p); return p && p.expedition && p.expedition.bonds ? NPC_ORDER.filter((id) => !NPC_ROSTER[id].hero && p.expedition.bonds[id] && p.expedition.bonds[id].recruited) : []; }
/** V8: hero NPCs recruited into the party (their heroes are unlocked). */
export function recruitedHeroes(p) { return p && p.expedition && p.expedition.bonds ? NPC_ORDER.filter((id) => NPC_ROSTER[id].hero && p.expedition.bonds[id] && p.expedition.bonds[id].recruited) : []; }
/** Perks of the NPCs living in the camp: {gold: 0.1, ore: 0.12, ...}. */
export function perksOf(p) {
  // (old Explore NPCs off: only the MTW story townsfolk give their perk - campNpcs returns just them then)
  const out = {};
  for (const id of campNpcs(p)) { const k = NPC_ROSTER[id].perk; if (PERKS[k]) out[k] = PERKS[k].v; }
  return out;
}

// ------------------------------------------------------------------ Snik's daily trade (perk 'trade')
const TRADE_GIVE = ['wood', 'iron_ore', 'copper_ore', 'herb', 'coal', 'seashell', 'bone', 'slime_gel', 'leather', 'mushroom_cap'];
const TRADE_GET = ['ruby_shard', 'sapphire_shard', 'emerald_shard', 'amethyst_shard', 'topaz_shard', 'gold_ore', 'frost_crystal', 'obsidian_chunk', 'pearl', 'rune_stone'];
export function tradeInfo(p, now = Date.now()) {
  const e = E(p);
  const give = TRADE_GIVE.map((id) => ({ id, have: countOf(p, id) })).sort((a, b) => b.have - a.have)[0];
  const open = campNpcs(p).includes('goblin');
  const used = e.tradeDay === dayKey(now);
  return { open, used, give: give.id, have: give.have, need: TRADE_IN, ok: open && !used && give.have >= TRADE_IN };
}
export function doTrade(game, p, now = Date.now(), rand = Math.random) {
  const t = tradeInfo(p, now);
  if (!t.open) return { ok: false, msg: 'Snik must live in your camp first.' };
  if (t.used) return { ok: false, msg: 'Snik already traded today. Come back tomorrow!' };
  if (t.have < TRADE_IN) return { ok: false, msg: `Snik wants ${TRADE_IN} of one common material.` };
  const got = TRADE_GET.filter((id) => MATERIALS[id] && materialRarity(id) !== 'common');
  const item = got[Math.floor(rand() * got.length) % got.length];
  if (storeEntry(p, { id: item, n: 1 }) < 1) return { ok: false, msg: 'Your bag is full!' };
  removeId(null, p, t.give, TRADE_IN);
  E(p).tradeDay = dayKey(now);
  persist(game);
  return { ok: true, gave: t.give, got: item };
}

/** Debug / screenshots (?expbonds=demo|all|v8|v9): 'demo' = a mix of strangers, friends, one ready to invite and four
 *  NPCs living in the camp; 'all' = everyone met, 100 % and living in the camp; 'v9' = the Volume 2-4 cast in every
 *  state (capped at 40 / 70 %, a half-done fetch hand-in, a ready favour, an invite, one living in the camp).
 *  Only touches the bonds (+ for 'v9' a few materials in the bag so "Hand over" has something to move). */
/** (demo seeding never marks items NEW) */
export function seedBondsDemo(...a) { return withoutNew(() => seedBondsDemo_(...a)); }
function seedBondsDemo_(game, p, spec = 'demo') {
  const e = p.expedition || (p.expedition = {});
  if (!e.bonds) fixBonds(e);
  if (e.bondsDemo) return false;
  e.bondsDemo = 1;
  if (spec === 'v9') return seedV9(game, p);
  const plan = spec === 'all' ? Object.fromEntries(NPC_ORDER.map((id) => [id, [100, true]]))
    : spec === 'v8' ? { pup: [64, false], elder: [100, true], goblin: [100, true], rook: [0, false], hawke: [72, false], jinx: [100, false], sylas: [44, false], briar: [100, true], kit: [24, false], celeste: [88, false], morgash: [0, false] }
    : { pup: [64, false], elder: [36, false], rivals: [100, false], hermit: [14, false], goblin: [100, true], spirit: [100, true], dwarf: [100, true], merchant: [100, true] };
  for (const id in plan) {
    const [pts, rec] = plan[id];
    meetNpc(p, id, { now: Date.now() });
    const b = bondOf(p, id);
    b.pts = pts; b.recruited = rec;
    if (rec && NPC_ROSTER[id].hero) unlockHero(p, NPC_ROSTER[id].hero);   // V8: a recruited hero NPC is a playable hero
    if (pts >= 50) { b.qDone = NPC_ROSTER[id].quests.slice(0, pts >= 100 ? 3 : 1).map((q) => q.id); b.q = b.qDone.length; }
    b.lines = NPC_ROSTER[id].talk[pts >= 80 ? 3 : pts >= 50 ? 2 : pts >= 25 ? 1 : 0].slice(0, 2);
  }
  persist(game);
  return true;
}
/** ?expbonds=v9: [pts, favours done, recruited, hand-in fraction of the current fetch favour (0-1)]. */
const V9_DEMO = {
  wen: [40, 0, false, 0.5], lanying: [70, 1, false, 0], bao: [55, 1, false, 1], momo: [12, 0, false, 0],
  saffron: [40, 0, false, 0.3], shellby: [86, 2, false, 0.6], polly: [100, 3, false, 0], tidewick: [100, 3, true, 0],
  vellum: [40, 0, false, 1], smudge: [24, 0, false, 0.2],
};
function seedV9(game, p) {
  for (const id in V9_DEMO) {
    const N = NPC_ROSTER[id];
    if (!N) continue;
    const [pts, done, rec, frac] = V9_DEMO[id];
    meetNpc(p, id, { now: Date.now() });
    const b = bondOf(p, id);
    b.pts = pts; b.frac = 0; b.recruited = rec;
    b.qDone = N.quests.slice(0, done).map((q) => q.id); b.q = done;
    b.qBase = counter(p, N.quests[done]);
    b.qGive = {};
    const q = N.quests[done];
    if (q && q.type === 'fetch') {
      for (const [iid, n] of q.items) {
        const g = Math.floor(n * frac);
        if (g > 0) b.qGive[iid] = g;
        if (frac < 1) storeEntry(p, { id: iid, n: Math.max(1, Math.ceil((n - g) / 2)) });   // some in the bag: "Hand over" works
      }
    }
    if (N.loved) storeEntry(p, { id: N.loved, n: 1 });
    b.lines = N.talk[pts >= 80 ? 3 : pts >= 50 ? 2 : pts >= 25 ? 1 : 0].slice(0, 2);
  }
  persist(game);
  return true;
}
