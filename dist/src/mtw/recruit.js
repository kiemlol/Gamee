// Getting a hero (gacha pull / reward / recruit): every new copy rolls its own traits (user 2026-10-22):
//   background  = 1 former job        Sk221-Sk245 (Merchant, Hunter, Fisherman...)
//   personality = 2 different traits  Sk246-Sk270 (Brave, Wrathful, Calm...)
// Former jobs have the same chance; personalities follow TRAIT_ODDS. The hero's own skill (HeroID Skill1-5) is fixed and not rolled.
import { HEROES, TRAITS } from '../data/heroes_db.js';

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => 'Sk' + (a + i)).filter((id) => TRAITS[id]);
export const TRAIT_POOLS = {
  background: range(221, 245),
  personality: range(246, 270),
};

/** n different ids from list (rand() -> 0..1). */
function pickDistinct(list, n, rand) {
  const pool = list.slice(), out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

// Personality odds (user 2026-11-04: "1% LOYALTY 3% TRUSTING/GREGARIOUS/GENEROUS 5%HONEST/DECEITFUL ที่เหลือสุ่ม", for the re-roll button and "ใช้ด้วย" for new heroes): % each, every other personality shares what is left equally.
// The numbers are for each GROUP (user 2026-11-05: "3% คือสุ่ม 1-3 ในสามตัว ส่วน 5% ถ้าสุ่มติดก็เลือก 2 สกิลข้างในอีกที"): 3% shared by the three, 3% shared by the two ("HONEST, DECEITFUL ... ปรับให้เหลือ3"), so the summon traits are 7% in all per roll.
// GIANT = 2% of a roll (user 2026-11-05: "สกิลติดตัวคนยัก ให้ปรับเหลือ 2% โอกาสได้"), it was one of the equal shares (about 5%).
export const TRAIT_ODDS = { LOYALTY: 1, TRUSTING: 1, GREGARIOUS: 1, GENEROUS: 1, HONEST: 1.5, DECEITFUL: 1.5, GIANT: 2 };
/** The chance of each personality (% of the full list): {id: pct}. */
export function traitOdds() {
  const L = TRAIT_POOLS.personality, name = (id) => String((TRAITS[id] && TRAITS[id].Name) || '').toUpperCase(), rare = L.filter((id) => TRAIT_ODDS[name(id)] != null), rest = L.length - rare.length;
  const left = 100 - rare.reduce((a, id) => a + TRAIT_ODDS[name(id)], 0), out = {};
  for (const id of L) out[id] = TRAIT_ODDS[name(id)] != null ? TRAIT_ODDS[name(id)] : left / rest;
  return out;
}
/** One id of pool by those odds (traits out of the pool make the rest scale up a little). */
export function pickByOdds(pool, rand = Math.random) {
  const O = traitOdds(); let r = rand() * pool.reduce((a, id) => a + O[id], 0);
  for (const id of pool) { r -= O[id]; if (r < 0) return id; }
  return pool[pool.length - 1];
}
/** -> {background: 'Sk2xx', personality: ['Sk2xx', 'Sk2xx']} */
export function rollTraits(rand = Math.random) {
  return {
    background: pickDistinct(TRAIT_POOLS.background, 1, rand)[0],
    personality: ((a) => [a, pickByOdds(TRAIT_POOLS.personality.filter((id) => id !== a), rand)])(pickByOdds(TRAIT_POOLS.personality, rand)),
  };
}

let seq = 0;
/** A new owned copy of hero `no` ('C001'...) with freshly rolled traits. */
export function recruitHero(no, rand = Math.random) {
  if (!HEROES[no]) throw new Error('unknown hero ' + no);
  return { uid: `${no}-${Date.now().toString(36)}-${(seq++).toString(36)}`, no, lv: HEROES[no].Lv || 1, ...rollTraits(rand) };
}

/** Every trait id the copy has: background, personality, then the hero's own skills (none when h.noSkills: the Shu heroes
 *  keep their old in-game abilities, hero_sheet.js DB_ROW). */
export function heroTraitIds(h) {
  const base = HEROES[h.no] || {};
  return [h.background, ...h.personality, ...(h.noSkills ? [] : ['Skill1', 'Skill2', 'Skill3', 'Skill4', 'Skill5'].map((k) => base[k]))].filter(Boolean);
}
