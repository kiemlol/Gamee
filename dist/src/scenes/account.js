// ACCOUNT — online login / register (server/online.mjs). Reached from the title menu ("Online Account") and from the
// PVP lobby (PVP needs an account). Offline play never needs it. params {back: scene, backParams, next: scene after a
// successful login (default back), nextParams, tab: 'login'|'register'}.
// ID 3-16 letters / numbers / _, password 6-72 characters (stored on the server only as a salted scrypt hash).
// Fields are real <input>s over the canvas (hub_ui TextField; the password field is type=password).
// Keys: Tab / Up / Down next field, Enter submit, Esc back. Mouse: click fields / buttons.
// Logged in: your 6-character PLAYER CODE (Copy / C) + Find a player by code (Check -> name / avatar -> Mail opens the
// Send Mail overlay, scenes/mail_compose.js).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, vignette, roundRect } from '../core/render.js';
import { clamp, easeOutBack } from '../core/math.js';
import { L } from '../core/i18n.js';
import { activeProfile } from '../game/profile.js';
import { online, login, register, logout, refreshMe, errText, lookupCode, normCode, CODE_RE, googleStart, googleErrText } from '../game/online.js';
import { screenBg, chunky, ink, hintRow, anyTok, Pointer, Motes, INK_SOFT } from './screens_ui.js';
import { TextField, heroHead, touchPhone } from './hub_ui.js';
import { pill, sunIcon, SUN_COL } from './online_ui.js';

const PX = W / 2 - 480, PY = 170, PW = 960, PH = 760;
const FIELDS = { id: { x: W / 2 - 300, y: 420, w: 600, h: 72 }, pw: { x: W / 2 - 300, y: 540, w: 600, h: 72 }, pw2: { x: W / 2 - 300, y: 660, w: 600, h: 72 } };
// PHONES (user 2026-11-07 "ตัวหนังสืออ่านไม่ได้"): the whole panel drawn 1.28x bigger around its centre (it fills the screen height);
// the pointer is mapped back and the field tap boxes go to the zoomed spot
const ZC = { x: W / 2, y: (PY - 56 + PY + PH) / 2 };
const zoomK = () => (touchPhone() ? Math.min(1.28, (H - 12) / (PH + 56)) : 1);
const zr = (r, k) => (k === 1 || !r ? r : { x: ZC.x + (r.x - ZC.x) * k, y: ZC.y + (r.y - ZC.y) * k, w: r.w * k, h: r.h * k });
const TABS = [{ id: 'login', label: 'LOG IN' }, { id: 'register', label: 'REGISTER' }];

export default class AccountScene {
  constructor(game) {
    this.game = game; this.t = 0; this.ptr = new Pointer(); this.motes = new Motes(26, { colors: ['#ffd890', '#ffb060'], size: 0.8 });
    this.fields = null; this.focus = 'id'; this.msg = ''; this.msgCol = '#c2361c'; this.rects = {};
  }
  enter(params = {}) {
    this.params = params; this.t = 0;
    this.tab = params.tab === 'register' ? 'register' : 'login';
    this.msg = ''; this.busy = false;
    if (!this.fields) {
      const mk = (ph, max, pw, k) => {
        const f = new TextField({ maxLength: max, placeholder: ph, onFocus: () => { this.focus = k; }, onEnter: () => { this.focus = k; this.next(); }, onEscape: () => this.back() });
        if (f.el) { try { f.el.type = pw ? 'password' : 'text'; f.el.setAttribute && f.el.setAttribute('aria-label', ph); f.el.setAttribute && f.el.setAttribute('autocomplete', pw ? (pw === 2 ? 'new-password' : 'current-password') : 'username'); } catch (e) { /* */ } }
        return f;
      };
      this.fields = { id: mk('Player ID', 16, 0, 'id'), pw: mk('Password', 72, 1, 'pw'), pw2: mk('Confirm password', 72, 2, 'pw2') };
      this.findF = new TextField({ maxLength: 8, placeholder: 'CODE', onFocus: () => { this.focus = 'find'; }, onEnter: () => this.find(), onEscape: () => this.back() });
    }
    for (const k in this.fields) this.fields[k].value = k === 'id' && params.id ? params.id : '';
    if (params.demo) { this.fields.id.value = params.demo.id || ''; this.fields.pw.value = params.demo.pw || ''; this.fields.pw2.value = params.demo.pw || ''; if (params.demo.msg) this.msg = params.demo.msg; }
    if (online.googleErr) { const e = googleErrText(online.googleErr); this.msg = L(e[0], e[1]); online.googleErr = ''; }   // back from Sign in with Google
    this.game.audio.sfx('ui_card');
    refreshMe(this.game).then((r) => { if (r.offline) this.note(errText(r)); });
  }
  exit() { if (this.fields) for (const k in this.fields) this.fields[k].destroy(); this.fields = null; if (this.findF) { this.findF.destroy(); this.findF = null; } }
  /** Find a player by code (GET /api/player/code). */
  async find() {
    const c = normCode(this.findF.value);
    this.found = null; this.findErr = '';
    if (!CODE_RE.test(c)) { this.findErr = L('A code is 6 characters: A-Z and 2-9.', 'รหัสมี 6 ตัว: A-Z และ 2-9'); return; }
    this.findBusy = true;
    const r = await lookupCode(c);
    this.findBusy = false;
    if (r.ok) this.found = r.data.player; else this.findErr = r.status === 404 ? L('No player with this code.', 'ไม่พบผู้เล่นที่มีรหัสนี้') : errText(r);
  }
  copyCode() {
    const c = online.user && online.user.code;
    if (!c) return;
    try { const nav = globalThis.navigator; if (nav && nav.clipboard && nav.clipboard.writeText) nav.clipboard.writeText(c); } catch (e) { /* no clipboard */ }
    this.copiedT = this.t; this.game.audio.sfx('ui_confirm');
  }
  mailTo(code) {
    for (const k in this.fields) this.fields[k].hide();
    this.findF.hide();
    this.game.pushOverlay('mailcompose', { to: code });
  }
  order() { return this.tab === 'register' ? ['id', 'pw', 'pw2'] : ['id', 'pw']; }
  note(m, col = '#c2361c') { this.msg = m; this.msgCol = col; }
  /** Back from Google's page by the browser's Back button (page from the back/forward cache): the screen works again. */
  googleBack() { if (globalThis.addEventListener) globalThis.addEventListener('pageshow', (e) => { if (e.persisted) { this.busy = false; this.msg = ''; } }, { once: true }); }
  back() {
    if (this.busy || this.params.forced) return;   // the login the game starts on has no way around it
    this.game.audio.sfx('ui_back');
    const P = this.params;
    this.game.goto(P.back || 'title', P.backParams || {});
  }
  done() {
    const P = this.params;
    if (P.forced) { this.finishForced(); return; }
    this.game.goto(P.next || P.back || 'title', P.nextParams || P.backParams || {});
  }
  /** Forced login done: the account's save, then the normal start. */
  async finishForced() {
    this.busy = true; this.note('กำลังโหลดเซฟ...', INK_SOFT);
    const [C, B] = await Promise.all([import('../game/cloud_save.js'), import('./boot.js')]);
    const ok = await C.loadServerSave(this.game);
    this.busy = false;
    if (!ok) { this.game.goto('serverdown', {}, 'fade'); return; }
    B.continueBoot(this.game);
  }
  setTab(id) { if (this.tab === id) return; this.tab = id; this.msg = ''; this.game.audio.sfx('ui_card'); this.focusField('id'); }
  focusField(k) { this.focus = k; const f = this.fields && this.fields[k], z = zoomK(); if (f) { f.show(zr(FIELDS[k], z), 38 * z); f.focus(); } }
  next() {
    const o = this.order(), i = o.indexOf(this.focus);
    if (i >= 0 && i < o.length - 1) this.focusField(o[i + 1]); else this.submit();
  }
  async submit() {
    if (this.busy || online.user) return;
    const id = this.fields.id.value.trim(), pw = this.fields.pw.value;
    if (!/^[A-Za-z0-9_]{3,16}$/.test(id)) { this.note('ID: 3-16 letters, numbers or _'); this.focusField('id'); return; }
    if (pw.length < 6) { this.note('Password: at least 6 characters'); this.focusField('pw'); return; }
    if (this.tab === 'register' && pw !== this.fields.pw2.value) { this.note('The two passwords are different'); this.focusField('pw2'); return; }
    this.busy = true; this.note(this.tab === 'register' ? 'Creating your account...' : 'Logging in...', INK_SOFT);
    for (const k in this.fields) this.fields[k].blur();
    const r = this.tab === 'register' ? await register(this.game, id, pw) : await login(this.game, id, pw);
    this.busy = false;
    this.fields.pw.value = ''; this.fields.pw2.value = '';   // never keep the password around
    if (!r.ok) { this.note(errText(r)); this.game.audio.sfx('ui_back'); return; }
    this.game.audio.sfx('level_up', { vol: 0.5 });
    this.note(this.tab === 'register' ? `Welcome, ${online.user.id}! Your Star Score starts at 1000.` : `Welcome back, ${online.user.id}!`, '#2e7a3a');
    this.okT = this.t;
  }
  async doLogout() {
    this.busy = true;
    const C = await import('../game/cloud_save.js'); await C.flushSave(this.game);
    await logout(this.game); this.busy = false; this.note('Logged out.', INK_SOFT); this.game.audio.sfx('ui_back');
    if (C.cloudOn() && globalThis.location) globalThis.location.reload();   // back to the login
  }

  update(dt) {
    this.t += dt; this.motes.update(dt);
    const p = this.ptr.update(), m = input.menuAny(), logged = !!online.user, z = zoomK();
    const rawIn = (r) => r && input.mouse && input.mouse.x >= r.x && input.mouse.x <= r.x + r.w && input.mouse.y >= r.y && input.mouse.y <= r.y + r.h;   // the back button is drawn unzoomed
    if (z !== 1 && p.x >= 0) { p.x = ZC.x + (p.x - ZC.x) / z; p.y = ZC.y + (p.y - ZC.y) / z; }   // phone zoom: back to the layout's own coordinates
    if (this.okT != null && this.t - this.okT > 1.2 && this.params.next) { this.okT = null; this.done(); return; }
    // fields follow the layout every frame (hidden while logged in)
    for (const k in this.fields) {
      const f = this.fields[k];
      if (!logged && this.order().includes(k)) f.show(zr(FIELDS[k], z), 38 * z); else f.hide();
    }
    if (this.findF) { if (logged && this.rects.findBox) this.findF.show(zr(this.rects.findBox, z), 32 * z); else this.findF.hide(); }
    if (this.t < 0.2) return;
    const typing = Object.values(this.fields).some((f) => f.focused) || !!(this.findF && this.findF.focused);
    if (p.click) {
      const R = this.rects;
      if (R.back && rawIn(R.back)) { this.back(); return; }
      if (logged) {
        if (R.copy && p.in(R.copy)) { this.copyCode(); return; }
        if (R.findBox && p.in(R.findBox)) { this.findF.show(zr(R.findBox, z), 32 * z); this.findF.focus(); return; }
        if (R.check && p.in(R.check)) { this.find(); return; }
        if (R.mail && p.in(R.mail) && this.found) { this.mailTo(this.found.code); return; }
        if (R.cont && p.in(R.cont)) { this.game.audio.sfx('ui_confirm'); this.done(); return; }
        if (R.out && p.in(R.out)) { this.doLogout(); return; }
      } else {
        TABS.forEach((tb, i) => { if (R.tabs && R.tabs[i] && p.in(R.tabs[i])) this.setTab(tb.id); });
        for (const k of this.order()) if (p.in(FIELDS[k])) { this.focusField(k); return; }
        if (R.go && p.in(R.go)) { this.submit(); return; }
        if (R.google && p.in(R.google) && !this.busy) { this.busy = true; this.googleBack(); this.game.audio.sfx('ui_confirm'); this.note(L('Opening Google...', 'กำลังไปที่ Google...'), INK_SOFT); googleStart(); return; }
      }
    }
    if (typing) return;
    if (m.back || m.start) { this.back(); return; }
    if (input.pressedKey('Tab')) { if (logged) return; this.focusField(this.order()[(this.order().indexOf(this.focus) + 1) % this.order().length]); return; }
    if (logged) { if (input.pressedKey('KeyC')) { this.copyCode(); return; } if (m.confirm) { this.game.audio.sfx('ui_confirm'); this.done(); } return; }
    if (m.left) this.setTab('login');
    if (m.right) this.setTab('register');
    if (m.up || m.down) { const o = this.order(), i = Math.max(0, o.indexOf(this.focus)); this.focus = o[(i + (m.down ? 1 : o.length - 1)) % o.length]; this.game.audio.sfx('ui_move'); }
    if (m.confirm && !p.click) { if (this.fields[this.focus] && !this.fields[this.focus].value) this.focusField(this.focus); else this.next(); }
  }

  render(ctx) {
    const t = this.t, logged = !!online.user, pr = activeProfile(this.game), ptr = this.ptr;
    screenBg(ctx, assets.has('bg/arena_camp_sakura_bright') ? 'bg/arena_camp_sakura_bright' : 'bg/camp', 0.7, { zoom: 1.08, tint: '#0c0612' });
    this.motes.render(ctx, 0.5);
    vignette(ctx, 0.55);
    const k = easeOutBack(clamp(t / 0.35, 0, 1));
    ctx.save(); ctx.translate(0, (1 - k) * 60); ctx.globalAlpha = Math.min(1, t * 5);
    const z = zoomK(); if (z !== 1) { ctx.translate(ZC.x, ZC.y); ctx.scale(z, z); ctx.translate(-ZC.x, -ZC.y); }
    panel(ctx, PX, PY, PW, PH, 'parchment', { seed: 211 });
    panel(ctx, W / 2 - 340, PY - 56, 680, 108, 'wood', { seed: 212 });
    chunky(ctx, 'ONLINE ACCOUNT', W / 2, PY - 2, 60, { gradient: ['#fff8d8', '#ffd76a'] });
    if (this.params.forced) ink(ctx, 'เข้าสู่ระบบหรือสมัครบัญชีก่อนเล่น เซฟจะเก็บไว้กับบัญชีของคุณ', W / 2, PY + 92, 26, { maxWidth: PW - 60 });
    else ink(ctx, L('Log in to fight other players in the PVP Arena. Offline adventures never need an account.', 'เข้าสู่ระบบเพื่อประลองกับผู้เล่นคนอื่นในลานประลอง PVP · การผจญภัยแบบออฟไลน์ไม่ต้องใช้บัญชี'),
      W / 2, PY + 92, 24, { color: INK_SOFT, maxWidth: PW - 80 });
    this.rects = {};
    if (logged) this.renderLogged(ctx, pr); else this.renderForm(ctx);
    // status / error line
    if (this.msg) ink(ctx, this.msg, W / 2, PY + PH - 70, 26, { color: this.msgCol, maxWidth: PW - 80 });
    const st = online.status === 'offline' ? 'Server: OFFLINE' : online.status === 'online' ? 'Server: online' : 'Server: checking...';
    ink(ctx, st + (pr ? `   ·   Adventurer: ${pr.name}${pr.account ? ` (linked to ${pr.account})` : ''}` : ''), W / 2, PY + PH - 30, 22, { color: online.status === 'offline' ? '#a8281c' : INK_SOFT, maxWidth: PW - 60 });
    ctx.restore();
    // back button
    if (!this.params.forced) {   // the login the game starts on has no way back
    const br = this.rects.back = { x: 1712 - 44, y: 150 - 44, w: 88, h: 88 }, hot = ptr.in(br);
    ctx.save(); ctx.translate(1712, 150); if (hot) ctx.scale(1.08, 1.08);
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fillStyle = hot ? '#e2582a' : '#c2461c'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#2a0e06'; ctx.stroke();
    ctx.lineWidth = 7; ctx.strokeStyle = '#fff3dc'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(2, 4, 16, Math.PI * 1.05, Math.PI * 2.15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -6); ctx.lineTo(-14, 6); ctx.lineTo(-4, -4); ctx.stroke();
    ctx.restore();
    }
    if (!touchPhone()) hintRow(ctx, logged ? [[[anyTok('confirm')], 'Continue'], ...(this.params.forced ? [] : [[[anyTok('back')], 'Back']])] : [[['Tab'], 'Next field'], [['Enter'], this.tab === 'register' ? 'Register' : 'Log In'], ...(this.params.forced ? [] : [[[anyTok('back')], 'Back']])], { y: H - 34, size: 24 });
  }
  renderForm(ctx) {
    const ptr = this.ptr;
    this.rects.tabs = [];
    TABS.forEach((tb, i) => {
      const w = 300, x = W / 2 + (i ? 12 : -12 - w), y = PY + 140, sel = tb.id === this.tab, r = { x, y, w, h: 64 };
      this.rects.tabs.push(r);
      ctx.fillStyle = sel ? '#c2461c' : ptr.in(r) ? 'rgba(90,58,28,0.28)' : 'rgba(90,58,28,0.15)'; roundRect(ctx, x, y, w, 64, 32); ctx.fill();
      if (sel) { ctx.lineWidth = 3; ctx.strokeStyle = '#2a1408'; ctx.stroke(); }
      text(ctx, tb.label, x + w / 2, y + 33, { size: 30, color: sel ? '#fffbe6' : '#7a5a3a', sw: sel ? 4 : 0, stroke: '#2a1408' });
    });
    const labels = { id: 'Player ID', pw: 'Password', pw2: 'Confirm Password' };
    for (const k of this.order()) {
      const r = FIELDS[k], f = this.fields[k], foc = f.focused || (this.focus === k && input.lastKind === 'pad');
      text(ctx, labels[k], r.x, r.y - 18, { size: 22, font: 'body', weight: 800, color: '#6b4a2c', sw: 0, align: 'left' });
      ctx.fillStyle = foc ? '#fffaf0' : 'rgba(255,250,235,0.8)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
      ctx.lineWidth = foc ? 4 : 3; ctx.strokeStyle = foc ? '#c2361c' : 'rgba(90,58,28,0.6)'; ctx.stroke();
      if (!f.drawsText) {
        const v = f.value, shown = k === 'id' ? v : '•'.repeat(Math.min(24, v.length));
        if (v) text(ctx, shown, r.x + r.w / 2, r.y + r.h / 2 + 2, { size: 36, font: 'body', weight: 800, color: '#2a1a0e', sw: 0, maxWidth: r.w - 30 });
        else text(ctx, f.placeholder || labels[k], r.x + r.w / 2, r.y + r.h / 2 + 2, { size: 28, font: 'body', weight: 700, color: 'rgba(90,58,28,0.45)', sw: 0 });
      }
    }
    if (this.tab === 'register') ink(ctx, 'ID: 3-16 letters, numbers or _   ·   Password: 6+ characters', W / 2, FIELDS.pw2.y + 94, 20, { color: '#8a6a4a' });
    const go = this.rects.go = this.tab === 'register' ? { x: W / 2 - 220, y: PY + PH - 156, w: 440, h: 66 } : { x: W / 2 - 220, y: PY + PH - 250, w: 440, h: 80 };
    pill(ctx, go, this.busy ? 'Please wait...' : this.tab === 'register' ? 'Create Account' : 'Log In', { hot: ptr.in(go), color: '#2e9447', disabled: this.busy });
    // SIGN IN WITH GOOGLE (user 2026-11-06): only when the server has it set up (GET /api/me googleLogin); Google's own G mark + colours
    if (this.tab === 'login' && online.googleLogin) {
      const gr = this.rects.google = { x: W / 2 - 220, y: go.y + go.h + 16, w: 440, h: 58 }, hot = ptr.in(gr) && !this.busy;
      ctx.save(); if (this.busy) ctx.globalAlpha *= 0.6;
      ctx.fillStyle = 'rgba(42,20,8,0.35)'; roundRect(ctx, gr.x + 3, gr.y + 5, gr.w, gr.h, 29); ctx.fill();
      ctx.fillStyle = hot ? '#f2f2f2' : '#ffffff'; roundRect(ctx, gr.x, gr.y, gr.w, gr.h, 29); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = hot ? '#2a1408' : '#747775'; ctx.stroke();
      googleG(ctx, gr.x + 46, gr.y + gr.h / 2, 15);
      text(ctx, L('Sign in with Google', 'ลงชื่อเข้าใช้ด้วย Google'), gr.x + gr.w / 2 + 22, gr.y + gr.h / 2 + 2, { size: 26, font: 'body', weight: 800, color: '#1f1f1f', sw: 0, maxWidth: gr.w - 110 });
      ctx.restore();
    }
  }
  renderLogged(ctx, pr) {
    const ptr = this.ptr, P = online.pvp || {}, u = online.user;
    const cy = PY + 230;
    glow(ctx, W / 2, cy + 40, 240, '#ffd23f', 0.18);
    ink(ctx, 'Logged in as', W / 2, cy - 30, 26, { color: '#6b4a2c' });
    text(ctx, u.id, W / 2, cy + 18, { size: 60, color: '#7a2a10', stroke: '#fff2d0', sw: 4 });
    // player code + Copy
    if (u.code) {
      const bx = W / 2 - 250, by = cy + 58;
      ctx.fillStyle = 'rgba(106,58,154,0.14)'; roundRect(ctx, bx, by, 500, 64, 16); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(106,58,154,0.6)'; ctx.stroke();
      text(ctx, 'Your code', bx + 22, by + 33, { size: 22, font: 'body', weight: 900, color: '#6a3a9a', sw: 0, align: 'left' });
      text(ctx, u.code, bx + 150, by + 34, { size: 40, color: '#4a1a7a', stroke: '#fff2d0', sw: 3, align: 'left' });
      const cr = this.rects.copy = { x: bx + 360, y: by + 10, w: 126, h: 44 };
      pill(ctx, cr, this.copiedT != null && this.t - this.copiedT < 1.5 ? 'Copied!' : 'Copy', { hot: ptr.in(cr), color: '#6a3a9a', size: 20 });
      ink(ctx, L('Share it so friends can send you mail.', 'แชร์รหัสนี้ให้เพื่อนเพื่อส่งจดหมายถึงคุณ'), W / 2, by + 86, 19, { color: '#8a6a4a' });
    }
    sunIcon(ctx, W / 2 - 300, cy + 190, 18);
    text(ctx, `Star Score ${P.score != null ? P.score : '-'}`, W / 2 - 270, cy + 192, { size: 30, color: SUN_COL, stroke: '#3a1a04', sw: 5, align: 'left' });
    const who = (P.rank ? `Rank #${P.rank}` : '') + (P.rank && pr ? '  ·  ' : '') + (pr ? `Adventurer ${pr.name}` : '');
    ink(ctx, who, W / 2 + 140, cy + 192, 22, { color: '#2e7a3a', maxWidth: 400 });
    // find a player by code
    const fy = cy + 250;
    ink(ctx, L('Find a player by code', 'ค้นหาผู้เล่นด้วยรหัส'), W / 2 - 420, fy, 22, { align: 'left', color: '#6b4a2c' });
    const fb = this.rects.findBox = { x: W / 2 - 420, y: fy + 20, w: 220, h: 60 };
    const foc = this.findF && this.findF.focused;
    ctx.fillStyle = foc ? '#fffaf0' : 'rgba(255,250,235,0.85)'; roundRect(ctx, fb.x, fb.y, fb.w, fb.h, 14); ctx.fill();
    ctx.lineWidth = foc ? 4 : 3; ctx.strokeStyle = this.found ? '#2e9447' : this.findErr ? '#c2361c' : 'rgba(90,58,28,0.6)'; ctx.stroke();
    if (this.findF && !this.findF.drawsText) { const v = normCode(this.findF.value); text(ctx, v || 'CODE', fb.x + fb.w / 2, fb.y + 32, { size: v ? 32 : 26, font: 'body', weight: 800, color: v ? '#2a1a0e' : 'rgba(90,58,28,0.4)', sw: 0 }); }
    const ck = this.rects.check = { x: fb.x + 232, y: fb.y + 4, w: 140, h: 52 };
    pill(ctx, ck, this.findBusy ? '...' : 'Check', { hot: ptr.in(ck), color: '#3a6a9a', size: 22 });
    const rx = ck.x + 160, ry = fb.y + 30;
    this.rects.mail = null;
    if (this.found) {
      const f = this.found;
      if (f.heroId) heroHead(ctx, f.heroId, rx + 26, ry, 26, { ring: '#2e9447' });
      text(ctx, f.name, rx + 62, ry - 10, { size: 26, font: 'body', weight: 900, color: '#1e5a2a', sw: 0, align: 'left', maxWidth: 220 });
      text(ctx, `Lv ${f.level || 1}  ·  ${f.code}${f.me ? '  ·  you' : ''}`, rx + 62, ry + 18, { size: 18, font: 'body', weight: 800, color: '#4a6a3a', sw: 0, align: 'left' });
      if (!f.me) { const mr = this.rects.mail = { x: W / 2 + 290, y: fb.y + 4, w: 140, h: 52 }; pill(ctx, mr, 'Mail', { hot: ptr.in(mr), color: '#6a3a9a', size: 22 }); }
    } else if (this.findErr) text(ctx, this.findErr, rx, ry + 2, { size: 21, font: 'body', weight: 900, color: '#a8281c', sw: 0, align: 'left', maxWidth: 460 });
    const cont = this.rects.cont = { x: W / 2 - 330, y: PY + PH - 160, w: 300, h: 72 };
    const out = this.rects.out = { x: W / 2 + 30, y: PY + PH - 160, w: 300, h: 72 };
    pill(ctx, cont, this.params.next === 'pvplobby' ? 'To PVP Arena' : 'Continue', { hot: ptr.in(cont), color: '#2e9447' });
    pill(ctx, out, 'Log Out', { hot: ptr.in(out), color: '#a8281c', disabled: this.busy });
  }
}

/** Google's G mark (sign-in button branding), drawn in code: ring radius r, centre x y. */
function googleG(ctx, x, y, r) {
  const t = r * 0.62, rad = (d) => (d * Math.PI) / 180;
  ctx.save(); ctx.lineWidth = t; ctx.lineCap = 'butt';
  for (const [a, b, c] of [[-2, 45, '#4285F4'], [45, 150, '#34A853'], [150, 210, '#FBBC05'], [210, 318, '#EA4335']]) { ctx.beginPath(); ctx.arc(x, y, r, rad(a), rad(b)); ctx.strokeStyle = c; ctx.stroke(); }
  ctx.fillStyle = '#4285F4'; ctx.fillRect(x - 0.5, y - t / 2, r + t / 2 + 0.5, t * 0.92);
  ctx.restore();
}
