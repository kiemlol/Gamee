// MAIN JOB display names (user 2026-10-20). A job hero is shown with its OWNER'S name ("Kittisak", class line "Swordman")
// without touching the shared HEROES data: callers ask for a per-owner VIEW of the hero (Object.create over HEROES[id]:
// every field inherited, only name / title / greeting overridden).
//   namedHero(id, owner)  -> view (owner = a player name; null / not a job hero -> HEROES[id] itself)
//   slotHero(slot)        -> view for a run slot ({heroId, ownerName}); bots / CPU copies have no ownerName -> job name
//   localHero(id)         -> view for the LOCAL adventurer's own job hero (camp / Heroes / Inventory ...), else HEROES[id]
//   setLocalOwner(heroId, name)  (game/tutorial.js applyJobNames, on every scene change)
// Room players: Player gets slot.ownerName -> this.hero = namedHero(...) (profile.stampRun / tutorial / training set it for
// the local adventurer; game/pvp.js for each PvP side from the names recorded in the match / replay). Names are cosmetic.
import { HEROES } from '../data/heroes.js';
import { isJobHero, JOB_OF_HERO } from '../data/jobs.js';

export const JOB_NAMES = { swordman: 'Swordman', thief: 'Thief', mage: 'Mage', acolyte: 'Acolyte', archer: 'Archer', merchant: 'Merchant', gunner: 'Gunner', spearman: 'Spearman', bomber: 'Bomber', shieldman: 'Guardian' };
/** Plain job name of a job hero id ('Mage' for magefire). */
export function jobName(heroId) {
  const h = HEROES[heroId];
  return JOB_NAMES[JOB_OF_HERO[heroId]] || (h && JOB_NAMES[h.class]) || (h && h.name) || heroId;
}
const cache = new Map();
export function namedHero(heroId, owner) {
  const h = HEROES[heroId];
  if (!h || !owner || !isJobHero(heroId)) return h;
  const key = heroId + '|' + owner;
  let v = cache.get(key);
  if (v) return v;
  const job = jobName(heroId);
  const title = h.title && !/^main job$/i.test(h.title) ? `${job} · ${h.title}` : job;
  const voice = h.voice ? Object.assign({}, h.voice, { greet: `I am ${owner}, the ${job}. Ready for adventure!` }) : h.voice;
  v = Object.create(h, { name: { value: owner, enumerable: true }, title: { value: title, enumerable: true }, voice: { value: voice, enumerable: true },
    jobName: { value: job, enumerable: true }, ownerName: { value: owner, enumerable: true } });
  if (cache.size > 64) cache.clear();
  cache.set(key, v);
  return v;
}
export function slotHero(slot) { return slot ? namedHero(slot.heroId, slot.ownerName) || HEROES[slot.heroId] : null; }
let LOCAL = null;
export function setLocalOwner(heroId, name) { LOCAL = heroId && name && isJobHero(heroId) ? { heroId, name } : null; }
export function localOwner() { return LOCAL; }
export function localHero(heroId) { return LOCAL && LOCAL.heroId === heroId ? namedHero(heroId, LOCAL.name) : HEROES[heroId]; }
