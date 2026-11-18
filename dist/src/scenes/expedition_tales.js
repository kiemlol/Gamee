// V8 — Explore "Hero Tales" (docs/ARCH.md §21): the Story tab's second view (one side story per recruitable hero) and the
// "<Name> joined your party! Now playable." celebration card shown after inviting a hero NPC at 100 % Bonds.
// Logic: game/explore_arcs.js (tale state, battles, scenes) + game/explore_bonds.js (gates, invite = unlock the hero).
// Scene hooks used (scenes/expedition.js): S.talesSel, S.talesScroll, S.playArcScene(arcId, idx), S.gotoArcObjective(arcId),
// S.openBondsFor(npcId), S.closeRecruit(), S.rc = {id, t} (recruit card).
import { W, H } from '../core/engine.js';
import { tr } from '../core/i18n.js';
import { text, glow, roundRect, wrapText, checkMark, drawSprite, drawShadow } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { ARCS, ARC_BY_ID } from '../data/explore_heroes.js';
import { LOCATIONS } from '../data/expeditions.js';
import { NPC_ROSTER } from '../data/explore_npcs.js';
import { CHAPTERS } from '../data/explore_story.js';
import { arcState, arcStatus, arcAfterBeat, arcObjectiveInfo, arcWins, heroLabel } from '../game/explore_arcs.js';
import { bondOf, gateOf, canInvite } from '../game/explore_bonds.js';
import { stepToward } from '../game/explore_story.js';
import { chunky, cream, stamp } from './screens_ui.js';
import { pillButton } from './hub_items.js';
import { speechBubble } from './hub_ui.js';
import { classIcon } from './hero_class.js';
import { drawNpc, npcPortrait } from './explore_art.js';

const TAU = Math.PI * 2;
const inR = (S, r) => S.ptr && S.ptr.in(r);
const STATUS = {
  locked: ['LOCKED', '#8a7a68'], new: ['NEW TALE', '#c2361c'], active: ['IN PROGRESS', '#c88a1a'], done: ['COMPLETE', '#3a8a3a'], joined: ['JOINED', '#b0742a'],
};
function chip(ctx, label, color, x, y, h = 26, size = 15) {
  const w = Math.max(60, label.length * size * 0.62 + 22);
  ctx.fillStyle = color; roundRect(ctx, x - w, y, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(42,20,6,0.55)'; ctx.stroke();
  text(ctx, label, x - w / 2, y + h / 2 + 1, { size, font: 'body', weight: 800, color: '#fff', sw: 0 });
  return w;
}
/** Status key of a tale for the list: locked | new | active | done | joined. */
function statusOf(p, a) {
  const st = arcStatus(p, a.id);
  if (st === 'done' && bondOf(p, a.npc).recruited) return 'joined';
  return st;
}
/** What a step's row says once reached. */
const stepDone = (st, i) => i < st.step;

// ------------------------------------------------------------------ Hero Tales view (inside the Story panel)
export function drawTalesView(ctx, S, t, x, y, w, h) {
  const p = S.p;
  const open = ARCS.filter((a) => arcState(p, a.id).step >= 0).length, joined = ARCS.filter((a) => bondOf(p, a.npc).recruited).length;
  text(ctx, `Hero Tales  ·  ${open} / ${ARCS.length} open  ·  ${joined} joined`, x + 210, y + 56, { size: 24, font: 'body', weight: 800, italic: true, color: '#7a4a1a', sw: 0, align: 'left' });
  if (!S.talesSel || !ARC_BY_ID[S.talesSel]) S.talesSel = (ARCS.find((a) => arcStatus(p, a.id) === 'new') || ARCS.find((a) => arcStatus(p, a.id) === 'active') || ARCS[0]).id;
  // ---- list (left, scrolls)
  const lx = x + 26, ly = y + 96, lw = 520, lh = h - 122, rowH = 86, gap = 6;
  const total = ARCS.length * (rowH + gap) - gap, maxS = Math.max(0, total - lh);
  let fi = ARCS.findIndex((a) => S.isFocus('tale:' + a.id));
  const fresh = S.talesReveal !== S.talesSel;
  if (fresh) fi = ARCS.findIndex((a) => a.id === S.talesSel);   // a new selection: scroll it into view
  S.talesReveal = S.talesSel;
  if (fi >= 0 && (S.focusMoved || fresh)) {   // keyboard / pad focus: keep the focused row in view
    const ry = fi * (rowH + gap);
    if (ry < (S.talesScroll || 0)) S.talesScroll = ry;
    else if (ry + rowH > (S.talesScroll || 0) + lh) S.talesScroll = ry + rowH - lh;
  }
  S.talesScroll = clamp(S.talesScroll || 0, 0, maxS);
  S.listBox = { x: lx, y: ly, w: lw, h: lh, key: 'talesScroll', max: maxS };
  ctx.fillStyle = 'rgba(90,58,28,0.08)'; roundRect(ctx, lx - 6, ly - 6, lw + 12, lh + 12, 16); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(lx - 6, ly - 4, lw + 12, lh + 8); ctx.clip();
  ARCS.forEach((a, i) => {
    const r = { x: lx, y: ly + i * (rowH + gap) - S.talesScroll, w: lw, h: rowH };
    const pick = () => { if (S.talesSel !== a.id) { S.talesSel = a.id; S.sfx('ui_card', { vol: 0.6 }); } };
    if (r.y + r.h < ly + 2 || r.y > ly + lh - 2) { S.hit('tale:' + a.id, r, pick, { off: true }); return; }   // keyboard-reachable
    const N = NPC_ROSTER[a.npc], b = bondOf(p, a.npc), stKey = statusOf(p, a), st = arcState(p, a.id);
    const sel = S.talesSel === a.id, vis = { x: r.x, y: Math.max(r.y, ly), w: r.w, h: Math.min(r.y + r.h, ly + lh) - Math.max(r.y, ly) };
    const foc = S.isFocus('tale:' + a.id) || (vis.h > 0 && inR(S, vis));
    ctx.fillStyle = sel ? 'rgba(255,226,160,0.85)' : foc ? 'rgba(255,240,210,0.65)' : stKey === 'locked' ? 'rgba(80,64,52,0.18)' : 'rgba(255,248,230,0.4)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.lineWidth = sel || foc ? 3 : 1.5; ctx.strokeStyle = sel ? '#a06a2a' : foc ? '#c88a1a' : 'rgba(90,58,28,0.3)'; ctx.stroke();
    npcPortrait(ctx, a.npc, r.x + 44, r.y + rowH / 2, 31, { silhouette: !b.met, ring: b.met ? N.color : '#6a6070' });
    const locked = stKey === 'locked';
    text(ctx, a.title, r.x + 88, r.y + 28, { size: 23, color: locked ? '#8a7a68' : '#3a1a06', sw: 0, align: 'left', maxWidth: lw - 230 });
    const who = b.met ? `${N.name}  ·  ${tr(N.title)}` : locked ? `Opens after: ${(arcAfterBeat(a) || {}).title || '?'}` : '???';
    text(ctx, who, r.x + 88, r.y + 56, { size: 17, font: 'body', weight: 800, italic: !b.met, color: b.met ? '#6a4a2a' : '#8a7a68', sw: 0, align: 'left', maxWidth: lw - 230 });
    // progress pips
    const n = a.steps.length;
    for (let k = 0; k < n; k++) {
      const px = r.x + 90 + k * 18, py = r.y + 74, dn = st.step >= 0 && (k < st.step || (k === st.step && k === n - 1));
      ctx.beginPath(); ctx.arc(px, py, 5.5, 0, TAU); ctx.fillStyle = dn ? '#3a9a3a' : k === st.step ? '#e8a020' : 'rgba(90,70,50,0.3)'; ctx.fill();
    }
    const [lab, col] = STATUS[stKey];
    chip(ctx, lab, col, r.x + lw - 12, r.y + 14);
    const ao = st.step >= 0 && stKey !== 'done' && stKey !== 'joined' ? arcObjectiveInfo(p, a.id) : null;
    if (ao && ao.battle) { const k2 = 1 + Math.sin(t * 6) * 0.1; ctx.save(); ctx.translate(r.x + lw - 26, r.y + 60); ctx.scale(k2, k2); ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fillStyle = '#e0402a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#2a1406'; ctx.stroke(); text(ctx, '!', 0, 1, { size: 18, color: '#fff', sw: 0 }); ctx.restore(); }
    else if (st.step >= 0 && st.seen < st.step) { const k2 = 1 + Math.sin(t * 6) * 0.1; ctx.beginPath(); ctx.arc(r.x + lw - 26, r.y + 60, 8 * k2, 0, TAU); ctx.fillStyle = '#c2361c'; ctx.fill(); }
    S.hit('tale:' + a.id, vis.h > 10 ? vis : r, pick, vis.h > 10 ? {} : { off: true });
  });
  ctx.restore();
  if (maxS > 0) {   // scrollbar
    const th = lh - 20, k = lh / total, ty = ly + 10 + (S.talesScroll / total) * th;
    ctx.fillStyle = 'rgba(90,58,28,0.18)'; roundRect(ctx, lx + lw + 10, ly + 10, 6, th, 3); ctx.fill();
    ctx.fillStyle = 'rgba(90,58,28,0.7)'; roundRect(ctx, lx + lw + 10, ty, 6, Math.max(30, th * k), 3); ctx.fill();
  }
  drawTaleDetail(ctx, S, t, x + 580, y + 96, w - 606, h - 122);
}

function drawTaleDetail(ctx, S, t, x, y, w, h) {
  const p = S.p, a = ARC_BY_ID[S.talesSel], N = NPC_ROSTER[a.npc], b = bondOf(p, a.npc), st = arcState(p, a.id), stKey = statusOf(p, a);
  ctx.fillStyle = 'rgba(255,248,230,0.4)'; roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(90,58,28,0.35)'; ctx.stroke();
  // hero art (right) + header
  const ax = x + w - 150, ay = y + 300;
  glow(ctx, ax, ay - 130, 190, b.met ? N.color : '#6a6070', 0.25);
  drawNpc(ctx, a.npc, ax, ay, { scale: 1.55, silhouette: !b.met, frame: b.met ? Math.floor(t * 0.6) % 2 === 0 ? 0 : 2 : 0, sy: 1 + Math.sin(t * 2.2) * 0.012 });
  const lab = heroLabel(a.npc);
  classIcon(ctx, lab.cls === 'acolyte' ? 'acolyte' : lab.cls, ax + 92, y + 36, 40, { alpha: b.met ? 1 : 0.4 });
  const tw = w - 330;
  text(ctx, 'HERO TALE', x + 30, y + 30, { size: 18, font: 'body', weight: 800, color: '#a0361c', sw: 0, align: 'left' });
  cream(ctx, a.title, x + 30, y + 70, 36, { align: 'left', maxWidth: tw });
  text(ctx, b.met ? `${N.name}  ·  ${tr(N.title)}` : 'A hero you have not met yet', x + 30, y + 110, { size: 22, font: 'body', weight: 800, italic: !b.met, color: '#6a4a2a', sw: 0, align: 'left', maxWidth: tw });
  const bh = wrapText(ctx, tr(a.blurb), x + 30, y + 146, tw, 27, { size: 20, font: 'body', weight: 600, color: '#2a1a0e' });
  const [slab, scol] = STATUS[stKey];
  chip(ctx, slab, scol, x + 30 + 150, y + 156 + bh, 30, 17);
  if (N.gate) {   // Rook / Morgash: the bond gate (Morgash shows the duel count)
    const g = gateOf(p, a.npc), wins = arcWins(p, a.id);
    const gl = g ? (N.gate.won.length > 1 ? `Duels won: ${Math.min(wins, N.gate.won.length)} / ${N.gate.won.length}` : 'Beat him first!') : 'Respect earned!';
    chip(ctx, gl, g ? '#7a3a8a' : '#3a8a3a', x + 30 + 150 + 12 + Math.max(170, gl.length * 10.5 + 22), y + 156 + bh, 30, 17);
  }
  // steps
  let ry = Math.max(y + 330, y + 200 + bh);
  const stepH = 70, maxRows = Math.floor((y + h - 190 - ry) / (stepH + 8));
  const first = Math.max(0, Math.min(a.steps.length - maxRows, st.step - maxRows + 2));
  for (let i = first; i < a.steps.length && i < first + maxRows; i++) {
    const s = a.steps[i], reached = st.step >= 0 && i <= st.step, done = stepDone(st, i) || (reached && !s.objective), cur = i === st.step && s.objective;
    const r = { x: x + 20, y: ry, w: w - 40, h: stepH }, foc = reached && (S.isFocus('tstep:' + i) || inR(S, r));
    ctx.fillStyle = cur ? 'rgba(255,220,140,0.55)' : 'rgba(255,248,226,0.4)'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.lineWidth = foc ? 3 : 1.5; ctx.strokeStyle = foc ? '#c88a1a' : 'rgba(90,58,28,0.3)'; ctx.stroke();
    if (done) { ctx.beginPath(); ctx.arc(r.x + 34, r.y + 35, 18, 0, TAU); ctx.fillStyle = '#3a9a3a'; ctx.fill(); checkMark(ctx, r.x + 34, r.y + 35, 11, '#ffffff'); }
    else if (cur) { const k = 1 + Math.sin(t * 4) * 0.1; ctx.beginPath(); ctx.arc(r.x + 34, r.y + 35, 17 * k, 0, TAU); ctx.fillStyle = s.objective.battle ? '#e0402a' : '#e8a020'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#2a1406'; ctx.stroke(); text(ctx, '!', r.x + 34, r.y + 36, { size: 21, color: s.objective.battle ? '#fff' : '#2a1406', sw: 0 }); }
    else { ctx.beginPath(); ctx.arc(r.x + 34, r.y + 35, 17, 0, TAU); ctx.fillStyle = 'rgba(90,70,50,0.3)'; ctx.fill(); text(ctx, '?', r.x + 34, r.y + 36, { size: 21, color: '#8a7a68', sw: 0 }); }
    text(ctx, reached ? s.title : '???', r.x + 66, r.y + 24, { size: 22, color: reached ? '#3a1a06' : '#8a7a68', sw: 0, align: 'left', maxWidth: r.w - 250 });
    text(ctx, reached ? s.goal : 'Keep going to find out...', r.x + 66, r.y + 52, { size: 17, font: 'body', weight: 700, italic: !reached, color: done ? '#2a7a2a' : '#6a4a2a', sw: 0, align: 'left', maxWidth: r.w - 250 });
    if (reached) {
      const unseen = i > st.seen, br = { x: r.x + r.w - 150, y: r.y + 14, w: 132, h: 42 };
      pillButton(ctx, unseen ? 'Watch' : 'Replay', br.x, br.y, br.w, br.h, { sel: foc, color: unseen ? '#c2361c' : '#8a5a2a', size: 20 });
      if (unseen) { ctx.fillStyle = '#c2361c'; roundRect(ctx, br.x - 30, br.y - 8, 50, 22, 11); ctx.fill(); text(ctx, 'NEW', br.x - 5, br.y + 3, { size: 14, color: '#fff', sw: 0 }); }
      S.hit('tstep:' + i, r, () => S.playArcScene(a.id, i));
    }
    ry += stepH + 8;
  }
  // objective / status box
  const oy = y + h - 172, oh = 152;
  ctx.fillStyle = 'rgba(194,70,28,0.12)'; roundRect(ctx, x + 20, oy, w - 40, oh, 16); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#c2461c'; ctx.stroke();
  let head = 'CURRENT OBJECTIVE', goal = '', hint = '', btn = null;
  if (stKey === 'locked') {
    const ab = arcAfterBeat(a), ci = ab ? CHAPTERS.findIndex((c) => c.id === ab.chapter) : 0;
    head = 'NOT YET'; goal = 'This tale has not started yet';
    hint = ab ? `It opens when the main story reaches "${ab.title}" (Chapter ${ci + 1}).` : '';
  } else if (stKey === 'done' || stKey === 'joined') {
    head = stKey === 'joined' ? 'IN YOUR PARTY' : 'TALE COMPLETE';
    goal = stKey === 'joined' ? `${N.name} is a playable hero now!` : canInvite(p, a.npc) ? `${N.name} is ready to join your party!` : `Reach 100% bond with ${N.name} to recruit them`;
    hint = stKey === 'joined' ? 'Pick them in the Heroes tent or in the lobby.' : `Bond ${b.pts}%  ·  favours, talks and gifts on the Bonds page.`;
    btn = ['Open Bonds', () => S.openBondsFor(a.npc)];
  } else {
    const oi = arcObjectiveInfo(p, a.id);
    goal = oi.goal;
    if (oi.battle) hint = 'Send a party there: the tale battle waits for you!';
    else if (oi.quest) hint = 'Open the Bonds tab to hand it over.';
    if (oi.hidden) { const via = stepToward(p, oi.loc); hint = via ? `Hidden in the fog: explore ${LOCATIONS[via].name} first.` : 'Hidden in the fog: keep exploring nearby.'; }
    btn = oi.quest ? ['Open Bonds', () => S.openBondsFor(a.npc)] : oi.loc ? ['Show on map', () => S.gotoArcObjective(a.id)] : null;
  }
  text(ctx, head, x + 44, oy + 30, { size: 18, font: 'body', weight: 800, color: '#a0361c', sw: 0, align: 'left' });
  text(ctx, goal, x + 44, oy + 68, { size: 25, color: '#3a1a06', sw: 0, align: 'left', maxWidth: w - 330 });
  if (hint) wrapText(ctx, hint, x + 44, oy + 104, w - 330, 24, { size: 18, font: 'body', weight: 700, italic: true, color: '#6a4a2a' });
  if (btn) {
    const br = { x: x + w - 250, y: oy + oh / 2 - 30, w: 210, h: 60 };
    pillButton(ctx, btn[0], br.x, br.y, br.w, br.h, { sel: S.isFocus('tobj') || inR(S, br), color: '#2e9447', size: 22 });
    S.hit('tobj', br, btn[1]);
  }
}

// ------------------------------------------------------------------ recruit celebration card
/** S.rc = {id (hero NPC id), t}: "<Name> joined your party! Now playable." */
export function drawRecruitCard(ctx, S, t) {
  const rc = S.rc, N = NPC_ROSTER[rc.id];
  if (!N) { S.rc = null; return; }
  const k = clamp(rc.t / 0.35, 0, 1), pop = easeOutBack(k);
  ctx.fillStyle = `rgba(6,4,10,${0.86 * k})`; ctx.fillRect(0, 0, W, H);
  // soft rays behind the hero
  ctx.save(); ctx.translate(W / 2, 500); ctx.rotate(t * 0.12); ctx.globalAlpha = 0.11 * k;
  for (let i = 0; i < 16; i++) { ctx.rotate(TAU / 16); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-55, -620); ctx.lineTo(55, -620); ctx.closePath(); ctx.fillStyle = i % 2 ? '#ffd23f' : N.color; ctx.fill(); }
  ctx.restore();
  glow(ctx, W / 2, 470, 380, N.color, 0.4 * k);
  glow(ctx, W / 2, 470, 220, '#ffffff', 0.2 * k);
  // the hero (waving / striking pose), big
  ctx.save(); ctx.translate(W / 2, 700); ctx.scale(pop, pop);
  drawShadow(ctx, 0, 0, 120, 26, 0.45);
  drawNpc(ctx, rc.id, 0, 0, { scale: 2.55, frame: Math.floor(rc.t * 1.5) % 2 ? 3 : 0, shadow: false, sy: 1 + Math.sin(t * 3) * 0.015 });
  ctx.restore();
  stamp(ctx, 'NEW HERO!', W / 2 - 380, 470, 0.85, Math.min(1, rc.t * 3), -0.16, '#ff6a9a');
  const lab = heroLabel(rc.id);
  chunky(ctx, `${lab.name} joined your party!`, W / 2, 118 + 20 * (1 - k), 74, { maxWidth: 1500 });
  text(ctx, 'Now playable.', W / 2, 196, { size: 40, font: 'body', weight: 800, color: '#fff3c4', stroke: '#1a0d06', sw: 6 });
  // class + title strip
  const sy = 790;
  ctx.fillStyle = 'rgba(18,10,8,0.82)'; roundRect(ctx, W / 2 - 330, sy, 660, 64, 32); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = N.color; ctx.stroke();
  classIcon(ctx, lab.cls, W / 2 - 290, sy + 32, 50);
  text(ctx, `${tr(lab.title)}  ·  ${lab.cls ? lab.cls.toUpperCase() : 'HERO'}`, W / 2 + 20, sy + 33, { size: 28, color: '#fff3d6', stroke: '#120a08', sw: 3, maxWidth: 560 });
  text(ctx, 'Pick them in the Heroes tent or in the lobby. They now hang out in your camp too.', W / 2, sy + 104, { size: 22, font: 'body', weight: 700, italic: true, color: '#e6d4ab', sw: 0, maxWidth: 1200 });
  // their join line (character speech: Thai in th mode)
  if (rc.t > 0.5 && N.joinLine) speechBubble(ctx, N.joinLine, W / 2 + 380, 380, { size: 26, maxW: 440, pop: Math.min(1, (rc.t - 0.5) / 0.2) });
  const r = { x: W / 2 - 170, y: H - 128, w: 340, h: 76 };
  pillButton(ctx, 'Awesome!', r.x, r.y, r.w, r.h, { sel: true, color: '#2e9447', size: 34 });
  S.hit('rc_ok', r, () => S.closeRecruit());
  S.modalRect = { x: 0, y: 0, w: W, h: H };
  if (!S.focus || S.focus === 'close') S.focus = 'rc_ok';
}
export { drawSprite };
