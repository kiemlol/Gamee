// NPC2 gift popup (game/npc_fetch.js): opened by scenes/hub_expedition.js when the player collects a returned camp
// townsfolk's haul (E nearby or a click): game.pushOverlay('npcgift', {id, got, kept, line, flavor, onClose}).
// A centred card pops in: the NPC's eye-locked portrait (expedition_bonds.bondPortrait) with its hand-over line in a
// speech bubble (Thai in th mode via speechBubble), "GIFTS FROM <NAME>!", where they found them, then one tile per item
// (icon, name in its rarity colour, "x7") popping in one by one with a sparkle and a rising chime (audio 'pickup').
// Items that did not fit show greyed with "Bag full - kept by <NAME>". Closes on click / E / Enter / Space / Esc /
// pad A or B, or by itself ~4 s after the last item. UI text is English (tr() handles Thai UI strings where they exist).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, glow, roundRect, panel } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { NPC_ROSTER } from '../data/explore_npcs.js';
import { itemName, materialRarity, RARITIES } from '../data/items.js';
import { chunky, hintRow, anyTok } from './screens_ui.js';
import { itemTile, speechBubble } from './hub_ui.js';
import { bondPortrait } from './expedition_bonds.js';

const TAU = Math.PI * 2;
const POP0 = 0.55, POP_GAP = 0.32, AUTO = 4;   // first item at 0.55 s, one every 0.32 s, auto close 4 s after the last
const TILE = 112, GAP = 34;

export default class NpcGiftScene {
  constructor(game) { this.game = game; this.t = 0; this.closing = 0; this.sparks = []; this.popped = 0; }
  enter(params = {}) {
    this.params = params;
    this.id = params.id; this.N = NPC_ROSTER[this.id] || { name: 'Friend', color: '#ffd890' };
    this.items = [...(params.got || []).map(([id, n]) => ({ id, n, kept: false })), ...(params.kept || []).map(([id, n]) => ({ id, n, kept: true }))];
    this.line = params.line || ''; this.flavor = params.flavor || '';
    const au = this.game.audio; if (au) au.sfx('blessing', { vol: 0.5 });
  }
  /** Seconds until the popup closes by itself. */
  get autoT() { return POP0 + Math.max(0, this.items.length - 1) * POP_GAP + AUTO; }
  close() {
    if (this.closing) return;
    this.closing = 0.0001;
    const au = this.game.audio; if (au) au.sfx('ui_confirm', { vol: 0.6 });
  }
  update(dt) {
    this.t += dt;
    for (const s of this.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 260 * dt; }
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    // pop the next item: sparkle + a chime rising one step per item
    while (this.popped < this.items.length && this.t >= POP0 + this.popped * POP_GAP) {
      const i = this.popped++, it = this.items[i], c = this.tileCenter(i);
      const col = it.kept ? '#b0a898' : (RARITIES[materialRarity(it.id)] || RARITIES.common).glow;
      for (let k = 0; k < (it.kept ? 6 : 16); k++) {
        const a = (k / 16) * TAU + Math.random() * 0.4, sp = 120 + Math.random() * 220;
        this.sparks.push({ x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, t: 0, life: 0.5 + Math.random() * 0.4, col, r: 3 + Math.random() * 4 });
      }
      const au = this.game.audio; if (au) au.sfx(it.kept ? 'ui_back' : 'pickup', { vol: it.kept ? 0.4 : 0.7, pitch: it.kept ? 1 : 1 + i * 0.125 });
    }
    if (this.closing) {
      this.closing += dt;
      if (this.closing >= 0.22) { this.game.popOverlay(); if (this.params.onClose) this.params.onClose(); }
      return;
    }
    if (this.t > this.autoT) { this.close(); return; }
    if (this.t < 0.35) return;   // the E / click that opened us
    const m = input.menuAny();
    let hit = m.confirm || m.back || m.start || m.click;
    for (const dev of input.connected()) { const st = input.state(dev); if (st.interactP) hit = true; }
    if (hit) {
      if (this.popped < this.items.length) { this.t = POP0 + this.items.length * POP_GAP; }   // first press: show everything
      else this.close();
    }
  }
  card() { const w = Math.max(860, this.items.length * (TILE + GAP) + 160), h = 540; return { x: (W - w) / 2, y: (H - h) / 2 + 50, w, h }; }
  tileCenter(i) {
    const c = this.card(), n = this.items.length, row = n * TILE + (n - 1) * GAP;
    return { x: W / 2 - row / 2 + i * (TILE + GAP) + TILE / 2, y: c.y + 282 };
  }
  render(ctx) {
    const t = this.t, out = this.closing ? clamp(1 - this.closing / 0.22, 0, 1) : 1;
    const k = clamp(t / 0.32, 0, 1), sc = (0.6 + 0.4 * easeOutBack(k)) * (0.9 + 0.1 * out), a = clamp(t / 0.18, 0, 1) * out;
    ctx.save();
    ctx.globalAlpha = a * 0.72; ctx.fillStyle = '#08040a'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    const c = this.card(), cx = W / 2, cy = c.y + c.h / 2;
    ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
    glow(ctx, cx, c.y + 60, 520, '#ffd23f', 0.18 + Math.sin(t * 3) * 0.04);
    panel(ctx, c.x, c.y, c.w, c.h, 'parchment');
    ctx.lineWidth = 5; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, c.x + 6, c.y + 6, c.w - 12, c.h - 12, 22); ctx.stroke();
    // portrait over the top edge + the NPC's hand-over line
    const px = cx, py = c.y - 8;
    glow(ctx, px, py, 150, this.N.color || '#ffd890', 0.45);
    bondPortrait(ctx, this.id, px, py, 74, { ring: '#ffd23f' });
    const name = String(this.N.name || 'Friend');
    chunky(ctx, `GIFTS FROM ${name.toUpperCase()}!`, cx, c.y + 118, 52, { maxWidth: c.w - 80 });
    if (this.flavor) text(ctx, this.flavor, cx, c.y + 172, { size: 26, font: 'body', weight: 700, color: '#5a3a1c', sw: 0, maxWidth: c.w - 100 });
    // item tiles
    this.items.forEach((it, i) => {
      const pt = t - (POP0 + i * POP_GAP);
      if (pt < 0) return;
      const e = easeOutBack(clamp(pt / 0.3, 0, 1)), p = this.tileCenter(i);
      const rar = RARITIES[materialRarity(it.id)] || RARITIES.common;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(e, e);
      if (!it.kept) glow(ctx, 0, 0, TILE * 0.95, rar.glow, 0.28 + Math.sin(t * 4 + i) * 0.06);
      itemTile(ctx, { id: it.id, n: it.n }, -TILE / 2, -TILE / 2, TILE, { count: false, faded: it.kept, glowT: t });
      // "x7" badge
      const bw = 64, by = TILE / 2 - 8;
      ctx.fillStyle = it.kept ? '#6a6258' : '#2a1406'; roundRect(ctx, TILE / 2 - bw + 10, by - 18, bw, 36, 18); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = it.kept ? '#a8a090' : '#ffd23f'; ctx.stroke();
      text(ctx, `x${it.n}`, TILE / 2 - bw / 2 + 10, by + 1, { size: 24, font: 'body', weight: 800, color: it.kept ? '#d8d0c0' : '#ffe8a0', sw: 0 });
      ctx.restore();
      const nm = itemName(it.id), na = clamp(pt / 0.25, 0, 1);
      text(ctx, nm, p.x, p.y + TILE / 2 + 34, { size: 21, font: 'body', weight: 800, color: it.kept ? '#8a8276' : rar.id === 'common' ? '#4a3a26' : (rar.ink || rar.dark), sw: 0, maxWidth: TILE + GAP - 6, alpha: na });
      if (!it.kept && rar.id !== 'common') text(ctx, rar.name, p.x, p.y + TILE / 2 + 58, { size: 16, font: 'body', weight: 800, color: rar.dark, sw: 0, alpha: na });
      if (it.kept) text(ctx, 'kept', p.x, p.y + TILE / 2 + 58, { size: 16, font: 'body', weight: 800, color: '#a0402a', sw: 0, alpha: na });
    });
    // sparkles
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      const f = 1 - s.t / s.life;
      ctx.globalAlpha = a * f; ctx.fillStyle = s.col;
      ctx.beginPath();
      for (let j = 0; j < 4; j++) { const an = j * Math.PI / 2 + s.t * 6; ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.cos(an) * s.r * 2.2 * f, s.y + Math.sin(an) * s.r * 2.2 * f); }
      ctx.lineWidth = 2; ctx.strokeStyle = s.col; ctx.stroke();
      ctx.arc(s.x, s.y, s.r * 0.6 * f, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // footer
    const kept = this.items.some((it) => it.kept), done = this.popped >= this.items.length;
    const fa = done ? clamp((t - (POP0 + this.items.length * POP_GAP)) / 0.3, 0, 1) : 0;
    if (kept) text(ctx, `Bag full — kept by ${name}`, cx, c.y + c.h - 92, { size: 24, font: 'body', weight: 800, color: '#a0402a', sw: 0, alpha: fa });
    text(ctx, kept ? `${name} keeps the rest until your bag has room` : `${name} will set out again later`, cx, c.y + c.h - 50, { size: 24, font: 'body', weight: 700, color: '#6a4a2a', sw: 0, alpha: fa, maxWidth: c.w - 80 });
    ctx.restore();
    // the spoken line (not scaled with the card so the Thai stays crisp) + close hint
    if (this.line && t > 0.25) speechBubble(ctx, this.line, cx + 150, c.y - 66, { size: 22, maxW: 420, pop: Math.min(1, (t - 0.25) / 0.15), alpha: a, border: '#2a1a0e' });
    if (t > 0.6) {
      ctx.save(); ctx.globalAlpha = a;
      hintRow(ctx, [[[anyTok('confirm')], 'Close']], { y: H - 30, size: 24 });
      ctx.restore();
    }
  }
}
