// BOSS RAGE (user 2026-11-05: "ปรับให้บอสทุกตัว เมื่อเข้าสู้การคลั่งแล้ว ให้ อึดถึกขึ้น 50% และตีแรงขึ้น 100% ทุกตัวที่คลั่ง").
// Once per boss, whichever way it enrages: the HP phase (bosses.js enterPhase2), the World Boss clock, Solara's rebirth, the duel champion, the old story bosses.
// Damage x bossRageDmg through e.dmgMul; toughness x bossRageTough = every hit on it divided by that number (combat.js e.rageTaken), so 1.5 means its HP lasts 1.5 times as long.
// Speed and attack rate stay with each boss's own phase. Numbers: GAME_RULES (หลังบ้าน group "Boss rage").
import { GAME_RULES } from '../data/config.js';

const rule = (k, d) => (GAME_RULES[k] == null ? d : GAME_RULES[k]);
/** How much harder this boss hits once enraged. A World Boss room may ask for more than the rule, never less. */
export function rageDmgK(e) {
  const r = rule('bossRageDmg', 2), wb = e && e.mem && e.mem.wb && e.mem.wb.enrageDmg;
  return wb > r ? wb : r;
}
/** Apply it. Calling it again on the same boss does nothing, so a boss with two ways to enrage never gets it twice. -> true the first time */
export function bossRage(e) {
  if (!e || e._raged) return false;
  e._raged = true;
  const k = rageDmgK(e), t = rule('bossRageTough', 1.5);
  e.rageDmgK = k; e.dmgMul = (e.dmgMul == null ? 1 : e.dmgMul) * k;
  e.rageTaken = t > 0 ? 1 / t : 1;
  return true;
}
/** e.dmgMul without the rage part (a copy spawned by an enraged boss starts calm and enrages by itself). */
export const calmDmgMul = (e) => (e.dmgMul == null ? 1 : e.dmgMul) / (e.rageDmgK || 1);
