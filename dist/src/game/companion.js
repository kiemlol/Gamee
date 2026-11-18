// V5 hero companions — Milo's bird Pip (HEROES.milo.pip numbers). A companion is NOT a pet: it is spawned for every
// hero whose data has `pip` (players, CPU bots, summons, yellow-flag spirits), never counts as the equipped pet (Milo can
// still bring Mochi & co.), is untargetable and not solid. Pip orbits above Milo's shoulder, flaps after him, and every
// `rate` s (faster with Milo's ASPD buffs) shoots a small glowing pellet (HeroProjectile style 'pellet', source = Milo,
// so ATK / level / gear / monster DEF all apply through combat.js) at the nearest monster within `range`.
// Art 'pets/pip_0..3' = hover, fly, windup, shoot (placeholder bird when missing).
//   spawnCompanions(world)   companions for everyone in world.players + world.allies who needs one (idempotent)
//   watchCompanions(world)   one invisible effect that re-runs spawnCompanions every 0.5 s (spirits / late joiners)
//   drawPip(ctx, x, y, h, frame, flip, t)  shared drawing (rooms, hero screen, camp)
import { Entity, spawnEffect } from './entity.js';
import { assets } from '../core/assets.js';
import { drawSprite, drawShadow, glow, rgba } from '../core/render.js';
import { HeroProjectile, sfx } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const TAU = Math.PI * 2;
export const PIP_FRAMES = { hover: 0, fly: 1, windup: 2, shoot: 3 };

/** Hovering flap cycle (art 'pets/pip_flap_0..3' = wings up, level, down, half-up), ping-pong free 4-step loop. */
const FLAP_FPS = { 0: 9, 1: 14 };   // idle hover / fast flight

/** Pip frame (sprite, or a round yellow placeholder bird). Sprite faces right; flip mirrors it.
 *  Frames 0 (hover) and 1 (fly) play the flap cycle with a body bob + tilt synced to the wingbeat. */
export function drawPip(ctx, x, y, h, frame = 0, flip = false, t = 0, alpha = 1) {
  if ((frame === 0 || frame === 1) && assets.has('pets/pip_flap_0')) {
    const fps = FLAP_FPS[frame], ph = t * fps, k = Math.floor(ph) % 4;
    // downstroke (frame 2) lifts the body, upstroke lets it sink a little
    const lift = [0, -0.035, -0.06, -0.02][k] * h, wob = Math.sin(ph * Math.PI * 0.5) * 0.04;
    const tilt = (frame === 1 ? 0.12 : 0.03) * (flip ? -1 : 1);
    drawSprite(ctx, `pets/pip_flap_${k}`, x, y + lift, { h, flip, alpha, rot: tilt + wob * 0.5, sy: 1 + wob * 0.5, sx: 1 - wob * 0.3 });
    return;
  }
  const id = `pets/pip_${frame}`;
  if (assets.has(id)) { drawSprite(ctx, id, x, y, { h, flip, alpha }); return; }
  const r = h * 0.3, cy = y - h * 0.45;
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.translate(x, cy); if (flip) ctx.scale(-1, 1);
  ctx.lineWidth = Math.max(2, h * 0.04); ctx.strokeStyle = '#4a2a06';
  const flap = frame === 1 ? Math.sin(t * 30) : 0.3;
  ctx.fillStyle = '#ffb02a';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(-r * 0.2, -r * 0.1 * s, r * 0.9, r * (0.35 + 0.25 * flap), -0.6 * s * (1 + flap * 0.4), 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(r * 0.85, -r * 0.1); ctx.lineTo(r * 1.45, r * 0.08); ctx.lineTo(r * 0.85, r * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1a0d06'; ctx.beginPath(); ctx.arc(r * 0.42, -r * 0.25, r * 0.13, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4a6a2a'; ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.95, r * 0.55, r * 0.22, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}

const liveFoe = (e) => !e.dead && !e._killed && !e.untargetable && e.hp > 0;

export class Companion extends Entity {
  constructor(owner, def) {
    super({ kind: 'effect', x: owner.x - (owner.facing || 1) * 50, y: owner.y + 4, r: 6 });
    this.owner = owner; this.def = def;
    this.solid = false; this.untargetable = true; this.ignoreCount = true; this.isCompanion = true; this.companionId = 'pip';
    this.z = (owner.height || 110) * 0.9; this.t = Math.random() * 3; this.facing = owner.facing || 1;
    this.cd = TN('milo', 'companion', 'firstCdMin') + Math.random() * TN('milo', 'companion', 'firstCdRand'); this.state = 'hover'; this.stateT = 0; this.target = null; this.orbit = Math.random() * TAU;
    this.vx = 0; this.vy = 0; this.leaving = 0; this.sortBias = 12;
  }
  /** Beak position in the air (ground x/y + height). */
  beak() { return { x: this.x + this.facing * this.h() * 0.34, y: this.y + 2, z: this.z + this.h() * 0.42 }; }
  h() { return Math.max(44, ((this.owner && this.owner.height) || 108) * 0.5); }
  update(dt, world) {
    const o = this.owner;
    this.t += dt;
    if (this.leaving > 0 || !o || o.out || (o.dead && !o.downed && !o.keep)) {
      // owner gone: Pip flutters up and away
      this.leaving += dt; this.z += 160 * dt; this.x += this.facing * 120 * dt;
      if (this.leaving > 1.2) this.dead = true;
      return;
    }
    // follow: orbit a point above Milo's back shoulder (wider + slower while he stands still)
    const h = o.height || 108, still = !o.moving;
    this.orbit += dt * (still ? 1.1 : 2.2);
    const side = -(o.facing || 1);
    const tx = o.x + side * 46 + Math.cos(this.orbit) * (still ? 34 : 14);
    const ty = o.y + 6 + Math.sin(this.orbit) * 10;
    const tz = h * (o.downed ? 0.45 : 0.86) + Math.sin(this.t * 3.2) * 7;
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy);
    if (d > 900) { this.x = tx; this.y = ty; }
    else {
      const k = Math.min(1, dt * 5);
      this.vx += (dx * 7 - this.vx) * k; this.vy += (dy * 7 - this.vy) * k;
      this.x += this.vx * dt; this.y += this.vy * dt;
    }
    this.z += (tz - this.z) * Math.min(1, dt * 4);
    const fast = Math.hypot(this.vx, this.vy) > 90;
    if (this.state !== 'windup' && this.state !== 'shoot') {
      if (Math.abs(this.vx) > 25) this.facing = this.vx > 0 ? 1 : -1;
      this.state = fast ? 'fly' : 'hover';
    }
    // shooting
    this.stateT -= dt;
    if (this.state === 'windup' && this.stateT <= 0) this.fire(world);
    else if (this.state === 'shoot' && this.stateT <= 0) this.state = 'hover';
    if (o.downed || world.over) return;
    const aspd = 1 + ((o.buffs && o.buffs.aspd && o.buffs.aspd.v) || 0);
    this.cd -= dt * aspd;
    if (this.cd <= 0 && this.state !== 'windup' && this.state !== 'shoot') {
      const t = this.pickTarget(world);
      if (t) {
        this.target = t; this.state = 'windup'; this.stateT = TN('milo', 'companion', 'windupT');
        this.facing = t.x >= this.x ? 1 : -1;
        this.cd = this.def.rate || 0.75;
      } else this.cd = TN('milo', 'companion', 'rescanT');
    }
  }
  pickTarget(world) {
    const R = this.def.range || 480, o = this.owner;
    let best = null, bd = R * R;
    for (const e of world.enemies) {
      if (!liveFoe(e)) continue;
      // prefer what Milo is shooting at
      let d = (e.x - this.x) ** 2 + (e.y - this.y) ** 2;
      if (o && o.autoTarget === e) d *= TN('milo', 'companion', 'focusPref');
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  fire(world) {
    const t = this.target, o = this.owner;
    this.state = 'shoot'; this.stateT = 0.16;
    if (!t || !liveFoe(t) || !o) return;
    const b = this.beak(), a = Math.atan2(t.y - b.y, t.x - b.x), def = this.def;
    world.add(new HeroProjectile({ x: b.x, y: b.y, z: b.z, angle: a, team: 'player', source: o, style: 'pellet',
      speed: def.speed || 950, dmg: def.dmg || 6, color: '#ffe066', size: 1, glow: 70, kind: 'phys', radius: TN('milo', 'companion', 'pelletRadius'),
      homing: TN('milo', 'companion', 'homing'), homingRange: TN('milo', 'companion', 'homingRange'), life: ((def.range || 480) + TN('milo', 'companion', 'rangePad')) / (def.speed || 950), hitOpts: { pet: true, companion: true },
      onHit(w, tt, pr) {
        w.particles.burst('spark', pr.x, pr.y - pr.z, 4, { colors: ['#ffe066', '#ffffff'], speed: 0.8 });
        w.fx.light(pr.x, pr.y - pr.z, 90, '#ffe066', 0.1, 0.7);
      } }));
    world.particles.burst('spark', b.x, b.y - b.z, 3, { colors: ['#ffe066', '#ffffff'], speed: 0.5 });
    sfx(world, 'arrow', this.x, { pitch: 2.4 + Math.random() * 0.3, vol: 0.18 });
  }
  render(ctx) {
    const h = this.h(), fr = PIP_FRAMES[this.state] != null ? PIP_FRAMES[this.state] : 0;
    const a = this.leaving > 0 ? Math.max(0, 1 - this.leaving / 1.2) : 1;
    drawShadow(ctx, this.x, this.y, h * 0.22, h * 0.07, 0.22 * a);
    if (this.state === 'windup') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const b = this.beak(); glow(ctx, b.x, b.y - b.z, 26, '#ffe066', 0.7); ctx.restore(); }
    drawPip(ctx, this.x, this.y - this.z + h * 0.5, h, fr, this.facing < 0, this.t, a);
  }
  addLights(L) { if (this.state === 'windup' || this.state === 'shoot') { const b = this.beak(); L.add(b.x, b.y - b.z, 110, { color: '#ffe066', intensity: 0.5, glow: 0.3 }); } }
}

/** V8: more companion kinds, registered by hero modules: COMPANION_KINDS[type] = (owner, def) => entity with
 *  isCompanion + owner (hero data `companion: {type, ...}`, e.g. Isabel's bear in abilities_v8/nature.js). */
export const COMPANION_KINDS = {};
/** Companion data of an actor (hero.pip, or a registered V8 hero.companion), or null. */
function companionDef(a) {
  const h = a && a.hero;
  if (!h) return null;
  if (h.pip) return h.pip;
  return h.companion && COMPANION_KINDS[h.companion.type] ? h.companion : null;
}

/** Spawn the missing companions for every hero actor in the room. Returns the new companions. */
export function spawnCompanions(world) {
  if (!world) return [];
  const have = new Set((world.effects || []).filter((e) => e.isCompanion && !e.dead && !(e.leaving > 0)).map((e) => e.owner));
  const out = [];
  for (const a of [...(world.players || []), ...(world.allies || [])]) {
    const def = companionDef(a);
    if (!def || have.has(a) || a.out || (a.dead && !a.downed)) continue;
    const c = world.add(def.type && COMPANION_KINDS[def.type] ? COMPANION_KINDS[def.type](a, def) : new Companion(a, def));
    if (c) { out.push(c); have.add(a); }
  }
  return out;
}

/** Keep companions in sync with the room's heroes (yellow-flag spirits and summons can appear mid-room). */
export function watchCompanions(world) {
  if (!world || world._companionWatch) return null;
  world._companionWatch = true;
  spawnCompanions(world);
  return spawnEffect(world, { x: 0, y: 0, life: 1e9, data: { t: 0.5 }, update(e, w, dt) {
    e.data.t -= dt;
    if (e.data.t <= 0) { e.data.t = 0.5; spawnCompanions(w); }
  } });
}
