// ECLIPSE BARGAIN (curse vote, GDD §6), owned by the Run agent. params {source: 'event' | 'boss'}
// Two red curse cards, a draining red timer bar (12 s -> random pick), per-player vote cursors, "Challenge Rewards"
// feather payout and a red flame strip along the bottom.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, panel, glow, vignette, measure } from '../core/render.js';
import { footerHints, voteBadge, voteFrac } from '../core/ui.js';
import { Particles } from '../core/particles.js';
import { clamp, easeOutBack, easeOutCubic } from '../core/math.js';
import { CURSES } from '../data/curses.js';
import { BIOMES } from '../data/biomes.js';
import { CURSE_TIMER } from '../data/config.js';
import { rollCurses, addCurse, afterRoom, curseReward, currentNode } from '../game/run.js';
import { PartyVote, drawBackdrop, tornBorder, bigTitle, drawCard, raysBehind, flameStrip, easeBadges, featherIcon, CARD_W, CARD_H } from '../game/run_ui.js';

const GAP = 150, TOP = 286;

export default class NightmareScene {
  constructor(game) { this.game = game; this.t = 0; this.parts = new Particles(); this.badgeX = []; }
  enter(params = {}) {
    const run = this.game.run;
    if (!run) { this.game.goto('title'); return; }
    this.source = params.source || 'event';
    this.choices = rollCurses(run, 2);
    this.vote = new PartyVote(this.game, 2, run.players, { rng: run.rng, timeout: CURSE_TIMER + 0.6, botDelay: [1.0, 2.6] });
    this.cards = this.choices.map((id, i) => ({ id, flip: 0, delay: 0.3 + i * 0.16, flash: 0 }));
    this.phase = 'deal'; this.phaseT = 0; this.chosen = -1;
    this.reward = curseReward(run);
    const node = currentNode(run);
    const biome = BIOMES[(this.source === 'boss' ? run.map.biome : node && node.biome) || run.map.biome] || BIOMES.forest;
    this.bgId = biome.arenas[1] || biome.arenas[0];
    this.fresh = this.source === 'boss';    // boss -> blurred boss room snapshot; event -> painted arena
    this.game.audio.music('calm');
    this.game.audio.sfx('curse');
  }
  cardX(i) { return W / 2 + (i - (this.choices.length - 1) / 2) * (CARD_W + GAP) - CARD_W / 2; }
  hover() {
    const mx = input.mouse ? input.mouse.x : -1, my = input.mouse ? input.mouse.y : -1;
    for (let i = 0; i < this.choices.length; i++) { const x = this.cardX(i); if (mx >= x && mx <= x + CARD_W && my >= TOP && my <= TOP + CARD_H) return i; }
    return -1;
  }
  update(dt) {
    this.t += dt; this.phaseT += dt;
    this.parts.update(dt);
    if (Math.random() < dt * 16) this.parts.emit('ember', Math.random() * W, H - 120 - Math.random() * 80, { n: 1, color: '#ff4a5a' });
    const run = this.game.run;
    if (!run || !this.cards) return;
    for (const c of this.cards) {
      if (this.phaseT >= c.delay || this.phase !== 'deal') {
        const b = c.flip; c.flip = Math.min(1, c.flip + dt * 3);
        if (b < 0.5 && c.flip >= 0.5) { c.flash = 1; this.game.audio.sfx('ui_card', { pitch: 0.75 }); }
      }
      c.flash = Math.max(0, c.flash - dt * 3);
    }
    if (this.phase === 'deal') { if (this.cards.every((c) => c.flip >= 1)) { this.phase = 'vote'; this.phaseT = 0; } return; }
    if (this.phase === 'vote') {
      const before = this.vote.timeLeft;
      const r = this.vote.update(dt, input, { hover: () => this.hover() });
      const left = this.vote.timeLeft;
      if (Math.ceil(before) !== Math.ceil(left) && left <= 3.5 && left > 0) this.game.audio.sfx('ui_move', { pitch: 0.6, vol: 0.8 });
      if (r >= 0) {
        this.phase = 'chosen'; this.phaseT = 0; this.chosen = r;
        addCurse(run, this.choices[r]);
        run.feathers += this.reward;
        const cx = this.cardX(r) + CARD_W / 2;
        this.parts.burst('fire', cx, TOP + CARD_H / 2, 50, { r: 180 });
        this.parts.burst('shadow', cx, TOP + CARD_H / 2, 30, { r: 160 });
        this.game.audio.sfx('curse'); this.game.audio.sfx('thunder', { vol: 0.6, pitch: 0.7 });
      }
      return;
    }
    if (this.phase === 'chosen' && this.phaseT > 1.9 && !this.left) {
      this.left = true;
      if (this.source === 'event') afterRoom(this.game, 'win');
      else this.game.goto('map');
    }
  }
  render(ctx) {
    const run = this.game.run;
    drawBackdrop(ctx, this.game, this.bgId, { tint: 'rgba(6,10,40,0.7)', noSnapshot: !this.fresh, zoom: 1.08 + Math.sin(this.t * 0.4) * 0.01 });
    if (!run || !this.cards) return;
    const t = this.t, v = this.vote;
    vignette(ctx, 0.85);
    glow(ctx, W / 2, H * 0.6, 900, '#ff1030', 0.045 + 0.025 * Math.sin(t * 2));
    // title + timer
    const shake = this.phase === 'chosen' && this.phaseT < 0.4 ? (Math.random() - 0.5) * 10 : 0;
    bigTitle(ctx, 'ECLIPSE BARGAIN', W / 2 + shake, 112, 100, t, { red: true });
    const frac = this.phase === 'chosen' ? 0 : this.phase === 'deal' ? 1 : clamp(v.timeLeft / CURSE_TIMER, 0, 1);
    this.timerBar(ctx, W / 2 - 310, 178, 620, 16, frac, t);
    flameStrip(ctx, t, 860);
    // cards
    const chosen = this.phase === 'chosen' ? this.chosen : -1;
    const hl = chosen >= 0 ? chosen : v.highlight;
    this.cards.forEach((c, i) => {
      const def = CURSES[c.id];
      if (!def) return;
      const x = this.cardX(i);
      const lvl = (run.curses[c.id] || 0) + (i === chosen ? 0 : 1);
      const hot = this.phase === 'vote' && v.phase === 'vote' && v.cursor.some((cc, k) => cc === i && !run.players[k].isBot);
      const rise = (1 - easeOutBack(clamp(c.flip * 1.1, 0, 1))) * 110;
      let lift = hot ? 12 + Math.sin(t * 4) * 3 : 0, scale = 1, alpha = 1, dim = 0, glowA = hot ? 0.3 : 0, flash = c.flash;
      if (hl === i) { lift = 20; glowA = 0.6 + 0.2 * Math.sin(t * 9); if (v.phase === 'roulette') flash += 0.3; }
      let ox = 0;
      if (chosen >= 0) {
        const p = easeOutCubic(clamp(this.phaseT * 2.5, 0, 1));
        if (i === chosen) {
          scale = 1 + 0.06 * p; glowA = 0.85; flash += Math.max(0, 1 - this.phaseT * 2.5);
          ox = this.phaseT < 0.5 ? (Math.random() - 0.5) * 12 * (1 - this.phaseT * 2) : 0;
          raysBehind(ctx, x + CARD_W / 2, TOP + CARD_H / 2, 520, -t, '#ff3040', p);
        } else { dim = 0.6 * p; alpha = 1 - 0.5 * p; lift = -30 * p; }
      }
      drawCard(ctx, x + ox, TOP - lift + rise, { def, kind: 'curse', level: Math.max(1, lvl), flip: c.flip, scale, alpha, dim, glowA, glowCol: '#ff3040', votes: v.votersFor(i), voters: run.players.length, flash });
    });
    // vote cursors
    if (this.phase === 'vote' || chosen >= 0) {
      const nv = Math.max(4, run.players.length);   // V4.3: up to MAX_PARTY vote slots per card
      const targets = run.players.map((p, k) => this.cardX(v.cursor[k]) + CARD_W * voteFrac(p.colorIdx, nv));
      easeBadges(this.badgeX, targets, 1 / 60);
      run.players.forEach((p, k) => {
        const locked = v.votes[k] >= 0;
        if (chosen >= 0 && v.votes[k] !== chosen) return;
        voteBadge(ctx, p.colorIdx, this.badgeX[k], TOP - (locked ? 48 : 64) + (locked ? 0 : Math.sin(t * 6 + k) * 5), nv > 4 ? 22 : 30, { glow: locked });
      });
    }
    this.parts.render(ctx);
    this.rewardSign(ctx, W / 2, TOP + CARD_H + 58, t);
    if (this.phase === 'chosen') {
      const a = clamp(this.phaseT * 3, 0, 1);
      text(ctx, 'THE PARTY IS CURSED!', W / 2, 238, { size: 40, alpha: a, color: '#ffb0a0', stroke: '#2a0406', sw: 7 });
    }
    tornBorder(ctx);
    footerHints(ctx, [[input.promptAny('move'), 'Select Card'], [input.promptAny('confirm'), 'Confirm'], [input.promptAny('back'), 'Cancel']]);
  }
  timerBar(ctx, x, y, w, h, frac, t) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    ctx.fillStyle = '#2a1418'; ctx.fillRect(x, y, w, h);
    const fw = w * frac;
    if (fw > 0) {
      if (!this.gTimer) { const g = this.gTimer = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#c80f1e'); g.addColorStop(0.55, '#ff4a1a'); g.addColorStop(0.85, '#ff9a1a'); g.addColorStop(1, '#ffd23f'); }
      ctx.fillStyle = this.gTimer; ctx.fillRect(x, y, fw, h);
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x, y, fw, h * 0.3);
      const fx = x + fw, fy = y + h / 2;
      const low = frac < 0.25 ? 0.4 + 0.4 * Math.sin(t * 16) : 0;
      glow(ctx, fx, fy, 44 + low * 30, '#ff8a2a', 0.85);
      // flame at the tip
      ctx.save(); ctx.translate(fx, fy - 4);
      for (const [s, c] of [[1, '#ff5a1a'], [0.62, '#ffd23f'], [0.3, '#fff6d0']]) {
        const fl = 1 + Math.sin(t * 22 + s * 5) * 0.12;
        ctx.beginPath(); ctx.moveTo(-9 * s, 6); ctx.quadraticCurveTo(-11 * s, -10 * s * fl, 0, -30 * s * fl); ctx.quadraticCurveTo(11 * s, -10 * s * fl, 9 * s, 6); ctx.closePath();
        ctx.fillStyle = c; ctx.fill();
      }
      ctx.restore();
    }
    ctx.lineWidth = 3; ctx.strokeStyle = '#120608'; ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
  }
  rewardSign(ctx, x, y, t) {
    const w = 430, h = 84;
    const sway = Math.sin(t * 1.4) * 1.5;
    ctx.save(); ctx.translate(x, y); ctx.rotate(sway * 0.005);
    ctx.strokeStyle = '#1a1010'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-w / 2 + 30, -h / 2); ctx.lineTo(-w / 2 + 30, -h / 2 - 34); ctx.moveTo(w / 2 - 30, -h / 2); ctx.lineTo(w / 2 - 30, -h / 2 - 34); ctx.stroke();
    panel(ctx, -w / 2, -h / 2, w, h, 'wood', { seed: 17 });
    text(ctx, 'Challenge', -w / 2 + 92, -12, { size: 27, font: 'body', weight: 800, color: '#ffe08a', stroke: '#2a1406', sw: 4 });
    text(ctx, 'Rewards', -w / 2 + 92, 18, { size: 27, font: 'body', weight: 800, color: '#ffe08a', stroke: '#2a1406', sw: 4 });
    panel(ctx, -w / 2 + 178, -h / 2 + 12, w - 196, h - 24, 'parchment', { seed: 12 });
    featherIcon(ctx, 10, 0, 24);
    const label = 'x' + this.reward;
    text(ctx, label, 46 + measure(ctx, label, 36, 'body', 800) / 2, 2, { size: 36, font: 'body', weight: 800, color: '#2a1a0e', sw: 0 });
    ctx.restore();
  }
}
