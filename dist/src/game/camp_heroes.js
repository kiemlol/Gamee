// CAMP HEROES (user 2026-10-19): the player picks which owned heroes come down to the camp hub (Town Bonds screen,
// page "Camp Heroes"; scenes/camp_heroes_page.js). The camp (scenes/hub.js) spawns exactly campHeroIds(p).
//   profile.campHeroes: undefined / null = AUTO (the old behaviour, every save starts here: Explore recruits first,
//                       newest first, up to 6, then roster order, filled to CAMP_CAP, heroes away on an expedition skipped)
//                       [ids]           = CUSTOM picks (only these come down; away heroes return when they are back)
//   The active hero (the one the player walks with) is always in camp and never counts toward the cap. Service NPCs
//   (Neko, Margaret, Bruno) and townsfolk are not heroes and are never affected.
import { HEROES } from '../data/heroes.js';
import { heroList, heroUnlocked } from './profile.js';
import { awayIds as expAway } from './expedition.js';
import { wpBusy } from './war_points.js';
// away from the camp: out exploring / hurt, AND guarding a war map point outside the city (user 2026-11-07: "ตัวละครที่ไปเฝ้าทัพนอกเมือง
// ต้องหายไปจากหน้าหลักด้วย ไม่ใช่เดินอยู่ในค่าย") or the prison
const awayIds = (p) => { const s = new Set(expAway(p)); try { for (const id of wpBusy(p)) s.add(id); } catch (e) { /* no war map */ } for (const id of (p && p.prisonGuards) || []) s.add(id); return s; };

/** Heroes at once in the camp besides your own (fire spots + walk area; same 13 the camp always had). */
export const CAMP_CAP = 13;

/** Owned heroes (roster order). */
export function ownedHeroes(p) { return heroList().filter((id) => HEROES[id] && heroUnlocked(p, id)); }
export const playerHero = (p) => (p && HEROES[p.heroId] ? p.heroId : heroList()[0]);
export const isCustomCamp = (p) => !!p && Array.isArray(p.campHeroes);

/** AUTO camp list (the pre-picker behaviour): recruits newest first (max 6), then the rest, max CAMP_CAP. */
export function autoCampIds(p, away = awayIds(p)) {
  const me = playerHero(p);
  const pool = heroList().filter((id) => id !== me && heroUnlocked(p, id) && !away.has(id));
  const bondAt = (id) => (p && p.expedition && p.expedition.bonds && p.expedition.bonds[id] && p.expedition.bonds[id].recruitedAt) || 0;
  const recruits = pool.filter((id) => HEROES[id] && HEROES[id].unlock === 'explore').sort((a, b) => bondAt(b) - bondAt(a)).slice(0, 6);
  const all = [...recruits, ...pool.filter((id) => !recruits.includes(id))];
  // tutorial partner (profile.partner = 'milo', game/tutorial.js): always in the AUTO camp, first in line
  const partner = p && typeof p.partner === 'string' && pool.includes(p.partner) ? p.partner : null;
  return (partner ? [partner, ...all.filter((id) => id !== partner)] : all).slice(0, CAMP_CAP);
}

/** The picked heroes (CUSTOM: the saved picks that are still owned; AUTO: who auto-mode puts in the camp). Never the
 *  active hero. Away heroes stay picked (they come down when they are back). */
export function campPicks(p) {
  const me = playerHero(p);
  if (!isCustomCamp(p)) return autoCampIds(p);
  return p.campHeroes.filter((id) => id !== me && HEROES[id] && heroUnlocked(p, id)).slice(0, CAMP_CAP);
}
/** Who the camp spawns right now (besides the player's own hero). */
export function campHeroIds(p, away = awayIds(p)) {
  if (!isCustomCamp(p)) return autoCampIds(p, away);
  return campPicks(p).filter((id) => !away.has(id));
}
export const inCamp = (p, id) => id === playerHero(p) || campPicks(p).includes(id);

/** AUTO -> CUSTOM with the same heroes (before the first change). */
function makeCustom(p) { p.campHeroes = campPicks(p); return p.campHeroes; }

/** Toggle one hero. -> {ok, on, msg, full, mine, locked} */
export function toggleCampHero(p, id) {
  if (!p || !HEROES[id]) return { ok: false, msg: 'Unknown hero.' };
  if (id === playerHero(p)) return { ok: false, mine: true, msg: 'Your own hero is always in the camp.' };
  if (!heroUnlocked(p, id)) return { ok: false, locked: true, msg: `${HEROES[id].name} has not joined you yet.` };
  const list = makeCustom(p), i = list.indexOf(id);
  if (i >= 0) { list.splice(i, 1); return { ok: true, on: false, msg: `${HEROES[id].name} rests in the tent.` }; }
  if (list.length >= CAMP_CAP) return { ok: false, full: true, msg: `The camp is full (${CAMP_CAP} / ${CAMP_CAP}). Send someone to rest first.` };
  list.push(id);
  return { ok: true, on: true, msg: `${HEROES[id].name} comes down to the camp!` };
}
/** Random picks: CAMP_CAP owned heroes (or fewer when you own fewer). rnd = () => [0, 1). */
export function randomCamp(p, rnd = Math.random) {
  const me = playerHero(p), pool = ownedHeroes(p).filter((id) => id !== me);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const keep = new Set(pool.slice(0, CAMP_CAP));
  p.campHeroes = ownedHeroes(p).filter((id) => keep.has(id));   // roster order reads nicer in the camp list
  return p.campHeroes;
}
/** Nobody but your own hero. */
export function clearCamp(p) { p.campHeroes = []; return p.campHeroes; }
/** Back to AUTO (the default for every save). */
export function autoCamp(p) { delete p.campHeroes; return campPicks(p); }
