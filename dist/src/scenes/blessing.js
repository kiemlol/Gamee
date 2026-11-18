// STORYBOOK BLESSING coin flip (GDD §5 reworked, user 2026-10-21), owned by the Run agent. params {rare, source}
// A big gold coin is tossed (Space / click / tap / pad A, or by itself after a few seconds; AUTO tosses it too):
//   HEADS (sun) -> coinRules().dealMin..dealMax blessing cards (seeded, default 4-6) fan out of the coin, a roulette
//                  hops between them and lands on coinRules().picks of them (default 2).
//   The picked card(s) then pop up to the centre big and readable (~1.5 s, a press continues), and settle back.
//   TAILS (moon) -> one blessing card in the middle, red curse cards left / right; the roulette lands on ONE of them.
//   A TAILS coin spends a Reroll token (run.rerolls: per act + campfire) and flips again on its own ("RE-FLIP!").
// Everything is rolled from the run's seeded rng on enter (game/run.js rollCoinBlessing) and applied once at the end
// (applyCoinBlessing); the scene only animates the plan. params.variant 'boss' = the BOSS coin after an act boss
// (game/run.js COIN_DECKS.boss: 6 red + 2 blessings; HEADS picks a blessing, TAILS any card; replaced ECLIPSE BARGAIN). Confirm / click during the show speeds it up.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { createCanvas } from '../core/env.js';
import { text, vignette, glow, starPath, rgba } from '../core/render.js';
import { footerHints } from '../core/ui.js';
import { Particles } from '../core/particles.js';
import { clamp, easeOutBack, easeOutCubic, createRng } from '../core/math.js';
import { BLESSINGS } from '../data/blessings.js';
import { CURSES } from '../data/curses.js';
import { BIOMES } from '../data/biomes.js';
import { rollCoinBlessing, applyCoinBlessing, currentNode } from '../game/run.js';
import { coinRules } from '../data/config.js';
import { drawBackdrop, tornBorder, bottomBand, bigTitle, drawCard, raysBehind, sparkle, CARD_W, CARD_H } from '../game/run_ui.js';

const TAU = Math.PI * 2;
const COIN_R = 150, COIN_X = W / 2, COIN_Y = 610;      // the toss stage
const SMALL_R = 54, SMALL_X = W / 2 - 190, SMALL_Y = 282; // the coin parks here while the cards play
const FLIP_T = 1.25, AUTO_FLIP = 3.5, LEAVE_T = 1.6;
const ZOOM_T = 0.45, HOLD_T = 1.5, REVEAL_Y = 555;   // the picked cards zoom to the centre, hold, settle back (user 2026-10-21)

// ------------------------------------------------------------------ coin faces (procedural, cached)
const faces = {};
function coinFace(heads) {
  const k = heads ? 'h' : 't';
  if (faces[k] !== undefined) return faces[k];
  const R = COIN_R, S = R * 2 + 8, c = createCanvas(S, S), g = c && c.getContext('2d');
  faces[k] = c || null;
  if (!g) return faces[k];
  try {
    const cx = S / 2, cy = S / 2;
    const pal = heads ? { hi: '#fff6c0', mid: '#f4c23a', lo: '#a8620e', rim: '#7a3e06', ink: '#6a3404', glow: '#fff0a0' }
      : { hi: '#f2ecff', mid: '#9d8ad6', lo: '#3c2c6a', rim: '#24163e', ink: '#1c0f30', glow: '#e8dcff' };
    // body
    let gr = g.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    gr.addColorStop(0, pal.hi); gr.addColorStop(0.55, pal.mid); gr.addColorStop(1, pal.lo);
    g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = gr; g.fill();
    g.lineWidth = 7; g.strokeStyle = pal.rim; g.stroke();
    // milled rim ticks
    g.save(); g.translate(cx, cy);
    for (let i = 0; i < 48; i++) { g.rotate(TAU / 48); g.fillStyle = rgba(pal.rim, 0.55); g.fillRect(-2, -R + 5, 4, 12); }
    g.restore();
    // inner ring
    g.beginPath(); g.arc(cx, cy, R * 0.8, 0, TAU); g.lineWidth = 5; g.strokeStyle = rgba(pal.rim, 0.8); g.stroke();
    g.beginPath(); g.arc(cx, cy, R * 0.8 - 6, 0, TAU); g.lineWidth = 2; g.strokeStyle = rgba(pal.hi, 0.7); g.stroke();
    if (!heads) { g.beginPath(); g.arc(cx, cy, R * 0.86, 0, TAU); g.lineWidth = 3; g.strokeStyle = 'rgba(230,50,70,0.75)'; g.stroke(); }
    // ring dots
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.arc(cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9, 3.4, 0, TAU); g.fillStyle = heads ? '#fff6c8' : (i % 3 ? '#e8dcff' : '#ff5a6a'); g.fill(); }
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (heads) {
      // sun: rays + round smiling face
      g.save(); g.translate(cx, cy);
      for (let i = 0; i < 12; i++) {
        g.rotate(TAU / 12);
        g.beginPath(); g.moveTo(-13, -R * 0.4); g.lineTo(0, -R * (i % 2 ? 0.66 : 0.74)); g.lineTo(13, -R * 0.4); g.closePath();
        g.fillStyle = '#ffe680'; g.fill(); g.lineWidth = 4; g.strokeStyle = pal.ink; g.stroke();
      }
      g.restore();
      gr = g.createRadialGradient(cx - 14, cy - 16, 4, cx, cy, R * 0.44);
      gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.6, '#ffd84a'); gr.addColorStop(1, '#f0a020');
      g.beginPath(); g.arc(cx, cy, R * 0.42, 0, TAU); g.fillStyle = gr; g.fill(); g.lineWidth = 5; g.strokeStyle = pal.ink; g.stroke();
      g.fillStyle = pal.ink;
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 20, cy - 8, 6, 9, 0, 0, TAU); g.fill(); }
      g.beginPath(); g.arc(cx, cy + 8, 20, 0.15 * Math.PI, 0.85 * Math.PI); g.lineWidth = 5; g.strokeStyle = pal.ink; g.stroke();
      g.fillStyle = 'rgba(255,120,90,0.45)';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 36, cy + 10, 9, 6, 0, 0, TAU); g.fill(); }
    } else {
      // moon: crescent with a sleepy stitched face + stars
      const m = createCanvas(S, S), mg = m && m.getContext('2d');
      if (mg) {
        mg.beginPath(); mg.arc(cx, cy, R * 0.5, 0, TAU); mg.fillStyle = '#f4efff'; mg.fill();
        mg.globalCompositeOperation = 'destination-out';
        mg.beginPath(); mg.arc(cx + R * 0.26, cy - R * 0.1, R * 0.42, 0, TAU); mg.fill();
        mg.globalCompositeOperation = 'source-atop';
        const mgr = mg.createLinearGradient(cx - R * 0.5, 0, cx, 0); mgr.addColorStop(0, '#fffaff'); mgr.addColorStop(1, '#bfb0ea');
        mg.fillStyle = mgr; mg.fillRect(0, 0, S, S);
        g.drawImage(m, 0, 0);
      }
      g.fillStyle = pal.ink; g.strokeStyle = pal.ink; g.lineWidth = 4;
      g.beginPath(); g.arc(cx - R * 0.3, cy - 6, 8, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();            // closed eye
      g.beginPath(); g.moveTo(cx - R * 0.36, cy + 26); g.lineTo(cx - R * 0.2, cy + 34); g.stroke();           // stitched frown
      for (let i = 0; i < 3; i++) { const x = cx - R * 0.34 + i * 8, y = cy + 27 + i * 2.6; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 2, y + 6); g.stroke(); }
      for (const [x, y, r] of [[0.28, -0.32, 14], [0.4, 0.12, 9], [0.12, 0.36, 7], [-0.05, -0.46, 6]]) {
        starPath(g, cx + R * x, cy + R * y, r, 0.42, 5); g.fillStyle = '#fff2ff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = pal.ink; g.stroke();
      }
    }
    // shine
    g.save(); g.beginPath(); g.arc(cx, cy, R - 4, 0, TAU); g.clip();
    g.globalCompositeOperation = 'lighter';
    const sh = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    sh.addColorStop(0.18, 'rgba(255,255,255,0)'); sh.addColorStop(0.3, 'rgba(255,255,255,0.32)'); sh.addColorStop(0.4, 'rgba(255,255,255,0)');
    g.fillStyle = sh; g.fillRect(0, 0, S, S);
    g.restore();
  } catch (e) { /* */ }
  return faces[k];
}
/** Coin at (x, y), radius r; ang = toss rotation (cos >= 0 shows HEADS when the coin started on HEADS). */
function drawCoin(ctx, x, y, r, ang, glowA = 0.4) {
  const cs = Math.cos(ang), sy = Math.max(0.05, Math.abs(cs)), heads = cs >= 0;
  const th = r * 0.13 * Math.sqrt(1 - sy * sy) + r * 0.03;   // rim thickness seen edge-on
  glow(ctx, x, y, r * 2.6, heads ? '#ffd860' : '#b48cff', glowA);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + r + 40, r * 0.8, 14, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = heads ? '#8a4a0a' : '#2a1a48';
  ctx.beginPath(); ctx.ellipse(x, y + th, r, r * sy, 0, 0, TAU); ctx.fill();
  ctx.translate(x, y); ctx.scale(r / COIN_R, (r / COIN_R) * sy);
  const img = coinFace(heads);
  if (img) ctx.drawImage(img, -img.width / 2, -img.height / 2);
  else { ctx.beginPath(); ctx.arc(0, 0, COIN_R, 0, TAU); ctx.fillStyle = heads ? '#f4c23a' : '#9d8ad6'; ctx.fill(); }
  ctx.restore();
}

export default class BlessingScene {
  constructor(game) { this.game = game; this.t = 0; this.parts = new Particles(); }
  enter(params = {}) {
    const run = this.game.run;
    if (!run) { this.game.goto('title'); return; }
    this.rare = !!params.rare;
    this.variant = params.variant === 'boss' ? 'boss' : 'normal';   // boss: after an act boss (6 red + 2 blessings), user 2026-10-21
    this.left = false; this.fast = false; this.results = null;
    this.plan = rollCoinBlessing(run, this.rare, coinRules(), this.variant);
    this.vis = createRng(this.plan.seed || 1);       // visual-only (roulette hops)
    this.flipIdx = -1; this.ang = 0; this.coinFlying = false;
    this.spent = 0;                                   // Reroll tokens shown as used so far
    this.banner = null; this.reflipT = -1;
    this.cards = this.plan.cards.map((c, i) => ({ ...c, def: c.kind === 'curse' ? CURSES[c.id] : BLESSINGS[c.id],
      level: ((c.kind === 'curse' ? run.curses : run.blessings)[c.id] || 0) + 1, flip: 0, fly: 0, delay: 0.2 + i * 0.09, flash: 0, locked: false }));
    this.layout();
    this.picked = [];                                 // indices the roulette landed on so far
    this.roul = null; this.hl = -1;
    this.phase = 'ready'; this.phaseT = 0; this.chosenT = 0;
    const node = currentNode(run);
    const biome = BIOMES[(this.variant === 'boss' ? run.map.biome : node && node.biome) || run.map.biome] || BIOMES.forest;
    this.bgId = this.variant === 'boss' ? biome.arenas[1] || biome.arenas[0] : biome.arenas[0];
    this.game.audio.music('calm');
    this.game.audio.sfx('blessing');
  }
  /** Card centers + scales for the plan (HEADS: one row of up to 8; TAILS: bigger, red | blessing | red). */
  layout() {
    const n = this.cards.length, heads = this.plan.heads;
    const gap = n > 5 ? 26 : heads ? 30 : 60;
    const sc = Math.min(heads ? 0.56 : 0.72, (1700 - (n - 1) * gap) / (n * CARD_W));
    const step = CARD_W * sc + gap, cy = heads ? 640 : 632;
    this.cards.forEach((c, i) => { c.sc = sc; c.cx = W / 2 + (i - (n - 1) / 2) * step; c.cy = cy; });
    this.cardSc = sc;
  }
  /** Toss (the first flip, or a TAILS re-flip). */
  flip() {
    if (this.flipIdx >= this.plan.flips.length - 1) return;
    this.flipIdx++;
    const heads = this.plan.flips[this.flipIdx];
    let m = 10;
    if ((Math.cos(this.ang + Math.PI * m) >= 0) !== heads) m++;
    this.flipFrom = this.ang; this.flipTo = this.ang + Math.PI * m;
    this.phase = 'flip'; this.phaseT = 0; this.banner = null; this.reflipT = -1;
    this.game.audio.sfx('dash', { vol: 0.7, pitch: 1.2 }); this.game.audio.sfx('ui_card', { pitch: 1.3 });
  }
  pressed() { const m = input.menuAny(); return m.confirm || m.click; }
  coinPos() {
    if (this.phase === 'ready') return { x: COIN_X, y: COIN_Y + Math.sin(this.t * 2.4) * 10, r: COIN_R };
    if (this.phase === 'flip') { const u = clamp(this.phaseT / FLIP_T, 0, 1); return { x: COIN_X, y: COIN_Y - 270 * 4 * u * (1 - u), r: COIN_R * (1 + 0.2 * Math.sin(u * Math.PI)) }; }
    if (this.phase === 'result') { const b = this.phaseT < 0.25 ? Math.sin(this.phaseT / 0.25 * Math.PI) * 24 : 0; return { x: COIN_X, y: COIN_Y - b, r: COIN_R }; }
    const p = easeOutCubic(clamp((this.phase === 'deal' ? this.phaseT : 9) / 0.5, 0, 1));
    return { x: COIN_X + (SMALL_X - COIN_X) * p, y: COIN_Y + (SMALL_Y - COIN_Y) * p, r: COIN_R + (SMALL_R - COIN_R) * p };
  }
  update(dt) {
    this.t += dt;
    const run = this.game.run;
    if (!run || !this.plan) return;
    const press = this.pressed();
    const showy = this.phase === 'flip' || this.phase === 'result' || this.phase === 'deal' || this.phase === 'roulette';
    if (press && showy) this.fast = true;
    const sdt = this.fast && showy ? dt * 2.6 : dt;
    this.phaseT += sdt;
    this.parts.update(sdt);
    if (Math.random() < dt * 10) this.parts.emit('mote', 60 + Math.random() * (W - 120), 300 + Math.random() * 700, { n: 1 });
    for (const c of this.cards) c.flash = Math.max(0, c.flash - sdt * 3);
    const au = this.game.audio;
    if (this.phase === 'ready') {
      if ((press && this.phaseT > 0.35) || this.phaseT >= AUTO_FLIP) this.flip();
      return;
    }
    if (this.phase === 'flip') {
      const u = clamp(this.phaseT / FLIP_T, 0, 1);
      this.ang = this.flipFrom + (this.flipTo - this.flipFrom) * easeOutCubic(u);
      if (u >= 1) {
        this.ang = this.flipTo;
        const heads = this.plan.flips[this.flipIdx];
        this.phase = 'result'; this.phaseT = 0;
        this.banner = { heads, t: 0 };
        this.parts.burst(heads ? 'holy' : 'magic', COIN_X, COIN_Y, 46, { r: 190 });
        if (heads) this.parts.burst('confetti', COIN_X, COIN_Y - 60, 40, { r: 120 });
        else this.parts.burst('shadow', COIN_X, COIN_Y, 18, { r: 150 });
        au.sfx('hit_heavy', { vol: 0.5, pitch: 1.5 }); au.sfx('pickup', { vol: 0.9 });
        au.sfx(heads ? 'blessing' : 'curse', { vol: 0.6 });
      }
      return;
    }
    if (this.phase === 'result') {
      const more = this.flipIdx < this.plan.flips.length - 1;   // TAILS with a Reroll token left -> RE-FLIP
      if (more) {
        if (this.phaseT >= 0.9 && this.reflipT < 0) {
          this.reflipT = 0; this.spent++;
          this.parts.burst('holy', 250, 935, 24, { r: 70 });
          au.sfx('im_chime', { vol: 0.8 }); au.sfx('ui_card', { pitch: 1.5 });
        }
        if (this.phaseT >= 1.55) this.flip();
      } else if (this.phaseT >= 1.15) {
        this.phase = 'deal'; this.phaseT = 0;
        au.sfx('ui_card');
      }
      return;
    }
    if (this.phase === 'deal') {
      for (const c of this.cards) {
        const before = c.fly;
        c.fly = clamp((this.phaseT - c.delay) / 0.45, 0, 1);
        c.flip = clamp((this.phaseT - c.delay - 0.15) / 0.4, 0, 1);
        if (before === 0 && c.fly > 0) au.sfx('ui_card', { pitch: 0.9 + this.vis.next() * 0.25 });
        if (c.flip >= 1 && !c.popped) { c.popped = true; c.flash = 1; }
      }
      if (this.cards.every((c) => c.flip >= 1) && this.phaseT > this.cards[this.cards.length - 1].delay + 0.75) this.startRoulette();
      return;
    }
    if (this.phase === 'roulette') {
      const R = this.roul;
      if (R.done) {
        if (this.phaseT >= R.doneAt + 0.4) { if (this.picked.length < this.plan.picks.length) this.startRoulette(); else this.finish(); }
        return;
      }
      if (this.phaseT >= R.next) {
        R.i++;
        if (R.i >= R.seq.length) {
          R.done = true; R.doneAt = this.phaseT;
          const k = R.target, c = this.cards[k];
          this.picked.push(k); c.locked = true; c.flash = 1; this.hl = k;
          this.parts.burst(c.kind === 'curse' ? 'fire' : 'holy', c.cx, c.cy, 30, { r: 120 });
          au.sfx('ui_confirm'); au.sfx(c.kind === 'curse' ? 'curse' : 'blessing', { vol: 0.5, pitch: 1.2 });
        } else { this.hl = R.seq[R.i]; R.next += 0.04 + R.i * 0.012; au.sfx('ui_move', { pitch: 1 + R.i * 0.03 }); }
      }
      return;
    }
    if (this.phase === 'reveal') {   // big & clear: what the party got
      if (this.phaseT >= ZOOM_T + HOLD_T || (press && this.phaseT > 0.6)) { this.phase = 'settle'; this.phaseT = 0; au.sfx('ui_card', { pitch: 0.9 }); }
      return;
    }
    if (this.phase === 'settle') { if (this.phaseT >= ZOOM_T) { this.phase = 'chosen'; this.phaseT = 0; this.chosenT = 0; } return; }
    if (this.phase === 'chosen') {
      this.chosenT += dt;
      if (!this.left && (this.chosenT > LEAVE_T || (press && this.chosenT > 0.8))) { this.left = true; this.game.goto('map'); }
    }
  }
  /** Next roulette: hops between the cards not picked yet and lands on the plan's next pick. */
  startRoulette() {
    const target = this.plan.picks[this.picked.length];
    const able = this.plan.pickable && this.plan.pickable.length ? this.plan.pickable : this.cards.map((c, i) => i);   // boss HEADS: blessings only
    const cand = able.filter((i) => !this.picked.includes(i));
    const seq = [];
    let cur = cand[Math.floor(this.vis.next() * cand.length)];
    const steps = 9 + Math.floor(this.vis.next() * 4);
    for (let s = 0; s < steps; s++) {
      seq.push(cur);
      if (cand.length > 1) { let nx = cur; while (nx === cur) nx = cand[Math.floor(this.vis.next() * cand.length)]; cur = nx; }
    }
    if (seq[seq.length - 1] !== target) seq.push(target);
    if (this.phase !== 'roulette') { this.phase = 'roulette'; this.phaseT = 0; }
    this.roul = { seq, i: 0, next: this.phaseT + 0.05, target, done: false };
    this.hl = seq[0];
  }
  finish() {
    const run = this.game.run;
    this.results = applyCoinBlessing(run, this.plan);
    this.phase = 'reveal'; this.phaseT = 0; this.chosenT = 0; this.hl = -1;
    const bad = this.results.some((r) => r.kind === 'curse');
    this.picked.forEach((k, j) => {
      const c = this.cards[k], z = this.revealSlot(j);
      if (c.kind === 'curse') { this.parts.burst('fire', z.x, z.y, 60, { r: 220 }); this.parts.burst('shadow', z.x, z.y, 28, { r: 200 }); }
      else { this.parts.burst('confetti', z.x, z.y - 200, 70, { r: 160 }); this.parts.burst('holy', z.x, z.y, 44, { r: 200 }); }
    });
    const au = this.game.audio;
    if (bad) { au.sfx('curse'); au.sfx('thunder', { vol: 0.6, pitch: 0.7 }); }
    else { au.sfx('level_up'); au.sfx('blessing', { vol: 0.7 }); }
  }
  /** Centre slot j of the zoomed reveal (all picked cards side by side, as big as fits). */
  revealSlot(j) {
    const n = Math.max(1, this.plan.picks.length), gap = 90;
    const s = Math.min(0.95, 1720 / (n * CARD_W + (n - 1) * gap));
    return { x: W / 2 + (j - (n - 1) / 2) * (CARD_W * s + gap), y: REVEAL_Y, s };
  }
  /** 0..1 zoom of the picked cards towards the centre (reveal pops in, settle goes back). */
  zoomK() {
    if (this.phase === 'reveal') return easeOutBack(clamp(this.phaseT / ZOOM_T, 0, 1));
    if (this.phase === 'settle') return 1 - easeOutCubic(clamp(this.phaseT / ZOOM_T, 0, 1));
    return 0;
  }
  render(ctx) {
    const run = this.game.run;
    drawBackdrop(ctx, this.game, this.bgId, { tint: 'rgba(18,10,36,0.5)' });
    if (!run || !this.plan) return;
    const t = this.t;
    vignette(ctx, 0.75);
    const tails = this.phase !== 'ready' && this.phase !== 'flip' && this.banner && !this.banner.heads;
    if (tails) glow(ctx, W / 2, H * 0.6, 900, '#ff1030', 0.04 + 0.02 * Math.sin(t * 2));
    this.parts.render(ctx);
    bigTitle(ctx, 'STORYBOOK BLESSING', W / 2, 130, 96, t);
    if (this.variant === 'boss') text(ctx, 'THE BOSS LEFT A CURSED DECK...', W / 2, 200, { size: 26, font: 'body', weight: 800, color: '#ffb0a0', stroke: '#2a0406', sw: 5 });
    else if (this.rare) text(ctx, 'A RARE TREASURE GLIMMERS...', W / 2, 200, { size: 26, font: 'body', weight: 800, color: '#ffe08a', stroke: '#2a1406', sw: 5 });
    // cards (behind the coin while they fly out of it)
    const chosen = this.phase === 'chosen', zk = this.zoomK(), zooming = this.phase === 'reveal' || this.phase === 'settle';
    const cp = this.coinPos();
    const order = this.cards.map((c, i) => i).sort((a, b) => (this.cards[a].locked ? 1 : 0) - (this.cards[b].locked ? 1 : 0) || (a === this.hl) - (b === this.hl));
    order.forEach((i) => {
      const c = this.cards[i];
      if (!c.def || c.fly <= 0) return;
      if (zooming && c.locked) return;   // drawn on top by revealCards()
      const f = easeOutBack(c.fly), fx = cp.x + (c.cx - cp.x) * f, fy = cp.y + (c.cy - cp.y) * f;
      let sc = c.sc * (0.2 + 0.8 * clamp(c.fly * 1.2, 0, 1)), lift = 0, glowA = 0, dim = 0, alpha = 1, flash = c.flash;
      const red = c.kind === 'curse', col = red ? '#ff3040' : '#ffd27a';
      const isHl = this.hl === i && this.phase === 'roulette';
      if (c.locked) { glowA = 0.6 + 0.12 * Math.sin(t * 6); lift = 16; }
      if (isHl) { glowA = 0.75; lift = 22; flash += 0.3; }
      if (chosen) {
        const p = easeOutBack(clamp(this.chosenT * 2.4, 0, 1));
        if (c.locked) { sc = c.sc * (1 + (this.plan.heads ? 0.1 : 0.16) * p); lift = 16 + 22 * p; glowA = 0.8; raysBehind(ctx, fx, fy - lift, 420 * c.sc / 0.56, red ? -t : t, red ? '#ff3040' : '#ffe08a', p); }
        else { dim = 0.55 * clamp(this.chosenT * 2.4, 0, 1); alpha = 1 - 0.45 * clamp(this.chosenT * 2.4, 0, 1); lift = -20 * p; }
      }
      drawCard(ctx, fx - CARD_W / 2, fy - CARD_H / 2 - lift, { def: c.def, kind: red ? 'curse' : 'blessing', level: c.level, flip: c.flip, scale: sc, alpha, dim, glowA, glowCol: col, votes: [], voters: 0, flash });
      if (c.locked && chosen && this.chosenT < 1.2) for (let k = 0; k < 3; k++) sparkle(ctx, fx - CARD_W * c.sc * 0.35 + CARD_W * c.sc * 0.35 * k, fy - CARD_H * c.sc / 2 - 30 + Math.sin(t * 3 + k) * 16, 12 + 5 * Math.sin(t * 6 + k * 2), 1 - this.chosenT / 1.2, red ? '#ffb0a0' : '#fff6d0');
    });
    // coin
    drawCoin(ctx, cp.x, cp.y, cp.r, this.ang, this.phase === 'ready' ? 0.35 + 0.12 * Math.sin(t * 3) : 0.45);
    if (this.phase === 'flip') sparkle(ctx, cp.x + Math.cos(t * 9) * cp.r * 0.8, cp.y + Math.sin(t * 9) * cp.r * 0.3, 18, 0.8);
    // HEADS! / TAILS! banner (big over the coin, then parked beside the small coin)
    if (this.banner && this.phase !== 'flip') {
      const h = this.banner.heads, park = this.phase === 'result' ? 0 : easeOutCubic(clamp((this.phase === 'deal' ? this.phaseT : 9) / 0.5, 0, 1));
      const pop = this.phase === 'result' ? easeOutBack(clamp(this.phaseT * 3, 0, 1)) : 1;
      const bx = W / 2 + (SMALL_X + 250 - W / 2) * park, by = 360 + (SMALL_Y + 4 - 360) * park, size = (120 - 50 * park) * pop;
      if (size > 4) text(ctx, h ? 'HEADS!' : 'TAILS!', bx, by, { size, gradient: h ? ['#fff8d8', '#ffc93c'] : ['#f0e4ff', '#a070ff'], stroke: h ? '#3a1a06' : '#1a0830', sw: size * 0.14, align: 'center' });
      if (park >= 0.99) text(ctx, h ? (this.plan.picks.length > 1 ? `The roulette picks ${this.plan.picks.length} blessings` : 'The roulette picks a blessing') : this.variant === 'boss' ? 'Any card... most are curses!' : 'One blessing... or a curse?', SMALL_X + 250 + 140, SMALL_Y + 6, { size: 30, font: 'body', weight: 800, color: h ? '#ffe9a8' : '#ffb8c0', stroke: '#140a10', sw: 5, align: 'left' });
    }
    // RE-FLIP! badge (a TAILS coin spends a Reroll token)
    if (this.phase === 'result' && this.reflipT >= 0) {
      const p = easeOutBack(clamp((this.phaseT - 0.9) * 4, 0, 1));
      text(ctx, 'RE-FLIP!', W / 2, 860, { size: 72 * p + 1, gradient: ['#fff8d8', '#7fe0ff'], stroke: '#0a1830', sw: 10 });
    }
    // Reroll tokens (re-flips) left
    if (!chosen && !zooming && this.phase !== 'roulette') this.tokens(ctx, 120, 935, t);
    if (zooming) this.revealCards(ctx, zk, t);
    if (this.phase === 'ready') {
      const a = 0.75 + 0.25 * Math.sin(t * 5);
      text(ctx, `${input.promptAny('confirm')}  FLIP THE COIN!`, W / 2, 830, { size: 52, alpha: a, gradient: ['#fff8d8', '#ffc93c'], stroke: '#2a1406', sw: 8 });
      text(ctx, this.variant === 'boss' ? 'HEADS: a blessing  ·  TAILS: any card, curse or blessing' : 'HEADS: blessings  ·  TAILS: blessing or curse', W / 2, 892, { size: 28, font: 'body', weight: 700, color: '#f4eedc', stroke: '#0a0608', sw: 5 });
    }
    if (chosen || zooming) {
      const a = chosen ? 1 : clamp(this.phaseT * 3, 0, 1), res = this.results || [];
      const bad = res.some((r) => r.kind === 'curse');
      const msg = bad ? 'THE PARTY IS CURSED!' : res.length > 1 ? `${res.length} BLESSINGS RECEIVED!` : 'BLESSING RECEIVED!';
      text(ctx, msg, W / 2, 930, { size: 54, alpha: a, gradient: bad ? ['#ffb0a0', '#ff3040'] : ['#fff8d8', '#ffc93c'], stroke: bad ? '#2a0406' : '#2a1406', sw: 9 });
      const fe = res.reduce((x, r) => x + (r.feathers || 0), 0);   // boss curse: the old Challenge Silver Tokens
      if (fe > 0) text(ctx, `Challenge Rewards: +${fe} Silver Tokens`, W / 2, 872, { size: 30, alpha: a, font: 'body', weight: 800, color: '#ffe08a', stroke: '#140a10', sw: 5 });
    }
    tornBorder(ctx);
    bottomBand(ctx, 110);
    footerHints(ctx, this.phase === 'ready' ? [[input.promptAny('confirm'), 'Flip']] : [[input.promptAny('confirm'), chosen || zooming ? 'Continue' : 'Faster']]);
  }
  /** The picked card(s) popped up to the centre: dark veil, rays, big readable faces, BLESSING! / CURSE! tags. */
  revealCards(ctx, zk, t) {
    const z = clamp(zk, 0, 1.2);
    ctx.save(); ctx.globalAlpha = clamp(z, 0, 1) * 0.72; ctx.fillStyle = '#06040e'; ctx.fillRect(0, 0, W, H); ctx.restore();
    this.picked.forEach((k, j) => {
      const c = this.cards[k], R = this.revealSlot(j), red = c.kind === 'curse';
      const x = c.cx + (R.x - c.cx) * zk, y = (c.cy - 16) + (R.y - (c.cy - 16)) * zk, sc = c.sc + (R.s - c.sc) * zk;
      const p = clamp(z, 0, 1);
      raysBehind(ctx, x, y, 560 * sc, red ? -t : t, red ? '#ff3040' : '#ffe08a', p);
      drawCard(ctx, x - CARD_W / 2, y - CARD_H / 2, { def: c.def, kind: red ? 'curse' : 'blessing', level: c.level, flip: 1, scale: sc, glowA: 0.9, glowCol: red ? '#ff3040' : '#ffd27a', votes: [], voters: 0, flash: this.phase === 'reveal' ? Math.max(0, 1 - this.phaseT * 3) : 0 });
      if (this.phase === 'reveal' && p > 0.5) {
        const top = y - CARD_H * sc / 2 - 34, a = clamp((this.phaseT - 0.2) * 4, 0, 1);
        text(ctx, red ? 'CURSE!' : (c.level > 1 ? `BLESSING LV ${c.level}!` : 'BLESSING!'), x, top, { size: 44, alpha: a, gradient: red ? ['#ffb0a0', '#ff3040'] : ['#fff8d8', '#ffc93c'], stroke: red ? '#2a0406' : '#2a1406', sw: 8 });
        for (let s = 0; s < 3; s++) sparkle(ctx, x - CARD_W * sc * 0.4 + CARD_W * sc * 0.4 * s, top + 40 + Math.sin(t * 3 + s) * 14, 14 + 5 * Math.sin(t * 6 + s * 2), a, red ? '#ffb0a0' : '#fff6d0');
      }
    });
  }
  /** "(coin) Re-flip  N Left" - a TAILS coin flips again while a Reroll token is left. */
  tokens(ctx, x, y, t) {
    const run = this.game.run, left = Math.max(0, (run.rerolls | 0) - this.spent);
    const a = ctx.globalAlpha;
    if (!left) ctx.globalAlpha = a * 0.5;
    drawCoin(ctx, x + 24, y, 22, 0, 0.25);
    text(ctx, 'Re-flip', x + 60, y - 14, { size: 30, font: 'body', weight: 800, color: '#f4eedc', stroke: '#0a0608', sw: 5, align: 'left' });
    const spare = run.reflipRefills | 0;
    text(ctx, left ? `${left} Left · TAILS flips again${spare ? ` · +${spare} spare` : ''}` : spare ? `+${spare} spare` : 'None left', x + 60, y + 18, { size: 22, font: 'body', weight: 700, color: left ? '#9fe8ff' : '#c8bcb0', stroke: '#0a0608', sw: 4, align: 'left' });
    if (this.reflipT >= 0 && this.phase === 'result') { const p = clamp((this.phaseT - 0.9) * 2, 0, 1); ctx.globalAlpha = a * (1 - p); drawCoin(ctx, x + 24, y - 60 * p, 22 * (1 + p), t * 12, 0.5); }
    ctx.globalAlpha = a;
  }
}
