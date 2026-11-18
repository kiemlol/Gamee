// V5 hero abilities (ขุนพล): Thorgar (dwarf Gunner), Rei (Thief / assassin), Milo (Merchant). Same contract as
// abilities.js (merged into ABILITIES there): { cast(world, player, aim) } called on the strike frame. Numbers live in
// HEROES.<id>.stats (data/heroes.js); damage goes through combat.js, so ATK / level / gear scale everything.
//   thorgar_basic  Hand Cannon   HeroProjectile style 'cannonball' (abilities_fx.js) + muzzle blast, black-powder smoke,
//                                recoil; Blast Radius trait: bursts on impact (splashR, 50 % to the others nearby).
//   thorgar_skill  Double Tap    two cannon shots `gap` s apart (the 2nd follows the current aim).
//   thorgar_ult    Powder Keg    a keg is lobbed onto the aim point (stick / auto aim = densest cluster), lands, and its
//                                fuse burns for `fuse` s: flashing fuse spark, red telegraph ring (r) and a big 3-2-1
//                                countdown. BOOM (dmg + knockback + stun), smoke column, then burning ground (fireR,
//                                fireDps ticks, registered with world.addLightSource = light for Courage at night).
//   rei_basic      Twin Daggers  two very fast slashes (`hits`, `gap` s apart, alternating sides).
//   rei_skill      Twin Fang     dash (dist, i-frames, afterimages) to the monster in the aim cone, then 2 strikes that
//                                are always CRITICAL (big red numbers, 'CRITICAL!' sticker).
//   rei_ult        Vanish        `dur` s stealth: p.vanishT (player.js draws him faded; combat.js ignores every hit and
//                                debuff; enemy.js pickTarget skips him) + p.untargetable (area hits / projectiles pass
//                                through) + buffs dmg / aspd. Smoke bomb on cast and on reveal.
//   milo_basic     Coin Toss     HeroProjectile style 'coin', ricochets once (bounce x dmg) to a monster near the target.
//   milo_skill     Bargain Bag   a coin sack lobbed onto the aim point (<= reach): bursts (r) with big outward knockback.
//   milo_ult       Golden Rain   (ultTarget) `count` coins rain over `dur` s inside the area (each r, dmg); allies inside
//                                the zone get buffs.dmg = buff for buffDur s (refreshed while they stay inside).
// Milo's bird Pip lives in companion.js (not an ability).
import { spawnEffect } from './entity.js';
import { hitCircle, hitArc, dealDamage, areaFoe } from './combat.js';
import { rng, easeOutCubic, easeOutBack } from '../core/math.js';
import { glow, rgba, starPath, text, drawShadow, shade } from '../core/render.js';
import { HeroProjectile, muzzleFx, impactFx, zoneDisc, sfx, handPos, smokeFx, slashFx, floatLabel, explosionFx } from './abilities_fx.js';
import { densestSpot } from './abilities_v4.js';
import { TN } from './kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const live = (e) => !e.dead && !e._killed && !e.untargetable && e.hp > 0;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const chestY = (p) => p.y - p.height * 0.42;

function shoot(world, p, a, o) {
  const m = handPos(p, a);
  return world.add(new HeroProjectile(Object.assign({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p }, o)));
}
function reach(p, x, y, max) {
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
  if (d <= max) return { x, y };
  return { x: p.x + (dx / d) * max, y: p.y + (dy / d) * max };
}
/** Aim point for a placed ability: exact for mouse / CPU aim, else the densest monster cluster within `max`. */
function placePoint(world, p, aim, r, max) {
  const exact = p.aimMode === 'mouse' || (p.input && p.input.aimDist != null);
  if (!exact) {
    const c = densestSpot(world, p, r, max);
    if (c) return reach(p, c.x, c.y, max);
  }
  return reach(p, aim.x, aim.y, max);
}
function buff(world, a, key, v, t, label, color) {
  const b = a.buffs && a.buffs[key];
  if (!b) return false;
  const fresh = !(b.t > 0 && b.v >= v);
  b.v = Math.max(b.t > 0 ? b.v : 0, v); b.t = Math.max(b.t, t);
  if (label && fresh) floatLabel(world, a, label, color);
  return true;
}
/** Teardrop flame (tip up) with its round base centred at (x, y). */
function flame(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.bezierCurveTo(x + w * 0.35, y - h * 0.55, x + w * 1.15, y - h * 0.32, x + w, y);
  ctx.arc(x, y, w, 0, Math.PI);
  ctx.bezierCurveTo(x - w * 1.15, y - h * 0.32, x - w * 0.35, y - h * 0.55, x, y - h);
  ctx.fill();
}

// ================================================================== Thorgar helpers
/** Hand-cannon discharge: big muzzle flash, sparks, billowing black-powder smoke, recoil, camera kick, light. */
function cannonBlast(world, p, a, power) {
  const m = handPos(p, a), ca = Math.cos(a), sa = Math.sin(a), F = p.hero.fx;
  const mx = m.x + ca * 16, my = m.y - m.z + sa * 8;
  muzzleFx(world, mx, my, a, F.alt, 0.85 + 0.25 * power);
  muzzleFx(world, mx + ca * 14, my + sa * 6, a, '#ffffff', 0.35 + 0.15 * power);
  world.particles.burst('spark', mx + ca * 16, my, Math.round(6 + 4 * power), { colors: [F.alt, F.main, '#ffffff'], speed: 1.6, r: 8 });
  world.particles.burst('ember', mx + ca * 10, my, 3, { r: 10 });
  smokeFx(world, m.x + ca * 26, m.y + sa * 18, m.z, a, 1.15 * power, { n: 8 });
  p.recoilT = 0.18; p.recoilPx = Math.min(20, 11 * power);
  if (world.camera && world.camera.kick) world.camera.kick(-ca, -sa, 4 + 3 * power);
  world.fx.light(mx, my, 220 * Math.sqrt(power), F.alt, 0.14, 0.8);
  sfx(world, 'explosion', p.x, { pitch: 2.3 + Math.random() * 0.2, vol: 0.32 * power });
  sfx(world, 'hit_heavy', p.x, { pitch: 1.2, vol: 0.3 });
}
/** Small cannonball burst: orange flash ring, fire puffs, debris, a little shake (cosmetic). */
function ballBurst(w, x, y, r, F, size = 1) {
  w.fx.ring(x, y, 8, r * 1.05, F.main, 0.26, 6 * size);
  w.fx.light(x, y - 24, r * 3, F.main, 0.22, 0.9);
  w.particles.burst('fire', x, y - 14, Math.round(6 * size), { r: r * 0.35, speed: 0.9 });
  w.particles.burst('smoke', x, y - 20, Math.round(2 + 2 * size), { r: r * 0.3 });
  w.particles.burst('debris', x, y - 4, Math.round(3 * size), { r: r * 0.25 });
  w.shake(2.5 + 1.5 * size, 0.1);
  const life = 0.26;
  spawnEffect(w, { x, y: y + 4, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, g = easeOutCubic(k);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y - 20, r * (0.7 + 0.6 * g), F.main, 0.7 * (1 - k));
    glow(ctx, x, y - 20, r * 0.5 * (1 - k * 0.5), '#ffffff', 0.6 * (1 - k));
    ctx.restore();
  } });
}
/** One cannonball (basic / Double Tap). Blast Radius: on a hit it bursts, splashing the others nearby. */
function cannonball(world, p, a, o) {
  const F = p.hero.fx, T = p.hero.trait || {}, splash = T.splash != null ? T.splash : 0.5;
  return shoot(world, p, a, { style: 'cannonball', speed: o.speed, dmg: o.dmg, color: F.main, size: o.size || 1.2, glow: 120, kind: 'phys',
    life: o.range / o.speed, radius: o.radius, knockback: o.knockback, hitOpts: o.hitOpts || null,
    onHit(w, t, pr) {
      const x = t.x, y = t.y;
      impactFx(w, x, t.y - t.height * 0.5, F.alt, 1.1 * (o.size || 1));
      ballBurst(w, x, y, o.splashR, F, o.size || 1);
      const ex = new Set([t]);
      hitCircle(w, p, x, y, o.splashR, o.dmg * splash, Object.assign({ kind: 'phys', knockback: o.splashKb, exclude: ex, noFx: false }, o.hitOpts || {}));
      sfx(w, 'explosion', x, { pitch: 2.0 + Math.random() * 0.3, vol: 0.28 });
    },
    onExpire(w, pr) { if (!pr.hits || !pr.hits.size) { w.particles.burst('dust', pr.x, pr.y, 4, { r: 10 }); w.fx.decal(pr.x, pr.y, 16, 'rgba(30,20,10,0.35)', 1.5); } } });
}

/** A wooden powder keg with iron bands, a red stripe and a burning fuse (fuseK 1 = full fuse .. 0). */
function drawKeg(ctx, x, y, s, t, fuseK, F, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  const w = 26, h = 34;
  ctx.lineWidth = 3; ctx.strokeStyle = '#2a1608';
  // body
  const g = ctx.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, '#5a3414'); g.addColorStop(0.45, '#b07a3a'); g.addColorStop(1, '#5a3414');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-w * 0.8, -h); ctx.lineTo(w * 0.8, -h); ctx.quadraticCurveTo(w * 1.1, -h / 2, w * 0.8, 0); ctx.lineTo(-w * 0.8, 0); ctx.quadraticCurveTo(-w * 1.1, -h / 2, -w * 0.8, -h);
  ctx.fill(); ctx.stroke();
  // staves
  ctx.strokeStyle = 'rgba(42,22,8,0.55)'; ctx.lineWidth = 1.6;
  for (const sx of [-0.45, 0, 0.45]) { ctx.beginPath(); ctx.moveTo(sx * w, -h + 2); ctx.quadraticCurveTo(sx * w * 1.15, -h / 2, sx * w, -2); ctx.stroke(); }
  // red stripe + iron bands
  ctx.fillStyle = '#c8302a'; ctx.fillRect(-w * 0.98, -h * 0.58, w * 1.96, h * 0.16);
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(-w * 0.86, -h * 0.9, w * 1.72, 4); ctx.fillRect(-w * 0.86, -h * 0.16, w * 1.72, 4);
  // lid
  ctx.fillStyle = '#7a4a1c'; ctx.beginPath(); ctx.ellipse(0, -h, w * 0.8, 6, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#2a1608'; ctx.stroke();
  // fuse (curls up from the lid, shortening as it burns)
  const L = 6 + 26 * Math.max(0, fuseK);
  const fx = 4 + Math.sin(L * 0.15) * 6, fy = -h - L;
  ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -h - 2); ctx.quadraticCurveTo(-8, -h - L * 0.6, fx, fy); ctx.stroke();
  ctx.restore();
  // spark at the fuse tip (screen space, additive, flashing)
  const sx2 = x + fx * s, sy2 = y + fy * s, fl = 0.6 + 0.4 * Math.sin(t * 40);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glow(ctx, sx2, sy2, 34 * s * (0.8 + 0.4 * fl), F.alt, 0.9);
  ctx.fillStyle = rgba('#ffffff', 0.9 * fl);
  starPath(ctx, sx2, sy2, 12 * s * (0.7 + 0.5 * fl), 0.25, 6, t * 9); ctx.fill();
  ctx.restore();
  return { x: sx2, y: sy2 };
}

/** Burning ground after the keg: flame tongues, embers, hot glow; dps ticks (0.5 s, no crits); light for Courage. */
function fireField(world, p, x, y, r, life, dps, F) {
  const tickI = TN('thorgar', 'ult', 'fireTick');
  const src = world.addLightSource ? world.addLightSource({ x, y, r: r + 50, life, visual: false, color: F.main }) : null;
  const tongues = [];
  const n = Math.round(14 + r / 12);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + Math.random() * 0.5, d = Math.sqrt((i + 0.5) / n) * r * 0.92;
    tongues.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.9, ph: Math.random() * TAU, sp: 6 + Math.random() * 6, s: 0.55 + Math.random() * 0.7 });
  }
  tongues.sort((a, c) => a.y - c.y);
  const fade = (e) => Math.min(1, e.t * 5) * Math.min(1, (life - e.t) * 1.4);
  return spawnEffect(world, { x, y, life, topLayer: true, data: { tick: TN('thorgar', 'ult', 'fireFirstTick') }, update(e, w, dt) {
    e.data.tick -= dt;
    if (e.data.tick <= 0) {
      e.data.tick += tickI;
      for (const en of w.enemiesInRadius(x, y, r)) {
        if (!liveA(en)) continue;
        dealDamage(w, en, dps * tickI, { source: p, kind: 'fire', isDot: true, crit: false, aoe: true, isUlt: true, noFx: true, color: '#ffa04a' });
      }
    }
    if (Math.random() < dt * 26) {
      const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r;
      w.particles.emit(Math.random() < 0.55 ? 'fire' : 'ember', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9 - 6, { n: 1, size: 0.8, speed: 0.5 });
    }
    if (Math.random() < dt * 2) sfx(w, 'fire', x, { vol: 0.14, pitch: 0.7 + Math.random() * 0.3 });
  }, ground(e, ctx) {
    const k = fade(e);
    ctx.save();
    ctx.fillStyle = rgba('#2a0e04', 0.35 * k);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, rgba(F.alt, 0.32 * k)); g.addColorStop(0.6, rgba(F.main, 0.2 * k)); g.addColorStop(1, rgba(F.main, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    // glowing cracks
    ctx.strokeStyle = rgba(F.alt, (0.45 + 0.2 * Math.sin(e.t * 7)) * k); ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const a = i * (TAU / 9) + 0.3;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.15, y + Math.sin(a) * r * 0.13);
      ctx.lineTo(x + Math.cos(a + 0.18) * r * 0.5, y + Math.sin(a + 0.18) * r * 0.45);
      ctx.lineTo(x + Math.cos(a - 0.05) * r * 0.85, y + Math.sin(a - 0.05) * r * 0.78);
      ctx.stroke();
    }
    ctx.restore();
    zoneDisc(ctx, x, y, r, F.main, 0.75 * k, 4);
  }, render(e, ctx) {
    const k = fade(e);
    if (k <= 0) return;
    ctx.save();
    for (const q of tongues) {
      const fl = 0.55 + 0.45 * Math.sin(e.t * q.sp + q.ph), wv = (10 + 4 * fl) * q.s, hv = (30 + 42 * fl) * q.s;
      ctx.globalAlpha = 0.85 * k;
      ctx.fillStyle = rgba(F.main, 0.9); flame(ctx, q.x, q.y, wv, hv);
      ctx.fillStyle = rgba(F.alt, 0.95); flame(ctx, q.x, q.y + wv * 0.15, wv * 0.55, hv * 0.62);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, q.x, q.y - hv * 0.35, wv * 2.6, F.main, 0.35 * k);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }, lights(e, L) {
    L.add(x, y - 20, r * 1.8, { color: F.main, intensity: 0.85 * fade(e), glow: 0.4, flicker: 0.25 });
  }, end(e, w) { if (src && w.removeLightSource) w.removeLightSource(src); } });
}

/** Powder keg: throw arc -> landed keg with fuse + countdown + red ring -> explosion -> fire field. */
function powderKeg(world, p, x, y, b, F) {
  const m = handPos(p, Math.atan2(y - p.y, x - p.x)), x0 = m.x, y0 = m.y, z0 = m.z;
  const T0 = b.throwT, T1 = b.throwT + b.fuse, peak = 150 + Math.hypot(x - p.x, y - p.y) * 0.18;
  const red = F.red || '#ff3a2a';
  // red telegraph ring for the whole fuse (monster-readable "get out" ring, hero side)
  world.fx.telegraphCircle(x, y, b.r, T1, { color: red, team: 'player', alpha: 0.85 });
  sfx(world, 'dash', p.x, { pitch: 0.7, vol: 0.5 });
  const st = { landed: false, boom: false, num: 4 };
  spawnEffect(world, { x, y, life: T1 + 0.02, topLayer: true, data: st, update(e, w, dt) {
    const d = e.data;
    if (!d.landed && e.t >= T0) {
      d.landed = true;
      w.particles.burst('dust', x, y, 10, { r: 26 });
      w.fx.ring(x, y, 10, 70, '#c8a878', 0.25, 5);
      w.shake(3, 0.12);
      sfx(w, 'hit_heavy', x, { pitch: 0.7, vol: 0.5 });
    }
    if (d.landed) {
      const left = Math.ceil(T1 - e.t);
      if (left !== d.num && left >= 1 && left <= 3) {
        d.num = left; d.numT = e.t;
        sfx(w, 'ui_card', x, { pitch: 1.6 - left * 0.15, vol: 0.5 });
        w.fx.ring(x, y, b.r * 0.2, b.r, red, 0.35, 5);
      }
      if (Math.random() < dt * 30) w.particles.emit('spark', x + 6, y - 74, { n: 1, colors: [F.alt, '#ffffff', F.main], speed: 0.6 });
      if (Math.random() < dt * 6) w.particles.emit('smoke', x + 6, y - 80, { n: 1, size: 0.4 });
    }
  }, ground(e, ctx) {
    if (!st.landed) return;
    const k = Math.min(1, (e.t - T0) / (T1 - T0)), pulse = 0.5 + 0.5 * Math.sin(e.t * (8 + 18 * k));
    ctx.save();
    ctx.fillStyle = rgba(red, 0.08 + 0.1 * pulse * k);
    ctx.beginPath(); ctx.arc(x, y, b.r, 0, TAU); ctx.fill();
    ctx.setLineDash([22, 14]); ctx.lineDashOffset = -e.t * 90;
    ctx.lineWidth = 5; ctx.strokeStyle = rgba(red, 0.55 + 0.4 * pulse);
    ctx.beginPath(); ctx.arc(x, y, b.r * (1 - 0.04 * pulse), 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    // inner shrinking ring = time left
    ctx.lineWidth = 3; ctx.strokeStyle = rgba('#ffd04a', 0.7);
    ctx.beginPath(); ctx.arc(x, y, Math.max(6, b.r * (1 - k)), 0, TAU); ctx.stroke();
    ctx.restore();
  }, render(e, ctx) {
    if (!st.landed) {
      const k = Math.min(1, e.t / T0), kk = easeOutCubic(k);
      const kx = x0 + (x - x0) * k, ky = y0 + (y - y0) * kk, kz = z0 * (1 - k) + 4 * peak * k * (1 - k);
      drawShadow(ctx, kx, ky, 22, 8, 0.35);
      drawKeg(ctx, kx, ky - kz + 18, 0.9, e.t, 1, F, e.t * 10 * (p.facing || 1));
      return;
    }
    const k = Math.min(1, (e.t - T0) / (T1 - T0));
    drawShadow(ctx, x, y, 30, 10, 0.4);
    const shake = k > 0.66 ? Math.sin(e.t * 70) * 2.5 * (k - 0.66) * 3 : 0;
    drawKeg(ctx, x + shake, y, 1.15, e.t, 1 - k, F);
    // countdown number (pops each second)
    const num = st.num <= 3 ? st.num : 3, age = e.t - (st.numT || T0);
    const pop = age < 0.18 ? 0.5 + 0.5 * easeOutBack(age / 0.18) : 1, flash = 0.5 + 0.5 * Math.sin(e.t * 24);
    ctx.save(); ctx.translate(x, y - 150 - Math.min(14, age * 30)); ctx.scale(pop, pop);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 70, red, 0.35 + 0.25 * flash); ctx.globalCompositeOperation = 'source-over';
    text(ctx, String(num), 0, 0, { size: 84, color: num === 1 ? (flash > 0.5 ? '#ffffff' : '#ff4a3a') : '#ffd04a', stroke: '#3a0a04', sw: 10 });
    ctx.restore();
  }, lights(e, L) {
    if (st.landed) L.add(x, y - 70, 180, { color: F.alt, intensity: 0.7, glow: 0.4, flicker: 0.4 });
  }, end(e, w) {
    // ---- BOOM
    const hs = hitCircle(w, p, x, y, b.r, b.dmg, { kind: 'fire', knockback: b.knockback, stun: b.stun, isUlt: true, heavy: true });
    for (const t of hs) impactFx(w, t.x, t.y - t.height * 0.5, F.alt, 1.4);
    explosionFx(w, x, y, b.r, F, 2.4);
    w.fx.ring(x, y, 30, b.r * 1.35, '#ffffff', 0.32, 14);
    w.fx.ring(x, y, 20, b.r * 1.1, red, 0.45, 10);
    w.fx.flashScreen(F.alt, 0.25, 0.35);
    w.fx.light(x, y - 60, b.r * 3.4, F.main, 0.8, 1.2);
    w.particles.burst('fire', x, y - 40, 34, { r: b.r * 0.5, speed: 1.7 });
    w.particles.burst('debris', x, y - 10, 16, { r: b.r * 0.4 });
    smokeFx(w, x, y, 30, -Math.PI / 2, 2.4, { ring: true, n: 12, life: 1.5, sortBias: 20 });
    w.shake(16, 0.45); w.hitstop(0.08);
    sfx(w, 'explosion', x, { pitch: 0.75, vol: 1 }); sfx(w, 'thunder', x, { pitch: 0.8, vol: 0.6 });
    w.fx.sticker(x, y - 230, 'KA-BOOM!', F.main);
    if (hs.length >= 3) w.fx.sticker(x, y - 160, 'STUNNED!', F.alt);
    // mushroom of fire + smoke
    const life = 0.9;
    spawnEffect(w, { x, y: y + 10, life, topLayer: true, render(e2, ctx) {
      const k = e2.t / life, g = easeOutCubic(Math.min(1, k * 2)), fade = 1 - k;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const H = 260 * g;
      glow(ctx, x, y - H, 150 * (0.6 + 0.6 * g), F.main, 0.7 * fade);
      glow(ctx, x, y - H * 0.5, 90, F.alt, 0.6 * fade);
      ctx.fillStyle = rgba(F.alt, 0.5 * fade);
      ctx.beginPath(); ctx.ellipse(x, y - H * 0.5, 34 * (1 - k * 0.5), H * 0.5 + 10, 0, 0, TAU); ctx.fill();
      ctx.restore();
    } });
    fireField(w, p, x, y, b.fireR, b.fireDur, b.fireDps, F);
  } });
}

// ================================================================== Rei helpers
/** Thin shadow-steel slash pair (X cross) — crit strikes get a red edge. */
function daggerSlash(world, p, a, range, arc, F, flip, crit) {
  const ca = Math.cos(a), sa = Math.sin(a);
  slashFx(world, p.x + ca * 6, chestY(p) + sa * 8, a + (flip ? -0.25 : 0.25), range * 1.02, arc, crit ? F.crit : F.main, F.core,
    { flip, dur: crit ? 0.24 : 0.16, width: crit ? 0.3 : 0.24, edge: crit ? '#ff7a8a' : F.alt, solid: crit ? 'rgba(40,6,14,0.45)' : null });
}

// ================================================================== Milo helpers
/** A sack of coins with a red tie and a gold coin badge (cosmetic). */
function drawSack(ctx, x, y, s, rot, F) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.lineWidth = 3; ctx.strokeStyle = '#3a2410';
  ctx.fillStyle = F.bag || '#a0703c';
  ctx.beginPath(); ctx.ellipse(0, 4, 22, 20, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(-14, -26); ctx.lineTo(14, -26); ctx.lineTo(9, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c8302a'; ctx.fillRect(-11, -16, 22, 5);
  // coin badge
  ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(0, 6, 9, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#8a5a0a'; ctx.stroke();
  ctx.fillStyle = '#8a5a0a'; ctx.fillRect(-1.5, 1, 3, 10);
  ctx.restore();
}
/** Burst of physical gold coins flying out of a point (cosmetic, simple ballistics). */
function coinFountain(world, x, y, n, power, F) {
  const coins = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = (120 + Math.random() * 260) * power;
    coins.push({ x, y, z: 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, vz: 280 + Math.random() * 420 * power, s: 0.7 + Math.random() * 0.5, ph: Math.random() * TAU, rest: 0 });
  }
  const life = 1.3;
  return spawnEffect(world, { x, y, life, sortBias: 30, data: { coins }, update(e, w, dt) {
    for (const c of e.data.coins) {
      if (c.rest) { c.rest += dt; continue; }
      c.vz -= 1500 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      if (c.z <= 0) { c.z = 0; if (Math.abs(c.vz) > 160) { c.vz = -c.vz * 0.35; c.vx *= 0.5; c.vy *= 0.5; } else c.rest = 0.001; }
    }
  }, render(e, ctx) {
    const k = e.t / life, a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    ctx.save(); ctx.globalAlpha *= a;
    for (const c of e.data.coins) {
      const turn = Math.cos(e.t * 18 + c.ph), w = Math.max(0.2, Math.abs(turn)) * 8 * c.s;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 7 * c.s, 2.5 * c.s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = turn > 0 ? '#ffd23a' : '#e0a81e';
      ctx.beginPath(); ctx.ellipse(c.x, c.y - c.z - 6, w, 8 * c.s, 0, 0, TAU); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#8a5a0a'; ctx.stroke();
    }
    ctx.restore();
  } });
}
/** Gold coin pop on hit / landing. */
function coinPop(w, x, y, F, size = 1) {
  impactFx(w, x, y, F.main, 0.8 * size);
  w.particles.burst('spark', x, y, Math.round(4 + 3 * size), { colors: [F.main, '#fff6c0', '#ffffff'], speed: 0.9 });
}
/** Golden coin glyph drawn in world space (falling rain coin). */
function drawCoin(ctx, x, y, r, spin) {
  const turn = Math.cos(spin), w = Math.max(0.18, Math.abs(turn)) * r;
  ctx.fillStyle = turn > 0 ? '#ffd23a' : '#e0a81e';
  ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, TAU); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#8a5a0a'; ctx.stroke();
  if (w > r * 0.45) { ctx.fillStyle = '#fff4b0'; ctx.beginPath(); ctx.ellipse(x - w * 0.2, y - r * 0.25, w * 0.32, r * 0.28, 0, 0, TAU); ctx.fill(); }
}

// ================================================================== abilities
export const ABILITIES_V5 = {
  // ------------------------------------------------------------------ Thorgar (dwarf Gunner)
  thorgar_basic: { cast(world, p, aim) {
    const b = S(p).basic, n = p.stats.projectiles || 1;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * (n - 1) * TN('thorgar', 'basic', 'spreadDeg') * DEG : 0);
      cannonball(world, p, a, { speed: b.speed, dmg: b.dmg, range: b.range, knockback: b.knockback, splashR: b.splashR, size: 1.2, radius: TN('thorgar', 'basic', 'ballRadius'), splashKb: TN('thorgar', 'basic', 'splashKb') });
    }
    cannonBlast(world, p, aim.angle, 1);
  } },
  thorgar_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    const fire = (w, a, k) => {
      cannonball(w, p, a, { speed: b.speed, dmg: b.dmg, range: b.range, knockback: b.knockback, splashR: b.splashR, size: 1.45, radius: TN('thorgar', 'skill', 'ballRadius'), splashKb: TN('thorgar', 'skill', 'splashKb'), hitOpts: { isSkill: true, heavy: true } });
      cannonBlast(w, p, a, 1.5);
      w.fx.ring(p.x + Math.cos(a) * 50, p.y + Math.sin(a) * 26, 8, 70, F.alt, 0.2, 4);
      w.shake(6 + k * 2, 0.16);
    };
    fire(world, aim.angle, 0);
    p.poseF = 3; p.poseT = b.gap * (b.shots - 1) + 0.18;
    for (let i = 1; i < (b.shots || 2); i++) {
      spawnEffect(world, { x: p.x, y: p.y, life: b.gap * i, end(e, w) {
        if (p.downed || p.dead || p.out) return;
        p.poseF = 3; p.poseT = Math.max(p.poseT, 0.16);
        fire(w, p.aimAngle != null ? p.aimAngle : aim.angle, i);
        if (i === (b.shots || 2) - 1 && Math.random() < 0.35 && p.hero.voice && p.hero.voice.reload) p.say(p.hero.voice.reload, 1.3);
      } });
    }
  } },
  thorgar_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    const c = placePoint(world, p, aim, b.r * TN('thorgar', 'ult', 'aimClusterMul'), b.reach);
    p.poseF = 3; p.poseT = 0.3;
    const v = p.hero.voice;
    if (v && v.boom) p.say(v.boom, 1.6, true);
    powderKeg(world, p, c.x, c.y, b, F);
  } },

  // ------------------------------------------------------------------ Rei (Thief / assassin)
  rei_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k;
    const strike = (w, a, j) => {
      const flip = (p.swing < 0) !== (j % 2 === 1);
      const hs = hitArc(w, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys' });
      daggerSlash(w, p, a, range, arc, F, flip, false);
      if (hs.length) {
        w.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
        for (const t of hs) impactFx(w, t.x, t.y - t.height * 0.45, F.main, 0.6);
      }
      sfx(w, 'slash', p.x, { pitch: 1.35 + Math.random() * 0.25 + j * 0.1, vol: 0.55 });
    };
    strike(world, aim.angle, 0);
    for (let j = 1; j < (b.hits || 2); j++) {
      spawnEffect(world, { x: p.x, y: p.y, life: b.gap * j, end(e, w) {
        if (p.downed || p.dead || p.out) return;
        strike(w, p.aimAngle != null ? p.aimAngle : aim.angle, j);
      } });
    }
  } },
  rei_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    // target: the monster in the aim cone (else the nearest one in reach); dash until just in front of it
    let best = null, bs = Infinity;
    for (const e of world.enemies) {
      if (!live(e)) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d > b.dist + TN('rei', 'skill', 'searchPad')) continue;
      let da = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - aim.angle), Math.cos(Math.atan2(dy, dx) - aim.angle)));
      const sc = d * (1 + da * TN('rei', 'skill', 'angleWeight')) * (e.boss || e.elite ? TN('rei', 'skill', 'elitePref') : 1);
      if (da < TN('rei', 'skill', 'coneRad') && sc < bs) { bs = sc; best = e; }
    }
    if (!best) best = world.nearestEnemy(p.x, p.y, b.dist * TN('rei', 'skill', 'fallbackMul'), live);
    let a = aim.angle, dist = b.dist;
    if (best) {
      a = Math.atan2(best.y - p.y, best.x - p.x);
      dist = Math.max(0, Math.min(b.dist, Math.hypot(best.x - p.x, best.y - p.y) - (best.r || 20) - TN('rei', 'skill', 'stopGap')));
    }
    const ca = Math.cos(a), sa = Math.sin(a), dur = Math.max(TN('rei', 'skill', 'minDashT'), b.dashT * (dist / b.dist + TN('rei', 'skill', 'dashTPad')));
    const sp = dist / dur;
    if (Math.abs(ca) > 0.12) p.facing = ca > 0 ? 1 : -1;
    p.casting = dur + b.gap * b.hits + 0.05; p.invuln = Math.max(p.invuln, dur + TN('rei', 'skill', 'iframePad')); p.bashing = dur;
    sfx(world, 'dash', p.x, { pitch: 1.4, vol: 0.7 });
    world.particles.burst('shadow', p.x, p.y - 30, 6, { r: 20 });
    const strikes = (w) => {
      const tgt = best && live(best) ? best : null;
      const ang = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : a;
      if (Math.abs(Math.cos(ang)) > 0.12) p.facing = Math.cos(ang) > 0 ? 1 : -1;
      let any = false;
      for (let j = 0; j < (b.hits || 2); j++) {
        const go = (w2) => {
          if (p.downed || p.dead || p.out) return;
          p.poseF = 3; p.poseT = 0.16;
          const hs = hitArc(w2, p, p.x, p.y, ang, b.arc * DEG, b.r, b.dmg, { kind: 'phys', crit: true, knockback: j ? TN('rei', 'skill', 'knockback2') : TN('rei', 'skill', 'knockback1'), isSkill: true, heavy: j > 0, color: F.crit, numSize: 66 });
          daggerSlash(w2, p, ang, b.r, b.arc * DEG, F, j % 2 === 1, true);
          if (hs.length) {
            w2.hitstop(0.05); w2.shake(5 + j * 3, 0.14);
            for (const t of hs) {
              impactFx(w2, t.x, t.y - t.height * 0.5, F.crit, 1.3);
              w2.particles.burst('hit', t.x, t.y - t.height * 0.5, 8, { colors: [F.crit, '#ffffff', F.alt], speed: 1.3 });
            }
            sfx(w2, 'crit', p.x, { pitch: 1.1 + j * 0.15, vol: 0.8 });
            if (!any) { any = true; w2.fx.sticker(p.x + ca * 90, p.y - p.height - 70, 'CRITICAL!', F.crit); }
          }
          sfx(w2, 'slash', p.x, { pitch: 1.6 + j * 0.2, vol: 0.7 });
        };
        if (j === 0) go(w); else spawnEffect(w, { x: p.x, y: p.y, life: b.gap * j, end(e, w2) { go(w2); } });
      }
    };
    if (dist < 8) { strikes(world); return; }
    spawnEffect(world, { x: p.x, y: p.y, life: dur, data: { after: 0 }, update(e, w, dt) {
      if (p.downed) { e.t = e.life; return; }
      p.x += ca * sp * dt; p.y += sa * sp * dt; w.clampToArena(p);
      e.data.after -= dt;
      if (e.data.after <= 0) { e.data.after = 0.025; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: F.alt, dur: 0.22, alpha: 0.45 }); }
    }, end(e, w) { p.bashing = 0; strikes(w); } });
  } },
  rei_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    const puff = (w, big) => {
      w.particles.burst('shadow', p.x, p.y - p.height * 0.5, big ? 16 : 10, { r: big ? 46 : 30 });
      w.particles.burst('smoke', p.x, p.y - 30, big ? 8 : 5, { r: 30 });
      w.fx.ring(p.x, p.y, 10, big ? 160 : 110, F.alt, 0.3, 6);
      sfx(w, 'dash', p.x, { pitch: big ? 0.6 : 0.9, vol: 0.7 });
    };
    puff(world, true);
    world.fx.flashScreen('#2a1030', 0.25, 0.25);
    p.vanishT = b.dur; p.untargetable = true;
    buff(world, p, 'dmg', b.dmg, b.dur, 'ATK', F.crit);
    buff(world, p, 'aspd', b.aspd, b.dur, 'ASPD', F.main);
    for (const e of world.enemies) if (e.target === p) { e.target = null; e.retarget = 0; }
    const v = p.hero.voice;
    if (v && v.vanish) p.say(v.vanish, 1.5, true);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { after: 0 }, update(e, w, dt) {
      if (p.downed || p.dead || p.out) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      p.vanishT = Math.max(0, b.dur - e.t); p.untargetable = true;
      e.data.after -= dt;
      if (p.moving && e.data.after <= 0) { e.data.after = 0.09; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: '#8a6aff', dur: 0.3, alpha: 0.18 }); }
      if (Math.random() < dt * 7) w.particles.emit('void', p.x + (Math.random() - 0.5) * 50, p.y - Math.random() * p.height, { n: 1, size: 0.7 });
    }, top(e, ctx) {
      // shimmering heat-haze outline: two faint rings and drifting sparkles
      const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const cy = p.y - p.height * 0.5;
      for (let i = 0; i < 3; i++) {
        const ph = e.t * 2.4 + i * 2.1, rr = 40 + 10 * Math.sin(ph * 1.7);
        ctx.strokeStyle = rgba(i === 1 ? F.alt : F.main, 0.13 * k); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(p.x + Math.sin(ph) * 4, cy, rr * 0.75, rr * 1.35, Math.sin(ph) * 0.2, 0, TAU); ctx.stroke();
      }
      for (let i = 0; i < 5; i++) {
        const ph = e.t * 3 + i * 1.26, yy = cy + p.height * 0.5 - ((e.t * 60 + i * 23) % p.height);
        ctx.fillStyle = rgba(i % 2 ? F.main : '#ffffff', 0.35 * k);
        starPath(ctx, p.x + Math.sin(ph) * 30, yy, 4, 0.3, 4, ph); ctx.fill();
      }
      ctx.restore();
    }, end(e, w) {
      p.vanishT = 0; p.untargetable = false;
      if (!p.downed && !p.dead && !p.out) { puff(w, false); w.fx.sticker(p.x, p.y - p.height - 60, 'AMBUSH!', F.crit); }
    } });
  } },

  // ------------------------------------------------------------------ Milo (Merchant)
  milo_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1;
    const coin = (w, x0, y0, z0, a, dmg, size, bounce) => w.add(new HeroProjectile({ x: x0, y: y0, z: z0, angle: a, team: 'player', source: p,
      style: 'coin', speed: b.speed, dmg, color: F.main, size, glow: 90, kind: 'phys', life: b.range / b.speed, radius: TN('milo', 'basic', 'coinRadius'),
      onHit(w2, t, pr) {
        coinPop(w2, pr.x, pr.y - pr.z, F, size);
        sfx(w2, 'pickup', pr.x, { pitch: 1.6 + Math.random() * 0.3, vol: 0.4 });
        if (!bounce) return;
        // ricochet to the nearest other monster
        let nb = null, nd = b.bounceR;
        for (const e of w2.enemies) { if (e === t || !live(e)) continue; const d = Math.hypot(e.x - t.x, e.y - t.y); if (d < nd) { nd = d; nb = e; } }
        if (nb) { const q = coin(w2, t.x, t.y + 2, pr.z, Math.atan2(nb.y - t.y, nb.x - t.x), dmg * b.bounce, size * 0.85, false); if (q && q.hits) q.hits.add(t); }
      } }));
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * (n - 1) * TN('milo', 'basic', 'spreadDeg') * DEG : 0), m = handPos(p, a);
      coin(world, m.x, m.y, m.z, a, b.dmg, 1, true);
    }
    const m = handPos(p, aim.angle);
    world.particles.burst('spark', m.x, m.y - m.z, 3, { colors: [F.main, '#ffffff'], speed: 0.6 });
    sfx(world, 'pickup', p.x, { pitch: 2.1 + Math.random() * 0.2, vol: 0.32 });
  } },
  milo_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    const c = placePoint(world, p, aim, b.r * TN('milo', 'skill', 'aimClusterMul'), b.reach), x = c.x, y = c.y;
    const m = handPos(p, Math.atan2(y - p.y, x - p.x)), x0 = m.x, y0 = m.y, z0 = m.z, peak = 120 + Math.hypot(x - p.x, y - p.y) * 0.15;
    world.fx.telegraphCircle(x, y, b.r, b.flight, { color: F.main, team: 'player', alpha: 0.8 });
    sfx(world, 'dash', p.x, { pitch: 1.2, vol: 0.4 });
    const v = p.hero.voice;
    if (v && v.pip && Math.random() < 0.25) p.say(v.pip, 1.4);
    spawnEffect(world, { x, y, life: b.flight, topLayer: true, update(e, w) {
      if (Math.random() < 0.4) { const k = e.t / b.flight; w.particles.emit('spark', x0 + (x - x0) * k, y0 + (y - y0) * k - (z0 * (1 - k) + 4 * peak * k * (1 - k)), { n: 1, colors: [F.main, '#ffffff'], speed: 0.3 }); }
    }, render(e, ctx) {
      const k = Math.min(1, e.t / b.flight);
      const sx = x0 + (x - x0) * k, sy = y0 + (y - y0) * k, sz = z0 * (1 - k) + 4 * peak * k * (1 - k);
      drawShadow(ctx, sx, sy, 20, 7, 0.35);
      drawSack(ctx, sx, sy - sz, 1.1, e.t * 8 * (p.facing || 1), F);
    }, end(e, w) {
      const hs = hitCircle(w, p, x, y, b.r, b.dmg, { kind: 'phys', knockback: b.knockback, isSkill: true, heavy: true });
      for (const t of hs) coinPop(w, t.x, t.y - t.height * 0.5, F, 1.2);
      if (hs.length) w.hitstop(0.04);
      w.fx.burst(x, y - 10, b.r * 0.55, F.main);
      w.fx.ring(x, y, 20, b.r * 1.15, F.main, 0.32, 10);
      w.fx.ring(x, y, 10, b.r * 0.8, '#ffffff', 0.22, 5);
      w.fx.light(x, y - 30, b.r * 2.6, F.main, 0.4, 1);
      w.particles.burst('confetti', x, y - 20, 14, { colors: [F.main, '#fff6c0', F.alt, '#ffffff'] });
      w.particles.burst('dust', x, y, 8, { r: b.r * 0.4 });
      coinFountain(w, x, y, 18, 1.1, F);
      w.shake(8, 0.22);
      sfx(w, 'explosion', x, { pitch: 1.7, vol: 0.55 }); sfx(w, 'pickup', x, { pitch: 1.2, vol: 0.7 });
      w.fx.sticker(x, y - 170, 'BARGAIN!', F.main);
    } });
  } },
  milo_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    const x = aim.x, y = aim.y, R = b.area + b.r * 0.5;
    world.fx.flashScreen(F.main, 0.18, 0.15);
    world.fx.ring(x, y, 20, R, F.main, 0.4, 10);
    sfx(world, 'blessing', x, { pitch: 1.3, vol: 0.7 }); sfx(world, 'pickup', x, { pitch: 0.9, vol: 0.7 });
    const step = b.dur / b.count, drop = TN('milo', 'ult', 'dropT'), life = b.dur + drop + 0.1;
    const src = world.addLightSource ? world.addLightSource({ x, y, r: R, life, visual: false, color: F.main }) : null;
    const spots = [];
    for (let i = 0; i < b.count; i++) spots.push(null);
    spawnEffect(world, { x, y, life, topLayer: true, data: { n: 0, tick: 0, buffed: new Set() }, update(e, w, dt) {
      const d = e.data;
      while (d.n < b.count && e.t >= d.n * step) {
        const i = d.n++;
        // half the coins snap onto monsters in the zone, the rest spread evenly
        const foes = w.enemiesInRadius(x, y, R).filter(live);
        let q;
        if (foes.length && i % 2 === 0) { const t = foes[rng.int(0, foes.length - 1)]; q = { x: t.x + rng.range(-TN('milo', 'ult', 'jitterX'), TN('milo', 'ult', 'jitterX')), y: t.y + rng.range(-TN('milo', 'ult', 'jitterY'), TN('milo', 'ult', 'jitterY')) }; }
        else { const a = i * 2.39996 + rng.range(-0.3, 0.3), dd = Math.sqrt((i + 0.5) / b.count) * (b.area); q = { x: x + Math.cos(a) * dd, y: y + Math.sin(a) * dd * 0.9 }; }
        spots[i] = { x: q.x, y: q.y, t0: e.t, spin: Math.random() * TAU, done: false };
        w.fx.telegraphCircle(q.x, q.y, b.r, drop, { color: F.main, team: 'player', alpha: 0.6, onDone(w2) {
          spots[i].done = true;
          const hs = hitCircle(w2, p, q.x, q.y, b.r, b.dmg, { kind: 'phys', knockback: TN('milo', 'ult', 'knockback'), isUlt: true });
          for (const t of hs) coinPop(w2, t.x, t.y - t.height * 0.5, F, 0.8);
          coinPop(w2, q.x, q.y - 6, F, 1);
          w2.fx.ring(q.x, q.y, 6, b.r * 1.1, F.main, 0.22, 4);
          w2.particles.burst('holy', q.x, q.y - 10, 3, { colors: [F.main, '#fff6c0'], r: 14 });
          w2.particles.burst('spark', q.x, q.y - 4, 4, { colors: [F.main, '#fff6c0'], speed: 0.8 });
          if (Math.random() < 0.5) sfx(w2, 'pickup', q.x, { pitch: 1.5 + Math.random() * 0.6, vol: 0.35 });
        } });
      }
      // allies inside the golden zone: +damage (refreshed while they stay in)
      d.tick -= dt;
      if (d.tick <= 0) {
        d.tick = TN('milo', 'ult', 'buffTick');
        for (const a of [...w.players, ...(w.allies || [])]) {
          if (a.downed || a.dead || a.out || Math.hypot(a.x - x, a.y - y) > R) continue;
          const first = !d.buffed.has(a);
          d.buffed.add(a);
          buff(w, a, 'dmg', b.buff, b.buffDur, first ? 'DMG' : null, F.main);
          if (first) w.particles.burst('holy', a.x, a.y - a.height * 0.6, 6, { colors: [F.main, '#ffffff'], r: 20 });
        }
      }
      if (Math.random() < dt * 14) { const a = Math.random() * TAU, dd = Math.sqrt(Math.random()) * R; w.particles.emit('mote', x + Math.cos(a) * dd, y + Math.sin(a) * dd * 0.9 - 10, { n: 1, colors: [F.main, '#fff6c0'] }); }
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (life - e.t) * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 10, x, y, R);
      g.addColorStop(0, rgba(F.main, 0.4 * k)); g.addColorStop(0.7, rgba(F.main, 0.16 * k)); g.addColorStop(1, rgba(F.main, 0.06 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      ctx.restore();
      zoneDisc(ctx, x, y, R, F.main, 0.85 * k, 5);
      // rotating coin ring on the rim
      ctx.save(); ctx.globalAlpha *= 0.8 * k;
      for (let i = 0; i < 12; i++) { const a = e.t * 0.8 + (i * TAU) / 12; drawCoin(ctx, x + Math.cos(a) * (R - 4), y + Math.sin(a) * (R - 4), 7, e.t * 6 + i); }
      ctx.restore();
    }, render(e, ctx) {
      // falling coins: a gold streak from the sky down to each spot
      ctx.save();
      for (const s of spots) {
        if (!s || s.done) continue;
        const k = Math.min(1, (e.t - s.t0) / drop), kk = k * k, hy = s.y - 6 - 700 * (1 - kk);
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        ctx.strokeStyle = rgba(F.main, 0.45); ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(s.x, hy); ctx.lineTo(s.x, hy - 120); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.6); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(s.x, hy); ctx.lineTo(s.x, hy - 70); ctx.stroke();
        glow(ctx, s.x, hy, 44, F.main, 0.85);
        ctx.globalCompositeOperation = 'source-over';
        drawCoin(ctx, s.x, hy, 16, s.spin + e.t * 20);
      }
      ctx.restore();
    }, lights(e, L) {
      const k = Math.min(1, (life - e.t) * 3);
      L.add(x, y - 20, R * 1.4, { color: F.main, intensity: 0.55 * k, glow: 0.3 });
    }, end(e, w) {
      if (src && w.removeLightSource) w.removeLightSource(src);
      coinFountain(w, x, y, 12, 0.8, F);
    } });
  } },
};
