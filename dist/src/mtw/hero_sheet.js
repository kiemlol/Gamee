// MyTeam Warlords Heroes page data (design 4 "old page + top menu", user 2026-10-23): the new 8 base stats, the hero's
// rolled traits and the combat stats of src/mtw/stats.js for a hero of a profile.
//   sheetRow(heroId)        HeroID.xlsx row (No) used as the hero's base: a MAIN-JOB hero -> the 'User' row of its job code
//                           (GU -> C152 ...); null for other heroes / jobs without a row (they keep the old 4-stat sheet)
//   heroTraits(p, heroId)   {background, personality[2]} - the main hero: profile.mtwTraits; other owned heroes:
//                           profile.heroes[id].mtwTraits (rolled on first look when missing); null when not owned
//   allocOf(p, heroId)      points spent on the 8 base stats (profile.heroes[id].mtwAlloc)
//   sheetStats(p, heroId, pend)  computeStats with the spent (+ pending) points -> stats or null
//   spendStats(p, heroId, pend)  pending points -> mtwAlloc, paid from the hero's AP (game/profile.js h.ap)
// Not used by combat yet (fights still run on game/stats.js).
import { HEROES as DB, TRAITS } from '../data/heroes_db.js';
import { HEROES } from '../data/heroes.js';
import { heroData, jobHeroOf, heroUnlocked, wornOptionBonus, spendStars } from '../game/profile.js';
import { GAME_RULES } from '../data/config.js';   // wornOptionBonus: Blacksmith random options
import { rollTraits, TRAIT_POOLS, pickByOdds } from './recruit.js';
import { premiumMainBonus } from '../game/premium.js';
import { JOB_CODE } from './jobs.js';
import { isJobHero } from '../data/jobs.js';
import { computeStats, BASE } from './stats.js';
import { DB_ROW, rowOfHero } from './db_battle.js';
import { PETS, petSheetBonus } from '../data/pets.js';
/** The pet a profile hero wears (data/pets.js def, live stats) or null. */
export function petWorn(p, heroId) { try { const h = p && p.heroes && p.heroes[heroId], id = h && h.pet; return (id && PETS[id]) || null; } catch (e) { return null; } }

export { BASE, TRAITS };
const USER_ROW = {};
for (const r of Object.values(DB)) if (r.Class === 'User' && r.Job && !USER_ROW[r.Job]) USER_ROW[r.Job] = r.No;

// Shu heroes use their own database rows for job + stats (user 2026-10-23); the DB skills are NOT used - they keep their
// old in-game abilities (user: "เอาค่าความสามารถเก่าของC001–C008 กลับมา ในฐานข้อมูลใหม่ เราจะไม่เอาสกิลมาใช้")
/** The User (player) DB row of a hero's class (main heroes / any hero without its own row: the army page leader). */
export function classRow(heroId) { const h = HEROES[heroId], code = h && JOB_CODE[h.class]; return (code && USER_ROW[code]) || USER_ROW.SW || Object.values(USER_ROW)[0] || null; }
export function sheetRow(heroId) { return rowOfHero(heroId); }   // the hero page = the battle row (mtw/db_battle.js; older heroes: their class row)
/** RULE (user 2026-10-24, corrected: "สัตว์เลี้ยงจะไปแทนสกิลติดตัวในหน้า สกิล เช่นของอิกิ๋มคือ golden wolf ไม่ใช่ไปแทน trait"): a hero whose
 *  kit has a pet companion has the PET as its kit passive (hero.trait, the 4th slot of the SKILLS tab, drawn with the pet art); the 3
 *  rolled traits of the ติดตัว tab stay as they are. -> pet info {type, art, name, desc} or null */
const PET_ART = { tabbycat: 'pets/br_cat_0', pip: 'pets/pip_0', shiba: 'pets/kuri_0', polarcub: 'pets/tofu_0', whitedog: 'pets/snowy_0', blackbear: 'pets/smk_bear_0', goldwolf: 'pets/yujin_wolf_0', boar: 'pets/heyi_boar_0', tigercub: 'pets/jq_tiger_0', royaltiger: 'pets/sq_tiger_0', bigtiger: 'pets/sj_tiger_0', tortoise: 'pets/dm_tortoise_0', panda: 'pets/gy_panda_0', redpanda: 'pets/yx_redpanda_0', hedgehog: 'pets/yx_hedgehog_0', whitebear: 'pets/white_bear_0', whitebird: 'pets/xz_bird_0', blackcrow: 'pets/yshao_crow_0', tribeeagle: 'pets/dtn_eagle_0', chihuahua: 'pets/lucky_0', zspshiba: 'pets/zsp_shiba_0', bear: 'pets/briar_bear_0', firefly: null };
export function petOf(heroId) {
  const h = HEROES[heroId];
  if (!h) return null;
  const type = h.pip ? 'pip' : h.companion && h.companion.type;
  if (!type) return null;
  const t = h.trait || {};
  return { type, art: PET_ART[type] || null, name: t.name || 'Companion', desc: t.desc || '' };
}
/** Star Tokens for one trait re-roll (user 2026-11-04: "ปุ่มรีสกิลใหม่ โดยใช้ 50 star token ให้การสุ่มใหม่แต่ละครั้ง"). */
export const traitRerollPrice = () => (GAME_RULES.traitRerollStars == null ? 50 : GAME_RULES.traitRerollStars);
/** Re-roll one trait: slot 0 = former job, 1 / 2 = personality. Always a different one, never the hero's other personality. -> {ok, msg, id} */
export function rerollTrait(p, heroId, slot, rand = Math.random) {
  const t = rawTraits(p, heroId), price = traitRerollPrice();
  if (!t) return { ok: false, msg: 'ฮีโร่ตัวนี้ยังไม่มี trait' };
  if ((+p.stars || 0) < price) return { ok: false, msg: `Star Token ไม่พอ ต้องใช้ ${price}` };
  const per = t.personality || [], now = slot === 0 ? t.background : per[slot - 1];
  const pool = (slot === 0 ? TRAIT_POOLS.background : TRAIT_POOLS.personality).filter((id) => id !== now && (slot === 0 || !per.includes(id)));
  if (!now || !pool.length) return { ok: false, msg: 'สุ่มช่องนี้ไม่ได้' };
  spendStars(p, price);
  const id = slot === 0 ? pool[Math.floor(rand() * pool.length)] : pickByOdds(pool, rand);
  if (slot === 0) t.background = id; else per[slot - 1] = id;
  return { ok: true, id };
}
export function heroTraits(p, heroId) { return rawTraits(p, heroId); }   // (the pet is the SKILLS-tab passive, not one of these 3 - user 2026-10-24)
function rawTraits(p, heroId) {
  if (!p || !heroId) return null;
  if (jobHeroOf(p) === heroId) return p.mtwTraits || null;
  // every other hero the adventurer owns keeps its own roll (profile.heroes[id].mtwTraits, rolled by grantHero); heroes
  // owned without a grant (database heroes C001.. open for testing, older saves) roll once here (user 2026-10-24:
  // "ตัวใหม่ๆที่ได้มาจะไม่สุ่ม trait มาเลย") - p._traitsRolled asks the page to save
  if (!heroUnlocked(p, heroId)) return null;
  const h = heroData(p, heroId);
  if (!h.mtwTraits || !h.mtwTraits.background || !Array.isArray(h.mtwTraits.personality)) { h.mtwTraits = rollTraits(); p._traitsRolled = true; }
  return h.mtwTraits;
}
export function allocOf(p, heroId) {
  const h = heroData(p, heroId);
  if (!h.mtwAlloc || typeof h.mtwAlloc !== 'object') h.mtwAlloc = {};
  for (const k of BASE) h.mtwAlloc[k] = Math.max(0, Math.floor(+h.mtwAlloc[k] || 0));
  return h.mtwAlloc;
}
export function sheetStats(p, heroId, pend = null) {
  const no = sheetRow(heroId);
  if (!no) return null;
  const tr = heroTraits(p, heroId) || { background: null, personality: [] };
  const add = Object.assign({}, allocOf(p, heroId));
  if (pend) for (const k of BASE) add[k] += pend[k] || 0;
  // the worn pet's MAIN stats (STR / AGI / INT / LUK bonus, data/pets.js petSheetBonus) count like spent points (fix 2026-11-01);
  // its combat stats (MaxHP, Damage ...) are added flat by profile.battleSheet / game/stats.js computeStats
  const pet = petWorn(p, heroId);
  if (pet) { const pb = petSheetBonus(pet.stats).base; for (const k in pb) if (k in add || BASE.includes(k)) add[k] = (add[k] || 0) + pb[k]; }
  // Blacksmith random options, slot 1 (STR / AGI / INT / LUK / HP / DEF / DEX / SPD +1..10, 2026-11-01): count like spent points, so
  // they give their combat stats by the page's own rules; game/stats.js counts this share in battle too (incl. its ASPD / Spell)
  const ob = wornOptionBonus(p, heroId).base;
  for (const k in ob) if (BASE.includes(k)) add[k] = (add[k] || 0) + ob[k];
  const prem = premiumMainBonus(p);   // Jinli's Premium buff (game/premium.js)
  if (prem) for (const k of BASE) add[k] += prem;
  return computeStats({ no, background: tr.background, personality: tr.personality, noSkills: !!DB_ROW[heroId] }, [add]);
}
export function spendStats(p, heroId, pend) {
  const h = heroData(p, heroId), a = allocOf(p, heroId);
  let tot = 0;
  for (const k of BASE) { const v = Math.floor(+pend[k] || 0); if (v < 0) return false; tot += v; }
  if (!tot || tot > h.ap) return false;
  for (const k of BASE) a[k] += Math.floor(+pend[k] || 0);
  h.ap -= tot;
  return true;
}
/** Display data of one trait id: {id, name (Thai), en, status, detail, icon (asset id)}. */
export function traitInfo(id) {
  const t = TRAITS[id] || {};
  return { id, name: t.Name2 || t.Name || id, en: t.Name || '', status: t.Status || '', detail: t.Detail || '', icon: `skills/${id}` };
}
