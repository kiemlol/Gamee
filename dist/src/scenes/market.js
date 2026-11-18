// CENTRAL MARKET (ตลาดกลาง) — player trading scene. Tabs: Browse (search / category / rarity / currency / sort, paged
// listings + item detail with stats, lowest / average prices, volume and a PRICE HISTORY chart), Sell (pick from the bag,
// quantity, unit price with steps + suggested price, Gold or Star, 12/24/48 h, live "price - 7% fee = you receive"
// breakdown + deposit), My Listings (cancel), Mailbox / History (uncollected mail, receipts with fees, burned totals).
// Logic: src/game/market.js (Market facade + LocalBackend; every adventurer on this computer shares one market, NPC
// traders keep it alive). Drawing: market_views.js + market_ui.js. Mouse (hover / click / wheel), keyboard (arrows,
// Enter, Esc, Q / E or 1-4 = tabs, typing in the search / price boxes) and gamepad (D-pad, A, B, LB / RB).
// params {back: 'hub', tab: 'browse'|'sell'|'mine'|'mail', theme}. Debug (game.params): mktdemo=1 (sample market life),
// mkttab, mktq (search), mktsel (row), mktrange 24h|7d|30d, mkthover (chart bucket), mktcat, mktcur, mktmodal=0, mktkey.
import { input } from '../core/input.js';
import { Particles } from '../core/particles.js';
import { clamp } from '../core/math.js';
import { activeProfile, loadProfiles, profiles, createProfile, setActive } from '../game/profile.js';
import { getMarket, when, seedMarketDemo, quote } from '../game/market.js';
import { SeenDwell } from '../game/newitems.js';   // NEW item tags
import { keyInfo, keyOf, toSun, fairSun, DURATIONS, MAX_LISTINGS, MAX_UNIT, CATEGORIES, RARITY_FILTER, SORTS, HOUR, pennyLine, TRADER_BY_ID, MARKET_CFG } from '../data/market.js';
import { RARITY_ORDER } from '../data/items.js';
import { Pointer, anyTok } from './screens_ui.js';
import { TextField } from './hub_ui.js';
import { navSpatial, bumpers, wheel } from './hub_items.js';
import { bucketize, RANGES } from './market_ui.js';
import { renderMarket, layoutUi, BROWSE_ROWS, SELL_GRID, TABS, TAB_NAMES } from './market_views.js';

export { TABS, TAB_NAMES };
const SYNC_EVERY = 4;

export default class MarketScene {
  constructor(game) {
    this.game = game; this.t = 0; this.left = false; this.tab = 0; this.focusId = null; this.bump = {};
    this.ptr = new Pointer(); this.parts = new Particles();
    this.q = { text: '', cat: 'all', rarity: 'any', cur: 'both', sort: 'new', page: 0, per: BROWSE_ROWS };
    this.res = { rows: [], total: 0, page: 0, pages: 1 }; this.sel = 0; this.buyQty = 1;
    this.detail = null; this.range = '7d'; this.show = { gold: true, star: true }; this.hover = -1;
    this.sq = { cat: 'all' }; this.sells = []; this.sellSel = 0; this.sellScroll = 0;
    this.form = { qty: 1, unit: 1, cur: 'gold', durH: 24, key: null, sug: null };
    this.mineList = []; this.mineSel = 0; this.box = []; this.receipts = []; this.recScroll = 0; this.burned = null;
    this.news = []; this.tick = { i: 0, t: 0 }; this.msg = null; this.modal = null; this.syncT = 0; this.listT = -1;
    this.pennySay = null;
  }
  enter(params = {}) {
    const g = this.game;
    loadProfiles(g);
    this.p = activeProfile(g);
    if (!this.p) { this.redirect = true; return; }
    g.audio.music('calm');
    this.back = params.back || 'hub';
    this.themeId = params.theme || this.p.hubTheme || 'sakuracamp';
    this.m = getMarket(g);
    const dp = g.params || {};
    if ((dp.mktdemo === '1' || dp.mktdemo === true) && !g._mktDemo) {
      g._mktDemo = true;
      try { seedMarketDemo(g, this.p, { list: () => profiles(g), createProfile: (n, h) => createProfile(g, n, h), setActive: (id) => setActive(g, id) }); } catch (e) { console.warn('[market] demo', e); }
      loadProfiles(g); this.p = activeProfile(g);
    }
    const tabName = params.tab || dp.mkttab;
    this.tab = Math.max(0, TABS.indexOf(tabName));
    if (dp.mktq) this.q.text = String(dp.mktq);
    if (dp.mktcat && CATEGORIES.some((c) => c.id === dp.mktcat)) this.q.cat = dp.mktcat;
    if (dp.mktcur && ['both', 'gold', 'star'].includes(dp.mktcur)) this.q.cur = dp.mktcur;
    if (dp.mktrange && RANGES[dp.mktrange]) this.range = dp.mktrange;
    this.wheel = wheel();
    this.search = new TextField({ maxLength: 24, placeholder: 'Search items...', value: this.q.text, onEnter: () => this.game.audio.sfx('ui_confirm', { vol: 0.5 }) });
    this.priceField = new TextField({ maxLength: 8, placeholder: '0', onEnter: () => this.commitPrice(), onEscape: () => this.commitPrice() });
    if (this.priceField.el && this.priceField.el.setAttribute) { this.priceField.el.setAttribute('inputmode', 'numeric'); this.priceField.el.setAttribute('aria-label', 'Unit price'); }
    if (this.search.el && this.search.el.setAttribute) this.search.el.setAttribute('aria-label', 'Search the market');
    // open: sync the market, collect the mailbox (sales, returned items) -> welcome summary
    when(this.m.sync(), () => when(this.m.collect(this.p), (c) => {
      const got = c.gold || c.star || c.items.length;
      if (got && dp.mktmodal !== '0') { this.modal = { kind: 'mail', c, t: 0 }; g.audio.sfx('pickup', { vol: 0.8 }); g.audio.sfx('blessing', { vol: 0.4 }); }
      if (c.left) this.toast('Some items wait in your Mailbox: make room in your bag.', '#ffb0a0');
      this.refreshAll();
      if (dp.mktsel != null) this.sel = clamp(+dp.mktsel || 0, 0, Math.max(0, this.res.rows.length - 1));
      if (dp.mktkey) this.selectSellKey(String(dp.mktkey));
      this.pickDetail();
      if (dp.mkthover != null) this.hover = +dp.mkthover;
    }));
    this.say(pennyLine('greet', this.p.name));
  }
  exit() {
    if (this.wheel) this.wheel.destroy();
    if (this.search) this.search.destroy();
    if (this.priceField) this.priceField.destroy();
  }
  now() { return Date.now(); }

  // ------------------------------------------------------------------ data
  refreshAll() { this.refreshList(); this.refreshSells(); this.refreshMine(); this.refreshMail(); this.refreshNews(); }
  refreshList() {
    when(this.m.list(Object.assign({}, this.q), this.now()), (res) => {
      const keepId = this.res.rows[this.sel] && this.res.rows[this.sel].id;
      this.res = res;
      this.refs = this.refs || {};
      for (const L of res.rows) if (!this.refs[L.key] || this.now() - this.refs[L.key].at > 60000) when(this.m.stats(L.key, this.now()), (st) => { st.at = this.now(); this.refs[L.key] = st; });
      const k = keepId ? res.rows.findIndex((L) => L.id === keepId) : -1;
      this.sel = k >= 0 ? k : clamp(this.sel, 0, Math.max(0, res.rows.length - 1));
      if (TABS[this.tab] === 'browse') this.pickDetail();
    });
  }
  refreshSells() {
    const all = this.m.sellables(this.p);
    this.sellsAll = all;
    this.sells = all.filter((s) => this.sq.cat === 'all' || s.kind === this.sq.cat);
    this.sellSel = clamp(this.sellSel, 0, Math.max(0, this.sells.length - 1));
    if (TABS[this.tab] === 'sell') this.syncForm();
  }
  refreshMine() {
    when(this.m.mine(this.p, this.now()), (list) => {
      this.mineList = list; this.mineSel = clamp(this.mineSel, 0, Math.max(0, list.length - 1));
      if (TABS[this.tab] === 'mine') this.pickDetail();
    });
  }
  refreshMail() {
    when(this.m.mailbox(this.p, this.now()), (b) => { this.box = b; });
    when(this.m.receipts(this.p, this.now()), (r) => { this.receipts = r; });
    when(this.m.burned(this.now()), (b) => { this.burned = b; });
  }
  refreshNews() { when(this.m.news(14, this.now()), (n) => { this.news = n; }); }
  /** Item detail (Browse / My Listings / Sell): stats + 30 days of history for the key, bucketed per range. */
  setDetail(key, listing) {
    if (!key) { this.detail = null; return; }
    const now = this.now();
    if (!this.detail || this.detail.key !== key || now - this.detail.at > 15000) {
      const d = { key, listing, at: now, stats: null, hist: [], buckets: [] };
      this.detail = d;
      const info = keyInfo(key);
      this.show = { gold: true, star: !!(info && info.starOk) };
      when(this.m.stats(key, now), (s) => { d.stats = s; });
      when(this.m.history(key, now - 30 * 24 * HOUR, now, now), (h) => { d.hist = h; this.rebucket(); });
    } else this.detail.listing = listing;
    if (listing && this.buyQty > listing.qty) this.buyQty = Math.max(1, listing.qty);
  }
  rebucket() { if (this.detail) this.detail.buckets = bucketize(this.detail.hist, this.range, this.now()); }
  pickDetail() {
    const tab = TABS[this.tab];
    if (tab === 'browse') { const L = this.res.rows[this.sel]; this.setDetail(L ? L.key : null, L || null); }
    else if (tab === 'mine') { const L = this.mineList[this.mineSel]; this.setDetail(L ? L.key : null, L || null); }
    else if (tab === 'sell') { const s = this.sells[this.sellSel]; this.setDetail(s ? s.key : null, null); }
  }
  /** Sell form follows the selected bag entry (resets qty / price to the suggestion when the item changes). */
  syncForm() {
    const s = this.sells[this.sellSel], f = this.form;
    if (!s) { f.key = null; this.setDetail(null); return; }
    if (f.key !== s.key || f.uid !== s.uid) {
      f.key = s.key; f.uid = s.uid; f.qty = Math.min(s.qty, s.kind === 'material' ? Math.min(10, s.qty) : 1);
      const info = keyInfo(s.key);
      if (f.cur === 'star' && !(info && info.starOk)) f.cur = 'gold';
      this.applySuggest(true);
    }
    f.qty = clamp(f.qty, 1, Math.max(1, s.qty));
    this.setDetail(s.key, null);
  }
  applySuggest(set) {
    const f = this.form;
    if (!f.key) return;
    when(this.m.suggest(f.key, f.cur, this.now()), (sg) => { f.sug = sg; if (set) f.unit = sg.unit; });
  }
  selectSellKey(key) { const i = this.sells.findIndex((s) => s.key === key); if (i >= 0) { this.sellSel = i; this.syncForm(); } }
  commitPrice() {
    const v = parseInt(String(this.priceField.value).replace(/[^0-9]/g, ''), 10);
    if (Number.isFinite(v)) this.form.unit = clamp(v, 1, MAX_UNIT[this.form.cur]);
  }

  // ------------------------------------------------------------------ feedback
  toast(s, color = '#ffe08a') { this.msg = { s, t: 3, color }; }
  say(s, who = 'penny') { this.pennySay = { s, who, t: 0, dur: 4.5 }; }
  poor(cur) { const g = this.game; g.audio.sfx('ui_back'); g.audio.sfx('hit', { vol: 0.3 }); this.shake = { cur, t: 0.5 }; this.say(pennyLine('poor', this.p.name)); }
  burst(r, kind = 'holy', n = 20) { if (r) this.parts.burst(kind, r.x + r.w / 2, r.y + r.h / 2, n, { r: 40 }); }

  // ------------------------------------------------------------------ actions
  setTab(i) {
    i = (i + TABS.length) % TABS.length;
    if (i === this.tab) return;
    this.tab = i; this.focusId = null; this.modal = null; this.hover = -1;
    if (this.search) this.search.blur();
    if (this.priceField) this.priceField.blur();
    if (TABS[i] === 'sell') this.refreshSells();
    if (TABS[i] === 'mail') this.refreshMail();
    if (TABS[i] === 'mine') this.refreshMine();
    this.pickDetail();
    this.game.audio.sfx('ui_card', { vol: 0.6 });
  }
  setQuery(patch) {
    Object.assign(this.q, patch);
    if (!('page' in patch)) this.q.page = 0;
    this.sel = 0;
    this.refreshList();
    this.game.audio.sfx('ui_move', { vol: 0.6 });
  }
  setRange(r) { if (this.range === r) return; this.range = r; this.rebucket(); this.hover = -1; this.game.audio.sfx('ui_move', { vol: 0.6 }); }
  toggleShow(cur) {
    const info = this.detail && keyInfo(this.detail.key);
    if (cur === 'star' && !(info && info.starOk)) { this.toast('This item does not trade for Star Tokens.', '#ffb0a0'); return; }
    const other = cur === 'gold' ? 'star' : 'gold';
    if (this.show[cur] && !this.show[other]) return;
    this.show[cur] = !this.show[cur];
    this.game.audio.sfx('ui_move', { vol: 0.6 });
  }
  tryBuy() {
    const g = this.game, L = this.detail && this.detail.listing;
    if (!L || TABS[this.tab] !== 'browse') return;
    if (L.seller.id === this.p.id) { g.audio.sfx('ui_back'); this.toast('That is your own listing. Manage it in My Listings.', '#ffb0a0'); return; }
    const qty = clamp(this.buyQty, 1, L.qty), total = L.unit * qty;
    if (this.m.balance(this.p, L.cur) < total) { this.poor(L.cur); this.toast(`Not enough ${L.cur === 'star' ? 'Star' : 'Gold'} Tokens! You need ${total - this.m.balance(this.p, L.cur)} more.`, '#ff9a8a'); return; }
    if (this.m.roomFor(this.p, L.entry, qty) < qty) { g.audio.sfx('ui_back'); this.say(pennyLine('full', this.p.name)); this.toast('Your bag is full! Make some room first.', '#ffb0a0'); return; }
    this.modal = { kind: 'buy', L, qty, t: 0, sel: 1 };
    g.audio.sfx('ui_card', { vol: 0.7 });
  }
  doBuy() {
    const g = this.game, md = this.modal;
    this.modal = null;
    when(this.m.buy(this.p, md.L, md.qty, this.now()), (r) => {
      if (!r.ok) {
        if (r.reason === 'poor') this.poor(md.L.cur); else g.audio.sfx('ui_back');
        this.toast(r.msg || 'That did not work.', '#ff9a8a');
        this.refreshList();
        return;
      }
      g.audio.sfx('pickup', { vol: 0.8 }); g.audio.sfx('ui_confirm', { vol: 0.5 });
      this.flash = { cur: r.cur, t: 1 };
      this.say(pennyLine('buy', this.p.name));
      this.toast(`Bought ${r.qty > 1 ? r.qty + 'x ' : ''}${this.nameOf(r.key)} from ${r.seller}  -${r.total} ${r.cur === 'star' ? 'Star' : 'Gold'} Tokens`, '#b8f07a');
      this.burst(this.rectOf('buy'), 'confetti', 26);
      this.refreshAll();
      if (this.detail) this.detail.at = 0;
    });
  }
  tryPost() {
    const g = this.game, s = this.sells[this.sellSel], f = this.form;
    if (this.priceField.focused) this.commitPrice();
    const can = this.m.canSell(this.p);
    if (!can.ok) { g.audio.sfx('ui_back'); this.toast(can.reason, '#ffb0a0'); return; }
    if (!s) { g.audio.sfx('ui_back'); this.toast('Pick an item from your bag first.', '#ffb0a0'); return; }
    if (this.mineList.length >= MAX_LISTINGS) { g.audio.sfx('ui_back'); this.toast(`You already have ${MAX_LISTINGS} listings. Cancel one or wait for a sale.`, '#ffb0a0'); return; }
    when(this.m.post(this.p, s, { qty: f.qty, unit: f.unit, cur: f.cur, durH: f.durH }, this.now()), (r) => {
      if (!r.ok) { g.audio.sfx('ui_back'); if (r.reason === 'deposit') this.poor('gold'); this.toast(r.msg || 'Could not list that.', '#ff9a8a'); return; }
      g.audio.sfx('ui_confirm'); g.audio.sfx('blessing', { vol: 0.4 });
      this.flash = { cur: 'gold', t: 1 };
      this.say(pennyLine('post', this.p.name));
      const q = r.quote;
      this.toast(`Listed ${q.qty > 1 ? q.qty + 'x ' : ''}${this.nameOf(r.listing.key)} for ${q.total} ${q.cur === 'star' ? 'Star' : 'Gold'}  ·  deposit ${q.deposit} Gold`, '#b8f07a');
      this.burst(this.rectOf('post'), 'holy', 24);
      this.form.key = null;
      this.refreshAll();
    });
  }
  tryCancel(L) {
    if (!L) return;
    this.modal = { kind: 'cancel', L, t: 0, sel: 1 };
    this.game.audio.sfx('ui_card', { vol: 0.7 });
  }
  doCancel() {
    const g = this.game, L = this.modal.L;
    this.modal = null;
    when(this.m.cancel(this.p, L.id, this.now()), (r) => {
      if (!r.ok) { g.audio.sfx('ui_back'); this.toast(r.msg, '#ffb0a0'); this.refreshMine(); return; }
      g.audio.sfx('ui_back'); g.audio.sfx('pickup', { vol: 0.5 });
      this.say(pennyLine('cancel', this.p.name));
      this.toast(r.inMail ? 'Listing cancelled. Your bag is full: the items wait in your Mailbox.' : `Listing cancelled: ${L.qty > 1 ? L.qty + 'x ' : ''}${this.nameOf(L.key)} is back in your bag.`, '#ffe08a');
      this.refreshAll();
    });
  }
  collectNow() {
    const g = this.game;
    when(this.m.collect(this.p, this.now()), (c) => {
      const any = c.gold || c.star || c.items.length;
      if (any) { g.audio.sfx('pickup', { vol: 0.8 }); this.toast(`Collected${c.gold ? ' +' + c.gold + ' Gold' : ''}${c.star ? ' +' + c.star + ' Star' : ''}${c.items.length ? ' and ' + c.items.length + ' item stack' + (c.items.length > 1 ? 's' : '') : ''}`, '#b8f07a'); this.flash = { cur: c.star ? 'star' : 'gold', t: 1 }; }
      else { g.audio.sfx('ui_back'); this.toast(c.left ? 'Your bag is full! Make room, then collect.' : 'Nothing to collect.', '#ffb0a0'); }
      this.refreshAll();
    });
  }
  /** Live sync: NPC traders buy / post while the market is open; our sales are collected right away. */
  liveSync() {
    when(this.m.sync(this.now()), (r) => {
      const mine = (r.events || []).filter((e) => e.sellerId === this.p.id);
      const sold = mine.filter((e) => e.kind === 'sold');
      if (sold.length) {
        const e = sold[sold.length - 1];
        this.game.audio.sfx('pickup', { vol: 0.9 }); this.game.audio.sfx('blessing', { vol: 0.35 });
        this.toast(`SOLD! ${e.qty > 1 ? e.qty + 'x ' : ''}${this.nameOf(e.key)} to ${e.buyer}  +${e.net} ${e.cur === 'star' ? 'Star' : 'Gold'} (fee ${e.fee})`, '#b8f07a');
        const tr = e.npc && Object.values(TRADER_BY_ID).find((x) => x.name === e.buyer);
        if (tr) this.say(tr.lines.thanks[Math.floor(Math.random() * tr.lines.thanks.length)], tr.id);
      } else if (mine.some((e) => e.kind === 'expired')) this.toast('A listing expired: the items are back from the Mailbox.', '#ffe08a');
      if (mine.length) when(this.m.collect(this.p, this.now()), () => { this.flash = { cur: 'gold', t: 1 }; this.refreshAll(); });
      else { this.refreshList(); this.refreshNews(); if (TABS[this.tab] === 'mine') this.refreshMine(); }
    });
  }
  leave() {
    if (this.left) return;
    this.left = true;
    this.game.audio.sfx('ui_back');
    this.game.persist();
    this.game.goto(this.back, { from: 'market' }, 'fade');
  }
  nameOf(key) { const k = keyInfo(key); return k ? (k.kind === 'equipment' ? `${k.name} (${k.rarity[0].toUpperCase() + k.rarity.slice(1)})` : k.name) : key; }
  rectOf(id) { const u = this.ui && this.ui.find((x) => x.id === id); return u ? u.r : null; }

  // ------------------------------------------------------------------ update / input
  update(dt) {
    const g = this.game;
    if (this.redirect) { this.redirect = false; g.goto('profile', { mode: 'select', back: 'title' }, 'none'); return; }
    if (!this.p) return;
    this.t += dt;
    this.parts.update(dt);
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    // NEW tags: the selected entry of the Sell grid counts as seen after ~0.4 s
    const sl = TABS[this.tab] === 'sell' && this.sells ? this.sells[this.sellSel] : null;
    (this.seen || (this.seen = new SeenDwell())).tick(this.p, dt, sl && !sl.entry.pet && !sl.entry.hero ? sl.entry : null, () => g.persist());
    if (this.pennySay) { this.pennySay.t += dt; if (this.pennySay.t > this.pennySay.dur) this.pennySay = null; }
    if (this.shake) { this.shake.t -= dt; if (this.shake.t <= 0) this.shake = null; }
    if (this.flash) { this.flash.t -= dt * 1.5; if (this.flash.t <= 0) this.flash = null; }
    if (this.modal) this.modal.t += dt;
    this.tick.t += dt;
    if (this.tick.t > 5) { this.tick.t = 0; this.tick.i++; }
    this.syncT += dt;
    if (this.syncT > SYNC_EVERY && !this.modal) { this.syncT = 0; this.liveSync(); }
    // text fields: live search (debounced) + price typing
    const tab = TABS[this.tab];
    if (this.search && this.search.value !== this.q.text) { this.q.text = this.search.value; this.listT = 0.25; }
    if (this.listT >= 0) { this.listT -= dt; if (this.listT < 0) { this.q.page = 0; this.sel = 0; this.refreshList(); } }
    if (this.priceField) {
      if (this.priceField.focused) { const v = parseInt(String(this.priceField.value).replace(/[^0-9]/g, ''), 10); if (Number.isFinite(v) && v > 0) this.form.unit = clamp(v, 1, MAX_UNIT[this.form.cur]); }
      else if (this.priceField.value !== String(this.form.unit)) this.priceField.value = String(this.form.unit);
    }
    this.ui = layoutUi(this);
    this.placeFields();
    if (this.left || this.t < 0.15) return;
    const typing = (this.search && this.search.focused) || (this.priceField && this.priceField.focused);
    const m = input.menuAny(), p = this.ptr.update(), bd = typing ? 0 : bumpers(this.bump);
    if (this.modal) { this.updateModal(m, p); return; }
    if (typing) {   // keys belong to the text field; a click elsewhere ends typing
      if (p.click && !(this.fieldRect && p.in(this.fieldRect))) { this.search.blur(); this.priceField.blur(); this.commitPrice(); }
      else return;
    }
    if (bd) { this.setTab(this.tab + bd); return; }
    for (let i = 0; i < TABS.length; i++) if (input.pressedKey('Digit' + (i + 1))) { this.setTab(i); return; }
    if (input.pressedKey('Slash') && tab === 'browse') { this.focusField(this.search); return; }
    // wheel: browse pages / sell grid / receipts
    const steps = this.wheel ? this.wheel.take() : 0;
    if (steps) this.scroll(steps, p);
    const rects = this.ui.map((u) => u.r);
    let fi = this.ui.findIndex((u) => u.id === this.focusId);
    if (fi < 0) { fi = this.ui.findIndex((u) => u.home); if (fi < 0) fi = 0; this.focusId = this.ui[fi] && this.ui[fi].id; }
    if (p.moved) {
      const k = p.pick(rects);
      if (k >= 0 && this.ui[k].id !== this.focusId) this.focusId = this.ui[k].id;
      this.chartHover(p);
    }
    const u = this.ui[fi];
    for (const d of ['left', 'right', 'up', 'down']) {
      if (!m[d]) continue;
      if (u && u.adj && (d === 'left' || d === 'right')) { u.adj(d === 'left' ? -1 : 1); continue; }
      if (u && u.vadj && (d === 'up' || d === 'down')) { u.vadj(d === 'up' ? -1 : 1); continue; }
      const nf = navSpatial(rects, fi, d);
      if (nf !== fi && this.ui[nf]) { this.focusId = this.ui[nf].id; if (this.ui[nf].onFocus) this.ui[nf].onFocus(); g.audio.sfx('ui_move', { vol: 0.55 }); }
      else if (u && u.edge) u.edge(d);
    }
    if (p.click) { const k = p.pick(rects); if (k >= 0) { this.focusId = this.ui[k].id; this.activate(this.ui[k], p); return; } }
    if (m.confirm) { this.activate(this.ui[this.ui.findIndex((x) => x.id === this.focusId)]); return; }
    if (m.back) this.leave();
  }
  activate(u, p) { if (u && u.act) u.act(p); }
  focusField(f) { if (!f) return; f.focus(); this.game.audio.sfx('ui_card', { vol: 0.5 }); }
  /** Keep the HTML inputs over their canvas boxes (only shown on their tab). */
  placeFields() {
    const tab = TABS[this.tab], sr = this.rectOf('search'), pr = this.rectOf('price');
    if (this.search) { if (tab === 'browse' && sr && !this.modal) this.search.show({ x: sr.x + 46, y: sr.y + 4, w: sr.w - 56, h: sr.h - 8 }, 24); else this.search.hide(); }
    if (this.priceField) { if (tab === 'sell' && pr && !this.modal) this.priceField.show({ x: pr.x + 40, y: pr.y + 4, w: pr.w - 50, h: pr.h - 8 }, 30); else this.priceField.hide(); }
    this.fieldRect = this.search && this.search.focused ? sr : this.priceField && this.priceField.focused ? pr : null;
  }
  chartHover(p) {
    const c = this.chartGeo;
    if (!c || !this.detail) return;
    const r = { x: c.plot.x, y: c.plot.y, w: c.plot.w, h: c.vol.y + c.vol.h - c.plot.y };
    if (p.in(r)) this.hover = clamp(Math.floor((p.x - c.plot.x) / c.bw), 0, c.n - 1);
    else if (this.focusId !== 'chart') this.hover = -1;
  }
  scroll(steps, p) {
    const tab = TABS[this.tab];
    if (tab === 'browse') { const np = clamp(this.q.page + Math.sign(steps), 0, this.res.pages - 1); if (np !== this.q.page) this.setQuery({ page: np }); }
    else if (tab === 'sell') { const rows = Math.ceil(this.sells.length / SELL_GRID.cols); this.sellScroll = clamp(this.sellScroll + steps, 0, Math.max(0, rows - SELL_GRID.rows)); }
    else if (tab === 'mail') this.recScroll = clamp(this.recScroll + steps, 0, Math.max(0, this.receipts.length - 8));
    void p;
  }
  updateModal(m, p) {
    const md = this.modal, g = this.game;
    if (md.t < 0.15) return;
    const rects = md.rects || [];
    if (md.kind === 'mail') {
      if (m.confirm || m.back || (p.click && md.t > 0.3)) { this.modal = null; g.audio.sfx('ui_confirm', { vol: 0.6 }); }
      return;
    }
    if (m.left || m.right) { md.sel = 1 - md.sel; g.audio.sfx('ui_move', { vol: 0.6 }); }
    if (p.moved) { const k = rects.findIndex((r) => p.in(r.r)); if (k >= 0) md.sel = rects[k].id === 'ok' ? 1 : 0; }
    const ok = () => (md.kind === 'buy' ? this.doBuy() : this.doCancel());
    if (p.click) { const k = rects.findIndex((r) => p.in(r.r)); if (k >= 0) { if (rects[k].id === 'ok') ok(); else { this.modal = null; g.audio.sfx('ui_back'); } } return; }
    if (m.back) { this.modal = null; g.audio.sfx('ui_back'); return; }
    if (m.confirm) { if (md.sel === 1) ok(); else { this.modal = null; g.audio.sfx('ui_back'); } }
  }

  // ------------------------------------------------------------------ helpers used by the views
  sellQuote() { const f = this.form; return quote({ unit: f.unit, qty: f.qty, cur: f.cur, durH: f.durH }); }
  /** Price check of the form vs the fair / suggested price: {label, color, ratio}. */
  priceCheck() {
    const f = this.form;
    if (!f.key) return null;
    const ref = f.sug && f.sug.avg != null ? toSun(f.sug.avg, f.cur) : fairSun(f.key, this.now());
    const ratio = toSun(f.unit, f.cur) / Math.max(1, ref);
    if (ratio < 0.8) return { label: MARKET_CFG.npcTraders ? 'Bargain price: NPC traders will snap it up fast.' : 'Bargain price: other adventurers will snap it up fast.', color: '#2f7a2c', ratio };
    if (ratio <= 1.08) return { label: MARKET_CFG.npcTraders ? 'Fair price: should sell within hours.' : 'Fair price: a good deal for other adventurers.', color: '#2f6a8a', ratio };
    if (ratio <= 1.35) return { label: 'Above market: may take a while to sell.', color: '#b8760a', ratio };
    return { label: 'Far above market: probably will not sell.', color: '#b8361c', ratio };
  }
  /** Price step for +/- by magnitude. */
  priceStep(dir) {
    const f = this.form, u = f.unit;
    const step = f.cur === 'star' ? (u >= 100 ? 10 : 1) : u < 20 ? 1 : u < 200 ? 5 : u < 2000 ? 50 : u < 20000 ? 500 : 5000;
    f.unit = clamp(dir > 0 ? (Math.floor(u / step) + 1) * step : (Math.ceil(u / step) - 1) * step, 1, MAX_UNIT[f.cur]);
    this.game.audio.sfx('ui_move', { vol: 0.5 });
  }
  render(ctx) { renderMarket(ctx, this); }
}
export { CATEGORIES, RARITY_FILTER, SORTS, DURATIONS, RARITY_ORDER, keyOf, anyTok };
