// HAN DANG (C075, class spearman, code SP; MyTeam Warlords 2026-10-26). Art = c037_wenchou #6 (assets/src/c075_handang/install_hd_hero.py).
// User kit: "สกิล บัฟเพิ่ม critical+20 ความเร็วในการเดิน,โจมตี,พลังโจมตีกายภาพ+10% อัลติ หายตัว critical+10 ทุกๆครั้งที่ตีมีโอกาส stun30%".
//   basic          guanyu_basic (spear sweep), his own basic stats
//   handang_skill  Veteran's Edge  for `dur` s: Critical +`crit` (20) (combat.js _hdCrit), +`speed` move speed, +`aspd` attack speed and
//                                  +`atk` PHYSICAL damage (combat.js _hdAtk), all 10%; a golden aura
//   handang_ult    Shadow Strike   for `dur` s: stealth (the shared flags via yanliang_ult's helper: targeted hits pass, ground AoE magic
//                                  reveals him) + Critical +`crit` (10), and every hit he lands has `stunChance` (30%) to STUN `stun` s
//                                  (combat.js _hdStunCh / _hdUntil; the stun chance stays after a reveal)
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { ABILITIES_YANLIANG } from './abilities_yanliang.js';

const SQ = 0.5, WHITE = '#ffffff', GOLD = '#ffc23a', RED = '#ff4a2a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function buff(p, key, v, t) { const B = p.buffs && p.buffs[key]; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

export const ABILITIES_HANDANG = {
  handang_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur;
    p._hdCrit = b.crit; p._hdCritUntil = until; p._hdAtk = b.atk; p._hdAtkUntil = until;
    buff(p, 'speed', b.speed, b.dur); buff(p, 'aspd', b.aspd, b.dur);
    floatLabel(world, p, `VETERAN'S EDGE  CRIT +${b.crit}`, GOLD); shout(p, 'edge', 0.7, 1.4);
    world.fx.ring(p.x, p.y, 10, 120, GOLD, 0.35, 6); world.particles.burst('spark', p.x, p.y - 50, 16, { colors: [WHITE, GOLD, RED], speed: 1.4 });
    sfx(world, 'blessing', p.x, { vol: 0.4, pitch: 1.3 });
    if (p._hdFx && !p._hdFx.dead) p._hdFx.t = p._hdFx.life;
    p._hdFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._hdFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {
        if (p._hdFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 72); g.addColorStop(0, rgba(GOLD, 0.4 * k)); g.addColorStop(1, rgba(GOLD, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 72, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = rgba(GOLD, 0.8 * k); ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -T * 50; ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }, render(e, ctx, w) {   // golden aura tongues behind him
        if (p._hdFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = p.height || 100;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h, GOLD, 0.35 * k);
        for (let i = 0; i < 14; i++) {
          const u = (T * 1.2 + i * 0.137) % 1, side = (i % 2 ? 1 : -1) * (0.55 + 0.45 * ((i * 5) % 7) / 6), x = p.x + side * h * 0.4 * (1 - u * 0.5), y = p.y - 4 - u * h * 1.2, r = h * 0.12 * (1 - u * 0.55), a = Math.sin(u * Math.PI) * k;
          const g = ctx.createRadialGradient(x, y, 1, x, y, r * 1.8); g.addColorStop(0, rgba(i % 3 ? WHITE : RED, 0.8 * a)); g.addColorStop(0.5, rgba(GOLD, 0.5 * a)); g.addColorStop(1, rgba(GOLD, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 0.9, r * 1.9, side * 0.15, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      } });
  } },

  handang_ult: { cast(world, p) {
    const b = S(p).ult;
    p._hdUntil = world.time + b.dur; p._hdStunCh = b.stunChance; p._hdStun = b.stun;
    const r = ABILITIES_YANLIANG.yanliang_ult.cast(world, p);   // the stealth + Critical +crit (uses his stats.ult dur / crit)
    floatLabel(world, p, `SHADOW STRIKE  STUN ${Math.round(b.stunChance * 100)}%`, '#ffe07a');
    return r;
  } },
};
