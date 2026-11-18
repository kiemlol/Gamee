// THE PAINTED HAN NOTICE BOARD FRAME (assets/img/ui/notice_board.png, user 2026-11-01 pick 1), shared by the Notice Board
// (scenes/leaderboard.js) and the Prison (scenes/prison.js, user 2026-11-01: "หน้า prison ให้ออกแบบใหม่ ให้เข้ากับหน้าอื่นๆ").
import { assets } from '../core/assets.js';

// The painted Han notice board (user 2026-11-01 pick 1). Fix 2026-11-01 (user: "ภาพมันโดนยืด ไม่สวย ทำขนาดให้มันพอดีหน่อย"): no more
// 9-slice stretch of the ornaments - the art keeps ONE scale and grows only through PLAIN bands that are REPEATED (two columns of
// roof tiles / plain beams / paper, one row of plain pillar / paper); the page content (tabs + sheet, designed in the old 1620 x 780 box)
// is scaled down a little into the painted paper (layout(): c, ox, oy; the pointer is mapped the same way, contentPtr).
export const BOARD_ART = { id: 'ui/notice_board', W: 1648, H: 924, s: 0.98, cols: [[460, 600], [1040, 1180]], rows: [[500, 560]], paper: { x: 200, y: 212, r: 1450, b: 760 },
  dest: { w: 1900, h: 1076 } };
export const CONTENT = { x: 165, y: 196, w: 1590, h: 770 };   // the design box of the tabs + sheet (old layout coordinates)
export function boardLayout() {
  const A = BOARD_ART, s = A.s;
  const ew = A.dest.w / s - A.W, eh = A.dest.h / s - A.H;   // extra source px to add through the bands
  const bx = (1920 - A.dest.w) / 2, by = 1080 - A.dest.h - 2;
  const segs = (n, bands, extra) => {   // [[s0, s1, len (source-scale), band?]]
    const out = []; let x = 0;
    const per = extra / bands.length;
    for (const [a, b] of bands) { if (a > x) out.push([x, a, a - x, false]); out.push([a, b, b - a + per, true]); x = b; }
    if (x < n) out.push([x, n, n - x, false]);
    return out;
  };
  const C = segs(A.W, A.cols, ew), R = segs(A.H, A.rows, eh);
  const P = A.paper, px = bx + P.x * s, py = by + P.y * s, pw = (P.r - P.x + ew) * s, ph = (P.b - P.y + eh) * s;
  const m = 14, c = Math.min((pw - 2 * m) / CONTENT.w, (ph - 2 * m) / CONTENT.h);
  const ox = px + (pw - CONTENT.w * c) / 2 - CONTENT.x * c, oy = py + m - CONTENT.y * c;
  return { s, bx, by, C, R, paper: { x: px, y: py, w: pw, h: ph }, c, ox, oy };
}
export const LAYOUT = boardLayout();
export function drawBoardArt(ctx) {
  const A = BOARD_ART, img = assets.img(A.id), L = LAYOUT, s = L.s;
  let dy = L.by;
  for (const [sy0, sy1, hl, bandY] of L.R) {
    let dx = L.bx;
    for (const [sx0, sx1, wl, bandX] of L.C) {
      // a plain band is REPEATED (tiled) to its length, never stretched; the rest is drawn 1:1 (x s)
      for (let ty = 0; ty < hl - 0.5; ty += sy1 - sy0) {
        const th = Math.min(sy1 - sy0, hl - ty);
        for (let tx = 0; tx < wl - 0.5; tx += sx1 - sx0) {
          const tw = Math.min(sx1 - sx0, wl - tx);
          ctx.drawImage(img, sx0, sy0, tw, th, dx + tx * s, dy + ty * s, tw * s + 0.6, th * s + 0.6);
        }
        if (!bandY) break;
      }
      dx += wl * s;
      void bandX;
    }
    dy += hl * s;
  }
}
/** Pointer in the content's own coordinates (the tabs / sheet are drawn scaled by LAYOUT.c). */
export function contentPtr(p) {
  const L = LAYOUT, x = (p.x - L.ox) / L.c, y = (p.y - L.oy) / L.c;
  return { x, y, click: p.click, moved: p.moved, in: (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h };
}
