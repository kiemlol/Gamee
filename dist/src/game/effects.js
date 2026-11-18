// STATUS EFFECTS that stack (user 2026-10-25: "ทับกันได้ เช่น ไฟไหม้ ติดครั้งแรก -เท่านี้ ไปอีก 5 วินาที แต่พอติดระดับ 2 3 4 5 จะยิ่งแรงขึ้นๆ").
// Table: data/config.js MTW_FORMULA.effects. Each new hit of the same effect = level +1 (max 5) and the timer restarts at 5 s;
// every number is x the level. flat = HP points lost over the 5 s (ticks each 0.5 s; user 2026-10-26: units, never %), the stat numbers come off the battle formula
// (game/mtw_hit.js statsOf: Hit / Flee / Block / Counter / Critical / Lucky; combat.js: Damage / M.Dmg / Armor / M.Def; entity.js: Speed).
import { MTW_FORMULA as MF } from '../data/config.js';

const E = () => MF.effects;
const TICK = 1;   // one damage number per second (user 2026-10-26: "Burn 8 ต่อหน่วย ที่เลเวล1" = -8 each tick, x the level)

/** Add one level of effect `id` to the target (src = who caused it). Returns the new level (0 = unknown / immune). */
export function addEffect(target, id, src = null, keepStun = false) {   // keepStun: the caller already set the stun time (applyStatus: the hit's own seconds)
  const def = E().list[id];
  if (!target || !def || target.dead) return 0;
  const fx = target.effects || (target.effects = {});
  const cur = fx[id] && fx[id].t > 0 ? fx[id] : null;
  const lvl = Math.min(E().maxLvl, (cur ? cur.lvl : 0) + 1);
  fx[id] = { lvl, t: E().dur * (target.tfx && target.tfx.statusMul && def.bad !== false && target.kind === 'player' ? target.tfx.statusMul : 1), src: src || (cur && cur.src) || null, tick: cur ? cur.tick : 0 };   // PRISONER: bad effects wear off 50 % faster
  if (def.stun && target.status && !keepStun) target.status.stun = Math.max(target.status.stun, def.stun * (1 - Math.min(0.9, target.ccResist || 0)));
  if (id === 'burn' && target.status) target.status.burn.t = E().dur;   // the burn tint / "is burning" checks
  return lvl;
}

/** Level of effect id on u (0 = none). */
export function effectLvl(u, id) { const f = u && u.effects && u.effects[id]; return f && f.t > 0 ? f.lvl : 0; }

/** How much the active effects lower stat `stat` of u (a positive number to subtract). */
export function effectMinus(u, stat) {
  const fx = u && u.effects;
  if (!fx) return 0;
  let n = 0;
  for (const id in fx) { const f = fx[id], d = E().list[id]; if (f.t > 0 && d && d[stat]) n += d[stat] * f.lvl; }
  return n;
}

/** Per-step: timers + the % max HP loss. dealDamage = combat.js dealDamage (passed in: no import loop). */
export function tickEffects(world, e, dt, dealDamage) {
  const fx = e.effects;
  if (!fx) return;
  for (const id in fx) {
    const f = fx[id];
    if (!(f.t > 0)) continue;
    const step = Math.min(dt, f.t);
    f.t -= dt; f.tick = (f.tick || 0) + step;
    const d = E().list[id];
    if (!d || !(d.hp || d.flat) || e.dead || e.downed) continue;
    while (f.tick >= TICK - 1e-6) {   // epsilon: the last 0.5 s tick of the 5 s must not be lost to float rounding
      f.tick -= TICK;
      const pct = (d.hp || 0) * f.lvl * TICK / E().dur * (e.boss ? MF.dotBoss : 1);
      // flat = HP points PER TICK (1 s) x the level (user 2026-10-26: burn Lv1 = -8 each tick, Lv10 = -80 each tick); total = flat x lvl x dur,
      // except freeze (flatTotal: 50 HP over the whole freeze, user 2026-10-25 "แช่แข็งเสียเลือด 50 หน่วยเท่านั้น")
      const amt = d.flat ? d.flat * f.lvl * (d.flatTotal ? TICK / E().dur : 1) : (e.maxHp || 0) * pct / 100;
      dealDamage(world, e, Math.max(1, amt), { source: f.src, kind: id === 'burn' ? 'fire' : id === 'poison' ? 'poison' : 'phys',
        effectTick: true, isDot: true, crit: false, proc: true, noFx: true, silent: true, flash: 0.03, color: COLOR[id] || '#ff7a7a' });
    }
  }
}

/** Remove every effect (cleanse / revive). */
export function clearEffects(u) { if (u) u.effects = {}; }

const COLOR = { bleed: '#ff4a5a', poison: '#9aff5a', burn: '#ffa04a', freeze: '#a8e8ff', cold: '#8fd4ff', wet: '#5ab0ff',
  paralysis: '#ffe04a', blind: '#c0c0c0', fear: '#ff6a9a' };
