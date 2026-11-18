// QUESTS overlay (camp UI v2.1; game/quests.js + data/quests.js). Opened from the camp bottom bar (Quests, key Q):
// pushOverlay('quests', {go(target), onClose}). Two columns: DAILY quests (reset at local midnight) and WEEKLY quests
// (reset Monday 00:00), each row = title, what to do, progress bar, reward tiles and Claim / Claimed / Go; under each
// column the bonus chest for finishing them all. Header: Claim all + close. Footer: camp chores (Daily Reward,
// Battle Pass, Mailbox, townsfolk gifts) as clickable chips.
// Keys: arrows / WASD move (Left / Right = column), Enter / E / Space = Claim or Go, C = Claim all, Esc / Q = close.
// Pad: D-pad / stick, A, B. Mouse: hover + click (wheel not needed: everything fits on one page).
// Go targets (hub.questGo): 'expedition' | 'townbonds' | 'smith' | 'arena' | 'inventory' | 'daily' | 'mail' |
// 'battlepass' | 'pvp' | 'adventure' (adventure kinds only walk the hero to the signpost; nothing starts by itself).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, glow, roundRect, measure } from '../core/render.js';
import { tr, trv } from '../core/i18n.js';   // the whole page is translated (user 2026-11-05), words in i18n/th_quests.js
import { easeOutBack, clamp } from '../core/math.js';
import { icon, hintRow, anyTok, chunky } from './screens_ui.js';
import { activeProfile } from '../game/profile.js';
import { questView, claimQuest, claimBonus, claimAllQuests, campChores, questDemo } from '../game/quests.js';
import { overlayCard, closeButton, pillButton, rewardRow, rewardEntries, inRect, fmtHMS } from './camp_overlay_ui.js';

const CARD_W = 1780, CARD_H = 960, COL_W = 830, ROW_H = 104, TILE = 52;
/** Where a quest kind sends the player. */
export const KIND_GO = {
  exp_send: 'expedition', exp_claim: 'expedition', gift: 'townbonds', collect: 'townbonds', talk: 'townbonds', forge: 'smith',
  training: 'arena', box: 'inventory', daily: 'daily', pvp: 'pvp', room: 'adventure', run: 'adventure', win: 'adventure', boss: 'adventure',
};

export default class QuestsScene {
  constructor(game) { this.game = game; this.t = 0; this.col = 0; this.sel = 0; this.rects = {}; this.closing = 0; this.target = null; this.flash = null; this.pops = []; }
  enter(params = {}) {
    this.params = params; this.t = 0; this.closing = 0; this.target = null; this.flash = null; this.pops = [];
    this.p = params.profile || activeProfile(this.game);
    this.now = params.now || null;
    if (this.p && this.game.params && this.game.params.questdemo && !this.game._questDemo) { this.game._questDemo = 1; questDemo(this.p); }   // debug / shots
    this.refresh();
    // start on the first claimable row (daily first)
    for (const [c, v] of [[0, this.view.daily], [1, this.view.weekly]]) {
      const i = this.items(v).findIndex((it) => it.can);
      if (i >= 0) { this.col = c; this.sel = i; break; }
    }
    if (this.game.audio) this.game.audio.sfx('ui_card');
  }
  clock() { return this.now || Date.now(); }
  refresh() { this.view = this.p ? questView(this.p, this.clock()) : { daily: { rows: [], bonus: {} }, weekly: { rows: [], bonus: {} }, claimable: 0 }; this.chores = this.p ? campChores(this.p, this.clock()) : []; }
  /** Actionable items of a column: rows + the bonus chest. */
  items(v) { return [...v.rows.map((r) => ({ row: r, can: r.done && !r.claimed })), { bonus: v.bonus, can: !!v.bonus.ready }]; }
  colView(c) { return c === 0 ? this.view.daily : this.view.weekly; }
  act(c, i) {
    const v = this.colView(c), it = this.items(v)[i], scope = c === 0 ? 'daily' : 'weekly';
    if (!it) return;
    const au = this.game.audio;
    if (it.bonus) {
      const r = claimBonus(this.game, this.p, scope, this.clock());
      if (r.ok) this.reward(r, trv('{t} opened!', { t: v.bonus.title })); else { if (au) au.sfx('ui_back'); this.flash = { msg: trv(`Finish every ${scope} quest first ({have}/{n})`, { have: v.bonus.have, n: v.bonus.n }), t: 0, warn: true }; }
      return;
    }
    const row = it.row;
    if (row.claimed) { if (au) au.sfx('ui_back'); return; }
    if (row.done) { const r = claimQuest(this.game, this.p, scope, row.id, this.clock()); if (r.ok) this.reward(r, trv('{t} complete!', { t: row.title })); return; }
    const go = KIND_GO[row.kind];
    if (go) { this.target = go; if (au) au.sfx('ui_confirm'); this.close(true); }
  }
  reward(r, msg) {
    const au = this.game.audio;
    if (au) { au.sfx('pickup', { vol: 0.8 }); au.sfx('blessing', { vol: 0.4 }); }
    this.flash = { msg: r.mailed ? `${msg}  ${tr('(bag full: items sent to the Mailbox)')}` : msg, t: 0 };
    this.refresh();
  }
  claimAll() {
    const r = claimAllQuests(this.game, this.p, this.clock());
    if (!r.n) { if (this.game.audio) this.game.audio.sfx('ui_back'); this.flash = { msg: tr('Nothing to claim yet.'), t: 0, warn: true }; return; }
    this.reward(r, trv(r.n > 1 ? 'Claimed {n} rewards!' : 'Claimed {n} reward!', { n: r.n }));
  }
  close(quiet) { if (this.closing) return; this.closing = 0.0001; if (!quiet && this.game.audio) this.game.audio.sfx('ui_back', { vol: 0.6 }); }
  update(dt) {
    this.t += dt;
    if (this.flash) { this.flash.t += dt; if (this.flash.t > 2.6) this.flash = null; }
    if (this.closing) {
      this.closing += dt;
      if (this.closing > 0.14) {
        this.game.popOverlay();
        if (this.params.onClose) this.params.onClose();
        if (this.target && this.params.go) this.params.go(this.target);
      }
      return;
    }
    if (this.t < 0.25) return;
    if (!this.p) { this.close(true); return; }
    const m = input.menuAny(), mouse = input.mouse || {};
    if (m.back || input.pressedKey('Escape') || input.pressedKey('KeyQ')) { this.close(); return; }
    if (input.pressedKey('KeyC')) { this.claimAll(); return; }
    const n = this.items(this.colView(this.col)).length;
    const mv = () => { if (this.game.audio) this.game.audio.sfx('ui_move', { vol: 0.6 }); };
    if (m.up) { this.sel = (this.sel + n - 1) % n; mv(); }
    if (m.down) { this.sel = (this.sel + 1) % n; mv(); }
    if (m.left || m.right) { this.col = this.col ? 0 : 1; this.sel = Math.min(this.sel, this.items(this.colView(this.col)).length - 1); mv(); }
    let interact = false;
    for (const dev of input.connected()) { const st = input.state(dev); if (st.interactP) interact = true; }
    const R = this.rects;
    // hover moves the selection
    if (mouse.inside !== false) for (const h of R.hits || []) if (inRect(h.r, mouse.x, mouse.y)) { this.col = h.c; this.sel = h.i; break; }
    if (m.click) {
      if (inRect(R.close, mouse.x, mouse.y)) { this.close(); return; }
      if (inRect(R.all, mouse.x, mouse.y)) { this.claimAll(); return; }
      const ch = (R.chores || []).find((x) => inRect(x.r, mouse.x, mouse.y));
      if (ch) { this.target = ch.go; if (this.game.audio) this.game.audio.sfx('ui_confirm'); this.close(true); return; }
      const h = (R.hits || []).find((x) => inRect(x.btn || x.r, mouse.x, mouse.y));
      if (h) { this.col = h.c; this.sel = h.i; this.act(h.c, h.i); return; }
      if (R.card && !inRect(R.card, mouse.x, mouse.y)) { this.close(); return; }
    } else if (m.confirm || interact) this.act(this.col, this.sel);
  }
  render(ctx) {
    const t = this.t, out = this.closing ? Math.max(0, 1 - this.closing / 0.14) : 1, mouse = input.mouse || {};
    if (this.p && Math.floor(t * 2) !== this._tick) { this._tick = Math.floor(t * 2); this.refresh(); }   // countdowns + live progress
    ctx.save();
    const card = overlayCard(ctx, t, CARD_W, CARD_H, tr('Quests'), 'icons/hub/quests_v1', { alpha: out, dy: 0, glow: '#ff8a5a' });
    const R = this.rects = { card, hits: [], chores: [] };
    R.close = closeButton(ctx, card, inRect({ x: card.x + card.w - 74, y: card.y + 18, w: 54, h: 54 }, mouse.x, mouse.y));
    const anyClaim = this.view.claimable > 0;
    const ab = { x: card.x + card.w - 380, y: card.y + 26, w: 270, h: 60 };
    R.all = pillButton(ctx, anyClaim ? trv('Claim all ({n})', { n: this.view.claimable }) : tr('Claim all'), ab.x, ab.y, ab.w, ab.h, { hot: inRect(ab, mouse.x, mouse.y), disabled: !anyClaim, color: '#c88a1a', key: 'C' });
    text(ctx, tr('Daily quests reset at midnight  ·  weekly quests every Monday'), card.x + 136, card.y + 104, { size: 22, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'left' });
    this.column(ctx, 0, card.x + 40, card.y + 136, mouse);
    this.column(ctx, 1, card.x + card.w - 40 - COL_W, card.y + 136, mouse);
    // camp chores
    const cy = card.y + card.h - 54;
    if (this.chores.length) {
      const also = tr('Also waiting:');
      text(ctx, also, card.x + 44, cy, { size: 22, font: 'body', weight: 900, color: '#6a4a2a', sw: 0, align: 'left' });
      let x = card.x + 44 + measure(ctx, also, 22, 'body', 900) + 16;
      for (const c of this.chores) {
        const label = tr(c.label), w = measure(ctx, label, 20, 'body', 800) + 70, r = { x, y: cy - 22, w, h: 44 }, hot = inRect(r, mouse.x, mouse.y);
        ctx.fillStyle = hot ? '#fff2c8' : 'rgba(255,248,230,0.7)'; roundRect(ctx, r.x, r.y, r.w, r.h, 22); ctx.fill();
        ctx.lineWidth = hot ? 3 : 2; ctx.strokeStyle = hot ? '#e0a020' : 'rgba(90,58,28,0.4)'; ctx.stroke();
        icon(ctx, c.icon, x + 24, cy, 36, 'star', '#c89a4a');
        text(ctx, label, x + 48, cy + 1, { size: 20, font: 'body', weight: 800, color: '#3a220e', sw: 0, align: 'left' });
        R.chores.push({ r, go: c.go });
        x += w + 12;
        if (x > card.x + card.w - 200) break;
      }
    } else text(ctx, tr('Nothing else waiting in the camp.'), card.x + 44, cy, { size: 21, font: 'body', weight: 800, italic: true, color: '#8a6a4a', sw: 0, align: 'left' });
    if (this.flash) {
      const f = this.flash, a = Math.min(1, (2.6 - f.t) / 0.4), k = easeOutBack(clamp(f.t / 0.25, 0, 1));
      ctx.save(); ctx.globalAlpha *= a; ctx.translate(W / 2, card.y + card.h / 2); ctx.scale(k, k);
      glow(ctx, 0, 0, 420, f.warn ? '#ff8a5a' : '#ffd23f', 0.3);
      chunky(ctx, f.msg, 0, 0, f.warn ? 36 : 48, { gradient: f.warn ? ['#fff0e0', '#ff9a6a'] : ['#fffbe0', '#ffd23f'], maxWidth: CARD_W - 200 });
      ctx.restore();
    }
    ctx.restore();
    if (t > 0.3 && !this.closing) hintRow(ctx, [[[anyTok('move')], tr('Choose')], [[anyTok('confirm')], tr('Claim / Go')], [['C'], tr('Claim all')], [[anyTok('back')], tr('Close')]], { y: H - 26, size: 22 });
  }
  column(ctx, c, x, y, mouse) {
    const v = this.colView(c), t = this.t, scope = c === 0 ? 'Daily' : 'Weekly';
    // header
    ctx.fillStyle = c === 0 ? '#7a3a20' : '#3a2a6a'; roundRect(ctx, x, y, COL_W, 58, 16); ctx.fill();
    text(ctx, tr(`${scope} Quests`), x + 22, y + 30, { size: 32, color: '#fff3d0', stroke: '#1a0d06', sw: 4, align: 'left' });
    text(ctx, trv('{a}/{b} done  ·  resets in {t}', { a: v.done, b: v.total, t: fmtReset(v.resetMs) }), x + COL_W - 20, y + 30, { size: 21, font: 'body', weight: 800, color: '#ffe8b0', sw: 0, align: 'right' });
    let ry = y + 70;
    const items = this.items(v);
    items.forEach((it, i) => {
      const sel = this.col === c && this.sel === i;
      if (it.bonus) { this.bonusRow(ctx, c, i, x, ry + 6, it.bonus, sel, mouse); return; }
      const r = it.row, box = { x, y: ry, w: COL_W, h: ROW_H - 10 };
      ctx.fillStyle = r.claimed ? 'rgba(200,230,190,0.55)' : sel ? '#fff4d0' : 'rgba(255,248,230,0.55)'; roundRect(ctx, box.x, box.y, box.w, box.h, 14); ctx.fill();
      ctx.lineWidth = sel ? 4 : 2; ctx.strokeStyle = sel ? '#e0a020' : r.done && !r.claimed ? '#c2361c' : 'rgba(90,58,28,0.35)'; ctx.stroke();
      if (r.done && !r.claimed) glow(ctx, box.x + box.w - 90, box.y + box.h / 2, 120, '#ffd23f', 0.18 + Math.sin(t * 4) * 0.06);
      text(ctx, tr(r.title), box.x + 20, box.y + 26, { size: 25, font: 'body', weight: 900, color: '#2a1a0e', sw: 0, align: 'left', maxWidth: 330 });
      text(ctx, tr(r.desc), box.x + 20, box.y + 54, { size: 19, font: 'body', weight: 700, color: '#6a4a2a', sw: 0, align: 'left', maxWidth: 360 });
      // progress
      const bx = box.x + 20, bw = 270, by = box.y + 70;
      ctx.fillStyle = 'rgba(60,36,16,0.22)'; roundRect(ctx, bx, by, bw, 14, 7); ctx.fill();
      if (r.have > 0) { ctx.fillStyle = r.done ? '#5ab04a' : '#e0a020'; roundRect(ctx, bx, by, Math.max(14, bw * (r.have / r.n)), 14, 7); ctx.fill(); }
      text(ctx, `${r.have}/${r.n}`, bx + bw + 10, by + 8, { size: 18, font: 'body', weight: 900, color: '#4a2a10', sw: 0, align: 'left' });
      // reward
      rewardChips(ctx, r.reward, box.x + 400, box.y + box.h / 2, t, r.claimed);
      // button
      const btn = { x: box.x + box.w - 150, y: box.y + 20, w: 136, h: box.h - 40 };
      const go = KIND_GO[r.kind], adv = go === 'adventure' || !go;
      const label = r.claimed ? 'Claimed' : r.done ? 'Claim' : adv ? '' : 'Go';
      if (label) pillButton(ctx, tr(label), btn.x, btn.y, btn.w, btn.h, { disabled: r.claimed, color: r.done ? '#c2361c' : '#2e9447', hot: (sel || inRect(btn, mouse.x, mouse.y)) && !r.claimed });
      else text(ctx, tr(go ? 'Adventure!' : 'Keep going!'), btn.x + btn.w / 2, btn.y + btn.h / 2, { size: 19, font: 'body', weight: 900, italic: true, color: '#8a6a4a', sw: 0 });
      this.rects.hits.push({ c, i, r: box, btn: label ? btn : null });
      ry += ROW_H;
    });
  }
  bonusRow(ctx, c, i, x, y, b, sel, mouse) {
    const t = this.t, box = { x, y, w: COL_W, h: 112 };
    const g = ctx.createLinearGradient(0, y, 0, y + box.h);
    g.addColorStop(0, b.claimed ? '#d8e8c8' : '#ffe8a8'); g.addColorStop(1, b.claimed ? '#b8d0a0' : '#e8b84a');
    ctx.fillStyle = g; roundRect(ctx, box.x, box.y, box.w, box.h, 18); ctx.fill();
    ctx.lineWidth = sel ? 5 : 3; ctx.strokeStyle = sel ? '#c2361c' : '#8a5a1a'; ctx.stroke();
    if (b.ready) glow(ctx, box.x + 70, box.y + box.h / 2, 110, '#ffd23f', 0.35 + Math.sin(t * 5) * 0.1);
    const bob = b.ready ? Math.sin(t * 6) * 4 : 0;
    icon(ctx, 'items/golden_box', box.x + 66, box.y + box.h / 2 + bob, 86, 'star', '#c88a1a', { alpha: b.claimed ? 0.5 : 1 });
    text(ctx, tr(b.title), box.x + 126, box.y + 34, { size: 28, color: '#3a1a06', stroke: '#fff3d0', sw: 3, align: 'left' });
    text(ctx, `${tr(b.desc)}  (${b.have}/${b.n})`, box.x + 126, box.y + 68, { size: 19, font: 'body', weight: 800, color: '#5a3a1a', sw: 0, align: 'left', maxWidth: 300 });
    rewardChips(ctx, b.reward, box.x + 440, box.y + box.h / 2, t, b.claimed);
    const btn = { x: box.x + box.w - 150, y: box.y + 26, w: 136, h: 60 };
    pillButton(ctx, tr(b.claimed ? 'Opened' : b.ready ? 'Open!' : 'Locked'), btn.x, btn.y, btn.w, btn.h, { disabled: !b.ready, color: '#c2361c', hot: b.ready && (sel || inRect(btn, mouse.x, mouse.y)) });
    this.rects.hits.push({ c, i, r: box, btn: b.ready ? btn : null });
  }
}
/** Reward tiles (+ a BP XP pill) starting at x, centred on y. */
function rewardChips(ctx, r, x, y, t, faded) {
  const list = rewardEntries(r);
  const w = rewardRow(ctx, { items: list }, x, y - TILE / 2, TILE, { t, faded, gap: 6 });
  if (r && r.bpxp) {
    const bx = x + w + (w ? 8 : 0), s = `+${r.bpxp} BP`, bw = measure(ctx, s, 17, 'body', 900) + 18;
    ctx.save(); if (faded) ctx.globalAlpha *= 0.45;
    ctx.fillStyle = '#5a2a9a'; roundRect(ctx, bx, y - 14, bw, 28, 14); ctx.fill();
    text(ctx, s, bx + bw / 2, y + 1, { size: 17, font: 'body', weight: 900, color: '#ffe27a', sw: 0 });
    ctx.restore();
  }
}
function fmtReset(ms) { const h = Math.floor(ms / 3600000); return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : fmtHMS(ms); }
