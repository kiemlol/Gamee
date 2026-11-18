// Game: scene manager, fixed-timestep loop, letterboxed HiDPI canvas, transitions, save data.
import { input } from './input.js';
import { audio } from './audio.js';
import { assets } from './assets.js';
// scenes that may open before the background half of the two-phase asset load is done (engine.goto)
// Android (2026-11-08, real players' reports: the GPU side is what is slow there): no MSAA - sprites and baked text do not use it, only vector edges did (?aa=1 turns it back on)
const ANDROID = () => { try { return /Android/i.test(navigator.userAgent); } catch (e) { return false; } };
const EARLY_SCENES = new Set(['boot', 'title', 'intro', 'intro_modern', 'options', 'options_bindings', 'options_graphics', 'account', 'banned', 'serverdown']);
import { storage, isBrowser, now, urlParams } from './env.js';
import { applyQuality, applyPreset, PRESETS, DEFAULTS as QUALITY_DEFAULTS, Q } from './quality.js';
import { PX, pixiWanted, startPixi, pixiResize, pixiFrame, pixiEnd, pixiImage } from './pixi_layer.js';   // PixiJS world layer (stage 1, 2026-11-08)
import { setPixelScale } from './render.js';
import { GL2D } from './gl2d.js';   // WebGL2 renderer with the Canvas2D API (settings.renderer 'webgl')

export const W = 1920, H = 1080, DT = 1 / 60;
export const SAVE_KEY = 'glowup_save_v1';

export function defaultSave() {
  return {
    feathers: 0,
    grace: { grace_vitality: 0, grace_might: 0, grace_glow: 0, grace_resolve: 0, grace_bond: 0, grace_fortune: 0, grace_precision: 0, grace_slayer: 0, grace_guardian: 0, grace_haste: 0 },
    gracePages: 1,   // Shrine pages unlocked (game/shrine.js; old saves without it = page 1)
    settings: Object.assign({ master: 0.8, music: 0.6, sfx: 0.8, shake: true, fullscreen: false, renderer: 'webgl' }, QUALITY_DEFAULTS),
    stats: { runs: 0, wins: 0, bestDepth: 0 },
  };
}
export function mergeDeep(base, over) {
  if (!over || typeof over !== 'object') return base;
  for (const k of Object.keys(over)) {
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && over[k] && typeof over[k] === 'object') mergeDeep(base[k], over[k]);
    else if (over[k] !== undefined) base[k] = over[k];
  }
  return base;
}

export class Game {
  constructor(canvas = null, opts = {}) {
    this.canvas = canvas;
    this.ctx = null;
    this.scenes = {};
    this.scene = null;
    this.sceneName = null;
    this.sceneParams = null;
    this.sceneTime = 0;
    this.overlays = [];
    this.run = null;
    this.save = mergeDeep(defaultSave(), storage.get(SAVE_KEY, null));
    this.timeScale = 1;
    this.time = 0;          // unscaled seconds since start
    this.frame = 0;
    this.input = input; this.audio = audio; this.assets = assets;
    this.params = opts.params || urlParams();
    this.debug = { on: this.params.debug === '1' || this.params.debug === 'true', invincible: false, hitboxes: false, fps: 60 };
    // 120 FPS mode: updates stay fixed 60 Hz (DT); render() may run between updates with renderAlpha = 0..1 = how far
    // the clock is past the last update (world.js interpolates positions with it). 1 = render the latest state as is.
    this.renderAlpha = 1;
    this.renderFps = 0;     // measured rendered frames per second (Options > Graphics > Show FPS)
    this.transition = null;
    this.view = { scale: 1, ox: 0, oy: 0, cw: W, ch: H, dpr: 1 };
    this.hidden = false;
    this.listeners = { scene: [] };
    this.errors = [];
    this.debugUpdate = null;  // optional hook (main.js) called each update
    this.debugRender = null;  // optional hook (main.js) called after everything
    this.autoUpdate = null; this.autoRender = null;   // AUTO adventure hooks (game/autoplay.js installAutoplay, user 2026-10-20)
    this.touchRender = null;   // phone / tablet controls (core/touch.js installTouch, user 2026-10-20)
    this._cursor = '';
    // renderer: WebGL2 (GPU, default) or the browser's Canvas2D; ?renderer=canvas|webgl overrides the setting.
    // A canvas element keeps the context type it got first, so switching needs a reload (Options says so).
    this.renderer = 'canvas';
    if (canvas) {
      const want = this.params.renderer || this.settings.renderer || 'webgl';
      if (want === 'webgl' && typeof canvas.getContext === 'function' && isBrowser) {
        // PixiJS world layer (core/pixi_layer.js, stage 1): the game canvas must be see-through to show the layer under it
        this.pixiWant = pixiWanted(this.params);
        const S0 = this.settings || {};
        // tablet tests (gldiag.html): ?aa=0 no MSAA, ?desync=1 drawn past the compositor, ?power=low the GPU's low-power mode; settings.glAa / glDesync / glPower keep a choice
        const gl = GL2D.create(canvas, { alpha: this.pixiWant, antialias: String(this.params.aa) === '1' || (String(this.params.aa) !== '0' && S0.glAa !== false && !ANDROID()), desync: String(this.params.desync) === '1' || !!S0.glDesync, power: String(this.params.power) === 'low' || S0.glPower === 'low' ? 'low-power' : 'high-performance' });
        if (gl) { this.ctx = gl; this.renderer = 'webgl'; }
      }
      if (!this.ctx) this.ctx = canvas.getContext('2d', { alpha: false });
      assets.decodeAhead = this.renderer === 'canvas';   // Canvas2D decodes a picture on its first draw: packs fetched in play get decoded first (assets.js)
    }
    audio.setVolumes(this.settings);
    applyQuality(this.settings);
    if (this.params.quality && PRESETS[this.params.quality]) applyPreset(this.settings, this.params.quality);   // ?quality=low (testing)
    try { input.setBindings(this.settings.bindings); } catch (e) { /* bad save data: defaults stay */ }
  }
  /** Re-apply graphics quality + key bindings from settings (Options calls this after every change). */
  applySettings() {
    applyQuality(this.settings);
    input.setBindings(this.settings.bindings);
    if (Q.renderScale !== this.view.rs) this.resize();
  }
  get settings() { return this.save.settings; }

  register(name, SceneClass) { this.scenes[name] = SceneClass; return this; }
  /** Listen to scene changes: fn(name, params). */
  onScene(fn) { this.listeners.scene.push(fn); }

  /** Switch scene with a transition: 'fade' | 'iris' | 'none'. */
  goto(name, params = {}, transition = 'fade') {
    if (!this.scenes[name]) { console.warn('[engine] unknown scene', name); return; }
    // two-phase asset load (core/assets.js): any scene but the title / intro waits until the background images are in
    if (assets.restMain && !assets.mainLoaded && !EARLY_SCENES.has(name)) {
      const first = !this._pendingGoto; this._pendingGoto = { name, params, transition };
      if (first) assets.restMain.then(() => { const g = this._pendingGoto; this._pendingGoto = null; if (g) this.goto(g.name, g.params, g.transition); });
      return;
    }
    if (transition === 'none' || !this.scene) { this._switch(name, params); return; }
    if (this.transition && this.transition.phase === 'out') { this.transition.name = name; this.transition.params = params; return; }
    this.transition = { type: transition, phase: 'out', t: 0, dur: transition === 'iris' ? 0.5 : 0.28, inDur: transition === 'iris' ? 0.55 : 0.32, name, params };
  }
  _switch(name, params) {
    while (this.overlays.length) this.popOverlay();
    const old = this.scene;
    if (old && old.exit) old.exit();
    const S = this.scenes[name];
    const sc = new S(this);
    sc.name = name;
    this.scene = sc; this.sceneName = name; this.sceneParams = params; this.sceneTime = 0;
    if (sc.enter) sc.enter(params || {});
    for (const fn of this.listeners.scene) fn(name, params);
  }
  pushOverlay(name, params = {}) {
    const S = this.scenes[name];
    if (!S) { console.warn('[engine] unknown overlay', name); return null; }
    const o = new S(this);
    o.name = name; o.isOverlay = true;
    this.overlays.push(o);
    if (o.enter) o.enter(params || {});
    return o;
  }
  popOverlay() {
    const o = this.overlays.pop();
    if (o && o.exit) o.exit();
    return o;
  }
  persist() { storage.set(SAVE_KEY, this.save); }
  resetSave() { this.save = defaultSave(); this.persist(); }

  // ------------------------------------------------------------- loop
  /** One fixed update + render (used by the browser loop and tools/sim.mjs). */
  step(dt = DT) { this.update(dt); this.renderAlpha = 1; this.render(); }
  /** Frame-rate cap: 60 or 120 (Options > Graphics > Frame Rate; ?fps=120 overrides for testing). */
  get fpsCap() { const p = +this.params.fps; return p === 120 || p === 60 || p === 30 ? p : (this.settings.fps === 120 ? 120 : this.settings.fps === 30 ? 30 : 60); }

  update(dt = DT) {
    this.input.update();
    this.frame++;
    this.time += dt;
    if (this.debugUpdate) this.debugUpdate(dt);
    if (this.autoUpdate) this.autoUpdate(dt);   // AUTO adventure (game/autoplay.js, user 2026-10-20): before the scene reads input
    if (this.annUpdate) this.annUpdate(dt);   // server announcement marquee (game/announce.js, user 2026-10-21)
    // ART BY SCENE (core/assets.js): a scene that has just opened waits for its backdrop, its clocks do not start (at most 20 s: a bad connection still gets to play)
    const fightWait = !!(assets.fightHold && assets.fightHold.size);   // a new family of foes on its way, any time in a fight: frozen on the picture, so nobody is hit by something unseen
    if (((this._artHolding() && this.sceneTime < 3) || fightWait) && !(this.transition && this.transition.phase === 'out')) {
      const nowMs = Date.now(); if (!this._artHoldAt) this._artHoldAt = nowMs; this._artHoldBlack = !fightWait;
      if (nowMs - this._artHoldAt < 20000) return;
      assets.fightHold.clear();
    } else this._artHoldAt = 0;
    const sdt = dt * this.timeScale;
    const tr = this.transition;
    if (tr) {
      tr.t += dt;
      if (tr.phase === 'out' && tr.t >= tr.dur) { this._switch(tr.name, tr.params); tr.phase = 'in'; tr.t = 0; }
      else if (tr.phase === 'in' && tr.t >= tr.inDur) this.transition = null;
    }
    if (!this.transition || this.transition.phase === 'in') {
      if (this.overlays.length) {
        this.overlays[this.overlays.length - 1].update(sdt);
        if (this.scene && this.scene.updateUnder) this.scene.updateUnder(sdt);   // live PvP: the lockstep fight goes on under the pause menu (game/pvp.js)
      } else if (this.scene) { this.scene.update(sdt); }
    }
    this.sceneTime += dt;
  }

  /** The scene under the overlays (2026-11-11, user: "เหมือนเข้าฉากสู้แต่เห็นเมืองหลักด้วย ... ทำให้มันหน่วง"): while a menu overlay is open
   *  the scene does not update (update() runs only the top overlay), so its picture cannot change - it was still drawn in full every frame.
   *  Now: an overlay that covers the whole screen (o.covers, e.g. the gacha hall) hides it completely; on the Canvas2D renderer (phones /
   *  tablets) the scene is drawn ONCE into a picture when the overlay opens and that picture is reused. WebGL keeps drawing it (?undercache=0 off). */
  _renderScene(ctx) {
    const top = this.overlays.length ? this.overlays[this.overlays.length - 1] : null;
    if (!top || this.transition) { this._under = null; this.scene.render(ctx); return; }
    if (top.covers) return;
    if (ctx.gl || this.params.undercache === '0' || typeof document === 'undefined') { this.scene.render(ctx); return; }
    const v = this.view, cw = Math.max(1, Math.round(W * v.scale)), chh = Math.max(1, Math.round(H * v.scale));
    let U = this._under;
    if (!U || U.top !== top || U.scene !== this.scene || U.c.width !== cw || U.c.height !== chh) {
      const c = U && U.c.width === cw && U.c.height === chh ? U.c : document.createElement('canvas');
      c.width = cw; c.height = chh;
      const g = c.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, chh);
      g.setTransform(v.scale, 0, 0, v.scale, 0, 0);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      try { this.scene.render(g); } catch (e) { this._under = null; this.scene.render(ctx); return; }
      U = this._under = { c, top, scene: this.scene };
    }
    ctx.drawImage(U.c, 0, 0, W, H);
  }

  render() {
    const ctx = this.ctx;
    if (!ctx) return;
    const v = this.view;
    if (ctx.beginFrame) ctx.beginFrame();   // WebGL: viewport + stencil reset
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    this.pixiOn = this.pixiWant && pixiFrame(this);
    if (this.pixiOn) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, v.cw, v.ch); ctx.clearRect(v.ox, v.oy, W * v.scale, H * v.scale); }   // see-through inside the view only: the PixiJS layer under it shows the world, the bands beside it stay black
    else if (ctx.clearBlack) ctx.clearBlack();   // WebGL: a real clear, nearly free on a tile-based mobile GPU (a black quad was one more whole screen to paint)
    else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, v.cw, v.ch); }
    ctx.setTransform(v.scale, 0, 0, v.scale, v.ox, v.oy);
    setPixelScale(v.scale);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (this.scene) this._renderScene(ctx);
    for (const o of this.overlays) { ctx.save(); o.render(ctx); ctx.restore(); }
    if (this.autoRender) { ctx.save(); this.autoRender(ctx); ctx.restore(); }   // AUTO button / badge + toast (user 2026-10-20)
    if (this.annRender) { ctx.save(); this.annRender(ctx); ctx.restore(); }   // server announcement marquee (game/announce.js)
    if (this.touchRender) { ctx.save(); this.touchRender(ctx); ctx.restore(); }   // touch joystick + buttons (core/touch.js, user 2026-10-20)
    this._renderTransition(ctx);
    if (this._artHoldAt && this._artHolding()) {   // black, not half a scene; the word only if it takes a while
      ctx.save(); if (this._artHoldBlack) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
      if (Date.now() - this._artHoldAt > 400) { ctx.fillStyle = '#e6d4ab'; ctx.font = '700 28px Alegreya, serif'; ctx.textAlign = 'center'; ctx.fillText('Loading...', W / 2, H - 120); }
      ctx.restore();
    }
    if (this._pendingGoto && assets.restProgress) {   // waiting for the background images (two-phase load): a small loading bar
      const { done, total } = assets.restProgress(), k = total ? Math.min(1, done / total) : 0, bw = 520, bx = W / 2 - bw / 2, by = H - 120;
      ctx.save(); ctx.fillStyle = 'rgba(7,5,12,0.72)'; ctx.fillRect(bx - 24, by - 54, bw + 48, 96);
      ctx.fillStyle = '#1a1220'; ctx.fillRect(bx, by, bw, 16); ctx.fillStyle = '#ffc870'; ctx.fillRect(bx, by, bw * k, 16);
      ctx.fillStyle = '#e6d4ab'; ctx.font = '700 28px Alegreya, serif'; ctx.textAlign = 'center'; ctx.fillText(`Loading... ${Math.round(k * 100)}%`, W / 2, by - 14); ctx.restore();
    }
    if (this.debugRender) this.debugRender(ctx);
    if (this.settings.showFps) this._renderFps(ctx);
    ctx.restore();
    if (ctx.flush) ctx.flush();   // WebGL: submit the last batch
    if (this.pixiOn) pixiEnd();
  }

  /** A scene that has just opened waits for this art. The camp does not wait for the generals standing around in it, only the player's own (2026-11-08): they walk in as their packs arrive. */
  _artHolding() {
    if (!assets.holding) return false;
    if (this.sceneName !== 'hub') return assets.holding();
    const p = this.profile;
    return assets.holding(/^pack:pack_hero_/, p && p.heroId ? 'pack:pack_hero_' + p.heroId + '.bin' : null);
  }
  /** Options > Graphics > Show FPS: rendered frames per second, top-right corner. */
  _renderFps(ctx) {
    const s = (this.renderFps || this.debug.fps || 0) + ' FPS';
    ctx.save();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(W - 128, 6, 122, 32);
    ctx.fillStyle = this.renderFps >= this.fpsCap - 5 ? '#9cff8a' : this.renderFps >= 45 ? '#ffe070' : '#ff7a6a';
    ctx.fillText(s, W - 14, 11);
    ctx.restore();
  }

  _renderTransition(ctx) {
    const tr = this.transition;
    if (!tr) return;
    const p = tr.phase === 'out' ? Math.min(1, tr.t / tr.dur) : 1 - Math.min(1, tr.t / tr.inDur);
    if (p <= 0) return;
    ctx.save();
    if (tr.type === 'iris') {
      const maxR = Math.hypot(W, H) / 2 + 20;
      const r = maxR * (1 - p) * (1 - p);
      ctx.fillStyle = '#05030a';
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.moveTo(W / 2 + r, H / 2);
      ctx.arc(W / 2, H / 2, Math.max(0, r), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
      if (r > 4) { ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(255,214,120,0.6)'; ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2); ctx.stroke(); }
    } else {
      ctx.globalAlpha = p;
      ctx.fillStyle = '#05030a';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  /** Fit the canvas to the window (letterboxed 16:9, devicePixelRatio aware). */
  resize() {
    if (!this.canvas || typeof window === 'undefined') return;
    const cssW = window.innerWidth || W, cssH = window.innerHeight || H;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    // phones (user 2026-11-07 "กระตุกมากในเวอร์ชั่นมือถือ"): a phone GPU fills every pixel of every layer; 1.5 px per CSS px is sharp on a 6" screen
    if (this.device === 'phone') dpr = Math.min(dpr, 1.5); else if (this.device === 'tablet') dpr = Math.min(dpr, 1.5);
    // keep the backing store reasonable for fill-rate heavy lighting
    const maxBack = 3200;
    if (cssW * dpr > maxBack) dpr = maxBack / cssW;
    dpr *= Q.renderScale || 1;   // Options > Graphics > Render scale (CSS size unchanged, the browser upscales)
    const cw = Math.max(1, Math.round(cssW * dpr)), ch = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== cw) this.canvas.width = cw;
    if (this.pixiWant) { if (!PX.on) startPixi(this.canvas).then(() => this.resize()); }
    if (this.canvas.height !== ch) this.canvas.height = ch;
    if (this.canvas.style) { this.canvas.style.width = cssW + 'px'; this.canvas.style.height = cssH + 'px'; }
    const scale = Math.min(cw / W, ch / H);
    const ox = Math.round((cw - W * scale) / 2), oy = Math.round((ch - H * scale) / 2);
    Object.assign(this.view, { scale, ox, oy, cw, ch, dpr, rs: Q.renderScale || 1 });
    this.input.viewport = { ox: ox / dpr, oy: oy / dpr, scale: scale / dpr };
    if (this.pixiWant) pixiResize(this.canvas);
  }

  /** Begin the requestAnimationFrame loop (browser). Fixed 60 Hz updates with capped catch-up. */
  start() {
    if (!isBrowser || typeof requestAnimationFrame === 'undefined') return;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      this.hidden = document.hidden;
      if (this.hidden) { this.audio.suspend(); if (this.scene && this.scene.onHidden) this.scene.onHidden(); }
      else { this.audio.resume(); last = now(); acc = 0; }
    });
    let last = now(), acc = 0, fpsT = 0, fpsN = 0, rAcc = 0;
    // Fixed 60 Hz updates (deterministic simulation) + a render-rate cap:
    //   60  -> render only after an update (as before: at most 60 frames / s on any display)
    //   120 -> render up to 120 frames / s (budgeted, so a 144 Hz display still gets ~120), drawing interpolated
    //          positions between the last two updates (renderAlpha); a 60 Hz display just shows 60.
    const loop = () => {
      requestAnimationFrame(loop);
      const t = now();
      let ft = t - last; last = t;
      if (this.hidden) return;
      if (ft > 0.25) ft = 0.25;
      acc += ft;
      fpsT += ft;
      let steps = 0;
      const tLoop0 = performance.now();
      try {
        // vsync jitter (user 2026-11-07 "กระตุกมาก" on phones): a frame a hair shorter than DT used to run 0 updates and the next one 2 ->
        // the picture stood still, then jumped. Within 3 ms of DT one update runs now (acc may dip a little below 0 and evens out).
        if (acc < DT && acc > DT - 0.003 && ft > DT * 0.5) { this.update(DT); acc -= DT; steps++; if (acc < -DT * 0.5) acc = -DT * 0.5; }
        const tU0 = performance.now();
        // phones / tablets catch up at most 3 updates a frame (2026-11-10 tablet reports: 3-4 updates per frame in heavy late fights, each
        // making the next frame later still) - a slow moment runs a little slower instead of piling up; PCs keep 5
        const maxSteps = this.device && this.device !== 'pc' ? 3 : 5;
        while (acc >= DT && steps < maxSteps) { this.update(DT); acc -= DT; steps++; }
        const tU1 = performance.now();
        if (steps >= maxSteps) acc = 0; // drop the backlog rather than spiral
        let draw;
        if (this.fpsCap === 120) {
          rAcc = Math.min(rAcc + ft, 0.05);
          draw = rAcc >= 1 / 120 - 0.0006;
          if (draw) rAcc = Math.max(0, rAcc - 1 / 120);
          this.renderAlpha = Math.max(0, Math.min(1, acc / DT));
        } else if (this.fpsCap === 30) {   // phones: at most 30 pictures a second (user 2026-11-07 "มือถือปรับให้ลื่นที่สุด")
          // BY TIME, not "every 2nd update" (2026-11-10, Galaxy Tab A11 reports: the browser gave a frame every ~29 ms and the game needed
          // only ~8 ms of it, but "every 2nd update" drew on every 2nd frame -> ~17 FPS). Now: draw once 1/30 s has passed (7 ms slack),
          // so a 60 Hz screen still gets a steady 30 and a slow one draws on every frame it gets
          rAcc = Math.min(rAcc + ft, 0.1); draw = steps > 0 && rAcc >= 1 / 30 - 0.007; if (draw) rAcc = Math.max(0, rAcc - 1 / 30); this.renderAlpha = 1;
        } else { draw = steps > 0; this.renderAlpha = 1; rAcc = 0; }
        if (draw) { this.render(); fpsN++; }
        { const P = this.perfAcc || (this.perfAcc = { u: 0, r: 0, n: 0, steps: 0, frames: 0 }); P.u += tU1 - tU0; P.steps += steps; P.frames++; P.ft = (P.ft || 0) + ft; if (draw) { P.r += performance.now() - tU1; P.n++; }
          const G = P.gaps || (P.gaps = []); if (G.length < 600) G.push(Math.round(ft * 1000)); }   // the browser's frame gaps (perf report p50 / p90, 2026-11-10)   // CPU ms of updates / renders (game/perf_guard.js reports)
        { const tw0 = performance.now(); if (this.warmPump) this.warmPump(this._artHoldAt ? 10 : 2.5);   // GPU warm-up (core/gpu_warm.js): a little each frame, much more while the scene is still black
          const P = this.perfAcc, t1 = performance.now(); if (P) { P.w = (P.w || 0) + t1 - tw0; P.loop = (P.loop || 0) + t1 - tLoop0; } }   // perf report: warm-up ms + the whole loop's ms per frame (vs rafMs: time the browser / GPU took outside the game)
      } catch (e) {
        console.error(e);
        this.errors.push(String(e && e.stack || e));
        if (this.errors.length > 5) this.errors.shift();
      }
      if (fpsT >= 0.5) { this.debug.fps = this.renderFps = Math.round(fpsN / fpsT); fpsT = 0; fpsN = 0; if (this.fpsWatch) this.fpsWatch(this.renderFps); }
      const cur = this.input.lastKind === 'pad' ? 'none' : 'default';
      if (cur !== this._cursor && this.canvas.style) { this.canvas.style.cursor = cur; this._cursor = cur; }
    };
    requestAnimationFrame(loop);
  }
}
