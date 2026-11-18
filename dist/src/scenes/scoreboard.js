// SCOREBOARD overlay (TAB in rooms, docs/ARCH.md "Combat scoreboard (TAB)"): a wooden notice board over the paused room with two tabs —
// SCORES (one row per hero: party heroes incl. CPU allies, then summons and yellow-flag spirits; portrait, H-tag, class,
// level, damage + damage-share bar split physical / magic, DPS, kills, elite / boss damage, taken, healing, downs,
// revives, flags, skill / ult casts, top crit; MVP crown on the top damage dealer; scope This Room | Whole Run) and
// JOURNAL (the run's blessings & curses with their card text). Numbers come from game/scoreboard.js.
// Open: TAB (hold to peek: releasing after 0.3 s closes; a quick tap keeps it open) or a gamepad Back / View tap
// (game/scoreboard.scoreboardKey, polled by the room scene). Results screen: TAB opens it on the Whole Run scope.
// Keys: Q / E · LB / RB · Left / Right · click = scope; 1 / 2 · Up / Down · Confirm · click = tab; TAB / Back / Start = close.
// params {hold:'Tab' (peek key), pad (pad index that opened it), tab:'scores'|'journal', scope:'room'|'run', from}.
import { slotHero } from '../game/hero_names.js';   // main jobs: a job hero shows its owner's name
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, vignette, roundRect, rgba, measure, wrapText, wrapHeight, drawCover } from '../core/render.js';
import { partyColor } from '../core/ui.js';
import { easeOutBack, easeOutCubic, clamp, roman } from '../core/math.js';
import { tr } from '../core/i18n.js';
import { HEROES } from '../data/heroes.js';
import { BLESSINGS, CATEGORY_COLORS } from '../data/blessings.js';
import { CURSES } from '../data/curses.js';
import { DIFFICULTY, V3 } from '../data/config.js';
import { fmtClock } from '../game/profile.js';
import { drawIcon } from '../game/hud_util.js';
import { scoreRows, roomTime, runTime, scoreboardClosed } from '../game/scoreboard.js';
import { chunky, cream, ink, crown, icon, glyph, hintRow, chevron, keyToken, Pointer, INK, INK_SOFT } from './screens_ui.js';
import { heroHead } from './hub_ui.js';
import { classIcon, heroClass } from './hero_class.js';

const BOARD = { x: 46, y: 96, w: 1828, h: 900 };
const SHEET = { x: 86, y: 232, w: 1748, h: 730 };
const TABS = [{ id: 'scores', label: 'SCORES' }];   // user 2026-11-08: the JOURNAL page (blessings, curses) was the old game's: removed
const SCOPES = [{ id: 'room', label: 'This Room' }, { id: 'run', label: 'Whole Run' }];
const HOLD = 0.3;                         // TAB held longer than this then released = peek (closes)
const PHYS = '#e8762a', MAGIC = '#8a5ae0';
const SUMMON_COL = V3.summonColor || '#3ad6c8', SPIRIT_COL = '#ffc93a';
const MUTED = '#b4a07e', BEST = '#b06a08';
// column x (relative to SHEET.x): rank, portrait, name block, damage cell; then COLS centred at COL0 + i * COLW
const X = { rank: 58, head: 132, name: 188, nameEnd: 446, dmg: 462, dmgW: 290 };
const COL0 = 806, COLW = 94;
const COLS = [
  { id: 'dps', label: 'DPS', icon: 'icons/hourglass', g: 'hourglass' },
  { id: 'kills', label: 'Kills', icon: 'icons/skull', g: 'skull' },
  { id: 'elite', label: 'Elite DMG', icon: 'icons/node_boss', g: 'skull' },
  { id: 'taken', label: 'Taken', icon: 'icons/quest_shield', g: 'shield', noBest: true },
  { id: 'heal', label: 'Healing', icon: 'icons/heart', g: 'heart' },
  { id: 'downs', label: 'Downs', icon: 'icons/life_skull', g: 'skull', noBest: true },
  { id: 'revives', label: 'Revives', icon: 'icons/life_heart', g: 'heart' },
  { id: 'flags', label: 'Flags', icon: 'icons/node_flag', g: 'star' },
  { id: 'casts', label: 'Skill / Ult', icon: null, g: 'sun' },
  { id: 'crit', label: 'Top Crit', icon: 'icons/crit', g: 'star' },
];
const CAT_GLYPH = { 'Player Action': 'sword', Reaction: 'flame', Faith: 'sun' };
const AWARDS = [
  { id: 'kills', title: 'Most Kills', icon: 'icons/skull', g: 'skull' },
  { id: 'elite', title: 'Giant Slayer', icon: 'icons/node_boss', g: 'skull' },
  { id: 'heal', title: 'Top Healer', icon: 'icons/heart', g: 'heart' },
  { id: 'revives', title: 'Lifesaver', icon: 'icons/life_heart', g: 'heart' },
  { id: 'light', title: 'Flag Bearer', icon: 'icons/node_flag', g: 'star' },
  { id: 'crit', title: 'Biggest Crit', icon: 'icons/crit', g: 'star' },
  { id: 'taken', title: 'Front Line', icon: 'icons/quest_shield', g: 'shield' },
];

/** 1234 -> '1,234', 12345 -> '12.3k', 123456 -> '123k', 1.2M. */
export function fmtNum(v) {
  v = Math.round(v || 0);
  if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + 'M';
  if (v >= 1e5) return Math.round(v / 1e3) + 'k';
  if (v >= 1e4) return (v / 1e3).toFixed(1) + 'k';
  return v >= 1000 ? Math.floor(v / 1000) + ',' + String(v % 1000).padStart(3, '0') : String(v);
}
function fmtDps(v) { return v > 0 && v < 10 ? v.toFixed(1) : fmtNum(v); }
function colVal(rec, id, T) {
  if (id === 'dps') return T > 0.5 ? rec.dmg / T : 0;
  if (id === 'casts') return rec.skills + rec.ults;
  return rec[id] || 0;
}
function rowColor(r) { return r.kind === 'summon' ? SUMMON_COL : r.kind === 'spirit' ? SPIRIT_COL : partyColor(r.colorIdx); }
function rowTag(r) { return r.kind === 'summon' ? 'SUMMON' : r.kind === 'spirit' ? 'SPIRIT' : r.isBot ? 'HERO' : 'H' + (r.colorIdx + 1); }

/** Slanted coloured tag (like core/ui.playerTag) anchored at its left edge. Returns its width. */
function tagPill(ctx, label, col, x, y, size) {
  const w = measure(ctx, label, size, 'display') + size * 0.9, h = size * 1.15, sk = size * 0.25, ly = y - h / 2;
  ctx.beginPath();
  ctx.moveTo(x + sk, ly); ctx.lineTo(x + w + sk * 0.2, ly); ctx.lineTo(x + w - sk, ly + h); ctx.lineTo(x - sk * 0.2, ly + h); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size * 0.2); ctx.strokeStyle = '#140a12'; ctx.stroke();
  ctx.fillStyle = col; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x + sk, ly + 1, w - sk * 1.5, h * 0.25);
  text(ctx, label, x + w / 2, y + 1, { size, color: '#fff', stroke: '#140a12', sw: Math.max(3, size * 0.22) });
  return w;
}

/** Damage-share pill bar: filled to `share`, split physical (orange) / magic (violet). */
function shareBar(ctx, x, y, w, h, share, physFrac) {
  ctx.fillStyle = 'rgba(70,42,18,0.16)'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  const fw = w * clamp(share, 0, 1);
  if (fw > 0.5) {
    ctx.save(); roundRect(ctx, x, y, w, h, h / 2); ctx.clip();
    const pw = fw * clamp(physFrac, 0, 1);
    ctx.fillStyle = PHYS; ctx.fillRect(x, y, pw, h);
    ctx.fillStyle = MAGIC; ctx.fillRect(x + pw, y, fw - pw, h);
    ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(x, y + 1, fw, h * 0.3);
    ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(x, y + h * 0.72, fw, h * 0.28);
    ctx.restore();
  }
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(58,36,18,0.6)'; roundRect(ctx, x, y, w, h, h / 2); ctx.stroke();
}

/** Mini card (art or category glyph) for the journal list. */
function miniCard(ctx, id, def, x, y, w, h, curse, lvl) {
  ctx.save();
  ctx.fillStyle = '#120a10'; roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 7); ctx.fill();
  roundRect(ctx, x, y, w, h, 5); ctx.save(); ctx.clip();
  const art = def && def.art ? def.art : 'cards/' + id;
  if (assets.has(art)) drawCover(ctx, art, x, y, w, h);
  else {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, curse ? '#7a1a1a' : '#5a4a2a'); g.addColorStop(1, curse ? '#2a0a0e' : '#1a140e');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    glyph(ctx, curse ? 'skull' : (CAT_GLYPH[def && def.category] || 'star'), x + w / 2, y + h * 0.45, w * 0.6, curse ? '#ff8a7a' : '#ffd36b');
  }
  ctx.restore();
  ctx.lineWidth = 2.5; ctx.strokeStyle = curse ? '#ff4a3a' : (CATEGORY_COLORS[def && def.category] || '#e6c06a'); roundRect(ctx, x, y, w, h, 5); ctx.stroke();
  if (lvl > 1) text(ctx, roman(lvl), x + w - 9, y + h - 10, { size: 16, color: '#fff3c4', sw: 4 });
  ctx.restore();
}

/** A row's hero, with the owner's name on a job hero (live actor first, else its run slot). */
const rowHero = (r) => (r.actor && r.actor.hero) || slotHero(r.slot) || HEROES[r.heroId] || HEROES.bram;

export default class ScoreboardScene {
  constructor(game) {
    this.game = game; this.t = 0; this.tab = 0; this.scope = 0; this.tabT = 0;
    this.ptr = new Pointer(); this.rects = { tabs: [], scopes: [] }; this.padPrev = [{}, {}, {}, {}];
    this.rows = []; this.best = {}; this.total = null; this.T = 0;
  }
  enter(params = {}) {
    const g = this.game;
    this.world = (g.scene && g.scene.world) || null;
    this.run = g.run || (this.world && this.world.run) || null;
    this.hold = params.hold || null; this.armed = false;
    this.from = params.from || (this.world ? 'room' : 'results');
    this.tab = 0;
    this.scope = !this.world || params.scope === 'run' ? 1 : 0;
    // pads held at open (the View tap / LB / RB) must be released before they act here
    for (let i = 0; i < 4; i++) this.padPrev[i] = { lb: true, rb: true, back: true, a: true, b: true, y: true };
    this.rebuild();
    const a = g.audio;
    if (a) { a.sfx('ui_card', { vol: 0.6 }); if (a.muffle) a.muffle(true); }
  }
  exit() { const a = this.game.audio; if (a && a.muffle) a.muffle(false); }
  close() {
    const g = this.game;
    if (g.audio) g.audio.sfx('ui_back', { vol: 0.6 });
    scoreboardClosed();
    if (g.overlays[g.overlays.length - 1] === this) g.popOverlay();
  }
  setTab(i) { i = (i + TABS.length) % TABS.length; if (i === this.tab) return; this.tab = i; this.tabT = this.t; this.game.audio.sfx('ui_card', { vol: 0.5 }); }
  setScope(i) {
    i = clamp(i, 0, 1);
    if (!this.world) i = 1;
    if (i === this.scope) return;
    this.scope = i; this.tabT = this.t; this.rebuild(); this.game.audio.sfx('ui_move');
  }
  /** Rows + per-column bests / totals for the current scope (the room is paused while this is open). */
  rebuild() {
    const scope = SCOPES[this.scope].id, w = this.world;
    this.rows = scoreRows(this.run, w, scope);
    this.T = scope === 'room' ? roomTime(w) : runTime(this.run, w);
    const tot = { dmg: 0, phys: 0, magic: 0, elite: 0, kills: 0, taken: 0, heal: 0, selfHeal: 0, downs: 0, revives: 0, flags: 0, light: 0, skills: 0, ults: 0, crit: 0 };
    const best = {};
    for (const c of COLS) best[c.id] = 0;
    for (const r of this.rows) {
      const s = r.rec;
      for (const k in tot) tot[k] = k === 'crit' ? Math.max(tot[k], s[k] || 0) : tot[k] + (s[k] || 0);
      for (const c of COLS) best[c.id] = Math.max(best[c.id], colVal(s, c.id, this.T));
    }
    this.total = tot; this.best = best;
    // MVP = top damage dealer; ranks by damage
    const order = this.rows.slice().sort((a, b) => b.rec.dmg - a.rec.dmg);
    order.forEach((r, i) => { r.rank = i + 1; });
    this.mvp = order.length && order[0].rec.dmg > 0 ? order[0] : null;
    this.hasFlags = scope === 'run' ? true : !!(w && w.altars && w.altars.length) || tot.flags > 0 || tot.light > 0;
  }

  // ------------------------------------------------------------------ input
  update(dt) {
    this.t += dt;
    const m = input.menuAny(), p = this.ptr.update();
    // hold-to-peek: TAB released after HOLD closes; a quick tap pins the board open
    if (this.hold && !input.isDown(this.hold)) { if (this.t > HOLD) { this.close(); return; } this.hold = null; }
    const pad = this.padEdges();
    if (this.t > 0.04 && (input.pressedKey('Tab') || m.back || m.start || pad.back)) { this.close(); return; }
    if (input.pressedKey('KeyQ') || pad.lb) this.setScope(this.scope - 1);
    if (input.pressedKey('KeyE') || pad.rb) this.setScope(this.scope + 1);
    if (input.pressedKey('Digit1')) this.setTab(0);
    if (input.pressedKey('Digit2')) this.setTab(1);
    if (TABS.length > 1 && (m.confirm || pad.y)) this.setTab(this.tab + 1);
    // menu directions only once every movement key / stick held while the board opened was let go (key repeat of a
    // still-held WASD / stick would otherwise flip tabs)
    if (!this.armed) this.armed = !this.dirHeld();
    else {
      if (this.tab === 0 && (m.left || m.right)) this.setScope(m.left ? 0 : 1);
      if (m.up || m.down) this.setTab(m.up ? 0 : 1);
    }
    if (p.click) {
      this.rects.tabs.forEach((r, i) => { if (r && p.in(r)) this.setTab(i); });
      if (this.tab === 0) this.rects.scopes.forEach((r, i) => { if (r && p.in(r)) this.setScope(i); });
    }
  }
  /** Is any device holding a menu direction (movement keys, D-pad, stick)? */
  dirHeld() {
    for (const id of input.connected()) {
      const h = input.devs[id] && input.devs[id].prevHeld;
      if (h && (h.up || h.down || h.left || h.right)) return true;
    }
    return false;
  }
  /** Gamepad LB / RB / Back / Y edges (raw buttons: Back is not a menu key on pads here, it is the emote modifier). */
  padEdges() {
    const out = { lb: false, rb: false, back: false, y: false };
    for (let i = 0; i < 4; i++) {
      const gp = input.pads && input.pads[i];
      if (!gp) { this.padPrev[i] = {}; continue; }
      const b = (k) => { const bt = gp.buttons && gp.buttons[k]; return !!(bt && (bt.pressed || bt.value > 0.5)); };
      const prev = this.padPrev[i], cur = { lb: b(4), rb: b(5), back: b(8), y: b(3) };
      for (const k in cur) if (cur[k] && !prev[k]) out[k] = true;
      this.padPrev[i] = cur;
    }
    return out;
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t, a = Math.min(1, t * 7);
    ctx.fillStyle = `rgba(5,3,10,${0.68 * a})`; ctx.fillRect(0, 0, W, H);
    vignette(ctx, 0.6 * a);
    const k = easeOutBack(clamp(t / 0.32, 0, 1));
    ctx.save(); ctx.translate(0, (1 - k) * -70); ctx.globalAlpha = a;
    // board
    ctx.fillStyle = '#3a2412';
    for (const px of [BOARD.x + 70, BOARD.x + BOARD.w - 96]) ctx.fillRect(px, BOARD.y + 40, 26, BOARD.h + 40);
    panel(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 'wood', { seed: 141 });
    ctx.fillStyle = 'rgba(20,10,4,0.35)';
    for (let i = 1; i < 7; i++) ctx.fillRect(BOARD.x + 20, BOARD.y + i * (BOARD.h / 7), BOARD.w - 40, 3);
    panel(ctx, W / 2 - 320, BOARD.y - 56, 640, 108, 'wood', { seed: 142 });
    chunky(ctx, this.tab === 0 ? 'SCOREBOARD' : 'JOURNAL', W / 2, BOARD.y - 2, 64, { gradient: ['#fff8d8', '#ffd76a'] });
    this.renderTabs(ctx);
    // sheet + pins
    panel(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 'parchment', { seed: 143 });
    for (const [px, py] of [[SHEET.x + 26, SHEET.y + 22], [SHEET.x + SHEET.w - 26, SHEET.y + 22], [SHEET.x + 26, SHEET.y + SHEET.h - 22], [SHEET.x + SHEET.w - 26, SHEET.y + SHEET.h - 22]]) {
      ctx.beginPath(); ctx.arc(px, py + 3, 11, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
      ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.fillStyle = '#c2361c'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#4a0e06'; ctx.stroke();
      ctx.beginPath(); ctx.arc(px - 3, py - 3, 3, 0, Math.PI * 2); ctx.fillStyle = '#ff9a8a'; ctx.fill();
    }
    const fade = clamp((t - this.tabT) / 0.18, 0, 1);
    ctx.save(); ctx.globalAlpha *= fade;
    if (this.tab === 0) this.renderScores(ctx); else this.renderJournal(ctx);
    ctx.restore();
    ctx.restore();
    this.renderHints(ctx);
  }

  renderTabs(ctx) {
    this.rects.tabs = [];
    if (TABS.length < 2) return;   // one page: no tab row
    const pad = input.lastKind === 'pad';
    TABS.forEach((tb, i) => {
      const w = 380, x = W / 2 + (i ? 16 : -16 - w), y = BOARD.y + 64, sel = i === this.tab;
      this.rects.tabs.push({ x, y, w, h: 66 });
      ctx.save(); ctx.translate(x + w / 2, y + 33); ctx.rotate(i ? 0.012 : -0.012);
      if (sel) glow(ctx, 0, 0, 240, '#ffd23f', 0.22);
      panel(ctx, -w / 2, -33, w, 66, sel ? 'parchment' : 'dark', { seed: 144 + i });
      const ix = -measure(ctx, tb.label, sel ? 34 : 30, 'display') / 2 - 30;
      if (i === 0) icon(ctx, 'icons/sword', ix, 1, 40, 'sword', sel ? '#5a2a0c' : '#e6d4ab', { alpha: sel ? 1 : 0.7 });
      else drawIcon(ctx, 'journal', ix, 1, 42, sel ? 1 : 0.7);
      if (sel) ink(ctx, tb.label, 14, 2, 34, { font: 'display', weight: 400, color: '#5a2a0c' });
      else cream(ctx, tb.label, 14, 2, 30, { alpha: 0.75 });
      if (!pad) keyToken(ctx, String(i + 1), w / 2 - 50, 0, 20);
      ctx.restore();
    });
  }

  renderHints(ctx) {
    const pad = input.lastKind === 'pad';
    const peek = this.hold && input.isDown(this.hold) && this.t > HOLD;
    const hints = [];
    // dark footer band: the room HUD / results footer under the overlay must not show through the hints
    const g = ctx.createLinearGradient(0, H - 84, 0, H);
    g.addColorStop(0, 'rgba(5,3,10,0)'); g.addColorStop(0.35, 'rgba(5,3,10,0.9)'); g.addColorStop(1, 'rgba(5,3,10,0.96)');
    ctx.fillStyle = g; ctx.fillRect(0, H - 84, W, 84);
    if (this.tab === 0 && this.world) hints.push([pad ? ['LB', '/', 'RB'] : ['Q', '/', 'E'], 'Room / Run']);
    if (TABS.length > 1) hints.push([pad ? ['pad:Y'] : ['1', '/', '2'], this.tab === 0 ? 'Journal' : 'Scores']);
    hints.push([pad ? ['pad:B'] : ['Tab'], peek ? 'Release to close' : 'Close']);
    hintRow(ctx, hints, { y: H - 34, size: 24 });
    if (this.world) text(ctx, 'The battle is paused', 60, H - 34, { size: 22, font: 'body', weight: 700, italic: true, color: '#cfc2a8', sw: 4, stroke: '#120a08', align: 'left' });
  }

  // ------------------------------------------------------------------ SCORES
  renderScores(ctx) {
    const sx = SHEET.x, sw = SHEET.w, t = this.t, run = this.run, w = this.world;
    const scopeId = SCOPES[this.scope].id;
    // ---- top bar: info (left), scope pills (centre), party total (right)
    const ty = SHEET.y + 48;
    let info;
    if (scopeId === 'room') info = `${tr((w && w.node && w.node.title) || 'This room')}  ·  ${fmtClock(this.T)}`;
    else {
      const d = run && (DIFFICULTY[run.difficulty] || DIFFICULTY.normal);
      const rooms = run && run.roomLog ? run.roomLog.length + (w && !(w.roomScene && w.roomScene.logged) ? 1 : 0) : 0;
      info = run ? `${d.name}  ·  Act ${(run.act || 0) + 1}  ·  ${rooms} room${rooms === 1 ? '' : 's'}  ·  ${fmtClock(this.T)}` : fmtClock(this.T);
    }
    ink(ctx, info, sx + 50, ty + 1, 24, { align: 'left', maxWidth: 560, color: '#5a3a1c' });
    this.rects.scopes = [];
    SCOPES.forEach((s, i) => {
      const pw = 206, x = W / 2 + (i ? 10 : -10 - pw), sel = i === this.scope, off = i === 0 && !w;
      this.rects.scopes.push({ x, y: ty - 25, w: pw, h: 50 });
      ctx.fillStyle = sel ? '#2e9447' : 'rgba(90,58,28,0.15)'; roundRect(ctx, x, ty - 24, pw, 48, 24); ctx.fill();
      if (sel) { ctx.lineWidth = 3; ctx.strokeStyle = '#2a1408'; ctx.stroke(); }
      text(ctx, s.label, x + pw / 2, ty + 1, { size: 26, color: sel ? '#fffbe6' : off ? 'rgba(122,90,58,0.45)' : '#7a5a3a', sw: sel ? 4 : 0, stroke: '#2a1408' });
    });
    const pad = input.lastKind === 'pad';
    if (w) keyToken(ctx, pad ? 'LB' : 'Q', W / 2 - 216 - (pad ? 52 : 44), ty, 22);
    if (w) keyToken(ctx, pad ? 'RB' : 'E', W / 2 + 216 + 14, ty, 22);
    if (w) chevron(ctx, W / 2 - 216 - 84 - Math.sin(t * 6) * 3, ty, 14, 'left');
    if (w) chevron(ctx, W / 2 + 216 + 84 + Math.sin(t * 6) * 3, ty, 14, 'right');
    text(ctx, fmtNum(this.total.dmg), sx + sw - 50, ty + 1, { size: 32, color: '#3a2412', sw: 0, align: 'right' });
    const tw = measure(ctx, fmtNum(this.total.dmg), 32, 'display');
    text(ctx, 'Party DMG', sx + sw - 62 - tw, ty + 2, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
    // ---- header
    const hy = SHEET.y + 112;
    text(ctx, 'Hero', sx + X.name, hy + 4, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    icon(ctx, 'icons/sword', sx + X.dmg + 14, hy - 4, 30, 'sword', INK_SOFT);
    text(ctx, 'Damage', sx + X.dmg + 36, hy - 4, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    // phys / magic legend
    let lx = sx + X.dmg + X.dmgW;
    for (const [lbl, c] of [['Magic', MAGIC], ['Phys', PHYS]]) {
      text(ctx, lbl, lx, hy + 19, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
      lx -= measure(ctx, lbl, 16, 'body', 800) + 20;
      ctx.fillStyle = c; roundRect(ctx, lx, hy + 12, 14, 14, 3); ctx.fill();
      lx -= 14;
    }
    COLS.forEach((c, i) => {
      const cx = sx + COL0 + i * COLW;
      if (c.id === 'casts') {
        ctx.beginPath(); ctx.arc(cx, hy - 10, 14, 0, Math.PI * 2); ctx.fillStyle = '#2a4a7a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
        glyph(ctx, 'star', cx, hy - 10, 18, '#ffe6a0');
      } else icon(ctx, c.icon, cx, hy - 10, 30, c.g, INK_SOFT);
      text(ctx, c.label, cx, hy + 19, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, maxWidth: COLW - 6 });
    });
    ctx.fillStyle = 'rgba(90,58,28,0.4)'; ctx.fillRect(sx + 34, hy + 34, sw - 68, 3);
    // ---- rows
    const rows = this.rows, n = rows.length, top = hy + 42, avail = SHEET.y + SHEET.h - 20 - top;
    if (!n) { ink(ctx, 'No heroes in this battle yet.', W / 2, top + 120, 30, { color: INK_SOFT }); return; }
    const compact = n > 4;
    let totH = n > 1 ? 48 : 0;
    let rh = compact ? Math.min(90, Math.floor((avail - totH) / n)) : Math.min(128, Math.floor((avail - totH) / n));
    if (compact && rh < 50 && totH) { totH = 0; rh = Math.min(90, Math.floor(avail / n)); }
    rh = Math.max(40, rh);
    const fit = Math.min(n, Math.floor((avail - totH) / rh));
    const grow = easeOutCubic(clamp((t - this.tabT - 0.12) / 0.55, 0, 1));
    for (let j = 0; j < fit; j++) {
      const r = rows[j], y = top + j * rh + rh / 2;
      const rk = easeOutBack(clamp((t - this.tabT - j * 0.035) / 0.28, 0, 1));
      ctx.save(); ctx.translate((1 - rk) * 40, 0); ctx.globalAlpha *= Math.min(1, rk * 1.5);
      if (j === fit - 1 && fit < n) this.renderMore(ctx, n - fit + 1, y, rh);
      else this.renderRow(ctx, r, j, y, rh, compact, grow);
      ctx.restore();
    }
    if (totH) this.renderTotal(ctx, top + fit * rh + totH / 2 + 2, totH, compact);
    // few rows: the free space shows a party damage-share chart + highlight awards
    const used = top + fit * rh + totH + 6, free = SHEET.y + SHEET.h - 22 - used;
    if (free >= 170) this.renderHighlights(ctx, used + Math.min(40, (free - 170) / 2), grow);
  }

  rowBg(ctx, y, rh, i, col, mvp) {
    const sx = SHEET.x, sw = SHEET.w, x = sx + 30, w = sw - 60, h = rh - 6, ry = y - h / 2;
    if (mvp) {
      ctx.fillStyle = 'rgba(255,200,60,0.26)'; roundRect(ctx, x, ry, w, h, 10); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(194,120,20,0.85)'; ctx.stroke();
    } else { ctx.fillStyle = i % 2 ? 'rgba(90,58,28,0.05)' : 'rgba(90,58,28,0.11)'; roundRect(ctx, x, ry, w, h, 10); ctx.fill(); }
    ctx.save(); roundRect(ctx, x, ry, w, h, 10); ctx.clip();
    ctx.fillStyle = col; ctx.fillRect(x, ry, 7, h);
    ctx.restore();
  }

  renderRow(ctx, r, i, y, rh, compact, grow) {
    const sx = SHEET.x, s = r.rec, col = rowColor(r), mvp = r === this.mvp, T = this.T;
    const hero = rowHero(r), cls = heroClass(r.heroId);
    this.rowBg(ctx, y, rh, i, col, mvp);
    const dim = r.out ? 0.5 : 1;
    const a0 = ctx.globalAlpha;
    // rank / MVP
    const rx = sx + X.rank;
    if (mvp) {
      const bob = Math.sin(this.t * 3) * 2, cs = compact ? Math.min(17, rh * 0.24) : 22;
      glow(ctx, rx, y - 6, compact ? 44 : 60, '#ffd23f', 0.35);
      crown(ctx, rx, y - (compact ? 8 : 12) + bob, cs);
      text(ctx, 'MVP', rx, y + (compact ? rh * 0.26 : 20), { size: compact ? Math.min(16, rh * 0.26) : 20, color: '#ffd23f', stroke: '#5a2a0c', sw: 4 });
    } else text(ctx, '#' + r.rank, rx, y + 1, { size: compact ? 20 : 26, color: '#a08060', sw: 0 });
    ctx.globalAlpha = a0 * dim;
    // portrait
    const R = compact ? Math.min(27, rh * 0.38) : Math.min(42, rh * 0.36);
    heroHead(ctx, r.heroId, sx + X.head, y, R, { ring: col, alpha: r.out ? 0.6 : 1 });
    // name block
    const nx = sx + X.name, nEnd = sx + X.nameEnd;
    if (compact) {
      const ts = Math.min(16, rh * 0.3), ns = Math.min(24, rh * 0.42);
      const tw = tagPill(ctx, rowTag(r), col, nx, y, ts);
      const lvTxt = 'Lv ' + r.level, lvw = measure(ctx, lvTxt, 17, 'display');
      const ix = nEnd - lvw - 16;
      ink(ctx, hero.name, nx + tw + 10, y + 1, ns, { font: 'display', weight: 400, align: 'left', maxWidth: Math.max(30, ix - 18 - (nx + tw + 10)) });
      if (cls) classIcon(ctx, cls.id, ix, y, Math.min(24, rh * 0.42));
      text(ctx, lvTxt, ix + 14, y + 1, { size: 17, color: '#6b4a2c', sw: 0, align: 'left' });
    } else {
      const tw = tagPill(ctx, rowTag(r), col, nx, y - 20, 19);
      ink(ctx, hero.name, nx + tw + 10, y - 19, 30, { font: 'display', weight: 400, align: 'left', maxWidth: nEnd - (nx + tw + 10) });
      if (cls) classIcon(ctx, cls.id, nx + 13, y + 20, 28);
      text(ctx, `Lv ${r.level}  ·  ${cls ? cls.name : ''}`, nx + 32, y + 21, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: nEnd - nx - 32 });
    }
    // state stamp
    if (r.out || r.downed) {
      const lbl = r.out ? 'OUT' : r.kind === 'hero' ? 'DOWN' : 'FADED';
      ctx.globalAlpha = a0;
      text(ctx, lbl, sx + X.head, y + R * 0.75, { size: compact ? 14 : 18, color: '#ff6a5a', stroke: '#2a0808', sw: 4 });
      ctx.globalAlpha = a0 * dim;
    }
    // damage cell: number, share %, bar (phys / magic)
    const share = this.total.dmg > 0 ? s.dmg / this.total.dmg : 0, physF = s.dmg > 0 ? s.phys / s.dmg : 1;
    const dx = sx + X.dmg, dw = X.dmgW, pctTxt = Math.round(share * 100) + '%';
    if (compact) {
      const ns = Math.min(24, rh * 0.42), bh = Math.max(10, Math.min(16, rh * 0.22));
      text(ctx, fmtNum(s.dmg), dx, y + 1, { size: ns, color: s.dmg ? INK : MUTED, sw: 0, align: 'left' });
      shareBar(ctx, dx + 88, y - bh / 2, dw - 88 - 58, bh, share * grow, physF);
      text(ctx, pctTxt, dx + dw, y + 1, { size: Math.min(20, rh * 0.36), color: '#7a5a3a', sw: 0, align: 'right' });
    } else {
      text(ctx, fmtNum(s.dmg), dx, y - 20, { size: 34, color: s.dmg ? INK : MUTED, sw: 0, align: 'left' });
      text(ctx, pctTxt, dx + dw, y - 18, { size: 24, color: '#7a5a3a', sw: 0, align: 'right' });
      shareBar(ctx, dx, y + 4, dw, 20, share * grow, physF);
      if (s.dmg > 0 && rh >= 110) {
        text(ctx, `Phys ${fmtNum(s.phys)}  ·  Magic ${fmtNum(s.magic)}`, dx + 4, y + 42, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: dw - 8 });
      }
    }
    // stat columns
    COLS.forEach((c, k) => {
      const cx = sx + COL0 + k * COLW;
      const v = colVal(s, c.id, T);
      const vy = compact ? y + 1 : y - 6, size = compact ? Math.min(24, rh * 0.42) : 30;
      if (c.id === 'flags' && !this.hasFlags) { text(ctx, '–', cx, vy, { size, color: MUTED, sw: 0 }); return; }
      if (c.id === 'casts') {
        if (compact) text(ctx, `${s.skills} / ${s.ults}`, cx, vy, { size: Math.min(22, size), color: v ? INK : MUTED, sw: 0, maxWidth: COLW - 8 });
        else {
          icon(ctx, ((HEROES[r.heroId] || {}).icons || {}).skill || `icons/${r.heroId}_skill`, cx - 18, y - 16, 26, 'star', '#3f6fa8');
          text(ctx, String(s.skills), cx - 2, y - 15, { size: 24, color: s.skills ? INK : MUTED, sw: 0, align: 'left' });
          icon(ctx, ((HEROES[r.heroId] || {}).icons || {}).ult || `icons/${r.heroId}_ult`, cx - 18, y + 18, 26, 'sun', '#c8902a');
          text(ctx, String(s.ults), cx - 2, y + 19, { size: 24, color: s.ults ? INK : MUTED, sw: 0, align: 'left' });
        }
        return;
      }
      const isBest = !c.noBest && v > 0 && this.rows.length > 1 && Math.abs(v - this.best[c.id]) < 1e-6;
      const str = c.id === 'dps' ? fmtDps(v) : fmtNum(v);
      text(ctx, str, cx, vy, { size, color: isBest ? BEST : v ? INK : MUTED, sw: 0, maxWidth: COLW - 6 });
      if (isBest && !compact) glyph(ctx, 'star', cx + 34, vy - 22, 16, '#e0a020');
      if (!compact) {
        let sub = null;
        if (c.id === 'heal' && s.selfHeal >= 1) sub = `+${fmtNum(s.selfHeal)} self`;
        else if (c.id === 'flags' && s.light >= 1) sub = `${fmtNum(s.light)} light`;
        else if (c.id === 'elite' && s.elite > 0 && s.dmg > 0) sub = `${Math.round((s.elite / s.dmg) * 100)}% of dmg`;
        if (sub) text(ctx, sub, cx, y + 24, { size: 15, font: 'body', weight: 800, color: INK_SOFT, sw: 0, maxWidth: COLW - 4 });
      }
    });
    ctx.globalAlpha = a0;
  }

  renderMore(ctx, k, y, rh) {
    this.rowBg(ctx, y, rh, 1, '#a08060', false);
    ink(ctx, `+${k} more allies`, SHEET.x + X.name, y + 1, Math.min(24, rh * 0.45), { align: 'left', color: INK_SOFT });
  }

  renderTotal(ctx, y, h, compact) {
    const sx = SHEET.x, s = this.total, T = this.T;
    ctx.fillStyle = 'rgba(58,36,18,0.82)'; roundRect(ctx, sx + 30, y - h / 2 + 2, SHEET.w - 60, h - 4, 10); ctx.fill();
    icon(ctx, 'icons/party', sx + X.head, y, 34, 'star', '#f2e6c8');
    cream(ctx, 'PARTY TOTAL', sx + X.name, y + 1, 24, { align: 'left' });
    text(ctx, fmtNum(s.dmg), sx + X.dmg, y + 1, { size: 26, color: '#fff3c4', sw: 0, align: 'left' });
    const physF = s.dmg > 0 ? s.phys / s.dmg : 1;
    if (s.dmg > 0) text(ctx, `${Math.round(physF * 100)}% phys  ·  ${100 - Math.round(physF * 100)}% magic`, sx + X.dmg + X.dmgW, y + 1, { size: 16, font: 'body', weight: 800, color: '#e6d4ab', sw: 0, align: 'right' });
    COLS.forEach((c, k) => {
      const cx = sx + COL0 + k * COLW;
      let str;
      if (c.id === 'flags' && !this.hasFlags) str = '–';
      else if (c.id === 'casts') str = `${s.skills} / ${s.ults}`;
      else if (c.id === 'dps') str = fmtDps(colVal(s, 'dps', T));
      else str = fmtNum(s[c.id]);
      text(ctx, str, cx, y + 1, { size: 24, color: '#fff3c4', sw: 0, maxWidth: COLW - 6 });
    });
  }

  /** Damage-share stacked bar (one segment per hero) + up to 4 award cards (leader of kills, healing, flags...). */
  renderHighlights(ctx, y0, grow) {
    const sx = SHEET.x, rows = this.rows, tot = this.total.dmg;
    ctx.fillStyle = 'rgba(90,58,28,0.3)'; ctx.fillRect(sx + 40, y0 - 4, SHEET.w - 80, 2);
    // damage share
    const bx = sx + 44, bw = 640, by = y0 + 50, bh = 34;
    text(ctx, 'DAMAGE SHARE', bx, y0 + 18, { size: 24, color: '#5a3a1c', sw: 0, align: 'left' });
    ctx.fillStyle = 'rgba(70,42,18,0.16)'; roundRect(ctx, bx, by, bw, bh, 10); ctx.fill();
    if (tot > 0) {
      ctx.save(); roundRect(ctx, bx, by, bw, bh, 10); ctx.clip();
      let x = bx;
      for (const r of rows) {
        const w = bw * (r.rec.dmg / tot) * grow;
        if (w <= 0) continue;
        ctx.fillStyle = rowColor(r); ctx.fillRect(x, by, w, bh);
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(x, by + 2, w, bh * 0.28);
        ctx.fillStyle = 'rgba(20,10,4,0.5)'; ctx.fillRect(x + w - 1.5, by, 3, bh);
        if (w > 70) text(ctx, Math.round((r.rec.dmg / tot) * 100) + '%', x + w / 2, by + bh / 2 + 1, { size: 22, color: '#fff', stroke: '#1a0d06', sw: 4 });
        x += w;
      }
      ctx.restore();
    }
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(58,36,18,0.7)'; roundRect(ctx, bx, by, bw, bh, 10); ctx.stroke();
    let lx = bx;
    for (const r of rows) {
      if (lx > bx + bw - 120) break;
      const hero = rowHero(r);
      heroHead(ctx, r.heroId, lx + 16, by + bh + 34, 15, { ring: rowColor(r) });
      const lbl = `${hero.name} ${tot > 0 ? Math.round((r.rec.dmg / tot) * 100) : 0}%`;
      text(ctx, lbl, lx + 38, by + bh + 35, { size: 20, color: INK, sw: 0, align: 'left' });
      lx += 38 + measure(ctx, lbl, 20, 'display') + 26;
    }
    // awards
    const ax = sx + 744;
    text(ctx, 'HIGHLIGHTS', ax, y0 + 18, { size: 24, color: '#5a3a1c', sw: 0, align: 'left' });
    let k = 0;
    for (const A of AWARDS) {
      if (k >= 4) break;
      let lead = null;
      for (const r of rows) if ((r.rec[A.id] || 0) > 0 && (!lead || r.rec[A.id] > lead.rec[A.id])) lead = r;
      if (!lead) continue;
      const cw = 228, x = ax + k * (cw + 14), y = y0 + 38, h = 116;
      ctx.fillStyle = 'rgba(90,58,28,0.1)'; roundRect(ctx, x, y, cw, h, 12); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(90,58,28,0.35)'; ctx.stroke();
      icon(ctx, A.icon, x + 32, y + 32, 44, A.g, INK_SOFT);
      text(ctx, A.title, x + 62, y + 32, { size: 20, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, align: 'left', maxWidth: cw - 70 });
      heroHead(ctx, lead.heroId, x + 32, y + 84, 17, { ring: rowColor(lead) });
      const hero = rowHero(lead), v = fmtNum(lead.rec[A.id]);
      const vw = measure(ctx, v, 26, 'display');
      text(ctx, v, x + cw - 14, y + 85, { size: 26, color: BEST, sw: 0, align: 'right' });
      ink(ctx, hero.name, x + 58, y + 85, 20, { font: 'display', weight: 400, align: 'left', maxWidth: cw - 58 - vw - 24 });
      k++;
    }
    if (!k) text(ctx, 'Fight on to earn highlights!', ax + 476, y0 + 96, { size: 22, font: 'body', weight: 700, italic: true, color: '#9a8466', sw: 0 });
  }

  // ------------------------------------------------------------------ JOURNAL (blessings & curses)
  renderJournal(ctx) {
    const sx = SHEET.x, sw = SHEET.w, run = this.run, ty = SHEET.y + 48;
    if (!run) { ink(ctx, 'No adventure in progress.', W / 2, SHEET.y + 300, 32, { color: INK_SOFT }); return; }
    const d = DIFFICULTY[run.difficulty] || DIFFICULTY.normal;
    ink(ctx, `${d.name}  ·  Act ${(run.act || 0) + 1}  ·  Depth ${run.depth || 0}`, sx + 50, ty + 1, 24, { align: 'left', color: '#5a3a1c' });
    const rr = `Rerolls ${run.rerolls || 0}`, mt = `${run.feathers || 0} Silver Tokens`;
    text(ctx, rr, sx + sw - 50, ty + 1, { size: 22, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
    const mx = sx + sw - 50 - measure(ctx, rr, 22, 'body', 800) - 36;
    text(ctx, mt, mx, ty + 1, { size: 24, color: '#5a3a1c', sw: 0, align: 'right' });
    icon(ctx, 'icons/feather', mx - measure(ctx, mt, 24, 'display') - 22, ty, 34, 'feather', '#c89a2a');
    const bl = Object.entries(run.blessings || {}).filter(([id, l]) => l > 0 && BLESSINGS[id]);
    const cu = Object.entries(run.curses || {}).filter(([id, l]) => l > 0 && CURSES[id]);
    const top = SHEET.y + 96, bottom = SHEET.y + SHEET.h - 30;
    const bx = sx + 40, bw = 1090, cx = sx + 1160, cw = sw - 1160 - 40;
    this.section(ctx, 'BLESSINGS', bl.reduce((a, [, l]) => a + l, 0), bx, top, bw, '#8a5a10', 'star', '#e0a020');
    this.section(ctx, 'CURSES', cu.reduce((a, [, l]) => a + l, 0), cx, top, cw, '#9a2a1a', 'skull', '#c8402a');
    ctx.fillStyle = 'rgba(90,58,28,0.3)'; ctx.fillRect(sx + 1144, top - 14, 3, bottom - top + 14);
    this.entries(ctx, bl, false, bx, top + 50, bw, bottom - top - 50, 2, 'No blessings yet. Clear rooms to earn them!');
    this.entries(ctx, cu, true, cx, top + 50, cw, bottom - top - 50, 1, 'No curses. Lucky!');
  }
  section(ctx, label, n, x, y, w, color, g, gc) {
    glyph(ctx, g, x + 16, y + 6, 28, gc);
    text(ctx, label, x + 40, y + 6, { size: 30, color, sw: 0, align: 'left' });
    text(ctx, String(n), x + w - 10, y + 6, { size: 30, color, sw: 0, align: 'right' });
    ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(x, y + 30, w, 2);
  }
  /** Card list in `cols` columns; entries shrink (then lose their description) to fit, never overflow the sheet. */
  entries(ctx, list, curse, x, y, w, h, cols, empty) {
    if (!list.length) { text(ctx, empty, x + w / 2, y + 60, { size: 24, font: 'body', weight: 700, italic: true, color: '#9a8466', sw: 0 }); return; }
    let rowsN = Math.ceil(list.length / cols);
    let eh = Math.min(112, Math.floor(h / rowsN));
    if (eh < 50) { cols += 1; rowsN = Math.ceil(list.length / cols); eh = Math.min(112, Math.floor(h / rowsN)); }
    const ew = Math.floor((w - (cols - 1) * 14) / cols);
    const shown = Math.min(list.length, rowsN * cols);
    for (let i = 0; i < shown; i++) {
      const [id, lvl] = list[i], def = curse ? CURSES[id] : BLESSINGS[id];
      const ex = x + (i % cols) * (ew + 14), ey = y + Math.floor(i / cols) * eh;
      const rk = easeOutBack(clamp((this.t - this.tabT - i * 0.03) / 0.28, 0, 1));
      ctx.save(); ctx.translate((1 - rk) * 30, 0); ctx.globalAlpha *= Math.min(1, rk * 1.5);
      ctx.fillStyle = i % 2 === (Math.floor(i / cols) % 2) ? 'rgba(90,58,28,0.08)' : 'rgba(90,58,28,0.04)';
      roundRect(ctx, ex, ey + 3, ew, eh - 6, 10); ctx.fill();
      ctx.save(); roundRect(ctx, ex, ey + 3, ew, eh - 6, 10); ctx.clip();
      const ch = eh - 16, cwid = Math.round(ch / 1.36);
      miniCard(ctx, id, def, ex + 10, ey + 8, cwid, ch, curse, lvl);
      const tx = ex + cwid + 24, tw = ew - cwid - 34;
      const name = tr(def.name) + (lvl > 1 ? '  ' + roman(lvl) : '');
      const big = eh >= 84;
      ink(ctx, name, tx, big ? ey + 26 : ey + eh / 2, big ? 24 : 21, { align: 'left', maxWidth: tw, color: curse ? '#7a1a10' : INK });
      if (big && def.desc) {
        const desc = def.desc(lvl);
        let fs = 18, lh = 21;
        while (fs > 14 && wrapHeight(ctx, desc, tw, lh, { size: fs, font: 'body', weight: 600 }) > eh - 46) { fs -= 1; lh = fs + 3; }
        wrapText(ctx, desc, tx, ey + 52, tw, lh, { size: fs, font: 'body', weight: 600, color: '#5a4030', boldColor: curse ? '#b02a1a' : '#9a5a00' });
      }
      ctx.restore();
      ctx.restore();
    }
    if (shown < list.length) text(ctx, `+${list.length - shown} more`, x + w - 6, y + h + 12, { size: 18, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
  }
}
