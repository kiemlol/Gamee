// WORLD BOSS client (docs/design/world_boss.md §2, §8.3): the server calls, a small state cache for the camp badge,
// the hunt team (3 + LDS heroes, summons only from "+1 Summon" items - the PvP / Adventure LOADOUTS rule) and the unlock.
//   wb.state = last GET /api/wboss answer (null = never loaded / offline), wb.at = when.
//   Unlock (user 2026-10-21): the first clear of Story Chapter 1 stage 11 = Old Blackback (the black monkey boss); the
//   server's TEST MODE (back office) opens it for everyone while it is on.
import { api, online, pvpAvailable, pvpSlots } from './online.js';
import { activeProfile, heroBuild, heroList, armyIds, armyTeam, armyRows } from './profile.js';
import { MAX_PARTY } from '../data/config.js';
import { wbUnlockedStory } from '../data/world_boss.js';

export const wb = { state: null, at: 0, busy: false, err: '', board: {}, calendar: null };

/** Story gate: Chapter 1 stage 11 (Old Blackback) cleared at least once. */
export function wbStoryUnlocked(p) { return wbUnlockedStory(p); }   // MTW Chapter 1 stage 8 (data/world_boss.js WB_UNLOCK_STAGE)
/** Can this adventurer hunt? (story gate, or the server's test mode). */
export function wbUnlocked(p) { return wbStoryUnlocked(p) || !!(wb.state && wb.state.test); }

/** GET /api/wboss (cached `maxAge` ms). */
export async function refreshWb(maxAge = 0) {
  if (wb.busy || (maxAge && wb.state && Date.now() - wb.at < maxAge)) return { ok: !!wb.state, data: wb.state };
  wb.busy = true;
  const r = await api('/api/wboss');
  wb.busy = false;
  if (r.ok) { wb.state = r.data; wb.at = Date.now(); wb.err = ''; } else wb.err = r.error || 'offline';
  return r;
}
export const fetchWbBoard = (scope = 'week') => api('/api/wboss/board?scope=' + encodeURIComponent(scope));
export const fetchWbCalendar = () => api('/api/wboss/calendar');

// ------------------------------------------------------------------ team (profile.wbTeam / wbSummons)
/** Hunt team hero ids: profile.wbTeam (owned, at the camp, no repeats) filled up to the lead's slots (3 + LDS). */
export function wbTeam(p) {
  const ok = (id) => pvpAvailable(p, id);
  if (armyIds(p).some(ok)) {   // MYTEAM army page sets the hunt team (lead first; the 3 + LDS cap stays)
    const lead = ok(p.heroId) ? p.heroId : armyIds(p).find(ok), lv = (id) => (p.heroes && p.heroes[id] ? p.heroes[id].level : 0);
    return armyTeam(p, lead, pvpSlots(p, lead).heroes, ok);   // the army only (MYTEAM)
  }
  const t = Array.isArray(p && p.wbTeam) ? p.wbTeam.filter((id, i, a) => ok(id) && a.indexOf(id) === i) : [];
  const lv = (id) => (p && p.heroes && p.heroes[id] ? p.heroes[id].level : 0);
  const pool = heroList().filter((id) => ok(id) && !t.includes(id));
  if (p && p.heroId && pool.includes(p.heroId) && !t.length) { t.push(p.heroId); pool.splice(pool.indexOf(p.heroId), 1); }
  if (!t.length && pool.length) { pool.sort((a, b) => lv(b) - lv(a)); t.push(pool.shift()); }
  const cap = pvpSlots(p, t[0]).heroes;
  pool.sort((a, b) => lv(b) - lv(a));
  while (t.length < cap && pool.length) t.push(pool.shift());
  return t.slice(0, cap);
}
export function wbSummons(p, team = null) {
  const T = team || wbTeam(p), max = T.length ? pvpSlots(p, T[0]).summons : 0;
  if (!max) return [];
  const ok = (id) => pvpAvailable(p, id) && !T.includes(id);
  const s = Array.isArray(p && p.wbSummons) ? p.wbSummons.filter((id, i, a) => ok(id) && a.indexOf(id) === i) : [];
  const lv = (id) => (p && p.heroes && p.heroes[id] ? p.heroes[id].level : 0);
  const pool = heroList().filter((id) => ok(id) && !s.includes(id)).sort((a, b) => lv(b) - lv(a));
  while (s.length < max && pool.length) s.push(pool.shift());
  return s.slice(0, max);
}
export function setWbTeam(game, p, ids, summons = null) {
  p.wbTeam = ids.slice(0, MAX_PARTY);
  if (Array.isArray(summons)) p.wbSummons = summons.filter((id) => !p.wbTeam.includes(id));
  if (game && game.persist) game.persist();
}
/** POST /api/wboss/start with fresh builds -> api result; data = {attempt, boss, room, team, me}. */
export async function startHunt(game) {
  const p = activeProfile(game);
  if (!p) return { ok: false, error: 'No adventurer selected' };
  const ids = wbTeam(p), sums = wbSummons(p, ids);
  const rows = armyRows(p);   // MYTEAM army line + its buff per hero (the hunt lines up like the march, game/world.js lineUpArmy)
  const body = { team: ids.map((heroId) => Object.assign({ heroId, build: heroBuild(p, heroId) }, rows.rowOf[heroId] ? { row: rows.rowOf[heroId], lineBuff: rows.buffs[rows.rowOf[heroId]] || null } : {})), summons: sums.map((heroId) => ({ heroId, build: heroBuild(p, heroId) })), unlocked: wbStoryUnlocked(p) };
  const r = await api('/api/wboss/start', { body });
  if (r.ok && r.data && r.data.me && wb.state) wb.state.me = r.data.me;
  return r;
}
/** The hunt room spec from a start answer (game/wb_fight.js launchWorldBoss). */
export function huntSpec(d, st = wb.state) {
  return { seed: d.attempt.seed >>> 0, secs: d.attempt.secs, attempt: d.attempt, boss: d.boss, room: d.room, team: d.team,
    pool: st && st.pool ? { hp: st.pool.hp, hpMax: st.pool.hpMax, level: st.pool.level } : null, me: d.me || (st && st.me) || null,
    grades: st && st.rules ? st.rules.grades : null, par: st && st.rules ? st.rules.par : 1 };
}
/** Camp badge numbers: {tickets, frac, level, bossId} or null (offline / logged out). */
export function badgeInfo() {
  const s = wb.state;
  if (!s || !online.user) return null;
  return { tickets: s.me ? s.me.tickets : 0, frac: s.pool ? s.pool.frac : 1, level: s.pool ? s.pool.level : 1, bossId: s.week ? s.week.bossId : null, test: !!s.test, enabled: s.enabled !== false };
}
