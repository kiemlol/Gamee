// JINLI the fish seller (จินหลี่, user 2026-11-04: "Harbor Fish Seller ให้เอามาเป็น NPC ตัวใหม่ ยืนในหน้าหลัก ตรงป้าย adventure ... ไม่ต้องเดิน"): she stands where the signpost was and opens the Premium window (game/premium.js). Art assets/img/npc/jinli_0 (from NPCTOWN women6_cf_06_fish_monger).
// Window v2 (user: "ทำ ui ใหม่"): her harbour stall as the picture, the Chinese plaque + parchment of the rest of the game, one card per reward with its own art, the red GO! GO! plaque as the main button. Art assets/src/premium_ui.
import { act } from '../game/acts.js';   // paid actions go through the server
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { drawSprite, drawCover, text, wrapText, roundRect, panel, glow } from '../core/render.js';
import { clamp } from '../core/math.js';
import { premiumPrice, premiumDays, isPremium, premiumLeftMs, buffLeftMs, buffsLeft, refillsLeft, takeBuff, premiumBuffMain, premiumBuffHours, premiumBuffsPerDay, premiumRefillsPerDay, premiumRefillStamina, premiumRefillAt } from '../game/premium.js';
import { buyPremium, takeRefill } from '../game/premium_act.js';
import { AUTO_ICON } from '../game/autoplay.js';
import { speechBubble } from './hub_ui.js';
import { say as speak, tr } from '../core/i18n.js';

export const JINLI_H = 150, JINLI_NAME = 'Jinli';   // her own English name over her head, like Neko (user 2026-11-06); 'Premium' is the station label when you walk up (hub_layout.js)
// Like the other camp NPCs (user 2026-11-04: "ชื่อ eng พูดด้วย ทำท่าทาง แต่ไม่เดิน"): name tag, speech bubbles, turns to the hero, chops fish with her hammer; never walks. Frames npc/jinli_0..2 = idle, hammer up, hammer down. Cosmetic: Math.random is fine.
const HERO_TAG = 150 + 20;   // same height + look as the camp heroes' tags (hub.js HERO_H + 20)
// English like every camp NPC (user 2026-11-06: "ปรับให้เหมือน neko"); Thai in i18n/th_town.js
const LINES = ['Fresh fish, fresh fish!', 'The fish are so plump today, look!', 'Who wants some grilled fish?', 'Premium members, come and get your blessing!', 'Tap it gently so the fish stays firm.', 'The sea breeze is lovely and cool today.', 'Eat fish and you fight better. Trust me!'];
const GREET = ['There you are, {name}! What will it be today?', 'Hey {name}, come have a look at the fish!', 'Eat some fish before the battle, {name}!'];
const S = { x: 1650, y: 790, facing: -1, chop: 0, bubble: null, greetCd: 2, lineCd: 6, chopCd: 3, near: false };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function jinliSay(line, dur = 3.2) { S.bubble = { text: line, t: 0, dur }; }
/** Her hammer: up, then down. */
const chop = () => { S.chop = 0.7; };
export function jinliHubUpdate(hub, dt) {
  const P = hub.player; if (!P) return;
  S.chop = Math.max(0, S.chop - dt); S.greetCd -= dt; S.lineCd -= dt; S.chopCd -= dt;
  if (S.bubble) { S.bubble.t += dt; if (S.bubble.t >= S.bubble.dur) S.bubble = null; }
  S.near = Math.hypot(P.x - S.x, P.y - S.y) < 240;
  S.facing = S.near ? (P.x >= S.x ? 1 : -1) : -1;
  if (S.chopCd <= 0) { S.chopCd = 2.5 + Math.random() * 5; chop(); }
  const name = (hub.profile && hub.profile.name) || 'friend';
  if (S.near && S.greetCd <= 0 && !S.bubble) { S.greetCd = 20 + Math.random() * 8; jinliSay(speak(pick(GREET)).replace(/\{name\}/g, name), 3); chop(); }
  else if (S.lineCd <= 0 && !S.bubble && Math.random() < dt * (S.near ? 0.35 : 0.1)) { S.lineCd = 12 + Math.random() * 8; jinliSay(pick(LINES), 3.4); }
}
/** World UI pass: speech bubble or English name over her. */
export function jinliHubRender(ctx, hub) {
  if (!hub.profile) return;
  const top = S.y - JINLI_H - 14;
  if (S.bubble) {
    const b = S.bubble, pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
    speechBubble(ctx, String(b.text), S.x, top, { size: 21, maxW: 260, pop: Math.max(0.2, pop), alpha: Math.min(1, (b.dur - b.t) / 0.3), fill: '#fff4ec', border: '#1a4a7a' });
  } else if (hub.near !== 'jinli') text(ctx, JINLI_NAME, S.x, S.y - HERO_TAG, { size: 22, font: 'body', weight: 800, color: '#f6ead0', stroke: '#1a0d06', sw: 5 });
}
export function drawJinli(ctx, p, t) {
  S.x = p.x; S.y = p.y;
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 34, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  const f = S.chop > 0.35 ? 1 : S.chop > 0 ? 2 : 0, id = 'npc/jinli_' + f, art = assets.has(id) ? id : 'npc/jinli_0';   // one scale for all frames: the art is 300 px tall when idle
  if (assets.has(art)) { const im = assets.img(art); drawSprite(ctx, art, p.x, p.y, { h: JINLI_H * ((im && im.height) || 300) / 300, flip: S.facing > 0, sy: f ? 1 : 1 + (0.5 + 0.5 * Math.sin(t * 2.4)) * 0.02 }); }
}

const WW = 1560, WH = 860, X = (W - WW) / 2, Y = (H - WH) / 2 + 10;
const PX = X + 590, PY = Y + 92, PW = WW - 620, PH = WH - 122;   // the parchment on the right
const CARD = { x: PX + 34, w: PW - 68, h: 178 }, CLOSE = { x: X + WW - 8, y: Y + 8, r: 40 };
const clock = (ms) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h > 0 ? `${h} ชม. ${m} นาที` : `${m} นาที`; };
const INK = '#4a2a10', SOFT = '#7a5a34', RED = '#a0200f';

export class PremiumPop {
  constructor(hub, profile) { this.hub = hub; this.game = hub.game; this.p = profile; this.t = 0; this.sel = 0; this.msg = ''; this.mx = -1; this.my = -1; }
  close() { this.game.audio.sfx('ui_back'); this.hub.premiumPop = null; }
  /** The pressable things right now: card buttons + the month button. */
  list() {
    const p = this.p, on = isPremium(p), bl = buffLeftMs(p), b = buffsLeft(p), r = refillsLeft(p), Y0 = PY + 92, L = [];
    if (on) {
      L.push({ id: 'buff', label: bl > 0 ? clock(bl) : 'รับพร', off: bl > 0 || b <= 0, rect: { x: CARD.x + CARD.w - 216, y: Y0 + 50, w: 196, h: 78 } });
      L.push({ id: 'refill', label: 'รับเลย', off: r <= 0, rect: { x: CARD.x + CARD.w - 216, y: Y0 + CARD.h + 16 + 50, w: 196, h: 78 } });
    }
    L.push({ id: 'buy', label: on ? `ต่ออายุ ${premiumDays()} วัน` : `สมัคร ${premiumDays()} วัน`, off: (+p.stars || 0) < premiumPrice(), main: true, rect: { x: PX + PW / 2 - 230, y: PY + PH - 148, w: 460, h: 118 } });
    return L;
  }
  choose(id) {
    const g = this.game, p = this.p;
    act(g, 'premium.' + (id === 'buy' ? 'buy' : id === 'buff' ? 'buff' : 'refill'), {}, (r) => this.afterChoose(id, r));
  }
  afterChoose(id, r) {
    const g = this.game;
    if (!r.ok) { this.msg = r.msg; g.audio.sfx('ui_back'); return; }
    this.msg = id === 'buy' ? 'เป็นบัญชีพรีเมียมแล้ว' : id === 'buff' ? 'รับพรแล้ว ไปสู้ได้เลย' : 'เติมพลังแล้ว';
    g.audio.sfx('blessing'); if (g.persist) g.persist();
    chop(); jinliSay(id === 'buff' ? 'โชคดีนะ! สู้ให้เต็มที่!' : id === 'refill' ? 'ปลาย่างร้อนๆ รับไปเลย!' : 'ขอบใจนะ แวะมาทุกวันเลยล่ะ!', 3);
  }
  update(dt) {
    this.t += dt; if (this.t < 0.25) return;
    const L = this.list(), n = L.length, m = input.menuAny ? input.menuAny() : {}, mouse = input.mouse || { x: -1, y: -1 }, click = !!(input.menu('kb1') || {}).click;
    if (click && Math.hypot(mouse.x - CLOSE.x, mouse.y - CLOSE.y) <= CLOSE.r) { this.close(); return; }
    const hit = L.findIndex((b) => mouse.x >= b.rect.x && mouse.x <= b.rect.x + b.rect.w && mouse.y >= b.rect.y && mouse.y <= b.rect.y + b.rect.h);
    if (hit >= 0 && (mouse.x !== this.mx || mouse.y !== this.my)) this.sel = hit;
    this.mx = mouse.x; this.my = mouse.y; this.sel = Math.min(this.sel, n - 1);
    if (m.up || m.left) this.sel = (this.sel + n - 1) % n;
    if (m.down || m.right) this.sel = (this.sel + 1) % n;
    if (m.back || input.pressedKey('Escape')) { this.close(); return; }
    if ((click && hit >= 0) || m.confirm) this.choose(L[click && hit >= 0 ? hit : this.sel].id);
  }
  /** One reward card: its art, name, what it gives, how many are left. */
  card(ctx, y, art, name, line, left, dim) {
    ctx.fillStyle = dim ? 'rgba(120,96,64,0.14)' : 'rgba(255,248,226,0.82)'; roundRect(ctx, CARD.x, y, CARD.w, CARD.h, 16); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#c8a050'; ctx.stroke();
    glow(ctx, CARD.x + 86, y + CARD.h / 2, 90, '#ffd76a', 0.35);
    if (assets.has(art)) drawSprite(ctx, art, CARD.x + 86, y + CARD.h / 2, { h: 136, ay: 0.5, raw: true, alpha: dim ? 0.55 : 1 });
    text(ctx, name, CARD.x + 170, y + 40, { size: 34, font: 'body', weight: 900, color: RED, sw: 0, align: 'left', maxWidth: CARD.w - 400 });
    wrapText(ctx, line, CARD.x + 170, y + 78, CARD.w - 400, 30, { size: 23, weight: 700, color: INK, maxLines: 2 });
    text(ctx, left, CARD.x + 170, y + CARD.h - 26, { size: 21, font: 'body', weight: 800, color: SOFT, sw: 0, align: 'left', maxWidth: CARD.w - 400 });
  }
  button(ctx, b, hot) {
    const r = b.rect, cx = r.x + r.w / 2, cy = r.y + r.h / 2, s = hot && !b.off ? 1.05 : 1;
    if (hot && !b.off) glow(ctx, cx, cy, r.w * 0.7, '#ffb84a', 0.3);
    if (assets.has('ui/go_btn')) drawSprite(ctx, 'ui/go_btn', cx, cy, { h: r.h * s, ay: 0.5, raw: true, alpha: b.off ? 0.45 : 1 });
    text(ctx, b.label, cx, cy + r.h * s * 0.093, { size: b.main ? 42 : 28, font: 'body', weight: 900, color: b.off ? '#e8dcc8' : '#ffe89a', stroke: '#4a0c08', sw: b.main ? 7 : 5, maxWidth: r.w * 0.68 });
  }
  render(ctx) {
    const k = clamp(this.t / 0.25, 0, 1), p = this.p, on = isPremium(p), L = this.list(), T = this.t;
    ctx.save();
    ctx.fillStyle = `rgba(6,6,12,${0.62 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = k; ctx.translate(0, (1 - k) * 30);
    // her stall, framed in gold
    roundRect(ctx, X - 10, Y - 10, WW + 20, WH + 20, 22); ctx.fillStyle = '#7a1a10'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#e8b84a'; ctx.stroke();
    ctx.save(); roundRect(ctx, X, Y, WW, WH, 14); ctx.clip();
    if (assets.has('ui/premium_bg')) drawCover(ctx, 'ui/premium_bg', X, Y, WW, WH); else { ctx.fillStyle = '#7ec4e8'; ctx.fillRect(X, Y, WW, WH); }
    ctx.restore();
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(X + 290, Y + WH - 44, 170, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    if (assets.has('npc/jinli_0')) drawSprite(ctx, 'npc/jinli_0', X + 290, Y + WH - 40, { h: 640, flip: true, raw: true, sy: 1 + (0.5 + 0.5 * Math.sin(T * 2.4)) * 0.012 });
    // the title plaque
    panel(ctx, X + WW / 2 - 400, Y - 42, 800, 100, 'wood', { seed: 61 });
    text(ctx, tr("Jinli's Premium"), X + WW / 2, Y + 8, { size: 46, font: 'body', weight: 900, color: '#fff2c0', stroke: '#3a0a06', sw: 6 });
    // her words
    const say = on ? 'ปลาสดวันนี้บำรุงกำลังดีนัก กินก่อนออกศึกนะ!' : 'สมัครไว้สิ แล้วแวะมารับของดีทุกวัน!';
    roundRect(ctx, X + 30, Y + 86, 520, 92, 18); ctx.fillStyle = 'rgba(255,250,236,0.95)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#7a4a1c'; ctx.stroke();
    wrapText(ctx, say, X + 50, Y + 122, 480, 32, { size: 24, weight: 800, color: INK, maxLines: 2 });
    // the parchment: status, the two rewards, the month
    panel(ctx, PX, PY, PW, PH, 'parchment', { seed: 62 });
    if (assets.has('ui/premium_seal')) drawSprite(ctx, 'ui/premium_seal', PX + 72, PY + 48, { h: 64, ay: 0.5, raw: true, alpha: on ? 1 : 0.55 });
    text(ctx, on ? `สมาชิกพรีเมียม เหลือ ${Math.ceil(premiumLeftMs(p) / 86400000)} วัน` : 'ยังไม่ได้เป็นสมาชิก', PX + 116, PY + 50, { size: 30, font: 'body', weight: 900, color: on ? '#1f7a34' : SOFT, sw: 0, align: 'left', maxWidth: PW - 150 });
    const y0 = PY + 92, bl = buffLeftMs(p);
    this.card(ctx, y0, 'ui/premium_buff', 'พรปลาทอง', `ค่าพลังหลักทั้งทัพ +${premiumBuffMain()} นาน ${premiumBuffHours()} ชั่วโมง\nใช้ใน PvP ไม่ได้`, on ? `วันนี้เหลือ ${buffsLeft(p)}/${premiumBuffsPerDay()} ครั้ง${bl > 0 ? ' · กำลังทำงาน' : ''}` : `รับได้วันละ ${premiumBuffsPerDay()} ครั้ง`, !on);
    this.card(ctx, y0 + CARD.h + 16, 'ui/premium_fish', 'ปลาย่างเติมพลัง', `Stamina +${premiumRefillStamina()}\nAT +${premiumRefillAt()}`, on ? `วันนี้เหลือ ${refillsLeft(p)}/${premiumRefillsPerDay()} ครั้ง` : `รับได้วันละ ${premiumRefillsPerDay()} ครั้ง`, !on);
    // Auto Play comes with the account (user 2026-11-05: "ให้ไปบอกในหน้าขายพรีเมี่ยมด้วยว่าจะใช้ระบบ auto play ได้"): nothing to collect, so no button
    const ya = y0 + 2 * (CARD.h + 16), yh = 80;
    ctx.fillStyle = on ? 'rgba(255,248,226,0.82)' : 'rgba(120,96,64,0.14)'; roundRect(ctx, CARD.x, ya, CARD.w, yh, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#c8a050'; ctx.stroke();
    glow(ctx, CARD.x + 86, ya + yh / 2, 60, '#ffd76a', 0.3);
    if (assets.has(AUTO_ICON)) drawSprite(ctx, AUTO_ICON, CARD.x + 86, ya + yh / 2, { h: 70, ay: 0.5, raw: true, alpha: on ? 1 : 0.55 });
    text(ctx, 'Auto Play', CARD.x + 170, ya + 26, { size: 28, font: 'body', weight: 900, color: RED, sw: 0, align: 'left', maxWidth: CARD.w - 190 });
    text(ctx, on ? 'ใช้ได้แล้ว กดปุ่ม AUTO ให้ทัพเล่นเองได้เลย' : 'เฉพาะสมาชิก กดปุ่ม AUTO ให้ทัพเล่นเองได้', CARD.x + 170, ya + 58, { size: 22, font: 'body', weight: 700, color: INK, sw: 0, align: 'left', maxWidth: CARD.w - 190 });
    L.forEach((b, i) => this.button(ctx, b, this.sel === i));
    const buy = L[L.length - 1].rect;
    text(ctx, this.msg || `ใช้ ${premiumPrice()} Star Token · มีอยู่ ${Math.floor(+p.stars || 0)}`, PX + PW / 2, buy.y - 14, { size: 23, font: 'body', weight: 800, color: this.msg ? RED : INK, sw: 0, maxWidth: PW - 60 });
    // close
    ctx.beginPath(); ctx.arc(CLOSE.x, CLOSE.y, CLOSE.r, 0, Math.PI * 2); ctx.fillStyle = '#a0200f'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#ffd76a'; ctx.stroke();
    text(ctx, 'X', CLOSE.x, CLOSE.y + 2, { size: 38, color: '#fff2c0', stroke: '#3a0a06', sw: 4 });
    ctx.restore();
  }
}
