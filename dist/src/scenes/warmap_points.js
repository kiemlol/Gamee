// WAR MAP: the tower (หอสัญญาณ) and village pins / parchment panels, the station picker and the region-2 story beat (user 2026-10-31).
// Drawn by scenes/warmap.js; logic: game/wp_play.js (towers: online server or the save), game/villages.js (village requests / goodwill).
import { W, H } from '../core/engine.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, button, roundRect, wrapText } from '../core/render.js';
import { heroBadge } from '../core/ui.js';
import { clamp, easeOutBack } from '../core/math.js';
import { ALL_ENEMIES } from '../data/enemies.js';
import { HEROES } from '../data/heroes.js';
import { YT_MATS } from '../data/yt_items.js';
import { itemName } from '../data/items.js';
import { activeProfile, armyOf, canAdventure, staminaNextMs, fmtCountdown } from '../game/profile.js';
import { countOf } from '../game/inventory.js';
import { WAR_POINTS, wpRules, rulesOf, pointWord, foodOf, FOOD_TH, guardStrength, guardKind, claimInfo, isShielded, wpLocal } from '../game/war_points.js';
import { VILLAGES, placeWord, V_PERKS, V_MAX, villageOf, requestsOf, requestSilver, vRules, vProgress, giftOf, claimGift, deliverRequest } from '../game/villages.js';
import { WP, isMine, heroName, stationCandidates, wpStation, wpRecall, guardWave, villageLevel } from '../game/wp_play.js';
import { armyParty, startMarch } from '../game/march.js';
import { itemTile } from './hub_ui.js';
import { spriteInBox } from './codex_text.js';
import { chunky, ink, icon, INK, INK_SOFT } from './screens_ui.js';

const PX = 1250, PY = 120, PW = 640, PH = 880, PIN_R = 30;
const thItem = (id) => (YT_MATS[id] && YT_MATS[id].th) || itemName(id);
/** ms -> 'H:MM:SS' (or 'MM:SS' under an hour). */
export function wpFmt(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, p = (v) => String(v).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`;
}
/** A panel button (registered for the click: sc.pbtns). */
function pbtn(ctx, sc, label, cx, cy, w, h, fn, o = {}) {
  const on = !!fn && !o.off;
  button(ctx, label, cx, cy, w, h, { selected: on && !!o.main, color: on ? (o.color || '#b8281e') : '#5a4a48', size: o.size || 30 });
  sc.pbtns.push({ x: cx - w / 2, y: cy - h / 2, w, h, fn: on ? fn : null });
}
const rule = (ctx, l, y, w) => { ctx.fillStyle = 'rgba(90,58,28,0.3)'; ctx.fillRect(l, y, w, 2); };

// ------------------------------------------------------------------ pins
/** Tower / village pin: a ribbon tells its state (ours / shield / open to attack, village goodwill Lv + "!" when a request is left). */
export function renderPointPin(ctx, sc, loc, i, x, y, sel, hv, t) {
  const k = easeOutBack(clamp((t - 0.1 - i * 0.025) / 0.4, 0, 1));
  if (k <= 0) return;
  const tower = !!loc.wpoint, st = tower ? WP.points[loc.wpoint] : null, mine = tower && isMine(st), shield = tower && isShielded(st);
  const r = PIN_R * k * (tower ? 1.2 : 1) * (sel ? 1.3 + Math.sin(t * 4) * 0.05 : hv ? 1.15 : 1.08);
  const ringC = mine ? '#6ae07a' : shield ? '#8ac8ff' : tower ? '#ff8a5a' : '#ffd23f';
  glow(ctx, x, y, r * 3, sel ? '#ffd23f' : ringC, sel ? 0.6 : 0.32 + Math.sin(t * 3 + i) * 0.08);
  ctx.beginPath(); ctx.arc(x, y + 6, r * 1.18, 0, Math.PI * 2); ctx.fillStyle = 'rgba(8,4,2,0.55)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r * 1.12, 0, Math.PI * 2); ctx.fillStyle = mine ? '#14501e' : '#5a140e'; ctx.fill();
  ctx.lineWidth = sel ? 6 : 4; ctx.strokeStyle = ringC; ctx.stroke();
  const ic = 'icons/place/' + loc.type;
  if (assets.has(ic)) icon(ctx, ic, x, y - r * 0.12, r * 2.2, 'star', INK);
  let label, col;
  if (tower) { label = mine ? 'ของเรา' : shield ? 'มีโล่' : 'บุกยึด'; col = mine ? '#2e7a3a' : shield ? '#2a5a9a' : '#b8281e'; }
  else {
    const p = activeProfile(sc.game), v = villageOf(p, loc.id), left = v ? v.done.filter((d) => !d).length : 0;
    label = `${placeWord(VILLAGES[loc.id])} Lv${v ? vProgress(v.gw).lv : 1}${left ? ' !' : ''}`; col = left ? '#b8701e' : '#5a4a2a';
  }
  const lw = Math.max(70, label.length * 13 + 22);
  roundRect(ctx, x - lw / 2, y - r - 26, lw, 26, 13); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
  text(ctx, label, x, y - r - 13, { size: 17, font: 'body', weight: 900, color: '#fff3d0', sw: 3 });
  if (shield) { ctx.beginPath(); ctx.arc(x, y, r * 1.45, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = `rgba(140,200,255,${0.5 + 0.25 * Math.sin(t * 4)})`; ctx.stroke(); }
  if (!sel && !hv) return;   // name plate only for the picked / hovered pin (towers and villages sit close together on the map)
  (sc.plates || (sc.plates = [])).push({ nm: loc.th, x, y: y + r, top: y - r - 26, sel });   // drawn after every pin (renderPlates): never under a neighbour's ribbon
}
/** The name plates of the picked / hovered point pins, on top of all pins. */
export function renderPlates(ctx, sc) {
  for (const q of sc.plates || []) {
    const nw = Math.max(130, q.nm.length * 15 + 28);
    if (q.y + 40 > 900) { const r = (q.y - q.top - 26) / 2; q.x += r + 10 + nw / 2; q.y -= r + 20; }   // near the army bar (bottom-left): the plate goes beside the pin
    roundRect(ctx, q.x - nw / 2, q.y + 4, nw, 32, 16); ctx.fillStyle = q.sel ? 'rgba(90,20,14,0.96)' : 'rgba(20,12,8,0.92)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#e9c46a'; ctx.stroke();
    text(ctx, q.nm, q.x, q.y + 20, { size: 19, font: 'body', weight: 800, color: '#fff3d8', sw: 3 });
  }
  sc.plates = [];
}

// ------------------------------------------------------------------ tower panel
// REDESIGN (user 2026-11-01: "หน้านี้ต้องออกแบบใหม่ ให้มีปุ่ม จัดทัพ แล้วตัวแสดงผลที่เป็นบอท ต้องหายไปเป็นของผู้เล่นแทน และมีปุ่มรับของ เมื่อถึงเวลา"):
//   unowned (the Yellow Turbans)  -> the 9 bot guards + the attack button
//   OURS                          -> our name, our stationed generals (9 seats, empty ones dashed) + จัดทัพ / เรียกทัพกลับ, the food box with
//                                    a glowing รับของ button when a portion is ready, else "รับได้อีกใน H:MM:SS · สะสม k/4"
//   another player's / a rival's  -> their name, their stationed generals (or "ทหารอาสา" when nobody), attack button / shield countdown
/** The guard army in its 3 lines (ทัพหน้า / ทัพกลาง / ทัพหลัง, 5 seats each: portrait + Lv, empty open seats dashed, closed Summon seats
 *  faint). Height 150. */
const LINE_TH = { front: ['ทัพหน้า', '#c83a28'], mid: ['ทัพกลาง', '#d89a1e'], back: ['ทัพหลัง', '#2f62a8'] };
function guardSeats(ctx, l, y, iw, st, mine) {
  const guard = (st && st.guard) || [], unl = (st && st.unlocked) || [], r = 21, sp = (iw - 110) / 5;
  ['front', 'mid', 'back'].forEach((k, row) => {
    const yy = y + 26 + row * 50;
    roundRect(ctx, l, yy - 15, 96, 30, 15); ctx.fillStyle = LINE_TH[k][1]; ctx.fill();
    text(ctx, LINE_TH[k][0], l + 48, yy + 1, { size: 17, font: 'body', weight: 900, color: '#fff', sw: 0 });
    for (let i = 0; i < 5; i++) {
      const gx = l + 110 + i * sp + sp / 2, h = guard.find((q) => q.row === k && q.seat === i), open = i < 3 || unl.includes(`${k}:${i}`);
      if (h) { heroBadge(ctx, h.heroId, gx - 14, yy, r, row * 5 + i); text(ctx, `Lv${h.level}`, gx + 20, yy + 2, { size: 14, font: 'body', weight: 900, color: '#3a2414', sw: 0, align: 'left' }); continue; }
      ctx.save(); if (open && ctx.setLineDash) ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.arc(gx - 14, yy, r, 0, Math.PI * 2); ctx.fillStyle = open ? 'rgba(90,58,28,0.12)' : 'rgba(90,58,28,0.05)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = open ? 'rgba(90,58,28,0.5)' : 'rgba(90,58,28,0.18)'; ctx.stroke();
      ctx.restore();
      if (mine && open) text(ctx, '+', gx - 14, yy + 1, { size: 22, font: 'body', weight: 900, color: 'rgba(90,58,28,0.55)', sw: 0 });
    }
  });
}
export function renderTowerPanel(ctx, sc, loc, t) {
  const id = loc.wpoint, P = WAR_POINTS[id], st = WP.points[id], g = sc.game, prof = activeProfile(g), now = Date.now(), R = rulesOf(id), word = pointWord(id);
  panel(ctx, PX, PY, PW, PH, 'parchment', { seed: 77 });
  const cx = PX + PW / 2, l = PX + 40, iw = PW - 80;
  chunky(ctx, P.name.toUpperCase(), cx, PY + 60, 46, { maxWidth: PW - 60, gradient: ['#fff3c8', '#ffb81e'] });
  ink(ctx, `${P.th} · จุดยึดออนไลน์`, cx, PY + 106, 26, { color: '#7a2a10' });
  if (assets.has('icons/place/' + P.type)) icon(ctx, 'icons/place/' + P.type, l + 70, PY + 196, 130);
  sc.btn = null;
  if (!st) { ink(ctx, 'กำลังโหลด...', cx, PY + 300, 28); return; }
  const mine = isMine(st), kind = guardKind(st), shield = isShielded(st, now), owned = !!st.owner && !st.owner.bot;
  // owner + status chip
  const who = !st.owner ? 'กองทัพโพกผ้าเหลือง (บอท)' : mine ? `${st.owner.name} (เรา)` : st.owner.name;
  text(ctx, 'ผู้ครอง', l + 150, PY + 152, { size: 22, font: 'body', weight: 900, color: '#6a4a2a', sw: 0, align: 'left' });
  text(ctx, who, l + 150, PY + 186, { size: 28, font: 'body', weight: 900, color: mine ? '#1e6a2a' : owned ? '#8a1a10' : '#3a1a0a', sw: 0, align: 'left', maxWidth: iw - 150 });
  const chip = shield ? [`โล่ตั้งตัว · เหลือ ${wpFmt(st.shieldUntil - now)}`, '#2a5a9a'] : mine ? [`${word}ของเรา · ระวังผู้เล่นอื่นบุก`, '#2e7a3a'] : ['เปิดให้บุกยึด!', '#b8281e'];
  roundRect(ctx, l + 150, PY + 210, iw - 150, 36, 18); ctx.fillStyle = chip[1]; ctx.fill();
  text(ctx, chip[0], l + 150 + (iw - 150) / 2, PY + 229, { size: 20, font: 'body', weight: 900, color: '#ffffff', sw: 0, maxWidth: iw - 170 });
  let y = PY + 280;
  rule(ctx, l, y - 8, iw);
  const S = guardStrength(R, kind === 'militia'), strength = `เลือด x${(S.hpMul / S.last.hpMul).toFixed(1)} · ตี x${(S.dmgMul / S.last.dmgMul).toFixed(1)} ของผ้าเหลืองด่าน 20`;
  if (mine) {
    // ---------------- OURS: our army + จัดทัพ / recall, the food box with รับของ
    text(ctx, `ทัพของเราเฝ้า${word} ${st.guard.length} นาย`, l, y + 18, { size: 24, font: 'body', weight: 900, color: '#1e6a2a', sw: 0, align: 'left' });
    text(ctx, st.guard.length ? 'ติดภารกิจเฝ้า · ออกรบที่อื่นไม่ได้' : 'ยังไม่มีขุนพล · ทหารอาสาเฝ้าแทน', l + iw, y + 18, { size: 16, font: 'body', weight: 800, italic: true, color: st.guard.length ? INK_SOFT : '#a02a1a', sw: 0, align: 'right' });
    guardSeats(ctx, l, y + 30, iw, st, true);
    pbtn(ctx, sc, 'จัดทัพ', cx - 140, y + 214, 260, 62, !sc.busy ? () => openPicker(sc, id) : null, { main: !st.guard.length, color: '#b8701e', size: 32 });
    pbtn(ctx, sc, 'เรียกทัพกลับ', cx + 140, y + 214, 260, 62, st.guard.length && !sc.busy ? () => sc.act(async () => { const r = await wpRecall(g, id); sc.say(r.ok ? `ขุนพลกลับค่ายแล้ว · ทหารอาสาเฝ้า${word}แทน` : r.err); }) : null, { color: '#6a4a2a', size: 26 });
    // food box
    y += 268;
    rule(ctx, l, y - 8, iw);
    const c = claimInfo(st, now, R), ready = c.stacks > 0;
    text(ctx, P.kind === 'village' ? 'อาหารจากหมู่บ้าน' : 'เสบียงของหอ', l, y + 18, { size: 24, font: 'body', weight: 900, color: '#6a4a2a', sw: 0, align: 'left' });
    const item = foodOf(id), fname = FOOD_TH[item];
    text(ctx, `${fname} 1 ชิ้น ทุก ${R.claimHours} ชม. · ใช้ได้ Stamina +${R.stamina}`, l + iw, y + 18, { size: 18, font: 'body', weight: 800, color: '#6a5040', sw: 0, align: 'right', maxWidth: iw - 190 });
    roundRect(ctx, l, y + 40, iw, 104, 16); ctx.fillStyle = ready ? 'rgba(46,122,58,0.14)' : 'rgba(90,58,28,0.10)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ready ? '#2e7a3a' : 'rgba(90,58,28,0.4)'; ctx.stroke();
    const fs = 50, fsp = 58;
    for (let k = 0; k < R.claimCap; k++) {   // the food portions as the ITEM (fruit basket / grilled fish): bright = ready, faded = still cooking
      const fx = l + 14 + k * fsp, fy = y + 66 - fs / 2 + 2, on = k < c.stacks;
      if (on) glow(ctx, fx + fs / 2, fy + fs / 2, 34, '#ffd23f', 0.35 + 0.1 * Math.sin(t * 4 + k));
      ctx.save(); if (!on) ctx.globalAlpha *= 0.3; itemTile(ctx, { id: item, n: 1 }, fx, fy, fs, { count: false }); ctx.restore();
    }
    const tx = l + 14 + R.claimCap * fsp + 8, tw = iw - R.claimCap * fsp - 30;
    text(ctx, ready ? `พร้อมรับ ${fname} x${c.stacks}` : `รับได้อีกใน ${wpFmt(c.nextAt - now)} · สะสม ${c.stacks}/${R.claimCap}`, tx, y + 76, { size: 21, font: 'body', weight: 900, color: ready ? '#1e6a2a' : '#7a5a1a', sw: 0, align: 'left', maxWidth: tw });
    text(ctx, ready && !c.nextAt ? 'เต็มแล้ว · รีบรับก่อนเสียของ' : 'เข้ากระเป๋า · กดใช้เพื่อเติม Stamina', tx, y + 104, { size: 17, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: tw });
    const by = PY + PH - 110, pulse = ready ? 1 + Math.sin(t * 5) * 0.03 : 1;
    if (ready) glow(ctx, cx, by, 260, '#9cff7a', 0.28 + 0.12 * Math.sin(t * 5));
    ctx.save(); ctx.translate(cx, by); ctx.scale(pulse, pulse); ctx.translate(-cx, -by);
    pbtn(ctx, sc, ready ? `   รับเสบียง +${c.stacks} ${fname}` : `รับได้อีกใน ${wpFmt(c.nextAt - now)}`, cx, by, 470, 78, ready && !sc.busy ? () => sc.towerGo(id) : null, { main: ready, color: '#2e7a3a', size: ready ? 30 : 28 });
    if (ready) itemTile(ctx, { id: item, n: 1 }, cx - 220, by - 27, 54, { count: false });   // the item icon on the button
    ctx.restore();
  } else {
    // ---------------- not ours: the bots (unowned), or the owner's army / militia
    if (kind === 'bots') {
      text(ctx, `ทัพผ้าเหลืองเฝ้า${word} 9 นาย`, l, y + 18, { size: 23, font: 'body', weight: 900, color: '#a02a1a', sw: 0, align: 'left' });
      text(ctx, strength, l, y + 128, { size: 17, font: 'body', weight: 800, italic: true, color: '#6a5040', sw: 0, align: 'left', maxWidth: iw });
      const wave = guardWave(id, st), list = [], sp = iw / 9, ts = Math.min(58, sp - 6);
      for (const e in wave) for (let n = 0; n < wave[e]; n++) list.push(e);
      list.forEach((e, k) => {
        const d = ALL_ENEMIES[e] || {}, gx = l + k * sp + (sp - ts) / 2;
        roundRect(ctx, gx, y + 42, ts, ts, 10); ctx.fillStyle = d.elite ? '#4a2424' : '#4a3424'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = d.elite ? '#e0302a' : '#e6cf96'; ctx.stroke();
        ctx.save(); roundRect(ctx, gx, y + 42, ts, ts, 10); ctx.clip();
        spriteInBox(ctx, d.sprite || 'enemies/' + e, gx + 2, y + 44, ts - 4, ts - 4, t, { still: true, shadow: false });
        ctx.restore();
      });
      if (st.owner && st.owner.bot) text(ctx, `${st.owner.name} ยึดไว้ด้วยกองโจร`, l, y + 152, { size: 18, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left' });
    } else {
      text(ctx, kind === 'army' ? `ทัพของ ${st.owner.name} เฝ้า${word} ${st.guard.length} นาย` : `${st.owner.name} ไม่ได้ส่งขุนพลเฝ้า`, l, y + 18, { size: 23, font: 'body', weight: 900, color: '#8a1a10', sw: 0, align: 'left', maxWidth: iw });
      if (kind === 'army') guardSeats(ctx, l, y + 30, iw, st, false);
      text(ctx, kind === 'army' ? 'ยืนตามแนวทัพ + บัฟแนว · สู้แบบ CPU' : 'มีแค่ทหารอาสา 9 นาย (อ่อนกว่า) · โอกาสดีที่จะบุก!', cx, kind === 'army' ? y + 196 : y + 60, { size: 17, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, maxWidth: iw });
    }
    y += kind === 'army' ? 220 : 170;
    rule(ctx, l, y - 8, iw);
    wrapText(ctx, P.landTh, l, y + 14, iw, 30, { size: 20, weight: 600, color: INK_SOFT });
    text(ctx, `ยึดได้ = ${FOOD_TH[foodOf(id)]} 1 ชิ้นทุก ${R.claimHours} ชม. (ใช้ได้ Stamina +${R.stamina}) · ${word}ที่เปลี่ยนมือมีโล่ตั้งตัว ${R.shieldMin} นาที`, l, y + 92, { size: 18, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'left', maxWidth: iw });
    const by = PY + PH - 140, ok = !shield && (!prof || canAdventure(g, prof));
    pbtn(ctx, sc, shield ? `มีโล่ · อีก ${wpFmt(st.shieldUntil - now)}` : 'บุกยึด!', cx, by, 400, 80, ok && !sc.busy ? () => sc.towerGo(id) : null, { main: ok, size: shield ? 32 : 38 });
    text(ctx, shield ? `${word}เพิ่งเปลี่ยนมือ · รอโล่หมดแล้วบุกได้` : prof && !canAdventure(g, prof) ? `Stamina หมด · +1 ใน ${fmtCountdown(staminaNextMs(prof))}` : 'ใช้ Stamina 1 · ใช้ทัพที่จัดไว้ในค่าย', cx, by + 62, { size: 20, font: 'body', weight: 800, color: '#2a6a8a', sw: 0 });
  }
  text(ctx, WP.mode === 'online' ? 'ออนไลน์ · แย่งชิงกับผู้เล่นจริง' : 'ออฟไลน์ · ขุนศึกคู่แข่งอาจบุกมาเป็นครั้งคราว', cx, PY + PH - 30, { size: 17, font: 'body', weight: 800, italic: true, color: '#6a5040', sw: 0 });
}

// ------------------------------------------------------------------ village panel
export function renderVillagePanel(ctx, sc, loc, t) {
  const V = VILLAGES[loc.id], g = sc.game, p = activeProfile(g), now = Date.now(), R = vRules();
  panel(ctx, PX, PY, PW, PH, 'parchment', { seed: 63 });
  const cx = PX + PW / 2, l = PX + 40, iw = PW - 80;
  chunky(ctx, V.name.toUpperCase(), cx, PY + 60, 44, { maxWidth: PW - 60, gradient: ['#fff3c8', '#ffb81e'] });
  ink(ctx, `${V.th} · ${V.chiefTitle || 'หัวหน้าหมู่บ้าน'} ${V.chief}`, cx, PY + 106, 24, { color: '#7a2a10', maxWidth: iw });
  const vic = 'icons/place/' + (V.type || 'village');
  if (assets.has(vic)) icon(ctx, vic, l + 64, PY + 192, 120);
  wrapText(ctx, V.landTh, l + 140, PY + 150, iw - 140, 30, { size: 20, weight: 600, color: INK });
  sc.btn = null;
  if (!p) return;
  const v = villageOf(p, V.id, now), pr = vProgress(v.gw);
  // goodwill
  let y = PY + 272;
  rule(ctx, l, y - 8, iw);
  text(ctx, `ความสัมพันธ์ Lv ${pr.lv}`, l, y + 18, { size: 24, font: 'body', weight: 900, color: '#a02a1a', sw: 0, align: 'left' });
  text(ctx, pr.need ? `${pr.cur}/${pr.need}` : 'MAX', l + iw, y + 18, { size: 20, font: 'body', weight: 900, color: '#6a4a2a', sw: 0, align: 'right' });
  roundRect(ctx, l, y + 38, iw, 16, 8); ctx.fillStyle = 'rgba(60,36,16,0.35)'; ctx.fill();
  roundRect(ctx, l, y + 38, Math.max(16, iw * (pr.need ? pr.cur / pr.need : 1)), 16, 8); ctx.fillStyle = '#d88a2a'; ctx.fill();
  text(ctx, pr.lv < V_MAX ? `Lv ${pr.lv + 1}: ${V_PERKS[pr.lv]}` : V_PERKS[V_MAX - 1], l, y + 74, { size: 18, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: iw });
  // today's requests
  y += 104;
  rule(ctx, l, y - 8, iw);
  text(ctx, 'คำขอวันนี้', l, y + 18, { size: 24, font: 'body', weight: 900, color: '#6a4a2a', sw: 0, align: 'left' });
  text(ctx, `แต่ละอัน: Silver +${requestSilver(v.gw, R)} · ความสัมพันธ์ +${R.goodwill} · ของ${placeWord(V)} 1`, l + iw, y + 18, { size: 16, font: 'body', weight: 800, color: '#6a5040', sw: 0, align: 'right' });
  const [dq, bq] = requestsOf(V.id, now, R), have = countOf(p, dq.item);
  // 1) deliver
  y += 44;
  itemTile(ctx, { id: dq.item, n: dq.n }, l, y, 64, { count: false });
  text(ctx, `ส่ง${thItem(dq.item)} x${dq.n}`, l + 80, y + 18, { size: 22, font: 'body', weight: 900, color: INK, sw: 0, align: 'left', maxWidth: 300 });
  text(ctx, v.done[0] ? 'ส่งแล้ววันนี้ ✓' : `มีอยู่ ${have}`, l + 80, y + 48, { size: 18, font: 'body', weight: 800, color: v.done[0] ? '#1e6a2a' : have >= dq.n ? '#2a6a8a' : '#a02a1a', sw: 0, align: 'left' });
  pbtn(ctx, sc, v.done[0] ? 'เสร็จแล้ว' : 'ส่งของ', l + iw - 90, y + 32, 180, 58, !v.done[0] && have >= dq.n ? () => {
    const r = deliverRequest(g, p, V.id);
    if (r.ok) { g.audio.sfx('blessing', { vol: 0.5 }); sc.say(`ขอบใจมาก! Silver +${r.silver} · ความสัมพันธ์ +${r.gw}${r.lvUp ? ` · Lv ${r.lvUp}! (มีจดหมาย)` : ''}`, '#b8f07a'); }
    else sc.say(r.err === 'missing' ? `${thItem(dq.item)} ไม่พอ (มี ${r.have}/${r.need})` : 'ทำไปแล้ววันนี้');
  } : null, { color: '#2e7a3a', size: 26 });
  // 2) bandits
  y += 84;
  roundRect(ctx, l, y, 64, 64, 10); ctx.fillStyle = '#4a2424'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e0302a'; ctx.stroke();
  ctx.save(); roundRect(ctx, l, y, 64, 64, 10); ctx.clip(); spriteInBox(ctx, (ALL_ENEMIES.yt_captain && ALL_ENEMIES.yt_captain.sprite) || 'enemies/yt_captain', l + 2, y + 2, 60, 60, t, { still: true, shadow: false }); ctx.restore();
  text(ctx, `ปราบโจรผ้าเหลืองใกล้${placeWord(V)}`, l + 80, y + 18, { size: 22, font: 'body', weight: 900, color: INK, sw: 0, align: 'left', maxWidth: 300 });
  text(ctx, v.done[1] ? 'ปราบแล้ววันนี้ ✓' : 'ศึกสั้น 1 สนาม · ใช้ Stamina 1', l + 80, y + 48, { size: 18, font: 'body', weight: 800, color: v.done[1] ? '#1e6a2a' : '#2a6a8a', sw: 0, align: 'left' });
  const canGo = !v.done[1] && canAdventure(g, p);
  pbtn(ctx, sc, v.done[1] ? 'เสร็จแล้ว' : 'ไปปราบ', l + iw - 90, y + 32, 180, 58, canGo ? () => {
    const players = armyParty(g);
    if (!players.length) return;
    sc.done = true; g.lobby = players; g.lobbySummons = []; g.lobbyFrom = 'warmap'; g.audio.sfx('blessing');
    startMarch(g, players, villageLevel(V.id), 'day');
  } : null, { size: 26 });
  // daily gift
  y += 100;
  rule(ctx, l, y - 8, iw);
  const gift = giftOf(p, V.id, now, R);
  text(ctx, 'ของขวัญรายวัน', l, y + 18, { size: 24, font: 'body', weight: 900, color: '#6a4a2a', sw: 0, align: 'left' });
  if (pr.lv < 2) text(ctx, V.kind ? `ความสัมพันธ์ Lv 2 ขึ้นไป ${placeWord(V)}จะส่ง${thItem(V.goods[0])}ให้ทุกวัน` : 'ความสัมพันธ์ Lv 2 ขึ้นไป ชาวบ้านจะส่งของขวัญให้ทุกวัน', l, y + 56, { size: 19, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: iw });
  else if (!gift.length) text(ctx, 'รับของขวัญวันนี้แล้ว · พรุ่งนี้มาใหม่นะ', l, y + 56, { size: 20, font: 'body', weight: 800, color: '#1e6a2a', sw: 0, align: 'left' });
  else {
    gift.forEach((e, k) => { itemTile(ctx, e, l + k * 74, y + 38, 60, {}); });
    text(ctx, gift.map((e) => `${thItem(e.id)} x${e.n}`).join(' · '), l + gift.length * 74 + 6, y + 68, { size: 18, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: iw - gift.length * 74 - 200 });
    pbtn(ctx, sc, 'รับของขวัญ', l + iw - 90, y + 68, 180, 58, () => { const got = claimGift(g, p, V.id); if (got.length) { g.audio.sfx('blessing', { vol: 0.5 }); sc.say('ได้รับ ' + got.map((e) => `${thItem(e.id)} x${e.n}`).join(', '), '#b8f07a'); } }, { color: '#2e7a3a', size: 24 });
  }
  text(ctx, 'คำขอและของขวัญรีเซ็ตทุกเที่ยงคืน · ไม่มี Stamina จากหมู่บ้าน', cx, PY + PH - 30, { size: 17, font: 'body', weight: 800, italic: true, color: '#6a5040', sw: 0 });
}

// ------------------------------------------------------------------ จัดทัพ = the army page (station mode)
/** จัดทัพ (user 2026-11-01: "จัดทัพให้หน้าเดียวกับ หน้าหลักจัดทัพ"): the MyTeam army page arranges the point's guard army (scenes/army.js
 *  mode 'station': front / mid / back lines, 9 seats + Summon seats); back on the war map with that point open. */
export function openPicker(sc, id) {
  const g = sc.game;
  sc.done = true;
  g.goto('army', { mode: 'station', point: id, back: 'warmap', backParams: { back: (sc.params && sc.params.back) || 'hub', region: sc.view === 'region' ? sc.region : undefined } }, 'fade');
}

// ------------------------------------------------------------------ region 2 story beat (modal, once)
const SB = { x: 360, y: 170, w: 1200, h: 740 };
export function storyClick(sc, p, m) {
  if (sc.story.t < 0.6) return;
  if (m.confirm || m.back || (p.click && sc.storyBtn && p.in(sc.storyBtn))) {
    const pr = activeProfile(sc.game);
    if (pr) { pr.wmSeen = Object.assign({}, pr.wmSeen, { zs: true }); if (sc.game.persist) sc.game.persist(); }
    sc.story = null; sc.game.audio.sfx('blessing', { vol: 0.5 });
    const k = sc.places().findIndex((q) => q.region === 'zs');   // point at the new region
    if (k >= 0 && sc.view === 'world') { sc.sel = k; sc.open = true; }
  }
}
export function renderStory(ctx, sc, t) {
  const S = sc.story.data, a = clamp(sc.story.t / 0.4, 0, 1);
  ctx.fillStyle = `rgba(6,3,2,${0.7 * a})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha *= a;
  panel(ctx, SB.x, SB.y, SB.w, SB.h, 'parchment', { seed: 23 });
  const cx = SB.x + SB.w / 2;
  chunky(ctx, S.title, cx, SB.y + 70, 52, { gradient: ['#fff3c8', '#ffb81e'], maxWidth: SB.w - 80 });
  S.lines.forEach(([who, line], k) => {
    const y = SB.y + 170 + k * 112, show = clamp((sc.story.t - 0.3 - k * 0.5) / 0.4, 0, 1);
    if (show <= 0) return;
    ctx.save(); ctx.globalAlpha *= show;
    if (HEROES[who]) heroBadge(ctx, who, SB.x + 110, y + 20, 44, k);
    text(ctx, heroName(who), SB.x + 180, y, { size: 26, font: 'body', weight: 900, color: '#a02a1a', sw: 0, align: 'left' });
    wrapText(ctx, line, SB.x + 180, y + 30, SB.w - 260, 32, { size: 25, weight: 700, color: INK });
    ctx.restore();
  });
  const by = SB.y + SB.h - 70;
  sc.storyBtn = { x: cx - 200, y: by - 38, w: 400, h: 76 };
  button(ctx, 'ไปดูแคว้นใหม่', cx, by, 400, 76, { selected: sc.story.t > 0.6, color: '#b8281e', size: 34 });
  ctx.restore();
}

/** รับเสบียง popup: the food item, how many, and where it went (bag / mailbox). Fades after ~2.6 s (scenes/warmap.js gotFood). */
export function renderFoodPopup(ctx, sc, t) {
  const F = sc.gotFood; F.t += 1 / 60;
  if (F.t > 2.8) { sc.gotFood = null; return; }
  const a = clamp(Math.min(F.t / 0.25, (2.8 - F.t) / 0.4), 0, 1), k = easeOutBack(clamp(F.t / 0.35, 0, 1));
  const w = 520, h = 210, x = W / 2 - w / 2, y = H / 2 - h / 2 - 60;
  ctx.save(); ctx.globalAlpha *= a;
  ctx.translate(W / 2, y + h / 2); ctx.scale(k, k); ctx.translate(-W / 2, -(y + h / 2));
  glow(ctx, W / 2, y + h / 2, 300, '#ffd23f', 0.3);
  panel(ctx, x, y, w, h, 'parchment', { seed: 5 });
  itemTile(ctx, { id: F.item, n: F.n }, x + 34, y + 50, 110, {});
  chunky(ctx, 'ได้รับเสบียง!', x + 330, y + 64, 40, { gradient: ['#fff3c8', '#ffb81e'] });
  text(ctx, `${FOOD_TH[F.item] || F.item} x${F.n}`, x + 330, y + 116, { size: 30, font: 'body', weight: 900, color: '#3a1a0a', sw: 0 });
  text(ctx, F.mailed ? `กระเป๋าเต็ม · ${F.mailed} ชิ้นส่งไปที่จดหมาย` : 'อยู่ในกระเป๋า · กดใช้ = Stamina', x + 330, y + 156, { size: 19, font: 'body', weight: 800, color: F.mailed ? '#a02a1a' : '#2a6a8a', sw: 0, maxWidth: 340 });
  ctx.restore();
}
