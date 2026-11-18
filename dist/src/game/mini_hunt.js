// MINIBOSS TIERS: who comes, the quest before a first meeting, and how strong the boss is (user 2026-11-04, tiers + words in data/mini_tiers.js). Save: profile.sightMet {nb_n: 1}, profile.sightQuest {boss, step, plan, road, item}.
// Strength (rules miniHp* / miniDmg* in หลังบ้าน, group 'Miniboss strength'): tier 1 at level 1 with 3 heroes is the weakest, lots of HP and light hits ("เลือดเยอะแต่ตีเบา"). It rises with the tier and the main character's level; heroes past the 3rd add HP and damage ("ใส่มาแค่ 3 ตัวจะไม่มีผล").
import { GAME_RULES } from '../data/config.js';
import { MINI_TIERS, MINI_TIER_OF, questRow } from '../data/mini_tiers.js';
import { MONSTER_NOTICE } from '../data/monster_notice.js';
import { ALL_ENEMIES } from '../data/enemies.js';
import { spendGold } from './profile.js';

const R = (k, d) => (GAME_RULES[k] == null ? d : GAME_RULES[k]);
const lvOf = (p) => Math.max(1, +(p && p.level) || 1);
/** Boss HP / damage multipliers on top of the boss's own numbers. tier = 0..5, lv = the main character's level, n = heroes in the army. */
export function miniPower(boss, lv = 1, n = 3) {
  const t = MINI_TIER_OF[boss] || 0, extra = Math.max(0, n - 3), L = Math.max(0, lv - 1), hpT1 = t === 0 ? R('miniT1Hp', 0.7) : 1, dmgT1 = t === 0 ? R('miniT1Dmg', 0.7) : 1;   // tier 1 alone is weaker (user 2026-11-04: "บอสระดับ 1 ปรับให้อ่อนลง")
  return {
    hp: hpT1 * R('miniHpBase', 0.2) * Math.pow(R('miniHpTierUp', 1.35), t) * (1 + R('miniHpPerLv', 0.1) * L) * (1 + R('miniHpPerHero', 0.5) * extra),
    dmg: dmgT1 * R('miniDmgBase', 0.048) * Math.pow(R('miniDmgTierUp', 1.3), t) * (1 + R('miniDmgPerLv', 0.06) * L) * (1 + R('miniDmgPerHero', 0.08) * extra),
  };
}
/** The final hit x this for a low main level (user: "อ่อนสุด เลือดเยอะแต่ตีเบา"); 1 from level miniHitFull on. */
export const miniHitK = (lv = 1) => { const a = R('miniHitLow', 0.35), f = Math.max(2, R('miniHitFull', 15)); return Math.min(1, a + (1 - a) * (Math.max(1, lv) - 1) / (f - 1)); };
const metOf = (p) => p.sightMet || (p.sightMet = {});
export const miniMet = (p, boss) => !!metOf(p)[boss] || !!(p.huntBook && p.huntBook.kills && p.huntBook.kills[boss]);
/** The tiers open at this level. */
export const miniTiersOpen = (lv) => MINI_TIERS.filter((t) => lv >= t.level);
function newQuest(boss, r) {
  const t = MINI_TIERS[MINI_TIER_OF[boss]], plan = t.plan.slice();
  if (t.extraClue && r() < 0.5) plan.unshift('clue');   // tier 1: 2 or 3 clues
  return { boss, step: 0, plan, road: Math.floor(r() * 3), item: t.items ? Math.floor(r() * t.items.length) : 0 };
}
/** What the next event is: {quest: true} = the open quest's next step, or a boss / tiger id from the notice rows. Bosses not met come first, lowest tier first; a boss already met may come back ("เจอแล้ว เจออีกได้"). */
export function pickMini(p, last, r = Math.random) {
  if (p.sightQuest) return 'quest';
  const lv = lvOf(p), open = miniTiersOpen(lv).flatMap((t) => t.bosses.map((n) => 'nb_' + n)).filter((id) => MONSTER_NOTICE[id]);
  if (!open.length) return null;
  const unmet = open.filter((id) => !miniMet(p, id)), pool = open.filter((id) => miniMet(p, id) && id !== last);
  if (unmet.length && (!pool.length || r() < R('miniNewChance', 0.6))) {
    const low = Math.min(...unmet.map((id) => MINI_TIER_OF[id])), L = unmet.filter((id) => MINI_TIER_OF[id] === low);
    p.sightQuest = newQuest(L[Math.floor(r() * L.length)], r);
    return 'quest';
  }
  return pool.length ? pool[Math.floor(r() * pool.length)] : (open.find((id) => id !== last) || open[0]);
}
/** The popup's row of an open sighting: a boss / the tiger, or the current quest step. */
export function sightRow(p, s, game = null) {
  if (!s) return null;
  if (s.id !== 'quest') return MONSTER_NOTICE[s.id] || null;
  const q = p.sightQuest; if (!q) return null;
  const def = ALL_ENEMIES[q.boss];
  return questRow(q, (def && def.th) || 'อสูร', Math.floor(+p.gold || 0), Math.floor(+(game && game.save && game.save.feathers) || 0));
}
/** A quest choice: pays what the step asks and moves on. -> 'boss' = the quest is done, meet it now; 'next' = another step comes soon; 'wrong' = the wrong road; {err} = cannot pay. */
export function questAct(game, p, id) {
  const q = p.sightQuest; if (!q) return { err: 'ไม่พบเบาะแส' };
  if (id === 'wrong') return 'wrong';
  const t = MINI_TIERS[MINI_TIER_OF[q.boss]];
  if (id === 'pay_gold' && !spendGold(p, t.fee.gold)) return { err: 'Gold Token ไม่พอ' };   // user 2026-11-08: villagers ask for money, never for an item that may be impossible to find
  if (id === 'pay_silver') { const have = Math.floor(+game.save.feathers || 0); if (have < t.fee.silver) return { err: 'Silver Token ไม่พอ' }; game.save.feathers = have - t.fee.silver; }
  if (id === 'pay' && !spendGold(p, t.gold)) return { err: 'Gold Token ไม่พอ' };
  q.step++;
  if (q.step < q.plan.length) return 'next';
  metOf(p)[q.boss] = 1; const boss = q.boss; p.sightQuest = null; return { boss };
}
