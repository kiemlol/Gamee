// YU SHE (2) (C146, class spearman, glaive; MyTeam Warlords 2026-10-27). Art = c081_luzhi design #9 (assets/src/c146_yushe2/install_ys2_hero.py).
// (The DB has two Yu She rows: C110 = yushe, C146 = this one, id yushe2.)
// User kit: "สกิล ซ่อนร่าง ทำตัวใส แต่ไม่หายตัว ไม่โดนการโจมตีกายภาพใดๆ ยกเว้นเวท 10 วิ / อัลติ โจมตีรอบตัวด้วยง้าวสายฟ้า ศัตรูติดชา".
//   basic         guanyu_basic (a wide glaive sweep), his own basic stats
//   yushe2_skill  Hidden Form     for `dur` (10) s he turns SEE-THROUGH (player.js _ghostUntil) but stays targetable: every PHYSICAL hit on him is
//                                 IMMUNE, magic still hits (combat.js _ghostUntil); a pale shimmer and drifting motes around him
//   yushe2_ult    Thunder Glaive  he whirls a lightning-charged glaive: `bolts` thunderbolts strike from the sky and every foe within `r` takes dmg
//                                 and is PARALYSED (ชา, effects.js paralysis); crackling arcs ring round him
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#7ac8ff', c2: '#fff6a0', d: '#1a2a5a' },
  b: { c: '#b07aff', c2: '#e8d8ff', d: '#1a0a3a' },
  c: { c: '#3affd8', c2: '#ffffff', d: '#003a3a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
/** A jagged lightning line from (x0, y0) to (x1, y1). */
function bolt(ctx, x0, y0, x1, y1, seed, wdt, col, k) {
  const n = 9; ctx.strokeStyle = rgba(col, k); ctx.lineWidth = wdt; ctx.beginPath(); ctx.moveTo(x0, y0);
  for (let i = 1; i < n; i++) { const u = i / n, j = Math.sin(seed * 12.9 + i * 78.2) * 18; ctx.lineTo(x0 + (x1 - x0) * u + j, y0 + (y1 - y0) * u); }
  ctx.lineTo(x1, y1); ctx.stroke();
}

// ================================================================================================== skill: Hidden Form
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  p._ghostUntil = world.time + b.dur;
  floatLabel(world, p, 'HIDDEN FORM  PHYSICAL IMMUNE', L.c2); shout(p, 'hide', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 120, L.c, 0.4, 8); world.particles.burst('spark', p.x, p.y - 50, 22, { colors: [WHITE, L.c2, L.c], speed: 1.6 });
  sfx(world, 'shield', p.x, { pitch: 1.2, vol: 0.45 }); sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.3 });
  if (p._ys2Fx && !p._ys2Fx.dead) p._ys2Fx.t = p._ys2Fx.life;
  p._ys2Fx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e, w) { if (gone(p) || p._ys2Fx !== e || !(p._ghostUntil > w.time)) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
    render(e, ctx, w) {   // a pale shimmer outline + motes drifting up through him
      if (p._ys2Fx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 0.8, L.c, 0.22 * k);
      ctx.strokeStyle = rgba(L.c2, 0.35 * k); ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -T * 30;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 0.5, h * 0.42, h * 0.58, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      for (let i = 0; i < 10; i++) { const u = (T * 0.6 + i * 0.1) % 1; glow(ctx, p.x + Math.sin(i * 2.3 + T) * h * 0.4, p.y - u * h * 1.1, 7, L.c2, Math.sin(u * Math.PI) * 0.8 * k); }
      ctx.restore();
    } });
}

// ================================================================================================== ult: Thunder Glaive
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, X = p.x, Y = p.y;
  p.casting = Math.max(p.casting || 0, b.windup + 0.2);
  floatLabel(world, p, 'THUNDER GLAIVE', L.c2); shout(p, 'thunder', 1, 1.6, true);
  sfx(world, 'thunder', X, { pitch: 1.2, vol: 0.4 });
  const run = { hits: 0, paralysed: 0, done: false, strikes: [] };
  spawnEffect(world, { x: X, y: Y, life: b.windup + 1.2, topLayer: true, update(e, w) {
    if (e.t < b.windup) { if (!gone(p)) { p.poseF = Math.floor(e.t * 16) % 2 ? 3 : 2; p.poseT = 0.1; p.facing = Math.floor(e.t * 8) % 2 ? 1 : -1; } return; }
    if (run.done) return;
    run.done = true;
    const hit = targetsFor(w, p.team || 'player').filter((t) => liveA(t) && Math.hypot(t.x - X, (t.y - Y) / SQ) <= b.r);
    for (const t of hit) {
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'lightning', isUlt: true, color: L.c2, flash: 0.15, knockback: 30, kx: t.x - X, ky: t.y - Y, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { applyStatus(t, { paralysis: true, source: p }); run.paralysed++; }
      run.strikes.push({ x: t.x, y: t.y, s: Math.random() * 10 });
      impactFx(w, t.x, hy(t), L.c, 1.1);
    }
    for (let i = run.strikes.length; i < b.bolts; i++) { const a = i * 2.4, rr = b.r * (0.4 + 0.5 * ((i * 0.618) % 1)); run.strikes.push({ x: X + Math.cos(a) * rr, y: Y + Math.sin(a) * rr * SQ, s: i }); }   // extra bolts on empty ground
    w.shake && w.shake(12, 0.35); w.hitstop && w.hitstop(0.08); w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.18, 0.2); w.fx.ring(X, Y, 10, b.r, L.c2, 0.45, 12);
    w.particles.burst('spark', X, Y - 40, 44, { colors: [WHITE, L.c2, L.c], speed: 3.4 });
    sfx(w, 'thunder', X, { pitch: 0.8, vol: 0.8 }); sfx(w, 'explosion', X, { pitch: 1.3, vol: 0.4 });
  }, ground(e, ctx, w) {   // an electric ring on the ground
    const T = (w && w.time) || e.t, k = e.t < b.windup ? e.t / b.windup : Math.max(0, 1 - (e.t - b.windup) / 1.2);
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.c, 0.3 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 0; i <= 48; i++) { const a = i * TAU / 48, rr = b.r * (1 + 0.04 * Math.sin(i * 7 + T * 30)); i ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.stroke(); ctx.restore();
  }, top(e, ctx, w) {   // the whirling lightning glaive arcs, then thunderbolts from the sky onto every foe
    const T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 22;
    if (e.t < b.windup + 0.25) {
      const k = e.t < b.windup ? Math.min(1, e.t * 6) : 1 - (e.t - b.windup) / 0.25, a0 = T * 20;
      for (let i = 0; i < 2; i++) {
        ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 12; ctx.beginPath(); ctx.ellipse(X, Y - h * 0.4, b.r * 0.62, b.r * 0.24, 0, a0 + i * Math.PI, a0 + i * Math.PI + 2); ctx.stroke();
        ctx.strokeStyle = rgba(WHITE, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(X, Y - h * 0.4, b.r * 0.62, b.r * 0.24, 0, a0 + i * Math.PI + 1.4, a0 + i * Math.PI + 2); ctx.stroke();
      }
      for (let i = 0; i < 6; i++) { const a = T * 9 + i; bolt(ctx, X + Math.cos(a) * 30, Y - h * 0.5, X + Math.cos(a) * b.r * 0.6, Y - h * 0.4 + Math.sin(a) * b.r * 0.22, i + Math.floor(T * 20), 2, L.c2, 0.8 * k); }
    }
    if (e.t >= b.windup) {
      const t2 = e.t - b.windup, k = Math.max(0, 1 - t2 / 0.5);
      for (const s of run.strikes) {
        bolt(ctx, s.x + 20, s.y - 420, s.x, s.y - 10, s.s + Math.floor(t2 * 25), 9, L.c, 0.9 * k); bolt(ctx, s.x + 20, s.y - 420, s.x, s.y - 10, s.s + Math.floor(t2 * 25), 3, WHITE, k);
        glow(ctx, s.x, s.y - 10, 70, L.c2, 0.9 * k);
      }
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X, Y - 40, b.r * 1.6, { color: L.c, intensity: e.t >= b.windup ? 1 : 0.4, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_YUSHE2 = {
  yushe2_skill: { cast: skill },
  yushe2_ult: { cast: ult },
};
