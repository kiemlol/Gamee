// STORY mode "mirror x N" difficulty rule (docs/design/story_ch2_ch3.md §1.3): a Chapter 2 / 3 stage mirrors a Chapter 1
// stage of the same kind and multiplies its REAL monster numbers by N. User 2026-10-21: Chapter 2 = x5, Chapter 3 = x20
// (HP AND damage). Pure data, Node-safe.
//   Normal / elite monsters (game/enemy.js): HP = base x ACT_MULT.hp[act] x hpMul, damage = base x ACT_MULT.dmg[act] x dmgMul.
//   Chapters 2-3 play at act 2 (ACT_MULT.hp 2.4 / dmg 1.6 + Act-3 monster DEF), so hpMul = ch1 real HP x N / 2.4 and
//   dmgMul = ch1 real damage x N / 1.6.
//   BOSSES ignore ACT_MULT (HP = base x bossHpMul(party) x hpMul, damage = base x dmgMul), so a boss stage keeps the act of
//   the chapter-1 boss stage (act 1) and simply multiplies its hpMul / dmgMul by N: the boss AND the troop it calls are
//   then exactly N x Old Blackback's stage (the design doc's "2.56" counted the act for the boss too - measured in code).
// Every stage keeps plain act / hpMul / dmgMul numbers (Balance Editor Story tab edits them; "Apply xN" recomputes them here).
import { CH1_STAGES } from './story_ch1.js';
import { ACT_MULT } from './config.js';

const r4 = (v) => Math.round(v * 10000) / 10000;
/** Shipped chapter-1 stages (captured at import, before any override): {s1: {act, hpMul, dmgMul, boss}}. */
export const CH1_RAW = Object.fromEntries(CH1_STAGES.map((s) => [s.id, { act: s.act | 0, hpMul: s.hpMul, dmgMul: s.dmgMul, boss: s.type === 'boss' }]));
/** Real multipliers of the chapter-1 stages' normal monsters: {s1: [hp, dmg], ...}. */
export const CH1_REAL = Object.fromEntries(CH1_STAGES.map((s) => [s.id, [r4(ACT_MULT.hp[s.act | 0] * s.hpMul), r4(ACT_MULT.dmg[s.act | 0] * s.dmgMul)]]));
export const MIRROR_ACT = 2;
/** {act, hpMul, dmgMul} of a stage that mirrors chapter-1 stage `mirror` at x hpN (HP) / x dmgN (damage). */
export function mirrorMul(mirror, hpN, dmgN = hpN) {
  const m = CH1_RAW[mirror];
  if (!m) return { act: MIRROR_ACT, hpMul: 1, dmgMul: 1 };
  if (m.boss) return { act: m.act, hpMul: r4(m.hpMul * hpN), dmgMul: r4(m.dmgMul * dmgN) };
  const R = CH1_REAL[mirror];
  return { act: MIRROR_ACT, hpMul: r4((R[0] * hpN) / ACT_MULT.hp[MIRROR_ACT]), dmgMul: r4((R[1] * dmgN) / ACT_MULT.dmg[MIRROR_ACT]) };
}
/** Real multipliers a stage applies: {hp, dmg} for its normal monsters, + bossHp / bossDmg on a boss stage. */
export function realMul(s) {
  const a = (s && s.act) | 0, o = { hp: r4(ACT_MULT.hp[a] * (+s.hpMul || 1)), dmg: r4(ACT_MULT.dmg[a] * (+s.dmgMul || 1)) };
  if (s && s.type === 'boss') { o.bossHp = r4(+s.hpMul || 1); o.bossDmg = r4(+s.dmgMul || 1); }
  return o;
}
