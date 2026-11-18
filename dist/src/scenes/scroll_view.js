// Scrolling list viewport (user 2026-10-21: "หน้า heroes ... มีมากเกินไป ทำให้เลื่อนได้ จะได้เห็นทุกตัว"): one helper for the
// hero rosters / pickers that outgrew the screen. Pixel scrolling with a target (st) and a shown value (sy, eased):
//   - mouse wheel (1 notch = `step` px, trackpads smooth), press-and-drag the list (mouse + touch: core/touch.js moves the
//     mouse while a finger is held), the scrollbar thumb (draggable, release anywhere) and its track (click = page),
//   - reveal(top, bottom) keeps a keyboard / pad focus in view, clip() / vis() keep drawing + hit-testing inside the view
//     (cards scrolled out are never clickable), fades + arrows at the edges while more content is above / below.
// Usage per frame: sv.setContent(h); sv.update(dt); ... sv.press(px, py) on a click; while sv.drag: sv.dragStep(mouse).
import { input } from '../core/input.js';
import { roundRect } from '../core/render.js';
import { clamp } from '../core/math.js';

export const DRAG_SLOP = 10;   // px before a press on a card becomes a drag-scroll instead of a pick

export class ScrollView {
  /** view {x, y, w, h} (screen), opts {step: px per wheel notch (deltaY 100), barX, barW} */
  constructor(view, opts = {}) {
    this.view = view; this.step = opts.step || 100; this.barX = opts.barX != null ? opts.barX : view.x + view.w + 6; this.barW = opts.barW || 12;
    this.contentH = 0; this.st = 0; this.sy = 0; this.drag = null;
  }
  setContent(h) { this.contentH = Math.max(0, h); this.st = clamp(this.st, 0, this.max()); this.sy = clamp(this.sy, 0, this.max()); }
  max() { return Math.max(0, this.contentH - this.view.h); }
  scrollTo(y, now = false) { this.st = clamp(y, 0, this.max()); if (now) this.sy = this.st; }
  /** Raw wheel pixels (deltaY; 100 = one notch). */
  wheel(px) { if (px) this.scrollTo(this.st + px * this.step / 100); }
  /** Scroll just enough to show content rows top..bottom (content px). */
  reveal(top, bottom, now = false) {
    if (top < this.st) this.scrollTo(top, now);
    else if (bottom > this.st + this.view.h) this.scrollTo(bottom - this.view.h, now);
    else if (now) this.sy = this.st;
  }
  update(dt) {
    this.sy += (this.st - this.sy) * Math.min(1, dt * 16);
    if (Math.abs(this.st - this.sy) < 0.5) this.sy = this.st;
  }
  /** Screen y of a content y. */
  y(cy) { return this.view.y + cy - Math.round(this.sy); }
  /** Visible part of a SCREEN rect (inside the view), or null when (almost) hidden: the hit area of a scrolled card. */
  vis(r) {
    const V = this.view, y0 = Math.max(r.y, V.y), y1 = Math.min(r.y + r.h, V.y + V.h);
    return y1 - y0 > 4 ? { x: r.x, y: y0, w: r.w, h: y1 - y0 } : null;
  }
  inView(x, y) { const V = this.view; return x >= V.x && x <= V.x + V.w && y >= V.y && y <= V.y + V.h; }
  /** Scrollbar geometry (drawn + hit from the same numbers): null when everything fits. */
  bar() {
    const max = this.max();
    if (max <= 0) return null;
    const V = this.view, x = this.barX, y = V.y, w = this.barW, h = V.h;
    const th = Math.max(48, Math.round(h * h / this.contentH)), ty = y + (h - th) * (clamp(this.sy, 0, max) / max);
    return { x, y, w, h, th, ty, max, hit: { x: x - 8, y, w: w + 16, h } };
  }
  /**
   * A click / tap at press point (px, py). Returns 'bar' (thumb grabbed or paged), 'drag' (press held in the view: a drag
   * starts, `pick` fires on release when it never moved), 'tap' (pressed + released inside one frame: the caller picks now)
   * or null (not ours).
   */
  press(px, py, mouse, pick = null) {
    const sb = this.bar();
    if (sb && px >= sb.hit.x && px <= sb.hit.x + sb.hit.w && py >= sb.hit.y && py <= sb.hit.y + sb.hit.h) {
      if (py >= sb.ty && py <= sb.ty + sb.th) { this.drag = { kind: 'thumb', grab: py - sb.ty }; this.dragStep(mouse); }
      else this.scrollTo(this.st + Math.sign(py - (sb.ty + sb.th / 2)) * this.view.h * 0.85);
      return 'bar';
    }
    if (!this.inView(px, py)) return null;
    if (!input.mouse.down) {
      if (this.max() > 0 && Math.abs(mouse.y - py) > DRAG_SLOP) { this.scrollTo(this.st - (mouse.y - py), true); return 'bar'; }   // a flick between two frames
      return 'tap';
    }
    this.drag = { kind: 'list', y0: py, s0: this.st, moved: false, pick };
    this.dragStep(mouse);
    return 'drag';
  }
  /** While the button / finger is held after press(). Returns the `pick` value on a release without a drag, else null. */
  dragStep(mouse) {
    const d = this.drag;
    if (!d) return null;
    if (d.kind === 'thumb') {
      const sb = this.bar();
      if (!sb) { this.drag = null; return null; }
      this.scrollTo((mouse.y - d.grab - sb.y) / Math.max(1, sb.h - sb.th) * sb.max, true);
    } else {
      const dy = mouse.y - d.y0;
      if (!d.moved && Math.abs(dy) > DRAG_SLOP && this.max() > 0) d.moved = true;
      if (d.moved) this.scrollTo(d.s0 - dy, true);
    }
    if (!input.mouse.down) {   // released (anywhere)
      this.drag = null;
      if (d.kind === 'list' && !d.moved && d.pick != null) return d.pick;
    }
    return null;
  }
  clip(ctx, pad = 0) { const V = this.view; ctx.save(); ctx.beginPath(); ctx.rect(V.x - pad, V.y, V.w + pad * 2, V.h); ctx.clip(); }
  unclip(ctx) { ctx.restore(); }
  /** Edge fades (colour = the panel behind the list) + the scrollbar. */
  drawChrome(ctx, mouse, opts = {}) {
    const V = this.view, max = this.max(), sy = this.sy, fh = opts.fade || 34, col = opts.bg || '20,12,10';
    if (max > 0) {
      if (sy > 1) { const g = ctx.createLinearGradient(0, V.y, 0, V.y + fh); g.addColorStop(0, `rgba(${col},0.92)`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(V.x, V.y, V.w, fh); }
      if (sy < max - 1) { const g = ctx.createLinearGradient(0, V.y + V.h - fh, 0, V.y + V.h); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},0.92)`); ctx.fillStyle = g; ctx.fillRect(V.x, V.y + V.h - fh, V.w, fh); }
    }
    const sb = this.bar();
    if (!sb) return null;
    const hot = (this.drag && this.drag.kind === 'thumb') || (mouse && mouse.x >= sb.hit.x && mouse.x <= sb.hit.x + sb.hit.w && mouse.y >= sb.hit.y && mouse.y <= sb.hit.y + sb.hit.h);
    ctx.fillStyle = 'rgba(16,8,6,0.6)'; roundRect(ctx, sb.x, sb.y, sb.w, sb.h, sb.w / 2); ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,210,140,0.35)'; ctx.stroke();
    ctx.fillStyle = hot ? '#ffc840' : '#e0a020'; roundRect(ctx, sb.x + 1, sb.ty + 1, sb.w - 2, sb.th - 2, (sb.w - 2) / 2); ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#5a3a10'; ctx.stroke();
    return sb;
  }
}
