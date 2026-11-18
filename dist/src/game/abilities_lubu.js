// LU BU (user 2026-10-21, docs/lubu/v5 Take A): class Spearman, "Peerless Warlord". Same contract as
// abilities_story_heroes.js ({ cast(world, player, aim) } on the strike frame), merged into ABILITIES in abilities.js.
// Numbers: HEROES.lubu.stats + .trait (data/heroes.js, skill-upgrade scaled via S(p)) and the kit tunables
// TN('lubu', slot, key) (data/kit_tuning/group_k.js). Foes = hitArc / hitCircle / targetsFor (monsters, or the other
// team's heroes in Bot Battle / PvP), so runAs and the deterministic PvP arena work for both sides (gameplay randomness
// only through Math.random / rng inside update; render-only randomness never touches the simulation).
//   lubu_basic  Sky Halberd Sweep  a crescent sweep in front (hitArc arc / range): dmg + knockback. Mounted (Red Hare):
//                                  a wide fiery sweep (ult.sweepArc / ult.sweepRange).
//   lubu_skill  Sky-Splitting      he HURLS his halberd at the aim point (<= reach): it flies flightT s and plunges into
//               Halberd            the ground -> SHOCKWAVE (r): dmg + DIZZY stun `stun` s (bosses: bossStun; enemy heroes
//                                  in PvP: stun x pvpStunMul). The halberd stays stickT s, then flies back to his hand
//                                  (returnT s; foes on its way back take returnDmg once).
//   lubu_ult    Red Hare           summons and RIDES his legendary red steed (props/lubu_horse_N; the same ride frame as Ma
//                                  Chao: p._mcRide / p.rideLift in player.js) for `dur` s: horse AND rider glow with a
//                                  fiery red aura (p._rideGlow.cols), +speed move speed, immune to slows, every hit he
//                                  deals x dmgMul (KIT_HOOKS.outgoing) and heals him `steal` of the damage (LIFESTEAL,
//                                  KIT_HOOKS.onHit), wide mounted sweeps, trample (trampleR, each foe once per trampleCd).
//                                  Then he dismounts in a burst of red flame (no extra damage).
//   Trait Peerless Dread (KIT_HOOKS.tick, player.js): the first time he stands in a room with foes, the field turns DARK
//   for trait.dur s (a dark wash on the ground + drifting black spirits; cosmetic, readable). Every foe on the field (and
//   every foe that appears while it lasts) is TERRIFIED `fear` s once (flee, no attacks - enemy.js _terrorUntil; bosses
//   only stagger bossStagger s, ccResist applies; enemy heroes in PvP: fear x pvpFearMul, they cannot attack but keep
//   moving) and gets DARKNESS: darkDps damage per second for darkDur s (DoT, scales with his power; bosses x bossDotMul,
//   enemy heroes x pvpDotMul). One darkness per side at a time (a second Lu Bu refreshes it).
// Look (user rule): the glowing Mary / Emma / Rurik recipe - additive layered glows, white-hot cores, crimson / gold rims,
// embers and sparkles, clear telegraphs, modest footprint; nothing baked into the pose art.
import { spawnEffect } from './entity.js';
import { hitArc, hitCircle, dealDamage, heal, applyStatus, targetsFor, KIT_HOOKS } from './combat.js';
import { easeOutCubic } from '../core/math.js';
import { glow, rgba, drawSprite, drawShadow, starPath } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel, handPos } from './abilities_fx.js';
import { terrify } from './abilities_v10.js';
import { TN } from './kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const WHITE = '#ffffff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
const chestY = (p) => p.y - p.height * 0.42;
const HORSE = (i) => `props/lubu_horse_${((i % 4) + 4) % 4}`;
const HALBERD = 'props/lubu_halberd';
const isHero = (t) => t && t.kind === 'player';
/** Is Lu Bu riding the Red Hare right now? */
export const lubuRiding = (p) => !!(p && p._lbRide && p._mcRide === p._lbRide && !p._lbRide.dead && p._lbRide.data && !p._lbRide.data.over);
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important);
}
function twinkle(ctx, x, y, s, color, a, rot = 0) {
  if (a <= 0.01) return;
  glow(ctx, x, y, s * 2.4, color, 0.6 * a);
  ctx.fillStyle = rgba(WHITE, 0.95 * a); starPath(ctx, x, y, s, 0.22, 4, rot); ctx.fill();
}
/** Speed buff on the hero's buffs.speed slot (same rule as abilities.js buff()). */
function buffSpeed(p, v, t) {
  const B = p.buffs && p.buffs.speed;
  if (!B) return;
  B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t);
}

// ================================================================================================== basic: Sky Halberd
function basic(world, p, aim) {
  const b = S(p).basic, u = S(p).ult, F = p.hero.fx, k = p.stats.arc || 1, a = aim.angle, ride = lubuRiding(p);
  const arc = (ride ? u.sweepArc : b.arc) * DEG * k, range = (ride ? u.sweepRange : b.range) * k;
  const j = p._lbSide = p._lbSide ? 0 : 1;
  const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback * (ride ? TN('lubu', 'basic', 'rideKbMul') : 1), kind: 'phys', color: F.main });
  const cy = chestY(p) - (p.rideLift || 0) * 0.6;
  slashFx(world, p.x, cy, a, range, arc, F.main, F.core, { flip: j === 1, dur: ride ? 0.26 : 0.2, width: ride ? 0.42 : 0.32, edge: F.alt, solid: ride ? 'rgba(120,10,6,0.42)' : 'rgba(90,14,8,0.32)' });
  if (ride) {
    world.fx.ring(p.x, p.y, 20, range * 0.9, F.main, 0.2, 4);
    for (let i = 0; i < 6; i++) world.particles.emit('fire', p.x + Math.cos(a + (i - 2.5) * arc / 6) * range * 0.7, p.y + Math.sin(a + (i - 2.5) * arc / 6) * range * 0.5 - 20, { n: 1 });
  }
  if (hs.length) {
    world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(4, hs.length));
    for (const t of hs) impactFx(world, t.x, hy(t), F.main, ride ? 1.05 : 0.85);
  }
  sfx(world, 'slash', p.x, { pitch: (ride ? 0.72 : 0.86) + Math.random() * 0.1, vol: 0.62 });
}

// ================================================================================================== skill
/** The thrown halberd drawn as a glowing comet: trail of crimson light + the prop rotated along its path. */
function drawHalberd(ctx, x, y, rot, h, F, a, trail) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (trail) {
    const [tx, ty] = trail, g = ctx.createLinearGradient(tx, ty, x, y);
    g.addColorStop(0, rgba(F.main, 0)); g.addColorStop(1, rgba(F.main, 0.55 * a));
    ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = 22;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = rgba(WHITE, 0.6 * a); ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(tx + (x - tx) * 0.5, ty + (y - ty) * 0.5); ctx.lineTo(x, y); ctx.stroke();
  }
  glow(ctx, x, y, h * 0.55, F.main, 0.55 * a);
  ctx.restore();
  drawSprite(ctx, HALBERD, x, y, { h, rot, ax: 0.5, ay: 0.5, alpha: a });
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  drawSprite(ctx, HALBERD, x, y, { h, rot, ax: 0.5, ay: 0.5, alpha: 0.35 * a, tint: F.alt, tintAlpha: 1 });
  ctx.restore();
}

/** Ground cracks + shock rings of the impact (ground layer). */
function drawImpactGround(ctx, x, y, r, F, k, seed) {
  const A = Math.max(0, 1 - k);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 4, x, y, r);
  g.addColorStop(0, rgba(F.core, 0.35 * A)); g.addColorStop(0.35, rgba(F.main, 0.3 * A)); g.addColorStop(1, rgba(F.main, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.62, 0, 0, TAU); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {   // glowing fissures
    const a0 = seed + i * (TAU / 9), len = r * (0.55 + 0.35 * ((i * 7) % 5) / 4);
    ctx.strokeStyle = rgba(F.alt, 0.85 * A); ctx.lineWidth = 4 * A + 1;
    ctx.beginPath(); ctx.moveTo(x, y);
    const mx = x + Math.cos(a0 + 0.2) * len * 0.5, my = y + Math.sin(a0 + 0.2) * len * 0.5 * 0.62;
    ctx.lineTo(mx, my); ctx.lineTo(x + Math.cos(a0) * len, y + Math.sin(a0) * len * 0.62); ctx.stroke();
  }
  ctx.restore();
}

function skill(world, p, aim) {
  const b = S(p).skill, F = p.hero.fx, h = p.height || 120;
  let dx = aim.x - p.x, dy = aim.y - p.y; const L = Math.hypot(dx, dy) || 1;
  const d = Math.min(b.reach, Math.max(TN('lubu', 'skill', 'minReach'), L));
  const tx = p.x + (dx / L) * d, ty = p.y + (dy / L) * d;
  if (Math.abs(dx) > 4) p.facing = dx > 0 ? 1 : -1;
  p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.32);
  p.casting = Math.max(p.casting || 0, TN('lubu', 'skill', 'castLock'));
  shout(p, 'hurl', 0.6, 1.4);
  const m0 = handPos(p, Math.atan2(dy, dx)), x0 = m0.x, y0 = m0.y - m0.z - 30;
  const flightT = TN('lubu', 'skill', 'flightT'), stickT = TN('lubu', 'skill', 'stickT'), returnT = TN('lubu', 'skill', 'returnT');
  const arcH = TN('lubu', 'skill', 'arcH'), HH = TN('lubu', 'skill', 'propH');
  sfx(world, 'dash', p.x, { pitch: 0.65, vol: 0.6 }); sfx(world, 'slash', p.x, { pitch: 0.6, vol: 0.5 });
  world.fx.light(x0, y0, 220, F.main, 0.3, 0.9);
  const seed = (p.x * 0.013 + p.y * 0.007) % TAU;
  const back = new Set();
  return spawnEffect(world, { x: tx, y: ty, life: flightT + stickT + returnT + 0.5, sortBias: 4,
    data: { hit: false, x: x0, y: y0, rot: 0, px: x0, py: y0, phase: 0, hs: [] },
    update(e, w) {
      const D = e.data, t = e.t;
      D.px = D.x; D.py = D.y;
      if (t < flightT) {   // flight: an arc from the hand to the target, turning tip-down
        const u = t / flightT, uu = easeOutCubic(u) * 0.35 + u * 0.65;
        D.x = x0 + (tx - x0) * uu; D.y = y0 + (ty - 34 - y0) * uu - Math.sin(u * Math.PI) * arcH + 34 * uu * 0;
        D.rot = Math.atan2(D.y - D.py, D.x - D.px) + Math.PI / 2;
        if (Math.random() < 0.8) w.particles.emit('ember', D.x, D.y, { n: 1 });
      } else if (!D.hit) {   // IMPACT: shockwave + dizzy
        D.hit = true; D.phase = 1; D.x = tx; D.y = ty - HH * 0.32; D.rot = Math.PI;
        const hs = hitCircle(w, p, tx, ty, b.r, b.dmg, { knockback: TN('lubu', 'skill', 'knockback'), isSkill: true, kind: 'phys', color: F.main, heavy: true, flash: 0.12 });
        for (const f of hs) {
          const st = f.boss ? b.bossStun : isHero(f) ? b.stun * TN('lubu', 'skill', 'pvpStunMul') : b.stun;
          applyStatus(f, { stun: st });
          if (f.status && f.status.stun > 0 && typeof f.interrupt === 'function' && !isHero(f)) f.interrupt(w);
          impactFx(w, f.x, hy(f), F.main, 1.1);
          floatLabel(w, f, 'DIZZY', '#ffd84a');
        }
        D.hs = hs;
        w.fx.ring(tx, ty, 16, b.r * 1.12, F.core, 0.45, 12);
        w.fx.ring(tx, ty, 10, b.r, F.main, 0.4, 8);
        w.fx.ring(tx, ty, 6, b.r * 0.7, F.alt, 0.32, 6);
        w.fx.light(tx, ty - 30, b.r * 3, F.main, 0.6, 1.2);
        w.fx.flashScreen('#ffb070', 0.12, 0.16);
        w.particles.burst('spark', tx, ty - 20, 22, { colors: [WHITE, F.core, F.main], speed: 2.2 });
        w.particles.burst('debris', tx, ty, 14, { r: 30 });
        w.particles.burst('dust', tx, ty, 12, { r: 60 });
        w.particles.burst('fire', tx, ty - 10, 10, { r: 40 });
        w.shake(10, 0.35); w.hitstop(0.05);
        w.camera.kick(0, 1, 6);
        sfx(w, 'explosion', tx, { pitch: 0.8, vol: 0.7, duck: 0.6 }); sfx(w, 'hit_heavy', tx, { pitch: 0.65, vol: 0.6 });
      } else if (t < flightT + stickT) {
        D.phase = 1;
      } else if (t < flightT + stickT + returnT) {   // fly back to his hand, spinning
        D.phase = 2;
        const u = (t - flightT - stickT) / returnT, uu = easeOutCubic(u);
        const hp = gone(p) ? { x: x0, y: y0 } : { x: p.x + (p.facing || 1) * 30, y: chestY(p) - (p.rideLift || 0) };
        D.x = tx + (hp.x - tx) * uu; D.y = (ty - HH * 0.32) + (hp.y - ty + HH * 0.32) * uu - Math.sin(u * Math.PI) * arcH * 0.5;
        D.rot = Math.PI + u * TAU * 2;
        const rd = TN('lubu', 'skill', 'returnDmg');
        if (rd > 0) {
          const hs = hitCircle(w, p, D.x, D.y + 40, TN('lubu', 'skill', 'returnR'), rd, { exclude: back, isSkill: true, kind: 'phys', color: F.main, flash: 0.06 });
          for (const f of hs) { back.add(f); impactFx(w, f.x, hy(f), F.alt, 0.7); }
        }
        if (Math.random() < 0.7) w.particles.emit('ember', D.x, D.y, { n: 1 });
      } else if (D.phase !== 3) {
        D.phase = 3;   // caught
        if (!gone(p)) { w.fx.light(p.x, chestY(p), 160, F.main, 0.25, 0.8); w.particles.burst('spark', p.x + (p.facing || 1) * 24, chestY(p), 8, { colors: [WHITE, F.main] }); sfx(w, 'shield', p.x, { pitch: 1.4, vol: 0.35 }); }
      }
    },
    ground(e, ctx) {
      const D = e.data, t = e.t;
      if (t < flightT) {   // telegraph: a pulsing crimson target ring where it will land
        const u = t / flightT;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(F.main, 0.5 + 0.4 * u); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(tx, ty, b.r, b.r * 0.62, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = rgba(F.main, 0.12 + 0.18 * u);
        ctx.beginPath(); ctx.ellipse(tx, ty, b.r * u, b.r * 0.62 * u, 0, 0, TAU); ctx.fill();
        ctx.restore();
      } else if (D.hit) drawImpactGround(ctx, tx, ty, b.r * 1.05, F, (t - flightT) / (stickT + 0.35), seed);
    },
    render(e, ctx) {
      const D = e.data, t = e.t;
      if (D.phase === 3) return;
      const a = D.phase === 2 ? 1 : 1;
      if (D.phase === 1) drawShadow(ctx, tx, ty + 2, 20, 6, 0.4);
      drawHalberd(ctx, D.x, D.y, D.rot, HH, F, a, D.phase !== 1 ? [D.px - (D.x - D.px) * 4, D.py - (D.y - D.py) * 4] : null);
      if (D.phase === 1 && t - flightT < 0.6) {   // white-hot flash at the impact
        const k = (t - flightT) / 0.6;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, tx, ty - 20, 110 * (1 - k * 0.4), F.main, 0.55 * (1 - k));
        glow(ctx, tx, ty - 20, 45, F.core, 0.6 * (1 - k));
        ctx.fillStyle = rgba(WHITE, 0.75 * (1 - k)); starPath(ctx, tx, ty - 20, 55 * (0.5 + k), 0.08, 4, k); ctx.fill();
        ctx.restore();
      }
    },
    top(e, ctx) {   // the shock wave (expanding rings above everything) + dizzy stars over the stunned
      const D = e.data, t = e.t - flightT;
      if (!D.hit) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      if (t < 0.55) {
        const k = t / 0.55, A = 1 - k;
        for (let i = 0; i < 3; i++) {
          const r = b.r * (0.25 + k * 0.95 + i * 0.1);
          ctx.strokeStyle = rgba(i === 0 ? WHITE : i === 1 ? F.core : F.main, 0.8 * A); ctx.lineWidth = (12 - i * 3) * A + 2;
          ctx.beginPath(); ctx.ellipse(tx, ty, r, r * 0.62, 0, 0, TAU); ctx.stroke();
        }
      }
      const T = e.t;
      for (const f of D.hs) {
        if (gone(f) || !(f.status && f.status.stun > 0)) continue;
        const top = f.y - (f.height || 80) * (f.scaleK || 1) - 14;
        for (let i = 0; i < 3; i++) { const aa = T * 5 + (i * TAU) / 3; twinkle(ctx, f.x + Math.cos(aa) * 22, top + Math.sin(aa) * 7, 6, '#ffd84a', 0.9, aa); }
      }
      ctx.restore();
    },
    lights(e, Lg) { const D = e.data; if (D.phase !== 3) Lg.add(D.x, D.y, 160, { color: F.main, intensity: 0.7, glow: 0.45 }); },
  });
}

// ================================================================================================== ult: Red Hare
const FIRE = ['#ff2a10', '#ff6a1a', '#ffb43a', '#ff3a20'];
function rideCols(t) {   // flowing fiery aura colours for the horse + Lu Bu (player.js reads p._rideGlow.cols)
  const i = Math.floor(t * 2.2) % FIRE.length;
  return [FIRE[i], FIRE[(i + 2) % FIRE.length]];
}
/** The Red Hare: the sprite with a pulsing red glow copy, flame licks along its back and embers from the hooves. */
function drawRedHare(ctx, x, y, hh, flip, fr, k, t, F) {
  const s = flip ? -1 : 1, pulse = 0.7 + 0.3 * Math.sin(t * 8);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y - hh * 0.45, hh * 1.0, '#ff3a10', 0.4 * k * pulse);
  glow(ctx, x + s * hh * 0.25, y - hh * 0.7, hh * 0.45, '#ffb43a', 0.35 * k);
  ctx.restore();
  drawSprite(ctx, HORSE(fr), x, y, { h: hh, flip, alpha: k });
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  drawSprite(ctx, HORSE(fr), x, y, { h: hh, flip, alpha: 0.13 * k * pulse, tint: '#ff4a1a', tintAlpha: 1 });
  // flame licks over the mane / tail (procedural, render-only)
  for (let j = 0; j < 7; j++) {
    const ph = (t * 1.8 + j * 0.37) % 1, fx = x + s * hh * (0.45 - j * 0.16), fy = y - hh * (0.62 + 0.12 * Math.sin(j * 1.7)) - ph * hh * 0.35;
    const r = hh * 0.07 * (1 - ph);
    ctx.fillStyle = rgba(j % 2 ? '#ffb43a' : '#ff4a1a', 0.7 * k * (1 - ph));
    ctx.beginPath(); ctx.ellipse(fx, fy, r, r * 1.6, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function ult(world, p) {
  const b = S(p).ult, F = p.hero.fx, h = p.height || 120;
  if (lubuRiding(p)) return null;
  p.casting = Math.max(p.casting || 0, TN('lubu', 'ult', 'castLock'));
  p.poseF = 2; p.poseT = 0.3;
  shout(p, 'redhare', 1, 1.8, true);
  world.fx.flashScreen('#ff7a40', 0.2, 0.28);
  world.fx.ring(p.x, p.y, 20, 260, F.main, 0.5, 10);
  world.fx.ring(p.x, p.y, 10, 190, F.alt, 0.42, 8);
  world.fx.light(p.x, p.y - 50, 460, F.main, 0.55, 1.1);
  world.particles.burst('fire', p.x, p.y - h * 0.3, 22, { r: 60 });
  world.particles.burst('spark', p.x, p.y - h * 0.5, 16, { colors: [WHITE, F.core, F.main], speed: 1.8 });
  world.particles.burst('dust', p.x, p.y, 12, { r: 40 });
  world.shake(7, 0.3);
  sfx(world, 'portal', p.x, { pitch: 0.9, vol: 0.5 }); sfx(world, 'boss_roar', p.x, { pitch: 1.8, vol: 0.45 }); sfx(world, 'fire', p.x, { pitch: 0.8, vol: 0.5 });
  floatLabel(world, p, 'RED HARE!', F.main);
  buffSpeed(p, b.speed, b.dur);
  p.rideLift = b.lift;
  if (p._mcMass == null) p._mcMass = p.mass;
  p.mass = Math.max(p.mass || 1, TN('lubu', 'ult', 'rideMass'));
  const hit = new Map();
  let ride = null;
  const cleanup = () => {
    p.rideLift = 0; p._rideGlow = null; p.onUltRepress = null; if (p._mcRide === ride) p._mcRide = null; if (p._lbRide === ride) p._lbRide = null;
    if (p._mcMass != null) { p.mass = p._mcMass; p._mcMass = null; }
    if (p.buffs && p.buffs.speed && Math.abs(p.buffs.speed.v - b.speed) < 1e-6) p.buffs.speed.t = 0;
  };
  const dismount = (w) => {   // the horse rears and vanishes in red flame
    const x0 = p.x, y0 = p.y, flip = p.facing < 0, hh = b.horseH, s = flip ? -1 : 1;
    w.particles.burst('fire', x0, y0 - 40, 18, { r: 60 }); w.particles.burst('smoke', x0, y0 - 20, 8, { r: 40 });
    w.fx.ring(x0, y0, 20, 180, F.main, 0.4, 8); w.fx.light(x0, y0 - 50, 300, F.main, 0.4, 0.9);
    sfx(w, 'fire', x0, { pitch: 1.1, vol: 0.45 }); sfx(w, 'boss_roar', x0, { pitch: 2.2, vol: 0.25 });
    spawnEffect(w, { x: x0, y: y0, life: 0.7, sortBias: -3, render(e, ctx) {
      const k = e.t / 0.7, a = 1 - k, rear = Math.sin(Math.min(1, k * 2.5) * Math.PI * 0.5) * 0.45;
      ctx.save(); ctx.translate(x0 - s * 40, y0 - k * 30); ctx.rotate(-s * rear);
      drawRedHare(ctx, s * (40 + b.horseX), 0, hh, flip, 2, a, e.t * 3, F);
      ctx.restore();
    } });
  };
  ride = spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.5, sortBias: -3, data: { t: 0, over: false, gal: 0, tramples: 0 }, update(e, w, dt) {
    const d = e.data;
    if (d.over) return;
    if (gone(p)) { d.over = true; cleanup(); e.t = e.life; return; }
    e.x = p.x; e.y = p.y; d.t += dt;
    if (d.t >= b.dur) { d.over = true; cleanup(); dismount(w); shout(p, 'dismount', 0.5, 1.3); e.t = e.life; return; }
    p.rideLift = b.lift;
    p._rideGlow = { t: d.t, k: Math.min(1, d.t * 5), cols: rideCols(d.t), tintA: TN('lubu', 'ult', 'riderTint'), addA: TN('lubu', 'ult', 'riderGlow') };
    if (p.status) { p.status.slow.t = 0; p.status.slow.amt = 0; p.status.chill = 0; }
    if (p.buffs && p.buffs.speed && p.buffs.speed.t < 0.1) buffSpeed(p, b.speed, b.dur - d.t);
    d.gal += Math.hypot(p.vx, p.vy) * dt;
    if (p.moving) {
      const now = w.time, mv = Math.hypot(p.vx, p.vy) || 1, fx = p.vx / mv, fy = p.vy / mv;
      const hs = hitCircle(w, p, p.x + fx * 16, p.y + fy * 10, b.trampleR, b.trampleDmg,
        { filter: (t) => !(hit.get(t) > now - b.trampleCd), isUlt: true, kind: 'phys', color: F.main, flash: 0.06 });
      for (const t of hs) {
        hit.set(t, now); d.tramples++;
        const side = (t.x - p.x) * -fy + (t.y - p.y) * fx >= 0 ? 1 : -1;
        if (!t.dead && typeof t.applyKnockback === 'function') t.applyKnockback(-fy * side * 0.85 + fx * 0.45, fx * side * 0.85 + fy * 0.45, TN('lubu', 'ult', 'trampleKnock'));
        impactFx(w, t.x, hy(t), F.main, 0.9); w.particles.burst('fire', t.x, t.y - 20, 3, { r: 14 });
      }
      if (hs.length) { w.hitstop(0.012); w.shake(3, 0.08); sfx(w, 'hit_heavy', p.x, { pitch: 1.3, vol: 0.35 }); }
      if (Math.random() < dt * 24) w.particles.emit('fire', p.x - (p.facing || 1) * 34, p.y - 8, { n: 1, size: 0.8 });
      if (Math.random() < dt * 14) w.particles.emit('ember', p.x + (Math.random() - 0.5) * 80, p.y - 10, { n: 1 });
    }
    if (Math.random() < dt * 8) w.particles.emit('ember', p.x + (Math.random() - 0.5) * 90, p.y - 40 - Math.random() * 70, { n: 1 });
  }, ground(e, ctx) {
    if (e.data.over || gone(p)) return;
    const k = Math.min(1, e.data.t * 4), pu = 0.75 + 0.25 * Math.sin(e.data.t * 8);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 130);
    g.addColorStop(0, rgba('#ffb43a', 0.4 * k * pu)); g.addColorStop(0.55, rgba('#ff3a10', 0.22 * k * pu)); g.addColorStop(1, rgba('#ff3a10', 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, 130, 46, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }, render(e, ctx) {
    const d = e.data;
    if (d.over || gone(p)) return;
    const flip = p.facing < 0, hh = b.horseH, k = Math.min(1, d.t * 5);
    const bob = p.moving ? Math.abs(Math.sin(d.gal * 0.035)) * 4 : Math.sin(d.t * 3) * 1.2;
    const x = p.x + (flip ? -1 : 1) * b.horseX, y = p.y + 4;
    drawShadow(ctx, x, y, 70, 18, 0.35);
    const fr = p.moving ? Math.floor(d.gal / 38) : 1;
    drawRedHare(ctx, x, y - bob, hh, flip, fr, k, d.t, F);
  }, top(e, ctx) {   // heat shimmer + rising flame tongues around horse and rider (above the rider sprite)
    const d = e.data;
    if (d.over || gone(p)) return;
    const k = Math.min(1, d.t * 4), T = d.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 8; j++) {   // small flame tongues rising around the outline (never over the rider's face)
      const ph = (T * 1.4 + j * 0.173) % 1, side = j % 2 ? 1 : -1, x = p.x + side * (78 + (j % 3) * 8), y = p.y - 10 - ph * 110;
      const r = 6 * (1 - ph) + 1.5;
      ctx.fillStyle = rgba(j % 3 ? '#ff5a1a' : '#ffd36b', 0.5 * k * (1 - ph));
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.7, r * 1.6, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }, lights(e, Lg) {
    if (e.data.over || gone(p)) return;
    Lg.add(p.x, p.y - 60, 320, { color: '#ff5a2a', intensity: 0.8, glow: 0.45 });
  } });
  p._mcRide = ride; p._lbRide = ride;
  return ride;
}

// Red Hare: mounted damage bonus + lifesteal on every hit (not DoTs)
KIT_HOOKS.outgoing.lubu = (world, p, t, dmg, opts) => (lubuRiding(p) && !opts.isDot ? dmg * (S(p).ult.dmgMul || 1) : dmg);
KIT_HOOKS.onHit.lubu = (world, p, t, dmg, opts) => {
  if (!lubuRiding(p) || opts.isDot || !(dmg > 0)) return;
  const got = heal(world, p, dmg * (S(p).ult.steal || 0), p);
  if (got > 0 && Math.random() < 0.5) world.particles.emit('heal', p.x + (Math.random() - 0.5) * 40, p.y - 60, { n: 1, colors: ['#ff6a4a', '#ffd0a0'] });
};

// ================================================================================================== trait: Peerless Dread
/** Darkness registry per side: world._lbDark[side] = the running darkness effect. */
const sideOf = (p) => (p._side === 'red' || p.team === 'red' ? 'red' : 'blue');
function afflict(world, D, f, T, p) {
  if (!live(f) || f.invulnerable) return;   // still emerging (spawn) / untouchable: afflicted once it can be hit
  const fearDur = isHero(f) ? T.fear * TN('lubu', 'trait', 'pvpFearMul') : T.fear;
  if (!D.feared.has(f)) {
    D.feared.add(f);
    if (fearDur > 0) terrify(world, f, { terror: fearDur, bossStagger: T.bossStagger }, p);   // ccResist applies (terrify)
  }
  const mul = f.boss ? TN('lubu', 'trait', 'bossDotMul') : isHero(f) ? TN('lubu', 'trait', 'pvpDotMul') : 1;
  D.dot.set(f, { until: world.time + T.darkDur, mul, acc: 0 });
  f._lbDarkUntil = world.time + T.darkDur;
}
function startDarkness(world, p) {
  const T = p.hero.trait, F = p.hero.fx, side = sideOf(p);
  const reg = world._lbDark || (world._lbDark = {});
  const cur = reg[side];
  if (cur && !cur.dead && cur.data.left > 0) { cur.data.left = Math.max(cur.data.left, T.dur); cur.data.src = p; return cur; }
  shout(p, 'dread', 1, 1.8, true);
  floatLabel(world, p, 'PEERLESS DREAD', '#c04aff');
  sfx(world, 'curse', p.x, { pitch: 0.7, vol: 0.55 }); sfx(world, 'boss_roar', p.x, { pitch: 0.7, vol: 0.3 });
  world.fx.flashScreen('#120818', 0.5, 0.45);
  world.particles.burst('shadow', p.x, p.y - 40, 14, { r: 60 });
  const tick = TN('lubu', 'trait', 'dotTick'), fade = TN('lubu', 'trait', 'fade');
  const wisps = [];
  for (let i = 0; i < Math.round(TN('lubu', 'trait', 'wisps')); i++) wisps.push({ u: (i * 0.618) % 1, v: (i * 0.371 + 0.13) % 1, s: 0.7 + ((i * 7) % 5) * 0.12, ph: i * 1.7 });
  const D = { left: T.dur, src: p, feared: new Set(), dot: new Map(), k: 0, tickT: 0, wisps };
  const eff = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: D, update(e, w, dt) {
    const src = D.src;
    D.left -= dt; D.tickT += dt;
    D.k = Math.max(0, Math.min(1, Math.min((T.dur - D.left + 0.0001) / 0.6, (D.left + fade) / fade)));
    if (D.left > 0 && src && !src.dead) {   // every foe on the field (now or arriving) is afflicted once
      for (const f of targetsFor(w, src.team)) if (live(f) && !D.feared.has(f)) afflict(w, D, f, src.hero.trait, src);
    }
    if (D.tickT >= tick) {   // DARKNESS DoT
      D.tickT -= tick;
      for (const [f, o] of D.dot) {
        if (!live(f) || o.until <= w.time) { D.dot.delete(f); continue; }
        o.acc += T.darkDps * tick * o.mul;
        const dmg = Math.floor(o.acc);
        if (dmg > 0) {
          o.acc -= dmg;
          dealDamage(w, f, dmg, { source: src, kind: 'magic', dmgType: 'magic', crit: false, isDot: true, color: '#b07aff', noFx: true, silent: true, flash: 0.04 });
        }
        if (Math.random() < 0.6) w.particles.emit('shadow', f.x + (Math.random() - 0.5) * 30, hy(f), { n: 1, size: 0.6 });
      }
    }
    if (D.left <= -fade && !D.dot.size) { e.t = e.life; e.dead = true; if (reg[side] === e) reg[side] = null; }
  }, ground(e, ctx, w) {   // the dark wash on the field (under the actors, so heroes and foes stay readable)
    if (D.k <= 0.01) return;
    const R = w.camera.viewRect(80), A = TN('lubu', 'trait', 'washAlpha') * D.k;
    ctx.fillStyle = rgba('#0a0412', A); ctx.fillRect(R.x, R.y, R.w, R.h);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const cx = R.x + R.w / 2, cy = R.y + R.h / 2, g = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(R.w, R.h) * 0.6);
    g.addColorStop(0, rgba('#3a0a4a', 0)); g.addColorStop(1, rgba('#4a0a2a', 0.18 * D.k));
    ctx.fillStyle = g; ctx.fillRect(R.x, R.y, R.w, R.h);
    ctx.restore();
  }, render(e, ctx, w) {   // drifting black spirits (topLayer, translucent) + edge darkness + marks on afflicted foes
    if (D.k <= 0.01 && !D.dot.size) return;
    const R = w.camera.viewRect(40), T2 = w.time, K = D.k;
    if (K > 0.01) {
      ctx.save();
      // edge vignette (keeps the middle of the screen clear)
      const cx = R.x + R.w / 2, cy = R.y + R.h / 2, g = ctx.createRadialGradient(cx, cy, Math.min(R.w, R.h) * 0.35, cx, cy, Math.max(R.w, R.h) * 0.62);
      g.addColorStop(0, 'rgba(8,2,14,0)'); g.addColorStop(1, rgba('#08020e', 0.62 * K));
      ctx.fillStyle = g; ctx.fillRect(R.x, R.y, R.w, R.h);
      for (const s of D.wisps) {
        const x = R.x + ((s.u + T2 * 0.03 * s.s) % 1) * R.w, y = R.y + R.h * (0.15 + 0.7 * s.v) + Math.sin(T2 * 1.3 + s.ph) * 26;
        const r = 20 * s.s, a = 0.62 * K * (0.6 + 0.4 * Math.sin(T2 * 2 + s.ph));
        // a little ghost: dark body, wavy tail, two red eyes
        ctx.fillStyle = rgba('#120618', a);
        ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.lineTo(x + r, y + r * 0.9);
        for (let q = 0; q < 4; q++) ctx.lineTo(x + r - (q + 0.5) * (r / 2), y + r * (q % 2 ? 0.9 : 0.5) + Math.sin(T2 * 6 + q + s.ph) * 2);
        ctx.lineTo(x - r, y + r * 0.6); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, x, y, r * 1.9, '#6a1a8a', 0.25 * a);
        ctx.fillStyle = rgba('#ff3a4a', 0.9 * a);
        ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.1, r * 0.13, 0, TAU); ctx.arc(x + r * 0.3, y - r * 0.1, r * 0.13, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    // DARKNESS marks: a small swirl of black wisps with a violet core over each afflicted foe
    ctx.save();
    for (const [f, o] of D.dot) {
      if (!live(f) || o.until <= T2) continue;
      const top = f.y - (f.height || 80) * (f.scaleK || 1) - 8, a = Math.min(1, (o.until - T2) * 2);
      for (let i = 0; i < 3; i++) {
        const aa = T2 * 3 + (i * TAU) / 3, x = f.x + Math.cos(aa) * 20, y = top + Math.sin(aa) * 6;
        ctx.fillStyle = rgba('#1a0824', 0.8 * a); ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba('#b07aff', 0.8 * a); ctx.beginPath(); ctx.arc(x, y, 2.2, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  } });
  reg[side] = eff;
  return eff;
}
/** Called every frame for every Lu Bu (player.js -> KIT_HOOKS.tick): start the darkness once per room with foes. */
KIT_HOOKS.tick = KIT_HOOKS.tick || {};
KIT_HOOKS.tick.lubu = (world, p) => {
  if (p._lbDarkW === world || gone(p) || !world || !p.hero.trait) return;
  const foes = targetsFor(world, p.team);
  if (!foes || !foes.some(live)) return;
  p._lbDarkW = world;
  startDarkness(world, p);
};
export { startDarkness };

export const ABILITIES_LUBU = {
  lubu_basic: { cast: basic },
  lubu_skill: { cast: skill },
  lubu_ult: { cast: ult },
};
