// WebGL2 renderer with a CanvasRenderingContext2D-compatible API ("GL2D"). The whole game draws through `ctx` (paths,
// arcs, gradients, clips, dashes, text, drawImage, blend modes); this class implements that subset on the GPU so every
// scene runs unchanged. engine.js creates it for the main canvas (settings.renderer 'webgl', the default) and falls back
// to the native 2D context when WebGL2 is missing or fails. Offscreen canvases stay native 2D: drawImage uploads them
// as textures (re-uploaded only when their content changed, see trackCanvasVersions()).
//
// How it works
//  * Everything is drawn in DEVICE pixels: path points are transformed when they are added (like canvas), strokes are
//    expanded on the CPU (joins / caps / dashes), text is rasterised once per (font, string, scale, style) into a
//    texture atlas with a native 2D canvas and tinted on the GPU.
//  * One shader, modes: 0 solid colour, 1 texture x colour, 2 linear gradient, 3 radial gradient, 4 pattern.
//  * Batching: consecutive draws with the same mode / texture / blend / clip / paint share one draw call.
//  * Fills: convex single-subpath fills (circles, rects, round rects...) are drawn directly as a triangle fan; other
//    fills use the stencil "winding count then cover" technique (nonzero or evenodd). Strokes that are opaque solid
//    source-over draw directly; translucent ones go through the stencil so overlapping joins don't double-blend.
//  * Stencil layout: bits 0-3 = fill winding scratch, bits 4-7 = clip depth (nested clips up to 15). Clipped drawing
//    tests "clip depth == current depth".
//  * Antialiasing: the default framebuffer is created with MSAA (antialias: true), so path edges are smooth.

const TAU = Math.PI * 2;
const MAX_VERTS = 32768;
export const FLOATS = 9;   // x, y, u, v, r, g, b, a, texture slot (multi-texture batches, 2026-11-07)
// MULTI-TEXTURE BATCHES (user 2026-11-07 "ลองข้อ 2 เลยกับ sv เทส" - what makes PixiJS fast): every hero pose / foe frame is its
// own small texture, and a batch used to end at every texture change (160-300 draw calls a frame in a small fight). Plain
// sprite batches (mode 1) now hold up to TEX_SLOTS textures, each vertex says which slot it reads.
export const TEX_SLOTS = 8;

// ------------------------------------------------------------------ canvas content versions (texture re-upload)
let versionsPatched = false;
/** Wrap the native 2D drawing calls so every canvas carries a version counter (bumped on any draw). */
export function trackCanvasVersions() {
  if (versionsPatched || typeof CanvasRenderingContext2D === 'undefined') return;
  versionsPatched = true;
  const P = CanvasRenderingContext2D.prototype;
  for (const k of ['fillRect', 'clearRect', 'strokeRect', 'fill', 'stroke', 'drawImage', 'fillText', 'strokeText', 'putImageData']) {
    const f = P[k];
    if (typeof f !== 'function') continue;
    P[k] = function (...a) { const c = this.canvas; if (c) c.__glv = (c.__glv || 0) + 1; return f.apply(this, a); };
  }
}

// ------------------------------------------------------------------ colours
const colorCache = new Map();
let probe = null;
function probeCtx() {
  if (!probe) { const c = document.createElement('canvas'); c.width = c.height = 1; probe = c.getContext('2d'); }
  return probe;
}
/** CSS colour -> [r, g, b, a] (0..1, NOT premultiplied). */
export function parseColor(s) {
  if (typeof s !== 'string') return [0, 0, 0, 1];
  let c = colorCache.get(s);
  if (c) return c;
  c = parseColorRaw(s);
  if (colorCache.size > 4000) colorCache.clear();
  colorCache.set(s, c);
  return c;
}
function parseColorRaw(s0) {
  const s = s0.trim();
  if (s[0] === '#') {
    const h = s.slice(1);
    if (h.length === 3 || h.length === 4) {
      const v = [...h].map((ch) => parseInt(ch + ch, 16) / 255);
      return [v[0], v[1], v[2], h.length === 4 ? v[3] : 1];
    }
    if (h.length === 6 || h.length === 8) {
      const n = (i) => parseInt(h.slice(i, i + 2), 16) / 255;
      return [n(0), n(2), n(4), h.length === 8 ? n(6) : 1];
    }
  }
  let m = /^rgba?\(\s*([\d.]+)%?\s*[, ]\s*([\d.]+)%?\s*[, ]\s*([\d.]+)%?\s*(?:[,/]\s*([\d.]+)(%?)\s*)?\)$/i.exec(s);
  if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255, m[4] == null ? 1 : m[5] ? +m[4] / 100 : +m[4]];
  if (s === 'transparent') return [0, 0, 0, 0];
  // anything else (named colours, hsl()): let the browser normalise it to #rrggbb / rgba(...)
  const p = probeCtx();
  p.fillStyle = '#000000'; p.fillStyle = s;
  const n = p.fillStyle;
  return n === s ? [0, 0, 0, 1] : parseColorRaw(n);
}

// ------------------------------------------------------------------ paint objects
let paintIds = 0;
export class GLGradient {
  constructor(kind, args) { this.kind = kind; this.args = args; this.stops = []; this.id = ++paintIds; this.ver = 0; this.tex = null; this.texVer = -1; }
  addColorStop(o, c) { this.stops.push([Math.max(0, Math.min(1, +o)), c]); this.ver++; this._sig = null; }
  /** Colour-stop signature (ramp texture cache key). */
  // (2026-11-08: effects fade a gradient by building it with a new alpha EVERY frame -> a new ramp texture every frame; the key is now
  //  the colours with alpha in 1/64 steps, so a fade reuses a few dozen ramps)
  sig() {
    if (this._sig) return this._sig;
    const q = this._q = this.stops.map((s) => { const c = parseColor(s[1]); return [Math.round(s[0] * 1000) / 1000, c[0], c[1], c[2], Math.round(c[3] * 64) / 64]; });
    q.sort((a, b) => a[0] - b[0]);
    return (this._sig = q.map((c) => c[0] + ':' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + Math.round(c[3] * 255) + ',' + c[4]).join('|'));
  }
  /** 256 x 1 RGBA ramp (premultiplied). */
  ramp() {
    this.sig();
    const cs = this._q, out = new Uint8Array(256 * 4), n = cs.length;
    if (!n) return out;
    let k = 1;
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      let r, g, b, a;
      if (t <= cs[0][0]) { const c = cs[0]; r = c[1]; g = c[2]; b = c[3]; a = c[4]; }
      else if (t >= cs[n - 1][0]) { const c = cs[n - 1]; r = c[1]; g = c[2]; b = c[3]; a = c[4]; }
      else {
        while (k < n - 1 && cs[k][0] < t) k++;
        const A = cs[k - 1], B = cs[k], f = B[0] > A[0] ? (t - A[0]) / (B[0] - A[0]) : 0;
        r = A[1] + (B[1] - A[1]) * f; g = A[2] + (B[2] - A[2]) * f; b = A[3] + (B[3] - A[3]) * f; a = A[4] + (B[4] - A[4]) * f;
      }
      out[i * 4] = Math.round(r * a * 255); out[i * 4 + 1] = Math.round(g * a * 255); out[i * 4 + 2] = Math.round(b * a * 255); out[i * 4 + 3] = Math.round(a * 255);
    }
    return out;
  }
  /** Same gradient as a native CanvasGradient (text rasterised on a 2D canvas), shifted by (dx, dy). */
  native(g, dx = 0, dy = 0) {
    const a = this.args;
    const n = this.kind === 'linear' ? g.createLinearGradient(a[0] + dx, a[1] + dy, a[2] + dx, a[3] + dy)
      : g.createRadialGradient(a[0] + dx, a[1] + dy, a[2], a[3] + dx, a[4] + dy, a[5]);
    for (const [o, c] of this.stops) n.addColorStop(o, c);
    return n;
  }
}
export class GLPattern {
  constructor(img, rep) { this.img = img; this.rep = rep || 'repeat'; this.id = ++paintIds; this.m = null; }
  setTransform(m) { this.m = m; }
}

// ------------------------------------------------------------------ shaders
export const VS = `#version 300 es
in vec2 aPos; in vec2 aUV; in vec4 aCol; in float aTi;
uniform vec2 uRes;
out vec2 vUV; out vec4 vCol; out vec2 vPos; flat out int vTi;
void main() {
  vUV = aUV; vCol = aCol; vPos = aPos; vTi = int(aTi + 0.5);
  vec2 p = aPos / uRes * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
}`;
export const FS = `#version 300 es
precision highp float;
in vec2 vUV; in vec4 vCol; in vec2 vPos; flat in int vTi;
uniform int uMode;
uniform sampler2D uTex;
uniform sampler2D uT1; uniform sampler2D uT2; uniform sampler2D uT3; uniform sampler2D uT4; uniform sampler2D uT5; uniform sampler2D uT6; uniform sampler2D uT7;
vec4 slot(vec2 uv) {   // GLSL ES 3.00 cannot index a sampler array with a varying: one branch per slot (bit 8 of vTi = tint, see drawImageTint)
  int i = vTi & 7;
  if (i == 0) return texture(uTex, uv); if (i == 1) return texture(uT1, uv); if (i == 2) return texture(uT2, uv); if (i == 3) return texture(uT3, uv);
  if (i == 4) return texture(uT4, uv); if (i == 5) return texture(uT5, uv); if (i == 6) return texture(uT6, uv); return texture(uT7, uv);
}
uniform mat3 uInv;      // device -> paint (user) space
uniform vec4 uLin;      // x0 y0 x1 y1
uniform vec3 uRa;       // x0 y0 r0
uniform vec3 uRb;       // x1 y1 r1
uniform vec2 uPat;      // pattern size
out vec4 o;
void shade() {
  if (uMode == 0) { o = vCol; return; }
  if (uMode == 1) { vec4 t = slot(vUV); o = (vTi & 8) != 0 ? vCol * t.a : t * vCol; return; }   // tint: the image's shape in one colour
  if (uMode == 5) {
    // "map shader" (drawImageFX): animated heat / water shimmer on the arena background.
    // uLin = (time s, heat amplitude, water amplitude, glint 0..1) in source texels; uPat = 1 / image size.
    vec4 base = texture(uTex, vUV);
    float water = smoothstep(0.03, 0.16, base.b - max(base.r, base.g * 0.95)) * step(0.12, base.b);
    float t = uLin.x;
    vec2 q = vPos;
    float amp = uLin.y + uLin.z * water;
    vec2 off = vec2(sin(q.y * 0.043 + t * 2.3) + 0.5 * sin(q.y * 0.117 - t * 3.7 + q.x * 0.01),
                    0.6 * cos(q.x * 0.051 + t * 1.9) + 0.3 * sin(q.x * 0.13 + q.y * 0.02 - t * 2.9)) * amp * uPat;
    vec4 c = texture(uTex, vUV + off);
    float g = max(0.0, sin(q.x * 0.07 + q.y * 0.031 + t * 2.6) * sin(q.y * 0.09 - t * 1.7));
    c.rgb += water * uLin.w * 0.22 * g * g * g * g * c.a;
    o = c * vCol; return;
  }
  vec2 p = (uInv * vec3(vPos, 1.0)).xy;
  if (uMode == 2) {
    vec2 d = uLin.zw - uLin.xy;
    float t = dot(p - uLin.xy, d) / max(1e-6, dot(d, d));
    o = texture(uTex, vec2(clamp(t, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0, 0.5)) * vCol.a;
    return;
  }
  if (uMode == 3) {
    // two-circle radial gradient (canvas spec): largest t with r(t) >= 0 and |p - c(t)| = r(t)
    vec2 cd = uRb.xy - uRa.xy; float dr = uRb.z - uRa.z;
    vec2 pd = p - uRa.xy;
    float a = dot(cd, cd) - dr * dr;
    float b = dot(pd, cd) + uRa.z * dr;
    float c = dot(pd, pd) - uRa.z * uRa.z;
    float t;
    if (abs(a) < 1e-6) { t = c / (2.0 * b); }
    else {
      float disc = b * b - a * c;
      if (disc < 0.0) { o = vec4(0.0); return; }
      float s = sqrt(disc);
      float t1 = (b + s) / a, t2 = (b - s) / a;
      t = max(t1, t2);
      if (uRa.z + t * dr < 0.0) t = min(t1, t2);
    }
    if (uRa.z + t * dr < 0.0) { o = vec4(0.0); return; }
    o = texture(uTex, vec2(clamp(t, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0, 0.5)) * vCol.a;
    return;
  }
  // pattern
  o = texture(uTex, p / uPat) * vCol.a;
}
// 'lighter' inside a source-over batch (bit 16 of vTi, 2026-11-10): premultiplied colour with alpha 0 under ONE / ONE_MINUS_SRC_ALPHA
// adds the colour and leaves what is under it - exactly additive - so glow and solid strokes no longer end the batch at every switch
void main() { shade(); if ((vTi & 16) != 0) o.a = 0.0; }`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('gl2d shader: ' + gl.getShaderInfoLog(s));
  return s;
}

// ------------------------------------------------------------------ text atlas
const ATLAS = 2048;
class TextAtlas {
  constructor(gl) { this.gl = gl; this.pages = []; this.map = new Map(); this.addPage(); }
  addPage() {
    const gl = this.gl, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ATLAS, ATLAS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.pages.push({ tex, x: 0, y: 0, rowH: 0 });
  }
  reset() {
    this.map.clear();
    // Wipe the pages too: new strings only overwrite their own rect, so the 1px gutters around them would keep
    // fragments of the old glyphs, and LINEAR sampling at a quad's edge bleeds those in as faint dashed streaks
    // above / below / beside every line of text (most visible on typewriter speech, which fills the atlas fastest).
    const gl = this.gl;
    for (const p of this.pages) {
      p.x = 0; p.y = 0; p.rowH = 0;
      gl.bindTexture(gl.TEXTURE_2D, p.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ATLAS, ATLAS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    this.cur = 0;
  }
  /** Reserve w x h; returns {page, x, y} or null when everything is full (caller resets). */
  alloc(w, h) {
    if (w > ATLAS || h > ATLAS) return null;
    for (let i = this.cur || 0; i < this.pages.length; i++) {
      const p = this.pages[i];
      if (p.x + w > ATLAS) { p.x = 0; p.y += p.rowH + 1; p.rowH = 0; }
      if (p.y + h <= ATLAS) {
        const r = { page: p, x: p.x, y: p.y };
        p.x += w + 1; p.rowH = Math.max(p.rowH, h);
        this.cur = i;
        return r;
      }
    }
    if (this.pages.length < 4) { this.addPage(); this.cur = this.pages.length - 1; return this.alloc(w, h); }
    return null;
  }
}

// ------------------------------------------------------------------ the context
export function defaultState() {
  return {
    m: [1, 0, 0, 1, 0, 0], alpha: 1, comp: 'source-over', fill: '#000', stroke: '#000', lw: 1, cap: 'butt', join: 'miter',
    miter: 10, dash: [], dashOff: 0, font: '10px sans-serif', align: 'start', baseline: 'alphabetic', smooth: true,
    smoothQ: 'low', clip: 0,
  };
}

export class GL2D {
  /** canvas: HTMLCanvasElement; returns null when WebGL2 is unavailable. */
  static create(canvas, opts = {}) {
    let gl = null;
    try { gl = canvas.getContext('webgl2', { alpha: !!opts.alpha, antialias: opts.antialias !== false, stencil: true, depth: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: opts.power || 'high-performance', desynchronized: !!opts.desync }); } catch (e) { gl = null; }
    if (!gl) return null;
    try { return new GL2D(canvas, gl); } catch (e) { console.warn('[gl2d] init failed, using canvas 2D', e); return null; }
  }

  constructor(canvas, gl) {
    this.canvas = canvas; this.gl = gl; this.isGL = true;
    trackCanvasVersions();
    this.setupGL();
    this.lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => this.restoreGL());
    this.stats = { draws: 0, verts: 0 };
    this.beginFrame();
  }

  /** The GPU took the context away and gave it back (user 2026-11-09: this used to reload the page, a fight and AUTO with it): everything on the GPU is made again; art uploads again when drawn, as after evictOld. */
  restoreGL() {
    try {
      this.texBytes = 0; this.texCount = 0; this.texLive = null; this._post = null;
      this.setupGL();
      this.lost = false;
      this.beginFrame();
      if (this.onGl) this.onGl('restored');
    } catch (e) {
      console.warn('[gl2d] restore failed', e);
      if (this.onGl) this.onGl('failed');
      location.reload();
    }
  }

  /** Everything that lives on the GPU: at the start, and again after a lost context. */
  setupGL() {
    const gl = this.gl, gen = this.glGen = (this.glGen || 0) + 1;
    const p = this.prog = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aUV'); gl.bindAttribLocation(p, 2, 'aCol'); gl.bindAttribLocation(p, 3, 'aTi');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('gl2d link: ' + gl.getProgramInfoLog(p));
    gl.useProgram(p);
    const U = (n) => gl.getUniformLocation(p, n);
    this.u = { res: U('uRes'), mode: U('uMode'), tex: U('uTex'), inv: U('uInv'), lin: U('uLin'), ra: U('uRa'), rb: U('uRb'), pat: U('uPat') };
    gl.uniform1i(this.u.tex, 0);
    for (let i = 1; i < TEX_SLOTS; i++) gl.uniform1i(U('uT' + i), i);
    // old mobile GPUs (Mali-T / Mali-4xx / Adreno 3xx-5xx, 2026-11-07 tablet at 4 FPS): one texture per batch - their fragment shaders pay for
    // the per-pixel slot branch; ?mt=0 / ?mt=8 force it either way (testing)
    this.slots = TEX_SLOTS;
    try {
      const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('mt') : null;
      const ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
      this.gpu = gpu;
      if (q === '0' || q === '1') this.slots = 1; else if (q === '8') this.slots = TEX_SLOTS;
      else if (/Mali-(T\d|4\d\d)|Adreno \(TM\) [345]\d\d|PowerVR/i.test(gpu)) this.slots = 1;   // 2026-11-10: Mali-G / Adreno 6xx back to 8 - one texture per batch there only multiplied the batches (Galaxy Tab A11, Mali-G57: still 4 FPS with it)
    } catch (e) { /* keep 8 */ }
    this.floats = FLOATS; this.ti = 0;
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    // VERTEX RING (2026-11-07, Android tablet Mali-T860 stuck at 4 FPS at ANY resolution): every batch used to be written to the START of
    // one buffer, so each write waited for the GPU to finish the batch before it (an implicit sync on Mali / older GPUs, dozens a frame).
    // Batches are now written one after another (vOff) and the buffer gets fresh storage (orphaned) at the start of each frame.
    this.vboVerts = MAX_VERTS * 2; this.vOff = 0;
    gl.bufferData(gl.ARRAY_BUFFER, this.vboVerts * FLOATS * 4, gl.DYNAMIC_DRAW);
    const stride = FLOATS * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 32);
    this.verts = new Float32Array(MAX_VERTS * FLOATS);
    this.n = 0;
    this.white = this.makeTex(new Uint8Array([255, 255, 255, 255]), 1, 1);
    this.texCache = new WeakMap();
    // free GPU textures of images / canvases the game dropped (WeakMap keys vanish, GL textures would not)
    this.texReg = typeof FinalizationRegistry !== 'undefined' ? new FinalizationRegistry((r) => { if (r.gone || gen !== this.glGen) return; try { gl.deleteTexture(r.tex); } catch (e) { /* lost */ } this.texBytes -= r.by || 0; this.texCount--; if (this.texLive) this.texLive.delete(r); }) : null;
    this.gradTex = new Map();
    this.atlas = new TextAtlas(gl);
    this.txt = document.createElement('canvas');
    this.tg = this.txt.getContext('2d', { willReadFrequently: true });   // a CPU canvas: its upload is a copy, not a GPU read-back (old Android GPUs stall on those)
    this.mctx = document.createElement('canvas').getContext('2d');
    this.s = defaultState();
    this.stack = [];
    this.path = [];
    this.cur = null;      // current subpath {pts:[], closed}
    this.batch = null;    // current batch key
    this.blendMode = null; this.stencilMode = null;
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.enable(gl.STENCIL_TEST);
    this.w = 0; this.h = 0;
  }

  // ---------------------------------------------------------------- frame
  beginFrame() {
    const gl = this.gl, c = this.canvas;
    if (c.width !== this.w || c.height !== this.h) {
      this.w = c.width; this.h = c.height;
      gl.viewport(0, 0, this.w, this.h);
      gl.uniform2f(this.u.res, this.w, this.h);
    }
    if (this.lowOn) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); this.lowOn = false; }   // a frame that threw inside the low-res world
    gl.stencilMask(0xff);
    gl.clearStencil(0);
    gl.clear(gl.STENCIL_BUFFER_BIT);
    this.s.clip = 0;
    this.stencilMode = null;
    this.stats.draws = 0; this.stats.verts = 0;
    this.orphan();
    this.frameNo = (this.frameNo || 0) + 1;
    if (this.evictOn && this.frameNo % 60 === 0 && this.texBytes > TEX_BUDGET) this.evictOld();
  }
  // LOW-RES WORLD (2026-11-10, renderer plan step 1: phones still under 30 FPS): the fight - backdrop, generals, foes, effects - is drawn
  // into an off-screen picture at lowK of the canvas size and stretched onto the canvas once; bars, names, damage numbers and the HUD are
  // drawn after it at full size, so text stays sharp while the GPU fills about lowK^2 of the pixels. Positions are unchanged: the
  // shader maps canvas pixels to the picture through the viewport (uRes stays the canvas size).
  beginLow(k) {
    if (this.lowOn || this.lowBroken || !(k > 0 && k < 1) || !this.w) return false;
    this.flush();
    const gl = this.gl, w = Math.max(1, Math.round(this.w * k)), h = Math.max(1, Math.round(this.h * k));
    let L = this._low;
    if (!L || L.w !== w || L.h !== h || L.gen !== this.glGen) {
      try {
        if (L && L.gen === this.glGen) { gl.deleteFramebuffer(L.fb); gl.deleteTexture(L.tex); gl.deleteRenderbuffer(L.rb); }
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
        const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, rb);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('incomplete');
        L = this._low = { fb, tex, rb, w, h, gen: this.glGen };
      } catch (e) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.lowBroken = true; console.warn('[gl2d] low-res world off:', e && e.message); return false; }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, L.fb);
    gl.viewport(0, 0, L.w, L.h);
    gl.stencilMask(0xff); gl.clearStencil(this.s.clip << 4); gl.clearColor(0, 0, 0, 1);   // the whole picture starts inside the current clip
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.clearStencil(0);
    this.stencilMode = null; this.batch = null;
    this.lowOn = true;
    return true;
  }
  /** Back to the canvas: the low-res picture stretched over it (inside the current clip), drawing goes on at full size. */
  endLow() {
    if (!this.lowOn) return;
    this.flush();
    const gl = this.gl, L = this._low;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    this.lowOn = false; this.stencilMode = null; this.batch = null;
    this.use({ mode: 1, tex: L.tex, comp: 'copy', st: 'c' + this.s.clip, pid: 0, pv: 0 });
    this.room(6);
    const W = this.w, H = this.h;   // picture row 0 is the canvas bottom: v runs 1 -> 0 top to bottom
    this.v(0, 0, 0, 1, 1, 1, 1, 1); this.v(W, 0, 1, 1, 1, 1, 1, 1); this.v(W, H, 1, 0, 1, 1, 1, 1);
    this.v(0, 0, 0, 1, 1, 1, 1, 1); this.v(W, H, 1, 0, 1, 1, 1, 1); this.v(0, H, 0, 0, 1, 1, 1, 1);
    this.flush();
  }
  /** The whole canvas black (engine.render, start of a frame). */
  clearBlack() { this.flush(); const gl = this.gl; gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  flush() {
    if (!this.n || !this.batch) { this.n = 0; return; }
    const gl = this.gl, b = this.batch;
    this.applyBlend(b.comp === 'lighter' ? 'source-over' : b.comp);   // lighter pieces carry their own bit (see use)
    this.applyStencil(b.st);
    gl.uniform1i(this.u.mode, b.mode);
    if (b.texs) {   // a multi-texture sprite batch: slot i on unit i
      for (let i = b.texs.length - 1; i >= 0; i--) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, b.texs[i]); }
    } else { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, b.tex || this.white); }
    gl.activeTexture(gl.TEXTURE0);
    if (b.mode >= 2) {
      gl.uniformMatrix3fv(this.u.inv, false, b.inv);
      if (b.mode === 2) gl.uniform4fv(this.u.lin, b.lin);
      else if (b.mode === 3) { gl.uniform3fv(this.u.ra, b.ra); gl.uniform3fv(this.u.rb, b.rb); }
      else if (b.mode === 5) { gl.uniform4fv(this.u.lin, b.lin); gl.uniform2fv(this.u.pat, b.pat); }
      else gl.uniform2fv(this.u.pat, b.pat);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    if (this.vOff + this.n > this.vboVerts) this.orphan();
    gl.bufferSubData(gl.ARRAY_BUFFER, this.vOff * FLOATS * 4, this.verts, 0, this.n * FLOATS);
    gl.drawArrays(gl.TRIANGLES, this.vOff, this.n);
    this.vOff += this.n;
    this.stats.draws++; this.stats.verts += this.n;
    this.n = 0;
  }
  /** Fresh storage for the vertex ring (the driver keeps the old one for draws still in flight - no wait). */
  orphan() { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo); gl.bufferData(gl.ARRAY_BUFFER, this.vboVerts * FLOATS * 4, gl.DYNAMIC_DRAW); this.vOff = 0; }
  /** 6 raw vertices (already in this.verts[0..]) drawn from the ring: stencil clears, the post pass (gl_post.js). */
  drawRaw6() {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    if (this.vOff + 6 > this.vboVerts) this.orphan();
    gl.bufferSubData(gl.ARRAY_BUFFER, this.vOff * FLOATS * 4, this.verts, 0, 6 * FLOATS);
    gl.drawArrays(gl.TRIANGLES, this.vOff, 6);
    this.vOff += 6;
  }
  /** Start (or continue) a batch with this key; flushes when anything differs. */
  use(key) {
    const b = this.batch, AD = (c) => (c === 'lighter' ? 'source-over' : c);
    this.addBit = key.comp === 'lighter' ? 16 : 0;   // 'lighter' and 'source-over' share batches; the bit makes a piece additive (FS main)
    if (key.mode === 1 && key.tex) {   // plain textured quads: share a batch while it has a free slot
      if (b && b.texs && AD(b.comp) === AD(key.comp) && b.st === key.st && b.pid === key.pid && b.pv === key.pv) {
        let i = b.texs.indexOf(key.tex);
        if (i < 0 && b.texs.length < this.slots) { i = b.texs.length; b.texs.push(key.tex); }
        if (i >= 0) { this.ti = i; return; }
      }
      this.flush();
      key.texs = [key.tex]; this.batch = key; this.ti = 0;
      return;
    }
    this.ti = 0;
    if (b && !b.texs && b.mode === key.mode && b.tex === key.tex && AD(b.comp) === AD(key.comp) && b.st === key.st && b.pid === key.pid && b.pv === key.pv) return;
    this.flush();
    this.batch = key;
  }
  room(nv) { if (this.n + nv > MAX_VERTS) { const k = this.batch; this.flush(); this.batch = k; } }   // (a multi-texture batch keeps its slots: same textures, new vertices)
  v(x, y, u, w, r, g, b, a) {
    const o = this.n * FLOATS, V = this.verts;
    V[o] = x; V[o + 1] = y; V[o + 2] = u; V[o + 3] = w; V[o + 4] = r; V[o + 5] = g; V[o + 6] = b; V[o + 7] = a; V[o + 8] = this.ti + (this.addBit || 0);
    this.n++;
  }

  // ---------------------------------------------------------------- GL state
  applyBlend(comp) {
    if (this.blendMode === comp) return;
    const gl = this.gl;
    this.blendMode = comp;
    switch (comp) {
      case 'lighter': gl.blendFunc(gl.ONE, gl.ONE); break;
      case 'destination-out': gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); break;
      case 'destination-in': gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); break;
      case 'multiply': gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA); break;
      case 'screen': gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); break;
      case 'source-atop': gl.blendFunc(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA); break;
      case 'source-in': gl.blendFunc(gl.DST_ALPHA, gl.ZERO); break;
      case 'destination-over': gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE); break;
      case 'copy': case '__clear': gl.blendFunc(gl.ONE, gl.ZERO); break;
      default: gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
  }
  /** Stencil modes: 'c<D>' normal draw at clip depth D; special tuples for fill passes. */
  applyStencil(st) {
    if (this.stencilMode === st) return;
    this.stencilMode = st;
    const gl = this.gl, kind = st[0], D = +st.slice(1);
    if (kind === 'c') {   // plain draw inside the current clip
      gl.colorMask(true, true, true, true);
      gl.stencilMask(0x00);
      gl.stencilFunc(D ? gl.EQUAL : gl.ALWAYS, D << 4, 0xf0);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    } else if (kind === 'w' || kind === 'e' || kind === 's') {   // winding pass (nonzero / evenodd / stroke coverage)
      gl.colorMask(false, false, false, false);
      gl.stencilFunc(gl.EQUAL, D << 4, 0xf0);
      if (kind === 'e') { gl.stencilMask(0x01); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT); }
      else if (kind === 's') { gl.stencilMask(0x0f); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR_WRAP); }
      else {
        gl.stencilMask(0x0f);
        gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP);
        gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP);
      }
    } else if (kind === 'v') {   // cover: draw where low bits != 0 inside the clip, then zero them
      gl.colorMask(true, true, true, true);
      gl.stencilMask(0x0f);
      gl.stencilFunc(gl.LESS, D << 4, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO);
    }
  }

  // ---------------------------------------------------------------- textures
  makeTex(data, w, h) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  /** Texture record of an image / canvas / bitmap (uploaded lazily, canvases re-uploaded when their version changed). */
  /** GPU warm-up (core/gpu_warm.js): upload an image now, before it is first drawn. */
  warm(img) { if (img && (img.width || img.naturalWidth)) this.texFor(img, true); }
  /** Phones / tablets (evictOn, core/touch.js; real players' reports 2026-11-08: up to 511 MB of textures on a phone): pictures not drawn for 20 s or so leave
   *  the GPU, oldest first, until under TEX_BUDGET; drawn again = uploaded again. Art stays in memory as images, only the GPU copy goes. */
  evictOld() {
    if (!this.texLive) return;
    const min = this.frameNo - TEX_IDLE_FRAMES, L = [...this.texLive].filter((r) => (r.last || 0) < min).sort((a, b) => (a.last || 0) - (b.last || 0));
    for (const r of L) {
      if (this.texBytes <= TEX_BUDGET * 0.85) break;
      const img = r.ref && r.ref.deref();
      r.gone = true; this.texLive.delete(r);
      if (img) this.texCache.delete(img);
      try { this.flush(); this.gl.deleteTexture(r.tex); } catch (e) { /* lost */ }
      this.texBytes -= r.by || 0; this.texCount--;
      this.texEvicted = (this.texEvicted || 0) + 1;
    }
  }
  /** Every picture off the GPU (phones / tablets: the graphics ladder switched between full and half size); each goes up again when next drawn. */
  dropTextures() {
    if (!this.texLive) return;
    this.flush();
    for (const r of [...this.texLive]) {
      const img = r.ref && r.ref.deref();
      r.gone = true; this.texLive.delete(r);
      if (img) { this.texCache.delete(img); img.__bm = null; }
      try { this.gl.deleteTexture(r.tex); } catch (e) { /* lost */ }
      this.texBytes -= r.by || 0; this.texCount--;
    }
  }
  /** Already on the GPU? (gpu_warm.js) */
  hasTex(img) { return !!this.texCache.get(img); }
  /** gpu_warm.js: decode an <img> into an ImageBitmap in the background (-> promise), so its upload is a copy. An <img> upload made Chrome
   *  decode the picture again ON the main thread every time (2026-11-08: ~70 ms per hero frame with the CPU 20x slower vs ~6 ms from a bitmap). */
  prepAsync(img) {
    if (!img || img.getContext || img.__bm || img.__bmP || this.texCache.get(img) || typeof createImageBitmap !== 'function') return null;
    if (!(img.naturalWidth || img.width)) return null;
    const hs = this.halfSize(img.naturalWidth || img.width, img.naturalHeight || img.height), o = hs ? { premultiplyAlpha: 'premultiply', resizeWidth: hs[0], resizeHeight: hs[1], resizeQuality: 'medium' } : { premultiplyAlpha: 'premultiply' };
    const fromBytes = img.__blob ? createImageBitmap(img.__blob, o).catch(() => createImageBitmap(img, o)) : createImageBitmap(img, o);
    img.__bmP = fromBytes.then((bm) => { img.__bm = bm; img.__bmP = null; img.__blob = null; return img; }, () => { img.__bmP = null; img.__bmNo = true; return null; });
    return img.__bmP;
  }
  /** HALF-SIZE ART ON PHONES / TABLETS (user 2026-11-10 "ลดรูปมือถือก่อน": one fight held ~160 MB of textures, 412 pictures at PC size):
   *  a picture bigger than 128 px goes to the GPU at half its width and height (a quarter of the memory). The image itself, its size
   *  in the game and every position stay as they are - texture coordinates are fractions of the picture, so only the sharpness changes. */
  halfSize(w, h) { return this.texHalf && (w > 128 || h > 128) ? [Math.max(1, Math.ceil(w / 2)), Math.max(1, Math.ceil(h / 2))] : null; }
  texFor(img, smooth, wrap) {
    const gl = this.gl;
    const w = img.naturalWidth || img.videoWidth || img.width, h = img.naturalHeight || img.videoHeight || img.height;
    if (!w || !h) return null;
    if (img.complete === false) return null;
    let r = this.texCache.get(img);
    const isCanvas = img.getContext !== undefined;
    const ver = isCanvas ? (img.__glv || 0) : 0;
    if (r && r.w === w && r.h === h && r.ver === ver) { r.last = this.frameNo; this.setFilter(r, smooth, wrap); return r; }
    // phones / tablets (asyncTex, set by core/touch.js): a picture drawn for the first time that was not warmed is decoded in the background
    // and drawn from the next frames - not a main-thread decode in the middle of a fight
    if (!r && !isCanvas && this.asyncTex && !img.__bm && !img.__bmNo && typeof createImageBitmap === 'function') { if (!img.__bmP) this.prepAsync(img); return null; }
    this.flush();
    if (!r) {
      r = { tex: gl.createTexture(), w: 0, h: 0, ver: -1, ups: 0, mip: false, f: null, wrap: null };
      this.texCache.set(img, r);
      if (this.evictOn) { (this.texLive || (this.texLive = new Set())).add(r); r.ref = new WeakRef(img); }
      if (this.texReg) this.texReg.register(img, r);
    }
    r.ups++;
    gl.bindTexture(gl.TEXTURE_2D, r.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const hs = !isCanvas && this.halfSize(w, h);
    let bm = !isCanvas && img.__bm;   // a ready ImageBitmap (prepAsync, premultiplied): a plain copy
    let src = bm || img;
    if (hs && (!bm || bm.width !== hs[0] || bm.height !== hs[1])) {   // no resized bitmap (a browser without resize options / a sync upload): shrink through a canvas
      const c = this._half || (this._half = document.createElement('canvas'));
      c.width = hs[0]; c.height = hs[1];
      const g = c.getContext('2d'); g.clearRect(0, 0, hs[0], hs[1]); g.imageSmoothingQuality = 'medium'; g.drawImage(bm || img, 0, 0, hs[0], hs[1]);
      src = c;
    }
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); } catch (e) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); return null; }
    if (bm) { try { bm.close(); } catch (e) { /* */ } img.__bm = null; }
    if (img.__blob) img.__blob = null;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    // static art gets mipmaps (smooth downscaling); canvases redrawn often (lighting, rig buffers) do not
    r.mip = !isCanvas || r.ups === 1;   // a canvas uploaded again is "dynamic": no mipmaps from then on
    if (r.mip) gl.generateMipmap(gl.TEXTURE_2D);
    // GPU memory in textures (perf report texMB): old tablets slow to a crawl once it is more than the GPU can keep
    const by = (hs ? hs[0] * hs[1] : w * h) * 4 * (r.mip ? 4 / 3 : 1);
    this.texBytes = (this.texBytes || 0) + by - (r.by || 0); r.by = by; r.last = this.frameNo; this.texCount = (this.texCount || 0) + (r.ups === 1 ? 1 : 0);
    r.w = w; r.h = h; r.ver = ver; r.f = null; r.wrap = null;
    this.setFilter(r, smooth, wrap);
    return r;
  }
  setFilter(r, smooth, wrap) {
    const f = smooth ? (r.mip ? 2 : 1) : 0, wr = wrap || 'clamp';
    if (r.f === f && r.wrap === wr) return;
    this.flush();
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, r.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f === 2 ? gl.LINEAR_MIPMAP_LINEAR : f === 1 ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr === 'repeat' || wr === 'repeat-x' ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr === 'repeat' || wr === 'repeat-y' ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    r.f = f; r.wrap = wr;
  }
  /** Ramp texture of a gradient, cached by its colour stops (games create gradients every frame; equal stops share). */
  rampTex(g) {
    const sig = g.sig();
    let t = this.gradTex.get(sig);
    if (t) { this.gradTex.delete(sig); this.gradTex.set(sig, t); return t; }   // LRU touch
    this.flush();
    const gl = this.gl;
    if (this.gradTex.size >= 512) {   // recycle the least recently used ramp
      const k = this.gradTex.keys().next().value;
      t = this.gradTex.get(k); this.gradTex.delete(k);
    } else t = this.makeTex(null, 256, 1);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, g.ramp());
    this.gradTex.set(sig, t);
    return t;
  }

  // ---------------------------------------------------------------- state API
  save() { const s = this.s; this.stack.push(Object.assign({}, s, { m: s.m.slice(), dash: s.dash.slice() })); }
  restore() {
    const p = this.stack.pop();
    if (!p) return;
    const was = this.s.clip;
    this.s = p;
    if (p.clip < was) this.popClip(p.clip);
  }
  get globalAlpha() { return this.s.alpha; } set globalAlpha(v) { v = +v; if (v >= 0 && v <= 1) this.s.alpha = v; }
  get globalCompositeOperation() { return this.s.comp; } set globalCompositeOperation(v) { this.s.comp = v; }
  get fillStyle() { return this.s.fill; } set fillStyle(v) { if (v != null) this.s.fill = v; }
  get strokeStyle() { return this.s.stroke; } set strokeStyle(v) { if (v != null) this.s.stroke = v; }
  get lineWidth() { return this.s.lw; } set lineWidth(v) { v = +v; if (v > 0 && isFinite(v)) this.s.lw = v; }
  get lineCap() { return this.s.cap; } set lineCap(v) { this.s.cap = v; }
  get lineJoin() { return this.s.join; } set lineJoin(v) { this.s.join = v; }
  get miterLimit() { return this.s.miter; } set miterLimit(v) { if (v > 0) this.s.miter = +v; }
  get lineDashOffset() { return this.s.dashOff; } set lineDashOffset(v) { this.s.dashOff = +v || 0; }
  setLineDash(a) { const d = (a || []).map(Number).filter((x) => x >= 0 && isFinite(x)); this.s.dash = d.length % 2 ? d.concat(d) : d; }
  getLineDash() { return this.s.dash.slice(); }
  get font() { return this.s.font; } set font(v) { this.s.font = v; }
  get textAlign() { return this.s.align; } set textAlign(v) { this.s.align = v; }
  get textBaseline() { return this.s.baseline; } set textBaseline(v) { this.s.baseline = v; }
  get imageSmoothingEnabled() { return this.s.smooth; } set imageSmoothingEnabled(v) { this.s.smooth = !!v; }
  get imageSmoothingQuality() { return this.s.smoothQ; } set imageSmoothingQuality(v) { this.s.smoothQ = v; }
  // unsupported-but-harmless properties
  get shadowBlur() { return 0; } set shadowBlur(v) { /* not supported */ }
  get shadowColor() { return 'rgba(0,0,0,0)'; } set shadowColor(v) { /* not supported */ }
  get filter() { return 'none'; } set filter(v) { /* not supported */ }

  // ---------------------------------------------------------------- transforms
  setTransform(a, b, c, d, e, f) {
    if (typeof a === 'object' && a) { const m = a; this.s.m = [m.a, m.b, m.c, m.d, m.e, m.f]; return; }
    this.s.m = [a, b, c, d, e, f];
  }
  resetTransform() { this.s.m = [1, 0, 0, 1, 0, 0]; }
  getTransform() { const m = this.s.m; return { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5], is2D: true }; }
  transform(a, b, c, d, e, f) {
    const m = this.s.m;
    this.s.m = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]];
  }
  translate(x, y) { const m = this.s.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
  scale(x, y) { const m = this.s.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; }
  rotate(r) { const c = Math.cos(r), s = Math.sin(r); this.transform(c, s, -s, c, 0, 0); }
  tx(x, y) { const m = this.s.m; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  /** Device -> user (current transform). */
  untx(x, y) {
    const m = this.s.m, det = m[0] * m[3] - m[1] * m[2] || 1e-9;
    const dx = x - m[4], dy = y - m[5];
    return [(m[3] * dx - m[2] * dy) / det, (-m[1] * dx + m[0] * dy) / det];
  }
  devScale() { const m = this.s.m; return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || Math.hypot(m[0], m[1]) || 1; }

  // ---------------------------------------------------------------- paths (device space)
  beginPath() { this.path = []; this.cur = null; }
  moveTo(x, y) { const p = this.tx(x, y); this.cur = { pts: [p[0], p[1]], closed: false }; this.path.push(this.cur); }
  lineTo(x, y) {
    const p = this.tx(x, y);
    if (!this.cur) { this.cur = { pts: [p[0], p[1]], closed: false }; this.path.push(this.cur); return; }
    this.cur.pts.push(p[0], p[1]);
  }
  lastDev() { const c = this.cur; return c && c.pts.length ? [c.pts[c.pts.length - 2], c.pts[c.pts.length - 1]] : null; }
  closePath() {
    const c = this.cur;
    if (!c) return;
    c.closed = true;
    this.cur = { pts: [c.pts[0], c.pts[1]], closed: false };
    this.path.push(this.cur);
  }
  segs(lenDev) { return Math.max(1, Math.min(64, Math.ceil(Math.sqrt(lenDev) * 0.9))); }
  quadraticCurveTo(cx, cy, x, y) {
    const l = this.lastDev();
    if (!l) { this.moveTo(cx, cy); }
    const p0 = l ? this.untx(l[0], l[1]) : [cx, cy];
    const d0 = this.tx(cx, cy), d1 = this.tx(x, y), ld = l || d0;
    const n = this.segs(Math.hypot(d0[0] - ld[0], d0[1] - ld[1]) + Math.hypot(d1[0] - d0[0], d1[1] - d0[1]));
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      this.lineTo(u * u * p0[0] + 2 * u * t * cx + t * t * x, u * u * p0[1] + 2 * u * t * cy + t * t * y);
    }
  }
  bezierCurveTo(c1x, c1y, c2x, c2y, x, y) {
    const l = this.lastDev();
    if (!l) this.moveTo(c1x, c1y);
    const p0 = l ? this.untx(l[0], l[1]) : [c1x, c1y];
    const a = this.tx(c1x, c1y), b = this.tx(c2x, c2y), e = this.tx(x, y), s0 = l || a;
    const n = this.segs(Math.hypot(a[0] - s0[0], a[1] - s0[1]) + Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(e[0] - b[0], e[1] - b[1]));
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t, A = u * u * u, B = 3 * u * u * t, C = 3 * u * t * t, D = t * t * t;
      this.lineTo(A * p0[0] + B * c1x + C * c2x + D * x, A * p0[1] + B * c1y + C * c2y + D * y);
    }
  }
  arc(x, y, r, a0, a1, acw) { this.ellipse(x, y, r, r, 0, a0, a1, acw); }
  ellipse(x, y, rx, ry, rot, a0, a1, acw) {
    if (!(rx >= 0) || !(ry >= 0)) return;
    // sweep exactly like Blink (e.g. arc(.., 0, 2*PI, true) is a full circle, as the iris transition relies on)
    let sw;
    if (!acw && a1 - a0 >= TAU) sw = TAU;
    else if (acw && a0 - a1 >= TAU) sw = -TAU;
    else if (!acw && a0 > a1) sw = TAU - ((a0 - a1) % TAU);
    else if (acw && a0 < a1) sw = -(TAU - ((a1 - a0) % TAU));
    else sw = a1 - a0;
    const rd = Math.max(rx, ry) * this.devScale();
    // (2026-11-10 phones, skill effects = mostly circles: ~5 % of a fight frame was building them) a coarser curve on phones / tablets
    // (0.6 px off at most, 0.3 on PC), the points turned by a fixed rotation instead of sin / cos each, written straight in device px
    const step = rd > 0.5 ? 2 * Math.acos(Math.max(-1, 1 - (this.fastStroke ? 0.6 : 0.3) / rd)) : 1;
    const n = Math.max(2, Math.min(256, Math.ceil(Math.abs(sw) / step)));
    const cr = Math.cos(rot), sr = Math.sin(rot), m = this.s.m, da = sw / n, cd = Math.cos(da), sd = Math.sin(da);
    const fresh = !this.cur;   // (after a moveTo the shape also holds that point: the normal test decides)
    let c = Math.cos(a0), s = Math.sin(a0);
    for (let i = 0; i <= n; i++) {
      const ex = c * rx, ey = s * ry, ux = x + ex * cr - ey * sr, uy = y + ex * sr + ey * cr;
      const px = m[0] * ux + m[2] * uy + m[4], py = m[1] * ux + m[3] * uy + m[5];
      if (i === 0 && !this.cur) { this.cur = { pts: [px, py], closed: false }; this.path.push(this.cur); } else this.cur.pts.push(px, py);
      const c2 = c * cd - s * sd; s = s * cd + c * sd; c = c2;
    }
    if (fresh && Math.abs(Math.abs(sw) - TAU) < 1e-9) this.cur.cvx = this.cur.pts.length;   // a whole ellipse alone: convex, fillPath skips the test
  }
  arcTo(x1, y1, x2, y2, r) {
    const l = this.lastDev();
    if (!l) { this.moveTo(x1, y1); return; }
    const p0 = this.untx(l[0], l[1]);
    const v1x = p0[0] - x1, v1y = p0[1] - y1, v2x = x2 - x1, v2y = y2 - y1;
    const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
    if (l1 < 1e-6 || l2 < 1e-6 || r < 1e-6) { this.lineTo(x1, y1); return; }
    const cos = (v1x * v2x + v1y * v2y) / (l1 * l2), ang = Math.acos(Math.max(-1, Math.min(1, cos)));
    if (ang < 1e-4 || Math.abs(ang - Math.PI) < 1e-4) { this.lineTo(x1, y1); return; }
    const t = r / Math.tan(ang / 2);
    const tx1 = x1 + (v1x / l1) * t, ty1 = y1 + (v1y / l1) * t, tx2 = x1 + (v2x / l2) * t, ty2 = y1 + (v2y / l2) * t;
    const bx = (v1x / l1 + v2x / l2), by = (v1y / l1 + v2y / l2), bl = Math.hypot(bx, by) || 1, dc = r / Math.sin(ang / 2);
    const cx = x1 + (bx / bl) * dc, cy = y1 + (by / bl) * dc;
    const s0 = Math.atan2(ty1 - cy, tx1 - cx), s1 = Math.atan2(ty2 - cy, tx2 - cx);
    const cross = v1x * v2y - v1y * v2x;
    this.lineTo(tx1, ty1);
    this.ellipse(cx, cy, r, r, 0, s0, s1, cross > 0);
  }
  rect(x, y, w, h) {
    this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath();
  }
  roundRect(x, y, w, h, radii = 0) {
    let r = Array.isArray(radii) ? radii : [radii];
    r = r.map((v) => (typeof v === 'object' && v ? v.x || 0 : +v || 0));
    const R = r.length === 1 ? [r[0], r[0], r[0], r[0]] : r.length === 2 ? [r[0], r[1], r[0], r[1]] : r.length === 3 ? [r[0], r[1], r[2], r[1]] : r;
    const k = Math.min(1, Math.abs(w) / Math.max(1e-6, R[0] + R[1]), Math.abs(w) / Math.max(1e-6, R[3] + R[2]), Math.abs(h) / Math.max(1e-6, R[0] + R[3]), Math.abs(h) / Math.max(1e-6, R[1] + R[2]));
    const [a, b, c, d] = R.map((v) => v * k);
    this.moveTo(x + a, y);
    this.lineTo(x + w - b, y); if (b) this.ellipse(x + w - b, y + b, b, b, 0, -Math.PI / 2, 0);
    this.lineTo(x + w, y + h - c); if (c) this.ellipse(x + w - c, y + h - c, c, c, 0, 0, Math.PI / 2);
    this.lineTo(x + d, y + h); if (d) this.ellipse(x + d, y + h - d, d, d, 0, Math.PI / 2, Math.PI);
    this.lineTo(x, y + a); if (a) this.ellipse(x + a, y + a, a, a, 0, Math.PI, Math.PI * 1.5);
    this.closePath();
  }

  // ---------------------------------------------------------------- paint
  /** Batch key + per-vertex colour for a paint. kind: 'fill' | 'stroke'. */
  paintOf(style, st, alphaMul = 1) {
    const ga = this.s.alpha * alphaMul;
    if (typeof style === 'string') {
      const c = parseColor(style), a = c[3] * ga;
      // a solid colour = the 1x1 white texture tinted (mode 1, uv 0,0): it joins the multi-texture sprite batch instead of ending it
      return { key: { mode: 1, tex: this.white, comp: this.s.comp, st, pid: 0, pv: 0 }, col: [c[0] * a, c[1] * a, c[2] * a, a] };
    }
    if (style instanceof GLGradient) {
      const m = this.s.m, inv = invMat3(m);
      const key = { mode: style.kind === 'linear' ? 2 : 3, tex: this.rampTex(style), comp: this.s.comp, st, pid: 0, pv: 0, inv };
      const a = style.args;
      if (key.mode === 2) key.lin = [a[0], a[1], a[2], a[3]];
      else { key.ra = [a[0], a[1], a[2]]; key.rb = [a[3], a[4], a[5]]; }
      key.pid = style.args.join(',') + '|' + m.join(',');   // same ramp + geometry + transform -> same batch
      return { key, col: [ga, ga, ga, ga] };
    }
    if (style instanceof GLPattern) {
      const r = this.texFor(style.img, this.s.smooth, style.rep);
      const m = this.s.m, inv = invMat3(m);
      return { key: { mode: 4, tex: r ? r.tex : null, comp: this.s.comp, st, pid: style.id + ':' + m.join(','), pv: 0, inv, pat: [r ? r.w : 1, r ? r.h : 1] }, col: [ga, ga, ga, ga] };
    }
    if (style && typeof style === 'object' && typeof style.toString === 'function') return this.paintOf(String(style), st, alphaMul);
    return this.paintOf('#000', st, alphaMul);
  }

  // ---------------------------------------------------------------- fill
  fill(a, b) {
    let rule = 'nonzero';
    if (typeof a === 'string') rule = a; else if (typeof b === 'string') rule = b;
    this.fillPath(this.path, this.s.fill, rule);
  }
  fillPath(path, style, rule = 'nonzero', alphaMul = 1) {
    const subs = path.filter((p) => p.pts.length >= 6);
    if (!subs.length) return;
    const st = 'c' + this.s.clip;
    if (subs.length === 1 && (subs[0].cvx === subs[0].pts.length || isConvex(subs[0].pts))) {
      const P = this.paintOf(style, st, alphaMul);
      this.use(P.key);
      const pts = subs[0].pts, c = P.col, n = pts.length / 2;
      this.room((n - 2) * 3);
      for (let i = 1; i < n - 1; i++) {
        this.v(pts[0], pts[1], 0, 0, c[0], c[1], c[2], c[3]);
        this.v(pts[i * 2], pts[i * 2 + 1], 0, 0, c[0], c[1], c[2], c[3]);
        this.v(pts[i * 2 + 2], pts[i * 2 + 3], 0, 0, c[0], c[1], c[2], c[3]);
      }
      return;
    }
    // stencil winding pass
    const D = this.s.clip;
    this.use({ mode: 0, tex: null, comp: 'source-over', st: (rule === 'evenodd' ? 'e' : 'w') + D, pid: 0, pv: 0 });
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const sp of subs) {
      const pts = sp.pts, n = pts.length / 2;
      this.room((n - 2) * 3);
      for (let i = 1; i < n - 1; i++) {
        this.v(pts[0], pts[1], 0, 0, 0, 0, 0, 0);
        this.v(pts[i * 2], pts[i * 2 + 1], 0, 0, 0, 0, 0, 0);
        this.v(pts[i * 2 + 2], pts[i * 2 + 3], 0, 0, 0, 0, 0, 0);
      }
      for (let i = 0; i < pts.length; i += 2) { const x = pts[i], y = pts[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    this.cover(style, x0, y0, x1, y1, alphaMul);
  }
  /** Cover pass over a device bbox: paints where the winding bits are set, then clears them. */
  cover(style, x0, y0, x1, y1, alphaMul = 1) {
    const P = this.paintOf(style, 'v' + this.s.clip, alphaMul);
    this.use(P.key);
    this.quadDev(x0 - 1, y0 - 1, x1 + 1, y1 + 1, P.col);
    this.flush();   // the next winding pass must start from cleared bits
  }
  quadDev(x0, y0, x1, y1, c) {
    this.room(6);
    this.v(x0, y0, 0, 0, c[0], c[1], c[2], c[3]); this.v(x1, y0, 0, 0, c[0], c[1], c[2], c[3]); this.v(x1, y1, 0, 0, c[0], c[1], c[2], c[3]);
    this.v(x0, y0, 0, 0, c[0], c[1], c[2], c[3]); this.v(x1, y1, 0, 0, c[0], c[1], c[2], c[3]); this.v(x0, y1, 0, 0, c[0], c[1], c[2], c[3]);
  }
  tmpRectPath(x, y, w, h) {
    const a = this.tx(x, y), b = this.tx(x + w, y), c = this.tx(x + w, y + h), d = this.tx(x, y + h);
    return [{ pts: [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]], closed: true }];
  }
  fillRect(x, y, w, h) { if (w && h) this.fillPath(this.tmpRectPath(x, y, w, h), this.s.fill); }
  strokeRect(x, y, w, h) { this.strokePath(this.tmpRectPath(x, y, w, h), this.s.stroke); }
  clearRect(x, y, w, h) {
    const comp = this.s.comp, a = this.s.alpha;
    this.s.comp = '__clear'; this.s.alpha = 1;
    this.fillPath(this.tmpRectPath(x, y, w, h), 'rgba(0,0,0,0)');
    this.s.comp = comp; this.s.alpha = a;
  }

  // ---------------------------------------------------------------- stroke
  stroke() { this.strokePath(this.path, this.s.stroke); }
  strokePath(path, style) {
    const sc = this.devScale();
    let w = this.s.lw * sc, am = 1;
    if (w < 1) { am = Math.max(0.05, w); w = 1; }
    const dash = this.s.dash.length ? this.s.dash.map((d) => d * sc) : null;
    // phones / tablets (2026-11-10, renderer step 3: lines were the biggest drawing cost left): a line 4 device px or thinner gets plain
    // corners and square ends instead of round ones - each round corner was a fan of up to 48 triangles, too small to see on a phone
    const thinFast = this.fastStroke && w <= 4;
    const join = thinFast && this.s.join === 'round' ? 'bevel' : this.s.join, cap = thinFast && this.s.cap === 'round' ? 'square' : this.s.cap;
    // TESSELLATION CACHE (2026-11-08, fights: rings / outlines / skill lines were re-tessellated every frame, ~5 % of a frame on a slow CPU):
    // the same outline relative to its first point (1/8 px), width and style reuses its triangles, moved
    let ox = 0, oy = 0, key = 0, np = 0;
    for (const sp of path) np += sp.pts.length;
    const useC = np >= 4 && np <= 600 && path.length && path[0].pts.length >= 2;
    let tris = null;
    if (useC) {
      ox = path[0].pts[0]; oy = path[0].pts[1];
      let h = (Math.round(w * 16) * 31 + (cap === 'round' ? 1 : cap === 'square' ? 2 : 3)) | 0;
      h = (h * 31 + (join === 'round' ? 5 : join === 'bevel' ? 6 : 7)) | 0; h = (h * 31 + Math.round(this.s.miter * 8)) | 0;
      if (dash) { for (const d of dash) h = (h * 31 + Math.round(d * 8)) | 0; h = (h * 31 + Math.round(this.s.dashOff * sc * 8)) | 0; }
      for (const sp of path) { const P = sp.pts; h = (h * 31 + P.length + (sp.closed ? 7919 : 0)) | 0; for (let i = 0; i < P.length; i += 2) { h = (h * 31 + Math.round((P[i] - ox) * 8)) | 0; h = (h * 31 + Math.round((P[i + 1] - oy) * 8)) | 0; } }
      key = h;
      const C = STROKE_CACHE, hit = C.get(key);
      STROKE_STATS.n++; if (hit && hit.np === np) { STROKE_STATS.hit++;
        tris = this._strokeTmp || (this._strokeTmp = []); tris.length = hit.t.length;
        const T = hit.t; for (let i = 0; i < T.length; i += 2) { tris[i] = T[i] + ox; tris[i + 1] = T[i + 1] + oy; }
      }
    }
    if (!tris) {
      tris = [];
      for (const sp of path) {
        let pts = dedupe(sp.pts);
        if (pts.length < 2) continue;
        if (pts.length === 2) {   // a lone point: round / square caps draw a dot
          if (cap !== 'butt') capDot(tris, pts[0], pts[1], w / 2, cap);
          continue;
        }
        const runs = dash ? dashify(pts, sp.closed, dash, this.s.dashOff * sc) : [{ pts, closed: sp.closed }];
        for (const r of runs) strokePoly(tris, r.pts, r.closed, w / 2, join, cap, this.s.miter);
      }
      if (useC && tris.length) {
        const T = new Float32Array(tris.length); for (let i = 0; i < tris.length; i += 2) { T[i] = tris[i] - ox; T[i + 1] = tris[i + 1] - oy; }
        if (STROKE_CACHE.size > 600) STROKE_CACHE.delete(STROKE_CACHE.keys().next().value);
        STROKE_CACHE.set(key, { t: T, np });
      }
    }
    if (!tris.length) return;
    const P0 = typeof style === 'string' ? parseColor(style) : null;
    const opaque = P0 && P0[3] * this.s.alpha * am >= 0.999 && (this.s.comp === 'source-over' || this.s.comp === 'copy');
    // a THIN see-through solid line (<= 3 device px, ordinary blending): drawn straight into the batch - where its corner pieces overlap
    // they are a hair darker, too small to see; the 2-pass stencil draw it used to get ended the batch at every outline (2026-11-07 phone perf)
    // ALSO DIRECT (2026-11-10, Galaxy Tab A11 at 4 FPS): glow lines ('lighter': an overlap only adds a little light) and, on phones / tablets
    // (fastStroke), every see-through line. Skill trails drawn as dozens of short segments made ~110 stencil passes a frame, each one
    // ending the batch - the dearest thing there is on a tile-based mobile GPU.
    const thin = P0 && (w <= 3 || this.s.comp === 'lighter' || this.fastStroke) && (this.s.comp === 'source-over' || this.s.comp === 'lighter');
    if (opaque || thin) {
      const P = this.paintOf(style, 'c' + this.s.clip, am);
      this.use(P.key);
      this.pushTris(tris, P.col);
      return;
    }
    const D = this.s.clip;
    this.use({ mode: 0, tex: null, comp: 'source-over', st: 's' + D, pid: 0, pv: 0 });
    this.pushTris(tris, [0, 0, 0, 0]);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < tris.length; i += 2) { const x = tris[i], y = tris[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    this.cover(style, x0, y0, x1, y1, am);
  }
  pushTris(t, c) {
    for (let i = 0; i < t.length; i += 6) {
      this.room(3);
      this.v(t[i], t[i + 1], 0, 0, c[0], c[1], c[2], c[3]);
      this.v(t[i + 2], t[i + 3], 0, 0, c[0], c[1], c[2], c[3]);
      this.v(t[i + 4], t[i + 5], 0, 0, c[0], c[1], c[2], c[3]);
    }
  }

  // ---------------------------------------------------------------- clip
  clip(a, b) {
    let rule = 'nonzero';
    if (typeof a === 'string') rule = a; else if (typeof b === 'string') rule = b;
    const D = this.s.clip;
    if (D >= 15) return;
    const subs = this.path.filter((p) => p.pts.length >= 6);
    // winding of the clip path inside the current clip
    this.use({ mode: 0, tex: null, comp: 'source-over', st: (rule === 'evenodd' ? 'e' : 'w') + D, pid: 0, pv: 0 });
    for (const sp of subs) {
      const pts = sp.pts, n = pts.length / 2;
      this.room((n - 2) * 3);
      for (let i = 1; i < n - 1; i++) {
        this.v(pts[0], pts[1], 0, 0, 0, 0, 0, 0); this.v(pts[i * 2], pts[i * 2 + 1], 0, 0, 0, 0, 0, 0); this.v(pts[i * 2 + 2], pts[i * 2 + 3], 0, 0, 0, 0, 0, 0);
      }
    }
    this.flush();
    // covered pixels (depth D, low bits != 0) -> depth D+1 with the low bits cleared:
    // stencilFunc(NOTEQUAL, ref, 0x0f) compares the low bits only (the ref's are 0) -> passes where low != 0;
    // REPLACE writes the ref = (D+1) << 4. Only depth-D pixels can have low bits set (the winding pass tested that).
    const gl = this.gl;
    this.batch = null;
    gl.colorMask(false, false, false, false);
    gl.stencilMask(0xff);
    gl.stencilFunc(gl.NOTEQUAL, (D + 1) << 4, 0x0f);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    this.drawFullQuadRaw();
    this.stencilMode = null;
    this.s.clip = D + 1;
  }
  /** restore() dropped clip depth to D: every pixel deeper than D goes back to D. */
  popClip(D) {
    this.flush();
    const gl = this.gl;
    gl.colorMask(false, false, false, false);
    gl.stencilMask(0xff);
    gl.stencilFunc(gl.LESS, (D << 4) | 15, 0xff);   // passes where value > D*16+15, i.e. depth > D
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);     // REPLACE writes the ref (D*16+15): fix the low bits next
    this.drawFullQuadRaw();
    gl.stencilMask(0x0f);
    gl.stencilFunc(gl.EQUAL, (D << 4) | 15, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO);
    this.drawFullQuadRaw();
    this.stencilMode = null;
    this.batch = null;
  }
  drawFullQuadRaw() {
    const gl = this.gl;
    this.applyBlend('source-over');
    gl.uniform1i(this.u.mode, 0);
    const V = this.verts, W = this.w, H = this.h;
    const q = [0, 0, W, 0, W, H, 0, 0, W, H, 0, H];
    for (let i = 0; i < 6; i++) { const o = i * FLOATS; V[o] = q[i * 2]; V[o + 1] = q[i * 2 + 1]; for (let k = 2; k < FLOATS; k++) V[o + k] = 0; }
    this.drawRaw6();
  }

  // ---------------------------------------------------------------- images
  drawImage(img, a, b, c, d, e, f, g, h) {
    if (!img) return;
    let sx = 0, sy = 0, sw, sh, dx, dy, dw, dh;
    const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height;
    if (!iw || !ih) return;
    if (e === undefined) { sw = iw; sh = ih; dx = a; dy = b; dw = c === undefined ? iw : c; dh = d === undefined ? ih : d; }
    else { sx = a; sy = b; sw = c; sh = d; dx = e; dy = f; dw = g; dh = h; }
    if (!dw || !dh || !sw || !sh) return;
    if (this.divert) { if (this.s.alpha > 0 && img.complete !== false) this.divert(img, sx, sy, sw, sh, dx, dy, dw, dh, this.s.m, this.s.alpha, this.s.comp); return; }   // PixiJS world layer (core/pixi_layer.js)
    const r = this.texFor(img, this.s.smooth);
    if (!r) return;
    const ga = this.s.alpha;
    if (ga <= 0) return;
    this.use({ mode: 1, tex: r.tex, comp: this.s.comp, st: 'c' + this.s.clip, pid: 0, pv: 0 });
    const u0 = sx / iw, v0 = sy / ih, u1 = (sx + sw) / iw, v1 = (sy + sh) / ih;
    const p0 = this.tx(dx, dy), p1 = this.tx(dx + dw, dy), p2 = this.tx(dx + dw, dy + dh), p3 = this.tx(dx, dy + dh);
    this.room(6);
    this.v(p0[0], p0[1], u0, v0, ga, ga, ga, ga); this.v(p1[0], p1[1], u1, v0, ga, ga, ga, ga); this.v(p2[0], p2[1], u1, v1, ga, ga, ga, ga);
    this.v(p0[0], p0[1], u0, v0, ga, ga, ga, ga); this.v(p2[0], p2[1], u1, v1, ga, ga, ga, ga); this.v(p3[0], p3[1], u0, v1, ga, ga, ga, ga);
  }
  /** The image's SHAPE filled with one colour (Canvas2D: a 'source-in' silhouette canvas) drawn at (dx, dy, dw, dh): done in the shader,
   *  so a hit flash / colour tint never builds + uploads a new canvas mid-fight (2026-11-08: those uploads stall old Android GPUs). */
  drawImageTint(img, color, dx, dy, dw, dh) {
    if (!img) return;
    if (this.divert) return false;   // PixiJS layer: the caller draws the canvas silhouette instead
    const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height;
    if (!iw || !ih || !dw || !dh) return;
    const ga = this.s.alpha;
    if (ga <= 0) return;
    const r = this.texFor(img, this.s.smooth);
    if (!r) return;
    const c = parseColor(color), a = c[3] * ga, R = c[0] * a, G = c[1] * a, B = c[2] * a;
    this.use({ mode: 1, tex: r.tex, comp: this.s.comp, st: 'c' + this.s.clip, pid: 0, pv: 0 });
    const p0 = this.tx(dx, dy), p1 = this.tx(dx + dw, dy), p2 = this.tx(dx + dw, dy + dh), p3 = this.tx(dx, dy + dh);
    this.room(6);
    const ti = this.ti; this.ti = ti + 8;
    this.v(p0[0], p0[1], 0, 0, R, G, B, a); this.v(p1[0], p1[1], 1, 0, R, G, B, a); this.v(p2[0], p2[1], 1, 1, R, G, B, a);
    this.v(p0[0], p0[1], 0, 0, R, G, B, a); this.v(p2[0], p2[1], 1, 1, R, G, B, a); this.v(p3[0], p3[1], 0, 1, R, G, B, a);
    this.ti = ti;
    return true;
  }
  /**
   * drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh) through the "map shader" (FS mode 5): animated heat / water shimmer.
   * fx {t: seconds, heat: texels, water: texels (blue-ish pixels only), glint: 0..1}. Used by world.js for the arena
   * background only; the Canvas2D fallback simply calls drawImage (callers check ctx.isGL).
   */
  drawImageFX(img, sx, sy, sw, sh, dx, dy, dw, dh, fx) {
    if (!img || !fx || this.divert) { this.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); return; }
    const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height;
    if (!iw || !ih || !dw || !dh || !sw || !sh) return;
    const r = this.texFor(img, this.s.smooth);
    if (!r) return;
    const ga = this.s.alpha;
    if (ga <= 0) return;
    this.use({ mode: 5, tex: r.tex, comp: this.s.comp, st: 'c' + this.s.clip, pid: 'fx' + (++this._fxId || (this._fxId = 1)), pv: 0,
      inv: IDENT3, lin: [fx.t || 0, fx.heat || 0, fx.water || 0, fx.glint || 0], pat: [1 / iw, 1 / ih] });
    const u0 = sx / iw, v0 = sy / ih, u1 = (sx + sw) / iw, v1 = (sy + sh) / ih;
    const p0 = this.tx(dx, dy), p1 = this.tx(dx + dw, dy), p2 = this.tx(dx + dw, dy + dh), p3 = this.tx(dx, dy + dh);
    this.room(6);
    this.v(p0[0], p0[1], u0, v0, ga, ga, ga, ga); this.v(p1[0], p1[1], u1, v0, ga, ga, ga, ga); this.v(p2[0], p2[1], u1, v1, ga, ga, ga, ga);
    this.v(p0[0], p0[1], u0, v0, ga, ga, ga, ga); this.v(p2[0], p2[1], u1, v1, ga, ga, ga, ga); this.v(p3[0], p3[1], u0, v1, ga, ga, ga, ga);
  }
  createLinearGradient(x0, y0, x1, y1) { return new GLGradient('linear', [x0, y0, x1, y1]); }
  createRadialGradient(x0, y0, r0, x1, y1, r1) { return new GLGradient('radial', [x0, y0, r0, x1, y1, r1]); }
  createPattern(img, rep) { return new GLPattern(img, rep); }

  // ---------------------------------------------------------------- text
  measureText(t) {
    // MEMO (2026-11-08, camp at 3.6 FPS with the CPU 20x slower = the Android tablet): the camp measures the same labels every frame;
    // native measureText + the Thai width check were ~10 % of a frame. Font -> text -> metrics, dropped when a web font arrives.
    t = String(t);
    const f = this.s.font;
    if (this._mDirty !== fontsDirty) { this._mDirty = fontsDirty; this._mm = new Map(); this._mN = 0; }
    let M = this._mm.get(f);
    if (!M) { M = new Map(); this._mm.set(f, M); }
    let r = M.get(t);
    if (r) return r;
    const g = this.mctx; if (this._mFont !== f) { g.font = f; this._mFont = f; }   // (reading g.font back each call was ~1 % of a camp frame)
    const m = g.measureText(t);
    const w = THAI.test(t) ? thaiWidth(g, t, m.width) : m.width;   // iOS: the real width, so layouts (centring, wrapping, plates sized to their text) fit
    r = { width: w, actualBoundingBoxLeft: m.actualBoundingBoxLeft, actualBoundingBoxRight: w === m.width ? m.actualBoundingBoxRight : w, actualBoundingBoxAscent: m.actualBoundingBoxAscent, actualBoundingBoxDescent: m.actualBoundingBoxDescent,
      fontBoundingBoxAscent: m.fontBoundingBoxAscent, fontBoundingBoxDescent: m.fontBoundingBoxDescent };
    if (++this._mN > 20000) { this._mm = new Map(); this._mN = 0; this._mm.set(f, M = new Map()); }
    M.set(t, r);
    return r;
  }   // (reading g.font back each call was ~1 % of a camp frame)
  /** Outlined label in ONE bitmap (render.js text(): outline + fill used to be two bitmaps, two lookups, two quads per label). Colours
   *  are baked in; the current font / align / baseline / lineWidth / lineJoin / miterLimit are used like strokeText + fillText. */
  drawTextOutlined(t, x, y, maxW, fill, stroke) { this._outline = { fill, stroke }; try { this.drawText(String(t), x, y, maxW, true); } finally { this._outline = null; } }
  fillText(t, x, y, maxW) { this.drawText(String(t), x, y, maxW, false); }
  strokeText(t, x, y, maxW) { this.drawText(String(t), x, y, maxW, true); }
  drawText(t, x, y, maxW, stroke) {
    if (!t) return;
    const s = this.s, style = stroke ? s.stroke : s.fill;
    const sc = Math.min(4, Math.max(0.25, Math.ceil(this.devScale() * 8) / 8));
    const grad = style instanceof GLGradient ? style : null;
    if (style instanceof GLPattern) return;
    const ga = s.alpha;
    if (ga <= 0) return;
    // ANIMATED SIZES (2026-11-08: the camp's "+1 EXP" pop grows its font every frame = a new bitmap + GPU upload EVERY frame): a font size
    // that is not a whole px is drawn from the whole-px bitmap, scaled by q (outline a hair thicker / thinner, not visible)
    let q = 1;
    const font0 = s.font;
    if (!grad) {
      const fm = /(\d+\.\d+)px/.exec(font0);
      if (fm) { const f = +fm[1], b = Math.max(1, Math.round(f)); q = f / b; s.font = font0.replace(fm[0], b + 'px'); if (maxW != null) maxW /= q; }
    }
    try { this._drawText(t, x, y, maxW, stroke, sc, grad, style, ga, q); } finally { s.font = font0; }
  }
  _drawText(t, x, y, maxW, stroke, sc, grad, style, ga, q) {
    const s = this.s;
    // NUMBERS (damage / heal pops, counters, timers - a new string every hit): drawn from one bitmap per CHARACTER, so a new value is never
    // a new bitmap + upload (2026-11-08 slow tablet). Outlines of all characters first, then the fills (no seams where they touch).
    if ((!grad || (grad.kind === 'linear' && grad.args[0] === grad.args[2])) && maxW == null && !this._inChars && t.length > 1 && t.length <= 16 && NUM_RE.test(t)) { this._drawChars(t, x, y, stroke, sc, style, ga, q, grad); return; }
    let key = s.font + '\u0001' + t + '\u0001' + s.align + s.baseline + (maxW == null ? '' : '|' + maxW) + '|' + sc;
    if (stroke) key += '|S' + s.lw + s.join + s.miter;
    const O = this._outline;
    if (O) key += '|O' + O.fill + '|' + O.stroke;
    if (grad) {
      // a VERTICAL linear gradient (the usual damage-number fill) does not depend on x: one bitmap per string wherever it is drawn
      const vert = grad.kind === 'linear' && grad.args[0] === grad.args[2];
      key += '|G' + grad.kind + grad.sig() + ':' + (vert ? (grad.args[1] - y) + ',' + (grad.args[3] - y) : grad.args.map((v, i) => (i % 3 === 2 && grad.kind === 'radial' ? v : v - (i % 2 ? y : x))).join(','));
    }
    const A = this.atlas;
    // a web font arrived (2026-11-07 phones: the fill baked with the fallback font + the outline with the real one = crooked text): re-bake
    if (fontsDirty !== this._fontsSeen) { this._fontsSeen = fontsDirty; this.flush(); A.reset(); }
    let e = A.map.get(key);
    if (!e) {
      e = this.rasterText(t, x, y, maxW, stroke, sc, grad, O);
      if (!e) return;
      let slot = A.alloc(e.cw, e.ch);
      if (!slot) { this.flush(); A.reset(); slot = A.alloc(e.cw, e.ch); if (!slot) return; }
      const gl = this.gl;
      this.flush();
      gl.bindTexture(gl.TEXTURE_2D, slot.page.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, slot.x, slot.y, gl.RGBA, gl.UNSIGNED_BYTE, this.txt);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      e.page = slot.page; e.ax = slot.x; e.ay = slot.y;
      A.map.set(key, e);
    }
    // colour: solid styles tint the white glyphs; gradients were baked in colour
    let col;
    if (grad || O) col = [ga, ga, ga, ga];
    else { const c = parseColor(typeof style === 'string' ? style : '#000'), a = c[3] * ga; col = [c[0] * a, c[1] * a, c[2] * a, a]; }
    this.use({ mode: 1, tex: e.page.tex, comp: s.comp, st: 'c' + s.clip, pid: 0, pv: 0 });
    // quad in user space: bitmap covers [x + e.ox, y + e.oy] .. + (cw, ch) / sc   (x q: a fractional font size, see drawText)
    const k = q / sc, ux0 = x + e.ox * k, uy0 = y + e.oy * k, ux1 = ux0 + e.cw * k, uy1 = uy0 + e.ch * k;
    const p0 = this.tx(ux0, uy0), p1 = this.tx(ux1, uy0), p2 = this.tx(ux1, uy1), p3 = this.tx(ux0, uy1);
    const u0 = e.ax / ATLAS, v0 = e.ay / ATLAS, u1 = (e.ax + e.cw) / ATLAS, v1 = (e.ay + e.ch) / ATLAS;
    this.room(6);
    this.v(p0[0], p0[1], u0, v0, col[0], col[1], col[2], col[3]); this.v(p1[0], p1[1], u1, v0, col[0], col[1], col[2], col[3]); this.v(p2[0], p2[1], u1, v1, col[0], col[1], col[2], col[3]);
    this.v(p0[0], p0[1], u0, v0, col[0], col[1], col[2], col[3]); this.v(p2[0], p2[1], u1, v1, col[0], col[1], col[2], col[3]); this.v(p3[0], p3[1], u0, v1, col[0], col[1], col[2], col[3]);
  }
  _drawChars(t, x, y, stroke, sc, style, ga, q, grad = null) {
    const s = this.s, O = this._outline, al = s.align;
    let W = 0;
    const ws = [];
    for (const ch of t) { const w = this.measureText(ch).width * q; ws.push(w); W += w; }
    let cx = al === 'center' ? x - W / 2 : (al === 'right' || al === 'end') ? x - W : x;
    const x0 = cx;
    this._inChars = true; s.align = 'left';
    try {
      if (O) {   // outline pass, then fill pass (tinted white glyphs)
        this._outline = null;
        const fs = s.stroke, ff = s.fill;
        s.stroke = O.stroke; let i = 0; cx = x0;
        for (const ch of t) { if (ch !== ' ') this._drawText(ch, cx, y, null, true, sc, null, O.stroke, ga, q); cx += ws[i++]; }
        s.fill = O.fill; i = 0; cx = x0;
        for (const ch of t) { if (ch !== ' ') this._drawText(ch, cx, y, null, false, sc, null, O.fill, ga, q); cx += ws[i++]; }
        s.stroke = fs; s.fill = ff; this._outline = O;
      } else {
        let i = 0;
        for (const ch of t) { if (ch !== ' ') this._drawText(ch, cx, y, null, stroke, sc, grad, style, ga, q); cx += ws[i++]; }
      }
    } finally { this._inChars = false; s.align = al; }
  }
  /** Rasterise one string (white, or the gradient) into this.txt; returns {cw, ch, ox, oy} (offsets in bitmap px). */
  rasterText(t, x, y, maxW, stroke, sc, grad, O) {
    const s = this.s, g = this.tg;
    g.font = s.font; g.textAlign = s.align; g.textBaseline = s.baseline;
    const m = g.measureText(t);
    const fpx = +((/(\d+(?:\.\d+)?)px/.exec(s.font) || [])[1]) || 10, thai = THAI.test(t);
    // iOS (Safari AND Chrome: both are WebKit there) measures a THAI line too short (user 2026-11-07 photos: "เตียวหุย" drawn as "เตียะ",
    // "ชนะศึก!" as "ชนะ", centred lines pushed right). Then the game lays the line out itself: its width = the letters measured one by
    // one (thaiWidth), drawn LEFT-aligned from where that width says the line starts - the browser's own (wrong) centring is not used.
    const fixW = thai ? thaiWidth(g, t, m.width) : m.width, self = fixW !== m.width;
    let tw = fixW;
    const sx = maxW != null && maxW > 0 && tw > maxW ? maxW / tw : 1;
    tw *= sx;
    const al = s.align, bl = s.baseline;
    const aL = al === 'center' ? tw / 2 : (al === 'right' || al === 'end') ? tw : 0, aR = tw - aL;
    const up = bl === 'top' || bl === 'hanging' ? 0.15 : bl === 'middle' ? 0.62 : bl === 'bottom' || bl === 'ideographic' ? 1.3 : 1.0;
    const dn = bl === 'top' || bl === 'hanging' ? 1.3 : bl === 'middle' ? 0.62 : bl === 'bottom' || bl === 'ideographic' ? 0.15 : 0.38;
    const k = thai ? 1.2 : 1;   // Thai stacks marks above and vowels below
    const mAsc = m.actualBoundingBoxAscent, mDesc = m.actualBoundingBoxDescent, mL = m.actualBoundingBoxLeft, mR = m.actualBoundingBoxRight;
    const ascS = Math.max(Number.isFinite(mAsc) ? mAsc : 0, fpx * up * k), descS = Math.max(Number.isFinite(mDesc) ? mDesc : 0, fpx * dn * k);
    const extra = fpx * 0.12;   // italic / outline overhang
    // the browser's ink box is trusted only when it is not the broken iOS one
    const left = (self ? aL : Math.max(Number.isFinite(mL) ? mL * sx : 0, aL)) + extra, right = (self ? aR : Math.max(Number.isFinite(mR) ? mR * sx : 0, aR)) + extra;
    const drawX = self ? -aL : 0;   // self layout: where the line starts (left-aligned) relative to the anchor
    const pad = Math.ceil((stroke ? s.lw / 2 : 0) + 2);
    // bitmap box in user units relative to the anchor (x, y)
    const bx0 = -left - pad, by0 = -ascS - pad, bx1 = right + pad, by1 = descS + pad;
    const cw = Math.max(1, Math.ceil((bx1 - bx0) * sc)), ch = Math.max(1, Math.ceil((by1 - by0) * sc));
    if (cw > ATLAS || ch > ATLAS) return null;
    const c = this.txt;
    c.width = cw; c.height = ch;
    g.setTransform(sc, 0, 0, sc, -bx0 * sc, -by0 * sc);
    g.font = s.font; g.textAlign = self ? 'left' : s.align; g.textBaseline = s.baseline;
    if (stroke) { g.lineWidth = s.lw; g.lineJoin = s.join; g.miterLimit = s.miter; }
    const mw = self ? (maxW != null && maxW > 0 ? Math.min(maxW, tw) : undefined) : (maxW == null ? undefined : maxW);
    // gradients are in user space: shift them so the anchor (x, y) maps to (0, 0)
    // GRADIENT TEXT: white glyphs first, then the gradient laid over them ('source-in'). iOS Safari fills gradient text inside the box it
    // measures for the string, which for Thai is only the first glyph (user 2026-11-07 photos: "ชนะ" = "ช" + black outline) - never fill text with a gradient directly
    if (O) { g.strokeStyle = O.stroke; g.strokeText(t, drawX, 0, mw); g.fillStyle = O.fill; g.fillText(t, drawX, 0, mw); return { cw, ch, ox: bx0 * sc, oy: by0 * sc }; }
    if (stroke) { g.strokeStyle = '#ffffff'; g.strokeText(t, drawX, 0, mw); }
    else { g.fillStyle = '#ffffff'; g.fillText(t, drawX, 0, mw); }
    if (grad) { g.globalCompositeOperation = 'source-in'; g.fillStyle = grad.native(g, -x, -y); g.fillRect(bx0, by0, bx1 - bx0, by1 - by0); g.globalCompositeOperation = 'source-over'; }
    return { cw, ch, ox: bx0 * sc, oy: by0 * sc };
  }

  // ---------------------------------------------------------------- misc canvas API
  isPointInPath() { return false; }
  getImageData(x, y, w, h) {
    this.flush();
    const gl = this.gl, out = new Uint8ClampedArray(w * h * 4);
    gl.readPixels(x, this.h - y - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
    // flip rows (GL origin is bottom-left)
    const row = w * 4, tmp = new Uint8ClampedArray(row);
    for (let j = 0; j < h >> 1; j++) {
      const a = j * row, b = (h - 1 - j) * row;
      tmp.set(out.subarray(a, a + row)); out.copyWithin(a, b, b + row); out.set(tmp, b);
    }
    return typeof ImageData !== 'undefined' ? new ImageData(out, w, h) : { data: out, width: w, height: h };
  }
  putImageData() { /* not used on the main canvas */ }
}

// ------------------------------------------------------------------ geometry helpers
const THAI = /[฀-๿]/;
const NUM_RE = /^[0-9+\-.,:%/xX×! ]+$/;
/** A Thai line's width: the browser's, unless the letters measured one by one add up to clearly more (the iOS WebKit bug) -> that sum.
 *  Thai marks above / below have no advance, so on a correct browser the sum is about the same and the browser's value is kept. */
const TW = new Map();
function thaiWidth(g, t, w) {
  const key = g.font + '|' + t; let v = TW.get(key);
  if (v === undefined) {
    let sum = 0; for (const ch of t) sum += g.measureText(ch).width;
    v = sum > w * 1.08 + 1 ? sum : -1;
    if (TW.size > 3000) TW.clear();
    TW.set(key, v);
  }
  return v < 0 ? w : v;
}
let fontsDirty = 0;
if (typeof document !== 'undefined' && document.fonts && document.fonts.addEventListener) {
  try { document.fonts.addEventListener('loadingdone', () => { fontsDirty++; }); } catch (e) { /* old browser */ }
}
const IDENT3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
const TEX_BUDGET = 180 * 1048576, TEX_IDLE_FRAMES = 600;   // evictOld: 180 MB on the GPU; unused for 600 frames (~20 s at 30 FPS)
export const STROKE_STATS = { n: 0, hit: 0 };
const STROKE_CACHE = new Map();   // stroke outline hash -> triangles relative to the first point (strokePath)
function invMat3(m) {
  // canvas matrix [a b c d e f] maps user -> device; returns column-major mat3 of device -> user
  const a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5];
  const det = a * d - b * c || 1e-9;
  const ia = d / det, ib = -b / det, ic = -c / det, id = a / det;
  const ie = -(ia * e + ic * f), iff = -(ib * e + id * f);
  return new Float32Array([ia, ib, 0, ic, id, 0, ie, iff, 1]);
}
export function isConvex(p) {
  const n = p.length / 2;
  if (n < 3) return false;
  let sign = 0, turns = 0;
  for (let i = 0; i < n; i++) {
    const ax = p[i * 2], ay = p[i * 2 + 1], bx = p[((i + 1) % n) * 2], by = p[((i + 1) % n) * 2 + 1], cx = p[((i + 2) % n) * 2], cy = p[((i + 2) % n) * 2 + 1];
    const cr = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    if (Math.abs(cr) < 1e-7) continue;
    const sg = cr > 0 ? 1 : -1;
    if (!sign) sign = sg; else if (sg !== sign) return false;
    const a1 = Math.atan2(by - ay, bx - ax), a2 = Math.atan2(cy - by, cx - bx);
    let da = a2 - a1;
    while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
    turns += da;
  }
  return sign !== 0 && Math.abs(turns) < TAU + 0.5;
}
export function dedupe(p) {
  const o = [p[0], p[1]];
  for (let i = 2; i < p.length; i += 2) {
    const x = p[i], y = p[i + 1], lx = o[o.length - 2], ly = o[o.length - 1];
    if (Math.abs(x - lx) > 1e-4 || Math.abs(y - ly) > 1e-4) o.push(x, y);
  }
  return o;
}
export function dashify(pts, closed, dash, off) {
  const P = closed ? pts.concat([pts[0], pts[1]]) : pts;
  const total = dash.reduce((a, b) => a + b, 0);
  if (total <= 0) return [{ pts, closed }];
  let di = 0, rem = dash[0], on = true;
  let o = ((off % total) + total) % total;
  while (o > 0) { if (o >= rem) { o -= rem; di = (di + 1) % dash.length; rem = dash[di]; on = !on; } else { rem -= o; o = 0; } }
  const runs = [];
  let cur = on ? [P[0], P[1]] : null;
  for (let i = 2; i < P.length; i += 2) {
    let ax = P[i - 2], ay = P[i - 1];
    const bx = P[i], by = P[i + 1];
    let len = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / (len || 1), uy = (by - ay) / (len || 1);
    while (len > 0) {
      const step = Math.min(rem, len);
      ax += ux * step; ay += uy * step; len -= step; rem -= step;
      if (on) cur.push(ax, ay);
      if (rem <= 1e-6) {
        di = (di + 1) % dash.length; rem = dash[di]; on = !on;
        if (on) cur = [ax, ay]; else { if (cur && cur.length >= 4) runs.push({ pts: cur, closed: false }); cur = null; }
      }
    }
  }
  if (on && cur && cur.length >= 4) runs.push({ pts: cur, closed: false });
  return runs;
}
function pushTri(t, ax, ay, bx, by, cx, cy) { t.push(ax, ay, bx, by, cx, cy); }
function fan(t, cx, cy, r, a0, a1) {
  const n = Math.max(3, Math.min(48, Math.ceil(Math.abs(a1 - a0) * Math.sqrt(r) * 1.2)));
  let px = cx + Math.cos(a0) * r, py = cy + Math.sin(a0) * r;
  for (let i = 1; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    pushTri(t, cx, cy, px, py, x, y); px = x; py = y;
  }
}
function capDot(t, x, y, hw, cap) {
  if (cap === 'round') fan(t, x, y, hw, 0, TAU);
  else { pushTri(t, x - hw, y - hw, x + hw, y - hw, x + hw, y + hw); pushTri(t, x - hw, y - hw, x + hw, y + hw, x - hw, y + hw); }
}
/** Expand a polyline into triangles (device px). hw = half width. */
function strokePoly(t, p, closed, hw, join, cap, miterLimit) {
  let n = p.length / 2;
  if (closed && n > 2 && Math.abs(p[0] - p[(n - 1) * 2]) < 1e-4 && Math.abs(p[1] - p[(n - 1) * 2 + 1]) < 1e-4) { p = p.slice(0, -2); n--; }
  if (n < 2) return;
  const segN = closed ? n : n - 1;
  for (let i = 0; i < segN; i++) {
    let ax = p[i * 2], ay = p[i * 2 + 1], bx = p[((i + 1) % n) * 2], by = p[((i + 1) % n) * 2 + 1];
    const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy * hw, ny = ux * hw;
    if (!closed && cap === 'square') {
      if (i === 0) { ax -= ux * hw; ay -= uy * hw; }
      if (i === segN - 1) { bx += ux * hw; by += uy * hw; }
    }
    pushTri(t, ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny);
    pushTri(t, ax + nx, ay + ny, bx - nx, by - ny, ax - nx, ay - ny);
  }
  // joins
  const first = closed ? 0 : 1, last = closed ? n : n - 1;
  for (let i = first; i < last; i++) {
    const px = p[((i - 1 + n) % n) * 2], py = p[((i - 1 + n) % n) * 2 + 1], x = p[i * 2], y = p[i * 2 + 1], qx = p[((i + 1) % n) * 2], qy = p[((i + 1) % n) * 2 + 1];
    const d1x = x - px, d1y = y - py, d2x = qx - x, d2y = qy - y;
    const l1 = Math.hypot(d1x, d1y) || 1, l2 = Math.hypot(d2x, d2y) || 1;
    const u1x = d1x / l1, u1y = d1y / l1, u2x = d2x / l2, u2y = d2y / l2;
    const cr = u1x * u2y - u1y * u2x;
    if (Math.abs(cr) < 1e-6 && u1x * u2x + u1y * u2y > 0) continue;   // straight
    // outer side: normals on the side opposite to the turn
    const s = cr > 0 ? -1 : 1;
    const n1x = -u1y * hw * s, n1y = u1x * hw * s, n2x = -u2y * hw * s, n2y = u2x * hw * s;
    if (join === 'round') {   // only the outer wedge (was a whole circle at EVERY corner: ~20-48 triangles each on arcs / rounded rects, 2026-11-07 phone perf)
      const b0 = Math.atan2(n1y, n1x); let d = Math.atan2(n2y, n2x) - b0;
      if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
      if (Math.abs(d) < 0.35) pushTri(t, x, y, x + n1x, y + n1y, x + n2x, y + n2y); else fan(t, x, y, hw, b0, b0 + d);
      continue;
    }
    pushTri(t, x, y, x + n1x, y + n1y, x + n2x, y + n2y);   // bevel
    if (join !== 'bevel') {
      const mx = n1x + n2x, my = n1y + n2y, ml = Math.hypot(mx, my) || 1;
      const cosH = (n1x * mx + n1y * my) / (hw * ml);
      const mlen = hw / Math.max(1e-3, cosH);
      if (mlen / hw <= miterLimit) {
        const tx = x + (mx / ml) * mlen, ty = y + (my / ml) * mlen;
        pushTri(t, x + n1x, y + n1y, tx, ty, x + n2x, y + n2y);
      }
    }
  }
  if (!closed && cap === 'round') {
    const ax = p[0], ay = p[1], bx = p[2], by = p[3];
    const a = Math.atan2(by - ay, bx - ax);
    fan(t, ax, ay, hw, a + Math.PI / 2, a + Math.PI * 1.5);
    const cx = p[(n - 1) * 2], cy = p[(n - 1) * 2 + 1], dx = p[(n - 2) * 2], dy = p[(n - 2) * 2 + 1];
    const b = Math.atan2(cy - dy, cx - dx);
    fan(t, cx, cy, hw, b - Math.PI / 2, b + Math.PI / 2);
  }
}
