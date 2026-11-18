// WORLD CHAT panel (user 2026-11-06, design approved "สร้างเลย"): a DOM panel over the canvas, on the right edge, folded to a button.
// Tabs: โลก (everything) | ประกาศ (news lines only). Lines come over the live line (game/online.js startLive -> chatPush) and the
// last 100 are fetched on start (GET /api/chat). Sending = {t: 'chat', text} on the live line (server/chat.mjs checks everything).
// Kinds: say (a player: time, name, Lv), gacha (violet), boss (red), rank (gold), gm (blue notice). Hidden on the title / login
// screens. Typing never reaches the game: the input is a text field (core/input.js ignores keys there), touches stop at the panel.
import { wsSendRaw } from './ws.js';

const C = { game: null, el: null, list: [], open: false, tab: 'all', unread: 0, started: false, err: '', errT: 0 };
const HIDE = new Set(['boot', 'title', 'serverdown', 'login', 'account', 'loading']);
const KIND = {
  gacha: { bg: 'rgba(120,80,220,0.30)', bd: '#a98bff', ic: '✦' },
  boss: { bg: 'rgba(200,50,40,0.30)', bd: '#ff7a5a', ic: '⚔' },
  rank: { bg: 'rgba(220,160,30,0.30)', bd: '#ffd23f', ic: '♛' },
  gm: { bg: 'rgba(40,120,220,0.30)', bd: '#7ab8ff', ic: '📢' },
};
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hhmm = (t) => { try { return new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' }); } catch (e) { return ''; } };

function css() {
  if (document.getElementById('wc-style')) return;
  const s = document.createElement('style'); s.id = 'wc-style';
  s.textContent = `
  #wc-btn{position:fixed;right:10px;top:46%;z-index:60;width:54px;height:54px;border-radius:50%;border:3px solid #e8b44a;background:#3a1d10;color:#ffe8b0;font:700 22px Kanit,sans-serif;cursor:pointer;box-shadow:0 4px 0 #1a0d06;display:none;align-items:center;justify-content:center;touch-action:manipulation}
  #wc-btn b{position:absolute;top:-6px;right:-6px;min-width:22px;height:22px;border-radius:11px;background:#e0402a;color:#fff;font:700 13px Kanit,sans-serif;line-height:22px;text-align:center;padding:0 5px;border:2px solid #fff3d6}
  #wc-panel{position:fixed;right:10px;top:12vh;bottom:12vh;width:min(360px,42vw);z-index:61;display:none;flex-direction:column;background:rgba(20,12,8,0.92);border:3px solid #e8b44a;border-radius:16px;box-shadow:0 8px 24px rgba(0,0,0,.6);font-family:Kanit,sans-serif;color:#f3ead9;touch-action:auto}
  #wc-panel.on{display:flex}
  #wc-head{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid #5a4020}
  #wc-head .t{padding:4px 12px;border-radius:999px;font-size:14px;cursor:pointer;color:#c9b99c;border:1px solid transparent}
  #wc-head .t.on{background:#5a3a14;color:#ffd76a;border-color:#b8902a}
  #wc-head .x{margin-left:auto;cursor:pointer;font-size:20px;color:#e8d8b8;padding:0 6px}
  #wc-list{flex:1;overflow-y:auto;padding:8px 10px;display:flex;flex-direction:column;gap:6px;font-size:14px;line-height:1.45;overscroll-behavior:contain}
  #wc-list .m{word-break:break-word}
  #wc-list .tm{color:#8d7c63;font-size:12px;margin-right:4px}
  #wc-list .n{color:#ffd76a;font-weight:600}
  #wc-list .n.gm{color:#7ab8ff}
  #wc-list .lv{color:#a89878;font-size:12px;margin:0 4px}
  #wc-list .sys{padding:5px 8px;border-radius:10px;border:1px solid}
  #wc-foot{display:flex;gap:6px;padding:8px;border-top:1px solid #5a4020}
  #wc-in{flex:1;min-width:0;background:#0d0a07;border:1px solid #6a5030;border-radius:10px;color:#f3ead9;font:400 15px Kanit,sans-serif;padding:8px 10px;-webkit-user-select:text;user-select:text}
  #wc-send{background:linear-gradient(180deg,#e9c43c,#b8902a);border:2px solid #f6d65c;border-radius:10px;color:#241606;font:700 15px Kanit,sans-serif;padding:0 14px;cursor:pointer}
  #wc-err{color:#ff9a8a;font-size:13px;padding:0 10px 6px;min-height:0}
  `;
  document.head.appendChild(s);
}
function build() {
  css();
  // hidden from the start (user 2026-11-10: the floating chat button flashed on screen when the game opened - it was shown until watch()
  // first ran half a second later; the chat opens only from the camp icon, GM only)
  const btn = document.createElement('div'); btn.id = 'wc-btn'; btn.title = 'แชทโลก'; btn.innerHTML = '💬<b style="display:none"></b>'; btn.style.display = 'none';
  const p = document.createElement('div'); p.id = 'wc-panel';
  p.innerHTML = `<div id="wc-head"><span class="t on" data-t="all">โลก</span><span class="t" data-t="news">ประกาศ</span><span class="x" title="ปิด">✕</span></div>
    <div id="wc-list"></div><div id="wc-err"></div>
    <div id="wc-foot"><input id="wc-in" maxlength="80" placeholder="พิมพ์ข้อความ (ไม่เกิน 80 ตัว)" autocomplete="off"><button id="wc-send">ส่ง</button></div>`;
  document.body.appendChild(btn); document.body.appendChild(p);
  // touches / clicks on the chat never reach the game (core/touch.js listens on window and would cancel them)
  for (const el of [btn, p]) for (const ev of ['touchstart', 'touchmove', 'touchend', 'mousedown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  btn.addEventListener('click', () => toggle());
  p.querySelector('.x').addEventListener('click', () => toggle(false));
  p.querySelectorAll('.t').forEach((t) => t.addEventListener('click', () => { C.tab = t.dataset.t; p.querySelectorAll('.t').forEach((x) => x.classList.toggle('on', x === t)); draw(); }));
  const inp = p.querySelector('#wc-in');
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) send(); if (e.code === 'Escape') toggle(false); });
  inp.addEventListener('keyup', (e) => e.stopPropagation());
  p.querySelector('#wc-send').addEventListener('click', send);
  C.el = { btn, p, list: p.querySelector('#wc-list'), inp, err: p.querySelector('#wc-err'), badge: btn.querySelector('b') };
  setInterval(watch, 500);
}
function watch() {
  // the camp only (user 2026-11-06: "ทำไมแชทโลกมันขึ้นในหน้าสู้ด้วย ให้มันแสดงแค่หน้าหลักพอ"): opened from the camp icon next to the gacha
  // (scenes/hub_topicons.js); the floating button is never shown, and leaving the camp closes the panel
  const g = C.game, show = !!(g && g.sceneName === 'hub' && !(g.overlays && g.overlays.length));
  C.el.btn.style.display = 'none';
  void HIDE;
  if (!show && C.open) toggle(false);
  if (C.errT && Date.now() > C.errT) { C.errT = 0; C.el.err.textContent = ''; }
}
function toggle(on = !C.open) {
  C.open = on; C.el.p.classList.toggle('on', on);
  if (on) { C.unread = 0; badge(); draw(); setTimeout(() => { try { C.el.inp.focus(); } catch (e) { /* */ } }, 30); }
  else { try { C.el.inp.blur(); } catch (e) { /* */ } }
  watch();
}
function badge() { const b = C.el.badge; b.style.display = C.unread > 0 ? 'block' : 'none'; b.textContent = C.unread > 99 ? '99+' : String(C.unread); }
function line(m) {
  if (m.k === 'say') return `<div class="m"><span class="tm">${hhmm(m.at)}</span><span class="n${m.gm ? ' gm' : ''}">${esc(m.name)}</span><span class="lv">Lv ${m.lv}</span>${esc(m.text)}</div>`;
  const K = KIND[m.k] || KIND.gm;
  return `<div class="m sys" style="background:${K.bg};border-color:${K.bd}"><span class="tm">${hhmm(m.at)}</span>${K.ic} ${esc(m.text)}</div>`;
}
function draw() {
  if (!C.el || !C.open) return;
  const L = C.tab === 'news' ? C.list.filter((m) => m.k !== 'say') : C.list;
  const box = C.el.list, atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.innerHTML = L.length ? L.map(line).join('') : '<div class="m" style="color:#8d7c63">ยังไม่มีข้อความ ทักทายกันได้เลย</div>';
  if (atEnd || box.dataset.first !== '1') { box.scrollTop = box.scrollHeight; box.dataset.first = '1'; }
}
function send() {
  const t = C.el.inp.value.trim();
  if (!t) return;
  if (!wsSendRaw({ t: 'chat', text: t })) { showErr('ยังต่อเซิร์ฟเวอร์ไม่ได้ ลองอีกครั้ง'); return; }
  C.el.inp.value = '';
}
function showErr(msg) { C.el.err.textContent = msg; C.errT = Date.now() + 4000; }

/** The camp icon (scenes/hub.js 'chat'): open the panel. */
export function chatOpen() { if (C.el) toggle(true); }
/** New lines while the panel is closed (the camp icon's red dot). */
export const chatUnread = () => C.unread || 0;
/** game/online.js startLive: the panel + the last lines. */
export async function chatStart(game, api) {
  C.game = game;
  if (typeof document === 'undefined' || !document.body) return;
  if (!C.started) { C.started = true; build(); }
  try { const r = await api('/api/chat'); if (r && r.ok && r.data && Array.isArray(r.data.list)) { C.list = r.data.list.slice(-100); draw(); } } catch (e) { /* the next line brings more */ }
}
/** A push from the live line: {t: 'chat', m} | {t: 'chatDel', id} | {t: 'chatErr', msg}. */
export function chatPush(m) {
  if (!C.el) return;
  if (m.t === 'chat' && m.m) { C.list.push(m.m); if (C.list.length > 100) C.list.shift(); if (!C.open) { C.unread++; badge(); } draw(); }
  else if (m.t === 'chatDel') { C.list = C.list.filter((x) => x.id !== m.id); draw(); }
  else if (m.t === 'chatErr') showErr(m.msg || 'ส่งไม่ได้');
}
