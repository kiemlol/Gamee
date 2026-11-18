// Boss attack effects shared by the boss kits: expanding shockwave rings, falling rocks, lobbed bombs,
// soul-orb rings (optionally spiralling), sweeping lasers. All hits are telegraphed; all effects stop when the
// owner dies. Must NOT import enemy.js.
import { clamp } from '../core/math.js';
import { hitCircle, dealDamage } from './combat.js';
import { spawnEffect } from './entity.js';
import { drawSprite, drawShadow, glow, rgba } from '../core/render.js';
import { sfx, rayToBounds, impactFx, setLine, TAU } from './enemy_ai.js';

/** Ring that expands from r0 to r1; heroes inside its band take damage once (dash through it to avoid). */
export function shockwave(world, owner, x, y, o) {
  const hit = new Set();
  const delay = o.delay || 0;                                       // pre-pulse at r0 (warning) before expanding
  const travel = Math.max(0.1, (o.r1 - o.r0) / o.speed), life = delay + travel;
  const color = o.color || '#ff8a4a', hw = (o.width || 50) / 2;
  const st = { r: o.r0, live: delay <= 0 };
  if (!delay) sfx(world, 'explosion', x, { vol: 0.45, pitch: 0.55 });
  const eff = spawnEffect(world, { x, y, life, data: st,
    update(e, w) {
      if (owner._killed) { e.dead = true; return; }
      if (e.t < delay) return;
      if (!st.live) { st.live = true; sfx(w, 'explosion', x, { vol: 0.45, pitch: 0.55 }); w.shake(5, 0.15); }
      const r = st.r = o.r0 + (o.r1 - o.r0) * ((e.t - delay) / travel);
      for (const p of w.players) {
        if (p.dead || p.downed || hit.has(p)) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < r - hw - p.r || d > r + hw + p.r) continue;
        hit.add(p);
        if (p.dashing || p.invuln > 0) continue;                   // dashed through it
        dealDamage(w, p, owner.dmg(o.dmg), { source: owner, knockback: 200, from: { x, y }, kind: o.kind || 'phys', aoe: true });   // aoe: ring wave hits + reveals vanish-hidden heroes (stealth rule)
      }
    },
    ground(e, ctx) {
      if (!st.live) return;
      const k = (e.t - delay) / travel;
      ctx.save();
      ctx.globalAlpha *= 0.5 * (1 - k);
      ctx.lineWidth = hw * 2.6; ctx.strokeStyle = rgba('#1a0a10', 0.5);
      ctx.beginPath(); ctx.arc(x, y, st.r, 0, TAU); ctx.stroke();
      ctx.restore();
    },
    top(e, ctx, w) {
      const k = st.live ? (e.t - delay) / travel : 0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= st.live ? 1 - k * 0.65 : 0.35 + 0.35 * Math.sin(w.time * 30);
      ctx.lineWidth = hw * 2; ctx.strokeStyle = rgba(color, 0.32);
      ctx.beginPath(); ctx.arc(x, y, st.r, 0, TAU); ctx.stroke();
      ctx.lineWidth = hw * 0.8; ctx.strokeStyle = rgba(color, 0.6);
      ctx.beginPath(); ctx.arc(x, y, st.r, 0, TAU); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(x, y, st.r + hw * 0.3, 0, TAU); ctx.stroke();
      ctx.restore();
    },
  });
  // CPU heroes read this to dash through the ring as it reaches them (bot.js)
  if (eff) eff.ring = { x, y, hw, speed: o.speed, st, hit };
  return eff;
}

/** Rock dropping from the sky onto a red fill-up circle. o {r, time, dmg, sprite, color, h} */
export function fallingRock(world, owner, x, y, o) {
  const fall = Math.min(0.45, o.time * 0.5);
  const tel = owner.trackTel(world.fx.telegraphCircle(x, y, o.r, o.time, { onDone: (w) => {
    if (owner._killed) return;
    hitCircle(w, owner, x, y, o.r, owner.dmg(o.dmg), { team: 'enemy', knockback: 140 });
    impactFx(w, x, y, o.r, o.color || '#c8a0ff', 5);
  } }));
  const spin = (x % 7) - 3.5;
  spawnEffect(world, { x, y, life: o.time + 0.02,
    update(e) { if (tel.cancelled) e.dead = true; },
    ground(e, ctx) {
      const k = clamp((e.t - (o.time - fall)) / fall, 0, 1);
      if (k > 0) drawShadow(ctx, x, y, 22 + 34 * k, (22 + 34 * k) * 0.4, 0.55 * k);
    },
    top(e, ctx) {
      const k = (e.t - (o.time - fall)) / fall;
      if (k <= 0) return;
      const h = (1 - k) * (1 - k) * 780;
      glow(ctx, x, y - h - 30, 50, o.color || '#c8a0ff', 0.35);
      drawSprite(ctx, o.sprite || 'props/rubble', x, y - h, { h: o.h || 86, rot: e.t * spin * 0.6, alpha: Math.min(1, k * 4) });
    },
  });
  return tel;
}

/** Bomb lobbed from (fromX, fromY - fromZ) onto a red circle; explodes when the circle fills. */
export function lobBomb(world, owner, x, y, o) {
  const tel = owner.trackTel(world.fx.telegraphCircle(x, y, o.r, o.time, { onDone: (w) => {
    if (owner._killed) return;
    hitCircle(w, owner, x, y, o.r, owner.dmg(o.dmg), { team: 'enemy', knockback: 150, kind: 'fire' });
    w.fx.burst(x, y - 14, o.r, '#ff9a3a');
    w.particles.burst('fire', x, y - 10, 10, { r: o.r * 0.4 });
    w.particles.burst('debris', x, y, 6, { r: o.r * 0.3 });
    w.fx.decal(x, y, o.r * 0.7, 'rgba(25,12,8,0.42)', 5);
    w.shake(5, 0.18);
    sfx(w, 'explosion', x, { vol: 0.45 });
  } }));
  const t0 = Math.min(o.throwAt || 0.45, o.time - 0.3);
  const st = { px: 0, py: 0, h: 0, on: false };
  spawnEffect(world, { x, y, life: o.time,
    update(e) {
      if (tel.cancelled) { e.dead = true; return; }
      const k = (e.t - t0) / (o.time - t0);
      st.on = k >= 0;
      if (!st.on) return;
      st.px = o.fromX + (x - o.fromX) * k; st.py = o.fromY + (y - o.fromY) * k;
      st.h = Math.sin(k * Math.PI) * 300 + (1 - k) * (o.fromZ || 200);
    },
    ground(e, ctx) { if (st.on) drawShadow(ctx, st.px, st.py, 18, 7, 0.4); },
    top(e, ctx, w) {
      if (!st.on) return;
      const bx = st.px, by = st.py - st.h - 16;
      ctx.save();
      ctx.fillStyle = '#231c2a'; ctx.strokeStyle = '#0c080e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bx, by, 16, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(bx - 5, by - 6, 5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#6a5a4a'; ctx.fillRect(bx + 4, by - 22, 6, 8);
      ctx.restore();
      glow(ctx, bx + 8, by - 24, 16 + Math.sin(w.time * 40) * 4, '#ffd060', 0.95, 0.4);
    },
    lights(e, L) { if (st.on) L.add(st.px, st.py - st.h, 90, { color: '#ffb040', intensity: 0.6, glow: 0.5 }); },
  });
  return tel;
}

/** Ring of n slow soul orbs; spin (rad/s) bends their paths into spirals. */
export function soulRing(world, owner, o) {
  const list = [];
  for (let i = 0; i < o.n; i++) {
    const a = (o.offset || 0) + (i / o.n) * TAU;
    list.push(world.spawnProjectile({ x: o.x + Math.cos(a) * 30, y: o.y + Math.sin(a) * 20, angle: a, speed: o.speed, dmg: owner.dmg(o.dmg),
      team: 'enemy', source: owner, draw: 'orb', color: o.color || '#a070ff', glow: 70, life: o.life || 4.5, radius: 13,
      z: o.z || 60, kind: 'dark', size: 1.05 }));
  }
  if (o.spin) {
    spawnEffect(world, { x: o.x, y: o.y, life: o.life || 4.5,
      update(e, w, dt) {
        for (const p of list) {
          if (p.dead) continue;
          p.angle += o.spin * dt;
          p.vx = Math.cos(p.angle) * p.speed; p.vy = Math.sin(p.angle) * p.speed;
        }
      } });
  }
  return list;
}

/**
 * Laser fired from the owner's core, sweeping `sweep` radians over `dur`. Damages heroes touching the ground line
 * (each at most every 0.6 s). A hidden telegraph follows the beam so CPU allies dodge it.
 * o {angle, sweep, dur, dmg, width, len, color}
 */
export function laserSweep(world, owner, o) {
  const color = o.color || '#ff3050';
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
      const x1 = owner.x, y1 = owner.y, vx = st.x2 - x1, vy = st.y2 - y1, l2 = vx * vx + vy * vy || 1;
      for (const p of w.players) {
        if (p.dead || p.downed) continue;
        const last = hitT.get(p);
        if (last != null && w.time - last < 0.6) continue;
        const u = clamp(((p.x - x1) * vx + (p.y - y1) * vy) / l2, 0, 1);
        const px = x1 + vx * u, py = y1 + vy * u, rr = o.width / 2 + p.r;
        if ((p.x - px) * (p.x - px) + (p.y - py) * (p.y - py) > rr * rr) continue;
        if (dealDamage(w, p, owner.dmg(o.dmg), { source: owner, kind: 'fire', knockback: 90, kx: -Math.sin(st.a), ky: Math.cos(st.a), aoe: true }) > 0) hitT.set(p, w.time);
      }
      if (Math.random() < dt * 40) w.particles.emit('fire', st.x2, st.y2 - 20, { n: 1, color });
      if (Math.random() < dt * 25) w.particles.emit('spark', st.x2, st.y2 - 20, { n: 2 });
    },
    end() { hidden.cancel(); },
    top(e, ctx, w) {
      const ox = owner.x + owner.facing * 8, oy = owner.y - owner.drawH * 0.52;
      const bx = owner.x + Math.cos(st.a) * owner.r * 0.9, by = owner.y + Math.sin(st.a) * owner.r * 0.6 - 46;
      const ex = st.x2, ey = st.y2 - 46;
      const fl = 1 + Math.sin(w.time * 50) * 0.12, fade = Math.min(1, e.t / 0.08) * Math.min(1, (o.dur - e.t) / 0.15);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= fade;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const pass = (wd, c) => { ctx.lineWidth = wd; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke(); };
      pass(o.width * 1.9 * fl, rgba(color, 0.22));
      pass(o.width * 1.0 * fl, rgba(color, 0.55));
      pass(o.width * 0.38 * fl, 'rgba(255,240,245,0.95)');
      ctx.restore();
      glow(ctx, ox, oy, 80 * fl, color, 0.9 * fade);
      glow(ctx, ex, ey, 70 * fl, color, 0.8 * fade);
    },
    lights(e, L) {
      for (let i = 1; i <= 3; i++) {
        const k = i / 3.5;
        L.add(owner.x + (st.x2 - owner.x) * k, owner.y + (st.y2 - owner.y) * k, 200, { color, intensity: 0.7, glow: 0.6 });
      }
    },
  });
}
