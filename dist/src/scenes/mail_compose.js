// SEND MAIL overlay (player mail, server/online.mjs POST /api/mail/send). Opened from the Mailbox ("Send Mail" /
// "Reply") and the Account screen ("Find a player" -> Mail): pushOverlay('mailcompose', {to, title, replyTo, onClose}).
//   To: the recipient's 6-character player code -> VERIFY (Check button, or automatically once 6 characters are typed):
//       GET /api/player/code -> green check + name / avatar / level, or a red cross "No player with this code".
//       Send stays disabled until the code is verified (the server checks it again when the letter is sent).
//   Subject (40) + Message (500, plain text).
//   ATTACH: 5 slots. A slot opens the item picker (search, All / Gear / Consumables / Materials, rarity colours):
//       unequipped gear (whole piece: +level, options) or a consumable / material stack with a quantity (one slot).
//       Never: equipped gear, Mythic content, Star / Gold Tokens, Star Shards, Battle Pass XP tickets (data/trade.js).
//       Sending moves the items into escrow first (game/online.js sendPlayerMail): refused -> they come back.
//   Postage: MAIL_COST Star Tokens per letter (attachments add nothing). Not enough Star Tokens = red notice.
// Keys: Tab next field, Enter (in To) = Check, A = attach, Esc close (picker: arrows, Enter attach, - / + quantity,
// Q / E category, Esc back). Mouse on fields / slots / buttons; wheel scrolls the picker.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, glow, roundRect } from '../core/render.js';
import { L } from '../core/i18n.js';
import { hintRow, anyTok } from './screens_ui.js';
import { TextField, heroHead, starToken, wrapLines, itemTile } from './hub_ui.js';
import { wheel } from './hub_items.js';
import { activeProfile } from '../game/profile.js';
import { inventoryOf, equippedMap } from '../game/inventory.js';
import { itemName, tabOf, rarityOf, entryRarity } from '../data/items.js';
import { tradeableId, tradeableGear, MAIL_ATTACH_MAX } from '../data/trade.js';
import { online, lookupCode, sendPlayerMail, errText, normCode, CODE_RE, MAIL_COST } from '../game/online.js';
import { overlayCard, closeButton, pillButton, inRect, plusTag } from './camp_overlay_ui.js';

const CARD_W = 1240, CARD_H = 900;
const CY = (H - CARD_H) / 2 + 20, FX = (W - CARD_W) / 2 + 60, FY = CY + 20;
const R = {
  to: { x: FX, y: FY + 140, w: 330, h: 66 }, check: { x: FX + 350, y: FY + 140, w: 190, h: 66 },
  title: { x: FX, y: FY + 250, w: CARD_W - 120, h: 58 }, body: { x: FX, y: FY + 352, w: CARD_W - 120, h: 58 },
  search: { x: W / 2 - 560, y: 214, w: 420, h: 56 },
};
const SLOT = 96, SLOT_Y = FY + 548;
const PK = { x: W / 2 - 620, y: 130, w: 1240, h: 820 }, COLS = 10, TILE = 98, PROWS = 4;
const CATS = [{ id: 'all', label: 'All' }, { id: 'equipment', label: 'Gear' }, { id: 'consumable', label: 'Consumables' }, { id: 'material', label: 'Materials' }];

export default class MailComposeScene {
  constructor(game) { this.game = game; this.t = 0; this.rects = {}; this.fields = null; this.focus = 'to'; this.closing = 0; }
  enter(params = {}) {
    this.params = params; this.t = 0; this.closing = 0;
    this.p = activeProfile(this.game);
    const mk = (ph, max, k) => new TextField({ maxLength: max, placeholder: ph, onFocus: () => { this.focus = k; }, onEnter: () => (k === 'to' ? this.check() : k === 'search' ? null : this.nextField(k)), onEscape: () => (k === 'search' ? this.closePicker() : this.close()) });
    this.fields = { to: mk('ABC234', 8, 'to'), title: mk('Subject', 40, 'title'), body: mk('Message', 500, 'body'), search: mk('Search items', 24, 'search') };
    if (this.fields.to.el && this.fields.to.el.style) this.fields.to.el.style.textTransform = 'uppercase';
    this.fields.to.value = params.to || ''; this.fields.title.value = params.title || ''; this.fields.body.value = params.body || '';
    this.verified = null; this.notFound = null; this.checking = false; this.msg = ''; this.msgCol = '#a8281c'; this.sent = null; this.busy = false;
    this.lastTo = ''; this.attach = []; this.picker = null;
    if (!this.wheel) this.wheel = wheel();
    if (this.game.audio) this.game.audio.sfx('ui_card');
    if (params.to) this.check();
  }
  exit() { if (this.fields) for (const k in this.fields) this.fields[k].destroy(); this.fields = null; if (this.wheel) { this.wheel.destroy(); this.wheel = null; } }
  nextField(k) { const o = ['to', 'title', 'body'], i = o.indexOf(k); this.focusField(o[(i + 1) % o.length]); }
  focusField(k) { this.focus = k; const f = this.fields[k]; if (f) { f.show(R[k], k === 'to' ? 38 : k === 'search' ? 26 : 28); f.focus(); } }
  code() { return normCode(this.fields.to.value); }
  stars() { return this.p ? Math.floor(+this.p.stars || 0) : 0; }
  /** VERIFY the recipient code on the server. */
  async check() {
    const c = this.code();
    this.lastTo = c;
    if (!CODE_RE.test(c)) { this.verified = null; this.notFound = c ? 'format' : null; return; }
    this.checking = true; this.verified = null; this.notFound = null;
    const r = await lookupCode(c);
    if (!this.fields || this.code() !== c) return;
    this.checking = false;
    if (r.ok && r.data.player && r.data.player.me) { this.notFound = 'self'; return; }
    if (r.ok && r.data.player) { this.verified = r.data.player; if (this.game.audio) this.game.audio.sfx('ui_confirm', { vol: 0.6 }); return; }
    this.notFound = r.status === 404 ? 'missing' : r.status === 422 ? 'format' : 'error';
    this.checkErr = errText(r);
  }
  canSend() {
    const v = this.fields;
    return !!(online.user && this.verified && this.verified.code === this.code() && v.title.value.trim() && v.body.value.trim() && this.stars() >= MAIL_COST && !this.busy && !this.sent);
  }
  async send() {
    if (!this.canSend()) return;
    this.busy = true; this.msg = L('Sending...', 'กำลังส่ง...'); this.msgCol = '#6a4a2a';
    for (const k in this.fields) this.fields[k].blur();
    const att = this.attach.map((a) => (a.uid ? { uid: a.uid } : { id: a.id, n: a.n }));
    const r = await sendPlayerMail(this.game, this.code(), this.fields.title.value, this.fields.body.value, this.params.replyTo || null, att);
    this.busy = false;
    if (!this.fields) return;
    if (!r.ok) {
      this.msg = r.short ? L(`Not enough Star Tokens (${MAIL_COST} needed)`, `Star Token ไม่พอ (ต้องใช้ ${MAIL_COST})`) : r.offline ? L('No answer from the server - your items are kept safe and the letter is sent when it is back.', 'เซิร์ฟเวอร์ไม่ตอบ - ไอเทมถูกเก็บไว้อย่างปลอดภัย และจะส่งเมื่อเชื่อมต่อได้') : errText(r);
      this.msgCol = '#a8281c'; if (this.game.audio) this.game.audio.sfx('ui_back');
      if (r.status === 404) { this.verified = null; this.notFound = 'missing'; }
      if (r.offline) this.attach = [];
      return;
    }
    this.sent = r.data.to; this.sentT = this.t; this.attach = [];
    this.msg = L(`Sent to ${r.data.to.name}! -${MAIL_COST} Star Tokens`, `ส่งถึง ${r.data.to.name} แล้ว! -${MAIL_COST} Star Token`); this.msgCol = '#2e7a3a';
    if (this.game.audio) { this.game.audio.sfx('pickup', { vol: 0.7 }); this.game.audio.sfx('blessing', { vol: 0.4 }); }
  }
  close() {
    if (this.closing) return;
    this.closing = 0.0001;
    for (const k in this.fields || {}) this.fields[k].hide();
    if (this.game.audio) this.game.audio.sfx('ui_back', { vol: 0.6 });
  }

  // ------------------------------------------------------------------ attachments
  /** Tradeable bag entries not attached yet: gear pieces + stacks (merged per id, minus what is already attached). */
  pickable() {
    if (!this.p) return [];
    const inv = inventoryOf(this.p), worn = equippedMap(this.p), out = [];
    const usedUid = new Set(this.attach.filter((a) => a.uid).map((a) => a.uid));
    for (const e of inv.equipment) if (!worn.has(e.uid) && !usedUid.has(e.uid) && tradeableGear(e)) out.push({ kind: 'gear', uid: e.uid, entry: e, tab: 'equipment' });
    for (const tab of ['consumable', 'material']) {
      const tot = {};
      for (const s of inv[tab]) if (tradeableId(s.id)) tot[s.id] = (tot[s.id] || 0) + s.n;
      for (const id in tot) {
        const used = this.attach.filter((a) => a.id === id).reduce((a, x) => a + x.n, 0), left = tot[id] - used;
        if (left > 0) out.push({ kind: 'stack', id, have: left, entry: { id, n: left }, tab });
      }
    }
    return out;
  }
  filtered() {
    const pk = this.picker, q = String(this.fields.search.value || '').trim().toLowerCase();
    return this.pickable().filter((x) => (pk.cat === 'all' || x.tab === pk.cat) && (!q || itemName(x.entry).toLowerCase().includes(q) || String(x.entry.base || x.id).includes(q)));
  }
  openPicker() {
    if (this.attach.length >= MAIL_ATTACH_MAX || this.sent) return;
    for (const k of ['to', 'title', 'body']) this.fields[k].hide();
    this.fields.search.value = '';
    this.picker = { cat: 'all', sel: 0, scroll: 0, qty: 1, t: 0 };
    if (this.game.audio) this.game.audio.sfx('ui_card');
  }
  closePicker() { if (!this.picker) return; this.picker = null; this.fields.search.hide(); if (this.game.audio) this.game.audio.sfx('ui_back', { vol: 0.5 }); }
  pickSel(i) {
    const L0 = this.filtered(), pk = this.picker;
    pk.sel = Math.max(0, Math.min(L0.length - 1, i));
    if (pk.sel < pk.scroll * COLS) pk.scroll = Math.floor(pk.sel / COLS);
    if (pk.sel >= (pk.scroll + PROWS) * COLS) pk.scroll = Math.floor(pk.sel / COLS) - PROWS + 1;
    const x = L0[pk.sel];
    pk.qty = x && x.kind === 'stack' ? Math.min(pk.qty || 1, x.have) || 1 : 1;
  }
  attachSel() {
    const x = this.filtered()[this.picker.sel];
    if (!x) return;
    if (x.kind === 'gear') this.attach.push({ uid: x.uid, entry: x.entry });
    else { const n = Math.max(1, Math.min(x.have, this.picker.qty)); this.attach.push({ id: x.id, n, entry: { id: x.id, n } }); }
    if (this.game.audio) this.game.audio.sfx('pickup', { vol: 0.5 });
    this.closePicker();
  }
  updatePicker(m, mouse) {
    const pk = this.picker, Rr = this.rects, list = this.filtered();
    pk.t += 1 / 60;
    if (this.fields.search.focused) return;
    const x = list[pk.sel];
    const setQ = (q) => { if (x && x.kind === 'stack') pk.qty = Math.max(1, Math.min(x.have, q)); };
    if (m.click) {
      if (inRect(Rr.pkClose, mouse.x, mouse.y) || inRect(Rr.pkCancel, mouse.x, mouse.y)) { this.closePicker(); return; }
      if (inRect(R.search, mouse.x, mouse.y)) { this.focusField('search'); return; }
      (Rr.cats || []).forEach((r, i) => { if (inRect(r, mouse.x, mouse.y)) { pk.cat = CATS[i].id; pk.sel = 0; pk.scroll = 0; } });
      const ti = (Rr.tiles || []).findIndex((r) => inRect(r, mouse.x, mouse.y));
      if (ti >= 0) { this.pickSel(pk.scroll * COLS + ti); if (this.game.audio) this.game.audio.sfx('ui_move', { vol: 0.5 }); return; }
      if (inRect(Rr.qMinus, mouse.x, mouse.y)) setQ(pk.qty - 1);
      if (inRect(Rr.qPlus, mouse.x, mouse.y)) setQ(pk.qty + 1);
      if (inRect(Rr.qMax, mouse.x, mouse.y) && x) setQ(x.have);
      if (inRect(Rr.pkAttach, mouse.x, mouse.y)) { this.attachSel(); return; }
      if (inRect(Rr.pkUp, mouse.x, mouse.y)) pk.scroll = Math.max(0, pk.scroll - 1);
      if (inRect(Rr.pkDown, mouse.x, mouse.y)) pk.scroll = Math.min(Math.max(0, Math.ceil(list.length / COLS) - PROWS), pk.scroll + 1);
      return;
    }
    if (m.back || input.pressedKey('Escape')) { this.closePicker(); return; }
    if (input.pressedKey('KeyQ') || input.pressedKey('KeyE')) { const i = CATS.findIndex((c) => c.id === pk.cat); pk.cat = CATS[(i + (input.pressedKey('KeyE') ? 1 : CATS.length - 1)) % CATS.length].id; pk.sel = 0; pk.scroll = 0; }
    if (m.left) this.pickSel(pk.sel - 1);
    if (m.right) this.pickSel(pk.sel + 1);
    if (m.up) this.pickSel(pk.sel - COLS);
    if (m.down) this.pickSel(pk.sel + COLS);
    if (input.pressedKey('Minus') || input.pressedKey('NumpadSubtract')) setQ(pk.qty - (input.isDown && input.isDown('ShiftLeft') ? 10 : 1));
    if (input.pressedKey('Equal') || input.pressedKey('NumpadAdd')) setQ(pk.qty + (input.isDown && input.isDown('ShiftLeft') ? 10 : 1));
    if (m.confirm) this.attachSel();
    const wh = this.wheel ? this.wheel.take() : 0;
    if (wh) pk.scroll = Math.max(0, Math.min(Math.max(0, Math.ceil(list.length / COLS) - PROWS), pk.scroll + Math.sign(wh)));
  }

  update(dt) {
    this.t += dt;
    if (this.closing) {
      this.closing += dt;
      if (this.closing > 0.16) { this.game.popOverlay(); if (this.params.onClose) this.params.onClose(this.sent); }
      return;
    }
    const logged = !!online.user;
    for (const k of ['to', 'title', 'body']) { if (logged && !this.sent && !this.picker) this.fields[k].show(R[k], k === 'to' ? 38 : 28); else this.fields[k].hide(); }
    if (this.picker) this.fields.search.show(R.search, 26); else this.fields.search.hide();
    if (this.sent && this.t - this.sentT > 1.6) { this.close(); return; }
    // live check once 6 valid characters are typed
    const c = this.code();
    if (c !== this.lastTo && !this.checking) {
      if (CODE_RE.test(c)) this.check();
      else { this.lastTo = c; this.verified = null; this.notFound = c.length >= 6 ? 'format' : null; }
    }
    if (this.t < 0.2) return;
    const m = input.menuAny(), mouse = input.mouse || {};
    if (this.picker) { this.updatePicker(m, mouse); return; }
    if (this.wheel) this.wheel.take();
    const typing = ['to', 'title', 'body'].some((k) => this.fields[k].focused);
    if (m.click) {
      const Rr = this.rects;
      if (inRect(Rr.close, mouse.x, mouse.y) || inRect(Rr.cancel, mouse.x, mouse.y)) { this.close(); return; }
      if (inRect(Rr.checkBtn, mouse.x, mouse.y)) { this.check(); return; }
      if (inRect(Rr.send, mouse.x, mouse.y)) { this.send(); return; }
      const si = (Rr.slots || []).findIndex((r) => inRect(r, mouse.x, mouse.y));
      if (si >= 0 && logged && !this.sent) { if (this.attach[si]) { this.attach.splice(si, 1); if (this.game.audio) this.game.audio.sfx('ui_back', { vol: 0.5 }); } else this.openPicker(); return; }
      if (logged) for (const k of ['to', 'title', 'body']) if (inRect(R[k], mouse.x, mouse.y)) { this.focusField(k); return; }
      if (Rr.card && !inRect(Rr.card, mouse.x, mouse.y)) { this.close(); return; }
    }
    if (typing) { if (input.isDown && (input.isDown('ControlLeft') || input.isDown('ControlRight')) && input.pressedKey('Enter')) this.send(); return; }
    if (m.back || input.pressedKey('Escape')) { this.close(); return; }
    if (input.pressedKey('Tab')) { this.nextField(this.focus); return; }
    if (input.pressedKey('KeyA') && logged) { this.openPicker(); return; }
    if (m.confirm && !m.click && logged) { if (this.canSend()) this.send(); else if (!this.verified) this.check(); else this.focusField(this.fields.title.value ? 'body' : 'title'); }
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t, out = this.closing ? Math.max(0, 1 - this.closing / 0.16) : 1, mouse = input.mouse || {};
    ctx.save();
    const card = overlayCard(ctx, t, CARD_W, CARD_H, 'Send Mail', 'icons/hub/mail_v1', { alpha: out, glow: '#7ab8ff' });
    const Rr = this.rects = { card };
    Rr.close = closeButton(ctx, card, inRect({ x: card.x + card.w - 74, y: card.y + 18, w: 54, h: 54 }, mouse.x, mouse.y));
    const me = online.user;
    if (!me) {
      text(ctx, L('Log in to an online account (Account screen) to send mail to other players.', 'เข้าสู่ระบบบัญชีออนไลน์ (หน้า Account) เพื่อส่งจดหมายถึงผู้เล่นคนอื่น'), W / 2, card.y + 300, { size: 28, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, maxWidth: CARD_W - 120 });
      const cr = { x: W / 2 - 150, y: card.y + card.h - 120, w: 300, h: 70 };
      Rr.cancel = pillButton(ctx, 'Close', cr.x, cr.y, cr.w, cr.h, { hot: inRect(cr, mouse.x, mouse.y), color: '#7a4a2a' });
      ctx.restore(); return;
    }
    text(ctx, `From ${me.id}${me.code ? '  ·  your code ' + me.code : ''}`, card.x + card.w - 110, card.y + 60, { size: 22, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'right' });
    const label = (s, x, y) => text(ctx, s, x, y, { size: 21, font: 'body', weight: 900, color: '#6b4a2c', sw: 0, align: 'left' });
    const box = (r, foc, col) => { ctx.fillStyle = foc ? '#fffaf0' : 'rgba(255,250,235,0.85)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill(); ctx.lineWidth = foc ? 4 : 3; ctx.strokeStyle = col || (foc ? '#c2361c' : 'rgba(90,58,28,0.6)'); ctx.stroke(); };
    const val = (k, r, size, center) => {
      const f = this.fields[k];
      if (f.drawsText) return;
      const v = k === 'to' ? normCode(f.value) : f.value;
      if (v) text(ctx, v, center ? r.x + r.w / 2 : r.x + 18, r.y + r.h / 2 + 2, { size, font: 'body', weight: 800, color: '#2a1a0e', sw: 0, align: center ? 'center' : 'left', maxWidth: r.w - 30 });
      else text(ctx, f.placeholder, center ? r.x + r.w / 2 : r.x + 18, r.y + r.h / 2 + 2, { size: size * 0.8, font: 'body', weight: 700, color: 'rgba(90,58,28,0.4)', sw: 0, align: center ? 'center' : 'left' });
    };
    // ---- To + Check (VERIFY)
    label(L('To: recipient\'s player code (6 characters)', 'ถึง: รหัสผู้เล่นของผู้รับ (6 ตัวอักษร)'), R.to.x, R.to.y - 20);
    box(R.to, this.fields.to.focused, this.verified ? '#2e9447' : this.notFound ? '#c2361c' : null);
    val('to', R.to, 38, true);
    Rr.checkBtn = pillButton(ctx, this.checking ? '...' : 'Check', R.check.x, R.check.y, R.check.w, R.check.h, { hot: inRect(R.check, mouse.x, mouse.y), color: '#3a6a9a', disabled: this.checking || !this.code() });
    const sx = R.check.x + R.check.w + 30, sy = R.to.y + R.to.h / 2;
    if (this.verified) {
      const v = this.verified;
      ctx.fillStyle = 'rgba(46,148,71,0.14)'; roundRect(ctx, sx - 10, R.to.y - 12, card.x + card.w - 60 - sx + 10, R.to.h + 24, 16); ctx.fill();
      mark(ctx, sx + 20, sy, true);
      if (v.heroId) heroHead(ctx, v.heroId, sx + 90, sy, 32, { ring: '#2e9447' });
      text(ctx, v.name, sx + 136, sy - 13, { size: 29, font: 'body', weight: 900, color: '#1e5a2a', sw: 0, align: 'left', maxWidth: 300 });
      text(ctx, `Lv ${v.level || 1}  ·  ID ${v.id}  ·  ${v.code}`, sx + 136, sy + 19, { size: 19, font: 'body', weight: 800, color: '#4a6a3a', sw: 0, align: 'left', maxWidth: 360 });
    } else if (this.notFound) {
      const msg = this.notFound === 'self' ? L('That is your own code - you cannot mail yourself.', 'นี่คือรหัสของคุณเอง - ส่งถึงตัวเองไม่ได้')
        : this.notFound === 'format' ? L('A code is 6 characters: A-Z and 2-9 (no 0, O, 1, I).', 'รหัสมี 6 ตัว: A-Z และ 2-9 (ไม่มี 0, O, 1, I)')
          : this.notFound === 'missing' ? L('No player with this code.', 'ไม่พบผู้เล่นที่มีรหัสนี้') : (this.checkErr || 'Could not check the code.');
      mark(ctx, sx + 20, sy, false);
      text(ctx, msg, sx + 56, sy + 2, { size: 22, font: 'body', weight: 900, color: '#a8281c', sw: 0, align: 'left', maxWidth: card.x + card.w - 80 - sx - 56 });
    } else text(ctx, this.checking ? L('Checking...', 'กำลังตรวจสอบ...') : L('Type the code, then Check.', 'พิมพ์รหัสแล้วกด Check'), sx, sy + 2, { size: 22, font: 'body', weight: 800, color: '#8a6a4a', sw: 0, align: 'left' });
    // ---- subject + message
    label(L('Subject', 'หัวเรื่อง') + `  (${Array.from(this.fields.title.value).length}/40)`, R.title.x, R.title.y - 20);
    box(R.title, this.fields.title.focused); val('title', R.title, 28, false);
    label(L('Message', 'ข้อความ') + `  (${Array.from(this.fields.body.value).length}/500)`, R.body.x, R.body.y - 20);
    box(R.body, this.fields.body.focused); val('body', R.body, 26, false);
    const prev = { x: R.body.x, y: R.body.y + R.body.h + 10, w: R.body.w, h: 92 };
    ctx.fillStyle = 'rgba(255,250,235,0.45)'; roundRect(ctx, prev.x, prev.y, prev.w, prev.h, 12); ctx.fill();
    const lines = wrapLines(ctx, this.fields.body.value || L('Your letter appears here as the recipient will read it.', 'จดหมายจะแสดงตรงนี้ตามที่ผู้รับจะเห็น'), 22, prev.w - 40, 'body', 700).slice(0, 2);
    lines.forEach((ln, i) => text(ctx, ln, prev.x + 20, prev.y + 28 + i * 32, { size: 22, font: 'body', weight: 700, color: this.fields.body.value ? '#2a1a0e' : 'rgba(90,58,28,0.45)', sw: 0, align: 'left' }));
    // ---- attachments
    label(L(`Attach items  (${this.attach.length}/${MAIL_ATTACH_MAX})  -  gear, consumables, materials`, `แนบไอเทม  (${this.attach.length}/${MAIL_ATTACH_MAX})  -  อุปกรณ์ ไอเทมใช้ วัตถุดิบ`), FX, SLOT_Y - 18);
    Rr.slots = [];
    for (let i = 0; i < MAIL_ATTACH_MAX; i++) {
      const r = { x: FX + i * (SLOT + 18), y: SLOT_Y, w: SLOT, h: SLOT }, a = this.attach[i], hot = inRect(r, mouse.x, mouse.y);
      Rr.slots.push(r);
      if (a) {
        itemTile(ctx, a.entry, r.x, r.y, SLOT, { sel: hot, glowT: t });
        plusTag(ctx, a.entry, r.x, r.y, SLOT);
        ctx.beginPath(); ctx.arc(r.x + SLOT - 6, r.y + 6, 13, 0, Math.PI * 2); ctx.fillStyle = hot ? '#e0302a' : '#a8281c'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff3d0'; ctx.stroke();
        text(ctx, 'x', r.x + SLOT - 6, r.y + 5, { size: 18, font: 'body', weight: 900, color: '#fff', sw: 0 });
      } else {
        ctx.fillStyle = hot ? 'rgba(255,240,200,0.9)' : 'rgba(255,248,230,0.55)'; roundRect(ctx, r.x, r.y, SLOT, SLOT, 14); ctx.fill();
        ctx.setLineDash && ctx.setLineDash([8, 6]); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(90,58,28,0.5)'; ctx.stroke(); ctx.setLineDash && ctx.setLineDash([]);
        text(ctx, '+', r.x + SLOT / 2, r.y + SLOT / 2 + 2, { size: 46, font: 'body', weight: 900, color: 'rgba(90,58,28,0.55)', sw: 0 });
      }
    }
    const ax = FX + MAIL_ATTACH_MAX * (SLOT + 18) + 10;
    const names = this.attach.map((a) => `${itemName(a.entry)}${a.entry.base && a.entry.plus > 0 ? ' +' + a.entry.plus : ''}${a.n > 1 ? ' x' + a.n : ''}`);
    if (names.length) wrapLines(ctx, names.join('  ·  '), 19, card.x + card.w - 60 - ax, 'body', 800).slice(0, 3).forEach((ln, i) => text(ctx, ln, ax, SLOT_Y + 22 + i * 28, { size: 19, font: 'body', weight: 800, color: '#4a3a2a', sw: 0, align: 'left' }));
    else wrapLines(ctx, L('Click a slot (or A) to attach an item. Equipped gear, Star / Gold Tokens and Battle Pass items cannot be sent.', 'คลิกช่อง (หรือกด A) เพื่อแนบไอเทม อุปกรณ์ที่สวมอยู่ Star / Gold Token และไอเทม Battle Pass ส่งไม่ได้'), 19, card.x + card.w - 60 - ax, 'body', 700).slice(0, 3)
      .forEach((ln, i) => text(ctx, ln, ax, SLOT_Y + 22 + i * 28, { size: 19, font: 'body', weight: 700, italic: true, color: '#8a6a4a', sw: 0, align: 'left' }));
    // ---- postage + buttons
    const have = this.stars(), short = have < MAIL_COST, py = card.y + card.h - 64;
    starToken(ctx, FX + 22, py, 20, { glow: 0.3 });
    text(ctx, L(`Postage: ${MAIL_COST} Star Tokens`, `ค่าส่ง: ${MAIL_COST} Star Token`), FX + 54, py - 12, { size: 25, font: 'body', weight: 900, color: '#6a2a8a', sw: 0, align: 'left' });
    text(ctx, L(`You have ${have}`, `คุณมี ${have}`) + (me.mailLeft != null ? L(`  ·  letters left today: ${me.mailLeft}`, `  ·  ส่งได้อีกวันนี้: ${me.mailLeft}`) : ''), FX + 54, py + 17, { size: 19, font: 'body', weight: 800, color: short ? '#a8281c' : '#6a4a2a', sw: 0, align: 'left' });
    if (short) text(ctx, L('Not enough Star Tokens', 'Star Token ไม่พอ'), FX + 54, py - 44, { size: 22, font: 'body', weight: 900, color: '#a8281c', sw: 0, align: 'left' });
    if (this.msg) text(ctx, this.msg, W / 2 + 120, card.y + card.h - 112, { size: 22, font: 'body', weight: 900, color: this.msgCol, sw: 0, maxWidth: CARD_W - 360 });
    const cr = { x: card.x + card.w - 600, y: card.y + card.h - 88, w: 250, h: 64 }, sr = { x: card.x + card.w - 330, y: card.y + card.h - 88, w: 270, h: 64 };
    Rr.cancel = pillButton(ctx, 'Cancel', cr.x, cr.y, cr.w, cr.h, { hot: inRect(cr, mouse.x, mouse.y), color: '#7a4a2a', key: 'Esc' });
    Rr.send = pillButton(ctx, this.busy ? '...' : `Send  (-${MAIL_COST})`, sr.x, sr.y, sr.w, sr.h, { hot: inRect(sr, mouse.x, mouse.y), disabled: !this.canSend(), color: '#2e9447' });
    if (!this.verified && !this.sent && !this.msg) text(ctx, L('Check the code first', 'ตรวจสอบรหัสก่อน'), sr.x + sr.w / 2, sr.y - 16, { size: 17, font: 'body', weight: 800, color: '#8a6a4a', sw: 0 });
    if (this.sent) glow(ctx, W / 2, card.y + card.h / 2, 400, '#7fe07f', 0.2);
    ctx.restore();
    if (this.picker) this.renderPicker(ctx);
    else if (t > 0.3 && !this.closing) hintRow(ctx, [[['Tab'], 'Next field'], [['Enter'], 'Check'], [['A'], 'Attach'], [[anyTok('back')], 'Close']], { y: H - 26, size: 21 });
  }
  renderPicker(ctx) {
    const pk = this.picker, mouse = input.mouse || {}, Rr = this.rects, list = this.filtered();
    ctx.save();
    ctx.fillStyle = 'rgba(8,4,10,0.6)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, PK.x + 4, PK.y + 8, PK.w, PK.h, 22); ctx.fill();
    ctx.fillStyle = '#2a1e18'; roundRect(ctx, PK.x, PK.y, PK.w, PK.h, 22); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#c89a4a'; ctx.stroke();
    text(ctx, 'ATTACH AN ITEM', PK.x + 40, PK.y + 44, { size: 36, color: '#ffe08a', stroke: '#140a10', sw: 6, align: 'left' });
    text(ctx, L('Only items that can be traded are shown.', 'แสดงเฉพาะไอเทมที่ส่งต่อได้'), PK.x + PK.w - 100, PK.y + 44, { size: 19, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, align: 'right' });
    Rr.pkClose = { x: PK.x + PK.w - 70, y: PK.y + 16, w: 52, h: 52 };
    ctx.fillStyle = inRect(Rr.pkClose, mouse.x, mouse.y) ? '#c2361c' : '#7a3a20'; roundRect(ctx, Rr.pkClose.x, Rr.pkClose.y, 52, 52, 12); ctx.fill();
    text(ctx, 'x', Rr.pkClose.x + 26, Rr.pkClose.y + 24, { size: 30, font: 'body', weight: 900, color: '#fff3d0', sw: 0 });
    // search + categories
    const sr = R.search, sf = this.fields.search;
    ctx.fillStyle = sf.focused ? '#fffaf0' : 'rgba(255,250,235,0.9)'; roundRect(ctx, sr.x, sr.y, sr.w, sr.h, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = sf.focused ? '#c2361c' : 'rgba(200,154,74,0.8)'; ctx.stroke();
    if (!sf.drawsText) text(ctx, sf.value || 'Search items...', sr.x + 18, sr.y + sr.h / 2 + 2, { size: 24, font: 'body', weight: 800, color: sf.value ? '#2a1a0e' : 'rgba(90,58,28,0.45)', sw: 0, align: 'left' });
    Rr.cats = [];
    CATS.forEach((c, i) => {
      const r = { x: sr.x + sr.w + 24 + i * 168, y: sr.y + 4, w: 158, h: 48 }, sel = pk.cat === c.id;
      Rr.cats.push(r);
      ctx.fillStyle = sel ? '#c88a1a' : inRect(r, mouse.x, mouse.y) ? 'rgba(255,240,210,0.18)' : 'rgba(255,240,210,0.08)'; roundRect(ctx, r.x, r.y, r.w, r.h, 24); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = sel ? '#fff3d0' : 'rgba(255,240,210,0.3)'; ctx.stroke();
      text(ctx, c.label, r.x + r.w / 2, r.y + 25, { size: 21, font: 'body', weight: 900, color: sel ? '#2a1606' : '#e8dcc0', sw: 0 });
    });
    // grid
    const gx = PK.x + (PK.w - (COLS * (TILE + 12) - 12)) / 2, gy = PK.y + 168;
    Rr.tiles = [];
    if (!list.length) text(ctx, L('Nothing tradeable here.', 'ไม่มีไอเทมที่ส่งได้'), W / 2, gy + 160, { size: 26, font: 'body', weight: 800, italic: true, color: '#a89c88', sw: 0 });
    for (let j = 0; j < COLS * PROWS; j++) {
      const i = pk.scroll * COLS + j, x = list[i];
      if (!x) break;
      const r = { x: gx + (j % COLS) * (TILE + 12), y: gy + Math.floor(j / COLS) * (TILE + 12), w: TILE, h: TILE };
      Rr.tiles.push(r);
      itemTile(ctx, x.kind === 'stack' ? { id: x.id, n: x.have } : x.entry, r.x, r.y, TILE, { sel: i === pk.sel, glowT: pk.t });
      plusTag(ctx, x.entry, r.x, r.y, TILE);
    }
    const rows = Math.ceil(list.length / COLS);
    if (rows > PROWS) {
      Rr.pkUp = { x: PK.x + PK.w - 64, y: gy, w: 44, h: 44 }; Rr.pkDown = { x: PK.x + PK.w - 64, y: gy + PROWS * (TILE + 12) - 56, w: 44, h: 44 };
      for (const [r, s] of [[Rr.pkUp, '^'], [Rr.pkDown, 'v']]) { ctx.fillStyle = 'rgba(255,240,210,0.14)'; roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill(); text(ctx, s, r.x + 22, r.y + 24, { size: 24, font: 'body', weight: 900, color: '#e8dcc0', sw: 0 }); }
      text(ctx, `${pk.scroll + 1}-${Math.min(rows, pk.scroll + PROWS)} / ${rows}`, PK.x + PK.w - 42, gy + PROWS * (TILE + 12) / 2, { size: 16, font: 'body', weight: 800, color: '#a89c88', sw: 0 });
    } else { Rr.pkUp = Rr.pkDown = null; }
    // selection bar: name / rarity / quantity / Attach
    const x = list[pk.sel], by = PK.y + PK.h - 128;
    ctx.fillStyle = 'rgba(255,240,210,0.07)'; roundRect(ctx, PK.x + 30, by - 10, PK.w - 60, 112, 16); ctx.fill();
    Rr.qMinus = Rr.qPlus = Rr.qMax = null;
    if (x) {
      itemTile(ctx, x.kind === 'stack' ? { id: x.id, n: 1 } : x.entry, PK.x + 46, by + 2, 86, {});
      plusTag(ctx, x.entry, PK.x + 46, by + 2, 86);
      const rar = x.entry.base ? rarityOf(x.entry) : entryRarity(x.entry);
      text(ctx, itemName(x.entry) + (x.entry.base && x.entry.plus > 0 ? ' +' + x.entry.plus : ''), PK.x + 150, by + 26, { size: 28, font: 'body', weight: 900, color: (rar && rar.color) || '#fff3d8', stroke: '#140a10', sw: 4, align: 'left', maxWidth: 520 });
      text(ctx, x.kind === 'gear' ? `${(rar && rar.name) || ''} ${x.entry.slot || ''}${x.entry.opts && x.entry.opts.filter(Boolean).length ? '  ·  ' + x.entry.opts.filter(Boolean).length + ' option(s)' : ''}` : `${tabOf(x.id) === 'material' ? 'Material' : 'Consumable'}  ·  you have ${x.have}`,
        PK.x + 150, by + 64, { size: 19, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, align: 'left' });
      if (x.kind === 'stack') {
        const qx = PK.x + 560;
        Rr.qMinus = { x: qx, y: by + 18, w: 56, h: 56 }; Rr.qPlus = { x: qx + 180, y: by + 18, w: 56, h: 56 }; Rr.qMax = { x: qx + 250, y: by + 18, w: 90, h: 56 };
        pillButton(ctx, '-', Rr.qMinus.x, Rr.qMinus.y, 56, 56, { hot: inRect(Rr.qMinus, mouse.x, mouse.y), color: '#5a4a6a' });
        text(ctx, `x${pk.qty}`, qx + 118, by + 47, { size: 34, color: '#fff3d8', stroke: '#140a10', sw: 5 });
        pillButton(ctx, '+', Rr.qPlus.x, Rr.qPlus.y, 56, 56, { hot: inRect(Rr.qPlus, mouse.x, mouse.y), color: '#5a4a6a' });
        pillButton(ctx, 'Max', Rr.qMax.x, Rr.qMax.y, 90, 56, { hot: inRect(Rr.qMax, mouse.x, mouse.y), color: '#5a4a6a' });
      }
    }
    const at = Rr.pkAttach = { x: PK.x + PK.w - 260, y: by + 14, w: 220, h: 64 };
    pillButton(ctx, 'Attach', at.x, at.y, at.w, at.h, { hot: inRect(at, mouse.x, mouse.y), disabled: !x, color: '#2e9447', key: 'Enter' });
    ctx.restore();
    hintRow(ctx, [[[anyTok('move')], 'Choose'], [['Q', 'E'], 'Category'], [['-', '+'], 'Amount'], [['Enter'], 'Attach'], [[anyTok('back')], 'Back']], { y: H - 26, size: 21 });
  }
}

/** Round verify badge: green check / red cross. */
function mark(ctx, x, y, ok) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fillStyle = ok ? '#2e9447' : '#c2361c'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = ok ? '#0a2a10' : '#2a0a06'; ctx.stroke();
  ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fffbe8';
  ctx.beginPath();
  if (ok) { ctx.moveTo(x - 10, y + 1); ctx.lineTo(x - 3, y + 9); ctx.lineTo(x + 11, y - 8); }
  else { ctx.moveTo(x - 8, y - 8); ctx.lineTo(x + 8, y + 8); ctx.moveTo(x + 8, y - 8); ctx.lineTo(x - 8, y + 8); }
  ctx.stroke();
  ctx.restore();
}
