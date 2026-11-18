// FX drawing helpers: cached sprites (telegraph discs/strips, portal core, flares), crescent paths, color logic.
// Every sprite is built lazily once per color (never per frame) and works with the headless stub canvas.
import { createCanvas } from '../core/env.js';
import { parseColor } from '../core/render.js';

export const TAU = Math.PI * 2;
const cache = new Map();

/** Cached offscreen canvas built once by draw(g, w, h). Returns null only when no canvas backend exists. */
export function cached(key, w, h, draw) {
  let c = cache.get(key);
  if (c === undefined) {
    if (cache.size > 360) cache.clear();
    c = createCanvas(w, h) || null;
    if (c) { try { draw(c.getContext('2d'), w, h); } catch (e) { /* stub canvas */ } }
    cache.set(key, c);
  }
  return c;
}

const rgbaStr = (c, a) => { const [r, g, b] = parseColor(c); return `rgba(${r | 0},${g | 0},${b | 0},${a})`; };

/** Telegraph disc: faint center -> stronger toward the rim (drawn scaled to the telegraph radius). */
export function teleDisc(color) {
  return cached('tdisc|' + color, 256, 256, (g) => {
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, rgbaStr(color, 0.10));
    grd.addColorStop(0.5, rgbaStr(color, 0.17));
    grd.addColorStop(0.8, rgbaStr(color, 0.34));
    grd.addColorStop(0.96, rgbaStr(color, 0.62));
    grd.addColorStop(1, rgbaStr(color, 0.0));
    g.fillStyle = grd; g.beginPath(); g.arc(128, 128, 128, 0, TAU); g.fill();
  });
}

/** Telegraph strip for line telegraphs: brighter long edges, faint middle (stretched along the line). */
export function teleStrip(color) {
  return cached('tstrip|' + color, 4, 64, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 64);
    grd.addColorStop(0, rgbaStr(color, 0.7));
    grd.addColorStop(0.12, rgbaStr(color, 0.36));
    grd.addColorStop(0.5, rgbaStr(color, 0.14));
    grd.addColorStop(0.88, rgbaStr(color, 0.36));
    grd.addColorStop(1, rgbaStr(color, 0.7));
    g.fillStyle = grd; g.fillRect(0, 0, 4, 64);
  });
}

/** Portal core: near-black void with an indigo rim. */
export function portalCore(color) {
  return cached('pcore|' + color, 128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(4,0,12,1)');
    grd.addColorStop(0.5, 'rgba(14,4,36,0.97)');
    grd.addColorStop(0.76, rgbaStr(color, 0.85));
    grd.addColorStop(0.88, 'rgba(235,220,255,0.75)');
    grd.addColorStop(1, rgbaStr(color, 0));
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  });
}

/** 4-point star flare with a soft halo (impacts, beam/lightning tips, crits). */
export function flareSprite(color) {
  return cached('flare|' + color, 128, 128, (g) => {
    const halo = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    halo.addColorStop(0, rgbaStr(color, 0.9));
    halo.addColorStop(0.25, rgbaStr(color, 0.35));
    halo.addColorStop(1, rgbaStr(color, 0));
    g.fillStyle = halo; g.fillRect(0, 0, 128, 128);
    const spike = (len, wid, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(64 - len, 64); g.quadraticCurveTo(64, 64 - wid, 64 + len, 64); g.quadraticCurveTo(64, 64 + wid, 64 - len, 64);
      g.moveTo(64, 64 - len); g.quadraticCurveTo(64 + wid, 64, 64, 64 + len); g.quadraticCurveTo(64 - wid, 64, 64, 64 - len);
      g.fill();
    };
    spike(62, 9, rgbaStr(color, 0.85));
    spike(46, 4, 'rgba(255,255,255,0.95)');
    const core = g.createRadialGradient(64, 64, 0, 64, 64, 14);
    core.addColorStop(0, 'rgba(255,255,255,1)'); core.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = core; g.fillRect(40, 40, 48, 48);
  });
}

/** Soft vertical light shaft (holy pillars, portal glow). */
export function shaftSprite(color) {
  return cached('shaft|' + color, 32, 128, (g) => {
    const v = g.createLinearGradient(0, 0, 0, 128);
    v.addColorStop(0, rgbaStr(color, 0)); v.addColorStop(0.55, rgbaStr(color, 0.55)); v.addColorStop(1, rgbaStr(color, 0.9));
    g.fillStyle = v; g.fillRect(0, 0, 32, 128);
    g.globalCompositeOperation = 'destination-in';
    const h = g.createLinearGradient(0, 0, 32, 0);
    h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = h; g.fillRect(0, 0, 32, 128);
  });
}

const edgeCache = new Map();
/** Edge color for a swipe: near-white / cream swipes get a warm gold edge, icy whites get cyan. */
export function edgeColor(c) {
  let e = edgeCache.get(c);
  if (e) return e;
  const [r, g, b] = parseColor(c);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const sat = mx ? (mx - mn) / mx : 0;
  e = (mn > 165 && sat < 0.36) ? (b > r + 10 ? '#4fc8ff' : '#ffa424') : c;
  edgeCache.set(c, e);
  return e;
}

/** Crescent thickness profile along the swipe (0 tail .. 1 head): pointed ends, fat toward the head. */
export function taper(v) {
  return Math.pow(Math.sin(Math.PI * v), 0.75) * (0.3 + 0.7 * v) * 1.43;
}

/** Closed crescent band path between angles a0 (tail) and a1 (head) around (0,0). */
export function crescentPath(ctx, a0, a1, R, outer, inner, N) {
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const v = i / N, a = a0 + (a1 - a0) * v, f = taper(v), r = R + outer * f;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  for (let i = N; i >= 0; i--) {
    const v = i / N, a = a0 + (a1 - a0) * v, f = taper(v), r = R - inner * f;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

/** Polyline through a flat [x0,y0,x1,y1,...] array (first n points). */
export function polyPath(ctx, pts, n) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 1; i < n; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
}

/** Comic burst outline (spiky star) as a flat array of unit radii per vertex. */
export function burstRadii(n = 18) {
  const r = new Float32Array(n * 2);
  for (let i = 0; i < n * 2; i++) r[i] = i % 2 === 0 ? 1 + (Math.random() - 0.3) * 0.22 : 0.74 + Math.random() * 0.06;
  return r;
}
export function burstPath(ctx, radii, rx, ry) {
  const n = radii.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * rx * radii[i], Math.sin(a) * ry * radii[i]);
  }
  ctx.closePath();
}
