// NPC2 fetch trips (townsfolk living in the camp). Pure + Node-safe. State: profile.expedition.npcFetch[npcId] =
//   {st: 'home' | 'away' | 'back', until (ms wall clock: when a 'home' NPC leaves / an 'away' NPC returns), loot [[item, n]],
//    trips (finished trips), left (ms: when the current trip started)}
// Cycle: a townsfolk that moved into the camp (explore_bonds campNpcs) stays STAY_H (1-30 min real time), then goes out to
// gather the materials it likes (data/explore_npcs.js `likes`, FALLBACK_LIKES when a record has none) for AWAY_H (12-24 h).
// It comes back with 1-3 distinct liked materials x 1-10 each and waits ('back', a gift icon over it in the camp) until
// the player collects them; then it stays another 1-30 min and leaves again. Times are wall clock (Date.now()) and live in
// the profile, so trips keep running while the game is closed (syncFetch chains the timers on the next load).
// Camp perks are NOT touched: perksOf / campNpcs read bonds[id].recruited only, so an NPC that is away keeps its perk.
// Scenes: scenes/hub_expedition.js (CampNpc: fade out / in, gift marker, E / click to collect, HUD badge).
// Debug: ?npcfetch=back|away|home (force every camp NPC into that state on entering the camp), ?npcff=<hours>
// (fast-forward), window.__game.npcFetch.ff(hours) / .force('back') / .state() in the browser console.
import { NPC_ROSTER } from '../data/explore_npcs.js';
import { MATERIALS } from '../data/items.js';
import { campNpcs } from './explore_bonds.js';
import { storeEntry } from './profile.js';
import { LOCATIONS } from '../data/expeditions.js';
import { questEvent } from './quest_events.js';   // camp UI v2.1 daily / weekly quest progress

export const HOUR = 3600000;
export const STAY_H = [1 / 60, 0.5];   // hours in the camp between trips (user 2026-10-18: 1-30 min, keeps the camp from crowding)
export const AWAY_H = [12, 24];       // hours out gathering (user 2026-10-18: 12-24 h)
export const LOOT_KINDS = [1, 3];  // distinct liked materials per trip
export const LOOT_N = [1, 10];     // pieces of each
/** Liked list for an NPC record without `likes` (every townsfolk has one today; this keeps new records safe). */
export const FALLBACK_LIKES = ['herb', 'wood', 'honeycomb'];

// Speech (Thai in src/i18n/th_npc_fetch.js; tools/speechcheck.mjs --static reads these *LINES* constants)
export const FETCH_LEAVE_LINES = [
  'Off to gather my favourite things! Back soon!',
  'I know a spot full of treasures. See you later!',
  'Time for a little treasure hunt. Keep the fire warm!',
];
export const FETCH_BACK_LINES = [
  'I am back! I brought something for you!',
  'Home again! Come see what I found!',
  'Look, look! A present for you!',
];
export const FETCH_GIVE_LINES = [
  'Here, these are for you! I picked the best ones.',
  'All yours! Use them well.',
  'Fresh from the wilds, just for you!',
];
export const FETCH_FULL_LINE = 'Your bag is full! I will keep the rest for you.';

const between = (rand, a, b) => a + rand() * (b - a);
const int = (rand, a, b) => a + Math.floor(rand() * (b - a + 1)) % (b - a + 1);
export const stayMs = (rand = Math.random) => Math.round(between(rand, STAY_H[0], STAY_H[1]) * HOUR);
export const awayMs = (rand = Math.random) => Math.round(between(rand, AWAY_H[0], AWAY_H[1]) * HOUR);
export const pick = (arr, rand = Math.random) => arr[Math.floor(rand() * arr.length) % arr.length];

/** The materials an NPC likes (and gathers), real materials only. */
export function likedOf(id) {
  const N = NPC_ROSTER[id];
  const own = (N && Array.isArray(N.likes) ? N.likes : []).filter((m) => MATERIALS[m]);
  return own.length ? own : FALLBACK_LIKES.filter((m) => MATERIALS[m]);
}
/** A trip's haul: 1-3 DISTINCT liked materials, 1-10 of each. */
export function rollLoot(id, rand = Math.random) {
  const pool = likedOf(id).slice();
  const k = Math.min(pool.length, int(rand, LOOT_KINDS[0], LOOT_KINDS[1]));
  const out = [];
  for (let i = 0; i < k; i++) {
    const j = Math.floor(rand() * pool.length) % pool.length;
    out.push([pool.splice(j, 1)[0], int(rand, LOOT_N[0], LOOT_N[1])]);
  }
  return out;
}

const okLoot = (l) => (Array.isArray(l) ? l.filter((r) => Array.isArray(r) && MATERIALS[r[0]] && (+r[1] || 0) > 0).map((r) => [r[0], Math.floor(+r[1])]) : []);
/** profile.expedition.npcFetch, repaired (unknown states / ids dropped). */
export function fetchState(p) {
  const e = p.expedition || (p.expedition = {});
  const src = e.npcFetch && typeof e.npcFetch === 'object' && !Array.isArray(e.npcFetch) ? e.npcFetch : {};
  for (const id in src) {
    const r = src[id];
    if (!NPC_ROSTER[id] || !r || typeof r !== 'object' || !['home', 'away', 'back'].includes(r.st)) { delete src[id]; continue; }
    r.until = +r.until || 0; r.trips = Math.max(0, Math.floor(+r.trips || 0)); r.left = +r.left || 0;
    r.loot = okLoot(r.loot);
    if (r.st === 'back' && !r.loot.length) { r.st = 'home'; }
  }
  return (e.npcFetch = src);
}

/**
 * Bring every camp NPC's trip up to `now` (chained timers, so hours offline are counted). New camp NPCs start 'home'
 * with a 1-30 min stay; NPCs no longer in the camp are dropped. -> events [{id, ev: 'left' | 'back'}] (in order).
 */
export function syncFetch(p, now = Date.now(), rand = Math.random) {
  if (!p) return [];
  const S = fetchState(p), live = campNpcs(p), ev = [];
  for (const id in S) if (!live.includes(id)) delete S[id];
  for (const id of live) {
    let r = S[id];
    if (!r) { r = S[id] = { st: 'home', until: now + stayMs(rand), loot: [], trips: 0, left: 0 }; continue; }
    for (let guard = 0; guard < 4; guard++) {
      if (r.st === 'home' && now >= r.until) { r.st = 'away'; delete r.counted; r.left = r.until; r.until = r.until + awayMs(rand); ev.push({ id, ev: 'left' }); continue; }
      if (r.st === 'away' && now >= r.until) { r.st = 'back'; r.loot = rollLoot(id, rand); r.trips++; ev.push({ id, ev: 'back' }); }
      break;   // 'back' waits for the player
    }
  }
  return ev;
}
/** One NPC's trip view: {st, remainMs (to leaving / returning; 0 when back), loot}. */
export function fetchOf(p, id, now = Date.now()) {
  const r = fetchState(p)[id];
  if (!r) return { st: 'home', remainMs: 0, loot: [] };
  return { st: r.st, remainMs: r.st === 'back' ? 0 : Math.max(0, r.until - now), loot: r.loot };
}
/** Camp NPCs waiting with gifts. */
export function giftsWaiting(p) { const S = fetchState(p); return campNpcs(p).filter((id) => S[id] && S[id].st === 'back'); }

/**
 * Collect a returned NPC's haul into the bag. Whatever does not fit stays with the NPC (still 'back').
 * -> {ok, got [[item, n]], full (some left over), msg}
 */
export function collectFetch(game, p, id, now = Date.now(), rand = Math.random) {
  const r = fetchState(p)[id];
  if (!r || r.st !== 'back') return { ok: false, got: [], msg: 'Nothing to collect yet.' };
  const got = [], keep = [];
  for (const [item, n] of r.loot) {
    const put = storeEntry(p, { id: item, n });
    if (put > 0) got.push([item, put]);
    if (put < n) keep.push([item, n - put]);
  }
  if (!got.length) return { ok: false, got, kept: keep, full: true, msg: 'Your bag is full!' };
  const trips = r.trips;
  if (!r.counted) questEvent(p, 'collect', 1, now);   // one quest step per trip (a full bag can split the haul)
  if (keep.length) { r.loot = keep; r.counted = 1; }
  else { r.st = 'home'; r.loot = []; r.until = now + stayMs(rand); delete r.counted; }
  if (game && game.persist) game.persist();
  return { ok: true, got, kept: keep, full: keep.length > 0, flavor: giftFlavor(id, trips) };
}

/** Where the NPC gathers: its home location (data/expeditions.js), else a place it shows up in, else the Wilds. */
export function gatherPlace(id) {
  const N = NPC_ROSTER[id], home = N && N.home && LOCATIONS[N.home];
  if (home && home.name) return home.name;
  for (const k in LOCATIONS) { const L = LOCATIONS[k]; if (Array.isArray(L.npcs) && L.npcs.includes(id) && L.name) return L.name; }
  return 'the Frontier Wilds';
}
const FLAVOR = ['Gathered while exploring {place}', 'Found on a long walk around {place}', 'Picked up on the trails near {place}', 'Searched every corner of {place} for these'];
/** The gift popup's "where / how" line (English UI), varied by trip count. */
export function giftFlavor(id, trips = 0) { return FLAVOR[Math.abs(Math.floor(+trips || 0)) % FLAVOR.length].replace('{place}', gatherPlace(id)); }

/** Debug: move every camp NPC's clock `ms` forward (timers shift back), then sync. -> events. */
export function fastForward(p, ms, now = Date.now(), rand = Math.random) {
  const S = fetchState(p);
  syncFetch(p, now, rand);
  for (const id in S) { S[id].until -= ms; if (S[id].left) S[id].left -= ms; }
  return syncFetch(p, now, rand);
}
/** Debug: put every camp NPC into a state now ('back' rolls a haul; 'away' returns in 12-24 h; 'home' leaves in 1-30 min). */
export function forceFetch(p, st, now = Date.now(), rand = Math.random) {
  syncFetch(p, now, rand);
  const S = fetchState(p);
  for (const id in S) {
    const r = S[id];
    if (st === 'back') { r.st = 'back'; r.loot = rollLoot(id, rand); r.until = now; }
    else if (st === 'away') { r.st = 'away'; r.loot = []; r.left = now; r.until = now + awayMs(rand); }
    else if (st === 'home') { r.st = 'home'; r.loot = []; r.until = now + stayMs(rand); }
  }
  return S;
}
