// Small shared widgets for the online screens (account / PVP lobby / leaderboard online tabs): pill buttons,
// shield badge with countdown, Star Score badge, item chips. English labels only.
import { text, roundRect, glow } from '../core/render.js';
import { icon } from './screens_ui.js';
import { assets } from '../core/assets.js';
import { itemName, itemIcon, entryRarity } from '../data/items.js';
import { fmtMs } from '../game/online.js';

export const SUN_COL = '#ffb22e';
export const SHIELD_COL = '#7fd4ff';

/** Rounded button; r = {x,y,w,h}. opts {hot, color, disabled, size, dark}. */
export function pill(ctx, r, label, opts = {}) {
  const col = opts.color || '#2e9447', hot = !!opts.hot && !opts.disabled;
  ctx.save();
  if (opts.disabled) ctx.globalAlpha *= 0.45;
  if (hot) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.7, col, 0.35);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, r.x + 2, r.y + 5, r.w, r.h, Math.min(22, r.h / 2)); ctx.fill();
  ctx.fillStyle = hot ? lighten(col) : col; roundRect(ctx, r.x, r.y, r.w, r.h, Math.min(22, r.h / 2)); ctx.fill();
  ctx.lineWidth = hot ? 4 : 3; ctx.strokeStyle = hot ? '#fff6d0' : 'rgba(20,10,6,0.85)'; ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: opts.size || Math.min(34, r.h * 0.46), font: 'body', weight: 800, color: '#fffbe6', stroke: '#1a0d06', sw: 5, maxWidth: r.w - 20 });
  ctx.restore();
}
function lighten(c) {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return c;
  const n = parseInt(m[1], 16), f = (v) => Math.min(255, Math.round(v + (255 - v) * 0.25));
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
/** Shield glyph (anti-sneak-attack protection), optional countdown text to its right. */
export function shieldBadge(ctx, x, y, size, ms, opts = {}) {
  ctx.save();
  glow(ctx, x, y, size * 1.1, SHIELD_COL, 0.35);
  const s = size / 2;
  ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.86, y - s * 0.6); ctx.lineTo(x + s * 0.78, y + s * 0.15);
  ctx.quadraticCurveTo(x + s * 0.5, y + s * 0.78, x, y + s); ctx.quadraticCurveTo(x - s * 0.5, y + s * 0.78, x - s * 0.78, y + s * 0.15); ctx.lineTo(x - s * 0.86, y - s * 0.6); ctx.closePath();
  ctx.fillStyle = '#2a7fc0'; ctx.fill(); ctx.lineWidth = Math.max(2, size * 0.08); ctx.strokeStyle = '#0a2440'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - s * 0.7); ctx.lineTo(x, y + s * 0.7); ctx.moveTo(x - s * 0.5, y - s * 0.15); ctx.lineTo(x + s * 0.5, y - s * 0.15);
  ctx.strokeStyle = '#d8f2ff'; ctx.lineWidth = Math.max(2, size * 0.1); ctx.stroke();
  if (ms != null) text(ctx, fmtMs(ms), x + size * 0.7, y + 1, { size: opts.textSize || size * 0.62, font: 'body', weight: 800, color: opts.color || SHIELD_COL, stroke: '#0a1420', sw: opts.sw != null ? opts.sw : 4, align: 'left' });
  ctx.restore();
}
/** Star Score badge (the PvP ladder score; named "Sun Score" before 2026-10-20 - the export name is kept). */
export function sunIcon(ctx, x, y, r) {
  ctx.save();
  glow(ctx, x, y, r * 2.2, SUN_COL, 0.4);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.55 : r * 1.35;
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffc531'; ctx.fill(); ctx.lineWidth = Math.max(2, r * 0.18); ctx.lineJoin = 'round'; ctx.strokeStyle = '#6a3a06'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.22, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,250,200,0.8)'; ctx.fill();
  ctx.restore();
}
/** One item entry as a chip (icon + "Name xN"). Returns the width used. */
export function itemChip(ctx, e, x, y, opts = {}) {
  const size = opts.size || 40, name = `${itemName(e)}${e.n > 1 ? ' x' + e.n : ''}`;
  const rc = entryRarity ? entryRarity(e) : null;
  ctx.save();
  ctx.fillStyle = 'rgba(10,6,14,0.7)'; roundRect(ctx, x, y - size / 2 - 6, size + 16 + Math.min(300, name.length * 13), size + 12, 10); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = (rc && rc.color) || 'rgba(255,240,210,0.4)'; ctx.stroke();
  icon(ctx, itemIcon(e), x + 8 + size / 2, y, size, 'star', '#ffd23f');
  text(ctx, name, x + size + 16, y + 1, { size: opts.textSize || 22, font: 'body', weight: 800, color: '#fff3d8', stroke: '#140a10', sw: 4, align: 'left', maxWidth: 300 });
  ctx.restore();
  return size + 26 + Math.min(300, name.length * 13);
}
/** Presence dot (PVP rows): 'online' green, 'battle' orange (pulsing), anything else grey (offline). */
export const STATUS_COL = { online: '#5ae06a', battle: '#ff8a3a', offline: '#8a8478', searching: '#ffd23f' };
export const STATUS_LABEL = { online: 'Online', battle: 'In battle', offline: 'Offline', searching: 'Searching' };
export function statusDot(ctx, x, y, status, r = 7, t = 0) {
  const col = STATUS_COL[status] || STATUS_COL.offline;
  ctx.save();
  if (status === 'battle' || status === 'searching') glow(ctx, x, y, r * (2.6 + Math.sin(t * 6) * 0.6), col, 0.45);
  else if (status === 'online') glow(ctx, x, y, r * 2.2, col, 0.3);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.35); ctx.strokeStyle = '#140a10'; ctx.stroke();
  ctx.restore();
}
/** Small "BOT" tag (server bot players, server/bots.mjs), centred on x, y. */
export function botTag(ctx, x, y, h = 16) {
  const w = h * 2.3;
  ctx.save();
  ctx.fillStyle = '#4a5a8a'; roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#140a10'; ctx.stroke();
  text(ctx, 'BOT', x, y + 1, { size: h * 0.72, font: 'body', weight: 800, color: '#e8f0ff', sw: 0 });
  ctx.restore();
}

// ------------------------------------------------------------------ PVP v2 screen widgets
/** PVP icons: assets/img/icons/pvp/<key>.png (Codex sheet), else an existing game icon, else a glyph. */
const PVP_ICON_FB = { search: ['icons/sword', 'sword'], replay: ['icons/hourglass', 'hourglass'], revenge: ['icons/skull', 'skull'], history: ['icons/codex', 'eye'],
  defense: ['icons/quest_shield', 'shield'], team: ['icons/party', 'heart'], rules: ['icons/codex', 'eye'], vs: ['icons/hub/pvp_v1', 'sword'],
  leaderboard: ['icons/trophy', 'sun'], back: [null, 'minus'], account: ['icons/hub/adventurers_0', 'heart'], top: ['icons/trophy', 'sun'], timer: ['icons/hourglass', 'hourglass'] };
export function pvpIcon(ctx, key, x, y, size, opts = {}) {
  if (key === 'back' && !assets.has('icons/pvp/back')) {   // drawn arrow
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(size * 0.3, 0); ctx.lineTo(-size * 0.3, 0); ctx.moveTo(-size * 0.05, -size * 0.27); ctx.lineTo(-size * 0.32, 0); ctx.lineTo(-size * 0.05, size * 0.27);
    ctx.lineWidth = size * 0.2; ctx.strokeStyle = '#2a1206'; ctx.stroke();
    ctx.lineWidth = size * 0.11; ctx.strokeStyle = '#fff3dc'; ctx.stroke();
    ctx.restore(); return;
  }
  const mine = 'icons/pvp/' + key, fb = PVP_ICON_FB[key] || [null, 'sun'];
  icon(ctx, assets.has(mine) ? mine : fb[0], x, y, size, fb[1], opts.color || '#ffe08a', opts);
}
/** Big styled button: bevelled gradient slab, round icon socket on the left, label (+ small sub line / key chip). */
export function iconButton(ctx, r, label, key, opts = {}) {
  const col = opts.color || '#2e9447', hot = !!opts.hot && !opts.disabled, sel = !!opts.sel;
  const lift = hot ? -3 : 0;
  ctx.save();
  if (opts.disabled) ctx.globalAlpha *= 0.45;
  if (hot || sel) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.75, col, hot ? 0.45 : 0.3);
  const rad = Math.min(24, r.h / 2.4);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, r.x + 3, r.y + 7, r.w, r.h, rad); ctx.fill();
  let g = col;
  try { g = ctx.createLinearGradient(0, r.y + lift, 0, r.y + r.h + lift); g.addColorStop(0, lighten(col)); g.addColorStop(0.55, col); g.addColorStop(1, darken(col)); } catch (e) { g = col; }
  ctx.fillStyle = g; roundRect(ctx, r.x, r.y + lift, r.w, r.h, rad); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; roundRect(ctx, r.x + 6, r.y + lift + 4, r.w - 12, r.h * 0.38, rad * 0.7); ctx.fill();
  ctx.lineWidth = hot || sel ? 4 : 3; ctx.strokeStyle = hot || sel ? '#fff6d0' : '#1a0d06'; roundRect(ctx, r.x, r.y + lift, r.w, r.h, rad); ctx.stroke();
  let tx = r.x + r.w / 2, maxW = r.w - 24;
  if (key) {
    const s = Math.min(r.h - 14, opts.iconSize || r.h * 0.78), cx = r.x + 10 + s / 2, cy = r.y + lift + r.h / 2;
    ctx.beginPath(); ctx.arc(cx, cy, s / 2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(20,10,6,0.45)'; ctx.fill();
    pvpIcon(ctx, key, cx, cy, s * 0.92);
    tx = r.x + 16 + s + (r.w - 26 - s) / 2; maxW = r.w - s - 34;
  }
  const size = opts.size || Math.min(34, r.h * 0.42);
  const ly = opts.sub ? r.y + lift + r.h * 0.4 : r.y + lift + r.h / 2 + 1;
  text(ctx, label, tx, ly, { size, font: opts.font || 'display', color: '#fffbe6', stroke: '#1a0d06', sw: Math.max(4, size * 0.16), maxWidth: maxW });
  if (opts.sub) text(ctx, opts.sub, tx, r.y + lift + r.h * 0.74, { size: Math.max(15, size * 0.52), font: 'body', weight: 800, color: '#fff0c8', stroke: '#1a0d06', sw: 3, maxWidth: maxW });
  if (opts.keyTok) {
    const kw = 14 + String(opts.keyTok).length * 11;
    const kx = r.x + r.w - kw + 6, ky = r.y + lift - 12;   // key chip pinned on the top-right corner
    ctx.fillStyle = '#ffd36b'; roundRect(ctx, kx, ky, kw, 26, 7); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#2a1606'; ctx.stroke();
    text(ctx, opts.keyTok, kx + kw / 2, ky + 14, { size: 17, font: 'body', weight: 800, color: '#2a1606', sw: 0 });
  }
  ctx.restore();
}
function darken(c) {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return c;
  const n = parseInt(m[1], 16), f = (v) => Math.round(v * 0.62);
  return '#' + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
/** Star Score tier emblem: Bronze < 800 <= Silver < 1300 <= Gold < 2200 <= Platinum < 4000 <= Diamond. */
export const TIERS = [
  { id: 'bronze', name: 'Bronze', min: 0, col: '#d08a4a' }, { id: 'silver', name: 'Silver', min: 800, col: '#cfd8e4' }, { id: 'gold', name: 'Gold', min: 1300, col: '#ffd23f' },
  { id: 'platinum', name: 'Platinum', min: 2200, col: '#7ff0e0' }, { id: 'diamond', name: 'Diamond', min: 4000, col: '#a8c8ff' },
];
export function tierOf(score) { let t = TIERS[0]; for (const x of TIERS) if ((score || 0) >= x.min) t = x; return t; }
export function rankEmblem(ctx, score, x, y, size, t = 0) {
  const tr = tierOf(score);
  glow(ctx, x, y, size * 0.95, tr.col, 0.35 + Math.sin(t * 2) * 0.06);
  icon(ctx, 'icons/rank_' + tr.id, x, y, size, 'shield', tr.col);
  return tr;
}
/** Ornate panel: dark body, gold rim + studs, red header ribbon with a title (+ optional icon). */
export function framePanel(ctx, x, y, w, h, title, opts = {}) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, x + 4, y + 8, w, h, 20); ctx.fill();
  let g = 'rgba(28,18,30,0.94)';
  try { g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(46,30,40,0.95)'); g.addColorStop(1, 'rgba(18,11,20,0.95)'); } catch (e) { g = 'rgba(28,18,30,0.94)'; }
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = opts.rim || '#b8862e'; ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,220,150,0.25)'; roundRect(ctx, x + 7, y + 7, w - 14, h - 14, 15); ctx.stroke();
  for (const [cx, cy] of [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fillStyle = '#e8b84a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#4a2a08'; ctx.stroke();
  }
  if (title) {
    const tw = Math.min(w - 60, opts.ribbonW || Math.max(220, title.length * 17 + (opts.icon ? 80 : 40))), rx = x + w / 2 - tw / 2, ry = y - 22;
    ctx.fillStyle = '#5a1e14';
    ctx.beginPath(); ctx.moveTo(rx - 18, ry + 6); ctx.lineTo(rx, ry + 22); ctx.lineTo(rx - 18, ry + 38); ctx.lineTo(rx + 10, ry + 38); ctx.lineTo(rx + 10, ry + 6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(rx + tw + 18, ry + 6); ctx.lineTo(rx + tw, ry + 22); ctx.lineTo(rx + tw + 18, ry + 38); ctx.lineTo(rx + tw - 10, ry + 38); ctx.lineTo(rx + tw - 10, ry + 6); ctx.fill();
    let rg = '#a83a22';
    try { rg = ctx.createLinearGradient(0, ry, 0, ry + 44); rg.addColorStop(0, '#d0563a'); rg.addColorStop(1, '#8a2a18'); } catch (e) { rg = '#a83a22'; }
    ctx.fillStyle = rg; roundRect(ctx, rx, ry, tw, 44, 10); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#f0c060'; ctx.stroke();
    let tx = x + w / 2;
    if (opts.icon) { pvpIcon(ctx, opts.icon, rx + 26, ry + 22, 44); tx += 18; }
    text(ctx, title, tx, ry + 23, { size: 26, font: 'display', color: '#fff3d0', stroke: '#3a0e06', sw: 5, maxWidth: tw - (opts.icon ? 74 : 30) });
  }
  ctx.restore();
}
/** WIN / LOSE / DRAW stamp. */
export function resultStamp(ctx, result, x, y, size = 22) {
  const win = result === 'win', nc = result !== 'win' && result !== 'lose';
  const col = nc ? '#8a8478' : win ? '#2e9447' : '#b8281c';
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.08);
  ctx.fillStyle = col; roundRect(ctx, -size * 1.9, -size * 0.72, size * 3.8, size * 1.44, 8); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#140a10'; ctx.stroke();
  text(ctx, nc ? 'DRAW' : win ? 'WIN' : 'LOSE', 0, 1, { size, font: 'display', color: '#fffbe6', stroke: '#140a10', sw: 4 });
  ctx.restore();
}
