// PIXIJS WORLD LAYER, stage 1 (user 2026-11-08 "ให้ทำตามแผนเลย ทำ PixiJS ทั้งหมด เข้า sv เทสก่อน"): in a fight, every IMAGE the world
// draws (backdrop, generals, foes, image effects, sparks, light glows) goes to PixiJS on a canvas UNDER the game canvas; shapes and
// text still draw with gl2d.js on the (now see-through) game canvas above. Later stages move the rest.
//   On: the test server (test.* host) by default, or ?pixi=1 / settings.pixi; ?pixi=0 = off (the old way, to compare).
//   gl2d.js drawImage -> divert.image(...) while world.js draws its world pass (world._render); engine.js renders this layer after its own frame.
import { assets } from './assets.js';

export const PX = { on: false, ready: false, PIXI: null, app: null, stage: null, pool: [], used: 0, tex: new WeakMap(), frames: new Map(), active: false };

export function pixiWanted(params) {
  try {
    const q = params && params.pixi != null ? String(params.pixi) : new URLSearchParams(location.search).get('pixi');
    if (q === '0') return false;
    if (q === '1') return true;
    return false;   // (was on for the test server by default: no FPS gain measured, and a 2nd WebGL context costs old GPUs - ?pixi=1 only, 2026-11-08)
  } catch (e) { return false; }
}

/** engine.js: start PixiJS on its own canvas under `top` (the game canvas). Resolves when ready (the game draws the old way until then). */
export async function startPixi(top) {
  if (PX.on || typeof document === 'undefined') return PX;
  PX.on = true;
  try {
    const PIXI = PX.PIXI = await import('../lib/pixi.min.mjs');
    const app = PX.app = new PIXI.Application();
    await app.init({ width: Math.max(1, top.width), height: Math.max(1, top.height), background: '#000000', antialias: false, resolution: 1, autoDensity: false, preference: 'webgl', autoStart: false, sharedTicker: false });
    app.ticker && app.ticker.stop();
    const c = app.canvas;
    c.id = 'pixi-under';
    c.style.cssText = 'position:fixed;inset:0;display:none;z-index:0;pointer-events:none;background:#000';
    top.parentNode.insertBefore(c, top);
    if (!top.style.zIndex) top.style.zIndex = '1';
    PX.stage = new PIXI.Container();
    PX.ready = true;
  } catch (e) { console.warn('[pixi] could not start, the game keeps its own renderer', e); PX.on = false; PX.ready = false; }
  return PX;
}
/** Size + CSS of the under-canvas follow the game canvas (engine.resize). */
export function pixiResize(top) {
  if (!PX.ready) return;
  if (PX.app.renderer.width !== top.width || PX.app.renderer.height !== top.height) PX.app.renderer.resize(top.width, top.height);
  const c = PX.app.canvas; c.style.width = top.style.width; c.style.height = top.style.height;
}
/** This frame is a world frame drawn into PixiJS (engine.render asks before it clears its canvas). */
export function pixiFrame(game) {
  const w = game && game.scene && game.scene.world;
  PX.active = !!(PX.ready && w && game.sceneName === 'room');
  if (PX.app) {
    const st = PX.active ? 'block' : 'none'; if (PX.app.canvas.style.display !== st) PX.app.canvas.style.display = st;
    const top = game.canvas, bg = PX.active ? 'transparent' : '';   // index.html gives canvas#game a black CSS background
    if (top && top.style.background !== bg) top.style.background = bg;
  }
  PX.used = 0;
  return PX.active;
}

const BLEND = { lighter: 'add', multiply: 'multiply', screen: 'screen' };
export function texOf(img, sx, sy, sw, sh) {
  const PIXI = PX.PIXI;
  let base = PX.tex.get(img);
  const ver = img.__glv || 0, isC = !!img.getContext, cw = img.width, ch = img.height;
  if (base && isC && (base.w !== cw || base.h !== ch)) {   // a canvas resized: a new source (the old one keeps its size)
    try { base.t.destroy(true); } catch (e) { /* */ }
    const F = PX.frames.get(img); if (F) { for (const v of F.values()) v.destroy(false); PX.frames.delete(img); }
    base = null;
  }
  if (!base) {
    // own source per picture (Texture.from caches by element and would hand back a stale size after a resize)
    const src = isC ? new PIXI.CanvasSource({ resource: img }) : new PIXI.ImageSource({ resource: img, autoGenerateMipmaps: true });   // mipmaps: shrunk sprites stay smooth (as gl2d)
    base = { t: new PIXI.Texture({ source: src }), ver, w: cw, h: ch };
    PX.tex.set(img, base);
  } else if (isC && base.ver !== ver) { base.ver = ver; try { base.t.source.update(); } catch (e) { /* */ } }   // a canvas redrawn since
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (sx <= 0 && sy <= 0 && sw >= iw && sh >= ih) return base.t;
  // a part of the image (sheet frames, the cropped backdrop): a frame texture over the same GPU source (no new upload)
  const x = Math.max(0, Math.floor(sx)), y = Math.max(0, Math.floor(sy)), w = Math.max(1, Math.min(iw - x, Math.ceil(sw))), h = Math.max(1, Math.min(ih - y, Math.ceil(sh)));
  let F = PX.frames.get(img); if (!F) { F = new Map(); PX.frames.set(img, F); }
  const key = x + ',' + y + ',' + w + ',' + h;
  let t = F.get(key);
  if (!t) { t = new PIXI.Texture({ source: base.t.source, frame: new PIXI.Rectangle(x, y, w, h) }); if (F.size > 64) { for (const v of F.values()) v.destroy(false); F.clear(); } F.set(key, t); }
  return t;
}
/** gl2d.js drawImage while diverted: one sprite, device-space matrix m = [a b c d e f]. */
export function pixiImage(img, sx, sy, sw, sh, dx, dy, dw, dh, m, alpha, comp) {
  const PIXI = PX.PIXI;
  const t = texOf(img, sx, sy, sw, sh);
  if (!t) return;
  let s = PX.pool[PX.used];
  if (!s) { s = new PIXI.Sprite(t); PX.pool.push(s); PX.stage.addChild(s); }
  PX.used++;
  if (s.texture !== t) s.texture = t;
  // the frame's own pixel offset inside its crop (x - floor(sx)) is ignored: < 1 texel
  const fw = t.frame.width, fh = t.frame.height, kx = dw / fw, ky = dh / fh;
  const a = m[0], b = m[1], c = m[2], d = m[3];
  const M = s._m || (s._m = new PIXI.Matrix());
  M.set(a * kx, b * kx, c * ky, d * ky, a * dx + c * dy + m[4], b * dx + d * dy + m[5]);
  s.setFromMatrix(M);
  s.alpha = alpha;
  const bm = BLEND[comp] || 'normal'; if (s.blendMode !== bm) s.blendMode = bm;
  s.visible = true;
  s.zIndex = PX.used;
}
/** engine.js after its own frame: hide the unused sprites, draw the layer. */
export function pixiEnd() {
  if (!PX.active) return;
  PX.app.renderer.render(PX.stage);   // (the stage is filled by core/pixi_ctx.js during world.js's world pass)
}
export const pixiStats = () => ({ on: PX.on, ready: PX.ready, active: PX.active, ...(PX.ctx ? PX.ctx.stats : {}), children: PX.stage ? PX.stage.children.length : 0 });
void assets;
