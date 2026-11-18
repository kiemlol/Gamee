// SHRINE (style_grace.png) — an open book. Left page = page tabs (Page 1-5 with lock / complete
// badges) + a ring of the upgrades on the shown page with their page levels; right page = details, next-level effect,
// Silver Token requirement and UPGRADE button — or, on a locked page, a preview of what it opens and the UNLOCK button
// (press twice to confirm). Rules (prices, page gates, effects) live in game/shrine.js; data in config.js GRACE*.
// Confirm = upgrade / unlock, Q/E · PgUp/PgDn · 1-5 · pad LB/RB · tabs = page, R / pad Y = refund levels (twice), Back.
import { act } from '../game/acts.js';   // paid actions go through the server
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { createCanvas } from '../core/env.js';
import { text, glow, vignette, roundRect, button, tri, wrapText, measure } from '../core/render.js';
import { header } from '../core/ui.js';
import { Particles } from '../core/particles.js';
import { easeOutBack, clamp } from '../core/math.js';
import { GRACE, GRACE_MAX, GRACE_PAGES, GRACE_PAGE_NAMES } from '../data/config.js';
import { linesOnPage, pageLevels, levelCost, graceValue, fortuneRerolls, shrineOf, pagesOpen, pageComplete, pageProgress,
  canUnlock, unlockPage, canBuy, buyLevel, spentOnLevels, startPage, unlockCost, pageTotalCost } from '../game/shrine.js';
import { screenBg, chunky, ink, glyph, icon, Pointer, hintRow, anyTok, INK, INK_SOFT, Motes } from './screens_ui.js';

const BOOK = { x: 180, y: 178, w: 1560, h: 800 };
const LC = { x: 590, y: 632 }, RING = 214, RING_Y = 0.9;
const RX = 1330;
const TAB = { y: 306, w: 92, h: 48, gap: 10 };
const FALLBACK = { grace_vitality: 'heart', grace_might: 'sword', grace_glow: 'shield', grace_resolve: 'shield', grace_bond: 'plus', grace_fortune: 'feather',
  grace_precision: 'star', grace_slayer: 'sword', grace_guardian: 'shield', grace_haste: 'bolt' };

const pct = (v) => { const r = Math.round(v * 1000) / 10; return String(r % 1 ? r.toFixed(1) : r); };
/** Effect text of a value v (fraction) of line id; lvl = total level (Fortune rerolls). */
export function effectText(id, v, lvl = 0) {
  const p = pct(v);
  switch (id) {
    case 'grace_vitality': return `+${p}% max HP`;
    case 'grace_might': return `+${p}% damage`;
    case 'grace_glow': return `+${p}% DEF`;
    case 'grace_resolve': return `+${p}% M.DEF`;
    case 'grace_bond': return `+${p}% revive speed`;
    case 'grace_fortune': return lvl ? `+${fortuneRerolls(lvl)} reroll  ·  +${p}% Silver Tokens` : `+${p}% Silver Tokens`;
    case 'grace_precision': return `+${p}% critical chance`;
    case 'grace_slayer': return `+${p}% damage to elites and bosses`;
    case 'grace_guardian': return `+${p}% HP per stage`;
    case 'grace_haste': return `-${p}% skill cooldown`;
    default: return GRACE[id] ? GRACE[id].desc : '';
  }
}
const perLevel = (id, p) => { const g = GRACE[id]; return (g.perPage && g.perPage[p - 1]) || 0; };
const pageRange = (id, p) => { const b = (p - startPage(id)) * GRACE_MAX; return [b + 1, b + GRACE_MAX]; };

function padlock(ctx, x, y, s, color = '#5a3a1c', fill = '#e8c84a') {
  ctx.save(); ctx.translate(x, y);
  ctx.lineWidth = Math.max(2, s * 0.14); ctx.strokeStyle = color;
  ctx.beginPath(); ctx.moveTo(-s * 0.26, s * 0.02); ctx.lineTo(-s * 0.26, -s * 0.14); ctx.arc(0, -s * 0.14, s * 0.26, Math.PI, 0); ctx.lineTo(s * 0.26, s * 0.02); ctx.stroke();
  ctx.fillStyle = fill; roundRect(ctx, -s * 0.4, -s * 0.02, s * 0.8, s * 0.56, s * 0.1); ctx.fill();
  ctx.lineWidth = Math.max(1.5, s * 0.08); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, s * 0.22, s * 0.08, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function check(ctx, x, y, s, color = '#fff8e0') {
  ctx.save(); ctx.lineWidth = Math.max(2.5, s * 0.2); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = color;
  ctx.beginPath(); ctx.moveTo(x - s * 0.4, y); ctx.lineTo(x - s * 0.1, y + s * 0.3); ctx.lineTo(x + s * 0.45, y - s * 0.35); ctx.stroke(); ctx.restore();
}

let bookC = null;
function bookCanvas() {
  if (bookC) return bookC;
  const M = 24, w = BOOK.w, h = BOOK.h;
  bookC = createCanvas(w + M * 2, h + M * 2);
  if (!bookC) return null;
  try {
    const g = bookC.getContext('2d');
    g.translate(M, M);
    g.fillStyle = 'rgba(0,0,0,0.55)'; roundRect(g, 14, 22, w, h, 34); g.fill();
    // leather cover
    const cg = g.createLinearGradient(0, 0, 0, h);
    cg.addColorStop(0, '#6a4428'); cg.addColorStop(1, '#3a2414');
    g.fillStyle = cg; roundRect(g, 0, 40, w, h - 40, 30); g.fill();
    g.lineWidth = 7; g.strokeStyle = '#1a0d06'; g.stroke();
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,210,150,0.25)'; roundRect(g, 12, 52, w - 24, h - 64, 22); g.stroke();
    // stacked page edges
    for (let k = 3; k >= 1; k--) {
      g.fillStyle = k % 2 ? '#d8c59c' : '#cbb68a';
      roundRect(g, 26 + k * 2, 34 + k * 6, w / 2 - 30, h - 70, 14); g.fill();
      roundRect(g, w / 2 + 4 - k * 2, 34 + k * 6, w / 2 - 30, h - 70, 14); g.fill();
    }
    // pages
    const page = (px, flip) => {
      const pw = w / 2 - 34, ph = h - 80, py = 20;
      g.save();
      g.beginPath();
      g.moveTo(px, py + 18);
      g.quadraticCurveTo(px + pw * 0.5, py - 14, px + pw, py + 18);
      g.lineTo(px + pw, py + ph); g.quadraticCurveTo(px + pw * 0.5, py + ph - 16, px, py + ph); g.closePath();
      const pg = g.createLinearGradient(px, 0, px + pw, 0);
      if (flip) { pg.addColorStop(0, '#d6c49c'); pg.addColorStop(0.12, '#f1e5c8'); pg.addColorStop(1, '#efe2c2'); }
      else { pg.addColorStop(0, '#efe2c2'); pg.addColorStop(0.88, '#f1e5c8'); pg.addColorStop(1, '#d6c49c'); }
      g.fillStyle = pg; g.fill();
      g.lineWidth = 4; g.strokeStyle = '#3a2412'; g.stroke();
      g.clip();
      const rg = g.createRadialGradient(px + pw / 2, py + ph / 2, ph * 0.2, px + pw / 2, py + ph / 2, ph * 0.85);
      rg.addColorStop(0, 'rgba(255,250,230,0.25)'); rg.addColorStop(1, 'rgba(120,80,30,0.22)');
      g.fillStyle = rg; g.fillRect(px, py - 20, pw, ph + 40);
      g.restore();
    };
    page(34, false);
    page(w / 2, true);
    // gutter shadow
    const gg = g.createLinearGradient(w / 2 - 40, 0, w / 2 + 40, 0);
    gg.addColorStop(0, 'rgba(60,30,10,0)'); gg.addColorStop(0.5, 'rgba(60,30,10,0.45)'); gg.addColorStop(1, 'rgba(60,30,10,0)');
    g.fillStyle = gg; g.fillRect(w / 2 - 40, 10, 80, h - 60);
    // faint compass ornament on the left page
    const cx = LC.x - BOOK.x, cy = LC.y - BOOK.y;
    g.strokeStyle = 'rgba(120,80,30,0.16)'; g.lineWidth = 3;
    for (const r of [RING - 70, RING + 70]) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * (RING - 70), cy + Math.sin(a) * (RING - 70)); g.lineTo(cx + Math.cos(a) * (RING + 110), cy + Math.sin(a) * (RING + 110)); g.stroke();
    }
    // right page watermark sun
    g.globalAlpha = 0.08; glyph(g, 'sun', RX - BOOK.x + 160, 700 - BOOK.y, 300, '#5a3a1c'); g.globalAlpha = 1;
  } catch (e) { /* */ }
  return bookC;
}

function ornTitle(ctx, label, x, y) {
  ink(ctx, label, x, y, 34, { font: 'body', weight: 800 });
  const w = measure(ctx, label, 34, 'body', 800);
  for (const s of [-1, 1]) {
    const ox = x + s * (w / 2 + 18);
    ctx.fillStyle = INK; ctx.fillRect(Math.min(ox, ox + s * 60), y - 1.5, 60, 3);
    ctx.beginPath(); ctx.moveTo(ox + s * 4, y); ctx.lineTo(ox + s * 12, y - 6); ctx.lineTo(ox + s * 20, y); ctx.lineTo(ox + s * 12, y + 6); ctx.closePath(); ctx.fill();
  }
}

export default class GraceScene {
  constructor(game) {
    this.game = game; this.sel = 0; this.t = 0; this.msg = null; this.shake = 0; this.pop = {};
    this.refundAsk = 0; this.unlockAsk = 0; this.parts = new Particles(); this.ptr = new Pointer(); this.motes = new Motes(24, { size: 0.7 });
    this.page = 1; this.flip = 0; this.padPrev = [];
    this.btn = { x: RX + 170 - 120, y: 848 - 38, w: 240, h: 76 };
    const tw = GRACE_PAGES * TAB.w + (GRACE_PAGES - 1) * TAB.gap;
    this.tabs = [];
    for (let k = 0; k < GRACE_PAGES; k++) this.tabs.push({ x: LC.x - tw / 2 + k * (TAB.w + TAB.gap), y: TAB.y - TAB.h / 2, w: TAB.w, h: TAB.h });
    this.arrows = [{ x: this.tabs[0].x - 54, y: TAB.y - 26, w: 44, h: 52, d: -1 }, { x: this.tabs[GRACE_PAGES - 1].x + TAB.w + 10, y: TAB.y - 26, w: 44, h: 52, d: 1 }];
    this.layout();
  }
  /** Ring nodes for the shown page (6 core lines + the lines that opened by then). */
  layout() {
    const ids = linesOnPage(this.page), n = ids.length;
    this.nodeR = n <= 6 ? 54 : n <= 8 ? 48 : 44;
    this.nodes = ids.map((id, k) => {
      const a = -Math.PI / 2 + (k / n) * Math.PI * 2;
      return { id, x: LC.x + Math.cos(a) * RING, y: LC.y + Math.sin(a) * RING * RING_Y };
    });
    this.sel = clamp(this.sel, 0, n - 1);
  }
  /** Page to open on: the first open page still in progress, else the next locked page (to show its unlock). */
  startPageFor(save) {
    const open = pagesOpen(save);
    for (let p = 1; p <= open; p++) if (!pageComplete(save, p)) return p;
    return Math.min(GRACE_PAGES, open + 1);
  }
  enter(params = {}) {
    const g = this.game;
    g.audio.music('calm'); this.back = params.back || (g.profile ? 'hub' : 'title');
    shrineOf(g.save);
    const want = +(params.page || (g.params && g.params.shrinepage) || 0);
    this.page = want >= 1 && want <= GRACE_PAGES ? Math.floor(want) : this.startPageFor(g.save);
    this.sel = 0; this.unlockAsk = 0; this.layout();
  }
  say(s, good = false) { this.msg = { s, t: 2.4, good }; }
  fail(s) { this.say(s); this.game.audio.sfx('ui_back'); this.shake = 0.4; }
  setPage(p, sfx = true) {
    const q = clamp(p, 1, GRACE_PAGES);
    if (q === this.page) return;
    const id = this.nodes[this.sel] && this.nodes[this.sel].id;
    this.page = q; this.unlockAsk = 0; this.flip = 1; this.layout();
    const k = this.nodes.findIndex((n) => n.id === id);
    this.sel = k >= 0 ? k : 0;
    if (sfx) this.game.audio.sfx('ui_move');
  }
  locked() { return this.page > pagesOpen(this.game.save); }
  buy() {
    const g = this.game, save = g.save;
    if (this.locked()) { this.unlock(); return; }
    const nd = this.nodes[this.sel]; if (!nd) return;
    const id = nd.id, r = canBuy(save, id);
    if (r.reason === 'max') { this.fail('Already at max level'); return; }
    if (r.page < this.page) { this.fail(`Finish Page ${r.page} first`); this.setPage(r.page, false); return; }
    if (r.page > this.page) {
      if (r.reason === 'locked') this.fail(`Unlock Page ${r.page} to keep going`);
      else this.fail(`Page complete! Continue on Page ${r.page}`);
      return;
    }
    if (r.reason === 'tokens') { this.fail(`Need ${r.need} more Silver Tokens`); return; }
    act(g, 'shrine.buy', { id }, (r0) => { if (r0.ok === false) { this.fail(r0.msg || 'ทำรายการไม่สำเร็จ'); return; }
    this.afterBuy(id, nd, r);
    });
  }
  afterBuy(id, nd, r) {
    const g = this.game, save = g.save;
    this.pop[id] = 1;
    this.parts.burst('holy', nd.x, nd.y, 26, { r: 40 });
    this.parts.burst('holy', RX, 410, 30, { r: 70 });
    if (pageComplete(save, this.page)) {
      this.say(this.page < GRACE_PAGES ? `Page ${this.page} complete! Page ${this.page + 1} can now be unlocked` : 'All buff pages upgraded!', true);
      this.parts.burst('holy', LC.x, LC.y, 40, { r: 90 });
    } else this.say(`${GRACE[id].name} reached level ${r.level}!`, true);
    g.audio.sfx('level_up'); g.audio.sfx('blessing', { vol: 0.5 });
  }
  unlock() {
    const g = this.game, save = g.save, p = this.page, r = canUnlock(save, p);
    if (r.reason === 'skip') { this.fail(`Unlock Page ${pagesOpen(save) + 1} first`); return; }
    if (r.reason === 'incomplete') { this.fail(`Complete Page ${p - 1} first`); return; }
    if (r.reason === 'tokens') { this.fail(`Need ${r.need} more Silver Tokens`); return; }
    if (!r.ok) return;
    if (this.unlockAsk <= 0) { this.unlockAsk = 3; this.say(`Press again to spend ${r.cost} Silver Tokens`); g.audio.sfx('ui_move'); return; }
    this.unlockAsk = 0;
    act(g, 'shrine.unlock', { page: p }, (r0) => { if (r0.ok === false) { this.fail(r0.msg || 'ทำรายการไม่สำเร็จ'); return; }
    this.afterUnlock(p);
    });
  }
  afterUnlock(p) {
    const g = this.game;
    this.flip = 1; this.layout();
    this.parts.burst('holy', LC.x, LC.y, 50, { r: 120 });
    this.parts.burst('holy', RX, 420, 40, { r: 90 });
    this.say(`Page ${p} unlocked!`, true);
    g.audio.sfx('level_up'); g.audio.sfx('blessing', { vol: 0.7 });
  }
  refund() {
    const g = this.game, save = g.save;
    const total = spentOnLevels(save);
    if (!total) { this.say('Nothing to refund'); g.audio.sfx('ui_back'); return; }
    act(g, 'shrine.refund', {}, (r) => {
      if (r.ok === false) { this.say(r.msg || 'ทำรายการไม่สำเร็จ'); g.audio.sfx('ui_back'); return; }
      g.persist();
      this.say(`Refunded ${r.total} Silver Tokens (pages stay unlocked)`, true); g.audio.sfx('pickup');
    });
  }
  update(dt) {
    const g = this.game;
    this.t += dt;
    this.parts.update(dt); this.motes.update(dt);
    this.shake = Math.max(0, this.shake - dt);
    this.flip = Math.max(0, this.flip - dt * 3);
    this.refundAsk = Math.max(0, this.refundAsk - dt);
    this.unlockAsk = Math.max(0, this.unlockAsk - dt);
    for (const k in this.pop) this.pop[k] = Math.max(0, this.pop[k] - dt * 2.5);
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    const m = input.menuAny(), p = this.ptr.update();
    const n = this.nodes.length;
    let s = this.sel;
    if (m.left || m.up) s = (s + n - 1) % n;
    if (m.right || m.down) s = (s + 1) % n;
    if (p.moved) { const R = this.nodeR; const k = this.nodes.findIndex((nd) => (p.x - nd.x) ** 2 + (p.y - nd.y) ** 2 < (R + 8) ** 2); if (k >= 0) s = k; }
    if (s !== this.sel) { this.sel = s; g.audio.sfx('ui_move'); }
    if (m.back || (p.click && (p.x - 1712) ** 2 + (p.y - 222) ** 2 < 46 ** 2)) { g.audio.sfx('ui_back'); g.goto(this.back || 'title'); return; }
    // page switching: Q/E, PgUp/PgDn, 1-5, pad LB/RB, the tabs and arrows
    if (input.pressedKey('KeyQ') || input.pressedKey('PageUp')) this.setPage(this.page - 1);
    if (input.pressedKey('KeyE') || input.pressedKey('PageDown')) this.setPage(this.page + 1);
    for (let k = 1; k <= GRACE_PAGES; k++) if (input.pressedKey('Digit' + k)) this.setPage(k);
    for (let i = 0; i < 4; i++) {
      const gp = input.pads && input.pads[i];
      if (!gp) continue;
      const b = (k) => { const bt = gp.buttons && gp.buttons[k]; return !!(bt && (bt.pressed || bt.value > 0.5)); };
      const prev = this.padPrev[i] || {}, cur = { lb: b(4), rb: b(5) };
      if (cur.lb && !prev.lb) this.setPage(this.page - 1);
      if (cur.rb && !prev.rb) this.setPage(this.page + 1);
      this.padPrev[i] = cur;
    }
    if (p.click) {
      const k = p.pick(this.tabs); if (k >= 0) this.setPage(k + 1);
      for (const a of this.arrows) if (p.in(a)) this.setPage(this.page + a.d);
    }
    const refundKey = input.pressedKey('KeyR') || input.connected().some((d) => input.isPad(d) && input.state(d).ultP);
    if (refundKey) {
      if (this.refundAsk > 0) { this.refundAsk = 0; this.refund(); }
      else { this.refundAsk = 2.5; this.say('Press again to refund every upgrade'); g.audio.sfx('ui_move'); }
    }
    if (this.t > 0.25 && (m.confirm || (p.click && p.in(this.btn)))) this.buy();
  }
  // ------------------------------------------------------------------ left page
  renderTabs(ctx, save) {
    const open = pagesOpen(save), t = this.t;
    for (const a of this.arrows) {
      const can = a.d < 0 ? this.page > 1 : this.page < GRACE_PAGES;
      tri(ctx, a.x + a.w / 2, a.y + a.h / 2, 16, a.d < 0 ? 'left' : 'right', can ? '#5a3a1c' : 'rgba(90,58,28,0.25)', null, 0);
    }
    this.tabs.forEach((r, k) => {
      const p = k + 1, cur = p === this.page, isOpen = p <= open, done = isOpen && pageComplete(save, p);
      const ready = !isOpen && canUnlock(save, p).ok;
      const y = r.y - (cur ? 6 : 0);
      if (cur) glow(ctx, r.x + r.w / 2, y + r.h / 2, 70, '#fff27a', 0.35);
      if (ready && !cur) glow(ctx, r.x + r.w / 2, y + r.h / 2, 60, '#7dff8a', 0.25 + Math.sin(t * 4) * 0.1);
      ctx.fillStyle = done ? '#d9a520' : isOpen ? (cur ? '#fbf3dc' : '#efe2c2') : (cur ? '#d6c49c' : 'rgba(150,120,80,0.35)');
      roundRect(ctx, r.x, y, r.w, r.h + (cur ? 6 : 0), 12); ctx.fill();
      ctx.lineWidth = cur ? 4 : 2.5; ctx.strokeStyle = cur ? '#5a3a1c' : 'rgba(90,58,28,0.6)'; ctx.stroke();
      const col = done ? '#fff8e0' : isOpen ? INK : 'rgba(70,44,20,0.7)';
      if (isOpen) {
        ink(ctx, String(p), r.x + r.w / 2 - (done ? 14 : 0), y + r.h / 2 + 1, 28, { color: col });
        if (done) check(ctx, r.x + r.w / 2 + 18, y + r.h / 2, 22);
      } else {
        padlock(ctx, r.x + r.w / 2 - 16, y + r.h / 2 - 4, 26, '#5a3a1c', ready ? '#7fd36a' : '#c8a860');
        ink(ctx, String(p), r.x + r.w / 2 + 18, y + r.h / 2 + 1, 28, { color: col });
      }
    });
  }
  renderRing(ctx, save) {
    const t = this.t, locked = this.locked(), R = this.nodeR;
    ctx.strokeStyle = 'rgba(70,44,20,0.45)'; ctx.lineWidth = 3;
    for (const nd of this.nodes) { ctx.beginPath(); ctx.moveTo(LC.x, LC.y); ctx.lineTo(nd.x, nd.y); ctx.stroke(); }
    const prog = pageProgress(save, this.page), done = !locked && prog.have >= prog.total;
    if (done) glow(ctx, LC.x, LC.y, 130, '#ffd23f', 0.4 + Math.sin(t * 3) * 0.08);
    ctx.beginPath(); ctx.arc(LC.x, LC.y, 72, 0, Math.PI * 2); ctx.fillStyle = locked ? '#e2d4b2' : '#f4ead2'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = done ? '#d9a520' : '#5a3a1c'; ctx.stroke();
    if (locked) padlock(ctx, LC.x, LC.y - 16, 54, '#5a3a1c', '#c8a860');
    else glyph(ctx, 'sun', LC.x, LC.y - 12, 70, done ? '#d9a520' : '#b8862a');
    ink(ctx, `${locked ? 0 : prog.have}/${prog.total}`, LC.x, LC.y + 40, 22);
    if (done) {
      const bw = 168, by = LC.y + 98;
      ctx.fillStyle = '#d9a520'; roundRect(ctx, LC.x - bw / 2, by - 17, bw, 34, 10); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#5a3a1c'; ctx.stroke();
      ink(ctx, 'COMPLETE', LC.x, by + 1, 22, { color: '#fff8e0' });
    }
    this.nodes.forEach((nd, k) => {
      const id = nd.id, lvl = pageLevels(id, save.grace[id], this.page).have, sel = k === this.sel, max = lvl >= GRACE_MAX;
      const isNew = startPage(id) === this.page && this.page > 1;
      const pop = this.pop[id] || 0;
      const sc = 1 + (sel ? 0.08 + Math.sin(t * 4) * 0.02 : 0) + easeOutBack(pop) * 0.15 * pop;
      ctx.save(); ctx.translate(nd.x, nd.y); ctx.scale(sc, sc);
      if (locked) ctx.globalAlpha *= sel ? 0.9 : 0.62;
      if (sel) glow(ctx, 0, 0, R * 2.1, '#fff27a', 0.55);
      ctx.beginPath(); ctx.arc(0, 3, R + 4, 0, Math.PI * 2); ctx.fillStyle = 'rgba(60,36,14,0.35)'; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fillStyle = lvl ? '#f7eed8' : '#ece0c4'; ctx.fill();
      ctx.lineWidth = sel ? 6 : 4; ctx.strokeStyle = max ? '#d9a520' : sel ? '#e8c84a' : '#8a6a44'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R - 9, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(90,58,28,0.35)'; ctx.stroke();
      icon(ctx, GRACE[id].icon, 0, 0, R * 1.25, FALLBACK[id], lvl ? '#6a4420' : '#a08a6a', { alpha: lvl || sel ? 1 : 0.6 });
      ctx.restore();
      // NEW ribbon on a line that opens on this page
      if (isNew) {
        ctx.save(); ctx.translate(nd.x + R * 0.74, nd.y - R * 0.8); ctx.rotate(0.35);
        ctx.fillStyle = '#c23a2a'; roundRect(ctx, -25, -11, 50, 22, 6); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#5a1a10'; ctx.stroke();
        text(ctx, 'NEW', 0, 1, { size: 15, font: 'body', weight: 800, color: '#fff4e0', sw: 0 });
        ctx.restore();
      }
      // page level pill (sits on the node's lower rim)
      const ly = nd.y + R + 6;
      ctx.fillStyle = max ? '#d9a520' : locked ? '#cbb68a' : '#e9dcbc'; roundRect(ctx, nd.x - 34, ly - 14, 68, 28, 14); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(90,58,28,0.6)'; ctx.stroke();
      if (locked) { padlock(ctx, nd.x - 16, ly - 3, 18, '#5a3a1c', '#c8a860'); ink(ctx, `0/${GRACE_MAX}`, nd.x + 10, ly + 1, 19); }
      else ink(ctx, `${lvl}/${GRACE_MAX}`, nd.x, ly + 1, 21, { color: max ? '#fff8e0' : INK });
    });
  }
  // ------------------------------------------------------------------ right page
  reqBox(ctx, label, state, top, sub, subY) {
    const t = this.t;
    const sx = this.shake > 0 ? Math.sin(t * 80) * 8 * this.shake : 0;
    ctx.save(); ctx.translate(sx, 0);
    const bx = RX - 320, by = 752, bw = 640, bh = 140;
    ctx.fillStyle = 'rgba(214,190,130,0.5)'; ctx.fillRect(bx, by, bw, bh);
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(90,58,28,0.5)'; ctx.strokeRect(bx, by, bw, bh);
    const hg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    hg.addColorStop(0, 'rgba(160,110,50,0.15)'); hg.addColorStop(0.5, 'rgba(160,110,50,0.55)'); hg.addColorStop(1, 'rgba(160,110,50,0.15)');
    ctx.fillStyle = hg; ctx.fillRect(bx, by, bw, 40);
    text(ctx, label, RX, by + 21, { size: 26, font: 'body', weight: 800, color: '#fff2c0', stroke: '#5a3a1c', sw: 4 });
    ctx.fillStyle = '#2a2018'; roundRect(ctx, bx + 30, by + 58, 84, 76, 8); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = state === 'max' ? '#d9a520' : state ? '#5fd06a' : '#a0302a'; ctx.stroke();
    icon(ctx, 'icons/feather', bx + 72, by + 88, 48, 'feather', '#ffe08a');
    text(ctx, top, bx + 72, by + 120, { size: top.length > 9 ? 15 : top.length > 7 ? 17 : 20, color: state === 'max' ? '#ffd23f' : state ? '#fff' : '#ff6a5a', sw: 4, maxWidth: 80 });
    wrapText(ctx, sub, bx + 132, by + subY, 210, 26, { size: 21, weight: 700, italic: true, color: INK_SOFT });
    ctx.restore();
  }
  renderUpgrade(ctx, save) {
    const t = this.t, p = this.page;
    const nd = this.nodes[this.sel], id = nd.id, gd = GRACE[id], tot = save.grace[id] || 0;
    const pl = pageLevels(id, tot, p), [a, b] = pageRange(id, p);
    const r = canBuy(save, id), here = r.page === p && r.reason !== 'max';
    const pageMax = pl.have >= GRACE_MAX, max = r.reason === 'max';
    const cost = here ? levelCost(id, r.level) : 0, afford = here && r.ok;
    ornTitle(ctx, 'Upgrade Buff', RX, 248);
    const pk = easeOutBack(1 - (this.pop[id] || 0));
    ctx.save(); ctx.translate(RX, 400); ctx.scale(0.9 + 0.1 * pk, 0.9 + 0.1 * pk);
    if (afford || pageMax) glow(ctx, 0, 0, 190, pageMax ? '#ffd23f' : '#fff0a0', 0.4 + Math.sin(t * 3) * 0.08);
    ctx.beginPath(); ctx.arc(0, 0, 104, 0, Math.PI * 2); ctx.fillStyle = '#f7eed8'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = pageMax ? '#d9a520' : '#8a6a44'; ctx.stroke();
    icon(ctx, gd.icon, 0, 0, 150, FALLBACK[id], '#6a4420');
    ctx.restore();
    // name + total level (> next)
    const nm = gd.name.toUpperCase();
    const nw = measure(ctx, nm, 38, 'body', 800);
    const lvTxt = `Lv. ${tot}`;
    const lw = measure(ctx, lvTxt, 34, 'body', 800);
    const nxw = here ? 34 + measure(ctx, String(tot + 1), 34, 'body', 800) : 0;
    let nx = RX - (nw + 24 + lw + (here ? 12 + nxw : 0)) / 2;
    ink(ctx, nm, nx, 548, 38, { align: 'left' }); nx += nw + 24;
    ink(ctx, lvTxt, nx, 548, 34, { align: 'left', color: '#5a3a1c' }); nx += lw + 12;
    if (here) { tri(ctx, nx + 8, 548, 9, 'right', '#5a3a1c', null, 0); ink(ctx, String(tot + 1), nx + 22, 548, 34, { align: 'left', color: '#2e8a2e' }); }
    text(ctx, effectText(id, perLevel(id, p)) + ' per level', RX, 590, { size: 26, font: 'body', weight: 600, italic: true, color: INK_SOFT, sw: 0, maxWidth: 620 });
    // effect rows (the whole line, every page)
    const rows = [['Current', tot ? effectText(id, graceValue(id, tot), tot) : 'Not learned yet', '#5a3a1c'],
      ['Next level', max ? 'Mastered!' : here ? effectText(id, graceValue(id, tot + 1), tot + 1) : pageMax ? `On Page ${r.page}` : `Finish Page ${r.page} first`, '#2e8a2e']];
    rows.forEach(([x, y, c], k) => {
      const ry = 634 + k * 38;
      ctx.fillStyle = 'rgba(214,190,130,0.45)'; roundRect(ctx, RX - 300, ry - 17, 600, 34, 8); ctx.fill();
      ink(ctx, x, RX - 284, ry, 24, { align: 'left' });
      ink(ctx, y, RX + 284, ry, 24, { align: 'right', color: c, maxWidth: 430 });
    });
    // requirement
    let sub = 'Earn Silver Tokens on quests', subY = 84;
    if (max) { sub = 'Fully mastered!'; subY = 96; }
    else if (pageMax) sub = r.reason === 'locked' ? `Unlock Page ${r.page} to keep going` : `Continue on Page ${r.page}`;
    else if (!here) sub = `Finish Page ${r.page} first`;
    else if (afford) { sub = 'Ready to upgrade!'; subY = 96; }
    this.reqBox(ctx, 'Requirement', pageMax ? 'max' : afford, pageMax ? 'MAX' : `${save.feathers || 0}/${cost}`, sub, subY);
    const bs = afford ? 1 + Math.sin(t * 5) * 0.03 : 1;
    ctx.save(); ctx.translate(RX + 170, 848); ctx.scale(bs, bs);
    button(ctx, pageMax ? 'MAXED' : 'UPGRADE', 0, 0, 240, 76, { selected: afford, color: afford ? '#2e9447' : pageMax ? '#9a7a2a' : '#7a7468', size: 34 });
    ctx.restore();
    // cost track: this page's 5 levels
    ink(ctx, `Lv ${a}-${b}`, RX - 300, 712, 18, { align: 'left', color: INK_SOFT });
    for (let k = 0; k < GRACE_MAX; k++) {
      const cx = RX - 130 + k * 75, cy = 712;
      const done = k < pl.have, curK = here && k === pl.have;
      ctx.fillStyle = done ? '#d9a520' : curK ? '#f7eed8' : 'rgba(214,190,130,0.4)';
      roundRect(ctx, cx - 32, cy - 14, 64, 28, 14); ctx.fill();
      ctx.lineWidth = curK ? 3 : 1.5; ctx.strokeStyle = '#5a3a1c'; ctx.stroke();
      ink(ctx, String(levelCost(id, a + k)), cx, cy + 1, 18, { color: done ? '#fff8e0' : INK });
    }
  }
  renderLocked(ctx, save) {
    const t = this.t, p = this.page, r = canUnlock(save, p), cost = unlockCost(p);
    ornTitle(ctx, `PAGE ${p} LOCKED`, RX, 248);
    ctx.save(); ctx.translate(RX, 352);
    glow(ctx, 0, 0, 150, r.ok ? '#9dff8a' : '#ffe08a', 0.3 + Math.sin(t * 3) * 0.06);
    ctx.beginPath(); ctx.arc(0, 0, 66, 0, Math.PI * 2); ctx.fillStyle = '#f7eed8'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#8a6a44'; ctx.stroke();
    padlock(ctx, 0, -8, 76, '#5a3a1c', r.ok ? '#7fd36a' : '#e8c84a');
    ctx.restore();
    ink(ctx, 'This page unlocks:', RX, 446, 26);
    // preview grid: 2 columns x 5 rows
    const ids = linesOnPage(p), sel = this.nodes[this.sel] && this.nodes[this.sel].id;
    ids.forEach((id, k) => {
      const col = k < 5 ? 0 : 1, row = k % 5;
      const x0 = RX - 304 + col * 308, y = 490 + row * 44, w = 300;
      const [a, b] = pageRange(id, p), isNew = startPage(id) === p;
      ctx.fillStyle = id === sel ? 'rgba(232,200,74,0.45)' : 'rgba(214,190,130,0.4)'; roundRect(ctx, x0, y - 20, w, 40, 8); ctx.fill();
      if (id === sel) { ctx.lineWidth = 2.5; ctx.strokeStyle = '#8a6a44'; ctx.stroke(); }
      icon(ctx, GRACE[id].icon, x0 + 20, y, 30, FALLBACK[id], '#6a4420');
      ink(ctx, GRACE[id].name, x0 + 40, y - 8, 19, { align: 'left' });
      ink(ctx, isNew ? 'NEW' : `Lv ${a}-${b}`, x0 + w - 8, y - 8, 17, { align: 'right', color: isNew ? '#c23a2a' : '#5a3a1c' });
      ink(ctx, effectText(id, perLevel(id, p)) + ' /lv', x0 + 40, y + 11, 15, { align: 'left', color: '#2e7a2e', weight: 700, maxWidth: w - 48 });
    });
    text(ctx, `Unlock ${cost}  ·  all levels on this page ${pageTotalCost(p) - cost}`, RX, 722, { size: 19, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 });
    let sub = 'Ready to unlock!', subY = 96;
    if (r.reason === 'skip') { sub = `Unlock Page ${pagesOpen(save) + 1} first`; subY = 84; }
    else if (r.reason === 'incomplete') { sub = `Complete Page ${p - 1} first`; subY = 84; }
    else if (r.reason === 'tokens') { sub = 'Earn Silver Tokens on quests'; subY = 84; }
    this.reqBox(ctx, 'Unlock price', r.ok, `${save.feathers || 0}/${cost}`, sub, subY);
    const ask = this.unlockAsk > 0 && r.ok;
    const bs = r.ok ? 1 + Math.sin(t * (ask ? 9 : 5)) * 0.03 : 1;
    ctx.save(); ctx.translate(RX + 170, 848); ctx.scale(bs, bs);
    button(ctx, ask ? 'CONFIRM?' : 'UNLOCK', 0, 0, 240, 76, { selected: r.ok, color: ask ? '#d9762a' : r.ok ? '#2e9447' : '#7a7468', size: 32 });
    ctx.restore();
  }
  render(ctx) {
    const g = this.game, save = g.save, t = this.t;
    if (!save.gracePages) shrineOf(save);
    screenBg(ctx, 'bg/old_well_village', 0.82, { zoom: 1.1 });
    this.motes.render(ctx, 0.5);
    const bk = easeOutBack(clamp(t / 0.45, 0, 1));
    ctx.save();
    ctx.translate(0, (1 - bk) * 200); ctx.globalAlpha = Math.min(1, t * 4);
    const bc = bookCanvas();
    if (bc) ctx.drawImage(bc, BOOK.x - 24, BOOK.y - 24);
    ctx.save(); ctx.globalAlpha *= 1 - this.flip * 0.6;   // page-turn fade
    // ---- left page
    const p = this.page, locked = this.locked();
    ornTitle(ctx, `PAGE ${p} · ${GRACE_PAGE_NAMES[p - 1].toUpperCase()}`, LC.x, 248);
    this.renderTabs(ctx, save);
    text(ctx, locked ? 'Preview: unlock this page to keep upgrading' : "Upgrades add to every hero's stats (see Heroes)", LC.x, 362,
      { size: 20, font: 'body', weight: 800, color: locked ? '#8a4a1c' : '#1e7a2e', sw: 0 });
    this.renderRing(ctx, save);
    // ---- right page
    if (locked) this.renderLocked(ctx, save); else this.renderUpgrade(ctx, save);
    ctx.restore();
    // back arrow badge
    const bxx = 1712, byy = 222;
    ctx.beginPath(); ctx.arc(bxx, byy, 40, 0, Math.PI * 2); ctx.fillStyle = '#d9542a'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
    ctx.beginPath(); ctx.arc(bxx + 2, byy + 4, 16, Math.PI * 1.1, Math.PI * 0.4, false); ctx.lineWidth = 7; ctx.strokeStyle = '#fff4e0'; ctx.stroke();
    tri(ctx, bxx - 14, byy - 4, 10, 'up', '#fff4e0', null, 0);
    ctx.restore();
    this.parts.render(ctx);
    // Silver Token balance
    const bal = save.feathers || 0;
    glow(ctx, 1838, 500, 90, '#ffd36b', 0.25);
    icon(ctx, 'icons/feather', 1838, 486, 70, 'feather', '#ffe08a');
    chunky(ctx, String(bal), 1838, 556, bal >= 10000 ? 32 : bal >= 1000 ? 38 : 46);
    text(ctx, 'Silver Tokens', 1838, 594, { size: 20, font: 'body', weight: 800, color: '#e6d4ab', stroke: '#120a10', sw: 4 });
    // message toast
    if (this.msg) {
      const a = Math.min(1, this.msg.t * 3);
      text(ctx, this.msg.s, W / 2, 1006, { size: 32, font: 'body', weight: 800, color: this.msg.good ? '#9dff8a' : '#ffd0a0', stroke: '#120a10', sw: 6, alpha: a });
    }
    vignette(ctx, 0.4);
    header(ctx, 'Buff', 50, { h: 92, size: 66 });
    const pad = anyTok('confirm').startsWith('pad:');
    hintRow(ctx, [[[anyTok('move')], 'Select'], [pad ? ['LB', '/', 'RB'] : ['Q', '/', 'E'], 'Page'], [[anyTok('confirm')], locked ? 'Unlock' : 'Upgrade'],
      [['R', '/', 'pad:Y'], 'Refund'], [[anyTok('back')], 'Back']], { y: H - 30, size: 26 });
  }
}
