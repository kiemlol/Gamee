// TOWN BONDS screen (camp UI v2.1, user 2026-10-19; scene 'townbonds', camp bottom bar "Town Bonds", key P).
// Everyone who lives in our town: the service NPCs (Neko - shop, Margaret - Explore scout, Bruno - Blacksmith) and the
// townsfolk recruited in Explore who moved into the camp (game/explore_bonds.js campNpcs). Logic: game/town_hall.js.
//   Header: residents / perks active / away (next one back in ...) / gifts waiting + TOWN LEVEL (score = townsfolk hearts
//           + Neko / Margaret levels x2 + Bruno's Bond level) with milestone rewards (Claim).
//   Filter tabs: All / In camp / Away / Gifts ready (Q / E, LB / RB, click).
//   Cards: portrait, name, title, hearts / level, the perk they give, live trip status (In camp - leaves in 12m / Away -
//          back in 1h 23m / Back with gifts!).
//   Detail panel (selected card): bond bar, perk (active even while away), trip: where they gather + what they look for
//          (liked items with your counts), haul when back; actions: Collect (gift popup), Call back early (Gold Tokens),
//          Send on a trip now, Give a gift (G: the liked material you have most, existing Explore gift rules), Friendship
//          (Neko / Margaret -> 'townbond' overlay), Visit the Forge (Bruno -> forge 'bond' tab).
//   Request board: 3 requests a day ("Kobi wants 5 Bone") -> Deliver (1 / 2 / 3, pad Y) for Gold Tokens + bond.
// Keys: arrows / WASD move, Enter / Space / pad A = main action, G / pad X = gift, Esc / pad B = back to the camp.
// Debug: ?scene=townbonds&townbondsdemo=1 (townsfolk in every state).
// Camp Heroes page (user 2026-10-19; scenes/camp_heroes_page.js, game/camp_heroes.js): page tabs "Townsfolk" | "Camp
// Heroes" in the header (Tab, pad LT / RT, click) - pick which owned heroes come down to the camp. ?bondspage=camp opens it.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, glow, roundRect, measure, drawCover, rgba } from '../core/render.js';
import { clamp, easeOutBack } from '../core/math.js';
import { icon, hintRow, anyTok, chunky, drawKeys } from './screens_ui.js';
import { itemTile, speechBubble, goldCoin, wrapLines } from './hub_ui.js';
import { bumpers, padFace, wheel, backButton } from './hub_items.js';
import { bondPortrait } from './expedition_bonds.js';
import { npcHead } from './town_bond.js';
import { themeOf, themeBg, validTheme } from '../data/hub_themes.js';
import { itemName } from '../data/items.js';
import { NPC_ROSTER } from '../data/explore_npcs.js';
import { activeProfile } from '../game/profile.js';
import { giftInfo, giveGift } from '../game/explore_bonds.js';
import { collectFetch, FETCH_GIVE_LINES, FETCH_LEAVE_LINES, pick } from '../game/npc_fetch.js';
import {
  residents, townSummary, claimTownLevel, callBack, callBackCost, sendNow, townRequests, deliverRequest, townDemo,
  TOWN_CALL_LINES, TOWN_REQUEST_LINES, TOWN_LEVELS,
} from '../game/town_hall.js';
import { pillButton, inRect, rewardRow } from './camp_overlay_ui.js';
import { CampHeroesPage } from './camp_heroes_page.js';
import { hubIcon } from '../data/hub_icons.js';

export const PAGES = [{ id: 'bonds', label: 'Townsfolk' }, { id: 'camp', label: 'Camp Heroes' }];

export const FILTERS = [
  { id: 'all', label: 'All' }, { id: 'camp', label: 'In camp' }, { id: 'away', label: 'Away' }, { id: 'back', label: 'Gifts ready' },
];
export const GRID = { x: 40, y: 254, cols: 3, cw: 404, ch: 172, gap: 19, rows: 4 };
export const PANEL = { x: 1316, y: 186, w: 564, h: 832 };
const TAU = Math.PI * 2;

export function fmtLeft(ms) {
  const m = Math.max(0, Math.ceil(ms / 60000));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h ${String(m % 60).padStart(2, '0')}m`;
}
/** Status chip text + colour for a resident. */
export function statusOf(r) {
  if (r.kind === 'service') return { label: 'Always in camp', col: '#4a8a3a' };
  if (r.status === 'back') return { label: 'Back with gifts!', col: '#d08a10', hot: true };
  if (r.status === 'away') return { label: `Away · back in ${fmtLeft(r.remainMs)}`, col: '#3a6ab0' };
  return { label: `In camp · leaves in ${fmtLeft(r.remainMs)}`, col: '#4a8a3a' };
}
const inFilter = (r, f) => f === 'all' || (f === 'camp' ? r.kind === 'service' || r.status === 'home' : r.status === f);

export default class TownBondsScene {
  constructor(game) { this.game = game; this.t = 0; this.filter = 'all'; this.sel = 0; this.scroll = 0; this.rects = {}; this.pad = {}; this.flash = null; this.bubble = null; this.page = 'bonds'; this.trig = {}; }
  enter(params = {}) {
    this.params = params; this.t = 0; this.flash = null; this.bubble = null; this.scroll = 0; this.sel = 0; this.filter = params.filter || 'all';
    this.p = params.profile || activeProfile(this.game);
    if (!this.p) return;
    const gp = this.game.params || {};
    if (gp.townbondsdemo) townDemo(this.game, this.p);
    this.theme = themeOf(validTheme(this.p.hubTheme));
    if (!this.wheel) this.wheel = wheel();
    this.page = params.page || gp.bondspage || 'bonds';
    if (!PAGES.some((x) => x.id === this.page)) this.page = 'bonds';
    this.camp = new CampHeroesPage(this);
    this.refresh();
    const first = this.list.findIndex((r) => r.status === 'back');
    if (params.npc) { const i = this.list.findIndex((r) => r.id === params.npc); if (i >= 0) this.sel = i; } else if (first >= 0) this.sel = first;
    if (this.game.audio) { this.game.audio.sfx('ui_card'); this.game.audio.music && this.game.audio.music('calm'); }
  }
  exit() { if (this.wheel) { this.wheel.destroy(); this.wheel = null; } }
  now() { return this.params.now || Date.now(); }
  refresh() {
    const keep = this.list && this.list[this.sel] && this.list[this.sel].id;
    this.all = residents(this.p, this.now());
    this.list = this.all.filter((r) => inFilter(r, this.filter));
    this.sum = townSummary(this.p, this.now());
    this.reqs = townRequests(this.p, this.now());
    if (keep) { const i = this.list.findIndex((r) => r.id === keep); if (i >= 0) this.sel = i; }
    this.sel = clamp(this.sel, 0, Math.max(0, this.list.length - 1));
  }
  cur() { return this.list[this.sel] || null; }
  say(id, line) { this.bubble = { id, text: line, t: 0 }; }
  note(msg, warn) { this.flash = { msg, t: 0, warn: !!warn }; if (this.game.audio) this.game.audio.sfx(warn ? 'ui_back' : 'pickup', { vol: warn ? 0.6 : 0.7 }); }
  setFilter(f) { if (this.filter === f) return; this.filter = f; this.sel = 0; this.scroll = 0; this.refresh(); if (this.game.audio) this.game.audio.sfx('ui_card', { vol: 0.5 }); }

  // ------------------------------------------------------------------ actions
  primary() {
    const r = this.cur(), g = this.game, p = this.p;
    if (!r) return;
    if (r.id === 'neko' || r.id === 'margaret' || r.id === 'misa' || r.id === 'pip' || r.id === 'chief') { g.audio.sfx('ui_confirm'); g.pushOverlay('townbond', { npc: r.id, onClose: () => this.refresh() }); return; }
    if (r.id === 'bruno') { g.audio.sfx('ui_confirm'); g.pushOverlay('forge', { tab: 'bond', onClose: () => this.refresh() }); return; }
    if (r.status === 'back') {
      const res = collectFetch(g, p, r.id, this.now());
      if (!res.ok) { this.note(res.msg || 'Your bag is full!', true); return; }
      g.pushOverlay('npcgift', { id: r.id, got: res.got, kept: res.kept || [], line: pick(FETCH_GIVE_LINES), flavor: res.flavor, onClose: () => this.refresh() });
      this.refresh();
      return;
    }
    if (r.status === 'away') {
      const res = callBack(g, p, r.id, this.now());
      if (!res.ok) { this.note(res.msg, true); return; }
      this.say(r.id, pick(TOWN_CALL_LINES)); this.note(`${res.msg}  (-${res.cost} Gold Tokens)`); this.refresh();
      return;
    }
    const res = sendNow(g, p, r.id, this.now());
    if (!res.ok) { this.note(res.msg, true); return; }
    this.say(r.id, pick(FETCH_LEAVE_LINES)); this.note(res.msg); this.refresh();
  }
  gift() {
    const r = this.cur();
    if (!r || r.kind !== 'townsfolk') { if (r && r.kind === 'service') this.primary(); return; }
    const res = giveGift(this.game, this.p, r.id, null, this.now());
    if (!res.ok) { this.note(res.msg, true); return; }
    this.note(`Gave ${res.n} ${itemName(res.item)} to ${r.name}  ·  bond +${Math.round(res.gained * 10) / 10}`);
    this.say(r.id, pick(TOWN_REQUEST_LINES));
    this.refresh();
  }
  deliver(i) {
    const rq = this.reqs[i];
    if (!rq) return;
    const res = deliverRequest(this.game, this.p, i, this.now());
    if (!res.ok) { this.note(res.msg, true); return; }
    this.note(res.msg);
    const k = this.list.findIndex((r) => r.id === rq.npc);
    if (k >= 0) this.sel = k;
    this.say(rq.npc, pick(TOWN_REQUEST_LINES));
    this.refresh();
  }
  claimLevel() {
    const res = claimTownLevel(this.game, this.p, this.now());
    this.note(res.msg, !res.ok);
    if (res.ok && this.game.audio) this.game.audio.sfx('blessing', { vol: 0.5 });
    this.refresh();
  }
  setPage(id) {
    if (this.page === id || !PAGES.some((x) => x.id === id)) return;
    this.page = id; this.flash = null; this.bubble = null;
    if (id === 'camp') this.camp.refresh(); else this.refresh();
    if (this.game.audio) this.game.audio.sfx('ui_card');
  }
  /** Pad LT / RT edge (page switch): -1 / 1 / 0. */
  triggers() {
    let d = 0;
    for (let i = 0; i < 4; i++) {
      const gp = input.pads && input.pads[i];
      if (!gp) continue;
      const btn = (k) => { const b = gp.buttons && gp.buttons[k]; return !!(b && (b.pressed || b.value > 0.5)); };
      const prev = this.trig[i] || {}, cur = { lt: btn(6), rt: btn(7) };
      if (cur.lt && !prev.lt) d = -1;
      if (cur.rt && !prev.rt) d = 1;
      this.trig[i] = cur;
    }
    return d;
  }
  back() { if (this.leaving) return; this.leaving = true; this.game.audio.sfx('ui_back'); this.game.goto(this.params.back || 'hub', { from: 'townbonds' }); }

  // ------------------------------------------------------------------ update
  update(dt) {
    this.t += dt;
    if (!this.p) { if (this.t > 0.2) this.back(); return; }
    if (this.flash) { this.flash.t += dt; if (this.flash.t > 2.6) this.flash = null; }
    if (this.bubble) { this.bubble.t += dt; if (this.bubble.t > 3.2) this.bubble = null; }
    this._rt = (this._rt || 0) + dt;
    if (this._rt > 1) { this._rt = 0; this.refresh(); }   // live countdowns / trips coming home
    if (this.t < 0.2 || this.leaving) return;
    const m = input.menuAny(), mouse = input.mouse || {}, n = this.list.length, C = GRID.cols;
    const bd = bumpers(this.pad), td = this.triggers();
    if (td || input.pressedKey('Tab')) { const k = PAGES.findIndex((x) => x.id === this.page); this.setPage(PAGES[(k + (td || 1) + PAGES.length) % PAGES.length].id); return; }
    if (m.click) {   // header: page tabs, back, town level claim (both pages)
      const pr = input.mouse.pressY != null ? { x: input.mouse.pressX, y: input.mouse.pressY } : mouse;   // press point
      const R = this.rects, pg = (R.pages || []).find((x) => inRect(x.r, pr.x, pr.y));
      if (pg) { this.setPage(pg.id); return; }
      if (inRect(R.back, pr.x, pr.y)) { this.back(); return; }
      if (inRect(R.claim, pr.x, pr.y)) { this.claimLevel(); return; }
    }
    if (m.back) { this.back(); return; }
    if (this.page === 'camp') { this.bumperDir = bd; this.camp.update(dt, m, mouse); return; }
    if (bd) { const k = FILTERS.findIndex((f) => f.id === this.filter); this.setFilter(FILTERS[(k + bd + FILTERS.length) % FILTERS.length].id); return; }
    const mv = (d) => { if (!n) return; const s = clamp(this.sel + d, 0, n - 1); if (s !== this.sel) { this.sel = s; this.game.audio.sfx('ui_move', { vol: 0.5 }); } };
    if (m.left) mv(-1); if (m.right) mv(1); if (m.up) mv(-C); if (m.down) mv(C);
    const row = Math.floor(this.sel / C);
    if (row < this.scroll) this.scroll = row;
    if (row >= this.scroll + GRID.rows) this.scroll = row - GRID.rows + 1;
    const wh = this.wheel ? this.wheel.take() : 0;
    if (wh) this.scroll = clamp(this.scroll + Math.sign(wh), 0, Math.max(0, Math.ceil(n / C) - GRID.rows));
    if (input.pressedKey('KeyG') || padFace(this.pad, 'x')) { this.gift(); return; }
    for (let i = 0; i < 3; i++) if (input.pressedKey('Digit' + (i + 1))) { this.deliver(i); return; }
    if (padFace(this.pad, 'y')) { const i = this.reqs.findIndex((q) => !q.done && q.have >= q.n); if (i >= 0) this.deliver(i); else this.note('No request can be delivered yet.', true); return; }
    if (m.click) {
      const R = this.rects;
      const f = (R.tabs || []).find((x) => inRect(x.r, mouse.x, mouse.y));
      if (f) { this.setFilter(f.id); return; }
      if (inRect(R.primary, mouse.x, mouse.y)) { this.primary(); return; }
      if (inRect(R.gift, mouse.x, mouse.y)) { this.gift(); return; }
      const q = (R.reqs || []).findIndex((x) => inRect(x, mouse.x, mouse.y));
      if (q >= 0) { this.deliver(q); return; }
      const c = (R.cards || []).find((x) => inRect(x.r, mouse.x, mouse.y));
      if (c) { if (this.sel === c.i && this.t - (this._lastClick || -9) < 0.4) this.primary(); this.sel = c.i; this._lastClick = this.t; this.game.audio.sfx('ui_move', { vol: 0.5 }); return; }
    } else if (m.confirm) this.primary();
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t, mouse = input.mouse || {};
    ctx.fillStyle = '#120a08'; ctx.fillRect(0, 0, W, H);
    if (this.theme) drawCover(ctx, themeBg(this.theme, (id) => assets.has(id)), 0, 0, W, H, { zoom: 1.04 });
    ctx.fillStyle = 'rgba(14,8,6,0.72)'; ctx.fillRect(0, 0, W, H);
    if (!this.p) return;
    const R = this.rects = { cards: [], tabs: [], reqs: [], pages: [] };
    this.header(ctx, t, mouse, R);
    this.pageTabs(ctx, mouse, R);
    if (this.page === 'camp') this.camp.render(ctx, t, mouse, R);
    else {
      this.tabs(ctx, mouse, R);
      this.grid(ctx, t, mouse, R);
      this.panel(ctx, t, mouse, R);
    }
    if (this.flash) {
      const f = this.flash, a = Math.min(1, (2.6 - f.t) / 0.4), k = easeOutBack(clamp(f.t / 0.22, 0, 1));
      ctx.save(); ctx.globalAlpha = a; ctx.translate(GRID.x + 625, 1010); ctx.scale(k, k);
      const w = Math.min(1180, measure(ctx, f.msg, 26, 'body', 900) + 60);
      ctx.fillStyle = f.warn ? 'rgba(90,20,10,0.92)' : 'rgba(30,50,16,0.92)'; roundRect(ctx, -w / 2, -24, w, 48, 24); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = f.warn ? '#ff9a7a' : '#b8f07a'; ctx.stroke();
      text(ctx, f.msg, 0, 1, { size: 26, font: 'body', weight: 900, color: '#fff8e0', sw: 0, maxWidth: w - 30 });
      ctx.restore();
    }
    const pad = input.lastKind === 'pad';
    if (this.page === 'camp') hintRow(ctx, [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], 'In / out'], [[pad ? 'pad:X' : 'R'], 'Random'], [[pad ? 'pad:Y' : 'C'], 'Clear'], [['Q', '/', 'E'], 'Class'], [[pad ? 'LT / RT' : 'Tab'], 'Page'], [[anyTok('back')], 'Camp']], { y: H - 22, size: 20 });
    else hintRow(ctx, [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], 'Action'], [[input.lastKind === 'pad' ? 'pad:X' : 'G'], 'Gift'], [[input.lastKind === 'pad' ? 'pad:Y' : '1-3'], 'Deliver'], [['Q', '/', 'E'], 'Filter'], [[pad ? 'LT / RT' : 'Tab'], 'Page'], [[anyTok('back')], 'Camp']], { y: H - 22, size: 20 });
  }
  header(ctx, t, mouse, R) {
    const s = this.sum;
    glow(ctx, 70, 70, 110, '#ff9ac0', 0.25);
    icon(ctx, 'icons/hub/bonds_v1', 74, 74, 104, 'heart', '#ff9ac0');
    chunky(ctx, 'Town Bonds', 140, 62, 58, { align: 'left', gradient: ['#fffbe0', '#ffb0c8'] });
    if (this.page === 'camp') this.camp.header(ctx);
    const chips = this.page === 'camp' ? [] : [
      [`${s.residents} residents`, '#e6cf96'], [`${s.perks} perks active`, '#b8f07a'],
      [s.away ? `${s.away} away · next back in ${fmtLeft(s.nextBackMs)}` : 'Nobody away', '#9fc8ff'],
      [s.back ? `${s.back} back with gifts!` : 'No gifts waiting', s.back ? '#ffd23f' : '#cfc2a8'],
    ];
    let x = 140;
    for (const [lbl, col] of chips) {
      const w = measure(ctx, lbl, 21, 'body', 800) + 30;
      ctx.fillStyle = 'rgba(16,8,6,0.75)'; roundRect(ctx, x, 104, w, 38, 19); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = rgba(col, 0.7); ctx.stroke();
      text(ctx, lbl, x + w / 2, 124, { size: 21, font: 'body', weight: 800, color: col, sw: 0 });
      x += w + 10;
    }
    // town level
    const bx = 1150, by = 24, bw = 620, bh = 124;
    ctx.fillStyle = 'rgba(30,16,10,0.88)'; roundRect(ctx, bx, by, bw, bh, 20); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#e0a020'; ctx.stroke();
    text(ctx, `Town Lv ${s.level}`, bx + 22, by + 34, { size: 32, color: '#ffe27a', stroke: '#2a1406', sw: 4, align: 'left' });
    const gx = bx + 22, gw = 360, gy = by + 62;
    text(ctx, s.next != null ? `Bond score ${s.score} / ${s.next}` : `Bond score ${s.score} (max)`, gx + gw, by + 34, { size: 21, font: 'body', weight: 800, color: '#f6ead0', sw: 0, align: 'right' });
    ctx.fillStyle = '#2a1806'; roundRect(ctx, gx, gy, gw, 18, 9); ctx.fill();
    if (s.frac > 0) { ctx.fillStyle = '#ff8ab0'; roundRect(ctx, gx, gy, Math.max(18, gw * s.frac), 18, 9); ctx.fill(); }
    text(ctx, 'Hearts of townsfolk + Neko / Margaret levels x2 + Bruno', gx, by + 104, { size: 16, font: 'body', weight: 700, color: '#cfc2a8', sw: 0, align: 'left' });
    const cb = { x: bx + bw - 210, y: by + 22, w: 190, h: 56 };
    if (s.claimable) {
      glow(ctx, cb.x + cb.w / 2, cb.y + cb.h / 2, 150, '#ffd23f', 0.3 + Math.sin(t * 5) * 0.1);
      R.claim = pillButton(ctx, 'Claim reward', cb.x, cb.y, cb.w, cb.h, { color: '#c2361c', hot: inRect(cb, mouse.x, mouse.y) });
    } else {
      R.claim = null;
      const nr = s.nextReward;
      if (nr) { text(ctx, 'Next:', cb.x - 8, cb.y + 28, { size: 18, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, align: 'right' }); rewardRow(ctx, nr, cb.x + 4, cb.y + 2, 50, { t, gap: 4 }); }
    }
    R.back = backButton(ctx, 1850, 76, 40, inRect({ x: 1810, y: 36, w: 80, h: 80 }, mouse.x, mouse.y));
    drawKeys(ctx, ['Esc'], 1806, 30, 16);
  }
  /** Page tabs (folder tabs right of the title): Townsfolk | Camp Heroes. */
  pageTabs(ctx, mouse, R) {
    let x = 488;
    PAGES.forEach((pg) => {
      const on = this.page === pg.id, lbl = pg.label;
      const w = measure(ctx, lbl, 30, 'display') + 96, r = { x, y: 30, w, h: 62 }, hot = inRect(r, mouse.x, mouse.y);
      ctx.save();
      if (on) glow(ctx, r.x + w / 2, r.y + 31, w * 0.6, '#ffd23f', 0.22);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, r.x + 2, r.y + 4, w, r.h, 18); ctx.fill();
      const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
      if (on) { g.addColorStop(0, '#fff2cc'); g.addColorStop(1, '#f0c860'); } else { g.addColorStop(0, hot ? '#6a4626' : '#4a301a'); g.addColorStop(1, hot ? '#4a2e16' : '#2e1c0e'); }
      ctx.fillStyle = g; roundRect(ctx, r.x, r.y, w, r.h, 18); ctx.fill();
      ctx.lineWidth = on ? 4 : 2.5; ctx.strokeStyle = on ? '#e0a020' : 'rgba(255,210,140,0.55)'; ctx.stroke();
      if (pg.id === 'camp') icon(ctx, hubIcon('adventurers'), x + 40, r.y + 31, 50, 'shield', '#ffd890', { alpha: on ? 1 : 0.8 });
      else icon(ctx, 'icons/hub/bonds_v1', x + 40, r.y + 31, 50, 'heart', '#ff9ac0', { alpha: on ? 1 : 0.8 });
      text(ctx, lbl, x + 72 + (w - 96) / 2, r.y + 33, { size: 30, color: on ? '#3a1a06' : '#f6ead0', stroke: on ? null : '#1a0d06', sw: on ? 0 : 4 });
      ctx.restore();
      R.pages.push({ id: pg.id, r });
      x += w + 12;
    });
    drawKeys(ctx, [input.lastKind === 'pad' ? 'LT/RT' : 'Tab'], 484, 22, 15);
  }
  tabs(ctx, mouse, R) {
    let x = GRID.x;
    for (const f of FILTERS) {
      const n = this.all.filter((r) => inFilter(r, f.id)).length, lbl = `${f.label} (${n})`, on = this.filter === f.id;
      const w = measure(ctx, lbl, 22, 'body', 900) + 40, r = { x, y: 192, w, h: 44 }, hot = inRect(r, mouse.x, mouse.y);
      ctx.fillStyle = on ? '#e0a020' : hot ? 'rgba(90,56,20,0.9)' : 'rgba(16,8,6,0.75)'; roundRect(ctx, r.x, r.y, r.w, r.h, 22); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = on ? '#fff3c4' : 'rgba(255,210,140,0.5)'; ctx.stroke();
      text(ctx, lbl, x + w / 2, 215, { size: 22, font: 'body', weight: 900, color: on ? '#2a1406' : '#f6ead0', sw: 0 });
      R.tabs.push({ id: f.id, r });
      x += w + 10;
    }
    drawKeys(ctx, ['Q'], GRID.x - 4, 186, 15); drawKeys(ctx, ['E'], x - 18, 186, 15);
  }
  grid(ctx, t, mouse, R) {
    const G = GRID, n = this.list.length;
    if (!n) {
      text(ctx, this.filter === 'all' ? 'Nobody lives here yet.' : 'Nobody here right now.', G.x + 625, G.y + 200, { size: 32, font: 'body', weight: 800, italic: true, color: '#cfc2a8', sw: 0 });
      text(ctx, 'Befriend townsfolk on Explore trips and invite them to the camp!', G.x + 625, G.y + 250, { size: 22, font: 'body', weight: 700, color: '#a89a80', sw: 0 });
      return;
    }
    const start = this.scroll * G.cols, end = Math.min(n, start + G.cols * G.rows);
    for (let i = start; i < end; i++) {
      const k = i - start, x = G.x + (k % G.cols) * (G.cw + G.gap), y = G.y + Math.floor(k / G.cols) * (G.ch + 18);
      const r = { x, y, w: G.cw, h: G.ch };
      this.card(ctx, this.list[i], r, i === this.sel, inRect(r, mouse.x, mouse.y), t);
      R.cards.push({ i, r });
    }
    const rowsAll = Math.ceil(n / G.cols);
    if (rowsAll > G.rows) {   // scroll bar
      const sh = G.rows * (G.ch + 18) - 18, th = sh * G.rows / rowsAll, ty = G.y + sh * this.scroll / rowsAll;
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; roundRect(ctx, G.x + 3 * (G.cw + G.gap) - 12, G.y, 6, sh, 3); ctx.fill();
      ctx.fillStyle = '#e0a020'; roundRect(ctx, G.x + 3 * (G.cw + G.gap) - 12, ty, 6, th, 3); ctx.fill();
    }
  }
  portrait(ctx, r, x, y, rad, t) {
    if (r.kind === 'townsfolk') bondPortrait(ctx, r.id, x, y, rad, { ring: r.color || '#e6cf96' });
    else npcHead(ctx, r.sprite, x, y, rad, t, r.color || '#e6cf96');
  }
  card(ctx, r, b, sel, hot, t) {
    const st = statusOf(r);
    ctx.save();
    if (sel) glow(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.6, '#ffd23f', 0.25);
    if (st.hot) glow(ctx, b.x + 70, b.y + 76, 110, '#ffd23f', 0.25 + Math.sin(t * 4) * 0.08);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, b.x + 3, b.y + 5, b.w, b.h, 18); ctx.fill();
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    g.addColorStop(0, sel ? '#fff2cc' : hot ? '#f8ecd0' : '#efe0c0'); g.addColorStop(1, sel ? '#f0d890' : '#d8c49c');
    ctx.fillStyle = g; roundRect(ctx, b.x, b.y, b.w, b.h, 18); ctx.fill();
    ctx.lineWidth = sel ? 5 : 2.5; ctx.strokeStyle = sel ? '#e0a020' : '#6a4a2a'; ctx.stroke();
    ctx.fillStyle = rgba(r.color || '#e6cf96', 0.85); roundRect(ctx, b.x, b.y, 10, b.h, 5); ctx.fill();
    const away = r.status === 'away';
    ctx.save(); if (away) ctx.globalAlpha *= 0.6;
    this.portrait(ctx, r, b.x + 72, b.y + 74, 52, t);
    ctx.restore();
    if (away) { ctx.fillStyle = '#3a6ab0'; roundRect(ctx, b.x + 36, b.y + 116, 72, 24, 12); ctx.fill(); text(ctx, 'AWAY', b.x + 72, b.y + 129, { size: 16, font: 'body', weight: 900, color: '#fff', sw: 0 }); }
    if (r.status === 'back') icon(ctx, 'icons/gift', b.x + 112, b.y + 34 + Math.sin(t * 5) * 3, 40, 'star', '#e0482a');
    const tx = b.x + 140, tw = b.w - 154;
    text(ctx, r.name, tx, b.y + 30, { size: 26, color: '#2a1406', sw: 0, align: 'left', maxWidth: tw });
    text(ctx, r.title, tx, b.y + 56, { size: 17, font: 'body', weight: 800, italic: true, color: '#7a5a3a', sw: 0, align: 'left', maxWidth: tw });
    if (r.kind === 'townsfolk') drawHearts(ctx, tx, b.y + 82, r.hearts, 5, 13);
    else levelDots(ctx, tx, b.y + 82, r.lv, r.lvMax);
    text(ctx, r.tier, tx + (r.kind === 'townsfolk' ? 150 : 22 * r.lvMax + 10), b.y + 83, { size: 16, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'left', maxWidth: tw - 150 });
    text(ctx, r.perk, tx, b.y + 110, { size: 16, font: 'body', weight: 800, color: '#2e6a1e', sw: 0, align: 'left', maxWidth: tw });
    const cw = Math.min(tw, measure(ctx, st.label, 17, 'body', 900) + 24);
    ctx.fillStyle = st.col; roundRect(ctx, tx, b.y + 128, cw, 30, 15); ctx.fill();
    text(ctx, st.label, tx + cw / 2, b.y + 144, { size: 17, font: 'body', weight: 900, color: '#fff8e0', sw: 0, maxWidth: cw - 14 });
    ctx.restore();
  }
  panel(ctx, t, mouse, R) {
    const P = PANEL, r = this.cur();
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, P.x + 4, P.y + 6, P.w, P.h, 22); ctx.fill();
    ctx.fillStyle = '#efe2c4'; roundRect(ctx, P.x, P.y, P.w, P.h, 22); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#8a5a2a'; ctx.stroke();
    R.primary = null; R.gift = null;
    if (r) {
      const px = P.x + 92, py = P.y + 96;
      glow(ctx, px, py, 120, r.color || '#ffd890', 0.35);
      this.portrait(ctx, r, px, py, 72, t);
      text(ctx, r.name, P.x + 186, P.y + 50, { size: 36, color: '#2a1406', sw: 0, align: 'left', maxWidth: P.w - 200 });
      text(ctx, r.title, P.x + 186, P.y + 84, { size: 19, font: 'body', weight: 800, italic: true, color: '#7a5a3a', sw: 0, align: 'left' });
      text(ctx, r.kind === 'townsfolk' ? `${r.tier}  ·  ${Math.round(r.frac * 100)}%` : `Lv ${r.lv} / ${r.lvMax}  ·  ${r.tier}`, P.x + 186, P.y + 114, { size: 19, font: 'body', weight: 800, color: '#4a2a10', sw: 0, align: 'left' });
      const bx = P.x + 186, bw = P.w - 210;
      ctx.fillStyle = 'rgba(60,36,16,0.25)'; roundRect(ctx, bx, P.y + 132, bw, 16, 8); ctx.fill();
      if (r.frac > 0) { ctx.fillStyle = '#ff8ab0'; roundRect(ctx, bx, P.y + 132, Math.max(16, bw * r.frac), 16, 8); ctx.fill(); }
      // perk
      let y = P.y + 172;
      ctx.fillStyle = 'rgba(46,106,30,0.12)'; roundRect(ctx, P.x + 20, y, P.w - 40, 94, 14); ctx.fill();
      text(ctx, r.kind === 'service' ? 'Perk' : 'Camp perk  (active even while away)', P.x + 36, y + 22, { size: 18, font: 'body', weight: 900, color: '#2e6a1e', sw: 0, align: 'left' });
      wrapLines(ctx, r.perk, 19, P.w - 76, 'body', 800).slice(0, r.perkNext ? 1 : 2).forEach((ln, i) => text(ctx, ln, P.x + 36, y + 48 + i * 24, { size: 19, font: 'body', weight: 800, color: '#1e3a12', sw: 0, align: 'left', maxWidth: P.w - 76 }));
      if (r.perkNext) text(ctx, `Next: ${r.perkNext}`, P.x + 36, y + 76, { size: 16, font: 'body', weight: 800, italic: true, color: '#6a7a4a', sw: 0, align: 'left', maxWidth: P.w - 76 });
      // trip / status
      y += 104;
      const st = statusOf(r);
      ctx.fillStyle = rgba(st.col, 0.14); roundRect(ctx, P.x + 20, y, P.w - 40, 132, 14); ctx.fill();
      text(ctx, st.label, P.x + 36, y + 24, { size: 22, font: 'body', weight: 900, color: st.col, sw: 0, align: 'left' });
      if (r.kind === 'townsfolk') {
        if (r.status === 'back') {
          text(ctx, `Brought from ${r.place}:`, P.x + 36, y + 54, { size: 18, font: 'body', weight: 800, color: '#4a2a10', sw: 0, align: 'left' });
          rewardRow(ctx, { items: r.loot.map(([id, n]) => ({ id, n })) }, P.x + 36, y + 66, 56, { t, gap: 8 });
        } else {
          text(ctx, r.status === 'away' ? `Gathering at ${r.place}, looking for:` : `Next trip: ${r.place}, to look for:`, P.x + 36, y + 54, { size: 18, font: 'body', weight: 800, color: '#4a2a10', sw: 0, align: 'left', maxWidth: P.w - 76 });
          r.seeking.slice(0, 4).forEach((id, i) => {
            itemTile(ctx, { id }, P.x + 36 + i * 120, y + 66, 56, { count: false, glowT: t });
            text(ctx, itemName(id), P.x + 98 + i * 120, y + 94, { size: 14, font: 'body', weight: 800, color: '#4a2a10', sw: 0, align: 'left', maxWidth: 52 });
          });
        }
      } else text(ctx, r.id === 'bruno' ? 'Give him gear he loves at the Forge (Bond tab).' : 'Talk once a day and donate materials to level up.', P.x + 36, y + 58, { size: 18, font: 'body', weight: 800, color: '#4a2a10', sw: 0, align: 'left', maxWidth: P.w - 76 });
      // actions
      y += 144;
      let label = 'Friendship', col = '#c2366a', dis = false;
      if (r.id === 'bruno') { label = 'Visit the Forge'; col = '#b0501c'; }
      else if (r.kind === 'townsfolk') {
        if (r.status === 'back') { label = 'Collect gifts'; col = '#d08a10'; }
        else if (r.status === 'away') { const c = callBackCost(r.remainMs); label = `Call back (${c})`; col = '#3a6ab0'; dis = (this.p.gold || 0) < c; }
        else { label = 'Send on a trip now'; col = '#2e9447'; }
      }
      const pb = { x: P.x + 20, y, w: 300, h: 60 };
      R.primary = pillButton(ctx, label, pb.x, pb.y, pb.w, pb.h, { color: col, hot: inRect(pb, mouse.x, mouse.y), disabled: dis, key: 'Enter' });
      if (r.kind === 'townsfolk' && r.status === 'away') goldCoin(ctx, pb.x + pb.w - 26, pb.y + pb.h / 2, 13);
      if (r.kind === 'townsfolk') {
        const gi = giftInfo(this.p, r.id, this.now());
        const gb = { x: P.x + 336, y, w: P.w - 356, h: 60 };
        R.gift = pillButton(ctx, 'Give gift', gb.x, gb.y, gb.w, gb.h, { color: '#c2366a', hot: inRect(gb, mouse.x, mouse.y), disabled: !gi.ok, key: 'G' });
        const why = gi.ok ? `${gi.cost} ${itemName(gi.item)} (you have ${gi.have})  ·  ${gi.left} left today` : r.frac >= 1 ? 'Best friends already!' : gi.left <= 0 ? 'Enough gifts for today' : gi.capped ? 'Help with a favour to grow closer' : `A gift needs ${gi.cost} of a liked item`;
        text(ctx, why, P.x + P.w / 2, y + 80, { size: 16, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, maxWidth: P.w - 40 });
      }
    }
    // request board
    const ry = P.y + P.h - 258;
    ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(P.x + 20, ry - 14, P.w - 40, 2);
    text(ctx, 'Requests today', P.x + 24, ry + 16, { size: 26, color: '#3a220e', sw: 0, align: 'left' });
    text(ctx, 'new ones every morning', P.x + P.w - 24, ry + 18, { size: 16, font: 'body', weight: 800, italic: true, color: '#7a5a3a', sw: 0, align: 'right' });
    this.reqs.forEach((q, i) => {
      const y = ry + 34 + i * 74, b = { x: P.x + 20, y, w: P.w - 40, h: 68 };
      ctx.fillStyle = q.done ? 'rgba(120,180,100,0.25)' : 'rgba(255,248,230,0.75)'; roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(90,58,28,0.35)'; ctx.stroke();
      const who = this.all.find((r2) => r2.id === q.npc);
      if (who) this.portrait(ctx, who, b.x + 36, b.y + 34, 24, t);
      itemTile(ctx, { id: q.item, n: q.n }, b.x + 72, b.y + 8, 52, { glowT: t });
      text(ctx, `${who ? who.name : q.npc} wants ${q.n} ${itemName(q.item)}`, b.x + 138, b.y + 24, { size: 19, font: 'body', weight: 900, color: '#2a1406', sw: 0, align: 'left', maxWidth: 250 });
      text(ctx, `+${q.gold} Gold Tokens${q.bond ? ' + bond' : ''}  ·  you have ${Math.min(q.have, 999)}`, b.x + 138, b.y + 48, { size: 16, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'left', maxWidth: 250 });
      const btn = { x: b.x + b.w - 116, y: b.y + 12, w: 104, h: 44 };
      const can = !q.done && q.have >= q.n;
      R.reqs.push(btn);
      pillButton(ctx, q.done ? 'Done' : 'Deliver', btn.x, btn.y, btn.w, btn.h, { disabled: !can, color: '#2e9447', hot: can && inRect(btn, mouse.x, mouse.y), key: q.done ? null : String(i + 1) });
    });
    // speech bubble (Thai in Thai mode)
    if (this.bubble && r && this.bubble.id === r.id) speechBubble(ctx, this.bubble.text, P.x + 150, P.y + 26, { size: 21, maxW: 380, pop: Math.min(1, this.bubble.t / 0.15), alpha: Math.min(1, (3.2 - this.bubble.t) / 0.3) });
  }
}

function drawHearts(ctx, x, y, n, max, s) {
  for (let i = 0; i < max; i++) {
    const cx = x + s + i * (s * 2.2);
    ctx.save(); ctx.translate(cx, y);
    ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.bezierCurveTo(-s * 1.4, -s * 0.1, -s * 0.6, -s * 1.2, 0, -s * 0.4); ctx.bezierCurveTo(s * 0.6, -s * 1.2, s * 1.4, -s * 0.1, 0, s * 0.9);
    ctx.fillStyle = i < n ? '#ff5a8a' : 'rgba(90,58,28,0.25)'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#5a1a2a'; ctx.stroke();
    ctx.restore();
  }
}
function levelDots(ctx, x, y, lv, max) {
  for (let i = 0; i < max; i++) {
    ctx.beginPath(); ctx.arc(x + 10 + i * 22, y, 8, 0, TAU);
    ctx.fillStyle = i < lv ? '#ffd23f' : 'rgba(90,58,28,0.25)'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#4a2a06'; ctx.stroke();
  }
}
export { TOWN_LEVELS };
