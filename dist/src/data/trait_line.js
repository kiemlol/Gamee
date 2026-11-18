// LINE TRAITS (user 2026-11-01: "สกิลที่เขียนว่า ลงจัดทัพแล้วเพิ่มค่าพลัง ให้เพิ่มตั้งแต่ลงในจัดทัพเลย ... ตัวนั้นอยู่ทัพไหน หน้ากลางหลัง ก็จะเพิ่ม
// ด้านล่าง"): the "เมื่อลงในกองทัพ เพิ่ม ..." traits add to the buff of the LINE (front / mid / back) their general stands in - shown under
// that line on the army page (army_table.html) and on the battle line label (game/hud_skillbar.js), applied in battle by game/trait_fx.js.
// Two of the same trait in one line stack. Pure data, no imports (the page loads it too).
export const LINE_TRAITS = {
  Sk228: { speed: 0.05 },   // TRAINER: move speed +5 %
  Sk230: { atk: 0.05 },     // TEACHER: physical + magic damage +5 %
  Sk235: { def: 0.05 },     // PEASANT: Armor + M.Def +5 %
  Sk239: { hit: 10 },       // LUMBERJACK: Hit +10
  Sk240: { hp: 0.05 },      // MINER: max HP +5 %
  Sk241: { speed: 0.05 },   // MESSENGER: move speed +5 %
};
const ZERO = () => ({ atk: 0, def: 0, speed: 0, hit: 0, hp: 0 });
/** Sum of the line traits among trait ids lists (one list per general of the line). */
export function lineTraitSum(lists) {
  const t = ZERO();
  for (const ids of lists || []) for (const id of ids || []) { const f = LINE_TRAITS[id]; if (f) for (const k in f) t[k] += f[k]; }
  return t;
}
const P = (v) => Math.round(v * 1000) / 10;
/** Chips for a line sum: ['ตีกาย/เวท +5%', ...] (empty = none). */
export function lineTraitText(t) {
  const out = [];
  if (t.atk) out.push(`ตีกาย/เวท +${P(t.atk)}%`);
  if (t.def) out.push(`กันกาย/เวท +${P(t.def)}%`);
  if (t.speed) out.push(`ความเร็ว +${P(t.speed)}%`);
  if (t.hit) out.push(`Hit +${t.hit}`);
  if (t.hp) out.push(`HP +${P(t.hp)}%`);
  return out;
}
