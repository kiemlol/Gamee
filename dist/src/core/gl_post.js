// GPU post-process for the WebGL renderer (GL2D): applied to the WORLD layer only (world.js calls postProcess() at the
// end of World.render, before the room HUD / overlays draw), so UI text stays crisp and unfiltered.
//
// One pass, no extra render target:
//   1. ctx.flush(), then copyTexSubImage2D the game rect of the (MSAA-resolved) drawing buffer into a texture and build
//      its mip chain (the mips are the bloom blur: a few textureLod taps on levels ~3..5 = a wide soft glow for free).
//   2. Draw one full-rect quad back over the game rect with the post shader: soft bloom on bright pixels, colour grade
//      (tint / lift / saturation / contrast, biome + weather aware, see game/weather.js gradeFor), lightning flash,
//      light vignette, all mixed by `amt` (Options > Graphics > Map Shader intensity).
//   3. Restore every piece of GL state GL2D caches (program, blend, stencil, scissor, batch) so drawing continues.
// The Canvas2D fallback (ctx.isGL false: headless tools, renderer 'canvas') never calls this.
// Any GL error on first use disables the pass for the session (ctx._post.broken) instead of breaking the frame.

export const POST_VS = `#version 300 es
in vec2 aPos; in vec2 aUV; in vec4 aCol;
uniform vec2 uRes;
void main() {
  vec2 p = aPos / uRes * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
}`;

export const POST_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uSize;       // texture size (= drawing buffer px)
uniform vec4 uRect;       // game rect in GL window px (x, y from bottom, w, h)
uniform float uAmt;       // 0..1 overall strength
uniform vec3 uTint;       // grade multiply
uniform vec3 uLift;       // shadow lift colour (added where dark)
uniform vec4 uTone;       // saturation, contrast, bloom strength, bloom threshold
uniform vec4 uMisc;       // vignette, flash, bloom lod, time
out vec4 o;
vec3 bright(vec3 c, float th) { float l = dot(c, vec3(0.299, 0.587, 0.114)); return c * (max(l - th, 0.0) / max(l, 1e-3)); }   // luminance bright-pass, keeps hue
void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 uv = fc / uSize;
  vec2 q = (fc - uRect.xy) / uRect.zw;
  vec3 src = texture(uTex, uv).rgb;
  vec3 c = src;
  // soft bloom from the mip chain (trilinear taps around the pixel)
  float lod = uMisc.z, th = uTone.w;
  vec2 px = exp2(lod) / uSize;
  vec3 b = bright(textureLod(uTex, uv + vec2(px.x, px.y) * 0.7, lod).rgb, th)
         + bright(textureLod(uTex, uv + vec2(-px.x, px.y) * 0.7, lod).rgb, th)
         + bright(textureLod(uTex, uv + vec2(px.x, -px.y) * 0.7, lod).rgb, th)
         + bright(textureLod(uTex, uv + vec2(-px.x, -px.y) * 0.7, lod).rgb, th);
  b = b * 0.25 + bright(textureLod(uTex, uv, lod + 1.5).rgb, th) * 0.8;
  c += b * uTone.z;
  // grade
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uTone.x);
  c = (c - 0.5) * uTone.y + 0.5;
  c = c * uTint + uLift * (1.0 - clamp(l, 0.0, 1.0));
  // vignette (light: the world already draws its own CPU vignette)
  vec2 d = (q - 0.5) * vec2(1.0, 0.82);
  c *= 1.0 - uMisc.x * smoothstep(0.32, 0.82, length(d));
  c += vec3(0.85, 0.9, 1.0) * uMisc.y;
  o = vec4(clamp(mix(src, c, uAmt), 0.0, 1.0), 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('gl_post shader: ' + gl.getShaderInfoLog(s));
  return s;
}
function init(ctx) {
  const gl = ctx.gl, P = { broken: false, checked: false, tex: null, tw: 0, th: 0 };
  const p = P.prog = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, POST_VS));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, POST_FS));
  gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aUV'); gl.bindAttribLocation(p, 2, 'aCol');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('gl_post link: ' + gl.getProgramInfoLog(p));
  const U = (n) => gl.getUniformLocation(p, n);
  P.u = { res: U('uRes'), tex: U('uTex'), size: U('uSize'), rect: U('uRect'), amt: U('uAmt'), tint: U('uTint'), lift: U('uLift'), tone: U('uTone'), misc: U('uMisc') };
  P.tex = gl.createTexture();
  return P;
}

/**
 * Post-process the game rect of the GL2D drawing buffer in place.
 * ctx: GL2D (ctx.isGL). view: game.view {ox, oy, scale} (device px). g: grade
 *   {amt 0..1, tint [r,g,b], lift [r,g,b], sat, contrast, bloom, thresh, vig, flash}
 * Returns true when the pass ran.
 */
export function postProcess(ctx, view, g) {
  if (!ctx || !ctx.isGL || !ctx.gl || ctx.lost || !g || !(g.amt > 0.001)) return false;
  let P = ctx._post;
  if (P && P.broken) return false;
  const gl = ctx.gl;
  ctx.flush();
  try { if (!P) P = ctx._post = init(ctx); } catch (e) { console.warn('[gl_post] disabled:', e); ctx._post = { broken: true }; return false; }
  const W = ctx.w, H = ctx.h;
  const rw = Math.max(1, Math.min(W, Math.round(1920 * view.scale))), rh = Math.max(1, Math.min(H, Math.round(1080 * view.scale)));
  const rx = Math.max(0, Math.round(view.ox)), ryTop = Math.max(0, Math.round(view.oy));
  const ry = Math.max(0, H - ryTop - rh);   // GL window coords: origin bottom-left
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, P.tex);
  if (P.tw !== W || P.th !== H) {
    // RGB8: the drawing buffer has no alpha (alpha: false); CopyTex* needs the texture's channels to be a subset
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, W, H, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    P.tw = W; P.th = H;
  }
  gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, rx, ry, rx, ry, rw, rh);
  const bloom = g.bloom || 0;
  gl.generateMipmap(gl.TEXTURE_2D);   // also needed for texture completeness (LINEAR_MIPMAP_LINEAR)
  // state for the full-rect pass
  gl.disable(gl.STENCIL_TEST);
  gl.enable(gl.SCISSOR_TEST); gl.scissor(rx, ry, rw, rh);
  gl.disable(gl.BLEND);
  gl.colorMask(true, true, true, true);
  gl.useProgram(P.prog);
  const u = P.u;
  gl.uniform2f(u.res, W, H);
  gl.uniform1i(u.tex, 0);
  gl.uniform2f(u.size, W, H);
  gl.uniform4f(u.rect, rx, ry, rw, rh);
  gl.uniform1f(u.amt, Math.min(1, g.amt));
  const t = g.tint || [1, 1, 1], l = g.lift || [0, 0, 0];
  gl.uniform3f(u.tint, t[0], t[1], t[2]);
  gl.uniform3f(u.lift, l[0], l[1], l[2]);
  gl.uniform4f(u.tone, g.sat == null ? 1 : g.sat, g.contrast == null ? 1 : g.contrast, bloom, g.thresh == null ? 0.62 : g.thresh);
  // bloom blur radius ~ 1/240 of the game height whatever the resolution
  const lod = Math.max(1, Math.log2(Math.max(1, rh / 135)));
  gl.uniform4f(u.misc, g.vig || 0, g.flash || 0, lod, g.time || 0);
  // quad through GL2D's vertex buffer (same attribute layout)
  const V = ctx.verts, F = ctx.floats || 9, quad = [rx, ryTop, rx + rw, ryTop, rx + rw, ryTop + rh, rx, ryTop, rx + rw, ryTop + rh, rx, ryTop + rh];
  for (let i = 0; i < 6; i++) { const o = i * F; V[o] = quad[i * 2]; V[o + 1] = quad[i * 2 + 1]; for (let k = 2; k < F; k++) V[o + k] = 0; }
  if (ctx.drawRaw6) ctx.drawRaw6(); else { gl.bindBuffer(gl.ARRAY_BUFFER, ctx.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, V, 0, 6 * F); gl.drawArrays(gl.TRIANGLES, 0, 6); }   // through GL2D's vertex ring (no overwrite of in-flight vertices)
  // restore GL2D's state
  gl.disable(gl.SCISSOR_TEST);
  gl.enable(gl.STENCIL_TEST);
  gl.enable(gl.BLEND);
  gl.useProgram(ctx.prog);
  ctx.blendMode = null; ctx.stencilMode = null; ctx.batch = null; ctx.n = 0;
  if (!P.checked) {
    P.checked = true;
    const err = gl.getError();
    if (err) { console.warn('[gl_post] GL error ' + err + ' on first pass; post-process disabled'); P.broken = true; }
  }
  ctx.stats.draws++;
  return true;
}

/**
 * Browser self-check (main session / devtools): compiles + links the GL2D shader and the post shader on a fresh
 * WebGL2 context and reports the live state of the game's pass.
 *   const m = await import('/src/core/gl_post.js'); await m.selfTest(window.__game)
 * -> { webgl2: true, gl2d: 'ok', post: 'ok', live: { renderer, post: {checked, broken}, shader: <0..1> } }
 */
export async function selfTest(game = null) {
  const out = { webgl2: false, gl2d: null, post: null, live: null };
  if (typeof document === 'undefined') return out;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return out;
  out.webgl2 = true;
  const { VS, FS } = await import('./gl2d.js');
  for (const [k, vs, fs] of [['gl2d', VS, FS], ['post', POST_VS, POST_FS]]) {
    try {
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      out[k] = gl.getProgramParameter(p, gl.LINK_STATUS) ? 'ok' : 'link: ' + gl.getProgramInfoLog(p);
    } catch (e) { out[k] = String(e && e.message || e); }
  }
  const ctx = game && game.ctx;
  if (ctx) out.live = { renderer: game.renderer, post: ctx._post ? { checked: !!ctx._post.checked, broken: !!ctx._post.broken } : 'not run yet', shader: game.settings && game.settings.shader, fpsCap: game.fpsCap, renderFps: game.renderFps };
  return out;
}
