// ATpower = PvP energy (user 2026-10-20). profile.atpower = {cur, max: 20, last}: 20/20 for new and existing
// profiles (created on first access), +1 every real hour like Stamina (game/profile.js tickStamina), never above max by
// regen; ATpower potions / snacks (the former Stamina items - same ids) can fill it up to AT_CAP (99).
// One PvP match costs 1 ATpower. The commit point is the SERVER creating the match (search matched / revenge started):
// the server records an AT charge (server/online.mjs) and the client pays it once here (applyAtCharges, idempotent by
// charge id); cancelling a search or a server refusal costs nothing. 0 ATpower = no search / revenge (lobby + server).
// Pure + Node-safe.
export const AT_MAX = 20;
export const AT_CAP = 99;
export const AT_MS = 3600 * 1000;   // same as Stamina: +1 per real hour

/** Regenerate +1 per AT_MS since `last` (never above max via regen). Returns the atpower object. */
export function tickAt(p, now = Date.now()) {
  if (!p) return { cur: AT_MAX, max: AT_MAX, last: now };
  const a = p.atpower && typeof p.atpower === 'object' ? p.atpower : (p.atpower = { cur: AT_MAX, max: AT_MAX, last: now });
  a.max = AT_MAX;
  a.cur = Number.isFinite(+a.cur) ? Math.max(0, Math.min(AT_CAP, Math.floor(+a.cur))) : AT_MAX;
  if (!Number.isFinite(+a.last) || a.last > now) a.last = now;
  if (a.cur >= a.max) { a.last = now; return a; }
  const n = Math.floor((now - a.last) / AT_MS);
  if (n > 0) { a.cur = Math.min(a.max, a.cur + n); a.last = a.cur >= a.max ? now : a.last + n * AT_MS; }
  return a;
}
export function atNextMs(p, now = Date.now()) {
  const a = tickAt(p, now);
  return a.cur >= a.max ? 0 : Math.max(0, a.last + AT_MS - now);
}
export const atOf = (p) => tickAt(p).cur;
/** + / - ATpower (items, charges). -> new value */
export function addAt(p, n) {
  const a = tickAt(p);
  const wasFull = a.cur >= a.max;
  a.cur = Math.max(0, Math.min(AT_CAP, a.cur + Math.floor(+n || 0)));
  if (wasFull && a.cur < a.max) a.last = Date.now();   // regen starts counting when it drops below max
  return a.cur;
}
export const canPvp = (p) => !p || tickAt(p).cur >= 1;
