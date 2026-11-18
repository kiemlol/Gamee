// Codex helpers: translation (T), Thai-aware rich text layout + raw drawing, and a small cached block-layout engine
// for the encyclopedia pages. Text is translated once when a page is built (pages are cached per language), then
// drawn with rawText() so render.js's auto-translation never re-translates already laid-out segments.
import { assets } from '../core/assets.js';
import { fontStr, roundRect, rgba, shade, drawSprite, glow } from '../core/render.js';
import { tr, getLang } from '../core/i18n.js';
import * as CX from '../i18n/th_codex.js';
import * as IDX from '../i18n/index.js';
import { glyph } from './screens_ui.js';

export const INK = '#2a1a0e', INK_SOFT = '#6b4a2c', SECTION = '#5a3a1c', ACCENT = '#a0300f';
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ translation
const MISSING = new Set();
/** Strings that had no Thai translation while building pages in Thai (coverage check in tools). */
export function missingThai() { return [...MISSING]; }
export function lang() { return getLang(); }
export function thai() { return getLang() === 'th'; }
function dicts() { return [CX.default || {}, IDX.TH || IDX.default || {}]; }
function look(key) { for (const d of dicts()) { const v = d[key]; if (v != null && typeof v === 'string') return v; } return null; }
/**
 * Translate a codex string for the current language. Exact key first, then a numeric template
 * ('Deal **20%** more damage.' -> 'Deal **{0}%** more damage.'), then the game-wide tr(). Identity in English.
 */
export function T(s) {
  if (s == null) return '';
  s = String(s);
  if (!thai() || s === '' || !/[A-Za-z]/.test(s) || /[฀-๿]/.test(s)) return s;
  let v = look(s);
  if (v != null) return v;
  const vals = [];
  const key = s.replace(/\d+(?:\.\d+)?/g, (m) => { vals.push(m); return '{' + (vals.length - 1) + '}'; });
  if (vals.length) { const tp = look(key); if (tp != null) return tp.replace(/\{(\d+)\}/g, (m, i) => (vals[+i] != null ? vals[+i] : m)); }
  v = tr(s);
  if (v !== s) return v;
  MISSING.add(s);
  return s;
}
/** Names / ids that stay in Latin (never reported as missing). */
export function N(s) { return s == null ? '' : String(s); }
/** Template helper: F('{n} s', {n: 5}) — translates the template, then fills the slots. */
export function F(tpl, vars) {
  const t = thai() ? (look(tpl) != null ? look(tpl) : (MISSING.add(tpl), tpl)) : tpl;
  return t.replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null ? String(vars[k]) : m));
}
export const fmtN = (v, d = 2) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : (+v.toFixed(d)).toString());
export const pct = (x) => Math.round(x * 100) + '%';

// ------------------------------------------------------------------ raw text (no auto-translation)
const LH_TH = 1.4, LH_EN = 1.24;
export function lineH(size) { return Math.round(size * (thai() ? LH_TH : LH_EN)); }
export function rawMeasure(ctx, str, size, font = 'body', weight, italic) {
  ctx.font = fontStr(size, font, weight, italic, thai() && /[฀-๿]/.test(String(str)));
  const m = ctx.measureText(String(str));
  return (m && m.width) || String(str).length * size * 0.5;
}
/** Outlined / plain text like render.text() but without translation. o {size, font, weight, italic, color, stroke, sw, align, baseline, alpha, maxWidth, gradient, shadow} */
export function rawText(ctx, str, x, y, o = {}) {
  if (str == null || str === '') return;
  str = String(str);
  const size = o.size || 28, font = o.font || 'body', sw = o.sw || 0, alpha = o.alpha == null ? 1 : o.alpha;
  if (alpha <= 0) return;
  const a0 = ctx.globalAlpha;
  if (alpha < 1) ctx.globalAlpha = a0 * alpha;
  ctx.font = fontStr(size, font, o.weight, o.italic, thai() && /[฀-๿]/.test(str));
  ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.baseline || 'middle';
  const mw = o.maxWidth;
  if (o.shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    if (sw > 0) { ctx.lineWidth = sw; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineJoin = 'round'; ctx.strokeText(str, x + size * 0.06, y + size * 0.1, mw); }
    ctx.fillText(str, x + size * 0.06, y + size * 0.1, mw);
  }
  if (sw > 0 && o.stroke !== null) { ctx.lineWidth = sw; ctx.strokeStyle = o.stroke || '#1a0d06'; ctx.lineJoin = 'round'; ctx.miterLimit = 2; ctx.strokeText(str, x, y, mw); }
  if (o.gradient) {
    const grd = ctx.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
    grd.addColorStop(0, o.gradient[0]); grd.addColorStop(1, o.gradient[1]);
    ctx.fillStyle = grd;
  } else ctx.fillStyle = o.color || INK;
  ctx.fillText(str, x, y, mw);
  ctx.globalAlpha = a0;
}
/** Chunky title text that shrinks to fit maxWidth (keeps the stroke proportional). */
export function fitTitle(ctx, str, x, y, size, maxW, o = {}) {
  const w = rawMeasure(ctx, str, size, 'display');
  const s = w > maxW ? Math.max(size * 0.5, size * maxW / w) : size;
  rawText(ctx, str, x, y, Object.assign({ size: s, font: 'display', color: '#ffe23a', gradient: ['#fff68a', '#ffc414'], stroke: '#1a0d06', sw: Math.max(5, s * 0.16), shadow: true }, o));
  return s;
}

// ------------------------------------------------------------------ Thai-aware rich text layout (**bold**)
const THAI_RE = /[฀-๿]/;
let SEG = null;
try { if (typeof Intl !== 'undefined' && Intl.Segmenter) SEG = new Intl.Segmenter('th', { granularity: 'word' }); } catch (e) { SEG = null; }
const COMB = /[ัิ-ฺ็-๎]/, FOLLOW = /[ะาำๅ]/, LEAD = /[เ-ไ]/;
function thaiSplit(word) {
  if (SEG) { const out = []; for (const s of SEG.segment(word)) out.push(s.segment); return out; }
  const out = []; let cur = '';
  for (const ch of word) {
    if (cur && !COMB.test(ch) && !FOLLOW.test(ch) && !LEAD.test(cur[cur.length - 1])) { out.push(cur); cur = ch; } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
/** -> [{segs:[{t, b, w}], w}] lines. */
export function layoutRich(ctx, str, maxW, size, o = {}) {
  const font = o.font || 'body', base = o.weight != null ? o.weight : 600, bw = o.boldWeight || 800, it = !!o.italic;
  const out = [];
  for (const para of String(str == null ? '' : str).split('\n')) {
    const toks = [];
    let bold = false;
    para.split('**').forEach((part, i) => {
      if (i > 0) bold = !bold;
      for (const w of part.split(/(\s+)/)) {
        if (w === '') continue;
        if (/^\s+$/.test(w)) toks.push({ t: ' ', b: bold, sp: true });
        else if (THAI_RE.test(w)) for (const s of thaiSplit(w)) toks.push({ t: s, b: bold });
        else toks.push({ t: w, b: bold });
      }
    });
    let line = { segs: [], w: 0 };
    const trim = () => { while (line.segs.length && line.segs[line.segs.length - 1].sp) line.w -= line.segs.pop().w; };
    for (const tk of toks) {
      const w = rawMeasure(ctx, tk.t, size, font, tk.b ? bw : base, it);
      if (!tk.sp && line.w + w > maxW && line.segs.length) { trim(); out.push(line); line = { segs: [], w: 0 }; }
      if (tk.sp && !line.segs.length) continue;
      line.segs.push({ t: tk.t, b: tk.b, w, sp: !!tk.sp });
      line.w += w;
    }
    trim();
    out.push(line);
  }
  // merge runs of the same weight for drawing
  for (const ln of out) {
    const m = [];
    for (const s of ln.segs) { const l = m[m.length - 1]; if (l && l.b === s.b) { l.t += s.t; l.w += s.w; } else m.push({ t: s.t, b: s.b, w: s.w }); }
    ln.segs = m;
  }
  return out;
}
export function drawRich(ctx, lines, x, y, lh, size, o = {}) {
  const font = o.font || 'body', base = o.weight != null ? o.weight : 600, bw = o.boldWeight || 800;
  let cy = y + lh / 2;
  for (const ln of lines) {
    let cx = o.align === 'center' ? x - ln.w / 2 : o.align === 'right' ? x - ln.w : x;
    for (const s of ln.segs) {
      rawText(ctx, s.t, cx, cy, { size, font, weight: s.b ? bw : base, italic: o.italic, color: s.b ? (o.boldColor || o.color || INK) : (o.color || INK), sw: o.sw || 0, stroke: o.stroke });
      cx += s.w;
    }
    cy += lh;
  }
}

// ------------------------------------------------------------------ art helpers
/** frame id that exists: base_f, base_0, base (or null). */
export function frameOf(base, f = 0) {
  if (!base) return null;
  if (assets.has(base + '_' + f)) return base + '_' + f;
  if (assets.has(base + '_0')) return base + '_0';
  if (assets.has(base)) return base;
  return null;
}
/** Character sprite fitted into a box (feet at the box bottom). The Book shows every hero / monster / boss in its
 *  IDLE pose only (frame 0) with a gentle breathing bob - no step / wind-up / strike cycling. */
export function spriteInBox(ctx, base, x, y, w, h, t, o = {}) {
  const f0 = frameOf(base, 0);
  if (!f0) { glyph(ctx, o.glyph || 'skull', x + w / 2, y + h / 2, Math.min(w, h) * 0.6, o.color || INK_SOFT); return 0; }
  const b0 = assets.bounds(f0);
  const k = Math.min((w * 0.94) / Math.max(1, b0.w), h / Math.max(1, b0.h));
  const bob = o.still ? 0 : Math.sin(t * 2.6 + (o.off || 0)) * 0.012;
  if (o.shadow !== false) { ctx.fillStyle = 'rgba(40,20,8,0.22)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h - 4, Math.min(w * 0.36, b0.w * k * 0.42), 10, 0, 0, TAU); ctx.fill(); }
  if (o.aura) glow(ctx, x + w / 2, y + h * 0.55, Math.max(w, h) * 0.55, o.aura, 0.18);
  // The picture itself goes in the middle of the box (user 2026-11-04: "เช็กทุกตัวว่ายืนกึ่งกลางมั้ย"), not its feet: fins, wings and weapons used to push it out of the frame.
  const im = assets.img(f0);
  drawSprite(ctx, f0, x + w / 2, y + h - 2, { raw: true, scale: k, ax: (b0.x + b0.w / 2) / im.width, ay: (b0.y + b0.h) / im.height, sy: 1 + bob, flip: !!o.flip, sil: o.sil });
  return 0;
}
/** Plain image (icon / card art) contained in a box. */
export function imageInBox(ctx, id, x, y, w, h, o = {}) {
  if (!id || !assets.has(id)) { glyph(ctx, o.glyph || 'star', x + w / 2, y + h / 2, Math.min(w, h) * 0.7, o.color || INK_SOFT); return false; }
  const img = assets.img(id);
  const k = Math.min(w / img.width, h / img.height);
  const a = ctx.globalAlpha;
  if (o.alpha != null) ctx.globalAlpha = a * o.alpha;
  ctx.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k);
  ctx.globalAlpha = a;
  return true;
}
/** Rounded pill with text; returns its width. o {color, text, size, h, outline} */
export function pill(ctx, label, x, y, o = {}) {
  const size = o.size || 20, h = o.h || Math.round(size * 1.55);
  const w = rawMeasure(ctx, label, size, 'display') + size * 1.2 + (o.icon ? h * 0.8 : 0);
  const lx = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = 'rgba(30,16,6,0.35)'; roundRect(ctx, lx + 2, y - h / 2 + 3, w, h, h / 2); ctx.fill();
  ctx.fillStyle = o.color || '#7a4a22'; roundRect(ctx, lx, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = o.outline || shade(o.color || '#7a4a22', -0.5); ctx.stroke();
  let tx = lx + size * 0.6;
  if (o.icon) { glyph(ctx, o.icon, tx + h * 0.3, y, h * 0.62, o.text || '#fff8e6'); tx += h * 0.8; }
  rawText(ctx, label, tx, y + 1, { size, font: 'display', color: o.text || '#fff8e6', sw: 0 });
  return w;
}

// ------------------------------------------------------------------ block layout engine
// Block kinds: gap {h} | h {text, glyph?, color?} | p {text, size?, italic?, color?, box?, align?} |
// bul {items[], size?, color?} | feat {icon:{art|glyph|draw|sprite}, iconSize?, title, tag?, tagColor?, text, chips?, card?} |
// grid {cols, cells:[{art|sprite|draw, glyph, color, title, text}], artH?} | table {cols:[frac], rows:[[...]], head?, size?} |
// chips {items:[{label, color, icon?}]} | bars {items:[{label, value, max, color, text}]} | head {h, draw(ctx,x,y,w,t)}
export class Page {
  constructor(blocks) { this.blocks = blocks.filter(Boolean); this.w = -1; this.h = 0; this.lang = null; }
  layout(ctx, w) {
    if (this.w === w && this.lang === getLang()) return;
    this.w = w; this.lang = getLang();
    let y = 0;
    for (const b of this.blocks) { b.y = y; b.h = measure(ctx, b, w); y += b.h + (b.after != null ? b.after : 16); }
    this.h = Math.max(0, y - 16);
  }
  draw(ctx, x, y, w, scroll, viewH, t) {
    this.layout(ctx, w);
    for (const b of this.blocks) {
      if (b.y + b.h < scroll - 4 || b.y > scroll + viewH + 4) continue;
      drawBlock(ctx, b, x, y + b.y - scroll, w, t);
    }
  }
}

const P = { size: 24, small: 21 };
function measure(ctx, b, w) {
  switch (b.k) {
    case 'gap': return b.h || 10;
    case 'head': return b.h;
    case 'h': return 48;
    case 'p': {
      const size = b.size || P.size, pad = b.box ? 18 : 0;
      b._lh = lineH(size);
      b._lines = layoutRich(ctx, b.text, w - pad * 2 - (b.box ? 10 : 0) - (b.indent || 0), size, { italic: b.italic, weight: b.weight });
      return b._lines.length * b._lh + pad * 2;
    }
    case 'bul': {
      const size = b.size || P.size, lh = lineH(size);
      b._lh = lh; b._items = b.items.map((s) => layoutRich(ctx, s, w - 40, size, {}));
      return b._items.reduce((a, l) => a + l.length * lh + 6, 0);
    }
    case 'feat': {
      const is = b.iconSize || 84, size = b.size || P.size, lh = lineH(size), cw = w - is - 28 - (b.card ? 28 : 0);
      b._lh = lh; b._lines = b.text ? layoutRich(ctx, b.text, cw, size, {}) : [];
      b._chipsH = b.chips && b.chips.length ? chipRows(ctx, b.chips, cw).h + 8 : 0;
      const th = b.title ? 46 : 0;
      return Math.max(is + (b.card ? 24 : 0), th + b._lines.length * lh + b._chipsH + (b.card ? 24 : 0)) + 4;
    }
    case 'grid': {
      const cols = b.cols || 3, gap = 16, cw = (w - gap * (cols - 1)) / cols, artH = b.artH == null ? 120 : b.artH, size = b.size || P.small, lh = lineH(size);
      b._cw = cw; b._lh = lh; b._rows = [];
      for (let i = 0; i < b.cells.length; i += cols) {
        const row = b.cells.slice(i, i + cols).map((c) => ({ c, lines: c.text ? layoutRich(ctx, c.text, cw - 28, size, {}) : [] }));
        const h = artH + (artH ? 12 : 8) + 42 + Math.max(...row.map((r) => r.lines.length)) * lh + 16;
        b._rows.push({ row, h });
      }
      return b._rows.reduce((a, r) => a + r.h + gap, -gap);
    }
    case 'table': {
      const size = b.size || P.small, lh = lineH(size), cols = b.cols;
      b._lh = lh; b._rows = b.rows.map((r, ri) => {
        const cells = r.map((s, ci) => layoutRich(ctx, s, cols[ci] * w - 24, size, { weight: b.head && ri === 0 ? 800 : 600 }));
        return { cells, h: Math.max(...cells.map((c) => c.length)) * lh + 14 };
      });
      return b._rows.reduce((a, r) => a + r.h, 0) + 4;
    }
    case 'chips': return chipRows(ctx, b.items, w).h;
    case 'bars': return b.items.length * (b.rowH || 42);
    default: return 0;
  }
}
function chipRows(ctx, items, w) {
  const size = 21, h = 38, gap = 10;
  let x = 0, y = 0;
  const pos = [];
  for (const it of items) {
    const cw = rawMeasure(ctx, it.label, size, 'display') + size * 1.2 + (it.icon ? h * 0.8 : 0);
    if (x > 0 && x + cw > w) { x = 0; y += h + gap; }
    pos.push({ x, y, it }); x += cw + gap;
  }
  return { pos, h: items.length ? y + h : 0, size, rowH: h };
}
function drawChips(ctx, items, x, y, w) {
  const r = chipRows(ctx, items, w);
  for (const p of r.pos) pill(ctx, p.it.label, x + p.x, y + p.y + r.rowH / 2, { size: r.size, h: r.rowH, color: p.it.color, icon: p.it.icon, text: p.it.text });
}
function drawIcon(ctx, ic, x, y, s, t) {
  if (!ic) return;
  if (ic.draw) { ic.draw(ctx, x, y, s, t); return; }
  if (ic.ring !== false) {
    ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2 + 3, s / 2 + 3, 0, TAU); ctx.fillStyle = 'rgba(40,20,8,0.3)'; ctx.fill();
    ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 2, 0, TAU); ctx.fillStyle = ic.bg || '#3a2412'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = ic.color || '#e6cf96'; ctx.stroke();
  }
  if (ic.sprite) { ctx.save(); ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 2 - 2, 0, TAU); ctx.clip(); spriteInBox(ctx, ic.sprite, x + 4, y + 4, s - 8, s - 6, t, { still: true, shadow: false }); ctx.restore(); return; }
  if (ic.art && assets.has(ic.art)) {
    if (ic.ring === false) { imageInBox(ctx, ic.art, x, y, s, s); return; }
    ctx.save(); ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 2 - 2, 0, TAU); ctx.clip();
    imageInBox(ctx, ic.art, x - s * 0.04, y - s * 0.04, s * 1.08, s * 1.08); ctx.restore(); return;
  }
  glyph(ctx, ic.glyph || 'star', x + s / 2, y + s / 2, s * 0.55, ic.ring === false ? (ic.color || INK) : '#fff4d8');
}

function drawBlock(ctx, b, x, y, w, t) {
  switch (b.k) {
    case 'head': b.draw(ctx, x, y, w, t); break;
    case 'h': {
      const cy = y + 26, col = b.color || SECTION;
      let tx = x;
      if (b.glyph) { glyph(ctx, b.glyph, x + 15, cy, 28, col); tx += 38; }
      rawText(ctx, b.text, tx, cy, { size: 30, font: 'display', color: col });
      const lw = rawMeasure(ctx, b.text, 30, 'display');
      ctx.fillStyle = rgba(col, 0.35); ctx.fillRect(tx + lw + 14, cy + 2, Math.max(0, x + w - tx - lw - 14), 2.5);
      break;
    }
    case 'p': {
      const size = b.size || P.size, pad = b.box ? 18 : 0;
      if (b.box) {
        ctx.fillStyle = rgba(b.box, 0.13); roundRect(ctx, x, y, w, b.h, 14); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = rgba(b.box, 0.5); ctx.stroke();
        ctx.fillStyle = b.box; roundRect(ctx, x, y, 8, b.h, 4); ctx.fill();
      }
      const ax = b.align === 'center' ? x + w / 2 : x + pad + (b.box ? 10 : 0) + (b.indent || 0);
      drawRich(ctx, b._lines, ax, y + pad, b._lh, size, { italic: b.italic, color: b.color || INK, boldColor: b.boldColor || ACCENT, align: b.align, weight: b.weight });
      break;
    }
    case 'bul': {
      const size = b.size || P.size, lh = b._lh;
      let cy = y;
      b._items.forEach((lines, i) => {
        const col = (b.colors && b.colors[i]) || b.color || ACCENT;
        const dy = cy + lh / 2;
        ctx.save(); ctx.translate(x + 14, dy); ctx.rotate(Math.PI / 4); ctx.fillStyle = col; ctx.fillRect(-6, -6, 12, 12); ctx.lineWidth = 2; ctx.strokeStyle = shade(col, -0.5); ctx.strokeRect(-6, -6, 12, 12); ctx.restore();
        drawRich(ctx, lines, x + 38, cy, lh, size, { color: INK, boldColor: ACCENT });
        cy += lines.length * lh + 6;
      });
      break;
    }
    case 'feat': {
      const is = b.iconSize || 84, pad = b.card ? 14 : 0;
      if (b.card) {
        ctx.fillStyle = rgba(b.card, 0.1); roundRect(ctx, x, y, w, b.h - 4, 16); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = rgba(b.card, 0.45); ctx.stroke();
      }
      drawIcon(ctx, b.icon, x + pad, y + pad, is, t);
      const cx = x + pad + is + 24, cw = w - is - 28 - pad * 2;
      let cy = y + pad;
      if (b.title) {
        rawText(ctx, b.title, cx, cy + 20, { size: 30, font: 'display', color: b.titleColor || INK });
        let px = cx + rawMeasure(ctx, b.title, 30, 'display') + 14;
        for (const tg of [].concat(b.tag || [])) { if (!tg) continue; px += pill(ctx, tg.label || tg, px, cy + 20, { size: 18, color: tg.color || b.tagColor || '#7a4a22' }) + 8; }
        cy += 46;
      }
      drawRich(ctx, b._lines, cx, cy, b._lh, b.size || P.size, { color: INK, boldColor: ACCENT });
      cy += b._lines.length * b._lh;
      if (b.chips && b.chips.length) drawChips(ctx, b.chips, cx, cy + 6, cw);
      break;
    }
    case 'grid': {
      const gap = 16, artH = b.artH == null ? 120 : b.artH, size = b.size || P.small;
      let cy = y;
      for (const r of b._rows) {
        r.row.forEach((cell, i) => {
          const c = cell.c, cx = x + i * (b._cw + gap), col = c.color || SECTION;
          ctx.fillStyle = rgba(col, 0.1); roundRect(ctx, cx, cy, b._cw, r.h, 16); ctx.fill();
          ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(col, 0.55); ctx.stroke();
          if (artH) {
            if (c.draw) c.draw(ctx, cx + 10, cy + 10, b._cw - 20, artH, t);
            else if (c.sprite) spriteInBox(ctx, c.sprite, cx + 10, cy + 10, b._cw - 20, artH, t, { off: i * 0.7, glyph: c.glyph, color: col });
            else imageInBox(ctx, c.art, cx + 10, cy + 10, b._cw - 20, artH, { glyph: c.glyph, color: col });
          }
          const ty = cy + artH + (artH ? 12 : 8) + 20;
          rawText(ctx, c.title, cx + b._cw / 2, ty, { size: 26, font: 'display', color: shade(col, -0.35), align: 'center', maxWidth: b._cw - 20 });
          drawRich(ctx, cell.lines, cx + b._cw / 2, ty + 22, b._lh, size, { align: 'center', color: INK, boldColor: ACCENT });
        });
        cy += r.h + gap;
      }
      break;
    }
    case 'table': {
      const size = b.size || P.small;
      let cy = y;
      b._rows.forEach((r, ri) => {
        const head = b.head && ri === 0;
        if (head) { ctx.fillStyle = rgba(b.color || '#7a4a22', 0.85); roundRect(ctx, x, cy, w, r.h, 10); ctx.fill(); }
        else if (ri % 2 === (b.head ? 1 : 0)) { ctx.fillStyle = 'rgba(120,80,30,0.10)'; ctx.fillRect(x, cy, w, r.h); }
        let cx = x;
        r.cells.forEach((lines, ci) => {
          drawRich(ctx, lines, cx + 12, cy + 7, b._lh, size, { color: head ? '#fff8e6' : (ci === 0 && b.firstColor) || INK, boldColor: head ? '#fff8e6' : ACCENT, weight: head || (ci === 0 && b.boldFirst) ? 800 : 600 });
          cx += b.cols[ci] * w;
        });
        cy += r.h;
      });
      break;
    }
    case 'chips': drawChips(ctx, b.items, x, y, w); break;
    case 'bars': {
      const rh = b.rowH || 42, lw = b.labelW || 190;
      b.items.forEach((it, i) => {
        const cy = y + i * rh + rh / 2;
        if (it.head) it.head(ctx, x, cy, t);
        rawText(ctx, it.label, x + (it.head ? 46 : 0), cy, { size: 22, font: 'body', weight: 800, color: it.labelColor || INK_SOFT, maxWidth: lw - (it.head ? 50 : 4) });
        const bx = x + lw, bwid = w - lw - (b.valueW || 120), frac = Math.max(0, Math.min(1, it.value / (it.max || 1)));
        ctx.fillStyle = 'rgba(90,58,28,0.2)'; roundRect(ctx, bx, cy - 11, bwid, 22, 11); ctx.fill();
        if (frac > 0) { ctx.fillStyle = it.color || '#d88a2a'; roundRect(ctx, bx, cy - 11, Math.max(22, bwid * frac), 22, 11); ctx.fill(); ctx.fillStyle = 'rgba(255,255,240,0.3)'; roundRect(ctx, bx + 5, cy - 8, Math.max(10, bwid * frac - 10), 6, 3); ctx.fill(); }
        ctx.lineWidth = 2; ctx.strokeStyle = '#3a2412'; roundRect(ctx, bx, cy - 11, bwid, 22, 11); ctx.stroke();
        rawText(ctx, it.text != null ? it.text : String(it.value), x + w, cy, { size: 24, font: 'display', color: INK, align: 'right' });
      });
      break;
    }
    default:
  }
}
