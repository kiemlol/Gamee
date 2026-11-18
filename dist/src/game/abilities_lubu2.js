// LU BU (C031, id lubu2, class spearman, code SP; MyTeam Warlords 2026-10-26). Art = c031_lubu #2 (assets/src/c031_lubu2/install_lb2_hero.py).
// User kit: "สกิล พุ่งแทงด้วยหอก มีโอกาส stun 20% ให้มีม้าแสงพุ่งออกไปด้วย อัลติขี่ม้าเซ็กเทาตัวสีแดงเรืองแสง ตัวลิโป้ก็เรืองแสงเหมือนม้าเฉียว
// ความเร็วในการเคลื่อนที่,พลังโจมตี+20% 10 วิ สกิลติดตัว เมื่อลงสนามจะสร้าง ความหวาดกลัวศัตรูทุกตัว สภาพอากาศจะเป็นควันสีม่วงๆดำๆ ลอยๆ นาน 20 วิ
// สร้างความเสียหายตามค่า STR ทุกๆวิ".
//   basic        lubu_basic (abilities_lubu.js) - mounted it becomes the wide fiery sweep (p._lbRide is set while riding)
//   lubu2_skill  Phantom Steed Thrust  he LUNGES `lunge` px along the aim and thrusts; a glowing spirit horse gallops out of the
//                                      halberd tip `len` px along the lane (`width`): every foe in the lane is hit once (dmg) and
//                                      has a `stunChance` chance to be STUNNED `stun` s (bosses bossStun; ccResist applies)
//   lubu2_ult    Red Hare              rides the glowing red steed (props/lubu_horse_N, the same ride frame as Ma Chao: p._mcRide /
//                                      p.rideLift) for `dur` s: horse AND rider glow (p._rideGlow.cols, player.js), +`speed` move
//                                      speed, +`atk` damage on every hit (KIT_HOOKS.outgoing), immune to slows, trample
//   trait        Demon of the Field    the first time he stands in a room with foes: EVERY foe is terrified `fear` s (bosses only
//                                      stagger) and a purple-black smoke weather drifts over the field for `dur` s: every `tick` s
//                                      each foe takes perStr x his STR (min `min`) damage. One smoke per side (a 2nd refreshes it).
// Looks (stats.skill.style / stats.ult.style, 5 each): a Crimson   b Golden Sun   c Violet Demon   d White Flame   e Blood Shadow
import { spawnEffect } from './entity.js';
import { hitLine, hitCircle, dealDamage, applyStatus, targetsFor, KIT_HOOKS, areaFoe } from './combat.js';
import { glow, rgba, drawSprite, drawShadow } from '../core/render.js';
import { impactFx, sfx, floatLabel, slashFx } from './abilities_fx.js';
import { terrify } from './abilities_v10.js';
import { ABILITIES_LUBU } from './abilities_lubu.js';

const TAU = Math.PI * 2, WHITE = '#ffffff';
// c = main glow, c2 = bright rim, c3 = core, d = dark smoke / shadow
const LOOK = {
  a: { c: '#ff2a10', c2: '#ffb43a', c3: '#fff0c8', d: '#4a0808' },
  b: { c: '#ffa020', c2: '#fff08a', c3: '#ffffff', d: '#5a2a00' },
  c: { c: '#a03aff', c2: '#ff5a3a', c3: '#f0d8ff', d: '#1a0628' },
  d: { c: '#ff6a3a', c2: '#ffffff', c3: '#ffffff', d: '#5a1a10' },
  e: { c: '#c00818', c2: '#ff5a4a', c3: '#ffd0c0', d: '#0a0204' },
};
const HORSE = (i) => `props/lubu_horse_${((i % 4) + 4) % 4}`;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const chestY = (p) => p.y - p.height * 0.42;
export const strOf = (p) => (p.cs && ((p.cs.sheet && p.cs.sheet.STR) || p.cs.str)) || 0;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function buffSpeed(p, v, t) { const B = p.buffs && p.buffs.speed; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }
export const lubu2Riding = (p) => !!(p && p._lb2Ride && p._mcRide === p._lb2Ride && !p._lb2Ride.dead && p._lb2Ride.data && !p._lb2Ride.data.over);

/** A horse of light: the Red Hare sprite tinted in the look colour, an additive glow copy and light streaks behind it. */
function drawLightHorse(ctx, x, y, h, L, flip, t, fade, ca) {
  const s = flip ? -1 : 1, fr = HORSE(Math.floor(t * 14));
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {   // mane / tail streaks of light
    const off = (k - 1) * h * 0.16, len = h * (1.3 + 0.4 * k), y0 = y - h * 0.55 + off;
    const g = ctx.createLinearGradient(x, y0, x - s * len, y0);
    g.addColorStop(0, rgba(k ? L.c : L.c2, 0.55 * fade)); g.addColorStop(1, rgba(L.c, 0));
    ctx.strokeStyle = g; ctx.lineWidth = h * (0.2 - 0.05 * k);
    ctx.beginPath(); ctx.moveTo(x - s * h * 0.2, y0); ctx.lineTo(x - s * len, y0); ctx.stroke();
  }
  glow(ctx, x, y - h * 0.5, h * 1.05, L.c, 0.6 * fade);
  ctx.restore();
  drawSprite(ctx, fr, x, y, { h, flip, alpha: 0.85 * fade, tint: L.c, tintAlpha: 0.7 });
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  drawSprite(ctx, fr, x, y, { h, flip, alpha: 0.35 * fade, tint: L.c2, tintAlpha: 1 });
  glow(ctx, x + s * h * 0.32, y - h * 0.78, h * 0.28, L.c3, 0.45 * fade);   // the bright head
  ctx.restore();
}

// ================================================================================================== skill: Phantom Steed Thrust
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
  if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
  // the lunge (clamped to the arena)
  const sx = p.x, sy = p.y;
  let ex = sx + ca * b.lunge, ey = sy + sa * b.lunge;
  if (world.clampPoint) { const c = world.clampPoint(ex, ey); if (c) { ex = c.x; ey = c.y; } }
  p.casting = Math.max(p.casting || 0, b.lungeT + 0.1); p.poseF = 3; p.poseT = b.lungeT + 0.15;
  floatLabel(world, p, 'PHANTOM STEED', L.c2); shout(p, 'thrust', 0.7, 1.4);
  sfx(world, 'dash', p.x, { pitch: 0.8, vol: 0.6 }); sfx(world, 'boss_roar', p.x, { pitch: 2.2, vol: 0.3 });
  world.fx.ring(sx, sy, 10, 110, L.c, 0.3, 6);
  const hit = new Set(), run = { hits: 0, stuns: 0, foes: hit };
  const strike = (w, t) => {
    run.hits++; impactFx(w, t.x, hy(t), L.c, 1.0);
    w.particles.burst('spark', t.x, hy(t), 8, { colors: [WHITE, L.c2, L.c], speed: 1.3 });
    if (Math.random() < b.stunChance && live(t)) {
      applyStatus(t, { stun: t.boss ? b.bossStun : b.stun });
      if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w);
      floatLabel(w, t, 'STUN', '#ffe07a'); run.stuns++;
    }
  };
  const x0 = ex - ca * 30, y0 = ey - sa * 30, travel = b.len / b.gallop;
  spawnEffect(world, { x: sx, y: sy, life: b.lungeT + travel + 0.4, topLayer: true, data: { s: 0, prev: 0, launched: false }, update(e, w) {
    const D = e.data;
    if (e.t <= b.lungeT) {   // the lunge
      if (!gone(p)) { const u = Math.min(1, e.t / b.lungeT); p.x = sx + (ex - sx) * u; p.y = sy + (ey - sy) * u; }
      if (Math.random() < 0.8) w.particles.emit('spark', p.x - ca * 30, p.y - 30, { n: 1, colors: [WHITE, L.c], speed: 0.4 });
      return;
    }
    if (!D.launched) {   // the thrust: the halberd stabs and the horse of light bursts out of its tip
      D.launched = true;
      if (!gone(p)) { p.x = ex; p.y = ey; }
      slashFx(w, ex + ca * 10, chestY(p) + sa * 10, a, 200, 0.5, L.c, L.c3, { dur: 0.2, width: 0.2, edge: L.c2, sparks: false });
      w.fx.flashScreen(L.c2, 0.08, 0.1); w.shake(5, 0.2); w.hitstop(0.03);
      sfx(w, 'slash', ex, { pitch: 0.7, vol: 0.65 }); sfx(w, 'holy', ex, { pitch: 1.4, vol: 0.4 });
    }
    const k = e.t - b.lungeT;
    D.prev = D.s; D.s = Math.min(b.len, k * b.gallop);
    const hs = hitLine(w, p, x0 + ca * D.prev, y0 + sa * D.prev, x0 + ca * D.s, y0 + sa * D.s, b.width, b.dmg,
      { exclude: hit, kx: ca, ky: sa, knockback: b.knockback, isSkill: true, kind: 'phys', color: L.c, flash: 0.06 });
    for (const t of hs) strike(w, t);
    if (Math.random() < 0.9) w.particles.emit('spark', x0 + ca * D.s - ca * 40, y0 + sa * D.s - 10, { n: 1, colors: [WHITE, L.c2], speed: 0.5 });
    if (b.style === 'e' || b.style === 'c') { if (Math.random() < 0.5) w.particles.emit('smoke', x0 + ca * D.s - ca * 60, y0 + sa * D.s - 30, { n: 1, size: 0.7 }); }
  }, ground(e, ctx) {   // the glowing road under the horse
    const k = e.t - b.lungeT; if (k < 0) return;
    const D = e.data, A = Math.min(1, k / 0.1) * Math.min(1, (e.life - e.t) / 0.3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(x0, y0, x0 + ca * D.s, y0 + sa * D.s);
    g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(1, rgba(L.c, 0.35 * A));
    ctx.strokeStyle = g; ctx.lineWidth = b.width * 0.7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0 + 6); ctx.lineTo(x0 + ca * D.s, y0 + sa * D.s + 6); ctx.stroke();
    ctx.restore();
  }, render(e, ctx) {
    const k = e.t - b.lungeT; if (k < 0) return;
    const D = e.data, fade = Math.min(1, k / 0.08) * (D.s > b.len - 100 ? Math.max(0, (b.len - D.s) / 100) : 1);
    drawLightHorse(ctx, x0 + ca * D.s, y0 + sa * D.s + 16, b.horseH, L, ca < 0, k, fade, ca);
    if (b.style === 'b' || b.style === 'd') {   // a sun / white-hot halo behind the horse
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x0 + ca * D.s, y0 + sa * D.s - b.horseH * 0.5, b.horseH * 1.4, L.c2, 0.3 * fade); ctx.restore();
    }
  }, lights(e, Lg) { const k = e.t - b.lungeT; if (k >= 0) Lg.add(x0 + ca * e.data.s, y0 + sa * e.data.s - 50, 220, { color: L.c, intensity: 0.7, glow: 0.45 }); } });
  return run;
}

// ================================================================================================== ult: Red Hare
const RIDE_COLS = {
  a: ['#ff2a10', '#ff6a1a', '#ffb43a', '#ff3a20'], b: ['#ff3a10', '#ffa020', '#fff08a', '#ff7a20'], c: ['#ff2a10', '#a03aff', '#ff5a3a', '#c06aff'],
  d: ['#ff3a10', '#ffffff', '#ffb43a', '#fff0c8'], e: ['#c00818', '#4a0808', '#ff3a2a', '#800010'],
};
function ult(world, p) {
  const b = S(p).ult, st = b.style || 'a', L = LOOK[st] || LOOK.a, COLS = RIDE_COLS[st] || RIDE_COLS.a, h = p.height || 120;
  if (lubu2Riding(p)) return null;
  p.casting = Math.max(p.casting || 0, 0.25); p.poseF = 2; p.poseT = 0.3;
  shout(p, 'redhare', 1, 1.8, true);
  world.fx.flashScreen(L.c2, 0.2, 0.28);
  world.fx.ring(p.x, p.y, 20, 260, L.c, 0.5, 10); world.fx.ring(p.x, p.y, 10, 190, L.c2, 0.42, 8);
  world.fx.light(p.x, p.y - 50, 460, L.c, 0.55, 1.1);
  world.particles.burst('fire', p.x, p.y - h * 0.3, 22, { r: 60 });
  world.particles.burst('spark', p.x, p.y - h * 0.5, 16, { colors: [WHITE, L.c2, L.c], speed: 1.8 });
  world.shake(7, 0.3);
  sfx(world, 'portal', p.x, { pitch: 0.9, vol: 0.5 }); sfx(world, 'boss_roar', p.x, { pitch: 1.8, vol: 0.45 });
  floatLabel(world, p, 'RED HARE!', L.c2);
  buffSpeed(p, b.speed, b.dur);
  p.rideLift = b.lift;
  if (p._mcMass == null) p._mcMass = p.mass;
  p.mass = Math.max(p.mass || 1, 60);
  const hit = new Map();
  let ride = null;
  const cleanup = () => {
    p.rideLift = 0; p._rideGlow = null; p.onUltRepress = null;
    if (p._mcRide === ride) p._mcRide = null; if (p._lb2Ride === ride) p._lb2Ride = null; if (p._lbRide === ride) p._lbRide = null;
    if (p._mcMass != null) { p.mass = p._mcMass; p._mcMass = null; }
    if (p.buffs && p.buffs.speed && Math.abs(p.buffs.speed.v - b.speed) < 1e-6) p.buffs.speed.t = 0;
  };
  ride = spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.5, sortBias: -3, data: { t: 0, over: false, gal: 0 }, update(e, w, dt) {
    const d = e.data;
    if (d.over) return;
    if (gone(p)) { d.over = true; cleanup(); e.t = e.life; return; }
    e.x = p.x; e.y = p.y; d.t += dt;
    if (d.t >= b.dur) {
      d.over = true; cleanup(); e.t = e.life;
      w.particles.burst('fire', p.x, p.y - 40, 18, { r: 60 }); w.fx.ring(p.x, p.y, 20, 180, L.c, 0.4, 8); sfx(w, 'fire', p.x, { pitch: 1.1, vol: 0.45 });
      return;
    }
    p.rideLift = b.lift;
    const i = Math.floor(d.t * 2.2) % COLS.length;   // horse + rider glow in the same flowing colours (like Ma Chao)
    p._rideGlow = { t: d.t, k: Math.min(1, d.t * 5), cols: [COLS[i], COLS[(i + 2) % COLS.length]], tintA: 0.2, addA: 0.16 };
    if (p.status) { p.status.slow.t = 0; p.status.slow.amt = 0; p.status.chill = 0; }
    if (p.buffs && p.buffs.speed && p.buffs.speed.t < 0.1) buffSpeed(p, b.speed, b.dur - d.t);
    d.gal += Math.hypot(p.vx, p.vy) * dt;
    if (p.moving) {
      const now = w.time, mv = Math.hypot(p.vx, p.vy) || 1, fx = p.vx / mv, fy = p.vy / mv;
      const hs = hitCircle(w, p, p.x + fx * 16, p.y + fy * 10, b.trampleR, b.trampleDmg,
        { filter: (t) => !(hit.get(t) > now - b.trampleCd), isUlt: true, kind: 'phys', color: L.c, flash: 0.06 });
      for (const t of hs) {
        hit.set(t, now);
        const side = (t.x - p.x) * -fy + (t.y - p.y) * fx >= 0 ? 1 : -1;
        if (!t.dead && typeof t.applyKnockback === 'function') t.applyKnockback(-fy * side * 0.85 + fx * 0.45, fx * side * 0.85 + fy * 0.45, 120);
        impactFx(w, t.x, hy(t), L.c, 0.9);
      }
      if (hs.length) { w.hitstop(0.012); w.shake(3, 0.08); }
      if (Math.random() < dt * 24) w.particles.emit(st === 'e' ? 'smoke' : 'fire', p.x - (p.facing || 1) * 34, p.y - 8, { n: 1, size: 0.8 });
    }
    if (Math.random() < dt * 10) w.particles.emit('spark', p.x + (Math.random() - 0.5) * 90, p.y - 40 - Math.random() * 70, { n: 1, colors: [WHITE, L.c2, L.c], speed: 0.4 });
  }, ground(e, ctx) {
    if (e.data.over || gone(p)) return;
    const k = Math.min(1, e.data.t * 4), pu = 0.75 + 0.25 * Math.sin(e.data.t * 8);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 130);
    g.addColorStop(0, rgba(L.c2, 0.4 * k * pu)); g.addColorStop(0.55, rgba(L.c, 0.22 * k * pu)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, 130, 46, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }, render(e, ctx) {
    const d = e.data;
    if (d.over || gone(p)) return;
    const flip = p.facing < 0, s = flip ? -1 : 1, hh = b.horseH, k = Math.min(1, d.t * 5), pulse = 0.7 + 0.3 * Math.sin(d.t * 8);
    const bob = p.moving ? Math.abs(Math.sin(d.gal * 0.035)) * 4 : Math.sin(d.t * 3) * 1.2;
    const x = p.x + s * b.horseX, y = p.y + 4 - bob, fr = HORSE(p.moving ? Math.floor(d.gal / 38) : 1);
    const i = Math.floor(d.t * 2.2) % COLS.length, c1 = COLS[i], c2 = COLS[(i + 2) % COLS.length];
    drawShadow(ctx, x, p.y + 4, 70, 18, 0.35);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y - hh * 0.45, hh * 1.05, c1, 0.45 * k * pulse);
    glow(ctx, x + s * hh * 0.25, y - hh * 0.7, hh * 0.45, c2, 0.35 * k);
    ctx.restore();
    drawSprite(ctx, fr, x, y, { h: hh, flip, alpha: k, tint: '#ff2a10', tintAlpha: 0.25 });   // the RED Hare
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, fr, x, y, { h: hh, flip, alpha: 0.3 * k * pulse, tint: c1, tintAlpha: 1 });   // glowing like Ma Chao's horse
    for (let j = 0; j < 7; j++) {   // flame / light licks along mane and tail
      const ph = (d.t * 1.8 + j * 0.37) % 1, fx = x + s * hh * (0.45 - j * 0.16), fy = y - hh * (0.62 + 0.12 * Math.sin(j * 1.7)) - ph * hh * 0.35;
      const r = hh * 0.07 * (1 - ph);
      ctx.fillStyle = rgba(j % 2 ? c2 : c1, 0.7 * k * (1 - ph));
      ctx.beginPath(); ctx.ellipse(fx, fy, r, r * 1.6, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }, top(e, ctx) {   // rising sparks of light around horse and rider
    const d = e.data;
    if (d.over || gone(p)) return;
    const k = Math.min(1, d.t * 4);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 8; j++) {
      const ph = (d.t * 1.4 + j * 0.173) % 1, side = j % 2 ? 1 : -1, x = p.x + side * (78 + (j % 3) * 8), y = p.y - 10 - ph * 110;
      const r = 6 * (1 - ph) + 1.5;
      ctx.fillStyle = rgba(j % 3 ? L.c : L.c2, 0.5 * k * (1 - ph));
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.7, r * 1.6, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }, lights(e, Lg) { if (!e.data.over && !gone(p)) Lg.add(p.x, p.y - 60, 320, { color: L.c, intensity: 0.8, glow: 0.45 }); } });
  p._mcRide = ride; p._lb2Ride = ride; p._lbRide = ride;   // _lbRide: lubu_basic turns into the wide mounted sweep
  return ride;
}
// Red Hare: +atk on every hit while riding (not DoTs)
KIT_HOOKS.outgoing.lubu2 = (world, p, t, dmg, opts) => (lubu2Riding(p) && !opts.isDot ? dmg * (1 + (S(p).ult.atk || 0)) : dmg);

// ================================================================================================== trait: Demon of the Field
const sideOf = (p) => (p._side === 'red' || p.team === 'red' ? 'red' : 'blue');
export function startSmoke(world, p) {
  const T = p.hero.trait, side = sideOf(p), reg = world._lb2Smoke || (world._lb2Smoke = {}), cur = reg[side];
  if (cur && !cur.dead && cur.data.left > 0) { cur.data.left = Math.max(cur.data.left, T.dur); cur.data.src = p; return cur; }
  shout(p, 'dread', 1, 1.8, true);
  floatLabel(world, p, 'DEMON OF THE FIELD', '#c04aff');
  sfx(world, 'curse', p.x, { pitch: 0.7, vol: 0.55 }); sfx(world, 'boss_roar', p.x, { pitch: 0.7, vol: 0.3 });
  world.fx.flashScreen('#120818', 0.5, 0.45);
  const puffs = [];
  for (let i = 0; i < 22; i++) puffs.push({ u: (i * 0.618) % 1, v: (i * 0.371 + 0.11) % 1, s: 0.6 + ((i * 7) % 5) * 0.15, ph: i * 1.7, c: i % 3 });
  const D = { left: T.dur, src: p, feared: new Set(), k: 0, tickT: 0, puffs, dealt: 0 };
  const eff = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: D, update(e, w, dt) {
    const src = D.src;
    D.left -= dt; D.tickT += dt;
    D.k = Math.max(0, Math.min(1, Math.min((T.dur - D.left + 0.0001) / 0.8, (D.left + 1) / 1)));
    if (D.left > 0 && src && !src.dead) {
      for (const f of targetsFor(w, src.team)) {   // every foe on the field (now or arriving) is terrified once
        if (!live(f) || f.invulnerable || D.feared.has(f)) continue;
        D.feared.add(f); terrify(w, f, { terror: f.kind === 'player' ? T.fear * 0.5 : T.fear, bossStagger: T.bossStagger }, src);
      }
      if (D.tickT >= T.tick) {   // the smoke burns: perStr x STR every tick
        D.tickT -= T.tick;
        const dmg = Math.max(T.min, T.perStr * strOf(src));
        for (const f of targetsFor(w, src.team)) {   // map-wide smoke tick = AREA (stealth rule)
          if (!liveA(f)) continue;
          const got = dealDamage(w, f, dmg * (f.boss ? 0.5 : 1), { source: src, kind: 'magic', dmgType: 'magic', crit: false, isDot: true, color: '#b07aff', noFx: true, silent: true, flash: 0.04, aoe: true });
          D.dealt += got || 0;
          if (Math.random() < 0.6) w.particles.emit('shadow', f.x + (Math.random() - 0.5) * 30, hy(f), { n: 1, size: 0.6 });
        }
      }
    }
    if (D.left <= -1) { e.t = e.life; e.dead = true; if (reg[side] === e) reg[side] = null; }
  }, ground(e, ctx, w) {   // a dark violet wash on the field (under the actors)
    if (D.k <= 0.01) return;
    const R = w.camera.viewRect(80);
    ctx.fillStyle = rgba('#0c0414', 0.3 * D.k); ctx.fillRect(R.x, R.y, R.w, R.h);
  }, render(e, ctx, w) {   // drifting purple-black smoke clouds (translucent, the middle stays readable)
    if (D.k <= 0.01) return;
    const R = w.camera.viewRect(120), T2 = w.time, K = D.k;
    ctx.save();
    const cx = R.x + R.w / 2, cy = R.y + R.h / 2, g = ctx.createRadialGradient(cx, cy, Math.min(R.w, R.h) * 0.3, cx, cy, Math.max(R.w, R.h) * 0.62);
    g.addColorStop(0, 'rgba(10,2,16,0)'); g.addColorStop(1, rgba('#0a0212', 0.6 * K));
    ctx.fillStyle = g; ctx.fillRect(R.x, R.y, R.w, R.h);
    for (const s of D.puffs) {
      const x = R.x + ((s.u + T2 * 0.025 * s.s) % 1) * (R.w + 240) - 120, y = R.y + R.h * (0.1 + 0.8 * s.v) + Math.sin(T2 * 0.9 + s.ph) * 30;
      const r = 70 * s.s, a = 0.32 * K * (0.7 + 0.3 * Math.sin(T2 * 1.3 + s.ph));
      const col = s.c === 0 ? '#2a0a3a' : s.c === 1 ? '#120616' : '#4a1a6a';
      const gg = ctx.createRadialGradient(x, y, 4, x, y, r);
      gg.addColorStop(0, rgba(col, a)); gg.addColorStop(0.6, rgba(col, a * 0.6)); gg.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(x, y, r * 1.5, r, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + r * 0.7, y - r * 0.25, r, r * 0.7, 0, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {   // violet embers drifting up through the smoke
      const u = (i * 0.383 + T2 * 0.05) % 1, x = R.x + ((i * 0.618) % 1) * R.w, y = R.y + R.h * (1 - u);
      glow(ctx, x + Math.sin(T2 + i) * 14, y, 10, '#b07aff', 0.5 * K * Math.sin(u * Math.PI));
    }
    ctx.restore();
  } });
  reg[side] = eff;
  return eff;
}
KIT_HOOKS.tick = KIT_HOOKS.tick || {};
KIT_HOOKS.tick.lubu2 = (world, p) => {
  if (p._lb2SmokeW === world || gone(p) || !world || !p.hero.trait) return;
  const foes = targetsFor(world, p.team);
  if (!foes || !foes.some(live)) return;
  p._lb2SmokeW = world;
  startSmoke(world, p);
};

export const ABILITIES_LUBU2 = {
  lubu2_skill: { cast: skill },
  lubu2_ult: { cast: ult },
};
void ABILITIES_LUBU;   // lubu_basic is shared (ABILITIES_LUBU stays registered in abilities.js)
