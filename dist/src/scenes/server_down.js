// No server, no game (user 2026-11-05: "บังคับล็อกอิน"): tries again by itself.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, panel } from '../core/render.js';
import { chunky } from './screens_ui.js';
import { api } from '../game/online.js';

export default class ServerDownScene {
  constructor(game) { this.game = game; this.next = 5; this.busy = false; }
  enter(params = {}) { this.next = 5; this.busy = false; this.kicked = params.kicked || null; this.game.save && this.kicked && import('../game/cloud_save.js').then((C) => C.flushSave(this.game)).catch(() => null); }
  update(dt) {
    if (this.kicked) { const m = input.menuAny(); if ((m.confirm || m.click) && globalThis.location) { this.kicked = null; globalThis.location.reload(); } return; }   // this device takes the account back
    if (this.busy || (this.next -= dt) > 0) return;
    this.busy = true;
    api('/api/me').then((r) => { this.busy = false; this.next = 5; if (!r.offline && globalThis.location) globalThis.location.reload(); }).catch(() => { this.busy = false; this.next = 5; });
  }
  render(ctx) {
    ctx.fillStyle = '#100a0c'; ctx.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    panel(ctx, cx - 480, cy - 170, 960, 340, 'parchment', { seed: 72 });
    panel(ctx, cx - 340, cy - 230, 680, 108, 'wood', { seed: 31 });
    chunky(ctx, this.kicked ? 'หลุดจากเกม' : 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้', cx, cy - 178, 50, { gradient: ['#fff8d8', '#ffd76a'], maxWidth: 620 });
    if (this.kicked) {
      text(ctx, this.kicked === 'gm' ? 'ทีมงานนำบัญชีนี้ออกจากเกม' : 'บัญชีนี้เข้าเล่นจากเครื่องอื่นแล้ว', cx, cy - 40, { size: 38, font: 'body', weight: 800, color: '#5a3a1c', sw: 0 });
      text(ctx, 'คลิกเพื่อกลับเข้าเล่นที่เครื่องนี้', cx, cy + 40, { size: 30, font: 'body', weight: 700, color: '#7a5532', sw: 0 });
      return;
    }
    text(ctx, 'เกมนี้ต้องออนไลน์ระหว่างเล่น', cx, cy - 40, { size: 38, font: 'body', weight: 800, color: '#5a3a1c', sw: 0 });
    text(ctx, 'กำลังลองเชื่อมต่อใหม่อัตโนมัติ...', cx, cy + 40, { size: 30, font: 'body', weight: 700, color: '#7a5532', sw: 0 });
  }
}
