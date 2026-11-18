// V4 hero abilities (GDD_V4 §2) — Gameplay: Sora (star mage). Same contract as abilities.js (merged into ABILITIES
// there): { cast(world, player, aim) } called on the strike frame. Numbers live in HEROES.sora.stats.
//   sora_basic  Star Bolt          HeroProjectile style 'star' (abilities_fx.js): white-gold star, cyan sparkle trail,
//                                  small light, slight homing.
//   sora_skill  Starfall           aim point (<= reach; stick / auto aim = densest cluster), 8-10 stars rain down over
//                                  ~0.9 s inside r (each: hero-colour telegraph, then hitR damage), then a STARLIT FIELD
//                                  (glowing ground: dps to monsters, registered with world.addLightSource = light for
//                                  Courage) that keeps glowing groundDur s after the last star.
//   sora_ult    Constellation Nova 5 stars around Sora (r; snapped onto monster groups) joined by light lines, each with
//                                  a telegraph, detonating in sequence (dmg hitR + stun); the field glows fieldDur s.
// Trait Stargazer (+crit, crit heals) lives in combat.js (hero.trait.crit / critHeal).
import { spawnEffect } from './entity.js';
import { hitCircle, dealDamage, areaFoe } from './combat.js';
import { rng, easeOutCubic, easeOutBack } from '../core/math.js';
import { TN } from './kit_tune.js';
import { glow, rgba, starPath } from '../core/render.js';
import { HeroProjectile, muzzleFx, impactFx, zoneDisc, sfx, handPos } from './abilities_fx.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const cols = (F) => [F.core, F.main, '#ffffff', F.alt];
const live = (e) => !e.dead && !e._killed && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes

function shoot(world, p, a, o) {
  const m = handPos(p, a);
  return world.add(new HeroProjectile(Object.assign({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p }, o)));
}
function reach(p, x, y, max) {
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
  if (d <= max) return { x, y };
  return { x: p.x + (dx / d) * max, y: p.y + (dy / d) * max };
}
/** Weighted monster count around (x, y) (bosses 3, elites 2). */
function weight(world, x, y, r) {
  let n = 0;
  for (const e of world.enemiesInRadius(x, y, r)) if (!e.untargetable) n += e.boss ? 3 : e.elite ? 2 : 1;
  return n;
}
/** Weighted centre of the monsters around (x, y). */
function groupCenter(world, x, y, r) {
  let sx = 0, sy = 0, n = 0;
  for (const e of world.enemiesInRadius(x, y, r)) {
    if (e.untargetable) continue;
    const k = e.boss ? 3 : e.elite ? 2 : 1;
    sx += e.x * k; sy += e.y * k; n += k;
  }
  return n ? { x: sx / n, y: sy / n } : { x, y };
}
/** Densest monster cluster (radius r) within maxD of p, or null. */
export function densestSpot(world, p, r, maxD) {
  let best = null, bn = 0;
  for (const e of world.enemies) {
    if (!live(e)) continue;
    if (Math.hypot(e.x - p.x, e.y - p.y) > maxD + r * 0.5) continue;
    const n = weight(world, e.x, e.y, r);
    if (n > bn) { bn = n; best = e; }
  }
  if (!best) return null;
  const c = groupCenter(world, best.x, best.y, r);
  return { x: c.x, y: c.y, n: bn };
}

// ------------------------------------------------------------------ shared star visuals
/** Four-point flare + five-point star (additive), the look of every Sora star. */
function drawStar(ctx, x, y, r, rot, F, a = 1) {
  if (a <= 0.01 || r <= 0.5) return;
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y, r * 3.4, F.main, 0.55 * a);
  glow(ctx, x, y, r * 1.6, F.alt, 0.7 * a);
  ctx.fillStyle = rgba('#ffffff', 0.6 * a);
  starPath(ctx, x, y, r * 2.6, 0.08, 4, Math.PI / 4 + rot * 0.15); ctx.fill();
  ctx.globalCompositeOperation = op;
  const a0 = ctx.globalAlpha;
  ctx.globalAlpha = a0 * a;
  ctx.fillStyle = F.alt;
  starPath(ctx, x, y, r, 0.5, 5, rot); ctx.fill();
  ctx.fillStyle = F.core;
  starPath(ctx, x, y, r * 0.72, 0.5, 5, rot); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, r * 0.26, 0, TAU); ctx.fill();
  ctx.globalAlpha = a0;
}

/** Star impact: expanding eight-point flare, cyan + gold rings, sparkles, light. size 1 = Starfall star. */
function starImpact(world, x, y, F, size = 1) {
  const life = 0.32 + 0.18 * size, rot = Math.random() * TAU;
  world.fx.ring(x, y, 10 * size, 70 * size, F.main, 0.32, 6 * size);
  world.fx.ring(x, y, 4, 46 * size, F.alt, 0.24, 4 * size);
  world.fx.light(x, y - 30, 220 * size, F.main, 0.35, 0.7);
  world.particles.burst('spark', x, y - 12, Math.round(8 + 6 * size), { colors: cols(F), speed: 0.9 + 0.3 * size });
  world.particles.burst('holy', x, y - 20, Math.round(4 + 6 * size), { colors: cols(F), r: 26 * size });
  world.particles.burst('magic', x, y - 10, Math.round(3 + 4 * size), { colors: [F.main, F.silver || '#e4ecff', '#ffffff'], r: 30 * size });
  spawnEffect(world, { x, y: y + 6, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, g = easeOutCubic(Math.min(1, k * 2.2)), fade = 1 - k * k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y - 18, 85 * size * (0.6 + 0.4 * g), F.main, 0.42 * fade);
    ctx.fillStyle = rgba('#ffffff', 0.6 * fade);
    starPath(ctx, x, y - 18, 46 * size * (0.5 + 0.7 * g), 0.07, 4, rot); ctx.fill();
    ctx.fillStyle = rgba(F.alt, 0.45 * fade);
    starPath(ctx, x, y - 18, 30 * size * (0.5 + 0.7 * g), 0.12, 4, rot + Math.PI / 4); ctx.fill();
    // flattened ground ring of light
    ctx.strokeStyle = rgba(F.main, 0.7 * fade); ctx.lineWidth = 5 * size * fade + 1;
    ctx.beginPath(); ctx.ellipse(x, y, 30 + 60 * size * g, (30 + 60 * size * g) * 0.42, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  } });
}

/** A falling star (sky -> ground point) drawn for `dur` s; streak + head (top layer). Purely cosmetic. */
function fallingStar(world, x, y, dur, F, size = 1) {
  const ox = 150 + Math.random() * 60, oy = 760 + Math.random() * 120, rot = Math.random() * TAU;
  return spawnEffect(world, { x, y: y + 4, life: dur, topLayer: true, render(e, ctx) {
    const k = Math.min(1, e.t / dur), kk = k * k;
    const hx = x + ox * (1 - kk), hy = y - 14 - oy * (1 - kk);
    const tx = hx + ox * 0.32, ty = hy - oy * 0.32;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(F.main, 0.3); ctx.lineWidth = 22 * size;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = rgba(F.alt, 0.55); ctx.lineWidth = 8 * size;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + ox * 0.18, hy - oy * 0.18); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.9); ctx.lineWidth = 2.5 * size;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + ox * 0.1, hy - oy * 0.1); ctx.stroke();
    ctx.restore();
    drawStar(ctx, hx, hy, 13 * size, rot + e.t * 9, F, 1);
  }, lights(e, L) {
    const kk = Math.min(1, e.t / dur) ** 2;
    L.add(x + ox * (1 - kk), y - oy * (1 - kk), 170 * size, { color: F.main, intensity: 0.75, glow: 0.5 });
  } });
}

/**
 * Starlit field: glowing deep-blue ground strewn with twinkling stars and faint constellation lines. Counts as light
 * (world.addLightSource, Courage) and deals dps to monsters inside (ticks every 0.5 s, small numbers, no crits).
 * delay = seconds before it starts ticking / glowing (fades in), life = total seconds.
 */
function starlitField(world, p, x, y, r, life, dps, F, opts = {}) {
  const delay = opts.delay || 0, src = { x, y, r: r + opts.lightPad, life, visual: false, color: F.main };
  if (world.addLightSource) world.addLightSource(src);
  const specks = [];
  const n = Math.round(10 + r / 9);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + Math.random() * 0.4, d = Math.sqrt((i + 0.5) / n) * r * 0.92;
    specks.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.9, s: 0.5 + Math.random() * 0.9, ph: Math.random() * TAU, sp: 2 + Math.random() * 4 });
  }
  const links = [];
  for (let i = 0; i < specks.length; i += 3) { const j = (i + 5) % specks.length; if (Math.hypot(specks[i].x - specks[j].x, specks[i].y - specks[j].y) < r * 0.75) links.push([specks[i], specks[j]]); }
  const fadeK = (e) => Math.min(1, Math.max(0, (e.t - delay) * 4)) * Math.min(1, (life - e.t) * 1.6);
  return spawnEffect(world, { x, y, life, topLayer: true, data: { tick: delay + opts.firstTick }, update(e, w, dt) {
    if (e.t < delay) return;
    e.data.tick -= dt;
    if (e.data.tick <= 0) {
      e.data.tick += opts.tick;
      for (const en of w.enemiesInRadius(x, y, r)) {
        if (!liveA(en)) continue;
        dealDamage(w, en, dps * opts.tick, { source: p, kind: 'holy', isDot: true, crit: false, aoe: true, isSkill: !opts.ult, isUlt: !!opts.ult, noFx: true, silent: true });
      }
    }
    if (Math.random() < dt * (6 + r / 30)) {
      const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r;
      w.particles.emit(Math.random() < 0.5 ? 'mote' : 'magic', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9 - 6, { n: 1, colors: cols(F), size: 0.8 });
    }
  }, ground(e, ctx) {
    const k = fadeK(e);
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha *= k;
    ctx.fillStyle = rgba(F.dark, 0.22);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(F.main, 0.1 + 0.03 * Math.sin(e.t * 3));
    ctx.beginPath(); ctx.arc(x, y, r * 0.96, 0, TAU); ctx.fill();
    ctx.restore();
    zoneDisc(ctx, x, y, r, F.main, 0.8 * k, 4);
  }, render(e, ctx) {
    const k = fadeK(e);
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.silver || F.main, 0.22 * k); ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const [a, b] of links) { ctx.moveTo(a.x, a.y - 4); ctx.lineTo(b.x, b.y - 4); }
    ctx.stroke();
    for (const s of specks) {
      const tw = 0.45 + 0.55 * Math.sin(e.t * s.sp + s.ph) ** 2, rr = (4 + 6 * tw) * s.s;
      ctx.fillStyle = rgba(tw > 0.7 ? '#ffffff' : F.main, 0.85 * k * tw);
      starPath(ctx, s.x, s.y - 4, rr, 0.2, 4, 0); ctx.fill();
      if (tw > 0.8) glow(ctx, s.x, s.y - 4, rr * 3, F.main, 0.35 * k);
    }
    ctx.restore();
  }, lights(e, L) {
    const k = fadeK(e);
    if (k > 0) L.add(x, y - 20, r * 1.6, { color: F.main, intensity: 0.7 * k, glow: 0.35, flicker: 0.08 });
  }, end(e, w) { if (w.removeLightSource) w.removeLightSource(src); } });
}

// ------------------------------------------------------------------ Starfall helpers
function starfallPoint(world, p, aim, b) {
  const exact = p.aimMode === 'mouse' || (p.input && p.input.aimDist != null);
  if (!exact) {
    const c = densestSpot(world, p, b.r, b.reach);
    if (c) return reach(p, c.x, c.y, b.reach);
  }
  return reach(p, aim.x, aim.y, b.reach);
}
/** n landing spots inside r: snapped onto monsters ~half of the time, otherwise a jittered golden-angle spread. */
function starSpots(world, x, y, r, n, hitR) {
  const foes = world.enemiesInRadius(x, y, r).filter(live);
  const out = [];
  for (let i = 0; i < n; i++) {
    let q = null;
    if (foes.length && i % 2 === 0) {
      const t = foes[(i / 2 + rng.int(0, foes.length - 1)) % foes.length];
      q = { x: t.x + rng.range(-22, 22), y: t.y + rng.range(-14, 14) };
    } else {
      const a = i * 2.39996 + rng.range(-0.3, 0.3), d = Math.sqrt((i + 0.5) / n) * (r - hitR * 0.35);
      q = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.9 };
    }
    out.push(q);
  }
  return out;
}

// ------------------------------------------------------------------ Constellation helpers
/** 5 constellation points around (x, y): monster groups inside r first (kept apart), then a pentagon around the aim. */
function constellation(world, p, x, y, b, angle) {
  const pts = [], minSep = b.hitR * 1.1;
  const cand = world.enemiesInRadius(x, y, b.r).filter(live)
    .map((e) => ({ e, w: weight(world, e.x, e.y, b.hitR) }))
    .sort((a, c) => c.w - a.w);
  for (const { e } of cand) {
    if (pts.length >= b.stars) break;
    const c = groupCenter(world, e.x, e.y, b.hitR * 0.8);
    const d = Math.hypot(c.x - x, c.y - y), q = d > b.r ? { x: x + (c.x - x) / d * b.r, y: y + (c.y - y) / d * b.r } : c;
    if (pts.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < minSep)) continue;
    pts.push(q);
  }
  for (let i = 0; pts.length < b.stars && i < b.stars * 3; i++) {
    const a = angle + (i % b.stars) * (TAU / b.stars) + (i >= b.stars ? 0.5 : 0) + rng.range(-0.15, 0.15);
    const d = b.r * (i % 2 ? 0.58 : 0.82);
    const q = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.86 };
    if (pts.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < minSep * 0.9)) continue;
    pts.push(q);
  }
  while (pts.length < b.stars) { const a = rng.angle(), d = rng.range(0.4, 0.9) * b.r; pts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.86 }); }
  // order by angle so the light lines trace a closed constellation
  pts.sort((a, c) => Math.atan2(a.y - y, a.x - x) - Math.atan2(c.y - y, c.x - x));
  return pts.map((q) => ({ x: q.x, y: q.y, rot: Math.random() * TAU, boom: false }));
}

/** Big Nova detonation: pillar of starlight, giant flare, rings, sparkles, shake. */
function novaBoom(w, p, s, b, F, last) {
  const hs = hitCircle(w, p, s.x, s.y, b.hitR, b.dmg, { kind: 'holy', stun: b.stun, knockback: TN('sora', 'ult', 'knockback'), isUlt: true, heavy: last });
  for (const t of hs) impactFx(w, t.x, t.y - t.height * 0.5, F.main, 1.1);
  if (hs.length) w.hitstop(last ? 0.06 : 0.025);
  starImpact(w, s.x, s.y, F, 1.7);
  w.fx.ring(s.x, s.y, 20, b.hitR * 1.2, F.silver || F.main, 0.4, 10);
  w.fx.light(s.x, s.y - 40, b.hitR * 3, F.main, 0.5, 1.1);
  w.shake(last ? 10 : 6, 0.22);
  sfx(w, 'explosion', s.x, { pitch: 1.5 + Math.random() * 0.15, vol: 0.55 }); sfx(w, 'holy', s.x, { pitch: 1.2 + Math.random() * 0.3, vol: 0.6 });
  if (hs.length >= 3) w.fx.sticker(s.x, s.y - 170, 'STUNNED!', F.main);
  const life = 0.5;
  spawnEffect(w, { x: s.x, y: s.y + 8, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, fade = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // light pillar from the sky
    const pw = 46 * (1 - k * 0.6);
    const grd = ctx.createLinearGradient(0, s.y - 700, 0, s.y);
    grd.addColorStop(0, rgba(F.main, 0)); grd.addColorStop(0.7, rgba(F.main, 0.45 * fade)); grd.addColorStop(1, rgba('#ffffff', 0.8 * fade));
    ctx.fillStyle = grd; ctx.fillRect(s.x - pw / 2, s.y - 700, pw, 700);
    ctx.fillStyle = rgba('#ffffff', 0.6 * fade); ctx.fillRect(s.x - pw * 0.15, s.y - 700, pw * 0.3, 700);
    ctx.restore();
  } });
}

export const ABILITIES_V4 = {
  // ------------------------------------------------------------------ Sora (Star Mage)
  sora_basic: { cast(world, p, aim) {
    const b = S(p).basic, n = p.stats.projectiles || 1, F = p.hero.fx;
    const fan = (n - 1) * TN('sora', 'basic', 'fanDeg') * DEG;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0);
      shoot(world, p, a, { style: 'star', speed: b.speed, dmg: b.dmg, homing: b.homing, homingRange: TN('sora', 'basic', 'homingRange'), color: F.main, core: F.core, streak: F.alt,
        glow: 110, kind: 'holy', life: b.range / b.speed, radius: TN('sora', 'basic', 'boltR'),
        onHit(w, t, pr) { impactFx(w, pr.x, pr.y - pr.z, F.main, 0.75); w.particles.burst('spark', pr.x, pr.y - pr.z, 4, { colors: cols(F), speed: 0.8 }); } });
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.8);
    world.particles.burst('spark', m.x, m.y - m.z, 3, { colors: cols(F), speed: 0.6 });
    sfx(world, 'holy', p.x, { vol: 0.32, pitch: 1.75 + Math.random() * 0.2 });
  } },

  sora_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    const c = starfallPoint(world, p, aim, b), x = c.x, y = c.y;
    const n = rng.int(b.count, b.countMax);
    const spots = starSpots(world, x, y, b.r, n, b.hitR);
    const step = b.fall / n, t0 = b.tel * TN('sora', 'skill', 'firstStarK');
    const lastLand = t0 + (n - 1) * step + b.drop;
    const m = handPos(p, -Math.PI / 2), sx = m.x, sy = m.y - m.z;
    muzzleFx(world, sx, sy, -Math.PI / 2, F.main, 1.2);
    world.particles.burst('holy', sx, sy, 10, { colors: cols(F), r: 14 });
    sfx(world, 'holy', p.x, { pitch: 1.35, vol: 0.7 }); sfx(world, 'blessing', p.x, { pitch: 1.5, vol: 0.4 });
    // a bright star shoots up from the staff into the sky
    spawnEffect(world, { x: sx, y: m.y, life: 0.32, topLayer: true, render(e, ctx) {
      const k = e.t / 0.32, yy = sy - easeOutCubic(k) * 760;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(F.main, 0.7 * (1 - k)); ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(sx, yy + 180); ctx.lineTo(sx, yy); ctx.stroke();
      ctx.restore();
      drawStar(ctx, sx, yy, 12, e.t * 12, F, 1 - k * 0.5);
    } });
    // zone: dashed star ring for the whole rain (the hero-colour telegraph circles mark each star)
    const zoneLife = lastLand + 0.2;
    spawnEffect(world, { x, y, life: zoneLife, ground(e, ctx) {
      const k = Math.min(1, e.t * 6) * Math.min(1, (zoneLife - e.t) * 4);
      ctx.save(); ctx.globalAlpha *= 0.7 * k; ctx.setLineDash([16, 12]); ctx.lineDashOffset = -e.t * 70;
      ctx.lineWidth = 4; ctx.strokeStyle = F.main;
      ctx.beginPath(); ctx.arc(x, y, b.r, 0, TAU); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.globalAlpha *= 0.55 * k; ctx.fillStyle = F.alt;
      for (let i = 0; i < 10; i++) { const a = e.t * 0.9 + (i * TAU) / 10; starPath(ctx, x + Math.cos(a) * (b.r - 2), y + Math.sin(a) * (b.r - 2), 7, 0.45, 5, a); ctx.fill(); }
      ctx.restore();
    }, lights(e, L) { L.add(x, y, b.r * 1.3, { color: F.main, intensity: 0.3, glow: 0.2 }); } });
    // the rain: each star = telegraph (r hitR) + falling streak, then damage + impact
    spawnEffect(world, { x, y, life: lastLand + 0.05, data: { n: 0 }, update(e, w) {
      const d = e.data;
      while (d.n < n && e.t >= t0 + d.n * step) {
        const q = spots[d.n++], first = d.n === 1;
        w.fx.telegraphCircle(q.x, q.y, b.hitR, b.drop, { color: F.main, team: 'player', alpha: 0.85, onDone(w2) {
          const hs = hitCircle(w2, p, q.x, q.y, b.hitR, b.dmg, { kind: 'holy', knockback: TN('sora', 'skill', 'knockback'), isSkill: true });
          if (hs.length) { w2.hitstop(0.02); for (const t of hs) impactFx(w2, t.x, t.y - t.height * 0.5, F.alt, 0.8); }
          starImpact(w2, q.x, q.y, F, 1);
          w2.shake(3, 0.12);
          sfx(w2, 'ice', q.x, { vol: 0.4, pitch: 1.6 + Math.random() * 0.3 });
          if (first) sfx(w2, 'explosion', q.x, { vol: 0.35, pitch: 1.7 });
        } });
        fallingStar(w, q.x, q.y, b.drop, F, 1);
      }
    } });
    // the starlit ground: starts with the first star, keeps glowing groundDur s after the last one
    starlitField(world, p, x, y, b.r, lastLand + b.groundDur, b.groundDps, F, { delay: t0 + b.drop, tick: TN('sora', 'skill', 'fieldTick'), firstTick: TN('sora', 'skill', 'fieldFirstTick'), lightPad: TN('sora', 'skill', 'fieldLightPad') });
  } },

  sora_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, x = p.x, y = p.y;
    const stars = constellation(world, p, x, y, b, aim.angle);
    const N = stars.length, per = b.draw / N;
    const boomAt = (i) => b.draw + b.tel + i * b.gap;
    const total = boomAt(N - 1) + 0.25;
    sfx(world, 'holy', x, { pitch: 0.9, vol: 0.8 }); sfx(world, 'blessing', x, { pitch: 1.25, vol: 0.6 });
    world.fx.flashScreen(F.main, 0.22, 0.12);
    world.fx.ring(x, y, 30, b.r, F.main, 0.5, 10);
    world.particles.burst('holy', x, y - 70, 24, { colors: cols(F), r: 50 });
    stars.forEach((s, i) => {
      s.at = i * per;
      world.fx.telegraphCircle(s.x, s.y, b.hitR, boomAt(i) - s.at, { color: F.main, team: 'player', alpha: 0.5 });
    });
    spawnEffect(world, { x, y, life: total, topLayer: true, data: { n: 0 }, update(e, w) {
      const d = e.data;
      while (d.n < N && e.t >= boomAt(d.n)) {
        const s = stars[d.n++];
        s.boom = true;
        novaBoom(w, p, s, b, F, d.n === N);
      }
      if (Math.random() < 0.5) { const s = stars[Math.floor(Math.random() * N)]; if (!s.boom && e.t > s.at) w.particles.emit('spark', s.x, s.y - 40, { n: 1, colors: cols(F), speed: 0.4 }); }
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (total - e.t) * 4);
      zoneDisc(ctx, x, y, b.r, F.main, 0.55 * k, 3);
    }, render(e, ctx) {
      const t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      // light lines between consecutive stars (closed loop), drawn as each star appears
      for (let i = 0; i < N; i++) {
        const a = stars[i], c = stars[(i + 1) % N];
        const g = Math.min(1, Math.max(0, (t - (i + 1) * per) / per));
        if (g <= 0 || (a.boom && c.boom)) continue;
        const fade = a.boom || c.boom ? 0.45 : 1;
        const ex = a.x + (c.x - a.x) * g, ey = a.y + (c.y - a.y) * g;
        ctx.strokeStyle = rgba(F.main, 0.35 * fade); ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(a.x, a.y - 40); ctx.lineTo(ex, ey - 40); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.9 * fade); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a.x, a.y - 40); ctx.lineTo(ex, ey - 40); ctx.stroke();
        // a spark runs along the line
        const u = (t * 1.6 + i * 0.3) % 1;
        glow(ctx, a.x + (ex - a.x) * u, a.y - 40 + (ey - a.y) * u, 16, F.alt, 0.7 * fade);
      }
      ctx.restore();
      for (const s of stars) {
        if (s.boom || t < s.at) continue;
        const k = Math.min(1, (t - s.at) / 0.18), pop = 0.6 + 0.4 * easeOutBack(k);
        const charge = Math.max(0, (t - (b.draw)) / Math.max(0.01, b.tel + stars.indexOf(s) * b.gap));
        const sy = s.y - 40 - Math.sin(t * 4 + s.rot) * 4;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, s.x, sy, 70 + 30 * Math.min(1, charge), F.main, 0.45 * k);
        ctx.strokeStyle = rgba(F.alt, 0.6 * k); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s.x, sy, 30 + 6 * Math.sin(t * 6 + s.rot), 0, TAU); ctx.stroke();
        ctx.restore();
        drawStar(ctx, s.x, sy, (21 + 9 * Math.min(1, charge)) * pop, s.rot + t * 2.5, F, k);
      }
    }, lights(e, L) {
      for (const s of stars) if (!s.boom && e.t >= s.at) L.add(s.x, s.y - 40, 190, { color: F.main, intensity: 0.75, glow: 0.45 });
      L.add(x, y, b.r * 1.2, { color: F.main, intensity: 0.3, glow: 0.2 });
    } });
    // the field glows after the last detonation (light for Courage + gentle starlight damage)
    starlitField(world, p, x, y, b.r, boomAt(N - 1) + b.fieldDur, b.fieldDps, F, { delay: boomAt(0), ult: true, tick: TN('sora', 'ult', 'fieldTick'), firstTick: TN('sora', 'ult', 'fieldFirstTick'), lightPad: TN('sora', 'ult', 'fieldLightPad') });
  } },
};
