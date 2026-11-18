// HUD banners & overlays (HUD agent): top-center "SURVIVE!" plate + timer, boss HP bar (portrait, serif name,
// ghost trail, phase pips), boss intro name card, center announcements ("QUEST START", "WAVE 2"), room end stamp
// ("CLEAR!" / "QUEST FAILED"), off-screen hero / elite / flag arrows, low-HP and Fear vignettes. V2: phase-change
// banners are drawn by hud_daynight.js (announcement kind 'phase').
import { tr, isThai } from '../core/i18n.js';
import { W, H } from '../core/engine.js';
import { text, glow, diamond, roundRect, rgba, arrowMarker, drawSprite } from '../core/render.js';
import { partyColor } from '../core/ui.js';
import { stackRect } from './hud_panels.js';
import { clamp, easeOutBack, easeOutCubic } from '../core/math.js';
import { TAU, clamp01, cached, drawIcon, portrait, heroSprite, vignetteCanvas, vStrip, bandCanvas } from './hud_util.js';
import { drawPhaseBanner, flagColor, flagHold } from './hud_daynight.js';
import { drawDebuffRow } from './hud_debuffs.js';
import { warBanner } from './war_banner.js';

const OUT = '#120a12';

// ------------------------------------------------------------------ SURVIVE plate
function survivePlate() {
  return cached('survivePlate', 460, 110, (g, w, h) => {
    const notch = 34, y0 = 14, y1 = h - 14;
    const path = () => {
      g.beginPath();
      g.moveTo(0, y0); g.lineTo(w, y0); g.lineTo(w - notch, (y0 + y1) / 2); g.lineTo(w, y1); g.lineTo(0, y1); g.lineTo(notch, (y0 + y1) / 2); g.closePath();
    };
    g.lineJoin = 'round';
    path(); g.lineWidth = 10; g.strokeStyle = OUT; g.stroke();
    const grd = g.createLinearGradient(0, y0, 0, y1);
    grd.addColorStop(0, '#f0444a'); grd.addColorStop(0.5, '#c4202c'); grd.addColorStop(1, '#7c0e18');
    g.fillStyle = grd; g.fill();
    g.save(); path(); g.clip();
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(0, y0, w, 8);
    g.strokeStyle = '#f2c14e'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(notch * 0.5, y0 + 8); g.lineTo(w - notch * 0.5, y0 + 8); g.moveTo(notch * 0.5, y1 - 8); g.lineTo(w - notch * 0.5, y1 - 8); g.stroke();
    g.restore();
  });
}
function parseTimer(s) {
  if (typeof s === 'number') return s;
  const m = String(s || '').match(/(\d+):(\d+)/);
  return m ? (+m[1]) * 60 + (+m[2]) : NaN;
}
function drawSurvive(ctx, bn, st, y, T) {
  const t = st.bannerT;
  const k = easeOutBack(clamp01(t / 0.35));
  const plate = survivePlate();
  ctx.save();
  ctx.translate(W / 2, y); ctx.scale(k, k);
  if (plate) ctx.drawImage(plate, -230, -55);
  text(ctx, tr(String(bn.title || 'SURVIVE!').toUpperCase()), 0, -2, { size: 52, gradient: ['#ffffff', '#ffe08a'], stroke: '#3a0408', sw: 9 });
  ctx.restore();
  if (bn.timer != null && bn.timer !== '') {
    const secs = parseTimer(bn.timer);
    const urgent = secs <= 10;
    const ps = urgent ? 1 + 0.1 * Math.sin(T * 12) ** 2 : 1;
    ctx.save(); ctx.translate(W / 2, y + 66); ctx.scale(k * ps, k * ps);
    roundRect(ctx, -84, -26, 168, 52, 14); ctx.fillStyle = 'rgba(10,6,14,0.78)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.stroke();
    drawIcon(ctx, 'hourglass', -56, 0, 38);
    text(ctx, String(bn.timer), 14, 1, { size: 40, color: urgent ? '#ff6a5a' : '#ffffff', sw: 7 });
    ctx.restore();
  }
}

// ------------------------------------------------------------------ boss bar
const BB = { w: 760, h: 20 };
function bossFill(phase2) {
  return vStrip('bossfill' + (phase2 ? 2 : 1), BB.w, BB.h, phase2
    ? [[0, '#ff6a7a'], [0.35, '#d81c3a'], [1, '#6a0618']]
    : [[0, '#ffa04a'], [0.35, '#ee4630'], [1, '#9a141c']]);
}
function drawBossBar(ctx, world, st, y, T, alpha) {
  const b = st.bossRef;
  if (!b) return;
  const bs = st.boss;
  const x0 = W / 2 - BB.w / 2;
  const hpF = clamp01((b.hp > 0 ? b.hp : 0) / (b.maxHp || 1));
  const phase2 = (b.phase || 1) >= 2;
  ctx.save();
  ctx.globalAlpha *= alpha;
  let sx = 0;
  if (bs.flash > 0) sx = (Math.random() - 0.5) * 6 * bs.flash;
  ctx.translate(sx, 0);
  // frame
  roundRect(ctx, x0 - 6, y - 6, BB.w + 12, BB.h + 12, 6); ctx.fillStyle = OUT; ctx.fill();
  roundRect(ctx, x0 - 3, y - 3, BB.w + 6, BB.h + 6, 4); ctx.lineWidth = 2; ctx.strokeStyle = '#5a3a40'; ctx.stroke();
  ctx.fillStyle = '#2a0e14'; ctx.fillRect(x0, y, BB.w, BB.h);
  if (bs.ghost > hpF) { ctx.fillStyle = bs.hold > 0 ? '#fff0d8' : '#ffc890'; ctx.fillRect(x0, y, BB.w * clamp01(bs.ghost), BB.h); }
  const strip = bossFill(phase2);
  const fw = BB.w * hpF;
  if (fw > 0) {
    if (strip) ctx.drawImage(strip, 0, 0, Math.max(1, fw), BB.h, x0, y, fw, BB.h);
    else { ctx.fillStyle = '#e8323a'; ctx.fillRect(x0, y, fw, BB.h); }
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x0, y + 2, fw, 3);
    if (phase2) { ctx.fillStyle = rgba('#ff90a0', 0.12 + 0.12 * Math.sin(T * 7)); ctx.fillRect(x0, y, fw, BB.h); }
  }
  if (bs.flash > 0) { ctx.fillStyle = rgba('#ffffff', bs.flash * 0.6); ctx.fillRect(x0, y, fw, BB.h); }
  // phase-2 threshold marker (V4.2: diamond above the bar only - no tick through the bar)
  diamond(ctx, x0 + BB.w * 0.5, y - 4, 6, phase2 ? '#ff4a5a' : '#d9c7a0', OUT, 2);
  // portrait medallion
  const px = x0 - 34, py = y + BB.h / 2;
  ctx.beginPath(); ctx.arc(px, py, 33, 0, TAU); ctx.fillStyle = OUT; ctx.fill();
  ctx.beginPath(); ctx.arc(px, py, 30, 0, TAU); ctx.fillStyle = phase2 ? '#b0182a' : '#8a2a2a'; ctx.fill();
  ctx.beginPath(); ctx.arc(px, py, 26, 0, TAU); ctx.fillStyle = '#1a0c10'; ctx.fill();
  const pt = portrait((b.sprite || 'bosses/' + (b.type || '')) + '_0', { crop: 0.5, fade: false });
  if (pt) {
    ctx.save(); ctx.beginPath(); ctx.arc(px, py, 26, 0, TAU); ctx.clip();
    ctx.drawImage(pt, px - 34, py - 34, 68, 68);   // centred: eye-locked boss portraits (data/boss_eyes.js)
    ctx.restore();
  } else drawIcon(ctx, 'skull_red', px, py, 36);
  // name + phase pips
  text(ctx, (isThai() && b.def && b.def.th) || b.name || 'Boss', x0 + 8, y - 22, { size: 26, font: 'body', weight: 800, color: '#f8eedc', sw: 5, align: 'left', maxWidth: BB.w - 160 });
  const phases = b.phases || 2;
  for (let i = 0; i < phases; i++) {
    const on = (b.phase || 1) > i;
    diamond(ctx, x0 + BB.w - 10 - (phases - 1 - i) * 24, y - 20, 9, on ? (i ? '#ff4a5a' : '#ffb04a') : '#2a2030', OUT, 3);
  }
  if (phase2) {
    const a = 0.7 + 0.3 * Math.sin(T * 8);
    text(ctx, tr('ENRAGED'), x0 + BB.w - 26 - phases * 24, y - 20, { size: 22, color: '#ff5a5a', sw: 5, align: 'right', alpha: a });
  }
  if (bs.phaseT > 0) glow(ctx, W / 2, y + BB.h / 2, 420, '#ff2040', bs.phaseT * 0.5);
  ctx.restore();
  ctx.save(); ctx.globalAlpha *= alpha;   // outside the hit-shake above: the icons never jiggle
  drawDebuffRow(ctx, b, world.time || 0, x0 + 4, y + BB.h + 30);   // what the boss is suffering now (hud_debuffs.js)
  ctx.restore();
}

// ------------------------------------------------------------------ helper boss bars
// (user 2026-10-29: "มาหลายตัวบอสควรจะมีหลอดเลือดแยก" -> frame A, "แบบ A ตำแหน่งนี้"): every OTHER living boss (march.js boss helpers / enrage
// calls) gets a small framed bar (ui/bossbar_mini.png, assets/src/bossbars/cut_bars.py) under the big bar and its status icons,
// one column at the LEFT under the F1-F4 command buttons (user 2026-10-29: "เอาหลอดบอสที่มาช่วยไปเรียงต่อด้านล่างซ้ายจอ ตรงใต้ f1-f4").
// The frame is drawn over the HP fill and the round portrait. Sizes = frame A (600 px art) x 0.45.
const MB = { w: 270, h: 78.3, sock: [37.2, 42.4, 23.7], slot: [71.2, 36.2, 182.7, 14.5], left: 22, row: 106, top: 168 };   // row: bar + its small status icons
function drawHelperBars(ctx, world, st, T, alpha) {
  const list = (world.enemies || []).filter((e) => e.boss && e !== st.bossRef && !e.dead && !e._killed && e.hp > 0);
  if (!list.length) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  list.slice(0, 6).forEach((b, i) => {
    const x = MB.left, y = MB.top + i * MB.row;
    const hpF = clamp01(b.hp / (b.maxHp || 1)); b._mbGhost = b._mbGhost == null ? hpF : Math.max(hpF, b._mbGhost - 0.004);
    const [sx, sy, sw, sh] = MB.slot, [cx, cy, r] = MB.sock;
    ctx.fillStyle = '#2a0e14'; ctx.fillRect(x + sx, y + sy, sw, sh);
    if (b._mbGhost > hpF) { ctx.fillStyle = '#ffc890'; ctx.fillRect(x + sx, y + sy, sw * b._mbGhost, sh); }
    const strip = bossFill((b.phase || 1) >= 2);
    if (hpF > 0) { if (strip) ctx.drawImage(strip, 0, 0, Math.max(1, BB.w * hpF), BB.h, x + sx, y + sy, sw * hpF, sh); else { ctx.fillStyle = '#e8323a'; ctx.fillRect(x + sx, y + sy, sw * hpF, sh); } }
    ctx.beginPath(); ctx.arc(x + cx, y + cy, r, 0, TAU); ctx.fillStyle = '#1a0c10'; ctx.fill();
    const pt = portrait((b.sprite || 'bosses/' + (b.type || '')) + '_0', { crop: 0.5, fade: false });
    if (pt) { ctx.save(); ctx.beginPath(); ctx.arc(x + cx, y + cy, r, 0, TAU); ctx.clip(); ctx.drawImage(pt, x + cx - r * 1.3, y + cy - r * 1.3, r * 2.6, r * 2.6); ctx.restore(); }
    drawSprite(ctx, 'ui/bossbar_mini', x, y, { w: MB.w, h: MB.h, ax: 0, ay: 0 });
    text(ctx, (b.def && b.def.th) || b.name || 'Boss', x + sx + 4, y + sy - 10, { size: 16, font: 'body', weight: 800, color: '#f8eedc', sw: 4, align: 'left', maxWidth: sw - 8 });
    if ((b.phase || 1) >= 2) glow(ctx, x + cx, y + cy, 46, '#ff2040', 0.25 + 0.15 * Math.sin(T * 8));
    drawDebuffRow(ctx, b, world.time || 0, x + sx, y + MB.h + 10, 24, false);   // its own status icons, small, no names (user: "แสดงสถานะผิดปกติด้วย ใต้หลอดเลือดบอสที่มาช่วย")
  });
  ctx.restore();
}

export function drawTopCenter(ctx, world, st, T, hudA) {
  const o = world.objective;
  let bn = null;
  try { bn = o && o.banner ? o.banner() : null; } catch (e) { bn = null; }
  const bossOn = !!st.bossRef;
  if (bossOn && !world.worldBossHud) { drawBossBar(ctx, world, st, 70, T, st.bossAlpha); drawHelperBars(ctx, world, st, T, st.bossAlpha); }   // World Boss hunt: its own server-HP panel (game/wb_fight.js)
  if (bn) {
    ctx.save(); ctx.globalAlpha *= hudA;
    drawSurvive(ctx, bn, st, bossOn ? 160 : 66, T);
    ctx.restore();
  }
}

// ------------------------------------------------------------------ boss intro card
const INTRO_DUR = 3.3;
export function drawBossCard(ctx, world, st) {
  const t = st.introT;
  if (t < 0 || t > INTRO_DUR || !st.introBoss) return;
  const b = st.introBoss;
  const a = clamp01(t / 0.45) * clamp01((INTRO_DUR - t) / 0.55);
  if (a <= 0) return;
  const cy = 690;
  ctx.save();
  ctx.globalAlpha *= a;
  const sc = cached('introSoft', 512, 128, (g) => {
    const grd = g.createRadialGradient(256, 256, 10, 256, 256, 256);
    grd.addColorStop(0, 'rgba(0,0,0,0.6)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.setTransform(1, 0, 0, 0.25, 0, 0); g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  });
  if (sc) ctx.drawImage(sc, W / 2 - 560, cy - 110, 1120, 280);
  const rise = (1 - easeOutCubic(t / 0.6)) * 18;
  text(ctx, b.name || '', W / 2, cy + rise, { size: 72, font: 'body', weight: 800, color: '#fbf4e6', stroke: '#140a10', sw: 5, shadow: true });
  const lw = 310 * easeOutCubic(clamp01((t - 0.15) / 0.6));
  const line = bandCanvas('introLine', 620, 4, [[0, 'rgba(230,190,110,0)'], [0.5, 'rgba(240,205,130,1)'], [1, 'rgba(230,190,110,0)']]);
  if (line && lw > 2) ctx.drawImage(line, W / 2 - lw, cy + 48, lw * 2, 3);
  diamond(ctx, W / 2, cy + 49, 8 * clamp01((t - 0.2) / 0.3), '#f0cd82', '#2a1806', 2);
  const sub = (b.def && b.def.subtitle) || b.subtitle || (world.node && world.node.title) || '';
  text(ctx, tr(sub), W / 2, cy + 86, { size: 32, font: 'body', weight: 700, italic: true, color: '#e9d8ae', stroke: '#140a10', sw: 4, alpha: clamp01((t - 0.35) / 0.4) });
  ctx.restore();
}

// ------------------------------------------------------------------ announcements
export function drawAnnouncement(ctx, world, st) {
  const an = st.ann;
  if (!an || (world.letterbox || 0) > 0.3) return;
  const t = an.t, dur = an.dur;
  const out = clamp01((dur - t) / 0.35);
  if (an.kind === 'phase') { drawPhaseBanner(ctx, an); return; }
  ctx.save();
  ctx.globalAlpha *= out;
  ctx.translate(W / 2, 290);
  // the war ribbon (game/war_banner.js): crimson = a battle opens, black = the deciding fight / more foes, jade = a battle won
  const str = an.kind === 'quest' ? tr('TO BATTLE!') : tr(an.text);
  const tone = /^(FINAL|BOSS|MIGHTY|SURVIVE|DECISIVE|REINFORCEMENTS|LAST CHARGE)/.test(an.text) ? 'danger' : /WON$|CLEAR!?$/.test(an.text) ? 'win' : 'war';
  warBanner(ctx, str, t, { tone, size: 72 });
  ctx.restore();
}

// ------------------------------------------------------------------ room end stamp
export function drawEndBanner(ctx, world, st) {
  if (!world.over) return;
  const t = world.overT || 0;
  const win = world.result === 'win';
  const a = clamp01(t / 0.18);
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = win ? 'rgba(10,6,14,0.45)' : 'rgba(30,0,6,0.6)';
  const bh = 230 * easeOutCubic(clamp01(t / 0.3));
  ctx.fillRect(0, H / 2 - bh / 2, W, bh);
  ctx.translate(W / 2, H / 2);
  const o = world.objective;
  const sub = win ? ((o && o.title) || '') : 'The army has fallen...';
  warBanner(ctx, tr(win ? 'VICTORY!' : 'DEFEATED'), t, { tone: win ? 'win' : 'fail', size: 104, sub: sub ? tr(sub) : null });
  ctx.restore();
}

// ------------------------------------------------------------------ off-screen indicators
function toScreenX(cam, x) { return (x - cam.x + (cam.sx || 0) + (cam.kickX || 0)) * (cam.zoom || 1) + W / 2; }
function toScreenY(cam, y) { return (y - cam.y + (cam.sy || 0) + (cam.kickY || 0)) * (cam.zoom || 1) + H / 2; }
const EDGE = { l: 130, r: W - 70, t: 70, b: H - 190 };
function edgePoint(sx, sy) {
  // intersect the ray from screen center toward (sx, sy) with the inset rect
  const cx = W / 2, cy = (EDGE.t + EDGE.b) / 2;
  const dx = sx - cx, dy = sy - cy;
  let k = Infinity;
  if (dx > 0) k = Math.min(k, (EDGE.r - cx) / dx); else if (dx < 0) k = Math.min(k, (EDGE.l - cx) / dx);
  if (dy > 0) k = Math.min(k, (EDGE.b - cy) / dy); else if (dy < 0) k = Math.min(k, (EDGE.t - cy) / dy);
  if (!isFinite(k)) k = 0;
  let x = cx + dx * k, y = cy + dy * k;
  // keep clear of the top-left dial stack and the top-right quest tracker
  const sx1 = ROW ? Math.max(360, ROW.x1 + 40) : 470, sy1 = ROW ? Math.min(H - 20, ROW.bottom + 30) : 700;
  if (x < sx1 && y < sy1) { if (sy1 >= H - 40 || (dy < 0 && Math.abs(dx) < Math.abs(dy) * 2.5)) x = sx1; else y = sy1; }   // V5.2 left hero stack (H1..Hn)
  if (x > W - 280 && y > 800) { if (dy > 0 && Math.abs(dx) < Math.abs(dy) * 2.5) x = W - 280; else y = 800; } // phase pill
  if (x > W - 480 && y < TR_BOTTOM) { if (dy < 0 && Math.abs(dx) < Math.abs(dy) * 2.5) x = W - 480; else y = TR_BOTTOM; }   // minimap + quest tracker
  return [x, y, Math.atan2(dy, dx)];
}
function flagArrow(ctx, a, cam, T, i) {
  const sx = toScreenX(cam, a.x), sy = toScreenY(cam, a.y - 60);
  if (sx > 30 && sx < W - 30 && sy > 30 && sy < H - 30) return;
  const [x, y, ang] = edgePoint(sx, sy);
  const hold = flagHold(a);
  const danger = !!a.lit && hold != null && hold < 0.5;
  const blink = danger ? 0.5 + 0.5 * Math.sin(T * 10 + i) : 0;
  const ring = danger ? (blink > 0.5 ? '#ff4a4a' : flagColor(a)) : '#efe6d2';
  const k = 1 + 0.07 * Math.sin(T * 5 + i * 1.3) + (danger ? 0.08 * blink : 0);
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.save(); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(44, 0); ctx.lineTo(22, -15); ctx.lineTo(22, 15); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = ring; ctx.fill();
  ctx.restore();
  if (danger) glow(ctx, 0, 0, 46, '#ff3040', 0.25 + 0.3 * blink);
  ctx.beginPath(); ctx.arc(0, 0, 27, 0, TAU); ctx.fillStyle = OUT; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fillStyle = ring; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fillStyle = a.lit ? '#3a2410' : '#2a2430'; ctx.fill();
  drawIcon(ctx, 'node_flag', 1, -1, 32, a.lit ? 1 : 0.92);
  if (hold != null && a.lit) {
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + TAU * hold);
    ctx.lineWidth = 4; ctx.strokeStyle = danger ? '#ff6a5a' : '#ffe08a'; ctx.stroke();
    ctx.lineCap = 'butt';
  }
  ctx.restore();
}

let ROW = null;   // V5.2 left hero stack rect (H1..Hn) for edgePoint (set per frame)
let TR_BOTTOM = 290;   // bottom of the top-right minimap + quest tracker block (set per frame)
export function drawOffscreen(ctx, world, T, st) {
  const cam = world.camera;
  if (!cam) return;
  ROW = stackRect(world);
  TR_BOTTOM = Math.max(290, ((st && st.questBottom) || 0) + 40);
  // V2 flags: neutral flags to capture in Flag Capture rooms; captured flags that are being torn down anywhere
  const o = world.objective;
  const flagQuest = !!o && !o.complete && (o.type === 'altar' || o.type === 'flag' || o.type === 'flags');
  const al = world.altars || [];
  for (let i = 0; i < al.length; i++) {
    const a = al[i];
    if (!a || a.dead) continue;
    const hold = flagHold(a);
    if ((flagQuest && !a.lit && (a.quest || !al.some((q) => q && q.quest))) || (a.lit && hold != null && hold < 0.5)) flagArrow(ctx, a, cam, T, i);
  }
  for (const p of world.players || []) {
    if (!p || p.dead) continue;
    const sx = toScreenX(cam, p.x), sy = toScreenY(cam, p.y - 50);
    if (sx > 20 && sx < W - 20 && sy > 20 && sy < H - 20) continue;
    const [x, y, ang] = edgePoint(sx, sy);
    const col = p.color || partyColor(p.colorIdx != null ? p.colorIdx : p.slot || 0);
    ctx.save(); ctx.translate(x, y);
    // arrow tip pointing outward
    ctx.save(); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(48, 0); ctx.lineTo(24, -17); ctx.lineTo(24, 17); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = OUT; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fillStyle = OUT; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, TAU); ctx.fillStyle = col; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 23, 0, TAU); ctx.fillStyle = '#1a1220'; ctx.fill();
    const pt = portrait(heroSprite(p) + '_0', { grey: !!p.downed });
    if (pt) { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 23, 0, TAU); ctx.clip(); ctx.drawImage(pt, -30, -24, 60, 60); ctx.restore(); }
    if (p.downed) drawIcon(ctx, 'skull', 0, 0, 30 * (1 + 0.1 * Math.sin(T * 8)));
    ctx.restore();
  }
  let n = 0;
  const foes = world.enemies || [];
  for (let i = 0; i < foes.length && n < 10; i++) {
    const e = foes[i];
    if (!e || e._killed || e.dead || !(e.elite || e.boss)) continue;
    const sx = toScreenX(cam, e.x), sy = toScreenY(cam, e.y - 40);
    if (sx > 0 && sx < W && sy > 0 && sy < H) continue;
    n++;
    const [x, y, ang] = edgePoint(sx, sy);
    const s = (e.boss ? 22 : 16) * (1 + 0.12 * Math.sin(T * 8 + i));
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang - Math.PI / 2);
    arrowMarker(ctx, 0, 0, s, '#ff3b3b');
    ctx.restore();
  }
}

// ------------------------------------------------------------------ vignettes
export function drawVignettes(ctx, world, T) {
  const ps = world.players || [];
  let humans = 0, low = 0, fear = 0, dread = 0;
  for (const p of ps) if (p && !p.isBot) humans++;
  for (const p of ps) {
    if (!p || p.downed || p.dead || (humans && p.isBot)) continue;
    const f = (p.hp || 0) / (p.maxHp || 1);
    if (f < 0.3) low = Math.max(low, 1 - f / 0.3);
    if (p.fear) fear = 1; else if (p.dread) dread = 1;
  }
  if (low > 0) {
    const v = vignetteCanvas('#d0101e');
    const a = (0.16 + 0.34 * low) * (0.55 + 0.45 * Math.sin(T * 7) ** 2);
    if (v) { const g0 = ctx.globalAlpha; ctx.globalAlpha = g0 * clamp(a, 0, 1); ctx.drawImage(v, 0, 0, W, H); ctx.globalAlpha = g0; }
  }
  if (fear || dread) {
    const v = vignetteCanvas('#6a1ab0');
    const a = fear ? 0.42 + 0.18 * Math.sin(T * 4.5) : 0.2;
    if (v) { const g0 = ctx.globalAlpha; ctx.globalAlpha = g0 * clamp(a, 0, 1); ctx.drawImage(v, 0, 0, W, H); ctx.globalAlpha = g0; }
  }
}
