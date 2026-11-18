// MAIN JOB heroes (user 2026-10-20): every adventurer has exactly ONE main job, picked in the tutorial (or from Bruno in
// the camp for older saves). Job heroes are not collectible: a profile owns only its own job hero (profile.job.heroId,
// game/profile.js heroUnlocked); every other job hero is hidden from rosters, the camp, team picks and bot / PvP pools.
// The owned job hero is shown with the adventurer's name (game/tutorial.js applyJobNames).
import { HEROES } from './heroes.js';

/** Hero ids of the main jobs (Mage and Acolyte have one id per gender). */
export const JOB_HERO_IDS = ['swordman', 'thief', 'magefire', 'mageice', 'acograce', 'acoward', 'archer', 'merchant', 'gunner', 'bomber', 'spearman', 'shieldman'];
const SET = new Set(JOB_HERO_IDS);
/** True for a main-job hero id (the list above, or any hero titled 'Main Job' added later). */
export function isJobHero(id) {
  if (SET.has(id)) return true;
  const h = HEROES[id];
  return !!(h && /^main job$/i.test(String(h.title || '')));
}
/** Job id of each job hero + the gender that hero stands for (Mage / Acolyte: one id per gender; the others use looks). */
export const JOB_OF_HERO = { swordman: 'swordman', thief: 'thief', magefire: 'mage', mageice: 'mage', acograce: 'acolyte', acoward: 'acolyte', archer: 'archer', merchant: 'merchant', gunner: 'gunner', bomber: 'bomber', spearman: 'spearman', shieldman: 'shieldman' };
export const FEMALE_JOB_HEROES = ['mageice', 'acoward'];
/** Hero ids that bots / random pools may use (no job heroes). */
export function collectibleIds(ids) { return ids.filter((id) => HEROES[id] && !isJobHero(id)); }
