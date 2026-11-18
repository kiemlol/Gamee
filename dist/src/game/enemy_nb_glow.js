// Shared looks for the miniboss moves (user 2026-11-08, after seeing the in-game stills: "เรืองแสงสวยๆ", "แผ่นดินแตก", "สะเก็ดพลัง", "ออร่า", "ละออง", "เหมือนน้ำมากขึ้น").
// Drawing only: no damage in this file. Always a see-through solid colour first and a thin additive core on top (pure additive washes out on bright floors); curved shapes only, no plain triangles or plates.
import { spawnEffect } from './entity.js';
import { rgba } from '../core/render.js';
import { sparkle, bloom } from './bosses_v4_fx.js';

const TAU = Math.PI * 2, WHITE = '#ffffff', clamp01 = (v) => Math.max(0, Math.min(1, v));
const R01 = () => Math.random();
function softDot(ctx, x, y, R, c, A) { const G = ctx.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, rgba(c, A)); G.addColorStop(1, rgba(c, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); }
/** A shape pointed at both ends with curved sides, from (0, 0) along -y. */
function rayShape(ctx, L, W) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-W, -L * 0.45, 0, -L); ctx.quadraticCurveTo(W, -L * 0.45, 0, 0); ctx.fill(); }
/** The same along +x, centred. */
function lens(ctx, L, W) { ctx.beginPath(); ctx.moveTo(-L, 0); ctx.quadraticCurveTo(0, -W, L, 0); ctx.quadraticCurveTo(0, W, -L, 0); ctx.fill(); }
function flake(ctx, x, y, R, c, A) {
  ctx.strokeStyle = rgba(c, A); ctx.lineWidth = Math.max(1.4, R * 0.14); ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI + 0.26, cx = Math.cos(a) * R, sy = Math.sin(a) * R; ctx.beginPath(); ctx.moveTo(x - cx, y - sy); ctx.lineTo(x + cx, y + sy); ctx.stroke(); }
  ctx.fillStyle = rgba(WHITE, A); ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, R * 0.2), 0, TAU); ctx.fill();
}

/** Power rising around a boss for `time` s: a pool of light under it, tongues of light going up, sparkles. */
export function auraOn(w, e, time, [dark, mid, light], o = {}) {
  const P = o.power || 1, wisps = [];
  for (let i = 0; i < 18; i++) wisps.push([R01() * TAU, 0.45 + R01() * 0.8, R01(), 0.7 + R01() * 0.8]);
  spawnEffect(w, { x: e.x, y: e.y, life: time, topLayer: true,
    update(ef, w2) { ef.x = e.x; ef.y = e.y; if (e._killed) { ef.life = 0; return; } if (R01() < 0.6) w2.particles.emit('spark', e.x + (R01() - 0.5) * e.r * 3, e.y - R01() * e.drawH, { n: 1, colors: [WHITE, light, mid], speed: 0.6 }); },
    ground(ef, ctx) {
      const fade = Math.min(1, (time - ef.t) / 0.35, ef.t / 0.18), R = e.r * 2.7 * P * (1 + Math.sin(ef.t * 8) * 0.05);
      ctx.save(); ctx.globalAlpha = clamp01(fade); ctx.translate(e.x, e.y); ctx.scale(1, 0.5);
      const G = ctx.createRadialGradient(0, 0, R * 0.15, 0, 0, R); G.addColorStop(0, rgba(dark, 0.55)); G.addColorStop(0.7, rgba(mid, 0.42)); G.addColorStop(1, rgba(mid, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.lineCap = 'round'; ctx.strokeStyle = rgba(mid, 0.8); ctx.lineWidth = 7;
      for (let i = 0; i < 3; i++) { const a = ef.t * 3.2 + (i / 3) * TAU; ctx.beginPath(); ctx.arc(0, 0, R * 0.74, a, a + 1.25); ctx.stroke(); }
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(light, 0.9); ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) { const a = ef.t * 3.2 + (i / 3) * TAU; ctx.beginPath(); ctx.arc(0, 0, R * 0.74, a, a + 1.25); ctx.stroke(); }
      ctx.restore();
    },
    top(ef, ctx) {
      const fade = clamp01(Math.min((time - ef.t) / 0.35, ef.t / 0.18)), H = e.drawH * 1.15, cy = e.y - e.drawH * 0.5;
      ctx.save(); ctx.lineCap = 'round';
      ctx.globalCompositeOperation = 'lighter'; softDot(ctx, e.x, cy, e.drawH * 0.78 * P, mid, 0.3 * fade);
      ctx.globalCompositeOperation = 'source-over';
      const curve = (x, y, wob, wd, c) => { ctx.strokeStyle = c; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + wob, y - 30, x - wob * 0.5, y - 62); ctx.stroke(); };
      for (const [a, K, ph, sp] of wisps) { const u = (ef.t * sp * 0.9 + ph) % 1, x = e.x + Math.cos(a + u * 2) * e.r * K * 1.15, y = e.y - u * H, al = fade * Math.sin(u * Math.PI); curve(x, y, Math.sin(u * 9 + ph * 9) * 16, 13 * (1 - u) + 3, rgba(mid, 0.62 * al)); }
      ctx.globalCompositeOperation = 'lighter';
      wisps.forEach(([a, K, ph, sp], i) => { const u = (ef.t * sp * 0.9 + ph) % 1, x = e.x + Math.cos(a + u * 2) * e.r * K * 1.15, y = e.y - u * H, al = fade * Math.sin(u * Math.PI); curve(x, y, Math.sin(u * 9 + ph * 9) * 16, 3.4, rgba(light, 0.95 * al)); if (i % 3 === 0) sparkle(ctx, x, y - 66, 13, i % 2 ? WHITE : light, al); });
      ctx.restore();
    } });
}
/** Glowing specks drifting up over an area. follow = a thing to stay on. ice: little snow crystals. */
export function motes(w, x, y, r, time, cols, o = {}) {
  const n = o.n || 22, F = o.follow || null, H = o.H || 180, arr = [], S = o.sq || 0.56;
  for (let i = 0; i < n; i++) { const a = R01() * TAU, d = Math.sqrt(R01()); arr.push([Math.cos(a) * d * r, Math.sin(a) * d * r * S, R01(), 3 + R01() * 6, 0.45 + R01() * 0.7, Math.floor(R01() * cols.length)]); }
  spawnEffect(w, { x, y, life: time, topLayer: true,
    update(ef) { if (F) { ef.x = F.x; ef.y = F.y; if (F._killed) ef.life = 0; } },
    top(ef, ctx) {
      const X = F ? F.x : x, Y = F ? F.y : y, fade = clamp01(Math.min((time - ef.t) / 0.45, ef.t / 0.15));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [dx, dy, ph, z, sp, c] of arr) {
        const u = (ef.t * sp + ph) % 1, al = fade * Math.sin(u * Math.PI), px = X + dx + Math.sin(u * 6 + ph * 9) * 16, py = Y + dy - 18 - u * H;
        softDot(ctx, px, py, z * 3.2, cols[c], 0.62 * al);
        if (o.ice) flake(ctx, px, py, z * 1.9, cols[c], al); else sparkle(ctx, px, py, z * 2.6, c % 2 ? WHITE : cols[c], al);
      }
      ctx.restore();
    } });
}
/** Beams of light that burst up out of the ground, leaning out like a crown. */
export function lightBurst(w, x, y, r, [dark, mid, light], o = {}) {
  const n = o.rays || 9, H = o.H || r * 3.1, life = o.life || 0.62, rays = [];
  for (let i = 0; i < n; i++) rays.push([(n > 1 ? i / (n - 1) - 0.5 : 0) * (o.spread || 1.5) + (R01() - 0.5) * 0.16, H * (0.62 + R01() * 0.6), r * (0.15 + R01() * 0.1), R01() * 0.1]);
  bloom(w, x, y - 30, r * 0.9, mid, 10);
  w.fx.ring(x, y, r * 0.25, r * 1.35, light, 0.34, 8); w.fx.ring(x, y, r * 0.12, r * 0.9, WHITE, 0.24, 4);
  if (w.fx.light) w.fx.light(x, y - 80, r * 2.6, mid, 0.5, 1.1);
  spawnEffect(w, { x, y, life, topLayer: true,
    ground(ef, ctx) { const u = ef.t / life, al = 1 - u; ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); const R = r * (0.7 + 0.6 * u), G = ctx.createRadialGradient(0, 0, 0, 0, 0, R); G.addColorStop(0, rgba(light, 0.85 * al)); G.addColorStop(0.45, rgba(mid, 0.62 * al)); G.addColorStop(1, rgba(dark, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.restore(); },
    top(ef, ctx) {
      const u = ef.t / life, fade = Math.pow(1 - u, 1.4);
      ctx.save(); ctx.translate(x, y);
      for (const [lean, L, W, d] of rays) {
        const k = clamp01((ef.t - d) / 0.14) * (2 - clamp01((ef.t - d) / 0.14)), LL = L * k, thin = 1 - u * 0.55;
        if (LL <= 1) continue;
        ctx.save(); ctx.rotate(lean);
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(dark, 0.42 * fade); rayShape(ctx, LL, W * 1.7 * thin); ctx.fillStyle = rgba(mid, 0.78 * fade); rayShape(ctx, LL * 0.97, W * thin);
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(light, 0.95 * fade); rayShape(ctx, LL * 0.92, W * 0.52 * thin); ctx.fillStyle = rgba(WHITE, fade); rayShape(ctx, LL * 0.84, W * 0.2 * thin);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter'; softDot(ctx, 0, -24, r * 0.75, light, 0.8 * fade);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI - Math.PI, q = r * (0.4 + u * 0.9); sparkle(ctx, Math.cos(a) * q, -40 + Math.sin(a) * q * 1.4 - u * 90, 15 + (i % 3) * 5, i % 2 ? WHITE : light, fade); }
      ctx.restore();
    } });
}
/** Splinters of pure power thrown out of a point; they fly, fall and fade. */
export function shards(w, x, y, n, [dark, mid, light], o = {}) {
  const life = o.life || 0.85, B = o.R || 20, sp0 = o.speed || 520, arr = [];
  for (let i = 0; i < n; i++) { const a = R01() * TAU, sp = sp0 * (0.5 + R01() * 0.75); arr.push([Math.cos(a) * sp, Math.sin(a) * sp * 0.5, 260 + R01() * 560, B * (0.65 + R01() * 0.8), R01() * TAU]); }
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const t = ef.t, fade = clamp01((life - t) / 0.3);
    ctx.save();
    for (const [vx, vy, vz, R, ph] of arr) {
      const z = Math.max(0, vz * t - 620 * t * t), px = x + vx * t, py = y + vy * t - z - 18, ang = ph + t * 9;
      ctx.save(); ctx.translate(px, py);
      ctx.globalCompositeOperation = 'lighter'; softDot(ctx, 0, 0, R * 1.8, mid, 0.55 * fade);
      ctx.rotate(ang); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(dark, 0.72 * fade); lens(ctx, R, R * 0.62); ctx.fillStyle = rgba(mid, 0.9 * fade); lens(ctx, R * 0.82, R * 0.42);
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(light, fade); lens(ctx, R * 0.62, R * 0.2);
      ctx.restore();
    }
    ctx.restore();
  } });
}
/** One crack in the earth that runs out, flares and cools. sq = how flat the floor is (1 for a line drawn in world space). */
export function glowCrack(w, x0, y0, a, len, W, life, grow, [dark, mid, light], sq = 0.62) {
  const jag = (X, Y, A, L, n, amp) => { const p = [], sd = R01() * 9; for (let i = 0; i <= n; i++) { const d = (i / n) * L, q = i && i < n ? Math.sin(sd + i * 2.1) * amp : 0; p.push([X + Math.cos(A) * d - Math.sin(A) * q, Y + (Math.sin(A) * d + Math.cos(A) * q) * sq]); } return p; };
  const n = 9, main = jag(x0, y0, a, len, n, 20), fork = jag(main[4][0], main[4][1], a + (R01() < 0.5 ? -0.6 : 0.6), len * 0.3, 4, 10);
  const stroke = (ctx, pts, m, S, flare) => {
    const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= m; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'source-over';
    path(); ctx.strokeStyle = rgba(mid, 0.2 + 0.28 * flare); ctx.lineWidth = S * 1.3; ctx.stroke();
    path(); ctx.strokeStyle = rgba(dark, 0.88); ctx.lineWidth = S * 0.3; ctx.stroke();
    path(); ctx.strokeStyle = mid; ctx.lineWidth = S * 0.17; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; path(); ctx.strokeStyle = rgba(light, 0.95); ctx.lineWidth = S * 0.08 + 1; ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  };
  spawnEffect(w, { x: x0, y: y0, life,
    update(ef, w2) { if (R01() < 0.22 * (1 - ef.t / life)) { const p = main[Math.floor(R01() * (n + 1))]; w2.particles.burst('spark', p[0], p[1] - 6, 1, { colors: [WHITE, light, mid], speed: 0.9 }); } },
    ground(ef, ctx) {
      const u = clamp01(ef.t / grow), cool = clamp01((life - ef.t) / (life * 0.45)), flare = Math.max(0, 1 - Math.abs(ef.t - grow) / 0.4);
      ctx.save(); ctx.globalAlpha = cool; stroke(ctx, main, Math.max(1, Math.round(u * n)), W, flare); if (u > 0.45) stroke(ctx, fork, Math.max(1, Math.round(clamp01((u - 0.45) / 0.4) * 4)), W * 0.55, flare); ctx.restore();
    } });
}
export function crackStar(w, x, y, r, n, cols, life = 1.6) { const a0 = R01() * TAU; for (let i = 0; i < n; i++) glowCrack(w, x, y, a0 + (i / n) * TAU + (R01() - 0.5) * 0.3, r * (0.8 + R01() * 0.6), 34, life, 0.14, cols); }

/** A water hit: rings spreading on the floor, a crown of water thrown up, drops falling back. */
export function waterCrown(w, x, y, r, [deep, mid, foam], o = {}) {
  const n = o.n || 16, life = o.life || 0.78, arcs = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (R01() - 0.5) * 0.2; arcs.push([a, r * (0.95 + R01() * 0.85), 0.75 + R01() * 0.5, 7 + R01() * 9]); }
  bloom(w, x, y - 30, r * 0.8, mid, 9); w.fx.ring(x, y, r * 0.2, r * 1.3, foam, 0.34, 7);
  spawnEffect(w, { x, y, life,
    ground(ef, ctx) {
      const u = ef.t / life; ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); ctx.lineCap = 'round';
      const G = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.2); G.addColorStop(0, rgba(foam, 0.5 * (1 - u))); G.addColorStop(0.6, rgba(mid, 0.5 * (1 - u))); G.addColorStop(1, rgba(deep, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, TAU); ctx.fill();
      for (let i = 0; i < 3; i++) { const q = clamp01(u * 1.5 - i * 0.18), R = r * (0.3 + q * 1.15), al = (1 - q) * 0.9; if (al <= 0) continue; ctx.strokeStyle = rgba(deep, 0.65 * al); ctx.lineWidth = 15 * (1 - q) + 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(foam, al); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore();
    },
    top(ef, ctx) {
      const u = ef.t / life, up = Math.sin(clamp01(u * 1.15) * Math.PI), fade = clamp01((1 - u) / 0.35);
      ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
      for (const [a, h, out, S] of arcs) {
        const bx = Math.cos(a) * r * 0.5, by = Math.sin(a) * r * 0.28, tx = bx + Math.cos(a) * r * 0.75 * out, tipY = by - h * up, cx = bx + Math.cos(a) * r * 0.08, cy = by - h * up * 0.9;
        const arc = (wd, c) => { ctx.strokeStyle = c; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(cx, cy, tx, tipY); ctx.stroke(); };
        ctx.globalCompositeOperation = 'source-over'; arc(S * 1.9, rgba(deep, 0.42 * fade)); arc(S, rgba(mid, 0.78 * fade));
        ctx.globalCompositeOperation = 'lighter'; arc(S * 0.34, rgba(foam, 0.95 * fade));
        softDot(ctx, tx, tipY, S * 2.2, foam, 0.85 * fade);
        for (let d = 1; d <= 2; d++) { const f = u * u * 300 * d * 0.5; ctx.fillStyle = rgba(foam, 0.9 * fade); ctx.beginPath(); ctx.ellipse(tx + Math.cos(a) * 12 * d, tipY + f, S * 0.32, S * 0.48, 0, 0, TAU); ctx.fill(); }
      }
      ctx.restore();
    } });
}
/** A beam along a line, pointed and curved. wave > 0 makes its edges ripple like running water and throws drops off it. */
export function flowBeam(w, x0, y0, a, L, W, [c0, c1, c2], o = {}) {
  const life = o.life || 0.26, lift = o.lift == null ? 70 : o.lift, wave = o.wave || 0, sd = R01() * 9;
  spawnEffect(w, { x: x0, y: y0, life, topLayer: true, top(ef, ctx) {
    const u = clamp01(ef.t / life), g = Math.min(1, u * 5), al = 1 - u * u, T = ef.t * 34 + sd;
    ctx.save(); ctx.translate(x0, y0 - lift); ctx.rotate(a);
    const body = (th, c, ph) => { ctx.fillStyle = c; ctx.beginPath(); const N = 18; for (let i = 0; i <= N; i++) { const s = i / N, q = Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.96 + 0.04)), 0.65), off = th * q * (1 + wave * Math.sin(s * 15 + T + ph)); if (i) ctx.lineTo(s * L * g, -off); else ctx.moveTo(0, -off); } for (let i = N; i >= 0; i--) { const s = i / N, q = Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.96 + 0.04)), 0.65), off = th * q * (1 + wave * Math.sin(s * 12 - T + ph + 2)); ctx.lineTo(s * L * g, off); } ctx.closePath(); ctx.fill(); };
    ctx.globalCompositeOperation = 'source-over'; body(W * 0.72, rgba(c0, 0.42 * al), 0); body(W * 0.5, rgba(c1, 0.82 * al), 1);
    ctx.globalCompositeOperation = 'lighter'; body(W * 0.26, rgba(c2, al), 2); body(W * 0.09, rgba(WHITE, al), 3);
    softDot(ctx, L * g, 0, W * 1.1, c2, 0.75 * al);
    if (wave) for (let i = 0; i < 9; i++) { const s = (i + 1) / 10, sd2 = i % 2 ? 1 : -1; ctx.fillStyle = rgba(c2, 0.9 * al); ctx.beginPath(); ctx.ellipse(s * L * g, sd2 * (W * 0.65 + u * 60 + (i % 3) * 8), 5 - (i % 2), 3, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
  } });
}
/** A wide beam with light running down it and sparkles along it. */
export function gloryBeam(w, x0, y0, x1, y1, W, pal, o = {}) {
  const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), life = o.life || 0.5, lift = o.lift == null ? 44 : o.lift, [c0, c1, c2] = pal;
  flowBeam(w, x0, y0, a, L, W * 1.3, pal, { life: life * 0.9, lift, wave: 0.07 });
  for (let i = 1; i <= 5; i++) { const u = i / 5; w.particles.burst('spark', x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - lift, 2, { colors: [WHITE, c2, c1], speed: 1.3 }); }
  spawnEffect(w, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, life, topLayer: true, top(ef, ctx) {
    const u = ef.t / life, al = 1 - u; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) { const s = (i / 7 + u * 1.6) % 1, X = x0 + (x1 - x0) * s, Y = y0 + (y1 - y0) * s - lift; softDot(ctx, X, Y, W * 0.85, c1, 0.5 * al); sparkle(ctx, X + Math.sin(i * 3.3) * W * 0.4, Y + Math.cos(i * 2.1) * W * 0.4, 16 + (i % 3) * 7, i % 2 ? WHITE : c2, al); }
    softDot(ctx, x1, y1 - lift, W * 2.2, c2, 0.75 * al); sparkle(ctx, x1, y1 - lift, W * 1.4, WHITE, al);
    softDot(ctx, x0, y0 - lift, W * 1.8, c0, 0.6 * al);
    ctx.restore();
  } });
}
/** A crescent cut in the air. */
export function prismCut(w, x, y, a, L, W, c, o = {}) {
  const life = o.life || 0.36, lift = o.lift == null ? 44 : o.lift;
  spawnEffect(w, { x, y, life, topLayer: true, top(ef, ctx) {
    const u = clamp01(ef.t / life), g = Math.min(1, u * 4.5), al = 1 - u * u, H = L * 0.5 * g;
    ctx.save(); ctx.translate(x, y - lift); ctx.rotate(a);
    const moon = (bow, inner, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-H, 0); ctx.quadraticCurveTo(0, -bow, H, 0); ctx.quadraticCurveTo(0, -inner, -H, 0); ctx.fill(); };
    ctx.globalCompositeOperation = 'lighter'; softDot(ctx, 0, -W * 0.6, L * 0.55 * g, c, 0.42 * al);
    ctx.globalCompositeOperation = 'source-over'; moon(W * 2.1, W * 0.5, rgba(c, 0.5 * al)); moon(W * 1.75, W * 0.8, rgba(c, 0.92 * al));
    ctx.globalCompositeOperation = 'lighter'; moon(W * 1.55, W * 1.05, rgba(WHITE, 0.9 * al));
    sparkle(ctx, -H, 0, 22, WHITE, al); sparkle(ctx, H, 0, 22, WHITE, al); sparkle(ctx, 0, -W * 1.5, 18, c, al);
    ctx.restore();
  } });
}
/** Where a slash will cut: a thin glowing leaf shape that fills up, drawn on the ground. */
export function glowLane(w, x0, y0, a, L, W, time, [dark, mid, light]) {
  spawnEffect(w, { x: x0, y: y0, life: time, ground(ef, ctx) {
    const u = clamp01(ef.t / time), H = L / 2;
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); ctx.translate(H, 0);
    ctx.fillStyle = rgba(dark, 0.3 + 0.16 * u); lens(ctx, H, W * 0.8); ctx.fillStyle = rgba(mid, 0.25 + 0.42 * u); lens(ctx, H * (0.2 + 0.8 * u), W * 0.5);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(light, 0.35 + 0.6 * u); lens(ctx, H * (0.2 + 0.8 * u), W * 0.12);
    ctx.restore();
  } });
}
