// ZHANG HE (C034, class swordman, code SW; MyTeam Warlords 2026-10-26). Art = c034_zhanghe #2 (assets/src/c034_zhanghe/install_zhh_hero.py).
// User kit: "สกิล กระโดดฟันลงไปที่พื้นแบบหมู่ stun 2 วิ อัลติ โจมตีรอบๆตัวแบบหมู่ ด้วยระบำดาบดอกไม้ สีสันสวยงามเรืองแสง".
//   basic           swordman_basic, his own basic stats
//   zhanghe_skill   Falling Blade       he leaps (an arc, `leapT` s) to the aim point (<= reach, clamped to the arena) and slashes down
//                                       into the ground: every foe within r takes dmg and is STUNNED `stun` s (ccResist applies)
//   zhanghe_ult     Flower Blade Dance  for `dur` s he spins in a sword dance: every `tick` s every foe within r takes dmg; glowing
//                                       petals of many colours whirl round him
// Looks (stats.skill.style / stats.ult.style, 5 each)
//   a Azure      blue / white          b Sakura Gold  gold / crimson        c Violet Night  violet / silver
//   d Jade Wind  jade / white          e Rainbow      every petal a different colour
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, areaFoe, targetsFor } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { sfx, floatLabel, impactFx, slashFx } from './abilities_fx.js';
import { foesNear } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3a9aff', c2: '#c8ecff', petals: ['#3a9aff', '#8ad0ff', '#ffffff'] },
  b: { c: '#ffb43a', c2: '#fff08a', petals: ['#ffc23a', '#ff4a3a', '#fff08a'] },
  c: { c: '#a05aff', c2: '#e8dcff', petals: ['#a05aff', '#d8c8ff', '#6a6aff'] },
  d: { c: '#2ad88a', c2: '#d8ffe8', petals: ['#2ad88a', '#a8ffd0', '#ffffff'] },
  e: { c: '#ffe03a', c2: '#ffffff', petals: ['#ff4a4a', '#ff9a2a', '#ffe03a', '#3ae07a', '#3ab8ff', '#a05aff'] },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const foesNearA = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 1.25) <= r);
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
/** One glowing flower petal (a pointed oval) at x, y turned to angle a. */
function petal(ctx, x, y, s, a, c, k) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, s * 2.2, c, 0.45 * k);
  ctx.fillStyle = rgba(c, 0.95 * k); ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.6, s, 0); ctx.quadraticCurveTo(0, s * 0.6, -s, 0); ctx.fill();
  ctx.fillStyle = rgba(WHITE, 0.6 * k); ctx.beginPath(); ctx.ellipse(-s * 0.2, -s * 0.1, s * 0.35, s * 0.12, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

// ================================================================================================== skill: Falling Blade
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const sx = p.x, sy = p.y;
  let ex = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * b.reach * 0.7, ey = aim && aim.y != null ? aim.y : p.y;
  { const d = Math.hypot(ex - sx, ey - sy); if (d > b.reach) { ex = sx + (ex - sx) * b.reach / d; ey = sy + (ey - sy) * b.reach / d; } }
  if (world.clampPoint) { const c = world.clampPoint(ex, ey); if (c) { ex = c.x; ey = c.y; } }
  if (Math.abs(ex - sx) > 4) p.facing = ex > sx ? 1 : -1;
  p.casting = Math.max(p.casting || 0, b.leapT + 0.15); p.poseF = 2; p.poseT = b.leapT;
  floatLabel(world, p, 'FALLING BLADE', L.c2); shout(p, 'leap', 0.7, 1.4);
  sfx(world, 'dash', sx, { pitch: 0.9, vol: 0.55 });
  world.particles.burst('dust', sx, sy, 8, { r: 20 });
  const run = { hits: 0, stunned: new Set(), x: ex, y: ey };
  const tr = [];
  p.hopDur = p.hopT = b.leapT; p.hopH = b.height;   // player.js hopOffset: his body really jumps (like Taishi Ci)
  spawnEffect(world, { x: sx, y: sy, life: b.leapT + 0.9, topLayer: true, data: { landed: false }, update(e, w) {
    const D = e.data;
    if (!D.landed) {
      const u = Math.min(1, e.t / b.leapT);
      if (!gone(p)) { p.x = sx + (ex - sx) * u; p.y = sy + (ey - sy) * u; }
      tr.push([p.x, p.y - p.height * 0.5 - Math.sin(u * Math.PI) * b.height]); if (tr.length > 12) tr.shift();
      if (u >= 1) {   // the landing slash
        D.landed = true; D.t0 = e.t; p.poseF = 3; p.poseT = 0.3;
        for (const f of foesNearA(w, p, ex, ey, b.r)) {
          dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isSkill: true, color: L.c, flash: 0.1, knockback: 30, aoe: true });
          run.hits++; impactFx(w, f.x, hy(f), L.c, 1.2);
          if (liveA(f)) { applyStatus(f, { stun: b.stun, source: p }); if (typeof f.interrupt === 'function' && f.kind !== 'player') f.interrupt(w); run.stunned.add(f); }
        }
        slashFx(w, ex, ey - p.height * 0.4, Math.PI / 2, b.r * 0.9, 0.9, L.c, L.c2, { dur: 0.25, width: 0.35, edge: L.c2, sparks: false });
        w.fx.ring(ex, ey, 10, b.r, L.c, 0.4, 10); w.fx.light(ex, ey - 20, 320, L.c, 0.7, 0.6); w.shake(9, 0.3); w.hitstop(0.05);
        w.particles.burst('spark', ex, ey - 20, 26, { colors: [WHITE, L.c2, L.c], speed: 2.2 }); w.particles.burst('dust', ex, ey, 14, { r: 50 });
        sfx(w, 'slash', ex, { pitch: 0.7, vol: 0.7 }); sfx(w, 'hit_heavy', ex, { pitch: 0.8, vol: 0.6 });
      }
    }
  }, ground(e, ctx) {
    const D = e.data; if (!D.landed) return;
    const u = Math.min(1, (e.t - D.t0) / 0.25), A = Math.min(1, (e.life - e.t) * 1.5);
    ctx.save(); ctx.translate(ex, ey); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.6 * A)); g.addColorStop(0.5, rgba(L.c, 0.3 * A)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.9 * A); ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + 0.4, l = b.r * u * (0.6 + 0.4 * ((i * 5) % 3) / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q + 0.1) * l * 0.55, Math.sin(q + 0.1) * l * 0.55); ctx.lineTo(Math.cos(q) * l, Math.sin(q) * l); ctx.stroke(); }
    ctx.restore();
    if (b.style === 'e' || b.style === 'b') for (let i = 0; i < 10; i++) { const q = i * TAU / 10, d = b.r * 0.7 * u; petal(ctx, ex + Math.cos(q) * d, ey + Math.sin(q) * d * SQ - 4, 9, q + e.t * 3, L.petals[i % L.petals.length], A); }
  }, top(e, ctx) {   // the leap trail + a falling blade of light just before the landing
    const D = e.data; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (!D.landed) { tr.forEach(([x, y], j) => glow(ctx, x, y, 8 + 22 * j / tr.length, L.c, 0.5 * (j + 1) / tr.length)); const u = e.t / b.leapT; if (u > 0.5) { neon(ctx, L.c); ctx.strokeStyle = rgba(L.c2, (u - 0.5) * 2); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(ex, ey - 220); ctx.lineTo(ex, ey); ctx.stroke(); } }
    else { const u = Math.min(1, (e.t - D.t0) / 0.5), A = 1 - u; neon(ctx, L.c); ctx.fillStyle = rgba(L.c2, 0.9 * A); starPath(ctx, ex, ey - 20, 30 + 50 * u, 0.35, 8, u * 2); ctx.fill(); }
    ctx.restore();
  } });
  return run;
}

// ================================================================================================== ult: Flower Blade Dance
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, 'FLOWER BLADE DANCE', L.c2); shout(p, 'dance', 1, 1.6, true);
  sfx(world, 'holy', p.x, { pitch: 1.4, vol: 0.45 });
  const run = { ticks: 0, hits: 0, foes: new Set() };
  const P = []; for (let i = 0; i < 34; i++) P.push({ a: i * TAU / 34, r: 40 + (i % 5) * (b.r - 40) / 4, s: 7 + (i % 3) * 3, c: L.petals[i % L.petals.length], sp: 2.2 + (i % 4) * 0.5 });
  if (p._zhhDance && !p._zhhDance.dead) p._zhhDance.t = p._zhhDance.life;
  p._zhhDance = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { tick: 0 }, update(e, w, dt) {
    if (gone(p) || p._zhhDance !== e) { e.t = e.life; return; }
    e.x = p.x; e.y = p.y; e.data.tick += dt;
    if (Math.random() < dt * 4) { p.facing = -(p.facing || 1); }   // he turns as he dances
    p.poseF = Math.floor(e.t * 8) % 2 ? 3 : 2; p.poseT = 0.1;
    if (e.data.tick >= b.tick) {
      e.data.tick -= b.tick; run.ticks++;
      for (const f of foesNearA(w, p, p.x, p.y, b.r)) { dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c, flash: 0.05, knockback: 10, aoe: true }); run.hits++; run.foes.add(f); impactFx(w, f.x, hy(f), L.petals[run.ticks % L.petals.length], 0.8); }
      sfx(w, 'slash', p.x, { pitch: 1.2 + (run.ticks % 3) * 0.1, vol: 0.4 });
    }
  }, ground(e, ctx, w) {   // a blooming flower of light under him
    if (p._zhhDance !== e) return;
    const k = Math.min(1, e.t * 4, (e.life - e.t) * 3), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c); ctx.rotate(T * 1.5);
    for (let i = 0; i < 8; i++) { ctx.rotate(TAU / 8); ctx.fillStyle = rgba(L.petals[i % L.petals.length], 0.28 * k); ctx.beginPath(); ctx.ellipse(b.r * 0.45, 0, b.r * 0.45, b.r * 0.16, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = rgba(L.c2, 0.5 * k); ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fill();
    ctx.restore();
  }, top(e, ctx, w) {   // the whirl of petals + silver sword arcs
    if (p._zhhDance !== e) return;
    const k = Math.min(1, e.t * 4, (e.life - e.t) * 3), T = (w && w.time) || e.t, cy = p.y - p.height * 0.45;
    for (const q of P) { const a = q.a + T * q.sp, x = p.x + Math.cos(a) * q.r, y = cy + Math.sin(a) * q.r * 0.45 + Math.sin(T * 3 + q.a) * 12; petal(ctx, x, y, q.s, a + Math.PI / 2, q.c, k); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    for (let i = 0; i < 2; i++) { const a0 = T * 9 + i * Math.PI; ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(p.x, cy, b.r * 0.7, b.r * 0.3, 0, a0, a0 + 1.6); ctx.stroke(); }
    ctx.restore();
  }, lights(e, Lg) { Lg.add(p.x, p.y - 40, b.r * 1.5, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

export const ABILITIES_ZHANGHE = {
  zhanghe_skill: { cast: skill },
  zhanghe_ult: { cast: ult },
};
