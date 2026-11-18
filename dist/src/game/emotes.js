// V5.1 emote bubbles above any character (room heroes / CPU allies / summons / spirits, camp actors).
//   emote(host, entity, id, {dur, delay, quiet}) -> shows emotes/<id> art in a white pop-in bubble (bounce, float,
//     fade); host = the World (rooms: ticked by updateEmotes, drawn by renderEmotes from world.js) or any object that
//     keeps a `_emotes` list (camp: HubActor ticks / draws its own `_emo`, see scenes/hub_npc.js).
//   drawEmote(ctx, emo, x, y, scale) draws one at the bubble's centre; missing art -> a drawn fallback face / glyph.
// Emote ids: EMOTES. Player hotkeys (input.emotePressed slots 0..7) map through EMOTE_KEYS.
import { assets } from '../core/assets.js';
import { rgba } from '../core/render.js';
import { easeOutBack } from '../core/math.js';

export const EMOTES = ['laugh', 'heart', 'angry', 'happy', 'joy', 'cry', 'surprised', 'sweat', 'love', 'cool', 'sleepy', 'thumbs', 'question', 'exclaim', 'music', 'fire'];
/** Hotkey slots 1..8 (kb1 Digit1..8, kb2 Numpad4..9, pad BACK + D-pad). */
export const EMOTE_KEYS = ['laugh', 'heart', 'thumbs', 'joy', 'angry', 'cry', 'surprised', 'cool'];
const DUR = 2.3, TAU = Math.PI * 2;

/** Show emote `id` above `ent`. Returns the emote state ({id, t, dur, delay}) or null. */
export function emote(host, ent, id, opts = {}) {
  if (!ent || !EMOTES.includes(id)) return null;
  const e = { id, t: 0, dur: opts.dur || DUR, delay: opts.delay || 0, seed: Math.random() * 6 };
  ent._emo = e;
  if (host && host !== ent) {
    const L = host._emotes || (host._emotes = []);
    if (!L.includes(ent)) L.push(ent);
  }
  if (!opts.quiet) {
    const g = (host && host.game) || globalThis.__game;
    try { if (g && g.audio) g.audio.sfx('ui_move', { pitch: 1.7 + Math.random() * 0.3, vol: 0.18 }); } catch (err) { /* audio never breaks play */ }
  }
  return e;
}
/** Advance one entity's emote; clears it when done. */
export function tickEmote(ent, dt) {
  const e = ent && ent._emo;
  if (!e) return;
  if (e.delay > 0) { e.delay -= dt; return; }
  e.t += dt;
  if (e.t >= e.dur) ent._emo = null;
}
/** Rooms: tick every emote registered on the world. */
export function updateEmotes(host, dt) {
  const L = host && host._emotes;
  if (!L || !L.length) return;
  let j = 0;
  for (const ent of L) { tickEmote(ent, dt); if (ent._emo && !ent.dead) L[j++] = ent; }
  L.length = j;
}
/** Rooms: draw the emotes over the heads (left of the head, so speech bubbles stay readable). */
export function renderEmotes(ctx, world) {
  const L = world && world._emotes;
  if (!L || !L.length) return;
  for (const ent of L) {
    if (!ent._emo || ent.dead || ent.out) continue;
    const h = (ent.height || 100) * (ent.scaleK || 1), hop = ent.hopOffset ? ent.hopOffset() : 0;
    drawEmote(ctx, ent._emo, ent.x - 100, ent.y - h - 46 - hop, 1);
  }
}

/** One emote bubble centred at (x, y): pop-in bounce, gentle float + bob, fade out. */
export function drawEmote(ctx, e, x, y, scale = 1) {
  if (!e || e.delay > 0) return;
  const t = e.t, k = t / e.dur;
  const pop = t < 0.32 ? easeOutBack(Math.min(1, t / 0.32)) : 1;
  const a = k < 0.82 ? Math.min(1, t * 8) : 1 - (k - 0.82) / 0.18;
  if (a <= 0 || pop <= 0) return;
  const s = scale * Math.max(0.05, pop) * (1 + 0.04 * Math.sin(t * 6 + e.seed));
  const fy = y - 16 * Math.min(1, t / e.dur) - Math.sin(t * 3.2 + e.seed) * 3;
  ctx.save();
  ctx.globalAlpha *= Math.max(0, a);
  ctx.translate(x, fy); ctx.scale(s, s); ctx.rotate(Math.sin(t * 2.6 + e.seed) * 0.05);
  // bubble + tail pointing down-right (toward the head)
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, TAU);
  ctx.moveTo(18, 30); ctx.lineTo(42, 52); ctx.lineTo(32, 22);
  ctx.fillStyle = 'rgba(22,11,18,0.9)'; ctx.strokeStyle = 'rgba(22,11,18,0.9)'; ctx.lineWidth = 9; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.fillStyle = 'rgba(120,150,200,0.16)'; ctx.beginPath(); ctx.arc(0, 6, 34, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fill();
  const id = 'emotes/' + e.id;
  if (assets.has(id)) {
    const img = assets.img(id), w = img.width || 160, h = img.height || 142, f = 58 / Math.max(w, h);
    ctx.drawImage(img, -w * f / 2, -h * f / 2, w * f, h * f);
  } else drawFallback(ctx, e.id, t);
  ctx.restore();
}

// ------------------------------------------------------------------ drawn fallback (art not generated yet)
const FACE = { laugh: 1, happy: 1, joy: 1, cry: 1, surprised: 1, sweat: 1, cool: 1, sleepy: 1, angry: 1, love: 1 };
function heartPath(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.25, x, y - r * 0.45);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.25, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  ctx.closePath();
}
function drawFallback(ctx, id, t) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const ink = '#3a1a10';
  if (FACE[id]) {
    ctx.fillStyle = id === 'angry' ? '#ff7a4a' : '#ffd23f';
    ctx.strokeStyle = ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 25, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 3;
    const eye = (x, kind) => {
      if (kind === 'closed') { ctx.beginPath(); ctx.arc(x, -4, 5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      else if (kind === 'xx') { ctx.beginPath(); ctx.moveTo(x - 4, -9); ctx.lineTo(x + 4, -3); ctx.moveTo(x + 4, -9); ctx.lineTo(x - 4, -3); ctx.stroke(); }
      else if (kind === 'line') { ctx.beginPath(); ctx.moveTo(x - 5, -5); ctx.lineTo(x + 5, -5); ctx.stroke(); }
      else if (kind === 'heart') { ctx.fillStyle = '#ff3a6a'; heartPath(ctx, x, -6, 6); ctx.fill(); ctx.fillStyle = ink; }
      else { ctx.beginPath(); ctx.ellipse(x, -6, 3.2, kind === 'big' ? 6 : 4.5, 0, 0, TAU); ctx.fill(); }
    };
    const E = { laugh: 'xx', happy: 'closed', joy: 'closed', cry: 'dot', surprised: 'big', sweat: 'dot', cool: 'dot', sleepy: 'line', angry: 'dot', love: 'heart' }[id];
    eye(-9, E); eye(9, E);
    ctx.beginPath();
    if (id === 'laugh' || id === 'joy') { ctx.fillStyle = '#7a1a1a'; ctx.arc(0, 4, 11, 0, Math.PI); ctx.closePath(); ctx.fill(); }
    else if (id === 'surprised') { ctx.ellipse(0, 9, 5, 7, 0, 0, TAU); ctx.fill(); }
    else if (id === 'cry' || id === 'angry') { ctx.arc(0, 15, 8, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    else if (id === 'sleepy') { ctx.ellipse(0, 10, 4, 3, 0, 0, TAU); ctx.fill(); }
    else { ctx.arc(0, 4, 10, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
    if (id === 'cool') { ctx.fillStyle = '#1a1a2a'; ctx.fillRect(-19, -11, 16, 9); ctx.fillRect(3, -11, 16, 9); ctx.fillRect(-4, -9, 8, 3); }
    if (id === 'angry') { ctx.beginPath(); ctx.moveTo(-15, -15); ctx.lineTo(-4, -10); ctx.moveTo(15, -15); ctx.lineTo(4, -10); ctx.stroke(); }
    if (id === 'cry') { ctx.fillStyle = rgba('#5ab8ff', 0.95); ctx.beginPath(); ctx.ellipse(-12, 6 + (t * 20) % 10, 3.5, 6, 0, 0, TAU); ctx.ellipse(12, 6 + ((t * 20 + 5) % 10), 3.5, 6, 0, 0, TAU); ctx.fill(); }
    if (id === 'sweat') { ctx.fillStyle = '#7ad0ff'; ctx.beginPath(); ctx.ellipse(20, -14 + (t * 8) % 6, 5, 8, -0.3, 0, TAU); ctx.fill(); }
    if (id === 'sleepy') { ctx.fillStyle = '#5a7aff'; ctx.font = 'bold 16px sans-serif'; ctx.fillText('z', 18, -18 - (t * 6) % 6); }
    if (id === 'joy') { ctx.fillStyle = '#ff9ac0'; ctx.beginPath(); ctx.arc(-15, 5, 4, 0, TAU); ctx.arc(15, 5, 4, 0, TAU); ctx.fill(); }
    if (id === 'love') { ctx.fillStyle = '#ff3a6a'; heartPath(ctx, 22, -20 - (t * 10) % 6, 7); ctx.fill(); }
    return;
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  switch (id) {
    case 'heart': ctx.fillStyle = '#ff3a6a'; ctx.strokeStyle = ink; ctx.lineWidth = 3; heartPath(ctx, 0, 2, 22 * (1 + 0.08 * Math.sin(t * 9))); ctx.fill(); ctx.stroke(); break;
    case 'question': case 'exclaim':
      ctx.font = '900 54px sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = ink; ctx.fillStyle = id === 'exclaim' ? '#ff4a3a' : '#3a8aff';
      ctx.strokeText(id === 'exclaim' ? '!' : '?', 0, 3); ctx.fillText(id === 'exclaim' ? '!' : '?', 0, 3); break;
    case 'music':
      ctx.fillStyle = '#7a4aff'; ctx.strokeStyle = '#7a4aff'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(-10, 14, 9, 7, -0.4, 0, TAU); ctx.ellipse(14, 8, 9, 7, -0.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-2, 12); ctx.lineTo(-2, -20); ctx.lineTo(22, -26); ctx.lineTo(22, 6); ctx.stroke(); break;
    case 'fire':
      ctx.fillStyle = '#ff6a1a'; ctx.beginPath(); ctx.moveTo(0, -28); ctx.bezierCurveTo(16, -10, 24, 0, 18, 14); ctx.arc(0, 12, 18, 0.1, Math.PI - 0.1); ctx.bezierCurveTo(-24, 0, -10, -8, 0, -28); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(0, 12, 9, 13, 0, 0, TAU); ctx.fill(); break;
    case 'thumbs':
      ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = ink; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-16, -4, 30, 26, 7) : ctx.rect(-16, -4, 30, 26); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-4, -24); ctx.quadraticCurveTo(6, -26, 5, -14); ctx.lineTo(3, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a6aff'; ctx.fillRect(-24, -4, 9, 26); break;
    default: ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.fill();
  }
}
