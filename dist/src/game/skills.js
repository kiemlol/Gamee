// Skill levels of a profile's heroes (Heroes screen > Skills tab). Data + math in data/skills.js.
//   profile.skillLv = {heroId: {basic: 2, skill: 3, ult: 1}}  (missing hero / skill = Lv 1; fixSkillLv cleans saves)
//   skillLv(p, heroId, skillId)       current level (1..maxLv)
//   skillMul(p, heroId, skillId, kind) 'dmg' | 'cd' | 'charge' multiplier used by combat - 1 while SKILL_UPGRADES_ENABLED is false
//   canUpgradeSkill / upgradeSkill    SK + Gold + Magic Ink; refused with a reason ({ok:false, why, msg})
import { HEROES } from '../data/heroes.js';
import { MATERIALS } from '../data/items.js';
import { SKILL_UPGRADE, UPGRADABLE, upgradeCostFor, skillLvMul, skillUpgradesOn } from '../data/skills.js';
import { heroData, spendGold } from './profile.js';
import { countOf, removeId } from './inventory.js';

/** Sanitise profile.skillLv (load / migration): known heroes + upgradable skills, integer 2..maxLv (Lv 1 dropped). */
export function fixSkillLv(p) {
  const src = p && p.skillLv && typeof p.skillLv === 'object' ? p.skillLv : {}, out = {};
  for (const id in src) {
    if (!HEROES[id] || !src[id] || typeof src[id] !== 'object') continue;
    for (const s of UPGRADABLE) {
      const v = Math.max(1, Math.min(SKILL_UPGRADE.maxLv, Math.floor(+src[id][s] || 1)));
      if (v > 1) (out[id] || (out[id] = {}))[s] = v;
    }
  }
  if (p) p.skillLv = out;
  return out;
}
export function skillLv(p, heroId, skillId) {
  const v = p && p.skillLv && p.skillLv[heroId] && p.skillLv[heroId][skillId];
  return Math.max(1, Math.min(SKILL_UPGRADE.maxLv, Math.floor(+v || 1)));
}
/** Copy of the hero's level map for a run build (heroBuild) - only levels above 1, null when none. */
export function skillLvMap(p, heroId) {
  const m = p && p.skillLv && p.skillLv[heroId];
  if (!m) return null;
  const out = {};
  for (const s of UPGRADABLE) if ((m[s] | 0) > 1) out[s] = skillLv(p, heroId, s);
  return Object.keys(out).length ? out : null;
}
/** Combat multiplier of a hero's skill (kind 'dmg' | 'cd' | 'charge'); always 1 while skill upgrades are disabled. */
export function skillMul(p, heroId, skillId, kind = 'dmg') {
  if (!skillUpgradesOn()) return 1;
  return skillLvMul({ [skillId]: skillLv(p, heroId, skillId) }, skillId, kind);
}
/** -> {ok, why: 'disabled'|'passive'|'max'|'sk'|'gold'|'mat', msg, cost, lv} */
export function canUpgradeSkill(p, heroId, skillId) {
  const lv = skillLv(p, heroId, skillId), cost = upgradeCostFor(skillId, lv);
  const no = (why, msg) => ({ ok: false, why, msg, cost, lv });
  if (!UPGRADABLE.includes(skillId)) return no('passive', 'Passive skills cannot be upgraded.');
  if (!skillUpgradesOn()) return no('disabled', 'Skill upgrades are coming soon!');
  if (!cost) return no('max', `Already at max level (Lv ${SKILL_UPGRADE.maxLv}).`);
  const h = heroData(p, heroId);
  if ((h.sk | 0) < cost.sk) return no('sk', `Needs ${cost.sk} SK (level up the hero to earn SK).`);
  if ((+p.gold || 0) < cost.gold) return no('gold', `Needs ${cost.gold} Gold.`);
  if (countOf(p, cost.mat) < cost.n) return no('mat', `Needs ${cost.n} ${MATERIALS[cost.mat] ? MATERIALS[cost.mat].name : cost.mat}.`);
  return { ok: true, why: null, msg: '', cost, lv };
}
/** Pay and raise the skill one level. -> canUpgradeSkill result + {newLv} on success. Persists via game.persist(). */
export function upgradeSkill(game, p, heroId, skillId) {
  const c = canUpgradeSkill(p, heroId, skillId);
  if (!c.ok) return c;
  const h = heroData(p, heroId);
  if (!spendGold(p, c.cost.gold)) return Object.assign({}, c, { ok: false, why: 'gold' });
  h.sk -= c.cost.sk;
  removeId(null, p, c.cost.mat, c.cost.n);
  const m = p.skillLv && typeof p.skillLv === 'object' ? p.skillLv : (p.skillLv = {});
  (m[heroId] || (m[heroId] = {}))[skillId] = c.lv + 1;
  if (game && game.persist) game.persist();
  return Object.assign({}, c, { newLv: c.lv + 1 });
}
