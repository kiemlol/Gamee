// CRAFT RECIPE DISCOVERY (user 2026-10-30: "ในหน้าคราฟถ้าผู้เล่นยังไม่เข้าถึงไอเทมที่จะคราฟแม้แต่ชิ้นเดียว อย่าเพิ่งขึ้นมาให้เค้ารู้ว่า
// มีไอเทมอะไรบ้าง เมื่อมีแล้วค่อยแจ้งให้ทราบแล้วแสดงของขึ้นมาให้คราฟ"). A recipe of Bruno's Craft tab (scenes/forge_craft.js) stays hidden
// until the adventurer holds at least ONE of its special materials (a set / dungeon material: HUNTS[set].MATS or EX_MATS - the old
// basic resources like iron ore do not count; a recipe made only of basic resources needs any one of them). Once seen it stays
// (profile.craftSeen) and is flagged NEW (profile.craftNew) until picked in the Craft tab; the camp toasts new ones (scenes/hub.js).
import { HUNTS, loadBag } from './qilin_hunt.js';
import { EX_MATS } from '../data/exp_items.js';
import { CRAFT_EXTRA, extraRecipes } from '../data/craft_extra.js';
import { countOf } from './inventory.js';

export const DISCOVER_SETS = ['yt', 'zombie', 'monkey'];
const isX = (id) => typeof id === 'string' && id.startsWith('x:');
export const craftKey = (set, id) => `${set}|${id}`;

/** Every recipe id of a set (the set's own gear + back-office recipes 'x:<id>'). */
export function setRecipeIds(set) {
  const U = HUNTS[set];
  return (U ? Object.keys(U.GEAR) : []).concat(extraRecipes(set).map((k) => 'x:' + k));
}
function matsOf(set, id) {
  if (isX(id)) { const r = CRAFT_EXTRA[id.slice(2)]; return r ? Object.fromEntries(r.need) : {}; }
  const g = HUNTS[set] && HUNTS[set].GEAR[id]; return (g && g.recipe) || {};
}
const special = (set, m) => !!((HUNTS[set] && HUNTS[set].MATS[m]) || EX_MATS[m]);
function holds(p, set, id, m) {
  if (isX(id)) return countOf(p, m);
  const b = HUNTS[set] ? loadBag(set, p) : null;
  return (b && b.mats && b.mats[m]) || countOf(p, m);
}
function lists(p) {
  if (!Array.isArray(p.craftSeen)) p.craftSeen = [];
  if (!Array.isArray(p.craftNew)) p.craftNew = [];
  return p;
}
/** Can the adventurer see this recipe? (already seen, or holds one of its key materials now) */
export function recipeKnown(p, set, id) {
  if (!p) return true;
  if (lists(p).craftSeen.includes(craftKey(set, id))) return true;
  const ms = Object.keys(matsOf(set, id)), sp = ms.filter((m) => special(set, m));
  return (sp.length ? sp : ms).some((m) => holds(p, set, id, m) > 0);
}
/** Record every recipe that became visible -> the new keys ([] when none). */
export function syncDiscover(p) {
  if (!p) return [];
  lists(p);
  const out = [];
  for (const set of DISCOVER_SETS) for (const id of setRecipeIds(set)) {
    const k = craftKey(set, id);
    if (p.craftSeen.includes(k) || !recipeKnown(p, set, id)) continue;
    p.craftSeen.push(k); p.craftNew.push(k); out.push(k);
  }
  return out;
}
export const isNewRecipe = (p, set, id) => !!(p && Array.isArray(p.craftNew) && p.craftNew.includes(craftKey(set, id)));
export function clearNewRecipe(p, set, id) { if (p && Array.isArray(p.craftNew)) p.craftNew = p.craftNew.filter((k) => k !== craftKey(set, id)); }
/** Does this set have any recipe the adventurer knows? */
export const setKnown = (p, set) => setRecipeIds(set).some((id) => recipeKnown(p, set, id));
