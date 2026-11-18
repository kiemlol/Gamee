// Drawing helpers (all take ctx first). Expensive looks (panels, silhouettes, glows, shadows)
// are rendered once into cached offscreen canvases and blitted.
import { Q } from './quality.js';
import { assets } from './assets.js';
import { createCanvas } from './env.js';

export const FONT_DISPLAY = '"Lilita One", "Kanit", "Arial Black", sans-serif';
export const FONT_BODY = '"Alegreya", "Kanit", Georgia, serif';
// Thai (settings.lang 'th'): Kanit first so Thai and the Latin words inside it share one face (see fontStr).
export const FONT_DISPLAY_TH = '"Kanit", "Lilita One", "Arial Black", sans-serif';
export const FONT_BODY_TH = '"Kanit", "Alegreya", Georgia, serif';
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- color utils
const rgbCache = new Map();
/** '#rrggbb' | '#rgb' | 'rgb(...)' -> [r,g,b] */
export function parseColor(c) {
  let v = rgbCache.get(c);
  if (v) return v;
  v = [255, 255, 255];
  if (typeof c === 'string') {
    if (c[0] === '#') {
      let h = c.slice(1);
      if (h.length === 3 || h.length === 4) h = h.split('').map((ch) => ch + ch).join('');
      v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    } else {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (m) { const p = m[1].split(',').map((s) => parseFloat(s)); v = [p[0], p[1], p[2]]; }
      else if (c.startsWith('hsl')) v = [200, 200, 200];
    }
  }
  if (v.some((n) => Number.isNaN(n))) v = [255, 255, 255];
  rgbCache.set(c, v);
  return v;
}
const rgbaCache = new Map();
/** color with alpha -> 'rgba(r,g,b,a)' (cached, alpha quantized to 1/100) */
export function rgba(c, a = 1) {
  const q = Math.round(Math.max(0, Math.min(1, a)) * 100);
  const key = c + '|' + q;
  let s = rgbaCache.get(key);
  if (!s) {
    const [r, g, b] = parseColor(c);
    s = `rgba(${r | 0},${g | 0},${b | 0},${q / 100})`;
    if (rgbaCache.size > 4000) rgbaCache.clear();
    rgbaCache.set(key, s);
  }
  return s;
}
/** lighten (amt>0) / darken (amt<0) a color, amt in -1..1 */
export function shade(c, amt) {
  const key = c + '~' + amt;
  let s = rgbaCache.get(key);
  if (s) return s;
  const [r, g, b] = parseColor(c);
  const f = (v) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  s = `rgb(${f(r)},${f(g)},${f(b)})`;
  rgbaCache.set(key, s);
  return s;
}

// ---------------------------------------------------------------- sprite caches
const silhouettes = new WeakMap(); // img -> Map(color -> canvas)
const mips = new WeakMap();        // img -> [half, quarter]

export function silhouette(img, color) {
  let m = silhouettes.get(img);
  if (!m) { m = new Map(); silhouettes.set(img, m); }
  let c = m.get(color);
  if (!c) {
    c = createCanvas(img.width, img.height);
    if (!c) return img;
    const g = c.getContext('2d');
    try {
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    } catch (e) { /* ignore */ }
    m.set(color, c);
  }
  return c;
}

/** drawImage(silhouette(img, color), dx, dy, dw, dh) - on WebGL done in the shader (gl2d drawImageTint): no canvas per sprite + colour. */
// PHONES / TABLETS (2026-11-10 Tab A11 on Canvas2D, "มอนออกมาเยอะๆ กระตุก"): no CPU half-size copies (mipFor) and no white copy per
// frame for the hit flash - every new foe's frames made new canvases mid-fight (draw + upload each). setLiteSprites(true) from touch.js.
let LITE = false;
export function setLiteSprites(v) { LITE = !!v; }
export function drawSil(ctx, img, color, dx, dy, dw, dh) {
  if (ctx.drawImageTint && ctx.drawImageTint(img, color, dx, dy, dw, dh) !== false) return;
  if (LITE && color === '#ffffff') {   // the hit flash: the sprite added on top twice (brightens it the same moment, no copy)
    const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(img, dx, dy, dw, dh); ctx.drawImage(img, dx, dy, dw, dh);
    ctx.globalCompositeOperation = op; return;
  }
  ctx.drawImage(silhouette(img, color), dx, dy, dw, dh);
}

const glowSils = new WeakMap();    // img -> Map(key -> {c, pad})
/**
 * V8 Book: any sprite as a polished "not discovered yet" silhouette: dark navy body (a faint sheen on top) inside a
 * soft glow outline. Cached per image (+ colours). o {fill, glow}. -> {c: canvas (img size + pad on every side), pad}.
 * drawSprite(ctx, id, x, y, {sil: true | {fill, glow}}) draws it in place of the sprite (same anchor / size).
 */
export function glowSilhouette(img, o = null) {
  const fill = (o && o.fill) || '#151b38', glowCol = (o && o.glow) || '#9fc0ff', key = fill + glowCol;
  let m = glowSils.get(img);
  if (!m) { m = new Map(); glowSils.set(img, m); }
  let r = m.get(key);
  if (r) return r;
  const pad = Math.max(3, Math.round(Math.max(img.width, img.height) / 40));
  const c = createCanvas(img.width + pad * 2, img.height + pad * 2);
  r = { c: c || img, pad: c ? pad : 0 };
  if (c) {
    const g = c.getContext('2d');
    try {
      const halo = silhouette(img, glowCol);
      for (const [k, a] of [[1, 0.07], [0.66, 0.12], [0.36, 0.3], [0.16, 0.55]]) {   // soft outline: rings of stamps
        g.globalAlpha = a;
        for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2; g.drawImage(halo, pad + Math.cos(an) * pad * k, pad + Math.sin(an) * pad * k); }
      }
      g.globalAlpha = 1;
      const body = createCanvas(img.width, img.height), bg = body.getContext('2d');
      bg.drawImage(silhouette(img, fill), 0, 0);
      bg.globalCompositeOperation = 'source-atop';
      const grd = bg.createLinearGradient(0, 0, 0, img.height);
      grd.addColorStop(0, 'rgba(110,130,210,0.45)'); grd.addColorStop(0.45, 'rgba(60,72,140,0.12)'); grd.addColorStop(1, 'rgba(0,0,0,0.25)');
      bg.fillStyle = grd; bg.fillRect(0, 0, img.width, img.height);
      g.drawImage(body, pad, pad);
    } catch (e) { /* ignore */ }
  }
  m.set(key, r);
  return r;
}

let pixelScale = 1;
/** Device px per logical px of the main canvas (engine.render sets it): smaller canvases / render scale pick smaller mips. */
export function setPixelScale(k) { pixelScale = k > 0 ? Math.min(1, k) : 1; }
export function getPixelScale() { return pixelScale; }
export function mipFor(img, scale) {
  if (LITE || scale > 0.55 || !img.width || img.width < 96) return img;
  let m = mips.get(img);
  if (!m) { m = []; mips.set(img, m); }
  const level = scale > 0.28 ? 0 : 1;
  if (!m[level]) {
    const src = level === 0 ? img : mipFor(img, 0.5);
    const c = createCanvas(Math.max(1, Math.round(src.width / 2)), Math.max(1, Math.round(src.height / 2)));
    if (!c) return img;
    const g = c.getContext('2d');
    try { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); } catch (e) { /* */ }
    m[level] = c;
  }
  return m[level];
}

const BOUNDED = new Set(['heroes', 'enemies', 'bosses', 'props']);
function refBounds(id) {
  // frames of one character share the scale of frame 0 so poses don't change size
  const m = /_(\d+)$/.exec(id);
  if (m && m[1] !== '0') {
    const ref = id.slice(0, m.index) + '_0';
    if (assets.has(ref)) return assets.bounds(ref);
  }
  return assets.bounds(id);
}

/**
 * Draw a sprite anchored at (x,y) (default bottom-center = feet).
 * opts: {ax=0.5, ay=1, scale=1, sx=1, sy=1, flip=false, rot=0, alpha=1, flash=0, tint=null, tintAlpha=0.55, h=null, raw=false}
 *  h: draw so that the visible content of the sprite (frame 0 of its family) is h px tall.
 *  Sprite categories heroes/enemies/bosses/props anchor on the opaque content (feet), not the image box.
 */
export function drawSprite(ctx, imgOrId, x, y, opts = {}) {
  const id = typeof imgOrId === 'string' ? imgOrId : null;
  const img = id ? assets.img(id) : imgOrId;
  if (!img || !img.width) return;
  const { ax = 0.5, ay = 1, sx = 1, sy = 1, flip = false, rot = 0, alpha = 1, flash = 0, tint = null, tintAlpha = 0.55, h = null, raw = false } = opts;
  let scale = opts.scale == null ? 1 : opts.scale;
  const iw = img.width, ih = img.height;
  let anchorX = iw * ax, anchorY = ih * ay;
  if (id && !raw && BOUNDED.has(id.slice(0, id.indexOf('/')))) {
    const b = assets.bounds(id);
    if (h) scale *= (h / Math.max(1, refBounds(id).h)) * assets.skinK(id);
    anchorX = (ax === 0.5 && ay === 1) ? b.footX : b.x + b.w * ax;
    anchorY = b.y + b.h * ay;
  } else if (h) scale *= h / ih;
  if (alpha <= 0 || scale === 0) return;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  const kx = sx * scale * (flip ? -1 : 1), ky = sy * scale;
  ctx.scale(kx, ky);
  if (alpha < 1) ctx.globalAlpha *= alpha;
  // WebGL (core/gl2d.js): the GPU makes its own mipmaps - a CPU half-size canvas here was a NEW texture mid-fight (2026-11-07 phone stutter)
  const isGL = !!ctx.gl, src = isGL ? img : mipFor(img, Math.abs(ky) * (opts.zoom || 1) * pixelScale);
  if (opts.sil) {   // V8 Book: undiscovered entries -> navy silhouette with a soft glow outline (glowSilhouette)
    const gs = glowSilhouette(src, opts.sil === true ? null : opts.sil), pk = iw / Math.max(1, src.width);
    ctx.drawImage(gs.c, -anchorX - gs.pad * pk, -anchorY - gs.pad * pk, iw + gs.pad * 2 * pk, ih + gs.pad * 2 * pk);
    ctx.restore();
    return;
  }
  ctx.drawImage(src, -anchorX, -anchorY, iw, ih);
  if (tint) {
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * tintAlpha;
    drawSil(ctx, src, tint, -anchorX, -anchorY, iw, ih);
    ctx.globalAlpha = a;
  }
  if (flash > 0) {
    const a = ctx.globalAlpha;
    // the hit flash: a white silhouette over the sprite (WebGL: in the shader, no white copy per sprite to build + upload mid-fight)
    ctx.globalAlpha = a * Math.min(1, flash);
    if (isGL && ctx.divert) {   // PixiJS layer: the old GPU way, the sprite added on top twice ('lighter')
      const op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(src, -anchorX, -anchorY, iw, ih); ctx.drawImage(src, -anchorX, -anchorY, iw, ih);
      ctx.globalCompositeOperation = op;
    } else drawSil(ctx, src, '#ffffff', -anchorX, -anchorY, iw, ih);
    ctx.globalAlpha = a;
  }
  ctx.restore();
}

/** Size a sprite would be drawn at with {h} -> {w,h,scale} */
export function spriteSize(id, h) {
  const b = assets.bounds(id);
  const rb = refBounds(id);
  const scale = h ? h / Math.max(1, rb.h) : 1;
  return { w: b.w * scale, h: b.h * scale, scale };
}

// ---------------------------------------------------------------- soft sprites
let shadowSprite = null;
export function drawShadow(ctx, x, y, rx, ry = rx * 0.38, alpha = 0.35) {
  if (!shadowSprite) {
    shadowSprite = createCanvas(64, 64);
    const g = shadowSprite.getContext('2d');
    try {
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.85)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    } catch (e) { /* */ }
  }
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * alpha;
  ctx.drawImage(shadowSprite, x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = a;
}

const glowSprites = new Map();
/** Cached radial glow sprite (color center -> transparent), 128px. */
export function glowSprite(color, hard = 0) {
  const key = color + '|' + hard;
  let c = glowSprites.get(key);
  if (!c) {
    c = createCanvas(128, 128);
    const g = c.getContext('2d');
    try {
      const [r, gg, b] = parseColor(color);
      const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grd.addColorStop(0, `rgba(${r},${gg},${b},1)`);
      grd.addColorStop(Math.min(0.9, 0.18 + hard * 0.5), `rgba(${r},${gg},${b},${0.55 + hard * 0.3})`);
      grd.addColorStop(0.6, `rgba(${r},${gg},${b},${0.16 + hard * 0.2})`);
      grd.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    } catch (e) { /* */ }
    glowSprites.set(key, c);
  }
  return c;
}
/** Additive glow blob at (x,y) radius r. */
// BAKED SHAPES (2026-11-10, renderer plan step 3: skill effects drawn as vector shapes were most of a fight frame on phones):
// a shape is drawn ONCE into a small picture and then stamped like a sprite (one textured quad instead of building a path each frame)
const dotSprites = new Map(), bakedShapes = new Map();
/** A solid disc of one colour (64 px picture). */
export function dotSprite(color) {
  let c = dotSprites.get(color);
  if (!c) { c = createCanvas(64, 64); const g = c.getContext('2d'); try { g.fillStyle = color; g.beginPath(); g.arc(32, 32, 31, 0, Math.PI * 2); g.fill(); } catch (e) { /* */ } dotSprites.set(color, c); }
  return c;
}
/** Filled circle of radius r at (x, y) as a stamped picture (the current blend mode); same look as arc() + fill(). */
export function dot(ctx, x, y, r, color, alpha = 1) {
  if (!(r > 0) || alpha <= 0) return;
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * Math.min(1, alpha);
  ctx.drawImage(dotSprite(color), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = a;
}
/** A picture of w x h px drawn once by draw(g, w, h), kept by key. */
export function bakedShape(key, w, h, draw) {
  let c = bakedShapes.get(key);
  if (!c) { c = createCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h))); const g = c.getContext('2d'); try { draw(g, c.width, c.height); } catch (e) { /* */ } bakedShapes.set(key, c); }
  return c;
}

export function glow(ctx, x, y, r, color = '#ffd890', alpha = 0.6, hard = 0) {
  if (r <= 0 || alpha <= 0) return;
  if (Q.inWorld) { if (!Q.glow) return; alpha *= Q.fxA; }   // Options > Graphics (rooms only; menus keep their glows)
  const op = ctx.globalCompositeOperation, a = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a * Math.min(1, alpha);
  ctx.drawImage(glowSprite(color, hard), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = a;
  ctx.globalCompositeOperation = op;
}

// ---------------------------------------------------------------- text
// i18n (V4.1 scope): text() / wrapText() / measure() / button() draw the string AS GIVEN — the UI stays English in
// every language. Only character speech + blessing/curse card text is translated, by its caller (tr() in fx.js
// bubbles, hub_ui.speechBubble, story.js, run_ui.cardFace...). A string that contains Thai glyphs is drawn with the
// Thai font stack (Kanit first) so speech / Thai names render well.
const THAI_RE = /[฀-๿]/;
const IOS = (() => { try { const n = globalThis.navigator; return !!n && (/iPad|iPhone|iPod/.test(n.userAgent || '') || (/Macintosh/.test(n.userAgent || '') && (n.maxTouchPoints || 0) > 1)); } catch (e) { return false; } })();
function mixHex(a, b) { try { const A = parseColor(a), B = parseColor(b); return `rgb(${Math.round((A[0] + B[0]) / 2)},${Math.round((A[1] + B[1]) / 2)},${Math.round((A[2] + B[2]) / 2)})`; } catch (e) { return a; } }
let forceThai = 0;       // >0 while wrapText lays out / draws a paragraph that holds Thai

/** CSS font string. `thai` = the text holds Thai glyphs (Kanit first, Kanit weights, no italics). */
const fontMemo = new Map();
export function fontStr(size, font = 'display', weight, italic = false, thai = false) {
  // memoised: text() runs hundreds of times per frame; building the CSS string each time showed up in profiles
  const key = size + '|' + font + '|' + weight + '|' + (italic ? 1 : 0) + (thai ? 1 : 0);
  let v = fontMemo.get(key);
  if (v === undefined) {
    if (fontMemo.size > 2000) fontMemo.clear();
    v = fontStrRaw(size, font, weight, italic, thai);
    fontMemo.set(key, v);
  }
  return v;
}
function fontStrRaw(size, font, weight, italic, thai) {
  const th = (font === 'display' || font === 'body') && !!thai;
  const fam = font === 'display' ? (th ? FONT_DISPLAY_TH : FONT_DISPLAY) : font === 'body' ? (th ? FONT_BODY_TH : FONT_BODY) : font;
  let w = weight != null ? weight : (font === 'display' ? 400 : 700);
  if (th) { w = font === 'display' ? Math.max(600, Math.min(700, w)) : w >= 800 ? 700 : w >= 700 ? 600 : 400; italic = false; } // preloaded Kanit weights (boot.js)
  return `${italic ? 'italic ' : ''}${w} ${Math.round(size)}px ${fam}`;
}

function rawWidth(ctx, s, size) { const m = ctx.measureText(s); const w = (m && m.width) || s.length * size * 0.5; return ctx.gl || !THAI_RE.test(s) ? w : thaiW(ctx, s, w); }
/** iOS WebKit (Safari + Chrome on iPhone) measures a Thai line too short (2026-11-07): the letters measured one by one when they add up to
 *  clearly more (gl2d.js does the same for WebGL). On a correct browser the sum is about equal and the browser's width is kept. */
const TW2 = new Map();
export function thaiW(ctx, s, w) {
  const key = ctx.font + '|' + s; let v = TW2.get(key);
  if (v === undefined) {
    let sum = 0; for (const ch of s) sum += ctx.measureText(ch).width;
    v = sum > w * 1.08 + 1 ? sum : -1;
    if (TW2.size > 3000) TW2.clear();
    TW2.set(key, v);
  }
  return v < 0 ? w : v;
}

/**
 * Outlined text. opts: {size=32, font='display'|'body'|css family, color='#fff', stroke='#1a1020', sw=6, align='center',
 *  baseline='middle', alpha=1, maxWidth, shadow=false, italic=false, weight, gradient:[top,bottom], measure:false}
 * Returns the drawn width only when opts.measure is true (use measure() otherwise).
 */
export function text(ctx, str, x, y, opts = {}) {
  if (str == null || str === '') return 0;
  str = String(str);
  const { size = 32, font = 'display', color = '#fff', stroke = '#1a1020', sw = 6, align = 'center', baseline = 'middle',
    alpha = 1, shadow = false, italic = false, weight, gradient = null } = opts;
  let maxWidth = opts.maxWidth;
  if (alpha <= 0) return 0;
  const a0 = ctx.globalAlpha;
  if (alpha < 1) ctx.globalAlpha = a0 * alpha;
  ctx.font = fontStr(size, font, weight, italic, forceThai > 0 || THAI_RE.test(str));
  ctx.textAlign = align; ctx.textBaseline = baseline;
  // Canvas2D + Thai on iOS: the browser centres / right-aligns by its too-short width -> the game places the line itself (left-aligned from
  // the width the letters add up to). WebGL (ctx.gl) does this inside gl2d.js.
  if (!ctx.gl && THAI_RE.test(str) && align !== 'left' && align !== 'start') {
    const w0 = ctx.measureText(str).width, fw = thaiW(ctx, str, w0);
    if (fw !== w0) { const wDraw = maxWidth ? Math.min(maxWidth, fw) : fw; x -= align === 'center' ? wDraw / 2 : wDraw; ctx.textAlign = 'left'; }
  }
  // WebGL: outline + fill as ONE bitmap (gl2d drawTextOutlined) - half the text work per label (2026-11-08 slow tablet)
  if (ctx.drawTextOutlined && sw > 0 && stroke && !gradient && !shadow && typeof color === 'string' && typeof stroke === 'string') {
    ctx.lineWidth = sw; ctx.lineJoin = 'round'; ctx.miterLimit = 2; ctx.strokeStyle = stroke; ctx.fillStyle = color;
    ctx.drawTextOutlined(str, x, y, maxWidth, color, stroke);
    ctx.globalAlpha = a0;
    if (opts.measure) { const m = ctx.measureText(str); return Math.min((m && m.width) || str.length * size * 0.5, maxWidth || Infinity); }
    return 0;
  }
  // a dash pattern left on ctx by an earlier dashed path would make the Canvas2D outline (strokeText) dashed
  if (sw > 0 && ctx.getLineDash && ctx.getLineDash().length) ctx.setLineDash([]);
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    if (sw > 0) { ctx.lineWidth = sw; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineJoin = 'round'; ctx.strokeText(str, x + size * 0.06, y + size * 0.1, maxWidth); }
    ctx.fillText(str, x + size * 0.06, y + size * 0.1, maxWidth);
  }
  if (sw > 0 && stroke) {
    ctx.lineWidth = sw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    ctx.strokeText(str, x, y, maxWidth);
  }
  if (gradient) {
    let top = y - size * 0.5;
    if (baseline === 'top') top = y; else if (baseline === 'bottom' || baseline === 'alphabetic') top = y - size * 0.9;
    const grd = ctx.createLinearGradient(0, top, 0, top + size);
    grd.addColorStop(0, gradient[0]); grd.addColorStop(1, gradient[1]);
    // a 2D canvas on iOS fills Thai gradient text only inside its (wrong, first-glyph) box: Thai gets the gradient's middle colour as a solid fill instead
    // (WebGL draws through gl2d.js rasterText, which masks the gradient itself and keeps the gradient)
    ctx.fillStyle = !ctx.gl && THAI_RE.test(str) && IOS ? mixHex(gradient[0], gradient[1]) : grd;
  } else ctx.fillStyle = color;
  ctx.fillText(str, x, y, maxWidth);
  ctx.globalAlpha = a0;
  if (opts.measure) { const m = ctx.measureText(str); const mw = m && m.width ? (ctx.gl || !THAI_RE.test(str) ? m.width : thaiW(ctx, str, m.width)) : str.length * size * 0.5; return Math.min(mw, maxWidth || Infinity); }
  return 0;
}

// ---------------------------------------------------------------- cached outlined text (sprites)
// Outlined text (strokeText + fillText, often with a gradient) is one of the most expensive canvas calls. Strings that
// repeat frame after frame (damage numbers during their float, name tags, HP labels) are baked once into a small
// canvas and blitted. Cache: LRU of TEXT_CACHE_MAX entries, key = string + style + resolution step (+ language-free:
// text() draws strings as given). Falls back to text() when no offscreen canvas is available.
const TEXT_CACHE_MAX = 700;
const textCache = new Map();
let textCacheStats = { hit: 0, miss: 0 };
/** Current pixel scale of ctx (device px per logical unit), from its transform. */
export function ctxScale(ctx) {
  const m = ctx.getTransform ? ctx.getTransform() : null;
  return m ? Math.hypot(m.a, m.b) || 1 : 1;
}
/**
 * Like text() (same opts; align / baseline respected; maxWidth / measure not supported) but drawn from a cached sprite.
 * opts.res = pixel scale to bake at (default: from ctx's transform, quantised to 0.25 steps, max 3).
 */
export function textCached(ctx, str, x, y, opts = {}) {
  if (str == null || str === '') return;
  str = String(str);
  const alpha = opts.alpha == null ? 1 : opts.alpha;
  if (alpha <= 0) return;
  // WebGL (core/gl2d.js): its own text atlas already bakes each string once into a shared texture; a sprite canvas per string
  // here was a NEW GPU texture (+ mipmaps) for every damage number (2026-11-07 phone stutter)
  if (ctx.gl) { text(ctx, str, x, y, opts); return; }
  let res = opts.res || ctxScale(ctx);
  res = Math.min(3, Math.max(0.5, Math.ceil(res * 4) / 4));
  const size = opts.size || 32, font = opts.font || 'display', color = opts.color || '#fff';
  const stroke = opts.stroke === undefined ? '#1a1020' : opts.stroke, sw = opts.sw == null ? 6 : opts.sw;
  const grad = opts.gradient;
  const key = str + '\u0001' + size + '|' + font + '|' + (opts.weight || '') + '|' + (opts.italic ? 1 : 0) + '|' + color + '|' + stroke + '|' + sw +
    '|' + (opts.shadow ? 1 : 0) + '|' + (grad ? grad[0] + grad[1] : '') + '|' + res;
  let e = textCache.get(key);
  if (e) { textCache.delete(key); textCache.set(key, e); textCacheStats.hit++; }   // LRU touch
  else {
    textCacheStats.miss++;
    e = bakeText(str, size, font, color, stroke, sw, grad, opts, res);
    if (!e) { text(ctx, str, x, y, opts); return; }
    textCache.set(key, e);
    if (textCache.size > TEXT_CACHE_MAX) textCache.delete(textCache.keys().next().value);
  }
  const align = opts.align || 'center', base = opts.baseline || 'middle';
  let dx = x - e.w / 2;
  if (align === 'left' || align === 'start') dx = x; else if (align === 'right' || align === 'end') dx = x - e.w;
  let dy = y - e.mid;
  if (base === 'top') dy = y - e.top; else if (base === 'bottom' || base === 'alphabetic') dy = y - e.bot;
  const a0 = ctx.globalAlpha;
  if (alpha < 1) ctx.globalAlpha = a0 * alpha;
  ctx.drawImage(e.c, dx - e.pad, dy - e.pad, e.cw, e.ch);
  ctx.globalAlpha = a0;
}
/** Hit / miss counters of the text sprite cache (perf tools). */
export function textCacheInfo() { return { size: textCache.size, ...textCacheStats }; }
let PROBE = null;
function bakeText(str, size, font, color, stroke, sw, grad, opts, res) {
  if (!PROBE) { const pc = createCanvas(4, 4); PROBE = pc && pc.getContext ? pc.getContext('2d') : null; }
  const pg = PROBE;
  if (!pg) return null;
  const thai = THAI_RE.test(str);
  const f = fontStr(size, font, opts.weight, opts.italic, thai);
  pg.font = f;
  const tw0 = (pg.measureText(str) || {}).width || str.length * size * 0.5, tw = thai ? thaiW(pg, str, tw0) : tw0;   // iOS: the real Thai width (the sprite was cut)
  const pad = Math.ceil((sw > 0 && stroke ? sw / 2 : 0) + (opts.shadow ? size * 0.12 : 0) + 3);
  const lineH = Math.ceil(size * (thai ? 1.5 : 1.25));
  const w = Math.ceil(tw), h = lineH;
  const cw = w + pad * 2, ch = h + pad * 2;
  const c = createCanvas(Math.max(1, Math.ceil(cw * res)), Math.max(1, Math.ceil(ch * res)));
  const g = c && c.getContext ? c.getContext('2d') : null;
  if (!g) return null;
  g.scale(res, res);
  // draw with baseline 'middle' at the vertical centre of the line box
  const cx = pad + w / 2, cy = pad + h / 2;
  text(g, str, cx, cy, { size, font, color, stroke, sw, align: 'center', baseline: 'middle', shadow: opts.shadow, italic: opts.italic, weight: opts.weight, gradient: grad });
  // anchor offsets (box coordinates, logical units): middle = centre; top / bottom approximated like canvas baselines
  return { c, w, cw, ch, pad, mid: h / 2, top: h / 2 - size * 0.5, bot: h / 2 + size * 0.38 };
}

/** Width text() would draw `str` at. */
export function measure(ctx, str, size = 32, font = 'display', weight, italic) {
  str = String(str);
  ctx.font = fontStr(size, font, weight, italic, forceThai > 0 || THAI_RE.test(str));
  return rawWidth(ctx, str, size);
}

/**
 * Word-wrapped text; supports '\n' and **bold** segments. Returns total height.
 * opts as text() plus {boldColor, maxLines (clip + '…')}. align: 'left' | 'center' | 'right'. Thai lines break between words (Intl.Segmenter).
 */
export function wrapText(ctx, str, x, y, maxWidth, lineHeight, opts = {}) {
  const size = opts.size || 28, font = opts.font || 'body';
  const align = opts.align || 'left';
  const baseWeight = opts.weight != null ? opts.weight : (font === 'body' ? 500 : 400);
  let s = String(str == null ? '' : str);
  const th = THAI_RE.test(s);   // one font stack for the whole paragraph (measure == draw)
  if (th) forceThai++;
  try {
    let lines = layoutRich(ctx, s, maxWidth, size, font, baseWeight, opts.italic);
    // opts.maxLines: keep the first N lines, the last one ends with '…' (the rest did not fit)
    if (opts.maxLines > 0 && lines.length > opts.maxLines) {
      lines = lines.slice(0, opts.maxLines);
      const segs = lines[lines.length - 1].segs;
      if (segs.length) segs[segs.length - 1] = Object.assign({}, segs[segs.length - 1], { t: segs[segs.length - 1].t.replace(/[\s.,;:·-]+$/, '') + '…' });
    }
    const draw = opts.measureOnly !== true;
    let cy = y;
    for (const line of lines) {
      if (draw) {
        let cx = align === 'center' ? x - line.w / 2 : align === 'right' ? x - line.w : x;
        for (const seg of line.segs) {
          text(ctx, seg.t, cx, cy, Object.assign({}, opts, { align: 'left', size, font, weight: seg.b ? 800 : baseWeight,
            color: seg.b && opts.boldColor ? opts.boldColor : (opts.color || '#fff'), sw: opts.sw == null ? 0 : opts.sw, maxWidth: undefined }));
          cx += seg.w;
        }
      }
      cy += lineHeight;
    }
    return lines.length * lineHeight;
  } finally { if (th) forceThai--; }
}

// Thai has no spaces between words: split Thai runs into words so lines can break between them.
let segmenter = null;
const segCache = new Map();
const NO_START = /^[ๆฯ.,!?:;)\]}"'”’…%~]+$/; // never begins a line (ๆ ฯ closing punctuation)
const NO_END = /^[(\[{"'“‘]+$/;
// fragments the segmenter cuts off loanwords (lone consonant, consonant + ์, a following vowel / mark) stick to the left
const ORPHAN = /^(?:[ก-ฮ][่-์]?|[ะ-ฺๅ็-๎].*)$/;
// game words the dictionary does not know (never broken inside)
const KEEP = ('ดาเมจ มอนสเตอร์ คูลดาวน์ คริติคอล สตามินา อีลิท ก็อบลิน ไอเทม แคมป์ แทงก์ ดีบัฟ บัฟ เควสต์ ปาร์ตี้ ฮีโร่ สกิล ' +
  'เลเวลอัป เลเวล ท่าไม้ตาย ไม้ตาย ชุบชีวิต ความกล้า นักผจญภัย สัตว์เลี้ยง ร้านค้า ระยะไกล สุริยุปราคา ขุนพล บารมี ขนนก ' +
  'คอมโบ โบนัส ฮีล แดช คูล เอฟเฟกต์ สปีด ซัพพอร์ต อัศวิน ประชิด เวทมนตร์ ระลอก โอกาส วินาที วิ. ธงศึก ยึดธง ' +
  'อีโมต สไลม์ ซอมบี้ โครงกระดูก แมงมุม คริสตัล ลาวา กอบลิน โกเลม ไวเวิร์น บอส คำสาป ดรอป สุ่มใหม่').split(' ')
  .sort((a, b) => b.length - a.length);
const KEEP_RE = new RegExp('(' + KEEP.map((w) => w.replace('.', '\\.')).join('|') + ')');
function pushSeg(v, t) {
  const n = v.length;
  if (n && (NO_START.test(t) || NO_END.test(v[n - 1]) || ORPHAN.test(t))) v[n - 1] += t; else v.push(t);
}
function splitThai(word) {
  if (!THAI_RE.test(word)) return null;
  let v = segCache.get(word);
  if (v) return v;
  if (segmenter === null) { try { segmenter = new Intl.Segmenter('th', { granularity: 'word' }); } catch (e) { segmenter = false; } }
  v = [];
  if (!segmenter) v.push(word);
  else {
    word.split(KEEP_RE).forEach((part, i) => {
      if (!part) return;
      if (i % 2) { pushSeg(v, part); return; }   // a KEEP word: one piece
      for (const sg of segmenter.segment(part)) pushSeg(v, sg.segment);
    });
  }
  if (segCache.size > 3000) segCache.clear();
  segCache.set(word, v);
  return v;
}

function layoutRich(ctx, str, maxWidth, size, font, baseWeight, italic) {
  const out = [];
  const paragraphs = str.split('\n');
  for (const para of paragraphs) {
    // tokens: words with bold flag (Thai runs split into words)
    const toks = [];
    let bold = false;
    const parts = para.split('**');
    parts.forEach((p, i) => {
      if (i > 0) bold = !bold;
      const words = p.split(/(\s+)/);
      for (const w of words) {
        if (w === '') continue;
        const th = splitThai(w);
        if (th) for (const piece of th) toks.push({ t: piece, b: bold }); else toks.push({ t: w, b: bold });
      }
    });
    let line = { segs: [], w: 0 };
    const spaceW = measure(ctx, ' ', size, font, baseWeight, italic);
    for (const tk of toks) {
      const isSpace = /^\s+$/.test(tk.t);
      const tw = isSpace ? spaceW : measure(ctx, tk.t, size, font, tk.b ? 800 : baseWeight, italic);
      if (!isSpace && line.w + tw > maxWidth && line.segs.length) {
        // trim trailing space
        while (line.segs.length && /^\s+$/.test(line.segs[line.segs.length - 1].t)) line.w -= line.segs.pop().w;
        out.push(line); line = { segs: [], w: 0 };
      }
      if (isSpace && !line.segs.length) continue;
      const last = line.segs[line.segs.length - 1];
      if (last && last.b === tk.b) { last.t += tk.t; last.w += tw; } else line.segs.push({ t: tk.t, b: tk.b, w: tw });
      line.w += tw;
    }
    while (line.segs.length && /^\s+$/.test(line.segs[line.segs.length - 1].t)) line.w -= line.segs.pop().w;
    out.push(line);
  }
  return out;
}
/** Height wrapText would use. */
export function wrapHeight(ctx, str, maxWidth, lineHeight, opts = {}) {
  return wrapText(ctx, str, 0, 0, maxWidth, lineHeight, Object.assign({}, opts, { measureOnly: true }));
}

// ---------------------------------------------------------------- shapes
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

export function diamond(ctx, x, y, r, fill, stroke, lw) {
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw || Math.max(2, r * 0.28); ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.stroke(); }
}

/** progress ring from 12 o'clock, clockwise */
export function ring(ctx, x, y, r, frac, color = '#ffd23f', width = 6, back = 'rgba(0,0,0,0.45)') {
  ctx.lineCap = 'round';
  if (back) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = width + 3; ctx.strokeStyle = back; ctx.stroke(); }
  if (frac > 0) {
    ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, frac));
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

/**
 * Slanted HUD bar. opts {fill, back='#2a1d2e', border='#120a14', skew=8, segments=0, ghostFrac, ghostColor, highlight=true, borderW}
 */
export function bar(ctx, x, y, w, h, frac, opts = {}) {
  const { fill = '#ff4d4d', back = '#2a1d2e', border = '#120a14', skew = 8, segments = 0, ghostFrac = null,
    ghostColor = '#fff4d8', highlight = true, tip = false } = opts;
  const bw = opts.borderW != null ? opts.borderW : Math.max(2, Math.round(h * 0.28));
  frac = Math.max(0, Math.min(1, frac || 0));
  const tw = tip ? h * 0.55 : 0;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x + skew, y);
    ctx.lineTo(x + w - tw, y);
    if (tip) ctx.lineTo(x + w - skew * 0.5, y + h / 2);
    ctx.lineTo(x + w - skew - tw, y + h);
    ctx.lineTo(x, y + h); ctx.closePath();
  };
  // border (drawn as a thicker stroke under the fill)
  path();
  if (border) { ctx.lineWidth = bw * 2; ctx.strokeStyle = border; ctx.lineJoin = 'round'; ctx.stroke(); }
  ctx.fillStyle = back; ctx.fill();
  ctx.save();
  path(); ctx.clip();
  if (ghostFrac != null && ghostFrac > frac) { ctx.fillStyle = ghostColor; ctx.fillRect(x, y, w * Math.min(1, ghostFrac) + skew * 0.5, h); }
  if (frac > 0) {
    const fw = w * frac;
    ctx.fillStyle = fill; ctx.fillRect(x, y, fw + (frac >= 1 ? skew : 0), h);
    if (highlight) {
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x, y, fw, Math.max(1, h * 0.3));
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x, y + h * 0.72, fw, h * 0.28);
    }
  }
  if (segments > 1) {
    ctx.strokeStyle = border; ctx.lineWidth = Math.max(2, h * 0.16);
    ctx.beginPath();
    for (let i = 1; i < segments; i++) {
      const sx = x + (w * i) / segments;
      ctx.moveTo(sx + skew * 0.5 + h * 0.18, y - 1); ctx.lineTo(sx - skew * 0.5 - h * 0.18, y + h + 1);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- torn paper / panels
function seeded(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** Path with jagged ("torn") edges inside rect. amp = jag size. */
export function tornPath(ctx, x, y, w, h, seed = 1, amp = 6, step = 22) {
  const r = seeded(seed);
  ctx.beginPath();
  const jag = () => (r() - 0.5) * 2 * amp;
  ctx.moveTo(x + amp, y + Math.abs(jag()) * 0.5);
  for (let px = x + step; px < x + w - amp; px += step * (0.6 + r() * 0.8)) ctx.lineTo(px, y + jag() * 0.5 + amp * 0.3);
  ctx.lineTo(x + w - amp * 0.5, y + amp * 0.4);
  for (let py = y + step; py < y + h - amp; py += step * (0.6 + r() * 0.8)) ctx.lineTo(x + w + jag() * 0.5 - amp * 0.3, py);
  ctx.lineTo(x + w - amp * 0.4, y + h - amp * 0.4);
  for (let px = x + w - step; px > x + amp; px -= step * (0.6 + r() * 0.8)) ctx.lineTo(px, y + h + jag() * 0.5 - amp * 0.3);
  ctx.lineTo(x + amp * 0.4, y + h - amp * 0.5);
  for (let py = y + h - step; py > y + amp; py -= step * (0.6 + r() * 0.8)) ctx.lineTo(x + jag() * 0.5 + amp * 0.3, py);
  ctx.closePath();
}

const panelCache = new Map();
const PM = 14; // margin around cached panels

function speckle(g, x, y, w, h, seed, color, n) {
  const r = seeded(seed * 7 + 3);
  g.fillStyle = color;
  for (let i = 0; i < n; i++) { const s = 1 + r() * 2.5; g.fillRect(x + r() * w, y + r() * h, s, s); }
}

function buildPanel(style, w, h, opts) {
  const c = createCanvas(w + PM * 2, h + PM * 2);
  if (!c) return null;
  const g = c.getContext('2d');
  const seed = opts.seed || (w * 31 + h * 17);
  const x = PM, y = PM;
  try {
    g.lineJoin = 'round';
    if (style === 'parchment' || style === 'paper') {
      tornPath(g, x, y, w, h, seed, opts.amp || 7, 26);
      g.save(); g.clip();
      if (assets.has('ui/parchment')) {
        g.drawImage(assets.img('ui/parchment'), x - 4, y - 4, w + 8, h + 8);
      } else {
        const grd = g.createLinearGradient(0, y, 0, y + h);
        grd.addColorStop(0, '#efe3c6'); grd.addColorStop(1, '#ddc9a0');
        g.fillStyle = grd; g.fillRect(x - 10, y - 10, w + 20, h + 20);
        speckle(g, x, y, w, h, seed, 'rgba(120,90,50,0.10)', Math.floor(w * h / 900));
        // fibers
        const r = seeded(seed + 9);
        g.strokeStyle = 'rgba(140,110,70,0.10)'; g.lineWidth = 1.5;
        for (let i = 0; i < w * h / 6000; i++) { const fx = x + r() * w, fy = y + r() * h; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + 20 + r() * 40, fy + (r() - 0.5) * 6); g.stroke(); }
      }
      // burnt edge
      g.lineWidth = 14; g.strokeStyle = 'rgba(120,80,40,0.22)'; tornPath(g, x, y, w, h, seed, opts.amp || 7, 26); g.stroke();
      g.restore();
      tornPath(g, x, y, w, h, seed, opts.amp || 7, 26);
      g.lineWidth = opts.borderW || 4; g.strokeStyle = opts.border || '#3a2416'; g.stroke();
    } else if (style === 'wood') {
      // THE CHINESE PLAQUE (user 2026-11-04: "ป้ายข้างบนที่ชอบใช้ในเกม ลบทิ้งแล้ววาดใหม่แนวจีน"): ui/han_plaque in 9 slices, so every size keeps its gold corners (assets/src/ui_plaque)
      const pq = assets.has('ui/han_plaque') ? assets.img('ui/han_plaque') : null;
      if (pq) {
        const S = Math.round(pq.height * 0.32), iw = pq.width, ih = pq.height, d = Math.round(Math.min(64, Math.max(16, h * 0.36), w * 0.25));
        const X = [[0, S, x, d], [S, iw - S * 2, x + d, w - d * 2], [iw - S, S, x + w - d, d]], Y = [[0, S, y, d], [S, ih - S * 2, y + d, h - d * 2], [ih - S, S, y + h - d, d]];
        for (const [sx, sw, dx, dw] of X) for (const [sy, sh, dy, dh] of Y) if (dw > 0 && dh > 0) g.drawImage(pq, sx, sy, sw, sh, dx, dy, dw, dh);
      } else {
        const grd = g.createLinearGradient(0, y, 0, y + h);
        grd.addColorStop(0, '#8a1a12'); grd.addColorStop(1, '#5a0c08');
        roundRect(g, x, y, w, h, 8); g.fillStyle = grd; g.fill();
        g.lineWidth = 5; g.strokeStyle = '#e8b83c'; g.stroke();
      }
    } else if (style === 'dark') {
      const fade = opts.fade || 'left';
      const grd = g.createLinearGradient(x, 0, x + w, 0);
      const a = opts.alpha0 != null ? opts.alpha0 : 0.82;
      if (fade === 'left') { grd.addColorStop(0, 'rgba(8,6,14,0)'); grd.addColorStop(0.18, `rgba(8,6,14,${a})`); grd.addColorStop(1, `rgba(8,6,14,${a})`); }
      else if (fade === 'right') { grd.addColorStop(0, `rgba(8,6,14,${a})`); grd.addColorStop(0.82, `rgba(8,6,14,${a})`); grd.addColorStop(1, 'rgba(8,6,14,0)'); }
      else if (fade === 'both') { grd.addColorStop(0, 'rgba(8,6,14,0)'); grd.addColorStop(0.2, `rgba(8,6,14,${a})`); grd.addColorStop(0.8, `rgba(8,6,14,${a})`); grd.addColorStop(1, 'rgba(8,6,14,0)'); }
      else { grd.addColorStop(0, `rgba(8,6,14,${a})`); grd.addColorStop(1, `rgba(8,6,14,${a})`); }
      g.fillStyle = grd;
      if (opts.round) { roundRect(g, x, y, w, h, opts.round); g.fill(); } else g.fillRect(x, y, w, h);
    } else if (style === 'quest') {
      const grd = g.createLinearGradient(x, 0, x + w, 0);
      grd.addColorStop(0, 'rgba(32,58,128,0.95)'); grd.addColorStop(0.65, 'rgba(22,40,96,0.85)'); grd.addColorStop(1, 'rgba(14,22,60,0)');
      g.fillStyle = grd; g.fillRect(x, y, w, h);
      const grd2 = g.createLinearGradient(x, 0, x + w, 0);
      grd2.addColorStop(0, 'rgba(120,170,255,0.55)'); grd2.addColorStop(1, 'rgba(120,170,255,0)');
      g.fillStyle = grd2; g.fillRect(x, y, w, 2); g.fillRect(x, y + h - 2, w, 2);
    } else if (style === 'red') {
      tornPath(g, x, y, w, h, seed, 5, 30);
      const grd = g.createLinearGradient(0, y, 0, y + h);
      grd.addColorStop(0, '#e2574a'); grd.addColorStop(1, '#a82a26');
      g.fillStyle = grd; g.fill();
      g.lineWidth = 4; g.strokeStyle = '#3a0e0e'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 6, y + 4, w - 12, 3);
    } else if (style === 'card') {
      tornPath(g, x, y, w, h, seed, 6, 24);
      g.fillStyle = opts.edge || '#e4d3ad'; g.fill();
      g.lineWidth = 5; g.strokeStyle = '#1a1010'; g.stroke();
      tornPath(g, x + 16, y + 16, w - 32, h - 32, seed + 5, 5, 24);
      g.fillStyle = '#100c12'; g.fill();
    } else if (style === 'green') {
      tornPath(g, x, y, w, h, seed, 4, 26);
      const grd = g.createLinearGradient(0, y, 0, y + h);
      grd.addColorStop(0, opts.light || '#58c86e'); grd.addColorStop(1, opts.color || '#2e9447');
      g.fillStyle = grd; g.fill();
      g.lineWidth = 5; g.strokeStyle = '#0d2a14'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 8, y + 5, w - 16, 3);
    } else {
      g.fillStyle = 'rgba(0,0,0,0.7)'; roundRect(g, x, y, w, h, 12); g.fill();
    }
  } catch (e) { /* stub ctx */ }
  return c;
}

/** Hand-drawn UI panel: 'parchment' | 'dark' | 'wood' | 'quest' | 'red' | 'card' | 'green' | 'paper'. opts: {seed, alpha, fade, amp, border} */
export function panel(ctx, x, y, w, h, style = 'parchment', opts = {}) {
  w = Math.round(w); h = Math.round(h);
  if (w <= 0 || h <= 0) return;
  const key = style + '|' + w + '|' + h + '|' + (opts.seed || 0) + '|' + (opts.fade || '') + '|' + (opts.alpha0 || '') + '|' + (opts.color || '') + '|' + (opts.round || '') +
    '|' + (assets.has('ui/parchment') ? 1 : 0) + (assets.has('ui/han_plaque') ? 1 : 0);
  let c = panelCache.get(key);
  if (!c) {
    c = buildPanel(style, w, h, opts);
    if (!c) return;
    if (panelCache.size > 120) panelCache.delete(panelCache.keys().next().value);
    panelCache.set(key, c);
  }
  const a = ctx.globalAlpha;
  if (opts.alpha != null) ctx.globalAlpha = a * opts.alpha;
  ctx.drawImage(c, x - PM, y - PM);
  ctx.globalAlpha = a;
}

let khAt = -1e9, khOff = false;
/** Phones / tablets with no game pad (documentElement data-device / data-pad, set by core/touch.js + core/input.js): no keyboard key
 *  hints - they mean nothing there and were ~6 % of a camp frame on a slow tablet (2026-11-08). Read twice a second at most. */
export function keyHintsHidden() {
  const n = typeof performance !== 'undefined' ? performance.now() : 0;
  if (n - khAt > 500) { khAt = n; try { const D = document.documentElement.dataset; khOff = (D.device === 'phone' || D.device === 'tablet') && D.pad !== '1'; } catch (e) { khOff = false; } }
  return khOff;
}
/** Small key-cap prompt centered at (x,y). Returns width. */
export function keyPrompt(ctx, label, x, y, opts = {}) {
  label = String(label || '?');
  const size = opts.size || 20;
  const tw = measure(ctx, label, size * 0.8, 'display');
  const w = Math.max(size * 1.25, tw + size * 0.7), h = size * 1.25;
  if (keyHintsHidden()) return w;
  const lx = x - w / 2, ly = y - h / 2;
  ctx.fillStyle = '#1a1020'; roundRect(ctx, lx - 2, ly - 2, w + 4, h + 6, 5); ctx.fill();
  ctx.fillStyle = opts.dark ? '#6a6070' : '#9c968a'; roundRect(ctx, lx, ly + 2, w, h, 4); ctx.fill();
  ctx.fillStyle = opts.color || '#ece6d6'; roundRect(ctx, lx, ly, w, h - 2, 4); ctx.fill();
  text(ctx, label, x, y - 1, { size: size * 0.8, color: '#1a1020', sw: 0, font: 'display' });
  return w;
}

/** Green "START QUEST"-style button centered at x,y (w,h). opts {selected, color, size, icon} */
export function button(ctx, label, x, y, w, h, opts = {}) {
  const sel = !!opts.selected;
  const col = opts.color || '#2e9447';
  const lx = x - w / 2, ly = y - h / 2;
  if (sel) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, w * 0.62, col, 0.45);
    ctx.restore();
  }
  panel(ctx, lx, ly, w, h, 'green', { color: col, light: shade(col, sel ? 0.45 : 0.25), seed: 7 });
  if (sel) {
    ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff6c8'; tornPath(ctx, lx - 5, ly - 5, w + 10, h + 10, 7, 4, 26); ctx.stroke(); ctx.restore();
  }
  text(ctx, label, x, y + 1, { size: opts.size || Math.min(40, h * 0.5), font: 'body', weight: 800, color: sel ? '#fffbe6' : '#f2ecd6', stroke: '#0d2a14', sw: 6, maxWidth: w - 24 });
}

// ---------------------------------------------------------------- screen effects
let vignetteCanvas = null;
export function vignette(ctx, strength = 0.6, W = 1920, H = 1080) {
  if (strength <= 0 || Q.phoneLight) return;
  if (!vignetteCanvas) {
    vignetteCanvas = createCanvas(480, 270);
    const g = vignetteCanvas.getContext('2d');
    try {
      const grd = g.createRadialGradient(240, 135, 60, 240, 135, 290);
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.25)'); grd.addColorStop(1, 'rgba(0,0,0,0.95)');
      g.fillStyle = grd; g.fillRect(0, 0, 480, 270);
    } catch (e) { /* */ }
  }
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * Math.min(1, strength);
  ctx.drawImage(vignetteCanvas, 0, 0, W, H);
  ctx.globalAlpha = a;
}

/** Draw an image to cover a rect (like CSS background-size: cover). */
export function drawCover(ctx, imgOrId, x = 0, y = 0, w = 1920, h = 1080, opts = {}) {
  const img = typeof imgOrId === 'string' ? assets.img(imgOrId) : imgOrId;
  if (!img || !img.width) return;
  const k = Math.max(w / img.width, h / img.height) * (opts.zoom || 1);
  const dw = img.width * k, dh = img.height * k;
  const ox = (opts.ox || 0), oy = (opts.oy || 0);
  ctx.drawImage(img, x + (w - dw) / 2 + ox, y + (h - dh) / 2 + oy, dw, dh);
}

/** Five-point star path */
export function starPath(ctx, x, y, r, inner = 0.45, points = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = rot + (i * Math.PI) / points, rr = i % 2 ? r * inner : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

/** Chunky downward red marker (elite / target) */
export function arrowMarker(ctx, x, y, size = 22, color = '#ff3b3b') {
  ctx.beginPath();
  ctx.moveTo(x - size, y - size * 0.9); ctx.lineTo(x + size, y - size * 0.9); ctx.lineTo(x, y + size * 0.6); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#2a0808'; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - size * 0.5, y - size * 0.35); ctx.lineTo(x, y + size * 0.05); ctx.lineTo(x + size * 0.5, y - size * 0.35);
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.stroke();
}

/** Filled triangle pointing dir ('left'|'right'|'up'|'down') centered at x,y (use instead of ◀▶▲▼ glyphs). */
export function tri(ctx, x, y, size, dir = 'down', fill = '#fff', stroke = '#1a1020', lw = 4) {
  const s = size;
  ctx.beginPath();
  if (dir === 'down') { ctx.moveTo(x - s, y - s * 0.6); ctx.lineTo(x + s, y - s * 0.6); ctx.lineTo(x, y + s * 0.8); }
  else if (dir === 'up') { ctx.moveTo(x - s, y + s * 0.6); ctx.lineTo(x + s, y + s * 0.6); ctx.lineTo(x, y - s * 0.8); }
  else if (dir === 'left') { ctx.moveTo(x + s * 0.6, y - s); ctx.lineTo(x + s * 0.6, y + s); ctx.lineTo(x - s * 0.8, y); }
  else { ctx.moveTo(x - s * 0.6, y - s); ctx.lineTo(x - s * 0.6, y + s); ctx.lineTo(x + s * 0.8, y); }
  ctx.closePath();
  ctx.lineJoin = 'round';
  if (stroke && lw) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
/** Chunky X mark (curse level) / check mark — drawn, so they never depend on font glyphs. */
export function crossMark(ctx, x, y, size = 12, color = '#ff5a4a') {
  ctx.lineCap = 'round';
  for (const [w, c] of [[size * 0.75, '#1a0808'], [size * 0.42, color]]) {
    ctx.lineWidth = w; ctx.strokeStyle = c;
    ctx.beginPath(); ctx.moveTo(x - size, y - size); ctx.lineTo(x + size, y + size); ctx.moveTo(x + size, y - size); ctx.lineTo(x - size, y + size); ctx.stroke();
  }
}
export function checkMark(ctx, x, y, size = 14, color = '#9dff8a') {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, c] of [[size * 0.7, '#0a1a0a'], [size * 0.38, color]]) {
    ctx.lineWidth = w; ctx.strokeStyle = c;
    ctx.beginPath(); ctx.moveTo(x - size, y); ctx.lineTo(x - size * 0.3, y + size * 0.7); ctx.lineTo(x + size, y - size * 0.8); ctx.stroke();
  }
}

// ---------------------------------------------------------------- baked UI blocks
// BAKE (2026-11-08: the camp at 3.6 FPS with the CPU 20x slower = the Android tablet; its top bar - profile card, clock pill, stamina /
// ATpower bars - was a quarter of every frame: dozens of rounded paths + outlined labels built again each frame for numbers that change
// once a second at most). bake(ctx, id, key, x, y, w, h, draw) draws `draw(g)` ONCE into an offscreen canvas (same coordinates) and then
// only blits it; it is drawn again when `key` changes (or the device scale / a late font / a lazy art pack). Animated parts stay live.
const BAKES = new Map();
let bakeGen = 0;
if (typeof document !== 'undefined' && document.fonts && document.fonts.addEventListener) {
  try { document.fonts.addEventListener('loadingdone', () => { bakeGen++; }); } catch (e) { /* old browser */ }
}
assets.onLazyLoaded && assets.onLazyLoaded.push(() => { bakeGen++; });
/** Device scale of ctx (for bake): quarter steps, 0.5 .. 2. */
export function bakeScale(ctx) {
  try { const m = ctx.getTransform(); return Math.min(2, Math.max(0.5, Math.ceil(Math.hypot(m.a, m.b) * 4) / 4)); } catch (e) { return 1; }
}
export function bake(ctx, id, key, x, y, w, h, draw, pad = 14, scale = 0) {
  const sc = scale || bakeScale(ctx);
  const k = key + '|' + sc + '|' + bakeGen;
  let b = BAKES.get(id);
  const cw = Math.ceil((w + pad * 2) * sc), ch = Math.ceil((h + pad * 2) * sc);
  if (!b || b.k !== k) {
    if (!b) {
      const c = createCanvas(cw, ch); if (!c || !c.getContext) { draw(ctx); return; }
      b = { c, k: '' };
      if (BAKES.size > 160) BAKES.delete(BAKES.keys().next().value);   // (speech bubbles: one per line said)
      BAKES.set(id, b);
    }
    const c = b.c;
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; } else c.getContext('2d').clearRect(0, 0, cw, ch);
    const g = c.getContext('2d');
    g.setTransform(sc, 0, 0, sc, (pad - x) * sc, (pad - y) * sc);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    try { draw(g); } catch (e) { console.warn('[bake]', id, e); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    b.k = k; c.__glv = (c.__glv || 0) + 1;   // gl2d: upload the new pixels
  }
  ctx.drawImage(b.c, x - pad, y - pad, w + pad * 2, h + pad * 2);
}
