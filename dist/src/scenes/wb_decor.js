// WORLD BOSS decoration kit (user 2026-10-21: "ตกแต่งให้สวยหน่อย"): code-drawn ornaments shared by the World Boss screens
// (scenes/world_boss.js), the hunt HUD (game/wb_fight.js) and the Notice Board WORLD BOSS tab (scenes/leaderboard.js).
// Style = the World Boss badge (icons/hub/worldboss_v1): deep crimson, gold rims, bone / fang corner ornaments; each
// beast's element colour (its biome) tints the backdrop, the pedestal aura and the motes. Everything is cosmetic and
// time-driven (no Math.random: same picture every frame / still).
import { W, H } from '../core/engine.js';
import { assets } from '../core/assets.js';
import { text, glow, roundRect, drawCover, drawSprite, vignette, rgba } from '../core/render.js';
import { BOSSES } from '../data/enemies.js';

export const WB_ICONS = { badge: 'icons/hub/worldboss_v1', calendar: 'icons/hub/wb_calendar_v1', board: 'icons/hub/wb_board_v1' };
export const ELEMENT = {   // biome -> {col (element colour), name}
  forest: { col: '#7fe07a', name: 'Wood' }, snow: { col: '#9ad8ff', name: 'Storm' }, sky: { col: '#7fe8d8', name: 'Sky' }, castle: { col: '#f0e0b0', name: 'Metal' },
  crystal: { col: '#9ab8ff', name: 'Water' }, volcano: { col: '#ff8a4a', name: 'Fire' }, mire: { col: '#d89aff', name: 'Dream' }, desert: { col: '#ffcf5a', name: 'Sun' },
};
// THE ROUND FACE OF A WORLD BOSS (user 2026-11-04: "ให้เช็กที่ดวงตา ตัวมันไม่เท่ากันอีกแล้ว"): eye middle x, y (share of the idle sprite) + the gap between the eyes (share of its height), checked close up in assets/src/wb_faces/face_check.py -> docs/wb_faces/check.png. Every face: the eyes on the same line, the same gap apart.
const WB_FACE = { panda_sage: [0.5479, 0.3328, 0.0876], thunder_qilin: [0.7786, 0.3995, 0.0977], jade_dragon: [0.7386, 0.3953, 0.0988], white_tiger: [0.6217, 0.3587, 0.0807], black_tortoise: [0.8096, 0.5355, 0.0946], vermilion_phoenix: [0.7083, 0.4424, 0.0994],
  lotus_koi: [0.7271, 0.4068, 0.1306], dream_baku: [0.5667, 0.3981, 0.1064], lion_dog: [0.6979, 0.4214, 0.1009], scarab_pharaoh: [0.6647, 0.3978, 0.0833], cloud_whale: [0.7292, 0.5647, 0.1489], star_jelly: [0.6708, 0.4271, 0.1501] };
/** Draws the boss's face inside the current clip, a circle of radius r at (cx, cy). */
export function wbFace(ctx, bossId, cx, cy, r) {
  const id = 'bosses/' + bossId + '_0', F = WB_FACE[bossId];
  if (!assets.has(id)) return;
  if (F) drawSprite(ctx, id, cx, cy - r * 0.13, { ax: F[0], ay: F[1], h: (r * 0.5) / F[2], raw: true });
  else drawSprite(ctx, id, cx + 4, cy + r * 1.6, { h: r * 3.2 });
}
export const elementOf = (bossId) => ELEMENT[(BOSSES[bossId] || {}).biome] || ELEMENT.forest;
const GOLD = '#e8b44a', GOLD_HI = '#ffe08a', CRIMSON = '#8a1a26', CRIMSON_DK = '#3a0810';
const fract = (x) => x - Math.floor(x);
const hash = (i) => fract(Math.sin(i * 127.1 + 311.7) * 43758.5453);

/** Painted backdrop: the beast's boss arena + dark gradient + element-colour glow + vignette + drifting embers. */
export function wbBackdrop(ctx, bossId, t, dark = 0.55) {
  const biome = (BOSSES[bossId] || {}).biome || 'forest', el = elementOf(bossId);
  ctx.fillStyle = '#0b0610'; ctx.fillRect(0, 0, W, H);
  // the World Boss lobby painting (user 2026-11-06: "หน้า ui ของ World Boss ให้เปลี่ยน", tools/wb_scene); the beast's arena only as a fallback
  const bg = assets.has('bg/wb_lobby') ? 'bg/wb_lobby' : 'bg/boss_' + biome;
  if (assets.has(bg)) drawCover(ctx, bg, 0, 0, W, H, { zoom: 1.06 + Math.sin(t * 0.08) * 0.01 });
  let g = null;
  try { g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, rgba('#12060c', dark + 0.15)); g.addColorStop(0.45, rgba('#0a0612', dark - 0.05)); g.addColorStop(1, rgba('#12040a', dark + 0.25)); } catch (e) { g = rgba('#0a0612', dark); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  glow(ctx, W * 0.26, H * 0.55, 620, el.col, 0.16 + Math.sin(t * 1.3) * 0.03);
  glow(ctx, W * 0.5, -60, 700, '#ff4a3a', 0.12);
  // drifting embers in the element colour
  for (let i = 0; i < 34; i++) {
    const sp = 18 + hash(i) * 40, x = (hash(i + 7) * W + Math.sin(t * 0.6 + i) * 30) % W, y = H - fract(hash(i + 3) + (t * sp) / H) * (H + 40);
    const a = 0.25 + 0.5 * fract(hash(i + 11) + t * 0.3);
    ctx.globalAlpha = a * (0.5 + 0.5 * Math.sin(t * 3 + i));
    ctx.fillStyle = i % 3 ? el.col : '#ffcf8a';
    ctx.beginPath(); ctx.arc(x, y, 1.6 + hash(i + 5) * 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  vignette(ctx, 0.6);
}
/** One corner ornament (gold diamond + two bone fangs), rotated to the corner. */
function cornerOrn(ctx, x, y, rot, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.fillStyle = '#f2ead8'; ctx.strokeStyle = '#2a0a08'; ctx.lineWidth = 2;
  for (const [dx, dy, r] of [[16, -2, -0.15], [-2, 16, 1.72]]) {   // fangs along both edges
    ctx.save(); ctx.translate(dx, dy); ctx.rotate(r);
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.quadraticCurveTo(14, -3, 22, 4); ctx.quadraticCurveTo(10, 4, 0, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(11, 0); ctx.lineTo(0, 11); ctx.lineTo(-11, 0); ctx.closePath();
  ctx.fillStyle = GOLD; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fillStyle = '#d0202a'; ctx.fill();
  ctx.restore();
}
/** Ornate frame: dark crimson gradient body, gold rim, inner crimson line, fang corners. opts {fill, rim, r, alpha, corners, glowCol} */
export function ornateFrame(ctx, x, y, w, h, opts = {}) {
  const r = opts.r != null ? opts.r : 18;
  ctx.save();
  if (opts.glowCol) glow(ctx, x + w / 2, y + h / 2, Math.max(w, h) * 0.6, opts.glowCol, opts.glowA || 0.18);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, x + 4, y + 7, w, h, r); ctx.fill();
  let g = null;
  try { g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, opts.top || 'rgba(58,16,24,0.94)'); g.addColorStop(1, opts.bottom || 'rgba(20,6,12,0.95)'); } catch (e) { g = 'rgba(40,10,18,0.94)'; }
  ctx.fillStyle = opts.fill || g; roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = opts.rim || GOLD; ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = opts.inner || 'rgba(255,120,110,0.45)'; roundRect(ctx, x + 6, y + 6, w - 12, h - 12, Math.max(4, r - 6)); ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,230,160,0.35)'; ctx.beginPath(); ctx.moveTo(x + r, y + 2.5); ctx.lineTo(x + w - r, y + 2.5); ctx.stroke();   // top highlight
  if (opts.corners !== false) {
    const k = Math.min(1, Math.min(w, h) / 90);
    cornerOrn(ctx, x + 4, y + 4, 0, k); cornerOrn(ctx, x + w - 4, y + 4, Math.PI / 2, k);
    cornerOrn(ctx, x + w - 4, y + h - 4, Math.PI, k); cornerOrn(ctx, x + 4, y + h - 4, -Math.PI / 2, k);
  }
  ctx.restore();
}
/** Glowing stone pedestal + rune ring under the boss portrait. */
export function pedestal(ctx, cx, cy, w, col, t) {
  ctx.save();
  glow(ctx, cx, cy - 20, w * 0.9, col, 0.32 + Math.sin(t * 2) * 0.05);
  ctx.fillStyle = '#2a2230'; ctx.beginPath(); ctx.ellipse(cx, cy + 22, w * 0.52, w * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a3e52'; ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.5, w * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a3e52'; ctx.fillRect(cx - w * 0.5, cy, w, 22);
  ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.5, w * 0.12, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.globalAlpha = 0.85;
  ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.38, w * 0.085, 0, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {   // rotating rune dots
    const a = t * 0.6 + (i / 12) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? col : GOLD_HI;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * w * 0.44, cy + Math.sin(a) * w * 0.105, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
/** Aura motes rising around the boss in its element colour. */
export function auraMotes(ctx, cx, cy, r, col, t, n = 26) {
  ctx.save();
  for (let i = 0; i < n; i++) {
    const ph = fract(hash(i) + t * (0.12 + hash(i + 9) * 0.1)), a = hash(i + 2) * Math.PI * 2 + t * 0.4;
    const x = cx + Math.cos(a) * r * (0.5 + hash(i + 4) * 0.6), y = cy - ph * r * 1.6;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.85;
    glow(ctx, x, y, 14, col, 0.5);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
/** HP bar with gradient fill, top highlight and a shine sweep. */
export function shinyBar(ctx, x, y, w, h, frac, col, t, opts = {}) {
  const f = Math.max(0, Math.min(1, frac)), r = h / 2;
  ctx.save();
  ctx.fillStyle = opts.back || '#1a0a10'; roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(232,180,74,0.8)'; ctx.stroke();
  if (f > 0) {
    const fw = Math.max(h, w * f);
    let g = null;
    try { g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, opts.hi || '#9affc8'); g.addColorStop(0.45, col); g.addColorStop(1, opts.lo || '#1a7a4a'); } catch (e) { g = col; }
    ctx.fillStyle = g; roundRect(ctx, x + 2, y + 2, fw - 4, h - 4, r - 2); ctx.fill();
    ctx.save(); ctx.beginPath(); roundRect(ctx, x + 2, y + 2, fw - 4, h - 4, r - 2); ctx.clip();
    const sx = x + fract(t * 0.35) * (w + 200) - 100;   // shine sweep
    let sg = null;
    try { sg = ctx.createLinearGradient(sx - 60, 0, sx + 60, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.45)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); } catch (e) { sg = 'rgba(255,255,255,0.2)'; }
    ctx.fillStyle = sg; ctx.fillRect(sx - 60, y, 120, h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x, y + 3, fw, h * 0.22);
    ctx.restore();
  }
  ctx.restore();
}
/** Phase marker on a bar: a small badge icon (skull = FRENZY, diamond = P2) + label under it. */
export function phaseMarker(ctx, x, y, h, label, kind) {
  ctx.save();
  ctx.fillStyle = 'rgba(255,233,160,0.9)'; ctx.fillRect(x - 1.5, y - 4, 3, h + 8);
  const cy = y + h + 16;
  if (kind === 'frenzy') {
    ctx.beginPath(); ctx.arc(x, cy, 10, 0, Math.PI * 2); ctx.fillStyle = '#c0202a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = GOLD_HI; ctx.stroke();
    ctx.fillStyle = '#f2ead8'; ctx.beginPath(); ctx.arc(x, cy - 1, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(x - 3, cy + 2, 6, 4);
    ctx.fillStyle = '#c0202a'; ctx.fillRect(x - 3, cy - 2, 2, 2); ctx.fillRect(x + 1, cy - 2, 2, 2);
  } else {
    ctx.beginPath(); ctx.moveTo(x, cy - 10); ctx.lineTo(x + 9, cy); ctx.lineTo(x, cy + 10); ctx.lineTo(x - 9, cy); ctx.closePath();
    ctx.fillStyle = '#ffb04a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#3a1406'; ctx.stroke();
  }
  text(ctx, label, x + 14, cy + 1, { size: 15, color: '#ffe9a0', stroke: '#0a0610', sw: 3, align: 'left' });
  ctx.restore();
}
/** Gold / silver / bronze medal with a ribbon (ranks 1-3); other ranks = a plain number. */
export function medal(ctx, x, y, rank, r = 15) {
  const C = [['#ffd23f', '#a06a06'], ['#e2e8f0', '#6a7280'], ['#e09a5a', '#7a3e10']][rank - 1];
  if (!C) { text(ctx, String(rank), x, y, { size: r * 1.5, color: '#5a3a1c', sw: 0 }); return; }
  ctx.save();
  ctx.fillStyle = rank === 1 ? '#c0202a' : rank === 2 ? '#2a5aa0' : '#2e7a3a';
  ctx.beginPath(); ctx.moveTo(x - r * 0.8, y - r * 1.6); ctx.lineTo(x - r * 0.2, y - r * 0.4); ctx.lineTo(x + r * 0.2, y - r * 0.4); ctx.lineTo(x + r * 0.8, y - r * 1.6); ctx.closePath(); ctx.fill();
  glow(ctx, x, y, r * 2.2, C[0], 0.35);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = C[0]; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = C[1]; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.7, 0, Math.PI * 2); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke();
  text(ctx, String(rank), x, y + 1, { size: r * 1.15, color: '#fff', stroke: C[1], sw: 3 });
  ctx.restore();
}
/** Draw an icon (atlas id) fitted in `size`, or false when the art is missing. */
export function iconArt(ctx, id, x, y, size) {
  if (!id || !assets.has(id)) return false;
  const img = assets.img(id), k = size / Math.max(img.width || 1, img.height || 1);
  ctx.drawImage(img, x - (img.width * k) / 2, y - (img.height * k) / 2, img.width * k, img.height * k);
  return true;
}
/** Ornate nav button: icon medallion on the left, label, key cap. -> nothing (hit-test with the rect). */
export function navButton(ctx, r, iconId, label, key, hot, fallback = 'scroll') {
  ornateFrame(ctx, r.x, r.y, r.w, r.h, { r: r.h / 2, corners: false, top: hot ? 'rgba(120,36,40,0.96)' : 'rgba(70,20,26,0.94)', glowCol: hot ? '#ffcf70' : null, glowA: 0.25 });
  const ix = r.x + r.h * 0.55, iy = r.y + r.h / 2;
  if (!iconArt(ctx, iconId, ix, iy, r.h * 1.25)) {
    ctx.beginPath(); ctx.arc(ix, iy, r.h * 0.42, 0, Math.PI * 2); ctx.fillStyle = CRIMSON; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = GOLD; ctx.stroke();
    text(ctx, fallback === 'trophy' ? '★' : '≡', ix, iy + 1, { size: r.h * 0.5, color: GOLD_HI, sw: 0 });
  }
  text(ctx, label, r.x + r.h * 1.3, iy + 1, { size: 22, color: '#fff2dc', stroke: '#1a0608', sw: 3, align: 'left', maxWidth: r.w - r.h * 1.3 - 44 });
  if (key) {
    const kx = r.x + r.w - 26;
    ctx.fillStyle = '#1a1020'; roundRect(ctx, kx - 14, iy - 14, 28, 28, 6); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = GOLD; ctx.stroke();
    text(ctx, key, kx, iy + 1, { size: 16, color: '#fff', sw: 0 });
  }
}
/** Element badge (calendar cards): coloured disc with the element name. */
export function elementBadge(ctx, x, y, biome) {
  const el = ELEMENT[biome] || ELEMENT.forest;
  ctx.save();
  ctx.fillStyle = 'rgba(10,6,12,0.85)'; roundRect(ctx, x - 4, y - 13, 96, 26, 13); ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = el.col; ctx.stroke();
  glow(ctx, x + 10, y, 16, el.col, 0.5);
  ctx.beginPath(); ctx.arc(x + 10, y, 7, 0, Math.PI * 2); ctx.fillStyle = el.col; ctx.fill();
  text(ctx, el.name.toUpperCase(), x + 22, y + 1, { size: 14, color: el.col, sw: 0, align: 'left' });
  ctx.restore();
}
export { CRIMSON, CRIMSON_DK, GOLD, GOLD_HI, drawSprite };
