// V8 Explore heroes, group "mage": ability implementations, same contract as src/game/abilities_v7.js
// ({ cast(world, player, aim) } on the strike frame). Merged into ABILITIES by src/game/abilities_v8/index.js.
// Numbers live in HEROES.<id>.stats (src/data/heroes_v8/mage.js); damage goes through combat.js, so ATK / level / gear
// scale everything. Traits are implemented here (they only change these heroes' own hits):
//   Nova    (Snow Scholar)
//     nive_basic   Big Snowball        big snowball projectile (Snowball class): dmg + chill, splash (splashR, splash x dmg).
//                                      Trait Glowing Snowball: every trait.every-th throw glows (x trait.mul dmg,
//                                      burst trait.burstR, trait.freeze s freeze).
//     nive_skill   Snowball Avalanche  a giant snowball rolls `range` px, growing r0 -> r1; hitLine pierces every monster
//                                      once (dmg, knockback, chill), then bursts (burstR, burstDmg, freeze).
//     nive_ult     Glowing Blizzard    a storm (r) follows Nova for dur s: dmg every tick + slow, a glowing snowflake crashes
//                                      on a monster every flakeEvery s (flakeDmg, flakeR, freeze). Sanity light source.
//   Emma     (Night Witch)
//     nyx_basic    Hex Bolt            homing violet witchfire bolt. Trait Witch's Hex: each bolt adds a curse; the
//                                      trait.stacks-th curse detonates (trait.dmg, trait.r, trait.stun).
//     nyx_skill    Midnight Orb        an orb of night flies to the aim point (reach), hovers `hover` s pulling monsters in
//                                      (pull px/s) with tickDmg every tick, then implodes (dmg, r, stun) + 1 curse each.
//     nyx_ult      Spirit Swarm        `count` colourful spirits hunt monsters within `range` of Emma for dur s, each diving
//                                      `dives` times (dmg, hitR); the last dive bursts in a rainbow flash.
//   Mary (Sea Witch)
//     coralie_basic Bubble Shot        water bubble (dmg, splashR pop). Trait Riptide: her water soaks monsters for
//                                      trait.dur s (trait.slow) and soaked monsters take +trait.bonus from Mary.
//     coralie_skill Tidal Wave         a wave (width) rushes `range` px: dmg + knockback, carries monsters along, soaks.
//     coralie_ult   Water Prison       (ultTarget) traps the monster closest to the aim point in a water bubble for hold s
//                                      (stunned + pinned + lifted; bosses only bossStun s, then bossSlow), tickDmg every
//                                      tick, then EXPLODES: dmg + store x damage taken inside, splash to boomR.
import { spawnEffect } from '../entity.js';
import { hitCircle, hitLine, dealDamage, applyStatus } from '../combat.js';
import { rng, easeOutCubic, easeOutBack } from '../../core/math.js';
import { glow, rgba, shade, drawShadow, starPath } from '../../core/render.js';
import { HeroProjectile, impactFx, zoneDisc, sfx, handPos, floatLabel } from '../abilities_fx.js';
import { TN } from '../kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const gone = (a) => !a || a.dead || a.downed || a.out;
const dead = (e) => !e || e.dead || e._killed || e.hp <= 0;
const fade = (t, life, a = 0.25, b = 0.35) => Math.max(0, Math.min(1, t / a, (life - t) / b));
const topOf = (e) => e.y - (e.flying ? e.hover || 0 : 0) - (e.z || 0) - (e.drawH || e.height || 90);
const midOf = (e) => e.y - (e.flying ? e.hover || 0 : 0) - (e.z || 0) - (e.drawH || e.height || 90) * 0.5;

/** n directions spread over `spread` radians around `angle`. */
function fan(angle, n, spread, fn) {
  for (let i = 0; i < n; i++) fn(angle + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), i);
}
/** Clamp a ground point to at most `max` px from the hero. */
function reach(p, x, y, max) {
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
  if (d <= max) return { x, y };
  return { x: p.x + (dx / d) * max, y: p.y + (dy / d) * max };
}
function say(p, key, chance = 0.35, dur = 1.5) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur);
}
/** Cast flash at the staff / hand tip: glow + light. */
function tipFlash(world, p, a, color, size = 1) {
  const m = handPos(p, a);
  world.fx.light(m.x, m.y - m.z, 170 * size, color, 0.16, 0.9);
  spawnEffect(world, { x: m.x, y: m.y + 200, life: 0.16, topLayer: true, render(e, ctx) {
    const k = e.t / 0.16;
    glow(ctx, m.x, m.y - m.z, 46 * size * (0.7 + 0.5 * k), color, 0.9 * (1 - k));
    glow(ctx, m.x, m.y - m.z, 16 * size, '#ffffff', 0.9 * (1 - k));
  } });
  return m;
}
/** One shared long-lived marker effect per world (curse runes / soak drips), revived when needed. */
function marker(world, key, o) {
  const cur = world[key];
  if (cur && !cur.dead) { cur.data.idle = 0; return cur; }
  const e = spawnEffect(world, Object.assign({ x: 0, y: -99999, life: 1e9, topLayer: true, data: { idle: 0, list: [] } }, o));
  world[key] = e;
  return e;
}
/** Simple 6-armed snowflake path (stroke it). */
function flakePath(ctx, x, y, s, rot) {
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * TAU) / 6, ca = Math.cos(a), sa = Math.sin(a);
    ctx.moveTo(x, y); ctx.lineTo(x + ca * s, y + sa * s);
    const bx = x + ca * s * 0.55, by = y + sa * s * 0.55;
    for (let d = -1; d <= 1; d += 2) { const b = a + d * 0.8; ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(b) * s * 0.34, by + Math.sin(b) * s * 0.34); }
  }
}
/** Glowing snowflake: soft glow + white arms + coloured rim. */
function drawFlake(ctx, x, y, s, rot, color, alpha) {
  if (alpha <= 0.01) return;
  glow(ctx, x, y, s * 2.4, color, 0.7 * alpha);
  ctx.strokeStyle = rgba(color, 0.55 * alpha); ctx.lineWidth = Math.max(1.5, s * 0.32);
  ctx.beginPath(); flakePath(ctx, x, y, s, rot); ctx.stroke();
  ctx.strokeStyle = rgba('#ffffff', 0.95 * alpha); ctx.lineWidth = Math.max(1, s * 0.13);
  ctx.beginPath(); flakePath(ctx, x, y, s * 0.96, rot); ctx.stroke();
}

// ====================================================================================================== NIVE
const SNOW = ['#ffffff', '#eef8ff', '#d6ecff'];

/** Snow chunks flung out of an impact (little white balls on arcs, cosmetic). */
function snowChunks(world, x, y, z0, n, spread, F) {
  const bits = [];
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, TAU), sp = rng.range(0.4, 1) * spread;
    bits.push({ x, y, z: z0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: rng.range(140, 330), r: rng.range(3, 7) });
  }
  return spawnEffect(world, { x, y, life: 0.75, data: { bits }, update(e, w, dt) {
    for (const b of e.data.bits) {
      if (b.z <= 0 && b.vz <= 0) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.vz -= 900 * dt; b.z += b.vz * dt;
      if (b.z < 0) { b.z = 0; b.vz = 0; b.vx *= 0.2; b.vy *= 0.2; }
    }
  }, render(e, ctx) {
    const k = 1 - e.t / 0.75;
    ctx.save(); ctx.globalAlpha *= Math.min(1, k * 2.5);
    for (const b of e.data.bits) {
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = rgba(F.dark, 0.7); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(b.x, b.y - b.z, b.r, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  } });
}
/** Snowball impact: puffs, frost, shards, ring, flash. power ~ 1 (basic) .. 3 (big bursts). */
function snowBurst(world, x, y, r, F, power = 1, gold = false) {
  world.particles.burst('dust', x, y - 18, Math.round(6 * power), { colors: SNOW, r: r * 0.35, speed: 1.1 });
  world.particles.burst('frost', x, y - 20, Math.round(4 * power), { r: r * 0.3 });
  world.particles.burst('ice', x, y - 24, Math.round(5 * power), { r: r * 0.2, speed: 0.8 + 0.2 * power });
  world.particles.burst('spark', x, y - 24, Math.round(4 * power), { colors: gold ? ['#fff4c0', '#ffffff', F.main] : ['#ffffff', F.main], speed: 0.8 });
  world.fx.ring(x, y, 6, r, gold ? F.alt : F.main, 0.3, 4 + power);
  world.fx.light(x, y - 30, r * 2.4, gold ? F.alt : F.main, 0.25, 0.8);
  snowChunks(world, x, y, 26, Math.round(4 + 3 * power), 90 + 40 * power, F);
}

/** Nova's snowball: a big packed snowball with a soft blue shade, rolling dimples and a powdery trail. */
class Snowball extends HeroProjectile {
  constructor(o) { super(o); this.glowing = !!o.glowing; this.rad = o.rad || 13; this.F = o.F; }
  render(ctx, world) {
    if (this.delay > 0) return;
    const F = this.F, R = this.rad * this.size, x = this.x, bob = Math.sin(this.age * 9 + this.seed) * 3, y = this.y - this.z + bob;
    drawShadow(ctx, this.x, this.y, R * 1.1, R * 0.42, 0.3);
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k, i) => {
      const r = R * (0.25 + 0.6 * k), j = Math.sin(this.seed + i * 2.3) * R * 0.3;
      ctx.fillStyle = rgba(i < 2 ? '#ffffff' : this.glowing ? F.alt : F.main, 0.3 * k);
      ctx.beginPath(); ctx.arc(tx, ty + j, r, 0, TAU); ctx.fill();
    });
    const pulse = 1 + 0.12 * Math.sin(this.age * 22);
    if (this.glowing) {
      glow(ctx, x, y, R * 5.5 * pulse, F.alt, 0.75);
      glow(ctx, x, y, R * 3.2, F.main, 0.8);
    } else glow(ctx, x, y, R * 2.8, F.main, 0.55);
    ctx.globalCompositeOperation = op;
    // packed snow body
    const g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, this.glowing ? '#fffbe8' : '#f2f9ff'); g.addColorStop(1, this.glowing ? '#ffe7a0' : '#b9d8f4');
    ctx.fillStyle = g; ctx.strokeStyle = this.glowing ? '#c8902a' : '#4f7fb8'; ctx.lineWidth = Math.max(1.5, R * 0.12);
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU, rr = R * (1 + 0.05 * Math.sin(i * 2.7 + this.seed)); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // rolling dimples (front half only)
    const spin = this.age * 14 * (this.vx >= 0 ? 1 : -1) + this.seed;
    ctx.fillStyle = this.glowing ? 'rgba(220,170,60,0.45)' : 'rgba(110,160,215,0.45)';
    for (let i = 0; i < 5; i++) {
      const a = spin + i * 1.26, c = Math.cos(a);
      if (c < 0) continue;
      ctx.beginPath(); ctx.ellipse(x + Math.sin(a) * R * 0.62, y + (i - 2) * R * 0.26, R * 0.13 * c + 0.5, R * 0.1, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(x - R * 0.38, y - R * 0.42, R * 0.26, R * 0.16, -0.6, 0, TAU); ctx.fill();
    if (this.glowing) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba('#ffffff', 0.85);
      starPath(ctx, x, y, R * 2.1 * pulse, 0.12, 4, this.age * 3); ctx.fill();
      ctx.fillStyle = rgba(F.alt, 0.6);
      starPath(ctx, x, y, R * 1.5, 0.15, 4, this.age * 3 + Math.PI / 4); ctx.fill();
      ctx.globalCompositeOperation = op;
      if (Math.random() < 0.6) world.particles.emit('holy', this.x, y, { n: 1, size: 0.6, speed: 0.2, colors: [F.alt, '#ffffff', F.main] });
    } else if (Math.random() < 0.35) world.particles.emit('frost', this.x, y, { n: 1, size: 0.6, speed: 0.15 });
  }
}

function niveThrow(world, p, a, b, F, glowing) {
  const T = p.hero.trait || {}, mul = glowing ? T.mul || 2 : 1, m = handPos(p, a);
  const splashR = glowing ? T.burstR || 120 : b.splashR;
  return world.add(new Snowball({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, F, glowing,
    speed: b.speed * (glowing ? TN('nive', 'trait', 'glowSpeedMul') : 1), dmg: b.dmg * mul, rad: glowing ? 23 : 17, radius: glowing ? TN('nive', 'trait', 'glowHitR') : TN('nive', 'basic', 'hitR'), life: b.range / b.speed,
    color: glowing ? F.alt : F.main, glow: glowing ? 220 : 110, kind: 'ice', knockback: glowing ? TN('nive', 'trait', 'glowKnockback') : TN('nive', 'basic', 'knockback'),
    hitOpts: glowing ? { chill: b.chill, freeze: T.freeze || 0.8, heavy: true } : { chill: b.chill },
    onHit(w, t, pr) {
      pr._hit = true;
      hitCircle(w, p, t.x, t.y, splashR, b.dmg * mul * b.splash, { exclude: new Set([t]), kind: 'ice', chill: b.chill, knockback: TN('nive', 'basic', 'splashKnockback'), freeze: glowing ? (T.freeze || 0.8) * TN('nive', 'trait', 'splashFreezeMul') : 0 });
      snowBurst(w, t.x, t.y, splashR, F, glowing ? 2.4 : 1, glowing);
      impactFx(w, pr.x, pr.y - pr.z, glowing ? F.alt : F.main, glowing ? 1.3 : 0.8);
      if (glowing) { w.shake(5, 0.15); sfx(w, 'holy', t.x, { vol: 0.5, pitch: 1.4 }); }
      sfx(w, 'ice', t.x, { vol: 0.35, pitch: 0.8 + Math.random() * 0.2 });
    },
    onExpire(w, pr) { if (!pr._hit) snowBurst(w, pr.x, pr.y, 40, F, 0.5, glowing); } }));
}

/** Snowball Avalanche: the giant rolling snowball. */
function avalanche(world, p, a, b, F) {
  const ca = Math.cos(a), sa = Math.sin(a);
  const x0 = p.x + ca * 46, y0 = p.y + sa * 30;
  const life = b.range / b.speed;
  const hits = new Set();
  const rad = (t) => b.r0 + (b.r1 - b.r0) * Math.min(1, t / life);
  const spikes = [];
  for (let i = 0; i < 6; i++) spikes.push({ a: (i / 6) * TAU + rng.range(-0.3, 0.3), l: rng.range(0.28, 0.45) });
  world.particles.burst('dust', x0, y0, 10, { colors: SNOW, r: 30 });
  return spawnEffect(world, { x: x0, y: y0, life, data: { px: x0, py: y0, roll: 0, puff: 0, trail: [{ x: x0, y: y0, t: 0 }] }, update(e, w, dt) {
    const d = e.data, k = Math.min(b.range, b.speed * e.t), R = rad(e.t);
    const nx = x0 + ca * k, ny = y0 + sa * k;
    const hs = hitLine(w, p, d.px, d.py, nx, ny, R * 2 + TN('nive', 'skill', 'hitPad'), b.dmg, { exclude: hits, kind: 'ice', knockback: b.knockback, chill: b.chill, isSkill: true, color: F.main });
    for (const t of hs) {
      impactFx(w, t.x, midOf(t), F.main, 1.1);
      w.particles.burst('dust', t.x, t.y - 20, 4, { colors: SNOW, r: 16 });
    }
    if (hs.length) { w.hitstop(0.02); w.camera.kick(ca, sa, 3); sfx(w, 'hit_heavy', nx, { vol: 0.4, pitch: 1.3 }); }
    d.roll += Math.hypot(nx - d.px, ny - d.py) / Math.max(10, R);
    d.px = nx; d.py = ny; e.x = nx; e.y = ny;
    const last = d.trail[d.trail.length - 1];
    if (Math.hypot(nx - last.x, ny - last.y) > 16) d.trail.push({ x: nx, y: ny, t: e.t, r: R });
    d.puff -= dt;
    if (d.puff <= 0) {
      d.puff = 0.03;
      w.particles.emit('dust', nx - ca * R * 0.8 + (Math.random() - 0.5) * R, ny + 4, { n: 1, colors: SNOW, size: 0.45 + R / 140 });
      if (Math.random() < 0.5) w.particles.emit('frost', nx, ny - R, { n: 1 });
      if (Math.random() < 0.3) w.particles.emit('ice', nx - ca * R, ny - R * 0.6, { n: 1, speed: 0.5 });
    }
  }, ground(e, ctx) {
    // packed-snow track behind the ball
    const tr = e.data.trail;
    if (tr.length < 2) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [wk, col, al] of [[1.25, '#cfe6ff', 0.35], [0.8, '#ffffff', 0.55]]) {
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = rad(e.t) * wk;
      ctx.beginPath(); ctx.moveTo(tr[0].x, tr[0].y);
      for (const q of tr) ctx.lineTo(q.x, q.y);
      ctx.lineTo(e.data.px, e.data.py); ctx.stroke();
    }
    ctx.restore();
  }, render(e, ctx) {
    const R = rad(e.t), x = e.data.px, gy = e.data.py, y = gy - R * 0.92;
    const rot = e.data.roll * (ca >= 0 ? 1 : -1);
    drawShadow(ctx, x, gy, R * 1.15, R * 0.42, 0.4);
    ctx.save(); ctx.translate(x, y);
    // ice shards stuck in the snow (rotate with the roll)
    for (const s of spikes) {
      const aa = s.a + rot, c = Math.cos(aa), sn = Math.sin(aa);
      ctx.fillStyle = '#bfefff'; ctx.strokeStyle = F.dark; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(c * R * 0.8 - sn * 6, sn * R * 0.8 + c * 6); ctx.lineTo(c * R * (1 + s.l), sn * R * (1 + s.l)); ctx.lineTo(c * R * 0.8 + sn * 6, sn * R * 0.8 - c * 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // lumpy snow body
    const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#eef7ff'); g.addColorStop(1, '#a9cdee');
    ctx.fillStyle = g; ctx.strokeStyle = '#4a78b0'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) { const aa = (i / 20) * TAU, rr = R * (1 + 0.045 * Math.sin(aa * 5 + rot * 1.0) + 0.03 * Math.sin(aa * 9 - rot)); ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // rolling snow clumps (front half)
    ctx.fillStyle = 'rgba(120,165,215,0.4)';
    for (let i = 0; i < 7; i++) {
      const aa = rot + i * 0.9, c = Math.cos(aa);
      if (c < 0.05) continue;
      ctx.beginPath(); ctx.ellipse(Math.sin(aa) * R * 0.66, (i / 6 - 0.5) * R * 1.3, R * 0.14 * c + 1, R * 0.1, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(-R * 0.4, -R * 0.45, R * 0.28, R * 0.17, -0.6, 0, TAU); ctx.fill();
    ctx.restore();
  }, top(e, ctx) {
    const R = rad(e.t), x = e.data.px, y = e.data.py - R * 0.92, k = fade(e.t, life, 0.08, 0.1);
    glow(ctx, x, y, R * 2.2, F.main, 0.4 * k);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.main, 0.5 * k); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, R + 2, Math.PI * 0.9, Math.PI * 1.6); ctx.stroke();
    ctx.restore();
  }, lights(e, L) { L.add(e.data.px, e.data.py - 40, 220, { color: F.main, intensity: 0.6, glow: 0.3 }); },
  end(e, w) {
    const x = e.data.px, y = e.data.py;
    const hs = hitCircle(w, p, x, y, b.burstR, b.burstDmg, { kind: 'ice', freeze: b.freeze, knockback: TN('nive', 'skill', 'burstKnockback'), isSkill: true, heavy: true, color: F.main });
    snowBurst(w, x, y, b.burstR, F, 3);
    iceSpikes(w, x, y, b.burstR, F);
    w.fx.decal(x, y, b.burstR * 0.8, 'rgba(225,245,255,0.35)', 3.5);
    w.shake(7 + Math.min(5, hs.length), 0.25);
    if (hs.length) w.hitstop(0.035);
    sfx(w, 'ice', x, { pitch: 0.6 }); sfx(w, 'explosion', x, { vol: 0.45, pitch: 1.5 });
  } });
}
/** Ring of ice spikes bursting out of the ground (end of the avalanche). */
function iceSpikes(world, x, y, r, F) {
  const spikes = [];
  for (let i = 0; i < 14; i++) spikes.push({ a: (i / 14) * TAU + rng.range(-0.12, 0.12), l: rng.range(0.7, 1), w: rng.range(7, 12) });
  return spawnEffect(world, { x, y, life: 0.8, sortBias: 2, render(e, ctx) {
    const k = e.t / 0.8, grow = easeOutCubic(Math.min(1, k * 5)), al = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
    ctx.save(); ctx.globalAlpha *= al; ctx.lineJoin = 'round';
    for (const s of spikes) {
      const r0 = r * 0.35, r1 = r * s.l * (0.4 + 0.6 * grow), c = Math.cos(s.a), sn = Math.sin(s.a);
      const bx = x + c * r1, by = y + sn * r1 * 0.8, ht = 40 * s.l * grow;
      ctx.beginPath();
      ctx.moveTo(x + c * r0 - sn * s.w, y + sn * r0 * 0.8 + c * s.w * 0.6);
      ctx.lineTo(bx, by - ht);
      ctx.lineTo(x + c * r0 + sn * s.w, y + sn * r0 * 0.8 - c * s.w * 0.6);
      ctx.closePath();
      ctx.fillStyle = 'rgba(230,248,255,0.9)'; ctx.fill();
      ctx.strokeStyle = rgba(F.dark, 0.9); ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
  } });
}

/** Glowing Blizzard: the storm that follows Nova. */
function blizzard(world, p, b, F) {
  const R = b.r, life = b.dur + 0.5;
  const src = world.addLightSource({ x: p.x, y: p.y, r: R * 0.9, life, visual: false, color: F.main });
  const flakes = [];
  for (let i = 0; i < 90; i++) {
    flakes.push({ a: rng.range(0, TAU), rf: 0.12 + 0.88 * Math.sqrt(rng.next()), h: rng.range(10, 300), sp: rng.range(0.7, 1.9), fall: rng.range(25, 70),
      s: rng.range(5, 12), rot: rng.range(0, TAU), rs: rng.range(-3, 3), c: i % 5 === 0 ? F.alt : i % 3 === 0 ? '#ffffff' : F.main, ph: rng.range(0, TAU) });
  }
  const fallers = [];   // glowing snow falling through the whole storm
  for (let i = 0; i < 46; i++) { const a = rng.range(0, TAU), rr = Math.sqrt(rng.next()) * R; fallers.push({ dx: Math.cos(a) * rr, dy: Math.sin(a) * rr, ph: rng.next(), sp: rng.range(0.45, 0.8), c: i % 4 === 0 ? F.alt : '#ffffff' }); }
  const gusts = [];
  for (let i = 0; i < 8; i++) gusts.push({ rf: rng.range(0.35, 0.98), h: rng.range(20, 170), a: rng.range(0, TAU), sp: rng.range(2.2, 3.4), len: rng.range(0.7, 1.3) });
  world.fx.flashScreen('#e8faff', 0.3, 0.25);
  world.fx.ring(p.x, p.y, 30, R, F.main, 0.5, 14);
  world.fx.ring(p.x, p.y, 20, R * 0.7, F.alt, 0.45, 6);
  world.particles.burst('holy', p.x, p.y - 120, 24, { colors: [F.main, '#ffffff', F.alt], r: 60, speed: 1.5 });
  world.particles.burst('frost', p.x, p.y - 40, 16, { r: R * 0.4 });
  sfx(world, 'ice', p.x, { pitch: 0.5 }); sfx(world, 'holy', p.x, { pitch: 0.65, vol: 0.6 }); sfx(world, 'blessing', p.x, { vol: 0.5, pitch: 0.8 });
  return spawnEffect(world, { x: p.x, y: p.y, life, topLayer: true, data: { tick: TN('nive', 'ult', 'firstTick'), drop: TN('nive', 'ult', 'firstFlake'), drops: [], snow: 0, on: true }, update(e, w, dt) {
    const d = e.data;
    if (d.on && (gone(p) || e.t >= b.dur)) { d.on = false; e.life = Math.min(e.life, e.t + 0.5); src.life = 0.5; }
    if (d.on) { const f = Math.min(1, dt * 7); e.x += (p.x - e.x) * f; e.y += (p.y - e.y) * f; }
    src.x = e.x; src.y = e.y;
    for (const fl of flakes) { fl.h -= fl.fall * dt; if (fl.h < 4) { fl.h = 300; fl.a = rng.range(0, TAU); } }
    if (!d.on) return;
    d.tick -= dt;
    if (d.tick <= 0) {
      d.tick += b.tick;
      const hs = hitCircle(w, p, e.x, e.y, R, b.dmg, { kind: 'ice', slow: { amt: b.slow, dur: TN('nive', 'ult', 'slowDur') }, isUlt: true, noFx: true, silent: true, color: F.main, flash: 0.05 });
      for (const t of hs) if (Math.random() < 0.35) w.particles.emit('ice', t.x, midOf(t), { n: 1, speed: 0.4 });
    }
    // glowing snowflakes crash onto monsters
    d.drop -= dt;
    if (d.drop <= 0) {
      d.drop += b.flakeEvery;
      const list = w.enemiesInRadius(e.x, e.y, R).filter((t) => !t.untargetable && !d.drops.some((q) => q.t === t));
      const t = list.length ? list[rng.int(0, list.length - 1)] : null;
      const a = rng.range(0, TAU), rr = Math.sqrt(rng.next()) * R * TN('nive', 'ult', 'flakeScatter');
      d.drops.push({ x: t ? t.x : e.x + Math.cos(a) * rr, y: t ? t.y : e.y + Math.sin(a) * rr, t, k: 0, rot: rng.range(0, TAU) });
    }
    let j = 0;
    for (const q of d.drops) {
      q.k += dt / b.fall;
      if (q.t && !dead(q.t)) { q.x = q.t.x; q.y = q.t.y; }
      if (q.k >= 1) {
        const hs = hitCircle(w, p, q.x, q.y, b.flakeR, b.flakeDmg, { kind: 'ice', freeze: b.freeze, isUlt: true, knockback: TN('nive', 'ult', 'flakeKnockback'), color: F.main });
        w.particles.burst('holy', q.x, q.y - 30, 8, { colors: [F.main, '#ffffff', F.alt], r: 20, speed: 1.1 });
        w.particles.burst('ice', q.x, q.y - 20, 6, { r: 14 });
        w.fx.ring(q.x, q.y, 8, b.flakeR * 1.2, F.main, 0.3, 5);
        w.fx.light(q.x, q.y - 30, 200, F.main, 0.25, 0.9);
        impactFx(w, q.x, q.y - 30, '#ffffff', 1.2);
        if (hs.length) w.shake(3, 0.1);
        sfx(w, 'ice', q.x, { vol: 0.4, pitch: 1.2 + Math.random() * 0.3 });
      } else d.drops[j++] = q;
    }
    d.drops.length = j;
    d.snow -= dt;
    if (d.snow <= 0) {
      d.snow = 0.02;
      const a = rng.range(0, TAU), rr = Math.sqrt(rng.next()) * R;
      w.particles.emit(Math.random() < 0.5 ? 'frost' : 'mote', e.x + Math.cos(a) * rr, e.y + Math.sin(a) * rr - rng.range(0, 160), { n: 1, colors: [F.main, '#ffffff', F.alt] });
    }
    if (Math.random() < dt * 5) sfx(w, 'ice', e.x, { vol: 0.12, pitch: 1.6 + Math.random() * 0.5 });
  }, ground(e, ctx) {
    const k = fade(e.t, e.life, 0.3, 0.5), x = e.x, y = e.y;
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 10, x, y, R);
    g.addColorStop(0, rgba('#ffffff', 0.22 * k)); g.addColorStop(0.5, rgba(F.main, 0.13 * k)); g.addColorStop(1, rgba(F.main, 0.03 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    // spinning wind rings + snowflake glyphs on the ground
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const rr = R * (0.45 + i * 0.22), rot = e.t * (1.6 - i * 0.35);
      ctx.strokeStyle = rgba(i === 1 ? F.alt : F.main, 0.5 * k); ctx.lineWidth = 4 - i;
      for (let s = 0; s < 5; s++) { const a0 = rot + (s * TAU) / 5; ctx.beginPath(); ctx.arc(x, y, rr, a0, a0 + 0.75); ctx.stroke(); }
    }
    for (let s = 0; s < 10; s++) {
      const a = -e.t * 0.5 + (s * TAU) / 10;
      drawFlake(ctx, x + Math.cos(a) * R * 0.9, y + Math.sin(a) * R * 0.9, 11, a * 2, F.main, 0.7 * k);
    }
    ctx.restore();
    zoneDisc(ctx, x, y, R, F.main, 0.8 * k, 5);
  }, render(e, ctx) {
    const k = fade(e.t, e.life, 0.3, 0.5), x = e.x, y = e.y;
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    // wind streaks circling the storm
    for (const gu of gusts) {
      const a0 = gu.a + e.t * gu.sp, rr = R * gu.rf, cy = y - gu.h;
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = rgba(i === 2 ? '#ffffff' : F.main, (0.12 + i * 0.12) * k); ctx.lineWidth = 8 - i * 3;
        ctx.beginPath(); ctx.ellipse(x, cy, rr, rr * 0.42, 0, a0 + gu.len * i * 0.25, a0 + gu.len); ctx.stroke();
      }
    }
    // glowing snow falling through the storm (short slanted streaks)
    for (const f of fallers) {
      const u = (f.ph + e.t * f.sp) % 1, h = 380 * (1 - u), fx = x + f.dx + 60 * (1 - u), fy = y + f.dy * 0.45 - h;
      const al = k * Math.min(1, u * 5) * Math.min(1, (1 - u) * 6);
      ctx.strokeStyle = rgba(f.c, 0.55 * al); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(fx + 10, fy - 26); ctx.lineTo(fx, fy); ctx.stroke();
      glow(ctx, fx, fy, 9, f.c === '#ffffff' ? F.main : F.alt, 0.7 * al);
    }
    // the swirling glowing snow
    for (const fl of flakes) {
      const a = fl.a + e.t * fl.sp, rr = R * fl.rf, back = Math.sin(a) < 0 ? 0.55 : 1;
      const fx = x + Math.cos(a) * rr, fy = y + Math.sin(a) * rr * 0.45 - fl.h;
      const tw = 0.7 + 0.3 * Math.sin(e.t * 6 + fl.ph);
      drawFlake(ctx, fx, fy, fl.s, fl.rot + e.t * fl.rs, fl.c, k * back * tw * Math.min(1, fl.h / 30));
    }
    // the eye of the storm: a glowing snowball of light above Nova
    const ex = x, ey = y - 210 - Math.sin(e.t * 2.2) * 8, pu = 1 + 0.12 * Math.sin(e.t * 7);
    for (let i = 0; i < 8; i++) {   // soft light rays from the glowing snowball
      const a = e.t * 0.6 + (i * TAU) / 8, l = 120 + 30 * Math.sin(e.t * 3 + i);
      ctx.strokeStyle = rgba(i % 2 ? F.alt : F.main, 0.22 * k); ctx.lineWidth = 10;
      ctx.beginPath(); ctx.moveTo(ex + Math.cos(a) * 26, ey + Math.sin(a) * 26); ctx.lineTo(ex + Math.cos(a) * l, ey + Math.sin(a) * l); ctx.stroke();
    }
    glow(ctx, ex, ey, 130 * pu, F.alt, 0.5 * k);
    glow(ctx, ex, ey, 80 * pu, F.main, 0.75 * k);
    glow(ctx, ex, ey, 34, '#ffffff', 0.95 * k);
    ctx.fillStyle = rgba('#ffffff', 0.9 * k);
    ctx.beginPath(); ctx.arc(ex, ey, 15 * pu, 0, TAU); ctx.fill();
    starPath(ctx, ex, ey, 62 * pu, 0.08, 4, e.t * 0.8); ctx.fill();
    ctx.fillStyle = rgba(F.alt, 0.55 * k);
    starPath(ctx, ex, ey, 40 * pu, 0.1, 4, e.t * 0.8 + Math.PI / 4); ctx.fill();
    // crashing glowing snowflakes
    for (const q of e.data.drops) {
      const kk = q.k * q.k, fy = q.y - 30 - (1 - kk) * 520, fx = q.x + (1 - kk) * 90;
      ctx.strokeStyle = rgba(F.main, 0.35); ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 40, fy - 150); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.6); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 22, fy - 90); ctx.stroke();
      drawFlake(ctx, fx, fy, 24, q.rot + q.k * 6, F.main, 1);
      glow(ctx, fx, fy, 40, F.alt, 0.6);
      // landing marker
      ctx.strokeStyle = rgba(F.main, 0.6 * q.k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(q.x, q.y, b.flakeR * (1.3 - 0.3 * q.k), b.flakeR * 0.5 * (1.3 - 0.3 * q.k), 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }, lights(e, L) {
    const k = fade(e.t, e.life, 0.3, 0.5);
    L.add(e.x, e.y - 60, R * 1.3, { color: F.main, intensity: 0.75 * k, glow: 0.4 });
    L.add(e.x, e.y - 190, 260, { color: F.alt, intensity: 0.6 * k, glow: 0.5 });
  }, end(e, w) { w.removeLightSource(src); w.particles.burst('frost', e.x, e.y - 60, 14, { r: R * 0.5 }); } });
}

// ====================================================================================================== NYX
const SPIRIT_COLS = (F) => [F.main, F.alt, F.cyan, F.gold, F.mint, '#ffffff'];

/** Witch's Hex: add curses to a monster; the trait.stacks-th one detonates. */
function hexAdd(world, p, t, n = 1) {
  const T = p.hero.trait;
  if (!T || T.id !== 'witchs_hex' || dead(t)) return;
  const h = t._hex || (t._hex = { n: 0, t: -99 });
  if (world.time - h.t > (T.dur || 5)) h.n = 0;
  h.n += n; h.t = world.time;
  hexMarks(world);
  if (h.n >= (T.stacks || 4)) {
    h.n = 0;
    const F = p.hero.fx, x = t.x, y = t.y;
    hitCircle(world, p, x, y, T.r || 90, T.dmg || 18, { kind: 'dark', stun: T.stun || 0.4, knockback: TN('nyx', 'trait', 'hexKnockback'), color: F.main });
    hexBurst(world, x, y, midOf(t), T.r || 90, F);
  }
}
/** Hex detonation: a violet rune sigil flares and snaps shut. */
function hexBurst(world, x, y, cy, r, F) {
  world.particles.burst('shadow', x, cy, 5, { r: 16 });
  world.particles.burst('void', x, cy, 10, { r: 20, speed: 1.4 });
  world.particles.burst('magic', x, cy, 8, { colors: [F.main, F.alt, '#ffffff'], r: 16, speed: 1.2 });
  world.fx.ring(x, y, 10, r, F.main, 0.3, 6);
  world.fx.light(x, cy, r * 2.5, F.main, 0.25, 0.9);
  sfx(world, 'curse', x, { vol: 0.4, pitch: 1.4 });
  spawnEffect(world, { x, y, life: 0.5, topLayer: true, render(e, ctx) {
    const k = e.t / 0.5, s = r * (0.6 + 0.5 * easeOutCubic(Math.min(1, k * 3))), al = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, cy); ctx.rotate(k * 1.2);
    ctx.strokeStyle = rgba(F.main, 0.9 * al); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, TAU); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i * 2 * TAU) / 5; ctx.lineTo(Math.cos(a) * s * 0.78, Math.sin(a) * s * 0.78); }
    ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.8 * al); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.62, 0, TAU); ctx.stroke();
    ctx.restore();
    glow(ctx, x, cy, s * 1.2, F.main, 0.7 * al);
    glow(ctx, x, cy, s * 0.4, '#ffffff', 0.8 * al);
  } });
}
/** Shared curse markers: little violet runes orbiting above every cursed monster (1 per curse). */
function hexMarks(world) {
  return marker(world, '_v8NyxHex', { update(e, w, dt) {
    const d = e.data;
    d.list.length = 0;
    for (const t of w.enemies) if (!dead(t) && t._hex && t._hex.n > 0 && w.time - t._hex.t < 5) d.list.push(t);
    if (!d.list.length) { d.idle += dt; if (d.idle > 1) e.t = e.life; }
  }, render(e, ctx, w) {
    const tt = w.time;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const t of e.data.list) {
      const n = t._hex.n, cx = t.x, cy = topOf(t) - 18, age = tt - t._hex.t, al = Math.min(1, (5 - age) / 0.6);
      for (let i = 0; i < n; i++) {
        const a = tt * 3 + (i * TAU) / Math.max(1, n), px = cx + Math.cos(a) * 22, py = cy + Math.sin(a) * 7;
        glow(ctx, px, py, 14, '#b26bff', 0.7 * al);
        ctx.fillStyle = rgba('#f0dcff', 0.95 * al);
        starPath(ctx, px, py, 5.5, 0.35, 4, a); ctx.fill();
      }
    }
    ctx.restore();
  } });
}

/** Emma's Hex Bolt: a weaving violet flame with a white-hot heart and orbiting sparks. */
class HexBolt extends HeroProjectile {
  constructor(o) { super(o); this.F = o.F; }
  render(ctx, world) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, s = this.size, F = this.F;
    const a = Math.atan2(this.vy, this.vx);
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    const t0 = this.age * 30 + this.seed;
    this._trail((tx, ty, k, i) => {
      const r = (9 * k + 1.5) * s, j = Math.sin(t0 + i * 1.5) * 4 * s;
      ctx.fillStyle = rgba(i < 2 ? '#f6e8ff' : i % 2 ? F.main : F.alt, 0.5 * k);
      ctx.beginPath(); ctx.arc(tx - Math.sin(a) * j, ty + Math.cos(a) * j, r, 0, TAU); ctx.fill();
    });
    glow(ctx, x, y, 44 * s, F.main, 0.9);
    glow(ctx, x, y, 20 * s, F.alt, 0.6);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s);
    const fl = 1 + Math.sin(t0) * 0.12;
    ctx.fillStyle = rgba(F.main, 0.9);
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.quadraticCurveTo(0, -11 * fl, -26 * fl, 0); ctx.quadraticCurveTo(0, 11 * fl, 14, 0); ctx.fill();
    ctx.fillStyle = rgba(F.alt, 0.85);
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.quadraticCurveTo(0, -6.5, -15 * fl, 0); ctx.quadraticCurveTo(0, 6.5, 11, 0); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(4, 0, 6, 3.6, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 2; i++) {
      const aa = this.age * 18 + i * Math.PI;
      ctx.fillStyle = rgba(i ? F.cyan : '#ffffff', 0.9);
      starPath(ctx, Math.cos(aa) * 4 - 4, Math.sin(aa) * 13, 4.5, 0.3, 4, aa); ctx.fill();
    }
    ctx.restore();
    ctx.globalCompositeOperation = op;
    if (Math.random() < 0.4) world.particles.emit('void', this.x, y, { n: 1, size: 0.7, speed: 0.2 });
  }
}

/** Midnight Orb: flies to the aim point, hovers pulling monsters in, then implodes. */
function midnightOrb(world, p, aim, b, F) {
  const m = handPos(p, aim.angle), sx = m.x, sy = m.y, sz = m.z;
  const tg = reach(p, aim.x, aim.y, b.reach), tx = tg.x, ty = tg.y, Z = 64;
  const t1 = b.flight, t2 = b.flight + b.hover, life = t2 + 0.5, R = b.r;
  sfx(world, 'portal', p.x, { vol: 0.5, pitch: 1.3 });
  return spawnEffect(world, { x: sx, y: sy, life, topLayer: true, data: { tick: TN('nyx', 'skill', 'firstTick'), boom: false, ox: sx, oy: sy, oz: sz, sp: 0 }, update(e, w, dt) {
    const d = e.data, t = e.t;
    if (t < t1) {
      const k = easeOutCubic(t / t1);
      d.ox = sx + (tx - sx) * k; d.oy = sy + (ty - sy) * k; d.oz = sz + (Z - sz) * k + Math.sin(k * Math.PI) * 60;
    } else { d.ox = tx; d.oy = ty; d.oz = Z + Math.sin(t * 3) * 4; }
    e.x = d.ox; e.y = d.oy;
    if (t >= t1 && t < t2) {
      // gravity well: drag monsters toward the centre (bosses / heavy monsters resist)
      for (const en of w.enemiesInRadius(tx, ty, R)) {
        if (en.boss || en.untargetable) continue;
        const dx = tx - en.x, dy = ty - en.y, dd = Math.hypot(dx, dy);
        if (dd < TN('nyx', 'skill', 'pullStopR')) continue;
        const step = Math.min(dd - TN('nyx', 'skill', 'pullCoreR'), b.pull * dt * (1 - Math.min(0.9, en.knockResist || 0) * 0.8));
        en.x += (dx / dd) * step; en.y += (dy / dd) * step;
      }
      d.tick -= dt;
      if (d.tick <= 0) {
        d.tick += b.tick;
        hitCircle(w, p, tx, ty, R, b.tickDmg, { kind: 'dark', isSkill: true, noFx: true, silent: true, color: F.main, flash: 0.05 });
      }
      d.sp -= dt;
      if (d.sp <= 0) {
        d.sp = 0.025;
        const a = rng.range(0, TAU), rr = R * rng.range(0.6, 1);
        w.particles.emit('void', tx + Math.cos(a) * rr, ty + Math.sin(a) * rr - 10, { n: 1, vx: -Math.cos(a) * 160, vy: -Math.sin(a) * 160, size: 1.2 });
      }
    }
    if (!d.boom && t >= t2) {
      d.boom = true;
      const hs = hitCircle(w, p, tx, ty, R, b.dmg, { kind: 'dark', stun: b.stun, knockback: TN('nyx', 'skill', 'implodeKnockback'), isSkill: true, heavy: true, color: F.main });
      for (const en of hs) hexAdd(w, p, en, 1);
      w.fx.flashScreen('#3a1070', 0.18, 0.25);
      w.fx.ring(tx, ty, R * 1.1, 10, F.main, 0.22, 10);
      w.fx.ring(tx, ty, 20, R * 1.15, F.alt, 0.4, 8);
      w.fx.ring(tx, ty, 10, R * 0.8, '#ffffff', 0.3, 4);
      w.fx.light(tx, ty - 60, R * 2.6, F.main, 0.5, 1);
      w.fx.decal(tx, ty, R * 0.6, 'rgba(30,8,60,0.45)', 3);
      w.particles.burst('shadow', tx, ty - Z, 14, { r: 40 });
      w.particles.burst('void', tx, ty - Z, 26, { r: 30, speed: 2 });
      w.particles.burst('magic', tx, ty - Z, 18, { colors: [F.main, F.alt, F.cyan, '#ffffff'], r: 30, speed: 2 });
      w.shake(8 + Math.min(4, hs.length), 0.3);
      if (hs.length) w.hitstop(0.04);
      sfx(w, 'explosion', tx, { vol: 0.55, pitch: 0.7 }); sfx(w, 'curse', tx, { vol: 0.6, pitch: 0.8 });
    }
  }, ground(e, ctx) {
    const t = e.t;
    if (t < t1 * 0.5) return;
    const k = Math.min(1, (t - t1 * 0.5) / (t1 * 0.5 + 0.1)) * (t < t2 ? 1 : Math.max(0, 1 - (t - t2) / 0.3));
    if (k <= 0) return;
    ctx.save();
    const g = ctx.createRadialGradient(tx, ty, 4, tx, ty, R);
    g.addColorStop(0, rgba('#0a0018', 0.55 * k)); g.addColorStop(0.6, rgba(F.dark, 0.3 * k)); g.addColorStop(1, rgba(F.dark, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, R, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let j = 0; j < 5; j++) {
      ctx.strokeStyle = rgba(j % 2 ? F.alt : F.main, 0.55 * k); ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) { const u = i / 24, a = -t * 3 + (j * TAU) / 5 + u * 3.4, rr = R * (1 - u) + 6; ctx.lineTo(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr); }
      ctx.stroke();
    }
    ctx.restore();
    zoneDisc(ctx, tx, ty, R, F.main, 0.7 * k, 4);
  }, render(e, ctx) {
    const d = e.data, t = e.t, x = d.ox, y = d.oy - d.oz;
    if (t >= t2) {
      // implosion flash
      const k = (t - t2) / 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, tx, ty - Z, R * 1.4 * (1 - k * 0.5), F.main, 0.8 * (1 - k));
      glow(ctx, tx, ty - Z, R * 0.6 * (1 - k), '#ffffff', 0.9 * (1 - k));
      ctx.strokeStyle = rgba(F.alt, 0.8 * (1 - k)); ctx.lineWidth = 6 * (1 - k) + 1;
      ctx.beginPath(); ctx.ellipse(tx, ty - Z * (1 - k), R * (0.2 + k), R * (0.2 + k) * 0.4, 0, 0, TAU); ctx.stroke();
      ctx.restore();
      return;
    }
    const grow = t < t1 ? 0.5 + 0.5 * (t / t1) : 1 + 0.15 * Math.min(1, (t - t1) / b.hover), pu = 1 + 0.06 * Math.sin(t * 16);
    const orbR = 30 * grow * pu;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // inward spiralling motes
    if (t >= t1) {
      for (let i = 0; i < 18; i++) {
        const u = (t * 0.9 + i / 18) % 1, a = i * 2.4 + u * 5, rr = R * (1 - u);
        const px = tx + Math.cos(a) * rr, py = ty + Math.sin(a) * rr * 0.6 - Z * u - 6;
        glow(ctx, px, py, 10 + 8 * u, i % 3 ? F.main : F.alt, 0.7 * u);
      }
    }
    glow(ctx, x, y, orbR * 4, F.main, 0.65);
    glow(ctx, x, y, orbR * 2.2, F.alt, 0.45);
    // accretion ring (back half)
    const rot = t * 5;
    ctx.lineWidth = 4;
    for (let i = 0; i < 2; i++) {
      ctx.strokeStyle = rgba(i ? F.cyan : F.main, 0.7);
      ctx.beginPath(); ctx.ellipse(x, y, orbR * (2 + i * 0.5), orbR * (0.55 + i * 0.12), -0.25 + i * 0.4, Math.PI + rot * (i ? -1 : 1) * 0.1, TAU + rot * (i ? -1 : 1) * 0.1); ctx.stroke();
    }
    ctx.restore();
    // black core with violet rim
    const g = ctx.createRadialGradient(x - orbR * 0.2, y - orbR * 0.2, 1, x, y, orbR);
    g.addColorStop(0, '#000000'); g.addColorStop(0.7, '#12002a'); g.addColorStop(1, F.dark);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, orbR, 0, TAU); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.main, 0.95); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, orbR, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.7); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, orbR * 0.86, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke();
    // accretion ring (front half) + crescent sparkles
    for (let i = 0; i < 2; i++) {
      ctx.strokeStyle = rgba(i ? F.cyan : F.alt, 0.85); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y, orbR * (2 + i * 0.5), orbR * (0.55 + i * 0.12), -0.25 + i * 0.4, rot * (i ? -1 : 1) * 0.1, Math.PI + rot * (i ? -1 : 1) * 0.1); ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const a = rot + (i * TAU) / 4, px = x + Math.cos(a) * orbR * 2.1, py = y + Math.sin(a) * orbR * 0.6;
      ctx.fillStyle = rgba(i % 2 ? '#ffffff' : F.gold, 0.9);
      starPath(ctx, px, py, 6, 0.3, 4, a); ctx.fill();
    }
    ctx.restore();
  }, lights(e, L) {
    const d = e.data;
    L.add(d.ox, d.oy - 40, (e.t < t2 ? 240 : 360), { color: F.main, intensity: 0.75, glow: 0.4 });
  } });
}

/** Cute glowing spirit: teardrop ghost with a wavy tail and two eyes, heading `ang` (screen space). */
function drawSpirit(ctx, x, y, s, ang, col, t, alpha) {
  if (alpha <= 0.01) return;
  glow(ctx, x, y, 34 * s, col, 0.8 * alpha);
  glow(ctx, x, y, 14 * s, '#ffffff', 0.5 * alpha);
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  if (Math.cos(ang) < 0) ctx.scale(1, -1);
  const w1 = Math.sin(t * 16) * 5 * s, w2 = Math.sin(t * 16 + 1.4) * 3 * s;
  const body = () => {
    ctx.beginPath(); ctx.moveTo(0, -10 * s);
    ctx.bezierCurveTo(-12 * s, -10 * s, -20 * s, w2 - 5 * s, -32 * s, w1);
    ctx.bezierCurveTo(-20 * s, w2 + 6 * s, -12 * s, 10 * s, 0, 10 * s);
    ctx.arc(0, 0, 10 * s, Math.PI / 2, -Math.PI / 2, true);
    ctx.closePath();
  };
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(col, 0.55 * alpha); ctx.save(); ctx.scale(1.25, 1.25); body(); ctx.fill(); ctx.restore();
  ctx.globalCompositeOperation = op;
  const g = ctx.createRadialGradient(2 * s, -2 * s, 1, 0, 0, 24 * s);
  g.addColorStop(0, rgba('#ffffff', 0.98 * alpha)); g.addColorStop(0.45, rgba(shade(col, 0.45), 0.95 * alpha)); g.addColorStop(1, rgba(col, 0.85 * alpha));
  ctx.fillStyle = g; body(); ctx.fill();
  ctx.fillStyle = rgba('#2a1040', 0.9 * alpha);
  ctx.beginPath(); ctx.ellipse(2.5 * s, -2.6 * s, 1.5 * s, 2.3 * s, 0, 0, TAU); ctx.ellipse(6.6 * s, -2.6 * s, 1.5 * s, 2.3 * s, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#2a1040', 0.8 * alpha); ctx.lineWidth = 1.2 * s;
  ctx.beginPath(); ctx.arc(4.6 * s, 1.5 * s, 1.8 * s, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.restore();
}

/** Spirit Swarm: colourful spirits erupt around Emma and hunt monsters. */
function spiritSwarm(world, p, b, F) {
  const cols = SPIRIT_COLS(F), N = b.count, spirits = [], claim = new Map();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    spirits.push({ x: p.x, y: p.y, z: 70, vx: Math.cos(a) * 340, vy: Math.sin(a) * 220, vz: rng.range(60, 200), a, col: cols[i % cols.length],
      state: 'out', st: rng.range(0.35, 0.65), dives: 0, target: null, trail: [], s: rng.range(1.15, 1.4), ph: rng.range(0, TAU), al: 1, hx: Math.cos(a) });
  }
  const life = b.dur + 1.2;
  world.fx.flashScreen('#c890ff', 0.22, 0.25);
  world.fx.ring(p.x, p.y, 20, 260, F.main, 0.5, 12);
  world.fx.ring(p.x, p.y, 10, 180, F.alt, 0.45, 6);
  world.fx.light(p.x, p.y - 60, 520, F.main, 0.6, 1);
  world.particles.burst('magic', p.x, p.y - 70, 26, { colors: cols, r: 40, speed: 1.8 });
  sfx(world, 'curse', p.x, { pitch: 0.7, vol: 0.6 }); sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.5 }); sfx(world, 'blessing', p.x, { pitch: 1.2, vol: 0.45 });
  const pick = (w, sp) => {
    let best = null, bs = Infinity;
    for (const en of w.enemies) {
      if (dead(en) || en.untargetable) continue;
      const d = Math.hypot(en.x - p.x, en.y - p.y);
      if (d > b.range) continue;
      const sc = Math.hypot(en.x - sp.x, en.y - sp.y) + (claim.get(en) || 0) * TN('nyx', 'ult', 'claimPenalty') - (en.boss || en.elite ? TN('nyx', 'ult', 'bossPriority') : 0);
      if (sc < bs) { bs = sc; best = en; }
    }
    if (best) claim.set(best, (claim.get(best) || 0) + 1);
    return best;
  };
  const release = (sp) => { if (sp.target) { const c = claim.get(sp.target) || 1; claim.set(sp.target, c - 1); sp.target = null; } };
  const pop = (w, sp, big) => {
    const sy = sp.y - sp.z;
    w.particles.burst('magic', sp.x, sy, big ? 14 : 7, { colors: big ? cols : [sp.col, '#ffffff'], r: big ? 18 : 10, speed: big ? 1.6 : 1 });
    w.particles.burst('spark', sp.x, sy, big ? 8 : 4, { colors: [sp.col, '#ffffff'], speed: 0.9 });
    impactFx(w, sp.x, sy, sp.col, big ? 1.4 : 0.9);
    if (big) { w.fx.ring(sp.x, sp.y, 8, 90, sp.col, 0.3, 5); w.fx.light(sp.x, sy, 220, sp.col, 0.25, 0.9); }
  };
  return spawnEffect(world, { x: p.x, y: p.y, life, topLayer: true, data: { cx: p.x, cy: p.y }, update(e, w, dt) {
    const d = e.data;
    if (!gone(p)) { d.cx = p.x; d.cy = p.y; }
    e.x = d.cx; e.y = d.cy;
    const ending = e.t >= b.dur;
    for (const sp of spirits) {
      if (sp.state === 'done') continue;
      sp.st -= dt;
      if (ending && sp.state !== 'leave') { release(sp); sp.state = 'leave'; sp.st = 0.9; sp.vz = 300; }
      let ax = 0, ay = 0, az = 0, maxV = b.speed;
      if (sp.state === 'out') {
        // spiral outward around Emma
        const dx = sp.x - d.cx, dy = sp.y - d.cy, dd = Math.hypot(dx, dy) || 1;
        ax = (-dy / dd) * 900 + (dx / dd) * (dd < 170 ? 400 : -200); ay = (dx / dd) * 600 + (dy / dd) * (dd < 140 ? 300 : -150);
        az = (110 - sp.z) * 6;
        if (sp.st <= 0) sp.state = 'seek';
      } else if (sp.state === 'seek' || sp.state === 'rise') {
        if (sp.state === 'rise') { az = (150 - sp.z) * 8; if (sp.st <= 0) sp.state = 'seek'; }
        if (sp.state === 'seek' && (!sp.target || dead(sp.target))) { release(sp); sp.target = pick(w, sp); }
        const t = sp.state === 'seek' ? sp.target : null;
        if (t) {
          const tz = Math.max(30, (t.drawH || t.height || 80) * 0.5 + (t.z || 0) + (t.flying ? t.hover || 0 : 0));
          const dx = t.x - sp.x, dy = t.y - sp.y, dz = tz - sp.z, dd = Math.hypot(dx, dy) || 1;
          const acc = b.rise ? TN('nyx', 'ult', 'homingAccelV2') : TN('nyx', 'ult', 'homingAccel');   // Spirit Swarm v2: sharper homing
          ax = (dx / dd) * acc; ay = (dy / dd) * acc; az = dz * 10;
          maxV = b.speed * TN('nyx', 'ult', 'diveSpeedMul');
          if (dd < TN('nyx', 'ult', 'diveReach') + (t.r || 20) * 0.5 && Math.abs(dz) < 70) {
            sp.dives++;
            hitCircle(w, p, t.x, t.y, b.hitR, b.dmg, { kind: 'dark', isUlt: true, knockback: TN('nyx', 'ult', 'knockback'), color: sp.col });
            const last = sp.dives >= b.dives;
            pop(w, sp, last);
            sfx(w, 'holy', t.x, { vol: 0.3, pitch: 1.5 + Math.random() * 0.5 });
            release(sp);
            if (last) { sp.state = 'burst'; sp.st = 0.3; }
            else { sp.state = 'rise'; sp.st = b.rise || TN('nyx', 'ult', 'riseDur'); /* quick short bounce -> rapid dives */ const kb = b.rise ? 0.25 : 0.6; sp.vx = -sp.vx * kb + rng.range(-200, 200) * kb / 0.6; sp.vy = -sp.vy * kb + rng.range(-150, 150) * kb / 0.6; sp.vz = 260; }
          }
        } else if (sp.state === 'seek') {
          // nothing to hunt: circle Emma
          const a = e.t * 2 + sp.ph, gx = d.cx + Math.cos(a) * 130, gy = d.cy + Math.sin(a) * 70;
          ax = (gx - sp.x) * 12 - sp.vx * 2; ay = (gy - sp.y) * 12 - sp.vy * 2; az = (120 - sp.z) * 6;
        }
      } else if (sp.state === 'burst') {
        sp.al = Math.max(0, sp.st / 0.3); sp.vx *= 0.9; sp.vy *= 0.9;
        if (sp.st <= 0) sp.state = 'done';
      } else if (sp.state === 'leave') {
        az = 500; sp.al = Math.max(0, sp.st / 0.9);
        if (sp.st <= 0) { sp.state = 'done'; w.particles.burst('magic', sp.x, sp.y - sp.z, 4, { colors: [sp.col, '#ffffff'], r: 8 }); }
      }
      sp.vx += ax * dt; sp.vy += ay * dt; sp.vz += az * dt;
      const v = Math.hypot(sp.vx, sp.vy);
      if (v > maxV) { sp.vx *= maxV / v; sp.vy *= maxV / v; }
      sp.vz = Math.max(-500, Math.min(500, sp.vz)) * Math.exp(-2 * dt);
      sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.z = Math.max(16, sp.z + sp.vz * dt);
      if (Math.abs(sp.vx) > 30) sp.hx = Math.sign(sp.vx);
      sp.trail.push(sp.x, sp.y - sp.z);
      if (sp.trail.length > 20) sp.trail.splice(0, 2);
      if (Math.random() < dt * 8) w.particles.emit('magic', sp.x, sp.y - sp.z, { n: 1, colors: [sp.col, '#ffffff'], size: 0.7, speed: 0.3 });
    }
    if (spirits.every((sp) => sp.state === 'done')) e.t = Math.max(e.t, e.life - 0.01);
  }, ground(e, ctx) {
    // magic circle under Emma while the swarm is out
    const k = fade(e.t, b.dur + 0.4, 0.25, 0.5), x = e.data.cx, y = e.data.cy;
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    const R = 120;
    ctx.strokeStyle = rgba(F.main, 0.7 * k); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(F.alt, 0.6 * k); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, R * 0.78, 0, TAU); ctx.stroke();
    // crescent moon + star points
    ctx.fillStyle = rgba(F.gold, 0.5 * k);
    ctx.beginPath(); ctx.arc(x, y, R * 0.42, 0, TAU); ctx.arc(x + R * 0.15, y - R * 0.08, R * 0.36, 0, TAU, true); ctx.fill();
    for (let i = 0; i < 6; i++) {
      const a = e.t * 0.8 + (i * TAU) / 6;
      ctx.fillStyle = rgba(SPIRIT_COLS(F)[i], 0.8 * k);
      starPath(ctx, x + Math.cos(a) * R * 0.89, y + Math.sin(a) * R * 0.89, 9, 0.35, 4, a); ctx.fill();
    }
    ctx.restore();
  }, render(e, ctx) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const sp of spirits) {
      if (sp.state === 'done') continue;
      const tr = sp.trail, n = tr.length / 2;
      for (let i = 1; i < n; i++) {
        const k = i / n;
        ctx.strokeStyle = rgba(sp.col, 0.5 * k * sp.al); ctx.lineWidth = 12 * k * sp.s + 1;
        ctx.beginPath(); ctx.moveTo(tr[(i - 1) * 2], tr[(i - 1) * 2 + 1]); ctx.lineTo(tr[i * 2], tr[i * 2 + 1]); ctx.stroke();
      }
    }
    ctx.restore();
    for (const sp of spirits) {
      if (sp.state === 'done') continue;
      const ang = Math.atan2(sp.vy * 0.6 - sp.vz * 0.4, sp.vx || sp.hx);
      const sc = sp.state === 'burst' ? sp.s * (1 + (1 - sp.al) * 0.8) : sp.s;
      drawSpirit(ctx, sp.x, sp.y - sp.z, sc, ang, sp.col, e.t + sp.ph, sp.al);
    }
  }, lights(e, L) {
    for (let i = 0; i < spirits.length; i += 3) { const sp = spirits[i]; if (sp.state !== 'done') L.add(sp.x, sp.y - sp.z, 150, { color: sp.col, intensity: 0.6, glow: 0.4 }); }
  } });
}

// ====================================================================================================== CORALIE
const WATER = (F) => [F.main, F.alt, '#ffffff', F.core];
const soaked = (w, t) => !!t && t._soakT > w.time;
/** Riptide: soak a monster (slow) for trait.dur s. */
function soak(world, p, t) {
  const T = p.hero.trait;
  if (!T || T.id !== 'riptide' || dead(t)) return;
  t._soakT = world.time + (T.dur || 3);
  applyStatus(t, { slow: { amt: T.slow || 0.15, dur: T.dur || 3 } });
  soakMarks(world);
}
const ripBonus = (p) => { const T = p.hero.trait; return T && T.id === 'riptide' ? T.bonus || 0.15 : 0; };
const soakMul = (w, p, t) => (soaked(w, t) ? 1 + ripBonus(p) : 1);
/** Area hit that deals +bonus to soaked monsters (two passes, so each target gets its own multiplier), then soaks. */
function tideCircle(w, p, x, y, r, dmg, opts) {
  const f0 = opts.filter, bonus = ripBonus(p);
  const a = hitCircle(w, p, x, y, r, dmg, Object.assign({}, opts, { filter: (t) => !soaked(w, t) && (!f0 || f0(t)) }));
  const b = hitCircle(w, p, x, y, r, dmg * (1 + bonus), Object.assign({}, opts, { filter: (t) => soaked(w, t) && (!f0 || f0(t)) }));
  const hs = a.concat(b);
  for (const t of hs) soak(w, p, t);
  return hs;
}
/** Line hit with the soak bonus (hitLine has no filter: split the targets with temporary exclude sets). */
function tideLine(w, p, x1, y1, x2, y2, width, dmg, opts) {
  const ex = opts.exclude || new Set(), ex1 = new Set(ex), ex2 = new Set(ex);
  for (const t of w.enemies) (soaked(w, t) ? ex1 : ex2).add(t);
  const a = hitLine(w, p, x1, y1, x2, y2, width, dmg, Object.assign({}, opts, { exclude: ex1 }));
  const b = hitLine(w, p, x1, y1, x2, y2, width, dmg * (1 + ripBonus(p)), Object.assign({}, opts, { exclude: ex2 }));
  const hs = a.concat(b);
  for (const t of hs) { ex.add(t); soak(w, p, t); }
  return hs;
}
/** Shared soak markers: a rippling water ring at the feet and dripping drops. */
function soakMarks(world) {
  return marker(world, '_v8CoralieSoak', { update(e, w, dt) {
    const d = e.data;
    d.list.length = 0;
    for (const t of w.enemies) if (!dead(t) && soaked(w, t)) d.list.push(t);
    if (!d.list.length) { d.idle += dt; if (d.idle > 1) e.t = e.life; return; }
    for (const t of d.list) if (Math.random() < dt * 5) w.particles.emit('spark', t.x + (Math.random() - 0.5) * (t.r || 20) * 1.4, midOf(t) + rng.range(-20, 20), { n: 1, colors: ['#7fdcff', '#bff4ff'], vy: 140, speed: 0.15, size: 0.7 });
  }, ground(e, ctx, w) {
    const tt = w.time;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const t of e.data.list) {
      const left = t._soakT - tt, al = Math.min(1, left / 0.5), rr = (t.r || 24) * 1.35;
      for (let i = 0; i < 2; i++) {
        const u = (tt * 0.9 + i * 0.5) % 1;
        ctx.strokeStyle = rgba('#5fe0ff', 0.55 * (1 - u) * al); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(t.x, t.y, rr * (0.6 + 0.6 * u), rr * (0.6 + 0.6 * u) * 0.38, 0, 0, TAU); ctx.stroke();
      }
    }
    ctx.restore();
  } });
}

/** Mary's Bubble Shot: a glowing water bubble with a rim light, swirl and a trail of tiny bubbles. */
class Bubble extends HeroProjectile {
  constructor(o) { super(o); this.F = o.F; }
  render(ctx, world) {
    if (this.delay > 0) return;
    const F = this.F, x = this.x, y = this.y - this.z, s = this.size, R = 13 * s * (1 + 0.06 * Math.sin(this.age * 20 + this.seed));
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    let px = x, py = y;
    ctx.lineCap = 'round';
    this._trail((tx, ty, k, i) => {
      ctx.strokeStyle = rgba(F.main, 0.35 * k); ctx.lineWidth = 12 * s * k + 1;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
      px = tx; py = ty;
      if (i % 3 === 1) {
        const j = Math.sin(this.seed * 3 + i * 2.1) * 8 * s;
        ctx.strokeStyle = rgba('#ffffff', 0.7 * k); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(tx + j * 0.5, ty + j - 3, (2 + 3 * k) * s, 0, TAU); ctx.stroke();
      }
    });
    glow(ctx, x, y, R * 3.6, F.main, 0.8);
    ctx.globalCompositeOperation = op;
    const g = ctx.createRadialGradient(x - R * 0.3, y - R * 0.3, 1, x, y, R);
    g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.5, rgba(F.main, 0.45)); g.addColorStop(1, rgba(F.deep, 0.75));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.9); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.alt, 0.8); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, R * 0.55, this.age * 9, this.age * 9 + 3.6); ctx.stroke();
    ctx.globalCompositeOperation = op;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.ellipse(x - R * 0.38, y - R * 0.42, R * 0.28, R * 0.16, -0.7, 0, TAU); ctx.fill();
  }
}
/** Water splash at a point (cosmetic). */
function splashFx(world, x, y, z, r, F, power = 1) {
  world.particles.burst('spark', x, y - z, Math.round(7 * power), { colors: WATER(F), speed: 0.8 + 0.2 * power });
  world.particles.burst('frost', x, y - z, Math.round(4 * power), { colors: [F.main, F.alt], r: r * 0.3 });
  world.particles.burst('ice', x, y - z, Math.round(3 * power), { colors: [F.main, '#ffffff'], r: r * 0.2, speed: 0.6 });
  world.fx.ring(x, y, 6, r, F.main, 0.3, 3 + power);
  world.fx.light(x, y - z, r * 2.2, F.main, 0.2, 0.8);
}

// side profile of the breaking wave (u along the travel direction, fraction of the wave height), back -> lip -> front foot
const WAVE = [[-100, 0], [-82, 0.08], [-62, 0.22], [-42, 0.45], [-24, 0.72], [-9, 0.92], [5, 1], [19, 0.97], [31, 0.86], [38, 0.72],
  [33, 0.62], [24, 0.6], [16, 0.52], [12, 0.38], [13, 0.2], [20, 0.06], [26, 0]];
const SLICES = [-1, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1];
/** Tidal Wave: a curling wave crest rushes forward, carrying monsters with it. */
function tidalWave(world, p, a, b, F) {
  const ca = Math.cos(a), sa = Math.sin(a), qx = -sa, qy = ca;
  const x0 = p.x + ca * 40, y0 = p.y + sa * 26, half = b.width / 2;
  const life = b.range / b.speed + 0.25, run = b.range / b.speed;
  const hits = new Set();
  const N = 15, ph = [];
  for (let i = 0; i <= N; i++) ph.push(rng.range(0, TAU));
  world.fx.light(x0, y0 - 40, 280, F.main, 0.3, 0.9);
  sfx(world, 'dash', p.x, { pitch: 0.55, vol: 0.8 }); sfx(world, 'ice', p.x, { pitch: 0.45, vol: 0.5 });
  return spawnEffect(world, { x: x0, y: y0, life, sortBias: 30, data: { px: x0, py: y0, k: 0, sp: 0 }, update(e, w, dt) {
    const d = e.data, k = Math.min(b.range, b.speed * e.t);
    const nx = x0 + ca * k, ny = y0 + sa * k;
    if (e.t <= run + dt) {
      const hs = tideLine(w, p, d.px - ca * TN('coralie', 'skill', 'hitBack'), d.py - sa * TN('coralie', 'skill', 'hitBack'), nx, ny, b.width, b.dmg, { exclude: hits, kind: 'water', knockback: b.knockback, kx: ca, ky: sa, isSkill: true, color: F.main });
      for (const t of hs) splashFx(w, t.x, t.y, (t.drawH || t.height || 80) * 0.5, 50, F, 1);
      if (hs.length) { w.hitstop(0.02); w.camera.kick(ca, sa, 4); sfx(w, 'hit_heavy', nx, { vol: 0.35, pitch: 1.4 }); }
      // the water carries what it hit along with the crest
      for (const t of hits) {
        if (dead(t) || t.boss || (t.knockResist || 0) >= 0.9) continue;
        const ux = t.x - x0, uy = t.y - y0, u = ux * ca + uy * sa, lat = ux * qx + uy * qy;
        if (u < k - TN('coralie', 'skill', 'carryBack') || u > k + TN('coralie', 'skill', 'carryFront') || Math.abs(lat) > half + (t.r || 20)) continue;
        const step = Math.min(b.speed * dt * TN('coralie', 'skill', 'carryMul'), k + TN('coralie', 'skill', 'carryLead') - u) * (1 - (t.knockResist || 0));
        if (step > 0) { t.x += ca * step; t.y += sa * step; }
      }
    }
    d.px = nx; d.py = ny; d.k = k; e.x = nx; e.y = ny;
    d.sp -= dt;
    if (d.sp <= 0 && e.t < run) {
      d.sp = 0.02;
      const s = rng.range(-half, half);
      w.particles.emit('spark', nx + qx * s, ny + qy * s - rng.range(40, 90), { n: 1, colors: WATER(F), speed: 0.6, vy: -60 });
      if (Math.random() < 0.5) w.particles.emit('frost', nx + qx * s - ca * 40, ny + qy * s - 30, { n: 1, colors: [F.main, F.alt] });
    }
  }, ground(e, ctx) {
    // wet foam trail behind the wave
    const d = e.data, k = d.k, fk = Math.min(1, (life - e.t) / 0.4);
    if (k < 10) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const bx = x0 + ca * Math.max(0, k - 260), by = y0 + sa * Math.max(0, k - 260);
    const g = ctx.createLinearGradient(bx, by, d.px, d.py);
    g.addColorStop(0, rgba(F.main, 0)); g.addColorStop(1, rgba(F.main, 0.28 * fk));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx + qx * half * 0.9, by + qy * half * 0.9); ctx.lineTo(d.px + qx * half, d.py + qy * half);
    ctx.lineTo(d.px - qx * half, d.py - qy * half); ctx.lineTo(bx - qx * half * 0.9, by - qy * half * 0.9);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }, render(e, ctx) {
    // the wave is drawn as side-profile slices across its width, back to front: a curling crest seen from the side
    // when it travels left / right, a wall of water when it travels up / down the screen
    const d = e.data, t = e.t;
    const grow = easeOutBack(Math.min(1, t / 0.18)), shrink = t < run ? 1 : Math.max(0, 1 - (t - run) / 0.25);
    const H = 112 * grow * shrink, cx = d.px, cy = d.py;
    if (H <= 1) return;
    const g = ctx.createLinearGradient(0, cy + half * Math.abs(qy) + 10, 0, cy - H - half * Math.abs(qy));
    g.addColorStop(0, rgba(F.dark, 0.85)); g.addColorStop(0.35, rgba(F.deep, 0.88)); g.addColorStop(0.75, rgba(F.main, 0.92)); g.addColorStop(1, rgba('#e0fdff', 0.97));
    const sl = SLICES.slice().sort((a2, b2) => a2 * qy - b2 * qy);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const sn of sl) {
      const s = sn * half, j = Math.round((sn + 1) * 7);
      const hj = H * (1 - Math.pow(Math.abs(sn), 3) * 0.55) * (0.9 + 0.1 * Math.sin(t * 9 + ph[j % ph.length]));
      const uo = 16 * (1 - sn * sn) + 4 * Math.sin(t * 7 + j), bx = cx + qx * s, by = cy + qy * s;
      const P = (q) => ({ x: bx + ca * (q[0] * 1.3 + uo), y: by + sa * (q[0] * 1.3 + uo) - q[1] * hj });
      const pts = WAVE.map(P);
      ctx.fillStyle = g;
      ctx.beginPath(); for (const q of pts) ctx.lineTo(q.x, q.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(F.dark, 0.55); ctx.lineWidth = 1.6; ctx.stroke();
      // bright crest line + glints on the face
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#bff8ff', 0.55); ctx.lineWidth = 3;
      ctx.beginPath(); for (let i = 3; i <= 8; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
      ctx.strokeStyle = rgba(F.alt, 0.3); ctx.lineWidth = 2;
      ctx.beginPath(); for (let i = 1; i <= 5; i++) { const q = P([WAVE[i][0] + 6, WAVE[i][1] * 0.62]); ctx.lineTo(q.x, q.y); } ctx.stroke();
      ctx.restore();
      // foam on the crest and the curling lip
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = rgba(F.deep, 0.45); ctx.lineWidth = 1.2;
      for (let i = 5; i <= 9; i++) {
        const q = pts[i], r = (i === 9 ? 6 : 8) * (0.85 + 0.25 * Math.sin(t * 14 + i * 1.7 + j)) * (0.6 + 0.4 * hj / H);
        ctx.beginPath(); ctx.arc(q.x, q.y + 2, r, 0, TAU); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
  }, top(e, ctx) {
    const d = e.data, k = fade(e.t, life, 0.1, 0.3);
    glow(ctx, d.px, d.py - 50, half * 1.4, F.main, 0.4 * k);
  }, lights(e, L) { L.add(e.data.px, e.data.py - 40, 300, { color: F.main, intensity: 0.8, glow: 0.35 }); } });
}

/** Water Prison: a water orb flies to one monster and traps it in a glowing bubble, then explodes. */
function waterPrison(world, p, aim, b, F) {
  const near = (x, y, r, fn) => { let best = null, bd = r * r; for (const en of world.enemies) { if (dead(en) || en.untargetable || (fn && !fn(en))) continue; const d2 = (en.x - x) ** 2 + (en.y - y) ** 2 - (en.r || 0) ** 2; if (d2 < bd) { bd = d2; best = en; } } return best; };
  const target = near(aim.x, aim.y, b.r + TN('coralie', 'ult', 'searchPad')) || near(aim.x, aim.y, b.search) || near(p.x, p.y, TN('coralie', 'ult', 'fallbackSearch'));
  const m = handPos(p, Math.atan2(aim.y - p.y, aim.x - p.x));
  const tx = target ? target.x : aim.x, ty = target ? target.y : aim.y;
  const boss = !!(target && target.boss);
  const H = target ? Math.min(boss ? 380 : 220, target.drawH || target.height || 90) : 90;
  const R = Math.max(66, Math.min(boss ? 210 : 150, Math.max(H * 0.62, (target ? target.r || 24 : 30) * 1.9)));
  const fl = b.flight, hold = target ? b.hold : TN('coralie', 'ult', 'emptyHold'), life = fl + hold + 0.9;
  sfx(world, 'ice', p.x, { pitch: 0.6, vol: 0.6 }); sfx(world, 'holy', p.x, { pitch: 0.9, vol: 0.5 });
  const d0 = { store: 0, tick: b.tick, boomed: false, caught: false, gx: tx, gy: ty, lift: 0, sp: 0, off: null, bx: tx, by: ty };
  function boom(e, w) {
    const d = e.data;
    if (d.boomed) return;
    d.boomed = true; d.boomT = e.t;
    e.life = Math.min(e.life, e.t + 0.9);
    if (d.off) { d.off(); d.off = null; }
    const x = d.bx, y = d.by, cy = y - H * 0.5 - (target && !boss ? 28 : 0);
    if (target && !boss) target.z = 0;
    const ex = new Set();
    if (target && !dead(target)) {
      ex.add(target);
      const total = (b.dmg + d.store * b.store) * soakMul(w, p, target);
      dealDamage(w, target, total, { source: p, kind: 'water', isUlt: true, heavy: true, color: F.main, numSize: 46 });
    }
    tideCircle(w, p, x, y, b.boomR, b.splash, { exclude: ex, kind: 'water', isUlt: true, knockback: b.knockback, color: F.main });
    w.fx.flashScreen('#c8f6ff', 0.25, 0.3);
    w.fx.ring(x, y, 20, b.boomR * 1.2, F.main, 0.45, 14);
    w.fx.ring(x, y, 10, b.boomR * 0.85, '#ffffff', 0.35, 6);
    w.fx.ring(x, y, R * 0.5, b.boomR * 1.5, F.alt, 0.6, 4);
    w.fx.light(x, y - 60, b.boomR * 3, F.main, 0.6, 1);
    w.fx.decal(x, y, b.boomR * 0.75, 'rgba(40,140,220,0.3)', 4);
    w.particles.burst('spark', x, cy, 30, { colors: WATER(F), r: R * 0.5, speed: 2 });
    w.particles.burst('frost', x, cy, 18, { colors: [F.main, F.alt, '#ffffff'], r: R * 0.8, speed: 1.6 });
    w.particles.burst('ice', x, cy, 14, { colors: [F.main, '#ffffff'], r: R * 0.5, speed: 1.4 });
    w.shake(12, 0.4); w.hitstop(0.06);
    sfx(w, 'explosion', x, { pitch: 1.25, vol: 0.8 }); sfx(w, 'ice', x, { pitch: 0.4, vol: 0.7 }); sfx(w, 'thunder', x, { pitch: 1.6, vol: 0.3 });
    // the splash crown: water drops flung out on arcs
    const drops = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + rng.range(-0.1, 0.1), sp = rng.range(220, 520);
      drops.push({ x, y, z: y - cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6, vz: rng.range(250, 620), s: rng.range(4, 9) });
    }
    d.drops = drops;
  }
  return spawnEffect(world, { x: tx, y: ty, life, topLayer: true, data: d0, update(e, w, dt) {
    const d = e.data, t = e.t;
    if (target && !dead(target) && !d.boomed) { d.bx = target.x; d.by = target.y; }
    e.x = d.bx; e.y = d.by;
    if (t < fl) return;
    if (!d.caught) {
      d.caught = true;
      if (target) {
        d.gx = target.x; d.gy = target.y;
        d.off = w.events.on('damage', (ev) => { if (ev.target === target && !d.boomed) d.store += ev.amount || 0; });
        floatLabel(w, target, 'TRAPPED', F.main);
        if (boss) applyStatus(target, { stun: b.bossStun });   // bosses: shortened by their CC resistance
      }
      w.fx.ring(d.bx, d.by, 10, R * 1.3, F.main, 0.4, 8);
      w.fx.light(d.bx, d.by - H * 0.5, R * 3, F.main, 0.4, 1);
      w.particles.burst('spark', d.bx, d.by - H * 0.5, 14, { colors: WATER(F), r: R * 0.4, speed: 1.2 });
      w.particles.burst('frost', d.bx, d.by - H * 0.5, 10, { colors: [F.main, F.alt], r: R * 0.5 });
      w.shake(4, 0.15);
      sfx(w, 'shield', d.bx, { pitch: 1.6, vol: 0.5 }); sfx(w, 'ice', d.bx, { pitch: 0.8, vol: 0.5 });
    }
    const held = t - fl;
    if (!d.boomed && target && !dead(target)) {
      if (!boss) {
        target.x = d.gx; target.y = d.gy;
        target.status.stun = Math.max(target.status.stun, 0.15);
        target.status.knock.x = 0; target.status.knock.y = 0;
        d.lift = Math.min(1, held / 0.6);
        target.z = d.lift * (26 + 6 * Math.sin(held * 2.2));
      } else applyStatus(target, { slow: { amt: b.bossSlow, dur: 0.25 } });
      if (target._soakT == null || target._soakT < w.time + 0.5) soak(w, p, target);
      d.tick -= dt;
      if (d.tick <= 0) {
        d.tick += b.tick;
        dealDamage(w, target, b.tickDmg * soakMul(w, p, target), { source: p, kind: 'water', isUlt: true, silent: true, noFx: true, flash: 0.05, color: F.main });
        if (!dead(target)) w.particles.emit('spark', target.x + rng.range(-R, R) * 0.5, d.by - H * 0.5 + rng.range(-R, R) * 0.5, { n: 1, colors: ['#ffffff', F.alt], vy: -80, speed: 0.2 });
      }
      d.sp -= dt;
      if (d.sp <= 0) { d.sp = 0.08; w.particles.emit('frost', d.bx + rng.range(-R, R) * 0.7, d.by - H * 0.5 + rng.range(-R, R) * 0.7, { n: 1, colors: [F.main, F.alt] }); }
      if (held >= hold) boom(e, w);
    } else if (!d.boomed && (!target || dead(target))) boom(e, w);
  }, render(e, ctx) {
    const d = e.data, t = e.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (t < fl) {
      // the water orb flying from the staff, spiralling droplets around it
      const k = easeOutCubic(t / fl), cyT = d.by - H * 0.5;
      const x = m.x + (d.bx - m.x) * k, y = (m.y - m.z) + (cyT - (m.y - m.z)) * k - Math.sin(k * Math.PI) * 70;
      glow(ctx, x, y, 60, F.main, 0.9); glow(ctx, x, y, 22, '#ffffff', 0.9);
      for (let i = 0; i < 4; i++) { const a = t * 30 + (i * TAU) / 4; glow(ctx, x + Math.cos(a) * 18, y + Math.sin(a) * 18, 8, F.alt, 0.9); }
      ctx.restore();
      return;
    }
    if (d.boomed) {
      const k = (t - d.boomT) / 0.9, cy = d.by - H * 0.5;
      // a ring of water rushing out over the ground with a foam rim
      const rr = b.boomR * easeOutCubic(Math.min(1, k * 1.8)), ra = Math.max(0, 1 - k * 1.2);
      ctx.strokeStyle = rgba(F.main, 0.5 * ra); ctx.lineWidth = 22 * ra + 2;
      ctx.beginPath(); ctx.ellipse(d.bx, d.by, rr, rr * 0.42, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.8 * ra); ctx.lineWidth = 5 * ra + 1;
      ctx.beginPath(); ctx.ellipse(d.bx, d.by - 4, rr * 0.97, rr * 0.4, 0, 0, TAU); ctx.stroke();
      glow(ctx, d.bx, cy, R * (1.2 + 2 * k), F.main, 0.9 * (1 - k));
      glow(ctx, d.bx, cy, R * (0.6 + k), '#ffffff', 0.9 * (1 - k) * (1 - k));
      // water column
      const ck = Math.max(0, 1 - k * 1.6);
      if (ck > 0) {
        const g = ctx.createLinearGradient(0, d.by - 420, 0, d.by);
        g.addColorStop(0, rgba(F.main, 0)); g.addColorStop(0.5, rgba(F.main, 0.4 * ck)); g.addColorStop(1, rgba('#ffffff', 0.6 * ck));
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(d.bx, d.by - 200 * (0.4 + k), R * 0.7 * ck + 6, 220 * (0.4 + k), 0, 0, TAU); ctx.fill();
      }
      for (const q of d.drops || []) {
        const tt = t - d.boomT, zx = q.z + q.vz * tt - 700 * tt * tt;
        if (zx < -10) continue;
        const px = q.x + q.vx * tt, py = q.y + q.vy * tt - zx, vzz = q.vz - 1400 * tt;
        const ang = Math.atan2(-vzz * 0.6 + q.vy, q.vx), al = 1 - k;
        ctx.strokeStyle = rgba(F.main, 0.6 * al); ctx.lineWidth = q.s * 1.8;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(ang) * q.s * 3, py + Math.sin(ang) * q.s * 3); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.85 * al); ctx.lineWidth = q.s * 0.7;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(ang) * q.s * 1.6, py + Math.sin(ang) * q.s * 1.6); ctx.stroke();
      }
      ctx.restore();
      return;
    }
    const held = t - fl, form = easeOutBack(Math.min(1, held / 0.35)), warn = Math.max(0, (held - (hold - 1.5)) / 1.5);
    const wob = 1 + 0.06 * warn * Math.sin(held * 30);
    const rr = R * form * wob, x = d.bx, cy = d.by - H * 0.5 - d.lift * 26 * (boss ? 0 : 1);
    // outer glow, brighter as the explosion nears
    glow(ctx, x, cy, rr * 1.7, F.main, 0.35 + 0.4 * warn);
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createRadialGradient(x - rr * 0.25, cy - rr * 0.3, rr * 0.1, x, cy, rr);
    g.addColorStop(0, rgba('#e8fdff', 0.16)); g.addColorStop(0.6, rgba(F.main, 0.22 + 0.1 * warn)); g.addColorStop(0.9, rgba(F.deep, 0.42)); g.addColorStop(1, rgba(F.dark, 0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i <= 36; i++) { const a = (i / 36) * TAU, r2 = rr * (1 + 0.025 * Math.sin(a * 4 + held * 3) + 0.02 * Math.sin(a * 7 - held * 5)); ctx.lineTo(x + Math.cos(a) * r2, cy + Math.sin(a) * r2); }
    ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.main, 0.9); ctx.lineWidth = 4; ctx.stroke();
    // caustic swirls inside
    for (let i = 0; i < 3; i++) {
      const a0 = held * (1.2 + i * 0.5) * (i % 2 ? -1 : 1) + i * 2;
      ctx.strokeStyle = rgba(i === 1 ? F.alt : '#bff6ff', 0.35); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, cy, rr * (0.45 + i * 0.15), rr * (0.25 + i * 0.12), a0 * 0.3, a0, a0 + 2.2); ctx.stroke();
    }
    // rising bubbles
    ctx.strokeStyle = rgba('#ffffff', 0.75); ctx.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) {
      const u = (held * 0.35 + i / 9) % 1, bx = x + Math.sin(i * 2.7 + held * 2) * rr * 0.5 * Math.sqrt(1 - (u * 2 - 1) ** 2), by = cy + rr * 0.8 - u * rr * 1.6;
      ctx.beginPath(); ctx.arc(bx, by, 2 + (i % 3) * 1.5, 0, TAU); ctx.stroke();
    }
    // rim light + specular highlight
    ctx.strokeStyle = rgba('#ffffff', 0.8); ctx.lineWidth = rr * 0.07;
    ctx.beginPath(); ctx.arc(x, cy, rr * 0.82, Math.PI * 1.1, Math.PI * 1.42); ctx.stroke();
    ctx.fillStyle = rgba('#ffffff', 0.85);
    ctx.beginPath(); ctx.ellipse(x - rr * 0.32, cy - rr * 0.58, rr * 0.1, rr * 0.06, -0.6, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(F.alt, 0.5); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, cy, rr * 0.92, Math.PI * 0.15, Math.PI * 0.6); ctx.stroke();
    // countdown: 10 pearls around the bubble, one goes dark each second
    const n = Math.max(0, Math.ceil(hold - held));
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * TAU + held * 0.4, px = x + Math.cos(a) * (rr + 16), py = cy + Math.sin(a) * (rr + 16) * 0.95;
      const on = i < n * (10 / Math.max(1, b.hold));
      if (on) { glow(ctx, px, py, 12, warn > 0 ? '#ffffff' : F.alt, 0.8); ctx.fillStyle = rgba('#ffffff', 0.95); ctx.beginPath(); ctx.arc(px, py, 3.2, 0, TAU); ctx.fill(); }
    }
    if (warn > 0) glow(ctx, x, cy, rr * (0.5 + 0.3 * Math.sin(held * 20)), '#ffffff', 0.35 * warn);
    ctx.restore();
  }, ground(e, ctx) {
    const d = e.data, t = e.t;
    if (t < fl || d.boomed) return;
    const held = t - fl, k = Math.min(1, held / 0.4), warn = Math.max(0, (held - (hold - 1.5)) / 1.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // ripples under the prisoner
    for (let i = 0; i < 3; i++) {
      const u = (held * 0.6 + i / 3) % 1;
      ctx.strokeStyle = rgba(F.main, 0.5 * (1 - u) * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(d.bx, d.by, R * (0.5 + u), R * (0.5 + u) * 0.4, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    // explosion telegraph in the last 1.5 s
    if (warn > 0) {
      zoneDisc(ctx, d.bx, d.by, b.boomR, F.main, 0.35 + 0.45 * warn * (0.6 + 0.4 * Math.sin(held * 18)), 4);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#ffffff', 0.6 * warn); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(d.bx, d.by, b.boomR * (1 - warn * 0.85) + 10, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }, lights(e, L) {
    const d = e.data;
    L.add(d.bx, d.by - H * 0.5, R * 2.6, { color: F.main, intensity: d.boomed ? 0.5 : 0.8, glow: 0.45 });
  }, end(e) {
    const d = e.data;
    if (d.off) { d.off(); d.off = null; }
    if (target && !boss && !dead(target)) target.z = 0;
  } });
}

// ====================================================================================================== abilities
export const ABILITIES_V8_MAGE = {
  // ---------------------------------------------------------------- Nova
  nive_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, T = p.hero.trait || {}, n = p.stats.projectiles || 1;
    p._niveN = (p._niveN || 0) + 1;
    const glowing = T.id === 'glowing_snowball' && T.every > 0 && p._niveN % T.every === 0;
    fan(aim.angle, n, (n - 1) * TN('nive', 'basic', 'spreadDeg') * DEG, (a) => niveThrow(world, p, a, b, F, glowing));
    tipFlash(world, p, aim.angle, glowing ? F.alt : F.main, glowing ? 1.3 : 0.8);
    world.particles.burst('frost', p.x + Math.cos(aim.angle) * 40, p.y - p.height * 0.5, 2, { r: 10 });
    sfx(world, 'dash', p.x, { vol: 0.35, pitch: 1.5 + Math.random() * 0.2 });
    if (glowing) { sfx(world, 'blessing', p.x, { vol: 0.3, pitch: 1.6 }); say(p, 'glowing', 0.12, 1.6); }
  } },
  nive_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.25);
    avalanche(world, p, aim.angle, b, F);
    tipFlash(world, p, aim.angle, F.main, 1.4);
    world.shake(4, 0.15);
    sfx(world, 'ice', p.x, { pitch: 0.7 }); sfx(world, 'dash', p.x, { pitch: 0.6, vol: 0.7 });
    say(p, 'avalanche', 0.35);
  } },
  nive_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 3; p.poseT = 0.45;
    const v = p.hero.voice;
    if (v && v.blizzard) p.say(v.blizzard, 1.8, true);
    blizzard(world, p, b, F);
  } },
  // ---------------------------------------------------------------- Emma
  nyx_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1;
    fan(aim.angle, n, (n - 1) * TN('nyx', 'basic', 'spreadDeg') * DEG, (a) => {
      const m = handPos(p, a);
      world.add(new HexBolt({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, F, speed: b.speed, dmg: b.dmg, homing: b.homing,
        color: F.main, glow: 120, kind: 'dark', life: b.range / b.speed, radius: TN('nyx', 'basic', 'hitR'), knockback: TN('nyx', 'basic', 'knockback'),
        onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, F.main, 0.8); w.particles.burst('void', q.x, q.y - q.z, 4, { r: 6 }); hexAdd(w, p, t, 1); } }));
    });
    tipFlash(world, p, aim.angle, F.main, 0.9);
    sfx(world, 'curse', p.x, { vol: 0.22, pitch: 1.8 + Math.random() * 0.3 });
  } },
  nyx_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.25);
    midnightOrb(world, p, aim, b, F);
    tipFlash(world, p, aim.angle, F.main, 1.5);
    world.shake(3, 0.12);
    say(p, 'orb', 0.35);
  } },
  nyx_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 2; p.poseT = 0.5;
    const v = p.hero.voice;
    if (v && v.swarm) p.say(v.swarm, 1.8, true);
    spiritSwarm(world, p, b, F);
  } },
  // ---------------------------------------------------------------- Mary
  coralie_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1;
    fan(aim.angle, n, (n - 1) * TN('coralie', 'basic', 'spreadDeg') * DEG, (a) => {
      const m = handPos(p, a);
      world.add(new Bubble({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, F, speed: b.speed, dmg: 0,
        color: F.main, glow: 110, kind: 'water', life: b.range / b.speed, radius: TN('coralie', 'basic', 'hitR'),
        onHit(w, t, q) {
          dealDamage(w, t, b.dmg * soakMul(w, p, t), { source: p, kind: 'water', knockback: TN('coralie', 'basic', 'knockback'), kx: q.vx, ky: q.vy, color: F.main });
          soak(w, p, t);
          splashFx(w, q.x, q.y, q.z, b.splashR, F, 0.8);
          sfx(w, 'ice', q.x, { vol: 0.25, pitch: 1.7 + Math.random() * 0.2 });
        },
        onExpire(w, q) { splashFx(w, q.x, q.y, q.z, 30, F, 0.4); } }));
    });
    tipFlash(world, p, aim.angle, F.main, 0.8);
    sfx(world, 'dash', p.x, { vol: 0.2, pitch: 1.9 });
  } },
  coralie_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.3);
    tidalWave(world, p, aim.angle, b, F);
    tipFlash(world, p, aim.angle, F.main, 1.5);
    world.particles.burst('spark', p.x + Math.cos(aim.angle) * 50, p.y - 30, 10, { colors: WATER(F), r: 30, speed: 1.2 });
    world.shake(5, 0.16);
    say(p, 'wave', 0.35);
  } },
  coralie_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 3; p.poseT = 0.4;
    const v = p.hero.voice;
    if (v && v.prison) p.say(v.prison, 1.8, true);
    waterPrison(world, p, aim, b, F);
    tipFlash(world, p, Math.atan2(aim.y - p.y, aim.x - p.x), F.main, 1.8);
  } },
};
