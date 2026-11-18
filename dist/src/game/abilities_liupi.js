// LIU PI (C147, class thief, twin daggers; MyTeam Warlords 2026-10-27). Art = yt_dagger_m design #10 (a Yellow Turban dagger bandit,
// assets/src/c147_liupi/install_lp_hero.py). User kit: "สกิลบัฟเพิ่มพลังโจมตีกายภาพ +15% critical +20 / อัลติ ซ่อนร่าง เมื่อกดจะฟันแล้วติดพิษ".
//   basic       thief_basic (two dagger stabs per attack - twin weapons hit twice), his own basic stats
//   liupi_skill Rebel's Fury   for `dur` (12) s: +`atk` (15%) PHYSICAL damage and Critical +`crit` (20) (combat.js _hdAtk / _hdCrit);
//                              a yellow-turban aura with rising embers
//   liupi_ult   Venom Shadow   = yanliang_ult's stealth (the stealth rule) for `dur` s, and every hit he lands meanwhile POISONS the foe
//                              (KIT_HOOKS.onHit.liupi -> effects.js poison, +1 level per hit); his daggers drip green venom
import { spawnEffect } from './entity.js';
import { KIT_HOOKS } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { ABILITIES_YANLIANG } from './abilities_yanliang.js';
import { addEffect } from './effects.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', YEL = '#ffd23a', ORA = '#ff9a2a', VENOM = '#7aff3a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// Venom Shadow: every hit he lands while it lasts poisons the foe
KIT_HOOKS.onHit.liupi = (world, p, target) => {
  if (!(p._lpVenomUntil > world.time) || !target || target.dead || target.kind === 'player') return;
  addEffect(target, 'poison', p); p._lpPoisons = (p._lpPoisons || 0) + 1;
};

export const ABILITIES_LIUPI = {
  liupi_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur;
    p._hdAtk = b.atk; p._hdAtkUntil = until; p._hdCrit = b.crit; p._hdCritUntil = until;
    floatLabel(world, p, `REBEL'S FURY  ATK +${Math.round(b.atk * 100)}%  CRIT +${b.crit}`, YEL); shout(p, 'fury', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 130, YEL, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 24, { colors: [WHITE, YEL, ORA], speed: 2 });
    sfx(world, 'buff', p.x, { vol: 0.5, pitch: 1.05 }); sfx(world, 'slash', p.x, { vol: 0.3, pitch: 1.4 });
    if (p._lpFx && !p._lpFx.dead) p._lpFx.t = p._lpFx.life;
    p._lpFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._lpFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {   // the rebel sign ring
        if (p._lpFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = YEL; ctx.shadowBlur = 16;
        const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 78); g.addColorStop(0, rgba(YEL, 0.32 * k)); g.addColorStop(1, rgba(YEL, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 78, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(YEL, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 68, 0, TAU); ctx.stroke();
        ctx.rotate(T * 1.8); ctx.strokeStyle = rgba(ORA, 0.85 * k); ctx.lineWidth = 2.5;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, 54, i * TAU / 4, i * TAU / 4 + 1); ctx.stroke(); }
        ctx.restore();
      }, render(e, ctx, w) {   // a yellow-fire aura + embers rising + both daggers gleaming
        if (p._lpFx !== e || p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1), f = p.facing || 1;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h, YEL, 0.36 * k);
        for (let i = 0; i < 10; i++) { const u = (T * 1.2 + i * 0.1) % 1; glow(ctx, p.x + Math.sin(i * 2.3 + T) * h * 0.4, p.y - u * h * 1.15, 7, i % 2 ? YEL : ORA, Math.sin(u * Math.PI) * k); }
        for (const sx of [f * h * 0.45, -f * h * 0.3]) glow(ctx, p.x + sx, p.y - h * 0.38, 22 + 6 * Math.sin(T * 8 + sx), WHITE, 0.6 * k);
        ctx.restore();
      }, lights(e, Lt) { if (p._lpFx === e && !(p.vanishT > 0)) Lt.add(p.x, p.y - 50, 200, { color: YEL, intensity: 0.55, glow: 0.4 }); } });
  } },

  liupi_ult: { cast(world, p) {
    const b = S(p).ult;
    p._lpVenomUntil = world.time + b.dur;
    const r = ABILITIES_YANLIANG.yanliang_ult.cast(world, p);   // the stealth (uses his stats.ult dur / crit)
    floatLabel(world, p, 'VENOM SHADOW  POISON ON HIT', VENOM);
    world.particles.burst('spark', p.x, p.y - 50, 22, { colors: [WHITE, VENOM, '#2a8a1a'], speed: 2 });
    sfx(world, 'poison', p.x, { vol: 0.5, pitch: 1.1 });
    shout(p, 'venom', 0.9, 1.5, true);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e, w) { if (gone(p) || !(p._lpVenomUntil > w.time)) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      top(e, ctx, w) {   // green venom dripping from the daggers (faint while hidden)
        if (gone(p)) return; const T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1), f = p.facing || 1, k = Math.min(1, e.t * 5) * (p.vanishT > 0 ? 0.55 : 1);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const sx of [f * h * 0.45, -f * h * 0.3]) {
          glow(ctx, p.x + sx, p.y - h * 0.38, 18, VENOM, 0.7 * k);
          for (let j = 0; j < 3; j++) { const u = (T * 1.4 + j / 3 + sx * 0.01) % 1; glow(ctx, p.x + sx, p.y - h * 0.38 + u * h * 0.35, 5, VENOM, (1 - u) * k); }
        }
        ctx.restore();
      } });
    return r;
  } },
};
