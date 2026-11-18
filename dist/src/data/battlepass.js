// V5.1 BATTLE PASS — Season 1 (100 levels, FREE + PREMIUM track). Pure data + profile helpers (Node-safe).
// Profile state (profile.bp, migrated by profile.fixV3 -> fixBp): {season, xp, premium, free:[levels claimed],
// prem:[levels claimed], day:'YYYY-MM-DD' of the last daily first-win bonus}. Level = 1 + floor(xp / 1000) (max 100),
// so Lv 1 rewards are claimable right away (Premium Lv 1 = the hero Liu Bei, claimable right after buying Premium).
// BP XP: profile.awardRun -> computeRunBpXp (rooms won, bosses, victory x difficulty, daily first win, Camp Lantern),
// BP XP Tickets (inventory.useItem 'bpxp'). Claiming + buying Premium (1 Star Token): game/inventory.js
// (claimBpReward / claimAllBp / buyBpPremium). Screen: scenes/battlepass.js (hub button "Battle Pass", key V).
// Reward entry kinds: {id, n} item / gold_coin / star_token | {hero} unlock | {theme} camp theme | {gear: base | 'class'}
// Mythic equipment ('class' = the Mythic weapon of your main hero's class) | {pet} one pet copy.
import { itemDef, itemName, EQUIPMENT, GOLD_ID, STAR_ID, CLASS_MYTHIC_WEAPON, MYTHIC_DROPS, isMythicContent } from './items.js';

// Seasons (2026-10-20, user): a season lasts `days` local days from `start` (season `id` begins that day, the next one
// `days` later, and so on: id + 1, id + 2 ...). When a season ends the pass rolls over by itself: bpOf() sees the new
// season number and resets the profile's pass (XP, claims, daily bonus AND Premium - Premium is bought per season).
// days 0 = the season never ends. The Balance Editor (editor.html, Battle Pass tab) moves start / id / days through
// balance_overrides.json `battlepass` (data/overrides.js applyBattlepass); "Start new season now" = id + 1 from today.
export const BP_SEASON = { id: 1, name: 'Season 1', title: 'Frost & Fireworks', levels: 100, xpPerLevel: 1000, premiumPrice: 1, days: 30, start: '2026-10-20' };
export const BP_MAX = BP_SEASON.levels;
/** XP per pass level (a live binding: the Balance Editor may change it, setBpXpPerLevel). */
export let BP_XP_PER_LEVEL = BP_SEASON.xpPerLevel;
export function setBpXpPerLevel(n) { if (Number.isInteger(n) && n > 0) { BP_XP_PER_LEVEL = n; BP_SEASON.xpPerLevel = n; } }
/** BP XP per WON room by type, + victory, x difficulty; defeat keeps the room XP. A normal winning run (~15 rooms,
 *  3 bosses) is ~1,150-1,250 XP = 1.2 levels; +200 for the first winning run of the day. */
export const BP_XP = {
  room: { battle: 45, survive: 45, flag: 45, altar: 45, elite: 70, boss: 120, treasure: 25, rest: 15, event: 25 },
  victory: 250, diffMul: { normal: 1, hard: 1.25, extreme: 1.5 }, daily: 200, lantern: 0.25,
};
/** Hero unlocked by Premium Lv 1 and the camp theme of Premium Lv 10 (hero heroes.js `unlock: 'battlepass'`). */
export const BP_HERO = 'liubei';
export const BP_THEME = 'christmas';
export const BP_HERO_HINT = 'Battle Pass — Premium Lv 1';
export const BP_THEME_HINT = 'Battle Pass — Premium Lv 10';

// ------------------------------------------------------------------ reward table
const ELIXIRS = ['elixir_might', 'elixir_guard', 'elixir_swift', 'elixir_luck', 'elixir_wisdom'];
const SNACKS = ['rice_ball', 'dumpling', 'cake_slice', 'hot_cocoa', 'apple_pie', 'tea_cup', 'candy_cane', 'gingerbread', 'moon_cake', 'honey_jar'];
const it = (id, n = 1) => ({ id, n });
/** FREE track reward of level L (1..100). */
function freeReward(L) {
  const k = L % 10, c = Math.floor((L - 1) / 10);
  const special = {
    10: [it('silver_box'), it('key_silver')], 20: [it('exp_scroll_large', 2)], 30: [it('pet_food_bowl', 3)], 40: [it('gem_pouch')],
    50: [it(STAR_ID, 1), it('golden_box')], 60: [it('silver_box'), it('key_silver')], 70: [it('bp_xp_ticket', 2)], 80: [it('phoenix_feather')],
    90: [it(GOLD_ID, 3000)], 100: [it('mythic_box'), it('key_gold'), it(STAR_ID, 1)],
    15: [it('present_box')], 35: [it('snow_globe')], 55: [it('pet_egg')], 75: [it('hero_candy')], 95: [it('silver_box'), it('key_silver')],
  };
  if (special[L]) return special[L];
  switch (k) {
    case 1: return [it(GOLD_ID, 200 + 50 * c)];
    case 2: return [it('stamina_potion', c >= 5 ? 2 : 1)];
    case 3: return [it(c >= 5 ? 'exp_scroll' : 'exp_scroll_small', 3)];
    case 4: return c % 2 ? [it('material_crate'), it('key_bronze')] : [it('key_bronze', 1), it('wooden_box')];
    case 5: return [it('wooden_box', 2)];
    case 6: return [it('star_shard', 2)];
    case 7: return [it(SNACKS[c % SNACKS.length], 3)];
    case 8: return [it('feather_bundle')];
    case 9: return [it(ELIXIRS[c % ELIXIRS.length])];
    default: return [it(GOLD_ID, 500)];
  }
}
/** PREMIUM track reward of level L (1..100). */
function premiumReward(L) {
  const k = L % 10, c = Math.floor((L - 1) / 10);
  const special = {
    1: [{ hero: BP_HERO }], 10: [{ theme: BP_THEME }, it('candy_cane', 5)],
    20: [it(STAR_ID, 1), it('exp_tome')], 25: [{ gear: 'star_cape' }], 30: [it('mythic_box'), it('key_gold')], 40: [it(STAR_ID, 2), it('present_box', 2)],
    45: [it('skill_book')], 50: [{ gear: 'prism_heart' }, it('golden_box')], 60: [it('mythic_box'), it('key_gold')], 65: [{ pet: 'kumo' }],
    70: [it('phoenix_feather', 2), it('hero_candy')], 75: [{ gear: 'phoenix_amulet' }], 80: [it(STAR_ID, 2), it('bp_xp_ticket_gold')],
    85: [{ pet: 'taro' }], 90: [it('mythic_box'), it('key_gold')], 95: [it('golden_ticket')], 100: [it('mythic_box'), it('key_gold')],
    35: [it('firework', 3), it('pet_egg')], 15: [it('snow_globe', 2), it('gingerbread', 3)], 55: [it('pet_egg'), it('pet_food_bowl', 2)],
  };
  if (special[L]) return special[L];
  switch (k) {
    case 1: return [it(GOLD_ID, 600 + 100 * c)];
    case 2: return [it(c >= 5 ? 'mega_stamina_potion' : 'grand_stamina_potion')];
    case 3: return [it(c >= 5 ? 'exp_tome' : 'exp_scroll_large')];
    case 4: return [it('silver_box'), it('key_silver')];
    case 5: return [it('star_shard', 5)];
    case 6: return [it(ELIXIRS[c % ELIXIRS.length], 2)];
    case 7: return [it(c % 2 ? 'snow_globe' : 'present_box')];
    case 8: return L === 18 || L === 38 || L === 58 || L === 78 || L === 98 ? [it('pet_egg')] : [it('pet_food_bowl', 2)];
    case 9: return L === 29 || L === 59 || L === 89 ? [it('key_gold'), it('gold_chest_small')] : [it(c % 2 ? 'sk_scroll' : 'golden_box')];
    default: return [it('gold_chest_small')];
  }
}
/** V11 (user): Mythic is off -> a reward list without Mythic content: Mythic gear and Mythic Boxes become Legendary
 *  Equipment Boxes (1 guaranteed blue Lv 10 piece), Gold Keys are dropped (a list left empty gets a Golden Treasure Box). */
export function noMythicRewards(list) {
  if (!list.length) return [];   // an edited empty cell stays empty (Balance Editor)
  const out = [];
  let boxes = 0;
  for (const r of list) {
    const myGear = !!r.gear && (r.gear === 'class' || isMythicContent(r.gear));
    if (myGear || r.id === 'mythic_box') boxes += myGear ? 1 : r.n || 1;
    else if (!(r.id && isMythicContent(r.id))) out.push(r);
  }
  // (2026-11-06 user: "ลบ กล่อง Legendary ทิ้ง" - Mythic rewards no longer turn into Legendary Equipment Boxes)
  return out.length ? out : [it('golden_box')];
}
/** BP_TRACK_FULL[L] = the season's design (with Mythic); BP_TRACK[L] = what is live: {free, premium} for L = 1..100. */
const BP_TRACK_FULL = [null];
for (let L = 1; L <= BP_MAX; L++) BP_TRACK_FULL.push({ free: freeReward(L), premium: premiumReward(L) });
export const BP_TRACK = BP_TRACK_FULL.map((r) => r && (MYTHIC_DROPS ? r : { free: noMythicRewards(r.free), premium: noMythicRewards(r.premium) }));
/** Levels whose premium reward is a headline (bigger frame + label in the UI). */
export const BP_HIGHLIGHTS = MYTHIC_DROPS ? { 1: 'NEW HERO', 10: 'CAMP THEME', 25: 'MYTHIC', 50: 'MYTHIC', 75: 'MYTHIC', 100: 'MYTHIC WEAPON' }
  : { 1: 'NEW HERO', 10: 'CAMP THEME', 25: 'LEGENDARY', 50: 'LEGENDARY', 75: 'LEGENDARY', 100: 'GRAND PRIZE' };

export function bpRewards(level, track) {
  const r = BP_TRACK_FULL[level];
  if (!r) return [];
  const list = track === 'premium' ? r.premium : r.free;
  return MYTHIC_DROPS ? list : noMythicRewards(list);   // live switch (tests flip it with items.setMythicEnabled)
}
/** Display name of one reward entry (UI is English). */
export function rewardName(r, heroName = null) {
  if (!r) return '';
  if (r.hero) return `Hero: ${heroName || 'Liu Bei'}`;
  if (r.theme) return 'Sakura Christmas theme';
  if (r.gear) return r.gear === 'class' ? 'Mythic weapon (your class)' : EQUIPMENT[r.gear] && EQUIPMENT[r.gear].mythic ? `${itemName(r.gear)} (Mythic)` : itemName(r.gear);
  if (r.pet) return `Pet copy: ${r.pet.charAt(0).toUpperCase() + r.pet.slice(1)}`;
  if (r.id === GOLD_ID) return `${r.n} Gold Token${r.n > 1 ? 's' : ''}`;
  if (r.id === STAR_ID) return `${r.n} Star Token${r.n > 1 ? 's' : ''}`;
  return (r.n > 1 ? `${r.n}x ` : '') + itemName(r.id);
}
/** Short tooltip text of one reward entry. */
export function rewardDesc(r) {
  if (!r) return '';
  if (r.hero) return 'Unlocks a brand-new hero for your camp: pick him in the Heroes tent, the lobby and as a summon.';
  if (r.theme) return 'The Sakura camp under snow, with decorated pines and twinkling lights. Choose it with T / "Camp Theme" in the camp.';
  if (r.gear === 'class') return "A Mythic weapon made for your adventurer's hero class (decided when you claim it).";
  if (r.gear) return (EQUIPMENT[r.gear] && EQUIPMENT[r.gear].desc) || '';
  if (r.pet) return 'One more copy of this pet, so one more hero can bring it along.';
  const d = itemDef(r.id);
  return (d && d.desc) || '';
}
/** Mythic weapon base for a hero class (Premium Lv 100). */
export function classWeapon(cls) { return CLASS_MYTHIC_WEAPON[cls] || null; }   // (2026-11-01: the Mythic weapons were removed)

/** Replace one level's reward list of a track (Balance Editor override; [] = nothing on that cell). */
export function setBpRewards(level, track, list) {
  const r = BP_TRACK_FULL[level];
  if (!r || (track !== 'free' && track !== 'premium')) return false;
  r[track] = list.map((x) => Object.assign({}, x));
  BP_TRACK[level] = MYTHIC_DROPS ? r : { free: noMythicRewards(r.free), premium: noMythicRewards(r.premium) };
  if (track === 'premium' && !list.length) delete BP_HIGHLIGHTS[level];   // no headline over an empty cell
  return true;
}
/** The shipped reward list of a level / track (before any override; the editor's "default"). */
export function bpDefaultRewards(level, track) {
  if (level < 1 || level > BP_MAX) return [];
  return (track === 'premium' ? premiumReward(level) : freeReward(level)).map((x) => Object.assign({}, x));
}

// ------------------------------------------------------------------ seasons (local calendar days)
let bpClock = () => Date.now();
/** Tests: fake clock (fn -> ms), null = real time. */
export function setBpClock(fn) { bpClock = typeof fn === 'function' ? fn : () => Date.now(); }
export function bpNow() { return bpClock(); }
const DAY_MS = 86400000;
/** 'YYYY-MM-DD' -> day number (UTC-based count of calendar days), NaN when malformed. */
export function dayNum(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
  if (!m) return NaN;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? Math.round(t / DAY_MS) : NaN;
}
/** Local calendar day number of a time. */
export function localDayNum(now) { const d = new Date(now); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS); }
/** Day number -> 'YYYY-MM-DD'. */
export function dayStr(n) { const d = new Date(n * DAY_MS); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; }
/** Local midnight (ms) that begins day number n. */
function midnightOf(n) { const d = new Date(n * DAY_MS); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()).getTime(); }
/**
 * The season running at `now`: {season, title, start, end ('YYYY-MM-DD', end = first day of the NEXT season), days,
 * msLeft, daysLeft (whole days, rounded up), endless}. Before BP_SEASON.start the first season (id) is running.
 */
export function bpSeasonInfo(now = bpClock()) { return seasonInfoOf(BP_SEASON, now); }
/** bpSeasonInfo for any settings {id, days, start, title} (the Balance Editor previews its unsaved values). */
export function seasonInfoOf(cfg, now = bpClock()) {
  const days = Math.max(0, Math.floor(+cfg.days || 0)), s0 = dayNum(cfg.start), id = Math.max(1, Math.floor(+cfg.id || 1));
  if (!days || !Number.isFinite(s0)) return { season: id, title: cfg.title, start: Number.isFinite(s0) ? cfg.start : '', end: '', days: 0, msLeft: Infinity, daysLeft: Infinity, endless: true };
  const k = Math.max(0, Math.floor((localDayNum(now) - s0) / days));
  const st = s0 + k * days, en = st + days, msLeft = Math.max(0, midnightOf(en) - now);
  return { season: id + k, title: cfg.title, start: dayStr(st), end: dayStr(en), days, msLeft, daysLeft: Math.ceil(msLeft / DAY_MS), endless: false };
}
/** Season number running now (profile.bp.season must match it, else the pass is reset). */
export function bpSeasonId(now = bpClock()) { return bpSeasonInfo(now).season; }
/** Short time-left caption: '12 d left' | '5 h left' | '20 min left' | '' (endless). */
export function bpTimeLeftText(info = bpSeasonInfo()) {
  if (!info || info.endless) return '';
  const ms = info.msLeft;
  if (ms >= DAY_MS) return `${Math.ceil(ms / DAY_MS)} d left`;
  if (ms >= 3600000) return `${Math.ceil(ms / 3600000)} h left`;
  return `${Math.max(1, Math.ceil(ms / 60000))} min left`;
}
/** Header caption of the pass screen: 'Season 3  ·  12 d left' (endless season: 'Season 3  ·  <title>'). */
export function bpSeasonCaption(now = bpClock()) {
  const info = bpSeasonInfo(now), left = bpTimeLeftText(info);
  return `Season ${info.season}  ·  ${left || info.title}`;
}

// ------------------------------------------------------------------ profile state (pure)
export function blankBp(season = bpSeasonId()) { return { season, xp: 0, premium: false, free: [], prem: [], day: '' }; }
/** Sanitise / migrate profile.bp. A pass of another season (the season ended) starts over: level 1, nothing claimed,
 *  no Premium (Premium is per season). */
export function fixBp(bp) {
  const sid = bpSeasonId();
  const b = blankBp(sid);
  if (!bp || typeof bp !== 'object' || bp.season !== sid) return b;
  b.xp = Math.max(0, Math.min(BP_XP_PER_LEVEL * (BP_MAX - 1), Math.floor(+bp.xp || 0)));
  b.premium = !!bp.premium;
  const lv = (a) => [...new Set((Array.isArray(a) ? a : []).map((x) => Math.floor(+x)).filter((x) => x >= 1 && x <= BP_MAX))].sort((x, y) => x - y);
  b.free = lv(bp.free); b.prem = lv(bp.prem);
  b.day = typeof bp.day === 'string' ? bp.day : '';
  return b;
}
export function bpOf(p) { if (!p.bp || p.bp.season !== bpSeasonId()) p.bp = fixBp(p.bp); return p.bp; }
export function levelOfXp(xp) { return Math.max(1, Math.min(BP_MAX, 1 + Math.floor((+xp || 0) / BP_XP_PER_LEVEL))); }
/** {level, into, need, frac, max, xp} of a profile's pass. */
export function bpProgress(p) {
  const b = bpOf(p), level = levelOfXp(b.xp);
  if (level >= BP_MAX) return { level, into: 0, need: 0, frac: 1, max: true, xp: b.xp };
  const into = b.xp - (level - 1) * BP_XP_PER_LEVEL;
  return { level, into, need: BP_XP_PER_LEVEL, frac: into / BP_XP_PER_LEVEL, max: false, xp: b.xp };
}
export function bpLevel(p) { return levelOfXp(bpOf(p).xp); }
/** Add BP XP (no persist). -> {gained, oldLevel, newLevel, levels, oldFrac, newFrac, oldXp, newXp} */
export function addBpXp(p, n) {
  const b = bpOf(p), before = bpProgress(p);
  const cap = BP_XP_PER_LEVEL * (BP_MAX - 1);
  b.xp = Math.max(0, Math.min(cap, b.xp + Math.max(0, Math.floor(+n || 0))));
  const after = bpProgress(p);
  return { gained: b.xp - before.xp, oldLevel: before.level, newLevel: after.level, levels: after.level - before.level,
    oldFrac: before.frac, newFrac: after.frac, oldXp: before.xp, newXp: b.xp };
}
/** 'claimed' | 'ready' | 'level' (not reached yet) | 'premium' (needs Premium) for one cell. */
export function claimState(p, level, track) {
  const b = bpOf(p);
  const done = track === 'premium' ? b.prem.includes(level) : b.free.includes(level);
  if (done) return 'claimed';
  if (track === 'premium' && !b.premium) return level <= bpLevel(p) ? 'premium' : 'level';
  return level <= bpLevel(p) ? 'ready' : 'level';
}
/** Number of rewards ready to claim right now (hub badge). */
export function countClaimable(p) {
  const L = bpLevel(p), b = bpOf(p);
  let n = 0;
  for (let i = 1; i <= L; i++) { if (!b.free.includes(i)) n++; if (b.premium && !b.prem.includes(i)) n++; }
  return n;
}

/** BP XP of a finished run (pure; p only read for the daily bonus + boosts). -> {lines:[{label, n}], total, daily, day} */
export function computeRunBpXp(run, result, p = null, day = '') {
  const out = { lines: [], total: 0, daily: 0, day };
  if (!run) return out;
  const dm = BP_XP.diffMul[run.difficulty] || 1;
  const log = Array.isArray(run.roomLog) && run.roomLog.length ? run.roomLog : (run.log || []).filter((e) => e && e.type);
  let rooms = 0, bosses = 0, roomXp = 0;
  for (const r of log) {
    if (!r || r.result !== 'win') continue;
    roomXp += BP_XP.room[r.type] != null ? BP_XP.room[r.type] : 25;
    if (r.type === 'boss') bosses++; else rooms++;
  }
  if (roomXp > 0) out.lines.push({ label: `Rooms won x${rooms + bosses}${bosses ? ` (${bosses} boss${bosses > 1 ? 'es' : ''})` : ''}`, n: Math.round(roomXp * dm) });
  if (result === 'win') out.lines.push({ label: 'Victory', n: Math.round(BP_XP.victory * dm) });
  let total = out.lines.reduce((a, l) => a + l.n, 0);
  if (dm > 1 && total > 0) out.lines[out.lines.length - 1].label += `  (x${dm} ${run.difficulty})`;
  const boosts = run.boosts || {};
  if (boosts.lantern && total > 0) { const n = Math.round(total * BP_XP.lantern); out.lines.push({ label: 'Camp Lantern +25%', n }); total += n; }
  if (result === 'win' && (!p || !p.bp || p.bp.day !== day)) { out.daily = BP_XP.daily; out.lines.push({ label: 'First win of the day', n: BP_XP.daily }); total += BP_XP.daily; }
  out.total = total;
  return out;
}
export default BP_TRACK;
