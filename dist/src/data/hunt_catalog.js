// HUNT GEAR in the back office (user 2026-11-01: "เอาของใหม่ในเกมไปใส่ทำเลย เช่นพวกของผ้าเหลืองของกิเลน"): the MyTeam Warlords
// wearables and materials that do NOT live in data/items.js EQUIPMENT - the Yellow Turban Set (YT_GEAR), the Lv 1 basic pieces
// (YT_BASIC), the Qilin Set (QILIN_GEAR, battle-test hunt), the Explore dungeon gear (EX_GEAR) and the Qilin materials
// (QILIN_MATS; the Yellow Turban / Explore materials are MATERIALS already and use the normal Items-tab panel).
// Back office Items tab key = 'hunt:<id>' (overrides.items['hunt:<id>'], cleaned by cleanHunt, applied by applyHunt): name / th,
// stats (atk / matk / def / mdef / hp / crit / spd = game/stats.js keys of hunt_equip.js), job / jobs, recipe, tier (materials).
// Applied in place on the live tables (game/hunt_equip.js huntPiece, scenes/qilincraft.js read them), always from the pristine
// copy below: a re-apply replaces, never stacks. Pure + Node-safe.
import { cleanSheetStats } from './sheet_stats.js';
import { YT_GEAR, YT_BASIC, YT_MATS, statLine, ytIcon } from './yt_items.js';
import { QILIN_GEAR, QILIN_MATS, qilinIcon } from './qilin_items.js';
import { EX_GEAR, EX_MATS, exIcon } from './exp_items.js';

/** [category key, title, table, kind] in back-office order. */
export const HUNT_SETS = [
  ['yt_set', 'Yellow Turban set', YT_GEAR, 'equipment'],
  ['yt_basic', 'Lv 1 basic gear', YT_BASIC, 'equipment'],
  ['qilin_set', 'Qilin set (battle test)', QILIN_GEAR, 'equipment'],
  ['ex_gear', 'Explore dungeon gear', EX_GEAR, 'equipment'],
  ['qilin_mat', 'Qilin materials (battle test)', QILIN_MATS, 'material'],
];
export const HUNT_PREFIX = 'hunt:';
export const HUNT_STAT_KEYS = ['atk', 'matk', 'def', 'mdef', 'hp', 'crit', 'spd'];
export const HUNT_JOBS = ['SW', 'SP', 'AC', 'AS', 'AD', 'SH', 'MC', 'BM', 'GU'];
export const HUNT_TIERS = ['common', 'rare', 'token', 'legend'];
export const HUNT_LIMITS = { name: 60, stat: { atk: [0, 999], matk: [0, 999], def: [0, 999], mdef: [0, 999], hp: [0, 9999], crit: [0, 1], spd: [0, 999] }, qty: [1, 999], recipe: 12 };
const clone = (o) => JSON.parse(JSON.stringify(o));

/** 'hunt:<id>' -> {key, id, cat, title, table, kind, def}. */
export const HUNT = {};
for (const [cat, title, table, kind] of HUNT_SETS) for (const id in table) HUNT[HUNT_PREFIX + id] = { key: HUNT_PREFIX + id, id, cat, title, table, kind };
const PRISTINE = {};
for (const k in HUNT) PRISTINE[k] = clone(HUNT[k].table[HUNT[k].id]);
/** The shipped (never edited) record of a hunt key. */
export const huntDefault = (key) => (PRISTINE[key] ? clone(PRISTINE[key]) : null);
/** Live record of a hunt key (edits applied). */
export const huntLive = (key) => (HUNT[key] ? HUNT[key].table[HUNT[key].id] : null);
export const isHuntKey = (k) => typeof k === 'string' && k.startsWith(HUNT_PREFIX) && !!HUNT[k];
/** Icon art id of a hunt key. */
export function huntIconOf(key) {
  const h = HUNT[key];
  if (!h) return 'items/missing';
  if (h.cat === 'qilin_set' || h.cat === 'qilin_mat') return qilinIcon(h.id);
  return EX_GEAR[h.id] ? exIcon(h.id) : ytIcon(h.id);
}
/** Every material id a recipe may use (hunt materials + the main-bag materials passed in). */
export function recipeMatIds(mainMats = {}) { return new Set([...Object.keys(YT_MATS), ...Object.keys(QILIN_MATS), ...Object.keys(EX_MATS), ...Object.keys(mainMats)]); }

/** Clean one back-office record of a hunt key. Bad fields are reported and left out. mats = Set of allowed recipe ids. */
export function cleanHunt(key, rec, mats, path, errs) {
  const out = {}, h = HUNT[key];
  if (!h) { errs.push(`${path}: unknown hunt item`); return out; }
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) { errs.push(`${path}: object expected`); return out; }
  const eq = h.kind === 'equipment';
  for (const k of Object.keys(rec)) {
    const v = rec[k], p = `${path}.${k}`;
    if (k === 'name' || k === 'th') {
      if (typeof v !== 'string' || !v.trim() || v.length > HUNT_LIMITS.name) errs.push(`${p}: text of 1-${HUNT_LIMITS.name} letters expected`); else out[k] = v.trim();
    } else if (k === 'stats' && eq) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) { errs.push(`${p}: object expected`); continue; }
      const s = {};
      for (const sk of Object.keys(v)) {
        const L = HUNT_LIMITS.stat[sk];
        if (!L) errs.push(`${p}.${sk}: unknown stat`);
        else if (!Number.isFinite(v[sk]) || v[sk] < L[0] || v[sk] > L[1]) errs.push(`${p}.${sk}: ${L[0]}-${L[1]} expected`);
        else s[sk] = v[sk];
      }
      out.stats = s;
    } else if (k === 'sheetStats' && eq) {
      const st = cleanSheetStats(v, p, errs); if (Object.keys(st).length) out.sheetStats = st;
    } else if (k === 'job' && eq) {
      if (v !== 'ALL' && !HUNT_JOBS.includes(v)) errs.push(`${p}: ALL or a job code expected`); else out.job = v;
    } else if (k === 'jobs' && eq) {
      if (v === 'ALL') out.jobs = 'ALL';
      else if (!Array.isArray(v) || !v.length || v.some((j) => !HUNT_JOBS.includes(j))) errs.push(`${p}: ALL or a list of job codes expected`);
      else out.jobs = [...new Set(v)];
    } else if (k === 'recipe' && eq) {
      if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length > HUNT_LIMITS.recipe) { errs.push(`${p}: up to ${HUNT_LIMITS.recipe} {material: count} expected`); continue; }
      const r = {};
      for (const m of Object.keys(v)) {
        if (!mats.has(m)) errs.push(`${p}.${m}: unknown material`);
        else if (!Number.isInteger(v[m]) || v[m] < HUNT_LIMITS.qty[0] || v[m] > HUNT_LIMITS.qty[1]) errs.push(`${p}.${m}: whole number 1-999 expected`);
        else r[m] = v[m];
      }
      if (Object.keys(r).length) out.recipe = r;
    } else if (k === 'tier' && !eq) {
      if (!HUNT_TIERS.includes(v)) errs.push(`${p}: ${HUNT_TIERS.join(' / ')} expected`); else out.tier = v;
    } else errs.push(`${p}: unknown field`);
  }
  return out;
}

/** Put every hunt record back to its shipped values, then apply the cleaned records {'hunt:<id>': rec}. -> keys applied */
export function applyHunt(recs) {
  const done = [];
  for (const key in HUNT) {
    const live = huntLive(key), def = PRISTINE[key];
    for (const k of Object.keys(live)) if (!(k in def)) delete live[k];
    Object.assign(live, clone(def));
    const r = recs && recs[key];
    if (!r) continue;
    for (const k of Object.keys(r)) live[k] = clone(r[k]);
    if (r.stats && YT_BASIC[HUNT[key].id] === live) live.stat = statLine(live.stats);   // the shown line of a basic piece follows its stats
    if (r.job && !r.jobs && Array.isArray(live.jobs)) live.jobs = r.job === 'ALL' ? 'ALL' : [r.job];
    if (r.jobs && !r.job) live.job = r.jobs === 'ALL' ? 'ALL' : r.jobs[0];
    done.push(key);
  }
  return done;
}
