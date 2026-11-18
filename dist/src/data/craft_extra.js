// CRAFT RECIPES FROM THE BACK OFFICE (user 2026-10-30: "ทำระบบหลังบ้านไว้ ให้ผมเลือกไอเทมไว้คราฟเพิ่ม ในอนาคต อาจจะทำไอเทมใหม่ๆเพิ่มให้คราฟ
// ของซอมบี้กับผ้าเหลือง"). Pure data, Node-safe.
//   overrides.crafts.<recipeId> = { set: 'yt'|'zombie'|'monkey', item: <any item / equipment id of the game>, n (how many it makes),
//                                   need: [[itemId, n], ...] (1-6 materials from the main bag), on (shown in the forge) }
// Validated by data/overrides_schema.js cleanCraft, applied by data/overrides.js into CRAFT_EXTRA (replaced as a whole on every apply),
// shown on Bruno's Craft tab next to the set's own recipes (scenes/forge_craft.js). Crafting takes the materials from the main bag
// and stores the item there (equipment = a fresh piece of that base, data/items.js makeGear).

import { YT_GEAR, ytIcon } from './yt_items.js';
import { EX_GEAR, exIcon } from './exp_items.js';
/** Set gear a recipe may make (worn from the set bag profile.huntBags.<bag>.gear, not the main bag): id -> {bag, icon}.
 *  The old equipment is out of the game (data/items.js NO_OLD_GEAR), so a recipe makes a stack item or one of these.
 *  New sets (zombie armour, monkey jewellery) add their pieces here. */
export const CRAFT_GEAR = Object.assign(Object.fromEntries(Object.keys(YT_GEAR).map((id) => [id, { bag: 'yt', icon: ytIcon(id), def: YT_GEAR[id] }])),
  Object.fromEntries(Object.keys(EX_GEAR).map((id) => [id, { bag: 'yt', icon: exIcon(id), def: EX_GEAR[id] }])));
/** Built-in recipes (the Explore dungeon gear, data/exp_items.js): id 'ex_<gear>'. A back-office recipe with the same id replaces it
 *  (on: false hides it). */
export const CRAFT_BUILTIN = Object.fromEntries(Object.keys(EX_GEAR).filter((id) => EX_GEAR[id].recipe).map((id) => ['ex_' + id, { set: EX_GEAR[id].set, item: id, n: 1, need: Object.entries(EX_GEAR[id].recipe), on: true, builtin: true }]));
/** The sets a recipe can belong to (the tabs of Bruno's Craft page). */
export const CRAFT_SET_IDS = ['yt', 'zombie', 'monkey', 'panda', 'tiger'];
export const CRAFT_SET_LABEL = { yt: 'Yellow Turban', zombie: 'Zombie Mine', monkey: 'Waterfall Cave', panda: 'Panda Master', tiger: 'Tiger King' };
export const CRAFT_LIMITS = { recipes: 200, need: 6, count: [1, 9999], n: [1, 99] };
export const CRAFT_FIELDS = ['set', 'item', 'n', 'need', 'on'];

/** Live recipes: id -> {set, item, n, need, on}. Filled by data/overrides.js. */
export const CRAFT_EXTRA = Object.assign({}, CRAFT_BUILTIN);
/** Recipes of a set that are switched on, in id order. */
export function extraRecipes(set) { return Object.keys(CRAFT_EXTRA).filter((id) => CRAFT_EXTRA[id].set === set && CRAFT_EXTRA[id].on !== false).sort(); }
export function setExtraRecipes(map) {
  for (const k of Object.keys(CRAFT_EXTRA)) delete CRAFT_EXTRA[k];
  Object.assign(CRAFT_EXTRA, JSON.parse(JSON.stringify(CRAFT_BUILTIN)));   // built-ins first, the back office replaces / hides by id
  for (const id in map || {}) CRAFT_EXTRA[id] = JSON.parse(JSON.stringify(map[id]));
}
