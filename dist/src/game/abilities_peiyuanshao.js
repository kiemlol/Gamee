// PEI YUANSHAO (C130, class thief, twin daggers; MyTeam Warlords 2026-10-27). Art = yt_dagger_m design #6 (a Yellow Turban dagger bandit,
// assets/src/c130_peiyuanshao/install_pys_hero.py). User kit: "สกิล บัฟแล้วมีดับเบิ้ล critical +20 / อัลติ ซ่อนร่าง damage, aspd +15% critical +15".
//   basic             thief_basic (two dagger stabs per attack - twin weapons hit twice), his own basic stats
//   peiyuanshao_skill Bandit's Luck  for `dur` (12) s: the thief's DOUBLE (combat.js _dblUntil / _dblChance) and Critical +`crit` (20,
//                                    combat.js _hdCrit); twin golden dagger glints circling him
//   peiyuanshao_ult   Mountain Ghost = yanliang_ult's stealth (the stealth rule) for `dur` s with Critical +`crit` (15), plus +`atk` (15%)
//                                    PHYSICAL damage (combat.js _hdAtk) and +`aspd` (15%) attack speed (buffs.aspd) for the same time
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { ABILITIES_YANLIANG } from './abilities_yanliang.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', YEL = '#ffd23a', RED = '#ff4a2a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

export const ABILITIES_PEIYUANSHAO = {
  peiyuanshao_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur;
    p._dblUntil = Math.max(p._dblUntil > world.time ? p._dblUntil : 0, until); p._dblChance = Math.max(p._dblUntil > world.time && p._dblChance || 0, b.doubleChance); p._dblCasts = (p._dblCasts || 0) + 1;
    p._hdCrit = b.crit; p._hdCritUntil = until;
    floatLabel(world, p, `BANDIT'S LUCK  DOUBLE + CRIT +${b.crit}`, YEL); shout(p, 'luck', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 130, YEL, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 24, { colors: [WHITE, YEL, RED], speed: 2 });
    sfx(world, 'coin', p.x, { vol: 0.5, pitch: 1.1 }); sfx(world, 'slash', p.x, { vol: 0.3, pitch: 1.5 });
    if (p._pysFx && !p._pysFx.dead) p._pysFx.t = p._pysFx.life;
    p._pysFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._pysFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {   // a lucky-coin ring
        if (p._pysFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = YEL; ctx.shadowBlur = 16;
        ctx.strokeStyle = rgba(YEL, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 68, 0, TAU); ctx.stroke();
        ctx.rotate(T * 1.6);
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.strokeStyle = rgba(YEL, 0.85 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(Math.cos(a) * 54, Math.sin(a) * 54, 7, 0, TAU); ctx.stroke(); ctx.strokeRect(Math.cos(a) * 54 - 2.5, Math.sin(a) * 54 - 2.5, 5, 5); }   // square-holed coins
        ctx.restore();
      }, render(e, ctx, w) {   // two golden dagger glints orbiting him
        if (p._pysFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 0.95, YEL, 0.32 * k); ctx.lineCap = 'round';
        for (let i = 0; i < 2; i++) {
          const a = T * 5 + i * Math.PI, x = p.x + Math.cos(a) * h * 0.55, y = p.y - h * 0.5 + Math.sin(a) * h * 0.2, ang = a + Math.PI / 2;
          ctx.strokeStyle = rgba(WHITE, 0.95 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * 22, y + Math.sin(ang) * 22); ctx.stroke();
          glow(ctx, x, y, 22, YEL, 0.8 * k);
        }
        ctx.restore();
      }, lights(e, Lt) { if (p._pysFx === e && !(p.vanishT > 0)) Lt.add(p.x, p.y - 50, 200, { color: YEL, intensity: 0.55, glow: 0.4 }); } });
  } },

  peiyuanshao_ult: { cast(world, p) {
    const b = S(p).ult, until = world.time + b.dur;
    p._hdAtk = b.atk; p._hdAtkUntil = until;
    const B = p.buffs && p.buffs.aspd; if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.aspd); B.t = Math.max(B.t, b.dur); }
    const r = ABILITIES_YANLIANG.yanliang_ult.cast(world, p);   // the stealth + Critical +crit (uses his stats.ult dur / crit)
    floatLabel(world, p, `MOUNTAIN GHOST  DMG/SPD +${Math.round(b.atk * 100)}%  CRIT +${b.crit}`, YEL);
    world.particles.burst('spark', p.x, p.y - 50, 20, { colors: [WHITE, YEL, RED], speed: 2 });
    shout(p, 'ghost', 0.9, 1.5, true);
    return r;
  } },
};
