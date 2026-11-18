// EXPLORE v2 — Story tab (chapter list, beats, current objective) and the cutscene player (docs/ARCH.md §21).
// Cutscene: dim page, big standing speaker art (NPC / Margaret left, heroes right), name plate, typewriter text box,
// chapter title card on a chapter's first beat. Lines are English sources translated with tr() (Thai in th mode,
// src/i18n/th_explore_story.js); {lead} = the adventurer's hero, {name} = the adventurer.
// V9 (docs/STORY_V9.md §10, work package U2) — cutscene staging, all optional per beat / line (unknown keys ignored):
//   * volume title card before the chapter card on a volume's first beat (Vol II-IV): a cream page turns in, "VOLUME II ·
//     The Oath of the Peach Garden", the page's map small and tilted (2.5 s or a key);
//   * line {bg: 'cg/<id>'} (or beat stage.bg): a full-screen cutscene still (assets cg/cg_<id>) behind the speakers with a
//     slow pan, 0.4 s crossfade, held while consecutive lines use the same still;
//   * line fx: shake, rip (a jagged tear opens onto the still), darken (rest of the beat), whisper (small italic, slow, no
//     speaker art), flashback ... flashback_end (sepia ink wash + vignette + page border), boss (the objective's boss /
//     elite slides in with its name plate, violet flash), ink (violet ink wipe), pop / bell / roar / frost / thaw / stamp;
//     flash: '#rrggbb' (0.3 s colour flash), name (name plate override), special (pose 3 of a 4-pose sheet), music;
//   * speakers 'margin' (a cream note card in the top-right corner, handwriting-style ink), 'mon:<id>' (monster art),
//     'npc:quillan' as "???" before v4_pages (explore_art.js speakerOf).
// Every effect is a pure function of (beat, line, time on the line), so ?expscene=N:line shots show it exactly.
// Story tab (V9): volume tabs I-IV over the chapter list (4 chapters per volume), locked volumes sealed; the header shows
// the volume title (+ its badge once earned, game/explore_story.js §7.3).
import { W, H } from '../core/engine.js';
import { tr } from '../core/i18n.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, roundRect, measure, wrapText, tri, checkMark, rgba, drawSprite } from '../core/render.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { HEROES } from '../data/heroes.js';
import { MAPS } from '../data/expeditions.js';
import { BEATS, CHAPTERS, VOLUMES } from '../data/explore_story.js';
import { chapters, currentBeat, objectiveInfo, nextUnseen, chapterIndex, volumeProgress } from '../game/explore_story.js';
import { pagesOf } from '../game/expedition.js';
import { monsterInfo } from '../game/explore_monsters.js';
import { ALL_ENEMIES } from '../data/enemies.js';
import { chunky, cream, drawKeys, CREAM, glyph } from './screens_ui.js';
import { pillButton } from './hub_items.js';
import { speakerOf, drawSpeaker, npcPortrait, npcArt } from './explore_art.js';
import { placeLabel, mapArt, ROMAN, drawRibbon, drawSeal } from './expedition_ui.js';
// V8 Hero Tales: the Story tab has two views (Main Story | Hero Tales, scenes/expedition_tales.js) and the cutscene player
// also plays tale steps (cut.arc = tale id, cut.idx = step index; a tale's first step shows a "HERO TALE" title card).
import { ARC_BY_ID } from '../data/explore_heroes.js';
import { petName, arcUnseenCount } from '../game/explore_arcs.js';
import { drawTalesView } from './expedition_tales.js';

const TAU = Math.PI * 2;
export const TABP = { x: 28, y: 24, w: 1398, h: 1032 };
const inR = (S, r) => S.ptr && S.ptr.in(r);
/** Story line -> display text (translated, {lead} / {name} filled; names stay Latin). */
export function storyText(line, p) {
  const lead = (HEROES[(p && p.heroId) || 'bram'] || {}).name || 'Hero';
  return tr(String(line)).replace(/\{lead\}/g, lead).replace(/\{name\}/g, (p && p.name) || '').replace(/\{pet\}/g, () => petName(p));
}
/** Volume (1-4) of a chapter / beat. */
const volOfCh = (c) => (c && c.vol) || 1;
/** Chapter number inside its volume (1-4). */
function chNum(ch) { return CHAPTERS.filter((c) => volOfCh(c) === volOfCh(ch)).indexOf(ch) + 1; }

// ------------------------------------------------------------------ Story tab
export function drawStoryTab(ctx, S, t) {
  const p = S.p, { x, y, w, h } = TABP;
  ctx.fillStyle = 'rgba(8,4,10,0.72)'; ctx.fillRect(0, 0, x + w + 20, H);
  panel(ctx, x, y, w, h, 'parchment', { seed: 131 });
  chunky(ctx, 'STORY', x + 40, y + 52, 50, { align: 'left' });
  // V8: Main Story | Hero Tales toggle
  const views = [['main', 'Main Story'], ['tales', 'Hero Tales']], vw = 220, vx = x + w - 40 - views.length * (vw + 10);
  views.forEach(([id, label], i) => {
    const r = { x: vx + i * (vw + 10), y: y + 30, w: vw, h: 46 }, on = (S.storyView || 'main') === id;
    if (on) { ctx.fillStyle = '#ffe27a'; roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 27); ctx.fill(); }
    pillButton(ctx, label, r.x, r.y, r.w, r.h, { sel: S.isFocus('sv:' + id) || inR(S, r), color: on ? '#c2461c' : '#8a6a4a', size: 21 });
    const n = id === 'tales' ? arcUnseenCount(p) : 0;
    if (n) newBadge(ctx, r.x + r.w - 12, r.y - 4, t);
    S.hit('sv:' + id, r, () => { if ((S.storyView || 'main') !== id) { S.storyView = id; S.sfx('ui_card', { vol: 0.6 }); } });
  });
  if (S.storyView === 'tales') { drawTalesView(ctx, S, t, x, y, w, h); return; }
  const cur = currentBeat(p), unseen = nextUnseen(p), curVol = cur.vol || 1;
  if (S.storyCh == null) S.storyCh = chapterIndex(cur);
  if (!S.storyVol || !VOLUMES[S.storyVol]) S.storyVol = volOfCh(CHAPTERS[S.storyCh]) || curVol;
  const vol = S.storyVol, V = VOLUMES[vol];
  if (volOfCh(CHAPTERS[S.storyCh]) !== vol) S.storyCh = CHAPTERS.findIndex((c) => volOfCh(c) === vol);
  // header: the volume title (+ its badge once earned)
  const vmax = vx - (x + 210) - (unseen >= 0 ? 260 : 30), vt = tr(V.title), vtw = Math.min(measure(ctx, vt, 26, 'body', 800, true), vmax);
  text(ctx, vt, x + 210, y + 56, { size: 26, font: 'body', weight: 800, italic: true, color: '#7a4a1a', sw: 0, align: 'left', maxWidth: vmax });
  const badge = V.badge && Array.isArray(p.badges) && p.badges.includes(V.badge) ? tr(V.badge) : null;
  if (badge) {
    const bw = measure(ctx, badge, 17, 'body', 800, true) + 44, bx = x + 210 + vtw + 16;
    if (bx + bw < x + 210 + vmax + 20) {
      ctx.fillStyle = '#c88a1a'; roundRect(ctx, bx, y + 42, bw, 28, 14); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffe27a'; ctx.stroke();
      glyph(ctx, 'star', bx + 16, y + 56, 16, '#fff3c4');
      text(ctx, badge, bx + 28, y + 57, { size: 17, font: 'body', weight: 800, color: '#fff8e0', sw: 0, align: 'left' });
    }
  }
  // ---- volume tabs I-IV (over the chapter list)
  const cx = x + 30, cw = 500, P = pagesOf(p), tw2 = (cw - 3 * 8) / 4;
  for (const v of [1, 2, 3, 4]) {
    if (!VOLUMES[v]) continue;
    const r = { x: cx + (v - 1) * (tw2 + 8), y: y + 92, w: tw2, h: 46 }, on = v === vol;
    const vp = volumeProgress(p, v), locked = vp.state === 'locked' || !P.open.includes(v), foc = S.isFocus('vol:' + v) || inR(S, r);
    const col = (MAPS[v] && MAPS[v].ribbon) || '#8a6a4a';
    if (on) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.7, col, 0.3);
    ctx.fillStyle = locked ? 'rgba(90,80,70,0.45)' : on ? col : rgba(col, 0.55); roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.lineWidth = foc ? 4 : on ? 3 : 2; ctx.strokeStyle = foc ? '#c88a1a' : on ? '#2a1406' : 'rgba(60,40,20,0.45)'; ctx.stroke();
    if (locked) drawSeal(ctx, r.x + 19, r.y + r.h / 2, 26);
    text(ctx, `VOL ${ROMAN[v]}`, r.x + r.w / 2 + (locked ? 14 : 0), r.y + r.h / 2 + 1, { size: locked ? 19 : 22, color: locked ? '#d8d0c4' : '#fff8e0', stroke: '#2a1406', sw: 4, maxWidth: r.w - (locked ? 40 : 12) });
    if (!locked && vp.state === 'done') { ctx.beginPath(); ctx.arc(r.x + r.w - 10, r.y + 8, 10, 0, TAU); ctx.fillStyle = '#3a9a3a'; ctx.fill(); checkMark(ctx, r.x + r.w - 10, r.y + 8, 6, '#ffffff'); }
    else if (!locked && BEATS.some((b) => (b.vol || 1) === v && b.index > S.e.story.seen && b.index <= S.e.story.beat)) newBadge(ctx, r.x + r.w - 14, r.y - 2, t);
    S.hit('vol:' + v, r, () => {
      if (locked) { S.sfx('ui_back', { vol: 0.6 }); S.toast(tr(`Volume ${ROMAN[v]} is sealed`), tr(`Finish Volume ${v - 1} to break the seal.`), '#ffb09a'); return; }
      if (S.storyVol !== v) { S.storyVol = v; S.storyCh = v === curVol ? chapterIndex(cur) : CHAPTERS.findIndex((c) => volOfCh(c) === v); S.sfx('ui_card', { vol: 0.6 }); }
    });
  }
  // ---- chapter cards of the volume (left)
  const chs = chapters(p, vol), chh = 204, top = y + 150;
  chs.forEach((c, k) => {
    const gi = CHAPTERS.indexOf(c.chapter), n = k + 1;
    const r = { x: cx, y: top + k * (chh + 10), w: cw, h: chh }, sel = S.storyCh === gi, foc = S.isFocus('ch:' + gi) || inR(S, r);
    const locked = c.state === 'locked';
    if (sel) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.6, '#ffd23f', 0.22);
    ctx.fillStyle = locked ? 'rgba(60,46,36,0.25)' : sel ? 'rgba(255,236,190,0.75)' : 'rgba(255,244,220,0.45)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
    ctx.lineWidth = foc ? 4 : sel ? 3 : 2; ctx.strokeStyle = foc ? '#c88a1a' : sel ? '#a06a2a' : 'rgba(90,58,28,0.35)'; ctx.stroke();
    // chapter number medallion
    ctx.beginPath(); ctx.arc(r.x + 52, r.y + 54, 32, 0, TAU); ctx.fillStyle = locked ? '#8a7a68' : c.state === 'done' ? '#3a8a3a' : '#c2461c'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#2a1406'; ctx.stroke();
    text(ctx, String(n), r.x + 52, r.y + 56, { size: 34, color: '#fff3dc', stroke: '#2a1406', sw: 4 });
    text(ctx, vol > 1 ? `VOLUME ${ROMAN[vol]} · CHAPTER ${n}` : `CHAPTER ${n}`, r.x + 100, r.y + 32, { size: 18, font: 'body', weight: 800, color: '#8a5a2a', sw: 0, align: 'left' });
    text(ctx, locked ? '???' : tr(c.chapter.title), r.x + 100, r.y + 64, { size: 29, color: locked ? '#8a7a68' : '#3a1a06', sw: 0, align: 'left', maxWidth: cw - 120 });
    if (!locked) {
      ctx.save(); ctx.beginPath(); ctx.rect(r.x + 10, r.y + 92, r.w - 20, r.h - 136); ctx.clip();
      wrapText(ctx, tr(c.chapter.blurb), r.x + 24, r.y + 112, cw - 48, 24, { size: 18, font: 'body', weight: 600, color: '#4a3020' });
      ctx.restore();
    } else text(ctx, 'Finish the previous chapter to unlock.', r.x + 24, r.y + 116, { size: 19, font: 'body', weight: 700, italic: true, color: '#8a7a68', sw: 0, align: 'left' });
    // progress
    const bx = r.x + 24, by = r.y + r.h - 30, bw = cw - 150;
    ctx.fillStyle = 'rgba(60,40,20,0.25)'; roundRect(ctx, bx, by, bw, 14, 7); ctx.fill();
    if (c.done) { ctx.fillStyle = c.state === 'done' ? '#3a9a3a' : '#e8a020'; roundRect(ctx, bx, by, Math.max(14, bw * c.done / c.beats.length), 14, 7); ctx.fill(); }
    text(ctx, c.state === 'done' ? 'Complete' : `${c.done} / ${c.beats.length}`, r.x + r.w - 24, by + 7, { size: 19, font: 'body', weight: 800, color: c.state === 'done' ? '#2a7a2a' : '#5a3a1c', sw: 0, align: 'right' });
    const nw = c.beats.some((b) => b.index > S.e.story.seen && b.index <= S.e.story.beat);
    if (nw) newBadge(ctx, r.x + r.w - 40, r.y + 30, t);
    S.hit('ch:' + gi, r, () => { if (locked) { S.sfx('ui_back', { vol: 0.6 }); S.toast('Chapter locked', 'Finish the previous chapter first.'); return; } S.storyCh = gi; S.sfx('ui_card', { vol: 0.6 }); });
  });
  // ---- beats of the selected chapter (right)
  const ch = CHAPTERS[S.storyCh], beats = BEATS.filter((b) => b.chapter === ch.id);
  const rx = x + 560, rw = w - 590;
  cream(ctx, tr(ch.title), rx, y + 120, 34, { align: 'left', maxWidth: rw });
  let ry = y + 160;
  for (const b of beats) {
    const reached = b.index <= S.e.story.beat, done = b.index < S.e.story.beat || (b.index === S.e.story.beat && !b.objective), current = b.index === S.e.story.beat;
    const r = { x: rx, y: ry, w: rw, h: 96 }, foc = S.isFocus('beat:' + b.id) || inR(S, r);
    ctx.fillStyle = current ? 'rgba(255,220,140,0.55)' : 'rgba(255,248,226,0.35)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.lineWidth = foc && reached ? 3.5 : 2; ctx.strokeStyle = foc && reached ? '#c88a1a' : 'rgba(90,58,28,0.3)'; ctx.stroke();
    if (done) { ctx.beginPath(); ctx.arc(r.x + 40, r.y + 48, 22, 0, TAU); ctx.fillStyle = '#3a9a3a'; ctx.fill(); checkMark(ctx, r.x + 40, r.y + 48, 13, '#ffffff'); }
    else if (current) { const k = 1 + Math.sin(t * 4) * 0.1; ctx.beginPath(); ctx.arc(r.x + 40, r.y + 48, 20 * k, 0, TAU); ctx.fillStyle = '#e8a020'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#2a1406'; ctx.stroke(); text(ctx, '!', r.x + 40, r.y + 49, { size: 24, color: '#2a1406', sw: 0 }); }
    else { ctx.beginPath(); ctx.arc(r.x + 40, r.y + 48, 20, 0, TAU); ctx.fillStyle = 'rgba(90,70,50,0.35)'; ctx.fill(); text(ctx, '?', r.x + 40, r.y + 49, { size: 24, color: '#8a7a68', sw: 0 }); }
    text(ctx, reached ? tr(b.title) : '???', r.x + 78, r.y + 32, { size: 26, color: reached ? '#3a1a06' : '#8a7a68', sw: 0, align: 'left', maxWidth: rw - 300 });
    text(ctx, reached ? tr(b.goal) : 'Keep going to find out...', r.x + 78, r.y + 66, { size: 19, font: 'body', weight: 700, italic: !reached, color: done ? '#2a7a2a' : '#6a4a2a', sw: 0, align: 'left', maxWidth: rw - 300 });
    if (reached) {
      const unseenB = b.index > S.e.story.seen;
      const br = { x: r.x + r.w - 170, y: r.y + 24, w: 150, h: 48 };
      pillButton(ctx, unseenB ? 'Watch' : 'Replay', br.x, br.y, br.w, br.h, { sel: foc, color: unseenB ? '#c2461c' : '#8a5a2a', size: 22 });
      if (unseenB) newBadge(ctx, br.x - 4, br.y - 2, t);
      S.hit('beat:' + b.id, r, () => S.playScene(b.index, false));
    }
    ry += 106;
  }
  // ---- current objective
  const oi = objectiveInfo(p), oy = Math.max(ry + 10, y + h - 230), oh = y + h - 30 - oy;
  ctx.fillStyle = 'rgba(194,70,28,0.12)'; roundRect(ctx, rx, oy, rw, oh, 16); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#c2461c'; ctx.stroke();
  text(ctx, oi.final ? 'THE END... FOR NOW' : 'CURRENT OBJECTIVE', rx + 24, oy + 30, { size: 20, font: 'body', weight: 800, color: '#a0361c', sw: 0, align: 'left' });
  text(ctx, tr(oi.goal), rx + 24, oy + 68, { size: 28, color: '#3a1a06', sw: 0, align: 'left', maxWidth: rw - 260 });
  let hint = '';
  if (oi.battle) hint = 'Send a party there: the story battle waits for you!';
  else if (oi.quest) hint = 'Open the Bonds tab to hand it over.';
  if (oi.hidden) hint = oi.via ? `Hidden in the fog: explore ${placeLabel(oi.via)} first.` : 'Hidden in the fog: keep exploring nearby.';
  if (oi.loc && oi.page > 1 && !oi.quest) hint = (hint ? hint + '  ' : '') + `(Map page ${ROMAN[oi.page]})`;
  if (hint) text(ctx, hint, rx + 24, oy + 104, { size: 19, font: 'body', weight: 700, italic: true, color: '#6a4a2a', sw: 0, align: 'left', maxWidth: rw - 260 });
  if (oi.loc || oi.quest || (oi.page && oi.page !== P.cur)) {
    const br = { x: rx + rw - 220, y: oy + oh / 2 - 30, w: 200, h: 60 };
    pillButton(ctx, oi.quest ? 'Open Bonds' : 'Show on map', br.x, br.y, br.w, br.h, { sel: S.isFocus('obj') || inR(S, br), color: '#2e9447', size: 22 });
    S.hit('obj', br, () => S.gotoObjective());
  }
  if (unseen >= 0 && !S.cut) text(ctx, 'New scenes waiting!', vx - 20, y + 56, { size: 22, color: '#c2361c', stroke: '#fff3dc', sw: 4, align: 'right' });
}
export function newBadge(ctx, x, y, t) {
  const k = 1 + Math.sin(t * 6) * 0.08, w = 54;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.fillStyle = '#c2361c'; roundRect(ctx, -w / 2, -13, w, 26, 13); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
  text(ctx, 'NEW', 0, 1, { size: 16, color: '#fff', sw: 0 });
  ctx.restore();
}

// ------------------------------------------------------------------ cutscene
const VCARD = 2.5;   // V9 volume title card (s)
/** Start state for a beat's scene. chain = keep playing the next unseen scenes afterwards. V9: a volume's first beat
 *  (Vol II-IV) opens with the volume title card (vcard), then the chapter card. */
export function makeCut(idx, chain) {
  const b = BEATS[idx];
  const first = b && BEATS.findIndex((x) => x.chapter === b.chapter) === idx;
  const V = b && VOLUMES[b.vol || 1], vfirst = !!(V && (b.vol || 1) > 1 && V.first === b.id);
  return { idx, line: 0, t: 0, lt: 0, chain: !!chain, card: first ? 2.2 : 0, vcard: vfirst ? VCARD : 0, left: null, right: null };
}
/** V8: start state for a Hero Tale step scene (title card on the tale's first step). */
export function makeArcCut(arcId, idx, chain) {
  return { arc: arcId, idx, line: 0, t: 0, lt: 0, chain: !!chain, card: idx === 0 ? 2.4 : 0, left: null, right: null };
}
/** The beat (main story) or tale step a cutscene plays. */
export function cutBeat(c) {
  if (!c) return null;
  if (c.arc) { const a = ARC_BY_ID[c.arc]; return a ? a.steps[c.idx] : null; }
  return BEATS[c.idx];
}
const lineOpts = (ln) => (ln && ln[2] && typeof ln[2] === 'object' ? ln[2] : {});
const spOf = (c, ln, p) => speakerOf(ln[0], p, { beat: c.arc ? null : c.idx, name: lineOpts(ln).name });
/** Debug / screenshots (?expscene=4:2): jump an open scene to line `li` (speakers of the earlier lines stay on stage). */
export function cutJump(S, li, p) {
  const c = S.cut, b = cutBeat(c);
  if (!b || !(li > 0)) return;
  c.card = 0; c.vcard = 0; c.line = Math.min(li, b.lines.length - 1);
  for (let i = 0; i <= c.line; i++) { const sp = spOf(c, b.lines[i], p); if (sp.kind === 'hero') c.right = sp; else if (sp.kind !== 'narrator' && sp.kind !== 'margin') c.left = sp; }
}
const CPS = 55;   // typewriter characters per second
const cpsOf = (ln) => (ln && ln[0] === 'margin' ? 40 : lineOpts(ln).fx === 'whisper' ? 28 : CPS);   // V9: notes / whispers are slower
export function cutLineDone(S) { const c = S.cut, b = cutBeat(c), ln = b && b.lines[c.line]; return !ln || c.lt * cpsOf(ln) >= storyText(ln[1], S.p).length; }

/** V9: the persistent staging state at line li of a beat: {darken, flashback, frost (0..1 coverage), bg}. */
function stageAt(b, li, lt) {
  let darken = false, fb = false, frost = 0;
  for (let i = 0; i <= li && i < b.lines.length; i++) {
    const fx = lineOpts(b.lines[i]).fx, now = i === li;
    if (fx === 'darken') darken = true;
    if (fx === 'flashback') fb = true;
    if (fx === 'flashback_end') fb = false;
    if (fx === 'frost') frost = now ? clamp(lt / 1.4, 0, 1) : 1;
    if (fx === 'thaw') frost = now ? frost * (1 - clamp(lt / 1.2, 0, 1)) : 0;
  }
  const ln = b.lines[li], bg = lineOpts(ln).bg || (b.stage && b.stage.bg) || null;
  return { darken, flashback: fb, frost, bg };
}
/** Asset id of a still: data says 'cg/v2_oath', the art is assets/img/cg/cg_v2_oath.jpg. */
function cgId(bg) {
  if (!bg) return null;
  if (assets.has(bg)) return bg;
  const alt = bg.replace(/^cg\/(?!cg_)/, 'cg/cg_');
  return assets.has(alt) ? alt : null;
}
/** Story music ids (§10) -> existing tracks. */
const MUSIC = { story_mystery: 'calm', story_triumph: 'title', story_theme: 'title', story_ending: 'calm', story_hook: 'calm', siren_song: 'calm', boss_final: 'boss' };
/** One-shot sounds of a line (once, when it starts). */
function lineSfx(S, c, b, ln) {
  const o = lineOpts(ln), sfx = (n, v) => S.sfx(n, v), fx = o.fx;
  const music = o.music || (c.line === 0 && b.stage && b.stage.music);
  if (music && S.game && S.game.audio) { S.game.audio.music(MUSIC[music] || 'calm'); c.music = true; }
  if (ln[0] === 'margin') sfx('ui_card', { vol: 0.7, pitch: 0.75 });
  if (fx === 'shake' || fx === 'stamp') sfx('hit_heavy', { vol: 0.7 });
  else if (fx === 'rip') sfx('slash', { vol: 0.8, pitch: 0.6 });
  else if (fx === 'boss' || fx === 'roar') sfx('boss_roar', { vol: 0.6 });
  else if (fx === 'ink') sfx('curse', { vol: 0.6 });
  else if (fx === 'pop') sfx('pickup', { pitch: 1.4 });
  else if (fx === 'bell') sfx('holy', { vol: 0.7 });
  else if (fx === 'frost') sfx('ice', { vol: 0.6 });
  else if (fx === 'thaw') sfx('heal', { vol: 0.6 });
  else if (fx === 'flashback') sfx('portal', { vol: 0.35 });
  if (o.flash) sfx('crit', { vol: 0.5 });
}
/** Screen shake offset of a line (shake 0.35 s, roar 0.5 s, bell / stamp small). */
function shakeOf(ln, lt) {
  const fx = lineOpts(ln).fx, d = fx === 'shake' ? 0.35 : fx === 'roar' ? 0.5 : fx === 'bell' ? 0.25 : fx === 'stamp' ? 0.2 : fx === 'boss' ? 0.3 : 0;
  if (!d || lt > d) return null;
  const a = (1 - lt / d) * (fx === 'bell' ? 6 : 14);
  return { x: Math.sin(lt * 91) * a, y: Math.cos(lt * 77) * a * 0.7 };
}
/** Full-screen still with a slow pan (Ken Burns), alpha a. */
function drawStill(ctx, id, a, t) {
  if (!id || a <= 0) return;
  const img = assets.img(id), s = 1.09, k = Math.max(W / img.width, H / img.height) * s, w = img.width * k, h = img.height * k;
  const u = 0.5 + 0.5 * Math.sin(t * 0.07), v = 0.5 + 0.5 * Math.cos(t * 0.05);
  ctx.save(); ctx.globalAlpha *= a;
  ctx.drawImage(img, -(w - W) * u, -(h - H) * v, w, h);
  ctx.restore();
}
/** A jagged white tear opening across the screen onto the still (fx 'rip'), u = 0..1. */
function drawRip(ctx, id, u, t) {
  const half = (H / 2 + 60) * easeOutCubic(u), cy = H / 2 - 40, n = 24, pts = [];
  for (let i = 0; i <= n; i++) pts.push({ x: (i / n) * W, j: ((i * 7919) % 13) / 13 - 0.5 });
  const edge = (sgn) => pts.map((q) => ({ x: q.x, y: cy + sgn * (half + q.j * 46 * (1 - u * 0.5)) }));
  const top = edge(-1), bot = edge(1);
  ctx.save(); ctx.beginPath(); ctx.moveTo(top[0].x, top[0].y);
  for (const q of top) ctx.lineTo(q.x, q.y);
  for (const q of bot.slice().reverse()) ctx.lineTo(q.x, q.y);
  ctx.closePath(); ctx.clip();
  if (id) drawStill(ctx, id, 1, t); else { ctx.fillStyle = '#fff8e8'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
  ctx.save(); ctx.lineJoin = 'round';
  for (const e of [top, bot]) {
    ctx.beginPath(); e.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(255,250,236,0.95)'; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(120,96,64,0.6)'; ctx.stroke();
  }
  ctx.restore();
}
/** Violet ink splash wipe (fx 'ink'), u = 0..1: blobs sweep left -> right, then drain away. */
function drawInk(ctx, u) {
  const k = clamp(u / 0.55, 0, 1), out = clamp((u - 0.55) / 0.45, 0, 1);
  ctx.save(); ctx.globalAlpha *= 1 - out;
  for (let i = 0; i < 26; i++) {
    const bx = ((i * 137) % 26) / 26 * W, by = ((i * 271) % 19) / 19 * H, d = bx / W;
    const r = clamp((k * 1.6 - d) * 3, 0, 1) * (90 + (i * 53) % 140);
    if (r <= 0) continue;
    ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fillStyle = i % 3 ? 'rgba(70,34,130,0.9)' : 'rgba(120,70,200,0.85)'; ctx.fill();
  }
  ctx.restore();
}
/** Frost creeping in from the edges (coverage f = 0..1). */
function drawFrost(ctx, f, t) {
  if (f <= 0.01) return;
  const d = 260 * f;
  ctx.save();
  for (const [x0, y0, x1, y1] of [[0, 0, d, 0], [W, 0, W - d, 0], [0, 0, 0, d], [0, H, 0, H - d]]) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(225,245,255,${0.85 * f})`); g.addColorStop(1, 'rgba(225,245,255,0)');
    ctx.fillStyle = g;
    if (x0 === x1) ctx.fillRect(0, Math.min(y0, y1), W, d); else ctx.fillRect(Math.min(x0, x1), 0, d, H);
  }
  ctx.fillStyle = `rgba(255,255,255,${0.7 * f})`;
  for (let i = 0; i < 40; i++) {   // frost sparkles near the edges
    const e = i % 4, s = ((i * 97) % 100) / 100, q = ((i * 31) % 100) / 100 * d * 0.8;
    const x = e === 0 ? q : e === 1 ? W - q : s * W, y = e === 2 ? q : e === 3 ? H - q : s * H;
    const r = 2 + Math.abs(Math.sin(t * 2 + i)) * 2.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
/** Flashback look: warm sepia ink wash, soft vignette, a cream page border. */
function drawFlashback(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#f2d6a2'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(120,84,40,0.22)'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
  g.addColorStop(0, 'rgba(40,24,8,0)'); g.addColorStop(1, 'rgba(40,24,8,0.6)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 22; ctx.strokeStyle = 'rgba(239,228,200,0.92)'; roundRect(ctx, 11, 11, W - 22, H - 22, 26); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(110,80,40,0.7)'; roundRect(ctx, 26, 26, W - 52, H - 52, 18); ctx.stroke();
  ctx.restore();
}
/** Boss / elite reveal (fx 'boss'): the beat objective's boss art slides in at centre-right with its name plate. */
function drawBossReveal(ctx, b, lt, t) {
  const room = b.objective && b.objective.battle && b.objective.battle.room, id = room && (room.boss || room.elite);
  const mi = id && monsterInfo(id);
  if (!mi) return;
  const k = easeOutBack(clamp(lt / 0.45, 0, 1)), x = W * 0.64 + (1 - k) * 600, y = 700, h = mi.boss ? 600 : 470;
  ctx.save();
  glow(ctx, x, y - h * 0.45, h * 0.8, '#7a6bff', 0.45 + Math.sin(t * 5) * 0.1);
  glow(ctx, x, y - h * 0.45, h * 0.5, '#ff3a5a', 0.25);
  drawSprite(ctx, mi.sprite, x, y, { h, flip: true });
  const d = ALL_ENEMIES[id], name = tr(mi.name), sub = d && d.subtitle ? tr(d.subtitle) : room.title ? tr(room.title) : '';
  const nw = Math.max(measure(ctx, name, 40, 'display'), measure(ctx, sub, 22, 'body', 700, true)) + 70, ny = 136;
  ctx.globalAlpha *= clamp((lt - 0.25) / 0.3, 0, 1);
  ctx.fillStyle = 'rgba(30,8,30,0.88)'; roundRect(ctx, x - nw / 2, ny - 46, nw, 102, 18); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#b06bff'; ctx.stroke();
  text(ctx, mi.boss ? 'BOSS' : 'ELITE', x, ny - 58, { size: 22, color: '#ffd0f0', stroke: '#2a0620', sw: 5 });
  chunky(ctx, name, x, ny - 8, 40, { gradient: ['#ffe8ff', '#c08aff'], maxWidth: nw - 30 });
  if (sub) text(ctx, sub, x, ny + 34, { size: 22, font: 'body', weight: 700, italic: true, color: '#e8d0ff', sw: 0, maxWidth: nw - 30 });
  ctx.restore();
}
/** A big ink stamp thump (fx 'stamp'): "BOUND" in a ring, landing in 0.25 s. */
function drawStamp(ctx, lt) {
  const k = clamp(lt / 0.25, 0, 1), s = 2.2 - 1.2 * easeOutCubic(k), x = W * 0.66, y = 330;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.12); ctx.scale(s, s); ctx.globalAlpha *= 0.25 + 0.75 * k;
  if (k >= 1) { ctx.beginPath(); ctx.arc(0, 0, 150 + Math.min(1, (lt - 0.25) * 4) * 40, 0, TAU); ctx.lineWidth = 6; ctx.strokeStyle = `rgba(150,30,60,${0.4 * (1 - Math.min(1, (lt - 0.25) * 2))})`; ctx.stroke(); }
  ctx.lineWidth = 10; ctx.strokeStyle = '#a8183c'; roundRect(ctx, -170, -62, 340, 124, 22); ctx.stroke();
  ctx.lineWidth = 3; roundRect(ctx, -154, -48, 308, 96, 14); ctx.stroke();
  text(ctx, 'BOUND', 0, 4, { size: 80, color: '#a8183c', sw: 0 });
  ctx.restore();
}
/** V9 volume title card: a cream page turns in, "VOLUME II", the title, the realm and the page's map small and tilted. */
function drawVolumeCard(ctx, c, b, t) {
  const v = b.vol || 1, V = VOLUMES[v], M = MAPS[v] || MAPS[1];
  const e = VCARD - c.vcard, k = easeOutCubic(clamp(e / 0.55, 0, 1)), out = clamp(c.vcard / 0.35, 0, 1);
  ctx.save(); ctx.globalAlpha *= out;
  ctx.fillStyle = 'rgba(6,4,10,0.85)'; ctx.fillRect(0, 0, W, H);
  // the page turning in from the right (its fold edge sweeps right -> left)
  const px = 70, pw = W - 140, fold = px + pw * (1 - k);
  ctx.save(); ctx.beginPath(); ctx.rect(fold, 0, W, H); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, px + 10, 54, pw, H - 96, 18); ctx.fill();
  ctx.fillStyle = '#efe4c8'; roundRect(ctx, px, 44, pw, H - 96, 18); ctx.fill();
  ctx.fillStyle = 'rgba(120,96,64,0.14)'; for (let yy = 150; yy < H - 80; yy += 44) ctx.fillRect(px + 40, yy, pw - 80, 1.5);
  ctx.lineWidth = 3; ctx.strokeStyle = rgba(M.ribbon, 0.75); roundRect(ctx, px + 24, 68, pw - 48, H - 144, 12); ctx.stroke();
  drawRibbon(ctx, v, px + 120, 150, { t, cur: true });
  text(ctx, `VOLUME ${ROMAN[v]}`, W / 2, 190, { size: 46, font: 'body', weight: 800, color: '#8a4a1a', sw: 0 });
  chunky(ctx, tr(V.title), W / 2, 280, 88, { maxWidth: pw - 200 });
  text(ctx, tr(V.realm), W / 2, 360, { size: 32, font: 'body', weight: 700, italic: true, color: '#5a3a1c', sw: 0 });
  // the page's map, small and tilted like a pasted-in picture
  const art = mapArt(v), mw = 660, mh = 440;
  ctx.save(); ctx.translate(W / 2, 700); ctx.rotate(-0.045);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-mw / 2 + 12, -mh / 2 + 14, mw, mh);
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(-mw / 2 - 14, -mh / 2 - 14, mw + 28, mh + 28);
  if (assets.has(art)) ctx.drawImage(assets.img(art), -mw / 2, -mh / 2, mw, mh); else { ctx.fillStyle = M.ribbon; ctx.fillRect(-mw / 2, -mh / 2, mw, mh); }
  ctx.fillStyle = 'rgba(255,240,200,0.55)'; ctx.fillRect(-mw / 2 - 30, -mh / 2 - 22, 90, 30); ctx.fillRect(mw / 2 - 60, mh / 2 - 8, 90, 30);   // tape
  ctx.restore();
  text(ctx, `${tr(M.book)}  ·  ${tr(M.title)}`, W / 2, 970, { size: 26, font: 'body', weight: 800, color: '#7a5a3a', sw: 0 });
  ctx.restore();
  // the fold shadow
  if (k < 1) { const g = ctx.createLinearGradient(fold, 0, fold + 40, 0); g.addColorStop(0, 'rgba(30,16,4,0.5)'); g.addColorStop(1, 'rgba(30,16,4,0)'); ctx.fillStyle = g; ctx.fillRect(fold, 0, 40, H); }
  ctx.restore();
}
/** A margin note: a cream card slides into the top-right corner with handwriting-style ink (typewriter). */
function drawMarginNote(ctx, full, shown, done, lt, t) {
  const k = easeOutBack(clamp(lt / 0.4, 0, 1)), w = 700, x = W - w - 56 + (1 - k) * 760, y = 34;
  ctx.save(); ctx.translate(x + w / 2, y + 120); ctx.rotate(-0.03); ctx.translate(-w / 2, -120);
  const lines = wrapText(ctx, full || ' ', 60, 92, w - 120, 42, { size: 31, font: 'body', weight: 700, italic: true, measureOnly: true });
  const h = Math.max(190, lines + 100);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, 10, 14, w, h, 10); ctx.fill();
  ctx.fillStyle = '#f6edd4'; roundRect(ctx, 0, 0, w, h, 10); ctx.fill();
  ctx.fillStyle = 'rgba(80,110,170,0.22)'; for (let yy = 70; yy < h - 20; yy += 42) ctx.fillRect(24, yy + 20, w - 48, 1.5);
  ctx.fillStyle = 'rgba(200,80,80,0.35)'; ctx.fillRect(44, 10, 2, h - 20);
  ctx.fillStyle = '#e2d4ae'; ctx.beginPath(); ctx.moveTo(w - 44, 0); ctx.lineTo(w, 44); ctx.lineTo(w - 44, 44); ctx.closePath(); ctx.fill();   // folded corner
  text(ctx, 'A NOTE IN THE MARGIN', 60, 40, { size: 18, font: 'body', weight: 800, color: '#8a6a3a', sw: 0, align: 'left' });
  wrapText(ctx, shown, 60, 92, w - 120, 42, { size: 31, font: 'body', weight: 700, italic: true, color: '#22285a' });
  if (done) { const yy = h - 26 + Math.sin(t * 6) * 4; tri(ctx, w - 50, yy, 12, 'down', '#22285a', '#f6edd4', 2); }
  ctx.restore();
}

export function drawCutscene(ctx, S, t) {
  const c = S.cut, b = cutBeat(c);
  if (!b) return;
  const p = S.p, ln = b.lines[Math.min(c.line, b.lines.length - 1)];
  ctx.fillStyle = 'rgba(6,4,10,0.72)'; ctx.fillRect(0, 0, W, H);
  if (c.card > 0 && c.arc) {   // V8: Hero Tale title card (hero portrait + tale title + blurb)
    const a = ARC_BY_ID[c.arc], k = clamp(c.t / 0.4, 0, 1) * clamp(c.card / 0.4, 0, 1);
    ctx.save(); ctx.globalAlpha = k;
    glow(ctx, W / 2, H / 2 - 60, 560, '#ff9ac0', 0.22);
    npcPortrait(ctx, a.npc, W / 2, H / 2 - 240, 90, { ring: '#ffe08a' });
    text(ctx, 'HERO TALE', W / 2, H / 2 - 104, { size: 40, font: 'body', weight: 800, color: '#ffd0e8', stroke: '#1a0d06', sw: 6 });
    chunky(ctx, a.title, W / 2, H / 2 - 30, 80, { maxWidth: 1500 });
    text(ctx, tr(a.blurb), W / 2, H / 2 + 44, { size: 26, font: 'body', weight: 700, italic: true, color: '#f6ead0', stroke: '#1a0d06', sw: 4, maxWidth: 1400 });
    ctx.restore();
    return;
  }
  if (c.vcard > 0 && !c.arc) { drawVolumeCard(ctx, c, b, t); return; }   // V9
  // chapter title card
  if (c.card > 0) {
    const ci = chapterIndex(b), ch = CHAPTERS[ci], v = volOfCh(ch), k = clamp((c.arc ? c.t : 2.2 - c.card) / 0.4, 0, 1) * clamp(c.card / 0.4, 0, 1);
    ctx.save(); ctx.globalAlpha = k;
    glow(ctx, W / 2, H / 2 - 40, 520, v > 1 && MAPS[v] ? MAPS[v].ribbon : '#ffd23f', 0.25);
    text(ctx, v > 1 ? `VOLUME ${ROMAN[v]}  ·  CHAPTER ${chNum(ch)}` : `CHAPTER ${ci + 1}`, W / 2, H / 2 - 90, { size: 40, font: 'body', weight: 800, color: '#ffe08a', stroke: '#1a0d06', sw: 6 });
    chunky(ctx, tr(ch.title), W / 2, H / 2 - 20, 84, { maxWidth: 1700 });
    text(ctx, tr(ch.blurb), W / 2, H / 2 + 50, { size: 26, font: 'body', weight: 700, italic: true, color: '#f6ead0', stroke: '#1a0d06', sw: 4, maxWidth: 1300 });
    ctx.restore();
    return;
  }
  const o = lineOpts(ln), sp = spOf(c, ln, p), lt = c.lt;
  if (c.fxLine !== c.line) { c.fxLine = c.line; lineSfx(S, c, b, ln); }
  if (sp.kind !== 'narrator' && sp.kind !== 'margin') { if (sp.kind === 'hero') c.right = sp; else c.left = sp; }
  const st = c.arc ? { darken: false, flashback: false, frost: 0, bg: lineOpts(ln).bg || null } : stageAt(b, c.line, lt);
  const sh = shakeOf(ln, lt);
  ctx.save();
  if (sh) ctx.translate(sh.x, sh.y);
  // ---- backdrop: the still (crossfade, slow pan) or the dimmed page
  const id = cgId(st.bg);
  if (c.bgCur !== id) { c.bgPrev = c.bgCur || null; c.bgCur = id; c.bgAt = c.t; }
  const bk = clamp((c.t - (c.bgAt || 0)) / 0.4, 0, 1);
  if (o.fx === 'rip' && lt < 1.1) drawRip(ctx, id, clamp(lt / 0.9, 0, 1), c.t);
  else {
    if (c.bgPrev && bk < 1) drawStill(ctx, c.bgPrev, 1 - bk, c.t);
    if (id) drawStill(ctx, id, bk, c.t);
  }
  if (id) { const g = ctx.createLinearGradient(0, H * 0.55, 0, H); g.addColorStop(0, 'rgba(6,4,10,0)'); g.addColorStop(1, 'rgba(6,4,10,0.65)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (st.darken) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H); }
  // ---- standing art (current speaker bright, the other dim; whisper lines: no speaker art)
  const k = easeOutCubic(clamp(lt / 0.3, 0, 1)), typing = !cutLineDone(S), whisper = o.fx === 'whisper';
  const frameOf = (s2, isSp) => {
    const art = s2.kind === 'npc' ? npcArt(s2.id) : null, four = !!(art && art.frames >= 4);
    if ((isSp && o.special) || (!isSp && sp.kind === 'narrator' && o.special && s2 === c.left)) return 3;   // V9 special pose
    if (!isSp) return 0;
    if (four) return typing && b.lines.findIndex((l) => l[0] === ln[0]) === c.line ? 2 : 0;   // 4-pose sheets: wave on entry
    return typing ? 1 : 0;
  };
  // over a still only the line's own speaker stands in front of it (the picture tells the rest); boss reveals keep the
  // right side free
  const solo = !!id, showL = c.left && (!solo || c.left === sp), showR = c.right && (!solo || c.right === sp) && o.fx !== 'boss';
  if (!whisper) {
    if (showL) drawSpeaker(ctx, c.left, 360 - (c.left === sp ? (1 - k) * 60 : 0), 760, 430, { t, dim: c.left === sp ? 0 : 0.6, glow: c.left === sp, frame: frameOf(c.left, c.left === sp) });
    if (showR) drawSpeaker(ctx, c.right, W - 380 + (c.right === sp ? (1 - k) * 60 : 0), 760, 430, { t, dim: c.right === sp ? 0 : 0.6, flip: true, glow: c.right === sp, frame: frameOf(c.right, c.right === sp) });
  }
  if (o.fx === 'boss') drawBossReveal(ctx, b, lt, t);
  if (o.fx === 'stamp' && lt < 2.4) drawStamp(ctx, lt);
  if (st.flashback) drawFlashback(ctx);
  drawFrost(ctx, st.frost, t);
  const full = storyText(ln[1], p), shown = full.slice(0, Math.floor(lt * cpsOf(ln)));
  // ---- dialogue box (margin notes: a note card instead)
  const bx = 130, by = 740, bw = W - 260, bh = 290;
  if (sp.kind === 'margin') drawMarginNote(ctx, full, shown, !typing, lt, t);
  else {
    panel(ctx, bx, by, bw, bh, 'dark', { seed: 151 });
    ctx.lineWidth = 3; ctx.strokeStyle = sp.kind === 'narrator' ? '#a08860' : sp.color; roundRect(ctx, bx + 8, by + 8, bw - 16, bh - 16, 16); ctx.stroke();
    if (sp.kind === 'narrator') {
      if (whisper) wrapText(ctx, shown, bx + 90, by + 76, bw - 180, 40, { size: 28, font: 'body', weight: 600, italic: true, color: '#c8b8e8' });
      else wrapText(ctx, shown, bx + 70, by + 70, bw - 140, 46, { size: 34, font: 'body', weight: 700, italic: true, color: '#e6d4ab' });
    } else {
      const nm = sp.name, nw = measure(ctx, nm, 30, 'display') + 44;
      const px = sp.kind === 'hero' ? bx + bw - 60 - nw : bx + 60;
      ctx.fillStyle = sp.color; roundRect(ctx, px, by - 26, nw, 52, 26); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
      text(ctx, nm, px + nw / 2, by + 1, { size: 30, color: '#1a0d06', sw: 0 });
      if (sp.alias || (sp.kind === 'mon' && sp.sub && !o.name)) {   // V9: "???" — The Pale Stranger / a monster's title
        const sub = sp.alias || sp.sub, sw2 = measure(ctx, sub, 18, 'body', 800, true) + 26, sx = sp.kind === 'hero' ? px - sw2 - 8 : px + nw + 8;
        ctx.fillStyle = 'rgba(20,10,24,0.9)'; roundRect(ctx, sx, by - 16, sw2, 32, 16); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = sp.color; ctx.stroke();
        text(ctx, sub, sx + sw2 / 2, by + 1, { size: 18, font: 'body', weight: 800, italic: true, color: '#e8dcff', sw: 0 });
      }
      wrapText(ctx, shown, bx + 70, by + 70, bw - 140, 48, { size: 36, font: 'body', weight: 700, color: whisper ? '#c8b8e8' : CREAM, italic: whisper });
    }
  }
  if (o.fx === 'ink' && lt < 1.2) drawInk(ctx, lt / 1.2);
  ctx.restore();
  const fl = o.flash || (o.fx === 'boss' ? '#7a3aff' : null);
  if (fl && lt < 0.3) { ctx.save(); ctx.globalAlpha = 0.7 * (1 - lt / 0.3); ctx.fillStyle = fl; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  // footer: progress + next
  const fy = sp.kind === 'margin' ? H - 40 : by + bh - 34;
  if (sp.kind === 'margin') { ctx.fillStyle = 'rgba(8,4,10,0.7)'; roundRect(ctx, bx, fy - 26, bw, 52, 26); ctx.fill(); }
  text(ctx, `${c.arc ? ARC_BY_ID[c.arc].title + '  ·  ' : ''}${c.arc ? b.title : tr(b.title)}  ·  ${c.line + 1} / ${b.lines.length}`, bx + 40, fy, { size: 20, font: 'body', weight: 800, color: '#a08860', sw: 0, align: 'left' });
  if (sp.kind !== 'margin' && cutLineDone(S)) { const yy = by + bh - 36 + Math.sin(t * 6) * 4; tri(ctx, bx + bw - 60, yy, 14, 'down', '#ffd23f', '#1a0d06', 3); }
  drawKeys(ctx, ['Esc'], bx + bw - 250, fy, 18);
  text(ctx, 'skip', bx + bw - 190, fy + 1, { size: 19, font: 'body', weight: 800, color: '#a08860', sw: 0, align: 'left' });
}
export { easeOutBack };
