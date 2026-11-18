// CENTRAL MARKET views: focusable layout (layoutUi -> [{id, r, act, adj, vadj, onFocus, edge, home}]) and rendering of
// every tab, the header (balances, tabs, trader ticker), modals and hints. Scene logic: market.js; widgets: market_ui.js.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, vignette, roundRect, measure, rgba } from '../core/render.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { say, L } from '../core/i18n.js';
import { createCanvas } from '../core/env.js';
import { themeBg } from '../data/hub_themes.js';
import { statLines, RARITIES, itemDef } from '../data/items.js';
import {
  keyInfo, keyName, keyKindLabel, keyEntry, CATEGORIES, RARITY_FILTER, SORTS, DURATIONS, MAX_LISTINGS, FEE_RATE, TRADER_BY_ID,
  MIN_RUNS_TO_SELL, HOUR, feeOf,
  MARKET_CFG,
} from '../data/market.js';
import { screenBg, chunky, cream, ink, hintRow, anyTok, glyph, icon, INK, INK_SOFT } from './screens_ui.js';
import { goldPill, starPill, fmtGold, wrapLines } from './hub_ui.js';
import { isNew } from '../game/newitems.js';   // NEW item tags
import { backButton, pillButton, petLines } from './hub_items.js';
import { chip, chipW, focusRing, smallBtn, entryTile, priceTag, curIcon, traderBadge, pennyHead, fmtLeft, fmtAgo, fmtPrice, drawChart, bucketize, TEAL, TEAL_DARK } from './market_ui.js';
import { T as descT } from './codex_text.js';
import { heroSkills } from '../data/skills.js';
import { TRAITS as DB_TRAITS } from '../data/heroes_db.js';
import { isThai } from '../core/i18n.js';   // descriptions: Thai in Thai mode (labels stay English)

export const TABS = ['browse', 'sell', 'mine', 'mail'];
export const TAB_NAMES = { browse: 'Browse', sell: 'Sell', mine: 'My Listings', mail: 'Mailbox' };
export const BROWSE_ROWS = 8;
export const SELL_GRID = { cols: 8, rows: 5, ts: 92, gx: 24, gy: 42, x: 83, y: 276 };
const LP = { x: 30, y: 192, w: 1010, h: 830 }, RP = { x: 1060, y: 192, w: 830, h: 830 };
const BACK = { x: 1852, y: 56, r: 36 };
const CHART = { x: 1078, y: 500, w: 796, h: 318 };
const ROW = { x: 46, y: 408, w: 978, h: 60, pitch: 66 };
const MROW = { x: 46, y: 262, w: 978, h: 66, pitch: 74 };
const tabRect = (i) => ({ x: 40 + i * 226, y: 114, w: 214, h: 60 });
const RAR_INK = { common: INK, rare: '#1a4a9a', epic: '#6a1aa0', legendary: '#8a5a06', mythic: '#a0102c' };
const CUR_CHIPS = [['both', 'Both'], ['gold', 'Gold'], ['star', 'Star']];

// ==================================================================== layout (focusable elements)
let PROBE = null;
function probeCtx() { if (PROBE === null) { try { const cv = createCanvas(4, 4); PROBE = (cv && cv.getContext && cv.getContext('2d')) || false; } catch (e) { PROBE = false; } } return PROBE || null; }
export function layoutUi(s) {
  const ui = [], tab = TABS[s.tab], c = s.mctx || probeCtx();
  const cw = (label, size = 20, ic = false) => (c ? chipW(c, label, size, ic) : label.length * size * 0.5 + 34 + (ic ? 26 : 0));
  TABS.forEach((t, i) => ui.push({ id: 'tab:' + i, r: tabRect(i), act: () => s.setTab(i) }));
  ui.push({ id: 'back', r: { x: BACK.x - BACK.r, y: BACK.y - BACK.r, w: BACK.r * 2, h: BACK.r * 2 }, act: () => s.leave() });
  if (tab === 'browse') browseUi(s, ui, cw);
  else if (tab === 'sell') sellUi(s, ui, cw);
  else if (tab === 'mine') mineUi(s, ui);
  else mailUi(s, ui);
  return ui;
}
function chartUi(s, ui, cw) {
  if (!s.detail) return;
  let x = 1292;
  for (const r of ['24h', '7d', '30d']) { const w = cw(r) + 6; ui.push({ id: 'range:' + r, r: { x, y: 450, w, h: 42 }, act: () => s.setRange(r) }); x += w + 8; }
  const info = keyInfo(s.detail.key);
  let xr = RP.x + RP.w - 24;
  for (const cur of (info && info.starOk ? ['star', 'gold'] : ['gold'])) {
    const w = cw(cur === 'gold' ? 'Gold' : 'Star', 20, true);
    xr -= w;
    ui.push({ id: 'show:' + cur, r: { x: xr, y: 450, w, h: 42 }, act: () => s.toggleShow(cur) });
    xr -= 8;
  }
  ui.push({ id: 'chart', r: { x: CHART.x + 70, y: CHART.y, w: CHART.w - 90, h: CHART.h - 20 }, adj: (d) => { const n = s.detail.buckets.length; s.hover = clamp((s.hover < 0 ? n - 1 : s.hover + d), 0, n - 1); s.game.audio.sfx('ui_move', { vol: 0.35 }); } });
}
function browseUi(s, ui, cw) {
  ui.push({ id: 'search', r: { x: 50, y: 210, w: 440, h: 52 }, act: () => s.focusField(s.search) });
  let x = 504;
  for (const [id, label] of CUR_CHIPS) { const w = cw(label, 20, id !== 'both'); ui.push({ id: 'cur:' + id, r: { x, y: 212, w, h: 48 }, act: () => s.setQuery({ cur: id }) }); x += w + 6; }
  const sl = 'Sort: ' + SORTS.find((o) => o.id === s.q.sort).name, sw = cw(sl);
  ui.push({ id: 'sort', r: { x: LP.x + LP.w - 16 - sw, y: 212, w: sw, h: 48 }, act: () => { const i = SORTS.findIndex((o) => o.id === s.q.sort); s.setQuery({ sort: SORTS[(i + 1) % SORTS.length].id }); } });
  x = 50;
  for (const cat of CATEGORIES) { const w = cw(cat.name); ui.push({ id: 'cat:' + cat.id, r: { x, y: 276, w, h: 44 }, act: () => s.setQuery({ cat: cat.id }) }); x += w + 8; }
  x = 50;
  for (const rid of RARITY_FILTER) { const lab = rid === 'any' ? 'Any rarity' : RARITIES[rid].name, w = cw(lab); ui.push({ id: 'rar:' + rid, r: { x, y: 330, w, h: 44 }, act: () => s.setQuery({ rarity: rid }) }); x += w + 8; }
  s.res.rows.forEach((L, i) => {
    ui.push({
      id: 'row:' + i, r: { x: ROW.x, y: ROW.y + i * ROW.pitch, w: ROW.w, h: ROW.h }, home: i === s.sel,
      onFocus: () => { s.sel = i; s.buyQty = 1; s.pickDetail(); },
      act: () => { if (s.sel === i) s.tryBuy(); else { s.sel = i; s.buyQty = 1; s.pickDetail(); s.game.audio.sfx('ui_move', { vol: 0.5 }); } },
      edge: (d) => { if (d === 'down' && s.q.page < s.res.pages - 1) s.setQuery({ page: s.q.page + 1 }); if (d === 'up' && s.q.page > 0) s.setQuery({ page: s.q.page - 1 }); },
    });
  });
  ui.push({ id: 'prev', r: { x: 50, y: 962, w: 56, h: 46 }, act: () => { if (s.q.page > 0) s.setQuery({ page: s.q.page - 1 }); } });
  ui.push({ id: 'next', r: { x: 286, y: 962, w: 56, h: 46 }, act: () => { if (s.q.page < s.res.pages - 1) s.setQuery({ page: s.q.page + 1 }); } });
  chartUi(s, ui, cw);
  const L = s.detail && s.detail.listing;
  if (L) {
    const stack = L.qty > 1;
    if (stack) {
      ui.push({ id: 'qty-', r: { x: 1084, y: 922, w: 52, h: 52 }, act: () => { s.buyQty = Math.max(1, s.buyQty - 1); s.game.audio.sfx('ui_move', { vol: 0.5 }); } });
      ui.push({ id: 'qty', r: { x: 1142, y: 922, w: 98, h: 52 }, adj: (d) => { s.buyQty = clamp(s.buyQty + d, 1, L.qty); s.game.audio.sfx('ui_move', { vol: 0.5 }); } });
      ui.push({ id: 'qty+', r: { x: 1246, y: 922, w: 52, h: 52 }, act: () => { s.buyQty = Math.min(L.qty, s.buyQty + 1); s.game.audio.sfx('ui_move', { vol: 0.5 }); } });
      ui.push({ id: 'qmax', r: { x: 1306, y: 922, w: 84, h: 52 }, act: () => { s.buyQty = L.qty; s.game.audio.sfx('ui_move', { vol: 0.5 }); } });
    }
    ui.push({ id: 'buy', r: { x: 1508, y: 910, w: 358, h: 76 }, act: () => s.tryBuy() });
  }
}
function sellUi(s, ui, cw) {
  let x = 50;
  for (const cat of CATEGORIES) {
    const w = cw(cat.name);
    ui.push({ id: 'scat:' + cat.id, r: { x, y: 210, w, h: 44 }, act: () => { s.sq.cat = cat.id; s.sellSel = 0; s.sellScroll = 0; s.form.key = null; s.refreshSells(); s.game.audio.sfx('ui_move', { vol: 0.6 }); } });
    x += w + 8;
  }
  const G = SELL_GRID, n = s.sells.length;
  for (let i = s.sellScroll * G.cols; i < Math.min(n, (s.sellScroll + G.rows) * G.cols); i++) {
    const row = Math.floor(i / G.cols) - s.sellScroll, col = i % G.cols;
    ui.push({
      id: 'cell:' + i, r: { x: G.x + col * (G.ts + G.gx), y: G.y + row * (G.ts + G.gy), w: G.ts, h: G.ts }, home: i === s.sellSel,
      onFocus: () => { s.sellSel = i; s.syncForm(); },
      act: () => { s.sellSel = i; s.syncForm(); s.game.audio.sfx('ui_card', { vol: 0.5 }); },
      edge: (d) => {
        const rows = Math.ceil(n / G.cols);
        if (d === 'down' && s.sellScroll + G.rows < rows) { s.sellScroll++; const j = Math.min(n - 1, i + G.cols); s.sellSel = j; s.focusId = 'cell:' + j; s.syncForm(); }
        if (d === 'up' && s.sellScroll > 0) { s.sellScroll--; const j = Math.max(0, i - G.cols); s.sellSel = j; s.focusId = 'cell:' + j; s.syncForm(); }
      },
    });
  }
  const sel = s.sells[s.sellSel];
  if (!sel) return;
  const f = s.form, bx = 1300;
  if (sel.qty > 1) {
    ui.push({ id: 'fq-', r: { x: bx, y: 342, w: 52, h: 52 }, act: () => { f.qty = Math.max(1, f.qty - 1); s.game.audio.sfx('ui_move', { vol: 0.5 }); } });
    ui.push({ id: 'fq', r: { x: bx + 58, y: 342, w: 120, h: 52 }, adj: (d) => { f.qty = clamp(f.qty + d, 1, sel.qty); s.game.audio.sfx('ui_move', { vol: 0.5 }); } });
    ui.push({ id: 'fq+', r: { x: bx + 184, y: 342, w: 52, h: 52 }, act: () => { f.qty = Math.min(sel.qty, f.qty + 1); s.game.audio.sfx('ui_move', { vol: 0.5 }); } });
    ui.push({ id: 'fqmax', r: { x: bx + 244, y: 342, w: 84, h: 52 }, act: () => { f.qty = sel.qty; s.game.audio.sfx('ui_move', { vol: 0.5 }); } });
  }
  ui.push({ id: 'fp-', r: { x: bx, y: 410, w: 52, h: 52 }, act: () => s.priceStep(-1) });
  ui.push({ id: 'price', r: { x: bx + 58, y: 410, w: 170, h: 52 }, adj: (d) => s.priceStep(d), act: () => s.focusField(s.priceField) });
  ui.push({ id: 'fp+', r: { x: bx + 234, y: 410, w: 52, h: 52 }, act: () => s.priceStep(1) });
  ui.push({ id: 'sug', r: { x: bx + 296, y: 410, w: 270, h: 52 }, act: () => { if (f.sug) { f.unit = f.sug.unit; s.game.audio.sfx('ui_confirm', { vol: 0.5 }); } } });
  const info = keyInfo(sel.key);
  x = bx;
  for (const cur of ['gold', 'star']) {
    const lab = cur === 'gold' ? 'Gold Tokens' : 'Star Tokens', w = cw(lab, 20, true) + 6;
    ui.push({ id: 'fcur:' + cur, r: { x, y: 506, w, h: 46 }, act: () => {
      if (cur === 'star' && !(info && info.starOk)) { s.toast('Only items worth 300+ Gold can be listed for Star Tokens.', '#ffb0a0'); s.game.audio.sfx('ui_back'); return; }
      if (f.cur !== cur) { f.cur = cur; s.applySuggest(true); s.game.audio.sfx('ui_move', { vol: 0.6 }); }
    } });
    x += w + 10;
  }
  x = bx;
  for (const d of DURATIONS) { const w = 96; ui.push({ id: 'dur:' + d, r: { x, y: 566, w, h: 46 }, act: () => { f.durH = d; s.game.audio.sfx('ui_move', { vol: 0.6 }); } }); x += w + 10; }
  ui.push({ id: 'post', r: { x: 1452, y: 924, w: 414, h: 76 }, act: () => s.tryPost() });
}
function mineUi(s, ui) {
  s.mineList.forEach((L, i) => {
    const r = { x: MROW.x, y: MROW.y + i * MROW.pitch, w: MROW.w - 128, h: MROW.h };
    ui.push({ id: 'mrow:' + i, r, home: i === s.mineSel, onFocus: () => { s.mineSel = i; s.pickDetail(); }, act: () => { s.mineSel = i; s.pickDetail(); s.game.audio.sfx('ui_move', { vol: 0.5 }); } });
    ui.push({ id: 'mcancel:' + i, r: { x: MROW.x + MROW.w - 118, y: r.y + 10, w: 112, h: 46 }, act: () => s.tryCancel(L) });
  });
  const c = s.mctx || probeCtx();
  chartUi(s, ui, (label, size = 20, ic = false) => (c ? chipW(c, label, size, ic) : label.length * size * 0.5 + 34 + (ic ? 26 : 0)));
  if (s.detail && s.detail.listing) ui.push({ id: 'dcancel', r: { x: 1508, y: 910, w: 358, h: 76 }, act: () => s.tryCancel(s.detail.listing) });
}
function mailUi(s, ui) {
  ui.push({ id: 'collect', r: { x: 70, y: 640, w: 420, h: 70 }, home: true, act: () => s.collectNow() });
  ui.push({ id: 'recs', r: { x: RP.x + 20, y: 262, w: RP.w - 40, h: 740 }, vadj: (d) => { s.recScroll = clamp(s.recScroll + d, 0, Math.max(0, s.receipts.length - 8)); } });
}

// ==================================================================== render
export function renderMarket(ctx, s) {
  s.mctx = ctx;
  const t = s.t;
  screenBg(ctx, themeBg(s.themeId || 'default', (id) => assets.has(id)), 0.68, { zoom: 1.1, tint: '#08120f' });
  vignette(ctx, 0.42);
  if (!s.p) return;
  const ui = s.ui || [];
  const k = easeOutCubic(clamp(t / 0.3, 0, 1));
  ctx.save(); ctx.globalAlpha = k;
  renderHeader(ctx, s);
  const tab = TABS[s.tab];
  if (tab === 'browse') { renderBrowse(ctx, s); renderDetail(ctx, s, 'browse'); }
  else if (tab === 'sell') { renderSellGrid(ctx, s); renderSellForm(ctx, s); }
  else if (tab === 'mine') { renderMine(ctx, s); renderDetail(ctx, s, 'mine'); }
  else renderMail(ctx, s);
  // focus ring (keyboard / pad; the mouse highlights by hover)
  const fu = ui.find((u) => u.id === s.focusId);
  if (fu && !s.modal && !(s.search && s.search.focused) && !(s.priceField && s.priceField.focused) && fu.id !== 'chart' && fu.id !== 'recs' && !fu.id.startsWith('tab:')) focusRing(ctx, fu.r, fu.id === 'back' ? 40 : 14);
  ctx.restore();
  s.parts.render(ctx);
  if (s.msg) renderToast(ctx, s);
  if (s.modal) renderModal(ctx, s);
  renderHints(ctx, s);
}
const isHot = (s, id) => s.focusId === id && !s.modal;

function renderHeader(ctx, s) {
  const t = s.t, p = s.p;
  panel(ctx, W / 2 - 330, -8, 660, 104, 'wood', { seed: 171 });
  icon(ctx, 'icons/market', W / 2 - 268, 46, 82, 'star', '#ffd23f');
  chunky(ctx, 'CENTRAL MARKET', W / 2 + 30, 46, 54, { gradient: ['#fffbe0', '#8ff0d0'] });
  const sh = s.shake, fl = s.flash;
  const gw = goldPill(ctx, p.gold || 0, 36, 50, { size: 30, shake: sh && sh.cur === 'gold' ? sh.t : 0, t, flash: fl && fl.cur === 'gold' ? fl.t : 0, border: sh && sh.cur === 'gold' ? '#ff6a4a' : undefined });
  starPill(ctx, p.stars || 0, 36 + gw + 14, 50, { size: 30, shake: sh && sh.cur === 'star' ? sh.t : 0, t, flash: fl && fl.cur === 'star' ? fl.t : 0, border: sh && sh.cur === 'star' ? '#ff6a4a' : undefined });
  text(ctx, `${p.name}'s wallet`, 40, 92, { size: 18, font: 'body', weight: 800, italic: true, color: '#cfe8e0', stroke: '#06120f', sw: 4, align: 'left' });
  backButton(ctx, BACK.x, BACK.y, BACK.r, isHot(s, 'back'));
  // tabs
  TABS.forEach((tb, i) => {
    const r = tabRect(i), sel = i === s.tab, hot = isHot(s, 'tab:' + i);
    ctx.save();
    if (sel) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 160, '#8ff0d0', 0.22);
    panel(ctx, r.x, r.y, r.w, r.h, sel ? 'parchment' : 'dark', { seed: 180 + i });
    let label = TAB_NAMES[tb];
    if (tb === 'mine') label += `  ${s.mineList.length}/${MAX_LISTINGS}`;
    if (sel) ink(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 2, 28, { font: 'display', weight: 400, color: '#12463e', maxWidth: r.w - 20 });
    else cream(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 2, 26, { alpha: hot ? 1 : 0.78, maxWidth: r.w - 20 });
    if (hot && !sel) { ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12); ctx.stroke(); }
    if (tb === 'mail' && s.box.length) {
      ctx.fillStyle = '#c2361c'; ctx.beginPath(); ctx.arc(r.x + r.w - 10, r.y + 8, 15, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
      text(ctx, String(Math.min(99, s.box.length)), r.x + r.w - 10, r.y + 9, { size: 17, color: '#fff', sw: 0 });
    }
    ctx.restore();
  });
  renderTicker(ctx, s);
}
/** Market chatter strip: Penny's reactions first, else the latest trader news (speech lines are translated). */
function renderTicker(ctx, s) {
  const r = { x: 958, y: 114, w: 932, h: 60 };
  ctx.save();
  ctx.fillStyle = 'rgba(10,26,22,0.86)'; roundRect(ctx, r.x, r.y, r.w, r.h, 30); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(143,240,208,0.55)'; ctx.stroke();
  let who, name, line, color, speech, to = '';
  const ps = s.pennySay;
  if (ps) {
    const tr = ps.who !== 'penny' ? TRADER_BY_ID[ps.who] : null;
    who = tr ? tr.id : 'penny'; name = tr ? tr.name : L('Jin Bao', 'จินเป่า'); color = tr ? tr.color : TEAL; line = ps.s; speech = true;
  } else if (s.news.length) {
    const n = s.news[s.tick.i % s.news.length], tr = TRADER_BY_ID[n.who];
    who = n.who === 'player' ? 'player' : n.who; name = n.name; color = tr ? tr.color : '#c89a4a'; line = n.say || n.text; speech = !!n.say;
    if (n.to && n.say) to = `  (to ${n.to})`;
  } else { who = 'penny'; name = 'Penny'; color = TEAL; line = 'Welcome to the Central Market!'; speech = true; }
  const slide = ps ? Math.min(1, ps.t / 0.25) : Math.min(1, s.tick.t / 0.3);
  ctx.beginPath(); roundRect(ctx, r.x, r.y, r.w, r.h, 30); ctx.clip();
  ctx.globalAlpha *= slide;
  const oy = (1 - slide) * 18;
  traderBadge(ctx, who, color, r.x + 34, r.y + r.h / 2 + oy, 22);
  const nm = name + ':';
  text(ctx, nm, r.x + 66, r.y + r.h / 2 + 1 + oy, { size: 22, color: speech ? '#8ff0d0' : '#ffe08a', stroke: '#06120f', sw: 4, align: 'left' });
  const nw = measure(ctx, nm, 22, 'display');
  const shown = (speech ? say(line) : line) + to;
  text(ctx, shown, r.x + 76 + nw, r.y + r.h / 2 + 1 + oy, { size: 21, font: 'body', weight: 800, italic: speech, color: '#f4ecd8', sw: 0, align: 'left', maxWidth: r.w - 96 - nw });
  ctx.restore();
}

// ------------------------------------------------------------------ browse
function renderBrowse(ctx, s) {
  const t = s.t, now = Date.now();
  panel(ctx, LP.x, LP.y, LP.w, LP.h, 'dark', { seed: 172, alpha: 0.9 });
  const ui = s.ui, R = (id) => (ui.find((u) => u.id === id) || {}).r;
  // search box
  const sr = R('search');
  if (sr) {
    const typing = s.search && s.search.focused;
    ctx.fillStyle = typing ? '#fffaf0' : '#f3e6c8'; roundRect(ctx, sr.x, sr.y, sr.w, sr.h, 26); ctx.fill();
    ctx.lineWidth = typing || isHot(s, 'search') ? 4 : 2.5; ctx.strokeStyle = typing || isHot(s, 'search') ? '#ffd23f' : '#8a6a3a'; ctx.stroke();
    ctx.save(); ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(sr.x + 26, sr.y + 23, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sr.x + 33, sr.y + 31); ctx.lineTo(sr.x + 41, sr.y + 40); ctx.stroke(); ctx.restore();
    if (!(s.search && s.search.drawsText)) {
      const v = s.search ? s.search.value : s.q.text;
      if (v) text(ctx, v + (typing && Math.floor(t * 2) % 2 ? '|' : ''), sr.x + 50, sr.y + sr.h / 2 + 1, { size: 24, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: sr.w - 60 });
      else text(ctx, typing ? '|' : 'Search items or sellers...', sr.x + 50, sr.y + sr.h / 2 + 1, { size: 21, font: 'body', weight: 700, italic: true, color: '#9a8058', sw: 0, align: 'left', maxWidth: sr.w - 90 });
    }
    if (!typing) text(ctx, '/', sr.x + sr.w - 22, sr.y + sr.h / 2 + 1, { size: 18, font: 'body', weight: 800, color: '#b8a070', sw: 0 });
  }
  for (const [id, label] of CUR_CHIPS) {
    const r = R('cur:' + id);
    if (r) chip(ctx, label, r, { on: s.q.cur === id, hot: isHot(s, 'cur:' + id), color: id === 'star' ? '#d8b8ff' : id === 'gold' ? '#ffd870' : '#8ff0d0', icon: id === 'both' ? null : (c, x, y) => curIcon(c, id, x, y, 11) });
  }
  const so = R('sort');
  if (so) chip(ctx, 'Sort: ' + SORTS.find((o) => o.id === s.q.sort).name, so, { on: false, hot: isHot(s, 'sort') });
  for (const cat of CATEGORIES) { const r = R('cat:' + cat.id); if (r) chip(ctx, cat.name, r, { on: s.q.cat === cat.id, hot: isHot(s, 'cat:' + cat.id) }); }
  for (const rid of RARITY_FILTER) {
    const r = R('rar:' + rid);
    if (!r) continue;
    const rr = RARITIES[rid];
    chip(ctx, rid === 'any' ? 'Any rarity' : rr.name, r, { on: s.q.rarity === rid, hot: isHot(s, 'rar:' + rid), color: rr ? rr.color : '#e8c070', ink: rid === 'epic' || rid === 'mythic' || rid === 'rare' ? '#fff' : '#2a1406' });
  }
  // column heads
  const hy = 392;
  for (const [lab, x, al] of [['Item', 120, 'left'], ['Qty', 610, 'center'], ['Unit price', 680, 'left'], ['Ends in', 880, 'left']]) text(ctx, lab, x, hy, { size: 17, font: 'body', weight: 800, color: '#bfae88', sw: 0, align: al });
  const rows = s.res.rows;
  if (!rows.length) {
    text(ctx, s.q.text ? `No listings match "${s.q.text}".` : 'No listings match these filters.', LP.x + LP.w / 2, 620, { size: 28, font: 'body', weight: 800, italic: true, color: '#cfc2a8', sw: 0 });
    text(ctx, 'Try another search, category or currency.', LP.x + LP.w / 2, 664, { size: 21, font: 'body', weight: 700, italic: true, color: '#a89878', sw: 0 });
  }
  const refs = s.refs || {};
  rows.forEach((L, i) => {
    const r = { x: ROW.x, y: ROW.y + i * ROW.pitch, w: ROW.w, h: ROW.h }, sel = i === s.sel, hot = isHot(s, 'row:' + i);
    const info = keyInfo(L.key), rar = info ? RARITIES[info.rarity] : null, mine = L.seller.id === s.p.id;
    ctx.fillStyle = sel ? 'rgba(143,240,208,0.20)' : i % 2 ? 'rgba(255,240,210,0.05)' : 'rgba(255,240,210,0.09)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    if (sel) { ctx.lineWidth = 2.5; ctx.strokeStyle = '#8ff0d0'; ctx.stroke(); }
    entryTile(ctx, L.entry, r.x + 6, r.y + 4, 52, { t, count: 0 });
    const nameCol = rar && rar.tier ? rar.color : '#fff3dc';
    text(ctx, keyName(L.key).replace(/ \((Common|Rare|Epic|Legendary|Mythic)\)$/, ''), r.x + 72, r.y + 20, { size: 22, color: nameCol, stroke: '#120a08', sw: 4, align: 'left', maxWidth: 440 });
    const sub = `${keyKindLabel(L.key)}  ·  ${mine ? 'your listing' : L.seller.name}`;
    text(ctx, sub, r.x + 72, r.y + 44, { size: 16, font: 'body', weight: 800, italic: true, color: mine ? '#8ff0d0' : L.seller.npc ? '#cfc2a8' : '#ffd8a0', sw: 0, align: 'left', maxWidth: 470 });
    if (!L.seller.npc && !mine) { const sw0 = Math.min(470, measure(ctx, sub, 16, 'body', 800, true)); ctx.fillStyle = '#e07a3a'; roundRect(ctx, r.x + 78 + sw0, r.y + 35, 84, 18, 9); ctx.fill(); text(ctx, 'ADVENTURER', r.x + 120 + sw0, r.y + 45, { size: 12, color: '#fff', sw: 0 }); }
    text(ctx, L.qty > 1 ? `x${L.qty}` : '1', 610, r.y + r.h / 2 + 1, { size: 22, color: '#f3e3c0', stroke: '#120a08', sw: 3 });
    priceTag(ctx, L.cur, L.unit, 680, r.y + 22, { size: 24 });
    const ref = refs[L.key], avg = ref && (ref.avg24[L.cur] != null ? ref.avg24[L.cur] : ref.avg7[L.cur]);
    if (avg) {
      const d = Math.round((L.unit / avg - 1) * 100);
      const lab = Math.abs(d) < 3 ? 'at avg' : `${d > 0 ? '+' : ''}${d}% vs avg`;
      text(ctx, lab, 680, r.y + 46, { size: 15, font: 'body', weight: 800, color: d <= -10 ? '#7fe07f' : d >= 15 ? '#ff9a8a' : '#bfae88', sw: 0, align: 'left' });
    }
    const left = L.expiresAt - now, frac = clamp(left / (L.durH * HOUR), 0, 1);
    text(ctx, fmtLeft(left), 880, r.y + 22, { size: 19, font: 'body', weight: 800, color: left < 2 * HOUR ? '#ffb09a' : '#f3e3c0', sw: 0, align: 'left' });
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, 880, r.y + 40, 120, 8, 4); ctx.fill();
    ctx.fillStyle = left < 2 * HOUR ? '#ff8a6a' : '#8ff0d0'; roundRect(ctx, 880, r.y + 40, Math.max(6, 120 * frac), 8, 4); ctx.fill();
    if (hot && !sel) { ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,210,63,0.7)'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke(); }
  });
  // pager
  const pv = R('prev'), nx = R('next');
  if (pv) smallBtn(ctx, '<', pv, { hot: isHot(s, 'prev'), dim: s.q.page <= 0 });
  if (nx) smallBtn(ctx, '>', nx, { hot: isHot(s, 'next'), dim: s.q.page >= s.res.pages - 1 });
  text(ctx, `Page ${s.res.page + 1} / ${s.res.pages}`, 196, 986, { size: 22, color: '#f3e3c0', stroke: '#120a08', sw: 4 });
  text(ctx, `${fmtGold(s.res.total)} listing${s.res.total === 1 ? '' : 's'}  ·  ${FEE_RATE}% fee on every sale`, LP.x + LP.w - 20, 986, { size: 19, font: 'body', weight: 800, color: '#bfae88', sw: 0, align: 'right' });
}

// ------------------------------------------------------------------ detail panel (browse / mine)
function renderDetail(ctx, s, mode) {
  const t = s.t, now = Date.now();
  panel(ctx, RP.x, RP.y, RP.w, RP.h, 'parchment', { seed: 173 });
  const d = s.detail;
  if (!d) {
    ink(ctx, mode === 'mine' ? 'You have no active listings.' : 'Pick a listing to see its details', RP.x + RP.w / 2, RP.y + 300, 30, { italic: true, color: INK_SOFT });
    ink(ctx, mode === 'mine' ? 'List something in the Sell tab (2).' : 'Price history, averages and volume appear here.', RP.x + RP.w / 2, RP.y + 344, 22, { italic: true, color: INK_SOFT });
    s.chartGeo = null;
    return;
  }
  const L = d.listing, info = keyInfo(d.key);
  detailHeader(ctx, s, d.key, L ? L.entry : keyEntry(d.key), t);
  statBoxes(ctx, s, d);
  // chart (a general shows its skills + traits there instead: heroCard below)
  const isGen = !!(L && L.entry && L.entry.hero);
  if (!isGen) text(ctx, 'Price history', 1084, 471, { size: 26, color: '#3a2412', sw: 0, align: 'left' });
  if (!isGen) for (const r of ['24h', '7d', '30d']) { const u = s.ui.find((x) => x.id === 'range:' + r); if (u) chip(ctx, r, u.r, { on: s.range === r, hot: isHot(s, 'range:' + r), color: '#8ff0d0' }); }
  if (!isGen) for (const cur of ['gold', 'star']) {
    const u = s.ui.find((x) => x.id === 'show:' + cur);
    if (u) chip(ctx, cur === 'gold' ? 'Gold' : 'Star', u.r, { on: !!s.show[cur], hot: isHot(s, 'show:' + cur), color: cur === 'gold' ? '#ffd870' : '#d8b8ff', icon: (c, x, y) => curIcon(c, cur, x, y, 11) });
  }
  const show = { gold: !!s.show.gold, star: !!(s.show.star && info && info.starOk) };
  if (!show.gold && !show.star) show.gold = true;
  if (L && L.entry && L.entry.hero) { s.chartGeo = null; heroCard(ctx, L.entry); }   // a GENERAL: its skills + traits in place of the price chart (user 2026-11-07)
  else s.chartGeo = drawChart(ctx, d.buckets || [], CHART, { range: s.range, show, lowest: d.stats ? d.stats.lowest : null, hover: s.hover });
  if (isHot(s, 'chart')) focusRing(ctx, { x: CHART.x + 66, y: CHART.y + 2, w: CHART.w - 82, h: CHART.h - 30 }, 10);
  ctx.fillStyle = 'rgba(90,58,28,0.3)'; ctx.fillRect(RP.x + 24, 838, RP.w - 48, 2);
  if (mode === 'mine') { mineBlock(ctx, s, L, now); return; }
  if (!L) return;
  const mine = L.seller.id === s.p.id;
  text(ctx, `${mine ? 'Your listing' : 'Sold by ' + L.seller.name}${L.seller.npc ? '  (trader)' : mine ? '' : '  (adventurer)'}  ·  ends in ${fmtLeft(L.expiresAt - now)}`, 1084, 862, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: 780 });
  const pw = priceTag(ctx, L.cur, L.unit, 1084, 896, { size: 32, color: L.cur === 'star' ? '#7a3ab8' : '#8a5a0a', stroke: null, sw: 0 });
  text(ctx, L.qty > 1 ? `each  ·  ${L.qty} available` : 'one piece', 1094 + pw, 898, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
  const qty = clamp(s.buyQty, 1, L.qty), total = qty * L.unit;
  if (L.qty > 1) {
    const R = (id) => (s.ui.find((u) => u.id === id) || {}).r;
    smallBtn(ctx, '-', R('qty-'), { hot: isHot(s, 'qty-') });
    const qr = R('qty');
    if (qr) { boxField(ctx, qr, isHot(s, 'qty')); text(ctx, `x${qty}`, qr.x + qr.w / 2, qr.y + qr.h / 2 + 1, { size: 28, color: INK, sw: 0 }); }
    smallBtn(ctx, '+', R('qty+'), { hot: isHot(s, 'qty+') });
    smallBtn(ctx, 'Max', R('qmax'), { hot: isHot(s, 'qmax'), size: 20, color: '#5a4a38' });
  }
  const have = s.m.balance(s.p, L.cur), short = total > have;
  text(ctx, `You have ${fmtGold(have)} ${L.cur === 'star' ? 'Star' : 'Gold'} Tokens`, 1084, 1000, { size: 18, font: 'body', weight: 800, italic: true, color: short ? '#b8361c' : INK_SOFT, sw: 0, align: 'left' });
  const br = (s.ui.find((u) => u.id === 'buy') || {}).r;
  if (br) {
    pillButton(ctx, mine ? 'Your listing' : `Buy  ·  ${fmtGold(total)}`, br.x, br.y, br.w, br.h, { color: short ? '#8a3a2a' : '#2e9447', sel: isHot(s, 'buy'), disabled: mine, size: 30 });
    if (!mine) curIcon(ctx, L.cur, br.x + 40, br.y + br.h / 2, 16);
  }
}
function detailHeader(ctx, s, key, entry, t, compact) {
  const info = keyInfo(key);
  if (!info) return;
  const x = 1086, y = 212;
  entryTile(ctx, entry, x, y, 104, { t });
  const rar = RARITIES[info.rarity];
  text(ctx, info.name, 1210, 238, { size: 34, color: rar && rar.tier ? RAR_INK[info.rarity] : INK, sw: 0, align: 'left', maxWidth: compact ? 280 : 640 });
  text(ctx, keyKindLabel(key), 1212, 276, { size: 20, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: compact ? 280 : 640 });
  let line;
  if (entry && entry.base && entry.stats && Object.keys(entry.stats).length) line = statLines(entry).map((l) => `${l.label || l.key.toUpperCase()} ${l.text}`).join('   ');
  else if (entry && entry.pet) line = petLines(entry.pet).join('   ');
  else if (entry && entry.hero) line = 'This general joins you at Lv 1 with the traits shown below. Free generals only: not in the army, exploring or guarding.';
  if (line) text(ctx, line, 1212, 310, { size: 19, font: 'body', weight: 800, color: '#2f6a2c', sw: 0, align: 'left', maxWidth: compact ? 280 : 640 });
  else {
    const d = itemDef(entry && entry.base ? entry.base : info.id);
    const desc = (d && d.desc) || (info.kind === 'equipment' ? 'Every piece rolls its own stats.' : '');
    wrapLines(ctx, descT(desc), 18, compact ? 300 : 640, 'body', 700).slice(0, compact ? 1 : 2).forEach((l, j) => text(ctx, l, 1212, 306 + j * 22, { size: 18, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: compact ? 300 : 640 }));
  }
}
function statBoxes(ctx, s, d) {
  const st = d.stats, x0 = 1084, y = 352, w = 184, h = 82, gap = 12;
  const boxes = [['Lowest now', st && st.lowest], ['Avg 24h', st && st.avg24], ['Avg 7 days', st && st.avg7]];
  boxes.forEach(([lab, v], i) => {
    const x = x0 + i * (w + gap);
    ctx.fillStyle = 'rgba(90,58,28,0.12)'; roundRect(ctx, x, y, w, h, 12); ctx.fill();
    text(ctx, lab, x + 12, y + 16, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    const g = v && v.gold, sr = v && v.star;
    if (g == null && sr == null) text(ctx, '—', x + 14, y + 50, { size: 26, color: INK_SOFT, sw: 0, align: 'left' });
    if (g != null) priceTag(ctx, 'gold', fmtPrice(g), x + 12, y + 46, { size: 24, color: '#8a5a0a', stroke: null, sw: 0 });
    if (sr != null) priceTag(ctx, 'star', fmtPrice(sr), x + 12 + (g != null ? 0 : 0), y + (g != null ? 70 : 46), { size: g != null ? 17 : 24, color: '#7a3ab8', stroke: null, sw: 0 });
  });
  const x = x0 + 3 * (w + gap), ww = RP.x + RP.w - 24 - x;
  ctx.fillStyle = 'rgba(90,58,28,0.12)'; roundRect(ctx, x, y, ww, h, 12); ctx.fill();
  text(ctx, 'Volume sold', x + 12, y + 16, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
  text(ctx, st ? `24h  ${fmtGold(st.vol24)}` : '—', x + 12, y + 44, { size: 21, color: '#3a2412', sw: 0, align: 'left' });
  text(ctx, st ? `7d  ${fmtGold(st.vol7)}  ·  ${fmtGold(st.listed)} listed` : '', x + 12, y + 68, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: ww - 20 });
}
function mineBlock(ctx, s, L, now) {
  if (!L) return;
  const sold = (L.sold || 0), q0 = L.qty0 || L.qty;
  text(ctx, `Listed ${fmtAgo(now - L.postedAt)}  ·  ${L.durH}h  ·  ends in ${fmtLeft(L.expiresAt - now)}`, 1084, 862, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
  const pw = priceTag(ctx, L.cur, L.unit, 1084, 900, { size: 30, color: L.cur === 'star' ? '#7a3ab8' : '#8a5a0a', stroke: null, sw: 0 });
  text(ctx, `each  ·  sold ${sold} of ${q0}`, 1094 + pw, 902, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
  ctx.fillStyle = 'rgba(90,58,28,0.2)'; roundRect(ctx, 1084, 930, 380, 16, 8); ctx.fill();
  ctx.fillStyle = '#2fa89a'; roundRect(ctx, 1084, 930, Math.max(10, 380 * (sold / q0)), 16, 8); ctx.fill();
  text(ctx, `Deposit ${L.deposit} Gold  ·  refunded when it sells, lost if cancelled`, 1084, 972, { size: 17, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: 410 });
  const br = (s.ui.find((u) => u.id === 'dcancel') || {}).r;
  if (br) pillButton(ctx, 'Cancel listing', br.x, br.y, br.w, br.h, { color: '#b8461c', sel: isHot(s, 'dcancel'), size: 28 });
}

// ------------------------------------------------------------------ sell
function renderSellGrid(ctx, s) {
  const t = s.t, G = SELL_GRID;
  panel(ctx, LP.x, LP.y, LP.w, LP.h, 'dark', { seed: 174, alpha: 0.9 });
  for (const cat of CATEGORIES) { const u = s.ui.find((x) => x.id === 'scat:' + cat.id); if (u) chip(ctx, cat.name, u.r, { on: s.sq.cat === cat.id, hot: isHot(s, 'scat:' + cat.id) }); }
  const n = s.sells.length;
  text(ctx, `${n} tradable`, LP.x + LP.w - 20, 232, { size: 20, font: 'body', weight: 800, color: '#bfae88', sw: 0, align: 'right' });
  if (!n) {
    text(ctx, 'Nothing tradable here.', LP.x + LP.w / 2, 560, { size: 30, font: 'body', weight: 800, italic: true, color: '#cfc2a8', sw: 0 });
    text(ctx, 'Unworn gear, materials, spare pets and most consumables can be sold.', LP.x + LP.w / 2, 604, { size: 21, font: 'body', weight: 700, italic: true, color: '#a89878', sw: 0 });
  }
  for (let i = s.sellScroll * G.cols; i < Math.min(n, (s.sellScroll + G.rows) * G.cols); i++) {
    const it = s.sells[i], row = Math.floor(i / G.cols) - s.sellScroll, col = i % G.cols;
    const x = G.x + col * (G.ts + G.gx), y = G.y + row * (G.ts + G.gy), sel = i === s.sellSel;
    if (sel) glow(ctx, x + G.ts / 2, y + G.ts / 2, G.ts, '#8ff0d0', 0.3);
    entryTile(ctx, it.entry, x, y, G.ts, { sel, t, count: it.kind === 'equipment' ? 0 : it.qty, fresh: isNew(s.p, it.entry) });
    const info = keyInfo(it.key);
    text(ctx, info ? info.name : it.key, x + G.ts / 2, y + G.ts + 16, { size: 15, font: 'body', weight: 800, color: sel ? '#8ff0d0' : '#e6d4ab', sw: 0, maxWidth: G.ts + G.gx - 4 });
  }
  const rows = Math.ceil(n / G.cols);
  if (rows > G.rows) {
    const sx = LP.x + LP.w - 18, sy = G.y, sh = G.rows * (G.ts + G.gy) - G.gy;
    ctx.fillStyle = 'rgba(255,240,210,0.12)'; roundRect(ctx, sx, sy, 8, sh, 4); ctx.fill();
    const kh = sh * G.rows / rows, ky = sy + (sh - kh) * (s.sellScroll / (rows - G.rows));
    ctx.fillStyle = '#8ff0d0'; roundRect(ctx, sx, ky, 8, kh, 4); ctx.fill();
  }
  text(ctx, 'Not tradable: worn gear, starter pet copies, Stamina potions, tickets, pouches and other account-bound items.', LP.x + LP.w / 2, 994, { size: 17, font: 'body', weight: 700, italic: true, color: '#a89878', sw: 0, maxWidth: LP.w - 40 });
}
function renderSellForm(ctx, s) {
  const t = s.t;
  panel(ctx, RP.x, RP.y, RP.w, RP.h, 'parchment', { seed: 175 });
  const it = s.sells[s.sellSel], f = s.form;
  if (!it) { ink(ctx, 'Pick an item from your bag', RP.x + RP.w / 2, RP.y + 300, 30, { italic: true, color: INK_SOFT }); return; }
  const info = keyInfo(it.key);
  detailHeader(ctx, s, it.key, it.entry, t, true);
  // 7-day sparkline (top right)
  const d = s.detail;
  if (d && d.key === it.key) {
    if (!d.spark || d.sparkAt !== d.hist.length) { d.spark = bucketize(d.hist, '7d', Date.now()); d.sparkAt = d.hist.length; }
    const box = { x: 1528, y: 210, w: 342, h: 112 };
    ctx.fillStyle = 'rgba(90,58,28,0.10)'; roundRect(ctx, box.x, box.y, box.w, box.h, 12); ctx.fill();
    text(ctx, `7 days  ·  ${f.cur === 'star' ? 'Star' : 'Gold'}`, box.x + box.w - 10, box.y + 14, { size: 15, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
    drawChart(ctx, d.spark, { x: box.x - 40, y: box.y + 18, w: box.w + 30, h: box.h - 18 }, { range: '7d', show: { gold: f.cur === 'gold', star: f.cur === 'star' }, compact: true, hover: -1 });
  }
  const R = (id) => (s.ui.find((u) => u.id === id) || {}).r;
  const label = (lab, y) => text(ctx, lab, 1084, y, { size: 24, color: '#3a2412', sw: 0, align: 'left' });
  // quantity
  label('Quantity', 368);
  if (it.qty > 1) {
    smallBtn(ctx, '-', R('fq-'), { hot: isHot(s, 'fq-') });
    const qr = R('fq'); if (qr) { boxField(ctx, qr, isHot(s, 'fq')); text(ctx, `x${f.qty}`, qr.x + qr.w / 2, qr.y + qr.h / 2 + 1, { size: 28, color: INK, sw: 0 }); }
    smallBtn(ctx, '+', R('fq+'), { hot: isHot(s, 'fq+') });
    smallBtn(ctx, 'All', R('fqmax'), { hot: isHot(s, 'fqmax'), size: 20, color: '#5a4a38' });
    text(ctx, `of ${fmtGold(it.qty)}${it.kind === 'pet' ? ' spare' : ''}`, 1640, 368, { size: 19, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left' });
  } else text(ctx, it.kind === 'equipment' ? '1   (gear is listed one piece at a time)' : '1', 1300, 368, { size: it.kind === 'equipment' ? 20 : 28, font: it.kind === 'equipment' ? 'body' : 'display', weight: 800, color: INK, sw: 0, align: 'left' });
  // unit price
  label('Unit price', 436);
  smallBtn(ctx, '-', R('fp-'), { hot: isHot(s, 'fp-') });
  const pr = R('price');
  if (pr) {
    const typing = s.priceField && s.priceField.focused;
    boxField(ctx, pr, isHot(s, 'price') || typing, typing);
    curIcon(ctx, f.cur, pr.x + 22, pr.y + pr.h / 2, 13);
    if (!(s.priceField && s.priceField.drawsText)) text(ctx, fmtGold(f.unit) + (typing && Math.floor(t * 2) % 2 ? '|' : ''), pr.x + pr.w / 2 + 14, pr.y + pr.h / 2 + 1, { size: 28, color: INK, sw: 0 });
  }
  smallBtn(ctx, '+', R('fp+'), { hot: isHot(s, 'fp+') });
  const sg = R('sug');
  if (sg) {
    const has = !!f.sug;
    ctx.fillStyle = isHot(s, 'sug') ? '#2fa89a' : '#cfeee6'; roundRect(ctx, sg.x, sg.y, sg.w, sg.h, 26); ctx.fill();
    ctx.lineWidth = isHot(s, 'sug') ? 3.5 : 2; ctx.strokeStyle = isHot(s, 'sug') ? '#ffd23f' : TEAL; ctx.stroke();
    text(ctx, has ? `Suggested ${fmtGold(f.sug.unit)}` : 'Suggested ...', sg.x + sg.w / 2 + 12, sg.y + sg.h / 2 + 1, { size: 22, font: 'body', weight: 800, color: isHot(s, 'sug') ? '#fff' : TEAL_DARK, sw: 0, maxWidth: sg.w - 50 });
    curIcon(ctx, f.cur, sg.x + 24, sg.y + sg.h / 2, 11);
  }
  const sug = f.sug;
  const basis = sug ? `${sug.basis}${sug.avg != null ? ' ' + fmtPrice(sug.avg) : ''}${sug.lowest != null ? '  ·  lowest listed ' + fmtGold(sug.lowest) : '  ·  none listed now'}` : '';
  text(ctx, basis, 1300, 482, { size: 17, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: 560 });
  // currency + duration
  label('Paid in', 530);
  for (const cur of ['gold', 'star']) {
    const r = R('fcur:' + cur);
    if (r) chip(ctx, cur === 'gold' ? 'Gold Tokens' : 'Star Tokens', r, { on: f.cur === cur, hot: isHot(s, 'fcur:' + cur), dim: cur === 'star' && !(info && info.starOk), color: cur === 'gold' ? '#ffd870' : '#d8b8ff', icon: (c, x, y) => curIcon(c, cur, x, y, 11) });
  }
  label('Duration', 590);
  for (const dh of DURATIONS) { const r = R('dur:' + dh); if (r) chip(ctx, `${dh}h`, r, { on: f.durH === dh, hot: isHot(s, 'dur:' + dh), color: '#8ff0d0' }); }
  // breakdown
  const q = s.sellQuote(), bx = 1084, by = 630, bw = 782, bh = 238;
  ctx.fillStyle = 'rgba(255,250,236,0.75)'; roundRect(ctx, bx, by, bw, bh, 16); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(90,58,28,0.45)'; ctx.stroke();
  const rowL = (lab, y, opts = {}) => text(ctx, lab, bx + 24, y, Object.assign({ size: 22, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, align: 'left' }, opts));
  const right = bx + bw - 24;
  rowL('Price', by + 34);
  const ptxt = `${q.qty > 1 ? q.qty + ' x ' + fmtGold(q.unit) + ' = ' : ''}${fmtGold(q.total)}`;
  priceTag(ctx, q.cur, ptxt, right, by + 34, { size: 24, align: 'right', color: '#3a2412', stroke: null, sw: 0 });
  rowL(`Market fee (${FEE_RATE}%, rounded up, burned)`, by + 74, { color: '#a0361c' });
  text(ctx, `- ${fmtGold(q.fee)}`, right, by + 74, { size: 24, color: '#a0361c', sw: 0, align: 'right' });
  ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(bx + 20, by + 98, bw - 40, 2);
  rowL('You receive', by + 132, { size: 30, font: 'display', weight: 400, color: '#2f6a2c' });
  priceTag(ctx, q.cur, fmtGold(q.net), right, by + 132, { size: 36, align: 'right', color: '#2f7a2c', stroke: null, sw: 0 });
  rowL('Listing deposit (paid now)', by + 176, { size: 19 });
  priceTag(ctx, 'gold', fmtGold(q.deposit), right, by + 176, { size: 21, align: 'right', color: '#8a5a0a', stroke: null, sw: 0 });
  rowL('Refunded when it sells; lost if you cancel or it expires.', by + 208, { size: 16, italic: true, color: INK_SOFT });
  const pc = s.priceCheck();
  if (pc) text(ctx, pc.label, bx + 4, 896, { size: 20, font: 'body', weight: 800, color: pc.color, sw: 0, align: 'left', maxWidth: 780 });
  // post
  const can = s.m.canSell(s.p), full = s.mineList.length >= MAX_LISTINGS, poorDep = (s.p.gold || 0) < q.deposit;
  const po = R('post');
  if (po) {
    const lab = !can.ok ? 'Selling locked' : full ? 'All slots in use' : 'List for sale';
    pillButton(ctx, lab, po.x, po.y, po.w, po.h, { color: poorDep ? '#8a3a2a' : '#2e9447', sel: isHot(s, 'post'), disabled: !can.ok || full, size: 30 });
  }
  text(ctx, `Slots ${s.mineList.length} / ${MAX_LISTINGS}`, 1084, 948, { size: 22, color: '#3a2412', sw: 0, align: 'left' });
  text(ctx, !can.ok ? `Finish ${MIN_RUNS_TO_SELL} adventure to unlock selling.` : (MARKET_CFG.npcTraders ? 'NPC traders and other adventurers can buy it.' : 'Other adventurers can buy it.'), 1084, 980, { size: 16, font: 'body', weight: 800, italic: true, color: !can.ok ? '#b8361c' : INK_SOFT, sw: 0, align: 'left', maxWidth: 360 });
}
function boxField(ctx, r, hot, typing) {
  if (!r) return;
  ctx.fillStyle = typing ? '#ffffff' : '#fff8e6'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
  ctx.lineWidth = hot ? 4 : 2.5; ctx.strokeStyle = hot ? '#ffd23f' : '#8a6a3a'; ctx.stroke();
}

// ------------------------------------------------------------------ my listings
function renderMine(ctx, s) {
  const t = s.t, now = Date.now();
  panel(ctx, LP.x, LP.y, LP.w, LP.h, 'dark', { seed: 176, alpha: 0.9 });
  text(ctx, `Your listings  ${s.mineList.length} / ${MAX_LISTINGS}`, 50, 226, { size: 30, color: '#ffe27a', stroke: '#2a1406', sw: 5, align: 'left' });
  text(ctx, 'Sales are paid into your Mailbox and collected automatically.', LP.x + LP.w - 20, 228, { size: 18, font: 'body', weight: 800, italic: true, color: '#bfae88', sw: 0, align: 'right' });
  if (!s.mineList.length) {
    text(ctx, 'Nothing listed right now.', LP.x + LP.w / 2, 560, { size: 30, font: 'body', weight: 800, italic: true, color: '#cfc2a8', sw: 0 });
    text(ctx, 'Open the Sell tab to put items on the market.', LP.x + LP.w / 2, 604, { size: 21, font: 'body', weight: 700, italic: true, color: '#a89878', sw: 0 });
  }
  if (s.mineList.length <= 6) {   // how selling works (fills the free space)
    const y0 = 770;
    ctx.fillStyle = 'rgba(10,26,22,0.6)'; roundRect(ctx, 46, y0, 950, 232, 16); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(143,240,208,0.4)'; ctx.stroke();
    text(ctx, 'How selling works', 70, y0 + 32, { size: 26, color: '#8ff0d0', stroke: '#06120f', sw: 5, align: 'left' });
    ['1.  Your items leave the bag and wait on the market board (12, 24 or 48 hours).',
      MARKET_CFG.npcTraders ? '2.  NPC traders and every adventurer on this computer can buy them, even part of a stack.' : '2.  Other adventurers can buy them, even part of a stack.',
      `3.  Each sale pays you the price minus the ${FEE_RATE}% market fee (burned) + your deposit back.`,
      '4.  Unsold items come back through the Mailbox. Cancelling returns them at once.',
    ].forEach((ln, j) => text(ctx, ln, 70, y0 + 76 + j * 38, { size: 19, font: 'body', weight: 800, color: '#cfe8e0', sw: 0, align: 'left', maxWidth: 910 }));
  }
  s.mineList.forEach((L, i) => {
    const r = { x: MROW.x, y: MROW.y + i * MROW.pitch, w: MROW.w, h: MROW.h }, sel = i === s.mineSel;
    ctx.fillStyle = sel ? 'rgba(143,240,208,0.2)' : i % 2 ? 'rgba(255,240,210,0.05)' : 'rgba(255,240,210,0.09)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    if (sel) { ctx.lineWidth = 2.5; ctx.strokeStyle = '#8ff0d0'; ctx.stroke(); }
    entryTile(ctx, L.entry, r.x + 7, r.y + 6, 54, { t });
    const info = keyInfo(L.key), rar = info ? RARITIES[info.rarity] : null;
    text(ctx, info ? info.name : L.key, r.x + 74, r.y + 22, { size: 22, color: rar && rar.tier ? rar.color : '#fff3dc', stroke: '#120a08', sw: 4, align: 'left', maxWidth: 330 });
    text(ctx, `${L.qty} of ${L.qty0} left  ·  ${L.durH}h listing`, r.x + 74, r.y + 47, { size: 16, font: 'body', weight: 800, italic: true, color: '#cfc2a8', sw: 0, align: 'left' });
    priceTag(ctx, L.cur, L.unit, 460, r.y + 33, { size: 24 });
    const left = L.expiresAt - now, frac = clamp(left / (L.durH * HOUR), 0, 1);
    text(ctx, fmtLeft(left), 640, r.y + 22, { size: 19, font: 'body', weight: 800, color: left < 2 * HOUR ? '#ffb09a' : '#f3e3c0', sw: 0, align: 'left' });
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, 640, r.y + 40, 190, 9, 4); ctx.fill();
    ctx.fillStyle = left < 2 * HOUR ? '#ff8a6a' : '#8ff0d0'; roundRect(ctx, 640, r.y + 40, Math.max(6, 190 * frac), 9, 4); ctx.fill();
    const cr = (s.ui.find((u) => u.id === 'mcancel:' + i) || {}).r;
    if (cr) pillButton(ctx, 'Cancel', cr.x, cr.y, cr.w, cr.h, { color: '#b8461c', sel: isHot(s, 'mcancel:' + i), size: 22 });
  });
}

// ------------------------------------------------------------------ mailbox / history
function renderMail(ctx, s) {
  const now = Date.now();
  panel(ctx, LP.x, LP.y, LP.w, LP.h, 'dark', { seed: 177, alpha: 0.9 });
  text(ctx, 'Mailbox', 50, 226, { size: 32, color: '#ffe27a', stroke: '#2a1406', sw: 5, align: 'left' });
  text(ctx, 'Sale proceeds and returned items. Collected automatically when you open the market.', 50, 262, { size: 18, font: 'body', weight: 800, italic: true, color: '#bfae88', sw: 0, align: 'left', maxWidth: 960 });
  const box = s.box;
  if (!box.length) {
    text(ctx, 'Your mailbox is empty.', 280, 420, { size: 28, font: 'body', weight: 800, italic: true, color: '#cfc2a8', sw: 0 });
    text(ctx, 'Everything has been collected.', 280, 460, { size: 20, font: 'body', weight: 700, italic: true, color: '#a89878', sw: 0 });
  }
  box.slice(0, 6).forEach((m, i) => {
    const y = 296 + i * 56;
    ctx.fillStyle = i % 2 ? 'rgba(255,240,210,0.05)' : 'rgba(255,240,210,0.09)'; roundRect(ctx, 46, y, 950, 50, 10); ctx.fill();
    if (m.kind === 'sale') { curIcon(ctx, m.cur, 74, y + 25, 13); text(ctx, `Sale: ${m.qty > 1 ? m.qty + 'x ' : ''}${keyName(m.key)} to ${m.from}`, 100, y + 26, { size: 19, font: 'body', weight: 800, color: '#f3e3c0', sw: 0, align: 'left', maxWidth: 600 }); priceTag(ctx, m.cur, `+${fmtGold(m.amount)}`, 980, y + 25, { size: 21, align: 'right' }); }
    else { entryTile(ctx, m.entry, 54, y + 4, 42, {}); text(ctx, `${m.qty > 1 ? m.qty + 'x ' : ''}${keyName(m.key)}  (${m.note})  ·  bag full: make room`, 106, y + 26, { size: 19, font: 'body', weight: 800, color: '#ffd0a0', sw: 0, align: 'left', maxWidth: 870 }); }
  });
  const cr = (s.ui.find((u) => u.id === 'collect') || {}).r;
  if (cr) pillButton(ctx, 'Collect all', cr.x, cr.y, cr.w, cr.h, { color: TEAL, sel: isHot(s, 'collect'), disabled: !box.length, size: 30 });
  // economy box
  const b = s.burned, ey = 740;
  ctx.fillStyle = 'rgba(10,26,22,0.6)'; roundRect(ctx, 46, ey, 950, 260, 16); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(143,240,208,0.4)'; ctx.stroke();
  text(ctx, 'Market economy', 70, ey + 34, { size: 28, color: '#8ff0d0', stroke: '#06120f', sw: 5, align: 'left' });
  text(ctx, `Every sale pays a ${FEE_RATE}% fee (rounded up, min 1). The fee is burned: it leaves the economy for good.`, 70, ey + 72, { size: 18, font: 'body', weight: 800, color: '#cfe8e0', sw: 0, align: 'left', maxWidth: 910 });
  text(ctx, 'Burned by fees so far', 70, ey + 118, { size: 21, font: 'body', weight: 800, color: '#f3e3c0', sw: 0, align: 'left' });
  priceTag(ctx, 'gold', b ? fmtGold(b.fees.gold) : '0', 420, ey + 118, { size: 26 });
  priceTag(ctx, 'star', b ? fmtGold(b.fees.star) : '0', 640, ey + 118, { size: 26 });
  text(ctx, 'Forfeited listing deposits', 70, ey + 162, { size: 21, font: 'body', weight: 800, color: '#f3e3c0', sw: 0, align: 'left' });
  priceTag(ctx, 'gold', b ? fmtGold(b.deposits) : '0', 420, ey + 162, { size: 26 });
  text(ctx, MARKET_CFG.npcTraders ? 'All adventurers on this computer share one market. NPC traders buy and sell around the clock.' : 'A market for adventurers: every listing is posted by a real player.', 70, ey + 214, { size: 17, font: 'body', weight: 700, italic: true, color: '#a8c8c0', sw: 0, align: 'left', maxWidth: 910 });
  // history (right)
  panel(ctx, RP.x, RP.y, RP.w, RP.h, 'parchment', { seed: 178 });
  text(ctx, 'History', 1084, 226, { size: 32, color: '#3a2412', sw: 0, align: 'left' });
  text(ctx, `${s.receipts.length} receipts`, RP.x + RP.w - 26, 228, { size: 19, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
  const list = s.receipts.slice(s.recScroll, s.recScroll + 8);
  if (!list.length) ink(ctx, 'No trades yet. Buy or sell something!', RP.x + RP.w / 2, 420, 26, { italic: true, color: INK_SOFT });
  list.forEach((r, i) => receiptRow(ctx, r, RP.x + 20, 262 + i * 92, RP.w - 40, now));
  if (s.receipts.length > 8) {
    const sx = RP.x + RP.w - 16, sy = 262, sh = 8 * 92 - 8, n = s.receipts.length;
    ctx.fillStyle = 'rgba(90,58,28,0.18)'; roundRect(ctx, sx, sy, 8, sh, 4); ctx.fill();
    const kh = sh * 8 / n, ky = sy + (sh - kh) * (s.recScroll / Math.max(1, n - 8));
    ctx.fillStyle = TEAL; roundRect(ctx, sx, ky, 8, kh, 4); ctx.fill();
  }
}
const KIND = { sold: ['SOLD', '#2f8a3c'], bought: ['BOUGHT', '#2f6a9a'], listed: ['LISTED', '#8a6a3a'], cancelled: ['CANCELLED', '#a0461c'], expired: ['EXPIRED', '#7a6a5a'] };
function receiptRow(ctx, r, x, y, w, now) {
  const [lab, col] = KIND[r.kind] || ['?', '#888'];
  ctx.fillStyle = 'rgba(90,58,28,0.10)'; roundRect(ctx, x, y, w - 12, 84, 12); ctx.fill();
  ctx.fillStyle = col; roundRect(ctx, x + 10, y + 12, 118, 26, 13); ctx.fill();
  text(ctx, lab, x + 69, y + 26, { size: 15, color: '#fff', sw: 0 });
  text(ctx, fmtAgo(now - r.t), x + 69, y + 58, { size: 15, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
  entryTile(ctx, keyEntry(r.key), x + 140, y + 10, 64, {});
  text(ctx, `${r.qty > 1 ? r.qty + 'x ' : ''}${r.name}`, x + 218, y + 26, { size: 22, color: '#3a2412', sw: 0, align: 'left', maxWidth: 360 });
  const who = r.other ? (r.kind === 'sold' ? `to ${r.other}` : r.kind === 'bought' ? `from ${r.other}` : '') : r.kind === 'listed' ? `${r.durH}h  ·  deposit ${r.deposit} Gold` : r.deposit ? `deposit ${r.deposit} Gold lost` : '';
  text(ctx, who, x + 218, y + 56, { size: 17, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: 300 });
  const rx = x + w - 30;
  if (r.kind === 'sold') {
    text(ctx, `${fmtGold(r.total)} - fee ${fmtGold(r.fee)}`, rx, y + 24, { size: 18, font: 'body', weight: 800, color: '#a0361c', sw: 0, align: 'right' });
    priceTag(ctx, r.cur, `+${fmtGold(r.net)}`, rx, y + 56, { size: 24, align: 'right', color: '#2f7a2c', stroke: null, sw: 0 });
    if (r.deposit) text(ctx, `+${r.deposit} deposit`, rx - 130, y + 58, { size: 15, font: 'body', weight: 800, color: '#8a5a0a', sw: 0, align: 'right' });
  } else if (r.kind === 'bought') priceTag(ctx, r.cur, `-${fmtGold(r.total)}`, rx, y + 42, { size: 24, align: 'right', color: '#a0361c', stroke: null, sw: 0 });
  else if (r.kind === 'listed') priceTag(ctx, r.cur, `${fmtGold(r.unit)} each`, rx, y + 42, { size: 21, align: 'right', color: '#5a3a1c', stroke: null, sw: 0 });
  else text(ctx, r.kind === 'expired' ? 'items back via Mailbox' : 'items back to your bag', rx, y + 42, { size: 17, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'right' });
}

// ------------------------------------------------------------------ toast / modal / hints
function renderToast(ctx, s) {
  const m = s.msg, a = Math.min(1, m.t * 3), w = Math.min(1500, measure(ctx, m.s, 26, 'body', 800) + 60), cx = W / 2;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(8,18,16,0.94)'; roundRect(ctx, cx - w / 2, 1000 - 28, w, 54, 27); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = m.color; ctx.stroke();
  text(ctx, m.s, cx, 998, { size: 26, font: 'body', weight: 800, color: m.color, sw: 0, maxWidth: w - 30 });
  ctx.restore();
}
function renderModal(ctx, s) {
  const md = s.modal, k = easeOutBack(clamp(md.t / 0.22, 0, 1));
  ctx.fillStyle = `rgba(4,10,8,${0.62 * Math.min(1, md.t * 6)})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
  if (md.kind === 'mail') mailModal(ctx, s, md);
  else confirmModal(ctx, s, md);
  ctx.restore();
}
function mailModal(ctx, s, md) {
  const c = md.c, lines = [];
  for (const m of c.sales.slice(0, 5)) lines.push([`Sold ${m.qty > 1 ? m.qty + 'x ' : ''}${keyName(m.key)} to ${m.from}`, m.cur, `+${fmtGold(m.amount)}`, `fee ${m.fee}${m.deposit ? ' · +' + m.deposit + ' deposit' : ''}`]);
  if (c.sales.length > 5) lines.push([`... and ${c.sales.length - 5} more sales`, null]);
  for (const it of c.items.slice(0, 4)) lines.push([`${it.note === 'bought' ? 'Delivered' : 'Returned'}: ${it.qty > 1 ? it.qty + 'x ' : ''}${keyName(it.key)}${it.note === 'expired' ? ' (expired)' : ''}`, null]);
  const w = 900, h = 260 + lines.length * 50, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 'parchment', { seed: 179 });
  pennyHead(ctx, x + 70, y + 66, 44);
  chunky(ctx, 'MARKET MAIL', W / 2 + 30, y + 58, 52, { gradient: ['#fffbe0', '#8ff0d0'] });
  text(ctx, say(`Welcome back, ${s.p.name}! While you were away:`), W / 2 + 30, y + 108, { size: 22, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, maxWidth: w - 200 });
  lines.forEach(([txt, cur, amt, sub], i) => {
    const ly = y + 160 + i * 50;
    ctx.fillStyle = i % 2 ? 'rgba(90,58,28,0.06)' : 'rgba(90,58,28,0.12)'; roundRect(ctx, x + 40, ly - 22, w - 80, 44, 10); ctx.fill();
    text(ctx, txt, x + 60, ly, { size: 21, font: 'body', weight: 800, color: '#3a2412', sw: 0, align: 'left', maxWidth: cur ? 520 : w - 120 });
    if (cur) { priceTag(ctx, cur, amt, x + w - 60, ly - 2, { size: 24, align: 'right', color: '#2f7a2c', stroke: null, sw: 0 }); if (sub) text(ctx, sub, x + w - 200, ly + 1, { size: 15, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' }); }
  });
  const ty = y + h - 64;
  text(ctx, 'Collected', W / 2 - 220, ty, { size: 26, color: '#3a2412', sw: 0, align: 'right' });
  let xx = W / 2 - 200;
  if (c.gold) xx += priceTag(ctx, 'gold', `+${fmtGold(c.gold)}`, xx, ty, { size: 30, color: '#8a5a0a', stroke: null, sw: 0 }) + 24;
  if (c.star) xx += priceTag(ctx, 'star', `+${fmtGold(c.star)}`, xx, ty, { size: 30, color: '#7a3ab8', stroke: null, sw: 0 }) + 24;
  if (c.items.length) text(ctx, `+${c.items.length} item stack${c.items.length > 1 ? 's' : ''}`, xx, ty, { size: 24, color: '#2f6a2c', sw: 0, align: 'left' });
  text(ctx, 'Press any button', W / 2, y + h - 22, { size: 17, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
}
function confirmModal(ctx, s, md) {
  const L = md.L, buy = md.kind === 'buy', w = 860, h = 470, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 'parchment', { seed: 181 });
  chunky(ctx, buy ? 'Buy this?' : 'Cancel this listing?', W / 2, y + 56, 50);
  entryTile(ctx, L.entry, x + 60, y + 110, 120, { t: s.t });
  const qty = buy ? md.qty : L.qty, total = L.unit * qty;
  text(ctx, `${qty > 1 ? qty + 'x ' : ''}${keyName(L.key)}`, x + 210, y + 142, { size: 34, color: '#3a2412', sw: 0, align: 'left', maxWidth: w - 250 });
  if (buy) {
    text(ctx, `From ${L.seller.name}${L.seller.npc ? ' (trader)' : ' (adventurer)'}  ·  ${fmtGold(L.unit)} each`, x + 210, y + 186, { size: 21, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: w - 250 });
    text(ctx, 'Total', W / 2 - 40, y + 268, { size: 30, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, align: 'right' });
    priceTag(ctx, L.cur, fmtGold(total), W / 2 - 20, y + 268, { size: 38, color: '#8a5a0a', stroke: null, sw: 0 });
    const have = s.m.balance(s.p, L.cur);
    text(ctx, `${L.cur === 'star' ? 'Star' : 'Gold'} Tokens: ${fmtGold(have)} -> ${fmtGold(Math.max(0, have - total))}`, W / 2, y + 314, { size: 20, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
    const fee = feeOf(total);
    text(ctx, `The seller receives ${fmtGold(Math.max(0, total - fee))} after the ${FEE_RATE}% market fee (${fee} burned).`, W / 2, y + 344, { size: 18, font: 'body', weight: 800, italic: true, color: TEAL_DARK, sw: 0 });
  } else {
    text(ctx, `${fmtGold(L.unit)} each  ·  ${L.qty} of ${L.qty0} left  ·  ends in ${fmtLeft(L.expiresAt - Date.now())}`, x + 210, y + 186, { size: 21, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left' });
    text(ctx, 'The items come back to your bag (or Mailbox if it is full).', W / 2, y + 268, { size: 22, font: 'body', weight: 800, color: '#3a2412', sw: 0 });
    const lost = Math.max(0, (L.deposit || 0) - (L.depRefunded || 0));
    text(ctx, lost ? `The listing deposit (${lost} Gold) is lost.` : 'No deposit left to lose.', W / 2, y + 308, { size: 21, font: 'body', weight: 800, color: '#a0361c', sw: 0 });
  }
  const bw = 290, bh = 72, byy = y + h - 98;
  md.rects = [];
  [[buy ? 'Cancel' : 'Keep it', '#6a5a48', 0], [buy ? 'Buy!' : 'Cancel listing', buy ? '#2e9447' : '#b8461c', 1]].forEach(([lab, col, i]) => {
    const r = { x: W / 2 + (i ? 30 : -30 - bw), y: byy, w: bw, h: bh };
    md.rects.push({ id: i ? 'ok' : 'cancel', r });
    pillButton(ctx, lab, r.x, r.y, r.w, r.h, { color: col, sel: md.sel === i, size: 32 });
  });
}
function renderHints(ctx, s) {
  const pad = input.lastKind === 'pad', tab = TABS[s.tab];
  let hints;
  if (s.modal) hints = s.modal.kind === 'mail' ? [[[anyTok('confirm')], 'OK']] : [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], 'Confirm'], [[anyTok('back')], 'Back']];
  else if ((s.search && s.search.focused) || (s.priceField && s.priceField.focused)) hints = [[['Enter'], 'Done'], [['Esc'], 'Stop typing']];
  else {
    hints = [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], tab === 'browse' ? 'Select / Buy' : tab === 'sell' ? 'Select' : tab === 'mine' ? 'Select' : 'Collect']];
    if (tab === 'browse' && !pad) hints.push([['/'], 'Search']);
    hints.push([[pad ? 'LB' : 'Q', '/', pad ? 'RB' : 'E'], 'Tabs'], [[anyTok('back')], 'Camp']);
  }
  hintRow(ctx, hints, { y: H - 24, size: 22 });
}
export { glyph, rgba };

/** A listed GENERAL (user 2026-11-07: "คนซื้อต้องกดดูรายละเอียดได้ว่า ตัวขุนพลมีสกิลอะไร สกิลติดตัวอะไร"): its 4 kit skills and the 3 rolled traits
 *  the buyer gets with it (traits travel with the general; the level starts at 1). Drawn over the price-chart area. */
function heroCard(ctx, entry) {
  const x0 = CHART.x, y0 = CHART.y - 34, w = CHART.w;
  ctx.fillStyle = 'rgba(90,58,28,0.08)'; roundRect(ctx, x0, y0, w, CHART.h + 40, 14); ctx.fill();
  const th = isThai();
  text(ctx, th ? 'สกิลของขุนพล' : 'Skills', x0 + 16, y0 + 24, { size: 22, color: '#3a2412', sw: 0, align: 'left' });
  const SK = heroSkills(entry.hero), tagCol = { basic: '#c0502a', skill: '#2a6ad0', ult: '#8a3ab8', trait: '#2e9447' }, tagTh = { basic: 'โจมตีปกติ', skill: 'สกิล', ult: 'อัลติเมต', trait: 'ติดตัว' };
  SK.forEach((k, i) => {
    const y = y0 + 54 + i * 30;
    const tg = th ? tagTh[k.slot] : k.slot, tw = measure(ctx, tg, 14, 'body') + 18;
    ctx.fillStyle = tagCol[k.slot] || '#666'; roundRect(ctx, x0 + 16, y - 11, tw, 22, 11); ctx.fill();
    text(ctx, tg, x0 + 16 + tw / 2, y, { size: 14, font: 'body', weight: 900, color: '#fff', sw: 0 });
    text(ctx, descT(k.name), x0 + 26 + tw, y + 1, { size: 18, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: w - tw - 50 });
  });
  const T0 = entry.traits, ids = T0 ? [T0.background, ...(T0.personality || [])].filter(Boolean) : [];
  const ty = y0 + 54 + SK.length * 30 + 14;
  text(ctx, th ? 'สกิลติดตัว (ได้ไปพร้อมขุนพลตัวนี้)' : 'Traits (come with this general)', x0 + 16, ty, { size: 22, color: '#3a2412', sw: 0, align: 'left' });
  if (!ids.length) { text(ctx, th ? 'ยังไม่มีข้อมูลสกิลติดตัว' : 'No trait data', x0 + 16, ty + 32, { size: 17, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left' }); return; }
  ids.forEach((id, i) => {
    const R = DB_TRAITS[id] || {}, y = ty + 34 + i * 30;
    text(ctx, '• ' + ((th ? R.Name2 : R.Name) || id), x0 + 16, y, { size: 18, font: 'body', weight: 900, color: '#2f6a2c', sw: 0, align: 'left', maxWidth: 230 });
    if (R.Status) text(ctx, R.Status, x0 + 250, y, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: w - 270 });
  });
}
