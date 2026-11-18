// Options > Mission Modes page (page controller used by scenes/options.js, same contract as options_graphics.js:
// enter(), update(dt, menu, pointer) -> 'back' | null, render(ctx, t)). Rows: master switch (settings.modes) and one
// toggle per mode (settings.modeOff[id] = true turns it off). Changes apply from the next run (the map is rolled at
// the start of a run). Lives in src/game/modes/ so it disappears with the folder.
import { W } from '../../core/engine.js';
import { text, panel, glow, roundRect } from '../../core/render.js';
import { chunky, ink, chevron, navList, INK, INK_SOFT } from '../../scenes/screens_ui.js';
import * as CFG from '../../data/config.js';
import { MODE_LIST } from '../../data/modes.js';
import { assets } from '../../core/assets.js';
import { ICONS } from './icons.js';

const P = { x: W / 2 - 560, y: 112, w: 1120, h: 920 };
const ROWH = 74;

export class ModesPage {
  constructor(game) { this.game = game; this.sel = 0; this.tog = {}; }
  rowsList() {
    return [{ id: 'master', label: 'Mission Modes', kind: 'toggle' }]
      .concat(MODE_LIST.map((m) => ({ id: m.id, label: m.name, kind: 'toggle', def: m })))
      .concat([{ id: 'back', label: 'Back', kind: 'button' }]);
  }
  on(id) {
    const s = this.game.settings;
    if (id === 'master') return s.modes !== false;
    return !(s.modeOff && s.modeOff[id]);
  }
  enter() { this.sel = 0; for (const r of this.rowsList()) if (r.kind === 'toggle') this.tog[r.id] = this.on(r.id) ? 1 : 0; }
  rects(rows) { const y0 = P.y + 132; return rows.map((r, i) => ({ x: P.x + 30, y: y0 + i * ROWH - ROWH / 2 + 4, w: P.w - 60, h: ROWH - 8 })); }
  flip(id) {
    const g = this.game, s = g.settings;
    if (id === 'master') s.modes = !(s.modes !== false);
    else { s.modeOff = Object.assign({}, s.modeOff || {}); if (s.modeOff[id]) delete s.modeOff[id]; else s.modeOff[id] = true; }
    g.audio.sfx('ui_confirm');
    g.persist();
  }
  update(dt, m, p) {
    const g = this.game, rows = this.rowsList();
    for (const id in this.tog) this.tog[id] += ((this.on(id) ? 1 : 0) - this.tog[id]) * Math.min(1, dt * 14);
    if (m.back) { g.audio.sfx('ui_back'); return 'back'; }
    this.sel = navList(g, this.sel, rows.length, m, 'y');
    const rects = this.rects(rows);
    if (p.moved) { const k = p.pick(rects); if (k >= 0 && k !== this.sel) { this.sel = k; g.audio.sfx('ui_move'); } }
    const r = rows[this.sel];
    const click = p.click && p.pick(rects) === this.sel;
    if (r.kind === 'toggle' && (m.confirm || m.left || m.right || click)) this.flip(r.id);
    else if (r.kind === 'button' && (m.confirm || click)) { g.audio.sfx('ui_confirm'); return 'back'; }
    return null;
  }
  render(ctx, t) {
    const rows = this.rowsList(), master = this.on('master'), code = CFG.MODES_ENABLED !== false;
    panel(ctx, P.x, P.y, P.w, P.h, 'parchment', { seed: 23 });
    panel(ctx, W / 2 - 260, P.y - 50, 520, 100, 'wood', { seed: 24 });
    chunky(ctx, 'MISSION MODES', W / 2, P.y, 58);
    const y0 = P.y + 132;
    rows.forEach((r, i) => {
      const y = y0 + i * ROWH, sel = i === this.sel;
      if (sel) {
        ctx.fillStyle = 'rgba(120,70,20,0.16)'; roundRect(ctx, P.x + 40, y - 33, P.w - 80, 66, 12); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(160,48,15,0.5)'; ctx.stroke();
        chevron(ctx, P.x + 62 + Math.sin(t * 7) * 4, y, 12, 'right');
      }
      if (r.kind === 'button') {
        if (sel) { glow(ctx, W / 2, y, 170, '#ffb84a', 0.3); panel(ctx, W / 2 - 130, y - 28, 260, 56, 'wood', { seed: 14 }); chunky(ctx, 'Back', W / 2, y + 2, 38); }
        else ink(ctx, 'Back', W / 2, y, 32, { font: 'display', weight: 400, color: '#5a3a1c' });
        return;
      }
      const dim = r.def && !master;
      const a0 = ctx.globalAlpha;
      if (dim) ctx.globalAlpha = a0 * 0.45;
      if (r.def) {
        const art = 'icons/node_' + r.id;
        if (assets.has(art)) { const img = assets.img(art), k = 58 / Math.max(img.width, img.height); ctx.drawImage(img, P.x + 110 - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k); }
        else {
          ctx.beginPath(); ctx.arc(P.x + 110, y, 25, 0, Math.PI * 2); ctx.fillStyle = '#1a1020'; ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = r.def.color; ctx.stroke();
          const ic = ICONS[r.id]; if (ic) ic(ctx, P.x + 110, y, 17, t);
        }
        ink(ctx, r.label, P.x + 150, y - 12, 29, { align: 'left', color: sel ? '#a0300f' : INK, maxWidth: 420 });
        ink(ctx, r.def.inspiration, P.x + 150, y + 18, 19, { align: 'left', italic: true, color: INK_SOFT, maxWidth: 420 });
        if (r.def.enabled === false) ink(ctx, '(disabled in data/modes.js)', P.x + 600, y, 20, { align: 'left', italic: true, color: '#a0300f' });
      } else ink(ctx, r.label + (code ? '' : '  (off in config.js)'), P.x + 100, y, 31, { align: 'left', color: sel ? '#a0300f' : INK, maxWidth: 560 });
      this._toggle(ctx, r.id, y, sel);
      ctx.globalAlpha = a0;
    });
    const r = rows[this.sel];
    const help = r.id === 'master' ? 'Special missions mixed into the quest map. Changes apply from the next run.'
      : r.def ? r.def.intro : '';
    if (help) text(ctx, help, W / 2, P.y + P.h - 44, { size: 22, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, maxWidth: P.w - 120 });
  }
  _toggle(ctx, id, y, sel) {
    const on = this.tog[id] || 0, TX = W / 2 + 290;
    const bx = TX, bw = 130, bh = 46;
    ctx.fillStyle = '#2a1a0e'; roundRect(ctx, bx - 4, y - bh / 2 - 4, bw + 8, bh + 8, (bh + 8) / 2); ctx.fill();
    ctx.fillStyle = on > 0.5 ? '#3aa04a' : '#8a3a2a'; roundRect(ctx, bx, y - bh / 2, bw, bh, bh / 2); ctx.fill();
    const kx = bx + bh / 2 + (bw - bh) * on;
    text(ctx, on > 0.5 ? 'ON' : 'OFF', on > 0.5 ? bx + 38 : bx + bw - 38, y + 1, { size: 22, color: '#fff8e8', stroke: '#1a0d06', sw: 4 });
    if (sel) glow(ctx, kx, y, 44, '#ffd36b', 0.4);
    ctx.beginPath(); ctx.arc(kx, y, bh / 2 - 5, 0, Math.PI * 2); ctx.fillStyle = '#fff4dc'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#2a1a0e'; ctx.stroke();
  }
}
