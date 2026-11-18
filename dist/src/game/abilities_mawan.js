// MA WAN (C131, class thief, twin katars; MyTeam Warlords 2026-10-27). Art = c079_dingfeng design #6 (assets/src/c131_mawan/install_mw_hero.py).
// User kit: "สกิล กดบัฟ จะใช้งานดับเบิ้ลของโจร และโจมตีจะมีโอกาสไฟไหม้ 50% / อัลติ ซ่อนร่าง เพิ่มความเร็วในการเดิน 20% Critical +20".
//   basic        thief_basic (two katar stabs per attack - twin weapons hit twice), his own basic stats
//   mawan_skill  Flame Fangs     for `dur` (12) s: the thief's DOUBLE (combat.js _dblUntil / _dblChance) and every hit has `burnCh` (50%) to
//                                BURN (combat.js Ling Tong hook _ltUntil / _ltBurn); flames lick along both katars
//   mawan_ult    Smoke Veil      = yanliang_ult's stealth (the stealth rule) for `dur` s with Critical +`crit` (20), and +`speed` (20%) move
//                                speed (buffs.speed) for the same time
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { ABILITIES_YANLIANG } from './abilities_yanliang.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', RED = '#ff4a1a', GOLD = '#ffd06a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

export const ABILITIES_MAWAN = {
  mawan_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur;
    p._dblUntil = Math.max(p._dblUntil > world.time ? p._dblUntil : 0, until); p._dblChance = Math.max(p._dblUntil > world.time && p._dblChance || 0, b.doubleChance); p._dblCasts = (p._dblCasts || 0) + 1;
    p._ltUntil = until; p._ltBurn = b.burnCh; p._ltPoison = 0;
    floatLabel(world, p, `FLAME FANGS  DOUBLE + BURN ${Math.round(b.burnCh * 100)}%`, GOLD); shout(p, 'fangs', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 130, RED, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 26, { colors: [WHITE, GOLD, RED], speed: 2 });
    sfx(world, 'fire', p.x, { vol: 0.5, pitch: 1.1 }); sfx(world, 'slash', p.x, { vol: 0.3, pitch: 1.4 });
    if (p._mwFx && !p._mwFx.dead) p._mwFx.t = p._mwFx.life;
    p._mwFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._mwFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {   // a burning ring
        if (p._mwFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = RED; ctx.shadowBlur = 16;
        ctx.strokeStyle = rgba(RED, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 66, 0, TAU); ctx.stroke();
        ctx.rotate(-T * 2); ctx.strokeStyle = rgba(GOLD, 0.8 * k); ctx.lineWidth = 2.5;
        for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(0, 0, 54, i * Math.PI, i * Math.PI + 1.8); ctx.stroke(); }   // two fangs chasing round
        ctx.restore();
      }, render(e, ctx, w) {   // flames rising off both katar hands + embers
        if (p._mwFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1), f = p.facing || 1;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 0.95, RED, 0.3 * k);
        for (const sx of [f * h * 0.45, -f * h * 0.3]) {
          for (let i = 0; i < 4; i++) {
            const u = (T * 2.2 + i * 0.25) % 1, x = p.x + sx + Math.sin(T * 7 + i) * 5, y = p.y - h * 0.4 - u * h * 0.35, r = h * 0.12 * (1 - u * 0.6), a = Math.sin(u * Math.PI) * k;
            const g = ctx.createRadialGradient(x, y, 1, x, y, r * 1.8); g.addColorStop(0, rgba(WHITE, 0.8 * a)); g.addColorStop(0.4, rgba(GOLD, 0.7 * a)); g.addColorStop(1, rgba(RED, 0));
            ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 0.7, r * 1.6, 0, 0, TAU); ctx.fill();
          }
        }
        for (let i = 0; i < 8; i++) { const u = (T * 0.9 + i * 0.125) % 1; glow(ctx, p.x + Math.sin(i * 2.7 + T) * h * 0.4, p.y - u * h * 1.1, 5, GOLD, Math.sin(u * Math.PI) * k); }
        ctx.restore();
      }, lights(e, Lt) { if (p._mwFx === e && !(p.vanishT > 0)) Lt.add(p.x, p.y - 50, 200, { color: RED, intensity: 0.55, glow: 0.4 }); } });
  } },

  mawan_ult: { cast(world, p) {
    const b = S(p).ult;
    const B = p.buffs && p.buffs.speed; if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.speed); B.t = Math.max(B.t, b.dur); }
    const r = ABILITIES_YANLIANG.yanliang_ult.cast(world, p);   // the stealth + Critical +crit (uses his stats.ult dur / crit)
    floatLabel(world, p, `SMOKE VEIL  CRIT +${b.crit}  SPEED +${Math.round(b.speed * 100)}%`, GOLD);
    world.particles.burst('spark', p.x, p.y - 50, 20, { colors: [WHITE, GOLD, RED], speed: 2 });
    shout(p, 'veil', 0.9, 1.5, true);
    return r;
  } },
};
