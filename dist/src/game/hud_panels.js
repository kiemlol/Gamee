// V4.2: panels are a vertical stack in the TOP-LEFT (panelSlot: H1 = the player 1.35x, H2-H4 below), HP bars have no
// segment ticks. Gold spirit / teal summon panels stay bottom-right, stacked above the phase pill.
// V4.3: parties of up to MAX_PARTY (config.js): H1-H4 (HUD_STACK_N) stay in the top-left stack, H5-H8 go in a row
// along the BOTTOM of the screen (the pre-V4.2 bottom layout, normal size, centred, clear of the bottom-right pill).
// V5.2: the bottom row is gone - H1..Hn are ONE left stack (H1 big; H2..Hn share a scale that shrinks only when the
// party would not fit above the bottom edge, ~0.78 for 8 heroes). Summons / spirits stay on the right. HP bars have
// 5 selectable looks (hud_hpbar.js: Classic / Glow / Glass / Gem / Crystal), used by hero and ally bars alike.
// Player panels (HUD agent): round skill icon in the player-color ring with a cooldown
// sweep, slanted HP bar with arrow tip + damage ghost, thin Courage bar (player.sanity; V2: dimmed by day, bright with
// a moon icon at night), 3 cyan ult gems, dash dot + arc, downed / revive state. Works for any hero id.
// V5.1: no head portrait above the panel and no white wing (ult-ready) at the HP bar tip (the ult gems glow instead).
// V4: panels follow world.run.players (stable slots) - a hero who is OUT (two-strike rule) keeps a greyed panel with
// a skull; 2 life pips per hero (icons/life_heart / life_skull or drawn), "LAST LIFE!" / "OUT!" panel stickers on a
// fall; summon panels get small life pips too; kb1 Skill prompt 'RMB' is drawn as a mouse glyph.
import { tr } from '../core/i18n.js';
import { text, glow, keyPrompt, roundRect, rgba } from '../core/render.js';
import { partyColor, playerTag } from '../core/ui.js';
import { W, H } from '../core/engine.js';
import { HUD_STACK_N } from '../data/config.js';
import { input } from '../core/input.js';
import { clamp, easeOutBack } from '../core/math.js';
import { TAU, clamp01, cached, mix, tone, drawIcon, heroSprite, skillDisc, PAD_COLORS, mouseShape } from './hud_util.js';
import { HEROES } from '../data/heroes.js';
import { RUN_LIVES, livesLeft } from './player.js';
import { hpStyle, drawStyledBar, unitBarState } from './hud_hpbar.js';

const OUT = '#120a12';
export const PANEL_SPACING = 333;
const ICON_R = 38;
const BAR = { x: 40, y: -15, w: 186, h: 25 };

/** x of the skill-icon center of panel i (of n) in the old bottom row (kept for callers; V4.2 uses panelSlot). */
export function panelX(i, n) {
  return 960 - 120 - ((n - 1) * PANEL_SPACING) / 2 + i * PANEL_SPACING;
}
/** V4.2 top-left stack: H1 (the player) 1.35x at the top, H2-H4 normal size below. Panel extents around the skill
 *  icon centre at scale 1: x -46..262, y -88..58. -> {x, y, s} */
export const STACK = { x1: 72, y1: 128, s1: 1.35, x: 56, gap: 10, top: 88, bottom: 58 };
/** V5.2 one left stack: H1 (the player, 1.35x) on top, then H2..Hn below it at ONE shared scale (1 when they fit,
 *  smaller only when needed) so the whole party fits between H1 and the bottom edge (pad px). */
export const LEFT_STACK = { pad: 12, minS: 0.45 };
function stackScale(n) {
  const m = Math.max(0, n - 1);
  if (m <= 0) return 1;
  const b1 = STACK.y1 + STACK.bottom * STACK.s1;
  const room = H - LEFT_STACK.pad - (b1 + STACK.gap);
  const unit = STACK.top + STACK.bottom + STACK.gap;   // gap scales with the cards
  return Math.max(LEFT_STACK.minS, Math.min(1, (room + STACK.gap) / (unit * m)));
}
/** Panel slot i of n: {x, y, s, row: 'stack'} (skill-icon centre + scale). */
export function panelSlot(i, n = i + 1) {
  if (i === 0) return { x: STACK.x1, y: STACK.y1, s: STACK.s1, row: 'stack' };
  const s = stackScale(n), b1 = STACK.y1 + STACK.bottom * STACK.s1;
  return { x: 10 + 46 * s, y: b1 + STACK.gap + STACK.top * s + (i - 1) * (STACK.top + STACK.bottom + STACK.gap) * s, s, row: 'stack' };
}
/** Screen rect {x0, x1, top, bottom} of the whole left hero stack (off-screen arrows keep clear of it). */
export function stackRect(world) {
  const n = Math.max(1, panelEntries(world).length), a = panelSlot(0, n), b = panelSlot(n - 1, n);
  return { x0: 0, x1: Math.max(a.x + 300 * a.s, b.x + 270 * b.s), top: 0, bottom: b.y + STACK.bottom * b.s };
}
/** Every hero panel's screen rect {x, y, w, h, i} (layout tests). */
export function panelRects(world, st) {
  const n = panelEntries(world).length, out = [];
  for (let i = 0; i < n; i++) {
    const sl = panelSlot(i, n);
    out.push({ i, x: sl.x - 46 * sl.s, y: sl.y - STACK.top * sl.s, w: 308 * sl.s, h: (STACK.top + STACK.bottom) * sl.s });
  }
  return out;
}
/** Lowest y of the hero stack (the left blessing / curse column starts below it). */
export function stackBottom(world) {
  const n = Math.max(1, panelEntries(world).length);
  const sl = panelSlot(n - 1, n);
  return sl.y + STACK.bottom * sl.s;
}

/** V2.1 spirit allies (yellow flag): slim gold panels above the player panels, right side. V3 summons use the same
 *  panel in teal ("SUMMON", hero level) and stack first (lowest), spirits above them.
 *  V5.1 (any number of summons): up to ALLY_HUD.fullMax allies get the 60 px panel; more switch to compact 32 px rows;
 *  rows that do not fit between the quest tracker (st.questBottom) and the phase pill (st.pillTop) collapse into one
 *  "+N" row (mini HP bars of the hidden summons). Identity = the hero's skill disc (no head portraits on the HUD). */
export const ALLY_HUD = { x: 1556, full: 70, compact: 36, fullMax: 4, gap: 14 };
const ALLY_STYLE = {
  spirit: { col: '#ffc93a', ring: '#ffd75a', bg: 'rgba(30,18,4,0.78)', disc: '#3a2808', name: '#fff3c4', tagStroke: '#2a1a00', back: '#3a2a0a', ghost: '#fff4d8', low: '#fff0b0', num: '#2a1a00', tag: 'SPIRIT' },
  companion: { col: '#9ad07a', ring: '#c8f0a0', bg: 'rgba(14,26,8,0.8)', disc: '#1a3008', name: '#f0ffe0', tagStroke: '#0e1a04', back: '#1a2a0a', ghost: '#f0ffe0', low: '#e0ffc0', num: '#0e1a04', tag: 'COMPANION' },   // STORY mode Odo / Nell
  summon: { col: '#3ad6c8', ring: '#7af5e6', bg: 'rgba(4,26,28,0.8)', disc: '#06302c', name: '#d8fff8', tagStroke: '#02201d', back: '#0a3430', ghost: '#dafff8', low: '#c8fff6', num: '#02201d', tag: 'SUMMON' },
};
/** Ally list in HUD order (bottom -> top): summons by run slot, then spirits. */
function allyOrder(world) {
  return (world.allies || []).filter((a) => a && !a.dead && !a.isTurret)   // V10 Tobin's owl turret: its own bar above it
    .sort((a, b) => (a.isSummon ? 0 : 1) - (b.isSummon ? 0 : 1) || (a.summonIdx || 0) - (b.summonIdx || 0));
}
/** Row layout of the ally panels: {x, side, base (centre y of the lowest row), step, compact, rows: [ally | {more: [...]}]}
 *  (right side, between the quest tracker and the phase pill). */
export function allyLayout(world, st) {
  const al = allyOrder(world);
  const base = Math.min(838, ((st && st.pillTop) || 900) - 44);   // V4.2: just above the phase pill / flag pips
  const top = Math.max(120, ((st && st.questBottom) || 300) + ALLY_HUD.gap);   // V5.1: never under the quest tracker
  const x = ALLY_HUD.x, side = 'right';
  const room = base - top;   // centre-to-top space for rows 1..n-1 (+ half a row)
  let compact = al.length > ALLY_HUD.fullMax || (al.length - 1) * ALLY_HUD.full + 30 > room;
  const step = compact ? ALLY_HUD.compact : ALLY_HUD.full, half = compact ? 16 : 30;
  const fit = Math.max(1, Math.floor((room - half) / step) + 1);
  if (al.length <= fit) return { x, side, base, step, compact, rows: al };
  const spirits = al.filter((a) => !a.isSummon), sums = al.filter((a) => a.isSummon);
  const keep = Math.max(0, fit - 1 - spirits.length);
  return { x, side, base, step, compact, rows: sums.slice(0, keep).concat(spirits.slice(0, Math.max(0, fit - 1)), [{ more: sums.slice(keep) }]) };
}
export function drawSpiritPanels(ctx, world, T, st) {
  const L = allyLayout(world, st), style = hpStyle(world, true);   // summons / spirits: own look (default Gem)
  for (let i = 0; i < L.rows.length; i++) {
    const a = L.rows[i], y = L.base - i * L.step;
    if (a.more) moreRow(ctx, a.more, L.x, y, T);
    else if (L.compact) allyRow(ctx, a, L.x, y, T, style);
    else allyPanel(ctx, a, L.x, y, T, style);
  }
}
/** Screen rects {x, y, w, h} of the drawn ally rows (layout tests). */
export function allyRects(world, st) {
  const L = allyLayout(world, st);
  return L.rows.map((a, i) => {
    const y = L.base - i * L.step;
    return a.more || L.compact ? { x: L.x + 14 - 17, y: y - 17, w: 306 + 17, h: 34 } : { x: L.x - 6, y: y - 30, w: 320, h: 60 };
  });
}
function allyDisc(ctx, a, x, r, S) {
  ctx.beginPath(); ctx.arc(x, 0, r, 0, TAU); ctx.fillStyle = S.disc; ctx.fill();
  const id = (a.hero && a.hero.id) || 'bram', d = skillDisc(id, heroSprite(a), S.col, Math.round(r - 2));
  if (d) ctx.drawImage(d, x - (r - 2), -(r - 2));
  ctx.beginPath(); ctx.arc(x, 0, r, 0, TAU); ctx.lineWidth = r > 20 ? 4 : 3; ctx.strokeStyle = S.ring; ctx.stroke();
}
function allyHp(ctx, a, bx, by, bw, bh, T, S, style = 0) {
  if (style > 0) {
    const f = clamp01((a.hp || 0) / (a.maxHp || 1)), u = unitBarState(a, f, T);
    drawStyledBar(ctx, style, { x: bx - bh * 0.2, y: by, w: bw, h: bh, col: S.col, f, ghost: Math.max(u.ghost, clamp01((a.hpGhost || 0) / (a.maxHp || 1))),
      hold: u.hold, heal: u.heal, flash: u.flash, shield: (a.shield || 0) / (a.maxHp || 1), T, seed: (a.summonIdx || 0) * 1.7, small: bh < 12, noCaps: true });   // user: summon gem caps covered the HP number
    return;
  }
  const hpF = clamp01((a.hp || 0) / (a.maxHp || 1)), gF = clamp01((a.hpGhost || a.hp || 0) / (a.maxHp || 1));
  ctx.save(); ctx.transform(1, 0, -0.35, 1, 0, 0);
  ctx.fillStyle = '#120a04'; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
  ctx.fillStyle = S.back; ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = S.ghost; ctx.fillRect(bx, by, bw * gF, bh);
  ctx.fillStyle = hpF < 0.3 && Math.sin(T * 12) > 0 ? S.low : S.col; ctx.fillRect(bx, by, bw * hpF, bh);
  ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(bx, by, bw * hpF, bh * 0.4);
  ctx.restore();
}
function allyPanel(ctx, a, x, y, T, style = 0) {
  const S = a.isCompanion ? ALLY_STYLE.companion : a.isSummon ? ALLY_STYLE.summon : ALLY_STYLE.spirit;
  const pop = a.summonT > 0 ? 1 + 0.15 * a.summonT : 1;
  ctx.save();
  ctx.translate(x, y); if (pop !== 1) ctx.scale(pop, pop);
  glow(ctx, 30, 0, 60, S.col, 0.22 + 0.08 * Math.sin(T * 3));
  roundRect(ctx, -6, -30, 320, 60, 14); ctx.fillStyle = S.bg; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = S.col; ctx.stroke();
  allyDisc(ctx, a, 26, 26, S);
  const nm = (a.hero && a.hero.name || 'Spirit').toUpperCase() + (a.isSummon && a.heroLevel ? `  Lv ${a.heroLevel}` : '');
  text(ctx, nm, 62, -14, { size: 20, color: S.name, sw: 5, align: 'left' });
  if (a.isSummon && a.entry) {
    text(ctx, S.tag, 268, -14, { size: 16, color: S.col, stroke: S.tagStroke, sw: 4, align: 'right' });
    lifePips(ctx, livesLeft(a.entry), 283, -14, 14, 16, T, null);
  } else text(ctx, S.tag, 300, -14, { size: 16, color: S.col, stroke: S.tagStroke, sw: 4, align: 'right' });
  const bx = 62, by = 4, bw = 236, bh = 16;
  allyHp(ctx, a, bx, by, bw, bh, T, S, style);
  text(ctx, `${Math.ceil(a.hp || 0)}`, bx + bw - 6, by + bh / 2 + 1, { size: 15, color: S.num, stroke: S.name, sw: 3, align: 'right' });
  ctx.restore();
}
/** V5.1 compact ally row (5+ allies): small disc, name + level, hearts, thin HP bar. */
function allyRow(ctx, a, x, y, T, style = 0) {
  const S = a.isCompanion ? ALLY_STYLE.companion : a.isSummon ? ALLY_STYLE.summon : ALLY_STYLE.spirit;
  const pop = a.summonT > 0 ? 1 + 0.12 * a.summonT : 1;
  ctx.save();
  ctx.translate(x + 14, y); if (pop !== 1) ctx.scale(pop, pop);
  roundRect(ctx, 0, -15, 306, 30, 10); ctx.fillStyle = S.bg; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = rgba(S.col, 0.85); ctx.stroke();
  allyDisc(ctx, a, 2, 17, S);
  const lv = a.isSummon && a.heroLevel ? ` Lv${a.heroLevel}` : '';
  text(ctx, (a.hero && a.hero.name || 'Spirit').toUpperCase() + lv, 26, -5, { size: 15, color: S.name, sw: 4, align: 'left', maxWidth: 200 });
  if (a.isSummon && a.entry) lifePips(ctx, livesLeft(a.entry), 276, -4, 11, 14, T, null);
  else text(ctx, S.tag, 300, -5, { size: 12, color: S.col, stroke: S.tagStroke, sw: 3, align: 'right' });
  allyHp(ctx, a, 28, 5, 268, style > 0 ? 7 : 6, T, S, style);
  ctx.restore();
}
/** "+N" row: summons that do not fit, as mini HP bars. */
function moreRow(ctx, list, x, y, T) {
  const S = ALLY_STYLE.summon;
  ctx.save(); ctx.translate(x + 14, y);
  roundRect(ctx, 0, -15, 306, 30, 10); ctx.fillStyle = S.bg; ctx.fill();
  ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.strokeStyle = rgba(S.col, 0.7); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, `+${list.length} SUMMON${list.length > 1 ? 'S' : ''}`, 12, 0, { size: 15, color: S.name, sw: 4, align: 'left' });
  const n = Math.min(list.length, 16), w = Math.min(10, 150 / n);
  for (let i = 0; i < n; i++) {
    const a = list[i], f = clamp01((a.hp || 0) / (a.maxHp || 1)), bx = 140 + i * (w + 2);
    ctx.fillStyle = '#120a04'; ctx.fillRect(bx - 1, -10, w, 20);
    ctx.fillStyle = S.back; ctx.fillRect(bx, -9, w - 2, 18);
    ctx.fillStyle = f < 0.3 && Math.sin(T * 12) > 0 ? S.low : S.col; ctx.fillRect(bx, 9 - 18 * f, w - 2, 18 * f);
  }
  ctx.restore();
}

export function drawPlayerPanels(ctx, world, st, T) {
  const list = panelEntries(world);
  const n = list.length, style = hpStyle(world);
  for (let i = 0; i < n; i++) {
    const { p, slot } = list[i];
    const s = st.player(p);
    const ls = lifeState(st, slot || p, slot);
    const sl = panelSlot(i, n, world, st);
    drawPanel(ctx, p, sl.x, sl.y, s, T, st.dnInfo, ls, sl.s, sl.row, style, i);
  }
}

// ------------------------------------------------------------------ V4 two-strike rule (lives / OUT)
const OUT_STANDINS = new WeakMap();
/** Inert stand-in for a run slot whose hero is OUT and was not spawned in this room (panel only). */
function outStandIn(slot, i) {
  let o = OUT_STANDINS.get(slot);
  if (!o) {
    const hero = HEROES[slot.heroId] || HEROES.bram, ci = slot.colorIdx != null ? slot.colorIdx : i;
    o = { hero, slotData: slot, slot: i, colorIdx: ci, color: partyColor(ci), isBot: !!slot.isBot, dev: slot.dev, build: slot.build || null,
      out: true, downed: true, hp: 0, maxHp: 1, hpGhost: 0, energy: 0, sanity: 0, skillCd: 0, skillCdMax: 1, dashCd: 0, dashCdMax: 1, buffs: {}, reviveProgress: 0 };
    OUT_STANDINS.set(slot, o);
  }
  return o;
}
/** Panel list in run-slot order: live Players + stand-ins for OUT slots (falls back to world.players without a run). */
export function panelEntries(world) {
  const ps = world.players || [];
  const slots = world.run && Array.isArray(world.run.players) ? world.run.players : null;
  if (!slots || !slots.length) return ps.filter(Boolean).map((p) => ({ p, slot: p.slotData || null }));
  const out = [];
  slots.forEach((slot, i) => {
    if (!slot) return;
    let p = ps.find((q) => q && q.slotData === slot);
    if (!p && slot.out) p = (world.outHeroes || []).find((q) => q.slotData === slot) || outStandIn(slot, i);
    if (p) out.push({ p, slot });
  });
  for (const p of ps) if (p && !out.some((e) => e.p === p)) out.push({ p, slot: p.slotData || null });
  return out;
}
/** Per-slot life state: lives shown, sticker ('last' | 'out') timer, lost-pip flash. */
function lifeState(st, key, slot) {
  const m = st._lives || (st._lives = new WeakMap());
  let ls = m.get(key);
  const left = slot ? livesLeft(slot) : RUN_LIVES;
  if (!ls) { ls = { left, kind: null, at: -99, lost: -99, now: st.clock }; m.set(key, ls); }
  if (left < ls.left) {
    ls.kind = left <= 0 ? 'out' : left === 1 ? 'last' : null;
    ls.at = st.clock; ls.lost = st.clock;
  }
  ls.left = left; ls.now = st.clock;
  return ls;
}
/** Row of life pips: heart = life left, skull = life lost (the pip just lost pops for 0.6 s). */
function lifePips(ctx, left, x, y, size, gap, T, lostAge) {
  for (let i = 0; i < RUN_LIVES; i++) {
    const alive = i < left, cx = x + i * gap;
    let k = 1;
    if (!alive && i === left && lostAge != null && lostAge < 0.6) k = 1 + 0.6 * Math.sin((lostAge / 0.6) * Math.PI);
    if (alive && left === 1) k = 1 + 0.08 * Math.sin(T * 7);   // last life: heartbeat
    drawIcon(ctx, alive ? 'life_heart' : 'life_skull', cx, y, size * k, alive ? 1 : 0.92);
  }
}
/** Pop-in sticker over a panel ("LAST LIFE!" orange, "OUT!" red), ~2.4 s. */
function panelSticker(ctx, ls, row) {
  if (!ls || !ls.kind) return;
  const age = ls.now - ls.at, dur = ls.kind === 'out' ? 2.8 : 2.4;
  if (age < 0 || age > dur) return;
  const pop = age < 0.18 ? 0.5 + 0.5 * easeOutBack(age / 0.18) : 1, a = age > dur - 0.4 ? (dur - age) / 0.4 : 1;
  const out = ls.kind === 'out';
  ctx.save();
  ctx.globalAlpha *= clamp01(a);
  ctx.translate(372, -6);   // V4.2: right of the stacked panel (V5.2: every hero is in the left stack)
  ctx.rotate(-0.07); ctx.scale(pop, pop);
  glow(ctx, 0, 0, 120, out ? '#ff3a4a' : '#ffb02e', 0.35);
  text(ctx, out ? 'OUT!' : 'LAST LIFE!', 0, 0, { size: out ? 46 : 36, color: out ? '#ff4a5a' : '#ffc23a', stroke: '#1a0a10', sw: 9 });
  ctx.restore();
}

// ------------------------------------------------------------------ shapes
function barPath(ctx, x, y, w, h, k, tip) {
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.lineTo(x + w - tip, y);
  ctx.lineTo(x + w - k * 0.5, y + h / 2);
  ctx.lineTo(x + w - tip - k, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}
function slantClip(ctx, x, y, w, h, k) {
  ctx.beginPath();
  ctx.moveTo(x - k, y); ctx.lineTo(x + w + k, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x - k * 2, y + h); ctx.closePath();
  ctx.clip();
}
/** Cached HP fill strip for a color: glossy vertical gradient. */
function fillStrip(color, w, h) {
  return cached('hpfill|' + color + '|' + w + '|' + h, w, h, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, tone(color, 0.45)); grd.addColorStop(0.35, color); grd.addColorStop(1, tone(color, -0.3));
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 2, w, Math.max(2, h * 0.16));
  });
}
function gemPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y - s * 1.15); ctx.lineTo(x + s * 0.85, y - s * 0.1); ctx.lineTo(x, y + s * 0.95); ctx.lineTo(x - s * 0.85, y - s * 0.1); ctx.closePath();
}

// ------------------------------------------------------------------ pieces
function hpBar(ctx, p, s, col, down, hpF, T, style = 0, seed = 0) {
  const { x, y, w, h } = BAR;
  if (style > 0) {
    drawStyledBar(ctx, style, { x, y, w, h, col, f: hpF, ghost: s.ghost, hold: s.hold, heal: s.heal, flash: s.flash,
      shield: down ? 0 : (p.shield || 0) / (p.maxHp || 1), down, T, seed });
    return;
  }
  const k = h * 0.42, tip = h * 0.62;
  const border = down ? '#77727c' : col;
  // outline + colored rim
  barPath(ctx, x, y, w, h, k, tip);
  ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = border; ctx.fill();
  const ix = x + 3.5, iy = y + 3.5, iw = w - 7, ih = h - 7;
  ctx.save();
  barPath(ctx, ix, iy, iw, ih, k * 0.86, tip * 0.8);
  ctx.fillStyle = down ? '#2a272e' : tone(col, -0.72); ctx.fill();
  ctx.clip();
  const ghost = clamp01(s.ghost);
  if (ghost > hpF + 0.002) {
    ctx.save(); slantClip(ctx, ix, iy, iw * ghost, ih, k);
    ctx.fillStyle = s.hold > 0 ? '#fff6e6' : '#ffd8b0'; ctx.fillRect(ix - k, iy, iw + k * 2, ih);
    ctx.restore();
  }
  if (hpF > 0) {
    const strip = fillStrip(down ? '#8a8590' : col, Math.ceil(iw + k * 2), Math.ceil(ih));
    ctx.save(); slantClip(ctx, ix, iy, iw * hpF + (hpF >= 1 ? k : 0), ih, k);
    if (strip) ctx.drawImage(strip, ix - k, iy);
    else { ctx.fillStyle = col; ctx.fillRect(ix - k, iy, iw + k * 2, ih); }
    if (!down && hpF < 0.3) { // low HP pulse
      const a = 0.18 + 0.22 * Math.sin(T * 12) ** 2;
      ctx.fillStyle = rgba('#ffffff', a); ctx.fillRect(ix - k, iy, iw + k * 2, ih);
    }
    ctx.restore();
  }
  if (s.heal > 0) { ctx.fillStyle = rgba('#b8ffc0', s.heal * 0.55); ctx.fillRect(ix - k, iy, iw + k * 2, ih); }
  if (s.flash > 0) { ctx.fillStyle = rgba('#ffffff', s.flash * 0.75); ctx.fillRect(ix - k, iy, iw + k * 2, ih); }
  // (V4.2: no segment ticks - plain smooth bar)
  ctx.restore();
}

/** Courage bar (player.sanity). Only matters at night: by day it is dimmed (it regenerates everywhere). */
function sanityBar(ctx, p, s, T, night) {
  const san = clamp01((p.sanity == null ? 100 : p.sanity) / 100);
  const x = 52, y = 14, w = 128, h = 7, k = 4;
  const a0 = ctx.globalAlpha;
  const dim = !night && !p.fear && !p.dread;
  if (dim) ctx.globalAlpha = a0 * 0.42;
  ctx.beginPath();
  ctx.moveTo(x + k, y); ctx.lineTo(x + w + k, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = dim ? '#2a2630' : '#1c1a34'; ctx.fill();
  if (san > 0) {
    const low = p.dread || p.fear || san < 0.4;
    let c;
    if (dim) c = '#e8dcb8';
    else if (low) c = mix('#ff3a5a', '#ff9a4a', san / 0.4);
    else c = mix('#ffb43a', '#fff0a0', (san - 0.4) / 0.6);
    const fw = w * san;
    ctx.beginPath();
    ctx.moveTo(x + k, y); ctx.lineTo(x + k + fw, y); ctx.lineTo(x + fw, y + h); ctx.lineTo(x, y + h); ctx.closePath();
    ctx.fillStyle = c; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + k, y, Math.max(0, fw - k), 2);
    if (!dim && low) { ctx.fillStyle = rgba('#ffffff', 0.25 * Math.sin(T * 9) ** 2); ctx.fill(); }
  }
  ctx.globalAlpha = a0;
}

function sanityIcon(ctx, p, T, info) {
  const dreadIcon = p.dread || p.fear;
  const night = !!(info && info.night);
  const bob = p.fear ? Math.sin(T * 14) * 1.5 : 0;
  const safe = p.zone && p.zone.any;
  if (safe && !dreadIcon) glow(ctx, 46, 18, 22, '#ffd23f', 0.25 + 0.1 * Math.sin(T * 5));
  if (dreadIcon) glow(ctx, 46, 18, 22, '#ff3a5a', 0.4);
  let icon = 'sun';
  if (dreadIcon) icon = 'sanity_eye';
  else if (night) icon = info.phase === 'bloodmoon' ? 'time_bloodmoon' : info.phase === 'eclipse' ? 'time_eclipse' : 'time_night';
  drawIcon(ctx, icon, 46 + bob, 18, night || dreadIcon ? 23 : 21, night || dreadIcon ? 1 : 0.7);
}

function ultGems(ctx, p, s, T, dev) {
  const e = clamp(p.energy || 0, 0, 100);
  const ready = e >= 100;
  for (let i = 0; i < 3; i++) {
    const gx = 70 + i * 25, gy = 41, sz = 8.5;
    const f = clamp01((e - i * 33.34) / 33.33);
    gemPath(ctx, gx, gy, sz + 1.5);
    ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = '#0f2230'; ctx.fill();
    if (f > 0) {
      ctx.save(); gemPath(ctx, gx, gy, sz); ctx.clip();
      const top = gy + sz * 0.95 - (sz * 2.1) * f;
      ctx.fillStyle = f >= 1 ? '#5ff0ff' : '#2bb8d8'; ctx.fillRect(gx - sz, top, sz * 2, sz * 2.2);
      if (f >= 1) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(gx - sz * 0.5, gy - sz, sz * 0.35, sz * 0.9); }
      ctx.restore();
    }
    if (ready) glow(ctx, gx, gy, 20 + 4 * Math.sin(T * 6 + i), '#5ff0ff', 0.4);
  }
  if (s.ultFlash > 0) glow(ctx, 95, 41, 70 * (1.4 - s.ultFlash * 0.4), '#9ff8ff', s.ultFlash * 0.8);
  if (ready && dev) {
    const pulse = 1 + 0.08 * Math.sin(T * 8);
    ctx.save(); ctx.translate(156, 41); ctx.scale(pulse, pulse);
    promptBadge(ctx, input.promptFor(dev, 'ult'), 0, 0, 15);
    ctx.restore();
  }
}

/** Gamepad face button (colored circle), mouse glyph ('RMB' / 'LMB', V4 kb1 Skill) or keyboard keycap. */
function promptBadge(ctx, label, x, y, size) {
  if (!label) return;
  if (label === 'RMB' || label === 'LMB') {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, size * 0.78, 0, TAU); ctx.fillStyle = 'rgba(20,10,18,0.55)'; ctx.fill();
    mouseShape(ctx, size * 1.35, label === 'RMB' ? 1 : -1);
    ctx.restore();
    return;
  }
  const pc = PAD_COLORS[label];
  if (pc) {
    ctx.beginPath(); ctx.arc(x, y, size * 0.72, 0, TAU);
    ctx.fillStyle = OUT; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 1, size * 0.58, 0, TAU);
    ctx.fillStyle = pc; ctx.fill();
    text(ctx, label, x, y - 1, { size: size * 0.78, color: '#1a1020', sw: 0 });
  } else keyPrompt(ctx, label, x, y, { size: size * 0.95 });
}

function skillIcon(ctx, p, s, col, down, T) {
  const r = ICON_R;
  ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, TAU); ctx.fillStyle = OUT; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, TAU); ctx.fillStyle = down ? '#6d6874' : col; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r + 5, Math.PI * 1.05, Math.PI * 1.6); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r + 1, 0, TAU); ctx.fillStyle = OUT; ctx.fill();
  const hero = p.hero || {};
  const disc = skillDisc(hero.id || 'bram', heroSprite(p), col, r);
  if (disc) ctx.drawImage(disc, -r, -r);
  const cd = p.skillCd || 0, cdMax = p.skillCdMax || 1;
  if (cd > 0.02 && !down) {
    const k = clamp01(cd / cdMax);
    const a0 = -Math.PI / 2 + TAU * (1 - k);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, a0, Math.PI * 1.5); ctx.closePath();
    ctx.fillStyle = 'rgba(10,6,16,0.66)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.stroke();
    text(ctx, cd >= 1 ? String(Math.ceil(cd)) : cd.toFixed(1), 0, 2, { size: cd >= 1 ? 34 : 28, color: '#ffffff', sw: 6 });
  }
  if (s.ready > 0) {
    const e = 1 - s.ready;
    ctx.beginPath(); ctx.arc(0, 0, r + 6 + e * 22, 0, TAU);
    ctx.lineWidth = 6 * s.ready; ctx.strokeStyle = rgba('#ffffff', s.ready); ctx.stroke();
    glow(ctx, 0, 0, r * 1.6, col, s.ready * 0.6);
  }
  if (down) {
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = 'rgba(28,26,36,0.72)'; ctx.fill();
    const pk = 1 + 0.08 * Math.sin(T * 6);
    drawIcon(ctx, 'skull', 0, -2, 44 * pk);
    const rp = clamp01(p.reviveProgress || 0);
    if (rp > 0) {
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * rp);
      ctx.lineWidth = 7; ctx.strokeStyle = '#8dff7a'; ctx.stroke();
      ctx.lineCap = 'butt';
      glow(ctx, 0, 0, r * 1.8, '#8dff7a', 0.35);
    }
  }
}

/** V3: "Lv 12" pill next to the H tag (heroes whose run slot carries a build; V5.1: no head portrait under it). */
function levelBadge(ctx, p, down) {
  const b = (p.slotData && p.slotData.build) || p.build;
  if (!b || b.level == null) return;
  const str = `Lv ${Math.max(1, Math.floor(+b.level || 1))}`, w = 18 + str.length * 8.5, x = 47 - w / 2, y = -78;
  roundRect(ctx, x - 2, y - 2, w + 4, 22, 9); ctx.fillStyle = OUT; ctx.fill();
  roundRect(ctx, x, y, w, 18, 7); ctx.fillStyle = down ? '#4a4652' : '#2a1d48'; ctx.fill();
  text(ctx, str, 47, y + 9.5, { size: 15, color: down ? '#bdb6c6' : '#ffe9a0', sw: 0 });
}

function dashDot(ctx, p, s, T) {
  const cd = p.dashCd || 0, mx = p.dashCdMax || 1;
  const x = 0, y = 49;
  ctx.beginPath(); ctx.arc(x, y, 6.5, 0, TAU); ctx.fillStyle = OUT; ctx.fill();
  if (cd > 0.02) {
    const f = 1 - clamp01(cd / mx);
    ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fillStyle = '#244454'; ctx.fill();
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, 9.5, -Math.PI / 2, -Math.PI / 2 + TAU * f);
    ctx.lineWidth = 3; ctx.strokeStyle = '#6fe6ff'; ctx.stroke();
    ctx.lineCap = 'butt';
  } else {
    ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU); ctx.fillStyle = '#7ff2ff'; ctx.fill();
    glow(ctx, x, y, 14, '#5ff0ff', 0.35);
  }
  if (s.dashFlash > 0) {
    ctx.beginPath(); ctx.arc(x, y, 6 + (1 - s.dashFlash) * 14, 0, TAU);
    ctx.lineWidth = 3 * s.dashFlash; ctx.strokeStyle = rgba('#bff8ff', s.dashFlash); ctx.stroke();
  }
}

/** Small status tiles above the panel (timed buffs, Radiance, Dread, Fear). */
function statusTiles(ctx, p, T) {
  let n = 0;
  const tile = (icon, color, frac) => {
    const x = 92 + n * 27, y = -40;
    n++;
    roundRect(ctx, x - 11, y - 11, 22, 22, 5);
    ctx.fillStyle = OUT; ctx.fill();
    roundRect(ctx, x - 9, y - 9, 18, 18, 4);
    ctx.fillStyle = color; ctx.fill();
    if (frac != null && frac < 1) { ctx.fillStyle = 'rgba(10,6,16,0.55)'; ctx.fillRect(x - 9, y - 9, 18, 18 * (1 - frac)); }
    drawIcon(ctx, icon, x, y, 18);
  };
  const b = p.buffs || {};
  if (b.aspd && b.aspd.t > 0) tile('chevrons', '#e8792a', clamp01(b.aspd.t / 5));
  if (b.speed && b.speed.t > 0) tile('chevrons', '#2ba0c8', clamp01(b.speed.t / 5));
  if (b.dmg && b.dmg.t > 0) tile('sword', '#d0303a', clamp01(b.dmg.t / 5));
  // V2.1 flag-zone buffs (green heal / blue cooldowns / red ranged-magic damage)
  const z = p.zone;
  if (z && !p.downed) {
    if (z.green) tile('heart', '#2f9a4a', null);
    if (z.blue) tile('hourglass', '#2a78c8', null);
    if (z.red && p.hero && p.hero.attackType && p.hero.attackType !== 'melee') tile('sword', '#c8303a', null);
  }
  if (p.fear) tile('skull_pink', '#5a1a8a', null);
  else if (p.dread) tile('sanity_eye', '#4a1a6a', null);
  return n;
}

function drawPanel(ctx, p, ix, iy, s, T, info, ls, scale = 1, row = 'stack', style = 0, idx = 0) {
  const col = p.color || partyColor(p.colorIdx != null ? p.colorIdx : p.slot || 0);
  const out = !!(p.out || (p.slotData && p.slotData.out));
  const down = !!p.downed || out;
  const maxHp = p.maxHp > 0 ? p.maxHp : 1;
  const hpF = down ? 0 : clamp01((p.hp || 0) / maxHp);
  let ox = 0, oy = 0;
  if (s.shake > 0) { ox = (Math.random() - 0.5) * 7 * s.shake; oy = (Math.random() - 0.5) * 5 * s.shake; }
  const pop = s.pop > 0 ? 1 + 0.12 * easeOutBack(1 - s.pop) * s.pop : 1;
  ctx.save();
  ctx.translate(ix + ox, iy + oy);
  if (pop * scale !== 1) ctx.scale(pop * scale, pop * scale);
  const a0 = ctx.globalAlpha;
  if (out) { ctx.globalAlpha = a0 * 0.62; s.ghost = 0; s.hold = 0; }   // OUT: the whole panel is greyed, bar empty
  hpBar(ctx, p, s, col, down, hpF, T, style, idx * 1.3);
  sanityBar(ctx, p, s, T, !!(info && info.night));
  ultGems(ctx, p, s, T, p.isBot || down ? null : p.dev);
  skillIcon(ctx, p, s, col, down, T);
  sanityIcon(ctx, p, T, info);
  levelBadge(ctx, p, down);
  playerTag(ctx, p.colorIdx != null ? p.colorIdx : p.slot || 0, 0, -70, { size: 16 });   // V4.2 'H1'..'H4' (V4.3 ..'H8')
  dashDot(ctx, p, s, T);
  if (!down) {
    if (p.isBot) keyPrompt(ctx, 'HERO', -30, 33, { size: 15, color: '#cfc8d8' });
    else promptBadge(ctx, input.promptFor(p.dev, 'skill'), -31, 31, 17);
  }
  ctx.globalAlpha = a0;
  // V4 lives: 2 pips right of the ult gems (heart = life left, skull = lost)
  const slot = p.slotData;
  if (slot || out) lifePips(ctx, out ? 0 : livesLeft(slot), 200, 41, 21, 24, T, ls ? ls.now - ls.lost : null);
  if (out) {
    ctx.globalAlpha = a0 * 0.92;
    drawIcon(ctx, 'skull_red', 0, -2, 50);
    ctx.globalAlpha = a0;
    text(ctx, 'OUT', 96, -36, { size: 28, color: '#ff4a5a', sw: 6, align: 'left' });
    panelSticker(ctx, ls, row);
    ctx.restore();
    return;
  }
  const tiles = statusTiles(ctx, p, T);
  if (down) {
    const rp = clamp01(p.reviveProgress || 0);
    const a = 0.75 + 0.25 * Math.sin(T * 8);
    if (rp > 0) text(ctx, `REVIVE ${Math.round(rp * 100)}%`, 96 + tiles * 27, -36, { size: 24, color: '#9dff8a', sw: 6, align: 'left' });
    else text(ctx, tr('DOWN!'), 96 + tiles * 27, -36, { size: 26, color: '#ff5a5a', sw: 6, align: 'left', alpha: a });
  }
  panelSticker(ctx, ls, row);
  ctx.restore();
}
