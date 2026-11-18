// Shared drawing helpers for the camp UI v2 overlays (scenes/mailbox.js, daily_reward.js, quests.js): the dimmed
// backdrop + card with a medallion icon and title, a close (X) button, small buttons, reward tile rows. Not a scene.
import { W, H } from '../core/engine.js';
import { text, glow, roundRect, panel, measure, shade } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { chunky, icon, drawKeys } from './screens_ui.js';
import { itemTile } from './hub_ui.js';
import { GOLD_ID, STAR_ID } from '../data/items.js';

/** Reward {gold, stars, items:[{id,n}]} -> tile entries (currencies first). */
export function rewardEntries(r) {
  if (!r) return [];
  const out = [];
  if (r.gold > 0) out.push({ id: GOLD_ID, n: r.gold });
  if (r.stars > 0) out.push({ id: STAR_ID, n: r.stars });
  for (const e of r.items || []) if (e && e.base) out.push(e); else if (e && e.id) out.push({ id: e.id, n: e.n || 1 });   // gear: the whole piece
  return out;
}
/** A row of reward tiles starting at x (or centred on x with align 'center'). Returns the row width. */
export function rewardRow(ctx, r, x, y, size = 84, opts = {}) {
  const list = rewardEntries(r), gap = opts.gap == null ? 12 : opts.gap;
  const w = list.length ? list.length * size + (list.length - 1) * gap : 0;
  let x0 = opts.align === 'center' ? x - w / 2 : x;
  for (const e of list) { itemTile(ctx, e, x0, y, size, { glowT: opts.t, faded: opts.faded, fresh: false }); plusTag(ctx, e, x0, y, size); x0 += size + gap; }
  return w;
}
/** Open animation factor (0..1) and the backdrop + card. Returns the card rect. */
export function overlayCard(ctx, t, w, h, title, iconId, opts = {}) {
  const k = easeOutBack(clamp(t / 0.28, 0, 1)), a = clamp(t / 0.16, 0, 1) * (opts.alpha == null ? 1 : opts.alpha);
  ctx.globalAlpha = a * 0.74; ctx.fillStyle = '#08040a'; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = a;
  const x = (W - w) / 2, y = (H - h) / 2 + (opts.dy || 20);
  const cx = W / 2, cy = y + h / 2, sc = 0.82 + 0.18 * k;
  ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
  glow(ctx, cx, y + 40, w * 0.45, opts.glow || '#ffd23f', 0.14);
  panel(ctx, x, y, w, h, 'parchment');
  ctx.lineWidth = 5; ctx.strokeStyle = opts.edge || '#c89a4a'; roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 22); ctx.stroke();
  if (iconId) { glow(ctx, x + 70, y + 8, 90, opts.glow || '#ffd23f', 0.35); icon(ctx, iconId, x + 70, y + 10, 104, 'star', '#ffd23f'); }
  chunky(ctx, title, iconId ? x + 136 : x + w / 2, y + 58, 50, { align: iconId ? 'left' : 'center', maxWidth: w - 300 });
  return { x, y, w, h };
}
/** Close (X) button in the card's top-right corner. Returns its rect. */
export function closeButton(ctx, card, hot) {
  const r = { x: card.x + card.w - 74, y: card.y + 18, w: 54, h: 54 };
  ctx.fillStyle = hot ? '#c2361c' : '#7a3a20'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#2a1206'; ctx.stroke();
  ctx.strokeStyle = '#fff3d0'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(r.x + 17, r.y + 17); ctx.lineTo(r.x + r.w - 17, r.y + r.h - 17); ctx.moveTo(r.x + r.w - 17, r.y + 17); ctx.lineTo(r.x + 17, r.y + r.h - 17); ctx.stroke();
  drawKeys(ctx, ['Esc'], r.x - 6, r.y - 4, 16);
  return r;
}
/** Small pill button. opts {hot, disabled, color, key}. Returns the rect. */
export function pillButton(ctx, label, x, y, w, h, opts = {}) {
  const r = { x, y, w, h };
  const col = opts.disabled ? '#8a8276' : opts.color || '#2e9447';
  ctx.save();
  if (opts.hot && !opts.disabled) glow(ctx, x + w / 2, y + h / 2, w * 0.6, col, 0.35);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, x + 2, y + 4, w, h, h / 2); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(col, 0.28)); g.addColorStop(1, col);
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.lineWidth = opts.hot && !opts.disabled ? 4 : 3; ctx.strokeStyle = opts.hot && !opts.disabled ? '#ffd23f' : '#1a0d06'; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size: Math.min(30, h * 0.5), color: opts.disabled ? '#e8e0d0' : '#fffbe8', stroke: '#1a0d06', sw: 4, maxWidth: w - 20 });
  ctx.restore();
  if (opts.key) drawKeys(ctx, [opts.key], x - 6, y - 6, 17);
  return r;
}
export const inRect = (r, x, y) => !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
export function fmtHMS(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
export function fmtDate(ms) { const d = new Date(ms); return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}`; }
export { measure };
/** "+N" upgrade tag on a gear tile (top-left corner). */
export function plusTag(ctx, e, x, y, size) {
  if (!e || !e.base || !(e.plus > 0)) return;
  text(ctx, '+' + e.plus, x + size * 0.08, y + size * 0.2, { size: Math.max(14, size * 0.24), color: '#9dffb0', stroke: '#0a1a0a', sw: 4, align: 'left' });
}
