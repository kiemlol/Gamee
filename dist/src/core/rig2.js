// Rig v2 — Spine-like cut-out skeleton runtime (bones / slots / attachments / draw order, clips with bezier + stepped
// curves as DELTAS from the setup pose, two-bone analytic IK, look-at, spring bones, face system, events).
// Research brief: docs/RIG_RESEARCH.md. Data: src/data/rigs/<id>.json (loaded by assets.load -> assets.rigs[id]).
// Editor: posestudio.html. Auto-rig + auto-pose generators: src/core/rig2_auto.js.
//
//   prepareRig(json)            -> rig (indexes resolved; cached on the json object)
//   createState(rig, opts)      -> st (per-actor pose state: locals, world matrices, slots, face, springs, trail)
//   poseFrame(st, layers, dt)   one call per frame: setup -> clip layers (crossfade mix) -> IK -> look-at -> springs
//                               -> limits -> world. layers = [{clip (name|object), t, w}], first layer w = 1.
//   drawRig2(ctx, st, x, y, o)  feet (root) at x, y; o {h (sprite height), flip, alpha, sx, sy, rot, flash, tint,
//                               tintAlpha, zoom, smearTint, debug}  ~20 drawImage
//   clipTime / fireEvents / sampleCurve helpers; rigFor2(setId) -> rig | null (all part art loaded)
//
// Conventions: rig space = part image px (all parts share one scale), origin = ground point under the hips, +y down,
// facing right. Rotations in DEGREES, + = clockwise. A bone's local +x axis points along the bone (child joint at
// (len, 0)). World matrix = parent * T(x, y) * R(rot) * S(sx, sy). The skeleton itself is never mirrored: `flip`
// mirrors at draw time (root scaleX = -1).
import { assets } from './assets.js';
import { mipFor, drawSil, getPixelScale } from './render.js';

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

// ------------------------------------------------------------------ curves
/** Named curve presets (cubic bezier [cx1, cy1, cx2, cy2] like CSS) + 'linear' / 'stepped'. */
export const CURVES = {
  linear: 'linear', stepped: 'stepped',
  ease: [0.25, 0.1, 0.25, 1], easeIn: [0.42, 0, 1, 1], easeOut: [0, 0, 0.58, 1], easeInOut: [0.42, 0, 0.58, 1],
  snap: [0.7, 0, 0.9, 0.5], whip: [0.1, 0.9, 0.2, 1], backOut: [0.3, 1.4, 0.6, 1], anticip: [0.5, -0.4, 0.7, 1],
};
function bezierY(c, x) {
  // solve x(s) = x for s (Newton + bisection fallback), return y(s)
  const [x1, y1, x2, y2] = c;
  const bx = (s) => 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s;
  const by = (s) => 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s;
  let s = x;
  for (let i = 0; i < 6; i++) {
    const dx = 3 * (1 - s) * (1 - s) * x1 + 6 * (1 - s) * s * (x2 - x1) + 3 * s * s * (1 - x2);
    const e = bx(s) - x;
    if (Math.abs(e) < 1e-4) return by(s);
    if (Math.abs(dx) < 1e-6) break;
    s = clamp(s - e / dx, 0, 1);
  }
  let lo = 0, hi = 1; s = x;
  for (let i = 0; i < 20; i++) { const e = bx(s) - x; if (Math.abs(e) < 1e-4) break; if (e > 0) hi = s; else lo = s; s = (lo + hi) / 2; }
  return by(s);
}
/** Curve value 0..1 for segment progress k. c = 'linear' | 'stepped' | preset name | [cx1, cy1, cx2, cy2]. */
export function sampleCurve(c, k) {
  if (c == null || c === 'linear') return k;
  if (c === 'stepped') return k < 1 ? 0 : 1;
  if (typeof c === 'string') c = CURVES[c] || 'linear';
  if (!Array.isArray(c)) return k;
  return bezierY(c, k);
}
/** Value of a scalar timeline [{t, v, c}] at time t (keys sorted; c = curve of the segment AFTER the key). */
export function evalKeys(keys, t, def = 0) {
  const n = keys.length;
  if (!n) return def;
  if (t <= keys[0].t) return keys[0].v;
  if (t >= keys[n - 1].t) return keys[n - 1].v;
  let i = 0;
  while (i < n - 2 && t >= keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], du = b.t - a.t;
  const k = du > 0 ? sampleCurve(a.c, (t - a.t) / du) : 1;
  return a.v + (b.v - a.v) * k;
}
/** Stepped lookup for attachment / expression / draw-order keys: the last key with key.t <= t. */
function stepKey(keys, t) {
  let r = null;
  for (const k of keys) { if (k.t <= t + 1e-6) r = k; else break; }
  return r;
}

// ------------------------------------------------------------------ affine [a b c d e f]
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
export const mat = {
  mul, T: (x, y) => [1, 0, 0, 1, x, y],
  R: (deg) => { const r = deg * D2R, c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; },
  S: (x, y) => [x, 0, 0, y, 0, 0],
  apply: (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]],
  inv: (m) => { const det = m[0] * m[3] - m[1] * m[2] || 1e-9; return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det]; },
};

// ------------------------------------------------------------------ rig preparation
/** Resolve names -> indexes (cached on the json object; call again after editing with force = true). */
export function prepareRig(json, force = false) {
  if (json._prep && !force) return json._prep;
  const bones = json.bones.map((b, i) => Object.assign({ x: 0, y: 0, rot: 0, sx: 1, sy: 1, len: 0 }, b, { i }));
  const bi = {}; bones.forEach((b) => { bi[b.name] = b.i; });
  for (const b of bones) b.p = b.parent != null && bi[b.parent] != null ? bi[b.parent] : -1;
  const slots = json.slots.map((s, i) => Object.assign({}, s, { i, b: bi[s.bone] != null ? bi[s.bone] : 0 }));
  const si = {}; slots.forEach((s) => { si[s.name] = s.i; });
  const atts = {};
  for (const sname in json.attachments || {}) {
    atts[sname] = {};
    for (const an in json.attachments[sname]) {
      const a = json.attachments[sname][an];
      atts[sname][an] = Object.assign({}, a, { m: attMatrix(a) });
    }
  }
  const ik = (json.ik || []).map((c) => ({ name: c.name, a: bi[c.bones[0]], b: bi[c.bones[1]], t: bi[c.target], bend: c.bend || 1, mix: c.mix == null ? 1 : c.mix, soft: c.soft || 0 }))
    .filter((c) => c.a != null && c.b != null && c.t != null);
  const springs = (json.springs || []).map((s) => Object.assign({ stiff: 120, damp: 10, inertia: 0.6, rotInertia: 0.5, gravity: 0, limit: 25 }, s, { i: bi[s.bone] }))
    .filter((s) => s.i != null).sort((a, b) => a.i - b.i);
  const R = { json, id: json.name, bones, bi, slots, si, atts, ik, springs, clips: json.anims || {}, refH: json.refH || 900,
    face: json.face || {}, look: json.look || null, trail: json.trail || null };
  json._prep = R;
  return R;
}
function attMatrix(a) {
  const piv = a.pivot || [0, 0];
  return mul(mul(mat.R(a.rot || 0), mat.S(a.sx == null ? 1 : a.sx, a.sy == null ? 1 : a.sy)), mat.T(-piv[0], -piv[1]));
}
/** Image ids used by a rig (for load checks). */
export function rigImages(json) {
  const out = new Set();
  for (const s in json.attachments || {}) for (const a in json.attachments[s]) if (json.attachments[s][a].img) out.add(json.attachments[s][a].img);
  return [...out];
}
/** Prepared v2 rig for a set id (e.g. 'bram_royalguard') when its JSON is loaded and all part art is present. */
export function rigFor2(setId) {
  const json = assets.rigs && assets.rigs[setId];
  if (!json) return null;
  if (json._ok === undefined) json._ok = rigImages(json).every((id) => assets.images.has(id));
  return json._ok ? prepareRig(json) : null;
}

/** Rig JSON -> text (drops runtime caches `_*`; short arrays / objects stay on one line). */
const NL = String.fromCharCode(10);
export function serializeRig(json) {
  const clean = JSON.parse(JSON.stringify(json, (k, v) => (k && k[0] === '_' ? undefined : v)));
  const fmt = (v, ind) => {
    const flat = JSON.stringify(v);
    if (flat.length + ind.length <= 118 || v === null || typeof v !== 'object') return flat;
    const ni = ind + ' ';
    if (Array.isArray(v)) return '[' + NL + v.map((x) => ni + fmt(x, ni)).join(',' + NL) + NL + ind + ']';
    return '{' + NL + Object.keys(v).map((k) => ni + JSON.stringify(k) + ': ' + fmt(v[k], ni)).join(',' + NL) + NL + ind + '}';
  };
  return fmt(clean, '') + NL;
}

// ------------------------------------------------------------------ state
/** Per-actor state. opts {springs (bool, default true), seed} */
export function createState(rig, opts = {}) {
  const n = rig.bones.length;
  const st = {
    rig, n, lx: new Float64Array(n), ly: new Float64Array(n), lr: new Float64Array(n), lsx: new Float64Array(n), lsy: new Float64Array(n),
    dx: new Float64Array(n), dy: new Float64Array(n), dr: new Float64Array(n), dsx: new Float64Array(n), dsy: new Float64Array(n),
    W: new Array(n), slotAtt: rig.slots.map((s) => s.att || null), order: rig.slots.map((s, i) => i),
    ikMix: rig.ik.map((c) => c.mix), springsOn: opts.springs !== false,
    spr: rig.springs.map(() => ({ off: 0, w: 0, px: null, py: 0, vx: 0, vy: 0, pr: null })),
    face: { expr: (rig.face.default || 'neutral'), eyes: null, mouth: null, blinkT: 0, next: 2 + ((opts.seed || 0) % 7) * 0.5, phase: -1, dbl: false, keyed: false },
    look: null, lookW: 0, events: [], trail: [], smear: 0, seed: (opts.seed || 1) >>> 0, time: 0,
  };
  for (let i = 0; i < n; i++) st.W[i] = [1, 0, 0, 1, 0, 0];
  resetToSetup(st);
  updateWorld(st);
  return st;
}
const rnd = (st) => { st.seed = (Math.imul(st.seed ^ (st.seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return (st.seed >>> 8) / 16777216; };

/** Setup pose into the locals; clears deltas. */
export function resetToSetup(st) {
  const B = st.rig.bones;
  for (let i = 0; i < st.n; i++) {
    st.dx[i] = st.dy[i] = st.dr[i] = 0; st.dsx[i] = st.dsy[i] = 1;
  }
  for (let i = 0; i < st.rig.slots.length; i++) st.slotAtt[i] = st.rig.slots[i].att || null;
  for (let i = 0; i < st.order.length; i++) st.order[i] = i;
  for (let i = 0; i < st.ikMix.length; i++) st.ikMix[i] = st.rig.ik[i].mix;
  st.faceExpr = null; st.slotKeyed = null;
  locals(st);
  return B;
}
function locals(st) {
  const B = st.rig.bones;
  for (let i = 0; i < st.n; i++) {
    const b = B[i];
    st.lx[i] = b.x + st.dx[i]; st.ly[i] = b.y + st.dy[i]; st.lr[i] = b.rot + st.dr[i];
    st.lsx[i] = b.sx * st.dsx[i]; st.lsy[i] = b.sy * st.dsy[i];
  }
}
/** World matrices from the locals (parent-before-child order). */
export function updateWorld(st) {
  const B = st.rig.bones;
  for (let i = 0; i < st.n; i++) {
    const r = st.lr[i] * D2R, c = Math.cos(r), s = Math.sin(r), sx = st.lsx[i], sy = st.lsy[i];
    const l = [c * sx, s * sx, -s * sy, c * sy, st.lx[i], st.ly[i]];
    const p = B[i].p;
    st.W[i] = p < 0 ? l : mul(st.W[p], l);
  }
}
/** World rotation (deg) of a bone's +x axis. */
export const worldRot = (st, i) => (i < 0 ? 0 : Math.atan2(st.W[i][1], st.W[i][0]) * R2D);
/** World position of a bone-local point. */
export const boneToWorld = (st, i, x = 0, y = 0) => mat.apply(st.W[i], x, y);

// ------------------------------------------------------------------ clips
/** Resolve a clip by name or object. */
export const getClip = (rig, c) => (typeof c === 'string' ? rig.clips[c] : c) || null;
/** Apply one clip layer: deltas move toward the clip's (unkeyed = 0) by weight w. */
export function applyClip(st, clip, t, w = 1) {
  if (!clip || w <= 0) return;
  const rig = st.rig, bk = clip.bones || {};
  for (let i = 0; i < st.n; i++) {
    const tl = bk[rig.bones[i].name];
    let vr = 0, vx = 0, vy = 0, vsx = 1, vsy = 1;
    if (tl) {
      if (tl.rot) vr = evalKeys(tl.rot, t);
      if (tl.x) vx = evalKeys(tl.x, t);
      if (tl.y) vy = evalKeys(tl.y, t);
      if (tl.sx) vsx = evalKeys(tl.sx, t, 1);
      if (tl.sy) vsy = evalKeys(tl.sy, t, 1);
    }
    if (w >= 1) { st.dr[i] = vr; st.dx[i] = vx; st.dy[i] = vy; st.dsx[i] = vsx; st.dsy[i] = vsy; continue; }
    st.dr[i] += wrap180(vr - st.dr[i]) * w; st.dx[i] += (vx - st.dx[i]) * w; st.dy[i] += (vy - st.dy[i]) * w;
    st.dsx[i] += (vsx - st.dsx[i]) * w; st.dsy[i] += (vsy - st.dsy[i]) * w;
  }
  // IK mix keys
  for (let j = 0; j < rig.ik.length; j++) {
    const k = clip.ik && clip.ik[rig.ik[j].name];
    const v = k ? evalKeys(k, t, rig.ik[j].mix) : rig.ik[j].mix;
    st.ikMix[j] += (v - st.ikMix[j]) * Math.min(1, w);
  }
  if (w >= 0.5) {
    // attachments (stepped), face expression, draw order
    st.slotKeyed = null;
    if (clip.slots) {
      for (const sn in clip.slots) {
        const si = rig.si[sn]; if (si == null) continue;
        const k = stepKey(clip.slots[sn], t);
        if (k) { st.slotAtt[si] = k.att; (st.slotKeyed || (st.slotKeyed = {}))[sn] = true; }
      }
    }
    st.faceExpr = null;
    if (clip.face) { const k = stepKey(clip.face, t); if (k) st.faceExpr = k.expr; }
    for (let i = 0; i < st.order.length; i++) st.order[i] = i;
    if (clip.drawOrder) { const k = stepKey(clip.drawOrder, t); if (k && k.offsets) applyOrderOffsets(st, k.offsets); }
    st.smear = 0;
    if (clip.smear) for (const s of clip.smear) if (t >= s[0] && t <= s[1]) st.smear = 1;
  }
}
function applyOrderOffsets(st, offsets) {
  const rig = st.rig, arr = st.order.slice();
  for (const sn in offsets) {
    const si = rig.si[sn]; if (si == null) continue;
    const from = arr.indexOf(si); arr.splice(from, 1);
    arr.splice(clamp(from + offsets[sn], 0, arr.length), 0, si);
  }
  for (let i = 0; i < arr.length; i++) st.order[i] = arr[i];
}
/** Additive layer (deltas added on top, e.g. hit shake): bones {name: {rot, x, y}} values (not keys). */
export function addDeltas(st, d, w = 1) {
  for (const n in d) {
    const i = st.rig.bi[n]; if (i == null) continue;
    const v = d[n];
    if (v.rot) st.dr[i] += v.rot * w; if (v.x) st.dx[i] += v.x * w; if (v.y) st.dy[i] += v.y * w;
  }
}
/** Events crossed while going from t0 to t1 (handles loop wrap when t1 < t0). */
export function fireEvents(clip, t0, t1) {
  const out = [];
  if (!clip || !clip.events) return out;
  for (const e of clip.events) {
    if (t1 >= t0 ? e.t > t0 && e.t <= t1 : e.t > t0 || e.t <= t1) out.push(e.name);
  }
  return out;
}
/** Time of the first event with this name (or null). */
export const eventTime = (clip, name) => { const e = clip && clip.events && clip.events.find((x) => x.name === name); return e ? e.t : null; };
/** Map gameplay progress u (strike at u = W) to clip time so the clip's 'hit' event lands exactly at W. */
export function clipTimeForProgress(clip, u, W) {
  const len = clip.len || 1, th = eventTime(clip, 'hit');
  if (th == null || !W) return u * len;
  return u < W ? (u / W) * th : th + ((u - W) / (1 - W)) * (len - th);
}

// ------------------------------------------------------------------ IK / look-at / springs / limits
function solveIK(st) {
  const rig = st.rig;
  let any = false;
  for (let j = 0; j < rig.ik.length; j++) {
    const c = rig.ik[j], mix = st.ikMix[j];
    if (mix <= 0.001) continue;
    any = true;
    const Wa = st.W[c.a], Wb = st.W[c.b], Wt = st.W[c.t];
    const Ax = Wa[4], Ay = Wa[5], Bx = Wb[4], By = Wb[5], Tx = Wt[4], Ty = Wt[5];
    const l1 = Math.hypot(Bx - Ax, By - Ay), l2 = rig.bones[c.b].len * Math.hypot(Wb[0], Wb[1]);
    if (l1 < 1e-3 || l2 < 1e-3) continue;
    const bA = rig.bones[c.b];
    const off1 = Math.atan2(bA.y + st.dy[c.b], bA.x + st.dx[c.b]);   // child origin direction in the parent's frame
    let d = Math.hypot(Tx - Ax, Ty - Ay);
    const maxD = (l1 + l2) * 0.9995, minD = Math.abs(l1 - l2) + 0.01;
    if (c.soft > 0 && d > maxD - c.soft) { const s = c.soft, x = d - (maxD - s); d = maxD - s + s * (1 - Math.exp(-x / s)); }
    d = clamp(d, minD, maxD);
    const base = Math.atan2(Ty - Ay, Tx - Ax);
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const t1 = base - c.bend * Math.acos(cosA);
    const Px = Ax + l1 * Math.cos(t1), Py = Ay + l1 * Math.sin(t1);
    const t2 = Math.atan2(Ty - Py, Tx - Px);
    const pa = rig.bones[c.a].p, prw = worldRot(st, pa);
    const ra = (t1 - off1) * R2D - prw, rb = t2 * R2D - (t1 - off1) * R2D;
    st.lr[c.a] += wrap180(ra - st.lr[c.a]) * mix;
    st.lr[c.b] += wrap180(rb - st.lr[c.b]) * mix;
  }
  if (any) updateWorld(st);
}
function solveLook(st) {
  const L = st.rig.look;
  if (!L || !st.look || st.lookW <= 0) return;
  const hi = st.rig.bi[L.bone]; if (hi == null) return;
  const H = st.W[hi], hx = H[4], hy = H[5] - (L.eyeY || 0);
  const dx = st.look.x - hx, dy = st.look.y - hy;
  if (Math.abs(dx) + Math.abs(dy) < 1) return;
  // pitch: angle above / below horizontal, toward the facing side (+x); behind the head -> limited
  let pitch = Math.atan2(dy, Math.max(Math.abs(dx), 1)) * R2D;
  const behind = dx < 0 ? clamp(-dx / 200, 0, 1) : 0;
  pitch = clamp(pitch, -(L.max || 25) / (L.headK || 0.6), (L.max || 25) / (L.headK || 0.6));
  const headD = clamp(pitch * (L.headK || 0.6), -(L.max || 25), L.max || 25) * st.lookW;
  st.lr[hi] += headD;
  const fi = st.rig.bi[L.eyes];
  if (fi != null) {
    // eyes take the rest: shift the face bone in head space (head +x = up, +y = forward for an upright head)
    const rest = (pitch - headD / Math.max(0.01, st.lookW)) * st.lookW, shift = L.eyeShift || 10;
    st.ly[fi] += shift * (1 - behind * 2) * 0.6 * st.lookW;
    st.lx[fi] += -clamp(rest / 25, -1, 1) * shift;
  }
  updateWorld(st);
}
function stepSprings(st, dt) {
  const rig = st.rig;
  if (!rig.springs.length) return;
  if (!st.springsOn || dt <= 0) { for (let k = 0; k < rig.springs.length; k++) { const s = st.spr[k]; s.off = 0; s.w = 0; s.px = null; } return; }
  dt = Math.min(dt, 1 / 20);
  for (let k = 0; k < rig.springs.length; k++) {
    const S = rig.springs[k], s = st.spr[k], i = S.i, Wm = st.W[i];
    const px = Wm[4], py = Wm[5], pr = worldRot(st, rig.bones[i].p);
    if (s.px == null) { s.px = px; s.py = py; s.vx = 0; s.vy = 0; s.pr = pr; s.off = 0; s.w = 0; }
    const vx = (px - s.px) / dt, vy = (py - s.py) / dt;
    const ax = clamp((vx - s.vx) / dt, -60000, 60000), ay = clamp((vy - s.vy) / dt, -60000, 60000);
    s.px = px; s.py = py; s.vx = vx; s.vy = vy;
    const dpr = wrap180(pr - s.pr); s.pr = pr;
    s.off -= dpr * D2R * S.rotInertia;                               // the parent turned: the tip lags behind
    const len = Math.max(20, rig.bones[i].len || 60), a = Math.atan2(Wm[1], Wm[0]);
    const dirx = Math.cos(a + s.off), diry = Math.sin(a + s.off);
    const tq = S.inertia * (dirx * -ay - diry * -ax) / len + (S.gravity ? S.gravity * dirx / len : 0) + (S.wind ? S.wind * Math.sin(st.time * 2.3 + k) / len : 0);
    const n = 2, h = dt / n;
    for (let j = 0; j < n; j++) {
      s.w += (-S.stiff * s.off - S.damp * s.w + tq) * h;
      s.off += s.w * h;
    }
    const lim = S.limit * D2R;
    if (s.off > lim) { s.off = lim; s.w *= -0.3; } else if (s.off < -lim) { s.off = -lim; s.w *= -0.3; }
    st.lr[i] += s.off * R2D;
    // update this bone (+ descendants) world matrices
    for (let b = i; b < st.n; b++) {
      if (b !== i && !isDesc(rig, b, i)) continue;
      const r = st.lr[b] * D2R, c = Math.cos(r), sn = Math.sin(r);
      st.W[b] = mul(st.W[rig.bones[b].p], [c * st.lsx[b], sn * st.lsx[b], -sn * st.lsy[b], c * st.lsy[b], st.lx[b], st.ly[b]]);
    }
  }
}
function isDesc(rig, b, anc) { let p = rig.bones[b].p; while (p >= 0) { if (p === anc) return true; p = rig.bones[p].p; } return false; }
function applyLimits(st) {
  let any = false;
  for (const b of st.rig.bones) if (b.limit) {
    const v = clamp(st.lr[b.i], b.limit[0], b.limit[1]);
    if (v !== st.lr[b.i]) { st.lr[b.i] = v; any = true; }
  }
  if (any) updateWorld(st);
}

// ------------------------------------------------------------------ face
/** Expression -> {eyes, mouth} (rig.face.expressions). */
export const expression = (rig, name) => (rig.face.expressions && rig.face.expressions[name]) || null;
const BLINK = [0.05, 0.07, 0.05];   // open -> half (50 ms) -> closed (70 ms) -> half (50 ms) -> open
function updateFace(st, dt) {
  const rig = st.rig, F = st.face, fx = rig.face;
  const eyesSlot = fx.eyesSlot || 'eyes', mouthSlot = fx.mouthSlot || 'mouth';
  const ei = rig.si[eyesSlot], mi = rig.si[mouthSlot];
  if (ei == null) return;
  const ex = expression(rig, st.faceExpr || F.expr) || {};
  const keyedEyes = st.slotKeyed && st.slotKeyed[eyesSlot], keyedMouth = st.slotKeyed && st.slotKeyed[mouthSlot];
  if (!keyedEyes && ex.eyes) st.slotAtt[ei] = ex.eyes;
  if (mi != null && !keyedMouth && ex.mouth) st.slotAtt[mi] = ex.mouth;
  if (F.eyes) st.slotAtt[ei] = F.eyes;          // manual override (studio)
  if (mi != null && F.mouth) st.slotAtt[mi] = F.mouth;
  // auto blink (Live2D style) - suppressed when the clip keys the eye slot or the eyes are already shut
  const B = fx.blink || { min: 2, max: 6 };
  const base = st.slotAtt[ei];
  const canBlink = B.on !== false && !keyedEyes && !F.eyes && (base === (B.from || 'open') || base === 'angry');
  if (dt > 0) {
    if (F.phase < 0) {
      F.blinkT += dt;
      if (F.blinkT >= F.next) { F.phase = 0; F.blinkT = 0; }
    } else {
      F.blinkT += dt;
      let acc = 0, ph = -1;
      for (let i = 0; i < 3; i++) { acc += BLINK[i]; if (F.blinkT < acc) { ph = i; break; } }
      if (ph < 0) {
        F.blinkT = 0;
        if (!F.dbl && rnd(st) < (B.double == null ? 0.15 : B.double)) { F.dbl = true; F.phase = -1; F.next = 0.12; }
        else { F.dbl = false; F.phase = -1; F.next = B.min + rnd(st) * (B.max - B.min); }
      } else F.phase = ph;
    }
  }
  if (canBlink && F.phase >= 0) st.slotAtt[ei] = F.phase === 1 ? (B.closed || 'closed') : (B.half || 'half');
}

// ------------------------------------------------------------------ frame
/**
 * Pose one frame. layers: [{clip, t, w}] (first = base, later ones crossfade over it with weight w);
 * extra: {add: additive deltas {bone: {rot, x, y}}, addW, look: {x, y} rig-space point | null, lookW}.
 */
export function poseFrame(st, layers, dt = 0, extra = {}) {
  st.time += dt;
  resetToSetup(st);
  for (const L of layers || []) applyClip(st, getClip(st.rig, L.clip), L.t || 0, L.w == null ? 1 : L.w);
  if (extra.add) addDeltas(st, extra.add, extra.addW == null ? 1 : extra.addW);
  if (extra.edit) extra.edit(st);   // studio: manual pose overrides (deltas) before IK
  locals(st);
  updateWorld(st);
  if (extra.ikOff) for (let j = 0; j < st.ikMix.length; j++) st.ikMix[j] = 0;
  solveIK(st);
  st.look = extra.look || null; st.lookW = extra.look ? (extra.lookW == null ? 1 : extra.lookW) : 0;
  solveLook(st);
  stepSprings(st, dt);
  applyLimits(st);
  updateFace(st, dt);
  // sword-tip trail (smear) in rig space
  const T = st.rig.trail;
  if (T && st.rig.si[T.slot] != null) {
    const si = st.rig.si[T.slot], att = st.rig.atts[T.slot] && st.rig.atts[T.slot][st.slotAtt[si]];
    if (att && st.smear > 0) {
      const m = mul(st.W[st.rig.slots[si].b], att.m);
      const pb = st.rig.bi[T.pivot || ''], piv = pb != null ? [st.W[pb][4], st.W[pb][5]] : [st.W[st.rig.slots[si].b][4], st.W[st.rig.slots[si].b][5]];
      st.trail.push({ tip: mat.apply(m, T.tip[0], T.tip[1]), mid: mat.apply(m, T.mid[0], T.mid[1]), piv });
      if (st.trail.length > (T.len || 6)) st.trail.shift();
    } else if (st.trail.length) st.trail.shift();
  }
  return st;
}

// ------------------------------------------------------------------ draw
/** Root matrix (rig space -> canvas) for feet at x, y. */
export function rootMatrix(st, x, y, o = {}) {
  const s = (o.h || 110) / st.rig.refH, dir = o.flip ? -1 : 1;
  return mul(mul(mat.T(x, y), mat.R((o.rot || 0) * R2D)), mat.S(dir * s * (o.sx || 1), s * (o.sy || 1)));
}
/** Draw the posed rig. Returns the number of drawImage calls. */
export function drawRig2(ctx, st, x, y, o = {}) {
  const alpha = o.alpha == null ? 1 : o.alpha;
  if (alpha <= 0) return 0;
  const rig = st.rig, root = rootMatrix(st, x, y, o), ps = getPixelScale() * (o.zoom || 1);
  const flash = o.flash || 0, tint = o.tint || null, ta = o.tintAlpha == null ? 0.35 : o.tintAlpha;
  const hide = o.hide || null;
  let calls = 0;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;
  const a0 = ctx.globalAlpha;
  for (let k = 0; k < st.order.length; k++) {
    const si = st.order[k], slot = rig.slots[si], an = st.slotAtt[si];
    if (rig.trail && slot.name === rig.trail.slot && st.trail.length > 1 && o.smear !== false) drawTrail(ctx, st, root, o.smearTint || '#fff3c0', a0);
    if (!an || (hide && hide[slot.name])) continue;
    const att = rig.atts[slot.name] && rig.atts[slot.name][an];
    if (!att || !att.img) continue;
    const img = assets.img(att.img);
    if (!img || !img.width) continue;
    const m = mul(mul(root, st.W[slot.b]), att.m);
    const src = mipFor(img, Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) * ps);
    ctx.save();
    ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
    if (slot.alpha != null && slot.alpha < 1) ctx.globalAlpha = a0 * slot.alpha;
    ctx.drawImage(src, 0, 0, img.width, img.height); calls++;
    if (tint) { ctx.globalAlpha = a0 * ta; drawSil(ctx, src, tint, 0, 0, img.width, img.height); calls++; }
    if (flash > 0) { ctx.globalAlpha = a0 * Math.min(1, flash); drawSil(ctx, src, '#ffffff', 0, 0, img.width, img.height); calls++; }
    if (o.highlight === slot.name) { ctx.globalAlpha = 0.35; drawSil(ctx, src, '#4fd0ff', 0, 0, img.width, img.height); }
    ctx.restore();
  }
  ctx.restore();
  if (o.debug) drawBones(ctx, st, root, o);
  return calls;
}
function drawTrail(ctx, st, root, col, a0) {
  // crescent swoosh: tip / mid points polar-interpolated around the swing pivot (shoulder) so a fast swing that is only
  // sampled 2-3 times still reads as an arc; tapered from the newest sample (full blade width) to the oldest (tip only)
  const T = st.trail, n = T.length, P = T[n - 1].piv;
  const pol = (p) => [Math.atan2(p[1] - P[1], p[0] - P[0]), Math.hypot(p[0] - P[0], p[1] - P[1])];
  const outer = [], inner = [];
  let prevA = null;
  for (let i = 0; i < n; i++) {
    const a = pol(T[i].tip), m = pol(T[i].mid);
    if (prevA != null) { while (a[0] - prevA > Math.PI) a[0] -= 2 * Math.PI; while (a[0] - prevA < -Math.PI) a[0] += 2 * Math.PI; }
    while (m[0] - a[0] > Math.PI) m[0] -= 2 * Math.PI; while (m[0] - a[0] < -Math.PI) m[0] += 2 * Math.PI;
    prevA = a[0];
    if (i) {
      const o0 = outer[outer.length - 1], i0 = inner[inner.length - 1];
      for (let k = 1; k <= 6; k++) { const f = k / 6; outer.push([o0[0] + (a[0] - o0[0]) * f, o0[1] + (a[1] - o0[1]) * f]); inner.push([i0[0] + (m[0] - i0[0]) * f, i0[1] + (m[1] - i0[1]) * f]); }
    } else { outer.push(a); inner.push(m); }
  }
  const N = outer.length, xy = (q) => [P[0] + Math.cos(q[0]) * q[1], P[1] + Math.sin(q[0]) * q[1]];
  ctx.save();
  ctx.transform(root[0], root[1], root[2], root[3], root[4], root[5]);
  ctx.beginPath();
  for (let i = 0; i < N; i++) { const p = xy(outer[i]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
  for (let i = N - 1; i >= 0; i--) { const k = Math.pow(i / Math.max(1, N - 1), 1.6), o = outer[i], q = inner[i]; const p = xy([o[0] + (q[0] - o[0]) * k, o[1] + (q[1] - o[1]) * k]); ctx.lineTo(p[0], p[1]); }
  ctx.closePath();
  ctx.globalAlpha = a0 * 0.6; ctx.fillStyle = col; ctx.fill();
  ctx.globalAlpha = a0 * 0.9; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  for (let i = Math.floor(N * 0.45); i < N; i++) { const p = xy(outer[i]); if (i > Math.floor(N * 0.45)) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
  ctx.stroke();
  ctx.restore();
}
/** Bone overlay (studio). o.sel = selected bone name. Returns screen joint positions {name: [x, y, tipX, tipY]}. */
export function drawBones(ctx, st, root, o = {}) {
  const rig = st.rig, out = {};
  ctx.save();
  ctx.lineCap = 'round';
  for (const b of rig.bones) {
    const W = mul(root, st.W[b.i]);
    const j = [W[4], W[5]], tip = mat.apply(W, b.len || 0, 0);
    out[b.name] = [j[0], j[1], tip[0], tip[1]];
    if (b.p >= 0 && !o.noLinks) {
      const P = mul(root, st.W[b.p]);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(P[4], P[5]); ctx.lineTo(j[0], j[1]); ctx.stroke();
    }
    const sel = o.sel === b.name, ikT = b.name.startsWith('ik') || b.name === 'lookTarget';
    if (ikT) {
      ctx.strokeStyle = sel ? '#ffd23f' : '#ff7ad9'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(j[0], j[1], 9, 0, Math.PI * 2); ctx.moveTo(j[0] - 13, j[1]); ctx.lineTo(j[0] + 13, j[1]); ctx.moveTo(j[0], j[1] - 13); ctx.lineTo(j[0], j[1] + 13); ctx.stroke();
      continue;
    }
    if ((b.len || 0) > 0) {
      // Spine-style bone: tapered diamond from joint to tip
      const dx = tip[0] - j[0], dy = tip[1] - j[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, wdt = Math.min(9, L * 0.12);
      const m = [j[0] + dx * 0.18, j[1] + dy * 0.18];
      ctx.beginPath(); ctx.moveTo(j[0], j[1]); ctx.lineTo(m[0] + nx * wdt, m[1] + ny * wdt); ctx.lineTo(tip[0], tip[1]); ctx.lineTo(m[0] - nx * wdt, m[1] - ny * wdt); ctx.closePath();
      ctx.fillStyle = sel ? 'rgba(255,210,63,0.75)' : b.spring ? 'rgba(125,255,176,0.45)' : 'rgba(79,208,255,0.42)';
      ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = sel ? '#fff4c0' : 'rgba(10,20,40,0.85)'; ctx.stroke();
    }
    ctx.fillStyle = sel ? '#ffd23f' : '#ffffff'; ctx.strokeStyle = '#10182a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(j[0], j[1], sel ? 6 : 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (o.labels) { ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#e8f0ff'; ctx.fillText(b.name, j[0] + 7, j[1] - 6); }
  }
  ctx.restore();
  return out;
}

// ------------------------------------------------------------------ in-game glue
/** Clip used for a game action (falls back to idle). */
const ACT_CLIP = { idle: 'idle', walk: 'walk', run: 'run', attack: 'attack', skill: 'skill', ult: 'ult', dash: 'dash', hurt: 'hurt', downed: 'downed', victory: 'victory' };
const MIX = 0.12;
/**
 * In-game actor draw for a v2 rig (called by core/rig.js drawActor). st = per-actor bag.
 * q = {action, t, u (action progress), W (strike progress), now, dist (world px walked), speed, hurt (0..1 progress | null), F}
 * o = drawRig2 options + {lowq (no springs / trail), h}.
 */
export function drawActor2(ctx, bag, rig, q, x, y, o = {}) {
  if (!bag.st || bag.st.rig !== rig) bag.st = createState(rig, { seed: (bag.seed = (bag.seed || Math.floor(Math.random() * 1e6))) });
  const st = bag.st;
  st.springsOn = !o.lowq;
  const now = q.now || 0, dt = bag.lastT == null ? 0 : clamp(now - bag.lastT, 0, 0.1);
  bag.lastT = now;
  let act = q.action || 'idle';
  const scale = (o.h || 110) / rig.refH;            // world px per rig px
  // locomotion: distance-phased walk / run (stride from the clip, cadence capped -> feet slide a little when faster)
  let name = ACT_CLIP[act] || 'idle', t = 0;
  if (act === 'walk' || act === 'run') {
    const W = rig.clips.walk, Rn = rig.clips.run || W;
    const spd = Math.max(40, q.speed || 0);
    const wantRun = act === 'run' && Rn !== W ? true : spd > (W.dist * scale) * (W.maxRate || 2.4) * 1.15;
    name = wantRun ? 'run' : 'walk';
    const C = rig.clips[name], cyc = C.dist * scale;
    let dd = 0;
    if (q.dist != null) { dd = bag.lastDist == null ? 0 : q.dist - bag.lastDist; bag.lastDist = q.dist; if (!(dd > 0 && dd < 200)) dd = 0; }
    else dd = spd * dt;
    const rate = Math.min(dd / cyc, dt * (C.maxRate || 2.6));   // cycles this frame
    if (bag.loco !== name) { bag.ph = bag.ph || 0; bag.loco = name; }
    bag.ph = ((bag.ph || 0) + rate) % 1;
    t = bag.ph * C.len;
  } else {
    bag.lastDist = q.dist; bag.loco = null;
    const C = rig.clips[name] || rig.clips.idle;
    if (!rig.clips[name]) name = 'idle';
    if ((act === 'attack' || act === 'skill' || act === 'ult') && q.u != null) t = clipTimeForProgress(C, q.u, q.W);
    else if (act === 'dash' && q.u != null) t = clamp(q.u, 0, 1) * C.len;
    else if (name === 'idle') { bag.idleT = (bag.idleT || 0) + dt; t = bag.idleT % C.len; }
    else if (C.loop) t = (q.t || 0) % C.len;
    else t = Math.min(C.len, q.t || 0);
  }
  if (act !== 'walk' && act !== 'run') bag.ph = 0;
  // crossfade between clips
  if (bag.cur !== name) { bag.prev = bag.cur ? { name: bag.cur, t: bag.curT } : null; bag.cur = name; bag.mix = 0; }
  bag.curT = t;
  bag.mix = Math.min(1, (bag.mix || 0) + dt / MIX);
  const layers = [];
  if (bag.prev && bag.mix < 1) layers.push({ clip: bag.prev.name, t: bag.prev.t, w: 1 });
  layers.push({ clip: name, t, w: bag.prev && bag.mix < 1 ? bag.mix * bag.mix * (3 - 2 * bag.mix) : 1 });
  if (q.hurt != null && rig.clips.hurt && name !== 'hurt') {
    const H = rig.clips.hurt, k = clamp(q.hurt, 0, 1);
    layers.push({ clip: 'hurt', t: k * H.len * 0.6, w: Math.sin(Math.PI * Math.min(1, k * 1.2)) * 0.85 });
  }
  poseFrame(st, layers, dt);
  if (o.lowq) st.trail.length = 0;
  drawRig2(ctx, st, x, y, o);
  return st;
}
