// HUNT BOOK logic (หนังสือล่าอสูร, data/hunt_book.js, screen scenes/huntbook.js). Pure: no qilin_hunt / march imports (game/hunt_equip.js imports this for the buff item).
// Save: profile.huntBook {kills {boss: n}, parts {boss: [0..3]}, relicGot {boss: n}, pityPart {boss: n}, pityRelic {boss: n}, best {boss: seconds}, clean {boss: wins with no general down}, petGot {boss: n}, pityPet {boss: n}, marks, fresh}. Old saves start empty.
// A boss shows in colour once MET (game/seen.js) or killed. Every kill of a book boss rolls (GAME_RULES hunt*; user 2026-11-01: "ของที่ดรอปจากบอสต้องได้ยากมากๆ"): a part x runDropRate with a long pity, no first-kill gift; a part you
// already own becomes a Hunt Mark (huntPartCost marks buy a missing part). The relic (never crafted) rolls on its own with its pity. Parts + the full set + hunter ranks are permanent army buffs.
import { isPremium } from './premium.js';
import { HB_ROWS, HB_BY_BOSS, HB_PART_BUFF, HB_SET_BUFF, HB_RANKS, HB_BOUNTIES, hbRankIdx } from '../data/hunt_book.js';
import { GAME_RULES } from '../data/config.js';
import { seenBoss, seenEnemy } from './seen.js';

const rule = (k, d) => (GAME_RULES[k] == null ? d : GAME_RULES[k]);
export const hbPartCost = () => rule('huntPartCost', 10);
export const hbPartPity = () => rule('huntPartPity', 40);
export const hbRelicPity = () => rule('huntRelicPity', 300);
export const hbPetPity = () => rule('huntPetPity', 300);
const MAP = ['kills', 'parts', 'relicGot', 'pityPart', 'pityRelic', 'best', 'clean', 'petGot', 'pityPet'];
const FIRST_KILL = 20;
/** A save from before the 10 ranks: 20 per boss hunted, at least the new rank that keeps the old rank's buffs (5 / 10 / 15 / 18 bosses). */
function oldPoints(H) {
  const n = HB_ROWS.filter((r) => H.kills[r.boss] > 0).length;
  return Math.max(n * FIRST_KILL, n >= 18 ? 2400 : n >= 15 ? 600 : n >= 10 ? 300 : n >= 5 ? 100 : 0);
}
export function hbOf(p) {
  if (!p) return { kills: {}, parts: {}, relicGot: {}, pityPart: {}, pityRelic: {}, marks: 0, fresh: 0 };
  const H = p.huntBook && typeof p.huntBook === 'object' ? p.huntBook : (p.huntBook = {});
  for (const k of MAP) if (!H[k] || typeof H[k] !== 'object') H[k] = {};
  H.marks = Math.max(0, Math.floor(+H.marks || 0)); H.fresh = Math.max(0, Math.floor(+H.fresh || 0));
  if (typeof H.points !== 'number') H.points = oldPoints(H);
  return H;
}
export const hbKills = (p, boss) => hbOf(p).kills[boss] || 0;
export const hbHunted = (p, boss) => hbKills(p, boss) > 0;
export const hbMet = (p, boss) => hbHunted(p, boss) || seenBoss(p, boss) || seenEnemy(p, boss);
export const hbFoeMet = (p, id) => seenEnemy(p, id) || seenBoss(p, id);
export const hbParts = (p, boss) => hbOf(p).parts[boss] || [];
export const hbHasPart = (p, boss, i) => hbParts(p, boss).includes(i);
export const hbComplete = (p, boss) => hbParts(p, boss).length >= 4;
export const hbHuntedCount = (p) => HB_ROWS.filter((r) => hbHunted(p, r.boss)).length;
/** {pts, idx, rank, next} of a profile. */
export function hbRank(p) {
  const pts = hbOf(p).points, idx = hbRankIdx(pts);
  return { pts, idx, rank: HB_RANKS[idx], next: HB_RANKS[idx + 1] || null };
}
const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
// HUNTS FROM THE BOOK PER DAY (user 2026-11-05: "บัญชีธรรมดา จะล่าได้ต่อตัวบอสคือ 3 ครั้ง ต่อวัน แต่ถ้าบัญชีพรีเมี่ยมจะเป็น 5 ครั้งต่อวันต่อตัว"): per boss, resets at the player's local midnight; a fight that did not start does not count. Rules huntDaily / huntDailyPremium.
export const hbHuntLimit = (p, now = Date.now()) => (isPremium(p, now) ? rule('huntDailyPremium', 5) : rule('huntDaily', 3));
export function hbHuntUsed(p, boss, now = Date.now()) { const H = hbOf(p); return H.huntDay === dayKey(now) && H.huntToday ? H.huntToday[boss] || 0 : 0; }
export const hbHuntLeft = (p, boss, now = Date.now()) => Math.max(0, hbHuntLimit(p, now) - hbHuntUsed(p, boss, now));
export function hbHuntUse(p, boss, now = Date.now()) {
  const H = hbOf(p), key = dayKey(now);
  if (H.huntDay !== key || !H.huntToday) { H.huntDay = key; H.huntToday = {}; }
  H.huntToday[boss] = (H.huntToday[boss] || 0) + 1;
}
const bountyDef = (id) => HB_BOUNTIES.find((b) => b.id === id);
/** Today's bounties [{id, prog, done, + the data row}]: picked by the day + the player, so the page stays the same all day. Only id / prog / done are saved. */
export function hbBounties(p, now = Date.now()) {
  const H = hbOf(p), key = dayKey(now);
  if (H.bountyDay !== key || !Array.isArray(H.bounties)) {
    const seed = hash(key + '|' + (p && p.name)), pool = (t) => HB_BOUNTIES.filter((b) => b.tier === t);
    const easy = pool('easy'), mid = pool('mid'), hard = pool('hard');
    H.bountyDay = key; H.rerolled = false;
    H.bounties = [easy[seed % easy.length], mid[(seed >>> 4) % mid.length], hard[(seed >>> 8) % hard.length]].map((b) => ({ id: b.id, prog: 0, done: false }));
  }
  const m = HB_BOUNTIES.filter((b) => b.tier === 'mid');   // rank 5: a 4th (it may arrive during the day)
  if (hbRankIdx(H.points) >= 4 && H.bounties.length < 4) H.bounties.push({ id: m[(m.findIndex((b) => b.id === H.bounties[1].id) + 1) % m.length].id, prog: 0, done: false });
  return H.bounties.map((b) => Object.assign({}, bountyDef(b.id), b));
}
/** Something happened in a hunt: {kind: 'minion'} or {kind: 'boss', secs, fell}. -> the bounties it finished (points already paid). */
export function hbBountyEvent(p, ev, now = Date.now()) {
  hbBounties(p, now);
  const H = hbOf(p), out = [];
  for (const b of H.bounties) {
    const d = bountyDef(b.id);
    if (b.done || !d || d.kind !== ev.kind) continue;
    if (d.secs && !(ev.secs <= d.secs)) continue;
    if (d.nofall && ev.fell) continue;
    b.prog++;
    if (b.prog >= d.goal) { b.done = true; H.points += d.pts; out.push(d); }
  }
  return out;
}
/** Rank 7: change one unfinished bounty once a day. -> {ok, msg} */
export function hbReroll(p, i, now = Date.now()) {
  const L = hbBounties(p, now), H = hbOf(p), b = L[i];
  if (hbRankIdx(H.points) < 6) return { ok: false, msg: `ถึงยศ ${HB_RANKS[6].th} ก่อนถึงจะเปลี่ยนใบประกาศได้` };
  if (H.rerolled) return { ok: false, msg: 'วันนี้เปลี่ยนใบประกาศไปแล้ว' };
  if (!b || b.done) return { ok: false, msg: 'ใบนี้ทำสำเร็จแล้ว' };
  const c = HB_BOUNTIES.filter((x) => x.tier === b.tier && !L.some((y) => y.id === x.id));
  if (!c.length) return { ok: false, msg: 'ไม่มีใบอื่นให้เปลี่ยน' };
  H.bounties[i] = { id: c[hash(dayKey(now) + i) % c.length].id, prog: 0, done: false }; H.rerolled = true;
  return { ok: true };
}
const addPart = (H, boss, i) => { const L = H.parts[boss] || (H.parts[boss] = []); if (L.includes(i)) return false; L.push(i); H.fresh++; return true; };
/** One kill of a book boss: updates the save, -> {part, dup, relic, pet, first} or null. rate = runDropRate(run). The relic copy goes into the bag, the pet to the profile, in game/hunt_book_drops.js. */
export function hbKill(p, boss, rate = 1, r = Math.random) {
  const row = HB_BY_BOSS[boss]; if (!row || !p) return null;
  const H = hbOf(p), first = !H.kills[boss], res = { part: null, dup: false, relic: false, pet: false, first };
  H.kills[boss] = (H.kills[boss] || 0) + 1;
  if (first) H.points += FIRST_KILL;
  const missing = [0, 1, 2, 3].filter((i) => !hbHasPart(p, boss, i));
  const pp = (H.pityPart[boss] || 0) + 1, forced = pp >= rule('huntPartPity', 40);
  if (forced || r() < rule('huntPartChance', 0.06) * rate) {
    H.pityPart[boss] = 0;
    const i = forced && missing.length ? missing[Math.floor(r() * missing.length)] : Math.floor(r() * 4);
    if (addPart(H, boss, i)) res.part = i; else { res.dup = true; H.marks++; }
  } else H.pityPart[boss] = pp;
  const pr = (H.pityRelic[boss] || 0) + 1;
  if (pr >= hbRelicPity() || r() < rule('huntRelicChance', 0.01) * rate) { res.relic = true; H.pityRelic[boss] = 0; H.relicGot[boss] = (H.relicGot[boss] || 0) + 1; H.fresh++; } else H.pityRelic[boss] = pr;
  if (row.pet) {   // the 24 new bosses: the pet rolls on its own, with its own pity
    const pq = (H.pityPet[boss] || 0) + 1;
    if (pq >= hbPetPity() || r() < rule('huntPetChance', 0.01) * rate) { res.pet = true; H.pityPet[boss] = 0; H.petGot[boss] = (H.petGot[boss] || 0) + 1; H.fresh++; } else H.pityPet[boss] = pq;
  }
  return res;
}
/** The main boss of a fight fell: keep its fastest time and its wins with no general down (the trophy hall's record). */
export function hbRecord(p, boss, secs, fell) {
  if (!p || !HB_BY_BOSS[boss]) return;
  const H = hbOf(p), s = Math.max(1, Math.round(+secs || 0));
  if (!(H.best[boss] <= s)) H.best[boss] = s;
  if (!fell) H.clean[boss] = (H.clean[boss] || 0) + 1;
}
/** Spend marks on a missing part. -> {ok, msg} */
export function hbBuyPart(p, boss, i) {
  const H = hbOf(p), c = hbPartCost();
  if (!HB_BY_BOSS[boss] || hbHasPart(p, boss, i)) return { ok: false, msg: 'มีชิ้นนี้แล้ว' };
  if (H.marks < c) return { ok: false, msg: `ตราล่าอสูรไม่พอ · ต้องใช้ ${c}` };
  H.marks -= c; addPart(H, boss, i); H.fresh = Math.max(0, H.fresh - 1);
  return { ok: true };
}
/** Everything the book gives right now, in %: {hp, atk, def, crit, aspd}. */
export function hbBuffs(p) {
  const B = { hp: 0, atk: 0, def: 0, crit: 0, aspd: 0 }, mul = rule('huntBuffMul', 1);
  if (!p || !p.huntBook) return B;
  for (const row of HB_ROWS) {
    const L = hbParts(p, row.boss);
    for (const i of L) { const s = row.parts[i] && row.parts[i].stat; if (s) B[s] += HB_PART_BUFF[s] * mul; }
    if (L.length >= 4) B[row.set] += HB_SET_BUFF * mul;
  }
  const pts = hbOf(p).points;
  for (const r of HB_RANKS) if (pts >= r.at) for (const b of r.buffs) B[b.stat] += b.v * mul;
  return B;
}
/** The build item of the book (game/hunt_equip.js huntItems -> game/stats.js computeStats), or null. */
export function hbItem(p) {
  const B = hbBuffs(p), ef = [];
  if (B.hp) ef.push({ type: 'pct', stat: 'hp', v: B.hp });
  if (B.atk) ef.push({ type: 'pct', stat: 'atk', v: B.atk }, { type: 'pct', stat: 'matk', v: B.atk });
  if (B.def) ef.push({ type: 'pct', stat: 'def', v: B.def }, { type: 'pct', stat: 'mdef', v: B.def });
  const stats = Object.assign(B.crit ? { crit: B.crit / 100 } : {}, B.aspd ? { aspd: B.aspd / 100 } : {});
  if (!ef.length && !Object.keys(stats).length) return null;
  return { base: 'hunt:book', slot: 'set', rarity: 'rare', stats, effects: ef };
}
