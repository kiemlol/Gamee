// V10 orb-mage elves Invo + Zenvoker (art: assets/src/zenvoker_v10 install_ready, installed by assets/src/invo_zen_v10).
// Same contract as abilities_elves.js ({ cast(world, player, aim) } on the strike frame), merged into ABILITIES in
// abilities.js. Numbers live in HEROES.invo / HEROES.zenvoker .stats (data/heroes.js); damage goes through combat.js
// (M.ATK / level / gear / skStats upgrades). Written from the party's point of view (hitCircle / world.enemies through
// targetsFor), so Bot Battle's runAs makes it work for red-team heroes too.
// Invo (Mage, "Moonlit Chorister", art = Zenvoker outfit z10 Stained-Glass Chorister):
//   invo_basic  Crescent Bolt     a small purple / pink / white crescent-moon light bolt (MoonBolt projectile) -> dmg.
//   invo_skill  Moonlit Crescent  a crescent-moon light wave travels FORWARD (len px at `speed` px/s, `width` wide);
//                                 every foe it reaches takes dmg (isSkill) once, is STUNNED `stun` s (applyStatus: ccResist
//                                 shortens it) and is pushed BACKWARD SLOWLY along the wave direction for that time
//                                 (`push` px over the full stun; a shorter stun = a shorter push). Pushed foes carry
//                                 t._moonPushUntil (the meteor combo reads it).
//   invo_ult    Falling Star      a meteor falls from the sky onto the aim point (`fall` s): impact hitCircle r, dmg (isUlt)
//                                 + burn; then it ROLLS rollLen px in the cast direction over rollDur s: every foe it rolls
//                                 over (hitR) takes rollDmg + burn (once per hitCd s while touching). Every meteor contact
//                                 sets the burn timer to burnDur again (refresh from the LATEST hit, never stacks): foes
//                                 being pushed by the crescent ride along under the rolling meteor -> hit again, burn
//                                 refreshed ("COMBO"). Scorch trail on the ground.
//   Trait Moonlit Hymn (combat.js hymnMul): his hits deal +trait.buff damage to foes that are stunned or burning.
// Zenvoker (Mage, "Starveil Archmage", art = orbmage o01 Starveil Prince + 9 costumes):
//   zenvoker_basic  Tri-Orb Bolt    a small orb bolt, colour cycling red -> blue -> purple; every trait.every-th one (the
//                                   purple) bursts for trait.splash x dmg in trait.splashR around the foe it hits.
//   zenvoker_skill  Starfall Beam   a beam of fire and light from the sky into a circle (r) at the aim point - anywhere
//                                   on the VISIBLE SCREEN (aim clamped to the camera view, no short reach); after `delay` s
//                                   it hits everything inside (dmg, isSkill), nothing outside.
//   zenvoker_ult    Glacial Sanctum glowing ice covers a circle (r) at the aim point for `dur` s: ice spikes burst up
//                                   (spikeDmg once), every foe INSIDE is slowed `slow` (re-applied every step with a tiny
//                                   duration, so it ends as soon as the foe leaves) and takes fieldDps every `tick` s while
//                                   it stays inside.
import { spawnEffect } from './entity.js';
import { hitCircle, applyStatus, dealDamage, areaFoe } from './combat.js';
import { rng, easeOutCubic } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { TN } from './kit_tune.js';
import { targetsFor } from './combat.js';

const TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function clampReach(p, aim, reach) {
  let ax = aim.x, ay = aim.y;
  const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy);
  if (d > reach) { ax = p.x + dx / d * reach; ay = p.y + dy / d * reach; }
  return [ax, ay];
}
/** Foes of p (enemies, or the other team in Bot Battle). */
const foesOf = (w, p) => targetsFor(w, p.team || 'player');

// ================================================================== Invo
/** Crescent Bolt: a small glowing crescent moon (purple rim, pink glow, white core). */
class MoonBolt extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp, a = Math.atan2(this.vy, this.vx), T = this.age * 10 + this.seed;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(F.alt, 0.35 * k); ctx.beginPath(); ctx.arc(tx, ty, 7 * k + 1.5, 0, TAU); ctx.fill(); });
    glow(ctx, x, y, 52, F.main, 0.6);
    glow(ctx, x, y, 22, F.core, 0.5);
    ctx.translate(x, y); ctx.rotate(a);
    crescent(ctx, 0, 0, 15, F, 1, Math.sin(T) * 0.08);
    ctx.restore();
  }
}
/** Crescent shape facing +x at (x, y), radius r. */
function crescent(ctx, x, y, r, F, a, wob = 0, flatY = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, flatY); ctx.rotate(wob);
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI * 0.62, Math.PI * 0.62, false);
  ctx.arc(-r * 0.55, 0, r * 0.95, Math.PI * 0.5, -Math.PI * 0.5, true);
  ctx.closePath();
  ctx.fillStyle = rgba(F.main, 0.85 * a); ctx.fill();
  ctx.strokeStyle = rgba(F.core, 0.95 * a); ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.stroke();
  ctx.restore();
}

/** Mark a foe as pushed by the crescent: stunned + sliding backward along (dx, dy) until w.time + dur. */
function moonPush(w, t, dx, dy, v, dur) {
  t._moonPush = { dx, dy, v, until: w.time + dur };
  t._moonPushUntil = w.time + dur;
}

export const ABILITIES_INVO_ZEN = {
  invo_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1, fan = (n - 1) * TN('invo', 'basic', 'fanDeg') * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
      const pr = new MoonBolt({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
        kind: 'holy', life: b.range / b.speed, radius: TN('invo', 'basic', 'projR'), glow: 100, color: F.main, homing: b.homing || 0, homingRange: b.range,
        onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, F.main, 0.75); w.particles.burst('spark', q.x, q.y - q.z, 5, { colors: ['#ffffff', F.main, F.alt], speed: 0.9 }); } });
      pr.fxp = F;
      world.add(pr);
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.6);
    sfx(world, 'holy', p.x, { vol: 0.3, pitch: 1.8 + Math.random() * 0.15 });
  } },

  invo_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, h = p.height || 108;
    const ang = aim.angle, ca = Math.cos(ang), sa = Math.sin(ang), x0 = p.x + ca * TN('invo', 'skill', 'spawnFwd'), y0 = p.y + sa * TN('invo', 'skill', 'spawnFwd');
    const travel = b.len / b.speed, pushV = b.push / Math.max(0.1, b.stun);
    p.casting = Math.max(p.casting || 0, TN('invo', 'skill', 'castLock'));
    p.poseF = 3; p.poseT = 0.45;
    shout(p, 'crescent', 0.55, 1.5);
    world.fx.light(p.x, p.y - h * 0.6, 260, F.main, 0.45, 0.8);
    sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.5 }); sfx(world, 'swing', p.x, { pitch: 0.7, vol: 0.45 });
    return spawnEffect(world, { x: x0, y: y0, life: travel + b.stun + 0.6, topLayer: true, data: { front: 0, hit: new Set(), pushed: [] }, update(e, w, dt) {
      const d = e.data, prev = d.front;
      d.front = Math.min(b.len, b.speed * e.t);
      if (e.t <= travel + 0.05) {
        e.x = x0 + ca * d.front; e.y = y0 + sa * d.front;
        for (const t of foesOf(w, p)) {
          if (!liveA(t) || d.hit.has(t)) continue;
          const ox = t.x - x0, oy = t.y - y0, u = ox * ca + oy * sa, perp = Math.abs(ox * -sa + oy * ca), r = t.r || 16;
          if (u < prev - TN('invo', 'skill', 'backTol') - r || u > d.front + r || perp > b.width / 2 + r) continue;
          d.hit.add(t);
          const hs = hitCircle(w, p, t.x, t.y, 1, b.dmg, { isSkill: true, kind: 'holy', color: F.main, flash: 0.12, filter: (q) => q === t });
          if (!hs.length || gone(t) || t._killed) continue;
          applyStatus(t, { stun: b.stun });
          const st = t.status && t.status.stun > 0 ? t.status.stun : 0;
          if (st > 0) {
            if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w);
            moonPush(w, t, ca, sa, pushV, st);
            d.pushed.push(t);
            floatLabel(w, t, 'MOONSTRUCK', F.alt);
          }
          w.particles.burst('spark', t.x, hy(t), 7, { colors: ['#ffffff', F.main, F.alt], speed: 1.2 });
        }
      }
      // the slow push: foes slide backward along the wave direction and cannot act while it lasts
      for (const t of d.pushed) {
        const P = t._moonPush;
        if (!P || P.until <= w.time || !live(t)) continue;
        t.x += P.dx * P.v * dt; t.y += P.dy * P.v * dt;
        if (t.status) { t.status.stun = Math.max(t.status.stun, P.until - w.time); t.status.knock.x = 0; t.status.knock.y = 0; }
        if (Math.random() < dt * 14) w.particles.emit('magic', t.x + rng.range(-1, 1) * (t.r || 16), hy(t), { n: 1, speed: 0.3, colors: ['#ffffff', F.main, F.alt] });
      }
    }, render(e, ctx, w) {
      const d = e.data, T = (w && w.time) || e.t;
      // the crescent wave itself
      if (e.t < travel + 0.25) {
        const k = e.t < travel ? Math.min(1, e.t * 8) : 1 - (e.t - travel) / 0.25;
        const fx = x0 + ca * d.front, fy = y0 + sa * d.front - h * 0.45, R = b.width * 0.62;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        // sparkle trail behind the wave
        for (let i = 1; i <= 6; i++) {
          const back = d.front - i * 34; if (back < 0) break;
          glow(ctx, x0 + ca * back, y0 + sa * back - h * 0.45, R * (0.9 - i * 0.1), i % 2 ? F.main : F.alt, 0.16 * k * (1 - i / 7));
        }
        glow(ctx, fx, fy, R * 1.6, F.main, 0.45 * k);
        glow(ctx, fx, fy, R * 0.8, F.alt, 0.4 * k);
        ctx.translate(fx, fy); ctx.rotate(ang);
        for (const [s, al, col] of [[1.25, 0.35, F.alt], [1.0, 0.9, F.main]]) {
          ctx.save(); ctx.scale(0.55, 1);
          crescent(ctx, 0, 0, R * s, { main: col, core: F.core }, k * al, Math.sin(T * 9) * 0.03);
          ctx.restore();
        }
        ctx.fillStyle = rgba(F.core, 0.85 * k);
        ctx.save(); ctx.scale(0.4, 1); ctx.beginPath(); ctx.arc(R * 0.9, 0, R * 0.95, -Math.PI * 0.45, Math.PI * 0.45); ctx.arc(R * 0.55, 0, R * 0.9, Math.PI * 0.4, -Math.PI * 0.4, true); ctx.fill(); ctx.restore();
        ctx.restore();
      }
      // moonlight halo on every foe still being pushed
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const t of d.pushed) {
        const P = t._moonPush;
        if (!P || P.until <= ((w && w.time) || 0) || !live(t)) continue;
        const hh = t.height || 80, cx = t.x, cy = t.y - hh * 0.5;
        glow(ctx, cx, cy, Math.max(40, hh * 0.7), F.main, 0.3 + 0.1 * Math.sin(T * 8));
        ctx.save(); ctx.translate(cx - P.dx * (t.r || 16) * 0.6, cy); ctx.rotate(Math.atan2(P.dy, P.dx)); ctx.scale(0.5, 1);
        crescent(ctx, 0, 0, Math.max(26, hh * 0.45), F, 0.55, 0);
        ctx.restore();
      }
      ctx.restore();
    }, lights(e, L) {
      if (e.t < travel + 0.2) L.add(x0 + ca * e.data.front, y0 + sa * e.data.front - 40, 260, { color: F.main, intensity: 0.7, glow: 0.3 });
    } });
  } },

  invo_ult: { cast(world, p, aim) {
    // A meteor falls from the sky onto the aim point, then rolls on in the cast direction, setting the ground and every
    // foe it touches on fire. The burn timer of a foe restarts at every contact (latest hit).
    const b = S(p).ult, F = p.hero.fx, h = p.height || 108;
    const [ix, iy] = clampReach(p, aim, b.reach);
    let ang = Math.atan2(iy - p.y, ix - p.x);
    if (Math.hypot(ix - p.x, iy - p.y) < 20) ang = aim.angle;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const sx = ix - ca * 260, sy = iy - 760;   // where the meteor comes from (high up, a little behind)
    const burn = { dps: b.burnDps, dur: b.burnDur };
    const life = b.fall + b.rollDur + b.burnDur + 0.6;
    p.casting = Math.max(p.casting || 0, TN('invo', 'ult', 'castLock'));
    p.poseF = 2; p.poseT = 0.55;
    shout(p, 'meteor', 1, 2.2, true);
    world.fx.flashScreen(F.alt, 0.2, 0.12);
    sfx(world, 'holy', ix, { pitch: 0.5, vol: 0.5 });
    const posAt = (t) => {   // meteor ground position + height z at effect time t
      if (t < b.fall) { const k = t / b.fall, kk = k * k; return { x: sx + (ix - sx) * kk, y: iy, z: (iy - sy) * (1 - kk), roll: 0 }; }
      const u = Math.min(1, (t - b.fall) / b.rollDur), q = u * (1.15 - 0.15 * u);   // slight slow-down at the end
      return { x: ix + ca * b.rollLen * q, y: iy + sa * b.rollLen * q, z: 0, roll: q };
    };
    const trail = [];
    const contact = (w, d, t, dmg, label) => {
      const hs = hitCircle(w, p, t.x, t.y, 1, dmg, { isUlt: true, kind: 'fire', color: F.fire, flash: 0.1, burn, knockback: 0, filter: (q) => q === t });
      if (!hs.length) return false;
      // refresh: the burn now counts from THIS contact (applyStatus keeps the longer one; set it exactly)
      if (t.status && t.status.burn) t.status.burn.t = b.burnDur;
      d.last.set(t, w.time); d.hits++;
      if (t._moonPushUntil > w.time) { d.combo++; if (label) floatLabel(w, t, 'COMBO!', F.fire); }
      w.particles.burst('fire', t.x, hy(t), 6, { r: 16 });
      return true;
    };
    return spawnEffect(world, { x: ix, y: iy, life, topLayer: true, data: { landed: false, done: false, last: new Map(), hits: 0, combo: 0, impact: [], pos: { x: sx, y: iy, z: iy - sy } }, update(e, w, dt) {
      const d = e.data, P = posAt(e.t);
      d.pos = P; e.x = P.x; e.y = P.y;
      if (!d.landed && e.t >= b.fall) {
        d.landed = true;
        const L = foesOf(w, p).filter((t) => liveA(t) && Math.hypot(t.x - ix, t.y - iy) <= b.r + (t.r || 0));
        for (const t of L) if (contact(w, d, t, b.dmg, false)) d.impact.push(t);
        w.fx.ring(ix, iy, 20, b.r * 1.2, F.fire, 0.4, 12);
        w.fx.light(ix, iy - 40, b.r * 3, F.fire, 0.6, 1.2);
        w.fx.flashScreen('#ffb060', 0.22, 0.12);
        w.particles.burst('fire', ix, iy - 20, 30, { r: b.r * 0.6 });
        w.particles.burst('spark', ix, iy - 30, 26, { colors: ['#ffffff', F.fire, F.ember], speed: 2 });
        w.particles.burst('smoke', ix, iy - 20, 14, { r: b.r * 0.5 });
        w.hitstop(0.06); w.shake(12, 0.35);
        sfx(w, 'explosion', ix, { vol: 0.8, pitch: 0.7 }); sfx(w, 'hit_heavy', ix, { pitch: 0.6, vol: 0.7 });
      }
      if (d.landed && e.t <= b.fall + b.rollDur) {
        if (!trail.length || Math.hypot(P.x - trail[trail.length - 1][0], P.y - trail[trail.length - 1][1]) > 24) trail.push([P.x, P.y, e.t]);
        for (const t of foesOf(w, p)) {
          if (!liveA(t)) continue;
          if (Math.hypot(t.x - P.x, t.y - P.y) > b.hitR + (t.r || 0)) continue;
          const last = d.last.get(t);
          if (last != null && w.time - last < b.hitCd) continue;
          contact(w, d, t, b.rollDmg, true);
        }
        if (Math.random() < dt * 40) w.particles.emit('fire', P.x + rng.range(-1, 1) * b.hitR * 0.6, P.y - rng.next() * 50, { n: 1, size: 1.2 });
        if (Math.random() < dt * 14) w.particles.emit('smoke', P.x - ca * b.hitR, P.y - 30, { n: 1 });
        if (Math.random() < dt * 4) w.shake(3, 0.08);
      }
      if (!d.done && e.t > b.fall + b.rollDur) {
        d.done = true;
        w.particles.burst('fire', P.x, P.y - 30, 18, { r: b.hitR });
        w.particles.burst('spark', P.x, P.y - 30, 16, { colors: ['#ffffff', F.fire, F.ember], speed: 1.6 });
        w.fx.ring(P.x, P.y, 10, b.hitR * 1.6, F.fire, 0.35, 8);
        sfx(w, 'explosion', P.x, { vol: 0.5, pitch: 1.1 });
      }
      if (e.t < b.fall + b.rollDur + 1.5 && Math.random() < dt * 18 && trail.length) {
        const q = trail[(Math.random() * trail.length) | 0];
        w.particles.emit('fire', q[0] + rng.range(-20, 20), q[1] + rng.range(-10, 10), { n: 1, size: 0.6 });
      }
    }, ground(e, ctx, w) {
      const T = (w && w.time) || e.t, d = e.data;
      ctx.save();
      // telegraph shadow while it falls
      if (!d.landed) {
        const k = e.t / b.fall;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba('#200808', 0.25 + 0.35 * k); ctx.beginPath(); ctx.ellipse(ix, iy, b.r * (0.4 + 0.6 * k), b.r * 0.45 * (0.4 + 0.6 * k), 0, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(F.fire, 0.7); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(ix, iy, b.r, b.r * 0.45, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba(F.fire, 0.4); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix + ca * b.rollLen, iy + sa * b.rollLen); ctx.stroke();
      }
      // crater + scorch trail (charred streak with glowing embers, fading out)
      if (d.landed) {
        const age = e.t - b.fall, fade = Math.min(1, Math.max(0, (life - e.t) / 1.2));
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba('#1a0c08', 0.55 * fade); ctx.beginPath(); ctx.ellipse(ix, iy, b.r * 0.85, b.r * 0.38, 0, 0, TAU); ctx.fill();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (trail.length > 1) {
          for (const [lw, col, al, mode] of [[b.hitR * 1.5, '#1a0c08', 0.5, 'source-over'], [b.hitR * 1.0, F.fire, 0.28, 'lighter'], [b.hitR * 0.45, F.ember, 0.4, 'lighter'], [8, '#fff0c0', 0.35, 'lighter']]) {
            ctx.globalCompositeOperation = mode;
            const flick = mode === 'lighter' ? 0.75 + 0.25 * Math.sin(T * 13) : 1;
            ctx.strokeStyle = rgba(col, al * fade * flick * (mode === 'lighter' ? Math.max(0.2, 1 - age / (b.rollDur + b.burnDur)) : 1)); ctx.lineWidth = lw;
            ctx.beginPath(); ctx.moveTo(ix, iy);
            for (const q of trail) ctx.lineTo(q[0], q[1]);
            if (e.t <= b.fall + b.rollDur) ctx.lineTo(d.pos.x, d.pos.y);
            ctx.stroke();
          }
        }
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, ix, iy, b.r * 1.1, F.fire, 0.35 * fade * Math.max(0.3, 1 - age));
      }
      ctx.restore();
    }, render(e, ctx, w) {
      const d = e.data, T = (w && w.time) || e.t;
      if (e.t > b.fall + b.rollDur + 0.15) return;
      const P = d.pos, R = b.hitR * 0.85, cy = P.y - P.z - R * 0.85;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (!d.landed) {
        // falling: long fiery tail back up the sky
        const tx = P.x - (ix - sx) * 0.35, ty = cy - (iy - sy) * 0.35;
        try {
          const g = ctx.createLinearGradient(P.x, cy, tx, ty);
          g.addColorStop(0, rgba(F.fire, 0.8)); g.addColorStop(0.5, rgba(F.ember, 0.35)); g.addColorStop(1, rgba(F.ember, 0));
          ctx.strokeStyle = g;
        } catch (err) { ctx.strokeStyle = rgba(F.fire, 0.5); }
        ctx.lineCap = 'round'; ctx.lineWidth = R * 1.6; ctx.beginPath(); ctx.moveTo(P.x, cy); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.lineWidth = R * 0.7; ctx.strokeStyle = rgba('#fff0c0', 0.4); ctx.beginPath(); ctx.moveTo(P.x, cy); ctx.lineTo((P.x + tx) / 2, (cy + ty) / 2); ctx.stroke();
      } else {
        // rolling: flame plume streaming back
        for (let i = 1; i <= 5; i++) glow(ctx, P.x - ca * i * 22, cy - sa * i * 10 - i * 6, R * (1.3 - i * 0.15), i % 2 ? F.fire : F.ember, 0.3 * (1 - i / 6));
      }
      glow(ctx, P.x, cy, R * 3.2, F.fire, 0.45);
      glow(ctx, P.x, cy, R * 1.9, F.ember, 0.6);
      ctx.globalCompositeOperation = 'source-over';
      // the rock: dark molten core with glowing cracks, spinning as it rolls
      ctx.fillStyle = '#3a1608'; ctx.beginPath(); ctx.arc(P.x, cy, R, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      try {
        const g = ctx.createRadialGradient(P.x - R * 0.25, cy - R * 0.25, R * 0.1, P.x, cy, R);
        g.addColorStop(0, rgba('#fff6d0', 0.95)); g.addColorStop(0.45, rgba(F.fire, 0.8)); g.addColorStop(1, rgba(F.ember, 0.2));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(P.x, cy, R, 0, TAU); ctx.fill();
      } catch (err) { ctx.fillStyle = rgba(F.fire, 0.7); ctx.beginPath(); ctx.arc(P.x, cy, R, 0, TAU); ctx.fill(); }
      const spin = P.roll * b.rollLen / R * (ca >= 0 ? 1 : -1) + T * 2;
      ctx.strokeStyle = rgba('#fff0b0', 0.85); ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const q = spin + i * TAU / 4;
        ctx.beginPath(); ctx.moveTo(P.x + Math.cos(q) * R * 0.2, cy + Math.sin(q) * R * 0.2);
        ctx.lineTo(P.x + Math.cos(q + 0.4) * R * 0.6, cy + Math.sin(q + 0.4) * R * 0.6); ctx.lineTo(P.x + Math.cos(q + 0.2) * R * 0.92, cy + Math.sin(q + 0.2) * R * 0.92); ctx.stroke();
      }
      ctx.restore();
    }, lights(e, L) {
      const d = e.data, P = d.pos;
      if (e.t <= b.fall + b.rollDur + 0.2) L.add(P.x, P.y - P.z - 40, 340, { color: F.fire, intensity: 0.9, glow: 0.35 });
      if (d.landed) L.add(ix, iy - 20, b.r * 1.6, { color: F.ember, intensity: 0.4 * Math.max(0, 1 - (e.t - b.fall) / 3), glow: 0.2 });
    } });
  } },
};

// ================================================================== Zenvoker
const ORB_COL = (F, i) => [F.red, F.blue, F.main][i % 3];
/** Tri-Orb Bolt: a small glowing orb (red / blue / purple) with a sparkling trail and a tiny orbiting mote. */
class OrbBolt extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp, c = this.orbCol, T = this.age * 14 + this.seed;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(c, 0.38 * k); ctx.beginPath(); ctx.arc(tx, ty, 8 * k + 1.5, 0, TAU); ctx.fill(); });
    glow(ctx, x, y, this.big ? 70 : 50, c, 0.7);
    ctx.fillStyle = rgba(c, 0.95); ctx.beginPath(); ctx.arc(x, y, this.big ? 10 : 8, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(F.core, 0.95); ctx.beginPath(); ctx.arc(x - 2, y - 2, this.big ? 5 : 4, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(F.core, 0.8); ctx.beginPath(); ctx.arc(x + Math.cos(T) * 14, y + Math.sin(T) * 6, 2.2, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
/** Clamp a point into the camera's visible rect (whole screen = cast range); no camera -> plain reach. */
function onScreen(world, p, x, y, reach) {
  const cam = world.camera;
  if (cam && typeof cam.viewRect === 'function' && cam._v !== undefined) {
    let v = null;
    try { v = cam.viewRect(0); } catch (err) { v = null; }
    if (v && v.w > 0) return [Math.max(v.x + 20, Math.min(v.x + v.w - 20, x)), Math.max(v.y + 20, Math.min(v.y + v.h - 20, y))];
  }
  return clampReach(p, { x, y }, reach || TN('zenvoker', 'skill', 'screenReach'));
}
/** Is (x, y) on the visible screen? (no camera -> within reach of p) */
function visible(world, p, x, y, reach) {
  const cam = world.camera;
  if (cam && typeof cam.onScreen === 'function') return cam.onScreen(x, y, 0);
  return Math.hypot(x - p.x, y - p.y) <= (reach || TN('zenvoker', 'skill', 'screenReach'));
}

Object.assign(ABILITIES_INVO_ZEN, {
  zenvoker_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, tr = p.hero.trait || {}, n = p.stats.projectiles || 1, fan = (n - 1) * TN('zenvoker', 'basic', 'fanDeg') * Math.PI / 180;
    const k = p._zenOrb = ((p._zenOrb || 0) + 1);
    const big = k % (tr.every || 3) === 0, col = ORB_COL(F, k - 1);
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
      const pr = new OrbBolt({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
        kind: 'dark', life: b.range / b.speed, radius: big ? TN('zenvoker', 'basic', 'projRBig') : TN('zenvoker', 'basic', 'projR'), glow: 100, color: col, homing: b.homing || 0, homingRange: b.range,
        onHit(w, t, q) {
          impactFx(w, q.x, q.y - q.z, col, big ? 1 : 0.7);
          w.particles.burst('spark', q.x, q.y - q.z, big ? 9 : 4, { colors: ['#ffffff', col, F.alt], speed: big ? 1.3 : 0.8 });
          if (big && tr.splash > 0) {   // Starveil Resonance: the purple orb bursts
            hitCircle(w, p, q.x, q.y, tr.splashR || 80, b.dmg * tr.splash, { kind: 'dark', color: col, exclude: new Set(t ? [t] : []), noFx: true });
            w.fx.ring(q.x, q.y, 10, (tr.splashR || 80) * 1.1, col, 0.3, 5);
          }
        } });
      pr.fxp = F; pr.orbCol = col; pr.big = big;
      world.add(pr);
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, col, 0.6);
    sfx(world, 'holy', p.x, { vol: 0.28, pitch: 2 + (k % 3) * 0.15 });
  } },

  zenvoker_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, h = p.height || 108;
    let tx = aim.x, ty = aim.y;
    // keyboard auto-aim without a target in the cone: pick the nearest foe anywhere on screen instead of a spot ahead
    if (p.aimMode === 'auto' && !p.autoTarget) {
      let best = null, bd = Infinity;
      for (const t of foesOf(world, p)) {
        if (!live(t) || !visible(world, p, t.x, t.y, b.reach)) continue;
        const dd = Math.hypot(t.x - p.x, t.y - p.y);
        if (dd < bd) { bd = dd; best = t; }
      }
      if (best) { tx = best.x; ty = best.y; }
    }
    const [ax, ay] = onScreen(world, p, tx, ty, b.reach);
    p.casting = Math.max(p.casting || 0, TN('zenvoker', 'skill', 'castLock'));
    p.poseF = 3; p.poseT = 0.45;
    shout(p, 'beam', 0.55, 1.5);
    world.particles.burst('spark', p.x, p.y - h * 0.9, 8, { colors: ['#ffffff', F.red, F.blue, F.main], speed: 0.9 });
    sfx(world, 'holy', ax, { pitch: 0.9, vol: 0.4 });
    return spawnEffect(world, { x: ax, y: ay, life: b.delay + 0.7, topLayer: true, data: { fired: false, hit: [] }, update(e, w) {
      const d = e.data;
      if (!d.fired && e.t >= b.delay) {
        d.fired = true;
        d.hit = hitCircle(w, p, ax, ay, b.r, b.dmg, { isSkill: true, kind: 'fire', color: F.beam, flash: 0.14, knockback: TN('zenvoker', 'skill', 'knockback') });
        for (const t of d.hit) w.particles.burst('fire', t.x, hy(t), 5, { r: 14 });
        w.fx.ring(ax, ay, 20, b.r * 1.25, F.beam, 0.4, 10);
        w.fx.light(ax, ay - 60, b.r * 3, F.beam, 0.6, 1);
        w.particles.burst('spark', ax, ay - 30, 22, { colors: ['#ffffff', F.beam, F.red], speed: 1.8 });
        w.particles.burst('fire', ax, ay - 10, 14, { r: b.r * 0.6 });
        w.shake(d.hit.length ? 7 : 4, 0.2);
        if (d.hit.length) w.hitstop(0.04);
        sfx(w, 'explosion', ax, { vol: 0.6, pitch: 1.2 }); sfx(w, 'holy', ax, { pitch: 0.6, vol: 0.5 });
      }
    }, ground(e, ctx, w) {
      const T = (w && w.time) || e.t, d = e.data;
      const a = d.fired ? Math.max(0, 1 - (e.t - b.delay) / 0.6) : Math.min(1, e.t * 6);
      if (a <= 0.01) return;
      const u = Math.min(1, e.t / b.delay);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      try {
        const g = ctx.createRadialGradient(ax, ay, 4, ax, ay, b.r);
        g.addColorStop(0, rgba(F.beam, (d.fired ? 0.5 : 0.15 + 0.2 * u) * a)); g.addColorStop(1, rgba(F.beam, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(ax, ay, b.r, b.r * 0.46, 0, 0, TAU); ctx.fill();
      } catch (err) { /* stub canvas */ }
      ctx.strokeStyle = rgba(F.beam, 0.8 * a); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(ax, ay, b.r, b.r * 0.46, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(F.core, 0.7 * a); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(ax, ay, b.r * (1 - u * 0.9) + 4, (b.r * (1 - u * 0.9) + 4) * 0.46, 0, 0, TAU); ctx.stroke();
      // rotating rune ticks in three orb colours
      for (let i = 0; i < 12; i++) {
        const q = T * 1.2 + i * TAU / 12;
        ctx.strokeStyle = rgba(ORB_COL(F, i), 0.8 * a); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ax + Math.cos(q) * b.r * 0.78, ay + Math.sin(q) * b.r * 0.36); ctx.lineTo(ax + Math.cos(q) * b.r * 0.92, ay + Math.sin(q) * b.r * 0.42); ctx.stroke();
      }
      ctx.restore();
    }, render(e, ctx, w) {
      const d = e.data, T = (w && w.time) || e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      if (!d.fired) {
        // thin guiding ray gathering from the sky
        const u = e.t / b.delay, wd = 4 + u * 10;
        ctx.fillStyle = rgba(F.beam, 0.25 * u); ctx.fillRect(ax - wd, ay - 900, wd * 2, 900);
        glow(ctx, ax, ay - 520 + u * 40, 40 + u * 30, F.core, 0.5 * u);
      } else {
        const k = (e.t - b.delay) / 0.7, f = Math.max(0, 1 - k), wd = b.r * 0.62 * (0.6 + 0.4 * f) * (1 + 0.06 * Math.sin(T * 40));
        try {
          const g = ctx.createLinearGradient(ax - wd, 0, ax + wd, 0);
          g.addColorStop(0, rgba(F.red, 0)); g.addColorStop(0.25, rgba(F.beam, 0.55 * f)); g.addColorStop(0.5, rgba(F.core, 0.95 * f)); g.addColorStop(0.75, rgba(F.beam, 0.55 * f)); g.addColorStop(1, rgba(F.red, 0));
          ctx.fillStyle = g;
        } catch (err) { ctx.fillStyle = rgba(F.beam, 0.5 * f); }
        ctx.fillRect(ax - wd, ay - 1000, wd * 2, 1000);
        glow(ctx, ax, ay - 20, b.r * 1.3, F.beam, 0.7 * f);
        glow(ctx, ax, ay - 20, b.r * 0.6, F.core, 0.8 * f);
      }
      ctx.restore();
    }, lights(e, L) {
      if (e.data.fired) L.add(ax, ay - 30, b.r * 2.6, { color: F.beam, intensity: 0.9 * Math.max(0, 1 - (e.t - b.delay) / 0.7), glow: 0.4 });
      else L.add(ax, ay - 20, b.r * 1.4, { color: F.beam, intensity: 0.3, glow: 0.2 });
    } });
  } },

  zenvoker_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, h = p.height || 108;
    const [cx, cy] = clampReach(p, aim, b.reach), R = b.r, RY = R * 0.5;
    const inside = (t) => { const dx = t.x - cx, dy = (t.y - cy) / 0.5; return dx * dx + dy * dy <= (R + (t.r || 0)) * (R + (t.r || 0)); };
    const spikes = Array.from({ length: 26 }, (_, i) => {
      const q = rng.next() * TAU, rr = Math.sqrt(rng.next()) * R * 0.92;
      return { x: cx + Math.cos(q) * rr, y: cy + Math.sin(q) * rr * 0.5, s: 0.6 + rng.next() * 0.8, at: 0.05 + rng.next() * 0.35, lean: rng.range(-0.3, 0.3), i };
    }).sort((a, b2) => a.y - b2.y);
    const ring = Array.from({ length: 14 }, (_, i) => ({ q: i * TAU / 14 + rng.range(-0.1, 0.1), s: 0.7 + rng.next() * 0.6 }));
    p.casting = Math.max(p.casting || 0, TN('zenvoker', 'ult', 'castLock'));
    p.poseF = 2; p.poseT = 0.55;
    shout(p, 'ice', 1, 2.2, true);
    world.fx.flashScreen('#cfefff', 0.25, 0.14);
    sfx(world, 'shield', cx, { pitch: 0.5, vol: 0.6 }); sfx(world, 'holy', cx, { pitch: 1.4, vol: 0.4 });
    return spawnEffect(world, { x: cx, y: cy, life: b.dur, data: { burst: false, tick: b.tick, ticks: 0, dealt: 0, held: new Set() }, update(e, w, dt) {
      const d = e.data;
      if (!d.burst && e.t >= TN('zenvoker', 'ult', 'spikeDelay')) {
        d.burst = true;
        hitCircle(w, p, cx, cy, R, b.spikeDmg, { isUlt: true, kind: 'ice', color: F.ice, flash: 0.1, filter: inside });
        w.particles.burst('ice', cx, cy - 20, 30, { r: R * 0.7 });
        w.fx.ring(cx, cy, 20, R * 1.1, F.ice, 0.4, 10);
        w.shake(8, 0.25);
        sfx(w, 'hit_heavy', cx, { pitch: 1.3, vol: 0.5 });
      }
      // grip: everybody inside is slowed (refreshed every step with a tiny duration: it ends as soon as they step out)
      d.held.clear();
      for (const t of foesOf(w, p)) {
        if (!liveA(t) || !inside(t)) continue;
        if (live(t)) applyStatus(t, { slow: { amt: b.slow, dur: TN('zenvoker', 'ult', 'gripDur') } });
        d.held.add(t);
      }
      d.tick -= dt;
      if (d.tick <= 0) {
        d.tick += b.tick;
        d.ticks++;
        for (const t of d.held) d.dealt += dealDamage(w, t, b.fieldDps * b.tick, { source: p, isUlt: true, kind: 'ice', color: F.ice, flash: 0.06, noFx: true, aoe: true });
      }
      if (Math.random() < dt * 22) { const q = Math.random() * TAU, r = Math.sqrt(Math.random()) * R; w.particles.emit('ice', cx + Math.cos(q) * r, cy + Math.sin(q) * r * 0.5 - 10, { n: 1, speed: 0.25 }); }
      if (Math.random() < dt * 8) { const q = Math.random() * TAU, r = Math.sqrt(Math.random()) * R; w.particles.emit('frost', cx + Math.cos(q) * r, cy + Math.sin(q) * r * 0.5, { n: 1 }); }
    }, end(e, w) {
      w.particles.burst('ice', cx, cy - 10, 26, { r: R * 0.7 });
      w.fx.ring(cx, cy, R, R * 0.3, F.ice, 0.4, 6);
    }, ground(e, ctx, w) {
      const T = (w && w.time) || e.t, grow = easeOutCubic(Math.min(1, e.t / 0.3)), a = Math.min(1, (e.life - e.t) / 0.6);
      if (a <= 0.01) return;
      const r = R * grow, ry = RY * grow, pulse = 0.85 + 0.15 * Math.sin(T * 3);
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      try {
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(5, r));
        g.addColorStop(0, rgba('#eafaff', 0.55 * a)); g.addColorStop(0.6, rgba(F.ice, 0.42 * a)); g.addColorStop(1, rgba(F.deep, 0.3 * a));
        ctx.fillStyle = g;
      } catch (err) { ctx.fillStyle = rgba(F.ice, 0.4 * a); }
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, r), Math.max(1, ry), 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      // frozen sigil + cracks
      ctx.strokeStyle = rgba(F.glow, 0.8 * a * pulse); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, r), Math.max(1, ry), 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.55 * a); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, r * 0.66), Math.max(1, ry * 0.66), 0, 0, TAU); ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const q = i * TAU / 6 + T * 0.15;
        ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(q) * r * 0.66, cy + Math.sin(q) * ry * 0.66);
        const q2 = q + 0.5; ctx.moveTo(cx + Math.cos(q) * r * 0.4, cy + Math.sin(q) * ry * 0.4); ctx.lineTo(cx + Math.cos(q2) * r * 0.85, cy + Math.sin(q2) * ry * 0.85);
      }
      ctx.stroke();
      glow(ctx, cx, cy, r * 0.9, F.glow, 0.22 * a * pulse);
      // ice grips around the feet of the foes held inside
      for (const t of e.data.held) {
        const rr = (t.r || 16) * 1.2;
        ctx.strokeStyle = rgba('#ffffff', 0.7 * a); ctx.lineWidth = 2; ctx.fillStyle = rgba(F.ice, 0.45 * a);
        for (let i = 0; i < 5; i++) {
          const q = i * TAU / 5 + 0.3, bx = t.x + Math.cos(q) * rr, by = t.y + Math.sin(q) * rr * 0.45;
          ctx.beginPath(); ctx.moveTo(bx - 6, by); ctx.lineTo(bx + Math.cos(q) * 4, by - 26); ctx.lineTo(bx + 6, by); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        glow(ctx, t.x, t.y - 6, rr * 1.6, F.ice, 0.35 * a);
      }
      ctx.restore();
    }, render(e, ctx, w) {
      const T = (w && w.time) || e.t, a = Math.min(1, (e.life - e.t) / 0.6);
      if (a <= 0.01) return;
      ctx.save();
      // crystal spikes (burst up at the start, then stand glowing)
      const drawSpike = (x, y, hgt, wd, lean, al) => {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba(F.ice, 0.75 * al); ctx.strokeStyle = rgba('#ffffff', 0.85 * al); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x - wd, y); ctx.lineTo(x + lean * hgt, y - hgt); ctx.lineTo(x + wd, y); ctx.lineTo(x + wd * 0.2, y + wd * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = rgba('#ffffff', 0.45 * al);
        ctx.beginPath(); ctx.moveTo(x - wd * 0.2, y); ctx.lineTo(x + lean * hgt, y - hgt); ctx.lineTo(x + wd * 0.35, y); ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, x + lean * hgt * 0.5, y - hgt * 0.5, hgt * 0.6, F.glow, 0.25 * al);
      };
      for (const s of spikes) {
        const k = easeOutCubic(Math.min(1, Math.max(0, (e.t - s.at) / 0.18)));
        if (k <= 0) continue;
        const shim = 0.85 + 0.15 * Math.sin(T * 4 + s.i);
        drawSpike(s.x, s.y, 46 * s.s * k, 9 * s.s, s.lean, a * shim);
      }
      for (const q of ring) {
        const k = easeOutCubic(Math.min(1, Math.max(0, (e.t - 0.08) / 0.2)));
        if (k <= 0) continue;
        drawSpike(cx + Math.cos(q.q) * R * 0.98, cy + Math.sin(q.q) * RY * 0.98, 64 * q.s * k, 12 * q.s, Math.cos(q.q) * 0.25, a);
      }
      // frost mist drifting over the field
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const q = T * 0.25 + i * 0.9;
        glow(ctx, cx + Math.cos(q) * R * 0.6, cy + Math.sin(q * 1.3) * RY * 0.6 - 18, R * 0.45, '#dff6ff', 0.12 * a);
      }
      ctx.restore();
    }, lights(e, L) { L.add(cx, cy - 20, R * 1.5, { color: F.ice, intensity: 0.7 * Math.min(1, (e.life - e.t) / 0.6), glow: 0.3 }); } });
  } },
});
