// YUAN SHANG (C117, class spearman, glaive; MyTeam Warlords 2026-10-27). Art = c081_luzhi design #5 (assets/src/c117_yuanshang/install_ysh_hero.py).
// User kit: "สกิล บัฟตัวเอง Damage, ASPD +15% ฟันแล้วมีโอกาสไฟไหม้ 12 วิ / อัลติ หายตัว เมื่อฟันจะใบ้ศัตรู 3 วิ ถ้าฟันต่อเนื่องก็จะใบ้รัวๆ".
//   basic            guanyu_basic (a wide glaive sweep), his own basic stats
//   yuanshang_skill  Heir's Blaze   for `dur` (12) s: +`atk` (15%) PHYSICAL damage (combat.js _hdAtk), +`aspd` (15%) attack speed (buffs.aspd)
//                                   and every hit has `burnCh` to BURN (combat.js Ling Tong hook _ltUntil / _ltBurn); a flame-crest aura
//   yuanshang_ult    Silent Shadow  = yanliang_ult's stealth (the stealth rule) for `dur` s, and while it lasts EVERY hit he lands SILENCES the
//                                   foe for `silence` (3) s (each new hit refreshes it: KIT_HOOKS.onHit.yuanshang -> abilities_zhangliang.js silence)
import { spawnEffect } from './entity.js';
import { KIT_HOOKS } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { ABILITIES_YANLIANG } from './abilities_yanliang.js';
import { silence } from './abilities_zhangliang.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', RED = '#ff5a2a', GOLD = '#ffd06a', VIOLET = '#b07aff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// every hit he lands while Silent Shadow is on silences the foe (refreshed by each hit)
KIT_HOOKS.onHit.yuanshang = (world, p, target) => {
  if (!(p._ysSilUntil > world.time) || !target || target.dead || target.kind === 'player') return;
  silence(world, target, p._ysSil || 3); p._ysSilenced = (p._ysSilenced || 0) + 1;
};

export const ABILITIES_YUANSHANG = {
  yuanshang_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur;
    p._hdAtk = b.atk; p._hdAtkUntil = until;
    const B = p.buffs && p.buffs.aspd; if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.aspd); B.t = Math.max(B.t, b.dur); }
    p._ltUntil = until; p._ltBurn = b.burnCh; p._ltPoison = 0;
    floatLabel(world, p, `HEIR'S BLAZE  DMG/SPD +${Math.round(b.atk * 100)}%  BURN ${Math.round(b.burnCh * 100)}%`, GOLD); shout(p, 'blaze', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 140, RED, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 28, { colors: [WHITE, GOLD, RED], speed: 2.2 });
    sfx(world, 'fire', p.x, { vol: 0.5, pitch: 0.9 }); sfx(world, 'buff', p.x, { vol: 0.45, pitch: 1 });
    if (p._yshFx && !p._yshFx.dead) p._yshFx.t = p._yshFx.life;
    p._yshFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._yshFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {   // a burning crest seal on the ground
        if (p._yshFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = RED; ctx.shadowBlur = 16;
        ctx.strokeStyle = rgba(GOLD, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.stroke();
        ctx.rotate(T * 1.5); ctx.strokeStyle = rgba(RED, 0.85 * k); ctx.lineWidth = 3;
        for (let i = 0; i < 5; i++) { const a = i * TAU / 5, a2 = (i + 2) * TAU / 5; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 58, Math.sin(a) * 58); ctx.lineTo(Math.cos(a2) * 58, Math.sin(a2) * 58); ctx.stroke(); }   // a star
        ctx.restore();
      }, render(e, ctx, w) {   // flame tongues climbing his body + a fiery glow on the glaive hand
        if (p._yshFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 1.05, RED, 0.36 * k);
        for (let i = 0; i < 12; i++) {
          const u = (T * 1.5 + i * 0.137) % 1, side = (i % 2 ? 1 : -1) * (0.45 + 0.55 * ((i * 5) % 7) / 6), x = p.x + side * h * 0.4 * (1 - u * 0.4), y = p.y - 2 - u * h * 0.95, r = h * 0.22 * (1 - u * 0.45), a = Math.sin(u * Math.PI) * k;
          const g = ctx.createRadialGradient(x, y - r * 0.3, 1, x, y - r * 0.3, r); g.addColorStop(0, rgba(WHITE, 0.8 * a)); g.addColorStop(0.35, rgba(GOLD, 0.7 * a)); g.addColorStop(1, rgba(RED, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - r * 0.3, r * 0.42, r, side * 0.12, 0, TAU); ctx.fill();
        }
        glow(ctx, p.x + (p.facing || 1) * h * 0.42, p.y - h * 0.5, h * 0.5, GOLD, 0.45 * k);
        ctx.restore();
      }, lights(e, Lt) { if (p._yshFx === e && !(p.vanishT > 0)) Lt.add(p.x, p.y - 50, 220, { color: RED, intensity: 0.6, glow: 0.4 }); } });
  } },

  yuanshang_ult: { cast(world, p) {
    const b = S(p).ult;
    p._ysSilUntil = world.time + b.dur; p._ysSil = b.silence;
    const r = ABILITIES_YANLIANG.yanliang_ult.cast(world, p);   // the stealth (uses his stats.ult dur / crit)
    floatLabel(world, p, `SILENT SHADOW  SILENCE ${b.silence}s / HIT`, VIOLET);
    world.particles.burst('spark', p.x, p.y - 50, 24, { colors: [WHITE, VIOLET, '#6a4aff'], speed: 2 });
    shout(p, 'shadow', 0.9, 1.5, true);
    return r;
  } },
};
