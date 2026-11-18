// KIT TUNING: the ability kits' gameplay numbers that used to be hard-coded in src/game/abilities_*.js (hit radii,
// knockback, extra damage, chances, durations, heal / buff %, projectile counts / speeds, companion stats...).
// Pure data, Node-safe. The kits read them through game/kit_tune.js TN(heroId, slot, key), which returns the dev
// Balance Editor value (HEROES[heroId].tune[slot][key], data/overrides.js) or else the default `v` below - so with no
// overrides every number is exactly what the kit used before.
//   KIT_TUNING[heroId][slot][key] = { v (default), label, unit ('px' | 's' | '%' | 'x' | 'dmg' | 'px/s' | ''), min, max }
//   slot: 'basic' | 'skill' | 'ult' | 'trait' | 'companion'
// Numbers that already live in HEROES[id].stats / trait / pip stay there (the editor shows both).
// '%' values are stored the way the kit uses them (0.25 = 25 %): the editor shows the raw number with the unit.
import { TUNING_A } from './group_a.js';
import { TUNING_B } from './group_b.js';
import { TUNING_C } from './group_c.js';
import { TUNING_D } from './group_d.js';
import { TUNING_E } from './group_e.js';
import { TUNING_F } from './group_f.js';
import { TUNING_G } from './group_g.js';
import { TUNING_H } from './group_h.js';
import { TUNING_I } from './group_i.js';
import { TUNING_J } from './group_j.js';   // STORY heroes odo / nell
import { TUNING_K } from './group_k.js';   // Lu Bu

export const TUNE_SLOTS = ['basic', 'skill', 'ult', 'trait', 'companion'];
export const KIT_TUNING = {};
for (const G of [TUNING_A, TUNING_B, TUNING_C, TUNING_D, TUNING_E, TUNING_F, TUNING_G, TUNING_H, TUNING_I, TUNING_J, TUNING_K]) {
  for (const id in G) {
    const dst = KIT_TUNING[id] || (KIT_TUNING[id] = {});
    for (const slot in G[id]) dst[slot] = Object.assign(dst[slot] || {}, G[id][slot]);
  }
}
/** Default values of a hero: {slot: {key: v}} (null when the hero has no tunables). */
export function tuneDefaults(heroId) {
  const T = KIT_TUNING[heroId];
  if (!T) return null;
  const out = {};
  for (const slot in T) { out[slot] = {}; for (const k in T[slot]) out[slot][k] = T[slot][k].v; }
  return out;
}
/** Meta of one tunable ({v, label, unit, min, max}) or null. */
export function tuneMeta(heroId, slot, key) {
  const T = KIT_TUNING[heroId];
  return (T && T[slot] && T[slot][key]) || null;
}
