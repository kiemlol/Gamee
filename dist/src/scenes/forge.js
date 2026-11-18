// Blacksmith forge overlay (camp NPC Bruno, scenes/hub_smith.js; rules in game/forge.js). Four tabs:
//   Upgrade   item + ore (Emberstone weapons / Elustone others, auto) + optional Anti-Break Scroll -> +1..+10
//   Options   item + Sun Ore (+ Option Lock Scroll on one chosen slot) -> reroll the 3 random options
//   Fusion    3 free set / basic copies -> 1 new free copy: 80 % same rarity / 20 % next rarity (+0, no options)
//   Exchange  common / rare / epic materials -> Sun Ore / Emberstone / Elustone
// Controls: mouse (hover + click, wheel scrolls the list) and keyboard / pad (arrows move the focus, Enter / A presses,
// 1-4 or Q / E (LB / RB) switch tabs, Esc / B closes). UI labels stay English (user rule); Bruno's reactions are spoken
// in the camp (params.onResult -> hub_smith.smithReact, Thai via src/i18n/th_forge.js).
// (no Change Job button here since 2026-10-21: job change is in Pip's Fashion Shop, scenes/fashion.js)
// params {hero, tab: 'upgrade'|'options'|'fusion'|'exchange', demo (sample gear / materials for shots), onResult, onClose}
import { act } from '../game/acts.js';   // paid actions go through the server
import { huntForgeEntries, huntWornEntries, huntIcon, huntFusionPool, freePlusOf } from '../game/hunt_equip.js';
const fusable = (p) => { const pool = new Set(huntFusionPool()); return huntForgeEntries(p, huntIcon).filter((e) => pool.has(e.huntId)); };   // Fusion list: only pieces of the fusion pool (no relics / event sets)
import { ytIcon } from '../data/yt_items.js';
import { drawCraft, craftScroll, craftTick } from './forge_craft.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, panel, vignette, roundRect, glow, drawSprite, measure } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { activeProfile } from '../game/profile.js';
import { inventoryOf, countOf, itemByUid, equippedMap, isNew, SeenDwell } from '../game/inventory.js';
import {
  MATERIALS, RARITIES, itemName, itemOptions, optionText, statLines, enhanceLevel, ENHANCE_MAX, OPTION_SLOTS, OPTION_SLOT_NAMES, OPTION_NAMES_TH, rarityOf,
  SLOTS, SLOT_NAMES, RARITY_ORDER, MYTHIC_DROPS,
} from '../data/items.js';
import {
  EMBERSTONE, ELUSTONE, SUN_ORE, ANTI_BREAK, LOCK_SCROLL, upgradeInfo, upgradeItem, rerollOptions, fuseItems, fusionOdds,
  EXCHANGE_IDS, EXCHANGE_OUT, exchangeRate, exchangeMax, exchange, exchangeGroup, forgeDemo, FUSION_UP, EQUIPPED_MSG,
  STAR_COST, starsOf, antiBreakStarCost, bondInfo, BOND_PERKS, BOND_MAX, BOND_THRESHOLDS, giftItem, giftValue, brunoLoves, giftNeedsConfirm, maxPlus, giftEntry, giftableMat,
} from '../game/forge.js';
import { say as sayTr, isThai } from '../core/i18n.js';
import { wrapText } from '../core/render.js';
import { itemTile, heroHead, starToken } from './hub_ui.js';
import { itemCard, navSpatial, bumpers, padFace, wheel, backButton, pillButton } from './hub_items.js';
import { chunky, hintRow, anyTok, Pointer, INK, INK_SOFT } from './screens_ui.js';

const TABS = [
  { id: 'upgrade', label: 'Upgrade' }, { id: 'options', label: 'Options' },
  { id: 'fusion', label: 'Fusion' }, { id: 'exchange', label: 'Exchange' }, { id: 'bond', label: 'Bond' },
  // the YELLOW TURBAN SET is crafted at the smith (user 2026-10-29: "เอาระบบคราฟชุดผ้าเหลืองที่หน้าเลือกด่านออก ต้องไปคราฟที่ช่างตีเหล็กสิ"):
  // this tab opens the craft bench on the save's Chapter 1 drops (scenes/qilincraft.js hunt 'yt', profile.huntBags.yt); back = the camp
  // CRAFT (user 2026-10-30: the craft bench moved INTO Bruno's forge as its own tab, scenes/forge_craft.js; Qilin set later)
  { id: 'craft', label: 'Craft' },
];
/** Fusion: does melting this copy lose a +level or options? (the confirm step) */
const fuseLoses = (x) => !!x && (enhanceLevel(x) > 0 || itemOptions(x).some(Boolean));
// Bruno's spoken reactions (Thai: src/i18n/th_forge.js)
const GIFT_LOVE_LINES = [
  'Now THAT is proper heavy steel! I love it!',
  'A real smith weapon! You know me too well.',
  'Heavy and honest. My favourite kind of gift!',
];
const GIFT_LINES = [
  'Thank you, friend! I will put it to good use.',
  'A kind gift! The forge will remember it.',
  'Oh, for me? You are too generous!',
];
const BOND_UP_LINES = [
  'We make a good team, you and I!',
  'For you, my forge burns a little hotter!',
  'Friends get my best work. Always.',
];
const pickLine = (a) => a[Math.floor(Math.random() * a.length)];
const PX = 150, PY = 50, PW = W - 300, PH = 950;          // parchment panel (y 50..1000)
const GX = PX + 40, GY = PY + 262, TS = 92, GAP = 12, COLS = 6, ROWS = 5;   // left grid (y 312..832), filter pills above it
const TITLE_Y = PY + 190, Y0 = PY + 250;                   // right work area: heading row, forge slots
const BTN_Y = PY + 720;                                    // action button row (y 770..842); result text right of the button
const STRIP_Y = PY + PH - 96;                              // bottom strip: forge material counts (y 904..968)
const RX = GX + COLS * (TS + GAP) + 36, RW = PX + PW - 40 - RX;            // right work area
const pct = (v) => Math.round(v * 100) + '%';
/** Category toggles, remembered while the game runs (equipment slots / material rarity groups; empty = All). */
const FILTER = { eq: new Set(), mat: new Set() };

export default class ForgeScene {
  constructor(game) { this.game = game; this.ptr = new Pointer(); this.pads = {}; }
  enter(params = {}) {
    this.params = params;
    this.p = activeProfile(this.game);
    if (this.cr) this.cr.synced = false;   // Craft tab: look for newly discovered recipes again (game/craft_discover.js)
    this.t = 0; this.tab = Math.max(0, TABS.findIndex((x) => x.id === params.tab));
    this.focus = 'tab:' + this.tab; this.els = []; this.scroll = 0;
    this.up = { uid: null, scroll: false, confirm: 0, pay: 'scroll' };   // pay: 'scroll' | 'stars' (10 Star Tokens instead of the scroll)
    this.opt = { uid: null, lock: -1, pay: 'scroll', confirm: 0 };
    this.bond = { uid: null, confirm: 0, qty: 1 };   // qty: materials are given 1 / 10 / all
    this.starOk = false;   // the first Star Token payment of a visit asks for a confirm
    this.bub = null;       // Bruno's speech bubble (top-left)
    this.fus = { uids: [], confirm: 0 };
    this.ex = { id: null, out: SUN_ORE, qty: 1 };
    this.msg = null; this.fx = [];
    this.wheel = wheel();
    if (params.demo && this.p) {
      forgeDemo(this.game, this.p);
      const eq = inventoryOf(this.p).equipment;
      const free = eq.filter((e) => !equippedMap(this.p).has(e.uid));
      const best = free.find((e) => e.plus > 0) || free[0];
      if (best) { this.up.uid = best.uid; this.opt.uid = best.uid; }
      this.fus.uids = fusable(this.p).slice(0, 3).map((e) => e.uid);   // Fusion takes the free hunt copies (2026-11-06)
      this.ex.id = EXCHANGE_IDS.find((id) => countOf(this.p, id) >= 10) || EXCHANGE_IDS[0];
    }
    this.pop = null; this.shake = 0;
    if (params.demo && this.p && params.bond != null) this.p.smithBond = { pts: Math.max(0, +params.bond || 0), seen: 0 };   // shots: ?forgebond=N
    if (params.pay === 'stars') { this.up.pay = 'stars'; this.up.scroll = true; this.opt.pay = 'stars'; this.starOk = true; const it = itemByUid(this.p, this.opt.uid); if (it && itemOptions(it)[0]) this.opt.lock = 0; }   // shots: ?forgepay=stars
    if (params.demo && this.tab === TABS.findIndex((x) => x.id === 'bond')) { const free = inventoryOf(this.p).equipment.filter((e) => !equippedMap(this.p).has(e.uid)); const fav = free.find((e) => brunoLoves(e)) || free[0]; if (fav) this.bond.uid = fav.uid; }
    if (params.filter) for (const f of String(params.filter).split(',')) { if (['common', 'rare', 'epic'].includes(f)) FILTER.mat.add(f); else if (SLOTS.includes(f)) FILTER.eq.add(f); }   // ?forgefilter=weapon,armor
    this.force = params.force || null;            // debug / shots: 'success' | 'kept' | 'broken' (upgrade outcome)
    this.auto = params.auto ? { what: params.auto, t: 0.5 } : null;   // debug / shots: press the tab's action once
    this.game.audio.sfx('ui_card', { vol: 0.5 });
  }
  exit() { if (this.wheel) this.wheel.destroy(); }
  close() {
    this.game.audio.sfx('ui_back');
    if (this.wheel) { this.wheel.destroy(); this.wheel = null; }
    this.game.popOverlay();
    if (this.params.onClose) this.params.onClose();
  }
  setTab(i) {
    i = (i + TABS.length) % TABS.length;
    if (i === this.tab) return;
    if (TABS[i].go) { this.close(); this.game.goto('qilincraft', { hunt: 'yt', profile: true, back: 'hub', backParams: { from: 'forge' } }, 'iris'); return; }
    this.tab = i; this.scroll = 0; this.msg = null; this.up.confirm = 0;
    this.focus = 'tab:' + i;
    this.game.audio.sfx('ui_move');
  }
  note(text, color = '#ffe08a', kind = null) {
    this.msg = { text, color, t: 0 };
    if (kind && this.params.onResult) { try { this.params.onResult(kind); } catch (e) { /* camp gone */ } }
  }
  burst(x, y, color, n = 26) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 160 + Math.random() * 420;
      this.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, t: 0, life: 0.6 + Math.random() * 0.5, color });
    }
  }

  // ------------------------------------------------------------------ data for the left list
  /** Entries of the left list for this tab: filtered (category toggles) and sorted so the same type / identical pieces
   *  sit side by side (slot type, item id, rarity, +level). */
  list() {
    const p = this.p;
    if (!p) return [];
    const id = TABS[this.tab].id;
    if (id === 'exchange') {
      const f = FILTER.mat;
      return EXCHANGE_IDS.filter((m) => !f.size || f.has(exchangeGroup(m))).map((m) => ({ e: { id: m, n: countOf(p, m) }, key: m, group: exchangeGroup(m) }));
    }
    const worn = equippedMap(p), f = FILTER.eq;
    const eq = id === 'fusion' ? [] : inventoryOf(p).equipment.filter((e) => !f.size || f.has(e.slot));   // worn pieces are listed but locked
    if (id === 'fusion') for (const h of fusable(p)) if (!f.size || f.has(h.slot)) eq.push(h);   // Fusion (2026-11-06): only the FREE hunt copies (old gear cannot be made any more)
    if (id === 'upgrade' || id === 'bond') for (const h of huntForgeEntries(p, huntIcon)) if (!f.size || f.has(h.slot)) eq.push(h);
    if (id === 'options') for (const h of huntForgeEntries(p, huntIcon).concat(huntWornEntries(p, huntIcon))) if (!f.size || f.has(h.slot)) eq.push(h);   // Options (2026-11-01): every hunt copy, free AND worn   // + the free Yellow Turban / Lv 1 copies (user 2026-10-30: "ไอเทมของพวกผ้าเหลืองถึงยังเอามาตีบวกอัพเกรดไม่ได้")
    const sl = (e) => { const i = SLOTS.indexOf(e.slot); return i < 0 ? 99 : i; };
    const rk = (e) => { const i = RARITY_ORDER.indexOf(e.rarity); return i < 0 ? 0 : i; };
    eq.sort((a, b) => sl(a) - sl(b) || String(a.base).localeCompare(String(b.base)) || rk(a) - rk(b) || enhanceLevel(a) - enhanceLevel(b) || String(a.uid).localeCompare(String(b.uid)));
    const out = eq.map((e) => ({ e, key: e.uid, group: e.slot }));
    // Bond: + the giftable MATERIALS of the main bag (user 2026-10-31: Yellow Turban / dungeon / new items as gifts; game/forge.js giftEntry)
    if (id === 'bond' && (!f.size || f.has('material'))) {
      const seen = new Set();
      for (const s of inventoryOf(p).material) if (!seen.has(s.id) && giftableMat(s.id)) { seen.add(s.id); const g = giftEntry(p, 'mat:' + s.id); if (g) out.push({ e: g, key: g.uid, group: 'material' }); }
    }
    return out;
  }
  /** Grid rows: every category starts on a new row (COLS per row). -> [[{e, key, group}]] */
  rows() {
    const out = [];
    let cur = null, g = null;
    for (const x of this.list()) {
      if (!cur || x.group !== g || cur.length >= COLS) { cur = []; out.push(cur); g = x.group; }
      cur.push(x);
    }
    return out;
  }
  /** Category toggles of the current tab: [{id, label}] ('all' clears the others). */
  filters() {
    if (TABS[this.tab].id === 'exchange') return [{ id: 'all', label: 'All' }, { id: 'common', label: 'Common' }, { id: 'rare', label: 'Rare' }, { id: 'epic', label: 'Epic' }];
    return [{ id: 'all', label: 'All' }].concat(SLOTS.map((s) => ({ id: s, label: SLOT_NAMES[s] || s })), TABS[this.tab].id === 'bond' ? [{ id: 'material', label: 'Materials' }] : []);
  }
  toggleFilter(fid) {
    const set = TABS[this.tab].id === 'exchange' ? FILTER.mat : FILTER.eq;
    if (fid === 'all') set.clear(); else if (set.has(fid)) set.delete(fid); else set.add(fid);
    const all = this.filters().filter((x) => x.id !== 'all');
    if (all.every((x) => set.has(x.id))) set.clear();   // every box ticked = All
    this.scroll = 0;
    this.game.audio.sfx('ui_card', { vol: 0.5 });
  }
  /** F / pad Y: step through All -> each single category. */
  cycleFilter() {
    const set = TABS[this.tab].id === 'exchange' ? FILTER.mat : FILTER.eq, ids = this.filters().map((x) => x.id);
    const curId = set.size === 1 ? [...set][0] : 'all';
    const nx = ids[(ids.indexOf(curId) + 1) % ids.length];
    set.clear(); if (nx !== 'all') set.add(nx);
    this.scroll = 0; this.focus = 'flt:' + nx;
    this.game.audio.sfx('ui_move');
  }

  // ------------------------------------------------------------------ actions
  pickEntry(e) {
    const id = TABS[this.tab].id, g = this.game;
    if (id !== 'exchange' && equippedMap(this.p).has(e.uid)) { g.audio.sfx('ui_back'); this.note(EQUIPPED_MSG, '#ff8a6a'); return; }
    g.audio.sfx('ui_card', { vol: 0.6 });
    this.msg = null;
    if (id === 'upgrade') { this.up.uid = e.uid; this.up.confirm = 0; }
    else if (id === 'options') { this.opt.uid = e.uid; this.opt.lock = -1; }
    else if (id === 'bond') { this.bond.uid = e.uid; this.bond.confirm = 0; this.bond.qty = 1; }
    else if (id === 'fusion') {
      const u = this.fus.uids, k = u.indexOf(e.uid);
      if (k >= 0) u.splice(k, 1); else if (u.length < 3) u.push(e.uid); else { u.shift(); u.push(e.uid); }
      this.fus.confirm = 0;
    } else { this.ex.id = e.id; this.ex.qty = 1; }
  }
  doUpgrade() {
    const g = this.game, p = this.p, u = this.up;
    if (this.force === 'kept' && (u.pay === 'stars' ? starsOf(p) >= antiBreakStarCost(itemByUid(p, u.uid)) : countOf(p, ANTI_BREAK) > 0)) u.scroll = true;   // debug: forced outcomes pick the scroll slot
    if (this.force === 'broken') u.scroll = false;
    const info = upgradeInfo(p, u.uid, u.scroll, u.pay);
    if (!info.ok) { g.audio.sfx('ui_back'); this.note(info.msg, '#ff8a6a'); return; }
    if (info.scroll && info.pay === 'stars' && info.risky && !this.starOk) {   // first Star Token use: confirm
      this.starOk = true; u.confirm = 3; g.audio.sfx('ui_move');
      this.note(`Anti-Break with ${info.starCost} Star Tokens: spent on success AND failure. Press again to confirm.`, '#ffb04a');
      return;
    }
    if (info.risky && !info.scroll && !(u.confirm > 0)) {   // a failure would destroy it: ask once
      u.confirm = 3; g.audio.sfx('ui_move');
      this.note(`Risky! ${pct(info.chance)} success - a failure DESTROYS the item. Press again to confirm.`, '#ffb04a');
      return;
    }
    u.confirm = 0;
    const before = JSON.parse(JSON.stringify(itemByUid(p, u.uid)));
    u.levels = before.hunt ? freePlusOf(p, before.huntId).slice() : null;   // the free copies' levels now: where the upgraded copy lands after the bag re-sorts
    const F = this.force, rand = F === 'success' ? () => 0 : F === 'kept' || F === 'broken' ? () => 0.9999 : undefined;
    const go = (r) => { if (r.ok === false) { g.audio.sfx('ui_back'); this.note(r.msg || 'ทำรายการไม่สำเร็จ', '#ff8a6a'); return; } this.afterUpgrade(u, before, r); };
    if (F) go(upgradeItem(g, p, u.uid, { scroll: u.scroll, pay: u.pay, rand }));   // the demo's forced results
    else act(g, 'forge.up', { uid: u.uid, scroll: u.scroll, pay: u.pay }, go);
  }
  afterUpgrade(u, before, r) {
    const g = this.game, p = this.p;
    // a free set copy is sorted by +level in the bag, so after a success it can sit at another place: keep THAT copy selected, not whichever copy took its old place
    // (user 2026-11-10: copies of one piece "เลือกไม่ได้")
    if (r.result === 'success' && before.hunt && Array.isArray(u.levels)) {
      const k = before.huntIdx, lv = r.level;
      let ix = 0; u.levels.forEach((v, i) => { if (i !== k && (v > lv || (v === lv && i < k))) ix++; });
      u.uid = `hunt:${before.huntId}:${ix}`;
    }
    const after = r.result === 'destroyed' ? null : itemByUid(p, u.uid);
    const kind = r.result === 'success' ? 'success' : r.result === 'kept' ? 'kept' : 'broken';
    const gains = [];
    if (after && kind === 'success') {
      const now = statLines(before);
      for (const ln of statLines(after)) { const o = now.find((l) => l.key === ln.key); const d = ln.value - (o ? o.value : 0); if (Math.abs(d) > 1e-9) gains.push(`${ln.label} ${ln.key === 'aspd' ? (d < 0 ? '-' : '+') + Math.abs(d).toFixed(3) + 's' : (d > 0 ? '+' : '') + Math.round(d * 100) / 100}`); }
    }
    this.openPop({ kind, item: after ? JSON.parse(JSON.stringify(after)) : before, before, from: enhanceLevel(before), to: kind === 'success' ? r.level : enhanceLevel(before), gains, name: itemName(before), paidStars: r.paidStars || 0 });
    this.note(r.msg, kind === 'success' ? '#9af07a' : kind === 'kept' ? '#bfe0ff' : '#ff6a5a', kind === 'broken' ? 'destroyed' : kind);
    if (kind === 'broken') u.uid = null;
    const nx = itemByUid(p, u.uid);
    if (u.scroll && (u.pay === 'stars' ? !nx || starsOf(p) < antiBreakStarCost(nx) : countOf(p, ANTI_BREAK) < 1)) u.scroll = false;
  }
  doReroll() {
    const g = this.game, o = this.opt;
    if (o.lock >= 0 && o.pay === 'stars' && !this.starOk) {   // first Star Token use: confirm
      this.starOk = true; o.confirm = 3; g.audio.sfx('ui_move');
      this.note(`Locking slot ${o.lock + 1} costs ${STAR_COST} Star Tokens. Press again to confirm.`, '#ffb04a');
      return;
    }
    o.confirm = 0;
    act(g, 'forge.opts', { uid: o.uid, lock: o.lock, lockPay: o.pay }, (r) => this.afterReroll(o, r));
  }
  afterReroll(o, r) {
    const g = this.game;
    if (!r.ok) { g.audio.sfx('ui_back'); this.note(r.msg, '#ff8a6a'); return; }
    this.openPop({ kind: 'options', item: JSON.parse(JSON.stringify(itemByUid(this.p, o.uid))), opts: r.opts, locked: r.locked, paidStars: r.paidStars || 0, free: r.free });
    this.note(r.locked >= 0 ? `New options! Slot ${r.locked + 1} stayed locked${r.paidStars ? ` (${r.paidStars} Star Tokens)` : ''}.` : r.free ? 'New options! Free roll (Bond)' : 'New options!', '#d8b0ff', 'options');
    o.lock = -1;
  }
  doFuse() {
    const g = this.game, f = this.fus;
    const items = f.uids.map((u) => itemByUid(this.p, u)).filter(Boolean);
    if (items.length === 3 && items.some(fuseLoses) && !(f.confirm > 0)) {   // an upgraded / rolled copy would melt: ask once
      f.confirm = 3; g.audio.sfx('ui_move');
      this.note('Their +levels and options are lost in the fire. Press again to confirm.', '#ffb04a');
      return;
    }
    f.confirm = 0;
    act(g, 'forge.fuse', { uids: f.uids.slice() }, (r) => {
      if (!r.ok) { g.audio.sfx('ui_back'); this.note(r.msg, '#ff8a6a'); return; }
      this.openPop({ kind: 'fusion', item: JSON.parse(JSON.stringify(r.item)), up: r.up });
      this.note(`${r.up ? 'Rarity up! ' : ''}You got ${itemName(r.item)}`, r.up ? '#ffe27a' : '#9af07a', 'fusion');
      f.uids = []; this.fusedItem = JSON.parse(JSON.stringify(r.item));
    });
  }
  doGift() {
    const g = this.game, b = this.bond, it = giftEntry(this.p, b.uid);
    if (!it) { g.audio.sfx('ui_back'); this.note('Pick a gift for Bruno on the left.', '#ff8a6a'); return; }
    if (equippedMap(this.p).has(it.uid)) { g.audio.sfx('ui_back'); this.note(EQUIPPED_MSG, '#ff8a6a'); return; }
    const qty = it.mat ? Math.max(1, Math.min(b.qty, it.n)) : 1;
    if (giftNeedsConfirm(it, qty) && !(b.confirm > 0)) {
      b.confirm = 3; g.audio.sfx('ui_move');
      this.note(`Give away ${it.mat ? MATERIALS[it.id].name + ' x' + qty : itemName(it)}? It is gone for good. Press again to confirm.`, '#ffb04a');
      return;
    }
    b.confirm = 0;
    const snap = JSON.parse(JSON.stringify(it));
    act(g, 'forge.gift', { uid: b.uid, n: qty }, (r) => this.afterGift(b, snap, r, it, qty));
  }
  afterGift(b, snap, r, it, qty) {
    const g = this.game;
    if (!r.ok) { g.audio.sfx('ui_back'); this.note(r.msg, '#ff8a6a'); return; }
    if (it.mat) { snap.n = qty; if (!giftEntry(this.p, b.uid)) b.uid = null; else b.qty = Math.min(b.qty, giftEntry(this.p, b.uid).n); }   // the rest of the stack stays picked
    else b.uid = null;
    if (r.levelUp) { this.openPop({ kind: 'bond', lv: r.lv, perks: r.perks }); this.speak(pickLine(BOND_UP_LINES)); }
    else { this.openPop({ kind: 'gift', item: snap, pts: r.pts, loved: r.loved, info: bondInfo(this.p) }); this.speak(pickLine(r.loved ? GIFT_LOVE_LINES : GIFT_LINES)); }
    this.note(r.msg, '#ff9ac0', r.levelUp ? 'success' : null);
  }
  /** Bruno talks (top-left bubble inside the forge). */
  speak(line) { this.bub = { text: line, t: 0, dur: 4.2 }; }
  doExchange() {
    const g = this.game, e = this.ex;
    if (!e.id) { g.audio.sfx('ui_back'); this.note('Pick a material on the left first.', '#ff8a6a'); return; }
    act(g, 'forge.ex', { id: e.id, out: e.out, n: e.qty }, (r) => this.afterExchange(e, r));
  }
  afterExchange(e, r) {
    const g = this.game;
    if (!r.ok) { g.audio.sfx('ui_back'); this.note(r.msg, '#ff8a6a'); return; }
    g.audio.sfx('ui_confirm', { vol: 0.6 });
    this.burst(RX + 400, Y0 + 240, '#ffd23f', 20);
    this.note(r.msg, '#9af07a', 'exchange');
    e.qty = clamp(e.qty, 1, Math.max(1, exchangeMax(this.p, e.id, e.out)));
  }

  // ------------------------------------------------------------------ result popup (upgrade / options / fusion)
  /** kind 'success' | 'kept' | 'broken' (upgrade, with a ~0.6 s hammer beat first) | 'options' | 'fusion' (short beat). */
  openPop(o) {
    const upg = o.kind === 'success' || o.kind === 'kept' || o.kind === 'broken';
    this.pop = Object.assign({ t: 0, reveal: upg ? 0.62 : 0.22, big: o.kind === 'success' && o.to >= 7 }, o);
    this.pfx = [];
  }
  pburst(x, y, colors, n, speed = 1, grav = 500) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (120 + Math.random() * 520) * speed;
      this.pfx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140 * speed, t: 0, life: 0.6 + Math.random() * 0.9, c: colors[i % colors.length], g: grav, r: 3 + Math.random() * 4 });
    }
  }
  closePop() { this.pop = null; this.pfx = []; this.game.audio.sfx('ui_card', { vol: 0.4 }); }
  updatePop(dt) {
    const P = this.pop, g = this.game, cx = W / 2, cy = H / 2 - 30;
    P.t += dt;
    for (const f of this.pfx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.g * dt; f.vx *= 0.99; }
    this.pfx = this.pfx.filter((f) => f.t < f.life);
    const ptr = this.ptr.update(), m = input.menuAny();
    const upg = P.reveal > 0.5;
    // anticipation: two hammer strikes with sparks
    for (const [key, at] of [['h1', 0.02], ['h2', 0.32]]) {
      if (upg && !P[key] && P.t >= at) { P[key] = true; g.audio.sfx('forge_anvil', { vol: 0.8, pitch: key === 'h2' ? 1.12 : 1 }); this.pburst(cx + 62, cy + 150, ['#ffd23f', '#ff9a2a', '#fff4c8'], 14, 0.6, 900); }
    }
    if (!P.shown && P.t >= P.reveal) {
      P.shown = true;
      const k = P.kind;
      if (k === 'success') {
        g.audio.sfx('forge_success', { vol: 0.9 });
        if (P.big) g.audio.sfx('forge_fanfare', { vol: 0.8 });
        this.pburst(cx, cy - 60, ['#ffd23f', '#fff4a8', '#ffb030', '#ffffff'], P.big ? 90 : 46, P.big ? 1.3 : 1, 260);
      } else if (k === 'kept') {
        g.audio.sfx('forge_clang', { vol: 0.9 });
        this.pburst(cx, cy - 60, ['#bfe8ff', '#e8f4ff', '#7fb8ff'], 22, 0.7, 300);
      } else if (k === 'broken') {
        g.audio.sfx('forge_shatter', { vol: 1 });
        this.shake = 0.55;
        this.pburst(cx, cy - 60, ['#8a8a94', '#c8c8d0', '#ff4a3a', '#5a5a64'], 40, 1.1, 1100);
      } else if (k === 'bond') {
        g.audio.sfx('forge_fanfare', { vol: 0.8 }); g.audio.sfx('heal', { vol: 0.6 });
        this.pburst(cx, cy - 60, ['#ff8ac0', '#ffd0e4', '#ffd23f', '#ffffff'], 80, 1.2, 220);
      } else if (k === 'gift') {
        g.audio.sfx(P.loved ? 'blessing' : 'heal', { vol: 0.7 });
        this.pburst(cx, cy - 60, ['#ff8ac0', '#ffd0e4', '#ffffff'], P.loved ? 44 : 24, 0.8, 220);
      } else if (k === 'options') {
        g.audio.sfx('blessing', { vol: 0.6 });
        this.pburst(cx, cy - 60, ['#c890ff', '#f0d8ff', '#8a4aff'], 30, 0.8, 200);
      } else {
        g.audio.sfx(P.up ? 'forge_fanfare' : 'forge_success', { vol: 0.85 });
        this.pburst(cx, cy - 60, P.up ? ['#ffd23f', '#fff4a8', '#ff8ad0'] : ['#ffb070', '#fff4c8'], P.up ? 70 : 34, 1, 260);
      }
    }
    const k = P.t - P.reveal;
    if (k > 0.3 && (m.confirm || m.back || ptr.click)) { this.closePop(); return; }
    if (k > 2.5 + (P.big || P.kind === 'bond' ? 0.8 : 0)) this.closePop();
  }
  drawPop(ctx) {
    const P = this.pop, t = P.t, k = t - P.reveal, cx = W / 2, cy = H / 2 - 30;
    ctx.save();
    ctx.fillStyle = `rgba(6,3,10,${Math.min(0.75, 0.35 + t * 6)})`; ctx.fillRect(0, 0, W, H);
    if (k < 0) {   // hammer beat: Bruno strikes the anvil
      const f = (t % 0.3) < 0.16 ? 2 : 3;
      if (assets.has('props/npc_smith_' + f)) drawSprite(ctx, 'props/npc_smith_' + f, cx, cy + 200, { h: 300 });
      glow(ctx, cx + 62, cy + 150, 120, '#ff9a2a', 0.35 + 0.25 * Math.max(0, Math.sin(t * 20)));
      this.drawPfx(ctx); ctx.restore(); return;
    }
    const small = P.kind === 'options' || P.kind === 'fusion' || P.kind === 'gift';
    const col = { success: '#ffd23f', kept: '#9ad8ff', broken: '#ff4a3a', options: '#c890ff', fusion: P.up ? '#ffd23f' : '#ffb070', gift: '#ff8ac0', bond: '#ff6aa8' }[P.kind];
    const s = easeOutBack(clamp(k / 0.32, 0, 1)), pw = small ? 680 : 780, ph = small ? 470 : 540;
    // red flash for BROKEN
    if (P.kind === 'broken') { ctx.fillStyle = `rgba(255,40,30,${Math.max(0, 0.55 - k * 1.2)})`; ctx.fillRect(0, 0, W, H); }
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(24,14,8,0.92)'; roundRect(ctx, -pw / 2, -ph / 2, pw, ph, 30); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke();
    const iy = -ph / 2 + 150, isz = P.big ? 170 : small ? 130 : 150;
    // rays / glows behind the icon
    if (P.kind === 'success' || P.kind === 'options' || P.kind === 'fusion' || P.kind === 'gift' || P.kind === 'bond') {
      const n = P.big || P.kind === 'bond' ? 28 : P.kind === 'success' ? 18 : 14, R = P.big || P.kind === 'bond' ? 330 : 240;
      ctx.save(); ctx.translate(0, iy); ctx.rotate(t * (P.big ? 0.9 : 0.5)); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, w = Math.PI / n * 0.55;
        ctx.fillStyle = `rgba(${P.kind === 'options' ? '200,144,255' : P.kind === 'gift' || P.kind === 'bond' ? '255,138,192' : '255,214,90'},${(P.big ? 0.32 : 0.22) * (i % 2 ? 0.6 : 1)})`;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - w) * R, Math.sin(a - w) * R); ctx.lineTo(Math.cos(a + w) * R, Math.sin(a + w) * R); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      glow(ctx, 0, iy, P.big ? 220 : 160, col, 0.55 + Math.sin(t * 6) * 0.08);
      if (P.big) glow(ctx, 0, iy, 300, '#ff8a2a', 0.25 + Math.sin(t * 9) * 0.08);
    } else if (P.kind === 'kept') {
      glow(ctx, 0, iy, 170, '#9ad8ff', 0.55);
      ctx.save(); ctx.translate(0, iy); ctx.fillStyle = 'rgba(200,228,255,0.35)'; ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, -120); ctx.quadraticCurveTo(95, -100, 105, -70); ctx.quadraticCurveTo(105, 60, 0, 125); ctx.quadraticCurveTo(-105, 60, -105, -70); ctx.quadraticCurveTo(-95, -100, 0, -120); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else glow(ctx, 0, iy, 150, '#ff4a3a', Math.max(0.15, 0.6 - k * 0.4));
    // the item icon (BROKEN: cracks, then shards fly apart)
    if (P.kind === 'broken') this.shatter(ctx, P.before, 0, iy, isz, k);
    else if (P.kind === 'bond') {   // a big beating heart with the new level inside
      const hs = 1 + Math.sin(t * 7) * 0.05;
      ctx.save(); ctx.translate(0, iy); ctx.scale(hs, hs); heart(ctx, 0, 0, 84, '#ff5a9a', '#5a0a2a'); ctx.restore();
      text(ctx, String(P.lv), 0, iy + 4, { size: 64, color: '#fff3f8', stroke: '#5a0a2a', sw: 6 });
    } else {
      const bob = Math.sin(t * 3) * 4;
      itemTile(ctx, P.item, -isz / 2, iy - isz / 2 + bob, isz, { glowT: t, count: false });
      if (P.item && P.item.plus > 0) this.plusBadge(ctx, P.item.plus, -isz / 2 + 8, iy - isz / 2 + 8 + bob);
      if (P.kind === 'gift') heart(ctx, isz / 2 - 6, iy - isz / 2 + 10 + bob, 24, '#ff5a9a', '#5a0a2a');
    }
    // texts
    const title = { success: 'SUCCESS!', kept: 'FAILED', broken: 'BROKEN!', options: 'NEW OPTIONS!', fusion: P.up ? 'RARITY UP!' : 'FUSION!', gift: P.loved ? 'HE LOVES IT!' : 'THANK YOU!', bond: `BOND LV ${P.lv}!` }[P.kind];
    let y = iy + isz / 2 + 56;
    chunky(ctx, title, 0, y, P.big ? 76 : 64, P.kind === 'broken' ? { gradient: ['#ffb6a0', '#ff3a2a'] } : P.kind === 'kept' ? { gradient: ['#ffffff', '#8ab8e0'] } : P.kind === 'options' ? { gradient: ['#f6e0ff', '#a05aff'] } : P.kind === 'gift' || P.kind === 'bond' ? { gradient: ['#fff0f6', '#ff5a9a'] } : {});
    y += 56;
    const line = (str, size, color) => { text(ctx, str, 0, y, { size, font: 'body', weight: 800, color, sw: 0, maxWidth: pw - 60 }); y += size + 12; };
    if (P.kind === 'success') {
      line(`+${P.from}  >  +${P.to}   ${itemName(P.item).replace(/^\+\d+ /, '')}`, 30, '#fff3c4');
      if (P.gains.length) line(P.gains.slice(0, 4).join('   ·   '), 24, '#9af07a');
      if (P.paidStars) line(`${P.paidStars} Star Tokens used`, 22, '#e0c8ff');
    } else if (P.kind === 'kept') {
      line(P.paidStars ? `${P.paidStars} Star Tokens used - item kept (+${P.from})` : `Anti-Break Scroll used - item kept (+${P.from})`, 28, '#cfe8ff');
      line(itemName(P.item), 24, '#e8e0d0');
    } else if (P.kind === 'broken') {
      line(`${P.name} was destroyed`, 28, '#ffb0a0');
    } else if (P.kind === 'gift') {
      line(`+${P.pts} Bond  ·  ${itemName(P.item)}${P.item && P.item.mat ? ' x' + P.item.n : ''}`, 28, '#ffd0e4');
      line(P.loved ? 'Heavy gear is his favourite: x2 points!' : `Bond ${P.info.pts} / ${P.info.max ? 'MAX' : P.info.next}`, 22, '#e8e0d0');
    } else if (P.kind === 'bond') {
      line('Bruno the blacksmith trusts you more!', 26, '#ffd0e4');
      for (const pk of P.perks || []) line('New perk: ' + pk.text, 24, '#9af07a');
    } else if (P.kind === 'options') {
      const ops = (P.opts || []).map((o, i) => (o ? optionText(o, isThai()) + (i === P.locked ? ' (locked)' : '') : '-'));
      line(ops.join('   ·   '), 26, '#e8d0ff');
      line(P.paidStars ? `Slot ${P.locked + 1} locked with ${P.paidStars} Star Tokens` : P.free ? 'Free roll - Bond Lv 4 perk!' : itemName(P.item), 22, P.paidStars || P.free ? '#ffd0f0' : '#e8e0d0');
    } else {
      line(itemName(P.item), 30, (RARITIES[P.item.rarity] || {}).glow || '#fff3c4');
      line(`${(RARITIES[P.item.rarity] || {}).name || ''} ${SLOT_NAMES[P.item.slot] || ''}`, 22, '#e8e0d0');
    }
    if (k > 0.3) text(ctx, 'Click / Enter to continue', 0, ph / 2 - 26, { size: 19, font: 'body', weight: 700, italic: true, color: 'rgba(255,240,210,0.6)', sw: 0 });
    ctx.restore();
    this.drawPfx(ctx);
    ctx.restore();
  }
  drawPfx(ctx) {
    for (const f of this.pfx || []) {
      const fa = Math.max(0, 1 - f.t / f.life);
      glow(ctx, f.x, f.y, f.r * 4, f.c, 0.6 * fa);
      ctx.fillStyle = f.c; ctx.globalAlpha = fa; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 0.7, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  /** BROKEN: the tile cracks (k < 0.15), then 7 wedge shards fly apart and fade. */
  shatter(ctx, item, x, y, size, k) {
    if (k < 0.15) {
      itemTile(ctx, item, x - size / 2, y - size / 2, size, { count: false });
      ctx.save(); ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = 4; ctx.beginPath();
      ctx.moveTo(x - 10, y - size / 2); ctx.lineTo(x + 6, y - 20); ctx.lineTo(x - 14, y + 8); ctx.lineTo(x + 10, y + size / 2);
      ctx.moveTo(x + 6, y - 20); ctx.lineTo(x + size / 2, y - 6); ctx.moveTo(x - 14, y + 8); ctx.lineTo(x - size / 2, y + 20); ctx.stroke(); ctx.restore();
      return;
    }
    const q = k - 0.15, N = 7, R = size;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, am = (a0 + a1) / 2;
      const d = q * (260 + (i * 53) % 120), dx = Math.cos(am) * d, dy = Math.sin(am) * d + 600 * q * q;
      ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - q / 1.4);
      ctx.translate(x + dx, y + dy); ctx.rotate(q * (i % 2 ? 3 : -3));
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * R, Math.sin(a0) * R); ctx.lineTo(Math.cos(a1) * R, Math.sin(a1) * R); ctx.closePath(); ctx.clip();
      itemTile(ctx, item, -size / 2, -size / 2, size, { count: false });
      ctx.restore();
    }
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    this.t += dt;
    if (this.msg) this.msg.t += dt;
    if (this.up.confirm > 0) this.up.confirm -= dt;
    if (this.opt.confirm > 0) this.opt.confirm -= dt;
    if (this.bond.confirm > 0) this.bond.confirm -= dt;
    if (this.fus.confirm > 0) this.fus.confirm -= dt;
    if (this.bub) { this.bub.t += dt; if (this.bub.t > this.bub.dur) this.bub = null; }
    for (const f of this.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 900 * dt; }
    this.fx = this.fx.filter((f) => f.t < f.life);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    craftTick(this, dt);
    // NEW tags: the focused grid entry (name shown under the grid) counts as seen after ~0.4 s
    if (this.p) (this.seen || (this.seen = new SeenDwell())).tick(this.p, dt, this.pop ? null : this._focusEntry || null, () => this.game.persist());
    if (this.pop) { this.updatePop(dt); return; }
    if (this.auto && this.t > 0.15 && this.p) {   // ?forgeauto=upgrade|options|fusion (shots / debug)
      this.auto.t -= dt;
      if (this.auto.t <= 0) { const w = this.auto.what; this.auto = null; if (w === 'upgrade') { this.up.confirm = 1; this.doUpgrade(); } else if (w === 'options') this.doReroll(); else if (w === 'fusion') this.doFuse(); else if (w === 'gift') { this.bond.confirm = 1; this.doGift(); } return; }
    }
    if (this.t < 0.15 || !this.p) { if (!this.p && this.t > 0.2) this.close(); return; }
    const m = input.menuAny(), ptr = this.ptr.update();
    if (m.back) { this.close(); return; }
    for (let k = 0; k < TABS.length; k++) if (input.pressedKey('Digit' + (k + 1))) this.setTab(k);
    const bump = bumpers(this.pads);
    if (bump) this.setTab(this.tab + bump);
    if ((input.pressedKey('KeyF') || padFace(this.pads, 'y')) && TABS[this.tab].id !== 'craft') this.cycleFilter();   // category filter: F / pad Y
    // wheel scrolls the list
    const steps = this.wheel ? this.wheel.take() : 0;
    if (steps) { if (TABS[this.tab].id === 'craft') craftScroll(this, steps); else this.scrollBy(steps); }
    // mouse: hover focuses, click presses
    const els = this.els;
    const hit = ptr.pick(els);
    if (ptr.moved && hit >= 0 && els[hit].id !== this.focus) this.focus = els[hit].id;
    if (ptr.click && hit >= 0) { this.focus = els[hit].id; this.press(els[hit]); return; }
    // keyboard / pad focus
    const dir = m.up ? 'up' : m.down ? 'down' : m.left ? 'left' : m.right ? 'right' : null;
    if (dir) this.move(dir);
    if (m.confirm) { const el = els.find((e) => e.id === this.focus); if (el) this.press(el); }
  }
  scrollBy(n) {
    const rows = this.rows().length;
    this.scroll = clamp(this.scroll + n, 0, Math.max(0, rows - ROWS));
  }
  press(el) { if (el && el.act) el.act(); }
  move(dir) {
    const els = this.els, i = els.findIndex((e) => e.id === this.focus);
    const el = els[i];
    // grid: move by index so the list scrolls past its visible rows
    if (el && el.row != null) {
      const rows = this.rows();
      let r = el.row, c = el.col;
      if (dir === 'left' && c > 0) c--;
      else if (dir === 'right' && rows[r] && c + 1 < rows[r].length) c++;
      else if (dir === 'up' && r > 0) { r--; c = Math.min(c, rows[r].length - 1); }
      else if (dir === 'down' && r + 1 < rows.length) { r++; c = Math.min(c, rows[r].length - 1); }
      if ((r !== el.row || c !== el.col) && rows[r] && rows[r][c]) {
        if (r < this.scroll) this.scroll = r; else if (r >= this.scroll + ROWS) this.scroll = r - ROWS + 1;
        this.focus = 'g:' + rows[r][c].key; this.game.audio.sfx('ui_move', { vol: 0.5 });
        return;
      }
    }
    const j = navSpatial(els, i < 0 ? 0 : i, dir);
    if (j >= 0 && els[j] && els[j].id !== this.focus) {
      // entering the grid from outside lands on its first visible tile
      this.focus = els[j].id; this.game.audio.sfx('ui_move', { vol: 0.5 });
    } else if (i < 0 && els[0]) this.focus = els[0].id;
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t, a = Math.min(1, t * 6), k = easeOutBack(clamp(t / 0.32, 0, 1));
    ctx.fillStyle = `rgba(5,3,10,${0.66 * a})`; ctx.fillRect(0, 0, W, H);
    vignette(ctx, 0.7 * a);
    ctx.save();
    ctx.globalAlpha = a; ctx.translate(0, (1 - k) * -80);
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 28 * this.shake, (Math.random() - 0.5) * 22 * this.shake);   // BROKEN! screen shake
    const els = this.els = [];
    panel(ctx, PX, PY, PW, PH, 'parchment', { seed: 41 });
    panel(ctx, W / 2 - 300, PY - 40, 600, 96, 'wood', { seed: 42 });
    chunky(ctx, 'BLACKSMITH', W / 2, PY + 6, 56);
    // Bruno (top-left corner); the forge material counts are a strip along the bottom of the panel (wallet)
    if (assets.has('props/npc_smith_0')) drawSprite(ctx, 'props/npc_smith_' + (Math.sin(t * 1.4) > 0.7 ? 3 : 0), PX + 110, PY + 150, { h: 140 });
    this.wallet(ctx);
    // close button
    const cb = backButton(ctx, PX + PW - 10, PY + 4, 30, this.focus === 'close');
    els.push(Object.assign({ id: 'close', act: () => this.close() }, cb));
    // tabs
    const tw = 210, tx0 = W / 2 - (TABS.length * (tw + 14) - 14) / 2;
    TABS.forEach((tb, i) => {
      const r = { x: tx0 + i * (tw + 14), y: PY + 92, w: tw, h: 62 };
      const on = i === this.tab, foc = this.focus === 'tab:' + i;
      ctx.fillStyle = on ? '#7a4a24' : 'rgba(90,58,32,0.35)'; roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
      ctx.lineWidth = foc ? 5 : 3; ctx.strokeStyle = foc ? '#ffd23f' : on ? '#2a1406' : 'rgba(42,20,6,0.5)'; ctx.stroke();
      text(ctx, tb.label, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 30, color: on ? '#fff3c4' : INK, stroke: on ? '#1a0d06' : null, sw: on ? 5 : 0, maxWidth: r.w - 34 });
      text(ctx, String(i + 1), r.x + 18, r.y + 16, { size: 16, font: 'body', weight: 800, color: on ? '#ffd23f' : INK_SOFT, sw: 0 });
      els.push(Object.assign({ id: 'tab:' + i, act: () => this.setTab(i) }, r));
    });
    // (user 2026-10-21: no Change Job at Bruno - job change lives in Pip's Fashion Shop only, scenes/fashion.js)
    const id = TABS[this.tab].id;
    if (id !== 'craft') this.grid(ctx, els);
    if (id === 'craft') drawCraft(this, ctx, els);
    else if (id === 'upgrade') this.drawUpgrade(ctx, els);
    else if (id === 'options') this.drawOptions(ctx, els);
    else if (id === 'fusion') this.drawFusion(ctx, els);
    else if (id === 'exchange') this.drawExchange(ctx, els);
    else this.drawBond(ctx, els);
    this.drawBubble(ctx);
    // result message
    if (this.msg) {
      const m = this.msg, al = clamp(1.4 - (m.t - 4) / 1, 0, 1), s = 1 + Math.max(0, 0.15 - m.t) * 1.5;
      if (al > 0) {
        // result text sits right of the action button (its own lane: never over slots, lists or the bottom strip)
        const w = Math.min(TABS[this.tab].id === 'craft' ? 400 : RW - 350, measure(ctx, m.text, 24, 'body', 800) + 50);
        ctx.save(); ctx.globalAlpha *= al; if (TABS[this.tab].id === 'craft') ctx.translate(1503, 746); else ctx.translate(RX + 340 + w / 2, BTN_Y + 36);   // Craft tab: in the gap between the stats and the materials ctx.scale(s, s);
        ctx.fillStyle = 'rgba(30,16,8,0.88)'; roundRect(ctx, -w / 2, -28, w, 56, 18); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = m.color; ctx.stroke();
        text(ctx, m.text, 0, 1, { size: 24, font: 'body', weight: 800, color: m.color, sw: 0, maxWidth: w - 30 });
        ctx.restore();
      }
    }
    for (const f of this.fx) { const fa = 1 - f.t / f.life; glow(ctx, f.x, f.y, 14, f.color, 0.8 * fa); ctx.fillStyle = f.color; ctx.fillRect(f.x - 3, f.y - 3, 6, 6); }
    ctx.restore();
    if (this.pop) this.drawPop(ctx);
    if (!els.some((e) => e.id === this.focus) && els.length) this.focus = els.find((e) => e.id.startsWith('tab:')).id;
    hintRow(ctx, [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'Use'], [['1', '-', String(TABS.length)], 'Tabs'], ...(TABS[this.tab].id === 'craft' ? [] : [[['F'], 'Filter']]), [[anyTok('back')], 'Close']]);
  }
  /** Bottom strip of the panel: forge material counts in one clean row. */
  wallet(ctx) {
    const ids = [EMBERSTONE, ELUSTONE, SUN_ORE, ANTI_BREAK, LOCK_SCROLL];
    const y = STRIP_Y, h = 64;
    ctx.fillStyle = 'rgba(40,24,12,0.16)'; roundRect(ctx, PX + 30, y, PW - 60, h, 16); ctx.fill();
    text(ctx, 'Forge materials', PX + 48, y + h / 2, { size: 19, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    const x0 = PX + 236, cw = Math.floor((PX + PW - 30 - 12 - x0) / (ids.length + 1));   // + the Star Token column: equal columns to the strip's end (names never touch the next icon)
    ids.forEach((id, i) => {
      const x = x0 + i * cw;
      itemTile(ctx, { id, n: 1 }, x, y + 7, 50, { count: false });
      const nm = MATERIALS[id].name, nw = cw - 84, ns = Math.max(14, Math.min(18, 18 * nw / Math.max(1, measure(ctx, nm, 18, 'body', 800))));   // >= 24 px clear of the next icon
      text(ctx, nm, x + 60, y + 22, { size: ns, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: nw });
      text(ctx, String(countOf(this.p, id)), x + 60, y + 46, { size: 24, color: INK, sw: 0, align: 'left' });
    });
    const sx = x0 + ids.length * cw;   // Star Tokens (pay the scroll slots with 10)
    starToken(ctx, sx + 25, y + 32, 22);
    text(ctx, 'Star Tokens', sx + 60, y + 22, { size: 18, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    text(ctx, String(starsOf(this.p)), sx + 60, y + 46, { size: 24, color: INK, sw: 0, align: 'left' });
  }
  /** Left list: category toggles + equipment (Upgrade / Options / Fusion) or exchangeable materials. Each category starts
   *  a new row; identical pieces (same item + rarity) sit side by side on a shared gold band with an "xN" count. */
  grid(ctx, els) {
    const id = TABS[this.tab].id, worn = id === 'exchange' ? null : equippedMap(this.p);
    const head = id === 'exchange' ? 'Materials the smith takes' : id === 'bond' ? 'Gifts  ·  free set gear and materials' : 'Your equipment  ·  equipped pieces are locked';
    text(ctx, head, GX, TITLE_Y, { size: 24, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    // category toggles (checkbox pills)
    const fl = this.filters(), set = id === 'exchange' ? FILTER.mat : FILTER.eq;
    const GWID = COLS * (TS + GAP) - GAP, fg = 6, fw = (GWID - fg * (fl.length - 1)) / fl.length, fy = GY - 52;
    fl.forEach((f, i) => {
      const r = { x: GX + i * (fw + fg), y: fy, w: fw, h: 40 };
      const on = f.id === 'all' ? !set.size : set.has(f.id), foc = this.focus === 'flt:' + f.id;
      ctx.fillStyle = on ? '#7a4a24' : 'rgba(90,58,32,0.18)'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
      ctx.lineWidth = foc ? 4 : 2; ctx.strokeStyle = foc ? '#ffd23f' : on ? '#2a1406' : 'rgba(42,20,6,0.45)'; ctx.stroke();
      // tick box
      const bx = r.x + 8, by = r.y + 12;
      ctx.fillStyle = on ? '#ffd23f' : 'rgba(255,248,224,0.7)'; roundRect(ctx, bx, by, 16, 16, 4); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#2a1406'; ctx.stroke();
      if (on) { ctx.beginPath(); ctx.moveTo(bx + 3, by + 8); ctx.lineTo(bx + 7, by + 12); ctx.lineTo(bx + 13, by + 4); ctx.lineWidth = 3; ctx.stroke(); }
      const fsz = Math.max(13, Math.min(17, 17 * (r.w - 34) / Math.max(1, measure(ctx, f.label, 17, 'body', 800))));   // long labels (Accessory) shrink instead of squeezing
      text(ctx, f.label, r.x + 28 + (r.w - 32) / 2, r.y + r.h / 2 + 1, { size: fsz, font: 'body', weight: 800, color: on ? '#fff3c4' : INK, sw: 0, maxWidth: r.w - 34 });
      els.push(Object.assign({ id: 'flt:' + f.id, act: () => this.toggleFilter(f.id) }, r));
    });
    ctx.fillStyle = 'rgba(40,24,12,0.18)'; roundRect(ctx, GX - 12, GY - 6, GWID + 24, ROWS * (TS + GAP) + 4, 16); ctx.fill();
    const rows = this.rows();
    this.scroll = clamp(this.scroll, 0, Math.max(0, rows.length - ROWS));
    if (!rows.length) text(ctx, set.size ? 'Nothing in these categories.' : id === 'fusion' ? 'No free set gear.' : 'Nothing here yet.', GX + GWID / 2, GY + 200, { size: 26, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
    let focused = null;
    for (let rr = 0; rr < ROWS; rr++) {
      const r = this.scroll + rr, row = rows[r];
      if (!row) continue;
      const y = GY + rr * (TS + GAP);
      // category change: a thin rule above the first row of a new type
      if (r > 0 && rows[r - 1] && rows[r - 1][0].group !== row[0].group) { ctx.fillStyle = 'rgba(122,74,36,0.45)'; ctx.fillRect(GX, y - GAP / 2 - 1, GWID, 2); }
      // every copy on its own tile, no band or "x2" pill joining identical pieces (user 2026-11-10: "อย่าให้มันซ้อน *2 กัน ... แยกมันออกมาทุกอัน")
      row.forEach((x, c) => {
        const e = x.e, tx = GX + c * (TS + GAP);
        const foc = this.focus === 'g:' + x.key;
        if (foc) focused = x;
        const chosen = id === 'upgrade' ? e.uid === this.up.uid : id === 'options' ? e.uid === this.opt.uid : id === 'fusion' ? this.fus.uids.includes(e.uid) : id === 'bond' ? e.uid === this.bond.uid : e.id === this.ex.id;
        if (chosen) glow(ctx, tx + TS / 2, y + TS / 2, TS * 0.8, '#ffd23f', 0.5);
        const who = worn && worn.get(e.uid);   // equipped pieces are locked out of the forge: greyed + "Equipped" tag
        const lovedBadge = id === 'bond' && brunoLoves(e);
        itemTile(ctx, id === 'exchange' || e.mat ? { id: e.id, n: e.n } : e, tx, y, TS, { sel: foc || chosen, faded: (id === 'exchange' && !e.n) || !!who, glowT: this.t, fresh: isNew(this.p, e), freshLeft: !(e.plus > 0) && !who });
        if (id === 'exchange' || e.mat) text(ctx, String(e.n), tx + TS - 6, y + TS - 14, { size: 22, color: '#fff8e0', stroke: '#120a08', sw: 4, align: 'right' });
        if (e.plus > 0) this.plusBadge(ctx, e.plus, tx + 6, y + 6);
        if (id !== 'exchange' && !e.mat && itemOptions(e).some(Boolean)) { ctx.fillStyle = '#b65cff'; ctx.beginPath(); ctx.arc(tx + TS - 12, y + 12, 7, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); }
        if (lovedBadge) heart(ctx, tx + 16, y + TS - 18, 13, '#ff5a9a', '#5a0a2a');
        if (who) {
          ctx.fillStyle = 'rgba(30,20,14,0.82)'; roundRect(ctx, tx + 4, y + TS - 26, TS - 8, 22, 8); ctx.fill();
          padlock(ctx, tx + 16, y + TS - 14, true, 0.55);
          text(ctx, 'Equipped', tx + TS / 2 + 8, y + TS - 14, { size: 15, font: 'body', weight: 800, color: '#ffe0b0', sw: 0, maxWidth: TS - 34 });
          heroHead(ctx, who, tx + TS - 14, y + 14, 12, { ring: '#ffd23f' });
        }
        if (id === 'fusion' && chosen) text(ctx, String(this.fus.uids.indexOf(e.uid) + 1), tx + TS - 14, y + 16, { size: 22, color: '#ffd23f', stroke: '#1a0d06', sw: 4 });
        els.push({ id: 'g:' + x.key, row: r, col: c, x: tx, y, w: TS, h: TS, act: () => this.pickEntry(e) });
      });
    }
    // scroll bar + focused entry name
    if (rows.length > ROWS) {
      const bh = ROWS * (TS + GAP) - GAP, th = Math.max(40, bh * ROWS / rows.length), ty = GY + (bh - th) * (this.scroll / (rows.length - ROWS));
      ctx.fillStyle = 'rgba(40,24,12,0.25)'; roundRect(ctx, GX + GWID + 16, GY, 10, bh, 5); ctx.fill();
      ctx.fillStyle = '#7a4a24'; roundRect(ctx, GX + GWID + 16, ty, 10, th, 5); ctx.fill();
    }
    this._focusEntry = focused ? (id === 'exchange' ? { id: focused.e.id } : focused.e) : null;
    if (focused) {
      const f = focused.e;
      const name = id === 'exchange' || f.mat ? `${MATERIALS[f.id].name}  ·  x${f.n}` : `${itemName(f)}  ·  ${SLOT_NAMES[f.slot] || ''}`;
      const col = id === 'exchange' || f.mat ? INK : rarityOf(f).tier ? rarityOf(f).dark : INK;
      text(ctx, name, GX, GY + ROWS * (TS + GAP) + 18, { size: 24, color: col, sw: 0, align: 'left', maxWidth: GWID });
    }
  }
  plusBadge(ctx, n, x, y) {
    const s = `+${n}`, w = 16 + s.length * 12;
    ctx.fillStyle = n >= 7 ? '#c2361c' : n >= 5 ? '#b65cff' : '#2e6a9a'; roundRect(ctx, x, y, w, 26, 9); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
    text(ctx, s, x + w / 2, y + 14, { size: 18, color: '#fff8e0', stroke: '#1a0d06', sw: 3 });
  }
  /** A labelled forge slot (tile or empty socket); returns the rect. */
  slot(ctx, els, id, x, y, label, entry, opts = {}) {
    const S = 120, foc = this.focus === id;
    text(ctx, label, x + S / 2, y - 18, { size: 21, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
    if (entry) itemTile(ctx, entry, x, y, S, { sel: foc, faded: !!opts.faded, glowT: this.t, count: false });
    else {
      ctx.fillStyle = 'rgba(40,24,12,0.22)'; roundRect(ctx, x, y, S, S, 18); ctx.fill();
      ctx.setLineDash([10, 8]); ctx.lineWidth = foc ? 4 : 3; ctx.strokeStyle = foc ? '#ffd23f' : 'rgba(90,58,32,0.7)'; ctx.stroke(); ctx.setLineDash([]);
      const eo = { size: opts.empty ? 18 : 44, font: opts.empty ? 'body' : 'display', weight: 800, color: 'rgba(90,58,32,0.8)', sw: 0, maxWidth: S - 12 };
      if (opts.empty && opts.empty.includes(' / ') && measure(ctx, opts.empty, 18, 'body', 800) > S - 12) {   // 'Emberstone / Elustone': two lines, not squeezed
        const [a, b] = opts.empty.split(' / ');
        text(ctx, a + ' /', x + S / 2, y + S / 2 - 11, eo); text(ctx, b, x + S / 2, y + S / 2 + 11, eo);
      } else text(ctx, opts.empty || '+', x + S / 2, y + S / 2, eo);
    }
    if (entry && entry.plus > 0) this.plusBadge(ctx, entry.plus, x + 6, y + 6);
    if (opts.note) text(ctx, opts.note, x + S / 2, y + S + 20, { size: 20, font: 'body', weight: 800, color: opts.noteColor || INK, sw: 0 });
    const r = { x, y, w: S, h: S };
    if (opts.act) els.push(Object.assign({ id, act: opts.act }, r));
    return r;
  }
  button(ctx, els, id, label, x, y, w, h, act, opts = {}) {
    const r = pillButton(ctx, label, x, y, w, h, Object.assign({ sel: this.focus === id, size: 30 }, opts));
    els.push(Object.assign({ id, act }, r));
    return r;
  }

  /** Two small pills above a protection slot: pay with the Scroll or with 10 Star Tokens (replaces the slot label). */
  payToggle(ctx, els, key, x, y, st, scrolls, label, cost = STAR_COST) {
    const stars = starsOf(this.p), ty = y - 36, w = 58, h = 28;
    const opts = [['scroll', 'Scroll'], ['stars', cost > 0 ? String(cost) : '-']];
    opts.forEach(([pay, lab], i) => {
      const r = { x: x + i * (w + 4), y: ty, w, h }, on = st.pay === pay, foc = this.focus === key + ':pay:' + pay;
      const dis = pay === 'stars' && (cost <= 0 || stars < cost);
      ctx.fillStyle = on ? (pay === 'stars' ? '#6a3ab0' : '#7a4a24') : dis ? 'rgba(120,100,80,0.18)' : 'rgba(90,58,32,0.18)'; roundRect(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
      ctx.lineWidth = foc ? 3.5 : 1.5; ctx.strokeStyle = foc ? '#ffd23f' : '#2a1406'; ctx.stroke();
      if (pay === 'stars') { starToken(ctx, r.x + 15, r.y + h / 2, 9); text(ctx, lab, r.x + 38, r.y + h / 2 + 1, { size: 16, color: on ? '#fff3c4' : dis ? 'rgba(42,26,14,0.4)' : INK, sw: 0 }); }
      else text(ctx, lab, r.x + w / 2, r.y + h / 2 + 1, { size: 15, font: 'body', weight: 800, color: on ? '#fff3c4' : INK, sw: 0 });
      els.push(Object.assign({ id: key + ':pay:' + pay, act: () => {
        if (dis) { this.note(cost <= 0 ? 'No break risk below +5 - no protection needed.' : `You have ${stars} Star Tokens - ${cost} needed.`, '#ff8a6a'); return; }
        if (st.pay === pay) return;
        st.pay = pay; if ('scroll' in st) st.scroll = pay === 'stars' ? stars >= cost : scrolls > 0 && st.scroll; if ('lock' in st && pay === 'scroll' && !scrolls) st.lock = -1;
        st.confirm = 0; this.game.audio.sfx('ui_card', { vol: 0.6 });
      } }, r));
    });
  }
  /** Protection slot (Anti-Break / Lock): scroll tile, a Star Token tile ("10"), or an empty socket. */
  protSlot(ctx, els, id, x, y, pay, active, scrollId, scrolls, stars, act, noteOverride = null, cost = STAR_COST) {
    const S = 120, foc = this.focus === id;
    if (active && pay === 'scroll') itemTile(ctx, { id: scrollId, n: 1 }, x, y, S, { sel: foc, glowT: this.t, count: false });
    else if (active) {
      ctx.fillStyle = '#3a1a5a'; roundRect(ctx, x, y, S, S, 18); ctx.fill();
      glow(ctx, x + S / 2, y + S / 2, S * 0.6, '#c890ff', 0.35);
      ctx.lineWidth = foc ? 4 : 3; ctx.strokeStyle = foc ? '#ffd23f' : '#c890ff'; ctx.stroke();
      starToken(ctx, x + S / 2, y + S / 2 - 8, 30);
      text(ctx, `${cost} Tokens`, x + S / 2, y + S - 16, { size: 18, color: '#fff3c4', stroke: '#1a0d06', sw: 3 });
    } else {
      ctx.fillStyle = 'rgba(40,24,12,0.22)'; roundRect(ctx, x, y, S, S, 18); ctx.fill();
      ctx.setLineDash([10, 8]); ctx.lineWidth = foc ? 4 : 3; ctx.strokeStyle = foc ? '#ffd23f' : 'rgba(90,58,32,0.7)'; ctx.stroke(); ctx.setLineDash([]);
      const can = pay === 'stars' ? cost > 0 && stars >= cost : scrolls > 0;
      text(ctx, can ? (pay === 'stars' ? `Use ${cost} tokens` : 'Add scroll') : pay === 'stars' ? (cost > 0 ? 'Not enough' : 'No risk') : 'None owned', x + S / 2, y + S / 2, { size: 18, font: 'body', weight: 800, color: 'rgba(90,58,32,0.8)', sw: 0, maxWidth: S - 12 });
    }
    const note = noteOverride || (pay === 'stars' ? `${stars} tokens` : `have ${scrolls}`);
    text(ctx, note, x + S / 2, y + S + 20, { size: 20, font: 'body', weight: 800, color: noteOverride ? '#6a2aa0' : INK, sw: 0 });
    const r = { x, y, w: S, h: S };
    els.push(Object.assign({ id, act }, r));
    return r;
  }
  /** Bruno's speech bubble (top-left, beside his portrait). */
  drawBubble(ctx) {
    const b = this.bub;
    if (!b) return;
    const a = Math.min(1, b.t / 0.15, (b.dur - b.t) / 0.3), x = PX + 180, y = PY + 2, w = 330, h = 84;
    ctx.save(); ctx.globalAlpha *= Math.max(0, a);
    ctx.fillStyle = '#fff4e6'; roundRect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 4, y + h - 30); ctx.lineTo(x - 22, y + h - 6); ctx.lineTo(x + 18, y + h - 14); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#4a2410'; roundRect(ctx, x, y, w, h, 16); ctx.stroke();
    wrapText(ctx, sayTr(b.text), x + 14, y + 22, w - 28, 24, { size: 18, weight: 800, color: '#2a1a0e' });
    ctx.restore();
  }

  drawBond(ctx, els) {
    const p = this.p, b = this.bond, info = bondInfo(p);
    let it = giftEntry(p, b.uid);
    if (!it) { b.uid = null; it = null; }
    const y0 = Y0, colW = 430;
    text(ctx, 'Bond with Bruno', RX, TITLE_Y, { size: 30, color: INK, sw: 0, align: 'left' });
    // hearts + level + progress
    for (let i = 0; i < BOND_MAX; i++) {
      const f = i < info.lv ? 1 : i === info.lv ? info.frac : 0;
      heart(ctx, RX + 40 + i * 82, y0 + 30, 30, '#ff5a9a', '#5a0a2a', f);
    }
    text(ctx, info.max ? `Bond Lv ${info.lv}  ·  MAX` : `Bond Lv ${info.lv}`, RX, y0 + 96, { size: 30, color: '#a0204a', sw: 0, align: 'left' });
    const bx = RX, by = y0 + 120, bw = colW, bh = 22;
    ctx.fillStyle = 'rgba(40,24,12,0.2)'; roundRect(ctx, bx, by, bw, bh, 11); ctx.fill();
    ctx.fillStyle = '#ff6aa8'; roundRect(ctx, bx, by, Math.max(bh, bw * info.frac), bh, 11); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#5a0a2a'; roundRect(ctx, bx, by, bw, bh, 11); ctx.stroke();
    text(ctx, info.max ? `${info.pts} pts` : `${info.pts} / ${info.next} pts`, bx + bw / 2, by + bh / 2 + 1, { size: 16, font: 'body', weight: 800, color: '#fff', stroke: '#5a0a2a', sw: 3 });
    // gift slot + value
    const gy = y0 + 200;
    const qty = it && it.mat ? Math.max(1, Math.min(b.qty, it.n)) : 1;
    this.slot(ctx, els, 'b:item', RX, gy, 'Gift', it && it.mat ? { id: it.id, n: qty } : it, { empty: 'Pick a gift', act: () => { b.uid = null; b.confirm = 0; } });
    if (it) {
      const v = giftValue(it, qty), loved = brunoLoves(it);
      text(ctx, `+${v} Bond`, RX + 140, gy + 22, { size: 30, color: '#c2306a', sw: 0, align: 'left' });
      text(ctx, loved ? 'He loves it! (x2)' : it.mat ? `${MATERIALS[it.id].name}  (have ${it.n})` : itemName(it), RX + 140, gy + 56, { size: 20, font: 'body', weight: 800, color: loved ? '#c2306a' : INK, sw: 0, align: 'left', maxWidth: colW - 140 });
      if (it.mat) {   // how many: 1 / 10 / All
        [['x1', 1], ['x10', 10], ['All', it.n]].forEach(([lab, n], i) => {
          const r = { x: RX + 140 + i * 96, y: gy + 76, w: 88, h: 38 }, on = qty === Math.min(n, it.n), dis = n > it.n && lab !== 'All', foc = this.focus === 'b:q' + i;
          ctx.fillStyle = on ? '#c2306a' : dis ? 'rgba(90,58,32,0.08)' : 'rgba(90,58,32,0.2)'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
          ctx.lineWidth = foc ? 4 : 2; ctx.strokeStyle = foc ? '#ffd23f' : '#5a0a2a'; ctx.stroke();
          text(ctx, lab, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 19, font: 'body', weight: 900, color: on ? '#fff' : dis ? 'rgba(42,26,14,0.35)' : INK, sw: 0 });
          els.push(Object.assign({ id: 'b:q' + i, act: () => { if (dis) return; b.qty = Math.min(n, it.n); b.confirm = 0; this.game.audio.sfx('ui_move', { vol: 0.5 }); } }, r));
        });
      } else if (giftNeedsConfirm(it)) text(ctx, 'Upgraded / rare: asks to confirm', RX + 140, gy + 90, { size: 17, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: colW - 140 });
    } else text(ctx, 'Gifts: set gear and materials (not forge ores).', RX + 140, gy + 40, { size: 19, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: colW - 140 });
    wrapText(ctx, 'Bruno loves metal (x2): ores, ingots, iron, gunpowder, heavy blades, hammers and plate. Set gear 30, basic gear 10 pts (+25% per +level); materials 2 / 6 / 15 / 40 pts each by rarity.', RX, gy + 150, colW, 24, { size: 17, weight: 800, color: INK_SOFT });
    // perks (right column)
    const px = RX + colW + 40, pw = RX + RW - px;
    text(ctx, 'Perks', px, TITLE_Y, { size: 26, color: INK, sw: 0, align: 'left' });
    BOND_PERKS.forEach((pk, i) => {
      const y = y0 - 14 + i * 88, got = info.lv >= pk.lv, next = info.lv + 1 === pk.lv;
      ctx.fillStyle = got ? 'rgba(255,106,168,0.2)' : next ? 'rgba(255,210,63,0.18)' : 'rgba(40,24,12,0.1)'; roundRect(ctx, px, y, pw, 76, 14); ctx.fill();
      if (next) { ctx.lineWidth = 2.5; ctx.strokeStyle = '#d8a020'; roundRect(ctx, px, y, pw, 76, 14); ctx.stroke(); }
      heart(ctx, px + 34, y + 38, 20, got ? '#ff5a9a' : 'rgba(150,120,110,0.5)', '#5a0a2a', 1);
      text(ctx, String(pk.lv), px + 34, y + 39, { size: 18, color: '#fff', stroke: '#5a0a2a', sw: 3 });
      text(ctx, got ? 'Unlocked' : next ? `Next  ·  ${BOND_THRESHOLDS[i]} pts` : `${BOND_THRESHOLDS[i]} pts`, px + 66, y + 22, { size: 16, font: 'body', weight: 800, color: got ? '#c2306a' : INK_SOFT, sw: 0, align: 'left' });
      text(ctx, pk.text, px + 66, y + 50, { size: 19, font: 'body', weight: 800, color: got ? INK : 'rgba(42,26,14,0.6)', sw: 0, align: 'left', maxWidth: pw - 80 });
    });
    const lab = b.confirm > 0 ? 'CONFIRM GIFT?' : 'GIVE GIFT';
    this.button(ctx, els, 'b:go', lab, RX, BTN_Y, 320, 72, () => this.doGift(), { disabled: !it, color: b.confirm > 0 ? '#c2461c' : '#d0407a' });
  }

  drawUpgrade(ctx, els) {
    const p = this.p, u = this.up;
    let it = itemByUid(p, u.uid);
    if (!it) { u.uid = null; it = null; }
    const info = upgradeInfo(p, u.uid, u.scroll, u.pay);
    const y0 = Y0;
    text(ctx, `Upgrade +1 to +${maxPlus(p)}`, RX, TITLE_Y, { size: 30, color: INK, sw: 0, align: 'left' });
    this.slot(ctx, els, 'u:item', RX, y0, 'Equipment', it, { empty: 'Pick gear', act: () => { u.uid = null; this.msg = null; } });
    const ore = info.ore || EMBERSTONE, have = countOf(p, ore);
    this.slot(ctx, els, 'u:ore', RX + 160, y0, it ? MATERIALS[ore].name : 'Ore', it ? { id: ore, n: 1 } : null,
      { empty: 'Emberstone / Elustone', faded: it && have < 1, note: it ? `x1  (have ${have})` : '', noteColor: have < 1 ? '#c2361c' : INK, act: () => this.note('The ore is added automatically: Emberstone for weapons, Elustone for the rest.', '#ffe08a') });
    const sc = countOf(p, ANTI_BREAK), st = starsOf(p), cost = it ? antiBreakStarCost(it) : 0;   // tokens: (target - 4) x 10
    if (u.scroll && (u.pay === 'stars' ? cost <= 0 || st < cost : sc < 1)) u.scroll = false;
    this.payToggle(ctx, els, 'u', RX + 320, y0, u, sc, 'Anti-Break', cost);
    this.protSlot(ctx, els, 'u:scroll', RX + 320, y0, u.pay, u.scroll, ANTI_BREAK, sc, st,
      () => {
        const can = u.pay === 'stars' ? cost > 0 && st >= cost : sc > 0;
        if (!can) { this.note(u.pay === 'stars' ? (cost > 0 ? `Needs ${cost} Star Tokens.` : 'No break risk below +5 - no protection needed.') : `No Anti-Break Scroll. Bosses drop them (12%) - or pay ${cost || 10}+ Star Tokens.`, '#ff8a6a'); return; }
        u.scroll = !u.scroll; u.confirm = 0; this.game.audio.sfx('ui_card', { vol: 0.6 });
      }, null, cost);
    // odds + preview
    let y = y0 + 190;
    if (!it) text(ctx, 'Pick a piece of equipment on the left.', RX, y, { size: 24, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    else if (info.max) text(ctx, info.msg, RX, y, { size: 22, font: 'body', weight: 800, color: '#a0102c', sw: 0, align: 'left', maxWidth: RW - 430 });
    else {
      const n = enhanceLevel(it);
      text(ctx, `+${n}  >  +${n + 1}`, RX, y, { size: 34, color: INK, sw: 0, align: 'left' });
      text(ctx, `Success ${pct(info.chance)}`, RX + 230, y, { size: 30, color: info.chance >= 1 ? '#2f6a2c' : info.chance >= 0.5 ? '#8a5a0a' : '#c2361c', sw: 0, align: 'left' });
      if (info.bond > 0 && info.chance < 1) { text(ctx, `(includes +${Math.round(info.bond * 100)}% Bond)`, RX + 230, y + 26, { size: 18, font: 'body', weight: 800, color: '#c2306a', sw: 0, align: 'left' }); y += 14; }
      y += 40;
      const warn = !info.risky ? 'Safe: +1 to +4 never fail.' : u.scroll ? (u.pay === 'stars' ? `${cost} Star Tokens used either way; failure keeps it.` : 'On failure the item is kept (the scroll is used up).') : 'On failure the item is DESTROYED!';
      text(ctx, warn, RX, y, { size: 22, font: 'body', weight: 800, maxWidth: RW - 430, color: !info.risky ? '#2f6a2c' : u.scroll ? '#6a2aa0' : '#c2361c', sw: 0, align: 'left' });
      y += 40;
      const next = Object.assign({}, it, { plus: n + 1 });
      const now = statLines(it), nx = statLines(next);
      for (const ln of nx.slice(0, 5)) {
        const cur = now.find((l) => l.key === ln.key);
        text(ctx, ln.label, RX, y, { size: 22, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
        text(ctx, cur ? cur.text : '0', RX + 120, y, { size: 22, color: INK, sw: 0, align: 'left' });
        text(ctx, '>  ' + ln.text, RX + 230, y, { size: 22, color: '#2f6a2c', sw: 0, align: 'left' });
        y += 30;
      }
    }
    if (it) itemCard(ctx, it, RX + RW - 400, y0 - 20, 400, { wornBy: equippedMap(p).get(it.uid) || null });
    const lab = u.confirm > 0 ? 'CONFIRM?' : 'UPGRADE';
    this.button(ctx, els, 'u:go', lab, RX, BTN_Y, 320, 72, () => this.doUpgrade(), { disabled: !info.ok, color: u.confirm > 0 ? '#c2461c' : '#2e9447' });
  }

  drawOptions(ctx, els) {
    const p = this.p, o = this.opt;
    let it = itemByUid(p, o.uid);
    if (!it) { o.uid = null; it = null; }
    const y0 = Y0;
    text(ctx, 'Random options (3 slots)', RX, TITLE_Y, { size: 30, color: INK, sw: 0, align: 'left' });
    this.slot(ctx, els, 'o:item', RX, y0, 'Equipment', it, { empty: 'Pick gear', act: () => { o.uid = null; o.lock = -1; } });
    const sun = countOf(p, SUN_ORE), locks = countOf(p, LOCK_SCROLL);
    this.slot(ctx, els, 'o:ore', RX + 160, y0, 'Sun Ore', { id: SUN_ORE, n: 1 }, { faded: sun < 1, note: `x1  (have ${sun})`, noteColor: sun < 1 ? '#c2361c' : INK, act: () => this.note('1 Sun Ore per roll. Trade materials for it in Exchange.', '#ffe08a') });
    const st = starsOf(p), canLock = o.pay === 'stars' ? st >= STAR_COST : locks > 0;
    if (o.lock >= 0 && !canLock) o.lock = -1;
    this.payToggle(ctx, els, 'o', RX + 320, y0, o, locks, 'Lock');
    this.protSlot(ctx, els, 'o:lock', RX + 320, y0, o.pay, o.lock >= 0, LOCK_SCROLL, locks, st,
      () => { if (o.lock >= 0) { o.lock = -1; return; } this.note(canLock ? 'Click the padlock of the slot you want to keep.' : o.pay === 'stars' ? `Needs ${STAR_COST} Star Tokens.` : 'No Option Lock Scroll. Bosses drop them (12%) - or pay 10 Star Tokens.', canLock ? '#ffe08a' : '#ff8a6a'); },
      o.lock >= 0 ? `locks slot ${o.lock + 1}` : null);
    // option rows with padlock toggles
    const cur = it ? itemOptions(it) : [];
    const NAMES = OPTION_SLOT_NAMES.map(([en, th]) => `${en}  ·  ${th}`);   // MTW pools (data/items.js OPTION_POOLS), English + Thai
    let y = y0 + 190;
    for (let i = 0; i < OPTION_SLOTS; i++) {
      const has = !!cur[i], locked = o.lock === i;
      ctx.fillStyle = locked ? 'rgba(182,92,255,0.22)' : 'rgba(40,24,12,0.14)'; roundRect(ctx, RX, y - 34, RW - 430, 74, 14); ctx.fill();
      const nmW = RW - 430 - 76 - 30, nmS = Math.max(13, Math.min(17, 17 * nmW / Math.max(1, measure(ctx, NAMES[i], 17, 'body', 800))));   // fits up to the padlock: shrink, never squeeze
      text(ctx, NAMES[i], RX + 16, y - 16, { size: nmS, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: nmW });
      const otx = has ? optionText(cur[i]) : '—  empty';
      text(ctx, otx, RX + 16, y + 16, { size: 28, color: has ? '#6a2aa0' : INK_SOFT, sw: 0, align: 'left' });
      const thn = has ? OPTION_NAMES_TH[cur[i].k] : null, thRoom = nmW - measure(ctx, otx, 28, 'display') - 16;
      if (thn && thRoom >= measure(ctx, thn, 20, 'body', 800) * 0.8) text(ctx, thn, RX + 16 + measure(ctx, otx, 28, 'display') + 16, y + 18, { size: 20, font: 'body', weight: 800, color: '#8a5ab0', sw: 0, align: 'left', maxWidth: thRoom });   // Thai name (when it fits)
      const r = { x: RX + RW - 430 - 76, y: y - 26, w: 60, h: 58 }, foc = this.focus === 'o:lk' + i;
      ctx.fillStyle = locked ? '#b65cff' : has && canLock ? '#efe2c4' : 'rgba(120,100,80,0.3)'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
      ctx.lineWidth = foc ? 4 : 2.5; ctx.strokeStyle = foc ? '#ffd23f' : '#2a1406'; ctx.stroke();
      padlock(ctx, r.x + r.w / 2, r.y + r.h / 2 + 2, locked);
      els.push(Object.assign({ id: 'o:lk' + i, act: () => {
        if (!has) { this.note('Roll options first: an empty slot cannot be locked.', '#ff8a6a'); return; }
        if (!locked && !canLock) { this.note(o.pay === 'stars' ? `Needs ${STAR_COST} Star Tokens.` : 'No Option Lock Scroll. Bosses drop them (12%) - or pay 10 Star Tokens.', '#ff8a6a'); return; }
        o.lock = locked ? -1 : i; this.game.audio.sfx('ui_card', { vol: 0.6 });
      } }, r));
      y += 88;
    }
    if (it) itemCard(ctx, it, RX + RW - 400, y0 - 20, 400, { wornBy: equippedMap(p).get(it.uid) || null });
    const ok = !!it && sun > 0;
    this.button(ctx, els, 'o:go', o.confirm > 0 ? 'CONFIRM?' : o.lock >= 0 ? 'REROLL (lock)' : 'REROLL', RX, BTN_Y, 320, 72, () => this.doReroll(), { disabled: !ok, color: '#7a3ad0' });
    text(ctx, 'Every roll rerolls all 3 slots.', RX + RW, TITLE_Y, { size: 21, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
  }

  drawFusion(ctx, els) {
    const p = this.p, f = this.fus;
    f.uids = f.uids.filter((u) => itemByUid(p, u));
    const items = f.uids.map((u) => itemByUid(p, u));
    const y0 = Y0;
    text(ctx, 'Fuse 3 pieces into 1 new piece', RX, TITLE_Y, { size: 30, color: INK, sw: 0, align: 'left' });
    for (let i = 0; i < 3; i++) {
      this.slot(ctx, els, 'f:s' + i, RX + i * 160, y0, `Piece ${i + 1}`, items[i] || null, { empty: 'Pick gear', act: () => { if (items[i]) { f.uids.splice(i, 1); f.confirm = 0; } } });
    }
    let y = y0 + 200;
    if (items.length === 3) {
      const od = fusionOdds(items), base = RARITIES[od.base], upR = RARITIES[od.up];
      text(ctx, `${pct(1 - od.chanceUp)}  a random ${base.name} piece`, RX, y, { size: 28, color: base.tier ? base.dark : INK, sw: 0, align: 'left' });
      if (od.chanceUp > 0) text(ctx, `${pct(od.chanceUp)}  a random ${upR.name} piece!`, RX, y + 40, { size: 28, color: upR.dark || INK, sw: 0, align: 'left' });
      const mixed = new Set(items.map((x) => x.rarity)).size > 1;
      if (mixed) text(ctx, 'Mixed rarities: the lowest one counts.', RX, y + 84, { size: 21, font: 'body', weight: 800, color: '#8a5a0a', sw: 0, align: 'left' });
      text(ctx, 'The 3 pieces are used up: their +levels and options are lost.', RX, y + 116, { size: 21, font: 'body', weight: 800, color: '#c2361c', sw: 0, align: 'left' });
      text(ctx, 'The new piece starts at +0 with no options.', RX, y + 146, { size: 21, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    } else {
      text(ctx, `Pick ${3 - items.length} more unequipped piece${3 - items.length > 1 ? 's' : ''} on the left.`, RX, y, { size: 24, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
      text(ctx, `Same rarity in, ${pct(1 - FUSION_UP)} same rarity / ${pct(FUSION_UP)} next rarity out.`, RX, y + 40, { size: 21, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    }
    const made = this.fusedItem;
    if (made && !items.length) {
      text(ctx, 'New!', RX + RW - 380, y0 - 30, { size: 26, color: '#a0102c', sw: 0, align: 'left' });
      itemCard(ctx, made, RX + RW - 400, y0, 400, {});
    }
    this.button(ctx, els, 'f:go', f.confirm > 0 ? 'CONFIRM?' : 'FUSE', RX, BTN_Y, 320, 72, () => this.doFuse(), { disabled: items.length !== 3, color: '#c87a1a' });
  }

  drawExchange(ctx, els) {
    const p = this.p, e = this.ex;
    const y0 = Y0;
    text(ctx, 'Trade materials for forge ores', RX, TITLE_Y, { size: 30, color: INK, sw: 0, align: 'left' });
    const have = e.id ? countOf(p, e.id) : 0;
    this.slot(ctx, els, 'x:mat', RX, y0, 'Material', e.id ? { id: e.id, n: have } : null, { empty: 'Pick one', note: e.id ? `have ${have}` : '' });
    text(ctx, e.id ? `${MATERIALS[e.id].name}  ·  ${RARITIES[exchangeGroup(e.id)].name}` : 'Pick a material on the left.', RX + 150, y0 + 40, { size: 26, color: INK, sw: 0, align: 'left', maxWidth: RW - 160 });
    // outputs
    let x = RX;
    const oy = y0 + 200;
    text(ctx, 'Trade for', RX, oy - 24, { size: 21, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    for (const out of EXCHANGE_OUT) {
      const r = { x, y: oy, w: 250, h: 120 }, on = e.out === out, foc = this.focus === 'x:o:' + out;
      ctx.fillStyle = on ? 'rgba(255,210,63,0.35)' : 'rgba(40,24,12,0.14)'; roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
      ctx.lineWidth = foc ? 5 : on ? 3 : 2; ctx.strokeStyle = foc ? '#ffd23f' : on ? '#7a4a24' : 'rgba(90,58,32,0.5)'; ctx.stroke();
      itemTile(ctx, { id: out, n: 1 }, r.x + 12, r.y + 18, 84, { count: false });
      text(ctx, MATERIALS[out].name, r.x + 108, r.y + 38, { size: 22, color: INK, sw: 0, align: 'left', maxWidth: 136 });
      const rate = e.id ? exchangeRate(e.id, out) : null;
      text(ctx, rate ? `${rate.cost} > ${rate.give}` : '—', r.x + 108, r.y + 80, { size: 26, color: '#2f6a2c', sw: 0, align: 'left' });
      els.push(Object.assign({ id: 'x:o:' + out, act: () => { e.out = out; e.qty = 1; this.game.audio.sfx('ui_card', { vol: 0.6 }); } }, r));
      x += 270;
    }
    // quantity
    const max = e.id ? exchangeMax(p, e.id, e.out) : 0;
    e.qty = clamp(e.qty, 1, Math.max(1, max));
    const qy = oy + 160, rate = e.id ? exchangeRate(e.id, e.out) : null;
    text(ctx, 'Times', RX, qy, { size: 24, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    this.button(ctx, els, 'x:minus', '-', RX + 90, qy - 30, 60, 60, () => { e.qty = Math.max(1, e.qty - 1); this.game.audio.sfx('ui_move'); }, { color: '#7a4a24' });
    text(ctx, String(e.qty), RX + 200, qy, { size: 34, color: INK, sw: 0 });
    this.button(ctx, els, 'x:plus', '+', RX + 250, qy - 30, 60, 60, () => { e.qty = Math.min(Math.max(1, max), e.qty + 1); this.game.audio.sfx('ui_move'); }, { color: '#7a4a24' });
    this.button(ctx, els, 'x:max', 'Max', RX + 330, qy - 30, 110, 60, () => { e.qty = Math.max(1, max); this.game.audio.sfx('ui_move'); }, { color: '#7a4a24', size: 26 });
    if (rate) text(ctx, `Pay ${rate.cost * e.qty} ${MATERIALS[e.id].name}  >  get ${rate.give * e.qty} ${MATERIALS[e.out].name}`, RX + 470, qy, { size: 22, font: 'body', weight: 800, color: max ? INK : '#c2361c', sw: 0, align: 'left', maxWidth: RW - 480 });
    // rate table
    const ty = qy + 46;
    text(ctx, 'Common: 10 = 1 Sun Ore, 20 = 1 Emberstone / Elustone', RX, ty, { size: 19, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    text(ctx, 'Rare: 1 = 1 Sun Ore, 2 = 1 Emberstone / Elustone', RX, ty + 24, { size: 19, font: 'body', weight: 800, color: '#163e7a', sw: 0, align: 'left' });
    text(ctx, 'Epic: 1 = 2 Sun Ore, 1 = 1 Emberstone / Elustone', RX, ty + 48, { size: 19, font: 'body', weight: 800, color: '#46187a', sw: 0, align: 'left' });
    this.button(ctx, els, 'x:go', 'EXCHANGE', RX, BTN_Y, 320, 72, () => this.doExchange(), { disabled: !max, color: '#c89a1a' });
  }
}

/** Tiny padlock glyph (open / closed). */
function padlock(ctx, x, y, closed, sc = 1) {
  ctx.save();
  if (sc !== 1) { ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y); }
  ctx.lineWidth = 4; ctx.strokeStyle = '#2a1406';
  ctx.beginPath();
  if (closed) ctx.arc(x, y - 8, 10, Math.PI, 0); else ctx.arc(x + 8, y - 12, 10, Math.PI * 1.05, Math.PI * 0.05);
  ctx.stroke();
  ctx.fillStyle = closed ? '#ffd23f' : '#c8b48a'; roundRect(ctx, x - 14, y - 6, 28, 22, 5); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}

/** Heart shape (Bond meter / popups). */
function heart(ctx, x, y, r, fill, ink, frac = 1) {
  ctx.save();
  const path = () => { ctx.beginPath(); ctx.moveTo(x, y + r * 0.9); ctx.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.75, y - r * 1.15, x, y - r * 0.45); ctx.bezierCurveTo(x + r * 0.75, y - r * 1.15, x + r * 1.4, y - r * 0.1, x, y + r * 0.9); ctx.closePath(); };
  path(); ctx.fillStyle = 'rgba(255,240,246,0.35)'; ctx.fill();
  if (frac > 0) { ctx.save(); path(); ctx.clip(); ctx.fillStyle = fill; ctx.fillRect(x - r * 1.5, y + r * 0.9 - r * 2 * frac, r * 3, r * 2 * frac + 2); ctx.restore(); }
  path(); ctx.lineWidth = Math.max(2, r * 0.12); ctx.strokeStyle = ink; ctx.stroke();
  ctx.restore();
}
