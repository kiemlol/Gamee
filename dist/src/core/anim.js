// Smooth hero animation (60 fps) on top of the frame art. Timelines + tuning live in src/data/anims.js.
//   animFrame(heroId, action, t, opts) -> F   resolve the active frame set (assets.skinMap costume aware), sample the
//        action at time t (or progress opts.u for attack/skill/ult) and return
//        F = {img, nextImg, mix, blend, ext, setId, frames, pos, sx, sy, rot, ox, oy, flash, smear, ghosts, ay, tint, tintAlpha}
//        img/nextImg are asset ids; mix 0..1 cross-fades img -> nextImg; ox/oy are fractions of the sprite height and
//        rot is in facing-right space (drawAnim mirrors them).
//   drawAnim(ctx, F, x, y, {h, flip, alpha, tint, tintAlpha, flash, zoom, sx, sy, rot, blend, ghosts, smearTint})
//   flipbookFrame(...)  the ORIGINAL 4-frame flipbook look (studio side-by-side comparison)
//   actionU(action, act) / demoSample(action, time) progress helpers (in-game sync / studio + GIF demo loops)
// Extended (Codex) frames: assets/img/anim/<setId>/<action>_0..7; fallback = heroes/<hero>_0..3 + synthesized motion.
// Low / Potato graphics: no cross-fade (one sprite per frame), motion is kept.
import { assets } from './assets.js';
import { drawSprite } from './render.js';
import { Q } from './quality.js';
import { ANIMS, SET_TUNE, SET_ALIAS } from '../data/anims.js';

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (k) => k * k * (3 - 2 * k);
const EASE = {
  lin: (k) => k, in: (k) => k * k * k, out: (k) => 1 - (1 - k) * (1 - k) * (1 - k), io: smooth,
};
const setCache = new Map();   // 'set/action' -> [ids] | null

/** Extended frame ids for a set + action, or null. */
export function extFrames(setId, action) {
  const key = setId + '/' + action;
  let f = setCache.get(key);
  if (f === undefined) {
    f = [];
    for (let i = 0; i < 16; i++) {
      const id = `anim/${setId}/${action}_${i}`;
      if (assets.known(id)) f.push(id); else break;   // a lazy costume's walk counts once its pack has loaded
    }
    if (f.length < 2) f = null;
    setCache.set(key, f);
  }
  return f;
}
export function clearAnimCache() { setCache.clear(); }
assets.onLazyLoaded.push(clearAnimCache);   // LAZY SKINS: re-resolve frame sets when a costume pack arrives

/** Active set id for a hero: '<hero>_<skin>' for a costume, '<hero>' for the default art (skin = assets.skinMap). */
export function setIdFor(heroId, skin) {
  if (skin === undefined) skin = assets.skinMap[heroId];
  return skin && skin !== 'default' ? `${heroId}_${skin}` : heroId;
}
/** Extended frames for the hero's active set incl. SET_ALIAS inheritance -> {setId, frames} | null. */
export function resolveExt(heroId, extAction, skin) {
  const base = setIdFor(heroId, skin);
  for (const sid of SET_ALIAS[base] || [base]) {
    const f = extFrames(sid, extAction);
    if (f) return { setId: sid, frames: f };
  }
  return null;
}
/** Does the hero's active art have extended frames for this action ('idle' | 'walk' | 'run' | 'attack' or an ANIMS action)? */
export function hasExtended(heroId, action, skin) {
  const A = ANIMS[action];
  return !!resolveExt(heroId, A ? A.ext : action, skin);
}
/** The movement action for a hero: 'walk' when its set has walk frames, else 'run'. */
export function moveAction(heroId, skin) { return resolveExt(heroId, 'walk', skin) ? 'walk' : 'run'; }
/** Seconds per loop of a 'loop' action (walk / run: at RUN_REF_SPEED), for previews. */
export function loopCycle(heroId, action, opts = {}) {
  const A = ANIMS[action];
  const r = opts.fallback ? null : resolveExt(heroId, A.ext, opts.skin);
  if (!r) return action === 'idle' ? 1 / (A.motion.breatheHz || 0.55) : (A.fb.seq.length / A.fb.fps) * 2;
  const t = (SET_TUNE[r.setId] || {})[action] || {}, n = r.frames.length;
  return t.cycle || A.cycle || n / (t.fps || A.fps || 8);
}
function fbFrames(heroId) {
  const p = `heroes/${heroId}_`;
  return [p + 0, p + 1, p + 2, p + 3];
}

/** Evaluate timeline keys at u: {a, b, mix, blend} (ext: walks through intermediate frames; fallback: direct pairs). */
function evalKeys(keys, u, sequential) {
  let i = 1;
  while (i < keys.length - 1 && u > keys[i][0]) i++;
  const k0 = keys[i - 1], k1 = keys[i];
  const du = k1[0] - k0[0], e = k1[2] || 'lin';
  let k = du > 0 ? clamp01((u - k0[0]) / du) : 1;
  if (e === 'snap') return { pos: k1[1], blend: false };
  if (e === 'hold') return { pos: k < 1 ? k0[1] : k1[1], blend: false };
  k = (EASE[e] || EASE.lin)(k);
  if (sequential) return { pos: k0[1] + (k1[1] - k0[1]) * k, blend: true };
  return { a: k0[1], b: k1[1], mix: k0[1] === k1[1] ? 0 : k, blend: true };
}

/** Hold the pose for (1 - w) of the frame interval, then ease into the next one over w. */
const blendCurve = (f, w) => (w <= 0 ? 0 : smooth(clamp01((f - (1 - w)) / w)));

/** Progress u (0..1) of a player's act {t, wind, hold} for an 'action' timeline (strike lands at u = W). */
export function actionU(action, act) {
  const W = (ANIMS[action] || ANIMS.attack).W;
  if (act.t < act.wind) return W * clamp01(act.t / Math.max(0.001, act.wind));
  return W + (1 - W) * clamp01((act.t - act.wind) / Math.max(0.001, act.hold));
}

/** Demo loop for previews: -> {action, t, u, cycle} at preview time `time` (attack-like actions idle in between). */
export function demoSample(action, time, timing) {
  const A = ANIMS[action];
  const d = Object.assign({}, A.demo || {}, timing || {});
  if (A.mode === 'loop') return { action, t: time };
  if (A.mode === 'cycle') return { action, t: time, cycle: A.dur };
  if (A.mode === 'once') {
    const cyc = A.dur + (d.gap || 0.5) + (action === 'downed' ? 1 : 0);
    const tt = time % cyc;
    return { action, t: tt, cycle: cyc };
  }
  const wind = d.wind || 0.14, hold = d.hold || 0.3, cyc = wind + hold + (d.gap || 0.4);
  const tt = time % cyc;
  if (tt >= wind + hold) return { action: 'idle', t: time, cycle: cyc, rest: true };
  return { action, t: tt, u: actionU(action, { t: tt, wind, hold }), cycle: cyc };
}

/**
 * Sample an action. opts: {u (action progress), skin (override costume), fallback (force the 4-frame synth),
 * noLean (in-game lean comes from velocity)}.
 */
export function animFrame(heroId, action, t = 0, opts = {}) {
  const A = ANIMS[action] || ANIMS.idle;
  const M = A.motion || {};
  const R = opts.fallback ? null : resolveExt(heroId, A.ext, opts.skin);
  const ext = !!R, setId = R ? R.setId : setIdFor(heroId, opts.skin);
  const frames = R ? R.frames : fbFrames(heroId);
  const tune = (ext && SET_TUNE[setId]) || {};
  const at = tune[action] || tune[A.ext] || {};
  // normalized extended pose (0..1 over the canonical 8 poses) -> fractional frame index of this set
  const poseF = (p) => {
    const ps = at.poses;
    if (!ps) return p * (frames.length - 1);
    const x = Math.max(0, Math.min(1, p)) * (ps.length - 1), i = Math.min(ps.length - 2, Math.floor(x));
    return ps[i] + (ps[i + 1] - ps[i]) * (x - i);
  };
  const F = { action, img: frames[0], nextImg: null, mix: 0, blend: true, ext, setId: ext ? setId : null, frames, pos: 0,
    sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, flash: 0, smear: 0, ghosts: 0, ay: 1, tint: null, tintAlpha: 0,
    // rel sets (new-rules walks): scale is relative to the idle art, so apply the costume's EYE-LINE multiplier too (idle gets it via skinK)
    scaleK: (tune.scale || 1) * (tune.rel ? ((assets.skinScale && assets.skinScale[setId]) || 1) : 1) };
  const set = (a, b, mix, blend = true) => {
    F.img = frames[Math.max(0, Math.min(frames.length - 1, a))];
    F.nextImg = b == null || b === a ? null : frames[Math.max(0, Math.min(frames.length - 1, b))];
    F.mix = F.nextImg ? mix : 0; F.blend = blend; F.pos = a + (F.nextImg ? mix : 0);
  };
  const setPos = (pos, blend) => {
    const i = Math.floor(pos + 1e-6), m = pos - i;
    set(i, m > 1e-4 ? i + 1 : null, m, blend);
  };
  const u = opts.u != null ? clamp01(opts.u) : null;

  if (A.mode === 'loop') {
    const fps = ext ? frames.length / loopCycle(heroId, action, opts) : A.fb.fps;
    const seq = ext ? frames.map((_, i) => i) : A.fb.seq;
    const n = seq.length, p = Math.max(0, t) * fps, i = Math.floor(p) % n, f = p - Math.floor(p);
    const w = ext ? (at.blend != null ? at.blend : A.blend) : (A.fb.blend != null ? A.fb.blend : A.blend);   // SET_TUNE[set][action].blend: drawn frames want little cross-fade
    if (n > 1) set(seq[i], seq[(i + 1) % n], blendCurve(f, w)); else set(seq[0], null, 0);
    if (action === 'idle') {
      const ph = t * (M.breatheHz || 0.55) * TAU, b = Math.sin(ph), amp = ext ? M.extBreathe : M.breathe;
      F.sy = 1 + b * amp; F.sx = 1 - b * amp * 0.65; F.rot = ext ? 0 : Math.sin(ph * 0.5) * (M.sway || 0);
    } else {
      // walk / run: one footfall per fallback frame / per half extended cycle
      const steps = ext ? p / (n / 2) : p, s = Math.abs(Math.sin(steps * Math.PI));
      const c = (1 - s) * (1 - s);
      const eb = ext && at.extBounce != null ? at.extBounce : (ext ? M.extBounce : M.bounce), ct = at.contact != null ? at.contact : M.contact;   // per-set: art that bobs on its own
      F.oy = -s * eb;
      F.sy = 1 - c * ct + s * 0.015; F.sx = 1 + c * ct * 0.8;
      if (!opts.noLean) F.rot = M.lean || 0;
    }
  } else if (A.mode === 'action' || A.mode === 'cycle') {
    const uu = A.mode === 'cycle' ? (Math.max(0, t) / A.dur) % 1 : (u != null ? u : clamp01(t));
    const r = evalKeys(ext ? A.keys : A.fbKeys, uu, ext);
    if (r.pos != null) setPos(ext ? poseF(r.pos) : r.pos, r.blend); else set(r.a, r.b, r.mix, r.blend);
    if (A.mode === 'action') {
      const W = A.W;
      if (uu < W) {
        const k = EASE.in(uu / W);
        F.sx = 1 + M.anticip * k; F.sy = 1 - M.anticip * k; F.ox = -M.lunge * 0.6 * k; F.rot = -0.04 * k;
      } else {
        const q = (uu - W) / (1 - W), e = (1 - q) * (1 - q);
        F.sx = 1 + M.punch * e; F.sy = 1 - M.punch * 0.45 * e; F.ox = M.lunge * e; F.rot = 0.05 * e;
        F.smear = q < 0.28 ? (1 - q / 0.28) * (M.smear || 0) : 0;
      }
      if (M.rise) F.oy = -M.rise * Math.sin(uu * Math.PI);
      if (action === 'ult' && uu < W) F.flash = 0.25 * (uu / W) * (0.5 + 0.5 * Math.sin(uu * 60));
    } else {
      // victory: crouch, hop with a cheer, squash on landing
      const j = uu < 0.55 ? Math.sin((uu / 0.55) * Math.PI) : 0;
      F.oy = -M.hop * j;
      if (uu < 0.08) { const k = 1 - uu / 0.08; F.sy = 1 - 0.07 * (1 - k); F.sx = 1 + 0.06 * (1 - k); }
      else if (uu >= 0.55 && uu < 0.72) { const k = 1 - (uu - 0.55) / 0.17; F.sy = 1 - 0.09 * k; F.sx = 1 + 0.08 * k; }
      else if (j > 0) { F.sy = 1 + 0.05 * j; F.sx = 1 - 0.035 * j; }
      F.rot = Math.sin(uu * TAU) * M.cheer * 0.5;
    }
  } else {
    // 'once' actions: dash / hurt / downed
    const uu = u != null ? u : clamp01(t / A.dur);
    set(ext ? Math.round(poseF(A.extPos)) : A.fbPos, null, 0);
    if (action === 'dash') {
      const k = Math.sin(Math.min(1, uu * 1.4) * Math.PI * 0.5) * (1 - Math.max(0, uu - 0.75) * 2.5);
      F.sx = 1 + M.stretch * k; F.sy = 1 - M.stretch * 0.6 * k; F.rot = M.tilt * k; F.ghosts = M.ghosts * (uu < 0.95 ? 1 : 0);
    } else if (action === 'hurt') {
      const k = 1 - EASE.out(uu);
      F.rot = -M.recoil * k * Math.cos(uu * 9) ** 2; F.ox = -M.knock * k;
      F.sx = 1 + 0.08 * k; F.sy = 1 - 0.06 * k;
      F.flash = uu < 0.45 ? M.flash * (1 - uu / 0.45) ** 2 : 0;
      F.tint = '#ff3a3a'; F.tintAlpha = 0.35 * k;
    } else if (action === 'downed') {
      const k = EASE.out(clamp01(t / A.dur));
      F.ay = 0.5; F.rot = -Math.PI / 2 * k;
      F.oy = -(0.09 * k + (1 - k) * 0.4);
      F.tint = '#5a5a72'; F.tintAlpha = 0.62 * k;
      if (k >= 1) { const b = Math.sin(t * 2.2); F.sy = 1 + b * M.breathe; }
    }
  }
  if (!F.blend || !F.nextImg) { if (F.mix >= 0.5 && F.nextImg) F.img = F.nextImg; F.nextImg = null; F.mix = 0; }
  F.t = t; F.u = u;   // sample time / action progress (rig v2 maps these to its clips)
  return F;
}

/** The ORIGINAL look: 4-frame flipbook + the old procedural bob (studio comparison only). */
export function flipbookFrame(heroId, action, t = 0, opts = {}) {
  const A = ANIMS[action] || ANIMS.idle, frames = fbFrames(heroId);
  const F = { img: frames[0], nextImg: null, mix: 0, blend: false, ext: false, setId: null, frames, pos: 0,
    sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, flash: 0, smear: 0, ghosts: 0, ay: 1, tint: null, tintAlpha: 0, scaleK: 1 };
  const f = (i) => { F.img = frames[i]; F.pos = i; };
  if (action === 'idle') { const b = Math.sin(t * 3.4); F.sy = 1 + b * 0.028; F.sx = 1 - b * 0.018; }
  else if (action === 'run' || action === 'walk') {
    const p = t * 8; f(Math.floor(p) % 2);
    const ph = p * Math.PI; F.oy = -Math.abs(Math.sin(ph)) * 0.064; F.sy = 1 + Math.cos(ph * 2) * 0.025; F.sx = 1 - Math.cos(ph * 2) * 0.02; F.rot = 0.07;
  } else if (A.mode === 'action') {
    const u = clamp01(opts.u != null ? opts.u : t), W = A.W;
    if (u < W) { f(2); const k = u / W; F.sx = 1 + 0.07 * k; F.sy = 1 - 0.07 * k; F.ox = -0.027 * k; }
    else { f(3); const k = 1 - (u - W) / (1 - W); F.sx = 1 + 0.07 * k; F.sy = 1 - 0.03 * k; F.ox = 0.045 * k; }
  } else if (action === 'dash') { f(1); F.sx = 1.14; F.sy = 0.9; F.rot = 0.14; F.ghosts = 3; }
  else if (action === 'hurt') { const k = Math.max(0, 1 - t / 0.16); F.sx = 1 + 0.08 * k; F.sy = 1 - 0.06 * k; F.ox = -0.036 * k; F.flash = t < 0.1 ? 0.85 : 0; }
  else if (action === 'downed') { const k = clamp01(t / 0.25); F.ay = 0.5; F.rot = -Math.PI / 2 * k; F.oy = -(0.09 * k + (1 - k) * 0.4); F.tint = '#5a5a72'; F.tintAlpha = 0.62; }
  else if (action === 'victory') { const u = (t / A.dur) % 1; f(u < 0.25 ? 0 : 3); F.oy = -Math.max(0, Math.sin(u * Math.PI * 2)) * 0.2; }
  return F;
}

/** Px-per-content-height scale for an extended frame list (frame 0 of the action is the size reference). */
function extScale(F, h) {
  const b = assets.bounds(F.frames[0]);
  return (h / Math.max(1, b.h)) * F.scaleK;
}

/** Draw a sampled frame at feet (x, y). Cross-fade = two sprites; skipped on Low / Potato quality (o.blend false). */
export function drawAnim(ctx, F, x, y, o = {}) {
  const h = o.h || 110, flip = !!o.flip, dir = flip ? -1 : 1;
  const sx = F.sx * (o.sx || 1), sy = F.sy * (o.sy || 1), rot = F.rot * dir + (o.rot || 0);
  const px = x + F.ox * h * dir, py = y + F.oy * h;
  const alpha = o.alpha == null ? 1 : o.alpha;
  const flash = Math.max(o.flash || 0, F.flash || 0);
  let tint = o.tint || null, tintAlpha = o.tintAlpha == null ? 0.35 : o.tintAlpha;
  if (!tint && F.tint) { tint = F.tint; tintAlpha = F.tintAlpha; }
  const base = { flip, rot, zoom: o.zoom || 1, ay: F.ay, tint, tintAlpha };
  if (F.ext) base.scale = extScale(F, h); else base.h = h;
  const one = (id, a, extra) => drawSprite(ctx, id, px + ((extra && extra.dx) || 0), py,
    Object.assign({}, base, { sx: sx * ((extra && extra.kx) || 1), sy, alpha: a, flash }, extra && extra.over));
  // afterimages (dash) / strike smear: drawn behind the body
  const ghosts = o.ghosts === false ? 0 : F.ghosts | 0;
  for (let i = ghosts; i >= 1; i--) {
    one(F.img, alpha * 0.42 * (1 - (i - 1) / ghosts), { dx: -dir * i * h * 0.17, over: { tint: o.smearTint || '#bfe4ff', tintAlpha: 0.75, flash: 0 } });
  }
  if (F.smear > 0.02 && o.smear !== false) {
    const s = Math.min(1, F.smear);
    one(F.img, alpha * 0.36 * s, { dx: -dir * h * 0.14 * s, kx: 1 + 0.32 * s, over: { tint: o.smearTint || '#ffffff', tintAlpha: 0.8, flash: 0 } });
  }
  const blend = F.nextImg && F.mix > 0 && (o.blend != null ? o.blend : !(Q.tier === 'low' || Q.tier === 'potato'));
  if (!blend) { one(F.nextImg && F.mix >= 0.5 ? F.nextImg : F.img, alpha); return; }
  // A stays opaque while B fades in on top, then A fades out: no see-through body, no pop at either end
  const m = F.mix;
  one(F.img, alpha * (m < 0.5 ? 1 : 2 * (1 - m)));
  one(F.nextImg, alpha * Math.min(1, 2 * m));
}
