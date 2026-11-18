// EXPLORE v2 — Bonds tab (docs/ARCH.md §21): the NPC cast (unmet = silhouettes), hearts / bond %, then the selected
// NPC: art, title, home, backstory (Thai), likes, current quest (Turn in), Talk (a line that fits the bond level),
// Gift (liked materials), camp perk, Invite to camp at 100 % (and Snik's daily trade once he lives there).
// V9 (docs/STORY_V9.md §11c, §12 U3): filter pills All / Heroes / Vol I-IV (NPC record `vol`, none = Vol I), eye-locked
// round avatars (hub_ui.eyeLock, props/npc_<id>_0), the fetch-favour checklist (item rows: icon, given / need bar, bag
// count, where to find it, per-row Give; Hand over = giveFetch everything; Complete! = turnInQuest), explore / win
// favours with a count, the favour padlock on the bond bar (bondCap: 40 % / 70 % / 100 %, CAP_TEXT), the curve's gift
// cost (giftInfo.cost; Gift disabled while capped) and the Loved gift button (giveLoved). Debug: ?expfilter=v1..v4.
import { H } from '../core/engine.js';
import { tr } from '../core/i18n.js';
import { text, panel, glow, roundRect, wrapText, drawSprite, measure } from '../core/render.js';
import { clamp } from '../core/math.js';
import { itemName } from '../data/items.js';
import { LOCATIONS, volOf } from '../data/expeditions.js';
import { NPC_ROSTER, NPC_ORDER, PERKS, isHeroNpc } from '../data/explore_npcs.js';   // V8 hero NPCs (filter, HERO tag, gates, RECRUIT)
import {
  bondOf, tierOf, hearts, questOf, giftInfo, giveGift, canInvite, tradeInfo, gateOf, taleDone, bondCap, fetchInfo, giveFetch, giveLoved,
  whereToFind, CAP_TEXT,
} from '../game/explore_bonds.js';
import { ARC_BY_ID } from '../data/explore_heroes.js';
import { arcAfterBeat, arcState } from '../game/explore_arcs.js';
import { chunky } from './screens_ui.js';
import { itemTile, speechBubble, eyeLock } from './hub_ui.js';
import { pillButton } from './hub_items.js';
import { drawNpc, npcPortrait, npcArt } from './explore_art.js';
import { TABP } from './expedition_story.js';

const TAU = Math.PI * 2;
const inR = (S, r) => S.ptr && S.ptr.in(r);
export function heart(ctx, x, y, s, full, color = '#ff5a7a') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 20, s / 20);
  ctx.beginPath(); ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-12, -2, -8, -12, 0, -6); ctx.bezierCurveTo(8, -12, 12, -2, 0, 7);
  ctx.fillStyle = full ? color : 'rgba(60,40,40,0.35)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = full ? '#5a0a1a' : 'rgba(60,40,40,0.5)'; ctx.stroke();
  ctx.restore();
}
export function heartsRow(ctx, pts, x, y, s = 20) { const n = hearts(pts); for (let i = 0; i < 5; i++) heart(ctx, x + i * s * 1.15, y, s, i < n); }
/** V9: a padlock (bond cap) centred on (x, y), s = height in px. */
export function padlock(ctx, x, y, s, color = '#ffcf4a') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 26, s / 26); ctx.translate(0, -2.5);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6.5, 2); ctx.lineTo(-6.5, -3); ctx.arc(0, -3, 6.5, Math.PI, 0); ctx.lineTo(6.5, 2);
  ctx.lineWidth = 6; ctx.strokeStyle = '#2a1406'; ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#e8e0d0'; ctx.stroke();
  roundRect(ctx, -10, 0, 20, 15, 3.5); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#2a1406'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-7.5, 2, 15, 3);
  ctx.fillStyle = '#2a1406'; ctx.beginPath(); ctx.arc(0, 6.5, 2.4, 0, TAU); ctx.fill(); ctx.fillRect(-1.1, 6.5, 2.2, 5);
  ctx.restore();
}
function check(ctx, x, y, s) {   // green tick in a circle
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, s / 2, 0, TAU); ctx.fillStyle = '#2e9447'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#123a1a'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - s * 0.22, y + s * 0.02); ctx.lineTo(x - s * 0.05, y + s * 0.2); ctx.lineTo(x + s * 0.25, y - s * 0.18);
  ctx.lineWidth = Math.max(2.5, s * 0.13); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff8e0'; ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ V9: volumes + list filters
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const VOL_COL = { 1: '#8a6a4a', 2: '#2e8a5a', 3: '#2a6aa8', 4: '#6a4aa8' };
/** The Explore volume of an NPC (record `vol`; the Vol 1 townsfolk and the V8 heroes have none = 1). */
export function npcVol(id) { const N = NPC_ROSTER[id]; return (N && +N.vol) || 1; }
/** [id, label, ids]: All / Heroes / Vol I (Vol 1 townsfolk) / Vol II-IV (the V9 cast). Empty volumes are left out. */
const FILTERS = [
  ['all', 'All', NPC_ORDER],
  ['heroes', 'Heroes', NPC_ORDER.filter(isHeroNpc)],
  ['town', 'Vol I', NPC_ORDER.filter((id) => !isHeroNpc(id) && npcVol(id) === 1)],
  ...[2, 3, 4].map((v) => ['v' + v, 'Vol ' + ROMAN[v], NPC_ORDER.filter((id) => npcVol(id) === v)]),
].filter((f) => f[2].length);
const FILTER_ALIAS = { v1: 'town', townsfolk: 'town', hero: 'heroes' };

/** Round NPC avatar. EYE-LOCK rule (hub_ui.eyeLock): both eyes at the circle's centre for every sheet with eye data
 *  (props/npc_<id>_0, V9 4-pose sheets included); hero NPCs use heroHead (npcPortrait), anything else the old crop. */
export function bondPortrait(ctx, id, x, y, r, opts = {}) {
  const art = npcArt(id);
  const eye = art && !art.hero && art.sprite ? eyeLock(`${art.sprite}_0`, r * 3.6 * 0.86) : null;
  if (!eye) { npcPortrait(ctx, id, x, y, r, opts); return; }
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y + 3, r + 5, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r + 4, 0, TAU); ctx.fillStyle = '#1a0d06'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  const g = ctx.createRadialGradient(x, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, opts.silhouette ? '#4a4258' : '#6a5440'); g.addColorStop(1, opts.silhouette ? '#241c2e' : '#2e2018');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  drawSprite(ctx, eye.id, x, y, { raw: true, ax: eye.ax, ay: eye.ay, scale: eye.scale, tint: opts.silhouette ? '#120c18' : null, tintAlpha: 1 });
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = Math.max(2, r * 0.09); ctx.strokeStyle = opts.ring || '#e6cf96'; ctx.stroke();
  ctx.restore();
}
function volTag(ctx, v, x, y, w, h, size) {
  ctx.fillStyle = VOL_COL[v] || '#8a6a4a'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,248,224,0.6)'; ctx.stroke();
  text(ctx, 'VOL ' + ROMAN[v], x + w / 2, y + h / 2 + 1, { size, font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
}

// ------------------------------------------------------------------ V9 actions (hand over / loved gift / locked gift)
function handOver(S, id, itemId = null) {
  const r = giveFetch(S.game, S.p, id, itemId);
  if (!r.ok) {
    S.sfx('ui_back', { vol: 0.6 });
    S.toast(r.ready ? 'Favour ready!' : 'Nothing to hand over', tr(r.msg || ''), r.ready ? '#7dff8a' : '#ffb09a');
    return;
  }
  const at = S._fetchBtn || { x: 1140, y: 700, w: 220, h: 58 };
  S.sfx('pickup'); if (S.parts) S.parts.burst('heal', at.x + at.w / 2, at.y + at.h / 2, 16, { r: 60 });
  if (r.ready) { S.sfx('ui_confirm', { vol: 0.6 }); S.toast('Favour ready!', tr('Everything is here. Complete the favour!'), '#7dff8a'); S.focus = 'quest'; }
  else S.toast('Handed over!', `${r.given.map((g) => `${g.n} ${itemName(g.id)}`).join(', ')}  ·  ${r.have} / ${r.need}`, '#ffe08a');
}
function giftAct(S, id, now) {   // = scene.gift() with Thai messages and the V9 lock
  const r = giveGift(S.game, S.p, id, null, now);
  if (!r.ok) { S.sfx('ui_back', { vol: 0.6 }); S.toast(r.capped ? 'Bond locked' : 'Cannot give a gift', tr(r.msg || CAP_TEXT), '#ffb09a'); return; }
  S.sfx('pickup'); if (S.parts) S.parts.burst('heal', 680, 470, 16, { r: 40 });
  S.toast(`+${r.gained}% bond`, tr(`${NPC_ROSTER[id].name} loves the ${itemName(r.item)}!`), '#ff9ac0');
}
function lovedAct(S, id, now) {
  const r = giveLoved(S.game, S.p, id, now);
  if (!r.ok) { S.sfx('ui_back', { vol: 0.6 }); S.toast(r.capped ? 'Bond locked' : 'Cannot give a gift', tr(r.msg || ''), '#ffb09a'); return; }
  S.sfx('pickup'); S.sfx('blessing', { vol: 0.5 }); if (S.parts) S.parts.burst('heal', 680, 470, 24, { r: 50 });
  S.toast(`+${r.gained}% bond`, tr(`${NPC_ROSTER[id].name} adores the ${itemName(r.item)}!`), '#ff9ac0');
}

export function drawBondsTab(ctx, S, t, now) {
  const p = S.p, { x, y, w, h } = TABP;
  ctx.fillStyle = 'rgba(8,4,10,0.72)'; ctx.fillRect(0, 0, x + w + 20, H);
  panel(ctx, x, y, w, h, 'parchment', { seed: 141 });
  chunky(ctx, 'BONDS', x + 40, y + 52, 50, { align: 'left' });
  if (!S._bfParam) {   // debug / shots: ?expfilter=v1..v4 (expedition.js handles heroes / town)
    S._bfParam = true;
    const gf = S.game && S.game.params && S.game.params.expfilter, f = FILTER_ALIAS[gf] || gf;
    if (f && FILTERS.some((q) => q[0] === f)) S.bondFilter = f;
  }
  // V8 / V9: 40 NPCs -> filter pills All / Heroes / Vol I / Vol II / Vol III / Vol IV + a scrolling list
  let fk = FILTERS.find((f) => f[0] === S.bondFilter) || FILTERS[0];
  if (S.bondSel && NPC_ORDER.includes(S.bondSel) && !fk[2].includes(S.bondSel)) { fk = FILTERS[0]; S.bondFilter = fk[0]; }   // opened on an NPC outside the filter
  const list = fk[2];
  const met = list.filter((id) => bondOf(p, id).met).length;
  const joined = NPC_ORDER.filter((id) => isHeroNpc(id) && bondOf(p, id).recruited).length;
  text(ctx, `${met} / ${list.length} met  ·  ${joined} hero${joined === 1 ? '' : 'es'} joined  ·  100% bond: invite to camp, heroes join your party`, x + 220, y + 56, { size: 21, font: 'body', weight: 800, italic: true, color: '#7a4a1a', sw: 0, align: 'left', maxWidth: w - 250 });
  if (!S.bondSel || !NPC_ROSTER[S.bondSel] || !list.includes(S.bondSel)) S.bondSel = list.find((id) => bondOf(p, id).met) || list[0];
  // ---- filter pills (3 per row)
  const lx = x + 26, lw = 440, fy = y + 88, perRow = 3, fw = (lw - 8 * (perRow - 1)) / perRow, fh = 36;
  const rows = Math.ceil(FILTERS.length / perRow);
  FILTERS.forEach(([id, label, ids], i) => {
    const r = { x: lx + (i % perRow) * (fw + 8), y: fy + Math.floor(i / perRow) * (fh + 8), w: fw, h: fh }, on = fk[0] === id;
    const vm = /^v(\d)$/.exec(id), col = vm ? VOL_COL[+vm[1]] : id === 'town' ? VOL_COL[1] : '#8a6a4a';
    if (on) { ctx.fillStyle = '#ffe27a'; roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 21); ctx.fill(); }
    pillButton(ctx, `${label} ${ids.filter((q) => bondOf(p, q).met).length}/${ids.length}`, r.x, r.y, r.w, r.h, { sel: S.isFocus('bf:' + id) || inR(S, r), color: on ? '#c2461c' : col, size: 17 });
    const dot = ids.some((q) => bondOf(p, q).met && (questOf(p, q).state === 'ready' || canInvite(p, q)));
    if (dot) { const k = 1 + Math.sin(t * 6) * 0.12; ctx.beginPath(); ctx.arc(r.x + r.w - 8, r.y + 4, 8 * k, 0, TAU); ctx.fillStyle = '#e8a020'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#2a1406'; ctx.stroke(); }
    S.hit('bf:' + id, r, () => {
      if (S.bondFilter === id) return;
      S.bondFilter = id; S.bondScroll = 0; S.sfx('ui_card', { vol: 0.6 });
      if (!ids.includes(S.bondSel)) { S.bondSel = ids.find((q) => bondOf(p, q).met) || ids[0]; S.bondLine = null; }
    });
  });
  // ---- list (left, scrolls; rows outside the view stay keyboard-reachable)
  const ly = fy + rows * (fh + 8) + 8, lh = y + h - 26 - ly, rowH = 80, gap = 5;
  const total = list.length * (rowH + gap) - gap, maxS = Math.max(0, total - lh);
  let fi = list.findIndex((id) => S.isFocus('npc:' + id));
  if (S.bondReveal !== S.bondSel) fi = list.indexOf(S.bondSel);   // a new selection (click / opened on an NPC): into view
  if (fi >= 0 && (S.focusMoved || S.bondReveal !== S.bondSel)) { const ry = fi * (rowH + gap); if (ry < (S.bondScroll || 0)) S.bondScroll = ry; else if (ry + rowH > (S.bondScroll || 0) + lh) S.bondScroll = ry + rowH - lh; }
  S.bondReveal = S.bondSel;
  S.bondScroll = clamp(S.bondScroll || 0, 0, maxS);
  S.listBox = { x: lx, y: ly, w: lw, h: lh, key: 'bondScroll', max: maxS };
  ctx.save(); ctx.beginPath(); ctx.rect(lx - 6, ly - 4, lw + 12, lh + 8); ctx.clip();
  list.forEach((id, i) => {
    const N = NPC_ROSTER[id], b = bondOf(p, id), r = { x: lx, y: ly + i * (rowH + gap) - S.bondScroll, w: lw, h: rowH };
    const pick = () => { if (S.bondSel !== id) { S.bondSel = id; S.bondLine = null; S.sfx('ui_card', { vol: 0.6 }); } };
    if (r.y + r.h < ly + 2 || r.y > ly + lh - 2) { S.hit('npc:' + id, r, pick, { off: true }); return; }
    const vis = { x: r.x, y: Math.max(r.y, ly), w: r.w, h: Math.min(r.y + r.h, ly + lh) - Math.max(r.y, ly) };
    const sel = S.bondSel === id, foc = S.isFocus('npc:' + id) || inR(S, vis), hero = isHeroNpc(id), gate = b.met && gateOf(p, id), vol = npcVol(id);
    ctx.fillStyle = sel ? 'rgba(255,226,160,0.8)' : foc ? 'rgba(255,240,210,0.6)' : hero ? 'rgba(255,236,220,0.42)' : 'rgba(255,248,230,0.35)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.lineWidth = sel || foc ? 3 : 1.5; ctx.strokeStyle = sel ? '#a06a2a' : foc ? '#c88a1a' : hero ? 'rgba(194,70,28,0.45)' : 'rgba(90,58,28,0.3)'; ctx.stroke();
    bondPortrait(ctx, id, r.x + 42, r.y + rowH / 2, 29, { silhouette: !b.met, ring: b.met ? N.color : '#6a6070' });
    if (hero) {   // hero tag: class icon under the portrait
      ctx.fillStyle = '#c2461c'; roundRect(ctx, r.x + 14, r.y + rowH - 20, 56, 18, 9); ctx.fill();
      text(ctx, 'HERO', r.x + 42, r.y + rowH - 10, { size: 12, font: 'body', weight: 800, color: '#fff', sw: 0 });
    } else if (vol > 1) volTag(ctx, vol, r.x + 12, r.y + rowH - 20, 60, 18, 12);   // V9: the NPC's volume
    text(ctx, b.met ? N.name : '???', r.x + 84, r.y + 25, { size: 23, color: b.met ? '#3a1a06' : '#8a7a68', sw: 0, align: 'left', maxWidth: lw - 210 });
    if (b.met && hero) text(ctx, tr(N.title), r.x + 84 + Math.min(lw - 210, measure(ctx, N.name, 23, 'display')) + 10, r.y + 26, { size: 15, font: 'body', weight: 800, italic: true, color: '#8a5a3a', sw: 0, align: 'left', maxWidth: Math.max(10, lw - 250 - measure(ctx, N.name, 23, 'display')) });
    const badge = (lab, col) => { const bw = Math.max(98, lab.length * 9.5 + 18); ctx.fillStyle = col; roundRect(ctx, r.x + lw - bw - 12, r.y + 44, bw, 26, 13); ctx.fill(); text(ctx, lab, r.x + lw - bw / 2 - 12, r.y + 58, { size: 15, font: 'body', weight: 800, color: '#fff', sw: 0 }); };
    if (b.met) {
      heartsRow(ctx, b.pts, r.x + 94, r.y + 56, 17);
      text(ctx, `${b.pts}%`, r.x + 206, r.y + 57, { size: 18, font: 'body', weight: 800, color: '#7a3a2a', sw: 0, align: 'left' });
      const cap = bondCap(p, id);
      if (cap && b.pts >= cap.max && b.pts < 100) padlock(ctx, r.x + 262, r.y + 56, 20, '#ff9a4a');   // V9: held by a favour
      const qi = questOf(p, id);
      if (b.recruited) badge(hero ? 'JOINED' : 'IN CAMP', hero ? '#b0742a' : '#3a8a3a');
      else if (gate) badge(gate.need > 1 ? `DUELS ${gate.have}/${gate.need}` : 'FIGHT FIRST', '#7a3a8a');
      else if (canInvite(p, id)) badge(hero ? 'RECRUIT!' : 'INVITE!', '#c2461c');
      else if (qi.state === 'ready') { const k = 1 + Math.sin(t * 6) * 0.1; ctx.save(); ctx.translate(r.x + lw - 30, r.y + 28); ctx.scale(k, k); ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fillStyle = '#e8a020'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#2a1406'; ctx.stroke(); text(ctx, '!', 0, 1, { size: 20, color: '#2a1406', sw: 0 }); ctx.restore(); }
    } else text(ctx, hero ? 'Meet them in a Hero Tale' : 'Not met yet', r.x + 84, r.y + 56, { size: 18, font: 'body', weight: 700, italic: true, color: '#8a7a68', sw: 0, align: 'left' });
    S.hit('npc:' + id, vis, pick);
  });
  ctx.restore();
  if (maxS > 0) {   // scrollbar
    const th = lh - 20, k = lh / total, ty = ly + 10 + (S.bondScroll / total) * th;
    ctx.fillStyle = 'rgba(90,58,28,0.18)'; roundRect(ctx, lx + lw + 8, ly + 10, 6, th, 3); ctx.fill();
    ctx.fillStyle = 'rgba(90,58,28,0.7)'; roundRect(ctx, lx + lw + 8, ty, 6, Math.max(30, th * k), 3); ctx.fill();
  }
  drawDetail(ctx, S, t, now, x + 490, y + 88, w - 516, h - 116);
}

/** V9: the bond bar's favour lock: hatched (locked) part past the cap + a padlock on it. */
function capLock(ctx, bx, by, bw, bh, cap, capped, t) {
  const pos = cap.max >= 99 ? 1 : cap.max / 100, lx = bx + bw * pos;
  if (pos < 1) {
    ctx.save(); roundRect(ctx, bx, by, bw, bh, bh / 2); ctx.clip();
    ctx.beginPath(); ctx.rect(lx, by, bx + bw - lx, bh); ctx.clip();
    ctx.fillStyle = 'rgba(60,40,20,0.22)'; ctx.fillRect(lx, by, bx + bw - lx, bh);
    ctx.strokeStyle = 'rgba(60,40,20,0.3)'; ctx.lineWidth = 3;
    for (let sx = lx - bh; sx < bx + bw + bh; sx += 10) { ctx.beginPath(); ctx.moveTo(sx, by + bh); ctx.lineTo(sx + bh, by); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#5a2a1a'; ctx.fillRect(lx - 1.5, by - 3, 3, bh + 6);
  }
  if (capped) glow(ctx, lx, by + bh / 2, 34, '#ff8a3a', 0.35 + Math.sin(t * 4) * 0.1);
  const k = capped ? 1 + Math.sin(t * 4) * 0.06 : 1;
  padlock(ctx, pos < 1 ? lx : lx - 2, by + bh / 2 - 1, 30 * k, capped ? '#ff9a4a' : '#ffcf4a');
}

/** V9 fetch favour card height (the checklist needs more room than one line of progress). */
function fetchLayout(ctx, fi, w) {
  const th = wrapText(ctx, tr(fi.quest.text), 0, 0, w - 88, 25, { size: 19, font: 'body', weight: 700, measureOnly: true });
  const rowH = fi.items.length > 3 ? 46 : 52, rowsTop = 49 + th;
  return { th, rowH, rowsTop, h: rowsTop + fi.items.length * rowH + 12 };
}
/** "Found at: A, B  +3" for a fetch row: places the player has unlocked first, then the NPC's own page, nearest first. */
function whereText(S, it, vol) {
  let locs = it.where && it.where.length ? it.where : whereToFind(it.id, 4);
  const un = (S.e && S.e.unlocked) || [];
  locs = locs.filter((l) => LOCATIONS[l]).sort((a, b) => (un.includes(b) - un.includes(a)) || (Math.abs(volOf(a) - vol) - Math.abs(volOf(b) - vol)));
  const names = locs.slice(0, 2).map((l) => LOCATIONS[l].name), more = locs.length - names.length;
  return `Found at: ${names.length ? names.join(', ') : '???'}${more > 0 ? `  +${more}` : ''}`;
}
/** V9: the fetch favour checklist (rows + per-row Give + Hand over / Complete!). */
function drawFetch(ctx, S, t, id, qi, fi, x, qy, w, L) {
  const N = NPC_ROSTER[id], vol = npcVol(id);
  text(ctx, `FAVOUR ${qi.index + 1} / ${N.quests.length}  ·  FETCH`, x + 44, qy + 24, { size: 18, font: 'body', weight: 800, color: '#a0361c', sw: 0, align: 'left' });
  text(ctx, `${fi.have} / ${fi.need} handed over`, x + w - 44, qy + 24, { size: 17, font: 'body', weight: 800, color: fi.ready ? '#2a7a2a' : '#7a4a1a', sw: 0, align: 'right' });
  wrapText(ctx, tr(fi.quest.text), x + 44, qy + 54, w - 88, 25, { size: 19, font: 'body', weight: 700, color: '#2a1a0e' });
  const rx = x + w - 262, rw = 222, left = rx - 18, rowsTop = qy + L.rowsTop, rh = L.rowH;
  fi.items.forEach((it, i) => {
    const ry = rowsTop + i * rh, done = it.left <= 0, cy1 = ry + rh * 0.34, cy2 = ry + rh * 0.76;
    ctx.fillStyle = done ? 'rgba(120,200,110,0.22)' : i % 2 ? 'rgba(255,248,230,0.28)' : 'rgba(255,248,230,0.5)';
    roundRect(ctx, x + 34, ry + 2, left - x - 34, rh - 4, 10); ctx.fill();
    const ts = rh - 10;
    itemTile(ctx, { id: it.id, n: 1 }, x + 40, ry + 5, ts, { count: false });
    if (done) check(ctx, x + 40 + ts - 4, ry + 10, 18);
    const nx = x + 48 + ts;
    text(ctx, itemName(it.id), nx, cy1, { size: 18, font: 'body', weight: 800, color: '#3a1a06', sw: 0, align: 'left', maxWidth: 140 });
    const bx = x + 252, bw = 110, bh = 12;   // given / need bar
    ctx.fillStyle = 'rgba(60,40,20,0.25)'; roundRect(ctx, bx, cy1 - bh / 2, bw, bh, bh / 2); ctx.fill();
    const k = it.need ? clamp(it.given / it.need, 0, 1) : 1;
    if (k > 0) { ctx.fillStyle = done ? '#3aa04a' : '#e8952a'; roundRect(ctx, bx, cy1 - bh / 2, Math.max(bh, bw * k), bh, bh / 2); ctx.fill(); }
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(60,30,10,0.45)'; roundRect(ctx, bx, cy1 - bh / 2, bw, bh, bh / 2); ctx.stroke();
    text(ctx, `${it.given} / ${it.need}`, bx + bw + 8, cy1 + 1, { size: 17, font: 'body', weight: 800, color: done ? '#2a7a2a' : '#5a2a10', sw: 0, align: 'left' });
    if (!done) {
      const cover = it.bag >= it.left;
      text(ctx, `in bag ${it.bag}`, bx + bw + 74, cy1 + 1, { size: 15, font: 'body', weight: 800, color: cover ? '#2a8a2a' : it.bag > 0 ? '#9a5a1a' : '#a04040', sw: 0, align: 'left', maxWidth: left - (bx + bw + 74) - 88 });
      text(ctx, whereText(S, it, vol), nx, cy2, { size: 14, font: 'body', weight: 700, italic: true, color: '#7a5a3a', sw: 0, align: 'left', maxWidth: left - nx - 92 });
      if (it.bag > 0) {   // per-row give: hand over just this item
        const gr = { x: left - 86, y: ry + (rh - 34) / 2, w: 80, h: 34 };
        pillButton(ctx, `Give ${Math.min(it.left, it.bag)}`, gr.x, gr.y, gr.w, gr.h, { sel: S.isFocus('qg:' + it.id) || inR(S, gr), color: '#b8742a', size: 16 });
        S.hit('qg:' + it.id, gr, () => handOver(S, id, it.id));
      }
    } else text(ctx, 'Done', nx, cy2, { size: 14, font: 'body', weight: 800, italic: true, color: '#2a7a2a', sw: 0, align: 'left' });
  });
  // Hand over (everything the bag can give) / Complete! (ready)
  const rowsH = fi.items.length * rh, br = S._fetchBtn = { x: rx, y: rowsTop + rowsH / 2 - 36, w: rw, h: 58 };
  if (fi.ready) {
    glow(ctx, br.x + br.w / 2, br.y + br.h / 2, br.w * 0.75, '#7dff8a', 0.3 + Math.sin(t * 4) * 0.1);
    pillButton(ctx, 'COMPLETE!', br.x, br.y, br.w, br.h, { sel: S.isFocus('quest') || inR(S, br), color: '#2e9447', size: 24 });
    S.hit('quest', br, () => S.questAction(id));
  } else {
    pillButton(ctx, fi.giveN > 0 ? `Hand over ${fi.giveN}` : 'Hand over', br.x, br.y, br.w, br.h, { sel: S.isFocus('quest') || inR(S, br), color: '#c27a1c', disabled: !fi.canGive, size: 22 });
    S.hit('quest', br, () => handOver(S, id));
  }
  const pk = fi.need ? fi.have / fi.need : 0, py = br.y + br.h + 18;   // overall progress
  ctx.fillStyle = 'rgba(60,40,20,0.25)'; roundRect(ctx, rx + 10, py - 5, rw - 20, 10, 5); ctx.fill();
  if (pk > 0) { ctx.fillStyle = fi.ready ? '#3aa04a' : '#e8952a'; roundRect(ctx, rx + 10, py - 5, Math.max(10, (rw - 20) * pk), 10, 5); ctx.fill(); }
}

function drawDetail(ctx, S, t, now, x, y, w, h) {
  const p = S.p, id = S.bondSel, N = NPC_ROSTER[id], b = bondOf(p, id), vol = npcVol(id);
  ctx.fillStyle = 'rgba(255,248,230,0.4)'; roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(90,58,28,0.35)'; ctx.stroke();
  // art (V9 4-pose sheets: 0 idle, 1 walk, 2 wave, 3 special -> talking = special, in camp = idle / wave)
  const ax = x + 170, ay = y + 400, four = (npcArt(id) || {}).frames === 4;
  glow(ctx, ax, ay - 160, 220, b.met ? N.color : '#6a6070', 0.28);
  ctx.fillStyle = 'rgba(60,40,20,0.12)'; ctx.beginPath(); ctx.ellipse(ax, ay, 120, 28, 0, 0, TAU); ctx.fill();
  drawNpc(ctx, id, ax, ay, { scale: 2.1, silhouette: !b.met, frame: S.bondTalkT > 0 && b.met ? (four ? 3 : 1) : b.recruited ? 2 * (Math.floor(t * 0.5) % 2) : 0, sy: 1 + Math.sin(t * 2.2) * 0.012 });
  const tx = x + 340, tw = w - 370;
  const arc = N.arc && ARC_BY_ID[N.arc];
  const home = LOCATIONS[N.home];
  if (!b.met) {
    chunky(ctx, '???', tx, y + 60, 54, { align: 'left' });
    if (vol > 1) volTag(ctx, vol, tx + 110, y + 44, 96, 30, 17);
    wrapText(ctx, arc ? 'A hero you have not met yet. Meet them in their Hero Tale (Story tab > Hero Tales). Befriend them to 100% and they join your party as a playable hero!'
      : 'You have not met this person yet. Meet them on a trip (an NPC encounter) or in the story.', tx, y + 130, tw, 30, { size: 23, font: 'body', weight: 700, color: '#4a3020' });
    const seen = home && S.e.unlocked.includes(N.home);
    text(ctx, seen ? `Often seen near: ${home.name}` : 'Often seen near: ???', tx, y + 290, { size: 22, font: 'body', weight: 800, color: '#7a4a1a', sw: 0, align: 'left' });
    if (arc) {   // V8: where their tale stands
      const open = arcState(p, arc.id).step >= 0, ab = arcAfterBeat(arc);
      text(ctx, open ? `Hero Tale: ${arc.title}` : `Hero Tale opens after: ${ab ? ab.title : '?'}`, tx, y + 330, { size: 22, font: 'body', weight: 800, color: open ? '#c2461c' : '#8a7a68', sw: 0, align: 'left', maxWidth: tw });
      if (open) {
        const r = { x: tx, y: y + 360, w: 260, h: 56 };
        pillButton(ctx, 'Open Hero Tale', r.x, r.y, r.w, r.h, { sel: S.isFocus('b:tale') || inR(S, r), color: '#c2461c', size: 22 });
        S.hit('b:tale', r, () => S.openTale(arc.id));
      }
    }
    return;
  }
  chunky(ctx, N.name, tx, y + 52, 48, { align: 'left', maxWidth: tw });
  const nw = Math.min(tw - 120, measure(ctx, N.name, 48, 'display'));
  if (arc) {   // V8: HERO ribbon next to the name
    ctx.fillStyle = '#c2461c'; roundRect(ctx, tx + nw + 16, y + 34, 96, 32, 16); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffe27a'; ctx.stroke();
    text(ctx, 'HERO', tx + nw + 64, y + 51, { size: 18, font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
  } else if (vol > 1) volTag(ctx, vol, tx + nw + 16, y + 35, 96, 30, 17);   // V9: VOL II-IV ribbon
  text(ctx, tr(N.title), tx, y + 96, { size: 23, font: 'body', weight: 800, italic: true, color: '#7a4a1a', sw: 0, align: 'left', maxWidth: tw });
  text(ctx, `Home: ${home ? home.name : '???'}`, tx, y + 128, { size: 20, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, align: 'left' });
  // bond bar (+ V9 favour padlock)
  const tier = tierOf(b.pts), by = y + 168, cap = bondCap(p, id), capped = !!(cap && b.pts >= cap.max && b.pts < 100);
  heartsRow(ctx, b.pts, tx + 12, by + 2, 24);
  text(ctx, tier.name, tx + 160, by + 3, { size: 24, color: tier.color, stroke: '#2a1406', sw: 4, align: 'left' });
  const bx = tx, bw = tw, bb = by + 26;
  ctx.fillStyle = 'rgba(60,40,20,0.25)'; roundRect(ctx, bx, bb, bw, 20, 10); ctx.fill();
  if (b.pts > 0) { const g = ctx.createLinearGradient(bx, 0, bx + bw, 0); g.addColorStop(0, '#ff9ac0'); g.addColorStop(1, '#ff4a7a'); ctx.fillStyle = g; roundRect(ctx, bx, bb, Math.max(20, bw * b.pts / 100), 20, 10); ctx.fill(); }
  if (cap) capLock(ctx, bx, bb, bw, 20, cap, capped, t);
  const pctX = cap && cap.max >= 99 ? bx + bw - 26 : bx + bw - 10;
  text(ctx, `${b.pts}%`, pctX, bb + 10, { size: 18, color: '#fff8e0', stroke: '#5a0a1a', sw: 3, align: 'right' });
  let sy = by + 78;
  if (capped) {   // the padlock line: grow the bond by doing their next favour
    padlock(ctx, tx + 10, by + 66, 20, '#ff9a4a');
    text(ctx, tr(cap.text || CAP_TEXT), tx + 26, by + 67, { size: 18, font: 'body', weight: 800, italic: true, color: '#a0361c', sw: 0, align: 'left', maxWidth: tw - 30 });
    sy += 24;
  }
  // backstory
  let ss = 20, sl = 27;   // long backstories (Thai) drop a size so the likes row stays clear
  if (wrapText(ctx, tr(N.story), tx, sy, tw, sl, { size: ss, font: 'body', weight: 600, measureOnly: true }) > sl * 4) { ss = 18; sl = 24; }
  const sh = wrapText(ctx, tr(N.story), tx, sy, tw, sl, { size: ss, font: 'body', weight: 600, color: '#2a1a0e' });
  // likes (+ V9 loved item)
  const ly = Math.max(by + 200, sy + sh - 4);
  text(ctx, 'Likes:', tx, ly + 22, { size: 21, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, align: 'left' });
  N.likes.forEach((m, i) => { itemTile(ctx, { id: m, n: S.countOf(m) }, tx + 80 + i * 62, ly, 54, { count: true }); });
  if (N.loved) {
    const lx2 = tx + 80 + N.likes.length * 62 + 18;
    text(ctx, 'Loved:', lx2, ly + 22, { size: 21, font: 'body', weight: 800, color: '#b0204a', sw: 0, align: 'left' });
    const tx2 = lx2 + measure(ctx, 'Loved:', 21, 'body', 800) + 10;
    glow(ctx, tx2 + 27, ly + 27, 44, '#ff6a9a', 0.25);
    itemTile(ctx, { id: N.loved, n: S.countOf(N.loved) }, tx2, ly, 54, { count: true });
    heart(ctx, tx2 + 50, ly + 4, 20, true);
  }
  // quest
  const qi = questOf(p, id), qy = ly + 74, gate = gateOf(p, id);
  const fi = !gate && qi.state !== 'complete' ? fetchInfo(p, id) : null, FL = fi ? fetchLayout(ctx, fi, w) : null;
  const qh = FL ? FL.h : 128;
  ctx.fillStyle = fi && fi.ready ? 'rgba(120,200,110,0.18)' : 'rgba(232,160,32,0.16)'; roundRect(ctx, x + 20, qy, w - 40, qh, 14); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = fi && fi.ready ? '#3a9a3a' : '#c88a1a'; ctx.stroke();
  if (gate) {   // V8: Rook / Morgash - the bond is frozen until their tale battles are won
    text(ctx, gate.need > 1 ? `RESPECT FIRST  ·  DUELS WON ${gate.have} / ${gate.need}` : 'RESPECT FIRST  ·  FIGHT HIM IN HIS HERO TALE', x + 44, qy + 24, { size: 18, font: 'body', weight: 800, color: '#7a3a8a', sw: 0, align: 'left' });
    wrapText(ctx, tr(gate.text), x + 44, qy + 56, w - 330, 26, { size: 20, font: 'body', weight: 700, color: '#2a1a0e' });
    const r = { x: x + w - 260, y: qy + 36, w: 220, h: 56 };
    pillButton(ctx, 'Open Hero Tale', r.x, r.y, r.w, r.h, { sel: S.isFocus('quest') || inR(S, r), color: '#7a3a8a', size: 22 });
    S.hit('quest', r, () => S.openTale(gate.arc));
  } else if (qi.state === 'complete' || !qi.quest) {
    const msg = b.recruited ? (arc ? 'They joined your party: a playable hero!' : 'They live in your camp!')
      : b.pts >= 100 ? (arc && !taleDone(p, id) ? `Finish the Hero Tale "${arc.title}" to recruit them!` : arc ? 'Recruit them into your party!' : 'Invite them to live in your camp!') : 'Keep chatting to reach 100%.';
    text(ctx, 'All favours done. ' + msg, x + 44, qy + 64, { size: 22, font: 'body', weight: 800, color: '#2a7a2a', sw: 0, align: 'left', maxWidth: w - 90 });
  } else if (fi) drawFetch(ctx, S, t, id, qi, fi, x, qy, w, FL);
  else {
    const q = qi.quest, L = q.loc && LOCATIONS[q.loc], ln = L ? L.name : '???', n = Math.max(1, qi.need || 1);
    text(ctx, `FAVOUR ${qi.index + 1} / ${N.quests.length}`, x + 44, qy + 24, { size: 18, font: 'body', weight: 800, color: '#a0361c', sw: 0, align: 'left' });
    wrapText(ctx, tr(q.text), x + 44, qy + 56, w - 330, 26, { size: 20, font: 'body', weight: 700, color: '#2a1a0e' });
    const prog = q.type === 'bring' ? `${itemName(q.item)} ${Math.min(qi.have, qi.need)} / ${qi.need}`
      : q.type === 'explore' ? (n > 1 ? `Explore ${ln}  ·  trips ${qi.have} / ${n}` : `Explore ${ln}`)
        : q.type === 'win' ? (n > 1 ? `Win ${n} fights at ${ln}  ·  won ${qi.have} / ${n}` : `Win a fight at ${ln}`) : '';
    text(ctx, prog, x + 44, qy + 108, { size: 18, font: 'body', weight: 800, color: qi.state === 'ready' ? '#2a7a2a' : '#7a4a1a', sw: 0, align: 'left', maxWidth: w - 330 });
    const r = { x: x + w - 260, y: qy + 36, w: 220, h: 56 };
    pillButton(ctx, qi.state === 'ready' ? 'TURN IN' : q.type === 'bring' ? 'Need items' : 'Show on map', r.x, r.y, r.w, r.h, { sel: S.isFocus('quest') || inR(S, r), color: qi.state === 'ready' ? '#2e9447' : '#8a5a2a', size: 22 });
    S.hit('quest', r, () => S.questAction(id));
  }
  // actions: Talk, Gift (V9: the curve's cost; locked while capped), Loved gift (V9), Trade / Invite / Hero Tale
  const ay2 = qy + qh + 18, gi = giftInfo(p, id, now);
  const acts = [['talk', 'Talk', '#3a6aaa', () => S.talk(id)]];
  if (b.pts < 100) {   // best friends need no more gifts
    acts.push(['gift', `Gift ${gi.cost} ${itemName(gi.item)}`, gi.ok ? '#c2461c' : '#8a7a68', () => giftAct(S, id, now), { disabled: gi.capped, lock: gi.capped }]);
    if (gi.loved && gi.loved.have > 0) acts.push(['loved', `Loved gift +${gi.loved.gain}%`, gi.loved.ok ? '#d2306a' : '#8a7a68', () => lovedAct(S, id, now), { disabled: gi.capped, lock: gi.capped, item: gi.loved.id }]);
  }
  if (b.recruited && id === 'goblin') { const ti = tradeInfo(p, now); acts.push(['trade', ti.used ? 'Traded today' : `Trade ${ti.need} ${itemName(ti.give)}`, ti.ok ? '#8a5aff' : '#8a7a68', () => S.trade()]); }
  else if (canInvite(p, id)) acts.push(['invite', arc ? 'RECRUIT TO PARTY' : 'INVITE TO CAMP', '#e8a020', () => S.invite(id)]);
  else if (arc && !b.recruited && b.pts >= 100 && !taleDone(p, id)) acts.push(['tale', 'Finish Hero Tale', '#c2461c', () => S.openTale(arc.id)]);
  const bw2 = (w - 40 - (acts.length - 1) * 14) / acts.length;
  let giftCx = null;
  acts.forEach(([aid, label, col, act, o = {}], i) => {
    const r = { x: x + 20 + i * (bw2 + 14), y: ay2, w: bw2, h: 58 }, sel = S.isFocus('b:' + aid) || inR(S, r);
    if (aid === 'invite') glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.7, '#ffd23f', 0.3 + Math.sin(t * 4) * 0.1);
    if (aid === 'gift') giftCx = r.x + r.w / 2;
    if (o.item) {   // loved gift: the item + a heart on the left of the label
      pillButton(ctx, '', r.x, r.y, r.w, r.h, { sel, color: col, disabled: o.disabled });
      const s = r.h - 18;
      itemTile(ctx, { id: o.item, n: 1 }, r.x + 14, r.y + 9, s, { count: false, faded: o.disabled });
      heart(ctx, r.x + 14 + s - 2, r.y + 12, 16, true);
      text(ctx, label, r.x + 14 + s + (r.w - 14 - s) / 2, r.y + r.h / 2 + 1, { size: 20, color: o.disabled ? '#b8ab98' : '#fff8e0', stroke: '#1a0d06', sw: 4, maxWidth: r.w - s - 34 });
    } else pillButton(ctx, label, r.x, r.y, r.w, r.h, { sel, color: col, size: 21, disabled: o.disabled });
    if (o.lock) padlock(ctx, r.x + r.w - 16, r.y + 8, 26, '#ff9a4a');
    S.hit('b:' + aid, r, act);
  });
  if (giftCx != null && gi.left < 2) text(ctx, `${gi.left} gift${gi.left === 1 ? '' : 's'} left today`, giftCx, ay2 + 72, { size: 16, font: 'body', weight: 700, italic: true, color: '#7a4a1a', sw: 0 });
  // perk + chat (as many recent lines as fit)
  const py = ay2 + 96, bottom = y + h - 14;
  const perk = PERKS[N.perk];
  if (py < bottom) {
    text(ctx, arc ? (b.recruited ? 'In your party: a PLAYABLE hero (Heroes tent, lobby)' : 'At 100% + tale complete: joins your party as a PLAYABLE hero')
      : (b.recruited ? 'Camp perk (active): ' : 'Camp perk at 100%: ') + (perk ? perk.name : '-'), x + 24, py, { size: 20, font: 'body', weight: 800, color: b.recruited ? '#2a7a2a' : '#7a4a1a', sw: 0, align: 'left', maxWidth: w - 48 });
  }
  const recent = b.lines.slice(-2).reverse();
  recent.forEach((l, i) => {
    const ly2 = py + 36 + i * 30;
    if (ly2 + 10 > bottom) return;
    text(ctx, '"' + tr(l) + '"', x + 24, ly2, { size: 19, font: 'body', weight: 700, italic: true, color: i ? '#8a6a4a' : '#4a3020', sw: 0, align: 'left', maxWidth: w - 48 });
  });
  // talk bubble over the art
  if (S.bondLine && S.bondLine.id === id && S.bondLine.t < 4) {
    const a = clamp((4 - S.bondLine.t) / 0.4, 0, 1);
    speechBubble(ctx, S.bondLine.text, ax + 40, ay - 290, { size: 22, maxW: 360, alpha: a, pop: Math.min(1, S.bondLine.t / 0.15) });
  }
}
