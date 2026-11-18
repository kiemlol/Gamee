// XIAHOU BA (C148, class spearman, spear; MyTeam Warlords 2026-10-27). Art = c069_dengai design #3 (assets/src/c148_xiahouba/install_xhb_hero.py).
// User kit: "สกิลบัฟเพิ่มความแรงในการโจมตีและความเร็วเคลื่อนที่ 20% / อัลติ ขี่ม้าน้ำตาล วาดขึ้นมา ทำม้าตัวใส เรืองแสง critical +20".
//   basic          guanyu_basic (a wide spear sweep), his own basic stats
//   xiahouba_skill Swift Lance    for `dur` (12) s: +`atk` (20%) PHYSICAL damage (combat.js _hdAtk) and +`speed` (20%) move speed (buffs.speed)
//   xiahouba_ult   Spirit Steed   rides a see-through glowing BROWN spirit horse (props/xhb_horse_0..2, cut from codex dga_horse by
//                                 assets/src/c069_dengai/cut_horse.py; the shared ride frame p._mcRide / p.rideLift) for `dur` s with
//                                 Critical +`crit` (20, combat.js _hdCrit) and immune to slows
// Looks (stats.skill.style / stats.ult.style, 3 each): a Amber (gold + white)   b Ember (orange + red)   c Moon (silver-blue + white)
import { spawnEffect } from './entity.js';
import { glow, rgba, drawSprite, drawShadow } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ffc23a', c2: '#fff4c8' },
  b: { c: '#ff7a2a', c2: '#ffd0a0' },
  c: { c: '#9ac8ff', c2: '#ffffff' },
};
const HORSE = (i) => `props/xhb_horse_${i}`;
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function buffSpeed(p, v, t) { const B = p.buffs && p.buffs.speed; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }
export const xhbRiding = (p) => !!(p && p._xhbRide && p._mcRide === p._xhbRide && !p._xhbRide.dead && p._xhbRide.data && !p._xhbRide.data.over);

// ================================================================================================== skill: Swift Lance
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, until = world.time + b.dur;
  p._hdAtk = b.atk; p._hdAtkUntil = until; buffSpeed(p, b.speed, b.dur);
  p.poseF = 2; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, `SWIFT LANCE  ATK +${Math.round(b.atk * 100)}%  SPEED +${Math.round(b.speed * 100)}%`, L.c2); shout(p, 'lance', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 140, L.c, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 26, { colors: [WHITE, L.c2, L.c], speed: 2.2 });
  sfx(world, 'buff', p.x, { pitch: 1, vol: 0.55 }); sfx(world, 'whoosh', p.x, { pitch: 1.3, vol: 0.4 });
  if (p._xhbFx && !p._xhbFx.dead) p._xhbFx.t = p._xhbFx.life;
  p._xhbFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._xhbFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
    ground(e, ctx, w) {   // a wind seal
      if (p._xhbFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 80); g.addColorStop(0, rgba(L.c, 0.32 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 80, 0, TAU); ctx.fill();
      ctx.rotate(T * 3); ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); for (let s = 0; s <= 1; s += 0.1) { const a = i * TAU / 3 + s * 2.4, r = 20 + s * 52; s ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.stroke(); }
      ctx.restore();
    }, render(e, ctx, w) {   // a golden aura + wind streaks + a glowing spear tip
      if (p._xhbFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1), f = p.facing || 1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 1.05, L.c, 0.4 * k); ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) { const u = (T * 2.2 + i * 0.2) % 1, y = p.y - h * (0.15 + i * 0.17), x0 = p.x - f * h * (0.4 + u * 0.7); ctx.strokeStyle = rgba(L.c2, 0.6 * (1 - u) * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 - f * 46, y); ctx.stroke(); }
      glow(ctx, p.x + f * h * 0.4, p.y - h * 1.05, 26, L.c2, 0.8 * k);
      ctx.restore();
    }, lights(e, Lt) { if (p._xhbFx === e) Lt.add(p.x, p.y - 50, 220, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
}

// ================================================================================================== ult: Spirit Steed
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, h = p.height || 120;
  if (xhbRiding(p)) return null;
  p.casting = Math.max(p.casting || 0, 0.25); p.poseF = 2; p.poseT = 0.3;
  shout(p, 'steed', 1, 1.8, true); floatLabel(world, p, `SPIRIT STEED  CRIT +${b.crit}`, L.c2);
  world.fx.flashScreen && world.fx.flashScreen(L.c2, 0.15, 0.22); world.fx.ring(p.x, p.y, 20, 220, L.c, 0.5, 10);
  world.particles.burst('spark', p.x, p.y - h * 0.5, 24, { colors: [WHITE, L.c2, L.c], speed: 1.8 }); world.shake && world.shake(6, 0.25);
  sfx(world, 'portal', p.x, { pitch: 1.1, vol: 0.5 }); sfx(world, 'holy', p.x, { pitch: 1.2, vol: 0.4 });
  p._hdCrit = b.crit; p._hdCritUntil = world.time + b.dur;
  p.rideLift = b.lift; if (p._mcMass == null) p._mcMass = p.mass; p.mass = Math.max(p.mass || 1, 60);
  let ride = null;
  const cleanup = () => {
    p.rideLift = 0; p._rideGlow = null; p.onUltRepress = null; if (p._mcRide === ride) p._mcRide = null; if (p._xhbRide === ride) p._xhbRide = null;
    if (p._mcMass != null) { p.mass = p._mcMass; p._mcMass = null; } p._hdCritUntil = Math.min(p._hdCritUntil || 0, world.time);
  };
  ride = spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.5, sortBias: -3, data: { t: 0, over: false, gal: 0 }, update(e, w, dt) {
    const d = e.data; if (d.over) return;
    if (gone(p)) { d.over = true; cleanup(); e.t = e.life; return; }
    e.x = p.x; e.y = p.y; d.t += dt;
    if (d.t >= b.dur) { d.over = true; cleanup(); e.t = e.life; w.particles.burst('spark', p.x, p.y - 40, 18, { colors: [WHITE, L.c2, L.c], speed: 1.5 }); w.fx.ring(p.x, p.y, 20, 160, L.c, 0.4, 8); return; }
    p.rideLift = b.lift;
    p._rideGlow = { t: d.t, k: Math.min(1, d.t * 5), cols: [L.c, L.c2], tintA: 0, addA: 0.04 };
    if (p.status) { p.status.slow.t = 0; p.status.slow.amt = 0; p.status.chill = 0; }
    d.gal += Math.hypot(p.vx || 0, p.vy || 0) * dt;
    if (p.moving && Math.random() < dt * 22) w.particles.emit('spark', p.x - (p.facing || 1) * 50, p.y - 10, { n: 1, colors: [WHITE, L.c2, L.c], speed: 0.4 });
  }, ground(e, ctx) {
    if (e.data.over || gone(p)) return; const k = Math.min(1, e.data.t * 4), pu = 0.75 + 0.25 * Math.sin(e.data.t * 8);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 130); g.addColorStop(0, rgba(L.c2, 0.4 * k * pu)); g.addColorStop(0.55, rgba(L.c, 0.2 * k * pu)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, 130, 46, 0, 0, TAU); ctx.fill(); ctx.restore();
  }, render(e, ctx) {   // the see-through glowing brown spirit horse under him
    const d = e.data; if (d.over || gone(p)) return;
    const flip = p.facing < 0, s = flip ? -1 : 1, hh = b.horseH, k = Math.min(1, d.t * 5), pulse = 0.7 + 0.3 * Math.sin(d.t * 8);
    const bob = p.moving ? Math.abs(Math.sin(d.gal * 0.035)) * 4 : Math.sin(d.t * 3) * 1.2;
    const x = p.x + s * b.horseX, y = p.y + 4 - bob, fr = HORSE(p.moving ? 1 + (Math.floor(d.gal / 40) % 2) : 0);
    drawShadow(ctx, x, p.y + 4, 70, 18, 0.25);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - hh * 0.4, hh * 0.9, L.c, 0.3 * k * pulse); ctx.restore();
    drawSprite(ctx, fr, x, y, { h: hh, flip, alpha: b.alpha * k });   // see-through
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, fr, x, y, { h: hh, flip, alpha: 0.22 * k * pulse, tint: L.c2, tintAlpha: 0.8 });
    for (let j = 0; j < 8; j++) { const ph = (d.t * 1.6 + j * 0.31) % 1, fx = x - s * hh * (0.1 + j * 0.08), fy = y - hh * (0.55 + 0.15 * Math.sin(j * 1.7)) - ph * hh * 0.3; glow(ctx, fx, fy, 7 * (1 - ph) + 3, j % 2 ? L.c2 : L.c, 0.8 * k * (1 - ph)); }
    ctx.restore();
  }, lights(e, Lg) { if (!e.data.over && !gone(p)) Lg.add(p.x, p.y - 60, 300, { color: L.c, intensity: 0.75, glow: 0.45 }); } });
  p._mcRide = ride; p._xhbRide = ride;
  return ride;
}

export const ABILITIES_XIAHOUBA = {
  xiahouba_skill: { cast: skill },
  xiahouba_ult: { cast: ult },
};
