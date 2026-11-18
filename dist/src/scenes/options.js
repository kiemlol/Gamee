// Options — master / music / sfx volume sliders, screen shake + fullscreen toggles. Works as a scene (title menu,
// ?scene=options) or as an overlay ({overlay:true}, pushed by title / pause). Settings persist in game.save.
// V4: Language row ("Language: English / ไทย") -> settings.lang (speech + card language; the UI stays English), setLang().
// V6: "Graphics..." page (options_graphics.js: quality presets + effect settings) and "Key Bindings..." page
// (options_bindings.js). Open a page directly with goto('options', {page:'graphics'|'bindings'}) or ?optpage=.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, panel, glow, vignette, roundRect } from '../core/render.js';
import { header } from '../core/ui.js';
import { getLang, setLang, LANGS } from '../core/i18n.js';
import { easeOutBack, clamp } from '../core/math.js';
import { screenBg, chunky, cream, ink, chevron, hintRow, anyTok, navList, Pointer, glyph, INK, INK_SOFT } from './screens_ui.js';
import { GraphicsPage } from './options_graphics.js';
import { BindingsPage } from './options_bindings.js';
import { MODE } from '../game/mode_hook.js';   // optional "Mission Modes" page (src/game/modes/options_page.js)
import { refreshTouchPref } from '../core/touch.js';   // Touch Controls row (user 2026-10-20)
import { drawReticle, RETICLE_STYLES, RETICLE_NAMES, reticleStyle } from '../game/reticle.js';   // Aim Reticle row
import { online, logout } from '../game/online.js';   // Log Out row
import { L } from '../core/i18n.js';

const ITEMS = [
  { id: 'lang', label: 'Language:', kind: 'lang', icon: 'feather' },
  { id: 'master', label: 'Master Volume', kind: 'slider', icon: 'sun' },
  { id: 'music', label: 'Music', kind: 'slider', icon: 'heart' },
  { id: 'sfx', label: 'Sound Effects', kind: 'slider', icon: 'star' },
  { id: 'shake', label: 'Screen Shake', kind: 'toggle', icon: 'flame' },
  { id: 'fullscreen', label: 'Fullscreen', kind: 'toggle', icon: 'eye' },
  // phones / tablets (core/touch.js, user 2026-10-20): on-screen joystick + buttons - Auto (touch devices) / On / Off
  { id: 'touch', label: 'Touch Controls', kind: 'touch', icon: 'sun' },
  // battle aim reticle (user 2026-10-30: "เป้าเล็ง ... ทำออฟชั่นให้ผู้เล่นไปเลือกในตั้งค่าได้"): settings.reticle 1..5 (game/reticle.js), default 3
  { id: 'reticle', label: 'Aim Reticle', kind: 'reticle', icon: 'eye' },
  { id: 'graphics', label: 'Graphics & Performance', kind: 'page', icon: 'star' },
  { id: 'bindings', label: 'Key Bindings', kind: 'page', icon: 'feather' },
  // user 2026-11-08 "ทำปุ่ม logout ให้หน่อย ให้อยู่ในหน้าตั้งค่า": logged-in players only, not in the middle of a fight; press twice
  { id: 'logout', label: 'Log Out', kind: 'logout', icon: 'logout' },
  { id: 'back', label: 'Back', kind: 'button' },
];
const PX = W / 2 - 470, PY = 150, PW = 940, PH = 820;
const ROW0 = PY + 100;
let ROWH = 68;   // 62 with 11 rows, 60 with 12 (Log Out row)
const TX = W / 2 + 40, TW = 330; // slider track
const TOUCH_MODES = [{ id: 'auto', name: 'Auto' }, { id: 'on', name: 'On' }, { id: 'off', name: 'Off' }];   // settings.touch

function qualityName(s) {
  const q = s.quality || 'high';
  return q === 'custom' ? 'Custom' : q[0].toUpperCase() + q.slice(1);
}
function isFullscreen() {
  try { return typeof document !== 'undefined' && !!document.fullscreenElement; } catch (e) { return false; }
}

export default class OptionsScene {
  constructor(game) {
    this.game = game; this.sel = 0; this.t = 0; this.tog = {}; this.ptr = new Pointer(); this.dragging = false; this.closed = false;
    this.pages = { graphics: new GraphicsPage(game), bindings: new BindingsPage(game) };
    this.page = null;   // null = main list
    this.items = ITEMS.filter((it) => it.id !== 'logout'); this.logoutArm = 0; this.busy = false;
  }
  openPage(id) {
    const pg = this.pages[id];
    if (!pg) return;
    this.page = id; this.pageT = 0; pg.enter();
  }
  enter(params = {}) {
    // mission modes: one extra page row (only while src/game/modes/ is present)
    if (MODE.api && !this.pages.modes) this.pages.modes = MODE.api.optionsPage(this.game);
    // V8.1: Animation Studio and Mission Modes rows were removed from Options (user request); the mode settings keep
    // their saved values (modes stay on by default) and the pages still open with goto('options', {page: 'modes'}).
    this.items = ITEMS.filter((it) => it.id !== 'logout' || (online.user && this.game.sceneName !== 'room'));
    ROWH = this.items.length > 11 ? 60 : this.items.length > 10 ? 62 : 68;
    const gp = this.game.params || {};
    const start = params.page || gp.optpage;
    if (start && this.pages[start]) this.openPage(start);
    this.overlay = !!(params.overlay || this.isOverlay);
    this.back = params.back || 'title';
    const s = this.game.settings;
    if (typeof document !== 'undefined' && document.fullscreenElement !== undefined) s.fullscreen = isFullscreen();
    for (const it of this.items) if (it.kind === 'toggle') this.tog[it.id] = s[it.id] ? 1 : 0;
    if (!this.overlay) this.game.audio.music('title');
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.game.persist();
    if (this.overlay || this.isOverlay) this.game.popOverlay(); else this.game.goto(this.back);
  }
  setVol(id, v) {
    const g = this.game, s = g.settings;
    v = Math.round(clamp(v, 0, 1) * 20) / 20;
    if (v === s[id]) return;
    s[id] = v;
    g.audio.setVolumes(s);
    if (id !== 'music') g.audio.sfx(id === 'sfx' ? 'hit' : 'ui_move', { vol: 0.7 });
  }
  toggle(id) {
    const g = this.game, s = g.settings;
    s[id] = !s[id];
    if (id === 'fullscreen') {
      try {
        if (typeof document !== 'undefined') {
          const el = document.documentElement;
          if (s.fullscreen && el && el.requestFullscreen) el.requestFullscreen().catch(() => { s.fullscreen = false; });
          else if (!s.fullscreen && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
        }
      } catch (e) { s.fullscreen = false; }
    }
    if (id === 'shake' && s.shake) g.audio.sfx('hit_heavy', { vol: 0.5 });
    g.audio.sfx('ui_confirm');
    g.persist();
  }
  /** Log Out row: the save goes to the server first, then back to the login (same steps as the account screen). */
  async doLogout() {
    if (this.busy) return;
    this.busy = true;
    const g = this.game;
    try {
      const C = await import('../game/cloud_save.js');
      await C.flushSave(g);
      await logout(g);
      g.audio.sfx('ui_back');
      if (C.cloudOn() && globalThis.location) { globalThis.location.reload(); return; }
      this.closed = true;
      if (this.overlay || this.isOverlay) g.popOverlay();
      g.goto('account', { back: 'title' }, 'fade');
    } catch (e) { console.warn('[options] logout failed', e); }
    this.busy = false;
  }
  /** Cycle / pick the language (applies immediately, saved in settings.lang). */
  setLanguage(l) {
    const g = this.game;
    if (l == null) { const i = LANGS.findIndex((x) => x.id === getLang()); l = LANGS[(i + 1) % LANGS.length].id; }
    if (l === getLang()) return;
    setLang(l, g.settings);
    g.audio.sfx('ui_confirm');
    g.persist();
  }
  /** Touch Controls: 'auto' | 'on' | 'off' (null = next); applied at once (core/touch.js refreshTouchPref). */
  setTouch(v) {
    const g = this.game, s = g.settings, cur = s.touch === 'on' || s.touch === 'off' ? s.touch : 'auto';
    if (v == null) v = TOUCH_MODES[(TOUCH_MODES.findIndex((x) => x.id === cur) + 1) % TOUCH_MODES.length].id;
    if (v === cur) return;
    s.touch = v;
    try { refreshTouchPref(g); } catch (e) { /* headless */ }
    g.audio.sfx('ui_confirm');
    g.persist();
  }
  /** x-centre of the Touch Controls pill i. */
  touchPill(i) { return { x: TX + 64 + i * 132, w: 120, h: 52 }; }
  /** x-centre of the reticle choice i (5 small square pills with the animated reticle). */
  retPill(i) { return { x: TX + 30 + i * 74, w: 62, h: 54 }; }
  /** x-centre of the language pill i. */
  langPill(i) { return { x: TX + 80 + i * 196, w: 176, h: 56 }; }
  update(dt) {
    const g = this.game, s = g.settings;
    this.t += dt;
    for (const id in this.tog) this.tog[id] += ((s[id] ? 1 : 0) - this.tog[id]) * Math.min(1, dt * 14);
    if (this.t < 0.12 || this.closed) return;
    if (typeof document !== 'undefined' && document.fullscreenElement !== undefined && s.fullscreen !== isFullscreen() && this.t > 1) s.fullscreen = isFullscreen();
    const m = input.menuAny(), p = this.ptr.update();
    if (this.page) {
      this.pageT += dt;
      if (this.pageT < 0.12) return;
      if (this.pages[this.page].update(dt, m, p) === 'back') {
        this.sel = Math.max(0, this.items.findIndex((it) => it.id === this.page));
        this.page = null; this.t = Math.max(this.t, 0.35); g.persist();
      }
      return;
    }
    if (m.back) { g.audio.sfx('ui_back'); this.close(); return; }
    this.sel = navList(g, this.sel, this.items.length, m, 'y');
    const rows = this.items.map((it, i) => ({ x: PX + 30, y: ROW0 + i * ROWH - ROWH / 2 + 6, w: PW - 60, h: ROWH - 12 }));
    if (p.moved && !this.dragging) { const k = p.pick(rows); if (k >= 0 && k !== this.sel) { this.sel = k; g.audio.sfx('ui_move'); } }
    const it = this.items[this.sel];
    if (it.kind !== 'logout') this.logoutArm = 0;
    else if (this.logoutArm && this.t > this.logoutArm) this.logoutArm = 0;   // the second press has 3 s
    if (it.kind === 'slider') {
      if (m.left) this.setVol(it.id, s[it.id] - 0.1);
      if (m.right) this.setVol(it.id, s[it.id] + 0.1);
      const mouse = input.mouse || {};
      const ty = ROW0 + this.sel * ROWH;
      if (p.click && p.x >= TX - 20 && p.x <= TX + TW + 20 && Math.abs(p.y - ty) < 30) this.dragging = true;
      if (this.dragging) { if (mouse.down) this.setVol(it.id, (p.x - TX) / TW); else this.dragging = false; }
    } else if (it.kind === 'toggle') {
      if (m.confirm || m.left || m.right || (p.click && p.pick(rows) === this.sel)) this.toggle(it.id);
    } else if (it.kind === 'lang') {
      const ty = ROW0 + this.sel * ROWH;
      let hit = -1;
      if (p.click) LANGS.forEach((L, i) => { const q = this.langPill(i); if (Math.abs(p.x - q.x) <= q.w / 2 && Math.abs(p.y - ty) <= q.h / 2) hit = i; });
      if (hit >= 0) this.setLanguage(LANGS[hit].id);
      else if (m.confirm || m.left || m.right || (p.click && p.pick(rows) === this.sel)) this.setLanguage();
    } else if (it.kind === 'touch') {
      const ty = ROW0 + this.sel * ROWH;
      let hit = -1;
      if (p.click) TOUCH_MODES.forEach((T, i) => { const q = this.touchPill(i); if (Math.abs(p.x - q.x) <= q.w / 2 && Math.abs(p.y - ty) <= q.h / 2) hit = i; });
      if (hit >= 0) this.setTouch(TOUCH_MODES[hit].id);
      else if (m.confirm || m.right || (p.click && p.pick(rows) === this.sel)) this.setTouch();
      else if (m.left) { const cur = TOUCH_MODES.findIndex((x) => x.id === (g.settings.touch || 'auto')); this.setTouch(TOUCH_MODES[(Math.max(0, cur) + TOUCH_MODES.length - 1) % TOUCH_MODES.length].id); }
    } else if (it.kind === 'reticle') {
      const ty = ROW0 + this.sel * ROWH, cur = reticleStyle(g);
      let hit = -1;
      if (p.click) RETICLE_STYLES.forEach((n, i) => { const q = this.retPill(i); if (Math.abs(p.x - q.x) <= q.w / 2 && Math.abs(p.y - ty) <= q.h / 2) hit = i; });
      const set = (n) => { if (n === cur) return; g.settings.reticle = n; g.audio.sfx('ui_confirm'); g.persist(); };
      if (hit >= 0) set(RETICLE_STYLES[hit]);
      else if (m.confirm || m.right || (p.click && p.pick(rows) === this.sel)) set(cur % RETICLE_STYLES.length + 1);
      else if (m.left) set((cur + RETICLE_STYLES.length - 2) % RETICLE_STYLES.length + 1);
    } else if (it.kind === 'page') {
      if (m.confirm || m.right || (p.click && p.pick(rows) === this.sel)) {
        g.audio.sfx('ui_confirm');
        if (it.id === 'studio') { try { if (typeof window !== 'undefined' && window.open) window.open('studio.html', '_blank'); } catch (e) { /* headless */ } }
        else this.openPage(it.id);
      }
    } else if (it.kind === 'logout') {
      if (!this.busy && (m.confirm || (p.click && p.pick(rows) === this.sel))) {
        if (this.logoutArm) { this.logoutArm = 0; this.doLogout(); }
        else { this.logoutArm = this.t + 3; g.audio.sfx('ui_card'); }
      }
    } else if (it.kind === 'button') {
      if (m.confirm || (p.click && p.pick(rows) === this.sel)) { g.audio.sfx('ui_confirm'); this.close(); }
    }
  }
  render(ctx) {
    const s = this.game.settings, t = this.t;
    const ov = this.overlay || this.isOverlay;
    if (ov) { ctx.fillStyle = `rgba(5,3,10,${0.7 * Math.min(1, t * 6)})`; ctx.fillRect(0, 0, W, H); }
    else { screenBg(ctx, 'bg/old_well_village', 0.78, { zoom: 1.08 }); vignette(ctx, 0.5); }
    if (this.page) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.pageT * 6);
      this.pages[this.page].render(ctx, t);
      ctx.restore();
      const hints = this.page === 'bindings'
        ? [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'Rebind'], [['Del'], 'Clear'], [[anyTok('back')], 'Back']]
        : [[[anyTok('move')], 'Select'], [['arrow:left', 'arrow:right'], 'Adjust'], [[anyTok('confirm')], 'Toggle'], [[anyTok('back')], 'Back']];
      hintRow(ctx, hints);
      return;
    }
    const k = easeOutBack(clamp(t / 0.35, 0, 1));
    ctx.save();
    ctx.translate(W / 2, PY + PH / 2); ctx.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k); ctx.translate(-W / 2, -(PY + PH / 2));
    ctx.globalAlpha = Math.min(1, t * 6);
    panel(ctx, PX, PY, PW, PH, 'parchment', { seed: 9 });
    if (ov) {
      panel(ctx, W / 2 - 230, PY - 50, 460, 100, 'wood', { seed: 10 });
      chunky(ctx, 'OPTIONS', W / 2, PY, 66);
    }
    this.items.forEach((it, i) => {
      const y = ROW0 + i * ROWH, sel = i === this.sel;
      if (sel) {
        ctx.fillStyle = 'rgba(120,70,20,0.16)'; roundRect(ctx, PX + 40, y - 33, PW - 80, 66, 14); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(160,48,15,0.5)'; ctx.stroke();
        chevron(ctx, PX + 66 + Math.sin(t * 7) * 4, y, 14, 'right');
      }
      if (it.kind === 'button') {
        if (sel) { glow(ctx, W / 2, y, 200, '#ffb84a', 0.3); panel(ctx, W / 2 - 150, y - 34, 300, 68, 'wood', { seed: 14 }); chunky(ctx, 'Back', W / 2, y + 2, 44); }
        else ink(ctx, 'Back', W / 2, y, 36, { font: 'display', weight: 400, color: '#5a3a1c' });
        return;
      }
      glyph(ctx, it.icon, PX + 116, y, 34, sel ? '#a0300f' : INK_SOFT);
      ink(ctx, it.label, PX + 150, y, 34, { align: 'left', color: sel ? '#a0300f' : INK, tr: it.kind !== 'lang', maxWidth: TX - PX - 170 });
      if (it.kind === 'logout') {
        const armed = !!this.logoutArm, msg = this.busy ? L('Logging out...', 'กำลังออกจากระบบ...') : armed ? L('Press again to log out', 'กดอีกครั้งเพื่อออกจากระบบ') : (online.user ? online.user.id : '');
        ink(ctx, msg, TX + 60, y, 26, { align: 'left', italic: !armed, color: armed || this.busy ? '#a8281c' : INK_SOFT, maxWidth: PX + PW - 110 - (TX + 60) });
      } else if (it.kind === 'page') {
        const sub = it.id === 'graphics' ? qualityName(s) : it.id === 'studio' ? 'Preview every pose' : it.id === 'modes' ? (s.modes === false ? 'Off' : 'Special missions on the map') : 'Keyboards & Gamepad';
        ink(ctx, sub, TX + 60, y, 26, { align: 'left', italic: true, color: sel ? '#a0300f' : INK_SOFT, maxWidth: PX + PW - 110 - (TX + 60) });
        chevron(ctx, PX + PW - 80 + (sel ? Math.sin(t * 7) * 4 : 0), y, 13, 'right');
      } else if (it.kind === 'lang') {
        const cur = getLang();
        LANGS.forEach((L, li) => {
          const q = this.langPill(li), on = L.id === cur;
          ctx.fillStyle = '#2a1a0e'; roundRect(ctx, q.x - q.w / 2 - 4, y - q.h / 2 - 4, q.w + 8, q.h + 8, (q.h + 8) / 2); ctx.fill();
          ctx.fillStyle = on ? (sel ? '#e0902a' : '#c8782a') : '#5a4430'; roundRect(ctx, q.x - q.w / 2, y - q.h / 2, q.w, q.h, q.h / 2); ctx.fill();
          if (on) { ctx.fillStyle = 'rgba(255,255,230,0.3)'; roundRect(ctx, q.x - q.w / 2 + 10, y - q.h / 2 + 5, q.w - 20, 9, 5); ctx.fill(); }
          if (on && sel) glow(ctx, q.x, y, 70, '#ffd36b', 0.35);
          text(ctx, L.name, q.x, y + 1, { size: 30, font: L.id === 'th' ? '"Kanit", sans-serif' : 'display', weight: L.id === 'th' ? 600 : 400, tr: false,
            color: on ? '#fff8e8' : '#c8b49a', stroke: '#1a0d06', sw: on ? 5 : 3 });
        });
      } else if (it.kind === 'touch') {
        const cur = s.touch === 'on' || s.touch === 'off' ? s.touch : 'auto';
        TOUCH_MODES.forEach((T, ti) => {
          const q = this.touchPill(ti), on = T.id === cur;
          ctx.fillStyle = '#2a1a0e'; roundRect(ctx, q.x - q.w / 2 - 4, y - q.h / 2 - 4, q.w + 8, q.h + 8, (q.h + 8) / 2); ctx.fill();
          ctx.fillStyle = on ? (sel ? '#e0902a' : '#c8782a') : '#5a4430'; roundRect(ctx, q.x - q.w / 2, y - q.h / 2, q.w, q.h, q.h / 2); ctx.fill();
          if (on) { ctx.fillStyle = 'rgba(255,255,230,0.3)'; roundRect(ctx, q.x - q.w / 2 + 10, y - q.h / 2 + 5, q.w - 20, 9, 5); ctx.fill(); }
          if (on && sel) glow(ctx, q.x, y, 60, '#ffd36b', 0.35);
          text(ctx, T.name, q.x, y + 1, { size: 26, color: on ? '#fff8e8' : '#c8b49a', stroke: '#1a0d06', sw: on ? 5 : 3, maxWidth: q.w - 14 });
        });
      } else if (it.kind === 'reticle') {
        const cur = reticleStyle(this.game);
        RETICLE_STYLES.forEach((n, ri) => {
          const q = this.retPill(ri), on = n === cur;
          ctx.fillStyle = '#2a1a0e'; roundRect(ctx, q.x - q.w / 2 - 3, y - q.h / 2 - 3, q.w + 6, q.h + 6, 12); ctx.fill();
          ctx.fillStyle = on ? (sel ? '#e0902a' : '#c8782a') : '#5a4430'; roundRect(ctx, q.x - q.w / 2, y - q.h / 2, q.w, q.h, 10); ctx.fill();
          if (on && sel) glow(ctx, q.x, y, 50, '#ffd36b', 0.35);
          drawReticle(ctx, q.x, y, this.t, n, '#7fc0ff', 0.78);
        });
      } else if (it.kind === 'slider') {
        const v = clamp(s[it.id] == null ? 0.8 : s[it.id], 0, 1);
        ctx.fillStyle = '#2a1a0e'; roundRect(ctx, TX - 4, y - 17, TW + 8, 34, 17); ctx.fill();
        ctx.fillStyle = '#4a3420'; roundRect(ctx, TX, y - 13, TW, 26, 13); ctx.fill();
        if (v > 0) {
          ctx.fillStyle = sel ? '#ffb030' : '#d88a2a'; roundRect(ctx, TX, y - 13, Math.max(26, TW * v), 26, 13); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,230,0.35)'; roundRect(ctx, TX + 6, y - 10, Math.max(14, TW * v - 12), 7, 4); ctx.fill();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (let n = 1; n < 10; n++) ctx.fillRect(TX + (TW * n) / 10 - 1, y + 5, 2, 7);
        const kx = TX + TW * v;
        if (sel) glow(ctx, kx, y, 46, '#ffd36b', 0.5);
        ctx.beginPath(); ctx.arc(kx, y, sel ? 21 : 18, 0, Math.PI * 2); ctx.fillStyle = '#fff4dc'; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#2a1a0e'; ctx.stroke();
        ink(ctx, Math.round(v * 100) + '%', TX + TW + 30, y, 30, { align: 'left', font: 'display', weight: 400, color: sel ? '#a0300f' : INK });
      } else {
        const on = this.tog[it.id] || 0;
        const bx = TX + 60, bw = 150, bh = 54;
        ctx.fillStyle = '#2a1a0e'; roundRect(ctx, bx - 4, y - bh / 2 - 4, bw + 8, bh + 8, (bh + 8) / 2); ctx.fill();
        ctx.fillStyle = on > 0.5 ? '#3aa04a' : '#8a3a2a'; roundRect(ctx, bx, y - bh / 2, bw, bh, bh / 2); ctx.fill();
        const kx = bx + bh / 2 + (bw - bh) * on;
        text(ctx, on > 0.5 ? 'ON' : 'OFF', on > 0.5 ? bx + 44 : bx + bw - 44, y + 1, { size: 26, color: '#fff8e8', stroke: '#1a0d06', sw: 4 });
        if (sel) glow(ctx, kx, y, 50, '#ffd36b', 0.4);
        ctx.beginPath(); ctx.arc(kx, y, bh / 2 - 5, 0, Math.PI * 2); ctx.fillStyle = '#fff4dc'; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#2a1a0e'; ctx.stroke();
      }
    });
    text(ctx, 'Settings are saved automatically.', W / 2, PY + PH - (this.items.length > 11 ? 16 : 34), { size: 22, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 });
    ctx.restore();
    if (!ov) header(ctx, 'OPTIONS', 50, { h: 92, size: 66 });
    hintRow(ctx, [[[anyTok('move')], 'Select'], [['arrow:left', 'arrow:right'], 'Adjust'], [[anyTok('confirm')], 'Toggle'], [[anyTok('back')], 'Back']]);
  }
}
