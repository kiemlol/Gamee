// YU SHE (C110, class spearman, glaive; MyTeam Warlords 2026-10-27). Art = c081_luzhi design #3 (assets/src/c110_yushe/install_ys_hero.py).
// User kit: "สกิล สามารถล็อคศัตรูที่ไกลๆ ได้ ตัวจะวิ่งเข้าไปด้วยความเร็วแล้วฟัน 1 ครั้งรุนแรง ศัตรูติด stun 2 วิ / อัลติ ระเบิดพิษ ฟันหมู่รอบๆ ตัว
// ทำศัตรูติดพิษ 3 วิ".
//   basic        guanyu_basic (a wide glaive sweep), his own basic stats
//   yushe_skill  Hunter's Lunge  LOCKS ON to the foe nearest the aim within `reach` (far away is fine), a target mark flashes on it, then he rushes
//                                at it (`dash` s) and lands ONE heavy cut: `dmg` and STUN `stun` (2) s (bosses `bossStun`)
//   yushe_ult    Venom Burst     a spinning glaive slash that bursts into a cloud of POISON around him: every foe within `r` takes dmg and is
//                                POISONED (effects.js) for `poisonDur` (3) s
// Looks (stats.skill.style / stats.ult.style, 3 each): a Jade (green + gold)   b Viper (lime + violet)   c Night (teal + white)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { addEffect } from './effects.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3aff7a', c2: '#ffe08a', d: '#0a3a1a' },
  b: { c: '#a8ff3a', c2: '#c87aff', d: '#1a2a00' },
  c: { c: '#3affd8', c2: '#e8fff8', d: '#002a2a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function stunHard(w, t, s) { if (!t.status) return; t.status.stun = Math.max(t.status.stun || 0, s); if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); }
/** POISON that lasts `dur` s (the user's per-kit number) instead of the default status length. */
function poison(t, p, dur) { addEffect(t, 'poison', p); const f = t.effects && t.effects.poison; if (f) f.t = Math.min(f.t, dur); }

// ================================================================================================== skill: Hunter's Lunge
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, ay = aim && aim.y != null ? aim.y : p.y;
  let tgt = null, best = 1e9;   // the lock: the live foe nearest the aim point, within reach of him
  for (const t of targetsFor(world, p.team || 'player')) {
    if (!live(t) || Math.hypot(t.x - p.x, t.y - p.y) > b.reach) continue;
    const d = Math.hypot(t.x - ax, t.y - ay); if (d < best) { best = d; tgt = t; }
  }
  const run = { target: tgt, hit: false, stunned: false, dmg: 0 };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', L.c2); p.skillCd = Math.min(p.skillCd || 0, 1); return run; }
  const X0 = p.x, Y0 = p.y;
  p.facing = tgt.x >= p.x ? 1 : -1; p.poseF = 1; p.poseT = b.lock + b.dash + 0.3; p.casting = Math.max(p.casting || 0, b.lock + b.dash); p.invuln = Math.max(p.invuln || 0, b.lock + b.dash);
  floatLabel(world, p, "HUNTER'S LUNGE", L.c2); shout(p, 'lunge', 0.8, 1.4);
  sfx(world, 'lock', tgt.x, { pitch: 1.2, vol: 0.5 });
  spawnEffect(world, { x: tgt.x, y: tgt.y, life: b.lock + b.dash + 0.7, topLayer: true, data: { sx: X0, sy: Y0 }, update(e, w) {
    if (gone(p)) { e.t = e.life; return; }
    const tx = live(tgt) ? tgt.x : e.x, ty = live(tgt) ? tgt.y : e.y; e.x = tx; e.y = ty;
    if (e.t < b.lock) return;   // the lock-on mark first
    const ex = tx - (tx >= e.data.sx ? 1 : -1) * 55, ey = ty;
    if (e.t < b.lock + b.dash) {   // the rush
      const u = (e.t - b.lock) / b.dash, q = u * u * (3 - 2 * u);
      p.x = e.data.sx + (ex - e.data.sx) * q; p.y = e.data.sy + (ey - e.data.sy) * q; p.poseF = 1; p.poseT = 0.1;
      if (Math.random() < 0.7) w.particles.emit('spark', p.x, p.y - 40, { n: 2, colors: [WHITE, L.c2, L.c], speed: 0.6 });
      return;
    }
    if (run.hit) return;
    run.hit = true; p.x = ex; p.y = ey; p.poseF = 3; p.poseT = 0.35; p.facing = tx >= p.x ? 1 : -1;
    if (live(tgt)) {
      run.dmg = dealDamage(w, tgt, b.dmg, { source: p, kind: 'phys', isSkill: true, color: L.c2, flash: 0.2, knockback: 30 });
      if (live(tgt)) { stunHard(w, tgt, tgt.boss ? b.bossStun : b.stun); run.stunned = true; }
      impactFx(w, tgt.x, hy(tgt), L.c, 1.5);
    }
    w.shake && w.shake(10, 0.3); w.hitstop && w.hitstop(0.1); w.fx.ring(tx, ty, 10, 120, L.c2, 0.4, 10);
    w.particles.burst('spark', tx, ty - 40, 30, { colors: [WHITE, L.c2, L.c], speed: 3 });
    sfx(w, 'slash', tx, { pitch: 0.6, vol: 0.8 }); sfx(w, 'stun', tx, { pitch: 0.9, vol: 0.5 });
  }, ground(e, ctx, w) {   // the rush streak
    if (e.t < b.lock || e.t > b.lock + b.dash + 0.4) return;
    const k = e.t < b.lock + b.dash ? 1 : 1 - (e.t - b.lock - b.dash) / 0.4;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
    ctx.strokeStyle = rgba(L.c, 0.7 * k); ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(e.data.sx, e.data.sy - 40); ctx.lineTo(p.x, p.y - 40); ctx.stroke();
    ctx.strokeStyle = rgba(WHITE, 0.8 * k); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(e.data.sx, e.data.sy - 40); ctx.lineTo(p.x, p.y - 40); ctx.stroke();
    ctx.restore();
  }, top(e, ctx, w) {   // the lock-on crosshair on the target, then the heavy cut slash
    const T = (w && w.time) || e.t, h = live(tgt) ? (tgt.height || 80) : 80, cy = e.y - h * 0.5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    if (e.t < b.lock + b.dash + 0.1) {
      const k = Math.min(1, e.t / 0.15), R = 46 + 20 * Math.max(0, 1 - e.t / b.lock);
      ctx.translate(e.x, cy); ctx.rotate(T * 2);
      ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (R - 14), Math.sin(a) * (R - 14)); ctx.lineTo(Math.cos(a) * (R + 14), Math.sin(a) * (R + 14)); ctx.stroke(); }
    }
    ctx.restore();
    if (run.hit) {
      const t2 = e.t - b.lock - b.dash, k = Math.max(0, 1 - t2 / 0.6), f = p.facing || 1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(e.x, cy); ctx.scale(f, 1); ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 26;
      ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(-30, 0, 95, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = rgba(WHITE, 0.95 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(-30, 0, 95, -1, 1); ctx.stroke();
      glow(ctx, 40, 0, 120, L.c2, 0.7 * k);
      ctx.restore();
    }
  }, lights(e, Lt) { Lt.add(e.x, e.y - 40, 200, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Venom Burst
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, X = p.x, Y = p.y;
  p.casting = Math.max(p.casting || 0, b.windup + 0.2);
  floatLabel(world, p, 'VENOM BURST', L.c2); shout(p, 'venom', 1, 1.6, true);
  sfx(world, 'slash', X, { pitch: 0.7, vol: 0.5 });
  const run = { hits: 0, poisoned: 0, done: false };
  const clouds = Array.from({ length: 14 }, (_, i) => ({ a: i * TAU / 14 + (i % 2) * 0.2, q: 0.35 + 0.6 * ((i * 0.618) % 1), s: 0.5 + 0.5 * ((i * 0.37) % 1) }));
  spawnEffect(world, { x: X, y: Y, life: b.windup + b.cloud, topLayer: true, update(e, w) {
    if (e.t < b.windup) { if (!gone(p)) { p.poseF = Math.floor(e.t * 16) % 2 ? 3 : 2; p.poseT = 0.1; p.facing = Math.floor(e.t * 8) % 2 ? 1 : -1; } return; }
    if (run.done) return;
    run.done = true;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - X, (t.y - Y) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'poison', isUlt: true, color: L.c, flash: 0.12, knockback: 40, kx: t.x - X, ky: t.y - Y, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { poison(t, p, b.poisonDur); run.poisoned++; }
      impactFx(w, t.x, hy(t), L.c, 1);
    }
    w.shake && w.shake(10, 0.35); w.fx.ring(X, Y, 10, b.r, L.c, 0.5, 12); w.fx.flashScreen && w.fx.flashScreen(L.c, 0.12, 0.2);
    w.particles.burst('spark', X, Y - 30, 40, { colors: [WHITE, L.c2, L.c], speed: 3 });
    sfx(w, 'explosion', X, { pitch: 0.8, vol: 0.6 }); sfx(w, 'poison', X, { pitch: 0.8, vol: 0.6 });
  }, ground(e, ctx, w) {   // a toxic stain spreading on the ground
    if (e.t < b.windup) return;
    const t2 = e.t - b.windup, k = Math.min(1, t2 * 6) * Math.max(0, Math.min(1, (b.cloud - t2) / 0.8)), sw = Math.min(1, t2 / 0.3), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 14;
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r * sw); g.addColorStop(0, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r * sw, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.7 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r * sw, 0, TAU); ctx.stroke();
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + T * 0.3, rr = b.r * 0.8 * ((i * 0.37) % 1); glow(ctx, Math.cos(a) * rr, Math.sin(a) * rr, 14 + 6 * Math.sin(T * 4 + i), L.c2, 0.6 * k); }   // bubbling
    ctx.restore();
  }, top(e, ctx, w) {   // the spinning glaive ring, then the swelling poison cloud with rising bubbles
    const T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 22;
    if (e.t < b.windup + 0.2) {
      const k = e.t < b.windup ? Math.min(1, e.t * 6) : 1 - (e.t - b.windup) / 0.2, a0 = T * 18;
      ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 12; ctx.beginPath(); ctx.ellipse(X, Y - h * 0.4, b.r * 0.6, b.r * 0.22, 0, a0, a0 + 2.4); ctx.stroke();
      ctx.strokeStyle = rgba(WHITE, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(X, Y - h * 0.4, b.r * 0.6, b.r * 0.22, 0, a0 + 1.6, a0 + 2.4); ctx.stroke();
    }
    if (e.t >= b.windup) {
      const t2 = e.t - b.windup, k = Math.min(1, t2 * 6) * Math.max(0, Math.min(1, (b.cloud - t2) / 0.8)), sw = Math.min(1, t2 / 0.35);
      if (t2 < 0.25) glow(ctx, X, Y - 40, b.r, L.c2, 0.6 * (1 - t2 / 0.25));
      ctx.globalCompositeOperation = 'source-over';
      for (const c of clouds) {   // the toxic cloud puffs (normal blend so it reads as smoke)
        const x = X + Math.cos(c.a) * b.r * c.q * sw, y = Y - 30 + Math.sin(c.a) * b.r * c.q * SQ * sw - t2 * 12, r = b.r * 0.32 * c.s * (0.5 + 0.5 * sw);
        const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r); g.addColorStop(0, rgba(L.c, 0.45 * k)); g.addColorStop(0.6, rgba(L.d, 0.35 * k)); g.addColorStop(1, rgba(L.d, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) { const u = (t2 * 0.7 + i * 0.083) % 1, x = X + Math.sin(i * 2.7) * b.r * 0.7; glow(ctx, x, Y - 20 - u * 140, 8, L.c2, Math.sin(u * Math.PI) * k); }
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X, Y - 40, b.r * 1.5, { color: L.c, intensity: e.t >= b.windup ? 0.8 : 0.4, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_YUSHE = {
  yushe_skill: { cast: skill },
  yushe_ult: { cast: ult },
};
