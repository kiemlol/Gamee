// PANG DE (C066, class thief, twin short glaives; MyTeam Warlords 2026-10-26). Art = c066_pangde #4 (assets/src/c066_pangde/install_pd_hero.py).
// User kit: "สกิลบัฟ เพิ่มพลังโจมตีกายภาพ 15% Critical +20 อัลติ หายตัว มีสกิลบัฟแล้ว มีค่าสถานะดับเบิ้ลของโจร critical +10".
//   basic        thief_basic (two glaive cuts per attack - twin weapons hit twice), his own basic stats
//   pangde_skill Coffin Oath     for `dur` s: +`atk` (15%) PHYSICAL damage and Critical +`crit` (20) (per-hero combat.js fields _hdAtk /
//                                _hdCrit, shared with Han Dang's buff); a steel-blue aura with a glowing coffin-seal behind him
//   pangde_ult   Shadow of Fan   = yanliang_ult's stealth (the stealth rule: targeted hits pass, ground AoE magic reveals him) +
//                                Critical +`crit` (10) for `dur` s, AND the thief's DOUBLE: every basic hit has `doubleChance` to hit
//                                twice (damage x2, the black & white DOUBLE! badge; combat.js _dblUntil / _dblChance)
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { ABILITIES_YANLIANG } from './abilities_yanliang.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', BLUE = '#3a8aff', ICE = '#c8e8ff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

export const ABILITIES_PANGDE = {
  pangde_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur;
    p._hdCrit = b.crit; p._hdCritUntil = until; p._hdAtk = b.atk; p._hdAtkUntil = until;
    floatLabel(world, p, `COFFIN OATH  ATK +${Math.round(b.atk * 100)}%  CRIT +${b.crit}`, ICE); shout(p, 'oath', 0.7, 1.4);
    world.fx.ring(p.x, p.y, 10, 130, BLUE, 0.4, 8); world.particles.burst('spark', p.x, p.y - 50, 20, { colors: [WHITE, ICE, BLUE], speed: 1.6 });
    sfx(world, 'blessing', p.x, { vol: 0.45, pitch: 0.9 }); sfx(world, 'shield', p.x, { vol: 0.35, pitch: 0.7 });
    if (p._pdFx && !p._pdFx.dead) p._pdFx.t = p._pdFx.life;
    p._pdFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._pdFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {   // a steel-blue rune ring
        if (p._pdFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = BLUE; ctx.shadowBlur = 16;
        ctx.strokeStyle = rgba(BLUE, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 66, 0, TAU); ctx.stroke();
        ctx.rotate(T * 1.4); ctx.strokeStyle = rgba(ICE, 0.75 * k); ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, 52, i * TAU / 4, i * TAU / 4 + 0.9); ctx.stroke(); }
        ctx.restore();
      }, render(e, ctx, w) {   // blue flame tongues + a glowing coffin seal behind him (he carried his own coffin to Fancheng)
        if (p._pdFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = p.height || 108;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 0.95, BLUE, 0.3 * k);
        for (let i = 0; i < 12; i++) {
          const u = (T * 1.3 + i * 0.137) % 1, side = (i % 2 ? 1 : -1) * (0.5 + 0.5 * ((i * 5) % 7) / 6), x = p.x + side * h * 0.42 * (1 - u * 0.5), y = p.y - 4 - u * h * 1.15, r = h * 0.11 * (1 - u * 0.5), a = Math.sin(u * Math.PI) * k;
          const g = ctx.createRadialGradient(x, y, 1, x, y, r * 1.8); g.addColorStop(0, rgba(WHITE, 0.8 * a)); g.addColorStop(0.5, rgba(BLUE, 0.5 * a)); g.addColorStop(1, rgba(BLUE, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 0.9, r * 1.9, side * 0.15, 0, TAU); ctx.fill();
        }
        const cx = p.x - (p.facing || 1) * h * 0.35, cy = p.y - h * 0.65 + Math.sin(T * 2) * 3;   // the coffin-shaped seal
        ctx.strokeStyle = rgba(ICE, 0.85 * k); ctx.lineWidth = 3; ctx.shadowColor = BLUE; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.moveTo(cx - 10, cy - 26); ctx.lineTo(cx + 10, cy - 26); ctx.lineTo(cx + 16, cy - 10); ctx.lineTo(cx + 10, cy + 26); ctx.lineTo(cx - 10, cy + 26); ctx.lineTo(cx - 16, cy - 10); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy - 16); ctx.lineTo(cx, cy + 14); ctx.moveTo(cx - 8, cy - 4); ctx.lineTo(cx + 8, cy - 4); ctx.stroke();
        ctx.restore();
      } });
  } },

  pangde_ult: { cast(world, p) {
    const b = S(p).ult;
    p._dblUntil = world.time + b.dur; p._dblChance = b.doubleChance; p._dblCasts = (p._dblCasts || 0) + 1;
    const r = ABILITIES_YANLIANG.yanliang_ult.cast(world, p);   // the stealth + Critical +crit (uses his stats.ult dur / crit)
    floatLabel(world, p, `SHADOW OF FAN  DOUBLE ${Math.round(b.doubleChance * 100)}%`, ICE);
    shout(p, 'shadow', 0.9, 1.5, true);
    return r;
  } },
};
