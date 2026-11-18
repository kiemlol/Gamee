// Codex / Encyclopedia (GDD_V4 §10): a camp book with tabs Heroes / Townsfolk / Rules / Cards / Monsters / Bosses / Items / Pets — left list,
// right parchment page (scrolls). Works as a scene (game.goto('codex', {back, tab, entry})) or as an overlay
// (pushOverlay('codex') from pause). Debug: ?tab=monsters | monsters:3 | monsters:goblin_brute | rules:lives:300
// (tab : entry index or id : page scroll px), also params {tab, entry, scroll, hero}.
// Input: Up/Down list (or scroll when the page is focused), Right/Confirm read the page, Left back to the list,
// Q/E · LB/RB · Tab switch tabs, mouse hover/click/wheel, right stick scrolls, Back closes.
// V8 Drops (Monster / Boss pages): hover or click a drop tile for its item card; on the page, Confirm selects the drops
// (arrows move, Back / Left at the first tile returns to the page). Debug: params {drop: N} opens drop N's card.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { panel, glow, vignette, roundRect, rgba, shade } from '../core/render.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { getLang } from '../core/i18n.js';
import { screenBg, hintRow, anyTok, Pointer, Motes, glyph, chevron } from './screens_ui.js';
import { bumpers, wheel, backButton } from './hub_items.js';
import { TABS, buildEntries, drawThumb, setCodexProfile } from './codex_pages.js';
import { activeProfile } from '../game/profile.js';
import { exploreTag } from './explore_lock.js';
import { T, rawText, fitTitle, INK, INK_SOFT } from './codex_text.js';
import { classIcon } from './hero_class.js';
import { expOf } from '../game/expedition.js';
import { seedBondsDemo } from '../game/explore_bonds.js';
import { seedSeenDemo } from '../game/seen.js';
import { ENEMIES, MINIONS, BOSSES } from '../data/enemies.js';
import { drawDropCard } from './codex_drops.js';

const BOOK = { x: 22, y: 186, w: 1876, h: 822 };
const LIST = { x: 46, y: 206, w: 480, h: 782 };
const PAGE = { x: 550, y: 206, w: 1324, h: 782 };
const VIEW = { x: PAGE.x + 44, y: PAGE.y + 24, w: PAGE.w - 104, h: PAGE.h - 48 };
const ROW = 72, HEAD_ROW = 48;
const TAB = { y: 150, w: 222, h: 64, gap: 8 };   // V8: 8 tabs (Items, Pets) = 1832 px wide
const BACK = { x: 1850, y: 66, r: 40 };

/** Paw-print tab glyph (Pets): pad + four toes, same call shape as glyph(). */
function paw(ctx, _g, x, y, s, color) {
  ctx.save();
  ctx.fillStyle = color; ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = Math.max(2, s * 0.08);
  const pad = () => { ctx.beginPath(); ctx.ellipse(x, y + s * 0.16, s * 0.24, s * 0.2, 0, 0, Math.PI * 2); ctx.stroke(); ctx.fill(); };
  const toes = [[-0.3, -0.08, 0.1], [-0.11, -0.3, 0.11], [0.11, -0.3, 0.11], [0.3, -0.08, 0.1]];
  for (const [dx, dy, r] of toes) { ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); ctx.stroke(); ctx.fill(); }
  pad();
  ctx.restore();
}

export default class CodexScene {
  constructor(game) {
    this.game = game; this.t = 0; this.closed = false;
    this.tab = 0; this.sel = {}; this.focus = 'list';
    this.cache = new Map(); this.entries = []; this.rows = [];
    this.scroll = 0; this.target = 0; this.listScroll = 0; this.listTarget = 0;
    this.pageT = 0; this.page = null; this.pageKey = null; this.hover = -1; this.hoverTab = -1;
    this.ptr = new Pointer(); this.bump = {};
    this.dropSel = 0; this.dropHover = -1;   // V8 Drops
    this.motes = new Motes(26, { colors: ['#ffd890', '#ffb060', '#fff1c0'], size: 0.8 });
  }

  enter(params = {}) {
    const g = this.game, gp = g.params || {};
    let prof = null;
    try { prof = activeProfile(g); } catch (e) { prof = null; }
    setCodexProfile(prof);   // V8: hero locks, townsfolk bonds, monsters / bosses seen (the collection fills in over time)
    if (prof && gp.expbonds) { try { expOf(prof); seedBondsDemo(g, prof, gp.expbonds); } catch (e) { /* debug only */ } }   // debug / shots
    if (prof && gp.seen) seedSeenDemo(prof, gp.seen, Object.assign({}, ENEMIES, MINIONS), BOSSES);   // debug / shots: ?seen=demo|all
    this.cache.clear();   // (re)check every lock per visit
    this.overlay = !!(params.overlay || this.isOverlay);
    this.back = params.back || 'hub';
    this.backParams = params.backParams || { from: 'codex' };
    this.wheel = wheel();
    if (!this.overlay) { try { g.audio.music('calm'); } catch (e) { /* */ } }
    // ?tab=monsters:3:200 / params {tab, entry, scroll, hero}
    const spec = String(params.tab || gp.tab || '').split(':');
    let ti = TABS.findIndex((x) => x.id === spec[0]);
    if (ti < 0 && params.hero) ti = 0;
    this.setTab(Math.max(0, ti), true);
    const want = params.entry != null ? params.entry : params.hero != null ? params.hero : spec[1] != null ? spec[1] : gp.entry;
    if (want != null && want !== '') {
      const sel = this.selectable();
      let k = sel.findIndex((i) => this.entries[i].id === want);
      if (k < 0 && /^\d+$/.test(String(want))) k = Math.min(sel.length - 1, +want);
      if (k >= 0) this.select(k, true);
    }
    const sc = params.scroll != null ? +params.scroll : spec[2] != null ? +spec[2] : gp.scroll != null ? +gp.scroll : 0;
    if (sc > 0) this.pendingScroll = sc;
    // debug / shots: ?drop=N opens the item card of drop N on the current page
    const dq = params.drop != null ? params.drop : gp.drop;
    if (dq != null && dq !== '' && this.page && this.page.drops && !this.page.drops.locked) {
      this.focus = 'drops'; this.dropSel = clamp(+dq | 0, 0, this.page.drops.drops.length - 1); this.pendingDrop = true;
    }
  }
  exit() { if (this.wheel) this.wheel.destroy(); }

  // ------------------------------------------------------------------ data
  entriesFor(ti) {
    const key = TABS[ti].id + '|' + getLang();
    let e = this.cache.get(key);
    if (!e) { e = buildEntries(TABS[ti].id); this.cache.set(key, e); }
    return e;
  }
  selectable() { return this.entries.map((e, i) => (e.header ? -1 : i)).filter((i) => i >= 0); }
  setTab(i, silent = false) {
    const n = TABS.length;
    i = ((i % n) + n) % n;
    this.tab = i; this.lang = getLang();
    this.entries = this.entriesFor(i);
    let y = 0;
    this.rows = this.entries.map((e) => { const r = { y, h: e.header ? HEAD_ROW : ROW }; y += r.h; return r; });
    this.listH = y;
    if (this.sel[i] == null) this.sel[i] = 0;
    this.focus = 'list'; this.page = null;
    this.select(this.sel[i], true);
    this.listScroll = this.listTarget;
    if (!silent) this.game.audio.sfx('ui_card', { vol: 0.7 });
  }
  /** k = index into selectable(). */
  select(k, silent = false) {
    const sel = this.selectable();
    if (!sel.length) { this.page = null; return; }
    k = ((k % sel.length) + sel.length) % sel.length;
    const changed = this.sel[this.tab] !== k || !this.page;
    this.sel[this.tab] = k;
    if (changed || !this.page) { this.pageKey = null; this.ensurePage(); this.scroll = this.target = 0; this.pageT = 0; this.dropSel = 0; this.dropHover = -1; if (this.focus === 'drops') this.focus = 'page'; }
    // keep the selected row (and its group header) in view
    const ri = sel[k], r = this.rows[ri];
    const top = ri > 0 && this.entries[ri - 1].header ? this.rows[ri - 1].y : r.y;
    if (top < this.listTarget) this.listTarget = top;
    if (r.y + r.h > this.listTarget + LIST.h - 24) this.listTarget = r.y + r.h - LIST.h + 24;
    this.listTarget = clamp(this.listTarget, 0, Math.max(0, this.listH - LIST.h + 24));
    if (changed && !silent) this.game.audio.sfx('ui_move', { vol: 0.6 });
  }
  current() { const sel = this.selectable(); return this.entries[sel[this.sel[this.tab]]] || null; }
  ensurePage() {
    const e = this.current();
    if (!e) { this.page = null; return; }
    const key = TABS[this.tab].id + ':' + e.id + ':' + getLang();
    if (this.pageKey === key && this.page) return;
    let p = this.cache.get(key);
    if (!p) { try { p = e.build(); } catch (err) { console.warn('[codex] page', key, err); p = null; } if (p) this.cache.set(key, p); }
    this.page = p; this.pageKey = key;
  }
  maxScroll() { return this.page && this.page.w > 0 ? Math.max(0, this.page.h - VIEW.h + 20) : 0; }
  clampScroll(snap = false) { const m = this.maxScroll(); this.target = clamp(this.target, 0, m); if (snap) this.scroll = this.target; }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.game.audio.sfx('ui_back');
    if (this.overlay || this.isOverlay) this.game.popOverlay();
    else this.game.goto(this.back, this.backParams, 'fade');
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    this.t += dt; this.pageT += dt;
    this.motes.update(dt);
    this.scroll += (this.target - this.scroll) * Math.min(1, dt * 14);
    this.listScroll += (this.listTarget - this.listScroll) * Math.min(1, dt * 14);
    if (this.lang !== getLang()) { this.setTab(this.tab, true); }
    if (this.closed || this.t < 0.15) return;
    const m = input.menuAny(), p = this.ptr.update(), bd = bumpers(this.bump);
    if (m.back) {
      if (this.focus === 'drops') { this.focus = 'page'; g.audio.sfx('ui_back', { vol: 0.6 }); return; }
      this.close(); return;
    }
    if (bd || input.pressedKey('Tab')) { this.setTab(this.tab + (bd || 1)); return; }
    // pointer
    this.hover = -1; this.hoverTab = -1;
    if (p.x >= 0) {
      for (let i = 0; i < TABS.length; i++) if (p.in(this.tabRect(i))) this.hoverTab = i;
      if (p.in(LIST)) {
        const ly = p.y - LIST.y - 12 + this.listScroll;
        const ri = this.rows.findIndex((r) => ly >= r.y && ly < r.y + r.h);
        if (ri >= 0 && !this.entries[ri].header) this.hover = ri;
      }
    }
    // V8 Drops: tiles drawn last frame (screen rects), only inside the visible page area
    const dblk = this.dropBlock();
    this.dropHover = -1;
    if (dblk && p.x >= 0 && p.y >= VIEW.y - 14 && p.y <= VIEW.y + VIEW.h + 14) dblk.hits.forEach((r, i) => { if (r && p.in(r)) this.dropHover = i; });
    const steps = this.wheel ? this.wheel.take() : 0;
    if (steps) {
      if (p.in(LIST)) this.listTarget = clamp(this.listTarget + steps * ROW, 0, Math.max(0, this.listH - LIST.h + 24));
      else { this.target += steps * 110; this.clampScroll(); }
    }
    if (p.click) {
      if (this.hoverTab >= 0) { if (this.hoverTab !== this.tab) this.setTab(this.hoverTab); return; }
      if (p.in({ x: BACK.x - BACK.r, y: BACK.y - BACK.r, w: BACK.r * 2, h: BACK.r * 2 })) { this.close(); return; }
      if (this.hover >= 0) { this.select(this.selectable().indexOf(this.hover)); this.focus = 'list'; return; }
      if (this.dropHover >= 0 && dblk.links) { this.openLink(dblk.drops[this.dropHover]); return; }
      if (this.dropHover >= 0) {
        const same = this.focus === 'drops' && this.dropSel === this.dropHover;
        this.focus = same ? 'page' : 'drops'; this.dropSel = this.dropHover;   // click again = close the card
        g.audio.sfx(same ? 'ui_back' : 'ui_card', { vol: 0.6 }); return;
      }
      if (p.in(PAGE)) this.focus = 'page';
      else if (this.focus === 'drops') this.focus = 'page';
    }
    // right stick scrolls the page
    for (let i = 0; i < 4; i++) {
      const pad = input.pads && input.pads[i];
      const ay = pad && pad.axes ? pad.axes[3] || 0 : 0;
      if (Math.abs(ay) > 0.3) { this.target += ay * 1300 * dt; this.clampScroll(); }
    }
    // keys / d-pad
    if (this.focus === 'list') {
      if (m.up) this.select(this.sel[this.tab] - 1);
      if (m.down) this.select(this.sel[this.tab] + 1);
      if (m.right || m.confirm) { this.focus = 'page'; g.audio.sfx('ui_move', { vol: 0.5, pitch: 1.2 }); }
    } else if (this.focus === 'drops' && this.page && this.page.drops) {
      const db = this.page.drops, n = db.drops.length, c = db.cols, k = this.dropSel;
      let to = k;
      if (m.left) to = k % c === 0 ? -1 : k - 1;
      if (m.right) to = Math.min(n - 1, k + 1);
      if (m.up) to = k - c < 0 ? -1 : k - c;
      if (m.down) to = k + c < n ? k + c : Math.floor(k / c) < Math.floor((n - 1) / c) ? n - 1 : k;
      if (m.confirm) { if (db.links) this.openLink(db.drops[k]); else this.openLink({ tab: 'items', id: db.drops[k].id }); return; }
      if (to < 0) { this.focus = 'page'; g.audio.sfx('ui_move', { vol: 0.5, pitch: 0.9 }); }
      else if (to !== k) { this.dropSel = to; this.showDrop(); g.audio.sfx('ui_move', { vol: 0.5 }); }
    } else {
      if (this.focus === 'drops') this.focus = 'page';
      if (m.confirm && dblk && !dblk.locked) { this.focus = 'drops'; this.dropSel = clamp(this.dropSel, 0, dblk.drops.length - 1); this.showDrop(); g.audio.sfx('ui_card', { vol: 0.6 }); return; }
      if (m.up) { this.target -= 120; this.clampScroll(); }
      if (m.down) {
        if (this.target >= this.maxScroll() - 1 && this.maxScroll() >= 0) { /* end of page */ }
        this.target += 120; this.clampScroll();
      }
      if (m.left) { this.focus = 'list'; g.audio.sfx('ui_move', { vol: 0.5, pitch: 0.9 }); }
      if (m.right) this.select(this.sel[this.tab] + 1);
    }
  }
  /** V8: jump to another Book page ({tab, id}, e.g. a monster from an item's "Dropped by", an item from a drop card). */
  openLink(l) {
    if (!l || l.locked) { this.game.audio.sfx('ui_back', { vol: 0.5 }); return; }
    const ti = TABS.findIndex((x) => x.id === l.tab);
    if (ti < 0) return;
    if (l.tab === 'items' && !this.entriesFor(ti).some((e) => e.id === l.id)) { this.game.audio.sfx('ui_back', { vol: 0.5 }); return; }
    this.setTab(ti, true);
    const k = this.selectable().findIndex((i) => this.entries[i].id === l.id);
    if (k >= 0) this.select(k, true);
    this.focus = 'page';
    this.game.audio.sfx('ui_card', { vol: 0.7 });
  }
  /** V8 Drops block of the current page (null when the page has none). */
  dropBlock() { return this.page && this.page.drops && this.page.w > 0 ? this.page.drops : null; }
  /** Scroll so the selected drop tile is on screen. */
  showDrop() {
    const b = this.dropBlock();
    if (!b || b.y == null) return;
    const c = b.cell(this.dropSel, VIEW.w), top = b.y + c.y - 70, bot = b.y + c.y + c.h + 20;
    if (top < this.target) this.target = top;
    if (bot > this.target + VIEW.h) this.target = bot - VIEW.h;
    this.clampScroll();
  }
  tabRect(i) {
    const tot = TABS.length * TAB.w + (TABS.length - 1) * TAB.gap;
    return { x: W / 2 - tot / 2 + i * (TAB.w + TAB.gap), y: TAB.y - TAB.h / 2, w: TAB.w, h: TAB.h };
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t, ov = this.overlay || this.isOverlay;
    if (ov) { ctx.fillStyle = `rgba(6,3,10,${0.88 * Math.min(1, t * 6)})`; ctx.fillRect(0, 0, W, H); }
    else {
      screenBg(ctx, assets.has('bg/arena_camp_sakura_bright') ? 'bg/arena_camp_sakura_bright' : 'bg/camp', 0.72, { zoom: 1.08 + Math.sin(t * 0.1) * 0.01, tint: '#0c0612' });
      glow(ctx, W / 2, H * 0.55, 700, '#ff9a3a', 0.08);
      this.motes.render(ctx, 0.55);
      vignette(ctx, 0.5);
    }
    const k = easeOutBack(clamp(t / 0.38, 0, 1));
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 5);
    ctx.translate(W / 2, BOOK.y + BOOK.h / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -(BOOK.y + BOOK.h / 2));
    this.renderTabs(ctx, false);
    this.renderBook(ctx);
    this.renderTabs(ctx, true);
    this.renderList(ctx);
    this.renderPage(ctx);
    ctx.restore();
    // header
    const hk = easeOutCubic(clamp(t / 0.3, 0, 1));
    ctx.save(); ctx.globalAlpha = hk; ctx.translate(0, (1 - hk) * -40);
    panel(ctx, W / 2 - 280, -8, 560, 116, 'wood', { seed: 71 });
    fitTitle(ctx, 'BOOK', W / 2, 42, 60, 500, { align: 'center' });   // V6: shown as BOOK
    rawText(ctx, 'ENCYCLOPEDIA', W / 2, 88, { size: 22, font: 'display', color: '#ffe8b0', stroke: '#1a0d06', sw: 5, align: 'center' });
    ctx.restore();
    backButton(ctx, BACK.x, BACK.y, BACK.r, this.ptr.in({ x: BACK.x - BACK.r, y: BACK.y - BACK.r, w: BACK.r * 2, h: BACK.r * 2 }));
    const pad = input.lastKind === 'pad';
    const hints = this.focus === 'list'
      ? [[[anyTok('move')], 'Select'], [pad ? ['LB', '/', 'RB'] : ['Q', '/', 'E'], 'Tab'], [[pad ? 'pad:A' : 'arrow:right'], 'Read'], [[anyTok('back')], 'Close']]
      : this.focus === 'drops' ? [[[anyTok('move')], 'Select'], [[pad ? 'pad:A' : anyTok('confirm')], this.dropBlock() && this.dropBlock().links ? 'Open' : 'Item page'], [[anyTok('back')], 'Back']]
      : this.dropBlock() && !this.dropBlock().locked ? [[[anyTok('move')], 'Scroll'], [[pad ? 'pad:A' : anyTok('confirm')], this.dropBlock().links ? 'Monsters' : 'Drops'], [['arrow:left'], 'List'], [pad ? ['LB', '/', 'RB'] : ['Q', '/', 'E'], 'Tab'], [[anyTok('back')], 'Close']]
      : [[[anyTok('move')], 'Scroll'], [['arrow:left'], 'List'], [pad ? ['LB', '/', 'RB'] : ['Q', '/', 'E'], 'Tab'], [[anyTok('back')], 'Close']];
    hintRow(ctx, hints, { y: H - 32, size: 24 });
  }

  renderBook(ctx) {
    const B = BOOK;
    // leather cover
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; roundRect(ctx, B.x + 8, B.y + 12, B.w, B.h, 30); ctx.fill();
    const g = ctx.createLinearGradient(0, B.y, 0, B.y + B.h);
    g.addColorStop(0, '#6a3a1e'); g.addColorStop(1, '#3e200e');
    ctx.fillStyle = g; roundRect(ctx, B.x, B.y, B.w, B.h, 30); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
    ctx.setLineDash([12, 9]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,214,150,0.45)';
    roundRect(ctx, B.x + 10, B.y + 10, B.w - 20, B.h - 20, 22); ctx.stroke(); ctx.setLineDash([]);
    for (const [cx, cy] of [[B.x + 18, B.y + 18], [B.x + B.w - 18, B.y + 18], [B.x + 18, B.y + B.h - 18], [B.x + B.w - 18, B.y + B.h - 18]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fillStyle = '#d8b060'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#4a2a0a'; ctx.stroke();
    }
    panel(ctx, LIST.x, LIST.y, LIST.w, LIST.h, 'parchment', { seed: 72 });
    panel(ctx, PAGE.x, PAGE.y, PAGE.w, PAGE.h, 'parchment', { seed: 73 });
    // spine shadow
    const sx = LIST.x + LIST.w + 12;
    const sg = ctx.createLinearGradient(sx - 18, 0, sx + 18, 0);
    sg.addColorStop(0, 'rgba(40,20,8,0)'); sg.addColorStop(0.5, 'rgba(40,20,8,0.55)'); sg.addColorStop(1, 'rgba(40,20,8,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx - 18, LIST.y + 6, 36, LIST.h - 12);
    if (this.focus === 'page') {
      ctx.lineWidth = 4; ctx.strokeStyle = rgba('#ffd23f', 0.55 + 0.25 * Math.sin(this.t * 4));
      roundRect(ctx, PAGE.x - 6, PAGE.y - 6, PAGE.w + 12, PAGE.h + 12, 18); ctx.stroke();
    }
  }

  renderTabs(ctx, front) {
    TABS.forEach((tb, i) => {
      const sel = i === this.tab;
      if (sel !== front) return;
      const r = this.tabRect(i), hot = i === this.hoverTab;
      const lift = sel ? 10 : hot ? 4 : 0;
      const x = r.x, y = r.y - lift, w = r.w, h = r.h + lift + (sel ? 28 : 0);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, x + 4, y + 5, w, h, 16); ctx.fill();
      if (sel) {
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, '#f6e8c4'); g.addColorStop(1, '#e8d4a6');
        ctx.fillStyle = g;
      } else ctx.fillStyle = hot ? '#7a4a28' : '#5a321a';
      roundRect(ctx, x, y, w, h, 16); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
      if (sel) { ctx.fillStyle = tb.color; roundRect(ctx, x + 10, y + 7, w - 20, 7, 4); ctx.fill(); }
      const cy = r.y + r.h / 2 - lift + 2;
      (tb.glyph === 'paw' ? paw : glyph)(ctx, tb.glyph, x + 40, cy, 30, sel ? shade(tb.color, -0.45) : tb.color);
      rawText(ctx, tb.label, x + 66, cy + 1, { size: 30, font: 'display', color: sel ? INK : '#f6e6c0', stroke: sel ? null : '#1a0d06', sw: sel ? 0 : 4, maxWidth: w - 78 });
    });
  }

  renderList(ctx) {
    const t = this.t;
    const sel = this.selectable(), cur = sel[this.sel[this.tab]];
    ctx.save();
    ctx.beginPath(); ctx.rect(LIST.x, LIST.y + 8, LIST.w, LIST.h - 16); ctx.clip();
    const y0 = LIST.y + 12 - this.listScroll;
    this.entries.forEach((e, i) => {
      const r = this.rows[i], y = y0 + r.y;
      if (y + r.h < LIST.y || y > LIST.y + LIST.h) return;
      const x = LIST.x + 14, w = LIST.w - 28;
      if (e.header) {
        ctx.fillStyle = rgba(e.color || '#7a4a22', 0.85); roundRect(ctx, x, y + 8, w, r.h - 12, 10); ctx.fill();
        rawText(ctx, e.label, x + 16, y + r.h / 2 + 2, { size: 23, font: 'display', color: '#fff8e6', stroke: shade(e.color || '#7a4a22', -0.6), sw: 3, maxWidth: w - 30 });
        return;
      }
      const isSel = i === cur, hot = i === this.hover;
      if (isSel) {
        glow(ctx, x + 40, y + r.h / 2, 90, e.color || '#ffd23f', 0.22);
        panel(ctx, x, y + 3, w, r.h - 6, 'wood', { seed: 80 + (i % 7) });
      } else if (hot) { ctx.fillStyle = 'rgba(120,70,20,0.16)'; roundRect(ctx, x, y + 3, w, r.h - 6, 12); ctx.fill(); }
      drawThumb(ctx, e.thumb, x + 38, y + r.h / 2, 27, t, isSel);
      if (e.badge === 'explore') exploreTag(ctx, x + w - 14, y + 7, 20, 'right');   // V8: Explore hero not recruited yet
      if (e.cls) classIcon(ctx, e.cls, x + w - 60, y + r.h / 2, 40);   // V8: locked hero -> only its class badge
      const tx = x + 78, mw = w - 92;
      if (e.sub) {
        rawText(ctx, e.label, tx, y + r.h / 2 - 11, { size: 25, font: 'display', color: isSel ? '#fff3c4' : INK, stroke: isSel ? '#120a08' : null, sw: isSel ? 4 : 0, maxWidth: mw });
        rawText(ctx, e.sub, tx, y + r.h / 2 + 17, { size: 18, weight: 800, italic: true, color: isSel ? '#ffd890' : e.subColor || INK_SOFT, maxWidth: mw });
      } else rawText(ctx, e.label, tx, y + r.h / 2 + 1, { size: 25, font: 'display', color: isSel ? '#fff3c4' : INK, stroke: isSel ? '#120a08' : null, sw: isSel ? 4 : 0, maxWidth: mw });
      if (isSel && this.focus === 'list') chevron(ctx, x + w - 14 + Math.sin(t * 6) * 3, y + r.h / 2, 11, 'right');
    });
    ctx.restore();
    // list scrollbar
    if (this.listH > LIST.h - 24) {
      const tx = LIST.x + LIST.w - 10, th = LIST.h - 40, k = (LIST.h - 24) / this.listH;
      const ty = LIST.y + 20 + (this.listScroll / this.listH) * th;
      ctx.fillStyle = 'rgba(90,58,28,0.18)'; roundRect(ctx, tx - 3, LIST.y + 20, 6, th, 3); ctx.fill();
      ctx.fillStyle = 'rgba(90,58,28,0.7)'; roundRect(ctx, tx - 3, ty, 6, Math.max(30, th * k), 3); ctx.fill();
    }
  }

  renderPage(ctx) {
    if (!this.page) {
      rawText(ctx, T('Nothing here yet.'), PAGE.x + PAGE.w / 2, PAGE.y + PAGE.h / 2, { size: 30, italic: true, color: INK_SOFT, align: 'center' });
      return;
    }
    const pk = easeOutCubic(clamp(this.pageT / 0.22, 0, 1));
    this.page.layout(ctx, VIEW.w);
    if (this.pendingScroll) { this.target = this.scroll = this.pendingScroll; this.pendingScroll = 0; this.clampScroll(true); }
    this.clampScroll();
    ctx.save();
    ctx.beginPath(); ctx.rect(PAGE.x + 8, VIEW.y - 14, PAGE.w - 16, VIEW.h + 28); ctx.clip();
    ctx.globalAlpha *= pk;
    const db = this.page.drops;
    if (db) { db.hits = []; db.sel = this.focus === 'drops' ? this.dropSel : -1; db.hover = this.dropHover; }
    if (this.pendingDrop && db && db.y != null) { this.pendingDrop = false; this.showDrop(); this.scroll = this.target; }
    this.page.draw(ctx, VIEW.x + (1 - pk) * 30, VIEW.y, VIEW.w, this.scroll, VIEW.h, this.t);
    ctx.restore();
    // fade edges + scrollbar
    const ms = this.maxScroll();
    if (ms > 2) {
      const tx = PAGE.x + PAGE.w - 30, th = VIEW.h, k = VIEW.h / (this.page.h + 20);
      const ty = VIEW.y + (this.scroll / (this.page.h + 20)) * th;
      ctx.fillStyle = 'rgba(90,58,28,0.18)'; roundRect(ctx, tx - 5, VIEW.y, 10, th, 5); ctx.fill();
      ctx.fillStyle = this.focus === 'page' ? '#c0832a' : 'rgba(90,58,28,0.75)'; roundRect(ctx, tx - 5, ty, 10, Math.max(40, th * k), 5); ctx.fill();
      if (this.scroll < ms - 4) chevron(ctx, PAGE.x + PAGE.w / 2, PAGE.y + PAGE.h - 6 + Math.sin(this.t * 5) * 3, 10, 'down', '#c0832a', 0.85);
      if (this.scroll > 4) chevron(ctx, PAGE.x + PAGE.w / 2, PAGE.y + 4 - Math.sin(this.t * 5) * 3, 10, 'up', '#c0832a', 0.85);
    }
    // V8 Drops: item card of the selected (keys / click) or hovered drop
    if (db && !db.locked && !db.links) {
      const i = this.focus === 'drops' ? this.dropSel : this.dropHover, r = db.hits[i];
      if (r && r.y + r.h > VIEW.y - 14 && r.y < VIEW.y + VIEW.h + 14) drawDropCard(ctx, db.drops[i], r, { x: 24, y: 120, w: W - 48, h: H - 190 }, this.t);
    }
  }
}
