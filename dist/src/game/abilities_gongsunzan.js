// GONGSUN ZAN (C035, class spearman, code SP; MyTeam Warlords 2026-10-26). Art = c035_gongsunzan #2 (assets/src/c035_gongsunzan/install_gsz_hero.py).
// User kit: "สกิล พุ่งใส่ศัตรูแบบหมุนๆทะลวง ตัวที่โดนกระเด็น stun20% อัลติ ขี่ม้าขาวเรืองแสง เพิ่มความเร็ว,โจมตีกายภาพ,ป้องกันกายภาพ 15%".
//   basic             guanyu_basic (crescent sweep), his own basic stats
//   gongsunzan_skill  White Cyclone Charge  he spins like a drill and charges `dist` px along the aim (`dashT` s, clamped to the arena):
//                                           every foe in the lane (width) is hit once (dmg), knocked aside, and has `stunChance` (20%)
//                                           to be STUNNED `stun` s
//   gongsunzan_ult    White Horse General   rides a glowing white horse (props/gsz_horse_N; the shared ride frame
//                                           p._mcRide / p.rideLift) for `dur` s: horse and rider glow, +`speed` move speed, +`atk` PHYSICAL
//                                           damage (KIT_HOOKS.outgoing) and +`def` PHYSICAL DEF (combat.js _gszDef), immune to slows
// Looks (stats.skill.style / stats.ult.style, 5 each): a Pure White   b Gold Sun   c Sky Blue   d Silver Moon   e Rainbow Mane
import { spawnEffect } from './entity.js';
import { hitLine, applyStatus, KIT_HOOKS } from './combat.js';
import { glow, rgba, drawSprite, drawShadow } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';

const TAU = Math.PI * 2, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#e8f0ff', c2: '#ffffff', cols: ['#ffffff', '#e8f0ff', '#fff4d0', '#d8e8ff'] },
  b: { c: '#ffd25a', c2: '#fff4c0', cols: ['#fff4c0', '#ffd25a', '#ffffff', '#ffc23a'] },
  c: { c: '#7ac8ff', c2: '#e0f4ff', cols: ['#e0f4ff', '#7ac8ff', '#ffffff', '#a8dcff'] },
  d: { c: '#c8d0e8', c2: '#ffffff', cols: ['#ffffff', '#c8d0e8', '#e8ecff', '#a8b0d0'] },
  e: { c: '#ffe03a', c2: '#ffffff', cols: ['#ff6a6a', '#ffd23a', '#6aff9a', '#6ac8ff', '#c08aff'] },
};
const HORSE = (i) => `props/gsz_horse_${((i % 4) + 4) % 4}`;   // the white horse (assets/src/c035_gongsunzan/make_white_horse.py)
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function buffSpeed(p, v, t) { const B = p.buffs && p.buffs.speed; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }
export const gszRiding = (p) => !!(p && p._gszRide && p._mcRide === p._gszRide && !p._gszRide.dead && p._gszRide.data && !p._gszRide.data.over);

// ================================================================================================== skill
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
  const sx = p.x, sy = p.y;
  let ex = sx + ca * b.dist, ey = sy + sa * b.dist;
  if (world.clampPoint) { const c = world.clampPoint(ex, ey); if (c) { ex = c.x; ey = c.y; } }
  if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
  p.casting = Math.max(p.casting || 0, b.dashT + 0.1); p.poseF = 3; p.poseT = b.dashT + 0.1;
  floatLabel(world, p, 'WHITE CYCLONE', L.c2); shout(p, 'cyclone', 0.7, 1.4);
  sfx(world, 'dash', sx, { pitch: 0.8, vol: 0.6 }); sfx(world, 'whoosh', sx, { pitch: 1.2, vol: 0.4 });
  const hit = new Set(), run = { hits: 0, stuns: 0, foes: hit };
  const tr = [];
  spawnEffect(world, { x: sx, y: sy, life: b.dashT + 0.45, topLayer: true, data: { prevU: 0 }, update(e, w) {
    const u = Math.min(1, e.t / b.dashT), D = e.data;
    if (u > D.prevU) {
      const x0 = sx + (ex - sx) * D.prevU, y0 = sy + (ey - sy) * D.prevU, x1 = sx + (ex - sx) * u, y1 = sy + (ey - sy) * u;
      if (!gone(p)) { p.x = x1; p.y = y1; }
      const hs = hitLine(w, p, x0, y0, x1, y1, b.width, b.dmg, { exclude: hit, kx: -sa * (Math.random() < 0.5 ? 1 : -1) + ca * 0.4, ky: ca * 0.5, knockback: b.knockback, isSkill: true, kind: 'phys', color: L.c, flash: 0.06 });
      for (const t of hs) {
        run.hits++; impactFx(w, t.x, hy(t), L.c, 1.0); w.particles.burst('spark', t.x, hy(t), 8, { colors: L.cols, speed: 1.3 });
        if (live(t) && Math.random() < b.stunChance) { applyStatus(t, { stun: b.stun, source: p }); if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); run.stuns++; floatLabel(w, t, 'STUN', '#ffe07a'); }
      }
      if (hs.length) w.hitstop(0.015);
      D.prevU = u;
      tr.push([p.x, p.y - p.height * 0.45]); if (tr.length > 14) tr.shift();
    }
  }, ground(e, ctx) {
    const A = Math.min(1, (e.life - e.t) * 2.5), u = Math.min(1, e.t / b.dashT), x1 = sx + (ex - sx) * u, y1 = sy + (ey - sy) * u;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(sx, sy, x1, y1); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(1, rgba(L.c2, 0.4 * A));
    ctx.strokeStyle = g; ctx.lineWidth = b.width * 0.7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy + 6); ctx.lineTo(x1, y1 + 6); ctx.stroke(); ctx.restore();
  }, top(e, ctx, w) {   // a glowing WHITE TORNADO wrapped round him (user 2026-10-26: "เรืองแสงสีขาว ออร่า ให้เหมือนทอนนาโดหมุนใส่ศัตรู")
    if (gone(p)) return;
    const T = (w && w.time) || e.t, k = e.t <= b.dashT ? Math.min(1, e.t * 10) : Math.max(0, 1 - (e.t - b.dashT) / 0.45), h = p.height || 108;
    if (k <= 0.01) return;
    const cx = p.x, base = p.y + 4, top = p.y - h * 1.35;
    // the trail: fading wind swirls left along the lane
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, WHITE);
    tr.forEach(([x, y], j) => { const a = (j + 1) / tr.length; glow(ctx, x, y + 10, 26 * a + 6, L.c, 0.35 * k * a); });
    // body aura
    glow(ctx, cx, p.y - h * 0.5, h * 1.0, L.c2, 0.45 * k); glow(ctx, cx, p.y - h * 0.5, h * 0.55, WHITE, 0.35 * k);
    // a soft filled funnel of white light
    { const g = ctx.createLinearGradient(cx, base, cx, top); g.addColorStop(0, rgba(WHITE, 0.32 * k)); g.addColorStop(0.6, rgba(L.c2, 0.18 * k)); g.addColorStop(1, rgba(L.c, 0.05 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - 30, base); ctx.quadraticCurveTo(cx - 40, (base + top) / 2, cx - 110, top); ctx.lineTo(cx + 110, top); ctx.quadraticCurveTo(cx + 40, (base + top) / 2, cx + 30, base); ctx.closePath(); ctx.fill(); }
    // the funnel: stacked spinning rings, narrow at the feet, wide at the top, each ring a bright arc + a faint back arc
    const N = 12;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1), y = base + (top - base) * u, rx = 32 + 80 * u * u + 12 * u, ry = 9 + 11 * u, a0 = T * (14 - u * 5) + i * 0.9;
      ctx.lineWidth = 11 - 4 * u; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(L.c, 0.4 * k); ctx.beginPath(); ctx.ellipse(cx + Math.sin(T * 6 + u * 4) * 6 * u, y, rx, ry, 0, Math.PI + a0 % 1, Math.PI * 2 + a0 % 1); ctx.stroke();
      ctx.strokeStyle = rgba(i % 2 ? L.c2 : WHITE, 1 * k); ctx.beginPath(); ctx.ellipse(cx + Math.sin(T * 6 + u * 4) * 6 * u, y, rx, ry, 0, a0, a0 + 2.8); ctx.stroke();
    }
    // wind streaks and debris spinning out of the funnel
    for (let i = 0; i < 14; i++) {
      const u = (T * 1.6 + i * 0.071) % 1, ang = T * 9 + i * 2.4, r = 30 + 80 * u, y = base - u * h * 1.3;
      glow(ctx, cx + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.22, 5 + 3 * (i % 3), i % 4 ? WHITE : L.c, 0.8 * k * Math.sin(u * Math.PI));
    }
    ctx.restore();
  } });
  return run;
}

// ================================================================================================== ult
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, COLS = L.cols, h = p.height || 120;
  if (gszRiding(p)) return null;
  p.casting = Math.max(p.casting || 0, 0.25); p.poseF = 2; p.poseT = 0.3;
  shout(p, 'whitehorse', 1, 1.8, true); floatLabel(world, p, 'WHITE HORSE GENERAL', L.c2);
  world.fx.flashScreen('#ffffff', 0.18, 0.25); world.fx.ring(p.x, p.y, 20, 240, L.c, 0.5, 10); world.fx.light(p.x, p.y - 50, 440, L.c, 0.55, 1.1);
  world.particles.burst('spark', p.x, p.y - h * 0.5, 20, { colors: [WHITE, ...COLS], speed: 1.8 }); world.shake(6, 0.25);
  sfx(world, 'portal', p.x, { pitch: 1.1, vol: 0.5 }); sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.4 });
  buffSpeed(p, b.speed, b.dur); p._gszAtk = b.atk; p._gszDef = b.def; p._gszUntil = world.time + b.dur;
  p.rideLift = b.lift; if (p._mcMass == null) p._mcMass = p.mass; p.mass = Math.max(p.mass || 1, 60);
  let ride = null;
  const cleanup = () => {
    p.rideLift = 0; p._rideGlow = null; p.onUltRepress = null; if (p._mcRide === ride) p._mcRide = null; if (p._gszRide === ride) p._gszRide = null;
    if (p._mcMass != null) { p.mass = p._mcMass; p._mcMass = null; } p._gszUntil = 0;
    if (p.buffs && p.buffs.speed && Math.abs(p.buffs.speed.v - b.speed) < 1e-6) p.buffs.speed.t = 0;
  };
  ride = spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.5, sortBias: -3, data: { t: 0, over: false, gal: 0 }, update(e, w, dt) {
    const d = e.data; if (d.over) return;
    if (gone(p)) { d.over = true; cleanup(); e.t = e.life; return; }
    e.x = p.x; e.y = p.y; d.t += dt;
    if (d.t >= b.dur) { d.over = true; cleanup(); e.t = e.life; w.particles.burst('spark', p.x, p.y - 40, 18, { colors: [WHITE, ...COLS], speed: 1.5 }); w.fx.ring(p.x, p.y, 20, 160, L.c, 0.4, 8); return; }
    p.rideLift = b.lift;
    const i = Math.floor(d.t * 2.2) % COLS.length;
    p._rideGlow = { t: d.t, k: Math.min(1, d.t * 5), cols: [COLS[i], COLS[(i + 2) % COLS.length]], tintA: 0, addA: 0.04 };
    if (p.status) { p.status.slow.t = 0; p.status.slow.amt = 0; p.status.chill = 0; }
    if (p.buffs && p.buffs.speed && p.buffs.speed.t < 0.1) buffSpeed(p, b.speed, b.dur - d.t);
    d.gal += Math.hypot(p.vx, p.vy) * dt;
    if (p.moving && Math.random() < dt * 20) w.particles.emit('spark', p.x - (p.facing || 1) * 40, p.y - 10, { n: 1, colors: [WHITE, L.c], speed: 0.4 });
  }, ground(e, ctx) {
    if (e.data.over || gone(p)) return; const k = Math.min(1, e.data.t * 4), pu = 0.75 + 0.25 * Math.sin(e.data.t * 8);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 130); g.addColorStop(0, rgba(L.c2, 0.45 * k * pu)); g.addColorStop(0.55, rgba(L.c, 0.22 * k * pu)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, 130, 46, 0, 0, TAU); ctx.fill(); ctx.restore();
  }, render(e, ctx) {
    const d = e.data; if (d.over || gone(p)) return;
    const flip = p.facing < 0, s = flip ? -1 : 1, hh = b.horseH, k = Math.min(1, d.t * 5), pulse = 0.7 + 0.3 * Math.sin(d.t * 8);
    const bob = p.moving ? Math.abs(Math.sin(d.gal * 0.035)) * 4 : Math.sin(d.t * 3) * 1.2;
    const x = p.x + s * b.horseX, y = p.y + 4 - bob, fr = HORSE(p.moving ? Math.floor(d.gal / 38) : 1);
    const i = Math.floor(d.t * 2.2) % COLS.length, c1 = COLS[i], c2 = COLS[(i + 2) % COLS.length];
    drawShadow(ctx, x, p.y + 4, 70, 18, 0.35);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - hh * 0.3, hh * 0.9, c1, 0.22 * k * pulse); glow(ctx, x + s * hh * 0.25, y - hh * 0.7, hh * 0.45, c2, 0.2 * k); ctx.restore();
    drawSprite(ctx, fr, x, y, { h: hh, flip, alpha: k });   // a WHITE horse
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, fr, x, y, { h: hh, flip, alpha: 0.14 * k * pulse, tint: c1, tintAlpha: 1 });
    for (let j = 0; j < 7; j++) { const ph = (d.t * 1.8 + j * 0.37) % 1, fx = x + s * hh * (0.45 - j * 0.16), fy = y - hh * (0.62 + 0.12 * Math.sin(j * 1.7)) - ph * hh * 0.35, r = hh * 0.06 * (1 - ph); ctx.fillStyle = rgba(j % 2 ? c2 : c1, 0.7 * k * (1 - ph)); ctx.beginPath(); ctx.ellipse(fx, fy, r, r * 1.6, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
  }, lights(e, Lg) { if (!e.data.over && !gone(p)) Lg.add(p.x, p.y - 60, 300, { color: L.c, intensity: 0.75, glow: 0.45 }); } });
  p._mcRide = ride; p._gszRide = ride;
  return ride;
}
KIT_HOOKS.outgoing.gongsunzan = (world, p, t, dmg, opts) => (p._gszUntil > world.time && !opts.isDot && (opts.dmgType || p.dmgType) !== 'magic' ? dmg * (1 + (p._gszAtk || 0)) : dmg);

export const ABILITIES_GONGSUNZAN = {
  gongsunzan_skill: { cast: skill },
  gongsunzan_ult: { cast: ult },
};

