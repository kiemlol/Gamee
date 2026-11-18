// ZHU JUN (C082, class archer, code AC; MyTeam Warlords 2026-10-26). Art = c030_luxun #6 (assets/src/c082_zhujun/install_zj_hero.py).
// User kit: "สกิล เพิ่มความเร็วในการโจมตี 20% Critical+20 อัลติ บัฟหมู่เพิ่มพลังโจมตี,ความเร็ว+20% ระยะยิง*2 12 วิ".
//   basic        archer_basic (Arrow Shot), his own basic stats
//   zhujun_skill Hawk Focus           for `dur` s: +`aspd` (20%) attack speed (buffs.aspd) and +`crit` (20) Critical (combat.js _zjCrit)
//   zhujun_ult   Long-Reach Banner    he and every ally within r for `dur` (12) s: +`atk` (20%) PHYSICAL damage (_zjAtk), +`speed` (20%)
//                                     move speed (buffs.speed) and ranged basic reach x `rangeMul` (2): archer arrows, gunner bullets, bomber /
//                                     Jiang Wei tosses, mage bolts and the bots' range (abilities_archer_job.js teamRangeMul, _zjRange)
// Looks (stats.skill.style / stats.ult.style, 3 each)
//   skill  a  Golden Hawk   b  Target Sight   c  Wind Feathers
//   ult    a  Red Banner    b  Gold Eagle     c  Long Arcs
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, GOLD = '#ffd25a', RED = '#ff3a2a', WHITE = '#ffffff', WIND = '#c8f4e8';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
function buff(p, key, v, t) { const B = p.buffs && p.buffs[key]; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }

const FOCUS = {
  a(ctx, p, k, T) { const y = p.y - p.height - 24 + Math.sin(T * 3) * 3; ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, GOLD); glow(ctx, p.x, y, 30, GOLD, 0.6 * k);
    for (const s of [-1, 1]) { ctx.strokeStyle = rgba(GOLD, k); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(p.x, y); ctx.quadraticCurveTo(p.x + s * 22, y - 18 - Math.sin(T * 8) * 5, p.x + s * 40, y - 4); ctx.stroke(); } ctx.restore(); },
  b(ctx, p, k, T) { const x = p.x + (p.facing || 1) * 14, y = p.y - p.height * 0.72; ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, RED);
    ctx.strokeStyle = rgba(RED, 0.9 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 14 + Math.sin(T * 6) * 2, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.lineTo(x + 20, y); ctx.moveTo(x, y - 20); ctx.lineTo(x, y + 20); ctx.stroke(); ctx.restore(); },
  c(ctx, p, k, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const q = T * 3 + i * TAU / 6, x = p.x + Math.cos(q) * 40, y = p.y - p.height * 0.5 + Math.sin(q) * 16;
    ctx.fillStyle = rgba(i % 2 ? WIND : WHITE, 0.85 * k); ctx.beginPath(); ctx.ellipse(x, y, 10, 3.5, q, 0, TAU); ctx.fill(); } ctx.restore(); },
};
const BANNER = {
  a(ctx, q, a, T) { ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, RED); ctx.strokeStyle = rgba(RED, 0.8 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 42, T, T + 4.5); ctx.stroke(); ctx.strokeStyle = rgba(GOLD, 0.8 * a); ctx.beginPath(); ctx.arc(0, 0, 52, -T, -T + 3); ctx.stroke(); ctx.restore(); },
  b(ctx, q, a, T) { const y = q.y - (q.height || 90) - 22 + Math.sin(T * 3 + q.x) * 3; ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, GOLD); glow(ctx, q.x, y, 22, GOLD, 0.6 * a);
    for (const s of [-1, 1]) { ctx.strokeStyle = rgba(GOLD, a); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(q.x, y); ctx.lineTo(q.x + s * 24, y - 8); ctx.stroke(); } ctx.restore(); },
  c(ctx, q, a, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, GOLD); for (let i = 0; i < 2; i++) { const u = (T * 0.8 + i / 2) % 1, f = q.facing || 1;
    ctx.strokeStyle = rgba(GOLD, 0.8 * a * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(q.x, q.y - 50); ctx.quadraticCurveTo(q.x + f * 120 * u, q.y - 50 - 80 * u, q.x + f * 240 * u, q.y - 50); ctx.stroke(); } ctx.restore(); },
};
/** The big banner planted beside him (all looks). */
function bigBanner(ctx, p, a, T, gold) {
  const x = p.x - (p.facing || 1) * 38, top = p.y - (p.height || 100) - 90;
  ctx.save(); neon(ctx, GOLD);
  ctx.strokeStyle = rgba('#6a3a1a', a); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, p.y); ctx.lineTo(x, top); ctx.stroke();
  ctx.fillStyle = rgba(gold ? GOLD : RED, 0.95 * a); ctx.beginPath(); ctx.moveTo(x, top + 4);
  for (let i = 0; i <= 8; i++) { const u = i / 8; ctx.lineTo(x + 54 * u, top + 4 + Math.sin(T * 5 + u * 4) * 4 * u); }
  ctx.lineTo(x + 52, top + 70 + Math.sin(T * 5 + 4) * 4); ctx.lineTo(x, top + 66); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(gold ? RED : GOLD, a); ctx.lineWidth = 2; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + 26, top + 36, 40, GOLD, 0.45 * a);
  ctx.restore();
}

export const ABILITIES_ZHUJUN = {
  zhujun_skill: { cast(world, p) {
    const b = S(p).skill, look = FOCUS[b.style] ? b.style : 'a';
    buff(p, 'aspd', b.aspd, b.dur); p._zjCrit = b.crit; p._zjCritUntil = world.time + b.dur;
    floatLabel(world, p, `HAWK FOCUS  CRIT +${b.crit}`, GOLD); shout(p, 'focus', 0.7, 1.4);
    p.poseF = 3; p.poseT = 0.3;
    world.fx.ring(p.x, p.y, 10, 120, GOLD, 0.35, 6); world.particles.burst('spark', p.x, p.y - 50, 14, { colors: [GOLD, WHITE], speed: 1.3 });
    sfx(world, 'blessing', p.x, { vol: 0.4, pitch: 1.4 });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._zjCritUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
      top(e, ctx, w) { FOCUS[look](ctx, p, Math.min(1, e.t * 5, (p._zjCritUntil - w.time) * 3), (w && w.time) || e.t); } });
  } },

  zhujun_ult: { cast(world, p) {
    const b = S(p).ult, look = BANNER[b.style] ? b.style : 'a', until = world.time + b.dur;
    const team = world.players.filter((q) => !gone(q) && (q.team || 'player') === (p.team || 'player') && Math.hypot(q.x - p.x, q.y - p.y) <= b.r);
    for (const q of team) {
      q._zjAtk = b.atk; q._zjAtkUntil = until; q._zjRange = b.rangeMul; q._zjRangeUntil = until; buff(q, 'speed', b.speed, b.dur);
      floatLabel(world, q, `ATK +${Math.round(b.atk * 100)}%  RANGE x${b.rangeMul}`, GOLD);
    }
    floatLabel(world, p, 'LONG-REACH BANNER', RED); shout(p, 'banner', 1, 2, true);
    p.poseF = 3; p.poseT = 0.5;
    world.fx.ring(p.x, p.y, 20, b.r, GOLD, 0.55, 12); world.fx.ring(p.x, p.y, 10, b.r * 0.6, RED, 0.4, 6);
    world.particles.burst('holy', p.x, p.y - 60, 24, { r: 50, colors: [WHITE, GOLD, RED] });
    sfx(world, 'blessing', p.x, { pitch: 0.9, vol: 0.7 });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { team }, update(e) { e.x = p.x; e.y = p.y; }, top(e, ctx, w) {
      const a = Math.min(1, e.t * 4, (b.dur - e.t) * 2), T = (w && w.time) || e.t;
      for (const q of team) if (!gone(q) && q._zjAtkUntil > w.time) BANNER[look](ctx, q, a, T);
      if (!gone(p)) bigBanner(ctx, p, a, T, look === 'b');
    }, lights(e, Lt) { Lt.add(p.x, p.y - 60, 240, { color: GOLD, intensity: 0.45, glow: 0.3 }); } });
  } },
};
