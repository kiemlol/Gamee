// DING YUAN (C111, class archer, code AC; MyTeam Warlords 2026-10-26). Art = c030_luxun #7 (assets/src/c111_dingyuan/install_dy_hero.py).
// User kit: "สกิล เมื่อกดใช้ จะยิงธนูออกไป 3 ดอก ระยะเวลา 12 วิ อัลติ ยิงธนูไปที่ เป้าเดียว 5 ครั้งติดกัน ทำเรืองแสงสีม่วงสวยๆ".
//   basic          archer_basic - while Triple Violet Shot is on it fires `arrows` (3) glowing violet arrows per shot (abilities_archer_job.js _dyUntil)
//   dingyuan_skill Triple Violet Shot  for `dur` (12) s every basic shot = 3 violet arrows in a small fan; a violet rune aura on his bow
//   dingyuan_ult   Violet Barrage      locks on the foe nearest the aim (<= range) and fires `shots` (5) homing violet arrows at it, `gap` s apart:
//                                      dmg each (the last one x finalMul), a violet lock-on sigil over the target
// Looks (stats.skill.style / stats.ult.style, 3 each): a Amethyst   b Twilight (violet + gold)   c Void (dark purple + white)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos } from './abilities_fx.js';

const TAU = Math.PI * 2, WHITE = '#ffffff';
const LOOK = { a: { c: '#a05aff', c2: '#e0c8ff', c3: '#ffffff' }, b: { c: '#9a4aff', c2: '#ffd25a', c3: '#fff4c0' }, c: { c: '#5a1aa0', c2: '#c89aff', c3: '#ffffff' } };
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
/** A glowing violet arrow at (x, y) heading a. */
function violetArrow(ctx, x, y, a, L, k = 1) {
  const ca = Math.cos(a), sa = Math.sin(a);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
  glow(ctx, x, y, 26, L.c, 0.7 * k);
  ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x - ca * 60, y - sa * 60); ctx.lineTo(x, y); ctx.stroke();
  ctx.strokeStyle = rgba(L.c2, k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - ca * 30, y - sa * 30); ctx.lineTo(x, y); ctx.stroke();
  ctx.fillStyle = rgba(L.c3, k); ctx.beginPath(); ctx.moveTo(x + ca * 12, y + sa * 12); ctx.lineTo(x - sa * 6, y + ca * 6); ctx.lineTo(x + sa * 6, y - ca * 6); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export const ABILITIES_DINGYUAN = {
  dingyuan_skill: { cast(world, p) {
    const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
    p._dyUntil = world.time + b.dur; p._dyArrows = b.arrows;
    floatLabel(world, p, 'TRIPLE VIOLET SHOT', L.c2); shout(p, 'triple', 0.7, 1.4);
    p.poseF = 3; p.poseT = 0.3;
    world.fx.ring(p.x, p.y, 10, 120, L.c, 0.4, 6); world.particles.burst('spark', p.x, p.y - 50, 16, { colors: [L.c, L.c2, WHITE], speed: 1.3 });
    sfx(world, 'blessing', p.x, { vol: 0.4, pitch: 1.5 });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._dyUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; }, top(e, ctx, w) {
      const k = Math.min(1, e.t * 5, (p._dyUntil - w.time) * 3), T = (w && w.time) || e.t, f = p.facing || 1, bx = p.x + f * 30, by = p.y - p.height * 0.45;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      glow(ctx, bx, by, 34, L.c, 0.45 * k);
      for (let i = 0; i < 3; i++) { const q = T * 3 + i * TAU / 3; glow(ctx, bx + Math.cos(q) * 28, by + Math.sin(q) * 28, 7, i % 2 ? L.c2 : L.c3, 0.9 * k); }   // 3 runes orbiting his bow = 3 arrows
      ctx.restore();
    } });
  } },

  dingyuan_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
    let tgt = null, best = Infinity;
    for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.range) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < best) { best = d; tgt = f; } }
    const run = { shots: 0, hits: 0, tgt };
    if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
    floatLabel(world, p, 'VIOLET BARRAGE', L.c2); shout(p, 'barrage', 1, 1.6, true);
    p.facing = tgt.x >= p.x ? 1 : -1; p.casting = Math.max(p.casting || 0, b.shots * b.gap + 0.2);
    for (let i = 0; i < b.shots; i++) {
      spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
        if (gone(p)) return;
        p.poseF = 3; p.poseT = Math.min(0.2, b.gap);
        const m = handPos(p, Math.atan2(tgt.y - p.y, tgt.x - p.x)), sx = m.x, sy = m.y - m.z, last = i === b.shots - 1;
        run.shots++; sfx(w, 'arrow', p.x, { vol: 0.5, pitch: 1.1 + i * 0.06 });
        const fly = Math.max(0.12, Math.hypot(tgt.x - sx, hy(tgt) - sy) / b.speed), tr = [];
        spawnEffect(w, { x: sx, y: sy, life: fly, topLayer: true, data: { x: sx, y: sy }, update(e2) {
          const u = Math.min(1, e2.t / fly), tx = live(tgt) ? tgt.x : e2.data.tx || tgt.x, ty = live(tgt) ? hy(tgt) : e2.data.ty || hy(tgt);
          e2.data.tx = tx; e2.data.ty = ty;
          const arc = Math.sin(u * Math.PI) * 40 * (i % 2 ? 1 : -1);   // slight alternating curve so the 5 arrows weave
          e2.data.x = sx + (tx - sx) * u; e2.data.y = sy + (ty - sy) * u - arc; tr.push([e2.data.x, e2.data.y]); if (tr.length > 10) tr.shift();
        }, end(e2, w2) {
          if (!live(tgt)) return;
          dealDamage(w2, tgt, b.dmg * (last ? b.finalMul : 1), { source: p, kind: 'phys', isUlt: true, knockback: last ? 80 : 10, color: L.c, flash: 0.08 });
          run.hits++; impactFx(w2, tgt.x, hy(tgt), L.c, last ? 1.8 : 1.0);
          w2.particles.burst('spark', tgt.x, hy(tgt), last ? 26 : 10, { colors: [L.c, L.c2, WHITE], speed: 1.8 });
          if (last) { w2.fx.ring(tgt.x, tgt.y, 10, 110, L.c, 0.4, 8); w2.shake(5, 0.2); }
        }, top(e2, ctx) {
          const D = e2.data; ctx.save(); ctx.globalCompositeOperation = 'lighter'; tr.forEach(([x, y], j) => glow(ctx, x, y, 12 * (j + 1) / tr.length + 3, L.c, 0.45 * (j + 1) / tr.length)); ctx.restore();
          const n = tr.length; const a = n > 1 ? Math.atan2(tr[n - 1][1] - tr[n - 2][1], tr[n - 1][0] - tr[n - 2][0]) : 0;
          violetArrow(ctx, D.x, D.y, a, L);
        } });
      } });
    }
    // the lock-on sigil over the target
    spawnEffect(world, { x: tgt.x, y: tgt.y, life: b.shots * b.gap + 0.6, topLayer: true, top(e, ctx) {
      if (!live(tgt)) return;
      const k = Math.min(1, e.t * 6, (e.life - e.t) * 3), x = tgt.x, y = hy(tgt);
      ctx.save(); ctx.translate(x, y); ctx.rotate(e.t * 2); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.stroke();
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(46, 0); ctx.stroke(); }
      ctx.restore();
    } });
    return run;
  } },
};
