// EXPEDITIONS — pure logic (Node-safe; docs/ARCH.md §20). Send 1-3 of the adventurer's heroes to a map location for a
// real-time trip; everything that happens is planned DETERMINISTICALLY from the entry's seed + the party snapshot taken
// at departure, so resolving at any time (or twice, or after a reload) gives the same story and loot.
// Save: profile.expedition = {v, camp (1-3 = Explore level, mirrors Margaret's Town Friendship: game/town_bonds.js), unlocked[], scouted[], active[entry], logs[log], claim[entry stacks/gear],
//   injured{heroId: untilMs}, nextId, lastNow, stats}. entry = {id, loc, heroes:[{id, level, power, str, agi, int, luk}],
//   power, stance, tool, start, dur (ms), seed, speed, fight ('ask' = battles pause for the player | 'auto'), fights[]
//   (resolved battles in order: {r: 'win'|'lose'|'auto', t (ms), hero, loot[]}), story (beat id of a story battle),
//   perks (camp NPC perks snapshotted at departure)}. Explore v2 (§21): bonds (game/explore_bonds.js), story
//   (game/explore_story.js), manual room battles (game/explore_battle.js): a battle in an 'ask' trip PAUSES the trip
//   until the player fights it in a real room or auto-resolves it; the plan is rebuilt from the stored results.
// API: expOf, syncClock, expSpeed, heroPower, snapshotHero, roster, heroState, isAway, awayIds, canSend, startExpedition,
//   planOf, progressOf, claimExpedition, claimBox, readyCount, maxParties, upgradeInfo, upgradeCamp, craftPickaxe,
//   healHero, locState, routeTo, debugFinish, seedDemo, fmtDur, lineText.
// V9 (docs/STORY_V9.md §11a / §11b / §11d / §11f) — Explore Volumes 2-4:
//   * map pages: profile.expedition.pages (game/explore_story.js fixPages / openPage / setPage / markPageSeen); a place
//     can only be sent to when its page is open (canSend reason 'page'); every page has its own camp (routeTo,
//     pageCamp, campLinks); pageInfo / placesExplored for the ribbons and the column; ?exppage= / ?expvol= seeds.
//   * encounters on pages 2-4 (page 1 keeps the classic resident encounters and lines, byte for byte): an 'npc' slot
//     rolls a tier (ENC_TIERS: resident / guest / wanderer / visitor / legendary) from the trip's snapshot entry.enc
//     {res, guests (this profile's weekly guests: weeklyGuests), wander, visitors (NPCs of the other open pages), pity,
//     legendOk}; 25 % of the slots are page events (EVENTS_V). Log lines: a page line (EXP_LINES_V) 70 % of the time.
//     Claim updates expedition.encPity (ENC_PITY) and expedition.lastLegendDay (one legendary per day).
//   * VOL_SCALE[page].loot multiplies trip materials + Gold Tokens; trip recs are page-absolute (§7.1).
//   * the V9 camp perks: tactics / ink / feast / drill / sail / calm / gossip / lamp / sketch / hush (+ story in
//     game/explore_story.js and explore_arcs.js; library + the auto-resolve chance in explore_bonds / explore_battle).
//   * OATH_BONUS: Liu Bei + Guan Yu + Zhang Fei together after v2_oath = +15 % trip power (entry.oath).
import { EXPLORE_NPCS, EXPLORE_TRIP_FIGHTS } from '../data/config.js';   // trip NPC encounters off (2026-10-30)
import {
  LOCATIONS, LOCATION_ORDER, EXP_TYPES, STANCES, FOES, NPCS, EXP_LINES, CAMP_ID, CAMP, START_UNLOCKED, CAMP_LEVELS, MAX_CAMP,
  PICKAXE_ID, PICKAXE_RECIPE, PICKAXE_BONUS, HEAL_HERBS, PARTY_MAX, LOG_KEEP, MOON_ID,
  MAPS, MAP_ORDER, volOf, locsOfVol, START_UNLOCKED_BY_VOL, ALL_LOCATION_ORDER, VOL_SCALE, VOL_WANDERERS, NPC_GATES,
  ENC_TIERS, ENC_PITY,
} from '../data/expeditions.js';
import { NPCS_V9, EXP_LINES_V, NPC_INTRO_V, EVENTS_V } from '../data/expeditions_v9_text.js';
import { makeRand, rollEquipment, itemName, GOLD_ID, STAR_ID, RARITIES, MATERIALS, materialRarity } from '../data/items.js';
import { dayKey } from '../data/shop.js';
import { HEROES } from '../data/heroes.js';
import { expTripBack, expHuntAt, expTownsfolkTrip, expTownsfolkTry } from './exp_story.js';
import { EX_GEAR } from '../data/exp_items.js';
import { ALL_ENEMIES } from '../data/enemies.js';   // trip loot: set gear goes to the wearable bag
import { loadBag, saveBag } from './qilin_hunt.js';   // Explore story 'ลมสงบแห่งดินแดนซากุระ' trip objectives
// Explore (expedition trips) Star Shard / Star Token drops x0.2 (user 2026-11-01: "หน้าสำรวจ ให้ปรับลดการดรอปของ star token หรือ star shard ลดลง 80%")
const EXP_STAR_RATE = 0.2;
const OLD_TRIP_LOOT = false;   // never Star Tokens / old wearables from trips (2026-10-30), whatever EXPLORE_TRIP_FIGHTS says
import { EXPLORE_TEST_PARTIES } from '../data/config.js';   // test: 3 parties open
import { heroBuild, heroUnlocked, addHeroExp, storeEntry, heroList, heroData, armyIds, jobHeroOf, controlHeroOf } from './profile.js';
import { computeStats, withShrine } from './stats.js';
import { traitIdsOfBuild, TFX_TRIP } from './trait_fx.js';   // trip traits: MERCHANT / EXPLORER speed, MERCHANT / HUNTER rare finds
import { countOf, removeId } from './inventory.js';
import { fixBonds, meetNpc } from './explore_bonds.js';
import { exploreLevel, townInfo, levelUp as townLevelUp } from './town_bonds.js';
import {
  fixStory, advanceStory, storyBattleAt, winStoryBattle, fixPages, pageOpen, openPage, setPage, markPageSeen, pagesOf,
  finaleSeen, perksNow, objectiveInfo, volumeProgress, seedStoryDemo,
} from './explore_story.js';
import { BEAT_BY_ID, STORY_FOES, VOLUMES, OATH_BONUS } from '../data/explore_story.js';
import { PERKS } from '../data/explore_npcs.js';
import { withoutNew } from './newitems.js';   // demo seeding is never NEW
import { questEvent } from './quest_events.js';   // camp UI v2.1 daily / weekly quest progress

// Explore v2: story battle foes join the expedition foe table (texts + auto-resolve power)
for (const k in STORY_FOES) if (!FOES[k]) FOES[k] = STORY_FOES[k];
/** V9: every trip encounter by id: the classic NPCS (townsfolk + villagers) + the 12 V9 NPCs (NPCS_V9). NPCS itself
 *  stays Volume 1 only (its data checks / Thai). */
export const ENC_NPCS = Object.assign({}, NPCS, NPCS_V9);
export { pageOpen, openPage, setPage, markPageSeen, pagesOf };
/** Trip perk values by key (camp NPC perks; 'hero' = none): the debug override ?expperks= uses them. */
const PERK_VALUES = Object.fromEntries(Object.keys(PERKS).filter((k) => k !== 'hero').map((k) => [k, PERKS[k].v]));

export const MIN_MS = 60000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const arr = (x) => (Array.isArray(x) ? x : []);
const uniq = (a) => [...new Set(a)];
const persist = (game) => { if (game && game.persist) game.persist(); };
export function hashStr(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
const heroName = (id) => (HEROES[id] && HEROES[id].name) || id;
/** A log line variant picked from the trip seed WITHOUT drawing from the seeded RNG (plans stay identical). */
const varyLine = (list, seed, k = 0) => list[(((+seed || 0) >>> 0) + k) % list.length];

/** Debug speed-up: ?expspeed=60 / --expspeed 60 makes NEW trips (and their injuries) 60x shorter. */
export function expSpeed(game) {
  const v = +(game && game.params && game.params.expspeed);
  return Number.isFinite(v) && v > 1 ? Math.min(36000, v) : 1;
}

// ------------------------------------------------------------------ save
const FIXED = new WeakSet();
function okEntry(a) {
  return a && typeof a === 'object' && LOCATIONS[a.loc] && Array.isArray(a.heroes) && a.heroes.length > 0 && a.heroes.length <= PARTY_MAX
    && a.heroes.every((h) => h && HEROES[h.id]) && Number.isFinite(+a.start) && +a.dur > 0 && Number.isFinite(+a.seed);
}
/** profile.expedition (created / repaired on first use; cheap afterwards). */
export function expOf(p) {
  if (!p) return null;
  let e = p.expedition;
  if (e && FIXED.has(e)) return e;
  if (!e || typeof e !== 'object') e = p.expedition = {};
  e.v = 1;
  e.camp = clamp(Math.floor(+e.camp || 1), 1, MAX_CAMP);
  const valid = (id) => !!LOCATIONS[id];
  e.unlocked = uniq([...START_UNLOCKED, ...arr(e.unlocked).filter(valid)]);
  if (!e.mtwLogs) { e.logs = []; e.mtwLogs = true; }   // once (2026-10-30): old trip logs told of old-game monsters / NPCs / pirates
  e.scouted = uniq(arr(e.scouted).filter(valid));
  e.active = arr(e.active).filter(okEntry);
  for (const a of e.active) {
    a.start = +a.start; a.dur = +a.dur; a.seed = (+a.seed) >>> 0; a.speed = Math.max(1, +a.speed || 1);
    if (!STANCES[a.stance]) a.stance = 'balanced';
    a.power = Math.max(1, Math.round(+a.power || a.heroes.reduce((s, h) => s + (+h.power || 0), 0)));
    a.fight = a.fight === 'ask' ? 'ask' : 'auto';   // trips saved before Explore v2 keep the old auto battles
    a.fights = arr(a.fights).filter((f) => f && ['win', 'lose', 'auto'].includes(f.r)).map((f) => ({ r: f.r, t: +f.t || a.start, hero: f.hero || null, loot: arr(f.loot) }));
    a.story = a.story && BEAT_BY_ID[a.story] ? a.story : null;
    a.perks = a.perks && typeof a.perks === 'object' ? a.perks : {};
    const enc = fixEnc(a.enc, a.loc);   // V9: encounter snapshot (pages 2-4 only)
    if (enc) a.enc = enc; else delete a.enc;
    if (a.oath) a.oath = true; else delete a.oath;
  }
  e.logs = arr(e.logs).filter((l) => l && LOCATIONS[l.loc] && Array.isArray(l.events)).slice(-LOG_KEEP);
  e.claim = arr(e.claim).filter((x) => x && (x.base || (x.id && (+x.n || 0) > 0)));
  const inj = e.injured && typeof e.injured === 'object' ? e.injured : {};
  e.injured = {};
  for (const k in inj) if (HEROES[k] && Number.isFinite(+inj[k])) e.injured[k] = +inj[k];
  e.nextId = Math.max(Math.floor(+e.nextId || 0), ...e.active.map((a) => +String(a.id).replace(/\D/g, '') || 0), 0);
  e.lastNow = Number.isFinite(+e.lastNow) ? +e.lastNow : 0;
  e.stats = Object.assign({ sent: 0, returned: 0, won: 0, beaten: 0, fought: 0 }, e.stats && typeof e.stats === 'object' ? e.stats : {});
  // Explore v2: trips home per place (quests / story), fights won per place, bonds, story, a room battle in progress
  if (!e.visits || typeof e.visits !== 'object') { e.visits = {}; for (const l of e.scouted) e.visits[l] = 1; }
  if (!e.wins || typeof e.wins !== 'object') e.wins = {};
  fixBonds(e);
  fixStory(e);
  fixPages(e);   // V9: map pages (after the story: pages up to the current beat's volume are open)
  e.encPity = Math.max(0, Math.floor(+e.encPity || 0));
  e.lastLegendDay = typeof e.lastLegendDay === 'string' ? e.lastLegendDay : '';
  if (e.perkDebug && (typeof e.perkDebug !== 'object' || Array.isArray(e.perkDebug))) delete e.perkDebug;
  if (e.battle && !(e.battle.entryId && e.active.some((a) => a.id === e.battle.entryId))) e.battle = null;
  FIXED.add(e);
  // V9 migration: a save waiting at a volume finale whose scene was already watched (c4_dawn before V9 shipped) opens
  // the next page now and moves on to the new volume's first beat.
  if (finaleSeen(p)) advanceStory(null, p);
  return e;
}
/** V9: repair a trip's encounter snapshot (null = none: page 1 trips, or garbage). */
function fixEnc(x, loc) {
  if (!x || typeof x !== 'object' || volOf(loc) <= 1) return null;
  const ids = (l) => arr(l).filter((id) => typeof id === 'string' && ENC_NPCS[id]);
  return { res: ids(x.res), guests: ids(x.guests), wander: ids(x.wander), visitors: ids(x.visitors), pity: Math.max(0, Math.floor(+x.pity || 0)), legendOk: !!x.legendOk };
}
/**
 * Keep trips sane when the computer clock moves: a jump BACKWARDS (now < last seen time) shifts every running trip and
 * injury back by the same amount, so no progress is lost and nothing gets stuck waiting for the old time to come back.
 */
export function syncClock(p, now = Date.now()) {
  const e = expOf(p);
  if (!e) return e;
  if (e.lastNow && now < e.lastNow - 2000) {
    const d = e.lastNow - now;
    for (const a of e.active) { a.start -= d; for (const f of a.fights || []) f.t -= d; }
    if (e.battle) e.battle.at -= d;
    for (const k in e.injured) e.injured[k] -= d;
    e.clockFix = (e.clockFix || 0) + 1;
  }
  e.lastNow = now;
  for (const k in e.injured) if (e.injured[k] <= now) delete e.injured[k];
  return e;
}

// ------------------------------------------------------------------ heroes / power
/** One number for a stat sheet (stats.js computeStats) + 8 per level (field experience). */
export function powerOf(s, level = 1) {
  if (!s) return 0;
  return Math.round(s.hp * 0.2 + Math.max(s.atk, s.matk * 0.75) + (s.def + s.mdef) * 0.6 + s.lucky * 1.2 + s.spd * 0.04
    + 6 / Math.max(0.1, s.aspd) + 8 * (Math.max(1, level) - 1));
}
export function snapshotHero(p, heroId) {
  // + the camp Shrine (Vitality HP / Might damage / Precision crit: stats.js withShrine), every hero like in a world
  const g = globalThis.__game, gr = g && g.save && g.save.grace;
  const b = heroBuild(p, heroId), s0 = computeStats(heroId, b), s = gr ? withShrine(s0, gr) : s0;
  return { id: heroId, level: b.level, power: powerOf(s, b.level), str: s.str, agi: s.agi, int: s.int, luk: s.luk, traits: traitIdsOfBuild(b) };
}
/** A trip trait number of a party (snapshots with .traits): the best one (sum = false) or the total. */
export function tripTrait(heroes, key, sum = false) {
  let v = 0;
  for (const h of heroes || []) for (const id of (h && h.traits) || []) { const n = (TFX_TRIP[id] || {})[key] || 0; v = sum ? v + n : Math.max(v, n); }
  return v;
}
export function heroPower(p, heroId) { return snapshotHero(p, heroId).power; }
export function partyPower(p, ids) { return ids.reduce((s, id) => s + heroPower(p, id), 0); }
/** Heroes this adventurer can send (unlocked ones, the played hero included so it can be shown as "YOU"). */
/** ARMY GENERALS STAY HOME (user 2026-11-01: "หน้าสำรวจ ถ้าตัวละครจัดทัพอยู่จะไม่ให้มองเห็น จะได้ไม่เลือก ไม่ก็ต้องไปเอาออกจากทัพก่อน"):
 *  a general in the MYTEAM army (profile.army), the job hero and the steered general cannot be sent exploring (bug: the job hero went
 *  exploring, stayed on the army page and the fight left him home - 10 on the page, 9 in battle). */
export function inArmy(p, id) { return !!p && (armyIds(p).includes(id) || id === jobHeroOf(p) || id === controlHeroOf(p)); }
/** Heroes of the Explore page: the owned ones minus the army (heroes already on a trip stay listed with their trip state). */
export function roster(p) {
  return heroList().filter((id) => !p || (heroUnlocked(p, id) && (!inArmy(p, id) || ['away', 'back'].includes(heroState(p, id).kind))));
}

/** The trip a hero is on (null = at camp). Does not create profile.expedition. */
export function awayEntry(p, heroId) {
  if (!p || !p.expedition) return null;
  return expOf(p).active.find((a) => a.heroes.some((h) => h.id === heroId)) || null;
}
export function isAway(p, heroId) { return !!awayEntry(p, heroId); }
/** Set of hero ids out on an expedition (lobby summons / camp NPCs / heroes tent skip them). */
export function awayIds(p) {
  const out = new Set();
  if (p && p.expedition) for (const a of expOf(p).active) for (const h of a.heroes) out.add(h.id);
  return out;
}
/** -> {kind: 'main'|'away'|'back'|'injured'|'free', until (ms), entry} */
export function heroState(p, heroId, now = Date.now()) {
  if (p && p.heroId === heroId) return { kind: 'main' };
  const a = awayEntry(p, heroId);
  if (a) { const pr = progressOf(a, now); return { kind: pr.done ? 'back' : 'away', until: now + pr.remainMs, entry: a }; }
  const inj = p && p.expedition && expOf(p).injured[heroId];
  if (inj && inj > now) return { kind: 'injured', until: inj };
  return { kind: 'free' };
}

// ------------------------------------------------------------------ camp
/** Parties out at once = the Explore level (1 + Margaret's Town Friendship level, game/town_bonds.js; e.camp mirrors it). */
export function maxParties(p) { expOf(p); const lv = clamp(exploreLevel(p), 1, MAX_CAMP); return Math.max(EXPLORE_TEST_PARTIES || 0, (CAMP_LEVELS[lv] || CAMP_LEVELS[1]).parties); }   // EXPLORE_TEST_PARTIES: test switch
export function readyCount(p, now = Date.now()) {
  if (!p || !p.expedition) return 0;
  return expOf(p).active.filter((a) => progressOf(a, now).done).length;
}
/** Explore v2: trips paused at a battle waiting for the player ("!" on the map, party rows and the camp table). */
export function fightCount(p, now = Date.now()) {
  if (!p || !p.expedition) return 0;
  return expOf(p).active.filter((a) => progressOf(a, now).paused).length;
}
/** 'unlocked' (can send) | 'frontier' (a "?" pin next to explored land) | 'hidden' (V9: also every place of a sealed
 *  page). 'camp' = the camp of the place's own page. */
export function locState(p, id) {
  if (id === CAMP_ID) return 'unlocked';
  const e = expOf(p);
  const L = LOCATIONS[id];
  if (L && L.vol > 1 && !pageOpen(p, L.vol)) return 'hidden';   // V9: the page is still sealed
  if (e.unlocked.includes(id)) return 'unlocked';
  if (L && L.links.some((n) => n === CAMP_ID || e.unlocked.includes(n))) return 'frontier';
  return 'hidden';
}
/** V9: the camp neighbours of map page v (the 'camp' links of that page). */
export function campLinks(v = 1) { return START_UNLOCKED_BY_VOL[v] || []; }
/** V9: the camp pin of map page v: {id: 'camp', name, type, icon, x, y, vol} (fractions of that page's painting). */
export function pageCamp(v = 1) { return Object.assign({}, CAMP, MAPS[v] ? MAPS[v].camp : null, { vol: MAPS[v] ? v : 1 }); }
/** V9: neighbours of a node on map page v ('camp' = that page's camp). */
export function linksOn(id, v = 1) { return id === CAMP_ID ? campLinks(v) : (LOCATIONS[id] ? LOCATIONS[id].links : []); }
/** Shortest path camp -> location (ids, camp first) through the links. V9: the camp of the location's own page. */
export function routeTo(id) {
  const prev = { [CAMP_ID]: null }, q = [CAMP_ID], v = volOf(id);
  const nb = (x) => linksOn(x, v);
  while (q.length) {
    const x = q.shift();
    if (x === id) break;
    for (const n of nb(x)) if (!(n in prev)) { prev[n] = x; q.push(n); }
  }
  if (!(id in prev)) return [CAMP_ID, id];
  const out = [];
  for (let x = id; x != null; x = prev[x]) out.unshift(x);
  return out;
}

/** -> {ok, reason, msg} — reasons: page (V9: its map page is sealed), loc, party, hero, main, away, injured, slots, here, tool */
export function canSend(p, locId, ids, opts = {}) {
  const now = opts.now != null ? opts.now : Date.now();
  const e = expOf(p), L = LOCATIONS[locId];
  const no = (reason, msg) => ({ ok: false, reason, msg });
  if (L && !pageOpen(p, L.vol)) return no('page', `Finish Volume ${L.vol - 1} to break the seal.`);
  if (!L || !e.unlocked.includes(locId)) return no('loc', 'That place is still hidden in the fog.');
  ids = arr(ids);
  if (!ids.length || ids.length > PARTY_MAX || uniq(ids).length !== ids.length) return no('party', `Pick 1-${PARTY_MAX} heroes.`);
  for (const id of ids) {
    if (!HEROES[id] || !heroUnlocked(p, id)) return no('hero', 'That hero has not joined your camp yet.');
    const st = heroState(p, id, now);
    if (st.kind === 'main') return no('main', `${heroName(id)} is your own hero and stays at camp.`);
    if (st.kind === 'away' || st.kind === 'back') return no('away', `${heroName(id)} is already on an expedition.`);
    if (st.kind === 'injured') return no('injured', `${heroName(id)} is injured and needs rest.`);
    if (inArmy(p, id)) return no('army', `${heroName(id)} อยู่ในทัพ · เอาออกจากทัพก่อนถึงจะส่งไปสำรวจได้`);
  }
  if (e.active.length >= maxParties(p)) return no('slots', 'All parties are out. Upgrade Explore (befriend Margaret) for more.');
  if (e.active.some((a) => a.loc === locId)) return no('here', 'A party is already exploring there.');
  if (opts.tool && L.type === 'mine' && countOf(p, PICKAXE_ID) < 1) return no('tool', 'No Miner\'s Pickaxe left. Craft one first.');
  return { ok: true };
}

/** Send a party. opts {stance, tool, now, seed, speed}. -> {ok, entry} | {ok:false, reason, msg} */
export function startExpedition(game, p, locId, ids, opts = {}) {
  const now = opts.now != null ? opts.now : Date.now();
  syncClock(p, now);
  const chk = canSend(p, locId, ids, Object.assign({}, opts, { now }));
  if (!chk.ok) return chk;
  const e = expOf(p), L = LOCATIONS[locId];
  const heroes = ids.map((id) => snapshotHero(p, id));
  const speed = Math.max(1, +opts.speed || 1);
  e.nextId += 1;
  const seed = opts.seed != null ? (+opts.seed >>> 0) : hashStr(`${p.id}|${locId}|${ids.join(',')}|${now}|${e.nextId}`);
  const perks = perksNow(p), sb = storyBattleAt(p, locId), hb = expHuntAt(p, locId);
  const sail = L.vol === 3 ? 1 - (perks.sail || 0) : 1;   // V9 perk 'sail' (Saffron): Neverdawn Sea trips 15 % shorter
  const oath = oathActive(p, ids);                         // V9: the Peach Garden Oath (+15 % trip power)
  const power = heroes.reduce((s, h) => s + h.power, 0);
  const entry = {
    id: 'x' + e.nextId, loc: locId, heroes, power: oath ? Math.round(power * (1 + OATH_BONUS.power)) : power,
    stance: STANCES[opts.stance] ? opts.stance : 'balanced', tool: !!(opts.tool && L.type === 'mine'),
    start: now, dur: Math.max(1000, Math.round((L.minutes * MIN_MS * (1 - (perks.time || 0)) * sail) / speed / (1 + tripTrait(heroes, 'tripSpeed')))), seed, speed,   // MERCHANT +20 % / EXPLORER +50 % trip speed (the best one)
    fight: opts.fight === 'auto' ? 'auto' : 'ask', fights: [], story: sb ? sb.id : null, perks,
  };
  if (hb) entry.hunt = hb.objective.hunt.foe;   // Explore story chapter 2: this trip meets the pack leader half way
  if (L.vol > 1) entry.enc = encSnapshot(p, locId, now);   // V9 §11b: who can be met (plan = entry only)
  if (oath) entry.oath = true;
  if (entry.tool) removeId(null, p, PICKAXE_ID, 1);
  e.active.push(entry);
  e.stats.sent += 1;
  e.lastNow = Math.max(e.lastNow || 0, now);
  questEvent(p, 'exp_send', 1, now);
  persist(game);
  return { ok: true, entry };
}

// ------------------------------------------------------------------ V9: encounters per player (§11b)
/** Local ISO week key 'YYYY-Www' (weekly guests change every Monday). */
export function weekKey(now = Date.now()) {
  const d = new Date(now), t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  t.setDate(t.getDate() - ((t.getDay() + 6) % 7) + 3);   // the Thursday of this week decides the ISO year
  const y = t.getFullYear(), jan4 = new Date(y, 0, 4);
  const wk = 1 + Math.round(((t - jan4) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
  return `${y}-W${String(wk).padStart(2, '0')}`;
}
/** Has the story revealed this NPC (NPC_GATES beat reached)? NPCs without a gate always pass. */
export function gateOpen(p, id) {
  const g = NPC_GATES[id], b = g && BEAT_BY_ID[g], s = p && p.expedition && p.expedition.story;
  return !b || (!!s && s.beat >= b.index);
}
/** NPCs that live on a page (residents of its places + its wanderers): never "visitors" there. */
const PAGE_LOCALS = {};
const pageLocals = (v) => PAGE_LOCALS[v] || (PAGE_LOCALS[v] = new Set([...locsOfVol(v).flatMap((id) => LOCATIONS[id].npcs), ...(VOL_WANDERERS[v] || [])]));
/**
 * This profile's weekly guests of a page 2-4 place (1-2 ids of VOL_WANDERERS that do not live there, past their story
 * gate): seeded by hashStr(profile.id + '|fate|' + page + '|' + weekKey) — two players see different guests, one player
 * sees new guests every Monday. [] on page 1.
 */
export function weeklyGuests(p, locId, now = Date.now()) {
  const L = LOCATIONS[locId], v = volOf(locId);
  if (!L || v <= 1 || !p) return [];
  const fate = hashStr(`${p.id}|fate|${v}|${weekKey(now)}`);
  const R = makeRand((fate ^ hashStr(locId)) >>> 0);
  const pool = (VOL_WANDERERS[v] || []).filter((id) => !L.npcs.includes(id) && ENC_NPCS[id]);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const n = 1 + (R() < 0.5 ? 1 : 0);
  return pool.filter((id) => gateOpen(p, id)).slice(0, n);
}
/**
 * The encounter snapshot a page 2-4 trip carries (startExpedition -> entry.enc; buildPlan reads only this + the seed):
 * {res (residents past their gate), guests, wander (page wanderers past their gate, not resident / guest here),
 *  visitors (wanderers of the OTHER open pages that do not live on this page), pity (expedition.encPity), legendOk (no
 *  legendary today and no other party carrying the chance)}. null on page 1.
 */
export function encSnapshot(p, locId, now = Date.now()) {
  const L = LOCATIONS[locId], v = volOf(locId);
  if (!L || v <= 1) return null;
  const e = expOf(p), gate = (id) => gateOpen(p, id) && !!ENC_NPCS[id];
  const res = L.npcs.filter(gate);
  const guests = weeklyGuests(p, locId, now);
  const wander = (VOL_WANDERERS[v] || []).filter((id) => gate(id) && !L.npcs.includes(id) && !guests.includes(id));
  const local = pageLocals(v);
  const visitors = uniq(e.pages.open.filter((x) => x !== v).flatMap((x) => VOL_WANDERERS[x] || [])).filter((id) => gate(id) && !local.has(id));
  const legendOk = e.lastLegendDay !== dayKey(now) && !e.active.some((a) => a.enc && a.enc.legendOk);
  return { res, guests, wander, visitors, pity: e.encPity || 0, legendOk };
}
/** V9: is the Peach Garden Oath active for this party (Liu Bei + Guan Yu + Zhang Fei after v2_oath)? */
export function oathActive(p, ids) {
  const b = BEAT_BY_ID[OATH_BONUS.after], s = p && p.expedition && p.expedition.story;
  return !!(b && s && s.beat >= b.index) && OATH_BONUS.heroes.filter((h) => arr(ids).includes(h)).length >= OATH_BONUS.need;
}
/** Log lines of a page: page 2-4 lines first, then the classic ones (deterministic variants: varyLine). */
const volLines = (v, k) => (v > 1 && EXP_LINES_V[v] && EXP_LINES_V[v][k] ? EXP_LINES_V[v][k].concat(EXP_LINES[k]) : EXP_LINES[k]);
const EV_RARITY_W = { common: 60, uncommon: 28, rare: 9 };
const TIER_RARITY = { resident: 'common', guest: 'uncommon', wanderer: 'uncommon', visitor: 'rare', legendary: 'legendary' };
const ENC_TIER_ORDER = ['resident', 'guest', 'wanderer', 'visitor', 'legendary'];
/** Common materials found on a map page (perk 'sketch'). */
const PAGE_COMMON = {};
const pageCommon = (v) => PAGE_COMMON[v] || (PAGE_COMMON[v] = uniq(locsOfVol(v).flatMap((id) => LOCATIONS[id].mats.map((m) => m[0]))).filter((id) => MATERIALS[id] && materialRarity(id) === 'common'));

// ------------------------------------------------------------------ the plan (deterministic story)
const PLANS = new Map();
/** Cached plan of an entry: {events[], endFrac, outcome 'complete'|'retreat'|'beaten', loot[], exp, injured{id: min}}.
 *  V9 pages 2-4: + enc {n (encounter slots), specials (visitors / legendaries), after (slots since the last special),
 *  legend (a legendary appeared)}; encounter events carry tier / rarity (+ event id for page events). */
export function planOf(a) {
  const key = `${a.id}|${a.seed}|${a.loc}|${a.stance}|${a.tool ? 1 : 0}|${a.heroes.map((h) => h.id + ':' + h.power).join(',')}|${a.fight}|${a.story}|`
    + `${(a.fights || []).map((f) => f.r + (f.loot ? f.loot.length : 0)).join('')}|${JSON.stringify(a.perks || {})}|${a.power}|${a.enc ? JSON.stringify(a.enc) : ''}`;
  let P = PLANS.get(key);
  if (!P) { P = buildPlan(a); if (PLANS.size > 200) PLANS.clear(); PLANS.set(key, P); }
  return P;
}
const FIND_POOL = [
  ['wooden_box', 4, 1], ['rice_ball', 3, 1], ['stamina_cookie', 3, 1], ['exp_scroll_small', 3, 1], ['gold_pouch', 2, 2],
  ['key_bronze', 2, 2], ['minor_stamina_potion', 2, 1], ['material_crate', 2, 3], ['key_silver', 1, 4], ['silver_box', 1, 3], ['exp_scroll', 1, 3],
];
function weighted(R, list) {   // [[x, w], ...]
  const tot = list.reduce((s, x) => s + Math.max(0, x[1]), 0) || 1;
  let r = R() * tot;
  for (const x of list) { r -= Math.max(0, x[1]); if (r <= 0) return x[0]; }
  return list[list.length - 1][0];
}
function buildPlan(a) {
  const L = LOCATIONS[a.loc], T = EXP_TYPES[L.type];
  const K = a.perks || {}, S0 = STANCES[a.stance] || STANCES.balanced;
  const TR = tripTrait(a.heroes, 'rare', true);   // MERCHANT +20 % / HUNTER +30 % rare finds (summed over the party)
  const S = K.calm && S0.id === 'cautious' ? Object.assign({}, S0, { lootMul: Math.max(1, S0.lootMul) }) : S0;   // V9 perk 'calm'
  const R = makeRand((a.seed ^ hashStr(a.loc)) >>> 0);
  const pick = (list) => list[Math.floor(R() * list.length) % list.length];
  const ri = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
  const ids = a.heroes.map((h) => h.id);
  const tot = (k) => a.heroes.reduce((s, h) => s + (+h[k] || 0), 0);
  const str = tot('str'), agi = tot('agi'), int = tot('int'), luk = tot('luk');
  // V9: the map page (Volume) of the place: its loot multiplier, log lines and encounter snapshot (page 1 = classic)
  const V = L.vol || 1, VL = V > 1 ? EXP_LINES_V[V] || null : null, volLoot = (VOL_SCALE[V] || VOL_SCALE[1]).loot;
  const line = (k) => (VL && R() < 0.7 && VL[k] ? pick(VL[k]) : pick(EXP_LINES[k]));   // a page line 70 % of the time
  const vary = (k, n) => varyLine(volLines(V, k), a.seed, n);
  const enc = V > 1 ? a.enc || { res: L.npcs.slice(), guests: [], wander: [], visitors: [], pity: 0, legendOk: false } : null;
  const D = L.danger, dMul = (1 + 0.3 * (D - 1)) * volLoot;
  const coastMul = L.region === 'coast' ? 1 + (K.coast || 0) : 1;
  const manual = a.fight === 'ask', storyBeat = a.story ? BEAT_BY_ID[a.story] : null;
  let fightK = 0, pause = null;
  const loot = new Map(), gear = [];
  let hp = 1, wins = 0, losses = 0, expBonus = 0, npcN = 0, roomWins = 0;
  const usedNpc = new Set(), injured = {}, events = [];
  const heroVars = () => {
    const i = ri(0, ids.length - 1), j = ids.length > 1 ? (i + ri(1, ids.length - 1)) % ids.length : i;
    return { hero: heroName(ids[i]), hero2: heroName(ids[j]), heroId: ids[i] };
  };
  const add = (id, n, evLoot) => {
    n *= id === GOLD_ID ? (1 + (K.gold || 0)) * volLoot : id === MOON_ID ? 1 + (K.moon || 0) : id === STAR_ID ? 1 : coastMul;   // camp NPC perks (V9: page loot)
    n = Math.max(0, Math.round(n));
    if (n > 0) { loot.set(id, (loot.get(id) || 0) + n); evLoot.push({ id, n }); }
    return n;
  };
  const addGear = (g, evLoot) => { if (!g) return; gear.push(g); evLoot.push(g); };   // NO_OLD_GEAR: null
  const gearName = (g) => !g ? '' : `${(RARITIES[g.rarity] || RARITIES.common).name} ${itemName(g)}`;
  const injure = (chance, ev) => {
    for (const id of ids) {
      if (injured[id] || R() >= chance) continue;
      injured[id] = Math.max(1, Math.round((10 + 10 * D) * (0.7 + 0.6 * R()) * (1 - (K.heal || 0))));
      (ev.injured || (ev.injured = [])).push(id);
    }
  };
  // V9 perks: 'tactics' (Lan Ying) the party counts +10 % in auto battles; 'ink' (Smudge) V9 / story foes -10 %
  const powK = 1 + (K.tactics || 0);
  const fight = (foeId, rec = L.rec) => {   // -> {win, ratio, hpLoss}
    const F = FOES[foeId] || FOES.slimes;
    const inkK = K.ink && ((F.vol || 1) > 1 || STORY_FOES[foeId]) ? 1 - K.ink : 1;
    const enemy = rec * F.pow * inkK * (0.55 + 0.4 * R());   // the recommended power wins most fights (V9: recs are page-absolute)
    const ratio = (a.power * powK * (0.6 + 0.4 * hp)) / Math.max(1, enemy);
    // ~92 % at even odds, falling fast below (x0.8 power ~ 60 %, x0.6 ~ 28 %), 98 % cap
    const pWin = ratio >= 1 ? Math.min(0.98, 0.92 + (ratio - 1) * 0.3) : Math.max(0.04, 0.92 - (1 - ratio) * 1.6);
    const win = R() < pWin;
    const hpLoss = win ? clamp((0.18 / ratio) * S.hurtMul * (0.6 + 0.8 * R()), 0.03, 0.5) : 1;
    return { win, ratio, hpLoss };
  };
  const applyEffect = (eff, ev) => {
    const v = ev.vars;
    if (eff.gold) v.n = add(GOLD_ID, ri(eff.gold[0], eff.gold[1]) * S.lootMul, ev.loot) || v.n;
    if (eff.items) for (const [id, lo, hi] of eff.items) { const n = add(id, ri(lo, hi), ev.loot); if (v.item == null) { v.item = id; if (v.n == null) v.n = n; } }
    if (eff.oneOf) { const [id, lo, hi] = pick(eff.oneOf); v.n = add(id, ri(lo, hi) * S.lootMul, ev.loot); v.item = id; }
    if (eff.loc) { const id = weighted(R, L.mats); v.n = add(id, eff.loc * (0.8 + 0.5 * R()) * dMul, ev.loot); v.item = id; }
    if (eff.pick) { const id = pick(eff.pick); add(id, 1, ev.loot); v.item = id; if (v.n == null) v.n = 1; }
    if (eff.moon) v.n = add(MOON_ID, ri(eff.moon[0], eff.moon[1]), ev.loot);
    if (eff.star && OLD_TRIP_LOOT) add(STAR_ID, eff.star, ev.loot);
    if (eff.gear && OLD_TRIP_LOOT) { const g = rollEquipment(R, { rarity: eff.gear }); addGear(g, ev.loot); v.gear = gearName(g); }
    if (eff.exp) { expBonus += eff.exp; if (v.n == null) v.n = eff.exp; }
    if (eff.heal) hp = Math.min(1, hp + eff.heal);
    if (eff.hurt) hp = Math.max(0.08, hp - eff.hurt);
    if (eff.injure) injure(eff.injure * S.injuryMul, ev);
  };
  // V9 §11b: encounter slots of a page 2-4 trip (tiers from the entry's snapshot; page events; pity; legendary / day)
  const pageEv = enc ? EVENTS_V[V] || {} : {};
  const evIds = Object.keys(pageEv).filter((id) => pageEv[id].rarity !== 'legendary' && (pageEv[id].types || []).includes(L.type));
  const legend = enc ? Object.keys(pageEv).find((id) => pageEv[id].rarity === 'legendary' && (pageEv[id].types || []).includes(L.type)) || null : null;
  let pity = enc ? enc.pity || 0 : 0, encN = 0, specials = 0, after = 0, legendHit = false;
  const left = (list) => list.filter((n) => !usedNpc.has(n));
  const encPools = () => ({
    resident: left(enc.res), guest: left(enc.guests), wanderer: left(enc.wander), visitor: left(enc.visitors),
    legendary: enc.legendOk && legend && !legendHit ? [legend] : [],
  });
  const encLeft = () => { const P = encPools(); return ENC_TIER_ORDER.some((t) => P[t].length) || left(evIds).length > 0; };
  const encPick = () => {   // -> {id, tier, event}
    const P = encPools(), evs = left(evIds);
    let tier = null;
    if (pity >= ENC_PITY && P.visitor.length) tier = 'visitor';   // pity: a rare visitor is guaranteed
    else {
      const w = ENC_TIER_ORDER.filter((t) => P[t].length).map((t) => [t, ENC_TIERS[t] * (K.gossip && (t === 'visitor' || t === 'legendary') ? 2 : 1)]);
      if (w.length) tier = weighted(R, w);
    }
    let out;
    if (tier === 'legendary') out = { id: legend, tier, event: true };
    else if (evs.length && (!tier || (tier !== 'visitor' && R() < 0.25))) out = { id: weighted(R, evs.map((id) => [id, EV_RARITY_W[pageEv[id].rarity] || 9])), tier: 'event', event: true };
    else out = { id: pick(P[tier]), tier, event: false };
    encN += 1;
    if (tier === 'visitor' || tier === 'legendary') { pity = 0; after = 0; specials += 1; } else { pity += 1; after += 1; }
    if (tier === 'legendary') legendHit = true;
    return out;
  };
  // event slots
  const nEv = clamp(3 + Math.round(Math.log2(Math.max(1, L.minutes / 5)) * 0.85), 3, 8) + (K.lamp && L.minutes >= 60 ? 1 : 0);   // V9 perk 'lamp'
  const ats = [];
  for (let i = 0; i < nEv; i++) ats.push(Math.min(0.95, ((i + 0.3 + 0.45 * R()) / nEv) * 0.94 + 0.03));
  const weights = Object.entries(T.events).map(([k, w]) => [k, k === 'battle' ? w * S.fightW : k === 'rare' ? w * (1 + (K.rare || 0) + TR) : k === 'npc' && K.gossip ? w * (1 + K.gossip) : w]);
  const storySlot = storyBeat || (a.hunt && FOES[a.hunt]) ? Math.floor(nEv / 2) : -1;   // a story battle / an Explore hunt always happens half way
  const avoid = S.avoid * (K.hush && a.stance !== 'greedy' ? 1 + K.hush : 1);   // V9 perk 'hush'
  events.push({ at: 0, kind: 'depart', tone: 'info', key: line('depart'), vars: Object.assign(heroVars(), { place: L.name }), loot: [] });
  let outcome = 'complete', endFrac = 1;
  const coast = L.region === 'coast';
  for (let i = 0; i < nEv; i++) {
    let kind = weighted(R, weights);
    if (kind === 'npc' && (!EXPLORE_NPCS || npcN >= 2 || !(enc ? encLeft() : L.npcs.some((n) => !usedNpc.has(n))))) kind = 'rest';
    if (i === storySlot) kind = 'battle';
    if (kind === 'battle' && !EXPLORE_TRIP_FIGHTS) kind = 'mine';
    if (kind === 'battle' && a.hunt && i !== storySlot) kind = 'mine';   // a hunt trip fights only its pack leader   // trips with no fights at all (switch)   // no old-game trip fights: a gathering stop instead
    const ev = { at: ats[i], kind, tone: 'good', vars: heroVars(), loot: [] };
    const v = ev.vars;
    switch (kind) {
      case 'mine': {
        const id = weighted(R, L.mats);
        v.n = add(id, (2 + R() * 3) * (1 + str / 60) * (a.tool ? 1 + PICKAXE_BONUS : 1) * (1 + (K.ore || 0)) * S.lootMul * dMul, ev.loot); v.item = id;
        if (R() < 0.3) add(pick(['crystal_shard', 'copper_ore', 'iron_ore']), ri(1, 2), ev.loot);
        ev.key = line(a.tool ? 'mineTool' : 'mine');
        break;
      }
      case 'gather': case 'relic': case 'village': {
        const id = weighted(R, L.mats);
        const base = kind === 'gather' ? (3 + R() * 3) * (1 + (agi + int) / 120) : kind === 'relic' ? (1 + R() * 2.5) * (1 + (int + luk) / 100) : 2 + R() * 3;
        v.n = add(id, base * S.lootMul * dMul * (kind === 'relic' ? 1 : 1 + (K.gather || 0)), ev.loot); v.item = id;
        if (kind === 'relic' && R() < 0.35) add(GOLD_ID, ri(L.gold[0], L.gold[1]) * 0.5 * S.lootMul, ev.loot);
        ev.key = line(coast && R() < 0.6 ? 'coast' : kind);
        break;
      }
      case 'shrine': {
        v.n = add(MOON_ID, (2 + R() * 3) * (1 + 0.3 * (D - 1)) * S.lootMul, ev.loot);
        hp = Math.min(1, hp + 0.2);
        ev.key = line('shrine'); ev.tone = 'moon';
        break;
      }
      case 'find': {
        const r = R();
        if (r < 0.45) { v.n = add(GOLD_ID, ri(L.gold[0], L.gold[1]) * S.lootMul, ev.loot); ev.key = line('gold'); }
        else if (r < 0.8) {
          const id = weighted(R, FIND_POOL.filter((x) => x[2] <= D).map((x) => [x[0], x[1]]));
          add(id, 1, ev.loot); v.item = id; v.n = 1; ev.key = line('chest');
        } else if (R() < EXP_STAR_RATE) { v.n = add('star_shard', ri(1, 2), ev.loot); v.item = 'star_shard'; ev.key = line('shard'); }
        else { v.n = add(GOLD_ID, ri(L.gold[0], L.gold[1]) * S.lootMul, ev.loot); ev.key = line('gold'); }   // the other 80%: gold instead
        break;
      }
      case 'rare': {
        ev.tone = 'rare';
        const k = OLD_TRIP_LOOT ? weighted(R, [['star', (0.8 + luk / 60) * S.rareMul * EXP_STAR_RATE], ['treat', 2], ['gear', 2 * S.rareMul], ['shard', 1.5 * EXP_STAR_RATE]]) : weighted(R, [['treat', 2 + 1.5 * (1 - EXP_STAR_RATE)], ['shard', 1.5 * EXP_STAR_RATE]]);   // no Star Tokens / old wearables
        if (k === 'star') { add(STAR_ID, 1, ev.loot); ev.key = line('star'); }
        else if (k === 'treat') { const id = pick(['pet_treat', 'pet_treat', 'honey_jar']); add(id, 1, ev.loot); v.item = id; ev.key = line('treat'); }
        else if (k === 'gear') {
          const g = rollEquipment(R, { act: clamp(D - 2, 0, 2), difficulty: D >= 4 ? 'hard' : 'normal', bonus: a.stance === 'greedy' ? 1 : 0, min: D >= 3 ? 'rare' : 'common' });
          addGear(g, ev.loot); v.gear = gearName(g); ev.key = line('gear');
        } else { v.n = add('star_shard', ri(2, 4), ev.loot); v.item = 'star_shard'; ev.key = line('shard'); }
        break;
      }
      case 'battle': {
        const story = i === storySlot ? storyBeat : null, sb = story && story.objective && story.objective.battle;
        const hunt = i === storySlot && !sb && a.hunt && FOES[a.hunt] ? a.hunt : null;   // chapter 2 hunt: the pack leader, never sneaked past
        const foes = L.foes.filter((f) => !(FOES[f] && FOES[f].exd === 'bandit') || ALL_ENEMIES.bb_saber);   // bandits only once their art / data is installed
        const foe = sb ? sb.foe : hunt || pick(foes.length ? foes : L.foes);
        v.foe = FOES[foe] ? FOES[foe].name : foe; ev.foe = foe;
        if (!sb && !hunt && R() < avoid) { ev.kind = 'sneak'; ev.tone = 'info'; ev.key = line('sneak'); break; }
        const f = fight(foe, sb ? sb.rec : L.rec);
        if (manual || sb || hunt) {   // Explore v2: the player decides this battle (room fight or auto-resolve)
          const k = fightK++, res = a.fights && a.fights[k];
          Object.assign(ev, { manual: true, fightK: k, story: story ? story.id : null, rec: sb ? sb.rec : L.rec });
          if (!res) {
            Object.assign(ev, { kind: 'fight', pending: true, tone: 'alert', key: line(sb ? 'storyAmbush' : 'ambush') });
            pause = { k, at: ev.at, foe, story: ev.story, rec: ev.rec };
            break;
          }
          ev.how = res.r;
          const won = res.r === 'auto' ? f.win : res.r === 'win';
          ev.won = won;
          if (won) {
            wins += 1; expBonus += (res.r === 'win' ? 25 : 10) * D;
            if (res.r === 'win') roomWins += 1;
            hp = Math.max(0.05, hp - (res.r === 'win' ? 0.06 : f.hpLoss));
            ev.key = line(res.r === 'win' ? (sb ? 'storyWin' : 'fightWin') : 'fightAuto');
            const F = FOES[foe] || FOES.slimes, mul = (res.r === 'win' ? 1.5 : 0.7) * S.lootMul * dMul;
            for (let q = 0; q < 1 + (R() < 0.45 ? 1 : 0); q++) { const id = weighted(R, F.loot); add(id, ri(1, 3) * mul, ev.loot); }
            if (F.gear) for (const [gid, ch] of F.gear) if (R() < ch * (res.r === 'win' ? 1 : 0.6) * (1 + TR)) add(gid, 1, ev.loot);   // rare set gear (bandits: cloak / ring)
            if (F.gold) add(GOLD_ID, ri(L.gold[0], L.gold[1]) * F.gold * (res.r === 'win' ? 1.5 : 0.7) * S.lootMul, ev.loot);
            for (const x of res.loot || []) { if (x && x.base) addGear(x, ev.loot); else if (x && x.id) add(x.id, x.n || 1, ev.loot); }
            if (res.r === 'auto') injure(Math.min(0.3, ((0.025 * D) / (f.ratio * f.ratio) + (hp < 0.3 ? 0.1 : 0)) * S.injuryMul), ev);
          } else {
            losses += 1; hp = 0;
            ev.kind = 'defeat'; ev.tone = 'bad'; ev.terminal = true; ev.key = line('battleLose');
            injure(Math.min(0.9, (res.r === 'lose' ? 0.3 : 0.45) * S.injuryMul + 0.15), ev);
          }
          break;
        }
        if (f.win) {
          wins += 1; expBonus += 10 * D;
          hp = Math.max(0.05, hp - f.hpLoss);
          ev.key = line(f.hpLoss > 0.3 ? 'battleClose' : 'battleWin');
          const F = FOES[foe];
          for (let k = 0; k < 1 + (R() < 0.45 ? 1 : 0); k++) { const id = weighted(R, F.loot); add(id, ri(1, 3) * S.lootMul * dMul, ev.loot); }
          if (F.gear) for (const [gid, ch] of F.gear) if (R() < ch * 0.6 * (1 + TR)) add(gid, 1, ev.loot);   // rare set gear on auto fights too (60 % of a room win's chance)
          if (F.gold) add(GOLD_ID, ri(L.gold[0], L.gold[1]) * F.gold * S.lootMul, ev.loot);
          injure(Math.min(0.3, ((0.025 * D) / (f.ratio * f.ratio) + (hp < 0.3 ? 0.1 : 0)) * S.injuryMul), ev);
        } else {
          losses += 1; hp = 0;
          ev.kind = 'defeat'; ev.tone = 'bad'; ev.terminal = true; ev.key = line('battleLose');
          injure(Math.min(0.9, 0.45 * S.injuryMul + 0.15), ev);
        }
        break;
      }
      case 'npc': {
        // page 1: a resident of the place; pages 2-4 (V9): a tier roll (resident / guest / wanderer / visitor / legendary)
        // or a page event (EVENTS_V: no NPC behind it, ev.npc = null, ev.event = its id)
        const pk = enc ? encPick() : null;
        const npcId = pk ? pk.id : pick(L.npcs.filter((n) => !usedNpc.has(n)));
        usedNpc.add(npcId); npcN += 1;
        const N = pk && pk.event ? pageEv[npcId] : ENC_NPCS[npcId], c = N.choices[S.choice] || N.choices[1];
        let okRes = true;
        if (c.fight) { const f = fight(c.fight); okRes = f.win; if (f.win) { hp = Math.max(0.08, hp - f.hpLoss * 0.6); wins += 1; } }
        else if (c.chance != null) okRes = R() < Math.min(0.9, c.chance + luk / 400);
        const eff = okRes ? c.ok : (c.fail || c.ok);
        Object.assign(ev, { npc: npcId, choice: S.choice, ok: okRes, intro: N.intro, label: c.label, key: eff.line, tone: okRes ? 'npc' : 'bad' });
        if (pk && pk.event) Object.assign(ev, { npc: null, event: npcId, tier: pk.tier, rarity: N.rarity || 'common' });
        else if (pk) Object.assign(ev, { tier: pk.tier, rarity: TIER_RARITY[pk.tier] || 'common', intro: (NPC_INTRO_V[V] && NPC_INTRO_V[V][npcId]) || N.intro });
        applyEffect(eff, ev);
        break;
      }
      default: {   // rest
        ev.kind = 'rest'; ev.tone = 'info'; hp = Math.min(1, hp + 0.15 + (K.feast || 0)); ev.key = line('rest');   // V9 perk 'feast'
      }
    }
    if (ev.injured && !ev.terminal) events.push(ev, { at: ev.at, kind: 'injury', tone: 'bad', key: vary('injury', events.length), vars: { hero: ev.injured.map(heroName).join(' & ') }, loot: [] });
    else events.push(ev);
    if (pause) break;   // waiting for the player: the rest of the trip is planned once this battle is resolved
    if (ev.terminal) {
      outcome = 'beaten'; endFrac = Math.min(1, ev.at + 0.08);
      if (ev.injured) events.push({ at: ev.at, kind: 'injury', tone: 'bad', key: vary('injury', events.length), vars: { hero: ev.injured.map(heroName).join(' & ') }, loot: [] });
      events.push({ at: endFrac, kind: 'home', tone: 'bad', key: line('homeBeaten'), vars: heroVars(), loot: [] });
      break;
    }
    if (S.retreat > 0 && hp < S.retreat && i < nEv - 1) {
      outcome = 'retreat'; endFrac = Math.min(1, ev.at + 0.08);
      events.push({ at: Math.min(endFrac, ev.at + 0.02), kind: 'retreat', tone: 'warn', terminal: true, key: vary('retreat', i), vars: heroVars(), loot: [] });
      break;
    }
  }
  if (pause) outcome = 'paused';
  if (outcome !== 'beaten' && !pause) {
    const ev = { at: endFrac, kind: 'home', tone: 'good', vars: heroVars(), loot: [] };
    ev.vars.n = add(GOLD_ID, ((L.gold[0] + L.gold[1]) / 2) * (0.6 + nEv * 0.12) * S.lootMul * (outcome === 'retreat' ? 0.5 : 1), ev.loot);
    ev.key = line('home');
    events.push(ev);
  }
  if (K.sketch && !pause) {   // V9 perk 'sketch' (Dot): a common material of the page on every trip home (own RNG)
    const mats = pageCommon(V), home = events[events.length - 1];
    if (mats.length && home && home.kind === 'home') {
      const Rs = makeRand((a.seed ^ hashStr('sketch|' + a.loc)) >>> 0);
      const id = mats[Math.floor(Rs() * mats.length) % mats.length], n = 3 + Math.floor(Rs() * 4);
      loot.set(id, (loot.get(id) || 0) + n); home.loot.push({ id, n, sketch: true });
    }
  }
  const base = Math.round(L.minutes * 5 * (0.8 + 0.4 * D));
  const drill = 1;   // V9 perk 'drill' (Momo) is granted once, right after the won room (explore_battle.js drillExp) - not here
  const exp = Math.max(1, Math.round((Math.round(base * endFrac * (outcome === 'beaten' ? 0.5 : outcome === 'retreat' ? 0.8 : 1)) + expBonus) * (1 + (K.exp || 0)) * drill));
  const order = (x) => (x.id === GOLD_ID ? 0 : x.id === STAR_ID ? 1 : x.id === MOON_ID ? 2 : 3);
  const lootList = [...loot].map(([id, n]) => ({ id, n })).sort((x, y) => order(x) - order(y));
  const P = { events, endFrac, outcome, loot: lootList.concat(gear), exp, injured, wins, losses, hp, pause };
  if (enc) P.enc = { n: encN, specials, after, legend: legendHit };
  return P;
}

/** Where a trip stands at `now`: {frac (0..endFrac), barFrac (0..1), done, events (revealed so far), last, remainMs,
 *  returning (beaten / retreat already revealed), paused (waiting at an unresolved battle: pending = plan.pause), plan}.
 *  Explore v2 time: the trip clock stops at an unresolved battle and resumes from the moment it was resolved
 *  (fights[k].t), so the remaining part of the trip still takes its full time. Clock before the start = nothing yet. */
export function progressOf(a, now = Date.now()) {
  const P = planOf(a), dur = a.dur, fights = a.fights || [];
  let segStart = a.start, segFrac = 0, frac = null, paused = false;
  for (const ev of P.events) {   // resolved manual battles, in order: the clock restarts when each was resolved
    if (!ev.manual || ev.pending) continue;
    const res = fights[ev.fightK];
    if (!res) break;
    const reach = segStart + (ev.at - segFrac) * dur;
    if (now < reach) { frac = segFrac + (now - segStart) / dur; break; }
    segStart = Math.max(reach, Math.min(now, +res.t || reach)); segFrac = ev.at;
  }
  if (frac == null) {
    if (P.pause) {
      const reach = segStart + (P.pause.at - segFrac) * dur;
      if (now >= reach) { frac = P.pause.at; paused = true; } else frac = segFrac + (now - segStart) / dur;
    } else frac = segFrac + (now - segStart) / dur;
  }
  frac = clamp(frac, 0, P.pause ? P.pause.at : P.endFrac);
  const done = !P.pause && frac >= P.endFrac - 1e-9;
  const events = P.events.filter((ev) => ev.at <= frac + 1e-9);
  const returning = !done && events.some((ev) => ev.terminal);
  const endAt = segStart + ((returning || done ? P.endFrac : 1) - segFrac) * dur;
  return {
    frac, barFrac: done ? 1 : clamp(frac / (returning ? P.endFrac : 1), 0, 1), done, events, paused, pending: paused ? P.pause : null,
    last: events[events.length - 1] || null, remainMs: done || paused ? 0 : Math.max(0, endAt - now), returning, plan: P,
  };
}

// ------------------------------------------------------------------ claiming
function mergeInto(list, x) {
  if (x.base) { list.push(x); return; }
  const s = list.find((y) => !y.base && y.id === x.id);
  if (s) s.n += x.n; else list.push({ id: x.id, n: x.n });
}
/** Store loot entries: gear / stacks into the bag, Silver Tokens into save.feathers. -> {got, over, moon} (over = no room) */
function storeAll(game, p, list) {
  const got = [], over = [];
  let moon = 0;
  for (const x of list) {
    if (x.id === MOON_ID) { moon += x.n; continue; }
    if (EX_GEAR[x.id]) {   // set gear (bandit cloak / ring): into the wearable bag like crafted pieces (game/hunt_equip.js)
      const b = loadBag('yt', p); b.gear = b.gear || {}; b.gear[x.id] = (b.gear[x.id] || 0) + x.n; saveBag(b, 'yt', p, game);
      got.push({ id: x.id, n: x.n }); continue;
    }
    const it = x.base ? { base: x.base, slot: x.slot, rarity: x.rarity, stats: Object.assign({}, x.stats) } : { id: x.id, n: x.n };
    const want = x.base ? 1 : x.n;
    const k = storeEntry(p, it);
    if (k > 0) got.push(x.base ? it : { id: x.id, n: k });
    if (k < want) over.push(x.base ? it : { id: x.id, n: want - k });
  }
  if (moon && game && game.save) game.save.feathers = (+game.save.feathers || 0) + moon;
  return { got, over, moon };
}
/**
 * Bring a returned party home: loot into the bag (overflow -> the claim box), hero EXP, injuries, newly revealed
 * neighbours, a log entry. -> {ok, log, got, over, exp[], moon, unlocked[]} | {ok:false, reason:'none'|'busy', remainMs}
 */
export function claimExpedition(game, p, entryId, now = Date.now()) {
  const e = syncClock(p, now);
  const idx = e.active.findIndex((x) => x.id === entryId);
  if (idx < 0) return { ok: false, reason: 'none' };
  const a = e.active[idx], pr = progressOf(a, now);
  if (!pr.done) return { ok: false, reason: 'busy', remainMs: pr.remainMs };
  const P = pr.plan, L = LOCATIONS[a.loc];
  const st = storeAll(game, p, P.loot);
  for (const x of st.over) mergeInto(e.claim, x);
  const exp = a.heroes.map((h) => addHeroExp(p, h.id, P.exp));
  for (const id in P.injured) e.injured[id] = now + (P.injured[id] * MIN_MS) / (a.speed || 1);
  if (!e.scouted.includes(a.loc)) e.scouted.push(a.loc);
  const unlocked = [];
  for (const nb of L.links) if (nb !== CAMP_ID && LOCATIONS[nb] && !e.unlocked.includes(nb)) { e.unlocked.push(nb); unlocked.push(nb); }
  const events = P.events.slice();
  if (unlocked.length) events.push({ at: P.endFrac, kind: 'discover', tone: 'rare', key: varyLine(volLines(L.vol || 1, unlocked.length === 1 ? 'discover1' : 'discover'), a.seed, e.logs.length), vars: { place: L.name, n: unlocked.length }, loot: [] });
  // V9 §11b: encounter pity (slots since the last rare visitor / legendary) and the legendary of the day
  if (P.enc) {
    e.encPity = P.enc.specials ? P.enc.after : (e.encPity || 0) + P.enc.n;
    if (P.enc.legend) e.lastLegendDay = dayKey(now);
  }
  // Explore v2: quest / story counters, NPCs met on the way (bonds), story beats reached
  if (P.outcome !== 'beaten') e.visits[a.loc] = (e.visits[a.loc] || 0) + 1;
  const expBeat = P.outcome !== 'beaten' ? expTripBack(p, a.loc) : null;
  if (P.outcome !== 'beaten') expTownsfolkTrip(p, a.loc, P.events);   // townsfolk quests: trips / wins count
  const movedIn = expTownsfolkTry(game, p);   // a quest done -> that townsfolk moves into the camp
  if (P.wins) e.wins[a.loc] = (e.wins[a.loc] || 0) + P.wins;
  const bonds = [];
  for (const ev of P.events) if (ev.kind === 'npc' && ev.npc) { const r = meetNpc(p, ev.npc, { choice: ev.choice, now }); bonds.push(Object.assign({ id: ev.npc }, r)); }
  const story = advanceStory(game, p, now);
  const log = {
    id: a.id, loc: a.loc, heroes: a.heroes.map((h) => ({ id: h.id, level: h.level, power: h.power })), power: a.power, stance: a.stance,
    tool: a.tool, outcome: P.outcome, start: a.start, dur: a.dur, end: a.start + a.dur * P.endFrac, claimedAt: now,
    events, loot: P.loot, exp: exp.map((r) => ({ heroId: r.heroId, gained: r.gained, oldLevel: r.oldLevel, newLevel: r.newLevel, levels: r.levels })),
    expEach: P.exp, injured: Object.keys(P.injured), unlocked, over: st.over.map((x) => (x.base ? x : { id: x.id, n: x.n })), moon: st.moon,
    bonds: bonds.map((b) => ({ id: b.id, first: b.first, gained: b.gained, liked: b.liked })), story: story.map((b) => b.id),
  };
  e.logs.push(log);
  if (e.logs.length > LOG_KEEP) e.logs.splice(0, e.logs.length - LOG_KEEP);
  e.active.splice(idx, 1);
  e.stats.returned += 1;
  if (P.outcome === 'beaten') e.stats.beaten += 1; else e.stats.won += 1;
  questEvent(p, 'exp_claim', 1, now);
  persist(game);
  return { ok: true, log, got: st.got, over: st.over, exp, moon: st.moon, unlocked, bonds, story, expBeat, movedIn };
}
/** Move the claim box into the bag (what still does not fit stays). -> {got, left} */
export function claimBox(game, p) {
  const e = expOf(p);
  const st = storeAll(game, p, e.claim);
  e.claim = [];
  for (const x of st.over) mergeInto(e.claim, x);
  persist(game);
  return { got: st.got, left: e.claim.length, moon: st.moon };
}

// ------------------------------------------------------------------ upgrades / workshop / healing
/**
 * Upgrade Explore = Margaret's Town Friendship (replaces the old gold + items camp upgrade).
 * -> {level, max, parties, next: {level, parties} | null, rows: [{id, need, given, have}], pct, ok (heart full)}
 */
export function upgradeInfo(p) {
  expOf(p);
  const lv = clamp(exploreLevel(p), 1, MAX_CAMP), cur = CAMP_LEVELS[lv], next = CAMP_LEVELS[lv + 1] || null;
  const ti = townInfo(p, 'margaret');
  return { level: lv, max: MAX_CAMP, parties: cur.parties, next, rows: next ? ti.rows : [], gold: null, pct: ti.pct, ok: !!next && ti.ready };
}
/** Level up Margaret's friendship (needs a full heart) = Explore Lv + 1. */
export function upgradeCamp(game, p) {
  const u = upgradeInfo(p);
  if (!u.next) return { ok: false, reason: 'max', msg: 'Explore is fully upgraded!' };
  if (!u.ok) return { ok: false, reason: 'cost', msg: 'Fill Margaret\'s friendship heart to 100% first.' };
  const r = townLevelUp(game, p, 'margaret');
  if (!r.ok) return { ok: false, reason: 'cost', msg: r.msg };
  persist(game);
  return { ok: true, level: expOf(p).camp, parties: maxParties(p) };
}
export function pickaxeInfo(p) {
  const rows = PICKAXE_RECIPE.map(([id, need]) => ({ id, need, have: countOf(p, id) }));
  return { have: countOf(p, PICKAXE_ID), rows, ok: rows.every((r) => r.have >= r.need) };
}
export function craftPickaxe(game, p) {
  const info = pickaxeInfo(p);
  if (!info.ok) return { ok: false, msg: 'Needs ' + info.rows.map((r) => `${r.need} ${itemName(r.id)}`).join(' + ') + '.' };
  if (storeEntry(p, { id: PICKAXE_ID, n: 1 }) < 1) return { ok: false, msg: 'The bag is full!' };
  for (const r of info.rows) removeId(null, p, r.id, r.need);
  persist(game);
  return { ok: true, have: countOf(p, PICKAXE_ID) };
}
export function healHero(game, p, heroId, now = Date.now()) {
  const e = syncClock(p, now);
  if (!e.injured[heroId]) return { ok: false, msg: 'Not injured.' };
  if (countOf(p, 'herb') < HEAL_HERBS) return { ok: false, msg: `Healing needs ${HEAL_HERBS} Herbs.` };
  removeId(null, p, 'herb', HEAL_HERBS);
  delete e.injured[heroId];
  persist(game);
  return { ok: true };
}
/** Debug (?expspeed / F9 in the map): every running trip finishes now (pending battles are auto-resolved). */
export function debugFinish(p, now = Date.now()) {
  for (const a of expOf(p).active) {
    a.start = Math.min(a.start, now - a.dur * 2 - 1);
    for (let i = 0; i < 12; i++) {
      const P = planOf(a);
      if (!P.pause) break;
      (a.fights || (a.fights = []))[P.pause.k] = { r: 'auto', t: a.start + 1, hero: null, loot: [] };
    }
  }
}

/** Debug / screenshots (?expdemo=1): a lived-in expedition state once per adventurer — a few levelled heroes, camp
 *  Lv 2, explored places, one old report, one party back home, one out exploring, an injured hero, pickaxes. */
/** (demo seeding never marks items NEW) */
export function seedDemo(...a) { return withoutNew(() => seedDemo_(...a)); }
function seedDemo_(game, p, now = Date.now(), variant = 1) {
  const e = expOf(p);
  if (e.demo) return false;
  e.demo = 1;
  for (const [id, lv] of [['fen', 9], ['gus', 7], ['mira', 8], ['brakka', 10], ['yuki', 6], ['rosa', 5], ['garrick', 4], ['sora', 6]]) {
    if (!HEROES[id] || id === p.heroId) continue;
    const h = heroData(p, id);
    if (h.level < lv) { h.level = lv; h.exp = 0; h.ap += (lv - 1) * 2; }
  }
  e.camp = Math.max(e.camp, 2);
  for (const [id, n] of [['iron_ore', 14], ['wood', 22], ['herb', 7], ['crystal_shard', 4], [PICKAXE_ID, 2]]) storeEntry(p, { id, n });
  p.gold = Math.max(+p.gold || 0, 1450);
  const old = startExpedition(game, p, 'thicket', ['brakka', 'yuki', 'rosa'].filter((id) => id !== p.heroId), { fight: 'auto', now: now - 3 * 3600000, seed: 11, stance: 'balanced' });
  if (old.ok) claimExpedition(game, p, old.entry.id, now - 2 * 3600000);
  const h1 = startExpedition(game, p, 'harbor', ['sora', 'gus'].filter((id) => id !== p.heroId), { fight: 'auto', now: now - 2 * 3600000, seed: 21, stance: 'cautious' });
  if (h1.ok) claimExpedition(game, p, h1.entry.id, now - 3600000);
  if (+variant !== 2) startExpedition(game, p, 'quarry', ['fen', 'gus'].filter((id) => id !== p.heroId), { fight: 'auto', now: now - 6 * MIN_MS, seed: 3, stance: 'greedy', tool: true });
  startExpedition(game, p, 'ruins', ['mira', 'garrick', 'brakka'].filter((id) => id !== p.heroId), { fight: 'auto', now: now - 11 * MIN_MS, seed: 8, stance: 'balanced' });
  e.injured.rosa = now + 26 * MIN_MS;
  if (+variant === 4) {   // Explore v2: the story battle at Tanglewood is waiting for the player (red "!" + Fight card)
    e.camp = MAX_CAMP;
    if (e.story.beat < 1) { e.story.beat = 1; e.story.seen = 1; meetNpc(p, 'pup', { story: true, now }); }
    const sb = BEAT_BY_ID.c1_pup;
    const ids = ['yuki', 'sora', 'zhangfei'].filter((id) => id !== p.heroId);
    let seed = 77;
    for (let sd = 77; sd < 400; sd++) {   // a seed whose FIRST waiting battle is the story battle
      const probe = { id: 'probe4', loc: 'thicket', heroes: ids.map((id) => snapshotHero(p, id)), stance: 'balanced', tool: false, start: 0, dur: 1, seed: sd, speed: 1, fight: 'ask', fights: [], story: 'c1_pup', perks: {} };
      probe.power = probe.heroes.reduce((q, h) => q + h.power, 0);
      const P0 = planOf(probe);
      if (P0.pause && P0.pause.story) { seed = sd; break; }
    }
    const r = startExpedition(game, p, 'thicket', ids, { now: now - 3 * MIN_MS, seed, stance: 'balanced', fight: 'ask' });
    if (r.ok) { const P = planOf(r.entry); if (P.pause) r.entry.start = now - r.entry.dur * P.pause.at - 20000; }
    void sb;
  }
  if (+variant === 3) {   // three parties: back home, exploring, and one beaten at the lair limping home
    e.camp = MAX_CAMP;
    for (const id of ['lair', 'mines']) if (!e.unlocked.includes(id)) e.unlocked.push(id);
    const ids = ['yuki', 'milo'].filter((id) => id !== p.heroId);
    for (let seed = 1; seed < 400; seed++) {
      const probe = { id: 'probe' + seed, loc: 'lair', heroes: ids.map((id) => snapshotHero(p, id)), stance: 'greedy', tool: false, start: 0, dur: 1, seed, speed: 1 };
      probe.power = probe.heroes.reduce((q, h) => q + h.power, 0);
      const P = planOf(probe), hit = P.events.find((ev) => ev.terminal);
      if (P.outcome !== 'beaten' || !hit) continue;
      const dur = LOCATIONS.lair.minutes * MIN_MS, at = (hit.at + P.endFrac) / 2;
      startExpedition(game, p, 'lair', ids, { fight: 'auto', now: now - at * dur, seed, stance: 'greedy' });
      break;
    }
  }
  persist(game);
  return true;
}

export { winStoryBattle };

// ------------------------------------------------------------------ V9: map pages (UI helpers + debug seeds)
/** "Places explored" counter: {n (places scouted), total} over map page v, or over every OPEN page when v is 0. */
export function placesExplored(p, v = 0) {
  const e = expOf(p), pages = v ? [+v] : e.pages.open;
  const ids = ALL_LOCATION_ORDER.filter((id) => pages.includes(volOf(id)));
  return { n: ids.filter((id) => e.scouted.includes(id)).length, total: ids.length };
}
/**
 * Everything the ribbons / column need about map page v: {vol, map (MAPS[v]), volume (VOLUMES[v]), open, cur, fresh
 * (opened, first-open sequence not shown yet), seen, total, unlocked, explored, parties (out on this page), fights
 * (paused at a battle there: red "!"), ready (back home), star (the story objective is on this page), story
 * ({done, total, state} of the volume's beats)}.
 */
export function pageInfo(p, v, now = Date.now()) {
  const e = expOf(p), P = e.pages, ids = locsOfVol(+v);
  const active = e.active.filter((a) => volOf(a.loc) === +v), prog = active.map((a) => progressOf(a, now));
  const oi = objectiveInfo(p);
  return {
    vol: +v, map: MAPS[v] || null, volume: VOLUMES[v] || null, open: P.open.includes(+v), cur: P.cur === +v, fresh: P.justOpened === +v,
    seen: P.seen.includes(+v), total: ids.length, unlocked: ids.filter((id) => e.unlocked.includes(id)).length,
    explored: ids.filter((id) => e.scouted.includes(id)).length, parties: active.length, fights: prog.filter((x) => x.paused).length,
    ready: prog.filter((x) => x.done).length, star: !oi.final && !oi.done && oi.page === +v, story: volumeProgress(p, +v),
  };
}
/** Debug / screenshots (?exppage=N or N:all): open map pages 1..N (first openings counted as shown) and show page N;
 *  ':all' also reveals every place of page N. Idempotent. */
/** (demo seeding never marks items NEW) */
export function seedPageDemo(...a) { return withoutNew(() => seedPageDemo_(...a)); }
function seedPageDemo_(game, p, spec) {
  const e = expOf(p), [ns, mode] = String(spec).split(':');
  const n = clamp(Math.floor(+ns || 1), 1, MAP_ORDER[MAP_ORDER.length - 1]);
  for (const v of MAP_ORDER) if (v <= n) { openPage(null, p, v); markPageSeen(null, p, v); }
  setPage(null, p, n);
  if (mode === 'all') for (const id of locsOfVol(n)) if (!e.unlocked.includes(id)) e.unlocked.push(id);
  persist(game);
  return true;
}
/** Hero levels of a party that fits the start of each volume (docs/STORY_V9.md §7.1). */
const VOL_LEVELS = { 1: 1, 2: 32, 3: 42, 4: 52 };
/**
 * Debug / screenshots (?expvol=N, N = 2-4): a save that just finished Volume N-1: the story at the volume's first beat
 * (its scene unseen), pages 1..N open with page N fresh (the UI plays its first opening), every place of the earlier
 * pages explored, Explore at max level and the demo heroes at the volume's level. Once per adventurer and volume.
 */
/** (demo seeding never marks items NEW) */
export function seedVolDemo(...a) { return withoutNew(() => seedVolDemo_(...a)); }
function seedVolDemo_(game, p, vol, now = Date.now()) {
  const v = clamp(Math.floor(+vol || 2), 2, MAP_ORDER[MAP_ORDER.length - 1]), e = expOf(p);
  if (e.volDemo === v) return false;
  e.volDemo = v;
  seedStoryDemo(null, p, BEAT_BY_ID[VOLUMES[v].first].index, false);
  for (const id of ALL_LOCATION_ORDER) {
    if (volOf(id) >= v) continue;
    if (!e.unlocked.includes(id)) e.unlocked.push(id);
    if (!e.scouted.includes(id)) e.scouted.push(id);
    e.visits[id] = Math.max(1, e.visits[id] || 0);
  }
  const P = e.pages;
  P.seen = P.seen.filter((x) => x !== v); P.justOpened = v; P.cur = v;
  e.camp = MAX_CAMP;
  const lv = VOL_LEVELS[v] || 1;
  for (const id of ['fen', 'gus', 'mira', 'brakka', 'yuki', 'rosa', 'garrick', 'sora', 'liubei', 'guanyu', 'zhangfei', 'zhaoyun', 'zhugeliang', 'machao', 'pangtong', 'huangzhong', 'lubu', 'sumi', 'solenne', 'invo', 'zenvoker', 'brynn', 'raija', 'ayame', 'tobin', 'barley', 'nils', 'oren', 'aurel', 'corin', 'celine', 'swordman', 'thief', 'magefire', 'mageice', 'acograce', 'acoward', 'archer', 'merchant']) {
    if (!HEROES[id] || id === p.heroId) continue;
    const h = heroData(p, id);
    if (h.level < lv) { h.ap = (+h.ap || 0) + (lv - h.level) * 2; h.level = lv; h.exp = 0; }
  }
  persist(game);
  return true;
}
/** Debug (?expperks=story,lamp,... / all / off): pretend these V9 camp perks are active (expedition.perkDebug). */
/** (demo seeding never marks items NEW) */
export function seedPerkDemo(...a) { return withoutNew(() => seedPerkDemo_(...a)); }
function seedPerkDemo_(game, p, spec) {
  const e = expOf(p), PK = PERK_VALUES;
  const list = String(spec || '') === 'all' ? Object.keys(PK) : String(spec || '').split(',').filter((k) => PK[k] != null);
  if (!list.length) delete e.perkDebug;
  else e.perkDebug = Object.fromEntries(list.map((k) => [k, PK[k]]));
  persist(game);
  return list;
}
/** One call for the Explore scene's enter(): the V9 debug params ?expvol= ?exppage= ?expperks= (game.params). */
/** (demo seeding never marks items NEW) */
export function seedExpDebug(...a) { return withoutNew(() => seedExpDebug_(...a)); }
function seedExpDebug_(game, p, now = Date.now()) {
  const gp = (game && game.params) || {};
  if (gp.expvol) seedVolDemo(game, p, gp.expvol, now);
  if (gp.exppage) seedPageDemo(game, p, gp.exppage);
  if (gp.expperks) seedPerkDemo(game, p, gp.expperks);
}

// ------------------------------------------------------------------ text helpers
/** Countdown text: "4h 05m" / "25m" / "4m 30s" / "45s" (seconds only under 10 minutes). */
export function fmtDur(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m >= 10) return `${m}m`;
  if (m > 0) return `${m}m ${String(sec).padStart(2, '0')}s`;
  return `${sec}s`;
}
/** Trip length text: "5 min" / "1h 30m" / "4h". */
export function fmtLen(minutes) {
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60);
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m} min`;
}
/** Fill a (translated) template: {hero} {hero2} {foe} {n} {item} {place}. tr = translate fn (i18n.tr) for item / foe /
 *  place names (hero names always stay Latin). */
export function lineText(template, vars = {}, tr = (s) => s) {
  const tpl = String(template);
  return tpl.replace(/\{(\w+)\}/g, (all, k, at) => {
    if (k === 'item') return vars.gear ? vars.gear : vars.item ? tr(itemName(vars.item)) : '';
    if (k === 'foe' && vars.foe != null) {   // "a slime gang" -> "A slime gang" at the start of a sentence
      const f = tr(String(vars.foe));
      return /(^|[.!?:]\s*|"\s*)$/.test(tpl.slice(0, at)) ? f.charAt(0).toUpperCase() + f.slice(1) : f;
    }
    if (k === 'foe' || k === 'place') return vars[k] != null ? tr(String(vars[k])) : '';
    return vars[k] != null ? String(vars[k]) : all;
  });
}
