// Cut-out rig animation (Spine-style, procedural) for hero WALK / IDLE. Data: src/data/rigs.js.
//   rigFor(heroId, skin?)            -> rig (active costume set via assets.skinMap) when all its part art is loaded, else null
//   rigPose(rig, {w, phase, t, speedK, secondary}) -> pose  (pure: w = walk blend 0..1, phase = walk cycles, t = seconds)
//   drawRig(ctx, rig, pose, x, y, {h, flip, alpha, flash, tint, tintAlpha, zoom, sx, sy, rot, debug})  6 drawImage
//   drawActor(ctx, st, heroId, q, x, y, o)  in-game helper: rig for idle/walk/run, frames (drawAnim) for everything
//        else, cross-faded both ways (~0.1 s); st = per-actor state {} (walk<->idle blend, distance-driven phase).
//        q = {action, t, u, now (s), dist (world px walked), speed (px/s), F (optional pre-sampled frame)}
// Walk: 2 steps per cycle; per leg stance (foot planted: it slides back exactly as far as the body moves forward) then
// swing (eased forward with lift = leg shortening / knee bend); hip height keeps the stance foot on the ground plus a
// bob at 2x step frequency; counter-swinging arms with follow-through lag, head bob/nod with overlap, hair lag, torso
// lean + twist, subtle contact squash. Idle: breathing with overlapping head / arm motion.
import { assets } from './assets.js';
import { mipFor, drawSil, getPixelScale } from './render.js';
import { Q } from './quality.js';
import { RIGS } from '../data/rigs.js';
import { animFrame, drawAnim, setIdFor } from './anim.js';
import { rigFor2, drawActor2 } from './rig2.js';
import { ANIMS } from '../data/anims.js';
import { HERO_RIGS } from '../data/herorigs.js';
import { renderRig } from './bossrig.js';

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (k) => k * k * (3 - 2 * k);
const ORDER_CACHE = new WeakMap();

/** Rig of the hero's active art (or null). */
export function rigFor(heroId, skin) {
  const rig = RIGS[setIdFor(heroId, skin)];
  if (!rig) return null;
  if (rig._ok === undefined || !rig._ok) rig._ok = Object.values(rig.parts).every((p) => assets.images.has(p.img));
  return rig._ok ? rig : null;
}
export function hasRig(heroId, skin) { return !!rigFor(heroId, skin); }
const partsOf = (rig) => {
  let o = ORDER_CACHE.get(rig);
  if (!o) { o = Object.entries(rig.parts).sort((a, b) => a[1].z - b[1].z); ORDER_CACHE.set(rig, o); }
  return o;
};
/** Leg length in rig px (hip pivot -> sole). */
function legLen(rig) {
  if (rig._L) return rig._L;
  const p = rig.parts.leg_front, s = assets.size(p.img);
  return (rig._L = (s.h - p.pivot[1]) * p.k);
}
/** Stride (rig px per step) for a swing amplitude. */
export function rigStride(rig, swing) { return 2 * legLen(rig) * Math.sin(swing); }

/** Walk + idle pose. o: {w, phase, t, speedK (0..~1.5 lean scale), secondary (bool)} */
export function rigPose(rig, o = {}) {
  const M = rig.motion, Wk = M.walk, I = M.idle;
  const w = smooth(clamp01(o.w || 0)), t = o.t || 0, sec = o.secondary !== false;
  const swing = o.swing || Wk.swing, L = legLen(rig), S = rigStride(rig, swing);
  const P = {}; for (const k in rig.parts) P[k] = { rot: 0, sx: 1, sy: 1, dx: 0, dy: 0 };
  const pose = { parts: P, hx: 0, hy: 0, sx: 1, sy: 1, rot: 0, legs: {} };
  // ---- idle (always computed; walk blends over it)
  const bt = TAU * I.hz * t, b = Math.sin(bt), bl = Math.sin(bt - TAU * I.headLag);
  const idle = {
    hy: -0.6 * (b * 0.5 + 0.5), torsoSy: 1 + I.breathe * b, headDy: -I.headBob * (bl * 0.5 + 0.5), headRot: sec ? 0.012 * Math.sin(bt * 0.5) : 0,
    armF: I.armSway * Math.sin(bt - TAU * I.armLag), armB: -I.armSway * 0.6 * Math.sin(bt - TAU * I.armLag),
    legF: -I.stance * 0.5, legB: I.stance * 0.5,
  };
  // ---- walk
  const p = o.phase || 0, sp = 2 * p;                                   // step phase (2 steps per cycle)
  const drop = L - Math.sqrt(Math.max(1, L * L - (S / 2) * (S / 2)));   // hips lower so both feet reach at contact
  const bob = Wk.bob * Math.cos(TAU * (sp - 0.12));                     // + = down: lowest just after contact ('down')
  const hipH = L - drop * 0.6 - bob * 0.5 - Wk.bob * 0.5;
  const leg = (s) => {
    let xf, lift = 0;
    if (s < 0.5) xf = S / 2 - S * (s / 0.5);                            // stance: planted, moves back with the ground
    else { const u = (s - 0.5) / 0.5; xf = -S / 2 + S * (0.5 - 0.5 * Math.cos(Math.PI * u)); lift = Wk.lift * L * Math.sin(Math.PI * u); }
    const dy = hipH - lift, len = Math.hypot(xf, dy);
    return { rot: Math.atan2(-xf, dy), sy: Math.min(1.04, Math.max(0.78, len / L)), xf, lift };
  };
  const lf = leg(((p % 1) + 1) % 1), lb = leg((((p + 0.5) % 1) + 1) % 1);
  const al = sec ? Wk.armLag : 0, hl = sec ? Wk.headLag : 0;
  const armWave = Math.cos(TAU * (p - al));
  const contact = Math.pow(Math.max(0, Math.cos(TAU * sp)), 10);
  const lean = Wk.lean * (o.speedK == null ? 1 : o.speedK);
  const walk = {
    hy: L - hipH, torsoRot: lean + Wk.twist * Math.sin(TAU * sp),
    headDy: Wk.headBob * Math.cos(TAU * (sp - 0.12 - hl)), headRot: -lean * 0.45 + Wk.headNod * Math.sin(TAU * (sp - hl)) + (sec ? Wk.hair * Math.sin(TAU * (sp - Wk.hairLag)) : 0),
    armF: Wk.armSwing * armWave, armB: -Wk.armSwing * 0.55 * armWave,     // shield arm swings less (heavy)
    legF: lf.rot, legB: lb.rot, legFsy: lf.sy, legBsy: lb.sy,
    sq: Wk.squash * contact,
  };
  const mix = (a, c) => a + (c - a) * w;
  pose.hy = mix(idle.hy, walk.hy);
  P.torso.rot = mix(0, walk.torsoRot); P.torso.sy = mix(idle.torsoSy, 1);
  P.head.dy = mix(idle.headDy, walk.headDy); P.head.rot = mix(idle.headRot, walk.headRot);
  P.arm_front.rot = mix(idle.armF, walk.armF); P.arm_back.rot = mix(idle.armB, walk.armB);
  P.leg_front.rot = mix(idle.legF, walk.legF); P.leg_back.rot = mix(idle.legB, walk.legB);
  P.leg_front.sy = mix(1, walk.legFsy); P.leg_back.sy = mix(1, walk.legBsy);
  // keep the idle feet on the ground too (rotated straight legs would lift them): shorten hips by the cosine
  const idleDrop = L * (1 - Math.cos(I.stance * 0.5));
  pose.hy = mix(idle.hy - idleDrop, walk.hy);
  pose.sy = 1 - walk.sq * w; pose.sx = 1 + walk.sq * 0.6 * w;
  pose.legs = { f: lf, b: lb, S, hipH, L };
  return pose;
}

// ---------------------------------------------------------------- affine helpers [a b c d e f]
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const T = (x, y) => [1, 0, 0, 1, x, y];
const R = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c, 0, 0]; };
const Sc = (x, y) => [x, 0, 0, y, 0, 0];
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** Part matrices (rig px -> local frame of the root, before the screen transform). */
function solve(rig, pose) {
  const out = {}, hips = mul(T(rig.hips[0] + pose.hx, rig.hips[1] + pose.hy), Sc(1, 1));
  const bone = (name) => {
    if (out[name]) return out[name];
    const d = rig.parts[name], q = pose.parts[name] || {};
    let base;
    if (d.parent === 'hips') base = mul(hips, T(d.at[0], d.at[1]));
    else {
      const pb = bone(d.parent), pd = rig.parts[d.parent], fx = pd.flipX ? -1 : 1, pq = pose.parts[d.parent] || {};
      base = mul(pb.bone, T((d.at[0] - pd.pivot[0]) * pd.k * fx * (pq.sx || 1), (d.at[1] - pd.pivot[1]) * pd.k * (pq.sy || 1)));
    }
    const boneM = mul(mul(base, T(q.dx || 0, q.dy || 0)), R((d.rot0 || 0) + (q.rot || 0)));
    const m = mul(mul(boneM, Sc(d.k * (d.flipX ? -1 : 1) * (q.sx || 1), d.k * (q.sy || 1))), T(-d.pivot[0], -d.pivot[1]));
    return (out[name] = { bone: boneM, m });
  };
  for (const k in rig.parts) bone(k);
  return out;
}

/** Draw a rig pose with feet at (x, y). o.h = sprite height (same meaning as drawSprite / drawAnim). */
export function drawRig(ctx, rig, pose, x, y, o = {}) {
  const h = o.h || 110, s = h / rig.refH, dir = o.flip ? -1 : 1, alpha = o.alpha == null ? 1 : o.alpha;
  if (alpha <= 0) return;
  const root = mul(mul(mul(mul(T(x, y), R(o.rot || 0)), Sc(dir, 1)), R(pose.rot || 0)), Sc(s * (o.sx || 1) * pose.sx, s * (o.sy || 1) * pose.sy));
  const mats = solve(rig, pose), ps = getPixelScale() * (o.zoom || 1);
  const flash = o.flash || 0, tint = o.tint || null, ta = o.tintAlpha == null ? 0.35 : o.tintAlpha;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;
  const a0 = ctx.globalAlpha;
  for (const [name, d] of partsOf(rig)) {
    const img = assets.img(d.img);
    if (!img || !img.width) continue;
    const m = mul(root, mats[name].m), sc = Math.hypot(m[2], m[3]) / ((pose.parts[name] && pose.parts[name].sy) || 1);
    const src = mipFor(img, sc * ps);
    ctx.save();
    ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
    ctx.drawImage(src, 0, 0, img.width, img.height);
    if (tint) { ctx.globalAlpha = a0 * ta; drawSil(ctx, src, tint, 0, 0, img.width, img.height); }
    if (flash > 0) { ctx.globalAlpha = a0 * Math.min(1, flash); drawSil(ctx, src, '#ffffff', 0, 0, img.width, img.height); }
    ctx.restore();
  }
  ctx.restore();
  if (o.debug) drawRigDebug(ctx, rig, pose, root, mats);
}

/** Pivots / bones overlay (studio debug toggle). */
function drawRigDebug(ctx, rig, pose, root, mats) {
  ctx.save();
  ctx.lineWidth = 2; ctx.font = '11px monospace';
  const hipP = apply(root, rig.hips[0] + pose.hx, rig.hips[1] + pose.hy);
  for (const [name, d] of partsOf(rig)) {
    const j = apply(mul(root, mats[name].bone), 0, 0);
    const par = d.parent === 'hips' ? hipP : apply(mul(root, mats[d.parent].bone), 0, 0);
    ctx.strokeStyle = '#7dffb0'; ctx.beginPath(); ctx.moveTo(par[0], par[1]); ctx.lineTo(j[0], j[1]); ctx.stroke();
    // bone direction (down the part's local +y for limbs)
    const tip = apply(mul(root, mats[name].bone), 0, name.startsWith('leg') ? legLen(rig) : name === 'head' ? -40 : name === 'torso' ? -60 : 40);
    ctx.strokeStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(j[0], j[1]); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
    ctx.fillStyle = '#ff4fa0'; ctx.beginPath(); ctx.arc(j[0], j[1], 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(name, j[0] + 6, j[1] - 4);
  }
  ctx.fillStyle = '#4fd0ff'; ctx.beginPath(); ctx.arc(hipP[0], hipP[1], 5, 0, TAU); ctx.fill();
  ctx.restore();
}

/** World-px stride + cadence for a movement speed (planted feet up to the cadence cap). */
export function walkGait(rig, speed, h) {
  const Wk = rig.motion.walk, s = (h || 110) / rig.refH;
  const minS = rigStride(rig, Wk.swing) * s, maxS = rigStride(rig, Wk.maxSwing) * s;
  // world px per step: planted up to maxSwing; Wk.slide > 0 lets the body travel further per step (fewer steps/s)
  const stride = Math.max(minS, Math.min(maxS * (1 + (Wk.slide || 0)), speed / Wk.maxStepsPerSec));
  const swing = Math.asin(Math.min(1, Math.min(stride, maxS) / s / (2 * legLen(rig))));
  return { stride, swing, stepsPerSec: speed / stride };
}

const isMove = (a) => a === 'walk' || a === 'run';
/** In-game actor draw: rig for idle / walk / run when the hero has one, else (and for attacks etc.) frames. */
/** V7 hero mesh rig (src/data/herorigs.js): the 4 fallback frames deformed by src/core/bossrig.js. Maps the hero action
 *  (F.action / F.u / q.hurt / q.dist) onto the rig drive. Returns false (caller draws normally) when it can't. */
function drawHeroMesh(ctx, st, tpl, setId, heroId, q, F, x, y, o) {
  const m = /_(\d+)$/.exec(F.img || '');
  if (!m) return false;
  let fi = +m[1];
  if (F.nextImg && F.mix >= 0.5) { const n = /_(\d+)$/.exec(F.nextImg); if (n) fi = +n[1]; }
  const id = assets.skinned(`heroes/${heroId}_${fi}`), id0 = assets.skinned(`heroes/${heroId}_0`);
  if (!assets.images.has(id) || !assets.images.has(id0)) return false;
  const bag = st.mesh || (st.mesh = {});
  const now = q.now || 0, act = q.action || F.action || 'idle', u = q.u != null ? q.u : (F.u != null ? F.u : 0);
  const d = { t: now, tw: now, wx: x, wy: y, move: 0, phase: 0, windup: -1, strikeT: -1, recover: -1, roar: 0, hitAt: bag.hitAt, dead: -1, air: false, rage: false };
  if (act === 'walk' || act === 'run' || act === 'dash') { d.move = 1; d.phase = (q.dist != null ? q.dist / 70 : now * 4) * Math.PI; }
  else if (act === 'attack' || act === 'skill' || act === 'ult') {
    if (fi === 2) { d.windup = Math.min(1, u / 0.35); bag.strikeAt = null; }
    else if (fi === 3) { if (bag.strikeAt == null) bag.strikeAt = now; d.strikeT = now - bag.strikeAt; }
    else if (bag.strikeAt != null) { d.recover = Math.min(1, (now - bag.strikeAt) / 0.4); }
  } else if (act === 'victory') d.roar = 1;
  else if (act === 'downed') d.dead = Math.min(1, (q.t || 0) / 0.6);
  if (fi !== 3 && fi !== 2 && act !== 'attack' && act !== 'skill' && act !== 'ult') bag.strikeAt = null;
  if (q.hurt != null && q.hurt < 0.15 && bag.hurtMark !== Math.floor(now * 4)) { bag.hurtMark = Math.floor(now * 4); d.hitAt = now; }
  const b = assets.bounds(id), rb = assets.bounds(id0), h = o.h || 110;
  const ok = renderRig(ctx, bag, { img: assets.img(id), frame: fi, tpl, key: 'hero_' + setId, drive: d, x, y, scale: (h / Math.max(1, rb.h)) * assets.skinK(`heroes/${heroId}_0`),
    ax: b.footX, ay: b.y + b.h, sx: o.sx || 1, sy: o.sy || 1, flip: !!o.flip, alpha: o.alpha == null ? 1 : o.alpha,
    flash: o.flash || 0, tint: o.tint || null, tintAlpha: o.tintAlpha || 0, worldH: h });
  return ok !== false;
}

export function drawActor(ctx, st, heroId, q, x, y, o = {}) {
  const F = q.F || null;
  // V7 hero mesh rig (data/herorigs.js) for sets without extended frames
  const hrId = setIdFor(heroId), hrT = HERO_RIGS[hrId];
  if (hrT && F && !F.ext && Q.bossRig !== false && drawHeroMesh(ctx, st, hrT, hrId, heroId, q, F, x, y, o)) return F;
  // Rig v2 (src/data/rigs/<setId>.json, PoseStudio): drives EVERY action incl. attacks (strike synced via the clip's
  // 'hit' event at the gameplay progress W). Falls back to the v1 rig / frames when the set has no v2 rig.
  const r2 = rigFor2(setIdFor(heroId));
  if (r2) {
    const act = q.action || (F && F.action) || 'idle', A = ANIMS[act];
    drawActor2(ctx, st, r2, { action: act, now: q.now, dist: q.dist, speed: q.speed, hurt: q.hurt,
      u: q.u != null ? q.u : F && F.u, W: A && A.W, t: q.t != null ? q.t : F && F.t },
    x, y, Object.assign({}, o, { lowq: Q.tier === 'low' || Q.tier === 'potato' }));
    return F;
  }
  const rig = rigFor(heroId);
  if (!rig) { if (F) drawAnim(ctx, F, x, y, o); return F; }
  const now = q.now || 0, dt = st.lastT == null ? 0 : Math.max(0, Math.min(0.1, now - st.lastT));
  st.lastT = now;
  const want = !F || q.action === 'idle' || isMove(q.action);
  const blendT = rig.motion.blend || 0.15;
  st.k = st.k == null ? (want ? 1 : 0) : clamp01(st.k + (want ? 1 : -1) * dt / 0.1);
  const moving = isMove(q.action);
  st.w = st.w == null ? (moving ? 1 : 0) : clamp01(st.w + (moving ? 1 : -1) * dt / blendT);
  // distance-driven phase: planted stance foot (cadence capped, see walkGait)
  const g = walkGait(rig, Math.max(60, q.speed || 0), o.h);
  st.swing = st.swing == null ? g.swing : st.swing + (g.swing - st.swing) * Math.min(1, dt * 8);
  if (q.dist != null) {
    const dd = st.lastDist == null ? 0 : q.dist - st.lastDist;
    st.lastDist = q.dist;
    if (dd > 0 && dd < 200) st.phase = (st.phase || 0) + Math.min(dd / (2 * g.stride), dt * 6);
  } else if (moving) st.phase = (st.phase || 0) + dt * g.stepsPerSec / 2;
  if (!moving && st.w <= 0) st.phase = 0;                     // start every walk from a contact pose
  const sec = !(Q.tier === 'low' || Q.tier === 'potato');
  const pose = rigPose(rig, { w: st.w, phase: st.phase || 0, t: now, swing: st.swing, speedK: Math.min(1.4, (q.speed || 0) / 250), secondary: sec });
  const k = smooth(st.k);
  if (k >= 1 || !F) { drawRig(ctx, rig, pose, x, y, o); return F; }
  if (k <= 0) { drawAnim(ctx, F, x, y, o); return F; }
  // cross-fade (rig <-> frames): the outgoing one stays opaque until the incoming one is half in
  const a = o.alpha == null ? 1 : o.alpha, m = 1 - k;            // m = frames share
  drawRig(ctx, rig, pose, x, y, Object.assign({}, o, { alpha: a * (m < 0.5 ? 1 : 2 * (1 - m)) }));
  drawAnim(ctx, F, x, y, Object.assign({}, o, { alpha: a * Math.min(1, 2 * m) }));
  return F;
}

/** Deterministic preview (studio / GIFs): pose at time T for 'idle' | 'walk' | 'run'.
 *  opts {speed = 200 world px/s, startStop (walk 2 s / idle 1.2 s loop with the eased transitions), secondary}
 *  -> {pose, dist (world px walked, for scrolling ground marks), w} */
export function rigDemo(rig, action, T, opts = {}) {
  const speed = opts.speed || 200, sec = opts.secondary !== false;
  const g = walkGait(rig, speed, 110), speedK = Math.min(1.4, speed / 250);
  if (action === 'idle') return { pose: rigPose(rig, { w: 0, t: T, secondary: sec }), dist: 0, w: 0 };
  if (!opts.startStop) {
    return { pose: rigPose(rig, { w: 1, phase: (T * g.stepsPerSec) / 2, t: T, swing: g.swing, speedK, secondary: sec }), dist: speed * T, w: 1 };
  }
  const per = 3.2, tt = ((T % per) + per) % per, bt = rig.motion.blend || 0.15, dt = 1 / 240;
  let w = 0, phase = 0, dist = Math.floor(T / per) * speed * 2;
  for (let t = 0; t < tt; t += dt) {
    const moving = t < 2;
    w = clamp01(w + (moving ? 1 : -1) * dt / bt);
    const e = smooth(w);
    phase += (dt * g.stepsPerSec / 2) * e; dist += speed * e * dt;
    if (!moving && w <= 0) phase = 0;
  }
  return { pose: rigPose(rig, { w, phase, t: T, swing: g.swing, speedK: speedK * smooth(w), secondary: sec }), dist, w };
}
