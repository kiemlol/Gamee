// Pickups (Room agent): heal motes (Soul Harvest: 10 HP + 10 sanity) and reward feathers that fly into the HUD
// feather counter (bottom-right) when a room is cleared.
import { Pickup, Entity } from './entity.js';
import { drawShadow, glow, drawSprite, text } from '../core/render.js';
import { assets } from '../core/assets.js';
import { rng } from '../core/math.js';

/** Screen position of the HUD feather counter (logical 1920x1080). */
export const FEATHER_HUD = { x: 1866, y: 984 };   // V5.2: 20 px higher (TAB journal icon underneath)

/** Green heal mote with a white cross. Picked up by touch, magnetised to the nearest hero. */
export class HealMote extends Pickup {
  constructor(o = {}) {
    super(Object.assign({ heal: 10, sanity: 10, color: '#6dff8a', life: 12 }, o));
  }
  render(ctx, world) {
    const bob = Math.sin(this.age * 5) * 5;
    drawShadow(ctx, this.x, this.y, 14, 5, 0.3);
    const y = this.y - this.z + bob;
    const blink = this.life < 3 ? (Math.sin(this.age * 20) > 0 ? 1 : 0.35) : 1;
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * blink;
    glow(ctx, this.x, y, 40 + Math.sin(this.age * 6) * 5, '#5dff7a', 0.75);   // glowing green orb (battle heal orbs, user 2026-10-29)
    ctx.fillStyle = '#1a3a1e'; ctx.beginPath(); ctx.arc(this.x, y, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4fe06a'; ctx.beginPath(); ctx.arc(this.x, y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b8ffc4'; ctx.beginPath(); ctx.arc(this.x - 4, y - 5, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(this.x - 2.5, y - 8, 5, 16); ctx.fillRect(this.x - 8, y - 2.5, 16, 5);
    ctx.globalAlpha = a0;
  }
}

/** Drop a heal mote at (x, y). */
export function spawnHealMote(world, x, y, o = {}) { return world.add(new HealMote(Object.assign({ x, y }, o))); }

/** Food from the BUTCHER / EUNUCH / CHEF traits (user 2026-11-09): lies on the battlefield like a heal orb, a hero walks onto it and eats it; never goes into the bag. */
export class FoodMote extends HealMote {
  constructor(o = {}) { super(Object.assign({ sanity: 0, life: 14, magnet: false }, o)); this.art = o.art || null; }
  render(ctx, world) {
    if (!assets.ready(this.art)) { super.render(ctx, world); return; }
    const y = this.y - this.z + Math.sin(this.age * 5) * 5, a0 = ctx.globalAlpha;
    drawShadow(ctx, this.x, this.y, 22, 7, 0.3);
    ctx.globalAlpha = a0 * (this.life < 3 && Math.sin(this.age * 20) <= 0 ? 0.35 : 1);
    glow(ctx, this.x, y, 54 + Math.sin(this.age * 6) * 5, '#ffd27a', 0.7);
    drawSprite(ctx, this.art, this.x, y, { h: 66, ay: 0.5 });
    ctx.globalAlpha = a0;
  }
}
export const foodArt = (item) => { const art = 'items/' + item; assets.ensure(art); return art; };

/**
 * Soul Harvest blessing hook: "kills have 15 % chance to drop a heal mote (10 HP + 10 sanity)" — stacks raise the
 * chance (1 - 0.85^stacks). Call from mods.onKill(world, enemy, killer). Returns the mote or null.
 */
export function soulHarvestDrop(world, enemy, stacks = world.mods.has('soul_harvest')) {
  if (!stacks || !enemy) return null;
  const chance = 1 - Math.pow(0.85, stacks) + (enemy.elite ? 0.5 : 0);
  if (!rng.chance(Math.min(1, chance))) return null;
  return spawnHealMote(world, enemy.x, enemy.y - 10);
}

/** Reward feather: pops out, hangs for a beat, then flies into the HUD counter and adds `value` feathers. */
export class Feather extends Entity {
  constructor(o = {}) {
    super({ kind: 'effect', x: o.x, y: o.y, r: 0 });
    this.solid = false; this.topLayer = true;
    this.value = o.value || 1;
    this.delay = o.delay || 0;
    this.onArrive = o.onArrive || null;
    this.z = 0; this.vz = rng.range(520, 760);
    this.vx = rng.range(-260, 260); this.vy = rng.range(-120, 120);
    this.phase = 'pop'; this.t = 0; this.spin = rng.range(-6, 6); this.rot = rng.range(-0.6, 0.6);
    this.trail = [];
    this.fly = 0;
  }
  update(dt, world) {
    this.age += dt;
    if (this.delay > 0) { this.delay -= dt; return; }
    this.t += dt;
    if (this.phase === 'pop') {
      this.vz -= 1500 * dt; this.z = Math.max(0, this.z + this.vz * dt);
      this.vx *= Math.exp(-3 * dt); this.vy *= Math.exp(-3 * dt);
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.rot += this.spin * dt;
      if (this.t > 0.55) { this.phase = 'fly'; this.t = 0; this.sx = this.x; this.sy = this.y - this.z; }
      return;
    }
    // fly to the HUD counter (target recomputed every step: the camera keeps moving)
    const cam = world.camera;
    const tg = cam.toWorld(FEATHER_HUD.x, FEATHER_HUD.y);
    this.fly = Math.min(1, this.t / 0.6);
    const k = this.fly * this.fly * (3 - 2 * this.fly);
    const mx = (this.sx + tg.x) / 2 + 120, my = Math.min(this.sy, tg.y) - 220;   // arc control point
    const u = 1 - k;
    const nx = u * u * this.sx + 2 * u * k * mx + k * k * tg.x;
    const ny = u * u * this.sy + 2 * u * k * my + k * k * tg.y;
    this.trail.push(nx, ny);
    if (this.trail.length > 16) this.trail.splice(0, 2);
    this.x = nx; this.y = ny; this.z = 0;
    this.rot += dt * 10;
    if (this.fly >= 1) {
      this.dead = true;
      if (this.onArrive) this.onArrive(world, this);
      if (world.game) world.game.audio.sfx('pickup', { vol: 0.6, pitch: 1.2 + Math.random() * 0.3 });
    }
  }
  render(ctx, world) {
    if (this.delay > 0) return;
    const y = this.y - this.z;
    const z = world ? 1 / Math.max(0.3, world.camera.zoom) : 1;
    // trail
    const T = this.trail;
    if (T.length >= 4) {
      const op = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 2; i < T.length; i += 2) {
        ctx.strokeStyle = `rgba(150,255,190,${(i / T.length) * 0.5})`;
        ctx.lineWidth = (4 + (i / T.length) * 8) * z;
        ctx.beginPath(); ctx.moveTo(T[i - 2], T[i - 1]); ctx.lineTo(T[i], T[i + 1]); ctx.stroke();
      }
      ctx.lineCap = 'butt';
      ctx.globalCompositeOperation = op;
    }
    glow(ctx, this.x, y, 46 * z, '#8dffb0', 0.5);
    const s = (1 + 0.3 * Math.sin(this.age * 12)) * (this.phase === 'fly' ? 1 - this.fly * 0.3 : 1) * z;
    if (assets.has('icons/feather')) {
      drawSprite(ctx, 'icons/feather', this.x, y, { h: 46 * s, ay: 0.5, rot: this.rot * 0.2 });
    } else {
      ctx.save(); ctx.translate(this.x, y); ctx.rotate(-0.6 + this.rot * 0.1); ctx.scale(s, s);
      ctx.fillStyle = '#e8fff0'; ctx.strokeStyle = '#1a3020'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 8, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 26); ctx.stroke();
      ctx.restore();
    }
    if (this.phase === 'pop' && this.t > 0.15 && this.value > 1) text(ctx, '+' + this.value, this.x + 26 * z, y - 26 * z, { size: 26 * z, color: '#bfffd0', sw: 5 * z });
  }
}

/**
 * Burst `total` feathers at (x, y) as up to `maxPieces` flying feathers; each adds its share via onArrive(world, n).
 * Returns the feathers.
 */
export function spawnFeathers(world, x, y, total, onArrive, maxPieces = 8) {
  const out = [];
  if (!(total > 0)) return out;
  const pieces = Math.max(1, Math.min(maxPieces, total));
  const base = Math.floor(total / pieces);
  let extra = total - base * pieces;
  for (let i = 0; i < pieces; i++) {
    const v = base + (extra-- > 0 ? 1 : 0);
    out.push(world.add(new Feather({ x: x + rng.range(-30, 30), y: y + rng.range(-20, 20), value: v, delay: i * 0.09,
      onArrive: (w, f) => { if (onArrive) onArrive(w, f.value); } })));
  }
  return out;
}
