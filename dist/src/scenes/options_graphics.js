// Options > Graphics: quality presets (High / Medium / Low / Potato) + individual effect settings. Every change is
// saved in game.save.settings and applied live (game.applySettings -> core/quality.js Q, engine render scale).
// Page controller used by scenes/options.js: update(dt, m, p) -> 'back' | null, render(ctx, t).
import { W } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, panel, glow, roundRect } from '../core/render.js';
import { clamp } from '../core/math.js';
import { applyPreset, matchPreset, QUALITY_IDS, RENDER_SCALES, DMG_MODES, FPS_CAPS } from '../core/quality.js';
import { chunky, ink, chevron, glyph, navList, INK, INK_SOFT } from './screens_ui.js';

const ROWS = [
  { id: 'quality', label: 'Graphics Quality', kind: 'choice', icon: 'star', opts: QUALITY_IDS, names: ['High', 'Medium', 'Low', 'Potato'] },
  { id: 'particles', label: 'Particles', kind: 'slider', icon: 'sun', min: 0, max: 1, step: 0.1 },
  { id: 'fxOpacity', label: 'Effects Opacity', kind: 'slider', icon: 'eye', min: 0.3, max: 1, step: 0.1 },
  { id: 'shake', label: 'Screen Shake', kind: 'toggle', icon: 'flame' },
  { id: 'glow', label: 'Lighting Glow', kind: 'toggle', icon: 'sun' },
  { id: 'weather', label: 'Weather', kind: 'toggle', icon: 'feather' },
  { id: 'shader', label: 'Map Shader', kind: 'slider', icon: 'eye', min: 0, max: 1, step: 0.1 },
  { id: 'dmgNumbers', label: 'Damage Numbers', kind: 'choice', icon: 'star', opts: DMG_MODES, names: ['All', 'Crits', 'Off'] },
  { id: 'bubbles', label: 'Speech & Emote Bubbles', kind: 'toggle', icon: 'heart' },
  { id: 'hitstop', label: 'Hit-stop', kind: 'toggle', icon: 'flame' },
  { id: 'bossRig', label: 'Boss Animation', kind: 'toggle', icon: 'star' },
  { id: 'renderScale', label: 'Render Scale', kind: 'choice', icon: 'eye', opts: RENDER_SCALES, names: ['100%', '75%', '50%'] },
  { id: 'fps', label: 'Frame Rate', kind: 'choice', icon: 'flame', opts: FPS_CAPS, names: ['30 FPS', '60 FPS', '120 FPS'] },
  { id: 'showFps', label: 'Show FPS', kind: 'toggle', icon: 'eye' },
  { id: 'renderer', label: 'Renderer', kind: 'choice', icon: 'sun', opts: ['webgl', 'canvas'], names: ['WebGL', 'Canvas'] },
  { id: 'back', label: 'Back', kind: 'button' },
];
const HELP = {
  quality: 'Preset for every setting below. Changing one by hand makes it "Custom".',
  particles: 'How many sparks, smoke puffs and motes are spawned (fewer = faster).',
  fxOpacity: 'Dims flashy effects: glows, slashes, rings, glowing particles, screen flashes.',
  shake: 'Camera shake on big hits.',
  glow: 'Additive light glow layer and halos (the day / night tint stays).',
  weather: 'Rain, storms, snow, sandstorms, fog, embers and floating motes.',
  shader: 'WebGL only: colour grading, soft bloom, heat haze and water shimmer on the map. 0% = off.',
  fps: '120 FPS draws smoother in-between frames on fast screens (the game itself still runs at 60).',
  showFps: 'Small frames-per-second counter in the top-right corner.',
  dmgNumbers: 'Floating damage numbers: all, only crits (+ heals), or none.',
  bubbles: 'Speech bubbles and emote bubbles over heroes.',
  hitstop: 'Short freeze frame on heavy hits.',
  bossRig: 'Lively mesh-rigged boss motion (off = simple frame swaps, a little faster).',
  renderScale: 'Internal resolution of the game canvas (lower = much faster on weak GPUs).',
  renderer: 'WebGL draws on the GPU (much faster). Canvas = the old renderer. Takes effect after reloading the game.',
  back: '',
};
export const GFX_PANEL = { x: W / 2 - 560, y: 112, w: 1120, h: 920 };
const ROW0 = GFX_PANEL.y + 104, ROWH = 43;   // 16 rows (crit display + HP bar looks are fixed now, not player options)
const LX = GFX_PANEL.x + 70, TX = W / 2 + 40, TW = 330;

export class GraphicsPage {
  constructor(game) { this.game = game; this.sel = 0; this.dragging = false; this.tog = {}; this.flash = 0; }
  enter() {
    this.sel = 0; this.dragging = false;
    const s = this.game.settings;
    for (const r of ROWS) if (r.kind === 'toggle') this.tog[r.id] = s[r.id] !== false ? 1 : 0;
  }
  rows() { return ROWS.map((r, i) => ({ x: GFX_PANEL.x + 30, y: ROW0 + i * ROWH - ROWH / 2 + 3, w: GFX_PANEL.w - 60, h: ROWH - 6 })); }
  /** Pill rects of a choice row. */
  pills(r, y) {
    const pw = r.pw || 118, gap = r.pw ? 6 : 10, x0 = TX - 20;
    return r.opts.map((o, i) => ({ x: x0 + i * (pw + gap), y: y - 20, w: pw, h: 40 }));
  }
  apply(changed) {
    const g = this.game, s = g.settings;
    if (changed !== 'quality' && changed !== 'shake' && changed !== 'bubbles' && changed !== 'hitstop' && changed !== 'renderer') s.quality = matchPreset(s);
    g.applySettings();
    s.gfxByUser = true;   // the player chose: core/touch.js phoneGraphics never changes it again (the phone / tablet ladder in game/perf_guard.js still moves from here)
    if (changed === 'renderer') s.rendererByUser = true;   // a renderer picked by hand is never switched by the game
    g.persist();
  }
  setValue(r, v) {
    const g = this.game, s = g.settings;
    if (r.kind === 'slider') {
      v = Math.round(clamp(v, r.min, r.max) / r.step) * r.step;
      v = Math.round(v * 100) / 100;
      if (v === s[r.id]) return;
      s[r.id] = v;
      g.audio.sfx('ui_move', { vol: 0.6 });
    } else if (r.kind === 'choice') {
      if (s[r.id] === v) return;
      if (r.id === 'quality') { applyPreset(s, v); this.flash = 1; } else s[r.id] = v;
      g.audio.sfx('ui_confirm');
    } else if (r.kind === 'toggle') {
      s[r.id] = !(s[r.id] !== false);
      g.audio.sfx('ui_confirm');
      if (r.id === 'shake' && s.shake) g.audio.sfx('hit_heavy', { vol: 0.5 });
    }
    this.apply(r.id);
  }
  cycle(r, d) {
    const s = this.game.settings;
    const list = r.opts;
    let i = list.indexOf(s[r.id] == null && r.def != null ? r.def : s[r.id]);
    if (i < 0) i = 0; else i = (i + d + list.length) % list.length;
    this.setValue(r, list[i]);
  }
  /** Returns 'back' when the page should close. */
  update(dt, m, p) {
    const g = this.game, s = g.settings;
    this.flash = Math.max(0, this.flash - dt * 2);
    for (const id in this.tog) this.tog[id] += ((s[id] !== false ? 1 : 0) - this.tog[id]) * Math.min(1, dt * 14);
    if (m.back) { g.audio.sfx('ui_back'); return 'back'; }
    this.sel = navList(g, this.sel, ROWS.length, m, 'y');
    const rects = this.rows();
    if (p.moved && !this.dragging) { const k = p.pick(rects); if (k >= 0 && k !== this.sel) { this.sel = k; g.audio.sfx('ui_move'); } }
    const r = ROWS[this.sel], y = ROW0 + this.sel * ROWH;
    if (r.kind === 'slider') {
      if (m.left) this.setValue(r, s[r.id] - r.step);
      if (m.right) this.setValue(r, s[r.id] + r.step);
      if (p.click && p.x >= TX - 20 && p.x <= TX + TW + 20 && Math.abs(p.y - y) < 24) this.dragging = true;
      if (this.dragging) {
        if (input.mouse.down) this.setValue(r, r.min + ((p.x - TX) / TW) * (r.max - r.min)); else this.dragging = false;
      }
    } else if (r.kind === 'toggle') {
      if (m.confirm || m.left || m.right || (p.click && p.pick(rects) === this.sel)) this.setValue(r);
    } else if (r.kind === 'choice') {
      let hit = -1;
      if (p.click) this.pills(r, y).forEach((q, i) => { if (p.in(q)) hit = i; });
      if (hit >= 0) this.setValue(r, r.opts[hit]);
      else if (m.left) this.cycle(r, -1);
      else if (m.right || m.confirm || (p.click && p.pick(rects) === this.sel)) this.cycle(r, 1);
    } else if (r.kind === 'button') {
      if (m.confirm || (p.click && p.pick(rects) === this.sel)) { g.audio.sfx('ui_confirm'); return 'back'; }
    }
    return null;
  }
  render(ctx, t) {
    const s = this.game.settings, P = GFX_PANEL;
    panel(ctx, P.x, P.y, P.w, P.h, 'parchment', { seed: 19 });
    panel(ctx, W / 2 - 230, P.y - 50, 460, 100, 'wood', { seed: 20 });
    chunky(ctx, 'GRAPHICS', W / 2, P.y, 62);
    const cur = s.quality === 'custom' ? 'Custom' : null;
    ROWS.forEach((r, i) => {
      const y = ROW0 + i * ROWH, sel = i === this.sel;
      if (sel) {
        ctx.fillStyle = 'rgba(120,70,20,0.16)'; roundRect(ctx, P.x + 40, y - ROWH / 2 + 2, P.w - 80, ROWH - 4, 12); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(160,48,15,0.5)'; ctx.stroke();
        chevron(ctx, P.x + 62 + Math.sin(t * 7) * 4, y, 12, 'right');
      }
      if (r.kind === 'button') {
        if (sel) { glow(ctx, W / 2, y, 170, '#ffb84a', 0.3); panel(ctx, W / 2 - 120, y - 23, 240, 46, 'wood', { seed: 14 }); chunky(ctx, 'Back', W / 2, y + 2, 34); }
        else ink(ctx, 'Back', W / 2, y, 30, { font: 'display', weight: 400, color: '#5a3a1c' });
        return;
      }
      glyph(ctx, r.icon, LX + 30, y, 26, sel ? '#a0300f' : INK_SOFT);
      const label = r.id === 'quality' && cur ? r.label + ' (' + cur + ')' : r.label;
      ink(ctx, label, LX + 60, y, 27, { align: 'left', color: sel ? '#a0300f' : INK, maxWidth: TX - LX - 90 });
      if (r.kind === 'slider') this._slider(ctx, r, y, sel);
      else if (r.kind === 'toggle') this._toggle(ctx, r, y, sel);
      else this._choice(ctx, r, y, sel);
    });
    const help = HELP[ROWS[this.sel].id];
    if (help) text(ctx, help, W / 2, P.y + P.h - 44, { size: 22, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, maxWidth: P.w - 120 });
  }
  _slider(ctx, r, y, sel) {
    const s = this.game.settings;
    const v = clamp(s[r.id] == null ? 1 : s[r.id], r.min, r.max), f = (v - r.min) / (r.max - r.min);
    ctx.fillStyle = '#2a1a0e'; roundRect(ctx, TX - 4, y - 15, TW + 8, 30, 15); ctx.fill();
    ctx.fillStyle = '#4a3420'; roundRect(ctx, TX, y - 11, TW, 22, 11); ctx.fill();
    ctx.fillStyle = sel ? '#ffb030' : '#d88a2a'; roundRect(ctx, TX, y - 11, Math.max(22, TW * f), 22, 11); ctx.fill();
    const kx = TX + TW * f;
    if (sel) glow(ctx, kx, y, 40, '#ffd36b', 0.5);
    ctx.beginPath(); ctx.arc(kx, y, sel ? 18 : 15, 0, Math.PI * 2); ctx.fillStyle = '#fff4dc'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#2a1a0e'; ctx.stroke();
    ink(ctx, r.id === 'shader' && v <= 0 ? 'Off' : Math.round(v * 100) + '%', TX + TW + 28, y, 27, { align: 'left', font: 'display', weight: 400, color: sel ? '#a0300f' : INK });
  }
  _toggle(ctx, r, y, sel) {
    const on = this.tog[r.id] || 0;
    const bx = TX + 40, bw = 124, bh = 38;
    ctx.fillStyle = '#2a1a0e'; roundRect(ctx, bx - 4, y - bh / 2 - 4, bw + 8, bh + 8, (bh + 8) / 2); ctx.fill();
    ctx.fillStyle = on > 0.5 ? '#3aa04a' : '#8a3a2a'; roundRect(ctx, bx, y - bh / 2, bw, bh, bh / 2); ctx.fill();
    const kx = bx + bh / 2 + (bw - bh) * on;
    text(ctx, on > 0.5 ? 'ON' : 'OFF', on > 0.5 ? bx + 38 : bx + bw - 38, y + 1, { size: 22, color: '#fff8e8', stroke: '#1a0d06', sw: 4 });
    if (sel) glow(ctx, kx, y, 44, '#ffd36b', 0.4);
    ctx.beginPath(); ctx.arc(kx, y, bh / 2 - 5, 0, Math.PI * 2); ctx.fillStyle = '#fff4dc'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#2a1a0e'; ctx.stroke();
  }
  _choice(ctx, r, y, sel) {
    const s = this.game.settings;
    this.pills(r, y).forEach((q, i) => {
      const on = (s[r.id] == null && r.def != null ? r.def : s[r.id]) === r.opts[i];
      ctx.fillStyle = '#2a1a0e'; roundRect(ctx, q.x - 3, q.y - 3, q.w + 6, q.h + 6, (q.h + 6) / 2); ctx.fill();
      ctx.fillStyle = on ? (sel ? '#e0902a' : '#c8782a') : '#5a4430'; roundRect(ctx, q.x, q.y, q.w, q.h, q.h / 2); ctx.fill();
      if (on && r.id === 'quality' && this.flash > 0) glow(ctx, q.x + q.w / 2, y, 80, '#ffd36b', 0.5 * this.flash);
      text(ctx, r.names[i], q.x + q.w / 2, y + 1, { size: r.pw ? 18 : 22, color: on ? '#fff8e8' : '#c8b49a', stroke: '#1a0d06', sw: on ? 4 : 3, maxWidth: q.w - 12 });
    });
  }
}
