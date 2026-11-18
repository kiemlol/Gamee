// Math helpers + seedable RNG. Pure, Node-safe.

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (a === b ? 0 : (v - a) / (b - a));
export const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
export const dist2 = (x1, y1, x2, y2) => { const dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; };
export const angleTo = (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1);
/** Smallest signed difference b - a in (-PI, PI]. */
export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}
export function norm(x, y) {
  const l = Math.hypot(x, y);
  return l > 1e-9 ? { x: x / l, y: y / l } : { x: 0, y: 0 };
}
export function rotate(x, y, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: x * c - y * s, y: x * s + y * c };
}
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInCubic = (t) => { t = clamp(t, 0, 1); return t * t * t; };
export const easeInOutQuad = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
export function easeOutBack(t) {
  t = clamp(t, 0, 1);
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
export function easeOutElastic(t) {
  t = clamp(t, 0, 1);
  if (t === 0 || t === 1) return t;
  return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
}
export const easeOutQuad = (t) => { t = clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); };
export const easeInQuad = (t) => { t = clamp(t, 0, 1); return t * t; };
/** Move cur toward target by at most maxDelta. */
export function approach(cur, target, maxDelta) {
  if (cur < target) return Math.min(cur + maxDelta, target);
  return Math.max(cur - maxDelta, target);
}
/** Frame-rate independent exponential smoothing factor. */
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
/** Deterministic hash noise in [0,1) for integers / floats. */
export function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
/** Smooth 1D value noise in [0,1]. */
export function noise1(x) {
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash1(i), hash1(i + 1), u);
}
/** Roman numerals for card levels. */
export function roman(n) {
  const t = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  return t[n] || String(n);
}
/** mm:ss */
export function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

/** Seedable RNG (mulberry32). Gameplay code must use this instead of Math.random(). */
function makeRng(seed) {
  let s = seed >>> 0;
  const r = {
    seed(n) { s = (n >>> 0) || 1; r._seed = s; return r; },
    get state() { return s; },
    set state(v) { s = v >>> 0; },
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(a, b) { return a + (b - a) * r.next(); },
    int(a, b) { return a + Math.floor(r.next() * (b - a + 1)); },
    pick(arr) { return arr && arr.length ? arr[Math.floor(r.next() * arr.length)] : undefined; },
    chance(p) { return r.next() < p; },
    sign() { return r.next() < 0.5 ? -1 : 1; },
    angle() { return r.next() * TAU; },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(r.next() * (i + 1));
        const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      return arr;
    },
    /** weighted({a: 3, b: 1}) or weighted([{item, weight}]) -> item/key */
    weighted(obj) {
      let entries;
      if (Array.isArray(obj)) entries = obj.map((e) => [e.item, e.weight]);
      else entries = Object.entries(obj);
      let total = 0;
      for (const [, w] of entries) total += Math.max(0, w);
      if (total <= 0) return entries.length ? entries[0][0] : undefined;
      let x = r.next() * total;
      for (const [k, w] of entries) { x -= Math.max(0, w); if (x < 0) return k; }
      return entries[entries.length - 1][0];
    },
    /** Independent child generator (e.g. per room) */
    fork(salt = 0) { return makeRng((r.next() * 4294967296) ^ salt); },
  };
  r._seed = s;
  return r;
}
export const rng = makeRng((Date.now() ^ 0x9e3779b9) >>> 0);
export const createRng = makeRng;
