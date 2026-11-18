// Monsters: the Enemy entity (scaling, state machine, steering, animation, death, rendering).
// Per-monster behaviors live in enemy_ai.js (AI table), bosses in bosses.js (+ bosses_kits.js / bosses_fx.js).
// NOTE: enemy.js may import bosses.js / enemy_ai.js, never the reverse (avoids circular `class extends`).
//
// Attack contract (used by enemy_ai.js and the boss kits):
//   e.startAction({ windup, tel?, tels?, pose=2, light?, windupTick?(w,e,dt,k), strike?(w,e), active=0.15,
//                   during?(w,e,dt,k) -> true when done, end?(w,e), recover=0.35, cancel?(w,e) })
//   windup (pose 2, telegraph filling) -> strike (pose 3, `strike` once, `during` every step) -> recover (pose 3 -> 0).
//   Stun/freeze interrupts normal monsters (telegraphs cancelled); bosses are never interrupted.
import { Entity, statusTint, drawStatusFx } from './entity.js';
import { ALL_ENEMIES, ENEMY_TUNING as TUNE } from '../data/enemies.js';
import { ACT_MULT, DIFFICULTY, MAX_PARTY, bossHpMul, ENEMY_SCALE } from '../data/config.js';
import { rng, clamp, easeOutBack } from '../core/math.js';
import { drawSprite, drawShadow, glow, arrowMarker, bar, rgba } from '../core/render.js';
import { assets } from '../core/assets.js';
import { AI } from './enemy_ai.js';
import { AI_V2 } from './enemy_ai_v2.js';
import { AI_V3, STONE } from './enemy_ai_v3.js';
import { AI_FISH, fishUseTable } from './enemy_fish.js';
import { isNight, installWeather, MUD, CRYSTAL, FEATHERS } from './enemy_v2_fx.js';
import { setupBoss, updateBoss, bossDie, bossDeathTick, renderBossGround, renderBossTop, bossLights, bossPose, bossRoaring, bossRigOn, renderBossRig } from './bosses.js';

Object.assign(AI, AI_V2, AI_V3, AI_FISH); fishUseTable(AI);      // V2 (snow / desert / volcano) + V3 (mire / sky / crystal) monsters share the AI table

const TAU = Math.PI * 2;
const EMERGE = 0.45;           // spawn emerge time (invulnerable)
const HIT_SQUASH = 0.16;
const BAR_SHOW = 2.6;          // seconds a normal monster's HP bar stays after a hit

export class Enemy extends Entity {
  constructor(world, def, x, y, opts = {}) {
    super({ kind: 'enemy', x, y, r: def.r || 22, team: 'enemy', height: def.height || 100, mass: def.mass || 1,
      knockResist: def.knockResist || 0, ccResist: def.ccResist || 0 });
    this.world = world;
    this.def = def; this.type = def.id; this.name = def.name; this.ai = def.ai;
    this.boss = !!def.boss;
    this.elite = !this.boss && !!(opts.elite || def.elite);
    this.promoted = this.elite && !def.elite;           // a normal monster made elite: bigger & tougher
    // ---- scaling: difficulty x act (monsters) / player count (bosses) x curses (mods.enemyStat)
    const run = world.run;
    const act = run ? clamp(run.act | 0, 0, 2) : 0;
    const diff = (run && DIFFICULTY[run.difficulty]) || DIFFICULTY.normal;
    const nP = clamp(world.players.length || (run && run.players ? run.players.length : 1), 1, MAX_PARTY);
    let hp = def.hp * diff.hp * (this.boss ? bossHpMul(nP) : ACT_MULT.hp[act]);
    if (this.promoted) hp *= 3.5;
    if (opts.hpMul) hp *= opts.hpMul;
    hp *= this.boss ? TUNE.bossHp : this.elite ? TUNE.eliteHp : TUNE.monsterHp;
    hp = world.mods.enemyStat(this, 'hp', hp);
    if (!opts.noScale) hp *= ENEMY_SCALE;   // real hero numbers (data/config.js ENEMY_SCALE)
    this.hp = this.maxHp = Math.max(1, Math.round(hp));
    const dm = diff.dmg * (this.boss ? 1 : ACT_MULT.dmg[act]) * (this.promoted ? 1.25 : 1) * TUNE.dmg;
    this.dmgMul = world.mods.enemyStat(this, 'damage', dm);
    if (opts.dmgMul) this.dmgMul *= opts.dmgMul;   // Chapter 1 stage power (game/march.js spawnWave)
    this.baseSpeed = world.mods.enemyStat(this, 'speed', def.speed || 0) * (this.boss || def.static ? 1 : rng.range(0.92, 1.08));
    this.speed = this.baseSpeed;
    this.atkSpeed = Math.max(0.2, world.mods.enemyStat(this, 'attackSpeed', 1));
    // ---- visuals
    this.drawH = (def.height || 100) * (this.promoted ? 1.45 : 1);
    this.spriteH = def.spriteH ? def.spriteH * (this.promoted ? 1.45 : 1) : this.drawH;   // sprite scale (frame 0) if it differs
    if (this.promoted) {
      this.r = Math.round(this.r * 1.4); this.mass = Math.max(this.mass, 4);
      this.knockResist = Math.max(this.knockResist, 0.6); this.ccResist = Math.max(this.ccResist, 0.3);
    }
    this.flying = !!def.flying;
    this.hover = def.hover || 0;
    this.height = this.drawH + (this.flying ? this.hover : 0);
    this.sprite = def.sprite || 'enemies/' + def.id;
    this.frames = def.static ? [this.sprite, this.sprite, this.sprite, this.sprite] : [0, 1, 2, 3].map((i) => this.sprite + '_' + i);
    if (def.boss && !def.static && assets.has(this.sprite + '_5')) this.frames.push(this.sprite + '_4', this.sprite + '_5');   // extra boss poses (roar / charge)
    this.walkFrames = def.walk ? Array.from({ length: def.walk }, (_, i) => (def.walkPrefix || this.sprite + '_walk_') + i) : null;   // walkPrefix: hero-art foes use anim/<hero>/walk_N (data/enemies_ch1.js)   // Milo-rule walk (MARCH foes, assets/src/march/make_walks_foes.py)
    this.lightColor = def.glow || null; this.lightR = (def.glowR || 120) * (this.promoted ? 1.3 : 1);
    // ---- state
    this.state = 'spawn'; this.stateT = EMERGE; this.windTotal = 1; this.invulnerable = true;
    this.action = null; this.tel = null; this.tels = null;
    this.target = null; this.retarget = 0;
    this.cd = rng.range(0.5, 1.3); this.cd2 = rng.range(1.5, 3.5); this.cd3 = rng.range(2.5, 5);
    this.anim = rng.next() * 10; this.moving = false; this.aimAngle = 0; this.wasMoving = false;
    this.wob = rng.range(0, TAU); this.flank = rng.range(-0.8, 0.8); this.strafeDir = rng.chance(0.5) ? 1 : -1;
    this.hitT = 0; this._lastHp = this.hp; this.barT = 0;
    this.dying = 0; this.dieDur = 0.5; this._dieCalled = false;
    this.alpha = 1; this.sxMul = 1; this.syMul = 1; this.charge = null; this.chargeK = 0;
    this.z = 0; this.recoverT = 0; this.recoverDur = 0.35;
    this._sepX = 0; this._sepY = 0;
    this.mem = {};                                     // per-AI scratch
    this.bones = null;
    if (def.static) this.solid = true;
    if (!world._wxV3) installWeather(world);             // V3 biome weather (mist / clouds / sparkles), once per room
    if (this.boss) setupBoss(world, this);
    else { const ai = AI[def.ai]; if (ai && ai.setup) ai.setup(world, this); }
  }

  // ================================================================== stats & queries
  dmg(base) { return Math.max(1, Math.round((base != null ? base : (this.def.dmg || 8)) * this.dmgMul)); }
  /**
   * Shadow wisps (and ice wraiths at night) take x2 damage inside a captured flag's light; bosses may have a temporary
   * damage shield; mummies take extra fire damage; V2 AIs may add frontal armor / shields (AI[ai].incoming).
   */
  modifyIncoming(dmg, opts, world, source) {
    const w = world || this.world, def = this.def;
    let d = dmg;
    if (def.lightVuln && w && (!def.lightVulnNight || isNight(w)) && w.lightAt(this.x, this.y) > 0.3) { this.burnLight = 0.25; d *= def.lightVuln; }
    else if (this.dmgShield) d *= this.dmgShield;
    if (def.fireVuln && opts && opts.kind === 'fire') d *= def.fireVuln;
    const ai = !this.boss && AI[def.ai];
    if (ai && ai.incoming) d = ai.incoming(this, d, opts || {}, w, source);
    return d;
  }
  get alive() { return !this.dead && !this._killed; }
  get acting() { return !!this.action; }
  /** Chest height (world y) for visuals. */
  chestY() { return this.y - (this.flying ? this.hover : 0) - this.z - this.drawH * 0.5; }
  distTo(t) { return Math.hypot(t.x - this.x, t.y - this.y); }
  angleTo(t) { return Math.atan2(t.y - this.y, t.x - this.x); }
  faceTo(t) { if (t && Math.abs(t.x - this.x) > 6) this.facing = t.x > this.x ? 1 : -1; }
  faceAngle(a) { const c = Math.cos(a); if (Math.abs(c) > 0.15) this.facing = c > 0 ? 1 : -1; }
  face(t) { this.faceTo(t); }   // foundation alias

  pickTarget(world) {
    if (this.duelFoe) return this.duelFoe.downed || this.duelFoe.dead ? null : this.duelFoe;   // MARCH duel (game/march.js): one opponent
    const tb = this.taunt;
    if (tb && tb.t > 0 && tb.by && !tb.by.downed && !tb.by.dead) return tb.by;
    const cur = this.target;
    if (cur && !cur.downed && !cur.dead && !(cur.vanishT > 0) && this.retarget > 0) return cur;
    this.retarget = rng.range(1.0, 1.8);
    let best = null, bd = Infinity;
    for (const p of world.players) {
      if (p.dead || p.downed || p.vanishT > 0) continue;   // V5 Rei's Vanish: monsters lose track of him
      let d = (p.x - this.x) * (p.x - this.x) + (p.y - this.y) * (p.y - this.y);
      if (p === cur) d *= 0.7;                       // stickiness: don't flip-flop between heroes
      if (d < bd) { bd = d; best = p; }
    }
    // V2.1 spirit allies are fair game too (a little less attractive than the party)
    for (const p of world.allies || []) {
      if (p.dead || p.vanishT > 0) continue;
      let d = ((p.x - this.x) * (p.x - this.x) + (p.y - this.y) * (p.y - this.y)) * 1.3;
      if (p === cur) d *= 0.7;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // ================================================================== update
  update(dt, world) {
    this.age += dt;
    if (this.hp < this._lastHp) {
      this.hitT = HIT_SQUASH; this.barT = BAR_SHOW;
      if (this.age - (this.flashAt || -9) > 0.24) this.flashAt = this.age;   // bosses: rate-limited flash pulses
    }
    this._lastHp = this.hp;
    if (this.hitT > 0) this.hitT -= dt;
    if (this.barT > 0) this.barT -= dt;
    if (this.burnLight > 0) {
      this.burnLight -= dt;
      if (Math.random() < dt * 20) world.particles.emit('holy', this.x + rng.range(-12, 12), this.chestY(), { n: 1, speed: 0.4 });
    }
    if (this._killed) { this.updateDeath(dt, world); return; }
    this.anim += dt * (this.moving ? Math.max(0.6, this.speedMul()) : 1);
    if (this.state === 'spawn') {
      this.stateT -= dt;
      if (!this.noSpawnFx && Math.random() < dt * 14) world.particles.emit('shadow', this.x + rng.range(-20, 20), this.y - 10, { n: 1 });
      if (this.stateT <= 0) { this.state = 'chase'; this.invulnerable = false; }
      return;
    }
    if (this.taunt && this.taunt.t > 0) this.taunt.t -= dt;
    this.retarget -= dt;
    this.target = this.pickTarget(world);
    const as = dt * this.atkSpeed;
    this.cd -= as; this.cd2 -= as; this.cd3 -= as;
    if (this._silenceUntil > world.time) { this.cd2 = Math.max(this.cd2, 0.3); this.cd3 = Math.max(this.cd3, 0.3); }   // C089 Zhang Liang SILENCE: no special moves
    this.wasMoving = this.moving;
    this.moving = false;
    const sm = this.speedMul();
    if (this.boss) { updateBoss(world, this, dt, sm); return; }
    if (this.stunned) { this.interrupt(world); return; }
    // V10 Ma Chao's lion roar: terrified -> drop the attack and flee from the roar, no attacks until it wears off
    if (this._terrorUntil > world.time) {
      this.interrupt(world);
      const f = this._terrorFrom || this.target || this;
      let dx = this.x - f.x, dy = this.y - f.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      if (l < 1) { dx = this.facing ? -this.facing : 1; dy = 0; }
      this.steerTo(world, this.x + dx * 240, this.y + dy * 240, this.speed * sm * 1.1, dt);
      this.moving = this.speed > 0;
      return;
    }
    // C061 Dong Zhuo: Golden Bait - LURED foes run to the coin pile (_lureX/_lureY), stand there grabbing gold, no attacks
    if (this._lureUntil > world.time) {
      this.interrupt(world);
      const d = Math.hypot(this._lureX - this.x, this._lureY - this.y);
      if (d > 14) { this.steerTo(world, this._lureX, this._lureY, this.speed * sm * 1.15, dt); this.moving = this.speed > 0; }
      else { this.vx = this.vy = 0; this.moving = false; }
      return;
    }
    if (this.action) { this.runAction(dt, world, sm); return; }
    const t = this.target;
    const ai = AI[this.def.ai] || AI.chaser;
    if (!t) { if (ai.idle) ai.idle(world, this, dt, sm); else this.wander(world, dt, sm); return; }
    ai.think(world, this, dt, t, sm);
  }

  // ================================================================== actions (telegraphed attacks)
  startAction(o) {
    this.action = o;
    this.state = 'windup';
    this.stateT = this.windTotal = Math.max(0.01, o.windup || 0.4);
    this.tel = o.tel || null;
    if (o.tel) this.trackTel(o.tel);
    if (o.tels) for (const t of o.tels) this.trackTel(t);
    this.charge = o.light || null; this.chargeK = 0;
    return o;
  }
  runAction(dt, world, sm) {
    const o = this.action;
    this.stateT -= dt;
    if (this.state === 'windup') {
      const k = clamp(1 - this.stateT / this.windTotal, 0, 1);
      this.chargeK = k;
      if (o.windupTick) o.windupTick(world, this, dt, k);
      if (this.action !== o || this._killed) return;
      if (this.stateT > 0) return;
      this.tel = null;
      this.state = 'strike';
      this.stateT = this.strikeDur = o.active != null ? o.active : 0.15;
      this.charge = null;
      if (o.strike) o.strike(world, this);
      return;
    }
    if (this.state === 'strike') {
      let done = this.stateT <= 0;
      if (o.during && o.during(world, this, dt, clamp(1 - this.stateT / Math.max(0.01, this.strikeDur), 0, 1)) === true) done = true;
      if (this.action !== o || this._killed || !done) return;
      if (o.end) o.end(world, this);
      if (this.action !== o || this._killed) return;   // `end` may chain the next action (combos)
      this.state = 'recover';
      this.stateT = this.recoverDur = o.recover != null ? o.recover : 0.35;
      return;
    }
    if (this.state === 'recover' && this.stateT <= 0) this.endAction();
  }
  endAction() {
    this.action = null; this.state = 'chase'; this.tel = null;
    this.sxMul = this.syMul = 1; this.charge = null; this.alpha = 1; this.z = 0; this.untargetable = false;
  }
  /** Cancel the current attack (stun, death, phase change). */
  interrupt(world) {
    const o = this.action;
    if (o) {
      if (o.tel) o.tel.cancel();
      if (o.tels) for (const t of o.tels) t.cancel();
      if (o.cancel) o.cancel(world, this);
      this.endAction();
    }
    this.moving = false;
  }
  /** Remember a telegraph so it is cancelled if this enemy dies. */
  trackTel(t) {
    if (!t) return t;
    const L = this.tels || (this.tels = []);
    if (L.length > 12) { let j = 0; for (const x of L) if (!x.done) L[j++] = x; L.length = j; }
    L.push(t);
    return t;
  }
  cancelTels() {
    if (this.tels) for (const t of this.tels) if (!t.done) t.cancel();
    this.tels = null;
  }
  cancelTel() { this.cancelTels(); }   // foundation alias

  // ================================================================== movement
  /** Separation from nearby monsters (crowds spread out instead of stacking). Result in _sepX/_sepY. */
  separate(world) {
    let sx = 0, sy = 0;
    const list = world.enemies, R = this.r + (this.flying ? 20 : 30);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o === this || o._killed || o.dead || o.flying !== this.flying) continue;
      const dx = this.x - o.x, dy = this.y - o.y, rr = R + o.r;
      if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2);
      if (d < 0.01) { sx += Math.cos(this.wob); sy += Math.sin(this.wob); continue; }
      const k = (1 - d / rr) * (o.boss ? 2 : 1);
      sx += (dx / d) * k; sy += (dy / d) * k;
    }
    this._sepX = sx; this._sepY = sy;
  }
  /** Steer toward (tx,ty) with separation + obstacle avoidance. Returns the distance to the point. */
  steerTo(world, tx, ty, speed, dt, stop = 0) {
    const dx0 = tx - this.x, dy0 = ty - this.y, d = Math.hypot(dx0, dy0);
    this.separate(world);
    if (d <= stop + 0.5 || speed <= 0) {
      // idle in place but keep personal space
      const s = Math.hypot(this._sepX, this._sepY);
      if (s > 0.05) { const k = Math.min(1, s) * 70 * dt; this.x += (this._sepX / s) * k; this.y += (this._sepY / s) * k; }
      return d;
    }
    let dx = dx0 / d, dy = dy0 / d;
    dx += this._sepX * 1.5; dy += this._sepY * 1.5;
    if (!this.flying) {
      const obs = world.arena.obstacles;
      for (let i = 0; i < obs.length; i++) {
        const o = obs[i];
        const ox = o.x - this.x, oy = o.y - this.y, lim = o.r + this.r + 70;
        if (ox > lim || ox < -lim || oy > lim || oy < -lim) continue;
        const od = Math.hypot(ox, oy);
        if (od > lim || od < 1) continue;
        if ((ox * dx + oy * dy) / od < 0.15) continue;             // not heading into it
        let tx2 = -oy / od, ty2 = ox / od;                            // tangent, pick the side we're already going
        if (tx2 * dx + ty2 * dy < 0) { tx2 = -tx2; ty2 = -ty2; }
        const w = (1 - od / lim) * 2.2;
        dx += tx2 * w; dy += ty2 * w;
      }
    }
    const l = Math.hypot(dx, dy) || 1;
    const step = Math.min(speed * dt, Math.max(0, d - stop));
    this.x += (dx / l) * step; this.y += (dy / l) * step;
    if (Math.abs(dx0) > 8) this.facing = dx0 > 0 ? 1 : -1;
    this.moving = step > 0.15;
    return d;
  }
  /** Foundation-compatible move helper. */
  moveToward(tx, ty, speed, dt, stopDist = 0) { return this.steerTo(this.world, tx, ty, speed, dt, stopDist); }
  /** Slow idle drift (no heroes alive). */
  wander(world, dt, sm) {
    const a = this.wob + this.age * 0.5;
    this.steerTo(world, this.x + Math.cos(a) * 60, this.y + Math.sin(a * 1.3) * 40, this.speed * 0.25 * sm, dt);
  }

  // ================================================================== death
  /** Called by combat when HP hits 0 (or by World.finish on room win). */
  die(world, killer) {
    if (this._dieCalled) return;
    this._dieCalled = true;
    this._killed = true; this.hp = Math.min(this.hp, 0);
    const wasActing = this.action;
    this.interrupt(world);
    this.cancelTels();
    this.invulnerable = false; this.untargetable = false; this.solid = false; this.alpha = 1;
    if (this.boss) { bossDie(world, this, killer); return; }
    const def = this.def, style = this.exploded ? 'blast' : (def.death || 'goo');
    const cx = this.x, cy = this.chestY();
    const g = world.game, pan = g ? g.audio.panFor(this.x, world.camera.x) : 0;
    const big = this.elite ? 2 : 1;
    this.dieDur = this.dying = 0.8;   // the step-back death (render) needs a little longer than the old 0.5 s squash
    switch (style) {
      case 'bones':
        world.particles.burst('debris', cx, cy, 8 * big, { colors: ['#efe6cf', '#d8cdb0', '#b8ad92'], r: 14 });
        world.particles.burst('dust', this.x, this.y - 6, 5, { r: 18 });
        this.bones = { rise: false, t: 0, seed: rng.next() * 100, flip: this.facing };
        if (!this.reassembled && !world.over && rng.chance(def.reassembleChance || 0)) {
          this.bones.rise = true; this.dieDur = this.dying = def.reassembleTime || 2.5;
        } else { this.dieDur = this.dying = 1.6; }
        if (g) g.audio.sfx('hit', { vol: 0.5, pitch: 0.6, pan });
        break;
      case 'smoke':
        world.particles.burst('shadow', cx, cy, 10 * big, { r: this.r * 0.8 });
        world.particles.burst('magic', cx, cy, 6 * big, { color: def.blood || '#7b4dff' });
        break;
      case 'spores':
        world.particles.burst('smoke', cx, cy, 6, { colors: ['#e9d9b0', '#c8b890', '#f2e6c8'], r: 14 });
        world.particles.burst('blood_goo', cx, cy, 8, { color: def.blood });
        break;
      case 'shards':
        world.particles.burst('ice', cx, cy, 16, { colors: ['#e6d2ff', '#b98cff', '#8a5cff'], speed: 1.3 });
        world.particles.burst('magic', cx, cy, 10, {});
        world.fx.light(this.x, cy, 260, '#a070ff', 0.4, 1);
        if (g) g.audio.sfx('ice', { vol: 0.7, pitch: 0.7, pan });
        break;
      case 'blast':
        this.dieDur = this.dying = 0.12;
        break;
      case 'frost':
        world.particles.burst('ice', cx, cy, 12 * big, { r: this.r * 0.6 });
        world.particles.burst('frost', cx, cy, 6 * big, { r: this.r });
        world.particles.burst('smoke', cx, cy, 4 * big, { colors: ['#f4fbff', '#dceaf6', '#c8dced'], r: this.r * 0.6 });
        if (g) g.audio.sfx('ice', { vol: 0.45, pitch: rng.range(1.1, 1.4), pan });
        break;
      case 'sand':
        world.particles.burst('dust', cx, cy, 10 * big, { colors: ['#e0c48a', '#c9a46a', '#f0dcae'], r: this.r });
        world.particles.burst('debris', cx, cy, 6 * big, { colors: ['#c9a46a', '#a8844e', '#e8d0a0'], r: 14 });
        break;
      case 'ember':
        world.particles.burst('fire', cx, cy, 8 * big, { r: this.r * 0.5 });
        world.particles.burst('ember', cx, cy, 10 * big, { r: this.r });
        world.particles.burst('smoke', cx, cy, 3 * big, { r: this.r * 0.5 });
        break;
      case 'lava':
        world.particles.burst('blood_goo', cx, cy, 12 * big, { color: def.blood || '#ff6a1a' });
        world.particles.burst('ember', cx, cy, 8 * big, { r: this.r });
        world.particles.burst('fire', cx, cy, 4 * big, { r: this.r * 0.4 });
        break;
      case 'mud':
        world.particles.burst('blood_goo', cx, cy, 10 * big, { color: '#4a3a1e' });
        world.particles.burst('dust', cx, cy, 8 * big, { colors: MUD, r: this.r });
        world.particles.burst('blood_goo', cx, cy, 4 * big, { color: def.blood || '#5a6a3a' });
        if (g) g.audio.sfx('hit', { vol: 0.4, pitch: 0.5, pan });
        break;
      case 'feathers':
        world.particles.burst('confetti', cx, cy, 10 * big, { colors: FEATHERS, rain: true, size: 0.9 });
        world.particles.burst('dust', cx, cy, 4 * big, { colors: ['#f0e8d8', '#d8ccb8'], r: this.r * 0.6 });
        world.particles.burst('blood_goo', cx, cy, 4 * big, { color: def.blood || '#c8a878' });
        break;
      case 'storm':
        world.particles.burst('spark', cx, cy, 14 * big, { colors: ['#ffffff', '#9fe0ff', '#fff6b0'] });
        world.particles.burst('frost', cx, cy, 5 * big, { colors: ['#bfe8ff', '#ffffff'], r: this.r });
        world.fx.lightning(cx, cy, cx + rng.range(-60, 60), cy - 160, '#bfe8ff', 0.2);
        world.fx.light(this.x, cy, 240, '#9fe0ff', 0.3, 0.9);
        if (g) g.audio.sfx('thunder', { vol: 0.3, pitch: 1.8, pan });
        break;
      case 'stone':
        world.particles.burst('debris', cx, cy, 14 * big, { colors: STONE, r: 18 });
        world.particles.burst('dust', cx, cy, 8 * big, { colors: ['#c8c4d4', '#9a96a8'], r: this.r });
        if (g) g.audio.sfx('hit_heavy', { vol: 0.5, pitch: 0.55, pan });
        break;
      case 'crystal':
        world.particles.burst('ice', cx, cy, 14 * big, { colors: CRYSTAL, speed: 1.2 });
        world.particles.burst('magic', cx, cy, 8 * big, { colors: CRYSTAL });
        world.fx.light(this.x, cy, 220, '#c070ff', 0.35, 0.9);
        if (g) g.audio.sfx('ice', { vol: 0.55, pitch: 0.8, pan });
        break;
      case 'rock':
        world.particles.burst('debris', cx, cy, 12 * big, { colors: ['#2a2230', '#3e3448', '#ff6a2a'], r: 16 });
        world.particles.burst('spark', cx, cy, 8 * big, {});
        world.particles.burst('ember', cx, cy, 5 * big, { r: this.r * 0.6 });
        if (g) g.audio.sfx('hit_heavy', { vol: 0.4, pitch: 0.7, pan });
        break;
      default: // goo
        world.particles.burst('blood_goo', cx, cy, 10 * big, { color: def.blood || '#6aa832' });
        world.particles.burst('smoke', cx, cy, 4 * big, { r: this.r * 0.6 });
    }
    if (style !== 'bones' && style !== 'blast') world.fx.decal(this.x, this.y, this.r * 1.2, rgba(def.blood || '#3a2030', 0.28), 3.5);
    if (this.elite) {
      world.shake(9, 0.35); world.hitstop(0.06);
      world.fx.burst(cx, cy, 120, '#ff5a4a');
      world.particles.burst('spark', cx, cy, 18, {});
    }
    if (g && style !== 'bones') g.audio.sfx('enemy_die', { vol: this.elite ? 0.9 : 0.55, pitch: this.elite ? 0.7 : rng.range(0.9, 1.15), pan });
    if (wasActing && this.def.ai === 'bomber') this.sxMul = 1;
    const ai = AI[def.ai];
    if (ai && ai.onDie) ai.onDie(world, this, killer);
  }
  updateDeath(dt, world) {
    this.dying -= dt;
    if (this.boss) { bossDeathTick(world, this, dt); if (this.dying <= 0) this.dead = true; return; }
    const b = this.bones;
    if (b) {
      b.t += dt;
      if (b.rise) {
        if (world.over) { b.rise = false; this.dieDur = this.dying = Math.min(this.dying, 0.8); }
        else {
          if (this.dying < 0.9 && Math.random() < dt * 16) world.particles.emit('magic', this.x + rng.range(-24, 24), this.y - 8, { n: 1, color: '#b07aff' });
          if (this.dying <= 0) { this.reassemble(world); return; }
        }
      }
    }
    if (this.dying <= 0) this.dead = true;
  }
  /** Skeleton gets back up (once). */
  reassemble(world) {
    this.bones = null; this._killed = false; this._dieCalled = false; this.reassembled = true;
    this.hp = Math.max(1, Math.round(this.maxHp * 0.6)); this._lastHp = this.hp;
    const s = this.status; s.stun = 0; s.freeze = 0; s.chill = 0; s.burn.t = 0; s.slow.t = 0;
    this.solid = true; this.state = 'spawn'; this.stateT = EMERGE; this.invulnerable = true;
    this.cd = 0.8; this.flash = 0.25;
    world.particles.burst('magic', this.x, this.y - 40, 14, { color: '#c08aff' });
    world.particles.burst('dust', this.x, this.y - 6, 6, { r: 20 });
    world.fx.number(this.x, this.y - this.drawH - 10, 0, { text: 'RISE!', color: '#d0a0ff' });
    if (world.game) world.game.audio.sfx('curse', { vol: 0.35, pitch: 1.6, pan: world.game.audio.panFor(this.x, world.camera.x) });
  }

  // ================================================================== rendering
  frame() {
    if (this.boss) { const p = bossPose(this); if (p != null) return p; }
    else { const ai = AI[this.def.ai]; if (ai && ai.pose) { const p = ai.pose(this); if (p != null) return p; } }
    switch (this.state) {
      case 'windup': return this.action && this.action.pose != null ? this.action.pose : 2;
      case 'strike': return this.action && this.action.strikePose != null ? this.action.strikePose : 3;
      case 'recover': return this.recoverDur - this.stateT < 0.22 ? 3 : 0;
      default: break;
    }
    if (this.def.static) return 0;
    if (this.flying) return Math.floor(this.anim * 9) % 2;         // wing flaps / wisp ripple
    if (this.moving || this.wasMoving) return Math.floor(this.anim * (this.boss ? 4 : 7)) % 2;
    return 0;
  }
  render(ctx, world) {
    if (this.bones) { this.renderBones(ctx, world); if (this.bones.t > 0.3) return; }
    const def = this.def;
    const hook = !this.boss && AI[def.ai];
    if (hook && hook.render && hook.render(ctx, world, this)) return;   // e.g. a burrowed sand worm
    let alpha = this.alpha, sx = this.sxMul, sy = this.syMul, rot = 0, scale = 1, ox = 0, oy = 0;
    if (this.bones) {                                                 // collapse into the bone pile
      const q = this.bones.t / 0.3;
      drawSprite(ctx, this.frames[3], this.x, this.y, { h: this.drawH, sx: 1 + 0.3 * q, sy: 1 - 0.65 * q, alpha: 1 - q, flip: this.facing < 0, flash: 0.8 * (1 - q), zoom: world.camera.zoom });
      return;
    }
    // bosses with the auto-rig (src/core/bossrig.js) get breathing / walk / wind-up / strike / roar / hit motion from the
    // mesh pose instead of these whole-sprite tricks (kit-driven sxMul / syMul, spawn and death fades still apply)
    const rigged = this.boss && bossRigOn(this);
    if (!rigged) {
      const br = Math.sin(this.age * 3.2 + this.wob);
      sy *= 1 + br * 0.02; sx *= 1 - br * 0.012;                     // breathing
      // the old whole-sprite hop + tilt is only for foes WITHOUT a drawn walk (user 2026-10-29: "ทำไมตัวบอทมันต้องเดินมากระเด้งๆทุกที ทั้งที่มี
      // อนิเมชั่นเดิน ... มันหน้าเกลียดมาก"): a 7-frame walk already steps by itself
      if ((this.moving || this.wasMoving) && !this.flying && !def.static && !this.walkFrames) {
        const ph = this.anim * (this.boss ? 4 : 7) * Math.PI;
        oy -= Math.abs(Math.sin(ph)) * (this.boss ? 7 : 4.5);         // walk bounce
        rot += Math.sin(ph) * (this.boss ? 0.03 : 0.05);
      }
      if (this.state === 'windup') {
        const k = this.chargeK;
        ox += Math.sin(world.time * 55) * (this.boss ? 2.5 : 1.6) * k;   // tremble while charging
        // no stretch on regular foes (user 2026-10-29: "ซอมบี้ เดียวตัวใหญ่ตัวเล็ก ตอนใช้เวทหรือยิง"): the drawn wind-up / strike poses
        // already show the action, the old swell / widen made them grow and shrink every cast or shot - bosses keep it
        if (this.boss) { sy *= 1 + 0.05 * k; sx *= 1 - 0.025 * k; }
      } else if (this.state === 'strike' && this.boss) { sx *= 1.07; sy *= 0.95; }
      if (this.boss && bossRoaring(this)) { ox += Math.sin(world.time * 70) * 4; sy *= 1.03 + Math.sin(world.time * 23) * 0.015; }
      if (this.hitT > 0) {   // hit reaction: bosses squash a little, regular foes only jolt back (no size change, same rule)
        const k = this.hitT / HIT_SQUASH;
        if (this.boss) { sx *= 1 + 0.05 * k; sy *= 1 - 0.04 * k; } else ox -= this.facing * 5 * k;
      }
    }
    let tint = null, tintAlpha = 0;
    if (this.state === 'spawn') {
      const k = clamp(1 - this.stateT / EMERGE, 0, 1);
      scale = 0.5 + 0.5 * easeOutBack(k);
      alpha *= Math.min(1, k * 2.4);
      oy += (1 - k) * 18;
      tint = this.spawnTint || '#1a0b2e'; tintAlpha = (this.spawnTint ? 0.6 : 0.9) * (1 - k);
    }
    let flash = 0;
    if (this._killed && this.boss) {
      const k = clamp(this.dying / 0.5, 0, 1);
      alpha *= k; sy *= 0.75 + 0.25 * k; sx *= 1 + 0.2 * (1 - k);
      flash = this.dying > 0.5 ? 0.35 + 0.35 * Math.sin(world.time * 32) : 0.8 * k;
    } else if (this._killed) {
      // STEP BACK, then vanish (user 2026-10-29: "ตอนตัวละครตายให้ถอยหลังแล้วหายไป ไม่ตัวแบนแล้วหาย", "ไม่ล้ม บอกให้ถอยหลังแล้วหายไง"): a short
      // hit-pop, the body slides backwards (away from where it faced) while fading out - no squash, no fall
      const k = clamp(this.dying / this.dieDur, 0, 1), e = 1 - k;
      if (e < 0.12) scale *= 1 + (e / 0.12) * 0.06;                  // hit pop
      const q = clamp(e / 0.85, 0, 1), back = 1 - (1 - q) * (1 - q);   // ease-out
      ox += -this.facing * back * 90;                                 // ~90 px backwards
      alpha *= e < 0.35 ? 1 : clamp((1 - e) / 0.65, 0, 1);            // fade as it steps away
      flash = 0.85 * Math.max(0, 1 - e * 4);
    } else if (this.boss) {                                           // a short pulse per ~0.25 s, never a grey wash
      const k = 1 - (this.age - (this.flashAt || -9)) / 0.1;
      if (k > 0) flash = 0.4 * k;
    } else if (this.flash > 0) flash = Math.min(1, this.flash / 0.1) * 0.85;
    if (!tint) {
      const st = statusTint(this, this.age);
      if (st) { tint = st.tint; tintAlpha = st.tintAlpha; }
      else if (def.cloneTint) { tint = def.cloneTint; tintAlpha = 0.42; alpha *= 0.82; }   // Bamboro's copies
      else if (this.charge && this.chargeK > 0) {                     // charging glow (bomber swell, casts)
        tint = this.charge; tintAlpha = (0.15 + 0.25 * this.chargeK) * (0.75 + 0.25 * Math.sin(this.age * 30));
      }
    }
    const hov = this.flying ? this.hover + Math.sin(this.age * 4.6 + this.wob) * 7 : def.hover ? def.hover + Math.sin(this.age * 2.4) * 7 : 0;
    const zz = hov + this.z;
    const shR = this.r * (this.boss ? 1.6 : 1.3) * scale;
    drawShadow(ctx, this.x, this.y, shR, shR * 0.4, (this.flying ? 0.25 : this.boss ? 0.5 : 0.4) * alpha * (1 - Math.min(0.6, this.z / 200)));
    if (this.state === 'spawn' && !this.noSpawnFx) glow(ctx, this.x, this.y - 10, 60 * scale, '#7b4dff', 0.35 * alpha);
    let fi = this.frame();
    // rigged roar (phase change / intro): the wind-up art (arms / wings / claws up) reads better than the strike frame,
    // the rig throws the head back and spreads the limbs on top of it
    if (rigged && fi === 3 && !this._killed && bossRoaring(this)) fi = 2;
    if (!rigged || !renderBossRig(ctx, world, this, fi, { x: this.x + ox, y: this.y - zz + oy, h: this.spriteH * scale, sx, sy, alpha,
      flip: this.facing < 0, flash, tint, tintAlpha, debug: world.rigDebug })) {
      const wk = this.walkFrames && !this._killed && (this.moving || this.wasMoving) && this.state !== 'windup' && this.state !== 'strike' && this.state !== 'spawn' && fi <= 1;   // every move (chase, kite, flee...), not only 'chase'
      const spr = wk ? this.walkFrames[Math.floor(this.anim * 9) % this.walkFrames.length] : this.frames[fi];   // 7-frame walk while moving
      drawSprite(ctx, spr, this.x + ox, this.y - zz + oy, {
        h: this.spriteH * scale * (wk ? def.walkK || 1 : 1), sx, sy, rot, alpha, flip: this.facing < 0, flash, tint, tintAlpha, zoom: world.camera.zoom });
    }
    if (!this._killed && this.state !== 'spawn') drawStatusFx(ctx, this, world, this.y - zz - this.drawH);
  }
  /** Pile of bones (skeleton death); rattles before reassembling. */
  renderBones(ctx, world) {
    const b = this.bones, k = clamp(this.dying / this.dieDur, 0, 1);
    let alpha = b.rise ? 1 : Math.min(1, k * 2.5);
    const t = b.t;
    const pop = Math.min(1, t / 0.18);
    const rattle = b.rise && this.dying < 0.9 ? Math.sin(world.time * 60) * 2.5 * (1 - this.dying / 0.9) : 0;
    const x = this.x + rattle, y = this.y;
    drawShadow(ctx, x, y, this.r * 1.3, this.r * 0.45, 0.35 * alpha);
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.lineCap = 'round';
    const s = this.drawH / 86;
    const seed = b.seed;
    for (let i = 0; i < 5; i++) {                                     // scattered bones
      const a = seed + i * 2.399, d = (8 + ((i * 37) % 22)) * s * pop;
      const bx = x + Math.cos(a) * d * 1.3, by = y - 4 * s + Math.sin(a) * d * 0.5;
      const ang = a * 1.7, L = (14 + (i % 3) * 5) * s;
      const ex = Math.cos(ang) * L, ey = Math.sin(ang) * L * 0.45;
      ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 7 * s;
      ctx.beginPath(); ctx.moveTo(bx - ex, by - ey); ctx.lineTo(bx + ex, by + ey); ctx.stroke();
      ctx.strokeStyle = '#efe6cf'; ctx.lineWidth = 4 * s;
      ctx.beginPath(); ctx.moveTo(bx - ex, by - ey); ctx.lineTo(bx + ex, by + ey); ctx.stroke();
      ctx.fillStyle = '#efe6cf';
      ctx.beginPath(); ctx.arc(bx - ex, by - ey, 3.2 * s, 0, TAU); ctx.arc(bx + ex, by + ey, 3.2 * s, 0, TAU); ctx.fill();
    }
    // skull
    const hx = x + 6 * s * b.flip, hy = y - 13 * s - (b.rise && this.dying < 0.5 ? Math.abs(Math.sin(world.time * 25)) * 4 : 0);
    ctx.fillStyle = '#efe6cf'; ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.ellipse(hx, hy, 11 * s, 9.5 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = b.rise ? '#c070ff' : '#2a1830';
    ctx.beginPath(); ctx.arc(hx - 4 * s, hy - 1 * s, 2.8 * s, 0, TAU); ctx.arc(hx + 4 * s, hy - 1 * s, 2.8 * s, 0, TAU); ctx.fill();
    ctx.restore();
  }
  renderGround(ctx, world) {
    if (this.boss) { renderBossGround(ctx, world, this); return; }
    if (this._killed || this.state === 'spawn') return;
    const ai = AI[this.def.ai];
    if (ai && ai.ground) ai.ground(ctx, world, this);
    if (!this.elite) return;
    const p = 0.5 + 0.5 * Math.sin(this.age * 5);
    const rx = this.r * 1.75, ry = this.r * 0.72;
    ctx.save();
    ctx.fillStyle = rgba('#ff2a2a', 0.14 + 0.08 * p);
    ctx.beginPath(); ctx.ellipse(this.x, this.y, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = rgba('#ff3b3b', 0.55 + 0.35 * p);
    ctx.beginPath(); ctx.ellipse(this.x, this.y, rx + p * 6, ry + p * 2.5, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  renderTop(ctx, world) {
    if (this.boss) { renderBossTop(ctx, world, this); return; }
    if (this._killed || this.state === 'spawn') return;
    const def = this.def;
    if (this.lightColor) {
      const hov = this.flying ? this.hover + Math.sin(this.age * 4.6 + this.wob) * 7 : 0;
      const pulse = 0.8 + 0.2 * Math.sin(this.age * 6 + this.wob);
      glow(ctx, this.x, this.y - hov - this.z - this.drawH * (def.ai === 'eye' ? 0.5 : 0.6), (def.ai === 'eye' ? 40 : 26) * (this.drawH / (def.height || 100)), this.lightColor, 0.4 * pulse * this.alpha);
    }
    if (this.charge && this.chargeK > 0 && this.state === 'windup') {
      glow(ctx, this.x + this.facing * this.drawH * 0.18, this.chestY() - this.drawH * 0.1, 30 + 40 * this.chargeK, this.charge, 0.5 * this.chargeK);
    }
    const A = this.action;
    if (A && A.top) A.top(ctx, world, this);
    const ai = AI[def.ai];
    if (ai && ai.top) ai.top(ctx, world, this);
  }
  addLights(L, world) {
    if (this.boss) { bossLights(L, world, this); return; }
    if (this._killed || this.state === 'spawn') return;
    const hov = this.flying ? this.hover : 0;
    if (this.lightColor) L.add(this.x, this.y - hov - this.drawH * 0.55, this.lightR, { color: this.lightColor, intensity: 0.6 * this.alpha, glow: 0.45, cut: 0.7 });
    if (this.elite) L.add(this.x, this.y - this.drawH * 0.35, 240, { color: '#ff3a2a', intensity: 0.45, glow: 0.3, cut: 0.65 });
    if (this.charge && this.state === 'windup') L.add(this.x, this.chestY(), 120 + 120 * this.chargeK, { color: this.charge, intensity: 0.4 + 0.5 * this.chargeK, glow: 0.7 });
  }
  renderOverhead(ctx, world) {
    if (this._killed || this.boss || this.state === 'spawn') return;
    const hov = this.flying ? this.hover : 0;
    const top = this.y - hov - this.z - this.drawH;
    if (this.elite) {
      const by = top - 22;
      bar(ctx, this.x - 58, by, 116, 12, Math.max(0, this.hp) / this.maxHp, { fill: '#ff4436', back: '#2a1016', skew: 5 });
      arrowMarker(ctx, this.x, by - 30 + Math.sin(this.age * 5) * 5, 18, '#ff3b3b');
    } else if (this.barT > 0 && this.hp < this.maxHp) {
      ctx.save(); ctx.globalAlpha *= Math.min(1, this.barT / 0.4);
      bar(ctx, this.x - 32, top - 8, 64, 8, Math.max(0, this.hp) / this.maxHp, { fill: '#ff5a4a', back: '#2a1016', skew: 3 });
      ctx.restore();
    }
  }
}

/** Create a monster or boss by id (does not add it to the world; see world.spawnEnemy). */
export function createEnemy(world, id, x, y, opts = {}) {
  const def = ALL_ENEMIES[id];
  if (!def) { console.warn('[enemy] unknown id', id); return null; }
  return new Enemy(world, def, x, y, opts);
}
