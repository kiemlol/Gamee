// Hero actor (Heroes agent). Movement with acceleration, dash (i-frames, afterimages, dust), aim (mouse / right stick /
// auto-aim cone, GDD §3), basic/skill/ult with wind-up (_2) -> strike (_3) timing via ABILITIES, ult energy, interact
// (revive > pray), downed state, sanity hooks (Radiance sparkle / Dread wisps), 4-frame animation, crescent ring,
// overhead "P1" tag + mini HP bar, speech bubbles. Every stat goes through world.mods.stat().
// V2: flags (hold Interact = capture), Brakka's Blood Rage / leap, Garrick's recoil / Steady Aim / aim laser, forced
// pose frames for scripted moves, Blazing Heart (Seraphina) chill/slow immunity, Bloodlust damage.
import { namedHero } from './hero_names.js';
import { tr } from '../core/i18n.js';
import { Entity, statusTint, drawStatusFx, spawnEffect } from './entity.js';
import { HEROES } from '../data/heroes.js';
import { bitmonDirOf, bitmonWalkFrame } from '../data/heroes_bitmon.js';   // Bitmon b001..b020: 8-direction walk art
import { baseHeroId } from './hero_copies.js';
import { DASH, REVIVE, ALTAR, AUTO_AIM, TOUCH_LOCK, SANITY, TRAITS, COMBAT, partyColor } from '../data/config.js';
import { input } from '../core/input.js';
import { ABILITIES, ultArea } from './abilities.js';
import { botThink } from './bot.js';
import { relicSkillOf } from '../data/relic_skills.js';
import { updateRelicSkill } from './pet_skills.js';   // RELIC SKILLS (2026-11-07)
import { autoDrives } from './autoplay.js';   // AUTO adventure: the CPU brain also steers P1 (user 2026-10-20)
import { updateSanity } from './sanity.js';
import { cdRate } from './flag_zone.js';
import { startAllyAim, updateAllyAim, drawAllyAimGround, drawAllyAimTop } from './ally_target.js';   // single-target ally skills (Mend / Lightthread)
import { animFrame, drawAnim, actionU, moveAction } from '../core/anim.js';
import { drawActor } from '../core/rig.js';
import { assets } from '../core/assets.js';   // COSTUMES: assets.withSkin (each player draws its own costume)
import { ANIMS, RUN_REF_SPEED } from '../data/anims.js';
/** Seconds the firing pose stays on screen after a gunner's shot (user request: the shot pose was not visible). */
const SHOT_POSE_HOLD = 0.32;
import { drawSprite, drawShadow, glow, text, bar, rgba, shade, keyPrompt, starPath, diamond } from '../core/render.js';
import { playerTag } from '../core/ui.js';
import { angleDiff, clamp, hash1, easeOutCubic } from '../core/math.js';
import { sfx, handPos, calloutFx } from './abilities_fx.js';
import { computeStats, debugBuild } from './stats.js';
import { skillStatsFor, skillLvMul } from '../data/skills.js';   // skill upgrades (flag-gated)
import { scoreCast, scoreRevive } from './scoreboard.js';   // TAB scoreboard counters
import { loneRider, inCast, KIT_HOOKS } from './combat.js';   // KIT_HOOKS.tick: per-hero frame hooks (Lu Bu: Peerless Dread)
import { pandaSetTick } from './panda_event.js';
import { tfxTick, tfxSpeedMul, tfxHpMul, tfxAspdMul, tfxScale, tfxFall } from './trait_fx.js';   // trait Details Sk221-270
import { rideHues } from './abilities_v10.js';   // V10 Ma Chao: flowing ride colours   // V10 Zhao Yun trait (move speed while alone)
/** Frozen input while a menu holds the keys (world.inputLock = this hero). */
const LOCKED_INPUT = Object.freeze({ mx: 0, my: 0, ax: 0, ay: 0, aimActive: false, aimMouse: false, mouseX: 0, mouseY: 0, attack: false, skill: false, ult: false, dash: false, interact: false, pause: false,
  attackP: false, skillP: false, ultP: false, dashP: false, interactP: false, pauseP: false });

const TAU = Math.PI * 2;
const STEP_PX = 62;        // footstep spacing (dust + step sfx)

/** V4 two-strike rule (GDD_V4 §9): falls allowed per hero per run. The 1st fall is the normal downed state; the 2nd
 *  marks the run slot OUT (slot.out = true): no revive, ghost fade-out, not spawned in later rooms. */
export const RUN_LIVES = 2;
/** Lives left this run for a run.players slot or a run.summons entry. */
export function livesLeft(slot, max = RUN_LIVES) {   // max: world.runLives (MARCH: 3 = two revives)
  if (!slot) return max;
  return slot.out ? 0 : Math.max(0, max - (slot.falls || 0));
}
const FRAME_PX = 34;       // run-cycle frame swap spacing

/** Debug (?herolevel=30[&gear=epic|none][&summons=fen,mira]): synthetic builds for the party (sims / screenshots);
 *  ?summons seeds run.summons once (spawned by the room scene via spirit.spawnSummons). */
function debugSlotBuild(world, slot, heroId) {
  const P = world && world.game && world.game.params;
  const run = world && world.run;
  if (P && P.summons && run && !run._dbgSummons) {
    run._dbgSummons = true;
    const party = new Set((run.players || []).map((sl) => sl && sl.heroId));
    // V5.1: any number of summons; each hero once and never a party hero (summons are not party members)
    run.summons = String(P.summons).split(',').map((s) => s.trim()).filter((id, k, a) => HEROES[id] && !party.has(id) && a.indexOf(id) === k)
      .map((id) => ({ heroId: id, build: Object.assign(debugBuild(id, +P.herolevel || 1, P.gear || null), { _debug: true }) }));
  }
  if (!P || !P.herolevel || slot.spirit || slot.summon) return null;
  if (slot.build && slot.build._debug) return slot.build;
  return (slot.build = Object.assign(debugBuild(heroId, +P.herolevel, P.gear || null), { _debug: true }));
}

export class Player extends Entity {
  constructor(world, slot, x, y) {
    const hero = HEROES[baseHeroId(slot.heroId)] || HEROES.bram;   // HERO COPIES (id~N): the base hero fights; the copy's own build (level, traits, gear) comes with the slot
    super({ kind: 'player', x, y, r: 24, team: 'player', height: hero.height || 110, mass: 3 });
    this.world = world;
    this.slotData = slot;
    this.slot = slot.slot != null ? slot.slot : 0;
    this.hero = (slot.ownerName && namedHero(hero.id, slot.ownerName)) || hero;   // main jobs: the owner's name (game/hero_names.js)
    this.dev = slot.dev; this.isBot = !!slot.isBot;
    // COSTUMES (game/costumes.js): the costume this hero wears = slot.skin ('default' forces the base look: PvP opponents,
    // bots) or the build's skin (game/profile.js heroBuild); null = the global assets.skinMap (the active adventurer)
    this.skin = typeof slot.skin === 'string' ? slot.skin : (slot.build && typeof slot.build.skin === 'string' ? slot.build.skin : null);
    this.colorIdx = slot.colorIdx != null ? slot.colorIdx : this.slot;
    this.color = partyColor(this.colorIdx);
    this.track = slot.track || (slot.track = { dmg: 0, taken: 0, heal: 0, kills: 0, prays: 0, revives: 0 });
    this.stats = {};
    this.applyBuild(debugSlotBuild(world, slot, hero.id) || slot.build);
    this.recalcStats();
    this.hp = Math.max(1, Math.round(this.maxHp * (slot.hpFrac == null ? 1 : slot.hpFrac)));
    this.hpGhost = this.hp; this._lastHp = this.hp;
    this.sanity = slot.sanity == null ? 100 : slot.sanity;
    this.energy = slot.energy || 0;
    this.ultReady = this.energy >= COMBAT.ultMax;
    this.radiant = false; this.dread = false; this.fear = false; this.inLight = false;
    this.attackCd = 0; this.skillCd = 0; this.dashCd = 0; this.ultCd = 0;
    this.skill3Cd = 0; this.skill4Cd = 0;   // extra skills (hero.skill3 / hero.skill4, e.g. the Bitmon on E and R)
    this.invuln = 0.6; this.dashing = false; this.dashT = 0; this.dashDir = { x: 1, y: 0 };
    this.downed = false; this.downedT = 0; this.reviveProgress = 0; this.beingRevived = 0;
    this.praying = false; this.reviving = null; this.casting = 0; this.whirl = 0; this.bashing = 0;
    this.aimAngle = 0; this.aimX = x + 200; this.aimY = y; this.moveDir = { x: 1, y: 0 }; this.aimMode = 'auto';
    this.cursorX = x; this.cursorY = y; this.autoTarget = null;
    this.act = { on: false, slot: null, id: null, t: 0, wind: 0, hold: 0, fired: false };
    this.buffer = { skill: 0, ult: 0, skill3: 0, skill4: 0 };   // BITMON: two extra skills on E and R
    this.buffs = { aspd: { v: 0, t: 0 }, speed: { v: 0, t: 0 }, dmg: { v: 0, t: 0 } };
    this.dmgMul = 1; this.takenMul = null;
    // V2 hero state: Blood Rage, forced pose frame, leap, gun recoil, Steady Aim stillness, rage size
    this.rage = { t: 0, dur: 0, aspd: 0, dmg: 0, steal: 0, scale: 1 };
    this.poseF = 0; this.poseT = 0; this.hopT = 0; this.hopDur = 0; this.hopH = 0;
    this.recoilT = 0; this.recoilPx = 0; this.stillT = 0; this.scaleK = 1;
    this.input = null;
    this.anim = Math.random() * 3; this.walk = 0; this.lean = 0; this.moving = false; this.swing = 1;
    this.hurtT = 0; this.landT = 0; this.readyT = 0; this.faceT = 0;
    this._said = {}; this._afterT = 0; this._stepAcc = 0; this._lowT = 3; this._recalcT = 0.5; this._quipT = 6;
    if (world && world.events && world.events.on) {
      world.events.on('kill', (ev) => {
        if (ev.source !== this || this.downed || this._quipT > 0) return;
        if (ev.enemy && (ev.enemy.elite || ev.enemy.boss || Math.random() < 0.08)) {
          this._quipT = 14;
          this.say((this.hero.voice && this.hero.voice.kill) || 'Got it!', 1.8);
        }
      });
      // flag captured: one of the capturers cheers
      world.events.on('prayDone', (ev) => {
        if (this.downed || !ev || !ev.players || !ev.players.includes(this)) return;
        const v = this.hero.voice;
        if (v && v.capture && Math.random() < 0.6) this.say(v.capture, 1.8);
      });
      // flag lost: the closest hero complains
      world.events.on('flagLost', (ev) => {
        const f = ev && ev.flag, v = this.hero.voice;
        if (!f || this.downed || !v || !v.flagLost) return;
        const d = Math.hypot(f.x - this.x, f.y - this.y);
        if (d > 1100 || world.players.some((o) => o !== this && !o.downed && Math.hypot(f.x - o.x, f.y - o.y) < d)) return;
        this.say(v.flagLost, 1.8);
      });
    }
  }

  /** V3: hero stat sheet from the build (stats.js). Level 1 / no gear reproduces the pre-V3 hero exactly. */
  applyBuild(build) {
    const cs = this.cs = computeStats(this.hero.id, build || null);
    this.build = build || null;
    this.heroLevel = cs.level;
    this.dmgType = cs.dmgType;          // 'physical' | 'magic' — every hit of this hero (combat.js)
    const sm = this.world && this.world.mods && this.world.mods.stat ? this.world.mods : null;   // Shrine Iron Skin / Spirit Ward (not in recalcStats: skills change p.def and put it back themselves)
    this.def = sm ? sm.stat(this, 'shrineDef', cs.def) : cs.def; this.mdef = sm ? sm.stat(this, 'shrineMdef', cs.mdef) : cs.mdef; this.def1 = cs.def1; this.mdef1 = cs.mdef1;
    this.lucky = cs.lucky;
    this.hp1 = this.hero.hp || cs.hp;   // level-1 no-gear max HP (combat.js: monster level bonus vs HP growth)
    this.power = cs.power; this.power1 = cs.power1;
    // skill upgrades (data/skills.js, SKILL_UPGRADES_ENABLED): damage-scaled stats read by the abilities (S(p)), null = hero.stats
    this.skLv = (build && build.skillLv) || null;
    this.skStats = skillStatsFor(this.hero, this.skLv);
    return cs;
  }

  recalcStats() {
    const w = this.world, m = w && w.mods, h = this.hero, id = h.id;
    const st = (n, b) => (m && m.stat ? m.stat(this, n, b) : b);
    const prevMax = this.maxHp, cs = this.cs || this.applyBuild(null);
    this.maxHp = Math.max(1, Math.round(st('maxHp', cs.hp + ((this.slotData && this.slotData.maxHpBonus) || 0))));
    if (this._testHp) this.maxHp += this._testHp;   // Bot Battle test option: + MAX HP (game/bot_battle.js)
    if (h.bonusHp) this.maxHp += h.bonusHp;
    { const k = tfxHpMul(this); if (k !== 1) this.maxHp = Math.max(1, Math.round(this.maxHp * k)); }   // MINER (army) / GIANT max HP   // flat + max HP of a hero (data/heroes.js STORY_HEROES: Miko / Nami + 300)
    if (prevMax && prevMax !== this.maxHp && this.hp > 0 && !this.downed) this.hp = clamp(Math.round(this.hp * this.maxHp / prevMax), 1, this.maxHp);
    this.skillCdMax = st('skillCd', (h.skillCd || (h.stats && h.stats.skill && h.stats.skill.cd) || 6) * skillLvMul(this.skLv, 'skill', 'cd')
      * (h.trait && h.trait.id === 'grand_strategist' ? h.trait.cdMul || 0.85 : 1));   // V10 Zhuge Liang: Grand Strategist
    this.dashCdMax = st('dashCd', DASH.cd);
    const s = this.stats;
    s.moveSpeed = st('moveSpeed', cs.spd) * (id === 'fen' ? TRAITS.fen.speedMul : (h.trait && h.trait.speedMul) || 1) * tfxSpeedMul(this);   // + TRAINER / MESSENGER / VENGEFUL / JUST   // trait.speedMul: C034 Zhang He
    s.aspdMul = cs.aspdMul;   // V3 ASPD: basic-attack interval x (aspd / classASPD)
    s.spellMul = cs.spellMul || 1;
    s.optAspd = Math.max(0, +cs.optAspd || 0);   // Blacksmith option ASPD: basic attacks this many seconds faster (data/items.js optionBonus)   // Spell of the Status traits Sk221-270 (game/stats.js): skill cooldown + ult gauge fill faster
    s.attackSpeed = Math.max(0.2, st('attackSpeed', 1) * tfxAspdMul(this));   // + DEVOTED (team attack speed)
    s.crit = st('crit', COMBAT.critChance);
    s.damage = st('damage', 1);
    s.damageTaken = st('damageTaken', 1) * (id === 'bram' ? TRAITS.bram.takenMul : (h.trait && h.trait.takenMul) || 1);   // trait.takenMul: C061 Dong Zhuo
    s.projectiles = Math.max(1, Math.round(st('projectiles', 1)));
    s.arc = st('arc', 1);
    s.ultGain = st('ultGain', 1);
    this.ultChargeMul = skillLvMul(this.skLv, 'ult', 'charge') * (s.spellMul || 1);   // skill upgrades: Ultimate Lv N charges faster (combat.js / altar.js)
    s.prayRate = st('prayRate', 1) * (id === 'rosa' ? TRAITS.rosa.prayMul : 1);
    s.reviveRate = st('reviveRate', 1) * (id === 'rosa' ? TRAITS.rosa.reviveMul : 1);
    s.sanityDrain = st('sanityDrain', 1);
    // FORMATION line buffs (game/bot_battle.js placeFormation): front DEF +10% (damage taken x0.9), middle ATK +10%,
    // back CRIT +10 (points)
    const lb = this.lineBuff;
    if (lb) s.crit += lb.crit || 0;   // atk / def: combat.js (the real hit formula does not read s.damage / s.damageTaken)
  }

  /**
   * Speech bubble with a per-text cooldown. Chatter (sanity lines, quips) is skipped while another hero is talking
   * so bubbles don't pile up; `important` lines (low HP, downed, revive) always show.
   */
  say(str, dur = 2.5, important = false) {
    const w = this.world;
    if (!str || !w || !w.fx) return;
    const t = w.time || 0;
    if (this._said[str] != null && t - this._said[str] < 10) return;
    if (!important && w._heroSayT != null && t - w._heroSayT < 2.2) return;
    this._said[str] = t; w._heroSayT = t;
    w.fx.bubble(this, str, dur);
  }

  // ================================================================== update
  update(dt, world) {
    if (this.out) return;   // V4: OUT heroes leave world.players at the end of this step
    this.age += dt; this.anim += dt;
    if (this.shotPose > 0) this.shotPose -= dt;
    // V10 Ma Chao: no horse in this world (room changed / effect gone) -> dismount
    if (this.rideLift > 0) { const R = this._mcRide; if (!R || R.dead || R.world !== world || (R.data && R.data.over)) { this.rideLift = 0; this.onUltRepress = null; this._mcRide = null; this._rideGlow = null; if (this._mcMass != null) { this.mass = this._mcMass; this._mcMass = null; } } }
    if (KIT_HOOKS.tick && KIT_HOOKS.tick[this.hero.id] && !this.downed) KIT_HOOKS.tick[this.hero.id](world, this, dt);
    pandaSetTick(this, dt, world);   // Panda Master set (4 / 6 pieces)
    if (world && this._relicS === undefined) { const it = ((this.build && this.build.items) || []).find((x) => x && relicSkillOf(x.base)); this._relicS = it ? relicSkillOf(it.base) : null; }
    if (world && this._relicS && !this.isSummon) updateRelicSkill(this, this._relicS, dt, world);   // RELIC SKILL: the worn miniboss relic casts its boss move every 30 s (data/relic_skills.js)
    tfxTick(this, dt, world);   // trait Details: regen, food, Love Love, low-HP summon   // Lu Bu: Peerless Dread (abilities_lubu.js)
    const cpu = this._cpu = !!(this.isBot || autoDrives(this) || (world.march && (world.march.walking || (world.march.duelist && world.march.duelist !== this))));   // CPU-steered this frame (facing rule below)
    let s = this.input = this.isBot || autoDrives(this) || (world.march && (world.march.walking || (world.march.duelist && world.march.duelist !== this))) ? botThink(world, this, dt) : input.state(this.dev);   // MARCH: the lead walks with the army between stages (game/march.js)   // AUTO (Battle Pass): P1 plays like a CPU ally
    if (world.inputLock === this) s = this.input = LOCKED_INPUT;   // a menu owns the keys (farm seed picker, game/farm.js)
    const cdk = dt * cdRate(this) * (this._hasteUntil > world.time && this._hasteW === world ? 1 + (this._haste || 0) : 1);   // V2.1 blue flag zone: cooldowns x0.7; V10 Corin: Wayfarer's Wind haste
    this.attackCd -= dt; this.skillCd = Math.max(0, this.skillCd - cdk * ((this.stats && this.stats.spellMul) || 1));   // Spell (Status traits): skill cooldown faster
    this.dashCd = Math.max(0, this.dashCd - cdk);
    this.invuln -= dt; this.casting -= dt; this.hurtT -= dt; this.faceT -= dt; this.landT -= dt; this.readyT -= dt; this._quipT -= dt;
    if (this.whirl > 0) this.whirl -= dt;
    if (this.bashing > 0) this.bashing -= dt;
    this.buffer.skill -= dt; this.buffer.ult -= dt; this.buffer.skill3 -= dt; this.buffer.skill4 -= dt;
    this.skill3Cd = Math.max(0, this.skill3Cd - dt); this.skill4Cd = Math.max(0, this.skill4Cd - dt);
    for (const k in this.buffs) { const b = this.buffs[k]; if (b.t > 0) { b.t -= dt; if (b.t <= 0) { b.t = 0; b.v = 0; } } }
    this.dmgMul = 1 + this.buffs.dmg.v;
    this.updateV2(dt);
    if ((this._recalcT -= dt) <= 0) { this._recalcT = 0.5; this.recalcStats(); }
    // hurt reaction + trailing HP ghost
    if (this.hp < this._lastHp - 0.5) { this.hurtT = 0.16; this.hpGhostT = 0.45; }
    this._lastHp = this.hp;
    if ((this.hpGhostT = (this.hpGhostT || 0) - dt) <= 0) this.hpGhost += (this.hp - this.hpGhost) * Math.min(1, dt * 6);
    if (this.hpGhost < this.hp) this.hpGhost = this.hp;
    if (this.downed) { this.updateDowned(dt, world); return; }
    updateSanity(world, this, dt);
    if (this.hp < this.maxHp * REVIVE.lowHpBubble) {
      this._lowT -= dt;
      if (this._lowT <= 0) { this._lowT = REVIVE.lowHpCooldown; this.say((this.hero.voice && this.hero.voice.low) || 'I need healing!', 2.5, true); }
    } else if (this._lowT < 1) this._lowT = 1;
    // ult charge while FIGHTING (COMBAT.ultPerFightSec, user 2026-10-28 plan B): a foe within fightRange or a hit dealt / taken in the last
    // fightWindow s. Not while hidden by a vanish ult (stealth rule), not in Bot Battle / PvP (bot_battle.js fills every bar in ULT_FILL s).
    if (this.energy != null && this.energy < COMBAT.ultMax && !this._wyHide && !world._battle && COMBAT.ultPerFightSec > 0) {
      let fight = this._fightT > world.time - COMBAT.fightWindow;
      if (!fight) { const R2 = COMBAT.fightRange * COMBAT.fightRange; for (const e of world.enemies) if (!e.dead && !e._killed && !e.untargetable && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 < R2) { fight = true; break; } }
      if (fight) this.energy = Math.min(COMBAT.ultMax, this.energy + COMBAT.ultPerFightSec * dt * (world.mods && world.mods.stat ? world.mods.stat(this, 'ultGain', 1) : 1) * (this.ultChargeMul || 1));
    }
    // ult ready ping
    const ready = this.energy >= COMBAT.ultMax;
    if (ready && !this.ultReady) {
      this.readyT = 0.6;
      world.fx.ring(this.x, this.y, 10, 90, '#5ff0ff', 0.45, 6);
      world.particles.burst('magic', this.x, this.y - this.height * 0.6, 8, { color: '#5ff0ff', r: 20 });
      sfx(world, 'blessing', this.x, { vol: 0.35, pitch: 1.4 });
    }
    this.ultReady = ready;

    const mag = Math.hypot(s.mx, s.my);
    const stunned = this.stunned;
    if (stunned && this.act.on && !this.act.fired) { this.act.on = false; this.casting = 0; }
    this.updateInteract(dt, world, s, mag, stunned);
    this.updateDash(dt, world, s, mag, stunned);
    this.updateAim(world, s);
    this.updateAction(dt, world);
    this.updateMove(dt, world, s, mag, stunned);
    this.readButtons(world, s, stunned);
  }

  /** V2 traits & timers: Bloodlust / Blood Rage damage, Blazing Heart immunity, pose / leap / recoil timers. */
  updateV2(dt) {
    const T = this.trait || (this.trait = Object.assign({}, this.hero.trait, TRAITS[this.hero.id] || {})), R = this.rage;
    if (this.poseT > 0) this.poseT -= dt;
    if (this.hopT > 0) this.hopT -= dt;
    if (this.recoilT > 0) this.recoilT -= dt;
    if (R.t > 0) { R.t -= dt; this.dmgMul *= 1 + (R.dmg || 0); }
    const want = (R.t > 0 ? R.scale || 1 : 1) * tfxScale(this);   // GIANT: 25 % bigger
    this.scaleK += (want - this.scaleK) * Math.min(1, dt * 8);
    if (T && T.id === 'bloodlust' && this.maxHp > 0) this.dmgMul *= 1 + (T.max || 0.25) * clamp(1 - this.hp / this.maxHp, 0, 1);
    if (T && (T.immune || T.chillImmune)) {
      const st = this.status;
      st.chill = 0;
      if (st.slow.t > 0) { st.slow.t = 0; st.slow.amt = 0; }
    }
  }

  /** Leap height (px) of a scripted jump (Earthsplitter). */
  hopOffset() {
    if (!(this.hopT > 0) || !(this.hopDur > 0)) return 0;
    const k = clamp(1 - this.hopT / this.hopDur, 0, 1);
    return Math.sin(Math.PI * Math.pow(k, 0.7)) * this.hopH;
  }

  updateDowned(dt, world) {
    this.downedT += dt;
    if (this.beingRevived > 0) this.beingRevived -= dt;
    else this.reviveProgress = Math.max(0, this.reviveProgress - dt * 0.2);
    this.vx = 0; this.vy = 0; this.dashing = false; this.act.on = false; this.whirl = 0; this.casting = 0;
    this.praying = false; this.reviving = null; this.moving = false;
    if (Math.random() < dt * 2) world.particles.emit('mote', this.x + (Math.random() - 0.5) * 40, this.y - 30, { n: 1, color: '#c8d4ff' });
    if (this.downedT > 3 && this.downedT - dt <= 3 && !world.over) this.say('Help me up!', 2, true);
  }

  /** Hold interact: revive a downed ally in range (priority), else pray at an altar that needs light. */
  updateInteract(dt, world, s, mag, stunned) {
    this.praying = false; this.reviving = null;
    if (!s.interact || this.dashing || this.casting > 0 || stunned || this.whirl > 0 || (this.act.on && this.act.slot !== 'basic')) return;
    let ally = null, bd = (REVIVE.range + 12) ** 2;
    for (const o of world.players) {
      if (o === this || !o.downed || o.dead) continue;
      const d = (o.x - this.x) ** 2 + (o.y - this.y) ** 2;
      if (d < bd) { bd = d; ally = o; }
    }
    if (ally) {
      this.reviving = ally;
      this.act.on = false;
      ally.beingRevived = 0.15;
      ally.reviveProgress += (dt / REVIVE.time) * (this.stats.reviveRate || 1);
      if (Math.abs(ally.x - this.x) > 4) this.facing = ally.x >= this.x ? 1 : -1;
      if (Math.random() < dt * 14) world.particles.emit('heal', ally.x + (Math.random() - 0.5) * 50, ally.y - 20, { n: 1 });
      if (ally.reviveProgress >= 1) {
        const hpFrac = world.mods && world.mods.stat ? world.mods.stat(null, 'reviveHp', REVIVE.hpFrac) : REVIVE.hpFrac;
        ally.revive(world, this, hpFrac);
      }
      return;
    }
    if (mag > 0.3) return;
    const capR = ALTAR.captureRange || ALTAR.prayRange;
    for (const a of world.altars) {
      if (a.canInteract ? !a.canInteract(this) : a.lit && a.light >= 99.5) continue;
      if ((a.x - this.x) ** 2 + (a.y - this.y) ** 2 < ((a.interactRange || capR) + this.r) ** 2) {
        a.pray(this); this.praying = true; this.act.on = false;
        if (Math.abs(a.x - this.x) > 6) this.facing = a.x >= this.x ? 1 : -1;
        if (Math.random() < dt * 8) world.particles.emit('holy', this.x + (Math.random() - 0.5) * 30, this.y - this.height * 0.8, { n: 1, speed: 0.3 });
        break;
      }
    }
  }

  updateDash(dt, world, s, mag, stunned) {
    if (this.dashing) {
      this.dashT -= dt;
      const sp = DASH.speed * (this.dashT < DASH.dur * 0.3 ? 0.75 : 1);
      this.x += this.dashDir.x * sp * dt; this.y += this.dashDir.y * sp * dt;
      this._afterT -= dt;
      if (this._afterT <= 0) {
        this._afterT = 0.03;
        world.fx.afterimage(`${this.hero.sprite}_1`, this.x, this.y, { h: this.height, flip: this.facing < 0, color: this.color, dur: 0.24, alpha: 0.55 });
      }
      if (Math.random() < 0.5) world.particles.emit('dust', this.x - this.dashDir.x * 14, this.y, { n: 1 });
      if (this.dashT <= 0) {
        this.dashing = false; this.landT = 0.12;
        this.invuln = Math.max(this.invuln, 0.05);
        this.vx = this.dashDir.x * this.stats.moveSpeed * 0.8; this.vy = this.dashDir.y * this.stats.moveSpeed * 0.8;
        world.particles.burst('dust', this.x, this.y, 4, { r: 10 });
      }
      return;
    }
    if (!s.dashP || this.dashCd > 0 || stunned || this.casting > 0 || this.whirl > 0) return;
    if (this.act.on && this.act.slot !== 'basic') return;
    let dx, dy;
    if (mag > 0.2) { dx = s.mx / mag; dy = s.my / mag; }
    else { dx = this.moveDir.x; dy = this.moveDir.y; }
    this.act.on = false; this.praying = false; this.reviving = null;
    this.dashDir.x = dx; this.dashDir.y = dy;
    this.dashing = true; this.dashT = DASH.dur; this.dashCd = this.dashCdMax; this._afterT = 0;
    this.invuln = Math.max(this.invuln, DASH.dur + 0.04);
    if (Math.abs(dx) > 0.1) this.facing = dx > 0 ? 1 : -1;
    world.particles.burst('dust', this.x, this.y, 8, { r: 14 });
    world.fx.ring(this.x, this.y, 8, 54, this.color, 0.22, 4);
    sfx(world, 'dash', this.x);
  }

  updateAim(world, s) {
    const h = this.height;
    const df = this._hxDuelSelfUntil > world.time && this._hxDuelFoe;   // C084 Hua Xiong's Iron Duel: locked onto the challenged foe
    if (df && !df.dead) { this.aimMode = 'auto'; this.autoTarget = df; this.aimAngle = Math.atan2(df.y - this.y, df.x - this.x); this.aimX = df.x; this.aimY = df.y; this.facing = df.x >= this.x ? 1 : -1; return; }
    if (s.aimMouse && world.camera) {
      const q = world.camera.toWorld(s.mouseX, s.mouseY);
      this.cursorX = q.x; this.cursorY = q.y;
      this.aimX = q.x; this.aimY = q.y + h * 0.15;
      this.aimAngle = Math.atan2(q.y + h * 0.42 - this.y, q.x - this.x);
      this.autoTarget = null; this.aimMode = 'mouse';
      return;
    }
    if (s.aimActive) {
      const ang = Math.atan2(s.ay, s.ax);
      this.aimMode = 'stick';
      if (s.aimDist != null) { // exact aim (CPU allies)
        this.aimAngle = ang; this.aimX = this.x + Math.cos(ang) * s.aimDist; this.aimY = this.y + Math.sin(ang) * s.aimDist;
        this.autoTarget = null;
        return;
      }
      const t = this.findTarget(world, ang, 0.3, 820);
      this.autoTarget = t;
      if (t) { this.aimAngle = Math.atan2(t.y - this.y, t.x - this.x); this.aimX = t.x; this.aimY = t.y; }
      else { this.aimAngle = ang; this.aimX = this.x + Math.cos(ang) * 380; this.aimY = this.y + Math.sin(ang) * 380; }
      return;
    }
    // PHONE / TABLET LOCK-ON (user 2026-11-07: "ตอนเดินเข้าไปใกล้มอนต้องทำระบบล็อคเป้าให้ยิงด้วย ล็อคอัตโนมัติ"): the nearest foe all
    // around (not only ahead) is locked while it lives and stays near; in reach of the basic attack the hero fires by itself
    if (s.touchLock && !this.isBot) {
      const L = this._lock, live = (e) => e && !e.dead && !e._killed && !e.untargetable && e.hp > 0 && world.enemies.includes(e);
      const dist = (e) => Math.hypot(e.x - this.x, e.y - this.y);
      let t = live(L) && dist(L) < TOUCH_LOCK.keep ? L : null;
      if (!t) t = this.findTarget(world, 0, Math.PI, TOUCH_LOCK.range);
      this._lock = t; this.autoTarget = t; this.aimMode = 'auto';
      if (t) {
        this.aimAngle = Math.atan2(t.y - this.y, t.x - this.x); this.aimX = t.x; this.aimY = t.y;
        const b = this.hero.basic || {}, reach = Math.min(+b.range || 120, TOUCH_LOCK.fireMax) + (t.r || 16) + 24;
        if (dist(t) <= reach) { s.attack = true; if (!this.moving) this.facing = t.x >= this.x ? 1 : -1; }
        return;
      }
      const fwd = Math.atan2(this.moveDir.y, this.moveDir.x);
      this.aimAngle = fwd; this.aimX = this.x + Math.cos(fwd) * 360; this.aimY = this.y + Math.sin(fwd) * 360;
      return;
    }
    this._lock = null;
    // auto-aim: nearest enemy inside the 70° facing cone within 700 px, else straight along facing
    this.aimMode = 'auto';
    const fwd = Math.atan2(this.moveDir.y, this.moveDir.x);
    let t = this.findTarget(world, fwd, AUTO_AIM.cone / 2, AUTO_AIM.range);
    if (!t && !this.moving) t = this.findTarget(world, fwd, Math.PI, 300);
    this.autoTarget = t;
    if (t) { this.aimAngle = Math.atan2(t.y - this.y, t.x - this.x); this.aimX = t.x; this.aimY = t.y; }
    else { this.aimAngle = fwd; this.aimX = this.x + Math.cos(fwd) * 360; this.aimY = this.y + Math.sin(fwd) * 360; }
  }

  /** Best enemy within `half` radians of `ang` and `range` px (distance weighted by angular offset). */
  findTarget(world, ang, half, range) {
    let best = null, bs = Infinity;
    const r2 = range * range;
    for (const e of world.enemies) {
      if (e.dead || e._killed || e.untargetable || e.hp <= 0) continue;
      const dx = e.x - this.x, dy = e.y - this.y, d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const da = Math.abs(angleDiff(ang, Math.atan2(dy, dx)));
      if (da > half + Math.atan2(e.r || 16, Math.sqrt(d2) + 1)) continue;
      const sc = Math.sqrt(d2) * (1 + da * 1.2) * (e.boss || e.elite ? 0.85 : 1);
      if (sc < bs) { bs = sc; best = e; }
    }
    return best;
  }

  readButtons(world, s, stunned) {
    // ally-targeted skill (hero.allyTarget, humans only): HOLD skill = reticle on an ally, RELEASE = cast, attack = cancel
    const AT = this.hero.allyTarget;
    if (AT && !this.isBot && AT.slot === 'skill') {
      if (this._allyAim) {
        const r = updateAllyAim(world, this, s);
        if (r === 'cast') this.buffer.skill = 0.25;
        if (r !== 'cast') s = Object.assign({}, s, { skillP: false, attack: false });   // no basic swings while aiming / on the cancel click
      } else if (s.skillP && this.skillCd <= 0) { startAllyAim(world, this); updateAllyAim(world, this, Object.assign({}, s, { attackP: false, interactP: false, skill: true }), 0); s = Object.assign({}, s, { skillP: false, attack: false }); }
      else if (s.skillP) s = Object.assign({}, s, { skillP: false });
    }
    if (s.skillP) this.buffer.skill = 0.25;
    // BITMON extra skills (user 2026-11-17 "ให้กด e และ r เพิ่มอีก 2 สกิล"): only heroes that HAVE them read these keys
    if (this.hero.skill3 || this.hero.skill4) {
      // frameHits latches a tap for the whole frame, so a quick press is never missed (isDown alone loses fast taps)
      const hit = input.frameHits, tap3 = !this.isBot && ((hit && hit.has('KeyE')) || (input.isDown && input.isDown('KeyE'))),
        tap4 = !this.isBot && ((hit && hit.has('KeyR')) || (input.isDown && input.isDown('KeyR')));
      // HOLD to keep casting (user 2026-11-17 "กดให้รัวได้"): the buffer is refilled while the key is down, so as soon as the
      // cooldown is over - none at all in the training room - the next cast goes off.
      if (tap3) this.buffer.skill3 = 0.3;
      if (tap4) this.buffer.skill4 = 0.3;
      this._e3 = tap3; this._e4 = tap4;
    }
    if (s.ultP) this.buffer.ult = 0.25;
    // V10 Ma Chao: an ult press while riding ends the ride early (the lion roar) instead of casting
    if (this.buffer.ult > 0 && this.onUltRepress && this.onUltRepress()) this.buffer.ult = 0;
    // V10 Ma Chao's lion roar on an enemy hero (Bot Battle): terrified heroes cannot attack
    if (this._hxDuelSelfUntil > world.time && this._hxDuelFoe) s = Object.assign({}, s, { attack: true, dashP: false });   // Iron Duel: he only stands and swings at his foe (no skill / ult: _silenceUntil)
    if (this._terrorUntil > world.time) return;
    if (this._lureUntil > world.time) return;   // C061 Dong Zhuo's Golden Bait on an enemy hero: no attacks while lured
    if (stunned || this.praying || this.reviving || this.dashing || this.casting > 0 || this.whirl > 0) return;
    const a = this.act;
    if (a.on && a.slot !== 'basic') return;
    const silenced = this._silenceUntil > world.time;   // C089 Zhang Liang SILENCE: no skill / ult
    if (this.buffer.ult > 0 && this.energy >= COMBAT.ultMax && !silenced) { this.buffer.ult = 0; this.startAction(world, 'ult'); }
    else if (this.buffer.skill > 0 && this.skillCd <= 0 && !silenced) { this.buffer.skill = 0; this.startAction(world, 'skill'); }
    else if (this.buffer.skill3 > 0 && this.skill3Cd <= 0 && this.hero.skill3 && !silenced) { this.buffer.skill3 = 0; this.startAction(world, 'skill3'); }
    else if (this.buffer.skill4 > 0 && this.skill4Cd <= 0 && this.hero.skill4 && !silenced) { this.buffer.skill4 = 0; this.startAction(world, 'skill4'); }
    else if (s.attack && this.attackCd <= 0 && (!a.on || a.fired)) this.startAction(world, 'basic');
  }

  startAction(world, slot) {
    const h = this.hero, a = this.act, W = h.windup || {};
    a.on = true; a.slot = slot; a.id = h[slot]; a.t = 0; a.fired = false; a.px = null; a.py = null;
    if (slot === 'basic') {
      const rate0 = ((h.stats && h.stats.basic && h.stats.basic.rate) || 0.45) * (this.stats.aspdMul || 1) * skillLvMul(this.skLv, 'basic', 'cd') / (this._yxAspdUntil > world.time ? 1 + (this._yxAspd || 0) : 1) / (this._cdAspdUntil > world.time ? 1 + (this._cdAspd || 0) : 1);   // C116 Yuan Xi: River Tempo, C138 Chen Deng: Tide Blessing
      const rate = this.stats.optAspd > 0 ? Math.max(rate0 * 0.4, rate0 - this.stats.optAspd) : rate0;   // option ASPD: -0.05..0.10 s (never below 40 %)
      const cd = rate / (this.stats.attackSpeed * (1 + this.buffs.aspd.v) * (this.rage.t > 0 ? 1 + (this.rage.aspd || 0) : 1) * (this._lbAspdUntil > world.time ? 1 + (this._lbAspd || 0) : 1));   // Liu Bei: Benevolent Lord aura
      this.attackCd = cd;
      a.wind = Math.min(W.basic || 0.07, cd * 0.3);
      a.hold = Math.max(0.06, Math.min(0.17, cd - a.wind - 0.01));
      this.swing = -this.swing;
    } else if (slot === 'skill' || slot === 'skill3' || slot === 'skill4') {
      a.wind = W.skill || 0.14; a.hold = 0.26; this.casting = a.wind;
      if (h.aimLaser === 'skill') sfx(world, 'shield', this.x, { vol: 0.35, pitch: 1.9 });
    } else {
      a.wind = W.ult || 0.28; a.hold = 0.42; this.casting = a.wind;
      const F = h.fx || {}, col = F.main || this.color;
      world.fx.ring(this.x, this.y, 110, 16, col, a.wind, 6);
      world.fx.light(this.x, this.y - 50, 260, col, a.wind + 0.1, 0.9);
      if (h.ultTarget) {
        const p = this.ultPoint();
        a.px = p.x; a.py = p.y;
        world.fx.telegraphCircle(p.x, p.y, ultArea(h), a.wind + 0.05, { color: col, team: 'player', alpha: 0.9 });
      } else if (h.ultLine) {
        const L = h.ultLine, ca = Math.cos(this.aimAngle), sa = Math.sin(this.aimAngle);
        world.fx.telegraphLine(this.x, this.y, this.x + ca * L.len, this.y + sa * L.len, L.w, a.wind + 0.05, { color: col, team: 'player', alpha: 0.6 });
      }
      sfx(world, 'holy', this.x, { vol: 0.5, pitch: 0.6 });
    }
    this.faceAim();
  }

  /** Ground point a targeted ult lands on (clamped reach). */
  ultPoint() {
    const dx = this.aimX - this.x, dy = this.aimY - this.y, d = Math.hypot(dx, dy), max = 760;
    if (d <= max) return { x: this.aimX, y: this.aimY };
    return { x: this.x + (dx / d) * max, y: this.y + (dy / d) * max };
  }

  faceAim() {
    const c = Math.cos(this.aimAngle);
    if (Math.abs(c) > 0.12) this.facing = c > 0 ? 1 : -1;
  }

  updateAction(dt, world) {
    const a = this.act;
    if (!a.on) { if (this.faceT > 0) this.faceAim(); return; }
    a.t += dt;
    if (!a.fired) {
      this.faceAim();
      if (a.t >= a.wind) {
        a.fired = true; this.fire(world, a.slot, a.id);
        // user: gunners keep the firing pose visible a little longer (the shot was over before it could be seen)
        if (this.hero.class === 'gunner') this.shotPose = SHOT_POSE_HOLD;
      }
    } else if (a.t >= a.wind + a.hold) a.on = false;
  }

  fire(world, slot, id) {
    const ab = ABILITIES[id];
    const tgt = slot === 'ult' && this.hero.ultTarget ? (this.act.px != null ? { x: this.act.px, y: this.act.py } : this.ultPoint()) : null;
    const aim = { angle: this.aimAngle, x: tgt ? tgt.x : this.aimX, y: tgt ? tgt.y : this.aimY };
    if (slot === 'skill' && this._allyTarget) { aim.ally = this._allyTarget; this._allyTarget = null; }   // chosen with the ally reticle
    this.faceAim(); this.faceT = 0.35;
    if (ab) inCast(slot, () => ab.cast(world, this, aim));   // CAST.slot: basic-attack crits get the Critical badge
    if (slot !== 'basic') scoreCast(this, slot);
    if (slot === 'skill') this.skillCd = this.skillCdMax;
    else if (slot === 'skill3') this.skill3Cd = Math.max(1, +this.hero.skill3Cd || 9);
    else if (slot === 'skill4') this.skill4Cd = Math.max(1, +this.hero.skill4Cd || 10);
    else if (slot === 'ult') {
      this.energy = 0; this.ultReady = false;
      const F = this.hero.fx || {};
      calloutFx(world, this, (this.hero.ultName || 'ULTIMATE').toUpperCase() + '!', F.main || this.color);
      world.hitstop(0.05);
      world.camera.kick(Math.cos(this.aimAngle), Math.sin(this.aimAngle), 8);
      if (this.dev && input.rumble) input.rumble(this.dev, 0.6, 160);
    }
  }

  updateMove(dt, world, s, mag, stunned) {
    if (this.dashing) { this.stillT = 0; return; }
    let tx = 0, ty = 0;
    const locked = stunned || this.praying || this.reviving || this.casting > 0;
    if (!locked && mag > 0.1) {
      let sp = this.stats.moveSpeed * (1 + this.buffs.speed.v) * this.speedMul();
      const hid = this.hero.id;
      if (this.act.on && this.act.slot === 'basic' && (hid === 'bram' || hid === 'gus' || hid === 'brakka')) sp *= 0.82;
      if (hid === 'zhaoyun' && loneRider(world, this)) sp *= 1 + (this.hero.trait.spd || 0);
      if (this.whirl > 0) sp *= (this.hero.stats && this.hero.stats.skill && this.hero.stats.skill.moveMul) || 0.72;
      if (this._dmSlowUntil > world.time) sp *= this._dmSpeedMul || 1;   // C108 Dong Min: Tortoise Formation is heavy
      if (this._hySpdUntil > world.time) sp *= 1 + (this._hySpd || 0);   // C140 He Yi: Rebel Rally
      if (this._gySpdUntil > world.time) sp *= 1 + (this._gySpd || 0);   // C123 Gongsun Yuan: White Horse Charge
      if (this._gySpd2Until > world.time) sp *= 1 + (this._gySpd2 || 0);   // C123 Gongsun Yuan: Mirror Shield
      if (this._moveMulUntil > world.time) sp *= this._moveMul;   // STORY Odo: Bulwark (abilities_story_heroes.js)
      if (this._tpSlowUntil > world.time) sp *= 1 - (this._tpSlow || 0);   // STORY Tie Ping: Shield Bang Rally (abilities_tp_xm.js): heavy guard, -50% move speed
      if (this._marchCap > 0) sp = this._marchCap;   // MARCH between stages (game/march.js marchTick): everyone walks at the formation's own pace - no stop-and-go
      const k = Math.min(1, mag);
      tx = (s.mx / mag) * sp * k; ty = (s.my / mag) * sp * k;
      this.moveDir.x = s.mx / mag; this.moveDir.y = s.my / mag;
      if (!this.act.on && this.faceT <= 0) {
        // CPU heroes in a fight face their target, not each little side step (user 2026-10-30: AUTO "หมุนหันซ้ายขวาไปมา"); a turn by
        // movement alone needs 0.3 s of walking that way
        if (this._cpu && s.aimActive && s.aimDist < 700 && Math.abs(s.ax) > 0.15) { this.facing = s.ax > 0 ? 1 : -1; this._flipT = 0; }
        else if (Math.abs(s.mx) > 0.15) {
          const nf = s.mx > 0 ? 1 : -1;
          if (!this._cpu || nf === this.facing) { this.facing = nf; this._flipT = 0; }
          else if ((this._flipT = (this._flipT || 0) + dt) > 0.3) { this.facing = nf; this._flipT = 0; }
        }
      }
    }
    if (this.casting > 0 && this.bashing > 0) { this.vx = 0; this.vy = 0; this.moving = true; return; }
    const rate = tx || ty ? 20 : 16, f = 1 - Math.exp(-rate * dt);
    // reversing direction kicks up a little dust
    if ((tx * this.vx + ty * this.vy) < -12000 && Math.random() < 0.5) world.particles.burst('dust', this.x, this.y, 3, { r: 8 });
    this.vx += (tx - this.vx) * f; this.vy += (ty - this.vy) * f;
    if (locked) { this.vx *= 0.5; this.vy *= 0.5; }
    this.x += this.vx * dt; this.y += this.vy * dt;
    const sp = Math.hypot(this.vx, this.vy);
    this.moving = sp > 40;
    this.stillT = this.moving ? 0 : this.stillT + dt;
    this.lean += ((this.moving ? clamp(this.vx / 900, -0.09, 0.09) : 0) - this.lean) * Math.min(1, dt * 10);
    if (this.moving) {
      this.walk += sp * dt;
      this._stepAcc += sp * dt;
      if (this._stepAcc >= STEP_PX) {
        this._stepAcc -= STEP_PX;
        sfx(world, 'step', this.x, { vol: 0.25 });
        world.particles.emit('dust', this.x - this.vx * 0.04, this.y, { n: 1, size: 0.8 });
      }
    }
  }

  // ================================================================== downed / revive / carry-over
  setDowned(world) {
    // V4 two-strike rule: count the fall on the run slot; the 2nd fall of the run is OUT
    const slot = this.slotData;
    if (slot && !this.isSpirit) {
      slot.falls = (slot.falls || 0) + 1;
      if (slot.falls >= ((world && world.runLives) || RUN_LIVES)) { this.goOut(world); return; }   // world.runLives: MARCH battles allow 2 revives
    }
    this.downed = true; this.hp = 0; this.reviveProgress = 0; this.downedT = 0; this.beingRevived = 0;
    this.dashing = false; this.praying = false; this.reviving = null; this.casting = 0; this.whirl = 0; this.bashing = 0;
    this.act.on = false; this.takenMul = null; this.vx = 0; this.vy = 0;
    this.rage.t = 0; this.poseT = 0; this.hopT = 0; this.recoilT = 0;
    this.status.burn.t = 0; this.status.slow.t = 0; this.status.stun = 0; this.status.freeze = 0; this.status.chill = 0; this.status.root = 0; this.effects = {};
    for (const k in this.buffs) { this.buffs[k].v = 0; this.buffs[k].t = 0; }
    world.particles.burst('shadow', this.x, this.y - 40, 12, { r: 20 });
    world.particles.burst('dust', this.x, this.y, 8, { r: 20 });
    world.fx.ring(this.x, this.y, 10, 120, '#c8d4ff', 0.4, 6);
    world.shake(10, 0.35);
    world.hitstop(0.08);
    if (this.dev && input.rumble) input.rumble(this.dev, 0.9, 300);
    this.say((this.hero.voice && this.hero.voice.downed) || 'Ow...', 2, true);
    tfxFall(world, this);   // TRUSTING: a lost heart calls an SS general
    if (slot && !this.isSpirit && livesLeft(slot) === 1) {
      world.fx.sticker(this.x, this.y - this.height - 96, 'LAST LIFE!', '#ffb02e');
      this.lastLifeT = 2.2;
    }
  }

  /** V4: 2nd fall of the run — the hero is OUT: no downed state / revive, a ghost floats up and fades, the Player is
   *  removed from world.players (dead) and the run slot is flagged so later rooms don't spawn it. */
  goOut(world) {
    const slot = this.slotData;
    if (slot) { slot.out = true; slot.hpFrac = 0; slot.energy = 0; }
    this.out = true; this.downed = false; this.dead = true; this.keep = false; this.hp = 0; this.hpGhost = 0; this.energy = 0; this.skillCd = 0;
    this.dashing = false; this.praying = false; this.reviving = null; this.casting = 0; this.whirl = 0; this.bashing = 0;
    this.act.on = false; this.takenMul = null; this.vx = 0; this.vy = 0; this.rage.t = 0;
    (world.outHeroes || (world.outHeroes = [])).push(this);
    const x = this.x, y = this.y, h = this.height, sprite = `${this.hero.sprite}_0`, flip = this.facing < 0, life = 1.8;
    world.particles.burst('shadow', x, y - 40, 14, { r: 24 });
    world.particles.burst('holy', x, y - h * 0.6, 16, { colors: ['#e8eeff', '#c8d4ff', '#ffffff'], r: 30 });
    world.particles.burst('dust', x, y, 8, { r: 22 });
    world.fx.ring(x, y, 10, 150, '#c8d4ff', 0.5, 8);
    world.fx.light(x, y - 60, 300, '#c8d4ff', 0.8, 0.8);
    world.fx.sticker(x, y - h - 96, 'OUT!', '#ff4a5a');
    world.shake(12, 0.4);
    world.hitstop(0.1);
    if (this.dev && input.rumble) input.rumble(this.dev, 1, 420);
    // the ghost: the hero's pale silhouette floats up and fades away (+ a little ghost wisp with a skull face)
    spawnGhost(world, { x, y, h, sprite, flip, life, zoom: world.camera ? world.camera.zoom : 1 });
  }

  revive(world, by = null, hpFrac = REVIVE.hpFrac) {
    if (!this.downed || this.out) return;
    this.downed = false; this.reviveProgress = 0; this.downedT = 0;
    this.hp = Math.max(1, Math.round(this.maxHp * hpFrac));
    this.hpGhost = this.hp; this._lastHp = this.hp;
    this.invuln = 1.5; this.sanity = Math.max(this.sanity, 40); this.landT = 0.2;
    world.fx.ring(this.x, this.y, 20, 150, '#9dff8a', 0.5, 8);
    world.fx.light(this.x, this.y - 60, 320, '#c8ffb8', 0.6, 1);
    world.particles.burst('heal', this.x, this.y - 50, 18, { r: 22 });
    world.particles.burst('holy', this.x, this.y - 60, 10, { r: 20 });
    sfx(world, 'revive', this.x);
    if (by) {
      calloutFx(world, this, 'LIFTED!', '#9dff8a');
      if (by.track) by.track.revives++;
      scoreRevive(by);
      if (by.say) by.say((by.hero && by.hero.voice && by.hero.voice.revive) || 'Up you get!', 2, true);
      world.events.emit('playerRevived', { player: this, by });
    }
  }

  /** Copy carry-over state back into run.players[slot]. */
  saveToSlot() {
    const s = this.slotData;
    if (this.out || (s && s.out)) return;
    s.hpFrac = this.downed ? REVIVE.roomWinHpFrac : clamp(this.hp / this.maxHp, 0.01, 1);
    s.sanity = this.sanity; s.energy = this.energy;
  }

  // ================================================================== rendering
  /** BITMON 8-DIRECTION WALK (user 2026-11-17 "ให้เดิน 8 ทิศ"): b001..b020 were drawn from 4 views, so while they move they
   *  are drawn from their own direction set (anim/<id>/<dir>_walk_N, the mirrors give the other 4) instead of the flipped
   *  side pose. The art already faces the right way, so such a frame is never flipped. Everything else draws as before. */
  bodyFrame(flip) {
    const plain = { id: `${this.hero.sprite}_${this.frame()}`, flip };
    if (this.hero.kitId !== 'bitmon' || !this.moving || this.dashing || this.poseT > 0 || (this.act && this.act.on)) return plain;
    const d = bitmonDirOf(Math.atan2(this.vy || 0, this.vx || 0));
    const id = bitmonWalkFrame(this.hero.sprite.slice(7), d, Math.floor(this.walk / 14));
    return assets.has(id) ? { id, flip: false, dir: true } : plain;
  }
  frame() {
    const a = this.act;
    if (this.poseT > 0) return this.poseF;
    if (this.whirl > 0 || this.bashing > 0) return 3;
    if (a.on) return a.fired ? 3 : 2;
    if (this.shotPose > 0) return 3;
    if (this.praying || this.reviving) return 2;
    // holding attack between swings: stay in the ready pose instead of flickering back to idle/run
    if (this.input && this.input.attack && this.attackCd < 0.12 && this.faceT > 0) return 2;
    if (this.dashing) return 1;
    if (this.rideLift > 0) return 0;   // V10 Ma Chao mounted
    if (this.moving) return Math.floor(this.walk / FRAME_PX) % 2;
    return 0;
  }

  /** Smooth-animation sample for the current state (src/core/anim.js), or null for scripted pose frames. */
  animSample() {
    if (this.poseT > 0 || this.whirl > 0 || this.bashing > 0) return null;
    const a = this.act, id = this.hero.sprite.slice(7);
    if (a.on) {
      const act = a.slot === 'basic' ? 'attack' : a.slot === 'skill' ? 'skill' : 'ult';
      return animFrame(id, act, a.t, { u: actionU(act, a) });
    }
    if (this.shotPose > 0) return animFrame(id, 'attack', 0, { u: ANIMS.attack.W + (1 - ANIMS.attack.W) * 0.45 });   // gunner: hold the shot pose
    if (this.praying || this.reviving || (this.input && this.input.attack && this.attackCd < 0.12 && this.faceT > 0)) {
      return animFrame(id, 'attack', 0, { u: ANIMS.attack.W * 0.92 });
    }
    if (this.dashing) return animFrame(id, 'dash', 0, { u: 1 - Math.max(0, this.dashT) / DASH.dur });
    if (this.rideLift > 0) return animFrame(id, 'idle', this.anim);   // V10 Ma Chao mounted: sits still on the horse
    if (this.moving) return animFrame(id, moveAction(id), this.walk / RUN_REF_SPEED, { noLean: true });
    return animFrame(id, 'idle', this.anim);
  }

  /** drawActor query (rig walk / idle for heroes with a cut-out rig, frames otherwise; src/core/rig.js). */
  actorQuery(F) {
    return { F, action: F.action, now: this.age, dist: this.walk, speed: Math.hypot(this.vx || 0, this.vy || 0),
      hurt: this.hurtT > 0 ? 1 - this.hurtT / 0.16 : null };
  }

  renderGround(ctx, world) {
    if (this.out) return;
    if (this._allyAim) drawAllyAimGround(ctx, this);   // ally skill: range ring
    const x = this.x, y = this.y + 2;
    ctx.save();
    if (this.downed) {
      const pulse = 0.5 + 0.5 * Math.sin(this.downedT * 4);
      ctx.globalAlpha *= 0.5 + 0.25 * pulse;
      ctx.lineWidth = 4; ctx.strokeStyle = '#c8d4ff';
      ctx.beginPath(); ctx.ellipse(x, y, 52, 20, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(160,175,230,0.16)'; ctx.fill();
      // revive progress arc
      if (this.reviveProgress > 0) {
        ctx.globalAlpha = 1; ctx.lineWidth = 6; ctx.strokeStyle = '#9dff8a';
        ctx.beginPath(); ctx.ellipse(x, y, 52, 20, 0, -Math.PI / 2, -Math.PI / 2 + TAU * this.reviveProgress); ctx.stroke();
      }
      ctx.restore();
      return;
    }
    if (world && world.arena && world.arena.sideView) { ctx.restore(); return; }   // BATTLE TEST (user 2026-10-28: "เอาฐานใต้ตัวละครออก"): no coloured base
    const col = this.color;
    const low = this.hp < this.maxHp * REVIVE.lowHpBubble;
    if (low) { const k = 0.5 + 0.5 * Math.sin(this.age * 9); ctx.fillStyle = rgba('#ff2a2a', 0.18 + 0.2 * k); ctx.beginPath(); ctx.ellipse(x, y, 48, 19, 0, 0, TAU); ctx.fill(); }
    // player-colored crescent (thick at the front, tapering to the sides)
    ctx.beginPath();
    ctx.ellipse(x, y, 42, 17, 0, -0.12, Math.PI + 0.12, false);
    ctx.ellipse(x, y - 5, 34, 11, 0, Math.PI + 0.32, -0.32, true);
    ctx.closePath();
    ctx.fillStyle = rgba(col, 0.92); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(shade(col, -0.55), 0.9); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y - 2, 39, 14, 0, 0.35, Math.PI - 0.35); ctx.lineWidth = 2; ctx.strokeStyle = rgba(shade(col, 0.55), 0.85); ctx.stroke();
    // aim notch on the rim
    const a = this.aimAngle, ax = x + Math.cos(a) * 50, ay = y + Math.sin(a) * 21;
    ctx.translate(ax, ay); ctx.rotate(Math.atan2(Math.sin(a) * 21, Math.cos(a) * 50));
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-3, -6); ctx.lineTo(-3, 6); ctx.closePath();
    ctx.fillStyle = rgba(shade(col, 0.4), 0.85); ctx.fill();
    ctx.restore();
  }

  /** Run a draw with this hero's own costume (this.skin) swapped into assets.skinMap (restored afterwards). */
  skinned(fn) {
    if (this.skin == null || this._skinOn) return fn();
    this._skinOn = true;
    try { return assets.withSkin(this.hero.sprite.slice(7), this.skin, fn); } finally { this._skinOn = false; }
  }
  render(ctx, world) {
    if (this.skin != null && !this._skinOn) { this.skinned(() => this.render(ctx, world)); return; }
    if (this.out) return;
    if (this._wyHide && this.vanishT > 0 && this.team && this.team !== 'player') return;   // stealth rule: an ENEMY hero hidden by a vanish ult is not drawn at all (user 2026-10-28: "ตอนหายตัวศัตรูยังเห็นอีก ต้องไม่เห็นตัว"); our own keep a faint ghost
    const h = this.height * (this.scaleK || 1), zoom = world.camera ? world.camera.zoom : 1;
    if (this.downed) { this.renderDowned(ctx, world); return; }
    const hop = this.hopOffset(), sk = 1 - Math.min(0.5, hop / 220);
    drawShadow(ctx, this.x, this.y, 30 * sk * (this.scaleK || 1), 11 * sk, 0.38);
    const a = this.act;
    let sx = 1, sy = 1, rot = 0, ox = 0, oy = 0, flip = this.facing < 0;
    let F = this.animSample();
    // BITMON: while it walks it is drawn from its OWN 8-direction art, so the rig animation is skipped then (the rig only
    // knows the side view, which is why it kept facing sideways in the Training Arena - user 2026-11-17).
    const BDIR = this.bodyFrame(flip);
    if (BDIR.dir) F = null;
    if (F) { if (this.moving && !a.on && !this.dashing) rot = this.lean; }
    else if (this.dashing) { sx = 1.14; sy = 0.9; rot = this.dashDir.x * 0.14; }
    else if (this.whirl > 0) { flip = Math.floor(this.age * 16) % 2 === 0; rot = Math.sin(this.age * 31) * 0.05; sy = 0.96; }
    else if (this.moving) {
      const ph = (this.walk / FRAME_PX) * Math.PI;
      oy = -Math.abs(Math.sin(ph)) * 7;
      sy = 1 + Math.cos(ph * 2) * 0.025; sx = 1 - Math.cos(ph * 2) * 0.02;
      rot = this.lean;
    } else {
      const b = Math.sin(this.age * 3.4);
      sy = 1 + b * 0.028; sx = 1 - b * 0.018;
    }
    if (this.praying) { oy -= 2 + Math.sin(this.age * 5) * 2; }
    if (a.on && !F) {
      if (!a.fired) { const k = Math.min(1, a.t / Math.max(0.01, a.wind)); sx *= 1 + 0.07 * k; sy *= 1 - 0.07 * k; ox -= this.facing * 3 * k; }
      else { const k = 1 - Math.min(1, (a.t - a.wind) / Math.max(0.01, a.hold)); sx *= 1 + 0.07 * k; sy *= 1 - 0.03 * k; ox += this.facing * 5 * k; }
    }
    if (this.landT > 0) { const k = this.landT / 0.12; sx *= 1 + 0.08 * k; sy *= 1 - 0.08 * k; }
    if (this.hurtT > 0) { const k = this.hurtT / 0.16; sx *= 1 + 0.08 * k; sy *= 1 - 0.06 * k; ox -= this.facing * 4 * k; if (F) rot -= this.facing * 0.07 * k; }
    if (this.fear) ox += Math.sin(this.age * 60) * 1.5;
    if (hop > 0) { oy -= hop; sy *= 1.04; sx *= 0.97; }
    if (this.rideLift > 0) { oy -= this.rideLift + (this.moving ? Math.abs(Math.sin(this.walk * 0.035)) * 4 : 0); rot *= 0.4; }   // V10 Ma Chao: on the war horse
    if (this.recoilT > 0) {
      const k = this.recoilT / 0.16, kk = k * k;
      ox -= this.facing * this.recoilPx * kk; rot -= this.facing * 0.06 * kk * Math.min(1.5, this.recoilPx / 8);
    }
    const st = statusTint(this, this.age);
    let tint = null, tintAlpha = 0.35;
    if (st) { tint = st.tint; tintAlpha = st.tintAlpha; }
    else if (this.rage.t > 0) { tint = '#ff2a10'; tintAlpha = (this.rage.tint || 0.08) + (this.rage.tint ? 0.09 : 0.05) * Math.sin(this.age * 9); }   // V7 Zhang Fei: rage.tint
    else if (this.fear) { tint = '#3a1a5a'; tintAlpha = 0.42; }
    else if (this.dread) { tint = '#5a2a8a'; tintAlpha = 0.16; }
    const RG = this.rideLift > 0 && this._rideGlow ? this._rideGlow : null, RH = RG ? (RG.cols || rideHues(RG.t)) : null;   // Lu Bu's Red Hare: RG.cols = fiery reds
    if (RG && !st) { tint = RH[0]; tintAlpha = (RG.tintA != null ? RG.tintA : 0.4) * RG.k; }   // Lu Bu: RG.tintA (lighter, keeps him readable)   // user: Ma Chao glows like his war horse
    const blink = this.invuln > 0 && !this.dashing && this.bashing <= 0 && Math.floor(this.age * 20) % 2 === 0 ? 0.55 : 1;
    const flash = this.flash > 0 ? Math.min(1, this.flash / 0.1) * 0.85 : 0;
    // V5 Rei's Vanish (abilities_v5.js sets vanishT): faded, shimmering silhouette
    const van = this.vanishT > 0 ? 0.26 + 0.08 * Math.sin(this.age * 11) : this._ghostUntil > (this.world ? this.world.time : 0) ? 0.45 + 0.08 * Math.sin(this.age * 6) : 1;   // C146 Yu She: Hidden Form = see-through (still targetable)
    if (F) drawActor(ctx, this._rigSt || (this._rigSt = {}), this.hero.sprite.slice(7), this.actorQuery(F), this.x + ox, this.y + oy, { h, sx, sy, rot, flip, alpha: blink * van, flash, tint, tintAlpha, zoom, ghosts: false, smearTint: this.hero.lightColor });
    else if (this._rigSt) this._rigSt.k = 0;
    const BF = F ? null : BDIR;
    if (!F) drawSprite(ctx, BF.id, this.x + ox, this.y + oy, { h, sx, sy, rot, flip: BF.flip, alpha: blink * van, flash, tint, tintAlpha, zoom });
    if (RG) {   // additive shimmer copy + soft aura in the second hue (same treatment as the horse)
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, this.x + ox, this.y + oy - h * 0.55, h * 0.75, RH[1], 0.28 * RG.k);
      const a = (RG.addA != null ? RG.addA : 0.16) * RG.k * (0.7 + 0.3 * Math.sin(RG.t * 9));
      if (F) drawActor(ctx, this._rigSt, this.hero.sprite.slice(7), this.actorQuery(F), this.x + ox, this.y + oy, { h, sx, sy, rot, flip, alpha: a, tint: RH[1], tintAlpha: 1, zoom, ghosts: false });
      else drawSprite(ctx, BF.id, this.x + ox, this.y + oy, { h, sx, sy, rot, flip: BF.flip, alpha: a, tint: RH[1], tintAlpha: 1, zoom });
      ctx.restore();
    }
    drawStatusFx(ctx, this, world, this.y - h);
  }

  renderDowned(ctx, world) {
    if (this.skin != null && !this._skinOn) { this.skinned(() => this.renderDowned(ctx, world)); return; }
    const h = this.height, zoom = world.camera ? world.camera.zoom : 1;
    drawShadow(ctx, this.x, this.y, 46, 12, 0.35);
    const F = animFrame(this.hero.sprite.slice(7), 'downed', this.downedT);
    // drawActor: rig v2 'downed' clip when the hero has one, else the frame fall (drawAnim)
    drawActor(ctx, this._rigSt || (this._rigSt = {}), this.hero.sprite.slice(7), { F, action: 'downed', now: this.age, t: this.downedT }, this.x, this.y, { h, flip: this.facing < 0, alpha: 0.95, zoom,
      flash: this.beingRevived > 0 ? 0.15 + 0.1 * Math.sin(this.age * 20) : 0 });
  }

  renderTop(ctx, world) {
    if (this.out) return;
    if (this.downed) {
      // ghostly spirit bobbing above the body
      const gy = this.y - 96 - Math.sin(this.downedT * 2.2) * 8 - Math.min(20, this.downedT * 10), gx = this.x + Math.sin(this.downedT * 1.3) * 6;
      ctx.save();
      ctx.globalAlpha *= 0.55 + 0.1 * Math.sin(this.downedT * 5);
      glow(ctx, gx, gy, 40, '#c8d4ff', 0.35);
      ctx.fillStyle = '#eef2ff';
      ctx.beginPath(); ctx.arc(gx, gy, 15, Math.PI, 0); ctx.lineTo(gx + 15, gy + 16);
      for (let i = 0; i < 4; i++) ctx.lineTo(gx + 15 - (i + 0.5) * 7.5, gy + (i % 2 ? 16 : 9) + Math.sin(this.downedT * 8 + i) * 2);
      ctx.lineTo(gx - 15, gy + 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a2440';
      ctx.beginPath(); ctx.arc(gx - 5, gy - 2, 2.4, 0, TAU); ctx.arc(gx + 5, gy - 2, 2.4, 0, TAU); ctx.fill();
      ctx.restore();
      return;
    }
    const h = this.height * (this.scaleK || 1), cx = this.x, cy = this.y - h * 0.5, t = this.age;
    glow(ctx, cx, this.y, 50, this.color, 0.2);
    if (this.zone && this.zone.any) this.renderZoneAuras(ctx, cx, cy, h, t);
    if (this.dread || this.fear) {
      const n = this.fear ? 5 : 3, sp = this.fear ? 3.2 : 2;
      if (this.fear) drawShadow(ctx, cx, cy, 70, 70, 0.3);
      ctx.save();
      for (let i = 0; i < n; i++) {
        const ang = t * sp + (i * TAU) / n, bob = Math.sin(t * 3 + i * 2) * h * 0.25;
        for (let j = 5; j >= 0; j--) {
          const aa = ang - j * 0.16, px = cx + Math.cos(aa) * 38, py = cy + Math.sin(aa) * 14 + bob - j * 2;
          const r = (5.5 - j * 0.8) * (this.fear ? 1.25 : 1);
          ctx.globalAlpha = (0.8 - j * 0.12) * (Math.sin(aa) > -0.2 ? 1 : 0.55);
          ctx.fillStyle = j === 0 ? '#e2c8ff' : j < 2 ? '#9a5cff' : '#3a1458';
          ctx.beginPath(); ctx.arc(px, py, Math.max(1, r), 0, TAU); ctx.fill();
        }
        const hx = cx + Math.cos(ang) * 38, hy = cy + Math.sin(ang) * 14 + bob;
        ctx.globalAlpha = 1; glow(ctx, hx, hy, 18, '#9a5cff', 0.5);
      }
      ctx.restore();
    }
    // buff auras: rally (aspd) = golden orbiting sparks, encore (dmg) = rising red chevrons
    if (this.buffs.aspd.t > 0) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ffe14d';
      for (let i = 0; i < 3; i++) { const ang = t * 4 + (i * TAU) / 3; const px = cx + Math.cos(ang) * 32, py = this.y - 8 + Math.sin(ang) * 11; starPath(ctx, px, py, 5, 0.4, 4, 0); ctx.fill(); }
      ctx.restore();
    }
    if (this.buffs.dmg.t > 0) {
      ctx.save(); ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = '#ff6a3a';
      for (let i = 0; i < 2; i++) {
        const ph = (t * 1.3 + i * 0.5) % 1, px = cx + (i ? 26 : -26), py = this.y - 20 - ph * h * 0.8;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.85;
        ctx.beginPath(); ctx.moveTo(px - 7, py + 5); ctx.lineTo(px, py - 3); ctx.lineTo(px + 7, py + 5); ctx.stroke();
      }
      ctx.restore();
    }
    // charge glow at the weapon during skill / ult wind-up
    const a = this.act;
    if (a.on && !a.fired && a.slot !== 'basic') {
      const m = handPos(this, this.aimAngle), k = a.t / Math.max(0.01, a.wind), F = this.hero.fx || {};
      glow(ctx, m.x, m.y - m.z, (a.slot === 'ult' ? 70 : 44) * (0.4 + 0.6 * k), F.main || this.color, 0.9);
      glow(ctx, m.x, m.y - m.z, 16 * (0.5 + k), '#ffffff', 0.9);
    }
    if (a.on && !a.fired && a.slot === this.hero.aimLaser) this.drawAimLaser(ctx, world, a);
    const T = this.hero.trait;
    if (T && T.id === 'steady_aim' && T.still && this.stillT >= T.still && !this.dashing && !this.praying && !this.reviving) {
      // Steady Aim armed: a gold glint on the barrel
      const mz = this.frame() >= 2 ? this.hero.muzzle : { x: 0.48, y: 0.58 }, pk = 0.6 + 0.4 * Math.sin(t * 7);
      const gx = this.x + this.facing * mz.x * h * 0.92, gy = this.y - mz.y * h;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, gx, gy, 20, '#ffd27a', 0.5 * pk);
      ctx.fillStyle = rgba('#fff4c0', 0.9 * pk);
      starPath(ctx, gx, gy, 9 + 4 * pk, 0.2, 4, t * 1.5); ctx.fill();
      ctx.restore();
    }
    if (this.readyT > 0) glow(ctx, cx, cy, 90 * (1.2 - this.readyT), '#5ff0ff', this.readyT);
  }

  /** V2.1 flag-zone buff auras: green leaves, blue ⟳ ring, red embers (ranged / magic heroes only). */
  renderZoneAuras(ctx, cx, cy, h, t) {
    const z = this.zone;
    ctx.save();
    if (z.green) {
      ctx.fillStyle = '#7dff8a';
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.55 + i / 3) % 1, px = cx + Math.sin(t * 2 + i * 2.3) * 30, py = this.y - 12 - ph * h * 0.9;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.85;
        ctx.save(); ctx.translate(px, py); ctx.rotate(Math.sin(t * 3 + i) * 0.8);
        ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
    if (z.blue) {
      // rotating cooldown ring with two arrow heads at the feet
      const r = 40, a0 = t * 2.4;
      ctx.globalAlpha = 0.75; ctx.strokeStyle = '#6cc8ff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let k = 0; k < 2; k++) {
        const s0 = a0 + k * Math.PI, s1 = s0 + 2.2;
        ctx.beginPath(); ctx.ellipse(cx, this.y - 4, r, r * 0.34, 0, s0, s1); ctx.stroke();
        const ex = cx + Math.cos(s1) * r, ey = this.y - 4 + Math.sin(s1) * r * 0.34;
        const tx = -Math.sin(s1), ty = Math.cos(s1) * 0.34, tl = Math.hypot(tx, ty) || 1;
        ctx.fillStyle = '#6cc8ff';
        ctx.beginPath(); ctx.moveTo(ex + (tx / tl) * 9, ey + (ty / tl) * 9); ctx.lineTo(ex - (ty / tl) * 6, ey + (tx / tl) * 6); ctx.lineTo(ex + (ty / tl) * 6, ey - (tx / tl) * 6); ctx.closePath(); ctx.fill();
      }
      ctx.lineCap = 'butt';
    }
    if (z.red && this.hero.attackType && this.hero.attackType !== 'melee') {
      ctx.globalAlpha = 1;
      glow(ctx, cx, cy, 56, '#ff4a3a', 0.16 + 0.06 * Math.sin(t * 6));
      ctx.fillStyle = '#ff7a4a';
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.9 + i / 4) % 1, px = cx + (hash1(i * 7 + Math.floor(t * 0.9 + i / 4)) - 0.5) * 60, py = this.y - 6 - ph * h;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
        ctx.beginPath(); ctx.moveTo(px, py - 6); ctx.lineTo(px + 3.5, py + 2); ctx.lineTo(px - 3.5, py + 2); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }

  /** Thin hero-colored aim laser while winding up a sniper shot (Heavy Shot); marks every monster on the line. */
  drawAimLaser(ctx, world, a) {
    const F = this.hero.fx || {}, col = F.main || this.color, ang = this.aimAngle, ca = Math.cos(ang), sa = Math.sin(ang);
    const sk = this.hero.stats && this.hero.stats[a.slot];
    const m = handPos(this, ang), x0 = m.x, y0 = m.y - m.z, L = (sk && sk.range) || 1200;
    const k = clamp(a.t / Math.max(0.01, a.wind), 0, 1), fl = 0.8 + 0.2 * Math.sin(this.age * 60);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(col, 0.16 * fl); ctx.lineWidth = 12 * (1 - k) + 3;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + ca * L, y0 + sa * L); ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.85 * fl); ctx.lineWidth = 1.4 + k * 1.4;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + ca * L, y0 + sa * L); ctx.stroke();
    glow(ctx, x0, y0, 16 + 22 * k, col, 0.9);
    ctx.restore();
    for (const e of world.enemies) {
      if (e.dead || e._killed || e.untargetable) continue;
      const u = (e.x - m.x) * ca + (e.y - m.y) * sa;
      if (u < 0 || u > L) continue;
      const px = m.x + ca * u, py = m.y + sa * u;
      if ((e.x - px) ** 2 + (e.y - py) ** 2 > (22 + (e.r || 16)) ** 2) continue;
      const ty = e.y - (e.height || 60) * 0.5, s = 10 + 6 * k;
      ctx.save(); ctx.globalAlpha *= 0.5 + 0.5 * k;
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x, ty, s + 8, this.age * 4, this.age * 4 + 1.3); ctx.stroke();
      ctx.beginPath(); ctx.arc(e.x, ty, s + 8, this.age * 4 + Math.PI, this.age * 4 + Math.PI + 1.3); ctx.stroke();
      diamond(ctx, e.x, ty, 5, col);
      ctx.restore();
    }
  }

  addLights(L) {
    if (this.out) return;
    if (this.downed) { L.add(this.x, this.y - 30, 120, { color: '#c0c8ff', intensity: 0.45, glow: 0.12 }); return; }
    L.add(this.x, this.y - 45, 210, { color: this.hero.lightColor || '#fff0d0', intensity: 0.62, glow: 0.18, soft: 0.75 });
  }

  /** V5.1 overhead tag anchor (world px) + its box relative to the anchor (overheadLift stacks overlapping boxes). */
  ohAnchor() {
    if (this.downed) return { x: this.x, y: this.y - 44 };
    return { x: this.x, y: this.y - this.height * (this.scaleK || 1) - 30 - this.hopOffset() };
  }
  ohBox() { return this.downed ? { l: -86, r: 72, t: -38, b: 8 } : { l: -72, r: 80, t: -15, b: 31 }; }

  renderOverhead(ctx, world) {
    if (this.out) return;
    const lift = overheadLift(this, world);
    ctx.save();
    if (lift > 0.5) { drawLeader(ctx, this, lift); ctx.translate(0, -lift); }
    if (this.downed) {
      const y = this.y - 44, k = this.reviveProgress;
      const pulse = k > 0 ? 1 : 0.88 + 0.12 * Math.sin(this.age * 6);
      const pr = input.promptAny ? input.promptAny('interact') : 'E';
      keyPrompt(ctx, pr, this.x - 26, y - 22, { size: 16 });
      text(ctx, tr('LIFT'), this.x + 16, y - 22, { size: 24 * pulse, color: k > 0 ? '#9dff8a' : '#ffffff', sw: 5 });
      playerTag(ctx, this.colorIdx, this.x - 62, y, { size: 16 });
      bar(ctx, this.x - 40, y - 6, 96, 12, k, { fill: '#9dff8a', skew: 5 });
      ctx.restore();
      return;
    }
    const top = this.y - this.height * (this.scaleK || 1) - 30 - this.hopOffset();
    const tagW = 44, bw = 92, x0 = this.x - (tagW + bw) / 2 + 6;
    const low = this.hp < this.maxHp * REVIVE.lowHpBubble;
    playerTag(ctx, this.colorIdx, x0 + tagW / 2 - 6, top, { size: 20 });
    bar(ctx, x0 + tagW - 4, top - 9, bw, 17, this.hp / this.maxHp, { fill: low && Math.sin(this.age * 12) > 0 ? '#ffffff' : this.color, skew: 7, ghostFrac: this.hpGhost / this.maxHp });
    bar(ctx, x0 + tagW - 2, top + 11, bw - 22, 6, this.sanity / 100, { fill: this.fear ? '#7a3aff' : this.dread ? '#a06bff' : '#ffd23f', skew: 3, borderW: 1.5, highlight: false });
    // ult pips (three dots, glowing when full)
    const full = this.energy >= COMBAT.ultMax;
    for (let i = 0; i < 3; i++) {
      const on = this.energy >= (i + 1) * 33.3, px = x0 + tagW + 6 + i * 13, py = top + 25;
      if (full) glow(ctx, px, py, 14, '#5ff0ff', 0.5 + 0.3 * Math.sin(this.age * 8));
      ctx.beginPath(); ctx.arc(px, py, 4.5, 0, TAU);
      ctx.fillStyle = on ? '#5ff0ff' : 'rgba(20,30,40,0.85)'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#06121a'; ctx.stroke();
    }
    ctx.restore();
    if (this._allyAim || this._allyAimFail) drawAllyAimTop(ctx, world, this);   // ally skill: the circle on the chosen ally
    // mouse reticle (keyboard + mouse player)
    if (this.aimMode === 'mouse' && !this.isBot) {
      const rx = this.cursorX, ry = this.cursorY, sp = this.age * 2;
      ctx.save();
      ctx.lineWidth = 3; ctx.strokeStyle = rgba(this.color, 0.9);
      ctx.beginPath(); ctx.arc(rx, ry, 18, sp, sp + 1.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(rx, ry, 18, sp + Math.PI, sp + Math.PI + 1.2); ctx.stroke();
      ctx.fillStyle = '#ffe9a0'; ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(rx, ry - 7); ctx.lineTo(rx + 6, ry); ctx.lineTo(rx, ry + 7); ctx.lineTo(rx - 6, ry); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------------ V5.1 overhead tag stacking
// Heroes, summons and spirits that stand close together would draw their tags / HP bars on top of each other. Once per
// rendered frame the boxes (unit.ohAnchor() + unit.ohBox()) are placed from the unit lowest on screen upward: a box that
// overlaps an already placed one is lifted just above it (max OH_LIFT.max px). The lift glides (no popping) and a thin
// leader line joins a lifted tag to its unit.
const OH_LIFT = { gap: 3, max: 230, ease: 14 };
function layoutOverheads(world) {
  const units = [];
  for (const p of world.players || []) if (p && !p.out && !p.dead && p.ohBox) units.push(p);
  for (const p of world.allies || []) if (p && !p.dead && p.ohBox) units.push(p);
  units.sort((a, b) => b.y - a.y || (a.slot || 0) - (b.slot || 0));
  const placed = [];
  for (const u of units) {
    const A = u.ohAnchor(), B = u.ohBox();
    const l = A.x + B.l, r = A.x + B.r, t = A.y + B.t, b = A.y + B.b;
    let lift = 0;
    for (let iter = 0; iter < 24; iter++) {
      let need = 0;
      for (const q of placed) if (l < q.r && r > q.l && t - lift < q.b && b - lift > q.t) need = Math.max(need, b - q.t + OH_LIFT.gap);
      if (need <= lift) break;
      lift = need;
      if (lift >= OH_LIFT.max) { lift = OH_LIFT.max; break; }
    }
    placed.push({ l, r, t: t - lift, b: b - lift });
    u._ohTarget = lift;
  }
}
/** Current (smoothed) lift of a unit's overhead tag in world px. */
export function overheadLift(u, world) {
  const n = ((world.players && world.players.length) || 0) + ((world.allies && world.allies.length) || 0);
  const stamp = world.time + ':' + n;
  if (world._ohStamp !== stamp) { world._ohStamp = stamp; layoutOverheads(world); }
  const target = u._ohTarget || 0, now = world.time || 0;
  if (u._ohLift == null || u._ohAt == null || now < u._ohAt) u._ohLift = target;
  else u._ohLift += (target - u._ohLift) * Math.min(1, (now - u._ohAt) * OH_LIFT.ease);
  u._ohAt = now;
  return u._ohLift;
}
/** Thin leader line from a lifted tag down to where it would sit (just above the unit's head). */
export function drawLeader(ctx, u, lift) {
  if (lift < 10) return;
  const A = u.ohAnchor(), B = u.ohBox(), x = A.x, y0 = A.y + B.b - lift, y1 = A.y + B.b - 6;
  ctx.save();
  ctx.lineWidth = 2; ctx.strokeStyle = rgba(u.color || '#ffffff', 0.55); ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(x, y1, 3, 0, TAU); ctx.fillStyle = rgba(u.color || '#ffffff', 0.8); ctx.fill();
  ctx.restore();
}

/** V4 OUT ghost (top layer): pale silhouette rising + fading, a wisp with a skull face above it. */
function spawnGhost(world, g) {
  const { x, y, h, sprite, flip, life, zoom } = g;
  return spawnEffect(world, { x, y: y + 2, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85, rise = easeOutCubic(k) * 150;
    ctx.save();
    ctx.globalAlpha *= 0.75 * a;
    drawSprite(ctx, sprite, x + Math.sin(e.t * 5) * 6, y - rise, { h, flip, tint: '#c8d4ff', tintAlpha: 0.85, zoom, sx: 1 - k * 0.2, sy: 1 + k * 0.15 });
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y - rise - h * 0.5, h * 0.9, '#9fb4ff', 0.4 * a);
    ctx.restore();
    const gx = x + Math.sin(e.t * 3) * 10, gy = y - h - 40 - rise * 1.3;
    ctx.save(); ctx.globalAlpha *= a;
    ctx.fillStyle = '#eef2ff';
    ctx.beginPath(); ctx.arc(gx, gy, 20, Math.PI, 0); ctx.lineTo(gx + 20, gy + 22);
    for (let i = 0; i < 4; i++) ctx.lineTo(gx + 20 - (i + 0.5) * 10, gy + (i % 2 ? 22 : 12) + Math.sin(e.t * 9 + i) * 3);
    ctx.lineTo(gx - 20, gy + 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a2440';
    ctx.beginPath(); ctx.arc(gx - 7, gy - 2, 4, 0, TAU); ctx.arc(gx + 7, gy - 2, 4, 0, TAU); ctx.fill();
    ctx.fillRect(gx - 5, gy + 7, 10, 3);
    ctx.restore();
  }, lights(e, L) { L.add(x, y - 60 - easeOutCubic(e.t / life) * 150, 200, { color: '#c8d4ff', intensity: 0.6 * (1 - e.t / life), glow: 0.3 }); } });
}
