// Touch controls (user 2026-10-20: "ลองเข้าผ่านมือถือ เล่นได้แต่ไม่มีปุ่มกด ลองดูการปรับเป็นระบบมือถือ ให้หันจอข้างได้ มีปุ่ม เดิน หรือปล่อยสกิล").
// A phone / tablet layer over the unchanged keyboard + mouse game:
//   - ROOMS (adventure, Training, Bot Battle, Explore battles, PvP lead hero = every world with a human hero on kb1):
//     floating analog JOYSTICK in the left ~45 % (appears under the thumb) + a right-hand cluster ATTACK (big, hold) /
//     SKILL (hero skill icon + cooldown sweep) / ULT (ult icon + charge ring, glows when full) / DASH / HELP (hold:
//     revive / pray, = interact) / EMOTE / PAUSE. Aim = the game's auto-aim (nearest enemy in the move direction, like
//     kb2 / a pad without the right stick) - touch never moves the "mouse", so the mouse-aim stays off.
//   - CAMP (hub, user 2026-11-08: the joystick + buttons covered the icons): no controls at all; a tap = the camp's own click (walk there / open a station).
//   - everything else (menus, cards, map, results, the camp bar / top icons, the AUTO button): a tap = a left click
//     (mouse x / y + _mouseHit, drags move the mouse while held) - the touch events are preventDefault-ed, so the
//     browser's emulated mouse events never fire a second click.
// Input: the touch state is MERGED INTO kb1 (input.touch.held(), read by input._heldFor('kb1')): analog mx / my + the
// action buttons -> input.state('kb1') / attackP edges / PvP lockstep sampling all see touch exactly like the keyboard.
// AUTO (game/autoplay.js manualInput): any finger on a control counts as manual input (input.touch.hitStep).
// On / off: settings.touch = 'auto' (default: shown on touch devices / after the first real touch) | 'on' | 'off'
// (Options > Touch Controls); ?touch=1 / ?touch=0 override (desktop testing + stills). Off = the browser's own
// tap -> mouse emulation, nothing drawn. Portrait on a touch device: a full-screen "Rotate your phone" DOM overlay;
// the first tap tries fullscreen + screen.orientation.lock('landscape') (Android Chrome; iOS Safari refuses -> overlay).
// Tests: tools/touch_test.mjs (headless: touch.down / move / up take LOGICAL 1920x1080 coordinates).
import { input } from './input.js';
import { applyPreset, matchPreset } from './quality.js';
import { text, glow, roundRect, setLiteSprites } from './render.js';
import { tr } from './i18n.js';
import { assets } from './assets.js';
import { cached, drawIcon, skillDisc, heroSprite, clamp01, TAU } from '../game/hud_util.js';
import { AUTO } from '../game/autoplay.js';
import '../scenes/hub_layout.js';   // load order only: without it the hub_layout <-> hub import cycle starts elsewhere and the camp fails (HERO_H before initialization)

const W = 1920, H = 1080;
// ---------------------------------------------------------------- layout (logical px; thumb-sized for a ~6" phone)
// Rooms: the cluster stays left of the DAY timer / Silver Tokens / journal (bottom-right HUD) and under the minimap.
// 2026-11-06 (user: "ปุ่มมันทับมันบังกับด้านหลังมั้ยลองปรับแก้"): ~15 % smaller and pulled toward the corner so less of the fight hides
// under the thumbs; idle buttons are see-through (IDLE_ALPHA) and the captions fade out after LABEL_SECS in a room.
const ROOM_BTNS = [
  { id: 'attack', x: 1610, y: 948, r: 78, label: 'ATTACK' },
  { id: 'skill', x: 1452, y: 1000, r: 56, label: 'SKILL' },
  { id: 'ult', x: 1486, y: 832, r: 56, label: 'ULT' },
  { id: 'dash', x: 1732, y: 806, r: 46, label: 'DASH' },
  { id: 'interact', x: 1640, y: 700, r: 40, label: 'HELP' },   // hold: revive a downed ally / pray at an altar
  { id: 'emote', x: 1846, y: 700, r: 34, label: 'EMOTE' },
  { id: 'pause', x: 1556, y: 58, r: 32, label: '' },
];
const STICK = { rx: 250, ry: 840, R: 112, knob: 52, dead: 0.18 };
const IDLE_ALPHA = 0.6, LABEL_SECS = 12;
const ACTS = ['attack', 'skill', 'ult', 'dash', 'interact', 'pause'];

function zeroHeld() { return { mx: 0, my: 0, attack: false, skill: false, ult: false, dash: false, interact: false, pause: false }; }

export const touch = {
  game: null,
  pref: 'auto',          // 'auto' | 'on' | 'off' (settings.touch / ?touch=)
  device: false,         // coarse pointer / touch screen detected
  touched: false,        // a real touch event happened (auto mode shows the controls from then on)
  mode: null,            // 'room' | null (camp + menus: taps = clicks)
  fingers: new Map(),    // touch id -> {role:'stick'|'btn'|'mouse', id?, x, y}
  stick: { on: false, id: null, bx: STICK.rx, by: STICK.ry, kx: STICK.rx, ky: STICK.ry, mx: 0, my: 0 },
  btn: {},               // button id -> held
  latch: {},             // button id -> pressed since the last held() (a tap shorter than one step is never lost)
  hit: false, hitStep: false,   // a finger touched a control (AUTO: manual input)
  rotate: false,         // portrait overlay shown
  me: null,              // local hero in the room (cooldown / ult art)
  t: 0,
  _el: null, _dom: null, _fsTried: false,

  /** Controls drawn + touches routed (pref + device). */
  enabled() {
    if (this.pref === 'off') return false;
    if (this.pref === 'on') return true;
    return this.device || this.touched;
  },
  /** Joystick / buttons active right now (not a menu). */
  active() { return this.enabled() && !!this.mode; },

  // ------------------------------------------------------------ mode (which controls this screen gets)
  _sync() {
    const g = this.game, prevMode = this.mode;
    let mode = null, me = null;
    if (g && this.enabled() && !(g.transition && g.transition.phase === 'out') && !g.overlays.length) {
      const sc = g.scene, n = g.sceneName;
      if (n !== 'hub' && sc && sc.world && sc.world.players && !sc.world.over && !sc.world.hudHidden) {
        const w = sc.world;
        me = w.players.find((p) => p && !p.isBot && !p.isSummon && !p.isSpirit && (p.dev === 'kb1' || input.alias[p.dev] === 'kb1')) || null;
        if (me) mode = 'room';
      }
    }
    this.me = me;
    if (mode !== prevMode) {
      this.mode = mode; this.modeAt = this.t;
      // screen changed under the fingers: drop every control (a held joystick never walks into the next room)
      for (const [id, f] of this.fingers) if (f.role !== 'mouse') this.fingers.delete(id);
      this.stick.on = false; this.stick.id = null; this.stick.mx = this.stick.my = 0;
      this.btn = {}; this.latch = {};
      if (mode) input.mouse.lastMove = -9999;   // a menu tap must not leave the mouse-aim on in the room
    }
  },
  buttons() {
    return this.mode === 'room' ? ROOM_BTNS : [];
  },

  /** input.update -> _heldFor('kb1'): this step's touch contribution (latched taps cleared). */
  held() {
    this.t = input.frame / 60;
    this._sync();
    this.hitStep = this.hit; this.hit = false;
    this._orient();
    if (!this.mode) { this.latch = {}; return null; }
    const h = zeroHeld();
    h.mx = this.stick.mx; h.my = this.stick.my;
    for (const a of ACTS) h[a] = !!(this.btn[a] || this.latch[a]);
    this.latch = {};
    return h;
  },

  // ------------------------------------------------------------ fingers (LOGICAL coordinates; the DOM layer converts)
  down(id, x, y) {
    if (!this.enabled()) return;
    this._sync();
    if (this.mode) {
      // the AUTO button / badge stays clickable (it sits bottom-left in rooms, under the joystick zone)
      const ar = AUTO.rect;
      const onAuto = ar && x >= ar.x - 6 && x <= ar.x + ar.w + 6 && y >= ar.y - 6 && y <= ar.y + ar.h + 6;
      if (!onAuto) {
        const b = this._btnAt(x, y);
        if (b) {
          this.fingers.set(id, { role: 'btn', id: b.id, x, y });
          this.hit = true;
          this._press(b.id, true);
          return;
        }
        if (!this.stick.on && this._stickZone(x, y)) {
          const S = this.stick;
          S.on = true; S.id = id;
          S.bx = Math.max(STICK.R + 10, Math.min(W * 0.5, x)); S.by = Math.max(STICK.R + 10, Math.min(H - STICK.R - 10, y));
          S.kx = x; S.ky = y;
          this.fingers.set(id, { role: 'stick', x, y });
          this.hit = true;
          this._stickMove(x, y);
          return;
        }
      }
    }
    // a tap = a left click (first free finger only)
    for (const f of this.fingers.values()) if (f.role === 'mouse') return;
    this.fingers.set(id, { role: 'mouse', x, y });
    const m = input.mouse;
    m.x = x; m.y = y; m.pressX = x; m.pressY = y; m.down = true; m.inside = true;
    input._mouseHit = true;
    if (!this.mode) { m.lastMove = input.frame; m.moved = true; }   // menus: hover follows the finger
  },
  move(id, x, y) {
    const f = this.fingers.get(id);
    if (!f) return;
    f.x = x; f.y = y;
    if (f.role === 'stick') this._stickMove(x, y);
    else if (f.role === 'mouse') {
      const m = input.mouse; m.x = x; m.y = y;
      if (!this.mode) { m.lastMove = input.frame; m.moved = true; }
    }
  },
  up(id) {
    const f = this.fingers.get(id);
    if (!f) return;
    this.fingers.delete(id);
    if (f.role === 'stick') { const S = this.stick; S.on = false; S.id = null; S.mx = 0; S.my = 0; }
    else if (f.role === 'btn') this._press(f.id, false);
    else if (f.role === 'mouse') input.mouse.down = false;
  },
  /** All fingers lifted (touchcancel / blur). */
  reset() {
    for (const id of Array.from(this.fingers.keys())) this.up(id);
    this.btn = {}; this.latch = {};
  },

  _press(id, on) {
    if (id === 'emote') { if (on) { const c = (input.getBindings().kb1.emote1 || [])[0] || 'Digit1'; input.tapKey(c); } return; }
    this.btn[id] = on;
    if (on) this.latch[id] = true;
  },
  _btnAt(x, y) {
    for (const b of this.buttons()) if (Math.hypot(x - b.x, y - b.y) <= b.r * 1.18 + 6) return b;
    return null;
  },
  _stickZone(x, y) {
    if (x > W * 0.45) return false;
    return !(y < 230 && x < 760);   // not on the top-left hero panel
  },
  _stickMove(x, y) {
    const S = this.stick, R = STICK.R;
    let dx = x - S.bx, dy = y - S.by, l = Math.hypot(dx, dy);
    if (l > R) {   // the base follows a thumb that slides past the rim (no "stuck at the edge" feeling)
      const k = (l - R) / l; S.bx += dx * k; S.by += dy * k;
      dx = x - S.bx; dy = y - S.by; l = R;
    }
    S.kx = x; S.ky = y;
    const v = l / R;
    if (v < STICK.dead) { S.mx = 0; S.my = 0; return; }
    const k = Math.min(1, (v - STICK.dead) / (1 - STICK.dead)) / (l || 1);   // radial dead zone like a pad stick
    S.mx = dx * k; S.my = dy * k;
  },

  // ------------------------------------------------------------ DOM (browser only)
  /** Hook touch events on the page (canvas coordinates -> logical, same mapping as the mouse). */
  attach(game, canvas) {
    this.game = game;
    this.pref = prefFrom(game);
    if (typeof window === 'undefined' || !window.addEventListener || this._el) return;
    this._el = canvas;
    // DEVICE KIND (user 2026-11-06: "ให้ตัวเกมรับรู้ได้เลยว่า ผู้เล่นเข้าผ่านอะไร มือถือแท๊บเลต pc แล้วเปิดปุ่มต่างๆให้พร้อมเล่น"): phone / tablet ->
    // the touch controls are on from the first frame (+ fullscreen / landscape on the first tap); pc -> keyboard + mouse (touch only after a real touch)
    this.kind = detectKind();
    this.device = this.kind !== 'pc';
    game.device = this.kind;
    setLiteSprites(this.kind !== 'pc');
    if (game.ctx && game.ctx.isGL) game.ctx.asyncTex = game.ctx.evictOn = game.ctx.fastStroke = this.kind !== 'pc';
    if (game.ctx && game.ctx.isGL) { let q = null; try { q = new URLSearchParams(location.search).get('texhalf'); } catch (e) { /* */ } game.ctx.texHalf = q === '1' || (q !== '0' && this.kind !== 'pc'); game.ctx.texHalfForced = q != null; }
    if (game.ctx && game.ctx.isGL) { let k = null; try { k = new URLSearchParams(location.search).get('lowk'); } catch (e) { /* */ } game.ctx.lowK = k != null ? +k || 0 : this.kind !== 'pc' ? 0.6 : 0; game.ctx.lowKForced = k != null; }   // the fight drawn at 60 % on phones / tablets (gl2d beginLow); ?lowk=0 off, ?lowk=0.5 etc. for tests   // half-size textures on phones / tablets (gl2d halfSize); ?texhalf=0/1 for tests   // gl2d: first-time pictures decoded in the background (phones / tablets)
    phoneGraphics(game, this.kind);
    try { document.documentElement.dataset.device = this.kind; } catch (e) { /* no DOM */ }
    const isText = (el) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
    const logical = (t) => {
      const r = canvas && canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0 };
      const v = input.viewport;
      return [(t.clientX - r.left - v.ox) / v.scale, (t.clientY - r.top - v.oy) / v.scale];
    };
    const onStart = (e) => {
      if (this.pref === 'off' || isText(e.target)) return;   // off: the browser's own tap -> mouse emulation
      this.touched = true;
      e.preventDefault();   // no emulated mousedown / click (no double fire), no double-tap zoom, no scroll
      input.lastKind = 'kb';
      for (const t of e.changedTouches) { const [x, y] = logical(t); this.down(t.identifier, x, y); }
    };
    const onMove = (e) => {
      if (this.pref === 'off' || !this.fingers.size) return;
      e.preventDefault();
      for (const t of e.changedTouches) { const [x, y] = logical(t); this.move(t.identifier, x, y); }
    };
    const onEnd = (e) => {
      if (this.pref === 'off') return;
      if (this.fingers.size) e.preventDefault();
      for (const t of e.changedTouches) this.up(t.identifier);
      this._landscape();   // a user gesture: try fullscreen + landscape lock once
    };
    const opt = { passive: false };
    window.addEventListener('touchstart', onStart, opt);
    window.addEventListener('touchmove', onMove, opt);
    window.addEventListener('touchend', onEnd, opt);
    window.addEventListener('touchcancel', (e) => { for (const t of e.changedTouches) this.up(t.identifier); }, opt);
    window.addEventListener('blur', () => this.reset());
    window.addEventListener('resize', () => this._orient());
    try { if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', () => this._orient()); } catch (e) { /* old browsers */ }
    this._orient();
  },
  /** Fullscreen + landscape lock after a tap (Android; iOS Safari has neither - the rotate overlay covers it). */
  _landscape(force) {
    if (!this.device || (this._fsTried && !force)) return;
    this._fsTried = true;
    try {
      const el = document.documentElement, fs = document.fullscreenElement || document.webkitFullscreenElement;
      const lock = () => { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) { /* unsupported */ } };
      if (!fs && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(lock).catch(() => {});
      else if (!fs && el.webkitRequestFullscreen) { el.webkitRequestFullscreen(); lock(); }
      else lock();
    } catch (e) { /* not allowed */ }
  },
  /** Portrait on a touch device -> the "Rotate your phone" overlay (DOM, above the canvas). */
  _orient() {
    let portrait = false;
    try { portrait = typeof window !== 'undefined' && (window.innerHeight || 0) > (window.innerWidth || 0) * 1.05; } catch (e) { portrait = false; }
    const show = this.enabled() && (this.device || this.pref === 'on') && portrait;
    if (show === this.rotate && this._dom) return;
    this.rotate = show;
    const d = this._domEl();
    if (!d) return;
    if (show) {
      const t1 = d.querySelector && d.querySelector('.gu-rot-t1'), t2 = d.querySelector && d.querySelector('.gu-rot-t2');
      if (t1) t1.textContent = tr('Rotate your phone');
      if (t2) t2.textContent = tr('Turn it sideways (landscape) to play');
    }
    if (d.style) d.style.display = show ? 'flex' : 'none';
  },
  _domEl() {
    if (this._dom) return this._dom;
    try {
      if (typeof document === 'undefined' || !document.createElement || !document.body || !document.body.appendChild) return null;
      const d = document.createElement('div');
      d.id = 'gu-rotate';
      d.innerHTML = '<div class="gu-rot-phone"><i></i></div><div class="gu-rot-t1"></div><div class="gu-rot-t2"></div>';
      if (d.addEventListener) d.addEventListener('touchend', () => this._landscape(true));
      document.body.appendChild(d);
      this._dom = d;
      return d;
    } catch (e) { return null; }
  },

  // ------------------------------------------------------------ drawing (engine.touchRender, over everything)
  render(ctx) {
    if (!this.active()) return;
    ctx.save();
    this._drawLock(ctx);
    this._drawStick(ctx);
    for (const b of this.buttons()) this._drawBtn(ctx, b);
    ctx.restore();
  },
  /** The locked foe (game/player.js updateAim, touch lock-on): a turning red-gold ring under its feet + a marker over its head. */
  _drawLock(ctx) {
    const me = this.me, t = me && me._lock, w = this.game && this.game.scene && this.game.scene.world, cam = w && w.camera;
    if (this.mode !== 'room' || !t || t.dead || !cam || !cam.toScreen) return;
    const p = cam.toScreen(t.x, t.y), z = cam.zoom || 1, r = Math.max(34, (t.r || 24) * 1.5) * z, a = this.t * 2.4;
    const top = cam.toScreen(t.x, t.y - (t.height || t.h || 120) - 18);
    ctx.save(); ctx.globalAlpha = 0.9; ctx.lineWidth = 4; ctx.strokeStyle = '#ffcf4a'; ctx.shadowColor = '#ff5a3a'; ctx.shadowBlur = 10;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.42, 0, a + i * TAU / 4, a + i * TAU / 4 + 0.9); ctx.stroke(); }
    ctx.fillStyle = '#ff5a3a'; ctx.beginPath(); const bob = Math.sin(this.t * 6) * 4;
    ctx.moveTo(top.x, top.y + bob); ctx.lineTo(top.x - 11, top.y - 16 + bob); ctx.lineTo(top.x + 11, top.y - 16 + bob); ctx.closePath(); ctx.fill();
    ctx.restore();
  },
  _drawStick(ctx) {
    const S = this.stick, on = S.on;
    const bx = on ? S.bx : STICK.rx, by = on ? S.by : STICK.ry;
    ctx.globalAlpha = on ? 0.95 : 0.34;
    const base = art('stick_base'), knob = art('stick_knob');
    if (base && knob) {   // drawn art (Codex, 2026-11-06: docs/touch_ui/sheet_v2.png)
      ctx.drawImage(base, bx - STICK.R * 1.12, by - STICK.R * 1.12, STICK.R * 2.24, STICK.R * 2.24);
      let kx = bx, ky = by;
      if (on) { const dx = S.kx - bx, dy = S.ky - by, l = Math.hypot(dx, dy), k = l > STICK.R ? STICK.R / l : 1; kx = bx + dx * k; ky = by + dy * k; glow(ctx, kx, ky, STICK.knob * 1.6, '#9ff0c0', 0.3); }
      ctx.drawImage(knob, kx - STICK.knob * 1.12, ky - STICK.knob * 1.12, STICK.knob * 2.24, STICK.knob * 2.24);
      if (!on && this.mode && this.t - (this.modeAt || 0) < LABEL_SECS) text(ctx, 'MOVE', bx, by + STICK.R + 28, { size: 24, font: 'body', weight: 800, color: '#fff3d6', stroke: '#1a0d06', sw: 4, alpha: 0.85 });
      ctx.globalAlpha = 1;
      return;
    }
    ctx.beginPath(); ctx.arc(bx, by, STICK.R, 0, TAU); ctx.fillStyle = 'rgba(14,10,24,0.38)'; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,236,190,0.55)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(bx, by, STICK.R * STICK.dead + 6, 0, TAU); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,236,190,0.25)'; ctx.stroke();
    // 4 direction ticks
    ctx.fillStyle = 'rgba(255,236,190,0.6)';
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4, cx = bx + Math.cos(a) * (STICK.R - 20), cy = by + Math.sin(a) * (STICK.R - 20);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
      ctx.lineTo(cx + Math.cos(a + 2.2) * 9, cy + Math.sin(a + 2.2) * 9);
      ctx.lineTo(cx + Math.cos(a - 2.2) * 9, cy + Math.sin(a - 2.2) * 9);
      ctx.closePath(); ctx.fill();
    }
    let kx = bx, ky = by;
    if (on) { const dx = S.kx - bx, dy = S.ky - by, l = Math.hypot(dx, dy), k = l > STICK.R ? STICK.R / l : 1; kx = bx + dx * k; ky = by + dy * k; }
    if (on) glow(ctx, kx, ky, STICK.knob * 1.6, '#ffd890', 0.35);
    ctx.beginPath(); ctx.arc(kx, ky + 5, STICK.knob, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
    ctx.beginPath(); ctx.arc(kx, ky, STICK.knob, 0, TAU); ctx.fillStyle = on ? 'rgba(255,240,205,0.92)' : 'rgba(255,240,205,0.6)'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#3a2410'; ctx.stroke();
    ctx.beginPath(); ctx.arc(kx - STICK.knob * 0.25, ky - STICK.knob * 0.3, STICK.knob * 0.32, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    if (!on && this.mode && this.t - (this.modeAt || 0) < LABEL_SECS) text(ctx, 'MOVE', bx, by + STICK.R + 28, { size: 24, font: 'body', weight: 800, color: '#fff3d6', stroke: '#1a0d06', sw: 4, alpha: 0.85 });
    ctx.globalAlpha = 1;
  },
  _drawBtn(ctx, b) {
    const held = !!this.btn[b.id] || [...this.fingers.values()].some((f) => f.role === 'btn' && f.id === b.id);
    const p = this.me, r = b.r, t = this.t;
    const k = held ? 0.9 : 1;
    ctx.save();
    ctx.translate(b.x, b.y); ctx.scale(k, k);
    ctx.globalAlpha = held ? 0.98 : IDLE_ALPHA;
    let ready = false;
    const face0 = art(b.id === 'interact' ? 'help' : b.id);
    if (face0 && b.id !== 'skill' && b.id !== 'ult') {   // drawn art button (rim + face + icon in one picture)
      const S2 = r * 2.36;
      ctx.drawImage(face0, -S2 / 2, -S2 / 2, S2, S2);
      if (b.id === 'dash') { const cd = p ? p.dashCd || 0 : 0, mx = p ? p.dashCdMax || 1 : 1; if (cd > 0.02) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r - 2, -Math.PI / 2 + TAU * (1 - clamp01(cd / mx)), Math.PI * 1.5); ctx.closePath(); ctx.fillStyle = 'rgba(10,6,16,0.6)'; ctx.fill(); } }
      if (held) glow(ctx, 0, 0, r * 1.5, '#fff0b0', 0.35);
      this._label(ctx, b, r, held);
      ctx.restore();
      return;
    }
    // body
    ctx.beginPath(); ctx.arc(0, 4, r + 6, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, TAU); ctx.fillStyle = '#1a0d06'; ctx.fill();
    const face = b.id === 'attack' ? '#c0402a' : b.id === 'dash' ? '#1f7a9a' : b.id === 'interact' ? '#3a9a4a' :
      b.id === 'pause' || b.id === 'emote' ? '#4a3a5a' : (p && p.color) || '#6a4ab0';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = face; ctx.fill();
    if (b.id === 'skill' && p) {
      const disc = heroDisc(p, 'skill', r - 4);
      if (disc) ctx.drawImage(disc, -(r - 4), -(r - 4), (r - 4) * 2, (r - 4) * 2);
      const cd = p.skillCd || 0, cdMax = p.skillCdMax || 1;
      if (cd > 0.02) {
        const f = clamp01(cd / cdMax), a0 = -Math.PI / 2 + TAU * (1 - f);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r - 2, a0, Math.PI * 1.5); ctx.closePath();
        ctx.fillStyle = 'rgba(10,6,16,0.66)'; ctx.fill();
        text(ctx, cd >= 1 ? String(Math.ceil(cd)) : cd.toFixed(1), 0, 2, { size: r * 0.62, color: '#ffffff', sw: 6 });
      } else ready = true;
    } else if (b.id === 'ult' && p) {
      const disc = heroDisc(p, 'ult', r - 4);
      if (disc) ctx.drawImage(disc, -(r - 4), -(r - 4), (r - 4) * 2, (r - 4) * 2);
      const e = clamp01((p.energy || 0) / 100);
      if (e < 1) {
        ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, TAU); ctx.fillStyle = 'rgba(10,6,16,0.5)'; ctx.fill();
        text(ctx, Math.floor(e * 100) + '%', 0, 2, { size: r * 0.42, color: '#bff6ff', sw: 5 });
      } else ready = true;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, r + 1, -Math.PI / 2, -Math.PI / 2 + TAU * e); ctx.lineWidth = 7; ctx.strokeStyle = e >= 1 ? '#7ff6ff' : '#2bb8d8'; ctx.stroke();
      ctx.lineCap = 'butt';
      if (e >= 1) { glow(ctx, 0, 0, r * 1.9, '#5ff0ff', 0.45 + 0.2 * Math.sin(t * 6)); ctx.beginPath(); ctx.arc(0, 0, r + 8 + 4 * Math.sin(t * 6), 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(190,250,255,0.8)'; ctx.stroke(); }
    } else if (b.id === 'attack') {
      drawIcon(ctx, 'sword', 0, -6, r * 1.05);
    } else if (b.id === 'dash') {
      drawIcon(ctx, 'chevrons', 0, -2, r * 1.15);
      const cd = p ? p.dashCd || 0 : 0, mx = p ? p.dashCdMax || 1 : 1;
      if (cd > 0.02) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r - 2, -Math.PI / 2 + TAU * (1 - clamp01(cd / mx)), Math.PI * 1.5); ctx.closePath(); ctx.fillStyle = 'rgba(10,6,16,0.6)'; ctx.fill(); }
    } else if (b.id === 'interact') {
      drawIcon(ctx, 'heart', 0, -2, r * 1.0);
    } else if (b.id === 'emote') {   // a drawn smiley (no font glyph: the emoji / dingbat may be missing on a phone)
      const f = r * 0.52;
      ctx.beginPath(); ctx.arc(0, -2, f, 0, TAU); ctx.fillStyle = '#ffd84a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
      ctx.fillStyle = '#1a0d06';
      ctx.beginPath(); ctx.arc(-f * 0.36, -2 - f * 0.25, f * 0.13, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(f * 0.36, -2 - f * 0.25, f * 0.13, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -2 + f * 0.05, f * 0.55, 0.15 * Math.PI, 0.85 * Math.PI); ctx.lineWidth = 3; ctx.stroke();
    }
    else if (b.id === 'pause') { ctx.fillStyle = '#fff3d6'; roundRect(ctx, -13, -15, 9, 30, 3); ctx.fill(); roundRect(ctx, 4, -15, 9, 30, 3); ctx.fill(); }
    const fr = (b.id === 'skill' || b.id === 'ult') && art(b.id === 'skill' ? 'frame_skill' : ready ? 'frame_ult_ready' : 'frame_ult');
    if (fr) {   // ornate gold + jade frame over the hero's skill / ult picture
      const S2 = r * (b.id === 'skill' ? 2.42 : 2.6);
      ctx.drawImage(fr, -S2 / 2, -S2 / 2, S2, S2);
      if (held) glow(ctx, 0, 0, r * 1.5, '#fff0b0', 0.35);
      this._label(ctx, b, r, held);
      ctx.restore();
      return;
    }
    // rim
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.lineWidth = held ? 6 : 4;
    ctx.strokeStyle = held ? '#fff3c0' : ready && (b.id === 'skill' || b.id === 'ult') ? '#ffffff' : 'rgba(255,236,190,0.75)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r - 5, Math.PI * 1.08, Math.PI * 1.62); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.stroke();
    if (held) glow(ctx, 0, 0, r * 1.5, '#fff0b0', 0.35);
    this._label(ctx, b, r, held);
    ctx.restore();
  },
  _label(ctx, b, r, held) {
    if (!(held || this.t - (this.modeAt || 0) < LABEL_SECS)) return;
    const label = b.label;
    if (label) text(ctx, label, 0, r + (b.r > 60 ? 10 : 8), { size: b.r > 60 ? 24 : 19, font: 'body', weight: 800, color: '#fff3d6', stroke: '#1a0d06', sw: 4 });
  },
};

/** 'phone' | 'tablet' | 'pc' from the browser (user agent + touch screen + screen size). iPadOS Safari says "Macintosh": touch points tell it apart. */
export function detectKind() {
  try {
    const ua = String(navigator.userAgent || ''), pts = navigator.maxTouchPoints || 0;
    const mm = window.matchMedia ? (q) => window.matchMedia(q).matches : () => false;
    const coarse = mm('(pointer: coarse)'), fine = mm('(pointer: fine)');
    if (/iPad|Tablet|PlayBook|Silk|Kindle/i.test(ua) || (/Macintosh/.test(ua) && pts > 1) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet';
    if (/iPhone|iPod|Windows Phone|Mobi|Android.*Mobile/i.test(ua)) return 'phone';
    if (coarse || (!fine && (('ontouchstart' in window) || pts > 0))) {   // an unknown touch device: by its short side
      const short = Math.min(screen.width || 0, screen.height || 0) || Math.min(window.innerWidth || 0, window.innerHeight || 0);
      return short && short < 600 ? 'phone' : 'tablet';
    }
  } catch (e) { /* headless */ }
  return 'pc';
}
/** Phones / tablets start on MEDIUM graphics once (user 2026-11-07: "กระตุกมาก ปรับปรุงให้ลื่นไหล"): fewer particles, no map shader, a
 *  lower canvas resolution on phones. Only while the player never picked graphics in Options (settings.gfxByUser). */
export function phoneGraphics(game, kind) {
  try {
    const s0 = game.settings;
    if (s0 && kind === 'pc' && !s0.gfxByUser && s0.gfxAuto !== 'pc:1') {   // user 2026-11-09: PC starts on the best graphics, once (also undoes what auto quality lowered before)
      applyPreset(s0, 'high');
      s0.fps = Math.max(60, +s0.fps || 60); s0.phoneLight = false; delete s0.autoLevel; s0.gfxAuto = 'pc:1';
      if (game.applySettings) game.applySettings();
      if (game.persist) game.persist();
      return;
    }
    const s = s0, mark = kind + ':5';   // v5 (2026-11-07 "ในแทบเล็ตยังกระตุกอยู่ fps 4"): tablets get the phone set too   // v4 (2026-11-07 "มือถือปรับเริ่มต้นให้ลื่นที่สุดก่อนเลย"): the smoothest set on phones   // v2 (2026-11-07 "ลองตั้งค่ากลางๆสำหรับมือถือก่อน"): MEDIUM for every phone / tablet again, once
    if (!s || kind === 'pc' || s.gfxByUser || s.gfxAuto === mark) return;
    // phone: LOW preset (few particles, no glow / weather / map shader) + 30 FPS steady, damage numbers kept, no boss mesh rig; tablet: medium
    if (kind === 'phone') { applyPreset(s, 'low'); Object.assign(s, { particles: 0.2, renderScale: 0.75, dmgNumbers: 'all', bossRig: false, fps: 30, phoneLight: true }); }
    else { applyPreset(s, 'low'); Object.assign(s, { particles: 0.25, renderScale: 0.75, dmgNumbers: 'all', bossRig: false, fps: 30, phoneLight: true }); }   // tablet: the same smooth set (a big screen = more pixels to fill)
    s.quality = matchPreset(s); s.gfxAuto = mark;
    if (game.applySettings) game.applySettings();
    if (game.persist) game.persist();
  } catch (e) { /* settings not ready */ }
}
/** Drawn touch-button art (assets/img/ui/touch/<name>.png, Codex 2026-11-06) or null (then the old drawn buttons). */
function art(name) { const id = 'ui/touch/' + name; return assets.has(id) ? assets.img(id) : null; }
/** Circle-clipped hero skill / ult icon (icons/<hero>_skill|_ult, hero.icons), cached per hero + radius. */
function heroDisc(p, slot, r) {
  const hero = p.hero || {};
  const id = (hero.icons && hero.icons[slot]) || `icons/${hero.id}_${slot}`;
  if (!assets.has(id)) return slot === 'skill' ? skillDisc(hero.id || 'bram', heroSprite(p), p.color || '#6a4ab0', r) : null;
  const D = Math.ceil(r * 2);
  return cached(`touchdisc|${id}|${D}`, D, D, (g) => {
    g.beginPath(); g.arc(D / 2, D / 2, D / 2, 0, TAU); g.clip();
    const img = assets.img(id), k = D / Math.min(img.width, img.height);
    g.drawImage(img, D / 2 - img.width * k / 2, D / 2 - img.height * k / 2, img.width * k, img.height * k);
  });
}
/** settings.touch ('auto' | 'on' | 'off'), ?touch=1 / on -> 'on', ?touch=0 / off -> 'off'. */
function prefFrom(game) {
  const q = game && game.params ? game.params.touch : undefined;
  if (q === '1' || q === 'on' || q === true) return 'on';
  if (q === '0' || q === 'off') return 'off';
  const s = game && game.settings && game.settings.touch;
  return s === 'on' || s === 'off' ? s : 'auto';
}
/** Options changed settings.touch (the ?touch= override wins). */
export function refreshTouchPref(game) { touch.pref = prefFrom(game); if (!touch.enabled()) touch.reset(); touch._orient(); }

/** main.js createGame: hook the touch layer (input merge + engine render hook + DOM events). */
export function installTouch(game, canvas) {
  touch.game = game;
  touch.pref = prefFrom(game);
  input.touch = touch;   // input._heldFor('kb1') merges touch.held()
  game.touchRender = (ctx) => { try { touch.render(ctx); } catch (e) { /* cosmetic */ } };
  if (canvas && typeof window !== 'undefined' && canvas.addEventListener && !globalThis.__HEADLESS__) touch.attach(game, canvas);
  return touch;
}
