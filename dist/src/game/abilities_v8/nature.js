// V8 Explore heroes, group "nature": ability implementations (same contract as src/game/abilities_v7.js:
// { cast(world, player, aim) } on the strike frame) + the two companion kinds, registered in game/companion.js
// COMPANION_KINDS (spawned for every hero whose data has `companion: {type}`, like Milo's Pip).
// Numbers live in HEROES_V8_NATURE (data/heroes_v8/nature.js); damage goes through combat.js with the hero as source,
// so M.ATK / level / gear scale everything (the bear's swipes and the fireflies included).
//   celeste_basic  Firefly Spark     homing firefly bolt (FireflyBolt: fluttering wings + light trail).
//   celeste_skill  Lantern Blessing  golden beams link up to `links` allies within r (most wounded first, Alice too):
//                                    heal x powerCurve, +sanity, a light ward (player.shield, removed after wardDur).
//   celeste_ult    Firefly Tempest   a swarm streams from her hand + the rim into a cloud above the aim point (gather s),
//                                    then `waves` dives `gap` s apart: dmg to monsters in r, heal x max HP to allies in r.
//                                    Counts as light (world.addLightSource) while it lasts.
//   trait Firefly Grace              FireflyCompanion: every trait.every s it flies to the most wounded ally within trait.r
//                                    (Alice included) and heals trait.heal x max HP.
//   briar_basic    Wildfire Seed     glowing seed bolt + burn (hitOpts.burn).
//   briar_skill    Bramble Leap      the bear leaps onto the aim point (reach): slam dmg / stun / knockback in r, then a
//                                    `frenzy` s attack-speed frenzy. No bear (yet)? He is woken right there.
//   briar_ult      Wildroot Grasp    roots crack open after tel s: dmg + stun in r (each grabbed monster gets its own root),
//                                    then dur s of ticks (tickDmg every tick s) + slow.
//   trait Wild Bond                  BearCompanion: follows Isabel, picks fights within `aggro` of her (prefers monsters
//                                    attacking her), never roams past `leash`, steers around obstacles, pops back next to
//                                    her when stuck / far. Melee swipes (hitArc, source = Isabel); every `maul`-th swipe is
//                                    a heavy maul (x maulMul, stun). A swipe that lands shortens her skill cd by trait.cdr.
//                                    Art pets/briar_bear_0..3 = idle, walk, windup (rearing), swipe (uniform 304x320).
import { Entity, spawnEffect } from '../entity.js';
import { hitArc, hitCircle, heal, powerCurve } from '../combat.js';
import { assets } from '../../core/assets.js';
import { drawSprite, drawShadow, glow, rgba } from '../../core/render.js';
import { easeOutCubic, easeInCubic, easeOutBack } from '../../core/math.js';
import { HeroProjectile, slashFx, impactFx, muzzleFx, zoneDisc, runeRing, sfx, handPos, floatLabel } from '../abilities_fx.js';
import { alliesOf } from '../abilities_v51.js';
import { COMPANION_KINDS } from '../companion.js';
import { TN } from '../kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const gone = (a) => !a || a.dead || a.downed || a.out;
const liveFoe = (e) => !!e && !e.dead && !e._killed && !e.untargetable && e.hp > 0;
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (a, b) => a + Math.random() * (b - a);

/** Clamp a ground point to at most `max` px from the hero. */
function reach(p, x, y, max) {
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
  if (d <= max) return { x, y };
  return { x: p.x + (dx / d) * max, y: p.y + (dy / d) * max };
}
/** Aim point of a placed skill: the exact cursor / bot point, else (auto / stick aim) the auto target. */
function skillPoint(p, aim, max) {
  let x = aim.x, y = aim.y;
  const exact = p.aimMode === 'mouse' || (p.input && p.input.aimDist != null);
  if (!exact && liveFoe(p.autoTarget)) { x = p.autoTarget.x; y = p.autoTarget.y; }
  return reach(p, x, y, max);
}
/** Most wounded friendly hero within r of (x, y) (lowest HP fraction, not full), or null. */
function mostWounded(world, x, y, r) {
  let best = null, bk = 0.995;
  for (const a of alliesOf(world)) {
    if (a.hp >= a.maxHp - 0.5 || Math.hypot(a.x - x, a.y - y) > r) continue;
    const k = a.hp / a.maxHp;
    if (k < bk) { bk = k; best = a; }
  }
  return best;
}

// ================================================================== shared firefly look
/** One firefly (additive context expected): a wide yellow-green halo, a hot core, fluttering wings and (when big
 *  enough) a little dark head so it reads as a bug, not a spark. */
function drawFirefly(ctx, x, y, s, t, F, alpha = 1, flip = 1) {
  if (alpha <= 0.01) return;
  const fly = F.fly || F.main;
  glow(ctx, x, y, 26 * s, fly, 0.5 * alpha);
  glow(ctx, x, y, 10 * s, F.main, 0.8 * alpha, 0.5);
  const fl = Math.abs(Math.sin(t * 52));
  ctx.fillStyle = rgba('#ffffff', 0.38 * alpha);
  ctx.beginPath(); ctx.ellipse(x + 1.2 * flip * s, y - (2.6 + 2 * fl) * s, 4.4 * s, 2 * s, -0.55 * flip, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 2.8 * flip * s, y - (2.2 + 1.4 * fl) * s, 3.6 * s, 1.7 * s, 0.45 * flip, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(fly, alpha);
  ctx.beginPath(); ctx.ellipse(x - 1.4 * flip * s, y + 0.6 * s, 3.4 * s, 2.6 * s, 0.3 * flip, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(F.core, alpha);
  ctx.beginPath(); ctx.arc(x - 1.8 * flip * s, y + 0.8 * s, 1.6 * s, 0, TAU); ctx.fill();
  if (s >= 1.3) {
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba('#3a2412', 0.85 * alpha);
    ctx.beginPath(); ctx.arc(x + 2.6 * flip * s, y - 0.2 * s, 1.5 * s, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = op;
  }
}

/** Alice's basic: a homing firefly with a wobbling light trail. */
class FireflyBolt extends HeroProjectile {
  constructor(o) { super(o); this.F = o.F; }
  render(ctx) {
    if (this.delay > 0) return;
    const F = this.F, x = this.x, y = this.y - this.z, t = this.age;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k, i) => {
      const wob = Math.sin(t * 30 + i * 0.9) * 3;
      ctx.fillStyle = rgba(i < 4 ? F.main : F.alt, 0.5 * k);
      ctx.beginPath(); ctx.arc(tx + wob * 0.3, ty + wob, 1.5 + 5.5 * k, 0, TAU); ctx.fill();
    });
    glow(ctx, x, y, 44, F.main, 0.55);
    drawFirefly(ctx, x, y, 1.7, t, F, 1, this.vx >= 0 ? -1 : 1);
    ctx.restore();
  }
}

/** Isabel's basic: a spinning glowing seed of forest fire with two little leaves and an ember trail. */
class SeedBolt extends HeroProjectile {
  constructor(o) { super(o); this.F = o.F; }
  render(ctx) {
    if (this.delay > 0) return;
    const F = this.F, x = this.x, y = this.y - this.z, t = this.age, a = Math.atan2(this.vy, this.vx);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k, i) => {
      ctx.fillStyle = rgba(i < 3 ? '#ffd25a' : i < 6 ? F.alt : F.main, 0.55 * k);
      ctx.beginPath(); ctx.arc(tx + Math.sin(t * 25 + i) * 2, ty, 2 + 7 * k, 0, TAU); ctx.fill();
    });
    glow(ctx, x, y, 40, F.alt, 0.8);
    ctx.translate(x, y); ctx.rotate(a);
    const sp = t * 14;
    ctx.fillStyle = rgba(F.main, 0.9);
    for (let i = 0; i < 2; i++) {
      const q = sp + i * Math.PI;
      ctx.beginPath(); ctx.ellipse(-2 + Math.cos(q) * 3, Math.sin(q) * 7, 8, 3.2, q * 0.5, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = F.alt; ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.ellipse(2, 0, 5.5, 3.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = F.core; ctx.beginPath(); ctx.arc(3, 0, 2.4, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

// ================================================================== Alice trait: Firefly Grace
class FireflyCompanion extends Entity {
  constructor(owner, def) {
    super({ kind: 'effect', x: owner.x, y: owner.y, r: 4 });
    this.owner = owner; this.def = def;
    this.solid = false; this.untargetable = true; this.ignoreCount = true; this.isCompanion = true; this.companionId = 'firefly';
    this.topLayer = true; this.t = Math.random() * 5; this.z = (owner.height || 110) * 0.7; this.facing = 1;
    this.state = 'orbit'; this.cd = TN('celeste', 'companion', 'firstCd') + Math.random(); this.target = null; this.leaving = 0; this.trail = [];
  }
  F() { return (this.owner && this.owner.hero && this.owner.hero.fx) || { main: '#ffe36a', core: '#ffffff', alt: '#c8ff7a' }; }
  update(dt, world) {
    const o = this.owner;
    this.t += dt;
    if (this.leaving > 0 || !o || o.out || (o.dead && !o.downed && !o.keep)) {
      this.leaving += dt; this.z += 90 * dt;
      if (this.leaving > 1) this.dead = true;
      return;
    }
    const T = (o.hero && o.hero.trait) || {}, h = o.height || 110;
    if (this.state === 'fly') {
      const a = this.target;
      if (gone(a)) this.state = 'back';
      else {
        const dx = a.x - this.x, dy = a.y + 2 - this.y, dz = (a.height || 100) * 0.62 - this.z;
        const d = Math.hypot(dx, dy, dz), sp = TN('celeste', 'companion', 'flySpeed') * dt;
        if (d <= sp + 6) { this.mend(world, a); this.state = 'back'; }
        else {
          this.x += (dx / d) * sp; this.y += (dy / d) * sp; this.z += (dz / d) * sp + Math.sin(this.t * 16) * 1.6;
          if (Math.abs(dx) > 2) this.facing = dx > 0 ? 1 : -1;
        }
      }
    }
    if (this.state !== 'fly') {
      // lazy figure-eight around Alice's book / lantern hand
      const q = this.t * 2.2, f = o.facing || 1;
      const ox = o.x + f * 18 + Math.cos(q) * 40, oy = o.y + 4 + Math.sin(q * 2) * 10;
      const oz = h * (o.downed ? 0.32 : 0.7) + Math.sin(this.t * 3.1) * 12;
      const dx = ox - this.x, dy = oy - this.y;
      if (Math.hypot(dx, dy) > 900) { this.x = ox; this.y = oy; this.z = oz; }
      const k = Math.min(1, dt * (this.state === 'back' ? 5 : 8));
      this.x += dx * k; this.y += dy * k; this.z += (oz - this.z) * k;
      if (Math.abs(dx) > 1.5) this.facing = dx > 0 ? 1 : -1;
      if (this.state === 'back' && Math.hypot(dx, dy) < 24) this.state = 'orbit';
    }
    this.trail.push(this.x, this.y - this.z);
    if (this.trail.length > 20) this.trail.splice(0, 2);
    if (o.downed || world.over || this.state === 'fly') return;
    this.cd -= dt;
    if (this.cd <= 0) {
      const a = mostWounded(world, o.x, o.y, T.r || 450);
      if (a) {
        this.target = a; this.state = 'fly'; this.cd = T.every || 3;
        world.particles.burst('spark', this.x, this.y - this.z, 3, { colors: [this.F().main, '#ffffff'], speed: 0.5 });
      } else this.cd = TN('celeste', 'companion', 'retryCd');
    }
  }
  mend(world, a) {
    const o = this.owner, T = (o.hero && o.hero.trait) || {}, F = this.F();
    const hy = a.y - (a.height || 100) * 0.55;
    heal(world, a, a.maxHp * (T.heal || 0.05), o);
    world.particles.burst('heal', a.x, hy, 5, { r: 20 });
    world.particles.burst('holy', a.x, hy, 5, { colors: [F.main, F.alt, '#ffffff'], r: 16 });
    world.fx.ring(a.x, a.y, 8, 58, F.main, 0.35, 4);
    world.fx.light(a.x, hy, 150, F.main, 0.35, 0.7);
    sfx(world, 'heal', a.x, { vol: 0.22, pitch: 1.6 });
  }
  render(ctx) {
    const F = this.F(), a = this.leaving > 0 ? Math.max(0, 1 - this.leaving) : 1;
    if (a <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const tr = this.trail, n = tr.length / 2;
    for (let i = 0; i < n - 1; i++) {
      const k = (i + 1) / n;
      ctx.fillStyle = rgba(this.state === 'fly' ? F.alt : F.main, 0.4 * k * a);
      ctx.beginPath(); ctx.arc(tr[i * 2], tr[i * 2 + 1], 1 + 3.2 * k, 0, TAU); ctx.fill();
    }
    const pulse = 0.85 + 0.15 * Math.sin(this.t * 6);
    glow(ctx, this.x, this.y - this.z, 40 * pulse, F.main, 0.4 * a);
    drawFirefly(ctx, this.x, this.y - this.z, 1.6, this.t, F, a, -this.facing);
    ctx.restore();
  }
  addLights(L) {
    if (this.leaving > 0) return;
    L.add(this.x, this.y - this.z, this.state === 'fly' ? 150 : 110, { color: this.F().main, intensity: 0.55, glow: 0.45 });
  }
}

// ================================================================== Isabel trait: Wild Bond (Bramble the bear)
const BEAR_ART_K = 320 / 224;   // pets/briar_bear_*: uniform 304x320 canvases; the idle pose content is 224 px tall

export class BearCompanion extends Entity {
  constructor(owner, def) {
    const f = owner.facing || 1;
    super({ kind: 'effect', x: owner.x - f * 135, y: owner.y - 10, r: 34 });
    this.owner = owner; this.def = def;
    this.solid = false; this.untargetable = true; this.ignoreCount = true; this.isCompanion = true; this.companionId = 'bear';
    this.height = def.h || 150; this.facing = f; this.t = Math.random() * 3; this.z = 0; this.vx = 0; this.vy = 0;
    this.state = 'rise'; this.stateT = TN('briar', 'companion', 'riseT'); this.cd = TN('briar', 'companion', 'firstCd'); this.target = null; this.retarget = 0;
    this.swipes = 0; this.frenzyT = 0; this.leaving = 0; this.moving = false; this.walkT = 0; this.leap = null;
    this.stuckT = 0; this.chkX = this.x; this.chkY = this.y; this.born = false; this.maulNext = false;
  }
  F() { return (this.owner && this.owner.hero && this.owner.hero.fx) || { main: '#9be84a', core: '#ffffff', alt: '#ffb43a', bloom: '#fff2c8' }; }
  drawH() { return (this.def.h || 150) * BEAR_ART_K; }
  aspd() {
    const o = this.owner, sk = o && o.hero && o.hero.stats && o.hero.stats.skill;
    return 1 + ((o && o.buffs && o.buffs.aspd && o.buffs.aspd.v) || 0) + (this.frenzyT > 0 ? (sk && sk.aspd) || 0.6 : 0);
  }
  update(dt, world) {
    const o = this.owner;
    this.t += dt;
    if (this.leaving > 0 || !o || o.out || (o.dead && !o.downed && !o.keep)) {
      if (!this.leaving) leafPuff(world, this.x, this.y - 50, this.F(), 14);
      this.leaving += dt;
      if (this.leaving > 0.8) this.dead = true;
      return;
    }
    if (!this.born) { this.born = true; this.riseFx(world); }
    if (this.frenzyT > 0) this.frenzyT -= dt;
    this.cd -= dt * this.aspd();
    if (this.state === 'rise') { this.stateT -= dt; if (this.stateT <= 0) this.state = 'idle'; return; }
    if (this.state === 'leap') { this.updateLeap(dt, world); return; }
    if (this.state === 'windup' || this.state === 'swipe') {
      this.stateT -= dt; this.moving = false; this.vx *= 0.8; this.vy *= 0.8;
      if (this.state === 'windup' && liveFoe(this.target)) this.facing = this.target.x >= this.x ? 1 : -1;
      if (this.state === 'windup' && this.stateT <= 0) this.swipe(world);
      else if (this.state === 'swipe' && this.stateT <= 0) this.state = 'idle';
      return;
    }
    const od = Math.hypot(o.x - this.x, o.y - this.y);
    if (od > TN('briar', 'companion', 'blinkDist')) { this.blink(world); return; }
    this.retarget -= dt;
    if (this.retarget <= 0 || !this.valid(this.target)) { this.retarget = TN('briar', 'companion', 'retargetT'); this.target = world.over ? null : this.pick(world); }
    const t = this.target, d = this.def;
    let gx = null, gy = null, stop = 30, fast = false;
    if (t) {
      const rd = (d.range || 120) * TN('briar', 'companion', 'engageMul') + (t.r || 20);
      const dx = t.x - this.x, dy = t.y - this.y, dist = Math.hypot(dx, dy) || 1;
      if (dist <= rd + 10) {
        this.facing = dx >= 0 ? 1 : -1;
        if (this.cd <= 0) { this.windup(world); return; }
      } else { gx = t.x - (dx / dist) * rd * 0.85; gy = t.y - (dy / dist) * rd * 0.5; stop = 6; fast = dist > 280; }
    } else {
      // no fight in reach: stand guard in front of Isabel toward the closest monster (so he meets them first),
      // else lumber along a little behind her back
      // (always beside her, never right below her: his big sprite would hide her)
      const near = world.nearestEnemy(o.x, o.y, TN('briar', 'companion', 'guardR'));
      if (near && !o.downed) {
        const ex = near.x - o.x, ey = near.y - o.y, el = Math.hypot(ex, ey) || 1, sx = Math.abs(ex) > 30 ? Math.sign(ex) : (o.facing || 1);
        gx = o.x + sx * 150; gy = o.y + Math.max(-90, Math.min(25, (ey / el) * 90)) - 8;
      } else { gx = o.x - (o.facing || 1) * 135; gy = o.y - 10; }
      stop = 36; fast = od > 360;
    }
    this.move(dt, world, gx, gy, stop, fast);
  }
  valid(e) {
    if (!liveFoe(e)) return false;
    const o = this.owner, L = (this.def.leash || 720) + TN('briar', 'companion', 'leashPad');
    return (e.x - o.x) ** 2 + (e.y - o.y) ** 2 <= L * L;
  }
  /** Fight picking: monsters near Isabel (those attacking her first), her own target next, then the closest to him. */
  pick(world) {
    const o = this.owner, R = this.def.aggro || 560, L = this.def.leash || 720, near = (this.def.near || 320) * (this.frenzyT > 0 ? TN('briar', 'companion', 'frenzyNearMul') : 1);
    let best = null, bs = Infinity;
    for (const e of world.enemies) {
      if (!liveFoe(e)) continue;
      const od = Math.hypot(e.x - o.x, e.y - o.y);
      const md = Math.hypot(e.x - this.x, e.y - this.y);
      if (od > R && !(md < near && od < L)) continue;
      if (o.downed && od > TN('briar', 'companion', 'downedGuardR')) continue;   // guarding his downed friend: only what threatens her
      let s = md;
      if (e.target === o) s *= 0.45;
      if (o.autoTarget === e) s *= 0.75;
      if (e === this.target) s *= 0.7;
      if (e.boss || e.elite) s *= 0.85;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }
  move(dt, world, gx, gy, stop, fast) {
    const d = this.def;
    if (gx == null) { this.vx *= 0.8; this.vy *= 0.8; this.moving = false; this.stuckT = 0; return; }
    const dx = gx - this.x, dy = gy - this.y, dist = Math.hypot(dx, dy);
    if (dist <= stop) {
      this.vx *= 0.75; this.vy *= 0.75; this.moving = Math.hypot(this.vx, this.vy) > 30;
      this.x += this.vx * dt; this.y += this.vy * dt; this.stuckT = 0; this.chkX = this.x; this.chkY = this.y;
      return;
    }
    const fx = dx / dist, fy = dy / dist;
    let mx = fx, my = fy;
    // steer around obstacle circles (same idea as the CPU heroes' avoidObstacles)
    const obs = world.arena && world.arena.obstacles;
    if (obs) for (const ob of obs) {
      const ox = ob.x - this.x, oy = ob.y - this.y, ahead = ox * fx + oy * fy;
      if (ahead < 0 || ahead > ob.r + 140 || ahead > dist + ob.r) continue;
      const lat = ox * -fy + oy * fx, clear = ob.r + this.r + 16;
      if (Math.abs(lat) > clear) continue;
      const side = lat > 0 ? -1 : 1, k = 1 - Math.abs(lat) / clear;
      mx += -fy * side * k * 1.5; my += fx * side * k * 1.5;
    }
    const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
    const sp = Math.min((d.speed || 300) * (fast ? TN('briar', 'companion', 'fastMul') : 1) * (this.frenzyT > 0 ? TN('briar', 'companion', 'frenzySpeedMul') : 1), dist / Math.max(dt, 1e-3));
    const k = Math.min(1, dt * 7);
    this.vx += (mx * sp - this.vx) * k; this.vy += (my * sp - this.vy) * k;
    this.x += this.vx * dt; this.y += this.vy * dt;
    // never stand inside a monster's feet circle (he is not solid, so do it by hand)
    for (const e of world.enemies) {
      if (!liveFoe(e) || e.flying) continue;
      const ex = this.x - e.x, ey = this.y - e.y, rr = this.r * 0.75 + (e.r || 20), d2 = ex * ex + ey * ey;
      if (d2 < rr * rr && d2 > 0.01) { const l = Math.sqrt(d2); this.x = e.x + (ex / l) * rr; this.y = e.y + (ey / l) * rr; }
    }
    if (world.clampToArena) world.clampToArena(this);
    if (Math.abs(this.vx) > 25) this.facing = this.vx > 0 ? 1 : -1;
    this.moving = true; this.walkT += dt * Math.max(0.7, sp / (d.speed || 300));
    // stuck behind something while the goal is far: pop out next to Isabel instead of grinding a wall
    this.stuckT += dt;
    if (this.stuckT > 1.2) {
      const moved = Math.hypot(this.x - this.chkX, this.y - this.chkY);
      if (moved < 30 && dist > 160) { this.blink(world); return; }
      this.stuckT = 0; this.chkX = this.x; this.chkY = this.y;
    }
  }
  /** Vanish in a puff of leaves and reappear behind Isabel. */
  blink(world) {
    const o = this.owner, F = this.F();
    leafPuff(world, this.x, this.y - 50, F, 10);
    this.x = o.x - (o.facing || 1) * 135; this.y = o.y - 10;
    if (world.clampToArena) world.clampToArena(this);
    this.vx = this.vy = 0; this.state = 'idle'; this.target = null; this.retarget = 0; this.stuckT = 0; this.chkX = this.x; this.chkY = this.y;
    leafPuff(world, this.x, this.y - 50, F, 12);
    world.fx.ring(this.x, this.y, 10, 90, F.main, 0.3, 4);
  }
  riseFx(world) {
    const F = this.F();
    world.fx.ring(this.x, this.y, 10, 120, F.main, 0.5, 6);
    world.fx.light(this.x, this.y - 60, 260, F.main, 0.6, 0.8);
    leafPuff(world, this.x, this.y - 30, F, 16);
    world.particles.burst('dust', this.x, this.y, 8, { r: 40 });
  }
  windup(world) {
    this.state = 'windup';
    this.maulNext = !!(this.def.maul && (this.swipes + 1) % this.def.maul === 0);
    this.stateT = (this.maulNext ? TN('briar', 'companion', 'maulWindupT') : TN('briar', 'companion', 'windupT')) / Math.min(TN('briar', 'companion', 'aspdCap'), Math.max(1, this.aspd()));
    this.cd = this.def.rate || 1.2;
    if (this.maulNext) sfx(world, 'boss_roar', this.x, { pitch: 1.7 + Math.random() * 0.2, vol: 0.16 });
  }
  swipe(world) {
    const o = this.owner, d = this.def, F = this.F(), t = this.target;
    this.state = 'swipe'; this.stateT = TN('briar', 'companion', 'swipeRecover'); this.swipes++;
    const maul = this.maulNext; this.maulNext = false;
    const a = liveFoe(t) ? Math.atan2(t.y - this.y, t.x - this.x) : this.facing > 0 ? 0 : Math.PI;
    const ca = Math.cos(a), sa = Math.sin(a);
    if (Math.abs(ca) > 0.1) this.facing = ca > 0 ? 1 : -1;
    const range = (d.range || 120) * (maul ? TN('briar', 'companion', 'maulRangeMul') : 1), arc = (d.arc || 140) * DEG;
    const hs = hitArc(world, o, this.x, this.y, a, arc, range, (d.dmg || 18) * (maul ? d.maulMul || 1.6 : 1),
      { kind: 'phys', knockback: (d.knockback || 90) * (maul ? TN('briar', 'companion', 'maulKbMul') : 1), stun: maul ? d.maulStun || 0.5 : 0, heavy: maul, ranged: false });
    // three glowing claw streaks
    const cx = this.x + ca * 30, cy = this.y - this.height * 0.38 + sa * 14;
    for (let i = 0; i < 3; i++) {
      slashFx(world, cx, cy + (i - 1) * 9, a + (this.facing > 0 ? 0.25 : -0.25), range * (0.78 + i * 0.13), arc * 0.85, i === 1 ? F.main : F.alt, F.core,
        { flip: this.facing < 0, dur: maul ? 0.26 : 0.2, width: maul ? 0.26 : 0.2, edge: F.main });
    }
    sfx(world, 'slash', this.x, { pitch: 0.55 + Math.random() * 0.1, vol: 0.5 });
    if (maul) {
      world.fx.ring(this.x + ca * 50, this.y + sa * 30, 10, range, F.main, 0.3, 7);
      world.particles.burst('debris', this.x + ca * 60, this.y + sa * 30, 6, { r: 30 });
      world.particles.burst('dust', this.x + ca * 60, this.y + sa * 30, 6, { r: 30 });
      sfx(world, 'hit_heavy', this.x, { pitch: 0.7, vol: 0.45 });
    }
    if (hs.length) {
      world.shake(maul ? 6 : 2.5, maul ? 0.18 : 0.1);
      world.camera.kick(ca, sa, maul ? 5 : 2);
      for (const e of hs) {
        impactFx(world, e.x, e.y - (e.height || 80) * 0.45, F.main, maul ? 1.2 : 0.8);
        world.particles.burst('spark', e.x, e.y - (e.height || 80) * 0.45, 4, { colors: [F.main, F.alt, '#ffffff'], speed: 0.9 });
      }
      // Wild Bond: every landed swipe shortens Isabel's skill cooldown
      const T = o.hero && o.hero.trait;
      if (T && T.cdr && o.skillCd > 0) o.skillCd = Math.max(0, o.skillCd - T.cdr);
    }
  }
  /** Bramble Leap (Isabel's skill): arc onto (x, y) and slam. */
  leapTo(world, x, y, b) {
    const F = this.F();
    this.leap = { x0: this.x, y0: this.y, x1: x, y1: y, t: 0, dur: b.leap || 0.5, b, H: 190 };
    this.state = 'leap'; this.target = null; this.vx = this.vy = 0; this.born = true;
    if (Math.abs(x - this.x) > 4) this.facing = x > this.x ? 1 : -1;
    world.fx.telegraphCircle(x, y, b.r, this.leap.dur, { color: F.main, team: 'player', alpha: 0.85 });
    world.particles.burst('dust', this.x, this.y, 10, { r: 34 });
    leafPuff(world, this.x, this.y - 40, F, 8);
    sfx(world, 'boss_roar', this.x, { pitch: 1.45, vol: 0.32 });
    sfx(world, 'dash', this.x, { pitch: 0.6, vol: 0.5 });
  }
  updateLeap(dt, world) {
    const L = this.leap;
    L.t += dt;
    const k = Math.min(1, L.t / L.dur), e = k < 0.5 ? easeOutCubic(k * 2) * 0.5 : 0.5 + easeInCubic((k - 0.5) * 2) * 0.5;
    this.x = lerp(L.x0, L.x1, e); this.y = lerp(L.y0, L.y1, e);
    this.z = 4 * L.H * k * (1 - k);
    if (Math.random() < dt * 30) world.particles.emit('mote', this.x + rnd(-40, 40), this.y - this.z - rnd(20, 120), { n: 1, colors: [this.F().main, this.F().bloom || '#fff2c8'] });
    if (k >= 1) this.land(world);
  }
  land(world) {
    const L = this.leap, b = L.b, o = this.owner, F = this.F();
    this.leap = null; this.z = 0; this.state = 'swipe'; this.stateT = TN('briar', 'skill', 'landRecover');
    if (world.clampToArena) world.clampToArena(this);
    const x = this.x, y = this.y;
    const hs = hitCircle(world, o, x, y, b.r, b.dmg, { kind: 'phys', stun: b.stun, knockback: b.knockback, isSkill: true, heavy: true });
    world.fx.ring(x, y, 20, b.r * 1.15, F.main, 0.45, 12);
    world.fx.ring(x, y, 10, b.r * 0.8, F.bloom || '#fff2c8', 0.35, 6);
    world.fx.light(x, y - 40, b.r * 2.2, F.main, 0.45, 0.6);
    world.fx.decal(x, y, b.r * 0.7, 'rgba(40,30,15,0.35)', 2.5);
    world.particles.burst('debris', x, y, 14, { r: 50 });
    world.particles.burst('dust', x, y, 14, { r: b.r * 0.6 });
    world.particles.burst('confetti', x, y - 20, 14, { colors: [F.main, F.bloom || '#fff2c8', '#ffd1e8', '#6ac83a'], r: 40 });
    leafPuff(world, x, y - 40, F, 10);
    world.shake(9 + Math.min(5, hs.length), 0.26);
    if (hs.length) world.hitstop(0.06);
    sfx(world, 'hit_heavy', x, { pitch: 0.55, vol: 0.8 }); sfx(world, 'explosion', x, { pitch: 1.4, vol: 0.35 });
    for (const e of hs) impactFx(world, e.x, e.y - (e.height || 80) * 0.5, F.main, 1.3);
    spawnEffect(world, { x, y, life: 0.6, ground(e, ctx) {
      const k = e.t / 0.6;
      zoneDisc(ctx, x, y, b.r * easeOutCubic(Math.min(1, k * 2)), F.main, 0.7 * (1 - k), 6);
    } });
    this.frenzyT = b.frenzy || 4; this.cd = TN('briar', 'skill', 'leapAtkCd'); this.retarget = 0; this.swipes = 0;
    floatLabel(world, { x: this.x, y: this.y, height: this.height * 1.2 }, 'FRENZY', F.main);
  }
  frame() {
    if (this.state === 'leap') return this.leap && this.leap.t / this.leap.dur < 0.55 ? 2 : 3;
    if (this.state === 'windup') return 2;
    if (this.state === 'swipe') return 3;
    if (this.moving) return Math.floor(this.walkT * 5.5) % 2;
    return 0;
  }
  render(ctx) {
    const H = this.drawH(), F = this.F();
    let alpha = 1, sy = 1, sx = 1, lift = 0;
    if (this.state === 'rise') { const k = 1 - Math.max(0, this.stateT) / TN('briar', 'companion', 'riseT'); sy = 0.25 + 0.75 * easeOutBack(Math.min(1, k * 1.2)); alpha = Math.min(1, k * 3); }
    if (this.leaving > 0) { alpha = Math.max(0, 1 - this.leaving / 0.8); sy = 1 - this.leaving * 0.4; }
    if (this.state === 'idle' && !this.moving) sy *= 1 + Math.sin(this.t * 2.6) * 0.016;
    if (this.moving) { lift = Math.abs(Math.sin(this.walkT * Math.PI * 2.75)) * 4; sx = 1 + Math.sin(this.walkT * 17) * 0.01; }
    const zz = this.z || 0;
    // a hero standing just behind him would vanish behind his big body: let them show through
    const w = this.world;
    if (w && w.players) for (const p of w.players) {
      if (p.dead || Math.abs(p.x - this.x) > 95 || p.y > this.y - 4 || p.y < this.y - 150) continue;
      alpha *= 0.62; break;
    }
    drawShadow(ctx, this.x, this.y, Math.max(30, 74 - zz * 0.12), 22, 0.34 * alpha);
    if (this.frenzyT > 0 || this.state === 'rise') {
      const k = this.state === 'rise' ? alpha : Math.min(1, this.frenzyT * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, this.x, this.y - zz - H * 0.32, H * 0.55, F.main, (0.28 + 0.08 * Math.sin(this.t * 9)) * k);
      ctx.restore();
    }
    const fr = this.frame(), id = `pets/briar_bear_${fr}`;
    if (assets.has(id)) drawSprite(ctx, id, this.x, this.y - zz - lift, { h: H, flip: this.facing < 0, alpha, sx, sy });
    else drawBearPlaceholder(ctx, this.x, this.y - zz - lift, this.height, fr, this.facing, alpha);
  }
  addLights(L) {
    if (this.leaving > 0) return;
    const F = this.F(), hot = this.frenzyT > 0 || this.state === 'swipe' || this.state === 'leap';
    L.add(this.x, this.y - (this.z || 0) - 60, hot ? 230 : 130, { color: F.main, intensity: hot ? 0.55 : 0.25, glow: 0.3 });
  }
}
/** Cheap fallback bear when the art is missing: brown body + head + ears. */
function drawBearPlaceholder(ctx, x, y, h, fr, facing, alpha) {
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (facing < 0) ctx.scale(-1, 1);
  const up = fr === 2 ? 0.25 : 0;
  ctx.fillStyle = '#7a4a26'; ctx.strokeStyle = '#2a170a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(-h * 0.08, -h * (0.36 + up), h * 0.48, h * 0.32, -up, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5f8a2a'; ctx.beginPath(); ctx.ellipse(-h * 0.14, -h * (0.58 + up), h * 0.36, h * 0.13, -up, 0, TAU); ctx.fill();
  ctx.fillStyle = '#7a4a26'; ctx.beginPath(); ctx.arc(h * 0.34, -h * (0.5 + up * 1.4), h * 0.2, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(h * 0.28, -h * (0.68 + up * 1.4), h * 0.07, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}
/** Burst of green leaves + blossoms (bear arrival / blink / leave). */
function leafPuff(world, x, y, F, n) {
  world.particles.burst('confetti', x, y, n, { colors: [F.main, '#5aa02a', F.bloom || '#fff2c8', '#3f7a1e'], r: 30 });
  world.particles.burst('mote', x, y, Math.ceil(n / 3), { colors: [F.main, '#ffffff'], r: 30 });
}
/** Isabel's bear in the room, or null. */
function bearOf(world, p) {
  for (const e of world.effects) if (e.isCompanion && e.companionId === 'bear' && e.owner === p && !e.dead && !(e.leaving > 0)) return e;
  return null;
}

COMPANION_KINDS.firefly = (owner, def) => new FireflyCompanion(owner, def);
COMPANION_KINDS.bear = (owner, def) => new BearCompanion(owner, def);

// ================================================================== Alice: Lantern Blessing
/** Golden ward bubble on an ally: adds `amt` to a.shield, removes what is left of it after `dur` s. */
function lightWard(world, a, amt, dur, F) {
  const old = a._celWard;
  if (old && !old.dead) { a.shield = Math.max(0, (a.shield || 0) - old.data.left); old.data.left = 0; old.t = old.life; }
  a.shield = (a.shield || 0) + amt;
  const fx = spawnEffect(world, { x: a.x, y: a.y, life: dur, topLayer: true, data: { left: amt, pop: 0 }, update(e, w) {
    if (gone(a)) { e.t = e.life; return; }
    e.x = a.x; e.y = a.y;
    const left = Math.min(e.data.left, Math.max(0, a.shield || 0));
    if (left <= 0 && e.data.left > 0) {
      e.data.left = 0; e.t = Math.max(e.t, e.life - 0.25);
      w.particles.burst('holy', a.x, a.y - (a.height || 100) * 0.5, 8, { colors: [F.main, '#ffffff'], r: 30 });
    } else e.data.left = left;
  }, render(e, ctx) {
    if (gone(a)) return;
    const h = a.height || 100, k = Math.min(1, e.t * 6) * Math.min(1, (e.life - e.t) * 4), str = Math.max(0.25, e.data.left / amt);
    if (k <= 0) return;
    const cx = a.x, cy = a.y - h * 0.48, rx = Math.max(46, h * 0.46), ry = h * 0.62;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(F.main, 0.07 * k * str);
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(F.main, 0.5 * k * str); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.45 * k * str); ctx.lineWidth = 2;
    const sw = e.t * 2.2;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.96, ry * 0.96, 0, sw, sw + 1.1); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.96, ry * 0.96, 0, sw + Math.PI, sw + Math.PI + 0.7); ctx.stroke();
    // three little fireflies guarding the ward
    for (let i = 0; i < 3; i++) {
      const q = e.t * 2.6 + (i * TAU) / 3;
      drawFirefly(ctx, cx + Math.cos(q) * rx * 1.02, cy + Math.sin(q) * ry * 0.4, 1.05, e.t + i, F, 0.9 * k, Math.sin(q) > 0 ? 1 : -1);
    }
    ctx.restore();
  }, end() {
    if (a._celWard === fx) a._celWard = null;
    if (fx.data.left > 0) a.shield = Math.max(0, (a.shield || 0) - fx.data.left);
    fx.data.left = 0;
  } });
  a._celWard = fx;
  return fx;
}
/** A curved ribbon of golden light from Alice's hand to an ally, with fireflies streaming along it. */
function blessBeam(world, p, a, sx, sy, F, delay) {
  const life = 0.55 + delay;
  return spawnEffect(world, { x: a.x, y: a.y, life, topLayer: true, render(e, ctx) {
    if (gone(a) && a !== p) return;
    const t = e.t - delay;
    if (t < 0) return;
    const k = Math.min(1, t / 0.16), fade = Math.min(1, (life - e.t) / 0.25);
    const tx = a.x, ty = a.y - (a.height || 100) * 0.55;
    const mx = (sx + tx) / 2, my = Math.min(sy, ty) - 70 - Math.abs(tx - sx) * 0.15;
    const pt = (u) => { const v = 1 - u; return [v * v * sx + 2 * v * u * mx + u * u * tx, v * v * sy + 2 * v * u * my + u * u * ty]; };
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = rgba(pass ? '#ffffff' : F.main, (pass ? 0.7 : 0.45) * fade);
      ctx.lineWidth = pass ? 2.5 : 9;
      ctx.beginPath();
      for (let i = 0; i <= 18; i++) { const [x, y] = pt((i / 18) * k); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const u = ((t * 1.8 + i * 0.25) % 1) * k, [x, y] = pt(u);
      drawFirefly(ctx, x, y + Math.sin(t * 20 + i) * 4, 1.2, t + i, F, fade, tx > sx ? -1 : 1);
    }
    if (k >= 1) glow(ctx, tx, ty, 50, F.main, 0.3 * fade);
    ctx.restore();
  } });
}

// ================================================================== Alice: Firefly Tempest
function fireflyTempest(world, p, x, y, b, F) {
  const R = b.r, N = b.swarm || 64, CZ = 300;
  const tEnd = b.gather + b.waves * b.gap, life = tEnd + 1.0;
  const src = world.addLightSource ? world.addLightSource({ x, y, r: R, life: tEnd + 0.4, visual: false, color: F.main }) : null;
  const m = handPos(p, p.aimAngle != null ? p.aimAngle : 0);
  const flies = [];
  for (let i = 0; i < N; i++) {
    const fromHero = i < N * 0.42, a = Math.random() * TAU, d = R * rnd(1.0, 1.6);
    flies.push({
      sx: fromHero ? m.x + rnd(-10, 10) : x + Math.cos(a) * d, sy: fromHero ? m.y + rnd(-8, 8) : y + Math.sin(a) * d * 0.75, sz: fromHero ? m.z : rnd(30, 160),
      ca: Math.random() * TAU, cr: R * Math.sqrt(rnd(0.02, 0.55)), cz: CZ + rnd(-60, 60), cs: rnd(0.7, 1.6) * (Math.random() < 0.5 ? -1 : 1),
      delay: fromHero ? (i / (N * 0.42)) * 0.3 : rnd(0, 0.25), s: rnd(0.75, 1.35), ph: Math.random() * 10,
      x: 0, y: 0, z: 0, px: 0, py: 0, dive: null, out: rnd(0, TAU),
    });
  }
  const cloudPos = (f, t) => {
    const q = f.ca + t * f.cs * 0.9, wob = Math.sin(t * 2.3 + f.ph);
    return { x: x + Math.cos(q) * f.cr * (1 + 0.08 * wob), y: y + Math.sin(q) * f.cr * 0.55, z: f.cz + wob * 16 };
  };
  const place = (f, t) => {
    f.px = f.x; f.py = f.y - f.z;
    if (f.dive) {
      const D = f.dive, u = (t - D.t0) / D.dur;
      if (u < 1) {
        const e = easeInCubic(Math.min(1, Math.max(0, u)));
        if (D.e && liveFoe(D.e)) { D.tx = D.e.x; D.ty = D.e.y; D.tz = (D.e.height || 80) * 0.4; }
        f.x = lerp(D.fx, D.tx, e); f.y = lerp(D.fy, D.ty, e); f.z = lerp(D.fz, D.tz, e);
        return;
      }
      const back = (t - D.t0 - D.dur) / 0.45;
      if (back < 1) {
        const c = cloudPos(f, t), e = easeOutCubic(back);
        f.x = lerp(D.tx, c.x, e); f.y = lerp(D.ty, c.y, e); f.z = lerp(D.tz, c.z, e) + Math.sin(back * Math.PI) * 30;
        return;
      }
      f.dive = null;
    }
    if (t < b.gather + f.delay) {
      const c = cloudPos(f, t), u = Math.max(0, (t - f.delay) / b.gather), e = easeOutCubic(Math.min(1, u));
      f.x = lerp(f.sx, c.x, e); f.y = lerp(f.sy, c.y, e); f.z = lerp(f.sz, c.z, e) + Math.sin(u * Math.PI) * 70;
      return;
    }
    if (t > tEnd + 0.15) {
      // scatter: drift outward + up and fade
      const c = cloudPos(f, t), u = (t - tEnd - 0.15) / 0.85;
      f.x = c.x + Math.cos(f.out) * u * 220; f.y = c.y + Math.sin(f.out) * u * 120; f.z = c.z + u * 160;
      return;
    }
    const c = cloudPos(f, t); f.x = c.x; f.y = c.y; f.z = c.z;
  };
  for (const f of flies) { f.x = f.sx; f.y = f.sy; f.z = f.sz; f.px = f.x; f.py = f.y - f.z; }
  world.fx.flashScreen('#fff4c0', 0.18, 0.12);
  world.fx.light(m.x, m.y - m.z, 260, F.main, 0.5, 0.9);
  sfx(world, 'holy', x, { pitch: 1.35, vol: 0.6 }); sfx(world, 'blessing', x, { pitch: 1.25, vol: 0.5 });
  return spawnEffect(world, { x, y, life, data: { wave: 0, hits: [], pulse: 0 }, update(e, w, dt) {
    const d = e.data, t = e.t;
    for (const f of flies) place(f, t);
    // waves: pick divers (one per monster inside first, then random spots), then land them together
    if (d.wave < b.waves && t >= b.gather + d.wave * b.gap) {
      const tw = b.gather + d.wave * b.gap, dur = TN('celeste', 'ult', 'diveT');
      d.wave++;
      const foes = w.enemiesInRadius(x, y, R).filter(liveFoe);
      const free = flies.filter((f) => !f.dive);
      const n = Math.min(free.length, Math.max(b.divers || 14, foes.length));
      for (let i = 0; i < n; i++) {
        const f = free.splice(Math.floor(Math.random() * free.length), 1)[0];
        const tgt = foes[i] || null, a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * R * 0.92;
        f.dive = { t0: tw + Math.random() * 0.06, dur, fx: f.x, fy: f.y, fz: f.z, e: tgt,
          tx: tgt ? tgt.x : x + Math.cos(a) * rr, ty: tgt ? tgt.y : y + Math.sin(a) * rr * 0.9, tz: tgt ? (tgt.height || 80) * 0.4 : 4 };
      }
      d.hits.push(tw + dur + TN('celeste', 'ult', 'hitDelay'));
      sfx(w, 'arrow', x, { pitch: 2.6 + Math.random() * 0.3, vol: 0.3 });
    }
    while (d.hits.length && t >= d.hits[0]) {
      d.hits.shift(); d.pulse = 1;
      const hs = hitCircle(w, p, x, y, R, b.dmg, { kind: 'holy', isUlt: true, knockback: TN('celeste', 'ult', 'knockback'), flash: 0.08 });
      for (const a of alliesOf(w)) if (Math.hypot(a.x - x, a.y - y) <= R) heal(w, a, a.maxHp * (b.heal || 0.03), p);
      for (const f of flies) if (f.dive && Math.abs(t - f.dive.t0 - f.dive.dur) < 0.1) {
        w.particles.burst('spark', f.dive.tx, f.dive.ty - f.dive.tz, 3, { colors: [F.main, F.alt, '#ffffff'], speed: 0.8 });
      }
      for (const en of hs) w.fx.ring(en.x, en.y, 6, 46, F.fly || F.main, 0.25, 3);
      w.fx.ring(x, y, R * 0.3, R, F.fly || F.main, 0.4, 5);
      w.fx.light(x, y - 30, R * 1.6, F.main, 0.25, 0.5);
      if (hs.length) w.shake(2 + Math.min(4, hs.length * 0.5), 0.12);
      sfx(w, 'holy', x, { pitch: 1.7 + Math.random() * 0.3, vol: 0.35 });
    }
    d.pulse = Math.max(0, d.pulse - dt * 3);
  }, ground(e, ctx) {
    const k = Math.min(1, e.t / Math.max(0.1, b.gather)) * Math.min(1, (life - e.t) * 1.6);
    if (k <= 0) return;
    const pu = e.data.pulse;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 8, x, y, R);
    g.addColorStop(0, rgba(F.main, (0.3 + 0.25 * pu) * k)); g.addColorStop(0.6, rgba(F.violet || F.dark, 0.12 * k)); g.addColorStop(1, rgba(F.main, 0.04 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.9, 0, 0, TAU); ctx.fill();
    ctx.restore();
    zoneDisc(ctx, x, y, R, F.main, 0.7 * k, 4);
    runeRing(ctx, x, y, R * 0.88, e.t * 0.5, F.main, 0.75 * k, 18);
    runeRing(ctx, x, y, R * 0.55, -e.t * 0.8, F.violet || '#ffffff', 0.55 * k, 10);
  }, top(e, ctx) {
    const t = e.t, k = Math.min(1, t * 3) * Math.min(1, (life - t) * 1.6);
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // the swarm's own haze in the sky + a soft light shaft onto the field
    const hz = Math.min(1, Math.max(0, (t - b.gather * 0.5) / b.gather)) * (t > tEnd ? Math.max(0, 1 - (t - tEnd) / 0.8) : 1);
    const fly = F.fly || F.main;
    if (hz > 0) {
      // luminous nebula + three slowly turning spiral arms of light where the swarm hovers
      glow(ctx, x, y - CZ, R * 1.15, F.violet || F.main, 0.3 * hz);
      glow(ctx, x, y - CZ, R * 0.75, fly, 0.26 * hz);
      ctx.save(); ctx.translate(x, y - CZ); ctx.scale(1, 0.55); ctx.lineCap = 'round';
      for (let arm = 0; arm < 3; arm++) {
        const a0 = t * 1.3 + (arm * TAU) / 3;
        for (let pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = rgba(pass ? '#fffbe0' : arm % 2 ? fly : F.violet || F.main, (pass ? 0.25 : 0.28) * hz);
          ctx.lineWidth = pass ? 2 : 10;
          ctx.beginPath();
          for (let i = 0; i <= 20; i++) { const u = i / 20, a = a0 + u * 3.2, rr = R * (0.12 + 0.75 * u); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          ctx.stroke();
        }
      }
      ctx.restore();
      // a soft shaft of light from the swarm onto the field, flaring on every dive
      ctx.save(); ctx.translate(x, y - CZ * 0.5); ctx.scale(0.5, 1);
      const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, CZ * 0.62);
      sg.addColorStop(0, rgba(F.main, (0.08 + 0.2 * e.data.pulse) * hz)); sg.addColorStop(1, rgba(F.main, 0));
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, CZ * 0.62, 0, TAU); ctx.fill();
      ctx.restore();
    }
    const fade = t > tEnd + 0.15 ? Math.max(0, 1 - (t - tEnd - 0.15) / 0.85) : 1;
    ctx.lineCap = 'round';
    for (const f of flies) {
      if (t < f.delay * 0.5) continue;
      const fx = f.x, fy = f.y - f.z, diving = !!f.dive, mv = Math.hypot(fx - f.px, fy - f.py);
      if (mv > 4) {
        // comet tail (yellow-green fading into the dark), hot core while diving
        const k = diving ? 3.2 : 2, tx = fx - (fx - f.px) * k, ty = fy - (fy - f.py) * k;
        const g = ctx.createLinearGradient(tx, ty, fx, fy);
        g.addColorStop(0, rgba(fly, 0)); g.addColorStop(1, rgba(fly, (diving ? 0.85 : 0.45) * fade));
        ctx.strokeStyle = g; ctx.lineWidth = diving ? 6 : 3;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(fx, fy); ctx.stroke();
        if (diving) {
          ctx.strokeStyle = rgba('#fffbe0', 0.7 * fade); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(fx - (fx - f.px) * 1.2, fy - (fy - f.py) * 1.2); ctx.lineTo(fx, fy); ctx.stroke();
        }
      }
      const tw = 0.75 + 0.25 * Math.sin(t * 9 + f.ph * 3);
      drawFirefly(ctx, fx, fy, f.s * (diving ? 1.6 : 1.25), t + f.ph, F, tw * fade, fx > f.px ? -1 : 1);
    }
    ctx.restore();
  }, lights(e, L) {
    const k = Math.min(1, (life - e.t) * 1.6);
    L.add(x, y - 30, R * 1.35, { color: F.main, intensity: (0.7 + 0.3 * e.data.pulse) * k, glow: 0.35 });
    L.add(x, y - CZ, R * 0.9, { color: F.main, intensity: 0.35 * k, glow: 0.2 });
  }, end(e, w) {
    if (src && w.removeLightSource) w.removeLightSource(src);
  } });
}

// ================================================================== Isabel: Wildroot Grasp
const BARK = '#5f3d1e', BARK_D = '#241406', BARK_L = '#8e6236';
/** Fill a tapered ribbon along a spine (w0 at the base -> w1 at the tip), `off` shifts it sideways (highlights). */
function ribbon(ctx, pts, w0, w1, off = 0) {
  const n = pts.length;
  if (n < 2) return;
  const L = [], Rt = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)];
    let nx = -(c[1] - a[1]), ny = c[0] - a[0];
    const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const w = (w0 + (w1 - w0) * (i / (n - 1))) / 2, ox = pts[i][0] + nx * off * w, oy = pts[i][1] + ny * off * w;
    L.push(ox + nx * w, oy + ny * w); Rt.push(ox - nx * w, oy - ny * w);
  }
  ctx.beginPath(); ctx.moveTo(L[0], L[1]);
  for (let i = 2; i < L.length; i += 2) ctx.lineTo(L[i], L[i + 1]);
  for (let i = Rt.length - 2; i >= 0; i -= 2) ctx.lineTo(Rt[i], Rt[i + 1]);
  ctx.closePath(); ctx.fill();
}
/** Spine of a root. Free roots rise from (ax, ay) and curl into a hook at the tip (curvature grows toward the tip,
 *  swaying); grabbing roots arc from behind the monster onto its waist. */
function rootSpine(r, t) {
  const pts = [], N = 22;
  if (r.e || r.held) {
    const tx = r.lx + r.side * (r.lr || 20) * 0.9, ty = r.ly - r.lh * 0.36;
    const c1x = r.ax + (tx - r.ax) * 0.15 - r.side * 30, c1y = r.ay - r.lh * 0.9 - 30;
    const c2x = tx - r.side * 10, c2y = ty - r.lh * 0.55;
    for (let i = 0; i <= N; i++) {
      const u = i / N, v = 1 - u;
      pts.push([v * v * v * r.ax + 3 * v * v * u * c1x + 3 * v * u * u * c2x + u * u * u * tx,
        v * v * v * r.ay + 3 * v * v * u * c1y + 3 * v * u * u * c2y + u * u * u * ty]);
    }
    return pts;
  }
  let x = r.ax, y = r.ay;
  const ds = r.len / N, sway = Math.sin(t * 2.1 + r.ph) * 0.18;
  pts.push([x, y]);
  for (let i = 1; i <= N; i++) {
    const u = i / N, th = -Math.PI / 2 + r.lean + r.cd * (0.5 * u + 3.6 * u * u * u) + sway * u + (r.wig || 0) * Math.sin(u * Math.PI * 2) * 0.55;
    x += Math.cos(th) * ds; y += Math.sin(th) * ds * (u < 0.65 ? 1 : 0.9);
    pts.push([x, y]);
  }
  return pts;
}
/** One glowing root: dark outline, bark body, light edge, thorns, a few leaves, a pulsing sap vein and a glowing bud;
 *  grabbing roots also coil twice around the monster's body (front halves, drawn over it). */
function drawRoot(ctx, r, grow, t, F) {
  if (grow <= 0.02) return;
  const all = rootSpine(r, t), n = Math.max(2, Math.round(all.length * Math.min(1, grow)));
  const pts = all.slice(0, n), W = r.w, w1 = 2 + (W - 2) * (1 - n / all.length) * 0.3;
  ctx.save();
  // churned earth where it broke out
  ctx.fillStyle = 'rgba(30,18,6,0.55)'; ctx.beginPath(); ctx.ellipse(r.ax, r.ay + 2, W * 1.3, W * 0.45, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = BARK_D; ribbon(ctx, pts, W + 6, w1 + 4);
  ctx.fillStyle = BARK; ribbon(ctx, pts, W, w1);
  ctx.fillStyle = BARK_L; ribbon(ctx, pts, W * 0.32, w1 * 0.3, 0.45);
  // thorns + leaves along the spine
  for (let i = 3; i < n - 1; i += 3) {
    const [px, py] = pts[i], [qx, qy] = pts[i + 1], dx = qx - px, dy = qy - py, l = Math.hypot(dx, dy) || 1, sd = (i / 3) % 2 ? 1 : -1;
    const nx = (-dy / l) * sd, ny = (dx / l) * sd, w = W * (1 - i / all.length) * 0.5 + 2;
    ctx.fillStyle = BARK_D;
    ctx.beginPath(); ctx.moveTo(px + nx * w - dx / l * 4, py + ny * w - dy / l * 4); ctx.lineTo(px + nx * (w + 9) + dx / l * 5, py + ny * (w + 9) + dy / l * 5); ctx.lineTo(px + nx * w + dx / l * 5, py + ny * w + dy / l * 5); ctx.closePath(); ctx.fill();
    if (i % 6 === 0) {
      ctx.fillStyle = '#4f9a2a'; ctx.strokeStyle = '#1f3a0e'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(px - nx * (w + 8), py - ny * (w + 8), 9, 4.2, Math.atan2(-ny, -nx) + Math.sin(t * 3 + i) * 0.2, 0, TAU); ctx.fill(); ctx.stroke();
    }
  }
  // coils around the grabbed monster
  const grabbed = (r.e || r.held) && n >= all.length;
  if (grabbed) {
    const rx = Math.max(24, (r.lr || 20) * 1.15);
    for (let j = 0; j < 2; j++) {
      const cy = r.ly - r.lh * (0.2 + j * 0.2), ry = rx * 0.38, lw = 11 - j * 3;
      ctx.lineCap = 'round';
      ctx.strokeStyle = BARK_D; ctx.lineWidth = lw + 5;
      ctx.beginPath(); ctx.ellipse(r.lx, cy, rx, ry, 0, 0.05, Math.PI - 0.05); ctx.stroke();
      ctx.strokeStyle = BARK; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.ellipse(r.lx, cy, rx, ry, 0, 0.05, Math.PI - 0.05); ctx.stroke();
      ctx.strokeStyle = BARK_L; ctx.lineWidth = lw * 0.3;
      ctx.beginPath(); ctx.ellipse(r.lx, cy - lw * 0.2, rx, ry, 0, 0.3, Math.PI - 0.3); ctx.stroke();
    }
  }
  // glowing sap vein + bud
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const pulse = 0.65 + 0.35 * Math.sin(t * 6 + r.ph);
  ctx.strokeStyle = rgba(F.main, 0.75 * pulse); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.35 * pulse); ctx.lineWidth = 1.2; ctx.stroke();
  if (grabbed) {
    for (let j = 0; j < 2; j++) {
      const rx = Math.max(24, (r.lr || 20) * 1.15), cy = r.ly - r.lh * (0.2 + j * 0.2);
      ctx.strokeStyle = rgba(F.main, 0.8 * pulse); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(r.lx, cy, rx, rx * 0.38, 0, 0.35, Math.PI - 0.35); ctx.stroke();
    }
    glow(ctx, r.lx, r.ly - r.lh * 0.3, r.lh * 0.55, F.main, 0.25 * pulse);
  }
  const [bx, by] = pts[n - 1];
  glow(ctx, bx, by, 18 + 8 * pulse, F.main, 0.7);
  ctx.fillStyle = rgba(F.bloom || '#fff2c8', 0.9); ctx.beginPath(); ctx.arc(bx, by, 3, 0, TAU); ctx.fill();
  glow(ctx, r.ax, r.ay - 4, W * 2.2, F.main, 0.35 * pulse);
  ctx.restore();
}
function wildroots(world, p, x, y, b, F) {
  const R = b.r, tel = b.tel || 0.35, life = tel + b.dur + 0.5;
  const veins = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + rnd(-0.12, 0.12), pts = [[0, 0]];
    let px = 0, py = 0, ang = a;
    const len = R * rnd(0.75, 1.0), steps = 6;
    for (let s = 1; s <= steps; s++) { ang += rnd(-0.35, 0.35); px += Math.cos(ang) * len / steps; py += Math.sin(ang) * len / steps * 0.9; pts.push([px, py]); }
    veins.push({ pts, w: rnd(2.5, 5) });
  }
  const roots = [];
  world.fx.light(x, y - 20, R * 1.6, F.main, tel + 0.1, 0.6);
  sfx(world, 'curse', x, { pitch: 1.6, vol: 0.35 });
  return spawnEffect(world, { x, y, life, data: { burst: false, tick: 0, n: 0 }, update(e, w, dt) {
    const d = e.data, t = e.t;
    if (t < tel) {
      if (Math.random() < dt * 40) { const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * R; w.particles.emit('dust', x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9, { n: 1 }); }
      return;
    }
    if (!d.burst) {
      d.burst = true;
      const hs = hitCircle(w, p, x, y, R, b.dmg, { kind: 'phys', stun: b.stun, isUlt: true, heavy: true, knockback: 0 });
      const cap = b.roots || 16;
      // one root bursts up behind every grabbed monster and coils around it; the rest curl up around the field
      for (const en of hs.slice(0, cap)) {
        const side = Math.random() < 0.5 ? -1 : 1, off = (en.r || 20) + rnd(34, 52);
        roots.push({ ax: en.x - side * off, ay: en.y - rnd(6, 16), side, e: en, lx: en.x, ly: en.y, lh: en.height || 80, lr: en.r || 20,
          len: 0, lean: 0, cd: side, w: rnd(17, 22), ph: Math.random() * 10, born: t + Math.random() * 0.08 });
      }
      const heroes = alliesOf(w);
      for (let i = roots.length; i < cap; i++) {
        let ax = x, ay = y;
        for (let k = 0; k < 6; k++) {   // not right under a hero (the roots draw over actors)
          const a = Math.random() * TAU, rr = R * Math.sqrt(rnd(0.05, 0.9));
          ax = x + Math.cos(a) * rr; ay = y + Math.sin(a) * rr * 0.9;
          if (!heroes.some((h) => Math.abs(h.x - ax) < 70 && ay - h.y < 40 && h.y - ay < 120)) break;
        }
        const cd = Math.random() < 0.5 ? -1 : 1;
        roots.push({ ax, ay, e: null, len: rnd(85, 190), lean: rnd(-0.3, 0.3) - cd * 0.25, wig: Math.random() < 0.4 ? rnd(-1, 1) : 0,
          cd: cd * rnd(0.7, 1.2), w: rnd(12, 20), ph: Math.random() * 10, born: t + Math.random() * 0.15 });
      }
      roots.sort((u, v) => u.ay - v.ay);   // back to front
      w.fx.flashScreen('#d8ffb0', 0.2, 0.18);
      w.fx.ring(x, y, 20, R * 1.1, F.main, 0.5, 14);
      w.fx.ring(x, y, 10, R * 0.75, F.bloom || '#fff2c8', 0.4, 6);
      w.fx.light(x, y - 40, R * 2.4, F.main, 0.6, 1);
      w.fx.decal(x, y, R * 0.85, 'rgba(30,22,10,0.35)', b.dur + 1);
      w.particles.burst('debris', x, y, 22, { r: R * 0.6 });
      w.particles.burst('dust', x, y, 18, { r: R * 0.7 });
      w.particles.burst('confetti', x, y - 30, 18, { colors: [F.main, '#5aa02a', F.bloom || '#fff2c8'], r: R * 0.5 });
      w.shake(11, 0.32); if (hs.length) w.hitstop(0.07);
      sfx(w, 'hit_heavy', x, { pitch: 0.5, vol: 0.9 }); sfx(w, 'explosion', x, { pitch: 0.75, vol: 0.4 });
      for (const en of hs) impactFx(w, en.x, en.y - (en.height || 80) * 0.4, F.main, 1.1);
      d.tick = b.tick;
    }
    // grabbed monsters: the root follows them while they live (stunned ones barely move)
    for (const r of roots) if (r.e) {
      if (liveFoe(r.e) && Math.hypot(r.e.x - r.ax, r.e.y - r.ay) < 170) { r.lx = r.e.x; r.ly = r.e.y; }
      else { r.e = null; r.len = 95; r.lean = r.side * 0.35; r.cd = r.side; }   // let go: curl up where it stands
    }
    if (t > tel + b.dur) return;
    d.tick -= dt;
    if (d.tick <= 0) {
      d.tick += b.tick;
      const hs = hitCircle(w, p, x, y, R, b.tickDmg, { kind: 'phys', isUlt: true, slow: { amt: b.slow, dur: TN('briar', 'ult', 'slowDur') }, noFx: true, silent: true });
      for (const en of hs) w.particles.burst('spark', en.x, en.y - (en.height || 80) * 0.3, 2, { colors: [F.main, F.bloom || '#ffffff'], speed: 0.6 });
    }
    if (Math.random() < dt * 22) { const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * R; w.particles.emit('mote', x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.9 - 10, { n: 1, colors: [F.main, F.bloom || '#fff2c8'] }); }
  }, ground(e, ctx) {
    const t = e.t, kin = t < tel ? t / tel : 1, k = Math.min(1, (life - t) * 2.2);
    if (k <= 0) return;
    const burst = t >= tel ? Math.max(0, 1 - (t - tel) * 3) : 0;
    ctx.save();
    // dark churned earth
    ctx.fillStyle = rgba('#1e1408', 0.28 * kin * k);
    ctx.beginPath(); ctx.ellipse(x, y, R * kin, R * 0.9 * kin, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 6, x, y, R);
    g.addColorStop(0, rgba(F.main, (0.22 + 0.4 * burst) * k)); g.addColorStop(0.7, rgba(F.main, 0.08 * k)); g.addColorStop(1, rgba(F.main, 0.18 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.9, 0, 0, TAU); ctx.fill();
    // glowing root veins cracking outward
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const v of veins) {
      const n = Math.max(1, Math.round((v.pts.length - 1) * kin));
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = rgba(pass ? '#ffffff' : F.main, (pass ? 0.35 : 0.6) * k * (0.75 + 0.25 * Math.sin(t * 5 + v.w)));
        ctx.lineWidth = pass ? 1.5 : v.w;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let i = 1; i <= n; i++) ctx.lineTo(x + v.pts[i][0], y + v.pts[i][1]);
        ctx.stroke();
      }
    }
    ctx.restore();
    zoneDisc(ctx, x, y, R, F.main, 0.65 * k, 5);
    runeRing(ctx, x, y, R * 0.93, t * 0.35, F.main, 0.55 * k, 20);
  }, top(e, ctx) {
    const t = e.t;
    if (t < tel) return;
    const out = Math.min(1, (life - 0.1 - t) / 0.4);
    for (const r of roots) {
      const g = Math.min(1, Math.max(0, (t - r.born) / 0.22)) * Math.max(0, out);
      drawRoot(ctx, r, easeOutBack(g) > 1 ? 1 : easeOutBack(g), t, F);
    }
  }, lights(e, L) {
    if (e.t < tel) return;
    const k = Math.min(1, (life - e.t) * 2);
    L.add(x, y - 30, R * 1.4, { color: F.main, intensity: 0.75 * k, glow: 0.35 });
  } });
}

// ================================================================== abilities
export const ABILITIES_V8_NATURE = {
  // ---------------------------------------------------------------- Alice (Court Mage, acolyte)
  celeste_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * (n - 1) * TN('celeste', 'basic', 'spreadDeg') * DEG : 0), m = handPos(p, a);
      world.add(new FireflyBolt({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, F, speed: b.speed, dmg: b.dmg, homing: b.homing,
        color: F.main, glow: 120, kind: 'holy', life: b.range / b.speed, radius: TN('celeste', 'basic', 'boltRadius'),
        onHit(w, t, pr) {
          w.particles.burst('spark', pr.x, pr.y - pr.z, 5, { colors: [F.main, F.alt, '#ffffff'], speed: 0.8 });
          w.fx.light(pr.x, pr.y - pr.z, 110, F.main, 0.15, 0.7);
        } }));
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.7);
    sfx(world, 'holy', p.x, { vol: 0.3, pitch: 1.8 + Math.random() * 0.15 });
  } },
  celeste_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, pc = powerCurve(p);
    const m = handPos(p, aim.angle), sx = m.x, sy = m.y - m.z;
    const list = alliesOf(world).filter((a) => Math.hypot(a.x - p.x, a.y - p.y) <= b.r)
      .sort((u, v) => u.hp / u.maxHp - v.hp / v.maxHp).slice(0, b.links || 3);
    if (!list.length) list.push(p);
    list.forEach((a, i) => {
      heal(world, a, b.heal * pc, p);
      if (a.sanity != null) a.sanity = Math.min(100, a.sanity + b.sanity);
      lightWard(world, a, Math.round(b.ward * pc), b.wardDur, F);
      if (a !== p) blessBeam(world, p, a, sx, sy, F, i * 0.07);
      const hy = a.y - (a.height || 100) * 0.55;
      world.particles.burst('heal', a.x, hy, 6, { r: 22 });
      world.particles.burst('holy', a.x, hy - 20, 3, { colors: [F.main, F.alt], r: 18 });
    });
    world.fx.ring(p.x, p.y, 20, 140, F.main, 0.4, 6);
    world.fx.light(sx, sy, 300, F.main, 0.45, 0.6);
    world.particles.burst('holy', sx, sy, 10, { colors: [F.main, '#ffffff', F.violet || F.alt], r: 16 });
    spawnEffect(world, { x: p.x, y: p.y, life: 0.5, ground(e, ctx) {
      const k = e.t / 0.5;
      zoneDisc(ctx, p.x, p.y, 40 + 110 * easeOutCubic(k), F.main, 1 - k, 4);
    } });
    sfx(world, 'heal', p.x, { pitch: 1.15 }); sfx(world, 'blessing', p.x, { pitch: 1.5, vol: 0.4 });
    const v = p.hero.voice;
    if (v && v.bless && Math.random() < 0.35) p.say(v.bless, 1.5);
  } },
  celeste_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 3; p.poseT = 0.4;
    const v = p.hero.voice;
    if (v && v.swarm) p.say(v.swarm, 1.8, true);
    fireflyTempest(world, p, aim.x, aim.y, b, F);
  } },

  // ---------------------------------------------------------------- Isabel (Forest Druid, mage)
  briar_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * (n - 1) * TN('briar', 'basic', 'spreadDeg') * DEG : 0), m = handPos(p, a);
      world.add(new SeedBolt({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, F, speed: b.speed, dmg: b.dmg,
        color: F.alt, glow: 110, kind: 'fire', life: b.range / b.speed, radius: TN('briar', 'basic', 'boltRadius'), hitOpts: { burn: { dps: b.burnDps, dur: b.burnDur } },
        onHit(w, t, pr) {
          w.particles.burst('confetti', pr.x, pr.y - pr.z, 4, { colors: [F.main, '#5aa02a', F.bloom || '#fff2c8'], r: 10 });
          w.particles.burst('spark', pr.x, pr.y - pr.z, 4, { colors: [F.alt, '#ffd25a', '#ffffff'], speed: 0.8 });
        } }));
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.alt, 0.8);
    sfx(world, 'fire', p.x, { vol: 0.3, pitch: 1.5 + Math.random() * 0.15 });
  } },
  briar_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    const pt = skillPoint(p, aim, b.reach);
    let bear = bearOf(world, p);
    if (!bear && p.hero.companion) bear = world.add(new BearCompanion(p, p.hero.companion));
    if (bear) bear.leapTo(world, pt.x, pt.y, b);
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, -Math.PI / 2, F.main, 1.1);
    world.particles.burst('mote', m.x, m.y - m.z, 6, { colors: [F.main, F.bloom || '#fff2c8'], r: 14 });
    world.fx.ring(p.x, p.y, 10, 90, F.main, 0.35, 4);
    sfx(world, 'blessing', p.x, { pitch: 0.9, vol: 0.35 });
    const v = p.hero.voice;
    if (v && v.leap && Math.random() < 0.4) p.say(v.leap, 1.4);
  } },
  briar_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 2; p.poseT = 0.45;
    const v = p.hero.voice;
    if (v && v.roots) p.say(v.roots, 1.8, true);
    world.shake(4, 0.2);
    wildroots(world, p, aim.x, aim.y, b, F);
  } },
};
