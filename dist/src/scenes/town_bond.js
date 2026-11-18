// TOWN FRIENDSHIP overlay (data/town_npcs.js + game/town_bonds.js): befriend Neko (shop prices) or Margaret (Explore
// parties) by donating materials and chatting once a day. Opened with game.pushOverlay('townbond', {npc, onClose}) from
// the Shop (F / "♥ Neko" pill), the Explore page (U / "Upgrade Explore") and the camp (F next to Neko / Margaret).
// Shows the eye-locked portrait, "Friendship Lv N / max", a big heart bar with %, the perk now / next, the wanted
// materials (have / given / need + Give per row), Give all, Talk (+2 % once per day), Level Up! (glows at 100 %), MAX.
// Input: mouse (hover / click), keyboard (WASD / arrows move, Space / Enter confirm, Esc back, T talk, G give all) and
// gamepad (stick / D-pad, A, B, Y talk, X give all). UI text English; the NPC's speech bubble is Thai in th mode.
import { act } from '../game/acts.js';   // paid actions go through the server
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, roundRect, measure, drawSprite, rgba } from '../core/render.js';
import { Particles } from '../core/particles.js';
import { easeOutBack, clamp } from '../core/math.js';
import { activeProfile, loadProfiles } from '../game/profile.js';
import { townInfo, giveItem, giveAll, talkTown, levelUp, townOf, seedTownDemo } from '../game/town_bonds.js';
import { TOWN_NPCS, TOWN_WEIGHT, TOWN_THANKS_LINES, TOWN_LEVELUP_LINES } from '../data/town_npcs.js';
import { itemName, materialRarity, RARITIES } from '../data/items.js';
import { chunky, cream, hintRow, anyTok, Pointer, INK, INK_SOFT } from './screens_ui.js';
import { itemTile, eyeLock, speechBubble, wrapLines } from './hub_ui.js';
import { navSpatial, bumpers, padFace, pillButton, backButton } from './hub_items.js';

const P0 = { x: 230, y: 70, w: 1460, h: 930 };
const LC = { x: P0.x + 40, w: 430 };                 // left column (portrait, heart, perks, Talk / Level Up)
const RC = { x: P0.x + 510, w: P0.w - 550 };         // right column (wanted materials)
const TAU = Math.PI * 2;
/** Per-NPC speech bubble [fill, border] + name gradient (Margaret = the default green). */
const BUBBLE = { neko: ['#fff0f4', '#5a1a24'], misa: ['#f0f6ff', '#1a2a5a'], pip: ['#fff4ec', '#6a1a10'] };
const NAME_GRAD = { neko: ['#fff0f4', '#ffb0c8'], misa: ['#f0f6ff', '#9ac8ff'], pip: ['#fff4ec', '#ffb08a'] };
const RAR_INK = { common: '#5a5246', rare: '#1a5ab0', epic: '#7a2ac0', legendary: '#a06a06' };

/** Heart path centred on (x, y), size s (width). */
function heartPath(ctx, x, y, s) {
  const k = s / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + k * 0.9);
  ctx.bezierCurveTo(x - k * 1.5, y - k * 0.1, x - k * 0.8, y - k * 1.25, x, y - k * 0.45);
  ctx.bezierCurveTo(x + k * 0.8, y - k * 1.25, x + k * 1.5, y - k * 0.1, x, y + k * 0.9);
  ctx.closePath();
}
/** Small solid heart icon (fonts may lack the ♥ glyph). */
export function heartIcon(ctx, x, y, s, color = '#e0306a') {
  ctx.save(); heartPath(ctx, x, y + s * 0.05, s); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = Math.max(1.5, s * 0.1); ctx.strokeStyle = '#2a0a12'; ctx.stroke(); ctx.restore();
}
/** A heart that fills from the bottom by frac. */
export function heartMeter(ctx, x, y, s, frac, t, full) {
  ctx.save();
  if (full) glow(ctx, x, y, s * 1.2, '#ff7aa8', 0.35 + Math.sin(t * 5) * 0.12);
  heartPath(ctx, x, y + 3, s); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  heartPath(ctx, x, y, s); ctx.fillStyle = '#5a2a34'; ctx.fill();
  ctx.save(); heartPath(ctx, x, y, s); ctx.clip();
  const top = y + s * 0.45 - s * 1.05 * clamp(frac, 0, 1);
  const g = ctx.createLinearGradient(0, y - s / 2, 0, y + s / 2);
  g.addColorStop(0, '#ff9ac0'); g.addColorStop(1, '#e0306a');
  ctx.fillStyle = g; ctx.fillRect(x - s, top, s * 2, s * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(x - s * 0.2, y - s * 0.2, s * 0.13, s * 0.08, -0.6, 0, TAU); ctx.fill();
  ctx.restore();
  heartPath(ctx, x, y, s); ctx.lineWidth = Math.max(3, s * 0.06); ctx.strokeStyle = '#2a0a12'; ctx.stroke();
  ctx.restore();
}
/** Round eye-locked portrait of a skin sprite (hub_ui.heroHead only knows heroes/<id>). */
export function npcHead(ctx, sprite, x, y, r, t, ring) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y + 4, r + 6, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r + 5, 0, TAU); ctx.fillStyle = '#1a0d06'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  const g = ctx.createRadialGradient(x, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#7a5a48'); g.addColorStop(1, '#3a2a20');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  const hh = r * 3.6, id = sprite + '_0', eye = eyeLock(id, hh * 0.86);
  const bob = Math.sin(t * 2.2) * r * 0.015;
  if (eye) drawSprite(ctx, eye.id, x, y + bob, { raw: true, ax: eye.ax, ay: eye.ay, scale: eye.scale });
  else if (assets.has(id)) drawSprite(ctx, id, x, y - r * 1.02 + hh, { h: hh });
  else { ctx.fillStyle = '#f2c8a0'; ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, TAU); ctx.fill(); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = Math.max(3, r * 0.08); ctx.strokeStyle = ring; ctx.stroke();
  ctx.restore();
}

export default class TownBondScene {
  constructor(game) {
    this.game = game; this.t = 0; this.ui = []; this.focus = 'give:0'; this.ptr = new Pointer(); this.padMem = {};
    this.parts = new Particles(); this.bubble = null; this.msg = null; this.leveled = 0; this.flash = 0; this.closing = false;
  }
  enter(params = {}) {
    const g = this.game;
    loadProfiles(g);
    this.params = params;
    this.p = activeProfile(g);
    this.npc = TOWN_NPCS[params.npc] ? params.npc : 'neko';
    this.N = TOWN_NPCS[this.npc];
    if (!this.p) { this.close(); return; }
    townOf(this.p);
    const gp = g.params || {};
    if (gp.towndemo && gp.towndemo !== '0') seedTownDemo(g, this.p, String(gp.towndemo));   // debug / shots
    this.info = townInfo(this.p, this.npc);
    this.focus = this.info.ready ? 'level' : this.info.maxed ? 'talk' : 'giveall';
    g.audio.sfx('ui_card');
    this.say(this.info.maxed ? TOWN_LEVELUP_LINES[0] : TOWN_THANKS_LINES[3], 3.6);
    if (gp.towntalk && gp.towntalk !== '0') this.talk();   // debug / shots: open with a talk line
  }
  say(s, dur = 3.2) { this.bubble = { s, t: 0, dur }; }
  toast(s, color = '#ffe08a') { this.msg = { s, t: 2.6, color }; }
  close() {
    if (this.closing) return;
    this.closing = true;
    const g = this.game;
    g.audio.sfx('ui_back');
    g.persist && g.persist();
    if (this.isOverlay) g.popOverlay(); else g.goto(this.params.back || 'hub', {}, 'fade');
    if (this.params && typeof this.params.onClose === 'function') { try { this.params.onClose({ npc: this.npc, leveled: this.leveled, lv: this.info && this.info.lv }); } catch (e) { console.warn('[townbond] onClose', e); } }
  }
  refresh() { this.info = townInfo(this.p, this.npc); }

  // ------------------------------------------------------------------ actions
  give(itemId) {
    act(this.game, 'town.give', { npc: this.npc, item: itemId }, (r) => this.afterGive(itemId, r));
  }
  afterGive(itemId, r) {
    const g = this.game;
    if (!r.ok) { g.audio.sfx('ui_back', { vol: 0.6 }); this.toast(r.msg, '#ffb0a0'); return; }
    g.audio.sfx('pickup', { vol: 0.8 });
    this.toast(`Gave ${r.n} ${itemName(itemId)}!`, '#b8f07a');
    this.thanks();
    const u = this.ui.find((x) => x.item === itemId);
    if (u) this.parts.burst('holy', u.r.x + u.r.w / 2, u.r.y + u.r.h / 2, 14, { r: 30, colors: ['#ff9ac0', '#ffe27a'] });
    this.refresh();
  }
  giveEverything() {
    const g = this.game;
    act(g, 'town.giveAll', { npc: this.npc }, (r) => {
    if (!r.ok) { g.audio.sfx('ui_back', { vol: 0.6 }); this.toast(r.msg || 'Nothing to give yet.', '#ffb0a0'); return; }
    g.audio.sfx('pickup', { vol: 0.9 }); g.audio.sfx('ui_confirm', { vol: 0.5 });
    this.toast(`Gave ${r.total} materials (${r.items.length} kind${r.items.length > 1 ? 's' : ''})!`, '#b8f07a');
    this.thanks();
    this.parts.burst('holy', LC.x + LC.w / 2, P0.y + 240, 30, { r: 80, colors: ['#ff9ac0', '#ffe27a'] });
    this.refresh();
    });
  }
  thanks() { this.say(TOWN_THANKS_LINES[Math.floor(Math.random() * TOWN_THANKS_LINES.length)], 2.8); this.flash = 1; }
  talk() {
    const g = this.game;
    act(g, 'town.talk', { npc: this.npc }, (r) => {
    if (r.ok === false) { g.audio.sfx('ui_back'); this.toast(r.msg || 'ทำรายการไม่สำเร็จ', '#ffb0a0'); return; }
    this.say(r.line, 4);
    g.audio.sfx('ui_card', { vol: 0.7 });
    if (r.gained) { this.toast(`+${r.gained}% friendship from today's chat!`, '#ff9ac0'); this.flash = 1; }
    else this.toast(this.info.maxed ? 'Best friends! (Chats no longer raise the heart.)' : this.info.talk >= 10 ? 'Chat bonus is full for this level.' : 'You already chatted today. Come back tomorrow!', '#e6d4ab');
    this.refresh();
    });
  }
  doLevel() {
    const g = this.game;
    if (this.info.maxed) { g.audio.sfx('ui_back', { vol: 0.6 }); this.toast('Already at max friendship!', '#ffe27a'); return; }
    act(g, 'town.level', { npc: this.npc }, (r) => {
    if (!r.ok) { g.audio.sfx('ui_back'); this.toast(r.msg, '#ffb0a0'); return; }
    this.leveled += 1;
    g.audio.sfx('level_up'); g.audio.sfx('blessing', { vol: 0.5 });
    this.parts.burst('confetti', LC.x + LC.w / 2, P0.y + 240, 70, { r: 140 });
    this.say(TOWN_LEVELUP_LINES[this.leveled % TOWN_LEVELUP_LINES.length], 3.6);
    this.toast(this.npc === 'margaret' ? `Explore Lv ${1 + r.lv}! ${r.parties} parties can explore at once.` : `${this.N.name} Friendship Lv ${r.lv}! ${this.N.perks[r.lv].replace(/^(Shop|MyBook|Fashion): /, '')}`, '#ffe27a');
    this.refresh();
    this.focus = this.info.maxed ? 'talk' : 'giveall';
    });
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    if (!this.p || this.closing) return;
    this.t += dt;
    this.parts.update(dt);
    this.flash = Math.max(0, this.flash - dt * 1.5);
    if (this.bubble) { this.bubble.t += dt; if (this.bubble.t > this.bubble.dur) this.bubble = null; }
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    if (this.t < 0.18) return;
    const m = input.menuAny(), ptr = this.ptr.update();
    bumpers(this.padMem);
    const ui = this.ui, idx = ui.findIndex((u) => u.id === this.focus);
    const k = ptr.x >= 0 ? ui.findIndex((u) => ptr.in(u.r)) : -1;
    if (ptr.moved && k >= 0) this.focus = ui[k].id;
    if (ptr.click) {
      if (k >= 0) { this.focus = ui[k].id; ui[k].act(); return; }
      if (!ptr.in(P0)) { this.close(); return; }
    }
    const dir = m.up ? 'up' : m.down ? 'down' : m.left ? 'left' : m.right ? 'right' : null;
    if (dir) {
      const n = idx < 0 ? 0 : navSpatial(ui.map((u) => u.r), idx, dir);
      if (ui[n] && n !== idx) { this.focus = ui[n].id; this.game.audio.sfx('ui_move', { vol: 0.6 }); }
    }
    if (m.confirm && idx >= 0) { ui[idx].act(); return; }
    if (m.back) { this.close(); return; }
    if (input.pressedKey('KeyT') || padFace(this.padMem, 'y')) { this.talk(); return; }
    if (input.pressedKey('KeyG') || padFace(this.padMem, 'x')) this.giveEverything();
  }

  // ------------------------------------------------------------------ render
  hit(id, r, act, extra = {}) { this.ui.push(Object.assign({ id, r, act }, extra)); return r; }
  isHot(id, r) { return this.focus === id || this.ptr.in(r); }
  render(ctx) {
    const t = this.t, I = this.info;
    ctx.fillStyle = `rgba(8,4,10,${0.7 * Math.min(1, t * 6)})`; ctx.fillRect(0, 0, W, H);
    if (!this.p || !I) return;
    this.ui = [];
    const k = easeOutBack(clamp(t / 0.25, 0, 1));
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
    panel(ctx, P0.x, P0.y, P0.w, P0.h, 'parchment', { seed: 141 });
    // header ribbon
    panel(ctx, W / 2 - 300, P0.y - 34, 600, 92, 'wood', { seed: 142 });
    chunky(ctx, 'TOWN FRIENDSHIP', W / 2, P0.y + 12, 48, { gradient: ['#fff0f4', '#ffb0c8'] });
    const bb = backButton(ctx, P0.x + P0.w - 30, P0.y + 30, 32, this.isHot('back', { x: P0.x + P0.w - 62, y: P0.y - 2, w: 64, h: 64 }));
    this.hit('back', bb, () => this.close());
    this.renderLeft(ctx, t, I);
    this.renderRight(ctx, t, I);
    ctx.restore();
    this.parts.render(ctx);
    if (this.bubble) {
      const b = this.bubble, pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
      speechBubble(ctx, b.s, LC.x + LC.w / 2, P0.y + 104, { size: 21, maxW: 320, pop: Math.max(0.2, pop), alpha: Math.min(1, (b.dur - b.t) / 0.3), fill: BUBBLE[this.npc] ? BUBBLE[this.npc][0] : '#f4fff0', border: BUBBLE[this.npc] ? BUBBLE[this.npc][1] : '#2a4a1a' });
    }
    if (this.msg) {
      const a = Math.min(1, this.msg.t * 3), w = Math.min(RC.w, measure(ctx, this.msg.s, 26, 'body', 800) + 60), mx = RC.x + RC.w / 2, my = P0.y + P0.h - 44;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(16,8,6,0.92)'; roundRect(ctx, mx - w / 2, my - 26, w, 52, 26); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = this.msg.color; ctx.stroke();
      text(ctx, this.msg.s, mx, my + 1, { size: 26, font: 'body', weight: 800, color: this.msg.color, sw: 0, maxWidth: w - 30 });
      ctx.restore();
    }
    const pad = input.lastKind === 'pad';
    ctx.fillStyle = 'rgba(8,4,10,0.94)'; ctx.fillRect(0, H - 52, W, 52);   // covers the hint row of the scene underneath
    hintRow(ctx, [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], 'Select'], [[pad ? 'pad:X' : 'G'], 'Give all'], [[pad ? 'pad:Y' : 'T'], 'Talk'], [[anyTok('back')], 'Back']], { y: H - 24, size: 22 });
  }
  renderLeft(ctx, t, I) {
    const cx = LC.x + LC.w / 2, N = this.N;
    // portrait
    glow(ctx, cx, P0.y + 200, 170, N.color, 0.22 + this.flash * 0.25);
    npcHead(ctx, N.sprite, cx, P0.y + 200, 104, t, I.maxed ? '#ffd23f' : '#e6cf96');
    chunky(ctx, N.name, cx, P0.y + 348, 50, { gradient: NAME_GRAD[this.npc] || ['#f4fff0', '#a8f0b0'] });
    text(ctx, N.title, cx, P0.y + 390, { size: 22, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
    // level pill
    const lab = `Friendship Lv ${I.lv} / ${I.max}`, lw = measure(ctx, lab, 24, 'display') + 40;
    ctx.fillStyle = '#7a1e3a'; roundRect(ctx, cx - lw / 2, P0.y + 416, lw, 42, 21); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd0e0'; ctx.stroke();
    text(ctx, lab, cx, P0.y + 438, { size: 24, color: '#fff0f4', sw: 0 });
    // heart + bar
    const hy = P0.y + 520, frac = I.pct / 100;
    heartMeter(ctx, LC.x + 52, hy, 84, frac, t, I.pct >= 100);
    const bx = LC.x + 104, bw = LC.w - 108, bh = 40;
    ctx.fillStyle = '#2a1418'; roundRect(ctx, bx, hy - bh / 2, bw, bh, bh / 2); ctx.fill();
    if (frac > 0) {
      ctx.save(); roundRect(ctx, bx, hy - bh / 2, bw, bh, bh / 2); ctx.clip();
      const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, '#ff7aa8'); g.addColorStop(1, '#e0306a');
      ctx.fillStyle = g; ctx.fillRect(bx, hy - bh / 2, bw * frac, bh);
      const sx = bx + ((t * 0.5) % 1.4) * bw * frac - 40, sg = ctx.createLinearGradient(sx, 0, sx + 80, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.4)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg; ctx.fillRect(bx, hy - bh / 2, bw * frac, bh);
      ctx.restore();
    }
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#2a0a12'; roundRect(ctx, bx, hy - bh / 2, bw, bh, bh / 2); ctx.stroke();
    text(ctx, I.maxed ? 'MAX' : `${Math.floor(I.pct)}%`, bx + bw / 2, hy + 1, { size: 30, color: '#fff8f0', stroke: '#2a0a12', sw: 5 });
    text(ctx, I.maxed ? 'Best friends forever!' : `Gifts ${Math.floor(I.donation)}%  ·  Chats +${I.talk}% (max 10%)`, bx + bw / 2, hy + 46, { size: 19, font: 'body', weight: 800, color: INK_SOFT, sw: 0, maxWidth: bw });
    // perks
    let py = P0.y + 612;
    ctx.fillStyle = 'rgba(90,58,28,0.14)'; roundRect(ctx, LC.x, py, LC.w, 120, 16); ctx.fill();
    text(ctx, 'NOW', LC.x + 18, py + 30, { size: 18, color: '#7a1e3a', sw: 0, align: 'left' });
    text(ctx, I.perk, LC.x + 80, py + 30, { size: 21, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: LC.w - 96 });
    text(ctx, 'NEXT', LC.x + 18, py + 82, { size: 18, color: '#2e7a3a', sw: 0, align: 'left' });
    text(ctx, I.nextPerk || 'Max level reached', LC.x + 80, py + 82, { size: 21, font: 'body', weight: 800, color: I.nextPerk ? '#2e7a3a' : INK_SOFT, sw: 0, align: 'left', maxWidth: LC.w - 96 });
    // Talk
    const tr = { x: LC.x, y: P0.y + 752, w: LC.w, h: 62 };
    pillButton(ctx, I.talkToday ? 'Talk  (chatted today)' : 'Talk  (+2% today)', tr.x, tr.y, tr.w, tr.h, { sel: this.isHot('talk', tr), color: I.talkToday ? '#6a5a48' : '#b0507a', size: 25 });
    this.hit('talk', tr, () => this.talk());
    // Level Up!
    const lr = { x: LC.x, y: P0.y + 830, w: LC.w, h: 74 };
    if (I.maxed) {
      ctx.fillStyle = '#5a3a1c'; roundRect(ctx, lr.x, lr.y, lr.w, lr.h, lr.h / 2); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
      chunky(ctx, 'MAX FRIENDSHIP!', lr.x + lr.w / 2, lr.y + lr.h / 2, 32);
    } else {
      if (I.ready) glow(ctx, lr.x + lr.w / 2, lr.y + lr.h / 2, lr.w * 0.75, '#ffd23f', 0.35 + Math.sin(t * 6) * 0.15);
      pillButton(ctx, 'Level Up!', lr.x, lr.y, lr.w, lr.h, { sel: this.isHot('level', lr) || (I.ready && Math.sin(t * 6) > 0), color: I.ready ? '#2e9447' : '#5a5048', disabled: !I.ready, size: 34 });
      this.hit('level', lr, () => this.doLevel());
    }
  }
  renderRight(ctx, t, I) {
    const x = RC.x, w = RC.w;
    if (I.maxed) {
      ctx.fillStyle = 'rgba(90,58,28,0.12)'; roundRect(ctx, x, P0.y + 110, w, 700, 24); ctx.fill();
      heartMeter(ctx, x + w / 2, P0.y + 300, 190, 1, t, true);
      chunky(ctx, 'BEST FRIENDS!', x + w / 2, P0.y + 470, 56, { gradient: ['#fff0f4', '#ff8ab0'] });
      text(ctx, `${this.N.name} is your friend for life.`, x + w / 2, P0.y + 530, { size: 26, font: 'body', weight: 800, color: INK, sw: 0 });
      text(ctx, I.perk, x + w / 2, P0.y + 580, { size: 28, color: '#2e7a3a', sw: 0, maxWidth: w - 40 });
      text(ctx, 'Chat with them any time. No more materials needed!', x + w / 2, P0.y + 630, { size: 22, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 });
      return;
    }
    text(ctx, `Wanted for Lv ${I.lv + 1}`, x + 4, P0.y + 120, { size: 34, color: '#5a2a0c', sw: 0, align: 'left' });
    const gr = { x: x + w - 230, y: P0.y + 94, w: 230, h: 54 };
    const any = I.rows.some((r) => r.left > 0 && r.have > 0);
    pillButton(ctx, 'Give all', gr.x, gr.y, gr.w, gr.h, { sel: this.isHot('giveall', gr), color: any ? '#c88a1a' : '#6a5a48', size: 26 });
    this.hit('giveall', gr, () => this.giveEverything());
    const n = I.rows.length, rh = 100, gap = n > 5 ? 10 : 16, y0 = P0.y + 166;
    I.rows.forEach((r, i) => {
      const y = y0 + i * (rh + gap), rar = materialRarity(r.id), RR = RARITIES[rar] || RARITIES.common, done = r.left <= 0;
      const row = { x, y, w, h: rh };
      ctx.fillStyle = done ? 'rgba(80,140,60,0.16)' : 'rgba(90,58,28,0.12)'; roundRect(ctx, x, y, w, rh, 18); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = done ? 'rgba(60,120,40,0.5)' : 'rgba(90,58,28,0.3)'; ctx.stroke();
      itemTile(ctx, { id: r.id, n: 1 }, x + 14, y + 12, 76, { count: false, glowT: t });
      text(ctx, itemName(r.id), x + 106, y + 32, { size: 27, color: INK, sw: 0, align: 'left', maxWidth: 260 });
      const rw = measure(ctx, RR.name, 19, 'body', 800);
      text(ctx, RR.name, x + 106, y + 68, { size: 19, font: 'body', weight: 800, color: RAR_INK[rar] || INK_SOFT, sw: 0, align: 'left' });
      heartIcon(ctx, x + 106 + rw + 22, y + 68, 20);
      text(ctx, `x${TOWN_WEIGHT[rar] || 1} each`, x + 106 + rw + 38, y + 68, { size: 19, font: 'body', weight: 800, color: '#a02a5a', sw: 0, align: 'left' });
      // progress (given / need)
      const px = x + 390, pw = 230;
      ctx.fillStyle = '#3a2a1a'; roundRect(ctx, px, y + 22, pw, 22, 11); ctx.fill();
      if (r.given > 0) { ctx.fillStyle = done ? '#5ac05a' : '#ff7aa8'; roundRect(ctx, px, y + 22, Math.max(22, pw * r.given / r.need), 22, 11); ctx.fill(); }
      text(ctx, `${r.given} / ${r.need}`, px + pw / 2, y + 34, { size: 17, color: '#fff8f0', stroke: '#1a0d06', sw: 3 });
      text(ctx, `In bag: ${r.have}`, px, y + 72, { size: 19, font: 'body', weight: 800, color: r.have > 0 ? '#2e6a2a' : '#a0402a', sw: 0, align: 'left' });
      // give button
      const br = { x: x + w - 186, y: y + 20, w: 170, h: 60 };
      const give = Math.min(r.have, r.left);
      if (done) { text(ctx, 'Done!', br.x + br.w / 2, br.y + br.h / 2, { size: 28, color: '#2e7a3a', sw: 0 }); }
      else {
        pillButton(ctx, give > 0 ? `Give ${give}` : 'None yet', br.x, br.y, br.w, br.h, { sel: this.isHot('give:' + i, br), color: give > 0 ? '#2e9447' : '#6a5a48', size: give > 999 ? 21 : 24 });
        this.hit('give:' + i, br, () => this.give(r.id), { item: r.id, row });
      }
    });
    const ty = y0 + n * (rh + gap) + 18;
    const tip = 'Rarer gifts fill the heart faster: Common x1  ·  Rare x3  ·  Epic x8  ·  Legendary x20';
    wrapLines(ctx, tip, 19, w, 'body', 700).forEach((l, j) => text(ctx, l, x + w / 2, ty + j * 24, { size: 19, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 }));
  }
}

export { rgba, cream };
