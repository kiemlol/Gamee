// EXPLORE v2 — story progress (docs/ARCH.md §21). Pure + Node-safe. State: profile.expedition.story =
//   {beat (current beat index in data/explore_story.js BEATS), seen (highest beat whose scene was watched, -1 = none),
//    won {beatId: true} (story battles won), base (visits of the current beat's explore target when it began: an
//    "explore X" objective needs a NEW trip there, even when X was explored before)}
// A beat's objective is checked after every trip claim / fight / quest / meeting (advanceStory): when it is done the
// next beat becomes current, its `meets` NPCs are met (bond +story) and its scene waits to be watched (unseen).
// V9 (docs/STORY_V9.md §11a) — map pages: profile.expedition.pages = {open: [1, ...], cur (page shown last), seen (pages
// whose first opening was shown), justOpened (page opened but its "NEW VOLUME" sequence not shown yet, 0 = none)}.
// Page v opens when the previous volume's finale beat (c4_dawn / v2_oath / v3_dawn, objective {volume: v}) is the
// current beat AND its scene was watched (markSeen / advanceStory -> openPage); {volume: v} is done once page v is open.
// Old saves: pages up to the current beat's volume are open; a save waiting at a watched finale opens the next page on
// load (game/expedition.js expOf). Perk 'story' (V9 NPC Old Wen): story / tale battles pay +25 % Gold Tokens.
// V9 §7.3 — volume finale rewards: reaching a volume's finale beat (v2_oath, v3_dawn, v4_end) pays FINALE_REWARD once
// (+3 Star Tokens, a Treasure Box (bag, else the Claim Box) and the volume badge in profile.badges[]); story.finales
// remembers the volumes paid (grantFinale).
import { EXPLORE_STORY } from '../data/config.js';   // old story off (2026-10-30)
import { BEATS, BEAT_BY_ID, CHAPTERS, STORY_BATTLE_REWARD, VOLUMES } from '../data/explore_story.js';
import { LOCATIONS, LOCATION_ORDER, CAMP_ID, MAPS, MAP_ORDER, START_UNLOCKED_BY_VOL, volOf } from '../data/expeditions.js';
import { NPC_ROSTER } from '../data/explore_npcs.js';
import { meetNpc, questDone, bondOf, questOf, perksOf } from './explore_bonds.js';
import { addGold, addStars, storeEntry } from './profile.js';
// V8 Hero Tales (side stories of the 18 recruitable heroes): fixed / advanced together with the main story; their
// battles go through storyBattleAt / winStoryBattle like main story battles (game/explore_arcs.js).
import { fixArcs, advanceArcs, arcBattleAt, winArcBattle } from './explore_arcs.js';
import { withoutNew } from './newitems.js';   // demo seeding is never NEW

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const persist = (game) => { if (game && game.persist) game.persist(); };
const arr = (x) => (Array.isArray(x) ? x : []);

/** Camp NPC perks right now (game/explore_bonds.js perksOf) + the debug override profile.expedition.perkDebug
 *  (?expperks=story,lamp / tests). New trips snapshot this (game/expedition.js startExpedition). */
export function perksNow(p) {
  const e = p && p.expedition, dbg = e && e.perkDebug && typeof e.perkDebug === 'object' ? e.perkDebug : null;
  return dbg ? Object.assign(perksOf(p), dbg) : perksOf(p);
}

// ------------------------------------------------------------------ V9: map pages (one per volume)
/** Repair profile.expedition.pages (called from expOf after fixStory; e.unlocked must be repaired already). Every page
 *  up to the current beat's volume is open (saves made before pages existed, debug jumps); each open page's camp
 *  neighbours are unlocked. */
export function fixPages(e) {
  const src = e.pages && typeof e.pages === 'object' ? e.pages : {};
  const okV = (v) => MAP_ORDER.includes(v);
  if (!Array.isArray(e.unlocked)) e.unlocked = [];
  const open = new Set([1, ...arr(src.open).map(Number).filter(okV)]), forced = new Set();
  const b = BEATS[(e.story && e.story.beat) || 0];
  for (const v of MAP_ORDER) if ((!EXPLORE_STORY || v <= ((b && b.vol) || 1)) && !open.has(v)) { open.add(v); forced.add(v); }   // no first-open show (story off: every map page is open)
  const list = MAP_ORDER.filter((v) => open.has(v));
  const seen = MAP_ORDER.filter((v) => v === 1 || forced.has(v) || (open.has(v) && arr(src.seen).map(Number).includes(v)));
  e.pages = {
    open: list, cur: open.has(+src.cur) ? +src.cur : list[list.length - 1] || 1, seen,
    justOpened: open.has(+src.justOpened) && !seen.includes(+src.justOpened) ? +src.justOpened : 0,
  };
  for (const v of list) for (const id of START_UNLOCKED_BY_VOL[v] || []) if (!e.unlocked.includes(id)) e.unlocked.push(id);
  return e.pages;
}
const PG = (p) => { const e = p.expedition; if (!e.pages) fixPages(e); return e.pages; };
/** The pages state {open, cur, seen, justOpened}. */
export function pagesOf(p) { return PG(p); }
/** Is map page v (= Volume v) open? */
export function pageOpen(p, v) { return !!p && !!p.expedition && PG(p).open.includes(+v || 1); }
/**
 * Open map page v: its camp neighbours (START_UNLOCKED_BY_VOL) are unlocked, it becomes the current page and
 * `justOpened` (the UI plays the page turn + "NEW VOLUME" banner, then markPageSeen). -> {ok, opened, unlocked[]}
 */
export function openPage(game, p, v) {
  v = +v;
  if (!MAPS[v] || !p || !p.expedition) return { ok: false, opened: false, unlocked: [] };
  const e = p.expedition, P = PG(p), unlocked = [];
  for (const id of START_UNLOCKED_BY_VOL[v] || []) if (!e.unlocked.includes(id)) { e.unlocked.push(id); unlocked.push(id); }
  if (P.open.includes(v)) return { ok: true, opened: false, unlocked };
  P.open = MAP_ORDER.filter((x) => x === v || P.open.includes(x));
  P.cur = v;
  if (!P.seen.includes(v)) P.justOpened = v;
  persist(game);
  return { ok: true, opened: true, unlocked };
}
/** Flip to an open page (remembered as the page shown next time). -> true when it is open */
export function setPage(game, p, v) {
  const P = PG(p);
  if (!P.open.includes(+v)) return false;
  if (P.cur !== +v) { P.cur = +v; persist(game); }
  return true;
}
/** The UI showed page v's first opening (seal crack + banner): clears justOpened. */
export function markPageSeen(game, p, v) {
  const P = PG(p);
  v = +v;
  if (!P.open.includes(v)) return;
  if (!P.seen.includes(v)) P.seen = MAP_ORDER.filter((x) => x === v || P.seen.includes(x));
  if (P.justOpened === v) P.justOpened = 0;
  persist(game);
}
/** Is the current beat a volume finale ({volume: v}) whose scene was watched? (advanceStory then opens page v and
 *  moves on to the new volume) */
export function finaleSeen(p) {
  const s = p && p.expedition && p.expedition.story, b = s && BEATS[s.beat], o = b && b.objective;
  return !!(o && o.volume && s.seen >= s.beat);
}

/** Repair profile.expedition.story (called from expOf). */
export function fixStory(e) {
  const s = e.story && typeof e.story === 'object' ? e.story : {};
  e.story = {
    beat: clamp(Math.floor(+s.beat || 0), 0, BEATS.length - 1),
    seen: clamp(Math.floor(s.seen == null ? -1 : +s.seen), -1, BEATS.length - 1),
    won: s.won && typeof s.won === 'object' ? s.won : {},
    base: Math.max(0, Math.floor(+s.base || 0)),
    finales: arr(s.finales).map(Number).filter((v) => VOLUMES[v]),   // V9 §7.3: volumes whose finale reward was paid
  };
  if (s.demo != null) e.story.demo = s.demo;
  fixArcs(e);   // V8 Hero Tales
  return e.story;
}
const S = (p) => p.expedition.story;
export function currentBeat(p) { return BEATS[S(p).beat]; }
export function chapterOf(beat) { return CHAPTERS.find((c) => c.id === beat.chapter) || CHAPTERS[0]; }
export function chapterIndex(beat) { return Math.max(0, CHAPTERS.findIndex((c) => c.id === beat.chapter)); }
/** Index of the first scene not watched yet (<= current beat), or -1. */
export function nextUnseen(p) { if (!EXPLORE_STORY) return -1; const s = S(p); return s.seen < s.beat ? s.seen + 1 : -1; }
/** A scene was watched (or skipped). V9: watching a volume finale (c4_dawn / v2_oath / v3_dawn) opens the next map page
 *  and moves the story on to the new volume's first beat. -> beats newly reached ([] when nothing moved) */
export function markSeen(game, p, idx, now = Date.now()) {
  const s = S(p);
  if (idx > s.seen) { s.seen = Math.min(idx, s.beat); persist(game); }
  return finaleSeen(p) ? advanceStory(game, p, now) : [];
}
export function storyComplete(p) { const b = currentBeat(p); return !b.objective; }

/** Is a beat's objective done? */
export function objectiveDone(p, beat) {
  const o = beat && beat.objective, e = p.expedition;
  if (!o) return false;
  if (o.explore) return ((e.visits && e.visits[o.explore]) || 0) > (beat.index === S(p).beat ? S(p).base || 0 : 0);
  if (o.battle) return !!S(p).won[beat.id];
  if (o.quest) return questDone(p, o.quest);
  if (o.meet) return bondOf(p, o.meet).met;
  if (o.volume) return pageOpen(p, o.volume);   // V9: the next map page is open
  return false;
}
/** Visits of a beat's explore target right now (its objective needs one more). */
const baseOf = (p, b) => { const o = b && b.objective, v = p.expedition.visits; return o && o.explore && v ? v[o.explore] || 0 : 0; };
/** Move on while objectives are done. -> beats newly reached (their scenes are now unseen). */
export function advanceStory(game, p, now = Date.now()) {
  if (!EXPLORE_STORY) return [];   // old story off: nothing advances, no tale opens
  const s = S(p), reached = [];
  for (let guard = 0; guard < BEATS.length; guard++) {
    const b = BEATS[s.beat];
    if (finaleSeen(p) && !pageOpen(p, b.objective.volume)) openPage(game, p, b.objective.volume);   // V9: finale watched -> next page
    if (!objectiveDone(p, b) || s.beat >= BEATS.length - 1) break;
    s.beat += 1;
    const nb = BEATS[s.beat];
    s.base = baseOf(p, nb);
    for (const id of nb.meets || []) meetNpc(p, id, { story: true, now });
    reached.push(nb);
    const V = VOLUMES[nb.vol || 1];
    if (V && V.finale === nb.id) grantFinale(game, p, V.vol);   // V9 §7.3: a volume finished
  }
  reached.push(...advanceArcs(null, p, now));   // V8: tales opened by the main story / tale objectives done (step.side)
  if (reached.length) persist(game);
  return reached;
}
/** The current beat if it is a story battle at `loc` that is not won yet. */
export function storyBattleAt(p, loc) {
  if (!EXPLORE_STORY) return null;
  const b = currentBeat(p), o = b && b.objective;
  return o && o.battle && o.battle.loc === loc && !S(p).won[b.id] ? b : arcBattleAt(p, loc);   // V8: else a Hero Tale battle
}
/** V9 §7.3: what finishing Volume 2-4 pays (once per volume): Star Tokens, items, + VOLUMES[v].badge. */
export const FINALE_REWARD = { stars: 3, items: [['treasure_box', 1]] };
/**
 * Pay a volume's finale reward (its finale beat was reached): +3 Star Tokens, a Treasure Box (the Claim Box when the bag
 * is full) and the volume badge (profile.badges, e.g. "Oathkeeper"). Once per volume (story.finales); Volume 1 has no
 * badge and pays nothing. -> {ok, vol, stars, items: [{id, n}], badge, claimBox (items that went to the Claim Box)}
 */
export function grantFinale(game, p, vol) {
  const V = VOLUMES[+vol], s = p && p.expedition && p.expedition.story;
  if (!V || !V.badge || !s) return { ok: false, vol: +vol };
  if (!Array.isArray(s.finales)) s.finales = [];
  if (s.finales.includes(+vol)) return { ok: false, vol: +vol, done: true };
  s.finales.push(+vol);
  addStars(p, FINALE_REWARD.stars);
  const e = p.expedition, items = [], claimBox = [];
  for (const [id, n] of FINALE_REWARD.items) {
    const got = storeEntry(p, { id, n });
    if (got < n) { if (!Array.isArray(e.claim)) e.claim = []; e.claim.push({ id, n: n - got }); claimBox.push({ id, n: n - got }); }
    items.push({ id, n });
  }
  if (!Array.isArray(p.badges)) p.badges = [];
  if (!p.badges.includes(V.badge)) p.badges.push(V.badge);
  persist(game);
  return { ok: true, vol: +vol, stars: FINALE_REWARD.stars, items, badge: V.badge, claimBox };
}
/** A story battle was won (manually or auto-resolved): reward + advance. -> {gold, star, reached[]} */
export function winStoryBattle(game, p, beatId, now = Date.now()) {
  const s = S(p), b = BEAT_BY_ID[beatId];
  if (b && b.side) return winArcBattle(game, p, beatId, now);   // V8 Hero Tale battle
  if (!b || s.won[beatId]) return { gold: 0, star: 0, reached: [] };
  s.won[beatId] = true;
  const base = STORY_BATTLE_REWARD.gold + STORY_BATTLE_REWARD.perChapter * chapterIndex(b);
  const perk = perksNow(p).story || 0;   // V9 perk 'story' (Old Wen): +25 % Gold Tokens
  const gold = perk ? Math.round(base * (1 + perk)) : base;
  addGold(p, gold);
  addStars(p, STORY_BATTLE_REWARD.star);
  const reached = advanceStory(game, p, now);
  persist(game);
  return { gold, star: STORY_BATTLE_REWARD.star, reached };
}
/** Nearest place on the way to a hidden target that can be explored now (for "explore X first" hints). */
export function stepToward(p, loc) {
  const e = p.expedition;
  if (!loc || e.unlocked.includes(loc)) return loc;
  const prev = { [loc]: null }, q = [loc];
  while (q.length) {   // BFS outward from the target to the closest unlocked place
    const x = q.shift();
    for (const n of (LOCATIONS[x] ? LOCATIONS[x].links : [])) {
      if (n === CAMP_ID || n in prev) continue;
      if (e.unlocked.includes(n)) return n;
      prev[n] = x; q.push(n);
    }
  }
  return null;
}
/** What the Story panel / map marker shows: {beat, goal, loc (marker), via (explore this first), hidden, page (V9: the
 *  map page to flip to for "Show on map"), volume (V9: a finale's next page, its objective = watch the scene)} */
export function objectiveInfo(p) {
  if (!EXPLORE_STORY) return { beat: currentBeat(p), goal: '', loc: null, via: null, hidden: false, battle: false, done: false, quest: null, final: true, page: 1, volume: 0 };
  const b = currentBeat(p), o = b.objective;
  let loc = b.marker || null;
  if (o && o.quest) { const qi = Object.values(NPC_ROSTER).find((n) => n.quests.some((q) => q.id === o.quest)); if (qi) { const st = questOf(p, qi.id); if (st.quest && st.quest.loc) loc = st.quest.loc; } }
  const hidden = !!(loc && LOCATIONS[loc] && !p.expedition.unlocked.includes(loc));
  const via = hidden ? stepToward(p, loc) : null;
  const page = loc && LOCATIONS[loc] ? volOf(loc) : b.vol || 1;
  return { beat: b, goal: b.goal, loc, via, hidden, battle: !!(o && o.battle), done: objectiveDone(p, b), quest: o && o.quest, final: !o, page, volume: (o && o.volume) || 0 };
}
/** Chapter list for the Story panel: [{chapter, beats[], done (beats finished), state: 'done'|'current'|'locked', vol}]
 *  V9: vol (1-4) = only that volume's chapters (0 = all 16). */
export function chapters(p, vol = 0) {
  const s = S(p);
  return CHAPTERS.filter((c) => !vol || (c.vol || 1) === +vol).map((c) => {
    const beats = BEATS.filter((b) => b.chapter === c.id);
    const done = beats.filter((b) => b.index < s.beat).length + (storyComplete(p) && beats.includes(BEATS[s.beat]) ? 1 : 0);
    const state = beats[0].index > s.beat ? 'locked' : beats[beats.length - 1].index < s.beat ? 'done' : 'current';
    return { chapter: c, beats, done: Math.min(beats.length, done), state, vol: c.vol || 1 };
  });
}
/** V9: story progress of one volume: {vol, done (beats finished), total, state: 'done'|'current'|'locked'} */
export function volumeProgress(p, vol) {
  const s = S(p), beats = BEATS.filter((b) => (b.vol || 1) === +vol);
  if (!beats.length) return { vol: +vol, done: 0, total: 0, state: 'locked' };
  const done = Math.min(beats.length, beats.filter((b) => b.index < s.beat).length + (storyComplete(p) && beats.includes(BEATS[s.beat]) ? 1 : 0));
  const state = beats[0].index > s.beat ? 'locked' : done >= beats.length ? 'done' : 'current';
  return { vol: +vol, done, total: beats.length, state };
}
export { BEATS, CHAPTERS, LOCATION_ORDER, VOLUMES };
/** Debug / screenshots (?expstory=N): jump the story to beat N (NPCs of the beats on the way are met; V9: the map pages
 *  up to beat N's volume open, already seen). */
/** (demo seeding never marks items NEW) */
export function seedStoryDemo(...a) { return withoutNew(() => seedStoryDemo_(...a)); }
function seedStoryDemo_(game, p, beat, seenAll = false) {
  const s = S(p), n = clamp(Math.floor(+beat || 0), 0, BEATS.length - 1);
  if (s.demo === n) return false;
  for (let i = 1; i <= n; i++) for (const id of BEATS[i].meets || []) meetNpc(p, id, { story: true });
  for (let i = 0; i < n; i++) { const o = BEATS[i].objective; if (o && o.battle) s.won[BEATS[i].id] = true; }
  s.beat = n; s.seen = seenAll ? n : n - 1; s.demo = n; s.base = baseOf(p, BEATS[n]);
  for (const v of MAP_ORDER) if (v <= (BEATS[n].vol || 1)) { openPage(null, p, v); markPageSeen(null, p, v); }
  PG(p).cur = BEATS[n].vol || 1;
  persist(game);
  return true;
}
