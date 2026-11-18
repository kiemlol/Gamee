// Profiles, EXP, levels, ranks and the local leaderboard (GDD_V2 §5). Pure logic, safe to import in Node.
// Save fields: save.profiles [profile], save.activeProfile (id|null), save.leaderboard [entry].
// Feathers / Shrine levels: on each adventurer (profile.shrine) since 2026-11-05, see installShrine below.
// V3 (GDD_V3 §4-§8): per-hero progression profile.heroes[heroId] = {level 1-30, exp (into the level), ap, sk, alloc,
// equip:{weapon..gem: item uid|null}, pet}, profile.inventory = {consumable:[{id,n}], equipment:[item], material:[{id,n}]},
// profile.stamina = {cur, max:20, last}. Runs carry slot.build + run.summons (stampRun); awardRun gives hero EXP.
// V4 (GDD_V4 §6-§8): profile.gold (won rooms / boxes / selling; awardRun adds the run's room gold), profile.pets =
// {mochi: n, sparky: n, hoot: n} copies owned (a pet can be worn by at most n heroes), profile.hubTheme (camp theme),
// profile.shop = {day, sold: [daily stock idx]}.
import { GAME_RULES } from '../data/config.js';
import { baseHeroId, isCopyId, registerCopy, registerProfileCopies, nextCopyId } from './hero_copies.js';   // hero copies = own generals (id~N)
import { DB_ROW } from '../mtw/db_battle.js';
import { sheetStats, sheetRow, petWorn, heroTraits } from '../mtw/hero_sheet.js';
import { computeStats as mtwSheet, isStatusTrait } from '../mtw/stats.js';   // the hero page stat sheet (traits + spent stat points) -> battle   // database heroes C001.. are open to every adventurer for testing
import { rollTraits } from '../mtw/recruit.js';   // traits of a newly granted hero
import { HEROES, HERO_ORDER, heroDisabled, REMOVED_HEROES } from '../data/heroes.js';
import { isJobHero, JOB_OF_HERO, FEMALE_JOB_HEROES } from '../data/jobs.js';   // one main job per adventurer
import { TEST_UNLOCK_ALL_HEROES, TEST_GRANT_HEROES, TEST_LOAN_HEROES, MAX_PARTY, partyBase, LINE_BUFF } from '../data/config.js';
import { STARTER_HEROES } from '../data/mybook.js';   // MyBook: heroes every adventurer owns (Milo)
import { equippedSkin } from '../data/costumes.js';   // COSTUMES: heroBuild carries the worn costume (skin id)
import { itemSheetList, EQUIPMENT } from '../data/items.js';
import { starterKit, SLOTS as EQUIP_SLOTS_ITEMS, tabOf, STACK_MAX, INV_SLOTS, STAR_ID, canEquip, renameItemIds, ITEM_RENAMES_V, syncGearStats, stackMax, optionBonus } from '../data/items.js';
import { PET_ORDER, petStart, petLegacyStart, petSheetBonus } from '../data/pets.js';   // petSheetBonus: pet -> hero page stats (battleSheet, fix 2026-11-01)
import { ROOM_GOLD, GOLD_DIFF_MUL, MAX_GOLD, MAX_STARS, STAR_REWARD, bossStarRoll, dayKey } from '../data/shop.js';
import { validTheme, themeLocked } from '../data/hub_themes.js';
import { fixBp, bpOf, addBpXp, computeRunBpXp } from '../data/battlepass.js';
import { computeStats, STAT_RULES, itemStats } from './stats.js';
import { fixSeen } from './seen.js';   // V8 Book collection
import { fixSkillLv, skillLvMap } from './skills.js';   // skill upgrades (Heroes > Skills)
import { noteAdded, withoutNew, fixNewIds } from './newitems.js';   // NEW item tags
import { premiumMainBonus } from './premium.js';
import { huntItems } from './hunt_equip.js';   // worn Yellow Turban / basic hunt pieces (2026-10-29)
import { questEvent } from './quest_events.js';   // camp UI v2.1 daily / weekly quest progress
import { openSeats } from './army_seats.js';   // army page seats unlocked with Summon points

export const MAX_PROFILES = 8;
/** Camp theme of a brand-new adventurer (data/hub_themes.js). */
export const NEW_PROFILE_THEME = 'sakuracamp';   // MyTeam Warlords main town (user 2026-10-23); TK4 was 'autumn'
export const MAX_NAME = 14;
export const MAX_LEVEL = 60;
export const BOARD_KEEP = 50;
export const DIFFS = ['normal', 'hard', 'extreme'];

export const ROOM_EXP = { battle: 30, survive: 40, altar: 40, flag: 40, elite: 60, boss: 150, treasure: 10, rest: 10, event: 10 };
export const ACT_MUL = [1.0, 1.4, 1.8];
export const DIFF_MUL = { normal: 1.0, hard: 1.4, extreme: 1.8 };
export const PHASE_MUL = { night: 1.25, eclipse: 1.25, bloodmoon: 2.0 };
export const KILLS_PER_EXP = 4;
export const VICTORY_EXP = 500;
export const SPEED_PAR = 1500;
export const SPEED_RATE = 0.4;
export const DEFEAT_KEEP = 0.7;
export const PARTICIPATION_EXP = 25;

export const TITLES = [[50, 'Legend'], [40, 'Hero'], [30, 'Champion'], [20, 'Veteran'], [10, 'Adventurer'], [5, 'Wanderer'], [1, 'Novice']];
export const RANKS = [
  { id: 'bronze', name: 'Bronze', min: 1, color: '#d08a4a', dark: '#6a3a14', light: '#ffc890' },
  { id: 'silver', name: 'Silver', min: 10, color: '#c8d4e0', dark: '#4a5866', light: '#ffffff' },
  { id: 'gold', name: 'Gold', min: 20, color: '#ffc83a', dark: '#8a5a0a', light: '#fff2a8' },
  { id: 'platinum', name: 'Platinum', min: 30, color: '#7fe8e0', dark: '#1a6a6a', light: '#e0fffa' },
  { id: 'diamond', name: 'Diamond', min: 40, color: '#8fb8ff', dark: '#2a3a9a', light: '#e8f0ff' },
];
for (const r of RANKS) r.icon = 'icons/rank_' + r.id;

const NAME_POOL = ['Lumen', 'Torchwick', 'Sir Pudding', 'Moss', 'Ember', 'Pip', 'Bramblebee', 'Captain Glow', 'Emma', 'Biscuit',
  'Kip', 'Saffron', 'Wren', 'Old Tom', 'Juniper', 'Sparky', 'Mochi', 'Rowan', 'Clover', 'Sunny', 'Fable', 'Tamarind'];

// ------------------------------------------------------------------ levels
/** EXP needed to go from level L to L+1. */
export function expToNext(level) { return level >= MAX_LEVEL ? Infinity : Math.round(120 * Math.pow(Math.max(1, level), 1.4)); }
const CUM = [0, 0];
for (let L = 1; L < MAX_LEVEL; L++) CUM[L + 1] = CUM[L] + expToNext(L);
/** Total EXP at which `level` starts (expForLevel(1) = 0). */
export function expForLevel(level) { return CUM[Math.max(1, Math.min(MAX_LEVEL, level | 0))]; }
export function levelFromExp(exp) {
  let L = 1;
  while (L < MAX_LEVEL && exp >= CUM[L + 1]) L++;
  return L;
}
/** {level, into, need, frac, max} for an EXP total. */
export function expProgress(exp) {
  const level = levelFromExp(exp || 0);
  if (level >= MAX_LEVEL) return { level, into: 0, need: 0, frac: 1, max: true };
  const into = (exp || 0) - CUM[level], need = expToNext(level);
  return { level, into, need, frac: Math.max(0, Math.min(1, into / need)), max: false };
}
export function titleFor(level) { for (const [min, name] of TITLES) if (level >= min) return name; return 'Novice'; }
export function rankFor(level) { let r = RANKS[0]; for (const k of RANKS) if (level >= k.min) r = k; return r; }
/** V2 P1 perk (+1 % dmg / HP per account level) — REMOVED in V3 (hero stats replace it): always 0. */
export function levelBonus(level) { void level; return 0; }

// ------------------------------------------------------------------ helpers
export function heroList() {
  const out = HERO_ORDER.filter((id) => HEROES[id]);
  for (const id of ['brakka', 'sera', 'garrick']) if (HEROES[id] && !heroDisabled(id) && !out.includes(id)) out.push(id);
  return out;
}
export function validHero(id) { return HEROES[id] && !heroDisabled(id) ? id : (heroList()[0] || 'bram'); }
/** profile.heroOwnership value of the MyBook rule (every profile is migrated to it on load, see fixV3). */
export const OWN_BOOK = 'book';
export { STARTER_HEROES };
/** V10: heroes every PRE-MyBook adventurer got for free, granted once on load (old saves only; new adventurers made
 *  since MyBook own Milo + their job and buy the rest in MyBook, data/mybook.js). */
export const GIFT_HEROES = ['zhaoyun', 'zhugeliang', 'machao', 'pangtong', 'huangzhong', 'sumi', 'solenne', 'invo', 'zenvoker', 'brynn', 'raija', 'ayame', 'tobin', 'barley', 'nils', 'oren', 'aurel', 'corin', 'celine'];   // + V10 elves (story Vol I ch.3) + orb-mage elves. NOT the main jobs (data/jobs.js): one per adventurer
/** V5.1: false for a Battle Pass hero (HEROES[id].unlock === 'battlepass') this adventurer has not unlocked yet
 *  (profile.unlockedHeroes). Every other hero (and unknown ids) is unlocked. p = profile (null = a brand-new one). */
export function heroUnlocked(p, heroId) {
  const h = HEROES[heroId];
  if (heroDisabled(heroId)) return false;   // out of the game for now (data/heroes.js DISABLED_HEROES); ownership is kept
  if (p && Array.isArray(p.dismissedHeroes) && p.dismissedHeroes.includes(heroId)) return false;   // sent away on the Heroes page (dismissHero)
  if (h && (h.captive || h.story)) return !!(p && Array.isArray(p.unlockedHeroes) && p.unlockedHeroes.includes(heroId));   // captive generals: only once persuaded (scenes/prison.js)
  // (the 2026-10-24 TEST rule "every adventurer plays the database heroes C001.." is gone, user 2026-10-29: new adventurers are not given C001-C150; see fixProfile dbHeroesKept)
  // main jobs (data/jobs.js): an adventurer owns exactly its own job hero (profile.job), never the others
  if (h && isJobHero(heroId)) return !!(p && p.job && p.job.heroId === heroId);
  // MyBook ownership (user 2026-10-20, data/mybook.js): Milo (STARTER_HEROES) + the job hero + every hero listed in
  // profile.unlockedHeroes (bought in MyBook, recruited in Explore, Battle Pass, or owned before MyBook existed)
  if (h && p && p.heroOwnership === OWN_BOOK) return STARTER_HEROES.includes(heroId) || TEST_UNLOCK_ALL_HEROES || (Array.isArray(p.unlockedHeroes) && p.unlockedHeroes.includes(heroId));
  return legacyUnlocked(p, heroId);
}
/** Pre-MyBook rule (profiles not migrated yet / p = null): every hero except Battle Pass / Explore ones is free. */
function legacyUnlocked(p, heroId) {
  const h = HEROES[heroId];
  if (h && isJobHero(heroId)) return !!(p && p.job && p.job.heroId === heroId);
  if (!h || (h.unlock !== 'battlepass' && h.unlock !== 'explore' && h.unlock !== 'story')) return true;   // V8: 'explore' = recruited via Explore Bonds; STORY: 'story' = granted by Story mode (grantHero)
  if (TEST_UNLOCK_ALL_HEROES) return true;   // test mode (data/config.js)
  return !!(p && Array.isArray(p.unlockedHeroes) && p.unlockedHeroes.includes(heroId));
}
/** First unlocked hero id (fallback for a locked pick). */
export function firstUnlockedHero(p) { return heroList().find((id) => heroUnlocked(p, id)) || 'bram'; }
/** Trim, strip control chars, collapse spaces, max 14 characters (code points). */
export function sanitizeName(str) {
  let s = String(str == null ? '' : str).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  s = Array.from(s).slice(0, MAX_NAME).join('').trim();
  return s;
}
export function randomName(game) {
  const taken = new Set(((game && game.save && game.save.profiles) || []).map((p) => p.name));
  const pool = NAME_POOL.filter((n) => !taken.has(n));
  const list = pool.length ? pool : NAME_POOL;
  return list[(Math.random() * list.length) | 0];
}
export function fmtClock(sec) {
  if (sec == null || !isFinite(sec)) return '--:--';
  const s = Math.max(0, Math.round(sec)), m = Math.floor(s / 60);
  if (m >= 60) return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export function fmtDate(ms) {
  if (!ms) return '-';
  try { const d = new Date(ms); return `${d.getDate()}/${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`; } catch (e) { return '-'; }
}
function blankStats() { return { runs: 0, wins: 0, losses: 0, kills: 0, bestTime: { normal: null, hard: null, extreme: null }, playTime: 0 }; }
function fixProfile(p) {
  if (!p || typeof p !== 'object') return null;
  replaceRemovedHeroes(p);   // removed heroes (data/heroes.js REMOVED_HEROES) become their real hero (or a copy of it)
  migrateCopies(p);   // hero copies are generals of their own (game/hero_copies.js, user 2026-11-01) - before anything checks hero ids
  p.id = String(p.id || 'p' + Math.random().toString(36).slice(2, 9));
  p.name = sanitizeName(p.name) || 'Adventurer';
  p.heroId = validHero(p.heroId);
  p.exp = Math.max(0, +p.exp || 0);
  p.level = levelFromExp(p.exp);
  // a save without createdAt is an OLD adventurer (createProfile always stamps it): mark it so a date-gated gift
  // (data/config.js GIFT_SSR_CUTOFF) still counts it as old even when it is first loaded after the cutoff
  if (!(+p.createdAt > 0)) { p.createdAt = Date.now(); p.createdAtLegacy = true; }
  const st = Object.assign(blankStats(), p.stats || {});
  st.bestTime = Object.assign({ normal: null, hard: null, extreme: null }, st.bestTime || {});
  p.stats = st;
  // renamed item ids (items.ITEM_RENAMES): bag, mail, NEW tags, quest / shop records... once per profile
  if ((+p.idRenameV || 0) < ITEM_RENAMES_V) { renameItemIds(p); p.idRenameV = ITEM_RENAMES_V; }
  fixV3(p);
  return p;
}

// ------------------------------------------------------------------ save access
/** Make sure the save has the V2 fields (migrates V1 saves). Returns the profile list; sets game.profile. */
// SHRINE PER ADVENTURER (user 2026-11-05: "มันดันใช้ได้กับทุกตัวในไอดี ผิด ต้องของใครของมัน"): levels and pages live in profile.shrine. save.grace / gracePages / gracePriceV / graceOld stay the names every reader uses (game/shrine.js, stats, runs): they read and write the ACTIVE adventurer's copy.
// An old save's shared levels: each adventurer that already exists keeps a copy, so nobody loses anything; new adventurers start at zero.
// SILVER TOKENS PER ADVENTURER too (user 2026-11-05: "Silver Token gold token ก็ไม่รวมต้องแยก"; Gold is profile.gold already): save.feathers reads and writes profile.shrine.feathers of the active adventurer. An old save's shared Silver goes once, whole, to the adventurer in use (first in the list if none), so it is not multiplied.
const SHRINE_KEYS = ['grace', 'gracePages', 'gracePriceV', 'graceOld'];
function shrineStore(s) {
  const p = Array.isArray(s.profiles) && s.activeProfile ? s.profiles.find((x) => x.id === s.activeProfile) : null;
  if (!p) return s.shrineSpare || (s.shrineSpare = {});   // no adventurer yet (debug ?shrine=, old saves): the first one takes it
  if (!p.shrine || typeof p.shrine !== 'object') { p.shrine = s.shrineSpare || {}; delete s.shrineSpare; }
  return p.shrine;
}
function installSilver(s) {
  const d = Object.getOwnPropertyDescriptor(s, 'feathers');
  if (d && d.get) return;
  const v = Math.max(0, Math.floor(+s.feathers || 0));
  delete s.feathers;
  if (v > 0 && !s.silverOwn) {
    const owner = (s.activeProfile && s.profiles.find((x) => x.id === s.activeProfile)) || s.profiles[0];
    if (owner) { if (!owner.shrine || typeof owner.shrine !== 'object') owner.shrine = {}; owner.shrine.feathers = v; }
    else (s.shrineSpare || (s.shrineSpare = {})).feathers = v;
  }
  s.silverOwn = 1;
  Object.defineProperty(s, 'feathers', { configurable: true, enumerable: false, get() { return shrineStore(s).feathers || 0; }, set(n) { shrineStore(s).feathers = n; } });
}
function installShrine(s) {
  const d = Object.getOwnPropertyDescriptor(s, 'grace');
  if (d && d.get) return;
  const old = {};
  for (const k of SHRINE_KEYS) if (k in s) { old[k] = s[k]; delete s[k]; }
  if (Object.keys(old).length) {
    if (!s.shrineSpare) for (const p of s.profiles) if (!p.shrine) p.shrine = JSON.parse(JSON.stringify(old));   // (a new file also gets empty defaults here: harmless)
    if (!s.profiles.length && !s.shrineSpare) s.shrineSpare = old;
  }
  for (const k of SHRINE_KEYS) Object.defineProperty(s, k, { configurable: true, enumerable: false, get() { return shrineStore(s)[k]; }, set(v) { shrineStore(s)[k] = v; } });
}
export function loadProfiles(game) {
  const s = game.save || (game.save = {});
  if (!Array.isArray(s.profiles)) s.profiles = [];
  s.profiles = s.profiles.map(fixProfile).filter(Boolean).slice(0, MAX_PROFILES);
  installShrine(s);
  installSilver(s);
  for (const p of s.profiles) applyTestGrants(p);   // dev: heroes to test (data/config.js TEST_GRANT_HEROES), once per adventurer
  for (const p of s.profiles) applyTestLoans(p);   // TEST LOAN (data/config.js TEST_LOAN_HEROES): lent heroes, taken back when dropped from the list
  if (!Array.isArray(s.leaderboard)) {
    // tolerate an object form {normal: [...], ...}
    const lb = s.leaderboard && typeof s.leaderboard === 'object' ? [].concat(...DIFFS.map((d) => (s.leaderboard[d] || []).map((e) => Object.assign({ difficulty: d }, e)))) : [];
    s.leaderboard = lb;
  }
  s.leaderboard = s.leaderboard.filter((e) => e && isFinite(e.timeSec));
  if (s.activeProfile && !s.profiles.some((p) => p.id === s.activeProfile)) s.activeProfile = null;
  game.profile = activeProfile(game);
  return s.profiles;
}
export function profiles(game) { return (game.save && Array.isArray(game.save.profiles)) ? game.save.profiles : loadProfiles(game); }
export function activeProfile(game) {
  const s = game && game.save;
  if (!s || !Array.isArray(s.profiles) || !s.activeProfile) return null;
  return s.profiles.find((p) => p.id === s.activeProfile) || null;
}
/** May this player make another character? (rule maxAdventurers) */
export const adventurerLimit = () => Math.min(MAX_PROFILES, Math.max(1, +GAME_RULES.maxAdventurers || 1));
export const canNewAdventurer = (game) => profiles(game).length < adventurerLimit();
export function getProfile(game, id) { return profiles(game).find((p) => p.id === id) || null; }
export function setActive(game, id) {
  profiles(game);
  game.save.activeProfile = getProfile(game, id) ? id : null;
  game.profile = activeProfile(game);
  game.persist && game.persist();
  return game.profile;
}
/** New adventurer (null when the name is empty or the camp is full). Becomes active. */
/**
 * opts.starter (the real new-adventurer flows: tutorial, profile 'create' form): MyBook ownership from the start = Milo +
 * the job hero (+ opts.own: hero ids picked on the create form). Without it (debug / tools / old flows) the adventurer
 * starts like a pre-MyBook save (owns every free hero; frozen into unlockedHeroes on load).
 */
export function createProfile(game, name, heroId, opts = {}) {
  const list = profiles(game);
  const nm = sanitizeName(name);
  if (!nm || list.length >= MAX_PROFILES) return null;
  if (opts.starter && !canNewAdventurer(game) && !(game && game.params && game.params.scene)) return null;   // the real new-character flows: one character per account (user 2026-11-06); ?scene= debug / test entries may add test adventurers (the server still keeps one per account)
  const hid = validHero(heroId);
  const own = opts.starter ? { heroOwnership: OWN_BOOK, unlockedHeroes: (opts.own || []).filter((id) => HEROES[id] && !isJobHero(id)) } : {};
  if (opts.theme) own.hubTheme = opts.theme;   // new adventurers (tutorial / New Adventurer form): NEW_PROFILE_THEME
  const p = fixProfile({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: nm, heroId: hid, exp: 0, createdAt: Date.now(), dbHeroesKept: true, oldGearOut: true, ...own,   // oldGearOut: a new adventurer has no old gear to archive (2026-11-06: a first piece stored before any bag read was archived at once)
    ...(isJobHero(hid) ? { job: jobRecord(hid) } : {}) });   // made with a job hero (debug / old form): that is the job
  applyTestLoans(p);   // TEST LOAN: new adventurers get the lent heroes too (data/config.js TEST_LOAN_HEROES)
  list.push(p);
  return setActive(game, p.id);
}
/** MYTEAM army (scenes/army.js, user 2026-10-24: "ต่อไปจะเข้าโหมดสู้หรือ pvp ก็จะใช้หน้าจัดทัพนี้ ในการดึงกองทัพไปสู้"): profile.army =
 *  {back, mid, front: [heroId...]} saved by the army page. armyIds(p) = every army hero in battle order (front, mid, back), each once.
 *  Adventure takes all of them; PvP / World Boss / Story read this order for their team (their own size caps stay). */
export function armyOf(p) {
  const a = p && p.army, out = { back: [], mid: [], front: [] };
  if (a) for (const k of ['back', 'mid', 'front']) out[k] = (Array.isArray(a[k]) ? a[k] : []).filter((id) => typeof id === 'string' && (!HEROES[id] || heroUnlocked(p, id)));   // owned generals only (bug 2026-10-29)
  return out;
}
/** Army line of every hero + each line's buff (army page save: profile.army / profile.armyBuff) -> {rowOf: {id: row}, buffs: {row: lineBuff}}. */
export function armyRows(p) {
  const a = armyOf(p), rowOf = {}, buffs = LINE_BUFF;   // fixed line buffs (data/config.js)
  for (const k of ['front', 'mid', 'back']) for (const id of a[k]) if (!rowOf[id]) rowOf[id] = k;
  return { rowOf, buffs };
}
export function armyIds(p) {
  const a = armyOf(p), seen = new Set(), ids = [];
  for (const k of ['front', 'mid', 'back']) for (const id of a[k]) if (!seen.has(id)) { seen.add(id); ids.push(id); }
  return ids;
}
export function setArmy(game, p, rows) {
  if (!p) return;
  p.army = { back: (rows.back || []).slice(0, 5), mid: (rows.mid || []).slice(0, 5), front: (rows.front || []).slice(0, 5) };
  game && game.persist && game.persist();
}
/** A team of `cap` heroes: the lead first, then the army (front -> back), then fill (by level) from `fill`. ok(id) filters. */
export function armyTeam(p, lead, cap, ok, fill = []) {
  const t = [];
  for (const id of [lead, ...armyIds(p), ...fill]) { if (t.length >= cap) break; if (id && ok(id) && !t.includes(id)) t.push(id); }
  return t;
}

export function updateProfile(game, id, patch = {}) {
  const p = getProfile(game, id);
  if (!p) return null;
  if (patch.name != null) { const nm = sanitizeName(patch.name); if (nm) p.name = nm; }
  if (patch.heroId != null) p.heroId = validHero(patch.heroId);
  game.persist && game.persist();
  if (game.save.activeProfile === id) game.profile = p;
  return p;
}
/** The first adventurer cannot be deleted (user 2026-11-08): the server allows one character per account and still counts a deleted one,
 *  so a new character made after deleting it was never saved (server/online.mjs walletTakeSave). */
export function canDeleteProfile(game, id) { return profiles(game).findIndex((p) => p.id === id) > 0; }
export function deleteProfile(game, id) {
  const s = game.save, list = profiles(game);
  const i = list.findIndex((p) => p.id === id);
  if (i <= 0) return false;   // the first adventurer stays (canDeleteProfile)
  list.splice(i, 1);
  if (s.activeProfile === id) s.activeProfile = null;
  game.profile = activeProfile(game);
  game.persist && game.persist();
  return true;
}
/**
 * Copy the active profile onto a freshly created run (P1 = this adventurer). Called on every scene change (main.js):
 * V3 also gives every slot its `build` (profile slot = that hero's profile build, others level-1), sets run.summons
 * from the lobby pick (game.lobbySummons) and pays 1 Stamina for a profile run — each once per run.
 */
export function stampRun(game, run) {
  if (!run) return run;
  if (run.profileId === undefined) {
    const p = activeProfile(game);
    run.profileId = p ? p.id : null;
    run.profileName = p ? p.name : null;
    run.profileLevel = p ? p.level : 1;
    run.profileHero = p ? p.heroId : null;
  }
  { // main jobs: the adventurer's own job hero carries the adventurer's name in the room (game/hero_names.js)
    const po = run.profileId ? getProfile(game, run.profileId) : null;
    for (const sl of run.players || []) if (sl && sl.profile && po && isJobHero(sl.heroId)) sl.ownerName = po.name;
  }
  if (!run._v3) {
    run._v3 = true;
    const p = (run.profileId && getProfile(game, run.profileId)) || null;
    const lobby = Array.isArray(game && game.lobby) ? game.lobby : [];
    const P = (game && game.params) || {};
    (run.players || []).forEach((sl, i) => {
      if (sl.build) return;
      const le = lobby[i] && lobby[i].heroId === sl.heroId ? lobby[i] : null;
      if (le && le.build) sl.build = le.build;
      else if (sl.profile && p) sl.build = heroBuild(p, sl.heroId);
      else if (!P.herolevel) sl.build = guestBuild(sl.heroId);   // ?herolevel: player.js makes a debug build instead
    });
    const owner = (run.players || []).find((sl) => sl.profile);
    if (!Array.isArray(run.summons)) {
      // (debug ?summons=fen,gus for quick-start rooms is handled by player.js with synthetic builds)
      const ids = p && owner && Array.isArray(game.lobbySummons) ? game.lobbySummons : [];
      const max = p && owner ? summonSlots(p, owner.heroId) : 0;
      // V5.1: any number of summons (slots = summonSlots, uncapped), never a party hero, each once, only unlocked heroes
      const open = (id) => typeof heroUnlocked !== 'function' || heroUnlocked(p, id);   // heroUnlocked: META, optional
      run.summons = ids.filter((id, k) => HEROES[id] && !run.players.some((sl) => sl.heroId === id) && ids.indexOf(id) === k && open(id)).slice(0, max)
        .map((heroId) => ({ heroId, build: heroBuild(p, heroId) }));
    }
    if (p && owner && !run._staminaPaid) { run._staminaPaid = true; spendStamina(game, p); }
  }
  return run;
}

// ------------------------------------------------------------------ EXP award
/** Total time spent inside rooms (seconds). */
export function clearTimeOf(game, run) {
  if (run && isFinite(run.roomTime) && run.roomTime > 0) return run.roomTime;
  const log = run && Array.isArray(run.roomLog) ? run.roomLog : [];
  const sum = log.reduce((a, r) => a + (+r.time || 0), 0);
  if (sum > 0) return sum;
  return run ? Math.max(0, (game ? game.time : 0) - (run.startedAt || 0)) : 0;
}
function roomsOf(run) {
  if (Array.isArray(run.roomLog) && run.roomLog.length) return run.roomLog;
  return (run.log || []).filter((e) => e && e.type).map((e) => ({ type: e.type, act: e.act || 0, result: e.result, phase: 'day' }));
}
function partyKills(run) { return (run.players || []).reduce((a, p) => a + ((p.track && p.track.kills) || 0), 0); }

/**
 * Pure EXP calculation for a finished run (no save changes).
 * -> {lines:[{id,label,value,note}], total, rooms, kills, clearSec, phase}
 */
export function computeRunExp(game, run, result) {
  const win = result === 'win';
  const dm = DIFF_MUL[run.difficulty] || 1;
  let roomExp = 0, nRooms = 0, strongest = 'day';
  for (const r of roomsOf(run)) {
    if (r.result !== 'win') continue;
    const base = ROOM_EXP[r.type] != null ? ROOM_EXP[r.type] : 10;
    const v = base * (ACT_MUL[Math.max(0, Math.min(2, r.act | 0))] || 1) * dm;
    roomExp += v; nRooms++;
    if (r.phase === 'bloodmoon' || (r.phase && PHASE_MUL[r.phase] && strongest !== 'bloodmoon')) strongest = r.phase;
  }
  const kills = partyKills(run);
  const killExp = Math.floor(kills / KILLS_PER_EXP);
  const clearSec = clearTimeOf(game, run);
  const lines = [];
  lines.push({ id: 'rooms', label: run.march ? `Battles won  x${nRooms}` : `Rooms cleared  x${nRooms}`, value: Math.round(roomExp) });
  lines.push({ id: 'kills', label: `Monsters defeated  x${kills}`, value: killExp });
  if (win) {
    lines.push({ id: 'victory', label: 'Victory!', value: Math.round(VICTORY_EXP * dm), color: '#ffd23f' });
    const sp = Math.round(Math.max(0, SPEED_PAR - clearSec) * SPEED_RATE * dm);
    lines.push({ id: 'speed', label: `Speed bonus  (${fmtClock(clearSec)})`, value: sp, color: '#7fe0ff' });
  } else {
    const kept = Math.round(roomExp) + killExp;
    const lost = kept - Math.round(kept * DEFEAT_KEEP);
    if (lost > 0) lines.push({ id: 'defeat', label: 'Retreat  (keep 70%)', value: -lost, color: '#ff7a6a' });
  }
  lines.push({ id: 'part', label: 'Participation', value: PARTICIPATION_EXP });
  // night / blood moon: +% of ALL the EXP above (audit 2026-10-25: it was +25 % of the room EXP only = ~3 % in total)
  const pm = PHASE_MUL[strongest] || 1;
  if (pm > 1) { const sub = lines.reduce((a, l) => a + l.value, 0); lines.push({ id: 'phase', label: strongest === 'bloodmoon' ? 'Blood Moon bonus' : 'Night bonus', value: Math.round(Math.max(0, sub) * (pm - 1)), color: strongest === 'bloodmoon' ? '#ff5a5a' : '#9fb4ff' }); }
  const sk = stageRewardMul(run);   // Chapter 1: early stages pay less (stage 1 x0.1 ... stage 30 x1)
  if (sk !== 1) for (const l of lines) l.value = Math.round(l.value * sk);
  const total = Math.max(0, lines.reduce((a, l) => a + l.value, 0));
  return { lines, total, rooms: nRooms, kills, clearSec, phase: strongest };
}

/** V4: Gold of a run = won rooms (battle 20, survive/flag/altar 25, elite 40, boss 100, treasure 30) x (act + 1) x
 *  difficulty (1 / 1.4 / 1.8). An in-run run.gold counter (if a room ever keeps one) is used when it is larger. */
export function computeRunGold(run) {
  if (!run) return 0;
  const dm = GOLD_DIFF_MUL[run.difficulty] || 1;
  let g = 0;
  for (const r of roomsOf(run)) {
    if (!r || r.result !== 'win') continue;
    const base = ROOM_GOLD[r.type] || 0;
    g += base * (Math.max(0, Math.min(2, r.act | 0)) + 1) * dm;
  }
  g *= stageRewardMul(run);
  return Math.max(Math.round(g / 5) * 5, Math.floor(+run.gold || 0));
}
/** Chapter 1 reward scale (user 2026-10-25: "EXP กับเงิน ด่าน 1 และด่าน 30 ได้เท่ากัน ปรับ ด่าน 1 ไม่ควรได้เยอะ"): EXP and gold of a
 *  march stage x (0.1 at stage 1 ... 1.0 at stage 30, linear); other runs x1. */
export function stageRewardMul(run) {
  const m = run && typeof run.march === 'string' && /^ch1_(\d+)$/.exec(run.march);
  if (!m) return 1;
  const s = Math.max(1, Math.min(30, +m[1]));
  return 0.1 + 0.9 * (s - 1) / 29;
}

/**
 * Give the run's EXP to its profile (once per run) and book stats / leaderboard.
 * -> {lines[], expGained, levelsGained, oldLevel, newLevel, oldExp, newExp, newRecord, prevBest, clearSec, entry, boardRank, profile}
 */
export function awardRun(game, run, result) {
  if (!run) return null;
  if (run._award) return run._award;
  profiles(game);
  const p = (run.profileId && getProfile(game, run.profileId)) || (run.profileId === undefined ? activeProfile(game) : null);
  const calc = computeRunExp(game, run, result);
  const out = { lines: calc.lines, expGained: 0, levelsGained: 0, oldLevel: 1, newLevel: 1, oldExp: 0, newExp: 0, newRecord: false,
    prevBest: null, clearSec: calc.clearSec, entry: null, boardRank: -1, profile: p, result, difficulty: run.difficulty };
  run._award = out;
  if (!p) return out;
  const win = result === 'win';
  if (!run.training) {   // camp UI v2.1 quests: adventure finished / rooms won / bosses / victory
    try {
      const won = roomsOf(run).filter((r) => r.result === 'win'), bosses = won.filter((r) => r.type === 'boss').length;
      questEvent(p, 'run', 1); if (won.length) questEvent(p, 'room', won.length); if (bosses) questEvent(p, 'boss', bosses); if (win) questEvent(p, 'win', 1);
    } catch (e) { /* quests are optional */ }
  }
  // V5.1 next-adventure boosts (run.boosts, applied by applyRunBoosts): Elixir of Wisdom +50 % EXP, Return Stone keeps
  // 100 % EXP on a retreat (+1 Stamina back)
  const boosts = run.boosts || {};
  if (boosts.return && !win) {
    const li = calc.lines.findIndex((l) => l.id === 'defeat');
    if (li >= 0) { calc.total -= calc.lines[li].value; calc.lines.splice(li, 1, { id: 'return', label: 'Return Stone  (keep 100%)', value: 0, color: '#5ab8ff' }); }
    addStamina(p, 1); out.returnStone = true;
  }
  if (boosts.wisdom && calc.total > 0) {
    const v = Math.round(calc.total * 0.5);
    calc.lines.splice(Math.max(0, calc.lines.length - 1), 0, { id: 'wisdom', label: 'Elixir of Wisdom  (+50%)', value: v, color: '#c88aff' });
    calc.total += v;
  }
  out.oldExp = p.exp; out.oldLevel = p.level;
  const cap = expForLevel(MAX_LEVEL);
  p.exp = Math.min(cap, p.exp + calc.total);
  p.level = levelFromExp(p.exp);
  out.newExp = p.exp; out.newLevel = p.level; out.expGained = p.exp - out.oldExp; out.levelsGained = p.level - out.oldLevel;
  const st = p.stats;
  st.runs++; if (win) st.wins++; else st.losses++;
  const me = (run.players || [])[0];
  st.kills += (me && me.track && me.track.kills) || 0;
  st.playTime += Math.round(Math.max(0, (game.time || 0) - (run.startedAt || 0)));
  const p1 = run.players && run.players[0];
  if (p1 && HEROES[p1.heroId]) st.lastHero = p1.heroId;
  if (win) {
    const d = DIFFS.includes(run.difficulty) ? run.difficulty : 'normal';
    const t = Math.round(calc.clearSec * 10) / 10;
    out.prevBest = st.bestTime[d];
    if (st.bestTime[d] == null || t < st.bestTime[d]) { st.bestTime[d] = t; out.newRecord = true; }
    const ps = run.players || [];
    const entry = { profileId: p.id, name: p.name, heroId: (p1 && p1.heroId) || p.heroId, level: p.level, difficulty: d, timeSec: t,
      party: ps.length, cpu: ps.filter((x) => x.isBot).length, date: Date.now() };
    addBoardEntry(game, entry);
    out.entry = entry;
    out.boardRank = topTimes(game, d).indexOf(entry);
  }
  // V3: the run's EXP also goes to the hero played (100 %) and to every summoned hero (SUMMON_SHARE)
  // user 2026-10-20: + every CPU hero ally the adventurer owns (ALLY_SHARE) - all heroes that went along level up
  out.heroes = [];
  const played = (run.players || []).find((sl) => sl.profile) || (run.players || []).find((sl) => !sl.isBot);
  if (played && HEROES[played.heroId]) out.heroes.push(Object.assign({ role: 'played', share: 1 }, addHeroExp(p, played.heroId, calc.total)));
  for (const sl of run.players || []) {
    if (!sl || !sl.isBot || !HEROES[sl.heroId] || !heroUnlocked(p, sl.heroId) || out.heroes.some((h) => h.heroId === sl.heroId)) continue;
    out.heroes.push(Object.assign({ role: 'ally', share: ALLY_SHARE }, addHeroExp(p, sl.heroId, Math.round(calc.total * ALLY_SHARE))));
  }
  for (const sm of Array.isArray(run.summons) ? run.summons : []) {
    if (!sm || !HEROES[sm.heroId] || out.heroes.some((h) => h.heroId === sm.heroId)) continue;
    out.heroes.push(Object.assign({ role: 'summon', share: SUMMON_SHARE }, addHeroExp(p, sm.heroId, Math.round(calc.total * SUMMON_SHARE))));
  }
  // V4: gold from the won rooms
  out.gold = computeRunGold(run);
  if (boosts.coin && out.gold > 0) { out.goldBonus = Math.round(out.gold * 0.5 / 5) * 5; out.gold += out.goldBonus; }   // V5.1 Lucky Coin
  if (out.gold > 0) addGold(p, out.gold);
  out.goldTotal = p.gold;
  // V4.1: Star Tokens (bosses, victory x difficulty, first won run of the day)
  const sk = computeRunStars(run, result, p);
  out.stars = sk.total; out.starLines = sk.lines;
  if (sk.daily) p.starDay = sk.day;
  if (sk.total > 0) addStars(p, sk.total);
  out.starsTotal = p.stars;
  // V5.1 Battle Pass XP (rooms won, victory x difficulty, first win of the day, Camp Lantern)
  try {
    const day = dayKey();
    const bx = computeRunBpXp(run, result, p, day);
    out.bpLines = bx.lines;
    out.bp = addBpXp(p, bx.total);
    if (bx.daily) bpOf(p).day = day;
  } catch (e) { out.bp = null; }
  out.boosts = Object.keys(boosts).filter((k) => boosts[k] > 0);
  game.persist && game.persist();
  return out;
}

// ------------------------------------------------------------------ leaderboard
export function addBoardEntry(game, entry) {
  const s = game.save;
  if (!Array.isArray(s.leaderboard)) s.leaderboard = [];
  s.leaderboard.push(entry);
  const keep = [];
  for (const d of DIFFS) keep.push(...s.leaderboard.filter((e) => e.difficulty === d).sort(byTime).slice(0, BOARD_KEEP));
  s.leaderboard = keep;
  return entry;
}
function byTime(a, b) { return a.timeSec - b.timeSec || a.date - b.date; }
/** Fastest clears for a difficulty, best first. */
export function topTimes(game, difficulty = 'normal') {
  const lb = (game.save && Array.isArray(game.save.leaderboard)) ? game.save.leaderboard : [];
  return lb.filter((e) => e.difficulty === difficulty).sort(byTime);
}
/** Every adventurer by total EXP (then wins). */
export function topAdventurers(game) {
  return profiles(game).slice().sort((a, b) => b.exp - a.exp || b.stats.wins - a.stats.wins || a.createdAt - b.createdAt);
}

// ================================================================== V3: heroes, stamina, inventory storage
export const HERO_MAX_LEVEL = 30;
export const AP_PER_LEVEL = 2;
export const SK_PER_LEVEL = 1;
export const SUMMON_SHARE = 1;   // user 2026-10-20: every hero that went along earns the full run EXP
export const ALLY_SHARE = 1;     // CPU hero allies (the adventurer's own heroes, lobby.buildOf)
export const PRIMARIES = ['str', 'agi', 'int', 'luk'];
export const EQUIP_SLOTS = EQUIP_SLOTS_ITEMS;
export const STAMINA_MAX = 20;
export const STAMINA_CAP = 99;
export const STAMINA_MS = 3600 * 1000;

/** EXP a hero needs to go from level L to L+1 (GDD_V3 §4): round(50 * L^1.5). */
export function heroExpToNext(L) { return L >= HERO_MAX_LEVEL ? Infinity : Math.round(50 * Math.pow(Math.max(1, L), 1.5)); }
export function blankHero() {
  return { level: 1, exp: 0, ap: 0, sk: 0, alloc: { str: 0, agi: 0, int: 0, luk: 0 },
    equip: { weapon: null, armor: null, cloak: null, ring: null, accessory: null, gem: null }, pet: null };
}
function fixHero(h) {
  const b = blankHero();
  if (!h || typeof h !== 'object') return b;
  b.level = Math.max(1, Math.min(HERO_MAX_LEVEL, Math.floor(+h.level || 1)));
  b.exp = b.level >= HERO_MAX_LEVEL ? 0 : Math.max(0, Math.floor(+h.exp || 0));
  b.ap = Math.max(0, Math.floor(+h.ap || 0)); b.sk = Math.max(0, Math.floor(+h.sk || 0));
  for (const k of PRIMARIES) b.alloc[k] = Math.max(0, Math.floor(+(h.alloc && h.alloc[k]) || 0));
  for (const k of EQUIP_SLOTS) b.equip[k] = (h.equip && h.equip[k]) || null;
  b.pet = typeof h.pet === 'string' ? h.pet : null;
  // MyTeam Warlords fields (fix 2026-10-25, user: Gongsun Yuan's stats changed after the training room): the rolled traits and the
  // spent stat points were dropped on every load, so the traits re-rolled and the points vanished
  const t = h.mtwTraits;
  if (t && typeof t === 'object' && t.background && Array.isArray(t.personality)) b.mtwTraits = { background: String(t.background), personality: t.personality.map(String).slice(0, 4) };
  if (h.mtwAlloc && typeof h.mtwAlloc === 'object') { b.mtwAlloc = {}; for (const [k, v] of Object.entries(h.mtwAlloc)) b.mtwAlloc[k] = Math.max(0, Math.floor(+v || 0)); }
  if (typeof h.copyUid === 'string') b.copyUid = h.copyUid;   // hero copies (grantCopy / switchHeroCopy)
  // the worn hunt pieces (game/hunt_equip.js; bug 2026-10-29: "กลับเข้าเกม ไม่แสดงผล" - every load dropped them)
  if (h.huntEquip && typeof h.huntEquip === 'object') { b.huntEquip = {}; for (const k of EQUIP_SLOTS) if (typeof h.huntEquip[k] === 'string') b.huntEquip[k] = h.huntEquip[k]; }
  if (h.huntOpts && typeof h.huntOpts === 'object') { b.huntOpts = {}; for (const k of EQUIP_SLOTS) if (Array.isArray(h.huntOpts[k])) b.huntOpts[k] = h.huntOpts[k].slice(0, 3).map((o) => (o && typeof o === 'object' ? { k: String(o.k), v: +o.v || 0 } : null)); }   // Blacksmith options of the worn hunt copies
  if (h.huntPlus && typeof h.huntPlus === 'object') { b.huntPlus = {}; for (const k of EQUIP_SLOTS) if (+h.huntPlus[k] > 0) b.huntPlus[k] = Math.min(12, Math.floor(+h.huntPlus[k])); }   // +N of the worn hunt copies
  return b;
}
function fixInventory(inv) {
  const out = { consumable: [], equipment: [], material: [] };
  if (!inv || typeof inv !== 'object') return out;
  for (const tab of ['consumable', 'material']) {
    for (const e of Array.isArray(inv[tab]) ? inv[tab] : []) if (e && e.id && (+e.n || 0) > 0) out[tab].push({ id: String(e.id), n: Math.min(STACK_MAX, Math.floor(+e.n)) });
    out[tab] = out[tab].slice(0, INV_SLOTS);
  }
  for (const e of Array.isArray(inv.equipment) ? inv.equipment : []) if (e && e.base && e.uid) out.equipment.push(e);
  out.equipment = out.equipment.slice(0, INV_SLOTS);
  return out;
}
/** NO starter items any more (user 2026-10-29: "เริ่มเกมมาไม่แจกไอเทมเริ่มต้นแล้วนี่ ตัวหลักมีไอเทมได้ไง ลบออกจากเกมหมดแล้ว ไปแก้ไข"): no starter kit, no free weapon per hero (grantHero), no tutorial gift weapon / starter-pack gear
 *  or items (game/tutorial.js) - the old item system is out; gold still comes. */
export const NO_START_ITEMS = true;
/** Make a (possibly V2) profile V3-ready: heroes, inventory, stamina, starter kit once. */
function fixV3(p) {
  const heroes = {};
  const src = p.heroes && typeof p.heroes === 'object' ? p.heroes : {};
  for (const id in src) if (HEROES[id]) heroes[id] = fixHero(src[id]);
  // fix 2026-10-25: an older save's hero without MTW traits rolls them once here (heroes that have traits keep them; the job hero's live on p.mtwTraits)
  for (const id in heroes) if (!isJobHero(id) && !heroes[id].mtwTraits) heroes[id].mtwTraits = rollTraits();
  for (const id in heroes) if (src[id] && typeof src[id].copyUid === 'string') heroes[id].copyUid = src[id].copyUid;   // hero copies
  p.heroes = heroes;
  const cs = p.heroCopies && typeof p.heroCopies === 'object' ? p.heroCopies : {}, copies = {};   // HERO COPIES: spare copies per hero
  for (const id in cs) if (HEROES[id] && Array.isArray(cs[id]) && cs[id].length) copies[id] = cs[id].slice(0, 99).map(fixCopy);
  p.heroCopies = copies;
  p.newHeroes = (Array.isArray(p.newHeroes) ? p.newHeroes : []).filter((e) => e && HEROES[e.id]).slice(0, 20).map((e) => ({ id: e.id, from: String(e.from || '') }));
  p.inventory = fixInventory(p.inventory);
  p.nextUid = Math.max(+p.nextUid || 0, 0, ...p.inventory.equipment.map((e) => +String(e.uid).replace(/\D/g, '') || 0));
  const now = Date.now();
  const st = p.stamina && typeof p.stamina === 'object' ? p.stamina : {};
  p.stamina = { cur: Number.isFinite(+st.cur) && st.cur != null ? Math.max(0, Math.min(STAMINA_CAP, Math.floor(+st.cur))) : STAMINA_MAX, max: STAMINA_MAX, last: +st.last || now };
  // drop equip references to items that no longer exist / are worn twice
  const seen = new Set(), uids = new Set(p.inventory.equipment.map((e) => e.uid));
  for (const id in p.heroes) for (const k of EQUIP_SLOTS) {
    const u = p.heroes[id].equip[k];
    if (u && (!uids.has(u) || seen.has(u))) p.heroes[id].equip[k] = null; else if (u) seen.add(u);
  }
  // V4: gold, pet copies (migrated saves: 1 each; heroes sharing a pet beyond the copies owned lose it), camp theme
  p.gold = Math.max(0, Math.min(MAX_GOLD, Math.floor(+p.gold || 0)));
  p.stars = Math.max(0, Math.min(MAX_STARS, Math.floor(+p.stars || 0)));   // V4.1 Star Tokens (old saves: 0)
  if (typeof p.starDay !== 'string') p.starDay = '';
  fixPets(p);
  // V5.1: Battle Pass, unlocks (BP hero / theme), next-adventure boosts (elixirs, Phoenix Feather...)
  p.bp = fixBp(p.bp);
  p.unlockedHeroes = [...new Set((Array.isArray(p.unlockedHeroes) ? p.unlockedHeroes : []).filter((id) => typeof id === 'string'))];
  // NO FREE DATABASE HEROES for new adventurers (user 2026-10-29: "เมื่อสร้างตัวผู้เล่นใหม่ เราแจกตัวละคร c001-c150 ... เราแค่ไม่แจกแล้ว").
  // Adventurers made before that played every DB hero for free: they keep them (never take heroes away) - copied into unlockedHeroes once.
  if (!p.dbHeroesKept) { for (const id of Object.keys(DB_ROW)) if (HEROES[id] && !HEROES[id].story && !p.unlockedHeroes.includes(id)) p.unlockedHeroes.push(id); p.dbHeroesKept = true; }
  // Camp Heroes picker (game/camp_heroes.js): absent = AUTO (old + new saves), array = custom picks (unique hero ids)
  if (Array.isArray(p.campHeroes)) p.campHeroes = [...new Set(p.campHeroes.filter((id) => typeof id === 'string' && HEROES[id]))].slice(0, 14);
  else delete p.campHeroes;
  p.unlockedThemes = [...new Set((Array.isArray(p.unlockedThemes) ? p.unlockedThemes : []).filter((id) => typeof id === 'string'))];
  p.nextRun = fixNextRun(p.nextRun);
  if (p.nextBuffs != null) p.nextBuffs = fixNextBuffs(p.nextBuffs);   // Items tab 'buff' effects (absent on old saves)
  fixSeen(p);   // V8 Book: monsters / bosses met (game/seen.js)
  fixNewIds(p);   // NEW item tags (old saves: nothing new)
  fixSkillLv(p);   // skill levels (game/skills.js; old saves: {} = every skill Lv 1)
  fixJob(p);   // one main job per adventurer (drops the test-granted others)
  if (!heroUnlocked(p, p.heroId)) p.heroId = firstUnlockedHero(p);
  p.hubTheme = validTheme(p.hubTheme);
  if (themeLocked(p, p.hubTheme)) p.hubTheme = NEW_PROFILE_THEME;
  if (!p.shop || typeof p.shop !== 'object' || !Array.isArray(p.shop.sold)) p.shop = { day: '', sold: [] };
  if (!p.v3) {
    // new or migrated (V2) adventurer: starter kit (§7) — a Common weapon for the hero (equipped), 3 potions, 1 box
    p.v3 = 1;
    if (!NO_START_ITEMS) {
      const kit = starterKit(p.heroId, Math.random, (HEROES[p.heroId] || {}).class);
      withoutNew(() => { for (const e of kit.entries) storeEntry(p, e); });   // the starter kit is not NEW
      const h = heroData(p, p.heroId);
      if (!h.equip.weapon && kit.weapon.uid) h.equip.weapon = kit.weapon.uid;
    }
  }
  if (p.heroOwnership !== OWN_BOOK) {
    // V10: gift heroes (GIFT_HEROES) - every pre-MyBook adventurer owns them: listed in unlockedHeroes once and given a
    // Common starter weapon (equipped) the first time
    for (const id of GIFT_HEROES) if (HEROES[id] && !p.unlockedHeroes.includes(id)) grantHero(p, id);
    // MyBook migration (user 2026-10-20: never take heroes away): freeze every hero this older adventurer owns today
    // into unlockedHeroes, then switch it to MyBook ownership (heroes added later are bought in MyBook)
    for (const id of heroList()) if (!isJobHero(id) && !p.unlockedHeroes.includes(id) && legacyUnlocked(p, id)) p.unlockedHeroes.push(id);
    p.heroOwnership = OWN_BOOK;
  }
  if (!heroUnlocked(p, p.heroId)) p.heroId = firstUnlockedHero(p);
  return p;
}
/** Dev test grant (data/config.js TEST_GRANT_HEROES): each listed hero is granted ONCE per adventurer (grantHero), recorded
 *  in p.testGranted (even when it was already owned) so a later load never re-grants it. Never removes anything. -> ids granted now */
export function applyTestGrants(p, list = TEST_GRANT_HEROES) {
  if (!p || !Array.isArray(list) || !list.length) return [];
  if (!Array.isArray(p.testGranted)) p.testGranted = [];
  const out = [];
  for (const id of list) {
    if (typeof id !== 'string' || !HEROES[id] || isJobHero(id) || p.testGranted.includes(id)) continue;
    p.testGranted.push(id);
    if (grantHero(p, id).ok) out.push(id);
  }
  return out;
}
/** TEST LOAN (user 2026-10-31, data/config.js TEST_LOAN_HEROES): is this hero only LENT to the adventurer (taken back later)? */
export function heroLoaned(p, id) { return !!(p && Array.isArray(p.testLoaned) && p.testLoaned.includes(id)); }
/**
 * TEST LOAN: lend every hero of `list` the adventurer does not own (grantHero, recorded in p.testLoaned - never a hero owned
 * before), and take back every recorded loan that is no longer in the list (takeBackLoan). Safe for old saves (no
 * testLoaned), every profile, and repeated loads (a loan is recorded once; a lent hero the player dismissed is not re-lent).
 * -> {lent: [ids lent now], back: [ids taken back now]}
 */
export function applyTestLoans(p, list = TEST_LOAN_HEROES) {
  const out = { lent: [], back: [] };
  if (!p) return out;
  const want = Array.isArray(list) ? list : [];
  if (!Array.isArray(p.testLoaned)) { if (!want.length) return out; p.testLoaned = []; }
  p.testLoaned = [...new Set(p.testLoaned.filter((id) => typeof id === 'string'))];
  for (const id of p.testLoaned.slice()) if (!want.includes(id)) { takeBackLoan(p, id); out.back.push(id); }
  for (const id of want) {
    if (typeof id !== 'string' || !HEROES[id] || isJobHero(id) || heroDisabled(id) || p.testLoaned.includes(id)) continue;
    if (Array.isArray(p.unlockedHeroes) && p.unlockedHeroes.includes(id)) continue;   // owned for real: never recorded as a loan
    if (Array.isArray(p.dismissedHeroes) && p.dismissedHeroes.includes(id)) continue;   // the player sent him away: not lent again
    if (grantHero(p, id).ok) { p.testLoaned.push(id); out.lent.push(id); }
  }
  if (!p.testLoaned.length && !want.length) delete p.testLoaned;
  if (out.back.length && !heroUnlocked(p, p.heroId)) p.heroId = firstUnlockedHero(p);
  return out;
}
/** Take a lent hero back (TEST LOAN ended): off the owned list and every pick that names him (army + seats, camp, PvP / World
 *  Boss teams, prison guards, NEW tags, Explore injuries); his worn gear goes back to the bag (the items are KEPT), pet freed,
 *  his test progress dropped (like dismissHero, but he is not marked dismissed). Trips already under way keep their snapshot. */
export function takeBackLoan(p, id) {
  if (!p) return;
  if (Array.isArray(p.testLoaned)) p.testLoaned = p.testLoaned.filter((x) => x !== id);
  if (Array.isArray(p.unlockedHeroes)) p.unlockedHeroes = p.unlockedHeroes.filter((x) => x !== id);
  const h = p.heroes && p.heroes[id];
  if (h && h.equip) for (const k in h.equip) h.equip[k] = null;
  if (h) h.pet = null;
  if (p.heroes) delete p.heroes[id];
  if (p.army && typeof p.army === 'object') for (const k of ['back', 'mid', 'front']) if (Array.isArray(p.army[k])) p.army[k] = p.army[k].filter((x) => x !== id);
  if (p.armySeats && typeof p.armySeats === 'object') for (const k in p.armySeats) if (Array.isArray(p.armySeats[k])) p.armySeats[k] = p.armySeats[k].map((x) => (x === id ? null : x));
  for (const k of ['campHeroes', 'pvpTeam', 'wbTeam']) if (Array.isArray(p[k])) p[k] = p[k].filter((x) => x !== id);
  if (Array.isArray(p.prisonGuards)) p.prisonGuards = p.prisonGuards.map((x) => (x === id ? null : x));
  if (Array.isArray(p.newHeroes)) p.newHeroes = p.newHeroes.filter((e) => !e || e.id !== id);
  if (p.expedition && p.expedition.injured && typeof p.expedition.injured === 'object') delete p.expedition.injured[id];
  if (p.heroId === id) p.heroId = firstUnlockedHero(p);
}
/**
 * Give an adventurer a hero for good (MyBook purchase, gift heroes): listed in unlockedHeroes once + a Common starter
 * weapon of its class equipped the first time (never marked NEW). -> {ok, weaponUid}
 * TEST LOAN: a hero only lent (heroLoaned) becomes the player's for good here (dropped from p.testLoaned, never taken back).
 */
export function grantHero(p, id) {
  if (!p || !HEROES[id] || isJobHero(id)) return { ok: false };
  if (Array.isArray(p.dismissedHeroes)) p.dismissedHeroes = p.dismissedHeroes.filter((x) => x !== id);   // a dismissed general may come back
  if (!Array.isArray(p.unlockedHeroes)) p.unlockedHeroes = [];
  if (heroLoaned(p, id) && p.unlockedHeroes.includes(id)) { p.testLoaned = p.testLoaned.filter((x) => x !== id); return { ok: true, weaponUid: null, fromLoan: true }; }   // lent -> owned (story join / purchase while lent)
  if (p.unlockedHeroes.includes(id)) return { ok: false, owned: true };
  // bug 2026-11-01 (user: "จับเตียวก๊กเป็นเชลยได้ ชวนเข้าร่วมแต่ตัวละครหายไม่เข้า"): a hero still marked as a TEST LOAN (lent, then dismissed)
  // joined for real but kept the loan mark, so the next load took him back (applyTestLoans). A real grant always clears the mark.
  if (Array.isArray(p.testLoaned)) p.testLoaned = p.testLoaned.filter((x) => x !== id);
  p.unlockedHeroes.push(id);
  const w = NO_START_ITEMS ? {} : starterKit(id, Math.random, (HEROES[id] || {}).class).weapon;
  let stored = false;
  if (!NO_START_ITEMS) withoutNew(() => { stored = storeEntry(p, w); });
  const h = heroData(p, id);
  if (stored && w.uid && !h.equip.weapon) h.equip.weapon = w.uid;
  if (!h.mtwTraits) h.mtwTraits = rollTraits();   // MyTeam Warlords: every new hero rolls its own traits (mtw/recruit.js)
  return { ok: true, weaponUid: stored ? w.uid : null };
}
/** profile.job record for a job hero id (gender from the hero / its saved look). */
export function jobRecord(heroId, look = null) {
  const f = FEMALE_JOB_HEROES.includes(heroId) || look === 'f';
  return { id: JOB_OF_HERO[heroId] || HEROES[heroId].class, heroId, gender: f ? 'f' : 'm', look: FEMALE_JOB_HEROES.includes(heroId) ? 'default' : (look || 'default') };
}
/** The adventurer's main job hero id, or null (no job yet). */
export function jobHeroOf(p) { return p && p.job && HEROES[p.job.heroId] && isJobHero(p.job.heroId) ? p.job.heroId : null; }
/** The general the PLAYER steers in every army battle (bug 2026-10-31, user: "เลือกขุนพลตัวอื่นเป็นตัวหลัก ... เข้าสู้กลับได้บังคับตัวหลัก"):
 *  the hero picked as "your hero" (profile.heroId, Heroes page) when he can stand in the army (job hero, database general,
 *  captive / story general) and is owned + not on prison guard; else the job hero. The job hero (the army page's ★ leader) still
 *  marches, as a CPU general, when he is not the one steered (game/march.js armyParty, scenes/army.js). -> hero id or null */
export function controlHeroOf(p) {
  if (!p) return null;
  const id = p.heroId, h = HEROES[id];
  const armyable = !!h && (isJobHero(id) || !!DB_ROW[id] || !!h.captive || !!h.story);
  const guard = Array.isArray(p.prisonGuards) && p.prisonGuards.includes(id);
  if (armyable && heroUnlocked(p, id) && !guard) return id;
  return jobHeroOf(p) || (h ? id : null);
}
/**
 * Main-job rules on load (user 2026-10-20): keep a valid profile.job; an older save that plays a job hero (or picked one
 * in the tutorial) keeps that one as its job; every OTHER job hero is taken away (unlockedHeroes, hero data, camp / PVP
 * picks). Their gear is only unequipped: the items stay in the bag. No job at all -> Bruno offers one in the camp.
 */
export function fixJob(p) {
  if (!p) return p;
  if (p.job && !(p.job.heroId && HEROES[p.job.heroId] && isJobHero(p.job.heroId))) delete p.job;
  const t = p.tutorial;
  if (!p.job && t && t.heroId && HEROES[t.heroId] && isJobHero(t.heroId)) p.job = jobRecord(t.heroId, t.look);
  if (!p.job && p.heroId && HEROES[p.heroId] && isJobHero(p.heroId)) p.job = jobRecord(p.heroId, p.looks && p.looks[p.heroId]);
  const mine = p.job ? p.job.heroId : null;
  const gone = (id) => isJobHero(id) && id !== mine;
  if (Array.isArray(p.unlockedHeroes)) p.unlockedHeroes = p.unlockedHeroes.filter((id) => !gone(id));
  for (const id of Object.keys(p.heroes || {})) {
    if (!gone(id)) continue;
    delete p.heroes[id];   // its equip slots only referenced bag items: the gear stays in the inventory
  }
  if (Array.isArray(p.campHeroes)) p.campHeroes = p.campHeroes.filter((id) => !gone(id));
  if (Array.isArray(p.pvpTeam)) p.pvpTeam = p.pvpTeam.filter((id) => !gone(id));
  if (p.looks) for (const id of Object.keys(p.looks)) if (gone(id)) delete p.looks[id];
  // fix 2026-10-25: the job hero's MTW traits (p.mtwTraits) were only rolled by the tutorial job pick - createProfile / old saves
  // with a job got none; roll once when missing or broken, never re-roll a valid set
  const tr = p.mtwTraits;
  if (mine && !(tr && typeof tr === 'object' && tr.background && Array.isArray(tr.personality))) p.mtwTraits = rollTraits();
  return p;
}
/** V4: pet copies owned — {mochi, sparky, hoot, V5 kumo, bubbles, taro}; a pet may be worn by at most that many heroes.
 *  A pet missing from the save starts at petStart(id): 1 for the V3 pets, 0 for the V5 pets (bought from Neko). */
export const PET_START = 1;
export function fixPets(p) {
  // the boar bosses left the game (user 2026-11-04): their relics leave an old save
  for (const id of ['rl_ev_boar_old', 'rl_ev_boar_king']) {
    const bag = p.huntBags && p.huntBags.yt && p.huntBags.yt.gear; if (bag) delete bag[id];
    for (const hid in p.heroes || {}) { const e = p.heroes[hid] && p.heroes[hid].huntEquip; if (e) for (const s in e) if (e[s] === id) delete e[s]; }
  }
  const src = p.pets && typeof p.pets === 'object' ? p.pets : {};
  const out = {};
  const legacy = !!p.v3;   // an older save (made before this load): a pet it never stored gets its legacy start (old free starters 1)
  for (const id of PET_ORDER) out[id] = Math.max(0, Math.min(99, Math.floor(src[id] != null ? +src[id] || 0 : (legacy ? petLegacyStart(id) : petStart(id)))));
  p.pets = out;
  // more heroes wear a pet than copies owned (V3 let every hero share one): the main hero keeps it first
  const users = {};
  const order = [p.heroId].concat(Object.keys(p.heroes || {}).filter((id) => id !== p.heroId));
  for (const id of order) {
    const h = p.heroes && p.heroes[id];
    if (!h || !h.pet) continue;
    if (!(h.pet in out)) { h.pet = null; continue; }
    users[h.pet] = (users[h.pet] || 0) + 1;
    if (users[h.pet] > out[h.pet]) h.pet = null;
  }
  return out;
}
/**
 * V4.1: Star Tokens of a finished run (pure; `p` only read for the daily bonus). V4.2: each boss room won drops 1 with a
 * 25 % chance (roomLog entry `star`, seeded per run + room via bossStarRoll), victory +3 x
 * difficulty (Hard 1.5, Extreme 2, rounded), +1 for the first won run of the local day (p.starDay).
 * -> {bosses, victory, daily, day, total, lines:[{label, n}]}
 */
export const NO_BATTLE_STARS = true;
export function computeRunStars(run, result, p = null, now = Date.now()) {
  const out = { bosses: 0, victory: 0, daily: 0, day: dayKey(now), total: 0, lines: [] };
  if (!run || NO_BATTLE_STARS) return out;   // NO Star Tokens from any battle (user 2026-10-29: "ห้ามดรอป star token ใครให้เอามาดรอปเอาออกทุกด่าน")
  let bossRooms = 0;
  roomsOf(run).forEach((r, i) => {
    if (!r || r.result !== 'win' || r.type !== 'boss') return;
    bossRooms++;
    if (!STAR_REWARD.boss || out.bosses >= STAR_REWARD.boss * (STAR_REWARD.bossMax || Infinity)) return;   // boss 0: no boss Star Tokens   // V10: at most 1 boss Star per run
    if (r.star != null) { if (r.star) { out.bosses += STAR_REWARD.boss; if (r.lucky) out.lucky = (out.lucky || 0) + 1; } }   // V10: room.js rolled it (luck included)
    else if (bossStarRoll(run.seed, i)) out.bosses += STAR_REWARD.boss;
    else if (run.boosts && run.boosts.luck && bossStarRoll((run.seed ^ 0x1ac4) >>> 0, i)) { out.bosses += STAR_REWARD.boss; out.lucky = (out.lucky || 0) + 1; }   // V5.1 Elixir of Luck
  });
  if (result === 'win') {
    out.victory = Math.round(STAR_REWARD.victory * (STAR_REWARD.diffMul[run.difficulty] || 1));
    if (!p || p.starDay !== out.day) out.daily = STAR_REWARD.daily;
  }
  if (out.bosses) out.lines.push({ label: `Boss drops (${out.bosses}/${bossRooms} bosses, ${Math.round(STAR_REWARD.bossChance * 100)}% each, max 1 per run${out.lucky ? `, ${out.lucky} by Elixir of Luck` : ''})`, n: out.bosses });
  if (out.victory) out.lines.push({ label: 'Victory', n: out.victory });
  if (out.daily) out.lines.push({ label: 'First win of the day', n: out.daily });
  out.total = out.bosses + out.victory + out.daily;
  return out;
}
/** V4.1 Star Token helpers (no persist). */
export function addStars(p, n) { p.stars = Math.max(0, Math.min(MAX_STARS, Math.floor((+p.stars || 0) + (+n || 0)))); return p.stars; }
export function spendStars(p, n) { n = Math.max(0, Math.floor(+n || 0)); if ((+p.stars || 0) < n) return false; p.stars -= n; return true; }
/** Gold helpers (no persist). addGold returns the new balance; spendGold returns false when short. */
export function addGold(p, n) { p.gold = Math.max(0, Math.min(MAX_GOLD, Math.floor((+p.gold || 0) + (+n || 0)))); return p.gold; }
export function spendGold(p, n) { n = Math.max(0, Math.floor(+n || 0)); if ((+p.gold || 0) < n) return false; p.gold -= n; return true; }

/** Low-level: put one entry into the profile inventory (no persist). Returns the amount stored. */
export function storeEntry(p, e) {
  if (!p || !e) return 0;
  const inv = p.inventory || (p.inventory = { consumable: [], equipment: [], material: [] });
  const tab = tabOf(e);
  if (tab === 'currency' && e.id === STAR_ID) { const n = Math.max(0, Math.floor(e.n == null ? 1 : +e.n || 0)); addStars(p, n); return n; }
  if (tab === 'currency') { const n = Math.max(0, Math.floor(e.n == null ? 1 : +e.n || 0)); addGold(p, n); return n; }
  if (tab === 'equipment') {
    if (inv.equipment.length >= INV_SLOTS) return 0;
    if (!e.uid) e.uid = 'i' + (p.nextUid = (+p.nextUid || 0) + 1);
    syncGearStats(e);   // Balance Editor Items tab: an overridden classic piece takes the live fixed stats (no-op otherwise)
    inv.equipment.push(e);
    noteAdded(p, e, 1);
    return 1;
  }
  const list = inv[tab];
  const want = Math.max(0, Math.floor(e.n == null ? 1 : +e.n || 0));
  let left = want;
  const cap = stackMax(e.id);   // per-item stack cap (Balance Editor Items tab; default STACK_MAX 999)
  for (const s of list) {
    if (s.id !== e.id || s.n >= cap) continue;
    const k = Math.min(left, cap - s.n); s.n += k; left -= k;
    if (!left) break;
  }
  while (left > 0 && list.length < INV_SLOTS) { const k = Math.min(left, cap); list.push({ id: e.id, n: k }); left -= k; }
  noteAdded(p, e, want - left);
  return want - left;
}

/** profile.heroes[heroId] (created on first use). */
/** Dismiss a general (Heroes page, user 2026-10-24: "ใส่ปุ่มไล่ขุนพลออกด้วย เมื่อไล่จะถอดของออกให้ทุกชิ้นแล้วขุนพลจะหายไป"):
 *  every worn piece goes back to the bag (the equip map is cleared, the items stay in the inventory), the pet is freed,
 *  he leaves the army / prison guard posts, his progress (level, points, traits) is dropped and he is no longer owned
 *  (profile.dismissedHeroes; grantHero lets him come back). Never the adventurer's own hero / main job.
 *  -> {ok, items (pieces taken off), reason: 'mine'|'job'|'none'} */
export function dismissHero(game, p, heroId) {
  if (!p || !HEROES[heroId]) return { ok: false, reason: 'none' };
  if (p.heroId === heroId) return { ok: false, reason: 'mine' };
  if (isJobHero(heroId)) return { ok: false, reason: 'job' };
  const h = p.heroes && p.heroes[heroId];
  let items = 0;
  if (h && h.equip) for (const s in h.equip) if (h.equip[s]) { h.equip[s] = null; items++; }
  if (h) h.pet = null;
  if (p.heroes) delete p.heroes[heroId];
  if (Array.isArray(p.unlockedHeroes)) p.unlockedHeroes = p.unlockedHeroes.filter((x) => x !== heroId);
  if (Array.isArray(p.testLoaned)) p.testLoaned = p.testLoaned.filter((x) => x !== heroId);   // a dismissed loan is over (no stale loan mark)
  if (!Array.isArray(p.dismissedHeroes)) p.dismissedHeroes = [];
  if (!p.dismissedHeroes.includes(heroId)) p.dismissedHeroes.push(heroId);
  const a = armyOf(p);
  if (['back', 'mid', 'front'].some((k) => a[k].includes(heroId))) setArmy(null, p, Object.fromEntries(['back', 'mid', 'front'].map((k) => [k, a[k].filter((x) => x !== heroId)])));
  if (Array.isArray(p.prisonGuards)) p.prisonGuards = p.prisonGuards.map((x) => (x === heroId ? null : x));
  if (game && game.persist) game.persist();
  return { ok: true, items };
}
// ------------------------------------------------------------------ HERO COPIES (user 2026-10-28: "ได้ตัวซ้ำเป็นอีกตัวจริง ... แม้จะมีตัวซ้ำได้
// แต่จะไม่ให้ลงในทัพเดียวกัน"). p.heroes[id] = the copy in use (the army, battles, the hero page); p.heroCopies[id] = the spare copies.
// A copy = its own level / EXP / AP / SK / stat points / rolled traits (COPY_KEYS); gear and pet stay on the hero (they do not swap).
// One copy per hero in the army is automatic (the army holds hero ids); switchHeroCopy swaps a spare in.
export const COPY_KEYS = ['level', 'exp', 'ap', 'sk', 'alloc', 'mtwTraits', 'mtwAlloc'];
const copyOf = (h) => { const c = {}; for (const k of COPY_KEYS) if (h[k] !== undefined) c[k] = JSON.parse(JSON.stringify(h[k])); return c; };
function fixCopy(c) {
  const h = fixHero(Object.assign(blankHero(), c || {}));
  const out = copyOf(h);
  out.uid = c && typeof c.uid === 'string' ? c.uid : newCopyUid();
  if (!out.mtwTraits) out.mtwTraits = rollTraits();
  return out;
}
let copySeq = 0;
const newCopyUid = () => `cp-${Date.now().toString(36)}-${(copySeq++).toString(36)}`;
/** Spare copies of a hero (not the one in use). */
export function heroCopies(p, id) { return (p && p.heroCopies && Array.isArray(p.heroCopies[id])) ? p.heroCopies[id] : []; }
/** How many copies of a hero this adventurer owns (the original + its own-general copies id~N; 0 = not owned). */
export function heroCopyCount(p, id) {
  const base = baseHeroId(id);
  return (heroUnlocked(p, base) ? 1 : 0) + ((p && p.unlockedHeroes) || []).filter((x) => isCopyId(x) && baseHeroId(x) === base && heroUnlocked(p, x)).length;
}
/** cap_dianwei5 (Turban Dian Wei) was removed (user 2026-11-01): an owned one becomes Dian Wei - his level / traits / gear move over;
 *  owning Dian Wei already = a copy (dianwei~N). Every list that names him follows. */
function replaceRemovedHeroes(p) {
  if (!Array.isArray(p.unlockedHeroes)) return;
  for (const [old, to] of Object.entries(REMOVED_HEROES)) {
    if (!p.unlockedHeroes.includes(old) && !(p.heroes && p.heroes[old])) continue;
    const nid = p.unlockedHeroes.includes(to) ? nextCopyId(p, to) : to;
    registerCopy(nid);
    p.unlockedHeroes = [...new Set(p.unlockedHeroes.map((x) => (x === old ? nid : x)))];
    if (p.heroes && p.heroes[old]) { p.heroes[nid] = p.heroes[old]; delete p.heroes[old]; }
    const sw = (a) => (Array.isArray(a) ? a.map((x) => (x === old ? nid : x)) : a);
    if (p.army) for (const k of ['back', 'mid', 'front']) p.army[k] = sw(p.army[k]);
    if (p.armySeats) for (const k of ['back', 'mid', 'front']) p.armySeats[k] = sw(p.armySeats[k]);
    for (const k of ['campHeroes', 'pvpTeam', 'wbTeam', 'prisonGuards', 'dismissedHeroes']) p[k] = sw(p[k]);
    if (p.heroId === old) p.heroId = nid;
  }
}
/** OLD saves: spare copies (p.heroCopies, the "ตัวที่ 1 / 2" switch) become generals of their own (id~N), once. */
function migrateCopies(p) {
  registerProfileCopies(p);
  const C = p.heroCopies;
  if (!C || typeof C !== 'object') return;
  if (!Array.isArray(p.unlockedHeroes)) p.unlockedHeroes = [];
  if (!p.heroes || typeof p.heroes !== 'object') p.heroes = {};
  for (const id in C) for (const c of Array.isArray(C[id]) ? C[id] : []) {
    if (!HEROES[id] || !c) continue;
    const nid = nextCopyId(p, id); registerCopy(nid);
    const h = blankHero(); for (const k of COPY_KEYS) if (c[k] !== undefined) h[k] = JSON.parse(JSON.stringify(c[k]));
    p.heroes[nid] = h; p.unlockedHeroes.push(nid);
  }
  delete p.heroCopies;
}
/** Get a hero: the first one is a normal grant; owning it already = one more real copy (own level 1, own rolled traits). */
/** Traits for a NEW copy of hero id that differ from every copy already owned (user 2026-10-31: "แต่ละตัวจะสุ่ม trait ติดตัวที่ไม่เหมือนกัน"):
 *  re-roll until the background + personality set is not one the player already has for that hero (gives up after 40 tries). */
function traitKey(t) { return t ? [t.background, ...[...(t.personality || [])].sort()].join('|') : ''; }
function freshTraits(p, id) {
  const have = new Set([id, ...((p && p.unlockedHeroes) || []).filter((x) => baseHeroId(x) === id)].map((x) => traitKey(p.heroes && p.heroes[x] && p.heroes[x].mtwTraits)));
  let t = rollTraits();
  for (let i = 0; i < 40 && have.has(traitKey(t)); i++) t = rollTraits();
  return t;
}
export function grantCopy(p, id) {
  if (!p || !HEROES[id] || isJobHero(id)) return { ok: false };
  if (!heroUnlocked(p, id) || !(p.unlockedHeroes || []).includes(id) || heroLoaned(p, id)) {   // a lent hero: this copy makes him the player's own (no spare)
    const r = grantHero(p, id);
    if (r.ok) return Object.assign(r, { copy: false, count: heroCopyCount(p, id) });
  }
  // a copy = a NEW GENERAL of its own (user 2026-11-01: "ต้องเป็นตัวใหม่ แถวใหม่เลย"): id~N, level 1, own rolled traits
  const nid = nextCopyId(p, id); registerCopy(nid);
  if (!Array.isArray(p.unlockedHeroes)) p.unlockedHeroes = [];
  const h = heroData(p, nid); h.mtwTraits = freshTraits(p, id);
  p.unlockedHeroes.push(nid);
  return { ok: true, copy: true, id: nid, count: heroCopyCount(p, id) };
}
/** Put spare copy #i of hero id in use (the one in use becomes a spare). Gear / pet stay on the hero. */
export function switchHeroCopy(p, id, i) {
  const list = heroCopies(p, id), c = list[i];
  if (!c) return false;
  const h = heroData(p, id), cur = copyOf(h);
  cur.uid = h.copyUid || newCopyUid();
  for (const k of COPY_KEYS) { if (c[k] !== undefined) h[k] = JSON.parse(JSON.stringify(c[k])); else delete h[k]; }
  h.copyUid = c.uid;
  list[i] = cur;
  return true;
}
/** New heroes waiting to be seen on the army page: [{id, from}] (the camp MyTeam button shows a "!"). */
export function noteNewHeroes(p, ids, from) { if (!p) return; if (!Array.isArray(p.newHeroes)) p.newHeroes = []; for (const id of ids) p.newHeroes.push({ id, from: String(from || '') }); }
export function newHeroCount(p) { return p && Array.isArray(p.newHeroes) ? p.newHeroes.length : 0; }
export function clearNewHeroes(p) { if (p) p.newHeroes = []; }

export function heroData(p, heroId) {
  if (!p.heroes || typeof p.heroes !== 'object') p.heroes = {};
  return p.heroes[heroId] || (p.heroes[heroId] = blankHero());
}
/** {level, into, need, frac, max} of a hero entry. */
export function heroExpProgress(h) {
  const level = (h && h.level) || 1;
  if (level >= HERO_MAX_LEVEL) return { level, into: 0, need: 0, frac: 1, max: true };
  const need = heroExpToNext(level), into = (h && h.exp) || 0;
  return { level, into, need, frac: Math.max(0, Math.min(1, into / need)), max: false };
}
/** Add EXP to a hero: levels up (+2 AP, +1 SK each).
 *  -> {heroId, gained, oldLevel, newLevel, levels, ap, sk, oldExp, newExp, oldFrac, newFrac} */
export function addHeroExp(p, heroId, n) {
  const h = heroData(p, heroId);
  const out = { heroId, gained: 0, oldLevel: h.level, newLevel: h.level, levels: 0, ap: 0, sk: 0, oldExp: h.exp, newExp: h.exp, oldFrac: heroExpProgress(h).frac, newFrac: 0 };
  let left = Math.max(0, Math.floor(+n || 0));
  while (left > 0 && h.level < HERO_MAX_LEVEL) {
    const need = heroExpToNext(h.level) - h.exp;
    if (left >= need) {
      left -= need; out.gained += need; h.level++; h.exp = 0; h.ap += AP_PER_LEVEL; h.sk += SK_PER_LEVEL;
      out.levels++; out.ap += AP_PER_LEVEL; out.sk += SK_PER_LEVEL;
    } else { h.exp += left; out.gained += left; left = 0; }
  }
  if (h.level >= HERO_MAX_LEVEL) h.exp = 0;
  out.newLevel = h.level; out.newExp = h.exp; out.newFrac = heroExpProgress(h).frac;
  return out;
}
/** Spend AP: delta {str, agi, int, luk} (all >= 0, total <= ap). Returns true when applied. */
export function spendAP(p, heroId, delta = {}) {
  const h = heroData(p, heroId);
  let tot = 0;
  for (const k of PRIMARIES) { const v = Math.floor(+delta[k] || 0); if (v < 0) return false; tot += v; }
  if (tot <= 0 || tot > h.ap) return false;
  for (const k of PRIMARIES) h.alloc[k] += Math.floor(+delta[k] || 0);
  h.ap -= tot;
  return true;
}
/** Refund all spent AP of a hero (AP Reset Scroll). Returns the refunded amount. */
export function resetAP(p, heroId) {
  const h = heroData(p, heroId);
  const n = PRIMARIES.reduce((a, k) => a + h.alloc[k], 0);
  for (const k of PRIMARIES) h.alloc[k] = 0;
  h.ap += n;
  return n;
}
/** Equipment instances a hero wears (resolved from the inventory), in slot order. */
export function equippedItems(p, heroId) {
  const h = p && p.heroes && p.heroes[heroId];
  if (!h) return [];
  const eq = (p.inventory && p.inventory.equipment) || [];
  const out = [];
  for (const k of EQUIP_SLOTS) { const u = h.equip[k]; const it = u ? eq.find((e) => e.uid === u) : null; if (it) { syncGearStats(it); out.push(it); } }   // syncGearStats: Items tab fixed-stat override (no-op otherwise)
  return out;
}
/** Run build of one of the profile's heroes: {heroId, level, alloc, items, pet} (stats.js computeStats input). */
export function heroBuild(p, heroId) {
  if (!p) return guestBuild(heroId);
  const h = heroData(p, heroId);
  return Object.assign({
    heroId, level: h.level, alloc: Object.assign({}, h.alloc),
    // Blacksmith: +N upgrade level and random options travel with the piece (stats.js itemStats / computeStats().forge)
    // V10.1: a piece the hero may not wear (class / level) never reaches the stat sheet (inventory.enforceGearRules
    // takes such pieces off on load; this is the safety net for runs / Training / Bot Battle builds)
    items: equippedItems(p, heroId).filter((it) => canEquip(it, (HEROES[heroId] || {}).class || null, h.level || 1).ok).map((it) => Object.assign({ base: it.base, slot: it.slot, rarity: it.rarity, stats: Object.assign({}, it.stats) },
      it.plus > 0 ? { plus: it.plus } : null, Array.isArray(it.opts) && it.opts.length ? { opts: it.opts.map((o) => (o ? { k: o.k, v: o.v } : null)) } : null)).concat(huntItems(p, heroId)),   // + the worn hunt gear (game/hunt_equip.js)
    pet: h.pet || null,
    traits: buildTraits(p, heroId),   // Status traits Sk221-270 (user 2026-11-01): server-cleaned builds (PvP / World Boss) keep them (game/stats.js)
    ...(premiumMainBonus(p) ? { premiumMain: premiumMainBonus(p) } : null),   // Jinli's buff for server-cleaned builds (World Boss: they lose .mtw, game/stats.js counts this instead); absent in the PvP upload (withoutPremium)
    mtw: safeSheet(p, heroId),   // fix 2026-10-25 (user: "ค่าพลังยังใช้ไม่ได้จริงหรอในการต่อสู้"): the hero page numbers fight too (stats.js)
  }, skillLvMap(p, heroId) ? { skillLv: skillLvMap(p, heroId) } : null,   // skill upgrades (data/skills.js, flag-gated in Player)
    equippedSkin(p, heroId) ? { skin: equippedSkin(p, heroId) } : null);   // COSTUMES: the worn costume travels with the build (rooms, PvP: game/player.js withSkin)
}
function buildTraits(p, heroId) {   // -> the hero's Status trait ids (Sk221-270) or []
  try { const t = heroTraits(p, heroId); return t ? [t.background, ...(t.personality || [])].filter(isStatusTrait) : []; } catch (e) { return []; }
}
function safeSheet(p, heroId) {   // -> the hero page sheet WITH gear (= what hits, battleSheet) + .bare (no gear) + .base (the bare DB row) for stats.js
  try {
    const bare = sheetStats(p, heroId), no = sheetRow(heroId); if (!bare || !no) return null;
    return Object.assign({}, battleSheet(p, heroId, null, { noPet: true }), { bare, base: mtwSheet({ no, background: null, personality: [], noSkills: !!DB_ROW[heroId] }) });
  } catch (e) { return null; }
}
/** ONE NUMBER (user 2026-10-25: "ค่าพลังที่แสดงในค่ารอง คือท่าที่ใส่ไอเทมทั้งหมด รวมทุกสกิลติดตัวแล้ว ต้องตรงกับการไปตีหุ่นฟาง"): the hero page
 *  combat stats = the sheet (DB row + traits + spent points) x what the equipped gear adds (its ATK / M.ATK / DEF / M.DEF / HP over the
 *  bare level-1 values). The battle uses exactly these numbers (game/stats.js sheetPower = this Damage / M.Dmg, no level multiplier). */
export function battleSheet(p, heroId, pend = null, opt = null) {
  const s0 = sheetStats(p, heroId, pend);
  if (!s0) return s0;
  const s = withPetSheet(cutFractions(s0), p, heroId, opt);
  const items = equippedItems(p, heroId).filter((it) => canEquip(it, (HEROES[heroId] || {}).class || null, heroData(p, heroId).level || 1).ok)
    .map((it) => Object.assign({ base: it.base, slot: it.slot, rarity: it.rarity, stats: Object.assign({}, it.stats) }, it.plus > 0 ? { plus: it.plus } : null))
    .concat(huntItems(p, heroId).map((it) => { const c = Object.assign({}, it); delete c.opts; return c; })).map((it) => Object.assign(it, { sheetStats: {} }));   // this ratio is gear stats only: a piece's own hero page stats are in s0 / withOptionSheet (they were counted twice, user 2026-11-04)   // + the worn hunt gear and its set bonus (game/hunt_equip.js); options: withOptionSheet
  if (!items.length) return s;
  // GEAR = ITS OWN NUMBER, 1:1 (fix 2026-11-06, user: "มันบัคอะไร ใส่ธนูอันเดียวดาเมจพุ่งกระจาย" then "ธนูมันบวก atk ได้ไง มันต้อง บวก damage"):
  // a piece's Damage / M.Dmg / Armor / M.Def / MaxHP (item keys atk / matk / def / mdef / hp, forged +N included) add exactly that number
  // to the hero page sheet. (It used to multiply the whole sheet by its ratio over the bare Lv 1 numbers: a basic bow was +52 %.)
  const G = { atk: 0, matk: 0, def: 0, mdef: 0, hp: 0 };
  for (const it of items) { const st = itemStats(it); for (const k in G) G[k] += +st[k] || 0; }
  const out = Object.assign({}, s);
  // '%' passives (Hunt Book buffs, Balance Editor item effects {type: 'pct'}): + that % of the final number - by design ("+% of that final stat")
  const PC = { atk: 0, matk: 0, def: 0, mdef: 0, hp: 0 };
  for (const it of items) { const ef = it.effects || (it.base && EQUIPMENT[it.base] && EQUIPMENT[it.base].effects); if (Array.isArray(ef)) for (const e of ef) if (e && e.type === 'pct' && e.stat in PC) PC[e.stat] += +e.v || 0; }
  for (const [key, k] of [['Damage', 'atk'], ['M.Dmg', 'matk'], ['Armor', 'def'], ['M.Def', 'mdef'], ['MaxHP', 'hp']]) out[key] = ((s0[key] || 0) + G[k]) * (1 + PC[k] / 100);
  return withPetSheet(withOptionSheet(cutFractions(out), p, heroId), p, heroId, opt);
}
/** The worn classic pieces' Blacksmith random options (data/items.js optionBonus): {base, sheet, aspd, race}. Main stats (base) count
 *  inside the sheet like spent points (mtw/hero_sheet.js sheetStats); the rest is added here / in game/stats.js computeStats. */
export function wornOptionBonus(p, heroId) {
  try {
    const h = p && p.heroes && p.heroes[heroId];
    if (!h) return optionBonus([]);
    return optionBonus(equippedItems(p, heroId).filter((it) => (it.opts || itemSheetList(it).length) && canEquip(it, (HEROES[heroId] || {}).class || null, h.level || 1).ok).concat(huntItems(p, heroId)));   // + the worn hunt copies' options
  } catch (e) { return optionBonus([]); }
}
/** RANDOM OPTIONS (2026-11-01): slot 2 / 3 combat stats (MaxHP, Damage, M.Dmg, Armor, M.Def, Hit, Flee, Critical, Lucky, Block,
 *  Counter, Speed) added FLAT on the hero page after gear (game/stats.js computeStats adds the same numbers in battle); ASPD = seconds
 *  faster on the basic attack (out.aspdFaster, the page ASPD number itself is unchanged - game/player.js takes the seconds off). */
function withOptionSheet(s, p, heroId) {
  const OB = wornOptionBonus(p, heroId);
  if (!Object.keys(OB.sheet).length && !OB.aspd && !OB.race.monster && !OB.race.boss && !OB.race.human) return s;
  const out = Object.assign({}, s);
  for (const k in OB.sheet) out[k] = (out[k] || 0) + OB.sheet[k];
  if (out.Lucky > 100) out.Lucky = 100;   // mtw/stats.js CAPS
  out.aspdFaster = OB.aspd;
  out._opt = Object.assign({}, OB.sheet, OB.aspd ? { ASPD: OB.aspd } : null);   // what the options added (hero page marks)
  out._optRace = Object.assign({}, OB.race);
  return out;
}
/** PET (fix 2026-11-01): the worn pet's combat stats (data/pets.js petSheetBonus .sheet: MaxHP / Damage / Armor ... / Lucky) added flat
 *  on the hero page, AFTER gear - game/stats.js computeStats adds exactly these numbers in battle. opt.noPet: without them (profile
 *  .heroBuild .mtw, so the battle does not count the pet twice). */
function withPetSheet(s, p, heroId, opt) {
  if (opt && opt.noPet) return s;
  const pet = petWorn(p, heroId);
  if (!pet) return s;
  const P = petSheetBonus(pet.stats).sheet, out = Object.assign({}, s);
  for (const k in P) out[k] = (out[k] || 0) + P[k];
  if (out.Lucky > 100) out.Lucky = 100;   // mtw/stats.js CAPS
  out._pet = Object.assign({}, P);   // what the pet added (hero page "+pet" marks)
  return cutFractions(out);
}
/** Whole numbers, the fraction cut off (user 2026-10-25: "ทุกอย่างไม่ต้องมีเศษ ยกเว้น aspd spell"): page = battle. */
function cutFractions(s) {
  const o = Object.assign({}, s);
  for (const k in o) if (typeof o[k] === 'number' && k !== 'ASPD' && k !== 'Spell' && k !== 'aspdFaster') o[k] = Math.floor(o[k] + 1e-6);   // aspdFaster: option seconds
  return o;
}
/** Guests / CPU allies / quick-start heroes: level 1, no gear, no pet. */
export function guestBuild(heroId) { return { heroId, level: 1, alloc: { str: 0, agi: 0, int: 0, luk: 0 }, items: [], pet: null }; }
/** Full stat sheet of a profile hero (stats.js). */
export function heroStats(p, heroId) { return computeStats(heroId, heroBuild(p, heroId)); }
/** Summon slots of the profile's hero: ONLY "+1 Summon" items (pets) - user 2026-10-20: LDS is separate (party slots). */
export function summonSlots(p, heroId) {
  try {
    const s = heroStats(p, heroId), cap = Number.isFinite(+STAT_RULES.maxSummons) ? +STAT_RULES.maxSummons : 99;
    return Math.max(0, Math.min(cap, s.summons != null ? s.summons : 0));
  } catch (e) { return 0; }
}
/** LOADOUTS party cap (user 2026-10-20: "ตัวที่ 4 ถึง 8 ต้องใช้ค่า LDS"): config partyBase() (3, the adventurer included) +
 *  one column per whole LDS point of the adventurer's hero (user 2026-10-20: LDS only - "+1 Summon" items give summon slots),
 *  capped at MAX_PARTY. -> {cap, base, extra, lds (raw, 2 decimals shown in the lock), max}. No profile: base only. */
export function partySlots(p, heroId) {
  // MYTEAM army (user 2026-10-24: "ลงได้ 9 หรือมากสุด 15 ตัว"): 9 open seats (3 per army) + one seat per "+1 Summon" of the
  // adventurer's hero (its items / pet: summonSlots), max 15. LDS no longer opens party slots; the old summon allies are off.
  const base = partyBase();
  if (!p || !heroId) return { cap: base, base, extra: 0, lds: 0, max: MAX_PARTY };
  const extra = Math.max(0, Math.min(MAX_PARTY - base, summonSlots(p, heroId)));
  return { cap: Math.max(1, Math.min(MAX_PARTY, base + extra)), base, extra, lds: 0, max: MAX_PARTY };
}
/** "+1 Summon" seats of the army page (0..6) for the adventurer's hero. */
export function armySummons(p) { return p && p.heroId ? partySlots(p, p.heroId).extra : 0; }
/** The army seats open now (game/army_seats.js, user 2026-10-31: the player picks which seat each Summon point unlocks):
 *  profile.armyUnlocked (picked seats, oldest first; absent = never chosen -> the old fixed order) cut to armySummons. */
export function armyOpenSeats(p) { return openSeats(armySummons(p), p && Array.isArray(p.armyUnlocked) ? p.armyUnlocked : null); }

// ------------------------------------------------------------------ V5.1 next-adventure boosts
/** p.nextRun = {might, guard, swift, luck, wisdom, phoenix, coin, return, lantern: 0|1} (queued by consumables). */
export const BOOST_IDS = ['might', 'guard', 'swift', 'luck', 'wisdom', 'phoenix', 'coin', 'return', 'lantern'];
/** Items tab 'buff' effects queued for the next adventures: [{stat, v (flat), pct (%), runs left}] (max 8). */
export const BUFF_STATS = ['hp', 'atk', 'matk', 'def', 'mdef', 'spd', 'aspd', 'lucky', 'str', 'agi', 'int', 'luk', 'crit'];
export function fixNextBuffs(list) {
  const out = [];
  for (const b of Array.isArray(list) ? list : []) {
    if (!b || !BUFF_STATS.includes(b.stat)) continue;
    const runs = Math.max(0, Math.min(10, Math.floor(+b.runs || 0)));
    if (!runs) continue;
    out.push({ stat: b.stat, v: Number.isFinite(+b.v) ? +b.v : 0, pct: Number.isFinite(+b.pct) ? +b.pct : 0, runs });
  }
  return out.slice(0, 8);
}
function fixNextRun(nr) {
  const out = {};
  if (nr && typeof nr === 'object') for (const k of BOOST_IDS) if (+nr[k] > 0) out[k] = Math.min(3, Math.floor(+nr[k]));
  return out;
}
/**
 * Move the adventurer's queued boosts onto a freshly started run (once per run; main.js calls it right after stampRun on
 * every scene change). run.boosts = {id: n}; the profile slot's build gets a pseudo item 'elixir' with the stat bonus
 * (Might +15 % ATK/M.ATK, Guard +20 % DEF/M.DEF +10 % HP, Swift +12 % SPD / 8 % ASPD, Luck +10 LUCKY), so stats.js
 * computeStats picks it up. Phoenix (revive once), Wisdom (+50 % EXP), Lucky Coin (+50 % Gold), Return Stone, Lantern
 * (+25 % BP XP) are read later (main.js phoenix hook, awardRun). Returns run.boosts.
 */
export function applyRunBoosts(game, run) {
  if (!run || run._boostsDone) return run && run.boosts;
  const p = run.profileId ? getProfile(game, run.profileId) : null;
  const owner = (run.players || []).find((sl) => sl.profile);
  if (!p || !owner || !owner.build) return run.boosts;
  run._boostsDone = true;
  const q = fixNextRun(p.nextRun), bf = fixNextBuffs(p.nextBuffs);
  if (!Object.keys(q).length && !bf.length) return (run.boosts = run.boosts || {});
  run.boosts = Object.assign({}, run.boosts || {}, q);
  p.nextRun = {};
  if (bf.length) { const left = bf.map((b) => Object.assign({}, b, { runs: b.runs - 1 })).filter((b) => b.runs > 0); if (left.length) p.nextBuffs = left; else delete p.nextBuffs; run.buffs = bf; }
  try {
    const s = computeStats(owner.heroId, owner.build), st = {};
    const add = (k, v) => { if (v) st[k] = (st[k] || 0) + v; };
    if (q.might) { add('atk', Math.max(4, Math.round(s.atk * 0.15))); add('matk', Math.max(4, Math.round(s.matk * 0.15))); }
    if (q.guard) { add('def', Math.max(2, Math.round(s.def * 0.2))); add('mdef', Math.max(2, Math.round(s.mdef * 0.2))); add('hp', Math.max(10, Math.round(s.hp * 0.1))); }
    if (q.swift) { add('spd', Math.max(8, Math.round(s.spd * 0.12))); add('aspd', -Math.round(s.aspd * 0.08 * 1000) / 1000); }
    if (q.luck) add('lucky', 10);
    for (const b of bf) {   // Items tab buffs: flat v + pct % of the hero's current stat (aspd: seconds faster)
      if (b.stat === 'aspd') add('aspd', -Math.abs(b.v || 0) - (b.pct ? Math.round(s.aspd * b.pct / 100 * 1000) / 1000 : 0));
      else add(b.stat, (b.v || 0) + (b.pct && Number.isFinite(+s[b.stat]) ? Math.round(+s[b.stat] * b.pct / 100 * 1000) / 1000 : 0));
    }
    if (Object.keys(st).length) {
      owner.build = Object.assign({}, owner.build, { items: (owner.build.items || []).concat([{ base: 'elixir', slot: 'boost', rarity: 'common', stats: st }]) });
      run.boostStats = st;
    }
  } catch (e) { /* stats unavailable: effects that need the build are skipped */ }
  if (game && game.persist) game.persist();
  return run.boosts;
}

// ------------------------------------------------------------------ stamina (GDD_V3 §5)
/** Headless tools / ?stamina=inf never get blocked by stamina (a numeric ?stamina=N turns the bypass off). */
export function staminaBypass(game) {
  const P = (game && game.params) || {};
  if (P.stamina === 'inf') return true;
  return !!globalThis.__HEADLESS__ && !(P.stamina != null && P.stamina !== '' && Number.isFinite(+P.stamina));
}
/** Regenerate +1 per real hour since `last` (never above max via regen). Returns the stamina object. */
export function tickStamina(p, now = Date.now()) {
  const s = p.stamina || (p.stamina = { cur: STAMINA_MAX, max: STAMINA_MAX, last: now });
  if (s.cur >= s.max) { s.last = now; return s; }
  if (now < s.last) s.last = now;
  const n = Math.floor((now - s.last) / STAMINA_MS);
  if (n > 0) { s.cur = Math.min(s.max, s.cur + n); s.last = s.cur >= s.max ? now : s.last + n * STAMINA_MS; }
  return s;
}
/** ms until the next regenerated point (0 when full). */
export function staminaNextMs(p, now = Date.now()) {
  const s = tickStamina(p, now);
  return s.cur >= s.max ? 0 : Math.max(0, s.last + STAMINA_MS - now);
}
export function canAdventure(game, p) { return !p || staminaBypass(game) || tickStamina(p).cur >= 1; }
/** Pay 1 stamina for an adventure (bypass: free when empty). */
export function spendStamina(game, p) {
  if (!p) return true;
  const s = tickStamina(p);
  if (s.cur < 1) return staminaBypass(game);
  if (s.cur >= s.max) s.last = Date.now();
  s.cur -= 1;
  if (game && game.persist) game.persist();
  return true;
}
/** Potions: may overfill up to 99. Returns the new value. */
export function addStamina(p, n) {
  const s = tickStamina(p);
  s.cur = Math.max(0, Math.min(STAMINA_CAP, s.cur + Math.floor(+n || 0)));
  return s.cur;
}
export function fmtCountdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
