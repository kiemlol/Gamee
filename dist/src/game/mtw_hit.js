// ONE BATTLE FORMULA for every hit (user 2026-10-25: "เกมมันต้องมีสูตรเดียว คนเล่นไม่งง ... เปลี่ยนตามให้หมด"): hero -> enemy, enemy ->
// hero and hero -> hero (PvP / Bot Battle) all go through the same steps (combat.js dealDamage, numbers data/config.js MTW_FORMULA):
//   damage = max(0, attack - armour) + random 1..50, x 1.5 on a Critical      (magic: M.Dmg vs M.Def)
//   Critical % = attacker Critical - target Lucky; a Critical skips the checks below
//   Block %    = target Block - attacker Counter, physical hits only     -> no damage ('BLOCK')
//   Counter %  = target Counter - attacker Block, melee vs melee only (never a ranged unit, user 2026-11-01) -> no damage, the target strikes back ('COUNTER')
//   Hit / Miss (physical only): Hit >= Flee -> hits; else hit % = max(10, 100 - (Flee + Miss - Hit))      -> 'MISS'
//   damage over time = % of the target's max HP per tick (dotPct x the tick value), bosses x dotBoss
// Heroes use their hero-page sheet (game/stats.js cs.sheet + cs.def / cs.mdef); enemies have no sheet: MTW_FORMULA.enemy by tier.
import { rng } from '../core/math.js';
import { MTW_FORMULA as MF } from '../data/config.js';
import { monsterDefense } from '../data/defense.js';
import { effectMinus } from './effects.js';
import { tfxStat } from './trait_fx.js';   // trait Details (army Hit, DILIGENT, BOSSY shout)

/** The enemy behind a hit (the enemy itself, or the owner of its projectile / hazard), or null. */
export function enemyOf(source) { return source && (source.kind === 'enemy' ? source : source.owner && source.owner.kind === 'enemy' ? source.owner : null); }
/** The hero behind a hit (the hero, or the owner of its projectile / pet), or null. */
export function heroOf(source) { return source && (source.kind === 'player' ? source : source.owner && source.owner.kind === 'player' ? source.owner : null); }

/** Battle stats of a unit for the formula: {Hit, Flee, Miss, Critical, Lucky, Block, Counter, melee} (+ armour via armourOf). */
export function statsOf(u) {
  if (!u) return null;
  const S = baseStats(u);
  for (const k of ['Hit', 'Flee', 'Critical', 'Lucky', 'Block', 'Counter']) S[k] -= effectMinus(u, k);
  if (u.kind === 'player') for (const k of ['Hit', 'Flee', 'Critical', 'Lucky', 'Block', 'Counter']) S[k] += tfxStat(u, k);   // poison / burn / wet / blind / fear (game/effects.js)
  return S;
}
function baseStats(u) {
  if (u.kind === 'player') {
    const S = (u.cs && u.cs.sheet) || {}, h = u.hero || {};
    const w = u.world, gk = w && u._gkHitUntil > w.time ? u._gkHit || 0 : 0;   // C114 Gongsun Kang: War Fury Hit +200
    const sqb = w && u._sqUntil > w.time ? u._sqBlock || 0 : 0;   // C021 Sun Quan: Lord of the Southland Block +20
    const yx = w && u._yshUntil > w.time;   // C033 Yuan Shao: Lord's Guard Block +20 / Counter +50 (his counter works at range too)
    const dg = w && u._dgaUntil > w.time;   // C069 Deng Ai: Mountain March (team) Block +10 / Counter +10
    const lk = (w && u._luckUntil > w.time ? u._luckLuk || 0 : 0) + (h.trait && h.trait.id === 'light_feet' ? h.trait.lucky || 0 : 0)
      + (w && u._zspLuckUntil > w.time ? u._zspLuk || 0 : 0);   // C097 Zhang Shiping: Fortune's Favour (team LUCKY +100; his old Merchant's Fortune +20 trait is now the shiba pet). THIEF Lucky Streak / C090 Zhang Bao +LUK, Light Feet trait (were only read by the old monsterHit path)
    return { Hit: (S.Hit || 0) + gk, Flee: S.Flee || 0, Miss: S.Miss || 0, Critical: S.Critical || 0, Lucky: (S.Lucky || 0) + lk, Block: (S.Block || 0) + sqb + (yx ? u._yshBlock || 0 : 0) + (dg ? u._dgaBlock || 0 : 0),
      Counter: (S.Counter || 0) + (yx ? u._yshCounter || 0 : 0) + (dg ? u._dgaCounter || 0 : 0), melee: (h.attackType || 'melee') === 'melee', counterAll: yx };
  }
  const tier = monsterDefense(u).tier, T = MF.enemy[tier] || MF.enemy.normal, d = u.def || {};
  return Object.assign({}, T, { melee: !(d.keepDist > 0 || d.ai === 'archer' || d.ai === 'mage' || d.ai === 'shaman' || d.ai === 'raider' || d.ai === 'fireimp') });
}

/** Before the damage: 'block' | 'counter' | 'miss' | null (= the hit lands). Not for a Critical, a DoT, or a counter blow itself. */
export function gate(att, tgt, magic) {
  const A = statsOf(att), T = statsOf(tgt);
  if (!A || !T) return null;
  if (!magic && rng.chance(Math.max(0, T.Block - A.Counter) / 100)) return 'block';   // BLOCK: physical hits only (user 2026-11-01)
  if (A.melee && T.melee && rng.chance(Math.max(0, T.Counter - A.Block) / 100)) return 'counter';
  if (!magic && A.Hit < T.Flee && !rng.chance(Math.max(MF.hitFloor, 100 - (T.Flee + T.Miss - A.Hit)) / 100)) return 'miss';
  return null;
}

/** Critical chance (0..1) of att on tgt before skill / item bonuses: Critical - Lucky. */
export function critBase(att, tgt) {
  const A = statsOf(att), T = statsOf(tgt);
  return Math.max(0, ((A ? A.Critical : 0) - (T ? T.Lucky : 0)) / 100);
}

/** Damage-over-time tick as a share of the target's max HP (tick value = % per tick). */
// user 2026-10-28: "พิษ/ไฟ/เลือดไหลที่ติดต่อเนื่อง ... ไม่คิดเป็น % เป็นหน่วย": a damage-over-time tick is its own number in HP points
// (was tick x dotPct % of the target's max HP, bosses x dotBoss). Status-effect ticks (game/effects.js) were already flat.
export function dotDamage(target, tick) {
  return Math.max(1, +tick || 0);
}

/** The defender strikes back after a COUNTER (its basic blow through the same formula, never countered again). */
export function counterBlow(world, dealDamage, defender, attacker) {
  if (!defender || !attacker || defender.dead || attacker.dead || defender.downed) return;
  const amount = defender.kind === 'player'
    ? ((defender.hero && defender.hero.stats && defender.hero.stats.basic && defender.hero.stats.basic.dmg) || 10)
    : defender.dmg ? defender.dmg(defender.def && defender.def.dmg) : 10;
  world.fx.number(defender.x, defender.y - (defender.height || 100) - 20, 0, { text: 'COUNTER!', color: '#ffb060' });
  dealDamage(world, attacker, amount, { source: defender, mtwCounter: true, kind: 'phys', dmgType: 'physical' });
}
