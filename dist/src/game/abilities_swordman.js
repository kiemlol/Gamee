// MAIN JOB #1 SWORDMAN (class swordman; art = assets/JOB/swordman 4B boy = base look, 6B girl = look 'f', installed by
// assets/src/swordsmen_v1/install_swordman.py; the look is chosen per profile, game/looks.js). A solid starter job:
// sword slashes, a self-sustain + speed glow and a leap slam. Same contract as the other kits ({ cast(world, player,
// aim) }), merged into ABILITIES in abilities.js; foes come from hitArc / hitCircle (Bot Battle runAs / PvP v2 safe).
//   swordman_basic  Sword Slash   alternating sword slashes in front (hitArc arc / range, knockback).
//   swordman_skill  Prism Spirit  his body glows in slowly shifting rainbow colours for `dur` s: every `tick` s he heals
//                                 healPct x max HP (dur / tick = 5 ticks: exactly 1 % per 2 s for 10 s) and has
//                                 +speed move speed for the whole time (p._prismUntil = the glow state).
//   swordman_ult    Leap Slam     leaps (`air` s, untouchable while airborne) to the aimed spot within `range` and slams
//                                 down: every foe within r takes base + perStr x STR damage (his current computed STR,
//                                 p.cs.str; flatPower: no ATK curve / DEF on top, crits still apply) and each foe hit rolls
//                                 stunChance for a `stun` s stun (ccResist shortens it). Dust ring + cracked ground.
//   Trait Sword Discipline: takes `cut` less damage from every hit (combat.js).
import { spawnEffect } from './entity.js';
import { hitArc, hitCircle, heal, applyStatus } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba, starPath } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const hy = (t) => t.y - (t.height || 80) * 0.5;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Leap Slam damage before crits: base + perStr x his current STR (user formula). */
export function slamDamage(p) {
  const u = S(p).ult;
  return u.base + u.perStr * ((p.cs && p.cs.str) || 0);
}
/** Rainbow glow (Prism Spirit) on right now? */
export const prismOn = (p, world) => !!(p && p._prismUntil > world.time && p._prismW === world);
const hsl = (h, s, l, a) => `hsla(${Math.round(h) % 360},${s}%,${l}%,${a})`;

export const ABILITIES_SWORDMAN = {
  swordman_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const j = p._swSide = p._swSide ? 0 : 1;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.95, arc, F.alt, '#ffffff', { flip: j === 1, dur: 0.16, width: 0.32, edge: F.dark, sparks: true });
    for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.8);
    if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
    sfx(world, 'slash', p.x, { pitch: 1.05 + Math.random() * 0.15, vol: hs.length ? 0.45 : 0.25 });
    // trait twin_strike (user 2026-10-25: a weapon in each hand = every basic attack hits twice - Taishi Ci, Dian Wei): the second
    // weapon follows `gap` s later with a mirrored slash, the same damage
    const T = p.hero.trait;
    if (T && T.id === 'twin_strike' && (T.hits || 2) > 1) spawnEffect(world, { x: p.x, y: p.y, life: T.gap || 0.12, end(e, w) {
      if (gone(p)) return;
      const h2 = hitArc(w, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback * 0.5, kind: 'phys', color: F.alt });
      slashFx(w, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.95, arc, F.main, '#ffffff', { flip: j !== 1, dur: 0.16, width: 0.32, edge: F.dark, sparks: true });
      for (const t of h2) impactFx(w, t.x, hy(t), F.alt, 0.8);
      p._twinHits = (p._twinHits || 0) + h2.length;
      sfx(w, 'slash', p.x, { pitch: 1.2 + Math.random() * 0.15, vol: h2.length ? 0.4 : 0.2 });
    } });
  } },

  swordman_skill: { cast(world, p) {
    const b = S(p).skill;
    const until = world.time + b.dur;
    p._prismUntil = until; p._prismW = world; p._prismTicks = 0; p._prismHealed = 0;
    if (p._prism && !p._prism.dead) p._prism.t = p._prism.life;
    floatLabel(world, p, 'PRISM SPIRIT', '#c8f0ff');
    world.particles.burst('spark', p.x, p.y - p.height * 0.5, 14, { colors: ['#ff8a8a', '#ffe08a', '#9af09a', '#8ad0ff', '#d0a0ff'], speed: 1.1 });
    sfx(world, 'blessing', p.x, { vol: 0.45, pitch: 1.3 });
    shout(p, 'prism', 0.6, 1.3);
    p._prism = spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.05, topLayer: true, data: { next: b.tick }, update(e, w) {
      if (gone(p) || p._prism !== e) { if (p._prism === e) p._prismUntil = 0; e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      const B = p.buffs && p.buffs.speed;
      if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.speed); B.t = Math.max(B.t, Math.min(0.25, until - w.time)); }
      while (e.t >= e.data.next - 1e-6 && p._prismTicks < Math.round(b.dur / b.tick)) {
        e.data.next += b.tick; p._prismTicks++;
        p._prismHealed += heal(w, p, p.maxHp * b.healPct, p);
      }
    }, render(e, ctx) {
      // soft rainbow aura behind him: two hue-shifting glows + a thin colour ring at his feet
      if (p._prism !== e) return;
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3), hue = e.t * 70;
      const h = p.height * (p.scaleK || 1), by = p.y - (p.hopOffset ? p.hopOffset() : 0);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, by - h * 0.5, h * 0.75, hsl(hue, 90, 65, 1), 0.3 * k);
      glow(ctx, p.x, by - h * 0.62, h * 0.45, hsl(hue + 120, 90, 70, 1), 0.25 * k);
      ctx.restore();
    }, top(e, ctx) {
      if (p._prism !== e) return;
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3), hue = e.t * 70;
      const h = p.height * (p.scaleK || 1), by = p.y - (p.hopOffset ? p.hopOffset() : 0);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {   // rainbow outline rings drifting up his body
        const q = (e.t * 0.6 + i / 3) % 1, yy = by - h * q;
        ctx.strokeStyle = hsl(hue + i * 120, 95, 70, 0.55 * k * Math.sin(q * Math.PI));
        ctx.beginPath(); ctx.ellipse(p.x, yy, h * 0.36, h * 0.1, 0, 0, TAU); ctx.stroke();
      }
      for (let i = 0; i < 4; i++) {   // a few coloured sparkles
        const q = (e.t * 0.9 + i * 0.25) % 1, sx = p.x + Math.sin(e.t * 2 + i * 1.7) * h * 0.4, sy = by - h * (0.15 + q * 0.9);
        ctx.fillStyle = hsl(hue + i * 90, 95, 75, 0.85 * k * Math.sin(q * Math.PI));
        starPath(ctx, sx, sy, 4, 0.35, 4, e.t * 3 + i); ctx.fill();
      }
      ctx.restore();
    }, lights(e, L) { if (p._prism === e) L.add(p.x, p.y - 40, 140, { color: hsl(e.t * 70, 90, 70, 1), intensity: 0.25, glow: 0.15 }); },
    end(e) { if (p._prism === e) p._prismUntil = Math.min(p._prismUntil, world.time); } });
  } },

  swordman_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    const ax = aim && aim.x != null ? aim.x : p.x + Math.cos(aim.angle || 0) * b.range, ay = aim && aim.y != null ? aim.y : p.y + Math.sin(aim.angle || 0) * b.range;
    const dx = ax - p.x, dy = ay - p.y, d = Math.min(b.range, Math.hypot(dx, dy)), ang = Math.atan2(dy, dx);
    const sx = p.x, sy = p.y;
    let tx = p.x + Math.cos(ang) * d, ty = p.y + Math.sin(ang) * d;
    if (world.arena && world.arena.bounds) { const B = world.arena.bounds; tx = Math.max(B.x + 40, Math.min(B.x + B.w - 40, tx)); ty = Math.max(B.y + 30, Math.min(B.y + B.h - 30, ty)); }
    p.casting = Math.max(p.casting || 0, b.air + TN('swordman', 'ult', 'castPad'));
    if (p.act) p.act.on = false;
    p.poseF = 2; p.poseT = b.air; p.hopT = b.air; p.hopDur = b.air; p.hopH = 150;
    p.invuln = Math.max(p.invuln || 0, b.air);
    if (Math.abs(dx) > 4) p.facing = dx > 0 ? 1 : -1;
    world.particles.burst('dust', p.x, p.y, 10, { r: 26 });
    sfx(world, 'dash', p.x, { pitch: 0.7, vol: 0.6 });
    shout(p, 'leap', 0.9, 1.4, true);
    p._swLeaps = (p._swLeaps || 0) + 1;
    const dmg = slamDamage(p);
    spawnEffect(world, { x: tx, y: ty, life: b.air + 0.6, data: { landed: false, hit: [], stunned: 0 }, update(e, w) {
      if (!e.data.landed) {
        if (gone(p)) { e.t = e.life; return; }
        const u = Math.min(1, e.t / b.air);
        p.x = sx + (tx - sx) * u; p.y = sy + (ty - sy) * u; p.vx = 0; p.vy = 0;
        if (u >= 1) {
          e.data.landed = true;
          p.poseF = 3; p.poseT = 0.3;
          const hs = hitCircle(w, p, tx, ty, b.r, dmg, { kind: 'phys', isUlt: true, flatPower: true, knockback: b.knockback, heavy: true, color: F.main, from: { x: tx, y: ty } });
          for (const t of hs) {
            if (rng.chance(b.stunChance)) { applyStatus(t, { stun: b.stun }); e.data.stunned++; floatLabel(w, t, 'STUN', '#ffe08a'); }
            impactFx(w, t.x, hy(t), F.main, 1.1);
          }
          e.data.hit = hs;
          p._swSlam = { hit: hs.length, stunned: e.data.stunned, dmg };
          w.fx.ring(tx, ty, 20, b.r, F.main, 0.5, 12);
          w.fx.ring(tx, ty, 10, b.r * 0.6, '#ffffff', 0.35, 6);
          w.fx.decal(tx, ty, b.r * 0.55, 'rgba(40,30,20,0.38)', 3);
          w.fx.light(tx, ty - 30, b.r * 2, F.main, 0.5, 0.5);
          w.particles.burst('debris', tx, ty, 16, { r: 50 });
          w.particles.burst('dust', tx, ty, 18, { r: b.r * 0.6 });
          w.shake(10, 0.28); w.hitstop(0.06);
          sfx(w, 'hit_heavy', tx, { pitch: 0.7, vol: 0.8 });
        }
      }
    }, ground(e, ctx) {
      if (e.data.landed) return;
      // landing marker: a shrinking ring where he will come down
      const u = Math.min(1, e.t / b.air);
      ctx.save(); ctx.translate(tx, ty); ctx.scale(1, SQ);
      ctx.strokeStyle = rgba(F.main, 0.5 + 0.3 * u); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, b.r * (1.15 - 0.15 * u), 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba(F.main, 0.1 + 0.15 * u); ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.restore();
    } });
  } },
};
