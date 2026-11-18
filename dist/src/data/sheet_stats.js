// Hero page stats a piece of gear may give (user 2026-11-04: "หลังบ้าน ให้ไอเทมพวกอาวุธ สามารถเพิ่มค่าพลังหลักและรองได้ด้วย"). Field sheetStats {key: n} on an item, set in the back office Items tab.
// Same meaning as the Blacksmith's random options (data/items.js OPTION_INFO, optionBonus): main stats count like spent points, the others are added flat. ASPD = hundredths of a second faster.
export const SHEET_MAIN_KEYS = ['HP', 'STR', 'DEF', 'AGI', 'DEX', 'INT', 'LUK', 'SPD'];
export const SHEET_SUB_KEYS = ['MaxHP', 'Damage', 'M.Dmg', 'Armor', 'M.Def', 'Hit', 'Flee', 'Critical', 'Lucky', 'Block', 'Counter', 'Speed', 'ASPD'];
export const SHEET_STAT_MAX = 9999;
/** A cleaned {key: whole number}, empty entries left out; bad ones go to errs. */
export function cleanSheetStats(v, path, errs) {
  const out = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) { errs.push(`${path}: object expected`); return out; }
  for (const k of Object.keys(v)) {
    const n = v[k];
    if (!SHEET_MAIN_KEYS.includes(k) && !SHEET_SUB_KEYS.includes(k)) errs.push(`${path}.${k}: unknown stat`);
    else if (!Number.isInteger(n) || n < 0 || n > SHEET_STAT_MAX) errs.push(`${path}.${k}: whole number 0-${SHEET_STAT_MAX} expected`);
    else if (n) out[k] = n;
  }
  return out;
}
