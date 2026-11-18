// QILIN CRAFT test page (?scene=qilincraft, user 2026-10-29: "ทดสอบในนี้ก่อน"): the qilin-hunt TEST BAG (localStorage, game/qilin_hunt.js) -
// the 18 materials with counts on the left, the 14 Qilin Set pieces on the right (recipe, have / need, CRAFT button), the set bonus at the
// bottom. Buttons: HUNT (a qilin battle test), back to the title. Nothing touches the save.
// &hunt=yt (user 2026-10-29): the YELLOW TURBAN hunt's bag instead - its 15 materials, the Yellow Turban Set and, under the materials,
// the Lv 1 basic gear that dropped ready-made (data/yt_items.js); no option crafting there.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, roundRect, drawSprite, glow } from '../core/render.js';
import { QILIN_SET_BONUS, QILIN_OPT_GRADE } from '../data/qilin_items.js';
import { YT_SET_BONUS } from '../data/yt_items.js';
import { HUNTS, loadBag, canCraft, craft, optCost, craftOpt, optText } from '../game/qilin_hunt.js';
import { activeProfile, heroUnlocked, armyOf } from '../game/profile.js';
import { HEROES } from '../data/heroes.js';
import { gearLine } from '../data/items.js';
import { HUNT_SLOTS, huntPiece, huntWorn, wearHunt, takeOffHunt, freeCount, wearers, canWearHunt, setBonusOf, heroJob } from '../game/hunt_equip.js';
// WEAR (user 2026-10-29: "ไอเทมสวมใส่ผ้าเหลือง ... ทำเลย"): in the real game (params.profile) a strip under the lists picks a general
// (< >) and shows his 6 hunt slots (click a slot = take it off); "ใส่" on an owned set piece / a click on an owned basic piece puts it
// on him (game/hunt_equip.js: job check, one wearer per copy). The worn stats fight (profile.js heroBuild).
const SLOT_TH = { weapon: 'อาวุธ', armor: 'เกราะ', cloak: 'ผ้าคลุม', ring: 'แหวน', accessory: 'เครื่องราง', gem: 'อัญมณี' };

const PAGE = { qilin: { title: 'ล่ากิเลน · คราฟชุดกิเลน (ทดสอบ)', set: 'โบนัสเซ็ทกิเลน', bonus: QILIN_SET_BONUS, go: 'ไปล่ากิเลน', foes: 'qilin' },
  yt: { title: 'ปราบผ้าเหลือง · คราฟชุดผ้าเหลือง Lv 1 (ทดสอบ)', set: 'โบนัสเซ็ทผ้าเหลือง', bonus: YT_SET_BONUS, go: 'ไปปราบผ้าเหลือง', foes: 'yt' } };

const TIER_COL = { common: '#c8d0dc', rare: '#7ae8ff', token: '#ffd84a', legend: '#ffb04a' };
const inR = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export default class QilinCraftScene {
  constructor(game) { this.game = game; this.t = 0; this.btns = []; this.msg = null; this.hover = null; }
  enter(params = {}) {
    let q = null; try { q = new URLSearchParams(location.search).get('hunt'); } catch (e) { q = null; }
    this.h = HUNTS[params.hunt] ? params.hunt : HUNTS[q] ? q : 'qilin'; this.U = HUNTS[this.h]; this.P = PAGE[this.h] || PAGE.qilin;
    // params.profile (the War Map's craft button, Chapter 1 in the real game): the SAVE's bag (profile.huntBags), back = the region map
    this.prof = params.profile ? activeProfile(this.game) : null; this.back = params.back || 'title'; this.backParams = params.backParams || {};
    this.bag = loadBag(this.h, this.prof);
    // the generals who can wear: the army first, then every other owned general (the main hero included)
    this.heroIds = [];
    if (this.prof && this.U.BASIC) {
      const p = this.prof, A = armyOf(p), seen = new Set(), add = (id) => { if (id && HEROES[id] && !seen.has(id) && heroUnlocked(p, id)) { seen.add(id); this.heroIds.push(id); } };
      add(p.heroId); for (const k of ['front', 'mid', 'back']) for (const id of A[k]) add(id);
      for (const id of Object.keys(HEROES)) add(id);
    }
    this.hi = 0;
  }
  get wearHero() { return this.heroIds[this.hi] || null; }
  /** Put a piece on / take it off the picked general. */
  wear(id) {
    const p = this.prof, hid = this.wearHero; if (!p || !hid) return;
    const g = huntPiece(id), E = (p.heroes[hid] && p.heroes[hid].huntEquip) || {};
    if (E[g.slot] === id) { takeOffHunt(p, hid, g.slot); this.msg = { s: `ถอด ${g.th} แล้ว`, c: '#ffd8a0', t: 1.6 }; }
    else { const r = wearHunt(p, hid, id); this.msg = r.ok ? { s: `${HEROES[hid].th || HEROES[hid].name} ใส่ ${g.th}`, c: '#7aff9a', t: 1.8 } : { s: r.msg, c: '#ff8a7a', t: 1.8 }; }
    this.game.persist && this.game.persist();
  }
  update(dt) {
    this.t += dt; if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    const m = input.mouse, b = this.btns.find((r) => inR(r, m.x, m.y)); this.hover = b ? b.id : null;
    const menu = input.menuAny();
    if (menu.back) { this.game.goto(this.back, this.backParams); return; }
    if (!m.clicked || !b) return;
    if (b.id === 'hunt' && this.prof) { this.game.goto(this.back, this.backParams); return; }   // real game: back to the map to pick a stage
    if (b.id === 'hunt') { import('../game/march.js').then((M) => M.startBattleTest(this.game, { foes: this.P.foes, auto: true })); return; }
    if (b.id === 'back') { this.game.goto(this.back, this.backParams); return; }
    if (b.id === 'hprev' || b.id === 'hnext') { const n = this.heroIds.length || 1; this.hi = (this.hi + (b.id === 'hnext' ? 1 : n - 1)) % n; return; }
    if (b.wear) { this.wear(b.wear); return; }
    if (b.off && this.wearHero) { takeOffHunt(this.prof, this.wearHero, b.off); this.game.persist && this.game.persist(); return; }
    if (b.opt) {   // roll an option with Qilin Marks
      const o = craftOpt(this.bag, b.opt);
      this.msg = o ? { s: `ได้ออฟชั่น ${optText(o)}!`, c: QILIN_OPT_GRADE[o.g].col, t: 2 } : { s: 'เหรียญตรากิเลนไม่พอ', c: '#ff8a7a', t: 1.6 };
      return;
    }
    if (b.gear) {
      if (craft(this.bag, b.gear, this.h, this.prof, this.game)) { this.msg = { s: `คราฟ ${this.U.GEAR[b.gear].th} สำเร็จ!`, c: '#7aff9a', t: 2 }; this.game.audio && this.game.audio.sfx && this.game.audio.sfx('blessing', { vol: 0.5 }); }
      else this.msg = { s: 'วัตถุดิบยังไม่พอ', c: '#ff8a7a', t: 1.6 };
    }
  }
  render(ctx) {
    if (!this.U) this.enter();
    const U = this.U, MATS = U.MATS, GEAR = U.GEAR, icon = U.icon, bag = this.bag; this.btns = []; this.hoverRow = this.hoverRowNext; this.hoverRowNext = null;
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#141a2c'); g.addColorStop(1, '#0a0d18'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    text(ctx, this.prof ? this.P.title.replace(' (ทดสอบ)', '') : this.P.title, W / 2, 52, { size: 46, font: 'body', weight: 900, color: '#ffe08a', sw: 5 });
    // materials
    const ids = Object.keys(MATS), cols = 3, cw = 250, ch = U.BASIC ? 80 : 92, x0 = 40, y0 = 110;
    ctx.save(); roundRect(ctx, x0 - 14, y0 - 14, cols * cw + 28, Math.ceil(ids.length / cols) * ch + 28, 18); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill(); ctx.restore();
    ids.forEach((id, i) => {
      const m = MATS[id], x = x0 + (i % cols) * cw, y = y0 + Math.floor(i / cols) * ch, n = bag.mats[id] || 0;
      if (m.tier === 'legend' && n) glow(ctx, x + 40, y + 38, 46, '#ffd84a', 0.35 + 0.15 * Math.sin(this.t * 3 + i));
      ctx.save(); ctx.globalAlpha = n ? 1 : 0.35; drawSprite(ctx, icon(id), x + 40, y + 38, { h: 70, ax: 0.5, ay: 0.5 }); ctx.restore();
      text(ctx, m.th, x + 84, y + 26, { size: 21, font: 'body', weight: 800, color: TIER_COL[m.tier], sw: 3, align: 'left', maxWidth: 160 });
      text(ctx, `x ${n}`, x + 84, y + 56, { size: 24, font: 'body', weight: 900, color: n ? '#ffffff' : '#7a8090', sw: 3, align: 'left' });
    });
    if (U.BASIC) {   // the Lv 1 basic gear that dropped ready-made: icon + count, dim until owned
      const bids = Object.keys(U.BASIC), by0 = y0 + Math.ceil(ids.length / cols) * ch + 34;
      text(ctx, 'ของพื้นฐาน Lv 1 (ดรอปสำเร็จรูป ใส่ได้ทุกอาชีพ)', x0, by0, { size: 20, font: 'body', weight: 900, color: '#bfe8ff', sw: 3, align: 'left' });
      bids.forEach((id, i) => {
        const x = x0 + (i % 7) * 106 + 40, y = by0 + 50 + Math.floor(i / 7) * 96, n = bag.gear[id] || 0, it = U.BASIC[id];
        ctx.save(); ctx.globalAlpha = n ? 1 : 0.3; drawSprite(ctx, icon(id), x, y, { h: 62, ax: 0.5, ay: 0.5 }); ctx.restore();
        if (n) text(ctx, 'x' + n, x + 30, y + 26, { size: 16, font: 'body', weight: 900, color: '#ffffff', sw: 3, align: 'right' });
        const onHim = this.wearHero && wearers(this.prof, id).includes(this.wearHero);
        if (onHim) { ctx.save(); ctx.strokeStyle = '#7aff9a'; ctx.lineWidth = 3; roundRect(ctx, x - 36, y - 36, 72, 72, 10); ctx.stroke(); ctx.restore(); }
        if (n && this.wearHero) this.btns.push({ x: x - 34, y: y - 34, w: 68, h: 68, wear: id, id: 'w_' + id });   // click = wear / take off
        if (inR({ x: x - 34, y: y - 34, w: 68, h: 68 }, input.mouse.x, input.mouse.y)) this.tip = `${it.th} Lv${it.lv} · ${it.job === 'ALL' ? 'ทุกอาชีพ' : it.job} · ${gearLine(it) || it.stat}${n && this.wearHero ? (onHim ? ' · คลิก = ถอด' : ' · คลิก = ใส่') : ''}`;
      });
    }
    // gear
    const gids = Object.keys(GEAR), gx = 830, gy = 110, gw = 520, gh = 62;
    gids.forEach((id, i) => {
      const gi = GEAR[id], col = i < 9 ? 0 : 1, row = i < 9 ? i : i - 9, x = gx + col * (gw + 20), y = gy + row * (gh + 6);
      const c = canCraft(bag, id, this.h), have = bag.gear[id] || 0;
      ctx.save(); roundRect(ctx, x, y, gw, gh, 12); ctx.fillStyle = c.ok ? 'rgba(90,223,154,0.16)' : 'rgba(255,255,255,0.06)'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = have ? '#ffd84a' : c.ok ? '#5adf9a' : 'rgba(255,255,255,0.12)'; ctx.stroke(); ctx.restore();
      drawSprite(ctx, icon(id), x + 34, y + gh / 2, { h: 54, ax: 0.5, ay: 0.5 });
      text(ctx, gi.th + (have ? `  (มี ${have})` : ''), x + 70, y + 20, { size: 20, font: 'body', weight: 900, color: have ? '#ffe08a' : '#f3ead8', sw: 3, align: 'left', maxWidth: 240 });
      const opts = bag.opts[id] || [], showOpts = U.opts && have && this.hoverRow !== id;   // owned: its option lines (hover the row = the recipe again)
      if (showOpts) {
        if (!opts.length) text(ctx, 'ยังไม่มีออฟชั่น · ใช้เหรียญตรากิเลนคราฟ', x + 70, y + 45, { size: 13, font: 'body', weight: 700, color: '#a8b0c0', sw: 0, align: 'left', maxWidth: 260 });
        let ox = x + 70; for (const o of opts) { const s = optText(o); text(ctx, s, ox, y + 45, { size: 12, font: 'body', weight: 900, color: QILIN_OPT_GRADE[o.g].col, sw: 2, align: 'left' }); ox += 82; }
      } else {
        const need = Object.entries(gi.recipe).map(([m, n]) => `${(MATS[m] || {}).th || m} ${Math.min(bag.mats[m] || 0, n)}/${n}`).join(' · ');
        text(ctx, need, x + 70, y + 45, { size: 13, font: 'body', weight: 700, color: c.ok ? '#bfffd0' : '#a8b0c0', sw: 0, align: 'left', maxWidth: 260 });
      }
      if (inR({ x, y, w: gw, h: gh }, input.mouse.x, input.mouse.y)) { this.hoverRowNext = id; if (gearLine(gi)) this.tip = `${gi.th} · ${gearLine(gi)}`; }
      if (have && this.wearHero && !U.opts) {   // WEAR button (real game): on the picked general / off him
        const onHim = wearers(this.prof, id).includes(this.wearHero), okJob = canWearHunt(this.wearHero, id).ok, free = freeCount(this.prof, id) > 0;
        const wr = { x: x + gw - 204, y: y + 12, w: 94, h: gh - 24, wear: id, id: 'wr_' + id }; this.btns.push(wr);
        const on = onHim || (okJob && free);
        ctx.save(); roundRect(ctx, wr.x, wr.y, wr.w, wr.h, 10); ctx.fillStyle = onHim ? '#c87a3a' : on ? (this.hover === wr.id ? '#ffe9a0' : '#d8a83a') : '#3a3f4c'; ctx.fill(); ctx.restore();
        text(ctx, onHim ? 'ถอด' : !okJob ? 'ต่างอาชีพ' : free ? 'ใส่' : 'มีคนใส่', wr.x + wr.w / 2, wr.y + wr.h / 2 + 1, { size: onHim || free ? 20 : 14, font: 'body', weight: 900, color: on ? '#2a1a04' : '#7a8090', sw: 0 });
      }
      if (have && U.opts) {   // OPTION button: next slot / re-roll, cost in Qilin Marks
        const cost = optCost(bag, id), ok = (bag.mats.qilin_mark || 0) >= cost, ro = { x: x + gw - 204, y: y + 12, w: 94, h: gh - 24, opt: id, id: 'o_' + id }; this.btns.push(ro);
        ctx.save(); roundRect(ctx, ro.x, ro.y, ro.w, ro.h, 10); ctx.fillStyle = ok ? (this.hover === ro.id ? '#ffe9a0' : '#d8a83a') : '#3a3f4c'; ctx.fill(); ctx.restore();
        drawSprite(ctx, icon(U.mark), ro.x + 18, ro.y + ro.h / 2, { h: 26, ax: 0.5, ay: 0.5 });
        text(ctx, (opts.length >= 3 ? 'สุ่ม ' : 'ออฟ ') + cost, ro.x + 58, ro.y + ro.h / 2 + 1, { size: 16, font: 'body', weight: 900, color: ok ? '#2a1a04' : '#7a8090', sw: 0 });
      }
      const r = { x: x + gw - 104, y: y + 12, w: 92, h: gh - 24, gear: id, id: 'g_' + id }; this.btns.push(r);
      ctx.save(); roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fillStyle = c.ok ? (this.hover === r.id ? '#7affb0' : '#3fbf7a') : '#3a3f4c'; ctx.fill(); ctx.restore();
      text(ctx, 'คราฟ', r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 20, font: 'body', weight: 900, color: c.ok ? '#0c2016' : '#7a8090', sw: 0 });
    });
    if (this.prof && this.wearHero) this.renderWear(ctx, icon);
    // set bonus + buttons
    const by = H - 150;
    text(ctx, this.P.set + ': ' + this.P.bonus.map((b) => `${b.n} ชิ้น ${b.th}`).join('  ·  '), W / 2, by, { size: 22, font: 'body', weight: 800, color: '#ffd8a0', sw: 3, maxWidth: W - 80 });
    const bt = [{ id: 'hunt', s: this.P.go, c: '#ff9a3a' }, { id: 'back', s: 'กลับ', c: '#6a7088' }];
    bt.forEach((b, i) => {
      const r = { x: W / 2 - 330 + i * 360, y: H - 110, w: 300, h: 70, id: b.id }; this.btns.push(r);
      ctx.save(); roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fillStyle = this.hover === b.id ? '#ffffff' : b.c; ctx.fill(); ctx.restore();
      text(ctx, b.s, r.x + r.w / 2, r.y + r.h / 2 + 2, { size: 30, font: 'body', weight: 900, color: '#1a1006', sw: 0 });
    });
    if (this.tipKeep) this.tipKeep = null;
    if (this.tip) { text(ctx, this.tip, W / 2, H - 172, { size: 24, font: 'body', weight: 800, color: '#bfe8ff', sw: 4 }); this.tip = null; }
    if (this.msg) text(ctx, this.msg.s, W / 2, H - 172, { size: 30, font: 'body', weight: 900, color: this.msg.c, sw: 4 });
  }
  /** The WEAR strip: the picked general (< >), his 6 hunt slots (click = take off), the set count and his worn stats. */
  renderWear(ctx, icon) {
    const p = this.prof, hid = this.wearHero, h = HEROES[hid] || {}, y = 752, x0 = 40;
    ctx.save(); roundRect(ctx, x0 - 14, y - 14, W - 52, 150, 18); ctx.fillStyle = 'rgba(122,200,255,0.07)'; ctx.fill(); ctx.strokeStyle = 'rgba(122,200,255,0.35)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    text(ctx, 'สวมใส่ให้', x0 + 10, y + 12, { size: 18, font: 'body', weight: 800, color: '#bfe8ff', sw: 3, align: 'left' });
    for (const [id, dx, s] of [['hprev', 0, '<'], ['hnext', 300, '>']]) {
      const r = { x: x0 + dx, y: y + 36, w: 52, h: 60, id }; this.btns.push(r);
      ctx.save(); roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fillStyle = this.hover === id ? '#ffe9a0' : '#3a4a66'; ctx.fill(); ctx.restore();
      text(ctx, s, r.x + r.w / 2, r.y + r.h / 2 + 2, { size: 34, font: 'body', weight: 900, color: '#ffffff', sw: 3 });
    }
    drawSprite(ctx, `heroes/${hid}_0`, x0 + 110, y + 104, { h: 92, ax: 0.5, ay: 1 });
    text(ctx, h.th || h.name || hid, x0 + 226, y + 52, { size: 22, font: 'body', weight: 900, color: '#ffffff', sw: 3, maxWidth: 140 });
    text(ctx, `${this.hi + 1}/${this.heroIds.length} · ${heroJob(hid) || ''}`, x0 + 226, y + 82, { size: 15, font: 'body', weight: 700, color: '#a8b0c0', sw: 0 });
    const W0 = huntWorn(p, hid), E = (p.heroes[hid] && p.heroes[hid].huntEquip) || {};
    HUNT_SLOTS.forEach((s, i) => {
      const x = x0 + 400 + i * 104, r = { x, y: y + 6, w: 92, h: 112, off: s, id: 'off_' + s }, id = E[s];
      ctx.save(); roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fillStyle = id ? 'rgba(255,216,74,0.14)' : 'rgba(255,255,255,0.05)'; ctx.fill();
      ctx.strokeStyle = this.hover === r.id && id ? '#ff9a6a' : id ? '#ffd84a' : 'rgba(255,255,255,0.15)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
      text(ctx, SLOT_TH[s], x + 46, y + 22, { size: 14, font: 'body', weight: 800, color: '#a8b0c0', sw: 0 });
      if (id) { drawSprite(ctx, icon(id), x + 46, y + 72, { h: 62, ax: 0.5, ay: 0.5 }); this.btns.push(r); if (inR(r, input.mouse.x, input.mouse.y)) this.tip = `${(huntPiece(id) || {}).th} · ${gearLine(huntPiece(id))} · คลิก = ถอด`; }
    });
    const tot = {}, totSheet = {}; for (const g of W0) { for (const k in g.stats || {}) tot[k] = (tot[k] || 0) + g.stats[k]; for (const k in g.sheetStats || {}) totSheet[k] = (totSheet[k] || 0) + g.sheetStats[k]; }
    const B = setBonusOf(W0);
    text(ctx, `เซ็ทผ้าเหลือง ${B.n}/6`, x0 + 1040, y + 22, { size: 20, font: 'body', weight: 900, color: B.n >= 2 ? '#ffd84a' : '#a8b0c0', sw: 3, align: 'left' });
    text(ctx, gearLine({ stats: tot, sheetStats: totSheet }) || 'ยังไม่ได้ใส่อะไร', x0 + 1040, y + 56, { size: 17, font: 'body', weight: 800, color: '#bfffd0', sw: 0, align: 'left', maxWidth: 780 });
    const bon = this.P.bonus.filter((b) => B.n >= b.n).map((b) => b.th).join(' · ');
    text(ctx, bon ? 'โบนัส: ' + bon : 'ใส่ 2 / 4 / 6 ชิ้นได้โบนัสเซ็ท', x0 + 1040, y + 88, { size: 16, font: 'body', weight: 700, color: '#ffd8a0', sw: 0, align: 'left', maxWidth: 780 });
  }
}
