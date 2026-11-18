// PERF GUARD (user 2026-11-07 "ในแทบเล็ตยังกระตุกอยู่เลย มันก็ต้องแก้ ไม่ว่าจะเวลาเท่าไหร่ fps 4 เอง"):
//   1) AUTO QUALITY - phones / tablets: the graphics ladder below (best picture on a strong device, lightest on a weak one).
//   2) REPORT - once a minute (and 15 s after a scene opens) an online player sends what the device is and how it runs
//      (POST /api/perf: device kind, screen, renderer, GPU name, FPS, scene, graphics level) - no save data, no account data.
//      The GM reads them with GET /api/gm/perf (server/online.mjs). This is how a slow tablet / phone is found and fixed.
import { assets } from '../core/assets.js';   // (report: sprite bounds scans + family packs fetched since the last report)

// GRAPHICS LADDER (user 2026-11-10 "ถ้าเครื่องแรง ระบบควรปรับกราฟฟิกให้สุดเลยจะได้สวยงาม ไม่งั้นมันมัวมาก ถ้าเครื่องอ่อนก็ปรับต่ำ"): phones and
// tablets move along 5 levels, 0 = the best picture ... 4 = the lightest. A device starts at level 2 (the old phone set), climbs one level
// after ~20 s steady at its frame cap and drops one level after ~6 s slow. A level it climbed to and could not hold for 15 s is its
// ceiling from then on (settings.gfxCeil). The level is settings.gfxLv; a player who set graphics by hand in Options (gfxByUser) is left alone.
// lowK = the fight drawn at that share of the canvas (gl2d beginLow, WebGL only; 0 = full size).
export const LADDER = [
  { renderScale: 1, glow: true, weather: true, particles: 1, shader: 0.7, bossRig: true, dmgNumbers: 'all', phoneLight: false, lowK: 0 },
  { renderScale: 1, glow: true, weather: true, particles: 0.6, shader: 0, bossRig: true, dmgNumbers: 'all', phoneLight: false, lowK: 0 },
  { renderScale: 0.75, glow: false, weather: false, particles: 0.25, shader: 0, bossRig: false, dmgNumbers: 'all', phoneLight: true, lowK: 0 },
  { renderScale: 0.75, glow: false, weather: false, particles: 0.2, shader: 0, bossRig: false, dmgNumbers: 'all', phoneLight: true, lowK: 0.6 },
  { renderScale: 0.5, glow: false, weather: false, particles: 0.1, shader: 0, bossRig: false, dmgNumbers: 'crits', phoneLight: true, lowK: 0.6 },
];
const WATCH = new Set(['room', 'hub']);
// (2026-11-10 tablet: one heavy moment took it from level 1 to 4 in 6 s - a drop every 3 s - and a climb was "held" after only 15 s.
//  A drop now waits 8 s for the next, and a level that cannot hold 40 s after a climb becomes the ceiling.)
const UP_AFTER = 40, UP_GAP_MS = 20000, DOWN_GAP_MS = 8000, BOUNCE_MS = 40000;
/** The level of this device now (the old autoLevel 0-3 of 2026-11-07..10 maps to 2 / 2 / 2 / 4). */
export function gfxLevel(s) {
  if (Number.isInteger(s.gfxLv)) return Math.max(0, Math.min(LADDER.length - 1, s.gfxLv));
  return (+s.autoLevel || 0) >= 3 ? 4 : 2;
}
/** Put level n on the settings (and the live drawing). */
export function setGfxLevel(game, n) {
  const s = game.settings, L = LADDER[n];
  Object.assign(s, L, { fps: Math.min(+s.fps || 30, 30) }); delete s.lowK;   // (lowK lives on the drawing context, not in the save)
  s.gfxLv = n; s.quality = 'custom'; delete s.autoLevel;
  const c = game.ctx;
  if (c && c.isGL && !c.lowKForced) c.lowK = L.lowK;
  // full-size pictures on the 2 best levels, half-size from level 2 down (gl2d halfSize); a change sends every picture again
  if (c && c.isGL && !c.texHalfForced && c.texHalf !== (n >= 2)) { c.texHalf = n >= 2; if (c.dropTextures) c.dropTextures(); }
  if (game.applySettings) game.applySettings();
  if (game.persist) game.persist();
}

/** Save (this browser + the server), then reload with the new renderer. */
async function reloadFor(game, why) {
  try { if (game.persist) game.persist(); const C = await import('./cloud_save.js'); if (C.cloudOn && C.cloudOn()) await C.syncNow(game); if (C.noteExit) C.noteExit(game, why); } catch (e) { /* reload anyway */ }
  if (globalThis.location) globalThis.location.reload();
}
const cmp = { n: 0, sum: 0 };
let switching = false;
// v3 (2026-11-10): judged again once the sprite scans were gone (bounds.json) - the v2 trial measured WebGL during a scan storm.
// WebGL's score is now its average over the last ~15 s, not the one slow sample at the moment of the switch.
const RENDERER_V = 3;
const recent = [];

export function installPerfGuard(game) {
  if (!game || typeof window === 'undefined') return;
  let low = 0, high = 0, lastStep = 0, lastUp = -1e9, upTo = -1, sceneAt = 0, started = false;
  game.onScene && game.onScene(() => { low = 0; high = 0; sceneAt = performance.now(); setTimeout(() => report(game), 15000); });
  game.fpsWatch = (fps) => {
    if (game.device === 'pc') return;   // user 2026-11-09: PC stays on the best graphics, only Options changes them
    const s = game.settings;
    if (!s) return;
    // (2026-11-10 tablet reports: a picture setting changed in Options stopped the ladder for good, so a heavy late stage stayed at full
    //  resolution and fell to 13 FPS. The user wants the device to decide: the ladder always runs on phones / tablets, from the level nearest
    //  to what was picked.)
    if (!started) {
      started = true;
      // RENDERER RETRY (v2): the switch to Canvas2D was judged while WebGL still lost frames to the old 30 FPS rule and had none of the
      // 2026-11-10 speed-ups - a device moved to Canvas2D that way goes back to WebGL once and is judged again
      if (s.rendererV !== RENDERER_V) {
        s.rendererV = RENDERER_V;
        if (!s.rendererByUser && s.rendererTried) { delete s.rendererTried; delete s.glFps; if (game.renderer === 'canvas') s.rendererWant = 'webgl'; }
      }
      setGfxLevel(game, gfxLevel(s));   // the level (and the fight's draw size) of this device from the first frame
    }
    if (document.hidden || !WATCH.has(game.sceneName) || performance.now() - sceneAt < 4000) { low = 0; high = 0; return; }
    const cap = Math.min(game.fpsCap || 60, 60), t = performance.now(), lv = gfxLevel(s), ceil = Math.max(0, +s.gfxCeil || 0);
    low = fps < cap * 0.6 ? low + (fps < cap * 0.35 ? 3 : 1) : fps >= cap * 0.8 ? 0 : Math.max(0, low - 1);   // very slow counts 3 times: ~2 s instead of ~6 s (2026-11-08); smooth again = the slow count is over (a past dip no longer pushes a later drop)
    high = fps >= cap * 0.92 ? high + 1 : 0;
    recent.push(fps); if (recent.length > 30) recent.shift();   // ~15 s of samples (renderer trial)
    // slow while the picture settings are NOT those of this level (changed in Options, 2026-11-10 tablet: level 4 with 100 % resolution
    // at 5-9 FPS - already the lowest level, so nothing was ever stepped): put the level's own settings back first
    const L0 = LADDER[lv], drift = Object.keys(L0).some((k) => k !== 'lowK' && s[k] !== L0[k]);
    if (low >= 12 && drift && t - lastStep > DOWN_GAP_MS) {
      setGfxLevel(game, lv);
      low = 0; high = 0; lastStep = t;
      console.info('[perf] frame rate low with settings off the ladder: level ' + lv + ' put back');
      report(game, 'reset');
    } else if (low >= 12 && lv < LADDER.length - 1 && t - lastStep > DOWN_GAP_MS) {   // ~6 s slow: one level lighter
      if (upTo === lv && t - lastUp < BOUNCE_MS) s.gfxCeil = lv + 1;   // climbed here and could not hold it
      setGfxLevel(game, lv + 1);
      low = 0; high = 0; lastStep = t;
      console.info('[perf] frame rate low (' + fps + ' / ' + cap + '): graphics level ' + (lv + 1));
      report(game, 'down');
    } else if (high >= UP_AFTER && lv > ceil && game.sceneName === 'room' && t - lastStep > UP_GAP_MS && t - lastUp > UP_GAP_MS) {   // ~20 s at the cap IN A FIGHT: one level prettier (2026-11-10: the light camp climbed it to level 1, then the first fight fell apart)
      setGfxLevel(game, lv - 1);
      upTo = lv - 1; lastUp = t; high = 0; low = 0;
      console.info('[perf] steady at the cap: graphics level ' + (lv - 1));
      report(game, 'up');
    }
    // 2026-11-10 (Galaxy Tab A11 still 4 FPS with every step taken): at the lightest level and still slow, try the browser's own Canvas2D
    // renderer instead of WebGL, measure it and keep whichever ran faster on this device. The switch needs a reload: it waits for the camp.
    if (gfxLevel(s) >= LADDER.length - 1 && low >= 12 && game.renderer === 'webgl' && !s.rendererTried && !s.rendererByUser && t - lastStep > DOWN_GAP_MS) { s.rendererWant = 'canvas'; s.glFps = Math.round(recent.reduce((a, b) => a + b, 0) / Math.max(1, recent.length)); low = 0; lastStep = t; }
    if (s.rendererTried === 'canvas' && game.renderer === 'canvas') {   // judge Canvas2D against what WebGL did
      cmp.n++; cmp.sum += fps;
      if (cmp.n >= 30) { const avg = cmp.sum / cmp.n; if (avg < (+s.glFps || 0) * 1.15) { s.rendererTried = 'webgl kept'; s.rendererWant = 'webgl'; } else { s.rendererTried = 'canvas kept'; if (game.persist) game.persist(); } report(game, 'renderer ' + Math.round(avg) + ' vs ' + s.glFps); }
    }
    if (s.rendererWant && !game.run && game.sceneName === 'hub' && !switching) {
      switching = true;
      const to = s.rendererWant; delete s.rendererWant; s.renderer = to; if (to === 'canvas') s.rendererTried = 'canvas';
      reloadFor(game, 'renderer-' + to);
    }
  };
  setInterval(() => report(game), 60000);
}

const longTasks = { ms: 0, n: 0, since: typeof performance !== 'undefined' ? performance.now() : 0 };
try { if (typeof PerformanceObserver !== 'undefined' && (PerformanceObserver.supportedEntryTypes || []).includes('longtask')) new PerformanceObserver((l) => { for (const e of l.getEntries()) { longTasks.ms += e.duration; longTasks.n++; } }).observe({ type: 'longtask', buffered: false }); } catch (e) { /* not on this browser */ }
let gpuName = null;
function gpu(game) {
  if (gpuName !== null) return gpuName;
  gpuName = '';
  try {
    const gl = game.ctx && game.ctx.gl ? game.ctx.gl : document.createElement('canvas').getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    gpuName = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').slice(0, 120) : '';
  } catch (e) { gpuName = ''; }
  return gpuName;
}
async function report(game, why = 'tick') {
  try {
    if (document.hidden || !WATCH.has(game.sceneName)) return;
    const O = await import('./online.js');
    if (!O.online || !O.online.token) return;
    const s = game.settings || {}, v = game.view || {}, P = game.perfAcc || {};
    game.perfAcc = { u: 0, r: 0, n: 0, steps: 0, frames: 0, ft: 0, w: 0, loop: 0 };
    // 2026-11-10 (tablet: ~8 ms of game work a frame but 10-21 FPS): how the browser's frames really come, and how long other work
    // (long tasks: anything over 50 ms on the main thread - timers, messages, decoding, garbage collection) held the page
    const G = (P.gaps || []).slice().sort((a, b) => a - b), pc = (q) => (G.length ? G[Math.min(G.length - 1, Math.floor(G.length * q))] : 0);
    const LT = longTasks.ms, LN = longTasks.n, LS = (performance.now() - longTasks.since) / 1000 || 1; longTasks.ms = 0; longTasks.n = 0; longTasks.since = performance.now();
    const SC = Math.round(assets.scanMs || 0), SN = assets.scanN || 0, PK = assets.packLoads || 0; assets.scanMs = 0; assets.scanN = 0; assets.packLoads = 0;
    // one frame drawn and WAITED for (gl.finish): CPU time vs CPU + GPU time
    let one = 0, oneGpu = 0;
    try { const gl = game.ctx && game.ctx.gl; const a = performance.now(); game.render(); const b = performance.now(); if (gl) gl.finish(); one = b - a; oneGpu = performance.now() - a; } catch (e) { /* */ }
    const r1 = (x) => Math.round(x * 10) / 10;
    let glA = '';
    try { const A = game.ctx && game.ctx.gl && game.ctx.gl.getContextAttributes(); if (A) glA = 'aa' + (A.antialias ? 1 : 0) + ' ds' + (A.desynchronized ? 1 : 0) + ' ' + (A.powerPreference || ''); } catch (e) { /* */ }
    await O.api('/api/perf', { body: {
      why, dev: game.device || 'pc', ua: String(navigator.userAgent || '').slice(0, 200), renderer: game.renderer, gpu: gpu(game),
      css: [window.innerWidth, window.innerHeight], dpr: +(window.devicePixelRatio || 1).toFixed(2), back: [v.cw || 0, v.ch || 0],
      fps: game.renderFps || 0, cap: game.fpsCap || 60, scene: game.sceneName, q: s.quality, rs: s.renderScale, auto: gfxLevel(s),
      updMs: P.steps ? r1(P.u / P.steps) : 0, renMs: P.n ? r1(P.r / P.n) : 0, rafMs: P.frames ? r1(P.ft * 1000 / P.frames) : 0, stepsPerFrame: P.frames ? r1(P.steps / P.frames) : 0, warmMs: P.frames ? r1((P.w || 0) / P.frames) : 0, loopMs: P.frames ? r1((P.loop || 0) / P.frames) : 0,
      oneCpu: r1(one), oneTotal: r1(oneGpu), slots: (game.ctx && game.ctx.slots) || 0, pixi: game.pixiOn ? 1 : 0, texMB: game.ctx && game.ctx.texBytes ? Math.round(game.ctx.texBytes / 1048576) : 0, texN: (game.ctx && game.ctx.texCount) || 0, jsMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0, draws: (game.ctx && game.ctx.stats && game.ctx.stats.draws) || 0, note: glA + ` gap50 ${pc(0.5)} gap90 ${pc(0.9)} gapMax ${G.length ? G[G.length - 1] : 0} long ${Math.round(LT / LS)}ms/s x${LN} scan ${SC}ms/${SN} packs ${PK}`,
    } });
  } catch (e) { /* a report never matters to the game */ }
}
