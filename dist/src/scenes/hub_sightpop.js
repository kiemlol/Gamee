// MONSTER SIGHTED popup (user 2026-11-03: "ควรขึ้นเป็น popup อีเว้นแบบนี้มากกว่า เหมือนตัวอย่าง crusader kings 3 event", "ข้อความไม่ควรบังภาพ"): a window over the camp: title bar, the WHOLE picture on the left
// with nothing on top of it, on the right the monster's portrait, the story, the details and the choices (data/monster_notice.js). hub.js opens it (sightTick / the camp icon), update + render run on top of the camp.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { drawCover, drawSprite, text, wrapText, roundRect } from '../core/render.js';
import { clamp } from '../core/math.js';
import { fmtLeft } from '../game/qilin_event.js';
import { sightActive, sightDismiss, startSighting, sightSoon, sightOpenBoss } from '../game/monster_sighting.js';
import { sightRow, questAct } from '../game/mini_hunt.js';

const AW = 1184, AH = 666, RW = 560, TITLE = 66, WW = AW + RW, WH = TITLE + AH, X = (W - WW) / 2, Y = (H - WH) / 2, RX = X + AW + 24, RI = RW - 48;
const CH = 68, CG = 8;
export class SightPop {
  constructor(hub, profile) {
    this.hub = hub; this.game = hub.game; this.p = profile; this.s = sightActive(profile); this.N = this.s && sightRow(profile, this.s, this.game); this.t = 0; this.sel = 0; this.err = ''; this.busy = false; this.mx = -1; this.my = -1;
    const n = this.N ? this.N.choices.length : 0, y0 = Y + WH - 18 - n * CH - (n - 1) * CG;
    this.rects = this.N ? this.N.choices.map((c, i) => ({ x: RX, y: y0 + i * (CH + CG), w: RI, h: CH })) : [];
  }
  close() { this.hub.sightPop = null; }
  async choose(id) {
    const g = this.game;
    if (id === 'later') { g.audio.sfx('ui_back'); this.close(); return; }
    if (id === 'leave') { g.audio.sfx('ui_back'); sightDismiss(g, this.p); this.close(); return; }
    if (this.N.quest) {   // data/mini_tiers.js: follow the tracks / help the villagers with money / pay a guide / pick a road
      const c = this.N.choices.find((x) => x.id === id);
      if (c && c.cannot) { this.err = c.cannot; this.errId = id; g.audio.sfx('ui_back'); return; }
      const out = questAct(g, this.p, id);
      if (out && out.err) { this.err = out.err; this.errId = id; g.audio.sfx('ui_back'); return; }
      if (out && out.boss) { g.audio.sfx('ui_confirm'); sightOpenBoss(g, this.p, out.boss); this.hub.sightPop = new SightPop(this.hub, this.p); return; }
      g.audio.sfx(out === 'wrong' ? 'ui_back' : 'ui_confirm'); sightSoon(g, this.p); this.close(); return;
    }
    this.busy = true; g.audio.sfx('ui_confirm');
    const err = await startSighting(g, 'hub');
    if (err) { this.err = err; this.errId = 'hunt'; this.busy = false; g.audio.sfx('ui_back'); } else this.close();
  }
  update(dt) {
    this.t += dt;
    if (!this.N || !sightActive(this.p)) { this.close(); return; }   // the hour ran out while it was open
    if (this.busy || this.t < 0.35) return;
    const m = input.menuAny ? input.menuAny() : {}, mouse = input.mouse || { x: -1, y: -1 }, click = !!(input.menu('kb1') || {}).click, n = this.rects.length;
    const hit = this.rects.findIndex((r) => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h);
    if (hit >= 0 && (mouse.x !== this.mx || mouse.y !== this.my)) this.sel = hit;
    this.mx = mouse.x; this.my = mouse.y;
    if (m.up) this.sel = (this.sel + n - 1) % n;
    if (m.down) this.sel = (this.sel + 1) % n;
    if (m.back || input.pressedKey('Escape')) { this.choose('later'); return; }
    if ((click && hit >= 0) || m.confirm) this.choose(this.N.choices[click && hit >= 0 ? hit : this.sel].id);
  }
  render(ctx) {
    const N = this.N; if (!N) return;
    const k = clamp(this.t / 0.25, 0, 1), left = fmtLeft(this.s.end - Date.now());
    ctx.save();
    ctx.fillStyle = `rgba(6,6,12,${0.5 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = k; ctx.translate(0, (1 - k) * 30);
    // the frame + title bar
    roundRect(ctx, X - 6, Y - 6, WW + 12, WH + 12, 14); ctx.fillStyle = '#c9a35a'; ctx.fill();
    roundRect(ctx, X, Y, WW, WH, 10); ctx.fillStyle = '#2a211a'; ctx.fill();
    text(ctx, N.title, X + 28, Y + TITLE / 2 + 2, { size: 36, font: 'body', weight: 900, color: '#ffe7a0', align: 'left', sw: 0, maxWidth: WW - 320 });
    text(ctx, `เหลือเวลา ${left}`, X + WW - 26, Y + TITLE / 2 + 2, { size: 26, font: 'body', weight: 800, color: '#f0d8a8', align: 'right', sw: 0 });
    // the whole picture, nothing on top of it
    drawCover(ctx, N.art, X, Y + TITLE, AW, AH);
    if (N.boss) {   // a shared scene: only the boss changes (feet at 1400, 740 of the scene's 1920 x 1080, 600 tall)
      const q = AW / 1920, bx = X + 1400 * q, by = Y + TITLE + 740 * q;
      ctx.fillStyle = 'rgba(30,25,15,0.3)'; ctx.beginPath(); ctx.ellipse(bx, by - 4, 150 * q * 1.5, 14, 0, 0, Math.PI * 2); ctx.fill();
      drawSprite(ctx, N.boss, bx, by, { h: 600 * q, raw: true });
    }
    ctx.fillStyle = '#c9a35a'; ctx.fillRect(X, Y + TITLE - 2, WW, 3); ctx.fillRect(X + AW - 1, Y + TITLE, 3, AH);
    // the right side: portrait + name, story, details, choices
    const ry = Y + TITLE + 14;
    drawSprite(ctx, N.icon, RX + 50, ry + 50, { h: 100, ax: 0.5, ay: 0.5, raw: true });
    text(ctx, N.name, RX + 116, ry + 50, { size: 30, font: 'body', weight: 900, color: '#fff6e0', align: 'left', sw: 0, maxWidth: RI - 116 });
    wrapText(ctx, N.text, RX, ry + 134, RI, 38, { size: 26, weight: 600, color: '#f6ead0' });
    const dy = this.rects[0].y - 66;
    if (N.danger) text(ctx, `ระวัง: ${N.danger}`, RX, dy, { size: 21, font: 'body', weight: 800, color: '#ffb08a', align: 'left', sw: 0, maxWidth: RI });
    if (N.reward) text(ctx, `รางวัล: ${N.reward}`, RX, dy + 32, { size: 21, font: 'body', weight: 800, color: '#ffe29a', align: 'left', sw: 0, maxWidth: RI });
    N.choices.forEach((c, i) => {
      const r = this.rects[i], hot = this.sel === i;
      roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.fillStyle = hot ? '#6a4a22' : '#3a2c20'; ctx.fill(); ctx.lineWidth = hot ? 3 : 2; ctx.strokeStyle = hot ? '#ffd27a' : '#8a7040'; ctx.stroke();
      text(ctx, c.label, r.x + r.w / 2, r.y + 24, { size: 27, font: 'body', weight: 900, color: hot ? '#fff6d0' : '#f0e0c0', sw: 0, maxWidth: r.w - 24 });
      text(ctx, this.err && c.id === this.errId ? this.err : c.hint, r.x + r.w / 2, r.y + 51, { size: 19, font: 'body', weight: 700, color: this.err && c.id === this.errId ? '#ffb0a0' : '#c9b48a', sw: 0, maxWidth: r.w - 24 });
    });
    ctx.restore();
  }
}
