// V8 Book collection: the monsters and bosses an adventurer has met. profile.seen = {enemies: [id...], bosses: [id...]}
// (saved with the profile; old saves start empty so the Book's Monsters / Bosses tabs fill in over time).
// Hook: world.add() calls noteSeen for every enemy that enters a room while an adventurer is active.
// Node-safe, no imports (world.js uses it; reading the active profile straight from game.save avoids an import cycle).

const uniq = (a) => [...new Set((Array.isArray(a) ? a : []).filter((x) => typeof x === 'string'))];
/** Repair profile.seen (called from profile.js fixV3). */
export function fixSeen(p) {
  const s = p.seen && typeof p.seen === 'object' ? p.seen : {};
  p.seen = { enemies: uniq(s.enemies), bosses: uniq(s.bosses) };
  return p.seen;
}
function seenOf(p) { return p && (p.seen && Array.isArray(p.seen.enemies) && Array.isArray(p.seen.bosses) ? p.seen : fixSeen(p)); }
function active(game) {
  const s = game && game.save;
  if (!s || !Array.isArray(s.profiles) || !s.activeProfile) return null;
  return s.profiles.find((p) => p && p.id === s.activeProfile) || null;
}
/** Record an enemy entity (or def id) as seen. -> true when it is new for this adventurer. */
export function noteSeen(game, e) {
  const id = e && (e.type || e.id);
  if (!id || (e.def && e.def.training)) return false;   // Training Arena dummies never enter the Book
  if (game && game.run && game.run.test) return false;   // BATTLE TEST (?scene=battletest): the save stays untouched
  const p = active(game);
  if (!p) return false;
  const s = seenOf(p), list = e.boss ? s.bosses : s.enemies;
  if (list.includes(id)) return false;
  list.push(id);
  try { if (game.persist) game.persist(); } catch (err) { /* never break a room */ }
  return true;
}
/** How recently it was first met: higher = later, -1 = never (the lists only grow at the end). */
export function seenOrder(p, id) { if (!p) return -1; const s = seenOf(p); return Math.max(s.bosses.indexOf(id), s.enemies.indexOf(id)); }
export function seenEnemy(p, id) { return !!p && seenOf(p).enemies.includes(id); }
export function seenBoss(p, id) { return !!p && seenOf(p).bosses.includes(id); }
/** Debug / screenshots (?seen=demo|all): 'demo' = the forest + castle monsters and their two bosses; 'all' = everything.
 *  ENEMIES / BOSSES are passed in (keeps this module import-free). */
export function seedSeenDemo(p, spec, ENEMIES, BOSSES) {
  if (!p || !spec) return;
  const s = seenOf(p);
  const en = Object.keys(ENEMIES).filter((id) => spec === 'all' || ['forest', 'castle', 'all'].includes(ENEMIES[id].biome));
  const bo = Object.keys(BOSSES).filter((id) => spec === 'all' || ['goblin_king', 'bone_duke'].includes(id));
  for (const id of en) if (!s.enemies.includes(id)) s.enemies.push(id);
  for (const id of bo) if (!s.bosses.includes(id)) s.bosses.push(id);
}
