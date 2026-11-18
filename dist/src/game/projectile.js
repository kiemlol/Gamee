// Projectiles: procedural looks (orb, arrow, shard, bolt, note, wave, sprite) with glow + trail,
// homing, pierce, AoE, arcing (gravityArc) shots, lights.
import { Entity } from './entity.js';
import { dealDamage, hitCircle, targetsFor, CAST } from './combat.js';
import { drawSprite, drawShadow, glow, rgba, shade } from '../core/render.js';
import { angleDiff } from '../core/math.js';

const TRAIL = 10;

export class Projectile extends Entity {
  /**
   * opts {x,y,angle,speed,dmg,team,source,radius=10,life=1.5,pierce=0,homing=0,kind,knockback,aoe:{r,dmg,color,kind}|null,
   *  onHit(world,target,p), onExpire(world,p), draw:'orb'|'arrow'|'shard'|'bolt'|'sprite'|'note'|'wave', color, glow,
   *  sprite, spriteH, trail=true, gravityArc (peak height px: lobbed shot that only hits where it lands), solid,
   *  z (flight height, default 36), size (visual scale), hitOpts (extra dealDamage opts), homingRange=650, delay}
   */
  constructor(o = {}) {
    super({ kind: 'projectile', x: o.x, y: o.y, r: o.radius || 10, team: o.team || 'player' });
    this.solid = false;
    this.angle = o.angle || 0;
    this.speed = o.speed == null ? 800 : o.speed;
    this.vx = Math.cos(this.angle) * this.speed; this.vy = Math.sin(this.angle) * this.speed;
    this.dmg = o.dmg || 0;
    this.source = o.source || null;
    this.owner = this.source;
    this.life = this.maxLife = o.life || 1.5;
    this.pierce = o.pierce || 0;
    this.homing = o.homing || 0;
    this.homingRange = o.homingRange || 650;
    this.dmgKind = o.kind || 'phys';
    this.knockback = o.knockback || 0;
    this.aoe = o.aoe || null;
    this.onHit = o.onHit || null;
    this.onExpire = o.onExpire || null;
    this.draw = o.draw || 'orb';
    this.color = o.color || (this.team === 'enemy' ? '#c05cff' : '#ffe08a');
    this.glow = o.glow == null ? (this.draw === 'arrow' ? 0 : 120) : o.glow;
    this.sprite = o.sprite || null;
    this.spriteH = o.spriteH || 40;
    this.trail = o.trail !== false;
    this.gravityArc = o.gravityArc || 0;
    this.solidHit = !!o.solid;
    this.baseZ = o.z == null ? 36 : o.z;
    this.z = this.baseZ;
    this.size = o.size || 1;
    this.hitOpts = o.hitOpts || null;
    this.delay = o.delay || 0;
    this.hits = new Set();
    this.tx = new Float32Array(TRAIL); this.ty = new Float32Array(TRAIL);
    this.ti = 0; this.tn = 0;
    this.spin = 0;
    this.expired = false;
    this.height = 20;
    this.castSlot = CAST.slot;   // fired by a basic attack / skill / ult (combat.js CAST)
  }

  update(dt, world) {
    const prev = CAST.slot;
    CAST.slot = this.castSlot;
    try { this._update(dt, world); } finally { CAST.slot = prev; }
  }

  _update(dt, world) {
    if (this.delay > 0) { this.delay -= dt; return; }
    this.age += dt;
    this.life -= dt;
    // homing
    if (this.homing > 0 && !this.gravityArc) {
      const t = this._homeTarget(world);
      if (t) {
        const want = Math.atan2(t.y - t.height * 0.3 - (this.y - this.z * 0), t.x - this.x);
        const d = angleDiff(this.angle, want);
        const maxTurn = this.homing * dt;
        this.angle += Math.max(-maxTurn, Math.min(maxTurn, d));
        this.vx = Math.cos(this.angle) * this.speed; this.vy = Math.sin(this.angle) * this.speed;
      }
    }
    // trail
    this.tx[this.ti] = this.x; this.ty[this.ti] = this.y - this.z;
    this.ti = (this.ti + 1) % TRAIL; if (this.tn < TRAIL) this.tn++;
    this.x += this.vx * dt; this.y += this.vy * dt;
    this.spin += dt * 12;
    if (this.gravityArc) {
      const k = Math.min(1, this.age / this.maxLife);
      this.z = 4 * this.gravityArc * k * (1 - k) + 6;
      if (this.life <= 0) { this.expire(world); return; }
      return;
    }
    if (this.life <= 0) { this.expire(world); return; }
    // world bounds / obstacles
    const v = world.arena && (world.arena.view || world.arena.bounds);
    if (v && (this.x < v.x - 100 || this.x > v.x + v.w + 100 || this.y < v.y - 100 || this.y > v.y + v.h + 100)) { this.expire(world, true); return; }
    if (this.solidHit && world.arena && world.arena.obstacles) {
      for (const o of world.arena.obstacles) {
        const dx = this.x - o.x, dy = this.y - o.y;
        if (dx * dx + dy * dy < o.r * o.r) { this.expire(world); return; }
      }
    }
    // collisions
    const list = targetsFor(world, this.team);
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (t.dead || t._killed || this.hits.has(t) || t.untargetable) continue;
      if (t.kind === 'player' && (t.downed || t.invuln > 0 || t.dashing)) continue;
      // ground-plane ellipse test (taller than wide: sprites extend upward)
      const tr = t.r || 16;
      const dx = t.x - this.x, dy = (t.y - tr * 0.3) - this.y;
      const rx = this.r + tr + 4, ry = rx * 1.35;
      if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1) continue;
      this.hits.add(t);
      this.hitTarget(world, t);
      if (this.dead) return;
    }
  }

  _homeTarget(world) {
    const list = targetsFor(world, this.team);
    let best = null, bd = this.homingRange * this.homingRange;
    for (const t of list) {
      if (t.dead || t._killed || this.hits.has(t) || t.untargetable || (t.kind === 'player' && t.downed)) continue;
      const dx = t.x - this.x, dy = t.y - this.y, d = dx * dx + dy * dy;
      if (d < bd) {
        // prefer targets roughly ahead
        if (Math.abs(angleDiff(this.angle, Math.atan2(dy, dx))) > 1.9) continue;
        bd = d; best = t;
      }
    }
    return best;
  }

  hitTarget(world, t) {
    const prev = CAST.slot;
    CAST.slot = this.castSlot;
    try { this._hitTarget(world, t); } finally { CAST.slot = prev; }
  }

  _hitTarget(world, t) {
    if (this.dmg > 0) {
      const o = Object.assign({ source: this.source, kind: this.dmgKind, knockback: this.knockback, kx: this.vx, ky: this.vy }, this.hitOpts || {});
      dealDamage(world, t, this.dmg, o);
    }
    if (this.onHit) this.onHit(world, t, this);
    if (this.pierce > 0) { this.pierce--; return; }
    this.expire(world);
  }

  expire(world, silent = false) {
    if (this.expired) return;
    this.expired = true;
    this.dead = true;
    if (this.aoe) {
      const a = this.aoe;
      hitCircle(world, this.source, this.x, this.y, a.r, a.dmg != null ? a.dmg : this.dmg,
        Object.assign({ team: this.team, kind: a.kind || this.dmgKind, knockback: a.knockback || 0 }, a.opts || {}));
      world.fx.burst(this.x, this.y, a.r, a.color || this.color);
    } else if (!silent) {
      world.particles.emit(this.dmgKind === 'ice' ? 'ice' : this.dmgKind === 'fire' ? 'fire' : this.dmgKind === 'holy' ? 'holy' : 'spark',
        this.x, this.y - this.z, { n: 5, color: this.draw === 'arrow' ? null : this.color });
    }
    if (this.onExpire) this.onExpire(world, this);
  }

  addLights(lighting) {
    if (this.glow > 0 && this.delay <= 0) lighting.add(this.x, this.y - this.z, this.glow * this.size, { color: this.color, intensity: 0.75, glow: 0.7, soft: 0.8 });
  }

  /** Drawn after lighting (bright). */
  render(ctx, world) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z;
    const c = this.color, s = this.size;
    const a = Math.atan2(this.vy, this.vx);
    if (this.gravityArc) drawShadow(ctx, this.x, this.y, 14 * s, 6 * s, 0.35);
    // trail
    if (this.trail && this.tn > 1 && this.draw !== 'sprite') {
      const op = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      let px = x, py = y;
      for (let i = 1; i < this.tn; i++) {
        const idx = (this.ti - i + TRAIL * 2) % TRAIL;
        const qx = this.tx[idx], qy = this.ty[idx];
        const k = 1 - i / this.tn;
        ctx.strokeStyle = rgba(c, 0.55 * k);
        ctx.lineWidth = (this.draw === 'arrow' ? 3 : 10 * s) * k + 1;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.stroke();
        px = qx; py = qy;
      }
      ctx.globalCompositeOperation = op;
      ctx.lineCap = 'butt';
    }
    switch (this.draw) {
      case 'arrow': {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
        ctx.strokeStyle = '#1a1010'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(14, 0); ctx.stroke();
        ctx.strokeStyle = this.team === 'enemy' ? '#d8b8a0' : '#f4e6c4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(14, 0); ctx.stroke();
        ctx.fillStyle = c; ctx.strokeStyle = '#1a1010'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(10, -6); ctx.lineTo(10, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = this.team === 'enemy' ? '#a83030' : '#ffffff';
        ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-32, -6); ctx.lineTo(-20, 0); ctx.lineTo(-32, 6); ctx.closePath(); ctx.fill();
        ctx.restore();
        if (this.glow) glow(ctx, x, y, 26 * s, c, 0.5);
        break;
      }
      case 'shard': {
        glow(ctx, x, y, 34 * s, c, 0.7);
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
        ctx.fillStyle = '#eafcff'; ctx.strokeStyle = shade(c, -0.4); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(0, -6); ctx.lineTo(-14, 0); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(0, -6); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
        break;
      }
      case 'bolt': {
        glow(ctx, x, y, 60 * s, c, 0.75);
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
        const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba(c, 0.9);
        ctx.beginPath(); ctx.ellipse(-6, 0, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fffbe8';
        ctx.beginPath(); ctx.ellipse(2, 0, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = op;
        ctx.restore();
        if (Math.random() < 0.5) world.particles.emit(this.dmgKind === 'fire' ? 'fire' : 'spark', this.x, y, { n: 1, size: 0.6 * s, speed: 0.2 });
        break;
      }
      case 'note': {
        glow(ctx, x, y, 40 * s, c, 0.6);
        ctx.save(); ctx.translate(x, y + Math.sin(this.age * 18) * 5); ctx.scale(s, s);
        ctx.font = '700 34px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 5; ctx.strokeStyle = '#1a1020'; ctx.strokeText('♪', 0, 0);
        ctx.fillStyle = c; ctx.fillText('♪', 0, 0);
        ctx.restore();
        break;
      }
      case 'wave': {
        const k = Math.min(1, this.age / 0.25);
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
        const rr = (22 + 30 * k) * s;
        for (let i = 0; i < 2; i++) {
          ctx.strokeStyle = rgba(c, (0.85 - i * 0.35) * (this.life / this.maxLife + 0.3));
          ctx.lineWidth = (8 - i * 3) * s;
          ctx.beginPath(); ctx.arc(-rr * 0.6 - i * 12, 0, rr, -0.9, 0.9); ctx.stroke();
        }
        ctx.globalCompositeOperation = op;
        ctx.restore();
        break;
      }
      case 'sprite': {
        if (this.sprite) drawSprite(ctx, this.sprite, x, y, { h: this.spriteH * s, ay: 0.5, rot: a, raw: true });
        if (this.glow) glow(ctx, x, y, 40 * s, c, 0.4);
        break;
      }
      default: { // orb
        const pulse = 1 + Math.sin(this.age * 20) * 0.08;
        glow(ctx, x, y, 46 * s * pulse, c, 0.85);
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(x, y, 10 * s * pulse, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x - 2 * s, y - 2 * s, 5.5 * s, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}
