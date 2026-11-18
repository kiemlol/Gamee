// STORY heroes (docs/design/story_ch2_ch3.md §3): Sergeant ODO (Spearman, "Dowbrook Guard") and NELL (Archer, "Ridge
// Scout"), the two Story companions grown into full heroes. Same contract as abilities_tobin.js ({ cast(world, player,
// aim) } on the strike frame), merged into ABILITIES in abilities.js. Numbers live in HEROES.odo / HEROES.nell .stats +
// .trait (data/heroes.js, skill-upgrade scaled via S(p)) and the kit tunables TN('odo' | 'nell', slot, key)
// (data/kit_tuning/group_j.js). Foes come from hitArc / hitCircle / targetsFor, allies from alliesOf, so Bot Battle's
// runAs and the PvP arena work for both sides. Monsters = foes with kind 'enemy' (never enemy heroes): only they are
// pulled / taunted / lured / Startled.
//   odo_basic  Guard Thrust     a short spear thrust in front (hitArc arc / range): dmg + knockback.
//   odo_skill  Bulwark          a directional wall of emerald hex panels with gold rims (arc deg, radius r) for dur s
//                               that turns with Odo's aim and BLOCKS every enemy projectile that reaches it; Odo takes x dr
//                               damage and moves x (1 - slow). When it ends (or on a re-cast press after recastLock s):
//                               SHIELD BASH - a dash of dist px (lungeDur s): dmg + stun + knockback (hitR), gold crescent.
//   odo_ult    For Dowbrook!    a golden shout ring (r): monsters (not bosses) are pulled `pull` px toward him and taunted
//                               `taunt` s (bosses: bossTaunt s, no pull). Odo gets a VALOR SHIELD = shieldPct x max HP for
//                               shieldDur s; when it breaks or runs out it bursts (burstR): burstDmg + min(bonusCap,
//                               absorbMul x damage it absorbed) + knockback.
//   Trait Steadfast Guard (combat.js KIT_HOOKS.taken): x (1 - min(max, base + per x monsters within r)) damage taken.
//   nell_basic Slingshot        a glowing pebble (speed, range): dmg + light knockback.
//   nell_skill Glowberry Volley n berries in a `spread` deg cone, light homing: dmg each + a juice splash (splashR, x
//                               splashMul); the FIRST berry to hit each foe stuns it `stun` s and adds 1 Startle.
//   nell_ult   Picnic Basket    (ultTarget) a glowing basket lands at the aim point (<= reach) for dur s: monsters within
//                               lureR (not bosses) are taunted to it and slowed x slow (enemy heroes in PvP: slow only,
//                               never taunted); allies within healR heal hpsPct x max HP / s; then FRUIT FIREWORKS (r):
//                               dmg + stun (bosses: bossStun).
//   Trait Startle (combat.js KIT_HOOKS.onHit): every Nell hit on a monster = 1 stack (trait.dur s); at trait.stacks ->
//   stun trait.stun s, then immune trait.immune s; bosses / elites: slow trait.slow for trait.slowDur s instead.
//   Dowbrook Duo (cheap synergy, doc §3.4): monsters taunted by an Odo take +duoDmg from Nell and her Startle stun lasts
//   +duoStun s on them.
// Look (user rule): the glowing Mary / Emma / Rurik recipe - additive layered glows, white cores, coloured rims, floating
// sparkles, clean shapes readable at game scale, modest footprint; nothing baked into the pose art.
import { Entity, spawnEffect } from './entity.js';
import { hitArc, hitCircle, dealDamage, heal, applyStatus, targetsFor, KIT_HOOKS } from './combat.js';
import { rng, easeOutCubic, easeOutBack } from '../core/math.js';
import { glow, rgba, starPath, drawShadow } from '../core/render.js';
import { HeroProjectile, impactFx, sfx, handPos, floatLabel, muzzleFx } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';
import { TN } from './kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.78;   // SQ: ground ellipse squash (same as Bram's dome)
const WHITE = '#ffffff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
const isMonster = (e) => e && e.kind === 'enemy';
const fade = (t, life, a = 0.15, b = 0.3) => Math.max(0, Math.min(1, t / a, (life - t) / b));
const wrapA = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important);
}
/** Little 4-point twinkle star (white core + coloured halo). */
function twinkle(ctx, x, y, s, color, a, rot = 0) {
  if (a <= 0.01) return;
  glow(ctx, x, y, s * 2.4, color, 0.6 * a);
  ctx.fillStyle = rgba(WHITE, 0.95 * a); starPath(ctx, x, y, s, 0.22, 4, rot); ctx.fill();
}
function hexPath(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = rot + Math.PI / 6 + (i * TAU) / 6, px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
  ctx.closePath();
}
function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.2, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
  ctx.closePath();
}
function leafPath(ctx, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.7, s, 0); ctx.quadraticCurveTo(0, s * 0.7, -s, 0); ctx.closePath();
  ctx.restore();
}

// ====================================================================================================================
// ODO
// ====================================================================================================================
/** Monsters near a hero (alive, kind 'enemy', other team). */
function monstersNear(world, p, r) {
  const out = [];
  for (const e of world.enemies || []) {
    if (!isMonster(e) || !live(e) || e.team === p.team) continue;
    const dx = e.x - p.x, dy = e.y - p.y, rr = r + (e.r || 0);
    if (dx * dx + dy * dy <= rr * rr) out.push(e);
  }
  return out;
}
/** Steadfast Guard multiplier for Odo right now (1 - min(max, base + per x monsters within r)). */
export function steadfastMul(world, p) {
  const T = p.hero.trait || {};
  return 1 - Math.min(T.max || 0.25, (T.base || 0) + (T.per || 0) * monstersNear(world, p, T.r || 250).length);
}
const MONKEY = /monkey|ape|troop|simian/i;
KIT_HOOKS.taken.steadfast_guard = (world, p, dmg, opts, source) => {
  // voice gag (doc §3.1): the first time a monkey hits him in a room
  if (source && source.kind === 'enemy' && !opts.friendly && world._odoMonkeyLine !== world.time && !(world._odoMonkeys && world._odoMonkeys.has(p))) {
    const d = source.def || {};
    if (MONKEY.test(String(d.id || '') + ' ' + String(d.name || '') + ' ' + String(d.sprite || ''))) {
      (world._odoMonkeys || (world._odoMonkeys = new Set())).add(p);
      shout(p, 'monkeys', 1, 1.6, true);
    }
  }
  return dmg * steadfastMul(world, p);
};

/** Shield-hand flash: star flare + glow at the shield (rides along with Odo). */
function shieldFlare(world, p, a, F, size = 1, dur = 0.28) {
  const m0 = handPos(p, a);
  world.fx.light(m0.x, m0.y - m0.z, 220 * size, F.alt, dur, 1);
  spawnEffect(world, { x: p.x, y: p.y + 300, life: dur, topLayer: true, render(e, ctx) {
    const x = p.x + Math.cos(a) * 30, y = p.y - p.height * 0.42 + Math.sin(a) * 18;
    const k = e.t / dur, A = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 70 * size * (0.8 + 0.6 * k), F.main, 0.75 * A);
    glow(ctx, x, y, 26 * size, WHITE, 0.9 * A);
    ctx.fillStyle = rgba(WHITE, 0.9 * A); starPath(ctx, x, y, 44 * size * (0.6 + 0.6 * k), 0.12, 4, k * 0.6); ctx.fill();
    ctx.fillStyle = rgba(F.alt, 0.75 * A); starPath(ctx, x, y, 28 * size * (0.6 + 0.6 * k), 0.15, 4, Math.PI / 4 + k * 0.6); ctx.fill();
    ctx.restore();
  } });
}

// ---------------------------------------------------------------------------------------------------- Guard Thrust
function guardThrust(world, p, aim) {
  const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1, a = aim.angle;
  const arc = b.arc * DEG * k, range = b.range * k;
  const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
  const m = handPos(p, a), ca = Math.cos(a), sa = Math.sin(a);
  const x0 = m.x - ca * 10, y0 = m.y - m.z - sa * 6, life = TN('odo', 'basic', 'fxLife');
  const len = range * 0.92, tx = p.x + ca * len, ty = p.y + sa * len * 0.9 - m.z;
  spawnEffect(world, { x: p.x, y: p.y + sa * 40 + 1, life, sortBias: 20, render(e, ctx) {
    const u = e.t / life, grow = easeOutCubic(Math.min(1, u / 0.35)), A = 1 - Math.max(0, (u - 0.35) / 0.65);
    const hx = x0 + (tx - x0) * grow, hyy = y0 + (ty - y0) * grow;
    const nx = -(hyy - y0), ny = hx - x0, nl = Math.hypot(nx, ny) || 1, qx = nx / nl, qy = ny / nl;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    // tapered lance of light: wide soft green -> green -> white core (narrow at the hand, wide at the tip)
    for (const [w, col, al] of [[20, F.main, 0.22], [9, F.main, 0.55], [3.2, WHITE, 0.95]]) {
      ctx.fillStyle = rgba(col, al * A);
      ctx.beginPath(); ctx.moveTo(x0, y0);
      ctx.lineTo(hx - (hx - x0) * 0.12 + qx * w * 0.5, hyy - (hyy - y0) * 0.12 + qy * w * 0.5);
      ctx.lineTo(hx + (hx - x0) * 0.06, hyy + (hyy - y0) * 0.06);
      ctx.lineTo(hx - (hx - x0) * 0.12 - qx * w * 0.5, hyy - (hyy - y0) * 0.12 - qy * w * 0.5);
      ctx.closePath(); ctx.fill();
    }
    glow(ctx, hx, hyy, 34, F.main, 0.5 * A);
    // three gold sparkles at the tip
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * 16, d = 8 + i * 5;
      twinkle(ctx, hx + qx * off - ca * d * (i === 1 ? -0.4 : 1), hyy + qy * off * 0.8, (i === 1 ? 9 : 6) * (0.6 + 0.4 * A), F.alt, A, u * 4 + i);
    }
    ctx.restore();
  } });
  if (hs.length) { world.camera.kick(ca, sa, 2 + Math.min(3, hs.length)); for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.85); }
  sfx(world, 'slash', p.x, { pitch: 1.35 + Math.random() * 0.1, vol: 0.38 });
  if (hs.length) sfx(world, 'hit_heavy', p.x, { pitch: 1.5, vol: 0.25 });
}

// ---------------------------------------------------------------------------------------------------- Bulwark
/** Is the ground point (x, y) inside Odo's wall sector (angle a, half arc h, radius R + pad)? */
function inWall(p, a, half, R, x, y, pad) {
  const dx = x - p.x, dy = (y - p.y) / SQ, d = Math.hypot(dx, dy);
  if (d > R + pad) return false;
  return Math.abs(wrapA(Math.atan2(dy, dx) - a)) <= half + Math.atan2(pad, Math.max(1, d));
}
function bulwark(world, p, aim) {
  const b = S(p).skill, F = p.hero.fx, R = b.r, half = b.arc * DEG / 2;
  const old = p._odoWall;
  if (old && !old.done) { old.bashNow = true; return old; }   // (only reachable when the cooldown was reset) re-cast = bash
  const W = p._odoWall = { a: aim.angle, t: 0, done: false, bashNow: false, ripples: [], blocked: 0, lblT: 0, sh: 0 };
  p.takenMul = b.dr; W.mul = b.dr;
  shout(p, 'bulwark', 0.7, 1.6);
  sfx(world, 'shield', p.x, { pitch: 0.75, vol: 0.7 }); sfx(world, 'holy', p.x, { pitch: 1.4, vol: 0.35 });
  shieldFlare(world, p, W.a, F, 1);
  world.fx.ring(p.x, p.y, 20, R, F.main, 0.3, 4);
  const life = b.dur + 0.4;
  const finish = (w, bash) => {
    if (W.done) return;
    W.done = true; W.endT = W.t;
    if (p.takenMul === W.mul) p.takenMul = null;
    p._moveMulUntil = 0;
    if (p._odoWall === W) p._odoWall = null;
    if (bash && !gone(p)) shieldBash(w, p, W.a);
  };
  spawnEffect(world, { x: p.x, y: p.y, life, sortBias: 0, data: W, update(e, w, dt) {
    W.t = e.t;
    if (W.done) return;
    if (gone(p)) { finish(w, false); return; }
    // follow the aim (smoothly), hold the slow, keep the guard
    const want = p.aimAngle != null ? p.aimAngle : W.a, turn = TN('odo', 'skill', 'turnRate') * dt;
    W.a = wrapA(W.a + Math.max(-turn, Math.min(turn, wrapA(want - W.a))));
    p._moveMul = 1 - b.slow; p._moveMulUntil = w.time + 0.1;
    if (p.takenMul == null) { p.takenMul = b.dr; W.mul = b.dr; }
    e.x = p.x; e.y = p.y + Math.sin(W.a) * R * SQ * 0.9 + 2;   // depth: in front of Odo when aiming down, behind when up
    W.sh = Math.max(0, W.sh - dt * 4); W.lblT -= dt;
    // BLOCK every enemy projectile that reaches the wall
    for (const pr of w.projectiles) {
      if (pr.dead || pr.team === p.team || pr._odoBlk) continue;
      if (!inWall(p, W.a, half, R, pr.x, pr.y, (pr.r || 10) + TN('odo', 'skill', 'blockPad'))) continue;
      pr._odoBlk = true; pr.dead = true; pr.expired = true;   // swallowed: no burst / no on-expire hit
      W.blocked++; p._odoBlocked = (p._odoBlocked || 0) + 1; W.sh = 1;
      W.ripples.push({ t: W.t, x: pr.x, y: pr.y - (pr.z || 30) });
      w.particles.burst('spark', pr.x, pr.y - (pr.z || 30), 8, { colors: [WHITE, F.core, F.alt] });
      if (W.lblT <= 0) { W.lblT = 0.35; floatLabel(w, p, 'BLOCK', F.core); }
      sfx(w, 'shield', pr.x, { pitch: 1.6 + Math.random() * 0.2, vol: 0.4 });
    }
    // end: time up, or a re-cast press (skill button) after a short lock
    if (p.buffer && p.buffer.skill > 0 && W.t > TN('odo', 'skill', 'recastLock')) { p.buffer.skill = 0; W.bashNow = true; }
    if (W.bashNow || W.t >= b.dur) { finish(w, true); e.life = e.t + 0.35; }
  }, end() { finish(world, false); }, render(e, ctx) { drawWall(ctx, p, W, F, R, half, b.dur); },
  lights(e, L) { if (!W.done) L.add(p.x + Math.cos(W.a) * R * 0.8, p.y + Math.sin(W.a) * R * SQ * 0.8 - 50, 260, { color: F.main, intensity: 0.55, glow: 0.35 }); } });
  return W;
}
/** The emerald hex-panel wall (screen space; panels on the ground arc, raised as a curtain). */
function drawWall(ctx, p, W, F, R, half, dur) {
  const t = W.t, endK = W.done ? Math.min(1, (t - W.endT) / 0.3) : 0;
  const A = Math.min(1, t / 0.12) * (1 - endK) * (W.done ? 1 : Math.min(1, (dur - t) / 0.2 + 0.25));
  if (A <= 0.01) return;
  const form = easeOutBack(Math.min(1, t / 0.22)), cx = p.x, cy = p.y, H = TN('odo', 'skill', 'wallH') * form;
  const shake = W.sh * Math.sin(t * 70) * 3, N = 7, rr = R * (0.9 + 0.1 * form) + endK * 30;
  const pt = (u, z = 0) => { const a = W.a + u * half; return [cx + Math.cos(a) * rr + shake, cy + Math.sin(a) * rr * SQ - z]; };
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // soft ground glow along the arc
  for (let i = 0; i <= N; i++) { const [gx, gy] = pt(i / N * 2 - 1); glow(ctx, gx, gy - 10, 46, i % 2 ? F.main : F.alt, 0.22 * A); }
  // curtain body: gradient white (ground) -> emerald -> transparent (top)
  const bot = [], top = [];
  for (let i = 0; i <= 24; i++) { const u = i / 24 * 2 - 1, edge = 1 - Math.pow(Math.abs(u), 3) * 0.35; bot.push(pt(u)); top.push(pt(u, H * edge)); }
  const g = ctx.createLinearGradient(0, cy + rr * SQ, 0, cy - rr * SQ - H);
  g.addColorStop(0, rgba(F.main, 0.42 * A)); g.addColorStop(0.5, rgba(F.main, 0.2 * A)); g.addColorStop(1, rgba(F.dark, 0.06 * A));
  ctx.fillStyle = g; ctx.beginPath();
  for (const q of bot) ctx.lineTo(q[0], q[1]); for (let i = top.length - 1; i >= 0; i--) ctx.lineTo(top[i][0], top[i][1]);
  ctx.closePath(); ctx.fill();
  // hexagon panels: 2 rows x N columns
  for (let row = 0; row < 2; row++) for (let i = 0; i < N; i++) {
    const u = ((i + 0.5 + (row ? 0.5 : 0)) / N) * 2 - 1;
    if (Math.abs(u) > 1) continue;
    const z = H * (row ? 0.68 : 0.3) * (1 - Math.pow(Math.abs(u), 3) * 0.35), [hx, hyy] = pt(u, z);
    const shimmer = 0.5 + 0.5 * Math.sin(t * 5 + i * 1.3 + row * 2), sz = rr * half / N * 0.95, flat = 0.55 + 0.45 * Math.abs(Math.cos(W.a + u * half));
    hexPath(ctx, hx, hyy, sz * flat, H * 0.24, 0);
    ctx.fillStyle = rgba(F.main, (0.2 + 0.14 * shimmer) * A); ctx.fill();
    ctx.strokeStyle = rgba(F.alt, (0.6 + 0.35 * shimmer) * A); ctx.lineWidth = 2.6; ctx.stroke();
    hexPath(ctx, hx, hyy, sz * flat * 0.62, H * 0.15, 0);
    ctx.strokeStyle = rgba(WHITE, 0.25 * shimmer * A); ctx.lineWidth = 1.4; ctx.stroke();
  }
  // rims: gold ground line + white core, gold top edge
  const line = (pts, wd, col, al) => { ctx.strokeStyle = rgba(col, al * A); ctx.lineWidth = wd; ctx.beginPath(); for (const q of pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); };
  line(bot, 20, F.alt, 0.3); line(bot, 7, F.alt, 0.85); line(bot, 2, F.core, 0.8);
  line(top, 10, F.main, 0.3); line(top, 3.2, F.alt, 0.9); line(top, 1.2, F.core, 0.6);
  // end caps (posts of light)
  for (const u of [-1, 1]) { const [bx, by] = pt(u), [tx2, ty2] = pt(u, H * 0.65); ctx.strokeStyle = rgba(F.alt, 0.8 * A); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx2, ty2); ctx.stroke(); twinkle(ctx, tx2, ty2, 8, F.alt, A, t * 3); }
  // drifting sparkles rising off the wall
  for (let i = 0; i < 9; i++) {
    const u = ((i * 0.37 + 0.1) % 1) * 2 - 1, k = (t * 0.9 + i * 0.29) % 1, [sx, sy] = pt(u, H * (0.2 + 0.9 * k));
    twinkle(ctx, sx, sy, 3.5 + 2 * Math.sin(i), i % 3 ? F.alt : F.main, A * Math.sin(k * Math.PI) * 0.9, t * 2 + i);
  }
  // BLOCK ripples (where shots hit the wall)
  for (const r of W.ripples) {
    const k = (t - r.t) / 0.35;
    if (k < 0 || k > 1) continue;
    glow(ctx, r.x, r.y, 46 * (0.5 + k), F.core, 0.8 * (1 - k));
    ctx.strokeStyle = rgba(F.alt, 0.9 * (1 - k)); ctx.lineWidth = 3; hexPath(ctx, r.x, r.y, 14 + 26 * k, 14 + 26 * k, 0); ctx.stroke();
    ctx.fillStyle = rgba(WHITE, 0.9 * (1 - k)); starPath(ctx, r.x, r.y, 16 * (1 - k * 0.5), 0.2, 4, k); ctx.fill();
  }
  ctx.restore();
}
/** Shield Bash: dash `dist` px along a: dmg + stun + knockback (hitR), a gold crescent flying ahead with a spark tail. */
function shieldBash(world, p, a) {
  const b = S(p).skill, F = p.hero.fx, lungeDur = TN('odo', 'skill', 'lungeDur');
  const ca = Math.cos(a), sa = Math.sin(a), sp = b.dist / lungeDur, hit = new Set();
  p.casting = Math.max(p.casting || 0, lungeDur); p.invuln = Math.max(p.invuln || 0, lungeDur + TN('odo', 'skill', 'invulnPad')); p.bashing = lungeDur;
  if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
  p.poseF = 3; p.poseT = lungeDur + 0.15;
  shout(p, 'bash', 0.35, 1.2);
  sfx(world, 'shield', p.x, { pitch: 1.05 }); sfx(world, 'dash', p.x, { pitch: 0.85 });
  world.camera.kick(ca, sa, 6);
  shieldFlare(world, p, a, F, 1.15);
  let first = true;
  const trail = [];
  spawnEffect(world, { x: p.x, y: p.y, life: lungeDur + 0.32, sortBias: 40, update(e, w, dt) {
    if (e.t <= lungeDur && !p.downed) {
      p.x += ca * sp * dt; p.y += sa * sp * dt; w.clampToArena(p);
      const f = TN('odo', 'skill', 'hitFwd');
      const hs = hitCircle(w, p, p.x + ca * f, p.y + sa * f * 0.8, b.hitR, b.dmg, { stun: b.stun, exclude: hit, kx: ca, ky: sa, knockback: b.knockback, isSkill: true, heavy: first, kind: 'phys', color: F.alt });
      if (hs.length) { if (first) { w.shake(8, 0.18); first = false; } for (const t of hs) { impactFx(w, t.x, hy(t), F.alt, 1.2); w.particles.burst('holy', t.x, hy(t), 5, { r: 14 }); } }
      trail.push({ x: p.x + ca * 40, y: p.y - p.height * 0.45, t: e.t });
      if (Math.random() < 0.7) w.particles.emit('spark', p.x - ca * 10, p.y - 40 - Math.random() * 30, { n: 1, colors: [F.alt, WHITE, F.main] });
    } else if (p.bashing) p.bashing = 0;
    e.x = p.x; e.y = p.y + 4;
  }, render(e, ctx) {
    const t = e.t, A = t <= lungeDur ? 1 : 1 - (t - lungeDur) / 0.32;
    const cx = p.x + ca * (44 + 30 * Math.min(1, t / lungeDur)), cy = p.y - p.height * 0.45 + sa * 20;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    // spark tail
    for (let i = 1; i < trail.length; i++) {
      const q0 = trail[i - 1], q1 = trail[i], k = i / trail.length;
      ctx.strokeStyle = rgba(F.alt, 0.5 * k * A); ctx.lineWidth = 22 * k; ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke();
      ctx.strokeStyle = rgba(WHITE, 0.7 * k * A); ctx.lineWidth = 5 * k; ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke();
    }
    // golden crescent (moon shape facing the dash)
    ctx.translate(cx, cy); ctx.rotate(Math.atan2(sa * 0.8, ca)); ctx.scale(1, 1);
    const s = 1 + 0.25 * (1 - A);
    glow(ctx, 10, 0, 70 * s, F.alt, 0.32 * A);
    for (const [col, al, w0] of [[F.main, 0.28, 1.2], [F.alt, 0.5, 1.05], [F.core, 0.5, 0.8]]) {
      ctx.fillStyle = rgba(col, al * A); ctx.beginPath();
      ctx.arc(0, 0, 58 * s * w0, -1.2, 1.2); ctx.arc(-22 * s, 0, 52 * s * w0, 1.0, -1.0, true); ctx.closePath(); ctx.fill();
    }
    twinkle(ctx, 40 * s, 0, 14, F.alt, A, t * 8);
    ctx.restore();
  }, lights(e, L) { L.add(p.x + ca * 60, p.y - 50, 240, { color: F.alt, intensity: 0.7, glow: 0.4 }); } });
}

// ---------------------------------------------------------------------------------------------------- For Dowbrook!
function forDowbrook(world, p) {
  const b = S(p).ult, F = p.hero.fx, R = b.r;
  shout(p, 'shout', 1, 1.8, true);
  sfx(world, 'boss_roar', p.x, { pitch: 1.5, vol: 0.45 }); sfx(world, 'holy', p.x, { pitch: 0.8, vol: 0.7 }); sfx(world, 'shield', p.x, { pitch: 0.6, vol: 0.6 });
  world.shake(7, 0.25); world.fx.flashScreen('#fff3c8', 0.14, 0.18);
  world.fx.light(p.x, p.y - 60, R * 1.6, F.alt, 0.6, 1);
  const pullT = TN('odo', 'ult', 'pullTime'), minD = TN('odo', 'ult', 'pullMinDist');
  const pulls = [];
  for (const e of monstersNear(world, p, R)) {
    const boss = !!e.boss;
    e.taunt = { by: p, t: boss ? b.bossTaunt : b.taunt };
    e._odoTauntBy = p; e._odoTauntUntil = world.time + (boss ? b.bossTaunt : b.taunt);
    if (boss || (e.knockResist || 0) >= 0.9) continue;
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, mv = Math.max(0, Math.min(b.pull, d - minD));
    if (mv > 1) pulls.push({ e, ux: dx / d, uy: dy / d, left: mv });
  }
  // the Valor Shield (absorbed damage is tracked from p.shield going down)
  const amt = Math.round((p.maxHp || 100) * b.shieldPct);
  p.shield = (p.shield || 0) + amt;
  const V = p._odoValor = { left: amt, max: amt, abs: 0, prev: p.shield, burst: false, bT: 0, cx: p.x, cy: p.y };
  floatLabel(world, p, 'VALOR', F.alt);
  const links = pulls.map((q) => q.e);
  const life = b.shieldDur + 0.8;
  spawnEffect(world, { x: p.x, y: p.y + 1, life, sortBias: 50, update(e, w, dt) {
    // pull (first pullTime s)
    if (e.t <= pullT + dt) for (const q of pulls) {
      if (!live(q.e) || q.left <= 0) continue;
      const step = Math.min(q.left, (b.pull / pullT) * dt);
      q.e.x += q.ux * step; q.e.y += q.uy * step; q.left -= step;
      if (w.clampToArena) w.clampToArena(q.e);
    }
    if (V.burst) return;
    e.x = p.x; e.y = p.y + 1;
    // shield bookkeeping
    const cur = p.shield || 0;
    if (cur < V.prev) { const take = Math.min(V.left, V.prev - cur); V.left -= take; V.abs += take; }
    V.prev = cur;
    if (gone(p) || V.left <= 0.5 || e.t >= b.shieldDur) burst(w, e.t);
  }, end() { if (!V.burst) burst(world, life); }, render(e, ctx) { drawValor(ctx, p, V, F, e.t, R, b, links); },
  lights(e, L) { L.add(V.burst ? V.cx : p.x, (V.burst ? V.cy : p.y) - 60, V.burst ? b.burstR * 1.8 : 220, { color: F.alt, intensity: V.burst ? 0.8 : 0.45, glow: 0.4 }); } });
  function burst(w, t) {
    if (V.burst) return;
    V.burst = true; V.bT = t; V.cx = p.x; V.cy = p.y;
    if (V.left > 0) p.shield = Math.max(0, (p.shield || 0) - Math.min(V.left, p.shield || 0));   // what is left goes away
    if (p._odoValor === V) p._odoValor = null;
    const dmg = b.burstDmg + Math.min(b.bonusCap, V.abs * b.absorbMul);
    V.dmg = dmg;
    const hs = hitCircle(w, p, V.cx, V.cy, b.burstR, dmg, { kind: 'phys', isUlt: true, heavy: true, knockback: b.knockback, color: F.alt });
    for (const q of hs) impactFx(w, q.x, hy(q), F.alt, 1.25);
    w.fx.ring(V.cx, V.cy, 30, b.burstR * 1.15, WHITE, 0.4, 8); w.fx.ring(V.cx, V.cy, 20, b.burstR, F.alt, 0.5, 6);
    w.fx.light(V.cx, V.cy - 60, b.burstR * 2.4, F.alt, 0.5, 1);
    w.particles.burst('holy', V.cx, V.cy - 70, 22, { r: 60, speed: 1.6 });
    w.particles.burst('spark', V.cx, V.cy - 70, 14, { colors: [WHITE, F.alt, F.main], speed: 1.5 });
    w.shake(10, 0.3); w.hitstop(0.04);
    sfx(w, 'explosion', V.cx, { pitch: 1.3, vol: 0.55 }); sfx(w, 'holy', V.cx, { pitch: 1.1, vol: 0.6 });
    floatLabel(w, p, 'VALOR BURST', F.alt);
  }
  return V;
}
function bellPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x - s * 0.95, y + s * 0.7);
  ctx.quadraticCurveTo(x - s * 0.75, y + s * 0.45, x - s * 0.7, y - s * 0.1);
  ctx.quadraticCurveTo(x - s * 0.62, y - s * 0.95, x, y - s * 0.98);
  ctx.quadraticCurveTo(x + s * 0.62, y - s * 0.95, x + s * 0.7, y - s * 0.1);
  ctx.quadraticCurveTo(x + s * 0.75, y + s * 0.45, x + s * 0.95, y + s * 0.7);
  ctx.closePath();
}
function drawValor(ctx, p, V, F, t, R, b, links) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  // the shout: two gold rings + a thin light pillar from the spear + the glowing Dowbrook bell (first ~0.7 s)
  const sk = t / 0.55;
  if (sk < 1) {
    const A = 1 - sk;
    for (const [k0, col, wd] of [[0, F.alt, 10], [0.18, F.core, 4]]) {
      const k = Math.max(0, Math.min(1, (t - k0 * 0.55) / 0.5)), rr = R * easeOutCubic(k);
      if (k <= 0) continue;
      ctx.strokeStyle = rgba(col, 0.85 * (1 - k)); ctx.lineWidth = wd * (1 - k) + 1.5;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rr, rr * SQ, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(F.main, 0.3 * (1 - k)); ctx.lineWidth = 22 * (1 - k);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rr * 0.97, rr * 0.97 * SQ, 0, 0, TAU); ctx.stroke();
    }
    // links to the taunted monsters
    for (const e of links) if (live(e)) { ctx.strokeStyle = rgba(F.alt, 0.45 * A); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(p.x, p.y - 50); ctx.lineTo(e.x, hy(e)); ctx.stroke(); }
  }
  const pk = t / 0.8;
  if (pk < 1) {
    const A = Math.sin(Math.min(1, pk) * Math.PI), m = handPos(p, -Math.PI / 2), x = p.x + (m.x - p.x) * 0.6, y0 = p.y - p.height * 0.9;
    const g = ctx.createLinearGradient(0, y0, 0, y0 - 260);
    g.addColorStop(0, rgba(WHITE, 0.85 * A)); g.addColorStop(0.4, rgba(F.alt, 0.5 * A)); g.addColorStop(1, rgba(F.alt, 0));
    ctx.fillStyle = g; ctx.fillRect(x - 7, y0 - 260, 14, 260);
    ctx.fillStyle = rgba(WHITE, 0.9 * A); ctx.fillRect(x - 1.5, y0 - 220, 3, 220);
    // the bell, glowing over his head (0.5 s)
    const bx = p.x - (p.facing || 1) * 66, by = y0 - 6 - 18 * Math.min(1, pk * 2), s = 30 * easeOutBack(Math.min(1, pk * 3));   // beside his head (clear of the speech bubble)
    glow(ctx, bx, by, 80, F.alt, 0.6 * A);
    bellPath(ctx, bx, by, s); ctx.fillStyle = rgba(F.alt, 0.55 * A); ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.95 * A); ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = rgba(WHITE, 0.9 * A); ctx.beginPath(); ctx.arc(bx, by + s * 0.82, s * 0.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(F.core, 0.8 * A); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, by - s * 1.05, s * 0.18, 0, TAU); ctx.stroke();
    for (let i = 0; i < 2; i++) { const k = (pk * 2 + i * 0.5) % 1; ctx.strokeStyle = rgba(F.alt, 0.7 * (1 - k) * A); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, by, s * (1.3 + k * 1.4), -2.4, -0.7); ctx.stroke(); ctx.beginPath(); ctx.arc(bx, by, s * (1.3 + k * 1.4), Math.PI + 0.7 - TAU, Math.PI + 2.4 - TAU); ctx.stroke(); }
  }
  if (!V.burst) {
    // the Valor Shield bubble: clear gold, bright rim highlight, fades with what is left
    const left = V.left / Math.max(1, V.max), A = Math.min(1, t / 0.25) * (0.45 + 0.55 * left);
    const rx = p.height * 0.62, ry = p.height * 0.72, cx = p.x, cy = p.y - p.height * 0.48, wob = 1 + 0.02 * Math.sin(t * 7);
    const g = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.35, 4, cx, cy, rx * 1.05);
    g.addColorStop(0, rgba(WHITE, 0.16 * A)); g.addColorStop(0.7, rgba(F.alt, 0.08 * A)); g.addColorStop(1, rgba(F.alt, 0.3 * A));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, rx * wob, ry / wob, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(F.alt, 0.85 * A); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, rx * wob, ry / wob, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(WHITE, 0.8 * A); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.84, ry * 0.84, 0, Math.PI * 1.1, Math.PI * 1.42); ctx.stroke();
    ctx.strokeStyle = rgba(F.main, 0.5 * A); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.9, ry * 0.9, 0, 0.1, 0.9); ctx.stroke();
    for (let i = 0; i < 4; i++) { const a = t * 1.3 + i * TAU / 4; twinkle(ctx, cx + Math.cos(a) * rx * 1.02, cy + Math.sin(a) * ry * 1.02, 4.5, F.alt, A * (0.5 + 0.5 * Math.sin(t * 4 + i)), t * 3); }
  } else {
    // Valor Burst: gold ring + green leaves flying out
    const k = Math.min(1, (t - V.bT) / 0.7), A = 1 - k, rr = b.burstR * easeOutCubic(Math.min(1, k * 1.6));
    glow(ctx, V.cx, V.cy - 50, b.burstR * (0.5 + 0.6 * k), F.alt, 0.5 * A);
    ctx.strokeStyle = rgba(F.alt, 0.9 * A); ctx.lineWidth = 8 * A + 2; ctx.beginPath(); ctx.ellipse(V.cx, V.cy, rr, rr * SQ, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(WHITE, 0.8 * A); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(V.cx, V.cy, rr * 0.9, rr * 0.9 * SQ, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + i * 0.3, d = b.burstR * (0.25 + 0.85 * easeOutCubic(k)) * (0.75 + 0.25 * ((i * 7) % 3)), lx = V.cx + Math.cos(a) * d, ly = V.cy - 50 + Math.sin(a) * d * 0.6 - 50 * Math.sin(k * Math.PI);
      leafPath(ctx, lx, ly, 12, a + k * 6 + i); ctx.fillStyle = rgba(i % 3 ? F.main : F.alt, 0.95 * A); ctx.fill();
      ctx.strokeStyle = rgba(WHITE, 0.5 * A); ctx.lineWidth = 1; ctx.stroke();
    }
  }
  ctx.restore();
}

// ====================================================================================================================
// NELL
// ====================================================================================================================
/** Startle state of a monster: {n, until, imm, by}. */
function startleOf(e) { return e._startle || (e._startle = { n: 0, until: 0, imm: 0, fx: null }); }
const duoTaunted = (world, e) => !!(e && e._odoTauntBy && e._odoTauntUntil > world.time && e.taunt && e.taunt.by === e._odoTauntBy && e.taunt.t > 0);
/** Add one Startle stack (Nell's trait). -> 'stun' | 'slow' | 'stack' | null (immune / not a monster). */
export function addStartle(world, p, e) {
  if (!isMonster(e) || !live(e)) return null;
  const T = p.hero.trait || {}, now = world.time, st = startleOf(e);
  if (st.imm > now) return null;
  if (st.until <= now) st.n = 0;
  st.n++; st.until = now + (T.dur || 4);
  ensureStartleFx(world, e, p.hero.fx);
  if (st.n < (T.stacks || 3)) return 'stack';
  st.n = 0; st.imm = now + (T.immune || 3); st.pop = now;
  if (e.boss || e.elite) { applyStatus(e, { slow: { amt: T.slow || 0.15, dur: T.slowDur || 1.5 } }); st.kind = 'slow'; return 'slow'; }
  applyStatus(e, { stun: (T.stun || 0.5) + (duoTaunted(world, e) ? TN('nell', 'trait', 'duoStun') : 0) });
  st.kind = 'stun';
  floatLabel(world, e, 'STARTLED', '#ffd23f');
  return 'stun';
}
KIT_HOOKS.onHit.nell = (world, p, t, dmg, opts) => {
  if (opts.noStartle || opts.friendly || !(t && t.hp > 0)) return;
  if (p.hero && p.hero.trait && p.hero.trait.id === 'startle') addStartle(world, p, t);
};
KIT_HOOKS.outgoing.nell = (world, p, t, dmg) => (duoTaunted(world, t) ? dmg * (1 + TN('nell', 'trait', 'duoDmg')) : dmg);
/** "!" marks over a startled monster (1-3), a burst of "!!!" when it pops. One fx per monster while it has stacks. */
function ensureStartleFx(world, e, F) {
  const st = startleOf(e);
  if (st.fx && !st.fx.dead) return;
  st.fx = spawnEffect(world, { x: e.x, y: e.y + 400, life: 1e6, topLayer: true, update(ef, w) {
    const now = w.time;
    if (!live(e) || (st.until <= now && !(st.pop > now - 0.6))) { ef.dead = true; st.fx = null; }
  }, render(ef, ctx, w) {
    const now = (w && w.time) || 0, n = st.until > now ? st.n : 0, pop = st.pop > now - 0.6 ? (now - st.pop) / 0.6 : -1;
    const x = e.x, y = e.y - (e.drawH || e.height || 80) - 18 - (e.flying ? e.hover || 0 : 0);
    ctx.save();
    if (pop >= 0) {   // the pop: three marks jumping + a yellow star burst
      const A = 1 - pop;
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 46, '#ffd23f', 0.6 * A); ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 3; i++) bang(ctx, x + (i - 1) * 13, y - 8 * Math.sin(Math.min(1, pop * 3) * Math.PI) - i % 2 * 4, 1.15, A, st.kind === 'slow' ? '#9ad8ff' : '#ffd23f');
    } else for (let i = 0; i < n; i++) bang(ctx, x + (i - (n - 1) / 2) * 12, y + Math.sin(ef.t * 9 + i) * 1.5, 0.9, 1, '#ffd23f');
    ctx.restore();
  } });
}
function bang(ctx, x, y, s, A, col) {
  if (A <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= A; ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = col; ctx.strokeStyle = '#2a1408'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-3.6, -14); ctx.lineTo(3.6, -14); ctx.lineTo(2, 2); ctx.lineTo(-2, 2); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 7.5, 3.2, 0, TAU); ctx.stroke(); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------------- Slingshot
class Pebble extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(F.core, 0.32 * k); ctx.beginPath(); ctx.arc(tx, ty, 4.5 * k + 1, 0, TAU); ctx.fill(); });
    glow(ctx, x, y, 22, F.core, 0.7); glow(ctx, x, y, 12, F.alt, 0.35);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#c9c0b4'; ctx.strokeStyle = '#4a3a30'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, y, 5.5, 4.6, this.spin * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,250,0.9)'; ctx.beginPath(); ctx.arc(x - 1.6, y - 1.6, 1.7, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
function slingshot(world, p, aim) {
  const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1, fan = (n - 1) * TN('nell', 'basic', 'fanDeg') * DEG;
  for (let i = 0; i < n; i++) {
    const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
    const pr = new Pebble({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, knockback: b.knockback,
      life: b.range / b.speed, radius: TN('nell', 'basic', 'radius'), glow: 50, color: F.core, kind: 'phys',
      onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, F.core, 0.55); } });
    pr.fxp = F;
    world.add(pr);
  }
  const m = handPos(p, aim.angle);
  muzzleFx(world, m.x, m.y - m.z, aim.angle, F.core, 0.45);
  sfx(world, 'arrow', p.x, { pitch: 1.7 + Math.random() * 0.15, vol: 0.35 });
}

// ---------------------------------------------------------------------------------------------------- Glowberry Volley
class Berry extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp, B = F.berry || '#ff5aa0';
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // comet tail: pink -> violet
    this._trail((tx, ty, k, i) => { ctx.fillStyle = rgba(i < 4 ? B : '#b86aff', 0.42 * k); ctx.beginPath(); ctx.arc(tx, ty, 8 * k + 1.5, 0, TAU); ctx.fill(); });
    glow(ctx, x, y, 40, B, 0.75); glow(ctx, x, y, 18, WHITE, 0.6);
    const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, 10);
    g.addColorStop(0, rgba(WHITE, 1)); g.addColorStop(0.4, rgba(B, 0.95)); g.addColorStop(1, rgba('#9a3aff', 0.85));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9.5, 0, TAU); ctx.fill();
    twinkle(ctx, x + 6, y - 8, 4, F.alt, 0.7 + 0.3 * Math.sin(this.age * 20), this.age * 5);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#5ac04a'; ctx.beginPath(); ctx.ellipse(x + 2, y - 10, 4.5, 2, -0.6, 0, TAU); ctx.fill();   // leaf
    ctx.restore();
  }
}
/** Juice splash: little hearts + a pink ring (visual only). */
function juiceFx(world, x, y, F) {
  const B = F.berry || '#ff5aa0', seeds = Array.from({ length: 6 }, (_, i) => ({ a: (i / 6) * TAU + Math.random() * 0.6, s: 0.7 + Math.random() * 0.6 }));
  world.fx.light(x, y, 120, B, 0.18, 0.7);
  spawnEffect(world, { x, y: y + 200, life: 0.45, topLayer: true, render(e, ctx) {
    const k = e.t / 0.45, A = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 44 * (0.6 + k), B, 0.6 * A);
    ctx.strokeStyle = rgba(B, 0.8 * A); ctx.lineWidth = 3 * A + 1; ctx.beginPath(); ctx.ellipse(x, y + 6, 50 * easeOutCubic(k), 50 * SQ * easeOutCubic(k), 0, 0, TAU); ctx.stroke();
    for (const q of seeds) {
      const d = 46 * easeOutCubic(k) * q.s, hx = x + Math.cos(q.a) * d, hy2 = y + Math.sin(q.a) * d * 0.7 - 14 * Math.sin(k * Math.PI);
      heartPath(ctx, hx, hy2, 7 * q.s * (1 - k * 0.4)); ctx.fillStyle = rgba(q.s > 1 ? F.alt : B, 0.95 * A); ctx.fill();
    }
    ctx.restore();
  } });
}
function glowberryVolley(world, p, aim) {
  const b = S(p).skill, F = p.hero.fx, n = Math.max(1, Math.round(b.n)), spread = b.spread * DEG, firsts = new Set();
  p.casting = Math.max(p.casting || 0, TN('nell', 'skill', 'castLock'));
  p.poseF = 3; p.poseT = 0.32;
  shout(p, 'volley', 0.6, 1.4);
  const m = handPos(p, aim.angle);
  muzzleFx(world, m.x, m.y - m.z, aim.angle, F.berry, 0.9);
  world.fx.light(m.x, m.y - m.z, 180, F.berry, 0.2, 0.8);
  sfx(world, 'arrow', p.x, { pitch: 1.3, vol: 0.5 }); sfx(world, 'holy', p.x, { pitch: 1.8, vol: 0.3 });
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
    const pr = new Berry({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: 0, life: b.range / b.speed,
      radius: TN('nell', 'skill', 'radius'), homing: b.homing, homingRange: TN('nell', 'skill', 'homingRange'), glow: 70, color: F.berry, kind: 'phys',
      delay: i * TN('nell', 'skill', 'stagger'),
      onHit(w, t, q) {
        const first = !firsts.has(t);
        if (first) firsts.add(t);
        dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isSkill: true, knockback: TN('nell', 'skill', 'knockback'), kx: q.vx, ky: q.vy, color: F.berry, noStartle: true, stun: first ? b.stun : 0 });
        if (first && live(t)) addStartle(w, p, t);
        hitCircle(w, p, q.x, q.y, b.splashR, b.dmg * b.splashMul, { kind: 'phys', isSkill: true, exclude: new Set([t]), noStartle: true, color: F.berry, noNumber: false });
        juiceFx(w, q.x, q.y - q.z, F);
        sfx(w, 'hit', q.x, { pitch: 1.8, vol: 0.3 });
      } });
    pr.fxp = F;
    out.push(world.add(pr));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------- Picnic Basket
/** The basket on the ground: a taunt target for monsters (invulnerable, not solid). */
class PicnicBasket extends Entity {
  constructor(p, x, y) {
    super({ kind: 'effect', x, y, r: 26, team: p.team || 'player', height: 60 });
    this.solid = false; this.invulnerable = true; this.isBasket = true; this.owner = p; this.hp = 1; this.maxHp = 1;
  }
  update() {}
  render() {}
}
function picnicBasket(world, p, aim) {
  const b = S(p).ult, F = p.hero.fx;
  let x = aim.x != null ? aim.x : p.x + Math.cos(aim.angle) * 300, y = aim.y != null ? aim.y : p.y + Math.sin(aim.angle) * 300;
  const dx = x - p.x, dy = y - p.y, dl = Math.hypot(dx, dy);
  if (dl > b.reach) { x = p.x + dx / dl * b.reach; y = p.y + dy / dl * b.reach; }
  if (world.arena && world.clampToArena) { const q = { x, y, r: 20 }; world.clampToArena(q); x = q.x; y = q.y; }
  p.casting = Math.max(p.casting || 0, TN('nell', 'ult', 'castLock'));
  p.poseF = 3; p.poseT = 0.45;
  shout(p, 'picnic', 1, 1.8, true);
  sfx(world, 'dash', p.x, { pitch: 1.5, vol: 0.4 });
  const flight = TN('nell', 'ult', 'flight'), m = handPos(p, aim.angle), x0 = m.x, y0 = m.y, z0 = m.z;
  const st = { landed: false, ended: false, tick: 0, lure: 0, healed: 0, lured: new Set(), x, y, basket: null, fwT: 0, bursts: [] };
  p._nellBasket = st;
  const life = flight + b.dur + 1.3;
  const fruits = [{ kind: 'banana', a: 0 }, { kind: 'apple', a: TAU / 3 }, { kind: 'mango', a: TAU * 2 / 3 }];
  spawnEffect(world, { x, y, life, sortBias: 10, data: st, update(e, w, dt) {
    const t = e.t;
    if (t < flight) return;
    if (!st.landed) {
      st.landed = true;
      st.basket = w.add(new PicnicBasket(p, x, y));
      w.particles.burst('dust', x, y, 8, { r: 30 });
      w.particles.burst('holy', x, y - 40, 10, { r: 30 });
      w.fx.ring(x, y, 20, b.lureR, F.alt, 0.6, 3);
      w.fx.ring(x, y, 10, b.healR, '#9dff8a', 0.45, 4);
      w.shake(3, 0.12);
      sfx(w, 'pickup', x, { pitch: 0.8, vol: 0.6 }); sfx(w, 'holy', x, { pitch: 1.2, vol: 0.5 });
    }
    if (st.ended) return;
    const tt = t - flight;
    // lure (taunt) + slow, every lureEvery s
    st.lure -= dt;
    if (st.lure <= 0) {
      st.lure += TN('nell', 'ult', 'lureEvery');
      const left = Math.max(0.2, b.dur - tt) + 0.15;
      for (const f of targetsFor(w, p.team || 'player')) {
        if (!live(f) || f.boss) continue;
        const ddx = f.x - x, ddy = f.y - y;
        if (ddx * ddx + ddy * ddy > b.lureR * b.lureR) continue;
        applyStatus(f, { slow: { amt: b.slow, dur: TN('nell', 'ult', 'lureEvery') + 0.2 } });
        if (!isMonster(f)) continue;   // PvP: enemy heroes are only slowed, never taunted
        const tb = f.taunt;
        if (tb && tb.t > 0 && tb.by && tb.by !== st.basket && tb.by.kind === 'player') continue;   // a hero's taunt (Odo) wins
        f.taunt = { by: st.basket, t: left }; st.lured.add(f);
      }
    }
    // heal allies at the basket
    st.tick -= dt;
    if (st.tick <= 0) {
      st.tick += b.tick;
      for (const al of alliesOf(w)) {
        if (al.team && p.team && al.team !== p.team) continue;
        if (Math.hypot(al.x - x, al.y - y) > b.healR + (al.r || 0)) continue;
        const amt = (al.maxHp || 100) * b.hpsPct * b.tick;
        const got = heal(w, al, amt, p);
        st.healed += got || 0;
        if (Math.random() < 0.5) w.particles.emit('heal', al.x, al.y - 40, { n: 2 });
      }
    }
    if (tt >= b.dur) fireworks(w);
  }, end(e, w) { if (!st.ended) fireworks(w || world); cleanup(); }, ground(e, ctx) { drawPicnicGround(ctx, st, F, b, e.t, flight); },
  render(e, ctx) { drawPicnic(ctx, st, F, b, e.t, flight, { x0, y0, z0 }, fruits); },
  lights(e, L) { if (e.t >= flight && !st.ended) L.add(x, y - 50, 300, { color: F.alt, intensity: 0.65, glow: 0.4 }); } });
  function cleanup() {
    for (const f of st.lured) if (f.taunt && f.taunt.by === st.basket) f.taunt = null;
    st.lured.clear();
    if (st.basket) st.basket.dead = true;
    if (p._nellBasket === st) p._nellBasket = null;
  }
  function fireworks(w) {
    if (st.ended) return;
    st.ended = true; st.fwT = st.landed ? flight + b.dur : 0;
    cleanup();
    const hs = hitCircle(w, p, x, y, b.r, b.dmg, { kind: 'phys', isUlt: true, heavy: true, knockback: TN('nell', 'ult', 'knockback'), color: F.alt, filter: (t) => !t.boss, stun: b.stun });
    const hb = hitCircle(w, p, x, y, b.r, b.dmg, { kind: 'phys', isUlt: true, heavy: true, color: F.alt, filter: (t) => !!t.boss, stun: b.bossStun });
    for (const q of hs.concat(hb)) impactFx(w, q.x, hy(q), F.alt, 1.1);
    st.hits = hs.length + hb.length;
    for (let i = 0; i < 6; i++) { const a = rng.range(0, TAU), d = rng.range(0, b.r * 0.7); st.bursts.push({ x: x + Math.cos(a) * d, y: y - 60 - rng.range(20, 150) + Math.sin(a) * d * 0.4, d: i * 0.07, c: [F.berry, F.alt, '#7ad8ff', '#9dff8a', F.main, '#c890ff'][i % 6] }); }
    w.fx.ring(x, y, 20, b.r * 1.1, F.alt, 0.45, 6);
    w.fx.light(x, y - 80, b.r * 2.4, F.alt, 0.6, 1);
    w.particles.burst('confetti', x, y - 60, 30, { r: 40 });
    w.particles.burst('spark', x, y - 80, 16, { colors: [WHITE, F.alt, F.berry], speed: 1.5 });
    w.shake(8, 0.25); w.hitstop(0.03);
    sfx(w, 'explosion', x, { pitch: 1.8, vol: 0.45 }); sfx(w, 'blessing', x, { pitch: 1.4, vol: 0.5 });
  }
  return st;
}
function drawPicnicGround(ctx, st, F, b, t, flight) {
  if (t < flight || st.ended) return;
  const tt = t - flight, A = Math.min(1, tt / 0.25) * Math.min(1, (b.dur - tt) / 0.3 + 0.2), x = st.x, y = st.y, R = b.healR;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 10, x, y, R);
  g.addColorStop(0, rgba('#c8ffb0', 0.2 * A)); g.addColorStop(0.8, rgba('#9dff8a', 0.12 * A)); g.addColorStop(1, rgba('#9dff8a', 0.03 * A));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, R, R * SQ, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#9dff8a', 0.7 * A); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, R, R * SQ, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(WHITE, 0.35 * A); ctx.lineWidth = 1.5; ctx.setLineDash([10, 14]); ctx.lineDashOffset = -tt * 30;
  ctx.beginPath(); ctx.ellipse(x, y, R * 0.86, R * 0.86 * SQ, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  // faint lure rim, pulsing
  const pk = (tt * 0.8) % 1;
  ctx.strokeStyle = rgba(F.alt, 0.22 * (1 - pk) * A); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, b.lureR * (0.85 + 0.15 * pk), b.lureR * SQ * (0.85 + 0.15 * pk), 0, 0, TAU); ctx.stroke();
  ctx.restore();
}
function drawBasketBody(ctx, x, y, s, F, glowA) {
  // golden wicker basket with a red-and-white cloth and a handle
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (glowA > 0) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -18, 70, F.alt, 0.55 * glowA); glow(ctx, 0, -18, 30, WHITE, 0.4 * glowA); ctx.globalCompositeOperation = 'source-over'; }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#6a3e14'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -22, 20, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();   // handle
  ctx.strokeStyle = '#e8b25a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -22, 20, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  ctx.fillStyle = '#d8962e'; ctx.strokeStyle = '#5a3410'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-26, -22); ctx.lineTo(26, -22); ctx.lineTo(20, 0); ctx.lineTo(-20, 0); ctx.closePath(); ctx.fill(); ctx.stroke();   // body
  ctx.strokeStyle = 'rgba(110,60,16,0.7)'; ctx.lineWidth = 1.5;
  for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-26 + i * 2, -22 + i * 7.3); ctx.lineTo(26 - i * 2, -22 + i * 7.3); ctx.stroke(); }
  for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 10, -22); ctx.lineTo(i * 8, 0); ctx.stroke(); }
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-28, -24); ctx.quadraticCurveTo(0, -34, 28, -24); ctx.lineTo(18, -18); ctx.lineTo(-18, -18); ctx.closePath(); ctx.fill();   // cloth
  ctx.fillStyle = '#e8403a'; for (let i = -2; i <= 2; i += 2) { ctx.beginPath(); ctx.rect(i * 7 - 3.5, -29 + Math.abs(i) * 0.8, 7, 7); ctx.fill(); }
  ctx.strokeStyle = '#5a3410'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-28, -24); ctx.quadraticCurveTo(0, -34, 28, -24); ctx.stroke();
  ctx.restore();
}
function drawFruit(ctx, kind, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineWidth = 1.6; ctx.strokeStyle = '#4a2a10';
  if (kind === 'banana') { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, -8, 11, 0.4, Math.PI - 0.4); ctx.arc(0, -14, 12, Math.PI - 0.55, 0.55, true); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else if (kind === 'apple') { ctx.fillStyle = '#ff4a3a'; ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#5ac04a'; ctx.beginPath(); ctx.ellipse(3, -8, 3.5, 1.6, -0.5, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(-2.5, -2.5, 2, 0, TAU); ctx.fill(); }
  else { ctx.fillStyle = '#ffa030'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 6.5, 0.4, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,90,60,0.5)'; ctx.beginPath(); ctx.ellipse(-3, 1, 4, 3, 0.4, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function drawPicnic(ctx, st, F, b, t, flight, from, fruits) {
  const x = st.x, y = st.y;
  if (t < flight) {   // flying basket (arc), spinning a little
    const k = t / flight, bx = from.x0 + (x - from.x0) * k, by = from.y0 + (y - from.y0) * k - (from.z0 * (1 - k) + 100 * 4 * k * (1 - k));
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, bx, by - 14, 50, F.alt, 0.5); ctx.restore();
    ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(k * 6) * 0.25); drawBasketBody(ctx, 0, 0, 0.9, F, 0.6); ctx.restore();
    return;
  }
  const tt = t - flight;
  if (!st.ended) {
    const A = Math.min(1, tt / 0.2), pulse = 0.5 + 0.5 * Math.sin(tt * 4);
    drawShadow(ctx, x, y, 38, 11, 0.35);
    // god rays (6 short, slowly turning)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.42 + Math.sin(tt * 0.8) * 0.12, len = 90 + 25 * Math.sin(tt * 3 + i * 1.7);
      const g = ctx.createLinearGradient(x, y - 20, x + Math.cos(a) * len, y - 20 + Math.sin(a) * len);
      g.addColorStop(0, rgba(F.alt, 0.5 * A)); g.addColorStop(1, rgba(F.alt, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y - 20);
      ctx.lineTo(x + Math.cos(a - 0.09) * len, y - 20 + Math.sin(a - 0.09) * len); ctx.lineTo(x + Math.cos(a + 0.09) * len, y - 20 + Math.sin(a + 0.09) * len); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    const bob = Math.sin(tt * 5) * 2, land = easeOutBack(Math.min(1, tt / 0.25));
    drawBasketBody(ctx, x, y + bob * 0.3, 1.35 * (0.85 + 0.15 * land), F, A * (0.7 + 0.3 * pulse));
    // fruit orbiting with sparkles (back half drawn dimmer)
    for (const f of fruits) {
      const a = f.a + tt * 1.6, fx = x + Math.cos(a) * 56, fy = y - 58 + Math.sin(a) * 18 + Math.sin(tt * 4 + f.a) * 4;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, fx, fy, 22, f.kind === 'banana' ? F.alt : f.kind === 'apple' ? '#ff6a5a' : '#ffa030', 0.55 * A); ctx.restore();
      ctx.save(); ctx.globalAlpha *= A * (Math.sin(a) < 0 ? 0.75 : 1); drawFruit(ctx, f.kind, fx, fy, 1); ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; twinkle(ctx, fx + 8, fy - 8, 3.5, F.alt, A * (0.5 + 0.5 * Math.sin(tt * 7 + f.a * 3)), tt * 4); ctx.restore();
    }
    // a few floating sparkles rising off the basket
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) { const k = (tt * 0.7 + i * 0.21) % 1; twinkle(ctx, x + Math.sin(i * 2.3 + tt) * 30, y - 30 - k * 90, 3.5, i % 2 ? F.alt : '#9dff8a', A * Math.sin(k * Math.PI), tt * 3 + i); }
    ctx.restore();
    return;
  }
  // Fruit Fireworks: coloured flower bursts + petals drifting down
  const k0 = t - st.fwT;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (const q of st.bursts) {
    const k = (k0 - q.d) / 0.8;
    if (k < 0 || k > 1) continue;
    const A = 1 - k, R = 70 * easeOutCubic(Math.min(1, k * 1.5));
    glow(ctx, q.x, q.y, R * 1.2, q.c, 0.45 * A);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + q.d * 7, r0 = R * 0.35, r1 = R, px = q.x + Math.cos(a) * r1, py = q.y + Math.sin(a) * r1 + 18 * k * k;
      ctx.strokeStyle = rgba(q.c, 0.8 * A); ctx.lineWidth = 4 * A + 1; ctx.beginPath(); ctx.moveTo(q.x + Math.cos(a) * r0, q.y + Math.sin(a) * r0); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = rgba(WHITE, 0.9 * A); ctx.beginPath(); ctx.arc(px, py, 2.6 * A + 0.8, 0, TAU); ctx.fill();
    }
    twinkle(ctx, q.x, q.y, 12 * A + 3, q.c, A, k * 4);
  }
  if (k0 < 1.3) {
    const A = 1 - k0 / 1.3;
    for (let i = 0; i < 14; i++) {
      const a = i * 2.1, d = b.r * 0.2 + b.r * 0.6 * ((i * 37) % 10) / 10, px = x + Math.cos(a) * d, py = y - 160 + k0 * 120 + Math.sin(a) * d * 0.3 + Math.sin(k0 * 5 + i) * 6;
      ctx.save(); ctx.translate(px, py); ctx.rotate(k0 * 3 + i); ctx.fillStyle = rgba(i % 3 ? '#ffc0d8' : F.alt, 0.85 * A);
      ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.2, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
  }
  ctx.restore();
}

export const ABILITIES_STORY_HEROES = {
  odo_basic: { cast(world, p, aim) { guardThrust(world, p, aim); } },
  odo_skill: { cast(world, p, aim) { return bulwark(world, p, aim); } },
  odo_ult: { cast(world, p) { return forDowbrook(world, p); } },
  nell_basic: { cast(world, p, aim) { slingshot(world, p, aim); } },
  nell_skill: { cast(world, p, aim) { return glowberryVolley(world, p, aim); } },
  nell_ult: { cast(world, p, aim) { return picnicBasket(world, p, aim); } },
};
