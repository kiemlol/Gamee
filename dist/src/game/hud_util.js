// HUD helpers (HUD agent): offscreen-canvas cache, procedural icon fallbacks (used while icons/* art is missing),
// hero / boss head portraits cropped from sprite frame 0, skill discs, color mixing. Everything heavy is built once
// and cached; per-frame code only does drawImage + a few paths.
import { createCanvas } from '../core/env.js';
import { BOSS_EYE, BOSS_EYE_SPAN } from '../data/boss_eyes.js';
import { assets } from '../core/assets.js';
import { EYE_PX, EYE_REF } from '../data/eyes.js';
import { parseColor, shade } from '../core/render.js';

export const TAU = Math.PI * 2;
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v || 0);

// ------------------------------------------------------------------ canvas cache
const cache = new Map();
let cacheMade = 0;
/** Build (once) and return an offscreen canvas of w×h drawn by draw(g, w, h). Returns null if canvases are unavailable. */
export function cached(key, w, h, draw) {
  if (cache.has(key)) return cache.get(key);
  let c = null; cacheMade++;
  try {
    c = createCanvas(w, h);
    const g = c && c.getContext ? c.getContext('2d') : null;
    if (g) draw(g, w, h); else c = null;
  } catch (e) { c = null; }
  if (cache.size > 400) cache.delete(cache.keys().next().value);
  cache.set(key, c);
  return c;
}

/** Drop every cached canvas (a web font arrived late: labels drawn with the fallback font are drawn again). */
export function clearCached() { cache.clear(); }
export const cacheInfo = () => ({ size: cache.size, made: cacheMade });
// a lazy pack arrived (a general's / a foe family's art): canvases baked from its blank stand-ins are baked again
assets.onLazyLoaded.push(() => { cache.clear(); headXCache.clear(); });
if (typeof document !== 'undefined' && document.fonts && document.fonts.addEventListener) {
  try { document.fonts.addEventListener('loadingdone', () => cache.clear()); } catch (e) { /* old browser */ }
}

/** Linear mix of two colors -> 'rgb()' string (cached by quantized t). */
const mixCache = new Map();
export function mix(a, b, t) {
  const q = Math.round(clamp01(t) * 40);
  const key = a + '|' + b + '|' + q;
  let s = mixCache.get(key);
  if (!s) {
    const ca = parseColor(a), cb = parseColor(b), k = q / 40;
    s = `rgb(${Math.round(ca[0] + (cb[0] - ca[0]) * k)},${Math.round(ca[1] + (cb[1] - ca[1]) * k)},${Math.round(ca[2] + (cb[2] - ca[2]) * k)})`;
    if (mixCache.size > 2000) mixCache.clear();
    mixCache.set(key, s);
  }
  return s;
}
export const tone = shade;

// ------------------------------------------------------------------ procedural icons
// Each drawer paints a centered icon into a box of size s (origin at the center).
const OUT = '#140a12';
function featherShape(g, s, fill, rib) {
  g.save(); g.rotate(-0.75);
  g.beginPath();
  g.moveTo(0, -s * 0.46);
  g.bezierCurveTo(s * 0.24, -s * 0.3, s * 0.2, s * 0.12, 0, s * 0.3);
  g.bezierCurveTo(-s * 0.2, s * 0.12, -s * 0.22, -s * 0.3, 0, -s * 0.46);
  g.closePath();
  g.lineJoin = 'round'; g.lineWidth = s * 0.09; g.strokeStyle = OUT; g.stroke();
  g.fillStyle = fill; g.fill();
  // barb notches
  g.strokeStyle = OUT; g.lineWidth = s * 0.035;
  g.beginPath();
  g.moveTo(s * 0.17, -s * 0.12); g.lineTo(s * 0.05, -s * 0.06);
  g.moveTo(-s * 0.18, -s * 0.02); g.lineTo(-s * 0.05, 0.03 * s);
  g.stroke();
  g.strokeStyle = rib; g.lineWidth = s * 0.04;
  g.beginPath(); g.moveTo(0, -s * 0.36); g.quadraticCurveTo(s * 0.02, 0, 0, s * 0.48); g.stroke();
  g.restore();
}
function skullShape(g, s, fill, eyes) {
  g.lineJoin = 'round';
  g.beginPath();
  g.arc(0, -s * 0.06, s * 0.34, Math.PI * 0.85, Math.PI * 2.15);
  g.lineTo(s * 0.2, s * 0.3); g.lineTo(-s * 0.2, s * 0.3); g.closePath();
  g.lineWidth = s * 0.1; g.strokeStyle = OUT; g.stroke();
  g.fillStyle = fill; g.fill();
  g.fillStyle = eyes;
  g.beginPath(); g.ellipse(-s * 0.13, -s * 0.02, s * 0.09, s * 0.1, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(s * 0.13, -s * 0.02, s * 0.09, s * 0.1, 0, 0, TAU); g.fill();
  g.beginPath(); g.moveTo(0, s * 0.09); g.lineTo(-s * 0.04, s * 0.16); g.lineTo(s * 0.04, s * 0.16); g.closePath(); g.fill();
  g.lineWidth = s * 0.035; g.strokeStyle = eyes;
  g.beginPath(); g.moveTo(-s * 0.07, s * 0.22); g.lineTo(-s * 0.07, s * 0.3); g.moveTo(s * 0.07, s * 0.22); g.lineTo(s * 0.07, s * 0.3); g.stroke();
}
const DRAWERS = {
  feather(g, s) { featherShape(g, s, '#4fe0a0', '#1b6b4a'); },
  wing(g, s) {
    g.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      g.save(); g.translate(-s * 0.12 + i * s * 0.1, s * 0.12 - i * s * 0.02); g.rotate(-0.95 + i * 0.32);
      g.beginPath(); g.ellipse(0, -s * 0.16, s * 0.085, s * 0.25, 0, 0, TAU);
      g.lineWidth = s * 0.085; g.strokeStyle = OUT; g.stroke(); g.fillStyle = i === 2 ? '#ffffff' : '#e9ecf4'; g.fill();
      g.restore();
    }
    g.beginPath(); g.moveTo(-s * 0.32, s * 0.36); g.quadraticCurveTo(-s * 0.08, s * 0.2, s * 0.06, -s * 0.06);
    g.lineCap = 'round'; g.lineWidth = s * 0.11; g.strokeStyle = OUT; g.stroke();
    g.lineWidth = s * 0.05; g.strokeStyle = '#ffffff'; g.stroke();
  },
  quest_shield(g, s) {
    const path = () => {
      g.beginPath();
      g.moveTo(-s * 0.32, -s * 0.38); g.lineTo(s * 0.32, -s * 0.38);
      g.lineTo(s * 0.32, s * 0.02); g.quadraticCurveTo(s * 0.3, s * 0.3, 0, s * 0.45);
      g.quadraticCurveTo(-s * 0.3, s * 0.3, -s * 0.32, s * 0.02); g.closePath();
    };
    path(); g.lineJoin = 'round'; g.lineWidth = s * 0.1; g.strokeStyle = '#3a2408'; g.stroke();
    const grd = g.createLinearGradient(0, -s * 0.4, 0, s * 0.45);
    grd.addColorStop(0, '#ffe38a'); grd.addColorStop(0.5, '#f5b73a'); grd.addColorStop(1, '#c47d16');
    g.fillStyle = grd; g.fill();
    g.save(); path(); g.clip();
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(-s * 0.32, -s * 0.38, s * 0.32, s * 0.9);
    g.fillStyle = 'rgba(120,60,0,0.25)'; g.fillRect(0, -s * 0.38, s * 0.32, s * 0.9);
    g.restore();
    g.beginPath(); g.moveTo(0, -s * 0.34); g.lineTo(0, s * 0.38); g.lineWidth = s * 0.04; g.strokeStyle = 'rgba(80,40,0,0.45)'; g.stroke();
  },
  skull(g, s) { skullShape(g, s, '#f4eee2', OUT); },
  skull_pink(g, s) { skullShape(g, s, '#ff5ad8', '#3a0830'); },
  skull_red(g, s) { skullShape(g, s, '#ff4040', '#3a0808'); },
  journal(g, s) {
    g.save(); g.rotate(-0.16);
    g.lineJoin = 'round';
    g.beginPath(); g.rect(-s * 0.3, -s * 0.24, s * 0.5, s * 0.5);
    g.lineWidth = s * 0.08; g.strokeStyle = OUT; g.stroke(); g.fillStyle = '#f2ead6'; g.fill();
    g.strokeStyle = 'rgba(60,40,30,0.55)'; g.lineWidth = s * 0.03;
    g.beginPath();
    for (let i = 0; i < 3; i++) { g.moveTo(-s * 0.22, -s * 0.1 + i * s * 0.11); g.lineTo(s * 0.1, -s * 0.1 + i * s * 0.11); }
    g.stroke();
    g.restore();
    g.save(); g.translate(s * 0.14, -s * 0.12); g.scale(0.62, 0.62); featherShape(g, s, '#f6f2ea', '#8a7a6a'); g.restore();
  },
  altar(g, s) {
    g.lineJoin = 'round';
    const body = () => {
      g.beginPath();
      g.arc(0, -s * 0.3, s * 0.13, 0, TAU);
      g.moveTo(-s * 0.13, -s * 0.12); g.lineTo(s * 0.13, -s * 0.12); g.lineTo(s * 0.09, s * 0.32); g.lineTo(s * 0.18, s * 0.32);
      g.lineTo(s * 0.18, s * 0.44); g.lineTo(-s * 0.18, s * 0.44); g.lineTo(-s * 0.18, s * 0.32); g.lineTo(-s * 0.09, s * 0.32); g.closePath();
    };
    body(); g.lineWidth = s * 0.1; g.strokeStyle = OUT; g.stroke(); g.fillStyle = '#ffd84a'; g.fill();
    g.fillStyle = 'rgba(160,100,0,0.45)'; g.fillRect(-s * 0.13, s * 0.02, s * 0.26, s * 0.06); g.fillRect(-s * 0.11, s * 0.16, s * 0.22, s * 0.05);
  },
  sun(g, s) {
    g.fillStyle = OUT; g.beginPath(); g.arc(0, 0, s * 0.44, 0, TAU); g.fill();
    g.fillStyle = '#ffcf3a';
    g.beginPath();
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = i % 2 ? s * 0.26 : s * 0.4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill();
    g.fillStyle = '#fff3a8'; g.beginPath(); g.arc(-s * 0.04, -s * 0.04, s * 0.15, 0, TAU); g.fill();
  },
  sanity_eye(g, s) {
    g.fillStyle = OUT; g.beginPath(); g.arc(0, 0, s * 0.44, 0, TAU); g.fill();
    g.fillStyle = '#b25bff'; g.beginPath(); g.arc(0, 0, s * 0.36, 0, TAU); g.fill();
    g.fillStyle = '#f6e8ff'; g.beginPath(); g.ellipse(0, 0, s * 0.27, s * 0.15, 0, 0, TAU); g.fill();
    g.fillStyle = '#3a0a5a'; g.beginPath(); g.arc(0, 0, s * 0.1, 0, TAU); g.fill();
  },
  sparkle(g, s) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 - Math.PI / 2, r = i % 2 ? s * 0.1 : s * 0.48; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill();
  },
  chevrons(g, s) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, c] of [[s * 0.2, OUT], [s * 0.1, '#ffffff']]) {
      g.lineWidth = w; g.strokeStyle = c; g.beginPath();
      g.moveTo(-s * 0.22, s * 0.02); g.lineTo(0, -s * 0.18); g.lineTo(s * 0.22, s * 0.02);
      g.moveTo(-s * 0.22, s * 0.24); g.lineTo(0, s * 0.04); g.lineTo(s * 0.22, s * 0.24);
      g.stroke();
    }
  },
  hourglass(g, s) {
    g.lineJoin = 'round';
    const glass = () => {
      g.beginPath();
      g.moveTo(-s * 0.24, -s * 0.34); g.lineTo(s * 0.24, -s * 0.34); g.lineTo(s * 0.04, 0); g.lineTo(s * 0.24, s * 0.34);
      g.lineTo(-s * 0.24, s * 0.34); g.lineTo(-s * 0.04, 0); g.closePath();
    };
    glass(); g.lineWidth = s * 0.09; g.strokeStyle = OUT; g.stroke(); g.fillStyle = '#d8f0ff'; g.fill();
    g.fillStyle = '#ffc94a';
    g.beginPath(); g.moveTo(-s * 0.15, -s * 0.22); g.lineTo(s * 0.15, -s * 0.22); g.lineTo(0, -s * 0.02); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0, s * 0.12); g.lineTo(s * 0.2, s * 0.3); g.lineTo(-s * 0.2, s * 0.3); g.closePath(); g.fill();
    g.fillStyle = '#8a5a2a'; g.strokeStyle = OUT; g.lineWidth = s * 0.06;
    for (const y of [-s * 0.42, s * 0.36]) { g.beginPath(); g.rect(-s * 0.32, y, s * 0.64, s * 0.08); g.stroke(); g.fill(); }
  },
  sword(g, s) {
    g.save(); g.rotate(Math.PI / 4); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, -s * 0.42); g.lineTo(s * 0.08, -s * 0.3); g.lineTo(s * 0.08, s * 0.12); g.lineTo(-s * 0.08, s * 0.12); g.lineTo(-s * 0.08, -s * 0.3); g.closePath();
    g.lineWidth = s * 0.09; g.strokeStyle = OUT; g.stroke(); g.fillStyle = '#ffffff'; g.fill();
    g.fillStyle = OUT; g.fillRect(-s * 0.22, s * 0.1, s * 0.44, s * 0.1); g.fillRect(-s * 0.05, s * 0.18, s * 0.1, s * 0.22);
    g.restore();
  },
  // ---- V2 day/night + flag icons (procedural stand-ins until icons/time_* etc. land)
  time_day(g, s) { sunShape(g, s, 0, ['#fffbe0', '#ffe45a', '#ffb21c'], '#ffb52e'); },
  time_dusk(g, s) {
    g.save(); g.beginPath(); g.rect(-s * 0.5, -s * 0.5, s, s * 0.6); g.clip();
    sunShape(g, s, s * 0.1, ['#fff2c0', '#ffa24a', '#ff6a3a'], '#ff7a3a');
    g.restore();
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [y, w, c] of [[0.13, 0.8, '#ffb070'], [0.25, 0.56, '#ff8a5a'], [0.36, 0.32, '#e0607a']]) {
      g.beginPath(); g.moveTo(-s * w / 2, s * y); g.lineTo(s * w / 2, s * y);
      g.lineWidth = s * 0.1; g.strokeStyle = OUT; g.stroke(); g.lineWidth = s * 0.045; g.strokeStyle = c; g.stroke();
    }
    g.lineCap = 'butt';
  },
  time_night(g, s) {
    g.save(); g.rotate(-0.5);
    crescentPath(g, s * 0.36, s * 0.32);
    g.lineJoin = 'round'; g.lineWidth = s * 0.08; g.strokeStyle = OUT; g.stroke();
    const grd = g.createLinearGradient(-s * 0.36, 0, s * 0.1, 0);
    grd.addColorStop(0, '#fff8d0'); grd.addColorStop(1, '#ffd25a');
    g.fillStyle = grd; g.fill();
    g.restore();
    starShape(g, s * 0.26, -s * 0.26, s * 0.13, '#fff6c8');
    starShape(g, s * 0.34, s * 0.08, s * 0.08, '#fff6c8');
  },
  time_bloodmoon(g, s) {
    g.beginPath(); g.arc(0, 0, s * 0.37, 0, TAU);
    g.lineWidth = s * 0.08; g.strokeStyle = OUT; g.stroke();
    const grd = g.createRadialGradient(-s * 0.1, -s * 0.12, s * 0.03, 0, 0, s * 0.37);
    grd.addColorStop(0, '#ff9a86'); grd.addColorStop(0.5, '#e02a36'); grd.addColorStop(1, '#7a0814');
    g.fillStyle = grd; g.fill();
    g.fillStyle = 'rgba(90,0,12,0.45)';
    for (const [x, y, r] of [[-0.12, -0.08, 0.08], [0.12, 0.1, 0.06], [0.05, -0.2, 0.045], [-0.15, 0.17, 0.05]]) { g.beginPath(); g.arc(x * s, y * s, r * s, 0, TAU); g.fill(); }
    g.fillStyle = '#c4182c'; g.strokeStyle = OUT; g.lineWidth = s * 0.04;
    for (const x of [-0.08, 0.1]) { g.beginPath(); g.moveTo(x * s - s * 0.035, s * 0.33); g.quadraticCurveTo(x * s, s * 0.48, x * s + s * 0.035, s * 0.33); g.closePath(); g.stroke(); g.fill(); }
  },
  time_eclipse(g, s) {
    g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24, r = i % 2 ? s * 0.33 : s * 0.47; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.lineWidth = s * 0.06; g.strokeStyle = OUT; g.stroke(); g.fillStyle = '#b07aff'; g.fill();
    g.beginPath(); g.arc(0, 0, s * 0.3, 0, TAU); g.fillStyle = '#efe0ff'; g.fill();
    g.beginPath(); g.arc(s * 0.03, -s * 0.02, s * 0.27, 0, TAU); g.fillStyle = '#140a24'; g.fill();
  },
  node_flag(g, s) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.ellipse(-s * 0.16, s * 0.4, s * 0.2, s * 0.07, 0, 0, TAU); g.fillStyle = OUT; g.fill();
    g.beginPath(); g.moveTo(-s * 0.2, s * 0.4); g.lineTo(-s * 0.2, -s * 0.42);
    g.lineWidth = s * 0.12; g.strokeStyle = OUT; g.stroke(); g.lineWidth = s * 0.05; g.strokeStyle = '#d9c7a0'; g.stroke();
    g.beginPath();
    g.moveTo(-s * 0.18, -s * 0.38);
    g.quadraticCurveTo(s * 0.08, -s * 0.46, s * 0.4, -s * 0.3);
    g.lineTo(s * 0.18, -s * 0.15); g.lineTo(s * 0.38, 0.02 * s);
    g.quadraticCurveTo(s * 0.08, -s * 0.08, -s * 0.18, s * 0.02);
    g.closePath(); g.lineWidth = s * 0.08; g.strokeStyle = OUT; g.stroke(); g.fillStyle = '#ffd23f'; g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(-s * 0.16, -s * 0.33); g.quadraticCurveTo(s * 0.08, -s * 0.4, s * 0.3, -s * 0.29); g.lineTo(s * 0.26, -s * 0.25); g.quadraticCurveTo(s * 0.06, -s * 0.33, -s * 0.16, -s * 0.26); g.closePath(); g.fill();
    g.beginPath(); g.arc(-s * 0.2, -s * 0.44, s * 0.06, 0, TAU); g.fillStyle = '#ffe9a0'; g.fill(); g.lineWidth = s * 0.03; g.strokeStyle = OUT; g.stroke();
    g.lineCap = 'butt';
  },
  exp_star(g, s) {
    starShape(g, 0, 0, s * 0.44, '#ffd23f', 5, 0.48);
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.arc(-s * 0.08, -s * 0.08, s * 0.08, 0, TAU); g.fill();
  },
  // V4 two-strike rule: life pips (real art icons/life_heart, icons/life_skull is used when present)
  life_heart(g, s) { heartShape(g, s, '#ff4a6a', '#ffb0c0'); },
  heart(g, s) { heartShape(g, s, '#ff6a8a', '#ffc8d4'); },
  life_skull(g, s) {
    g.beginPath(); g.arc(0, 0, s * 0.44, 0, TAU); g.fillStyle = '#3a3442'; g.fill();
    g.lineWidth = s * 0.07; g.strokeStyle = OUT; g.stroke();
    g.save(); g.scale(0.92, 0.92); skullShape(g, s, '#d8d2dc', '#2a2232'); g.restore();
  },
  // V4 controls: mouse glyph with the right / left button lit (prompts for kb1 Skill = RMB)
  mouse_rmb(g, s) { mouseShape(g, s, 1); },
  mouse_lmb(g, s) { mouseShape(g, s, -1); },
};
function heartShape(g, s, fill, shine) {
  g.save(); g.translate(0, s * 0.04);
  g.beginPath();
  g.moveTo(0, s * 0.36);
  g.bezierCurveTo(-s * 0.48, s * 0.04, -s * 0.44, -s * 0.38, -s * 0.2, -s * 0.36);
  g.bezierCurveTo(-s * 0.08, -s * 0.35, -s * 0.02, -s * 0.26, 0, -s * 0.18);
  g.bezierCurveTo(s * 0.02, -s * 0.26, s * 0.08, -s * 0.35, s * 0.2, -s * 0.36);
  g.bezierCurveTo(s * 0.44, -s * 0.38, s * 0.48, s * 0.04, 0, s * 0.36);
  g.closePath();
  g.lineJoin = 'round'; g.lineWidth = s * 0.1; g.strokeStyle = OUT; g.stroke();
  g.fillStyle = fill; g.fill();
  g.fillStyle = shine;
  g.beginPath(); g.ellipse(-s * 0.17, -s * 0.17, s * 0.08, s * 0.05, -0.7, 0, TAU); g.fill();
  g.restore();
}
/** Computer mouse (body + two buttons + wheel); side 1 = right button lit, -1 = left. */
export function mouseShape(g, s, side = 1, lit = '#5ff0ff') {
  const w = s * 0.62, h = s * 0.86, x = -w / 2, y = -h / 2, r = w / 2;
  g.save();
  g.lineJoin = 'round';
  const body = () => {
    g.beginPath();
    g.moveTo(x, y + r); g.arc(0, y + r, r, Math.PI, 0); g.lineTo(x + w, y + h - r * 0.9);
    g.arc(0, y + h - r * 0.9, r, 0, Math.PI); g.closePath();
  };
  body(); g.lineWidth = s * 0.11; g.strokeStyle = OUT; g.stroke();
  g.fillStyle = '#ece6d6'; g.fill();
  // lit button (top-left or top-right quarter)
  g.save(); body(); g.clip();
  g.fillStyle = lit; g.fillRect(side > 0 ? 0 : x, y, w / 2, h * 0.44);
  g.restore();
  g.lineWidth = s * 0.05; g.strokeStyle = OUT;
  g.beginPath(); g.moveTo(0, y); g.lineTo(0, y + h * 0.44); g.moveTo(x, y + h * 0.44); g.lineTo(x + w, y + h * 0.44); g.stroke();
  g.fillStyle = OUT; g.beginPath(); g.ellipse(0, y + h * 0.24, s * 0.035, s * 0.08, 0, 0, TAU); g.fill();
  g.restore();
}
function sunShape(g, s, cy, discStops, rayCol) {
  g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i < 24; i++) { const a = i * TAU / 24 - Math.PI / 2, r = i % 2 ? s * 0.31 : s * 0.47; g.lineTo(Math.cos(a) * r, cy + Math.sin(a) * r); }
  g.closePath(); g.lineWidth = s * 0.07; g.strokeStyle = OUT; g.stroke(); g.fillStyle = rayCol; g.fill();
  g.beginPath(); g.arc(0, cy, s * 0.27, 0, TAU); g.lineWidth = s * 0.06; g.strokeStyle = OUT; g.stroke();
  const grd = g.createRadialGradient(-s * 0.08, cy - s * 0.08, s * 0.02, 0, cy, s * 0.27);
  grd.addColorStop(0, discStops[0]); grd.addColorStop(0.5, discStops[1]); grd.addColorStop(1, discStops[2]);
  g.fillStyle = grd; g.fill();
}
function crescentPath(g, r, d) {
  // circle (0,0,r) minus circle (d,0,r)
  const h = Math.sqrt(Math.max(0, r * r - (d * d) / 4)), th = Math.atan2(h, d / 2);
  g.beginPath(); g.arc(0, 0, r, -th, th, true); g.arc(d, 0, r, Math.PI - th, Math.PI + th, false); g.closePath();
}
function starShape(g, x, y, r, fill, points = 4, inner = 0.3) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = (i * Math.PI) / points - Math.PI / 2, rr = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.lineJoin = 'round'; g.lineWidth = Math.max(2, r * 0.22); g.strokeStyle = OUT; g.stroke(); g.fillStyle = fill; g.fill();
}

/** Draw a square icon centered at (x,y): icons/<name> art when present, else a cached procedural version. */
export function drawIcon(ctx, name, x, y, size, alpha = 1) {
  if (alpha <= 0 || size <= 0) return;
  const id = 'icons/' + name;
  let img = null;
  if (assets.has(id)) img = assets.img(id);
  else {
    const draw = DRAWERS[name] || DRAWERS.sparkle;
    img = cached('icon|' + name, 96, 96, (g) => { g.translate(48, 48); draw(g, 96); });
  }
  if (!img || !img.width) return;
  const k = size / Math.max(img.width, img.height);
  const w = img.width * k, h = img.height * k;
  const a = ctx.globalAlpha;
  if (alpha < 1) ctx.globalAlpha = a * alpha;
  ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = a;
}

// ------------------------------------------------------------------ portraits
const headXCache = new Map();
/** X (image px) of the head's center: median center of the widest opaque run per row in the upper body. */
function headCenterX(id, img, b) {
  if (headXCache.has(id)) return headXCache.get(id);
  let hx = b.footX != null ? b.footX : b.x + b.w / 2;
  try {
    const sw = 64, k = sw / Math.max(1, b.w), sh = Math.max(6, Math.round(b.h * 0.5 * k));
    const c = createCanvas(sw, sh);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, b.x, b.y, b.w, b.h * 0.5, 0, 0, sw, sh);
    const d = g.getImageData(0, 0, sw, sh).data;
    const centers = [];
    for (let y = Math.floor(sh * 0.3); y < sh; y++) {
      let best = 0, bestC = -1, run = 0;
      for (let x = 0; x <= sw; x++) {
        const op = x < sw && d[(y * sw + x) * 4 + 3] > 60;
        if (op) run++;
        else { if (run > best) { best = run; bestC = x - run / 2; } run = 0; }
      }
      if (best > 3) centers.push(bestC);
    }
    if (centers.length) { centers.sort((p, q) => p - q); hx = b.x + centers[centers.length >> 1] / k; }
  } catch (e) { /* keep foot x */ }
  headXCache.set(id, hx);
  return hx;
}

function greyCopy(src) {
  const c = createCanvas(src.width, src.height);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(src, 0, 0);
  try {
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15) * 0.7 + 30;
      d[i] = v; d[i + 1] = v; d[i + 2] = v * 1.06;
    }
    g.putImageData(im, 0, 0);
  } catch (e) {
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(90,90,100,0.75)'; g.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

const PORTRAIT = 112;
/**
 * Head-and-shoulders portrait cropped from a sprite (heroes/bram_0, bosses/bone_duke_0), dark outlined, faded at
 * the bottom. Returns a cached canvas (PORTRAIT px square) or null while the sprite is missing.
 * opts {grey, crop (fraction of body height), fade}
 */
export function portrait(spriteId, opts = {}) {
  if (!spriteId || !assets.has(spriteId)) return null;
  const crop = opts.crop || 0.52, fade = opts.fade !== false;
  const key = 'portrait|' + spriteId + '|' + crop + '|' + fade;
  const base = cached(key, PORTRAIT, PORTRAIT, (g, P) => {
    const img = assets.img(spriteId);
    const b = assets.bounds(spriteId) || { x: 0, y: 0, w: img.width, h: img.height };
    const S = Math.max(8, b.h * crop), hx = headCenterX(spriteId, img, b);
    const pad = 6, k = (P - pad * 2) / S;
    const inner = createCanvas(P, P), gi = inner.getContext('2d');
    // EYE-LOCK rule (tools/eyes.py EYE_PX): hero portraits put the eyes at the centre, zoom from eye -> feet
    const ep = spriteId.startsWith('heroes/') && EYE_PX[assets.skinned(spriteId).replace(/_\d+$/, '')];
    if (ep) {
      const ke = (P - pad * 2) * 1.9 * EYE_REF / Math.max(1, ep[2] - ep[1]);   // ~ Milo's old head-and-shoulders zoom
      gi.setTransform(ke, 0, 0, ke, P / 2 - ep[0] * ke, P * 0.5 - ep[1] * ke);
    } else if (BOSS_EYE[spriteId.replace(/_\d+$/, '')]) {   // boss portraits: the eye at the centre too (data/boss_eyes.js)
      const [ex, ey] = BOSS_EYE[spriteId.replace(/_\d+$/, '')], kb = (P - pad * 2) / BOSS_EYE_SPAN;
      gi.setTransform(kb, 0, 0, kb, P / 2 - ex * kb, P / 2 - ey * kb);
    } else gi.setTransform(k, 0, 0, k, pad - (hx - S / 2) * k, pad - (b.y - S * 0.03) * k);
    gi.drawImage(img, 0, 0);
    gi.setTransform(1, 0, 0, 1, 0, 0);
    if (fade) {
      gi.globalCompositeOperation = 'destination-out';
      const grd = gi.createLinearGradient(0, P * 0.6, 0, P - pad);
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,1)');
      gi.fillStyle = grd; gi.fillRect(0, 0, P, P);
      gi.globalCompositeOperation = 'source-over';
    }
    const sil = createCanvas(P, P), gs = sil.getContext('2d');
    gs.drawImage(inner, 0, 0); gs.globalCompositeOperation = 'source-in'; gs.fillStyle = OUT; gs.fillRect(0, 0, P, P);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.drawImage(sil, Math.cos(a) * 3, Math.sin(a) * 3); }
    g.drawImage(inner, 0, 0);
  });
  if (!base || !opts.grey) return base;
  const gk = key + '|grey';
  if (cache.has(gk)) return cache.get(gk);
  let gc = null;
  try { gc = greyCopy(base); } catch (e) { gc = base; }
  cache.set(gk, gc);
  return gc;
}

/** Hero sprite base id ('heroes/bram') for a player. */
export function heroSprite(p) {
  const h = p && p.hero;
  return (h && h.sprite) || 'heroes/' + ((h && h.id) || 'bram');
}

/**
 * Round skill icon (radius r) for a hero: icons/<hero>_skill clipped to a circle, or (while the art is missing)
 * a tinted disc with the hero's portrait. Cached per hero/size/art availability.
 */
export function skillDisc(heroId, spriteBase, color, r) {
  const id = `icons/${heroId}_skill`;
  const has = assets.has(id), hasSpr = assets.has(spriteBase + '_0');
  const D = Math.ceil(r * 2);
  return cached(`disc|${heroId}|${r}|${has ? 1 : 0}${hasSpr ? 1 : 0}|${color}`, D, D, (g) => {
    g.beginPath(); g.arc(r, r, r, 0, TAU); g.clip();
    if (has) {
      const img = assets.img(id);
      const k = (r * 2) / Math.min(img.width, img.height);
      g.drawImage(img, r - img.width * k / 2, r - img.height * k / 2, img.width * k, img.height * k);
    } else {
      const grd = g.createRadialGradient(r * 0.8, r * 0.7, 2, r, r, r);
      grd.addColorStop(0, shade(color, 0.35)); grd.addColorStop(0.6, shade(color, -0.35)); grd.addColorStop(1, shade(color, -0.75));
      g.fillStyle = grd; g.fillRect(0, 0, D, D);
      // painterly swirl glyph (seeded per hero) until icons/<hero>_skill exists
      let seed = 0;
      for (let i = 0; i < heroId.length; i++) seed = (seed * 31 + heroId.charCodeAt(i)) >>> 0;
      g.translate(r, r); g.rotate((seed % 628) / 100);
      g.lineCap = 'round';
      for (let a = 0; a < 3; a++) {
        g.rotate(TAU / 3);
        g.beginPath();
        for (let t = 0; t <= 1.001; t += 0.05) {
          const rr = r * (0.12 + 0.72 * t), an = t * 3.4;
          g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
        }
        g.lineWidth = r * 0.2; g.strokeStyle = 'rgba(255,255,255,0.22)'; g.stroke();
        g.lineWidth = r * 0.09; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.stroke();
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      const cg = g.createRadialGradient(r, r, 0, r, r, r * 0.45);
      cg.addColorStop(0, 'rgba(255,255,255,0.9)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = cg; g.fillRect(0, 0, D, D);
    }
    // inner rim shading
    const sh = g.createRadialGradient(r, r, r * 0.55, r, r, r);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = sh; g.fillRect(0, 0, D, D);
  });
}

/** Radial vignette canvas (transparent center -> color edges), cached per color. */
export function vignetteCanvas(color) {
  return cached('vig|' + color, 480, 270, (g) => {
    const [r, gg, b] = parseColor(color);
    const grd = g.createRadialGradient(240, 135, 70, 240, 135, 300);
    grd.addColorStop(0, `rgba(${r},${gg},${b},0)`);
    grd.addColorStop(0.55, `rgba(${r},${gg},${b},0.18)`);
    grd.addColorStop(1, `rgba(${r},${gg},${b},0.95)`);
    g.fillStyle = grd; g.fillRect(0, 0, 480, 270);
  });
}

/** Horizontal fade band (transparent on the left -> color), cached. */
export function bandCanvas(key, w, h, stops) {
  return cached('band|' + key + '|' + w + '|' + h, w, h, (g) => {
    const grd = g.createLinearGradient(0, 0, w, 0);
    for (const [t, c] of stops) grd.addColorStop(t, c);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
}

/** Vertical gradient strip canvas (top -> bottom colors), cached. */
export function vStrip(key, w, h, stops) {
  return cached('vstrip|' + key + '|' + w + '|' + h, w, h, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    for (const [t, c] of stops) grd.addColorStop(t, c);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
}

/** Gamepad face-button colors for key prompts. */
export const PAD_COLORS = { A: '#4ee36a', B: '#ff4d4d', X: '#3fa9ff', Y: '#ffd23f' };
