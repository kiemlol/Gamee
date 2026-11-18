// V10 Oren (Acolyte, "Hush Friar"; art = assets/src/acolytes_v1 design 10, installed by install_10.py): an OFFENSIVE
// battle priest with an iron-banded wooden mallet. Same contract as abilities_nils.js ({ cast(world, player, aim) } on
// the strike frame), merged into ABILITIES in abilities.js. Numbers live in HEROES.oren.stats (data/heroes.js); damage
// and heals go through combat.js. Foes come from hitArc, allies from alliesOf (world.players + allies), so Bot Battle's
// runAs and the deterministic PvP arena (pvp.js: seeded Math.random) work for both sides.
//   oren_basic  Mallet Strike     a mallet blow in front (hitArc arc / range, knockback) with a small holy spark.
//                                 Out of the Veil it is the OPENER: x(1 + opener) damage, a guaranteed crit (red
//                                 CRITICAL! badge), and the Veil ends (trait: refunds `refund` s of the skill cooldown).
//   oren_skill  Veil of Silence   he vanishes for `dur` s: p.vanishT + p.untargetable (the same stealth as Rei's Vanish:
//                                 monsters drop him as a target (enemy.js), enemy heroes' bots cannot pick him (bot.js
//                                 alive()), area hits / projectiles pass (combat.js hittable / vanishT), +speed. Drawn
//                                 faded with a soft shimmer. Breaks on his next attack (the opener) or after `dur`.
//   oren_ult    Dawn Blessing     every ally within r (him included) gets +crit chance and +critDmg (crit damage
//                                 multiplier points) for `dur` s (combat.js reads a._blessUntil / _blessCrit / _blessCdmg),
//                                 a small sun sigil at their feet and a "BLESSED" label.
//   Trait Quiet Grace: his crits heal him critHeal x max HP (combat.js stargazer rule, one heal per 0.15 s).
import { spawnEffect } from './entity.js';
import { hitArc } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel } from './abilities_fx.js';
import { TN } from './kit_tune.js';
import { alliesOf } from './abilities_v51.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const hy = (t) => t.y - (t.height || 80) * 0.5;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function speedBuff(p, v, t) {
  const B = p.buffs && p.buffs.speed;
  if (!B) return;
  B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t);
}

/** Is Oren inside his Veil of Silence right now? */
export const veiled = (p) => !!(p && p._orVeil && p.vanishT > 0);
/** End the Veil (opener / timeout / downed). */
function endVeil(world, p, quiet) {
  if (!p._orVeil) return;
  const ef = p._orVeil;
  p._orVeil = null; p.vanishT = 0; p.untargetable = false;
  if (ef && !ef.dead) ef.t = ef.life;
  if (!quiet && world.particles) {
    world.particles.burst('holy', p.x, p.y - p.height * 0.5, 10, { colors: ['#fff6d8', '#ffe08a', '#c8b8ff'], r: 26 });
    world.fx.ring(p.x, p.y, 10, 90, '#ffe8b0', 0.3, 5);
  }
}
/** Blessing still running on this actor? */
export const blessed = (a, world) => !!(a && a._blessUntil > (world ? world.time : 0));

export const ABILITIES_OREN = {
  oren_basic: { cast(world, p, aim) {
    const b = S(p).basic, sk = S(p).skill, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const opener = veiled(p);
    const j = p._orSide = p._orSide ? 0 : 1;
    const opts = { knockback: b.knockback * (opener ? TN('oren', 'basic', 'openerKnockMul') : 1), kind: 'phys', color: opener ? '#fff2b0' : F.main };
    if (opener) opts.crit = true;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg * (opener ? 1 + sk.opener : 1), opts);
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, opener ? '#fff2b0' : F.alt, '#ffffff', { flip: j === 1, dur: 0.18, width: 0.3, edge: F.dark, sparks: false });
    for (const t of hs) {
      impactFx(world, t.x, hy(t), F.main, opener ? 1.4 : 0.8);
      world.particles.burst('holy', t.x, hy(t), opener ? 10 : 3, { colors: ['#ffffff', F.main, '#ffe8a0'], r: opener ? 26 : 12 });
    }
    if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), opener ? 6 : 2 + Math.min(3, hs.length));
    sfx(world, 'hit_heavy', p.x, { pitch: 1.25 + Math.random() * 0.15, vol: hs.length ? 0.35 : 0.18 });
    if (opener) {
      p._orOpeners = (p._orOpeners || 0) + 1;
      endVeil(world, p);
      const tr = p.hero.trait;
      if (hs.length && tr && tr.refund > 0) p.skillCd = Math.max(0, (p.skillCd || 0) - tr.refund);
      world.fx.flashScreen('#fff6d8', 0.12, 0.18);
      if (hs.length) shout(p, 'opener', 0.6, 1.2);
    }
  } },

  oren_skill: { cast(world, p) {
    const b = S(p).skill, F = p.hero.fx;
    endVeil(world, p, true);
    world.particles.burst('holy', p.x, p.y - p.height * 0.5, 14, { colors: ['#fff6d8', '#e8dcff', F.main], r: 34 });
    world.particles.burst('smoke', p.x, p.y - 30, 5, { r: 26 });
    world.fx.ring(p.x, p.y, 10, 120, '#e8dcff', 0.3, 6);
    sfx(world, 'dash', p.x, { pitch: 1.2, vol: 0.55 });
    p.vanishT = b.dur; p.untargetable = true;
    speedBuff(p, b.speed || 0, b.dur);
    // everything that was after him loses him (monsters re-pick; enemy bots re-pick through alive())
    for (const e of world.enemies) if (e.target === p) { e.target = null; e.retarget = 0; }
    p._orVeils = (p._orVeils || 0) + 1;
    shout(p, 'veil', 0.7, 1.3, true);
    p._orVeil = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { after: 0 }, update(e, w, dt) {
      if (p._orVeil !== e) { e.t = e.life; return; }
      if (p.downed || p.dead || p.out) { endVeil(w, p, true); return; }
      e.x = p.x; e.y = p.y;
      p.vanishT = Math.max(0.0001, b.dur - e.t); p.untargetable = true;
      e.data.after -= dt;
      if (p.moving && e.data.after <= 0) { e.data.after = 0.12; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: '#d8ccff', dur: 0.28, alpha: 0.14 }); }
    }, top(e, ctx) {
      if (p._orVeil !== e) return;
      // soft shimmer: two faint rising rings + a few drifting motes
      const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const cy = p.y - p.height * 0.5;
      for (let i = 0; i < 2; i++) {
        const ph = e.t * 2.2 + i * 2.6, rr = 38 + 8 * Math.sin(ph * 1.6);
        ctx.strokeStyle = rgba(i ? '#e8dcff' : '#fff2c8', 0.16 * k); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(p.x + Math.sin(ph) * 3, cy, rr * 0.72, rr * 1.3, Math.sin(ph) * 0.15, 0, TAU); ctx.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const ph = e.t * 2.6 + i * 1.6, yy = cy + p.height * 0.5 - ((e.t * 55 + i * 27) % p.height);
        ctx.fillStyle = rgba(i % 2 ? '#e8dcff' : '#ffffff', 0.35 * k);
        starPath(ctx, p.x + Math.sin(ph) * 28, yy, 3.5, 0.3, 4, ph); ctx.fill();
      }
      ctx.restore();
    }, end(e, w) { if (p._orVeil === e) endVeil(w, p); } });
  } },

  oren_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    const until = world.time + b.dur, got = [];
    for (const a of alliesOf(world)) {
      if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      a._blessUntil = until; a._blessCrit = b.crit; a._blessCdmg = b.critDmg; a._blessBy = p;
      got.push(a);
      floatLabel(world, a, 'BLESSED', '#ffe08a');
      world.particles.burst('holy', a.x, a.y - (a.height || 100) * 0.6, 8, { colors: ['#ffffff', '#ffe08a', '#ffc8f0'], r: 22 });
    }
    p._orBlessN = got.length;
    world.fx.ring(p.x, p.y, 20, b.r, '#ffe08a', 0.4, 10);
    world.fx.flashScreen('#fff6d8', 0.16, 0.25);
    sfx(world, 'blessing', p.x, { vol: 0.6, pitch: 1.1 });
    shout(p, 'blessing', 0.9, 1.6, true);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.2, data: { got }, ground(e, ctx) {
      // small sun sigil at each blessed ally's feet (turns slowly, fades out at the end)
      for (const a of e.data.got) {
        if (gone(a) || !(a._blessUntil > world.time) || a._blessUntil !== until) continue;
        const left = a._blessUntil - world.time, k = Math.min(1, e.t * 4) * Math.min(1, left * 2), r = 36;
        ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, 0, 0, r * 2, '#ffc860', 0.5 * k);
        ctx.strokeStyle = rgba('#ffe8a0', 0.75 * k); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
        ctx.fillStyle = rgba('#fff2c8', 0.6 * k);
        starPath(ctx, 0, 0, r * 0.82, 0.42, 8, e.t * 0.8); ctx.fill();
        ctx.fillStyle = rgba('#ffffff', 0.7 * k); ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }, top(e, ctx) {
      for (const a of e.data.got) {
        if (gone(a) || !(a._blessUntil > world.time) || a._blessUntil !== until) continue;
        const ph = (e.t * 0.9 + (a.slot || 0) * 0.31) % 1, k = Math.sin(ph * Math.PI) * Math.min(1, (a._blessUntil - world.time) * 2);
        glow(ctx, a.x + Math.sin(e.t * 2 + (a.slot || 0)) * 14, a.y - 10 - ph * (a.height || 100) * 0.9, 9, '#ffe8a0', 0.6 * k);
      }
    }, lights(e, L) {
      for (const a of e.data.got) if (!gone(a) && a._blessUntil === until && a._blessUntil > world.time) L.add(a.x, a.y - 10, 90, { color: '#ffd27a', intensity: 0.25, glow: 0.15 });
    } });
  } },
};
