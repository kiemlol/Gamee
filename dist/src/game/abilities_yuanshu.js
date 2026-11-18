// YUAN SHU (C032, class gunner, code GU, long gun; MyTeam Warlords 2026-10-26). Art = c032_yuanshu #8 (assets/src/c032_yuanshu/install_ys_hero.py).
// User kit: "สกิล หมู่ห่ากระสุนโจมตีลงมา ใครโดนจะทำให้ช้าลง 20% อัลติ ยิงโจมตีรุนแรงมากๆ 1 เป้าหมาย Stun100% 3 วิ ทำกระสุนสวยๆ เรืองแสง อลังการ".
//   basic         gunner_basic (one musket ball; trait Imperial Musket = long gun +10% Crit, memory feedback-gunner-kit-rule)
//   yuanshu_skill Imperial Bullet Rain  he fires straight up; a golden target circle (r) opens at the aim point (<= reach) and after
//                                       `delay` s `waves` waves of glowing bullets rain into it, `gap` s apart: every wave hits every
//                                       foe inside for dmg and SLOWS it `slow` (20%) for slowDur s
//   yuanshu_ult   Heaven's Mandate Shot locks on the foe nearest the aim (<= range), charges `charge` s (a sight line), then fires
//                                       ONE huge glowing dragon bullet: dmg x his power + a guaranteed STUN `stun` s (bosses too,
//                                       ccResist ignored) and a big burst
// Looks (stats.skill.style / stats.ult.style, 5 each): a Imperial Gold   b Jade Dragon   c Violet Seal   d Azure Frost   e Crimson Sun
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, hitCircle } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos, muzzleFx } from './abilities_fx.js';

const TAU = Math.PI * 2, WHITE = '#ffffff';
// c = main glow, c2 = rim / accent, c3 = core
const LOOK = {
  a: { c: '#ffc23a', c2: '#fff08a', c3: '#ffffff' },
  b: { c: '#2ad88a', c2: '#ffd25a', c3: '#e8fff0' },
  c: { c: '#a05aff', c2: '#ffd25a', c3: '#f4e8ff' },
  d: { c: '#3ab8ff', c2: '#c8f4ff', c3: '#ffffff' },
  e: { c: '#ff4a1a', c2: '#ffc23a', c3: '#fff0c8' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; }

/** One falling glowing bullet (a streak with a bright head). */
function fallingBullet(ctx, x, y, L, k, len = 70) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
  const g = ctx.createLinearGradient(x, y - len, x, y);
  g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(1, rgba(L.c2, 0.9 * k));
  ctx.strokeStyle = g; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y - len); ctx.lineTo(x, y); ctx.stroke();
  glow(ctx, x, y, 16, L.c, 0.8 * k);
  ctx.fillStyle = rgba(L.c3, k); ctx.beginPath(); ctx.ellipse(x, y, 3.5, 6, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

// ================================================================================================== skill: Imperial Bullet Rain
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let cx = aim.x, cy = aim.y; const d = Math.hypot(cx - p.x, cy - p.y);
  if (d > b.reach) { cx = p.x + (cx - p.x) / d * b.reach; cy = p.y + (cy - p.y) / d * b.reach; }
  if (world.clampPoint) { const c = world.clampPoint(cx, cy); if (c) { cx = c.x; cy = c.y; } }
  p.poseF = 3; p.poseT = 0.3;
  floatLabel(world, p, 'IMPERIAL BULLET RAIN', L.c2); shout(p, 'rain', 0.7, 1.4);
  const m = handPos(p, -Math.PI / 2);
  muzzleFx(world, m.x, m.y - m.z, -Math.PI / 2, L.c2, 1.0);
  world.particles.burst('spark', m.x, m.y - m.z - 20, 14, { colors: [WHITE, L.c2, L.c], speed: 1.6 });
  sfx(world, 'thunder', p.x, { pitch: 1.6, vol: 0.4 });
  const run = { waves: 0, hits: 0, slowed: new Set(), x: cx, y: cy };
  const total = b.delay + (b.waves - 1) * b.gap + 0.6;
  const drops = [];   // render-only falling bullets
  for (let i = 0; i < b.waves; i++) {
    spawnEffect(world, { x: cx, y: cy, life: b.delay + i * b.gap + 0.001, end(e, w) {
      if (gone(p)) return;
      run.waves++;
      const hs = hitCircle(w, p, cx, cy, b.r, b.dmg, { isSkill: true, kind: 'phys', color: L.c, flash: 0.05, knockback: 0, slow: { amt: b.slow, dur: b.slowDur } });
      for (const t of hs) { run.hits++; run.slowed.add(t); impactFx(w, t.x, hy(t), L.c, 0.6); }
      for (let j = 0; j < 4; j++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * b.r; w.particles.burst('spark', cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6, 3, { colors: [WHITE, L.c2, L.c], speed: 0.8 }); }
      w.shake(2, 0.08); sfx(w, 'hit_heavy', cx, { pitch: 1.8 + i * 0.05, vol: 0.25 });
    } });
  }
  spawnEffect(world, { x: cx, y: cy, life: total, topLayer: true, update(e, w, dt) {
    if (e.t < b.delay - 0.25 || e.t > total - 0.4) return;
    const n = Math.round(b.bullets * dt / b.gap);
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * b.r; drops.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.6, t: 0, T: 0.25 + Math.random() * 0.1 }); }
    for (const q of drops) q.t += dt;
    for (let i = drops.length - 1; i >= 0; i--) if (drops[i].t >= drops[i].T) drops.splice(i, 1);
  }, ground(e, ctx, w) {   // the golden target circle with a turning seal
    const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3), T = w.time;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.6); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r);
    g.addColorStop(0, rgba(L.c, 0.25 * k)); g.addColorStop(0.8, rgba(L.c, 0.12 * k)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    neon(ctx, L.c); ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.72, 0, TAU); ctx.stroke();
    ctx.rotate(T * 0.8);
    for (let i = 0; i < 8; i++) { ctx.rotate(TAU / 8); ctx.beginPath(); ctx.moveTo(b.r * 0.74, 0); ctx.lineTo(b.r * 0.96, 0); ctx.stroke(); }
    ctx.fillStyle = rgba(L.c2, 0.6 * k); starPath(ctx, 0, 0, b.r * 0.22, 0.45, 5, 0); ctx.fill();
    ctx.restore();
  }, top(e, ctx) {
    for (const q of drops) { const u = q.t / q.T; fallingBullet(ctx, q.x, q.y - (1 - u) * 260, L, Math.min(1, u * 3)); if (u > 0.85) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, q.x, q.y, 22, L.c2, 0.7); ctx.restore(); } }
  }, lights(e, Lg) { Lg.add(cx, cy, b.r * 1.6, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Heaven's Mandate Shot
/** The dragon bullet: white-hot core, two spiralling light ribbons, a long glowing trail, sparkles. */
function dragonBullet(ctx, x, y, a, L, T, tr) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  tr.forEach(([tx, ty], j) => glow(ctx, tx, ty, 26 * (j + 1) / tr.length + 6, L.c, 0.5 * (j + 1) / tr.length));
  const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
  neon(ctx, L.c);
  for (let s = 0; s < 2; s++) {   // two ribbons coiling around the flight line (the dragon)
    ctx.strokeStyle = rgba(s ? L.c2 : L.c, 0.9); ctx.lineWidth = s ? 4 : 6; ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, back = u * 180, w = Math.sin(T * 18 + u * 9 + s * Math.PI) * 18 * (1 - u * 0.6);
      const px = x - ca * back + nx * w, py = y - sa * back + ny * w;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  glow(ctx, x, y, 70, L.c, 0.9); glow(ctx, x, y, 34, L.c2, 1);
  ctx.fillStyle = rgba(L.c3, 1); ctx.beginPath(); ctx.ellipse(x, y, 16, 10, a, 0, TAU); ctx.fill();
  // the dragon head: two horn sparks ahead of the core
  for (const s of [-1, 1]) glow(ctx, x + ca * 18 + nx * s * 12, y + sa * 18 + ny * s * 12, 10, L.c3, 0.9);
  ctx.restore();
}
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let tgt = null, best = Infinity;
  for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.range) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < best) { best = d; tgt = f; } }
  const run = { tgt, hit: false, dmg: 0 };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  floatLabel(world, p, "HEAVEN'S MANDATE", L.c2); shout(p, 'mandate', 1, 1.6, true);
  p.facing = tgt.x >= p.x ? 1 : -1; p.casting = Math.max(p.casting || 0, b.charge + 0.25); p.poseF = 2; p.poseT = b.charge;
  sfx(world, 'portal', p.x, { pitch: 1.6, vol: 0.45 });
  // charge: light gathers at the muzzle + a sight line to the target
  spawnEffect(world, { x: p.x, y: p.y, life: b.charge, topLayer: true, update(e, w) { if (gone(p)) e.t = e.life; else if (Math.random() < 0.7) { const m = handPos(p, Math.atan2(hy(tgt) - p.y, tgt.x - p.x)); w.particles.emit('spark', m.x + (Math.random() - 0.5) * 80, m.y - m.z + (Math.random() - 0.5) * 80, { n: 1, colors: [WHITE, L.c2, L.c], speed: 0.3 }); } },
    top(e, ctx, w) {
      if (gone(p) || !live(tgt)) return;
      const k = e.t / b.charge, a = Math.atan2(hy(tgt) - p.y, tgt.x - p.x), m = handPos(p, a), mx = m.x, my = m.y - m.z;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      ctx.strokeStyle = rgba(L.c2, 0.25 + 0.5 * k); ctx.lineWidth = 1.5 + 2 * k; ctx.setLineDash([12, 10]); ctx.lineDashOffset = -w.time * 80;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tgt.x, hy(tgt)); ctx.stroke(); ctx.setLineDash([]);
      glow(ctx, mx, my, 20 + 50 * k, L.c, 0.5 + 0.4 * k); glow(ctx, mx, my, 10 + 16 * k, L.c3, 0.9);
      ctx.translate(tgt.x, hy(tgt)); ctx.rotate(w.time * 3); ctx.strokeStyle = rgba(L.c2, 0.9); ctx.lineWidth = 3;   // lock-on seal
      ctx.beginPath(); ctx.arc(0, 0, 40 - 12 * k, 0, TAU); ctx.stroke();
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(26 - 8 * k, 0); ctx.lineTo(52 - 8 * k, 0); ctx.stroke(); }
      ctx.restore();
    } });
  spawnEffect(world, { x: p.x, y: p.y, life: b.charge + 0.001, end(e, w) {
    if (gone(p)) return;
    const a0 = Math.atan2(hy(tgt) - p.y, tgt.x - p.x), m = handPos(p, a0), sx = m.x, sy = m.y - m.z;
    muzzleFx(w, sx, sy, a0, L.c2, 2.0); w.fx.flashScreen(L.c2, 0.18, 0.15); w.shake(8, 0.25);
    w.fx.ring(sx, sy + m.z, 10, 120, L.c, 0.3, 6);
    sfx(w, 'thunder', p.x, { pitch: 0.8, vol: 0.7 }); sfx(w, 'explosion', p.x, { pitch: 1.6, vol: 0.4 });
    p.poseF = 3; p.poseT = 0.3;
    const fly = Math.max(0.15, Math.hypot(tgt.x - sx, hy(tgt) - sy) / b.speed), tr = [];
    spawnEffect(w, { x: sx, y: sy, life: fly, topLayer: true, data: { x: sx, y: sy, a: a0 }, update(e2) {
      const u = Math.min(1, e2.t / fly), D = e2.data, tx = live(tgt) ? tgt.x : D.tx || tgt.x, ty = live(tgt) ? hy(tgt) : D.ty || hy(tgt);
      D.tx = tx; D.ty = ty; const nx = sx + (tx - sx) * u, ny = sy + (ty - sy) * u;
      D.a = Math.atan2(ny - D.y, nx - D.x) || D.a; D.x = nx; D.y = ny; tr.push([nx, ny]); if (tr.length > 14) tr.shift();
    }, end(e2, w2) {
      if (!live(tgt)) return;
      const got = dealDamage(w2, tgt, b.dmg, { source: p, kind: 'phys', isUlt: true, knockback: 60, color: L.c, flash: 0.15 });
      run.hit = true; run.dmg = got || 0;
      if (tgt.status) { tgt.status.stun = Math.max(tgt.status.stun || 0, b.stun); if (typeof tgt.interrupt === 'function' && tgt.kind !== 'player') tgt.interrupt(w2); }   // STUN 100%: no resist
      floatLabel(w2, tgt, `STUN ${b.stun}s`, '#ffe07a');
      const X = tgt.x, Y = hy(tgt);
      impactFx(w2, X, Y, L.c, 2.4); w2.fx.ring(tgt.x, tgt.y, 10, 170, L.c, 0.45, 10); w2.fx.ring(tgt.x, tgt.y, 10, 110, L.c2, 0.35, 6);
      w2.fx.light(X, Y, 360, L.c, 0.7, 0.6); w2.particles.burst('spark', X, Y, 40, { colors: [WHITE, L.c2, L.c], speed: 2.4 });
      w2.hitstop(0.08); w2.shake(10, 0.35); sfx(w2, 'explosion', X, { pitch: 0.9, vol: 0.7 });
      spawnEffect(w2, { x: X, y: Y, life: 0.6, topLayer: true, render(e3, ctx) {   // the burst: a glowing imperial seal + rays
        const k = e3.t / 0.6, A = 1 - k;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
        glow(ctx, X, Y, 60 + 140 * k, L.c, 0.8 * A);
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + k; ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c3, 0.9 * A); ctx.lineWidth = 4 * A + 1; ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * 30, Y + Math.sin(a) * 30); ctx.lineTo(X + Math.cos(a) * (60 + 120 * k), Y + Math.sin(a) * (60 + 120 * k)); ctx.stroke(); }
        ctx.fillStyle = rgba(L.c2, 0.8 * A); starPath(ctx, X, Y, 30 + 30 * k, 0.45, 5, k * 2); ctx.fill();
        ctx.restore();
      } });
    }, top(e2, ctx, w2) { const D = e2.data; dragonBullet(ctx, D.x, D.y, D.a, L, w2.time, tr); },
    lights(e2, Lg) { Lg.add(e2.data.x, e2.data.y, 260, { color: L.c, intensity: 0.9, glow: 0.5 }); } });
  } });
  return run;
}

export const ABILITIES_YUANSHU = {
  yuanshu_skill: { cast: skill },
  yuanshu_ult: { cast: ult },
};
