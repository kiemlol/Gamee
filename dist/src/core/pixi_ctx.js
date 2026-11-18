// PIXI CTX (user 2026-11-08 "ทำเต็มรูปแบบ" = the battlefield fully on PixiJS, stage A): a Canvas2D-shaped context whose every draw call
// becomes a PixiJS display object IN ORDER - images -> Sprites, solid fills / strokes -> Graphics (consecutive shapes share one Graphics),
// text -> cached text bitmaps as Sprites, gradient / pattern fills -> a small raster bitmap, clip() -> a mask. world.js draws its whole
// world pass (backdrop, generals, foes, effects, lighting, overhead bars) into it; the result is ONE PixiJS stage rendered on the canvas
// under the game canvas (core/pixi_layer.js), the HUD stays on the game canvas above. Paths, transforms, state and text rasterising are
// borrowed from core/gl2d.js, so curves, rounded corners and Thai text come out exactly as before.
// Stage B (next): generals / foes / effects keep their own display objects between frames instead of new draw calls each frame.
import { GL2D, GLGradient, GLPattern, parseColor, defaultState, dashify } from './gl2d.js';
import { PX, texOf } from './pixi_layer.js';
import { createCanvas } from './env.js';

const BLEND = { lighter: 'add', multiply: 'multiply', screen: 'screen' };
const col24 = (c) => ((Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255)) >>> 0;
const TEXT_MAX = 900;
const NUM_RE = /^[0-9+\-.,:%/xX×! ]+$/;

/** One container + its own object pools + this frame's draw order (see PixiCtx.enter). */
class Scope {
  constructor(box) { this.box = box; this.seq = []; this.seqPrev = []; this.sprites = []; this.graphics = []; this.masks = []; this.boxes = []; this.reset(0); }
  reset(frame) {
    this.frame = frame;
    const t = this.seqPrev; this.seqPrev = this.seq; this.seq = t; this.seq.length = 0;
    this.nSprite = 0; this.nGfx = 0; this.nMask = 0; this.nBox = 0; this.run = null;
    this.parent = this.box; this.clipStack = [];
  }
  /** The container's children change only when this frame's sequence of objects differs from the last one. -> 1 when rebuilt */
  finish() {
    const a = this.seq, b = this.seqPrev;
    let same = a.length === b.length;
    if (same) for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { same = false; break; }
    if (same) return 0;
    const parents = new Set();
    for (let i = 0; i < a.length; i += 2) parents.add(a[i]);
    this.box.removeChildren();
    for (const p of parents) if (p !== this.box) p.removeChildren();
    for (let i = 0; i < a.length; i += 2) a[i].addChild(a[i + 1]);
    return 1;
  }
}

export class PixiCtx {
  constructor() {
    this.s = defaultState(); this.stack = []; this.path = []; this.cur = null;
    this.isGL = true; this.gl = PX;   // world code: "a GPU context" (no CPU mips / glow buffers; text through drawTextOutlined)
    this.isPixi = true;
    this.canvas = { width: 1, height: 1 };
    this.mctx = createCanvas(4, 4).getContext('2d');   // measureText (borrowed from gl2d)
    this.txt = createCanvas(4, 4); this.tg = this.txt.getContext('2d', { willReadFrequently: true });   // rasterText scratch (borrowed)
    this._mm = new Map(); this._mN = 0;
    this.textCache = new Map();
    this.rasters = []; this.nRaster = 0;
    this.rootScope = new Scope(null);
    this.sc = this.rootScope; this.outer = [];
    this.scopes = new WeakMap();   // entity -> [Scope per pass]
    this.frame = 0;
    this.stats = { sprites: 0, gfx: 0, text: 0, raster: 0, scopes: 0, rebuilt: 0 };
  }
  get parent() { return this.sc.parent; }
  set parent(v) { this.sc.parent = v; }
  /** Start a world pass: same canvas size + transform + alpha as the real context `ctx`. */
  begin(ctx, root) {
    const m = ctx.getTransform ? ctx.getTransform() : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    this.s = defaultState(); this.s.m = [m.a, m.b, m.c, m.d, m.e, m.f]; this.s.alpha = ctx.globalAlpha == null ? 1 : ctx.globalAlpha;
    this.stack.length = 0; this.path = []; this.cur = null;
    this.canvas = ctx.canvas || this.canvas;
    this.root = root; this.frame++;
    this.rootScope.box = root; this.rootScope.reset(this.frame);
    this.sc = this.rootScope; this.outer.length = 0;
    this.nRaster = 0;
    this.stats.text = 0; this.stats.raster = 0; this.stats.scopes = 0; this.stats.rebuilt = 0;
  }
  end() {
    while (this.outer.length) this.leave();
    this._endRun(this.rootScope);
    this.stats.sprites = this.rootScope.nSprite; this.stats.gfx = this.rootScope.nGfx;
    this.stats.rebuilt += this.rootScope.finish();
  }
  /** STAGE B (retained): what `key` (a general, a foe, an effect...) draws from here to leave() goes into ITS OWN container + pools, kept
   *  from frame to frame - the same draw calls land on the same PixiJS objects every frame, so PixiJS rebuilds nothing for it; only the
   *  order of the containers changes (y-sort). `pass`: the same key drawn in another layer (ground / body / top / overhead). */
  enter(key, pass = 0) {
    if (!key || typeof key !== 'object') { this.outer.push(null); return; }
    let L = this.scopes.get(key); if (!L) { L = []; this.scopes.set(key, L); }
    let sc = L[pass];
    if (!sc) { sc = L[pass] = new Scope(new PX.PIXI.Container()); if (PX.RG) sc.box.isRenderGroup = true; }
    if (sc.frame === this.frame) { this.outer.push(null); return; }   // (drawn twice this frame: the second time goes where it is)
    const up = this.sc;
    this._endRun(up);
    up.seq.push(up.parent, sc.box);
    sc.reset(this.frame);
    this.outer.push(up); this.sc = sc; this.stats.scopes++;
  }
  leave() {
    const up = this.outer.pop();
    if (!up) return;   // an enter() that did not open a scope
    this._endRun(this.sc);
    this.stats.rebuilt += this.sc.finish();
    this.sc = up;
  }

  // ------------------------------------------------------------ state (gl2d's, plus clip masks)
  save() { const s = this.s; this.stack.push(Object.assign({}, s, { m: s.m.slice(), dash: s.dash.slice() })); }
  restore() {
    const p = this.stack.pop();
    if (!p) return;
    this.s = p;
    const S = this.sc, C = S.clipStack;
    while (C.length && C[C.length - 1].depth > this.stack.length) {   // a clip set inside the save() just closed
      this._endRun(S); C.pop(); S.parent = C.length ? C[C.length - 1].box : S.box;
    }
  }

  // ------------------------------------------------------------ display objects
  _add(o) { this.sc.seq.push(this.sc.parent, o); }
  _sprite(tex) {
    const PIXI = PX.PIXI;
    const S = this.sc;
    let s = S.sprites[S.nSprite];
    if (!s) { s = new PIXI.Sprite(tex); s._m = new PIXI.Matrix(); S.sprites.push(s); }
    S.nSprite++;
    if (s.texture !== tex) s.texture = tex;
    s.tint = 0xffffff;
    this._endRun(this.sc);
    this._add(s);
    return s;
  }
  _gfx() {   // the current shape run (one Graphics for consecutive shapes with the same blend) - a RECORDER, see _flushRun
    const bm = BLEND[this.s.comp] || 'normal';
    const S = this.sc;
    if (S.run && S.run.bm === bm) return S.run;
    this._endRun(S);
    let g = S.graphics[S.nGfx];
    if (!g) { g = new PX.PIXI.Graphics(); g._h = NaN; S.graphics.push(g); }
    S.nGfx++;
    if (g.blendMode !== bm) g.blendMode = bm;
    const R = g._rec || (g._rec = { g, bm, cmds: [], ox: 0, oy: 0, has: false });
    R.bm = bm; R.cmds.length = 0; R.has = false;
    S.run = R;
    this._add(g);
    return R;
  }
  _endRun(S) { const R = S.run; if (R) { S.run = null; this._flushRun(R); } }
  /** RETAINED SHAPES (stage B): a run's shapes are kept relative to its first point; when this frame's run is the same as the last one
   *  (fingerprint) the Graphics is only MOVED - no clear, no new triangles. HP bars, rings, outlines that just travel with their owner. */
  _flushRun(R) {
    const C = R.cmds, g = R.g;
    let h = 7;
    for (let i = 0; i < C.length; i++) {
      const c = C[i];
      h = (h * 31 + c.k) | 0; h = (h * 31 + (c.color | 0)) | 0; h = (h * 31 + Math.round((c.alpha || 0) * 255)) | 0;
      if (c.w) h = (h * 31 + Math.round(c.w * 8)) | 0;
      if (c.tu) h = (h * 31 + c.tu) | 0;
      if (c.mx) for (let j = 0; j < 6; j++) h = (h * 31 + Math.round(c.mx[j] * 4096)) | 0;
      const P = c.pts; h = (h * 31 + P.length) | 0;
      for (let j = 0; j < P.length; j++) h = (h * 31 + Math.round(P[j] * 8)) | 0;
    }
    if (g._h !== h) {
      g.clear();
      for (let i = 0; i < C.length; i++) {
        const c = C[i];
        if (c.k === 1) g.poly(c.pts, true).fill({ color: c.color, alpha: c.alpha });
        else if (c.k === 2) g.poly(c.pts, c.closed).stroke(c.st);
        else if (c.k === 3) g.poly(c.pts, true).cut();
        else if (c.k === 4) g.poly(c.pts, true).fill({ texture: c.tex, matrix: c.M, alpha: c.alpha });
      }
      g._h = h; this.stats.shapesBuilt = (this.stats.shapesBuilt || 0) + 1;
    }
    if (g.x !== R.ox || g.y !== R.oy) g.position.set(R.ox, R.oy);
  }
  _rel(R, pts) {   // points relative to the run's origin (its first point)
    if (!R.has) { R.ox = Math.round(pts[0]); R.oy = Math.round(pts[1]); R.has = true; }
    const o = new Array(pts.length), ox = R.ox, oy = R.oy;
    for (let i = 0; i < pts.length; i += 2) { o[i] = pts[i] - ox; o[i + 1] = pts[i + 1] - oy; }
    return o;
  }
  _place(s, w, h, dx, dy, dw, dh, m) {   // sprite of a w x h texture onto the user rect (dx, dy, dw, dh) under matrix m
    const kx = dw / w, ky = dh / h, a = m[0], b = m[1], c = m[2], d = m[3];
    s._m.set(a * kx, b * kx, c * ky, d * ky, a * dx + c * dy + m[4], b * dx + d * dy + m[5]);
    s.setFromMatrix(s._m);
  }

  // ------------------------------------------------------------ images
  drawImage(img, a, b, c, d, e, f, g, h) {
    if (!img || this.s.alpha <= 0) return;
    const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height;
    if (!iw || !ih || img.complete === false) return;
    let sx = 0, sy = 0, sw, sh, dx, dy, dw, dh;
    if (e === undefined) { sw = iw; sh = ih; dx = a; dy = b; dw = c === undefined ? iw : c; dh = d === undefined ? ih : d; }
    else { sx = a; sy = b; sw = c; sh = d; dx = e; dy = f; dw = g; dh = h; }
    if (!dw || !dh || !sw || !sh) return;
    const t = texOf(img, sx, sy, sw, sh);
    if (!t) return;
    const s = this._sprite(t);
    this._place(s, t.frame.width, t.frame.height, dx, dy, dw, dh, this.s.m);
    s.alpha = this.s.alpha;
    const bm = BLEND[this.s.comp] || 'normal'; if (s.blendMode !== bm) s.blendMode = bm;
  }
  drawImageFX(img, sx, sy, sw, sh, dx, dy, dw, dh) { this.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); }
  drawImageTint() { return false; }   // render.js drawSil: the silhouette canvas instead

  // ------------------------------------------------------------ shapes
  fill(a, b) { this._fillPath(this.path, this.s.fill, typeof a === 'string' ? a : typeof b === 'string' ? b : 'nonzero'); }
  fillRect(x, y, w, h) { if (w && h) this._fillPath(this.tmpRectPath(x, y, w, h), this.s.fill, 'nonzero'); }
  strokeRect(x, y, w, h) { this._strokePath(this.tmpRectPath(x, y, w, h), this.s.stroke); }
  stroke() { this._strokePath(this.path, this.s.stroke); }
  clearRect() { /* the PixiJS stage starts empty every frame */ }
  _fillPath(path, style, rule) {
    if (this.s.alpha <= 0) return;
    const subs = path.filter((p) => p.pts.length >= 6);
    if (!subs.length) return;
    if (style instanceof GLGradient && style.kind === 'linear') { this._linearFill(subs, style, rule); return; }
    if (typeof style !== 'string') { this._raster(subs, style, rule, false); return; }
    const c = parseColor(style), a = c[3] * this.s.alpha;
    if (a <= 0) return;
    const R = this._gfx(), color = col24(c);
    if (rule === 'evenodd' && subs.length > 1) { R.cmds.push({ k: 1, pts: this._rel(R, subs[0].pts), color, alpha: a }); for (let i = 1; i < subs.length; i++) R.cmds.push({ k: 3, pts: this._rel(R, subs[i].pts) }); return; }
    for (const sp of subs) R.cmds.push({ k: 1, pts: this._rel(R, sp.pts), color, alpha: a });
  }
  _strokePath(path, style) {
    if (this.s.alpha <= 0) return;
    if (typeof style !== 'string') { this._raster(path.filter((p) => p.pts.length >= 4), style, 'nonzero', true); return; }
    const c = parseColor(style), sc = this.devScale();
    let w = this.s.lw * sc, a = c[3] * this.s.alpha;
    if (w < 1) { a *= Math.max(0.05, w); w = 1; }
    if (a <= 0) return;
    const R = this._gfx(), color = col24(c), st = { width: w, color, alpha: a, cap: this.s.cap, join: this.s.join, miterLimit: this.s.miter }, cj = (this.s.cap === 'round' ? 1 : this.s.cap === 'square' ? 2 : 0) + (this.s.join === 'round' ? 4 : this.s.join === 'bevel' ? 8 : 0);
    const dash = this.s.dash.length ? this.s.dash.map((d) => d * sc) : null;
    for (const sp of path) {
      if (sp.pts.length < 4) continue;
      const runs = dash ? dashify(sp.pts, sp.closed, dash, this.s.dashOff * sc) : [{ pts: sp.pts, closed: sp.closed }];
      for (const r of runs) if (r.pts.length >= 4) R.cmds.push({ k: 2, pts: this._rel(R, r.pts), closed: !!r.closed, st, color: color + cj * 16777216, alpha: a, w });
    }
  }
  /** Linear gradient fill on the GPU: one 256 x 1 colour ramp per set of stops (alpha in 1/64 steps, gl2d sig) + a matrix from device
   *  space to the ramp (PixiJS FillGradient's own mapping) - no bitmap per shape, no upload per frame. */
  _linearFill(subs, grad, rule) {
    const PIXI = PX.PIXI, RT = this.ramps || (this.ramps = new Map()), sig = grad.sig();
    let tex = RT.get(sig);
    if (!tex) {
      const cv = createCanvas(256, 1), g = cv.getContext('2d'), q = grad._q || [];
      const lg = g.createLinearGradient(0, 0, 256, 0);
      for (const c of q) lg.addColorStop(Math.max(0, Math.min(1, c[0])), 'rgba(' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + Math.round(c[3] * 255) + ',' + c[4] + ')');
      g.fillStyle = q.length ? lg : 'rgba(0,0,0,0)'; g.fillRect(0, 0, 256, 1);
      tex = new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: cv, addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' }) });
      RT.set(sig, tex);
      if (RT.size > 160) { const k0 = RT.keys().next().value; try { RT.get(k0).destroy(true); } catch (e) { /* */ } RT.delete(k0); }
    }
    const A = grad.args, p0 = this.tx(A[0], A[1]), p1 = this.tx(A[2], A[3]);
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy) || 1e-3, f = Math.atan2(dy, dx);
    const R = this._gfx(), alpha = this.s.alpha;
    const rel = subs.map((sp) => this._rel(R, sp.pts));
    const M = new PIXI.Matrix(); M.translate(-(p0[0] - R.ox), -(p0[1] - R.oy)); M.scale(1 / 256, 1 / 256); M.rotate(-f); M.scale(256 / len, 1);
    const mx = [M.a, M.b, M.c, M.d, M.tx, M.ty], tu = tex.uid;
    if (rule === 'evenodd' && rel.length > 1) { R.cmds.push({ k: 4, pts: rel[0], tex, M, mx, tu, alpha }); for (let i = 1; i < rel.length; i++) R.cmds.push({ k: 3, pts: rel[i] }); return; }
    for (const p of rel) R.cmds.push({ k: 4, pts: p, tex, M, mx, tu, alpha });
  }
  /** Gradient / pattern paint (rare in the world pass): the shape drawn by Canvas2D into a bitmap the size of its device box. */
  _raster(subs, style, rule, isStroke) {
    if (!subs.length) return;
    const sc = this.devScale(), pad = isStroke ? Math.ceil(this.s.lw * sc / 2 + 2) : 1;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const sp of subs) for (let i = 0; i < sp.pts.length; i += 2) { const x = sp.pts[i], y = sp.pts[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    x0 = Math.floor(x0 - pad); y0 = Math.floor(y0 - pad); x1 = Math.ceil(x1 + pad); y1 = Math.ceil(y1 + pad);
    const W = Math.min(2048, x1 - x0), H = Math.min(2048, y1 - y0);
    if (W <= 0 || H <= 0) return;
    const PIXI = PX.PIXI, pow2 = (v) => 1 << Math.ceil(Math.log2(Math.max(16, v)));
    let R = this.rasters[this.nRaster];
    if (!R || R.c.width < W || R.c.height < H) {   // a canvas per slot, grown in powers of two; its own source (Texture.from caches by canvas and kept the old size)
      const cv = createCanvas(Math.max(pow2(W), R ? R.c.width : 0), Math.max(pow2(H), R ? R.c.height : 0));
      if (R && R.src) { try { R.src.destroy(); } catch (e) { /* */ } }
      R = { c: cv, g: cv.getContext('2d'), src: new PIXI.CanvasSource({ resource: cv }), frames: new Map() };
      this.rasters[this.nRaster] = R;
    }
    this.nRaster++; this.stats.raster++;
    const cv = R.c, g = R.g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    this._rasterDraw(g, subs, style, rule, isStroke, x0, y0);
    R.src.update();
    const fk = W + 'x' + H; let ft = R.frames.get(fk);
    if (!ft) { if (R.frames.size > 32) { for (const t of R.frames.values()) t.destroy(false); R.frames.clear(); } ft = new PIXI.Texture({ source: R.src, frame: new PIXI.Rectangle(0, 0, W, H) }); R.frames.set(fk, ft); }
    const s = this._sprite(ft);
    this._place(s, W, H, x0, y0, W, H, [1, 0, 0, 1, 0, 0]);
    s.alpha = this.s.alpha;
    const bm = BLEND[this.s.comp] || 'normal'; if (s.blendMode !== bm) s.blendMode = bm;
  }

  _rasterDraw(g, subs, style, rule, isStroke, x0, y0) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.beginPath();
    for (const sp of subs) { g.moveTo(sp.pts[0] - x0, sp.pts[1] - y0); for (let i = 2; i < sp.pts.length; i += 2) g.lineTo(sp.pts[i] - x0, sp.pts[i + 1] - y0); if (sp.closed || !isStroke) g.closePath(); }
    const m = this.s.m;
    g.setTransform(m[0], m[1], m[2], m[3], m[4] - x0, m[5] - y0);   // the paint lives in user space (canvas rule: the transform at fill time)
    const paint = style instanceof GLGradient ? style.native(g) : style instanceof GLPattern ? g.createPattern(style.img, style.rep) : '#000';
    if (isStroke) { g.lineWidth = this.s.lw; g.lineCap = this.s.cap; g.lineJoin = this.s.join; g.strokeStyle = paint; g.stroke(); }
    else { g.fillStyle = paint; g.fill(rule); }
  }

  // ------------------------------------------------------------ clip (a mask over what follows, until the matching restore)
  clip() {
    const subs = this.path.filter((p) => p.pts.length >= 6);
    const PIXI = PX.PIXI;
    const S = this.sc;
    let mk = S.masks[S.nMask]; if (!mk) { mk = new PIXI.Graphics(); S.masks.push(mk); }
    let box = S.boxes[S.nBox]; if (!box) { box = new PIXI.Container(); S.boxes.push(box); }
    S.nMask++; S.nBox++;
    mk.clear(); for (const sp of subs) mk.poly(sp.pts, true).fill({ color: 0xffffff });
    this._add(box); S.seq.push(box, mk); if (box.mask !== mk) box.mask = mk;
    S.clipStack.push({ depth: this.stack.length, box });
    this._endRun(S); S.parent = box;
  }

  // ------------------------------------------------------------ text: one cached bitmap per string + style (gl2d's rasteriser)
  fillText(t, x, y, maxW) { this._text(String(t), x, y, maxW, false, null); }
  strokeText(t, x, y, maxW) { this._text(String(t), x, y, maxW, true, null); }
  drawTextOutlined(t, x, y, maxW, fill, stroke) { this._text(String(t), x, y, maxW, true, { fill, stroke }); }
  _text(t, x, y, maxW, stroke, O) {
    if (!t || this.s.alpha <= 0) return;
    const s = this.s, style = stroke ? s.stroke : s.fill;
    if (style instanceof GLPattern) return;
    const grad = !O && style instanceof GLGradient ? style : null;
    // NUMBERS (damage pops, counters, timers): one bitmap per CHARACTER, outlines of all characters first, then the fills - a new value is
    // never a new texture + upload (as gl2d's _drawChars)
    if (!this._inChars && maxW == null && t.length > 1 && t.length <= 16 && NUM_RE.test(t) && (!grad || (grad.kind === 'linear' && grad.args[0] === grad.args[2]))) { this._chars(t, x, y, stroke, O); return; }
    const sc = Math.min(4, Math.max(0.25, Math.ceil(this.devScale() * 4) / 4));
    let key = s.font + '\u0001' + t + '\u0001' + s.align + s.baseline + (maxW == null ? '' : '|' + maxW) + '|' + sc;
    if (stroke) key += '|S' + s.lw + s.join + s.miter;
    if (O) key += '|O' + O.fill + '|' + O.stroke;
    if (grad) key += '|G' + grad.sig() + ':' + grad.args.map((v, i) => (i % 3 === 2 && grad.kind === 'radial' ? v : v - (i % 2 ? y : x))).join(',');
    let e = this.textCache.get(key);
    if (e) { this.textCache.delete(key); this.textCache.set(key, e); }
    else {
      const r = this.rasterText(t, x, y, maxW, stroke, sc, grad, O);
      if (!r) return;
      const c = createCanvas(r.cw, r.ch); c.getContext('2d').drawImage(this.txt, 0, 0);
      e = { c, ox: r.ox, oy: r.oy, cw: r.cw, ch: r.ch, tex: new PX.PIXI.Texture({ source: new PX.PIXI.CanvasSource({ resource: c }) }) };   // (not Texture.from: its global cache kept every string)
      this.textCache.set(key, e); this.stats.text++;
      if (this.textCache.size > TEXT_MAX) { const k0 = this.textCache.keys().next().value, e0 = this.textCache.get(k0); this.textCache.delete(k0); try { e0.tex.destroy(true); } catch (er) { /* */ } }
    }
    const sp = this._sprite(e.tex);
    this._place(sp, e.cw, e.ch, x + e.ox / sc, y + e.oy / sc, e.cw / sc, e.ch / sc, s.m);
    if (O || grad) { sp.tint = 0xffffff; sp.alpha = s.alpha; }
    else { const c = parseColor(typeof style === 'string' ? style : '#000'); sp.tint = col24(c); sp.alpha = s.alpha * c[3]; }
    const bm = BLEND[s.comp] || 'normal'; if (sp.blendMode !== bm) sp.blendMode = bm;
  }

  _chars(t, x, y, stroke, O) {
    const s = this.s, al = s.align, ws = [];
    let W = 0;
    for (const ch of t) { const w = this.measureText(ch).width; ws.push(w); W += w; }
    const x0 = al === 'center' ? x - W / 2 : (al === 'right' || al === 'end') ? x - W : x;
    this._inChars = true; s.align = 'left';
    const fs = s.fill, ss = s.stroke;
    try {
      const pass = (isStroke, paint) => { let cx = x0, i = 0; if (isStroke) s.stroke = paint; else s.fill = paint; for (const ch of t) { if (ch !== ' ') this._text(ch, cx, y, null, isStroke, null); cx += ws[i++]; } };
      if (O) { pass(true, O.stroke); pass(false, O.fill); }
      else pass(stroke, stroke ? ss : fs);
    } finally { this._inChars = false; s.align = al; s.fill = fs; s.stroke = ss; }
  }

  // misc canvas API the world pass may touch
  isPointInPath() { return false; }
  getImageData(x, y, w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
  putImageData() { /* */ }
  flush() { /* */ }
}

// borrowed from gl2d.js: transforms, paths (device space), measureText, the text rasteriser, gradients / patterns
for (const k of ['setTransform', 'resetTransform', 'getTransform', 'transform', 'translate', 'scale', 'rotate', 'tx', 'untx', 'devScale',
  'beginPath', 'moveTo', 'lineTo', 'lastDev', 'closePath', 'segs', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse', 'arcTo', 'rect', 'roundRect',
  'tmpRectPath', 'setLineDash', 'getLineDash', 'createLinearGradient', 'createRadialGradient', 'createPattern', 'measureText', 'rasterText']) {
  PixiCtx.prototype[k] = GL2D.prototype[k];
}
for (const k of ['globalAlpha', 'globalCompositeOperation', 'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset',
  'font', 'textAlign', 'textBaseline', 'imageSmoothingEnabled', 'imageSmoothingQuality', 'shadowBlur', 'shadowColor', 'filter']) {
  const d = Object.getOwnPropertyDescriptor(GL2D.prototype, k);
  if (d) Object.defineProperty(PixiCtx.prototype, k, d);
}
