// Campfire rest site (GDD §2), owned by the Run agent. Heals 50% HP and restores sanity, then the party votes on one
// of two small boons: +10 max HP for everyone OR a reroll token. Animated fire, warm light pool, heroes around the fire.
import { heroDrawScale } from '../data/heroes.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { createCanvas } from '../core/env.js';
import { text, drawSprite, glow, panel, drawShadow, bar, wrapText, vignette } from '../core/render.js';
import { footerHints, voteBadge, playerTag, partyColor, voteFrac } from '../core/ui.js';
import { Particles } from '../core/particles.js';
import { clamp, easeOutBack } from '../core/math.js';
import { afterRoom, addReflips, reflipsFull } from '../game/run.js';
import { coinRules } from '../data/config.js';
import { PartyVote, bigTitle, tornBorder, bottomBand, iconOr, speech, easeBadges } from '../game/run_ui.js';
import { T as descT } from './codex_text.js';   // descriptions: Thai in Thai mode (labels stay English)

const FIRE = { x: 960, y: 470 };            // screen position of the fire pit
const PIT = { x: 760, y: 466 };             // fire pit in bg/camp (1536x1024)
const ZOOM = 1.45;
const SEATS = [{ x: -330, y: 50 }, { x: 330, y: 50 }, { x: -235, y: -110 }, { x: 235, y: -110 },
  // V4.3: H5-H8 sit on an outer ring (left / right of the fire)
  { x: -530, y: -60 }, { x: 530, y: -60 }, { x: -570, y: 110 }, { x: 570, y: 110 }];
const OPTIONS = [
  { id: 'hp', title: '+10 Max HP', desc: 'All heroes gain **+10 max HP** for this run.', glyph: 'heart', icon: 'icons/heart' },
  { id: 'reroll', title: 'Re-flip Token', desc: 'Gain **+1 Re-flip**: a TAILS blessing coin flips again.', glyph: 'star', icon: null },
];
const QUIPS = {
  bram: ['Is it dinner? It smells like dinner.', 'I will guard the fire. With my face.'],
  mira: ['Finally, a fire I didn\'t start.', 'Five minutes of quiet. Bliss.'],
  fen: ['I can sit still! ...Mostly!', 'Race you to the next quest!'],
  rosa: ['Zzz... five more minutes...', 'Everyone feeling better? Good...'],
  yuki: ['Too warm. ...Fine, I\'ll stay.', 'Don\'t get used to this.'],
  gus: ['CAMPFIRE SONG! Verse one!', 'Who wants a ballad? EVERYONE!'],
};
const BOON_Y = 822, BOON_W = 500, BOON_H = 168, BOON_GAP = 70;

let darkCanvas = null;
function darkness() {
  if (darkCanvas) return darkCanvas;
  darkCanvas = createCanvas(480, 270);
  const g = darkCanvas && darkCanvas.getContext('2d');
  if (g) {
    try {
      const fx = FIRE.x / 4, fy = FIRE.y / 4 - 6;
      const grd = g.createRadialGradient(fx, fy, 18, fx, fy, 175);
      grd.addColorStop(0, 'rgba(11,7,23,0)'); grd.addColorStop(0.4, 'rgba(11,7,23,0.3)'); grd.addColorStop(0.75, 'rgba(11,7,23,0.78)'); grd.addColorStop(1, 'rgba(11,7,23,0.9)');
      g.fillStyle = grd; g.fillRect(0, 0, 480, 270);
    } catch (e) { /* */ }
  }
  return darkCanvas;
}

export default class RestScene {
  constructor(game) { this.game = game; this.t = 0; this.parts = new Particles(); this.badgeX = []; }
  enter() {
    const run = this.game.run;
    if (!run) { this.game.goto('title'); return; }
    this.before = run.players.map((p) => (p.hpFrac == null ? 1 : p.hpFrac));
    for (const p of run.players) { p.hpFrac = Math.min(1, (p.hpFrac == null ? 1 : p.hpFrac) + 0.5); p.sanity = 100; }
    this.after = run.players.map((p) => p.hpFrac);
    this.full = reflipsFull(run);   // user 2026-10-21: Re-flips are capped (coinReflipMax, default 1): the card is locked while full
    this.vote = new PartyVote(this.game, 2, run.players, { rng: run.rng, botDelay: [1.6, 3.0], disabled: this.full ? [1] : [] });
    this.phase = 'rest'; this.phaseT = 0; this.chosen = -1;
    this.lines = run.players.map((p, i) => ({ text: run.rng.pick(QUIPS[p.heroId] || ['...']), at: 0.9 + i * 1.5 }));
    this.pops = [];
    this.game.audio.music('calm');
    this.game.audio.sfx('heal');
  }
  seat(i, n) {
    const s = SEATS[i % SEATS.length], lap = Math.floor(i / SEATS.length);   // MAX_PARTY > 8: further rings
    return { x: FIRE.x + s.x * (1 + lap * 0.25), y: FIRE.y + s.y + 70 + lap * 40 };
  }
  boonX(i) { return W / 2 + (i - 0.5) * (BOON_W + BOON_GAP) - BOON_W / 2; }
  hover() {
    const mx = input.mouse ? input.mouse.x : -1, my = input.mouse ? input.mouse.y : -1;
    for (let i = 0; i < 2; i++) { const x = this.boonX(i); if (mx >= x && mx <= x + BOON_W && my >= BOON_Y && my <= BOON_Y + BOON_H) return i; }
    return -1;
  }
  update(dt) {
    this.t += dt; this.phaseT += dt;
    this.parts.update(dt);
    if (Math.random() < dt * 22) this.parts.emit('ember', FIRE.x + (Math.random() - 0.5) * 70, FIRE.y - 10, { n: 1 });
    if (Math.random() < dt * 3) this.parts.emit('smoke', FIRE.x + (Math.random() - 0.5) * 30, FIRE.y - 80, { n: 1 });
    for (const p of this.pops) p.t += dt;
    const run = this.game.run;
    if (!run || !this.vote) return;
    if (this.phase === 'rest') {
      if (this.phaseT > 0.5 && !this.healed) {
        this.healed = true;
        run.players.forEach((p, i) => { const s = this.seat(i); this.pops.push({ x: s.x, y: s.y - 150, text: Math.round((this.after[i] - this.before[i]) * 100) > 0 ? '+' + Math.round((this.after[i] - this.before[i]) * 100) + '% HP' : 'HP full', color: '#7dff8a', t: 0 }); this.parts.burst('heal', s.x, s.y - 60, 12, { r: 40 }); });
        this.game.audio.sfx('heal', { pitch: 1.2 });
      }
      if (this.phaseT > 1.1) { this.phase = 'vote'; this.phaseT = 0; }
      return;
    }
    if (this.phase === 'vote') {
      const r = this.vote.update(dt, input, { hover: () => this.hover() });
      if (r >= 0) {
        this.phase = 'chosen'; this.phaseT = 0; this.chosen = r;
        if (OPTIONS[r].id === 'hp') {
          for (const p of run.players) p.maxHpBonus = (p.maxHpBonus || 0) + 10;
          run.players.forEach((p, i) => { const s = this.seat(i); this.pops.push({ x: s.x, y: s.y - 180, text: '+10 MAX HP', color: '#ff8a9a', t: 0 }); this.parts.burst('heal', s.x, s.y - 70, 16, { r: 40 }); });
        } else {
          addReflips(run, 1);
          this.pops.push({ x: this.boonX(r) + BOON_W / 2, y: BOON_Y - 40, text: '+1 RE-FLIP', color: '#ffe08a', t: 0 });
        }
        this.parts.burst('confetti', this.boonX(r) + BOON_W / 2, BOON_Y + 40, 50, { r: 120 });
        this.game.audio.sfx('blessing'); this.game.audio.sfx('level_up', { vol: 0.6 });
      }
      return;
    }
    if (this.phase === 'chosen' && this.phaseT > 1.6 && !this.left) { this.left = true; afterRoom(this.game, 'win'); }
  }
  render(ctx) {
    const run = this.game.run;
    const t = this.t;
    ctx.fillStyle = '#0b0717'; ctx.fillRect(0, 0, W, H);
    // painted camp, zoomed on the fire pit
    const k = (W / 1536) * ZOOM;
    if (assets.has('bg/camp')) ctx.drawImage(assets.img('bg/camp'), FIRE.x - PIT.x * k, FIRE.y - PIT.y * k, 1536 * k, 1024 * k);
    // darkness with a flickering warm hole
    const fl = 1 + Math.sin(t * 9) * 0.015 + Math.sin(t * 23) * 0.01;
    const dk = darkness();
    if (dk) ctx.drawImage(dk, FIRE.x - FIRE.x * fl, FIRE.y - FIRE.y * fl, W * fl, H * fl);
    glow(ctx, FIRE.x, FIRE.y - 20, 560 * fl, '#ff9a40', 0.32);
    glow(ctx, FIRE.x, FIRE.y - 30, 260 * fl, '#ffc060', 0.35);
    if (!run) return;
    // actors (fire + heroes) y-sorted
    const actors = run.players.map((p, i) => ({ p, i, ...this.seat(i) }));
    actors.push({ fire: true, x: FIRE.x, y: FIRE.y + 30 });
    actors.sort((a, b) => a.y - b.y);
    for (const a of actors) {
      if (a.fire) { this.drawFire(ctx, t); continue; }
      const bob = Math.sin(t * 2.2 + a.i * 1.7);
      drawShadow(ctx, a.x, a.y, 40, 13, 0.45);
      const sleepy = a.p.heroId === 'rosa';
      drawSprite(ctx, `heroes/${a.p.heroId}_0`, a.x, a.y, { h: 124 * heroDrawScale(a.p.heroId), flip: a.x > FIRE.x, sy: 1 + bob * 0.02, sx: 1 - bob * 0.01 });
      // warm rim light from the fire
      glow(ctx, a.x + (a.x > FIRE.x ? -24 : 24), a.y - 60, 70, '#ff9a40', 0.18);
      if (sleepy && this.phaseT > 0) text(ctx, 'z', a.x + 40 + Math.sin(t * 2) * 6, a.y - 140 - ((t * 20) % 30), { size: 28, color: '#d8e8ff', sw: 4, alpha: 0.8 });
    }
    this.parts.render(ctx);
    // hero tags + HP bars over the heads (like in the rooms), filling up after the rest
    actors.forEach((a) => {
      if (a.fire) return;
      const p = a.p, i = a.i;
      const fill = this.healed ? Math.min(this.after[i], this.before[i] + (this.after[i] - this.before[i]) * clamp((this.t - 0.5) / 0.8, 0, 1)) : this.before[i];
      const y = a.y - 148;
      playerTag(ctx, p.colorIdx, a.x - 58, y + 6, { size: 20 });
      bar(ctx, a.x - 34, y, 100, 13, fill, { fill: partyColor(p.colorIdx), skew: 5, ghostFrac: this.after[i] });
    });
    // speech bubbles
    if (this.lines) actors.forEach((a) => {
      if (a.fire) return;
      const L = this.lines[a.i], lt = this.t - L.at;
      if (lt > 0 && lt < 2.6) speech(ctx, L.text, a.x, a.y - 172, clamp(Math.min(lt * 5, (2.6 - lt) * 3), 0, 1));
    });
    for (const p of this.pops) {
      if (p.t > 1.6) continue;
      const s = easeOutBack(clamp(p.t * 3, 0, 1));
      text(ctx, p.text, p.x, p.y - p.t * 40, { size: 38 * s, color: p.color, stroke: '#120a10', sw: 7, alpha: clamp((1.6 - p.t) * 2, 0, 1) });
    }
    vignette(ctx, 0.55);
    bigTitle(ctx, 'CAMPFIRE', W / 2, 118, 96, t);
    text(ctx, 'The party rests: HP +50% and Courage fully restored', W / 2, 200, { size: 32, font: 'body', weight: 800, color: '#ffe8b8', stroke: '#1a0f0a', sw: 6 });
    // boon choices
    const v = this.vote;
    const showVote = this.phase !== 'rest';
    const a = showVote ? clamp(this.phaseT * 4 + (this.phase === 'chosen' ? 1 : 0), 0, 1) : 0;
    if (a > 0) {
      text(ctx, 'CHOOSE A BOON', W / 2, BOON_Y - 118, { size: 40, alpha: a, gradient: ['#fff8d8', '#ffc93c'], stroke: '#2a1406', sw: 8 });
      OPTIONS.forEach((o, i) => {
        const x = this.boonX(i), chosen = this.chosen === i;
        const hot = this.phase === 'vote' && v.cursor.some((c, k) => c === i && !run.players[k].isBot);
        const isHl = v.highlight === i || chosen;
        const lift = isHl ? 14 : hot ? 8 : 0;
        const locked = this.full && o.id === 'reroll';
        const dim = (this.chosen >= 0 && !chosen) || locked;
        ctx.save(); ctx.globalAlpha = a * (dim ? 0.45 : 1);
        if (isHl || hot) glow(ctx, x + BOON_W / 2, BOON_Y + BOON_H / 2 - lift, 340, '#ffd27a', isHl ? 0.45 + 0.15 * Math.sin(t * 8) : 0.22);
        panel(ctx, x, BOON_Y - lift, BOON_W, BOON_H, 'parchment', { seed: 90 + i });
        iconOr(ctx, o.icon, o.glyph, x + 78, BOON_Y - lift + BOON_H / 2, 42, { accent: '#ffd23f' });
        text(ctx, o.title, x + 144, BOON_Y - lift + 50, { size: 40, color: '#3a1a0a', stroke: '#fff3d8', sw: 0, align: 'left' });
        wrapText(ctx, descT(o.desc), x + 144, BOON_Y - lift + 98, BOON_W - 170, 30, { size: 24, font: 'body', weight: 600, color: '#2a1a0e', boldColor: '#8a2a0a' });
        if (locked) { ctx.globalAlpha = a; text(ctx, `FULL · MAX ${coinRules().reflipMax}`, x + BOON_W / 2, BOON_Y - lift + BOON_H / 2, { size: 40, color: '#ffe08a', stroke: '#2a1406', sw: 8 }); }
        // vote slots
        const voters = v.votersFor(i);
        const nv = Math.max(4, run.players.length), vg = nv > 4 ? 17 : 24;
        for (let s = 0; s < nv; s++) { const sx = x + BOON_W - 28 - (nv - 1) * vg + s * vg, sy = BOON_Y - lift + BOON_H - 22; ctx.fillStyle = voters.includes(s) ? partyColor(s) : 'rgba(40,24,12,0.25)'; ctx.beginPath(); ctx.moveTo(sx, sy - 8); ctx.lineTo(sx + 8, sy); ctx.lineTo(sx, sy + 8); ctx.lineTo(sx - 8, sy); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      });
      const nv = Math.max(4, run.players.length);
      const targets = run.players.map((p, k) => this.boonX(v.cursor[k]) + BOON_W * voteFrac(p.colorIdx, nv));
      easeBadges(this.badgeX, targets, 1 / 60);
      run.players.forEach((p, k) => {
        const locked = v.votes[k] >= 0;
        if (this.chosen >= 0 && v.votes[k] !== this.chosen) return;
        ctx.save(); ctx.globalAlpha = a;
        voteBadge(ctx, p.colorIdx, this.badgeX[k], BOON_Y - (locked ? 38 : 52) + (locked ? 0 : Math.sin(t * 6 + k) * 5), nv > 4 ? 20 : 26, { glow: locked });
        ctx.restore();
      });
    }
    tornBorder(ctx);
    bottomBand(ctx, 100);
    footerHints(ctx, [[input.promptAny('move'), 'Select'], [input.promptAny('confirm'), 'Confirm'], [input.promptAny('back'), 'Cancel']]);
  }
  drawFire(ctx, t) {
    const x = FIRE.x, y = FIRE.y;
    if (assets.has('props/campfire')) drawSprite(ctx, 'props/campfire', x, y + 30, { h: 128 });
    else { ctx.fillStyle = '#5a3a22'; ctx.fillRect(x - 60, y + 10, 120, 18); }
    // procedural flame tongues (additive)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const ph = t * (5 + i * 0.7) + i * 1.9;
      const fx = x + (i - 3) * 8 + Math.sin(ph) * 4;
      const hgt = 58 + 34 * (0.5 + 0.5 * Math.sin(ph * 1.3)) - Math.abs(i - 3) * 9;
      const wid = 17 - Math.abs(i - 3) * 2;
      const by = y + 6;
      ctx.beginPath(); ctx.moveTo(fx - wid, by); ctx.quadraticCurveTo(fx - wid * 0.9, by - hgt * 0.55, fx + Math.sin(ph * 2) * 8, by - hgt); ctx.quadraticCurveTo(fx + wid * 0.9, by - hgt * 0.55, fx + wid, by); ctx.closePath();
      ctx.fillStyle = i % 2 ? 'rgba(255,110,30,0.4)' : 'rgba(255,180,60,0.34)'; ctx.fill();
    }
    ctx.restore();
    glow(ctx, x, y - 30, 120 + Math.sin(t * 13) * 8, '#ffd27a', 0.6);
    glow(ctx, x, y - 10, 46, '#fff2c0', 0.45);
  }
}
