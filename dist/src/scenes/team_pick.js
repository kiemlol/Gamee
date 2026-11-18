// Bot Battle team pick (overlay, after Bot Battle 1v1 / 4v4 / 8v8 in scenes/arena_pick.js): choose the heroes of the
// BLUE team (slot 1 = the player's hero, can be changed) and optionally of the RED team (default: random). Any hero of
// the roster (HERO_ORDER, unlocked or not); no hero twice. Empty slots are filled at random on Start.
// params {battle, hero, dev, pick (prefill {blue: [id|null], red: [id|null] | null}), onStart(cfg), onBack()}
//   cfg = {battle, hero, blueIds (CPU heroes of blue), redIds (null = random), pick}
// Mouse: click a hero to put it in the highlighted slot (click it again to take it out), click a slot to highlight it.
// Keys / pad: arrows move over the grid and the buttons, Enter / A = pick, Backspace = clear the highlighted slot,
// F = Random Fill, T = Red: Random / Choose, S = Start, Esc / B = Back.
import { isJobHero } from '../data/jobs.js';   // main jobs: one per adventurer, never a random / collectible hero
import { activeProfile, heroUnlocked } from '../game/profile.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, panel, vignette, roundRect, drawSprite, glow } from '../core/render.js';
import { clamp, easeOutBack } from '../core/math.js';
import { L } from '../core/i18n.js';
import { HEROES, HERO_ORDER, heroDrawScale, heroClassLabel } from '../data/heroes.js';
import { TEAM_COL, pickHeroes } from '../game/bot_battle.js';
import { chunky, hintRow, anyTok, Pointer } from './screens_ui.js';
import { eyeLock } from './hub_ui.js';
import { ScrollView } from './scroll_view.js';   // the grid scrolls when the roster outgrows 5 rows (user 2026-10-21)
import { wheel } from './hub_items.js';

const COLS = 9, TILE = 128, GAP = 10, GX = 52, GY = 196;
const VROWS = 5;   // visible grid rows (more heroes scroll: wheel, drag, scrollbar, keys follow the focus)
const GVIEW = { x: GX - 6, y: GY - 6, w: COLS * (TILE + GAP) - GAP + 12, h: VROWS * (TILE + GAP) - GAP + 12 };
const BTNS = [
  { id: 'back', label: 'Back', key: 'Esc' }, { id: 'fill', label: 'Random Fill', key: 'F' },
  { id: 'red', label: 'Red: Random', key: 'T' }, { id: 'start', label: 'Start', key: 'S' },
];

export default class TeamPickScene {
  constructor(game) {
    this.game = game; this.t = 0; this.ptr = new Pointer();
    // main jobs: only the adventurer's own job hero (data/jobs.js)
    this.ids = HERO_ORDER.filter((id) => HEROES[id] && (!isJobHero(id) || heroUnlocked(activeProfile(game), id)));
    this.focus = 'grid'; this.gi = 0; this.bi = 3;
  }
  enter(params = {}) {
    this.params = params;
    const n = this.n = Math.max(1, +params.battle || 1);
    const pre = params.pick || {};
    this.blue = Array.from({ length: n }, (_, i) => (pre.blue && pre.blue[i] && HEROES[pre.blue[i]] ? pre.blue[i] : null));
    if (!this.blue[0]) this.blue[0] = HEROES[params.hero] ? params.hero : this.ids[0];
    this.redChoose = !!(pre.red && pre.red.some(Boolean));
    this.red = Array.from({ length: n }, (_, i) => (this.redChoose && pre.red[i] && HEROES[pre.red[i]] && !this.blue.includes(pre.red[i]) ? pre.red[i] : null));
    this.active = { side: 'blue', i: this.nextEmpty('blue', 1) };
    this.gi = Math.max(0, this.ids.indexOf(this.blue[0]));
    this.sv = new ScrollView(GVIEW, { step: TILE + GAP, barX: GVIEW.x + GVIEW.w + 6, barW: 12 });
    this.sv.setContent(Math.ceil(this.ids.length / COLS) * (TILE + GAP) - GAP + 12);
    this.revealGi(true);
    if (this.wheel) this.wheel.destroy();
    this.wheel = wheel();
    this.game.audio.sfx('ui_card', { vol: 0.5 });
  }
  exit() { if (this.wheel) { this.wheel.destroy(); this.wheel = null; } }
  /** Keep the focused grid tile in view. */
  revealGi(now = false) { const top = Math.floor(this.gi / COLS) * (TILE + GAP); this.sv.reveal(top, top + TILE + 12, now); }
  team(side) { return side === 'red' ? this.red : this.blue; }
  where(id) {
    let i = this.blue.indexOf(id); if (i >= 0) return { side: 'blue', i };
    i = this.red.indexOf(id); if (i >= 0 && this.redChoose) return { side: 'red', i };
    return null;
  }
  nextEmpty(side, from = 0) {
    const T = this.team(side);
    for (let k = 0; k < T.length; k++) { const i = (from + k) % T.length; if (!T[i]) return i; }
    return Math.min(from, T.length - 1);
  }
  sfx(n) { if (this.game.audio) this.game.audio.sfx(n); }

  // ------------------------------------------------------------------ actions
  pickHero(id) {
    const at = this.where(id), A = this.active;
    if (at) {
      if (at.side === 'blue' && at.i === 0) { this.sfx('ui_back'); return; }   // the player's slot is only ever replaced
      this.team(at.side)[at.i] = null;
      this.active = { side: at.side, i: at.i };
      this.sfx('ui_back');
      return;
    }
    const T = this.team(A.side);
    T[A.i] = id;
    this.sfx('ui_confirm');
    this.active = { side: A.side, i: this.nextEmpty(A.side, A.i + 1) };
  }
  clearActive() {
    const A = this.active;
    if (A.side === 'blue' && A.i === 0) return;
    if (this.team(A.side)[A.i]) { this.team(A.side)[A.i] = null; this.sfx('ui_back'); }
  }
  fill() {
    const used = this.blue.concat(this.redChoose ? this.red : []).filter(Boolean);
    const rnd = Math.random;
    for (const side of ['blue', 'red']) {
      if (side === 'red' && !this.redChoose) continue;
      const T = this.team(side);
      for (let i = 0; i < T.length; i++) if (!T[i]) { const [id] = pickHeroes(rnd, 1, used); T[i] = id; used.push(id); }
    }
    this.sfx('ui_confirm');
  }
  toggleRed() {
    this.redChoose = !this.redChoose;
    if (this.redChoose) { for (let i = 0; i < this.n; i++) if (this.red[i] && this.blue.includes(this.red[i])) this.red[i] = null; this.active = { side: 'red', i: this.nextEmpty('red') }; }
    else if (this.active.side === 'red') this.active = { side: 'blue', i: this.nextEmpty('blue', 1) };
    this.sfx('ui_move');
  }
  start() {
    const pick = { blue: this.blue.slice(), red: this.redChoose ? this.red.slice() : null };
    const blue = this.blue.slice(), red = this.redChoose ? this.red.slice() : null;
    const used = blue.concat(red || []).filter(Boolean);
    for (let i = 0; i < blue.length; i++) if (!blue[i]) { blue[i] = pickHeroes(Math.random, 1, used)[0]; used.push(blue[i]); }
    if (red) for (let i = 0; i < red.length; i++) if (!red[i]) { red[i] = pickHeroes(Math.random, 1, used)[0]; used.push(red[i]); }
    const cfg = { battle: this.n, hero: blue[0], blueIds: blue.slice(1), redIds: red, pick };
    this.sfx('ui_confirm');
    this.game.popOverlay();
    if (this.params.onStart) this.params.onStart(cfg);
  }
  back() { this.sfx('ui_back'); this.game.popOverlay(); if (this.params.onBack) this.params.onBack(); }
  press(id) {
    if (id === 'back') this.back();
    else if (id === 'fill') this.fill();
    else if (id === 'red') this.toggleRed();
    else if (id === 'start') this.start();
  }

  // ------------------------------------------------------------------ layout (shared by input + render)
  tileRect(i) { const c = i % COLS, r = Math.floor(i / COLS), sy = this.sv ? Math.round(this.sv.sy) : 0; return { x: GX + c * (TILE + GAP), y: GY + r * (TILE + GAP) - sy, w: TILE, h: TILE }; }
  /** The clickable (visible) part of a grid tile, null when scrolled out. */
  tileHit(i) { const r = this.tileRect(i); return this.sv ? this.sv.vis(r) : r; }
  slotRect(side, i) {
    const x0 = 1340, y0 = side === 'blue' ? 200 : 590, w = 262, h = 70;
    const c = this.n > 4 ? i % 2 : 0, r = this.n > 4 ? Math.floor(i / 2) : i;
    return { x: x0 + c * (w + 12) + (this.n > 4 ? 0 : 137), y: y0 + r * (h + 8), w, h };
  }
  btnRect(i) { const bw = 300, gap = 22, x0 = W / 2 - (BTNS.length * bw + (BTNS.length - 1) * gap) / 2; return { x: x0 + i * (bw + gap), y: 968, w: bw, h: 80 }; }
  hit(r, p) { return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }

  update(dt) {
    this.t += dt;
    if (this.t < 0.2) return;
    const m = input.menuAny(), p = this.ptr.update(), click = p.click, sv = this.sv;
    // grid scrolling: wheel anywhere, a drag (list or scrollbar thumb) owns the pointer until released
    const wpx = this.wheel ? this.wheel.takePx() : 0;
    if (wpx && !sv.drag) sv.wheel(wpx);
    sv.update(dt);
    if (sv.drag) { const k = sv.dragStep(input.mouse); if (k != null) { this.focus = 'grid'; this.gi = k; this.pickHero(this.ids[k]); } return; }
    // mouse
    let hov = null;
    for (let i = 0; i < this.ids.length; i++) { const hr = this.tileHit(i); if (hr && this.hit(hr, p)) hov = { k: 'grid', i }; }
    for (let i = 0; i < BTNS.length; i++) if (this.hit(this.btnRect(i), p)) hov = { k: 'btn', i };
    for (const side of ['blue', 'red']) if (side === 'blue' || this.redChoose) for (let i = 0; i < this.n; i++) if (this.hit(this.slotRect(side, i), p)) hov = { k: 'slot', side, i };
    if (hov && p.moved) { if (hov.k === 'grid') { this.focus = 'grid'; this.gi = hov.i; } else if (hov.k === 'btn') { this.focus = 'btn'; this.bi = hov.i; } }
    if (click && (!hov || hov.k === 'grid')) {   // the grid view: tap = pick, press + drag = scroll, scrollbar
      const r = sv.press(p.x, p.y, input.mouse, hov ? hov.i : null);
      if (r === 'drag' || r === 'bar' || (r === 'tap' && !hov)) return;
    }
    if (click && hov) {
      if (hov.k === 'grid') this.pickHero(this.ids[hov.i]);
      else if (hov.k === 'btn') this.press(BTNS[hov.i].id);
      else { const same = this.active.side === hov.side && this.active.i === hov.i; if (same) this.clearActive(); else { this.active = { side: hov.side, i: hov.i }; this.sfx('ui_move'); } }
      return;
    }
    // hotkeys
    if (input.pressedKey('KeyF')) { this.fill(); return; }
    if (input.pressedKey('KeyT')) { this.toggleRed(); return; }
    if (input.pressedKey('KeyS')) { this.start(); return; }
    if (input.pressedKey('Backspace') || input.pressedKey('Delete')) { this.clearActive(); return; }
    if (m.back || m.start) { this.back(); return; }
    // keys / pad
    const n = this.ids.length;
    if (this.focus === 'grid') {
      if (m.left) this.gi = (this.gi + n - 1) % n;
      if (m.right) this.gi = (this.gi + 1) % n;
      if (m.up && this.gi >= COLS) this.gi -= COLS;
      if (m.down) { if (this.gi + COLS < n) this.gi += COLS; else { this.focus = 'btn'; } }
      if (m.left || m.right || m.up || m.down) { this.sfx('ui_move'); if (this.focus === 'grid') this.revealGi(); }
      if (m.confirm && !click) this.pickHero(this.ids[this.gi]);
    } else {
      if (m.left) this.bi = (this.bi + BTNS.length - 1) % BTNS.length;
      if (m.right) this.bi = (this.bi + 1) % BTNS.length;
      if (m.up) { this.focus = 'grid'; this.revealGi(); }
      if (m.left || m.right || m.up) this.sfx('ui_move');
      if (m.confirm && !click) this.press(BTNS[this.bi].id);
    }
  }

  // ------------------------------------------------------------------ render
  portrait(ctx, id, r, alpha = 1) {
    ctx.save();
    roundRect(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 10); ctx.clip();
    const s = Math.min(r.w, r.h);
    // head-and-shoulders bust: lock the eyes at a fixed spot so every hero's face shows (old feet crop cut heads off)
    const eye = eyeLock(`heroes/${id}_0`, s * 1.25);
    if (eye) drawSprite(ctx, eye.id, r.x + r.w / 2, r.y + s * 0.42, { raw: true, ax: eye.ax, ay: eye.ay, scale: eye.scale, alpha });
    else drawSprite(ctx, `heroes/${id}_0`, r.x + r.w / 2, r.y + s * 1.55, { h: s * 1.6 * heroDrawScale(id), alpha });
    ctx.restore();
  }
  render(ctx) {
    const t = this.t, a = Math.min(1, t * 6), k = easeOutBack(clamp(t / 0.35, 0, 1));
    ctx.fillStyle = `rgba(5,3,10,${0.9 * a})`; ctx.fillRect(0, 0, W, H);
    vignette(ctx, 0.6 * a);
    ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - k) * -60);
    chunky(ctx, `PICK YOUR TEAM · ${this.n}v${this.n}`, W / 2, 70, 60);
    text(ctx, L('Click a hero to fill the highlighted slot · click it again to take it out · empty slots are filled at random',
      'คลิกฮีโร่เพื่อใส่ช่องที่เลือก · คลิกซ้ำเพื่อเอาออก · ช่องว่างจะสุ่มให้ตอนเริ่ม'), W / 2, 136, { size: 22, font: 'body', weight: 800, color: '#e8dcc0', stroke: '#0a0610', sw: 4, maxWidth: 1700 });
    ctx.restore();
    // grid
    const T = this.t, sv = this.sv;
    sv.clip(ctx, 12);
    for (let i = 0; i < this.ids.length; i++) {
      const id = this.ids[i], r = this.tileRect(i), at = this.where(id), cur = this.focus === 'grid' && this.gi === i;
      if (r.y > GVIEW.y + GVIEW.h || r.y + r.h < GVIEW.y) continue;   // scrolled out
      const col = at ? TEAM_COL[at.side] : null;
      ctx.fillStyle = at ? (at.side === 'red' ? 'rgba(90,20,30,0.95)' : 'rgba(20,50,90,0.95)') : 'rgba(30,22,36,0.92)';
      roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
      this.portrait(ctx, id, r, at ? 1 : 0.92);
      ctx.fillStyle = 'rgba(8,5,12,0.72)'; ctx.fillRect(r.x + 3, r.y + r.h - 30, r.w - 6, 27);
      text(ctx, HEROES[id].name, r.x + r.w / 2, r.y + r.h - 16, { size: 18, color: col || '#f2e6c8', stroke: '#0a0610', sw: 3, maxWidth: r.w - 10 });
      ctx.lineWidth = cur ? 5 : at ? 4 : 2; ctx.strokeStyle = cur ? '#ffe08a' : col || 'rgba(255,240,210,0.25)';
      roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke();
      if (at) {
        ctx.fillStyle = col; roundRect(ctx, r.x + 6, r.y + 6, 34, 28, 8); ctx.fill();
        text(ctx, at.side === 'blue' && at.i === 0 ? 'P1' : String(at.i + 1), r.x + 23, r.y + 21, { size: 18, color: '#fff', stroke: '#0a0610', sw: 3 });
      }
      if (cur) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 120, '#ffe08a', 0.18 + 0.08 * Math.sin(T * 6));
    }
    sv.unclip(ctx);
    sv.drawChrome(ctx, this.ptr, { bg: '5,3,10', fade: 36 });
    const ci = this.ids[this.gi];
    if (this.focus === 'grid' && ci) text(ctx, `${HEROES[ci].name} · ${heroClassLabel(ci)}`, GX + (COLS * (TILE + GAP)) / 2, Math.min(GY + Math.ceil(this.ids.length / COLS) * (TILE + GAP), GVIEW.y + GVIEW.h + 6) + 24, { size: 26, color: '#ffe08a', stroke: '#0a0610', sw: 5 });
    // teams
    this.renderTeam(ctx, 'blue', 'BLUE · YOUR TEAM', 170);
    this.renderTeam(ctx, 'red', this.redChoose ? 'RED · CHOSEN' : 'RED · RANDOM', 560);
    // buttons
    BTNS.forEach((b, i) => {
      const r = this.btnRect(i), sel = this.focus === 'btn' && this.bi === i, start = b.id === 'start';
      const label = b.id === 'red' ? (this.redChoose ? 'Red: Choose' : 'Red: Random') : b.label;
      if (sel) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 220, start ? '#7fff9a' : '#ffd36b', 0.3);
      ctx.fillStyle = sel ? (start ? 'rgba(140,240,150,0.97)' : 'rgba(255,214,120,0.97)') : start ? 'rgba(20,70,36,0.94)' : 'rgba(20,12,24,0.92)';
      roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
      ctx.lineWidth = sel ? 5 : 3; ctx.strokeStyle = sel ? '#fff6d0' : start ? '#7fe08a' : 'rgba(255,240,210,0.45)'; ctx.stroke();
      text(ctx, label, r.x + r.w / 2 + 14, r.y + r.h / 2 + 2, { size: 32, color: sel ? '#2a1606' : '#f2e6c8', stroke: sel ? '#ffe9b0' : '#0a0610', sw: sel ? 2 : 5, maxWidth: r.w - 80 });
      ctx.fillStyle = sel ? '#2a1606' : '#ffd36b'; roundRect(ctx, r.x + 10, r.y + 22, b.key.length > 1 ? 50 : 34, 34, 8); ctx.fill();
      text(ctx, b.key, r.x + 10 + (b.key.length > 1 ? 25 : 17), r.y + 40, { size: b.key.length > 1 ? 17 : 22, color: sel ? '#ffd36b' : '#2a1606', sw: 0 });
    });
    hintRow(ctx, [[[anyTok('move')], 'Move'], [[anyTok('confirm')], 'Pick'], [[anyTok('back')], 'Back']], { y: 30, size: 22 });
  }
  renderTeam(ctx, side, title, y) {
    const col = TEAM_COL[side];
    panel(ctx, 1320, y - 30, 580, 380, 'dark', { seed: side === 'blue' ? 31 : 32, alpha: 0.92 });
    text(ctx, title, 1610, y + 8, { size: 30, color: col, stroke: '#0a0610', sw: 6 });
    const T = this.team(side), show = side === 'blue' || this.redChoose;
    for (let i = 0; i < this.n; i++) {
      const r = this.slotRect(side, i), id = show ? T[i] : null, act = show && this.active.side === side && this.active.i === i;
      ctx.fillStyle = id ? (side === 'red' ? 'rgba(90,20,30,0.95)' : 'rgba(20,50,90,0.95)') : 'rgba(255,240,210,0.06)';
      roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
      ctx.lineWidth = act ? 5 : 2; ctx.strokeStyle = act ? '#ffe08a' : rgbaOr(col, id);
      if (!id) ctx.setLineDash([8, 6]);
      roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke(); ctx.setLineDash([]);
      if (id) {
        this.portrait(ctx, id, { x: r.x, y: r.y, w: r.h, h: r.h });
        text(ctx, HEROES[id].name, r.x + r.h + 12, r.y + r.h / 2 - 10, { size: 24, color: '#fff3c4', stroke: '#0a0610', sw: 4, align: 'left', maxWidth: r.w - r.h - 20 });
        text(ctx, side === 'blue' && i === 0 ? 'YOU' : 'BOT', r.x + r.h + 12, r.y + r.h / 2 + 18, { size: 16, font: 'body', weight: 800, color: col, sw: 0, align: 'left' });
      } else text(ctx, show ? (act ? 'Pick a hero' : 'Random') : '?', r.x + r.w / 2, r.y + r.h / 2, { size: 22, font: 'body', weight: 800, color: act ? '#ffe08a' : '#8a8090', sw: 0 });
    }
  }
}
function rgbaOr(col, filled) { return filled ? col : 'rgba(255,240,210,0.35)'; }
