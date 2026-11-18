// Bram (Knight) skill + ult (2026-10-20 redesign, picked from 3 + 3 options; the unused options are archived in
// backups/bram_kit_final_2026-10-20/abilities_bram_v.js and the sheets in docs/bram_skills/):
//   bram_skill  Sunburst Bash   a short shield lunge (dist px in lungeDur s: dmg + stun) that releases a crescent wall of
//                               dawn light rushing `range` px forward (width): waveDmg + knockback + slow for slowDur s.
//   bram_ult    Aegis of Dawn   a hexagon-tiled shield-light dome follows Bram for dur s (r): allies inside at cast get a
//                               shieldHp shield (what is left is removed at the end), enemy projectiles are REFLECTED,
//                               it pulses dmg every tick s + taunts, keeps monsters out, Bram takes x dr damage; then it
//                               shatters: shatterDmg (shatterR) + knockback.
// Numbers: HEROES.bram.stats (data/heroes.js, skill-upgrade scaled via S(p)) + kit tunables TN('bram', ...)
// (data/kit_tuning/group_a.js). Look: the glowing Mary / Emma / Rurik recipe - additive layered glows, gradient light
// bodies with white cores, gold (fx.main) + sky (fx.alt) + white, star flares, holy / spark particles, real lights.
import { spawnEffect } from './entity.js';
import { hitCircle, hitLine } from './combat.js';
import { rng, easeOutCubic, easeOutBack } from '../core/math.js';
import { glow, rgba, starPath } from '../core/render.js';
import { impactFx, sfx, handPos, floatLabel } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const gone = (a) => !a || a.dead || a.downed || a.out;
const fade = (t, life, a = 0.15, b = 0.3) => Math.max(0, Math.min(1, t / a, (life - t) / b));
const SKY = '#9fd4ff', WHITE = '#ffffff';

/** Little 4-point twinkle star. */
function twinkle(ctx, x, y, s, color, a, rot = 0) {
  if (a <= 0.01) return;
  glow(ctx, x, y, s * 2.4, color, 0.6 * a);
  ctx.fillStyle = rgba(WHITE, 0.95 * a); starPath(ctx, x, y, s, 0.22, 4, rot); ctx.fill();
}
/** Shield-hand flash: big star flare + glow at Bram's shield. */
function shieldFlare(world, p, a, F, size = 1, dur = 0.28) {
  const m0 = handPos(p, a);
  world.fx.light(m0.x, m0.y - m0.z, 220 * size, F.main, dur, 1);
  spawnEffect(world, { x: p.x, y: p.y + 300, life: dur, topLayer: true, render(e, ctx) {
    const m = handPos(p, a), x = m.x, y = m.y - m.z;   // rides along with Bram's lunge / charge
    const k = e.t / dur, A = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 70 * size * (0.8 + 0.6 * k), F.main, 0.8 * A);
    glow(ctx, x, y, 28 * size, WHITE, 0.9 * A);
    ctx.fillStyle = rgba(WHITE, 0.9 * A); starPath(ctx, x, y, 46 * size * (0.6 + 0.6 * k), 0.12, 4, k * 0.6); ctx.fill();
    ctx.fillStyle = rgba(F.main, 0.7 * A); starPath(ctx, x, y, 30 * size * (0.6 + 0.6 * k), 0.15, 4, Math.PI / 4 + k * 0.6); ctx.fill();
    ctx.restore();
  } });
}
function taunt(w, p, R, dur = 0.6) { for (const en of w.enemiesInRadius(p.x, p.y, R)) en.taunt = { by: p, t: dur }; }
/** Bram damage-taken multiplier for `dur` s (restored only if nobody else changed it). */
function guard(world, p, mul, dur) {
  p.takenMul = mul;
  spawnEffect(world, { x: p.x, y: p.y, life: dur, end() { if (p.takenMul === mul) p.takenMul = null; } });
}


// ====================================================================================================== Sunburst Bash
function sunburstBash(world, p, aim) {
  const b = S(p).skill, F = p.hero.fx, a = aim.angle, lungeDur = TN('bram', 'skill', 'lungeDur');
  const ca = Math.cos(a), sa = Math.sin(a), qx = -sa, qy = ca, sp = b.dist / lungeDur;
  const hit = new Set();
  p.casting = lungeDur; p.invuln = Math.max(p.invuln, lungeDur + TN('bram', 'skill', 'invulnPad')); p.bashing = lungeDur;
  if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
  sfx(world, 'shield', p.x, { pitch: 1.1 }); sfx(world, 'dash', p.x, { pitch: 0.9 });
  world.camera.kick(ca, sa, 6);
  shieldFlare(world, p, a, F, 1.1);
  let first = true;
  spawnEffect(world, { x: p.x, y: p.y, life: lungeDur, update(e, w, dt) {
    if (p.downed) { e.t = e.life; return; }
    p.x += ca * sp * dt; p.y += sa * sp * dt; w.clampToArena(p);
    const hs = hitCircle(w, p, p.x + ca * TN('bram', 'skill', 'hitFwdX'), p.y + sa * TN('bram', 'skill', 'hitFwdY'), TN('bram', 'skill', 'hitR'), b.dmg, { stun: b.stun, exclude: hit, kx: ca, ky: sa, knockback: TN('bram', 'skill', 'lungeKnockback'), isSkill: true, heavy: first, kind: 'phys' });
    if (hs.length) { if (first) { w.shake(8, 0.18); first = false; } for (const t of hs) impactFx(w, t.x, t.y - t.height * 0.5, F.main, 1.2); }
    if (Math.random() < 0.6) w.particles.emit('holy', p.x - ca * 10, p.y - 40, { n: 1 });
  }, end(e, w) { p.bashing = 0; wave(w); } });
  // the wall of dawn light
  function wave(w) {
    const x0 = p.x + ca * 50, y0 = p.y + sa * 34, half = b.width / 2, waveSpeed = TN('bram', 'skill', 'waveSpeed'), run = b.range / waveSpeed, life = run + 0.3;
    const whit = new Set();
    sfx(w, 'holy', p.x, { pitch: 1.3, vol: 0.7 }); sfx(w, 'dash', p.x, { pitch: 0.6, vol: 0.6 });
    w.fx.light(x0, y0 - 40, 260, F.main, 0.3, 1);
    spawnEffect(w, { x: x0, y: y0, life, sortBias: 30, data: { px: x0, py: y0, k: 0, sp: 0 }, update(e, w2, dt) {
      const d = e.data, k = Math.min(b.range, waveSpeed * e.t), nx = x0 + ca * k, ny = y0 + sa * k;
      if (e.t <= run + dt) {
        const hs = hitLine(w2, p, d.px - ca * 30, d.py - sa * 30, nx, ny, b.width, b.waveDmg, { exclude: whit, kind: 'phys', knockback: b.knockback, kx: ca, ky: sa, isSkill: true, slow: { amt: b.slow, dur: b.slowDur }, color: F.main });
        for (const t of hs) { impactFx(w2, t.x, t.y - t.height * 0.5, F.main, 1.1); w2.particles.burst('holy', t.x, t.y - t.height * 0.5, 6, { r: 16 }); }
        if (hs.length) { w2.hitstop(0.02); w2.camera.kick(ca, sa, 3); }
      }
      d.px = nx; d.py = ny; d.k = k; e.x = nx; e.y = ny;
      d.sp -= dt;
      if (d.sp <= 0 && e.t < run) {
        d.sp = 0.018; const s = rng.range(-half, half);
        w2.particles.emit(Math.random() < 0.5 ? 'holy' : 'spark', nx + qx * s, ny + qy * s - rng.range(10, 60), { n: 1, colors: [F.main, WHITE, F.alt] });
      }
    }, ground(e, ctx) {
      const d = e.data, A = fade(e.t, life, 0.05, 0.3);
      if (d.k < 8) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const back = Math.max(0, d.k - 230), bx = x0 + ca * back, by = y0 + sa * back;
      const g = ctx.createLinearGradient(bx, by, d.px, d.py);
      g.addColorStop(0, rgba(F.main, 0)); g.addColorStop(1, rgba(F.main, 0.3 * A));
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(bx + qx * half * 0.8, by + qy * half * 0.8); ctx.lineTo(d.px + qx * half, d.py + qy * half);
      ctx.lineTo(d.px - qx * half, d.py - qy * half); ctx.lineTo(bx - qx * half * 0.8, by - qy * half * 0.8); ctx.closePath(); ctx.fill();
      ctx.restore();
    }, render(e, ctx) {
      // the crescent wall: a glowing ground band (front arc -> back arc) + a rising light curtain + bloom along the crest
      const d = e.data, t = e.t, grow = easeOutBack(Math.min(1, t / 0.12)), A = fade(t, life, 0.04, 0.3);
      const Hh = 92 * grow, N = 16, top = [], bot = [], back = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N * 2 - 1, s = u * half * grow, bulge = 34 * (1 - u * u);
        const gx = d.px + qx * s + ca * bulge, gy = d.py + qy * s + sa * bulge;
        const hh = Hh * (1 - Math.pow(Math.abs(u), 2.4) * 0.7) * (0.92 + 0.08 * Math.sin(t * 30 + i));
        bot.push([gx, gy]); top.push([gx, gy - hh]); back.push([gx - ca * (46 * (1 - u * u) + 10), gy - sa * (46 * (1 - u * u) + 10)]);
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (let i = 0; i <= N; i += 2) glow(ctx, bot[i][0], bot[i][1] - 24, 54, i % 4 ? F.main : F.alt, 0.32 * A);
      const gb = ctx.createLinearGradient(d.px - ca * 60, d.py - sa * 60, d.px + ca * 34, d.py + sa * 34);
      gb.addColorStop(0, rgba(F.main, 0)); gb.addColorStop(0.7, rgba(F.main, 0.55 * A)); gb.addColorStop(1, rgba(WHITE, 0.8 * A));
      ctx.fillStyle = gb; ctx.beginPath();
      for (const q of bot) ctx.lineTo(q[0], q[1]); for (let i = back.length - 1; i >= 0; i--) ctx.lineTo(back[i][0], back[i][1]);
      ctx.closePath(); ctx.fill();
      const g = ctx.createLinearGradient(0, d.py + 10, 0, d.py - Hh - 20);
      g.addColorStop(0, rgba(WHITE, 0.8 * A)); g.addColorStop(0.3, rgba(F.main, 0.6 * A)); g.addColorStop(1, rgba(F.alt, 0.04 * A));
      ctx.fillStyle = g; ctx.beginPath();
      for (const q of bot) ctx.lineTo(q[0], q[1]); for (let i = top.length - 1; i >= 0; i--) ctx.lineTo(top[i][0], top[i][1]);
      ctx.closePath(); ctx.fill();
      const line = (pts, wd, col, al) => { ctx.strokeStyle = rgba(col, al * A); ctx.lineWidth = wd; ctx.beginPath(); for (const q of pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); };
      line(bot, 30, F.main, 0.3); line(bot, 10, F.main, 0.9); line(bot, 3.5, WHITE, 1);
      line(top, 10, F.alt, 0.5); line(top, 3, WHITE, 0.85);
      // star crest riding the wave centre
      const mid = top[N >> 1];
      glow(ctx, mid[0], mid[1] + 20, 70, F.main, 0.6 * A);
      twinkle(ctx, mid[0], mid[1] + 18, 22, F.main, A, t * 6);
      ctx.restore();
    }, lights(e, L) { L.add(e.data.px, e.data.py - 40, 280, { color: F.main, intensity: 0.8, glow: 0.4 }); } });
  }
}

// ====================================================================================================== Aegis of Dawn
function aegisOfDawn(world, p) {
  const b = S(p).ult, F = p.hero.fx, R = b.r, life = b.dur + 0.55;
  guard(world, p, b.dr, b.dur);
  floatLabel(world, p, 'AEGIS', SKY);
  sfx(world, 'shield', p.x, { pitch: 0.6, vol: 0.8 }); sfx(world, 'holy', p.x, { pitch: 1.0, vol: 0.7 });
  world.fx.flashScreen('#e8f6ff', 0.15, 0.22);
  world.fx.ring(p.x, p.y, 20, R * 1.2, F.alt, 0.4, 10);
  const team = p.team, given = new Map(), ripples = [];
  const st = { pulse: 0, shattered: false, sT: 0, cx: p.x, cy: p.y };
  // shield to allies inside at cast
  for (const al of world.playersInRadius(p.x, p.y, R)) {
    if (gone(al)) continue;
    al.shield = (al.shield || 0) + b.shieldHp; given.set(al, b.shieldHp);
    world.particles.burst('holy', al.x, al.y - 50, 6, { r: 18 });
  }
  spawnEffect(world, { x: p.x, y: p.y, life, topLayer: false, sortBias: 60, data: st, update(e, w, dt) {
    if (!st.shattered) { if (!gone(p)) { st.cx = p.x; st.cy = p.y; } e.x = st.cx; e.y = st.cy; }
    const t = e.t;
    if (!st.shattered && (t >= b.dur || gone(p))) {
      st.shattered = true; st.sT = t;
      const hs = hitCircle(w, p, st.cx, st.cy, b.shatterR, b.shatterDmg, { kind: 'phys', isUlt: true, heavy: true, knockback: TN('bram', 'ult', 'shatterKnockback'), color: F.main });
      for (const q of hs) impactFx(w, q.x, q.y - q.height * 0.5, F.alt, 1.3);
      w.fx.ring(st.cx, st.cy, R * 0.8, b.shatterR * 1.25, WHITE, 0.4, 10); w.fx.ring(st.cx, st.cy, R * 0.6, b.shatterR, F.alt, 0.5, 7);
      w.fx.light(st.cx, st.cy - 60, b.shatterR * 2.6, F.alt, 0.5, 1);
      w.particles.burst('ice', st.cx, st.cy - 80, 26, { colors: [WHITE, F.alt, F.main], r: R * 0.6, speed: 1.8 });
      w.particles.burst('holy', st.cx, st.cy - 80, 24, { r: R * 0.6, speed: 1.6 });
      w.shake(12, 0.35); w.hitstop(0.05);
      sfx(w, 'explosion', st.cx, { pitch: 1.4, vol: 0.6 }); sfx(w, 'ice', st.cx, { pitch: 1.2, vol: 0.6 });
      for (const [al, amt] of given) al.shield = Math.max(0, (al.shield || 0) - Math.min(amt, al.shield || 0));
      given.clear();
      return;
    }
    if (st.shattered) return;
    // pulse: damage + taunt
    st.pulse -= dt;
    if (st.pulse <= 0) {
      st.pulse += b.tick;
      hitCircle(w, p, st.cx, st.cy, R, b.dmg, { kind: 'phys', isUlt: true, knockback: TN('bram', 'ult', 'pulseKnockback'), color: F.main });
      taunt(w, p, TN('bram', 'ult', 'tauntR'), TN('bram', 'ult', 'tauntDur'));
      ripples.push({ t: t, x: st.cx, y: st.cy - R * 0.4, big: true });
    }
    // reflect enemy projectiles that reach the dome
    for (const pr of w.projectiles) {
      if (pr.dead || pr.team === team || pr._aegis) continue;
      if (Math.hypot(pr.x - st.cx, (pr.y - st.cy) / 0.78) > R) continue;
      pr._aegis = true;
      if (pr.gravityArc) pr.dead = true;   // lobbed shells just burst on the dome
      else {
        pr.team = team; pr.source = p; pr.owner = p; pr.homing = 0;
        pr.vx = -pr.vx; pr.vy = -pr.vy; if (pr.angle != null) pr.angle += Math.PI;
        if (pr.hits && pr.hits.clear) pr.hits.clear();
        if (typeof pr.life === 'number') pr.life = Math.max(pr.life, 1.2);
      }
      ripples.push({ t, x: pr.x, y: pr.y - (pr.z || 30) });
      w.particles.burst('spark', pr.x, pr.y - (pr.z || 30), 8, { colors: [WHITE, F.alt, F.main] });
      floatLabel(w, p, 'REFLECT', F.alt);
      sfx(w, 'shield', pr.x, { pitch: 1.7, vol: 0.45 });
    }
    // monsters can't walk in: push to the rim
    for (const en of w.enemiesInRadius(st.cx, st.cy, R * TN('bram', 'ult', 'keepOut'))) {
      if (en.boss || (en.knockResist || 0) >= 0.9) continue;
      const dx = en.x - st.cx, dy = en.y - st.cy, d = Math.hypot(dx, dy) || 1, step = Math.min(R * TN('bram', 'ult', 'keepOut') - d, TN('bram', 'ult', 'pushSpeed') * dt);
      if (step > 0) { en.x += dx / d * step; en.y += dy / d * step; }
    }
  }, ground(e, ctx) {
    if (st.shattered) return;
    const A = fade(e.t, b.dur, 0.25, 0.15), x = st.cx, y = st.cy;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 10, x, y, R);
    g.addColorStop(0, rgba(F.alt, 0.12 * A)); g.addColorStop(0.85, rgba(F.alt, 0.2 * A)); g.addColorStop(1, rgba(F.main, 0.05 * A));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.78, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(F.main, 0.9 * A); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.78, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(WHITE, 0.6 * A); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, R - 12, (R - 12) * 0.78, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgba(F.main, 0.3 * A); starPath(ctx, x, y, R * 0.34, 0.42, 8, e.t * 0.4); ctx.save(); ctx.translate(0, 0); ctx.fill(); ctx.restore();
    ctx.restore();
  }, render(e, ctx) {
    const t = e.t, x = st.cx, y = st.cy;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (st.shattered) {
      // hex shards flying out
      const k = (t - st.sT) / 0.55, A = 1 - k;
      glow(ctx, x, y - R * 0.4, R * (1 + k), F.alt, 0.6 * A);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU, d = R * (0.7 + 1.1 * easeOutCubic(k)), hx = x + Math.cos(a) * d, hy = y - R * 0.4 + Math.sin(a) * d * 0.6 - 40 * Math.sin(k * Math.PI);
        ctx.strokeStyle = rgba(i % 2 ? WHITE : F.alt, 0.9 * A); ctx.lineWidth = 2.5;
        hexPath(ctx, hx, hy, 14 * (1 - k * 0.5), a + k * 4); ctx.stroke();
      }
      ctx.restore();
      return;
    }
    const A = fade(t, b.dur, 0.25, 0.15), form = easeOutBack(Math.min(1, t / 0.3));
    const rx = R * form, ry = rx * 0.78, H = rx * 0.9;
    // dome body: ellipse base + half-ellipse top (screen space)
    const domePath = () => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI); ctx.ellipse(x, y, rx, H, 0, Math.PI, TAU); ctx.closePath(); };
    const g = ctx.createLinearGradient(0, y - H, 0, y + ry);
    g.addColorStop(0, rgba(WHITE, 0.2 * A)); g.addColorStop(0.45, rgba(F.alt, 0.12 * A)); g.addColorStop(1, rgba(F.main, 0.2 * A));
    ctx.fillStyle = g; domePath(); ctx.fill();
    // hexagon lattice on the dome (clipped)
    ctx.save(); domePath(); ctx.clip();
    const hs = 30, rot = t * 0.15;
    for (let row = -8; row <= 8; row++) for (let col = -8; col <= 8; col++) {
      const hx = x + (col + (row & 1) * 0.5) * hs * 1.73 + Math.sin(rot) * 6, hy = y - H * 0.45 + row * hs * 1.5;
      const nx = (hx - x) / rx, ny = (hy - (y - H * 0.4)) / H;
      const edge = Math.min(1, nx * nx + ny * ny);
      const shimmer = 0.5 + 0.5 * Math.sin(t * 3 + col * 0.7 + row * 0.9);
      ctx.strokeStyle = rgba(F.alt, (0.12 + 0.3 * edge) * A * (0.6 + 0.4 * shimmer)); ctx.lineWidth = 1.6;
      hexPath(ctx, hx, hy, hs * 0.92, 0); ctx.stroke();
    }
    // sweeping highlight band
    const sw = ((t * 0.6) % 1.4) - 0.2;
    const g2 = ctx.createLinearGradient(x - rx, y - H, x + rx, y);
    g2.addColorStop(Math.max(0, sw - 0.12), rgba(WHITE, 0)); g2.addColorStop(Math.min(1, Math.max(0, sw)), rgba(WHITE, 0.22 * A)); g2.addColorStop(Math.min(1, sw + 0.12), rgba(WHITE, 0));
    ctx.fillStyle = g2; ctx.fillRect(x - rx, y - H, rx * 2, H + ry);
    ctx.restore();
    // rims
    ctx.strokeStyle = rgba(F.alt, 0.35 * A); ctx.lineWidth = 16; ctx.beginPath(); ctx.ellipse(x, y, rx, H, 0, Math.PI, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(F.alt, 0.95 * A); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(x, y, rx, H, 0, Math.PI, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(WHITE, 0.85 * A); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, rx * 0.86, H * 0.86, 0, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
    ctx.strokeStyle = rgba(F.main, 0.85 * A); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI); ctx.stroke();
    // crest star at the apex
    twinkle(ctx, x, y - H, 18, F.main, A, t * 2);
    // pulse rings + reflect ripples
    for (const r of ripples) {
      const k = (t - r.t) / (r.big ? 0.45 : 0.35);
      if (k < 0 || k > 1) continue;
      if (r.big) { ctx.strokeStyle = rgba(F.main, 0.6 * (1 - k)); ctx.lineWidth = 6 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(x, y, rx * (0.4 + 0.6 * k), ry * (0.4 + 0.6 * k), 0, 0, TAU); ctx.stroke(); }
      else { glow(ctx, r.x, r.y, 50 * (0.5 + k), WHITE, 0.8 * (1 - k)); ctx.strokeStyle = rgba(F.alt, 0.9 * (1 - k)); ctx.lineWidth = 3; hexPath(ctx, r.x, r.y, 20 + 30 * k, 0); ctx.stroke(); }
    }
    ctx.restore();
  }, lights(e, L) { L.add(st.cx, st.cy - 60, R * 1.7, { color: F.alt, intensity: st.shattered ? 0.4 : 0.7, glow: 0.4 }); },
  end() { for (const [al, amt] of given) al.shield = Math.max(0, (al.shield || 0) - Math.min(amt, al.shield || 0)); } });
}
function hexPath(ctx, x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = rot + Math.PI / 6 + (i * TAU) / 6; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
  ctx.closePath();
}


export { sunburstBash, aegisOfDawn };
