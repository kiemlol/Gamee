// HERO COPIES AS THEIR OWN GENERALS (user 2026-11-01: "ตัวละครซ้ำกัน ไม่ใช่ให้เลื่อนไปตัว 1 ตัว 2 ต้องเป็นตัวใหม่ แถวใหม่เลย" + "ลงทัพเดียวกัน
// ไม่ได้ แต่เอาไปใช้ในอื่นๆได้เช่นสำรวจ"). A second / third ... copy of hero `id` is a general of its own with the id `id~2`, `id~3`:
// its own row in every list (army page, Heroes, Explore, stations), its own level / EXP / AP / SK / traits / gear / pet (profile.heroes[id~N]),
// the SAME art, kit and database row as `id`. Two copies of one hero never stand in the same army (scenes/army.js page + game/march.js
// armyParty), anything else (Explore trips, tower guards, prison guards) takes them like any general.
// registerCopy(alias) adds the alias to HEROES (a clone named "<name> 2"), HERO_ORDER (after the base), DB_ROW (the base row), the anim
// set aliases and the eye tables, so every id-keyed lookup works; the battle draws / fights with the BASE hero (game/player.js uses
// baseHeroId) and only the build (level, traits, gear) comes from the copy. Art ids 'heroes/<id>~N_0' resolve to the base (core/assets.js).
import { HEROES, HERO_ORDER } from '../data/heroes.js';
import { DB_ROW } from '../mtw/db_battle.js';
import { SET_ALIAS } from '../data/anims.js';
import { EYE_K, EYE_PX } from '../data/eyes.js';

export const COPY_SEP = '~';
const RX = /~(\d+)$/;
/** 'zhangjiao~2' -> 'zhangjiao' (any other id unchanged). */
export const baseHeroId = (id) => String(id == null ? '' : id).replace(RX, '');
/** Copy number of an id (1 = the original). */
export const copyNo = (id) => { const m = RX.exec(String(id || '')); return m ? +m[1] : 1; };
export const isCopyId = (id) => RX.test(String(id || ''));
/** Make alias `id~N` a known hero (idempotent). -> true when the base hero exists. */
export function registerCopy(alias) {
  if (!isCopyId(alias)) return !!HEROES[alias];
  if (HEROES[alias]) return true;
  const base = baseHeroId(alias), b = HEROES[base];
  if (!b) return false;
  HEROES[alias] = Object.assign({}, b, { id: alias, copyOf: base, name: b.name, th: b.th,   // the SAME name as the original (user 2026-11-01: "ทำไมต้องมีชื่อ เตียวก๊ก 2 ต้องชื่อปกติ")
    sprite: b.sprite || 'heroes/' + base, kitId: b.kitId || base });
  if (!HERO_ORDER.includes(alias)) { const i = HERO_ORDER.indexOf(base); HERO_ORDER.splice(i >= 0 ? i + 1 : HERO_ORDER.length, 0, alias); }
  if (DB_ROW[base] && !DB_ROW[alias]) DB_ROW[alias] = DB_ROW[base];
  if (!SET_ALIAS[alias]) SET_ALIAS[alias] = SET_ALIAS[base] || [base];
  for (const T of [EYE_K, EYE_PX]) { const k = 'heroes/' + base; if (T[k] != null && T['heroes/' + alias] == null) T['heroes/' + alias] = T[k]; }
  return true;
}
/** Every copy id a profile mentions (owned list + hero records) -> registered. */
export function registerProfileCopies(p) {
  if (!p) return;
  const ids = new Set([...(Array.isArray(p.unlockedHeroes) ? p.unlockedHeroes : []), ...Object.keys((p.heroes && typeof p.heroes === 'object') ? p.heroes : {})]);
  for (const id of ids) if (isCopyId(id)) registerCopy(id);
}
/** The next free copy id of hero `base` for this profile. */
export function nextCopyId(p, base) {
  const used = new Set([...(p.unlockedHeroes || []), ...Object.keys(p.heroes || {})]);
  let n = 2;
  while (used.has(`${base}${COPY_SEP}${n}`)) n++;
  return `${base}${COPY_SEP}${n}`;
}
/** Owned ids of hero `base` (the original + its copies) in a list of owned ids. */
export const copiesIn = (ids, base) => (ids || []).filter((id) => baseHeroId(id) === base);
