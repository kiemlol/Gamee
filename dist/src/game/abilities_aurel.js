// V10 Aurel (Acolyte, "Golden Halo"; art = assets/src/acolytes_v1 design 03, installed by install_03.py): an offensive
// CRIT priest with a thin gold halo, a book and a golden flail. Same contract as abilities_oren.js ({ cast(world,
// player, aim) } on the strike frame), merged into ABILITIES in abilities.js. Numbers live in HEROES.aurel.stats.
// Foes come from hitArc / hitCircle, allies from alliesOf, so Bot Battle's runAs and the deterministic PvP arena work.
//   aurel_basic  Flail Strike    a flail blow in front (hitArc arc / range, knockback), golden spark.
//   aurel_skill  Binding Flail   throws the glowing golden flail ball to the aimed spot (max `range`, flies `flight` s);
//                                where it lands every foe inside r takes dmg (+gleamDmg per Gleam stack, all stacks
//                                spent) and is ROOTED `root` s (applyStatus root: cannot move; ccResist shortens it),
//                                golden light bands wrap the rooted foes while it lasts.
//   aurel_ult    Halo Mercy      heals him and every ally within r by EXACTLY floor(INT / 2) HP (his current computed INT,
//                                p.cs.int: base + AP + gear) - one pulse at once, then the same pulse every `pulseEvery` s:
//                                `pulses` pulses in all (6 = an instant one + one per second for 5 s).
//   Trait Bright Fortune: +crit chance; each crit (basic / ult, not the skill itself) adds a Gleam stack (max maxGleam,
//   one per 0.25 s); Binding Flail spends them for bonus damage (combat.js brightFortune).
import { spawnEffect } from './entity.js';
import { hitArc, hitCircle, heal } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel, handPos } from './abilities_fx.js';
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
/** Halo Mercy heal per pulse: floor(INT / 2) of his CURRENT computed INT (user formula, never scaled). */
export function mercyHeal(p) { return Math.floor(((p && p.cs && p.cs.int) || 0) / 2); }

/** Golden flail ball (sprite-free): metal ball with knobs + glow. */
function drawBall(ctx, x, y, r, t, a = 1) {
  ctx.save(); ctx.globalAlpha *= a;
  glow(ctx, x, y, r * 4, '#ffd24a', 0.55);
  ctx.fillStyle = '#e8b030'; ctx.strokeStyle = '#6a4210'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff2b0';
  for (let i = 0; i < 6; i++) { const q = t * 9 + i * TAU / 6; ctx.beginPath(); ctx.arc(x + Math.cos(q) * r * 0.62, y + Math.sin(q) * r * 0.62, r * 0.2, 0, TAU); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.28, 0, TAU); ctx.fill();
  ctx.restore();
}

export const ABILITIES_AUREL = {
  aurel_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const j = p._auSide = p._auSide ? 0 : 1;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, F.main, '#ffffff', { flip: j === 1, dur: 0.18, width: 0.3, edge: F.dark, sparks: false });
    for (const t of hs) { impactFx(world, t.x, hy(t), F.main, 0.8); world.particles.burst('spark', t.x, hy(t), 3, { colors: ['#fff2b0', F.main], speed: 0.7 }); }
    if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
    sfx(world, 'hit_heavy', p.x, { pitch: 1.45 + Math.random() * 0.15, vol: hs.length ? 0.32 : 0.16 });
  } },

  aurel_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle;
    const dx = (aim.x != null ? aim.x : p.x + Math.cos(a) * b.range) - p.x, dy = (aim.y != null ? aim.y : p.y + Math.sin(a) * b.range) - p.y;
    const d = Math.min(b.range, Math.hypot(dx, dy) || b.range), ang = Math.atan2(dy, dx);
    const tx = p.x + Math.cos(ang) * d, ty = p.y + Math.sin(ang) * d;
    const m = handPos(p, ang), sx = m.x, sy = m.y - m.z;
    const tr = p.hero.trait, stacks = Math.min((tr && tr.maxGleam) || 3, p._gleam || 0);
    p._gleam = 0;
    const dmg = b.dmg * (1 + stacks * ((tr && tr.gleamDmg) || 0));
    sfx(world, 'dash', p.x, { pitch: 1.4, vol: 0.45 });
    shout(p, 'bind', 0.6, 1.3);
    p._auBinds = (p._auBinds || 0) + 1;
    const T = b.flight;
    spawnEffect(world, { x: sx, y: sy, life: T + b.root + 0.4, topLayer: true, data: { landed: false, hit: [], stacks }, update(e, w) {
      if (!e.data.landed && e.t >= T) {
        e.data.landed = true;
        const hs = hitCircle(w, p, tx, ty, b.r, dmg, { kind: 'phys', isSkill: true, root: b.root, knockback: TN('aurel', 'skill', 'knockback'), color: F.main, from: { x: tx, y: ty } });
        e.data.hit = hs;
        e.data.pin = hs.map((f) => [f.x, f.y]);
        w.fx.ring(tx, ty, 12, b.r, '#ffe08a', 0.45, 10);
        w.fx.ring(tx, ty, 6, b.r * 0.7, '#fff6d8', 0.3, 6);
        w.fx.light(tx, ty - 30, b.r * 2, '#ffd24a', 0.5, 0.6);
        w.particles.burst('holy', tx, ty - 20, 16, { colors: ['#ffffff', '#ffe08a', '#ffd24a'], r: b.r * 0.5 });
        w.particles.burst('dust', tx, ty, 8, { r: 40 });
        w.shake(4, 0.14);
        sfx(w, 'hit_heavy', tx, { pitch: 0.9, vol: 0.55 });
        if (hs.length) floatLabel(w, hs[0], 'BOUND!', '#ffe08a');
        if (stacks && hs.length) w.fx.sticker(tx, ty - 120, `GLEAM x${stacks}`, '#ffe08a');
      } else if (e.data.landed) {
        // bound in place: crowd shoves / knockback cannot drag a rooted foe out of the bands
        e.data.hit.forEach((f, i) => { if (!f.dead && f.status && f.status.root > 0) { f.x = e.data.pin[i][0]; f.y = e.data.pin[i][1]; } });
      }
    }, render(e, ctx) {
      const t = e.t;
      if (t < T) {   // flying ball: arc with a short golden chain trail
        const u = t / T, z = 4 * 110 * u * (1 - u);
        const x = sx + (tx - sx) * u, y = sy + (ty - 30 - sy) * u - z;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 1; i <= 5; i++) {
          const v = Math.max(0, u - i * 0.04), zz = 4 * 110 * v * (1 - v);
          glow(ctx, sx + (tx - sx) * v, sy + (ty - 30 - sy) * v - zz, 9 - i, '#ffe08a', 0.5 - i * 0.07);
        }
        ctx.restore();
        drawBall(ctx, x, y, 11, t);
        return;
      }
      // landed: golden light bands around every rooted foe while the root lasts
      const k = Math.min(1, (t - T) * 6);
      if (t - T < 0.5) drawBall(ctx, tx, ty - 12, 11, t, 1 - (t - T) * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const f of e.data.hit) {
        if (f.dead || !(f.status && f.status.root > 0)) continue;
        const h = f.height || 80, rr = (f.r || 22) + 12, fade = Math.min(1, f.status.root * 3) * k;
        for (let i = 0; i < 3; i++) {
          const yy = f.y - h * (0.2 + i * 0.25), ph = t * 3 + i * 1.7;
          ctx.strokeStyle = rgba(i === 1 ? '#fff6d8' : '#ffd24a', 0.75 * fade); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(f.x, yy, rr, rr * 0.32, Math.sin(ph) * 0.12, 0, TAU); ctx.stroke();
        }
        glow(ctx, f.x, f.y - h * 0.45, rr * 1.6, '#ffd24a', 0.25 * fade);
        for (let i = 0; i < 2; i++) { ctx.fillStyle = rgba('#ffffff', 0.8 * fade); starPath(ctx, f.x + Math.cos(t * 4 + i * 3) * rr, f.y - h * 0.45 + Math.sin(t * 4 + i * 3) * rr * 0.3, 4, 0.3, 4, t * 3); ctx.fill(); }
      }
      ctx.restore();
    } });
  } },

  aurel_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    shout(p, 'mercy', 0.9, 1.6, true);
    world.fx.flashScreen('#fff6d8', 0.14, 0.22);
    sfx(world, 'blessing', p.x, { vol: 0.6, pitch: 1.2 });
    p._auMercy = { pulses: 0, healed: 0 };
    const pulse = (w) => {
      const amt = mercyHeal(p), log = p._auMercy;
      log.pulses++; log.last = amt;
      for (const a of alliesOf(w)) {
        if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
        log.healed += heal(w, a, amt, p);
        w.particles.burst('holy', a.x, a.y - (a.height || 100) * 0.55, 5, { colors: ['#ffffff', '#ffe08a'], r: 16 });
      }
      w.fx.ring(p.x, p.y, 20, b.r, '#ffe08a', 0.35, 7);
    };
    pulse(world);
    spawnEffect(world, { x: p.x, y: p.y, life: b.pulseEvery * (b.pulses - 1) + 0.3, data: { n: 1 }, update(e, w) {
      if (gone(p)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      while (e.data.n < b.pulses && e.t >= e.data.n * b.pulseEvery) { e.data.n++; pulse(w); }
    }, ground(e, ctx) {
      // soft halo ring on the ground around him (heal area)
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 4);
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, b.r * 0.2, 0, 0, b.r);
      g.addColorStop(0, rgba('#fff2c8', 0.18 * k)); g.addColorStop(0.85, rgba('#ffd24a', 0.12 * k)); g.addColorStop(1, rgba('#ffd24a', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#ffe8a0', 0.6 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      ctx.restore();
    }, top(e, ctx) {
      // thin gold halo ring above his head, brightening on each pulse
      const ph = (e.t / b.pulseEvery) % 1, k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 4);
      const hy0 = p.y - p.height * 1.08;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, hy0, 40 + (1 - ph) * 30, '#ffe08a', (0.25 + (1 - ph) * 0.4) * k);
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 20, b.r * 1.3, { color: F.main, intensity: 0.35, glow: 0.2 }); } });
  } },
};
