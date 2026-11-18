// PRISONERS page (คุกเชลย, user 2026-10-24: "เชลยให้ชักชวนมาเป็นขุนพลในทัพเราได้" + "ต้องทำระบบคุกเชลยที่เมืองด้วย ต้องหาขุนพลไปใส่
// เพื่อเฝ้ายามกันพวกนี้หนี"). Left: the GUARD posts (game/captives.js PRISON.slots) - click a post to pick a general (or take
// him off duty); the guards' catch chance; the latest prison news (escapes / caught). Right: every prisoner in a wooden cell -
// the general's art behind bars, where he was caught, escape chance per hour with these guards, the persuade chance, ชักชวน (Gold
// Tokens -> joins on success, the chance grows with every failed try) and ปล่อยตัว (ransom). Escape tries for the time
// away run on enter (tickPrison). Opened from the War Map header (P) and the camp bar (key 0). params {back, backParams}.
// REDESIGN 2026-11-01 (user: "หน้า prison ให้ออกแบบใหม่ ให้เข้ากับหน้าอื่นๆ"): the same painted Han board as the Notice Board
// (scenes/han_board.js), a wooden title plank and the round red back button; the page is ink on the board's paper, drawn in the
// board's content box (LAYOUT: scaled; the pointer is mapped with contentPtr). The guard picker stays a screen overlay (parchment).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, panel, glow, vignette, button, roundRect } from '../core/render.js';
import { clamp, easeOutBack } from '../core/math.js';
import { Particles } from '../core/particles.js';
import { HEROES, heroDrawScale } from '../data/heroes.js';
import { HEROES as HERO_DB } from '../data/heroes_db.js';
import { activeProfile, heroList, heroUnlocked, heroData } from '../game/profile.js';
import { captivesOf, captiveHero, persuadeChance, persuade, release, PERSUADE, PRISON, guardsOf, setGuard, catchOf, escapePerHour, tickPrison } from '../game/captives.js';
import { screenBg, chunky, Pointer, hintRow, anyTok, ink, INK, INK_SOFT } from './screens_ui.js';

// REDESIGN 2 2026-11-01 (user: "หน้าคุกเชลยออกแบบใหม่ ไม่มีให้วาดใหม่", "จัดหน้าใหม่ทั้งหน้า"): no new art - a full-screen layout in screen
// coords: a dark prison hall with the title plank, a chip row (prisoners / guards' catch / Gold Token), a big row of iron cells (paged,
// 4 a page), and below it the guard posts (left) and the prison news (right). The guard picker overlay is unchanged.
const CW = 370, CH = 560, GAP = 30, CY = 262, PER = 4;           // prisoner cells (screen), 4 per page
const HALL = { x: 70, y: 236, w: W - 140, h: 626 };             // the cell row panel
const GUARD = { x: 70, y: 876, w: 1110, h: 150 }, NEWS = { x: 1204, y: 876, w: W - 70 - 1204, h: 150 };
const BACK = { x: 1840, y: 82, r: 44 };                          // the round back button
const ARROWS = { l: { x: 84, y: CY + CH / 2 - 40, w: 52, h: 80 }, r: { x: W - 136, y: CY + CH / 2 - 40, w: 52, h: 80 } };
const TH = {};
for (const k in HERO_DB) { const r = HERO_DB[k]; if (r && r.Name2 && r.Name) TH[String(r.Name2).toLowerCase()] = r.Name; }
const nameTh = (id) => { const h = HEROES[id] || {}; return h.th || TH[String(h.name || '').toLowerCase()] || h.name || id; };

export default class PrisonScene {
  constructor(game) { this.game = game; this.t = 0; this.sel = 0; this.ptr = new Pointer(); this.cp = null; this.cards = []; this.slots = []; this.picker = null; this.msg = null; this.parts = new Particles(); }

  enter(params = {}) {
    this.params = params; this.t = 0; this.sel = 0; this.page = 0; this.msg = null; this.picker = null;
    this.game.audio.music('title');
    const t0 = this.p && this.p.prisonT, news = tickPrison(this.game, this.p);
    if (this.p && this.p.prisonT !== t0 && !news.length && this.game.persist) this.game.persist();   // fix 2026-10-25: tickPrison only saved with news - the moved prisonT clock was lost (hours re-rolled)
    const esc = news.filter((n) => n.kind === 'escape');
    if (esc.length) this.say(`ระหว่างที่ไม่อยู่ ${esc.map((n) => n.th).join(', ')} แหกคุกหนีไปได้!`, '#ff9a8a');
    else if (news.length) this.say(`ยามจับเชลยที่พยายามหนีได้ ${news.length} ครั้ง`, '#b8f07a');
  }

  get p() { return activeProfile(this.game); }

  back() { const g = this.game; g.audio.sfx('ui_back'); g.goto(this.params.back || 'hub', Object.assign({ from: 'prison' }, this.params.backParams || {}), 'fade'); }

  say(s, color = '#ffe6b0') { this.msg = { s, color, t: 3.2 }; }

  doPersuade(i) {
    const g = this.game, p = this.p, c = captivesOf(p)[i];
    if (!c) return;
    const r = persuade(g, p, i);
    if (!r.ok) { g.audio.sfx('ui_back'); this.say(r.reason === 'gold' ? `Gold Token ไม่พอ · ต้องใช้ ${PERSUADE.cost}` : 'ชักชวนไม่ได้', '#ffb0a0'); return; }
    const card = this.cards[i];
    if (r.joined) {
      g.audio.sfx('blessing'); g.audio.sfx('level_up', { vol: 0.6 });
      if (card) { this.parts.burst('confetti', card.x + card.w / 2, card.y + 200, 70, { r: 200 }); this.parts.burst('holy', card.x + card.w / 2, card.y + 220, 30, { r: 90 }); }
      this.say(`${c.th} ยอมเข้าร่วมทัพแล้ว!  ไปจัดทัพได้ที่ MyTeam`, '#b8f07a');
      this.sel = Math.max(0, Math.min(this.sel, captivesOf(p).length - 1));
    } else {
      g.audio.sfx('ui_back', { vol: 0.6 });
      this.say(`${c.th} ยังไม่ยอม...  ครั้งหน้าโอกาส ${Math.round(persuadeChance(c) * 100)}%`, '#ffcf8a');
    }
  }

  doRelease(i) {
    const g = this.game, c = captivesOf(this.p)[i];
    if (!c) return;
    const r = release(g, this.p, i);
    if (r.ok) { g.audio.sfx('pickup'); this.say(`ปล่อยตัว ${c.th} · ได้ค่าไถ่ +${r.gold} Gold Token`); this.sel = Math.max(0, Math.min(this.sel, captivesOf(this.p).length - 1)); }
  }

  /** Generals who may stand guard: owned, not the commander. */
  guardChoices() {
    const p = this.p;
    return heroList().filter((id) => heroUnlocked(p, id) && id !== p.heroId);
  }

  openPicker(slot) {
    this.picker = { slot, list: this.guardChoices(), rects: [], off: null, t: 0 };
    this.game.audio.sfx('ui_card', { vol: 0.7 });
  }

  pickGuard(id) {
    const g = this.game, P = this.picker;
    if (!P) return;
    setGuard(g, this.p, P.slot, id);
    this.picker = null;
    g.audio.sfx(id ? 'ui_confirm' : 'ui_back');
    this.say(id ? `${nameTh(id)} ไปเฝ้าคุกแล้ว (ออกจากทัพจนกว่าจะถอนยาม)` : 'ถอนยามแล้ว', id ? '#b8f07a' : '#ffe6b0');
  }

  update(dt) {
    this.t += dt; this.parts.update(dt);
    if (this.msg && (this.msg.t -= dt) <= 0) this.msg = null;
    const m = input.menuAny(), p0 = this.ptr.update(), pt = this.cp = p0, n = captivesOf(this.p).length;   // everything in screen coords now
    if (this.picker) {   // a screen overlay (not scaled)
      this.picker.t += dt;
      if (m.back) { this.picker = null; this.game.audio.sfx('ui_back'); return; }
      if (p0.click && this.picker.t > 0.2) {
        if (this.picker.off && p0.in(this.picker.off)) { this.pickGuard(null); return; }
        const k = this.picker.rects.findIndex((r) => p0.in(r));
        if (k >= 0) this.pickGuard(this.picker.list[k]);
        else if (this.picker.box && !p0.in(this.picker.box)) this.picker = null;
      }
      return;
    }
    if (m.back) { this.back(); return; }
    if (n) {
      if (m.left) { this.sel = (this.sel + n - 1) % n; this.game.audio.sfx('ui_move'); }
      if (m.right) { this.sel = (this.sel + 1) % n; this.game.audio.sfx('ui_move'); }
      this.page = Math.floor(this.sel / PER);
      if (this.t > 0.3 && m.confirm) this.doPersuade(this.sel);
    }
    if (p0.click) {
      if ((p0.x - BACK.x) ** 2 + (p0.y - BACK.y) ** 2 < BACK.r ** 2) { this.back(); return; }
      const pages = Math.ceil(n / PER);
      if (pages > 1 && pt.in(ARROWS.l)) { this.page = (this.page + pages - 1) % pages; this.sel = this.page * PER; this.game.audio.sfx('ui_move'); return; }
      if (pages > 1 && pt.in(ARROWS.r)) { this.page = (this.page + 1) % pages; this.sel = this.page * PER; this.game.audio.sfx('ui_move'); return; }
      const s = this.slots.findIndex((r) => pt.in(r));
      if (s >= 0) { this.openPicker(s); return; }
      this.cards.forEach((c) => {
        const i = c.i;
        if (pt.in(c.pers)) { this.sel = i; this.doPersuade(i); }
        else if (pt.in(c.rel)) { this.sel = i; this.doRelease(i); }
        else if (pt.in(c)) this.sel = i;
      });
    }
  }

  render(ctx) {
    const t = this.t, p = this.p, list = captivesOf(p);
    screenBg(ctx, assets.has('bg/arena_camp_sakura_bright') ? 'bg/arena_camp_sakura_bright' : 'bg/camp', 0.82, { zoom: 1.1, tint: '#0a0408' });
    glow(ctx, W / 2, 560, 900, '#ff8a3a', 0.1);
    vignette(ctx, 0.7);
    const k = easeOutBack(clamp(t / 0.4, 0, 1));
    ctx.save(); ctx.translate(0, (1 - k) * 60); ctx.globalAlpha = Math.min(1, t * 5);
    panel(ctx, W / 2 - 320, 24, 640, 112, 'wood', { seed: 102 });
    chunky(ctx, 'คุกเชลย', W / 2, 80, 68, { gradient: ['#fff8d8', '#ffd76a'] });
    this.renderChips(ctx, p, list);
    this.renderCards(ctx, t, p, list);
    this.renderGuards(ctx, t, p);
    this.renderNews(ctx, p);
    this.parts.render(ctx);
    ctx.restore();
    this.renderBackBtn(ctx);
    if (this.msg) {
      const a = Math.min(1, this.msg.t * 2);
      ctx.save(); ctx.globalAlpha = a;
      roundRect(ctx, W / 2 - 560, CY + CH - 70, 1120, 56, 28); ctx.fillStyle = 'rgba(30,14,6,0.94)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#c8a050'; ctx.stroke();
      text(ctx, this.msg.s, W / 2, CY + CH - 41, { size: 26, color: this.msg.color, stroke: '#140a10', sw: 4, maxWidth: 1080 });
      ctx.restore();
    }
    if (this.picker) this.renderPicker(ctx, p);
    hintRow(ctx, [[[anyTok('move')], 'เลือกเชลย'], [[anyTok('confirm')], 'ชักชวน'], [[anyTok('back')], 'กลับ']]);
  }

  /** The round red back button. */
  renderBackBtn(ctx) {
    const p = this.ptr, hot = (p.x - BACK.x) ** 2 + (p.y - BACK.y) ** 2 < BACK.r ** 2;
    ctx.save(); ctx.translate(BACK.x, BACK.y); if (hot) ctx.scale(1.08, 1.08);
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fillStyle = hot ? '#e2582a' : '#c2461c'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#2a0e06'; ctx.stroke();
    ctx.lineWidth = 7; ctx.strokeStyle = '#fff3dc'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(2, 4, 16, Math.PI * 1.05, Math.PI * 2.15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -6); ctx.lineTo(-14, 6); ctx.lineTo(-4, -4); ctx.stroke();
    ctx.restore();
  }

  /** The chip row under the title: prisoners / the guards' catch chance / Gold Token + the rule line. */
  renderChips(ctx, p, list) {
    const kc = catchOf(p), chips = [
      [`เชลย ${list.length} คน`, '#ffd27a', null],
      [`ยามจับได้ ${Math.round(kc * 100)}%`, kc >= 0.7 ? '#9dff8a' : kc > 0 ? '#ffd27a' : '#ff8a7a', null],
      [`Gold Token ${(p && p.gold) || 0}`, '#ffe08a', 'items/gold_coin'],
    ];
    const cw = 300, gap = 20, x0 = W / 2 - (chips.length * cw + (chips.length - 1) * gap) / 2, y = 168;
    chips.forEach(([s, col, ic], i) => {
      const x = x0 + i * (cw + gap);
      roundRect(ctx, x, y - 26, cw, 52, 26); ctx.fillStyle = 'rgba(20,8,6,0.82)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,200,110,0.55)'; ctx.stroke();
      if (ic && assets.has(ic)) drawSprite(ctx, ic, x + 32, y + 18, { h: 36 });
      text(ctx, s, x + cw / 2 + (ic ? 16 : 0), y + 1, { size: 26, font: 'body', weight: 900, color: col, stroke: '#140a06', sw: 3, maxWidth: cw - 50 });
    });
    text(ctx, `ชักชวนครั้งละ ${PERSUADE.cost} Gold Token · ไม่สำเร็จ โอกาสครั้งหน้าเพิ่มขึ้น · วางขุนพลเฝ้ายามกันเชลยแหกคุก`, W / 2, 214, { size: 20, font: 'body', weight: 700, color: '#e6d4ab', sw: 0 });
  }

  /** The big row of iron cells (4 a page). */
  renderCards(ctx, t, p, list) {
    this.cards = [];
    ctx.save(); roundRect(ctx, HALL.x, HALL.y, HALL.w, HALL.h, 26); ctx.fillStyle = 'rgba(14,8,10,0.72)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(200,150,80,0.45)'; ctx.stroke(); ctx.restore();
    if (!list.length) {
      text(ctx, 'คุกว่างเปล่า', W / 2, HALL.y + HALL.h / 2 - 30, { size: 56, font: 'display', color: '#ffd27a', stroke: '#140a06', sw: 6 });
      text(ctx, 'ชนะการดวลขุนพล หรือล้มบอสขุนพลในศึกเนื้อเรื่อง เพื่อจับเป็นเชลย', W / 2, HALL.y + HALL.h / 2 + 34, { size: 26, font: 'body', weight: 800, color: '#e6d4ab', sw: 0 });
      return;
    }
    const pages = Math.ceil(list.length / PER), pg = Math.min(this.page || 0, pages - 1), cp = this.cp || this.ptr;
    const idx = list.map((c, i) => i).slice(pg * PER, pg * PER + PER), n = idx.length;
    const x0 = W / 2 - (n * CW + (n - 1) * GAP) / 2;
    idx.forEach((i, j) => {
      const c = list[i], x = x0 + j * (CW + GAP), y = CY, sel = i === this.sel, hid = captiveHero(c), h = hid && HEROES[hid];
      const ck = easeOutBack(clamp((t - 0.15 - j * 0.08) / 0.45, 0, 1));
      if (ck <= 0) return;
      ctx.save(); ctx.globalAlpha *= Math.min(1, ck * 1.5);
      if (sel) glow(ctx, x + CW / 2, y + CH / 2, 300, '#ffd27a', 0.22);
      // the iron cell
      roundRect(ctx, x, y, CW, CH, 22); ctx.fillStyle = sel ? '#3a2214' : '#24140e'; ctx.fill();
      ctx.lineWidth = sel ? 5 : 3; ctx.strokeStyle = sel ? '#ffc24a' : '#7a5a32'; ctx.stroke();
      const cx0 = x + 18, cy0 = y + 18, cw2 = CW - 36, ch2 = 290;
      roundRect(ctx, cx0, cy0, cw2, ch2, 14); ctx.fillStyle = '#120a0a'; ctx.fill();
      glow(ctx, x + CW / 2, cy0 + 70, 170, '#ffb060', 0.18);
      if (h) drawSprite(ctx, `heroes/${hid}_0`, x + CW / 2, cy0 + ch2 - 8, { h: 250 * heroDrawScale(hid) });
      for (let b = 0; b < 6; b++) { const bx = cx0 + 16 + b * ((cw2 - 40) / 5); ctx.fillStyle = '#48424a'; ctx.fillRect(bx, cy0, 9, ch2); ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(bx + 1, cy0, 2, ch2); }
      ctx.fillStyle = '#48424a'; ctx.fillRect(cx0, cy0 + 26, cw2, 9); ctx.fillRect(cx0, cy0 + ch2 - 40, cw2, 9);
      // where he was caught: a tag on the bars
      roundRect(ctx, x + CW - 92, cy0 + 8, 74, 32, 16); ctx.fillStyle = c.from === 'boss' ? '#b8301c' : '#2a6ab8'; ctx.fill();
      text(ctx, c.from === 'boss' ? 'บอส' : 'ดวล', x + CW - 55, cy0 + 25, { size: 19, font: 'body', weight: 900, color: '#fff6e0', sw: 0 });
      // the info under the cell
      text(ctx, c.th || c.name, x + CW / 2, y + 340, { size: 36, font: 'display', color: '#fff3d0', stroke: '#140a06', sw: 5, maxWidth: CW - 24 });
      const esc = escapePerHour(p, c), ch = persuadeChance(c);
      text(ctx, `โอกาสแหกคุก ${(esc * 100).toFixed(esc < 0.1 ? 1 : 0)}% / ชม.`, x + CW / 2, y + 380, { size: 21, font: 'body', weight: 800, color: esc > 0.05 ? '#ff8a7a' : esc > 0.02 ? '#ffd27a' : '#9dff8a', sw: 0 });
      const bw = CW - 60, bx = x + 30, by = y + 404;
      roundRect(ctx, bx, by, bw, 20, 10); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
      roundRect(ctx, bx, by, Math.max(20, bw * ch), 20, 10); ctx.fillStyle = ch >= 0.6 ? '#3aa44a' : '#d89a20'; ctx.fill();
      text(ctx, `โอกาสชักชวน ${Math.round(ch * 100)}%`, x + CW / 2, by + 44, { size: 22, font: 'body', weight: 900, color: ch >= 0.6 ? '#9dff8a' : '#ffd27a', sw: 0 });
      const pers = { x: x + 24, y: y + 478, w: CW - 48, h: 50 }, rel = { x: x + 60, y: y + 530, w: CW - 120, h: 26 };
      button(ctx, `ชักชวน · ${PERSUADE.cost}`, pers.x + pers.w / 2, pers.y + pers.h / 2, pers.w, pers.h, { selected: sel || cp.in(pers), color: '#2e9447', size: 26 });
      text(ctx, `ปล่อยตัว (+${PERSUADE.ransom} Gold)`, rel.x + rel.w / 2, rel.y + rel.h / 2 + 2, { size: 19, font: 'body', weight: 800, color: cp.in(rel) ? '#ffb070' : '#c8b090', sw: 0 });
      this.cards.push({ x, y, w: CW, h: CH, pers, rel, i });
      ctx.restore();
    });
    if (pages > 1) {
      for (const [k, r] of Object.entries(ARROWS)) {
        const hot = cp.in(r); roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fillStyle = hot ? '#c2461c' : 'rgba(60,30,14,0.9)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffc24a'; ctx.stroke();
        text(ctx, k === 'l' ? '‹' : '›', r.x + r.w / 2, r.y + r.h / 2 - 2, { size: 60, font: 'body', weight: 900, color: '#fff3d0', sw: 0 });
      }
      text(ctx, `หน้า ${pg + 1} / ${pages}`, W / 2, HALL.y + HALL.h - 12, { size: 20, font: 'body', weight: 800, color: '#e6d4ab', sw: 0 });
    }
  }

  /** Bottom left: the guard posts in a row. */
  renderGuards(ctx, t, p) {
    const R = GUARD; roundRect(ctx, R.x, R.y, R.w, R.h, 22); ctx.fillStyle = 'rgba(14,8,10,0.78)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(200,150,80,0.45)'; ctx.stroke();
    text(ctx, 'ยามเฝ้าคุก', R.x + 26, R.y + 30, { size: 28, font: 'display', color: '#ffd27a', stroke: '#140a06', sw: 4, align: 'left' });
    const kc = catchOf(p);
    text(ctx, `ยามจับได้ ${Math.round(kc * 100)}% เมื่อเชลยพยายามหนี · ยิ่งเลเวลสูงยิ่งเฝ้าได้ดี · ยามไม่ออกรบ`, R.x + 200, R.y + 31, { size: 19, font: 'body', weight: 700, color: '#e6d4ab', sw: 0, align: 'left', maxWidth: R.w - 220 });
    const G = guardsOf(p).slice(); while (G.length < PRISON.slots) G.push(null);
    this.slots = [];
    const cp = this.cp || this.ptr, sw = (R.w - 52 - (G.length - 1) * 18) / G.length;
    G.forEach((id, i) => {
      const x = R.x + 26 + i * (sw + 18), y = R.y + 52, w = sw, h = 86, hov = cp.in({ x, y, w, h });
      this.slots.push({ x, y, w, h });
      roundRect(ctx, x, y, w, h, 14); ctx.fillStyle = id ? 'rgba(122,74,28,0.38)' : 'rgba(122,74,28,0.15)'; ctx.fill();
      ctx.lineWidth = hov ? 4 : 2.5; ctx.strokeStyle = hov ? '#ffb070' : id ? '#c89050' : 'rgba(200,150,80,0.5)';
      if (!id && ctx.setLineDash) ctx.setLineDash([12, 8]);
      ctx.stroke(); if (ctx.setLineDash) ctx.setLineDash([]);
      if (id) {
        ctx.save(); roundRect(ctx, x, y, 110, h, 14); ctx.clip(); drawSprite(ctx, `heroes/${id}_0`, x + 56, y + h + 30, { h: 130 * heroDrawScale(id) }); ctx.restore();
        text(ctx, nameTh(id), x + 124, y + 30, { size: 28, font: 'body', weight: 900, color: '#fff3d0', sw: 0, align: 'left', maxWidth: w - 134 });
        text(ctx, `Lv ${(heroData(p, id).level) || 1} · กำลังเฝ้ายาม · กดเพื่อเปลี่ยน`, x + 124, y + 64, { size: 18, font: 'body', weight: 700, color: '#d8c4a0', sw: 0, align: 'left', maxWidth: w - 134 });
      } else {
        text(ctx, '+', x + 50, y + h / 2 + 2, { size: 60, font: 'body', weight: 900, color: '#c8a070', sw: 0 });
        text(ctx, `ช่องยาม ${i + 1} · ว่าง`, x + 100, y + 32, { size: 26, font: 'body', weight: 900, color: '#fff3d0', sw: 0, align: 'left' });
        text(ctx, 'กดเพื่อเลือกขุนพลมาเฝ้ายาม', x + 100, y + 64, { size: 18, font: 'body', weight: 700, color: '#d8c4a0', sw: 0, align: 'left' });
      }
    });
  }

  /** Bottom right: the latest prison news. */
  renderNews(ctx, p) {
    const R = NEWS; roundRect(ctx, R.x, R.y, R.w, R.h, 22); ctx.fillStyle = 'rgba(14,8,10,0.78)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(200,150,80,0.45)'; ctx.stroke();
    text(ctx, 'ข่าวในคุก', R.x + 26, R.y + 30, { size: 28, font: 'display', color: '#ffd27a', stroke: '#140a06', sw: 4, align: 'left' });
    const news = (p && p.prisonNews) || [];
    if (!news.length) text(ctx, 'ยังไม่มีเหตุการณ์', R.x + 26, R.y + 86, { size: 21, font: 'body', weight: 700, color: '#c8b090', sw: 0, align: 'left' });
    news.slice(-3).reverse().forEach((nw, i) => {
      const s2 = nw.kind === 'escape' ? `${nw.th} แหกคุกหนีไปได้!` : `ยามจับ ${nw.th} ที่พยายามหนีได้`;
      text(ctx, s2, R.x + 26, R.y + 70 + i * 30, { size: 20, font: 'body', weight: 800, color: nw.kind === 'escape' ? '#ff8a7a' : '#9dff8a', sw: 0, align: 'left', maxWidth: R.w - 40 });
    });
  }

  /** Overlay: choose the general for a guard post (screen space, parchment like the board). */
  renderPicker(ctx, p) {
    const P = this.picker, cur = guardsOf(p)[P.slot] || null;
    ctx.fillStyle = 'rgba(6,4,10,0.72)'; ctx.fillRect(0, 0, W, H);
    const per = 10, TW = 150, THh = 168, G = 10, rows = Math.max(1, Math.ceil(P.list.length / per));   // 10 per row
    const bw = per * TW + (per - 1) * G + 80, bh = 170 + rows * (THh + G) + (cur ? 70 : 0), bx = W / 2 - bw / 2, by = Math.max(60, H / 2 - bh / 2);
    P.box = { x: bx, y: by, w: bw, h: bh };
    panel(ctx, bx, by, bw, bh, 'parchment', { seed: 88 });
    ink(ctx, `เลือกขุนพลเฝ้ายาม (ช่อง ${P.slot + 1})`, W / 2, by + 50, 36, { font: 'display', weight: 400, color: '#5a2a0c' });
    ink(ctx, 'ขุนพลที่ไปเฝ้ายามจะออกจากทัพ MyTeam จนกว่าจะถอนยาม', W / 2, by + 92, 20, { color: INK_SOFT });
    P.rects = [];
    const guards = guardsOf(p);
    P.list.forEach((id, i) => {
      const x = bx + 40 + (i % per) * (TW + G), y = by + 120 + Math.floor(i / per) * (THh + G), hov = this.ptr.in({ x, y, w: TW, h: THh });
      P.rects.push({ x, y, w: TW, h: THh });
      roundRect(ctx, x, y, TW, THh, 14); ctx.fillStyle = id === cur ? 'rgba(255,214,120,0.45)' : hov ? 'rgba(122,74,28,0.28)' : 'rgba(122,74,28,0.12)'; ctx.fill();
      ctx.lineWidth = hov ? 4 : 2; ctx.strokeStyle = hov ? '#c2461c' : 'rgba(122,74,28,0.5)'; ctx.stroke();
      drawSprite(ctx, `heroes/${id}_0`, x + TW / 2, y + 116, { h: 96 * heroDrawScale(id) });
      ink(ctx, nameTh(id), x + TW / 2, y + 136, 20, { color: INK, maxWidth: TW - 10 });
      ink(ctx, `Lv ${(heroData(p, id).level) || 1}${guards.includes(id) ? ' · ยามอยู่' : ''}`, x + TW / 2, y + 156, 16, { color: INK_SOFT });
    });
    P.off = null;
    if (cur) {
      P.off = { x: W / 2 - 150, y: by + bh - 70, w: 300, h: 54 };
      button(ctx, 'ถอนยามออก', W / 2, by + bh - 43, 300, 54, { color: '#8a3a24', size: 26 });
    }
  }
}
