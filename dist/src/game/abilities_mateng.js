// MA TENG (C085, class spearman, halberd; MyTeam Warlords 2026-10-27). Art = c085_mateng #9 (assets/src/c085_mateng/install_mt_hero.py).
// User kit: "สกิล พุ่งไปด้านหน้าสร้างความเสียหายไกลหน่อย เป็นออร่าม้าเรืองแสง วาดม้า / อัลติ ขี่ม้าสีน้ำตาล ทำม้าให้ใสเรืองแสง ความเร็วในการเคลื่อนที่,
// พลังโจมตีกายภาพ +20% ม้าชนจะสร้างความเสียหาย".
//   basic         guanyu_basic (a wide halberd sweep), his own basic stats
//   mateng_skill  Xiliang Stampede  he charges `dist` px forward (`dashT` s) wrapped in a glowing spirit-horse aura (props/xhb_horse_1..2, the
//                                   see-through brown horse drawn galloping over him): every foe in the lane (`width`) is hit once (dmg, knocked aside)
//   mateng_ult    Lord of Xiliang   rides the see-through glowing brown spirit horse (the shared ride frame p._mcRide / p.rideLift) for `dur` s:
//                                   +`speed` (20%) move speed, +`atk` (20%) PHYSICAL damage (combat.js _hdAtk), immune to slows, and the horse
//                                   TRAMPLES: every `tick` s each foe within `r` of the horse takes `trample` dmg while he moves
// Looks (stats.skill.style / stats.ult.style, 3 each): a Amber (gold + white)   b Ember (orange + red)   c Jade (teal + white)
import { spawnEffect } from './entity.js';
import { hitLine, dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba, drawSprite, drawShadow } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ffc23a', c2: '#fff4c8' },
  b: { c: '#ff6a2a', c2: '#ffd0a0' },
  c: { c: '#3affc8', c2: '#e8fff8' },
};
const HORSE = (i) => `props/xhb_horse_${i}`;   // the see-through brown spirit horse (assets/src/c069_dengai/cut_horse.py)
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function buffSpeed(p, v, t) { const B = p.buffs && p.buffs.speed; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }
export const mtRiding = (p) => !!(p && p._mtRide && p._mcRide === p._mtRide && !p._mtRide.dead && p._mtRide.data && !p._mtRide.data.over);

// ================================================================================================== skill: Xiliang Stampede
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const a = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ca = Math.cos(a), sa = Math.sin(a), sx = p.x, sy = p.y;
  let ex = sx + ca * b.dist, ey = sy + sa * b.dist;
  if (world.clampPoint) { const c = world.clampPoint(ex, ey); if (c) { ex = c.x; ey = c.y; } }
  if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
  p.casting = Math.max(p.casting || 0, b.dashT + 0.1); p.poseF = 3; p.poseT = b.dashT + 0.1; p.invuln = Math.max(p.invuln || 0, b.dashT);
  floatLabel(world, p, 'XILIANG STAMPEDE', L.c2); shout(p, 'stampede', 0.8, 1.4);
  sfx(world, 'dash', sx, { pitch: 0.7, vol: 0.6 }); sfx(world, 'horse', sx, { pitch: 1, vol: 0.5 });
  const hit = new Set(), run = { hits: 0, foes: hit };
  spawnEffect(world, { x: sx, y: sy, life: b.dashT + 0.5, topLayer: true, data: { prevU: 0 }, update(e, w) {
    const u = Math.min(1, e.t / b.dashT), D = e.data;
    if (u > D.prevU) {
      const x0 = sx + (ex - sx) * D.prevU, y0 = sy + (ey - sy) * D.prevU, x1 = sx + (ex - sx) * u, y1 = sy + (ey - sy) * u;
      if (!gone(p)) { p.x = x1; p.y = y1; }
      const hs = hitLine(w, p, x0, y0, x1, y1, b.width, b.dmg, { exclude: hit, kx: -sa * (Math.random() < 0.5 ? 1 : -1) + ca * 0.5, ky: ca * 0.5, knockback: b.knockback, isSkill: true, kind: 'phys', color: L.c2, flash: 0.08 });
      for (const t of hs) { run.hits++; impactFx(w, t.x, hy(t), L.c, 1.1); w.particles.burst('spark', t.x, hy(t), 10, { colors: [WHITE, L.c2, L.c], speed: 1.6 }); }
      if (hs.length) w.hitstop && w.hitstop(0.02);
      D.prevU = u;
    }
  }, ground(e, ctx) {   // a hoof-dust track glowing along the lane
    const A = Math.min(1, (e.life - e.t) * 2), u = Math.min(1, e.t / b.dashT), x1 = sx + (ex - sx) * u, y1 = sy + (ey - sy) * u;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const g = ctx.createLinearGradient(sx, sy, x1, y1); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(1, rgba(L.c2, 0.45 * A));
    ctx.strokeStyle = g; ctx.lineWidth = b.width * 0.8; ctx.beginPath(); ctx.moveTo(sx, sy + 6); ctx.lineTo(x1, y1 + 6); ctx.stroke(); ctx.restore();
  }, top(e, ctx, w) {   // the glowing spirit horse galloping over him + speed streaks
    if (gone(p) || e.t > b.dashT + 0.25) return;
    const T = (w && w.time) || e.t, k = e.t <= b.dashT ? Math.min(1, e.t * 10) : Math.max(0, 1 - (e.t - b.dashT) / 0.25), flip = ca < 0, hh = b.horseH;
    const fr = HORSE(1 + (Math.floor(T * 12) % 2)), hx = p.x + (flip ? -1 : 1) * 10, hy0 = p.y + 6;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, hx, hy0 - hh * 0.45, hh * 0.9, L.c, 0.5 * k);
    for (let i = 0; i < 6; i++) { const y = hy0 - hh * (0.2 + i * 0.13), x0 = hx - (flip ? -1 : 1) * (hh * 0.5 + (i % 3) * 20); ctx.strokeStyle = rgba(L.c2, 0.6 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 - (flip ? -1 : 1) * 70, y); ctx.stroke(); }
    ctx.restore();
    drawSprite(ctx, fr, hx, hy0, { h: hh, flip, alpha: 0.6 * k });
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, fr, hx, hy0, { h: hh, flip, alpha: 0.35 * k, tint: L.c2, tintAlpha: 0.8 }); ctx.restore();
  }, lights(e, Lt) { if (!gone(p)) Lt.add(p.x, p.y - 50, 260, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

// ================================================================================================== ult: Lord of Xiliang
function ult(world, p) { const b = S(p).ult; return spiritRide(world, p, b, LOOK[b.style] || LOOK.a, { label: `LORD OF XILIANG  SPEED/ATK +${Math.round(b.atk * 100)}%`, voice: 'lord' }); }

/** The shared see-through spirit-horse ride (Ma Teng's brown horse; C112 Gao Shun's black one via opts.horse): b = {dur, speed?, atk, aspd?,
 *  lift, horseH, horseX, alpha, r, tick, trample}. +speed move speed, +atk PHYSICAL damage, +aspd attack speed, slows cleared, tramples. */
export function spiritRide(world, p, b, L, opts = {}) {
  const h = p.height || 120, HS = opts.horse || HORSE;
  if (mtRiding(p)) return null;
  p.casting = Math.max(p.casting || 0, 0.25); p.poseF = 2; p.poseT = 0.3;
  shout(p, opts.voice || 'lord', 1, 1.8, true); floatLabel(world, p, opts.label || 'SPIRIT STEED', L.c2);
  world.fx.flashScreen && world.fx.flashScreen(L.c2, 0.15, 0.22); world.fx.ring(p.x, p.y, 20, 220, L.c, 0.5, 10);
  world.particles.burst('spark', p.x, p.y - h * 0.5, 24, { colors: [WHITE, L.c2, L.c], speed: 1.8 }); world.shake && world.shake(6, 0.25);
  sfx(world, 'horse', p.x, { pitch: 0.9, vol: 0.6 }); sfx(world, 'holy', p.x, { pitch: 1.1, vol: 0.4 });
  if (b.speed) buffSpeed(p, b.speed, b.dur); p._hdAtk = b.atk; p._hdAtkUntil = world.time + b.dur;
  if (b.aspd) { const A = p.buffs && p.buffs.aspd; if (A) { A.v = Math.max(A.t > 0 ? A.v : 0, b.aspd); A.t = Math.max(A.t, b.dur); } }
  p.rideLift = b.lift; if (p._mcMass == null) p._mcMass = p.mass; p.mass = Math.max(p.mass || 1, 60);
  let ride = null;
  const run = { tramples: 0 };
  const cleanup = () => {
    p.rideLift = 0; p._rideGlow = null; p.onUltRepress = null; if (p._mcRide === ride) p._mcRide = null; if (p._mtRide === ride) p._mtRide = null;
    if (p._mcMass != null) { p.mass = p._mcMass; p._mcMass = null; } p._hdAtkUntil = Math.min(p._hdAtkUntil || 0, world.time);
  };
  ride = spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.5, sortBias: -3, data: { t: 0, over: false, gal: 0, tick: 0, lx: p.x, ly: p.y }, update(e, w, dt) {
    const d = e.data; if (d.over) return;
    if (gone(p)) { d.over = true; cleanup(); e.t = e.life; return; }
    e.x = p.x; e.y = p.y; d.t += dt;
    if (d.t >= b.dur) { d.over = true; cleanup(); e.t = e.life; w.particles.burst('spark', p.x, p.y - 40, 18, { colors: [WHITE, L.c2, L.c], speed: 1.5 }); w.fx.ring(p.x, p.y, 20, 160, L.c, 0.4, 8); return; }
    p.rideLift = b.lift;
    p._rideGlow = { t: d.t, k: Math.min(1, d.t * 5), cols: [L.c, L.c2], tintA: 0, addA: 0.04 };
    if (p.status) { p.status.slow.t = 0; p.status.slow.amt = 0; p.status.chill = 0; }
    const moved = Math.hypot(p.x - d.lx, p.y - d.ly); d.gal += moved; d.lx = p.x; d.ly = p.y;
    d.tick -= dt;
    if (d.tick <= 0 && (moved > 0.2 || p.moving)) {   // the horse tramples whatever it runs into
      d.tick = b.tick;
      const hx = p.x + (p.facing || 1) * b.horseX * 2;
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || Math.hypot(t.x - hx, (t.y - p.y) / SQ) > b.r) continue;
        if (dealDamage(w, t, b.trample, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.08, knockback: 40, kx: p.facing || 1, ky: 0, aoe: true }) > 0) run.tramples++;
        impactFx(w, t.x, hy(t), L.c, 0.8);
      }
    }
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
    const x = p.x + s * b.horseX, y = p.y + 4 - bob, fr = HS(p.moving ? 1 + (Math.floor(d.gal / 40) % 2) : 0);
    drawShadow(ctx, x, p.y + 4, 70, 18, 0.25);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - hh * 0.4, hh * 0.9, L.c, 0.3 * k * pulse); ctx.restore();
    drawSprite(ctx, fr, x, y, { h: hh, flip, alpha: b.alpha * k });
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, fr, x, y, { h: hh, flip, alpha: 0.22 * k * pulse, tint: L.c2, tintAlpha: 0.8 });
    for (let j = 0; j < 8; j++) { const ph = (d.t * 1.6 + j * 0.31) % 1, fx = x - s * hh * (0.1 + j * 0.08), fy = y - hh * (0.55 + 0.15 * Math.sin(j * 1.7)) - ph * hh * 0.3; glow(ctx, fx, fy, 7 * (1 - ph) + 3, j % 2 ? L.c2 : L.c, 0.8 * k * (1 - ph)); }
    ctx.restore();
  }, lights(e, Lg) { if (!e.data.over && !gone(p)) Lg.add(p.x, p.y - 60, 300, { color: L.c, intensity: 0.75, glow: 0.45 }); } });
  ride.run = run;
  p._mcRide = ride; p._mtRide = ride;
  return ride;
}

export const ABILITIES_MATENG = {
  mateng_skill: { cast: skill },
  mateng_ult: { cast: ult },
};
