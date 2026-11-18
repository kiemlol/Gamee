// "NEW" item tags: everything that enters the bag (market buys, claim box, NPC gifts, expedition / Battle Pass claims,
// opened boxes, forge fusion, run loot, quest rewards...) is marked NEW until the player looks at it (hover / cursor /
// tooltip ~0.4 s), equips / uses it, or presses "Mark all seen". Pure + Node-safe, no imports from profile.js
// (profile.storeEntry - the single choke point every add goes through - calls noteAdded).
// Saved data: stackables -> profile.newIds = {itemId: units added since last seen}; gear -> item.isNew = true on the
// instance. Old saves have neither, so nothing starts NEW. Migrations, starter kits, demo seeding (withoutNew) and
// bot / sim builds (setNewTracking(false)) never mark anything.
import { tabOf } from '../data/items.js';

/** How long the cursor / pointer has to rest on a tile before it counts as seen (seconds). */
export const SEEN_DWELL = 0.4;
let quiet = 0, enabled = true;

/** Global switch (bots / sims / tools that build throwaway profiles). */
export function setNewTracking(on) { enabled = !!on; }
export function newTracking() { return enabled && quiet === 0; }
/** Run fn without marking anything NEW (migrations, starter kits, demo seeding, undo / refunds). */
export function withoutNew(fn) {
  quiet++;
  try { return fn(); } finally { quiet--; }
}

/** Sanitize profile.newIds (load). */
export function fixNewIds(p) {
  const src = p && p.newIds && typeof p.newIds === 'object' ? p.newIds : {};
  const out = {};
  for (const k in src) { const n = Math.floor(+src[k] || 0); if (n > 0) out[k] = n; }
  if (p) p.newIds = out;
  return out;
}
function ids(p) { return p.newIds && typeof p.newIds === 'object' ? p.newIds : (p.newIds = {}); }

/** Called by profile.storeEntry after `n` units of entry e were stored (gear: e is the stored instance). */
export function noteAdded(p, e, n) {
  if (!p || !e || !(n > 0)) return;
  const tab = tabOf(e);
  if (tab === 'currency') return;
  if (!newTracking()) return;
  if (tab === 'equipment') { e.isNew = true; return; }
  const m = ids(p);
  m[e.id] = Math.min(1e6, (m[e.id] || 0) + n);
}

/** Is this bag entry (gear instance or {id, n} stack) NEW? */
export function isNew(p, e) {
  if (!p || !e) return false;
  if (e.base) return !!e.isNew;
  return !!(e.id && p.newIds && p.newIds[e.id] > 0);
}
/** Units of stack id added since last seen (0 = not new). */
export function newUnits(p, id) { return (p && p.newIds && p.newIds[id]) || 0; }

/** Clear NEW on one entry. -> true when something changed (the caller persists). */
export function markSeen(p, e) {
  if (!p || !e) return false;
  if (e.base) { if (!e.isNew) return false; delete e.isNew; return true; }
  if (!p.newIds || !p.newIds[e.id]) return false;
  delete p.newIds[e.id];
  return true;
}
/** Clear NEW on a stack id. */
export function markIdSeen(p, id) { return markSeen(p, { id }); }

/** Clear NEW on every entry (tab = 'consumable' | 'equipment' | 'material', or null for all). -> number cleared */
export function markAllSeen(p, tab = null) {
  if (!p || !p.inventory) return 0;
  let k = 0;
  for (const t of ['consumable', 'equipment', 'material']) {
    if (tab && t !== tab) continue;
    for (const e of p.inventory[t] || []) if (markSeen(p, e)) k++;
  }
  if (!tab && p.newIds) for (const id in p.newIds) { delete p.newIds[id]; k++; }   // ids no longer in the bag
  return k;
}

/** Number of NEW things in a tab (or the whole bag): gear pieces + distinct stack ids still held. */
export function newCount(p, tab = null) {
  if (!p || !p.inventory) return 0;
  let k = 0;
  for (const t of ['consumable', 'equipment', 'material']) {
    if (tab && t !== tab) continue;
    const list = p.inventory[t] || [];
    if (t === 'equipment') { for (const e of list) if (e && e.isNew) k++; continue; }
    const seen = new Set();
    for (const e of list) if (e && !seen.has(e.id) && isNew(p, e)) { seen.add(e.id); k++; }
  }
  return k;
}

/** Forget ids that are no longer in the bag (sold / used up). */
export function pruneNew(p) {
  if (!p || !p.newIds || !p.inventory) return;
  const have = new Set();
  for (const t of ['consumable', 'material']) for (const e of p.inventory[t] || []) if (e) have.add(e.id);
  for (const id in p.newIds) if (!have.has(id)) delete p.newIds[id];
}

/**
 * Dwell tracker for a UI: call tick(dt, entry) every frame with the entry under the cursor / pointer (or null);
 * after SEEN_DWELL seconds on the same entry it is marked seen and onSeen() runs (persist).
 */
export class SeenDwell {
  constructor() { this.cur = null; this.t = 0; }
  tick(p, dt, e, onSeen) {
    const key = !e ? null : e.base ? 'g:' + (e.uid || '') : 's:' + e.id;   // same piece / same stack id
    if (key !== this.cur) { this.cur = key; this.t = 0; }
    if (!e || !isNew(p, e)) return false;
    this.t += dt;
    if (this.t < SEEN_DWELL) return false;
    const ch = markSeen(p, e);
    if (ch && onSeen) onSeen();
    return ch;
  }
}

/** Debug / screenshots (?newdemo=1): tag a sample of the bag NEW (every 3rd unworn gear piece, every 4th stack). */
export function demoMarkNew(p) {
  if (!p || !p.inventory) return 0;
  const worn = new Set();
  for (const id in p.heroes || {}) { const eq = p.heroes[id].equip || {}; for (const k in eq) if (eq[k]) worn.add(eq[k]); }
  let k = 0;
  (p.inventory.equipment || []).forEach((e, i) => { if (i % 3 === 1 && !worn.has(e.uid)) { e.isNew = true; k++; } });
  for (const t of ['consumable', 'material']) (p.inventory[t] || []).forEach((e, i) => { if (i % 4 === 1) { ids(p)[e.id] = e.n || 1; k++; } });
  return k;
}
