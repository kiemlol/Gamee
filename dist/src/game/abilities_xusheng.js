// XU SHENG (C078, class thief, twin katars; MyTeam Warlords 2026-10-26). Art = c078_xusheng #8 (assets/src/c078_xusheng/install_xsh_hero.py).
// User kit: "สกิลบัฟ เพิ่มความเร็วในการโจมตี 15% critical +10 โจมตีติดดับเบิ้ล 12 วิ / อัลติ หายตัว เพิ่มความแรงดาเมจดับเบิ้ล x2 เท่า critical +10".
//   basic         thief_basic (two katar stabs per attack - twin weapons hit twice), his own basic stats
//   xusheng_skill Crimson Wall    for `dur` (12) s: +`aspd` (15%) attack speed (buffs.aspd), Critical +`crit` (10) (combat.js _hdCrit) and
//                                 the thief's DOUBLE: every basic hit has `doubleChance` to hit DOUBLE (combat.js _dblUntil / _dblChance);
//                                 a crimson-gold aura with two glowing katar blades circling him
//   xusheng_ult   Phantom River   = yanliang_ult's stealth (the stealth rule) + Critical +`crit` (10) for `dur` s, the DOUBLE kept on
//                                 (`doubleChance`) and every DOUBLE hit's damage x`dblMul` (2) on top (combat.js _dblMul / _dblMulUntil)
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { ABILITIES_YANLIANG } from './abilities_yanliang.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', RED = '#ff3a3a', GOLD = '#ffd060';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function dblOn(world, p, until, chance) { p._dblUntil = Math.max(p._dblUntil > world.time ? p._dblUntil : 0, until); p._dblChance = Math.max(p._dblUntil > world.time && p._dblChance || 0, chance); p._dblCasts = (p._dblCasts || 0) + 1; }

/** A small glowing katar (push dagger) pointing along +x at (0, 0). */
function katar(ctx, l, k) {
  ctx.fillStyle = rgba(RED, 0.9 * k); ctx.beginPath(); ctx.moveTo(l, 0); ctx.lineTo(l * 0.15, -l * 0.17); ctx.lineTo(l * 0.15, l * 0.17); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.9 * k); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(l * 0.95, 0); ctx.lineTo(l * 0.2, 0); ctx.stroke();
  ctx.fillStyle = rgba(GOLD, 0.95 * k); ctx.fillRect(0, -l * 0.24, l * 0.14, l * 0.48);
}

export const ABILITIES_XUSHENG = {
  xusheng_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur;
    const B = p.buffs && p.buffs.aspd; if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.aspd); B.t = Math.max(B.t, b.dur); }
    p._xsAspd = b.aspd; p._xsAspdUntil = until;
    p._hdCrit = b.crit; p._hdCritUntil = until;
    dblOn(world, p, until, b.doubleChance);
    floatLabel(world, p, `CRIMSON WALL  SPD +${Math.round(b.aspd * 100)}%  CRIT +${b.crit}  DOUBLE`, GOLD); shout(p, 'wall', 0.7, 1.4);
    world.fx.ring(p.x, p.y, 10, 130, RED, 0.4, 8); world.particles.burst('spark', p.x, p.y - 50, 22, { colors: [WHITE, GOLD, RED], speed: 1.8 });
    sfx(world, 'blessing', p.x, { vol: 0.45, pitch: 1.05 }); sfx(world, 'slash', p.x, { vol: 0.35, pitch: 1.3 });
    if (p._xsFx && !p._xsFx.dead) p._xsFx.t = p._xsFx.life;
    p._xsFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._xsFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {   // a crimson rune ring with gold ticks
        if (p._xsFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = RED; ctx.shadowBlur = 16;
        ctx.strokeStyle = rgba(RED, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 66, 0, TAU); ctx.stroke();
        ctx.rotate(-T * 2); ctx.strokeStyle = rgba(GOLD, 0.8 * k); ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 50, Math.sin(a) * 50); ctx.lineTo(Math.cos(a) * 60, Math.sin(a) * 60); ctx.stroke(); }
        ctx.restore();
      }, render(e, ctx, w) {   // crimson flame tongues + two glowing katars orbiting him (the "doubled" blades)
        if (p._xsFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = p.height || 108;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 0.95, RED, 0.38 * k);
        for (let i = 0; i < 10; i++) {
          const u = (T * 1.5 + i * 0.137) % 1, side = (i % 2 ? 1 : -1) * (0.5 + 0.5 * ((i * 5) % 7) / 6), x = p.x + side * h * 0.4 * (1 - u * 0.5), y = p.y - 4 - u * h * 1.1, r = h * 0.1 * (1 - u * 0.5), a = Math.sin(u * Math.PI) * k;
          const g = ctx.createRadialGradient(x, y, 1, x, y, r * 1.8); g.addColorStop(0, rgba(GOLD, 0.8 * a)); g.addColorStop(0.5, rgba(RED, 0.5 * a)); g.addColorStop(1, rgba(RED, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 0.9, r * 1.9, side * 0.15, 0, TAU); ctx.fill();
        }
        ctx.shadowColor = RED; ctx.shadowBlur = 14;
        for (let i = 0; i < 2; i++) {
          const a = T * 5 + i * Math.PI, x = p.x + Math.cos(a) * h * 0.55, y = p.y - h * 0.5 + Math.sin(a) * h * 0.2;
          ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); katar(ctx, 44, k); ctx.restore();
        }
        ctx.restore();
      } });
  } },

  xusheng_ult: { cast(world, p) {
    const b = S(p).ult, until = world.time + b.dur;
    dblOn(world, p, until, b.doubleChance);
    p._dblMul = b.dblMul; p._dblMulUntil = until;
    const r = ABILITIES_YANLIANG.yanliang_ult.cast(world, p);   // the stealth + Critical +crit (uses his stats.ult dur / crit)
    floatLabel(world, p, `PHANTOM RIVER  DOUBLE x${b.dblMul * 2}`, GOLD);
    world.particles.burst('spark', p.x, p.y - 50, 26, { colors: [WHITE, GOLD, RED], speed: 2.2 });
    shout(p, 'phantom', 0.9, 1.5, true);
    return r;
  } },
};
