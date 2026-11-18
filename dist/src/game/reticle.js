// AIM RETICLE (user 2026-10-30: "เห็นในหน้า pvp มีเป้าให้เล็งด้วย ชอบมาก ทำให้เลือก 5 แบบหน่อย จะเอาไปใส่ในทุกๆระบบเลยของฉากสู้"):
// the mouse aim marker of the battles, 5 animated looks (screen space). style 1 = the PvP original.
//   1 Twin Arcs     two spinning arcs + a gold diamond (PvP original)
//   2 Jade Compass  a ring with 4 ticks, a slowly turning notch ring, a jade centre dot
//   3 Bagua         a turning octagon with the 8 trigram dashes, a gold centre
//   4 Arrowheads    4 chevrons pulsing in toward the point + a small ring
//   5 Seal          a double ring with a red seal square turning in the middle, pulsing glow
import { glow, rgba } from '../core/render.js';

const TAU = Math.PI * 2;
export const RETICLE_STYLES = [1, 2, 3, 4, 5];
export const RETICLE_NAMES = { 1: 'Twin Arcs', 2: 'Jade Compass', 3: 'Bagua', 4: 'Arrowheads', 5: 'Seal' };

function outlined(ctx, draw, col, w) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(20,10,24,0.85)'; ctx.lineWidth = w + 3; draw(); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; draw(); ctx.stroke();
}

/** Draw the reticle at (x, y). t = seconds (animation), col = the side colour, k = size scale. */
export function drawReticle(ctx, x, y, t, style = 1, col = '#7fc0ff', k = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  if (style === 2) {
    glow(ctx, 0, 0, 30, '#6adf9a', 0.25);
    outlined(ctx, () => { ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); }, '#bff0d0', 2.5);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; outlined(ctx, () => { ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.lineTo(Math.cos(a) * 27, Math.sin(a) * 27); }, col, 3); }
    for (let i = 0; i < 8; i++) { const a = t * 1.2 + i * TAU / 8; ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(Math.cos(a) * 24, Math.sin(a) * 24, 1.8, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#3adf8a'; ctx.strokeStyle = '#102a18'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill(); ctx.stroke();
  } else if (style === 3) {
    glow(ctx, 0, 0, 30, '#ffd86a', 0.22);
    ctx.rotate(t * 0.6);
    outlined(ctx, () => { ctx.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * TAU / 8 + TAU / 16; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 22, Math.sin(a) * 22); } }, col, 2.5);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8, broken = (i * 5) % 3 === 0;
      ctx.save(); ctx.rotate(a);
      outlined(ctx, () => { ctx.beginPath(); if (broken) { ctx.moveTo(-5, -28); ctx.lineTo(-1.5, -28); ctx.moveTo(1.5, -28); ctx.lineTo(5, -28); } else { ctx.moveTo(-5, -28); ctx.lineTo(5, -28); } }, '#ffe08a', 2.5);
      ctx.restore();
    }
    ctx.rotate(-t * 0.6);
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#2a1404'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill(); ctx.stroke();
  } else if (style === 4) {
    const p = 1 + 0.18 * Math.sin(t * 6), d = 22 * p;
    glow(ctx, 0, 0, 26, col, 0.2);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      ctx.save(); ctx.rotate(a); ctx.translate(d, 0);
      ctx.fillStyle = col; ctx.strokeStyle = '#140a18'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(4, -7); ctx.lineTo(1, 0); ctx.lineTo(4, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    outlined(ctx, () => { ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); }, '#ffe9a0', 2);
  } else if (style === 5) {
    const pu = 0.5 + 0.5 * Math.sin(t * 4);
    glow(ctx, 0, 0, 30 + pu * 6, '#ff5a4a', 0.25 + 0.15 * pu);
    outlined(ctx, () => { ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); }, '#ffd27a', 2.5);
    outlined(ctx, () => { ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); }, col, 2);
    ctx.save(); ctx.rotate(t * 1.5 + Math.PI / 4);
    ctx.fillStyle = '#c8302a'; ctx.strokeStyle = '#2a0806'; ctx.lineWidth = 2; ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14);
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 1.5; ctx.strokeRect(-4, -4, 8, 8);
    ctx.restore();
  } else {   // 1 Twin Arcs (PvP original)
    const sp = t * 2;
    ctx.lineWidth = 3; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, 18, sp, sp + 1.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 18, sp + Math.PI, sp + Math.PI + 1.2); ctx.stroke();
    ctx.fillStyle = '#ffe9a0'; ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, 0); ctx.lineTo(0, 7); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

/** The player's chosen reticle (settings.reticle, Options > Aim Reticle); default 3 Bagua (user 2026-10-30). */
export function reticleStyle(game) { const n = +(game && game.settings && game.settings.reticle); return RETICLE_STYLES.includes(n) ? n : 3; }
