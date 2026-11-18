// V10 Raija (Mage, "Thunder Princess"; art = assets/src/mages_v1 design 18E, installed by install_18e.py).
// Same contract as abilities_invo_zen.js ({ cast(world, player, aim) } on the strike frame), merged into ABILITIES in
// abilities.js. Numbers live in HEROES.raija.stats (data/heroes.js); damage goes through combat.js (M.ATK / level / gear /
// skStats upgrades). Written from the party's point of view (targetsFor(world, team)), so Bot Battle's runAs works.
//   raija_basic  Orb Spark        a small yellow-white spark bolt from the golden orb (SparkBolt projectile) -> dmg.
//                                 Trait Static Charge: every trait.every-th spark (counted on her, p._rjN) CHAINS on hit
//                                 to the nearest other foe within trait.chainR for dmg x trait.chainMul (lightning arc).
//   raija_skill  Lightning Strike locks the foe nearest the aim point (<= reach from her, search `search` px; none = the
//                                 aim point itself), then `bolts` lightning bolts strike it `gap` s apart (the strike
//                                 point follows the target). Each bolt: dmg (isSkill) to every foe within hitR of the
//                                 point (per-hit numbers hidden) plus ONE yellow "MAGIC!" badge per cast (fx.critBadge style
//                                 'magic', the CRITICAL! badge variant) whose number is the running SUM of the damage really
//                                 dealt, re-popped on every bolt (fx.badgeAdd). Damage Numbers Off hides it.
//   raija_ult    Storm Circle     (ultTarget) a telegraph circle (r) opens at the aim point (<= reach) for `tel` s, then
//                                 a storm of bolts rains into it for `dur` s: every `tick` s EVERY foe inside the circle
//                                 takes dmg (isUlt) and a few random bolts flash inside; the ground inside glows electric
//                                 yellow / blue while it lasts and fades over `glow` s after the last strike.
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const foes = (w, p) => targetsFor(w, p.team || 'player').filter(live);

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Damage every foe within r of (x, y); returns the total dealt. */
function zap(w, p, x, y, r, dmg, o) {
  let sum = 0;
  for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {   // AREA (stealth rule)
    const dx = t.x - x, dy = t.y - y, rr = r + (t.r || 0);
    if (dx * dx + dy * dy > rr * rr) continue;
    sum += dealDamage(w, t, dmg, Object.assign({ source: p, from: { x, y }, kind: 'lightning' }, o, { aoe: true })) || 0;
  }
  return sum;
}
/** One lightning bolt from the sky onto (x, y) + spark + small ground flash. */
function boltFx(w, x, y, F, big = 1) {
  const sx = x + rng.range(-50, 50);
  w.fx.lightning(sx, y - 520, x, y - 6, F.main, 0.22);
  w.fx.lightning(sx + rng.range(-20, 20), y - 480, x + rng.range(-10, 10), y - 4, F.core, 0.16);
  w.fx.light(x, y - 30, 200 * big, F.main, 0.18, 1);
  w.fx.ring(x, y, 6, 46 * big, F.alt, 0.2, 4);
  w.particles.burst('spark', x, y - 8, 6, { colors: ['#ffffff', F.main, F.alt], speed: 1.1 });
}

class SparkBolt extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(F.main, 0.4 * k); ctx.beginPath(); ctx.arc(tx, ty, 5 * k + 1.2, 0, TAU); ctx.fill(); });
    glow(ctx, x, y, 40, F.main, 0.65);
    glow(ctx, x, y, 16, F.core, 0.8);
    // tiny crackle: 3 jagged spikes
    ctx.strokeStyle = rgba(F.core, 0.9); ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = this.age * 23 + i * 2.1, l = 9 + (i * 3) % 5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5 - 2); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
    ctx.restore();
  }
}

export const ABILITIES_RAIJA = {
  raija_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, T = p.hero.trait || {}, n = p.stats.projectiles || 1, fan = (n - 1) * TN('raija', 'basic', 'fanDeg') * Math.PI / 180;
    const k = p._rjN = (p._rjN || 0) + 1, charged = T.every > 0 && k % T.every === 0;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
      const pr = new SparkBolt({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
        kind: 'lightning', life: b.range / b.speed, radius: TN('raija', 'basic', 'projR'), glow: 90, color: F.main, homing: b.homing || 0, homingRange: b.range,
        onHit(w, t, q) {
          impactFx(w, q.x, q.y - q.z, F.main, 0.7);
          w.particles.burst('spark', q.x, q.y - q.z, 5, { colors: ['#ffffff', F.main, F.alt], speed: 0.9 });
          if (!charged || i > 0 || gone(p)) return;
          // Static Charge: chain to the nearest other foe
          let best = null, bd = (T.chainR || 220) ** 2;
          for (const o of foes(w, p)) { if (o === t) continue; const dd = (o.x - t.x) ** 2 + (o.y - t.y) ** 2; if (dd < bd) { bd = dd; best = o; } }
          if (!best) return;
          w.fx.lightning(t.x, hy(t), best.x, hy(best), F.main, 0.2);
          w.fx.lightning(t.x, hy(t), best.x, hy(best), F.core, 0.14);
          dealDamage(w, best, b.dmg * (T.chainMul || 0.6), { source: p, kind: 'lightning', color: F.main });
          impactFx(w, best.x, hy(best), F.main, 0.8);
        } });
      pr.fxp = F;
      world.add(pr);
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, charged ? 0.8 : 0.55);
    sfx(world, 'holy', p.x, { vol: 0.28, pitch: 2.0 + Math.random() * 0.2 });
  } },

  raija_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, h = p.height || 108;
    // strike point: the foe nearest the aim point (in reach), else the aim point clamped to reach
    let ax = aim.x != null ? aim.x : p.x + Math.cos(aim.angle) * 300, ay = aim.y != null ? aim.y : p.y + Math.sin(aim.angle) * 300;
    const dx = ax - p.x, dy = ay - p.y, dl = Math.hypot(dx, dy);
    if (dl > b.reach) { ax = p.x + dx / dl * b.reach; ay = p.y + dy / dl * b.reach; }
    let tgt = null, bd = b.search * b.search;
    for (const o of foes(world, p)) {
      if (Math.hypot(o.x - p.x, o.y - p.y) > b.reach + TN('raija', 'skill', 'reachPad')) continue;
      const dd = (o.x - ax) ** 2 + (o.y - ay) ** 2; if (dd < bd) { bd = dd; tgt = o; }
    }
    p.casting = Math.max(p.casting || 0, TN('raija', 'skill', 'castLock'));
    p.poseF = 3; p.poseT = 0.4;
    shout(p, 'strike', 0.5, 1.4);
    world.fx.light(p.x, p.y - h * 0.7, 220, F.main, 0.35, 0.8);
    // ONE yellow MAGIC! badge per cast (fx.critBadge style 'magic', a variant of the red CRITICAL! badge): its number is
    // the running sum of the damage the bolts really dealt, re-popped on every bolt (fx.badgeAdd). Per-hit numbers are
    // hidden (noNumber) so the badge is THE readout. Damage Numbers Off: critBadge returns true, nothing drawn.
    const run = { n: 0, sum: 0, badge: null, done: false };
    spawnEffect(world, { x: ax, y: ay, life: b.bolts * b.gap + 0.05, data: { tick: 0, x: tgt ? tgt.x : ax, y: tgt ? tgt.y : ay }, update(e, w, dt) {
      const d = e.data;
      if (tgt && live(tgt)) { d.x = tgt.x; d.y = tgt.y; }
      d.tick -= dt;
      while (d.tick <= 0 && run.n < b.bolts) {
        d.tick += b.gap;
        const i = run.n++, last = run.n === b.bolts;
        boltFx(w, d.x, d.y, F, last ? 1.3 : 1);
        const dealt = zap(w, p, d.x, d.y, b.hitR, b.dmg, { isSkill: true, color: F.main, knockback: last ? TN('raija', 'skill', 'lastKb') : 0, heavy: last, noNumber: true });
        run.sum += dealt;
        if (dealt > 0) {
          if (!run.badge && w.fx.critBadge) run.badge = w.fx.critBadge(d.x, d.y - ((tgt && tgt.height) || 80) * 0.95, dealt, { style: 'magic', target: tgt });
          else if (run.badge) w.fx.badgeAdd(run.badge, dealt);
        }
        if (last) { run.done = true; w.shake(4, 0.14); w.fx.flashScreen('#fff6c0', 0.1, 0.12); }
        sfx(w, 'thunder', d.x, { vol: 0.35, pitch: 1.2 + i * 0.08 });
      }
    } });
    return run;   // (tests read the running total: run.n / run.sum / run.badge)
  } },

  raija_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    let cx = aim.x != null ? aim.x : p.x, cy = aim.y != null ? aim.y : p.y;
    const dx = cx - p.x, dy = cy - p.y, dl = Math.hypot(dx, dy);
    if (dl > b.reach) { cx = p.x + dx / dl * b.reach; cy = p.y + dy / dl * b.reach; }
    if (world.clampPoint) { const c = world.clampPoint(cx, cy); if (c) { cx = c.x; cy = c.y; } }
    p.casting = Math.max(p.casting || 0, TN('raija', 'ult', 'castLock'));
    p.poseF = 3; p.poseT = 0.5;
    shout(p, 'storm', 1, 1.8, true);
    world.fx.telegraphCircle(cx, cy, b.r, b.tel, { color: F.main, team: 'player', alpha: 0.75 });
    sfx(world, 'thunder', cx, { vol: 0.5, pitch: 0.7 });
    const strikeEnd = b.tel + b.dur, life = strikeEnd + b.glow;
    return spawnEffect(world, { x: cx, y: cy, life, data: { tick: b.tel, ticks: 0, dealt: 0, flick: 0 }, update(e, w, dt) {
      const d = e.data;
      if (e.t < b.tel || e.t > strikeEnd) return;
      d.flick -= dt;
      if (d.flick <= 0) {   // random decorative bolts inside the circle
        d.flick = 0.09;
        const q = rng.next() * TAU, rr = Math.sqrt(rng.next()) * b.r * 0.92;
        boltFx(w, cx + Math.cos(q) * rr, cy + Math.sin(q) * rr * SQ, F, 0.7);
      }
      if (e.t >= d.tick) {
        d.tick += b.tick; d.ticks++;
        for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {
          const ex = (t.x - cx) / (b.r + (t.r || 0)), ey = (t.y - cy) / ((b.r + (t.r || 0)) * SQ);
          if (ex * ex + ey * ey > 1) continue;
          w.fx.lightning(t.x + rng.range(-30, 30), t.y - 480, t.x, hy(t), F.core, 0.16);
          d.dealt += dealDamage(w, t, b.dmg, { source: p, kind: 'lightning', isUlt: true, color: F.main, from: { x: cx, y: cy }, aoe: true }) || 0;
        }
        sfx(w, 'thunder', cx, { vol: 0.25, pitch: 1 + rng.next() * 0.4 });
      }
    }, ground(e, ctx) {
      // electric ground glow: rises during the telegraph, full during the storm, fades over `glow` s after
      const k = e.t < b.tel ? e.t / b.tel * 0.5 : e.t <= strikeEnd ? 0.75 + 0.25 * Math.sin(e.t * 22) : Math.max(0, 1 - (e.t - strikeEnd) / b.glow) * 0.75;
      if (k <= 0) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx, cy); ctx.scale(1, SQ);
      const g = ctx.createRadialGradient(0, 0, b.r * 0.1, 0, 0, b.r);
      g.addColorStop(0, rgba(F.core, 0.38 * k)); g.addColorStop(0.55, rgba(F.main, 0.3 * k)); g.addColorStop(0.92, rgba(F.alt, 0.32 * k)); g.addColorStop(1, rgba(F.alt, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(F.main, 0.7 * k); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      ctx.restore();
    }, lights(e, L) {
      if (e.t < b.tel || e.t > strikeEnd + b.glow * 0.5) return;
      L.add(cx, cy - 40, b.r * 1.6, { color: F.main, intensity: 0.6, glow: 0.4 });
    } });
  } },
};
