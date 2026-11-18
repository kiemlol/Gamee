// V7 hero abilities: the Spearman class - Guan Yu and Zhang Fei (Liu Bei's sworn brothers). Same contract as
// abilities.js (merged into ABILITIES there): { cast(world, player, aim) } called on the strike frame. Numbers live in
// HEROES.<id>.stats (data/heroes.js); damage goes through combat.js, so ATK / level / gear scale everything.
//   guanyu_basic    Crescent Sweep           wide glaive sweep (arc, range) alternating sides, green crescent + gold edge.
//   guanyu_skill    Green Dragon Wave        a jade eastern dragon (head + undulating segmented body + glow trail)
//                                            rushes `range` px along the aim; hitLine (width) pierces every monster
//                                            once (exclude set), knockback.
//   guanyu_ult      Descending Green Dragon  (ultTarget) a huge dragon spirals down from the sky onto the aim point in
//                                            `fall` s, slams (r, dmg, knockback, flash + shake), then the glowing
//                                            rune ring stays `dur` s: tickDmg every `tick` s to monsters inside.
//   zhangfei_basic  Serpent Thrust           long spear thrust that sweeps (arc, range) with a red wavy thrust trail.
//   zhangfei_skill  Crimson Serpent          a glowing red viper slithers `range` px along the aim (hitLine width),
//                                            piercing every monster once (dmg, knockback, stun, venom burn).
//                                            roarWave (the old Thunder Roar) is kept but unused.
//   zhangfei_ult    Drunken Fury             drinks (`drink` s, heals heal x max HP), then Player.rage for `dur` s:
//                                            +dmg, +aspd (rage), +speed (buffs.speed), red tint (rage.tint), aura,
//                                            and a frenzied slash around him every `tick` s (r, slashDmg).
//   Traits live in combat.js: Unwavering Loyalty (guanyu: trait.takenMul while an ally is within trait.r) and
//   Thunderous Voice (zhangfei: his hits slow monsters trait.slow for trait.slowDur s).
import { drawBeast, beastReady, beastN } from './beast_sprites.js';   // painted 5-colour dragon / serpent (Guan Yu / Zhang Fei skills, 2026-10-25)
import { spawnEffect } from './entity.js';
import { hitArc, hitLine, hitCircle, heal } from './combat.js';
import { easeOutCubic } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { slashFx, impactFx, zoneDisc, runeRing, sfx, floatLabel } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.78;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const sqAngle = (a) => Math.atan2(Math.sin(a) * SQ, Math.cos(a));

function buff(world, a, key, v, t) {
  const b = a.buffs && a.buffs[key];
  if (!b) return;
  b.v = Math.max(b.t > 0 ? b.v : 0, v); b.t = Math.max(b.t, t);
}

// ================================================================== the jade dragon (shared by skill + ult)
/**
 * Eastern dragon along screen points pts[0] = head ... pts[n-1] = tail. s = size scale, t = time (whiskers, mane),
 * F = hero palette, alpha = fade. Additive glow trail, segmented body (dark scale rim, jade body, pale belly core),
 * gold dorsal spines, horned head with glowing eye, flowing whiskers and a flame mane.
 */
export function drawDragon(ctx, pts, s, t, F, alpha) {   // exported: C016 Zhang Liao's black dragon (abilities_zhangliao.js)
  const n = pts.length;
  if (n < 3 || alpha <= 0.01) return;
  const rad = (i) => { const u = i / (n - 1); return s * (6.5 + 6 * Math.sin(Math.min(1, u * 3.2 + 0.25) * Math.PI * 0.5) * (1 - u) + 1.5 * (1 - u)); };
  const seg = (i) => {
    const a = pts[Math.min(n - 1, i + 1)], b = pts[i];
    let dx = b.x - a.x, dy = b.y - a.y;
    if (i === n - 1) { const c = pts[i - 1]; dx = c.x - b.x; dy = c.y - b.y; }
    const l = Math.hypot(dx, dy) || 1;
    return { a, b, dx: dx / l, dy: dy / l, nx: -dy / l, ny: dx / l, r: rad(i) };
  };
  const segAll = (fn) => { for (let i = n - 2; i >= 0; i--) { const g = seg(i); ctx.beginPath(); ctx.moveTo(g.a.x, g.a.y); ctx.lineTo(g.b.x, g.b.y); fn(g, i); ctx.stroke(); } };
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // outer glow (additive, wide soft strokes) + glow sprites
  ctx.globalCompositeOperation = 'lighter';
  segAll((g) => { ctx.strokeStyle = rgba(F.main, 0.13 * alpha); ctx.lineWidth = g.r * 5.2; });
  segAll((g) => { ctx.strokeStyle = rgba(F.main, 0.2 * alpha); ctx.lineWidth = g.r * 3.4; });
  // clawed legs (two pairs) under the body
  ctx.globalCompositeOperation = 'source-over';
  for (const li of [Math.round(n * 0.2), Math.round(n * 0.55)]) {
    if (li >= n - 1) continue;
    const g = seg(li);
    for (const side of [-1, 1]) {
      const kx = g.b.x + g.nx * side * g.r * 1.9 - g.dx * g.r * 0.6 + Math.sin(t * 8 + li + side) * g.r * 0.25;
      const ky = g.b.y + g.ny * side * g.r * 1.9 - g.dy * g.r * 0.6;
      const fx = kx + g.dx * g.r * 0.9, fy = ky + g.dy * g.r * 0.9;
      for (const [w, col] of [[g.r * 0.85, F.dark], [g.r * 0.5, F.main]]) {
        ctx.strokeStyle = rgba(col, alpha); ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(g.b.x, g.b.y); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
      }
      ctx.strokeStyle = rgba(F.alt, alpha); ctx.lineWidth = Math.max(1.2, g.r * 0.18);
      for (let c = -1; c <= 1; c++) {
        ctx.beginPath(); ctx.moveTo(fx, fy);
        ctx.lineTo(fx + (g.dx + g.nx * side * c * 0.6) * g.r * 0.7, fy + (g.dy + g.ny * side * c * 0.6) * g.r * 0.7); ctx.stroke();
      }
    }
  }
  // flame-fin dorsal spines (on the upper side of the body on screen)
  for (let i = 2; i < n - 1; i += 2) {
    const g = seg(i);
    let nx = g.nx, ny = g.ny;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const bx = g.b.x + nx * g.r * 0.7, by = g.b.y + ny * g.r * 0.7, hgt = g.r * (2.1 + 0.3 * Math.sin(t * 10 - i));
    ctx.fillStyle = rgba(i % 4 ? F.alt : F.main, 0.95 * alpha);
    ctx.beginPath();
    ctx.moveTo(bx - g.dx * g.r * 0.9, by - g.dy * g.r * 0.9);
    ctx.quadraticCurveTo(bx + nx * hgt * 0.6, by + ny * hgt * 0.6, bx + nx * hgt - g.dx * g.r * 0.9, by + ny * hgt - g.dy * g.r * 0.9);
    ctx.lineTo(bx + g.dx * g.r * 0.5, by + g.dy * g.r * 0.5);
    ctx.closePath(); ctx.fill();
  }
  // body: dark rim, jade body, pale belly stripe
  segAll((g) => { ctx.strokeStyle = rgba(F.dark, alpha); ctx.lineWidth = g.r * 2.25; });
  segAll((g) => { ctx.strokeStyle = rgba(F.main, alpha); ctx.lineWidth = g.r * 1.8; });
  for (let i = n - 2; i >= 0; i--) {
    const g = seg(i);
    let nx = g.nx, ny = g.ny;
    if (ny < 0) { nx = -nx; ny = -ny; }
    ctx.strokeStyle = rgba('#e8ffd0', 0.85 * alpha); ctx.lineWidth = g.r * 0.6;
    ctx.beginPath(); ctx.moveTo(g.a.x + nx * g.r * 0.5, g.a.y + ny * g.r * 0.5); ctx.lineTo(g.b.x + nx * g.r * 0.5, g.b.y + ny * g.r * 0.5); ctx.stroke();
  }
  // fish-scale pattern along the back
  ctx.strokeStyle = rgba(F.dark, 0.55 * alpha); ctx.lineWidth = Math.max(1, s * 1.2);
  for (let i = 1; i < n - 1; i++) {
    const g = seg(i);
    for (const off of (i % 2 ? [-0.45, 0.15] : [-0.15])) {
      const cx = g.b.x + g.nx * g.r * off, cy = g.b.y + g.ny * g.r * off, rr = g.r * 0.42, a0 = Math.atan2(g.dy, g.dx);
      ctx.beginPath(); ctx.arc(cx, cy, rr, a0 + Math.PI * 0.5, a0 + Math.PI * 1.5); ctx.stroke();
    }
  }
  // shine along the back
  ctx.globalCompositeOperation = 'lighter';
  segAll((g) => {
    let nx = g.nx, ny = g.ny; if (ny > 0) { nx = -nx; ny = -ny; }
    ctx.beginPath(); ctx.moveTo(g.a.x + nx * g.r * 0.45, g.a.y + ny * g.r * 0.45); ctx.lineTo(g.b.x + nx * g.r * 0.45, g.b.y + ny * g.r * 0.45);
    ctx.strokeStyle = rgba(F.core, 0.45 * alpha); ctx.lineWidth = g.r * 0.3;
  });
  // tail flame
  const tl = pts[n - 1], tg = seg(n - 1);
  for (let i = 0; i < 4; i++) {
    const ph = t * 12 + i * 1.7, len = s * (26 + 8 * Math.sin(ph));
    ctx.fillStyle = rgba(i % 2 ? F.alt : F.main, 0.5 * alpha);
    ctx.beginPath(); ctx.moveTo(tl.x + tg.nx * s * 6, tl.y + tg.ny * s * 6);
    ctx.quadraticCurveTo(tl.x - tg.dx * len * 0.6 + tg.nx * s * (i - 1.5) * 8, tl.y - tg.dy * len * 0.6 + tg.ny * s * (i - 1.5) * 8, tl.x - tg.dx * len + Math.sin(ph) * s * 5, tl.y - tg.dy * len);
    ctx.lineTo(tl.x - tg.nx * s * 6, tl.y - tg.ny * s * 6); ctx.closePath(); ctx.fill();
  }
  glow(ctx, tl.x, tl.y, s * 26, F.main, 0.6 * alpha);
  // head
  const h = pts[0], h1 = pts[1];
  const ha = Math.atan2(h.y - h1.y, h.x - h1.x), flipY = Math.cos(ha) < 0 ? -1 : 1;
  ctx.save();
  ctx.translate(h.x, h.y); ctx.rotate(ha); ctx.scale(s * 1.4, s * 1.4 * flipY);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 6, 0, 40, F.main, 0.55 * alpha);
  ctx.globalCompositeOperation = 'source-over';
  // spiky mane behind the head
  for (let i = 0; i < 6; i++) {
    const ph = t * 9 + i * 1.3, len = 22 + Math.sin(ph) * 6 + i * 2;
    ctx.fillStyle = rgba(i % 2 ? F.main : F.dark, 0.95 * alpha);
    ctx.beginPath(); ctx.moveTo(-6, -10 + i * 3.5); ctx.quadraticCurveTo(-18, -16 - i * 2 + Math.sin(ph) * 4, -6 - len, -8 + i * 4 + Math.sin(ph) * 5); ctx.lineTo(-4, -4 + i * 3); ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // horns (antlers)
  ctx.strokeStyle = rgba(F.alt, 0.95 * alpha); ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(2, -10); ctx.quadraticCurveTo(-10, -26, -26, -30); ctx.moveTo(-12, -22); ctx.lineTo(-10, -32); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -9); ctx.quadraticCurveTo(-2, -22, -14, -34); ctx.stroke();
  // skull + snout
  ctx.fillStyle = rgba(F.dark, 0.95 * alpha);
  ctx.beginPath(); ctx.ellipse(4, 0, 22, 15, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(F.main, alpha);
  ctx.beginPath(); ctx.ellipse(4, -1, 19, 12.5, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, -9); ctx.quadraticCurveTo(36, -9, 40, -2); ctx.quadraticCurveTo(38, 3, 18, 2); ctx.closePath(); ctx.fill();
  // open lower jaw + fangs
  const jaw = 0.25 + 0.15 * Math.sin(t * 12);
  ctx.save(); ctx.translate(12, 5); ctx.rotate(jaw);
  ctx.fillStyle = rgba(F.dark, alpha); ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(22, 0, 26, 4); ctx.quadraticCurveTo(12, 8, 0, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.9 * alpha);
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(8 + i * 6, 0); ctx.lineTo(10 + i * 6, -4); ctx.lineTo(12 + i * 6, 0); ctx.fill(); }
  ctx.restore();
  // pale belly line on the snout, nostril, brow ridge
  ctx.fillStyle = rgba(F.core, 0.8 * alpha);
  ctx.beginPath(); ctx.ellipse(22, 0, 12, 2.6, 0.05, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(F.dark, alpha); ctx.beginPath(); ctx.arc(37, -4, 1.8, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(F.alt, 0.9 * alpha); ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(2, -10); ctx.quadraticCurveTo(12, -14, 20, -9); ctx.stroke();
  // glowing eye
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 12, -5, 12, '#fff6a0', 0.9 * alpha);
  ctx.fillStyle = rgba('#ffffff', alpha); ctx.beginPath(); ctx.ellipse(12, -5, 3.4, 2.2, 0, 0, TAU); ctx.fill();
  // whiskers
  ctx.strokeStyle = rgba(F.alt, 0.85 * alpha); ctx.lineWidth = 1.8;
  for (let j = 0; j < 2; j++) {
    ctx.beginPath(); ctx.moveTo(34, -4 + j * 6);
    for (let k = 1; k <= 8; k++) ctx.lineTo(34 - k * 7, -4 + j * 6 + (j ? 1 : -1) * k * 1.6 + Math.sin(t * 10 - k * 0.8 + j) * 4);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ================================================================== Green Dragon Wave
function dragonRush(world, p, a, b, F) {
  const ca = Math.cos(a), sa = Math.sin(a);
  const x0 = p.x + ca * TN('guanyu', 'skill', 'waveOffX'), y0 = p.y + sa * TN('guanyu', 'skill', 'waveOffY');
  const life = b.range / b.speed + 0.18, Z = 54, N = 22, SEG = 17, half = b.width / 2;
  const hits = new Set();
  world.fx.light(x0, y0 - Z, 260, F.main, 0.3, 0.9);
  const run = (t) => Math.min(b.range, b.speed * t);
  return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { px: x0, py: y0, sp: 0 }, update(e, w, dt) {
    const d = e.data, k = run(e.t);
    const nx = x0 + ca * k, ny = y0 + sa * k * 0.92;
    if (e.t * b.speed <= b.range + 1) {
      const hs = hitLine(w, p, d.px, d.py, nx, ny, b.width, b.dmg, { exclude: hits, kind: 'phys', knockback: b.knockback, isSkill: true, color: F.main });
      for (const t of hs) {
        impactFx(w, t.x, t.y - (t.height || 80) * 0.5, F.main, 1.2);
        w.particles.burst('hit', t.x, t.y - (t.height || 80) * 0.5, 6, { colors: [F.main, '#ffffff', F.alt], speed: 1.1 });
      }
      if (hs.length) { w.hitstop(0.025); w.camera.kick(ca, sa, 4); }
    }
    d.px = nx; d.py = ny; e.x = nx; e.y = ny;
    d.sp -= dt;
    if (d.sp <= 0) {
      d.sp = 0.018;
      const off = (Math.random() - 0.5) * b.width;
      w.particles.emit(Math.random() < 0.5 ? 'holy' : 'magic', nx - sa * off * 0.8 - ca * 40, ny - Z + ca * off * 0.4, { n: 1, colors: [F.main, F.core, F.alt], size: 0.9 });
    }
  }, render(e, ctx) {
    const tt = e.t, k = run(tt), fade = tt < life - 0.18 ? 1 : Math.max(0, (life - tt) / 0.18);
    const hx = x0 + ca * k, hy = y0 + sa * k * 0.92;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const dd = i * SEG;
      if (dd > k + 40) break;
      const env = Math.min(1, i / 4) * (1 - i / N * 0.3);
      const lat = Math.sin(tt * 15 - i * 0.62) * 26 * env, bob = Math.cos(tt * 15 - i * 0.62) * 12 * env;
      pts.push({ x: hx - ca * dd - sa * lat, y: hy - sa * dd * 0.92 + ca * lat * 0.55 - Z - bob });
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // ground glow + width hint under the dragon
    ctx.fillStyle = rgba(F.main, 0.16 * fade);
    ctx.beginPath(); ctx.ellipse(hx - ca * 60, hy - sa * 50, half * 1.1, half * 0.38, sa * 0.6, 0, TAU); ctx.fill();
    glow(ctx, hx, hy - Z, half * 1.3, F.main, 0.55 * fade);
    ctx.restore();
    const n = beastN(b.style || 'e');   // default 5 = green (the Green Dragon)
    if (beastReady('gy_dragon', n)) { for (let j = 3; j >= 1; j--) drawBeast(ctx, 'gy_dragon', n, hx - ca * j * 34, hy - Z - sa * j * 30 + Math.sin(tt * 15 - j) * 4, a, 0, 130, { ax: 0.82, alpha: fade * 0.22 / j, glowA: 0 });
      drawBeast(ctx, 'gy_dragon', n, hx, hy - Z + Math.sin(tt * 15) * 4, a, 0, 130, { ax: 0.82, alpha: fade, glowR: 150 }); }
    else drawDragon(ctx, pts, 1.15, tt, F, fade);
  }, lights(e, L) {
    L.add(e.data.px, e.data.py - 40, 300, { color: F.main, intensity: 0.8, glow: 0.4 });
  }, end(e, w) {
    w.particles.burst('holy', e.data.px, e.data.py - Z, 12, { colors: [F.main, F.core, F.alt], r: 30 });
    w.fx.ring(e.data.px, e.data.py, 10, 90, F.main, 0.25, 5);
  } });
}

// ================================================================== Descending Green Dragon
/** Soft vertical light column from y0 (top) to y1 (bottom), half width w: elliptical radial gradient, no hard edges. */
function softColumn(ctx, x, y0, y1, w, inner, outer, a) {
  if (a <= 0.005) return;
  const ch = (y1 - y0) / 2;
  ctx.save(); ctx.translate(x, y0 + ch); ctx.scale(w / ch, 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ch);
  g.addColorStop(0, rgba(inner, a)); g.addColorStop(0.45, rgba(outer, a * 0.45)); g.addColorStop(1, rgba(outer, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, ch, 0, TAU); ctx.fill();
  ctx.restore();
}
/** Trigram (three bars, broken or whole) - the runes on the dragon ring. */
function trigram(ctx, x, y, a, sz, bits, col, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = rgba(col, alpha);
  for (let i = 0; i < 3; i++) {
    const yy = (i - 1) * sz * 0.42;
    if (bits & (1 << i)) ctx.fillRect(-sz * 0.5, yy - sz * 0.12, sz, sz * 0.24);
    else { ctx.fillRect(-sz * 0.5, yy - sz * 0.12, sz * 0.4, sz * 0.24); ctx.fillRect(sz * 0.1, yy - sz * 0.12, sz * 0.4, sz * 0.24); }
  }
  ctx.restore();
}
function dragonDescent(world, p, ax, ay, b, F) {
  const R = b.r, fall = b.fall, life = fall + b.dur + 0.5, N = 30, SCALE = 1.9;
  const th0 = Math.random() * TAU, turns = 3.4 * Math.PI;
  const helix = (s) => {
    const q = Math.max(0, 1 - s);
    const th = th0 + s * turns, rr = 330 * Math.pow(q, 0.85), hh = 640 * Math.pow(q, 1.2);
    return { x: ax + Math.cos(th) * rr, y: ay + Math.sin(th) * rr * 0.55 - hh - 30 * Math.min(1, q * 6) };
  };
  const rays = [];
  for (let i = 0; i < 9; i++) rays.push({ a: (i / 9) * TAU + Math.random() * 0.3, h: 260 + Math.random() * 240, w: 14 + Math.random() * 16, ph: Math.random() * TAU });
  world.fx.flashScreen('#d8ffe8', 0.18, 0.18);
  world.fx.light(ax, ay - 200, R * 2.4, F.main, fall + 0.2, 0.8);
  sfx(world, 'boss_roar', ax, { pitch: 1.5, vol: 0.55, duck: 0.7 }); sfx(world, 'holy', ax, { pitch: 0.7, vol: 0.6 });
  return spawnEffect(world, { x: ax, y: ay, life, sortBias: -2, data: { slam: false, tick: b.tick, ticks: 0, sp: 0 }, update(e, w, dt) {
    const d = e.data;
    if (!d.slam && e.t >= fall) {
      d.slam = true;
      const hs = hitCircle(w, p, ax, ay, R, b.dmg, { knockback: b.knockback, kind: 'phys', isUlt: true, heavy: true, color: F.main });
      for (const t of hs) w.particles.burst('hit', t.x, t.y - (t.height || 80) * 0.5, 6, { colors: [F.main, '#ffffff', F.alt], speed: 1.2 });
      w.fx.flashScreen('#c8ffd8', 0.32, 0.4);
      w.shake(13, 0.45);
      w.fx.ring(ax, ay, 20, R * 1.15, F.main, 0.5, 16);
      w.fx.ring(ax, ay, 10, R * 0.8, F.alt, 0.4, 8);
      w.fx.ring(ax, ay, 30, R * 1.4, F.core, 0.65, 5);
      w.fx.light(ax, ay - 40, R * 3, F.main, 0.6, 1);
      w.fx.decal(ax, ay, R * 0.55, 'rgba(10,40,24,0.45)', 3.5);
      w.particles.burst('holy', ax, ay - 60, 30, { colors: [F.main, F.core, F.alt], r: R * 0.5, speed: 1.6 });
      w.particles.burst('debris', ax, ay - 8, 12, { r: R * 0.3 });
      w.particles.burst('dust', ax, ay, 14, { r: R * 0.6 });
      sfx(w, 'explosion', ax, { pitch: 0.8, vol: 0.85 }); sfx(w, 'thunder', ax, { pitch: 1.2, vol: 0.5 });
    }
    if (d.slam && e.t < fall + b.dur) {
      d.tick -= dt;
      if (d.tick <= 0) {
        d.tick += b.tick; d.ticks++;
        const hs = hitCircle(w, p, ax, ay, R, b.tickDmg, { kind: 'phys', isUlt: true, noFx: true, silent: true, color: F.main, flash: 0.06 });
        for (const t of hs) if (Math.random() < 0.6) w.particles.emit('magic', t.x, t.y - (t.height || 80) * 0.5, { n: 2, colors: [F.main, F.core] });
        w.fx.ring(ax, ay, R * 0.2, R, F.main, 0.45, 4);
      }
      d.sp -= dt;
      if (d.sp <= 0) {
        d.sp = 0.03;
        const a = Math.random() * TAU, dd = Math.sqrt(Math.random()) * R;
        w.particles.emit(Math.random() < 0.6 ? 'holy' : 'mote', ax + Math.cos(a) * dd, ay + Math.sin(a) * dd - 6, { n: 1, colors: [F.main, F.core, F.alt], size: 0.9 });
      }
    } else if (!d.slam) {
      d.sp -= dt;
      if (d.sp <= 0) { d.sp = 0.02; const q = helix(e.t / fall); w.particles.emit('magic', q.x + (Math.random() - 0.5) * 40, q.y + (Math.random() - 0.5) * 40, { n: 1, colors: [F.main, F.core] }); }
    }
  }, ground(e, ctx) {
    const t = e.t, pre = Math.min(1, t / fall), endK = Math.min(1, (life - t) / 0.5);
    const on = t >= fall ? 1 : 0.35 + 0.35 * pre;
    const k = on * endK;
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(ax, ay, 10, ax, ay, R);
    g.addColorStop(0, rgba(F.core, 0.3 * k)); g.addColorStop(0.5, rgba(F.main, 0.16 * k)); g.addColorStop(1, rgba(F.main, 0.04 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ax, ay, R, 0, TAU); ctx.fill();
    // rotating double ring + trigram runes + diamond runes
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const rr = R * (i ? 0.72 : 0.94), rot = t * (i ? -0.8 : 0.55);
      ctx.strokeStyle = rgba(i ? F.alt : F.main, 0.75 * k); ctx.lineWidth = i ? 4 : 6;
      for (let s = 0; s < 8; s++) { const a0 = rot + (s * TAU) / 8; ctx.beginPath(); ctx.arc(ax, ay, rr, a0, a0 + 0.6); ctx.stroke(); }
    }
    for (let s = 0; s < 8; s++) {
      const a = t * 0.35 + (s * TAU) / 8;
      trigram(ctx, ax + Math.cos(a) * R * 0.83, ay + Math.sin(a) * R * 0.83, a + Math.PI / 2, 26, [7, 0, 5, 2, 6, 1, 3, 4][s], F.alt, 0.85 * k);
    }
    runeRing(ctx, ax, ay, R * 0.6, -t * 0.9, F.core, 0.7 * k, 12);
    // coiled dragon sigil in the centre
    ctx.strokeStyle = rgba(F.main, 0.6 * k); ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) { const u = i / 40, a = t * 1.2 + u * 4 * Math.PI, rr = R * 0.42 * (1 - u * 0.85); ctx.lineTo(ax + Math.cos(a) * rr, ay + Math.sin(a) * rr); }
    ctx.stroke();
    ctx.restore();
    zoneDisc(ctx, ax, ay, R, F.main, 0.75 * k, 6);
  }, top(e, ctx) {
    const t = e.t, endK = Math.min(1, (life - t) / 0.5);
    // the dragon: spiral down, then dive into the ring (body follows the head into the centre)
    const s = t / fall, dAlpha = s <= 1 ? Math.min(1, t * 5) : Math.max(0, 1 - (s - 1) / 0.85);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (t >= fall) {
      const k = endK * Math.min(1, (t - fall) * 4);
      // light pillar at the impact, then soft rays rising from the ring
      const pk = Math.max(0, 1 - (t - fall) / 0.7);
      if (pk > 0) {
        softColumn(ctx, ax, ay - 820, ay + 40, 40 + 90 * pk, '#ffffff', F.main, 0.85 * pk);
        glow(ctx, ax, ay - 30, R * 0.9, F.core, 0.6 * pk);
      }
      for (const r of rays) {
        const a = r.a + t * 0.3, bx = ax + Math.cos(a) * R * 0.88, by = ay + Math.sin(a) * R * 0.88;
        const pul = 0.55 + 0.45 * Math.sin(t * 4 + r.ph);
        softColumn(ctx, bx, by - r.h, by + 12, r.w * 0.6, F.core, F.main, 0.55 * pul * k);
      }
    } else {
      // a soft beam of light marks where the dragon will land
      softColumn(ctx, ax, ay - 700, ay + 30, 34, F.core, F.main, 0.45 * s);
    }
    ctx.restore();
    if (dAlpha > 0) {
      const pts = [];
      for (let i = 0; i < N; i++) pts.push(helix(Math.min(1, s - i * 0.032)));
      drawDragon(ctx, pts, SCALE * (s < 1 ? 0.8 + 0.2 * s : 1), t, F, dAlpha);
    }
  }, lights(e, L) {
    const k = Math.min(1, (life - e.t) / 0.5);
    L.add(ax, ay - 60, R * 1.5, { color: F.main, intensity: (e.t >= fall ? 0.9 : 0.5) * k, glow: 0.45 });
  }, end(e, w) {
    w.particles.burst('holy', ax, ay - 40, 14, { colors: [F.main, F.core], r: R * 0.5 });
  } });
}

// ================================================================== Zhang Fei: thrust trail, roar, fury
/** Red wavy thrust streak from the chest along `a` (the Serpent Spear's snake blade). */
function thrustFx(world, p, a, range, F) {
  const x0 = p.x + Math.cos(a) * 14, y0 = chestY(p) + Math.sin(a) * 10, dur = 0.2;
  const pa = sqAngle(a);
  return spawnEffect(world, { x: x0, y: y0 + 300, life: dur, topLayer: true, render(e, ctx) {
    const k = e.t / dur, reach = range * easeOutCubic(Math.min(1, k / 0.35)), fade = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65;
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(pa);
    ctx.globalCompositeOperation = 'lighter';
    const wave = (amp, wdt, col, al) => {
      ctx.strokeStyle = rgba(col, al * fade); ctx.lineWidth = wdt; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (let i = 1; i <= 14; i++) { const u = i / 14; ctx.lineTo(reach * u, Math.sin(u * 9 - e.t * 30) * amp * u * (1 - u * 0.6)); }
      ctx.stroke();
    };
    wave(10, 22, F.dark, 0.5); wave(8, 12, F.main, 0.85); wave(5, 4, F.core, 0.95);
    glow(ctx, reach, 0, 44, F.alt, 0.8 * fade);
    // snake-blade tip
    ctx.fillStyle = rgba('#ffffff', 0.9 * fade);
    ctx.beginPath(); ctx.moveTo(reach + 26, 0); ctx.lineTo(reach - 6, -8); ctx.lineTo(reach - 2, 0); ctx.lineTo(reach - 6, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  } });
}
function roarWave(world, p, a, b, F) {
  const x0 = p.x + Math.cos(a) * 20, y0 = p.y + Math.sin(a) * 14, arc = b.arc * DEG, life = b.range / b.speed + 0.2;
  const hits = new Set(), pa = sqAngle(a);
  world.fx.ring(p.x, p.y, 20, 180, F.main, 0.35, 10);
  world.fx.ring(p.x, p.y, 10, 120, F.alt, 0.3, 6);
  world.fx.light(x0 + Math.cos(a) * 200, y0 + Math.sin(a) * 160, b.range * 1.1, F.main, life, 0.7);
  return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { dust: 0 }, update(e, w, dt) {
    const rf = Math.min(b.range, b.speed * e.t);
    if (e.t * b.speed <= b.range + 1) {
      const hs = hitArc(w, p, x0, y0, a, arc, rf, b.dmg, { exclude: hits, kind: 'sound', knockback: b.knockback, stun: b.stun, isSkill: true, color: F.main });
      for (const t of hs) {
        impactFx(w, t.x, t.y - (t.height || 80) * 0.5, F.alt, 1.1);
        w.particles.burst('spark', t.x, t.y - (t.height || 80) * 0.6, 5, { colors: [F.main, F.alt, '#ffffff'], speed: 1 });
      }
      if (hs.length) w.camera.kick(Math.cos(a), Math.sin(a), 3);
      e.data.dust -= dt;
      if (e.data.dust <= 0) {
        e.data.dust = 0.03;
        const u = (Math.random() - 0.5) * arc;
        w.particles.emit('dust', x0 + Math.cos(a + u) * rf, y0 + Math.sin(a + u) * rf, { n: 1 });
      }
    }
  }, render(e, ctx) {
    const rf = Math.min(b.range, b.speed * e.t), fade = Math.min(1, (life - e.t) / 0.25);
    ctx.save(); ctx.translate(x0, y0); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const r = rf - i * 70;
      if (r < 24) continue;
      const a1 = (1 - i * 0.2) * fade * (1 - 0.45 * r / b.range), half = arc / 2 * (0.7 + 0.3 * Math.min(1, r / 200));
      const col = i % 2 ? F.alt : F.main;
      ctx.strokeStyle = rgba(col, 0.3 * a1); ctx.lineWidth = 26;
      ctx.beginPath(); ctx.arc(0, 0, r, pa - half, pa + half); ctx.stroke();
      ctx.strokeStyle = rgba(col, 0.95 * a1); ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(0, 0, r, pa - half, pa + half); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.85 * a1); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r, pa - half * 0.75, pa + half * 0.75); ctx.stroke();
    }
    ctx.restore();
  } });
}
// ================================================================== Crimson Serpent (Zhang Fei skill)
/** Glowing red viper: slim tapered body with gold diamond bands, flat diamond head, slit eye, fangs, forked tongue. */
function drawSerpent(ctx, pts, s, t, F, alpha) {
  const n = pts.length;
  if (n < 3 || alpha <= 0.01) return;
  const rad = (i) => { const u = i / (n - 1); return s * (3 + 6.5 * Math.sin(Math.min(1, u * 2.6 + 0.35) * Math.PI * 0.5) * (1 - u * 0.85)); };
  const seg = (i) => {
    const a = pts[Math.min(n - 1, i + 1)], b = pts[i];
    let dx = b.x - a.x, dy = b.y - a.y;
    if (i === n - 1) { const c = pts[i - 1]; dx = c.x - b.x; dy = c.y - b.y; }
    const l = Math.hypot(dx, dy) || 1;
    return { a, b, dx: dx / l, dy: dy / l, nx: -dy / l, ny: dx / l, r: rad(i) };
  };
  const segAll = (fn) => { for (let i = n - 2; i >= 0; i--) { const g = seg(i); ctx.beginPath(); ctx.moveTo(g.a.x, g.a.y); ctx.lineTo(g.b.x, g.b.y); fn(g, i); ctx.stroke(); } };
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // outer glow
  ctx.globalCompositeOperation = 'lighter';
  segAll((g) => { ctx.strokeStyle = rgba(F.main, 0.14 * alpha); ctx.lineWidth = g.r * 6; });
  segAll((g) => { ctx.strokeStyle = rgba(F.main, 0.22 * alpha); ctx.lineWidth = g.r * 3.6; });
  // body: dark rim, crimson body, glowing belly
  ctx.globalCompositeOperation = 'source-over';
  segAll((g) => { ctx.strokeStyle = rgba(F.dark, alpha); ctx.lineWidth = g.r * 2.3; });
  segAll((g) => { ctx.strokeStyle = rgba(F.main, alpha); ctx.lineWidth = g.r * 1.85; });
  for (let i = n - 2; i >= 0; i--) {
    const g = seg(i);
    let nx = g.nx, ny = g.ny;
    if (ny < 0) { nx = -nx; ny = -ny; }
    ctx.strokeStyle = rgba(F.alt, 0.8 * alpha); ctx.lineWidth = g.r * 0.55;
    ctx.beginPath(); ctx.moveTo(g.a.x + nx * g.r * 0.5, g.a.y + ny * g.r * 0.5); ctx.lineTo(g.b.x + nx * g.r * 0.5, g.b.y + ny * g.r * 0.5); ctx.stroke();
  }
  // gold diamond bands down the back
  for (let i = 1; i < n - 1; i++) {
    const g = seg(i), d = g.r * 0.75;
    ctx.fillStyle = rgba(i % 2 ? F.alt : F.dark, 0.9 * alpha);
    ctx.beginPath();
    ctx.moveTo(g.b.x + g.dx * d, g.b.y + g.dy * d); ctx.lineTo(g.b.x + g.nx * d * 0.7, g.b.y + g.ny * d * 0.7);
    ctx.lineTo(g.b.x - g.dx * d, g.b.y - g.dy * d); ctx.lineTo(g.b.x - g.nx * d * 0.7, g.b.y - g.ny * d * 0.7);
    ctx.closePath(); ctx.fill();
  }
  // shine
  ctx.globalCompositeOperation = 'lighter';
  segAll((g) => {
    let nx = g.nx, ny = g.ny; if (ny > 0) { nx = -nx; ny = -ny; }
    ctx.beginPath(); ctx.moveTo(g.a.x + nx * g.r * 0.45, g.a.y + ny * g.r * 0.45); ctx.lineTo(g.b.x + nx * g.r * 0.45, g.b.y + ny * g.r * 0.45);
    ctx.strokeStyle = rgba(F.core, 0.5 * alpha); ctx.lineWidth = g.r * 0.3;
  });
  const tl = pts[n - 1];
  glow(ctx, tl.x, tl.y, s * 18, F.main, 0.6 * alpha);
  // head
  const h = pts[0], h1 = pts[1];
  const ha = Math.atan2(h.y - h1.y, h.x - h1.x), flipY = Math.cos(ha) < 0 ? -1 : 1;
  ctx.save();
  ctx.translate(h.x, h.y); ctx.rotate(ha); ctx.scale(s * 1.35, s * 1.35 * flipY);
  glow(ctx, 8, 0, 42, F.main, 0.6 * alpha);
  ctx.globalCompositeOperation = 'source-over';
  // hood flare
  ctx.fillStyle = rgba(F.dark, 0.95 * alpha);
  ctx.beginPath(); ctx.moveTo(-14, 0); ctx.quadraticCurveTo(-8, -20, 4, -11); ctx.lineTo(4, 11); ctx.quadraticCurveTo(-8, 20, -14, 0); ctx.fill();
  ctx.fillStyle = rgba(F.main, alpha);
  ctx.beginPath(); ctx.moveTo(-11, 0); ctx.quadraticCurveTo(-6, -16, 3, -9); ctx.lineTo(3, 9); ctx.quadraticCurveTo(-6, 16, -11, 0); ctx.fill();
  // open jaw
  const jaw = 0.32 + 0.18 * Math.sin(t * 14);
  ctx.save(); ctx.translate(6, 4); ctx.rotate(jaw);
  ctx.fillStyle = rgba(F.dark, alpha); ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(20, -1, 26, 3); ctx.quadraticCurveTo(12, 7, 0, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba('#ffffff', alpha); ctx.beginPath(); ctx.moveTo(19, 0); ctx.lineTo(21, -6); ctx.lineTo(23, 1); ctx.fill();
  ctx.restore();
  // diamond skull
  ctx.fillStyle = rgba(F.dark, alpha);
  ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(2, -14, 18, -10); ctx.quadraticCurveTo(32, -6, 34, 0); ctx.quadraticCurveTo(30, 5, 18, 5); ctx.quadraticCurveTo(2, 8, -4, 0); ctx.fill();
  ctx.fillStyle = rgba(F.main, alpha);
  ctx.beginPath(); ctx.moveTo(-1, 0); ctx.quadraticCurveTo(4, -11, 18, -8); ctx.quadraticCurveTo(29, -5, 31, -1); ctx.quadraticCurveTo(27, 3, 18, 3); ctx.quadraticCurveTo(4, 5, -1, 0); ctx.fill();
  ctx.fillStyle = rgba('#ffffff', alpha); ctx.beginPath(); ctx.moveTo(22, 2); ctx.lineTo(24, 10); ctx.lineTo(26, 2); ctx.fill();
  // gold brow scale + slit eye
  ctx.fillStyle = rgba(F.alt, 0.95 * alpha);
  ctx.beginPath(); ctx.moveTo(8, -9); ctx.lineTo(20, -10); ctx.lineTo(14, -6); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 15, -4, 11, '#fff07a', 0.95 * alpha);
  ctx.fillStyle = rgba('#fff3a0', alpha); ctx.beginPath(); ctx.ellipse(15, -4, 3.6, 2.6, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba('#1a0400', alpha); ctx.beginPath(); ctx.ellipse(15, -4, 0.9, 2.4, 0, 0, TAU); ctx.fill();
  // forked tongue
  const tg = 6 + 5 * Math.max(0, Math.sin(t * 18));
  ctx.strokeStyle = rgba('#ff9ab0', alpha); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(32, 1); ctx.lineTo(32 + tg, 1); ctx.lineTo(36 + tg, -2); ctx.moveTo(32 + tg, 1); ctx.lineTo(36 + tg, 4); ctx.stroke();
  ctx.restore();
  ctx.restore();
}
/** A glowing crimson viper slithers along the aim in low S-curves, piercing every monster once: dmg, knockback,
 *  stun and venom (burn). Mirrors dragonRush (Guan Yu) so the brothers' skills match. */
function serpentStrike(world, p, a, b, F) {
  const ca = Math.cos(a), sa = Math.sin(a);
  const x0 = p.x + ca * TN('zhangfei', 'skill', 'waveOffX'), y0 = p.y + sa * TN('zhangfei', 'skill', 'waveOffY');
  const life = b.range / b.speed + 0.2, Z = 30, N = 26, SEG = 19;
  const hits = new Set();
  world.fx.light(x0, y0 - Z, 240, F.main, 0.3, 0.9);
  const run = (t) => Math.min(b.range, b.speed * t);
  return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { px: x0, py: y0, sp: 0 }, update(e, w, dt) {
    const d = e.data, k = run(e.t);
    const nx = x0 + ca * k, ny = y0 + sa * k * 0.92;
    if (e.t * b.speed <= b.range + 1) {
      const hs = hitLine(w, p, d.px, d.py, nx, ny, b.width, b.dmg, { exclude: hits, kind: 'phys', knockback: b.knockback, stun: b.stun,
        burn: b.venom ? { dps: b.venom, dur: b.venomDur || 2 } : undefined, isSkill: true, color: F.main });
      for (const t of hs) {
        impactFx(w, t.x, t.y - (t.height || 80) * 0.5, F.main, 1.2);
        w.particles.burst('hit', t.x, t.y - (t.height || 80) * 0.5, 6, { colors: [F.main, '#ffffff', F.alt], speed: 1.1 });
      }
      if (hs.length) { w.hitstop(0.025); w.camera.kick(ca, sa, 4); }
    }
    d.px = nx; d.py = ny; e.x = nx; e.y = ny;
    d.sp -= dt;
    if (d.sp <= 0) {
      d.sp = 0.02;
      const off = (Math.random() - 0.5) * b.width;
      w.particles.emit('magic', nx - sa * off * 0.8 - ca * 40, ny - Z * 0.4 + ca * off * 0.4, { n: 1, colors: [F.main, F.core, F.alt], size: 0.8 });
    }
  }, render(e, ctx) {
    const tt = e.t, k = run(tt), fade = tt < life - 0.18 ? 1 : Math.max(0, (life - tt) / 0.18);
    const hx = x0 + ca * k, hy = y0 + sa * k * 0.92;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const dd = i * SEG;
      if (dd > k + 30) break;
      const env = Math.min(1, i / 3);
      const lat = Math.sin(tt * 18 - i * 0.55) * 42 * env;
      pts.push({ x: hx - ca * dd - sa * lat, y: hy - sa * dd * 0.92 + ca * lat * 0.55 - Z + Math.cos(tt * 18 - i * 0.55) * 4 * env });
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(F.main, 0.14 * fade);
    ctx.beginPath(); ctx.ellipse(hx - ca * 80, hy - sa * 70, b.width * 0.6, b.width * 0.22, sa * 0.6, 0, TAU); ctx.fill();
    glow(ctx, hx, hy - Z, b.width * 0.8, F.main, 0.55 * fade);
    ctx.restore();
    const n = beastN(b.style || 'd');   // default 4 = orange-red (the old crimson viper)
    if (beastReady('zf_snake', n)) { for (let j = 3; j >= 1; j--) drawBeast(ctx, 'zf_snake', n, hx - ca * j * 30, hy - Z - sa * j * 26, a, 0, 100, { ax: 0.85, alpha: fade * 0.22 / j, glowA: 0 });
      // user 2026-10-28: "ทำงูเรืองแสงหน่อยแล้วทำงูใสๆจางลงหน่อย" - a see-through body (alpha 0.55) + a strong glow (halo, lit copy, big glow)
      drawBeast(ctx, 'zf_snake', n, hx, hy - Z + Math.sin(tt * 18) * 3, a, 0, 100, { ax: 0.85, alpha: fade * 0.55, glowA: 0.9, glowR: 170, lit: 1.1, shine: 1.2 }); }
    else drawSerpent(ctx, pts, 1.45, tt, F, fade);
  }, lights(e, L) {
    L.add(e.data.px, e.data.py - 30, 280, { color: F.main, intensity: 0.8, glow: 0.4 });
  }, end(e, w) {
    w.particles.burst('magic', e.data.px, e.data.py - Z, 12, { colors: [F.main, F.core, F.alt], r: 30 });
    w.fx.ring(e.data.px, e.data.py, 10, 90, F.main, 0.25, 5);
  } });
}
/** Sake gourd tipped to the mouth while drinking (drawn on top of Zhang Fei). */
function drinkFx(world, p, dur, F) {
  return spawnEffect(world, { x: p.x, y: p.y, life: dur, topLayer: true, update(e) { e.x = p.x; e.y = p.y; }, render(e, ctx) {
    if (gone(p)) return;
    const k = e.t / dur, f = p.facing || 1, h = p.height || 110;
    const hx = p.x + f * h * 0.16, hy = p.y - h * 0.86;
    const tilt = -f * (0.4 + 1.1 * Math.min(1, k * 2.5));
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(tilt);
    // gourd: two lobes + cord + stopper
    ctx.fillStyle = '#c8862a'; ctx.strokeStyle = '#5a3208'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 18, 15, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -2, 10, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8a84a'; ctx.beginPath(); ctx.arc(-4, 14, 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c81e1e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-9, 7); ctx.lineTo(9, 7); ctx.stroke();
    ctx.fillStyle = '#7a4a1a'; ctx.fillRect(-3.5, -16, 7, 6);
    ctx.restore();
    // sake droplets
    if (k > 0.25) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) { const q = (e.t * 6 + i * 0.25) % 1; glow(ctx, hx - f * 6 + Math.sin(i * 3) * 4, hy - 16 + q * 26, 5, '#fff4d8', 0.6 * (1 - q)); }
      ctx.restore();
    }
  } });
}
/** Drunken Fury aura: pulsing red ground glow, flame tongues and steam around Zhang Fei while rage lasts. */
function furyAura(world, p, dur, F) {
  const tongues = [];
  for (let i = 0; i < 8; i++) tongues.push({ x: (i / 7 - 0.5) * 1.2, ph: Math.random() * TAU, sp: 6 + Math.random() * 4, h: 0.4 + Math.random() * 0.35 });
  return spawnEffect(world, { x: p.x, y: p.y, life: dur, sortBias: -3, update(e, w, dt) {
    if (gone(p) || !(p.rage && p.rage.t > 0)) { e.t = Math.max(e.t, e.life - 0.01); return; }
    e.x = p.x; e.y = p.y;
    if (Math.random() < dt * 10) w.particles.emit('smoke', p.x + (Math.random() - 0.5) * 50, p.y - p.height * (0.7 + Math.random() * 0.4), { n: 1, size: 0.55, speed: 0.4, colors: ['#e8d8d0', '#c8b8b0'] });
    if (Math.random() < dt * 18) w.particles.emit('ember', p.x + (Math.random() - 0.5) * 70, p.y - Math.random() * p.height, { n: 1, size: 0.7, speed: 0.7 });
    if (Math.random() < dt * 6) w.particles.emit('fire', p.x + (Math.random() - 0.5) * 50, p.y - 6, { n: 1, size: 0.6 });
  }, ground(e, ctx) {
    if (gone(p)) return;
    const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3), pu = 0.7 + 0.3 * Math.sin(e.t * 9);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 110);
    g.addColorStop(0, rgba(F.alt, 0.45 * k * pu)); g.addColorStop(0.5, rgba(F.main, 0.25 * k * pu)); g.addColorStop(1, rgba(F.main, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, 110, 46, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(F.main, 0.6 * k * pu); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 78 + 8 * pu, 32 + 3 * pu, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }, top(e, ctx) {
    if (gone(p)) return;
    const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3), h = (p.height || 110) * (p.scaleK || 1);
    const cy = p.y - h * 0.5, pu = 0.75 + 0.25 * Math.sin(e.t * 9);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, p.x, cy, h * 0.85, F.main, 0.35 * k * pu);
    for (const tg of tongues) {
      const fx = p.x + tg.x * h * 0.55, fh = h * tg.h * (0.75 + 0.25 * Math.sin(e.t * tg.sp + tg.ph));
      const sway = Math.sin(e.t * tg.sp * 0.7 + tg.ph) * 8;
      ctx.fillStyle = rgba(F.main, 0.4 * k);
      ctx.beginPath(); ctx.moveTo(fx - 10, p.y - 4); ctx.quadraticCurveTo(fx - 8 + sway, p.y - fh * 0.6, fx + sway * 1.6, p.y - fh); ctx.quadraticCurveTo(fx + 8 + sway, p.y - fh * 0.5, fx + 10, p.y - 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(F.alt, 0.35 * k);
      ctx.beginPath(); ctx.moveTo(fx - 5, p.y - 4); ctx.quadraticCurveTo(fx + sway, p.y - fh * 0.45, fx + sway, p.y - fh * 0.7); ctx.quadraticCurveTo(fx + 4 + sway, p.y - fh * 0.35, fx + 5, p.y - 4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }, lights(e, L) {
    if (gone(p)) return;
    L.add(p.x, p.y - 60, 260, { color: F.main, intensity: 0.7, glow: 0.35 });
  } });
}
/** One frenzied slash: full spin of red crescents around him + hit circle. */
function frenzySlash(world, p, b, F, n) {
  const hs = hitCircle(world, p, p.x, p.y, b.r, b.slashDmg, { knockback: b.knockback, kind: 'phys', isUlt: true, color: F.main });
  const a = (p.aimAngle || 0) + n * 2.2;
  slashFx(world, p.x, chestY(p), a, b.r, 200 * DEG, F.main, F.core, { flip: n % 2 === 1, dur: 0.24, width: 0.4, edge: F.alt, solid: 'rgba(60,8,4,0.45)' });
  slashFx(world, p.x, chestY(p), a + Math.PI, b.r * 0.92, 170 * DEG, F.alt, F.core, { flip: n % 2 === 1, dur: 0.22, width: 0.3, sparks: false });
  world.fx.ring(p.x, p.y, 20, b.r, F.main, 0.22, 5);
  if (hs.length) {
    world.hitstop(0.02); world.shake(4, 0.1);
    for (const t of hs) impactFx(world, t.x, t.y - (t.height || 80) * 0.5, F.main, 0.9);
  }
  sfx(world, 'slash', p.x, { pitch: 0.75 + Math.random() * 0.15, vol: 0.6 });
}

// ================================================================== abilities
export const ABILITIES_V7 = {
  guanyu_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const j = p._gySide = p._gySide ? 0 : 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.98, arc, F.main, F.core,
      { flip: j === 1, dur: 0.26, width: 0.34, edge: F.alt, solid: 'rgba(6,46,24,0.42)' });
    const ex = p.x + Math.cos(a + (j ? -1 : 1) * arc * 0.5) * range * 0.9, ey = chestY(p) + Math.sin(a + (j ? -1 : 1) * arc * 0.5) * range * 0.6;
    world.particles.burst('spark', ex, ey, 4, { colors: [F.main, F.alt, '#ffffff'], speed: 0.8 });
    if (hs.length) {
      world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(4, hs.length));
      for (const t of hs) impactFx(world, t.x, t.y - t.height * 0.45, F.main, 0.8);
    }
    sfx(world, 'slash', p.x, { pitch: 0.8 + Math.random() * 0.1, vol: 0.6 });
  } },
  guanyu_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle;
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.2);
    slashFx(world, p.x, chestY(p), a, 170, 150 * DEG, F.main, F.core, { dur: 0.3, width: 0.42, edge: F.alt, solid: 'rgba(6,46,24,0.45)' });
    dragonRush(world, p, a, b, F);
    world.shake(5, 0.16);
    sfx(world, 'slash', p.x, { pitch: 0.7, vol: 0.8 }); sfx(world, 'boss_roar', p.x, { pitch: 1.9, vol: 0.35 }); sfx(world, 'holy', p.x, { pitch: 1.2, vol: 0.4 });
    const v = p.hero.voice;
    if (v && v.wave && Math.random() < 0.3) p.say(v.wave, 1.4);
  } },
  guanyu_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 3; p.poseT = 0.4;
    const v = p.hero.voice;
    if (v && v.dragon) p.say(v.dragon, 1.8, true);
    dragonDescent(world, p, aim.x, aim.y, b, F);
    world.shake(4, 0.2);
  } },
  zhangfei_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const j = p._zfSide = p._zfSide ? 0 : 1;
    const fury = p.rage && p.rage.t > 0;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    thrustFx(world, p, a, range, F);
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, F.main, F.core,
      { flip: j === 1, dur: 0.2, width: 0.26, edge: F.alt, solid: fury ? 'rgba(60,8,4,0.4)' : null, sparks: false });
    if (hs.length) {
      world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(4, hs.length));
      for (const t of hs) impactFx(world, t.x, t.y - t.height * 0.45, F.main, 0.8);
    }
    sfx(world, 'slash', p.x, { pitch: 0.9 + Math.random() * 0.1, vol: 0.6 });
  } },
  zhangfei_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.3);
    slashFx(world, p.x, chestY(p), aim.angle, 150, 60 * DEG, F.main, F.core, { dur: 0.22, width: 0.3, edge: F.alt, sparks: false });
    serpentStrike(world, p, aim.angle, b, F);
    world.shake(5, 0.18);
    sfx(world, 'slash', p.x, { pitch: 0.85, vol: 0.7 }); sfx(world, 'boss_roar', p.x, { pitch: 2.2, vol: 0.35 }); sfx(world, 'fire', p.x, { pitch: 1.4, vol: 0.4 });
    const v = p.hero.voice;
    if (v && v.roar && Math.random() < 0.45) p.say(v.roar, 1.5);
  } },
  zhangfei_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    p.casting = Math.max(p.casting || 0, b.drink);
    p.poseF = 2; p.poseT = b.drink;
    const v = p.hero.voice;
    if (v && v.drink) p.say(v.drink, 1.8, true);
    drinkFx(world, p, b.drink, F);
    sfx(world, 'heal', p.x, { pitch: 0.7, vol: 0.5 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.drink + b.dur, data: { on: false, tick: 0, n: 0 }, update(e, w, dt) {
      const d = e.data, R = p.rage;
      if (gone(p) || !R) { if (R && d.on) R.t = 0; e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (!d.on) {
        if (e.t < b.drink) return;
        d.on = true;
        heal(w, p, p.maxHp * b.heal, p);
        R.t = b.dur; R.dur = b.dur; R.aspd = b.aspd; R.dmg = b.dmg; R.steal = TN('zhangfei', 'ult', 'lifesteal'); R.scale = b.scale || 1; R.tint = 0.22;
        buff(w, p, 'speed', b.speed, b.dur);
        w.fx.flashScreen('#ff3a1a', 0.3, 0.2);
        w.fx.ring(p.x, p.y, 20, 300, F.main, 0.5, 14);
        w.fx.ring(p.x, p.y, 10, 190, F.alt, 0.4, 6);
        w.fx.light(p.x, p.y - 50, 460, F.main, 0.6, 1);
        w.particles.burst('smoke', p.x, p.y - p.height * 0.8, 10, { r: 30 });
        w.particles.burst('ember', p.x, p.y - 50, 18, { r: 40, speed: 1.8 });
        w.particles.burst('heal', p.x, p.y - p.height * 0.6, 8, { r: 24 });
        w.shake(9, 0.35);
        sfx(w, 'boss_roar', p.x, { pitch: 1.1, vol: 0.6, duck: 0.75 }); sfx(w, 'fire', p.x, { pitch: 0.6, vol: 0.6 });
        floatLabel(w, p, 'FURY', '#ff5a3a');
        furyAura(w, p, b.dur, F);
        d.tick = TN('zhangfei', 'ult', 'firstSlashT');
        return;
      }
      if (!(R.t > 0)) { e.t = e.life; return; }
      d.tick -= dt;
      if (d.tick <= 0 && !(p.stunned)) { d.tick += b.tick; frenzySlash(w, p, b, F, d.n++); }
    }, end() {
      if (p.rage && p.rage.t <= 0) p.rage.tint = 0;
    } });
  } },
};
