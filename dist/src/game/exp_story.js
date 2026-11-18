// EXPLORE STORY progress (data/exp_story.js EXP_BEATS). profile.expStory = {beat, seen[], townsfolk[]}:
//   beat       index of the beat reached (its goal is the current objective)
//   seen       beat ids whose scene played (scenes/ch1talk.js params.scene); an unseen scene of the reached beat = pending
//   townsfolk  ids met (yanbo, heshui): they visit the camp
// Objectives: {trip: loc} -> claimExpedition (game/expedition.js) calls expTripBack; {dungeon: dg} -> the dungeon gate (scenes/dungeon.js)
// starts the STORY level exd_<dg>_story with the beat's guest; its win (game/chapter1_events.js ch1Win) calls expStoryWin.
// {trust: {dg, runs, item, n}} (user 2026-10-30: the recruits were too easy) -> every normal win of that dungeon after the beat
// starts counts (expDungeonClear, profile.expStory.trust[beat id]); once `runs` are done and the bag holds n x item, the items
// are handed over and the next beat (the join scene + the hero) is reached (expTrustTry; also checked on the Explore page).
import { EXP_BEATS, EXP_CAST, TOWNSFOLK_QUESTS } from '../data/exp_story.js';
import { HEROES } from '../data/heroes.js';
import { grantHero, heroBuild } from './profile.js';
import { EXPLORE_STORY_V2 } from '../data/config.js';
import { countOf, removeId } from './inventory.js';
import { EX_MATS } from '../data/exp_items.js';
import { DUNGEONS } from './exp_dungeon.js';

/** Beat ids of the first release (index = profile.expStory.beat in older saves). */
const OLD_BEATS = ['es_start', 'es_yanbo', 'es_heshui', 'es_xueming', 'es_tieping'];
/** Beat ids before es_cave moved the cave fight ahead of Xue Ming's trust quest (index = profile.expStory.beat in v: 2 saves). */
const V2_BEATS = ['es_start', 'es_yanbo', 'es_heshui', 'es_cave', 'es_xueming', 'es_tieping_trust', 'es_tieping', 'ew_yanbo', 'ew_huntress', 'ew_wolf', 'ew_boar', 'ew_tiger', 'eb_heshui', 'eb_end'];
export function expStoryOf(p) {
  if (!p.expStory || typeof p.expStory !== 'object') p.expStory = { beat: 0, seen: [], townsfolk: [], v: 3 };
  const s = p.expStory;
  if (!Array.isArray(s.seen)) s.seen = [];
  if (!Array.isArray(s.townsfolk)) s.townsfolk = [];
  if (!s.trust || typeof s.trust !== 'object') s.trust = {};
  if (!Array.isArray(s.camp)) s.camp = [];   // townsfolk MET (s.townsfolk) vs MOVED INTO THE CAMP after their quest (s.camp)
  if (!s.tq || typeof s.tq !== 'object') s.tq = {};   // townsfolk quest counters {id: {trips, wins}}
  if (!Array.isArray(s.skip)) s.skip = [];   // beats already done in an older order: expAdvance passes over them
  if (s.v !== 3) {   // older saves stored the index in an older beat list: keep the same beat by id
    let id = (s.v === 2 ? V2_BEATS : OLD_BEATS)[s.beat | 0];
    // a v: 2 save on Xue Ming's trust quest (index 3) now fights the cave first; its trust progress stays in s.trust
    if (id === 'es_xueming') {   // she already joined and the cave fight waits: straight to that fight, never her quest again
      id = 'es_cave'; s.skip = ['es_xueming_trust', 'es_xueming'];
      if (!s.seen.includes(id)) s.seen.push(id);
    }
    const i = id ? EXP_BEATS.findIndex((b) => b.id === id) : -1;
    if (i >= 0) s.beat = i;
    s.v = 3;
  }
  s.beat = Math.max(0, Math.min(EXP_BEATS.length - 1, s.beat | 0));
  return s;
}
export const expOn = () => EXPLORE_STORY_V2 !== false;
export function expBeat(p) { return p && expOn() ? EXP_BEATS[expStoryOf(p).beat] : null; }
/** The beat whose scene still waits to play (null = none). */
export function expPending(p) {
  const b = expBeat(p);
  return b && b.scene && !expStoryOf(p).seen.includes(b.id) ? b : null;
}
export function expSeen(p, id) {
  const s = expStoryOf(p), b = EXP_BEATS[s.beat];
  if (!s.seen.includes(id)) s.seen.push(id);
  if (b.id === id && b.objective && b.objective.next) expAdvance(p);   // {next: true}: a scene only, the story moves on when it has played
}
/** Reach the next beat: give its reward now (its scene plays next time: results / Explore page). */
export function expAdvance(p) {
  const s = expStoryOf(p);
  if (s.beat + 1 >= EXP_BEATS.length) return null;
  s.beat++;
  while (s.beat + 1 < EXP_BEATS.length && s.skip.includes(EXP_BEATS[s.beat].id)) s.beat++;
  const b = EXP_BEATS[s.beat], r = b.reward || {};
  if (r.townsfolk && !s.townsfolk.includes(r.townsfolk)) s.townsfolk.push(r.townsfolk);
  if (r.hero && HEROES[r.hero]) grantHero(p, r.hero);
  return b;
}
/** The beat's target is found by exploring (never opened for free, user 2026-10-30): while it is still in the fog, the place to
 *  explore next = an unlocked neighbour of it (the Explore page points there). -> loc id | null */
export function expScoutHint(p, links, unlocked) {
  const b = expBeat(p);
  if (!b || !b.marker || unlocked.includes(b.marker)) return null;
  return (links[b.marker] || []).find((id) => unlocked.includes(id)) || null;
}
/** A party came back from `loc` (claimExpedition). -> the beat reached | null */
export function expTripBack(p, loc) {
  const b = expBeat(p);
  if (!b || !b.objective || b.objective.trip !== loc) return null;
  if (b.scene && !expStoryOf(p).seen.includes(b.id)) expSeen(p, b.id);   // its scene was skipped: never block on it
  return expAdvance(p);
}
/** The dungeon's story fight waiting now (the beat) | null. */
export function expStoryFight(p, dg) {
  const b = expBeat(p);
  return b && b.objective && b.objective.dungeon === dg ? b : null;
}
export function expStoryWin(p, dg) { return expStoryFight(p, dg) ? expAdvance(p) : null; }
// ------------------------------------------------------------------ townsfolk quests (data/exp_story.js TOWNSFOLK_QUESTS)
const beatIdx = (id) => EXP_BEATS.findIndex((b) => b.id === id);
/** One townsfolk's quest state: {id, q, met, inCamp, after (story part done), trips, wins, items [{id, need, have}], ready}. */
export function townsfolkQuest(p, id) {
  const q = TOWNSFOLK_QUESTS[id], s = expStoryOf(p);
  if (!q) return null;
  const c = s.tq[id] || {}, met = s.townsfolk.includes(id), inCamp = s.camp.includes(id);
  const after = !q.after || s.beat >= beatIdx(q.after);
  const trips = q.trips ? Math.min(q.trips.n, c.trips || 0) : 0, wins = q.wins ? Math.min(q.wins.n, c.wins || 0) : 0;
  const items = (q.give || []).map(([it, n]) => ({ id: it, need: n, have: countOf(p, it) }));
  const ready = met && !inCamp && after && (!q.trips || trips >= q.trips.n) && (!q.wins || wins >= q.wins.n) && items.every((x) => x.have >= x.need);
  return { id, q, met, inCamp, after, trips, wins, items, ready };
}
/** The quests of townsfolk met but not living in the camp yet. */
export const openTownsfolkQuests = (p) => Object.keys(TOWNSFOLK_QUESTS).map((id) => townsfolkQuest(p, id)).filter((t) => t && t.met && !t.inCamp);
/** A trip came back (claimExpedition): count trips to a quest place and trip battles won against a quest foe. */
export function expTownsfolkTrip(p, loc, events = []) {
  const s = expStoryOf(p);
  for (const t of openTownsfolkQuests(p)) {
    const c = s.tq[t.id] = s.tq[t.id] || {};
    if (t.q.trips && t.q.trips.loc === loc) c.trips = (c.trips || 0) + 1;
    if (t.q.wins) for (const ev of events) if (ev && ev.foe === t.q.wins.foe && (ev.won || ev.kind === 'battle')) c.wins = (c.wins || 0) + 1;
  }
}
/** Every finished quest: take its items, the townsfolk moves into the camp. -> [{id, line}] moved in now */
export function expTownsfolkTry(game, p) {
  const out = [];
  for (const t of openTownsfolkQuests(p)) {
    if (!t.ready) continue;
    for (const x of t.items) removeId(game, p, x.id, x.need);
    expStoryOf(p).camp.push(t.id); out.push({ id: t.id, line: t.q.done });
  }
  return out;
}
// ------------------------------------------------------------------ hunts ({hunt: {loc, foe}}, chapter 2)
/** The hunt waiting at `loc` (sendExpedition snapshots it into entry.hunt) -> beat | null. */
export function expHuntAt(p, loc) {
  const b = expBeat(p), h = b && b.objective && b.objective.hunt;
  return h && h.loc === loc ? b : null;
}
/** A trip battle against FOES[foe] was won: the current hunt beat with that foe is done -> the beat reached | null. */
export function expHuntWin(p, foe) {
  const b = expBeat(p), h = b && b.objective && b.objective.hunt;
  return h && h.foe === foe ? expAdvance(p) : null;
}
// ------------------------------------------------------------------ trust quests ({trust: {dg, runs, item, n}})
/** The current trust quest: {beat, dg, runs, done, item, n, have, ready} | null. */
export function expTrust(p) {
  const b = expBeat(p), q = b && b.objective && b.objective.trust;
  if (!q) return null;
  const done = Math.min(q.runs, (expStoryOf(p).trust[b.id] || 0) | 0), have = countOf(p, q.item);
  return { beat: b, dg: q.dg, runs: q.runs, done, item: q.item, n: q.n, have, ready: done >= q.runs && have >= q.n };
}
/** Goal line with the progress, e.g. "...: เหมืองซอมบี้ 2/5 รอบ · แก่นไฟผี 3/5". */
export function expGoalText(p, b, dgName = (dg) => (DUNGEONS[dg] || {}).th || dg) {
  const t = b && b.objective && b.objective.trust && expTrust(p);
  if (!t) return b ? b.goal : '';
  return `${b.goal}: ผ่าน${dgName(t.dg)} ${t.done}/${t.runs} รอบ · ${(EX_MATS[t.item] || {}).th || t.item} ${Math.min(t.have, t.n)}/${t.n}`;
}
/** Hand the items over and reach the next beat when the trust quest is complete. -> the beat reached | null */
export function expTrustTry(game, p) {
  const t = p && expTrust(p);
  if (!t || !t.ready) return null;
  removeId(game, p, t.item, t.n);
  return expAdvance(p);
}
/** A normal (not story) win of dungeon `dg`. -> {trust, done, runs} progress | {beat} when the quest completed | null */
export function expDungeonClear(game, p, dg) {
  const t = p && expTrust(p);
  if (!t || t.dg !== dg) return null;
  const s = expStoryOf(p);
  s.trust[t.beat.id] = Math.min(t.runs, ((s.trust[t.beat.id] || 0) | 0) + 1);
  const b = expTrustTry(game, p);
  if (b) return { beat: b };
  const n = expTrust(p);
  return { trust: n.beat.id, done: n.done, runs: n.runs, have: n.have, n: n.n };
}

/** The guest fighter of the story fight, as a march player. */
export function expGuest(players, id) {
  if (!id || !HEROES[id] || players.some((q) => q.heroId === id)) return players;
  const i = players.length;
  players.push({ heroId: id, dev: 'bot' + i, isBot: true, colorIdx: i, profile: false, build: heroBuild(null, id), row: HEROES[id].attackType === 'melee' ? 'front' : 'back', lineBuff: null, guest: true });   // Xue Ming (mage) behind, Tie Ping (shield) in front
  return players;
}
/** Play the pending scene (scenes/ch1talk.js) then go to `back`. -> true when one plays */
export function playExpScene(g, p, back = 'expedition', backParams = {}) {
  const b = expPending(p);
  if (!b) return false;
  g.goto('ch1talk', { scene: b.scene, heading: b.chapter, names: castNames(), art: castArt(), beat: b.id, back, backParams }, 'fade');
  return true;
}
/** The story fight's pre-scene, then `then()` (starts the run). */
export function playPreScene(g, b, then) {
  g.goto('ch1talk', { scene: b.pre, heading: b.chapter, names: castNames(), art: castArt(), then }, 'fade');
}
const castNames = () => Object.fromEntries(Object.entries(EXP_CAST).map(([k, v]) => [k, v.th]));
const castArt = () => Object.fromEntries(Object.entries(EXP_CAST).map(([k, v]) => [k, v.art]));
