// See-through glowing bamboo that shoots up along a line (user 2026-11-04: "ไม้ไผ่แทงๆเหลี่ยมๆ ให้เปลี่ยนเป็นไม้ไผ่สวยๆเรืองแสงทำใสๆ"). Replaces the triangle spikes of the panda boss's Bamboo Spikes; the panda pet's skill uses it too.
// Art: assets/img/fx/pd_bamboo_0..2 (assets/src/panda_boss/cut_bamboo.py). Look only: the hit is done by the caller.
import { spawnEffect } from './entity.js';
import { drawSprite, rgba } from '../core/render.js';

const TAU = Math.PI * 2, GREEN = '#7cf06a', LIGHT = '#eaffb8';
/** One cluster: shoots out of the ground, shines, fades. */
export function bambooShoot(w, x, y, H, delay = 0) {
  const life = 0.95 + delay, i = Math.floor(Math.random() * 3), flip = Math.random() < 0.5 ? -1 : 1, sd = Math.random() * 9;
  spawnEffect(w, { x, y, life, sortBias: 0, topLayer: true, top(e, ctx) {
    const t = e.t - delay; if (t < 0) return;
    const u = t / (life - delay), rise = u < 0.14 ? (u / 0.14) * (2 - u / 0.14) : 1, fade = u > 0.66 ? (1 - u) / 0.34 : 1, shine = 0.3 + 0.2 * Math.sin(t * 13 + sd), h = H * rise;
    ctx.save(); ctx.translate(x, y);
    const G = ctx.createRadialGradient(0, -h * 0.42, 2, 0, -h * 0.42, H * 0.72); G.addColorStop(0, rgba(GREEN, 0.5 * fade)); G.addColorStop(1, rgba(GREEN, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, -h * 0.42, H * 0.72, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(LIGHT, 0.55 * fade); ctx.beginPath(); ctx.ellipse(0, 0, H * 0.3, H * 0.08, 0, 0, TAU); ctx.fill();
    ctx.scale(flip, rise); ctx.globalAlpha = fade;
    drawSprite(ctx, 'fx/pd_bamboo_' + i, 0, 6, { ax: 0.5, ay: 1, h: H, raw: true });
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade * (u < 0.2 ? 0.8 : shine);
    drawSprite(ctx, 'fx/pd_bamboo_' + i, 0, 6, { ax: 0.5, ay: 1, h: H, raw: true });
    ctx.restore();
  } });
}
/** A row of clusters along a line, from the near end to the far end, with a glowing path under them. */
export function bambooLine(w, x, y, a, len, wd) {
  const n = Math.max(3, Math.round(len / 92)), ca = Math.cos(a), sa = Math.sin(a), H = 118 * Math.max(0.9, wd / 90), life = 1.2;
  spawnEffect(w, { x: x + ca * len / 2, y: y + sa * len / 2, life, ground(e, ctx) {
    const f = Math.min(1, e.t * 8, (life - e.t) * 3), reach = len * Math.min(1, e.t / 0.26);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(GREEN, 0.42 * f); ctx.lineWidth = wd * 0.55; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(reach, 0); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(LIGHT, 0.5 * f); ctx.lineWidth = wd * 0.14; ctx.stroke(); ctx.restore();
  } });
  for (let i = 0; i < n; i++) {
    const d = ((i + 0.6) / n) * len, off = (i % 2 ? 1 : -1) * wd * 0.16;
    bambooShoot(w, x + ca * d - sa * off, y + sa * d + ca * off, H * (0.85 + ((i * 13) % 7) / 20), (d / len) * 0.24);
  }
}
