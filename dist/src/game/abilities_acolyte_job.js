// MAIN JOB #4 ACOLYTE (class acolyte, support): two heroes with a shared basic + skill and different ults, both shown
// as "ACOLYTE" (titles Grace / Ward; art = assets/JOB/acolyte 1 / 15, installed by acolytes_v1/install_acolyte_job.py).
//   <id>_basic  Mace Tap      a mace / bell blow in front (hitArc arc / range, knockback).
//   <id>_skill  Mend          heals ONE ally: the aimed ally (within aimR of the aim point, in range), else the most
//                             hurt ally in range, else himself / herself. Heal = healBase + perInt x INT (the caster's
//                             current computed INT, p.cs.int). Soft green-gold glow on the target.
//   acograce_ult Blessed March  every ally within r (him included) for `dur` s: +speed move speed, +aspd attack speed
//                             (buffs.speed / buffs.aspd) and +patk PHYSICAL damage (combat.js reads _marchUntil /
//                             _marchAtk on physical hits only), plus a heal of floor(INT x healPerInt).
//   acoward_ult  Holy Ward     every ally within r (her included): CLEANSED of every bad status (stun, freeze, root,
//                             chill, slow, burn, Ayame / Alex poison, Zhang Fei-style weaken, blind) and +def DEF and
//                             M.DEF for `dur` s (the same DEF hook as Nils's campfire: _cfUntil / _cfAmt), plus a heal of
//                             floor(INT x healPerInt).
import { spawnEffect } from './entity.js';
import { hitArc, heal } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel } from './abilities_fx.js';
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
function buff(a, key, v, t) {
  const B = a.buffs && a.buffs[key];
  if (!B) return;
  B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t);
}
const int = (p) => (p && p.cs && p.cs.int) || 0;
/** Mend heal amount: base + perInt x INT. */
export function mendHeal(p) { const b = S(p).skill; return b.healBase + b.perInt * int(p); }
/** Ult heal amount: floor(INT x healPerInt). */
export function ultHeal(p) { return Math.floor(int(p) * S(p).ult.healPerInt); }
/** Does this actor carry any bad status? */
export function hasBad(a, w) {
  const s = a && a.status, t = w ? w.time : 0;
  if (!s) return false;
  return s.stun > 0 || s.freeze > 0 || (s.root || 0) > 0 || s.chill > 0 || (s.slow && s.slow.t > 0 && s.slow.amt > 0) || (s.burn && s.burn.t > 0)
    || !!(a._ayPoison && a._ayPoison.t > 0) || !!(a._v8poison && a._v8poison.t > 0) || !!(a._poison && a._poison.t > 0)
    || a._weakUntil > t || a._blindUntil > t || (a.effects && Object.values(a.effects).some((f) => f.t > 0));
}
/** Remove every bad status (incl. poison / weaken / blind). Returns true when something was removed. */
export function cleanseAll(a, w) {
  const had = hasBad(a, w), s = a.status;
  if (s) { s.stun = 0; s.freeze = 0; s.root = 0; s.chill = 0; if (s.slow) { s.slow.t = 0; s.slow.amt = 0; } if (s.burn) s.burn.t = 0; }
  a.effects = {};   // the stacking effects (game/effects.js)
  for (const k of ['_ayPoison', '_v8poison', '_poison']) if (a[k]) { a[k].t = 0; a[k].stacks = 0; }
  a._weakUntil = 0; a._blindUntil = 0;
  return had;
}
/** Mend target: the ally nearest the aim point (within aimR) when aimed at one, else the most hurt ally in range, else p. */
export function mendTarget(world, p, aim) {
  const b = S(p).skill, L = alliesOf(world).filter((a) => a.kind === 'player' && !gone(a) && Math.hypot(a.x - p.x, a.y - p.y) <= b.range);
  if (aim && aim.ally && (aim.ally === p || L.includes(aim.ally))) return aim.ally;   // chosen with the ally reticle (game/ally_target.js)
  if (aim && aim.x != null) {
    let best = null, bd = b.aimR * b.aimR;
    for (const a of L) { if (a === p) continue; const d = (a.x - aim.x) ** 2 + (a.y - aim.y) ** 2; if (d < bd) { bd = d; best = a; } }
    if (best && best.hp < best.maxHp) return best;
  }
  let best = null, bf = 0.999;
  for (const a of L) { const f = a.hp / Math.max(1, a.maxHp); if (f < bf) { bf = f; best = a; } }
  return best || p;
}
function holyGlow(world, a, col, dur = 0.9) {
  spawnEffect(world, { x: a.x, y: a.y, life: dur, topLayer: true, top(e, ctx) {
    if (gone(a)) return;
    const k = 1 - e.t / dur, h = a.height || 100;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, a.x, a.y - h * 0.5, h * 0.8, col, 0.45 * k);
    for (let i = 0; i < 4; i++) {
      const q = (e.t / dur + i / 4) % 1;
      ctx.fillStyle = rgba(i % 2 ? '#ffffff' : '#c8f0a0', 0.8 * k * Math.sin(q * Math.PI));
      starPath(ctx, a.x + Math.sin(i * 1.9 + e.t * 3) * h * 0.35, a.y - h * q, 4, 0.35, 4, e.t * 3 + i); ctx.fill();
    }
    ctx.restore();
  } });
}

const kit = (id) => ({
  [`${id}_basic`]: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1, arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const j = p._acSide = p._acSide ? 0 : 1;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, F.alt, '#ffffff', { flip: j === 1, dur: 0.18, width: 0.3, edge: F.dark, sparks: false });
    for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.7);
    if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
    sfx(world, 'hit_heavy', p.x, { pitch: 1.4 + Math.random() * 0.15, vol: hs.length ? 0.3 : 0.15 });
  } },
  [`${id}_skill`]: { cast(world, p, aim) {
    const t = mendTarget(world, p, aim), amt = t === p ? Math.floor(mendHeal(p) * S(p).skill.selfMul) : mendHeal(p);   // on yourself: x selfMul (the 4 s cooldown made self-Mend spam degenerate)
    const got = heal(world, t, amt, p);
    p._acMend = { target: t, amt, got }; p._acMends = (p._acMends || 0) + 1;
    holyGlow(world, t, '#b8f07a');
    world.fx.ring(t.x, t.y, 8, 70, '#d8f0a0', 0.35, 5);
    floatLabel(world, t, 'MEND', '#c8f0a0');
    sfx(world, 'heal', t.x, { vol: 0.45, pitch: 1.2 });
    shout(p, 'mend', 0.5, 1.2);
    return p._acMend;
  } },
});

export const ABILITIES_ACOLYTE_JOB = Object.assign({}, kit('acograce'), kit('acoward'), {
  acograce_ult: { cast(world, p) {
    const b = S(p).ult, until = world.time + b.dur, hv = ultHeal(p), got = [];
    for (const a of new Set(alliesOf(world))) {
      if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      buff(a, 'speed', b.speed, b.dur); buff(a, 'aspd', b.aspd, b.dur);
      a._marchUntil = until; a._marchAtk = b.patk; a._marchW = world;
      heal(world, a, hv, p); got.push(a);
      floatLabel(world, a, 'BLESSED MARCH', '#ffe08a');
    }
    p._acUlt = { got, heal: hv };
    world.fx.ring(p.x, p.y, 20, b.r * 0.6, '#ffe08a', 0.4, 10);
    world.fx.flashScreen('#fff6d8', 0.12, 0.22);
    sfx(world, 'blessing', p.x, { vol: 0.6, pitch: 1.15 });
    shout(p, 'ult', 0.9, 1.6, true);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { got }, ground(e, ctx) {
      // golden marching ring under each blessed ally
      for (const a of e.data.got) {
        if (gone(a) || !(a._marchUntil > world.time)) continue;
        const k = Math.min(1, e.t * 4) * Math.min(1, (a._marchUntil - world.time) * 2);
        ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, 0, 0, 56, '#ffd27a', 0.35 * k);
        ctx.strokeStyle = rgba('#ffe8a0', 0.7 * k); ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -e.t * 40;
        ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }
    }, top(e, ctx) {
      for (const a of e.data.got) {
        if (gone(a) || !(a._marchUntil > world.time)) continue;
        const q = (e.t * 0.8 + (a.slot || 0) * 0.3) % 1, h = a.height || 100;
        glow(ctx, a.x + Math.sin(e.t * 2 + (a.slot || 0)) * 16, a.y - h * q, 10, '#ffe08a', 0.6 * Math.sin(q * Math.PI));
      }
    } });
  } },
  acoward_ult: { cast(world, p) {
    const b = S(p).ult, until = world.time + b.dur, hv = ultHeal(p), got = [];
    let freed = 0;
    for (const a of new Set(alliesOf(world))) {
      if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      if (cleanseAll(a, world)) freed++;
      a._cfAmt = Math.max(a._cfUntil > world.time ? a._cfAmt || 0 : 0, b.def); a._cfUntil = Math.max(a._cfUntil || 0, until);   // (shares Nils's campfire DEF hook)
      a._wardUntil = until;
      heal(world, a, hv, p); got.push(a);
      floatLabel(world, a, 'HOLY WARD', '#c8e8ff');
    }
    p._acUlt = { got, heal: hv, freed };
    world.fx.ring(p.x, p.y, 20, b.r * 0.6, '#c8e8ff', 0.4, 10);
    world.fx.flashScreen('#eef6ff', 0.12, 0.22);
    sfx(world, 'holy', p.x, { vol: 0.6, pitch: 1.2 });
    shout(p, 'ult', 0.9, 1.6, true);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { got }, top(e, ctx) {
      // a soft silver-blue shield shell on every warded ally
      for (const a of e.data.got) {
        if (gone(a) || !(a._wardUntil > world.time)) continue;
        const k = Math.min(1, e.t * 4) * Math.min(1, (a._wardUntil - world.time) * 2), h = a.height || 100, ph = e.t * 2 + (a.slot || 0);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba('#c8e8ff', 0.4 * k); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(a.x, a.y - h * 0.5, h * 0.45, h * 0.62, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.5 * k);
        ctx.beginPath(); ctx.ellipse(a.x, a.y - h * 0.5, h * 0.45, h * 0.62, 0, ph, ph + 0.9); ctx.stroke();
        ctx.restore();
      }
    } });
  } },
});
