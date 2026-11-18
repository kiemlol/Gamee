// Shared drawing + voting helpers for the Run agent's screens (map, blessing, nightmare, rest).
// No gameplay rules here. Everything heavy (card faces, borders, blurred backdrops) is cached in offscreen canvases.
import { W, H } from '../core/engine.js';
import { getLang, tr, say as speak } from '../core/i18n.js';
import { createCanvas, isBrowser } from '../core/env.js';
import { assets } from '../core/assets.js';
import { text, wrapText, glow, diamond, roundRect, tornPath, starPath, drawCover, measure, shade, rgba, keyPrompt } from '../core/render.js';
import { partyColor, voteFrac } from '../core/ui.js';

const TAU = Math.PI * 2;
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const roman = (n) => ROMAN[n] || String(n);

// ------------------------------------------------------------------ blurred room backdrop
let backdrop = null;           // {canvas, time}
const blurCache = new Map();   // bg id -> blurred canvas
function blurChain(src, sw, sh) {
  const a = createCanvas(240, 135), out = createCanvas(480, 270);
  if (!a || !out) return null;
  a.getContext('2d').drawImage(src, 0, 0, sw, sh, 0, 0, 240, 135);
  const g = out.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.drawImage(a, 0, 0, 480, 270);
  return out;
}
/** Snapshot the current room (world only, no HUD), blurred. Called by afterRoom() before leaving the room. */
export function captureBackdrop(game) {
  try {
    const world = game && game.scene && game.scene.world;
    let src = null;
    if (world && world.render) {
      src = createCanvas(960, 540);
      const g = src && src.getContext('2d');
      if (!g) return;
      g.fillStyle = '#05030a'; g.fillRect(0, 0, 960, 540);
      g.save(); g.scale(0.5, 0.5); world.render(g); g.restore();
    }
    if (!src) return;
    const out = blurChain(src, 960, 540);
    if (out) backdrop = { canvas: out, time: game.time };
  } catch (e) { backdrop = null; }
}
/** Blurred full-screen background: fresh room snapshot if one exists (maxAge s), else a blurred painted bg. */
export function drawBackdrop(ctx, game, fallbackId, opts = {}) {
  const maxAge = opts.maxAge == null ? 30 : opts.maxAge;
  let img = backdrop && game && game.time - backdrop.time < maxAge && !opts.noSnapshot ? backdrop.canvas : null;
  if (!img && fallbackId) {
    if (!assets.ready(fallbackId)) assets.img(fallbackId);   // ART BY SCENE: on its way, never blur the clear stand-in
    img = blurCache.get(fallbackId + (assets.ready(fallbackId) ? '' : '?'));
    if (!img && assets.ready(fallbackId)) {
      const src = assets.img(fallbackId);
      try { img = blurChain(src, src.width, src.height); } catch (e) { img = null; }
      if (img) blurCache.set(fallbackId, img);
    }
  }
  ctx.fillStyle = '#0a0612'; ctx.fillRect(0, 0, W, H);
  if (img) {
    const z = opts.zoom || 1.06;
    ctx.drawImage(img, (W - W * z) / 2 + (opts.ox || 0), (H - H * z) / 2 + (opts.oy || 0), W * z, H * z);
  }
  if (opts.tint) { ctx.fillStyle = opts.tint; ctx.fillRect(0, 0, W, H); }
}

// ------------------------------------------------------------------ screen frame (black torn paper border)
let borderCanvas = null;
export function tornBorder(ctx) {
  if (!borderCanvas) {
    borderCanvas = createCanvas(W, H);
    const g = borderCanvas && borderCanvas.getContext('2d');
    if (g) {
      try {
        g.fillStyle = '#05030a'; g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'destination-out';
        tornPath(g, 26, 22, W - 52, H - 44, 77, 11, 34);
        g.fillStyle = '#000'; g.fill();
        g.globalCompositeOperation = 'source-over';
      } catch (e) { /* */ }
    }
  }
  if (borderCanvas) ctx.drawImage(borderCanvas, 0, 0);
}
/** Dark band at the bottom for the footer hints. */
let bandGrad = null;
export function bottomBand(ctx, h = 120) {
  if (!bandGrad) { bandGrad = ctx.createLinearGradient(0, H - h, 0, H); bandGrad.addColorStop(0, 'rgba(5,3,10,0)'); bandGrad.addColorStop(0.55, 'rgba(5,3,10,0.85)'); bandGrad.addColorStop(1, 'rgba(5,3,10,1)'); }
  ctx.fillStyle = bandGrad; ctx.fillRect(0, H - h, W, h);
}

// ------------------------------------------------------------------ titles
/** 4-point sparkle star (additive). */
export function sparkle(ctx, x, y, r, alpha = 1, color = '#fff6d0') {
  if (alpha <= 0.02) return;
  glow(ctx, x, y, r * 2.2, color, 0.5 * alpha);
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * alpha;
  starPath(ctx, x, y, r, 0.16, 4, 0);
  ctx.fillStyle = '#fffdf2'; ctx.fill();
  ctx.globalAlpha = a;
}
/** Big outlined gradient title (STORYBOOK BLESSING gold / ECLIPSE BARGAIN red). */
export function bigTitle(ctx, str, x, y, size, t, opts = {}) {
  const red = opts.red;
  const grad = red ? ['#ff6a4a', '#d8141e'] : ['#fff2a8', '#f0a028'];
  if (red) glow(ctx, x, y, size * 4.2, '#ff2030', 0.12 + 0.05 * Math.sin(t * 3));
  else glow(ctx, x, y, size * 4.2, '#ffcf60', 0.1);
  text(ctx, str, x, y + size * 0.09, { size, color: '#000', stroke: '#0a0406', sw: size * 0.2, alpha: 0.5 });
  text(ctx, str, x, y, { size, stroke: red ? '#2a0406' : '#3a1a06', sw: size * 0.15, gradient: grad });
  if (!red && opts.sparkles !== false) {
    const tw = measure(ctx, str, size, 'display');
    sparkle(ctx, x - tw / 2 - 26, y - size * 0.18, 16 + 4 * Math.sin(t * 5), 0.7 + 0.3 * Math.sin(t * 3));
    sparkle(ctx, x + tw / 2 + 8, y - size * 0.42, 26 + 6 * Math.sin(t * 4 + 1), 0.8 + 0.2 * Math.sin(t * 2.3 + 2));
    // underline
    const ly = y + size * 0.62, hw = tw * 0.62;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 24; i++) {
      const f = i / 23, a = Math.sin(f * Math.PI);
      ctx.fillStyle = rgba('#f2c060', 0.75 * a);
      ctx.fillRect(x - hw + f * hw * 2 - hw / 23, ly, hw * 2 / 23 + 1, 3);
    }
    ctx.restore();
  }
}

// ------------------------------------------------------------------ vector glyphs (fallback art / node icons)
function strokeFill(g, fill, stroke = '#120a10', lw = 6) {
  g.lineJoin = 'round'; g.lineCap = 'round';
  if (stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.stroke(); }
  if (fill) { g.fillStyle = fill; g.fill(); }
}
/** Draw a simple bold emblem centered at x,y with size s (radius-ish). */
export function drawGlyph(g, name, x, y, s, color = '#f2e6c8', accent = '#ffd23f') {
  g.save();
  g.translate(x, y);
  const k = s / 50;
  g.scale(k, k);
  const lw = 7;
  switch (name) {
    case 'sword': case 'battle': {
      for (const sgn of name === 'battle' ? [-1, 1] : [1]) {
        g.save(); g.rotate(sgn * Math.PI / 4 * (name === 'battle' ? 1 : 1));
        g.beginPath(); g.moveTo(-7, 18); g.lineTo(-7, -38); g.lineTo(0, -50); g.lineTo(7, -38); g.lineTo(7, 18); g.closePath(); strokeFill(g, '#e8eef6', '#120a10', lw);
        g.beginPath(); g.rect(-22, 16, 44, 9); strokeFill(g, accent, '#120a10', lw);
        g.beginPath(); g.rect(-5, 25, 10, 20); strokeFill(g, '#8a5a32', '#120a10', lw);
        g.restore();
      }
      break;
    }
    case 'skull': case 'elite': case 'boss': {
      if (name !== 'skull') { // horns / crown
        g.beginPath();
        if (name === 'boss') { g.moveTo(-34, -20); g.lineTo(-38, -52); g.lineTo(-18, -34); g.lineTo(0, -58); g.lineTo(18, -34); g.lineTo(38, -52); g.lineTo(34, -20); g.closePath(); strokeFill(g, accent, '#120a10', lw); }
        else { g.moveTo(-26, -24); g.quadraticCurveTo(-52, -40, -44, -62); g.quadraticCurveTo(-30, -40, -12, -34); g.moveTo(26, -24); g.quadraticCurveTo(52, -40, 44, -62); g.quadraticCurveTo(30, -40, 12, -34); strokeFill(g, '#e8dcc0', '#120a10', lw); }
      }
      g.beginPath(); g.arc(0, -4, 32, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(18, 30); g.lineTo(-18, 30); g.closePath(); strokeFill(g, color, '#120a10', lw);
      g.fillStyle = '#120a10';
      g.beginPath(); g.ellipse(-12, 0, 8, 10, 0, 0, TAU); g.ellipse(12, 0, 8, 10, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(0, 10); g.lineTo(-5, 19); g.lineTo(5, 19); g.closePath(); g.fill();
      g.fillRect(-10, 24, 3, 8); g.fillRect(-1.5, 24, 3, 8); g.fillRect(7, 24, 3, 8);
      break;
    }
    case 'star': case 'treasure_star':
      starPath(g, 0, 0, 44, 0.45, 5); strokeFill(g, accent, '#120a10', lw); break;
    case 'heart':
      g.beginPath(); g.moveTo(0, 36); g.bezierCurveTo(-56, -4, -30, -48, 0, -20); g.bezierCurveTo(30, -48, 56, -4, 0, 36); strokeFill(g, '#ff5a6a', '#120a10', lw);
      g.beginPath(); g.ellipse(-16, -14, 7, 5, -0.6, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fill(); break;
    case 'bolt':
      g.beginPath(); g.moveTo(10, -50); g.lineTo(-26, 6); g.lineTo(-2, 6); g.lineTo(-12, 50); g.lineTo(28, -10); g.lineTo(4, -10); g.closePath(); strokeFill(g, accent, '#120a10', lw); break;
    case 'flame': case 'rest': {
      if (name === 'rest') {
        g.beginPath(); g.rect(-38, 30, 76, 12); g.rotate(0.25); strokeFill(g, '#8a5a32', '#120a10', lw); g.rotate(-0.5); g.beginPath(); g.rect(-38, 30, 76, 12); strokeFill(g, '#7a4a28', '#120a10', lw); g.rotate(0.25);
      }
      g.beginPath(); g.moveTo(0, 40); g.bezierCurveTo(-40, 36, -36, -6, -10, -24); g.bezierCurveTo(-8, -6, 4, -2, 2, -50); g.bezierCurveTo(30, -26, 40, 10, 0, 40); strokeFill(g, '#ff7a2a', '#120a10', lw);
      g.beginPath(); g.moveTo(0, 34); g.bezierCurveTo(-18, 30, -16, 8, -2, -4); g.bezierCurveTo(4, 8, 18, 14, 0, 34); g.fillStyle = '#ffe07a'; g.fill();
      break;
    }
    case 'snow':
      g.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        g.save(); g.rotate(i * Math.PI / 3);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -44); g.moveTo(0, -26); g.lineTo(-12, -38); g.moveTo(0, -26); g.lineTo(12, -38);
        g.lineWidth = 13; g.strokeStyle = '#120a10'; g.stroke(); g.lineWidth = 6; g.strokeStyle = '#bfefff'; g.stroke();
        g.restore();
      }
      break;
    case 'orbs':
      for (let i = 0; i < 3; i++) { const a = i * TAU / 3 - Math.PI / 2; g.beginPath(); g.arc(Math.cos(a) * 28, Math.sin(a) * 28, 14, 0, TAU); strokeFill(g, '#fff4c0', '#120a10', lw); }
      g.beginPath(); g.arc(0, 0, 40, 0, TAU); g.lineWidth = 4; g.strokeStyle = rgba(accent, 0.8); g.stroke(); break;
    case 'sun':
      for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.beginPath(); g.moveTo(-8, -30); g.lineTo(0, -52); g.lineTo(8, -30); g.closePath(); strokeFill(g, accent, '#120a10', 5); g.restore(); }
      g.beginPath(); g.arc(0, 0, 28, 0, TAU); strokeFill(g, '#ffe68a', '#120a10', lw); break;
    case 'eye': case 'event':
      g.beginPath(); g.moveTo(-48, 0); g.quadraticCurveTo(0, -42, 48, 0); g.quadraticCurveTo(0, 42, -48, 0); strokeFill(g, name === 'event' ? '#f2d6e6' : color, '#120a10', lw);
      g.beginPath(); g.arc(0, 0, 17, 0, TAU); strokeFill(g, name === 'event' ? '#d0203a' : '#7a4ae0', '#120a10', 4);
      g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fillStyle = '#120a10'; g.fill(); break;
    case 'feather':
      g.rotate(0.6);
      g.beginPath(); g.moveTo(0, 50); g.bezierCurveTo(-34, 10, -22, -36, 0, -52); g.bezierCurveTo(22, -36, 34, 10, 0, 50); strokeFill(g, '#f4f0ff', '#120a10', lw);
      g.beginPath(); g.moveTo(0, 56); g.lineTo(0, -40); g.lineWidth = 4; g.strokeStyle = '#8a7ab0'; g.stroke(); break;
    case 'cross':
      g.beginPath(); g.rect(-11, -44, 22, 88); g.rect(-34, -22, 68, 22); strokeFill(g, '#fff0b8', '#120a10', lw); break;
    case 'shield':
      g.beginPath(); g.moveTo(0, -46); g.lineTo(38, -32); g.quadraticCurveTo(38, 22, 0, 48); g.quadraticCurveTo(-38, 22, -38, -32); g.closePath(); strokeFill(g, '#7aa8e8', '#120a10', lw);
      g.beginPath(); g.moveTo(0, -30); g.lineTo(22, -22); g.quadraticCurveTo(22, 12, 0, 30); g.closePath(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill(); break;
    case 'clock': case 'survive': {
      if (name === 'survive') { // hourglass
        g.beginPath(); g.moveTo(-28, -44); g.lineTo(28, -44); g.lineTo(4, 0); g.lineTo(28, 44); g.lineTo(-28, 44); g.lineTo(-4, 0); g.closePath(); strokeFill(g, '#d8f0ff', '#120a10', lw);
        g.beginPath(); g.moveTo(-14, 30); g.lineTo(14, 30); g.lineTo(18, 40); g.lineTo(-18, 40); g.closePath(); g.fillStyle = accent; g.fill();
        g.beginPath(); g.rect(-36, -50, 72, 10); g.rect(-36, 40, 72, 10); strokeFill(g, '#8a5a32', '#120a10', 5);
      } else {
        g.beginPath(); g.arc(0, 0, 42, 0, TAU); strokeFill(g, color, '#120a10', lw);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -28); g.moveTo(0, 0); g.lineTo(20, 10); g.lineWidth = 7; g.strokeStyle = '#120a10'; g.stroke();
      }
      break;
    }
    case 'arrows':
      for (const a of [-0.45, 0, 0.45]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(0, 46); g.lineTo(0, -30); g.lineWidth = 11; g.strokeStyle = '#120a10'; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#e8d8b0'; g.stroke(); g.beginPath(); g.moveTo(-11, -26); g.lineTo(0, -50); g.lineTo(11, -26); g.closePath(); strokeFill(g, '#e8eef6', '#120a10', 5); g.restore(); }
      break;
    case 'ghost':
      g.beginPath(); g.moveTo(-30, 40); g.lineTo(-30, -8); g.arc(0, -8, 30, Math.PI, 0); g.lineTo(30, 40); g.lineTo(18, 30); g.lineTo(6, 40); g.lineTo(-6, 30); g.lineTo(-18, 40); g.closePath(); strokeFill(g, '#9dffd8', '#120a10', lw);
      g.fillStyle = '#120a10'; g.beginPath(); g.ellipse(-10, -8, 5, 8, 0, 0, TAU); g.ellipse(10, -8, 5, 8, 0, 0, TAU); g.fill(); break;
    case 'swirl':
      g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i * 0.35, r = 4 + i * 1.05; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.lineWidth = 14; g.strokeStyle = '#120a10'; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#7ae8ff'; g.stroke(); break;
    case 'wing':
      g.beginPath(); g.moveTo(-36, 30); g.quadraticCurveTo(-30, -40, 40, -44); g.quadraticCurveTo(20, -26, 34, -20); g.quadraticCurveTo(10, -8, 26, 0); g.quadraticCurveTo(0, 10, 12, 20); g.quadraticCurveTo(-10, 26, -36, 30); strokeFill(g, '#f4f0ff', '#120a10', lw); break;
    case 'moon':
      g.beginPath(); g.arc(0, 0, 42, 0, TAU); strokeFill(g, '#2a1838', '#120a10', lw);
      g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.lineWidth = 5; g.strokeStyle = '#d0a0ff'; g.stroke(); break;
    case 'crack':
      g.beginPath(); g.moveTo(-40, -10); g.quadraticCurveTo(0, -30, 40, -10); g.lineTo(44, 6); g.quadraticCurveTo(0, -12, -44, 6); g.closePath(); strokeFill(g, '#f0e6d0', '#120a10', lw);
      g.beginPath(); g.moveTo(-4, -22); g.lineTo(4, -8); g.lineTo(-6, 4); g.lineTo(6, 26); g.lineWidth = 5; g.strokeStyle = '#d0203a'; g.stroke(); break;
    case 'hands': case 'altar':
      if (name === 'altar') {
        g.beginPath(); g.rect(-16, -6, 32, 46); strokeFill(g, '#c8c0d8', '#120a10', lw);
        g.beginPath(); g.rect(-26, 36, 52, 12); g.rect(-24, -14, 48, 10); strokeFill(g, '#9890a8', '#120a10', 5);
        g.beginPath(); g.arc(0, -32, 16, 0, TAU); strokeFill(g, '#ffe07a', '#120a10', 5);
      } else {
        g.beginPath(); g.moveTo(-4, 44); g.lineTo(-30, 10); g.quadraticCurveTo(-30, -30, -4, -44); g.closePath(); strokeFill(g, '#f0d0b0', '#120a10', lw);
        g.beginPath(); g.moveTo(4, 44); g.lineTo(30, 10); g.quadraticCurveTo(30, -30, 4, -44); g.closePath(); strokeFill(g, '#f0d0b0', '#120a10', lw);
      }
      break;
    case 'crown':
      g.beginPath(); g.moveTo(-40, 26); g.lineTo(-44, -26); g.lineTo(-20, -2); g.lineTo(0, -40); g.lineTo(20, -2); g.lineTo(44, -26); g.lineTo(40, 26); g.closePath(); strokeFill(g, accent, '#120a10', lw); break;
    case 'treasure':
      g.beginPath(); g.rect(-40, -6, 80, 44); strokeFill(g, '#9a5a2a', '#120a10', lw);
      g.beginPath(); g.moveTo(-40, -6); g.quadraticCurveTo(0, -46, 40, -6); g.closePath(); strokeFill(g, '#b8743a', '#120a10', lw);
      g.beginPath(); g.rect(-8, -8, 16, 18); strokeFill(g, accent, '#120a10', 4); break;
    case 'flag': {   // capture flag: pole + waving pennant on a stone base (V2 replaces the light altar)
      g.beginPath(); g.rect(-30, 34, 44, 12); strokeFill(g, '#9890a8', '#120a10', 5);
      g.beginPath(); g.rect(-13, -50, 8, 86); strokeFill(g, '#c8a070', '#120a10', 5);
      g.beginPath(); g.moveTo(-5, -46); g.quadraticCurveTo(18, -56, 42, -40); g.quadraticCurveTo(26, -28, 40, -12);
      g.quadraticCurveTo(18, -22, -5, -10); g.closePath(); strokeFill(g, accent === '#ffd23f' ? '#e8483a' : accent, '#120a10', lw);
      g.beginPath(); g.arc(-9, -54, 6, 0, TAU); strokeFill(g, '#ffd23f', '#120a10', 4);
      break;
    }
    case 'frog': {   // V3 Gloomfen Marsh: frog head with bulging eyes
      g.beginPath(); g.ellipse(0, 12, 44, 30, 0, 0, TAU); strokeFill(g, '#8fd860', '#120a10', lw);
      for (const sx of [-22, 22]) {
        g.beginPath(); g.arc(sx, -14, 15, 0, TAU); strokeFill(g, '#b8f080', '#120a10', lw);
        g.beginPath(); g.arc(sx, -14, 6, 0, TAU); g.fillStyle = '#120a10'; g.fill();
      }
      g.beginPath(); g.moveTo(-24, 18); g.quadraticCurveTo(0, 34, 24, 18); g.lineWidth = 5; g.strokeStyle = '#2a5010'; g.stroke();
      break;
    }
    case 'cloud': {  // V3 Skyreach Ruins: storm cloud + bolt
      const puffs = [[-24, 6, 19], [-2, -10, 25], [23, 2, 20], [0, 12, 22]];
      g.lineWidth = lw * 2; g.strokeStyle = '#120a10';
      for (const p of puffs) { g.beginPath(); g.arc(p[0], p[1], p[2], 0, TAU); g.stroke(); }
      g.fillStyle = '#f4f8ff';
      for (const p of puffs) { g.beginPath(); g.arc(p[0], p[1], p[2], 0, TAU); g.fill(); }
      g.beginPath(); g.moveTo(8, 24); g.lineTo(-8, 42); g.lineTo(3, 42); g.lineTo(-5, 56); g.lineTo(18, 34); g.lineTo(7, 34); g.closePath(); strokeFill(g, accent, '#120a10', 4);
      break;
    }
    case 'gem':      // V3 Glimmerdeep Caverns: cut crystal
      g.beginPath(); g.moveTo(0, -48); g.lineTo(32, -12); g.lineTo(0, 48); g.lineTo(-32, -12); g.closePath(); strokeFill(g, '#c89cff', '#120a10', lw);
      g.beginPath(); g.moveTo(0, -48); g.lineTo(11, -12); g.lineTo(0, 48); g.lineTo(-11, -12); g.closePath(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill();
      g.beginPath(); g.moveTo(-32, -12); g.lineTo(32, -12); g.lineWidth = 4; g.strokeStyle = '#120a10'; g.stroke();
      break;
    case 'leaf':
      g.beginPath(); g.moveTo(-34, 38); g.bezierCurveTo(-44, -10, -6, -44, 40, -44); g.bezierCurveTo(40, 4, 8, 40, -34, 38); strokeFill(g, '#8fd860', '#120a10', lw);
      g.beginPath(); g.moveTo(-30, 34); g.quadraticCurveTo(0, -4, 30, -36); g.lineWidth = 4; g.strokeStyle = '#3a6a28'; g.stroke(); break;
    default:
      starPath(g, 0, 0, 44, 0.45, 5); strokeFill(g, accent, '#120a10', lw);
  }
  g.restore();
}

/** Draw an icon image if the art exists, else the vector glyph fallback. */
export function iconOr(ctx, id, glyph, x, y, size, opts = {}) {
  if (id && assets.has(id)) {
    const img = assets.img(id);
    const k = size * 2 / Math.max(img.width, img.height);
    const a = ctx.globalAlpha;
    if (opts.alpha != null) ctx.globalAlpha = a * opts.alpha;
    ctx.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k);
    ctx.globalAlpha = a;
    return true;
  }
  const a = ctx.globalAlpha;
  if (opts.alpha != null) ctx.globalAlpha = a * opts.alpha;
  drawGlyph(ctx, glyph, x, y, size * 0.95, opts.color, opts.accent);
  ctx.globalAlpha = a;
  return false;
}

// ------------------------------------------------------------------ cards
export const CARD_W = 410, CARD_H = 606;
const CAT_FRAME = { Faith: 'ui/card_frame_faith', Reaction: 'ui/card_frame_reaction', 'Player Action': 'ui/card_frame_action' };
const CAT_LABEL = { Faith: '#ffd84a', Reaction: '#ff9a4a', 'Player Action': '#6fb4ff' };
const faceCache = new Map();
const artCache = new Map();
const fontsReady = () => !isBrowser || typeof document === 'undefined' || !document.fonts || document.fonts.status === 'loaded';

/** Procedural card art when cards/<id> is missing: rays + emblem in the category color. */
function fallbackArt(def, kind, w, h) {
  const key = def.id + '|' + kind + '|' + w + 'x' + h;
  let c = artCache.get(key);
  if (c) return c;
  c = createCanvas(w, h);
  const g = c && c.getContext('2d');
  if (!g) return null;
  try {
    const curse = kind === 'curse';
    const col = curse ? '#c8202e' : ({ 'Player Action': '#3f8fe8', Reaction: '#ff6a3a', Faith: '#f2c94c' })[def.category] || '#c8a060';
    g.fillStyle = curse ? '#2a0a0e' : '#26222a'; g.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.5;
    g.save(); g.translate(cx, cy);
    for (let i = 0; i < 22; i++) {
      g.rotate(TAU / 22);
      g.beginPath(); g.moveTo(-10, 0); g.lineTo(0, -Math.max(w, h) * (i % 2 ? 0.55 : 0.8)); g.lineTo(10, 0); g.closePath();
      g.fillStyle = rgba(i % 2 ? '#d8c8a8' : col, i % 2 ? 0.08 : 0.22); g.fill();
    }
    g.restore();
    const rg = g.createRadialGradient(cx, cy, 10, cx, cy, w * 0.55);
    rg.addColorStop(0, rgba(col, 0.55)); rg.addColorStop(1, rgba(col, 0));
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    g.beginPath(); g.arc(cx, cy, w * 0.3, 0, TAU); g.fillStyle = rgba('#000', 0.35); g.fill();
    g.lineWidth = 6; g.strokeStyle = rgba(curse ? '#ff7060' : '#f2e6c8', 0.5); g.stroke();
    drawGlyph(g, def.glyph || (curse ? 'skull' : 'star'), cx, cy, w * 0.24, curse ? '#f0d8d0' : '#f2e6c8', curse ? '#ff5040' : col);
    for (let i = 0; i < 6; i++) { // sparkles
      const a = i * 1.7, r = w * (0.36 + (i % 3) * 0.04);
      starPath(g, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, 7 + (i % 3) * 3, 0.2, 4, 0); g.fillStyle = curse ? '#ff9080' : '#fff6d8'; g.fill();
    }
  } catch (e) { /* */ }
  artCache.set(key, c);
  return c;
}

/**
 * Static card face (frame + art + texts), cached. def: blessing/curse def; kind 'blessing'|'curse'; level = stack shown.
 * Layout follows ui/card_frame_* (433x640): art window 8%..92% x 5.5%..63% y, ribbon ~64-78%, text box below.
 */
export function cardFace(def, kind, level, w = CARD_W, h = CARD_H) {
  // V7: blessing frames are coloured by category (Faith yellow / Reaction orange / Player Action blue)
  const catFrame = kind === 'curse' ? null : CAT_FRAME[def.category];
  const frameId = kind === 'curse' ? 'ui/card_frame_curse' : (catFrame && assets.has(catFrame) ? catFrame : 'ui/card_frame_blessing');
  const hasArt = assets.has(def.art), hasFrame = assets.has(frameId);
  const key = [def.id, kind, level, w, h, hasArt ? 1 : 0, hasFrame ? 1 : 0, fontsReady() ? 1 : 0, getLang()].join('|');
  let c = faceCache.get(key);
  if (c) return c;
  c = createCanvas(w, h);
  const g = c && c.getContext('2d');
  if (!g) return null;
  const curse = kind === 'curse';
  try {
    // frame
    if (hasFrame) g.drawImage(assets.img(frameId), 0, 0, w, h);
    else {
      g.lineJoin = 'round';
      tornPath(g, 4, 4, w - 8, h - 8, w + h, 6, 22); g.fillStyle = curse ? '#d93a3a' : '#e6d0a4'; g.fill(); g.lineWidth = 6; g.strokeStyle = '#140a0a'; g.stroke();
      tornPath(g, 26, 26, w - 52, h - 52, w + h + 2, 4, 22); g.fillStyle = curse ? '#3a0a0e' : '#1e1c1e'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#140a0a'; g.stroke();
      const ry = h * 0.64; tornPath(g, 10, ry, w - 20, h * 0.14, w + 9, 4, 30); g.fillStyle = curse ? '#c8282e' : '#ead2a4'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#140a0a'; g.stroke();
    }
    // art window
    const ax = Math.round(w * 0.085), ay = Math.round(h * 0.056), aw = Math.round(w * 0.83), ah = Math.round(h * 0.565);
    g.save();
    tornPath(g, ax, ay, aw, ah, w + 3, 3, 30); g.clip();
    const art = hasArt ? assets.img(def.art) : fallbackArt(def, kind, aw, ah);
    if (art) drawCover(g, art, ax, ay, aw, ah);
    const fade = g.createLinearGradient(0, ay + ah * 0.68, 0, ay + ah);
    fade.addColorStop(0, 'rgba(14,10,14,0)'); fade.addColorStop(1, curse ? 'rgba(40,6,10,0.92)' : 'rgba(14,10,14,0.92)');
    g.fillStyle = fade; g.fillRect(ax, ay + ah * 0.68, aw, ah * 0.32 + 2);
    g.restore();
    g.lineWidth = 4; g.strokeStyle = '#120a0c'; tornPath(g, ax, ay, aw, ah, w + 3, 3, 30); g.stroke();
    const cx = w / 2;
    // category label with ornaments
    if (!curse && def.category) {
      const cy = ay + ah - 22;
      const cat = tr(def.category);   // card content is translated (title / category / description)
      const tw = measure(g, cat, 24, 'body', 700);
      text(g, cat, cx, cy, { size: 24, font: 'body', weight: 700, color: CAT_LABEL[def.category] || '#f2c94c', sw: 4, stroke: '#140a0a' });
      g.strokeStyle = '#e6d4ab'; g.lineWidth = 2.5;
      for (const s of [-1, 1]) {
        const ox = cx + s * (tw / 2 + 14);
        g.beginPath(); g.moveTo(ox + s * 12, cy); g.lineTo(ox + s * 46, cy); g.stroke();
        diamond(g, ox + s * 6, cy, 6, null, '#e6d4ab', 2.5);
      }
    }
    if (def.rare && !curse) { // rarity pip
      diamond(g, w * 0.13, h * 0.915, 9, '#ffd23f', '#140a0a', 3);
      glow(g, w * 0.13, h * 0.915, 22, '#ffd23f', 0.6);
    }
    // title on the ribbon
    const title = tr(def.name) + (curse && level > 1 ? ' ' + roman(level) : '');
    const ry = h * 0.705;
    const ts = Math.min(36, (w - 70) / Math.max(7, title.length) * 1.85);
    text(g, title, cx, ry, { size: ts, font: 'body', weight: 800, color: curse ? '#fff0e6' : '#fffaf0', stroke: curse ? '#3a0608' : '#1a0f0a', sw: 6, maxWidth: w - 70 });
    // description
    wrapText(g, def.desc(level), cx, h * (curse ? 0.8 : 0.812), w - 84, 26, { size: 21, font: 'body', weight: 600, color: '#f4efe4', align: 'center', boldColor: curse ? '#ff9a8a' : '#ffd36b' });
    // level numeral
    if (!curse) text(g, roman(level), cx, h * 0.948, { size: 24, font: 'body', weight: 800, color: '#e6d4ab', stroke: '#140a0a', sw: 3 });
  } catch (e) { /* */ }
  if (faceCache.size > 60) faceCache.delete(faceCache.keys().next().value);
  faceCache.set(key, c);
  return c;
}

/** Card back (shown while flipping in). */
export function cardBack(kind, w = CARD_W, h = CARD_H) {
  const key = 'back|' + kind + '|' + w + '|' + h + '|' + (assets.has('ui/card_frame_' + kind) ? 1 : 0);
  let c = faceCache.get(key);
  if (c) return c;
  c = createCanvas(w, h);
  const g = c && c.getContext('2d');
  if (!g) return null;
  const curse = kind === 'curse';
  try {
    if (assets.has('ui/card_frame_' + kind)) g.drawImage(assets.img('ui/card_frame_' + kind), 0, 0, w, h);
    else { tornPath(g, 4, 4, w - 8, h - 8, w + h, 6, 22); g.fillStyle = curse ? '#d93a3a' : '#e6d0a4'; g.fill(); }
    tornPath(g, w * 0.08, h * 0.055, w * 0.84, h * 0.89, 5, 4, 26);
    g.fillStyle = curse ? '#30080c' : '#1a1620'; g.fill();
    g.lineWidth = 4; g.strokeStyle = '#120a0c'; g.stroke();
    const cx = w / 2, cy = h / 2;
    for (let i = 0; i < 3; i++) { diamond(g, cx, cy, 120 - i * 34, null, rgba(curse ? '#ff6050' : '#e6c27a', 0.35 + i * 0.2), 4); }
    drawGlyph(g, curse ? 'eye' : 'sun', cx, cy, 40, '#f2e6c8', curse ? '#ff5040' : '#f2c94c');
  } catch (e) { /* */ }
  faceCache.set(key, c);
  return c;
}

/**
 * Draw a card with flip/lift/glow. o: {def, kind, level, flip (0 back .. 1 face), lift, scale, alpha, glowCol, glowA,
 *  votes:[colorIdx...], voters (party size), slotsLit, t, dim}
 * (x,y) = top-left of the un-scaled card.
 */
export function drawCard(ctx, x, y, o) {
  const w = o.w || CARD_W, h = o.h || CARD_H;
  const flip = o.flip == null ? 1 : o.flip;
  const sx = Math.cos((1 - flip) * Math.PI);           // -1 (back) .. 1 (face)
  const s = o.scale || 1;
  const cx = x + w / 2, cy = y + h / 2 - (o.lift || 0);
  if (o.alpha != null && o.alpha <= 0.01) return;
  ctx.save();
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  if (o.glowA > 0) glow(ctx, cx, cy, Math.max(w, h) * 0.78 * s, o.glowCol || '#ffd27a', o.glowA);
  // drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(cx, y + h / 2 + (h / 2) * s + 18, w * 0.42 * Math.abs(sx) * s, 16 * Math.min(1, s), 0, 0, TAU); ctx.fill();   // shadow follows a scaled card (blessing coin deals small cards)
  ctx.translate(cx, cy);
  ctx.scale(Math.max(0.02, Math.abs(sx)) * s, s);
  const img = sx >= 0 ? cardFace(o.def, o.kind, o.level || 1, w, h) : cardBack(o.kind, w, h);
  if (img) ctx.drawImage(img, -w / 2, -h / 2, w, h);
  if (sx >= 0) {
    // vote slots (one per player color)
    const lit = o.votes || [];
    const nv = Math.max(4, o.voters || 0);   // V4.3: one slot per party member (MAX_PARTY)
    for (let i = 0; i < nv; i++) {
      const vx = -w / 2 + w * voteFrac(i, nv), vy = -h / 2 + h * 0.07;
      const on = lit.includes(i);
      diamond(ctx, vx, vy, nv > 4 ? 9 : 11, on ? partyColor(i) : '#100a10', '#05030a', 3);
      if (on) glow(ctx, vx, vy, 30, partyColor(i), 0.55);
    }
  }
  if (o.dim > 0) { ctx.fillStyle = 'rgba(4,2,8,' + o.dim + ')'; roundRect(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 18); ctx.fill(); }
  if (o.flash > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba(o.kind === 'curse' ? '#ff6050' : '#fff2c0', 0.55 * o.flash);
    roundRect(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 18); ctx.fill();
  }
  ctx.restore();
}

/** Rotating light rays behind a chosen card. */
export function raysBehind(ctx, x, y, r, t, color = '#ffe08a', alpha = 0.5) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y); ctx.rotate(t * 0.35);
  ctx.fillStyle = rgba(color, 0.16 * alpha);
  for (let i = 0; i < 14; i++) {
    ctx.rotate(TAU / 14);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-r * 0.12, -r); ctx.lineTo(r * 0.12, -r); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  glow(ctx, x, y, r * 0.7, color, 0.35 * alpha);
}

// ------------------------------------------------------------------ voting
/**
 * Party vote over n options (GDD §5): each human moves a cursor and confirms; CPU allies vote randomly after a short
 * delay; when everyone voted (or the timeout ran out) the most-voted option wins, ties go to a short roulette.
 * update(dt, input, {hover(dev) -> idx|-1}) returns the winning index once the reveal finished, else -1.
 */
export class PartyVote {
  constructor(game, n, players, opts = {}) {
    this.game = game; this.n = n; this.players = players || [];
    this.rng = opts.rng || null;
    this.timeout = opts.timeout || 0;
    this.botDelay = opts.botDelay || [0.7, 1.9];
    this.disabled = opts.disabled || [];   // option indices nobody may vote for (e.g. the campfire Re-flip card while full)
    this.reset(n);
    this.cursor = this.players.map((p, i) => (n > 0 ? (i % n) : 0));
    if (n === 3) this.cursor = this.players.map(() => 1);
  }
  rand() { return this.rng ? this.rng.next() : Math.random(); }
  /** i, or the nearest enabled option (no rng: lockstep-safe). */
  ok(i) { if (!this.disabled || !this.disabled.includes(i)) return i; for (let d = 1; d < this.n; d++) for (const j of [i + d, i - d]) if (j >= 0 && j < this.n && !this.disabled.includes(j)) return j; return i; }
  reset(n = this.n) {
    this.n = n; this.t = 0;
    this.votes = this.players.map(() => -1);
    this.winner = -1; this.phase = 'vote'; this.phaseT = 0;
    this.highlight = -1; this.tied = false; this.roll = null;
    this.botPlan = this.players.map((p) => (p.isBot ? { at: this.botDelay[0] + this.rand() * (this.botDelay[1] - this.botDelay[0]), target: this.ok(Math.floor(this.rand() * n)), stepT: 0 } : null));
    if (this.cursor) this.cursor = this.cursor.map((c) => this.ok(Math.min(c, n - 1)));
  }
  votersFor(k) { const out = []; this.votes.forEach((v, i) => { if (v === k) out.push(this.players[i].colorIdx != null ? this.players[i].colorIdx : i); }); return out; }
  get timeLeft() { return this.timeout > 0 ? Math.max(0, this.timeout - this.t) : Infinity; }
  humans() { return this.players.map((p, i) => (p.isBot ? -1 : i)).filter((i) => i >= 0); }
  update(dt, input, opts = {}) {
    this.t += dt; this.phaseT += dt;
    const sfx = (n, o) => this.game && this.game.audio && this.game.audio.sfx(n, o);
    if (this.phase === 'roulette') {
      const R = this.roll;
      R.t += dt;
      if (R.t >= R.next) {
        R.i++;
        if (R.i >= R.seq.length) { this.phase = 'reveal'; this.phaseT = 0; this.highlight = this.winner; sfx('ui_confirm'); }
        else { this.highlight = R.seq[R.i]; R.next += 0.045 + R.i * 0.011; sfx('ui_move', { pitch: 1 + R.i * 0.03 }); }
      }
      return -1;
    }
    if (this.phase === 'reveal') return this.phaseT >= 0.55 ? this.winner : -1;
    if (this.phase === 'done') return this.winner;
    // humans
    this.players.forEach((p, i) => {
      if (p.isBot) return;
      const m = input.menu(p.dev);
      const hv = opts.hover && p.dev === 'kb1' && input.mouse && input.mouse.moved ? opts.hover(p.dev) : -1;
      if (this.votes[i] >= 0) { if (m.back) { this.votes[i] = -1; sfx('ui_back'); } return; }
      if (hv >= 0 && hv !== this.cursor[i]) { this.cursor[i] = hv; sfx('ui_move'); }
      const step = (d) => { let c = this.cursor[i]; for (let k = 0; k < this.n; k++) { c = (c + d + this.n) % this.n; if (!this.disabled.includes(c)) break; } this.cursor[i] = c; sfx('ui_move'); };
      if (m.left || m.up) step(-1);
      if (m.right || m.down) step(1);
      const clickOk = m.click ? (opts.hover ? opts.hover(p.dev) >= 0 : true) : false;
      if ((m.confirm || clickOk) && this.t > 0.25) {
        if (m.click && opts.hover) this.cursor[i] = Math.max(0, opts.hover(p.dev));
        if (this.disabled.includes(this.cursor[i])) { sfx('ui_back'); this.cursor[i] = this.ok(this.cursor[i]); }
        else { this.votes[i] = this.cursor[i]; sfx('ui_card'); }
      }
    });
    // CPU allies: wander a little, then lock a random card
    this.players.forEach((p, i) => {
      const b = this.botPlan[i];
      if (!b || this.votes[i] >= 0) return;
      if (this.t < b.at * 0.45) return;
      b.stepT -= dt;
      if (b.stepT > 0) return;
      b.stepT = 0.2;
      if (this.cursor[i] !== b.target) { this.cursor[i] += this.cursor[i] < b.target ? 1 : -1; }
      else if (this.t >= b.at) { this.votes[i] = b.target; sfx('ui_card', { vol: 0.5, pitch: 1.1 }); }
    });
    const timedOut = this.timeout > 0 && this.t >= this.timeout;
    const all = this.votes.every((v) => v >= 0);
    if (all || timedOut) this.resolve();
    return -1;
  }
  resolve() {
    this.players.forEach((p, i) => { if (this.votes[i] < 0) this.votes[i] = this.ok(Math.floor(this.rand() * this.n)); });
    const counts = new Array(this.n).fill(0);
    for (const v of this.votes) if (v >= 0) counts[v]++;
    const best = Math.max(...counts);
    const tied = counts.map((c, i) => (c === best ? i : -1)).filter((i) => i >= 0);
    this.winner = tied[Math.floor(this.rand() * tied.length)];
    this.tied = tied.length > 1;
    if (this.tied) {
      const seq = [];
      const steps = 12 + tied.length;
      let k = Math.floor(this.rand() * tied.length);
      for (let s = 0; s < steps; s++) { seq.push(tied[k % tied.length]); k++; }
      while (seq[seq.length - 1] !== this.winner) seq.push(tied[k++ % tied.length]);
      this.roll = { seq, i: 0, t: 0, next: 0.05 };
      this.highlight = seq[0];
      this.phase = 'roulette'; this.phaseT = 0;
    } else { this.phase = 'reveal'; this.phaseT = 0; this.highlight = this.winner; this.game && this.game.audio && this.game.audio.sfx('ui_confirm'); }
  }
}

/** Animated badge x positions (smooth cursor movement between cards). */
export function easeBadges(state, targets, dt) {
  for (let i = 0; i < targets.length; i++) {
    if (state[i] == null) state[i] = targets[i];
    state[i] += (targets[i] - state[i]) * Math.min(1, dt * 14);
  }
  return state;
}

// ------------------------------------------------------------------ misc widgets
/** "[E] Reroll chance (o) 1 Left" hint (blessing screen). */
export function rerollHint(ctx, x, y, prompt, left, t) {
  const has = left > 0;
  const a = ctx.globalAlpha;
  if (!has) ctx.globalAlpha = a * 0.45;
  const label = 'Reroll chance', l2 = has ? left + ' Left' : 'None left';
  const w1 = measure(ctx, label, 34, 'body', 700), w2 = measure(ctx, l2, 34, 'body', 700);
  const kw = 46, total = kw + 14 + w1 + 22 + 30 + 12 + w2;
  let lx = x - total / 2;
  keyPrompt(ctx, prompt, lx + kw / 2, y, { size: 34 });
  lx += kw + 14;
  text(ctx, label, lx, y, { size: 34, font: 'body', weight: 700, color: '#f4eedc', stroke: '#0a0608', sw: 5, align: 'left' });
  lx += w1 + 22;
  ctx.beginPath(); ctx.arc(lx + 15, y, 14, 0, TAU); ctx.fillStyle = '#f4eedc'; ctx.fill();
  ctx.beginPath(); ctx.arc(lx + 15, y, 6 + (has ? Math.sin(t * 5) * 1.5 : 0), 0, TAU); ctx.fillStyle = '#1a1020'; ctx.fill();
  lx += 30 + 12;
  text(ctx, l2, lx, y, { size: 34, font: 'body', weight: 700, color: '#f4eedc', stroke: '#0a0608', sw: 5, align: 'left' });
  ctx.globalAlpha = a;
}

/** Animated red flame strip along the bottom of the screen (ECLIPSE BARGAIN). Drawn behind the cards. */
export function flameStrip(ctx, t, top = 880) {
  const layers = [
    { col: 'rgba(70,6,24,0.85)', amp: 1.0, sp: 1.4, ph: 0, base: top + 70, step: 96 },
    { col: 'rgba(150,18,48,0.8)', amp: 0.75, sp: 2.0, ph: 2.1, base: top + 120, step: 78 },
    { col: 'rgba(214,48,82,0.62)', amp: 0.45, sp: 2.7, ph: 4.4, base: top + 172, step: 64 },
  ];
  for (const L of layers) {
    ctx.beginPath(); ctx.moveTo(0, H);
    let px = -L.step, py = L.base;
    ctx.lineTo(px, py);
    for (let x = -L.step, i = 0; x <= W + L.step; x += L.step, i++) {
      const n = 0.5 + 0.5 * Math.sin(x * 0.009 + t * L.sp + L.ph) * Math.sin(x * 0.023 - t * L.sp * 1.4 + L.ph * 2);
      const hgt = (50 + 110 * n) * L.amp;
      const tipX = x + L.step * 0.5 + Math.sin(t * 3.2 + i * 1.7) * L.step * 0.18;
      const nx = x + L.step;
      ctx.quadraticCurveTo(x + L.step * 0.15, L.base - hgt * 0.55, tipX, L.base - hgt);
      ctx.quadraticCurveTo(nx - L.step * 0.15, L.base - hgt * 0.45, nx, L.base - 6);
      px = nx; py = L.base;
    }
    ctx.lineTo(W, H); ctx.closePath();
    ctx.fillStyle = L.col; ctx.fill();
  }
  glow(ctx, W / 2, H + 60, 1000, '#ff2040', 0.2);
}

/** Small feather icon (icons/feather, vector fallback). */
export function featherIcon(ctx, x, y, s) { iconOr(ctx, 'icons/feather', 'feather', x, y, s); }

/** Speech bubble (rest scene). */
export function speech(ctx, str, x, y, alpha = 1) {
  if (alpha <= 0.02 || !str) return;
  str = speak(String(str));   // character speech: Thai in Thai mode
  const size = 24;
  const tw = Math.min(380, measure(ctx, str, size, 'body', 700));
  const w = tw + 34, h = 46;
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * alpha;
  ctx.fillStyle = '#120a10';
  roundRect(ctx, x - w / 2 - 3, y - h - 3, w + 6, h + 6, 16); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x, y + 18); ctx.lineTo(x + 10, y); ctx.fill();
  ctx.fillStyle = '#fbf6ea';
  roundRect(ctx, x - w / 2, y - h, w, h, 14); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 8, y - 2); ctx.lineTo(x, y + 12); ctx.lineTo(x + 6, y - 2); ctx.fill();
  text(ctx, str, x, y - h / 2, { size, font: 'body', weight: 700, color: '#2a1a12', sw: 0, maxWidth: 380 });
  ctx.globalAlpha = a;
}

export { shade, rgba };
