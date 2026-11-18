// Quest progress recorder (camp UI v2.1). Tiny + import-light on purpose: the game modules that fire events (profile
// awardRun, expedition, explore_bonds, town_bonds, npc_fetch, forge, inventory, training, daily...) import ONLY this
// file, so there are no import cycles with game/quests.js (claims / rewards / UI helpers).
//   questEvent(p, kind, n = 1, now)   add progress to every active daily + weekly quest of that kind (data/quests.js)
//   questsOf(p, now)                  -> the (rolled / reset) state: {day, week, daily: {ids, prog, claimed, bonus},
//                                        weekly: {...}, online}
//   setQuestOnline(p, on)             PVP lobby available -> online quests may be picked from the next roll on
//   weekKey(now)                      'YYYY-MM-DD' of the week's Monday (weekly reset: Monday 00:00 local)
// Save: profile.quests (see questsOf). The PVP agent: call questEvent(profile, 'pvp') after each finished match.
import { DAILY_FIXED, DAILY_POOL, DAILY_RANDOM, WEEKLY_POOL, WEEKLY_COUNT, QUEST_BY_ID } from '../data/quests.js';

const pad = (v) => String(v).padStart(2, '0');
export function dayKeyQ(now = Date.now()) { const d = new Date(now); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
/** Monday (local) of the week holding `now`, as a day key. */
export function weekKey(now = Date.now()) {
  const d = new Date(now), back = (d.getDay() + 6) % 7;   // Mon = 0 ... Sun = 6
  return dayKeyQ(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, 12).getTime());
}
/** ms until the next local midnight / the next Monday 00:00. */
export function msToDayReset(now = Date.now()) { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - now; }
export function msToWeekReset(now = Date.now()) { const d = new Date(now), back = (d.getDay() + 6) % 7; return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back + 7).getTime() - now; }

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function seeded(seed) { let a = seed || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function pickN(pool, n, seed, online) {
  const list = pool.filter((q) => online || !q.online), out = [], rand = seeded(hash(seed));
  while (out.length < n && list.length) out.push(list.splice(Math.floor(rand() * list.length) % list.length, 1)[0].id);
  return out;
}
/** The quests of a day / week (same for everyone, seeded by the date). */
export function rollDaily(day, online = false) { return [...DAILY_FIXED.map((q) => q.id), ...pickN(DAILY_POOL, DAILY_RANDOM, 'daily:' + day, online)]; }
export function rollWeekly(week, online = false) { return pickN(WEEKLY_POOL, WEEKLY_COUNT, 'weekly:' + week, online); }

const blank = (ids) => ({ ids, prog: {}, claimed: {}, bonus: false });
function fixSet(s, ids) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.ids)) return blank(ids);
  s.ids = s.ids.filter((id) => QUEST_BY_ID[id]);
  s.prog = s.prog && typeof s.prog === 'object' ? s.prog : {};
  s.claimed = s.claimed && typeof s.claimed === 'object' ? s.claimed : {};
  s.bonus = !!s.bonus;
  return s;
}
export function questsOf(p, now = Date.now()) {
  const q = p.quests && typeof p.quests === 'object' ? p.quests : (p.quests = {});
  const day = dayKeyQ(now), week = weekKey(now);
  if (q.day !== day) { q.day = day; q.daily = blank(rollDaily(day, !!q.online)); }
  else q.daily = fixSet(q.daily, rollDaily(day, !!q.online));
  if (q.week !== week) { q.week = week; q.weekly = blank(rollWeekly(week, !!q.online)); }
  else q.weekly = fixSet(q.weekly, rollWeekly(week, !!q.online));
  return q;
}
export function setQuestOnline(p, on) { if (p) { const q = questsOf(p); q.online = !!on; } }

/** Record n of an event for the active quests. -> [{scope, id, done (just completed)}] */
export function questEvent(p, kind, n = 1, now = Date.now()) {
  if (!p || !kind || !(n > 0)) return [];
  let q;
  try { q = questsOf(p, now); } catch (e) { return []; }
  const out = [];
  for (const scope of ['daily', 'weekly']) {
    const s = q[scope];
    for (const id of s.ids) {
      const def = QUEST_BY_ID[id];
      if (!def || def.kind !== kind || s.claimed[id]) continue;
      const before = s.prog[id] || 0;
      if (before >= def.n) continue;
      s.prog[id] = Math.min(def.n, before + Math.floor(n));
      out.push({ scope, id, done: s.prog[id] >= def.n });
    }
  }
  return out;
}
