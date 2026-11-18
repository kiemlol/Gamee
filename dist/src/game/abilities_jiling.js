// JI LING (C109, class spearman, code SP; MyTeam Warlords 2026-10-25). Art = c016_zhangliao #3 (assets/src/c109_jiling/install_jl_hero.py).
// User kit: "มีสกิลบัฟเพิ่มพลังโจมตีและความเร็ว 15% อัลติเพิ่มพลังโจมตี ความเร็วในการโจมตี 15% critical +20 เวลา 12 วิ".
//   basic        guanyu_basic (Crescent Sweep), his own basic stats
//   jiling_skill Battle Surge     himself, `dur` s: attack damage +atk (combat.js _jlAtk) and move speed +speed (buffs.speed); orange aura
// Icons (user pick 2026-10-25): skill = option 4, ult = option 1 (spares in assets/NPCSK).
//   jiling_ult   War God Fury     himself, `dur` (12) s: attack damage +atk (_jlUltAtk), attack speed +aspd (buffs.aspd), Critical +crit
//                                 points (combat.js _jlCrit); a crimson-gold war aura and a red spirit glow over him
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5;
const ORANGE = '#ff9a2a', GOLD = '#ffd25a', CRIMSON = '#ff3a2a', EMBER = '#ffcf8a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
function buff(a, key, v, t) { const b = a.buffs && a.buffs[key]; if (!b) return; b.v = Math.max(b.t > 0 ? b.v : 0, v); b.t = Math.max(b.t, t); }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** A rising flame aura round p for `dur` s (col / core), kept while `on()` is true. */
function aura(world, p, dur, col, core, slot, big) {
  if (p[slot] && !p[slot].dead) p[slot].t = p[slot].life;
  p[slot] = spawnEffect(world, { x: p.x, y: p.y, life: dur, update(e, w) { if (gone(p) || p[slot] !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y;
      if (Math.random() < (big ? 0.5 : 0.3)) w.particles.emit('ember', p.x + (Math.random() - 0.5) * 60, p.y - Math.random() * 30, { n: 1, colors: [core, col, '#ffffff'], size: 1 }); },
    ground(e, ctx, w) {
      if (p[slot] !== e) return;
      const T = (w && w.time) || e.t, al = Math.min(1, e.t * 4, (dur - e.t) * 2), R = big ? 95 : 70;
      ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, 0, 0, R * 1.3, col, 0.4 * al);
      ctx.strokeStyle = rgba(core, 0.85 * al); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, T * 2, T * 2 + 4.6); ctx.stroke();
      ctx.restore();
    },
    top(e, ctx, w) {
      if (p[slot] !== e) return;
      const T = (w && w.time) || e.t, al = Math.min(1, e.t * 4, (dur - e.t) * 2), h = p.height || 100;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < (big ? 6 : 4); i++) {   // flame tongues rising round the body
        const q = T * 3 + i * TAU / (big ? 6 : 4), x = p.x + Math.cos(q) * 30, u = (T * 1.4 + i * 0.37) % 1;
        glow(ctx, x, p.y - u * h * 1.1, 18 * (1 - u) + 6, u < 0.5 ? core : col, 0.7 * al * (1 - u));
      }
      glow(ctx, p.x, p.y - h * 0.5, h * (big ? 0.95 : 0.75), col, 0.28 * al);
      ctx.restore();
    }, lights(e, L) { if (p[slot] === e) L.add(p.x, p.y - 50, big ? 300 : 220, { color: col, intensity: 0.45, glow: 0.3 }); } });
}

export const ABILITIES_JILING = {
  jiling_skill: { cast(world, p) {
    const b = S(p).skill;
    p._jlAtk = b.atk; p._jlAtkUntil = world.time + b.dur;
    buff(p, 'speed', b.speed, b.dur);
    floatLabel(world, p, 'BATTLE SURGE', ORANGE); shout(p, 'surge', 0.7, 1.4);
    world.fx.ring(p.x, p.y, 10, 130, ORANGE, 0.4, 7); world.fx.light(p.x, p.y - 50, 300, ORANGE, 0.5, 0.9);
    world.particles.burst('ember', p.x, p.y - 50, 16, { r: 30, speed: 1.6 });
    sfx(world, 'blessing', p.x, { vol: 0.4, pitch: 1.3 });
    aura(world, p, b.dur, ORANGE, GOLD, '_jlAura', false);
    return { until: p._jlAtkUntil };
  } },
  jiling_ult: { cast(world, p) {
    const b = S(p).ult;
    p._jlUltAtk = b.atk; p._jlCrit = b.crit; p._jlUltUntil = world.time + b.dur;
    buff(p, 'aspd', b.aspd, b.dur);
    floatLabel(world, p, 'WAR GOD FURY', CRIMSON); shout(p, 'fury', 1, 2, true);
    world.fx.flashScreen && world.fx.flashScreen('#ff3a1a', 0.25, 0.2);
    world.fx.ring(p.x, p.y, 20, 260, CRIMSON, 0.5, 12); world.fx.ring(p.x, p.y, 10, 160, GOLD, 0.4, 6);
    world.fx.light(p.x, p.y - 50, 460, CRIMSON, 0.6, 1);
    world.particles.burst('ember', p.x, p.y - 50, 26, { r: 40, speed: 2 }); world.shake(8, 0.3);
    sfx(world, 'boss_roar', p.x, { pitch: 1.1, vol: 0.6 }); sfx(world, 'fire', p.x, { pitch: 0.7, vol: 0.5 });
    aura(world, p, b.dur, CRIMSON, EMBER, '_jlUltAura', true);
    return { until: p._jlUltUntil };
  } },
};
