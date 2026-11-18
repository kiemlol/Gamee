// YAN GANG (C133, class spearman, code SP; MyTeam Warlords 2026-10-26). Art = the old C124 Gongsun Du art, c016_zhangliao #5
// (assets/src/c124_gongsundu/install_yg_hero.py; user: "ตัวละครที่ใช้ C124 ให้เอาตัวละครนี้ไปใช้กับ c133 แทน").
// User kit: "สกิล บัฟเพิ่มความเร็วและหลบหลีก 25% อัลติแทงหอกไปที่เป้าเดียว 5 ครั้ง".
//   basic          guanyu_basic (crescent sweep), his own basic stats
//   yangang_skill  Wind Step      for `dur` s: +`speed` (25%) move speed (buffs.speed) and `dodge` (25%) chance that a hit on him misses
//                                 (combat.js _ygDodge / _ygDodgeUntil); a swirl of wind-light round his feet
//   yangang_ult    Fivefold Spear locks on the foe nearest the aim (<= range), dashes in front of it and thrusts `hits` (5) times at it,
//                                 `gap` s apart: each thrust = dmg (the last x lastMul + knockback); only that ONE foe is hit
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';

const SQ = 0.5, WHITE = '#ffffff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function buff(p, key, v, t) { const B = p.buffs && p.buffs[key]; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }

function skill(world, p) {
  const b = S(p).skill, F = p.hero.fx;
  buff(p, 'speed', b.speed, b.dur); p._ygDodge = b.dodge; p._ygDodgeUntil = world.time + b.dur;
  floatLabel(world, p, `SPEED +${Math.round(b.speed * 100)}%  DODGE ${Math.round(b.dodge * 100)}%`, F.alt); shout(p, 'wind', 0.7, 1.4);
  world.fx.ring(p.x, p.y, 10, 120, F.main, 0.35, 6); world.particles.burst('spark', p.x, p.y - 40, 14, { colors: [WHITE, F.alt, F.main], speed: 1.4 });
  sfx(world, 'dash', p.x, { pitch: 1.4, vol: 0.45 }); sfx(world, 'blessing', p.x, { pitch: 1.6, vol: 0.3 });
  if (p._ygFx && !p._ygFx.dead) p._ygFx.t = p._ygFx.life;
  p._ygFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || p._ygFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
    ground(e, ctx, w) {   // wind rings turning at his feet
      if (p._ygFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, F.main);
      for (let i = 0; i < 3; i++) { const r = 40 + i * 14, a0 = T * (5 - i) + i * 2; ctx.strokeStyle = rgba(i ? F.main : F.alt, 0.8 * k); ctx.lineWidth = 4 - i; ctx.beginPath(); ctx.arc(0, 0, r, a0, a0 + 2.4); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r, a0 + Math.PI, a0 + Math.PI + 2.4); ctx.stroke(); }
      ctx.restore();
    }, top(e, ctx, w) {   // wind streaks trailing behind him + afterimage glints
      if (p._ygFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, f = p.facing || 1, h = p.height || 100;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, F.main);
      for (let i = 0; i < 5; i++) { const u = (T * 2.2 + i * 0.2) % 1, y = p.y - h * (0.15 + 0.16 * i), x0 = p.x - f * (20 + u * 70); ctx.strokeStyle = rgba(F.alt, 0.7 * k * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 - f * 40, y); ctx.stroke(); }
      ctx.restore();
    } });
}

function ult(world, p, aim) {
  const b = S(p).ult, F = p.hero.fx;
  let tgt = null, best = Infinity;
  for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.range) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < best) { best = d; tgt = f; } }
  const run = { tgt, thrusts: 0, hits: 0 };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  floatLabel(world, p, 'FIVEFOLD SPEAR', F.alt); shout(p, 'five', 1, 1.6, true);
  const side = p.x <= tgt.x ? -1 : 1; p.facing = -side;
  p.x = tgt.x + side * b.standOff; p.y = tgt.y;   // he dashes right in front of it
  if (world.clampPoint) { const c = world.clampPoint(p.x, p.y); if (c) { p.x = c.x; p.y = c.y; } }
  world.particles.burst('spark', p.x, p.y - 40, 12, { colors: [WHITE, F.alt], speed: 1.2 });
  p.casting = Math.max(p.casting || 0, b.hits * b.gap + 0.2);
  sfx(world, 'dash', p.x, { pitch: 0.9, vol: 0.5 });
  for (let i = 0; i < b.hits; i++) {
    spawnEffect(world, { x: p.x, y: p.y, life: 0.08 + i * b.gap, end(e, w) {
      if (gone(p) || !live(tgt)) return;
      const last = i === b.hits - 1; run.thrusts++;
      p.facing = tgt.x >= p.x ? 1 : -1; p.poseF = 3; p.poseT = Math.min(0.12, b.gap);
      dealDamage(w, tgt, b.dmg * (last ? b.lastMul : 1), { source: p, kind: 'phys', isUlt: true, color: F.main, flash: 0.08, knockback: last ? b.knockback : 0 });
      run.hits++; impactFx(w, tgt.x, hy(tgt), F.main, last ? 1.8 : 1);
      w.hitstop(last ? 0.06 : 0.02); w.shake(last ? 7 : 2, 0.12); sfx(w, 'slash', p.x, { pitch: 1.1 + i * 0.08, vol: 0.5 });
      const sx = p.x + p.facing * 30, sy = p.y - p.height * 0.45, tx = tgt.x, ty = hy(tgt) + (i - 2) * 6;
      spawnEffect(w, { x: tx, y: ty, life: 0.22, topLayer: true, top(e2, ctx) {   // a glowing spear streak + a star at the tip
        const A = 1 - e2.t / 0.22; ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, F.main);
        ctx.strokeStyle = rgba(F.alt, 0.95 * A); ctx.lineWidth = last ? 10 : 6; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.strokeStyle = rgba(WHITE, A); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
        glow(ctx, tx, ty, last ? 60 : 30, F.main, A); ctx.fillStyle = rgba(WHITE, A); starPath(ctx, tx, ty, last ? 26 : 14, 0.35, 4, i); ctx.fill();
        ctx.restore();
      } });
      if (last) { w.fx.ring(tgt.x, tgt.y, 10, 120, F.main, 0.35, 8); w.particles.burst('spark', tx, ty, 24, { colors: [WHITE, F.alt, F.main], speed: 2 }); }
    } });
  }
  return run;
}

export const ABILITIES_YANGANG = {
  yangang_skill: { cast: skill },
  yangang_ult: { cast: ult },
};
