// Difficulty — three hanging signboards (ui/sign_normal|hard|extreme) with GDD §7 rules on parchment and SELECT
// buttons. Selected sign sways, glows and lifts; confirm starts the run (newRun) and plays the intro dialogue.
import { W, H } from '../core/engine.js';
import { DIFF_MUL } from '../game/profile.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, panel, glow, vignette, wrapText, diamond, button } from '../core/render.js';
import { header, heroBadge, playerTag } from '../core/ui.js';
import { easeOutBack, clamp } from '../core/math.js';
import { DIFFICULTY, DIFFICULTY_ORDER } from '../data/config.js';
import { HEROES } from '../data/heroes.js';
import { newRun } from '../game/run.js';
import { playStory } from '../data/story.js';
import { screenBg, chunky, ink, glyph, Motes, Pointer, hintRow, anyTok, INK, INK_SOFT } from './screens_ui.js';

const LOOK = {
  normal: { grad: ['#f2ffd8', '#86e070'], glow: '#9dff8a', flavor: 'A fair fight for new adventurers.', pip: 'sun' },
  hard: { grad: ['#fff2c8', '#ffb030'], glow: '#ffc04a', flavor: 'The dark bites back. Hard.', pip: 'flame' },
  extreme: { grad: ['#ffe0d0', '#ff4a3a'], glow: '#ff5a4a', flavor: 'Only madness waits here.', pip: 'skull' },
};
const XS = [400, 960, 1520];

function rules(d) {
  const c = d.startCurses || 0;
  return [
    `Monster health **×${d.hp}**`,
    `Monster damage **×${d.dmg}**`,
    `Adventurer EXP **×${DIFF_MUL[d.id] || 1}**`,
    c ? `**${c}** random starting curse${c > 1 ? 's' : ''}` : 'No starting curses',
    `Silver Token rewards **×${d.feathers}**`,
  ];
}

export default class DifficultyScene {
  constructor(game) {
    this.game = game; this.sel = 0; this.t = 0; this.done = false;
    this.kick = [0, 0, 0]; this.lift = [0, 0, 0];
    this.motes = new Motes(40); this.ptr = new Pointer(); this.rects = [];
  }
  enter(params = {}) {
    const run = this.game.run;
    this.players = params.players || this.game.lobby || (run && run.players) || [{ heroId: 'bram', dev: 'kb1', isBot: false, colorIdx: 0 }];
    this.game.audio.music('title');
    this.kick[0] = 1;
  }
  choose() {
    const g = this.game;
    this.done = true;
    g.audio.sfx('ui_confirm'); g.audio.sfx('pray_done', { vol: 0.6 });
    const seed = g.params.seed != null && g.params.seed !== '' ? +g.params.seed : undefined;
    g.run = newRun(g, { players: this.players, difficulty: DIFFICULTY_ORDER[this.sel], seed, maxParty: this.players.length > 8 ? this.players.length : undefined });   // MYTEAM army: every army hero comes along
    playStory(g, { script: 'intro', next: 'map' }, 'iris');   // story dialogue off -> straight to the map
  }
  update(dt) {
    const g = this.game;
    this.t += dt;
    this.motes.update(dt);
    for (let i = 0; i < 3; i++) {
      this.kick[i] = Math.max(0, this.kick[i] - dt * 1.6);
      this.lift[i] += ((i === this.sel ? 1 : 0) - this.lift[i]) * Math.min(1, dt * 10);
    }
    if (this.done) return;
    const m = input.menuAny(), p = this.ptr.update();
    let s = this.sel;
    if (m.left) s = (s + 2) % 3;
    if (m.right) s = (s + 1) % 3;
    if (p.moved) { const k = p.pick(this.rects); if (k >= 0) s = k; }
    if (s !== this.sel) { this.sel = s; this.kick[s] = 1; g.audio.sfx('ui_move'); g.audio.sfx('step', { vol: 0.5 }); }
    if (m.back) { g.audio.sfx('ui_back'); if (g.lobbyFrom === 'army') g.goto('army', { mode: 'battle', back: 'hub' }); else g.goto('lobby'); this.done = true; return; }
    if (this.t > 0.3 && (m.confirm || (p.click && p.pick(this.rects) === this.sel))) this.choose();
  }
  render(ctx) {
    const t = this.t;
    screenBg(ctx, 'bg/old_well_village', 0.72, { zoom: 1.05 });
    this.motes.render(ctx, 0.7);
    this.rects = [];
    DIFFICULTY_ORDER.forEach((id, i) => {
      const d = DIFFICULTY[id], L = LOOK[id], x = XS[i], sel = i === this.sel, lk = this.lift[i];
      const enter = easeOutBack(clamp((t - i * 0.1) / 0.55, 0, 1));
      this.rects.push({ x: x - 230, y: 110, w: 460, h: 880 });
      // sign (pivot at the rope top)
      const top = 96 - (1 - enter) * 420;
      const rot = Math.sin(t * 1.3 + i * 2) * 0.018 + Math.sin(t * 9) * 0.07 * this.kick[i] * this.kick[i] + (sel ? Math.sin(t * 2.1) * 0.02 : 0);
      const hh = 380 + lk * 40;
      if (sel) glow(ctx, x, top + hh * 0.6, 330, L.glow, 0.28 + Math.sin(t * 3) * 0.05);
      ctx.save();
      ctx.translate(x, top); ctx.rotate(rot);
      const sid = 'ui/sign_' + id;
      if (assets.has(sid)) drawSprite(ctx, sid, 0, 0, { ax: 0.5, ay: 0, h: hh, tint: sel ? null : '#05030a', tintAlpha: 0.35 });
      else panel(ctx, -hh * 0.45, hh * 0.25, hh * 0.9, hh * 0.7, 'wood', { seed: 30 + i });
      chunky(ctx, d.name.toUpperCase(), 0, hh * 0.56, 64 + lk * 8, { gradient: L.grad, maxWidth: hh * 0.78 });
      for (let k = 0; k <= i; k++) glyph(ctx, L.pip, (k - i / 2) * 44, hh * 0.76, 34, sel ? L.grad[1] : '#8a7a68', null);
      ctx.restore();
      // rules parchment
      const py = 530 - lk * 10, pw = 450, ph = 330;
      ctx.save();
      ctx.globalAlpha = (sel ? 1 : 0.72) * Math.min(1, enter * 1.4);
      panel(ctx, x - pw / 2, py, pw, ph, 'parchment', { seed: 40 + i });
      text(ctx, L.flavor, x, py + 42, { size: 24, font: 'body', weight: 700, italic: true, color: '#7a2a10', sw: 0, maxWidth: pw - 50 });
      ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(x - pw / 2 + 40, py + 68, pw - 80, 2);
      rules(d).forEach((line, k) => {
        const ly = py + 104 + k * 42;
        const bad = k === 3 && d.startCurses;
        diamond(ctx, x - pw / 2 + 44, ly, 8, bad ? '#c0392b' : '#b8862a', '#3a2412', 2);
        wrapText(ctx, line, x - pw / 2 + 64, ly, pw - 90, 30, { size: 24, weight: 600, color: INK, boldColor: bad ? '#b02a1a' : '#7a2a10' });
      });
      ctx.restore();
      // SELECT button
      const by = 936 - lk * 6;
      ctx.save(); ctx.globalAlpha = (sel ? 1 : 0.6) * Math.min(1, enter * 1.4);
      const bs = sel ? 1 + Math.sin(t * 5) * 0.03 : 1;
      ctx.translate(x, by); ctx.scale(bs, bs);
      button(ctx, sel ? 'SELECT' : 'Select', 0, 0, 280, 78, { selected: sel, color: sel ? '#2e9447' : '#4a5a48', size: 38 });
      ctx.restore();
    });
    // party strip
    text(ctx, 'PARTY', 60, H - 50, { size: 28, color: '#e6d4ab', sw: 5, align: 'left' });
    const dsp = this.players.length > 4 ? 76 : 96, dr = this.players.length > 4 ? 28 : 32;   // V4.3: 5-8 heroes
    this.players.forEach((p, i) => {
      const bx = 190 + i * dsp;
      heroBadge(ctx, p.heroId, bx, H - 54, dr, p.colorIdx != null ? p.colorIdx : i);
      playerTag(ctx, p.colorIdx != null ? p.colorIdx : i, bx, H - 16, { size: 18, text: p.isBot ? 'HERO' : 'H' + ((p.colorIdx != null ? p.colorIdx : i) + 1) });
    });
    vignette(ctx, 0.45);
    header(ctx, 'DIFFICULTY', 50, { h: 92, size: 66 });
    hintRow(ctx, [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'Confirm'], [[anyTok('back')], 'Back']]);
  }
}
