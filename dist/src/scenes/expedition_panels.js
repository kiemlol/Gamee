// EXPEDITIONS panels (scenes/expedition.js): the right column (title, location card, parties, buttons) and the modals
// (party picker, report / log with the Claim button, camp upgrade + workshop). Every interactive rect is registered with
// S.hit(id, rect, act) so mouse, keyboard and gamepad share one focus model. UI text is English; story lines, NPC texts
// and location blurbs go through tr() (Thai in th mode, src/i18n/th_expedition.js).
// V9: the column header shows the map page's book + volume title (game/expedition.js pagesOf / pageInfo); the camp card
// counts the places of the current page; Vol 2-4 place names go through tr() (placeLabel); party rows on another page
// carry its ribbon numeral. Report (U4, docs/STORY_V9.md §11b): encounter lines coloured by rarity / tier with a small
// badge (Uncommon / Rare visitor / Legendary / Event), a gold LEGENDARY banner when the trip met a legendary.
import { DUNGEONS, DUNGEON_ORDER } from '../game/exp_dungeon.js';   // Explore dungeons: an ENTER DUNGEON button on their places
import { EXPLORE_STORY, EXPLORE_NPCS } from '../data/config.js';
import { W, H } from '../core/engine.js';
import { assets } from '../core/assets.js';
import { tr } from '../core/i18n.js';
import { text, panel, glow, roundRect, measure, wrapText, wrapHeight, bar, drawSprite, rgba } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { HEROES, heroDrawScale } from '../data/heroes.js';
import { itemName } from '../data/items.js';
import { LOCATIONS, EXP_TYPES, STANCES, STANCE_ORDER, CAMP, CAMP_ID, DANGER, PARTY_MAX, PICKAXE_ID, PICKAXE_BONUS, HEAL_HERBS, MOON_ID, MAPS, volOf, locsOfVol } from '../data/expeditions.js';
import {
  locState, progressOf, maxParties, heroState, roster, upgradeInfo, pickaxeInfo, fmtDur, fmtLen, lineText,
  pagesOf, placesExplored, pageCamp, ENC_NPCS,
} from '../game/expedition.js';
import { VOLUMES } from '../data/explore_story.js';
import { EVENTS_V } from '../data/expeditions_v9_text.js';
import { heroData, tickStamina } from '../game/profile.js';
import { countOf } from '../game/inventory.js';
import { chunky, cream, glyph, drawKeys, stamp, anyTok, CREAM } from './screens_ui.js';
import { heroHead, levelPill, itemTile, goldPill, goldCoin } from './hub_ui.js';
import { pillButton, backButton } from './hub_items.js';
import { COL, dangerRow, verdict, rewardPreview, moonTile, typeOf, linksOf, placeLabel, mapArt, ROMAN, pinXY } from './expedition_ui.js';
import { fightAlert } from './expedition_fight.js';
import { storyBattleAt, nextUnseen, objectiveInfo, volumeProgress } from '../game/explore_story.js';
import { arcUnseenCount } from '../game/explore_arcs.js';
import { NPC_ORDER } from '../data/explore_npcs.js';
import { questOf, canInvite, bondOf } from '../game/explore_bonds.js';
import { npcHead, heartMeter } from './town_bond.js';   // Upgrade Explore = Margaret's Town Friendship
import { TOWN_NPCS } from '../data/town_npcs.js';
import { townInfo } from '../game/town_bonds.js';

const X0 = COL.x + 12, CW = COL.w - 26;
const TAU = Math.PI * 2;
const hname = (id) => (HEROES[id] && HEROES[id].name) || id;
const placeName = (id) => (id === CAMP_ID ? CAMP.name : placeLabel(id));
const inR = (S, r) => S.ptr && S.ptr.in(r);

/** Loot tile: items, Sun / Star Tokens (itemTile knows them) or Silver Tokens (moonTile). */
function lootTile(ctx, x, y, size, e, opts = {}) {
  if (e.id === MOON_ID) moonTile(ctx, x, y, size, e.n || 0);
  else itemTile(ctx, e.base ? e : { id: e.id, n: e.n == null ? 1 : e.n }, x, y, size, Object.assign({ count: e.n != null }, opts));
}
/** Cut a line to fit maxW (adds "..."); Thai text without spaces is cut by characters. */
export function fitText(ctx, s, size, maxW, font = 'body', weight = 700) {
  if (measure(ctx, s, size, font, weight, true) <= maxW) return s;
  const parts = Array.from(s);
  let lo = 0, hi = parts.length;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (measure(ctx, parts.slice(0, mid).join('') + '...', size, font, weight, true) <= maxW) lo = mid; else hi = mid - 1; }
  return parts.slice(0, lo).join('').replace(/\s+$/, '') + '...';
}
/** Translated story line of an event (vars filled, hero names stay Latin). */
export function evText(ev) { return lineText(tr(ev.key || ''), ev.vars || {}, tr); }

// ------------------------------------------------------------------ right column
export function drawColumn(ctx, S, t, now) {
  const p = S.p, e = S.e;
  // backdrop
  const g = ctx.createLinearGradient(COL.x - 40, 0, COL.x + 30, 0);
  g.addColorStop(0, 'rgba(14,10,16,0)'); g.addColorStop(1, 'rgba(14,10,16,0.92)');
  ctx.fillStyle = g; ctx.fillRect(COL.x - 40, 0, 70, H);
  ctx.fillStyle = 'rgba(14,10,16,0.92)'; ctx.fillRect(COL.x + 30, 0, W - COL.x - 30, H);
  // title (V9: the map page's book + volume title)
  const pg = pagesOf(p).cur, M = MAPS[pg] || MAPS[1], V = VOLUMES[pg] || VOLUMES[1];
  ctx.fillStyle = M.ribbon; ctx.beginPath(); ctx.moveTo(X0 + 8, 6); ctx.lineTo(X0 + 26, 6); ctx.lineTo(X0 + 26, 32); ctx.lineTo(X0 + 17, 26); ctx.lineTo(X0 + 8, 32); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  text(ctx, EXPLORE_STORY ? `EXPLORE  ·  ${tr(M.book).toUpperCase()}  ·  ${tr(M.title)}` : 'EXPLORE', X0 + 34, 19, { size: 17, font: 'body', weight: 800, color: '#ffe08a', sw: 0, align: 'left', maxWidth: CW - 120 });
  chunky(ctx, EXPLORE_STORY ? tr(V.title) : tr(M.title), X0 + 8, 50, 30, { align: 'left', maxWidth: CW - 96 });   // story off: the map's own name (Jizhou), no volume title
  drawTabs(ctx, S, t, now, X0, 74, CW - 70);
  const bb = backButton(ctx, W - 50, 52, 30, S.isFocus('back') || inR(S, { x: W - 84, y: 18, w: 68, h: 68 }));
  S.hit('back', bb, () => S.back(), { noFocus: S.mode !== 'map' });
  let px = X0 + 6;
  px += goldPill(ctx, p.gold || 0, px, 130, { size: 20 }) + 10;
  const moon = String(S.game.save.feathers || 0), mw = measure(ctx, moon, 20, 'display') + 58;
  ctx.fillStyle = 'rgba(16,8,6,0.78)'; roundRect(ctx, px, 114, mw, 32, 16); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(168,184,255,0.6)'; ctx.stroke();
  if (assets.has('icons/feather')) { const im = assets.img('icons/feather'), k = 26 / Math.max(im.width, im.height); ctx.drawImage(im, px + 6, 130 - (im.height * k) / 2, im.width * k, im.height * k); }
  text(ctx, moon, px + 38, 131, { size: 20, color: '#d8e0ff', stroke: '#14102a', sw: 4, align: 'left' });
  px += mw + 10;
  const cl = `Explore Lv ${maxParties(p)}`, cw = measure(ctx, cl, 19, 'body', 800) + 26;
  ctx.fillStyle = '#5a3a1c'; roundRect(ctx, px, 114, cw, 32, 16); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
  text(ctx, cl, px + cw / 2, 131, { size: 19, font: 'body', weight: 800, color: '#ffe27a', sw: 0 });
  drawDetail(ctx, S, t, now, 164);
  drawParties(ctx, S, t, now, 624);
  // bottom buttons
  const bw = (CW - 20) / 3, by = 994;
  const btns = [['upgrade', 'Upgrade', 'U', () => S.openMargaret()], ['box', 'Claim Box', 'C', () => S.takeBox()], ['logs', 'Logs', 'L', () => S.openLog(e.logs.length - 1)]];
  btns.forEach(([id, label, key, act], i) => {
    const r = { x: X0 + i * (bw + 10), y: by, w: bw, h: 50 };
    const sel = S.mode === 'map' && (S.isFocus('btn:' + id) || inR(S, r));
    pillButton(ctx, label, r.x, r.y, r.w, r.h, { sel, color: id === 'box' && e.claim.length ? '#b0702a' : '#5a3a1c', size: 21 });
    drawKeys(ctx, [key], r.x - 2, r.y - 2, 17);
    if (id === 'box' && e.claim.length) { badge(ctx, r.x + r.w - 6, r.y + 4, e.claim.length); }
    if (S.mode === 'map') S.hit('btn:' + id, r, act);
  });
  const pad = anyTok('confirm').startsWith('pad:');
  const pages = pagesOf(p).open.length > 1 && S.tab === 'map';   // V9: flipping map pages
  text(ctx, pad ? `Stick: move  ·  A: select  ·  B: back  ·  ${pages ? 'LT / RT: page' : 'Y: upgrade  ·  X: logs'}` : `Arrows / mouse: move  ·  ${pages ? '[ ]: page  ·  ' : ''}Enter: select  ·  Esc: back`,
    X0 + CW / 2, 1062, { size: 17, font: 'body', weight: 700, color: '#bfae8c', sw: 0, maxWidth: CW });
}
/** Explore v2 tabs MAP / STORY / BONDS (Tab key, pad LB / RB) with "!" / NEW dots. */
function drawTabs(ctx, S, t, now, x, y, w) {
  const p = S.p, tabs = [['map', 'Map']].concat(EXPLORE_STORY ? [['story', 'Story']] : [], EXPLORE_NPCS ? [['bonds', 'Bonds']] : []);   // (2026-10-30: old story + NPCs off)   // (no STAGES tab: the old Story mode is out (user 2026-10-29: "เนื้อเรื่องเก่า Odo/Nell อะไรพวกนี้เอาออกหมดก่อน"))
  const tw = (w - 24) / 3;
  const fights = S.e.active.some((a) => progressOf(a, now).paused);
  const dots = {
    map: fights ? 'fight' : S.e.active.some((a) => progressOf(a, now).done) ? 'ready' : null,
    story: nextUnseen(p) >= 0 || arcUnseenCount(p) > 0 ? 'new' : null,   // V8: Hero Tale scenes too
    bonds: NPC_ORDER.some((id) => bondOf(p, id).met && (questOf(p, id).state === 'ready' || canInvite(p, id))) ? 'ready' : null,
  };
  tabs.forEach(([id, label], i) => {
    const r = { x: x + i * (tw + 8), y, w: tw, h: 34 }, on = S.tab === id, foc = S.mode === 'map' && (S.isFocus('tab:' + id) || inR(S, r));
    ctx.fillStyle = on ? '#c88a1a' : foc ? 'rgba(120,80,30,0.9)' : 'rgba(40,28,22,0.9)'; roundRect(ctx, r.x, r.y, r.w, r.h, 17); ctx.fill();
    ctx.lineWidth = on || foc ? 3 : 2; ctx.strokeStyle = on ? '#ffe27a' : foc ? '#ffd23f' : 'rgba(255,210,140,0.35)'; ctx.stroke();
    text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 21, color: on ? '#2a1406' : '#f6ead0', stroke: on ? null : '#120a08', sw: on ? 0 : 3 });
    const d = dots[id];
    if (d === 'fight') fightAlert(ctx, r.x + r.w - 6, r.y + 2, 11, t);
    else if (d) { const k = 1 + Math.sin(t * 6) * 0.12; ctx.beginPath(); ctx.arc(r.x + r.w - 6, r.y + 3, 9 * k, 0, TAU); ctx.fillStyle = d === 'new' ? '#c2361c' : '#e8a020'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke(); }
    if (id === 'stages') { const k = 1 + Math.sin(t * 4) * 0.1; ctx.beginPath(); ctx.arc(r.x + r.w - 6, r.y + 3, 8 * k, 0, TAU); ctx.fillStyle = '#4ab0e0'; ctx.fill(); }
    if (S.mode === 'map') S.hit('tab:' + id, r, () => S.setTab(id));
  });
  drawKeys(ctx, ['Tab'], x + w + 10, y + 17, 17);
}
function badge(ctx, x, y, n) {
  ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fillStyle = '#c2361c'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
  text(ctx, n > 99 ? '99+' : String(n), x, y + 1, { size: n > 9 ? 13 : 16, color: '#fff', sw: 0 });
}

/** Banner: the painted map (of the place's page; the camp = the current page's camp) zoomed on a place (fogged + "?"
 *  for unexplored ones). */
function banner(ctx, id, x, y, w, h, fog, pg = 1) {
  const v = id === CAMP_ID ? pg : volOf(id), n = id === CAMP_ID ? pageCamp(pg) : LOCATIONS[id], art = mapArt(v);
  ctx.save(); roundRect(ctx, x, y, w, h, 12); ctx.clip();
  if (assets.has(art)) {
    const img = assets.img(art), sw = w * 1.45, sh = h * 1.45;
    const sx = clamp(n.x * img.width - sw / 2, 0, img.width - sw), sy = clamp(n.y * img.height - sh * 0.55, 0, img.height - sh);
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  } else { ctx.fillStyle = '#3a5a32'; ctx.fillRect(x, y, w, h); }
  if (fog) { ctx.fillStyle = 'rgba(200,210,228,0.82)'; ctx.fillRect(x, y, w, h); text(ctx, '?', x + w / 2, y + h / 2, { size: 80, color: '#e8eefc', stroke: '#2a3346', sw: 8 }); }
  const g = ctx.createLinearGradient(0, y + h * 0.35, 0, y + h);
  g.addColorStop(0, 'rgba(8,4,10,0)'); g.addColorStop(1, 'rgba(8,4,10,0.85)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.lineWidth = 4; ctx.strokeStyle = '#1a0f0a'; roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}
function typePill(ctx, label, color, x, y) {
  const w = measure(ctx, label, 18, 'body', 800) + 24;
  ctx.fillStyle = rgba(color, 0.92); roundRect(ctx, x, y, w, 28, 14); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  text(ctx, label, x + w / 2, y + 15, { size: 18, font: 'body', weight: 800, color: '#1a0d06', sw: 0 });
  return w;
}

function drawDetail(ctx, S, t, now, y0) {
  const p = S.p, e = S.e, id = S.sel, h = 448, x = X0, w = CW;
  panel(ctx, x, y0, w, h, 'parchment', { seed: 71 });
  const state = locState(p, id), fog = state !== 'unlocked', pg = pagesOf(p).cur;
  const bx = x + 16, bw = w - 32, bh = 122;
  banner(ctx, id, bx, y0 + 16, bw, bh, fog && id !== CAMP_ID, pg);
  const ty = typeOf(id);
  if (id === CAMP_ID) {
    typePill(ctx, 'Home', '#ffd890', bx + 10, y0 + 26);
    chunky(ctx, CAMP.name, bx + 14, y0 + 16 + bh - 26, 30, { align: 'left', maxWidth: bw - 24 });
    const u = upgradeInfo(p), pick = countOf(p, PICKAXE_ID);
    let ry = y0 + bh + 54;
    const row = (label, val, col) => { text(ctx, label, x + 30, ry, { size: 22, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, align: 'left' }); text(ctx, val, x + w - 30, ry, { size: 22, font: 'body', weight: 800, color: col || '#2a1a0e', sw: 0, align: 'right' }); ry += 34; };
    row('Explore', `Lv ${u.level} / ${u.max}`);
    row('Parties out', `${e.active.length} / ${maxParties(p)}`, e.active.length >= maxParties(p) ? '#b0402a' : '#2e7a3a');
    row('Miner\'s Pickaxes', `x${pick}`);
    row('Claim Box', e.claim.length ? `${e.claim.length} waiting` : 'empty', e.claim.length ? '#b0702a' : null);
    const pe = placesExplored(p, pg);   // V9: places of the current map page
    row(`Places explored (${ROMAN[pg]})`, `${pe.n} / ${pe.total}`);
    const vp = volumeProgress(p, pg);   // V9: the page's volume story progress
    row(`Story, Volume ${ROMAN[pg]}`, vp.state === 'done' ? 'Complete' : `${vp.done} / ${vp.total}`, vp.state === 'done' ? '#2e7a3a' : null);
    const r = { x: x + 60, y: y0 + h - 70, w: w - 120, h: 54 };
    pillButton(ctx, 'CAMP & WORKSHOP', r.x, r.y, r.w, r.h, { sel: S.mode === 'map' && (S.isFocus('send') || inR(S, r)), color: '#8a5a2a', size: 24 });
    if (S.mode === 'map') S.hit('send', r, () => S.openCamp());
    return;
  }
  const L = LOCATIONS[id];
  if (fog) {
    typePill(ctx, 'Unexplored', '#b8c4dc', bx + 10, y0 + 26);
    chunky(ctx, '???', bx + 14, y0 + 16 + bh - 26, 34, { align: 'left' });
    const near = linksOf(id).filter((n) => n !== CAMP_ID && locState(p, n) === 'unlocked').map(placeName);
    wrapText(ctx, 'Hidden in the fog. Send a party to a neighbouring place: when they come home, the places next to it appear on the map.', x + 30, y0 + bh + 60, w - 60, 28, { size: 21, font: 'body', weight: 700, color: '#3a2a1a' });
    if (near.length) wrapText(ctx, 'Scout from: ' + near.join(', '), x + 30, y0 + bh + 196, w - 60, 28, { size: 21, font: 'body', weight: 800, color: '#7a4a1a' });
    return;
  }
  typePill(ctx, ty.name, ty.color, bx + 10, y0 + 26);
  chunky(ctx, placeLabel(id), bx + 14, y0 + 16 + bh - 26, 30, { align: 'left', maxWidth: bw - 24 });
  // danger + duration
  let ry = y0 + bh + 44;
  const d = dangerRow(ctx, L.danger, x + 36, ry, 9);
  text(ctx, d.name, x + 36 + 5 * 19 + 8, ry + 1, { size: 21, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, align: 'left' });
  const lenS = fmtLen(L.minutes);
  glyph(ctx, 'hourglass', x + w - 44 - measure(ctx, lenS, 22, 'body', 800), ry, 22, '#5a3a1c');
  text(ctx, lenS, x + w - 30, ry + 1, { size: 22, font: 'body', weight: 800, color: '#2a1a0e', sw: 0, align: 'right' });
  // power: recommended vs the best free party you have
  ry += 38;
  const free = roster(p).filter((h) => heroState(p, h, now).kind === 'free').map((h) => S.pow(h)).sort((a, b) => b - a).slice(0, PARTY_MAX);
  const best = free.reduce((s, v) => s + v, 0), vd = verdict(best, L.rec);
  text(ctx, `Rec. power ${L.rec}`, x + 30, ry, { size: 21, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, align: 'left' });
  text(ctx, best ? `Your best ${best}` : 'No free heroes', x + w - 30, ry, { size: 21, font: 'body', weight: 800, color: best ? vd.color : '#b0402a', sw: 0, align: 'right' });
  // rewards
  ry += 22;
  const rw = rewardPreview(id), ts = 52;
  rw.forEach((r, i) => lootTile(ctx, x + 30 + i * (ts + 8), ry, ts, { id: r.id }, { count: false }));
  text(ctx, ty.gives, x + 30, ry + ts + 16, { size: 18, font: 'body', weight: 800, italic: true, color: '#7a5a3a', sw: 0, align: 'left', maxWidth: w - 60 });
  // story blurb (Thai in th mode); V9 blurbs are longer: smaller type, clipped above the button
  const dg = DUNGEON_ORDER.find((k) => DUNGEONS[k].loc === id);   // this place holds a dungeon (Zombie Mine / Waterfall Cave)
  const by0 = ry + ts + 42, room = y0 + h - 70 - by0 + 10 - (dg ? 60 : 0), blurb = tr(L.blurb);
  let fs = 19, lh = 24;
  if (wrapHeight(ctx, blurb, w - 60, lh, { size: fs, font: 'body', weight: 600 }) > room) { fs = 17; lh = 21; }
  ctx.save(); ctx.beginPath(); ctx.rect(x, by0 - 14, w, room + 2); ctx.clip();
  wrapText(ctx, blurb, x + 30, by0 - (fs < 19 ? 2 : 0), w - 60, lh, { size: fs, font: 'body', weight: 600, color: '#2a1a0e' });
  ctx.restore();
  // action
  const a = e.active.find((q) => q.loc === id);
  const r = { x: x + 50, y: y0 + h - 64, w: w - 100, h: 50 };
  if (dg) {   // the dungeon gate (scenes/dungeon.js)
    const dr = { x: r.x, y: r.y - 60, w: r.w, h: 50 }, dsel = S.mode === 'map' && (S.isFocus('dungeon') || inR(S, dr));
    glow(ctx, dr.x + dr.w / 2, dr.y + dr.h / 2, dr.w * 0.55, DUNGEONS[dg].col, 0.18 + Math.sin(t * 3) * 0.06);
    pillButton(ctx, `ENTER ${DUNGEONS[dg].name.toUpperCase()}`, dr.x, dr.y, dr.w, dr.h, { sel: dsel, color: dg === 'zombie' ? '#3a7a3a' : '#2a6a9a', size: 22 });
    if (S.mode === 'map') S.hit('dungeon', dr, () => { S.game.audio.sfx('ui_confirm'); S.game.goto('dungeon', { dg, back: 'expedition' }, 'iris'); });
  }
  const sel = S.mode === 'map' && (S.isFocus('send') || inR(S, r));
  const sb = storyBattleAt(p, id), oi = objectiveInfo(p);
  if (sb || oi.loc === id) {   // story ribbon on the banner
    const lab = sb ? (sb.side ? 'HERO TALE BATTLE' : 'STORY BATTLE') : 'STORY', lw = measure(ctx, lab, 18, 'body', 800) + 26;
    ctx.fillStyle = sb ? '#c2361c' : '#c88a1a'; roundRect(ctx, bx + bw - lw - 10, y0 + 26, lw, 28, 14); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffe27a'; ctx.stroke();
    text(ctx, lab, bx + bw - 10 - lw / 2, y0 + 41, { size: 18, font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
  }
  if (a && progressOf(a, now).paused) {
    glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.6, '#ff3b3b', 0.25 + Math.sin(t * 6) * 0.08);
    pillButton(ctx, 'FIGHT!', r.x, r.y, r.w, r.h, { sel, color: '#c2361c', size: 28 });
    fightAlert(ctx, r.x + 6, r.y + 6, 14, t);
    if (S.mode === 'map') S.hit('send', r, () => S.openFight(a.id));
  } else if (a) {
    const pr = progressOf(a, now);
    pillButton(ctx, pr.done ? 'PARTY IS BACK!' : `${pr.returning ? 'RETURNING' : 'EXPLORING'} · ${fmtDur(pr.remainMs)}`, r.x, r.y, r.w, r.h, { sel, color: pr.done ? '#c88a1a' : pr.returning ? '#9a3a2a' : '#3a5a8a', size: 22 });
    if (S.mode === 'map') S.hit('send', r, () => S.openReport(a.id));
  } else {
    const full = e.active.length >= maxParties(p);
    pillButton(ctx, full ? 'ALL PARTIES OUT' : 'SEND PARTY', r.x, r.y, r.w, r.h, { sel, color: full ? '#6a5a48' : '#2e9447', size: 26 });
    if (S.mode === 'map') S.hit('send', r, () => S.openPick(id));
  }
}

function drawParties(ctx, S, t, now, y0) {
  const p = S.p, e = S.e, max = maxParties(p);
  cream(ctx, `PARTIES  ${e.active.length} / ${max}`, X0 + 8, y0 + 14, 26, { align: 'left' });
  const ch = 104, gap = 8;
  for (let i = 0; i < 3; i++) {
    const y = y0 + 34 + i * (ch + gap), x = X0, w = CW, a = e.active[i];
    const r = { x, y, w, h: ch };
    if (i >= max) {   // locked slot
      ctx.fillStyle = 'rgba(30,22,20,0.7)'; roundRect(ctx, x, y, w, ch, 16); ctx.fill();
      ctx.setLineDash([8, 8]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(200,170,120,0.4)'; ctx.stroke(); ctx.setLineDash([]);
      glyph(ctx, 'shield', x + 46, y + ch / 2, 34, '#8a7a68');
      text(ctx, `Party slot ${i + 1}`, x + 86, y + 36, { size: 22, color: '#bfae8c', sw: 0, align: 'left' });
      text(ctx, 'Upgrade Explore: befriend Margaret (U)', x + 86, y + 68, { size: 19, font: 'body', weight: 700, color: '#9a8a70', sw: 0, align: 'left', maxWidth: w - 100 });
      if (S.mode === 'map') S.hit('party:' + i, r, () => S.openMargaret());
      continue;
    }
    if (!a) {
      ctx.fillStyle = 'rgba(40,30,22,0.6)'; roundRect(ctx, x, y, w, ch, 16); ctx.fill();
      ctx.setLineDash([10, 8]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,220,150,0.45)'; ctx.stroke(); ctx.setLineDash([]);
      glyph(ctx, 'plus', x + 46, y + ch / 2, 30, '#e6cf96');
      text(ctx, 'Free party slot', x + 86, y + 36, { size: 22, color: '#e6d4ab', sw: 0, align: 'left' });
      text(ctx, 'Pick a place on the map', x + 86, y + 68, { size: 19, font: 'body', weight: 700, color: '#bfae8c', sw: 0, align: 'left' });
      continue;
    }
    const pr = progressOf(a, now), L = LOCATIONS[a.loc], ty = EXP_TYPES[L.type];
    const foc = S.mode === 'map' && (S.isFocus('party:' + i) || inR(S, r));
    if (pr.done) glow(ctx, x + w / 2, y + ch / 2, w * 0.6, '#ffd23f', 0.2 + Math.sin(t * 4) * 0.06);
    panel(ctx, x, y, w, ch, pr.done ? 'wood' : 'dark', { seed: 80 + i });
    if (foc || S.sel === a.loc) { ctx.lineWidth = foc ? 4 : 2.5; ctx.strokeStyle = foc ? '#ffd23f' : 'rgba(255,210,63,0.5)'; roundRect(ctx, x + 2, y + 2, w - 4, ch - 4, 14); ctx.stroke(); }
    if (assets.has(ty.icon)) { const im = assets.img(ty.icon), k = 62 / Math.max(im.width, im.height); ctx.drawImage(im, x + 12, y + 10, im.width * k, im.height * k); }
    text(ctx, placeLabel(a.loc), x + 84, y + 24, { size: 21, color: CREAM, stroke: '#1a0d06', sw: 4, align: 'left', maxWidth: w - 200 });
    const av = volOf(a.loc);
    if (av !== pagesOf(p).cur) {   // V9: a party on another map page: its ribbon numeral
      const M2 = MAPS[av]; ctx.fillStyle = M2.ribbon; ctx.beginPath(); ctx.moveTo(x + 6, y + 64); ctx.lineTo(x + 34, y + 64); ctx.lineTo(x + 34, y + 92); ctx.lineTo(x + 20, y + 85); ctx.lineTo(x + 6, y + 92); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
      text(ctx, ROMAN[av], x + 20, y + 76, { size: 14, color: '#fff8e0', stroke: '#1a0d06', sw: 3 });
    }
    a.heroes.forEach((h, k) => heroHead(ctx, h.id, x + 100 + k * 36, y + 60, 15, { ring: '#e6cf96' }));
    const bx = x + 96 + a.heroes.length * 36, bwid = w - (bx - x) - 16;
    if (pr.paused) {
      const cr = { x: x + w - 128, y: y + 38, w: 112, h: 42 };
      pillButton(ctx, 'FIGHT!', cr.x, cr.y, cr.w, cr.h, { sel: foc, color: '#c2361c', size: 22 });
      fightAlert(ctx, x + 18, y + 16, 13, t);
      text(ctx, 'Battle!', x + w - 16, y + 24, { size: 20, color: '#ff8a7a', stroke: '#1a0d06', sw: 4, align: 'right' });
      bar(ctx, bx, y + 52, Math.max(30, bwid - 128), 14, pr.barFrac, { fill: Math.sin(t * 8) > 0 ? '#ff4a3a' : '#c2361c', skew: 5 });
    } else if (pr.done) {
      const cr = { x: x + w - 128, y: y + 38, w: 112, h: 42 };
      pillButton(ctx, 'CLAIM', cr.x, cr.y, cr.w, cr.h, { sel: foc, color: '#2e9447', size: 22 });
      text(ctx, 'Back home!', x + w - 16, y + 24, { size: 19, color: '#ffe27a', stroke: '#1a0d06', sw: 4, align: 'right' });
      bar(ctx, bx, y + 52, Math.max(30, bwid - 128), 14, 1, { fill: '#ffd23f', skew: 5 });
    } else {
      text(ctx, pr.returning ? 'Returning!' : fmtDur(pr.remainMs), x + w - 16, y + 24, { size: 20, color: pr.returning ? '#ff9a7a' : '#bfefff', stroke: '#1a0d06', sw: 4, align: 'right' });
      bar(ctx, bx, y + 52, bwid, 14, pr.barFrac, { fill: pr.returning ? '#ff6a4a' : '#7fd0ff', skew: 5 });
    }
    const last = pr.last && pr.last.key ? fitText(ctx, evText(pr.last), 16, w - 100) : '';
    if (last) text(ctx, last, x + 84, y + 88, { size: 16, font: 'body', weight: 700, italic: true, color: '#d8c8a8', sw: 0, align: 'left' });
    if (S.mode === 'map') S.hit('party:' + i, r, () => { S.selectLoc(a.loc); if (pr.paused) S.openFight(a.id); else S.openReport(a.id); });
  }
}

// ------------------------------------------------------------------ modal frame
function modal(ctx, S, x, y, w, h, k, color) {
  ctx.fillStyle = 'rgba(6,4,10,0.72)'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H / 2); const s = 0.92 + 0.08 * easeOutBack(clamp(k / 0.25, 0, 1)); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = '#1c1418'; roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 22); ctx.fill();   // opaque base under the panel art
  panel(ctx, x, y, w, h, 'dark', { seed: 91 });
  ctx.lineWidth = 4; ctx.strokeStyle = color || '#ffd23f'; roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 18); ctx.stroke();
  S.modalRect = { x, y, w, h };
  const br = backButton(ctx, x + w - 18, y + 18, 28, S.isFocus('close') || inR(S, { x: x + w - 46, y: y - 10, w: 56, h: 56 }));
  return () => { S.hit('close', br, () => S.back()); ctx.restore(); };   // registered last: keyboard focus starts on the content
}

// ------------------------------------------------------------------ party picker
export function drawPicker(ctx, S, t, now) {
  const p = S.p, pk = S.pk, L = LOCATIONS[pk.loc], ty = EXP_TYPES[L.type];
  const x = 110, y = 56, w = W - 220, h = H - 112;
  const done = modal(ctx, S, x, y, w, h, pk.t, ty.color);
  chunky(ctx, 'SEND A PARTY', W / 2, y + 58, 52);
  const sub = `${placeLabel(pk.loc)}  ·  ${ty.name}  ·  ${DANGER[L.danger].name}  ·  ${fmtLen(L.minutes)}`;
  if (pk.story) {
    const lab = `${pk.story.side ? 'HERO TALE BATTLE' : 'STORY BATTLE'} ahead: ${tr(pk.story.title)}`, lw = measure(ctx, lab, 22, 'body', 800) + 40;
    glow(ctx, W / 2, y + 106, lw * 0.6, '#ffb020', 0.25);
    ctx.fillStyle = '#c2361c'; roundRect(ctx, W / 2 - lw / 2, y + 88, lw, 36, 18); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffe27a'; ctx.stroke();
    text(ctx, lab, W / 2, y + 107, { size: 22, font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
  } else text(ctx, sub, W / 2, y + 106, { size: 24, font: 'body', weight: 800, color: '#e6d4ab', sw: 0 });
  // hero grid
  const ids = roster(p), gx = x + 44, gy = y + 140, gw = 1040;
  const cols = 6, gap = 12, tw = Math.floor((gw - (cols - 1) * gap) / cols), rows = Math.ceil(ids.length / cols);
  const th = Math.min(176, Math.floor((h - 180 - (rows - 1) * gap) / rows));
  ids.forEach((id, i) => {
    const cx = gx + (i % cols) * (tw + gap), cy = gy + Math.floor(i / cols) * (th + gap), r = { x: cx, y: cy, w: tw, h: th };
    const st = heroState(p, id, now), on = pk.ids.indexOf(id), foc = S.isFocus('hero:' + id) || inR(S, r);
    const blocked = st.kind !== 'free';
    if (foc) glow(ctx, cx + tw / 2, cy + th / 2, tw * 0.75, '#ffd23f', 0.28);
    ctx.fillStyle = on >= 0 ? '#2a5a3a' : blocked ? 'rgba(20,14,18,0.75)' : 'rgba(34,24,22,0.95)'; roundRect(ctx, cx, cy, tw, th, 14); ctx.fill();
    ctx.lineWidth = foc ? 4 : on >= 0 ? 3.5 : 2; ctx.strokeStyle = foc ? '#ffd23f' : on >= 0 ? '#7fe07f' : '#5a4a3a'; ctx.stroke();
    ctx.save(); roundRect(ctx, cx + 4, cy + 4, tw - 8, th - 52, 11); ctx.clip();
    drawSprite(ctx, `heroes/${id}_${foc && !blocked ? Math.floor(t * 6) % 2 : 0}`, cx + tw / 2, cy + th * 1.02, { h: th * 1.18 * heroDrawScale(id) * 110 / 108, alpha: blocked ? 0.45 : 1 });
    ctx.restore();
    const hd = heroData(p, id);
    text(ctx, hname(id), cx + tw / 2, cy + th - 38, { size: 20, color: blocked ? '#9a8a78' : '#fff3c4', stroke: '#120a08', sw: 4, maxWidth: tw - 10 });
    levelPill(ctx, hd.level, cx + 32, cy + th - 14, 14);
    glyph(ctx, 'flame', cx + tw - 70, cy + th - 14, 14, '#ff9a3a');
    text(ctx, String(S.pow(id)), cx + tw - 12, cy + th - 13, { size: 18, color: '#ffe27a', stroke: '#120a08', sw: 3, align: 'right' });
    const tag = st.kind === 'main' ? ['YOU', '#c88a1a'] : st.kind === 'away' ? ['AWAY ' + fmtDur(st.until - now), '#3a6aaa'] : st.kind === 'back' ? ['BACK - CLAIM', '#3a6aaa']
      : st.kind === 'injured' ? ['HURT ' + fmtDur(st.until - now), '#b0402a'] : null;
    if (tag) {
      const tw2 = Math.min(tw - 12, measure(ctx, tag[0], 15, 'body', 800) + 16);
      ctx.fillStyle = tag[1]; roundRect(ctx, cx + tw / 2 - tw2 / 2, cy + 8, tw2, 24, 12); ctx.fill();
      text(ctx, tag[0], cx + tw / 2, cy + 21, { size: 15, font: 'body', weight: 800, color: '#fff', sw: 0, maxWidth: tw - 16 });
      if (st.kind === 'injured' && foc) text(ctx, `Heal: ${HEAL_HERBS} Herbs (you have ${countOf(p, 'herb')})`, cx + tw / 2, cy + 46, { size: 14, font: 'body', weight: 800, color: '#ffd8c8', stroke: '#2a0a06', sw: 3, maxWidth: tw - 8 });
    }
    if (on >= 0) {
      ctx.beginPath(); ctx.arc(cx + tw - 20, cy + 20, 15, 0, TAU); ctx.fillStyle = '#7fe07f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#0a2a10'; ctx.stroke();
      text(ctx, String(on + 1), cx + tw - 20, cy + 21, { size: 18, color: '#0a2a10', sw: 0 });
    }
    S.hit('hero:' + id, r, () => S.pickHero(id));
  });
  // right side: party, power, stance, tool, send
  const rx = x + 44 + gw + 36, rw = x + w - 44 - rx;
  let ry = y + 150;
  cream(ctx, 'PARTY', rx, ry, 28, { align: 'left' });
  for (let k = 0; k < PARTY_MAX; k++) {
    const id = pk.ids[k], cx = rx + 44 + k * ((rw - 88) / (PARTY_MAX - 1)), cy = ry + 78;
    if (id) { heroHead(ctx, id, cx, cy, 38, { ring: '#7fe07f' }); text(ctx, hname(id), cx, cy + 56, { size: 18, color: CREAM, stroke: '#120a08', sw: 4, maxWidth: 120 }); }
    else { ctx.beginPath(); ctx.arc(cx, cy, 38, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill(); ctx.setLineDash([6, 6]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,220,150,0.5)'; ctx.stroke(); ctx.setLineDash([]); glyph(ctx, 'plus', cx, cy, 26, 'rgba(255,220,150,0.6)'); }
  }
  ry += 168;
  const power = pk.ids.reduce((s, id) => s + S.pow(id), 0), vd = verdict(power, L.rec);
  text(ctx, `Power ${power}`, rx, ry, { size: 26, color: '#ffe27a', stroke: '#1a0d06', sw: 5, align: 'left' });
  text(ctx, `Recommended ${L.rec}`, rx + rw, ry, { size: 20, font: 'body', weight: 800, color: '#d8c8a0', sw: 0, align: 'right' });
  ry += 30;
  const fr = clamp(power / (L.rec * 1.6), 0, 1);
  bar(ctx, rx, ry, rw, 20, fr, { fill: pk.ids.length ? vd.color : '#5a4a3a', skew: 6 });
  const tick = rx + rw * (1 / 1.6);
  ctx.fillStyle = '#fff3c4'; ctx.fillRect(tick - 2, ry - 6, 4, 32);
  ry += 46;
  text(ctx, pk.ids.length ? vd.text : 'Pick 1-3 heroes', rx, ry, { size: 24, color: pk.ids.length ? vd.color : '#bfae8c', stroke: '#1a0d06', sw: 4, align: 'left' });
  ry += 46;
  cream(ctx, 'STANCE', rx, ry, 24, { align: 'left' });
  drawKeys(ctx, ['1', '2', '3'], rx + rw, ry, 16, 'right');
  ry += 22;
  const sw = (rw - 16) / 3;
  STANCE_ORDER.forEach((sid, k) => {
    const s = STANCES[sid], r = { x: rx + k * (sw + 8), y: ry, w: sw, h: 48 }, on = pk.stance === sid;
    pillButton(ctx, s.name, r.x, r.y, r.w, r.h, { sel: S.isFocus('stance:' + sid) || inR(S, r), color: on ? s.color : '#3a2e2a', size: 20 });
    if (on) { ctx.lineWidth = 3; ctx.strokeStyle = '#fff3c4'; roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 27); ctx.stroke(); }
    S.hit('stance:' + sid, r, () => { pk.stance = sid; S.sfx('ui_move'); });
  });
  ry += 62;
  wrapText(ctx, STANCES[pk.stance].desc, rx, ry, rw, 24, { size: 19, font: 'body', weight: 700, color: '#d8c8a8' });
  ry += 64;
  if (L.type === 'mine') {
    const have = countOf(p, PICKAXE_ID), r = { x: rx, y: ry, w: rw, h: 56 }, foc = S.isFocus('tool') || inR(S, r);
    ctx.fillStyle = pk.tool ? 'rgba(46,148,71,0.35)' : 'rgba(255,255,255,0.05)'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.lineWidth = foc ? 3.5 : 2; ctx.strokeStyle = foc ? '#ffd23f' : 'rgba(255,220,150,0.4)'; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = '#e6cf96'; roundRect(ctx, r.x + 14, r.y + 16, 24, 24, 5); ctx.stroke();
    if (pk.tool) { ctx.lineWidth = 4; ctx.strokeStyle = '#7fe07f'; ctx.beginPath(); ctx.moveTo(r.x + 18, r.y + 28); ctx.lineTo(r.x + 25, r.y + 36); ctx.lineTo(r.x + 37, r.y + 19); ctx.stroke(); }
    lootTile(ctx, r.x + 48, r.y + 6, 44, { id: PICKAXE_ID, n: have }, { count: true });
    text(ctx, have ? `Bring a Miner's Pickaxe: +${Math.round(PICKAXE_BONUS * 100)}% ore` : 'No pickaxe: craft one at the camp (U)', r.x + 104, r.y + 29, { size: 19, font: 'body', weight: 800, color: have ? '#f6ead0' : '#ffb09a', sw: 0, align: 'left', maxWidth: rw - 140 });
    drawKeys(ctx, ['T'], r.x + r.w - 4, r.y + 28, 16, 'right');
    S.hit('tool', r, () => S.toggleTool());
    ry += 70;
  }
  glyph(ctx, 'hourglass', rx + 12, ry + 6, 22, '#ffe08a');
  const dur = Math.max(1000, Math.round((L.minutes * 60000) / (S.speed || 1)));
  text(ctx, `Back in ${S.speed > 1 ? fmtDur(dur) + `  (debug x${S.speed})` : fmtLen(L.minutes)}`, rx + 32, ry + 7, { size: 21, font: 'body', weight: 800, color: '#ffe08a', sw: 0, align: 'left' });
  // Explore v2: battles wait for you (FIGHT! / auto-resolve on the map) or are fought automatically
  const fx0 = rx + rw - 214;
  text(ctx, 'Battles:', fx0 - 10, ry + 7, { size: 19, font: 'body', weight: 800, color: '#d8c8a8', sw: 0, align: 'right' });
  [['ask', 'Ask me'], ['auto', 'Auto']].forEach(([fid, label], i) => {
    const r = { x: fx0 + i * 108, y: ry - 12, w: 100, h: 38 }, on = pk.fight === fid;
    pillButton(ctx, label, r.x, r.y, r.w, r.h, { sel: S.isFocus('fm:' + fid) || inR(S, r), color: on ? (fid === 'ask' ? '#c2361c' : '#5a4a8a') : '#3a2e2a', size: 18 });
    if (on) { ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff3c4'; roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 22); ctx.stroke(); }
    S.hit('fm:' + fid, r, () => { pk.fight = fid; S.sfx('ui_move'); });
  });
  ry += 44;
  cream(ctx, 'MIGHT FIND', rx, ry, 22, { align: 'left' });
  rewardPreview(pk.loc).forEach((rr, i) => lootTile(ctx, rx + i * 56, ry + 20, 50, { id: rr.id }, { count: false }));
  text(ctx, ty.tip, rx, ry + 92, { size: 18, font: 'body', weight: 700, italic: true, color: '#cfc2a8', sw: 0, align: 'left', maxWidth: rw });
  // buttons
  const by = y + h - 104;
  const sr = { x: rx, y: by, w: rw * 0.62, h: 70 }, cr = { x: rx + rw * 0.62 + 14, y: by + 8, w: rw * 0.38 - 14, h: 56 };
  const ok = pk.ids.length > 0;
  pillButton(ctx, 'SEND!', sr.x, sr.y, sr.w, sr.h, { sel: S.isFocus('go') || inR(S, sr), color: ok ? '#2e9447' : '#5a5048', size: 34, disabled: !ok });
  drawKeys(ctx, ['F'], sr.x - 4, sr.y - 4, 17);
  { const st = S.p ? tickStamina(S.p) : null;   // each party sent costs 1 Stamina
    if (st) text(ctx, `Costs 1 Stamina  (${st.cur}/${st.max})`, sr.x + sr.w / 2 + 14, sr.y - 16, { size: 20, font: 'body', weight: 800, color: st.cur >= 1 ? '#9fe0ff' : '#ff9a8a', sw: 0 }); }
  pillButton(ctx, 'Cancel', cr.x, cr.y, cr.w, cr.h, { sel: S.isFocus('cancel') || inR(S, cr), color: '#6a4a2a', size: 22 });
  S.hit('go', sr, () => S.send());
  S.hit('cancel', cr, () => S.back());
  done();
}

// ------------------------------------------------------------------ report / log
/** A report object from a running or finished trip (preview before Claim, or a live log while they explore). */
export function reportFromEntry(a, now) {
  const pr = progressOf(a, now), P = pr.plan;
  const loot = [];
  const acc = new Map();
  for (const ev of pr.events) for (const x of ev.loot || []) { if (x.base) loot.push(x); else acc.set(x.id, (acc.get(x.id) || 0) + x.n); }
  return {
    loc: a.loc, heroes: a.heroes.map((h) => ({ id: h.id, level: h.level, power: h.power })), power: a.power, stance: a.stance, tool: a.tool,
    outcome: pr.done ? P.outcome : 'exploring', start: a.start, dur: a.dur, events: pr.events,
    loot: [...acc].map(([id, n]) => ({ id, n })).concat(loot), expEach: pr.done ? P.exp : null, live: !pr.done, remainMs: pr.remainMs,
    injured: pr.events.flatMap((ev) => ev.injured || []), unlocked: [], over: [], scouting: true,
  };
}
const EV_ICON = {
  depart: 'icons/exp_camp', home: 'icons/exp_camp', mine: 'icons/exp_mine', gather: 'icons/exp_forest', relic: 'icons/exp_ruins',
  village: 'icons/exp_village', shrine: 'icons/exp_shrine', npc: 'icons/exp_village', battle: 'icons/node_battle', defeat: 'icons/node_elite',
  sneak: 'icons/exp_scout', find: 'icons/node_treasure', rare: 'icons/exp_star', rest: 'icons/node_rest', injury: 'icons/life_heart',
  retreat: 'icons/exp_scout', discover: 'icons/exp_scout', fight: 'icons/node_battle',
};
const TONE = { good: '#f6ead0', info: '#d8c8a8', bad: '#ffb09a', warn: '#ffd08a', rare: '#ffe27a', moon: '#d8e0ff', npc: '#c8f0b8', alert: '#ff8a7a' };
/** V9 (§11b) encounter rarity colours of the log (common = white). */
const RARITY_COL = { common: '#f6ead0', uncommon: '#7fe07f', rare: '#7fc0ff', legendary: '#ffd23f' };
const RARITY_NAME = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' };
/** V9: the small badge of a page 2-4 encounter: {label, color, who} or null (residents / page 1). */
export function encBadge(ev, vol) {
  if (!ev || ev.kind !== 'npc' || !ev.tier || !ev.rarity) return null;
  const col = RARITY_COL[ev.rarity] || RARITY_COL.common;
  if (ev.event) {
    const E = EVENTS_V[vol] && EVENTS_V[vol][ev.event], nm = E ? tr(E.name) : '', who = nm.charAt(0).toUpperCase() + nm.slice(1);
    return { label: ev.rarity === 'legendary' ? 'Legendary!' : ev.rarity === 'common' ? 'Event' : `Event · ${RARITY_NAME[ev.rarity]}`, color: col, who, rarity: ev.rarity };
  }
  const N = ENC_NPCS[ev.npc], who = N ? N.name : '';
  const label = ev.tier === 'guest' ? 'Uncommon guest' : ev.tier === 'wanderer' ? 'Uncommon' : ev.tier === 'visitor' ? 'Rare visitor!' : ev.tier === 'legendary' ? 'Legendary!' : null;
  return label ? { label, color: col, who, rarity: ev.rarity } : null;
}
export function drawReport(ctx, S, t, now) {
  const R = S.rep, log = R.log, L = LOCATIONS[log.loc], ty = EXP_TYPES[L.type];
  const x = 90, y = 40, w = W - 180, h = H - 80;
  const done = modal(ctx, S, x, y, w, h, R.t, ty.color);
  chunky(ctx, log.live ? 'EXPLORE LOG' : 'EXPLORE REPORT', x + 50, y + 56, 46, { align: 'left' });
  const heroes = log.heroes.map((hh) => hname(hh.id)).join(', ');
  text(ctx, `${placeLabel(log.loc)}  ·  ${heroes}  ·  ${STANCES[log.stance].name}${log.tool ? '  ·  Pickaxe' : ''}`, x + 52, y + 100, { size: 22, font: 'body', weight: 800, color: '#e6d4ab', sw: 0, align: 'left', maxWidth: w - 520 });
  const st = log.outcome === 'complete' ? ['SUCCESS', '#5ac04a'] : log.outcome === 'retreat' ? ['RETREATED', '#e8a020'] : log.outcome === 'beaten' ? ['BEATEN', '#e0402a'] : null;
  if (st) stamp(ctx, st[0], x + w - 300, y + 62, 0.6, Math.min(1, R.t * 3), -0.1, st[1]);
  else text(ctx, `Back in ${fmtDur(log.remainMs)}`, x + w - 90, y + 62, { size: 28, color: '#bfefff', stroke: '#1a0d06', sw: 5, align: 'right' });
  // V9: a legendary encounter on this trip -> a gold banner over the timeline
  const vol = volOf(log.loc), legend = log.events.map((ev) => encBadge(ev, vol)).find((b) => b && b.rarity === 'legendary');
  const lbH = legend ? 62 : 0;
  if (legend) {
    const bx = x + 40, by = y + 130, bw = 1010;
    glow(ctx, bx + bw / 2, by + 28, 520, '#ffd23f', 0.28 + Math.sin(t * 4) * 0.08);
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#8a5a10'); g.addColorStop(0.5, '#e8b030'); g.addColorStop(1, '#8a5a10');
    ctx.fillStyle = g; roundRect(ctx, bx, by, bw, 54, 27); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff3c4'; ctx.stroke();
    for (const sx of [bx + 34, bx + bw - 34]) glyph(ctx, 'star', sx, by + 27, 26, '#fff8d8');
    chunky(ctx, `LEGENDARY ENCOUNTER!  ·  ${legend.who}`, bx + bw / 2, by + 28, 30, { gradient: ['#ffffff', '#ffe9a0'], maxWidth: bw - 120 });
  }
  // timeline
  const tx = x + 40, tyy = y + 138 + lbH, tw = 1010, th = h - 180 - lbH;
  ctx.fillStyle = 'rgba(255,240,210,0.05)'; roundRect(ctx, tx, tyy, tw, th, 14); ctx.fill();
  ctx.save(); roundRect(ctx, tx, tyy, tw, th, 14); ctx.clip();
  let yy = tyy + 18 - R.scroll;
  const textW = tw - 300;
  for (const ev of log.events) {
    const txt = evText(ev);
    const lines = [];
    const eb = encBadge(ev, vol);   // V9: rarity / tier badge + colour
    if (ev.kind === 'npc') { lines.push([tr(ev.intro), eb && eb.rarity !== 'common' ? eb.color : '#e6d4ab', true]); lines.push([`» ${tr(ev.label)}`, STANCES[log.stance].color, false]); }
    lines.push([txt, TONE[ev.tone] || '#f6ead0', ev.kind === 'depart' || ev.kind === 'rest']);
    let hh = eb ? 34 : 0;
    for (const [s] of lines) hh += wrapHeight(ctx, s, textW, 27, { size: 21, font: 'body', weight: 700 });
    const rowH = Math.max(64, hh + 18);
    if (eb && yy + rowH > tyy - 10 && yy < tyy + th + 10) {   // tinted row + a coloured edge, the badge pill + who / what
      if (eb.rarity === 'legendary') glow(ctx, tx + tw / 2, yy + rowH / 2, tw * 0.45, '#ffd23f', 0.16 + Math.sin(t * 4) * 0.05);
      ctx.fillStyle = rgba(eb.color, eb.rarity === 'legendary' ? 0.16 : 0.08); roundRect(ctx, tx + 8, yy + 2, tw - 16, rowH - 6, 10); ctx.fill();
      ctx.fillStyle = eb.color; roundRect(ctx, tx + 8, yy + 2, 6, rowH - 6, 3); ctx.fill();
      const bw = measure(ctx, eb.label, 16, 'body', 800) + 26;
      ctx.fillStyle = eb.color; roundRect(ctx, tx + 148, yy + 8, bw, 26, 13); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
      text(ctx, eb.label, tx + 148 + bw / 2, yy + 22, { size: 16, font: 'body', weight: 800, color: '#1a0d06', sw: 0 });
      if (eb.who) text(ctx, eb.who, tx + 158 + bw, yy + 22, { size: 19, font: 'body', weight: 800, color: eb.color, sw: 0, align: 'left', maxWidth: textW - bw - 20 });
    }
    if (yy + rowH > tyy - 10 && yy < tyy + th + 10) {
      const mins = Math.round((ev.at * log.dur) / 60000);
      ctx.fillStyle = 'rgba(16,8,6,0.6)'; roundRect(ctx, tx + 12, yy + 6, 64, 30, 15); ctx.fill();
      text(ctx, ev.kind === 'depart' ? 'Start' : `+${mins}m`, tx + 44, yy + 22, { size: 17, font: 'body', weight: 800, color: '#ffe08a', sw: 0 });
      const ic = EV_ICON[ev.kind] || 'icons/exp_scout';
      if (assets.has(ic)) { const im = assets.img(ic), k = 46 / Math.max(im.width, im.height); ctx.drawImage(im, tx + 88, yy + 2, im.width * k, im.height * k); }
      else glyph(ctx, 'star', tx + 111, yy + 25, 30, '#ffe27a');
      let ly = yy + 22 + (eb ? 34 : 0);
      for (const [s, col, it] of lines) ly += wrapText(ctx, s, tx + 148, ly, textW, 27, { size: 21, font: 'body', weight: 700, italic: it, color: col });
      (ev.loot || []).slice(0, 3).forEach((lt, k) => lootTile(ctx, tx + tw - 50 - k * 50, yy + 6, 44, lt));
      if ((ev.loot || []).length > 3) text(ctx, `+${ev.loot.length - 3}`, tx + tw - 200, yy + 30, { size: 18, color: '#ffe08a', sw: 3 });
    }
    yy += rowH;
    ctx.fillStyle = 'rgba(255,220,150,0.12)'; ctx.fillRect(tx + 20, yy - 4, tw - 40, 2);
  }
  if (log.live) { text(ctx, 'The adventure continues...', tx + tw / 2, yy + 24, { size: 22, font: 'body', weight: 700, italic: true, color: '#bfae8c', sw: 0 }); yy += 50; }
  ctx.restore();
  R.maxScroll = Math.max(0, yy + R.scroll - (tyy + th) + 20);
  if (R.maxScroll > 0) {
    const sb = th * (th / (th + R.maxScroll)), sy = tyy + (th - sb) * (R.scroll / R.maxScroll);
    ctx.fillStyle = 'rgba(255,220,150,0.35)'; roundRect(ctx, tx + tw - 8, sy, 6, sb, 3); ctx.fill();
  }
  // right column: rewards, heroes, discoveries
  const rx = tx + tw + 30, rw = x + w - 40 - rx;
  let ry = tyy + 6;
  cream(ctx, log.live ? 'FOUND SO FAR' : 'REWARDS', rx, ry + 14, 26, { align: 'left' });
  ry += 40;
  const loot = log.loot.slice(0, 18), ts = 64, cols = Math.max(1, Math.floor((rw + 8) / (ts + 8)));
  if (!loot.length) text(ctx, log.live ? 'Nothing yet...' : 'Empty pockets!', rx, ry + 20, { size: 20, font: 'body', weight: 700, italic: true, color: '#bfae8c', sw: 0, align: 'left' });
  loot.forEach((lt, i) => lootTile(ctx, rx + (i % cols) * (ts + 8), ry + Math.floor(i / cols) * (ts + 8), ts, lt, { glowT: t }));
  ry += Math.max(1, Math.ceil(loot.length / cols)) * (ts + 8) + 18;
  cream(ctx, 'HEROES', rx, ry + 10, 24, { align: 'left' });
  ry += 34;
  for (const hh of log.heroes) {
    const ex = (log.exp || []).find((q) => q.heroId === hh.id);
    heroHead(ctx, hh.id, rx + 26, ry + 24, 22, { ring: '#e6cf96' });
    text(ctx, hname(hh.id), rx + 60, ry + 14, { size: 20, color: CREAM, stroke: '#120a08', sw: 4, align: 'left' });
    const gained = ex ? `+${ex.gained} EXP` : log.expEach != null ? `+${log.expEach} EXP` : 'exploring...';
    text(ctx, gained, rx + 60, ry + 38, { size: 18, font: 'body', weight: 800, color: '#b8f07a', sw: 0, align: 'left' });
    if (ex && ex.levels > 0) {
      const lw = measure(ctx, `Lv ${ex.oldLevel} → ${ex.newLevel}!`, 18, 'display') + 20;
      ctx.fillStyle = '#c88a1a'; roundRect(ctx, rx + rw - lw, ry + 2, lw, 26, 13); ctx.fill();
      text(ctx, `Lv ${ex.oldLevel} → ${ex.newLevel}!`, rx + rw - lw / 2, ry + 16, { size: 18, color: '#fff8e0', sw: 0 });
    }
    if ((log.injured || []).includes(hh.id)) text(ctx, 'Injured: resting', rx + rw, ry + 40, { size: 16, font: 'body', weight: 800, color: '#ff9a7a', sw: 0, align: 'right' });
    ry += 54;
  }
  ry += 14;
  if (log.unlocked && log.unlocked.length) {
    glow(ctx, rx + 20, ry + 10, 40, '#ffe27a', 0.4);
    ry += 10 + wrapText(ctx, 'New places: ' + log.unlocked.map(placeName).join(', '), rx, ry + 10, rw, 26, { size: 20, font: 'body', weight: 800, color: '#ffe27a' });
  } else if (log.live && !S.e.scouted.includes(log.loc)) {
    ry += 10 + wrapText(ctx, 'First visit: their scouting report will reveal the places next to ' + placeLabel(log.loc) + '.', rx, ry + 10, rw, 24, { size: 18, font: 'body', weight: 700, italic: true, color: '#d8c8a8' });
  }
  if (log.over && log.over.length) { wrapText(ctx, `Bag full: ${log.over.length} stack${log.over.length > 1 ? 's wait' : ' waits'} in the Claim Box (C).`, rx, ry, rw, 24, { size: 18, font: 'body', weight: 800, color: '#ffb09a' }); ry += 54; }
  // trip summary
  ry += 6;
  cream(ctx, 'TRIP', rx, ry + 10, 24, { align: 'left' });
  ry += 40;
  const fights = log.events.filter((ev) => ev.kind === 'battle' || ev.kind === 'defeat' || (ev.kind === 'npc' && ev.vars && ev.vars.foe));
  const won = log.events.filter((ev) => ev.kind === 'battle').length, lost = log.events.filter((ev) => ev.kind === 'defeat').length;
  const vd = verdict(log.power || 0, L.rec);
  const rowS = (a, b, col) => { text(ctx, a, rx, ry, { size: 19, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, align: 'left' }); text(ctx, b, rx + rw, ry, { size: 19, font: 'body', weight: 800, color: col || '#f6ead0', sw: 0, align: 'right' }); ry += 30; };
  rowS('Party power', `${log.power || 0} / ${L.rec} rec.`, vd.color);
  rowS('Battles', fights.length ? `${won} won${lost ? ` · ${lost} lost` : ''}` : 'none', lost ? '#ff9a7a' : null);
  rowS('Trip length', fmtDur(Math.max(0, (log.end || log.start + log.dur) - log.start)));
  // buttons
  const by = y + h - 100;
  if (R.past) {
    const n = S.e.logs.length;
    text(ctx, `Report ${n - R.idx} of ${n} (newest first)`, rx + rw / 2, by - 12, { size: 18, font: 'body', weight: 700, color: '#bfae8c', sw: 0 });
    const pr = { x: rx, y: by + 22, w: rw / 2 - 6, h: 52 }, nr = { x: rx + rw / 2 + 6, y: by + 22, w: rw / 2 - 6, h: 52 };
    pillButton(ctx, 'Older', pr.x, pr.y, pr.w, pr.h, { sel: S.isFocus('older') || inR(S, pr), color: '#5a3a1c', disabled: R.idx <= 0, size: 22 });
    pillButton(ctx, 'Newer', nr.x, nr.y, nr.w, nr.h, { sel: S.isFocus('newer') || inR(S, nr), color: '#5a3a1c', disabled: R.idx >= n - 1, size: 22 });
    drawKeys(ctx, ['Q'], pr.x - 4, pr.y - 4, 16); drawKeys(ctx, ['E'], nr.x - 4, nr.y - 4, 16);
    S.hit('older', pr, () => S.openLog(R.idx - 1)); S.hit('newer', nr, () => S.openLog(R.idx + 1));
  } else if (!R.claimed && !log.live) {
    const cr = { x: rx, y: by + 8, w: rw, h: 76 };
    glow(ctx, cr.x + cr.w / 2, cr.y + 38, 220, '#7dff8a', 0.18 + Math.sin(t * 4) * 0.05);
    pillButton(ctx, 'CLAIM REWARDS', cr.x, cr.y, cr.w, cr.h, { sel: true, color: '#2e9447', size: 32 });
    drawKeys(ctx, ['C'], cr.x - 4, cr.y - 4, 17);
    S.hit('claim', cr, () => S.claim());
    if (!S.focus || S.focus === 'close') S.focus = 'claim';
  } else {
    const cr = { x: rx + rw * 0.2, y: by + 16, w: rw * 0.6, h: 60 };
    pillButton(ctx, R.claimed ? 'Done' : 'Close', cr.x, cr.y, cr.w, cr.h, { sel: S.isFocus('ok') || inR(S, cr), color: '#5a3a1c', size: 26 });
    S.hit('ok', cr, () => S.back());
    if (R.claimed && R.t < 1.2) chunky(ctx, 'CLAIMED!', rx + rw / 2, by - 26 - easeOutBack(clamp(R.t * 2, 0, 1)) * 10, 40, { gradient: ['#ffffff', '#7dff8a'] });
  }
  done();
}

// ------------------------------------------------------------------ camp: Upgrade Explore (Margaret) + workshop + claim box
export function drawCamp(ctx, S, t) {
  const p = S.p, e = S.e, u = upgradeInfo(p), pi = pickaxeInfo(p);
  const x = 330, y = 120, w = W - 660, h = H - 240;
  const done = modal(ctx, S, x, y, w, h, S.cm.t, '#ffd23f');
  chunky(ctx, 'CAMP & WORKSHOP', W / 2, y + 60, 50);
  text(ctx, `Explore Lv ${u.level} / ${u.max}  ·  ${u.parties} part${u.parties > 1 ? 'ies' : 'y'} at once`, W / 2, y + 106, { size: 24, font: 'body', weight: 800, color: '#e6d4ab', sw: 0 });
  // Upgrade Explore (left): Margaret's Town Friendship (scenes/town_bond.js overlay)
  const lx = x + 50, lw = w / 2 - 80;
  let ly = y + 160;
  cream(ctx, 'UPGRADE EXPLORE', lx, ly, 28, { align: 'left' });
  ly += 34;
  if (!u.next) {
    text(ctx, 'Explore is fully upgraded! Three parties can explore at once.', lx, ly + 30, { size: 22, font: 'body', weight: 800, color: '#b8f07a', sw: 0, align: 'left', maxWidth: lw });
    text(ctx, 'Margaret is your best friend now.', lx, ly + 66, { size: 20, font: 'body', weight: 700, italic: true, color: '#d8c8a8', sw: 0, align: 'left', maxWidth: lw });
  } else {
    text(ctx, `Explore Lv ${u.level + 1}: ${u.next.parties} parties at once`, lx, ly + 14, { size: 22, font: 'body', weight: 800, color: '#ffe27a', sw: 0, align: 'left' });
    text(ctx, 'Befriend Margaret the scout: donate materials, chat daily.', lx, ly + 44, { size: 19, font: 'body', weight: 700, italic: true, color: '#d8c8a8', sw: 0, align: 'left', maxWidth: lw });
    ly += 74;
    npcHead(ctx, TOWN_NPCS.margaret.sprite, lx + 44, ly + 44, 42, t, '#7fd08a');
    heartMeter(ctx, lx + 122, ly + 46, 46, u.pct / 100, t, u.ok);
    const bx = lx + 158, bw = lw - 158;
    text(ctx, 'Margaret', bx, ly + 18, { size: 24, color: CREAM, stroke: '#1a0d06', sw: 4, align: 'left' });
    ctx.fillStyle = '#2a1418'; roundRect(ctx, bx, ly + 40, bw, 24, 12); ctx.fill();
    if (u.pct > 0) { ctx.fillStyle = '#ff6a9a'; roundRect(ctx, bx, ly + 40, Math.max(24, bw * u.pct / 100), 24, 12); ctx.fill(); }
    text(ctx, `${Math.floor(u.pct)}%`, bx + bw / 2, ly + 53, { size: 18, color: '#fff8f0', stroke: '#2a0a12', sw: 3 });
    ly += 104;
    for (const r of u.rows) {
      itemTile(ctx, { id: r.id, n: 1 }, lx, ly, 44, { count: false });
      text(ctx, itemName(r.id), lx + 56, ly + 22, { size: 20, font: 'body', weight: 800, color: '#f6ead0', sw: 0, align: 'left', maxWidth: lw - 230 });
      text(ctx, `${r.given} / ${r.need}`, lx + lw, ly + 22, { size: 20, color: r.given >= r.need ? '#7fe07f' : '#ffb07a', stroke: '#1a0d06', sw: 4, align: 'right' });
      text(ctx, `bag ${r.have}`, lx + lw - 112, ly + 22, { size: 16, font: 'body', weight: 800, color: '#bfae8c', sw: 0, align: 'right' });
      ly += 50;
    }
    const br = { x: lx, y: y + h - 120, w: lw, h: 66 };
    if (u.ok) glow(ctx, br.x + br.w / 2, br.y + br.h / 2, br.w * 0.6, '#ffd23f', 0.3 + Math.sin(t * 6) * 0.1);
    pillButton(ctx, u.ok ? 'LEVEL UP EXPLORE!' : 'UPGRADE EXPLORE', br.x, br.y, br.w, br.h, { sel: S.isFocus('upgrade') || inR(S, br), color: u.ok ? '#2e9447' : '#b0507a', size: 28 });
    drawKeys(ctx, ['U'], br.x - 4, br.y - 4, 16);
    S.hit('upgrade', br, () => S.openMargaret());
  }  // workshop + claim box (right)
  const rx = x + w / 2 + 30, rw = w / 2 - 80;
  let ry = y + 160;
  cream(ctx, 'WORKSHOP', rx, ry, 28, { align: 'left' });
  ry += 30;
  itemTile(ctx, { id: PICKAXE_ID, n: pi.have }, rx, ry, 84, { glowT: t });
  text(ctx, 'Miner\'s Pickaxe', rx + 100, ry + 22, { size: 24, color: CREAM, stroke: '#1a0d06', sw: 4, align: 'left' });
  text(ctx, `You have ${pi.have}  ·  +${Math.round(PICKAXE_BONUS * 100)}% ore in Mines`, rx + 100, ry + 56, { size: 19, font: 'body', weight: 800, color: '#d8c8a8', sw: 0, align: 'left', maxWidth: rw - 100 });
  ry += 104;
  for (const r of pi.rows) {
    itemTile(ctx, { id: r.id, n: 1 }, rx, ry, 44, { count: false });
    text(ctx, itemName(r.id), rx + 56, ry + 22, { size: 20, font: 'body', weight: 800, color: '#f6ead0', sw: 0, align: 'left' });
    text(ctx, `${r.have} / ${r.need}`, rx + rw, ry + 22, { size: 20, color: r.have >= r.need ? '#7fe07f' : '#ff8a6a', stroke: '#1a0d06', sw: 4, align: 'right' });
    ry += 52;
  }
  const cr = { x: rx, y: ry + 6, w: rw, h: 58 };
  pillButton(ctx, 'CRAFT PICKAXE', cr.x, cr.y, cr.w, cr.h, { sel: S.isFocus('craft') || inR(S, cr), color: pi.ok ? '#2e9447' : '#5a5048', size: 24 });
  drawKeys(ctx, ['P'], cr.x - 4, cr.y - 4, 16);
  S.hit('craft', cr, () => S.craft());
  ry += 96;
  cream(ctx, 'CLAIM BOX', rx, ry, 26, { align: 'left' });
  text(ctx, e.claim.length ? `${e.claim.length} stack${e.claim.length > 1 ? 's' : ''} that did not fit in your bag` : 'Empty: overflow loot waits here.', rx, ry + 34, { size: 19, font: 'body', weight: 800, color: e.claim.length ? '#ffd08a' : '#bfae8c', sw: 0, align: 'left', maxWidth: rw });
  e.claim.slice(0, 6).forEach((lt, i) => lootTile(ctx, rx + i * 52, ry + 54, 46, lt));
  const tr2 = { x: rx, y: y + h - 120, w: rw, h: 66 };
  pillButton(ctx, 'TAKE ALL', tr2.x, tr2.y, tr2.w, tr2.h, { sel: S.isFocus('take') || inR(S, tr2), color: e.claim.length ? '#b0702a' : '#5a5048', size: 26 });
  drawKeys(ctx, ['C'], tr2.x - 4, tr2.y - 4, 16);
  S.hit('take', tr2, () => S.takeBox());
  done();
}

// ------------------------------------------------------------------ Margaret on the map (bottom-right sea corner)
/** Margaret's card: portrait, "Friendship Lv N", heart %, Upgrade Explore button. Click / U / F / pad Y opens her panel. */
export const SCOUT_CARD = { x: COL.x - 262, y: 872, w: 244, h: 190 };
/** V9: with several map pages the card moves left of the next-page corner, to the first spot free of this page's pins. */
function scoutRect(p) {
  const P = pagesOf(p);
  if (P.open.length <= 1) return SCOUT_CARD;
  const pg = P.cur, pins = [pinXY(CAMP_ID, pg), ...locsOfVol(pg).filter((id) => locState(p, id) !== 'hidden').map((id) => pinXY(id, pg))];
  const xs = [COL.x - 410, COL.x - 540, COL.x - 670, COL.x - 800];
  for (const x of xs) if (!pins.some((q) => q.x > x - 48 && q.x < x + SCOUT_CARD.w + 48 && q.y > SCOUT_CARD.y - 64 && q.y < SCOUT_CARD.y + SCOUT_CARD.h + 40)) return Object.assign({}, SCOUT_CARD, { x });
  return Object.assign({}, SCOUT_CARD, { x: xs[0] });
}
export function drawScoutCard(ctx, S, t) {
  const p = S.p, I = townInfo(p, 'margaret'), r = scoutRect(p);

  const hot = S.mode === 'map' && (S.isFocus('scout') || inR(S, r));
  ctx.save();
  if (hot) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.7, '#7fd08a', 0.3);
  if (I.ready) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.7, '#ffd23f', 0.25 + Math.sin(t * 6) * 0.1);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, r.x + 4, r.y + 6, r.w, r.h, 18); ctx.fill();
  ctx.fillStyle = 'rgba(20,32,18,0.92)'; roundRect(ctx, r.x, r.y, r.w, r.h, 18); ctx.fill();
  ctx.lineWidth = hot ? 4 : 3; ctx.strokeStyle = hot ? '#ffd23f' : '#7fd08a'; ctx.stroke();
  npcHead(ctx, TOWN_NPCS.margaret.sprite, r.x + 52, r.y + 56, 38, t, I.maxed ? '#ffd23f' : '#7fd08a');
  text(ctx, 'Margaret', r.x + 100, r.y + 32, { size: 24, color: '#e8ffd8', stroke: '#14280a', sw: 4, align: 'left', maxWidth: r.w - 108 });
  text(ctx, `Friendship Lv ${I.lv} / ${I.max}`, r.x + 100, r.y + 60, { size: 16, font: 'body', weight: 800, color: '#cfe8c0', sw: 0, align: 'left', maxWidth: r.w - 108 });
  heartMeter(ctx, r.x + 116, r.y + 92, 28, I.pct / 100, t, I.pct >= 100);
  const bx = r.x + 136, bw = r.w - 150;
  ctx.fillStyle = '#2a1418'; roundRect(ctx, bx, r.y + 82, bw, 20, 10); ctx.fill();
  if (I.pct > 0) { ctx.fillStyle = '#ff6a9a'; roundRect(ctx, bx, r.y + 82, Math.max(20, bw * I.pct / 100), 20, 10); ctx.fill(); }
  text(ctx, I.maxed ? 'MAX' : `${Math.floor(I.pct)}%`, bx + bw / 2, r.y + 93, { size: 15, color: '#fff8f0', stroke: '#2a0a12', sw: 3 });
  const br = { x: r.x + 14, y: r.y + r.h - 62, w: r.w - 28, h: 48 };
  pillButton(ctx, I.maxed ? 'Explore MAX' : I.ready ? 'Level Up!' : 'Upgrade Explore', br.x, br.y, br.w, br.h, { sel: hot, color: I.ready ? '#2e9447' : '#b0507a', size: 21 });
  drawKeys(ctx, ['U'], br.x - 6, br.y - 4, 16);
  ctx.restore();
  if (S.mode === 'map') S.hit('scout', r, () => S.openMargaret());
}

// ------------------------------------------------------------------ toast
export function drawToast(ctx, S, t) {
  const ts = S.toasts[0];
  if (!ts) return;
  const k = easeOutBack(clamp(ts.t / 0.35, 0, 1)), out = clamp((ts.dur - ts.t) / 0.3, 0, 1);
  const w = 640, h = 92, x = (COL.x - w) / 2 + 20, y = 22 - (1 - k) * 120;
  ctx.save(); ctx.globalAlpha = out;
  glow(ctx, x + w / 2, y + h / 2, 360, ts.color, 0.22);
  panel(ctx, x, y, w, h, 'wood', { seed: 95 });
  chunky(ctx, ts.title, x + w / 2, y + 34, 34, { gradient: ['#fffbe0', ts.color], maxWidth: w - 40 });
  text(ctx, ts.sub, x + w / 2, y + 70, { size: 20, font: 'body', weight: 800, color: '#f6ead0', stroke: '#1a0d06', sw: 4, maxWidth: w - 40 });
  ctx.restore();
}
