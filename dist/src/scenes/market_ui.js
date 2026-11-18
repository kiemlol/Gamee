// CENTRAL MARKET drawing helpers (scene: src/scenes/market.js): chips / toggles, price tags, entry tiles (items + pets),
// trader medallions, Penny's head, and the PRICE HISTORY chart (dual-axis Sun / Star lines with a min-max band, the
// "lowest now" guide, gridlines, axes, hover tooltip and a volume histogram underneath).
import { text, glow, roundRect, measure, drawSprite, drawShadow, rgba, shade } from '../core/render.js';
import { assets } from '../core/assets.js';
import { itemTile, goldCoin, starToken, fmtGold } from './hub_ui.js';
import { INK, INK_SOFT } from './screens_ui.js';
import { drawPet } from '../game/pet.js';
import { PETS } from '../data/pets.js';
import { RARITIES } from '../data/items.js';
import { HOUR, keyInfo } from '../data/market.js';

export const SUN_COL = '#ffc531', STAR_COL = '#b77cff', TEAL = '#2fa89a', TEAL_DARK = '#12463e';
export const RANGES = { '24h': { span: 24 * HOUR, n: 24 }, '7d': { span: 7 * 24 * HOUR, n: 28 }, '30d': { span: 30 * 24 * HOUR, n: 30 } };

/** Currency icon (Sun coin / Star token). */
export function curIcon(ctx, cur, x, y, r) { if (cur === 'star') starToken(ctx, x, y, r * 1.1); else goldCoin(ctx, x, y, r); }
/** Icon + amount, left-aligned at x (or right-aligned with opts.align 'right'). Returns the width. */
export function priceTag(ctx, cur, amount, x, y, opts = {}) {
  const size = opts.size || 24, s = typeof amount === 'string' ? amount : fmtGold(amount);
  const tw = measure(ctx, s, size, 'display'), r = size * 0.42, w = r * 2 + 6 + tw;
  const x0 = opts.align === 'right' ? x - w : opts.align === 'center' ? x - w / 2 : x;
  curIcon(ctx, cur, x0 + r, y, r);
  text(ctx, s, x0 + r * 2 + 6, y + 1, { size, color: opts.color || (cur === 'star' ? '#e6cfff' : '#ffe27a'), stroke: opts.stroke === undefined ? '#2a1406' : opts.stroke, sw: opts.sw != null ? opts.sw : Math.max(3, size * 0.16), align: 'left' });
  return w;
}
/** Rounded pill chip (filters / toggles). opts {on, hot, color, dim, icon(ctx, x, y), size}. Returns nothing. */
export function chip(ctx, label, r, opts = {}) {
  if (!r) return;
  const on = !!opts.on, hot = !!opts.hot;
  ctx.save();
  if (opts.dim) ctx.globalAlpha *= 0.45;
  ctx.fillStyle = on ? (opts.color || '#e8c070') : hot ? 'rgba(90,60,30,0.95)' : 'rgba(30,18,10,0.85)';
  roundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2); ctx.fill();
  ctx.lineWidth = hot ? 3.5 : 2; ctx.strokeStyle = hot ? '#ffd23f' : on ? '#3a2412' : 'rgba(255,220,150,0.35)'; ctx.stroke();
  const iw = opts.icon ? r.h * 0.62 : 0;
  const tw = measure(ctx, label, opts.size || 20, 'body', 800);
  const cx = r.x + r.w / 2 + iw / 2;
  if (opts.icon) opts.icon(ctx, cx - tw / 2 - iw / 2 - 2, r.y + r.h / 2);
  text(ctx, label, cx, r.y + r.h / 2 + 1, { size: opts.size || 20, font: 'body', weight: 800, color: on ? (opts.ink || '#2a1406') : '#f3e3c0', sw: 0, maxWidth: r.w - 12 - iw });
  ctx.restore();
}
/** Width a chip needs for a label. */
export function chipW(ctx, label, size = 20, icon = false) { return measure(ctx, label, size, 'body', 800) + 34 + (icon ? 26 : 0); }
/** Focus ring around a rect. */
export function focusRing(ctx, r, rad = 14) { ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, rad); ctx.stroke(); ctx.restore(); }
/** Small square button with a +/- glyph or text. */
export function smallBtn(ctx, label, r, opts = {}) {
  if (!r) return;
  ctx.save();
  if (opts.dim) ctx.globalAlpha *= 0.4;
  ctx.fillStyle = opts.hot ? '#6a4420' : opts.color || '#3a2412'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
  ctx.lineWidth = opts.hot ? 3 : 2; ctx.strokeStyle = opts.hot ? '#ffd23f' : '#1a0d06'; ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: opts.size || 26, color: '#fff3dc', stroke: '#1a0d06', sw: 3, maxWidth: r.w - 8 });
  ctx.restore();
}
/** Tile for any market entry: equipment / stacks via itemTile, pets drawn on a tile background. */
export function entryTile(ctx, entry, x, y, size, opts = {}) {
  if (entry && entry.hero) {   // a general (user 2026-11-06): its idle art on a tile, framed in its gacha tier colour
    const k = keyInfo('hero:' + entry.hero), col = (k && RARITIES[k.rarity] && RARITIES[k.rarity].color) || RARITIES.rare.color, id = 'heroes/' + entry.hero + '_0';
    itemTile(ctx, null, x, y, size, { sel: opts.sel, bg: '#241c2e' });
    ctx.save();
    roundRect(ctx, x + 3, y + 3, size - 6, size - 6, size * 0.12); ctx.clip();
    glow(ctx, x + size / 2, y + size * 0.6, size * 0.6, col, 0.35);
    if (assets.has(id)) drawSprite(ctx, id, x + size / 2, y + size * 1.02, { h: size * 1.05 });
    ctx.restore();
    ctx.save();
    ctx.lineWidth = opts.sel ? 4 : 3; ctx.strokeStyle = opts.sel ? '#ffd23f' : col; roundRect(ctx, x, y, size, size, size * 0.14); ctx.stroke();
    if (k) text(ctx, k.tier, x + 6, y + size * 0.16, { size: Math.max(12, size * 0.2), color: '#fff8e0', stroke: '#120a08', sw: 4, align: 'left' });
    ctx.restore();
    return;
  }
  if (entry && entry.pet) {
    const pd = PETS[entry.pet] || {};
    itemTile(ctx, null, x, y, size, { sel: opts.sel, bg: '#2e2418' });
    ctx.save();
    glow(ctx, x + size / 2, y + size / 2, size * 0.55, pd.color || '#fff', 0.3);
    drawPet(ctx, entry.pet, x + size / 2, y + size * 0.88, { h: size * 0.72, frame: 0 });
    ctx.lineWidth = opts.sel ? 4 : 2.5; ctx.strokeStyle = opts.sel ? '#ffd23f' : RARITIES.epic.color; roundRect(ctx, x, y, size, size, size * 0.14); ctx.stroke();
    if (opts.count > 1) text(ctx, String(opts.count), x + size - 6, y + size - size * 0.16, { size: Math.max(14, size * 0.24), color: '#fff8e0', stroke: '#120a08', sw: 4, align: 'right' });
    ctx.restore();
    return;
  }
  const e = entry && !entry.base && opts.count ? { id: entry.id, n: opts.count } : entry;
  itemTile(ctx, e, x, y, size, { sel: opts.sel, glowT: opts.t, count: opts.count > 1, faded: opts.faded, fresh: !!opts.fresh });
}
/** Trader medallion: coloured disc + initial (or Penny's head). */
export function traderBadge(ctx, who, color, x, y, r) {
  if (who === 'penny') { pennyHead(ctx, x, y, r); return; }
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y + 2, r + 3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, shade(color || '#8a6a3a', 0.45)); g.addColorStop(1, shade(color || '#8a6a3a', -0.35));
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  const ch = who === 'player' ? '@' : String(who || '?').charAt(0).toUpperCase();
  text(ctx, ch, x, y + 1, { size: r * 1.1, color: '#fff8e0', stroke: '#1a0d06', sw: 3 });
  ctx.restore();
}
/** Penny's head in a teal ring (npcs/penny_0 cropped). */
export function pennyHead(ctx, x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y + 2, r + 4, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#cfeee6'; ctx.fill();
  ctx.save(); ctx.clip();
  if (assets.has('npcs/penny_0')) drawSprite(ctx, 'npcs/penny_0', x + r * 0.08, y + r * 3.05, { h: r * 4.1 });
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.lineWidth = Math.max(2, r * 0.12); ctx.strokeStyle = TEAL; ctx.stroke();
  ctx.restore();
}
/** Full Penny sprite (market scene corner). */
export function drawPenny(ctx, x, feet, h, f = 0, opts = {}) {
  drawShadow(ctx, x, feet, h * 0.2, h * 0.06, 0.4);
  drawSprite(ctx, 'npcs/penny_' + f, x, feet - (opts.hop || 0), { h, flip: !!opts.flip, sy: opts.sy || 1 });
}
/** "5h 20m" / "12m" / "2d 4h" (ms). */
export function fmtLeft(ms) {
  if (ms <= 0) return 'ended';
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d > 0) return `${d}d ${h % 24}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${Math.max(1, m)}m`;
}
/** "3m ago" / "5h ago" / "2d ago". */
export function fmtAgo(ms) {
  const m = Math.floor(Math.max(0, ms) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}
/** Price with up to 1 decimal for small averages (12.4), grouped otherwise. */
export function fmtPrice(v) {
  if (v == null || !isFinite(v)) return '—';
  if (v < 100 && Math.abs(v - Math.round(v)) > 0.05) return v.toFixed(1);
  return fmtGold(Math.round(v));
}

// ------------------------------------------------------------------ price history chart
/**
 * Bucket trades for a range ending at `now`: [{t0, t1, gold:{n, qty, sum, min, max, avg}, star:{...}, vol, volG, volS}]
 */
export function bucketize(trades, range, now) {
  const R = RANGES[range] || RANGES['7d'], step = R.span / R.n, t0 = now - R.span;
  const out = [];
  for (let i = 0; i < R.n; i++) out.push({ t0: t0 + i * step, t1: t0 + (i + 1) * step, gold: null, star: null, vol: 0, volG: 0, volS: 0 });
  for (const x of trades) {
    if (x.t < t0 || x.t > now) continue;
    const b = out[Math.min(R.n - 1, Math.floor((x.t - t0) / step))];
    const c = b[x.cur] || (b[x.cur] = { n: 0, qty: 0, sum: 0, min: Infinity, max: -Infinity, avg: 0, player: 0 });
    c.n++; c.qty += x.qty; c.sum += x.unit * x.qty; c.min = Math.min(c.min, x.unit); c.max = Math.max(c.max, x.unit);
    if (!x.npc) c.player++;
    b.vol += x.qty; if (x.cur === 'star') b.volS += x.qty; else b.volG += x.qty;
  }
  for (const b of out) for (const c of ['gold', 'star']) if (b[c]) b[c].avg = b[c].sum / b[c].qty;
  return out;
}
function niceStep(span, n = 4) {
  const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, raw)))), f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}
function axisOf(buckets, cur, extra) {
  let lo = Infinity, hi = -Infinity;
  for (const b of buckets) { const c = b[cur]; if (!c) continue; lo = Math.min(lo, c.min); hi = Math.max(hi, c.max); }
  if (extra != null) { lo = Math.min(lo, extra); hi = Math.max(hi, extra); }
  if (!isFinite(lo)) return null;
  if (hi - lo < Math.max(1, hi * 0.08)) { const pad = Math.max(1, hi * 0.06); lo -= pad; hi += pad; }
  const step = Math.max(1, niceStep(hi - lo, 4));   // prices are whole tokens
  lo = Math.max(0, Math.floor(lo / step) * step); hi = Math.ceil(hi / step) * step;
  if (hi <= lo) hi = lo + step;
  return { lo, hi, step };
}
function tLabel(t, range) {
  const d = new Date(t);
  if (range === '24h') return `${String(d.getHours()).padStart(2, '0')}:00`;
  if (range === '7d') return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  return `${d.getDate()}/${d.getMonth() + 1}`;
}
function tLong(b, range) {
  const a = new Date(b.t0), z = new Date(b.t1);
  const hh = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = (d) => `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
  if (range === '30d') return day(a);
  return `${day(a)}  ${hh(a)}–${hh(z)}`;
}
/**
 * Draw the chart into rect r {x, y, w, h} (plot + volume strip). opts {range, show:{gold, star}, lowest:{gold, star},
 * hover (bucket index | -1), t, compact}. Returns {plot, vol, step, n} so the scene can map the mouse to a bucket.
 */
export function drawChart(ctx, buckets, r, opts = {}) {
  const range = opts.range || '7d', show = opts.show || { gold: true, star: false };
  const compact = !!opts.compact;
  const volH = compact ? 0 : Math.round(r.h * 0.24), gap = compact ? 0 : 30;
  const axL = 70, axR = show.star && show.gold ? 58 : 18;
  const plot = { x: r.x + axL, y: r.y + 8, w: r.w - axL - axR, h: r.h - volH - gap - (compact ? 8 : 34) };
  const vol = { x: plot.x, y: plot.y + plot.h + gap + 4, w: plot.w, h: volH };
  const n = buckets.length, bw = plot.w / n;
  const xOf = (i) => plot.x + bw * (i + 0.5);
  ctx.save();
  // plot background
  ctx.fillStyle = 'rgba(58,36,18,0.10)'; roundRect(ctx, plot.x, plot.y, plot.w, plot.h, 8); ctx.fill();
  const axG = show.gold ? axisOf(buckets, 'gold', opts.lowest && opts.lowest.gold) : null;
  const axS = show.star ? axisOf(buckets, 'star', opts.lowest && opts.lowest.star) : null;
  const main = axG || axS, mainCur = axG ? 'gold' : 'star';
  const yOf = (ax, v) => plot.y + plot.h - ((v - ax.lo) / (ax.hi - ax.lo)) * plot.h;
  // gridlines + left axis labels
  ctx.font = '700 17px "Alegreya", Georgia, serif';
  if (main) {
    for (let v = main.lo; v <= main.hi + main.step * 0.01; v += main.step) {
      const y = yOf(main, v), edge = v === main.lo || v + main.step > main.hi + main.step * 0.01;
      ctx.fillStyle = 'rgba(90,58,28,0.22)'; ctx.fillRect(plot.x, Math.round(y), plot.w, 1.5);
      if (!compact || edge) text(ctx, fmtPrice(v), plot.x - 10, y, { size: compact ? 15 : 17, font: 'body', weight: 800, color: mainCur === 'star' ? '#7a3ab8' : '#8a5a0a', sw: 0, align: 'right' });
    }
    if (axG && axS) {   // right axis for Star
      for (let v = axS.lo; v <= axS.hi + axS.step * 0.01; v += axS.step) text(ctx, fmtPrice(v), plot.x + plot.w + 8, yOf(axS, v), { size: 16, font: 'body', weight: 800, color: '#7a3ab8', sw: 0, align: 'left' });
    }
  } else {
    text(ctx, 'No sales in this period yet', plot.x + plot.w / 2, plot.y + plot.h / 2, { size: 24, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
  }
  // x labels (every k-th bucket)
  if (!compact) {
    const every = n <= 7 ? 1 : n <= 24 ? (range === '24h' ? 4 : 3) : range === '7d' ? 4 : 5;
    for (let i = 0; i < n; i += every) {
      const xi = range === '7d' ? plot.x + bw * i : xOf(i);
      ctx.fillStyle = 'rgba(90,58,28,0.18)'; ctx.fillRect(Math.round(xi), plot.y, 1, plot.h);
      text(ctx, tLabel(range === '7d' ? buckets[i].t0 + 1 : buckets[i].t0, range), xi, plot.y + plot.h + 16, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
    }
  }
  // series
  const series = (cur, ax, col) => {
    if (!ax) return;
    // min-max band
    ctx.fillStyle = rgba(col, 0.16);
    for (let i = 0; i < n; i++) {
      const c = buckets[i][cur]; if (!c) continue;
      const y1 = yOf(ax, c.max), y2 = yOf(ax, c.min);
      roundRect(ctx, xOf(i) - Math.min(9, bw * 0.32), y1 - 2, Math.min(18, bw * 0.64), Math.max(4, y2 - y1 + 4), 4); ctx.fill();
    }
    // avg line (gaps bridged with a dotted segment)
    let prev = null;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const c = buckets[i][cur]; if (!c) continue;
      const p = { x: xOf(i), y: yOf(ax, c.avg), i };
      if (prev) {
        ctx.setLineDash(p.i - prev.i > 1 ? [4, 6] : []);
        ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = compact ? 5 : 7; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = compact ? 3 : 4; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      prev = p;
    }
    ctx.setLineDash([]);
    for (let i = 0; i < n; i++) {
      const c = buckets[i][cur]; if (!c) continue;
      const x = xOf(i), y = yOf(ax, c.avg), hot = opts.hover === i;
      ctx.beginPath(); ctx.arc(x, y, hot ? 8 : compact ? 3.5 : 5, 0, Math.PI * 2); ctx.fillStyle = c.player ? '#ffffff' : col; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
    }
    // lowest-now guide
    const low = opts.lowest && opts.lowest[cur];
    if (low != null && !compact) {
      const y = yOf(ax, low);
      if (y >= plot.y - 2 && y <= plot.y + plot.h + 2) {
        ctx.setLineDash([10, 7]); ctx.strokeStyle = rgba(cur === 'star' ? '#7a3ab8' : TEAL, 0.9); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(plot.x, y); ctx.lineTo(plot.x + plot.w, y); ctx.stroke(); ctx.setLineDash([]);
        const lab = `lowest now ${fmtGold(low)}`, lw = measure(ctx, lab, 15, 'body', 800) + 14;
        const lx = cur === 'star' && axG ? plot.x + 6 : plot.x + plot.w - lw - 6;
        ctx.fillStyle = cur === 'star' ? '#7a3ab8' : TEAL_DARK; roundRect(ctx, lx, y - 11, lw, 22, 11); ctx.fill();
        text(ctx, lab, lx + lw / 2, y + 1, { size: 15, font: 'body', weight: 800, color: '#fff', sw: 0 });
      }
    }
  };
  series('gold', axG, SUN_COL);
  series('star', axS, STAR_COL);
  // volume histogram
  if (!compact) {
    let vmax = 0;
    for (const b of buckets) vmax = Math.max(vmax, b.vol);
    ctx.fillStyle = 'rgba(58,36,18,0.10)'; roundRect(ctx, vol.x, vol.y, vol.w, vol.h, 6); ctx.fill();
    text(ctx, 'Volume', plot.x - 10, vol.y + vol.h / 2, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
    if (vmax > 0) {
      text(ctx, fmtGold(vmax), vol.x + vol.w + 6, vol.y + 8, { size: 14, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
      for (let i = 0; i < n; i++) {
        const b = buckets[i]; if (!b.vol) continue;
        const bx = plot.x + bw * i + Math.max(1, bw * 0.14), bwid = Math.max(2, bw * 0.72);
        const hg = (b.volG / vmax) * (vol.h - 6), hs = (b.volS / vmax) * (vol.h - 6);
        const hot = opts.hover === i;
        ctx.fillStyle = hot ? '#ffd23f' : rgba(SUN_COL, 0.85); ctx.fillRect(bx, vol.y + vol.h - hg, bwid, hg);
        if (hs > 0) { ctx.fillStyle = hot ? '#e0b8ff' : rgba(STAR_COL, 0.9); ctx.fillRect(bx, vol.y + vol.h - hg - hs, bwid, hs); }
      }
    }
  }
  // hover guide + tooltip
  const hi = opts.hover;
  if (hi != null && hi >= 0 && hi < n && !compact) {
    const b = buckets[hi], x = xOf(hi);
    ctx.fillStyle = 'rgba(255,210,63,0.18)'; ctx.fillRect(plot.x + bw * hi, plot.y, bw, plot.h);
    ctx.strokeStyle = 'rgba(42,26,14,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, plot.y); ctx.lineTo(x, vol.y + vol.h); ctx.stroke();
    const lines = [[tLong(b, range), INK, 18]];
    for (const [cur, nm, col] of [['gold', 'Gold', '#8a5a0a'], ['star', 'Star', '#7a3ab8']]) {
      const c = b[cur];
      if (!c || !show[cur]) continue;
      lines.push([`${nm}: avg ${fmtPrice(c.avg)}   (${fmtGold(c.min)} – ${fmtGold(c.max)})`, col, 17]);
      lines.push([`${c.n} sale${c.n === 1 ? '' : 's'} · ${fmtGold(c.qty)} item${c.qty === 1 ? '' : 's'}${c.player ? ` · ${c.player} by adventurers` : ''}`, INK_SOFT, 15]);
    }
    if (lines.length === 1) lines.push(['No sales', INK_SOFT, 16]);
    let tw = 0;
    for (const [s, , sz] of lines) tw = Math.max(tw, measure(ctx, s, sz, 'body', 800));
    const w = tw + 28, h = lines.length * 24 + 16;
    let tx = x + 18;
    if (tx + w > r.x + r.w) tx = x - 18 - w;
    const ty = plot.y + 6;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(ctx, tx + 3, ty + 4, w, h, 12); ctx.fill();
    ctx.fillStyle = '#fff8e6'; roundRect(ctx, tx, ty, w, h, 12); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#3a2412'; ctx.stroke();
    lines.forEach(([s, col, sz], j) => text(ctx, s, tx + 14, ty + 20 + j * 24, { size: sz, font: 'body', weight: 800, color: col, sw: 0, align: 'left' }));
  }
  ctx.restore();
  return { plot, vol, bw, n };
}
export { INK, INK_SOFT, fmtGold };
