// Graphics quality: presets + individual effect settings (saved in game.save.settings), turned into one live
// object `Q` that the renderers read every frame (no settings lookups in hot loops). Node-safe, no DOM.
//   settings.quality     'high' | 'medium' | 'low' | 'potato' | 'custom' (custom = a toggle was changed by hand)
//   settings.particles   0..1   particle amount (emission multiplier; also sets the hard particle cap)
//   settings.fxOpacity   0.3..1 dims flashy effects (additive particles, glows, slashes / rings, screen flashes)
//   settings.glow        bool   lighting glow layer (additive light blobs + world glow() halos); the day/night tint stays
//   settings.weather     bool   biome weather + ambient motes / embers / mist
//   settings.dmgNumbers  'all' | 'crits' | 'off'   (crits: only crits + heals; off: no numbers, word labels stay)
//   (no critStyle / hpStyle / summonHpStyle settings any more: the Critical Display and HP / Summon Bar Style options
//    were removed; basic-attack crits always use the CRITICAL! badge, HP bars are fixed in hud_hpbar.js. normalize()
//    strips those keys from old saves.)
//   settings.bubbles     bool   speech + emote bubbles
//   settings.hitstop     bool   hit-stop freeze frames on big hits
//   settings.renderScale 1 | 0.75 | 0.5  internal canvas resolution (engine.resize)
//   settings.shake       bool   (camera.js, unchanged)
//   settings.bossRig     bool   boss auto-rig mesh animation (src/core/bossrig.js); off = classic frame swap + squash
//   settings.shader      0..1   WebGL map shader + post-process strength (core/gl_post.js; 0 = off; no-op on Canvas2D)
//   settings.fps         60 | 120  frame-rate cap (engine loop; updates stay fixed 60 Hz, 120 renders interpolated frames)
//   settings.showFps     bool   small FPS counter in the corner (engine.render)
export const QUALITY_IDS = ['high', 'medium', 'low', 'potato'];
export const PRESETS = {
  high: { particles: 1, fxOpacity: 1, glow: true, weather: true, dmgNumbers: 'all', renderScale: 1, bossRig: true, shader: 1 },
  medium: { particles: 0.6, fxOpacity: 0.9, glow: true, weather: true, dmgNumbers: 'all', renderScale: 1, bossRig: true, shader: 0.7 },
  low: { particles: 0.3, fxOpacity: 0.75, glow: false, weather: false, dmgNumbers: 'crits', renderScale: 0.75, bossRig: true, shader: 0 },
  potato: { particles: 0.1, fxOpacity: 0.6, glow: false, weather: false, dmgNumbers: 'off', renderScale: 0.5, bossRig: false, shader: 0 },
};
/** Per-tier limits that are not user-visible sliders (lights kept per frame, lighting buffer scale, LOD). */
const TIER = {
  high: { maxLights: 160, lightScale: 0.5, lod: 0 },
  medium: { maxLights: 72, lightScale: 0.5, lod: 1 },
  low: { maxLights: 40, lightScale: 0.35, lod: 2 },
  potato: { maxLights: 20, lightScale: 0.25, lod: 3 },
};
export const DEFAULTS = Object.assign({ quality: 'high', bubbles: true, hitstop: true, fps: 60, showFps: false }, PRESETS.high);
export const FPS_CAPS = [30, 60, 120];   // 30: phones (steady 30 renders, the game itself still updates 60 times a second)
export const RENDER_SCALES = [1, 0.75, 0.5];
export const DMG_MODES = ['all', 'crits', 'off'];

/** Live values (read by particles / lighting / fx / world / engine). */
export const Q = {
  particles: 1, maxParticles: 2400, fxOpacity: 1, glow: true, weather: true, dmgNumbers: 'all', critStyle: 'new', bubbles: true,
  hitstop: true, renderScale: 1, bossRig: true, maxLights: 160, lightScale: 0.5, lod: 0, tier: 'high',
  post: 1,           // map shader / post-process strength 0..1 (WebGL only)
  fps: 60, showFps: false,
  fxA: 1,            // alpha multiplier for flashy effects; = fxOpacity while the world renders, 1 elsewhere (menus)
  inWorld: false,    // set by world.render (glow() halos obey the Glow toggle only inside rooms)
  fxStep: 1,         // skill fx: draw every Nth mote / trail piece (world.render: by Particles + unit count, user 2026-11-10 "ลดรายละเอียดตอนตัวเยอะ")
  version: 0,        // bumps on every apply (caches can watch it)
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Fill missing keys with defaults (old saves). Returns settings. */
export function normalize(s) {
  if (!s) return s;
  // saves from before the map shader: take the value of their preset (Low / Potato stay shader-free)
  if (s.shader === undefined && PRESETS[s.quality]) s.shader = PRESETS[s.quality].shader;
  for (const k in DEFAULTS) if (s[k] === undefined) s[k] = DEFAULTS[k];
  if (!QUALITY_IDS.includes(s.quality) && s.quality !== 'custom') s.quality = 'high';
  s.particles = clamp(+s.particles || 0, 0, 1);
  s.fxOpacity = clamp(+s.fxOpacity || 0.3, 0.3, 1);
  if (!RENDER_SCALES.includes(+s.renderScale)) s.renderScale = 1; else s.renderScale = +s.renderScale;
  if (!DMG_MODES.includes(s.dmgNumbers)) s.dmgNumbers = 'all';
  s.shader = clamp(+s.shader || 0, 0, 1);
  s.fps = +s.fps === 120 ? 120 : +s.fps === 30 ? 30 : 60;
  s.showFps = !!s.showFps;
  // removed player options: Critical Display (always the new badge) and HP / Summon Bar Style (fixed looks in
  // hud_hpbar.js) -- drop the keys so an old save cannot keep Classic crits or another bar look
  delete s.critStyle; delete s.hpStyle; delete s.summonHpStyle; delete s.hpStyleRev;
  return s;
}
/** Copy a preset's values into settings (quality = id) and apply. */
export function applyPreset(s, id) {
  const P = PRESETS[id];
  if (!P || !s) return s;
  Object.assign(s, P);
  s.quality = id;
  applyQuality(s);
  return s;
}
/** Which preset the current values match ('custom' if none). */
export function matchPreset(s) {
  for (const id of QUALITY_IDS) {
    const P = PRESETS[id];
    let ok = true;
    for (const k in P) if (s[k] !== P[k]) { ok = false; break; }
    if (ok) return id;
  }
  return 'custom';
}
/** Recompute Q from settings (call after any change; engine calls it at start). */
export function applyQuality(s) {
  if (!s) return Q;
  normalize(s);
  const tierId = s.quality !== 'custom' ? s.quality : s.particles >= 0.8 ? 'high' : s.particles >= 0.45 ? 'medium' : s.particles >= 0.2 ? 'low' : 'potato';
  const T = TIER[tierId] || TIER.high;
  Q.tier = tierId;
  Q.particles = s.particles;
  Q.maxParticles = Math.round(120 + 2280 * s.particles);
  Q.fxOpacity = s.fxOpacity;
  Q.glow = s.glow !== false;
  Q.weather = s.weather !== false;
  Q.dmgNumbers = s.dmgNumbers;
  Q.critStyle = 'new';   // fixed (the Classic option was removed)
  Q.bubbles = s.bubbles !== false;
  Q.hitstop = s.hitstop !== false;
  Q.renderScale = s.renderScale;
  Q.bossRig = s.bossRig !== false;
  Q.post = s.shader; Q.fps = s.fps; Q.showFps = s.showFps;
  Q.maxLights = T.maxLights; Q.lightScale = T.lightScale; Q.lod = T.lod;
  Q.phoneLight = !!s.phoneLight;   // also: no full-screen vignette (render.js) - one whole screen less to paint each frame (2026-11-10)
  if (s.phoneLight) Q.lightScale = Math.min(Q.lightScale, 0.25);   // phones (core/touch.js phoneGraphics): the day / night tint layer at a quarter size
  Q.version++;
  return Q;
}
