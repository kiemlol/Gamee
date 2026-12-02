// MAILBOX (camp UI v2). Pure + Node-safe (no DOM). Letters live in the adventurer's profile:
//   profile.mail = [{id, from, title, body, items: [{id, n}], gold, stars, at (ms), read, claimed}]   (newest first)
// API (also used by the online / PVP agent):
//   mailOf(p)                     -> the (repaired) list
//   addMail(p, msg)               -> the stored letter, or null when a letter with that id is already there (merge by id)
//   claimMail(game, p, id)        -> {ok, reason, got [{id,n}], lost [{id,n}], gold, stars}; items go through the normal
//                                    inventory path (inventory.grantLoot -> NEW badges); items that do not fit wait in
//                                    m.left (claimed stays false, gold / stars paid once: m.paid) so nothing is lost
//   claimAllMail(game, p)         -> {n (letters claimed), got, lost, gold, stars}
//   unreadCount(p) / unclaimedCount(p) / markRead(p, id) / hasRewards(m)
//   fetchServerMail(game, opts)   -> Promise<{ok, added, reason}>: GET /api/mail (online accounts; the PVP agent serves it)
//                                    with the account token; 404 / offline / not logged in = {ok:false} silently.
//                                    Accepted bodies: [letter...] or {mail: [letter...]}; merged by id ('srv:' prefix).
//   seedWelcomeMail(p, now)       -> the one-time welcome letter (camp entry)
//   seedGiftMail(p, now) / seedGiftMailAll(game) -> one-time GIFT letters (GIFT_LETTERS) for adventurers made on / before a
//                                    cutoff (giftEligible); remembered in p.giftsSeeded; camp entry + every save load (main.js)
// HERO attachments (user 2026-10-31 "แจกขุนพล SSR ในเมล"): a letter may carry heroes: [heroId...]; claiming grants each
// one ONCE via profile.grantCopy (owned already = a real extra copy with its own traits), noteNewHeroes(p, ids, 'mail').
// Body / title text written here is English in the data and translated with i18n tr() when drawn (th_camp_ui.js).
import { grantLoot, addPet } from './inventory.js';
import { PETS } from '../data/pets.js';
import { addGold, addStars, activeProfile, profiles, grantCopy, noteNewHeroes } from './profile.js';
import { GIFT_SSR_CUTOFF, GIFT_SSR_HEROES } from '../data/config.js';

export const MAIL_MAX = 60;           // oldest claimed letters are dropped past this
export const MAIL_FROM_CAMP = 'Camp Post';
/** Letters authored by the game (Thai in src/i18n/th_camp_ui.js). */
export const MAIL_TEXT = {
  welcomeTitle: 'Welcome to the camp!',
  welcomeBody: 'Every adventurer gets a little gift on the first day. Take these and go shine!',
  bagTitle: 'Kept for you',
  bagBody: 'Your bag was full, so we kept these items safe for you. Claim them when you have room.',
  giftSsrTitle: 'Gift: 20 SSR Generals',
  giftSsrBody: 'Thank you for playing with us! Here are all 20 new SSR generals. Press Claim to welcome them all to your army.',
};
/** The 20 SSR generals made on 2026-10-31 (heroes_db.js Class SSR = game/gacha.js gachaPool().SSR on that day). */
export { GIFT_SSR_HEROES };
/** One-time gift letters. cutoff = only adventurers created on / before it (data/config.js); seeded once per profile. */
export const GIFT_LETTERS = [
  { id: 'gift_ssr_20261031', cutoff: GIFT_SSR_CUTOFF, title: MAIL_TEXT.giftSsrTitle, body: MAIL_TEXT.giftSsrBody, heroes: GIFT_SSR_HEROES },
];

// Letters taken back (user 2026-11-05: "เอาจดหมายที่แจกสัตว์เลี้ยงทุกตัวออก"): gone from every mailbox when the save loads. Pets already claimed stay.
const REMOVED_LETTERS = new Set(['test_pets_20261031']);
const num = (v) => Math.max(0, Math.floor(+v || 0));
const TICKET_TIERS = ['SSR', 'SS', 'A'];
/** A letter's gacha tickets, cleaned: {SS: 6} (only tiers > 0). */
function ticketMap(v) { const o = {}; for (const k of TICKET_TIERS) { const n = Math.min(999, num(v && v[k])); if (n > 0) o[k] = n; } return o; }
export function ticketTotal(m) { const t = m && m.tickets; let n = 0; if (t) for (const k of TICKET_TIERS) n += num(t[k]); return n; }
/** A letter attachment: a stack {id, n} or a whole equipment piece (player mail keeps base, +level, options). */
function fixEntry(e) {
  if (!e || typeof e !== 'object') return null;
  if (typeof e.base === 'string' && e.base) {
    const g = { base: e.base, slot: String(e.slot || ''), rarity: String(e.rarity || 'common'), stats: Object.assign({}, e.stats && typeof e.stats === 'object' ? e.stats : {}) };
    if (+e.plus > 0) g.plus = Math.min(99, Math.floor(+e.plus));
    if (Array.isArray(e.opts) && e.opts.length) g.opts = e.opts.slice(0, 4).map((o) => (o && typeof o === 'object' ? { k: String(o.k), v: +o.v || 0 } : null));
    return g;
  }
  return e.id != null ? { id: String(e.id), n: Math.max(1, num(e.n == null ? 1 : e.n)) } : null;
}
function fixLetter(m) {
  if (!m || typeof m !== 'object' || m.id == null) return null;
  return {
    id: String(m.id), from: String(m.from || MAIL_FROM_CAMP), title: String(m.title || 'Letter'), body: String(m.body || ''),
    items: Array.isArray(m.items) ? m.items.map(fixEntry).filter(Boolean) : [],
    gold: num(m.gold), stars: num(m.stars), at: +m.at || Date.now(), read: !!m.read, claimed: !!m.claimed,
    ...(m.paid ? { paid: true } : {}), ...(Array.isArray(m.left) && m.left.length ? { left: m.left.map(fixEntry).filter(Boolean) } : {}),
    ...(m.claimedAt ? { claimedAt: +m.claimedAt } : {}),
    // GACHA PICK TICKETS (2026-11-20, the CBT -> OBT compensation): {SS: n} raw gacha tickets. The server owes them
    // (wallet creditTickets); claiming puts them in profile.gacha.tickets and the next save gets the real number back.
    ...(m.kind !== 'player' && m.tickets && typeof m.tickets === 'object' ? { tickets: ticketMap(m.tickets) } : {}),
    // hero attachments (game letters / server gifts only - never from a player letter)
    ...(m.kind !== 'player' && Array.isArray(m.pets) && m.pets.length ? { pets: m.pets.filter((x) => x && PETS[x.id]).map((x) => ({ id: String(x.id), n: Math.max(1, num(x.n == null ? 1 : x.n)) })) } : {}),
    ...(m.kind !== 'player' && Array.isArray(m.heroes) && m.heroes.length ? { heroes: [...new Set(m.heroes.filter((x) => typeof x === 'string' && x))].slice(0, 40) } : {}),
    // player mail (server/online.mjs POST /api/mail/send): sender's player code for Reply / Block
    ...(m.kind === 'player' ? { kind: 'player' } : {}), ...(typeof m.fromCode === 'string' && /^[A-Z2-9]{6}$/.test(m.fromCode) ? { fromCode: m.fromCode } : {}),
    ...(typeof m.fromId === 'string' ? { fromId: m.fromId.slice(0, 16) } : {}),
  };
}
export function mailOf(p) {
  if (!p) return [];
  if (!Array.isArray(p.mail)) p.mail = [];
  if (!p._mailFixed) {
    p.mail = p.mail.map(fixLetter).filter((m) => m && !REMOVED_LETTERS.has(m.id));
    Object.defineProperty(p, '_mailFixed', { value: true, enumerable: false, configurable: true, writable: true });
  }
  return p.mail;
}
export function hasRewards(m) { return !!m && ((m.items && m.items.length) || (m.heroes && m.heroes.length) || (m.pets && m.pets.length) || ticketTotal(m) > 0 || m.gold > 0 || m.stars > 0); }
export function addMail(p, msg) {
  const list = mailOf(p), m = fixLetter(Object.assign({ id: 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36) }, msg));
  if (!m || list.some((x) => x.id === m.id)) return null;
  if (!hasRewards(m)) m.claimed = true;   // a plain letter has nothing to claim
  list.unshift(m);
  list.sort((a, b) => b.at - a.at);
  while (list.length > MAIL_MAX) {
    const k = list.map((x) => x.claimed && x.read).lastIndexOf(true);
    if (k < 0) break;
    list.splice(k, 1);
  }
  return m;
}
export function mailById(p, id) { return mailOf(p).find((m) => m.id === String(id)) || null; }
export function unreadCount(p) { return mailOf(p).filter((m) => !m.read).length; }
export function unclaimedCount(p) { return mailOf(p).filter((m) => !m.claimed && hasRewards(m)).length; }
export function markRead(p, id) { const m = mailById(p, id); if (m && !m.read) { m.read = true; return true; } return false; }

export function claimMail(game, p, id) {
  const m = mailById(p, id);
  if (!m) return { ok: false, reason: 'missing', got: [], lost: [], gold: 0, stars: 0, heroes: [] };
  m.read = true;
  if (m.claimed || !hasRewards(m)) { m.claimed = true; return { ok: false, reason: 'claimed', got: [], lost: [], gold: 0, stars: 0, heroes: [] }; }
  // gold / stars / heroes are paid once (m.paid); items that did not fit wait in m.left (the original m.items stay for display)
  const gold = m.paid ? 0 : m.gold, stars = m.paid ? 0 : m.stars;
  if (gold) addGold(p, gold);
  if (stars) addStars(p, stars);
  const heroes = [];
  if (!m.paid && m.heroes) {
    for (const hid of m.heroes) { const g = grantCopy(p, hid); if (g && g.ok) heroes.push({ id: hid, copy: !!g.copy }); }
    if (heroes.length) noteNewHeroes(p, heroes.map((h) => h.id), 'mail');
  }
  const pets = [];
  if (!m.paid && m.pets) for (const e of m.pets) if (addPet(game, p, e.id, e.n)) pets.push({ id: e.id, n: e.n });
  // gacha pick tickets: the server's wallet owes them (creditTickets), this only writes the number the save sends up
  const tickets = {};
  if (!m.paid && ticketTotal(m) > 0) {
    const g = p.gacha && typeof p.gacha === 'object' ? p.gacha : (p.gacha = {});
    const T = g.tickets && typeof g.tickets === 'object' ? g.tickets : (g.tickets = { SSR: 0, SS: 0, A: 0 });
    for (const k of TICKET_TIERS) { const n = num(m.tickets[k]); if (n > 0) { T[k] = num(T[k]) + n; tickets[k] = n; } }
  }
  m.paid = true;
  const want = Array.isArray(m.left) ? m.left : m.items;
  const r = want.length ? grantLoot(game, p, want) : { got: [], lost: [] };
  const left = r.lost.map(fixEntry).filter(Boolean);   // a gear piece that did not fit keeps its +level / options
  if (left.length) m.left = left; else delete m.left;
  m.claimed = left.length === 0;
  m.claimedAt = Date.now();
  if (game && game.persist) game.persist();
  return { ok: true, reason: m.claimed ? 'ok' : 'bagfull', got: r.got, lost: r.lost, gold, stars, heroes, pets, tickets };
}
export function claimAllMail(game, p) {
  const out = { n: 0, got: [], lost: [], gold: 0, stars: 0, heroes: [], pets: [], tickets: {} };
  for (const m of mailOf(p).slice()) {
    if (m.claimed || !hasRewards(m)) { m.read = true; continue; }
    const r = claimMail(game, p, m.id);
    if (!r.ok) continue;
    out.n++; out.gold += r.gold; out.stars += r.stars; out.got.push(...r.got); out.lost.push(...r.lost); out.heroes.push(...r.heroes); out.pets.push(...(r.pets || []));
    for (const k in r.tickets || {}) out.tickets[k] = (out.tickets[k] || 0) + r.tickets[k];
  }
  return out;
}

/** One-time welcome letter (a few Gold Tokens + supplies). */
export function seedWelcomeMail(p, now = Date.now()) {
  if (!p || p.mailWelcome) return null;
  p.mailWelcome = 1;
  return addMail(p, { id: 'welcome1', from: MAIL_FROM_CAMP, title: MAIL_TEXT.welcomeTitle, body: MAIL_TEXT.welcomeBody, gold: 300, items: [{ id: 'stamina_potion', n: 2 }, { id: 'wooden_box', n: 1 }], at: now });
}

/** Was this adventurer created on / before the cutoff (ISO string or ms)? Legacy saves (no createdAt when first loaded:
 *  profile.js marks them createdAtLegacy) are old players = eligible. */
export function giftEligible(p, cutoff) {
  if (!p) return false;
  const lim = typeof cutoff === 'number' ? cutoff : Date.parse(cutoff);
  if (!isFinite(lim)) return false;
  if (p.createdAtLegacy || !(+p.createdAt > 0)) return true;
  return +p.createdAt <= lim;
}
/** One-time gift letters (GIFT_LETTERS) for an eligible adventurer; each gift id is remembered in p.giftsSeeded (even
 *  when not eligible, so the answer never changes later). -> letters added now */
export function seedGiftMail(p, now = Date.now(), list = GIFT_LETTERS) {
  if (!p) return [];
  if (!Array.isArray(p.giftsSeeded)) p.giftsSeeded = [];
  const out = [];
  for (const L of list) {
    if (p.giftsSeeded.includes(L.id)) continue;
    p.giftsSeeded.push(L.id);
    if (!giftEligible(p, L.cutoff)) continue;
    const m = addMail(p, { id: L.id, from: MAIL_FROM_CAMP, title: L.title, body: L.body, heroes: (L.heroes || []).slice(), pets: (L.pets || []).slice(), items: (L.items || []).slice(), gold: L.gold || 0, at: now });
    if (m) out.push(m);
  }
  return out;
}
/** Every local adventurer (save load). -> number of letters added */
export function seedGiftMailAll(game, now = Date.now()) {
  let n = 0;
  for (const p of profiles(game)) n += seedGiftMail(p, now).length;
  return n;
}

/** Online account token, if the PVP / accounts agent has logged the player in (several shapes tolerated). */
export function accountToken(game) {
  const a = (game && (game.account || (game.save && game.save.account))) || null;
  return (a && (a.token || a.session)) || null;
}
/**
 * Pull server letters (GET /api/mail, Authorization: Bearer <token>) and merge them by id. Never throws.
 * opts {fetch (inject for tests), base ('' = same origin), p (profile; default the active one)}
 */
export async function fetchServerMail(game, opts = {}) {
  try {
    const p = opts.p || activeProfile(game);
    const f = opts.fetch || (typeof fetch === 'function' ? fetch : null);
    const token = opts.token || accountToken(game);
    if (!p || !f) return { ok: false, added: 0, reason: 'offline' };
    // no token in memory = a login kept only in the HttpOnly session cookie (bug 2026-10-29: "ของรางวัลจาก top rank ... ไม่มีรางวัลส่งมา" -
    // every server letter since 2026-10-24 waited undelivered): ask anyway with the cookie, the server answers 401 when logged out
    const res = await f((opts.base || String(globalThis.__BOH_API__ || '')) + '/api/mail', token ? { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' } : { credentials: 'same-origin', cache: 'no-store' });
    if (res && res.status === 401) return { ok: false, added: 0, reason: 'nologin' };
    if (!res || !res.ok) return { ok: false, added: 0, reason: 'http' + (res ? res.status : '') };
    const body = await res.json();
    const list = Array.isArray(body) ? body : body && Array.isArray(body.mail) ? body.mail : [];
    let added = 0;
    for (const raw of list) {
      if (!raw || raw.id == null) continue;
      const id = String(raw.id).startsWith('srv:') ? String(raw.id) : 'srv:' + raw.id;
      if (addMail(p, Object.assign({}, raw, { id }))) added++;
    }
    if (added && game.persist) game.persist();
    return { ok: true, added };
  } catch (e) { return { ok: false, added: 0, reason: 'error' }; }
}
