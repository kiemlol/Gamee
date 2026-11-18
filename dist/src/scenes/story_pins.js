// STORY map pin styles (design options, 2026-10-21; docs/story_pins/). Runtime-only preview: ?scene=story&pinstyle=A|B|C
// (optionally &pinch=1|2|3 to preview another chapter's variant on the Ch1 map). Without pinstyle the Story page keeps its
// original flat pins (story.js). Base art = Codex rings / frames / plates WITHOUT numbers (assets/img/ui/story_pins/
// <style>_c<ch>[_boss]); numbers, stars, mission icons, NEW, lock and glow are drawn here so they stay crisp + data-driven.
//   A  "Carved medallion"  wooden disc + metal rim + chapter crest, stars = gold studs on the hanging ribbon
//   B  "Banner shield"     round shield + parchment number plate + mission icon in the side gem, stars over the pennant
//   C  "Rune stone"        stone map token; a glowing ring fills one third per star, number glows when open
import { assets } from '../core/assets.js';
import { text, glow, roundRect, drawSprite, starPath } from '../core/render.js';

const TAU = Math.PI * 2;
export const PIN_STYLES = ['A', 'B', 'C'];
/** Per-chapter accents (1 forest / 2 frost-moss / 3 red ruins). */
export const PIN_CH = {
  1: { glow: '#ffd23f', accent: '#8ee05a', rune: '#ffc04a', num: '#fff8e0', numStroke: '#2a1406', plate: '#3a2410' },
  2: { glow: '#bff4ff', accent: '#8fe6ff', rune: '#6ff0ff', num: '#ffffff', numStroke: '#123048', plate: '#1e3a52' },
  3: { glow: '#ffb070', accent: '#ff7a3a', rune: '#ff8a3a', num: '#fff0e0', numStroke: '#3a0e06', plate: '#4a1408' },
};
// Art layout per style (fractions of the sprite box): plate centre / radius, where the stars sit, the icon chip spot,
// and the display height (normal / boss). Measured from the cut Codex art (assets/src/story_pins/).
// On-screen plate radius (normal / boss) per style; the whole sprite scales from it.
export const PIN_META = { A: { r: 30, rb: 38 }, B: { r: 29, rb: 37 }, C: { r: 29, rb: 37 } };
// cut_pins.py output: plate centre (cx, cy) + radius (pr, of the width), side gem (ix, iy), star row (sy), all fractions
export const PIN_META_ART = {'A_c1': {'cx': 0.5, 'cy': 0.5373, 'pr': 0.2956, 'sy': 0.8638}, 'A_c2': {'cx': 0.4959, 'cy': 0.5332, 'pr': 0.2927, 'sy': 0.8597}, 'A_c3': {'cx': 0.4958, 'cy': 0.5436, 'pr': 0.2953, 'sy': 0.8692}, 'A_c1_boss': {'cx': 0.5039, 'cy': 0.5009, 'pr': 0.2784, 'sy': 0.8566}, 'A_c2_boss': {'cx': 0.5, 'cy': 0.5053, 'pr': 0.2954, 'sy': 0.8516}, 'A_c3_boss': {'cx': 0.4913, 'cy': 0.5167, 'pr': 0.2766, 'sy': 0.8559}, 'B_c1': {'cx': 0.4775, 'cy': 0.414, 'pr': 0.3146, 'ix': 0.8933, 'iy': 0.414, 'sy': 0.8628}, 'B_c2': {'cx': 0.4972, 'cy': 0.4123, 'pr': 0.3146, 'ix': 0.8961, 'iy': 0.4123, 'sy': 0.8568}, 'B_c3': {'cx': 0.4806, 'cy': 0.4113, 'pr': 0.3111, 'ix': 0.9056, 'iy': 0.4113, 'sy': 0.8547}, 'B_c1_boss': {'cx': 0.501, 'cy': 0.5259, 'pr': 0.2672, 'ix': 0.8392, 'iy': 0.5134, 'sy': 0.8891}, 'B_c2_boss': {'cx': 0.499, 'cy': 0.5257, 'pr': 0.2642, 'ix': 0.8176, 'iy': 0.4938, 'sy': 0.8796}, 'B_c3_boss': {'cx': 0.4928, 'cy': 0.5311, 'pr': 0.2628, 'ix': 0.8275, 'iy': 0.5133, 'sy': 0.8828}, 'C_c1': {'cx': 0.504, 'cy': 0.474, 'pr': 0.3046}, 'C_c2': {'cx': 0.517, 'cy': 0.4755, 'pr': 0.321}, 'C_c3': {'cx': 0.5013, 'cy': 0.5013, 'pr': 0.3029}, 'C_c1_boss': {'cx': 0.499, 'cy': 0.5375, 'pr': 0.2577}, 'C_c2_boss': {'cx': 0.5021, 'cy': 0.5243, 'pr': 0.2638}, 'C_c3_boss': {'cx': 0.5072, 'cy': 0.5396, 'pr': 0.2556}};

export function pinArtId(style, ch, boss) { return `ui/story_pins/${style}_c${ch}${boss ? '_boss' : ''}`; }

/**
 * Draw one stage pin.
 * o: { x, y (pin centre = the plate centre), n, boss, ch 1..3, open, cleared, stars 0..3, sel, hot, isNew, icon, t }
 * Returns the hit circle radius.
 */
export function drawStoryPin(ctx, style, o) {
  const M = PIN_META[style] || PIN_META.A, P = PIN_CH[o.ch] || PIN_CH[1], t = o.t || 0;
  const id = pinArtId(style, o.ch, o.boss), mo = PIN_META_ART[id.slice(14)] || { cx: 0.5, cy: 0.5, pr: 0.3, sy: 0.9 };
  const img = assets.has(id) ? assets.img(id) : null, aspect = img ? img.width / img.height : 1;
  const avail = o.open && !o.cleared;
  // scale: selected pops, available breathes
  const k = o.sel ? 1.12 + 0.03 * Math.sin(t * 4) : avail ? 1 + 0.035 * Math.sin(t * 3.2) : o.hot ? 1.05 : 1;
  const pr = (o.boss ? M.rb : M.r) * k * (o.scale || 1);   // plate radius on screen
  const ww = pr / mo.pr, hh = ww / aspect, left = o.x - ww * mo.cx, top = o.y - hh * mo.cy;
  // glows under the pin
  if (o.sel) glow(ctx, o.x, o.y, hh * 1.25, o.boss ? '#ff6a4a' : P.glow, 0.55 + 0.12 * Math.sin(t * 4));
  else if (avail) glow(ctx, o.x, o.y, hh * (0.9 + 0.08 * Math.sin(t * 3.2)), P.glow, 0.32 + 0.1 * Math.sin(t * 3.2));
  else if (o.boss && o.open) glow(ctx, o.x, o.y, hh, '#ff5a3a', 0.28);
  // ground shadow
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.beginPath(); ctx.ellipse(o.x, top + hh * 0.98, ww * 0.36, hh * 0.07, 0, 0, TAU); ctx.fill(); ctx.restore();
  // base art
  const locked = !o.open;
  if (img) drawSprite(ctx, img, left, top, { ax: 0, ay: 0, h: hh, tint: locked ? '#2a2630' : null, tintAlpha: locked ? 0.62 : 0 });
  else fallbackDisc(ctx, style, o, P, pr * 1.3);
  // style extras
  if (style === 'C') runeRing(ctx, o, P, pr * 0.96, t);
  // plate content: number or lock
  if (!locked) {
    if (style === 'C') glow(ctx, o.x, o.y, pr * 1.3, P.rune, 0.35 + (avail ? 0.15 * Math.sin(t * 3.2) : 0));
    const ns = Math.round(pr * (o.n >= 10 ? 1.05 : 1.2));
    const numCol = style === 'B' ? '#3a2410' : P.num, numStroke = style === 'B' ? '#fff3d0' : P.numStroke;
    text(ctx, String(o.n), o.x, o.y + ns * 0.06, { size: ns, color: numCol, stroke: numStroke, sw: Math.max(3, ns * 0.16) });
  } else lockGlyph(ctx, o.x, o.y + pr * 0.05, pr * 0.42);
  // mission icon
  if (o.icon) {
    const ix = mo.ix != null ? left + ww * mo.ix : o.x + pr * (o.boss ? 1.3 : 1.2), iy = mo.iy != null ? top + hh * mo.iy : o.y - pr * (o.boss ? 1.05 : 1.15);
    if (style === 'B') {   // inside the side gem
      missionIcon(ctx, o.icon, ix, iy, pr * 0.3, locked ? 'rgba(255,255,255,0.5)' : '#ffffff', 'rgba(0,0,0,0.55)');
    } else {
      const cr = pr * 0.42;
      ctx.beginPath(); ctx.arc(ix, iy, cr, 0, TAU); ctx.fillStyle = locked ? '#2a2420' : '#1a0d06'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = locked ? '#6a5a48' : style === 'C' ? P.rune : '#d8a84a'; ctx.stroke();
      missionIcon(ctx, o.icon, ix, iy, cr * 0.6, locked ? '#8a7a68' : '#ffe08a');
    }
  }
  // stars
  const sy = mo.sy != null ? top + hh * mo.sy : top + hh + pr * 0.1, sh = pr * 4.6;   // star scale ~ plate size
  if (style === 'A') studs(ctx, o, sy, sh, P);
  else if (style === 'B') pennantStars(ctx, o, sy, sh);
  else runeDots(ctx, o, sy, sh, P);
  // NEW tag
  if (o.isNew && avail) newTag(ctx, style, o.x, top - 6 + Math.sin(t * 5) * 3, P);
  // selected: bouncing pointer above
  if (o.sel) pointer(ctx, o.x, top - (o.isNew && avail ? 38 : 8) + Math.sin(t * 5) * 4 - 6, o.boss ? '#ff6a4a' : P.glow);
  return pr * 1.3;
}

function studs(ctx, o, y, hh, P) {   // A: three gold studs on the ribbon
  const r = hh * 0.068, gap = r * 2.5;
  for (let k = 0; k < 3; k++) {
    const x = o.x + (k - 1) * gap, yy = y + (k === 1 ? r * 0.25 : 0), on = k < o.stars;
    ctx.save();
    starPath(ctx, x, yy, r + 2.5); ctx.fillStyle = '#1a0d06'; ctx.fill();
    starPath(ctx, x, yy, r);
    if (on) { const g = ctx.createLinearGradient(x, yy - r, x, yy + r); g.addColorStop(0, '#fff6a8'); g.addColorStop(0.5, '#ffd23f'); g.addColorStop(1, '#d88a10'); ctx.fillStyle = g; }
    else ctx.fillStyle = !o.open ? 'rgba(60,50,44,0.9)' : 'rgba(70,52,36,0.95)';
    ctx.fill();
    if (on) { ctx.beginPath(); ctx.arc(x - r * 0.25, yy - r * 0.3, r * 0.18, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); }
    ctx.restore();
  }
}
function pennantStars(ctx, o, y, hh) {   // B: stars in a little arc on the pennant
  const r = hh * 0.07;
  for (let k = 0; k < 3; k++) {
    const x = o.x + (k - 1) * r * 2.3, yy = y - (k === 1 ? r * 0.45 : 0), on = k < o.stars;
    ctx.save(); starPath(ctx, x, yy, r);
    ctx.fillStyle = on ? '#ffd23f' : 'rgba(50,36,26,0.92)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = on ? '#5a2a06' : '#1a0d06'; ctx.stroke(); ctx.restore();
  }
}
function runeDots(ctx, o, y, hh, P) {   // C: small glowing gems under the plinth
  const r = hh * 0.05;
  for (let k = 0; k < 3; k++) {
    const x = o.x + (k - 1) * r * 2.9, on = k < o.stars;
    if (on) glow(ctx, x, y, r * 3, P.rune, 0.45);
    ctx.save(); starPath(ctx, x, y, r * 1.25); ctx.fillStyle = on ? '#fff3c4' : 'rgba(40,34,30,0.9)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = on ? P.rune : '#1a0d06'; ctx.stroke(); ctx.restore();
  }
}
function runeRing(ctx, o, P, r, t) {   // C: ring fills 1/3 per star; available = a slow orbiting spark
  ctx.save(); ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(4, r * 0.16); ctx.strokeStyle = 'rgba(10,8,8,0.55)'; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU); ctx.stroke();
  if (o.open) {
    for (let k = 0; k < 3; k++) {
      if (k >= o.stars) continue;
      const a0 = -Math.PI / 2 + k * TAU / 3 + 0.12, a1 = a0 + TAU / 3 - 0.24;
      ctx.lineWidth = Math.max(5, r * 0.2); ctx.strokeStyle = P.rune; ctx.shadowColor = P.rune; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(o.x, o.y, r, a0, a1); ctx.stroke();
      ctx.shadowBlur = 0; ctx.lineWidth = Math.max(2, r * 0.07); ctx.strokeStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(o.x, o.y, r, a0, a1); ctx.stroke();
    }
    if (!o.cleared) {
      const a = t * 1.6;
      glow(ctx, o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, r * 0.5, P.rune, 0.8);
      ctx.beginPath(); ctx.arc(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, Math.max(3, r * 0.1), 0, TAU); ctx.fillStyle = '#fffbe0'; ctx.fill();
    }
  }
  ctx.restore();
}
function newTag(ctx, style, x, y, P) {
  const w = 62, h = 26;
  ctx.save();
  if (style === 'A') {   // a little red ribbon flag
    ctx.fillStyle = '#c2361c'; ctx.beginPath(); ctx.moveTo(x - w / 2 - 8, y - h); ctx.lineTo(x + w / 2 + 8, y - h); ctx.lineTo(x + w / 2, y - h / 2); ctx.lineTo(x + w / 2 + 8, y); ctx.lineTo(x - w / 2 - 8, y); ctx.lineTo(x - w / 2, y - h / 2); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
  } else if (style === 'B') {
    ctx.fillStyle = '#c2361c'; roundRect(ctx, x - w / 2, y - h, w, h, 6); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
  } else {
    glow(ctx, x, y - h / 2, 50, P.rune, 0.5);
    ctx.fillStyle = 'rgba(20,14,12,0.92)'; roundRect(ctx, x - w / 2, y - h, w, h, 13); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = P.rune; ctx.stroke();
  }
  ctx.restore();
  text(ctx, 'NEW', x, y - h / 2 + 1, { size: 17, font: 'body', weight: 800, color: style === 'C' ? P.rune : '#fff', sw: 0 });
}
function pointer(ctx, x, y, col) {
  ctx.save(); ctx.beginPath(); ctx.moveTo(x - 13, y - 18); ctx.lineTo(x + 13, y - 18); ctx.lineTo(x, y); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); ctx.restore();
}
function lockGlyph(ctx, x, y, s) {
  ctx.save();
  ctx.lineWidth = s * 0.32; ctx.strokeStyle = '#1a0d06'; ctx.beginPath(); ctx.arc(x, y - s * 0.3, s * 0.62, Math.PI, 0); ctx.stroke();
  ctx.lineWidth = s * 0.18; ctx.strokeStyle = '#cfc4b0'; ctx.stroke();
  ctx.fillStyle = '#1a0d06'; roundRect(ctx, x - s - 3, y - s * 0.2 - 3, s * 2 + 6, s * 1.5 + 6, 6); ctx.fill();
  const g = ctx.createLinearGradient(x, y - s * 0.2, x, y + s * 1.3); g.addColorStop(0, '#e8dcc4'); g.addColorStop(1, '#a8987c');
  ctx.fillStyle = g; roundRect(ctx, x - s, y - s * 0.2, s * 2, s * 1.5, 4); ctx.fill();
  ctx.fillStyle = '#3a2a1c'; ctx.beginPath(); ctx.arc(x, y + s * 0.4, s * 0.2, 0, TAU); ctx.fill();
  ctx.restore();
}
function fallbackDisc(ctx, style, o, P, r) {   // no art installed: a plain disc so the page never breaks
  ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU); ctx.fillStyle = o.open ? P.plate : '#4a4038'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
}
/** Mission icons (sword | shield | cart | paw | skull), colour-able copy of story.js missionIcon. */
export function missionIcon(ctx, kind, x, y, r, col = '#ffe08a', outline = null) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, r * 0.3); ctx.lineCap = 'round';
  if (outline) { ctx.shadowColor = outline; ctx.shadowBlur = 3; }
  if (kind === 'sword') { ctx.beginPath(); ctx.moveTo(-r * 0.8, r * 0.8); ctx.lineTo(r * 0.8, -r * 0.8); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.75, r * 0.15); ctx.lineTo(-r * 0.15, r * 0.75); ctx.stroke(); }
  else if (kind === 'shield') { ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.85, -r * 0.6); ctx.quadraticCurveTo(r * 0.8, r * 0.6, 0, r); ctx.quadraticCurveTo(-r * 0.8, r * 0.6, -r * 0.85, -r * 0.6); ctx.closePath(); ctx.fill(); }
  else if (kind === 'cart') { ctx.fillRect(-r * 0.9, -r * 0.6, r * 1.8, r * 0.9); ctx.beginPath(); ctx.arc(-r * 0.45, r * 0.55, r * 0.35, 0, TAU); ctx.arc(r * 0.45, r * 0.55, r * 0.35, 0, TAU); ctx.fill(); }
  else if (kind === 'paw') { ctx.beginPath(); ctx.ellipse(0, r * 0.35, r * 0.5, r * 0.4, 0, 0, TAU); ctx.fill(); for (const [dx, dy] of [[-0.6, -0.3], [-0.2, -0.75], [0.2, -0.75], [0.6, -0.3]]) { ctx.beginPath(); ctx.arc(dx * r, dy * r, r * 0.22, 0, TAU); ctx.fill(); } }
  else if (kind === 'skull') { ctx.beginPath(); ctx.arc(0, -r * 0.15, r * 0.75, 0, TAU); ctx.fill(); ctx.fillRect(-r * 0.4, r * 0.3, r * 0.8, r * 0.5); ctx.shadowBlur = 0; ctx.fillStyle = '#1a0d06'; ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.15, r * 0.2, 0, TAU); ctx.arc(r * 0.3, -r * 0.15, r * 0.2, 0, TAU); ctx.fill(); }
  ctx.restore();
}
