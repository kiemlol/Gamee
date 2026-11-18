// GLOWING WEAK POINT (user 2026-11-03: "ทำจุดอ่อนเรืองแสง"): every event boss carries a glowing point on one side of its body, and it jumps to the other side every few seconds.
// A hit from a hero on that side (melee, shot or skill, by where the hero stands) does more damage and fills the ring around the point. Full ring = the boss staggers and takes more for a while, then a new point comes.
// Event fights only: boss_signatures.js addSignatures calls weakTick / weakDraw. Numbers: GAME_RULES.weakPoint* (หลังบ้าน, All events). Must NOT import enemy.js.
import { glow } from '../core/render.js';
import { sfx } from './enemy_ai.js';
import { GAME_RULES } from '../data/config.js';

export const WEAK = { first: 5, move: 8, open: 5, rest: 6, color: '#ffe45a' };   // rest: seconds with no point after a break, so a strong army can never stun-lock the boss
const rule = (k, d) => (GAME_RULES[k] == null ? d : GAME_RULES[k]);

function newSpot(w, e, W) {
  W.side = W.side ? -W.side : (Math.random() < 0.5 ? -1 : 1);
  W.t = WEAK.move; W.yK = 0.4 + Math.random() * 0.3;
  const x = e.x + W.side * e.r * 1.15, y = e.y - e.drawH * W.yK;
  if (w.fx.ring) w.fx.ring(x, y, 12, 90, WEAK.color, 0.5, 6);
}
function breakBoss(w, e, W) {
  W.fill = 0; W.side0 = W.side; W.side = 0; W.open = WEAK.open; W.t = WEAK.rest;
  if (e.interrupt) e.interrupt(w);
  if (e.cancelTels) e.cancelTels();
  e.status.stun = Math.max(e.status.stun || 0, rule('weakPointStun', 2.5));   // set by hand: a boss's ccResist would cut it to almost nothing
  if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 60, 'จุดอ่อนแตก!', WEAK.color);
  if (w.fx.flashScreen) w.fx.flashScreen(WEAK.color, 0.2, 0.25);
  if (w.shake) w.shake(8, 0.25);
  sfx(w, 'explosion', e.x, { vol: 0.6, pitch: 1.3 });
}
/** Damage on a boss with a weak point: more on the glowing side, more for everyone while it staggers. */
function onHit(w, e, W, dmg, opts, source) {
  if (opts.friendly) return dmg;
  if (W.open > 0) return dmg * (1 + rule('weakPointOpen', 0.25));
  const src = source && (source.owner || source);
  if (!W.side || opts.isDot || !src || src.team === e.team || (src.x - e.x) * W.side <= 0) return dmg;
  const out = dmg * rule('weakPointDmg', 1.3);
  W.fill += out / Math.max(1, e.maxHp * rule('weakPointBreak', 0.1));
  if (w.time - W.said > 0.5 && w.fx.number) { W.said = w.time; w.fx.number(e.x + W.side * e.r * 1.15, e.y - e.drawH * W.yK - 30, 0, { text: 'จุดอ่อน!', color: WEAK.color }); }
  if (W.fill >= 1) breakBoss(w, e, W);
  return out;
}
export function weakTick(w, e, dt) {
  const m = e.mem;
  if (!m.weak) {
    if (m.weakWait == null) m.weakWait = WEAK.first;
    if ((m.weakWait -= dt) > 0) return;
    const W = m.weak = { side: 0, side0: 0, t: 0, yK: 0.5, fill: 0, open: 0, said: -9 };
    newSpot(w, e, W);
    if (w.fx.sticker) w.fx.sticker(e.x, e.y - e.drawH - 60, 'จุดอ่อน!', WEAK.color);
    const prev = e.modifyIncoming;
    e.modifyIncoming = (dmg, opts, w2, source) => onHit(w2, e, W, prev ? prev.call(e, dmg, opts, w2, source) : dmg, opts || {}, source);
    return;
  }
  const W = m.weak;
  if (W.open > 0) { W.open -= dt; return; }
  if (!W.side) { if ((W.t -= dt) <= 0) { W.side = W.side0; newSpot(w, e, W); } return; }
  if ((W.t -= dt) <= 0) newSpot(w, e, W);
}
export function weakDraw(ctx, w, e) {
  const W = e.mem.weak; if (!W || !W.side || e._killed || e.mem.hidden || e.state === 'spawn') return;
  const x = e.x + W.side * e.r * 1.15, y = e.y - (e.z || 0) - e.drawH * W.yK, p = 0.5 + 0.5 * Math.sin(w.time * 7), end = W.t < 1.5 ? 0.45 + 0.55 * Math.abs(Math.sin(w.time * 12)) : 1;   // blinks before it jumps
  ctx.save();
  glow(ctx, x, y, 46 + p * 16, WEAK.color, (0.55 + p * 0.25) * end);
  glow(ctx, x, y, 20, '#ffffff', 0.85 * end);
  ctx.globalAlpha *= end; ctx.lineCap = 'round';
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(40,20,0,0.65)'; ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.stroke();
  if (W.fill > 0) { ctx.strokeStyle = WEAK.color; ctx.beginPath(); ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + Math.min(1, W.fill) * Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}
