// INVENTORY "OPEN ALL": the confirm box ("Open all 60 Wooden Boxes?") and the result summary popup shown after a bulk
// open (game/inventory.openAll / openAllBoxes). The summary merges everything that came out into stacked tiles
// (rarity colour names, "x37" counts, best rarity first), Sun / Star Token totals count up in a header row, tiles pop in
// one after another with sparkles + sfx (faster for long lists; one press skips), rare+ tiles glow, and long lists
// scroll (wheel / arrows / stick / scrollbar arrows). Close: click / E / Enter / Esc / pad A (B).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, panel, glow, roundRect, rgba } from '../core/render.js';
import { Particles } from '../core/particles.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { itemName, rarityOf, entryRarity, GOLD_ID, STAR_ID } from '../data/items.js';
import { chunky, cream, chevron } from './screens_ui.js';
import { itemTile } from './hub_ui.js';
import { pillButton } from './hub_items.js';

const fmt = (n) => Math.round(n).toLocaleString('en-US');

// ------------------------------------------------------------------ confirm
/** Centered yes / cancel box. update(m, p) -> 'yes' | 'no' | null. */
export class OpenAllConfirm {
  constructor({ title, lines = [], yes = 'Open All', act }) {
    this.title = title; this.lines = lines; this.yes = yes; this.act = act;
    this.sel = 0; this.t = 0; this.rects = [];
  }
  update(dt, m, p, game) {
    this.t += dt;
    if (this.t < 0.12) return null;
    if (m.left || m.right || m.up || m.down) { this.sel = 1 - this.sel; game.audio.sfx('ui_move'); }
    if (p.moved) { const k = p.pick(this.rects); if (k >= 0) this.sel = k; }
    if (m.back) return 'no';
    if (p.click) { const k = p.pick(this.rects); if (k >= 0) return k === 0 ? 'yes' : 'no'; return null; }
    if (m.confirm || input.pressedKey('KeyE')) return this.sel === 0 ? 'yes' : 'no';
    return null;
  }
  render(ctx) {
    const w = 820, h = 300 + this.lines.length * 34, x = W / 2 - w / 2, y = H / 2 - h / 2;
    ctx.fillStyle = `rgba(6,3,8,${0.72 * Math.min(1, this.t * 5)})`; ctx.fillRect(0, 0, W, H);
    const k = easeOutBack(clamp(this.t / 0.2, 0, 1));
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
    glow(ctx, W / 2, y + 90, 420, '#ffd23f', 0.22);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; roundRect(ctx, x + 8, y + 10, w, h, 22); ctx.fill();
    ctx.fillStyle = '#20140e'; roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 20); ctx.fill();
    panel(ctx, x, y, w, h, 'dark', { seed: 61 });
    chunky(ctx, this.title, W / 2, y + 74, 46, { maxWidth: w - 70 });
    this.lines.forEach((l, i) => {
      const s = typeof l === 'string' ? { s: l } : l;
      text(ctx, s.s, W / 2, y + 138 + i * 34, { size: 24, font: 'body', weight: 800, color: s.color || '#e6d4ab', sw: 0, maxWidth: w - 70 });
    });
    const by = y + h - 98, bw = 300;
    this.rects = [{ x: W / 2 - bw - 16, y: by, w: bw, h: 66 }, { x: W / 2 + 16, y: by, w: bw, h: 66 }];
    pillButton(ctx, this.yes, this.rects[0].x, by, bw, 66, { color: '#c88a1a', sel: this.sel === 0, size: 28 });
    pillButton(ctx, 'Cancel', this.rects[1].x, by, bw, 66, { color: '#5a4a3a', sel: this.sel === 1, size: 28 });
    ctx.restore();
  }
}

// ------------------------------------------------------------------ result summary
const COLS = 8, TS = 92, CW = 150, RH = 150, VIS = 4;
const TOP = 252;   // grid top inside the panel

/**
 * res: openAll / openAllBoxes result. opts {title, sub, notes:[{s, color}]}.
 * update(dt, m, p, steps, game) -> 'close' | null
 */
export class OpenAllPopup {
  constructor(res, opts = {}) {
    this.res = res; this.items = res.items || []; this.t = 0; this.scroll = 0; this.scrollT = 0;
    this.title = opts.title || `OPENED ${res.opened} × ${res.name}`;
    this.sub = opts.sub || null; this.notes = opts.notes || [];
    const n = this.items.length;
    this.step = clamp(1.8 / Math.max(1, n), 0.025, 0.12);
    this.start = 0.45;
    this.done = this.start + n * this.step + 0.3;
    this.popped = 0; this.lastTick = -1; this.lock = 0;
    this.parts = new Particles();
    this.rows = Math.ceil(n / COLS);
    this.vis = Math.max(1, Math.min(VIS, this.rows));
    this.best = this.items.reduce((a, it) => Math.max(a, it.tier), 0);
    this.layout();
  }
  layout() {
    const w = 1300, h = TOP + this.vis * RH + 112;
    this.box = { x: W / 2 - w / 2, y: Math.max(40, H / 2 - h / 2 - 10), w, h };
    const gw = COLS * CW;
    this.gx = W / 2 - gw / 2;
    this.gy = this.box.y + TOP;
    this.ok = { x: W / 2 - 130, y: this.box.y + h - 88, w: 260, h: 62 };
    this.up = { x: this.box.x + w - 70, y: this.gy - 6, w: 44, h: 40 };
    this.down = { x: this.box.x + w - 70, y: this.gy + this.vis * RH - 40, w: 44, h: 40 };
  }
  maxScroll() { return Math.max(0, this.rows - this.vis); }
  finished() { return this.t >= this.done; }
  skip(game) {
    this.t = this.done;
    this.lock = 0.2;
    game.audio.sfx('ui_confirm', { vol: 0.6 });
    this.scrollT = 0;
    const cx = W / 2;
    this.parts.burst('holy', cx, this.box.y + 120, 40, { r: 300 });
  }
  update(dt, m, p, steps, game) {
    this.t += dt;
    this.lock = Math.max(0, this.lock - dt);
    this.parts.update(dt);
    // tiles popping: sparkle + sfx
    const n = this.items.length;
    const want = clamp(Math.floor((this.t - this.start) / this.step) + 1, 0, n);
    while (this.popped < want) {
      const i = this.popped++, it = this.items[i];
      if (this.t < this.done) {
        // follow the newest row while the reveal plays
        const row = Math.floor(i / COLS);
        if (row >= this.vis) this.scrollT = Math.min(this.maxScroll(), row - this.vis + 1);
        const c = this.cellPos(i);
        if (c) {
          if (it.tier >= 1) this.parts.burst(it.tier >= 3 ? 'holy' : 'magic', c.x + TS / 2, c.y + TS / 2, 10 + it.tier * 6, { r: 30 });
          else this.parts.burst('spark', c.x + TS / 2, c.y + TS / 2, 5, { r: 20 });
        }
        if (it.tier >= 3) game.audio.sfx('blessing', { vol: 0.7 });
        else if (it.tier >= 1) game.audio.sfx('pickup', { vol: 0.55 });
        else if (this.t - this.lastTick > 0.07) { this.lastTick = this.t; game.audio.sfx('ui_move', { vol: 0.3 }); }
      }
    }
    if (this.finishedAt == null && this.finished()) { this.finishedAt = this.t; this.scrollT = 0; if (n) game.audio.sfx('ui_card', { vol: 0.5 }); }
    // scroll
    let s = 0;
    if (steps) s += steps;
    if (m.down) s += 1;
    if (m.up) s -= 1;
    if (s) this.scrollT = clamp(Math.round(this.scrollT) + s, 0, this.maxScroll());
    this.scroll += (this.scrollT - this.scroll) * Math.min(1, dt * 14);
    // press: skip the reveal first, then close
    const hit = (r) => p.in(r);
    if (p.click && this.rows > this.vis) {
      if (hit(this.up)) { this.scrollT = clamp(Math.round(this.scrollT) - 1, 0, this.maxScroll()); return null; }
      if (hit(this.down)) { this.scrollT = clamp(Math.round(this.scrollT) + 1, 0, this.maxScroll()); return null; }
    }
    const press = m.confirm || m.back || p.click || input.pressedKey('KeyE');
    if (!press || this.t < 0.3 || this.lock > 0) return null;
    if (!this.finished()) { this.skip(game); return null; }
    game.audio.sfx('ui_confirm');
    return 'close';
  }
  cellPos(i) {
    const row = Math.floor(i / COLS) - this.scroll, c = i % COLS;
    const rowsInLast = this.items.length - Math.floor(i / COLS) * COLS;
    const cols = Math.min(COLS, rowsInLast);
    const off = this.rows === 1 ? (COLS - cols) * CW / 2 : 0;   // centre a single short row
    const x = this.gx + off + c * CW + (CW - TS) / 2, y = this.gy + row * RH + 6;
    if (row < -0.99 || row > this.vis - 0.01) return null;
    return { x, y };
  }
  render(ctx) {
    const t = this.t, B = this.box, n = this.items.length;
    ctx.fillStyle = `rgba(6,3,8,${0.82 * Math.min(1, t * 4)})`; ctx.fillRect(0, 0, W, H);
    const k = easeOutBack(clamp(t / 0.3, 0, 1));
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
    const bestCol = this.best >= 4 ? '#ff4a5a' : this.best >= 3 ? '#ffc531' : this.best >= 2 ? '#b65cff' : '#ffd23f';
    glow(ctx, W / 2, B.y + 120, 640, bestCol, 0.26 + Math.sin(t * 2.4) * 0.04);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; roundRect(ctx, B.x + 10, B.y + 12, B.w, B.h, 24); ctx.fill();
    ctx.fillStyle = '#20140e'; roundRect(ctx, B.x + 4, B.y + 4, B.w - 8, B.h - 8, 22); ctx.fill();
    panel(ctx, B.x, B.y, B.w, B.h, 'dark', { seed: 63, alpha: 0.97 });
    chunky(ctx, this.title, W / 2, B.y + 62, 52, { maxWidth: B.w - 80 });
    if (this.sub) cream(ctx, this.sub, W / 2, B.y + 108, 22, { maxWidth: B.w - 80, alpha: 0.85 });
    // currency header row (count-up)
    const cu = easeOutCubic(clamp((t - 0.2) / 1.1, 0, 1));
    const hy = B.y + 154;
    ctx.fillStyle = 'rgba(255,230,170,0.08)'; roundRect(ctx, B.x + 40, hy - 32, B.w - 80, 64, 18); ctx.fill();
    const cells = [];
    if (this.res.gold) cells.push({ id: GOLD_ID, s: `+${fmt(this.res.gold * cu)} Gold Tokens`, color: '#ffd23f' });
    if (this.res.stars) cells.push({ id: STAR_ID, s: `+${fmt(this.res.stars * cu)} Star Token${this.res.stars > 1 ? 's' : ''}`, color: '#d8a8ff' });
    const pieces = this.items.reduce((a, it) => a + it.n, 0);
    cells.push({ s: n ? `${n} kind${n > 1 ? 's' : ''} · ${fmt(pieces)} item${pieces > 1 ? 's' : ''}` : 'No items', color: '#e6d4ab' });
    const cw = (B.w - 120) / cells.length;
    cells.forEach((c, i) => {
      const cx = B.x + 60 + cw * i + cw / 2;
      if (c.id) itemTile(ctx, { id: c.id, n: 1 }, cx - 150, hy - 24, 48, { count: false });
      text(ctx, c.s, c.id ? cx - 92 : cx, hy + 1, { size: 28, font: 'body', weight: 900, color: c.color, stroke: '#120a08', sw: 4, align: c.id ? 'left' : 'center' });
    });
    // notes: keys / bag full
    if (this.notes.length) {
      const bad = this.notes.find((nt) => nt.bad);
      text(ctx, this.notes.map((nt) => nt.s).join('   ·   '), W / 2, B.y + 212, { size: 23, font: 'body', weight: 800, color: bad ? '#ff9a7a' : '#ffd08a', sw: 0, maxWidth: B.w - 80 });
    }
    // grid (clipped)
    ctx.save();
    ctx.beginPath(); ctx.rect(B.x + 20, this.gy - 14, B.w - 40, this.vis * RH + 26); ctx.clip();
    if (!n) text(ctx, 'Only tokens this time!', W / 2, this.gy + RH / 2 - 10, { size: 30, font: 'body', weight: 800, italic: true, color: '#a89878', sw: 0 });
    for (let i = 0; i < n; i++) {
      const it = this.items[i], c = this.cellPos(i);
      if (!c) continue;
      const st = this.start + i * this.step, pk = easeOutBack(clamp((t - st) / 0.28, 0, 1));
      if (pk <= 0) continue;
      const rar = it.gear ? rarityOf(it.item) : entryRarity(it.item);
      const cx = c.x + TS / 2, cy = c.y + TS / 2;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(pk, pk); ctx.translate(-cx, -cy);
      if (it.tier >= 1) glow(ctx, cx, cy, TS * (0.9 + it.tier * 0.12), rar ? rar.glow : '#ffd23f', 0.3 + it.tier * 0.06 + Math.sin(t * 3 + i) * 0.06);
      if (it.tier >= 4) glow(ctx, cx, cy, TS * 1.3, '#ff4a5a', 0.35 + Math.sin(t * 4) * 0.1);
      itemTile(ctx, it.item, c.x, c.y, TS, { glowT: t, count: false });
      if (it.n > 1) {
        const s = `x${fmt(it.n)}`;
        text(ctx, s, c.x + TS + 4, c.y + TS - 10, { size: 26, font: 'body', weight: 900, color: '#fff8e0', stroke: '#120a08', sw: 5, align: 'right' });
      }
      const col = rar && rar.tier ? rar.color : '#f2efe6';
      text(ctx, itemName(it.item), cx, c.y + TS + 24, { size: 18, font: 'body', weight: 800, color: col, stroke: rar && rar.tier ? '#120a08' : null, sw: rar && rar.tier ? 3 : 0, maxWidth: CW - 8 });
      if (rar && rar.tier) text(ctx, rar.name, cx, c.y + TS + 46, { size: 15, font: 'body', weight: 800, color: rgba(rar.color, 0.85), sw: 0 });
      ctx.restore();
    }
    ctx.restore();
    // scrollbar
    if (this.rows > this.vis) {
      const sx = B.x + B.w - 54, sy = this.gy + 40, sh = this.vis * RH - 88;
      ctx.fillStyle = 'rgba(255,240,210,0.12)'; roundRect(ctx, sx, sy, 12, sh, 6); ctx.fill();
      const kh = Math.max(30, sh * this.vis / this.rows), ky = sy + (sh - kh) * (this.scroll / Math.max(1, this.maxScroll()));
      ctx.fillStyle = '#c8a060'; roundRect(ctx, sx, ky, 12, kh, 6); ctx.fill();
      chevron(ctx, sx + 6, this.up.y + 20, 13, 'up', this.scrollT > 0 ? '#ffb84a' : 'rgba(255,184,74,0.3)');
      chevron(ctx, sx + 6, this.down.y + 20, 13, 'down', this.scrollT < this.maxScroll() ? '#ffb84a' : 'rgba(255,184,74,0.3)');
    }
    pillButton(ctx, this.finished() ? 'OK!' : 'Skip', this.ok.x, this.ok.y, this.ok.w, this.ok.h, { sel: true, size: 30, color: this.finished() ? '#2e9447' : '#6a5a48' });
    ctx.restore();
    this.parts.render(ctx);
  }
}
