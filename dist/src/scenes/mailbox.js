// MAILBOX overlay (camp UI v2; game/mail.js). Opened from the camp's top-right mail icon: pushOverlay('mailbox', {onClose}).
// Left: the letters (newest first; unread = red dot + bold, a gift icon while rewards wait). Right: the selected
// letter (from, date, body - Thai via i18n tr() in Thai mode -, reward tiles) + Claim. Footer: Claim all.
// Keys: Up / Down (or W / S) pick a letter, Enter / E / Space = Claim, C = Claim all, Esc = close. Mouse: click a
// letter / button, wheel scrolls the list. Opening also asks the server for new letters (fetchServerMail, silent offline).
// PLAYER MAIL: N / Send Mail opens the Send Mail overlay (scenes/mail_compose.js, 10 Star Tokens per letter); a letter
// from a player shows the sender's code with Reply (R) and Block (B).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, glow, roundRect, drawSprite } from '../core/render.js';
import { tr, isThai } from '../core/i18n.js';
import { assets } from '../core/assets.js';
import { HEROES } from '../data/heroes.js';
import { HEROES as DB } from '../data/heroes_db.js';
import { DB_ROW } from '../mtw/db_battle.js';
import { EYE_K } from '../data/eyes.js';
import { PETS } from '../data/pets.js';
import { tierOf, TICKET_COST, RARITY } from '../game/gacha.js';
import { icon, hintRow, anyTok } from './screens_ui.js';
import { wrapLines } from './hub_ui.js';
import { wheel } from './hub_items.js';
import { activeProfile } from '../game/profile.js';
import { mailOf, markRead, claimMail, claimAllMail, unreadCount, unclaimedCount, hasRewards, ticketTotal, fetchServerMail } from '../game/mail.js';
import { online, blockCode, errText } from '../game/online.js';
import { overlayCard, closeButton, pillButton, rewardRow, inRect, fmtDate } from './camp_overlay_ui.js';

const NL = String.fromCharCode(10);
const HERO_TILE = 70, HERO_GAP = 8, HERO_COLS = 10;   // hero attachments (game/mail.js letter.heroes): 10 faces a row
/** Hero name for the claim toast: the database Thai name in Thai mode, else the English name. */
function heroName(id) { const row = DB[DB_ROW[id]], h = HEROES[id] || {}; return (isThai() && row && row.Name) || h.name || id; }
const RAINBOW = ['#ff5a8a', '#ffc83a', '#7aff8a', '#3ad8ff', '#b06aff', '#ff5a8a'];
function rainbowStroke(ctx, x, y, w, h, t) { const g = ctx.createLinearGradient(x, y, x + w, y + h), o = (t * 0.4) % 1; RAINBOW.forEach((c, i) => g.addColorStop((i / 5 + o) % 1, c)); return g; }
/** A square hero face tile (the idle sprite's head, eye-line sized) with its tier frame: SSR = moving rainbow, SS gold, A red. */
function heroFace(ctx, id, x, y, S, t, opts = {}) {
  const tier = tierOf(id), rb = tier === 'SSR';
  ctx.save();
  if (opts.faded) ctx.globalAlpha *= 0.5;
  if (rb && !opts.faded) glow(ctx, x + S / 2, y + S / 2, S * 0.75, RAINBOW[Math.floor(t * 4 + x / 50) % 5], 0.22);
  ctx.fillStyle = rb ? '#2a1640' : '#2a1a10'; roundRect(ctx, x, y, S, S, 12); ctx.fill();
  ctx.save(); roundRect(ctx, x + 3, y + 3, S - 6, S - 6, 10); ctx.clip();
  const g0 = ctx.createLinearGradient(x, y, x, y + S); g0.addColorStop(0, rb ? '#5a3a8a' : '#6a4a2a'); g0.addColorStop(1, rb ? '#24123a' : '#2a1a10');
  ctx.fillStyle = g0; ctx.fillRect(x, y, S, S);
  const art = 'heroes/' + id + '_0';
  if (assets.has(art)) drawSprite(ctx, art, x + S / 2, y + S * 2.05, { h: S * 2.25 * (EYE_K['heroes/' + id] || 1) });
  else text(ctx, String((HEROES[id] && HEROES[id].name) || id).slice(0, 2), x + S / 2, y + S / 2, { size: S * 0.4, color: '#fff', sw: 0 });
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = rb ? rainbowStroke(ctx, x, y, S, S, t) : tier === 'SS' ? '#ffc83a' : '#ff4a3a';
  roundRect(ctx, x + 2, y + 2, S - 4, S - 4, 11); ctx.stroke();
  if (opts.copy) text(ctx, '+1', x + S - 6, y + S - 12, { size: 16, color: '#fff', stroke: '#2a1406', sw: 4, align: 'right' });
  ctx.restore();
}
/** Hero attachments grid (rows of opts.cols). -> height used */
function heroGrid(ctx, ids, x, y, t, opts = {}) {
  const S = opts.size || HERO_TILE, cols = opts.cols || HERO_COLS;
  ids.forEach((id, i) => heroFace(ctx, id, x + (i % cols) * (S + HERO_GAP), y + Math.floor(i / cols) * (S + HERO_GAP), S, t, opts));
  return Math.ceil(ids.length / cols) * (S + HERO_GAP);
}
/** Pet attachments (a store pack's gift, user 2026-11-12 "ตอนกดรับในจดหมายไม่ขึ้นสัตว์เลี้ยง"): the pet's own picture + its name. -> height used */
function petName(id) { return tr((PETS[id] && PETS[id].name) || id); }
function petGrid(ctx, pets, x, y, t, opts = {}) {
  const S = opts.size || 96;
  pets.forEach((e, i) => {
    const px = x + i * (S + 14), id = e.id;
    ctx.save(); if (opts.faded) ctx.globalAlpha *= 0.5;
    if (!opts.faded) glow(ctx, px + S / 2, y + S / 2, S * 0.75, (PETS[id] && PETS[id].color) || '#ffd07a', 0.25);
    ctx.fillStyle = '#2a1a10'; roundRect(ctx, px, y, S, S, 14); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#ffc83a'; roundRect(ctx, px + 2, y + 2, S - 4, S - 4, 12); ctx.stroke();
    const art = (PETS[id] && PETS[id].sprite ? PETS[id].sprite : 'pets/' + id) + '_0';
    if (assets.has(art)) drawSprite(ctx, art, px + S / 2, y + S * 0.9, { h: S * 0.78 });
    if ((e.n || 1) > 1) text(ctx, 'x' + e.n, px + S - 6, y + S - 12, { size: 18, color: '#fff', stroke: '#2a1406', sw: 4, align: 'right' });
    text(ctx, petName(id), px + S / 2, y + S + 16, { size: 18, font: 'body', weight: 900, color: opts.ink || '#6a4a2a', sw: 0, maxWidth: S + 10 });
    ctx.restore();
  });
  return pets.length ? S + 34 : 0;
}
const CARD_W = 1460, CARD_H = 820, ROW_H = 96, ROWS = 6;

export default class MailboxScene {
  constructor(game) { this.game = game; this.t = 0; this.sel = 0; this.scroll = 0; this.rects = {}; this.flash = null; this.closing = 0; }
  enter(params = {}) {
    this.params = params; this.t = 0; this.sel = 0; this.scroll = 0; this.closing = 0; this.flash = null;
    this.p = params.profile || activeProfile(this.game);
    if (!this.wheel) this.wheel = wheel();
    if (this.p) { mailOf(this.p); this.select(0); }
    if (this.game.audio) this.game.audio.sfx('ui_card');
    fetchServerMail(this.game, { p: this.p }).then((r) => { if (r && r.added) this.flash = { msg: `${r.added} new letter${r.added > 1 ? 's' : ''} arrived!`, t: 0 }; }).catch(() => {});
  }
  list() { return this.p ? mailOf(this.p) : []; }
  select(i) {
    const L = this.list();
    if (!L.length) { this.sel = 0; return; }
    this.sel = Math.max(0, Math.min(L.length - 1, i));
    if (this.sel < this.scroll) this.scroll = this.sel;
    if (this.sel >= this.scroll + ROWS) this.scroll = this.sel - ROWS + 1;
    if (markRead(this.p, L[this.sel].id) && this.game.persist) this.game.persist();
  }
  claim() {
    const m = this.list()[this.sel];
    if (!m) return;
    const r = claimMail(this.game, this.p, m.id);
    this.after(r.ok, r.reason === 'bagfull' ? 'Bag full! The rest stays in the letter.' : 'Claimed!', r.ok && r.reason === 'bagfull', r.heroes, r.pets);
  }
  claimAll() {
    const r = claimAllMail(this.game, this.p);
    this.after(r.n > 0, r.lost.length ? 'Bag full! Some items stay in their letters.' : `Claimed ${r.n} letter${r.n === 1 ? '' : 's'}!`, r.lost.length > 0, r.heroes, r.pets);
  }
  after(ok, msg, warn, heroes, pets) {
    const au = this.game.audio;
    if (!ok) { if (au) au.sfx('ui_back'); this.flash = { msg: 'Nothing to claim.', t: 0, warn: true }; return; }
    if (au) { au.sfx('pickup', { vol: 0.8 }); au.sfx('blessing', { vol: 0.4 }); }
    this.flash = { msg, t: 0, warn };
    if (heroes && heroes.length) {   // hero attachments: a bigger toast with the faces + names (stays longer)
      const names = heroes.map((h) => heroName(h.id) + (h.copy ? ' (+1)' : ''));
      this.flash = { msg: `+${heroes.length} ${tr('generals joined your army!')}`, t: 0, warn, heroes, long: true,
        names: names.slice(0, 10).join(', ') + (names.length > 10 ? ` +${names.length - 10}` : '') };
    } else if (pets && pets.length) {   // pet attachments: the same big toast with the pet + where to put it on (Heroes -> Equipment -> Pet)
      this.flash = { msg: isThai() ? `ได้สัตว์เลี้ยง: ${pets.map((e) => petName(e.id)).join(', ')}!` : `New pet: ${pets.map((e) => petName(e.id)).join(', ')}!`, t: 0, warn, pets, long: true,
        names: isThai() ? 'ใส่ให้ขุนพลได้ที่ Heroes → อุปกรณ์ → ช่อง Pet' : 'Give it to a general: Heroes → Equipment → Pet' };
    }
  }
  compose(opts = {}) { if (this.game.audio) this.game.audio.sfx('ui_confirm'); this.game.pushOverlay('mailcompose', Object.assign({ onClose: (sent) => { if (sent) this.flash = { msg: `Letter sent to ${sent.name}!`, t: 0 }; } }, opts)); }
  reply() {
    const m = this.list()[this.sel];
    if (!m || m.kind !== 'player' || !m.fromCode) return;
    this.compose({ to: m.fromCode, title: (/^Re:/i.test(m.title) ? '' : 'Re: ') + m.title, replyTo: String(m.id).replace(/^srv:/, '') });
  }
  async block() {
    const m = this.list()[this.sel];
    if (!m || m.kind !== 'player' || !m.fromCode) return;
    const r = await blockCode(m.fromCode, true);
    this.flash = r.ok ? { msg: `${m.from} is blocked - no more letters from them.`, t: 0 } : { msg: errText(r), t: 0, warn: true };
  }
  close() { if (this.closing) return; this.closing = 0.0001; if (this.game.audio) this.game.audio.sfx('ui_back', { vol: 0.6 }); }
  update(dt) {
    this.t += dt;
    if (this.flash) { this.flash.t += dt; if (this.flash.t > (this.flash.long ? 4.5 : 2.4)) this.flash = null; }
    if (this.closing) {
      this.closing += dt;
      if (this.closing > 0.16) { if (this.wheel) { this.wheel.destroy(); this.wheel = null; } this.game.popOverlay(); if (this.params.onClose) this.params.onClose(); }
      return;
    }
    if (this.t < 0.25 || !this.p) { if (!this.p && this.t > 0.25) this.close(); return; }
    const m = input.menuAny(), mouse = input.mouse || {}, L = this.list();
    if (m.back || input.pressedKey('Escape')) { this.close(); return; }
    if (m.up) this.select(this.sel - 1);
    if (m.down) this.select(this.sel + 1);
    if (input.pressedKey('KeyC')) { this.claimAll(); return; }
    if (input.pressedKey('KeyN')) { this.compose(); return; }
    if (input.pressedKey('KeyR')) { this.reply(); return; }
    if (input.pressedKey('KeyB')) { this.block(); return; }
    let interact = false;
    for (const dev of input.connected()) { const st = input.state(dev); if (st.interactP) interact = true; }
    if (m.click) {
      const R = this.rects;
      if (inRect(R.close, mouse.x, mouse.y)) { this.close(); return; }
      if (inRect(R.claim, mouse.x, mouse.y)) { this.claim(); return; }
      if (inRect(R.all, mouse.x, mouse.y)) { this.claimAll(); return; }
      if (inRect(R.send, mouse.x, mouse.y)) { this.compose(); return; }
      if (inRect(R.reply, mouse.x, mouse.y)) { this.reply(); return; }
      if (inRect(R.block, mouse.x, mouse.y)) { this.block(); return; }
      const ri = (R.rows || []).findIndex((r) => inRect(r, mouse.x, mouse.y));
      if (ri >= 0) { this.select(this.scroll + ri); if (this.game.audio) this.game.audio.sfx('ui_move', { vol: 0.5 }); return; }
      if (R.card && !inRect(R.card, mouse.x, mouse.y)) { this.close(); return; }
    } else if ((m.confirm || interact) && L.length) this.claim();
    const wh = this.wheel ? this.wheel.take() : 0;
    if (wh && L.length > ROWS) this.scroll = Math.max(0, Math.min(L.length - ROWS, this.scroll + Math.sign(wh)));
  }
  render(ctx) {
    const t = this.t, out = this.closing ? Math.max(0, 1 - this.closing / 0.16) : 1;
    const mouse = input.mouse || {};
    ctx.save();
    const card = overlayCard(ctx, t, CARD_W, CARD_H, 'Mailbox', 'icons/hub/mail_v1', { alpha: out, glow: '#7ab8ff' });
    const R = this.rects = { card, rows: [] };
    const L = this.list(), p = this.p;
    if (p) text(ctx, `${unreadCount(p)} unread  ·  ${unclaimedCount(p)} with rewards`, card.x + card.w - 110, card.y + 60, { size: 24, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'right' });
    R.close = closeButton(ctx, card, inRect({ x: card.x + card.w - 74, y: card.y + 18, w: 54, h: 54 }, mouse.x, mouse.y));
    // ---- list
    const lx = card.x + 40, ly = card.y + 120, lw = 520;
    ctx.fillStyle = 'rgba(90,58,28,0.12)'; roundRect(ctx, lx - 8, ly - 8, lw + 16, ROWS * ROW_H + 16, 16); ctx.fill();
    if (!L.length) text(ctx, 'No letters yet.', lx + lw / 2, ly + 120, { size: 28, font: 'body', weight: 800, italic: true, color: '#8a6a4a', sw: 0 });
    for (let i = 0; i < ROWS; i++) {
      const m = L[this.scroll + i];
      if (!m) break;
      const r = { x: lx, y: ly + i * ROW_H, w: lw, h: ROW_H - 8 }, sel = this.scroll + i === this.sel, hot = inRect(r, mouse.x, mouse.y);
      R.rows.push(r);
      ctx.fillStyle = sel ? '#fff4d0' : hot ? 'rgba(255,248,220,0.8)' : 'rgba(255,248,230,0.5)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
      ctx.lineWidth = sel ? 4 : 2; ctx.strokeStyle = sel ? '#e0a020' : 'rgba(90,58,28,0.35)'; ctx.stroke();
      ctx.save(); if (m.read) ctx.globalAlpha *= 0.55;
      icon(ctx, 'icons/hub/mail_v1', r.x + 44, r.y + r.h / 2, 62, 'star', '#c89a4a');
      ctx.restore();
      text(ctx, tr(m.title), r.x + 88, r.y + 30, { size: 25, font: 'body', weight: m.read ? 700 : 900, color: '#2a1a0e', sw: 0, align: 'left', maxWidth: r.w - 170 });
      text(ctx, `${m.from}  ·  ${fmtDate(m.at)}`, r.x + 88, r.y + 62, { size: 19, font: 'body', weight: 700, color: '#7a5a3a', sw: 0, align: 'left', maxWidth: r.w - 170 });
      if (!m.claimed && hasRewards(m)) icon(ctx, 'icons/gift', r.x + r.w - 44, r.y + r.h / 2, 46, 'star', '#e0482a');
      else if (m.claimed && hasRewards(m)) text(ctx, 'Claimed', r.x + r.w - 20, r.y + r.h / 2, { size: 18, font: 'body', weight: 800, color: '#4a8a3a', sw: 0, align: 'right' });
      if (!m.read) { ctx.fillStyle = '#e8262e'; ctx.beginPath(); ctx.arc(r.x + 14, r.y + 14, 9, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff3d0'; ctx.stroke(); }
    }
    if (L.length > ROWS) text(ctx, `${this.scroll + 1}-${Math.min(L.length, this.scroll + ROWS)} of ${L.length}`, lx + lw / 2, ly + ROWS * ROW_H + 22, { size: 19, font: 'body', weight: 800, color: '#7a5a3a', sw: 0 });
    // ---- detail
    const dx = lx + lw + 50, dy = ly, dw = card.x + card.w - 50 - dx;
    const m = L[this.sel];
    if (m) {
      text(ctx, tr(m.title), dx, dy + 24, { size: 38, color: '#3a220e', sw: 0, align: 'left', maxWidth: dw });
      text(ctx, `From ${m.from}${m.fromCode ? '  (code ' + m.fromCode + ')' : ''}  ·  ${fmtDate(m.at)}`, dx, dy + 66, { size: 22, font: 'body', weight: 800, color: '#7a5a3a', sw: 0, align: 'left' });
      ctx.fillStyle = 'rgba(90,58,28,0.3)'; ctx.fillRect(dx, dy + 88, dw, 2);
      const lines = wrapLines(ctx, String(m.body).split(NL).map((ln) => tr(ln)).join(NL), 26, dw - 10, 'body', 700).slice(0, 9);   // per line: the PVP 'while you were away' letter has Thai rules per line
      lines.forEach((ln, i) => text(ctx, ln, dx, dy + 124 + i * 34, { size: 26, font: 'body', weight: 700, color: '#2a1a0e', sw: 0, align: 'left' }));
      const ry = dy + 140 + Math.max(3, lines.length) * 34;
      if (hasRewards(m)) {
        const partial = !m.claimed && m.left;
        text(ctx, m.claimed ? (m.kind === 'player' ? 'Attachments (claimed)' : 'Rewards (claimed)') : partial ? 'Still waiting for bag room' : m.kind === 'player' ? 'Attachments' : 'Rewards', dx, ry, { size: 24, font: 'body', weight: 900, color: partial ? '#a0402a' : '#6a4a2a', sw: 0, align: 'left' });
        let iy = ry + 22;
        if (m.heroes && m.heroes.length) {   // hero attachments: "SSR Generals x20" + a grid of faces (rainbow frames)
          const allSsr = m.heroes.every((id) => tierOf(id) === 'SSR');
          text(ctx, `${tr(allSsr ? 'SSR Generals' : 'Generals')} x${m.heroes.length}`, dx + dw, ry, { size: 24, font: 'body', weight: 900, color: allSsr ? '#b0308a' : '#6a4a2a', sw: 0, align: 'right' });
          iy += heroGrid(ctx, m.heroes, dx, iy, t, { faded: m.claimed }) + 6;
        }
        if (m.pets && m.pets.length) {   // pet attachments: "Pets x1" + the pets' pictures and names
          text(ctx, `${tr('Pets')} x${m.pets.reduce((a, e) => a + (e.n || 1), 0)}`, dx + dw, iy - 4, { size: 24, font: 'body', weight: 900, color: '#6a4a2a', sw: 0, align: 'right' });
          iy += petGrid(ctx, m.pets, dx, iy + 6, t, { faded: m.claimed }) + 12;
        }
        if (ticketTotal(m) > 0) {   // gacha pick tickets (2026-11-20): "ตั๋วเลือกขุนพล SS x2" - 3 raw tickets = 1 pick (game/gacha_rules.js TICKET_COST)
          const parts = Object.keys(m.tickets).filter((k) => m.tickets[k] > 0).map((k) => {
            const need = TICKET_COST[k] || 1, pick = Math.floor(m.tickets[k] / need);
            return { k, n: m.tickets[k], pick, col: (RARITY[k] && RARITY[k].col) || '#6a4a2a' };
          });
          let tx = dx;
          for (const q of parts) {
            const label = (isThai() ? `ตั๋วเลือกขุนพล ${q.k}` : `${q.k} Pick Ticket`) + ` x${q.pick || q.n}`;
            text(ctx, label, tx, iy + 14, { size: 26, font: 'body', weight: 900, color: m.claimed ? '#9a8a7a' : q.col, sw: 0, align: 'left' });
            tx += ctx.measureText(label).width + 40;
          }
          text(ctx, isThai() ? `(ตั๋ว ${parts.map((q) => q.k + ' x' + q.n).join(', ')} - แลกที่หน้าอัญเชิญ)` : `(${parts.map((q) => q.k + ' x' + q.n).join(', ')} raw tickets - exchange in the summon screen)`,
            dx, iy + 46, { size: 20, font: 'body', weight: 700, color: '#7a5a3a', sw: 0, align: 'left' });
          iy += 74;
        }
        rewardRow(ctx, partial ? { items: m.left } : m, dx, iy, 96, { t, faded: m.claimed });
      }
      const can = !m.claimed && hasRewards(m);
      const br = { x: dx + dw - 260, y: card.y + card.h - 120, w: 260, h: 70 };
      R.reply = R.block = null;
      if (m.kind === 'player' && m.fromCode) {   // a letter from another player: Reply (10 Star Tokens) / Block
        const has = hasRewards(m);   // player mail with attachments: Claim + Reply + Block
        R.claim = has ? pillButton(ctx, can ? 'Claim' : 'Claimed', br.x, br.y, br.w, br.h, { hot: inRect(br, mouse.x, mouse.y), disabled: !can, key: can ? 'Enter' : null }) : null;
        const off = has ? 280 : 0;
        const rr = { x: dx + dw - 260 - off, y: br.y, w: has ? 220 : 260, h: 70 }, bl = { x: rr.x - 210, y: br.y, w: 190, h: 70 };
        R.reply = pillButton(ctx, 'Reply', rr.x, rr.y, rr.w, rr.h, { hot: inRect(rr, mouse.x, mouse.y), color: '#3a6a9a', key: 'R' });
        R.block = pillButton(ctx, 'Block', bl.x, bl.y, bl.w, bl.h, { hot: inRect(bl, mouse.x, mouse.y), color: '#8a3a2a', key: 'B' });
      } else R.claim = pillButton(ctx, can ? 'Claim' : m.claimed && hasRewards(m) ? 'Claimed' : 'No rewards', br.x, br.y, br.w, br.h, { hot: inRect(br, mouse.x, mouse.y), disabled: !can, key: can ? 'Enter' : null });
    } else R.claim = null;
    const anyLeft = p && unclaimedCount(p) > 0;
    const ar = { x: lx, y: card.y + card.h - 120, w: 260, h: 70 };
    R.all = pillButton(ctx, 'Claim all', ar.x, ar.y, ar.w, ar.h, { hot: inRect(ar, mouse.x, mouse.y), disabled: !anyLeft, color: '#c88a1a', key: 'C' });
    const sm = { x: lx + 280, y: ar.y, w: 260, h: 70 };
    R.send = pillButton(ctx, 'Send Mail', sm.x, sm.y, sm.w, sm.h, { hot: inRect(sm, mouse.x, mouse.y), color: '#6a3a9a', key: 'N' });
    if (online.user && online.user.code) text(ctx, `Your code: ${online.user.code}`, card.x + 120, card.y + 100, { size: 20, font: 'body', weight: 800, color: '#6a3a9a', sw: 0, align: 'left' });
    if (this.flash) {
      const f = this.flash, a = Math.min(1, ((f.long ? 4.5 : 2.4) - f.t) / 0.4);
      if (f.pets && !f.heroes) {   // pet claim toast: a dark band with the pet picture + where to equip it
        const S = 96, n = Math.min(f.pets.length, 6), bw = Math.max(820, n * (S + 14) + 60), bh = 250, bx = W / 2 - bw / 2, by = card.y + card.h / 2 - bh / 2;
        ctx.save(); ctx.globalAlpha *= a;
        glow(ctx, W / 2, by + bh / 2, bw * 0.6, '#ffc83a', 0.3);
        ctx.fillStyle = 'rgba(20,10,30,0.93)'; roundRect(ctx, bx, by, bw, bh, 20); ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#ffc83a'; roundRect(ctx, bx, by, bw, bh, 20); ctx.stroke();
        text(ctx, f.msg, W / 2, by + 36, { size: 32, color: '#fff4dc', stroke: '#2a1406', sw: 5 });
        petGrid(ctx, f.pets.slice(0, 6), W / 2 - (n * (S + 14) - 14) / 2, by + 62, this.t, { size: S, ink: '#ffe8c0' });
        text(ctx, f.names, W / 2, by + bh - 24, { size: 22, font: 'body', weight: 800, color: '#ffe8c0', sw: 0, maxWidth: bw - 40 });
        ctx.restore();
      } else if (f.heroes) {   // hero claim toast: a dark band with the faces and the names
        const n = Math.min(f.heroes.length, 10), S = 58, bw = Math.max(820, n * (S + HERO_GAP) + 60), bh = 200, bx = W / 2 - bw / 2, by = card.y + card.h / 2 - bh / 2;
        ctx.save(); ctx.globalAlpha *= a;
        glow(ctx, W / 2, by + bh / 2, bw * 0.6, '#ff6ad0', 0.3);
        ctx.fillStyle = 'rgba(20,10,30,0.93)'; roundRect(ctx, bx, by, bw, bh, 20); ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = rainbowStroke(ctx, bx, by, bw, bh, this.t); roundRect(ctx, bx, by, bw, bh, 20); ctx.stroke();
        text(ctx, f.msg, W / 2, by + 36, { size: 32, color: '#fff4ff', stroke: '#2a1406', sw: 5 });
        heroGrid(ctx, f.heroes.slice(0, 10).map((h) => h.id), W / 2 - (n * (S + HERO_GAP) - HERO_GAP) / 2, by + 66, this.t, { size: S, cols: 10 });
        text(ctx, f.names, W / 2, by + bh - 28, { size: 20, font: 'body', weight: 800, color: '#ffe0f4', sw: 0, maxWidth: bw - 40 });
        ctx.restore();
      } else {
        glow(ctx, W / 2, card.y + card.h - 85, 260, f.warn ? '#ff8a5a' : '#7fe07f', 0.25 * a);
        text(ctx, f.msg, card.x + card.w / 2 + 20, card.y + card.h - 85, { size: 30, color: f.warn ? '#ffd0b0' : '#e8ffd8', stroke: '#2a1406', sw: 5, alpha: a });
      }
    }
    ctx.restore();
    const top = this.game.overlays[this.game.overlays.length - 1] === this;   // (Send Mail on top draws its own hints)
    if (t > 0.3 && !this.closing && top) hintRow(ctx, [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], 'Claim'], [['C'], 'Claim all'], [['N'], 'Send Mail'], [[anyTok('back')], 'Close']], { y: H - 30, size: 22 });
  }
}
