// Base entity + small shared entity types (Prop, Pickup) and status-effect visuals.
import { drawSprite, drawShadow, glow, starPath } from '../core/render.js';
import { assets } from '../core/assets.js';
import { COMBAT } from '../data/config.js';
import { heal, CAST } from './combat.js';
import { effectMinus } from './effects.js';

let nextId = 1;

export class Entity {
  constructor(opts = {}) {
    this.id = nextId++;
    this.kind = opts.kind || 'effect';      // 'player'|'enemy'|'projectile'|'pickup'|'prop'|'altar'|'effect'
    this.x = opts.x || 0; this.y = opts.y || 0; this.z = opts.z || 0;
    this.vx = 0; this.vy = 0;
    this.r = opts.r != null ? opts.r : 20;  // collision radius (feet circle)
    this.team = opts.team || 'neutral';     // 'player'|'enemy'|'neutral'
    this.hp = opts.hp != null ? opts.hp : 1; this.maxHp = opts.maxHp != null ? opts.maxHp : this.hp;
    this.dead = false;
    this.keep = false;          // true = stay in lists when dead (e.g. downed bookkeeping)
    this.flash = 0;             // hit flash timer (s); render as white overlay
    this.facing = 1;            // 1 right, -1 left
    this.height = opts.height || 100; // visual height (overhead UI placement)
    this.mass = opts.mass || 1;       // push-apart weight
    this.knockResist = opts.knockResist || 0; // 0..1
    this.ccResist = opts.ccResist || 0;       // 0..1 shortens stun/freeze/slow
    this.solid = opts.solid !== false;        // participates in actor push-apart
    this.age = 0;
    this.status = { stun: 0, slow: { amt: 0, t: 0 }, chill: 0, burn: { dps: 0, t: 0, src: null, acc: 0 }, freeze: 0, root: 0, knock: { x: 0, y: 0 } };
  }
  update(dt, world) {}
  render(ctx, world) {}
  renderOverhead(ctx, world) {}
  /** Push along (dx,dy) so that the total displacement is ~force px. */
  applyKnockback(dx, dy, force) {
    if (!force) return;
    const l = Math.hypot(dx, dy);
    if (l < 1e-6) { dx = this.facing || 1; dy = 0; } else { dx /= l; dy /= l; }
    const k = force * (1 - Math.min(1, this.knockResist)) * COMBAT.knockDecay;
    this.status.knock.x += dx * k; this.status.knock.y += dy * k;
  }
  get stunned() { return this.status.stun > 0 || this.status.freeze > 0; }
  get frozen() { return this.status.freeze > 0; }
  /** Movement speed multiplier from statuses (slow, chill, freeze). */
  speedMul() {
    const s = this.status;
    if (s.freeze > 0 || s.root > 0) return 0;   // V10 Pang Tong's chains: rooted = cannot move
    let m = 1;
    if (s.slow.t > 0) m *= 1 - Math.min(0.9, s.slow.amt);
    if (s.chill > 0) m *= 0.6;
    if (this._dtnSlow > 0) m *= 1 - this._dtnSlow;   // C106 Dong Tuna: Beast Hide walks slower (cleared when it ends)
    m *= Math.max(0.1, 1 - effectMinus(this, 'Speed') / 100);   // PARALYSIS: each Speed point = 1 % move speed (game/effects.js)
    return m;
  }
  get alive() { return !this.dead && this.hp > 0; }
}

/** Tint to draw an actor with for its statuses: {tint, tintAlpha} or null. */
export function statusTint(e, time = 0) {
  const s = e.status;
  if (!s) return null;
  if (s.freeze > 0) return { tint: '#a8e8ff', tintAlpha: 0.6 };
  if (s.stun > 0 && e._petrify) return { tint: e._petrify, tintAlpha: 0.62 };   // Lady Mi's Petrify (abilities_ladymi.js): a stun that looks like stone
  if (s.chill > 0) return { tint: '#8fd4ff', tintAlpha: 0.32 };
  if (s.burn.t > 0) return { tint: '#ff8a2a', tintAlpha: 0.18 + 0.12 * Math.sin(time * 14) };
  return null;
}

/** Stun stars / freeze crystals around an actor. headY = world y of the top of the head. */
export function drawStatusFx(ctx, e, world, headY = e.y - e.height) {
  const s = e.status;
  const t = world ? world.time : 0;
  if (s.stun > 0 && s.freeze <= 0) {
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * Math.PI * 2) / 3;
      const sx = e.x + Math.cos(a) * 26, sy = headY - 6 + Math.sin(a) * 8;
      ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 2;
      starPath(ctx, sx, sy, 9, 0.45); ctx.fill(); ctx.stroke();
    }
  }
  if (s.freeze > 0) {
    ctx.save();
    ctx.globalAlpha *= 0.55;
    ctx.fillStyle = '#c8f2ff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    const w = e.r * 1.6, h = e.height * 0.8;
    ctx.beginPath();
    ctx.moveTo(e.x - w, e.y); ctx.lineTo(e.x - w * 0.8, e.y - h * 0.8); ctx.lineTo(e.x - w * 0.2, e.y - h);
    ctx.lineTo(e.x + w * 0.6, e.y - h * 0.9); ctx.lineTo(e.x + w, e.y - h * 0.3); ctx.lineTo(e.x + w * 0.8, e.y); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

/**
 * Static or animated scenery: {sprite, x, y, r (collision, 0 = none), h (draw height), flip, light:{radius,color,
 * intensity,flicker,oy}, fire: bool (embers), layer:'actor'|'ground', alpha, shadow}
 */
export class Prop extends Entity {
  constructor(o = {}) {
    super({ kind: 'prop', x: o.x, y: o.y, r: o.r || 0, height: o.h || 120, team: 'neutral' });
    this.sprite = o.sprite || o.id || 'props/rock_mossy';
    this.h = o.h || 120;
    this.flip = !!o.flip;
    this.light = o.light || null;
    this.fire = !!o.fire;
    this.layer = o.layer || 'actor';
    this.alpha = o.alpha == null ? 1 : o.alpha;
    this.shadow = o.shadow !== false;
    this.solid = false; // props never move; obstacles come from arena.obstacles
    this.sway = o.sway || 0;
    this.emberT = Math.random();
    this.scale = o.scale || 1;
  }
  update(dt, world) {
    this.age += dt;
    if (this.fire && world && world.camera.onScreen(this.x, this.y, 200)) {
      this.emberT -= dt;
      if (this.emberT <= 0) {
        this.emberT = 0.12 + Math.random() * 0.2;
        const fy = this.light && this.light.oy != null ? this.y + this.light.oy : this.y - this.h * 0.85;
        world.particles.emit('ember', this.x + (Math.random() - 0.5) * 16, fy, { n: 1, z: 0 });
      }
    }
  }
  render(ctx, world) {
    if (this.shadow && this.layer === 'actor') drawShadow(ctx, this.x, this.y, Math.max(18, this.h * 0.22), Math.max(7, this.h * 0.07), 0.3);
    const rot = this.sway ? Math.sin(this.age * 1.3 + this.x) * this.sway : 0;
    drawSprite(ctx, this.sprite, this.x, this.y, { h: this.h, flip: this.flip, alpha: this.alpha, rot });
  }
  addLights(lighting) {
    const L = this.light;
    if (!L) return;
    const ly = L.oy != null ? this.y + L.oy : this.y - this.h * 0.8;
    lighting.add(this.x, ly, L.radius || 260, { color: L.color || '#ffb050', intensity: L.intensity == null ? 0.9 : L.intensity, flicker: L.flicker == null ? (this.fire ? 0.25 : 0) : L.flicker, soft: 0.7 });
  }
  renderGlow(ctx) {
    // small hot core for flames (drawn after lighting so it pops)
    if (!this.fire || !this.light) return;
    const ly = this.light.oy != null ? this.y + this.light.oy : this.y - this.h * 0.8;
    glow(ctx, this.x, ly, 38 + Math.sin(this.age * 17) * 4, this.light.color || '#ffb050', 0.55);
  }
}

/** Heal mote / collectible. {heal, sanity, energy, color, life, onPick(world, player)} */
export class Pickup extends Entity {
  constructor(o = {}) {
    super({ kind: 'pickup', x: o.x, y: o.y, r: 22, team: 'neutral' });
    this.solid = false;
    this.heal = o.heal || 0; this.sanity = o.sanity || 0; this.energy = o.energy || 0;
    this.magnet = o.magnet !== false;   // false: no pull, picked up only by walking onto it (battle heal orbs)
    this.color = o.color || '#7dff8a';
    this.life = o.life || 12;
    this.onPick = o.onPick || null;
    this.z = 30; this.vz = 260;
    this.vx = (Math.random() - 0.5) * 160; this.vy = (Math.random() - 0.5) * 100;
    this.sprite = o.sprite || null;
  }
  update(dt, world) {
    this.age += dt;
    this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    // hop out, then float & magnetize
    if (this.vz !== 0 || this.z > 24) {
      this.vz -= 900 * dt; this.z += this.vz * dt;
      if (this.z <= 24 && this.vz < 0) { this.z = 24; this.vz = 0; }
    }
    this.vx *= Math.exp(-3 * dt); this.vy *= Math.exp(-3 * dt);
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.age < 0.35) return;
    const p = world.nearestPlayer(this.x, this.y, true);
    if (!p) return;
    const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy);
    if (d < 160 && this.magnet) { const k = (1 - d / 160) * 900 * dt; this.x += dx / (d || 1) * k; this.y += dy / (d || 1) * k; }
    if (d < p.r + this.r) {
      this.dead = true;
      if (this.heal) heal(world, p, this.heal, this);
      if (this.sanity && p.sanity != null) p.sanity = Math.min(100, p.sanity + this.sanity);
      if (this.energy && p.energy != null) p.energy = Math.min(100, p.energy + this.energy);
      if (this.onPick) this.onPick(world, p);
      world.particles.emit('heal', this.x, this.y - this.z, { n: 8 });
      world.game.audio.sfx('pickup');
    }
  }
  render(ctx, world) {
    const bob = Math.sin(this.age * 5) * 5;
    drawShadow(ctx, this.x, this.y, 12, 5, 0.3);
    const y = this.y - this.z + bob;
    const blink = this.life < 3 ? (Math.sin(this.age * 20) > 0 ? 1 : 0.4) : 1;
    if (this.sprite && assets.has(this.sprite)) drawSprite(ctx, this.sprite, this.x, y + 14, { h: 34, alpha: blink });
    else {
      ctx.globalAlpha *= blink;
      glow(ctx, this.x, y, 30, this.color, 0.8);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(this.x, y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha /= blink;
    }
  }
  addLights(lighting) { lighting.add(this.x, this.y - this.z, 90, { color: this.color, intensity: 0.7, glow: 0.6 }); }
}

/** Generic timed effect entity: {x, y, life, update(e, world, dt), render(e, ctx, world), top(e, ctx, world), ground(e, ctx, world), lights(e, L, world), end(e, world)} */
export class Effect extends Entity {
  constructor(o) {
    super({ kind: 'effect', x: o.x, y: o.y, r: 0 });
    this.solid = false; this.life = o.life || 1; this.t = 0; this.o = o; this.data = o.data || {};
    this.sortBias = o.sortBias || 0; this.topLayer = !!o.topLayer;
    this.castSlot = CAST.slot;   // spawned by a basic attack / skill / ult (combat.js CAST): its delayed hits keep the tag
  }
  update(dt, world) {
    const prev = CAST.slot;
    CAST.slot = this.castSlot;
    try { this._update(dt, world); } finally { CAST.slot = prev; }
  }
  _update(dt, world) {
    this.t += dt;
    if (this.o.update) this.o.update(this, world, dt);
    if (this.t >= this.life && !this.dead) { this.dead = true; if (this.o.end) this.o.end(this, world); }
  }
  render(ctx, world) { if (this.o.render) this.o.render(this, ctx, world); }
  renderTop(ctx, world) { if (this.o.top) this.o.top(this, ctx, world); }
  renderGround(ctx, world) { if (this.o.ground) this.o.ground(this, ctx, world); }
  addLights(L, world) { if (this.o.lights) this.o.lights(this, L, world); }
}
export function spawnEffect(world, o) { return world.add(new Effect(o)); }
