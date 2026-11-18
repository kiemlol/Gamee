// Environment helpers. Safe to import in Node (tools/sim.mjs): nothing here touches
// browser globals at import time except feature checks.

/** True when running with a DOM (real browser or the headless harness' fake DOM). */
export const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
/** True when running under tools/headless.mjs (sim / shot). */
export const isHeadless = !!globalThis.__HEADLESS__;

/** Seconds (high resolution) since some origin. */
export function now() {
  if (typeof performance !== 'undefined' && performance.now) return performance.now() / 1000;
  return Date.now() / 1000;
}

const mem = new Map();
function ls() {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
}

/** JSON localStorage wrapper (in-memory fallback). Never throws. */
export const storage = {
  get(key, fallback = null) {
    try {
      const s = ls();
      const raw = s ? s.getItem(key) : mem.get(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try {
      const raw = JSON.stringify(value);
      const s = ls();
      if (s) s.setItem(key, raw); else mem.set(key, raw);
    } catch (e) { /* quota / private mode: ignore */ }
  },
  remove(key) {
    try { const s = ls(); if (s) s.removeItem(key); else mem.delete(key); } catch (e) { /* ignore */ }
  },
};

/** Create an offscreen canvas (browser: <canvas>; headless: harness canvas). */
export function createCanvas(w, h) {
  w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
  if (globalThis.__createCanvas) return globalThis.__createCanvas(w, h);
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}

/** Load an image element from a URL/path (browser Image, or the headless harness loader). */
export function loadImageEl(src) {
  if (globalThis.__loadImage) return globalThis.__loadImage(src);
  return new Promise((resolve, reject) => {
    try {
      const img = new Image();
      img.decoding = 'async';
      // decoded off the main thread NOW, not on its first draw mid-fight (2026-11-07 phone stutter)
      img.onload = () => { if (img.decode) img.decode().then(() => resolve(img), () => resolve(img)); else resolve(img); };
      img.onerror = () => reject(new Error('image failed: ' + src));
      img.src = src;
    } catch (e) { reject(e); }
  });
}

/** URL query params as a plain object ({} in Node unless the harness provides location). */
export function urlParams() {
  const out = {};
  try {
    if (typeof location === 'undefined' || !location.search) return out;
    const p = new URLSearchParams(location.search);
    for (const [k, v] of p) out[k] = v;
  } catch (e) { /* ignore */ }
  return out;
}
