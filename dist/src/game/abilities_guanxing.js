// GUAN XING (C058, class spearman, code SP; MyTeam Warlords 2026-10-26). Art = c037_wenchou #5 (assets/src/c058_guanxing/install_gx_hero.py).
// User kit: "สกิล พุ่งไปเสียบเป้าหมาย เมื่อเสียบได้จะพาเป้าหมายพุ่งกลับมาที่เดิม ศัตรูจะบังคับตัวไม่ได้ 3 วิ อัลติ ฟันไปที่เป้าหมาย 3-5 ครั้ง
// แบบสุ่ม มีโอกาส stun25%".
//   basic            guanyu_basic (spear sweep), his own basic stats
//   guanxing_skill   Dragon Hook   dashes (`dashT` s) at the foe nearest the aim (<= reach), spears it (dmg) and drags it back with him to his
//                                  start point (`backT` s); the foe cannot act for `lock` s (a stun: no move, no attack; ccResist ignored,
//                                  bosses bossLock). No foe in reach: a short dash and back, nothing hit
//   guanxing_ult     Green Dragon Fury  a random `min`..`max` (3-5) glowing slashes on the foe nearest the aim (<= range), `gap` s apart: each
//                                  dmg and `stunChance` (25%) to STUN `stun` s
// Looks (stats.skill.style / stats.ult.style, 3 each): a Jade Dragon   b Golden Dragon   c Azure Dragon
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { sfx, floatLabel, impactFx, slashFx } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, WHITE = '#ffffff';
const LOOK = { a: { c: '#2ad88a', c2: '#d8ffe8' }, b: { c: '#ffc23a', c2: '#fff4c0' }, c: { c: '#3ab8ff', c2: '#d8f4ff' } };
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function nearest(world, p, aim, range) {
  let tgt = null, best = Infinity;
  for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > range) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < best) { best = d; tgt = f; } }
  return tgt;
}
function lockStun(w, t, s) {   // can't act: a stun that ignores ccResist
  if (!t.status) return; t.status.stun = Math.max(t.status.stun || 0, s);
  if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w);
}

function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, sx = p.x, sy = p.y;
  const tgt = nearest(world, p, aim, b.reach);
  const run = { tgt, hooked: false, dragged: 0 };
  const tx = tgt ? tgt.x - Math.sign(tgt.x - sx || 1) * 60 : sx + Math.cos(aim.angle) * 200, ty = tgt ? tgt.y : sy + Math.sin(aim.angle) * 120;
  p.facing = tx >= sx ? 1 : -1; p.casting = Math.max(p.casting || 0, b.dashT + b.backT + 0.1); p.poseF = 3; p.poseT = b.dashT + 0.1;
  floatLabel(world, p, 'DRAGON HOOK', L.c2); shout(p, 'hook', 0.7, 1.4);
  sfx(world, 'dash', sx, { pitch: 0.9, vol: 0.6 });
  const tr = [];
  spawnEffect(world, { x: sx, y: sy, life: b.dashT + b.backT + 0.4, topLayer: true, data: { phase: 0 }, update(e, w) {
    const D = e.data;
    if (gone(p)) { e.t = e.life; return; }
    if (D.phase === 0) {   // dash out
      const u = Math.min(1, e.t / b.dashT); p.x = sx + (tx - sx) * u; p.y = sy + (ty - sy) * u;
      if (u >= 1) {
        D.phase = 1; D.t0 = e.t;
        if (tgt && live(tgt)) {
          run.hooked = true; D.ox = tgt.x - p.x; D.oy = tgt.y - p.y;
          dealDamage(w, tgt, b.dmg, { source: p, kind: 'phys', isSkill: true, color: L.c, flash: 0.1, knockback: 0 });
          lockStun(w, tgt, tgt.boss ? b.bossLock : b.lock); floatLabel(w, tgt, 'HOOKED!', L.c2);
          impactFx(w, tgt.x, hy(tgt), L.c, 1.3); w.hitstop(0.05); w.shake(5, 0.15); sfx(w, 'hit_heavy', tgt.x, { pitch: 1.1, vol: 0.6 });
        }
      }
    } else if (D.phase === 1) {   // drag back to the start, the hooked foe in tow
      const u = Math.min(1, (e.t - D.t0) / b.backT), k = 1 - (1 - u) * (1 - u);
      p.x = tx + (sx - tx) * k; p.y = ty + (sy - ty) * k; p.facing = tx >= sx ? 1 : -1;
      if (run.hooked && live(tgt) && !tgt.boss) { tgt.x = p.x + D.ox; tgt.y = p.y + D.oy; run.dragged = Math.hypot(tgt.x - tx - D.ox, tgt.y - ty - D.oy); }
      if (Math.random() < 0.8) w.particles.emit('dust', p.x + (D.ox || 0), p.y, { n: 1, size: 0.8 });
      if (u >= 1) { D.phase = 2; if (run.hooked) { w.fx.ring(p.x, p.y, 10, 120, L.c, 0.35, 6); } }
    }
    tr.push([p.x, p.y - p.height * 0.45]); if (tr.length > 12) tr.shift();
  }, top(e, ctx) {
    const D = e.data, A = D.phase === 2 ? Math.max(0, 1 - (e.t - b.dashT - b.backT) / 0.4) : 1;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    tr.forEach(([x, y], j) => glow(ctx, x, y, 8 + 22 * j / tr.length, L.c, 0.45 * A * (j + 1) / tr.length));
    if (run.hooked && live(tgt) && D.phase >= 1) {   // a glowing spear-chain between him and the hooked foe
      const f = p.facing || 1, x0 = p.x + f * 30, y0 = p.y - p.height * 0.45, x1 = tgt.x, y1 = hy(tgt);
      ctx.strokeStyle = rgba(L.c2, 0.9 * A); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      glow(ctx, x1, y1, 30, L.c, 0.8 * A);
    }
    ctx.restore();
  } });
  return run;
}

function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const tgt = nearest(world, p, aim, b.range);
  const n = b.min + Math.floor(rng.next() * (b.max - b.min + 1));
  const run = { tgt, slashes: n, hits: 0, stuns: 0 };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  const side = p.x <= tgt.x ? -1 : 1; p.x = tgt.x + side * 100; p.y = tgt.y; p.facing = -side;
  if (world.clampPoint) { const c = world.clampPoint(p.x, p.y); if (c) { p.x = c.x; p.y = c.y; } }
  p.casting = Math.max(p.casting || 0, n * b.gap + 0.2);
  floatLabel(world, p, 'GREEN DRAGON FURY', L.c2); shout(p, 'fury', 1, 1.6, true);
  world.particles.burst('spark', p.x, p.y - 40, 14, { colors: [WHITE, L.c2, L.c], speed: 1.4 });
  for (let i = 0; i < n; i++) {
    spawnEffect(world, { x: p.x, y: p.y, life: 0.08 + i * b.gap, end(e, w) {
      if (gone(p) || !live(tgt)) return;
      const last = i === n - 1; p.facing = tgt.x >= p.x ? 1 : -1; p.poseF = i % 2 ? 2 : 3; p.poseT = Math.min(0.14, b.gap);
      dealDamage(w, tgt, b.dmg * (last ? b.lastMul : 1), { source: p, kind: 'phys', isUlt: true, color: L.c, flash: 0.08, knockback: last ? 80 : 0 });
      run.hits++; impactFx(w, tgt.x, hy(tgt), L.c, last ? 1.6 : 1);
      if (live(tgt) && rng.next() < b.stunChance) { applyStatus(tgt, { stun: b.stun, source: p }); run.stuns++; floatLabel(w, tgt, 'STUN', '#ffe07a'); }
      const a = (i * 2.1) % TAU;
      slashFx(w, tgt.x, hy(tgt), a, 130, 0.9, L.c, L.c2, { dur: 0.2, width: 0.3, edge: L.c2, flip: i % 2 === 1, sparks: false });
      w.hitstop(last ? 0.05 : 0.02); w.shake(last ? 6 : 2, 0.1); sfx(w, 'slash', p.x, { pitch: 1 + i * 0.1, vol: 0.55 });
      if (last) spawnEffect(w, { x: tgt.x, y: hy(tgt), life: 0.5, topLayer: true, top(e2, ctx) { const u = e2.t / 0.5, A = 1 - u, X = tgt.x, Y = hy(tgt); ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c); glow(ctx, X, Y, 50 + 80 * u, L.c, 0.8 * A); ctx.fillStyle = rgba(L.c2, 0.9 * A); starPath(ctx, X, Y, 24 + 30 * u, 0.4, 8, u * 2); ctx.fill(); ctx.restore(); } });
    } });
  }
  return run;
}

export const ABILITIES_GUANXING = {
  guanxing_skill: { cast: skill },
  guanxing_ult: { cast: ult },
};
