// Shared UI widgets for scenes (card frames, player tags, headers, footer hints...).
import { assets } from './assets.js';
import { createCanvas } from './env.js';
import { W, H } from './engine.js';
import { rng as RNG } from './math.js';
import { text, panel, keyPrompt, diamond, roundRect, tornPath, glow, wrapText, measure, drawCover, shade, rgba } from './render.js';

import { PLAYER_COLORS, PLAYER_DARK, PLAYER_LIGHT, MAX_PARTY, partyColor } from '../data/config.js';
// V4.3: the party colours live in data/config.js (MAX_PARTY long); re-exported here for the scenes
export { PLAYER_COLORS, PLAYER_DARK, PLAYER_LIGHT, MAX_PARTY, partyColor };
/** x fraction (0..1 of a card's width) of vote slot i when n party members vote (4 = the classic 0.2 / 0.4 / 0.6 / 0.8). */
export function voteFrac(i, n = 4) {
  if (n <= 4) return 0.2 + 0.2 * (i % 4);
  return 0.1 + (0.8 * (i % n)) / (n - 1);
}
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** Slanted "P1" label. Returns width. opts {size=22, text} */
export function playerTag(ctx, idx, x, y, opts = {}) {
  const size = opts.size || 22;
  const label = opts.text || 'H' + (idx + 1);
  const w = measure(ctx, label, size, 'display') + size * 0.9, h = size * 1.15;
  const sk = size * 0.25;
  const col = partyColor(idx) || '#aaa';
  const lx = x - w / 2, ly = y - h / 2;
  ctx.beginPath();
  ctx.moveTo(lx + sk, ly); ctx.lineTo(lx + w + sk * 0.2, ly); ctx.lineTo(lx + w - sk, ly + h); ctx.lineTo(lx - sk * 0.2, ly + h); ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.2); ctx.strokeStyle = '#140a12'; ctx.stroke();
  ctx.fillStyle = col; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(lx + sk, ly + 1, w - sk * 1.5, h * 0.25);
  text(ctx, label, x, y + 1, { size, color: '#fff', stroke: '#140a12', sw: Math.max(3, size * 0.22) });
  return w;
}

/** Big colored diamond badge with "P1" (vote cursor above cards). */
export function voteBadge(ctx, idx, x, y, size = 34, opts = {}) {
  const col = partyColor(idx);
  const bob = opts.bob || 0;
  y += bob;
  if (opts.glow !== false) glow(ctx, x, y, size * 1.6, col, 0.35);
  ctx.beginPath();
  ctx.moveTo(x, y - size); ctx.lineTo(x + size * 0.85, y - size * 0.1); ctx.lineTo(x, y + size * 1.05); ctx.lineTo(x - size * 0.85, y - size * 0.1); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#120a10'; ctx.stroke();
  ctx.fillStyle = col; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x, y - size * 0.72); ctx.lineTo(x + size * 0.6, y - size * 0.08); ctx.lineTo(x, y + size * 0.72); ctx.lineTo(x - size * 0.6, y - size * 0.08); ctx.closePath();
  ctx.lineWidth = 3; ctx.strokeStyle = shade(col, 0.55); ctx.stroke();
  text(ctx, 'H' + (idx + 1), x, y - size * 0.08, { size: size * 0.62, color: '#fff', stroke: '#120a10', sw: 4 });
}

const frameCache = new Map();
const CAT_FRAME = { Faith: 'ui/card_frame_faith', Reaction: 'ui/card_frame_reaction', 'Player Action': 'ui/card_frame_action' };
function cardBase(w, h, kind, category) {
  const key = kind + '|' + w + '|' + h + '|' + (category || '');
  let c = frameCache.get(key);
  if (c) return c;
  const M = 16;
  c = createCanvas(w + M * 2, h + M * 2);
  if (!c) return null;
  const g = c.getContext('2d');
  try {
    const curse = kind === 'curse';
    const cf = !curse && CAT_FRAME[category] && assets.has(CAT_FRAME[category]) ? CAT_FRAME[category] : null;
    const fid = curse ? 'ui/card_frame_curse' : cf || 'ui/card_frame_blessing';
    const hasFrame = assets.has(fid);
    if (hasFrame) {
      g.drawImage(assets.img(fid), M, M, w, h);
    } else {
      g.lineJoin = 'round';
      tornPath(g, M, M, w, h, w + h, 7, 22);
      g.fillStyle = curse ? '#d94545' : '#e6d4ab'; g.fill();
      g.lineWidth = 6; g.strokeStyle = '#140a0a'; g.stroke();
      // inner shading of the border
      tornPath(g, M + 5, M + 5, w - 10, h - 10, w + h + 1, 5, 22);
      g.lineWidth = 3; g.strokeStyle = curse ? 'rgba(255,170,150,0.6)' : 'rgba(255,248,226,0.7)'; g.stroke();
      // inner dark area
      tornPath(g, M + 20, M + 20, w - 40, h - 40, w + h + 2, 5, 22);
      g.fillStyle = curse ? '#1c0c0e' : '#0f0c10'; g.fill();
      g.lineWidth = 4; g.strokeStyle = '#140a0a'; g.stroke();
    }
  } catch (e) { /* */ }
  frameCache.set(key, c);
  return c;
}

/**
 * Blessing / curse card. kind 'blessing' | 'curse'.
 * opts {title, category, desc, artId, level, highlight, votes:[playerIdx...], voters (party size, V4.3), alpha, dim}
 */
export function cardFrame(ctx, x, y, w, h, kind = 'blessing', opts = {}) {
  const curse = kind === 'curse';
  const M = 16;
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
  if (opts.highlight) {
    glow(ctx, x + w / 2, y + h / 2, Math.max(w, h) * 0.75, curse ? '#ff4040' : '#ffe08a', 0.5);
  }
  const base = cardBase(w, h, kind, opts.category);
  if (base) ctx.drawImage(base, x - M, y - M);
  // art
  const ax = x + 24, ay = y + 24, aw = w - 48, ah = Math.round(h * (curse ? 0.66 : 0.6));
  ctx.save();
  tornPath(ctx, ax, ay, aw, ah, w + 7, 4, 26);
  ctx.clip();
  if (opts.artId) drawCover(ctx, assets.img(opts.artId), ax, ay, aw, ah);
  else { ctx.fillStyle = '#2a2230'; ctx.fillRect(ax, ay, aw, ah); }
  // bottom fade into the dark body
  const grd = ctx.createLinearGradient(0, ay + ah * 0.7, 0, ay + ah);
  grd.addColorStop(0, 'rgba(15,12,16,0)'); grd.addColorStop(1, curse ? 'rgba(28,12,14,0.95)' : 'rgba(15,12,16,0.95)');
  ctx.fillStyle = grd; ctx.fillRect(ax, ay + ah * 0.7, aw, ah * 0.3 + 2);
  ctx.restore();
  // vote slots
  const votes = opts.votes || [];
  const nv = Math.max(4, opts.voters || 0);
  for (let i = 0; i < nv; i++) {
    const sx = x + w * voteFrac(i, nv), sy = y + 26;
    const voted = votes.includes(i);
    diamond(ctx, sx, sy, nv > 4 ? 8 : 11, voted ? partyColor(i) : '#120c12', '#05030a', 3);
    if (voted) glow(ctx, sx, sy, 26, partyColor(i), 0.5);
  }
  const cx = x + w / 2;
  if (!curse) {
    // category with ornaments
    const cy = ay + ah - 22;
    if (opts.category) {
      const tw = measure(ctx, opts.category, 24, 'body', 700);
      text(ctx, opts.category, cx, cy, { size: 24, font: 'body', weight: 700, color: '#f2c94c', sw: 4, stroke: '#140a0a' });
      ctx.strokeStyle = '#e6d4ab'; ctx.lineWidth = 2.5;
      for (const s of [-1, 1]) {
        const ox = cx + s * (tw / 2 + 14);
        ctx.beginPath(); ctx.moveTo(ox, cy); ctx.lineTo(ox + s * 44, cy); ctx.stroke();
        diamond(ctx, ox + s * 10, cy, 6, null, '#e6d4ab', 2.5);
      }
    }
    // title ribbon
    const ry = ay + ah + 4, rh = 58;
    panel(ctx, x + 10, ry, w - 20, rh, 'parchment', { seed: 11, amp: 5 });
    text(ctx, opts.title || '', cx, ry + rh / 2 + 1, { size: Math.min(36, (w - 60) / Math.max(6, (opts.title || '').length) * 1.9), font: 'body', weight: 800, color: '#fff9ec', stroke: '#1a0f0a', sw: 6, maxWidth: w - 60 });
    // description
    if (opts.desc) wrapText(ctx, opts.desc, cx, ry + rh + 34, w - 80, 30, { size: 23, font: 'body', weight: 600, color: '#f4efe4', align: 'center', boldColor: '#ffd36b' });
  } else {
    const ty = ay + ah + 36;
    text(ctx, opts.title || '', cx, ty, { size: 34, font: 'body', weight: 800, color: '#ff6b5e', stroke: '#1a0808', sw: 5, maxWidth: w - 60 });
    if (opts.desc) wrapText(ctx, opts.desc, cx, ty + 44, w - 80, 30, { size: 23, font: 'body', weight: 600, color: '#f4efe4', align: 'center', boldColor: '#ff9a8a' });
  }
  if (opts.level) text(ctx, ROMAN[opts.level] || String(opts.level), x + w - 40, y + h - 38, { size: 30, font: 'body', weight: 800, color: '#e6d4ab', sw: 0 });
  if (opts.dim) { ctx.fillStyle = 'rgba(0,0,0,' + opts.dim + ')'; roundRect(ctx, x, y, w, h, 12); ctx.fill(); }
  ctx.restore();
}

/** Wooden plank header across the top with a title plate (like "QUEST"). */
export function header(ctx, title, y = 70, opts = {}) {
  const h = opts.h || 96;
  panel(ctx, -20, y - h / 2, W + 40, h, 'wood', { seed: 3 });
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, y + h / 2, W, 8);
  if (title) {
    const tw = Math.max(320, measure(ctx, title, 72, 'display') + 120);
    panel(ctx, W / 2 - tw / 2, y - h / 2 - 8, tw, h + 16, 'wood', { seed: 9 });
    text(ctx, title, W / 2, y + 4, { size: opts.size || 72, color: '#fff3c4', stroke: '#2a160a', sw: 10, gradient: ['#fff8d8', '#ffd76a'] });
  }
}

/** Bottom-right hints: [[prompt,label],...] e.g. [['A D','Select Card'],['SPC','Confirm'],['Esc','Cancel']] */
export function footerHints(ctx, hints, opts = {}) {
  let x = opts.x || W - 40;
  const y = opts.y || H - 34;
  const size = opts.size || 30;
  ctx.save();
  for (let i = hints.length - 1; i >= 0; i--) {
    const [prompt, label] = hints[i];
    const lw = measure(ctx, label, size, 'body', 800);
    text(ctx, label, x, y, { size, font: 'body', weight: 800, color: '#f6efd8', stroke: '#120a10', sw: 5, align: 'right' });
    x -= lw + 14;
    const keys = String(prompt).split(' ');
    for (let k = keys.length - 1; k >= 0; k--) {
      const kw = Math.max(30, measure(ctx, keys[k], 22 * 0.8, 'display') + 18);
      keyPrompt(ctx, keys[k], x - kw / 2, y, { size: 24 });
      x -= kw + 6;
    }
    if (i > 0) {
      x -= 14;
      ctx.fillStyle = 'rgba(246,239,216,0.5)'; ctx.fillRect(x, y - 18, 3, 36);
      x -= 20;
    }
  }
  ctx.restore();
}

/** Burning fuse timer bar (ECLIPSE BARGAIN). frac 1 -> 0. */
export function fuseBar(ctx, x, y, w, h, frac, time = 0) {
  frac = Math.max(0, Math.min(1, frac));
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; roundRect(ctx, x - 3, y - 3, w + 6, h + 6, h / 2 + 3); ctx.fill();
  const fw = w * frac;
  if (fw > 0) {
    const grd = ctx.createLinearGradient(x, 0, x + w, 0);
    grd.addColorStop(0, '#e01e1e'); grd.addColorStop(0.7, '#ff7a1a'); grd.addColorStop(1, '#ffd23f');
    ctx.fillStyle = grd; roundRect(ctx, x, y, fw, h, h / 2); ctx.fill();
    const fx = x + fw, fy = y + h / 2;
    glow(ctx, fx, fy, h * 3.2, '#ffb030', 0.8);
    glow(ctx, fx, fy - h * 0.6 + Math.sin(time * 30) * 2, h * 1.6, '#fff2b0', 0.9);
  }
}

/** Hero portrait in a colored circle (HUD / results). */
export function heroBadge(ctx, heroId, x, y, r, colorIdx = 0, opts = {}) {
  const col = partyColor(colorIdx);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.fillStyle = '#120a10'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.fillStyle = shade(col, -0.65); ctx.fill();
  ctx.clip();
  const id = opts.icon || (assets.has(`icons/${heroId}_skill`) ? `icons/${heroId}_skill` : `heroes/${heroId}_0`);
  const img = assets.img(id);
  if (id.startsWith('heroes/')) {
    const k = (r * 2.6) / Math.max(1, img.height);
    ctx.drawImage(img, x - img.width * k / 2, y - r * 0.9, img.width * k, img.height * k);
  } else ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** Title-card banner text (e.g. "QUEST START", "WAVE 2"). anim t: 0..1 */
export function bannerText(ctx, str, x, y, size = 110, opts = {}) {
  text(ctx, str, x, y, Object.assign({ size, color: '#fff3c4', stroke: '#1a0f0a', sw: size * 0.13, gradient: opts.gradient || ['#fff8d8', '#ffc93c'], shadow: true }, opts));
}

export { rgba };

/**
 * Shared per-player voting (blessing / curse / rest choices). Each human device moves its own cursor and
 * confirms one option; CPU allies copy a random human vote. When all humans voted the most-voted option
 * wins (ties: random among tied). Usage:
 *   this.vote = new Vote(game, nOptions, game.run.players);  ...  const r = this.vote.update(dt); if (r >= 0) pick(r);
 * vote.cursor[i] / vote.votes[i] per run player slot i (-1 = none); vote.winner after resolution.
 */
export class Vote {
  constructor(game, n, players, opts = {}) {
    this.game = game; this.n = n; this.players = players || [];
    this.cursor = this.players.map((p, i) => i % Math.max(1, n));
    this.votes = this.players.map(() => -1);
    this.winner = -1; this.t = 0; this.resolveT = 0; this.timeout = opts.timeout || 0; this.rng = opts.rng || (() => RNG.next());
  }
  reset(n = this.n) { this.n = n; this.votes = this.players.map(() => -1); this.winner = -1; this.resolveT = 0; this.cursor = this.cursor.map((c) => Math.min(c, n - 1)); }
  votersFor(k) { const out = []; this.votes.forEach((v, i) => { if (v === k) out.push(this.players[i].colorIdx != null ? this.players[i].colorIdx : i); }); return out; }
  /** -> winning index once resolved (after a short reveal), else -1 */
  update(dt, input) {
    this.t += dt;
    if (this.winner >= 0) { this.resolveT += dt; return this.resolveT > 0.9 ? this.winner : -1; }
    const humans = [];
    this.players.forEach((p, i) => {
      if (p.isBot) return;
      humans.push(i);
      const m = input.menu(p.dev);
      if (this.votes[i] >= 0) { if (m.back) { this.votes[i] = -1; this.game.audio.sfx('ui_back'); } return; }
      if (m.left || m.up) { this.cursor[i] = (this.cursor[i] + this.n - 1) % this.n; this.game.audio.sfx('ui_move'); }
      if (m.right || m.down) { this.cursor[i] = (this.cursor[i] + 1) % this.n; this.game.audio.sfx('ui_move'); }
      if ((m.confirm || m.click) && this.t > 0.3) { this.votes[i] = this.cursor[i]; this.game.audio.sfx('ui_card'); }
    });
    const timedOut = this.timeout > 0 && this.t >= this.timeout;
    const allHumans = humans.length > 0 ? humans.every((i) => this.votes[i] >= 0) : this.t > 1.2;
    if (allHumans || timedOut) {
      this.players.forEach((p, i) => {
        if (this.votes[i] >= 0) return;
        const hv = humans.map((h) => this.votes[h]).filter((v) => v >= 0);
        this.votes[i] = hv.length && p.isBot ? hv[Math.floor(this.rng() * hv.length)] : Math.floor(this.rng() * this.n);
      });
      const counts = new Array(this.n).fill(0);
      for (const v of this.votes) if (v >= 0) counts[v]++;
      const best = Math.max(...counts);
      const tied = counts.map((c, i) => (c === best ? i : -1)).filter((i) => i >= 0);
      this.winner = tied[Math.floor(this.rng() * tied.length)];
      this.tied = tied.length > 1;
    }
    return -1;
  }
}
