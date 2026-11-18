// V10 Corin (Acolyte, "Shell Pilgrim"; art = assets/src/acolytes_v1 design 02, installed by install_02.py): a wandering
// pilgrim priest with a seashell hat and a brass staff-mace. Fills two roster gaps: CLEANSE + crowd-control IMMUNITY
// (nobody else removes stuns / roots / slows) and COOLDOWN HASTE (nobody else speeds up the party's skills).
// Same contract as the other V10 kits ({ cast(world, player, aim) }), merged into ABILITIES in abilities.js; allies come
// from alliesOf (world.players + allies) and foes from hitCircle / hitArc, so Bot Battle's runAs and PvP v2 work.
//   corin_basic  Staff Knock        a brass staff-mace blow in front (hitArc arc / range, knockback).
//   corin_skill  Tide of the Shell  a glowing sea-glass wave rolls out from his shell (r): every ally inside (him too)
//                                   is CLEANSED (stun, freeze, root, slow, chill, burn) and IMMUNE to new stuns /
//                                   freezes / roots / slows / chills for `immune` s (combat.js applyStatus reads
//                                   _ccImmuneUntil), and heals `heal` x max HP; foes inside take dmg + a small push.
//   corin_ult    Wayfarer's Wind    a warm golden wind follows him for `dur` s: allies within r get +speed and their
//                                   cooldowns tick `haste` faster (player.js cdk reads _hasteUntil); everyone touched
//                                   at the cast also gets `energy` ult energy (not Corin himself).
//   Trait Pilgrim's Grace: every ally he frees from a crowd-control effect gives him `energyPer` ult energy.
import { spawnEffect } from './entity.js';
import { hitArc, hitCircle, heal } from './combat.js';
import { COMBAT } from '../data/config.js';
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
/** Crowd control on an actor right now? */
export function hasCC(a) {
  const s = a && a.status;
  return !!(s && (s.stun > 0 || s.freeze > 0 || (s.root || 0) > 0 || (s.slow && s.slow.t > 0 && s.slow.amt > 0) || s.chill > 0));
}
/** Remove every crowd-control effect (and burn). Returns true when something was removed. */
function cleanse(a) {
  const s = a.status;
  if (!s) return false;
  const had = hasCC(a) || (s.burn && s.burn.t > 0);
  s.stun = 0; s.freeze = 0; s.root = 0; s.chill = 0;
  if (s.slow) { s.slow.t = 0; s.slow.amt = 0; }
  if (s.burn) s.burn.t = 0;
  a.effects = {};   // the stacking effects (game/effects.js)
  return had;
}
/** Is this hero CC-immune from Tide of the Shell? */
export const ccImmune = (a) => !!(a && a.world && a._ccImmuneW === a.world && a._ccImmuneUntil > a.world.time);

export const ABILITIES_CORIN = {
  corin_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const j = p._coSide = p._coSide ? 0 : 1;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, F.alt, '#ffffff', { flip: j === 1, dur: 0.18, width: 0.3, edge: F.dark, sparks: false });
    for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.8);
    if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
    sfx(world, 'hit_heavy', p.x, { pitch: 1.3 + Math.random() * 0.15, vol: hs.length ? 0.32 : 0.16 });
  } },

  corin_skill: { cast(world, p) {
    const b = S(p).skill, F = p.hero.fx, tr = p.hero.trait;
    const until = world.time + b.immune;
    let freed = 0, touched = 0;
    for (const a of alliesOf(world)) {
      if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      touched++;
      if (cleanse(a) && a !== p) freed++;
      a._ccImmuneUntil = until; a._ccImmuneW = world;
      heal(world, a, a.maxHp * b.heal, p);
      floatLabel(world, a, 'CLEANSED', '#9ff0e8');
      world.particles.burst('holy', a.x, a.y - (a.height || 100) * 0.5, 6, { colors: ['#ffffff', '#9ff0e8', '#ffe8a0'], r: 18 });
    }
    if (freed && tr && tr.energyPer) p.energy = Math.min(COMBAT.ultMax, (p.energy || 0) + freed * tr.energyPer);
    p._coFreed = (p._coFreed || 0) + freed; p._coTides = (p._coTides || 0) + 1; p._coTouched = touched;
    const hs = hitCircle(world, p, p.x, p.y, b.r, b.dmg, { kind: 'phys', isSkill: true, knockback: b.knockback, color: F.main, from: { x: p.x, y: p.y } });
    for (const t of hs) impactFx(world, t.x, hy(t), '#9ff0e8', 0.7);
    world.fx.ring(p.x, p.y, 16, b.r, '#9ff0e8', 0.45, 10);
    world.fx.ring(p.x, p.y, 10, b.r * 0.7, '#fff2c8', 0.35, 6);
    world.fx.light(p.x, p.y - 30, b.r * 1.8, '#9ff0e8', 0.4, 0.5);
    sfx(world, 'blessing', p.x, { vol: 0.45, pitch: 1.5 });
    shout(p, 'tide', 0.6, 1.3);
    // the rolling wave: two soft sea-glass rings with foam sparkles and the shell's golden glow
    const T = 0.6;
    spawnEffect(world, { x: p.x, y: p.y, life: T, data: { x: p.x, y: p.y }, ground(e, ctx) {
      const u = e.t / T, k = 1 - u;
      ctx.save(); ctx.translate(e.data.x, e.data.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) {
        const rr = b.r * Math.min(1, u * 1.3 - i * 0.18);
        if (rr <= 0) continue;
        const g = ctx.createRadialGradient(0, 0, rr * 0.75, 0, 0, rr);
        g.addColorStop(0, rgba('#9ff0e8', 0)); g.addColorStop(0.8, rgba(i ? '#fff2c8' : '#9ff0e8', 0.35 * k)); g.addColorStop(1, rgba('#9ff0e8', 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.fill();
      }
      for (let i = 0; i < 14; i++) {
        const q = i * TAU / 14 + e.t, rr = b.r * Math.min(1, u * 1.3);
        ctx.fillStyle = rgba('#ffffff', 0.7 * k);
        starPath(ctx, Math.cos(q) * rr, Math.sin(q) * rr, 5, 0.3, 4, q); ctx.fill();
      }
      ctx.restore();
    }, top(e, ctx) {
      const k = 1 - e.t / T;
      glow(ctx, e.data.x, e.data.y - p.height * 1.02, 46, '#ffe8a0', 0.6 * k);   // the shell on his hat lights up
    } });
    // immunity shimmer on every touched hero while it lasts
    spawnEffect(world, { x: p.x, y: p.y, life: b.immune, data: { list: alliesOf(world).filter((a) => a._ccImmuneUntil === until) }, top(e, ctx) {
      for (const a of e.data.list) {
        if (gone(a) || a._ccImmuneUntil !== until) continue;
        const h = a.height || 100, k = Math.min(1, (until - world.time) * 2), ph = e.t * 3 + (a.slot || 0);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba('#9ff0e8', 0.45 * k); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(a.x, a.y - h * 0.5, h * 0.42, h * 0.62, 0, ph, ph + Math.PI * 1.3); ctx.stroke();
        ctx.restore();
      }
    } });
  } },

  corin_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    const until = world.time + b.dur;
    let n = 0;
    for (const a of alliesOf(world)) {
      if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      n++;
      if (a !== p && a.energy != null) a.energy = Math.min(COMBAT.ultMax, a.energy + b.energy);
      floatLabel(world, a, 'TAILWIND', '#ffe08a');
    }
    p._coWinds = (p._coWinds || 0) + 1; p._coWindN = n;
    world.fx.flashScreen('#fff6d8', 0.12, 0.22);
    sfx(world, 'dash', p.x, { pitch: 0.7, vol: 0.6 });
    shout(p, 'wind', 0.9, 1.6, true);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { streaks: [] }, update(e, w) {
      if (gone(p)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      // the aura follows him: allies near him keep the wind (re-applied every frame; it lingers 0.5 s after leaving)
      for (const a of alliesOf(w)) {
        if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
        a._hasteUntil = Math.min(until, w.time + TN('corin', 'ult', 'linger')); a._hasteW = w; a._haste = b.haste;
        const B = a.buffs && a.buffs.speed;
        if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.speed); B.t = Math.max(B.t, TN('corin', 'ult', 'linger')); }
      }
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3);
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#ffe8a0', 0.4 * k); ctx.lineWidth = 3; ctx.setLineDash([16, 14]); ctx.lineDashOffset = -e.t * 60;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }, top(e, ctx) {
      // swirling golden wind streaks + drifting feathers around every hasted ally
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const a of alliesOf(world)) {
        if (gone(a) || !(a._hasteUntil > world.time) || a._hasteW !== world) continue;
        const h = a.height || 100, ph = e.t * 4 + (a.slot || 0) * 1.3;
        for (let i = 0; i < 2; i++) {
          const q = ph + i * Math.PI, yy = a.y - h * (0.25 + 0.35 * i);
          ctx.strokeStyle = rgba(i ? '#fff2c8' : '#ffd27a', 0.55 * k); ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.ellipse(a.x, yy, h * 0.45, h * 0.13, 0, q, q + 1.6); ctx.stroke();
        }
        const fq = (e.t * 0.8 + (a.slot || 0) * 0.37) % 1;
        glow(ctx, a.x + Math.sin(e.t * 3 + (a.slot || 0)) * 22, a.y - h * (0.2 + fq * 0.9), 8, '#fff2c8', 0.7 * Math.sin(fq * Math.PI) * k);
      }
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 20, b.r, { color: F.main, intensity: 0.25, glow: 0.15 }); } });
  } },
};
