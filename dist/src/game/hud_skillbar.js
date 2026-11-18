// FORMATION prototype HUD (user 2026-10-22: "ตัดหลอดเลือดทางซ้ายมือของเราให้หมด แล้วเอาสกิลของแต่ละตัวมาเรียงกันด้านล่าง"):
// in a formation battle (run.training.formation) the left hero stack is replaced by ONE row of hero cards along the
// bottom. V2 (user: "กรอบสี่เหลี่ยม เอาหน้าตัวละครใส่ ... หลอดสีเหลืองคือสกิล ... หลอดสีฟ้าเรืองแสงเป็นอัลติ"): each card is a
// square portrait frame with two bars under it - YELLOW = the first skill (fills while it cools down, full = ready) and
// below it a glowing CYAN bar = the ult energy (full = usable). Cards shrink to fit up to 9 heroes; a fallen hero's card
// is greyed with a skull.
import { text, glow, roundRect, bake } from '../core/render.js';
import { assets } from '../core/assets.js';
import { W, H } from '../core/engine.js';
import { partyColor } from '../core/ui.js';
import { clamp01, portrait, heroSprite, drawIcon, cached } from './hud_util.js';
import { livesLeft } from './player.js';
import { LINE_BUFF } from '../data/config.js';
import { lineFx } from './trait_fx.js';
import { lineTraitText } from '../data/trait_line.js';   // the line traits of the generals in each line (user 2026-11-01)

const OUT = '#120a12';
const CARD_W = 128, FACE = 128, BAR1 = 13, BAR2 = 11, CARD_H = FACE + 8 + BAR1 + 5 + BAR2, GAP = 14;
// BATTLE TEST side view (user 2026-10-28: "เอาหลอดเลือดที่ตัวออกเลยทั้งหมด แต่ย้ายลงมาที่กรอบรูป ... เป็นแถวแรก"): an HP row above the 2 bars
const BAR0 = 15, HP_ROW = BAR0 + 6;
const hpRow = (world) => !!(world && world.arena && world.arena.sideView);
const TEST_K = 0.562;   // the card scale with 15 heroes (2 front / 3 mid / 10 back), kept for any army size

/** True when this world shows the bottom skill bar instead of the left hero panels. */
export function usesSkillBar(world) { return trainingUi(world); }
/** The Training grounds (Training Arena, Bot Battle, Formation; not PvP) all use the formation-test UI (user 2026-10-22:
 *  "ระบบลานฝึก ต่อไปให้เอา ui หน้าฉากลองสู้มาใส่ทั้งหมด อันเก่าไม่ใช้"). */
export function trainingUi(world) { const t = world && world.run && world.run.training; return !!(t || (world && world.run && world.run.march) || (world && world.arena && world.arena.sideView)); }   // + every side-view room, PvP too (2026-10-29: the new battle system everywhere)   // + MARCH adventure (game/march.js): the new battle UI everywhere (user 2026-10-24)
const isFormation = (world) => !!(world && world.run && ((world.run.training && world.run.training.formation) || world.run.march || (world.players || []).some((p) => p.formRow)));   // + any fight whose heroes stand in army lines (World Boss, 2026-10-29)

/** One bar: dark well + fill; glowing when full.
 *  PERF (2026-11-07 phones "ยังกระตุกอยู่"): the well and the fill pill are baked once into small sprites (hud_util cached, 2x) and the fill is
 *  drawn in 3 slices (left cap, stretched middle, right cap) - it was 4-5 rounded paths + a gradient per bar, ~40 bars a frame. */
const SS = 2;   // sprite supersampling
function wellSprite(w, h) {
  return cached('hsb_well|' + w + '|' + h, (w + 4) * SS, (h + 4) * SS, (g) => {
    g.scale(SS, SS);
    roundRect(g, 0, 0, w + 4, h + 4, (h + 4) / 2); g.fillStyle = OUT; g.fill();
    roundRect(g, 2, 2, w, h, h / 2); g.fillStyle = '#2a2230'; g.fill();
  });
}
function pillSprite(h, c0, c1) {   // width 2h: the caps are h wide each, the middle column is stretched
  return cached('hsb_pill|' + h + '|' + c0 + '|' + c1, 2 * h * SS, h * SS, (g) => {
    g.scale(SS, SS);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    roundRect(g, 0, 0, 2 * h, h, h / 2); g.fillStyle = gr; g.fill();
    roundRect(g, 3, 2, 2 * h - 6, h * 0.3, h * 0.15); g.fillStyle = 'rgba(255,255,255,0.45)'; g.fill();
  });
}
function pill(ctx, x, y, w, h, c0, c1) {
  w = Math.max(h, w);
  const sp = pillSprite(h, c0, c1);
  if (!sp) { roundRect(ctx, x, y, w, h, h / 2); ctx.fillStyle = c1; ctx.fill(); return; }
  const cap = h / 2, P = cap * SS;   // source px per cap
  ctx.drawImage(sp, 0, 0, P, h * SS, x, y, cap, h);
  if (w > 2 * cap) ctx.drawImage(sp, P, 0, 2, h * SS, x + cap, y, w - 2 * cap, h);
  ctx.drawImage(sp, sp.width - P, 0, P, h * SS, x + w - cap, y, cap, h);
}
function bar(ctx, x, y, w, h, k, c0, c1, full, glowCol, T) {
  const wl = wellSprite(w, h);
  if (wl) ctx.drawImage(wl, x - 2, y - 2, w + 4, h + 4);
  else { roundRect(ctx, x - 2, y - 2, w + 4, h + 4, (h + 4) / 2); ctx.fillStyle = OUT; ctx.fill(); }
  if (k > 0.01) pill(ctx, x, y, w * k, h, c0, c1);
  if (full && glowCol) {
    glow(ctx, x + w / 2, y + h / 2, w * 0.55 + 6 * Math.sin(T * 6), glowCol, 0.45);
    roundRect(ctx, x - 1, y - 1, w + 2, h + 2, (h + 2) / 2); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
  }
}

function drawFace(ctx, pr, h, col, dead, x = 0, y = 0) {
  roundRect(ctx, x - 4, y - 4, FACE + 8, FACE + 8, 12); ctx.fillStyle = OUT; ctx.fill();
  roundRect(ctx, x, y, FACE, FACE, 9); ctx.fillStyle = '#2a2034'; ctx.fill();
  if (pr) { ctx.save(); roundRect(ctx, x, y, FACE, FACE, 9); ctx.clip(); ctx.drawImage(pr, x - 6, y - 4, FACE + 12, FACE + 12); ctx.restore(); }
  const ng = ctx.createLinearGradient(0, y + FACE - 34, 0, y + FACE); ng.addColorStop(0, 'rgba(10,6,16,0)'); ng.addColorStop(1, 'rgba(10,6,16,0.8)');
  ctx.save(); roundRect(ctx, x, y, FACE, FACE, 9); ctx.clip(); ctx.fillStyle = ng; ctx.fillRect(x, y + FACE - 34, FACE, 34); ctx.restore();
  roundRect(ctx, x, y, FACE, FACE, 9); ctx.lineWidth = 4; ctx.strokeStyle = dead ? '#666' : col; ctx.stroke();
  text(ctx, h.name || '', x + FACE / 2, y + FACE - 14, { size: 18, font: 'body', weight: 800, sw: 4, maxWidth: FACE - 10 });
}
// ONE PICTURE PER CARD (2026-11-10, tablet: the card row was ~250 of ~950 draw calls a frame with 15 generals): the frame, hearts and the
// three bars are baked into one picture, redrawn only when a bar moves a 40th or a heart changes; the "ready" glows stay live on top
let CARD_SEQ = 0;
const q40 = (v) => Math.round((v || 0) * 40);
function card(ctx, p, x, y, col, T, withHp) {
  const h = p.hero || {}, dead = p.dead || p.out || p.downed;
  const hp = dead ? 0 : clamp01((p.hp || 0) / (p.maxHp || 1));
  if (withHp) p._cardGhost = p._cardGhost == null || p._cardGhost < hp ? hp : Math.max(hp, p._cardGhost - 0.01);
  const cd = p.skillCd || 0, cdMax = p.skillCdMax || 1, sk = dead ? 0 : 1 - clamp01(cd / cdMax), e = dead ? 0 : clamp01((p.energy || 0) / 100);
  const RL = p.world && p.world.runLives, left = RL && p.slotData && !p.isSummon ? Math.max(0, livesLeft(p.slotData, RL) - 1) : -1;
  const bySk = y + FACE + 8 + (withHp ? HP_ROW : 0), spr = heroSprite(p) + '_0';
  const key = [spr, col, dead ? 1 : 0, assets.ready(spr) ? 1 : 0, withHp ? 1 : 0, q40(hp), q40(p._cardGhost), q40(sk), q40(e), left, RL || 0, left === 1 ? Math.floor(T * 6) : 0, h.name || ''].join('|');
  // at most ~6 redraws a second per card (a death / revive / ready bar shows at once)
  const hard = (dead ? 1 : 0) + '|' + (sk >= 1 ? 1 : 0) + '|' + (e >= 1 ? 1 : 0) + '|' + left;
  let useKey = key;
  if (p._cardKey && p._cardKey !== key && p._cardHard === hard && T - (p._cardT || 0) < 0.16 && T >= (p._cardT || 0)) useKey = p._cardKey;
  else if (p._cardKey !== key) { p._cardKey = key; p._cardHard = hard; p._cardT = T; }
  ctx.save();
  if (dead) ctx.globalAlpha *= 0.6;
  bake(ctx, p._cardId || (p._cardId = 'hsb_card' + (++CARD_SEQ)), useKey, x - 4, y - 4, FACE + 8, bySk + BAR1 + 5 + BAR2 - y + 6, (g) => cardBody(g, p, x, y, col, T, withHp), 16);
  if (sk >= 1 && !dead) barGlow(ctx, x, bySk, FACE, BAR1, '#ffd84a', T);
  if (e >= 1) barGlow(ctx, x, bySk + BAR1 + 5, FACE, BAR2, '#5ff0ff', T);
  if (e > 0 && !dead) glow(ctx, x + FACE * e, bySk + BAR1 + 5 + BAR2 / 2, 10, '#5ff0ff', 0.5);
  ctx.restore();
}
function barGlow(ctx, x, y, w, h, glowCol, T) {
  glow(ctx, x + w / 2, y + h / 2, w * 0.55 + 6 * Math.sin(T * 6), glowCol, 0.45);
  roundRect(ctx, x - 1, y - 1, w + 2, h + 2, (h + 2) / 2); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
}
/** The card without its live glows (drawn into the card's baked picture). */
function cardBody(ctx, p, x, y, col, T, withHp) {
  const h = p.hero || {}, dead = p.dead || p.out || p.downed;
  ctx.save();
  // square portrait frame - baked once per hero / colour / state (2026-11-07 phone perf: clip + gradient + 4 rounded paths per card per frame)
  const spr = heroSprite(p) + '_0', pr = portrait(spr, { grey: dead, fade: false });
  const face = pr ? cached('hsb_face|' + spr + '|' + (dead ? 1 : 0) + '|' + col + '|' + (h.name || '') + '|' + (assets.ready(spr) ? 1 : 0), (FACE + 8) * SS, (FACE + 8) * SS, (g) => {
    g.scale(SS, SS); g.translate(4, 4);
    drawFace(g, pr, h, col, dead);
  }) : null;
  if (face) ctx.drawImage(face, x - 4, y - 4, FACE + 8, FACE + 8);
  else drawFace(ctx, pr, h, col, dead, x, y);
  if (dead) drawIcon(ctx, 'skull', x + FACE / 2, y + FACE / 2 - 8, 56);
  // revive hearts (user 2026-10-24: "ใส่หัวใจลง 2 ดวงที่ตายแล้วชุบได้ ไว้ในกรอบรูปของตัวนั้นๆมุมขวาบน"): world.runLives - 1 hearts,
  // one goes dark per fall; the last heartbeat pulses
  const RL = p.world && p.world.runLives;
  if (RL && p.slotData && !p.isSummon) {
    const left = Math.max(0, livesLeft(p.slotData, RL) - 1), n = Math.max(RL - 1, left);   // BASTARD trait: +1 heart
    for (let i = 0; i < n; i++) {
      const on = i < left, k = on && left === 1 ? 1 + 0.1 * Math.sin(T * 7) : 1;
      ctx.save(); if (!on) ctx.globalAlpha *= 0.35;
      drawIcon(ctx, on ? 'life_heart' : 'life_skull', x + FACE - 16 - (n - 1 - i) * 26, y + 16, 26 * k);
      ctx.restore();
    }
  }
  // bar 0 (battle test): HP - always green; a white trail shows the damage just taken
  let by = y + FACE + 8;
  if (withHp) {
    const hp = dead ? 0 : clamp01((p.hp || 0) / (p.maxHp || 1));   // (the white trail p._cardGhost moves in card())
    bar(ctx, x, by, FACE, BAR0, p._cardGhost == null ? hp : p._cardGhost, '#ffffff', '#d8d8e0', false, null, T);
    if (hp > 0.01) {
      const [c0, c1] = ['#a8ff8a', '#2fae3a'];   // always green (user 2026-10-28: "ไม่ว่าเลือดลดเท่าใดก็ต้องสีเขียวเสมอ")
      pill(ctx, x, by, FACE * hp, BAR0, c0, c1);
    }
    by += HP_ROW;
  }
  // bar 1: first skill (yellow) - fills while it cools down, full = ready
  const cd = p.skillCd || 0, cdMax = p.skillCdMax || 1, sk = dead ? 0 : 1 - clamp01(cd / cdMax);
  bar(ctx, x, by, FACE, BAR1, sk, '#ffe66a', '#e8a412', false, null, T);   // (the "ready" glow is drawn live in card())
  // bar 2: ult (glowing cyan) - full = usable
  const e = dead ? 0 : clamp01((p.energy || 0) / 100);
  bar(ctx, x, by + BAR1 + 5, FACE, BAR2, e, '#a8faff', '#22b8e0', false, null, T);
  ctx.restore();
}

/** The three line groups (user 2026-10-22): front = left edge, middle = centre, back = right edge, each with its buff.
 *  The buff text is built from the REAL line buff (data/config.js LINE_BUFF, user 2026-10-31: "ค่าพลังอะไรให้ขึ้นตามจริงด้วย"):
 *  front = Armor + M.Def, middle = physical + magic damage, back = Critical. */
const pct = (v) => Math.round((v || 0) * 100);
export const LINE_GROUPS = [
  { row: 'front', th: 'ทัพหน้า', buff: `กันกาย/เวท +${pct(LINE_BUFF.front && LINE_BUFF.front.def)}%`, col: '#7fc8ff' },
  { row: 'mid', th: 'ทัพกลาง', buff: `ตีกาย/เวท +${pct(LINE_BUFF.mid && LINE_BUFF.mid.atk)}%`, col: '#ff9a4a' },
  { row: 'back', th: 'ทัพหลัง', buff: `Critical +${pct(LINE_BUFF.back && LINE_BUFF.back.crit)}`, col: '#ffd84a' },
];
const EDGE = 24, MID_GAP = 30;
const groupW = (n) => (n ? n * CARD_W + (n - 1) * GAP : 0);

const LABEL_HW = 146;   // half the label pill (wider since 2026-10-31: the buff text names both stats)
function groupLabel(ctx, g, cx, y) {
  // baked (it never changes during a fight; 2026-11-08 slow tablet)
  bake(ctx, 'hsb_lbl|' + g.row, g.th + g.buff + g.col + cx + '|' + y, cx - LABEL_HW, y - 17, LABEL_HW * 2, 34, (ctx) => groupLabelDraw(ctx, g, cx, y), 6);
}
function groupLabelDraw(ctx, g, cx, y) {
  const s1 = g.th, s2 = g.buff;
  ctx.save();
  roundRect(ctx, cx - LABEL_HW, y - 17, LABEL_HW * 2, 34, 17); ctx.fillStyle = 'rgba(12,8,20,0.82)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = g.col; ctx.stroke();
  text(ctx, s1, cx - 92, y + 1, { size: 20, font: 'body', weight: 800, color: '#f3ead8', sw: 4 });
  text(ctx, s2, cx + 48, y + 1, { size: 19, font: 'body', weight: 900, color: g.col, sw: 4 });
  ctx.restore();
}

/** Bottom hero cards in three groups by line (screen space). Heroes first, then that line's summons (teal frames). */
export function drawSkillBar(ctx, world, T) {
  // the battle's own lists keep fallen heroes / summons (world.players drops them) so their cards stay, greyed
  const o = world.objective || {};
  const src = (o.blueSide || world.players || []).concat(o.blueSummons || []);
  const list = src.filter((p) => p && !p._side && p.team !== 'red');
  if (!list.length) return;
  // no formation (Training Arena / Bot Battle): one centred group, no line label / buff
  const groups = isFormation(world) ? LINE_GROUPS.map((g) => ({ ...g, L: list.filter((p) => (p.formRow || 'mid') === g.row) }))
    : LINE_GROUPS.map((g) => ({ ...g, L: g.row === 'mid' ? list : [], plain: true }));
  const [gf, gm, gb] = groups.map((g) => groupW(g.L.length));
  let k = Math.min(1, (W - 2 * EDGE - 2 * MID_GAP) / Math.max(1, gf + gm + gb),
    (W / 2 - EDGE - MID_GAP) / Math.max(1, gf + gm / 2), (W / 2 - EDGE - MID_GAP) / Math.max(1, gb + gm / 2));
  const withHp = hpRow(world);
  if (withHp) k = Math.min(k, TEST_K);   // BATTLE TEST: always the 15-hero size (user 2026-10-28: "ทัพหน้าทัพกลางทัพหลัง และพวกกรอบรูป ให้ใช้ขนาดเดียวกันคือ ขนาดที่ใส่ลงไป 15 ตัว")
  const y = H - 18 - (CARD_H + (withHp ? HP_ROW : 0)) * k;
  const LW = LABEL_HW;   // half the line label: a 1-2 card group sits in from the edge so its label stays on screen (user 2026-10-30: "ขยับทัพหลังมาหน่อยมันตกขอบจอ")
  const xs = [Math.max(EDGE, EDGE + LW - (gf * k) / 2), W / 2 - (gm * k) / 2, Math.min(W - EDGE - gb * k, W - EDGE - LW - (gb * k) / 2)];
  groups.forEach((g, gi) => {
    if (!g.L.length) return;
    const gw = groupW(g.L.length) * k;
    if (!g.plain) groupLabel(ctx, g, xs[gi] + gw / 2, y - 26);
    let chipTop = null;   // top of the line-trait chip, when there is one (the AUTO icon goes above it, not over it)
    if (!g.plain) {   // + the "เมื่อลงในกองทัพ" traits of this line's generals (data/trait_line.js): a second chip above the label
      const ex = lineTraitText(lineFx(world, g.row));
      if (ex.length) chipTop = y - 26 - 40 - 14;
      if (ex.length) {
        const s = ex.join(' · '), cx = xs[gi] + gw / 2, cy = y - 26 - 40;
        ctx.save(); ctx.font = '800 18px sans-serif'; const tw = Math.max(LABEL_HW * 2 - 40, ctx.measureText(s).width + 36); ctx.restore();
        bake(ctx, 'hsb_chip|' + g.row, s + '|' + cx + '|' + cy + '|' + tw, cx - tw / 2, cy - 14, tw, 28, (ctx) => {
          ctx.save(); roundRect(ctx, cx - tw / 2, cy - 14, tw, 28, 14); ctx.fillStyle = 'rgba(12,8,20,0.78)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#9dff8a'; ctx.stroke(); ctx.restore();
          text(ctx, s, cx, cy + 1, { size: 17, font: 'body', weight: 800, color: '#9dff8a', sw: 3 });
        }, 6);
      }
    }
    // (user 2026-11-06 "ขยับปุ่ม auto ขึ้นมาหน่อยนึงมันทับ": with a line-trait chip the icon sat on that chip -> anchor on the chip's top)
    if (!g.plain && g.row === 'back') world._autoAnchor = { x: xs[gi] + gw / 2, y: chipTop != null ? Math.min(y - 26 - 17, chipTop + 14) : y - 26 - 17 };   // the small AUTO icon sits on top of the rear-line label (autoplay.js autoRect)
    ctx.save();
    ctx.translate(xs[gi], y); ctx.scale(k, k);
    g.L.forEach((p, i) => card(ctx, p, i * (CARD_W + GAP), 0, p.isSummon ? p.auraCol || '#3ad0c0' : partyColor(p.colorIdx != null ? p.colorIdx : i), T, withHp));   // summons: teal frame
    ctx.restore();
  });
}
