// V4 boss effects (the seven guardian-beast bosses in bosses_v4.js): bright, layered glow in the style of the hero
// kits (wide additive halo -> colour band -> white-hot core, sparkles, rune discs). Every hit is still announced by a
// red fill-up telegraph. All effects stop when the owner dies. Must NOT import enemy.js.
import { clamp, rng } from '../core/math.js';
import { hitCircle, dealDamage, applyStatus } from './combat.js';
import { spawnEffect } from './entity.js';
import { glow, rgba, drawShadow } from '../core/render.js';
import { sfx, rayToBounds, setLine, inBounds, TAU } from './enemy_ai.js';

// =================================================================== drawing helpers
/** Rotating rune circle on a glowing disc (charge-up flourish under the boss / zones). a = 0..1 strength. */
export function runeDisc(ctx, x, y, r, t, color, a = 1, n = 12) {
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha *= a;
  ctx.fillStyle = rgba(color, 0.12);
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, TAU); ctx.fill();
  ctx.lineWidth = 9; ctx.strokeStyle = rgba(color, 0.22); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = rgba(color, 0.85); ctx.stroke();
  ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.72, r * 0.72 * 0.42, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = rgba(color, 0.95);
  for (let i = 0; i < n; i++) {
    const q = t * 0.9 + (i * TAU) / n, px = x + Math.cos(q) * r * 0.86, py = y + Math.sin(q) * r * 0.86 * 0.42, s = 6 + 2 * Math.sin(t * 6 + i);
    ctx.beginPath(); ctx.moveTo(px, py - s); ctx.lineTo(px + s * 0.55, py); ctx.lineTo(px, py + s); ctx.lineTo(px - s * 0.55, py); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
/** Additive 3-pass stroke along a path builder fn(ctx) (halo / colour / white core). */
export function glowPath(ctx, build, width, color, a = 1, core = '#ffffff') {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha *= a;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = width * 2.2; ctx.strokeStyle = rgba(color, 0.2); build(ctx); ctx.stroke();
  ctx.lineWidth = width; ctx.strokeStyle = rgba(color, 0.6); build(ctx); ctx.stroke();
  ctx.lineWidth = Math.max(2, width * 0.34); ctx.strokeStyle = rgba(core, 0.95); build(ctx); ctx.stroke();
  ctx.restore();
}
/** Four-point star sparkle. */
export function sparkle(ctx, x, y, s, color, a = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha *= a;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s);
  ctx.fill();
  ctx.restore();
}
/** Converging glow particles + a growing halo around the boss during a wind-up (call from windupTick). */
export function chargeAura(w, e, dt, k, color, preset = 'spark') {
  if (Math.random() < dt * 40) {
    const a = Math.random() * TAU, r = 230 * (1 - k) + 40;
    w.particles.emit(preset, e.x + Math.cos(a) * r, e.chestY() + Math.sin(a) * r * 0.6, { n: 1, colors: [color, '#ffffff'], speed: 0.4 });
  }
  if (Math.random() < dt * 6) w.fx.light(e.x, e.chestY(), 160 + 160 * k, color, 0.15, 0.6 + 0.4 * k);
}
/** A short radial bloom burst (layered rings + sparkles) for impacts. */
export function bloom(w, x, y, r, color, n = 14) {
  w.fx.ring(x, y, 10, r, color, 0.32, 14);
  w.fx.ring(x, y, 6, r * 0.7, '#ffffff', 0.24, 5);
  w.fx.light(x, y - 20, r * 1.6, color, 0.35, 1);
  w.particles.burst('spark', x, y - 16, n, { colors: [color, '#ffffff'], r: r * 0.3 });
  w.particles.burst('holy', x, y - 20, Math.round(n * 0.6), { colors: [color, '#ffffff'], r: r * 0.35 });
}

// =================================================================== glow orb projectile
function drawGlowOrb(ctx, world) {
  const x = this.x, y = this.y - this.z, s = this.size, c = this.color, core = this._core || '#ffffff';
  const pulse = 1 + Math.sin(this.age * 18) * 0.1;
  drawShadow(ctx, this.x, this.y, 14 * s, 5 * s, 0.25);
  glow(ctx, x, y, 64 * s * pulse, c, 0.85);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i < 6; i++) {                      // trail of fading glow beads
    const k = i / 6, tx = x - this.vx * 0.012 * i, ty = y - this.vy * 0.012 * i;
    ctx.fillStyle = rgba(c, 0.32 * (1 - k));
    ctx.beginPath(); ctx.arc(tx, ty, 13 * s * (1 - k * 0.6), 0, TAU); ctx.fill();
  }
  ctx.fillStyle = rgba(c, 0.9);
  ctx.beginPath(); ctx.arc(x, y, 13 * s * pulse, 0, TAU); ctx.fill();
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(x, y, 6.5 * s * pulse, 0, TAU); ctx.fill();
  ctx.restore();
  sparkle(ctx, x, y, 20 * s * pulse, '#ffffff', 0.55 + 0.3 * Math.sin(this.age * 30));
  if (world && Math.random() < 0.35) world.particles.emit('spark', this.x, y, { n: 1, colors: [c, '#ffffff'], speed: 0.2, size: 0.6 });
}
/** Glowing orb. o {x, y, angle, speed, dmg, color, core, life, radius, size, kind, hitOpts, homing, z, onHit, knockback} */
export function glowOrb(world, owner, o) {
  const p = world.spawnProjectile({ x: o.x, y: o.y, angle: o.angle, speed: o.speed, dmg: owner.dmg(o.dmg), team: 'enemy', source: owner,
    draw: 'orb', color: o.color, glow: 0, life: o.life || 4, radius: o.radius || 14, z: o.z || 60, kind: o.kind || 'magic',
    size: o.size || 1, hitOpts: o.hitOpts || null, homing: o.homing || 0, homingRange: o.homingRange || 900, onHit: o.onHit || null,
    knockback: o.knockback != null ? o.knockback : 60, trail: false });
  if (p) { p._core = o.core || '#ffffff'; p.render = function (ctx) { drawGlowOrb.call(this, ctx, world); }; }
  return p;
}

// =================================================================== flaming / glowing feather + crescent renders
export function drawGlowFeather(ctx) {
  const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), c = this.color;
  drawShadow(ctx, this.x, this.y, 14, 5, 0.25);
  glow(ctx, x, y, 46, c, 0.8);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(a); ctx.scale(1.25, 1.25);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(c, 0.35);
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.quadraticCurveTo(-20, -14, -58, -2); ctx.lineTo(-58, 2); ctx.quadraticCurveTo(-20, 14, 10, 0); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#ffd25a'; ctx.strokeStyle = '#7a1a08'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.quadraticCurveTo(4, -11, -22, -3); ctx.lineTo(-22, 3); ctx.quadraticCurveTo(4, 11, 26, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = c;
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.quadraticCurveTo(14, -7, 4, -6); ctx.lineTo(4, 6); ctx.quadraticCurveTo(14, 7, 26, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff4c0'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-28, 0); ctx.lineTo(24, 0); ctx.stroke();
  ctx.restore();
}
export function drawCrescent(ctx) {
  const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), c = this.color, k = Math.min(1, this.age / 0.2);
  const R = (40 + 26 * k) * this.size;
  glow(ctx, x, y, R * 1.3, c, 0.6);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(a);
  glowPath(ctx, (g) => { g.beginPath(); g.arc(-R * 0.55, 0, R, -1.0, 1.0); }, 18 * this.size, c, 0.95);
  ctx.restore();
}

// =================================================================== sweeping glow beam
/**
 * Glowing beam fired from the owner's chest, sweeping `sweep` radians over `dur`. Damages heroes touching its ground
 * line (each at most every `every` s). A hidden telegraph follows the beam (CPU heroes dodge it).
 * o {angle, sweep, dur, dmg, width, len, color, core, kind, hit (extra dealDamage opts), every=0.5, part}
 */
export function glowBeam(world, owner, o) {
  const color = o.color || '#9fffc8', core = o.core || '#ffffff', every = o.every || 0.5;
  const hitT = new Map();
  const hidden = owner.trackTel(world.fx.telegraphLine(owner.x, owner.y, owner.x, owner.y, o.width + 40, o.dur, { alpha: 0, light: false }));
  const st = { a: o.angle, len: 0, x2: 0, y2: 0 };
  const place = (w, t) => {
    st.a = o.angle + o.sweep * clamp(t / o.dur, 0, 1);
    st.len = Math.min(o.len, rayToBounds(w, owner.x, owner.y, st.a, 0));
    st.x2 = owner.x + Math.cos(st.a) * st.len; st.y2 = owner.y + Math.sin(st.a) * st.len;
    setLine(hidden, owner.x, owner.y, st.a, st.len);
  };
  place(world, 0);
  return spawnEffect(world, { x: owner.x, y: owner.y, life: o.dur,
    update(e, w, dt) {
      if (owner._killed) { e.dead = true; hidden.cancel(); return; }
      place(w, e.t);
      owner.aimAngle = st.a; owner.faceAngle(st.a);
      const x1 = owner.x, y1 = owner.y, vx = st.x2 - x1, vy = st.y2 - y1, l2 = vx * vx + vy * vy || 1;
      for (const p of w.players) {
        if (p.dead || p.downed) continue;
        const last = hitT.get(p);
        if (last != null && w.time - last < every) continue;
        const u = clamp(((p.x - x1) * vx + (p.y - y1) * vy) / l2, 0, 1);
        const px = x1 + vx * u, py = y1 + vy * u, rr = o.width / 2 + p.r;
        if ((p.x - px) * (p.x - px) + (p.y - py) * (p.y - py) > rr * rr) continue;
        const ho = Object.assign({ source: owner, kind: o.kind || 'magic', knockback: 90, kx: -Math.sin(st.a), ky: Math.cos(st.a), aoe: true }, o.hit || null);
        if (dealDamage(w, p, owner.dmg(o.dmg), ho) > 0) hitT.set(p, w.time);
      }
      if (Math.random() < dt * 40) w.particles.emit(o.part || 'spark', st.x2, st.y2 - 20, { n: 2, colors: [color, '#ffffff'] });
      if (Math.random() < dt * 20) { const u = Math.random(); w.particles.emit('holy', x1 + (st.x2 - x1) * u, y1 + (st.y2 - y1) * u - 46, { n: 1, colors: [color, core], speed: 0.4 }); }
    },
    end() { hidden.cancel(); },
    ground(e, ctx) {
      const fade = Math.min(1, e.t / 0.08) * Math.min(1, (o.dur - e.t) / 0.15);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineWidth = o.width * 1.6; ctx.strokeStyle = rgba(color, 0.18 * fade);
      ctx.beginPath(); ctx.moveTo(owner.x, owner.y); ctx.lineTo(st.x2, st.y2); ctx.stroke();
      ctx.restore();
    },
    top(e, ctx, w) {
      const ox = owner.x + owner.facing * owner.drawH * 0.18, oy = owner.y - owner.z - owner.drawH * (o.mouth || 0.55);
      const ex = st.x2, ey = st.y2 - 46;
      const fl = 1 + Math.sin(w.time * 50) * 0.12, fade = Math.min(1, e.t / 0.08) * Math.min(1, (o.dur - e.t) / 0.15);
      const wave = (g) => {                                           // slightly wavy, living beam
        g.beginPath(); g.moveTo(ox, oy);
        const n = 10;
        for (let i = 1; i <= n; i++) {
          const u = i / n, px = ox + (ex - ox) * u, py = oy + (ey - oy) * u, s = Math.sin(w.time * 26 + i * 1.3) * 7 * (1 - Math.abs(u - 0.5) * 1.6);
          g.lineTo(px - Math.sin(st.a) * s, py + Math.cos(st.a) * s);
        }
      };
      glowPath(ctx, wave, o.width * fl, color, fade, core);
      glow(ctx, ox, oy, 90 * fl, color, 0.95 * fade);
      glow(ctx, ex, ey, 80 * fl, color, 0.85 * fade);
      sparkle(ctx, ox, oy, 46 * fl, '#ffffff', 0.8 * fade);
      sparkle(ctx, ex, ey, 34 * fl, '#ffffff', 0.7 * fade);
    },
    lights(e, L) {
      for (let i = 1; i <= 3; i++) {
        const k = i / 3.5;
        L.add(owner.x + (st.x2 - owner.x) * k, owner.y + (st.y2 - owner.y) * k, 220, { color, intensity: 0.75, glow: 0.7 });
      }
    },
  });
}

// =================================================================== whirlpool (pulls heroes in)
/** Swirling glowing whirlpool. o {r, life, dmg (per tick), tick=0.5, pull (px/s at the rim), color, deep, kind} */
export function whirlpool(world, owner, x, y, o) {
  const R = o.r || 140, tick = o.tick || 0.5, life = o.life || 5, color = o.color || '#7fe8d0', deep = o.deep || '#0a3a3a';
  const hitT = new Map(), seed = Math.random() * 10;
  const fade = (e) => Math.min(1, e.t / 0.5) * clamp((e.life - e.t) / 0.5, 0, 1);
  const eff = spawnEffect(world, { x, y, life,
    update(e, w, dt) {
      if (owner._killed || w.over) { if (e.life - e.t > 0.5) e.life = e.t + 0.5; return; }
      const f = fade(e);
      if (f < 0.6) return;
      for (const p of w.players) {
        if (p.dead || p.downed) continue;
        const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
        if (d > R + p.r) continue;
        if (!(p.dashing || p.invuln > 0)) {                            // pull toward the eye
          const k = (o.pull || 120) * dt * (0.5 + 0.5 * (1 - d / R));
          p.x += (dx / (d || 1)) * Math.min(k, d) + (-dy / (d || 1)) * k * 0.5;
          p.y += (dy / (d || 1)) * Math.min(k, d) + (dx / (d || 1)) * k * 0.5;
        }
        const last = hitT.get(p);
        if (last != null && w.time - last < tick) continue;
        hitT.set(p, w.time);
        dealDamage(w, p, owner.dmg(o.dmg || 6), { source: owner, kind: o.kind || 'magic', aoe: true, crit: false, isDot: true, proc: true, noFx: true, silent: true, flash: 0.05, color, slow: { amt: 0.25, dur: 0.6 } });
      }
      if (Math.random() < dt * 20) { const a = Math.random() * TAU, d = R * (0.4 + Math.random() * 0.6); w.particles.emit('spark', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5 - 6, { n: 1, colors: [color, '#ffffff'], speed: 0.3 }); }
    },
    ground(e, ctx, w) {
      const f = fade(e), t = w.time;
      ctx.save();
      ctx.translate(x, y); ctx.scale(1, 0.5);
      const g = ctx.createRadialGradient(0, 0, R * 0.05, 0, 0, R);
      g.addColorStop(0, rgba(deep, 0.85 * f)); g.addColorStop(0.6, rgba(color, 0.35 * f)); g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {                                     // spiral arms
        ctx.strokeStyle = rgba(i % 2 ? '#ffffff' : color, (i % 2 ? 0.5 : 0.75) * f); ctx.lineWidth = i % 2 ? 2.5 : 5;
        ctx.beginPath();
        for (let j = 0; j <= 24; j++) {
          const u = j / 24, a = seed + i * (TAU / 4) - t * 4 + u * 4.2, rr = R * (0.12 + 0.88 * u);
          if (j) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.stroke();
      }
      ctx.lineWidth = 4; ctx.strokeStyle = rgba('#ff3a2a', 0.7 * f); ctx.setLineDash([16, 12]); ctx.lineDashOffset = -t * 30;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.restore();
    },
    lights(e, L) { L.add(x, y - 10, R * 1.5, { color, intensity: 0.5 * fade(e), glow: 0.5, soft: 0.8 }); },
  });
  if (eff) eff.hazard = { x, y, r: R, kind: 'poison' };
  return eff;
}

// =================================================================== geyser (water column)
/** Red circle -> a glowing water column bursts up (damage + knock-up stun). o {r, time, dmg, color, stun} */
export function geyser(world, owner, x, y, o) {
  const color = o.color || '#8ff0ff';
  const st = { burst: -1 };
  const tel = owner.trackTel(world.fx.telegraphCircle(x, y, o.r, o.time, { onDone: (w) => {
    if (owner._killed) return;
    hitCircle(w, owner, x, y, o.r, owner.dmg(o.dmg), { team: 'enemy', kind: 'ice', knockback: 160, stun: o.stun != null ? o.stun : 0.35 });
    bloom(w, x, y, o.r, color, 12);
    w.particles.burst('ice', x, y - 30, 16, { colors: [color, '#ffffff', '#4ac8e8'], r: o.r * 0.3 });
    w.shake(4, 0.12);
    sfx(w, 'ice', x, { vol: 0.5, pitch: 1.4 });
    st.burst = w.time;
  } }));
  spawnEffect(world, { x, y, life: o.time + 0.75,
    update(e, w, dt) {
      if (tel.cancelled && st.burst < 0) { e.dead = true; return; }
      if (st.burst < 0 && Math.random() < dt * 18) { const a = Math.random() * TAU, d = Math.random() * o.r * 0.8; w.particles.emit('frost', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, { n: 1, colors: [color, '#ffffff'], speed: 0.3 }); }
    },
    top(e, ctx, w) {
      if (st.burst < 0) return;
      const k = clamp((w.time - st.burst) / 0.7, 0, 1), h = 320 * Math.sin(Math.min(1, k * 1.6) * Math.PI * 0.5) * (1 - k * 0.3), wd = o.r * 0.9 * (1 - k * 0.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(x, y, x, y - h);
      g.addColorStop(0, rgba(color, 0.75 * (1 - k))); g.addColorStop(0.7, rgba('#ffffff', 0.55 * (1 - k))); g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - wd, y); ctx.quadraticCurveTo(x - wd * 0.4, y - h * 0.6, x, y - h); ctx.quadraticCurveTo(x + wd * 0.4, y - h * 0.6, x + wd, y); ctx.closePath(); ctx.fill();
      ctx.restore();
      glow(ctx, x, y - h * 0.5, 110, color, 0.6 * (1 - k));
    },
    lights(e, L, w) { if (st.burst >= 0) L.add(x, y - 60, o.r * 2.2, { color, intensity: 0.6 * (1 - clamp((w.time - st.burst) / 0.7, 0, 1)), glow: 0.6 }); },
  });
  return tel;
}

// =================================================================== chain lightning between heroes
/** Zap from (x, y) to the nearest other hero within range (each hero once), up to n jumps. */
export function chainZap(w, owner, from, n, range, dmg, color) {
  const done = new Set([from]);
  let cur = from;
  for (let i = 0; i < n; i++) {
    let best = null, bd = range * range;
    for (const p of w.players) {
      if (p.dead || p.downed || done.has(p)) continue;
      const d = (p.x - cur.x) ** 2 + (p.y - cur.y) ** 2;
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    w.fx.lightning(cur.x, cur.y - 50, best.x, best.y - 50, color, 0.3);
    w.fx.lightning(cur.x, cur.y - 50, best.x, best.y - 50, '#ffffff', 0.22);
    dealDamage(w, best, owner.dmg(dmg), { source: owner, kind: 'lightning', knockback: 40, stun: 0.2, aoe: true });   // chain = area (stealth rule)
    w.particles.burst('spark', best.x, best.y - 50, 8, { colors: [color, '#ffffff'] });
    done.add(best); cur = best;
  }
}

// =================================================================== glowing ground pool
/**
 * Glowing puddle (mochi, dream goo, honey, pollen, boiling water...). Heroes inside take dps (0 = none) + statuses;
 * o.healEnemies: HP per tick healed to non-boss monsters inside (pollen). o {r, life, color, deep, dps, tick=0.5, slow,
 * kind, healEnemies, bubbles=true}
 */
export function glowPool(world, owner, x, y, o) {
  const R = o.r || 100, life = o.life || 5, tick = o.tick || 0.5, color = o.color || '#ffffff', deep = o.deep || color;
  const per = o.dps > 0 ? owner.dmg(o.dps * tick) : 0, hitT = new Map(), seed = Math.random() * 100;
  let healT = 0;
  const fade = (e) => Math.min(1, e.t / 0.25) * clamp((e.life - e.t) / 0.45, 0, 1);
  const eff = spawnEffect(world, { x, y, life,
    update(e, w, dt) {
      if (w.over && e.life - e.t > 0.5) e.life = e.t + 0.5;
      if (e.life - e.t < 0.4 || w.over) return;
      for (const p of w.players) {
        if (p.dead || p.downed) continue;
        const dx = p.x - x, dy = (p.y - y) / 0.55;
        if (dx * dx + dy * dy > (R + p.r * 0.5) ** 2) continue;
        const last = hitT.get(p);
        if (last != null && w.time - last < tick) continue;
        hitT.set(p, w.time);
        const opts = { source: owner, kind: o.kind || 'magic', aoe: true, crit: false, isDot: true, proc: true, noFx: true, silent: true, flash: 0.04, color };
        if (o.slow) opts.slow = o.slow;
        if (o.burn) opts.burn = o.burn;
        if (per > 0) dealDamage(w, p, per, opts); else applyStatus(p, opts);
      }
      if (o.healEnemies) {
        healT -= dt;
        if (healT <= 0) {
          healT = tick;
          for (const en of w.enemies) {
            if (en.boss || en._killed || en.dead || en.hp >= en.maxHp) continue;
            const dx = en.x - x, dy = (en.y - y) / 0.55;
            if (dx * dx + dy * dy > R * R) continue;
            en.hp = Math.min(en.maxHp, en.hp + o.healEnemies);
            w.particles.emit('heal', en.x, en.y - 40, { n: 2, colors: [color, '#ffffff'] });
          }
        }
      }
      if (Math.random() < dt * R * 0.05) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R; w.particles.emit('spark', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.55 - 4, { n: 1, colors: [color, '#ffffff'], speed: 0.25 }); }
    },
    ground(e, ctx, w) {
      const f = fade(e), t = w.time;
      ctx.save();
      ctx.translate(x, y); ctx.scale(1, 0.55);
      const g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
      g.addColorStop(0, rgba(color, 0.6 * f)); g.addColorStop(0.7, rgba(deep, 0.42 * f)); g.addColorStop(1, rgba(deep, 0.05 * f));
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU, rr = R * (0.92 + 0.08 * Math.sin(a * 3 + seed + t * 2)); if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 4; ctx.strokeStyle = rgba(color, 0.7 * f); ctx.stroke();
      ctx.restore();
    },
    top(e, ctx, w) {
      if (o.bubbles === false) return;
      const f = fade(e), t = w.time;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.7 + i * 0.21 + seed) % 1, a = seed + i * 1.7, bx = x + Math.cos(a) * R * 0.5, by = y + Math.sin(a) * R * 0.25 - k * 18;
        ctx.globalAlpha = f * (1 - k); ctx.strokeStyle = rgba('#ffffff', 0.8); ctx.fillStyle = rgba(color, 0.35); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(bx, by, 4 + 8 * k, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    },
    lights(e, L) { L.add(x, y - 10, R * 1.5, { color, intensity: 0.45 * fade(e), glow: 0.4, soft: 0.8 }); },
  });
  if (eff) eff.hazard = { x, y, r: R, kind: 'poison' };
  return eff;
}

// =================================================================== glowing drop from the sky
/** A glowing ball falls onto a red circle. o {r, time, dmg, color, core, kind, hit (extra opts), size, fall, onLand(w,x,y,hit)} */
export function glowRain(world, owner, x, y, o) {
  const color = o.color || '#ffffff', fall = Math.min(o.fall || 0.5, o.time * 0.8), s = o.size || 1;
  const tel = owner.trackTel(world.fx.telegraphCircle(x, y, o.r, o.time, { onDone: (w) => {
    if (owner._killed) return;
    const hit = hitCircle(w, owner, x, y, o.r, owner.dmg(o.dmg), Object.assign({ team: 'enemy', kind: o.kind || 'magic', knockback: 120 }, o.hit || null));
    bloom(w, x, y, o.r, color, 10);
    w.fx.decal(x, y, o.r * 0.55, 'rgba(20,14,30,0.35)', 3);
    w.shake(4, 0.12);
    sfx(w, 'hit_heavy', x, { vol: 0.45, pitch: 1.2 });
    if (o.onLand) o.onLand(w, x, y, hit);
  } }));
  spawnEffect(world, { x, y, life: o.time,
    update(e) { if (tel.cancelled) e.dead = true; },
    ground(e, ctx) { const k = clamp((e.t - (o.time - fall)) / fall, 0, 1); if (k > 0) drawShadow(ctx, x, y, 16 + 26 * k * s, (16 + 26 * k * s) * 0.4, 0.45 * k); },
    top(e, ctx, w) {
      const k = (e.t - (o.time - fall)) / fall;
      if (k <= 0) return;
      const h = (1 - k) * (1 - k) * 900, by = y - h - 20, R = 16 * s;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(color, 0.35); ctx.lineWidth = R * 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x, by - 110 * s); ctx.stroke();
      ctx.restore();
      glow(ctx, x, by, R * 4, color, 0.85);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(color, 0.95); ctx.beginPath(); ctx.arc(x, by, R, 0, TAU); ctx.fill();
      ctx.fillStyle = o.core || '#ffffff'; ctx.beginPath(); ctx.arc(x - R * 0.2, by - R * 0.2, R * 0.5, 0, TAU); ctx.fill();
      ctx.restore();
      sparkle(ctx, x, by, R * 1.8, '#ffffff', 0.6);
    },
    lights(e, L) { const k = (e.t - (o.time - fall)) / fall; if (k > 0) L.add(x, y - (1 - k) * (1 - k) * 900, 120 * s, { color, intensity: 0.6, glow: 0.6 }); },
  });
  return tel;
}

/** Gentle pull-free status helper (re-exported for kits). */
export { applyStatus, inBounds, rng };
