// GENERALS IN THE MARKET (user 2026-11-06: "ใน market ให้เลือกขุนพลที่จะขายได้ด้วย ซื้อขายขุนพลได้ด้วย ขุนพลต้องไม่อยู่ในทัพหรือออกไปสำรวจหรือ
// เฝ้าเมือง ขายตัวหลักหรือตัวเริ่มต้นที่แจกไม่ได้ เช่นตัว นามิ หรือขุนพลระดับ c ที่สุ่มแจกตอนเริ่มต้น ตัวที่ซื้อขายได้คือตัวที่เปิดจาก กาชา สุ่มมาเท่านั้น").
// Who may be sold (the server checks the same rules again, server/online.mjs marketCall 'post'):
//   - a gacha general kind (data/market.js heroTradable: SSR / SS / A of game/gacha_rules.js) - never Nami / Miko, a Class C starter, a job hero;
//   - THIS general came out of the gacha (or was bought in the market): p.gachaIds (written by game/gacha.js and the market claim);
//   - not the steered / main / job hero, not in the army (any line or seat), not out exploring or hurt, not guarding a war map point
//     or the prison, not a lent story hero.
// A sold general leaves with nothing (level, traits and worn gear stay behind: the gear goes back to the bag); the buyer gets a fresh
// Lv 1 general (grantCopy: a copy row id~N when they already have one), which may be sold on again.
import { HEROES } from '../data/heroes.js';
import { heroTradable } from '../data/market.js';
import { armyOf, controlHeroOf, jobHeroOf, heroLoaned, grantCopy } from './profile.js';
import { baseHeroId } from './hero_copies.js';
import { heroState } from './expedition.js';
import { wpBusy } from './war_points.js';

/** Why this general cannot be listed (null = it can). */
export function heroSellReason(p, id) {
  const base = id ? baseHeroId(id) : null;
  if (!p || !id || !HEROES[base]) return 'Unknown general.';   // the BASE id: a copy (id~N) is only registered in the browser, never on the server (bug 2026-11-07)
  if (!heroTradable(base)) return 'This general cannot be traded.';
  if (!(p.unlockedHeroes || []).includes(id)) return 'You do not have this general.';
  if (id === p.heroId || id === controlHeroOf(p) || id === jobHeroOf(p)) return 'Your main general cannot be sold.';
  if (!(p.gachaIds || []).includes(id)) return 'Only generals from the gacha or captured prisoners can be sold.';   // gift / story / starter generals never
  if (heroLoaned(p, id)) return 'This general is only lent to you.';
  const A = armyOf(p), seats = p.armySeats || {};
  if (['back', 'mid', 'front'].some((k) => (A[k] || []).includes(id) || (Array.isArray(seats[k]) && seats[k].includes(id)))) return 'Take this general out of the army first.';
  if (p.expedition && ['away', 'injured'].includes(heroState(p, id).kind)) return 'This general is out exploring.';
  if (wpBusy(p).has(id)) return 'This general is guarding a town.';
  if ((p.prisonGuards || []).includes(id)) return 'This general is guarding the prison.';
  return null;
}
/** Generals that may be listed now: [{kind: 'hero', key, entry: {hero: base}, heroId, qty: 1}]. */
export function sellableHeroes(p) {
  const out = [];
  for (const id of (p && p.unlockedHeroes) || []) {
    if (heroSellReason(p, id)) continue;
    const base = baseHeroId(id);
    out.push({ kind: 'hero', key: 'hero:' + base, entry: { hero: base }, heroId: id, qty: 1 });
  }
  return out;
}
/** Take a listed general off the profile. -> undo() that puts it back exactly, or null when it cannot go. */
export function takeHero(p, id) {
  if (heroSellReason(p, id)) return null;
  const data = p.heroes && p.heroes[id] ? JSON.parse(JSON.stringify(p.heroes[id])) : null, look = p.looks ? p.looks[id] : undefined;
  p.unlockedHeroes = p.unlockedHeroes.filter((x) => x !== id);
  if (p.heroes) delete p.heroes[id];
  if (p.looks) delete p.looks[id];
  p.gachaIds = (p.gachaIds || []).filter((x) => x !== id);
  // kept on the seller's side while it is listed: a cancelled / expired listing gives back THIS general (level, traits), not a fresh one
  const S = p.heroStash || (p.heroStash = {});
  (S[base0(id)] || (S[base0(id)] = [])).push({ id, data, look });
  return () => {
    const L = (p.heroStash && p.heroStash[base0(id)]) || []; const i = L.findIndex((x) => x.id === id); if (i >= 0) L.splice(i, 1);
    if (!p.unlockedHeroes.includes(id)) p.unlockedHeroes.push(id);
    if (data) (p.heroes || (p.heroes = {}))[id] = data;
    if (look !== undefined) (p.looks || (p.looks = {}))[id] = look;
    markGacha(p, id);
  };
}
/** The server's count of gacha generals per kind (wallet gachaGot): mark that many owned rows of each kind as gacha ones (newest copies first),
 *  so pulls made before the marks existed can be sold too. Never more marks than the server counts. */
export function syncGachaMarks(p, got) {
  if (!p || !got || typeof got !== 'object') return;
  const L = p.gachaIds || (p.gachaIds = []);
  for (const base in got) {
    const want = Math.max(0, Math.floor(+got[base] || 0));
    const mine = (p.unlockedHeroes || []).filter((id) => baseHeroId(id) === base);
    let have = mine.filter((id) => L.includes(id)).length;
    for (const id of mine.slice().reverse()) { if (have >= want) break; if (!L.includes(id) && id !== p.heroId && id !== jobHeroOf(p)) { L.push(id); have++; } }
  }
}
/** This general came from the gacha / the market: it may be sold. */
export function markGacha(p, id) { if (!p || !id) return; const L = p.gachaIds || (p.gachaIds = []); if (!L.includes(id)) L.push(id); }
const base0 = (id) => baseHeroId(id);
/** A general comes back from the market (note 'cancelled' / 'expired'): the stashed one with its level and traits, else a fresh one.
 *  A bought one (note 'bought') is always a fresh Lv 1 general. -> the id, or null */
export function giveHero(p, base, note = 'bought', traits = null) {
  const L = p && p.heroStash && p.heroStash[base];
  if (note !== 'bought' && L && L.length) {
    const s = L.shift(); let id = s.id;
    if ((p.unlockedHeroes || []).includes(id)) { const g = grantCopy(p, base); id = g && g.ok ? (g.copy ? g.id : base) : null; if (!id) return null; }
    else (p.unlockedHeroes || (p.unlockedHeroes = [])).push(id);
    if (s.data) (p.heroes || (p.heroes = {}))[id] = s.data;
    if (s.look !== undefined) (p.looks || (p.looks = {}))[id] = s.look;
    markGacha(p, id);
    return id;
  }
  const id = freshHero(p, base);
  const T = cleanTraits(traits);
  if (id && T) { const h = (p.heroes || (p.heroes = {}))[id] || (p.heroes[id] = {}); h.mtwTraits = T; }   // the traits the buyer saw in the market
  return id;
}
/** A general's traits {background, personality[]} (a copy), or null. */
export function traitsOfHero(p, id) { const h = p && p.heroes && p.heroes[id]; return cleanTraits(h && h.mtwTraits); }
export function cleanTraits(t) {
  if (!t || typeof t !== 'object') return null;
  const ok = (x) => typeof x === 'string' && /^Sk[0-9]{3}$/.test(x);
  const P = Array.isArray(t.personality) ? t.personality.filter(ok).slice(0, 2) : [];
  return { background: ok(t.background) ? t.background : null, personality: P };
}
function freshHero(p, base) {
  const g = grantCopy(p, base);
  if (!g || !g.ok) return null;
  const id = g.copy ? g.id : base;
  markGacha(p, id);
  return id;
}
