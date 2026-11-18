// THE STORE window v2 (data/store.js, user 2026-11-04: "ออกแบบหน้าใหม่ ให้มีหน้าเติมซื้อ star token ปกติด้วย"): page 1 = Premium + the two small packs, page 2 = every Star Token pack. Opened from the top icon next to the Market. Art assets/src/store_ui.
import { act } from '../game/acts.js';   // paid actions go through the server
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { drawSprite, drawCover, text, roundRect, panel, glow, measure } from '../core/render.js';
import { clamp } from '../core/math.js';
import { TOPUPS } from '../data/store.js';
import { PETS, petBonusText } from '../data/pets.js';
import { isPremium, premiumLeftMs, premiumPrice, premiumDays, premiumBuffMain, premiumBuffHours, premiumBuffsPerDay, premiumRefillsPerDay, premiumRefillStamina, premiumRefillAt } from '../game/premium.js';
import { buyPremium } from '../game/premium_act.js';
import { AUTO_ICON } from '../game/autoplay.js';

export const GO_TEXT_Y = 0.093;   // ui/go_btn: the middle of its red plate sits this share of its height under the picture's middle
const WW = 1800, WH = 900, X = (W - WW) / 2, Y = (H - WH) / 2 + 14, CY = Y + 150, CH = WH - 180, CLOSE = { x: X + WW - 6, y: Y + 6, r: 40 };
const TABS = [{ th: 'แนะนำ · Featured' }, { th: 'เติมเงิน · Top Up' }], tabRect = (i) => ({ x: X + 30 + i * 330, y: Y + 62, w: 316, h: 72 });
const INK = '#4a2a10', SOFT = '#7a5a34', RED = '#a0200f', GOLD = '#ffe89a';
const num = (n) => n.toLocaleString('en-US'), STAR_ART = 'items/star_token';
/** The cards of a page: {x, w, kind, pack?}. */
function cards(page) {
  if (page === 0) { const L = TOPUPS.filter((u) => u.front), w0 = 700, w = (WW - 60 - w0 - 40) / 2; return [{ kind: 'premium', x: X + 30, w: w0 }].concat(L.map((u, i) => ({ kind: 'pack', pack: u, x: X + 30 + w0 + 20 + i * (w + 20), w }))); }
  const w = (WW - 60 - 16 * 4) / 5; return TOPUPS.map((u, i) => ({ kind: 'pack', pack: u, x: X + 30 + i * (w + 16), w }));
}
const btnOf = (c) => { const w = Math.min(c.w - 24, 400), h = w / 3.36; return { x: c.x + (c.w - w) / 2, y: CY + CH - h - 10, w, h }; };

export class StorePop {
  constructor(hub, profile) { this.hub = hub; this.game = hub.game; this.p = profile; this.t = 0; this.page = 0; this.sel = 0; this.msg = ''; this.mx = -1; this.my = -1; }
  close() { this.game.audio.sfx('ui_back'); this.hub.storePop = null; }
  setPage(i) { if (i !== this.page) { this.page = i; this.sel = 0; this.msg = ''; this.game.audio.sfx('ui_move'); } }
  choose(c) {
    const g = this.game;
    if (c.kind === 'premium') {
      act(g, 'premium.buy', {}, (r) => {
      if (!r.ok) { this.msg = r.msg; g.audio.sfx('ui_back'); return; }
      this.msg = 'เป็นบัญชีพรีเมียมแล้ว ไปรับของที่ Jinli ได้เลย'; g.audio.sfx('blessing'); if (g.persist) g.persist(); });
      return;
    }
    this.topUp(c.pack);
  }
  /** Top-up. In the ANDROID app: Google Play (game/play_billing.js). In a BROWSER: Stripe Checkout (game/web_pay.js,
   *  user 2026-11-14 "สำหรับหน้าเว็บเท่านั้น"). Either way the SERVER checks the payment and pays the pack - never this file. */
  topUp(pack) {
    if (!pack || this.busy) return;
    const app = !!(globalThis.Capacitor && globalThis.Capacitor.isNativePlatform && globalThis.Capacitor.isNativePlatform());
    this.busy = true; this.msg = app ? 'กำลังเปิด Google Play...' : 'กำลังเปิดหน้าชำระเงิน...';
    const buy = app ? import('../game/play_billing.js').then((B) => B.buyPack(this.game, pack.id))
      : import('../game/web_pay.js').then((W) => W.buyPack(this.game, pack.id));
    buy.then((r) => {
      if (r && r.leaving) return;   // the browser is on its way to Stripe: keep the message until the page goes
      this.busy = false; this.msg = r.msg || '';
      this.game.audio.sfx(r.ok ? 'blessing' : 'ui_back');
    }).catch(() => { this.busy = false; this.msg = 'เติมเงินไม่สำเร็จ'; this.game.audio.sfx('ui_back'); });
  }
  update(dt) {
    this.t += dt; if (this.t < 0.25) return;
    const m = input.menuAny ? input.menuAny() : {}, mouse = input.mouse || { x: -1, y: -1 }, click = !!(input.menu('kb1') || {}).click, C = cards(this.page), n = C.length;
    const inR = (r) => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h;
    if (click && Math.hypot(mouse.x - CLOSE.x, mouse.y - CLOSE.y) <= CLOSE.r) { this.close(); return; }
    if (click) for (let i = 0; i < TABS.length; i++) if (inR(tabRect(i))) { this.setPage(i); return; }
    const hit = C.findIndex((c) => inR(btnOf(c)));
    if (hit >= 0 && (mouse.x !== this.mx || mouse.y !== this.my)) this.sel = hit;
    this.mx = mouse.x; this.my = mouse.y;
    if (m.left) this.sel = (this.sel + n - 1) % n;
    if (m.right) this.sel = (this.sel + 1) % n;
    if (input.pressedKey('KeyQ') || input.pressedKey('KeyE') || m.up || m.down) { this.setPage(1 - this.page); return; }
    if (m.back || input.pressedKey('Escape')) { this.close(); return; }
    if ((click && hit >= 0) || m.confirm) this.choose(C[click && hit >= 0 ? hit : this.sel]);
  }
  frame(ctx, c, hot, best) {
    const X0 = c.x, W0 = c.w;
    if (hot || best) glow(ctx, X0 + W0 / 2, CY + CH / 2, W0 * 0.78, '#ffd76a', hot ? 0.5 : 0.32);
    const rim = ctx.createLinearGradient(0, CY, 0, CY + CH); rim.addColorStop(0, hot ? '#fff0a0' : '#f6d27a'); rim.addColorStop(0.5, hot ? '#ffc830' : '#c8922e'); rim.addColorStop(1, hot ? '#fff0a0' : '#f0c868');
    roundRect(ctx, X0, CY, W0, CH, 20); ctx.fillStyle = rim; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#5a2a08'; ctx.stroke();
    const body = ctx.createLinearGradient(0, CY, 0, CY + CH); body.addColorStop(0, '#fffaec'); body.addColorStop(1, '#f8e6bc');
    roundRect(ctx, X0 + 7, CY + 7, W0 - 14, CH - 14, 14); ctx.fillStyle = body; ctx.fill();
    ctx.save(); roundRect(ctx, X0 + 7, CY + 7, W0 - 14, 80, 14); ctx.clip(); const g = ctx.createLinearGradient(0, CY, 0, CY + 90); g.addColorStop(0, '#d8341e'); g.addColorStop(1, '#7e1006'); ctx.fillStyle = g; ctx.fillRect(X0, CY, W0, 96);
    ctx.globalAlpha *= 0.16; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2; for (let x = X0 - 80; x < X0 + W0; x += 26) { ctx.beginPath(); ctx.moveTo(x, CY + 90); ctx.lineTo(x + 80, CY); ctx.moveTo(x + 80, CY + 90); ctx.lineTo(x, CY); ctx.stroke(); }   // lattice
    ctx.restore();
    ctx.fillStyle = '#e8b84a'; ctx.fillRect(X0 + 7, CY + 86, W0 - 14, 4);
    // gold corners
    ctx.strokeStyle = '#c8922e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const [x, y, dx, dy] of [[X0 + 18, CY + CH - 18, 1, -1], [X0 + W0 - 18, CY + CH - 18, -1, -1]]) { ctx.beginPath(); ctx.moveTo(x, y + dy * 30); ctx.lineTo(x, y); ctx.lineTo(x + dx * 30, y); ctx.stroke(); }
  }
  /** The art's little stage: deep red, slow see-through rays, twinkling sparkles. */
  stage(ctx, c, y, h, T, i, gold) {
    const x = c.x + 16, w = c.w - 32, cx = c.x + c.w / 2, cy = y + h / 2;
    ctx.save(); roundRect(ctx, x, y, w, h, 14); ctx.clip();
    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.72); bg.addColorStop(0, gold ? '#ffcf5a' : '#e8723a'); bg.addColorStop(0.55, gold ? '#c8541a' : '#a8281a'); bg.addColorStop(1, '#4a0c0a'); ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
    ctx.translate(cx, cy); ctx.rotate(T * 0.15 + i); const R = Math.max(w, h);
    for (let k = 0; k < 10; k++) { ctx.rotate(Math.PI / 5); ctx.fillStyle = 'rgba(255,226,140,0.1)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-R * 0.13, R); ctx.lineTo(R * 0.13, R); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = '#e8b84a'; roundRect(ctx, x, y, w, h, 14); ctx.stroke();
    return () => {   // sparkles go over the art
      for (let k = 0; k < 7; k++) {
        const a = (Math.sin(T * 2.2 + k * 1.9 + i) + 1) / 2, sx = x + 16 + ((k * 73 + i * 41) % Math.max(1, w - 32)), sy = y + 14 + ((k * 47 + i * 29) % Math.max(1, h - 28)), r = 5 + a * 9;
        ctx.fillStyle = `rgba(255,248,210,${0.25 + a * 0.7})`; ctx.beginPath();
        for (let q = 0; q < 8; q++) { const rr = q % 2 ? r * 0.22 : r, an = q * Math.PI / 4; ctx[q ? 'lineTo' : 'moveTo'](sx + Math.cos(an) * rr, sy + Math.sin(an) * rr); }
        ctx.closePath(); ctx.fill();
      }
    };
  }
  /** Star Token icon + a number, centred on cx. */
  starAmount(ctx, cx, y, n, size, color = RED, sw = 0) {
    const s = String(n), tw = measure(ctx, s, size, 'body', 900), ih = size * 1.15, tot = ih + 10 + tw, x0 = cx - tot / 2;
    if (assets.has(STAR_ART)) drawSprite(ctx, STAR_ART, x0 + ih / 2, y, { h: ih, ay: 0.5, raw: true });
    text(ctx, s, x0 + ih + 10, y, { size, font: 'body', weight: 900, color, stroke: '#4a0c08', sw, align: 'left' });
  }
  button(ctx, c, label, hot, size = 38, star = false) {
    const r = btnOf(c), cx = r.x + r.w / 2, cy = r.y + r.h / 2, s = hot ? 1.04 : 1, h = r.h * s;
    if (hot) glow(ctx, cx, cy, r.w * 0.7, '#ffb84a', 0.3);
    if (assets.has('ui/go_btn')) drawSprite(ctx, 'ui/go_btn', cx, cy, { h, ay: 0.5, raw: true });
    if (star) this.starAmount(ctx, cx, cy + h * GO_TEXT_Y, label, size, GOLD, 6);
    else text(ctx, label, cx, cy + h * GO_TEXT_Y, { size, font: 'body', weight: 900, color: GOLD, stroke: '#4a0c08', sw: 6, maxWidth: r.w * 0.62 });
  }
  packCard(ctx, c, hot, T, i) {
    const u = c.pack, cx = c.x + c.w / 2, wide = c.w > 400, stageY = CY + 100, stageH = wide ? 240 : 196, artH = stageH - 26;
    this.frame(ctx, c, hot, u.best);
    text(ctx, u.title, cx, CY + 47, { size: wide ? 42 : 33, font: 'body', weight: 900, color: '#fff2c0', stroke: '#3a0a06', sw: 5, maxWidth: c.w - 30 });
    const spark = this.stage(ctx, c, stageY, stageH, T, i, u.best);
    if (assets.has(u.art)) drawSprite(ctx, u.art, cx, stageY + stageH / 2 + Math.sin(T * 2 + i) * 4, { h: artH, ay: 0.5, raw: true });
    spark();
    if (u.bonus) {   // the bonus as a red seal on the stage
      const t = `+${num(u.bonus)}`, bw = measure(ctx, t, 24, 'body', 900) + 28;
      roundRect(ctx, c.x + c.w - 22 - bw, stageY + 8, bw, 38, 10); ctx.fillStyle = '#b01a10'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd76a'; ctx.stroke();
      text(ctx, t, c.x + c.w - 22 - bw / 2, stageY + 27, { size: 24, font: 'body', weight: 900, color: '#fff2c0', sw: 0 });
    }
    if (u.best) { roundRect(ctx, c.x + 24, stageY + 8, 122, 38, 10); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#7a3a08'; ctx.stroke(); text(ctx, 'คุ้มที่สุด', c.x + 85, stageY + 27, { size: 22, font: 'body', weight: 900, color: '#5a1a06', sw: 0 }); }
    // what you get: the Star Token icon + the number
    const y = stageY + stageH + 44;
    this.starAmount(ctx, cx, y, num(u.stars), wide ? 58 : 48);
    text(ctx, 'Star Token', cx, y + 40, { size: wide ? 24 : 21, font: 'body', weight: 800, color: SOFT, sw: 0 });
    // the gifts, each with its picture
    let gy = y + 62; const top = btnOf(c).y - 8;
    ctx.fillStyle = '#c8922e'; ctx.fillRect(c.x + 26, gy + 11, c.w / 2 - 74, 3); ctx.fillRect(cx + 48, gy + 11, c.w / 2 - 74, 3);
    text(ctx, 'ของแถม', cx, gy + 12, { size: 21, font: 'body', weight: 900, color: RED, sw: 0 }); gy += 26;
    const rowH = Math.min(wide ? 74 : 62, (top - gy) / u.gifts.length);
    for (const g of u.gifts) {
      roundRect(ctx, c.x + 16, gy, c.w - 32, rowH - 5, 10); ctx.fillStyle = '#ffeec0'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#d8aa58'; ctx.stroke();
      if (assets.has(g.art)) drawSprite(ctx, g.art, c.x + 46, gy + (rowH - 5) / 2, { h: rowH - 10, ay: 0.5, raw: true });
      text(ctx, g.pet && PETS[g.pet] ? `${g.text} ${petBonusText(PETS[g.pet].stats)}` : g.text, c.x + (wide ? 96 : 80), gy + (rowH - 5) / 2, { size: wide ? 26 : 20, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: c.w - (wide ? 122 : 106) });
      gy += rowH;
    }
    this.button(ctx, c, `${num(u.baht)} บาท`, hot, wide ? 40 : 32);
  }
  premiumCard(ctx, c, hot, T) {
    const p = this.p, on = isPremium(p), cx = c.x + c.w / 2, tx = c.x + 300;
    this.frame(ctx, c, hot, true);
    text(ctx, 'บัญชีพรีเมียม', cx, CY + 50, { size: 46, font: 'body', weight: 900, color: '#fff2c0', stroke: '#3a0a06', sw: 5 });
    { const sp = this.stage(ctx, { x: c.x + 2, w: 290 }, CY + 112, 316, T, 9, true); if (assets.has('ui/premium_seal')) drawSprite(ctx, 'ui/premium_seal', c.x + 147, CY + 270 + Math.sin(T * 2) * 4, { h: 230, ay: 0.5, raw: true }); sp(); }
    text(ctx, on ? `เหลืออีก ${Math.ceil(premiumLeftMs(p) / 86400000)} วัน` : `${premiumDays()} วัน`, c.x + 147, CY + 458, { size: 36, font: 'body', weight: 900, color: on ? '#1f7a34' : RED, sw: 0 });
    const row = (art, head, sub, y) => {
      roundRect(ctx, tx, y, c.w - 320, 104, 14); ctx.fillStyle = '#f6e4b8'; ctx.fill();
      if (assets.has(art)) drawSprite(ctx, art, tx + 58, y + 52, { h: 88, ay: 0.5, raw: true });
      text(ctx, head, tx + 122, y + 26, { size: 28, font: 'body', weight: 900, color: RED, sw: 0, align: 'left', maxWidth: c.w - 456 });
      sub.forEach((s, i) => text(ctx, s, tx + 122, y + 56 + i * 26, { size: 20, font: 'body', weight: 700, color: INK, sw: 0, align: 'left', maxWidth: c.w - 456 }));
    };
    row('ui/premium_buff', 'พรปลาทอง', [`ค่าพลังหลัก +${premiumBuffMain()} นาน ${premiumBuffHours()} ชม.`, `วันละ ${premiumBuffsPerDay()} ครั้ง · ใช้ใน PvP ไม่ได้`], CY + 112);
    row('ui/premium_fish', 'ปลาย่างเติมพลัง', [`Stamina +${premiumRefillStamina()} · AT +${premiumRefillAt()}`, `วันละ ${premiumRefillsPerDay()} ครั้ง`], CY + 224);
    row(AUTO_ICON, 'Auto Play', ['กดปุ่ม AUTO ให้ทัพเล่นเองได้', 'เฉพาะสมาชิกพรีเมียม'], CY + 336);   // user 2026-11-05
    text(ctx, 'รับของได้ที่ Jinli ในค่าย', tx + (c.w - 320) / 2, CY + 456, { size: 22, font: 'body', weight: 800, color: SOFT, sw: 0, maxWidth: c.w - 330 });
    this.button(ctx, c, String(premiumPrice()), hot, 44, true);
  }
  render(ctx) {
    const k = clamp(this.t / 0.25, 0, 1), p = this.p, T = this.t, C = cards(this.page);
    ctx.save();
    ctx.fillStyle = `rgba(6,6,12,${0.65 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = k; ctx.translate(0, (1 - k) * 30);
    roundRect(ctx, X - 10, Y - 10, WW + 20, WH + 20, 22); ctx.fillStyle = '#7a1a10'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#e8b84a'; ctx.stroke();
    ctx.save(); roundRect(ctx, X, Y, WW, WH, 14); ctx.clip();
    if (assets.has('ui/huntbook/hall_bg')) drawCover(ctx, 'ui/huntbook/hall_bg', X, Y, WW, WH); else { ctx.fillStyle = '#5a1a10'; ctx.fillRect(X, Y, WW, WH); }
    ctx.fillStyle = 'rgba(30,8,4,0.3)'; ctx.fillRect(X, Y, WW, WH);
    ctx.restore();
    panel(ctx, X + WW / 2 - 330, Y - 56, 660, 118, 'wood', { seed: 61 });
    text(ctx, 'STAR TREASURY', X + WW / 2, Y - 14, { size: 50, color: '#fff2c0', stroke: '#3a0a06', sw: 6 });   // the game's other big titles (HEROES, SHRINE) are English
    text(ctx, 'ร้านค้าสมบัติ · เติมเงิน', X + WW / 2, Y + 30, { size: 24, font: 'body', weight: 800, color: '#ffd76a', stroke: '#3a0a06', sw: 4 });
    TABS.forEach((b, i) => {
      const r = tabRect(i), on = this.page === i;
      roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fillStyle = on ? '#c22a18' : 'rgba(50,20,12,0.9)'; ctx.fill(); ctx.lineWidth = on ? 5 : 3; ctx.strokeStyle = on ? '#ffd76a' : '#a8803a'; ctx.stroke();
      text(ctx, b.th, r.x + r.w / 2, r.y + r.h / 2, { size: 31, font: 'body', weight: 900, color: on ? '#fff2c0' : '#d8c8a8', sw: on ? 4 : 0, stroke: '#3a0a06', maxWidth: r.w - 24 });
    });
    const wx = X + WW - 400;
    roundRect(ctx, wx, Y + 70, 330, 58, 29); ctx.fillStyle = 'rgba(40,16,10,0.92)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b84a'; ctx.stroke();
    if (assets.has('items/star_token')) drawSprite(ctx, 'items/star_token', wx + 36, Y + 99, { h: 46, ay: 0.5, raw: true });
    text(ctx, `${num(Math.floor(+p.stars || 0))} Star Token`, wx + 70, Y + 100, { size: 27, font: 'body', weight: 800, color: GOLD, sw: 0, align: 'left', maxWidth: 246 });
    if (this.msg) { const mw = 560, mx = X + 690; roundRect(ctx, mx, Y + 72, mw, 54, 27); ctx.fillStyle = 'rgba(40,16,10,0.92)'; ctx.fill(); text(ctx, this.msg, mx + mw / 2, Y + 100, { size: 25, font: 'body', weight: 800, color: '#ffe29a', sw: 0, maxWidth: mw - 40 }); }
    C.forEach((c, i) => { const hot = this.sel === i; if (c.kind === 'premium') this.premiumCard(ctx, c, hot, T); else this.packCard(ctx, c, hot, T, i); });
    ctx.beginPath(); ctx.arc(CLOSE.x, CLOSE.y, CLOSE.r, 0, Math.PI * 2); ctx.fillStyle = '#a0200f'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#ffd76a'; ctx.stroke();
    text(ctx, 'X', CLOSE.x, CLOSE.y + 2, { size: 38, color: '#fff2c0', stroke: '#3a0a06', sw: 4 });
    ctx.restore();
  }
}
