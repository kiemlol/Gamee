// Camp MYBOOK station (user 2026-10-20): a pile of many books where the Inventory crates used to stand (top right) and
// Misa the bookkeeper (glasses girl, Mira-sized) beside it. E near the pile / Misa, a click on either, or key L opens the
// MyBook screen (scenes/mybook.js); F (pad X) next to them opens Misa's friendship panel (scenes/town_bond.js, npc 'misa').
// Misa idles with a book, waves at the hero, greets / chatters in speech bubbles (Thai via src/i18n/th_mybook.js).
// Art is swappable by asset id (data/mybook.js MISA_ART / MYBOOK_ART): props/npc_misa_0..2 (idle, presenting, waving) and
// props/book_pile; until they land Misa uses a placeholder skin and the pile is drawn procedurally.
// Used by hub_layout.js (PROPS draw hooks drawBookPile / drawMisa, MYBOOK_STATION) and hub.js (mybookHubUpdate /
// mybookHubRender). Cosmetic only: Math.random is fine here.
import { drawSprite, drawShadow, text, glow, roundRect, rgba, shade } from '../core/render.js';
import { assets } from '../core/assets.js';
import { EYE_K } from '../data/eyes.js';
import { say as sayTr } from '../core/i18n.js';
import { speechBubble } from './hub_ui.js';
import { MISA, MISA_ART, MYBOOK_ART, MISA_GREET_LINES, MISA_FRIEND_LINES, MISA_IDLE_LINES, MISA_SISTER_LINES, MISA_MIRA_LINES, misaPerkOf } from '../data/mybook.js';

MISA_ART.has = (id) => assets.has(id);   // swappable art: real Misa frames as soon as they exist

/** Book pile (feet) + Misa (feet, left of the pile). Misa's draw height follows the eye-line rule (Mira-sized). */
export const BOOK_PILE = { x: 1530, y: 508, h: 74, r: 30 };   // Misa's small book stand, just left of her (2026-10-30; was the big pile at 1716, 560)
export const MISA_POS = { x: 1596, y: 526, r: 16 };   // (2026-10-20) right beside the book pile (was 1528, 512)
/** Eye-line rule (tools/eyes.py, props/npc_misa_0 checked by hand): same formula as the camp heroes / Bruno, so her eyes
 *  sit exactly at Mira's height (hero h = 150 x 108 x EYE_K / 110). */
export const misaH = () => Math.round(150 * 108 / 110 * (EYE_K[MISA_ART.sprite()] || 1));
export const MYBOOK_STATION = { x: 1616, y: 626, label: 'Summon Generals', icon: 'star', key: 'L' };   // Misa = the summon page since 2026-10-31 (was 'MyBook')

const S = { t: 0, bubble: null, greetCd: 1.2, lineCd: 7, sisCd: 8, sisReply: null, wave: 0, present: 0, near: false, nameA: 0, facing: 1 };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
/** Speech bubble for Misa (English source line, {name} filled; drawn through i18n.say). */
export function misaSay(line, dur = 3.2) { S.bubble = { text: line, t: 0, dur }; }
/** Misa reacts (after a purchase / unlock in the MyBook screen): presenting pose + a line. */
export function misaReact(line) { S.present = 1.6; if (line) misaSay(line, 3); }
export function misaWave(line) { S.wave = 1.2; if (line) misaSay(line, 2.8); }
/** Turn her to a side for `dur` s (the Pip + Misa chat, hub_fashion.js). */
export function misaFace(dir, dur = 3) { S.faceDir = dir; S.faceT = dur; }

/** Frame index for a pose: real art 0 idle / 1 presenting / 2 waving; placeholder skin 0 idle / 2 wave / 3 cast. */
function frameOf(pose) {
  const real = MISA_ART.sprite() === MISA_ART.base;
  if (pose === 'wave') return 2;
  if (pose === 'present') return real ? 1 : 3;
  return 0;
}
/** PROPS draw hook: Misa (idle bob; waves / presents a book now and then). */
export function drawMisa(ctx, p, t) {
  const h = misaH();
  drawShadow(ctx, p.x, p.y, 30, 10, 0.34);
  const pose = S.wave > 0 ? 'wave' : S.present > 0 ? 'present' : 'idle';
  const id = MISA_ART.sprite() + '_' + frameOf(pose);
  const sy = 1 + (0.5 + 0.5 * Math.sin(t * 2.3)) * 0.02;
  if (assets.has(id)) drawSprite(ctx, id, p.x, p.y, { h, flip: S.facing < 0, sy });
  else if (assets.has(MISA_ART.sprite() + '_0')) drawSprite(ctx, MISA_ART.sprite() + '_0', p.x, p.y, { h, flip: S.facing < 0, sy });
  else {   // no art at all (tools without assets): a tidy stand-in
    ctx.save(); ctx.fillStyle = '#3a5aa0'; ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = 4;
    roundRect(ctx, p.x - 22, p.y - 84, 44, 84, 14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y - 104, 26, 0, Math.PI * 2); ctx.fillStyle = '#f2c8a0'; ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

// ------------------------------------------------------------------ the book pile
const BOOK_COLS = ['#b8321e', '#2e7a3a', '#2a3a8a', '#d89a1a', '#1a7a7a', '#7a4a1e', '#c8462a', '#3a6ab0'];
/** PROPS draw hook: a cosy pile of many books (art id props/book_pile when present, else drawn here). */
export function drawBookPile(ctx, p, t) {
  // Misa's small book stand (user 2026-10-30 pick 5 of docs/misa_deco_placed.png: a folding stand with an open ink-painted book and a red seal),
  // standing just LEFT of her; it is still the MyBook station prop
  if (assets.has('props/misa_shop/deco_5')) { drawShadow(ctx, p.x, p.y, 42, 12, 0.3); drawSprite(ctx, 'props/misa_shop/deco_5', p.x, p.y + 6, { h: 74, raw: true }); drawPileFx(ctx, p, t); return; }
  drawShadow(ctx, p.x, p.y, 96, 24, 0.36);
  if (assets.has(MYBOOK_ART.pile)) { drawSprite(ctx, MYBOOK_ART.pile, p.x, p.y, { h: p.h }); drawPileFx(ctx, p, t); return; }
  ctx.save();
  const k = p.h / 118;   // drawn at origin in a 118 px tall design, scaled to the prop height
  ctx.translate(p.x, p.y); ctx.scale(k, k);
  ctx.lineJoin = 'round';
  const ol = '#1a0d06';
  const book = (cx, by, w, h, col, tilt = 0, open = false) => {
    ctx.save(); ctx.translate(cx, by); ctx.rotate(tilt);
    ctx.lineWidth = 4; ctx.strokeStyle = ol;
    if (open) {   // an open book lying on top: two cream pages
      ctx.fillStyle = shade(col, -0.2); roundRect(ctx, -w / 2 - 4, -h - 4, w + 8, h + 6, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbf0d4'; ctx.beginPath(); ctx.moveTo(-w / 2, -h); ctx.quadraticCurveTo(-w / 4, -h - 8, 0, -h + 2); ctx.lineTo(0, 0); ctx.quadraticCurveTo(-w / 4, -6, -w / 2, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w / 2, -h); ctx.quadraticCurveTo(w / 4, -h - 8, 0, -h + 2); ctx.lineTo(0, 0); ctx.quadraticCurveTo(w / 4, -6, w / 2, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(90,60,30,0.35)'; ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-w * 0.4, -h * 0.75 + k * 6); ctx.lineTo(-w * 0.08, -h * 0.72 + k * 6); ctx.stroke(); ctx.beginPath(); ctx.moveTo(w * 0.08, -h * 0.72 + k * 6); ctx.lineTo(w * 0.4, -h * 0.75 + k * 6); ctx.stroke(); }
      ctx.restore(); return;
    }
    ctx.fillStyle = col; roundRect(ctx, -w / 2, -h, w, h, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f6e8c8'; ctx.fillRect(w / 2 - 7, -h + 4, 4, h - 8);   // page edge
    ctx.fillStyle = shade(col, 0.35); ctx.fillRect(-w / 2 + 8, -h + 3, w * 0.14, h - 6);   // spine band
    ctx.fillStyle = '#ffd86a'; ctx.fillRect(-w / 2 + 8, -h * 0.62, w * 0.14, 3); ctx.fillRect(-w / 2 + 8, -h * 0.38, w * 0.14, 3);
    ctx.restore();
  };
  const x = 0, y = 0;
  // left stack (tall), right stack, a leaning book and one open on top
  let by = y;
  [[96, 22, 0], [88, 20, 1], [100, 24, 2], [84, 18, 3], [92, 22, 4], [78, 18, 5]].forEach(([w, h, c], i) => { book(x - 44 + (i % 2 ? 4 : -3), by, w, h, BOOK_COLS[c], (i % 2 ? 1 : -1) * 0.03); by -= h - 1; });
  const topL = by;
  by = y;
  [[90, 24, 6], [84, 20, 7], [92, 22, 1], [80, 18, 3]].forEach(([w, h, c], i) => { book(x + 52 + (i % 2 ? -3 : 3), by, w, h, BOOK_COLS[c], (i % 2 ? -1 : 1) * 0.04); by -= h - 1; });
  book(x + 50, by, 86, 24, '#2a3a8a', 0, true);
  book(x + 4, y - 6, 22, 70, '#d89a1a', 0.32);   // leaning upright book between the stacks
  // red ribbon bookmark hanging from the tall stack + a little candle on top
  ctx.strokeStyle = '#c2361c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 20, topL + 30); ctx.quadraticCurveTo(x - 10, topL + 52, x - 16, topL + 74); ctx.stroke();
  const cx = x - 52, cy = topL;
  ctx.fillStyle = '#c8a050'; ctx.strokeStyle = ol; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy - 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff4dc'; roundRect(ctx, cx - 6, cy - 30, 12, 28, 3); ctx.fill(); ctx.stroke();
  const fl = Math.sin(t * 9) * 1.5;
  glow(ctx, cx, cy - 38, 40, '#ffc870', 0.55);
  ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.moveTo(cx - 5, cy - 32); ctx.quadraticCurveTo(cx + fl, cy - 52, cx + 5, cy - 32); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.ellipse(cx, cy - 36, 2.4, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  drawPileFx(ctx, p, t);
}
/** A few slow golden sparkles rising from the open book (the "light inside the books" teaser). */
function drawPileFx(ctx, p, t) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const k = ((t * 0.35 + i / 5) % 1), x = p.x + 40 + Math.sin(i * 2.3 + t) * 18, y = p.y - p.h * 0.62 - k * 70;
    const a = Math.sin(k * Math.PI) * 0.8;
    glow(ctx, x, y, 12, '#ffe08a', a * 0.7);
    ctx.fillStyle = rgba('#fff6c8', a); ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ camp update / world UI
/** Called from HubScene.update. */
export function mybookHubUpdate(hub, dt) {
  const P = hub.player;
  if (!P) return;
  if (!hub._mybookInit) {   // shots / quick start: ?spot=mybook puts the hero next to the pile
    hub._mybookInit = true;
    if (hub.params && hub.params.spot === 'mybook') { P.x = MYBOOK_STATION.x - 20; P.y = MYBOOK_STATION.y + 6; P.facing = 1; }
  }
  S.t += dt; S.greetCd -= dt; S.lineCd -= dt;
  S.wave = Math.max(0, S.wave - dt); S.present = Math.max(0, S.present - dt);
  if (S.bubble) { S.bubble.t += dt; if (S.bubble.t >= S.bubble.dur) S.bubble = null; }
  hub._misaTalking = !!S.bubble;   // (Pip the stylist next to her waits while she talks)
  const d = Math.hypot(P.x - MISA_POS.x, P.y - MISA_POS.y);
  S.near = d < 260;
  S.facing = P.x >= MISA_POS.x ? 1 : -1;
  if (!S.near) {   // idle: turned toward her books, a glance around now and then (user 2026-10-30: "pip misa ให้พูดคุยบ้าง หันหน้าทำท่าทางบ้าง")
    S.glanceT = (S.glanceT || 0) - dt;
    if (S.glanceT <= 0) { S.glanceT = 3 + Math.random() * 5; S.glance = Math.random() < 0.35 ? -1 : 1; if (Math.random() < 0.25) S.present = 1.2; }
    S.facing = S.glance || 1;
  }
  S.faceT = (S.faceT || 0) - dt; if (S.faceT > 0 && !S.near) S.facing = S.faceDir;
  S.nameA += ((S.near || (hub.hover && hub.hover.station === 'mybook') ? 1 : 0) - S.nameA) * Math.min(1, dt * 6);
  const name = (hub.profile && hub.profile.name) || 'friend';
  const pipTalks = !!hub._pipTalking || hub.near === 'fashion';   // COSTUMES: Pip (next to her) is talking / being visited: wait
  if (S.near && S.greetCd <= 0 && !S.bubble && !pipTalks) {
    S.greetCd = 18 + Math.random() * 8;
    const friend = misaPerkOf(hub.profile).lv >= 3;   // special greeting perk (friendship Lv 3+)
    const sis = P.heroId === MISA.sister;   // the player plays her big sister Mira
    misaWave(pick(sis ? MISA_SISTER_LINES : friend ? MISA_FRIEND_LINES : MISA_GREET_LINES).replace(/\{name\}/g, name));
  } else if (S.lineCd <= 0 && !S.bubble && !pipTalks && Math.random() < dt * (S.near ? 0.4 : 0.08)) {
    S.lineCd = 10 + Math.random() * 8;
    misaSay(pick(MISA_IDLE_LINES), 3.6);
  }
  // sisters: when Mira (a camp hero) wanders close, a little exchange - Misa first, Mira answers
  S.sisCd -= dt;
  if (S.sisReply) {
    S.sisReply.t -= dt;
    if (S.sisReply.t <= 0) { const r = S.sisReply; S.sisReply = null; if (r.actor && r.actor.say) r.actor.say(r.line, 3.2, true); }
  } else if (S.sisCd <= 0 && !S.bubble) {
    const mira = (hub.npcs || []).find((n) => n.heroId === MISA.sister && Math.hypot(n.x - MISA_POS.x, n.y - MISA_POS.y) < 320);
    if (mira) {
      S.sisCd = 35 + Math.random() * 25;
      const [a, b] = pick(MISA_MIRA_LINES);
      misaSay(a, 3); S.sisReply = { actor: mira, line: b, t: 2.4 };
    } else S.sisCd = 4;
  }
}
/** Debug / tests: start a sisters exchange now (returns the pair or null when Mira is not close). */
export function misaSisterTalk(hub) { S.sisCd = 0; S.bubble = null; S.greetCd = 99; S.lineCd = 99; S.sisReply = null; mybookHubUpdate(hub, 0.001); return S.sisReply ? S.sisReply.line : null; }
/** Called from HubScene.render (world UI pass): name tag or speech bubble over Misa. */
export function mybookHubRender(ctx, hub) {
  if (!hub.profile) return;
  const top = MISA_POS.y - misaH() - 14;
  if (S.bubble) {
    const b = S.bubble, pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
    speechBubble(ctx, sayTr(String(b.text)), MISA_POS.x - 30, top, { size: 21, maxW: 300, pop: Math.max(0.2, pop), alpha: Math.min(1, (b.dur - b.t) / 0.3), fill: '#f0f6ff', border: '#1a2a5a' });
  } else if (S.nameA > 0.02 && hub.near !== 'mybook') {
    text(ctx, MISA.name, MISA_POS.x, top - 6, { size: 22, font: 'body', weight: 800, color: '#dcecff', stroke: '#0a1430', sw: 5, alpha: S.nameA });
  }
}
/** Is (x, y) on Misa (mouse pick)? */
export function hitMisa(x, y) { return Math.abs(x - MISA_POS.x) < 40 && y > MISA_POS.y - misaH() && y < MISA_POS.y + 8; }
