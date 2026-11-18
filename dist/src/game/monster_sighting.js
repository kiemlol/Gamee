// RANDOM EVENTS, starting with MONSTER SIGHTED (user 2026-11-03: "จะเป็นอีเว้นเด้งขึ้นมา อยู่ได้ 1 ชั่วโมงหรือ เมื่อเข้าไปสู้แล้ว ชนะก็จะหายไปเลย", "ให้ระบบนี้ สุ่มเกิดกับผู้เล่นแต่ละคน ในอนาคตจะสุ่มอีเว้นหลายแบบ ใช้หลักอันนี้เลยมีภาพพร้อมให้เลือก"): per player, in the save (profile.sighting {id, start, end, seen},
// profile.sightNext = when the next one may come). In the camp it pops up the event window (scenes/hub_sightpop.js) once; the camp icon reopens it. It goes away after GAME_RULES.sightingMins, or on a win;
// a lost fight leaves it open. The fight = the monster's event level (Stamina -1, the same loot, the event boss numbers), run.eventKind 'sighting'. Rules in หลังบ้าน, group 'Monster sighted'. ?sight=1 = one now (test).
import { GAME_RULES } from '../data/config.js';
import { MONSTER_NOTICE, SIGHT_IDS } from '../data/monster_notice.js';   // add an event there and it joins the draw
import { pickMini } from './mini_hunt.js';   // the 24 minibosses: who comes depends on the player's level + who they met

const R = (k, d) => (GAME_RULES[k] == null ? d : GAME_RULES[k]), MIN = 60000;
let forced = false;   // ?sight=1 works once per page load
const nextGap = (r = Math.random) => { const a = R('sightingGapMin', 30), b = Math.max(a, R('sightingGapMax', 90)); return (a + r() * (b - a)) * MIN; };
/** The very first one after story stage 5 comes soon (user 2026-11-05: "ตั้งแต่ผู้เล่นผ่านด่านที่ 5 ... มาเลยหรือภายใน 1-10 นาที"). */
const firstGap = (r = Math.random) => { const a = R('sightingFirstMin', 1), b = Math.max(a, R('sightingFirstMax', 10)); return (a + r() * (b - a)) * MIN; };
/** Random events wait for the story (user 2026-11-04: "อีเว้น มินิบอส จะไม่เด้งจนกว่าผู้เล่นจะผ่านด่านที่ 5 ของเนื้อเรื่องก่อน"): story stage won = profile.ch1.cleared. */
export const sightOpenFor = (p) => !!p && ((p.ch1 && +p.ch1.cleared) || 0) >= R('sightingStage', 5);
/** The open sighting of this profile, or null. */
export function sightActive(p, now = Date.now()) { const s = p && p.sighting; return R('sightingOn', true) && s && now < s.end && (s.forced || sightOpenFor(p)) ? s : null; }   // OFF also hides one already open
/** The next one is on its way (user 2026-11-05: "ควรมี icon บอก ... อีกกี่นาที"): the time it comes (ms), or 0 when one is open, the events are off or the story is not there yet. */
export function sightComing(p, now = Date.now()) { return p && R('sightingOn', true) && sightOpenFor(p) && !sightActive(p, now) && +p.sightNext > now ? +p.sightNext : 0; }
/** Tell the player once per wait: -> the time it comes when the camp should say so now, else 0. */
export function sightTellDue(p, now = Date.now()) { const at = sightComing(p, now); if (!at || p.sightTold === at) return 0; p.sightTold = at; return at; }
/** Which event comes: at random by weight (default 1), never the same one twice in a row while there are others. */
export function pickSight(last, r = Math.random) {
  const L = SIGHT_IDS().filter((id) => id !== last), ids = L.length ? L : SIGHT_IDS();
  let t = r() * ids.reduce((a, id) => a + (MONSTER_NOTICE[id].weight || 1), 0);
  for (const id of ids) { t -= MONSTER_NOTICE[id].weight || 1; if (t < 0) return id; }
  return ids[ids.length - 1];
}
function open(p, now, r) { const id = pickMini(p, p.sightLast, r) || pickSight(p.sightLast, r); if (id !== 'quest') p.sightLast = id; p.sighting = { id, start: now, end: now + Math.max(1, R('sightingMins', 60)) * MIN, seen: false }; return p.sighting; }
/** Camp, once a second: ends an old sighting, opens a new one when its time has come. -> the sighting whose notice must pop up now, or null. */
export function sightTick(game, p, now = Date.now(), r = Math.random) {
  if (!p) return null;
  const P = game.params, force = P && (P.sight === '1' || P.sight === 1) && !forced;
  if (force) forced = true;   // used up on the first tick, even when one is open already: else it opened a new one right after a win (user 2026-11-03: "สู้จบ อีเว้นต้องหาย")
  const s0 = p.sighting;
  if (s0 && MONSTER_NOTICE[s0.id] && MONSTER_NOTICE[s0.id].off) { p.sighting = null; p.sightNext = now + nextGap(r); if (game.persist) game.persist(); }   // an open card of an event taken out of the game
  if (s0 && now >= s0.end) { p.sighting = null; p.sightNext = now + nextGap(r); if (game.persist) game.persist(); }
  if (!force && !sightOpenFor(p)) return null;   // before story stage 5: no timer, no popup; the first one comes a random wait after it is won
  if (R('sightingOn', true) && !p.sighting) {
    if (p.sightNext == null) { p.sightNext = now + firstGap(r); if (game.persist) game.persist(); }   // the first one: a short random wait of its own, so players do not all get one together
    if (force || now >= p.sightNext) { open(p, now, r); if (force && p.sighting) p.sighting.forced = true; }
  }
  const s = p.sighting;
  if (!s || s.seen) return null;
  s.seen = true; if (game.persist) game.persist();
  return s;
}
/** "ออกล่า!": the fight, same checks as an event. -> an error text or null */
export async function startSighting(game, from = 'hub') {
  const { MARCH_LEVELS, armyParty, startMarch } = await import('./march.js');
  const { activeProfile, canAdventure, staminaNextMs } = await import('./profile.js');
  const p = activeProfile(game), s = sightActive(p);
  if (!s) return 'อสูรหนีไปแล้ว';
  if (!canAdventure(game, p)) { const t = Math.ceil(staminaNextMs(p) / 1000); return `Stamina หมด · +1 ใน ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }
  const players = armyParty(game);
  if (!players.length) return 'ยังไม่มีทัพ';
  const N = MONSTER_NOTICE[s.id], ids = Object.keys(MARCH_LEVELS).filter((k) => N.levels.test(k));
  if (!ids.length) return 'ไม่พบด่านนี้';
  game.lobby = players; game.lobbySummons = []; game.lobbyFrom = from;
  startMarch(game, players, ids[Math.floor(Math.random() * ids.length)], 'day');
  if (game.run) game.run.eventKind = 'sighting';
  return null;
}
/** "ปล่อยมันไป": it goes away now, no reward; the next wait starts. */
/** A quest moved on: its next step or another try comes after a short wait (rules sightingClueMin / Max), not the long one. */
export function sightSoon(game, p, r = Math.random) { const a = R('sightingClueMin', 3), b = Math.max(a, R('sightingClueMax', 8)); p.sighting = null; p.sightNext = Date.now() + (a + r() * (b - a)) * MIN; if (game.persist) game.persist(); }
/** The quest's last step: the boss shows itself now. */
export function sightOpenBoss(game, p, boss) { const now = Date.now(); p.sightLast = boss; p.sighting = { id: boss, start: now, end: now + Math.max(1, R('sightingMins', 60)) * MIN, seen: true }; if (game.persist) game.persist(); return p.sighting; }
export function sightDismiss(game, p) { if (!p) return; p.sighting = null; p.sightNext = Date.now() + nextGap(); if (game.persist) game.persist(); }
/** march.js marchRoomSetup: a won sighting fight closes it (run.eventKind is set just after the room is asked for, so read it at the win). */
export function installSighting(w, game, activeProfile) {
  w.events.on('roomWin', () => {
    if (!game.run || game.run.eventKind !== 'sighting' || game.run.test) return;
    const p = activeProfile(game);
    if (!p || !p.sighting) return;
    p.sighting = null; p.sightNext = Date.now() + nextGap();
    if (game.persist) game.persist();
  });
}
