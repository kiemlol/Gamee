// The GACHA RULES with nothing but data under them, so the server rolls with exactly the same odds as the screen shows (split from game/gacha.js 2026-11-05: step 3 of the anti-cheat plan).
import { HEROES as DB } from '../data/heroes_db.js';
import { HEROES } from '../data/heroes.js';
import { DB_ROW } from '../mtw/db_battle.js';
import { gachaRules } from '../data/config.js';
import { misaPerkOf } from '../data/mybook.js';

export const FREE_TEST = false;
// ODDS (user 2026-10-31, real database, 3 tiers only): every pull is ONE of six results, % of all pulls (total 100):
//   SSR general 1 · SSR ticket 2 · SS general 50 · SS ticket 3 · A general 39 · A ticket 5
// RATE UP = SS only (user 2026-10-31: "ให้เลือกได้แค่ขุนพล SS ... เพิ่มเรทให้ขุนพลนั้น 5%"): the picked SS general is 5 of the SS 50
//   (row 4th field 'feat'); the other 45 are shared evenly by the rest of the SS generals. SSR generals are all even.
export const ODDS = [['SSR', 'hero', 1], ['SSR', 'ticket', 2], ['SS', 'hero', 5, 'feat'], ['SS', 'hero', 45], ['SS', 'ticket', 3], ['A', 'hero', 39], ['A', 'ticket', 5]];
export const GACHA = { get price1() { return FREE_TEST ? 0 : gachaRules().price1; }, get price10() { return FREE_TEST ? 0 : gachaRules().price10; }, rates: { SSR: 3, SS: 53 }, get pity() { return gachaRules().pity; } };   // rates = tier totals (SSR 1+2, SS 50+3) for the banner text; prices / pity live from GAME_RULES (หลังบ้าน)
/** Tickets needed for one general (user 2026-10-31: "ssr 2 ใบแลก 1 ssr, 3SS แลก 1SS, 4A แลก 1A"). */
export const TICKET_COST = { SSR: 2, SS: 3, A: 4 };
export const DUPE_SILVER = { SSR: 100, SS: 30, A: 10 };
export const FEATURED_TIER = 'SS', FEATURED_DEFAULT = 'zhaoyun';
export const FEATURED_RATE = ODDS.filter((o) => o[3] === 'feat').reduce((a, o) => a + o[2], 0);   // 5 (% of all pulls)
export function featuredOf(p) { const id = p && p.gacha && p.gacha.featured, L = gachaPool()[FEATURED_TIER]; return L.includes(id) ? id : L.includes(FEATURED_DEFAULT) ? FEATURED_DEFAULT : L[0]; }
export const TIERS = ['SSR', 'SS', 'A'];
export const RARITY = {
  SSR: { col: '#ff6ad0', col2: '#fff4ff', name: 'SSR', rainbow: true },
  SS: { col: '#ffc83a', col2: '#fff4c0', name: 'SS' },
  A: { col: '#ff4a3a', col2: '#ffd8d0', name: 'A' },
};
const TIER_OF_CLASS = { SSR: 'SSR', SS: 'SS', A: 'A' };   // the database Class (heroes_db.js); B / C / User are not in this gacha (user 2026-10-31: 3 tiers only)

let POOL = null;
/** {SSR: [heroId...], SS: [...], A: [...]} - every playable database general with art. */
export function gachaPool() {
  if (POOL) return POOL;
  POOL = { SSR: [], SS: [], A: [] };
  for (const id in DB_ROW) {
    const row = DB[DB_ROW[id]], h = HEROES[id];
    if (!row || !h || id.startsWith('cap_')) continue;   // story heroes too: the 20 SSR of 2026-10-31 are story heroes
    const t = TIER_OF_CLASS[row.Class];
    if (t) POOL[t].push(id);
  }
  return POOL;
}
export function tierOf(id) { const P = gachaPool(); return P.SSR.includes(id) ? 'SSR' : P.SS.includes(id) ? 'SS' : 'A'; }
function rollOne(st, rand) {
  st.pity++;
  let r = rand() * 100, o = ODDS[ODDS.length - 1];
  for (const x of ODDS) { if (r < x[2]) { o = x; break; } r -= x[2]; }
  let k = o[0], kind = o[1], feat = o[3] === 'feat';
  if (st.pity >= GACHA.pity && k !== 'SSR') { k = 'SSR'; kind = 'hero'; feat = false; }   // pity: the 80th pull without an SSR is an SSR general
  if (k === 'SSR') st.pity = 0;
  return { k, kind, feat };
}
const pick = (list, rand) => list[Math.floor(rand() * list.length)];

const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Price of n pulls for a player, with the day their free pull was last used. */
export function priceFor(p, n, now, freeDay) {
  const base = n >= 10 ? GACHA.price10 : GACHA.price1 * n;
  if (FREE_TEST) return { cost: 0, base: 0, pct: 0, free: false, lv: 0 };
  const m = misaPerkOf(p), free = n === 1 && m.free && !!p && freeDay !== dayKey(now);
  return { cost: free ? 0 : Math.max(0, Math.round((base * (100 - m.pct)) / 100)), base, pct: m.pct, free, lv: m.lv };
}
/** Roll n (changes st.pity). -> [{k, kind, feat, guar?, id?}] with hero ids filled in. */
export function rollBatch(st, n, fid, rand) {
  const P = gachaPool(), res = [];
  for (let i = 0; i < n; i++) res.push(rollOne(st, rand));
  if (n >= 10 && !res.some((r) => r.k !== 'A')) Object.assign(res[n - 1], { k: 'SS', kind: 'hero', feat: false, guar: true });   // a 10-pull always holds an SS or better
  for (const r of res) if (r.kind !== 'ticket') r.id = r.feat ? fid : r.k === FEATURED_TIER && !r.guar ? pick(P[r.k].filter((id) => id !== fid), rand) : pick(P[r.k], rand);   // the SS 45% = the other SS generals
  return res;
}
export { dayKey as gachaDay };
