// SHRINE rules (camp meta upgrades paid with Silver Tokens = save.feathers; data in data/config.js GRACE*).
// The Shrine is a book of GRACE_PAGES pages. Page 1 is open from the start; page p (2..5) is opened once with
// GRACE_UNLOCK[p-1] Silver Tokens and only after page p-1 is unlocked AND complete (every line on it at its page cap).
// save.grace[id] = the line's total level. A line that starts on page s has Lv1-5 on page s, Lv6-10 on page s+1, ...
// Effects stack per level with the page's (softer) gain: graceValue(). Old saves (levels 0-5, no gracePages) = page 1.
import { GRACE, GRACE_ORDER, GRACE_MAX, GRACE_PAGES, GRACE_PAGE_COST, GRACE_UNLOCK, GRACE_FORTUNE_REROLLS } from '../data/config.js';

const lvOf = (v) => Math.max(0, Math.floor(+v || 0));
export const startPage = (id) => (GRACE[id] && GRACE[id].start) || 1;
/** Lines that exist on page p (the 6 core lines + every line that opened on p or earlier). */
export const linesOnPage = (p) => GRACE_ORDER.filter((id) => startPage(id) <= p);
/** Total level cap of a line once `pages` pages are open (0 if the line's page is still closed). */
export const levelCap = (id, pages = GRACE_PAGES) => Math.max(0, Math.min(GRACE_PAGES, pages) - startPage(id) + 1) * GRACE_MAX;
/** Highest possible level of a line (all pages open). */
export const lineMax = (id) => levelCap(id, GRACE_PAGES);
/** Page that holds level L (1-based) of a line. */
export const pageOfLevel = (id, L) => startPage(id) + Math.floor((Math.max(1, L) - 1) / GRACE_MAX);
/** Levels of a line drawn on page p: {base (total level before this page), have (0..5)}. */
export function pageLevels(id, lvl, p) {
  const base = (p - startPage(id)) * GRACE_MAX;
  return { base, have: base < 0 ? 0 : Math.max(0, Math.min(GRACE_MAX, lvOf(lvl) - base)) };
}
/** Silver Token price of level L (1-based) of a line. */
export function levelCost(id, L) {
  const p = pageOfLevel(id, L);
  const row = GRACE_PAGE_COST[p - 1];
  return row ? row[(Math.max(1, L) - 1) % GRACE_MAX] : Infinity;
}
/** Effect value (fraction, e.g. 0.36 = 36 %) of `lvl` levels of a line. */
export function graceValue(id, lvl) {
  const g = GRACE[id];
  if (!g) return 0;
  const n = Math.min(lvOf(lvl), lineMax(id));
  let v = 0;
  for (let L = 1; L <= n; L++) {
    const pp = g.perPage ? g.perPage[pageOfLevel(id, L) - 1] : g.per;
    v += pp != null ? pp : g.per || 0;
  }
  return Math.round(v * 10000) / 10000;
}
/** Extra rerolls per act from Fortune. */
export const fortuneRerolls = (lvl) => GRACE_FORTUNE_REROLLS.filter((t) => lvOf(lvl) >= t).length;

/** Make sure save.grace / save.gracePages are well formed (old saves: page 1, levels kept as they are). */
export function shrineOf(save) {
  if (!save.grace || typeof save.grace !== 'object') save.grace = {};
  const pages = Math.max(1, Math.min(GRACE_PAGES, Math.floor(+save.gracePages || 1)));
  save.gracePages = pages;
  for (const id of GRACE_ORDER) save.grace[id] = Math.min(lvOf(save.grace[id]), levelCap(id, pages));
  if (save.gracePriceV !== 2) { save.gracePriceV = 2; save.graceOld = Object.assign({}, save.grace); }   // what this save already owns was bought at the old prices (spentOnLevels)
  return save;
}
export const pagesOpen = (save) => Math.max(1, Math.min(GRACE_PAGES, Math.floor(+(save && save.gracePages) || 1)));
/** Every line on page p is at its page-p cap. */
export function pageComplete(save, p) {
  const gr = (save && save.grace) || {};
  return linesOnPage(p).every((id) => pageLevels(id, gr[id], p).have >= GRACE_MAX);
}
/** {have, total} levels bought on page p. */
export function pageProgress(save, p) {
  const gr = (save && save.grace) || {};
  let have = 0, total = 0;
  for (const id of linesOnPage(p)) { have += pageLevels(id, gr[id], p).have; total += GRACE_MAX; }
  return { have, total };
}
/** Unlock price of page p. */
export const unlockCost = (p) => (p >= 2 && p <= GRACE_PAGES ? GRACE_UNLOCK[p - 1] : 0);
/** Can page p be unlocked now? -> {ok, reason: 'open'|'skip'|'incomplete'|'tokens'|'none', cost, need} */
export function canUnlock(save, p) {
  const cost = unlockCost(p);
  if (p < 1 || p > GRACE_PAGES) return { ok: false, reason: 'none', cost };
  const open = pagesOpen(save);
  if (p <= open) return { ok: false, reason: 'open', cost };
  if (p > open + 1) return { ok: false, reason: 'skip', cost };
  if (!pageComplete(save, p - 1)) return { ok: false, reason: 'incomplete', cost };
  const have = lvOf(save.feathers);
  if (have < cost) return { ok: false, reason: 'tokens', cost, need: cost - have };
  return { ok: true, reason: '', cost };
}
/** Pay and open page p. -> canUnlock() result */
export function unlockPage(save, p) {
  const r = canUnlock(save, p);
  if (!r.ok) return r;
  save.feathers = lvOf(save.feathers) - r.cost;
  save.gracePages = p;
  return r;
}
/** Next level of a line: {ok, reason: 'max'|'locked'|'tokens', level, page, cost, need} */
export function canBuy(save, id) {
  const lvl = lvOf(save.grace && save.grace[id]);
  const L = lvl + 1, page = pageOfLevel(id, L);
  if (lvl >= lineMax(id)) return { ok: false, reason: 'max', level: L, page };
  if (page > pagesOpen(save)) return { ok: false, reason: 'locked', level: L, page };
  const cost = levelCost(id, L), have = lvOf(save.feathers);
  if (have < cost) return { ok: false, reason: 'tokens', level: L, page, cost, need: cost - have };
  return { ok: true, reason: '', level: L, page, cost };
}
export function buyLevel(save, id) {
  const r = canBuy(save, id);
  if (!r.ok) return r;
  save.feathers = lvOf(save.feathers) - r.cost;
  save.grace[id] = r.level;
  return r;
}
/** Silver Tokens spent on levels (refund value; page unlocks are permanent and never refunded). Levels bought before the 2026-11-04 price rise (save.graceOld) refund what they cost then: page 2+ was 1/5. */
export function spentOnLevels(save) {
  let t = 0;
  const old = save.graceOld || {};
  for (const id of GRACE_ORDER) { const l = Math.min(lvOf(save.grace && save.grace[id]), lineMax(id)); for (let L = 1; L <= l; L++) t += L <= (old[id] || 0) && pageOfLevel(id, L) > 1 ? levelCost(id, L) / 5 : levelCost(id, L); }
  return t;
}
/** Total price of page p: unlock + every level on it. */
export function pageTotalCost(p) {
  let t = unlockCost(p);
  for (const id of linesOnPage(p)) { const b = (p - startPage(id)) * GRACE_MAX; for (let k = 1; k <= GRACE_MAX; k++) t += levelCost(id, b + k); }
  return t;
}
