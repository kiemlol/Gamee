// V10 Ayame (Thief, "Venom Kunoichi"; art = assets/src/thieves_v1 design 16, installed by install_16.py).
// Same contract as abilities_brynn.js ({ cast(world, player, aim) } on the strike frame), merged into ABILITIES in
// abilities.js. Numbers live in HEROES.ayame.stats (data/heroes.js); damage goes through combat.js (ATK / level / gear /
// skStats upgrades). Foes come from targetsFor(world, team) (hitArc / own loops), so Bot Battle's runAs works and allies
// are never poisoned.
// POISON (own stacking DoT, like Alex's t._v8poison but separate): t._ayPoison = {stacks, t, dps (per stack), src, acc,
//   tick}. Each application adds stacks (max maxStacks) and REFRESHES the duration to poisonDur; every 0.5 s the foe
//   takes stacks x dps x 0.5 through dealDamage (isDot: small green numbers, no crit, no procs). Expires after poisonDur
//   without a new application. One follower effect per poisoned foe draws green bubbles + stack pips.
//   ayame_basic  Twin Kunai     two quick stabs (hitArc arc / range, the second `gap` s later); every hit adds 1 stack.
//   ayame_skill  Toxic Kunai    a fan of `count` kunai (`spread` deg, speed / range, no pierce); each hit = dmg + stacksPer.
//   ayame_ult    Venom Cloud    (ultTarget) a green mist circle (r) at the aim point (<= reach) for `dur` s: every `tick`
//                               s each foe inside takes dmg and is set to MAX stacks (refreshed); when the cloud ends every
//                               poisoned foe inside DETONATES: stackDmg x its stacks (isUlt), poison cleared, "POISON BURST".
//   Trait Venom Craft: her hits (not the poison ticks) deal +perStack per poison stack on the target (venomMul).
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel, HeroProjectile, handPos } from './abilities_fx.js';
import { TN } from './kit_tune.js';
import { addEffect } from './effects.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Ayame's poison on a foe ({stacks, t, ...}) or null. */
export function ayPoison(t) { const s = t && t._ayPoison; return s && s.t > 0 && s.stacks > 0 ? s : null; }
/** Venom Craft: x(1 + perStack x stacks) for her direct hits on a poisoned foe. */
export function venomMul(p, t) {
  const T = p && p.hero && p.hero.trait, s = ayPoison(t);
  return T && T.id === 'venom_craft' && s ? 1 + (T.perStack || 0.04) * s.stacks : 1;
}
/** Add n poison stacks (P = the hero's trait/poison numbers {poisonDps, poisonDur, maxStacks}); max = true sets max. */
export function addPoison(world, p, t, n, P, max = false) {
  if (!live(t) || t.invulnerable) return null;
  for (let i = 0; i < (max ? P.maxStacks : n); i++) addEffect(t, 'poison', p);   // ONE status system: POISON levels (game/effects.js)
  let s = t._ayPoison;
  if (s && s.t > 0) {
    s.stacks = max ? P.maxStacks : Math.min(P.maxStacks, s.stacks + n);
    s.t = P.poisonDur; s.dps = Math.max(s.dps, P.poisonDps); s.src = p; s.pop = 0.3;
    return s;
  }
  s = t._ayPoison = { stacks: max ? P.maxStacks : Math.min(P.maxStacks, n), t: P.poisonDur, dps: P.poisonDps, src: p, acc: 0, tick: 0, pop: 0.3 };
  const F = p.hero.fx;
  spawnEffect(world, { x: t.x, y: t.y + 1, life: 1e6, update(e, w, dt) {
    if (!live(t) || s.t <= 0 || s.stacks <= 0 || t._ayPoison !== s) { s.t = 0; if (t._ayPoison === s) t._ayPoison = null; e.t = e.life; return; }
    e.x = t.x; e.y = t.y + 1;
    s.t -= dt; s.pop = Math.max(0, s.pop - dt);
    s.acc += s.dps * s.stacks * dt; s.tick += dt;
    if (s.tick >= TN('ayame', 'trait', 'poisonTick')) {
      s.tick -= TN('ayame', 'trait', 'poisonTick');
      const d = Math.floor(s.acc);
      if (d > 0) s.acc -= d;  // the damage = the stacking POISON effect (game/effects.js)
    }
    if (Math.random() < dt * (2 + s.stacks)) w.particles.emit('void', t.x + (Math.random() - 0.5) * (t.r || 24) * 1.4, t.y - (t.height || 80) * Math.random() * 0.8, { n: 1, colors: [F.main, '#c8ff8a', '#3fae2a'], size: 0.7 });
  }, render(e, ctx) {
    const h = t.height || 80, R = t.r || 24, n = s.stacks, fade = Math.min(1, s.t * 2);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, t.x, t.y - h * 0.4, R * 1.3 + 6 * n, F.main, (0.12 + 0.05 * n) * fade);
    ctx.lineWidth = 2;
    for (let i = 0; i < 2 + n; i++) {
      const ph = (e.t * 0.9 + i * 0.41) % 1;
      const bx = t.x + Math.sin(i * 2.1 + e.t * 1.9) * R * 0.8, by = t.y - h * (0.1 + ph * 0.8);
      ctx.strokeStyle = rgba(i % 2 ? F.main : '#d8ff9a', 0.7 * (1 - ph) * fade);
      ctx.beginPath(); ctx.arc(bx, by, 2 + 3 * ph, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    // stack pips: small green drops in a row under the HP bar
    const pop = 1 + s.pop * 1.2, y0 = t.y - h - 12;
    for (let i = 0; i < n; i++) {
      const dx = t.x + (i - (n - 1) / 2) * 11;
      ctx.save(); ctx.translate(dx, y0); ctx.scale(pop, pop); ctx.globalAlpha *= fade;
      ctx.fillStyle = F.main; ctx.strokeStyle = '#123018'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(5, 0, 0, 5); ctx.quadraticCurveTo(-5, 0, 0, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  } });
  return s;
}
const foes = (w, p) => targetsFor(w, p.team || 'player').filter(live);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const areaFoes = (w, p) => targetsFor(w, p.team || 'player').filter(liveA);
/** A hit of hers: dmg x Venom Craft, then poison stacks. */
function venomHit(w, p, t, dmg, stacks, o) {
  const d = dealDamage(w, t, dmg * venomMul(p, t), Object.assign({ source: p, kind: 'phys' }, o));
  if (stacks > 0 && live(t)) addPoison(w, p, t, stacks, p.hero.trait);
  return d;
}

class Kunai extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp, a = Math.atan2(this.vy, this.vx);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(F.main, 0.35 * k); ctx.beginPath(); ctx.arc(tx, ty, 4 * k + 1, 0, TAU); ctx.fill(); });
    glow(ctx, x, y, 26, F.main, 0.45);
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#d8dde6'; ctx.strokeStyle = '#1a2030'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(0, -4); ctx.lineTo(-3, 0); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill(); ctx.stroke();   // blade
    ctx.fillStyle = F.dark; ctx.fillRect(-11, -1.5, 8, 3);                                   // grip
    ctx.strokeStyle = '#c8a070'; ctx.beginPath(); ctx.arc(-13, 0, 2.5, 0, TAU); ctx.stroke();   // ring
    ctx.fillStyle = rgba(F.main, 0.9); ctx.beginPath(); ctx.arc(9, 0, 2, 0, TAU); ctx.fill();   // venom drop on the tip
    ctx.restore();
  }
}

/** Green mist circle on the ground (puffs drift inside); fades in / out. */
function mistGround(ctx, cx, cy, r, k, t, F) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1, SQ);
  const g = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
  g.addColorStop(0, rgba(F.main, 0.34 * k)); g.addColorStop(0.7, rgba('#3fae2a', 0.26 * k)); g.addColorStop(1, rgba('#3fae2a', 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(F.main, 0.45 * k); ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 30;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.97, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}

export const ABILITIES_AYAME = {
  ayame_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const swing = (w, i) => {
      if (gone(p)) return;
      // collect the foes in the arc, then hit each with Venom Craft + 1 poison stack
      const list = [];
      for (const t of foes(w, p)) {
        const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
        if (d > range + (t.r || 0)) continue;
        let da = Math.atan2(dy, dx) - a; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        if (d > (t.r || 0) + TN('ayame', 'basic', 'pointBlank') && Math.abs(da) > arc / 2 + Math.atan2(t.r || 0, Math.max(1, d))) continue;
        list.push(t);
      }
      for (const t of list) { venomHit(w, p, t, b.dmg, TN('ayame', 'basic', 'stacksPer'), { knockback: b.knockback, color: F.main, from: { x: p.x, y: p.y } }); impactFx(w, t.x, hy(t), F.main, 0.6); }
      slashFx(w, p.x + Math.cos(a) * 10, chestY(p) + Math.sin(a) * 6, a + (i ? 0.25 : -0.25), range * 0.8, arc * 0.7, F.main, '#ffffff', { flip: i === 1, dur: 0.12, width: 0.18, edge: F.dark, sparks: false });
      if (list.length) w.camera.kick(Math.cos(a), Math.sin(a), 1.5);
      sfx(w, 'slash', p.x, { pitch: 1.35 + i * 0.12 + Math.random() * 0.1, vol: 0.4 });
    };
    swing(world, 0);
    spawnEffect(world, { x: p.x, y: p.y, life: b.gap, end(e, w) { p.poseF = 3; p.poseT = 0.08; swing(w, 1); } });
  } },
  ayame_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, n = b.count, spread = b.spread * DEG;
    p.casting = Math.max(p.casting || 0, TN('ayame', 'skill', 'castLock'));
    p.poseF = 3; p.poseT = 0.3;
    shout(p, 'kunai', 0.45, 1.3);
    for (let i = 0; i < n; i++) {
      const ang = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), m = handPos(p, ang);
      const pr = new Kunai({ x: m.x, y: m.y, z: m.z, angle: ang, team: 'player', source: p, speed: b.speed, dmg: 0, pierce: 0,
        life: b.range / b.speed, radius: TN('ayame', 'skill', 'projR'), glow: 60, color: F.main,
        onHit(w, t, q) {
          venomHit(w, p, t, b.dmg, b.stacksPer, { isSkill: true, color: F.main, knockback: TN('ayame', 'skill', 'knockback'), kx: q.vx, ky: q.vy });
          impactFx(w, q.x, q.y - q.z, F.main, 0.8);
          w.particles.burst('void', q.x, q.y - q.z, 5, { colors: [F.main, '#c8ff8a'], r: 10 });
        } });
      pr.fxp = F;
      world.add(pr);
    }
    world.particles.burst('void', p.x, chestY(p), 6, { colors: [F.main, '#c8ff8a'], r: 16 });
    sfx(world, 'slash', p.x, { pitch: 1.7, vol: 0.5 }); sfx(world, 'arrow', p.x, { pitch: 1.3, vol: 0.45 });
  } },
  ayame_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, T = p.hero.trait;
    let cx = aim.x != null ? aim.x : p.x, cy = aim.y != null ? aim.y : p.y;
    const dx = cx - p.x, dy = cy - p.y, dl = Math.hypot(dx, dy);
    if (dl > b.reach) { cx = p.x + dx / dl * b.reach; cy = p.y + dy / dl * b.reach; }
    p.casting = Math.max(p.casting || 0, TN('ayame', 'ult', 'castLock'));
    p.poseF = 3; p.poseT = 0.45;
    shout(p, 'cloud', 1, 1.8, true);
    sfx(world, 'explosion', cx, { vol: 0.3, pitch: 1.6 });
    const inside = (t) => { const ex = (t.x - cx) / (b.r + (t.r || 0)), ey = (t.y - cy) / ((b.r + (t.r || 0)) * SQ); return ex * ex + ey * ey <= 1; };
    const fade = 0.4;
    return spawnEffect(world, { x: cx, y: cy, life: b.dur + fade, data: { tick: TN('ayame', 'ult', 'firstTick'), ticks: 0, burst: null }, update(e, w, dt) {
      const d = e.data;
      if (e.t <= b.dur && e.t >= d.tick) {
        d.tick += b.tick; d.ticks++;
        for (const t of areaFoes(w, p)) {
          if (!inside(t)) continue;
          dealDamage(w, t, b.dmg * venomMul(p, t), { source: p, kind: 'poison', isUlt: true, color: F.main, from: { x: cx, y: cy }, aoe: true });
          addPoison(w, p, t, 0, T, true);
        }
        sfx(w, 'fire', cx, { vol: 0.12, pitch: 1.8 });
      }
      if (Math.random() < dt * 14 && e.t <= b.dur) {
        const q = rng.next() * TAU, rr = Math.sqrt(rng.next()) * b.r * 0.9;
        w.particles.emit('void', cx + Math.cos(q) * rr, cy + Math.sin(q) * rr * SQ - 6, { n: 1, colors: [F.main, '#c8ff8a', '#3fae2a'], size: 1.1 });
      }
      if (e.t > b.dur && !d.burst) {
        // POISON BURST: every poisoned foe inside detonates its stacks
        d.burst = { n: 0, dealt: 0 };
        for (const t of areaFoes(w, p)) {
          const s = ayPoison(t);
          if (!s || !inside(t)) continue;
          d.burst.n++;
          d.burst.dealt += dealDamage(w, t, b.stackDmg * s.stacks, { source: p, kind: 'poison', isUlt: true, heavy: true, color: '#d8ff9a', aoe: true }) || 0;
          s.stacks = 0; s.t = 0;
          impactFx(w, t.x, hy(t), F.main, 1.3);
          floatLabel(w, t, 'POISON BURST!', '#9aff5a');
          w.particles.burst('void', t.x, hy(t), 10, { colors: [F.main, '#d8ff9a', '#ffffff'], r: 22 });
        }
        w.fx.ring(cx, cy, 20, b.r, F.main, 0.4, 8);
        w.fx.light(cx, cy - 30, b.r * 1.8, F.main, 0.4, 1);
        if (d.burst.n) { w.shake(6, 0.2); sfx(w, 'explosion', cx, { vol: 0.45, pitch: 1.3 }); }
      }
    }, ground(e, ctx) {
      const k = e.t < 0.25 ? e.t / 0.25 : e.t <= b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / fade);
      if (k > 0) mistGround(ctx, cx, cy, b.r, k, e.t, F);
    }, lights(e, L) {
      if (e.t <= b.dur) L.add(cx, cy - 20, b.r * 1.4, { color: F.main, intensity: 0.45, glow: 0.3 });
    } });
  } },
};
