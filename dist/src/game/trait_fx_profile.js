// Trait ids of a profile hero for the out-of-battle trait Details (game/trait_fx.js TFX_TRIP): prison guard, war-point supplies,
// battle loot / Silver / Gold of the army. [background, ...personality] of mtw/hero_sheet.js heroTraits.
import { heroTraits } from '../mtw/hero_sheet.js';
import { armyIds } from './profile.js';
import { TFX_TRIP } from './trait_fx.js';

export function heroTraitIds(p, heroId) {
  try { const t = heroTraits(p, heroId); return t ? [t.background, ...(t.personality || [])].filter(Boolean).map(String) : []; } catch (e) { return []; }
}
/** Sum of a TFX_TRIP number over the adventurer's MYTEAM army (TREASURE HUNTER dropPlus, SERVANT silver, TAILOR gold). */
export function armyTrip(p, key) {
  let v = 0;
  for (const id of p ? armyIds(p) : []) for (const t of heroTraitIds(p, id)) v += (TFX_TRIP[t] || {})[key] || 0;
  return v;
}
/** Sum over a list of hero ids (war-point guards: FISHERMAN supplies). */
export function idsTrip(p, ids, key) {
  let v = 0;
  for (const id of ids || []) for (const t of heroTraitIds(p, id)) v += (TFX_TRIP[t] || {})[key] || 0;
  return v;
}
