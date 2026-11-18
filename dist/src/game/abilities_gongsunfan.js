// GONGSUN FAN (C125, class thief, code AS, twin katars; MyTeam Warlords 2026-10-26). Art = c036_yanliang #8 (assets/src/c125_gongsunfan/install_gsf_hero.py).
// User kit: "สกิล บัฟเพิ่ม ความเร็วในการโจมตี,ความเร็วเคลื่อนที่ 20% Critical+20 อัลติ หายตัว critical+20".
//   basic             thief_basic (two katar stabs per swing; trait twin_strike)
//   gongsunfan_skill  Blood Rush   for `dur` s: +`aspd` (20%) attack speed, +`speed` (20%) move speed (buffs) and +`crit` (20) Critical
//                                  (combat.js _gsfCrit); a crimson-jade aura
//   ult               yanliang_ult (Vanishing Fang, abilities_yanliang.js) with his own numbers: stealth `dur` s + Critical +`crit` (20)
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';

const SQ = 0.5, WHITE = '#ffffff', RED = '#ff3a3a', JADE = '#2ad88a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function buff(p, key, v, t) { const B = p.buffs && p.buffs[key]; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

export const ABILITIES_GONGSUNFAN = {
  gongsunfan_skill: { cast(world, p) {
    const b = S(p).skill;
    buff(p, 'aspd', b.aspd, b.dur); buff(p, 'speed', b.speed, b.dur); p._gsfCrit = b.crit; p._gsfCritUntil = world.time + b.dur;
    floatLabel(world, p, `BLOOD RUSH  CRIT +${b.crit}`, RED); shout(p, 'rush', 0.7, 1.4);
    world.fx.ring(p.x, p.y, 10, 120, RED, 0.35, 6); world.particles.burst('spark', p.x, p.y - 50, 16, { colors: [WHITE, RED, JADE], speed: 1.4 });
    sfx(world, 'blessing', p.x, { vol: 0.4, pitch: 1.5 });
    if (p._gsfFx && !p._gsfFx.dead) p._gsfFx.t = p._gsfFx.life;
    p._gsfFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._gsfFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {   // a pulsing crimson-jade ring at his feet
        if (p._gsfFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 70); g.addColorStop(0, rgba(RED, 0.35 * k)); g.addColorStop(1, rgba(JADE, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 70, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgba(JADE, 0.7 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 52 + 4 * Math.sin(T * 8), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }, render(e, ctx, w) {   // flame-like aura tongues behind him (like Zhou Tai's Keen Edge aura)
        if (p._gsfFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = p.height || 100;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 1.0, RED, 0.4 * k);
        for (let i = 0; i < 16; i++) {
          const u = (T * 1.3 + i * 0.137) % 1, side = (i % 2 ? 1 : -1) * (0.55 + 0.45 * ((i * 5) % 7) / 6);
          const x = p.x + side * h * 0.4 * (1 - u * 0.5), y = p.y - 4 - u * h * 1.25, r = h * 0.13 * (1 - u * 0.55), a = Math.sin(u * Math.PI) * k;
          const g = ctx.createRadialGradient(x, y, 1, x, y, r * 1.8); g.addColorStop(0, rgba(i % 3 ? JADE : WHITE, 0.8 * a)); g.addColorStop(0.5, rgba(RED, 0.5 * a)); g.addColorStop(1, rgba(RED, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 0.9, r * 1.9, side * 0.15, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      } });
  } },
};
