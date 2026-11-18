// CHANGE JOB (user 2026-10-21: "เปลี่ยนอาชีพผู้เล่นได้ โดยใช้ 50 Star token ... เลเวลยังอยู่ ... สเตตัสและสกิลให้อัพใหม่").
// An adventurer may swap their MAIN JOB (data/jobs.js, profile.job) for GAME_RULES.jobChangeCost Star Tokens (default 50,
// Balance Editor Rules tab). Screens: the tutorial job select in change mode (scenes/tutorial.js params.jobChange), opened
// from Bruno's forge ("Change Job" button) and Pip's Fashion Shop ("Change Job" button). Pure + Node-safe.
// Rules (changeJob):
//   carries   level + EXP into the level (old job hero -> new job hero), the pet, worn gear the new class may use
//   resets    ALL AP (alloc cleared, unspent AP = old unspent + every spent point) and ALL SK (skill levels back to Lv 1,
//             unspent SK = old unspent + every SK paid for upgrades; the Gold / Magic Ink paid is NOT refunded)
//   gear      pieces the new class (or level) cannot wear are taken off and stay in the bag (they already filled a bag
//             slot while worn, so nothing ever overflows; no mail needed)
//   costumes  account-wide, all kept (profile.costumes); the new job's costumes can be worn if owned
//   old hero  no longer owned (heroUnlocked: only profile.job.heroId); its hero data is dropped (fixJob) - changing back
//             later is just another change (the level travels again, AP / SK reset again)
//   swaps     profile.heroId, PvP team / summons, camp picks, the lobby party (game.lobbySummons) point at the new hero;
//             the old hero's skill levels go; the tutorial / guide records are untouched
//   blocked   no job yet, same hero, a job / look that is not installed, the job hero out on an Expedition, not enough
//             Star Tokens (nothing is charged)
// -> after a change the caller may refresh the online PvP team (online.uploadTeam) when logged in.
import { HEROES } from '../data/heroes.js';
import { jobChangeCost, jobChangeFreeLv } from '../data/config.js';
import { canEquip } from '../data/items.js';
import { SKILL_UPGRADE } from '../data/skills.js';
import { heroData, jobHeroOf, fixJob, PRIMARIES, activeProfile } from './profile.js';
import { resolveLook, JOB_BY_ID } from './tutorial.js';
import { isAway } from './expedition.js';
import { setLook, looksOf, applyLooks } from './looks.js';
import { setLocalOwner } from './hero_names.js';
import { canWearHunt, takeOffHunt } from './hunt_equip.js';   // the hunt gear the job hero wears (profile.heroes[id].huntEquip)

/** Spoken lines (Bruno at the forge / Pip in the shop; Thai: src/i18n/th_tutorial.js). {job} = the job name. */
export const JOB_CHANGE_LINES = {
  intro: 'Want a new path, {name}? Your level stays. Your AP and SK come back to spend again!',
  same: 'That is already your job! Change the look for free in the Heroes tent.',
  stars: 'You need more Star Tokens for a job change. Come back when you have enough!',
  away: 'Your hero is out on an Expedition. Wait until they come home!',
  soon: 'That job is not ready yet. Pick another one!',
  done: 'Look at you, a brand new {job}! Spend your AP and SK in the Heroes tent.',
  pip: 'A new job means a whole new wardrobe. How exciting!',
};

/** Price for this adventurer: FREE while the main job hero is below GAME_RULES.jobChangeFreeLv (default 20, user 2026-11-01),
 *  else GAME_RULES.jobChangeCost Star Tokens. p omitted = the normal price. */
export const isFreeChange = (p) => { const from = p && jobHeroOf(p); return !!from && ((heroData(p, from) || {}).level || 1) < jobChangeFreeLv(); };
export const costOf = (p) => (isFreeChange(p) ? 0 : jobChangeCost());

/** SK points a hero paid into skill upgrades (data/skills.js SKILL_UPGRADE.cost; gold / materials are not counted). */
export function skSpent(p, heroId) {
  const m = p && p.skillLv && p.skillLv[heroId];
  let n = 0;
  if (m && typeof m === 'object') for (const s in m) for (let lv = 2; lv <= Math.min(SKILL_UPGRADE.maxLv, m[s] | 0); lv++) n += (SKILL_UPGRADE.cost[lv] && SKILL_UPGRADE.cost[lv].sk) || 0;
  return n;
}
/** AP points a hero has put into STR / AGI / INT / LUK (+ the MTW sheet stats, h.mtwAlloc). */
export function apSpent(h) {
  const a = h && h.alloc ? PRIMARIES.reduce((n, k) => n + Math.max(0, h.alloc[k] | 0), 0) : 0;
  // fix 2026-10-25: MyTeam Warlords sheet points (h.mtwAlloc, paid 1:1 from h.ap by mtw/hero_sheet.spendStats) come back too
  const m = h && h.mtwAlloc && typeof h.mtwAlloc === 'object' ? Object.values(h.mtwAlloc).reduce((n, v) => n + Math.max(0, Math.floor(+v || 0)), 0) : 0;
  return a + m;
}

/** What a change would do (preview for the confirm modal). -> {ok, why, msg, cost, from, to:{heroId, look}, level, ap, sk, gearOff:[uid]} */
export function canChangeJob(game, p, jobId, gender) {
  const cost = costOf(p), from = jobHeroOf(p), r = resolveLook(jobId, gender === 'f' ? 'f' : 'm');
  const no = (why, msg) => ({ ok: false, why, msg, cost, from, to: r.ok ? { heroId: r.heroId, look: r.look } : null });
  if (!p) return no('none', 'No adventurer selected.');
  if (!from) return no('nojob', 'Pick a main job with Bruno first.');
  if (!JOB_BY_ID[jobId] || !r.ok) return no('soon', JOB_CHANGE_LINES.soon);
  if (r.heroId === from) return no('same', JOB_CHANGE_LINES.same);
  if (isAway(p, from)) return no('away', JOB_CHANGE_LINES.away);
  if ((+p.stars || 0) < cost) return no('stars', JOB_CHANGE_LINES.stars);
  const h = heroData(p, from), cls = (HEROES[r.heroId] || {}).class || null;
  const eq = (p.inventory && p.inventory.equipment) || [];
  const gearOff = [];
  for (const k in h.equip || {}) { const it = h.equip[k] ? eq.find((e) => e.uid === h.equip[k]) : null; if (it && !canEquip(it, cls, h.level || 1).ok) gearOff.push(it.uid); }
  for (const s in h.huntEquip || {}) { const id = h.huntEquip[s]; if (id && !canWearHunt(r.heroId, id).ok) gearOff.push(`huntw:${from}:${s}`); }   // worn hunt pieces the new job cannot wear
  return { ok: true, why: null, msg: '', cost, from, to: { heroId: r.heroId, look: r.look }, level: h.level, exp: h.exp,
    ap: (h.ap | 0) + apSpent(h), sk: (h.sk | 0) + skSpent(p, from), gearOff };
}

/** Do the change (pays once). -> canChangeJob result + {paid, gearOff: [uid]} ; game may be null (tests). */
export function changeJob(game, p, jobId, gender) {
  const c = canChangeJob(game, p, jobId, gender);
  if (!c.ok) return c;
  const gd = gender === 'f' ? 'f' : 'm', from = c.from, to = c.to.heroId;
  p.stars = Math.max(0, (+p.stars || 0) - c.cost);
  const old = heroData(p, from), cls = (HEROES[to] || {}).class || null;
  const eqList = (p.inventory && p.inventory.equipment) || [];
  // the new job hero: level + EXP carried, every AP / SK point back to spend, same pet, wearable gear kept on
  const nh = { level: old.level, exp: old.exp, ap: c.ap, sk: c.sk, alloc: Object.fromEntries(PRIMARIES.map((k) => [k, 0])), equip: {}, pet: old.pet || null };
  for (const k in old.equip || {}) {
    const it = old.equip[k] ? eqList.find((e) => e.uid === old.equip[k]) : null;
    nh.equip[k] = it && canEquip(it, cls, old.level || 1).ok ? it.uid : null;
  }
  // HUNT GEAR (bug 2026-11-06: the old hero's data was dropped together with its worn hunt copies' +levels / options): pieces the new
  // job may wear move over with their +level and options; the others come off (their +level / options go back with the free copies)
  for (const s of Object.keys(old.huntEquip || {})) { const id = old.huntEquip[s]; if (id && !canWearHunt(to, id).ok) takeOffHunt(p, from, s); }
  for (const k of ['huntEquip', 'huntPlus', 'huntOpts']) if (old[k] && typeof old[k] === 'object') nh[k] = Object.assign({}, old[k]);
  if (!p.heroes) p.heroes = {};
  p.heroes[to] = nh;
  delete p.heroes[from];
  if (p.skillLv) { delete p.skillLv[from]; delete p.skillLv[to]; }
  // the job itself (+ the look) - fixJob then drops every trace of the old job hero
  p.job = { id: jobId, heroId: to, gender: gd, look: c.to.look };
  if (looksOf(to).length > 1) p.looks = Object.assign({}, p.looks || {}, { [to]: c.to.look });
  const swap = (a) => (Array.isArray(a) ? a.map((id) => (id === from ? to : id)).filter((id, i, arr) => arr.indexOf(id) === i) : a);
  if (p.heroId === from) p.heroId = to;
  p.pvpTeam = swap(p.pvpTeam); p.pvpSummons = swap(p.pvpSummons);
  if (Array.isArray(p.campHeroes)) p.campHeroes = swap(p.campHeroes);
  fixJob(p);
  p.jobChanges = (p.jobChanges | 0) + 1;
  p.lastJobChange = { from, to, at: Date.now(), cost: c.cost };
  if (game) {
    if (Array.isArray(game.lobbySummons)) game.lobbySummons = swap(game.lobbySummons);
    game.lobby = null;   // the lobby re-seats the party from the profile
    if (activeProfile(game) === p) {
      setLocalOwner(to, p.name);   // the new job hero shows the adventurer's name
      try { if (looksOf(to).length > 1) setLook(game, to, c.to.look); else applyLooks(game); } catch (e) { /* cosmetic */ }
      import('./costumes.js').then((C) => { try { C.applyCostumes(game); } catch (e) { /* cosmetic */ } }).catch(() => {});
    }
    if (game.persist) game.persist();
  }
  return Object.assign({}, c, { paid: c.cost });
}

/** After a change: refresh the online PvP defense team when logged in (fire and forget). */
export function refreshOnlineTeam(game) {
  return import('./online.js').then((O) => (O.online && O.online.user ? O.uploadTeam(game).catch(() => null) : null)).catch(() => null);
}
