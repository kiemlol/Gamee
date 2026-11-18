// HUNT BOOK screen (หนังสือล่าอสูร, user 2026-11-01, design "แบบ 1 สมุดหนัง", docs/hunt_book/page_1.png). Art assets/img/ui/huntbook (assets/src/hunt_book/cut_kit.py), all text drawn here.
// TROPHY HALL (user 2026-11-03: "ให้รายละเอียดเยอะกว่านี้", design 2 "หอถ้วยรางวัล", docs/hunt_book/v2/form_2.png): the screen opens on one boss on the big stand, its 4 parts on the small stands, stats and moves on the wall plaques, relic + drops + minions + HUNT below. Arrows = next boss, tabs = rooms.
// INDEX (button รายชื่อ, the old open book): tabs + boss cells (a black silhouette until met), the hunter rank and the book's total buff on the left, bounties / Hall of Hunters on the right. A cell opens that boss in the hall.
// Hover / click for details; a click on a locked part spends Hunt Marks. Rules game/hunt_book.js, real numbers game/hunt_book_foes.js. params {back, hostDev}.
import { act } from '../game/acts.js';   // paid actions go through the server
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, roundRect, glow } from '../core/render.js';
import { createCanvas } from '../core/env.js';
import { Pointer } from './screens_ui.js';
import { wrapLines } from './hub_ui.js';
import { activeProfile } from '../game/profile.js';
import { seenOrder } from '../game/seen.js';
import { HB_TABS, HB_ROWS, HB_PART_BUFF, HB_SET_BUFF, HB_STAT_TH, HB_RANKS, hbRankColor, hbRankIdx, hbIcon, hbRowsOf, hbRelicId } from '../data/hunt_book.js';
import { relicSkillOf } from '../data/relic_skills.js';   // the relic's boss skill (2026-11-07)
import { ALL_ENEMIES } from '../data/enemies.js';
import { GAME_RULES } from '../data/config.js';
import { monsterDefense } from '../data/defense.js';
import { hbHuntedCount, hbOf, hbMet, hbHunted, hbKills, hbParts, hbHasPart, hbComplete, hbRank, hbBuffs, hbBuyPart, hbHuntLeft, hbHuntLimit, hbHuntUse, hbFoeMet, hbPartCost, hbPartPity, hbRelicPity, hbPetPity, hbBounties, hbReroll } from '../game/hunt_book.js';
import { PETS, petBonusText } from '../data/pets.js';
import { online, fetchBoard, reportHunterPts } from '../game/online.js';
import { heroHead } from './hub_ui.js';
import { miniPower } from '../game/mini_hunt.js';
import { hbFoes, hbBossDrops, hbMoves, hbTip, hbBossHp } from '../game/hunt_book_foes.js';
import { armyParty } from '../game/march.js';
import { partyLevel } from '../game/stats.js';
import { eventState, startHunt } from '../game/qilin_event.js';

// (user 2026-11-04: "ลบ icon บนซ้ายออกทั้งหมด ... ปุ่มบนขวารายชื่อ/ยศนักล่าลบทิ้ง แสดงผลเฉพาะ เงาของมินิบอส 24 ตัว เท่านั้น ด้านล่างของมันที่มีไอเทมและบริวาน ลบทิ้งออกให้หมด"): the page opens only on the minibosses: no tabs, no list button, no bottom case.
const MINI_TAB = HB_TABS.findIndex((t) => t.id === 'new');
const INK = '#4a2a14', INK_SOFT = '#7a5532', CREAM = '#fbf0d6', GOLD = '#f0cf85', GREEN = '#2f7a3c';
const UI = (n) => 'ui/huntbook/' + n;
const CELL_X = [275, 515, 755], CELL_Y = [290, 543], CELL_W = 232, CELL_H = 245;
const TAB_X = [235, 375, 515, 655, 795];
const PER = 6, CELL_ARROW = { y: 500, w: 40, h: 72, x: [108, 882] };   // a tab with more bosses than cells turns pages (the event tab)
const STANDS = [[353, 800], [550, 700], [1370, 700], [1563, 800]];   // the 4 small stands of hall_bg, where a part stands
// HUNT button (user 2026-11-05: "ถ้าเราเคยเจอบอสแล้ว ให้มีปุ่ม ออกล่า ขึ้น ให้เราสามารถไปสู้ได้ตลอดแต่เสียพลังงาน"): only for a boss already met, Stamina -1 (qilin_event.js startHunt).
const CLOSE = { x: 1860, y: 56, r: 40 }, HUNT = { x: 1544, y: 950, w: 330, h: 84 }, MOVES_PER = 6;
const mul = () => (GAME_RULES.huntBuffMul == null ? 1 : GAME_RULES.huntBuffMul);
const fmt = (v) => String(Math.round(v * 100) / 100);
const pct = (c) => (c >= 0.1 ? Math.round(c * 100) : Math.round(c * 1000) / 10 || '<0.1') + '%';
const STAT_TH = { hp: 'MaxHP', atk: 'Damage / M.Dmg', matk: 'M.Dmg', def: 'Armor / M.Def', mdef: 'M.Def', crit: 'Crit', aspd: 'ความเร็วโจมตี' };
function relicLine(st) { return Object.keys(st).map((k) => `${STAT_TH[k] || k} +${k === 'crit' ? Math.round(st[k] * 100) + '%' : st[k]}`).join(' · '); }

/** A frame stretched to a box. */
function pic(ctx, name, x, y, w, h) { const im = assets.img(UI(name)); if (im && im.width) drawSprite(ctx, UI(name), x + w / 2, y + h / 2, { ax: 0.5, ay: 0.5, sx: w / im.width, sy: h / im.height, raw: true }); }
const SIL = new Map();
/** The black shape of a sprite (cached per sprite). */
function silhouette(id) {
  if (SIL.has(id)) return SIL.get(id);
  const im = assets.img(id); if (!im || !im.width) return null;
  const c = createCanvas(im.width, im.height), g = c.getContext && c.getContext('2d'); if (!g) return null;
  g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#100a08'; g.fillRect(0, 0, im.width, im.height);
  SIL.set(id, c); return c;
}
/** A sprite's drawn box (without the empty canvas around it). */
const BOX = new Map();
function boxOf(id, im) {
  if (BOX.has(id)) return BOX.get(id);
  let r = { x: 0, y: 0, w: im.width, h: im.height };
  try {
    const c = createCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, im.width, im.height).data; let x0 = im.width, y0 = im.height, x1 = -1, y1 = -1;
    for (let y = 0; y < im.height; y += 2) for (let x = 0; x < im.width; x += 2) if (d[(y * im.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 >= x0) r = { x: x0, y: y0, w: x1 - x0 + 2, h: y1 - y0 + 2 };
  } catch (e) { /* the whole image */ }
  BOX.set(id, r); return r;
}
/** A sprite fitted in maxW x maxH, feet on (x, y); black until met. */
function figure(ctx, id, x, y, maxW, maxH, met) {
  const im = assets.img(id); if (!im || !im.width) return;
  const b = boxOf(id, im), k = Math.min(maxW / b.w, maxH / b.h), src = met ? im : silhouette(id);
  if (src) ctx.drawImage(src, x - ((b.x + b.w / 2) * k), y - (b.y + b.h) * k, im.width * k, im.height * k);
}
// The big stand, per boss (user 2026-11-04: "บอส ปลาให้ขยับไปซ้ายหน้อย บอสวาฟให้ตัวใหญ่แล้วอยู่ตรงกลาง"). dx = px from the stand's centre, w = max width.
const HALL_FIT = { ev_koi: { dx: -50 }, ev_whale: { dx: -70, w: 800 } };
// The same two in the book's own cells (user, same day: "ในหน้าหนังสือ book บอสให้ปรับและขยับตัวปลา กับ วาฟ"; "ที่ปรับแล้วเอาไว้" keeps HALL_FIT). dw = extra max width, dy = px down.
const CELL_FIT = { ev_koi: { dx: -14 }, ev_whale: { dw: 24, dy: -6 } };
const spriteOf = (def) => (def && def.sprite ? def.sprite + '_0' : null);
const nameOf = (def) => (def && (def.th || def.name)) || '???';

export default class HuntBookScene {
  constructor(game) { this.game = game; this.ptr = new Pointer(); this.t = 0; this.hits = []; this.tab = 0; this.sel = 0; this.page = 0; this.hover = null; this.msg = null; this.mode = 'hall'; this.view = 'bounty'; this.hall = null; this.hallPage = 0; this.movePage = 0; this.tab = MINI_TAB; }
  get p() { return activeProfile(this.game); }
  /** (user 2026-11-04: "จาเจอบอสตัวไหนแล้ว ให้เอาบอสตัวนั้นขึ้นตัวแรก แสดงภาพ"): the bosses already met come first, the latest one on top; the unmet shadows keep their order behind them. */
  rows() {
    const p = this.p, rank = (r) => (hbMet(p, r.boss) ? 1 + seenOrder(p, r.boss) : -1);
    return hbRowsOf(this.tab).map((r, i) => [r, rank(r), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map((x) => x[0]);
  }
  row() { const L = this.rows(); return L[Math.min(this.sel, L.length - 1)]; }
  enter(params = {}) {
    this.params = params; this.t = 0; this.tab = MINI_TAB; this.sel = 0; this.page = 0; this.movePage = 0; this.msg = null; this.hits = []; this.hover = null; this.mode = 'hall'; this.view = 'bounty'; this.syncPts();
    if (this.game.audio) this.game.audio.music('title');
    const H0 = hbOf(this.p); if (H0.fresh) { H0.fresh = 0; if (this.game.persist) this.game.persist(); }
  }
  say(s, color = '#ffe6b0') { this.msg = { s, color, t: 3 }; }
  syncPts() { try { const q = reportHunterPts(hbRank(this.p).pts); return q && q.catch ? q.catch(() => null) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } }
  /** The index's right page: 'bounty' = today's bounties + the 10 ranks, 'hall' = every hunter (online). */
  setView(v) {
    this.view = v; this.game.audio.sfx('ui_move');
    if (this.view === 'hall') this.loadHall();
  }
  async loadHall() {
    this.hallPage = 0;
    if (!online.token) { this.hall = { off: true }; return; }
    this.hall = { loading: true };
    await this.syncPts();
    try { const r = await fetchBoard('hunters'); this.hall = r && r.ok ? r : { err: true }; } catch (e) { this.hall = { err: true }; }
  }
  reroll(i) {
    const r = hbReroll(this.p, i);
    if (!r.ok) { this.game.audio.sfx('ui_back'); this.say(r.msg, '#ffb0a0'); return; }
    this.game.audio.sfx('ui_confirm'); this.say('เปลี่ยนใบประกาศแล้ว'); if (this.game.persist) this.game.persist();
  }
  back() { const g = this.game; g.audio.sfx('ui_back'); g.goto(this.params.back || 'hub', { from: 'huntbook' }, 'fade'); }
  setTab(i) { if (i === this.tab) return; this.tab = i; this.sel = 0; this.page = 0; this.movePage = 0; this.game.audio.sfx('ui_move'); }
  setSel(i) { if (i === this.sel) return; this.sel = i; this.page = 0; this.movePage = 0; this.game.audio.sfx('ui_move'); }
  setMode(m) { this.mode = m; this.game.audio.sfx('ui_move'); if (m === 'index') this.view = 'bounty'; }
  step(d) { const n = this.rows().length; this.setSel((this.sel + d + n) % n); }
  async hunt() {
    const g = this.game, row = this.row();
    if (this.starting || !hbMet(this.p, row.boss)) return;
    if (hbHuntLeft(this.p, row.boss) <= 0) { g.audio.sfx('ui_back'); this.say(`วันนี้ล่าตัวนี้ครบ ${hbHuntLimit(this.p)} ครั้งแล้ว กลับมาใหม่พรุ่งนี้`, '#ffb0a0'); return; }
    this.starting = true;
    try {
      g._huntBoss = row.boss;   // the ticket of this fight names the boss (game/cloud_save.js askTicket)
      const e = await startHunt(row.where.level, g, 'hub');
      if (e) { g._huntBoss = null; g.audio.sfx('ui_back'); this.say(e, '#ffb0a0'); } else { hbHuntUse(this.p, row.boss); if (g.persist) g.persist(); g.audio.sfx('ui_confirm'); }
    } finally { this.starting = false; }
  }
  buyPart(i) {
    const row = this.row();
    act(this.game, 'book.part', { boss: row.boss, i }, (r) => {
    if (!r.ok) { this.game.audio.sfx('ui_back'); this.say(r.msg, '#ffb0a0'); return; }
    this.game.audio.sfx('blessing'); this.say(`ปลดล็อก ${row.parts[i].th}`); if (this.game.persist) this.game.persist();
    });
  }
  update(dt) {
    this.t += dt;
    if (this.msg && (this.msg.t -= dt) <= 0) this.msg = null;
    const m = input.menuAny(), pt = this.ptr.update();
    if (m.back) { if (this.mode === 'index') this.setMode('hall'); else this.back(); return; }
    const n = this.rows().length;
    if (m.left) this.step(-1);
    if (m.right) this.step(1);
    if (this.mode === 'index' && (m.up || m.down)) this.setSel(this.sel % PER >= 3 ? this.sel - 3 : Math.min(n - 1, this.sel + 3));
    if (m.confirm && !pt.click) { if (this.mode === 'index') this.setMode('hall'); return; }
    let hot = null;
    for (const h of this.hits) if (pt.in(h.r)) hot = h;
    this.hover = hot;
    if (pt.click && hot && hot.click) hot.click();
  }
  hit(r, tip, click) { this.hits.push({ r, tip, click }); }
  render(ctx) {
    const p = this.p, t = this.t; this.hits = [];
    ctx.fillStyle = '#17090a'; ctx.fillRect(0, 0, W, H);
    pic(ctx, this.mode === 'hall' ? 'hall_bg' : 'bg', 0, 0, W, H);
    ctx.save(); ctx.globalAlpha *= Math.min(1, t * 6);
    if (this.mode === 'hall') this.renderHallRoom(ctx, p);
    else {
      this.renderLeft(ctx, p);
      if (this.view === 'hall') this.renderHall(ctx, p); else this.renderBounty(ctx, p);
    }
    const ch = Math.hypot(this.ptr.x - CLOSE.x, this.ptr.y - CLOSE.y) < CLOSE.r, cs = ch ? 88 : 80;
    pic(ctx, 'close', CLOSE.x - cs / 2, CLOSE.y - cs / 2, cs, cs);
    this.hit({ x: CLOSE.x - CLOSE.r, y: CLOSE.y - CLOSE.r, w: CLOSE.r * 2, h: CLOSE.r * 2 }, null, () => { if (this.mode === 'index') this.setMode('hall'); else this.back(); });
    if (this.msg) {
      roundRect(ctx, W / 2 - 420, 1000, 840, 54, 27); ctx.fillStyle = 'rgba(30,14,6,0.94)'; ctx.fill();
      text(ctx, this.msg.s, W / 2, 1028, { size: 26, font: 'body', weight: 700, color: this.msg.color, stroke: '#140a10', sw: 3, maxWidth: 800 });
    }
    if (this.hover && this.hover.tip) this.renderTip(ctx, this.hover);
    ctx.restore();
  }
  renderLeft(ctx, p) {
    pic(ctx, 'title', 195, 66, 640, 108);
    text(ctx, 'หนังสือล่าอสูร', 515, 120, { size: 52, font: 'body', weight: 800, color: '#ffe9a8', stroke: '#3a0408', sw: 6 });
    HB_TABS.forEach((tb, i) => {   // the coloured cloth tabs of the approved design (assets/src/hunt_book/cut_kit.py tabs)
      const on = i === this.tab, cx = TAB_X[i], hot = this.ptr.in({ x: cx - 62, y: 172, w: 124, h: 108 }), w = on ? 124 : hot ? 112 : 104, h = on ? 112 : hot ? 100 : 94;
      if (on) glow(ctx, cx, 226, 90, '#ffd23f', 0.35);
      ctx.save(); if (!on && !hot) ctx.globalAlpha *= 0.82;
      pic(ctx, 'tabs_' + (tb.art == null ? i : tb.art), cx - w / 2, 174, w, h);
      ctx.restore();
      this.hit({ x: cx - 62, y: 172, w: 124, h: 108 }, [tb.th], () => this.setTab(i));
    });
    const rowsL = this.rows(), cellPage = Math.floor(Math.min(this.sel, rowsL.length - 1) / PER), cellPages = Math.ceil(rowsL.length / PER);
    if (cellPages > 1) {
      [[-1, 0], [1, 1]].forEach(([dir, k]) => {
        const x = CELL_ARROW.x[k], r = { x, y: CELL_ARROW.y, w: CELL_ARROW.w, h: CELL_ARROW.h }, hot = this.ptr.in(r), mid = r.y + r.h / 2;
        ctx.beginPath(); ctx.moveTo(x + (dir < 0 ? 34 : 6), r.y + 4); ctx.lineTo(x + (dir < 0 ? 6 : 34), mid); ctx.lineTo(x + (dir < 0 ? 34 : 6), r.y + r.h - 4); ctx.closePath(); ctx.fillStyle = hot ? '#e8392a' : '#a81e18'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#3a0408'; ctx.stroke();
        this.hit(r, null, () => this.setSel(((cellPage + dir + cellPages) % cellPages) * PER));
      });
      text(ctx, `${cellPage + 1}/${cellPages}`, CELL_ARROW.x[1] + 20, CELL_ARROW.y + CELL_ARROW.h + 22, { size: 24, font: 'body', weight: 800, color: INK, sw: 0 });
    }
    rowsL.forEach((row, i) => {
      if (Math.floor(i / PER) !== cellPage) return;
      const def = ALL_ENEMIES[row.boss], sel = i === this.sel, cx = CELL_X[i % 3], y = CELL_Y[Math.floor((i % PER) / 3)], x = cx - CELL_W / 2, met = hbMet(p, row.boss), done = hbComplete(p, row.boss);
      if (sel) pic(ctx, 'cell_sel', x - 6, y - 6, CELL_W + 12, CELL_H + 12); else pic(ctx, 'cell', x, y, CELL_W, CELL_H);
      if (done && !sel) { roundRect(ctx, x + 6, y + 6, CELL_W - 12, CELL_H - 12, 6); ctx.lineWidth = 4; ctx.strokeStyle = '#e8b83c'; ctx.stroke(); }
      const sp = spriteOf(def);
      const fit = CELL_FIT[row.boss] || {};
      if (sp) figure(ctx, sp, cx + (fit.dx || 0), y + 182 + (fit.dy || 0), CELL_W - 30 + (fit.dw || 0), 165, met);
      if (!met) text(ctx, '?', cx, y + 112, { size: 64, font: 'body', weight: 800, color: '#ffc94a', stroke: '#100a08', sw: 4 });
      text(ctx, met ? nameOf(def) : '???', cx, y + 202, { size: 22, font: 'body', weight: 700, color: INK, sw: 0, maxWidth: CELL_W - 26 });
      const L = hbParts(p, row.boss);
      for (let k = 0; k < 4; k++) { const dx = cx + (k - 1.5) * 24, dy = y + 226; ctx.beginPath(); ctx.moveTo(dx, dy - 8); ctx.lineTo(dx + 8, dy); ctx.lineTo(dx, dy + 8); ctx.lineTo(dx - 8, dy); ctx.closePath(); ctx.fillStyle = k < L.length ? '#e8a020' : 'rgba(74,42,20,0.25)'; ctx.fill(); }
      if (hbHunted(p, row.boss)) { pic(ctx, 'seal', x + CELL_W - 66, y + 10, 54, 50); text(ctx, done ? 'ครบ' : 'ล่า', x + CELL_W - 39, y + 35, { size: 20, font: 'body', weight: 800, color: '#ffe9a8', stroke: '#3a0408', sw: 3 }); }
      this.hit({ x, y, w: CELL_W, h: CELL_H }, null, () => { this.setSel(i); this.setMode('hall'); });
    });
    const R = hbRank(p), B = hbBuffs(p), N = HB_ROWS.length;
    pic(ctx, 'label', 345, 800, 340, 58);
    text(ctx, R.rank.th, 515, 828, { size: 28, font: 'body', weight: 800, color: hbRankColor(R.pts, this.t), stroke: '#1a0806', sw: 4, maxWidth: 290 });
    for (const [v, lb, x] of [['bounty', 'ใบประกาศ', 205], ['hall', 'ทำเนียบ', 693]]) {
      const r = { x, y: 800, w: 132, h: 58 }, on = this.view === v, hot = this.ptr.in(r);
      pic(ctx, 'btn', x - (hot ? 3 : 0), 800 - (hot ? 2 : 0), 132 + (hot ? 6 : 0), 58 + (hot ? 4 : 0));
      text(ctx, lb, x + 66, 829, { size: 24, font: 'body', weight: 800, color: on ? '#fff' : '#ffe9a8', stroke: on ? '#a8200c' : '#3a0408', sw: 4, maxWidth: 116 });
      this.hit(r, null, () => this.setView(v));
    }
    const f = R.next ? (R.pts - R.rank.at) / (R.next.at - R.rank.at) : 1;
    this.bar(ctx, 205, 860, 620, 44, f, `ล่าแล้ว ${hbHuntedCount(p)}/${N} · แต้มยศ ${R.pts}` + (R.next ? `/${R.next.at}` : ' · ยศสูงสุด'));
    const list = Object.keys(B).filter((k) => B[k] > 0).map((k) => `${HB_STAT_TH[k]} +${fmt(B[k])}%`).join(' · ');
    text(ctx, list ? `บัฟถาวร: ${list}` : 'บัฟถาวร: เก็บชิ้นส่วนบอสเพื่อเพิ่มค่าพลังให้ทั้งกองทัพ', 515, 924, { size: 22, font: 'body', weight: 700, color: GREEN, sw: 0, maxWidth: 680 });
    text(ctx, `ตราล่าอสูร ${hbOf(p).marks} · ใช้ ${hbPartCost()} ตรา แลกชิ้นส่วนที่ยังขาดได้`, 515, 958, { size: 21, font: 'body', weight: 600, color: INK_SOFT, sw: 0, maxWidth: 680 });
  }
  bar(ctx, x, y, w, h, f, label) {
    const ix = x + w * 0.03, iy = y + h * 0.2, iw = w * 0.94, ih = h * 0.6;
    ctx.fillStyle = '#2a1c14'; roundRect(ctx, ix, iy, iw, ih, ih / 2); ctx.fill();
    if (f > 0) { ctx.fillStyle = '#e89a20'; roundRect(ctx, ix, iy, Math.max(ih, iw * Math.min(1, f)), ih, ih / 2); ctx.fill(); }
    pic(ctx, 'bar', x, y, w, h);
    if (label) text(ctx, label, x + w / 2, y + h / 2, { size: Math.min(22, h * 0.5), font: 'body', weight: 700, color: CREAM, stroke: '#1a0c06', sw: 3, maxWidth: w * 0.9 });
  }
  /** A page heading on the right side. */
  pageTitle(ctx, s) { pic(ctx, 'plate', 1240, 92, 370, 66); text(ctx, s, 1425, 125, { size: 32, font: 'body', weight: 800, color: '#ffe9a8', stroke: '#2a0408', sw: 4, maxWidth: 320 }); }
  renderBounty(ctx, p) {
    this.pageTitle(ctx, 'ใบประกาศล่า');
    const R = hbRank(p), L = hbBounties(p), hasRoll = R.idx >= 6 && !hbOf(p).rerolled;
    text(ctx, p.name || '', 1020, 188, { size: 30, font: 'body', weight: 800, color: hbRankColor(R.pts, this.t), stroke: '#2a1408', sw: 4, align: 'left', maxWidth: 400 });
    text(ctx, 'ใบใหม่ทุกเที่ยงคืน · สำเร็จแล้วรับแต้มทันที', 1810, 188, { size: 20, font: 'body', weight: 600, color: INK_SOFT, sw: 0, align: 'right', maxWidth: 400 });
    L.forEach((b, i) => {
      const y = 214 + i * 74, x = 1010, w = 810, h = 66, f = Math.min(1, b.prog / b.goal);
      roundRect(ctx, x, y, w, h, 12); ctx.fillStyle = b.done ? 'rgba(47,122,60,0.26)' : 'rgba(74,42,20,0.13)'; ctx.fill();
      text(ctx, b.th, x + 20, y + 22, { size: 26, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: 470 });
      ctx.fillStyle = '#2a1c14'; roundRect(ctx, x + 20, y + 44, 330, 12, 6); ctx.fill();
      if (f > 0) { ctx.fillStyle = b.done ? '#3aa04c' : '#e89a20'; roundRect(ctx, x + 20, y + 44, Math.max(12, 330 * f), 12, 6); ctx.fill(); }
      text(ctx, `${Math.min(b.prog, b.goal)}/${b.goal}`, x + 368, y + 50, { size: 20, font: 'body', weight: 700, color: INK_SOFT, sw: 0, align: 'left' });
      text(ctx, b.done ? 'สำเร็จ' : `+${b.pts} แต้ม`, x + w - 20, y + 33, { size: 26, font: 'body', weight: 800, color: b.done ? GREEN : '#a8541c', sw: 0, align: 'right' });
      if (hasRoll && !b.done) {
        const r = { x: x + 520, y: y + 13, w: 120, h: 42 }, hot = this.ptr.in(r);
        pic(ctx, 'btn', r.x, r.y, r.w, r.h); text(ctx, 'เปลี่ยนใบ', r.x + 60, r.y + 21, { size: 20, font: 'body', weight: 800, color: hot ? '#fff' : '#ffe9a8', stroke: '#3a0408', sw: 3 });
        this.hit(r, null, () => this.reroll(i));
      }
    });
    pic(ctx, 'label', 1300, 516, 240, 50);
    text(ctx, 'ยศนักล่า', 1420, 540, { size: 25, font: 'body', weight: 800, color: '#ffe9a8', stroke: '#2a0408', sw: 3 });
    HB_RANKS.forEach((r, i) => {
      const x = i < 5 ? 1010 : 1420, y = 574 + (i % 5) * 80, w = 400, h = 74, cur = i === R.idx, got = i <= R.idx;
      roundRect(ctx, x, y, w, h, 12); ctx.fillStyle = cur ? 'rgba(232,154,32,0.3)' : got ? 'rgba(74,42,20,0.13)' : 'rgba(74,42,20,0.05)'; ctx.fill();
      if (cur) { ctx.lineWidth = 3; ctx.strokeStyle = '#c27a1c'; ctx.stroke(); }
      text(ctx, r.th, x + 16, y + 22, { size: 25, font: 'body', weight: 800, color: hbRankColor(r.at, this.t), stroke: '#2a1408', sw: 3, align: 'left', maxWidth: 240 });
      text(ctx, `${r.at} แต้ม`, x + w - 14, y + 22, { size: 20, font: 'body', weight: 700, color: INK_SOFT, sw: 0, align: 'right' });
      const bf = r.buffs.map((b) => `${HB_STAT_TH[b.stat]} +${b.v}%`).concat(r.perk ? [r.perk] : []).join(' · ') || 'เริ่มต้น';
      text(ctx, bf, x + 16, y + 54, { size: 19, font: 'body', weight: 700, color: got ? GREEN : INK_SOFT, sw: 0, align: 'left', maxWidth: w - 30 });
    });
  }
  renderHall(ctx, p) {
    this.pageTitle(ctx, 'ทำเนียบนักล่า');
    const d = this.hall || {}, note = (s) => text(ctx, s, 1425, 500, { size: 28, font: 'body', weight: 700, color: INK_SOFT, sw: 0, maxWidth: 760 });
    if (d.off) { note('ต้องเข้าระบบออนไลน์ก่อนถึงจะเห็นทำเนียบ'); return; }
    if (d.loading) { note('กำลังโหลด...'); return; }
    if (d.err || !d.rows) { note('โหลดไม่สำเร็จ ลองใหม่อีกครั้ง'); return; }
    if (!d.rows.length) { note('ยังไม่มีนักล่าในทำเนียบ'); return; }
    const PER = 11, pages = Math.max(1, Math.ceil(d.rows.length / PER)); this.hallPage = Math.min(this.hallPage, pages - 1);
    d.rows.slice(this.hallPage * PER, this.hallPage * PER + PER).forEach((e, j) => {
      const y = 200 + j * 62, x = 1010, w = 810;
      roundRect(ctx, x, y - 27, w, 56, 10); ctx.fillStyle = e.me ? 'rgba(232,154,32,0.3)' : j % 2 ? 'rgba(74,42,20,0.05)' : 'rgba(74,42,20,0.12)'; ctx.fill();
      text(ctx, String(e.pos), x + 38, y + 1, { size: 26, font: 'body', weight: 800, color: e.pos <= 3 ? '#b07a0a' : INK, sw: 0 });
      if (e.heroId) heroHead(ctx, e.heroId, x + 104, y, 22, { ring: '#7a5a3a' });
      text(ctx, e.name, x + 140, y + 1, { size: 27, font: 'body', weight: 800, color: hbRankColor(e.hunterPts, this.t), stroke: '#2a1408', sw: 3, align: 'left', maxWidth: 270 });
      text(ctx, HB_RANKS[hbRankIdx(e.hunterPts)].th, x + 430, y + 1, { size: 22, font: 'body', weight: 700, color: INK, sw: 0, align: 'left', maxWidth: 230 });
      text(ctx, `${e.hunterPts} แต้ม`, x + w - 18, y + 1, { size: 23, font: 'body', weight: 800, color: '#a8541c', sw: 0, align: 'right' });
    });
    if (d.me && !d.rows.some((e) => e.me)) text(ctx, `คุณอยู่อันดับ ${d.me.pos || '-'} · ${d.me.hunterPts || 0} แต้ม`, 1425, 906, { size: 24, font: 'body', weight: 700, color: INK, sw: 0 });
    if (pages > 1) {
      for (const [dir, x] of [[-1, 974], [1, 1826]]) {
        const r = { x, y: 500, w: 34, h: 56 }, hot = this.ptr.in(r);
        ctx.beginPath(); ctx.moveTo(x + (dir < 0 ? 28 : 6), 504); ctx.lineTo(x + (dir < 0 ? 6 : 28), 528); ctx.lineTo(x + (dir < 0 ? 28 : 6), 552); ctx.closePath(); ctx.fillStyle = hot ? '#e8392a' : '#7a5532'; ctx.fill();
        this.hit(r, null, () => { this.hallPage = (this.hallPage + dir + pages) % pages; this.game.audio.sfx('ui_move'); });
      }
      text(ctx, `${this.hallPage + 1}/${pages}`, 1425, 946, { size: 22, font: 'body', weight: 700, color: INK_SOFT, sw: 0 });
    }
  }
  /** A flat arrow button. */
  arrow(ctx, x, y, dir, s, click) {
    const r = { x: x - s, y: y - s, w: s * 2, h: s * 2 }, hot = this.ptr.in(r);
    ctx.beginPath(); ctx.moveTo(x + dir * s, y); ctx.lineTo(x - dir * s * 0.7, y - s); ctx.lineTo(x - dir * s * 0.7, y + s); ctx.closePath(); ctx.fillStyle = hot ? '#ffe9a8' : GOLD; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#3a0408'; ctx.stroke();
    this.hit(r, null, click);
  }
  /** The hall: one boss in its room. */
  renderHallRoom(ctx, p) {
    const row = this.row(), def = ALL_ENEMIES[row.boss], met = hbMet(p, row.boss), H0 = hbOf(p), sp = spriteOf(def), rows = this.rows();
    // the name on the lintel
    pic(ctx, 'plate', 640, 10, 640, 88); text(ctx, met ? nameOf(def) : '???', 960, 54, { size: 36, font: 'body', weight: 800, color: '#ffe9a8', stroke: '#2a0408', sw: 5, maxWidth: 500 });
    const have = hbParts(p, row.boss).length, sum = `ชิ้นส่วน ${have}/4 · ครบชุด ${HB_STAT_TH[row.set]} +${fmt(HB_SET_BUFF * mul())}% · ตราล่าอสูร ${H0.marks} · ${this.sel + 1}/${rows.length}`;
    roundRect(ctx, 660, 100, 600, 34, 17); ctx.fillStyle = 'rgba(30,14,6,0.86)'; ctx.fill(); text(ctx, sum, 960, 117, { size: 19, font: 'body', weight: 700, color: CREAM, sw: 0, maxWidth: 580 });
    // the boss on the big stand
    const fit = HALL_FIT[row.boss] || {};
    if (sp) figure(ctx, sp, 960 + (fit.dx || 0), 838 + Math.sin(this.t * 2) * 2, fit.w || 640, 680, met);
    if (!met) text(ctx, '?', 960, 520, { size: 150, font: 'body', weight: 800, color: '#ffc94a', stroke: '#100a08', sw: 6 });
    this.arrow(ctx, 44, 620, -1, 26, () => this.step(-1)); this.arrow(ctx, 1876, 620, 1, 26, () => this.step(1));
    this.renderStats(ctx, p, row, def, met);
    this.renderMoves(ctx, row, met);
    this.renderStands(ctx, p, row, met);
    this.renderRelic(ctx, p, row, met);
    if (met) {
      const left = hbHuntLeft(p, row.boss), max = hbHuntLimit(p), hot = left > 0 && this.ptr.in(HUNT);
      pic(ctx, left > 0 ? 'btn' : 'btn_off', HUNT.x - (hot ? 6 : 0), HUNT.y - (hot ? 2 : 0), HUNT.w + (hot ? 12 : 0), HUNT.h + (hot ? 4 : 0));
      text(ctx, 'ออกล่า', HUNT.x + HUNT.w / 2, HUNT.y + 34, { size: 34, font: 'body', weight: 800, color: '#ffe9a8', stroke: '#3a0408', sw: 5 });
      text(ctx, left > 0 ? `Stamina -1 · วันนี้เหลือ ${left}/${max}` : `วันนี้ครบ ${max} ครั้งแล้ว`, HUNT.x + HUNT.w / 2, HUNT.y + 64, { size: 18, font: 'body', weight: 700, color: CREAM, stroke: '#3a0408', sw: 3, maxWidth: HUNT.w - 40 });
      this.hit(HUNT, ['ออกล่าบอสตัวนี้', `ใช้ Stamina 1 · ต่อบอสต่อวัน: บัญชีธรรมดา ${GAME_RULES.huntDaily} ครั้ง พรีเมี่ยม ${GAME_RULES.huntDailyPremium} ครั้ง`], () => this.hunt());
    }
  }
  /** The left plaque. */
  renderStats(ctx, p, row, def, met) {
    const X = 156, W = 300, H0 = hbOf(p); let y = 160;
    text(ctx, 'ค่าพลัง', X, y, { size: 25, font: 'body', weight: 800, color: '#8c1f14', sw: 0, align: 'left' }); this.line(ctx, X, y + 20, W); y += 42;
    let n = 1, lv = 1; try { const A = armyParty(this.game, this.params.hostDev); n = Math.max(1, A.length); lv = partyLevel({ players: A }); } catch (e) { /* a lone hero */ }
    const d = monsterDefense(def), best = H0.best[row.boss], clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const L = [[`เลือด (ทัพ ${n} ตัว)`, hbBossHp(row.boss, n, /^nb_/.test(row.boss) ? (+p.level || 1) : lv).toLocaleString('en-US')], ['พลังโจมตี', /^nb_/.test(row.boss) ? Math.max(1, Math.round(def.dmg * miniPower(row.boss, +p.level || 1, n).dmg)) : def.dmg], ['ความเร็ว', def.speed], ['DEF / M.DEF', `${d.def} / ${d.mdef}`], ['ต้านการคุมตัว', Math.round((def.ccResist || 0) * 100) + '%'], ['คลั่งเมื่อเลือดเหลือ', Math.round(((def.phase2 && def.phase2.at) || 0.5) * 100) + '%'], ['ล่าแล้ว', hbKills(p, row.boss) + ' ครั้ง'], ['เร็วสุด', best ? clock(best) + ' นาที' : '-'], ['ไม่มีแม่ทัพล้ม', (H0.clean[row.boss] || 0) + ' ครั้ง']];
    for (const [a, b] of L) { text(ctx, a, X, y, { size: 20, font: 'body', weight: 600, color: INK, sw: 0, align: 'left', maxWidth: 190 }); text(ctx, met ? String(b) : '?', X + W, y, { size: 21, font: 'body', weight: 800, color: '#8c1f14', sw: 0, align: 'right', maxWidth: 110 }); y += 30; }
    const open = row.where.kind === 'event' && eventState(row.where.id, Date.now(), this.game.params).active;
    wrapLines(ctx, row.where.kind === 'hunt' ? '' : row.hint + (open ? ' · เปิดอยู่ตอนนี้' : ''), 18, W, 'body', 600).slice(0, 2).forEach((s, i) => text(ctx, s, X, y + 2 + i * 23, { size: 18, font: 'body', weight: 600, color: open ? GREEN : INK_SOFT, sw: 0, align: 'left' }));
  }
  line(ctx, x, y, w) { ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(140,31,20,0.45)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke(); }
  /** The right plaque: the boss's real moves. */
  renderMoves(ctx, row, met) {
    const X = 1466, W = 300; let y = 160;
    text(ctx, 'ท่าโจมตี', X, y, { size: 25, font: 'body', weight: 800, color: '#8c1f14', sw: 0, align: 'left' }); this.line(ctx, X, y + 20, W); y += 40;
    if (!met) { text(ctx, 'ยังไม่พบบอสตัวนี้', X + W / 2, 320, { size: 22, font: 'body', weight: 700, color: INK_SOFT, sw: 0 }); return; }
    const all = hbMoves(row.boss), pages = Math.ceil(all.length / MOVES_PER); this.movePage = Math.min(this.movePage, pages - 1);
    for (const m of all.slice(this.movePage * MOVES_PER, this.movePage * MOVES_PER + MOVES_PER)) {
      text(ctx, m.th, X, y, { size: 21, font: 'body', weight: 800, color: m.sig ? '#a8200c' : INK, sw: 0, align: 'left', maxWidth: 210 });
      if (m.power) text(ctx, `พลัง ${m.power}`, X + W, y, { size: 19, font: 'body', weight: 800, color: '#a8541c', sw: 0, align: 'right' });
      text(ctx, m.facts, X, y + 22, { size: 15, font: 'body', weight: 600, color: INK_SOFT, sw: 0, align: 'left', maxWidth: W });
      this.hit({ x: X - 6, y: y - 14, w: W + 12, h: 44 }, [m.th + (m.power ? ` · พลัง ${m.power}` : ''), m.facts].concat(m.sig ? [hbTip(row.boss)] : []));
      y += 46;
    }
    if (pages > 1) { const py = 506; this.arrow(ctx, X + 12, py, -1, 11, () => { this.movePage = (this.movePage + pages - 1) % pages; }); this.arrow(ctx, X + 92, py, 1, 11, () => { this.movePage = (this.movePage + 1) % pages; }); text(ctx, `${this.movePage + 1}/${pages}`, X + 52, py, { size: 17, font: 'body', weight: 700, color: INK, sw: 0 }); }
    else if (row.where.kind === 'event') text(ctx, `จุดอ่อน: ตีด้านเรืองแสง ดาเมจ +${Math.round((GAME_RULES.weakPointDmg - 1) * 100)}%`, X, y + 2, { size: 16, font: 'body', weight: 700, color: '#5a3010', sw: 0, align: 'left', maxWidth: W });
  }
  /** The 4 parts on the small stands. */
  /** The boss's relic, in the middle under the boss (user 2026-11-04: "ตรงกลางใต้ตัวละครบอส ให้แสดงไอเทม ของวิเศษ"). Its shadow until the boss is met. */
  renderRelic(ctx, p, row, met) {
    const H0 = hbOf(p), n = H0.relicGot[row.boss] || 0, got = n > 0, id = hbIcon(row.boss, 0), X = 960 - 260, Y = 958, W = 520, HH = 108;
    roundRect(ctx, X, Y, W, HH, 16); ctx.fillStyle = 'rgba(36,14,8,0.92)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
    pic(ctx, got ? 'slot' : 'locked', X + 8, Y + 6, 100, 96);
    if (met) { glow(ctx, X + 58, Y + 54, 62, '#ffc94a', got ? 0.45 + Math.sin(this.t * 3) * 0.1 : 0.2); drawSprite(ctx, id, X + 58, Y + 54, { h: 84, ax: 0.5, ay: 0.5, raw: true, alpha: got ? 1 : 0.75 }); }
    else { figure(ctx, id, X + 58, Y + 96, 80, 80, false); text(ctx, '?', X + 58, Y + 54, { size: 42, font: 'body', weight: 800, color: '#ffc94a', stroke: '#100a08', sw: 3 }); }
    const tx = X + 122, tw = W - 136;
    text(ctx, 'ของวิเศษ', tx, Y + 22, { size: 18, font: 'body', weight: 800, color: '#ffb46a', sw: 0, align: 'left' });
    text(ctx, met ? row.relic.th : '???', tx, Y + 50, { size: 27, font: 'body', weight: 900, color: GOLD, sw: 0, align: 'left', maxWidth: tw });
    text(ctx, met ? relicLine(row.relic.stats) + (relicSkillOf(hbRelicId(row.boss)) ? '  ·  สกิล ' + relicSkillOf(hbRelicId(row.boss)).th : '') : 'พบบอสตัวนี้ก่อนจึงจะเห็น', tx, Y + 82, { size: 18, font: 'body', weight: 700, color: met ? '#a8f0b0' : '#d8c8a8', sw: 0, align: 'left', maxWidth: got ? tw - 96 : tw });
    if (got) text(ctx, `มีแล้ว ${n}`, X + W - 14, Y + 82, { size: 18, font: 'body', weight: 800, color: CREAM, sw: 0, align: 'right' });
    this.hit({ x: X, y: Y, w: W, h: HH }, met ? [row.relic.th, relicLine(row.relic.stats), `ใส่ช่อง ${SLOT_TH[row.relic.slot]} · ทุกอาชีพใส่ได้`, 'ดรอปจากบอสนี้เท่านั้น คราฟไม่ได้', got ? `มีแล้ว ${n} ชิ้น` : `การันตีภายในอีก ${hbRelicPity() - (H0.pityRelic[row.boss] || 0)} ครั้ง`] : ['ของวิเศษ', 'พบบอสตัวนี้ก่อนจึงจะเห็น']);
  }
  renderStands(ctx, p, row, met) {
    row.parts.forEach((pt, i) => {
      const [cx, cy] = STANDS[i], own = hbHasPart(p, row.boss, i), buff = `+${fmt(HB_PART_BUFF[pt.stat] * mul())}% ${HB_STAT_TH[pt.stat]}`, id = hbIcon(row.boss, i + 1), s = 120, x = cx - s / 2, y = cy - s - 8;
      if (own) { glow(ctx, cx, cy - 66, 90, '#ffe478', 0.5 + Math.sin(this.t * 3) * 0.1); drawSprite(ctx, id, cx, cy - 8 - s / 2, { h: s, ax: 0.5, ay: 0.5, raw: true }); }
      else { figure(ctx, id, cx, cy - 8, s, s, false); text(ctx, '?', cx, cy - 66, { size: 46, font: 'body', weight: 800, color: '#ffc94a', stroke: '#100a08', sw: 4 }); }
      roundRect(ctx, cx - 92, cy + 34, 184, 56, 10); ctx.fillStyle = 'rgba(30,14,6,0.88)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = GOLD; ctx.stroke();
      text(ctx, met ? pt.th : '???', cx, cy + 50, { size: 19, font: 'body', weight: 800, color: CREAM, sw: 0, maxWidth: 170 });
      text(ctx, buff, cx, cy + 74, { size: 15, font: 'body', weight: 700, color: own ? '#a8f0b0' : '#d8c8a8', sw: 0, maxWidth: 170 });
      const canBuy = !own && hbHunted(p, row.boss);
      this.hit({ x: cx - 92, y, w: 184, h: s + 106 }, met ? [pt.th, `${buff} ให้ทั้งกองทัพ`, own ? 'ปลดล็อกแล้ว' : `ดรอปยากมาก · การันตีภายในอีก ${hbPartPity() - (hbOf(p).pityPart[row.boss] || 0)} ครั้ง`, ...(canBuy ? [`กดเพื่อใช้ตราล่าอสูร ${hbPartCost()} แลก (มี ${hbOf(p).marks})`] : [])] : ['ยังไม่พบบอสตัวนี้'], canBuy ? () => this.buyPart(i) : null);
    });
  }
  /** The case along the bottom: relic, what the boss drops, minions. */
  renderCase(ctx, p, row, met) {
    const H0 = hbOf(p), got = (H0.relicGot[row.boss] || 0) > 0, id = hbIcon(row.boss, 0), pity = hbRelicPity() - (H0.pityRelic[row.boss] || 0);
    roundRect(ctx, 30, 932, 1860, 108, 14); ctx.fillStyle = 'rgba(36,16,8,0.94)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = GOLD; ctx.stroke();
    pic(ctx, got ? 'slot' : 'locked', 44, 940, 96, 92);
    if (got) { glow(ctx, 92, 986, 60, '#ffc94a', 0.35); drawSprite(ctx, id, 92, 986, { h: 80, ax: 0.5, ay: 0.5, raw: true }); } else { figure(ctx, id, 92, 1028, 78, 78, false); text(ctx, '?', 92, 986, { size: 40, font: 'body', weight: 800, color: '#ffc94a', stroke: '#100a08', sw: 3 }); }
    text(ctx, met ? 'ไอเทมพิเศษ: ' + row.relic.th : 'ไอเทมพิเศษ: ???', 150, 962, { size: 20, font: 'body', weight: 800, color: GOLD, sw: 0, align: 'left', maxWidth: 370 });
    text(ctx, met ? relicLine(row.relic.stats) + (relicSkillOf(hbRelicId(row.boss)) ? '  ·  สกิล ' + relicSkillOf(hbRelicId(row.boss)).th : '') : '', 150, 990, { size: 16, font: 'body', weight: 700, color: '#a8f0b0', sw: 0, align: 'left', maxWidth: 370 });
    text(ctx, got ? `มีแล้ว ${H0.relicGot[row.boss]} ชิ้น` : `การันตีภายในอีก ${pity} ครั้ง`, 150, 1016, { size: 16, font: 'body', weight: 600, color: '#d8c8a8', sw: 0, align: 'left' });
    this.hit({ x: 40, y: 936, w: 490, h: 100 }, met ? [row.relic.th, relicLine(row.relic.stats), `ใส่ช่อง ${SLOT_TH[row.relic.slot]} · ทุกอาชีพใส่ได้`, 'ดรอปจากบอสนี้เท่านั้น คราฟไม่ได้', got ? `มีแล้ว ${H0.relicGot[row.boss]} ชิ้น · ใส่ได้ที่หน้าสวมใส่ของขุนพล` : `การันตีภายในอีก ${pity} ครั้ง`] : ['ยังไม่พบบอสตัวนี้', row.hint]);
    const drops = met ? hbBossDrops(row.boss).slice(0, 5) : [];
    for (let i = 0; i < 5; i++) { const x = 540 + i * 74, d = drops[i]; pic(ctx, 'slot_s', x, 942, 66, 66); if (d) { drawSprite(ctx, d.icon, x + 33, 975, { h: 52, ax: 0.5, ay: 0.5, raw: true }); text(ctx, pct(d.chance), x + 33, 1022, { size: 15, font: 'body', weight: 700, color: CREAM, sw: 0 }); this.hit({ x, y: 942, w: 66, h: 90 }, [d.name, `โอกาส ${pct(d.chance)} ต่อการล่า`, 'ดรอปจากตัวบอส']); } }
    if (row.pet) {   // the new bosses come alone: this space shows the pet they may drop
      const pd = PETS[row.pet], petGot = H0.petGot[row.boss] || 0, left = hbPetPity() - (H0.pityPet[row.boss] || 0);
      pic(ctx, petGot ? 'slot' : 'locked', 930, 940, 96, 92);
      figure(ctx, pd.sprite + '_0', 978, 1024, 84, 74, !!petGot);
      if (!petGot) text(ctx, '?', 978, 986, { size: 40, font: 'body', weight: 800, color: '#ffc94a', stroke: '#100a08', sw: 3 });
      text(ctx, met ? 'สัตว์เลี้ยง: ' + pd.th : 'สัตว์เลี้ยง: ???', 1036, 962, { size: 20, font: 'body', weight: 800, color: GOLD, sw: 0, align: 'left', maxWidth: 470 });
      text(ctx, met ? petBonusText(pd.stats) : '', 1036, 990, { size: 16, font: 'body', weight: 700, color: '#a8f0b0', sw: 0, align: 'left', maxWidth: 470 });
      text(ctx, petGot ? `มีแล้ว ${petGot} ตัว` : `การันตีภายในอีก ${left} ครั้ง`, 1036, 1016, { size: 16, font: 'body', weight: 600, color: '#d8c8a8', sw: 0, align: 'left' });
      this.hit({ x: 926, y: 936, w: 590, h: 100 }, met ? [pd.th, petBonusText(pd.stats), 'ดรอปจากบอสนี้เท่านั้น ไม่มีในไข่ ร้าน หรือตลาด', petGot ? `มีแล้ว ${petGot} ตัว · ใส่ได้ที่หน้าขุนพล` : `การันตีภายในอีก ${left} ครั้ง`] : ['ยังไม่พบบอสตัวนี้', row.hint]);
      return;
    }
    const foes = hbFoes(row.boss), pages = Math.max(1, Math.ceil(foes.length / 6)); this.page = Math.min(this.page, pages - 1);
    foes.slice(this.page * 6, this.page * 6 + 6).forEach((f, i) => {
      const x = 930 + i * 96, seen = hbFoeMet(p, f.id), sp = spriteOf(f.def);
      if (sp) { ctx.save(); ctx.beginPath(); ctx.rect(x, 936, 92, 100); ctx.clip(); drawSprite(ctx, sp, x + 46, 1032, Object.assign({ h: 90, ax: 0.5, ay: 1 }, seen ? {} : { tint: '#100a08', tintAlpha: 1 })); ctx.restore(); }
      if (!seen) text(ctx, '?', x + 46, 986, { size: 34, font: 'body', weight: 800, color: '#ffc94a', stroke: '#100a08', sw: 3 });
      this.hit({ x, y: 936, w: 92, h: 100 }, seen ? [nameOf(f.def), `HP ${f.def.hp} · พลัง ${f.def.dmg}`, ...(f.drops.length ? f.drops.slice(0, 6).map((d) => `${d.name}  ${pct(d.chance)}`) : ['ไม่มีของดรอป']), 'โอกาสต่อ 1 ตัว'] : ['ยังไม่พบบริวารตัวนี้', 'ออกล่าบอสตัวนี้เพื่อเปิดข้อมูล']);
    });
    if (pages > 1) { this.arrow(ctx, 920, 986, -1, 12, () => { this.page = (this.page + pages - 1) % pages; }); this.arrow(ctx, 1516, 986, 1, 12, () => { this.page = (this.page + 1) % pages; }); }
  }
  renderTip(ctx, h) {
    const L = h.tip, pad = 18, lh = 32;
    let w = 0; L.forEach((s, i) => { w = Math.max(w, wrapW(ctx, s, i === 0 ? 26 : 22)); });
    w = Math.min(620, w + pad * 2); const bh = pad * 2 + lh * L.length;
    let x = h.r.x + h.r.w / 2 - w / 2, y = h.r.y - bh - 10;
    if (y < 10) y = h.r.y + h.r.h + 10;
    x = Math.max(10, Math.min(W - w - 10, x));
    roundRect(ctx, x, y, w, bh, 12); ctx.fillStyle = 'rgba(24,12,8,0.95)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = GOLD; ctx.stroke();
    L.forEach((s, i) => text(ctx, s, x + pad, y + pad + lh * i + lh / 2, { size: i === 0 ? 26 : 22, font: 'body', weight: i === 0 ? 800 : 600, color: i === 0 ? '#ffe9a8' : CREAM, sw: 0, align: 'left', maxWidth: w - pad * 2 }));
  }
}
const SLOT_TH = { armor: 'เกราะ', cloak: 'ผ้าคลุม', ring: 'แหวน', accessory: 'เครื่องราง', gem: 'อัญมณี', weapon: 'อาวุธ' };
function wrapW(ctx, s, size) { return String(s).length * size * 0.56; }
