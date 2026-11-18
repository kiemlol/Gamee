// Boss auto-rig: mesh deformation of the existing boss frames (no new art).
//   1. buildRig(img, tpl, frame)  — scans the frame's alpha (once, cached per image): content box, a small bone skeleton
//      (root/hips/chest/legs/arms from row & column mass; head, weapon, tail, wings... from src/data/bossrigs.js), a grid
//      mesh (~120 cells, only cells with alpha) and 4-bone skinning weights (capsule distance falloff).
//   2. poseTargets()              — layered procedural motion per bone, driven by a `drive` object (boss state, time):
//      idle breathing / look / sway, stomp walk, wind-up anticipation + tremble, lunge strike with overshoot, recover,
//      roar, hit recoil (spring impulse), death stagger + collapse, airborne flaps, plus type-specific secondary motion
//      (wing flaps, tail chains, spider leg ripple, belly jiggle, cape wave). Every channel goes through a damped
//      spring (stiff on the body, loose on extremities) + velocity drag, so tips follow through and settle.
//   3. drawRig()                  — skins the mesh, maps it to device pixels, draws each triangle with the affine
//      texture trick (clip to the expanded destination triangle, setTransform src->dst, drawImage of the cell) into a
//      per-boss offscreen buffer; tint / flash are applied on the buffer (source-atop), then it's blitted with alpha.
// Pure rendering helper: knows nothing about enemies (src/game/bosses.js builds the drive and calls renderRig()).
import { createCanvas } from './env.js';
import { mipFor } from './render.js';

const SQ = (v) => v * v;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); };

// ------------------------------------------------------------------ skeleton definition
const PARENT = {
  root: null, hips: 'root', chest: 'hips', head: 'chest', armF: 'chest', armB: 'chest', weapon: 'armF', weapon2: 'weapon',
  legF: 'root', legB: 'root', legM: 'root', tail0: 'hips', tail1: 'tail0', tail2: 'tail1', wingF: 'chest', wingB: 'chest',
  belly: 'hips', cape: 'chest', abdomen: 'hips',
};
for (let i = 0; i < 8; i++) PARENT['leg' + i] = 'hips';
const STRENGTH = { root: 0.02, hips: 1, chest: 1, head: 1.6, armF: 1.3, armB: 1.3, weapon: 2, weapon2: 2, legF: 1.2, legB: 1.2, legM: 1.2,
  tail0: 1.5, tail1: 1.6, tail2: 1.8, wingF: 1.6, wingB: 1.6, belly: 0.8, cape: 1.2, abdomen: 1.4 };
const ORDER = ['root', 'hips', 'chest', 'abdomen', 'belly', 'head', 'cape', 'armF', 'armB', 'weapon', 'weapon2', 'legF', 'legB', 'legM',
  'tail0', 'tail1', 'tail2', 'wingF', 'wingB', 'leg0', 'leg1', 'leg2', 'leg3', 'leg4', 'leg5', 'leg6', 'leg7'];
/** Spring per bone: [omega (stiffness), zeta (damping ratio), drag (follow-through from body velocity, s)]. */
const SPRING = {
  root: [34, 0.85, 0], hips: [30, 0.8, 0], chest: [26, 0.7, 0.02], head: [19, 0.5, 0.06], belly: [16, 0.28, 0], abdomen: [15, 0.4, 0.12],
  armF: [20, 0.5, 0.06], armB: [18, 0.5, 0.08], weapon: [15, 0.38, 0.12], weapon2: [13, 0.34, 0.16], cape: [9, 0.35, 0.3],
  legF: [30, 0.75, 0], legB: [30, 0.75, 0], legM: [30, 0.75, 0], tail0: [14, 0.4, 0.15], tail1: [12, 0.36, 0.2], tail2: [10, 0.32, 0.26],
  wingF: [13, 0.4, 0.18], wingB: [12, 0.4, 0.2],
};
const LEG_SPRING = [24, 0.55, 0.05];
export let MESH_CELLS = 80;    // grid cells over the content box before empty ones are dropped (~70 kept, ~140 triangles)
export function setMeshCells(n) { MESH_CELLS = Math.max(12, n | 0); }

// ------------------------------------------------------------------ build
const built = new WeakMap();   // img -> Map(key -> rig | false)
let scanCv = null;

/** Alpha of an image as Uint8Array (null if unreadable / blank). */
function readAlpha(img) {
  const w = img.width | 0, h = img.height | 0;
  if (w < 8 || h < 8) return null;
  try {
    if (!scanCv) scanCv = createCanvas(w, h);
    if (!scanCv) return null;
    if (scanCv.width < w || scanCv.height < h) { scanCv.width = Math.max(w, scanCv.width); scanCv.height = Math.max(h, scanCv.height); }
    const g = scanCv.getContext('2d', { willReadFrequently: true });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, w, h).data;
    if (!d || d.length < w * h * 4) return null;
    const a = new Uint8Array(w * h);
    let any = 0;
    for (let i = 0, j = 3; i < a.length; i++, j += 4) { a[i] = d[j]; any |= d[j]; }
    return any ? a : null;
  } catch (e) { return null; }
}

/** Centroid u (0..1 of the content box) of alpha in rows [v0,v1] and columns [u0,u1]; -1 if empty. */
function bandCentroid(A, w, bx, by, bw, bh, v0, v1, u0 = 0, u1 = 1) {
  const y0 = Math.floor(by + v0 * bh), y1 = Math.min(by + bh, Math.ceil(by + v1 * bh));
  const x0 = Math.floor(bx + u0 * bw), x1 = Math.min(bx + bw, Math.ceil(bx + u1 * bw));
  let s = 0, sx = 0;
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const a = A[y * w + x]; if (a > 60) { s += a; sx += a * x; } }
  return s ? (sx / s - bx) / bw : -1;
}

/** Fill the bones the template doesn't pin from the silhouette (generic biped layout). */
function autoBones(A, w, box, B) {
  const { bx, by, bw, bh } = box;
  const C = (v0, v1, u0, u1) => bandCentroid(A, w, bx, by, bw, bh, v0, v1, u0, u1);
  const uFeet = C(0.9, 1, 0, 1), uHip = C(0.6, 0.8, 0, 1), uChest = C(0.3, 0.6, 0, 1);
  const out = {};
  out.root = [uFeet < 0 ? 0.5 : uFeet, 1, uFeet < 0 ? 0.5 : uFeet, 0.5, 2, STRENGTH.root];
  const uh = uHip < 0 ? 0.5 : uHip, uc = uChest < 0 ? uh : uChest;
  out.hips = [uh, 0.8, uh, 0.62, 0.24, 1];
  out.chest = [(uh + uc) / 2, 0.62, uc, 0.36, 0.24, 1];
  if (!B.head && !B.abdomen) {
    const uTop = C(0, 0.3, 0.15, 0.85);
    const u = uTop < 0 ? uc : uTop;
    out.head = [(u + uc) / 2, 0.36, u, 0.08, 0.15, STRENGTH.head];
  }
  if (!B.legF && !B.legB && !B.leg0) {
    const uL = C(0.88, 1, 0, uFeet < 0 ? 0.5 : uFeet), uR = C(0.88, 1, uFeet < 0 ? 0.5 : uFeet, 1);
    if (uR >= 0) out.legF = [(uh + uR) / 2, 0.8, uR, 0.98, 0.09, STRENGTH.legF];
    if (uL >= 0) out.legB = [(uh + uL) / 2, 0.8, uL, 0.98, 0.09, STRENGTH.legB];
  }
  if (!B.armF && !B.armB && !B.leg0) {
    // lateral masses: the far left / right quarter of the mid band
    const uR = C(0.3, 0.75, 0.75, 1), uL = C(0.3, 0.75, 0, 0.25);
    if (uR >= 0) out.armF = [Math.min(uc + 0.12, uR), 0.42, uR, 0.62, 0.1, STRENGTH.armF];
    if (uL >= 0) out.armB = [Math.max(uc - 0.12, uL), 0.42, uL, 0.62, 0.1, STRENGTH.armB];
  }
  return out;
}

/** Distance from (x,y) to segment (ax,ay)-(bx,by). */
function segDist(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  let t = L > 0 ? ((x - ax) * dx + (y - ay) * dy) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

/**
 * Build (or fetch the cached) rig of one frame image. tpl = BOSS_RIGS entry (or null = fully automatic).
 * Returns null when the image has no readable alpha (placeholders, stub canvases).
 */
export function buildRig(img, tpl, frame = 0, key = '') {
  if (!img || !img.width) return null;
  let m = built.get(img);
  if (!m) { m = new Map(); built.set(img, m); }
  const k = key + '|' + frame + '|' + MESH_CELLS;
  if (m.has(k)) return m.get(k) || null;
  let rig = null;
  try { rig = buildRigNow(img, tpl, frame); } catch (e) { rig = null; }
  m.set(k, rig || false);
  return rig;
}

function buildRigNow(img, tpl, frame) {
  const iw = img.width | 0, ih = img.height | 0;
  const A = readAlpha(img);
  if (!A) return null;
  // ---- content box (alpha > 0, same as the template sheets)
  let minX = iw, minY = ih, maxX = -1, maxY = -1;
  for (let y = 0; y < ih; y++) {
    const row = y * iw;
    for (let x = 0; x < iw; x++) if (A[row + x]) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  if (maxX < minX) return null;
  const box = { bx: minX, by: minY, bw: maxX - minX + 1, bh: maxY - minY + 1 };
  const { bx, by, bw, bh } = box;
  // ---- bones: template frame (missing bones inherit frame 0) + automatic body
  const F = (tpl && tpl.frames) || [];
  const B = Object.assign({}, F[0] || {}, F[frame] || {});
  const auto = autoBones(A, iw, box, B);
  const all = Object.assign({}, auto, B);
  const parents = Object.assign({}, PARENT, tpl && tpl.weaponParent ? { weapon: tpl.weaponParent } : null, (tpl && tpl.parents) || null);
  const names = ORDER.filter((n) => all[n]);
  const bones = [];
  const index = {};
  for (const n of names) {
    const s = all[n];
    let par = parents[n];
    while (par && index[par] == null) par = parents[par] || (par !== 'root' ? 'root' : null);   // skip bones absent in this frame
    const px = bx + s[0] * bw, py = by + s[1] * bh, cx = bx + s[2] * bw, cy = by + s[3] * bh;
    const L = Math.hypot(cx - px, cy - py) || 1;
    index[n] = bones.length;
    bones.push({ name: n, parent: par ? index[par] : -1, px, py, cx, cy, r: s[4] * bh, s: s[5] != null ? s[5] : (STRENGTH[n] || 1.2),
      dx: (cx - px) / L, dy: (cy - py) / L, leg: /^leg\d$/.test(n) ? +n[3] : -1 });
  }
  // ---- mesh: grid over the content box (+2 px), keep cells that hold alpha (summed-area table)
  const pad = 2, gx0 = bx - pad, gy0 = by - pad, gw = bw + pad * 2, gh = bh + pad * 2;
  const cs = Math.sqrt((gw * gh) / MESH_CELLS);
  const nx = Math.max(2, Math.round(gw / cs)), ny = Math.max(2, Math.round(gh / cs));
  const cw = gw / nx, ch = gh / ny;
  const SW = iw + 1, sat = new Uint32Array(SW * (ih + 1));
  for (let y = 0; y < ih; y++) {
    let run = 0;
    for (let x = 0; x < iw; x++) { run += A[y * iw + x] > 6 ? 1 : 0; sat[(y + 1) * SW + x + 1] = sat[y * SW + x + 1] + run; }
  }
  const area = (x0, y0, x1, y1) => {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(iw, Math.ceil(x1)); y1 = Math.min(ih, Math.ceil(y1));
    if (x1 <= x0 || y1 <= y0) return 0;
    return sat[y1 * SW + x1] - sat[y0 * SW + x1] - sat[y1 * SW + x0] + sat[y0 * SW + x0];
  };
  const vid = new Int32Array((nx + 1) * (ny + 1)).fill(-1);
  const vx = [], vy = [], tris = [], rects = [];
  const V = (i, j) => {
    const k = j * (nx + 1) + i;
    if (vid[k] < 0) { vid[k] = vx.length; vx.push(gx0 + i * cw); vy.push(gy0 + j * ch); }
    return vid[k];
  };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x0 = gx0 + i * cw, y0 = gy0 + j * ch;
      if (area(x0 - 1, y0 - 1, x0 + cw + 1, y0 + ch + 1) === 0) continue;
      const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1);
      // alternate the diagonal (less directional bias when the mesh bends)
      if ((i + j) & 1) { tris.push(a, b, c, a, c, d); } else { tris.push(a, b, d, b, c, d); }
      const r = [Math.max(0, x0 - 2), Math.max(0, y0 - 2), 0, 0];
      r[2] = Math.min(iw, x0 + cw + 2) - r[0]; r[3] = Math.min(ih, y0 + ch + 2) - r[1];
      rects.push(r, r);
    }
  }
  const nV = vx.length, nT = tris.length / 3;
  if (!nT) return null;
  // ---- skinning weights: top 4 bones per vertex, w = s / (1 + (d/r)^4) on the bone capsule
  const wi = new Uint8Array(nV * 4), wv = new Float32Array(nV * 4);
  const tmpW = new Float32Array(bones.length);
  for (let v = 0; v < nV; v++) {
    for (let b = 0; b < bones.length; b++) {
      const o = bones[b];
      if (o.name === 'root') { tmpW[b] = o.s; continue; }
      const d = segDist(vx[v], vy[v], o.px, o.py, o.cx, o.cy) / Math.max(1, o.r);
      tmpW[b] = o.s / (1 + d * d * d * d);
    }
    // pick top 4
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      let best = -1, bw2 = -1;
      for (let b = 0; b < bones.length; b++) if (tmpW[b] > bw2) { bw2 = tmpW[b]; best = b; }
      if (best < 0 || bw2 <= 0) { wi[v * 4 + k] = 0; wv[v * 4 + k] = 0; continue; }
      wi[v * 4 + k] = best; wv[v * 4 + k] = bw2; sum += bw2; tmpW[best] = -1;
    }
    for (let k = 0; k < 4; k++) wv[v * 4 + k] /= sum || 1;
  }
  // ---- per-triangle source data (affine solve denominators)
  const T = new Uint16Array(tris);
  const R = new Float32Array(nT * 4);
  for (let t = 0; t < nT; t++) { const r = rects[t]; R[t * 4] = r[0]; R[t * 4 + 1] = r[1]; R[t * 4 + 2] = r[2]; R[t * 4 + 3] = r[3]; }
  return {
    img, iw, ih, frame, box, bones, index, nV, nT,
    vx: new Float32Array(vx), vy: new Float32Array(vy), tris: T, rects: R, wi, wv,
    sx: new Float32Array(nV), sy: new Float32Array(nV),     // skinned (art px)
    dx: new Float32Array(nV), dy: new Float32Array(nV),     // device px
    mats: new Float64Array(bones.length * 6),
  };
}

// ------------------------------------------------------------------ pose
/** Target params for every known bone name: {r, x, y, sx, sy} (x/y in content heights, art space: +x forward, +y down). */
function blankTargets(T) {
  for (const n of ORDER) {
    const o = T[n] || (T[n] = { r: 0, x: 0, y: 0, sx: 1, sy: 1 });
    o.r = 0; o.x = 0; o.y = 0; o.sx = 1; o.sy = 1;
  }
  return T;
}

/**
 * Procedural pose: fills bag.T (targets) from the drive.
 * drive: { t, tw (wall-ish time for trembles), move 0..1, phase (walk phase, rad), windup 0..1 (-1 = none),
 *          strikeT (s since strike start, -1), recover 0..1 (-1), roar 0..1, dead 0..1 (-1), air bool, rage bool }
 */
function poseTargets(bag, rig, d, tpl) {
  const T = blankTargets(bag.T || (bag.T = {}));
  const has = rig.index;
  const amp = (tpl && tpl.amp) || {};
  const aI = amp.idle != null ? amp.idle : 1, aW = amp.walk != null ? amp.walk : 1, aWu = amp.windup != null ? amp.windup : 1;
  const aS = amp.strike != null ? amp.strike : 1, aR = amp.roar != null ? amp.roar : 1;
  const aWing = amp.wings != null ? amp.wings : 1, aTail = amp.tail != null ? amp.tail : 1, aWpn = amp.weapon != null ? amp.weapon : 1;
  const aBelly = amp.belly != null ? amp.belly : 1, aCape = amp.cape != null ? amp.cape : 1, aLegs = amp.legs != null ? amp.legs : 1;
  const bones = rig.bones;
  // "lift" = rotate so the bone's tip moves up; "fwd" = tip moves forward (+x). Signs come from the bone direction.
  // A limb that already points up in the art (wings / arms raised in the wind-up frame) only gets a small extra lift,
  // otherwise it swings back over the head and hides behind it (storm_griffin roar on the wind-up frame).
  const lift = (n, a) => {
    const i = has[n]; if (i == null) return;
    const b = bones[i], up = b.dy < 0 && a > 0 ? Math.max(0.12, 1 + b.dy * 1.15) : 1;
    T[n].r += -b.dx * a * up;
  };
  const fwd = (n, a) => { const i = has[n]; if (i != null) T[n].r += -bones[i].dy * a; };
  const rot = (n, a) => { if (has[n] != null) T[n].r += a; };
  const t = d.t * (d.rage ? 1.3 : 1), tw = d.tw;
  const S = bag.S;
  const wind = d.windup > 0 ? d.windup : 0;
  const wk = smooth(wind) * aWu;
  // strike curve: fast attack, overshoot, settle; recover eases it out
  let L = 0, imp = 0;
  if (d.strikeT >= 0) {
    const ts = d.strikeT;
    L = ts < 0.07 ? 1.15 * Math.sin((ts / 0.07) * Math.PI / 2) : 1 + 0.15 * Math.exp(-(ts - 0.07) * 12) * Math.cos((ts - 0.07) * 26);
    imp = Math.exp(-ts * 9);
  } else if (d.recover >= 0) L = 1 - smooth(d.recover);
  L *= aS;
  const ro = S.roar * aR, mv = S.mv * aW, dk = d.dead >= 0 ? d.dead : 0;
  const busy = Math.max(wk, Math.min(1, L), ro, dk > 0 ? 1 : 0);
  const idle = (1 - 0.65 * busy) * aI;

  // ================= idle: breathing, head look, arm / weapon sway, wings, tail swish, legs, belly, cape
  const br = Math.sin(t * 2.5);
  T.chest.sy *= 1 + 0.028 * br * idle; T.chest.sx *= 1 - 0.008 * br * idle; T.chest.y -= 0.006 * br * idle;
  T.hips.sx *= 1 + 0.01 * br * idle;
  rot('head', (0.035 * Math.sin(t * 1.25) + 0.05 * Math.sin(t * 0.43) * Math.sin(t * 0.29 + 1)) * idle);
  T.head.y += 0.007 * Math.sin(t * 2.5 - 0.8) * idle;
  lift('armF', 0.045 * Math.sin(t * 1.6 + 0.5) * idle); lift('armB', 0.045 * Math.sin(t * 1.6 + 2.2) * idle);
  fwd('weapon', 0.035 * Math.sin(t * 1.1) * idle * aWpn); fwd('weapon2', 0.03 * Math.sin(t * 1.1 - 0.7) * idle * aWpn);
  lift('wingF', (0.07 * Math.sin(t * 1.9) + 0.02) * idle * aWing); lift('wingB', (0.07 * Math.sin(t * 1.9 + 0.5) + 0.02) * idle * aWing);
  for (let i = 0; i < 3; i++) rot('tail' + i, 0.075 * Math.sin(t * 1.7 - i * 0.8) * idle * aTail);
  for (let i = 0; i < 8; i++) if (has['leg' + i] != null) { rot('leg' + i, 0.035 * Math.sin(t * 3.1 + i * 1.3) * idle * aLegs); }
  if (has.belly != null) { const j = Math.sin(t * 2.5 + 0.3); T.belly.sx *= 1 + 0.035 * j * idle * aBelly; T.belly.sy *= 1 - 0.025 * j * idle * aBelly; }
  fwd('cape', (-0.04 - 0.04 * Math.sin(t * 1.5)) * idle * aCape); T.cape.x -= 0.004 * Math.sin(t * 2.3) * aCape;
  if (has.abdomen != null) { T.abdomen.sy *= 1 + 0.03 * Math.sin(t * 2.1); T.abdomen.sx *= 1 + 0.015 * Math.sin(t * 2.1 + 1); rot('abdomen', 0.03 * Math.sin(t * 1.1)); }
  if (d.rage) T.root.x += Math.sin(tw * 47) * 0.0015;

  // ================= walk: heavy stomp cycle (phase synced with the frame swap -> plant at each swap)
  if (mv > 0.001) {
    const ph = d.phase, s = Math.sin(ph), up = Math.abs(s), plant = SQ(SQ(1 - up));
    T.root.y -= 0.022 * up * mv;
    T.root.sy *= 1 - 0.04 * plant * mv; T.root.sx *= 1 + 0.028 * plant * mv;
    T.root.r += (0.045 + 0.025 * s) * mv;
    rot('chest', -0.02 * s * mv); rot('head', (-0.03 * s + 0.035 * Math.cos(2 * ph)) * mv);
    fwd('legF', 0.12 * s * mv); fwd('legB', -0.12 * s * mv); fwd('legM', -0.1 * s * mv);
    if (has.legF != null) T.legF.y -= 0.025 * Math.max(0, s) * mv;
    if (has.legB != null) T.legB.y -= 0.025 * Math.max(0, -s) * mv;
    if (has.legM != null) T.legM.y -= 0.02 * Math.max(0, -s) * mv;
    fwd('armF', -0.16 * s * mv); fwd('armB', 0.16 * s * mv);
    fwd('weapon', -0.06 * s * mv * aWpn);
    for (let i = 0; i < 3; i++) rot('tail' + i, 0.1 * Math.sin(ph - 1 - i * 0.6) * mv * aTail);
    lift('wingF', 0.06 * Math.sin(2 * ph) * mv * aWing); lift('wingB', 0.06 * Math.sin(2 * ph + 0.6) * mv * aWing);
    for (let i = 0; i < 8; i++) {
      if (has['leg' + i] == null) continue;
      const g = Math.sin(ph * 1.5 + (i & 1) * Math.PI + i * 0.35);
      fwd('leg' + i, 0.13 * g * mv * aLegs); T['leg' + i].y -= 0.018 * Math.max(0, g) * mv * aLegs;
    }
    if (has.belly != null) { T.belly.sy *= 1 + 0.05 * plant * mv * aBelly; T.belly.sx *= 1 + 0.03 * plant * mv * aBelly; }
    fwd('cape', -0.08 * mv * aCape);
  }

  // ================= wind-up: crouch, lean back, raise weapon / claws / wings / tail, tremble builds up
  if (wk > 0) {
    T.root.r -= 0.085 * wk; T.root.x -= 0.025 * wk; T.root.sy *= 1 - 0.05 * wk; T.root.sx *= 1 + 0.035 * wk;
    rot('chest', -0.06 * wk); rot('head', -0.08 * wk);
    lift('armF', 0.32 * wk); lift('armB', 0.2 * wk);
    fwd('weapon', -0.28 * wk * aWpn); fwd('weapon2', -0.12 * wk * aWpn);
    lift('wingF', 0.35 * wk * aWing); lift('wingB', 0.35 * wk * aWing);
    if (has.wingF != null) T.wingF.sy *= 1 + 0.06 * wk; if (has.wingB != null) T.wingB.sy *= 1 + 0.06 * wk;
    for (let i = 0; i < 3; i++) fwd('tail' + i, -0.14 * wk * aTail);
    for (let i = 0; i < 8; i++) { const n = 'leg' + i, b = has[n]; if (b != null && bones[b].cx > rig.box.bx + rig.box.bw * 0.6) lift(n, 0.28 * wk * aLegs); }
    if (has.belly != null) { T.belly.sx *= 1 + 0.08 * wk * aBelly; T.belly.sy *= 1 + 0.06 * wk * aBelly; }
    if (has.abdomen != null) { T.abdomen.sy *= 1 + 0.05 * wk; rot('abdomen', -0.06 * wk); }
    fwd('cape', -0.06 * wk * aCape);
    const tr = SQ(wk) * (d.rage ? 1.4 : 1);
    T.root.x += Math.sin(tw * 53) * 0.006 * tr;
    rot('head', Math.sin(tw * 61) * 0.025 * tr);
    fwd('weapon', Math.sin(tw * 67) * 0.03 * tr);
  }

  // ================= strike: lunge forward with overshoot + squash, follow-through
  if (L > 0.001) {
    T.root.x += 0.055 * L; T.root.r += 0.11 * L;
    T.root.sx *= 1 + 0.07 * imp; T.root.sy *= 1 - 0.06 * imp;
    rot('chest', 0.08 * L); rot('head', 0.05 * L);
    fwd('armF', 0.45 * L); fwd('armB', 0.22 * L);
    fwd('weapon', 0.32 * L * aWpn); fwd('weapon2', 0.18 * L * aWpn);
    lift('wingF', -0.3 * L * aWing); lift('wingB', -0.3 * L * aWing);
    for (let i = 0; i < 3; i++) fwd('tail' + i, 0.22 * L * aTail);
    for (let i = 0; i < 8; i++) { const n = 'leg' + i, b = has[n]; if (b != null && bones[b].cx > rig.box.bx + rig.box.bw * 0.6) fwd(n, 0.25 * L * aLegs); }
    if (has.belly != null) { T.belly.sx *= 1 - 0.05 * L; T.belly.sy *= 1 + 0.03 * imp; }
    fwd('cape', -0.12 * L * aCape);
    T.legB.x -= 0.01 * L;
  }

  // ================= roar / intro: rear up, head back, limbs & wings spread, big shake
  if (ro > 0.001) {
    T.root.r -= 0.09 * ro; T.root.sy *= 1 + 0.05 * ro; T.root.sx *= 1 - 0.02 * ro;
    rot('chest', -0.09 * ro); rot('head', -0.28 * ro);
    lift('armF', 0.55 * ro); lift('armB', 0.55 * ro); fwd('weapon', -0.18 * ro * aWpn);
    const flap = Math.sin(tw * 15);
    lift('wingF', (0.45 + 0.22 * flap) * ro * aWing); lift('wingB', (0.45 + 0.22 * Math.sin(tw * 15 + 0.4)) * ro * aWing);
    for (let i = 0; i < 3; i++) { fwd('tail' + i, -0.12 * ro * aTail); rot('tail' + i, 0.06 * Math.sin(tw * 22 - i) * ro); }
    for (let i = 0; i < 8; i++) { const n = 'leg' + i; if (has[n] != null) { lift(n, (0.12 + 0.06 * Math.sin(tw * 25 + i)) * ro * aLegs); } }
    if (has.belly != null) { T.belly.sx *= 1 + 0.1 * ro * aBelly; T.belly.sy *= 1 + 0.07 * ro * aBelly; }
    if (has.abdomen != null) T.abdomen.sy *= 1 + 0.06 * ro;
    fwd('cape', -0.15 * ro * aCape); rot('cape', 0.05 * Math.sin(tw * 18) * ro);
    T.root.x += Math.sin(tw * 70) * 0.007 * ro;
    rot('head', Math.sin(tw * 43) * 0.05 * ro);
  }

  // ================= airborne (drake flight, toad leap): beating wings, tucked legs
  if (d.air) {
    const f = Math.sin(tw * 13);
    lift('wingF', 0.5 * f * aWing); lift('wingB', 0.5 * Math.sin(tw * 13 + 0.5) * aWing);
    fwd('legF', -0.15); fwd('legB', 0.15);
    for (let i = 0; i < 3; i++) rot('tail' + i, 0.12 * Math.sin(tw * 6 - i));
  }

  // ================= death: stagger + droop, then collapse backwards
  if (dk > 0) {
    const st = smooth(dk / 0.15), q = smooth((dk - 0.55) / 0.45);
    T.root.r += Math.sin(tw * 7.3) * 0.07 * st * (1 - q) - 0.32 * q;
    T.root.x += Math.sin(tw * 48) * 0.006 * (1 - q);
    T.root.sy *= 1 - 0.08 * st - 0.12 * q;
    rot('chest', 0.12 * st); rot('head', 0.3 * st + Math.sin(tw * 5) * 0.08 * (1 - q));
    lift('armF', -0.25 * st); lift('armB', -0.25 * st); fwd('weapon', 0.2 * st); fwd('weapon2', 0.15 * st);
    lift('wingF', -0.35 * st * aWing); lift('wingB', -0.35 * st * aWing);
    for (let i = 0; i < 3; i++) lift('tail' + i, -0.15 * st);
    for (let i = 0; i < 8; i++) lift('leg' + i, -0.1 * st);
    if (has.belly != null) T.belly.sy *= 1 - 0.06 * st;
  }
}

/** Damped spring step for every bone param toward its target; body velocity drag on extremities. */
function stepSprings(bag, rig, dt) {
  const T = bag.T, P = bag.P || (bag.P = {});
  // body velocity (content heights / s) from the sprung root + the entity's own motion
  const root = P.root;
  const vx = (root ? root.vx : 0) + bag.wvx, vy = (root ? root.vy : 0) + bag.wvy;
  const sub = dt > 1 / 50 ? Math.ceil(dt * 60) : 1, h = dt / sub;
  for (const n of ORDER) {
    const tg = T[n];
    let p = P[n];
    if (!p) { p = P[n] = { r: tg.r, x: tg.x, y: tg.y, sx: tg.sx, sy: tg.sy, vr: 0, vx: 0, vy: 0, vsx: 0, vsy: 0 }; }
    const sp = SPRING[n] || LEG_SPRING, w = sp[0], z = sp[1];
    let tr = tg.r;
    const bi = rig.index[n];
    if (sp[2] && bi != null) { const b = rig.bones[bi]; tr += sp[2] * (b.dy * vx - b.dx * vy) * 1.6; }
    if (h <= 0) continue;
    const k = w * w, c = 2 * z * w;
    for (let s = 0; s < sub; s++) {
      p.vr += (k * (tr - p.r) - c * p.vr) * h; p.r += p.vr * h;
      p.vx += (k * (tg.x - p.x) - c * p.vx) * h; p.x += p.vx * h;
      p.vy += (k * (tg.y - p.y) - c * p.vy) * h; p.y += p.vy * h;
      p.vsx += (k * (tg.sx - p.sx) - c * p.vsx) * h; p.sx += p.vsx * h;
      p.vsy += (k * (tg.sy - p.sy) - c * p.vsy) * h; p.sy += p.vsy * h;
    }
    // safety: never let a spring run away (bad dt)
    if (!(Math.abs(p.r) < 3)) { p.r = tr; p.vr = 0; }
    if (!(Math.abs(p.x) < 1)) { p.x = tg.x; p.vx = 0; }
    if (!(Math.abs(p.y) < 1)) { p.y = tg.y; p.vy = 0; }
    if (!(p.sx > 0.3 && p.sx < 3)) { p.sx = tg.sx; p.vsx = 0; }
    if (!(p.sy > 0.3 && p.sy < 3)) { p.sy = tg.sy; p.vsy = 0; }
  }
}

/** Spring kick for a hit: body + head snap away from the attacker (backwards), belly wobbles. */
function hitImpulse(bag, k = 1) {
  const P = bag.P;
  if (!P) return;
  const add = (n, f, v) => { if (P[n]) P[n][f] += v * k; };
  add('root', 'vx', -0.35); add('root', 'vr', -1.0);
  add('chest', 'vr', -2.2); add('head', 'vr', -3.4); add('head', 'vx', -0.3);
  add('belly', 'vsx', 1.4); add('belly', 'vsy', -1.2); add('abdomen', 'vsy', 0.9);
  add('weapon', 'vr', 1.2); add('tail0', 'vr', -1.2); add('tail1', 'vr', -1.6); add('tail2', 'vr', -2);
  add('wingF', 'vr', 1.5); add('wingB', 'vr', 1.5); add('cape', 'vr', 1.6);
}

/** Bone world matrices (art px space) from the sprung params. */
function solveMats(bag, rig) {
  const P = bag.P, M = rig.mats, H = rig.box.bh;
  for (let i = 0; i < rig.bones.length; i++) {
    const b = rig.bones[i], p = P[b.name];
    const r = p ? p.r : 0, sx = p ? p.sx : 1, sy = p ? p.sy : 1, tx = p ? p.x * H : 0, ty = p ? p.y * H : 0;
    const c = Math.cos(r), s = Math.sin(r);
    // local = T(p + t) * R(r) * S(sx, sy) * T(-p)
    const la = c * sx, lb = s * sx, lc = -s * sy, ld = c * sy;
    const le = b.px + tx - (la * b.px + lc * b.py), lf = b.py + ty - (lb * b.px + ld * b.py);
    const o = i * 6;
    if (b.parent < 0) { M[o] = la; M[o + 1] = lb; M[o + 2] = lc; M[o + 3] = ld; M[o + 4] = le; M[o + 5] = lf; }
    else {
      const q = b.parent * 6, A = M[q], B = M[q + 1], C = M[q + 2], D = M[q + 3], E = M[q + 4], F = M[q + 5];
      M[o] = A * la + C * lb; M[o + 1] = B * la + D * lb;
      M[o + 2] = A * lc + C * ld; M[o + 3] = B * lc + D * ld;
      M[o + 4] = A * le + C * lf + E; M[o + 5] = B * le + D * lf + F;
    }
  }
}

/** Skin vertices (art px) with the bone matrices. */
function skin(rig) {
  const M = rig.mats, { vx, vy, wi, wv, sx, sy } = rig;
  for (let v = 0; v < rig.nV; v++) {
    const x = vx[v], y = vy[v];
    let ox = 0, oy = 0;
    for (let k = 0; k < 4; k++) {
      const w = wv[v * 4 + k];
      if (w <= 0) continue;
      const o = wi[v * 4 + k] * 6;
      ox += w * (M[o] * x + M[o + 2] * y + M[o + 4]);
      oy += w * (M[o + 1] * x + M[o + 3] * y + M[o + 5]);
    }
    sx[v] = ox; sy[v] = oy;
  }
}

// ------------------------------------------------------------------ draw
const EXPAND = 0.85;   // device px each clip triangle grows by (hides AA seams)

/** Draw one rig's skinned mesh into g (device px, offset ox/oy), texture = src (maybe a mip, scale k vs. the image). */
function drawMesh(g, rig, src, k, ox, oy, alpha) {
  const { tris, rects, dx, dy, vx, vy } = rig;
  g.globalAlpha = alpha;
  for (let t = 0; t < rig.nT; t++) {
    const i0 = tris[t * 3], i1 = tris[t * 3 + 1], i2 = tris[t * 3 + 2];
    const x0 = dx[i0] - ox, y0 = dy[i0] - oy, x1 = dx[i1] - ox, y1 = dy[i1] - oy, x2 = dx[i2] - ox, y2 = dy[i2] - oy;
    const u0 = vx[i0], v0 = vy[i0], u1 = vx[i1], v1 = vy[i1], u2 = vx[i2], v2 = vy[i2];
    const den = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
    if (!den) continue;
    const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / den;
    const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / den;
    const c = ((x2 - x0) * (u1 - u0) - (x1 - x0) * (u2 - u0)) / den;
    const d = ((y2 - y0) * (u1 - u0) - (y1 - y0) * (u2 - u0)) / den;
    const e = x0 - a * u0 - c * v0, f = y0 - b * u0 - d * v0;
    // expanded clip triangle (away from the centroid)
    const cx = (x0 + x1 + x2) / 3, cy = (y0 + y1 + y2) / 3;
    let l0 = Math.hypot(x0 - cx, y0 - cy) || 1, l1 = Math.hypot(x1 - cx, y1 - cy) || 1, l2 = Math.hypot(x2 - cx, y2 - cy) || 1;
    l0 = EXPAND / l0; l1 = EXPAND / l1; l2 = EXPAND / l2;
    g.save();
    g.beginPath();
    g.moveTo(x0 + (x0 - cx) * l0, y0 + (y0 - cy) * l0);
    g.lineTo(x1 + (x1 - cx) * l1, y1 + (y1 - cy) * l1);
    g.lineTo(x2 + (x2 - cx) * l2, y2 + (y2 - cy) * l2);
    g.closePath();
    g.clip();
    g.setTransform(a, b, c, d, e, f);
    const r = t * 4, rx = rects[r], ry = rects[r + 1], rw = rects[r + 2], rh = rects[r + 3];
    g.drawImage(src, rx * k, ry * k, rw * k, rh * k, rx, ry, rw, rh);
    g.restore();
  }
}

/** Map skinned art px -> device px: world = anchor + (p - anchorPx) * scale (flip, squash), device = ctx transform. */
function toDevice(rig, o, m, box) {
  const fs = o.flip ? -1 : 1, kx = o.scale * o.sx * fs, ky = o.scale * o.sy;
  const { sx, sy, dx, dy } = rig;
  for (let v = 0; v < rig.nV; v++) {
    const wx = o.x + (sx[v] - o.ax) * kx, wy = o.y + (sy[v] - o.ay) * ky;
    const X = m.a * wx + m.c * wy + m.e, Y = m.b * wx + m.d * wy + m.f;
    dx[v] = X; dy[v] = Y;
    if (X < box[0]) box[0] = X; if (Y < box[1]) box[1] = Y; if (X > box[2]) box[2] = X; if (Y > box[3]) box[3] = Y;
  }
}

const ID = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

/**
 * Advance the rig state and draw a boss frame. Returns false when it couldn't (caller falls back to drawSprite).
 * bag: per-boss persistent object (springs, crossfade, buffer).
 * o: { img, frame, tpl, key, drive, x, y, scale, ax, ay (anchor in image px), sx, sy, flip, alpha, flash, tint, tintAlpha, debug }
 *    prev: { img, frame, ax, ay } previous base frame (crossfade), fade 0..1 (1 = done)
 */
export function renderRig(ctx, bag, o) {
  const rig = buildRig(o.img, o.tpl, o.frame, o.key);
  if (!rig) return false;
  const d = o.drive;
  // ---- time step
  const dt = bag.lastT == null ? 0 : Math.max(0, Math.min(0.05, d.t - bag.lastT));
  bag.lastT = d.t;
  // smoothed layer weights
  if (!bag.S) bag.S = { mv: 0, roar: 0 };
  const S = bag.S, f = 1 - Math.exp(-dt * 9);
  S.mv += ((d.move || 0) - S.mv) * f;
  S.roar += ((d.roar || 0) - S.roar) * (1 - Math.exp(-dt * 12));
  // entity velocity in content heights / s, art space (forward = +x)
  if (bag.lx != null && dt > 0) {
    const ivx = ((d.wx - bag.lx) / dt) * (o.flip ? -1 : 1) / Math.max(1, o.worldH), ivy = ((d.wy - bag.ly) / dt) / Math.max(1, o.worldH);
    bag.wvx = Math.abs(ivx) < 6 ? ivx : 0; bag.wvy = Math.abs(ivy) < 6 ? ivy : 0;
  } else { bag.wvx = 0; bag.wvy = 0; }
  bag.lx = d.wx; bag.ly = d.wy;
  poseTargets(bag, rig, d, o.tpl);
  if (d.hitAt != null && d.hitAt !== bag.hitAt) { if (bag.hitAt !== undefined) { stepSprings(bag, rig, 0); hitImpulse(bag, 1); } bag.hitAt = d.hitAt; }
  stepSprings(bag, rig, dt);
  if (o.alpha <= 0) return true;
  // ---- skin + project
  const m = (ctx.getTransform && ctx.getTransform()) || ID;
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  solveMats(bag, rig); skin(rig);
  toDevice(rig, o, m, box);
  let prig = null;
  if (o.prev && o.fade < 1) {
    prig = buildRig(o.prev.img, o.tpl, o.prev.frame, o.key);
    if (prig) { solveMats(bag, prig); skin(prig); toDevice(prig, { ...o, ax: o.prev.ax, ay: o.prev.ay }, m, box); }
  }
  if (!(box[2] > box[0]) || box[2] - box[0] > 6000 || box[3] - box[1] > 6000) return false;
  const bx0 = Math.floor(box[0]) - 3, by0 = Math.floor(box[1]) - 3;
  const bw = Math.ceil(box[2]) + 3 - bx0, bh = Math.ceil(box[3]) + 3 - by0;
  // ---- offscreen buffer (grows only)
  let buf = bag.buf;
  if (!buf || buf.width < bw || buf.height < bh) {
    buf = createCanvas(Math.max(bw, buf ? buf.width : 0) + 32, Math.max(bh, buf ? buf.height : 0) + 32);
    if (!buf) return false;
    bag.buf = buf;
  }
  const g = buf.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, bw, bh);
  g.imageSmoothingEnabled = true;
  const devScale = o.scale * Math.hypot(m.a, m.b) * Math.max(Math.abs(o.sx), Math.abs(o.sy));
  if (prig) {
    const ps = mipFor(o.prev.img, devScale);
    drawMesh(g, prig, ps, ps.width / o.prev.img.width, bx0, by0, 1 - o.fade);
  }
  const src = mipFor(o.img, devScale);
  drawMesh(g, rig, src, src.width / o.img.width, bx0, by0, prig ? Math.min(1, o.fade * 2) : 1);
  g.globalAlpha = 1;
  if ((o.tint && o.tintAlpha > 0) || o.flash > 0) {
    g.globalCompositeOperation = 'source-atop';
    if (o.tint && o.tintAlpha > 0) { g.globalAlpha = Math.min(1, o.tintAlpha); g.fillStyle = o.tint; g.fillRect(0, 0, bw, bh); }
    if (o.flash > 0) { g.globalAlpha = Math.min(1, o.flash); g.fillStyle = '#ffffff'; g.fillRect(0, 0, bw, bh); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (o.alpha < 1) ctx.globalAlpha *= o.alpha;
  ctx.drawImage(buf, 0, 0, bw, bh, bx0, by0, bw, bh);
  ctx.restore();
  if (o.debug) drawDebug(ctx, rig, o, m);
  return true;
}

/** Mesh wireframe + bones (device px) for --debug renders. */
function drawDebug(ctx, rig, o, m) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(120,255,200,0.45)';
  ctx.beginPath();
  for (let t = 0; t < rig.nT; t++) {
    const a = rig.tris[t * 3], b = rig.tris[t * 3 + 1], c = rig.tris[t * 3 + 2];
    ctx.moveTo(rig.dx[a], rig.dy[a]); ctx.lineTo(rig.dx[b], rig.dy[b]); ctx.lineTo(rig.dx[c], rig.dy[c]); ctx.closePath();
  }
  ctx.stroke();
  const fs = o.flip ? -1 : 1, kx = o.scale * o.sx * fs, ky = o.scale * o.sy;
  const P = (x, y, i) => {   // bone-space point -> device through the bone matrix
    const M = rig.mats, q = i * 6, ax = M[q] * x + M[q + 2] * y + M[q + 4], ay = M[q + 1] * x + M[q + 3] * y + M[q + 5];
    const wx = o.x + (ax - o.ax) * kx, wy = o.y + (ay - o.ay) * ky;
    return [m.a * wx + m.c * wy + m.e, m.b * wx + m.d * wy + m.f];
  };
  rig.bones.forEach((b, i) => {
    if (b.name === 'root') return;
    const p = P(b.px, b.py, i), c = P(b.cx, b.cy, i);
    ctx.strokeStyle = b.name.startsWith('leg') ? '#ffd23f' : /tail|wing|weapon|cape/.test(b.name) ? '#ff5aa8' : '#5ad2ff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath(); ctx.arc(c[0], c[1], 3, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

/** Stats for tools: {bones, verts, tris} of a built rig (null if not built). */
export function rigInfo(img, tpl, frame, key = '') {
  const r = buildRig(img, tpl, frame, key);
  return r ? { bones: r.bones.map((b) => b.name), verts: r.nV, tris: r.nT, box: r.box } : null;
}
