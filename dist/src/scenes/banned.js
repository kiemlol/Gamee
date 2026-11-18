// BANNED screen (user 2026-11-05: "แบนคือจะเข้าเกมไม่ได้ขึ้นว่าถูกแบน จำนวนกี่วัน เมื่อถึงกำหนดจะเข้าได้อีก"). Nothing to press: the game goes on by itself when the time is up or a GM lifts the ban. Ban rules: server/online.mjs, client: game/online.js banOf / banGate.
import { W, H } from '../core/engine.js';
import { text, panel } from '../core/render.js';
import { chunky } from './screens_ui.js';
import { banGate, banOf, banLeftText } from '../game/online.js';

const RECHECK = 30;   // seconds between asking the server
export default class BannedScene {
  constructor(game) { this.game = game; this.t = 0; this.next = RECHECK; this.left = false; }
  enter() { this.t = 0; this.next = RECHECK; this.left = false; if (this.game.audio && this.game.audio.music) this.game.audio.music('title'); }
  free() { if (this.left) return; this.left = true; if (globalThis.location && !globalThis.__HEADLESS__) globalThis.location.reload(); else this.game.goto('title', {}, 'fade'); }   // through the login check again
  update(dt) {
    this.t += dt;
    if (this.left) return;
    if (!banOf(this.game)) { this.free(); return; }
    if ((this.next -= dt) <= 0) { this.next = RECHECK; banGate(this.game).then((b) => { if (!b) this.free(); }).catch(() => {}); }
  }
  render(ctx) {
    ctx.fillStyle = '#100a0c'; ctx.fillRect(0, 0, W, H);
    const b = banOf(this.game); if (!b) return;
    const cx = W / 2, cy = H / 2;
    panel(ctx, cx - 480, cy - 240, 960, 480, 'parchment', { seed: 71 });
    panel(ctx, cx - 340, cy - 300, 680, 108, 'wood', { seed: 31 });
    chunky(ctx, 'บัญชีนี้ถูกแบน', cx, cy - 248, 58, { gradient: ['#fff8d8', '#ffd76a'] });
    text(ctx, `ID: ${b.id || '-'}`, cx, cy - 130, { size: 34, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, maxWidth: 860 });
    text(ctx, `เหลืออีก ${banLeftText(b.until)}`, cx, cy - 50, { size: 62, font: 'body', weight: 900, color: '#a8200c', sw: 0, maxWidth: 860 });
    const d = new Date(+b.until), when = `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    text(ctx, `เข้าเกมได้อีกครั้ง ${when}`, cx, cy + 40, { size: 34, font: 'body', weight: 700, color: '#5a3a1c', sw: 0, maxWidth: 860 });
    if (b.reason) text(ctx, `เหตุผล: ${b.reason}`, cx, cy + 110, { size: 28, font: 'body', weight: 700, color: '#7a5532', sw: 0, maxWidth: 860 });
  }
}
