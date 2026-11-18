// MYBOOK logic (data/mybook.js; screen scenes/mybook.js; camp station + Misa scenes/hub_mybook.js). Pure + Node-safe.
// Save: profile.mybook = {unlocked: [bookId], bought: [{hero, book, cost, cur, at}], mark: 'YYYY-MM-DD' (Daily Bookmark)}.
// Currencies: 'moon' = game.save.feathers (Silver Tokens, shared by the save), 'star' = profile.stars (Star Tokens).
//   bookState(p)                 repaired profile.mybook
//   isOpen(p, bookId)            free book or unlocked by this adventurer
//   unlockCost(p, book)          {cost, currency} after Misa's perk (null = free book)
//   unlockBook(game, p, bookId)  -> {ok, msg, reason: 'open'|'tokens'|'none', cost, currency}
//   priceOf(p, book, heroId)     -> {cost, base, currency, disc}
//   heroState(game, p, bookId, heroId) -> 'owned' | 'locked' (book closed) | 'short' (not enough) | 'buy'
//   buyHero(game, p, bookId, heroId)   -> {ok, msg, reason, cost, currency, starBack}
//   bookInfo(game, p)            shelf rows for the UI
//   claimBookmark(game, p, now)  Misa's Daily Bookmark perk (Silver Tokens once per local day)
import { BOOKS, bookById, CURRENCIES, rowCurrency, unlockRule, misaPerkOf, MAX_BOOK_PRICE } from '../data/mybook.js';
import { heroUnlocked, grantHero, addStars, heroLoaned } from './profile.js';
import { HEROES, heroDisabled } from '../data/heroes.js';
import { questEvent } from './quest_events.js';

const int = (v) => Math.max(0, Math.floor(+v || 0));
const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const persist = (game) => { if (game && game.persist) game.persist(); };

/** profile.mybook (created / repaired on use). */
export function bookState(p) {
  if (!p) return { unlocked: [], bought: [], mark: '' };
  const m = p.mybook && typeof p.mybook === 'object' && !Array.isArray(p.mybook) ? p.mybook : (p.mybook = {});
  m.unlocked = [...new Set((Array.isArray(m.unlocked) ? m.unlocked : []).filter((id) => typeof id === 'string'))];
  m.bought = (Array.isArray(m.bought) ? m.bought : []).filter((r) => r && typeof r.hero === 'string').slice(-200);
  m.mark = typeof m.mark === 'string' ? m.mark : '';
  return m;
}

// ------------------------------------------------------------------ wallet
/** Balance of a currency for this adventurer. */
export function walletOf(game, p, cur) {
  if (cur === 'star') return int(p && p.stars);
  return int(game && game.save && game.save.feathers);
}
function spend(game, p, cur, n) {
  n = int(n);
  if (walletOf(game, p, cur) < n) return false;
  if (cur === 'star') p.stars = int(p.stars) - n;
  else game.save.feathers = int(game.save.feathers) - n;
  return true;
}
export function addCurrency(game, p, cur, n) {
  if (cur === 'star') return addStars(p, n);
  if (game && game.save) game.save.feathers = int(game.save.feathers) + int(n);
  return walletOf(game, p, cur);
}

// ------------------------------------------------------------------ books
export function isOpen(p, bookId) {
  const b = bookById(bookId);
  if (!b) return false;
  return !unlockRule(b) || bookState(p).unlocked.includes(b.id);
}
/** Unlock price after Misa's friendship perk; null for a free book. */
export function unlockCost(p, book) {
  const r = unlockRule(book);
  if (!r) return null;
  const cut = misaPerkOf(p).unlockCut || 0;
  return { cost: Math.max(0, Math.round(r.cost * (1 - cut))), base: r.cost, currency: r.currency };
}
export function unlockBook(game, p, bookId) {
  const b = bookById(bookId);
  if (!b || !p) return { ok: false, reason: 'none', msg: 'No such book.' };
  if (isOpen(p, bookId)) return { ok: false, reason: 'open', msg: 'This book is already open.' };
  const c = unlockCost(p, b);
  if (!spend(game, p, c.currency, c.cost)) return { ok: false, reason: 'tokens', msg: `Not enough ${CURRENCIES[c.currency].name} (${c.cost} needed).`, cost: c.cost, currency: c.currency };
  bookState(p).unlocked.push(b.id);
  persist(game);
  return { ok: true, msg: `${b.title} unlocked!`, cost: c.cost, currency: c.currency };
}

// ------------------------------------------------------------------ heroes
export function rowOf(book, heroId) { return book ? book.heroes.find((h) => h.id === heroId) || null : null; }
/** Price of a hero in a book after Misa's discount: {cost, base, currency, disc}. */
export function priceOf(p, book, heroId) {
  const row = rowOf(book, heroId);
  if (!row) return null;
  const base = Math.max(1, Math.min(MAX_BOOK_PRICE, int(row.price) || 1)), disc = misaPerkOf(p).disc || 0;
  return { cost: disc ? Math.max(1, Math.round(base * (1 - disc))) : base, base, currency: rowCurrency(book, row), disc };
}
/** Heroes of a book that exist in this build (data rows may name a hero not installed yet). */
export function bookHeroes(book) { return book ? book.heroes.filter((h) => HEROES[h.id] && !heroDisabled(h.id)) : []; }
export function heroState(game, p, bookId, heroId) {
  const b = bookById(bookId);
  if (heroUnlocked(p, heroId) && !heroLoaned(p, heroId)) return 'owned';   // TEST LOAN: a lent hero can still be bought (then kept for good)
  if (!isOpen(p, bookId)) return 'locked';
  const pr = priceOf(p, b, heroId);
  return pr && walletOf(game, p, pr.currency) >= pr.cost ? 'buy' : 'short';
}
export function buyHero(game, p, bookId, heroId) {
  const b = bookById(bookId), row = rowOf(b, heroId);
  if (!p || !b || !row || !HEROES[heroId]) return { ok: false, reason: 'none', msg: 'That hero is not in this book.' };
  if (heroUnlocked(p, heroId) && !heroLoaned(p, heroId)) return { ok: false, reason: 'owned', msg: `${HEROES[heroId].name} is already yours!` };   // lent (TEST LOAN): buying keeps him
  if (!isOpen(p, bookId)) return { ok: false, reason: 'locked', msg: 'Unlock this book first.' };
  const pr = priceOf(p, b, heroId);
  if (!spend(game, p, pr.currency, pr.cost)) return { ok: false, reason: 'tokens', msg: `Not enough ${CURRENCIES[pr.currency].name} (${pr.cost} needed).`, cost: pr.cost, currency: pr.currency };
  const g = grantHero(p, heroId);
  if (!g.ok) { addCurrency(game, p, pr.currency, pr.cost); return { ok: false, reason: 'owned', msg: `${HEROES[heroId].name} is already yours!` }; }   // (cannot happen: refund)
  let starBack = 0;
  const perk = misaPerkOf(p);
  if (pr.currency === 'star' && perk.starBack) { starBack = perk.starBack; addStars(p, starBack); }
  bookState(p).bought.push({ hero: heroId, book: b.id, cost: pr.cost, cur: pr.currency, at: Date.now() });
  try { questEvent(p, 'mybook', 1); } catch (e) { /* quests are optional */ }
  persist(game);
  return { ok: true, msg: `${HEROES[heroId].name} joins your heroes!`, cost: pr.cost, currency: pr.currency, starBack, weaponUid: g.weaponUid };
}

/** Shelf rows: [{book, open, unlock: {cost, base, currency}|null, owned, total, canUnlock}] */
export function bookInfo(game, p) {
  return BOOKS.map((b) => {
    const hs = bookHeroes(b), owned = hs.filter((h) => heroUnlocked(p, h.id)).length, open = isOpen(p, b.id), u = unlockCost(p, b);
    return { book: b, open, unlock: u, owned, total: hs.length, canUnlock: !open && !!u && walletOf(game, p, u.currency) >= u.cost };
  });
}

// ------------------------------------------------------------------ Misa's Daily Bookmark
export function bookmarkReady(p, now = Date.now()) { return (misaPerkOf(p).daily || 0) > 0 && bookState(p).mark !== dayKey(now); }
export function claimBookmark(game, p, now = Date.now()) {
  const n = misaPerkOf(p).daily || 0;
  if (!n) return { ok: false, msg: 'Become friends with Misa to get a Daily Bookmark.' };
  const m = bookState(p), day = dayKey(now);
  if (m.mark === day) return { ok: false, msg: 'Come back tomorrow for a new bookmark.' };
  m.mark = day;
  addCurrency(game, p, 'moon', n);
  persist(game);
  return { ok: true, n, msg: `Daily Bookmark: +${n} Silver Tokens` };
}

/** Debug / shots (?mybookdemo=1): tokens to spend + one book unlocked + a couple of heroes owned. */
export function mybookDemo(game, p, spec = '1') {
  if (!p || !game) return;
  game.save.feathers = Math.max(int(game.save.feathers), 2400);
  if (int(p.stars) < 120) p.stars = 120;
  if (spec !== 'fresh') { const m = bookState(p); if (!m.unlocked.includes('book2')) m.unlocked.push('book2'); }
  if (spec === 'all') { const m = bookState(p); for (const b of BOOKS) if (!m.unlocked.includes(b.id)) m.unlocked.push(b.id); }   // stills: every book open
  persist(game);
}
