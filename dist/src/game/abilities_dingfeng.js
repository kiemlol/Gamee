// DING FENG (C079, class thief, twin katars; MyTeam Warlords 2026-10-27). Art = c079_dingfeng #3 (assets/src/c079_dingfeng/install_df_hero.py).
// User kit: "สกิล กดบัฟ จะใช้งานดับเบิ้ลของโจร และโจมตีจะมีโอกาสติดชา 50% / อัลติ หายตัว critical +20 เมื่อโจมตีด้านหลัง ซุ่มโจมตี จะแรงขึ้น 2 เท่า".
//   basic           thief_basic (two katar stabs per attack - twin weapons hit twice), his own basic stats
//   dingfeng_skill  Snow Raid      for `dur` (12) s: the thief's DOUBLE (combat.js _dblUntil / _dblChance: basic hits may hit x2) and every hit
//                                  has `paraCh` (50%) to PARALYSE (ชา, KIT_HOOKS.onHit.dingfeng); an icy-gold aura with snowflakes
//                                  (Dongxing: he threw off his armour and charged through the snow)
//   dingfeng_ult    Ambush         = yanliang_ult's stealth (the stealth rule) for `dur` s with Critical +`crit` (20), and every hit he lands from
//                                  BEHIND the foe (the foe faces away from him) deals x`backMul` (2) - KIT_HOOKS.outgoing.dingfeng, AMBUSH! tag
import { spawnEffect } from './entity.js';
import { KIT_HOOKS, applyStatus } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { ABILITIES_YANLIANG } from './abilities_yanliang.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', GOLD = '#ffd06a', ICE = '#bfe8ff', BRONZE = '#d08a3a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** Is `src` behind `t`? (t faces away from src: the foe's facing points away from the attacker.) */
export function isBehind(src, t) { const f = t.facing || (t.vx < 0 ? -1 : 1); return (src.x - t.x) * f < 0; }

// Snow Raid: every hit may PARALYSE
KIT_HOOKS.onHit.dingfeng = (world, p, target) => {
  if (!(p._dfParaUntil > world.time) || !target || target.dead || target.kind === 'player') return;
  if (rng.chance(p._dfParaCh || 0)) { applyStatus(target, { paralysis: true, source: p }); p._dfParas = (p._dfParas || 0) + 1; }
};
// Ambush: hits from behind deal x backMul while the ult lasts
KIT_HOOKS.outgoing.dingfeng = (world, p, target, dmg) => {
  if (!(p._dfBackUntil > world.time) || !target || !isBehind(p, target)) return dmg;
  p._dfAmbush = (p._dfAmbush || 0) + 1;
  if (world.fx && Math.random() < 0.6) world.fx.number(target.x, target.y - (target.height || 80) - 24, 0, { text: 'AMBUSH!', color: GOLD });
  return dmg * (p._dfBackMul || 2);
};

export const ABILITIES_DINGFENG = {
  dingfeng_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur;
    p._dblUntil = Math.max(p._dblUntil > world.time ? p._dblUntil : 0, until); p._dblChance = Math.max(p._dblUntil > world.time && p._dblChance || 0, b.doubleChance); p._dblCasts = (p._dblCasts || 0) + 1;
    p._dfParaUntil = until; p._dfParaCh = b.paraCh;
    floatLabel(world, p, `SNOW RAID  DOUBLE + PARALYSIS ${Math.round(b.paraCh * 100)}%`, ICE); shout(p, 'raid', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 130, ICE, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 26, { colors: [WHITE, ICE, GOLD], speed: 2 });
    sfx(world, 'ice', p.x, { vol: 0.45, pitch: 1.2 }); sfx(world, 'thunder', p.x, { vol: 0.25, pitch: 1.6 });
    if (p._dfFx && !p._dfFx.dead) p._dfFx.t = p._dfFx.life;
    p._dfFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._dfFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {   // a frosty ring with crackling ticks
        if (p._dfFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = ICE; ctx.shadowBlur = 16;
        ctx.strokeStyle = rgba(ICE, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 66, 0, TAU); ctx.stroke();
        ctx.rotate(T * 2); ctx.strokeStyle = rgba(GOLD, 0.8 * k); ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 48, Math.sin(a) * 48); ctx.lineTo(Math.cos(a + 0.15) * 58, Math.sin(a + 0.15) * 58); ctx.lineTo(Math.cos(a + 0.3) * 50, Math.sin(a + 0.3) * 50); ctx.stroke(); }
        ctx.restore();
      }, render(e, ctx, w) {   // snow swirling round him + little sparks crackling on both katars
        if (p._dfFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 0.95, ICE, 0.3 * k);
        for (let i = 0; i < 16; i++) { const a = T * 2.4 + i * TAU / 16, rr = h * (0.45 + 0.1 * Math.sin(i * 3)), x = p.x + Math.cos(a) * rr, y = p.y - h * 0.15 - (i % 4) * h * 0.2 + Math.sin(a) * rr * 0.25; glow(ctx, x, y, 6, WHITE, 0.85 * k); }
        const f = p.facing || 1;
        for (const sx of [f * h * 0.42, -f * h * 0.3]) {
          ctx.strokeStyle = rgba(GOLD, 0.9 * k); ctx.lineWidth = 2; ctx.beginPath();
          const x0 = p.x + sx, y0 = p.y - h * 0.4; ctx.moveTo(x0, y0);
          for (let j = 1; j < 5; j++) ctx.lineTo(x0 + Math.sin(T * 30 + j * 2 + sx) * 10, y0 - j * 8);
          ctx.stroke(); glow(ctx, x0, y0, 18, GOLD, 0.6 * k);
        }
        ctx.restore();
      }, lights(e, Lt) { if (p._dfFx === e && !(p.vanishT > 0)) Lt.add(p.x, p.y - 50, 200, { color: ICE, intensity: 0.5, glow: 0.4 }); } });
  } },

  dingfeng_ult: { cast(world, p) {
    const b = S(p).ult;
    p._dfBackUntil = world.time + b.dur; p._dfBackMul = b.backMul;
    const r = ABILITIES_YANLIANG.yanliang_ult.cast(world, p);   // the stealth + Critical +crit (uses his stats.ult dur / crit)
    floatLabel(world, p, `AMBUSH  CRIT +${b.crit}  BACK HITS x${b.backMul}`, GOLD);
    world.particles.burst('spark', p.x, p.y - 50, 22, { colors: [WHITE, BRONZE, GOLD], speed: 2 });
    shout(p, 'ambush', 0.9, 1.5, true);
    return r;
  } },
};
