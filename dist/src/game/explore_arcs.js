// V8 — Hero Tales: the side stories of the 18 recruitable Explore heroes (docs/ARCH.md §21). Pure + Node-safe.
// Data: data/explore_heroes.js ARCS. State: profile.expedition.arcs[arcId] =
//   {step (-1 = not open yet, else the current step index), seen (highest step scene watched, -1 = none),
//    won {stepId: true} (tale battles won), base (visits of the current step's explore target when it began),
//    pet (Sylas' tale: the pet that went missing, fixed when the tale opens), done (the epilogue was reached), at}
// A tale opens when the main story reaches its `after` beat, then advances like the main story (advanceArcs runs from
// game/explore_story.js advanceStory, i.e. after every claim / fight / favour / meeting). Tale battles reuse the story
// battle flow: storyBattleAt -> arcBattleAt (a trip carries entry.story = step id), winStoryBattle -> winArcBattle.
import { ARCS, ARC_BY_ID, ARC_STEP_BY_ID, ARC_BATTLE_REWARD, ARC_BOND, HERO_TABLE } from '../data/explore_heroes.js';
import { BEAT_BY_ID } from '../data/explore_story.js';
import { LOCATIONS, volOf } from '../data/expeditions.js';
import { NPC_ROSTER } from '../data/explore_npcs.js';
import { PETS, PET_ORDER } from '../data/pets.js';
import { HEROES } from '../data/heroes.js';
import { meetNpc, addBond, bondOf, questDone, perksOf } from './explore_bonds.js';
import { addGold, addStars } from './profile.js';
import { withoutNew } from './newitems.js';
import { EXPLORE_STORY } from '../data/config.js';   // demo seeding is never NEW

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const persist = (game) => { if (game && game.persist) game.persist(); };
const int = (v, d) => (Number.isFinite(+v) ? Math.floor(+v) : d);
/** V9 perk 'story' (Old Wen in the camp, or the debug override expedition.perkDebug): tale battles +25 % Gold Tokens. */
const storyPerk = (p) => { const d = p.expedition && p.expedition.perkDebug; return +((d && d.story) || perksOf(p).story || 0); };

function blankArc() { return { step: -1, seen: -1, won: {}, base: 0, pet: null, done: false, at: 0 }; }
/** Repair profile.expedition.arcs (called from game/explore_story.js fixStory, i.e. from expOf). */
export function fixArcs(e) {
  const src = e.arcs && typeof e.arcs === 'object' ? e.arcs : {};
  const out = {};
  for (const a of ARCS) {
    const s = src[a.id] && typeof src[a.id] === 'object' ? src[a.id] : {};
    const st = blankArc();
    st.step = clamp(int(s.step, -1), -1, a.steps.length - 1);
    st.seen = clamp(int(s.seen, -1), -1, st.step);
    st.won = s.won && typeof s.won === 'object' ? Object.fromEntries(Object.keys(s.won).filter((k) => ARC_STEP_BY_ID[k]).map((k) => [k, true])) : {};
    st.base = Math.max(0, int(s.base, 0));
    st.pet = typeof s.pet === 'string' && PETS[s.pet] ? s.pet : null;
    st.done = st.step === a.steps.length - 1;
    st.at = +s.at || 0;
    out[a.id] = st;
  }
  e.arcs = out;
  return out;
}
const ALL = (p) => { const e = p.expedition; if (!e.arcs) fixArcs(e); return e.arcs; };
export function arcState(p, id) { const all = ALL(p); return all[id] || (all[id] = blankArc()); }
export { ARCS, ARC_BY_ID };
/** The beat a tale waits for (main story). */
export function arcAfterBeat(arc) { return BEAT_BY_ID[arc.after] || null; }
/** Has the main story reached the tale's `after` beat? */
export function arcOpen(p, arc) {
  const b = arcAfterBeat(arc), s = p.expedition && p.expedition.story;
  return !b || (s && s.beat >= b.index);
}
/** 'locked' (main story not far enough) | 'new' (open, nothing watched) | 'active' | 'done' (epilogue reached). */
export function arcStatus(p, id) {
  const a = ARC_BY_ID[id], st = arcState(p, id);
  if (!a) return 'locked';
  if (st.step < 0) return arcOpen(p, a) ? 'new' : 'locked';
  if (st.step >= a.steps.length - 1) return 'done';
  return st.seen < 0 ? 'new' : 'active';
}
export function arcComplete(p, id) { const a = ARC_BY_ID[id]; return !!a && arcState(p, id).step >= a.steps.length - 1; }
/** Current step of a tale (null before it opens). */
export function arcStep(p, id) { const a = ARC_BY_ID[id], st = arcState(p, id); return a && st.step >= 0 ? a.steps[st.step] : null; }

/** Is a tale step's objective done? */
export function arcObjectiveDone(p, step) {
  const ref = step && ARC_STEP_BY_ID[step.id], o = step && step.objective;
  if (!ref || !o) return false;
  const st = arcState(p, ref.arc.id), e = p.expedition;
  if (o.explore) return ((e.visits && e.visits[o.explore]) || 0) > (ref.index === st.step ? st.base || 0 : 0);
  if (o.battle) return !!st.won[step.id];
  if (o.quest) return questDone(p, o.quest);
  if (o.meet) return bondOf(p, o.meet).met;
  return false;
}
const baseOf = (p, step) => { const o = step && step.objective, v = p.expedition.visits; return o && o.explore && v ? v[o.explore] || 0 : 0; };
function enterStep(p, arc, st, step, now) {
  st.base = baseOf(p, step);
  for (const id of step.meets || []) meetNpc(p, id, { story: true, now });
  if (!step.objective && !st.done) { st.done = true; addBond(p, arc.npc, ARC_BOND.done); }
}
/** Open tales whose `after` beat was reached and move every tale on while its objective is done. -> steps newly reached. */
export function advanceArcs(game, p, now = Date.now()) {
  if (!EXPLORE_STORY || !p || !p.expedition) return [];   // old Hero Tales off with the old Explore story (2026-10-30: Rook's tale still played)
  const reached = [];
  for (const a of ARCS) {
    const st = arcState(p, a.id);
    if (st.step < 0) {
      if (!arcOpen(p, a)) continue;
      st.step = 0; st.at = now;
      if (a.pet && !st.pet) st.pet = petOf(p);
      enterStep(p, a, st, a.steps[0], now);
      reached.push(a.steps[0]);
    }
    for (let guard = 0; guard < a.steps.length; guard++) {
      if (st.step >= a.steps.length - 1 || !arcObjectiveDone(p, a.steps[st.step])) break;
      st.step += 1;
      enterStep(p, a, st, a.steps[st.step], now);
      reached.push(a.steps[st.step]);
    }
  }
  if (reached.length) persist(game);
  return reached;
}

// ------------------------------------------------------------------ tale battles
/** The first tale step that is a battle at `loc` and not won yet (null if none). */
export function arcBattleAt(p, loc) {
  if (!EXPLORE_STORY || !p || !p.expedition) return null;
  for (const a of ARCS) {
    const st = arcState(p, a.id);
    if (st.step < 0) continue;
    const s = a.steps[st.step], o = s.objective;
    if (o && o.battle && o.battle.loc === loc && !st.won[s.id]) return s;
  }
  return null;
}
/** Every tale battle currently waiting: [{arc, step, loc}] (map markers / Story panel). */
export function arcBattles(p) {
  const out = [];
  if (!p || !p.expedition) return out;
  for (const a of ARCS) {
    const st = arcState(p, a.id);
    if (st.step < 0) continue;
    const s = a.steps[st.step], o = s.objective;
    if (o && o.battle && !st.won[s.id]) out.push({ arc: a, step: s, loc: o.battle.loc });
  }
  return out;
}
/** Tale battles won in one tale (Morgash's duels). */
export function arcWins(p, id) { const st = arcState(p, id); return Object.keys(st.won).length; }
/** A tale battle was won (room or auto-resolve): reward + advance. -> {gold, star, reached[], side} */
export function winArcBattle(game, p, stepId, now = Date.now()) {
  const ref = ARC_STEP_BY_ID[stepId];
  if (!ref || !ref.step.objective || !ref.step.objective.battle) return { gold: 0, star: 0, reached: [], side: true };
  const st = arcState(p, ref.arc.id);
  if (st.won[stepId]) return { gold: 0, star: 0, reached: [], side: true };
  st.won[stepId] = true;
  const L = LOCATIONS[ref.step.objective.battle.loc];
  const base = ARC_BATTLE_REWARD.gold + ARC_BATTLE_REWARD.perDanger * ((L && L.danger) || 1), perk = storyPerk(p);
  const gold = perk ? Math.round(base * (1 + perk)) : base;
  addGold(p, gold);
  addStars(p, ARC_BATTLE_REWARD.star);
  const reached = advanceArcs(game, p, now);
  persist(game);
  return { gold, star: ARC_BATTLE_REWARD.star, reached, side: true };
}

// ------------------------------------------------------------------ scenes
/** First tale scene reached but not watched: {arc, idx} or null (tales in ARCS order). */
export function nextArcUnseen(p) {
  if (!EXPLORE_STORY || !p || !p.expedition) return null;
  for (const a of ARCS) { const st = arcState(p, a.id); if (st.step >= 0 && st.seen < st.step) return { arc: a, idx: st.seen + 1 }; }
  return null;
}
export function arcUnseenCount(p) { return p && p.expedition ? ARCS.filter((a) => { const st = arcState(p, a.id); return st.step >= 0 && st.seen < st.step; }).length : 0; }
export function markArcSeen(game, p, arcId, idx) {
  const st = arcState(p, arcId);
  if (idx > st.seen) { st.seen = Math.min(idx, st.step); persist(game); }
}
/** Story panel info for a tale's current objective: {step, goal, loc, via?, battle, quest, final, page (V9 map page)} */
export function arcObjectiveInfo(p, id) {
  const s = arcStep(p, id);
  if (!s) return null;
  const o = s.objective;
  let loc = s.marker || null;
  if (o && o.battle) loc = o.battle.loc;
  if (o && o.explore) loc = o.explore;
  const hidden = !!(loc && LOCATIONS[loc] && p.expedition.unlocked && !p.expedition.unlocked.includes(loc));
  return { step: s, goal: s.goal, loc, hidden, battle: !!(o && o.battle), quest: o && o.quest, final: !o, done: arcObjectiveDone(p, s), page: loc && LOCATIONS[loc] ? volOf(loc) : 1 };
}

// ------------------------------------------------------------------ pets (Sylas' tale) + hero names
/** The adventurer's pet: the main hero's pet, else the first pet owned, else Mochi. */
export function petOf(p) {
  const h = p && p.heroes && p.heroes[p.heroId];
  if (h && h.pet && PETS[h.pet]) return h.pet;
  const own = PET_ORDER.find((id) => p && p.pets && p.pets[id] > 0);
  return own || 'mochi';
}
/** The pet of Sylas' tale (fixed when the tale opens; until then the current pet). */
export function arcPet(p) { const st = p && p.expedition && p.expedition.arcs && p.expedition.arcs.sylas; return st && st.pet && PETS[st.pet] ? st.pet : petOf(p); }
export function petName(p) { const id = arcPet(p); return (PETS[id] && PETS[id].name) || 'Piglet'; }
/** Name / title / class of a V8 hero: HEROES when filled in, else the brief's roster table. */
export function heroLabel(id) {
  const h = HEROES[id], t = HERO_TABLE[id] || [];
  return { name: (h && h.name) || t[0] || (NPC_ROSTER[id] && NPC_ROSTER[id].name) || id, title: (h && h.title) || t[1] || '', cls: (h && h.class) || t[2] || '' };
}

/** Debug / screenshots (?exparc=<id>:<step>[:won]): open a tale at a step (earlier battles won, its NPC met). */
/** (demo seeding never marks items NEW) */
export function seedArcDemo(...a) { return withoutNew(() => seedArcDemo_(...a)); }
function seedArcDemo_(game, p, spec) {
  const [id, n] = String(spec || '').split(':');
  const a = ARC_BY_ID[id];
  if (!a) return false;
  const st = arcState(p, id), k = clamp(int(n, 0), 0, a.steps.length - 1);
  if (st.demo === spec) return false;
  for (let i = 0; i <= k; i++) for (const m of a.steps[i].meets || []) meetNpc(p, m, { story: true });
  for (let i = 0; i < k; i++) { const s = a.steps[i]; if (s.objective && s.objective.battle) st.won[s.id] = true; }
  if (a.pet && !st.pet) st.pet = petOf(p);
  st.step = k; st.seen = k - 1; st.base = baseOf(p, a.steps[k]); st.done = k === a.steps.length - 1; st.demo = spec;
  for (const m of a.steps[k].meets || []) meetNpc(p, m, { story: true });
  persist(game);
  return true;
}
