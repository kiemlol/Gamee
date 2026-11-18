// World camera: follows the centroid of the heroes, zooms out to keep everyone on screen,
// clamps to the arena view rect, trauma-style shake, cinematic focus.
import { W, H } from './engine.js';
import { clamp, damp } from './math.js';

// NO SHAKE (user 2026-11-01: "ลองปิดการสั่นของ สกิลหน่อย ไม่ให้มันสั่นจอหรือดูสั่นๆ มันดูกระตุก"): screen shake and camera kicks are off for
// everything (skills, bosses, hits); set false to bring them back (settings.shake still works on top).
export const NO_SHAKE = true;

export class Camera {
  constructor(game = null) {
    this.game = game;
    this.x = W / 2; this.y = H / 2; this.zoom = 1;
    this.baseZoom = 1;        // max zoom (1 = world px == screen px)
    this.minZoom = 0.72;
    this.margin = 220;
    this.lerp = 6;
    this.shakeAmt = 0; this.shakeT = 0; this.shakeDur = 0;
    this.sx = 0; this.sy = 0;  // current shake offset
    this.kickX = 0; this.kickY = 0;
    this.focus = null;         // {x, y, zoom, t, dur}
    this.snapNext = true;
    this._v = { x: 0, y: 0, w: W, h: H };
  }
  /** Add screen shake (amount in px). Respects settings.shake. */
  shake(amount, dur = 0.25) {
    if (NO_SHAKE) return;
    if (this.game && this.game.settings && this.game.settings.shake === false) return;
    if (amount >= this.shakeAmt * (this.shakeT / Math.max(1e-3, this.shakeDur))) {
      this.shakeAmt = amount; this.shakeDur = dur; this.shakeT = dur;
    }
  }
  /** Directional punch (e.g. toward a heavy hit). */
  kick(dx, dy, amount = 10) {
    if (NO_SHAKE) return;
    if (this.game && this.game.settings && this.game.settings.shake === false) return;
    const l = Math.hypot(dx, dy) || 1;
    this.kickX += dx / l * amount; this.kickY += dy / l * amount;
  }
  /** Cinematic: look at (x,y) for dur seconds (boss intro). */
  lookAt(x, y, { zoom = 1, dur = 2 } = {}) { this.focus = { x, y, zoom, t: 0, dur }; }
  clearFocus() { this.focus = null; }
  /** Jump to targets without smoothing on the next update. */
  snap() { this.snapNext = true; }

  update(dt, targets = [], bounds = null) {
    let tx = this.x, ty = this.y, tz = this.baseZoom;
    if (this.focus) {
      const f = this.focus;
      f.t += dt;
      tx = f.target ? f.target.x : f.x; ty = f.target ? f.target.y - 80 : f.y; tz = f.zoom;
      if (f.t >= f.dur) this.focus = null;
    } else if (targets.length) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, sx = 0, sy = 0;
      for (const t of targets) {
        sx += t.x; sy += t.y - 50;
        if (t.x < minX) minX = t.x; if (t.x > maxX) maxX = t.x;
        if (t.y - 60 < minY) minY = t.y - 60; if (t.y > maxY) maxY = t.y;
      }
      tx = (minX + maxX) / 2 * 0.5 + sx / targets.length * 0.5;
      ty = (minY + maxY) / 2 * 0.5 + sy / targets.length * 0.5;
      const needW = (maxX - minX) + this.margin * 2, needH = (maxY - minY) + this.margin * 2;
      tz = clamp(Math.min(W / needW, H / needH, this.baseZoom), this.minZoom, this.baseZoom);
      if (this.fixY != null) ty = this.fixY;   // BATTLE TEST side view: the camera height is fixed (sky + field always in frame)
    }
    // clamp zoom so the view never exceeds bounds
    if (bounds) tz = Math.max(tz, W / bounds.w, H / bounds.h);
    const k = this.snapNext ? 1 : damp(this.lerp, dt);
    const kz = this.snapNext ? 1 : damp(this.lerp * 0.5, dt);
    this.snapNext = false;
    this.zoom += (tz - this.zoom) * kz;
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    if (bounds) {
      const hw = W / 2 / this.zoom, hh = H / 2 / this.zoom;
      if (bounds.w <= hw * 2) this.x = bounds.x + bounds.w / 2; else this.x = clamp(this.x, bounds.x + hw, bounds.x + bounds.w - hw);
      if (bounds.h <= hh * 2) this.y = bounds.y + bounds.h / 2; else this.y = clamp(this.y, bounds.y + hh, bounds.y + bounds.h - hh);
    }
    // shake
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const p = Math.max(0, this.shakeT / this.shakeDur);
      const a = this.shakeAmt * p * p;
      this.sx = (Math.random() * 2 - 1) * a; this.sy = (Math.random() * 2 - 1) * a;
    } else { this.sx = 0; this.sy = 0; this.shakeAmt = 0; }
    this.kickX *= Math.exp(-14 * dt); this.kickY *= Math.exp(-14 * dt);
  }
  /** Push the world transform (call reset() after). */
  apply(ctx) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.x + this.sx + this.kickX, -this.y + this.sy + this.kickY);
  }
  reset(ctx) { ctx.restore(); }
  toScreen(x, y) {
    return { x: (x - this.x + this.sx + this.kickX) * this.zoom + W / 2, y: (y - this.y + this.sy + this.kickY) * this.zoom + H / 2 };
  }
  toWorld(sx, sy) {
    return { x: (sx - W / 2) / this.zoom + this.x - this.sx - this.kickX, y: (sy - H / 2) / this.zoom + this.y - this.sy - this.kickY };
  }
  /** Visible world rect {x,y,w,h} (reused object). */
  viewRect(pad = 0) {
    const w = W / this.zoom, h = H / this.zoom;
    const v = this._v;
    v.x = this.x - w / 2 - pad; v.y = this.y - h / 2 - pad; v.w = w + pad * 2; v.h = h + pad * 2;
    return v;
  }
  onScreen(x, y, pad = 0) {
    const w = W / this.zoom / 2 + pad, h = H / this.zoom / 2 + pad;
    return Math.abs(x - this.x) < w && Math.abs(y - this.y) < h;
  }
}
