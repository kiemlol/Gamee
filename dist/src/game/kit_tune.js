// TN(heroId, slot, key): a kit's tunable gameplay number (data/kit_tuning/*). Returns the dev Balance Editor value
// (HEROES[heroId].tune[slot][key], written by data/overrides.js) when there is one, else the table default - which is
// exactly the number the kit used to hard-code. Node-safe, cheap (two object lookups).
import { HEROES } from '../data/heroes.js';
import { KIT_TUNING } from '../data/kit_tuning/index.js';

const warned = new Set();
export function TN(heroId, slot, key) {
  const h = HEROES[heroId], o = h && h.tune && h.tune[slot];
  if (o) { const x = o[key]; if (typeof x === 'number') return x; }
  const T = KIT_TUNING[heroId], d = T && T[slot] && T[slot][key];
  if (d) return d.v;
  const k = `${heroId}.${slot}.${key}`;
  if (!warned.has(k)) { warned.add(k); console.warn('[kit_tune] missing tunable', k); }
  return 0;
}
