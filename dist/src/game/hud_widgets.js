// HUD corner widgets (HUD agent): top-left sun/moon dial (V2, drawn by hud_daynight.js) + journal/blessing/curse
// column, bottom-left "time until next phase" bar + room depth, bottom-right feathers, top-right quest tracker
// (V2 flag wording + flag counter icon). All gradients are cached canvases.
import { tr } from '../core/i18n.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, glow, diamond, keyPrompt, roundRect, measure, checkMark, rgba } from '../core/render.js';
import { easeOutCubic } from '../core/math.js';
import { clamp01, drawIcon, bandCanvas } from './hud_util.js';
import { FEATHER_HUD } from './pickups.js';
import { drawDial, drawPhaseBar, drawPhasePill } from './hud_daynight.js';
import { HUD_SHOW_DIAL, HUD_SHOW_PHASEBAR, HUD_SHOW_RUNCOUNTS } from '../data/config.js';
import { stackBottom } from './hud_panels.js';
import { BIOMES } from '../data/biomes.js';
import { minimapRect } from './hud_minimap.js';

const OUT = '#120a12';

export function mainAltar(world) {
  const al = world.altars || [];
  for (const a of al) if (a && a.main) return a;
  return al[0] || null;
}
/** Main altar Light as 0..1 (1 when the room has no altar). */
export function lightFrac(world) {
  const a = mainAltar(world);
  if (!a) return 1;
  return clamp01((a.light != null ? a.light : a.lit ? 100 : 0) / 100);
}

// ------------------------------------------------------------------ emblem (V2: sun/moon dial, see hud_daynight.js)
// V4.2: hidden by default (HUD_SHOW_DIAL) - the day/night logic keeps running; the phase pill moved bottom-right.
export function drawEmblem(ctx, world, st, T) { if (HUD_SHOW_DIAL) drawDial(ctx, world, st, T); }
/** V4.2 phase pill (DAY/NIGHT + countdown) with flag pips / EXP tag stacked upward, right above the feathers box. */
export const PILL = { cx: W - 128, y: 914 };   // V5.2: 26 px higher (the TAB journal icon sits under the Silver Tokens)
export function drawPhaseCorner(ctx, world, st, T) {
  if (HUD_SHOW_DIAL) return;
  st.pillTop = drawPhasePill(ctx, world, st, T, PILL.cx, PILL.y, -1);
}

// ------------------------------------------------------------------ left column
function backing(ctx, y, h) {
  ctx.fillStyle = 'rgba(10,6,14,0.55)';
  roundRect(ctx, -8, y, 92, h, 8); ctx.fill();
}
export function drawLeftColumn(ctx, world, st, T) {
  // V4.2: the journal / blessing / curse column sits under the top-left hero stack (was y 452-654 under the dial)
  const dy = Math.max(0, stackBottom(world) + 26 - 452);
  ctx.save(); ctx.translate(0, dy);
  drawLeftColumnAt(ctx, world, st, T);
  ctx.restore();
}
function drawLeftColumnAt(ctx, world, st, T) {
  const run = world.run;
  let nb = 0, nc = 0;
  if (run) {
    for (const k in run.blessings || {}) nb += run.blessings[k] || 0;
    for (const k in run.curses || {}) nc += run.curses[k] || 0;
  }
  st.count('bless', nb); st.count('curse', nc);
  // V5.2: the TAB journal icon moved to the bottom-right corner, under the Silver Token counter (drawJournalButton)
  if (!HUD_SHOW_RUNCOUNTS) { st.leftColBottom = 0; return; }
  st.leftColBottom = 654;   // V5.1: the blessing (diamond) / curse (square) counters are hidden (TAB journal lists them)
  backing(ctx, 524, 62);
  const pb = 1 + 0.35 * st.pop('bless');
  ctx.save(); ctx.translate(38, 555); ctx.scale(pb, pb);
  diamond(ctx, 0, 0, 25, OUT);
  diamond(ctx, 0, 0, 21, '#2c2534', '#e8dcc0', 3);
  diamond(ctx, 0, 0, 14, null, 'rgba(232,220,192,0.35)', 1.5);
  text(ctx, String(nb), 0, 1, { size: 26, color: '#ffffff', sw: 5 });
  ctx.restore();
  backing(ctx, 592, 62);
  const pc = 1 + 0.35 * st.pop('curse');
  ctx.save(); ctx.translate(38, 622); ctx.scale(pc, pc);
  roundRect(ctx, -23, -23, 46, 46, 5); ctx.fillStyle = OUT; ctx.fill();
  roundRect(ctx, -20, -20, 40, 40, 4); ctx.fillStyle = '#4a1a20'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#d9c7a0'; ctx.stroke();
  drawIcon(ctx, 'skull', 0, 0, 30, 0.22);
  text(ctx, String(nc), 0, 1, { size: 26, color: nc ? '#ffd0c8' : '#ffffff', sw: 5 });
  ctx.restore();
}

// ------------------------------------------------------------------ left bar (V2: time until the next phase)
export function drawLightBar(ctx, world, st, T) { if (HUD_SHOW_PHASEBAR) drawPhaseBar(ctx, world, st, T); }

export function drawDepth(ctx, world) {
  if (!HUD_SHOW_PHASEBAR) return;
  const run = world.run;
  const d = run ? (run.depth || 0) + 1 : 1;
  text(ctx, String(d), 12, 1031, { size: 34, color: '#ffffff', sw: 6, align: 'left' });
}

// ------------------------------------------------------------------ feathers (Silver Tokens)
// V5.2: the counter sits ~20 px higher (centre FEATHER_HUD.y) so the small TAB journal icon fits under it.
export function drawFeathers(ctx, world, st, T) {
  const cy = FEATHER_HUD.y;
  const band = bandCanvas('feather', 240, 70, [[0, 'rgba(10,6,14,0)'], [0.35, 'rgba(10,6,14,0.7)'], [1, 'rgba(10,6,14,0.82)']]);
  if (band) ctx.drawImage(band, W - 240, cy - 34);
  const n = Math.round(st.feathersShown);
  const s = 1 + st.pop('feather') * 0.3;
  ctx.save(); ctx.translate(1848, cy + 2); ctx.scale(s, s);
  text(ctx, String(n), 0, 0, { size: 36, color: '#ffffff', sw: 6, align: 'right' });
  ctx.restore();
  drawIcon(ctx, 'feather', 1876, cy, 50);
}

// ------------------------------------------------------------------ V5.2 TAB journal icon (under the Silver Tokens)
/** Clickable rect of the small journal icon (screen px). Click = open the scoreboard / journal (scenes/room.js). */
export const JOURNAL_BTN = { x: W - 94, y: H - 44, w: 80, h: 34 };
export function journalHover() {
  const m = input.mouse, b = JOURNAL_BTN;
  return !!m && m.inside !== false && m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
}
export function drawJournalButton(ctx, world, st, T) {
  const b = JOURNAL_BTN, hov = journalHover();
  ctx.save();
  if (hov) glow(ctx, b.x + b.w / 2, b.y + b.h / 2, 60, '#ffd86a', 0.35);
  roundRect(ctx, b.x, b.y, b.w, b.h, 10); ctx.fillStyle = hov ? 'rgba(40,26,14,0.9)' : 'rgba(10,6,14,0.62)'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = hov ? '#ffd86a' : 'rgba(232,220,192,0.35)'; ctx.stroke();
  drawIcon(ctx, 'journal', b.x + 20, b.y + b.h / 2, hov ? 32 : 30, hov ? 1 : 0.92);
  keyPrompt(ctx, 'Tab', b.x + 56, b.y + b.h / 2 + 1, { size: 15, color: hov ? '#fff4c8' : undefined });
  ctx.restore();
}

// ------------------------------------------------------------------ quest tracker
const QT = { x: 1538 };
const COUNTER = /\s*\[(\d+)\s*\/\s*(\d+)\]\s*$/;
/** V2 wording: altars are flags now ("Light the altars [1/3]" -> "Capture the flags [1/3]"). */
export function flagWords(str) {
  return String(str == null ? '' : str)
    .replace(/LIGHT THE ALTARS/g, 'CAPTURE THE FLAGS').replace(/light the altars/gi, 'Capture the flags')
    .replace(/Altar Capture/g, 'Flag Capture').replace(/\bPray\b/g, 'Capture')
    .replace(/\bALTARS\b/g, 'FLAGS').replace(/\bALTAR\b/g, 'FLAG')
    .replace(/\bAltars\b/g, 'Flags').replace(/\baltars\b/g, 'flags').replace(/\bAltar\b/g, 'Flag').replace(/\baltar\b/g, 'flag');
}
function isFlagQuest(o) { return !!o && (o.type === 'altar' || o.type === 'flag' || o.type === 'flags'); }
export function drawQuestTracker(ctx, world, st, T) {
  const o = world.objective;
  // V10: the arena minimap owns the top-right corner; the whole tracker (title band + objective box) sits below it
  const mm = minimapRect(world);
  const dy = mm ? Math.max(0, mm.y + mm.h + 10 - 50) : 0;
  st.questBottom = 112 + dy;   // title band only (overridden below when the objective box is drawn)
  const title = flagWords((o && o.title) || (world.node && world.node.title) || '');
  if (!title && !o) return;
  const qt = st.questT;
  // title band
  const slide1 = (1 - easeOutCubic(qt / 0.45)) * 440;
  ctx.save(); ctx.translate(slide1, 0);
  const band = bandCanvas('qtitle', 420, 62, [[0, 'rgba(6,4,10,0)'], [0.09, 'rgba(6,4,10,0.84)'], [1, 'rgba(6,4,10,0.9)']]);
  if (band) ctx.drawImage(band, W - 420, 50 + dy);
  text(ctx, title, QT.x, 82 + dy, { size: 24, font: 'body', weight: 800, color: '#f6f0e4', sw: 0, align: 'left', maxWidth: 360 });
  // V2 Wild Rift room: a swirling violet tag naming the biome the rift tore open (stays at the very top, above the minimap)
  const wild = world.node && world.node.wild;
  if (wild) {
    const B = BIOMES[wild], label = `WILD RIFT  ·  ${(B && B.name) || wild}`;
    const tw = measure(ctx, label, 19, 'body', 800) + 44, x = W - tw - 14, y = 14, pulse = 0.5 + 0.5 * Math.sin(T * 3);
    glow(ctx, x + tw / 2, y + 16, 150, '#b07aff', 0.18 + 0.12 * pulse);
    ctx.fillStyle = 'rgba(40,16,70,0.92)'; roundRect(ctx, x, y, tw, 32, 16); ctx.fill();
    ctx.strokeStyle = '#c9a0ff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.translate(x + 18, y + 16); ctx.rotate(T * 2.4);
    ctx.strokeStyle = '#e6d2ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 7, 0.3, Math.PI * 1.5); ctx.stroke();
    ctx.restore();
    text(ctx, label, x + 32, y + 17, { size: 19, font: 'body', weight: 800, color: '#f1e4ff', sw: 0, align: 'left' });
  }
  ctx.restore();
  if (!o) return;
  let lines = [];
  try { lines = (o.lines && o.lines()) || []; } catch (e) { lines = []; }
  const heading = tr(flagWords(o.heading || ''));
  const flagQuest = isFlagQuest(o);
  if (!heading && !lines.length) return;
  const slide2 = (1 - easeOutCubic((qt - 0.35) / 0.5)) * 480;
  const h = 62 + lines.length * 40;
  st.questBottom = 128 + h + dy;   // V5.1: the ally (summon) panels stay below this (V5.2: set before the slide-in too)
  if (slide2 >= 479) return;
  ctx.save(); ctx.translate(slide2, dy);
  const done = !!o.complete;
  const nb = bandCanvas('qobj' + (done ? 'd' : ''), 470, 64, done
    ? [[0, 'rgba(18,40,20,0)'], [0.1, 'rgba(18,44,24,0.86)'], [1, 'rgba(14,36,20,0.92)']]
    : [[0, 'rgba(12,18,44,0)'], [0.1, 'rgba(16,24,56,0.86)'], [1, 'rgba(10,16,42,0.92)']]);
  if (nb) ctx.drawImage(nb, W - 470, 128, 470, h);
  if (st.questDone > 0) glow(ctx, 1700, 128 + h / 2, 260, '#ffd86a', st.questDone * 0.5);
  drawIcon(ctx, 'quest_shield', 1497, 164, 50);
  text(ctx, heading, QT.x, 166, { size: 26, font: 'body', weight: 800, color: '#f4c24e', stroke: '#2a1806', sw: 3, align: 'left', maxWidth: 360 });
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i] || {};
    const ly = 212 + i * 40;
    let str = flagWords(l.text || '');
    let ctr = null;
    const m = str.match(COUNTER);
    if (m) { ctr = `[${m[1]}/${m[2]}]`; str = str.slice(0, m.index); }
    str = tr(str.trim());
    if (l.done) {
      diamond(ctx, 1550, ly, 12, '#f4c24e', OUT, 3);
      checkMark(ctx, 1551, ly, 7, '#ffffff');
    } else {
      diamond(ctx, 1550, ly, 11, 'rgba(0,0,0,0.25)', '#f2ece0', 2.5);
    }
    const tc = l.done ? '#a8f09a' : '#f2ece0';
    const tw = measure(ctx, str, 19, 'body', 700);
    const cw = ctr ? 26 + measure(ctx, ctr, 19, 'body', 700) : 0;
    const k = Math.min(1, (W - 22 - 1578) / Math.max(1, tw + cw));
    ctx.save(); ctx.translate(1578, ly + 1); ctx.scale(k, k);
    text(ctx, str, 0, 0, { size: 19, font: 'body', weight: 700, color: tc, sw: 0, align: 'left' });
    if (ctr) {
      if (flagQuest || /flag/i.test(str)) drawIcon(ctx, 'node_flag', tw + 13, -1, 22);
      else drawIcon(ctx, 'skull', tw + 13, 0, 18, 0.9);
      text(ctx, ctr, tw + 26, 0, { size: 19, font: 'body', weight: 700, color: tc, sw: 0, align: 'left' });
    }
    ctx.restore();
  }
  ctx.restore();
}

