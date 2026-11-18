// HEROES screen > SKILLS tab (scenes/heroes.js owns input + state): the selected hero's 4 skills (Attack / Skill /
// Ultimate / Passive, data/skills.js heroSkills) as cards with icon, type tag, key binding, level and an UPGRADE button,
// plus the skill DETAIL panel: description, real numbers from data/heroes.js (at the current skill level), the next-level
// preview + cost, and a looping LIVE PREVIEW mini-stage (the hero's real attack pose cycle + a procedural effect in the
// hero's fx colours hitting a training dummy that shows the real damage number).
// Skill upgrades are behind SKILL_UPGRADES_ENABLED (data/skills.js): while off the button is a locked "Coming soon".
// THAI mode (i18n isThai()): skill names / descriptions through codex_text T() (the same strings as the Book hero pages),
// the Thai name big + the English name small beside it, type tags / stat labels / units / upgrade texts from
// i18n/th_skills.js (local maps, U() below). English mode draws exactly the English strings as before.
import { W, H } from '../core/engine.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, drawShadow, panel, glow, roundRect, measure, rgba, parseColor } from '../core/render.js';
import { animFrame, actionU } from '../core/anim.js';
import { drawActor } from '../core/rig.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { heroDrawScale } from '../data/heroes.js';
import { MATERIALS } from '../data/items.js';
import { heroSkills, skillRows, SKILL_UPGRADE, upgradeCostFor, bonusLines, lvMul, skillUpgradesOn, DMG_KEY } from '../data/skills.js';
import { skillLv, canUpgradeSkill } from '../game/skills.js';
import { heroData } from '../game/profile.js';
import { countOf } from '../game/inventory.js';
import { petOf } from '../mtw/hero_sheet.js';   // pet heroes: the passive slot shows the pet
import { chunky, ink, glyph, chevron, drawKeys, keysWidth, anyTok, icon as iconImg, INK, INK_SOFT } from './screens_ui.js';
import { heroInfo, sectionRule, wordsOf, wrapLines } from './hub_ui.js';
import { isThai } from '../core/i18n.js';
import { T } from './codex_text.js';
import { SKILLS_UI, statLabelTh, statValueTh, bonusLineTh } from '../i18n/th_skills.js';
import { pillButton, backButton } from './hub_items.js';
import { huntWorn } from '../game/hunt_equip.js';
import { relicSkillOf } from '../data/relic_skills.js';
import { GAME_RULES } from '../data/config.js';

/** Stats / Skills tabs above the right-hand sheet (clear of the title plank and the back button). */
// MyTeam Warlords (user 2026-10-23, stat page design 4): a top menu of 4 tabs over the sheet - สถานะ / ติดตัว / สกิล / อุปกรณ์
export const TAB_ORDER = ['stats', 'trait', 'skills', 'gear'];
const TAB_LOOK = { stats: ['สถานะ', 'shield'], trait: ['ติดตัว', 'star'], skills: ['สกิล', 'feather'], gear: ['อุปกรณ์', 'plus'] };
// 4 tabs end at x 1803: clear of the back button (heroes.js BACK x 1846 r 40 -> from x 1806) - they overlapped 67 x 12 px (skills_ui_test)
export const TABS = Object.fromEntries(TAB_ORDER.map((k, i) => [k, { x: 1019 + i * 198, y: 98, w: 190, h: 50 }]));
/** Skill rows inside the sheet rect R. -> [{row, card, up}] (card = opens the detail, up = upgrade button). */
/** Row layout of the Skills tab. extra = item skill rows under the 4 hero rows (user 2026-11-07: worn gear with a skill shows right after
 *  the hero's own skills): every row gets shorter so all fit; with no extra rows the old 160 px rows + the footer note stay. */
export function skillRects(R, extra = 0) {
  const n = 4 + extra, gap = extra ? 8 : 12, y0 = R.y + 86, rh = extra ? Math.min(160, Math.floor((R.h - 86 - 18 - gap * (n - 1)) / n)) : 160, out = [];
  for (let i = 0; i < n; i++) {
    const y = y0 + i * (rh + gap), row = { x: R.x + 24, y, w: R.w - 48, h: rh };
    out.push({ row, card: { x: row.x, y, w: row.w - 236, h: rh }, up: { x: row.x + row.w - 224, y: y + rh - 70, w: 206, h: 54 } });
  }
  return out;
}
/** Detail panel layout. */
export const DET = { x: 190, y: 120, w: 1540, h: 850 };
export function detailRects() {
  const sx = DET.x + 40, sy = DET.y + 150, sw = 680, sh = 500;
  return {
    stage: { x: sx, y: sy, w: sw, h: sh },
    prev: { x: sx, y: sy + sh + 24, w: 200, h: 58 },
    next: { x: sx + sw - 200, y: sy + sh + 24, w: 200, h: 58 },
    up: { x: DET.x + DET.w - 300, y: DET.y + DET.h - 104, w: 260, h: 66 },
    close: { x: DET.x + DET.w - 70, y: DET.y + 10, w: 60, h: 60 },
  };
}

// ------------------------------------------------------------------ language (English = the strings as given)
/** Skills-tab UI text: Thai from th_skills.js SKILLS_UI in Thai mode, then {slot} filling. */
export function U(en, vars) {
  let s = isThai() && SKILLS_UI[en] != null ? SKILLS_UI[en] : en;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
  return s;
}
/** Skill name / description in the current language (Thai: shared dictionary, like the Book). */
export function skillName(sk) { return isThai() ? T(sk.name) : sk.name; }
export function skillDesc(sk) { return isThai() ? T(sk.desc) : sk.desc; }
/** Stat row {label, value} in the current language (numbers unchanged). */
export function rowText(row) { return isThai() ? { label: statLabelTh(row.label), value: statValueTh(row.value) } : { label: row.label, value: row.value }; }
/** Skill name; Thai mode: the Thai name + the small English original beside it (when they differ). */
function nameLine(ctx, sk, x, y, size, maxW, opts, enSize, enDy) {
  const nm = skillName(sk);
  opts.draw(nm, x, y, Object.assign({ maxWidth: maxW }, opts.o));
  if (!isThai() || nm === sk.name) return;
  const nw = Math.min(measure(ctx, nm, size, opts.o.font || 'display', opts.o.weight), maxW);
  const room = maxW - nw - 14;
  if (room > 60) text(ctx, sk.name, x + nw + 14, y + enDy, { size: enSize, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: room });
}
export function wrapT(ctx, str, size, w) {
  if (!isThai()) return wrap(ctx, str, size, w);
  const s = String(str || '').replace(/(\d) (วิ\.|วินาที|px)/g, '$1' + String.fromCharCode(160) + '$2');   // keep "0.5 วิ." / "300 px" on one line
  // break between Thai WORDS everywhere (not only inside over-long runs), so a line never ends early
  const lines = [];
  let cur = '';
  for (const chunk of s.split(' ')) {
    if (!chunk) continue;
    thaiSegs(chunk).forEach((sg, i) => {
      const tryS = cur ? cur + (i === 0 ? ' ' : '') + sg : sg;
      if (cur && measure(ctx, tryS, size, 'body', 700) > w) { lines.push(cur); cur = sg; } else cur = tryS;
    });
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : wrapLines(ctx, s, size, w).filter((l) => l !== '');
}
let segTh = null;
const TH_WORDS = 'ดาเมจ|คูลดาวน์|อัลติเมต|มอนสเตอร์|คริติคอล|สตัน|บอส|บัฟ|อีลีท|วาร์ป|เลเวล|อัปเกรด|ชาร์จ|คอมโบ|แจ็กพอต';
const TH_KEEP = new RegExp(`(${TH_WORDS})`), TH_KEEP_ONE = new RegExp(`^(?:${TH_WORDS})$`);
function thaiSegs(word) {
  if (!/[\u0E00-\u0E7F]/.test(word)) return [word];
  if (segTh === null) { try { segTh = new Intl.Segmenter('th', { granularity: 'word' }); } catch (e) { segTh = false; } }
  if (!segTh) return [word];
  const out = [];
  // game loanwords the dictionary segmenter splits ("ดา|เมจ") stay whole
  const segs = word.split(TH_KEEP).filter(Boolean).flatMap((pc) => (TH_KEEP_ONE.test(pc) ? [pc] : Array.from(segTh.segment(pc), (x) => x.segment)));
  for (const t of segs) {
    // marks / closing punctuation / units glued by NBSP never start a piece
    if (out.length && (/^[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(t) || /^[!?.,:;~)\]…ๆฯ%°\u00A0]/.test(t) || /\u00A0$/.test(out[out.length - 1]) || /^[(\[]+$/.test(out[out.length - 1]))) out[out.length - 1] += t;
    else out.push(t);
  }
  return out.length ? out : [word];
}

// ------------------------------------------------------------------ small drawing helpers
function wrap(ctx, str, size, w, font = 'body', weight = 700) {
  const lines = [];
  let cur = '';
  for (const wd of wordsOf(ctx, String(str || ''), size, w, font, weight)) {
    const t = cur ? cur + ' ' + wd : wd;
    if (measure(ctx, t, size, font, weight) > w && cur) { lines.push(cur); cur = wd; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}
function clipLines(ctx, lines, n, size, w) {
  if (lines.length <= n) return lines;
  const out = lines.slice(0, n);
  let last = out[n - 1] + '…';
  while (last.length > 2 && measure(ctx, last, size, 'body', 700) > w) last = last.slice(0, -2) + '…';
  out[n - 1] = last;
  return out;
}
/** Type tag pill (Attack / Skill / Ultimate / Passive). Returns its width. */
export function typeTag(ctx, type, x, y, size = 18) {
  const lab = U(type.label).toUpperCase();
  const w = measure(ctx, lab, size, 'body', 800) + size * 1.3, h = size * 1.6;
  ctx.fillStyle = type.color; roundRect(ctx, x, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(26,13,6,0.55)'; ctx.stroke();
  text(ctx, lab, x + w / 2, y + 1, { size, font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
  return w;
}
/** Key binding tokens of a skill slot (device-aware), [] for passives. */
export function skillKeys(slot) {
  const act = { basic: 'attack', skill: 'skill', ult: 'ult' }[slot];
  return act ? [anyTok(act)] : [];
}
/** Skill icon: the hero's painted skill / ult icon, else a clean glyph medallion in the type colour. */
export function skillIcon(ctx, heroId, sk, x, y, size, t = 0, opts = {}) {
  const hero = heroInfo(heroId), F = hero.fx || {}, col = sk.type.color;
  ctx.save();
  const r = size / 2;
  const g = ctx.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, rgba(F.core || '#fff8e0', 0.95)); g.addColorStop(0.55, rgba(F.main || col, 0.9)); g.addColorStop(1, rgba(F.dark || col, 1));
  ctx.fillStyle = g; roundRect(ctx, x - r, y - r, size, size, size * 0.2); ctx.fill();
  const pet = sk.slot === 'trait' ? petOf(heroId) : null;   // a pet hero's passive IS the pet (user 2026-10-24: Yu Jin's passive = Golden Wolf): draw the pet
  if (pet && pet.art && assets.has(pet.art)) {
    ctx.save(); roundRect(ctx, x - r, y - r, size, size, size * 0.2); ctx.clip();
    ctx.fillStyle = 'rgba(30,20,12,0.55)'; ctx.fillRect(x - r, y - r, size, size);
    drawSprite(ctx, pet.art, x, y + r * 0.85, { h: size * 0.82 });
    ctx.restore();
  } else if (sk.icon && assets.has(sk.icon)) {
    ctx.save(); roundRect(ctx, x - r, y - r, size, size, size * 0.2); ctx.clip();
    iconImg(ctx, sk.icon, x, y, size * 1.02);
    ctx.restore();
  } else {
    const gk = sk.slot === 'basic' ? ({ magic: 'star', ranged: 'feather' }[hero.attackType] || 'sword') : sk.type.glyph;
    // a pale fx palette (Brynn's feather-white) would hide a white glyph: draw it in the dark tone instead
    const [mr, mg, mb] = parseColor(F.main || col), pale = (0.299 * mr + 0.587 * mg + 0.114 * mb) / 255 > 0.78;
    const gc = pale ? (F.dark || '#5a3a1c') : '#fff8e0';
    glyph(ctx, gk, x, y, size * 0.5, gc, rgba(gc, 0.92));
  }
  ctx.lineWidth = Math.max(3, size * 0.05); ctx.strokeStyle = opts.sel ? '#ffd23f' : '#2a1408';
  roundRect(ctx, x - r, y - r, size, size, size * 0.2); ctx.stroke();
  if (sk.slot === 'ult') { ctx.lineWidth = 2; ctx.strokeStyle = rgba('#ffe27a', 0.6 + 0.3 * Math.sin(t * 3)); roundRect(ctx, x - r + 5, y - r + 5, size - 10, size - 10, size * 0.16); ctx.stroke(); }
  ctx.restore();
}
/** Level pill "Lv 2/5". */
function lvPill(ctx, lv, x, y, size = 20, max = SKILL_UPGRADE.maxLv) {
  const s = `Lv ${lv}/${max}`, w = measure(ctx, s, size, 'display') + size * 1.2, h = size * 1.6;
  ctx.fillStyle = lv >= max ? '#b8860b' : '#6a4a9a'; roundRect(ctx, x - w, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  text(ctx, s, x - w / 2, y + 1, { size, color: '#fff8e0', sw: 0 });
  return w;
}
/** UPGRADE button (live) or the locked "Coming soon" one. Returns the rect. */
export function upgradeButton(ctx, r, sel, t, state) {
  if (state === 'passive') {   // not a button: a soft "always on" badge
    ctx.save();
    ctx.setLineDash([8, 6]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(47,106,44,0.6)'; roundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2); ctx.stroke(); ctx.setLineDash([]);
    glyph(ctx, 'sun', r.x + 30, r.y + r.h / 2, 26, '#2f8a4a');
    text(ctx, U('Always on'), r.x + 30 + (r.w - 30) / 2, r.y + r.h / 2 + 1, { size: 22, font: 'body', weight: 800, color: '#2f6a2c', sw: 0 });
    ctx.restore();
    return r;
  }
  if (state === 'soon' || state === 'max') {
    const label = U(state === 'soon' ? 'Coming soon' : 'MAX LEVEL');
    ctx.save();
    ctx.fillStyle = state === 'max' ? 'rgba(184,134,11,0.85)' : 'rgba(70,58,50,0.88)'; roundRect(ctx, r.x, r.y, r.w, r.h, r.h / 2); ctx.fill();
    ctx.lineWidth = sel ? 4 : 2.5; ctx.strokeStyle = sel ? '#ffd23f' : '#1a0d06'; ctx.stroke();
    if (state === 'soon') {
      lockGlyph(ctx, r.x + 28, r.y + r.h / 2, r.h * 0.42, '#d8c8b0');
      text(ctx, label, r.x + 28 + (r.w - 28) / 2, r.y + r.h / 2 + 1, { size: Math.min(24, r.h * 0.42), color: '#e8dcc8', stroke: '#1a0d06', sw: 3, maxWidth: r.w - 64 });
    } else text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: Math.min(24, r.h * 0.42), color: '#fff8e0', stroke: '#1a0d06', sw: 3, maxWidth: r.w - 20 });
    ctx.restore();
    return r;
  }
  return pillButton(ctx, U('UPGRADE'), r.x, r.y, r.w, r.h, { sel, color: state === 'ok' ? '#2e9447' : '#8a6a3a', size: Math.min(28, r.h * 0.48) });
}
/** Small padlock. */
export function lockGlyph(ctx, x, y, s, color) {
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, s * 0.14);
  ctx.beginPath(); ctx.arc(x, y - s * 0.12, s * 0.28, Math.PI, 0); ctx.stroke();
  roundRect(ctx, x - s * 0.4, y - s * 0.12, s * 0.8, s * 0.6, s * 0.1); ctx.fill();
  ctx.fillStyle = '#2a1a0e'; ctx.beginPath(); ctx.arc(x, y + s * 0.14, s * 0.08, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
/** Upgrade state of a skill: 'passive' | 'soon' | 'max' | 'ok' | 'short' (can't afford). */
export function upState(p, heroId, sk) {
  if (sk.slot === 'trait') return 'passive';
  if (!skillUpgradesOn()) return 'soon';
  const c = canUpgradeSkill(p, heroId, sk.slot);
  return c.ok ? 'ok' : c.why === 'max' ? 'max' : 'short';
}

// ------------------------------------------------------------------ tabs
export function renderTabs(ctx, scene) {
  for (const k of TAB_ORDER) {
    const r = TABS[k], on = scene.tab === k, u = scene.ui.find((x) => x.id === 'tab' && x.k === k);
    const foc = (u && scene.isFocus(u)) || (!scene.modal() && scene.ptr.in(r));
    ctx.save();
    if (on) glow(ctx, r.x + r.w / 2, r.y + r.h, 120, '#ffd23f', 0.18);
    ctx.fillStyle = on ? '#efe2c4' : 'rgba(40,26,16,0.88)';
    roundRect(ctx, r.x, r.y, r.w, r.h + (on ? 10 : 0), 14); ctx.fill();
    ctx.lineWidth = foc ? 4 : 2.5; ctx.strokeStyle = foc ? '#ffd23f' : on ? '#7a5230' : 'rgba(200,170,120,0.5)'; ctx.stroke();
    glyph(ctx, TAB_LOOK[k][1], r.x + 32, r.y + r.h / 2, 24, on ? '#7a4a1a' : '#c8b088');
    text(ctx, TAB_LOOK[k][0], r.x + r.w / 2 + 14, r.y + r.h / 2 + 2, { size: 26, font: 'body', weight: 800, color: on ? '#5a3a1c' : '#e6d4ab', stroke: on ? '#fff8e6' : '#120a08', sw: on ? 0 : 3 });
    ctx.restore();
  }
}

// ------------------------------------------------------------------ skills tab (inside the sheet rect R)
export function renderSkillsTab(ctx, scene, R) {
  const t = scene.t, p = scene.p, id = scene.heroId(), h = heroData(p, id), skills = heroSkills(id), on = skillUpgradesOn();
  panel(ctx, R.x, R.y, R.w, R.h, 'parchment', { seed: 43 });
  // header: rule + SK / Gold / Ink owned
  const pill = (label, x, color, ic) => {
    const w = measure(ctx, label, 22, 'display') + 30 + (ic ? 30 : 0);
    ctx.fillStyle = color; roundRect(ctx, x - w, R.y + 28, w, 34, 17); ctx.fill();
    if (ic) iconImg(ctx, ic, x - w + 24, R.y + 45, 28, 'sun', '#ffd23f');
    text(ctx, label, x - w / 2 + (ic ? 14 : 0), R.y + 46, { size: 22, color: '#fff8e0', sw: 0 });
    return w;
  };
  let x = R.x + R.w - 30;
  x -= pill(`${countOf(p, 'magic_ink')}`, x, '#3a4a8a', 'items/magic_ink') + 10;
  x -= pill(`${p.gold || 0}`, x, '#8a6a1a', 'items/gold_coin') + 10;
  pill(`SK ${h.sk}`, x, '#6a4a9a');
  sectionRule(ctx, U('Skills'), R.x + 30, R.y + 44, Math.max(120, x - R.x - 200));
  const itemSk = itemSkillsOf(p, id), rects = skillRects(R, itemSk.length);
  skills.forEach((sk, i) => {
    const rc = rects[i], r = rc.row;
    const uCard = scene.ui.find((u) => u.id === 'skill' && u.i === i), uUp = scene.ui.find((u) => u.id === 'skup' && u.i === i);
    const focC = (uCard && scene.isFocus(uCard)) || (!scene.modal() && scene.ptr.in(rc.card));
    const focU = (uUp && scene.isFocus(uUp)) || (!scene.modal() && scene.ptr.in(rc.up));
    ctx.fillStyle = focC ? 'rgba(255,236,190,0.75)' : i % 2 ? 'rgba(90,58,28,0.06)' : 'rgba(90,58,28,0.11)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
    ctx.lineWidth = focC ? 4 : 2; ctx.strokeStyle = focC ? '#ffd23f' : 'rgba(90,58,28,0.3)'; ctx.stroke();
    if (focC) glow(ctx, r.x + 80, r.y + r.h / 2, 120, sk.type.color, 0.18);
    const isz = Math.min(118, r.h - 20), ix = r.x + 18 + 59, iy = r.y + r.h / 2;
    skillIcon(ctx, id, sk, ix, iy + (focC ? Math.sin(t * 5) * 2 : 0), isz, t, { sel: focC });
    const nx = r.x + 160;
    nameLine(ctx, sk, nx, r.y + 32, 32, rc.card.w - 170 - (focC && isThai() ? 130 : 0), { draw: (s0, x0, y0, o) => text(ctx, s0, x0, y0, o), o: { size: 32, color: INK, stroke: '#fff8e6', sw: 3, align: 'left' } }, 17, 3);
    let tx = nx + typeTag(ctx, sk.type, nx, r.y + 70, 17) + 12;
    const keys = skillKeys(sk.slot);
    if (keys.length) { drawKeys(ctx, keys, tx, r.y + 70, 22); tx += keysWidth(ctx, keys, 22) + 10; }
    else { text(ctx, U('always active'), tx, r.y + 71, { size: 17, font: 'body', weight: 800, italic: true, color: '#2f6a2c', sw: 0, align: 'left' }); }
    if (sk.slot === 'skill') text(ctx, U('{n} s cooldown', { n: (sk.cd * lvMul('skill', skillLv(p, id, 'skill'), 'cd')).toFixed(1).replace(/\.0$/, '') }), tx + 6, r.y + 71, { size: 17, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    if (sk.slot === 'ult') text(ctx, U('charges by dealing damage'), tx + 6, r.y + 71, { size: 17, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
    const dw = rc.card.w - 176;
    clipLines(ctx, wrapT(ctx, skillDesc(sk), 18, dw), 2, 18, dw).forEach((l, j) => text(ctx, l, nx, r.y + 104 + j * 24, { size: 18, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left' }));
    // right column: level + upgrade
    const rx = r.x + r.w - 18;
    if (sk.slot !== 'trait') lvPill(ctx, skillLv(p, id, sk.slot), rx, r.y + 40, 20);
    const st = upState(p, id, sk);
    upgradeButton(ctx, rc.up, focU, t, st);
    if (focC) { ctx.save(); ctx.globalAlpha = 0.85; text(ctx, U('Details ›'), rc.card.x + rc.card.w - 8, r.y + 32, { size: 18, font: 'body', weight: 800, color: '#8a5a0a', sw: 0, align: 'right' }); ctx.restore(); }
  });
  // ITEM SKILLS (user 2026-11-07): one row per worn piece that carries a skill (today the Hunt Book relics, data/relic_skills.js)
  itemSk.forEach((S, k) => drawItemSkill(ctx, S, rects[4 + k].row, t));
  if (itemSk.length) return;   // no room for the footer note: the rows took it
  // footer: how upgrades will work
  const fy = R.y + R.h - 64;
  ctx.fillStyle = on ? 'rgba(46,148,71,0.12)' : 'rgba(106,74,154,0.12)'; roundRect(ctx, R.x + 24, fy - 30, R.w - 48, 76, 14); ctx.fill();
  if (!on) lockGlyph(ctx, R.x + 56, fy + 8, 34, '#6a4a9a');
  else glyph(ctx, 'plus', R.x + 56, fy + 8, 30, '#2e9447');
  const c2 = upgradeCostFor('skill', 1);
  text(ctx, U(on ? 'Skill upgrades: spend SK, Gold and Magic Ink to raise a skill up to Lv 5.' : 'SKILL UPGRADES — COMING SOON'), R.x + 84, fy - 6, { size: on ? 20 : 22, font: on ? 'body' : 'display', weight: 800, color: on ? '#1e6a2e' : '#4a2a7a', sw: 0, align: 'left', maxWidth: R.w - 130 });
  text(ctx, U('Each level: Attack +6% dmg · Skill +8% dmg, -4% cooldown · Ultimate +8% dmg. Lv 2 costs {sk} SK + {gold} Gold + {n} {mat}.', { sk: c2.sk, gold: c2.gold, n: c2.n, mat: U(MATERIALS[c2.mat].name) }), R.x + 84, fy + 24, { size: 17, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: R.w - 130 });
}

// ------------------------------------------------------------------ detail panel
export function renderDetail(ctx, scene) {
  const d = scene.det, t = scene.t, p = scene.p, id = scene.heroId(), hero = heroInfo(id), skills = heroSkills(id), sk = skills[d.i];
  if (!sk) return;
  const lv = sk.slot === 'trait' ? 1 : skillLv(p, id, sk.slot), RR = detailRects();
  ctx.fillStyle = 'rgba(6,3,8,0.7)'; ctx.fillRect(0, 0, W, H);
  const k = easeOutBack(clamp(d.t / 0.25, 0, 1));
  const sx = d.shake > 0 ? Math.sin(t * 60) * 8 * d.shake : 0;
  ctx.save(); ctx.translate(W / 2 + sx, DET.y + DET.h / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -(DET.y + DET.h / 2));
  panel(ctx, DET.x, DET.y, DET.w, DET.h, 'parchment', { seed: 45 });
  // header
  skillIcon(ctx, id, sk, DET.x + 90, DET.y + 76, 100, t);
  nameLine(ctx, sk, DET.x + 160, DET.y + 58, 46, 760, { draw: (s0, x0, y0, o) => ink(ctx, s0, x0, y0, 46, o), o: { font: 'display', weight: 400, color: '#5a3a1c', align: 'left' } }, 22, 6);
  let hx = DET.x + 162;
  hx += typeTag(ctx, sk.type, hx, DET.y + 108, 19) + 14;
  const keys = skillKeys(sk.slot);
  if (keys.length) { drawKeys(ctx, keys, hx, DET.y + 108, 24); hx += keysWidth(ctx, keys, 24) + 14; }
  text(ctx, `${hero.name} · ${isThai() ? T(hero.title) : hero.title}`, hx, DET.y + 109, { size: 21, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: 520 });
  if (sk.slot !== 'trait') lvPill(ctx, lv, DET.x + DET.w - 112, DET.y + 44, 24);
  const closeHot = scene.ptr.in(RR.close);
  backButton(ctx, RR.close.x + 30, RR.close.y + 30, 28, closeHot);
  // live preview stage + prev / next
  drawSkillPreview(ctx, scene, id, sk, RR.stage, d.pt, lvMul(sk.slot, lv, 'dmg'));
  for (const [key, label] of [['prev', '‹  Prev'], ['next', 'Next  ›']]) pillButton(ctx, U(label), RR[key].x, RR[key].y, RR[key].w, RR[key].h, { sel: scene.ptr.in(RR[key]), color: '#6a4a2a', size: 24 });
  text(ctx, `${d.i + 1} / ${skills.length}`, RR.stage.x + RR.stage.w / 2, RR.prev.y + RR.prev.h / 2, { size: 24, color: INK_SOFT, sw: 0 });
  // right column: description + numbers
  const cx = DET.x + 770, cw = DET.w - 770 - 50;
  let y = DET.y + 168;
  let ds = 23, dlh = 31, dl;
  if (isThai()) {   // Thai runs longer: shrink the font (down to 17) before clipping, up to 5 lines
    for (ds of [23, 21, 19, 17]) { dl = wrapT(ctx, skillDesc(sk), ds, cw); if (dl.length <= 5) break; }
    dl = clipLines(ctx, dl, 5, ds, cw); dlh = Math.round(ds * 1.4);
  } else dl = clipLines(ctx, wrap(ctx, sk.desc, 23, cw), 4, 23, cw);
  dl.forEach((l, j) => text(ctx, l, cx, y + j * dlh, { size: ds, font: 'body', weight: 700, color: INK, sw: 0, align: 'left' }));
  y += Math.max(1, dl.length) * dlh + 22;
  sectionRule(ctx, sk.slot === 'trait' ? U('Numbers') : U('Numbers at Lv {lv}', { lv }), cx, y, cw, 24);
  y += 26;
  const rows = skillRows(sk, lv);
  const upY = DET.y + DET.h - 250;   // the upgrade box starts here
  if (!rows.length) text(ctx, U('No numbers: this effect is always on.'), cx, y + 26, { size: 20, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left' });
  const cols = 2, perCol = Math.ceil(rows.length / cols), rh = Math.min(38, Math.floor((upY - 14 - y) / Math.max(1, perCol)));
  const colW = (cw - 20) / cols, fs = Math.max(15, Math.min(21, rh * 0.56));
  rows.forEach((row, j) => {
    const c = Math.floor(j / perCol), rI = j % perCol, x0 = cx + c * (colW + 20), y0 = y + rI * rh;
    if (rI % 2 === 0) { ctx.fillStyle = 'rgba(90,58,28,0.08)'; ctx.fillRect(x0, y0, colW, rh); }
    const rt = rowText(row);
    text(ctx, rt.label, x0 + 10, y0 + rh / 2 + 1, { size: fs, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: colW * 0.58 });
    text(ctx, rt.value, x0 + colW - 10, y0 + rh / 2 + 1, { size: fs + 2, color: row.dmg ? '#a0301a' : INK, sw: 0, align: 'right', maxWidth: colW * 0.42 });
  });
  // upgrade box
  ctx.fillStyle = 'rgba(90,58,28,0.1)'; roundRect(ctx, cx - 10, upY, cw + 20, DET.y + DET.h - 30 - upY, 16); ctx.fill();
  sectionRule(ctx, U('Upgrade'), cx + 6, upY + 30, cw - 12, 24);
  const st = upState(p, id, sk);
  if (sk.slot === 'trait') {
    text(ctx, U('Passive traits are always active and cannot be upgraded.'), cx + 8, upY + 76, { size: 21, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: cw - 20 });
  } else {
    const max = SKILL_UPGRADE.maxLv, nxt = Math.min(max, lv + 1);
    const lines = bonusLines(sk.slot);
    const at = (L2) => lines.map((l) => l.replace(/^([+-])(\d+)/, (m0, s0, n0) => s0 + n0 * (L2 - 1))).map((l) => (isThai() ? bonusLineTh(l) : l)).join(', ');
    const head = lv >= max ? U('Lv {lv} reached: {lines}', { lv: max, lines: at(max) }) : U('Lv {lv}: {lines}', { lv: nxt, lines: at(nxt) });
    text(ctx, head, cx + 8, upY + 70, { size: 23, color: '#2f6a2c', sw: 0, align: 'left', maxWidth: cw - 320 });
    // next-level main number preview (damage)
    const dk = Object.keys(sk.stats).find((kk) => DMG_KEY.test(kk) && !(sk.stats[kk] < 1));
    if (dk && lv < max) {
      const one = { ...sk, stats: { [dk]: sk.stats[dk] } }, pick = (L2) => skillRows(one, L2).find((rw) => rw.key === dk);
      const a = pick(lv), b = pick(nxt);
      if (a && b) {
        const ta = rowText(a), s1 = `${ta.label}: ${ta.value}`, w1 = measure(ctx, s1, 20, 'body', 800);
        text(ctx, s1, cx + 8, upY + 104, { size: 20, font: 'body', weight: 800, color: INK, sw: 0, align: 'left' });
        chevron(ctx, cx + 8 + w1 + 22, upY + 104, 9, 'right', '#2f6a2c');
        text(ctx, rowText(b).value, cx + 8 + w1 + 40, upY + 104, { size: 22, color: '#2f6a2c', sw: 0, align: 'left' });
      }
    }
    const cost = upgradeCostFor(sk.slot, lv);
    if (cost) {
      const h = heroData(p, id);
      let x = cx + 8;
      const yC = upY + 146;
      const part = (label, okk, ic) => {
        if (ic) { iconImg(ctx, ic, x + 14, yC, 30, 'star', '#6a4a9a'); x += 32; }
        text(ctx, label, x, yC + 1, { size: 21, font: 'body', weight: 800, color: okk ? INK : '#c2361c', sw: 0, align: 'left' });
        x += measure(ctx, label, 21, 'body', 800) + 22;
      };
      text(ctx, U('Cost:'), x, yC + 1, { size: 21, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' }); x += isThai() ? measure(ctx, U('Cost:'), 21, 'body', 800) + 14 : 66;
      part(`${cost.sk} SK`, h.sk >= cost.sk);
      part(`${cost.gold}`, (p.gold || 0) >= cost.gold, 'items/gold_coin');
      part(isThai() ? `${U(MATERIALS[cost.mat].name)} ${cost.n} (${countOf(p, cost.mat)})` : `${cost.n} ${MATERIALS[cost.mat].name} (${countOf(p, cost.mat)})`, countOf(p, cost.mat) >= cost.n, 'items/' + cost.mat);
    }
    if (st === 'soon') text(ctx, U('Skill upgrades are coming soon — keep your SK!'), cx + 8, upY + 190, { size: 18, font: 'body', weight: 800, italic: true, color: '#6a4a9a', sw: 0, align: 'left', maxWidth: cw - 320 });
  }
  if (sk.slot !== 'trait') upgradeButton(ctx, RR.up, scene.ptr.in(RR.up) || d.focusUp, t, st);
  ctx.restore();
}

// ------------------------------------------------------------------ live preview
const PERIOD = { basic: 1.7, skill: 2.8, ult: 3.6, trait: 2.4 };
const ACTION = { basic: 'attack', skill: 'skill', ult: 'ult', trait: 'attack' };
/** Effect style of a skill from its numbers (see header). */
export function previewStyle(hero, sk) {
  const s = sk.stats || {}, slot = sk.slot;
  if (slot === 'trait') return 'aura';
  if (slot === 'basic') return hero.attackType === 'melee' ? 'slash' : 'bolt';
  if (s.dist) return 'dash';
  if (slot === 'ult' && s.count && (s.area || s.r)) return 'rain';
  if ((s.width || s.len) && (s.range || s.len)) return 'wave';
  if (s.r && (s.reach || s.area || (slot === 'ult' && hero.ultTarget))) return 'burst';
  if (s.heal || s.hps) return 'nova';
  if (s.r) return 'nova';
  if (slot === 'ult' && (s.aspd || (s.dmg > 0 && s.dmg < 1) || s.buff)) return 'buff';
  if (s.speed || s.range) return 'bolt';
  return hero.attackType === 'melee' ? 'slash' : 'bolt';
}
/** Main damage number shown on the dummy (already x level multiplier); null when the skill does no direct damage. */
function mainDamage(sk, mul) {
  const s = sk.stats || {};
  for (const k of ['dmg', 'slamDmg', 'blastDmg', 'slashDmg', 'tickDmg', 'boltDmg', 'burstDmg', 'stakeDmg', 'dartDmg', 'spinDmg', 'flareDmg', 'mirageDmg', 'finaleDmg']) {
    if (typeof s[k] === 'number' && s[k] >= 1) return Math.round(s[k] * mul);
  }
  return null;
}

/**
 * Draw the looping preview of `sk` inside box B at preview time pt (s since the panel / skill opened).
 * Hero on the left performing the move (real anim frames via drawActor), a training dummy on the right.
 */
export function drawSkillPreview(ctx, scene, heroId, sk, B, pt, mul = 1) {
  const hero = heroInfo(heroId), F = hero.fx || {}, main = F.main || '#ffd23f', core = F.core || '#ffffff', alt = F.alt || main;
  const style = previewStyle(hero, sk), P = PERIOD[sk.slot], loop = Math.floor(pt / P), ph = pt - loop * P;
  const W0 = (hero.windup && hero.windup[sk.slot]) || 0.12, wind = Math.max(0.18, W0 * 1.6), hold = sk.slot === 'ult' ? 0.7 : 0.45;
  const t0 = 0.55, strike = t0 + wind;           // action starts at t0, fires at `strike`
  const inAct = sk.slot !== 'trait' && ph >= t0 && ph < strike + hold;
  const floorY = B.y + B.h - 78, hx0 = B.x + 170, dx = B.x + B.w - 150;
  const hh = Math.min(300, B.h * 0.56) * heroDrawScale(heroId);
  ctx.save();
  roundRect(ctx, B.x, B.y, B.w, B.h, 22); ctx.clip();
  // stage background
  const g = ctx.createLinearGradient(0, B.y, 0, B.y + B.h);
  g.addColorStop(0, '#1a1226'); g.addColorStop(0.62, '#2a1c2e'); g.addColorStop(0.63, '#3a2a22'); g.addColorStop(1, '#22160f');
  ctx.fillStyle = g; ctx.fillRect(B.x, B.y, B.w, B.h);
  glow(ctx, B.x + B.w / 2, floorY - 120, 420, hero.lightColor || main, 0.12);
  ctx.strokeStyle = 'rgba(255,220,160,0.08)'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) { const yy = floorY + 8 + i * i * 2.4; ctx.beginPath(); ctx.moveTo(B.x, yy); ctx.lineTo(B.x + B.w, yy); ctx.stroke(); }
  // hero position (dash / lunge)
  let hx = hx0;
  const ta = ph - strike;
  if (style === 'dash' && ta >= -0.05 && ta < 0.9) hx = hx0 + (dx - 130 - hx0) * easeOutCubic(clamp((ta + 0.05) / 0.25, 0, 1)) * (ta < 0.55 ? 1 : 1 - easeOutCubic(clamp((ta - 0.55) / 0.35, 0, 1)));
  else if (style === 'slash' && ta >= -wind && ta < 0.8) hx = hx0 + 150 * (ta < 0.25 ? easeOutCubic(clamp((ta + wind) / (wind + 0.12), 0, 1)) : 1 - easeOutCubic(clamp((ta - 0.25) / 0.55, 0, 1)));
  // hits of this loop: [{t, n}] (time after strike, damage text)
  const dmg = mainDamage(sk, mul);
  const hits = [];
  if (style === 'slash') hits.push(0.04);
  else if (style === 'bolt') hits.push(0.24);
  else if (style === 'dash') hits.push(0.2);
  else if (style === 'wave') hits.push(0.28);
  else if (style === 'burst') hits.push(0.42);
  else if (style === 'nova') hits.push(0.18);
  else if (style === 'rain') for (let i = 0; i < 6; i++) hits.push(0.35 + i * 0.22);
  else if (style === 'buff') hits.push(0.5, 0.9, 1.3);
  // particles on hit (once per loop)
  const parts = scene.prevParts, mem = scene._prevMem || (scene._prevMem = {});
  const key = `${heroId}:${sk.slot}:${loop}`;
  if (mem.key !== key) { mem.key = key; mem.done = 0; }
  hits.forEach((ht, j) => {
    if (ta >= ht && !(mem.done & (1 << j))) {
      mem.done |= 1 << j;
      if (parts) { parts.burst('hit', dx, floorY - 90, 10, {}); parts.burst('spark', dx, floorY - 90, 8, { color: main }); if (style === 'burst' || style === 'rain') parts.burst('dust', dx, floorY, 6, { r: 30 }); }
    }
  });
  const lastHit = hits.filter((ht) => ta >= ht).pop();
  const hitAge = lastHit != null ? ta - lastHit : 9;
  // dummy
  const wob = hitAge < 0.6 ? Math.sin(hitAge * 30) * 0.12 * (1 - hitAge / 0.6) : 0;
  drawShadow(ctx, dx, floorY, 54, 14, 0.5);
  ctx.save(); ctx.translate(dx, floorY); ctx.rotate(wob);
  if (assets.has('props/training_dummy')) drawSprite(ctx, 'props/training_dummy', 0, 0, { h: 210, flash: hitAge < 0.12 ? 0.7 : 0 });
  else { ctx.fillStyle = '#8a5a2a'; ctx.fillRect(-8, -200, 16, 200); ctx.fillStyle = '#c8a070'; roundRect(ctx, -40, -190, 80, 110, 30); ctx.fill(); }
  ctx.restore();
  // effects behind the hero
  const L = (a) => clamp(a, 0, 1);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (style === 'aura' || (style === 'buff' && ta >= 0 && ta < 2.2)) {
    const pulse = (pt * 0.9) % 1;
    for (let i = 0; i < 2; i++) {
      const q = (pulse + i * 0.5) % 1;
      ctx.strokeStyle = rgba(style === 'aura' ? alt : main, 0.55 * (1 - q)); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(hx, floorY, 60 + q * 120, 18 + q * 36, 0, 0, Math.PI * 2); ctx.stroke();
    }
    glow(ctx, hx, floorY - hh * 0.5, 170, style === 'aura' ? alt : main, 0.25 + 0.08 * Math.sin(pt * 4));
  }
  if (style === 'nova' && ta >= 0 && ta < 0.8) {
    const q = L(ta / 0.6), rr = 40 + q * (dx - hx0 + 40);
    ctx.strokeStyle = rgba(main, 0.8 * (1 - q)); ctx.lineWidth = 14 * (1 - q) + 3;
    ctx.beginPath(); ctx.ellipse(hx, floorY - 20, rr, rr * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
    glow(ctx, hx, floorY - 60, rr * 0.8, alt, 0.3 * (1 - q));
  }
  if (style === 'burst' && ta >= -0.1 && ta < 1.1) {
    if (ta < 0.42) { const q = L((ta + 0.1) / 0.52); ctx.strokeStyle = rgba(main, 0.35 + 0.4 * q); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(dx, floorY, 110, 34, 0, 0, Math.PI * 2); ctx.stroke(); }
    else { const q = L((ta - 0.42) / 0.6); glow(ctx, dx, floorY - 70, 180 * (0.5 + q), main, 0.75 * (1 - q)); glow(ctx, dx, floorY - 70, 90, core, 0.8 * (1 - q)); ctx.strokeStyle = rgba(alt, 0.8 * (1 - q)); ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(dx, floorY, 60 + q * 120, 20 + q * 36, 0, 0, Math.PI * 2); ctx.stroke(); }
  }
  if (style === 'rain' && ta >= 0 && ta < 1.9) {
    for (let i = 0; i < 6; i++) {
      const ht = 0.35 + i * 0.22, a = ta - (ht - 0.35);
      const ox = ((i * 73) % 7 - 3) * 32;
      if (a >= 0 && a < 0.35) { const q = a / 0.35, yy = B.y - 20 + (floorY - 60 - B.y + 20) * q; glow(ctx, dx + ox + (1 - q) * 60, yy, 40, main, 0.9); glow(ctx, dx + ox + (1 - q) * 60, yy, 16, core, 1); }
      else if (a >= 0.35 && a < 0.75) { const q = (a - 0.35) / 0.4; glow(ctx, dx + ox, floorY - 50, 90 * (0.6 + q), main, 0.7 * (1 - q)); }
    }
  }
  if (style === 'wave' && ta >= 0 && ta < 0.7) {
    const q = L(ta / 0.5), wx = hx0 + 60 + (B.x + B.w + 80 - hx0) * q;
    const grd = ctx.createLinearGradient(wx - 220, 0, wx, 0); grd.addColorStop(0, rgba(main, 0)); grd.addColorStop(1, rgba(main, 0.85));
    ctx.fillStyle = grd; ctx.beginPath(); ctx.ellipse(wx - 90, floorY - 80, 140, 56, 0, 0, Math.PI * 2); ctx.fill();
    glow(ctx, wx - 20, floorY - 80, 70, core, 0.9);
  }
  if (style === 'bolt' && ta >= 0 && ta < 0.24) {
    const q = ta / 0.24, mx = hx + 70, my = floorY - hh * 0.55, x1 = mx + (dx - mx) * q, y1 = my + (floorY - 90 - my) * q;
    ctx.strokeStyle = rgba(main, 0.6); ctx.lineWidth = sk.slot === 'basic' ? 6 : 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1 - (dx - mx) * 0.18, y1 - (floorY - 90 - my) * 0.18); ctx.lineTo(x1, y1); ctx.stroke();
    glow(ctx, x1, y1, sk.slot === 'basic' ? 34 : 60, main, 0.95); glow(ctx, x1, y1, 14, core, 1);
  }
  if (style === 'dash' && ta >= -0.05 && ta < 0.4) for (let i = 1; i <= 3; i++) glow(ctx, hx - i * 46, floorY - hh * 0.45, 60, alt, 0.25 / i);
  if (hitAge < 0.25) glow(ctx, dx, floorY - 90, 110, core, 0.7 * (1 - hitAge / 0.25));
  ctx.restore();
  // hero
  const action = ACTION[sk.slot];
  const Fr = inAct ? animFrame(heroId, action, 0, { u: actionU(action, { t: ph - t0, wind, hold }) }) : animFrame(heroId, 'idle', pt);
  drawShadow(ctx, hx, floorY, 60, 15, 0.5);
  drawActor(ctx, scene._prevRig || (scene._prevRig = {}), heroId, { F: Fr, action: Fr.action, now: pt, speed: 0 }, hx, floorY, { h: hh });
  // slash arc in front (drawn over the hero)
  if (style === 'slash' && ta >= -0.02 && ta < 0.22) {
    const q = L((ta + 0.02) / 0.24), arc = ((sk.stats.arc || 120) * Math.PI) / 180, R0 = 150;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(hx + 30, floorY - hh * 0.45);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = rgba(i ? main : core, (1 - q) * (i ? 0.5 : 0.9)); ctx.lineWidth = (i ? 26 : 9) * (1 - q * 0.5);
      ctx.beginPath(); ctx.arc(0, 0, R0 + i * 10, -arc / 2 + q * 0.4, -arc / 2 + arc * (0.35 + q * 0.65)); ctx.stroke();
    }
    ctx.restore();
  }
  if (parts) parts.render(ctx);
  // damage numbers on the dummy
  hits.forEach((ht) => {
    const a = ta - ht;
    if (a < 0 || a > 0.9 || dmg == null) return;
    const q = a / 0.9, s = 1 + 0.4 * (1 - L(a / 0.12));
    ctx.save(); ctx.globalAlpha = 1 - q * q;
    const j = hits.indexOf(ht);
    text(ctx, String(dmg), dx + 20 + ((j % 3) - 1) * 46, floorY - 230 - (j % 2) * 26 - q * 70, { size: 40 * s, color: mul > 1 ? '#9dff8a' : '#fff3c4', stroke: '#2a0a04', sw: 6 });
    ctx.restore();
  });
  if (style === 'buff' && ta >= 0 && ta < 1.6) { ctx.save(); ctx.globalAlpha = 1 - L((ta - 1) / 0.6); text(ctx, sk.stats.dmg > 0 && sk.stats.dmg < 1 ? U('+{n}% DMG', { n: Math.round(sk.stats.dmg * 100) }) : U('BUFF'), hx, floorY - hh - 30 - ta * 20, { size: 34, color: main, stroke: '#1a0a04', sw: 6 }); ctx.restore(); }
  ctx.restore();
  // frame + caption
  ctx.save();
  ctx.lineWidth = 5; ctx.strokeStyle = '#3a2412'; roundRect(ctx, B.x, B.y, B.w, B.h, 22); ctx.stroke();
  ctx.fillStyle = 'rgba(16,8,6,0.72)'; roundRect(ctx, B.x + 14, B.y + 14, 196, 36, 18); ctx.fill();
  ctx.fillStyle = Math.sin(pt * 6) > -0.3 ? '#ff4a3a' : '#7a2a1a'; ctx.beginPath(); ctx.arc(B.x + 34, B.y + 32, 7, 0, Math.PI * 2); ctx.fill();
  text(ctx, U('LIVE PREVIEW'), B.x + 120, B.y + 33, { size: 19, font: 'body', weight: 800, color: '#fff3c4', sw: 0 });
  if (dmg != null) text(ctx, mul > 1 ? U('x{m} damage', { m: mul.toFixed(2) }) : U('base damage'), B.x + B.w - 20, B.y + 33, { size: 18, font: 'body', weight: 800, color: mul > 1 ? '#9dff8a' : '#d8c8b0', stroke: '#120a08', sw: 3, align: 'right' });
  ctx.restore();
}

export { INK };

// ------------------------------------------------------------------ item skills (worn gear with a skill: the Hunt Book relics today)
/** -> [{...skill row, from (the piece's name)}] for every worn piece that carries a skill. A new kind of skill item only needs its row here. */
export function itemSkillsOf(p, heroId) {
  const out = [];
  try { for (const g of huntWorn(p, heroId)) { const S = relicSkillOf(g.id); if (S) out.push(Object.assign({ from: g.th || g.name || g.id }, S)); } } catch (e) { /* no hunt gear */ }
  return out;
}
function drawItemSkill(ctx, S, r, t) {
  ctx.fillStyle = 'rgba(255,214,110,0.16)'; roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#d8a23a'; ctx.stroke();
  const isz = Math.min(118, r.h - 20), ix = r.x + 18, iy = r.y + (r.h - isz) / 2;
  glow(ctx, ix + isz / 2, iy + isz / 2, isz * 0.8, S.c[0], 0.22 + Math.sin(t * 3) * 0.05);
  if (assets.has(S.icon)) { ctx.save(); roundRect(ctx, ix, iy, isz, isz, 16); ctx.clip(); ctx.drawImage(assets.img(S.icon), ix, iy, isz, isz); ctx.restore(); }
  ctx.save(); roundRect(ctx, ix, iy, isz, isz, 16); ctx.lineWidth = 4; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); roundRect(ctx, ix + 3, iy + 3, isz - 6, isz - 6, 13); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd23f'; ctx.stroke(); ctx.restore();
  const nx = r.x + 160;
  text(ctx, isThai() ? S.th : S.en, nx, r.y + 30, { size: 30, color: INK, stroke: '#fff8e6', sw: 3, align: 'left', maxWidth: r.w - 420 });
  const tag = isThai() ? 'สกิลไอเทม' : 'Item skill', tw = measure(ctx, tag, 16, 'body') + 26;
  ctx.fillStyle = '#b8781a'; roundRect(ctx, nx, r.y + 54, tw, 28, 14); ctx.fill();
  text(ctx, tag, nx + tw / 2, r.y + 69, { size: 16, font: 'body', weight: 900, color: '#fff8e0', sw: 0 });
  const cd = GAME_RULES.relicSkillCd || 30;
  text(ctx, isThai() ? 'ปล่อยเองทุก ' + cd + ' วิ' : 'casts itself every ' + cd + ' s', nx + tw + 12, r.y + 69, { size: 17, font: 'body', weight: 800, color: '#2f6a2c', sw: 0, align: 'left' });
  if (r.h >= 110) text(ctx, isThai() ? S.text : S.en, nx, r.y + 100, { size: 18, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: r.w - 400 });
  // right: the piece it comes from
  const fx = r.x + r.w - 18;
  text(ctx, isThai() ? 'จากไอเทม' : 'from', fx, r.y + 34, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
  text(ctx, S.from, fx, r.y + 62, { size: 20, font: 'body', weight: 900, color: '#8a4a0a', sw: 0, align: 'right', maxWidth: 220 });
}
