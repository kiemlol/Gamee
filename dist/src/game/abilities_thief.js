// MAIN JOB #2 THIEF (class thief; art = assets/JOB/thief 3 hooded sneak = base look, 12E cat-ear aviator cap = look 'f',
// installed by assets/src/thieves_v1/install_thief.py; the look is chosen per profile, game/looks.js). Same contract as
// the other kits ({ cast(world, player, aim) }), merged into ABILITIES in abilities.js; foes come from hitArc
// (Bot Battle runAs / PvP v2 safe; the double-attack roll is combat.js rng.chance = seeded in the PvP arena).
//   thief_basic  Twin Fang      two fast dagger stabs in front (hitArc arc / range, `hits` x dmg, `gap` s apart).
//   thief_skill  Lucky Streak   for `dur` s: +luk LUK (= +luk LUCKY dodge, combat.js monsterHit), +crit crit chance
//                               (percentage points: 0.10 = +10 % crit, combat.js) and +speed move speed; a small
//                               shadowy aura (dark wisps + a few silver glints). p._luckUntil = the state.
//   thief_ult    Frenzy         for `dur` s: +atk ATK (buffs.dmg) and every basic hit has doubleChance to hit TWICE:
//                               that hit's damage x2, shown as the black & white DOUBLE! badge (fx.js style 'double';
//                               a crit on top adds a small red CRIT! tag). p._dblUntil / _dblChance = the state.
//   Trait Light Feet: +lucky LUCKY (dodge chance points, combat.js monsterHit).
import { spawnEffect } from './entity.js';
import { hitArc } from './combat.js';
import { inCast } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel } from './abilities_fx.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const hy = (t) => t.y - (t.height || 80) * 0.5;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function buff(p, key, v, t) {
  const B = p.buffs && p.buffs[key];
  if (!B) return;
  B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t);
}
/** Lucky Streak on right now? */
export const luckOn = (p, world) => !!(p && p._luckUntil > world.time);
/** Frenzy on right now? */
export const frenzyOn = (p, world) => !!(p && p._dblUntil > world.time);

function stab(world, p, a, b, F, j) {
  const k = p.stats.arc || 1, arc = b.arc * DEG * k, range = b.range * k;
  const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
  slashFx(world, p.x + Math.cos(a) * 10, chestY(p) + Math.sin(a) * 6, a, range * 0.85, arc * 0.6, F.alt, '#ffffff', { flip: j === 1, dur: 0.1, width: 0.22, edge: F.dark, sparks: false });
  for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.55);
  sfx(world, 'slash', p.x, { pitch: 1.5 + Math.random() * 0.2, vol: hs.length ? 0.32 : 0.18 });
  return hs;
}

export const ABILITIES_THIEF = {
  thief_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, a = aim.angle;
    stab(world, p, a, b, F, 0);
    // the second dagger a moment later (same aim; still a BASIC hit for crits / the double-attack roll)
    if ((b.hits || 1) > 1) spawnEffect(world, { x: p.x, y: p.y, life: b.gap, end(e, w) { if (!gone(p)) inCast('basic', () => stab(w, p, a, b, F, 1)); } });
  } },

  thief_skill: { cast(world, p) {
    const b = S(p).skill;
    const until = world.time + b.dur;
    p._luckUntil = until; p._luckLuk = b.luk; p._luckCrit = b.crit;
    buff(p, 'speed', b.speed, b.dur);
    floatLabel(world, p, 'LUCKY!', '#e8e8f0');
    world.particles.burst('smoke', p.x, p.y - p.height * 0.4, 8, { r: 26 });
    sfx(world, 'dash', p.x, { pitch: 1.4, vol: 0.45 });
    shout(p, 'lucky', 0.6, 1.3);
    if (p._luck && !p._luck.dead) p._luck.t = p._luck.life;
    p._luck = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) {
      if (gone(p) || p._luck !== e) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
    }, render(e, ctx) {
      // small shadowy aura: dark wisps curling up behind him + a few silver glints
      if (p._luck !== e) return;
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3), h = p.height * (p.scaleK || 1);
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const q = (e.t * 0.7 + i / 4) % 1, x = p.x + Math.sin(e.t * 2.3 + i * 1.9) * h * 0.32, y = p.y - h * q * 0.95;
        ctx.fillStyle = rgba('#1a1424', 0.32 * k * Math.sin(q * Math.PI));
        ctx.beginPath(); ctx.ellipse(x, y, h * 0.16 * (1 - q * 0.5), h * 0.09 * (1 - q * 0.4), Math.sin(e.t + i), 0, TAU); ctx.fill();
      }
      ctx.restore();
    }, top(e, ctx) {
      if (p._luck !== e) return;
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3), h = p.height * (p.scaleK || 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const q = (e.t * 0.9 + i / 3) % 1, x = p.x + Math.cos(e.t * 3 + i * 2.1) * h * 0.38, y = p.y - h * (0.2 + q * 0.8);
        ctx.fillStyle = rgba('#e8e8f0', 0.75 * k * Math.sin(q * Math.PI));
        starPath(ctx, x, y, 4, 0.3, 4, e.t * 4 + i); ctx.fill();
      }
      ctx.restore();
    } });
  } },

  thief_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    p._dblUntil = world.time + b.dur; p._dblChance = b.doubleChance; p._dblCasts = (p._dblCasts || 0) + 1;
    buff(p, 'dmg', b.atk, b.dur);
    floatLabel(world, p, 'FRENZY!', '#ffffff');
    world.fx.ring(p.x, p.y, 10, 140, '#e8e8f0', 0.35, 6);
    world.particles.burst('smoke', p.x, p.y - 30, 12, { r: 40 });
    world.fx.flashScreen('#101018', 0.18, 0.22);
    sfx(world, 'dash', p.x, { pitch: 0.8, vol: 0.6 });
    shout(p, 'frenzy', 0.9, 1.5, true);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p)) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      top(e, ctx) {
        // twin silver crescents circling his blades
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3), h = p.height * (p.scaleK || 1), cy = p.y - h * 0.45;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 2; i++) {
          const a0 = e.t * 5 + i * Math.PI;
          ctx.strokeStyle = rgba(i ? '#ffffff' : '#b8b8c8', 0.55 * k);
          ctx.beginPath(); ctx.ellipse(p.x, cy, h * 0.42, h * 0.16, 0, a0, a0 + 1.1); ctx.stroke();
        }
        glow(ctx, p.x, cy, h * 0.5, '#d8d8e8', 0.12 * k);
        ctx.restore();
      } });
  } },
};
