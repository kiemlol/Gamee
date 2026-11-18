// Arena minimap (HUD agent): top-right corner, above the quest tracker (which slides down below it).
// Five selectable looks (MINIMAP_STYLE, or ?minimap=N / game.params.minimap / settings.minimapStyle; 0 = the old plain panel):
//   1 Parchment map   torn parchment, sepia ink thumbnail, compass rose, ink-dot foes, wax-seal boss
//   2 Golden compass  round map in an ornate gold ring (N/E/S/W), rotating ring glint, gem foes
//   3 Book page       open double page + ribbon bookmark, chapter banner with the room name, illuminated boss
//   4 Arcane crystal  dark glass, cyan/violet glowing rim, hex grid + scan sweep, glowing foes
//   5 Wooden board    camp-style plank frame, brass corners + nails, carved title plate, legend chips, map tacks
// Static layout (frame, treated arena thumbnail, bounds, obstacles) is baked once per arena+style into an offscreen
// 2D canvas (composite-op tinting happens only there, never on the WebGL context); each frame draws that bake, one
// cheap animated accent, flags / objective / camera rect and unit markers (pre-baked sprites -> drawImage).
import { W } from '../core/engine.js';
import { roundRect, rgba, text, tornPath } from '../core/render.js';
import { assets } from '../core/assets.js';
import { createCanvas } from '../core/env.js';
import { partyColor } from '../core/ui.js';
import { TAU, cached, drawIcon, portrait, heroSprite } from './hud_util.js';
import { flagColor } from './hud_daynight.js';

/** Default look (1..5; 0 = classic). Overridden by ?minimap=N (game.params.minimap) or settings.minimapStyle. */
export const MINIMAP_STYLE = 3;
export const MINIMAP_STYLE_NAMES = ['Classic', 'Parchment map', 'Golden compass', 'Book page', 'Arcane crystal', 'Wooden board', 'Bronze war table'];
const MAX_STYLE = 6;

/** Shared placement (screen px). Per-style box size lives in GEO. */
export const MINIMAP = { w: 260, h: 170, right: 16, top: 16, topWild: 56, pad: 7, res: 2 };
const OUT = '#120a12';
const GOLD = '#d9b45a';

// box size + map area (box-local px) per style; round: map is the circle (cx, cy, R)
const GEO = [
  { w: 260, h: 170, map: { x: 7, y: 7, w: 246, h: 156 } },
  { w: 268, h: 178, map: { x: 18, y: 16, w: 232, h: 146 } },
  { w: 212, h: 212, map: { x: 24, y: 24, w: 164, h: 164 }, round: { cx: 106, cy: 106, R: 82 } },
  { w: 282, h: 196, map: { x: 22, y: 15, w: 238, h: 144 } },
  { w: 262, h: 172, map: { x: 11, y: 11, w: 240, h: 150 } },
  { w: 272, h: 200, map: { x: 17, y: 31, w: 238, h: 134 } },
  { w: 300, h: 165, map: { x: 20, y: 23, w: 260, h: 121 }, cover: true },   // 6 bronze war table (ui/minimap_bronze)
];

/** Active style id 0..5 for a world. */
export function minimapStyle(world) {
  const g = world && world.game;
  let n = g && g.params && g.params.minimap != null ? parseInt(g.params.minimap, 10) : NaN;
  // FORMATION prototype (user 2026-10-22 picked docs/minimap_v2 design 2): formation battles use the bronze war table
  const fm = world && ((world.run && ((world.run.training && !world.run.training.pvp) || world.run.march)) || (world.arena && world.arena.sideView));   // + every side-view fight: World Boss, PvP ... (user 2026-10-29: "หน้าบอส มินิแมป ยังเป็นตัวเก่า")   // Training grounds UI + MARCH: bronze war table
  if (!(n >= 0 && n <= MAX_STYLE)) { const s = g && g.settings && g.settings.minimapStyle; n = fm ? 6 : s != null ? parseInt(s, 10) : MINIMAP_STYLE; }
  return n >= 0 && n <= MAX_STYLE ? n : MINIMAP_STYLE;
}

/** Screen rect {x, y, w, h} of the minimap, or null when it is not shown in this world (quest tracker sits below y+h). */
export function minimapRect(world) {
  if (!world || !world.arena || !world.arena.view) return null;
  const a = world.arena, n = world.node || {};
  if (a.biome === 'camp' || n.type === 'camp' || n.type === 'hub') return null;
  const s = world.game && world.game.settings;
  if (s && s.minimap === false) return null;
  const G = GEO[minimapStyle(world)];
  const y = n.wild ? MINIMAP.topWild : MINIMAP.top;
  return { x: W - MINIMAP.right - G.w, y, w: G.w, h: G.h };
}
/** Bottom edge (screen px) of the minimap, 0 when hidden. */
export function minimapBottom(world) { const r = minimapRect(world); return r ? r.y + r.h : 0; }

/** World -> minimap transform: {s, ox, oy, ix, iy, iw, ih} in box-local px (ix.. = the map area units clamp to). */
function mapXf(arena, G) {
  const v = arena.view, b = arena.bounds || v, m = Math.max(b.w, b.h) * 0.05;
  const x0 = Math.max(v.x, b.x - m), y0 = Math.max(v.y, b.y - m);
  const x1 = Math.min(v.x + v.w, b.x + b.w + m), y1 = Math.min(v.y + v.h, b.y + b.h + m);
  const rw = Math.max(1, x1 - x0), rh = Math.max(1, y1 - y0), M = G.map;
  // rect maps: contain-fit the walkable area; round map: fit the width (corner walls fall outside, units clamp radially)
  const s = G.round ? (G.round.R * 2 * 0.97) / Math.max(rw, rh * 1.25) : G.cover ? Math.max(M.w / rw, M.h / rh) : Math.min(M.w / rw, M.h / rh);   // cover: wide window, no side bands
  const cx = M.x + M.w / 2, cy = M.y + M.h / 2;
  return { s, ox: cx - (x0 + rw / 2) * s, oy: cy - (y0 + rh / 2) * s, ix: M.x, iy: M.y, iw: M.w, ih: M.h };
}

// ------------------------------------------------------------------ small drawing helpers
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function chamfer(g, x, y, w, h, c) {
  g.beginPath(); g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h - c);
  g.lineTo(x + w - c, y + h); g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.lineTo(x, y + c); g.closePath();
}
function img(id) { return assets.has(id) ? assets.img(id) : null; }
/** Recolour the (already drawn, clipped) thumbnail: desaturate by `desat` (0..1) then multiply by `tint`. */
function treat(g, x, y, w, h, desat, tint, tintA = 1) {
  try {
    if (desat > 0) { g.globalCompositeOperation = 'saturation'; g.globalAlpha = desat; g.fillStyle = '#808080'; g.fillRect(x, y, w, h); }
    if (tint) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = tintA; g.fillStyle = tint; g.fillRect(x, y, w, h); }
  } catch (e) { /* composite ops missing: keep the raw thumbnail */ }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}
function paperFill(g, x, y, w, h, base0, base1, texA) {
  const grd = g.createLinearGradient(0, y, 0, y + h);
  grd.addColorStop(0, base0); grd.addColorStop(1, base1);
  g.fillStyle = grd; g.fillRect(x, y, w, h);
  const p = img('ui/parchment');
  if (p) { g.globalAlpha = texA; g.drawImage(p, x, y, w, h); g.globalAlpha = 1; }
}
function compassRose(g, x, y, r, ink, fill, red) {
  g.save(); g.translate(x, y);
  g.beginPath(); g.arc(0, 0, r * 0.62, 0, TAU); g.lineWidth = 0.9; g.strokeStyle = ink; g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 - Math.PI / 2, L = i % 2 ? r * 0.55 : r, wd = i % 2 ? r * 0.12 : r * 0.2;
    for (let side = -1; side <= 1; side += 2) {
      g.beginPath(); g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * L, Math.sin(a) * L);
      g.lineTo(Math.cos(a + side * Math.PI / 2) * wd, Math.sin(a + side * Math.PI / 2) * wd); g.closePath();
      g.fillStyle = i === 0 && red ? (side < 0 ? red : '#5a1410') : side < 0 ? fill : ink; g.fill();
      g.lineWidth = 0.6; g.strokeStyle = ink; g.stroke();
    }
  }
  g.beginPath(); g.arc(0, 0, r * 0.1, 0, TAU); g.fillStyle = fill; g.fill(); g.strokeStyle = ink; g.stroke();
  g.restore();
}
function nail(g, x, y, r = 2.2) {
  g.beginPath(); g.arc(x, y + 0.6, r + 0.6, 0, TAU); g.fillStyle = 'rgba(20,10,4,0.6)'; g.fill();
  const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.35, 0.2, x, y, r);
  grd.addColorStop(0, '#fff2c0'); grd.addColorStop(0.45, '#c99a3e'); grd.addColorStop(1, '#5a3a10');
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = grd; g.fill();
}
function brassCorner(g, x, y, sx, sy) {
  g.save(); g.translate(x, y); g.scale(sx, sy);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(26, 0); g.lineTo(26, 6); g.quadraticCurveTo(12, 7, 7, 12); g.quadraticCurveTo(6, 18, 6, 26); g.lineTo(0, 26); g.closePath();
  const grd = g.createLinearGradient(0, 0, 20, 20);
  grd.addColorStop(0, '#ffe9a6'); grd.addColorStop(0.5, '#d1a347'); grd.addColorStop(1, '#7c5418');
  g.fillStyle = grd; g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#3a2206'; g.stroke();
  g.restore();
  nail(g, x + sx * 4, y + sy * 4, 1.8);
}

// ------------------------------------------------------------------ per-style frames (baked)
// back(g, G, arena, ctx) draws under the map; clip(g, G) sets the map path; thumb(g, G) treats the thumbnail;
// front(g, G, title) draws over it. T.outside / T.floor / T.edge / T.obs* colour the static map layer.
const FRAMES = [
  { // 0 classic
    back(g, G) { roundRect(g, 1, 1, G.w - 2, G.h - 2, 12); g.fillStyle = 'rgba(10,6,16,0.86)'; g.fill(); },
    clip(g, G) { const M = G.map; roundRect(g, M.x, M.y, M.w, M.h, 7); },
    thumb(g, G) { const M = G.map; g.fillStyle = 'rgba(12,8,22,0.38)'; g.fillRect(M.x, M.y, M.w, M.h); },
    outside: 'rgba(4,2,8,0.5)', floor: 'rgba(120,150,170,0.08)', edge: 'rgba(232,220,192,0.22)', obsWall: 'rgba(6,4,10,0.6)', obs: 'rgba(18,12,22,0.8)', obsLine: 'rgba(200,184,150,0.4)',
    front(g, G) {
      const M = G.map, w = G.w, h = G.h;
      roundRect(g, 1, 1, w - 2, h - 2, 12); g.lineWidth = 2; g.strokeStyle = OUT; g.stroke();
      roundRect(g, 2.5, 2.5, w - 5, h - 5, 10.5); g.lineWidth = 1.5; g.strokeStyle = GOLD; g.stroke();
      roundRect(g, M.x - 0.5, M.y - 0.5, M.w + 1, M.h + 1, 7); g.lineWidth = 1; g.strokeStyle = 'rgba(217,180,90,0.35)'; g.stroke();
    },
  },
  { // 1 parchment map
    back(g, G) {
      g.save(); g.translate(2, 3); tornPath(g, 3, 3, G.w - 8, G.h - 8, 41, 5, 16); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill(); g.restore();
      tornPath(g, 3, 3, G.w - 8, G.h - 8, 41, 5, 16);
      g.save(); g.clip(); paperFill(g, 0, 0, G.w, G.h, '#f1e2bf', '#dcc395', 0.75);
      g.lineWidth = 12; g.strokeStyle = 'rgba(120,72,30,0.28)'; tornPath(g, 3, 3, G.w - 8, G.h - 8, 41, 5, 16); g.stroke();
      g.lineWidth = 4; g.strokeStyle = 'rgba(90,50,20,0.35)'; g.stroke();
      g.restore();
      tornPath(g, 3, 3, G.w - 8, G.h - 8, 41, 5, 16); g.lineWidth = 1; g.strokeStyle = 'rgba(70,40,16,0.7)'; g.stroke();
    },
    clip(g, G) { const M = G.map; tornPath(g, M.x, M.y, M.w, M.h, 7, 1.6, 14); },
    thumb(g, G) {
      const M = G.map;
      treat(g, M.x, M.y, M.w, M.h, 0.92, '#e8c890');
      const p = img('ui/parchment'); if (p) { g.globalAlpha = 0.2; g.drawImage(p, M.x, M.y, M.w, M.h); g.globalAlpha = 1; }
    },
    outside: 'rgba(92,58,26,0.34)', floor: 'rgba(255,240,200,0.12)', edge: 'rgba(60,34,14,0.75)', edgeW: 1.3, obsWall: 'rgba(60,34,14,0.35)', obs: 'rgba(70,40,16,0.55)', obsLine: 'rgba(40,22,8,0.8)',
    front(g, G) {
      const M = G.map, ink = '#3b2414';
      tornPath(g, M.x, M.y, M.w, M.h, 7, 1.6, 14); g.lineWidth = 1.8; g.strokeStyle = ink; g.stroke();
      tornPath(g, M.x - 3.5, M.y - 3.5, M.w + 7, M.h + 7, 9, 1.2, 18); g.lineWidth = 0.8; g.strokeStyle = 'rgba(59,36,20,0.75)'; g.stroke();
      // ink flourishes on the side margins
      g.lineWidth = 1; g.strokeStyle = 'rgba(59,36,20,0.7)';
      for (const [x, y, d] of [[M.x + M.w / 2, M.y - 7, 1], [M.x + M.w / 2, M.y + M.h + 7, -1]]) {
        g.beginPath(); g.moveTo(x - 24, y); g.quadraticCurveTo(x - 10, y - 4 * d, x, y); g.quadraticCurveTo(x + 10, y - 4 * d, x + 24, y); g.stroke();
        g.beginPath(); g.arc(x, y - 1.5 * d, 1.6, 0, TAU); g.fillStyle = ink; g.fill();
      }
      // compass rose over the bottom-right corner (walls live there)
      const cx = M.x + M.w - 15, cy = M.y + M.h - 15;
      g.beginPath(); g.arc(cx, cy, 15, 0, TAU); g.fillStyle = 'rgba(241,226,191,0.78)'; g.fill();
      compassRose(g, cx, cy, 14, ink, '#f6ead0', '#a8281c');
      text(g, 'N', cx, cy - 20, { size: 9, font: 'body', weight: 800, color: ink, sw: 0 });
    },
  },
  { // 2 golden compass (round)
    back(g, G) {
      const { cx, cy, R } = G.round;
      // cardinal spikes behind the ring
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 - Math.PI / 2, L = R + 26, s = 8;
        g.save(); g.translate(cx, cy); g.rotate(a);
        g.beginPath(); g.moveTo(L, 0); g.lineTo(R + 10, -s); g.lineTo(R + 10, s); g.closePath();
        g.fillStyle = '#2a1606'; g.fill();
        g.beginPath(); g.moveTo(L - 2, 0); g.lineTo(R + 10, -s + 2); g.lineTo(R + 10, 0); g.closePath(); g.fillStyle = i === 0 ? '#ff6a4a' : '#ffe39a'; g.fill();
        g.beginPath(); g.moveTo(L - 2, 0); g.lineTo(R + 10, s - 2); g.lineTo(R + 10, 0); g.closePath(); g.fillStyle = i === 0 ? '#a01c14' : '#a8741e'; g.fill();
        g.restore();
      }
      for (let i = 0; i < 4; i++) {   // diagonal small spikes
        const a = i * Math.PI / 2 - Math.PI / 4, L = R + 19, s = 5;
        g.save(); g.translate(cx, cy); g.rotate(a);
        g.beginPath(); g.moveTo(L, 0); g.lineTo(R + 10, -s); g.lineTo(R + 10, s); g.closePath();
        g.fillStyle = '#c99a3e'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#2a1606'; g.stroke();
        g.restore();
      }
      g.beginPath(); g.arc(cx, cy + 2, R + 17, 0, TAU); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill();
      // ring band
      g.beginPath(); g.arc(cx, cy, R + 16, 0, TAU); g.fillStyle = '#2a1606'; g.fill();
      const grd = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      grd.addColorStop(0, '#fff0b8'); grd.addColorStop(0.35, '#e0b04e'); grd.addColorStop(0.7, '#a8741e'); grd.addColorStop(1, '#6a4410');
      g.beginPath(); g.arc(cx, cy, R + 14, 0, TAU); g.fillStyle = grd; g.fill();
      g.beginPath(); g.arc(cx, cy, R + 4, 0, TAU); g.fillStyle = '#3a2208'; g.fill();
      // ticks
      g.strokeStyle = 'rgba(58,34,8,0.85)';
      for (let i = 0; i < 72; i++) {
        const a = i * TAU / 72, big = i % 9 === 0, r0 = R + (big ? 6 : 9), r1 = R + 13;
        g.lineWidth = big ? 1.4 : 0.7;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
      }
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = '#1e140a'; g.fill();
    },
    clip(g, G) { const { cx, cy, R } = G.round; g.beginPath(); g.arc(cx, cy, R, 0, TAU); },
    thumb(g, G) {
      const { cx, cy, R } = G.round;
      treat(g, cx - R, cy - R, R * 2, R * 2, 0.25, '#ffe2b0', 0.6);
      const vg = g.createRadialGradient(cx, cy, R * 0.55, cx, cy, R);
      vg.addColorStop(0, 'rgba(20,10,0,0)'); vg.addColorStop(1, 'rgba(20,10,0,0.55)');
      g.fillStyle = vg; g.fillRect(cx - R, cy - R, R * 2, R * 2);
      // faint compass star under everything
      g.globalAlpha = 0.08; compassRose(g, cx, cy, R * 0.8, '#fff0c0', '#fff0c0', null); g.globalAlpha = 1;
    },
    outside: 'rgba(20,10,2,0.4)', floor: 'rgba(255,220,150,0.06)', edge: 'rgba(255,226,150,0.35)', obsWall: 'rgba(10,6,2,0.55)', obs: 'rgba(30,18,6,0.8)', obsLine: 'rgba(230,200,130,0.45)',
    front(g, G) {
      const { cx, cy, R } = G.round;
      g.beginPath(); g.arc(cx, cy, R + 0.5, 0, TAU); g.lineWidth = 2.4; g.strokeStyle = '#2a1606'; g.stroke();
      g.beginPath(); g.arc(cx, cy, R + 2.5, 0, TAU); g.lineWidth = 1.2; g.strokeStyle = '#ffe9a6'; g.stroke();
      g.beginPath(); g.arc(cx, cy, R + 15.5, 0, TAU); g.lineWidth = 1; g.strokeStyle = 'rgba(255,240,190,0.6)'; g.stroke();
      // N E S W plaques on the ring
      const L = ['N', 'E', 'S', 'W'];
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 - Math.PI / 2, x = cx + Math.cos(a) * (R + 9), y = cy + Math.sin(a) * (R + 9);
        g.beginPath(); g.arc(x, y, 7.5, 0, TAU); g.fillStyle = '#2a1606'; g.fill();
        g.lineWidth = 1.2; g.strokeStyle = '#ffe39a'; g.stroke();
        text(g, L[i], x, y + 0.5, { size: 10, font: 'display', color: i === 0 ? '#ff7a5a' : '#fff3cf', sw: 0 });
      }
    },
  },
  { // 3 book page
    back(g, G) {
      const w = G.w, top = 4, bot = 170, mid = w / 2;
      // leather cover
      roundRect(g, 3, top + 3, w - 6, bot - top + 2, 9); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fill();
      roundRect(g, 2, top, w - 4, bot - top + 2, 9);
      const cg = g.createLinearGradient(0, top, 0, bot); cg.addColorStop(0, '#7a3324'); cg.addColorStop(1, '#4a1a12');
      g.fillStyle = cg; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#2a0c08'; g.stroke();
      roundRect(g, 5, top + 3, w - 10, bot - top - 4, 7); g.lineWidth = 1; g.strokeStyle = 'rgba(230,180,90,0.55)'; g.stroke();
      // page stack edges
      for (let i = 3; i >= 1; i--) {
        g.beginPath(); g.moveTo(9 - i, top + 6 + i); g.lineTo(mid, top + 10 + i); g.lineTo(w - 9 + i, top + 6 + i);
        g.lineTo(w - 9 + i, bot - 5 + i); g.lineTo(mid, bot - 1 + i); g.lineTo(9 - i, bot - 5 + i); g.closePath();
        g.fillStyle = i % 2 ? '#d8c39a' : '#bfa577'; g.fill();
      }
      // the two pages (curved toward the spine)
      for (const sd of [-1, 1]) {
        const ox = sd < 0 ? 10 : w - 10;
        g.beginPath(); g.moveTo(ox, top + 6); g.quadraticCurveTo((ox + mid) / 2, top + 2, mid, top + 10);
        g.lineTo(mid, bot - 2); g.quadraticCurveTo((ox + mid) / 2, bot - 8, ox, bot - 5); g.closePath();
        g.save(); g.clip(); paperFill(g, Math.min(ox, mid), top, Math.abs(mid - ox), bot - top, '#f7ecd2', '#e8d6ae', 0.45);
        const sg = g.createLinearGradient(mid, 0, mid - sd * 26, 0);
        sg.addColorStop(0, 'rgba(90,60,30,0.45)'); sg.addColorStop(1, 'rgba(90,60,30,0)');
        g.fillStyle = sg; g.fillRect(Math.min(mid, mid - sd * 26), top, 26, bot - top);
        g.restore();
      }
    },
    clip(g, G) { const M = G.map; roundRect(g, M.x, M.y, M.w, M.h, 4); },
    thumb(g, G) {
      const M = G.map;
      treat(g, M.x, M.y, M.w, M.h, 0.55, '#f6dfb2', 0.85);
      const p = img('ui/parchment'); if (p) { g.globalAlpha = 0.22; g.drawImage(p, M.x, M.y, M.w, M.h); g.globalAlpha = 1; }
    },
    outside: 'rgba(110,70,30,0.3)', floor: 'rgba(255,245,220,0.1)', edge: 'rgba(90,50,24,0.55)', obsWall: 'rgba(70,40,16,0.35)', obs: 'rgba(80,46,18,0.6)', obsLine: 'rgba(50,28,10,0.7)',
    front(g, G, title) {
      const M = G.map, mid = G.w / 2;
      // spine fold over the map
      const sg = g.createLinearGradient(mid - 16, 0, mid + 16, 0);
      sg.addColorStop(0, 'rgba(60,36,14,0)'); sg.addColorStop(0.5, 'rgba(60,36,14,0.42)'); sg.addColorStop(1, 'rgba(60,36,14,0)');
      g.fillStyle = sg; g.fillRect(mid - 16, M.y, 32, M.h);
      g.beginPath(); g.moveTo(mid, 12); g.lineTo(mid, 168); g.lineWidth = 0.8; g.strokeStyle = 'rgba(70,40,16,0.5)'; g.stroke();
      roundRect(g, M.x, M.y, M.w, M.h, 4); g.lineWidth = 1.2; g.strokeStyle = '#5a3a22'; g.stroke();
      // illuminated corner brackets
      g.lineWidth = 2; g.strokeStyle = '#b0832e';
      for (const [x, y, sx, sy] of [[M.x - 3, M.y - 3, 1, 1], [M.x + M.w + 3, M.y - 3, -1, 1], [M.x - 3, M.y + M.h + 3, 1, -1], [M.x + M.w + 3, M.y + M.h + 3, -1, -1]]) {
        g.beginPath(); g.moveTo(x, y + sy * 12); g.lineTo(x, y); g.lineTo(x + sx * 12, y); g.stroke();
        g.beginPath(); g.arc(x + sx * 3.5, y + sy * 3.5, 1.6, 0, TAU); g.fillStyle = '#b0832e'; g.fill();
      }
      // ribbon bookmark (right page, hangs below the book)
      const rx = G.w - 11;
      g.beginPath(); g.moveTo(rx - 6, 6); g.lineTo(rx + 6, 6); g.lineTo(rx + 6, G.h - 2); g.lineTo(rx, G.h - 8); g.lineTo(rx - 6, G.h - 2); g.closePath();
      const rg = g.createLinearGradient(rx - 6, 0, rx + 6, 0); rg.addColorStop(0, '#8a1a1e'); rg.addColorStop(0.5, '#d23a3a'); rg.addColorStop(1, '#7a1418');
      g.fillStyle = rg; g.fill(); g.lineWidth = 1; g.strokeStyle = '#3a0608'; g.stroke();
      g.beginPath(); g.moveTo(rx - 3.5, 6); g.lineTo(rx - 3.5, G.h - 6); g.lineWidth = 0.6; g.strokeStyle = 'rgba(255,200,160,0.45)'; g.stroke();
      // chapter banner with the room name
      const bw = 176, bx = (G.w - bw) / 2 - 10, by = G.h - 25, bh = 21;
      for (const sd of [-1, 1]) {   // folded tails
        const ex = sd < 0 ? bx : bx + bw;
        g.beginPath(); g.moveTo(ex, by + 4); g.lineTo(ex + sd * 16, by + 4); g.lineTo(ex + sd * 10, by + bh / 2 + 4); g.lineTo(ex + sd * 16, by + bh + 4); g.lineTo(ex, by + bh + 4); g.closePath();
        g.fillStyle = '#5e1414'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#2a0606'; g.stroke();
      }
      roundRect(g, bx, by, bw, bh, 3);
      const bg = g.createLinearGradient(0, by, 0, by + bh); bg.addColorStop(0, '#b8342c'); bg.addColorStop(1, '#7a1a18');
      g.fillStyle = bg; g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#2a0606'; g.stroke();
      roundRect(g, bx + 2.5, by + 2.5, bw - 5, bh - 5, 2); g.lineWidth = 0.8; g.strokeStyle = 'rgba(255,214,120,0.8)'; g.stroke();
      text(g, title || 'Chapter', bx + bw / 2, by + bh / 2 + 0.5, { size: 12, font: 'body', weight: 800, color: '#fff1d0', stroke: '#3a0606', sw: 2.5, maxWidth: bw - 18 });
    },
  },
  { // 4 arcane crystal
    back(g, G) {
      chamfer(g, 2, 3, G.w - 4, G.h - 4, 14); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill();
      chamfer(g, 1, 1, G.w - 2, G.h - 2, 14);
      const bg = g.createLinearGradient(0, 0, G.w, G.h); bg.addColorStop(0, 'rgba(16,20,52,0.94)'); bg.addColorStop(1, 'rgba(22,10,44,0.94)');
      g.fillStyle = bg; g.fill();
    },
    clip(g, G) { const M = G.map; chamfer(g, M.x, M.y, M.w, M.h, 10); },
    thumb(g, G) {
      const M = G.map;
      treat(g, M.x, M.y, M.w, M.h, 1, '#6f8fe0');
      g.fillStyle = 'rgba(8,12,40,0.35)'; g.fillRect(M.x, M.y, M.w, M.h);
      // hex grid
      const r = 8, hw = r * Math.sqrt(3);
      g.lineWidth = 0.6; g.strokeStyle = 'rgba(110,230,255,0.16)'; g.beginPath();
      for (let row = 0, y = M.y; y < M.y + M.h + r; row++, y += r * 1.5) {
        for (let x = M.x + (row % 2 ? hw / 2 : 0); x < M.x + M.w + hw; x += hw) {
          for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
          g.closePath();
        }
      }
      g.stroke();
      g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = M.y; y < M.y + M.h; y += 3) g.fillRect(M.x, y, M.w, 1);
    },
    outside: 'rgba(4,4,20,0.45)', floor: 'rgba(80,200,255,0.06)', edge: 'rgba(120,230,255,0.55)', obsWall: 'rgba(4,6,24,0.5)', obs: 'rgba(10,10,40,0.8)', obsLine: 'rgba(170,120,255,0.6)',
    front(g, G) {
      const M = G.map;
      chamfer(g, M.x, M.y, M.w, M.h, 10); g.lineWidth = 1; g.strokeStyle = 'rgba(120,230,255,0.45)'; g.stroke();
      chamfer(g, 1, 1, G.w - 2, G.h - 2, 14); g.lineWidth = 2.4; g.strokeStyle = '#070418'; g.stroke();
      const rg = g.createLinearGradient(0, 0, G.w, G.h); rg.addColorStop(0, '#6ff0ff'); rg.addColorStop(0.5, '#8a7bff'); rg.addColorStop(1, '#d07aff');
      g.save(); g.shadowColor = '#7ad8ff'; g.shadowBlur = 8;
      chamfer(g, 3.5, 3.5, G.w - 7, G.h - 7, 12.5); g.lineWidth = 1.6; g.strokeStyle = rg; g.stroke();
      g.restore();
      // corner crystals
      for (const [x, y] of [[8, 8], [G.w - 8, 8], [8, G.h - 8], [G.w - 8, G.h - 8]]) {
        g.save(); g.shadowColor = '#c08aff'; g.shadowBlur = 6;
        g.beginPath(); g.moveTo(x, y - 5.5); g.lineTo(x + 3.5, y); g.lineTo(x, y + 5.5); g.lineTo(x - 3.5, y); g.closePath();
        g.fillStyle = '#e4c8ff'; g.fill(); g.restore();
        g.lineWidth = 0.8; g.strokeStyle = '#3a1a6a'; g.stroke();
      }
      // top label notch
      chamfer(g, G.w / 2 - 34, -0.5, 68, 9, 4); g.fillStyle = '#0c0a2a'; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(120,230,255,0.7)'; g.stroke();
      text(g, 'SCRYING', G.w / 2, 4.5, { size: 7.5, font: 'display', color: '#a8f4ff', sw: 0 });
    },
  },
  { // 5 wooden board
    back(g, G) {
      const w = G.w, h = G.h, y0 = 8;
      roundRect(g, 3, y0 + 3, w - 6, h - y0 - 3, 9); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill();
      roundRect(g, 2, y0, w - 4, h - y0 - 2, 9);
      g.save(); g.clip();
      const bar = img('ui/wood_bar');
      if (bar) {
        const ph = (w + 8) * bar.height / bar.width, n = Math.max(1, Math.ceil((h - y0) / (ph * 0.9)));
        for (let i = 0; i < n; i++) g.drawImage(bar, -4, y0 - 4 + i * ph * 0.9, w + 8, ph);
      } else {
        const wg = g.createLinearGradient(0, y0, 0, h); wg.addColorStop(0, '#8a6038'); wg.addColorStop(1, '#4e321c');
        g.fillStyle = wg; g.fillRect(0, y0, w, h);
        const r = rng(5); g.strokeStyle = 'rgba(40,22,10,0.4)'; g.lineWidth = 1.4;
        for (let i = 0; i < 26; i++) { const yy = y0 + r() * (h - y0); g.beginPath(); g.moveTo(0, yy); for (let x = 0; x < w; x += 30) g.lineTo(x, yy + (r() - 0.5) * 3); g.stroke(); }
      }
      g.fillStyle = 'rgba(40,20,8,0.18)'; g.fillRect(0, 0, w, h);
      g.restore();
      roundRect(g, 2, y0, w - 4, h - y0 - 2, 9); g.lineWidth = 2; g.strokeStyle = '#24120a'; g.stroke();
      // recessed map well
      const M = G.map;
      roundRect(g, M.x - 4, M.y - 4, M.w + 8, M.h + 8, 5); g.fillStyle = '#2a160a'; g.fill();
    },
    clip(g, G) { const M = G.map; roundRect(g, M.x, M.y, M.w, M.h, 3); },
    thumb(g, G) {
      const M = G.map;
      treat(g, M.x, M.y, M.w, M.h, 0.1, '#ffe6c0', 0.7);
      // inner shadow of the well
      for (let i = 0; i < 5; i++) { roundRect(g, M.x + i, M.y + i, M.w - i * 2, M.h - i * 2, 3); g.lineWidth = 1; g.strokeStyle = `rgba(30,14,4,${0.5 - i * 0.09})`; g.stroke(); }
    },
    outside: 'rgba(30,14,4,0.45)', floor: 'rgba(255,230,180,0.06)', edge: 'rgba(255,236,190,0.3)', obsWall: 'rgba(20,10,2,0.55)', obs: 'rgba(36,20,8,0.8)', obsLine: 'rgba(230,200,150,0.45)',
    front(g, G, title) {
      const M = G.map, w = G.w, h = G.h;
      roundRect(g, M.x - 1, M.y - 1, M.w + 2, M.h + 2, 4); g.lineWidth = 1.2; g.strokeStyle = 'rgba(255,220,160,0.35)'; g.stroke();
      brassCorner(g, 3, 9, 1, 1); brassCorner(g, w - 3, 9, -1, 1); brassCorner(g, 3, h - 3, 1, -1); brassCorner(g, w - 3, h - 3, -1, -1);
      for (const x of [w * 0.3, w * 0.7]) nail(g, x, h - 7);
      for (const y of [(M.y + M.y + M.h) / 2]) { nail(g, 9, y); nail(g, w - 9, y); }
      // carved title plate
      const pw = 150, px = (w - pw) / 2, py = 0, ph = 26;
      roundRect(g, px + 1, py + 2, pw, ph, 5); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill();
      roundRect(g, px, py, pw, ph, 5);
      const pg = g.createLinearGradient(0, py, 0, py + ph); pg.addColorStop(0, '#d6a868'); pg.addColorStop(1, '#9a6a36');
      g.fillStyle = pg; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#3a1f0c'; g.stroke();
      roundRect(g, px + 3, py + 3, pw - 6, ph - 6, 3); g.lineWidth = 0.8; g.strokeStyle = 'rgba(60,30,10,0.55)'; g.stroke();
      nail(g, px + 8, py + ph / 2, 1.8); nail(g, px + pw - 8, py + ph / 2, 1.8);
      const t = title || 'Battle Map';
      text(g, t, w / 2, py + ph / 2 + 1.5, { size: 12.5, font: 'body', weight: 800, color: 'rgba(255,236,200,0.55)', sw: 0, maxWidth: pw - 30 });
      text(g, t, w / 2, py + ph / 2 + 0.5, { size: 12.5, font: 'body', weight: 800, color: '#3a1d0a', sw: 0, maxWidth: pw - 30 });
      // legend chips on the bottom rail
      const chips = [['you', 'You'], ['foe', 'Foe'], ['elite', 'Elite'], ['boss', 'Boss'], ['flag', 'Flag']];
      const cw = 44, gap = 3, tot = chips.length * cw + (chips.length - 1) * gap;
      let cx = (w - tot) / 2; const cy = M.y + M.h + 6, ch = 16;
      for (const [k, lab] of chips) {
        roundRect(g, cx, cy, cw, ch, 8); g.fillStyle = 'rgba(28,14,6,0.72)'; g.fill(); g.lineWidth = 0.8; g.strokeStyle = 'rgba(240,200,130,0.5)'; g.stroke();
        const ix = cx + 9, iy = cy + ch / 2;
        if (k === 'you') { heroArrowPath(g, ix, iy, -0.4, '#4fa8ff', 4.2, '#1a0c04', true); }
        else if (k === 'foe') blit(g, tack('#e8332a', 3), ix, iy);
        else if (k === 'elite') blit(g, tack('#e8332a', 4.2, '#ffd23f'), ix, iy);
        else if (k === 'boss') { g.beginPath(); g.arc(ix, iy, 5.5, 0, TAU); g.fillStyle = '#c4222e'; g.fill(); drawIcon(g, 'skull', ix, iy, 8); }
        else { g.fillStyle = '#e8dcc0'; g.fillRect(ix - 2.5, iy - 5, 1.2, 10); g.beginPath(); g.moveTo(ix - 1.3, iy - 5); g.lineTo(ix + 5, iy - 2.5); g.lineTo(ix - 1.3, iy); g.closePath(); g.fillStyle = '#ffc93a'; g.fill(); }
        text(g, lab, cx + 28, iy + 0.5, { size: 9.5, font: 'body', weight: 800, color: '#f4e2bc', sw: 0 });
        cx += cw + gap;
      }
    },
  },
  { // 6 bronze war table: painted frame art (assets/img/ui/minimap_bronze.png, hole = the map window), title on the bottom plate
    back(g, G) { const M = G.map; roundRect(g, M.x, M.y, M.w, M.h, 8); g.fillStyle = '#0d1418'; g.fill(); },
    clip(g, G) { const M = G.map; roundRect(g, M.x, M.y, M.w, M.h, 8); },
    thumb(g, G) { const M = G.map; g.fillStyle = 'rgba(30,22,8,0.18)'; g.fillRect(M.x, M.y, M.w, M.h); },
    outside: 'rgba(6,10,12,0.42)', floor: 'rgba(255,230,170,0.05)', edge: 'rgba(240,200,110,0.35)', obsWall: 'rgba(4,8,10,0.28)', obs: 'rgba(20,16,8,0.7)', obsLine: 'rgba(230,190,110,0.45)',
    front(g, G, title) {
      const fr = img('ui/minimap_bronze');
      if (fr) g.drawImage(fr, 0, 0, G.w, G.h);
      else { roundRect(g, 2, 2, G.w - 4, G.h - 4, 12); g.lineWidth = 6; g.strokeStyle = '#b8892e'; g.stroke(); }
      if (title) {
        text(g, title, G.w / 2, G.h * 0.923 + 1, { size: 11, font: 'body', weight: 800, color: 'rgba(255,240,190,0.5)', sw: 0, maxWidth: 82 });
        text(g, title, G.w / 2, G.h * 0.923, { size: 11, font: 'body', weight: 800, color: '#4a2c08', sw: 0, maxWidth: 82 });
      }
    },
  },
];

// ------------------------------------------------------------------ static layer (per arena + style)
const STATIC = new WeakMap();
function staticLayer(arena, sid, title) {
  const hasBg = !!(arena.bgId && assets.ready(arena.bgId)) || !!(arena.strip && arena.strip.every((p) => assets.ready(p.id)));   // MARCH: long strip in panels
  const bk = arena.strip && arena.bounds ? Math.round(arena.bounds.x / 64) + '|' + Math.round(arena.bounds.w / 64) : '';   // MARCH: the fenced stage moves -> re-bake (in 64 px steps: per pixel it was a new canvas + a GPU upload EVERY frame, 2026-11-07 phone perf)
  let recs = STATIC.get(arena);
  if (!recs) STATIC.set(arena, (recs = {}));
  const nObs = (arena.obstacles || []).length, texOk = assets.has('ui/parchment') + assets.has('ui/wood_bar') * 2 + assets.has('ui/minimap_bronze') * 4;
  let rec = recs[sid];
  if (rec && rec.hasBg === hasBg && rec.nObs === nObs && rec.title === title && rec.texOk === texOk && rec.bk === bk) return rec;
  const G = GEO[sid], F = FRAMES[sid], R = MINIMAP.res, xf = mapXf(arena, G);
  let c = null;
  try {
    c = createCanvas(G.w * R, G.h * R);
    const g = c && c.getContext ? c.getContext('2d') : null;
    if (!g) c = null;
    else {
      g.scale(R, R);
      F.back(g, G);
      g.save();
      F.clip(g, G); g.clip();
      const M = G.map;
      if (hasBg && arena.strip) {
        for (const p of arena.strip) { try { g.drawImage(assets.img(p.id), xf.ox + p.x * xf.s, xf.oy, p.w * xf.s, p.h * xf.s); } catch (e) { /* keep the frame */ } }
      } else if (hasBg) {
        try {
          const v = arena.view, bg = assets.img(arena.bgId);
          if (G.round) {   // soft cover-fit underlay so the circle has no empty bands above / below the arena
            const k = Math.max((G.round.R * 2) / v.w, (G.round.R * 2) / v.h) * 1.04, cw = v.w * k, ch = v.h * k;
            g.globalAlpha = 0.5; g.drawImage(bg, G.round.cx - cw / 2, G.round.cy - ch / 2, cw, ch); g.globalAlpha = 1;
            g.fillStyle = 'rgba(30,16,4,0.55)'; g.fillRect(M.x, M.y, M.w, M.h);
          }
          g.drawImage(bg, xf.ox + v.x * xf.s, xf.oy + v.y * xf.s, v.w * xf.s, v.h * xf.s);
        } catch (e) { /* keep the frame */ }
      }
      F.thumb(g, G);
      // outside the walkable bounds: darker; floor tint + edge
      const b = arena.bounds || arena.view;
      const bx = xf.ox + b.x * xf.s, by = xf.oy + b.y * xf.s, bw = b.w * xf.s, bh = b.h * xf.s;
      g.fillStyle = F.outside;
      g.beginPath(); g.rect(M.x - 2, M.y - 2, M.w + 4, M.h + 4); g.rect(bx, by, bw, bh); g.fill('evenodd');
      g.fillStyle = F.floor; g.fillRect(bx, by, bw, bh);
      roundRect(g, bx, by, bw, bh, 5); g.lineWidth = F.edgeW || 1; g.strokeStyle = F.edge; g.stroke();
      // obstacles (walls / torches / props; flag stones are drawn live)
      for (const o of arena.obstacles || []) {
        if (!o || o.altar || !(o.r > 0)) continue;
        const r = Math.max(1.6, o.r * xf.s);
        g.beginPath(); g.arc(xf.ox + o.x * xf.s, xf.oy + o.y * xf.s, r, 0, TAU);
        g.fillStyle = o.wall ? F.obsWall : F.obs; g.fill();
        if (!o.wall) { g.lineWidth = 0.8; g.strokeStyle = F.obsLine; g.stroke(); }
      }
      g.restore();
      F.front(g, G, title);
    }
  } catch (e) { c = null; }
  rec = { c, xf, hasBg, nObs, title, texOk, bk };
  recs[sid] = rec;
  return rec;
}

// ------------------------------------------------------------------ marker sprites (cached, baked at 2x)
function dot(color, r, ring = null, out = OUT) {
  const R = 2, D = Math.ceil((r + 2) * 2 * R);
  return cached('mmdot|' + color + '|' + r + '|' + (ring || '') + '|' + out, D, D, (g) => {
    g.scale(R, R); const c = D / R / 2;
    g.beginPath(); g.arc(c, c, r + 1.2, 0, TAU); g.fillStyle = out; g.fill();
    g.beginPath(); g.arc(c, c, r, 0, TAU); g.fillStyle = color; g.fill();
    if (ring) { g.lineWidth = 1.1; g.strokeStyle = ring; g.beginPath(); g.arc(c, c, r - 0.4, 0, TAU); g.stroke(); }
  });
}
/** Ink blot: slightly irregular, no hard keyline. */
function inkDot(color, r, ring = null) {
  const R = 2, D = Math.ceil((r + 3) * 2 * R);
  return cached('mmink|' + color + '|' + r + '|' + (ring || ''), D, D, (g) => {
    g.scale(R, R); const c = D / R / 2, q = rng(Math.round(r * 37));
    g.beginPath();
    for (let i = 0; i <= 10; i++) { const a = i * TAU / 10, rr = r * (0.88 + q() * 0.24); i ? g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr) : g.moveTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); }
    g.closePath(); g.fillStyle = color; g.fill();
    g.lineWidth = 0.9; g.strokeStyle = 'rgba(40,16,6,0.9)'; g.stroke();
    if (ring) { g.beginPath(); g.arc(c, c, r + 1.6, 0, TAU); g.lineWidth = 1.1; g.strokeStyle = ring; g.stroke(); }
  });
}
/** Glowing orb (crystal style). */
function orb(color, r, ring = null) {
  const R = 2, rr = r * 2.6, D = Math.ceil(rr * 2 * R);
  return cached('mmorb|' + color + '|' + r + '|' + (ring || ''), D, D, (g) => {
    g.scale(R, R); const c = D / R / 2;
    const gl = g.createRadialGradient(c, c, 0, c, c, rr);
    gl.addColorStop(0, rgba(color, 0.55)); gl.addColorStop(1, rgba(color, 0));
    g.fillStyle = gl; g.fillRect(0, 0, D, D);
    g.beginPath(); g.arc(c, c, r, 0, TAU); g.fillStyle = color; g.fill();
    g.beginPath(); g.arc(c - r * 0.3, c - r * 0.3, r * 0.4, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fill();
    if (ring) { g.beginPath(); g.arc(c, c, r + 1.3, 0, TAU); g.lineWidth = 1.1; g.strokeStyle = ring; g.stroke(); }
  });
}
/** Faceted gem (compass style). */
function gem(color, r, ring = null) {
  const R = 2, D = Math.ceil((r + 3) * 2 * R);
  return cached('mmgem|' + color + '|' + r + '|' + (ring || ''), D, D, (g) => {
    g.scale(R, R); const c = D / R / 2;
    g.beginPath(); g.moveTo(c, c - r - 1); g.lineTo(c + r + 1, c); g.lineTo(c, c + r + 1); g.lineTo(c - r - 1, c); g.closePath();
    g.fillStyle = ring || '#2a1606'; g.fill();
    g.beginPath(); g.moveTo(c, c - r); g.lineTo(c + r, c); g.lineTo(c, c + r); g.lineTo(c - r, c); g.closePath();
    const gg = g.createLinearGradient(c - r, c - r, c + r, c + r); gg.addColorStop(0, '#ffb0a0'); gg.addColorStop(0.4, color); gg.addColorStop(1, '#6a0a10');
    g.fillStyle = gg; g.fill(); g.lineWidth = 0.7; g.strokeStyle = '#2a0606'; g.stroke();
  });
}
/** Map tack (wood style). */
function tack(color, r, ring = null) {
  const R = 2, D = Math.ceil((r + 3) * 2 * R);
  return cached('mmtack|' + color + '|' + r + '|' + (ring || ''), D, D, (g) => {
    g.scale(R, R); const c = D / R / 2;
    g.beginPath(); g.arc(c + 0.6, c + 0.9, r + 0.6, 0, TAU); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fill();
    if (ring) { g.beginPath(); g.arc(c, c, r + 1.4, 0, TAU); g.fillStyle = ring; g.fill(); }
    const gg = g.createRadialGradient(c - r * 0.35, c - r * 0.4, 0.3, c, c, r);
    gg.addColorStop(0, '#ffd0c0'); gg.addColorStop(0.35, color); gg.addColorStop(1, '#5a0a08');
    g.beginPath(); g.arc(c, c, r, 0, TAU); g.fillStyle = gg; g.fill(); g.lineWidth = 0.7; g.strokeStyle = '#2a0a04'; g.stroke();
  });
}
function blit(ctx, im, x, y) {
  if (!im) return;
  const s = im.width / 2;   // baked at 2x
  ctx.drawImage(im, x - s / 2, y - s / 2, s, s);
}

/** Boss badges per style (cached). */
function bossBadge(sid, phase2) {
  const R = 2, S = 30, D = S * R;
  return cached('mmboss|' + sid + '|' + (phase2 ? 1 : 0), D, D, (g) => {
    g.scale(R, R); const c = S / 2, red = phase2 ? '#ff2a40' : '#d8283a';
    if (sid === 1) {   // wax seal
      const q = rng(9);
      g.beginPath();
      for (let i = 0; i <= 16; i++) { const a = i * TAU / 16, rr = 10.5 + (q() - 0.5) * 2.4; i ? g.lineTo(c + Math.cos(a) * rr, c + 1 + Math.sin(a) * rr) : g.moveTo(c + Math.cos(a) * rr, c + 1 + Math.sin(a) * rr); }
      g.closePath(); g.fillStyle = 'rgba(40,10,6,0.5)'; g.fill();
      g.beginPath();
      for (let i = 0; i <= 16; i++) { const a = i * TAU / 16, rr = 10 + (q() - 0.5) * 2.2; i ? g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr) : g.moveTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); }
      g.closePath();
      const sg = g.createRadialGradient(c - 3, c - 3, 1, c, c, 11); sg.addColorStop(0, phase2 ? '#ff5a5a' : '#e0443a'); sg.addColorStop(1, '#7a0e0e');
      g.fillStyle = sg; g.fill();
      g.beginPath(); g.arc(c, c, 6.8, 0, TAU); g.lineWidth = 1; g.strokeStyle = 'rgba(60,6,6,0.8)'; g.stroke();
      drawIcon(g, 'skull', c, c, 10);
    } else if (sid === 2) {   // gold medallion
      g.beginPath(); g.arc(c, c, 11, 0, TAU); g.fillStyle = '#2a1606'; g.fill();
      const gg = g.createLinearGradient(c - 10, c - 10, c + 10, c + 10); gg.addColorStop(0, '#fff0b0'); gg.addColorStop(1, '#8a5a14');
      g.beginPath(); g.arc(c, c, 10, 0, TAU); g.fillStyle = gg; g.fill();
      g.beginPath(); g.arc(c, c, 7.5, 0, TAU); g.fillStyle = red; g.fill();
      drawIcon(g, 'skull', c, c, 11);
    } else if (sid === 3) {   // illuminated capital
      g.beginPath(); g.arc(c, c, 10.5, 0, TAU); g.fillStyle = '#3a1406'; g.fill();
      g.beginPath(); g.arc(c, c, 9.5, 0, TAU); g.fillStyle = '#e8b44a'; g.fill();
      g.beginPath(); g.arc(c, c, 7.5, 0, TAU); g.fillStyle = red; g.fill();
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.beginPath(); g.arc(c + Math.cos(a) * 8.6, c + Math.sin(a) * 8.6, 0.9, 0, TAU); g.fillStyle = '#fff3c0'; g.fill(); }
      drawIcon(g, 'skull', c, c, 10.5);
    } else if (sid === 4) {   // hex sigil
      g.save(); g.shadowColor = '#ff3a5a'; g.shadowBlur = 6;
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; const x = c + Math.cos(a) * 10.5, y = c + Math.sin(a) * 10.5; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath();
      g.fillStyle = '#2a0618'; g.fill(); g.restore();
      g.lineWidth = 1.6; g.strokeStyle = phase2 ? '#ff6a8a' : '#ff3a5a'; g.stroke();
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; const x = c + Math.cos(a) * 7.5, y = c + Math.sin(a) * 7.5; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath();
      g.lineWidth = 0.7; g.strokeStyle = 'rgba(255,140,180,0.7)'; g.stroke();
      drawIcon(g, 'skull', c, c, 11);
    } else if (sid === 5) {   // shield badge with brass rim
      const sh = (k) => { g.beginPath(); g.moveTo(c - 9 * k, c - 8 * k); g.lineTo(c + 9 * k, c - 8 * k); g.lineTo(c + 9 * k, c + 1 * k); g.quadraticCurveTo(c + 7 * k, c + 8 * k, c, c + 11 * k); g.quadraticCurveTo(c - 7 * k, c + 8 * k, c - 9 * k, c + 1 * k); g.closePath(); };
      sh(1.12); g.fillStyle = '#2a1206'; g.fill();
      sh(1.02); const bg = g.createLinearGradient(c - 10, c - 10, c + 10, c + 10); bg.addColorStop(0, '#ffe9a6'); bg.addColorStop(1, '#7c5418'); g.fillStyle = bg; g.fill();
      sh(0.8); g.fillStyle = red; g.fill();
      drawIcon(g, 'skull', c, c + 0.5, 11);
    } else {
      g.beginPath(); g.arc(c, c, 8.5, 0, TAU); g.fillStyle = OUT; g.fill();
      g.beginPath(); g.arc(c, c, 7, 0, TAU); g.fillStyle = red; g.fill();
      drawIcon(g, 'skull', c, c, 11);
    }
  });
}

/** Hero arrow (pointing +x) with an outline; local player bigger + light rim. */
function heroArrowPath(ctx, x, y, ang, col, size, out, local, rim = '#ffffff') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(size * 1.25, 0); ctx.lineTo(-size * 0.8, -size * 0.85); ctx.lineTo(-size * 0.35, 0); ctx.lineTo(-size * 0.8, size * 0.85);
  ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = local ? 3.2 : 2.6; ctx.strokeStyle = out; ctx.stroke();
  ctx.fillStyle = col; ctx.fill();
  if (local) { ctx.lineWidth = 1.1; ctx.strokeStyle = rim; ctx.stroke(); }
  ctx.restore();
}

/** Local hero face medallion (eye-locked portrait in a ring of the player colour + style rim). null while art is missing. */
const MED_R = 9;
function heroMedal(p, col, rim, out) {
  const spr = heroSprite(p) + '_0';
  if (!assets.has(spr)) return null;
  const R = 3, S = (MED_R + 4) * 2, D = S * R;
  return cached('mmmed|' + spr + '|' + col + '|' + rim + '|' + out, D, D, (g) => {
    g.scale(R, R); const c = S / 2;
    g.beginPath(); g.arc(c, c, MED_R + 3, 0, TAU); g.fillStyle = out; g.fill();
    g.beginPath(); g.arc(c, c, MED_R + 2, 0, TAU); g.fillStyle = col; g.fill();
    g.beginPath(); g.arc(c, c, MED_R, 0, TAU); g.fillStyle = '#2a1e30'; g.fill();
    const pt = portrait(spr, { fade: false });
    if (pt) { g.save(); g.beginPath(); g.arc(c, c, MED_R, 0, TAU); g.clip(); const k = MED_R * 2.5; g.drawImage(pt, c - k / 2, c - k / 2 + 1.5, k, k); g.restore(); }
    g.beginPath(); g.arc(c, c, MED_R + 2.6, 0, TAU); g.lineWidth = 0.9; g.strokeStyle = rim; g.stroke();
  });
}

// per-style marker themes
const THEMES = [
  { out: OUT, rim: '#ffffff', foe: () => dot('#ff3b3b', 2.4), elite: () => dot('#ff3b3b', 4, '#ffd23f'), ally: (c) => dot(c, 3), bot: (c) => dot(c, 3.8),
    flagOut: OUT, pole: '#e8dcc0', cam: 'rgba(255,250,236,0.85)', camFill: 'rgba(255,255,255,0.05)', ring: 'rgba(232,220,192,0.3)', obj: 'diamond', objCol: '#ffd86a' },
  { out: '#2b1a0e', rim: '#fff4dc', foe: () => inkDot('#8e1f14', 2.5), elite: () => inkDot('#b0281a', 3.8, '#2b1a0e'), ally: (c) => inkDot(c, 2.8), bot: (c) => dot(c, 3.6, null, '#2b1a0e'),
    flagOut: '#2b1a0e', pole: '#2b1a0e', cam: 'rgba(43,26,14,0.85)', camDash: [4, 3], camFill: 'rgba(255,240,200,0.12)', ring: 'rgba(60,34,14,0.5)', obj: 'x', objCol: '#b0221a' },
  { out: '#2a1606', rim: '#fff0b8', foe: () => gem('#ff4a3a', 2.8), elite: () => gem('#ff4a3a', 4.4, '#ffd23f'), ally: (c) => dot(c, 3, null, '#2a1606'), bot: (c) => dot(c, 3.8, null, '#2a1606'),
    flagOut: '#2a1606', pole: '#ffe9a6', cam: 'rgba(255,236,180,0.85)', camFill: 'rgba(255,230,160,0.06)', ring: 'rgba(255,226,150,0.35)', obj: 'diamond', objCol: '#ffe066' },
  { out: '#3a2010', rim: '#fff4dc', foe: () => dot('#c8302a', 2.4, null, '#3a1a0c'), elite: () => dot('#c8302a', 4, '#d9a440', '#3a1a0c'), ally: (c) => dot(c, 3, null, '#3a1a0c'), bot: (c) => dot(c, 3.8, null, '#3a2010'),
    flagOut: '#3a2010', pole: '#3a2010', cam: 'rgba(74,48,32,0.8)', camFill: 'rgba(255,250,230,0.12)', ring: 'rgba(90,50,24,0.45)', obj: 'star', objCol: '#e8a820' },
  { out: '#050418', rim: '#bff6ff', foe: () => orb('#ff3b6b', 2.4), elite: () => orb('#ff3b6b', 3.6, '#6ff0ff'), ally: (c) => orb(c, 2.6), bot: (c) => orb(c, 3.2),
    flagOut: '#050418', pole: '#a8f4ff', cam: 'rgba(120,240,255,0.95)', camCorners: true, camFill: 'rgba(120,230,255,0.06)', ring: 'rgba(120,230,255,0.35)', obj: 'diamond', objCol: '#6ff0ff', glowObj: true },
  { out: '#1e0e04', rim: '#ffe9a6', foe: () => tack('#e8332a', 3), elite: () => tack('#e8332a', 4.2, '#ffd23f'), ally: (c) => tack(c, 3), bot: (c) => tack(c, 3.8),
    flagOut: '#1e0e04', pole: '#e8dcc0', cam: 'rgba(250,246,236,0.75)', camDash: [5, 2], camFill: 'rgba(255,255,255,0.05)', ring: 'rgba(255,236,190,0.35)', obj: 'diamond', objCol: '#ffcf4a' },
  // 6 bronze war table: gem foes like the golden compass
  { out: '#2a1606', rim: '#fff0b8', foe: () => gem('#ff4a3a', 3), elite: () => gem('#ff4a3a', 4.6, '#ffd23f'), ally: (c) => dot(c, 3.4, null, '#2a1606'), bot: (c) => dot(c, 4, null, '#2a1606'),
    flagOut: '#2a1606', pole: '#ffe9a6', cam: 'rgba(255,236,180,0.85)', camFill: 'rgba(255,230,160,0.06)', ring: 'rgba(255,226,150,0.35)', obj: 'diamond', objCol: '#ffe066' },
];

function alive(e) { return e && !e.dead && !e._killed && !e.removed; }

/** Per-frame animated accent (cheap). */
function liveAccent(ctx, sid, G, X0, Y0, T) {
  if (sid === 2) {   // golden glint orbiting the ring
    const { cx, cy, R } = G.round, a = T * 0.6;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(X0 + cx, Y0 + cy, R + 9, a, a + 0.9); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,248,210,0.22)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(X0 + cx, Y0 + cy, R + 9, a + 0.35, a + 0.75); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,240,0.45)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(X0 + cx, Y0 + cy, R + 9, a + Math.PI, a + Math.PI + 0.5); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,240,190,0.16)'; ctx.stroke();
    ctx.restore();
  } else if (sid === 4) {   // scan sweep across the map
    const M = G.map, p = (T * 0.32) % 1.25;
    if (p < 1) {
      const x = X0 + M.x + p * M.w, y = Y0 + M.y + 1, h = M.h - 2;
      for (let i = 0; i < 6; i++) {   // fading trail: 6 strips
        const x0 = x - (i + 1) * 7;
        if (x0 < X0 + M.x) break;
        ctx.fillStyle = `rgba(110,240,255,${(0.11 - i * 0.017).toFixed(3)})`; ctx.fillRect(x0, y, 7, h);
      }
      ctx.fillStyle = 'rgba(200,255,255,0.6)'; ctx.fillRect(x - 1, y, 1.5, h);
    }
  }
}

function drawObjective(ctx, Th, x, y, T) {
  const k = 1 + 0.18 * Math.sin(T * 5);
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  if (Th.obj === 'x') {
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(43,26,14,0.7)'; ctx.stroke();
    ctx.lineCap = 'round';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(241,226,191,0.9)';
    ctx.beginPath(); ctx.moveTo(-4.5, -4.5); ctx.lineTo(4.5, 4.5); ctx.moveTo(4.5, -4.5); ctx.lineTo(-4.5, 4.5); ctx.stroke();
    ctx.lineWidth = 2.4; ctx.strokeStyle = Th.objCol; ctx.stroke();
  } else if (Th.obj === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3 : 7; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 2.4; ctx.strokeStyle = Th.out; ctx.stroke(); ctx.fillStyle = Th.objCol; ctx.fill();
  } else {
    ctx.rotate(Math.PI / 4 + (Th.glowObj ? T * 1.5 : 0));
    if (Th.glowObj) { ctx.fillStyle = rgba(Th.objCol, 0.25); ctx.fillRect(-8, -8, 16, 16); }
    ctx.fillStyle = Th.out; ctx.fillRect(-5.5, -5.5, 11, 11);
    ctx.fillStyle = Th.objCol; ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ per frame
export function drawMinimap(ctx, world, st, T) {
  const box = minimapRect(world);
  if (st) st.minimapBottom = box ? box.y + box.h : 0;
  if (!box) return;
  const sid = minimapStyle(world), G = GEO[sid], Th = THEMES[sid];
  const arena = world.arena, title = (world.node && world.node.title) || '';
  const L = staticLayer(arena, sid, sid === 3 || sid === 5 || sid === 6 ? title : ''), xf = L.xf;
  const X0 = box.x, Y0 = box.y;
  if (L.c) ctx.drawImage(L.c, X0, Y0, box.w, box.h);
  else { roundRect(ctx, X0, Y0, box.w, box.h, 12); ctx.fillStyle = 'rgba(10,6,16,0.86)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = GOLD; ctx.stroke(); }
  liveAccent(ctx, sid, G, X0, Y0, T);
  const s = xf.s, ox = X0 + xf.ox, oy = Y0 + xf.oy;
  const minX = X0 + xf.ix + 2, maxX = X0 + xf.ix + xf.iw - 2, minY = Y0 + xf.iy + 2, maxY = Y0 + xf.iy + xf.ih - 2;
  const RD = G.round, ccx = RD ? X0 + RD.cx : 0, ccy = RD ? Y0 + RD.cy : 0, cr = RD ? RD.R - 4 : 0;
  // world -> screen, clamped into the map (radially for the round map)
  let px = 0, py = 0;
  const P = (wx, wy) => {
    let x = ox + wx * s, y = oy + wy * s;
    if (RD) { const dx = x - ccx, dy = y - ccy, d = Math.hypot(dx, dy); if (d > cr) { x = ccx + dx * cr / d; y = ccy + dy * cr / d; } }
    else { x = x < minX ? minX : x > maxX ? maxX : x; y = y < minY ? minY : y > maxY ? maxY : y; }
    px = x; py = y;
  };
  const clipMap = () => {
    ctx.beginPath();
    if (RD) ctx.arc(ccx, ccy, RD.R - 1, 0, TAU); else ctx.rect(minX - 2, minY - 2, maxX - minX + 4, maxY - minY + 4);
    ctx.clip();
  };

  // flag zones + flags
  const al = world.altars || [];
  let rings = null, poke = false;
  for (const a of al) {
    if (!a || a.dead) continue;
    let zr = 0;
    try { zr = a.lit && typeof a.radius === 'function' ? a.radius() : 0; } catch (e) { zr = 0; }
    if (!zr && a.zoneR) zr = a.zoneR;
    if (!(zr > 0)) continue;
    const x = ox + a.x * s, y = oy + a.y * s, r = zr * s;
    if (RD ? Math.hypot(x - ccx, y - ccy) + r > RD.R : x - r < minX - 2 || x + r > maxX + 2 || y - r < minY - 2 || y + r > maxY + 2) poke = true;
    (rings || (rings = [])).push(a, x, y, r);
  }
  if (rings) {
    ctx.save();
    if (poke) clipMap();
    for (let i = 0; i < rings.length; i += 4) {
      const a = rings[i];
      ctx.beginPath(); ctx.arc(rings[i + 1], rings[i + 2], rings[i + 3], 0, TAU);
      ctx.lineWidth = a.lit ? 1.4 : 0.8;
      ctx.strokeStyle = a.lit ? rgba(flagColor(a), 0.85) : Th.ring;
      ctx.stroke();
    }
    ctx.restore();
  }
  for (let i = 0; i < al.length; i++) {
    const a = al[i];
    if (!a || a.dead) continue;
    const col = flagColor(a); P(a.x, a.y); const x = px, y = py;
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, TAU); ctx.fillStyle = Th.flagOut; ctx.fill();
    ctx.fillStyle = Th.flagOut; ctx.fillRect(x - 1.6, y - 13, 3.2, 13);
    ctx.fillStyle = Th.pole; ctx.fillRect(x - 0.6, y - 12, 1.2, 12);
    ctx.beginPath(); ctx.moveTo(x + 0.6, y - 12.5); ctx.quadraticCurveTo(x + 5, y - 11.5, x + 10, y - 9.5); ctx.lineTo(x + 0.6, y - 5.5); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.lineWidth = 2; ctx.strokeStyle = Th.flagOut; ctx.stroke();
    ctx.fillStyle = a.lit ? col : '#8a8478'; ctx.fill();
  }

  // objective target (chest / next interact point)
  const o = world.objective;
  const tg = o && !o.complete && o.target;
  if (tg && typeof tg.x === 'number') { P(tg.x, tg.y); drawObjective(ctx, Th, px, py, T); }

  // camera view rect
  const cam = world.camera;
  if (cam && typeof cam.viewRect === 'function') {
    const v = cam.viewRect(0);
    let x0, y0, x1, y1;
    if (RD) { x0 = ox + v.x * s; y0 = oy + v.y * s; x1 = ox + (v.x + v.w) * s; y1 = oy + (v.y + v.h) * s; }
    else { x0 = Math.max(minX, Math.min(maxX, ox + v.x * s)); y0 = Math.max(minY, Math.min(maxY, oy + v.y * s)); x1 = Math.max(minX, Math.min(maxX, ox + (v.x + v.w) * s)); y1 = Math.max(minY, Math.min(maxY, oy + (v.y + v.h) * s)); }
    if (x1 - x0 > 2 && y1 - y0 > 2) {
      ctx.save();
      if (RD) clipMap();
      ctx.fillStyle = Th.camFill; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.lineWidth = 1.4; ctx.strokeStyle = Th.cam;
      if (Th.camCorners) {
        const k = Math.min(12, (x1 - x0) / 3, (y1 - y0) / 3);
        ctx.lineWidth = 1.8; ctx.beginPath();
        ctx.moveTo(x0, y0 + k); ctx.lineTo(x0, y0); ctx.lineTo(x0 + k, y0);
        ctx.moveTo(x1 - k, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + k);
        ctx.moveTo(x1, y1 - k); ctx.lineTo(x1, y1); ctx.lineTo(x1 - k, y1);
        ctx.moveTo(x0 + k, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y1 - k);
        ctx.stroke();
        ctx.lineWidth = 0.6; ctx.strokeStyle = 'rgba(120,240,255,0.3)'; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      } else {
        if (Th.camDash) ctx.setLineDash(Th.camDash);
        ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
        if (Th.camDash) ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  // enemies: foes; elites bigger + ring; bosses = the style's badge (drawn last)
  const foes = world.enemies || [];
  const red = Th.foe(), elite = Th.elite();
  let bosses = null, elites = null;
  for (let i = 0; i < foes.length; i++) {
    const e = foes[i];
    if (!alive(e) || e.hidden) continue;
    if (e.boss) (bosses || (bosses = [])).push(e);
    else if (e.elite) (elites || (elites = [])).push(e);
    else { P(e.x, e.y); blit(ctx, red, px, py); }
  }
  if (elites) for (const e of elites) { P(e.x, e.y); blit(ctx, elite, px, py); }

  // allies: spirits gold, summons teal
  const allies = world.allies || [];
  const spirit = Th.ally('#ffc93a'), summon = Th.ally('#3ad6c8');
  for (const a of allies) if (alive(a) && !a.isTurret) { P(a.x, a.y); blit(ctx, a.isSummon ? summon : spirit, px, py); }

  if (bosses) for (const e of bosses) {
    P(e.x, e.y);
    const k = 1 + 0.1 * Math.sin(T * 6), im = bossBadge(sid, (e.phase || 1) >= 2);
    if (im) { const d = (im.width / 2) * k; ctx.drawImage(im, px - d / 2, py - d / 2, d, d); }
  }

  // heroes: player colour; humans get a facing arrow, bots a dot; the local hero = face medallion + facing nub;
  // downed = grey + red cross
  const ps = world.players || [];
  let local = null;
  for (const p of ps) if (p && !p.isBot && !p.dead) { local = p; break; }
  if (!local) local = ps.find((p) => p && !p.dead) || null;
  for (let pass = 0; pass < 2; pass++) {
    for (const p of ps) {
      if (!p || p.dead) continue;
      const isLocal = p === local;
      if ((pass === 1) !== isLocal) continue;   // local hero drawn last (on top)
      P(p.x, p.y); const x = px, y = py;
      const col = p.downed ? '#7a7480' : p.color || partyColor(p.colorIdx != null ? p.colorIdx : p.slot || 0);
      if (p.downed) {
        blit(ctx, dot('#7a7480', isLocal ? 4.5 : 3.6, null, Th.out), x, y);
        ctx.lineWidth = 1.6; ctx.strokeStyle = '#ff4a4a';
        ctx.beginPath(); ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3); ctx.stroke();
      } else if (!p.isBot || isLocal) {
        const ang = typeof p.aimAngle === 'number' ? p.aimAngle : (p.facing || 1) < 0 ? Math.PI : 0;
        const med = isLocal && sid ? heroMedal(p, col, Th.rim, Th.out) : null;
        if (med) {
          // facing nub outside the medallion, then the face
          const r0 = MED_R + 4.5, ca = Math.cos(ang), sa = Math.sin(ang);
          ctx.beginPath();
          ctx.moveTo(x + ca * (r0 + 6), y + sa * (r0 + 6));
          ctx.lineTo(x + ca * r0 - sa * 4.5, y + sa * r0 + ca * 4.5);
          ctx.lineTo(x + ca * r0 + sa * 4.5, y + sa * r0 - ca * 4.5); ctx.closePath();
          ctx.lineJoin = 'round'; ctx.lineWidth = 2.4; ctx.strokeStyle = Th.out; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
          ctx.beginPath(); ctx.arc(x, y, MED_R + 6 + 1.5 * Math.sin(T * 4), 0, TAU); ctx.lineWidth = 1; ctx.strokeStyle = rgba(Th.rim, 0.45); ctx.stroke();
          const d = med.width / 3; ctx.drawImage(med, x - d / 2, y - d / 2, d, d);
        } else {
          if (isLocal) { ctx.beginPath(); ctx.arc(x, y, 9 + 1.5 * Math.sin(T * 4), 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill(); }
          heroArrowPath(ctx, x, y, ang, col, isLocal ? 6.5 : 4.6, Th.out, isLocal, Th.rim);
        }
      } else {
        blit(ctx, Th.bot(col), x, y);
      }
    }
  }
}
