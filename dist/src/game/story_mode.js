// STORY MODE logic (docs/design/story_territory_worldboss.md §2, §6.1). Pure + Node-safe except startStage (scene change).
// Save: profile.story = {v: 1, flags: {c1Done}, ch: {c1: {stage (stages unlocked: 1 = only s1), stars: {s1: 0..3},
//   won: {s1: firstWinTime}, best: {s1: seconds}, companion: 'odo'|'nell'|null, seen: [beat ids], chest: [10, 20, 30],
//   done (chapter finished), titles: []}}, battle: {ch, stage, at, paid, lead} | null (a stage room is open)}.
//   storyOf(p)                      lazy create / repair (old saves have no profile.story)
//   chapterOf(p, ch) / stageState(p, ch, stageId) -> {unlocked, cleared, stars, best}
//   canStart(game, p, ch, stageId)  -> {ok, msg, cost}     (unlocked, companion chosen, stamina)
//   storyParty(game, p, lead)       -> {lead, ids (party heroes, lead first), summons (hero ids)}  (Loadouts rules: LDS cap)
//   buildStageRun(game, p, ch, stageId, opts) -> {run, node}  (no scene change: tools / tests)
//   startStage(game, p, ch, stageId, opts)    -> {ok, msg}   (pays Stamina, opens the room)
//   stageEnd(game, p, result, info) -> summary {result, stars [3 bools], gained, first, rewards, drops, refund, chapterDone, chest}
//   sweepStage(game, p, ch, stageId)-> summary              (Battle Pass Premium perk: replay rewards of a 3-star stage)
//   abandonStage(game, p)           -> refund (pause > Abandon)
// Chapters 2-3 (docs/design/story_ch2_ch3.md §6.1): a chapter needs the flag of the one before (CHAPTERS[ch].requires),
//   stage `n` = order inside the chapter (save / unlock), `num` = the shown number; profile.story.joined {odo: 'c2', nell:
//   'c3'} = the companions who became HEROES (grantHero on the first chapter clear, out.heroJoined); companionMode 'locked'
//   (chapter 2: re-pick once in the prologue, locked after its first stage is won) / 'other' (chapter 3: automatically the
//   companion who is not a hero yet). A companion who is in the party as a hero is swapped for the other one (or none).
// Rewards never contain Stamina (house rule). Replays: Sun x STORY_RULES.repeatSun + material drops x GAME_RULES.storyDropRate.
import { CHAPTERS, CHAPTER_ORDER, STORY_RULES, COMPANIONS, COMPANION_ORDER } from '../data/story_mode.js';
import { STAR_TEXT } from '../data/story_ch1.js';
import { storyDropRate, partyBase, MAX_PARTY } from '../data/config.js';
import { HEROES, HERO_ORDER } from '../data/heroes.js';
import { itemDef, GOLD_ID } from '../data/items.js';
import { addBpXp, bpOf } from '../data/battlepass.js';
import { autoplayEnabled } from '../data/config.js';
import { storeEntry, addHeroExp, heroBuild, heroUnlocked, partySlots, summonSlots, tickStamina, staminaBypass, addStamina, heroData, grantHero, armyIds } from './profile.js';
import { awayIds } from './expedition.js';

const persist = (game) => { if (game && game.persist) game.persist(); };
const int = (v) => Math.max(0, Math.floor(+v || 0));
const FIXED = new WeakSet();

// ------------------------------------------------------------------ save
function blankCh() { return { stage: 1, stars: {}, won: {}, best: {}, companion: null, seen: [], chest: [], done: false, titles: [], injured: false }; }
function fixCh(id, c) {
  const C = CHAPTERS[id], b = Object.assign(blankCh(), c && typeof c === 'object' ? c : {});
  const n = C.stages.length;
  b.stage = Math.max(1, Math.min(n, int(b.stage) || 1));
  const stars = {}, won = {}, best = {};
  for (const s of C.stages) {
    const v = Math.min(3, int(b.stars && b.stars[s.id]));
    if (v > 0) stars[s.id] = v;
    if (b.won && +b.won[s.id] > 0) won[s.id] = +b.won[s.id];
    if (b.best && +b.best[s.id] > 0) best[s.id] = Math.round(+b.best[s.id] * 10) / 10;
  }
  b.stars = stars; b.won = won; b.best = best;
  b.companion = COMPANIONS[b.companion] ? b.companion : null;
  b.seen = Array.isArray(b.seen) ? [...new Set(b.seen.filter((x) => typeof x === 'string'))].slice(0, 200) : [];
  b.chest = Array.isArray(b.chest) ? [...new Set(b.chest.map(int).filter((x) => C.chests.some((k) => k.at === x)))] : [];
  b.done = !!b.done;
  b.titles = Array.isArray(b.titles) ? b.titles.filter((x) => typeof x === 'string').slice(0, 20) : [];
  // a cleared stage always unlocks the next one (repairs old / edited saves)
  for (const s of C.stages) if (won[s.id]) b.stage = Math.max(b.stage, Math.min(n, s.n + 1));
  return b;
}
/** profile.story (created / repaired lazily). */
export function storyOf(p) {
  if (!p) return null;
  let s = p.story;
  if (s && FIXED.has(s)) return s;
  if (!s || typeof s !== 'object' || Array.isArray(s)) s = p.story = { v: 1 };
  s.v = 1;
  s.ch = s.ch && typeof s.ch === 'object' ? s.ch : {};
  for (const id in CHAPTERS) s.ch[id] = fixCh(id, s.ch[id]);
  for (const k of Object.keys(s.ch)) if (!CHAPTERS[k]) delete s.ch[k];
  s.flags = s.flags && typeof s.flags === 'object' ? s.flags : {};
  for (const id in CHAPTERS) if (s.ch[id].done) s.flags[CHAPTERS[id].flag] = true;
  s.joined = s.joined && typeof s.joined === 'object' && !Array.isArray(s.joined) ? s.joined : {};
  for (const k of Object.keys(s.joined)) if (!COMPANIONS[k] || !CHAPTERS[s.joined[k]]) delete s.joined[k];
  if (s.battle && (typeof s.battle !== 'object' || !CHAPTERS[s.battle.ch])) s.battle = null;
  if (s.battle === undefined) s.battle = null;
  FIXED.add(s);
  return s;
}
export function fixStory(p) { if (p && p.story) FIXED.delete(p.story); return storyOf(p); }
export function chapterOf(p, ch) { return storyOf(p).ch[ch]; }
/** Is a chapter finished (Territory reads this: profile.story.flags.c1Done / profile.story.ch.c1.done)? */
export function chapterDone(p, ch) { return !!(p && storyOf(p).ch[ch] && storyOf(p).ch[ch].done); }
export function stageOf(ch, stageId) { const C = CHAPTERS[ch]; return C ? C.byId[stageId] || null : null; }
export function stageState(p, ch, stageId) {
  const c = chapterOf(p, ch), s = stageOf(ch, stageId);
  if (!c || !s) return { unlocked: false, cleared: false, stars: 0, best: 0 };
  return { unlocked: chapterUnlocked(p, ch) && s.n <= c.stage && !!c.companion, cleared: !!c.won[s.id], stars: c.stars[s.id] || 0, best: c.best[s.id] || 0 };
}
/** Is a chapter open (the chapter before it is finished)? */
export function chapterUnlocked(p, ch) { const C = CHAPTERS[ch]; return !!C && (!C.requires || !!storyOf(p).flags[C.requires]); }
/** The latest open chapter that is not finished yet (else the last open one): Story page default. */
export function currentChapter(p) {
  let last = CHAPTER_ORDER[0];
  for (const id of CHAPTER_ORDER) { if (!chapterUnlocked(p, id)) break; last = id; if (!chapterOf(p, id).done) return id; }
  return last;
}
/** Companions who already joined as heroes: {odo: 'c2', ...}. */
export function joinedOf(p) { return storyOf(p).joined; }
/** May the player (re)pick the companion of this chapter now? */
export function canPickCompanion(p, ch) {
  const C = CHAPTERS[ch], c = chapterOf(p, ch);
  if (!C || !c) return false;
  if (C.companionMode === 'other') return COMPANION_ORDER.filter((id) => !joinedOf(p)[id]).length !== 1;   // both heroes: free pick
  if (C.companionMode === 'locked') return !c.won[C.stages[0].id];
  return true;
}
/** Chapter 3 rule: the companion is automatically the one who is not a hero yet (sets it on the save). */
export function autoCompanion(p, ch) {
  const C = CHAPTERS[ch], c = chapterOf(p, ch);
  if (!C || C.companionMode !== 'other' || !chapterUnlocked(p, ch)) return c ? c.companion : null;
  const left = COMPANION_ORDER.filter((id) => !joinedOf(p)[id]);
  if (left.length === 1 && c.companion !== left[0]) c.companion = left[0];
  return c.companion;
}
/** The companion that really fights in a stage: the chapter's choice, unless that companion is in the party as a hero
 *  (then the other companion if it is not in the party too, else none). -> {id|null, swapped, msg} */
export function stageCompanion(p, ch, partyIds = []) {
  const c = chapterOf(p, ch), want = c ? c.companion : null;
  if (!want) return { id: null };
  const inParty = (id) => COMPANIONS[id] && COMPANIONS[id].hero && partyIds.includes(COMPANIONS[id].hero);
  if (!inParty(want)) return { id: want };
  const other = COMPANION_ORDER.find((id) => id !== want && !inParty(id));
  return { id: other || null, swapped: true, msg: `${COMPANIONS[want].heroName || COMPANIONS[want].name} is fighting in your party today` };
}
export function totalStars(p, ch) { const c = chapterOf(p, ch); return Object.values(c.stars).reduce((a, b) => a + b, 0); }
export function stageCost(s) { return s && s.stamina != null ? int(s.stamina) : STORY_RULES.stamina; }
/** Star condition labels of a stage: ['Win the stage', ★2 text, ★3 text]. */
export function starLines(s) {
  return ['Win the stage', ...(s.stars || []).map((c) => (STAR_TEXT[c.kind] || c.kind).replace('{v}', c.v))];
}
/** The next beat to auto-play: 'p' prologue (no companion yet), else null. */
export function needsPrologue(p, ch) { autoCompanion(p, ch); return !chapterOf(p, ch).seen.includes('p') || !chapterOf(p, ch).companion; }
export function markSeen(game, p, ch, beat) { const c = chapterOf(p, ch); if (!c.seen.includes(beat)) { c.seen.push(beat); persist(game); } }
export function chooseCompanion(game, p, ch, id) {
  if (!COMPANIONS[id]) return false;
  const c = chapterOf(p, ch);
  if (c.companion && c.companion !== id && !canPickCompanion(p, ch)) return false;
  c.companion = id;
  if (!c.seen.includes('p')) c.seen.push('p');
  persist(game);
  return true;
}

// ------------------------------------------------------------------ party (Loadouts rules)
/** Lead = the chosen hero (default the adventurer's own hero); CPU allies fill the LDS party cap (game.lobby party first,
 *  then the highest-level unlocked heroes at camp); summons = game.lobbySummons first, then the next best heroes, up to
 *  summonSlots (+1 Summon items). Heroes away on an Explore trip never join. */
export function storyParty(game, p, lead = null) {
  const away = awayIds(p);
  const ok = (id) => HEROES[id] && heroUnlocked(p, id) && !away.has(id);
  const L = lead && ok(lead) ? lead : ok(p.heroId) ? p.heroId : HERO_ORDER.find(ok) || 'bram';
  const cap = Math.max(1, Math.min(MAX_PARTY, (partySlots(p, L) || {}).cap || partyBase()));
  const lvl = (id) => ((p.heroes && p.heroes[id] && p.heroes[id].level) || 1);
  const byLevel = HERO_ORDER.filter(ok).sort((a, b) => lvl(b) - lvl(a));
  const ids = [L];
  const lobby = Array.isArray(game && game.lobby) ? game.lobby.map((x) => x && x.heroId) : [];
  for (const id of [...armyIds(p), ...lobby, ...byLevel]) { if (ids.length >= cap) break; if (ok(id) && !ids.includes(id)) ids.push(id); }   // MYTEAM army first
  const smax = 0, summons = [];   // MYTEAM: summon allies off (each +1 Summon is an army seat now: partySlots)
  const pref = Array.isArray(game && game.lobbySummons) ? game.lobbySummons : [];
  for (const id of [...pref, ...byLevel]) { if (summons.length >= smax) break; if (ok(id) && !ids.includes(id) && !summons.includes(id)) summons.push(id); }
  return { lead: L, ids, summons, cap, smax };
}

// ------------------------------------------------------------------ start
export function canStart(game, p, ch, stageId) {
  const s = stageOf(ch, stageId);
  if (!p || !s) return { ok: false, msg: 'Unknown stage.' };
  const c = chapterOf(p, ch);
  if (!chapterUnlocked(p, ch)) return { ok: false, msg: `Finish Chapter ${CHAPTERS[ch].n - 1} first.` };
  autoCompanion(p, ch);
  if (!c.companion) return { ok: false, msg: 'Watch the prologue and choose a companion first.' };
  if (s.n > c.stage) return { ok: false, msg: 'Clear the previous stage first.' };
  const cost = stageCost(s);
  if (cost > 0 && !staminaBypass(game) && tickStamina(p).cur < cost) return { ok: false, msg: 'Not enough Stamina.', cost };
  return { ok: true, cost };
}
const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** Build the run + room node of a stage (no scene change, no Stamina). opts {lead, dev, seed, now}. */
export async function buildStageRun(game, p, ch, stageId, opts = {}) {
  const { newRun, makeNode } = await import('./run.js');
  return buildStageRunWith(newRun, makeNode, game, p, ch, stageId, opts);
}
export function buildStageRunWith(newRun, makeNode, game, p, ch, stageId, opts = {}) {
  const s = stageOf(ch, stageId), c = chapterOf(p, ch);
  const party = storyParty(game, p, opts.lead);
  const dev = opts.dev || 'kb1';
  const players = party.ids.map((id, i) => ({ heroId: id, dev: i === 0 ? dev : 'bot' + (i - 1), isBot: i > 0, colorIdx: i }));
  const runsBefore = game && game.save && game.save.stats ? game.save.stats.runs || 0 : 0;
  const now = opts.now != null ? opts.now : Date.now();
  const seed = opts.seed != null ? opts.seed >>> 0 : hash(`${p.id || p.name}|${ch}|${stageId}|${now}`);
  const run = newRun(game, { players, difficulty: 'normal', seed, profile: p });
  if (game && game.save && game.save.stats) game.save.stats.runs = runsBefore;   // a story stage is not an adventure run
  run.act = Math.max(0, Math.min(2, s.act | 0));   // stage difficulty band (ACT_MULT + monster DEF), data/story_ch1.js `act`
  run.players.forEach((sl) => { sl.build = heroBuild(p, sl.heroId); sl.profile = false; });
  run._v3 = true; run._boostsDone = true; run._staminaPaid = true;
  run.summons = party.summons.map((id) => ({ heroId: id, build: heroBuild(p, id), hpFrac: 1 }));
  const comp = stageCompanion(p, ch, party.ids.concat(party.summons));
  run.story = { ch, stage: s.id, lead: party.lead, companion: comp.id, compSwapMsg: comp.swapped ? comp.msg : null, type: s.type, startedAt: now,
    injury: !!(s.injury && !c.won[s.id] && comp.id) };
  const node = makeNode(run, s.type === 'boss' ? 'boss' : 'battle', s.biome || 'forest', 2, 0);
  if (s.boss) node.bossId = s.boss;
  node.title = s.title; node.quest = s.title; node.story = true; node.night = !!s.night;
  run.map.nodes.push(node); run.map.current = node.id;
  return { run, node, party };
}
/** Pay Stamina and open the stage room (scene change). -> {ok, msg} */
export async function startStage(game, p, ch, stageId, opts = {}) {
  const ck = canStart(game, p, ch, stageId);
  if (!ck.ok) return ck;
  if (!game || !game.scenes || !game.scenes.room) return { ok: false, msg: 'Battles are not available.' };
  const { run, node, party } = await buildStageRun(game, p, ch, stageId, opts);
  const st = storyOf(p), s = stageOf(ch, stageId);
  let paid = 0;
  const cost = stageCost(s), stam = tickStamina(p);
  if (cost > 0 && stam.cur >= cost) { if (stam.cur >= stam.max) stam.last = Date.now(); stam.cur -= cost; paid = cost; }
  st.battle = { ch, stage: stageId, at: Date.now(), paid, lead: party.lead };
  game.run = run;
  persist(game);
  game.goto('room', { node }, 'iris');
  return { ok: true };
}

// ------------------------------------------------------------------ end of a stage
/** Stars of a won stage: [win, ★2, ★3] from the room metrics {time, anyDown, fruitFrac, basketLost, cartFrac, boarHits,
 *  catchT, checkpoint, riders, rescueT}. */
export function evalStars(s, result, m = {}) {
  if (result !== 'win') return [false, false, false];
  const one = (c) => {
    if (!c) return false;
    switch (c.kind) {
      case 'time': return m.time != null && m.time <= c.v;
      case 'noDown': return !m.anyDown;
      case 'fruit': return (m.fruitFrac || 0) * 100 >= c.v - 1e-9;
      case 'baskets': return !m.basketLost;
      case 'cart': return (m.cartFrac || 0) * 100 >= c.v - 1e-9;
      case 'hits': return (m.boarHits || 0) <= c.v;
      case 'catch': return m.catchT != null && m.catchT <= c.v;
      case 'checkpoint': return m.checkpoint != null && m.checkpoint < c.v;
      case 'riders': return (m.riders || 0) >= c.v;
      case 'rescue': return m.rescueT != null && m.rescueT <= c.v;
      case 'rainHits': return (m.rainHits || 0) <= c.v;
      case 'cages': return m.cagesT != null && m.cagesT <= c.v;
      case 'carrier': return (m.carrierFrac || 0) * 100 >= c.v - 1e-9;
      case 'supplies': return (m.fruitFrac || 0) * 100 >= c.v - 1e-9;
      case 'crates': return !m.basketLost;
      default: return false;
    }
  };
  return [true, one(s.stars && s.stars[0]), one(s.stars && s.stars[1])];
}
/** Chief Alder (Town Friendship, data/town_npcs.js 'chief') Lv 1+: Story Gold Tokens +5 %. */
export function chiefSunMul(p) { const lv = int(p && p.town && p.town.chief && p.town.chief.lv); return lv >= 1 ? 1.05 : 1; }
/** Give a reward block {items: [{id, n}], exp, bp, title} (id 'moon' = Silver Tokens on the save). -> granted list. */
export function grantReward(game, p, R, heroIds, opts = {}) {
  const out = [];
  if (!R) return out;
  for (const it of R.items || []) {
    let n = int(it.n);
    if (!n) continue;
    if (it.id === GOLD_ID && opts.sunMul) n = Math.max(1, Math.round(n * opts.sunMul));
    if (it.id === 'moon') { if (game && game.save) game.save.feathers = int(game.save.feathers) + n; out.push({ id: 'moon', n }); continue; }
    if (!itemDef(it.id)) continue;
    const d = itemDef(it.id);
    if (d && (d.use === 'stamina' || +d.stamina > 0)) continue;   // house rule: never Stamina
    const got = storeEntry(p, { id: it.id, n });
    if (got) out.push({ id: it.id, n: got });
  }
  if (R.exp > 0) for (const id of heroIds || []) { addHeroExp(p, id, R.exp); }
  if (R.exp > 0) out.push({ id: 'exp', n: int(R.exp) });
  if (R.bp > 0) { addBpXp(p, R.bp); out.push({ id: 'bp', n: int(R.bp) }); }
  return out;
}
/** Replay rewards: Sun x repeatSun + each repeatDrops row [item, n, chance %] x storyDropRate. rand() 0..1. */
export function repeatReward(s, rand = Math.random) {
  const sun = ((s.firstReward && s.firstReward.items) || []).find((x) => x.id === GOLD_ID);
  const items = [];
  if (sun) items.push({ id: GOLD_ID, n: Math.max(1, Math.round(sun.n * STORY_RULES.repeatSun)) });
  const k = storyDropRate();
  for (const [id, n, ch] of s.repeatDrops || []) if (rand() * 100 < (+ch || 0) * k) items.push({ id, n: Math.max(1, int(n)) });
  return { items, exp: Math.round(((s.firstReward && s.firstReward.exp) || 0) * 0.4), bp: Math.round(((s.firstReward && s.firstReward.bp) || 0) * 0.3) };
}
/**
 * The stage room ended. result 'win' | 'lose' | 'abandon'; info {time, metrics, heroes (party ids), rand}.
 * Stars, first-clear rewards (once), replay rewards, Stamina refund on a loss, next stage unlock, chapter end flag.
 */
export function stageEnd(game, p, result, info = {}) {
  const st = storyOf(p), B = st.battle || info.battle;
  const out = { result, stars: [false, false, false], gained: 0, first: false, rewards: [], refund: 0, chapterDone: false, chests: [] };
  if (!B) return out;
  const C = CHAPTERS[B.ch], s = stageOf(B.ch, B.stage), c = st.ch[B.ch];
  out.ch = B.ch; out.stage = B.stage;
  st.battle = null;
  if (!s) { persist(game); return out; }
  if (result !== 'win') {
    if (STORY_RULES.refundOnLose && B.paid > 0) { addStamina(p, B.paid); out.refund = B.paid; }
    persist(game);
    return out;
  }
  const m = info.metrics || {};
  out.stars = evalStars(s, 'win', m);
  const n = out.stars.filter(Boolean).length, before = c.stars[s.id] || 0;
  if (n > before) { c.stars[s.id] = n; out.gained = n - before; }
  if (m.time != null && (!c.best[s.id] || m.time < c.best[s.id])) c.best[s.id] = Math.round(m.time * 10) / 10;
  const heroes = info.heroes || [];
  const sunMul = chiefSunMul(p);
  if (!c.won[s.id]) {
    c.won[s.id] = Date.now(); out.first = true;
    out.rewards = grantReward(game, p, s.firstReward, heroes, { sunMul });
    if (s.firstReward && s.firstReward.title && !c.titles.includes(s.firstReward.title)) { c.titles.push(s.firstReward.title); out.title = s.firstReward.title; }
  } else {
    out.rewards = grantReward(game, p, repeatReward(s, info.rand || Math.random), heroes, { sunMul });
    out.replay = true;
  }
  c.stage = Math.max(c.stage, Math.min(C.stages.length, s.n + 1));
  if (s.n >= C.stages.length && !c.done) {
    c.done = true; st.flags[C.flag] = true; out.chapterDone = true;
    // chapters 2-3: the chapter companion joins as a hero (once; never on a replay / sweep)
    const comp = COMPANIONS[c.companion];
    if (C.heroJoin === 'companion' && comp && comp.hero && !st.joined[comp.id]) {
      st.joined[comp.id] = B.ch;
      const g = grantHero(p, comp.hero);
      out.heroJoined = comp.hero; out.heroJoinedNew = !!g.ok; out.companionJoined = comp.id;
    }
  }
  persist(game);
  return out;
}
/** Chapter star chests: claim every reached, unclaimed chest. -> [{at, rewards}] */
export function claimChests(game, p, ch) {
  const C = CHAPTERS[ch], c = chapterOf(p, ch), tot = totalStars(p, ch), out = [];
  for (const k of C.chests) {
    if (tot < k.at || c.chest.includes(k.at)) continue;
    c.chest.push(k.at);
    const got = grantReward(game, p, k.reward, []);
    if (k.reward.title && !c.titles.includes(k.reward.title)) c.titles.push(k.reward.title);
    out.push({ at: k.at, rewards: got });
  }
  if (out.length) persist(game);
  return out;
}
/** pause > Abandon / a room that never finished: refund the Stamina, no rewards. */
export function abandonStage(game, p) { return stageEnd(game, p, 'abandon'); }
/** Sweep (Battle Pass Premium perk, docs §2.6 Q5): replay rewards of a 3-star stage without playing; still costs Stamina. */
export function canSweep(game, p, ch, stageId) {
  const s = stageOf(ch, stageId);
  if (!s || !p) return { ok: false, msg: 'Unknown stage.' };
  if (!autoplayEnabled()) return { ok: false, msg: 'Sweep is switched off.' };
  if ((chapterOf(p, ch).stars[s.id] || 0) < 3) return { ok: false, msg: 'Sweep needs 3 stars on this stage.' };
  let prem = false;
  try { prem = !!bpOf(p).premium || !!(game && game.params && (game.params.autoplay === '1' || game.params.autoplay === 'on')); } catch (e) { prem = false; }
  if (!prem) return { ok: false, msg: 'Sweep is a Battle Pass Premium perk.' };
  const cost = stageCost(s);
  if (cost > 0 && !staminaBypass(game) && tickStamina(p).cur < cost) return { ok: false, msg: 'Not enough Stamina.' };
  return { ok: true, cost };
}
export function sweepStage(game, p, ch, stageId, rand = Math.random) {
  const ck = canSweep(game, p, ch, stageId);
  if (!ck.ok) return Object.assign({ result: 'none' }, ck);
  const s = stageOf(ch, stageId), stam = tickStamina(p);
  if (ck.cost > 0 && stam.cur >= ck.cost) { if (stam.cur >= stam.max) stam.last = Date.now(); stam.cur -= ck.cost; }
  const party = storyParty(game, p, null);
  const rewards = grantReward(game, p, repeatReward(s, rand), party.ids, { sunMul: chiefSunMul(p) });
  persist(game);
  return { ok: true, result: 'sweep', ch, stage: stageId, stars: [true, true, true], gained: 0, rewards, replay: true };
}
export { heroData };
