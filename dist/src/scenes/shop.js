// NEKO'S SHOP (GDD_V4 §8): Neko the cat-hearted shop keeper sells Supplies (potions, scrolls, boxes, treats), Pets
// (+1 copy each) and a daily rotating stock of 6 equipment pieces (seeded by the local date), and buys back unworn
// equipment (25 %) and materials (5-40 each). Gold balance, quantity confirm dialogs, "not enough gold" feedback and
// Neko reacting in speech bubbles. Prices / stock rules: src/data/shop.js; transactions: game/inventory.js.
// Mouse (hover, click, wheel), keyboard (arrows / WASD, Enter, Esc, Q / E or 1 / 2 = tabs) and gamepad (LB / RB tabs).
// V4.1 Star tab: Full ATpower Refill (was Stamina until 2026-10-20), Legendary Equipment Box, AP Reset Scroll, EXP Scroll x3, pet copies - paid in Star
// Tokens (data/shop.js STAR_OFFERS, inventory.buyOffer kind 'star').
// V5.1: 2 rotating Daily Specials join the Supplies row (8 narrow cards), Today's Gear may roll a MYTHIC piece (25,000
// Gold), Star tab adds "Mythic Box + Gold Key", "Golden BP XP Ticket" and the "Mythic of the Day" (30 Star Tokens, one per day).
// Town Friendship: Sun-Token prices already include Neko's discount and sell values her bonus (game/inventory.js); a
// '-5%' badge marks discounted cards and the 'Neko (heart) Lv N' pill (key F, pad Y) opens the friendship overlay.
// V10 (user): no equipment for sale any more - "Today's Stock" = 6 adventure buffs (elixirs, boosts, stamina / EXP items)
// and sometimes materials, each with 1-5 in stock per day (data/shop.dailyStock, inventory.buyOffer kind 'daily');
// the Star tab lost its gear offers (Legendary Box, Mythic Box, Mythic of the Day).
// params {back: 'hub', tab: 'buy'|'sell'|'star', theme}
import { act } from '../game/acts.js';   // paid actions go through the server
import { tickAt } from '../game/atpower.js';   // ATpower (PvP energy): the Star tab refill
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, vignette, roundRect, measure, drawSprite, drawShadow, rgba } from '../core/render.js';
import { Particles } from '../core/particles.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { activeProfile, loadProfiles, heroData } from '../game/profile.js';
import { shopOffers, buyOffer, maxBuy, sellables, sellEntry, petCount, petFree, itemByUid, countOf, equippedMap, isNew, SeenDwell } from '../game/inventory.js';
import { itemName, itemDef, rarityOf, CONSUMABLES, starterBoxGear, STARTER_BOX_PLUS, gearLine } from '../data/items.js';
import { huntPiece, huntEntry } from '../game/hunt_equip.js';   // job starter box contents (right panel)
import { ytIcon } from '../data/yt_items.js';
import { PETS } from '../data/pets.js';
import { nekoLine, msToRestock, PET_PRICE } from '../data/shop.js';
import { themeBg } from '../data/hub_themes.js';
import { drawPet } from '../game/pet.js';
import { screenBg, chunky, cream, ink, glyph, hintRow, anyTok, Pointer, Motes, spotlight, chevron, INK, INK_SOFT } from './screens_ui.js';
import { itemTile, goldCoin, goldPill, starToken, starPill, fmtGold, speechBubble, wrapLines, heroInfo } from './hub_ui.js';
import { itemCard, petLines, navSpatial, bumpers, padFace, backButton, pillButton, wheel } from './hub_items.js';
import { nekoPerk } from '../game/town_bonds.js';   // Town Friendship: Neko's shop perk (F / pill opens the panel)
import { heartIcon } from './town_bond.js';
import { drawKeys } from './screens_ui.js';
import { T as descT } from './codex_text.js';   // descriptions: Thai in Thai mode (labels stay English)

const TABS = ['buy', 'sell', 'star'];   // V4.1: 'star' = premium goods for Star Tokens
const LEFT = { x: 30, w: 440 };
const MID = { x: 490, y: 196, w: 930 };
const RIGHT = { x: 1440, y: 120, w: 450, h: 884 };
const BACK = { x: 1850, y: 62, r: 38 };
const NEKO = { x: 250, feet: 640, h: 400 };
const SELL = { cols: 7, ts: 100, gx: 32, gy: 44, rows: 5 };
const NEKO_SPRITE = 'heroes/skins/snowjade_';   // Snow Jade, same as the camp Neko (hub_neko.js; user 2026-10-30: "neko ข้างในร้านค้า ยังเป็นตัวเก่า")
const FRIEND = { x: LEFT.x + 14, y: 948, w: LEFT.w - 28, h: 54 };   // Town Friendship pill (key F)
// Buy / Star rows scroll sideways when their cards do not fit (more pets / supplies than the panel is wide):
// wheel (vertical or horizontal / shift), drag the row, drag the thin bar under it or click its track, edge arrows,
// keys / pad follow the focus. Everything is clipped to VIEW (nothing draws over Neko or the side panel).
const VIEW = { x: MID.x - 6, w: MID.w + 12 };
const DRAG_SLOP = 10;    // px before a press on a card becomes a drag-scroll (a click without a drag buys)
const ARROW_W = 44;      // edge arrows (shown while more cards hide that way)

export default class ShopScene {
  constructor(game) {
    this.game = game; this.t = 0; this.left = false; this.tab = 0; this.focus = 0; this.sellSel = 0; this.sellScroll = 0;
    this.confirm = null; this.msg = null; this.bubble = null; this.bump = {}; this.rects = { cards: [], tabs: [] };
    this.ptr = new Pointer(); this.parts = new Particles(); this.motes = new Motes(26, { colors: ['#ffe27a', '#ffd890', '#fff1c0'], size: 0.8 });
    this.rowS = {}; this.drag = null;   // row scroll {key: {s (shown), to (target)}}, mouse drag
    this.nekoHop = 0; this.nekoHopV = 0; this.nekoShake = 0; this.nekoHappy = 0; this.goldShake = 0; this.goldFlash = 0; this.browseN = 0;
  }
  enter(params = {}) {
    const g = this.game;
    loadProfiles(g);
    this.p = activeProfile(g);
    if (!this.p) { this.redirect = true; return; }
    g.audio.music('calm');
    this.back = params.back || 'hub';
    this.tab = Math.max(0, TABS.indexOf(params.tab));
    this.themeId = params.theme || this.p.hubTheme || 'sakuracamp';
    this.wheel = wheel();
    this.refresh();
    this.focusFirstOffer();
    this.say(nekoLine('greet', this.p.name), 3.4);
  }
  exit() { if (this.wheel) this.wheel.destroy(); }
  refresh() {
    this.perk = nekoPerk(this.p);
    this.offers = shopOffers(this.p);
    this.sells = sellables(this.p);
    this.sellSel = clamp(this.sellSel, 0, Math.max(0, this.sells.length - 1));
  }
  say(s, dur = 3) { this.bubble = { s, t: 0, dur }; }
  toast(s, color = '#ffe08a') { this.msg = { s, t: 2.6, color }; }
  hop(v = 360) { if (this.nekoHop <= 0.01) this.nekoHopV = v; }
  setTab(i) {
    i = (i + TABS.length) % TABS.length;
    if (i === this.tab) return;
    this.tab = i; this.confirm = null;
    this.refresh();
    this.focusFirstOffer();
    this.game.audio.sfx('ui_card', { vol: 0.6 });
    this.say(nekoLine(i === 1 ? 'sell' : 'browse', this.p.name), 2.4);
  }
  /** Town Friendship overlay for Neko (prices refresh when it closes). */
  openFriend() {
    this.game.audio.sfx('ui_confirm', { vol: 0.7 });
    this.confirm = null;
    this.game.pushOverlay('townbond', { npc: 'neko', onClose: (r) => { this.refresh(); if (r && r.leveled) { this.hop(400); this.nekoHappy = 1.5; this.say(nekoLine('buy', this.p.name), 2.8); } } });
  }
  leave() {
    if (this.left) return;
    this.left = true;
    this.game.audio.sfx('ui_back');
    this.game.persist();
    this.game.goto(this.back, { from: 'shop' }, 'fade');
  }

  // ------------------------------------------------------------------ buy / sell
  /** Selected thing: {kind:'offer', o} | {kind:'sell', s} | null */
  current() {
    if (TABS[this.tab] === 'sell') { const s = this.sells[this.sellSel]; return s ? { kind: 'sell', s } : null; }
    const u = this.ui && this.ui[this.focus];
    if (u && u.id === 'offer') return { kind: 'offer', o: this.offers[u.i] };
    if (u && u.id === 'action' && this.lastOffer != null) return { kind: 'offer', o: this.offers[this.lastOffer] };
    return null;
  }
  tryBuy(o) {
    const g = this.game;
    if (!o) return;
    if (o.sold) { g.audio.sfx('ui_back'); this.say(nekoLine('soldOut', this.p.name), 2.6); this.toast('Sold out — new stock tomorrow!', '#ffb0a0'); return; }
    const max = maxBuy(this.p, o);
    if (max < 1) {
      if (o.cur === 'star' && (this.p.stars || 0) < o.price) this.poorStars(o.price);
      else if (o.cur === 'star' && o.so.give === 'atpower') { g.audio.sfx('ui_back'); this.toast('Your ATpower is already full!', '#ffb0a0'); }
      else if (o.cur !== 'star' && (this.p.gold || 0) < o.price) this.poor(o.price);
      else { g.audio.sfx('ui_back'); this.toast(o.kind === 'daily' && !o.left ? 'Sold out! New stock tomorrow.' : 'You cannot carry more of that!', '#ffb0a0'); }
      return;
    }
    this.confirm = { mode: 'buy', o, n: 1, max, t: 0, sel: 1, rects: [] };
    g.audio.sfx('ui_card', { vol: 0.7 });
  }
  poor(price) {
    const g = this.game;
    g.audio.sfx('ui_back'); g.audio.sfx('hit', { vol: 0.3 });
    this.goldShake = 0.5; this.nekoShake = 0.6;
    this.say(nekoLine('poor', this.p.name), 2.8);
    this.toast(`Not enough Gold Tokens! You need ${fmtGold(price - (this.p.gold || 0))} more.`, '#ff9a8a');
  }
  poorStars(price) {
    const g = this.game;
    g.audio.sfx('ui_back'); g.audio.sfx('hit', { vol: 0.3 });
    this.starShake = 0.5; this.nekoShake = 0.6;
    this.say(nekoLine('poor', this.p.name), 2.8);
    this.toast(`Not enough Star Tokens! You need ${price - (this.p.stars || 0)} more. Get them from daily rewards, expeditions and the Battle Pass.`, '#ff9a8a');
  }
  trySell(s) {
    const g = this.game;
    if (!s) { g.audio.sfx('ui_back', { vol: 0.5 }); return; }
    const max = s.entry.base ? 1 : s.entry.n;
    this.confirm = { mode: 'sell', s, n: s.entry.base ? 1 : Math.min(max, 1), max, t: 0, sel: 1, rects: [] };
    g.audio.sfx('ui_card', { vol: 0.7 });
  }
  doConfirm() {
    const g = this.game, c = this.confirm;
    if (!c) return;
    if (c.mode === 'buy') {
      this.confirm = null;
      act(g, 'shop.buy', { kind: c.o.kind, id: c.o.id, idx: c.o.idx, n: c.n }, (r) => {
      if (!r.ok) {
        if (r.reason === 'gold') this.poor(c.o.price * c.n);
        else if (r.reason === 'stars') this.poorStars(c.o.price * c.n);
        else if (r.reason === 'sold') { this.say(nekoLine('soldOut', this.p.name)); this.toast('Sold out!', '#ffb0a0'); }
        else this.toast('No room in your bag!', '#ffb0a0');
      } else {
        const nm = offerName(c.o);
        g.audio.sfx('pickup', { vol: 0.8 }); g.audio.sfx(c.o.kind === 'supply' ? 'ui_confirm' : 'blessing', { vol: 0.5 });
        const petId = c.o.kind === 'pet' ? c.o.id : c.o.pet;
        this.say(nekoLine(petId ? 'buyPet' : 'buy', this.p.name), 2.8);
        this.toast(petId ? `${nm} joins your camp! (x${petCount(this.p, petId)} owned)` : c.o.cur === 'star' && c.o.so.give === 'atpower' ? `ATpower refilled!  -${r.cost} Star Tokens`
          : `Bought ${c.n > 1 ? c.n + 'x ' : ''}${nm}!  -${fmtGold(r.cost)} ${c.o.cur === 'star' ? 'Star Tokens' : 'Gold Tokens'}`, '#b8f07a');
        this.hop(380); this.nekoHappy = 1.2; if (c.o.cur === 'star') this.starFlash = 1; else this.goldFlash = 1;
        const r0 = this.cardRect();
        if (r0) this.parts.burst(c.o.kind === 'daily' || c.o.kind === 'pet' ? 'confetti' : 'holy', r0.x + r0.w / 2, r0.y + r0.h / 2, c.o.kind === 'supply' ? 16 : 34, { r: 50 });
        if (c.o.cur !== 'star') this.coinBurst(-1);
      }
      this.refresh();
      });
    } else {
      this.confirm = null;
      act(g, 'shop.sell', { tab: c.s.tab, index: c.s.index, n: c.n }, (r) => {
      if (r.ok) {
        g.audio.sfx('pickup', { vol: 0.8 }); g.audio.sfx('ui_confirm', { vol: 0.5 });
        this.say(nekoLine('sell', this.p.name), 2.6);
        this.toast(`Sold ${r.n > 1 ? r.n + 'x ' : ''}${itemName(c.s.entry)}  +${fmtGold(r.gain)} Gold Tokens`, '#ffe27a');
        this.hop(300); this.nekoHappy = 0.8; this.goldFlash = 1;
        this.coinBurst(1);
      } else { g.audio.sfx('ui_back'); this.toast(r.reason === 'worn' ? 'A hero is wearing that!' : 'Cannot sell that.', '#ffb0a0'); }
      this.refresh();
      });
    }
  }
  /** Coins fly into (+1) or out of (-1) the gold pill. */
  coinBurst(dir) {
    const gx = LEFT.x + LEFT.w / 2, gy = 806;
    for (let i = 0; i < 10; i++) this.parts.emit('holy', gx + (Math.random() - 0.5) * 120, gy + (Math.random() - 0.5) * 30, { n: 1, color: '#ffd23f' });
    this.coins = (this.coins || []).concat(Array.from({ length: 8 }, (_, i) => ({ t: -i * 0.05, dir, x: gx + (Math.random() - 0.5) * 60, y: gy, vx: (Math.random() - 0.5) * 300, vy: -260 - Math.random() * 200 })));
  }
  cardRect() {
    if (TABS[this.tab] === 'sell') return this.sellRect(this.sellSel);
    const u = this.ui && this.ui[this.focus];
    return u ? u.r : null;
  }

  // ------------------------------------------------------------------ layout (buy tab)
  buildUi() {
    const ui = [], rows = [];
    this.rows = rows;
    TABS.forEach((tb, i) => ui.push({ id: 'tab', i, r: { x: MID.x + i * 206, y: 112, w: 194, h: 62 } }));
    if (TABS[this.tab] === 'buy') {
      const sup = this.offers.filter((o) => o.kind === 'supply'), pets = this.offers.filter((o) => o.kind === 'pet'), gear = this.offers.filter((o) => o.kind === 'daily');
      const row = (key, list, y, w, h, gap) => this.layRow(ui, rows, key, list, y, w, h, gap);
      row('buy:sup', sup, MID.y + 50, sup.length > 6 ? 108 : 142, 188, sup.length > 6 ? 9 : 14);   // V5.1 + Daily Specials
      row('buy:pet', pets, MID.y + 300, pets.length > 3 ? 146 : 296, 188, pets.length > 3 ? 10 : 21);   // narrow cards once > 3
      row('buy:day', gear, MID.y + 550, 142, 206, 14);
    } else if (TABS[this.tab] === 'star') {
      const row = (key, list, y, w, h, gap) => this.layRow(ui, rows, key, list, y, w, h, gap);
      const st = this.offers.filter((o) => o.kind === 'star');
      const goods = st.filter((o) => !o.pet && !o.so.starterBox), boxes = st.filter((o) => o.so.starterBox);
      row('star:goods', goods, MID.y + 56, goods.length > 6 ? 124 : goods.length > 4 ? 146 : 196, 214, goods.length > 6 ? 8 : goods.length > 4 ? 10 : 24);
      row('star:box', boxes, MID.y + 330, 100, 214, 5);   // job starter boxes (user 2026-10-30): all 9 in one strip
      const sp = st.filter((o) => o.pet);
      row('star:pet', sp, MID.y + 604, sp.length > 3 ? 146 : 296, 188, sp.length > 3 ? 10 : 21);
    }
    ui.push({ id: 'action', r: { x: RIGHT.x + 30, y: RIGHT.y + RIGHT.h - 92, w: RIGHT.w - 60, h: 70 } });
    ui.push({ id: 'back', r: { x: BACK.x - BACK.r, y: BACK.y - BACK.r, w: BACK.r * 2, h: BACK.r * 2 } });
    ui.push({ id: 'friend', r: FRIEND });
    this.ui = ui;
    if (!this.ui[this.focus]) this.focus = 0;
  }
  /** One row of offer cards: centred when it fits, else a side-scrolling strip inside VIEW (scroll kept per row key). */
  layRow(ui, rows, key, list, y, w, h, gap) {
    const total = list.length * w + Math.max(0, list.length - 1) * gap;
    const max = Math.max(0, total - VIEW.w), st = this.rowS[key] || (this.rowS[key] = { s: 0, to: 0 });
    st.to = clamp(st.to, 0, max); st.s = clamp(st.s, 0, max);   // stock / pets changed: stay in range
    const x0 = max > 0 ? VIEW.x - Math.round(st.s) : MID.x + (MID.w - total) / 2;
    const R = { key, y, h, w, gap, n: list.length, total, max, st, x0 };
    list.forEach((o, k) => {
      const r = { x: x0 + k * (w + gap), y, w, h };
      ui.push({ id: 'offer', i: this.offers.indexOf(o), r, row: R, vis: r.x + r.w > VIEW.x + 4 && r.x < VIEW.x + VIEW.w - 4 });
    });
    rows.push(R);
    return R;
  }
  rowAt(x, y) { return (this.rows || []).find((R) => x >= VIEW.x && x <= VIEW.x + VIEW.w && y >= R.y - 6 && y <= R.y + R.h + 24) || null; }
  scrollRow(R, to, now = false) { if (!R) return; R.st.to = clamp(to, 0, R.max); if (now) R.st.s = R.st.to; }
  /** Keys / pad: bring card u fully into view (with a little margin). */
  reveal(u) {
    const R = u && u.row;
    if (!R || R.max <= 0) return;
    const lx = u.r.x - R.x0, m = 24;   // card x inside the strip
    if (lx - m < R.st.to) this.scrollRow(R, lx - m);
    else if (lx + u.r.w + m > R.st.to + VIEW.w) this.scrollRow(R, lx + u.r.w + m - VIEW.w);
  }
  /** Thin scrollbar under an overflowing row (drawn + hit-tested from the same numbers). */
  rowBar(R) {
    if (!R || R.max <= 0) return null;
    const x = VIEW.x + 10, w = VIEW.w - 20, y = R.y + R.h + 9, h = 8;
    const tw = Math.max(60, Math.round(w * VIEW.w / R.total)), tx = x + (w - tw) * (R.st.s / R.max);
    return { x, y, w, h, tw, tx, hit: { x, y: y - 6, w, h: h + 12 } };
  }
  /** Edge arrows of a row: {l, r} rects (null when that side is at its end). */
  rowArrows(R) {
    if (!R || R.max <= 0) return { l: null, r: null };
    const y = R.y + R.h / 2 - 36, h = 72;
    return { l: R.st.s > 2 ? { x: VIEW.x, y, w: ARROW_W, h } : null, r: R.st.s < R.max - 2 ? { x: VIEW.x + VIEW.w - ARROW_W, y, w: ARROW_W, h } : null };
  }
  /** Mouse / wheel scrolling of the Buy / Star rows. Returns true when the pointer input was used this frame. */
  updateRows(p, dt) {
    const mouse = input.mouse;
    for (const R of this.rows || []) { const st = R.st; st.s += (st.to - st.s) * Math.min(1, dt * 14); if (Math.abs(st.to - st.s) < 0.5) st.s = st.to; }
    const px = this.wheel && this.wheel.takeH ? this.wheel.takeH() : 0;
    if (px && !this.drag) {
      const u = this.ui[this.focus];
      const R = this.rowAt(p.x, p.y) || (u && u.row && u.row.max > 0 ? u.row : null) || (this.rows || []).find((r) => r.max > 0);
      if (R && R.max > 0) this.scrollRow(R, R.st.to + px);
    }
    const d = this.drag;
    if (d) {
      const R = (this.rows || []).find((r) => r.key === d.key);
      if (!R) { this.drag = null; return true; }
      if (d.kind === 'thumb') { const b = this.rowBar(R); if (b) this.scrollRow(R, (mouse.x - d.grab - b.x) / Math.max(1, b.w - b.tw) * R.max, true); }
      else {
        const dx = mouse.x - d.x0;
        if (!d.moved && Math.abs(dx) > DRAG_SLOP) d.moved = true;
        if (d.moved) this.scrollRow(R, d.s0 - dx, true);
      }
      if (!mouse.down) {   // released anywhere: a press that never became a drag = a click on that card
        this.drag = null;
        if (d.kind === 'row' && !d.moved && d.offer != null) { const k = this.ui.findIndex((u) => u.id === 'offer' && u.i === d.offer); if (k >= 0) { this.focus = k; this.activate(this.ui[k]); } }
      }
      return true;
    }
    if (!p.click) return false;
    const pr = mouse.pressY != null ? { x: mouse.pressX, y: mouse.pressY } : { x: p.x, y: p.y };   // hit-test at the press point
    const inR = (r) => r && pr.x >= r.x && pr.x <= r.x + r.w && pr.y >= r.y && pr.y <= r.y + r.h;
    for (const R of this.rows || []) {
      if (R.max <= 0) continue;
      const a = this.rowArrows(R);
      if (inR(a.l) || inR(a.r)) { this.scrollRow(R, R.st.to + (inR(a.l) ? -1 : 1) * VIEW.w * 0.75); this.game.audio.sfx('ui_move', { vol: 0.5 }); return true; }
      const b = this.rowBar(R);
      if (b && inR(b.hit)) {
        if (pr.x >= b.tx && pr.x <= b.tx + b.tw) { if (mouse.down) this.drag = { kind: 'thumb', key: R.key, grab: pr.x - b.tx }; }
        else this.scrollRow(R, R.st.to + Math.sign(pr.x - (b.tx + b.tw / 2)) * VIEW.w * 0.75);
        return true;
      }
    }
    const R = this.rowAt(pr.x, pr.y);
    if (!R || R.max <= 0) return false;   // rows that fit keep the instant click
    const u = this.ui.find((x) => x.id === 'offer' && x.row === R && x.vis && inR(x.r));
    if (!mouse.down) {   // pressed + released between two frames
      if (Math.abs(mouse.x - pr.x) > DRAG_SLOP) { this.scrollRow(R, R.st.to - (mouse.x - pr.x), true); return true; }
      if (u) { this.focus = this.ui.indexOf(u); this.activate(u); }
      return true;
    }
    this.drag = { kind: 'row', key: R.key, x0: pr.x, s0: R.st.to, moved: false, offer: u ? u.i : null };
    if (u) this.focus = this.ui.indexOf(u);
    return true;
  }
  focusFirstOffer() { this.buildUi(); const k = this.ui.findIndex((u) => u.id === 'offer' && u.vis); this.focus = k >= 0 ? k : Math.max(0, this.ui.findIndex((u) => u.id === 'offer')); }
  sellRect(i) {
    const row = Math.floor(i / SELL.cols) - this.sellScroll, c = i % SELL.cols;
    if (row < 0 || row >= SELL.rows) return null;
    const total = SELL.cols * SELL.ts + (SELL.cols - 1) * SELL.gx, x0 = MID.x + (MID.w - total) / 2;
    return { x: x0 + c * (SELL.ts + SELL.gx), y: MID.y + 70 + row * (SELL.ts + SELL.gy), w: SELL.ts, h: SELL.ts };
  }
  ensureSellVisible() {
    const row = Math.floor(this.sellSel / SELL.cols);
    if (row < this.sellScroll) this.sellScroll = row;
    if (row >= this.sellScroll + SELL.rows) this.sellScroll = row - SELL.rows + 1;
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    if (this.redirect) { this.redirect = false; g.goto('profile', { mode: 'select', back: 'title' }, 'none'); return; }
    if (!this.p) return;
    this.t += dt;
    this.parts.update(dt); this.motes.update(dt);
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    // NEW tags: the selected entry of the Sell tab counts as seen after ~0.4 s
    const sl = this.sells && TABS[this.tab] === 'sell' && !this.confirm ? this.sells[this.sellSel] : null;
    (this.seen || (this.seen = new SeenDwell())).tick(this.p, dt, sl ? sl.entry : null, () => g.persist());
    if (this.bubble) { this.bubble.t += dt; if (this.bubble.t > this.bubble.dur) this.bubble = null; }
    if (this.nekoHop > 0 || this.nekoHopV > 0) { this.nekoHopV -= 1500 * dt; this.nekoHop = Math.max(0, this.nekoHop + this.nekoHopV * dt); if (this.nekoHop <= 0) this.nekoHopV = 0; }
    this.nekoShake = Math.max(0, this.nekoShake - dt); this.nekoHappy = Math.max(0, this.nekoHappy - dt);
    this.goldShake = Math.max(0, this.goldShake - dt); this.goldFlash = Math.max(0, this.goldFlash - dt * 1.5);
    this.starShake = Math.max(0, (this.starShake || 0) - dt); this.starFlash = Math.max(0, (this.starFlash || 0) - dt * 1.5);
    for (const c of this.coins || []) { c.t += dt; if (c.t > 0) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 1100 * dt; } }
    if (this.coins) this.coins = this.coins.filter((c) => c.t < 0.9);
    if (!this.bubble && this.t > 6 && Math.random() < dt * 0.08) this.say(nekoLine('idle', this.p.name), 3);
    this.buildUi();
    if (this.left || this.t < 0.15) return;
    const m = input.menuAny(), p = this.ptr.update(), bd = bumpers(this.bump);
    if (this.confirm) { this.updateConfirm(m, p, dt); return; }
    if (bd) { this.setTab(this.tab + bd); return; }
    if (input.pressedKey('Digit1')) { this.setTab(0); return; }
    if (input.pressedKey('Digit2')) { this.setTab(1); return; }
    if (input.pressedKey('Digit3')) { this.setTab(2); return; }
    if (input.pressedKey('KeyF') || padFace(this.bump, 'y')) { this.openFriend(); return; }
    if (TABS[this.tab] === 'sell') { this.updateSell(m, p); return; }
    const rects = this.ui.map((u) => u.r);
    // the pointer picks only cards that are on screen, and only inside the row viewport
    const inView = p.x >= VIEW.x && p.x <= VIEW.x + VIEW.w;
    const pickRects = this.ui.map((u) => (u.id !== 'offer' || (u.vis && inView) ? u.r : null));
    const prevFocus = this.focus;
    if (this.updateRows(p, dt)) return;
    if (p.moved && !this.drag) { const k = p.pick(pickRects); if (k >= 0) this.focus = k; }
    for (const d of ['up', 'down', 'left', 'right']) {
      if (!m[d]) continue;
      const f = navSpatial(rects, this.focus, d);
      if (f !== this.focus) { this.focus = f; g.audio.sfx('ui_move', { vol: 0.6 }); this.reveal(this.ui[f]); }
    }
    const u = this.ui[this.focus];
    if (u && u.id === 'offer') this.lastOffer = u.i;
    if (this.focus !== prevFocus && u && u.id === 'offer' && ++this.browseN % 5 === 0 && !this.bubble) this.say(nekoLine('browse', this.p.name), 2.2);
    if (p.click) { const k = p.pick(pickRects); if (k >= 0) { this.focus = k; this.activate(this.ui[k]); return; } }
    if (m.confirm) { this.activate(u); return; }
    if (m.back) this.leave();
  }
  activate(u) {
    if (!u) return;
    if (u.id === 'tab') this.setTab(u.i);
    else if (u.id === 'offer') { this.lastOffer = u.i; this.tryBuy(this.offers[u.i]); }
    else if (u.id === 'action') { const c = this.current(); if (c && c.kind === 'offer') this.tryBuy(c.o); }
    else if (u.id === 'back') this.leave();
    else if (u.id === 'friend') this.openFriend();
  }
  updateSell(m, p) {
    const g = this.game, n = this.sells.length, C = SELL.cols;
    const steps = this.wheel ? this.wheel.take() : 0;
    const maxScroll = Math.max(0, Math.ceil(n / C) - SELL.rows);
    if (steps) this.sellScroll = clamp(this.sellScroll + steps, 0, maxScroll);
    if (p.moved) for (let i = this.sellScroll * C; i < Math.min(n, (this.sellScroll + SELL.rows) * C); i++) { const r = this.sellRect(i); if (r && p.in(r)) this.sellSel = i; }
    if (p.click) {
      const tabs = this.ui.filter((u) => u.id === 'tab');
      const ti = tabs.findIndex((u) => p.in(u.r));
      if (ti >= 0) { this.setTab(ti); return; }
      const bu = this.ui.find((u) => u.id === 'back');
      if (bu && p.in(bu.r)) { this.leave(); return; }
      if (p.in(FRIEND)) { this.openFriend(); return; }
      const au = this.ui.find((u) => u.id === 'action');
      if (au && p.in(au.r)) { this.trySell(this.sells[this.sellSel]); return; }
      for (let i = this.sellScroll * C; i < Math.min(n, (this.sellScroll + SELL.rows) * C); i++) {
        const r = this.sellRect(i);
        if (r && p.in(r)) { if (this.sellSel === i) this.trySell(this.sells[i]); this.sellSel = i; g.audio.sfx('ui_move', { vol: 0.5 }); return; }
      }
    }
    let s = this.sellSel;
    if (m.left && s % C > 0) s--;
    if (m.right && s % C < C - 1 && s + 1 < n) s++;
    if (m.down && s + C < n) s += C;
    if (m.up) { if (s - C >= 0) s -= C; }
    if (s !== this.sellSel) { this.sellSel = s; this.ensureSellVisible(); g.audio.sfx('ui_move', { vol: 0.5 }); }
    if (m.confirm) this.trySell(this.sells[this.sellSel]);
    if (m.back) this.leave();
  }
  updateConfirm(m, p, dt) {
    const g = this.game, c = this.confirm;
    c.t += dt;
    const stack = c.max > 1;
    if (stack) {
      let n = c.n;
      if (m.left) n--;
      if (m.right) n++;
      if (m.down) n -= 10;
      if (m.up) n += 10;
      n = clamp(n, 1, c.max);
      if (n !== c.n) { c.n = n; g.audio.sfx('ui_move', { vol: 0.6 }); }
    } else if (m.left || m.right) { c.sel = 1 - c.sel; g.audio.sfx('ui_move', { vol: 0.6 }); }
    if (p.moved) { const k = p.pick(c.rects.map((r) => r && r.r)); if (k >= 0 && c.rects[k].id !== 'minus' && c.rects[k].id !== 'plus' && c.rects[k].id !== 'all') c.sel = c.rects[k].id === 'ok' ? 1 : 0; }
    if (p.click) {
      const k = p.pick(c.rects.map((r) => r && r.r));
      if (k < 0) return;
      const id = c.rects[k].id;
      if (id === 'minus') c.n = Math.max(1, c.n - 1);
      else if (id === 'plus') c.n = Math.min(c.max, c.n + 1);
      else if (id === 'all') c.n = c.max;
      else if (id === 'ok') this.doConfirm();
      else { this.confirm = null; g.audio.sfx('ui_back'); }
      return;
    }
    if (m.back) { this.confirm = null; g.audio.sfx('ui_back'); return; }
    if (m.confirm && c.t > 0.12) { if (c.sel === 1 || stack) this.doConfirm(); else { this.confirm = null; g.audio.sfx('ui_back'); } }
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t;
    screenBg(ctx, themeBg(this.themeId, (id) => assets.has(id)), 0.62, { zoom: 1.12, tint: '#120814' });
    this.motes.render(ctx, 0.5);
    vignette(ctx, 0.45);
    if (!this.p) return;
    if (!this.ui) this.buildUi();
    const k = easeOutCubic(clamp(t / 0.3, 0, 1));
    ctx.save(); ctx.globalAlpha = k;
    panel(ctx, MID.x + MID.w / 2 - 270, -6, 540, 104, 'wood', { seed: 61 });
    chunky(ctx, "NEKO'S SHOP", MID.x + MID.w / 2, 48, 62, { gradient: ['#fff8d8', '#ffc0d0'] });
    this.renderNeko(ctx);
    this.renderTabs(ctx);
    if (TABS[this.tab] === 'sell') this.renderSell(ctx); else this.renderBuy(ctx);
    this.renderSide(ctx);
    const bu = this.ui.find((u) => u.id === 'back');
    backButton(ctx, BACK.x, BACK.y, BACK.r, this.isFocus(bu) || this.ptr.in(bu.r));
    ctx.restore();
    this.parts.render(ctx);
    for (const c of this.coins || []) if (c.t > 0) goldCoin(ctx, c.x, c.y, 13);
    if (this.confirm) this.renderConfirm(ctx);
    if (this.msg) {
      const a = Math.min(1, this.msg.t * 3), w = measure(ctx, this.msg.s, 28, 'body', 800) + 60, cx = MID.x + MID.w / 2;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(16,8,6,0.92)'; roundRect(ctx, cx - w / 2, 982 - 30, w, 56, 28); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = this.msg.color; ctx.stroke();
      text(ctx, this.msg.s, cx, 980, { size: 28, font: 'body', weight: 800, color: this.msg.color, sw: 0 });
      ctx.restore();
    }
    const pad = input.lastKind === 'pad';
    const hints = this.confirm
      ? [[[anyTok('move')], this.confirm.max > 1 ? 'Amount' : 'Choose'], [[anyTok('confirm')], this.confirm.mode === 'buy' ? 'Buy' : 'Sell'], [[anyTok('back')], 'Cancel']]
      : [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], TABS[this.tab] === 'sell' ? 'Sell' : 'Buy'], [[pad ? 'LB' : 'Q', '/', pad ? 'RB' : 'E'], 'Buy / Sell / Stars'], [[pad ? 'pad:Y' : 'F'], 'Friendship'], [[anyTok('back')], 'Camp']];
    hintRow(ctx, hints, { y: H - 26, size: 23 });
  }
  isFocus(u) { return !this.confirm && u && this.ui[this.focus] === u && TABS[this.tab] !== 'sell'; }

  renderNeko(ctx) {
    const t = this.t, x = NEKO.x, feet = NEKO.feet;
    spotlight(ctx, x, feet, 200, '#ff9ac0', 0.7);
    glow(ctx, x, feet - 200, 260, '#ffd0e0', 0.12 + this.nekoHappy * 0.15);
    drawShadow(ctx, x, feet, 90, 22, 0.45);
    const f = this.nekoHappy > 0.4 ? 2 : this.nekoShake > 0 ? 0 : (t % 6 > 5.4 ? 2 : 0);
    const id = assets.has(NEKO_SPRITE + f) ? NEKO_SPRITE + f : `heroes/sera_${f}`;
    const shake = this.nekoShake > 0 ? Math.sin(t * 40) * 10 * this.nekoShake : 0;
    const flip = this.nekoShake > 0 ? Math.sin(t * 18) > 0 : false;
    drawSprite(ctx, id, x + shake, feet - this.nekoHop, { h: NEKO.h, flip, sy: 1 + Math.sin(t * 2.4) * 0.012 });
    // name plate with cat ears
    const py = feet + 40;
    ctx.fillStyle = '#7a1e18';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 60, py - 20); ctx.lineTo(x + s * 84, py - 50); ctx.lineTo(x + s * 96, py - 14); ctx.closePath(); ctx.fill(); }
    panel(ctx, x - 150, py - 30, 300, 66, 'wood', { seed: 62 });
    chunky(ctx, 'Neko', x, py + 1, 40, { gradient: ['#fff0f4', '#ffb0c8'] });
    text(ctx, 'Shopkeeper  ·  part cat, all business', x, py + 54, { size: 19, font: 'body', weight: 800, italic: true, color: '#f6e0e8', stroke: '#1a0a0e', sw: 4 });
    // gold balance
    const gy = 806;
    goldPill(ctx, this.p.gold || 0, LEFT.x + LEFT.w / 2, gy, { size: 40, align: 'center', shake: this.goldShake, t, flash: this.goldFlash, border: this.goldShake > 0 ? '#ff6a4a' : undefined });
    // V4.1 Star Token balance in the header (top-left)
    starPill(ctx, this.p.stars || 0, LEFT.x + LEFT.w / 2, 56, { size: 34, align: 'center', shake: this.starShake, t, flash: this.starFlash, border: this.starShake > 0 ? '#ff6a4a' : undefined });
    text(ctx, 'Star Tokens', LEFT.x + LEFT.w / 2, 100, { size: 18, font: 'body', weight: 800, color: '#e6d0ff', stroke: '#120a08', sw: 4 });
    text(ctx, 'Gold Tokens', LEFT.x + LEFT.w / 2, gy + 50, { size: 20, font: 'body', weight: 800, color: '#e6d4ab', stroke: '#120a08', sw: 4 });
    text(ctx, 'Earn Gold Tokens by winning rooms (boss rooms pay most!),', LEFT.x + LEFT.w / 2, gy + 96, { size: 18, font: 'body', weight: 700, italic: true, color: '#cfc2a8', stroke: '#120a08', sw: 3, maxWidth: LEFT.w - 10 });
    text(ctx, 'opening boxes and selling to Neko.', LEFT.x + LEFT.w / 2, gy + 120, { size: 18, font: 'body', weight: 700, italic: true, color: '#cfc2a8', stroke: '#120a08', sw: 3, maxWidth: LEFT.w - 10 });
    this.renderFriend(ctx);
    // bubble
    const b = this.bubble;
    if (b) {
      const pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
      speechBubble(ctx, b.s, x + 20, feet - NEKO.h - this.nekoHop + 40, { size: 25, maxW: 380, pop: Math.max(0.2, pop), alpha: Math.min(1, (b.dur - b.t) / 0.3), fill: '#fff0f4', border: '#5a1a24' });
    }
  }

  /** Town Friendship pill: "Neko (heart) Lv N: -X% buy / +Y% sell" (click / F / pad Y opens the panel). */
  renderFriend(ctx) {
    const r = FRIEND, pk = this.perk || nekoPerk(this.p), u = this.ui.find((x) => x.id === 'friend');
    const hot = !this.confirm && (this.ptr.in(r) || (u && this.ui[this.focus] === u && TABS[this.tab] !== 'sell'));
    ctx.save();
    if (hot) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.6, '#ff8ab0', 0.3);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, r.x + 3, r.y + 5, r.w, r.h, r.h / 2); ctx.fill();
    ctx.fillStyle = hot ? '#9a2a54' : '#7a1e3a'; roundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2); ctx.fill();
    ctx.lineWidth = hot ? 4 : 3; ctx.strokeStyle = hot ? '#ffd23f' : '#ffb0c8'; ctx.stroke();
    drawKeys(ctx, [input.lastKind === 'pad' ? 'pad:Y' : 'F'], r.x + 12, r.y + r.h / 2, 22);
    const tail = pk.lv > 0 ? `Lv ${pk.lv}: -${Math.round(pk.buy * 100)}% buy / +${Math.round(pk.sell * 100)}% sell` : 'Lv 0: befriend her for deals!';
    const x0 = r.x + 56, nw = measure(ctx, 'Neko', 22, 'display');
    text(ctx, 'Neko', x0, r.y + r.h / 2 + 1, { size: 22, color: '#fff0f4', stroke: '#2a0a12', sw: 4, align: 'left' });
    heartIcon(ctx, x0 + nw + 16, r.y + r.h / 2, 20, '#ff6a9a');
    text(ctx, tail, x0 + nw + 32, r.y + r.h / 2 + 1, { size: 20, font: 'body', weight: 800, color: '#ffe8f0', stroke: '#2a0a12', sw: 3, align: 'left', maxWidth: r.x + r.w - (x0 + nw + 32) - 14 });
    ctx.restore();
  }
  renderTabs(ctx) {
    const sellN = this.sells.length;
    this.ui.filter((u) => u.id === 'tab').forEach((u) => {
      const r = u.r, sel = u.i === this.tab, hot = !this.confirm && this.ptr.in(r);
      ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
      if (sel) glow(ctx, 0, 0, 170, '#ffd23f', 0.25);
      panel(ctx, -r.w / 2, -r.h / 2, r.w, r.h, sel ? 'parchment' : 'dark', { seed: 63 + u.i });
      const label = u.i === 0 ? 'Buy' : u.i === 1 ? `Sell  ${sellN}` : '     Stars';
      if (u.i === 2) starToken(ctx, -40, 1, 17);
      if (sel) ink(ctx, label, 0, 2, 32, { font: 'display', weight: 400, color: '#5a2a0c' });
      else cream(ctx, label, 0, 2, 30, { alpha: hot ? 1 : 0.75 });
      if (this.isFocus(u)) { ctx.lineWidth = 4; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, -r.w / 2 - 3, -r.h / 2 - 3, r.w + 6, r.h + 6, 14); ctx.stroke(); }
      ctx.restore();
    });
    const sub = { buy: 'Supplies, pets and today\'s buffs', sell: 'Neko buys unworn gear (25%) and materials', star: 'Premium goods for Star Tokens' }[TABS[this.tab]];
    text(ctx, sub, MID.x + 630, 143, { size: 20, font: 'body', weight: 800, italic: true, color: '#e6d4ab', stroke: '#120a08', sw: 4, align: 'left', maxWidth: MID.w - 636 });
  }

  section(ctx, label, y, right) {
    text(ctx, label, MID.x + 14, y, { size: 30, color: '#ffe27a', stroke: '#2a1406', sw: 5, align: 'left' });
    const lw = measure(ctx, label, 30, 'display');
    ctx.fillStyle = 'rgba(255,220,150,0.35)'; ctx.fillRect(MID.x + 28 + lw, y, MID.w - 40 - lw - (right ? measure(ctx, right, 20, 'body', 800) + 20 : 0), 2);
    if (right) text(ctx, right, MID.x + MID.w - 6, y, { size: 20, font: 'body', weight: 800, color: '#bfefff', stroke: '#120a08', sw: 4, align: 'right' });
  }
  /** Right panel of a job starter box: the box, then its 6 pieces (icon, +level, name, stats, slot). */
  renderBoxContents(ctx, so, x, w) {
    const t = this.t, cx = RIGHT.x + RIGHT.w / 2, d = CONSUMABLES[so.item] || {};
    glow(ctx, cx, RIGHT.y + 82, 110, d.color || '#ffd23f', 0.35 + 0.08 * Math.sin(t * 3));
    itemTile(ctx, { id: so.item, n: 1 }, cx - 56, RIGHT.y + 22, 112, { glowT: t, count: false });
    chunky(ctx, d.name || so.name, cx, RIGHT.y + 164, 30, { maxWidth: w - 10 });
    text(ctx, `In the box: ${starterBoxGear(d.job).length} pieces  ·  In your bag: ${countOf(this.p, so.item)}`, cx, RIGHT.y + 198, { size: 18, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
    const SLOT_TH = { weapon: 'อาวุธ', armor: 'เกราะ', cloak: 'ผ้าคลุม', ring: 'แหวน', accessory: 'เครื่องราง', gem: 'อัญมณี' };
    starterBoxGear(d.job).forEach((id, i) => {
      const g = huntPiece(id), n = STARTER_BOX_PLUS[g.slot] || 0, y = RIGHT.y + 222 + i * 84, ts = 70;
      ctx.fillStyle = i % 2 ? 'rgba(245,232,205,0.97)' : 'rgba(236,220,188,0.97)'; roundRect(ctx, x, y, w, 78, 12); ctx.fill();
      itemTile(ctx, huntEntry(id, 0, n, ytIcon), x + 6, y + 4, ts, { glowT: t, count: false });
      if (n) text(ctx, `+${n}`, x + ts + 2, y + 16, { size: 22, color: '#7aff8a', stroke: '#0e2a10', sw: 4, align: 'right' });
      text(ctx, (n ? `+${n} ` : '') + (g.th || g.name), x + ts + 18, y + 26, { size: 22, font: 'body', weight: 800, color: n ? '#1e6a24' : INK, sw: 0, align: 'left', maxWidth: w - ts - 110 });
      text(ctx, gearLine(g) || g.stat || '', x + ts + 18, y + 54, { size: 18, font: 'body', weight: 800, color: '#2a5a9a', sw: 0, align: 'left', maxWidth: w - ts - 30 });
      text(ctx, SLOT_TH[g.slot] || g.slot, x + w - 10, y + 26, { size: 17, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
    });
  }
  renderBuy(ctx) {
    const t = this.t;
    panel(ctx, MID.x - 16, MID.y - 10, MID.w + 32, 816, 'dark', { seed: 64, alpha: 0.88 });
    const ms = msToRestock(), hh = Math.floor(ms / 3600000), mm = Math.floor(ms / 60000) % 60, ss = Math.floor(ms / 1000) % 60;
    if (TABS[this.tab] === 'star') {
      this.section(ctx, 'Star Goods', MID.y + 26, '20% per boss (1 per run)  ·  +3 per victory  ·  +1 first win of the day');
      this.section(ctx, 'Starter Boxes', MID.y + 296, "Open: a full starter gear set for your job (6 pieces)");
      this.section(ctx, 'Pet Copies', MID.y + 570, 'Each copy lets one more hero bring that pet');
    } else {
      this.section(ctx, 'Supplies', MID.y + 26);
      this.section(ctx, 'Pets', MID.y + 276, 'Each copy lets one more hero bring that pet');
      this.section(ctx, "Today's Stock", MID.y + 526, `Buffs & materials  ·  new stock in ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`);
    }
    let clipRow = null;
    const endClip = () => { if (clipRow) { ctx.restore(); clipRow = null; } };
    for (const u of this.ui) {
      if (u.id !== 'offer') continue;
      if (u.row !== clipRow) {   // each row draws inside its own band of the panel (scrolled cards never spill out)
        endClip(); clipRow = u.row;
        ctx.save(); ctx.beginPath(); ctx.rect(VIEW.x, u.row.y - 16, VIEW.w, u.row.h + 30); ctx.clip();
      }
      if (u.r.x + u.r.w < VIEW.x - 40 || u.r.x > VIEW.x + VIEW.w + 40) continue;   // off-screen card
      const o = this.offers[u.i], r = u.r, foc = this.isFocus(u) || (!this.confirm && !this.drag && u.vis && this.ptr.in(r) && this.ptr.x >= VIEW.x && this.ptr.x <= VIEW.x + VIEW.w);
      const star = o.cur === 'star', afford = (star ? this.p.stars || 0 : this.p.gold || 0) >= o.price;
      if (foc) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.8, '#ffd23f', 0.3);
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, r.x + 4, r.y + 6, r.w, r.h, 16); ctx.fill();
      const rar = o.item ? rarityOf(o.item) : null;
      ctx.fillStyle = foc ? '#f6e8c8' : '#e8d8b4'; roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
      ctx.lineWidth = foc ? 4 : 2.5; ctx.strokeStyle = foc ? '#ffd23f' : rar ? rar.color : '#8a6a3a'; ctx.stroke();
      ctx.save(); if (o.sold) ctx.globalAlpha *= 0.4;
      if ((o.kind === 'pet' || o.pet) && r.w < 200) {
        // V5 narrow pet card: pet on top, name, stat line, copies; price tag below (shared)
        const pid = o.pet || o.id, pd = PETS[pid], hop = foc ? Math.abs(Math.sin(t * 4)) * 10 : 0, cx = r.x + r.w / 2;
        glow(ctx, cx, r.y + 50, 56, pd.color, 0.3);
        drawShadow(ctx, cx, r.y + 84, 26, 7, 0.35);
        drawPet(ctx, pid, cx, r.y + 84 - hop - (pd.flies ? 6 : 0), { h: 74, frame: foc ? (hop > 3 ? 1 : 2) : 0 });
        text(ctx, pd.name, cx, r.y + 101, { size: 21, color: '#3a2412', sw: 0, maxWidth: r.w - 12 });
        text(ctx, petLines(pid).join(' '), cx, r.y + 120, { size: 14, color: '#2f6a2c', sw: 0, maxWidth: r.w - 10 });
        text(ctx, `Owned x${petCount(this.p, pid)} (${petFree(this.p, pid)} free)`, cx, r.y + 137, { size: 13, font: 'body', weight: 800, color: INK_SOFT, sw: 0, maxWidth: r.w - 10 });
      } else if (o.kind === 'pet' || o.pet) {
        const pid = o.pet || o.id, pd = PETS[pid], hop = foc ? Math.abs(Math.sin(t * 4)) * 14 : 0;
        glow(ctx, r.x + 74, r.y + 92, 70, pd.color, 0.3);
        drawShadow(ctx, r.x + 74, r.y + 140, 36, 10, 0.35);
        drawPet(ctx, pid, r.x + 74, r.y + 140 - hop - (pd.flies ? 14 : 0), { h: 104, frame: foc ? (hop > 4 ? 1 : 2) : 0 });
        text(ctx, pd.name, r.x + 150, r.y + 34, { size: 30, color: '#3a2412', sw: 0, align: 'left' });
        petLines(pid).forEach((l, j) => text(ctx, l, r.x + 150, r.y + 66 + j * 21, { size: 18, color: '#2f6a2c', sw: 0, align: 'left' }));
        text(ctx, `Owned x${petCount(this.p, pid)}  (${petFree(this.p, pid)} free)`, r.x + 150, r.y + 134, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: r.w - 158 });
      } else if (star && o.item) {   // V5.1 Mythic of the Day
        const ts = Math.min(100, r.w - 24), ex = r.x + (r.w - ts) / 2, ey = r.y + 30;
        ctx.fillStyle = '#c2183a'; roundRect(ctx, r.x + 8, r.y + 6, r.w - 16, 22, 11); ctx.fill();
        text(ctx, 'MYTHIC OF THE DAY', r.x + r.w / 2, r.y + 17, { size: 12, color: '#fff3c4', sw: 0, maxWidth: r.w - 20 });
        glow(ctx, ex + ts / 2, ey + ts / 2, ts, '#ff4a5a', 0.35 + 0.1 * Math.sin(t * 3));
        itemTile(ctx, o.item, ex, ey, ts, { glowT: t });
        text(ctx, itemName(o.item), r.x + r.w / 2, r.y + 150, { size: 16, font: 'body', weight: 800, color: '#a0102c', sw: 0, maxWidth: r.w - 12 });
        text(ctx, o.sold ? 'Come back tomorrow!' : 'One per day!', r.x + r.w / 2, r.y + 172, { size: 14, font: 'body', weight: 800, color: '#b8860b', sw: 0 });
      } else if (star) {
        const so = o.so, ts = r.w < 140 ? 84 : r.w < 180 ? 92 : 104, ex = r.x + (r.w - ts) / 2, ey = r.y + 12, legend = so.item === 'legendary_box' || so.item === 'mythic_box';
        if (legend) glow(ctx, ex + ts / 2, ey + ts / 2, ts, '#ff9ae8', 0.35 + 0.1 * Math.sin(t * 3));
        itemTile(ctx, { id: so.item || so.tile, n: so.n || 1 }, ex, ey, ts, { glowT: t, count: (so.n || 1) > 1 });
        const nl = wrapLines(ctx, so.name, 16, r.w - 14, 'body', 800).slice(0, 2);
        nl.forEach((ln, j) => text(ctx, ln, r.x + r.w / 2, r.y + 130 + j * 18 - (nl.length - 1) * 4, { size: nl.length > 1 || so.name.length > 20 ? 16 : 19, font: 'body', weight: 800, color: legend ? '#8a3a8a' : INK, sw: 0, maxWidth: r.w - 12 }));
        const note = so.give === 'atpower' ? `ATpower ${tickAt(this.p).cur}/20` : so.item === 'mythic_box' ? 'Guaranteed Mythic!' : legend ? 'Guaranteed Legendary!' : `Owned ${countOf(this.p, so.item)}`;
        text(ctx, note, r.x + r.w / 2, r.y + 166, { size: r.w < 140 ? 14 : 16, font: 'body', weight: 800, color: legend ? '#b8860b' : INK_SOFT, sw: 0, maxWidth: r.w - 10 });
      } else if (o.kind === 'supply' && r.w < 130) {   // V5.1 narrow supply card (8 in a row): wrapped name
        const ts = 78, ex = r.x + (r.w - ts) / 2, ey = r.y + 10;
        itemTile(ctx, { id: o.id, n: 1 }, ex, ey, ts, { glowT: t, count: false });
        const nl = wrapLines(ctx, itemName(o.id), 16, r.w - 10, 'body', 800).slice(0, 2);
        nl.forEach((ln, j) => text(ctx, ln, r.x + r.w / 2, r.y + 104 + j * 17, { size: 16, font: 'body', weight: 800, color: INK, sw: 0, maxWidth: r.w - 8 }));
        text(ctx, `Owned ${countOf(this.p, o.id)}`, r.x + r.w / 2, r.y + 141, { size: 14, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
        if (o.special) {
          ctx.save(); ctx.translate(r.x + r.w - 14, r.y + 12); ctx.rotate(0.25);
          ctx.fillStyle = '#c2183a'; roundRect(ctx, -30, -11, 60, 22, 11); ctx.fill();
          text(ctx, 'DAILY', 0, 1, { size: 13, color: '#fff3c4', sw: 0 });
          ctx.restore();
        }
      } else if (o.kind === 'daily') {   // V10 daily buff / material card: icon, name, stock left
        const ts = 88, ex = r.x + (r.w - ts) / 2, ey = r.y + 12;
        itemTile(ctx, { id: o.id, n: 1 }, ex, ey, ts, { glowT: t, count: false });
        const nl = wrapLines(ctx, itemName(o.id), 17, r.w - 12, 'body', 800).slice(0, 2);
        nl.forEach((ln, j) => text(ctx, ln, r.x + r.w / 2, r.y + 118 + j * 18 - (nl.length - 1) * 6, { size: 17, font: 'body', weight: 800, color: INK, sw: 0, maxWidth: r.w - 10 }));
        text(ctx, o.sold ? 'Sold out' : `Stock x${o.left} / ${o.qty}`, r.x + r.w / 2, r.y + 156, { size: 15, font: 'body', weight: 800, color: o.left ? '#2f6a2c' : '#c2361c', sw: 0 });
        ctx.save(); ctx.translate(r.x + r.w - 14, r.y + 12); ctx.rotate(0.25);
        ctx.fillStyle = o.mat ? '#6a5a3a' : '#7a3ad0'; roundRect(ctx, -30, -11, 60, 22, 11); ctx.fill();
        text(ctx, o.mat ? 'MAT' : 'BUFF', 0, 1, { size: 13, color: '#fff3c4', sw: 0 });
        ctx.restore();
      } else {
        const ts = o.kind === 'gear' ? 92 : 84, ex = r.x + (r.w - ts) / 2, ey = r.y + (o.kind === 'gear' ? 14 : 10);
        if (rar && rar.id === 'mythic') glow(ctx, ex + ts / 2, ey + ts / 2, ts, '#ff4a5a', 0.35 + 0.1 * Math.sin(t * 3));
        itemTile(ctx, o.item || { id: o.id, n: 1 }, ex, ey, ts, { glowT: t, count: false });
        const nm = itemName(o.item || o.id);
        text(ctx, nm, r.x + r.w / 2, r.y + (o.kind === 'gear' ? 126 : 112), { size: 18, font: 'body', weight: 800, color: rar && rar.tier ? shadeInk(rar.id) : INK, sw: 0, maxWidth: r.w - 12 });
        if (rar) text(ctx, rar.name, r.x + r.w / 2, r.y + 148, { size: 16, color: rar.tier ? rar.color : INK_SOFT, stroke: rar.tier ? '#1a0d06' : null, sw: rar.tier ? 3 : 0 });
        else { const own = countOf(this.p, o.id); text(ctx, `Owned ${own}`, r.x + r.w / 2, r.y + 133, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0 }); }
      }
      ctx.restore();
      // price tag
      const py = r.y + r.h - 22;
      ctx.fillStyle = o.sold ? '#6a6058' : afford ? '#3a2412' : '#7a2a1c'; roundRect(ctx, r.x + 10, py - 15, r.w - 20, 30, 15); ctx.fill();
      if (o.sold) text(ctx, 'SOLD', r.x + r.w / 2, py + 1, { size: 20, color: '#e8e0d8', sw: 0 });
      else {
        const pw = measure(ctx, fmtGold(o.price), 20, 'display');
        if (star) starToken(ctx, r.x + r.w / 2 - pw / 2 - 6, py, 12); else goldCoin(ctx, r.x + r.w / 2 - pw / 2 - 6, py, 10);
        text(ctx, fmtGold(o.price), r.x + r.w / 2 + 10, py + 1, { size: 20, color: afford ? (star ? '#f0d8ff' : '#ffe27a') : '#ff9a8a', sw: 0 });
      }
      if (!star && o.base && o.base > o.price && !o.sold) {   // Town Friendship: Neko's friend discount
        ctx.save(); ctx.translate(r.x + 30, r.y + 10); ctx.rotate(-0.2);
        ctx.fillStyle = '#d0306a'; roundRect(ctx, -26, -11, 52, 22, 11); ctx.fill();
        text(ctx, `-${Math.round(this.perk.buy * 100)}%`, 0, 1, { size: 14, color: '#fff3f8', sw: 0 });
        ctx.restore();
      }
      if (o.sold) { ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h * 0.42); ctx.rotate(-0.25); ctx.fillStyle = 'rgba(194,54,28,0.85)'; roundRect(ctx, -56, -18, 112, 36, 8); ctx.fill(); text(ctx, 'SOLD OUT', 0, 1, { size: 20, color: '#fff', sw: 0 }); ctx.restore(); }
    }
    endClip();
    for (const R of this.rows || []) this.renderRowChrome(ctx, R);
  }
  /** Edge fades + arrows + the thin scrollbar of an overflowing row. */
  renderRowChrome(ctx, R) {
    if (R.max <= 0) return;
    const a = this.rowArrows(R), b = this.rowBar(R), t = this.t;
    for (const [side, r] of [[-1, a.l], [1, a.r]]) {
      if (!r) continue;
      const hot = !this.confirm && this.ptr.in(r), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      const gx = side < 0 ? VIEW.x : VIEW.x + VIEW.w, gr = ctx.createLinearGradient(gx, 0, gx - side * 70, 0);
      gr.addColorStop(0, 'rgba(20,12,10,0.85)'); gr.addColorStop(1, 'rgba(20,12,10,0)');
      ctx.fillStyle = gr; ctx.fillRect(side < 0 ? VIEW.x : VIEW.x + VIEW.w - 70, R.y - 6, 70, R.h + 12);
      ctx.fillStyle = hot ? '#ffd23f' : 'rgba(255,226,122,0.92)'; roundRect(ctx, r.x + 4, r.y, r.w - 8, r.h, 14); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#2a1406'; ctx.stroke();
      chevron(ctx, cx + side * Math.sin(t * 5) * 2, cy, 15, side < 0 ? 'left' : 'right', '#3a2412');
    }
    if (b) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, b.x, b.y, b.w, b.h, b.h / 2); ctx.fill();
      const hot = (this.drag && this.drag.key === R.key && this.drag.kind === 'thumb') || (!this.confirm && this.ptr.in(b.hit));
      ctx.fillStyle = hot ? '#ffd23f' : '#c8a05a'; roundRect(ctx, b.tx, b.y, b.tw, b.h, b.h / 2); ctx.fill();
    }
  }
  renderSell(ctx) {
    const t = this.t, n = this.sells.length, C = SELL.cols;
    panel(ctx, MID.x - 16, MID.y - 10, MID.w + 32, 816, 'dark', { seed: 65, alpha: 0.88 });
    const bonus = this.perk && this.perk.sell ? `  ·  Neko friend bonus +${Math.round(this.perk.sell * 100)}%` : '';
    this.section(ctx, 'Your sellable items', MID.y + 26, `${n} item${n === 1 ? '' : 's'}${bonus || '  ·  worn gear is not shown'}`);
    if (!n) {
      text(ctx, 'Nothing to sell right now.', MID.x + MID.w / 2, MID.y + 300, { size: 32, font: 'body', weight: 800, italic: true, color: '#cfc2a8', sw: 0 });
      text(ctx, 'Unworn equipment and materials from your adventures show up here.', MID.x + MID.w / 2, MID.y + 346, { size: 22, font: 'body', weight: 700, italic: true, color: '#a89878', sw: 0 });
      return;
    }
    const first = this.sellScroll * C, last = Math.min(n, (this.sellScroll + SELL.rows) * C);
    for (let i = first; i < last; i++) {
      const s = this.sells[i], r = this.sellRect(i), sel = i === this.sellSel && !this.confirm;
      if (!r) continue;
      if (sel) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w, '#ffd23f', 0.3);
      itemTile(ctx, s.entry, r.x, r.y, r.w, { sel, glowT: t, fresh: isNew(this.p, s.entry) });
      const label = s.entry.base ? fmtGold(s.price) : `${fmtGold(s.price)} ea`;
      const lw = measure(ctx, label, 17, 'display') + 26;
      ctx.fillStyle = 'rgba(16,8,6,0.85)'; roundRect(ctx, r.x + r.w / 2 - lw / 2, r.y + r.h + 6, lw, 26, 13); ctx.fill();
      goldCoin(ctx, r.x + r.w / 2 - lw / 2 + 12, r.y + r.h + 19, 8);
      text(ctx, label, r.x + r.w / 2 + 8, r.y + r.h + 20, { size: 17, color: '#ffe27a', sw: 0 });
    }
    const rowsAll = Math.ceil(n / C);
    if (rowsAll > SELL.rows) {
      const sx = MID.x + MID.w + 2, sy = MID.y + 70, sh = SELL.rows * (SELL.ts + SELL.gy) - SELL.gy;
      ctx.fillStyle = 'rgba(255,240,210,0.12)'; roundRect(ctx, sx, sy, 10, sh, 5); ctx.fill();
      const kh = sh * SELL.rows / rowsAll, ky = sy + (sh - kh) * (this.sellScroll / (rowsAll - SELL.rows));
      ctx.fillStyle = '#c8a060'; roundRect(ctx, sx, ky, 10, kh, 5); ctx.fill();
      chevron(ctx, sx + 5, sy - 16, 11, 'up', this.sellScroll > 0 ? '#ffb84a' : 'rgba(255,184,74,0.3)');
      chevron(ctx, sx + 5, sy + sh + 16, 11, 'down', this.sellScroll < rowsAll - SELL.rows ? '#ffb84a' : 'rgba(255,184,74,0.3)');
    }
  }

  renderSide(ctx) {
    const t = this.t, cur = this.current();
    panel(ctx, RIGHT.x, RIGHT.y, RIGHT.w, RIGHT.h, 'parchment', { seed: 66 });
    const x = RIGHT.x + 24, w = RIGHT.w - 48;
    let label = TABS[this.tab] === 'sell' ? 'Sell' : 'Buy', color = '#2e9447', disabled = !cur;
    if (!cur) {
      ink(ctx, TABS[this.tab] !== 'sell' ? 'Pick something nice!' : 'Pick an item to sell', RIGHT.x + RIGHT.w / 2, RIGHT.y + 200, 28, { italic: true, color: INK_SOFT });
    } else if (cur.kind === 'offer') {
      const o = cur.o;
      if (o.kind === 'gear') {
        const worn = itemByUid(this.p, heroData(this.p, this.p.heroId).equip[o.item.slot]);
        itemCard(ctx, o.item, x, RIGHT.y + 30, w, { compare: worn });
        if (worn) text(ctx, `Compared with ${heroInfo(this.p.heroId).name}'s gear`, RIGHT.x + RIGHT.w / 2, RIGHT.y + RIGHT.h - 186, { size: 18, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
      } else if (o.cur === 'star' && o.item) {   // V5.1 Mythic of the Day
        const worn = itemByUid(this.p, heroData(this.p, this.p.heroId).equip[o.item.slot]);
        itemCard(ctx, o.item, x, RIGHT.y + 30, w, { compare: worn });
        if (worn) text(ctx, `Compared with ${heroInfo(this.p.heroId).name}'s gear`, RIGHT.x + RIGHT.w / 2, RIGHT.y + RIGHT.h - 186, { size: 18, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
      } else if (o.cur === 'star' && o.so.starterBox) {   // job starter box: what is inside (user 2026-10-30: "ให้กดดูของในกล่องได้มีอะไรบ้าง")
        this.renderBoxContents(ctx, o.so, x, w);
      } else if (o.cur === 'star' && !o.pet) {
        const so = o.so;
        if (so.give === 'atpower') { glow(ctx, RIGHT.x + RIGHT.w / 2, RIGHT.y + 170, 150, '#5ad0ff', 0.35); itemTile(ctx, { id: so.tile, n: 1 }, RIGHT.x + RIGHT.w / 2 - 90, RIGHT.y + 80, 180, { glowT: t, count: false }); }
        else itemCard(ctx, { id: so.item, n: 1 }, x, RIGHT.y + 30, w, {});
        ctx.fillStyle = 'rgba(245,232,205,0.97)'; roundRect(ctx, x, RIGHT.y + 330, w, 230, 16); ctx.fill();
        chunky(ctx, so.name, RIGHT.x + RIGHT.w / 2, RIGHT.y + 370, 34, { maxWidth: w - 20 });
        wrapLines(ctx, descT(so.desc), 22, w - 30, 'body', 700).forEach((l, j) => text(ctx, l, RIGHT.x + RIGHT.w / 2, RIGHT.y + 418 + j * 30, { size: 22, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 }));
        const own = so.give === 'atpower' ? `ATpower now: ${tickAt(this.p).cur}/20` : `In your bag: ${countOf(this.p, so.item)}`;
        text(ctx, own, RIGHT.x + RIGHT.w / 2, RIGHT.y + 530, { size: 24, color: '#5a3a1c', sw: 0 });
      } else if (o.kind === 'pet' || o.pet) {
        const pid = o.pet || o.id, pd = PETS[pid];
        glow(ctx, RIGHT.x + RIGHT.w / 2, RIGHT.y + 190, 150, pd.color, 0.35);
        drawShadow(ctx, RIGHT.x + RIGHT.w / 2, RIGHT.y + 280, 60, 16, 0.35);
        drawPet(ctx, pid, RIGHT.x + RIGHT.w / 2, RIGHT.y + 280 - Math.abs(Math.sin(t * 3)) * 18 - (pd.flies ? 16 : 0), { h: 190, frame: Math.floor(t * 2) % 3 === 2 ? 2 : 0 });
        chunky(ctx, pd.name, RIGHT.x + RIGHT.w / 2, RIGHT.y + 330, 48);
        petLines(pid).forEach((l, j) => text(ctx, l, RIGHT.x + RIGHT.w / 2, RIGHT.y + 380 + j * 30, { size: 26, color: '#2f6a2c', sw: 0 }));
        const yy = RIGHT.y + 392 + petLines(pid).length * 30;
        wrapLines(ctx, descT(pd.desc), 21, w - 20, 'body', 700).forEach((l, j) => text(ctx, l, RIGHT.x + RIGHT.w / 2, yy + j * 28, { size: 21, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 }));
        const y2 = yy + 100;
        text(ctx, `You own x${petCount(this.p, pid)}  ·  ${petFree(this.p, pid)} free`, RIGHT.x + RIGHT.w / 2, y2, { size: 24, color: '#5a3a1c', sw: 0 });
        text(ctx, 'Each copy can follow one more hero.', RIGHT.x + RIGHT.w / 2, y2 + 32, { size: 19, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
      } else {
        const ch = itemCard(ctx, { id: o.id, n: 1 }, x, RIGHT.y + 30, w, {});
        text(ctx, `In your bag: ${countOf(this.p, o.id)}`, RIGHT.x + RIGHT.w / 2, Math.max(RIGHT.y + 330, RIGHT.y + 60 + ch), { size: 24, color: '#5a3a1c', sw: 0 });
        if (o.kind === 'daily') text(ctx, o.left ? `Neko has ${o.left} left today` : 'Sold out - new stock tomorrow!', RIGHT.x + RIGHT.w / 2, Math.max(RIGHT.y + 366, RIGHT.y + 96 + ch), { size: 20, font: 'body', weight: 800, italic: true, color: o.left ? '#2f6a2c' : '#c2361c', sw: 0 });
      }
      if (o.sold) { label = 'Sold out'; disabled = true; }
      else { label = `Buy  ·  ${fmtGold(o.price)}`; if ((o.cur === 'star' ? this.p.stars || 0 : this.p.gold || 0) < o.price) color = '#8a3a2a'; }
    } else {
      const s = cur.s;
      itemCard(ctx, s.entry, x, RIGHT.y + 30, w, {});
      label = s.entry.base ? `Sell  ·  ${fmtGold(s.price)}` : `Sell  ·  ${fmtGold(s.price)} each`;
      color = '#c88a1a';
    }
    const au = this.ui.find((u) => u.id === 'action');
    const hot = (!this.confirm && this.ptr.in(au.r)) || this.isFocus(au);
    pillButton(ctx, label, au.r.x, au.r.y, au.r.w, au.r.h, { color, sel: hot, disabled, size: 30 });
    if (!disabled) { if (cur && cur.kind === 'offer' && cur.o.cur === 'star') starToken(ctx, au.r.x + 36, au.r.y + au.r.h / 2, 18); else goldCoin(ctx, au.r.x + 36, au.r.y + au.r.h / 2, 15); }
  }

  renderConfirm(ctx) {
    const c = this.confirm, k = easeOutBack(clamp(c.t / 0.22, 0, 1));
    ctx.fillStyle = `rgba(6,3,8,${0.62 * Math.min(1, c.t * 6)})`; ctx.fillRect(0, 0, W, H);
    const w = 860, h = c.max > 1 ? 470 : 400, x = W / 2 - w / 2, y = H / 2 - h / 2;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
    panel(ctx, x, y, w, h, 'parchment', { seed: 67 });
    const buy = c.mode === 'buy';
    const star = buy && c.o.cur === 'star', pid = buy ? (c.o.kind === 'pet' ? c.o.id : c.o.pet) : null;
    const entry = buy ? (c.o.item || (c.o.kind === 'supply' || c.o.kind === 'daily' ? { id: c.o.id, n: 1 } : star && !pid ? { id: c.o.so.item || c.o.so.tile, n: c.o.so.n || 1 } : null)) : c.s.entry;   // (Mythic of the Day: c.o.item)
    const name = buy ? offerName(c.o) : itemName(entry);
    const unit = buy ? c.o.price : c.s.price, total = unit * c.n;
    chunky(ctx, buy ? 'Buy this?' : 'Sell this?', W / 2, y + 56, 52);
    if (pid) drawPet(ctx, pid, x + 120, y + 230, { h: 120, frame: 2 });
    else if (entry) itemTile(ctx, entry, x + 60, y + 120, 120, { glowT: this.t, count: false });
    text(ctx, name, x + 210, y + 150, { size: 38, color: '#3a2412', sw: 0, align: 'left', maxWidth: w - 250 });
    const owned = buy ? (pid ? `You own x${petCount(this.p, pid)}` : star && c.o.so.give === 'atpower' ? `ATpower now: ${tickAt(this.p).cur}/20` : star && c.o.item ? 'Mythic equipment  ·  goes to your bag' : star ? `In your bag: ${countOf(this.p, c.o.so.item)}`
      : c.o.kind === 'supply' || c.o.kind === 'daily' ? `In your bag: ${countOf(this.p, c.o.id)}${c.o.kind === 'daily' ? `  ·  ${c.o.left} left today` : ''}` : 'Equipment  ·  goes to your bag')
      : (entry.base ? 'Equipment (not worn)' : `You have ${entry.n}`);
    text(ctx, owned, x + 210, y + 196, { size: 22, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left' });
    c.rects = [];
    let by = y + 250;
    if (c.max > 1) {
      // quantity stepper
      const cx = W / 2, sy = y + 270;
      const mr = { x: cx - 210, y: sy - 30, w: 60, h: 60 }, pr = { x: cx + 150, y: sy - 30, w: 60, h: 60 }, ar = { x: cx + 230, y: sy - 26, w: 110, h: 52 };
      for (const [r, gl, id] of [[mr, 'minus', 'minus'], [pr, 'plus', 'plus']]) {
        const hot = this.ptr.in(r);
        ctx.fillStyle = hot ? '#5a3a1c' : '#3a2412'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
        glyph(ctx, gl, r.x + r.w / 2, r.y + r.h / 2, 30, '#fff8e0');
        c.rects.push({ id, r });
      }
      ctx.fillStyle = '#fff8e6'; roundRect(ctx, cx - 130, sy - 34, 260, 68, 18); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#8a6a3a'; ctx.stroke();
      text(ctx, `x${c.n}`, cx, sy + 1, { size: 44, color: '#3a2412', sw: 0 });
      pillButton(ctx, 'Max', ar.x, ar.y, ar.w, ar.h, { color: '#6a5a48', sel: this.ptr.in(ar), size: 24 });
      c.rects.push({ id: 'all', r: ar });
      by = y + 330;
    }
    // total
    const tl = buy ? 'Total' : 'You get';
    text(ctx, tl, W / 2 - 40, by + 4, { size: 30, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, align: 'right' });
    if (star) starToken(ctx, W / 2 - 4, by + 2, 22); else goldCoin(ctx, W / 2 - 4, by + 2, 18);
    const have = star ? this.p.stars || 0 : this.p.gold || 0;
    const short = buy && total > have;
    text(ctx, fmtGold(total), W / 2 + 24, by + 4, { size: 38, color: short ? '#c2361c' : buy ? '#8a5a0a' : '#2f6a2c', sw: 0, align: 'left' });
    text(ctx, `${star ? 'Star Tokens' : 'Gold Tokens'} left after: ${fmtGold(Math.max(0, have + (buy ? -total : total)))}`, W / 2, by + 40, { size: 19, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
    // buttons
    const bw = 280, bh = 70, byy = y + h - 96;
    [['Cancel', '#6a5a48', 0], [buy ? 'Buy!' : 'Sell!', buy ? '#2e9447' : '#c88a1a', 1]].forEach(([lab, col, i]) => {
      const r = { x: W / 2 + (i ? 30 : -30 - bw), y: byy, w: bw, h: bh };
      c.rects.push({ id: i ? 'ok' : 'cancel', r });
      pillButton(ctx, lab, r.x, r.y, r.w, r.h, { color: col, sel: (c.max > 1 ? i === 1 : c.sel === i) || this.ptr.in(r), size: 34 });
    });
    ctx.restore();
  }
}

/** Display name of a buy offer (supply / gear / pet / star goods). */
function offerName(o) {
  if (!o) return '';
  if (o.kind === 'pet') return PETS[o.id].name;
  if (o.cur === 'star') return o.item ? itemName(o.item) : o.so.name;
  return itemName(o.item || o.id);
}
function shadeInk(rid) { return ({ rare: '#1a4a9a', epic: '#6a1aa0', legendary: '#8a5a06', mythic: '#a0102c' })[rid] || INK; }
export { PET_PRICE, CONSUMABLES, itemDef, equippedMap, rgba };
