// Damage pipeline, healing, statuses + area-hit helpers.
import { TN } from './kit_tune.js';   // kit tuning (THIEF Frenzy double-hit multiplier)
import { rng, TAU, angleDiff } from '../core/math.js';
import { audio, CRIT_SFX } from '../core/audio.js';
import { input } from '../core/input.js';
import { COMBAT, TRAITS, SANITY, FLAG_ZONE, V3, ENEMY_SCALE, MTW_FORMULA as MF } from '../data/config.js';
import { monsterDefense, MAGIC_KINDS } from '../data/defense.js';
import { enemyOf, heroOf, gate, critBase, dotDamage, counterBlow, statsOf } from './mtw_hit.js';
import { addEffect, tickEffects, effectMinus, clearEffects } from './effects.js';   // stacking status effects (lvl 1-5)   // ONE battle formula for every hit
import { scoreHit, scoreKill, scoreDown, scoreHeal } from './scoreboard.js';   // TAB scoreboard counters

import { Q } from '../core/quality.js';

/** Which hero action is running right now ('basic' | 'skill' | 'ult' | null). Set by Player.fire around ab.cast and
 *  re-entered by the projectiles / timed effects spawned during it, so delayed hits of a basic attack still count. */
export const CAST = { slot: null };
/** STORY heroes (abilities_story_heroes.js registers them; empty = no effect): per-kit damage hooks so a kit file can add
 *  its trait without touching this pipeline.
 *    taken[traitId](world, heroTarget, dmg, opts, source) -> dmg      (hero target: damage-taken traits, e.g. Odo)
 *    outgoing[heroId](world, source, target, dmg, opts) -> dmg       (hero source: damage-dealt modifiers)
 *    onHit[heroId](world, source, target, dmg, opts)                 (hero source, after a landed non-DoT hit, e.g. Nell) */
export const KIT_HOOKS = { taken: {}, outgoing: {}, onHit: {} };
/** Run fn with CAST.slot = slot (restored afterwards, also on throw). */
/** SKILL POWER SCALING (user 2026-10-28: "ทุกๆ สกิลให้สามารถเพิ่มความแรงได้ด้วยค่าพลังหลัก เช่น แรงขึ้นได้ด้วย STR"): hero.scale[slot] =
 *  { STR: pct | { mode: 'pct' | 'flat', v }, ... } (หลังบ้าน > Heroes, heroes.<id>.scale). 'pct' (a plain number too): damage x (1 + stat x v / 100);
 *  'flat' (user 2026-10-28: "เพิ่มตรงๆลงไป ... str20 = 20 damage"): damage + stat x v. */
export const SCALE_STATS = ['STR', 'AGI', 'INT', 'DEX', 'LUK', 'DEF', 'HP', 'SPD'];
const scaleOf = (x) => (typeof x === 'number' ? { mode: 'pct', v: x } : x && typeof x === 'object' ? { mode: x.mode === 'flat' ? 'flat' : 'pct', v: +x.v || 0 } : { mode: 'pct', v: 0 });
/** -> { mul, add }: the slot's damage becomes dmg x mul + add. */
export function scaleParts(p, sc) {
  const S = (p && p.cs && p.cs.sheet) || {};
  let k = 0, add = 0;
  for (const st in sc) { const o = scaleOf(sc[st]), val = +S[st] || 0; if (o.mode === 'flat') add += val * o.v; else k += val * o.v / 100; }
  return { mul: Math.max(0, 1 + k), add };
}
export const scaleMul = (p, sc) => scaleParts(p, sc).mul;
export function inCast(slot, fn) {
  const prev = CAST.slot;
  CAST.slot = slot;
  try { return fn(); } finally { CAST.slot = prev; }
}

function panOf(world, x) { return world && world.camera ? audio.panFor(x, world.camera.x) : 0; }

/**
 * Deal damage. Returns damage dealt (0 if blocked/invulnerable).
 * opts: {source, kind:'phys'|'fire'|'ice'|'holy'|'dark'|'lightning'|'sound', crit (undefined = roll for players), knockback,
 *   kx, ky (knockback direction; default source->target), from:{x,y}, stun, slow:{amt,dur}, burn:{dps,dur}, chill, freeze,
 *   noNumber, noFx, silent, isSkill, isUlt, isDot, proc (no onHit procs), heavy (hitstop+heavy sfx), sanity, color,
 *   ignoreInvuln, flash}
 * Pipeline: invulnerable? -> V3 LUCKY dodge (hero targets) -> V3 hero power curve (vs monster DEF) -> crit/radiance/
 *   dread/traits -> mods.outgoing -> mods.incoming -> target.takenMul -> V3 DEF/M.DEF -> shield -> apply, flash,
 *   knockback, statuses, number, events 'damage', stats, ult energy, death (downed / die + onKill + 'kill'),
 *   mods.onHit (unless opts.proc).
 * V3 (GDD_V3 §3, docs/ARCH.md §9): hero hits are tagged opts.dmgType ('physical'|'magic' from the hero) and
 *   opts.ranged; monster hits get opts.dmgType / opts.ranged from the hit kind + defense.js.
 */
/** Stealth rule: a hero hidden by a vanish ult (_wyHide + vanishT) - skipped by targeting, but every AREA hit lands and reveals him. */
export const hiddenHero = (t) => !!(t && t._wyHide && t.vanishT > 0 && !t.dead && !t._killed && !(t.kind === 'player' && (t.downed || t.out)));
/** Area-hit filter for hand-written AoE loops: the caller's own `live(t)` OR a vanish-hidden hero (pair it with dealDamage { aoe: true }). */
export const areaFoe = (live) => (t) => live(t) || hiddenHero(t);
/** A weather skill's tick damage: the caster's hero-page INT / 2 (min 1). */
export const weatherDmg = (p) => Math.max(1, Math.floor(((p && p.cs && ((p.cs.sheet && p.cs.sheet.INT) || p.cs.int)) || 0) / 2));

import { tfxAtkMul, tfxDefMul, tfxDodge, tfxDodged, tfxAfterHit, tfxHurt, tfxWeatherImmune, tfxDouble, tfxHealMul, tfxStatusMul } from './trait_fx.js';   // trait Details Sk221-270
export function dealDamage(world, target, amount, opts = {}) {
  if (!target || target.dead || !(amount > 0)) return 0;
  const source = opts.source || null;
  const isPlayer = target.kind === 'player';
  if (isPlayer) {
    if (target.downed) return 0;
    // C017 Cao Ren: Great Wall of Fan Castle - hits on allies near him are taken by him instead
    const cr = target._crLinkTo;
    if (cr && cr !== target && !opts.friendly && !opts._crRedir && cr._crGuardUntil > world.time && !cr.dead && !cr.downed && !cr.out) {
      if (cr._crRun) cr._crRun.taken++;
      return dealDamage(world, cr, amount, Object.assign({}, opts, { _crRedir: true }));
    }
    // STEALTH RULE (กฏกายหายตัว, user 2026-10-31 "ต้องโดนสกิลหมู่ด้วยและเผยตัว"): a hero hidden by a vanish ult (_wyHide: Wei Yan, Zhou Tai,
    // Ling Tong, Zhu Rong, Yan Liang, Huangfu Song, camp NPC Shadow Step) is untargetable - basic weapon hits, aimed / homing projectiles and
    // single-target spells miss him - but EVERY AREA hit (opts.aoe: physical or magic ground circles, cones, waves / lines, explosions,
    // meteors, weather ticks, ring waves, monster / boss slams + breath) lands and REVEALS him (his vanish buffs keep running).
    // hitCircle / hitArc / hitLine set opts.aoe themselves; hand-written area loops use areaFoe() + { aoe: true }. Legacy: ground magic
    // (magic, not a projectile, not opts.basic / opts.single) still counts as an area hit.
    if (target._wyHide && target.vanishT > 0 && !opts.friendly && !opts.basic && !opts.single && target._wyReveal
      && (opts.aoe || ((MAGIC_KINDS.has(opts.kind) || opts.dmgType === 'magic') && !(source && source.kind === 'projectile') && !opts.projectile))) target._wyReveal(world);
    if (target.vanishT > 0 && !opts.friendly && !(target._cpMarkUntil > world.time)) return 0;   // V5 Rei's Vanish: ignores every attack and hazard (C062 Cao Pi's mark: still seen and hit)
    if (!opts.ignoreInvuln && (target.invuln > 0 || target.dashing)) return 0;
    if (world.game && world.game.debug && world.game.debug.invincible) return 0;
  } else if (target.hp <= 0 || target._killed) return 0;
  if (target.invulnerable) return 0;
  if (opts.weather && isPlayer && !opts.friendly && tfxWeatherImmune(target)) { world.fx.number(target.x, target.y - (target.height || 100) - 30, 0, { text: 'กันอากาศ', color: '#c8e8ff' }); return 0; }   // VAGABOND
  if (source && source.team && target.team && source.team === target.team && source !== target && !opts.friendly) return 0;
  // MARCH duel (game/march.js): champion and duelist only hit each other
  if (target.duelFoe && source && source.kind === 'player' && source !== target.duelFoe) return 0;
  if (source && source.duelFoe && isPlayer && target !== source.duelFoe) return 0;
  // C084 Hua Xiong: Iron Duel - the challenged foe only hurts Hua Xiong, and only with PHYSICAL hits; Hua Xiong's own hits are physical too
  { const dsrc = source && (source.owner || source);
    if (dsrc && dsrc._hxDuelUntil > world.time && dsrc._hxDuelBy && !dsrc._hxDuelBy.dead && !dsrc._hxDuelBy.downed) {
      if (isPlayer && target !== dsrc._hxDuelBy) return 0;
      opts = Object.assign({}, opts, { dmgType: 'physical', kind: MAGIC_KINDS.has(opts.kind) ? 'phys' : opts.kind });
    }
    if (dsrc && dsrc._hxDuelSelfUntil > world.time) opts = Object.assign({}, opts, { dmgType: 'physical', kind: MAGIC_KINDS.has(opts.kind) ? 'phys' : opts.kind }); }
  // V10 Zhuge Liang's East Wind storm: a blinded attacker (monster or enemy hero, incl. its projectiles) misses
  if (!opts.isDot && !opts.friendly && blindMiss(world, source, target)) return 0;
  const mods = world.mods;
  const srcIsPlayer = !!(source && source.kind === 'player');
  let dmg = amount;
  // archer platforms (camp, bot_battle.js towerSpots): high ground - shots from up there +50%, hits taken up there -50%
  if (world.towerSpots) {
    const up = (u) => { const t = u && world.towerSpots.get(u); return !!t && Math.hypot(u.x - t.x, u.y - t.y) < 60; };
    if (up(source)) dmg *= 1.5;
    if (up(target)) dmg *= 0.5;
  }
  let crit = opts.crit;
  // ---- V3 stats: hero power vs monster DEF, monster hit typing + LUCKY dodge
  let floorHit = false, hitDef = 0, realHit = false;
  if (opts.effectTick || opts.thorns) realHit = true;   // thorns / reflect: already the final number (audit 2026-10-25: was x ENEMY_SCALE again)   // a status effect's % max HP tick (game/effects.js): already the final number
  else if (srcIsPlayer && opts.pet) {   // pet hits (user 2026-10-25: "ดาเมจของสัตว์เลี้ยง มันไม่ควรตีทะลุเกราะ ... ใช้สูตรเดียวกัน
    // ตีแล้วหักลบพลังป้องกันปกติ ตีไม่เข้าก็สุ่ม 1-50"): the pet's power (def dmg x ENEMY_SCALE) - the target's armour + rand
    realHit = true;
    opts.dmgType = 'physical';
    const flat = target.flatArmor;
    const arm = Math.max(0, (flat != null ? flat : isPlayer ? target.def || 0 : target.kind === 'enemy' && !opts.ignoreDef ? monsterDef(world, target, false) * MF.enemyArmor : 0) - effectMinus(target, 'Armor'));
    dmg = Math.max(0, dmg * ENEMY_SCALE - arm) + rng.int(MF.rand[0], MF.rand[1]);
  } else if (srcIsPlayer && (!opts.proc || opts.isDot)) {   // proc DoTs (bomber / mage burns) go through the sheet too (audit 2026-10-25)
    const magic = (opts.dmgType || source.dmgType) === 'magic';
    opts.dmgType = magic ? 'magic' : 'physical';
    if (opts.ranged == null) opts.ranged = !!(source.cs && source.cs.ranged);
    // opts.ignoreDef: no monster DEF / M.DEF; opts.flatPower: the amount already IS the caster's power (Zhuge Liang's
    // storm = x M.ATK) -> no power curve on top
    const MK = target._cpMarkUntil > world.time ? 1 - (target._cpMark || 0) : 1;   // C062 Cao Pi: Mark of the Emperor - DEF and M.DEF x (1 - _cpMark)
    const D = (target.kind === 'enemy' && !opts.isDot && !opts.ignoreDef ? monsterDef(world, target, magic) : 0) * MK;
    const SP = (target.kind === 'enemy' || isPlayer) && source.cs && source.cs.sheetPower;
    if (SP > 0 && opts.isDot) { realHit = true; dmg = dotDamage(target, dmg); }   // damage over time = its own HP points (game/mtw_hit.js, user 2026-10-28)
    else if (SP > 0) {   // REAL numbers: hero page Damage x skill % (amount / basic-attack base) - armour x ENEMY_SCALE (data/config.js)
      realHit = true;
      const basic = (source.hero && source.hero.stats && source.hero.stats.basic && source.hero.stats.basic.dmg) || 10;
      // SKILL / ULT hits (user 2026-10-28: "409+30 เท่านั้น ไม่มีคูณ ไปแก้ทุกสกิล"): hero-page Damage (M.Dmg for magic) + the skill's own number,
      // NO x (skill / basic-attack) ratio. Basic attacks keep Damage x (amount / basic-attack base) (= Damage for a normal swing).
      const sl = opts.isUlt ? 'ult' : opts.isSkill ? 'skill' : CAST.slot, skillHit = sl === 'skill' || sl === 'ult';
      const raw = (opts.flatPower ? dmg * SP / Math.max(0.01, source.power || 1) : skillHit ? SP + dmg : dmg * SP / basic) - effectMinus(source, magic ? 'M.Dmg' : 'Damage');   // bleed
      const flat = magic ? target.flatMArmor : target.flatArmor;   // a fixed armour (training dummies: 0 / 300 / 1000)
      const arm = Math.max(0, (flat != null ? flat * MK : isPlayer ? Math.floor((magic ? target.mdef : target.def) || 0) * MK : D * MF.enemyArmor) - effectMinus(target, magic ? 'M.Def' : 'Armor'));   // cold   // hero target (PvP / Bot Battle): its own Armor / M.Def
      dmg = Math.max(0, raw - arm) + rng.int(MF.rand[0], MF.rand[1]);   // the user's formula (data/config.js MTW_FORMULA)
      if (opts.outMul > 0) dmg *= opts.outMul;   // a hit that deals only a share of the formula (C Yan Liang's Shadow Twin: 1/4)
    } else {
      const k = opts.flatPower ? 1 : powerCurve(source, D);
      if (k <= 0) floorHit = true; else dmg *= k;
    }
    if (opts.burn && opts.burn.dps > 0 && !realHit) opts = Object.assign({}, opts, { burn: Object.assign({}, opts.burn, { dps: opts.burn.dps * powerCurve(source, 0) }) });   // real numbers: the burn ticks come back through the sheet path
  } else if (isPlayer && !opts.friendly && !srcIsPlayer) {
    if (opts.isDot && target.cs && target.cs.sheet) { dmg = dotDamage(target, dmg); realHit = true; }   // damage over time = its own HP points (user 2026-10-28)
    else if (opts.isDot) dmg *= 1 + V3.lvlHp * Math.max(0, partyL(world) - 1) * growthK(target);   // monster DoTs: mild party-level scaling
    else if (target.cs && target.cs.sheet && enemyOf(source)) {   // ONE formula (game/mtw_hit.js): Critical -> Block -> Counter -> Hit/Miss -> damage
      const en = enemyOf(source);
      const magicIn = opts.dmgType ? opts.dmgType === 'magic' : MAGIC_KINDS.has(opts.kind);
      // LUCKY DODGE for sheet heroes too (user 2026-10-31: "lucky+100 แล้วแต่ยังโดนสกิลอยู่ ตามหลักต้องอมตะ"): Lucky % = chance to dodge
      // the whole hit - basics, skills, magic, AoE alike (V3.luckyHalf = 1); Lucky 100 (cap) = every enemy hit misses. Was only in monsterHit.
      if (!opts.unblockable && !opts.isDot && tfxDodge(world, target)) return 0;   // PARANOID: one hit every 10 s
      if (!opts.unblockable) {
        const S = statsOf(target), lk = S ? S.Lucky || 0 : 0;
        if (lk > 0) {
          const full = !magicIn && !opts.ranged && !opts.heavy && !opts.isSkill;
          if (rng.next() < Math.min(V3.luckyCap, (lk / 100) * (full ? 1 : magicIn ? V3.luckyMagic : V3.luckyHalf))) { luckyPop(world, target); return 0; }   // magic: half (user 2026-11-01)
        }
      }
      if (crit === undefined) crit = rng.chance(critBase(en, target));
      if (!crit && !opts.mtwCounter) {
        const gt = gate(en, target, magicIn);
        if (gt === 'block') { world.fx.number(target.x, target.y - target.height, 0, { text: 'BLOCK', color: '#c8e0ff' }); return 0; }
        if (gt === 'counter') { counterBlow(world, dealDamage, target, en); return 0; }
        if (gt === 'miss') { missPop(world, target); return 0; }
      }
      // the armour goes through hitDef, so armour buffs (Jiang Qin, Dong Min, He Yi ...) still raise it before the subtraction below
      dmg = Math.max(0, dmg * MF.enemyDmg - effectMinus(en, magicIn ? 'M.Dmg' : 'Damage'));   // bleed on the enemy
      hitDef = { magic: magicIn, ranged: opts.ranged, offset: 0, lvl: 0, def: Math.max(0, Math.floor(magicIn ? target.mdef : target.def) - effectMinus(target, magicIn ? 'M.Def' : 'Armor')), real: true, base: dmg };   // floored like the hero page
      realHit = true;
    } else {
      const h = monsterHit(world, source, target, opts);
      if (h.dodge) { luckyPop(world, target); return 0; }
      hitDef = h;
    }
  }
  if (srcIsPlayer) {
    const fg = source.cs && source.cs.forge;   // Blacksmith random options (stats.js computeStats().forge, % points)
    if (crit === undefined) {
      const base = realHit ? critBase(source, target) : COMBAT.critChance;   // ONE formula: Critical - the target's Lucky (game/mtw_hit.js)
      let cc = mods && mods.stat ? mods.stat(source, 'crit', base) : base;
      if (fg && fg.crit > 0) cc += fg.crit / 100;   // option "Critical +1..5%"
      if (source.lineBuff && source.lineBuff.crit) cc += source.lineBuff.crit;   // army back-row CRIT buff
      const tr = source.hero && source.hero.trait;
      if (tr && tr.id === 'stargazer') cc += tr.crit || 0;   // V4 Sora: Stargazer +10 % crit chance
      if (tr && tr.id === 'bright_fortune') cc += tr.crit || 0;   // V10 Aurel: Bright Fortune
      if (source._luckUntil > world.time) cc += source._luckCrit || 0;   // THIEF: Lucky Streak (+crit points)
      if (tr && tr.id === 'hunters_patience' && Math.hypot(target.x - source.x, target.y - source.y) > (tr.far || 450)) cc += tr.crit || 0;   // ARCHER: Hunter's Patience
      // V5 Rei: Killer Instinct +15 % crit chance vs monsters below half HP
      if (tr && tr.id === 'killer_instinct' && target.maxHp > 0 && target.hp < target.maxHp * (tr.below || 0.5)) cc += tr.crit || 0;
      if (source._blessUntil > world.time) cc += source._blessCrit || 0;   // V10 Oren: Dawn Blessing
      if (source._gunUntil > world.time) cc += source._gunCrit || 0;   // GUNNER: Quick Draw
      if (source._akUntil > world.time) cc += source._akCrit || 0;   // AK-47 test heroes: Full Auto (abilities_akrifle.js)
      if (source._jlUltUntil > world.time) cc += (source._jlCrit || 0) / 100;   // C109 Ji Ling: War God Fury (+Critical points)
      if (source._ztCritUntil > world.time) cc += (source._ztCrit || 0) / 100;   // C023 Zhou Tai: Keen Edge (+Critical points)
      if (source._ylCritUntil > world.time) cc += (source._ylCrit || 0) / 100;   // C036 Yan Liang: Vanishing Fang (+Critical points)
      if (source._gsfCritUntil > world.time) cc += (source._gsfCrit || 0) / 100;   // C125 Gongsun Fan: Blood Rush (+Critical points)
      if (source._hdCritUntil > world.time) cc += (source._hdCrit || 0) / 100;   // C075 Han Dang: Veteran's Edge (+Critical points)
      if (source._ltUntil > world.time) cc += (source._ltCrit || 0) / 100;   // C028 Ling Tong: Venom Flame Fangs (+Critical points)
      if (source._zjCritUntil > world.time) cc += (source._zjCrit || 0) / 100;   // C082 Zhu Jun: Hawk Focus (+Critical points)
      if (source._tscCritUntil > world.time) cc += (source._tscCrit || 0) / 100;   // C024 Taishi Ci: Twin Baton Frenzy (+Critical points)
      if (source._yxAtkUntil > world.time) cc += (source._yxCrit || 0) / 100;   // C116 Yuan Xi: Wu Marine Fury (+crit points)
      if (source._sjCritUntil > world.time) cc += (source._sjCrit || 0) / 100;   // Snow Jade: Ice Focus (+crit points)
      if (source._wyUltUntil > world.time) cc += source._wyCrit || 0;   // C010 Wei Yan: Shadow Raid +Critical
      if (source._hfsCritUntil > world.time) cc += (source._hfsCrit || 0) / 100;   // C083 Huangfu Song: Phantom Spear (+Critical points)
      if (source._zmUntil > world.time) cc += (source._zmCrit || 0) / 100;   // C142 Zhang Miao: Eagle Sight (+Critical points)
      if (tr && tr.id === 'long_barrel') cc += tr.crit || 0;   // gunner rule: long guns +10 % crit (twin pistols fire 2 bullets instead)
      crit = rng.chance(cc);
      if (source._hfsFirst && !opts.isDot && !opts.thorns && !opts.proc && !opts.friendly) { crit = true; source._hfsFirst = false; }   // C083 Huangfu Song: Phantom Spear - his first hit after vanishing is a sure Critical
    }
    if (realHit && !crit && !opts.isDot && !opts.mtwCounter && !opts.friendly && !opts.pet && !opts.thorns && !opts.effectTick && !opts.weather) {   // Block -> Counter -> Hit/Miss (a Critical skips them)
      const gt = gate(source, target, (opts.dmgType || source.dmgType) === 'magic');
      if (gt === 'block') { world.fx.number(target.x, target.y - (target.height || 100), 0, { text: 'BLOCK', color: '#c8e0ff' }); return 0; }
      if (gt === 'counter') { counterBlow(world, dealDamage, target, source); return 0; }
      if (gt === 'miss') { missPop(world, target); return 0; }
    }
    // V2.1 red flag zone: +25 % for ranged / magic heroes (basic, skill and ult alike)
    if (source.zone && source.zone.red && source.hero && source.hero.attackType && source.hero.attackType !== 'melee') dmg *= FLAG_ZONE.redDmg;
    if (source.dread) dmg *= SANITY.dreadDmg;
    const hid = source.hero && source.hero.id;
    const st = target.status;
    if (hid === 'mira' && st && st.burn.t > 0) dmg *= TRAITS.mira.vsBurning;
    if (hid === 'yuki' && st && (st.chill > 0 || st.freeze > 0)) dmg *= TRAITS.yuki.vsChilled;
    for (const p of world.players) {
      if (p !== source && !p.downed && p.hero && p.hero.id === 'gus') {
        const dx = p.x - source.x, dy = p.y - source.y;
        if (dx * dx + dy * dy < TRAITS.gus.auraRange * TRAITS.gus.auraRange) { dmg *= TRAITS.gus.auraDmg; break; }
      }
    }
    if (source.dmgMul) dmg *= source.dmgMul;
    if (hid === 'machao') dmg *= xiliangMul(world, source);   // V10 Ma Chao: Xiliang Blood stacks
    if (hid === 'huangzhong') dmg *= neverTooOldMul(source);   // V10 Huang Zhong: Never Too Old (below half HP)
    if (hid === 'sumi' && (opts.isSkill || opts.isUlt)) dmg *= inkMul(world, source, target);   // V10 Sumi: Ink Mark stacks
    if (hid === 'invo' && !opts.isDot) dmg *= hymnMul(source, target);   // V10 Invo: Moonlit Hymn (+dmg vs stunned / burning)
    dmg *= noonMul(world, source);   // V10 Solenne: Noon Blessing (+damage on heroes she healed)
    if (hid && KIT_HOOKS.outgoing[hid]) dmg = KIT_HOOKS.outgoing[hid](world, source, target, dmg, opts);   // STORY heroes (Nell: Dowbrook Duo)
    // options "Damage vs Monsters / Bosses / Heroes +1..10%" (data/items.js OPTION_POOLS slot 3): physical and magic hits alike (Heroes = PvP / Bot Battle)
    if (fg) { const pct = isPlayer ? fg.human : target.boss ? fg.boss : fg.monster; if (pct > 0) dmg *= 1 + pct / 100; }
  } else crit = !!crit;
  if (srcIsPlayer && source._marchUntil > world.time && (opts.dmgType || source.dmgType) !== 'magic') dmg *= 1 + (source._marchAtk || 0);   // ACOLYTE Grace: Blessed March +physical ATK
  // C010 Wei Yan: Raider's Fury (skill) / Shadow Raid (ult) +physical ATK, each on its own timer
  if (srcIsPlayer && (opts.dmgType || source.dmgType) === 'magic' && (source._yxMatkUntil > world.time || source._cdMatkUntil > world.time || source._smyUntil > world.time)) dmg *= 1 + (source._yxMatkUntil > world.time ? source._yxMatk || 0 : 0) + (source._cdMatkUntil > world.time ? source._cdMatk || 0 : 0) + (source._smyUntil > world.time ? source._smyMatk || 0 : 0);   // C116 Yuan Xi: Spirit Totem (+magic damage), C138 Chen Deng: Tide Blessing (team), C020 Sima Yi: Wolf's Aegis (team)
  if (srcIsPlayer && source._lrUntil > world.time && !opts.isDot && !opts.thorns) dmg *= 1 + (source._lrAtk || 0);   // C088 Li Ru: Dark Scheme (+physical AND magic damage)
  if (srcIsPlayer && (opts.dmgType || source.dmgType) !== 'magic') dmg *= 1 + (source._wySkUntil > world.time ? source._wySkAtk || 0 : 0) + (source._wyUltUntil > world.time ? source._wyUltAtk || 0 : 0) + (source._ghAtkUntil > world.time ? source._ghAtk || 0 : 0) + (source._zbAtkUntil > world.time ? source._zbAtk || 0 : 0) + (source._zlAtkUntil > world.time ? source._zlAtk || 0 : 0) + (source._jqAtkUntil > world.time ? source._jqAtk || 0 : 0) + (source._gyAtkUntil > world.time ? source._gyAtk || 0 : 0) + (source._yxAtkUntil > world.time ? source._yxAtk || 0 : 0) + (source._gkAtkUntil > world.time ? source._gkAtk || 0 : 0) + (source._jlAtkUntil > world.time ? source._jlAtk || 0 : 0) + (source._jlUltUntil > world.time ? source._jlUltAtk || 0 : 0) + (source._xdAtkUntil > world.time ? source._xdAtk || 0 : 0) + (source._ztAtkUntil > world.time ? source._ztAtk || 0 : 0) + (source._scAtkUntil > world.time ? source._scAtk || 0 : 0) + (source._ltAtkUntil > world.time ? source._ltAtk || 0 : 0) + (source._zjAtkUntil > world.time ? source._zjAtk || 0 : 0) + (source._zkAtkUntil > world.time ? source._zkAtk || 0 : 0) + (source._zb2AtkUntil > world.time ? source._zb2Atk || 0 : 0) + (source._hdAtkUntil > world.time ? source._hdAtk || 0 : 0) + (source._zcAtkUntil > world.time ? source._zcAtk || 0 : 0) + (source._ljUntil > world.time ? source._ljAtk || 0 : 0) + (source._gsiUntil > world.time ? source._gsiAtk || 0 : 0) + (source._zhUntil > world.time ? source._zhAtk || 0 : 0) + (source._hjUntil > world.time ? source._hjAtk || 0 : 0) + (source._krUntil > world.time ? source._krAtk || 0 : 0);   // + C086 Li Jue Venom Rounds, C087 Guo Si Fire Rounds   // + C054 Zhou Cang Loyal Guard   // + C075 Han Dang Veteran's Edge   // + C059 Zhang Bao War Cry (team)   // + C141 Zhuge Ke Far-Reaching Genius   // + C018 Xiahou Dun One-Eyed Fury (team)   // + C109 Ji Ling Battle Surge / War God Fury   // + C123 Gongsun Yuan, C114 Gongsun Kang War Fury   // C139 Guan Hai War Cry, C090 Zhang Bao Fury, C089 Zhang Liang Aim, C073 Jiang Qin Resolve
  if (srcIsPlayer && source._sjUltUntil > world.time) dmg *= 1 + (source._sjAtk || 0);   // Snow Jade: Winter Volley +damage
  if (srcIsPlayer && source._msAtkUntil > world.time && (opts.dmgType || source.dmgType) !== 'magic') dmg *= 1 + (source._msAtk || 0);   // Misa: Night Veil +physical damage
  if (srcIsPlayer && source.lineBuff && source.lineBuff.atk > 0 && !opts.isDot && !opts.thorns && !opts.effectTick) dmg *= 1 + source.lineBuff.atk;
  if (srcIsPlayer && !opts.isDot && !opts.thorns && !opts.effectTick && !opts.weather) dmg *= tfxAtkMul(source, (opts.dmgType || source.dmgType) === 'magic', world);   // traits: army TEACHER, CAMPANION, ROWDY, GENIUS   // ARMY middle line: +10% physical and magic damage
  if (srcIsPlayer && source.hero && source.hero.scale && !opts.isDot && !opts.proc && !opts.thorns && !opts.effectTick && !opts.weather && !opts.pet && !opts.friendly) {
    const slot = opts.isUlt ? 'ult' : opts.isSkill ? 'skill' : CAST.slot, sc = slot && source.hero.scale[slot];
    if (sc) { const q = scaleParts(source, sc); dmg = Math.max(0, dmg * q.mul + q.add); }   // skill power scaling (หลังบ้าน: + ค่าพลัง, % or flat)
  }
  if (crit) dmg *= (realHit ? MF.critMult : COMBAT.critMult) + (srcIsPlayer && source._blessUntil > world.time ? source._blessCdmg || 0 : 0);   // V10 Oren: Dawn Blessing crit damage
  // THIEF: Twin Fang Frenzy - while it lasts every basic hit has doubleChance to hit twice: that hit's damage x2 and it
  // shows as the black & white DOUBLE! badge (a crit on top adds a small red CRIT! tag)
  let dbl = false;
  // C043 Lady Zhurong: trait thief_double = the thief's DOUBLE always on (trait.doubleChance; the higher chance wins)
  const dblCh = !srcIsPlayer ? 0 : Math.max(source._dblUntil > world.time ? source._dblChance || 0 : 0, (source.hero && source.hero.trait && source.hero.trait.id === 'thief_double' && source.hero.trait.doubleChance) || 0);
  if (dblCh > 0 && CAST.slot === 'basic' && !opts.isSkill && !opts.isUlt && !opts.isDot && !opts.proc && rng.chance(dblCh)) {
    dbl = true; dmg *= TN('thief', 'ult', 'doubleMul') * (source._dblMulUntil > world.time ? source._dblMul || 1 : 1); source._dblHits = (source._dblHits || 0) + 1;   // C078 Xu Sheng ult: DOUBLE damage x2 more
  }
  if (mods && mods.outgoing) dmg = mods.outgoing(source, target, dmg, opts);
  if (mods && mods.incoming) dmg = mods.incoming(source, target, dmg, opts);
  if (isPlayer && target.hero && target.hero.id === 'bram') dmg *= TRAITS.bram.takenMul;
  if (isPlayer && target.hero && target.hero.trait && (target.hero.trait.id === 'sword_discipline' || target.hero.trait.id === 'steady_faith' || target.hero.trait.id === 'mace_might' || target.hero.trait.id === 'iron_discipline')) dmg *= 1 - (target.hero.trait.cut || 0);   // Swordman, C114 Gongsun Kang, C015 Xu Huang (2026-10-25: mace_might was never read)
  // V7 Guan Yu: Unwavering Loyalty - trait.takenMul while another hero stands within trait.r
  const ttr = isPlayer && target.hero && target.hero.trait;
  if (ttr && ttr.id === 'unwavering_loyalty' && allyNear(world, target, ttr.r || 300)) dmg *= ttr.takenMul || 0.85;
  // V10 Zhao Yun: Lone Rider - trait.takenMul while NO ally stands within trait.r
  if (ttr && ttr.id === 'lone_rider' && loneRider(world, target)) dmg *= ttr.takenMul || 0.9;
  // V10 Brynn: Squire's Resolve - trait.takenMul while below trait.below of max HP
  if (ttr && ttr.id === 'squires_resolve' && target.maxHp > 0 && target.hp < target.maxHp * (ttr.below || 0.5)) dmg *= ttr.takenMul || 0.85;
  if (ttr && KIT_HOOKS.taken[ttr.id]) dmg = KIT_HOOKS.taken[ttr.id](world, target, dmg, opts, source);   // STORY Odo: Steadfast Guard
  if (target.takenMul != null) dmg *= target.takenMul;
  if (target._relicGuardUntil > world.time) dmg *= 1 - (target._relicGuard || 0);   // RELIC SKILL Shell Armor (data/relic_skills.js nb_12, 2026-11-07)
  if (target.rageTaken != null) dmg *= target.rageTaken;   // an enraged boss is tougher (game/boss_rage.js)
  if (target.modifyIncoming) dmg = target.modifyIncoming(dmg, opts, world, source);
  // V10 Barley: Kuri the shiba takes a share of every hit on him into its own HP (abilities_barley.js KuriCompanion.guard)
  if (target._guard && !opts.friendly) dmg = target._guard(world, dmg, opts);
  // C146 Yu She: Hidden Form - while on, physical hits pass through him (IMMUNE); magic still hits
  if (isPlayer && target._ghostUntil > world.time && !opts.friendly && dmg > 0) {
    const mg = (opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind);
    if (!mg) { world.fx.number(target.x, target.y - target.height, 0, { text: 'IMMUNE', color: '#c8f0ff' }); target._ghostBlocked = (target._ghostBlocked || 0) + 1; return 0; }
  }
  // C133 Yan Gang: Wind Step - _ygDodge chance that a hit on him misses (DoTs and friendly hits excluded)
  if (isPlayer && target._ygDodgeUntil > world.time && target._ygDodge > 0 && !opts.friendly && !opts.isDot && dmg > 0 && rng.chance(target._ygDodge)) {
    target._ygDodged = (target._ygDodged || 0) + 1; world.fx.number(target.x, target.y - target.height, 0, { text: 'MISS', color: '#d8fbff' }); return 0;
  }
  // C116 Yuan Xi: Wu Marine Fury - _yxBlock % chance that a hit on him is blocked
  if (isPlayer && target._yxBlockUntil > world.time && target._yxBlock > 0 && !opts.friendly && dmg > 0 && rng.chance(target._yxBlock / 100)) {
    world.fx.number(target.x, target.y - target.height, 0, { text: 'BLOCK', color: '#c8e0ff' }); return 0;
  }
  // C013 Dian Wei: Iron Guard - _dwBlock % chance that a hit on a guarded hero is blocked (0 damage, BLOCK text)
  if (isPlayer && target._dwBlockUntil > world.time && target._dwBlock > 0 && !opts.friendly && dmg > 0 && rng.chance(target._dwBlock / 100)) {
    world.fx.number(target.x, target.y - target.height, 0, { text: 'BLOCK', color: '#ffd27a' }); target._dwBlocked = (target._dwBlocked || 0) + 1; return 0;
  }
  // C070 Yu Jin: Iron Wall of Wei - magic damage is blocked completely; otherwise the little bear may take the hit instead
  if (isPlayer && target._yjWardUntil > world.time && !opts.friendly && dmg > 0) {
    const mg = hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind));
    if (mg) { world.fx.number(target.x, target.y - target.height, 0, { text: 'IMMUNE', color: '#d8b8ff' }); return 0; }
    if (target._yjBear && rng.chance(target._yjBearChance || 0)) {
      target._yjBear.hit = world.time; if (target._yjRun) target._yjRun.blocked++;
      world.fx.number(target.x, target.y - target.height, 0, { text: 'GUARD', color: '#ffd27a' }); return 0;
    }
  }
  // C017 Cao Ren: Jade Aegis (-_crMres magic damage) / his white bear takes a hit on him (_crBear chance)
  if (isPlayer && !opts.friendly && dmg > 0) {
    if (target._crWardUntil > world.time && (hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind)))) dmg *= 1 - (target._crMres || 0);
    if (target._crGuardUntil > world.time && target._crBear > 0 && rng.chance(target._crBear)) {
      target._crBearHit = world.time; if (target._crRun) target._crRun.bearBlocks++;
      world.fx.number(target.x, target.y - target.height, 0, { text: 'BEAR GUARD', color: '#e8f4ff' }); return 0;
    }
  }
  if (!(dmg > 0)) return 0;
  // V10 Celine: Sanctuary of Wings - heroes inside her dome take _sanctDr less damage
  if (isPlayer && target._sanctUntil > world.time && target._sanctW === world && !opts.friendly) dmg *= 1 - (target._sanctDr || 0);
  // V10 Nils: Cosy Campfire - +_cfAmt DEF / M.DEF while (and shortly after) standing at his campfire
  if (isPlayer && target._cfUntil > world.time && target._cfAmt > 0) {
    if (hitDef) hitDef.def *= 1 + target._cfAmt;
    else if (srcIsPlayer && !opts.friendly) dmg /= 1 + target._cfAmt;   // hero vs hero (Bot Battle / PvP): same value as a damage cut
  }
  // C011 Cao Cao: Wei Bulwark - +_ccMdef M.DEF / +_ccDef DEF while it lasts; Tidal Surge "wet" heroes lose _wetArmor DEF
  if (isPlayer && target._ccGuardUntil > world.time && !opts.friendly) {
    const k = 1 + ((hitDef ? hitDef.magic : (opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind)) ? target._ccMdef || 0 : target._ccDef || 0);
    if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k;
  }
  // C021 Sun Quan: Lord of the Southland - +_sqDef PHYSICAL DEF while it lasts
  if (isPlayer && target._sqUntil > world.time && !opts.friendly) {
    const mg = hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind));
    if (!mg) { const k = 1 + (target._sqDef || 0); if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k; }
  }
  // C097 Zhang Shiping: his shiba Jinbao (PET passive, abilities_zhangshiping.js) - ARMOR +def.armor vs PHYSICAL hits while Jinbao is awake
  if (isPlayer && target._zspDog && !opts.friendly) {
    const g = target._zspDog, arm = g.owner === target && !g.dead && !(g.leaving > 0) && g.state !== 'ko' ? (g.def && g.def.armor) || 0 : 0;
    const mg = hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind));
    if (arm > 0 && !mg) { if (hitDef) hitDef.def += arm; else if (srcIsPlayer) dmg = Math.max(1, dmg - arm); }
  }
  // C035 Gongsun Zan: White Horse General - +_gszDef PHYSICAL DEF while riding
  if (isPlayer && target._gszUntil > world.time && !opts.friendly) {
    const mg = hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind));
    if (!mg) { const k = 1 + (target._gszDef || 0); if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k; }
  }
  // C033 Yuan Shao: Lord's Guard - +_yshDef DEF and M.DEF while it lasts
  if (isPlayer && target._yshUntil > world.time && !opts.friendly) { const k = 1 + (target._yshDef || 0); if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k; }
  // C106 Dong Tuna: Beast Hide - +_dtnDef DEF and M.DEF while it lasts
  if (isPlayer && target._dtnDefUntil > world.time && !opts.friendly) dmg /= 1 + (target._dtnDef || 0);   // a straight cut like Li Dian's (heroes' raw DEF is small: x1.3 DEF would barely show)
  // C020 Sima Yi: Wolf's Aegis - +_smyDef DEF and M.DEF while it lasts
  if (isPlayer && target._smyUntil > world.time && !opts.friendly) { const k = 1 + (target._smyDef || 0); if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k; }
  if (isPlayer && target._ldDefUntil > world.time && !opts.friendly) dmg /= 1 + (target._ldDef || 0);   // C144 Li Dian: Scholar's Guard (+15% DEF and M.DEF as a straight cut: heroes' raw DEF is small, like Yuan Xi's M.DEF)
  // C073 Jiang Qin: Tiger's Resolve - +_jqDef PHYSICAL DEF while it lasts; C140 He Yi: Rebel Rally - +_hyDef PHYSICAL DEF
  if (isPlayer && (target._jqDefUntil > world.time || target._hyDefUntil > world.time) && !opts.friendly) {
    const mg = hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind));
    const k = (1 + (target._jqDefUntil > world.time ? target._jqDef || 0 : 0)) * (1 + (target._hyDefUntil > world.time ? target._hyDef || 0 : 0));
    if (!mg) { if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k; }
  }
  // STORY Tie Ping: Shield Bang Rally - +_tpDef PHYSICAL DEF while it lasts (abilities_tp_xm.js)
  if (isPlayer && target._tpDefUntil > world.time && !opts.friendly) {
    const mg = hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind));
    const k = 1 + (target._tpDef || 0);
    if (!mg) { if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k; }
  }
  // C116 Yuan Xi: Spirit Totem - +_yxMdef M.DEF while it lasts
  if (isPlayer && target._yxMdefUntil > world.time && !opts.friendly && (hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind)))) {
    dmg /= 1 + (target._yxMdef || 0);   // a straight cut: heroes' M.Def is small, so x1.2 M.Def would barely show
  }
  if (isPlayer && !opts.friendly && target.lineBuff && target.lineBuff.def > 0) { const k = 1 + target.lineBuff.def; if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k; }
  if (isPlayer && !opts.friendly) { const mg = hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind)), k = tfxDefMul(target, mg, world); if (k !== 1) { if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k; } }   // traits: army PEASANT, CALM, ARROGANT, BRAVE shout   // ARMY front line: +10% Armor and M.Def
  if (isPlayer && !opts.friendly && target._brDefUntil > world.time) { const k = 1 + (target._brDef || 0); if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k; }   // Bruno: Tea Guard (+physical and magic defence)
  // C108 Dong Min: Tortoise Formation (+_dmDef PHYSICAL DEF) and the War Banner (Armor +_dmArmor, M.Def +_dmMdef while inside it)
  if (isPlayer && !opts.friendly && (target._dmDefUntil > world.time || target._dmFlagUntil > world.time)) {
    const mg = hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind));
    let k = 1;
    if (!mg && target._dmDefUntil > world.time) k *= 1 + (target._dmDef || 0);
    if (target._dmFlagUntil > world.time) k *= 1 + ((mg ? target._dmMdef : target._dmArmor) || 0);
    if (hitDef) hitDef.def *= k; else if (srcIsPlayer) dmg /= k;
  }
  if (isPlayer && target._wetUntil > world.time && !opts.friendly && !(hitDef && hitDef.magic)) {
    if (hitDef) hitDef.def *= 1 - (target._wetArmor || 0); else if (srcIsPlayer) dmg *= 1 + (target._wetArmor || 0);
  }
  if (hitDef) {
    // monster -> hero: + flat offset (the hero's level-1 DEF, so level 1 / no gear = pre-V3 damage) + party-level
    // scaling, - DEF / M.DEF; DEF >= raw -> 1..5
    const raw = dmg + hitDef.offset + hitDef.lvl;
    // the user's formula (data/config.js MTW_FORMULA): (Damage - Armor + rand) and THEN the crit x1.5 / taken-% multipliers (audit
    // 2026-10-25: they were applied before the armour) - mul = everything that multiplied the hit since hitDef was made
    if (hitDef.real) { const mul = hitDef.base > 0 ? dmg / hitDef.base : 1; dmg = (Math.max(0, hitDef.base + hitDef.offset + hitDef.lvl - hitDef.def) + rng.int(MF.rand[0], MF.rand[1])) * mul; }
    else {
      dmg = raw - hitDef.def;
      if (dmg < 1 && hitDef.def >= raw) floorHit = true;
    }
  }
  // V10 Ma Chao's lion roar: a weakened attacker (monster / enemy hero, incl. its projectiles) deals _weakAmt less
  { const wa = weakAttacker(world, source); if (wa && !opts.friendly) dmg *= 1 - wa._weakAmt; }
  if (floorHit) dmg = V3.minHit[0] + Math.floor(rng.next() * (V3.minHit[1] - V3.minHit[0] + 1));
  if (target.kind === 'enemy' && (!realHit || floorHit)) dmg *= ENEMY_SCALE;   // enemy HP is x ENEMY_SCALE: every other hit on an enemy follows
  dmg = Math.max(1, Math.round(dmg));
  if (isPlayer && !srcIsPlayer && source) { const en0 = enemyOf(source); if (en0 && en0._hitK) dmg = Math.max(1, Math.round(dmg * en0._hitK)); }   // a miniboss against a low level player (game/mini_hunt.js miniHitK): the formula's +1..50 alone hurts a level 1 hero
  // WEATHER skills (user 2026-10-27: "สกิลประเภท เปลี่ยนสภาพอากาศ ความแรงของมันคือ INT/2 ของผู้ใช้ มันจะเจาะเกราะเลย ... ไม่สนใจค่าพลังคนโดน"):
  // every tick is exactly weatherDmg(caster) = INT/2 - no block / miss / crit, no armour, no buffs or damage-taken cuts
  if (opts.weather) { dmg = weatherDmg(source); crit = false; }
  if (target.shield > 0) {
    const ab = Math.min(target.shield, dmg);
    target.shield -= ab; dmg -= ab;
    if (dmg <= 0) { world.fx.number(target.x, target.y - target.height, 0, { text: 'BLOCK', color: '#9fd4ff' }); return 0; }
  }
  // C077 Huang Gai: Bitter Flesh - while on, he takes _hgShare of every hit on an ally within _hgR into his own HP (never below 1)
  if (isPlayer && !opts.friendly && dmg > 1 && world.players) {
    const g = world.players.find((q) => q !== target && q._hgUntil > world.time && !q.dead && !q.downed && !q.out && Math.hypot(q.x - target.x, q.y - target.y) <= (q._hgR || 0));
    if (g) {
      const sh = Math.min(Math.round(dmg * (g._hgShare || 0)), Math.max(0, Math.ceil(g.hp) - 1));
      if (sh > 0) { dmg -= sh; g.hp -= sh; g._hgTaken = (g._hgTaken || 0) + sh; world.fx.number(g.x, g.y - g.height, sh, { color: '#ff9a5a' }); }
    }
  }

  // an enemy's lethal-blow guard (story bosses never die: _guard leaves them at 1 HP) is checked again on the FINAL number - the armour /
  // real-hit / ENEMY_SCALE steps above can push a guarded blow past the HP it left (2026-10-29: story s30 boss died without retreating)
  if (target.kind === 'enemy' && target._guard && !opts.friendly && dmg >= target.hp) dmg = Math.max(0, target._guard(world, dmg, opts));
  target.hp -= dmg;
  { const mg = hitDef ? hitDef.magic : ((opts.dmgType || (source && source.dmgType)) === 'magic' || MAGIC_KINDS.has(opts.kind));   // trait Details: WRATHFUL bleed, STRONG reflect
    if (srcIsPlayer && !opts.friendly) tfxAfterHit(world, source, target, mg, opts, addEffect);
    // THIEF background trait (Sk224, user 2026-11-01: "ดับเบิ้ล คือการตีเบิ้ลของโจร ไม่ใช่ *2"): a basic hit may STRIKE AGAIN - a second hit of
    // its own (own damage roll, own number), never a x2 on the first one
    if (srcIsPlayer && !opts.friendly && !opts.tfxSecond && CAST.slot === 'basic' && !opts.isSkill && !opts.isUlt && !opts.isDot && !opts.proc && !opts.thorns
      && tfxDouble(source) > 0 && rng.chance(tfxDouble(source)) && target.hp > 0 && !target.dead) {
      source._dblHits = (source._dblHits || 0) + 1;
      if (world.fx && world.fx.sticker) world.fx.sticker(target.x, target.y - (target.height || 100) - 50, 'ตีเบิ้ล!', '#ffffff');
      dealDamage(world, target, amount, Object.assign({}, opts, { tfxSecond: true, crit: undefined }));
    }
    if (isPlayer && !opts.friendly) tfxHurt(world, target, source, dmg, mg, opts, dealDamage); }
  // Balance Editor Items tab: equipment procs (stats.js computeStats().procs; 0 on shipped gear)
  const spr = srcIsPlayer && source.cs && source.cs.procs;
  if (spr && spr.lifesteal > 0 && !opts.isDot && !opts.proc && !source.downed && source.maxHp > 0) source.hp = Math.min(source.maxHp, source.hp + dmg * spr.lifesteal / 100);
  // the new turtle boss: Shell Armour - REFLECT _nbReflect of the physical damage taken back to the hero who hit it (game/enemy_nb.js turtleShell)
  if (!isPlayer && target._nbReflectUntil > world.time && target._nbReflect > 0 && !opts.friendly && !opts.thorns && !opts.isDot && source && source !== target && !source.dead && !source.downed
      && !(hitDef ? hitDef.magic : ((opts.dmgType || source.dmgType) === 'magic' || MAGIC_KINDS.has(opts.kind)))) {
    dealDamage(world, source, dmg * target._nbReflect, { source: target, team: 'enemy', proc: true, thorns: true, crit: false, flatPower: true, ignoreDef: true, color: '#7ed957' });
  }
  // C108 Dong Min: War Banner - REFLECT _dmReflect of the physical damage taken back to the attacker
  if (isPlayer && target._dmFlagUntil > world.time && target._dmReflect > 0 && !opts.friendly && !opts.thorns && !opts.isDot && source && source !== target && !source.dead
      && !(hitDef ? hitDef.magic : ((opts.dmgType || source.dmgType) === 'magic' || MAGIC_KINDS.has(opts.kind)))) {
    dealDamage(world, source, dmg * target._dmReflect, { source: target, proc: true, thorns: true, crit: false, flatPower: true, ignoreDef: true, color: '#9fc8ff' });
  }
  // C123 Gongsun Yuan: Mirror Shield - REFLECT _gyReflect of the physical damage taken back to the attacker
  if (isPlayer && target._gyReflectUntil > world.time && target._gyReflect > 0 && !opts.friendly && !opts.thorns && !opts.isDot && source && source !== target && !source.dead
      && !(hitDef ? hitDef.magic : ((opts.dmgType || source.dmgType) === 'magic' || MAGIC_KINDS.has(opts.kind)))) {
    const back = dmg * target._gyReflect;
    if (target._gyRun) target._gyRun.reflected += back;
    dealDamage(world, source, back, { source: target, proc: true, thorns: true, crit: false, flatPower: true, ignoreDef: true, color: '#c8e0ff' });
  }
  // C083 Huangfu Song: Thorn Shield - REFLECT _hfsReflect of ANY damage taken back to the attacker and STUN it _hfsStun s (once per attacker per stun)
  if (target._hfsThornUntil > world.time && target._hfsReflect > 0 && !opts.friendly && !opts.thorns && !opts.isDot && !opts.effectTick && source && source !== target && !source.dead && source.hp > 0) {
    const back = dmg * target._hfsReflect;
    if (target._hfsRun) target._hfsRun.reflected += back;
    dealDamage(world, source, back, { source: target, proc: true, thorns: true, crit: false, flatPower: true, ignoreDef: true, color: '#c8ffb0' });
    if (!(source._hfsStunCd > world.time) && source.status) {
      source._hfsStunCd = world.time + target._hfsStun;
      applyStatus(source, { stun: target._hfsStun }); source.status.stun = Math.max(source.status.stun || 0, target._hfsStun);
      if (target._hfsRun) target._hfsRun.stunned++;
      world.fx.number(source.x, source.y - (source.height || 80) - 10, 0, { text: 'STUN', color: '#c8ffb0' });
    }
  }
  const tpr = isPlayer && target.cs && target.cs.procs;
  if (tpr && tpr.thorns > 0 && !opts.friendly && !opts.thorns && !opts.isDot && source && source !== target && !source.dead) {
    dealDamage(world, source, dmg * tpr.thorns / 100, { source: target, proc: true, thorns: true, crit: false, silent: true, noFx: true });
  }
  if (srcIsPlayer && !opts.isDot && source.hero && source.hero.id === 'machao') xiliangMark(world, source, target);
  target.flash = Math.max(target.flash || 0, opts.flash != null ? opts.flash : 0.12);
  target.lastHitBy = source; target.lastHitT = world.time;

  if (opts.knockback) {
    let dx = opts.kx, dy = opts.ky;
    if (dx == null) {
      const f = opts.from || source;
      if (f) { dx = target.x - f.x; dy = target.y - f.y; } else { dx = target.facing ? -target.facing : 1; dy = 0; }
    }
    target.applyKnockback(dx, dy, opts.knockback);
  }
  // C010 Wei Yan: Raider's Fury - _wyStunCh chance that a hit stuns for _wyStun s
  if (srcIsPlayer && source._wySkUntil > world.time && !opts.isDot && !opts.proc && !opts.friendly && rng.chance(source._wyStunCh || 0)) {
    opts.stun = Math.max(opts.stun || 0, source._wyStun || 1); source._wyStuns = (source._wyStuns || 0) + 1;
  }
  // C075 Han Dang: Shadow Strike - while on, each hit has _hdStunCh chance to stun for _hdStun s
  if (srcIsPlayer && source._hdUntil > world.time && !opts.isDot && !opts.proc && !opts.friendly && rng.chance(source._hdStunCh || 0)) {
    opts.stun = Math.max(opts.stun || 0, source._hdStun || 1); source._hdStuns = (source._hdStuns || 0) + 1;
  }
  // C028 Ling Tong: Venom Flame Fangs - while on, each hit has _ltPoison chance to POISON and _ltBurn chance to BURN
  if (srcIsPlayer && source._ltUntil > world.time && !opts.isDot && !opts.proc && !opts.friendly) {
    if (rng.chance(source._ltPoison || 0)) { opts.poison = true; source._ltPoisons = (source._ltPoisons || 0) + 1; }
    if (rng.chance(source._ltBurn || 0)) { opts.burn = opts.burn || { dps: 0, dur: 0 }; source._ltBurns = (source._ltBurns || 0) + 1; }
  }
  applyStatus(target, opts);
  // V7 Zhang Fei: Thunderous Voice - his hits slow monsters (trait.slow for trait.slowDur s)
  if (srcIsPlayer && !isPlayer && !opts.isDot) {
    const str = source.hero && source.hero.trait;
    if (str && str.id === 'thunderous_voice') applyStatus(target, { slow: { amt: str.slow || 0.15, dur: str.slowDur || 1 } });
  }
  // STORY heroes: kit on-hit hooks (Nell: Startle stacks)
  if (srcIsPlayer && !opts.isDot && source.hero && KIT_HOOKS.onHit[source.hero.id]) KIT_HOOKS.onHit[source.hero.id](world, source, target, dmg, opts);
  if (opts.sanity && isPlayer && target.sanity != null) target.sanity = Math.max(0, target.sanity - opts.sanity);

  // Critical badge (Options > Graphics > Critical Display: New): a hero's BASIC-attack crit pops one "CRITICAL!"
  // burst with the red damage number inside it (skill / ult crits keep their own look). Classic = the old number.
  let badge = false;
  const basicCrit = crit && srcIsPlayer && CAST.slot === 'basic' && !opts.isSkill && !opts.isUlt && !opts.isDot && !opts.proc;
  if (!opts.noNumber) {
    const nx = target.x + (rng.next() - 0.5) * 30, ny = target.y - target.height * 0.85;
    if (dbl && Q.critStyle !== 'old' && world.fx.critBadge) badge = world.fx.critBadge(nx, ny, dmg, { target, style: 'double', tag: crit ? 'CRIT!' : null });
    else if (basicCrit && Q.critStyle !== 'old' && world.fx.critBadge) badge = world.fx.critBadge(nx, ny, dmg, { target });
    if (!badge) world.fx.number(nx, ny, dmg, { crit, color: opts.color || (isPlayer ? '#ff6a5a' : null), small: !!opts.isDot, size: opts.numSize });
  }
  if (!opts.noFx) {
    const hy = target.y - target.height * 0.45;
    world.particles.emit('hit', target.x, hy, { n: crit ? 12 : 6, speed: crit ? 1.3 : 1 });
    if (opts.kind === 'fire') world.particles.emit('fire', target.x, hy, { n: 4 });
    else if (opts.kind === 'ice') world.particles.emit('ice', target.x, hy, { n: 5 });
    else if (opts.kind === 'holy') world.particles.emit('holy', target.x, hy, { n: 4 });
    else if (opts.kind === 'dark') world.particles.emit('shadow', target.x, hy, { n: 3 });
  }
  if (!opts.silent) {
    const name = target.boss ? 'boss_hit' : badge ? 'hit' : crit ? 'crit' : opts.heavy ? 'hit_heavy' : 'hit';
    audio.sfx(name, { vol: isPlayer ? 0.9 : 0.55, pan: panOf(world, target.x) });
    if (badge) audio.sfx(CRIT_SFX, { vol: isPlayer ? 1.3 : 1.1, pan: panOf(world, target.x), duck: false });   // heavy crit hit, sound #12 Glass Crack (throttled ~8/s)
  }
  if (opts.heavy) world.hitstop(COMBAT.hitstopHeavy);
  else if (crit && !opts.isDot) world.hitstop(COMBAT.hitstopLight);
  if (isPlayer && !target.isSpirit) {
    world.shake(Math.min(14, 4 + dmg * 0.25), 0.18);
    if (target.dev) input.rumble(target.dev, 0.45, 110);
  }

  if (source && source.track) source.track.dmg += dmg;
  if (target.track) target.track.taken += dmg;
  scoreHit(source, target, dmg, crit, opts);
  // stealth rule: no ult charge while hidden by a vanish ult (_wyHide) - else the bar refills inside the 10 s and he vanishes again at once
  // (2026-10-28 audit: Han Dang hidden 109 of 120 s)
  if (srcIsPlayer && !opts.isUlt && source.energy != null && !source._wyHide) {
    const gain = dmg * COMBAT.ultPerDamage * (mods && mods.stat ? mods.stat(source, 'ultGain', 1) : 1) * (source.ultChargeMul || 1);
    source.energy = Math.min(COMBAT.ultMax, source.energy + gain);
  }
  if (srcIsPlayer && source.kind === 'player') source._fightT = world.time;   // ult charge: 'fighting' (player.js, COMBAT.fightWindow)
  if (isPlayer) target._fightT = world.time;
  world.events.emit('damage', { target, amount: dmg, source, crit, kind: opts.kind || 'phys',
    dmgType: opts.dmgType || (hitDef ? (hitDef.magic ? 'magic' : 'physical') : null) });

  if (crit && srcIsPlayer && !opts.isDot) stargazer(world, source);
  if (crit && srcIsPlayer && !opts.isDot && !opts.isSkill) brightFortune(world, source);
  if (target.hp <= 0) handleZeroHp(world, target, source);
  if (mods && mods.onHit && !opts.proc && srcIsPlayer) mods.onHit(world, source, target, dmg, opts);
  return dmg;
}

// ---------------------------------------------------------------- V3 stats helpers
const actNum = (world) => Math.max(1, ((world && world.run && world.run.act) || 0) + 1);
const partyL = (world) => { const m = world && world.mods; return m && m.partyLevel ? m.partyLevel() : 1; };

/** Monster DEF (or M.DEF) vs hero hits: defense.js table x act number, ramped in by the party's average hero level. */
export function monsterDef(world, e, magic) {
  const md = monsterDefense(e);
  let d = magic ? md.mdef : md.def;
  if (e.promoted && md.tier === 'normal') d += 3;
  if (!magic && e._wetUntil > (world ? world.time : 0)) d *= 1 - (e._wetArmor || 0);   // C011 Cao Cao: Tidal Surge "wet" = -Armor
  const OL = world && world.objective && world.objective.L, st = OL && (OL.ch1 || (OL.ch2 ? 20 : 0));   // Chapter 2: full armour   // Chapter 1: armour also grows with the stage (the last stage = full)
  const ramp = Math.max(0, Math.min(1, Math.max((partyL(world) - 1) / V3.defRampLevels, st ? st / 20 : 0)));
  return d * actNum(world) * ramp;
}

/** Hero damage multiplier: ((power - DEF) / power1) ^ V3.powerExp (power = ATK physical / M.ATK magic). 0 = DEF >= power. */
export function powerCurve(p, D = 0) {
  const P = p && p.power, P1 = p && p.power1;
  if (!(P1 > 0) || P == null) return 1;
  const eff = P - (D || 0);
  if (eff <= 0) return 0;
  return Math.pow(eff / P1, V3.powerExp);
}

/** Monster (or hazard) hit on a hero: typing, LUCKY dodge roll, flat offset / level scaling / DEF to apply.
 *  Level scaling = V3.lvlAtk x (L - 1) added to the monster's attack value, so it is x the monster's act / difficulty
 *  multiplier (en.dmgMul): mild on Normal, a real threat on Hard / Extreme. */
function monsterHit(world, source, target, opts) {
  const en = source && (source.kind === 'enemy' ? source : source.owner && source.owner.kind === 'enemy' ? source.owner : null);
  const md = en ? monsterDefense(en) : null;
  let ranged = opts.ranged;
  if (ranged == null) {
    if (!en) ranged = true;
    else {
      const reach = (en.r || 30) + (target.r || 24) + ((en.def && en.def.range) || 90) + 60;
      const dx = en.x - target.x, dy = en.y - target.y;
      ranged = source.kind === 'projectile' || dx * dx + dy * dy > reach * reach;
    }
  }
  const magic = opts.dmgType ? opts.dmgType === 'magic'
    : MAGIC_KINDS.has(opts.kind) || (md ? (ranged ? md.ranged : md.melee) === 'magic' : true);
  const tt = target.hero && target.hero.trait;
  const lucky = (target.lucky || 0) + (target._luckUntil > world.time ? target._luckLuk || 0 : 0) + (tt && tt.id === 'light_feet' ? tt.lucky || 0 : 0)
    + (target._zspLuckUntil > world.time ? target._zspLuk || 0 : 0);   // THIEF: Lucky Streak +LUK (1 LUK = 1 LUCKY), Light Feet; C097 Zhang Shiping: Fortune's Favour (team LUCKY +100; his old +20 trait is now the shiba pet)
  if (lucky > 0) {
    const full = !magic && !ranged && !opts.heavy && !opts.isSkill;
    const ch = Math.min(V3.luckyCap, (lucky / 100) * (full ? 1 : magic ? V3.luckyMagic : V3.luckyHalf));   // magic: half (user 2026-11-01)
    if (rng.next() < ch) return { dodge: true };
  }
  let lvl = V3.lvlAtk * Math.max(0, partyL(world) - 1) * growthK(target);
  if (lvl > 0 && en && en.dmgMul > 0) lvl *= en.dmgMul;
  // offset = the hero's level-1 DEF (so a level-1 hero takes exactly the pre-V3 damage); DEF gained above that blocks
  // V3.defEff per point (V3.defEff = 1 -> plain raw - DEF)
  const d0 = (magic ? target.mdef1 : target.def1) || 0, d = (magic ? target.mdef : target.def) || 0;
  return { magic, ranged, offset: d0, def: d0 + (d - d0) * (d > d0 ? V3.defEff : 1), lvl };
}

/** Share (0..1) of the party-level monster bonus a hero receives: scales with how much max HP the hero gained over
 *  its level-1 value (full at +V3.growthFull) — AP-only casters / low-level friends in a high-level party are never
 *  punished harder than at level 1. */
function growthK(t) {
  const h1 = t && t.hp1;
  // growth = the hero's own sheet HP (levels / AP / gear / pet + run HP bonus), NOT run multipliers: before this the
  // Shrine's Vitality (and blessings) raised maxHp and so raised every monster hit's level bonus (user bug report:
  // "the Shrine doesn't really increase power" - a full page 1 made a Lv-26 hero take +78 % damage)
  const mh = t && t.cs && t.cs.hp > 0 ? t.cs.hp + ((t.slotData && t.slotData.maxHpBonus) || 0) : t && t.maxHp;
  if (!(h1 > 0) || !(mh > 0)) return 1;
  return Math.max(0, Math.min(1, (mh / h1 - 1) / V3.growthFull));
}

/** Yellow "LUCKY" pop + sparkle for a dodged hit. */
function luckyPop(world, t) {
  if (!world.fx) return;
  const y = t.y - (t.height || 100) * (t.scaleK || 1) - 66;   // above the overhead HP bar
  // a combat-word sticker like the other shouted words (user 2026-10-31: "ขึ้นภาษาไทยว่า โชคดี ... เป็นข้อความแบบอื่นๆ"); fx.sticker -> tr('LUCKY!') = 'โชคดี!'
  if (world.fx.sticker) world.fx.sticker(t.x + (rng.next() - 0.5) * 24, y, 'LUCKY!', '#ffe14a');
  else world.fx.number(t.x + (rng.next() - 0.5) * 24, y, 0, { text: 'LUCKY!', color: '#ffe14a', size: 38 });
  if (world.particles) world.particles.burst('spark', t.x, t.y - (t.height || 100) * 0.55, 8, { color: '#fff07a', r: 26 });
  audio.sfx('dash', { vol: 0.35, pan: panOf(world, t.x) });
  world.events && world.events.emit && world.events.emit('lucky', { target: t });
  tfxDodged(world, t);   // ZEALOUS: a dodge heals by INT
}

/** V10 Zhuge Liang (Call the East Wind): an attacker with _blindUntil > world.time misses with _blindChance; the TARGET
 *  shows a grey "Miss" pop. The attacker is the source itself or the owner of a projectile / summon hit. */
export function blindMiss(world, source, target) {
  if (!source || !world) return false;
  const att = source._blindUntil != null ? source : source.owner && source.owner !== source ? source.owner : source.source || null;
  if (!att || !(att._blindUntil > world.time) || !(att._blindChance > 0)) return false;
  if (rng.next() >= att._blindChance) return false;
  missPop(world, target);
  return true;
}
/** Grey "Miss" pop over a target that was missed. */
export function missPop(world, t) {
  if (!world.fx) return;
  const y = t.y - (t.height || 100) * (t.scaleK || 1) - 40;
  world.fx.number(t.x + (rng.next() - 0.5) * 30, y, 0, { text: 'Miss', color: '#d6e2f2', size: 34 });
  if (world.events && world.events.emit) world.events.emit('miss', { target: t });
}

/** V10 Ma Chao (Iron Cavalry roar): the attacker behind a hit (source itself, or the owner of a projectile / summon)
 *  while it is weakened (_weakUntil > world.time, _weakAmt > 0), else null. */
export function weakAttacker(world, source) {
  if (!source || !world) return null;
  const att = source._weakUntil != null ? source : source.owner && source.owner !== source ? source.owner : source.source || null;
  return att && att._weakUntil > world.time && att._weakAmt > 0 ? att : null;
}
/** V10 Sumi's Ink Mark: x(1 + per x Ink stacks on the target) for his skill / ult hits (stacks from abilities_elves.addInk). */
export function inkMul(world, p, t) {
  const tr = p && p.hero && p.hero.trait, st = t && t._ink;
  if (!tr || tr.id !== 'ink_mark' || !st || !(st.until > world.time) || !(st.n > 0)) return 1;
  return 1 + (tr.per || 0.12) * Math.min(tr.stacks || 3, st.n);
}
/** V10 Invo's Moonlit Hymn: x(1 + trait.buff) on foes that are stunned or burning. */
export function hymnMul(p, t) {
  const tr = p && p.hero && p.hero.trait, s = t && t.status;
  if (!tr || tr.id !== 'moonlit_hymn' || !s) return 1;
  return s.stun > 0 || (s.burn && s.burn.t > 0) ? 1 + (tr.buff || 0.15) : 1;
}
/** V10 Solenne's Noon Blessing / Solar Tide buff: x(1 + _noonAmt) while _noonUntil is ahead. */
export function noonMul(world, p) {
  return p && p._noonUntil > world.time && p._noonAmt > 0 ? 1 + p._noonAmt : 1;
}
/** V10 Huang Zhong: Never Too Old - x(1 + trait.buff) while his HP is below trait.below of max. */
export function neverTooOldMul(p) {
  const T = p.hero && p.hero.trait;
  if (!T || T.id !== 'never_too_old' || !(p.maxHp > 0) || !(p.hp < p.maxHp * T.below)) return 1;
  return 1 + T.buff;
}
/** V10 Ma Chao's Xiliang Blood: damage multiplier = 1 + per x (different foes he hit in the last `keep` s, max `max`). */
export function xiliangMul(world, p) {
  const T = p.hero && p.hero.trait, M = p._xlHits;
  if (!T || T.id !== 'xiliang_blood' || !M || !M.size) return 1;
  let n = 0;
  for (const [t, at] of M) { if (world.time - at > (T.keep || 4) || t.dead) M.delete(t); else n++; }
  return 1 + (T.per || 0) * Math.min(T.max || 5, n);
}
/** Count a hit for Xiliang Blood (one entry per foe, refreshed on every hit). */
export function xiliangMark(world, p, t) {
  const T = p.hero && p.hero.trait;
  if (!T || T.id !== 'xiliang_blood' || !t || t === p) return;
  (p._xlHits || (p._xlHits = new Map())).set(t, world.time);
}

/** V7: is another living hero (party, CPU ally, summon, spirit) within r of hero a? */
/** V10 Zhao Yun's Lone Rider: true while the hero has the trait and no other hero / ally is within trait.r. */
export function loneRider(world, p) {
  const T = p && p.hero && p.hero.trait;
  return !!(T && T.id === 'lone_rider' && world && !allyNear(world, p, T.r || 300));
}
function allyNear(world, a, r) {
  const r2 = r * r;
  for (const L of [world.players, world.allies]) {
    if (!L) continue;
    for (const o of L) if (o !== a && !o.dead && !o.downed && !o.out && (o.x - a.x) ** 2 + (o.y - a.y) ** 2 <= r2) return true;
  }
  return false;
}

/** V4 Stargazer (Sora): a critical hit restores trait.critHeal of max HP (one heal per 0.15 s so multi-hits stay sane). */
function stargazer(world, p) {
  const tr = p.hero && p.hero.trait;
  if (!tr || (tr.id !== 'stargazer' && tr.id !== 'quiet_grace') || p.downed || p.dead || !(tr.critHeal > 0)) return;
  if (p._starHealT != null && world.time - p._starHealT < 0.15) return;
  p._starHealT = world.time;
  if (heal(world, p, p.maxHp * tr.critHeal, p) > 0 && world.particles) {
    world.particles.burst('holy', p.x, p.y - (p.height || 100) * 0.6, 4, { colors: ['#ffffff', '#8fe8ff', '#ffe08a'], r: 18 });
  }
}

/** V10 Aurel: Bright Fortune - a crit (not from Binding Flail itself) adds one Gleam stack (max trait.maxGleam, one per
 *  0.25 s); Binding Flail spends them (abilities_aurel.js). */
function brightFortune(world, p) {
  const tr = p.hero && p.hero.trait;
  if (!tr || tr.id !== 'bright_fortune' || p.downed || p.dead) return;
  if (p._gleamT != null && world.time - p._gleamT < 0.25) return;
  p._gleamT = world.time;
  const was = p._gleam || 0;
  p._gleam = Math.min(tr.maxGleam || 3, was + 1);
  if (p._gleam > was && world.particles) world.particles.burst('spark', p.x, p.y - (p.height || 100) * 1.05, 4, { colors: ['#fff2b0', '#ffd24a'], speed: 0.6 });
}

/** V10 Pang Tong: Phoenix Rebirth - once per room (per World) the blow that would take him down instead lets him rise
 *  from the flames with trait.heal of his max HP and trait.invuln s untouchable. Returns true when it triggered. */
export function phoenixRebirth(world, p) {
  const tr = p && p.hero && p.hero.trait;
  if (!tr || tr.id !== 'phoenix_rebirth' || p.isSpirit || p.out || p._phoenixWorld === world) return false;
  p._phoenixWorld = world;
  p.hp = Math.max(1, Math.round((p.maxHp || 100) * (tr.heal || 0.3)));
  p.invuln = Math.max(p.invuln || 0, tr.invuln || 1.5);
  const s = p.status;
  if (s) { s.burn.t = 0; s.stun = 0; s.freeze = 0; s.root = 0; }
  clearEffects(p);
  const h = p.height || 100;
  if (world.fx) {
    world.fx.ring(p.x, p.y, 10, 170, '#ffb04a', 0.45, 10);
    world.fx.ring(p.x, p.y, 6, 110, '#fff2c8', 0.35, 6);
    if (world.fx.light) world.fx.light(p.x, p.y - h * 0.5, 380, '#ff9a3a', 0.6, 1.2);
    if (world.fx.flashScreen) world.fx.flashScreen('#ffb060', 0.18, 0.3);
    world.fx.number(p.x, p.y - h - 20, 0, { text: 'REBIRTH', color: '#ffc04a' });
  }
  if (world.particles) {
    world.particles.burst('fire', p.x, p.y - h * 0.4, 18, { r: 40 });
    world.particles.burst('spark', p.x, p.y - h * 0.6, 14, { colors: ['#ffffff', '#ffd45a', '#ff7a2a'], speed: 1.6 });
  }
  if (world.shake) world.shake(6, 0.25);
  audio.sfx('holy', { pan: panOf(world, p.x), pitch: 0.8 });
  const v = p.hero.voice;
  if (v && v.rebirth && p.say) p.say(v.rebirth, 1.8, true);
  if (world.events) world.events.emit('phoenixRebirth', { player: p });
  return true;
}

/** V10 Celine: a hero inside her Sanctuary of Wings who would fall is saved ONCE per Sanctuary (target._sanct = that
 *  cast's record {saved, heal, invuln}): back up at heal x max HP, invuln s untouchable, "SAVED!". */
export function sanctuarySave(world, p) {
  const S = p._sanct;
  if (!S || S.saved || !(p._sanctUntil > world.time) || p._sanctW !== world || p.out) return false;
  S.saved = p;
  p.hp = Math.max(1, Math.round((p.maxHp || 100) * (S.heal || 0.15)));
  p.invuln = Math.max(p.invuln || 0, S.invuln || 1);
  const h = p.height || 100;
  if (world.fx) {
    world.fx.ring(p.x, p.y, 10, 140, '#fff2c8', 0.45, 8);
    if (world.fx.light) world.fx.light(p.x, p.y - h * 0.5, 300, '#ffe8b0', 0.55, 1.0);
    world.fx.number(p.x, p.y - h - 20, 0, { text: 'SAVED!', color: '#fff2b0' });
  }
  if (world.particles) world.particles.burst('holy', p.x, p.y - h * 0.5, 18, { colors: ['#ffffff', '#fff2c8', '#ffd27a'], r: 34 });
  audio.sfx('holy', { pan: panOf(world, p.x), pitch: 1.2 });
  if (world.events) world.events.emit('sanctuarySave', { player: p });
  return true;
}

function handleZeroHp(world, target, source, forced = false) {
  if (target.kind === 'player') {
    target.hp = 0;
    if (target.downed) return;
    if (!target.isSpirit && phoenixRebirth(world, target)) return;   // V10 Pang Tong: Phoenix Rebirth (once per room)
    if (!target.isSpirit && sanctuarySave(world, target)) return;   // V10 Celine: Sanctuary of Wings second chance
    if (!target.isSpirit && target._reviveOnce && target._reviveOnce(world)) return;   // C037 Wen Chou: Return from the Underworld (armed by his ult)
    scoreDown(target);
    if (target.isSpirit) { target.setDowned(world, source); return; }   // spirit allies just fade
    // V4 two-strike rule: Player.setDowned counts the fall; the 2nd fall of a run marks the hero OUT (target.out)
    if (target.setDowned) target.setDowned(world, source);
    else { target.downed = true; target.reviveProgress = 0; }
    world.events.emit('playerDowned', { player: target, out: !!target.out });
    if (target.out) world.events.emit('playerOut', { player: target });
    audio.sfx('downed', { pan: panOf(world, target.x), pitch: target.out ? 0.75 : 1 });
    return;
  }
  if (target._killed) return;
  // V4 bosses: cheatDeath(world, source) -> true = the blow was not lethal after all (Solenne's rebirth egg); never on
  // scripted / debug kills (kill() below, World.killAll on room clear)
  if (!forced && target.cheatDeath && target.cheatDeath(world, source)) { if (target.hp <= 0) target.hp = 1; return; }
  target._killed = true;
  target.hp = 0;
  if (target.die) target.die(world, source); else target.dead = true;
  const mods = world.mods;
  if (source && source.track) source.track.kills++;
  scoreKill(source);
  if (source && source.kind === 'player' && source.energy != null && !source._wyHide) {   // no ult charge while hidden (stealth rule)
    source.energy = Math.min(COMBAT.ultMax, source.energy + COMBAT.ultPerKill * (mods && mods.stat ? mods.stat(source, 'ultGain', 1) : 1) * (source.ultChargeMul || 1));
  }
  if (mods && mods.onKill) mods.onKill(world, target, source);
  world.events.emit('kill', { enemy: target, source });
}

/** Kill outright (debug, scripted). */
export function kill(world, target, source = null) {
  if (!target || target.dead) return;
  target.hp = 0;
  handleZeroHp(world, target, source, true);
}

/** Heal; pops a green number, tracks the healing stat. Returns amount healed. */
export function heal(world, target, amount, source = null) {
  if (!target || target.dead || target.downed || !(amount > 0)) return 0;
  amount *= tfxHealMul(source);   // PHYSICIAN +20 % / COMPASSIONATE +10 % heals
  const actual = Math.min(amount, Math.max(0, target.maxHp - target.hp));
  if (actual <= 0) return 0;
  target.hp += actual;
  if (actual >= 1) world.fx.number(target.x, target.y - target.height - 6, Math.round(actual), { heal: true });
  const owner = source && source.owner ? source.owner : source;
  if (owner && owner.track && owner.kind === 'player') owner.track.heal += actual;
  scoreHeal(owner, target, actual);
  world.events.emit('heal', { target, amount: actual, source: owner });
  return actual;
}

/** Apply statuses from opts {stun, slow:{amt,dur}, chill, freeze, burn:{dps,dur}, source}. */
export function applyStatus(target, opts) {
  const s = target && target.status;
  if (!s || !opts) return;
  if (target.vanishT > 0 && target.kind === 'player') return;   // V5 Vanish: no stuns / slows / burns either
  // V10 Corin: Tide of the Shell - cleansed heroes ignore new stuns / freezes / roots / slows / chills for a while
  const wd = target.world;
  if (target.kind === 'player' && wd && target._ccImmuneW === wd && target._ccImmuneUntil > wd.time) {
    if (!opts.burn && !opts.bleed && !opts.poison && !opts.wet && !opts.blind && !opts.fear) return;
    opts = { burn: opts.burn, bleed: opts.bleed, poison: opts.poison, wet: opts.wet, blind: opts.blind, fear: opts.fear, source: opts.source };
  }
  const res = (1 - Math.min(0.9, target.ccResist || 0)) * tfxStatusMul(target);   // PRISONER: bad statuses 50 % shorter
  if (opts.stun) s.stun = Math.max(s.stun, opts.stun * res);
  if (opts.freeze) s.freeze = Math.max(s.freeze, opts.freeze * res);
  if (opts.chill) s.chill = Math.max(s.chill, opts.chill * res);
  if (opts.root) s.root = Math.max(s.root || 0, opts.root * res);   // V10 Pang Tong's chains (cannot move, can still attack)
  // stacking status effects (game/effects.js, table data/config.js MTW_FORMULA.effects): every hit that carries one = +1 level
  const src = opts.source || null;
  if (opts.stun) addEffect(target, 'stun', src, true);   // the stun lasts the hit's own seconds (audit 2026-10-25: was forced to >= 1 s)
  if (opts.freeze) addEffect(target, 'freeze', src, true);
  if (opts.burn) addEffect(target, 'burn', src);
  if (opts.chill || opts.cold) addEffect(target, 'cold', src);
  for (const id of ['bleed', 'poison', 'paralysis', 'wet', 'blind', 'fear']) if (opts[id]) addEffect(target, id, src);
  if (opts.slow) {
    s.slow.amt = Math.max(s.slow.t > 0 ? s.slow.amt : 0, opts.slow.amt || 0);
    s.slow.t = Math.max(s.slow.t, (opts.slow.dur || 1) * res);
  }
}

/** Per-step status timers, burn DoT, knockback integration, flash decay. Called by World for every actor. */
export function tickStatus(world, e, dt) {
  const s = e.status;
  if (e.flash > 0) e.flash = Math.max(0, e.flash - dt);
  if (!s) return;
  if (s.stun > 0) s.stun -= dt;
  if (s.freeze > 0) s.freeze -= dt;
  if (s.chill > 0) {
    s.chill -= dt;
    if (Math.random() < dt * 4) world.particles.emit('ice', e.x + (Math.random() - 0.5) * e.r * 2, e.y - e.height * Math.random(), { n: 1, speed: 0.2 });
  }
  if (s.slow.t > 0) s.slow.t -= dt; else s.slow.amt = 0;
  if (s.root > 0) { s.root -= dt; s.knock.x = 0; s.knock.y = 0; }   // rooted: no knockback slide either
  if (s.burn.t > 0) {   // burn = the stacking BURN effect now (its % max HP ticks: tickEffects below); this keeps the flames
    s.burn.t -= dt;
    if (Math.random() < dt * 10) world.particles.emit('fire', e.x + (Math.random() - 0.5) * e.r * 1.6, e.y - e.height * 0.5 * Math.random(), { n: 1, size: 0.7 });
  }
  tickEffects(world, e, dt, dealDamage);
  const k = s.knock;
  if (k.x !== 0 || k.y !== 0) {
    e.x += k.x * dt; e.y += k.y * dt;
    const f = Math.exp(-COMBAT.knockDecay * dt);
    k.x *= f; k.y *= f;
    if (Math.abs(k.x) + Math.abs(k.y) < 6) { k.x = 0; k.y = 0; }
  }
}

// ---------------------------------------------------------------- area helpers
/** Opposing actors of `team` that can be hit. */
export function targetsFor(world, team) {
  if (team === 'player') return world.enemies;
  if (team === 'enemy') {
    const al = world.allies;
    if (!al || !al.length) return world.players;
    const out = world.players.slice();   // fresh array: callers may nest area hits
    for (const p of al) if (!p.dead) out.push(p);
    return out;
  }
  return world.enemies;
}
function hittable(t) {
  if (t.dead || t._killed) return false;
  if (t.kind === 'player' && t.downed) return false;
  if (t.untargetable && !t._cpSeen) return false;   // C062 Cao Pi's mark (_cpSeen, kept by abilities_caopi.js): a marked foe stays targetable even while hidden
  return true;
}
/** Is this hitCircle / hitArc / hitLine call an AREA hit (stealth rule)? Yes unless opts.basic / opts.single (monster meleeSwing, a
 *  hero's basic swing = CAST.slot 'basic' without isSkill / isUlt). Area hits include vanish-hidden heroes and pass opts.aoe on. */
function areaCall(source, opts) {
  if (opts.basic || opts.single) return false;
  if (opts.aoe) return true;
  if (source && source.kind === 'player' && CAST.slot === 'basic' && !opts.isSkill && !opts.isUlt) return false;
  return true;
}

/**
 * Damage every opposing actor inside a circle. Returns array of targets hit.
 * opts = dealDamage opts (+ exclude: Set, filter(t))
 */
export function hitCircle(world, source, x, y, r, dmg, opts = {}) {
  const team = opts.team || (source && source.team) || 'player';
  const list = targetsFor(world, team);
  const hit = [];
  // stealth rule (memory feedback-stealth-rule; user 2026-10-28 + 2026-10-31 "ต้องโดนสกิลหมู่ด้วยและเผยตัว"): a hero hidden by a vanish ult
  // (_wyHide) is untargetable, but EVERY area hit (physical or magic) lands on him and dealDamage (opts.aoe) reveals him
  const area = areaCall(source, opts);
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (!hittable(t) && !(area && hiddenHero(t))) continue;
    if (opts.exclude && opts.exclude.has(t)) continue;
    if (opts.filter && !opts.filter(t)) continue;
    const dx = t.x - x, dy = t.y - y, rr = r + (t.r || 0);
    if (dx * dx + dy * dy > rr * rr) continue;
    hit.push(t);
  }
  const o = Object.assign({ source, from: { x, y } }, opts, area ? { aoe: true } : null);
  for (const t of hit) { dealDamage(world, t, dmg, o); if (opts.exclude) opts.exclude.add(t); }
  return hit;
}

/** Damage opposing actors inside a cone (angle center, arc total width in rad). Returns targets hit. */
export function hitArc(world, source, x, y, angle, arc, r, dmg, opts = {}) {
  const team = opts.team || (source && source.team) || 'player';
  const list = targetsFor(world, team);
  const hit = [];
  const area = areaCall(source, opts);   // stealth rule: an area cone hits + reveals vanish-hidden heroes (not a basic swing)
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (!hittable(t) && !(area && hiddenHero(t))) continue;
    if (opts.exclude && opts.exclude.has(t)) continue;
    const dx = t.x - x, dy = t.y - y, d = Math.hypot(dx, dy);
    if (d > r + (t.r || 0)) continue;
    if (d > (t.r || 0) + 8 && Math.abs(angleDiff(angle, Math.atan2(dy, dx))) > arc / 2 + Math.atan2(t.r || 0, Math.max(1, d))) continue;
    hit.push(t);
  }
  const o = Object.assign({ source, from: { x, y } }, opts, area ? { aoe: true } : null);
  for (const t of hit) { dealDamage(world, t, dmg, o); if (opts.exclude) opts.exclude.add(t); }
  return hit;
}

/** Damage opposing actors along a thick segment. Returns targets hit. */
export function hitLine(world, source, x1, y1, x2, y2, width, dmg, opts = {}) {
  const team = opts.team || (source && source.team) || 'player';
  const list = targetsFor(world, team);
  const hit = [];
  const vx = x2 - x1, vy = y2 - y1, len2 = vx * vx + vy * vy || 1;
  const area = areaCall(source, opts);   // stealth rule: a sweeping wave / line hits + reveals vanish-hidden heroes (not a basic thrust)
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (!hittable(t) && !(area && hiddenHero(t))) continue;
    if (opts.exclude && opts.exclude.has(t)) continue;
    let u = ((t.x - x1) * vx + (t.y - y1) * vy) / len2;
    u = Math.max(0, Math.min(1, u));
    const px = x1 + vx * u, py = y1 + vy * u;
    const rr = width / 2 + (t.r || 0);
    if ((t.x - px) * (t.x - px) + (t.y - py) * (t.y - py) > rr * rr) continue;
    hit.push(t);
  }
  const o = Object.assign({ source }, opts, area ? { aoe: true } : null);
  if (o.kx == null && opts.knockback) { const l = Math.sqrt(len2); o.kx = vx / l; o.ky = vy / l; }
  for (const t of hit) { dealDamage(world, t, dmg, o); if (opts.exclude) opts.exclude.add(t); }
  return hit;
}

export { TAU };
