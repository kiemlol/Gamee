// WAR BANNER (user 2026-11-01: "เปลี่ยนข้อความใหม่ เวลาเข้าสเตท เปลี่ยนสี เปลี่ยนคำพูดเดิมทั้งหมด มันเหมือนเกมเก่า แก้ไขปรับแบบใหม่ในฉากสู้"): the battle-scene notices
// (hud_banners.js announcements + end stamp) as a Three Kingdoms war ribbon that unrolls from the centre: ink-and-lacquer band with rough brush ends, gold hairlines, cream lettering.
// No art files, no bounce, no rays, no sparkles. Tones: war = crimson, danger = black with a red edge, win = jade, fail = ash. fx.js _sticker uses warTag for the small pops.
import { text, measure, roundRect, rgba, shade } from '../core/render.js';
import { easeOutCubic } from '../core/math.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const WAR_TONES = {
  war: { top: '#8f1d24', bot: '#4e0d14', edge: '#e7c37a', ink: '#fbf0d6' },
  danger: { top: '#231014', bot: '#0d0608', edge: '#d8423c', ink: '#ffdcb8' },
  win: { top: '#17695a', bot: '#0b3a32', edge: '#f0cf85', ink: '#fff6dc' },
  fail: { top: '#3b363a', bot: '#1a181b', edge: '#8e8680', ink: '#e6dfd6' },
};
/** The rough brush-stroke band, half width hw, half height hh, centred on 0,0 (a fixed wobble, so it never flickers). */
function bandPath(ctx, hw, hh) {
  const jag = [0.0, 0.5, 0.18, 0.72, 0.3, 0.9, 0.12];
  ctx.beginPath();
  ctx.moveTo(-hw, -hh);
  ctx.lineTo(hw, -hh);
  jag.forEach((j, i) => ctx.lineTo(hw + j * hh * 0.55, -hh + (2 * hh * (i + 0.5)) / jag.length));
  ctx.lineTo(hw, hh);
  ctx.lineTo(-hw, hh);
  jag.forEach((j, i) => ctx.lineTo(-hw - j * hh * 0.55, hh - (2 * hh * (i + 0.5)) / jag.length));
  ctx.closePath();
}
/** One ribbon at the current origin. t = seconds since it appeared. */
export function warBanner(ctx, str, t, { tone = 'war', size = 74, sub = null } = {}) {
  const T = WAR_TONES[tone] || WAR_TONES.war;
  const tw = measure(ctx, str, size, 'body', 800) || String(str).length * size * 0.55;
  const hw = tw / 2 + size * 1.05, hh = size * 0.78;
  const open = easeOutCubic(clamp01(t / 0.28));
  ctx.save();
  ctx.save();
  ctx.beginPath(); ctx.rect(-(hw + hh) * open, -hh * 2, (hw + hh) * 2 * open, hh * 4); ctx.clip();
  ctx.save(); ctx.translate(0, 7); bandPath(ctx, hw, hh); ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fill(); ctx.restore();
  bandPath(ctx, hw, hh);
  const g = ctx.createLinearGradient(0, -hh, 0, hh);
  g.addColorStop(0, T.top); g.addColorStop(1, T.bot);
  ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = T.edge;
  ctx.fillRect(-hw, -hh + 7, hw * 2, 3); ctx.fillRect(-hw, hh - 10, hw * 2, 3);
  ctx.fillStyle = rgba(T.edge, 0.45);
  ctx.fillRect(-hw, -hh + 14, hw * 2, 1.5); ctx.fillRect(-hw, hh - 15, hw * 2, 1.5);
  for (const sx of [-1, 1]) {   // a little seal-diamond at each end of the lettering
    const dx = sx * (tw / 2 + size * 0.55), r = size * 0.13;
    ctx.beginPath(); ctx.moveTo(dx, -r); ctx.lineTo(dx + r, 0); ctx.lineTo(dx, r); ctx.lineTo(dx - r, 0); ctx.closePath();
    ctx.fillStyle = T.edge; ctx.fill();
  }
  ctx.restore();
  const a = clamp01((t - 0.12) / 0.22);
  if (a > 0) text(ctx, str, 0, (1 - a) * 8, { size, font: 'body', weight: 800, color: T.ink, stroke: shade(T.bot, -0.45), sw: size * 0.09, alpha: a });
  if (sub) text(ctx, sub, 0, hh + 36, { size: 30, font: 'body', weight: 700, color: '#f2e6c8', stroke: '#160d0a', sw: 5, alpha: clamp01((t - 0.3) / 0.3) });
  ctx.restore();
}
/** Small notice over a fighter (fx.js sticker): a slim lacquer tag with an accent edge, accent = the colour the caller asked for. */
export function warTag(ctx, str, color, w) {
  const size = 40, hw = w / 2 + 24, hh = 34;
  roundRect(ctx, -hw, -hh + 4, hw * 2, hh * 2, 8); ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fill();
  roundRect(ctx, -hw, -hh, hw * 2, hh * 2, 8); ctx.fillStyle = '#21100f'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(color, 0.9); ctx.stroke();
  ctx.fillStyle = color; ctx.fillRect(-hw + 7, -hh + 10, 5, hh * 2 - 20); ctx.fillRect(hw - 12, -hh + 10, 5, hh * 2 - 20);
  return size;
}
