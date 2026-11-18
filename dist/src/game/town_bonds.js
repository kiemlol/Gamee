// TOWN FRIENDSHIP (logic; data in data/town_npcs.js). Pure + Node-safe, same spirit as explore_bonds.js but simpler:
// befriend Neko / Margaret by DONATING materials (removed from the bag) and chatting once per local day.
// Save: profile.town = {neko: {lv, given: {itemId: n}, talk, talkDay}, margaret: {...}} (townOf repairs it lazily).
//   pctOf      friendship % of the current level = donation progress (rarity weighted) + talk bonus, clamped to 100
//   giveItem   give min(have, still needed) of one requirement row     giveAll   every row at once
//   talkTown   +2 % once per local day (max 10 % per level), returns a speech line
//   levelUp    at 100 %: lv + 1, given / talk start over (Margaret also raises the Explore level = parties)
//   exploreLevel / syncExplore   Margaret's level <-> profile.expedition.camp (old saves with camp 2 / 3 keep their parties)
import { TOWN_NPCS, TOWN_ORDER, TALK_PCT, TALK_MAX, townMax, townWeight, NEKO_PERKS, nekoPerkOf } from '../data/town_npcs.js';
import { countOf, removeId } from './inventory.js';
import { questEvent } from './quest_events.js';   // camp UI v2.1 daily / weekly quest progress
import { storeEntry } from './profile.js';
import { dayKey } from '../data/shop.js';
import { withoutNew } from './newitems.js';   // demo seeding is never NEW

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const int = (v) => Math.max(0, Math.floor(+v || 0));
const persist = (game) => { if (game && game.persist) game.persist(); };
const FIXED = new WeakSet();
const LAST = {};   // last talk line per NPC (no repeats in a row; not saved)

export function blankTown() { return { lv: 0, given: {}, talk: 0, talkDay: '' }; }
/** Repair one NPC record (bad numbers, unknown items, over-given rows, level out of range). */
function fixOne(id, src) {
  const b = Object.assign(blankTown(), src && typeof src === 'object' ? src : {});
  b.lv = clamp(int(b.lv), 0, townMax(id));
  const need = needOf(id, b.lv), given = {};
  const g = b.given && typeof b.given === 'object' ? b.given : {};
  for (const [item, n] of need) { const v = Math.min(n, int(g[item])); if (v > 0) given[item] = v; }
  b.given = given;
  b.talk = clamp(int(b.talk), 0, Math.ceil(TALK_MAX / TALK_PCT));
  b.talkDay = typeof b.talkDay === 'string' ? b.talkDay : '';
  return { lv: b.lv, given: b.given, talk: b.talk, talkDay: b.talkDay };
}
/** profile.town (created / repaired on first use, cheap afterwards). */
export function townOf(p) {
  if (!p) return null;
  let t = p.town;
  if (t && FIXED.has(t)) return t;
  if (!t || typeof t !== 'object' || Array.isArray(t)) t = p.town = {};
  for (const id of TOWN_ORDER) t[id] = fixOne(id, t[id]);
  for (const k of Object.keys(t)) if (!TOWN_NPCS[k]) delete t[k];
  FIXED.add(t);
  syncExplore(p);
  return t;
}
export function fixTown(p) { if (p && p.town) FIXED.delete(p.town); return townOf(p); }
export function bondOfTown(p, id) { return townOf(p)[id]; }

/** Requirement rows of the level being worked on (lv -> lv + 1); [] at max. */
export function needOf(id, lv) { const N = TOWN_NPCS[id], L = N && N.levels[lv]; return L ? L.need : []; }
/** -> [{id, need, given, left, have, w, rarity}] for the current level. */
export function rowsOf(p, id) {
  const b = bondOfTown(p, id);
  return needOf(id, b.lv).map(([item, need]) => {
    const given = Math.min(need, b.given[item] || 0);
    return { id: item, need, given, left: need - given, have: countOf(p, item), w: townWeight(item) };
  });
}
/** Donation part of the bar (0..100, not rounded). */
export function donationPct(p, id) {
  const rows = rowsOf(p, id);
  const tot = rows.reduce((s, r) => s + r.need * r.w, 0);
  return tot > 0 ? (rows.reduce((s, r) => s + Math.min(r.given, r.need) * r.w, 0) / tot) * 100 : 0;
}
export function talkPct(p, id) { return Math.min(TALK_MAX, bondOfTown(p, id).talk * TALK_PCT); }
/** Friendship % of the current level (100 at max level). */
export function pctOf(p, id) {
  const b = bondOfTown(p, id);
  if (b.lv >= townMax(id)) return 100;
  return clamp(donationPct(p, id) + talkPct(p, id), 0, 100);
}
export function isMax(p, id) { return bondOfTown(p, id).lv >= townMax(id); }
export function canLevelUp(p, id) { return !isMax(p, id) && pctOf(p, id) >= 100 - 1e-9; }
export function canTalk(p, id, now = Date.now()) { return bondOfTown(p, id).talkDay !== dayKey(now); }

/** Overview for the UI: {id, N, lv, max, pct, donation, talk, rows, perk, nextPerk, ready, maxed, talkToday}. */
export function townInfo(p, id, now = Date.now()) {
  const N = TOWN_NPCS[id], b = bondOfTown(p, id), max = townMax(id);
  return {
    id, N, lv: b.lv, max, pct: pctOf(p, id), donation: donationPct(p, id), talk: talkPct(p, id), rows: rowsOf(p, id),
    perk: N.perks[b.lv], nextPerk: b.lv < max ? N.perks[b.lv + 1] : null, ready: canLevelUp(p, id), maxed: b.lv >= max,
    talkToday: !canTalk(p, id, now),
  };
}

/** Give one requirement row: min(have, still needed, qty). -> {ok, n, msg}  (qty: the Summon page Bond tab x1 / x10 / All, 2026-10-31) */
export function giveItem(game, p, id, itemId, qty = Infinity) {
  const b = bondOfTown(p, id);
  if (isMax(p, id)) return { ok: false, n: 0, msg: 'Already best friends!' };
  const row = rowsOf(p, id).find((r) => r.id === itemId);
  if (!row) return { ok: false, n: 0, msg: 'They do not need that.' };
  if (row.left <= 0) return { ok: false, n: 0, msg: 'That one is complete!' };
  const n = Math.min(row.have, row.left, Math.max(1, Math.floor(+qty) || 1));
  if (n <= 0) return { ok: false, n: 0, msg: 'You have none of that.' };
  const k = removeId(null, p, itemId, n);
  b.given[itemId] = (b.given[itemId] || 0) + k;
  if (k > 0 && game) questEvent(p, 'gift', 1);   // camp UI v2.1 quests (giveAll counts once, below)
  persist(game);
  return { ok: k > 0, n: k, item: itemId };
}
/** Give every row you can. -> {ok, total, items: [{id, n}]} */
export function giveAll(game, p, id) {
  const items = [];
  if (!isMax(p, id)) for (const r of rowsOf(p, id)) { if (r.left > 0 && r.have > 0) { const g = giveItem(null, p, id, r.id); if (g.ok) items.push({ id: r.id, n: g.n }); } }
  if (items.length) { questEvent(p, 'gift', 1); persist(game); }
  const total = items.reduce((s, x) => s + x.n, 0);
  return { ok: total > 0, total, items, msg: total ? '' : isMax(p, id) ? 'Already best friends!' : 'Nothing to give yet.' };
}
/** Daily talk: a random line, +TALK_PCT % once per local day (until the level's talk bonus is full). -> {line, gained} */
export function talkTown(game, p, id, now = Date.now(), rand = Math.random) {
  const N = TOWN_NPCS[id], b = bondOfTown(p, id);
  const pool = N.talk.filter((l) => l !== LAST[id]);
  const line = pool[Math.floor(rand() * pool.length) % pool.length] || N.talk[0];
  LAST[id] = line;
  let gained = 0;
  const day = dayKey(now);
  if (b.talkDay !== day) {
    b.talkDay = day;
    questEvent(p, 'talk', 1, now);
    if (!isMax(p, id) && b.talk * TALK_PCT < TALK_MAX) { b.talk += 1; gained = TALK_PCT; }
  }
  persist(game);
  return { line, gained, repeat: !gained };
}
/** Level up at 100 %. -> {ok, lv, msg, parties?} */
export function levelUp(game, p, id) {
  if (isMax(p, id)) return { ok: false, msg: 'Already at max friendship!' };
  if (!canLevelUp(p, id)) return { ok: false, msg: 'Fill the heart to 100% first.' };
  const b = bondOfTown(p, id);
  b.lv += 1; b.given = {}; b.talk = 0;
  const out = { ok: true, lv: b.lv };
  if (id === 'margaret') out.parties = exploreLevel(p);   // (syncs profile.expedition.camp)
  persist(game);
  return out;
}

// ------------------------------------------------------------------ Margaret <-> Explore parties
/** Explore level 1..3 (= parties at once) = 1 + Margaret's friendship level. */
export function exploreLevel(p) { townOf(p); syncExplore(p); return 1 + p.town.margaret.lv; }
/**
 * Keep Margaret and profile.expedition.camp in step: an old save (or debug seed) with camp 2 / 3 lifts Margaret to
 * camp - 1 (so nobody loses parties), then camp mirrors 1 + Margaret's level. Idempotent; cheap.
 */
export function syncExplore(p) {
  if (!p || !p.town || !p.town.margaret) return;
  const m = p.town.margaret, e = p.expedition;
  if (e && typeof e === 'object') {
    const camp = Math.floor(+e.camp || 1);
    if (camp - 1 > m.lv) { m.lv = clamp(camp - 1, 0, townMax('margaret')); m.given = {}; m.talk = 0; }
    e.camp = 1 + m.lv;
  }
}

/** Neko's shop perk for this profile ({buy, sell}) + its level. */
export function nekoPerk(p) { townOf(p); return Object.assign({ lv: p.town.neko.lv }, nekoPerkOf(p)); }
export { NEKO_PERKS };

/** Debug / screenshots (?towndemo=1): materials in the bag + some progress on both NPCs. Once per adventurer. */
/** (demo seeding never marks items NEW) */
export function seedTownDemo(...a) { return withoutNew(() => seedTownDemo_(...a)); }
function seedTownDemo_(game, p, spec = '1') {
  const t = townOf(p);
  if (t.demo) return false;
  t.demo = 1;
  const bag = { herb: 420, slime_gel: 180, cloth: 260, honeycomb: 60, swamp_lily: 35, magic_ink: 120, wood: 340, iron_ore: 120, leather: 90, parchment: 200, ancient_rune: 18, rune_stone: 64 };
  for (const k in bag) storeEntry(p, { id: k, n: bag[k] });
  t.neko.given = { herb: 300, slime_gel: 120, cloth: 80, magic_ink: 40 };
  t.neko.talk = 2;
  t.margaret.given = { wood: 160, parchment: 60, rune_stone: 20 };
  t.margaret.talk = 1;
  if (spec === 'ready') { for (const [k, n] of needOf('neko', t.neko.lv)) t.neko.given[k] = n; }
  persist(game);
  return true;
}
