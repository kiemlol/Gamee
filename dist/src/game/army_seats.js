// ARMY SEATS (bug 2026-10-31, user: "ทัพหลังมีขุนพลแค่ตัวเดียว"): ONE seat logic for the army page (army_table.html) and the battle
// (game/march.js armyParty), so every general fights in the line the player put him in on the page.
// The battle used to take the saved lists (profile.army) as they were, ignore the seat locks, then cut the party at the seat
// count in front -> middle -> back order: whenever the lists held more generals than open seats (the "+1 Summon" seats depend on
// the main hero's pet / items and change with the hero) the cut ate the BACK line. Now both read the same seat grid.
// Pure, no imports: safe for the page, the game and Node tests.

/** "+1 Summon" order of the extra seats (seats 1-3 of each line are always open; then front 4, mid 4, back 4, front 5, mid 5,
 *  back 5). Since 2026-10-31 (user: "ถ้ามี +1 Summon ให้ผู้เล่นเลือกเองว่าจะปลดช่องไหน") this is only the DEFAULT for saves where the
 *  player never chose: each Summon point unlocks ONE extra seat the player picks (profile.armyUnlocked = ['front:3', ...] in the
 *  order they were opened). 9 base seats + 1 per point, max 15. */
export const SEAT_RANK = { front: [0, 0, 0, 1, 4], mid: [0, 0, 0, 2, 5], back: [0, 0, 0, 3, 6] };
export const SEAT_ROWS = ['back', 'mid', 'front'];   // the page's order
export const EXTRA_SEATS = ['front:3', 'mid:3', 'back:3', 'front:4', 'mid:4', 'back:4'];   // the SEAT_RANK order
export const MAX_UNLOCK = EXTRA_SEATS.length;   // 6: 9 + 6 = 15
const pts = (n) => Math.max(0, Math.min(MAX_UNLOCK, Math.floor(+n || 0)));
/** The extra seats open now: the player's picks (oldest first) cut to the points he has (the NEWEST close first when points
 *  drop), or - never chosen (chosen not an array) - the old fixed order. */
export function unlockedSeats(points, chosen) {
  const n = pts(points);
  if (!Array.isArray(chosen)) return EXTRA_SEATS.slice(0, n);
  return [...new Set(chosen.filter((key) => EXTRA_SEATS.includes(key)))].slice(0, n);
}
/** Set of open seat keys 'k:i' (the 9 base seats + the unlocked ones). */
export function openSeats(points, chosen) {
  const out = new Set();
  for (const k of SEAT_ROWS) for (let i = 0; i < 3; i++) out.add(`${k}:${i}`);
  for (const key of unlockedSeats(points, chosen)) out.add(key);
  return out;
}
/** Is seat i of line k open? `open` = a Set from openSeats (or a plain number of points = the default order). */
export const seatOpen = (i, k, open) => (i < 3 ? true : (typeof open === 'object' && open ? open : openSeats(open, null)).has(`${k}:${i}`));

/** The seat grid {back, mid, front: [id | null] x5} as the army page shows it: each general in his saved seat (profile.armySeats)
 *  when it is open and he is still in that line's list (profile.army), else the first free open seat of his line; a general
 *  with no open seat left in his line is not in the army (the page drops him the same way). ok(id) = may stand in the army. */
export function seatGrid(army, seats, open, ok = () => true) {
  const grid = {}, seen = new Set();
  for (const k of SEAT_ROWS) {
    const ids = (army && Array.isArray(army[k])) ? army[k] : [], S = seats && Array.isArray(seats[k]) ? seats[k] : null;
    const g = grid[k] = [null, null, null, null, null];
    if (S) S.slice(0, 5).forEach((id, i) => { if (id && seatOpen(i, k, open) && ids.includes(id) && !seen.has(id) && ok(id)) { g[i] = id; seen.add(id); } });
    for (const id of ids) {
      if (!id || seen.has(id) || !ok(id)) continue;
      if (S && S.includes(id)) continue;   // his saved seat is closed now (Summon points dropped): back to the roster, not another seat
      const i = [0, 1, 2, 3, 4].find((j) => seatOpen(j, k, open) && !g[j]);
      if (i == null) break;
      g[i] = id; seen.add(id);
    }
  }
  return grid;
}

export const seatOf = (grid, id) => { for (const k of SEAT_ROWS) { const i = grid[k].indexOf(id); if (i >= 0) return [k, i]; } return null; };

/** A hero who must stand in the army (the general the player steers, the job hero) but has no seat: he takes a FREE open seat
 *  in the line with the most room (ties: middle, front, back) - nobody moves. Every open seat taken: he takes the last seat of
 *  the middle line (else front / back) from a general not in `keep`, who goes back to the roster. Mutates grid.
 *  -> {k, i, bumped: id | null} or null (already seated / nothing to do). */
export function placeForced(grid, id, open, keep = []) {
  if (!id || seatOf(grid, id)) return null;
  const free = (k) => [0, 1, 2, 3, 4].filter((i) => seatOpen(i, k, open) && !grid[k][i]);
  let best = null;
  for (const k of ['mid', 'front', 'back']) { const n = free(k).length; if (n && (!best || n > free(best).length)) best = k; }
  if (best) { const i = free(best)[0]; grid[best][i] = id; return { k: best, i, bumped: null }; }
  for (const k of ['mid', 'front', 'back']) {
    for (let i = 4; i >= 0; i--) {
      if (!seatOpen(i, k, open) || keep.includes(grid[k][i])) continue;
      const bumped = grid[k][i]; grid[k][i] = id; return { k, i, bumped };
    }
  }
  return null;
}
