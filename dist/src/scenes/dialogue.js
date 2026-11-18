// Dialogue (visual novel, style_dialogue.png). params {script, next, nextParams}.
// Chapter card -> cast slides in (Father Oswin + party heroes split left/right, speaker bright + bobbing, others
// darkened) -> wooden board with pinned notes, parchment name plate, typewriter text. Confirm: finish line / next.
// Back: "press again to skip" -> skip the whole script.
import { heroDrawScale } from '../data/heroes.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { createCanvas } from '../core/env.js';
import { text, drawSprite, drawCover, panel, vignette, wrapText, glow, tornPath, drawShadow } from '../core/render.js';
import { easeOutCubic, easeOutBack, clamp } from '../core/math.js';
import { STORY, resolveScript } from '../data/story.js';
import { partyHeroes } from '../game/run.js';
import { HERO_ORDER } from '../data/heroes.js';
import { chunky, cream, chevron, letterbox, lightRays, Motes, hintRow, anyTok, INK, PAPER } from './screens_ui.js';

export const BOX = { x: 120, y: 690, w: 1680, h: 290 };
const TXT = { x: BOX.x + 300, y: BOX.y + 92, w: BOX.w - 600, lh: 50, size: 38 };
const CPS = 52;
const HERO_H = 700, FEET = 935;

/** Visible part of a **rich** string with n plain characters revealed (keeps bold markers balanced). */
export function revealRich(str, n) {
  let out = '', count = 0, bold = false;
  for (let i = 0; i < str.length && count < n; i++) {
    if (str[i] === '*' && str[i + 1] === '*') { bold = !bold; out += '**'; i++; continue; }
    out += str[i]; count++;
  }
  if (bold) out += '**';
  return out;
}
export const plainLen = (str) => str.replace(/\*\*/g, '').length;
const plainAt = (str, n) => str.replace(/\*\*/g, '')[n - 1] || '';

let boxC = null;
/** Three Kingdoms dialogue board (user 2026-10-25: "ลบกระดานพูดคุยนี้ออกจากเกม ทิ้งไป แล้ววาดใหม่"): red lacquer + gold frame
 *  around cream xuan paper (ui/talk_board, assets/src/talk_ui). The old wooden board with pinned notes is gone. */
export const boardArt = () => assets.has('ui/talk_board');
/** Speaker name plate (ui/name_plate), centred on the current origin. */
export function namePlate(ctx, pw, ph) {
  if (assets.has('ui/name_plate')) { ctx.drawImage(assets.img('ui/name_plate'), -pw / 2 - 10, -ph / 2 - 6, pw + 20, ph + 12); return true; }
  panel(ctx, -pw / 2, -ph / 2, pw, ph, 'wood', { seed: 74 });
  panel(ctx, -pw / 2 + 16, -ph / 2 + 12, pw - 32, ph - 24, 'parchment', { seed: 75 });
  return false;
}
export function boardCanvas() {
  if (boxC) return boxC;
  if (boardArt()) {   // the new painted board, stretched to the box
    const M0 = 30, img = assets.img('ui/talk_board');
    boxC = createCanvas(BOX.w + M0 * 2, BOX.h + M0 * 2);
    if (!boxC) return null;
    const g = boxC.getContext('2d');
    g.drawImage(img, M0 - 14, M0 - 14, BOX.w + 28, BOX.h + 28);
    return boxC;
  }
  const M = 30;
  boxC = createCanvas(BOX.w + M * 2, BOX.h + M * 2);
  if (!boxC) return null;
  try {
    const g = boxC.getContext('2d');
    g.translate(M, M);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(10, 16, BOX.w, BOX.h);
    panel(g, 0, 0, BOX.w, BOX.h, 'wood', { seed: 71 });
    // inner parchment sheet
    const ix = 250, iy = 24, iw = BOX.w - 500, ih = BOX.h - 46;
    g.save();
    tornPath(g, ix, iy, iw, ih, 17, 6, 26);
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.save(); g.translate(6, 8); g.fill(); g.restore();
    const pg = g.createLinearGradient(0, iy, 0, iy + ih);
    pg.addColorStop(0, '#f6ecd4'); pg.addColorStop(1, '#e4d3ae');
    g.fillStyle = pg; g.fill();
    g.lineWidth = 4; g.strokeStyle = '#3a2412'; g.stroke();
    g.restore();
    // curled corner
    g.beginPath(); g.moveTo(ix + iw - 70, iy + ih); g.lineTo(ix + iw, iy + ih - 40); g.lineTo(ix + iw - 20, iy + ih + 4); g.closePath();
    g.fillStyle = '#cdb98e'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#3a2412'; g.stroke();
    // pinned notes
    let s = 41; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const notes = [[60, 60, 92, 70], [150, 110, 80, 96], [40, 170, 110, 80], [BOX.w - 200, 50, 90, 96], [BOX.w - 110, 120, 80, 70], [BOX.w - 220, 170, 120, 84]];
    for (const [nx, ny, nw, nh] of notes) {
      g.save();
      g.translate(nx + nw / 2, ny + nh / 2); g.rotate((r() - 0.5) * 0.35);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-nw / 2 + 4, -nh / 2 + 5, nw, nh);
      g.fillStyle = r() < 0.5 ? '#f3ead2' : '#e8dcbc'; g.fillRect(-nw / 2, -nh / 2, nw, nh);
      g.lineWidth = 2; g.strokeStyle = '#3a2412'; g.strokeRect(-nw / 2, -nh / 2, nw, nh);
      g.strokeStyle = 'rgba(58,36,18,0.55)'; g.lineWidth = 2.5;
      for (let k = 0; k < 3; k++) { const ly = -nh / 2 + 22 + k * 15; if (ly > nh / 2 - 8) break; g.beginPath(); g.moveTo(-nw / 2 + 10, ly); g.lineTo(-nw / 2 + 10 + (nw - 22) * (0.5 + r() * 0.5), ly); g.stroke(); }
      if (r() < 0.6) { g.strokeRect(-nw / 2 + 12, nh / 2 - 34, 24, 22); }
      g.beginPath(); g.arc(0, -nh / 2 + 7, 6, 0, Math.PI * 2); g.fillStyle = ['#c0392b', '#3a7ac0', '#d0a020'][(r() * 3) | 0]; g.fill();
      g.lineWidth = 2; g.strokeStyle = '#1a0d06'; g.stroke();
      g.restore();
    }
  } catch (e) { /* stub */ }
  return boxC;
}

let elderC = null;
/** Fallback Father Oswin (until ui/npc_elder exists): chibi elder priest with a lantern. 420x760, feet at bottom. */
function elderCanvas() {
  if (elderC) return elderC;
  elderC = createCanvas(420, 760);
  if (!elderC) return null;
  try {
    const g = elderC.getContext('2d');
    g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = '#1a0d06';
    // staff
    g.beginPath(); g.moveTo(330, 300); g.lineTo(350, 750); g.lineWidth = 16; g.stroke(); g.strokeStyle = '#7a5230'; g.lineWidth = 9; g.stroke();
    g.strokeStyle = '#1a0d06'; g.lineWidth = 8;
    // robe
    g.beginPath(); g.moveTo(130, 400); g.quadraticCurveTo(70, 600, 50, 750); g.lineTo(330, 750); g.quadraticCurveTo(310, 600, 270, 400); g.closePath();
    g.fillStyle = '#6a4a8a'; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(200, 420); g.lineTo(200, 750); g.lineWidth = 22; g.strokeStyle = '#e8d49a'; g.stroke(); g.lineWidth = 8; g.strokeStyle = '#1a0d06';
    // hood + head
    g.beginPath(); g.arc(200, 280, 150, Math.PI, 0); g.lineTo(330, 420); g.lineTo(70, 420); g.closePath(); g.fillStyle = '#4a3466'; g.fill(); g.stroke();
    g.beginPath(); g.ellipse(200, 300, 112, 104, 0, 0, Math.PI * 2); g.fillStyle = '#f2cda4'; g.fill(); g.stroke();
    // beard
    g.beginPath(); g.moveTo(100, 320); g.quadraticCurveTo(110, 500, 200, 540); g.quadraticCurveTo(290, 500, 300, 320); g.quadraticCurveTo(200, 380, 100, 320);
    g.fillStyle = '#f4f1ea'; g.fill(); g.stroke();
    // brows + eyes + nose
    g.fillStyle = '#1a0d06';
    g.beginPath(); g.ellipse(160, 285, 9, 13, 0, 0, Math.PI * 2); g.ellipse(240, 285, 9, 13, 0, 0, Math.PI * 2); g.fill();
    g.lineWidth = 10; g.strokeStyle = '#f4f1ea'; g.beginPath(); g.moveTo(132, 262); g.quadraticCurveTo(155, 248, 182, 258); g.moveTo(218, 258); g.quadraticCurveTo(245, 248, 268, 262); g.stroke();
    g.beginPath(); g.ellipse(200, 325, 22, 16, 0, 0, Math.PI * 2); g.fillStyle = '#e8a88a'; g.fill();
    // hands + lantern
    g.lineWidth = 6; g.strokeStyle = '#1a0d06';
    g.beginPath(); g.arc(330, 470, 26, 0, Math.PI * 2); g.fillStyle = '#f2cda4'; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(330, 300); g.lineTo(330, 250); g.stroke();
    g.fillStyle = '#ffd86a'; g.fillRect(304, 190, 52, 66); g.strokeRect(304, 190, 52, 66);
    g.fillStyle = '#3a2a1a'; g.fillRect(298, 180, 64, 14); g.fillRect(298, 254, 64, 12);
  } catch (e) { /* */ }
  return elderC;
}

export default class DialogueScene {
  constructor(game) {
    this.game = game; this.i = 0; this.chars = 0; this.wait = 0; this.t = 0; this.lineT = 0; this.blip = 0;
    this.skipAsk = 0; this.done = false; this.motes = new Motes(30, { colors: ['#ffd890', '#fff1c0'], size: 0.8 });
  }
  enter(params = {}) {
    this.params = params;
    const id = STORY[params.script] ? params.script : 'intro';
    this.script = STORY[id];
    let heroes = partyHeroes(this.game.run);
    if (!heroes.length && Array.isArray(this.game.lobby)) heroes = this.game.lobby.map((p) => p.heroId);
    if (!heroes.length) heroes = HERO_ORDER.slice(0, 2);
    this.lines = resolveScript(id, heroes);
    if (!this.lines.length) this.lines = [{ who: 'narrator', name: '', text: '...', side: 'center' }];
    this.cardDur = this.script.chapter ? 2.2 : 0;
    // cast: Oswin far left, heroes split left/right (right side faces left)
    const hasOswin = this.lines.some((l) => l.who === 'oswin');
    const n = heroes.length;
    const leftHeroes = hasOswin ? heroes.slice(0, Math.floor(n / 2)) : heroes.slice(0, Math.ceil(n / 2));
    const rightHeroes = heroes.slice(leftHeroes.length);
    const left = (hasOswin ? ['oswin'] : []).concat(leftHeroes);
    this.cast = [];
    left.forEach((id2, k) => this.cast.push({ id: id2, side: 'left', x: 330 + k * 250, k }));
    rightHeroes.forEach((id2, k) => this.cast.push({ id: id2, side: 'right', x: W - 330 - k * 250, k }));
    for (const c of this.cast) { c.lit = 0; c.hop = 0; }
    if (this.script.music) this.game.audio.music(this.script.music);
  }
  get line() { return this.lines[this.i]; }
  finish() {
    if (this.done) return;
    this.done = true;
    const p = this.params;
    this.game.goto(p.next || 'map', p.nextParams || {});
  }
  advance() {
    const g = this.game, len = plainLen(this.line.text);
    if (this.chars < len) { this.chars = len; return; }
    if (this.i + 1 < this.lines.length) {
      this.i++; this.chars = 0; this.lineT = 0; this.wait = 0.08;
      g.audio.sfx('ui_card', { vol: 0.45 });
    } else { g.audio.sfx('ui_confirm'); this.finish(); }
  }
  update(dt) {
    if (this.done) return;
    const g = this.game;
    this.t += dt; this.lineT += dt; this.motes.update(dt);
    this.skipAsk = Math.max(0, this.skipAsk - dt);
    const m = input.menuAny();
    const click = input.menu('kb1').click;
    if (m.back || (m.start && !m.confirm)) {
      if (this.skipAsk > 0) { g.audio.sfx('ui_back'); this.finish(); return; }
      this.skipAsk = 2.2; g.audio.sfx('ui_move');
    }
    if (this.t < this.cardDur) {
      if ((m.confirm || click) && this.t > 0.25) { this.t = this.cardDur; this.lineT = 0; }
      return;
    }
    const intro = this.t - this.cardDur;
    // typewriter
    const len = plainLen(this.line.text);
    if (intro > 0.45 && this.chars < len) {
      if (this.wait > 0) this.wait -= dt;
      else {
        const before = Math.floor(this.chars);
        this.chars = Math.min(len, this.chars + dt * CPS);
        const now = Math.floor(this.chars);
        if (now > before) {
          const ch = plainAt(this.line.text, now);
          if ('.!?'.includes(ch)) this.wait = 0.14; else if (ch === ',') this.wait = 0.06;
          this.blip += now - before;
          if (this.blip >= 3 && ch !== ' ') { this.blip = 0; g.audio.sfx('ui_move', { vol: 0.07, pitch: (this.line.pitch || 1) * (0.94 + Math.random() * 0.12) }); }
        }
      }
    }
    if ((m.confirm || click) && intro > 0.3) this.advance();
    // speaker emphasis
    for (const c of this.cast) {
      const act = c.id === this.line.who;
      c.lit += ((act ? 1 : 0) - c.lit) * Math.min(1, dt * 9);
    }
  }

  // ------------------------------------------------------------------ render
  drawCast(ctx, intro) {
    const line = this.line;
    const order = this.cast.slice().sort((a, b) => (a.id === line.who) - (b.id === line.who) || b.k - a.k);
    for (const c of order) {
      const k = easeOutCubic(clamp((intro - 0.05 - c.k * 0.1) / 0.55, 0, 1));
      if (k <= 0) continue;
      const act = c.id === line.who;
      const dir = c.side === 'left' ? 1 : -1;
      let x = c.x + (1 - k) * -dir * 700 + dir * c.lit * 30;
      let y = FEET + (1 - c.lit) * 22;
      if (act) {
        const typing = this.chars < plainLen(line.text);
        if (typing) y -= Math.abs(Math.sin(this.lineT * 11)) * 7;
        if (line.fx === 'jump' && this.lineT < 0.5) y -= Math.sin((this.lineT / 0.5) * Math.PI) * 70;
        if (line.fx === 'shake' && this.lineT < 0.6) x += Math.sin(this.lineT * 70) * 9 * (1 - this.lineT / 0.6);
      }
      const sc = 0.95 + c.lit * 0.05;
      const tint = c.lit < 0.99 ? '#07040e' : null, tintAlpha = 0.6 * (1 - c.lit);
      if (c.lit > 0.05) glow(ctx, x, FEET - 420, 330, '#ffd890', 0.16 * c.lit);
      if (c.id === 'oswin') {
        if (assets.has('ui/npc_elder')) drawSprite(ctx, 'ui/npc_elder', x, y + 20, { h: HERO_H * 1.05 * sc, tint, tintAlpha, alpha: k });
        else {
          const ec = elderCanvas();
          if (ec) drawSprite(ctx, ec, x, y + 30, { h: HERO_H * 1.05 * sc, tint, tintAlpha, alpha: k });
        }
      } else {
        drawSprite(ctx, `heroes/${c.id}_0`, x, y, { h: HERO_H * sc * heroDrawScale(c.id), flip: c.side === 'right', tint, tintAlpha, alpha: k, sy: 1 + Math.sin(this.t * 2.4 + c.x) * 0.008 });
      }
    }
  }
  render(ctx) {
    const s = this.script, t = this.t;
    const intro = Math.max(0, t - this.cardDur);
    ctx.fillStyle = '#0b0712'; ctx.fillRect(0, 0, W, H);
    if (s.focus) {
      // slow pan toward a point of interest of the art (world map: castle / rift)
      const [u, v, z0] = s.focus, k = easeOutCubic(clamp(t / 7, 0, 1));
      const zoom = 1.12 + (z0 - 1.12) * k, dw = W * zoom, dh = 1280 * zoom;
      const ox = clamp((0.5 - u) * dw * k, -(dw - W) / 2, (dw - W) / 2), oy = clamp((0.5 - v) * dh * k, -(dh - H) / 2, (dh - H) / 2);
      drawCover(ctx, s.bg, 0, 0, W, H, { zoom, ox, oy });
    } else drawCover(ctx, s.bg || 'bg/old_well_village', 0, 0, W, H, { zoom: 1.04 + Math.min(0.04, t * 0.002), ox: Math.sin(t * 0.1) * 8 });
    if (s.dark) { ctx.fillStyle = `rgba(10,6,20,${s.dark})`; ctx.fillRect(0, 0, W, H); }
    if (s.sunrise) { lightRays(ctx, W * 0.5, -60, 1100, t, 0.35); glow(ctx, W / 2, 0, 700, '#ffe2a0', 0.35); }
    this.motes.render(ctx, 0.6);
    vignette(ctx, 0.65);
    if (intro > 0) {
      this.drawCast(ctx, intro);
      // board + name plate + text
      const bk = easeOutBack(clamp((intro - 0.15) / 0.45, 0, 1));
      ctx.save();
      ctx.translate(0, (1 - bk) * 380);
      const bc = boardCanvas();
      if (bc) ctx.drawImage(bc, BOX.x - 30, BOX.y - 30);
      const line = this.line;
      const narr = line.who === 'narrator' || !line.name;
      if (!narr) {
        const right = line.side === 'right';
        const pk = easeOutBack(clamp(this.lineT / 0.25, 0, 1));
        const pw = 400, ph = 96, nx = right ? BOX.x + BOX.w - 70 - pw : BOX.x + 70, ny = BOX.y - 64;
        ctx.save(); ctx.translate(nx + pw / 2, ny + ph / 2); ctx.scale(0.9 + 0.1 * pk, 0.9 + 0.1 * pk);
        if (!namePlate(ctx, pw, ph)) for (const [px, py] of [[-pw / 2 + 10, -ph / 2 + 10], [pw / 2 - 10, -ph / 2 + 10], [-pw / 2 + 10, ph / 2 - 10], [pw / 2 - 10, ph / 2 - 10]]) {
          ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fillStyle = '#9aa0a8'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
        }
        text(ctx, line.name.toUpperCase(), 0, 3, { size: 48, color: INK, stroke: '#f6ecd4', sw: 4, maxWidth: pw - 60 });
        ctx.restore();
      }
      const shown = revealRich(line.text, Math.floor(this.chars));
      wrapText(ctx, shown, TXT.x, TXT.y, TXT.w, TXT.lh, { size: TXT.size, weight: 700, color: narr ? '#5a3a1c' : INK, boldColor: '#a0300f', italic: narr });
      if (this.chars >= plainLen(line.text)) chevron(ctx, BOX.x + BOX.w - 290, BOX.y + BOX.h - 52 + Math.sin(t * 7) * 6, 14, 'down', '#a0300f');
      // progress pips
      const n = this.lines.length;
      for (let k = 0; k < n; k++) {
        ctx.beginPath(); ctx.arc(W / 2 - (n - 1) * 9 + k * 18, BOX.y + BOX.h - 10, k === this.i ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = k <= this.i ? '#ffd23f' : 'rgba(255,240,200,0.35)'; ctx.fill();
      }
      ctx.restore();
    }
    letterbox(ctx, Math.min(1, t * 3), 44);
    // chapter card
    if (this.cardDur && t < this.cardDur + 0.4) {
      const a = t < this.cardDur ? Math.min(1, t * 4) : 1 - (t - this.cardDur) / 0.4;
      ctx.fillStyle = `rgba(6,4,12,${0.82 * a})`; ctx.fillRect(0, 0, W, H);
      const k = easeOutBack(clamp(t / 0.5, 0, 1));
      ctx.save(); ctx.globalAlpha = Math.max(0, a);
      ctx.translate(W / 2, H / 2 - 30); ctx.scale(0.7 + 0.3 * k, 0.7 + 0.3 * k);
      glow(ctx, 0, 0, 520, '#ffb84a', 0.25);
      chunky(ctx, s.chapter, 0, -30, 130);
      if (s.subtitle) {
        cream(ctx, s.subtitle, 0, 80, 54);
        ctx.fillStyle = '#e6cf96';
        ctx.fillRect(-380, 80, 120, 4); ctx.fillRect(260, 80, 120, 4);
      }
      ctx.restore();
    }
    // hints
    if (this.skipAsk > 0) {
      text(ctx, 'Press again to skip the story', W - 44, 76, { size: 28, font: 'body', weight: 800, color: '#ffe08a', stroke: '#120a10', sw: 5, align: 'right', alpha: Math.min(1, this.skipAsk * 2) });
    }
    hintRow(ctx, [[[anyTok('confirm')], 'Next'], [[anyTok('back')], 'Skip']], { y: H - 22, size: 26 });
  }
}
