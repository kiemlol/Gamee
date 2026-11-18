// GENERAL GACHA (user 2026-10-30: "อยากได้ระบบสุ่มกาชา" -> "สวยทำทุกแบบเลย"): pull database generals with Star Tokens.
//   tiers from the hero database price (data/heroes_db.js SellHero): 120 = SSR (rainbow), 80 = SS (gold), 30 / 50 = A (red)
//   (renamed from SSR / SR / R, user 2026-10-30: "ตั๋ว ระดับแลก ssr สีรุ้ง / ss สีทอง / a สีแดง")
//   rates SSR 3% · SS 15% · A 82%; a 10-pull holds at least one SS; the 80th pull without an SSR is an SSR (profile.gacha.pity)
//   each result is a GENERAL 30% or a TICKET of that tier 70% ("ไม่ให้ได้ขุนพลตลอดแต่จะได้ ตั๋ว ที่สามารถเอาไปแลกขุนพลได้แทน"):
//   a ticket buys any general of its tier the adventurer does not own yet (gachaExchange); a general already owned -> Silver Tokens
// FREE_TEST (user 2026-10-30: "ใช้ star token 0 ก่อน ... ยังไม่ได้ตัวจริงเพราะเทส"): pulls are free and only SHOW the results -
// no general, ticket, Silver Token or pity is kept. LIVE since 2026-10-31 ("ราคา 1 ครั้ง 100 star token 10 ครั้ง 900"):
// FREE_TEST = false, prices / pity from GAME_RULES (data/config.js gachaRules, หลังบ้าน Rules tab 'Gacha'), entry = MyBook of Misa.
// The five summon looks (scenes/gacha.js) only change the show, never the odds.
import { GACHA, FREE_TEST, ODDS, TIERS, TICKET_COST, FEATURED_TIER, FEATURED_DEFAULT, gachaPool, featuredOf, priceFor, rollBatch, gachaDay as dayKey } from './gacha_rules.js';
export * from './gacha_rules.js';
import { grantHero, grantCopy, heroUnlocked, addStars, heroLoaned } from './profile.js';
import { markGacha } from './market_heroes.js';   // gacha generals may be sold in the market (2026-11-06)
import { GIFT_SSR_HEROES } from './mail.js';   // the free-test cleanup must never offer to take back the mailed SSR gift generals

/** RATE UP (user 2026-10-30: "เอาการ์ดจูล่งทางซ้ายกลับมา ให้กดเลือกได้ว่า จะให้เพิ่มเลทเป็นตัวไหน"; 2026-10-31: SS generals only, 5%):
 *  the adventurer picks one SS general (profile.gacha.featured, default Zhao Yun); an old saved SSR pick falls back to the default. */
export function setFeatured(game, p, id) { if (!p || !gachaPool()[FEATURED_TIER].includes(id)) return false; gachaState(p).featured = id; if (game && game.persist) game.persist(); return true; }
/** Every rate for the "ดูเรท" panel, computed from ODDS / TICKET_COST / the pool sizes (% of all pulls).
 *  -> {rows: [{k, kind, feat, pct, n, each}], tier: {SSR, SS, A} totals, featured, pity, cost} */
export function gachaRates(p) {
  const P = gachaPool(), feat = featuredOf(p), rows = [];
  for (const o of ODDS) {
    const [k, kind, pct, f] = o;
    const n = kind === 'ticket' ? 0 : f === 'feat' ? 1 : P[k].length - (k === FEATURED_TIER ? 1 : 0);
    rows.push({ k, kind, feat: f === 'feat', pct, n, each: n ? pct / n : 0 });
  }
  const tier = {}; for (const k of TIERS) tier[k] = ODDS.filter((o) => o[0] === k).reduce((a, o) => a + o[2], 0);
  return { rows, tier, featured: feat, pity: GACHA.pity, cost: TICKET_COST, pool: P };
}
export function gachaState(p) {
  const g = p.gacha && typeof p.gacha === 'object' ? p.gacha : (p.gacha = {});
  g.pity = Math.max(0, Math.floor(+g.pity || 0)); g.pulls = Math.max(0, Math.floor(+g.pulls || 0));
  g.tickets = Object.assign({ SSR: 0, SS: 0, A: 0 }, g.tickets && typeof g.tickets === 'object' ? g.tickets : {});
  for (const [o, n] of [['SR', 'SS'], ['R', 'A']]) if (o in g.tickets) { g.tickets[n] = (+g.tickets[n] || 0) + Math.max(0, Math.floor(+g.tickets[o] || 0)); delete g.tickets[o]; }   // the 2026-10-30 tier names SSR / SR / R
  for (const k of TIERS) g.tickets[k] = Math.max(0, Math.floor(+g.tickets[k] || 0));
  return g;
}
const TEST = { pity: 0 };   // FREE_TEST pity (kept in memory only)
export function pityLeft(p) { return Math.max(0, GACHA.pity - (FREE_TEST ? TEST.pity : gachaState(p).pity)); }

/** MISA'S BOND PRICE (user 2026-10-31: "เมื่อความสัมพันเพิ่มจะได้ลดราคาตั๋วกาชาลง"): the GAME_RULES price minus Misa's friendship %
 *  (default 0 / 5 / 10 / 15 / 20 for Lv 0..4, rounded to whole tokens: x10 900 -> 855 / 810 / 765 / 720), and at her free level
 *  (default Lv 4) the first x1 of each local day costs nothing. -> {cost, base, pct, free, lv} */
export function gachaPrice(p, n = 1, now = Date.now()) { return priceFor(p, n, now, p ? gachaState(p).freeDay : null); }
/** Pull n (1 or 10). -> {ok, msg?, res: [{kind: 'hero'|'ticket', k, id?, isNew, silver}], silver, test}. Pays, grants, saves. */
export function gachaPull(game, p, n = 1, rand = Math.random) {
  if (!p) return { ok: false, msg: 'no profile' };
  const now = Date.now(), price = gachaPrice(p, n, now), cost = price.cost;
  if ((+p.stars || 0) < cost) return { ok: false, reason: 'stars', msg: `Star Token ไม่พอ (ต้องใช้ ${cost} มีอยู่ ${Math.floor(+p.stars || 0)})` };
  const st = FREE_TEST ? TEST : gachaState(p);
  if (cost) addStars(p, -cost);
  const res = rollBatch(st, n, featuredOf(p), rand);
  let silver = 0;
  for (const r of res) {
    if (r.kind === 'ticket') { if (!FREE_TEST) st.tickets[r.k]++; continue; }
    if (FREE_TEST) continue;   // test: show only
    // a general you own already = a REAL extra copy with its own freshly rolled, different traits (user 2026-10-31:
    // "สุ่มตัวดรอปตัวซ้ำกันได้ไม่มีปัญหา แต่ละตัวจะสุ่ม trait ติดตัวที่ไม่เหมือนกัน"; was Silver Tokens) - profile.js grantCopy
    const g = grantCopy(p, r.id); r.isNew = !!(g && g.ok && !g.copy); r.copy = !!(g && g.copy); r.count = g && g.count;
    if (g && g.ok) markGacha(p, g.copy ? g.id : r.id);   // this general came out of the gacha: it may be sold in the market
  }
  if (!FREE_TEST && price.free) st.freeDay = dayKey(now);   // Misa's free daily x1 is used
  if (!FREE_TEST) { st.pulls += n; st.testCleanDone = true; if (silver && game && game.save) game.save.feathers = (+game.save.feathers || 0) + silver; }
  if (game && game.persist) game.persist();
  return { ok: true, res, silver, cost, price, test: FREE_TEST };
}

/** Generals a ticket of `tier` can buy: [{id, owned}]. */
export function exchangeList(p, tier) { return (gachaPool()[tier] || []).map((id) => ({ id, owned: heroUnlocked(p, id) && !heroLoaned(p, id) })); }
/** Trade tickets of `tier` for general `id`; owning him already is fine = an extra copy with its own different traits (user 2026-10-31). -> {ok, msg?, copy, count} */
export function gachaExchange(game, p, tier, id) {
  const st = gachaState(p);
  const need = TICKET_COST[tier] || 1;
  if (!TICKET_COST[tier]) return { ok: false, msg: 'ไม่มีตั๋วระดับนี้' };
  if (!((st.tickets[tier] || 0) >= need)) return { ok: false, reason: 'tickets', msg: `ตั๋ว ${tier} ไม่พอ (ต้องใช้ ${need} ใบ มีอยู่ ${st.tickets[tier] || 0})` };
  if (!(gachaPool()[tier] || []).includes(id)) return { ok: false, msg: 'แลกตัวนี้ด้วยตั๋วนี้ไม่ได้' };
  const g = grantCopy(p, id); if (!g || !g.ok) return { ok: false, msg: 'แลกไม่สำเร็จ' };
  markGacha(p, g.copy ? g.id : id);   // a ticket exchange is the gacha too
  st.tickets[tier] -= need;
  if (game && game.persist) game.persist();
  return { ok: true, copy: !!g.copy, count: g.count };
}

/** Generals the first gacha build granted during the free test (bug 2026-10-30: "อ่าวทำไมลองสุ่มแล้วได้ตัวจริงๆเข้าทัพ"): the newest
 *  entries of profile.unlockedHeroes that are gacha generals, not Chapter 1 recruits, at most profile.gacha.pulls. The scene asks first. */
export function testGrantCandidates(p) {
  const g = p && p.gacha; if (!g || g.testCleanDone || !(g.pulls > 0) || !Array.isArray(p.unlockedHeroes)) return [];
  const P = gachaPool(), inPool = new Set([...P.SSR, ...P.SS, ...P.A]), c = p.ch1 || {};
  const keep = new Set([...(c.joined || []), ...(c.recruits || []), ...(Array.isArray(p.captives) ? p.captives.map((x) => x && (x.id || x)) : [])]);
  const out = [];
  for (let i = p.unlockedHeroes.length - 1; i >= 0 && out.length < g.pulls; i--) {
    const id = p.unlockedHeroes[i];
    if (GIFT_SSR_HEROES.includes(id)) continue;   // a mail gift granted after the test: skip it, keep looking further back
    if (!inPool.has(id) || keep.has(id)) break;
    out.push(id);
  }
  return out;
}
/** Take those generals back (their gear stays in the bag) and reset the test counters. */
export function revertTestGrants(game, p, ids) {
  if (p && Array.isArray(p.unlockedHeroes)) p.unlockedHeroes = p.unlockedHeroes.filter((id) => !ids.includes(id));
  const g = gachaState(p); g.testCleanDone = true; g.pulls = 0; g.pity = 0;
  if (game && game.persist) game.persist();
}
export function skipTestRevert(game, p) { gachaState(p).testCleanDone = true; if (game && game.persist) game.persist(); }

/** DEV / test path only (tools/gacha_live_*.mjs, ?scene=gacha&gachadev=1): give a TEST profile Star Tokens / tickets.
 *  Never called by gameplay - battles never give Star Tokens (premium). */
export function gachaDevGrant(game, p, { stars = 0, tickets = {} } = {}) {
  if (!p) return false;
  if (stars) addStars(p, stars);
  const st = gachaState(p); for (const k of TIERS) st.tickets[k] = Math.max(0, (st.tickets[k] || 0) + (Math.floor(+tickets[k]) || 0));
  if (game && game.persist) game.persist();
  return true;
}
