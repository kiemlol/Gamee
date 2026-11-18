// Hero ability visuals (Heroes agent): styled projectiles (fire bolts, fireballs, holy orbs, ice shards, streaking
// arrows, musket balls, flame lances) and short timed effects (crescent slashes, muzzle flashes, sound-wave cones,
// impact pops, explosions, black-powder smoke).
// Everything here is cosmetic; damage always goes through combat.js from abilities.js.
import { say as speak } from '../core/i18n.js';
import { Projectile } from './projectile.js';
import { spawnEffect } from './entity.js';
import { glow, rgba, shade, drawShadow, starPath, text } from '../core/render.js';
import { easeOutCubic, easeOutBack } from '../core/math.js';

const TAU = Math.PI * 2;

/** Positional sfx helper (never throws). */
export function sfx(world, name, x, o = {}) {
  const g = world && world.game;
  if (!g || !g.audio) return;
  try {
    if (o.pan == null && world.camera) o.pan = g.audio.panFor ? g.audio.panFor(x, world.camera.x) : 0;
    g.audio.sfx(name, o);
  } catch (e) { /* audio must never break gameplay */ }
}

/** Weapon-tip position for a cast toward ground angle `a`: {x, y} on the ground + z (height). */
export function handPos(p, a) {
  const h = p.height || 110, mz = (p.hero && p.hero.muzzle) || { x: 0.4, y: 0.5 };
  const side = (p.facing || 1) * mz.x * h * (0.4 + 0.6 * Math.abs(Math.cos(a)));
  return { x: p.x + side + Math.cos(a) * 8, y: p.y + Math.sin(a) * 16 + 2, z: mz.y * h };
}

/** Small rising buff label with an up-arrow (e.g. "ASPD") beside an actor ("▲ASPD"). */
export function floatLabel(world, e, str, color) {
  const side = e._lblSide = -(e._lblSide || 1);
  const h = e.height || 100;
  return spawnEffect(world, { x: e.x, y: e.y + 300, life: 1.1, topLayer: true, render(ef, ctx) {
    const k = ef.t / 1.1, a = k < 0.8 ? Math.min(1, k * 8) : 1 - (k - 0.8) / 0.2;
    const x = e.x + side * 46, y = e.y - h * 0.55 - k * 40;
    ctx.save(); ctx.globalAlpha *= a;
    ctx.beginPath(); ctx.moveTo(x - 30, y + 7); ctx.lineTo(x - 23, y - 6); ctx.lineTo(x - 16, y + 7); ctx.closePath();
    ctx.fillStyle = color; ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 3; ctx.stroke(); ctx.fill();
    text(ctx, str, x + 8, y + 1, { size: 22, color, sw: 5, align: 'center' });
    ctx.restore();
  } });
}

// ------------------------------------------------------------------ styled projectiles
/**
 * Projectile with a hero look. Extra opts: style 'firebolt'|'fireball'|'holy'|'shard'|'arrow', core (inner color),
 * fletch (arrow feather color), streak (arrow streak color).
 */
export class HeroProjectile extends Projectile {
  constructor(o) {
    super(o);
    this.style = o.style || 'orb';
    this.core = o.core || '#ffffff';
    this.fletch = o.fletch || '#4f9a3e';
    this.streak = o.streak || '#ffffff';
    this.seed = Math.random() * 10;
  }
  render(ctx, world) {
    if (this.delay > 0) return;
    switch (this.style) {
      case 'firebolt': this._fire(ctx, world, false); break;
      case 'fireball': this._fire(ctx, world, true); break;
      case 'holy': this._holy(ctx, world); break;
      case 'shard': this._shard(ctx, world); break;
      case 'arrow': this._arrow(ctx, world); break;
      case 'bullet': this._bullet(ctx, world); break;
      case 'lance': this._lance(ctx, world); break;
      case 'star': this._star(ctx, world); break;
      case 'cannonball': this._cannonball(ctx, world); break;   // V5 Thorgar
      case 'coin': this._coin(ctx, world); break;               // V5 Milo
      case 'pellet': this._pellet(ctx, world); break;           // V5 Pip (Milo's bird)
      default: super.render(ctx, world);
    }
  }
  /** Iterate the trail ring buffer: fn(x, y, k) newest -> oldest, k = 1 .. 0. */
  _trail(fn) {
    const N = this.tx.length;
    for (let i = 1; i < this.tn; i++) {
      const idx = (this.ti - i + N * 2) % N;
      fn(this.tx[idx], this.ty[idx], 1 - i / this.tn, i);
    }
  }
  _fire(ctx, world, big) {
    const x = this.x, y = this.y - this.z, s = this.size, c = this.color;
    const a = Math.atan2(this.vy, this.vx);
    if (big) drawShadow(ctx, this.x, this.y, 22 * s, 8 * s, 0.4);
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    // flame tail
    const t0 = this.age * 30 + this.seed;
    this._trail((tx, ty, k, i) => {
      const r = (big ? 14 : 8) * s * k + 2;
      const j = Math.sin(t0 + i * 1.7) * 3 * s;
      ctx.fillStyle = rgba(i < 3 ? '#ffd25a' : c, 0.55 * k);
      ctx.beginPath(); ctx.arc(tx + j, ty - j * 0.5, r, 0, TAU); ctx.fill();
    });
    glow(ctx, x, y, (big ? 34 : 30) * s, c, 0.9);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    if (big) {
      // rolling flame petals
      for (let i = 0; i < 6; i++) {
        const ang = this.age * 9 + (i * TAU) / 6;
        ctx.fillStyle = rgba(i % 2 ? '#ffb347' : c, 0.85);
        ctx.beginPath(); ctx.ellipse(Math.cos(ang) * 9 * s - 4 * s, Math.sin(ang) * 7 * s, 13 * s, 7 * s, ang, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = rgba('#ff5a1a', 0.7);
      ctx.beginPath(); ctx.ellipse(-16 * s, 0, 18 * s, 9 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = this.core;
      ctx.beginPath(); ctx.arc(2 * s, 0, 9 * s, 0, TAU); ctx.fill();
    } else {
      const fl = 1 + Math.sin(t0) * 0.12;
      ctx.fillStyle = rgba(c, 0.95);
      ctx.beginPath(); ctx.ellipse(-8 * s, 0, 22 * s * fl, 9 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#ffd25a', 0.95);
      ctx.beginPath(); ctx.ellipse(-2 * s, 0, 14 * s, 6 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = this.core;
      ctx.beginPath(); ctx.ellipse(3 * s, 0, 8 * s, 4 * s, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.globalCompositeOperation = op;
    if (Math.random() < (big ? 0.9 : 0.35)) world.particles.emit('fire', this.x, y, { n: 1, size: (big ? 0.9 : 0.5) * s * 0.6, speed: 0.25 });
    if (big && Math.random() < 0.25) world.particles.emit('smoke', this.x - this.vx * 0.04, y - 6, { n: 1, size: 0.6 });
  }
  _holy(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size, c = this.color;
    const pulse = 1 + Math.sin(this.age * 18 + this.seed) * 0.1;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k, i) => {
      if (i % 2) return;
      const r = 6 * s * k + 1;
      ctx.fillStyle = rgba(c, 0.6 * k);
      ctx.beginPath(); ctx.moveTo(tx, ty - r * 1.6); ctx.lineTo(tx + r, ty); ctx.lineTo(tx, ty + r * 1.6); ctx.lineTo(tx - r, ty); ctx.closePath(); ctx.fill();
    });
    glow(ctx, x, y, 44 * s * pulse, c, 0.9);
    ctx.save(); ctx.translate(x, y); ctx.rotate(this.age * 3 + this.seed);
    ctx.fillStyle = rgba('#ffffff', 0.85);
    starPath(ctx, 0, 0, 24 * s * pulse, 0.16, 4, 0); ctx.fill();
    ctx.restore();
    ctx.globalCompositeOperation = op;
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x, y, 9 * s * pulse, 0, TAU); ctx.fill();
    ctx.fillStyle = this.core;
    ctx.beginPath(); ctx.arc(x - 1.5 * s, y - 1.5 * s, 5.5 * s, 0, TAU); ctx.fill();
    if (Math.random() < 0.3) world.particles.emit('holy', this.x, y, { n: 1, size: 0.5, speed: 0.15 });
  }
  _shard(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size, c = this.color;
    const a = Math.atan2(this.vy, this.vx);
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    let px = x, py = y;
    this._trail((tx, ty, k) => {
      ctx.strokeStyle = rgba(c, 0.5 * k); ctx.lineWidth = 6 * s * k + 1;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
      px = tx; py = ty;
    });
    glow(ctx, x, y, 34 * s, c, 0.75);
    ctx.globalCompositeOperation = op;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(3, -7); ctx.lineTo(-16, 0); ctx.lineTo(3, 7); ctx.closePath();
    ctx.fillStyle = '#e6fbff'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = shade(c, -0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(3, 7); ctx.lineTo(-16, 0); ctx.closePath();
    ctx.fillStyle = c; ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(4, -3.5, 8, 2);
    ctx.restore();
  }
  _arrow(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size;
    const a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a);
    const len = (this.glow ? 120 : 95) * Math.min(1, this.age * 14 + 0.25) * s;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const bx = x - ca * len, by = y - sa * len;
    ctx.strokeStyle = rgba(this.streak, 0.14); ctx.lineWidth = 9 * s;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = rgba(this.streak, 0.32); ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.moveTo(x - ca * len * 0.7, y - sa * len * 0.7); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.75); ctx.lineWidth = 1.6 * s;
    ctx.beginPath(); ctx.moveTo(x - ca * len * 0.45, y - sa * len * 0.45); ctx.lineTo(x, y); ctx.stroke();
    if (this.glow) glow(ctx, x, y, 26 * s, this.color, 0.65);
    ctx.globalCompositeOperation = op;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#1a1010'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.strokeStyle = '#e8d2a6'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.fillStyle = '#dfe8f0'; ctx.strokeStyle = '#1a1010'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(10, -5.5); ctx.lineTo(10, 5.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = this.fletch;
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-28, -6); ctx.lineTo(-24, 0); ctx.lineTo(-28, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  /** Musket ball (Garrick): white-hot lead ball + long hot streak; size >= 1.8 adds air shock chevrons (Heavy Shot). */
  _bullet(ctx) {
    const x = this.x, y = this.y - this.z, s = this.size;
    const a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a);
    const len = Math.min(this.age * this.speed, (s > 1.6 ? 340 : 170) * s);
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const line = (k, w, col, al) => {
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x - ca * len * k, y - sa * len * k); ctx.lineTo(x, y); ctx.stroke();
    };
    line(1, 10 * s, this.color, 0.16);
    line(0.75, 4.5 * s, this.color, 0.5);
    line(0.45, 1.8 * s, '#ffffff', 0.9);
    glow(ctx, x, y, 24 * s, this.color, 0.9);
    if (s > 1.6) {
      // supersonic shock cone around the round
      ctx.strokeStyle = rgba('#ffffff', 0.55); ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const back = 14 + i * 26, w = 12 + i * 12, al = 0.6 - i * 0.18;
        ctx.strokeStyle = rgba(i ? this.color : '#ffffff', al);
        ctx.beginPath();
        ctx.moveTo(x - ca * back - sa * w, y - sa * back + ca * w);
        ctx.quadraticCurveTo(x + ca * (10 - back * 0.3), y + sa * (10 - back * 0.3), x - ca * back + sa * w, y - sa * back - ca * w);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = op;
    ctx.fillStyle = '#3a3030';
    ctx.beginPath(); ctx.arc(x, y, 4.6 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = this.core;
    ctx.beginPath(); ctx.arc(x, y, 3.4 * s, 0, TAU); ctx.fill();
  }
  /** Flame lance (Lisa, id 'sera'): a sharp spear of golden fire with a crimson rim and an ember wake. */
  _lance(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size, c = this.color;
    const a = Math.atan2(this.vy, this.vx);
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    const t0 = this.age * 34 + this.seed;
    this._trail((tx, ty, k, i) => {
      const r = 7 * s * k + 1.5, j = Math.sin(t0 + i * 1.9) * 3 * s;
      ctx.fillStyle = rgba(i < 3 ? this.core : i < 6 ? c : this.streak, 0.45 * k);
      ctx.beginPath(); ctx.arc(tx + j * 0.4, ty + j, r, 0, TAU); ctx.fill();
    });
    glow(ctx, x, y, 34 * s, c, 0.85);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
    const fl = 1 + Math.sin(t0) * 0.1;
    ctx.fillStyle = rgba(this.streak, 0.75);
    ctx.beginPath(); ctx.moveTo(24, 0); ctx.quadraticCurveTo(0, -10 * fl, -34 * fl, -3); ctx.lineTo(-26, 0); ctx.lineTo(-34 * fl, 3); ctx.quadraticCurveTo(0, 10 * fl, 24, 0); ctx.fill();
    ctx.fillStyle = rgba(c, 0.95);
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.quadraticCurveTo(2, -7, -22 * fl, -1.5); ctx.lineTo(-22 * fl, 1.5); ctx.quadraticCurveTo(2, 7, 22, 0); ctx.fill();
    ctx.fillStyle = this.core;
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.quadraticCurveTo(6, -3.5, -6, 0); ctx.quadraticCurveTo(6, 3.5, 20, 0); ctx.fill();
    ctx.restore();
    ctx.globalCompositeOperation = op;
    if (Math.random() < 0.45) world.particles.emit('ember', this.x - this.vx * 0.02, y, { n: 1, size: 0.6, speed: 0.3 });
  }
  /** V4 Sora's Star Bolt: spinning white-gold star, cyan sparkle trail (twinkles + soft streak), gold/cyan glow. */
  _star(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size, c = this.color, gold = this.streak;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    // soft cyan streak along the trail + little four-point twinkles
    let px = x, py = y;
    ctx.lineCap = 'round';
    this._trail((tx, ty, k, i) => {
      ctx.strokeStyle = rgba(c, 0.32 * k); ctx.lineWidth = 12 * s * k + 1;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
      px = tx; py = ty;
      if (i % 2 === 0) {
        const tw = 0.6 + 0.4 * Math.sin(this.age * 26 + i * 1.7 + this.seed), r = (5 + 5 * k) * s * tw;
        const jx = Math.sin(this.seed * 3 + i * 2.3) * 7 * s, jy = Math.cos(this.seed * 2 + i * 1.9) * 6 * s;
        ctx.fillStyle = rgba(i < 4 ? '#ffffff' : c, 0.85 * k);
        starPath(ctx, tx + jx, ty + jy, r, 0.22, 4, this.age * 4 + i); ctx.fill();
      }
    });
    const pulse = 1 + Math.sin(this.age * 20 + this.seed) * 0.1;
    glow(ctx, x, y, 46 * s * pulse, c, 0.75);
    glow(ctx, x, y, 22 * s, gold, 0.9);
    // long four-point flare behind the star
    ctx.fillStyle = rgba('#ffffff', 0.55);
    starPath(ctx, x, y, 30 * s * pulse, 0.1, 4, Math.PI / 4); ctx.fill();
    ctx.globalCompositeOperation = op;
    // the star itself: gold rim, white-gold body, white heart
    const rot = this.age * 7 + this.seed;
    ctx.fillStyle = gold;
    starPath(ctx, x, y, 14 * s * pulse, 0.5, 5, rot); ctx.fill();
    ctx.fillStyle = this.core;
    starPath(ctx, x, y, 10.5 * s * pulse, 0.5, 5, rot); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 4 * s, 0, TAU); ctx.fill();
    if (Math.random() < 0.4) world.particles.emit('spark', this.x - this.vx * 0.02, y, { n: 1, size: 0.55, speed: 0.25, colors: [c, '#ffffff', gold] });
  }
}

// ------------------------------------------------------------------ V5 projectile looks (methods added to HeroProjectile)
Object.assign(HeroProjectile.prototype, {
  /** Thorgar's cannonball: black iron ball with a white highlight, hot orange halo and a grey smoke wake. */
  _cannonball(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size;
    drawShadow(ctx, this.x, this.y, 13 * s, 5 * s, 0.35);
    this._trail((tx, ty, k, i) => {
      const r = (5 + 10 * (1 - k)) * s, j = Math.sin(this.seed + i * 2.1) * 3 * s;
      ctx.fillStyle = rgba('#d8d0c4', 0.34 * k);
      ctx.beginPath(); ctx.arc(tx, ty + j, r, 0, TAU); ctx.fill();
    });
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 38 * s, this.color, 0.6);
    ctx.globalCompositeOperation = op;
    const R = 11 * s, g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.35, 1, x, y, R);
    g.addColorStop(0, '#9a9aa4'); g.addColorStop(0.45, '#3c3c46'); g.addColorStop(1, '#121216');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = rgba(this.color, 0.85); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(x - R * 0.36, y - R * 0.38, R * 0.24, 0, TAU); ctx.fill();
    if (Math.random() < 0.35) world.particles.emit('ember', this.x - this.vx * 0.02, y, { n: 1, size: 0.6, speed: 0.3 });
  },
  /** Milo's coin: a spinning gold coin (squashes as it turns) with a golden sparkle trail. */
  _coin(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k, i) => {
      if (i % 2) return;
      const r = (3 + 4 * k) * s;
      ctx.fillStyle = rgba(i < 4 ? '#fff6c0' : this.color, 0.7 * k);
      starPath(ctx, tx, ty, r, 0.3, 4, this.age * 5 + i); ctx.fill();
    });
    glow(ctx, x, y, 30 * s, this.color, 0.7);
    ctx.globalCompositeOperation = op;
    const turn = Math.cos(this.age * 26 + this.seed), w = Math.max(0.18, Math.abs(turn)) * 11 * s, h = 11 * s;
    ctx.fillStyle = turn > 0 ? '#ffd23a' : '#e0a81e';
    ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#8a5a0a'; ctx.stroke();
    if (w > 5 * s) { ctx.fillStyle = '#fff4b0'; ctx.beginPath(); ctx.ellipse(x - w * 0.2, y - h * 0.25, w * 0.35, h * 0.3, 0, 0, TAU); ctx.fill(); }
    if (Math.random() < 0.3) world.particles.emit('spark', this.x, y, { n: 1, size: 0.5, speed: 0.25, colors: ['#ffe27a', '#ffffff'] });
  },
  /** Pip's pellet: a small glowing seed of light (white heart, warm halo, short comet tail). */
  _pellet(ctx, world) {
    const x = this.x, y = this.y - this.z, s = this.size;
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    let px = x, py = y;
    ctx.lineCap = 'round';
    this._trail((tx, ty, k) => {
      ctx.strokeStyle = rgba(this.color, 0.45 * k); ctx.lineWidth = 8 * s * k + 1;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
      px = tx; py = ty;
    });
    glow(ctx, x, y, 26 * s, this.color, 0.85);
    ctx.globalCompositeOperation = op;
    ctx.fillStyle = this.color; ctx.beginPath(); ctx.arc(x, y, 5.5 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - 1, y - 1, 2.8 * s, 0, TAU); ctx.fill();
    if (Math.random() < 0.25) world.particles.emit('spark', this.x, y, { n: 1, size: 0.4, speed: 0.2, colors: [this.color, '#ffffff'] });
  },
});

/**
 * Black-powder smoke (Garrick): soft grey-white puffs that billow out along `angle` from a muzzle at ground point
 * (x, y) and height z, slow down, rise, grow and fade over ~1 s. power scales count/size/life. Drawn in the lit
 * actor layer (night grades it) just in front of the shooter.
 */
export function smokeFx(world, x, y, z, angle, power = 1, opts = {}) {
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const n = Math.round((opts.n || 7) * Math.sqrt(power)), puffs = [];
  const spread = opts.spread == null ? 0.7 : opts.spread;
  let life = 0;
  for (let i = 0; i < n; i++) {
    const a = angle + (Math.random() - 0.5) * spread * (opts.ring ? 6 : 1), sp = (60 + Math.random() * 150) * (0.6 + 0.4 * power);
    const L = (0.75 + Math.random() * 0.45) * (0.85 + 0.15 * power) * (opts.life || 1);
    life = Math.max(life, L);
    puffs.push({ x: x + ca * Math.random() * 18, y: y + sa * Math.random() * 12, z: z + (Math.random() - 0.5) * 10,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, vz: 18 + Math.random() * 30, r0: (8 + Math.random() * 7) * (0.7 + 0.3 * power),
      r1: (24 + Math.random() * 18) * (0.6 + 0.4 * power), L, t: 0, shade: 0.88 + Math.random() * 0.12 });
  }
  return spawnEffect(world, { x, y, life: life + 0.02, sortBias: opts.sortBias == null ? 34 : opts.sortBias, data: { puffs }, update(e, w, dt) {
    const f = Math.exp(-3.2 * dt);
    for (const p of e.data.puffs) {
      p.t += dt; p.vx *= f; p.vy *= f; p.vz *= Math.exp(-1.2 * dt);
      p.x += (p.vx + 10) * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    }
  }, render(e, ctx) {
    ctx.save();
    for (const p of e.data.puffs) {
      if (p.t >= p.L) continue;
      const k = p.t / p.L, r = p.r0 + (p.r1 - p.r0) * easeOutCubic(k), al = (k < 0.08 ? k / 0.08 : 1) * (1 - k) * (1 - k) * 0.72;
      const px = p.x, py = p.y - p.z, g = Math.round(232 * p.shade);
      ctx.globalAlpha = al * 0.55;
      ctx.fillStyle = `rgb(${g - 70},${g - 74},${g - 80})`;
      ctx.beginPath(); ctx.arc(px + r * 0.12, py + r * 0.18, r, 0, TAU); ctx.fill();
      ctx.globalAlpha = al;
      ctx.fillStyle = `rgb(${g - 10},${g - 14},${g - 22})`;
      ctx.beginPath(); ctx.arc(px, py, r * 0.92, 0, TAU); ctx.fill();
      ctx.globalAlpha = al * 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px - r * 0.28, py - r * 0.3, r * 0.42, 0, TAU); ctx.fill();
    }
    ctx.restore();
  } });
}

// ------------------------------------------------------------------ timed effects
const SQ = 0.78; // vertical squash of in-world arcs (3/4 view)

/** Map a ground angle to the parameter angle on an ellipse squashed by SQ (keeps the arc centered on the aim). */
function sqAngle(a) { return Math.atan2(Math.sin(a) / SQ, Math.cos(a)); }

function crescent(ctx, a0, sweep, dir, R, thick, color, alpha) {
  const N = 16;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const a = a0 + dir * sweep * (i / N); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
  for (let i = N; i >= 0; i--) {
    const u = i / N, a = a0 + dir * sweep * u;
    const taper = Math.sin(Math.PI * Math.min(1, u * 1.08)) * (0.3 + 0.7 * u);
    const r = R - thick * taper;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = rgba(color, alpha);
  ctx.fill();
}

/**
 * Big crescent swipe (Bram's sword, Gus's lute swing). (x, y) = chest point, angle = ground aim angle.
 * opts {flip, dur, width (0..1 of radius), sparks, edge (outer glow color), solid (opaque under-layer color: reads on
 * bright ground, e.g. Brakka's axe)}
 */
export function slashFx(world, x, y, angle, radius, arc, color, core = '#ffffff', opts = {}) {
  const dur = opts.dur || 0.2, dir = opts.flip ? -1 : 1, width = opts.width || 0.4;
  const pa = sqAngle(angle);
  world.fx.light(x + Math.cos(angle) * radius * 0.6, y + Math.sin(angle) * radius * 0.5, radius * 1.5, color, dur + 0.1, 0.7);
  if (opts.sparks !== false) {
    const ex = x + Math.cos(angle + dir * arc * 0.5) * radius, ey = y + Math.sin(angle + dir * arc * 0.5) * radius * SQ;
    world.particles.burst('spark', ex, ey, 4, { color, speed: 0.7 });
  }
  return spawnEffect(world, { x, y, life: dur, topLayer: true, render(e, ctx) {
    const k = e.t / dur;
    const sweep = easeOutCubic(Math.min(1, k / 0.42));
    const fade = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6;
    const R = radius * (0.9 + 0.12 * sweep);
    const thick = radius * width * (1 - k * 0.4);
    const a0 = pa - (dir * arc) / 2;
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, SQ);
    if (opts.solid) crescent(ctx, a0, arc * sweep, dir, R * 1.03, thick * 1.2, opts.solid, 0.62 * fade);
    ctx.globalCompositeOperation = 'lighter';
    crescent(ctx, a0, arc * sweep, dir, R * 1.05, thick * 1.45, opts.edge || color, 0.38 * fade);
    crescent(ctx, a0, arc * sweep, dir, R, thick, color, 0.85 * fade);
    crescent(ctx, a0 + dir * arc * sweep * 0.25, arc * sweep * 0.75, dir, R * 0.985, thick * 0.42, core, 0.95 * fade);
    ctx.restore();
  } });
}

/** Muzzle flash at a weapon tip (screen-space point x, y = ground y - z). */
export function muzzleFx(world, x, y, angle, color, size = 1) {
  world.fx.light(x, y, 150 * size, color, 0.14, 0.9);
  return spawnEffect(world, { x, y: y + 200, life: 0.13, topLayer: true, render(e, ctx) {
    const k = e.t / 0.13, r = 30 * size * (0.7 + 0.6 * k);
    glow(ctx, x, y, r * 1.6, color, 0.9 * (1 - k));
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ffffff', 0.9 * (1 - k));
    ctx.beginPath(); ctx.ellipse(r * 0.4, 0, r * 0.9, r * 0.22, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.22, r * 0.6, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = op;
    ctx.restore();
  } });
}

/** Small hit pop (glow + ring) at a screen-space point. */
export function impactFx(world, x, y, color, size = 1) {
  return spawnEffect(world, { x, y: y + 200, life: 0.18, topLayer: true, render(e, ctx) {
    const k = e.t / 0.18;
    glow(ctx, x, y, 40 * size * (1 - k * 0.5), color, 0.8 * (1 - k));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#ffffff', 0.85 * (1 - k)); ctx.lineWidth = 3 * size * (1 - k) + 0.5;
    ctx.beginPath(); ctx.arc(x, y, 8 + 26 * size * easeOutCubic(k), 0, TAU); ctx.stroke();
    ctx.restore();
  } });
}
/** Cached onHit handler that pops an impact in `color`. */
const popCache = new Map();
export function hitPop(color, size = 0.7) {
  const key = color + size;
  let f = popCache.get(key);
  if (!f) { f = (w, t, pr) => impactFx(w, pr.x, pr.y - pr.z, color, size); popCache.set(key, f); }
  return f;
}

/** Concentric sound-wave arcs travelling along a cone (Gus). */
export function coneWaveFx(world, x, y, angle, arc, range, color, alt) {
  const pa = sqAngle(angle), dur = 0.34;
  world.fx.light(x + Math.cos(angle) * range * 0.5, y + Math.sin(angle) * range * 0.4, range * 1.2, color, 0.3, 0.6);
  return spawnEffect(world, { x, y, life: dur, topLayer: true, render(e, ctx) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const k = (e.t - i * 0.06) / (dur - 0.12);
      if (k <= 0 || k >= 1) continue;
      const r = range * (0.22 + 0.78 * easeOutCubic(k)), a = 1 - k;
      const half = (arc / 2) * (0.75 + 0.25 * k);
      const col = i === 1 ? alt : color;
      ctx.strokeStyle = rgba(col, 0.28 * a); ctx.lineWidth = 16 * a + 4;
      ctx.beginPath(); ctx.arc(0, 0, r, pa - half, pa + half); ctx.stroke();
      ctx.strokeStyle = rgba(col, 0.9 * a); ctx.lineWidth = 6 * a + 2;
      ctx.beginPath(); ctx.arc(0, 0, r, pa - half, pa + half); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.8 * a); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r, pa - half * 0.7, pa + half * 0.7); ctx.stroke();
    }
    ctx.restore();
  } });
}

/** Big fiery explosion (fireball, meteors): flash, rings, scorch, debris, embers, shake. */
export function explosionFx(world, x, y, r, F, power = 1) {
  world.fx.burst(x, y - 10, r * 0.8, F.main);
  world.fx.ring(x, y, r * 0.25, r * 1.05, F.alt || F.main, 0.32, 10 * power);
  world.fx.decal(x, y, r * 0.75, 'rgba(26,10,4,0.5)', 4);
  world.fx.light(x, y - 30, r * 2.4, F.main, 0.4, 0.85);
  world.particles.burst('fire', x, y - 20, Math.round(18 * power), { r: r * 0.35, speed: 1.2 });
  world.particles.burst('ember', x, y - 20, Math.round(10 * power), { r: r * 0.4, speed: 2.5 });
  world.particles.burst('debris', x, y - 6, Math.round(6 * power), { r: r * 0.3 });
  world.particles.burst('smoke', x, y - 30, Math.round(5 * power), { r: r * 0.4 });
  world.shake(7 + 4 * power, 0.25);
}

/** Ground ring of rotating diamond runes (Sanctuary / Arrow Storm zones). */
export function runeRing(ctx, x, y, r, t, color, alpha, n = 14) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = t + (i * TAU) / n;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    const s = 7;
    ctx.beginPath(); ctx.moveTo(px, py - s); ctx.lineTo(px + s * 0.6, py); ctx.lineTo(px, py + s); ctx.lineTo(px - s * 0.6, py); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/** Glowing ground disc + rim (hero AoE zones). */
export function zoneDisc(ctx, x, y, r, color, alpha, rim = 5) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = rgba(color, 0.13); ctx.fill();
  ctx.lineWidth = rim * 2.4; ctx.strokeStyle = rgba(color, 0.18); ctx.stroke();
  ctx.lineWidth = rim; ctx.strokeStyle = rgba(color, 0.75); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = rgba('#ffffff', 0.5);
  ctx.beginPath(); ctx.arc(x, y, Math.max(1, r - rim * 1.6), 0, TAU); ctx.stroke();
  ctx.restore();
}

/** Hero-colored ultimate callout that pops above the caster and floats up. */
export function calloutFx(world, p, str, color) {
  const x0 = p.x, y0 = p.y - (p.height || 110) - 82;
  str = speak(String(str));   // a hero's shout = character speech (Thai in Thai mode)
  return spawnEffect(world, { x: x0, y: y0 + 400, life: 1.1, topLayer: true, render(e, ctx) {
    const k = e.t / 1.1, pop = k < 0.12 ? 0.6 + 0.4 * easeOutBack(k / 0.12) : 1;
    const a = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
    ctx.save(); ctx.globalAlpha *= a;
    ctx.translate(x0, y0 - k * 34); ctx.scale(pop, pop); ctx.rotate(-0.05);
    text(ctx, str, 0, 0, { size: 40, color: '#ffffff', stroke: shade(color, -0.6), sw: 9 });
    text(ctx, str, 0, 0, { size: 40, color, stroke: 'rgba(0,0,0,0)', sw: 0, alpha: 0.55 });
    ctx.restore();
  } });
}
