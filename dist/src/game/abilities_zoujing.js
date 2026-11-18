// ZOU JING (C129, class swordman, great sword; MyTeamWarlords 2026-10-27). Art = c129_zoujing #5 (assets/src/c129_zoujing/install_zjg_hero.py).
// User kit: "สกิลเอาตัวกระแทกไปที่เป้าหมาย ทำให้ศัตรูกระเด็น / อัลติ ฟาดดาบอย่างรุนแรง ติด stun 2 วิ".
//   basic         swordman_basic (a heavy great-sword cleave), his own basic stats
//   zoujing_skill Iron Ram       he charges shoulder-first at the foe nearest the aim (<= reach) in `dash` s: the target takes dmg and is
//                                KNOCKED far back (`knock`); foes he barrels through on the way (within `width`) take dmg x passMul and are
//                                shoved aside
//   zoujing_ult   Han Judgement  he raises the great sword high (`windup` s, glowing) and SLAMS it down in front of him: every foe in a
//                                `r` px circle `ahead` px in front takes dmg and is STUNNED `stun` (2) s (bosses `bossStun`); a shockwave
//                                ring, ground cracks and a blade-light pillar
// Looks (stats.skill.style / stats.ult.style, 3 each): a Han Steel (blue-white + gold)   b Crimson Banner (red + gold)   c Thunder (violet + white)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx, slashFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#6ab8ff', c2: '#e8f6ff', gold: '#ffd25a' },
  b: { c: '#ff3a3a', c2: '#ffd8a0', gold: '#ffd25a' },
  c: { c: '#a86aff', c2: '#f0e4ff', gold: '#ffffff' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function knock(w, f, ux, uy, dist) {   // shove f along (ux, uy) by dist px over a short slide
  if (!live(f) || f.boss) return;
  const x0 = f.x, y0 = f.y, T = 0.28;
  spawnEffect(w, { x: x0, y: y0, life: T, update(e) { if (!live(f)) return; const u = Math.min(1, e.t / T), q = 1 - (1 - u) * (1 - u); let x = x0 + ux * dist * q, y = y0 + uy * dist * q * SQ;
    if (w.clampPoint) { const c = w.clampPoint(x, y); if (c) { x = c.x; y = c.y; } } f.x = x; f.y = y; } });
}

// ================================================================================================== skill: Iron Ram
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let tgt = null, best = Infinity;
  const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 200, ay = aim && aim.y != null ? aim.y : p.y;
  for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - ax, f.y - ay); if (d < best) { best = d; tgt = f; } }
  const sx = p.x, sy = p.y, dir = tgt ? Math.atan2(tgt.y - sy, tgt.x - sx) : Math.atan2(ay - sy, ax - sx), ux = Math.cos(dir), uy = Math.sin(dir);
  const len = tgt ? Math.max(0, Math.hypot(tgt.x - sx, tgt.y - sy) - 50) : Math.min(b.reach * 0.6, Math.hypot(ax - sx, ay - sy));
  let ex = sx + ux * len, ey = sy + uy * len; if (world.clampPoint) { const c = world.clampPoint(ex, ey); if (c) { ex = c.x; ey = c.y; } }
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 1; p.poseT = b.dash + 0.2; p.casting = Math.max(p.casting || 0, b.dash);
  floatLabel(world, p, 'IRON RAM', L.c2); shout(p, 'ram', 0.8, 1.4);
  sfx(world, 'dash', sx, { pitch: 0.7, vol: 0.7 });
  const run = { tgt, hits: 0, passed: new Set(), knocked: 0 };
  spawnEffect(world, { x: sx, y: sy, life: b.dash + 0.5, topLayer: true, update(e, w) {
    if (e.t > b.dash) return;
    const u = Math.min(1, e.t / b.dash), q = u * u * (3 - 2 * u); p.x = sx + (ex - sx) * q; p.y = sy + (ey - sy) * q;
    for (const f of targetsFor(w, p.team || 'player')) {   // foes on the way are bowled aside
      if (!liveA(f) || f === tgt || run.passed.has(f) || Math.hypot(f.x - p.x, (f.y - p.y) / SQ) > b.width / 2 + 20) continue;
      run.passed.add(f); dealDamage(w, f, b.dmg * b.passMul, { source: p, kind: 'phys', isSkill: true, knockback: 0, color: L.c2, aoe: true }); run.hits++;
      const side = ((f.x - p.x) * -uy + (f.y - p.y) * ux) >= 0 ? 1 : -1; knock(w, f, -uy * side, ux * side, b.knock * 0.5);
    }
  }, end(e, w) {}, top(e, ctx, w) {   // a glowing charge: a shoulder shield of light, speed streaks behind, then the impact ring
    const T = (w && w.time) || e.t;
    if (e.t <= b.dash) {
      const k = Math.min(1, e.t * 10), cx = p.x + ux * 30, cy = p.y - p.height * 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 8; i++) { const bx = p.x - ux * i * 20, by = p.y - uy * i * 20 * SQ; ctx.strokeStyle = rgba(i % 2 ? L.c : L.c2, 0.6 * k * (1 - i / 9)); ctx.lineWidth = 6 - i * 0.5; ctx.beginPath(); ctx.moveTo(bx, by - p.height * (0.25 + (i % 3) * 0.15)); ctx.lineTo(bx - ux * 40, by - uy * 20 - p.height * (0.25 + (i % 3) * 0.15)); ctx.stroke(); }
      glow(ctx, cx, cy, 70, L.c, 0.55 * k); glow(ctx, cx, cy, 26, L.c2, 0.9 * k);
      ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 4; ctx.shadowColor = L.c; ctx.shadowBlur = 16; ctx.beginPath(); ctx.arc(cx, cy, 44, dir - 1.1, dir + 1.1); ctx.stroke();
      ctx.restore();
    } else if (run.impactX != null) {
      const u = (e.t - b.dash) / 0.5, a = 1 - u;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
      ctx.strokeStyle = rgba(L.c2, 0.9 * a); ctx.lineWidth = 7 * a + 1; ctx.beginPath(); ctx.ellipse(run.impactX, run.impactY - 40, 30 + 90 * u, (30 + 90 * u) * 0.6, 0, 0, TAU); ctx.stroke();
      glow(ctx, run.impactX, run.impactY - 40, 80 * a, L.gold, 0.7 * a);
      for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + T, l = 40 + 90 * u; ctx.strokeStyle = rgba(L.gold, 0.8 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(run.impactX + Math.cos(q) * 20, run.impactY - 40 + Math.sin(q) * 12); ctx.lineTo(run.impactX + Math.cos(q) * l, run.impactY - 40 + Math.sin(q) * l * 0.6); ctx.stroke(); }
      ctx.restore();
    }
  } });
  spawnEffect(world, { x: sx, y: sy, life: b.dash, end(e, w) {   // the hit on the target
    if (!tgt || !live(tgt)) return;
    const dd = dealDamage(w, tgt, b.dmg, { source: p, kind: 'phys', isSkill: true, knockback: 0, flash: 0.15, color: L.c2 });
    if (dd > 0) run.hits++;
    run.impactX = tgt.x; run.impactY = tgt.y;
    knock(w, tgt, ux, uy, b.knock); run.knocked++;
    impactFx(w, tgt.x, hy(tgt), L.c, 1.6); w.shake && w.shake(9, 0.25);
    w.particles.burst('spark', tgt.x, hy(tgt), 26, { colors: [L.c2, L.c, L.gold], speed: 3 }); w.particles.burst('dust', tgt.x, tgt.y, 12, { r: 30 });
    sfx(w, 'hit_heavy', tgt.x, { pitch: 0.8, vol: 0.8 });
  } });
  return run;
}

// ================================================================================================== ult: Han Judgement
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  if (aim && aim.x != null && Math.abs(aim.x - p.x) > 4) p.facing = aim.x > p.x ? 1 : -1;
  const f0 = p.facing || 1;
  p.poseF = 2; p.poseT = b.windup; p.casting = Math.max(p.casting || 0, b.windup + 0.2);
  floatLabel(world, p, 'HAN JUDGEMENT', L.gold); shout(p, 'judge', 1, 1.6, true);
  sfx(world, 'blessing', p.x, { pitch: 0.7, vol: 0.5 });
  const run = { hits: 0, stunned: 0, done: false };
  const X = () => p.x + f0 * b.ahead, Y = () => p.y;
  spawnEffect(world, { x: p.x, y: p.y, life: b.windup + 1.4, topLayer: true, data: {}, update(e, w) {
    if (run.done || e.t < b.windup) return;
    run.done = true; p.poseF = 3; p.poseT = 0.45;
    const cx = X(), cy = Y(); e.data.cx = cx; e.data.cy = cy;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - cx, (t.y - cy) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, knockback: 30, flash: 0.2, color: L.gold, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { const st = t.boss ? b.bossStun : b.stun; applyStatus(t, { stun: st, source: p }); if (t.status) t.status.stun = Math.max(t.status.stun || 0, st); run.stunned++; w.fx.number(t.x, t.y - (t.height || 80) - 10, 0, { text: 'STUN', color: L.gold }); }
      impactFx(w, t.x, hy(t), L.c, 1.3);
    }
    slashFx(w, cx, cy - 60, f0 > 0 ? 1.4 : Math.PI - 1.4, 220, 2.2, L.c2, WHITE, { dur: 0.3, width: 0.5, edge: L.c });
    w.shake && w.shake(16, 0.45); w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.25, 0.25);
    w.particles.burst('spark', cx, cy - 20, 50, { colors: [L.c2, L.c, L.gold, WHITE], speed: 3.6 }); w.particles.burst('dust', cx, cy, 30, { r: b.r * 0.6 }); w.particles.burst('debris', cx, cy, 14, { r: 50 });
    sfx(w, 'explosion', cx, { pitch: 0.6, vol: 0.8 }); sfx(w, 'hit_heavy', cx, { pitch: 0.5, vol: 0.9 });
  }, ground(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (e.t < b.windup) {   // the target circle charging up
      const u = e.t / b.windup; ctx.save(); ctx.translate(X(), Y()); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(L.c, 0.4 + 0.5 * u); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba(L.c, 0.18 * u); ctx.beginPath(); ctx.arc(0, 0, b.r * u, 0, TAU); ctx.fill(); ctx.restore(); return;
    }
    const cx = e.data.cx, cy = e.data.cy, t2 = e.t - b.windup, k = Math.max(0, 1 - t2 / 1.4);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.5 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.gold, 0.85 * k); ctx.lineWidth = 3;   // glowing ground cracks
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a + 0.12) * b.r * 0.45, Math.sin(a + 0.12) * b.r * 0.45); ctx.lineTo(Math.cos(a - 0.08) * b.r * 0.95, Math.sin(a - 0.08) * b.r * 0.95); ctx.stroke(); }
    const rr = b.r * (0.3 + Math.min(1, t2 * 3) * 0.9); ctx.strokeStyle = rgba(L.c2, 0.9 * Math.max(0, 1 - t2 * 2)); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
    ctx.restore();
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (e.t < b.windup) {   // the great sword raised high, gathering light
      const u = e.t / b.windup, sx = p.x + f0 * 10, sy = p.y - p.height * 1.15;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, sx, sy, 40 + 70 * u, L.c, 0.7 * u); glow(ctx, sx, sy, 16 + 10 * u, WHITE, 0.9 * u);
      for (let i = 0; i < 10; i++) { const q = (T * 1.6 + i / 10) % 1, a = i * 2.4; glow(ctx, sx + Math.cos(a) * 90 * (1 - q), sy + Math.sin(a) * 60 * (1 - q), 4, i % 2 ? L.gold : L.c2, q * u); }
      ctx.restore(); return;
    }
    const t2 = e.t - b.windup; if (t2 > 0.5) return;   // the blade-light pillar where the sword struck
    const a = 1 - t2 / 0.5, cx = e.data.cx, cy = e.data.cy;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(cx, cy, cx, cy - 320); g.addColorStop(0, rgba(L.c2, 0.9 * a)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.fillRect(cx - 34 * a - 6, cy - 320, (34 * a + 6) * 2, 320);
    glow(ctx, cx, cy - 30, b.r * 0.9, L.gold, 0.6 * a); glow(ctx, cx, cy - 20, 50, WHITE, a);
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X(), Y() - 40, b.r * 1.5, { color: L.c, intensity: e.t < b.windup ? 0.4 : 1, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_ZOUJING = {
  zoujing_skill: { cast: skill },
  zoujing_ult: { cast: ult },
};
