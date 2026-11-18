// DAILY REWARD overlay (camp UI v2; game/daily.js). Opened from the camp's daily icon: pushOverlay('daily', {onClose}).
// Seven day cards in a row (claimed = faded + check, today = glowing gold frame, later days dim, Day 7 the big one),
// the streak line, and Claim (Enter / E / Space / click) or the countdown to the next local midnight. Esc closes.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, glow, roundRect } from '../core/render.js';
import { hintRow, anyTok, chunky } from './screens_ui.js';
import { activeProfile } from '../game/profile.js';
import { itemName } from '../data/items.js';
import { dailyState, claimDaily, rewardOfDay, DAILY_DAYS } from '../game/daily.js';
import { overlayCard, closeButton, pillButton, rewardRow, rewardEntries, inRect, fmtHMS } from './camp_overlay_ui.js';

const CARD_W = 1500, CARD_H = 700, DAY_W = 176, DAY_GAP = 18;

export default class DailyRewardScene {
  constructor(game) { this.game = game; this.t = 0; this.rects = {}; this.closing = 0; this.pop = 0; this.result = null; }
  enter(params = {}) {
    this.params = params; this.t = 0; this.closing = 0; this.pop = 0; this.result = null;
    this.p = params.profile || activeProfile(this.game);
    this.now = params.now || null;   // tests: a fixed clock
    if (this.game.audio) this.game.audio.sfx('ui_card');
  }
  clock() { return this.now || Date.now(); }
  claim() {
    const r = claimDaily(this.game, this.p, this.clock());
    const au = this.game.audio;
    if (!r.ok) { if (au) au.sfx('ui_back'); return; }
    this.result = r; this.pop = 0.0001;
    if (au) { au.sfx('pickup', { vol: 0.8 }); au.sfx('blessing', { vol: 0.5 }); }
  }
  close() { if (this.closing) return; this.closing = 0.0001; if (this.game.audio) this.game.audio.sfx('ui_back', { vol: 0.6 }); }
  update(dt) {
    this.t += dt;
    if (this.pop) this.pop += dt;
    if (this.closing) {
      this.closing += dt;
      if (this.closing > 0.16) { this.game.popOverlay(); if (this.params.onClose) this.params.onClose(this.result); }
      return;
    }
    if (this.t < 0.25) return;
    if (!this.p) { this.close(); return; }
    const m = input.menuAny(), mouse = input.mouse || {};
    if (m.back || input.pressedKey('Escape')) { this.close(); return; }
    let interact = false;
    for (const dev of input.connected()) { const st = input.state(dev); if (st.interactP) interact = true; }
    const st = dailyState(this.p, this.clock());
    if (m.click) {
      const R = this.rects;
      if (inRect(R.close, mouse.x, mouse.y)) { this.close(); return; }
      if (inRect(R.claim, mouse.x, mouse.y)) { if (!st.claimed) this.claim(); else this.close(); return; }
      if (R.card && !inRect(R.card, mouse.x, mouse.y)) { this.close(); return; }
    } else if (m.confirm || interact) { if (!st.claimed) this.claim(); else if (this.pop > 0.6 || !this.pop) this.close(); }
  }
  render(ctx) {
    const t = this.t, out = this.closing ? Math.max(0, 1 - this.closing / 0.16) : 1, mouse = input.mouse || {};
    ctx.save();
    const card = overlayCard(ctx, t, CARD_W, CARD_H, 'Daily Reward', 'icons/hub/daily_v1', { alpha: out, glow: '#ffb84a' });
    const R = this.rects = { card };
    R.close = closeButton(ctx, card, inRect({ x: card.x + card.w - 74, y: card.y + 18, w: 54, h: 54 }, mouse.x, mouse.y));
    if (!this.p) { ctx.restore(); return; }
    const st = dailyState(this.p, this.clock());
    const sub = st.missed && !st.claimed ? 'You missed a day, so the streak starts again at Day 1.' : 'Come back every day! Missing a day restarts the streak at Day 1.';
    text(ctx, sub, card.x + 136, card.y + 104, { size: 24, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'left', maxWidth: card.w - 240 });
    // ---- the 7 days
    const rowW = DAILY_DAYS * DAY_W + (DAILY_DAYS - 1) * DAY_GAP + 40;   // Day 7 is 40 px wider
    let x = W / 2 - rowW / 2;
    const y = card.y + 150, h = 330;
    R.days = [];
    for (let d = 1; d <= DAILY_DAYS; d++) {
      const big = d === DAILY_DAYS, w = DAY_W + (big ? 40 : 0);
      const done = st.claimed ? d <= st.day : d < st.day, today = d === st.day;
      const r = { x, y, w, h }; R.days.push(r);
      const A0 = ctx.globalAlpha;
      ctx.save();
      if (today) glow(ctx, x + w / 2, y + h / 2, w * 1.1, '#ffd23f', 0.3 + Math.sin(t * 4) * 0.08);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(ctx, x + 3, y + 6, w, h, 18); ctx.fill();
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, big ? '#ffe8a8' : today ? '#fff2c8' : '#f4e6c8'); g.addColorStop(1, big ? '#e8b84a' : today ? '#f0cc70' : '#d8c4a0');
      ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 18); ctx.fill();
      ctx.lineWidth = today ? 6 : 3; ctx.strokeStyle = today ? '#e0a020' : big ? '#b8862a' : '#8a6a4a'; ctx.stroke();
      if (!done && !today) ctx.globalAlpha *= 0.72;
      // header ribbon
      ctx.fillStyle = today ? '#c2361c' : big ? '#8a3ac8' : '#6a4a2a'; roundRect(ctx, x + 14, y + 12, w - 28, 44, 12); ctx.fill();
      text(ctx, `Day ${d}`, x + w / 2, y + 35, { size: 28, color: '#fff8e0', stroke: '#2a1206', sw: 4 });
      const rw = rewardOfDay(d), list = rewardEntries(rw), size = list.length > 2 ? 66 : list.length > 1 ? 78 : 104;
      if (list.length > 2) {   // 3 items: 2 + 1
        rewardRow(ctx, { items: list.slice(0, 2) }, x + w / 2, y + 86, size, { align: 'center', t, gap: 8 });
        rewardRow(ctx, { items: list.slice(2) }, x + w / 2, y + 86 + size + 8, size, { align: 'center', t, gap: 8 });
      } else rewardRow(ctx, { items: list }, x + w / 2, y + 100 + (list.length > 1 ? 20 : 0), size, { align: 'center', t, gap: 8 });
      const label = rw.gold ? `${rw.gold} Gold Tokens` : rw.stars ? 'Star Token + Box' : list.length > 2 ? 'Materials' : list.length ? itemName(list[0].id) : '';
      if (label) text(ctx, label, x + w / 2, y + h - 74, { size: 20, font: 'body', weight: 800, color: '#4a2a10', sw: 0, maxWidth: w - 16 });
      ctx.globalAlpha = A0;
      if (done) {   // check stamp
        ctx.fillStyle = 'rgba(40,120,40,0.18)'; roundRect(ctx, x, y, w, h, 18); ctx.fill();
        ctx.save(); ctx.translate(x + w / 2, y + h - 34);
        ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fillStyle = '#3a9a3a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#123a12'; ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-3, 8); ctx.lineTo(11, -8); ctx.stroke();
        ctx.restore();
      } else if (today) text(ctx, 'TODAY', x + w / 2, y + h - 34, { size: 26, color: '#c2361c', stroke: '#fff3d0', sw: 4 });
      ctx.restore();
      x += w + DAY_GAP;
    }
    // ---- claim / countdown
    // claimed: room for the countdown line under the button (it sat on the frame)
    const by = card.y + card.h - (st.claimed ? 150 : 120), bw = 360, bx = W / 2 - bw / 2;
    if (!st.claimed) R.claim = pillButton(ctx, `Claim Day ${st.day}`, bx, by, bw, 76, { hot: inRect({ x: bx, y: by, w: bw, h: 76 }, mouse.x, mouse.y), key: 'Enter' });
    else {
      R.claim = pillButton(ctx, 'Claimed today!', bx, by, bw, 76, { disabled: true });
      text(ctx, `Next reward in ${fmtHMS(st.next)}`, W / 2, by + 104, { size: 24, font: 'body', weight: 800, color: '#6a4a2a', sw: 0 });
    }
    text(ctx, `Streak: ${st.streak} day${st.streak === 1 ? '' : 's'}`, card.x + 60, by + 38, { size: 26, font: 'body', weight: 900, color: '#6a4a2a', sw: 0, align: 'left' });
    if (this.result && this.result.mailed) text(ctx, 'Bag full: the rest went to your Mailbox.', card.x + card.w - 60, by + 38, { size: 22, font: 'body', weight: 800, color: '#a0402a', sw: 0, align: 'right' });
    if (this.pop && this.pop < 1.4) {
      const a = Math.min(1, (1.4 - this.pop) / 0.4), s = 0.8 + Math.min(1, this.pop / 0.25) * 0.2;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, card.y + 320); ctx.scale(s, s);
      chunky(ctx, `Day ${this.result.day} claimed!`, 0, 0, 64, { gradient: ['#fffbe0', '#ffd23f'] });
      ctx.restore();
    }
    ctx.restore();
    if (t > 0.3 && !this.closing) hintRow(ctx, [[[anyTok('confirm')], st.claimed ? 'Close' : 'Claim'], [[anyTok('back')], 'Close']], { y: H - 30, size: 22 });
  }
}
