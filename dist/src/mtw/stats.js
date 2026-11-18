// Hero stats (docs/STATS.md). Pure, no DOM.
//   computeStats(copy, items?) -> {HP, STR, ..., SPD, MaxHP, Damage, ..., Spell}
//   copy  = an owned hero from recruit.js {no, background, personality}
//   items = rows of ITEMS (items_db.js) the hero wears
// Base stats come from the hero row + traits + items; combat stats = their own columns + what each base point gives.
import { HEROES, TRAITS } from '../data/heroes_db.js';
import { heroTraitIds } from './recruit.js';

export const BASE = ['HP', 'STR', 'DEF', 'AGI', 'DEX', 'INT', 'LUK', 'SPD'];
export const COMBAT = ['MaxHP', 'Damage', 'Armor', 'Flee', 'Miss', 'Hit', 'M.Dmg', 'M.Def', 'Critical', 'Block', 'Counter', 'Lucky', 'ASPD', 'Speed', 'Spell'];   // Miss: from items (user 2026-10-25)

// +1 base stat -> combat stats (the user's table, 2026-10-25; the original HeroID scale)
export const STAT_FROM_BASE = {
  HP:  { MaxHP: 10, Armor: 0.2 },
  STR: { Damage: 5, MaxHP: 2, Hit: 0.2, Counter: 0.1 },
  DEF: { MaxHP: 3, Armor: 1, 'M.Def': 0.1, Block: 0.2 },
  AGI: { Flee: 3, Counter: 0.05, ASPD: 0.02, Speed: 0.3 },
  DEX: { Damage: 3, 'M.Dmg': 3, Hit: 3, Spell: 0.1 },
  INT: { 'M.Dmg': 5, 'M.Def': 0.5, Speed: 0.1, Spell: 0.2 },
  LUK: { Critical: 0.2, Lucky: 0.2, Flee: 0.5, Hit: 0.5 },
  SPD: { Counter: 0.2, ASPD: 0.01, Speed: 0.2, Spell: 0.1 },
};
export const CAPS = { Lucky: 100, Spell: 100 };   // Lucky = points taken off an attacker's Critical chance (user 2026-10-25); Spell 100 = cooldowns x2 speed

// Speed / ASPD / Spell -> real numbers (docs/STATS.md "In battle")
export const WALK = { base: 220, perSpeed: 4, max: 420 };   // px / s (TK4 heroes walked ~240-285)
// seconds between basic attacks at ASPD 1, per job (SW sword, SP spear, SH shield, AC archer, GU gunner,
// AD advisor/mage, BM battle mage, AS assassin)
export const ATTACK_INTERVAL = { SW: 0.8, SP: 0.9, SH: 1.0, AC: 1.0, GU: 1.2, AD: 1.2, BM: 0.9, AS: 0.6 };
export const MIN_INTERVAL = 0.25;

/** -> {walk px/s, attackInterval s, cooldownRate (x gauge fill speed)} for computed stats s of a hero with `job`. */
export function battleNumbers(s, job) {
  return {
    walk: Math.min(WALK.max, WALK.base + s.Speed * WALK.perSpeed),
    attackInterval: Math.max(MIN_INTERVAL, (ATTACK_INTERVAL[job] || 1) / Math.max(0.1, s.ASPD)),
    cooldownRate: 1 + s.Spell / 100,
  };
}

/** Add every BASE / COMBAT column of row into s. */
export const DB_RULES = { secondary: false, baseAspd: 0.3 };
function addMain(s, row) { if (row) for (const k of BASE) if (typeof row[k] === 'number') s[k] += row[k]; }
function addRow(s, row) {
  if (!row) return;
  for (const k of BASE) if (typeof row[k] === 'number') s[k] += row[k];
  for (const k of COMBAT) if (typeof row[k] === 'number') s[k] += row[k];
}

// TRAIT STATUS STATS (user 2026-11-01: "ในช่องค่าพลังที่เพิ่มหรือลด ให้เพิ่มหรือลดได้จริงเลย", only Sk221-Sk270 - the rolled former job /
// personality traits): their Status +/- columns (tools/import_heroes.py) count on the hero page and in battle (game/stats.js); the
// '%' entries are the columns DmgPct (DMG+2%) / MDmgPct (M.Dmg3%) = the hero page Damage / M.Dmg x (1 + pct / 100). Detail text = not coded.
export const PCT = { DmgPct: 'Damage', MDmgPct: 'M.Dmg' };
export const STATUS_TRAIT_RANGE = [221, 270];
/** Is id one of the Status traits Sk221-Sk270? */
export function isStatusTrait(id) { const m = /^Sk(\d+)$/.exec(String(id || '')); return !!m && +m[1] >= STATUS_TRAIT_RANGE[0] && +m[1] <= STATUS_TRAIT_RANGE[1] && !!TRAITS[id]; }
// a minus (Armor-10, Hit-15, Speed-10 ...) never takes a combat stat below these (MaxHP 1 = alive, ASPD 0.1 = battleNumbers' own floor)
export const FLOORS = { MaxHP: 1, Damage: 0, 'M.Dmg': 0, Armor: 0, 'M.Def': 0, Flee: 0, Miss: 0, Hit: 0, Critical: 0, Block: 0, Counter: 0, Lucky: 0, ASPD: 0.1, Speed: 0, Spell: 0 };
/** What the Status traits among ids add (linear, before caps / floors): {HP .. SPD, MaxHP .. Spell (incl. what the main stats give),
 *  DmgPct, MDmgPct}. game/stats.js uses its ASPD / Spell so only these traits change attack and cast speed. */
export function traitPart(ids) {
  const t = Object.fromEntries([...BASE, ...COMBAT, ...Object.keys(PCT)].map((k) => [k, 0]));
  for (const id of ids || []) if (isStatusTrait(id)) { addRow(t, TRAITS[id]); for (const k in PCT) if (typeof TRAITS[id][k] === 'number') t[k] += TRAITS[id][k]; }
  for (const b of BASE) for (const [k, per] of Object.entries(STAT_FROM_BASE[b])) t[k] += t[b] * per;
  return t;
}

export function computeStats(copy, items = []) {
  const s = Object.fromEntries([...BASE, ...COMBAT].map((k) => [k, 0]));
  // user 2026-10-28: "ปรับให้ทุกตัว ไม่ได้รับค่าพลังรอง แต่จะให้ aspd เริ่มต้นทุกตัวไว้ที่ 0.3": a hero's DB row gives only its main stats
  // (HP / STR / DEF ...); its secondary columns (MaxHP, Damage, Armor ... ASPD) are ignored and every hero starts at ASPD = DB_RULES.baseAspd.
  // Traits (Sk221-270 Status), DB skills and items still add their secondary numbers.
  if (DB_RULES.secondary) addRow(s, HEROES[copy.no]);
  else { addMain(s, HEROES[copy.no]); s.ASPD += DB_RULES.baseAspd; }
  const ids = heroTraitIds(copy);
  for (const id of ids) addRow(s, TRAITS[id]);
  for (const it of items) addRow(s, it);
  for (const b of BASE) for (const [k, per] of Object.entries(STAT_FROM_BASE[b])) s[k] += s[b] * per;
  for (const [k, cap] of Object.entries(CAPS)) s[k] = Math.min(cap, s[k]);
  const tp = traitPart(ids);
  for (const [pk, k] of Object.entries(PCT)) { s[pk] = tp[pk]; if (tp[pk]) s[k] *= 1 + tp[pk] / 100; }   // DMG+2% / M.Dmg3%
  for (const [k, lo] of Object.entries(FLOORS)) if (s[k] < lo) s[k] = lo;
  for (const k of COMBAT) s[k] = Math.round(s[k] * 100) / 100;   // float noise
  s.traitPart = tp;   // the Status traits' own share (game/stats.js: ASPD / Spell in battle)
  return s;
}
