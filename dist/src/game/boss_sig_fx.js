// The glowing looks of the boss signature moves (user 2026-11-02: "สกิลบอสทุกตัวทำดีๆสวยๆเรืองแสง", "อลังกว่านี้"), layered additive glow in the Mary / Emma / Rurik manner: a soft halo, the boss's colour, a white core, sparkles. Drawing only, no damage (game/boss_signatures.js does that).
import { spawnEffect } from './entity.js';
import { glow, rgba } from '../core/render.js';
import { runeDisc, sparkle, bloom } from './bosses_v4_fx.js';

const TAU = Math.PI * 2, WHITE = '#ffffff', SQ = 0.42;
const halo = (ctx, draw) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; draw(); ctx.restore(); };
const rise = (w, x, y, r, color, n = 1) => w.particles.emit('spark', x + (Math.random() - 0.5) * r * 1.6, y + (Math.random() - 0.5) * r * 0.7 - 10, { n, colors: [WHITE, color], speed: 0.5 });

/** A spinning rune circle that fills up until the hit. getPos() may move it (a chasing circle). */
export function glowZone(w, x, y, r, time, color, getPos) {
  let X = x, Y = y;
  return spawnEffect(w, { x, y, life: time + 0.05,
    update(e, w2) { if (getPos) { const p = getPos(e); if (p) { X = p[0]; Y = p[1]; e.x = X; e.y = Y; } } if (Math.random() < 0.55) rise(w2, X, Y, r, color); },
    ground(e, ctx, w2) {
      const T = (w2 && w2.time) || e.t, k = Math.min(1, e.t / time), last = k > 0.8 ? (k - 0.8) / 0.2 : 0;
      runeDisc(ctx, X, Y, r, T * 2.2, color, 0.65 + 0.35 * k, 14);
      halo(ctx, () => {
        const g = ctx.createRadialGradient(X, Y, 0, X, Y, Math.max(1, r * k));
        g.addColorStop(0, rgba(WHITE, 0.25 + 0.4 * last)); g.addColorStop(0.55, rgba(color, 0.32 + 0.2 * last)); g.addColorStop(1, rgba(color, 0.04));
        ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.translate(-X, -Y); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, r * k, 0, TAU); ctx.fill(); ctx.restore();
        ctx.strokeStyle = rgba(WHITE, 0.5 + 0.5 * last); ctx.lineWidth = 2 + 3 * last; ctx.beginPath(); ctx.ellipse(X, Y, r * k, r * k * SQ, 0, 0, TAU); ctx.stroke();
      });
    } });
}
/** The hit: a column of light from the sky, rings, sparkles, a small shake. */
export function pillar(w, x, y, r, color, power = 1) {
  const H = 620 * power, life = 0.55;
  bloom(w, x, y, r * 1.15, color, Math.round(12 * power));
  w.fx.ring(x, y, r * 0.3, r * 1.5, WHITE, 0.3, 5); w.fx.light(x, y - 80, r * 2.6, color, 0.5, 1.2);
  if (w.shake) w.shake(4 * power, 0.14);
  spawnEffect(w, { x, y, life, topLayer: true,
    top(e, ctx) {
      const u = e.t / life, a = (1 - u) * (1 - u), W = r * 0.55 * (1 + u * 0.5);
      halo(ctx, () => {
        const G = ctx.createLinearGradient(0, y - H, 0, y);
        G.addColorStop(0, rgba(color, 0)); G.addColorStop(0.55, rgba(color, 0.55 * a)); G.addColorStop(1, rgba(color, 0.95 * a));
        ctx.fillStyle = G; ctx.beginPath(); ctx.moveTo(x - W * 0.45, y - H); ctx.lineTo(x + W * 0.45, y - H); ctx.lineTo(x + W, y); ctx.lineTo(x - W, y); ctx.closePath(); ctx.fill();
        const C = ctx.createLinearGradient(0, y - H, 0, y);
        C.addColorStop(0, rgba(WHITE, 0)); C.addColorStop(1, rgba(WHITE, a));
        ctx.fillStyle = C; ctx.beginPath(); ctx.moveTo(x - W * 0.12, y - H); ctx.lineTo(x + W * 0.12, y - H); ctx.lineTo(x + W * 0.35, y); ctx.lineTo(x - W * 0.35, y); ctx.closePath(); ctx.fill();
      });
      glow(ctx, x, y - 20, r * 1.4, color, 0.8 * a);
      for (let i = 0; i < 6; i++) { const q = (i * 2.4) % 1, sy = y - (u + q * 0.7) * H * 0.7; sparkle(ctx, x + Math.sin(i * 7.3) * W, sy, 13 + i * 2, i % 2 ? WHITE : color, a); }
    } });
}
/** A glowing star falling from the sky onto (x, y) in `time` s. */
export function meteor(w, x, y, time, color) {
  const dx = 160, H = 760;
  spawnEffect(w, { x, y, life: time, topLayer: true,
    top(e, ctx) {
      const k = Math.min(1, e.t / time), q = k * k, X = x - dx * (1 - q), Y = y - H * (1 - q);
      halo(ctx, () => {
        const a = Math.atan2(H, dx), tl = 90 + 150 * q, tx = X - Math.cos(a) * tl, ty = Y - Math.sin(a) * tl;
        const G = ctx.createLinearGradient(tx, ty, X, Y); G.addColorStop(0, rgba(color, 0)); G.addColorStop(1, rgba(color, 0.9));
        ctx.strokeStyle = G; ctx.lineWidth = 20; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(X, Y); ctx.stroke();
        ctx.strokeStyle = rgba(WHITE, 0.85); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(X - Math.cos(a) * tl * 0.4, Y - Math.sin(a) * tl * 0.4); ctx.lineTo(X, Y); ctx.stroke();
      });
      glow(ctx, X, Y, 70, color, 0.95); glow(ctx, X, Y, 26, WHITE, 0.95); sparkle(ctx, X, Y, 24, WHITE, 0.9);
    } });
}
/** A thick glowing wave spreading from (x, y): R(t) = 30 + speed * t. */
export function glowWave(w, x, y, speed, life, width, color) {
  spawnEffect(w, { x, y, life,
    ground(e, ctx, w2) {
      const R = 30 + speed * e.t, a = Math.min(1, (life - e.t) / 0.4), T = (w2 && w2.time) || e.t;
      const band = (lw, c, al) => { ctx.strokeStyle = rgba(c, al * a); ctx.lineWidth = lw * SQ * 1.6; ctx.beginPath(); ctx.ellipse(x, y, R, R * SQ, 0, 0, TAU); ctx.stroke(); };
      ctx.save(); band(width * 1.1, color, 0.62); ctx.restore();   // a solid colour band first, so the wave keeps the boss's colour on a bright field
      halo(ctx, () => { band(width * 1.7, color, 0.14); band(width * 0.22, WHITE, 0.8); });
      for (let i = 0; i < 18; i++) { const q = (i / 18) * TAU + T * 0.8; sparkle(ctx, x + Math.cos(q) * R, y + Math.sin(q) * R * SQ - 8, 11 + (i % 3) * 5, i % 2 ? WHITE : color, a); }
    } });
}
/** A beam: first a thin charging line, then the bright burst. */
export function beamCharge(w, x0, y0, xe, ye, width, time, color) {
  spawnEffect(w, { x: (x0 + xe) / 2, y: (y0 + ye) / 2, life: time,
    ground(e, ctx) { const k = e.t / time; halo(ctx, () => { ctx.strokeStyle = rgba(color, 0.2 + 0.5 * k); ctx.lineWidth = width * (0.15 + 0.5 * k * k); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xe, ye); ctx.stroke(); ctx.strokeStyle = rgba(WHITE, 0.25 + 0.6 * k); ctx.lineWidth = 2 + 2 * k; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(xe, ye); ctx.stroke(); }); } });
}
export function beamFire(w, x0, y0, xe, ye, width, color) {
  const life = 0.5, n = Math.max(4, Math.round(Math.hypot(xe - x0, ye - y0) / 170));
  for (let i = 0; i <= n; i++) w.particles.burst('spark', x0 + (xe - x0) * i / n, y0 + (ye - y0) * i / n - 14, 3, { colors: [WHITE, color], speed: 1.5 });
  w.fx.light((x0 + xe) / 2, (y0 + ye) / 2, 520, color, 0.35, 0.9);
  spawnEffect(w, { x: (x0 + xe) / 2, y: (y0 + ye) / 2, life, topLayer: true,
    top(e, ctx, w2) {
      const a = (1 - e.t / life), T = (w2 && w2.time) || e.t, wob = 1 + 0.12 * Math.sin(T * 40);
      const stroke = (lw, c, al) => { ctx.strokeStyle = rgba(c, al * a); ctx.lineWidth = lw * wob * (0.6 + 0.4 * a); ctx.beginPath(); ctx.moveTo(x0, y0 - 18); ctx.lineTo(xe, ye - 18); ctx.stroke(); };
      ctx.save(); ctx.lineCap = 'round'; stroke(width * 1.15, color, 0.72); ctx.restore();   // a solid colour layer first: on a bright field pure additive light washes out to white
      halo(ctx, () => { ctx.lineCap = 'round'; stroke(width * 1.7, color, 0.22); stroke(width * 0.3, WHITE, 0.9); });
      for (let i = 0; i <= n; i++) sparkle(ctx, x0 + (xe - x0) * ((i + T * 2) % n) / n, y0 + (ye - y0) * ((i + T * 2) % n) / n - 18, 16, WHITE, a);
    } });
}
/** A swirling vortex that drags everyone in: spiral arms + sparks flying to the centre. */
export function vortex(w, x, y, r, time, color) {
  spawnEffect(w, { x, y, life: time, topLayer: false,
    update(e, w2) { for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, d = r * (0.6 + Math.random() * 0.9); w2.particles.emit('spark', x + Math.cos(a) * d, y + Math.sin(a) * d * SQ - 20, { n: 1, colors: [WHITE, color], speed: 0.25 }); } },
    ground(e, ctx, w2) {
      const T = (w2 && w2.time) || e.t, k = Math.min(1, e.t / 0.3);
      runeDisc(ctx, x, y, r, T * 3.5, color, k, 16);
      halo(ctx, () => {
        ctx.lineCap = 'round';
        for (let a = 0; a < 5; a++) {
          const base = a * TAU / 5 + T * 4;
          ctx.strokeStyle = rgba(color, 0.65 * k); ctx.lineWidth = 11; ctx.beginPath();
          for (let i = 0; i <= 26; i++) { const q = i / 26, an = base + q * 3.6, R = r * 1.25 * (1 - q); const px = x + Math.cos(an) * R, py = y + Math.sin(an) * R * SQ; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
          ctx.stroke(); ctx.strokeStyle = rgba(WHITE, 0.7 * k); ctx.lineWidth = 3; ctx.stroke();
        }
      });
      glow(ctx, x, y - 26, r * 0.7 * (0.7 + 0.5 * Math.min(1, e.t / time)), color, 0.75); glow(ctx, x, y - 26, r * 0.25, WHITE, 0.9);
    } });
}
/** The dash: a bright streak along the path + a burst where the boss stops. */
export function rushStreak(w, e, time, color) {
  const pts = [];
  spawnEffect(w, { x: e.x, y: e.y, life: time + 0.45, topLayer: true,
    update(ef, w2) { if (ef.t < time && !e._killed) { pts.push([e.x, e.y - e.drawH * 0.45]); if (pts.length > 26) pts.shift(); if (Math.random() < 0.8) w2.particles.emit('spark', e.x, e.y - e.drawH * 0.4, { n: 2, colors: [WHITE, color], speed: 0.9 }); } else if (pts.length > 1 && ef.t >= time + 0.2) pts.shift(); },
    top(ef, ctx) {
      if (pts.length < 2) return;
      const a = Math.min(1, (time + 0.45 - ef.t) / 0.3), wd = e.r * 1.5;
      halo(ctx, () => {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const [lw, c, al] of [[wd * 2, color, 0.28], [wd, color, 0.8], [wd * 0.3, WHITE, 1]]) { ctx.strokeStyle = rgba(c, al * a); ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); }
      });
    } });
}
/** The boss gathers power: a big rune under it, rays, a growing glow + the screen tints at the end. */
export function castAura(w, e, windup, color) {
  spawnEffect(w, { x: e.x, y: e.y, life: windup + 0.2,
    update(ef, w2) { ef.x = e.x; ef.y = e.y; if (Math.random() < 0.9) rise(w2, e.x, e.y, e.r * 2.4, color, 2); },
    ground(ef, ctx, w2) { const T = (w2 && w2.time) || ef.t, k = Math.min(1, ef.t / windup); runeDisc(ctx, e.x, e.y, e.r * (2.4 + k), T * 3, color, k, 16); runeDisc(ctx, e.x, e.y, e.r * (1.4 + k * 0.6), -T * 4, WHITE, k * 0.6, 8); },
    top(ef, ctx, w2) {
      const T = (w2 && w2.time) || ef.t, k = Math.min(1, ef.t / windup), cy = e.y - e.drawH * 0.5, L = e.drawH * (0.8 + k);
      glow(ctx, e.x, cy, L, color, 0.3 + 0.45 * k);
      halo(ctx, () => { for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + T * 0.9, wd = 0.07; ctx.fillStyle = rgba(i % 2 ? color : WHITE, 0.2 * k); ctx.beginPath(); ctx.moveTo(e.x, cy); ctx.lineTo(e.x + Math.cos(a - wd) * L, cy + Math.sin(a - wd) * L); ctx.lineTo(e.x + Math.cos(a + wd) * L, cy + Math.sin(a + wd) * L); ctx.closePath(); ctx.fill(); } });
    } });
}
