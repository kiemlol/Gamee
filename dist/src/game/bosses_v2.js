// V2 boss kits (GDD_V2 §4): Bjornak the Yeti King (snow), Sekhara the Scorpion Queen (desert), Pyrax the Cinder Drake
// (volcano). Same contract as bosses_kits.js ({attacks:[{id, weight, start}], phase2, update, death, aura}) plus render
// hooks called by bosses.js: ground(ctx,w,e), top(ctx,w,e), lights(L,w,e). `e.mem.hidden` marks a burrowed / airborne
// boss (no aura ring, no footsteps). Every hit is announced by a red fill-up telegraph (>= 0.35 s).
// Must NOT import enemy.js.
import { rng, clamp } from '../core/math.js';
import { hitCircle, hitArc, dealDamage, applyStatus } from './combat.js';
import { spawnEffect } from './entity.js';
import { drawShadow, rgba } from '../core/render.js';
import { sfx, impactFx, inBounds, TAU } from './enemy_ai.js';
import { landed, applyPoison, groundHazard, lobShot, breathCone, sandBurst, snowBurst, SAND } from './enemy_v2_fx.js';

const DEG = Math.PI / 180;
export function aliveTargets(w, t) { const ps = w.alivePlayers(); return ps.length ? ps : (t ? [t] : []); }
export const live = (e, t) => (e.target && !e.target.downed && !e.target.dead ? e.target : t);
export function converge(w, e, dt, k, preset, color, rate = 30) {
  if (Math.random() < dt * rate) {
    const a = Math.random() * TAU, r = 220 * (1 - k) + 40;
    w.particles.emit(preset, e.x + Math.cos(a) * r, e.chestY() + Math.sin(a) * r * 0.6, color ? { n: 1, color } : { n: 1 });
  }
}
/** n target spots: one on each hero, the rest scattered around them. */
export function spotsAround(w, t, n, r0, r1, margin = 60) {
  const ps = aliveTargets(w, t), out = [];
  for (let i = 0; i < n; i++) {
    const p = ps[i % ps.length];
    let x = p.x, y = p.y;
    if (i >= ps.length) { const a = rng.range(0, TAU), r = rng.range(r0, r1); x += Math.cos(a) * r; y += Math.sin(a) * r * 0.75; }
    const q = inBounds(w, x, y, margin);
    out.push({ x: q.x, y: q.y });
  }
  return out;
}
export function summon(w, e, H, label, color) {
  const n = Math.min(H.summon, Math.max(1, H.max - w.enemyCount()));
  for (let i = 0; i < n; i++) {
    const sp = w.spawnPoint(300);
    w.spawnEnemy(rng.pick(H.pool), sp.x + rng.range(-40, 40), sp.y + rng.range(-30, 30), { delay: 0.6 + i * 0.15 });
  }
  w.fx.sticker(e.x, e.y - e.drawH - 40, label, color);
}
/** Hide / reveal a burrowing or flying boss. */
export function hide(e, on) {
  e.mem.hidden = on;
  e.untargetable = !!on; e.invulnerable = !!on; e.solid = !on; e.flying = !!on || !!e.def.flying;
  if (!on) { e.alpha = 1; e.z = 0; e.syMul = 1; }
}
function drawMound(ctx, w, x, y, R, color, k = 0) {
  const wob = Math.sin(w.time * 22) * (2 + 3 * k);
  drawShadow(ctx, x, y + 4, R * 1.25, R * 0.45, 0.45);
  ctx.fillStyle = color; ctx.strokeStyle = '#4a3218'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.48 + wob, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,200,0.45)';
  ctx.beginPath(); ctx.ellipse(x - R * 0.2, y - R * 0.3, R * 0.42, R * 0.12, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#6a4a24'; ctx.lineWidth = 3;                    // cracks
  ctx.beginPath(); ctx.moveTo(x - R * 0.55, y - R * 0.12); ctx.lineTo(x - R * 0.2, y - R * 0.38); ctx.lineTo(x + R * 0.1, y - R * 0.22);
  ctx.moveTo(x + R * 0.3, y - R * 0.42); ctx.lineTo(x + R * 0.6, y - R * 0.1); ctx.stroke();
}

// =================================================================== Bjornak the Yeti King (snow)
function ykSnowballs(w, e, t) {
  const S = e.def.attacks.snowballs, p2 = e.phase === 2;
  const n = rng.int(S.count[0], S.count[1]) + (p2 ? 2 : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 110, 320);
  spots.forEach((q, i) => lobShot(w, e, q.x, q.y, { style: 'snow', r: S.r, time: S.time + i * 0.09, throwAt: 0.3 + i * 0.09, dmg: S.dmg, kind: 'ice',
    chill: S.chill, knockback: 120, size: 1.7, fromX: e.x + e.facing * 90, fromY: e.y, fromZ: e.drawH * 0.8 }));
  e.startAction({ windup: 0.4, pose: 2, active: 0.2 + n * 0.09, recover: 0.4,
    strike(w2, en) { sfx(w2, 'dash', en.x, { vol: 0.5, pitch: 0.55 }); } });
}
function ykPound(w, e, t) {
  const P = e.def.attacks.pound, p2 = e.phase === 2, wu = p2 ? 0.85 : P.time;
  const tel = w.fx.telegraphCircle(e.x, e.y, P.r, wu, { follow: e });
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 1.2 });
  e.startAction({ windup: wu, tel, pose: 2, active: 0.3, recover: 0.8,
    windupTick(w2, en, dt, k) { en.syMul = 1 + 0.07 * k; },
    strike(w2, en) {
      en.syMul = 1;
      hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 260, heavy: true, kind: 'ice', chill: 1.5 });
      impactFx(w2, en.x + en.facing * 50, en.y, P.r, '#cfefff', 16);
      snowBurst(w2, en.x, en.y - 20, 12, P.r * 0.5);
      const n = P.icicles + (p2 ? 2 : 0);                            // icicles shaken loose from the cliffs
      const ps = aliveTargets(w2, t);
      for (let i = 0; i < n; i++) {
        let x, y;
        if (i < ps.length) { x = ps[i].x; y = ps[i].y; } else { const a = rng.range(0, TAU), r = rng.range(P.r + 60, P.r + 380); x = en.x + Math.cos(a) * r; y = en.y + Math.sin(a) * r * 0.75; }
        const q = inBounds(w2, x, y, 60);
        lobShot(w2, en, q.x, q.y, { style: 'icicle', sky: true, fall: 0.4, r: P.icR, time: P.icTime + i * 0.12, dmg: P.icDmg, kind: 'ice', chill: 1.2, knockback: 100, size: 1.3 });
      }
    } });
}
function ykBreath(w, e, t) {
  const B = e.def.attacks.breath, p2 = e.phase === 2, a0 = e.angleTo(t);
  const total = (p2 ? B.arc2 : B.arc) * DEG, arc = p2 ? B.sweepArc * DEG : total, sweep = total - arc, dir = rng.chance(0.5) ? 1 : -1;
  const tel = w.fx.telegraphCone(e.x, e.y, a0, total, B.r, B.time, { follow: e });
  e.aimAngle = a0; e.faceAngle(a0);
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 1.4 });
  e.startAction({ windup: B.time, tel, pose: 2, light: '#5ab4ff', active: B.dur, recover: 0.7,
    windupTick(w2, en, dt, k) { converge(w2, en, dt, k, 'frost', null, 30); },
    strike(w2, en) {
      breathCone(w2, en, { angle: a0 - dir * sweep / 2, sweep: dir * sweep, arc, r: B.r, dur: B.dur, tick: 0.3, dmg: B.dmg, style: 'frost', chill: B.chill });
      w2.shake(5, 0.3);
    } });
}
function ykHowl(w, e, t) {
  const H = e.def.attacks.howl;
  e.mem.howlCd = 15;
  e.faceTo(t);
  let ringT = 0;
  e.startAction({ windup: 0.7, pose: 2, active: 1.0, recover: 0.4,
    strike(w2, en) {
      summon(w2, en, H, 'HOWL!', '#bff4ff');
      w2.shake(7, 0.6);
      w2.fx.flashScreen('#dff6ff', 0.2, 0.2);
      sfx(w2, 'boss_roar', en.x, { vol: 0.9, pitch: 1.7 });
    },
    during(w2, en, dt) {
      ringT -= dt;
      if (ringT <= 0) { ringT = 0.2; w2.fx.ring(en.x + en.facing * 40, en.y - en.drawH * 0.75, 20, 300, '#dff6ff', 0.5, 7); }
    } });
}
/** Blizzard (phase 2): heroes outside a captured flag's light are slowed; snow streaks across the view. */
function drawBlizzard(ctx, w, k) {
  const v = w.camera.viewRect ? w.camera.viewRect(80) : null;
  if (!v) return;
  ctx.save();
  ctx.fillStyle = rgba('#e8f4ff', 0.07 * k); ctx.fillRect(v.x, v.y, v.w, v.h);
  ctx.strokeStyle = rgba('#ffffff', 0.6 * k); ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath();
  const T = w.time;
  for (let i = 0; i < 110; i++) {
    const sx = (Math.sin(i * 12.9898) * 43758.5453) % 1, sy = (Math.sin(i * 78.233) * 12345.678) % 1, sp = 0.6 + ((i * 0.618) % 1) * 0.8;
    const x = v.x + (((Math.abs(sx) + T * 0.32 * sp) % 1) * v.w), y = v.y + (((Math.abs(sy) + T * 0.2 * sp) % 1) * v.h);
    ctx.moveTo(x, y); ctx.lineTo(x - 26 * sp, y - 11 * sp);
  }
  ctx.stroke();
  ctx.restore();
}

// =================================================================== Sekhara the Scorpion Queen (desert)
function stingAt(w, e, x, y, S) {
  e.trackTel(w.fx.telegraphCircle(x, y, S.r, S.time, { onDone: (w2) => {
    if (e._killed) return;
    const hit = hitCircle(w2, e, x, y, S.r, e.dmg(S.dmg), { team: 'enemy', knockback: 120, kind: 'poison' });
    for (const p of landed(w2, e, hit)) applyPoison(w2, p, S.poison.dps, S.poison.dur, e);
    w2.fx.ring(x, y, 10, S.r, '#d8f070', 0.25, 8);
    sandBurst(w2, x, y, 6, S.r * 0.4);
    w2.particles.burst('magic', x, y - 10, 6, { color: '#9be04a' });
    w2.shake(4, 0.12);
    sfx(w2, 'hit_heavy', x, { vol: 0.55, pitch: 1.25 });
  } }));
}
function sqStab(w, e, t) {
  const S = e.def.attacks.stab, n = S.n + (e.phase === 2 ? 1 : 0);
  e.faceTo(t);
  let T = 0, i = 0;
  const tick = (w2, en, dt) => {
    T += dt;
    while (i < n && T >= i * S.gap) { const tg = live(en, t); stingAt(w2, en, tg.x, tg.y, S); i++; }
  };
  tick(w, e, 0);
  e.startAction({ windup: 0.5, pose: 2, active: S.gap * (n - 1) + S.time - 0.4, recover: 0.5,
    windupTick(w2, en, dt) { tick(w2, en, dt); },
    during(w2, en, dt) { tick(w2, en, dt); } });
}
function sqPincer(w, e, t) {
  const P = e.def.attacks.pincer, a = e.angleTo(t), arc = P.arc * DEG;
  const tel = w.fx.telegraphCone(e.x, e.y, a, arc, P.r, P.time, { follow: e });
  e.aimAngle = a; e.faceAngle(a);
  sfx(w, 'boss_roar', e.x, { vol: 0.35, pitch: 1.6 });
  e.startAction({ windup: P.time, tel, pose: 2, active: 0.25, recover: 0.6,
    strike(w2, en) {
      hitArc(w2, en, en.x, en.y, a, arc, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 240, heavy: true });
      w2.fx.slash(en.x, en.y - en.drawH * 0.3, a - 0.45, P.r * 0.9, 1.9, '#ffe08a', 0.24);
      w2.fx.slash(en.x, en.y - en.drawH * 0.3, a + 0.45, P.r * 0.9, 1.9, '#ffe08a', 0.24, { flip: true });
      sandBurst(w2, en.x + Math.cos(a) * P.r * 0.6, en.y + Math.sin(a) * P.r * 0.4, 8, 50);
      w2.shake(9, 0.22);
      sfx(w2, 'slash', en.x, { vol: 0.9, pitch: 0.55 });
    } });
}
function sqBurrow(w, e, t) {
  const B = e.def.attacks.burrow, m = e.mem;
  m.burrowCd = 9;
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 0.9 });
  let ph = 0, T = 0, tx = 0, ty = 0, trailT = 0;
  m.trail = [];
  e.startAction({ windup: B.dig, pose: 2, active: B.maxT + B.time + 0.6, recover: 0.9,
    windupTick(w2, en, dt, k) {
      en.syMul = 1 - 0.7 * k; en.alpha = 1 - 0.85 * k;
      if (Math.random() < dt * 40) w2.particles.emit('dust', en.x + rng.range(-en.r, en.r), en.y, { n: 1, colors: SAND });
      if (Math.random() < dt * 6) w2.shake(2, 0.1);
    },
    strike(w2, en) {
      hide(en, true); en.alpha = 0;
      sandBurst(w2, en.x, en.y, 16, en.r);
      sfx(w2, 'explosion', en.x, { vol: 0.35, pitch: 0.5 });
    },
    during(w2, en, dt) {
      T += dt;
      if (ph === 0) {                                                // tunnel toward the hero (mound + dust trail)
        const tg = live(en, t);
        const d = en.steerTo(w2, tg.x, tg.y, B.speed, dt, 0);
        trailT -= dt;
        if (trailT <= 0) { trailT = 0.07; m.trail.push(en.x, en.y, w2.time); if (m.trail.length > 60) m.trail.splice(0, 3); w2.particles.emit('dust', en.x, en.y, { n: 2, colors: SAND }); }
        if (Math.random() < dt * 3) sfx(w2, 'step', en.x, { vol: 0.3, pitch: 0.3 });
        if (d < 30 || T > B.maxT) {
          ph = 1; T = 0; tx = tg.x; ty = tg.y;
          en.trackTel(w2.fx.telegraphCircle(tx, ty, B.r, B.time));
        }
        return false;
      }
      if (ph === 1) {                                                // rumble under the circle, then erupt
        const f = Math.min(1, dt * 8);
        en.x += (tx - en.x) * f; en.y += (ty - en.y) * f;
        m.rise = T / B.time;
        if (Math.random() < dt * 40) { const a = Math.random() * TAU, d = Math.random() * B.r; w2.particles.emit('dust', tx + Math.cos(a) * d, ty + Math.sin(a) * d, { n: 1, colors: SAND }); }
        if (Math.random() < dt * 8) w2.shake(3, 0.1);
        if (T < B.time) return false;
        en.x = tx; en.y = ty;
        hide(en, false); m.rise = 0;
        w2.clampToArena(en);
        en.syMul = 1.15;
        hitCircle(w2, en, tx, ty, B.r, en.dmg(B.dmg), { team: 'enemy', knockback: 300, heavy: true, stun: 0.4 });
        impactFx(w2, tx, ty, B.r, '#ffd890', 18);
        sandBurst(w2, tx, ty, 20, B.r * 0.7);
        sfx(w2, 'boss_roar', tx, { vol: 0.8, pitch: 0.8 });
        ph = 2;
        return true;
      }
      return true;
    },
    cancel(w2, en) { hide(en, false); m.rise = 0; } });
}
function sqVenom(w, e, t) {
  const V = e.def.attacks.venom, n = V.count + (e.phase === 2 ? 1 : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 140, 330);
  spots.forEach((q, i) => lobShot(w, e, q.x, q.y, { style: 'venom', r: V.r, time: V.time + i * 0.1, throwAt: 0.35 + i * 0.1, dmg: V.dmg, kind: 'poison',
    poison: V.poison, knockback: 60, size: 1.5, fromX: e.x + e.facing * 60, fromY: e.y, fromZ: e.drawH * 0.85,
    hazard: { kind: 'poison', r: V.r, life: V.life, dps: V.dps } }));
  e.startAction({ windup: 0.45, pose: 2, light: '#9be04a', active: 0.3 + n * 0.1, recover: 0.45,
    strike(w2, en) { sfx(w2, 'hit', en.x, { vol: 0.6, pitch: 0.5 }); } });
}
function sqBrood(w, e, t) {
  const H = e.def.attacks.brood;
  e.mem.broodCd = 16;
  e.faceTo(t);
  e.startAction({ windup: 0.7, pose: 2, active: 0.6, recover: 0.4,
    windupTick(w2, en, dt) { if (Math.random() < dt * 20) w2.particles.emit('dust', en.x + rng.range(-en.r * 1.5, en.r * 1.5), en.y, { n: 1, colors: SAND }); },
    strike(w2, en) { summon(w2, en, H, 'BROOD!', '#ffd060'); w2.shake(5, 0.4); sfx(w2, 'boss_roar', en.x, { vol: 0.7, pitch: 1.9 }); } });
}
const SAND_TWISTER = { floor: '#3a2410', a: '#a07a46', b: '#7a5630', line: '#3a2410', hi: '#ffe8b8', dust: SAND };
/** Phase-2 tornado: roams the arena (drifts toward heroes), flings heroes it touches. o.pal = colours (default sand). */
export function tornado(w, owner, x, y, o) {
  const pal = o.pal || SAND_TWISTER;
  const st = { vx: 0, vy: 0, tx: x, ty: y, re: 0, fade: 0, out: false, spin: rng.range(0, TAU) };
  const hitT = new Map(), R = o.r;
  let tel = null;
  const eff = spawnEffect(w, { x, y, life: 9999,
    update(e, w2, dt) {
      if (owner._killed || w2.over) {
        if (!st.out) { st.out = true; e.life = e.t + 0.8; if (tel) tel.cancel(); }
        st.fade = Math.max(0, st.fade - dt / 0.8);
        return;
      }
      st.fade = Math.min(1, st.fade + dt / 0.6);
      st.spin += dt * 9;
      st.re -= dt;
      if (st.re <= 0) {
        st.re = rng.range(2.2, 3.6);
        const ps = w2.alivePlayers(), b = w2.arena.bounds;
        if (ps.length && rng.chance(0.55)) { const p = rng.pick(ps), a = rng.range(0, TAU), r = rng.range(80, 240); st.tx = p.x + Math.cos(a) * r; st.ty = p.y + Math.sin(a) * r * 0.75; }
        else { st.tx = b.x + rng.range(0.12, 0.88) * b.w; st.ty = b.y + rng.range(0.15, 0.85) * b.h; }
      }
      const dx = st.tx - e.x, dy = st.ty - e.y, d = Math.hypot(dx, dy) || 1;
      st.vx += (dx / d) * 300 * dt; st.vy += (dy / d) * 300 * dt;
      const sp = Math.hypot(st.vx, st.vy);
      if (sp > o.speed) { st.vx *= o.speed / sp; st.vy *= o.speed / sp; }
      e.x += st.vx * dt; e.y += st.vy * dt;
      const q = inBounds(w2, e.x, e.y, R * 0.6); e.x = q.x; e.y = q.y;
      if (st.fade > 0.5) {
        for (const p of w2.players) {
          if (p.dead || p.downed) continue;
          const px = p.x - e.x, py = p.y - e.y, dd = Math.hypot(px, py) || 1;
          if (dd > R + p.r) continue;
          const last = hitT.get(p);
          if (last != null && w2.time - last < 0.9) continue;
          if (dealDamage(w2, p, owner.dmg(o.dmg), { source: owner, knockback: 320, kx: px / dd - (py / dd) * 0.8, ky: py / dd + (px / dd) * 0.8, aoe: true }) > 0) {
            hitT.set(p, w2.time);
            w2.particles.burst('dust', p.x, p.y - 30, 5, { colors: pal.dust, r: 30 });
          }
        }
      }
      if (Math.random() < dt * 30) { const a = Math.random() * TAU; w2.particles.emit('dust', e.x + Math.cos(a) * R * 0.8, e.y + Math.sin(a) * R * 0.3 - Math.random() * 120, { n: 1, colors: pal.dust }); }
    },
    ground(e, ctx) {
      const f = st.fade;
      ctx.save();
      ctx.fillStyle = rgba(pal.floor, 0.38 * f);
      ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU); ctx.fill();
      ctx.setLineDash([16, 12]); ctx.lineDashOffset = -st.spin * 12;
      ctx.lineWidth = 5; ctx.strokeStyle = rgba('#ff3a2a', 0.8 * f);
      ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU); ctx.stroke();
      ctx.restore();
    },
    render(e, ctx) {
      const f = st.fade;
      if (f <= 0.01) return;
      ctx.save();
      for (let i = 0; i < 10; i++) {
        const k = i / 9, h = k * 270, rx = R * (0.28 + 0.85 * k), ry = rx * 0.3, ox = Math.sin(st.spin * 0.35 + i * 0.8) * 20 * k;
        ctx.globalAlpha = f * (0.82 - 0.3 * k);
        ctx.fillStyle = i % 2 ? pal.a : pal.b;
        ctx.beginPath(); ctx.ellipse(e.x + ox, e.y - h, rx, ry, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = f * 0.9;
        ctx.strokeStyle = pal.line; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(e.x + ox, e.y - h, rx, ry, 0, st.spin + i + 3, st.spin + i + 4.6); ctx.stroke();
        ctx.strokeStyle = pal.hi; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.ellipse(e.x + ox, e.y - h, rx * 0.92, ry * 0.92, 0, st.spin * 1.3 + i, st.spin * 1.3 + i + 2.2); ctx.stroke();
      }
      ctx.restore();
    },
  });
  if (eff) {
    eff.hazard = { x, y, r: R, kind: 'tornado', follow: eff };
    tel = w.fx.telegraphCircle(x, y, R + 30, 9999, { alpha: 0, light: false, follow: eff });
  }
  return eff;
}

// =================================================================== Pyrax the Cinder Drake (volcano)
function pdBreath(w, e, t) {
  const B = e.def.attacks.breath, a0 = e.angleTo(t), arc = B.arc * DEG, sweep = B.sweep * DEG, dir = rng.chance(0.5) ? 1 : -1;
  const tel = w.fx.telegraphCone(e.x, e.y, a0, arc + sweep, B.r, B.time, { follow: e });
  e.aimAngle = a0; e.faceAngle(a0);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.1 });
  e.startAction({ windup: B.time, tel, pose: 2, light: '#ff8a3a', active: B.dur, recover: 0.7,
    windupTick(w2, en, dt, k) { converge(w2, en, dt, k, 'ember', null, 34); },
    strike(w2, en) {
      breathCone(w2, en, { angle: a0 - dir * sweep / 2, sweep: dir * sweep, arc, r: B.r, dur: B.dur, tick: B.tick || 0.35, dmg: B.dmg, style: 'fire', burn: B.burn });
      w2.shake(6, 0.3);
    } });
}
function pdMeteors(w, e, t) {
  const M = e.def.attacks.meteors, p2 = e.phase === 2;
  const n = rng.int(M.count[0], M.count[1]) + (p2 ? 3 : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 120, 380);
  spots.forEach((q, i) => lobShot(w, e, q.x, q.y, { style: 'meteor', sky: true, fall: 0.55, r: M.r, time: M.time + i * 0.09, dmg: M.dmg, kind: 'fire',
    burn: M.burn, knockback: 160, size: 1.2 }));
  sfx(w, 'boss_roar', e.x, { vol: 0.7, pitch: 0.7 });
  e.startAction({ windup: 0.7, pose: 2, light: '#ff7a2a', active: 0.4, recover: 0.5,
    windupTick(w2, en, dt, k) { converge(w2, en, dt, k, 'fire', null, 30); },
    strike(w2, en) { w2.fx.ring(en.x, en.y - en.drawH * 0.8, 20, 260, '#ffb060', 0.4, 10); w2.shake(6, 0.3); } });
}
function heroBehind(w, e) {
  const R = e.def.attacks.tail.r + 40;
  for (const p of w.players) {
    if (p.dead || p.downed) continue;
    const dx = p.x - e.x, dy = p.y - e.y;
    if (dx * e.facing < -30 && dx * dx + dy * dy < R * R) return p;
  }
  return null;
}
function pdTail(w, e, t) {
  const T = e.def.attacks.tail, tg = heroBehind(w, e) || t, a = e.angleTo(tg), arc = T.arc * DEG;
  e.facing = tg.x > e.x ? -1 : 1;                                   // the tail whips toward the hero behind
  const tel = w.fx.telegraphCone(e.x, e.y, a, arc, T.r, T.time, { follow: e });
  sfx(w, 'step', e.x, { vol: 0.6, pitch: 0.5 });
  e.startAction({ windup: T.time, tel, pose: 2, active: 0.25, recover: 0.6,
    strike(w2, en) {
      hitArc(w2, en, en.x, en.y, a, arc, T.r, en.dmg(T.dmg), { team: 'enemy', knockback: 300, heavy: true });
      w2.fx.slash(en.x, en.y - en.drawH * 0.2, a, T.r * 0.9, arc + 0.3, '#ffb070', 0.24);
      w2.particles.burst('dust', en.x + Math.cos(a) * T.r * 0.6, en.y + Math.sin(a) * T.r * 0.4, 8, { r: 50 });
      w2.shake(8, 0.2);
      sfx(w2, 'slash', en.x, { vol: 0.9, pitch: 0.5 });
    } });
}
function pdGust(w, e, t) {
  const G = e.def.attacks.gust;
  const tel = w.fx.telegraphCircle(e.x, e.y, G.r, G.time, { follow: e });
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 1.3 });
  e.startAction({ windup: G.time, tel, pose: 2, active: 0.3, recover: 0.6,
    windupTick(w2, en, dt, k) { en.syMul = 1 + 0.08 * k; converge(w2, en, dt, k, 'dust', null, 30); },
    strike(w2, en) {
      en.syMul = 1;
      hitCircle(w2, en, en.x, en.y, G.r, en.dmg(G.dmg), { team: 'enemy', knockback: G.kb, heavy: true });
      w2.fx.ring(en.x, en.y, 40, G.r * 1.7, '#ffe0b0', 0.45, 20);
      w2.fx.ring(en.x, en.y, 20, G.r * 1.3, '#ffffff', 0.35, 8);
      w2.particles.burst('dust', en.x, en.y, 18, { r: G.r * 0.7 });
      w2.particles.burst('ember', en.x, en.y - 40, 12, { r: G.r * 0.5 });
      w2.shake(10, 0.35);
      sfx(w2, 'dash', en.x, { vol: 1, pitch: 0.4 });
    } });
}
function lavaAt(w, e, x, y, L) {
  e.trackTel(w.fx.telegraphCircle(x, y, L.r, L.time, { onDone: (w2) => {
    if (e._killed) return;
    hitCircle(w2, e, x, y, L.r, e.dmg(L.dmg), { team: 'enemy', knockback: 150, kind: 'fire', burn: { dps: 3, dur: 2 } });
    w2.fx.burst(x, y - 20, L.r, '#ff6a1a');
    w2.particles.burst('fire', x, y - 20, 10, { r: L.r * 0.3 });
    w2.particles.burst('debris', x, y, 6, { colors: ['#2a2024', '#4a3a38', '#ff7a2a'], r: L.r * 0.3 });
    groundHazard(w2, e, x, y, { kind: 'lava', r: L.r, life: L.life, dps: L.dps, burn: { dps: 3, dur: 1.5 } });
    w2.shake(5, 0.15);
    sfx(w2, 'explosion', x, { vol: 0.45, pitch: 0.8 });
  } }));
}
function pdLava(w, e, t) {
  const L = e.def.attacks.lava;
  e.mem.lavaCd = e.phase === 2 ? 5 : 10;
  e.faceTo(t);
  const spots = spotsAround(w, t, rng.int(L.count[0], L.count[1]), 140, 300);
  spots.forEach((q, i) => lavaAt(w, e, q.x, q.y, Object.assign({}, L, { time: L.time + i * 0.1 })));
  e.startAction({ windup: 0.55, pose: 2, light: '#ff5a1a', active: 0.3, recover: 0.5,
    windupTick(w2, en, dt) { for (const q of spots) if (Math.random() < dt * 10) w2.particles.emit('ember', q.x + rng.range(-40, 40), q.y, { n: 1 }); },
    strike(w2, en) { impactFx(w2, en.x + en.facing * 70, en.y, 120, '#ff9a4a', 8); } });
}
function pdDive(w, e, t) {
  const D = e.def.attacks.dive, m = e.mem;
  m.diveCd = 13;
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.8, pitch: 0.8 });
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'TAKE OFF!', '#ffb060');
  let ph = 0, T = 0, tx = 0, ty = 0;
  e.startAction({ windup: D.rise, pose: 2, light: '#ff8a3a', active: D.air + 1.5, recover: 1.1,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.12 * k; if (Math.random() < dt * 30) w2.particles.emit('dust', en.x + rng.range(-en.r * 2, en.r * 2), en.y, { n: 1 }); },
    strike(w2, en) {
      en.syMul = 1; hide(en, true);
      w2.particles.burst('dust', en.x, en.y, 20, { r: en.r * 1.5 });
      w2.fx.ring(en.x, en.y, 40, 340, '#ffe0b0', 0.4, 12);
      sfx(w2, 'dash', en.x, { vol: 1, pitch: 0.35 });
    },
    during(w2, en, dt) {
      T += dt;
      if (ph === 0) {                                                // climb out of sight, the shadow hunts a hero
        en.z = Math.min(1150, en.z + dt * 2000);
        const tg = live(en, t);
        en.steerTo(w2, tg.x, tg.y, 560, dt, 0);
        if (T >= D.track) { ph = 1; T = 0; tx = tg.x; ty = tg.y; en.trackTel(w2.fx.telegraphCircle(tx, ty, D.r, D.time)); sfx(w2, 'boss_roar', tx, { vol: 0.6, pitch: 1.2 }); }
        return false;
      }
      if (ph === 1) {                                                // locked: dive onto the circle
        const f = Math.min(1, dt * 6);
        en.x += (tx - en.x) * f; en.y += (ty - en.y) * f;
        if (T > D.time - 0.22) en.z = Math.max(0, 1150 * (D.time - T) / 0.22);
        if (T < D.time) return false;
        en.x = tx; en.y = ty;
        hide(en, false);
        w2.clampToArena(en);
        hitCircle(w2, en, tx, ty, D.r, en.dmg(D.dmg), { team: 'enemy', knockback: 340, heavy: true, kind: 'fire', burn: { dps: 5, dur: 2 } });
        impactFx(w2, tx, ty, D.r, '#ff8a3a', 22);
        w2.fx.burst(tx, ty - 30, D.r, '#ff7a2a');
        w2.particles.burst('fire', tx, ty - 20, 16, { r: D.r * 0.4 });
        groundHazard(w2, en, tx, ty, { kind: 'lava', r: D.r * 0.6, life: 4, dps: 7, burn: { dps: 3, dur: 1.5 } });
        w2.fx.flashScreen('#ff9a4a', 0.25, 0.3);
        sfx(w2, 'explosion', tx, { vol: 1, pitch: 0.6 });
        ph = 2;
        return true;
      }
      return true;
    },
    cancel(w2, en) { hide(en, false); } });
}

// =================================================================== kits
export const KITS_V2 = {
  yeti_king: {
    aura: 'frost',
    attacks: [
      { id: 'pound', weight: (w, e, d) => (d < 330 ? 4 : d < 480 ? 1 : 0), start: ykPound },
      { id: 'breath', weight: (w, e, d) => (d < 500 ? 3 : 1), start: ykBreath },
      { id: 'snowballs', weight: (w, e, d) => (d > 300 ? 3.5 : 2), start: ykSnowballs },
      { id: 'howl', weight: (w, e) => (e.mem.howlCd <= 0 && w.enemyCount() < e.def.attacks.howl.max - 2 ? 2.5 : 0), start: ykHowl },
    ],
    update(w, e, dt) {
      const m = e.mem;
      if (m.howlCd == null) m.howlCd = 6;
      m.howlCd -= dt;
      if (!m.blizzard || e._killed) return;
      m.bk = Math.min(1, (m.bk || 0) + dt / 2);
      const slow = e.def.phase2.blizzardSlow || 0.2;
      for (const p of w.players) {
        if (p.dead || p.downed) continue;
        if (!w.isInLight(p.x, p.y)) {
          applyStatus(p, { slow: { amt: slow, dur: 0.25 } });
          if (Math.random() < dt * 3) w.particles.emit('frost', p.x, p.y - 40, { n: 1 });
        }
      }
    },
    /** Phase 2: BLIZZARD — heroes are slowed outside the flag light; the breath sweeps 140°. */
    phase2(w, e) {
      e.mem.blizzard = true;
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'BLIZZARD!', '#dff6ff');   // V9: phase2Sticker (Explore story bosses)
      w.fx.flashScreen('#eef8ff', 0.5, 0.45);
      const p = w.alivePlayers()[0];
      if (p && p.say) p.say('So cold... stay by the flags!', 2.6);
      sfx(w, 'ice', e.x, { vol: 1, pitch: 0.5 });
    },
    death(w, e) { e.mem.blizzard = false; },
    top(ctx, w, e) {
      const m = e.mem;
      if (m.blizzard) drawBlizzard(ctx, w, m.bk || 0);
      else if (m.bk > 0) { m.bk = Math.max(0, m.bk - 1 / 60); drawBlizzard(ctx, w, m.bk); }
    },
  },
  scorpion_queen: {
    aura: 'dust',
    attacks: [
      { id: 'pincer', weight: (w, e, d) => (d < 340 ? 4 : 0.3), start: sqPincer },
      { id: 'stab', weight: (w, e, d) => (d < 700 ? 3 : 1.5), start: sqStab },
      { id: 'burrow', weight: (w, e, d) => (e.mem.burrowCd <= 0 ? (d > 320 ? 3.5 : 1.5) : 0), start: sqBurrow },
      { id: 'venom', weight: () => 2.5, start: sqVenom },
      { id: 'brood', weight: (w, e) => (e.mem.broodCd <= 0 && w.enemyCount() < e.def.attacks.brood.max - 2 ? 2.5 : 0), start: sqBrood },
    ],
    update(w, e, dt) {
      const m = e.mem;
      if (m.burrowCd == null) { m.burrowCd = 5; m.broodCd = 8; }
      m.burrowCd -= dt; m.broodCd -= dt;
    },
    /** Phase 2: SANDSTORM — two tornadoes roam the arena until she falls. */
    phase2(w, e) {
      const T = e.def.attacks.tornado, b = w.arena.bounds;
      for (let i = 0; i < T.n; i++) {
        const q = inBounds(w, b.x + b.w * (i ? 0.78 : 0.22), b.y + b.h * rng.range(0.3, 0.7), 120);
        tornado(w, e, q.x, q.y, T);
      }
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'SANDSTORM!', '#ffd890');
      w.fx.flashScreen('#e8c890', 0.5, 0.4);
      sfx(w, 'thunder', e.x, { vol: 0.7, pitch: 0.7 });
    },
    ground(ctx, w, e) {
      const m = e.mem, L = m.trail;
      if (L && L.length && (m.hidden || w.time - L[L.length - 1] < 1.5)) {
        ctx.save();
        for (let i = 0; i < L.length; i += 3) {
          const age = w.time - L[i + 2];
          if (age > 1.5) continue;
          const f = 1 - age / 1.5;
          ctx.fillStyle = rgba('#5a3e1e', 0.3 * f);
          ctx.beginPath(); ctx.ellipse(L[i], L[i + 1], 50 * f + 14, 18 * f + 5, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
      if (m.hidden && !e._killed) { ctx.save(); drawMound(ctx, w, e.x, e.y, 100 + 50 * (m.rise || 0), '#c9a46a', m.rise || 0); ctx.restore(); }
    },
  },
  cinder_drake: {
    aura: 'ember',
    attacks: [
      { id: 'breath', weight: (w, e, d) => (d < 580 ? 3.5 : 1.5), start: pdBreath },
      { id: 'meteors', weight: () => 2.5, start: pdMeteors },
      { id: 'tail', weight: (w, e) => (heroBehind(w, e) ? 5 : 0), start: pdTail },
      { id: 'gust', weight: (w, e) => (w.playersInRadius(e.x, e.y, 300).length ? 3 : 0), start: pdGust },
      { id: 'lava', weight: (w, e) => (e.mem.lavaCd <= 0 ? 2.5 : 0), start: pdLava },
      { id: 'dive', weight: (w, e) => (e.phase === 2 && e.mem.diveCd <= 0 ? 4 : 0), start: pdDive },
    ],
    update(w, e, dt) {
      const m = e.mem;
      if (m.lavaCd == null) { m.lavaCd = 4; m.diveCd = 0; m.lavaT = 7; }
      m.lavaCd -= dt; m.diveCd -= dt;
      if (e.phase === 2 && !m.hidden && !e._killed && e.introDone) {   // lava pools spawn twice as often
        m.lavaT -= dt;
        if (m.lavaT <= 0) {
          m.lavaT = 7;
          const ps = w.alivePlayers();
          if (ps.length) { const p = rng.pick(ps), q = inBounds(w, p.x + rng.range(-60, 60), p.y + rng.range(-40, 40), 60); lavaAt(w, e, q.x, q.y, e.def.attacks.lava); }
        }
      }
    },
    /** Phase 2: SKY FIRE — takes to the air (dive bombs) and the forge floor erupts more often. */
    phase2(w, e) {
      e.mem.diveCd = 1.2; e.mem.lavaT = 4;
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'SKY FIRE!', '#ffb060');
      w.fx.flashScreen('#ff7a2a', 0.4, 0.35);
      sfx(w, 'explosion', e.x, { vol: 0.8, pitch: 0.5 });
    },
    ground(ctx, w, e) {
      if (!(e.mem.hidden && e.z > 0) || e._killed) return;
      const k = clamp(1 - e.z / 1150, 0, 1), R = 70 + 90 * k;
      drawShadow(ctx, e.x, e.y, R * 1.3, R * 0.5, 0.25 + 0.35 * k);
    },
  },
};
