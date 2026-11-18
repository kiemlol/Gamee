// VILLAGE EVENT story box + what the choices do (data/village_story.js). The box is one full-screen card: a picture, the text, the buttons; scenes/villagestory.js plays it in
// the camp (before the fight), game/village_event.js plays it over the paused battle (after the fight). profile.villageTrust -5..10, profile.villageChiefFree, profile.villageBest.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { drawCover, text, wrapText, roundRect } from '../core/render.js';
import { clamp } from '../core/math.js';
import { storeEntry } from './profile.js';
import { bankHuntCoins } from './qilin_hunt.js';
import { itemIcon, itemName } from '../data/items.js';

export const VT = { pay: 150, turnin: 300, gift: 100, trust: { help: 1, teach: 1, pay: -1, refuse: -1, win: 1, repair: 2 }, minT: -5, maxT: 10, potsAt: 6, fewAt: -2, fewSafe: 16, safe: 20, bonusAt: 3, bonus: 1.1, teachPay: 0.7 };
export const trustOf = (p) => (p && p.villageTrust) || 0;
export function addTrust(p, n) { if (p) p.villageTrust = clamp(trustOf(p) + n, VT.minT, VT.maxT); }
export function trustWord(t) { return t >= 6 ? 'รักเราเหมือนลูกหลาน' : t >= 3 ? 'ไว้ใจเรา' : t >= 0 ? 'ยังไม่รู้จักเรา' : t > VT.fewAt ? 'ไม่ค่อยไว้ใจ' : 'เมินหน้าหนี'; }

/** Loot into the save, listed on the results page when a run is on. */
export function giveItem(p, run, id, n) {
  const k = storeEntry(p, { id, n });
  if (k > 0 && run) { run.huntLoot = run.huntLoot || []; run.huntLoot.push({ id, n: k, icon: itemIcon(id), name: itemName(id) }); }
}
export function giveSilver(g, p, run, n) {
  const got = bankHuntCoins(g, p, [['silver', n]]);
  if (run) run.coinSilver = (run.coinSilver || 0) + got.silver;
}
/** The chief's fate (after a won fight). */
export function chiefChoice(g, p, id, run) {
  if (id === 'turnin') giveSilver(g, p, run, VT.turnin);
  else if (id === 'repair') { addTrust(p, VT.trust.repair); giveItem(p, run, 'leather', 3); giveItem(p, run, 'iron_ore', 3); }
  else if (id === 'release') { giveItem(p, run, 'ruby_shard', 1); p.villageChiefFree = true; }
  if (g.persist) g.persist();
}

export class StoryBox {
  /** beat = data/village_story.js; onChoice(id) when a button is taken; onDone() when a beat without buttons ends. */
  constructor(beat, name, o = {}) { this.b = beat; this.name = name || ''; this.i = 0; this.t = 0; this.lineT = 0; this.sel = 0; this.rects = []; this.o = o; this.mx = -1; this.my = -1; }
  get asking() { return this.i >= this.b.lines.length - 1 && !!(this.b.choices && this.b.choices.length) && this.shown; }
  get shown() { return this.lineT > 0.25; }
  next() { if (this.i < this.b.lines.length - 1) { this.i++; this.lineT = 0; } else if (!(this.b.choices && this.b.choices.length) && this.o.onDone) this.o.onDone(); }
  update(dt) {
    this.t += dt; this.lineT += dt;
    const m = input.menuAny ? input.menuAny() : {}, mouse = input.mouse || { x: -1, y: -1 }, click = !!(input.menu('kb1') || {}).click;
    if (this.t < 0.3) return;
    const list = this.b.choices || [];
    if (this.asking) {
      const hit = this.rects.findIndex((r) => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h);
      if (hit >= 0 && (mouse.x !== this.mx || mouse.y !== this.my)) this.sel = hit;
      this.mx = mouse.x; this.my = mouse.y;
      if (m.up) this.sel = (this.sel + list.length - 1) % list.length;
      if (m.down) this.sel = (this.sel + 1) % list.length;
      if ((click && hit >= 0) || m.confirm) { if (this.o.onChoice) this.o.onChoice(list[click && hit >= 0 ? hit : this.sel].id); }
      return;
    }
    if (click || m.confirm) this.next();
  }
  render(ctx) {
    const L = this.b.lines[this.i] || ['', ''], list = this.b.choices || [], ask = this.asking;
    ctx.save();
    ctx.fillStyle = '#10141c'; ctx.fillRect(0, 0, W, H);
    drawCover(ctx, this.b.art, 0, 0, W, H);
    if (ask) { ctx.fillStyle = 'rgba(8,8,16,0.5)'; ctx.fillRect(0, 0, W, H); }
    const bw = 1500, x = W / 2 - bw / 2, by = ask ? H - 250 - list.length * 92 : H - 250, bh = 200;
    roundRect(ctx, x, by, bw, bh, 22); ctx.fillStyle = 'rgba(24,14,8,0.93)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#d9b45a'; ctx.stroke();
    const who = String(L[0] || '').replace(/\{name\}/g, this.name), say = String(L[1] || '').replace(/\{name\}/g, this.name);
    if (who) text(ctx, who, x + 44, by + 38, { size: 34, font: 'body', weight: 900, color: '#ffd27a', align: 'left', sw: 0 });
    wrapText(ctx, say, x + 44, by + (who ? 92 : 62), bw - 88, 44, { size: 34, weight: 600, color: who ? '#fff6e0' : '#d8e8ff' });
    if (!ask) text(ctx, this.i < this.b.lines.length - 1 || !list.length ? 'คลิกเพื่อไปต่อ' : '', x + bw - 44, by + bh - 28, { size: 22, font: 'body', weight: 700, color: '#c9b080', align: 'right', sw: 0 });
    this.rects = [];
    if (ask) list.forEach((c, k) => {
      const r = { x, y: by + bh + 14 + k * 92, w: bw, h: 80 }, hot = this.sel === k; this.rects.push(r);
      roundRect(ctx, r.x, r.y, r.w, r.h, 18); ctx.fillStyle = hot ? '#ffcc5a' : 'rgba(60,34,18,0.96)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffe7a0'; ctx.stroke();
      text(ctx, c.label, r.x + 34, r.y + 40, { size: 32, font: 'body', weight: 900, color: hot ? '#3a0a04' : '#fff6e0', align: 'left', sw: 0, maxWidth: 560 });
      text(ctx, c.hint, r.x + r.w - 30, r.y + 40, { size: 24, font: 'body', weight: 700, color: hot ? '#5a2a10' : '#e0c898', align: 'right', sw: 0, maxWidth: 840 });
    });
    if (this.o.note) text(ctx, this.o.note, W / 2, 46, { size: 26, font: 'body', weight: 800, color: '#fff', stroke: '#1a0a04', sw: 5 });
    ctx.restore();
  }
}
