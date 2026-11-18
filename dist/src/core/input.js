// Input: two keyboard layouts, mouse aim (kb1), up to 4 gamepads, virtual devices (bots/tests).
// Nothing touches the DOM at import time; call input.attach(canvas) once in the browser.

// ---------------------------------------------------------------- bindings (Options > Key Bindings)
// Gameplay actions are rebindable per device group: kb1 (keyboard + mouse: codes 'Mouse0' LMB, 'Mouse1' MMB,
// 'Mouse2' RMB), kb2 (keyboard) and pad (every gamepad; button names below). Each action holds up to 2 inputs
// (primary, alt). Saved as settings.bindings = {kb1:{action:[codes]}, kb2:{...}, pad:{...}} (only what differs is
// irrelevant: the whole table is stored). Menu keys (confirm / back / start) stay fixed so menus always work.
export const BIND_ACTIONS = ['up', 'down', 'left', 'right', 'attack', 'skill', 'ult', 'dash', 'interact', 'pause',
  'emote1', 'emote2', 'emote3', 'emote4', 'emote5', 'emote6', 'emote7', 'emote8'];
export const PAD_ACTIONS = ['attack', 'skill', 'ult', 'dash', 'interact', 'pause', 'emote'];   // pad: emote = hold + D-pad
export const PAD_BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'LS', 'RS'];
export const DEFAULT_BINDINGS = {
  kb1: {
    up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
    // V4: Skill = right mouse button (KeyK stays a menu "back" key)
    attack: ['KeyJ', 'Mouse0'], skill: ['Mouse2'], ult: ['KeyQ', 'KeyL'], dash: ['Space', 'ShiftLeft'], interact: ['KeyE'],
    pause: ['Escape'],
    emote1: ['Digit1'], emote2: ['Digit2'], emote3: ['Digit3'], emote4: ['Digit4'], emote5: ['Digit5'], emote6: ['Digit6'], emote7: ['Digit7'], emote8: ['Digit8'],
  },
  kb2: {
    up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
    attack: ['Numpad1', 'Comma'], skill: ['Numpad2', 'Period'], ult: ['Numpad3', 'Slash'], dash: ['Numpad0', 'ShiftRight'],
    interact: ['NumpadEnter', 'ControlRight'], pause: ['Escape'],
    emote1: ['Numpad4'], emote2: ['Numpad5'], emote3: ['Numpad6'], emote4: ['Numpad7'], emote5: ['Numpad8'], emote6: ['Numpad9'], emote7: [], emote8: [],
  },
  pad: { attack: ['X', 'RT'], skill: ['B'], ult: ['Y', 'LT'], dash: ['A'], interact: ['RB', 'LB'], pause: ['Start'], emote: ['Back'] },
};
// fixed menu keys (not rebindable)
const MENUMAP = {
  kb1: { up: [], down: [], left: [], right: [],   // + the bound movement keys (buildKeymap)
    confirm: ['Space', 'Enter', 'KeyJ'], back: ['Escape', 'Backspace', 'KeyK'], start: ['Escape'] },
  kb2: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
    confirm: ['NumpadEnter', 'ControlRight', 'Numpad1'], back: ['Numpad2', 'NumpadDecimal'], start: ['NumpadDecimal'] },
};
/** Deep copy of the default bindings (or of one device group). */
export function defaultBindings(group) {
  const src = group ? DEFAULT_BINDINGS[group] : DEFAULT_BINDINGS;
  return JSON.parse(JSON.stringify(src));
}
let BIND = defaultBindings();
// menu directions = fixed keys + the bound movement keys (rebinding WASD keeps menus navigable with the new keys)
let KEYMAP = buildKeymap();
function buildKeymap() {
  const out = {};
  for (const dev of ['kb1', 'kb2']) {
    const b = BIND[dev], m = MENUMAP[dev], k = {};
    for (const a of BIND_ACTIONS) k[a] = (b[a] || []).filter(Boolean);
    for (const a of ['confirm', 'back', 'start']) k[a] = m[a];
    for (const d of ['up', 'down', 'left', 'right']) k['m_' + d] = Array.from(new Set(m[d].concat(k[d])));
    out[dev] = k;
  }
  return out;
}
const KEY_NAMES = {
  Space: 'SPC', Enter: 'Enter', Escape: 'Esc', Backspace: 'Bksp', Tab: 'Tab', ShiftLeft: 'LShift', ShiftRight: 'RShift',
  ControlLeft: 'LCtrl', ControlRight: 'RCtrl', AltLeft: 'LAlt', AltRight: 'RAlt', CapsLock: 'Caps', MetaLeft: 'Win', MetaRight: 'Win',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Comma: ',', Period: '.', Slash: '/', Semicolon: ';',
  Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\',Minus: '-', Equal: '=', Backquote: '`',
  NumpadEnter: 'Num↵', NumpadDecimal: 'Num.', NumpadAdd: 'Num+', NumpadSubtract: 'Num-', NumpadMultiply: 'Num*', NumpadDivide: 'Num/',
  Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Insert: 'Ins', Delete: 'Del', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
};
/** Short label for a KeyboardEvent.code / 'MouseN' / pad button name. */
export function keyLabel(code) {
  if (!code) return '—';
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  let m;
  if ((m = /^Key([A-Z])$/.exec(code))) return m[1];
  if ((m = /^Digit(\d)$/.exec(code))) return m[1];
  if ((m = /^Numpad(\d)$/.exec(code))) return 'Num' + m[1];
  if (PAD_BUTTONS.includes(code)) return code;
  return code.length > 6 ? code.slice(0, 6) : code;
}
// Gamepad standard mapping
const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, LS: 10, RS: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DEADZONE = 0.25;
const PAD_EMOTE_SLOTS = [0, 1, 2, 4];   // V5.1: BACK + D-pad up / right / down / left -> emote slots (laugh heart thumbs angry)
const REPEAT_DELAY = 22, REPEAT_RATE = 7; // frames @60Hz
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Backspace', 'Slash',
  'Numpad0', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad7', 'Numpad8', 'Numpad9', 'NumpadEnter', 'NumpadDecimal', 'ShiftRight', 'ControlRight', 'F1', 'F2', 'F3', 'F4', 'Quote']);   // F1-F4: battle orders (game/command.js) (game/command.js)
const ACTIONS = ['attack', 'skill', 'ult', 'dash', 'interact', 'pause'];
const PAD_IDX = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, Back: 8, Start: 9, LS: 10, RS: 11 };
const MENU_KEYS = ['up', 'down', 'left', 'right', 'confirm', 'back', 'start'];

function zeroInput() {
  return { mx: 0, my: 0, ax: 0, ay: 0, aimActive: false, aimMouse: false, mouseX: 0, mouseY: 0,
    attack: false, skill: false, ult: false, dash: false, interact: false, pause: false,
    attackP: false, skillP: false, ultP: false, dashP: false, interactP: false, pauseP: false };
}
function zeroMenu() { return { up: false, down: false, left: false, right: false, confirm: false, back: false, start: false }; }

function devRecord() {
  return { held: {}, prevHeld: {}, state: zeroInput(), menu: zeroMenu(), repeat: { up: 0, down: 0, left: 0, right: 0 }, active: false };
}

function radialDeadzone(x, y, dz = DEADZONE) {
  const l = Math.hypot(x, y);
  if (l < dz) return [0, 0];
  const k = Math.min(1, (l - dz) / (1 - dz)) / l;
  return [x * k, y * k];
}

export const input = {
  keys: new Set(),          // currently held KeyboardEvent.codes
  hits: new Set(),          // pressed since last update (latched, so quick taps are never lost)
  frameHits: new Set(),     // codes pressed this step (for anyKeyPressed / debug keys)
  devs: { kb1: devRecord(), kb2: devRecord() },
  pads: [],                 // last polled gamepads (index 0..3)
  virtual: {},              // bot0..bot3 pending partial states
  overrides: {},            // dev -> forced PlayerInput (sim autopilot)
  mouse: { x: 960, y: 540, down: false, rdown: false, mdown: false, moved: false, lastMove: -99, clicked: false, inside: true },
  lastKind: 'kb',           // 'kb' | 'pad' (for prompts & cursor hiding)
  frame: 0,
  viewport: { ox: 0, oy: 0, scale: 1 },  // css px -> logical mapping (set by engine on resize)
  attached: false,
  _anyPressed: false,
  _mouseHit: false, _mouseRHit: false, _mouseMHit: false,
  framePress: null,         // {code, kind:'kb'|'pad', dev} first key / mouse button / pad button pressed this step (bind capture)
  textFocus: false,         // an HTML text field has focus: the game ignores the keyboard (hub/profile name entry)

  /** Called by text fields on focus/blur; focusing drops every held key so nothing sticks. */
  setTextFocus(on) {
    on = !!on;
    if (on === this.textFocus) return;
    this.textFocus = on;
    this.keys.clear(); this.hits.clear();
  },

  /** Hook DOM listeners (browser only). */
  attach(target, canvas) {
    if (this.attached || !target || !target.addEventListener) return;
    this.attached = true;
    const isText = (el) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
    target.addEventListener('keydown', (e) => {
      if (this.textFocus || isText(e.target)) return;   // typing a name: keys belong to the text field
      if (GAME_KEYS.has(e.code) || (e.code === 'Escape')) e.preventDefault();
      if (!e.repeat) { this.hits.add(e.code); }
      this.keys.add(e.code);
      this.lastKind = 'kb';
    }, { passive: false });
    target.addEventListener('keyup', (e) => { this.keys.delete(e.code); if (GAME_KEYS.has(e.code)) e.preventDefault(); });
    target.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; this.mouse.rdown = false; this.mouse.mdown = false; });
    const el = canvas || target;
    const toLogical = (e) => {
      const rect = el.getBoundingClientRect ? el.getBoundingClientRect() : { left: 0, top: 0 };
      const v = this.viewport;
      this.mouse.x = (e.clientX - rect.left - v.ox) / v.scale;
      this.mouse.y = (e.clientY - rect.top - v.oy) / v.scale;
    };
    el.addEventListener('mousemove', (e) => {
      toLogical(e);
      if (Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) > 0 || e.movementX === undefined) {
        this.mouse.moved = true; this.mouse.lastMove = this.frame; this.lastKind = 'kb';
      }
    });
    el.addEventListener('mousedown', (e) => {
      toLogical(e);
      if (e.button === 0) { this.mouse.down = true; this._mouseHit = true; this.mouse.pressX = this.mouse.x; this.mouse.pressY = this.mouse.y; }   // press point (drags on slow frames)
      if (e.button === 2) { this.mouse.rdown = true; this._mouseRHit = true; }
      if (e.button === 1) { this.mouse.mdown = true; this._mouseMHit = true; e.preventDefault(); }   // no auto-scroll
      this.mouse.lastMove = this.frame; this.lastKind = 'kb';
    });
    target.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.mouse.down && e.clientX != null) toLogical(e);   // drags end exactly at the release point
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rdown = false;
      if (e.button === 1) this.mouse.mdown = false;
    });
    // V4: right click = Skill — the browser menu must never open over the game (canvas, letterbox, any overlay
    // except a text field); auxclick (middle / right) default actions are suppressed too.
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    if (target !== el) {
      target.addEventListener('contextmenu', (e) => { if (!isText(e.target)) e.preventDefault(); });
      target.addEventListener('mousedown', (e) => {
        if (e.button !== 2 || isText(e.target) || e.target === el) return;   // canvas handles its own
        toLogical(e); this.mouse.rdown = true; this._mouseRHit = true; this.mouse.lastMove = this.frame; this.lastKind = 'kb';
      });
    }
    el.addEventListener('auxclick', (e) => { if (e.button === 2 || e.button === 1) e.preventDefault(); });
    // a drag that leaves the canvas (scrollbar thumb, sliders) keeps following the pointer until the button is released
    if (target !== el) target.addEventListener('mousemove', (e) => {
      if (this.mouse.down && e.buttons !== undefined && !(e.buttons & 1)) { this.mouse.down = false; return; }   // released outside the window
      if (this.mouse.down && e.target !== el) toLogical(e);
    });
    el.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    el.addEventListener('mouseenter', () => { this.mouse.inside = true; });
  },

  _pollPads() {
    let list = [];
    // phones / tablets (2026-11-07 perf): getGamepads() every frame is costly there - asked only once a pad has ever connected
    // (the 'gamepadconnected' event) or a second has passed since the last ask
    const t = Date.now();
    if (this.touch && this.touch.device && !this._padSeen && this._padAskAt && t - this._padAskAt < 1000) list = null;   // (phones / tablets only)
    else {
      this._padAskAt = t;
      if (!this._padHook && typeof window !== 'undefined' && window.addEventListener) { this._padHook = true; window.addEventListener('gamepadconnected', () => { this._padSeen = true; try { document.documentElement.dataset.pad = '1'; } catch (e) { /* */ } }); }
      try { list = (typeof navigator !== 'undefined' && navigator.getGamepads) ? navigator.getGamepads() : []; } catch (e) { list = []; }
      if (list) for (const gp of list) if (gp) { if (!this._padSeen) { try { document.documentElement.dataset.pad = '1'; } catch (e) { /* */ } } this._padSeen = true; break; }
    }
    if (list === null) list = this._padList || []; else this._padList = list;
    const pads = [null, null, null, null];
    if (list) for (const gp of list) { if (gp && gp.connected !== false && gp.index < 4) pads[gp.index] = gp; }
    this.pads = pads;
    for (let i = 0; i < 4; i++) {
      const id = 'pad' + i;
      if (pads[i] && !this.devs[id]) this.devs[id] = devRecord();
      if (!pads[i] && this.devs[id]) { this.devs[id].active = false; }
      if (pads[i] && this.devs[id]) this.devs[id].active = true;
    }
  },

  _heldFor(dev) {
    const h = {};
    if (dev === 'kb1' || dev === 'kb2') {
      const map = KEYMAP[dev], kb1 = dev === 'kb1';
      for (const k in map) {
        let v = false;
        const list = map[k];
        for (let i = 0; i < list.length; i++) {
          const code = list[i];
          if (code.charCodeAt(0) === 77 && code.startsWith('Mouse')) { if (kb1 && this._mouseHeld(+code[5])) { v = true; break; } }
          else if (this.keys.has(code) || this.hits.has(code)) { v = true; break; }
        }
        h[k] = v;
      }
      if (kb1 && (this.mouse.down || this._mouseHit)) h.mouseConfirm = true;
      let mx = (h.right ? 1 : 0) - (h.left ? 1 : 0), my = (h.down ? 1 : 0) - (h.up ? 1 : 0);
      if (mx && my) { mx *= Math.SQRT1_2; my *= Math.SQRT1_2; }
      h.mx = mx; h.my = my; h.ax = 0; h.ay = 0;
      // touch controls (core/touch.js, user 2026-10-20): joystick (analog) + buttons merged into kb1
      const T = kb1 && this.touch ? this.touch.held() : null;
      if (T) {
        for (const a of ACTIONS) if (T[a]) h[a] = true;
        if (T.mx || T.my) { h.mx = T.mx; h.my = T.my; }
      }
      h.up = h.m_up; h.down = h.m_down; h.left = h.m_left; h.right = h.m_right;   // menu directions (fixed + bound move keys)
      return h;
    }
    const idx = +dev.slice(3);
    const gp = this.pads[idx];
    if (!gp) return null;
    const b = (i) => { const bt = gp.buttons && gp.buttons[i]; return !!(bt && (bt.pressed || bt.value > 0.5)); };
    const ax = (i) => (gp.axes && gp.axes[i]) || 0;
    let [lx, ly] = radialDeadzone(ax(0), ax(1));
    const [rx, ry] = radialDeadzone(ax(2), ax(3), 0.35);
    const du = b(PAD.UP), dd = b(PAD.DOWN), dl = b(PAD.LEFT), dr = b(PAD.RIGHT);
    // V5.1 emotes: hold BACK (View / Select) + D-pad = emote (the D-pad does not move the hero while BACK is held)
    const anyB = (list) => { for (let i = 0; i < list.length; i++) { const k = PAD_IDX[list[i]]; if (k != null && b(k)) return true; } return false; };
    const PB = BIND.pad;
    const back = anyB(PB.emote || []);   // emote modifier (default Back)
    h.emo = back ? (du ? 0 : dr ? 1 : dd ? 2 : dl ? 3 : -1) : -1;
    if ((du || dd || dl || dr) && !back) {
      lx = (dr ? 1 : 0) - (dl ? 1 : 0); ly = (dd ? 1 : 0) - (du ? 1 : 0);
      if (lx && ly) { lx *= Math.SQRT1_2; ly *= Math.SQRT1_2; }
    }
    h.mx = lx; h.my = ly; h.ax = rx; h.ay = ry;
    h.attack = anyB(PB.attack || []);
    h.skill = anyB(PB.skill || []);
    h.ult = anyB(PB.ult || []);
    h.dash = anyB(PB.dash || []);
    h.interact = anyB(PB.interact || []);
    h.pause = anyB(PB.pause || []);
    h.confirm = b(PAD.A);
    h.back = b(PAD.B) || b(PAD.BACK);
    h.start = b(PAD.START);
    const sx = ax(0), sy = ax(1);
    h.up = du || sy < -0.55; h.down = dd || sy > 0.55; h.left = dl || sx < -0.55; h.right = dr || sx > 0.55;
    for (let i = 0; i < (gp.buttons ? gp.buttons.length : 0); i++) if (b(i)) h['b' + i] = true;
    return h;
  },

  /** Poll + compute edges. Called by Game once per fixed step. */
  update() {
    this.frame++;
    this._pollPads();
    this._anyPressed = this.hits.size > 0 || this._mouseHit || this._mouseRHit;
    this.frameHits = new Set(this.hits);
    this.framePress = null;
    for (const c of this.hits) { this.framePress = { code: c, kind: 'kb', dev: 'kb' }; break; }
    if (!this.framePress) {
      const mb = this._mouseHit ? 0 : this._mouseRHit ? 2 : this._mouseMHit ? 1 : -1;
      if (mb >= 0) this.framePress = { code: 'Mouse' + mb, kind: 'kb', dev: 'kb1' };
    }
    for (const id in this.devs) {
      const d = this.devs[id];
      const held = this._heldFor(id);
      if (!held) { d.state = zeroInput(); d.menu = zeroMenu(); d.prevHeld = {}; continue; }
      const prev = d.prevHeld;
      const s = d.state;
      s.mx = held.mx; s.my = held.my;
      for (const a of ACTIONS) { s[a] = !!held[a]; s[a + 'P'] = !!held[a] && !prev[a]; }
      // pad: any newly pressed button
      if (id.startsWith('pad')) {
        for (const k in held) if (k[0] === 'b' && /^b\d+$/.test(k) && !prev[k]) {
          this._anyPressed = true; this.lastKind = 'pad';
          const name = PAD_BUTTONS[+k.slice(1)];
          if (name && (!this.framePress || this.framePress.kind !== 'pad')) this.framePress = { code: name, kind: 'pad', dev: id };
        }
        if (Math.abs(held.mx) + Math.abs(held.my) > 0.5) this.lastKind = 'pad';
      }
      // aim
      if (id === 'kb1') {
        const recent = this.frame - this.mouse.lastMove < 60 * 4 && this.mouse.inside;
        s.aimMouse = recent; s.mouseX = this.mouse.x; s.mouseY = this.mouse.y;
        if (recent) {
          const dx = this.mouse.x - 960, dy = this.mouse.y - 540, l = Math.hypot(dx, dy) || 1;
          s.ax = dx / l; s.ay = dy / l; s.aimActive = true;
        } else { s.ax = 0; s.ay = 0; s.aimActive = false; }
        s.touchLock = !!(this.touch && this.touch.active() && this.touch.mode === 'room');   // phone / tablet: auto lock-on + auto fire (game/player.js updateAim, user 2026-11-07)
        if (s.touchLock) { s.aimMouse = false; s.aimActive = false; }
      } else if (id === 'kb2') {
        s.ax = 0; s.ay = 0; s.aimActive = false; s.aimMouse = false;
      } else {
        const l = Math.hypot(held.ax, held.ay);
        s.aimActive = l > 0.2; s.aimMouse = false;
        s.ax = l > 0 ? held.ax / l : 0; s.ay = l > 0 ? held.ay / l : 0;
      }
      // menu with key repeat
      const m = d.menu;
      for (const k of ['up', 'down', 'left', 'right']) {
        if (held[k]) {
          d.repeat[k]++;
          const r = d.repeat[k];
          m[k] = r === 1 || (r > REPEAT_DELAY && (r - REPEAT_DELAY) % REPEAT_RATE === 1);
        } else { d.repeat[k] = 0; m[k] = false; }
      }
      m.confirm = !!held.confirm && !prev.confirm;
      m.back = !!held.back && !prev.back;
      m.start = !!held.start && !prev.start;
      if (id === 'kb1' && this._mouseHit) m.click = true; else m.click = false;
      m.rclick = id === 'kb1' && this._mouseRHit;
      // V5.1 emotes: pad = BACK + D-pad edge (-> PAD_EMOTE_SLOTS); keyboards read frameHits in emotePressed()
      d.emote = id.startsWith('pad') && held.emo >= 0 && held.emo !== prev.emo ? PAD_EMOTE_SLOTS[held.emo] : -1;
      d.prevHeld = held;
    }
    // virtual devices
    for (const id in this.virtual) {
      const p = this.virtual[id];
      let d = this.devs[id];
      if (!d) { d = this.devs[id] = devRecord(); d.virtual = true; }
      const prev = d.prevHeld;
      const s = Object.assign(zeroInput(), p);
      for (const a of ACTIONS) s[a + 'P'] = !!p[a + 'P'] || (!!s[a] && !prev[a]);
      d.state = s;
      const m = d.menu;
      const held = { up: s.my < -0.5 || !!p.up, down: s.my > 0.5 || !!p.down, left: s.mx < -0.5 || !!p.left, right: s.mx > 0.5 || !!p.right,
        confirm: !!p.confirm, back: !!p.back, start: !!p.start };
      for (const k of MENU_KEYS) m[k] = held[k] && !prev[k];
      d.prevHeld = Object.assign({}, held, { attack: s.attack, skill: s.skill, ult: s.ult, dash: s.dash, interact: s.interact, pause: s.pause });
      d.active = true;
    }
    this.hits.clear();
    // (2026-11-10, tablet: "กด f1-f4 ไม่ได้") a click / tap of THIS step, still readable by the scene's update after this - _mouseHit is
    // cleared right here, so code that read it later (the F1-F4 order buttons, PvP order taps) never saw a click or a tap
    this.clickStep = this._mouseHit;
    this._mouseHit = false; this._mouseRHit = false; this._mouseMHit = false;
    this.mouse.moved = false;
  },

  /** PlayerInput for a device (zeroed if absent). */
  state(dev) {
    if (this.overrides[dev]) return this.overrides[dev];
    const d = this.devs[dev];
    return d ? d.state : ZERO;
  },
  menu(dev) {
    const d = this.devs[dev];
    return d ? d.menu : ZERO_MENU;
  },
  /** OR of menu() over all real devices. */
  menuAny() {
    const out = { up: false, down: false, left: false, right: false, confirm: false, back: false, start: false, click: false, dev: null };
    for (const id of this.connected()) {
      const m = this.devs[id] && this.devs[id].menu;
      if (!m) continue;
      for (const k in out) if (k !== 'dev' && m[k]) { out[k] = true; if (!out.dev) out.dev = id; }
    }
    return out;
  },
  /** Device id whose confirm/start was pressed this step, or null. */
  joinPressed() {
    for (const id of this.connected()) {
      const m = this.devs[id] && this.devs[id].menu;
      if (m && (m.confirm || m.start)) return id;
    }
    return null;
  },
  /** Real devices available: kb1, kb2 always + connected pads. */
  connected() {
    const out = ['kb1', 'kb2'];
    for (let i = 0; i < 4; i++) if (this.pads[i]) out.push('pad' + i);
    return out;
  },
  /** Drive a virtual device (bot0..bot3 or any custom id). null removes it. */
  setVirtual(dev, partial) {
    if (partial == null) { delete this.virtual[dev]; delete this.devs[dev]; return; }
    this.virtual[dev] = partial;
  },
  /** Virtual device -> real device for prompts / rumble ({pvpB: 'kb1'}; game/pvp.js, user 2026-10-20). */
  alias: {},
  /** Force state(dev) to return `st` (PlayerInput) — sim autopilot / attract mode. null clears. */
  override(dev, st) {
    if (st == null) delete this.overrides[dev];
    else this.overrides[dev] = Object.assign(zeroInput(), st);
  },
  /** Simulate a key tap (held for one step). Used by tools/sim.mjs and debug. */
  tapKey(code) { this.hits.add(code); this.lastKind = 'kb'; },
  keyDown(code) { this.keys.add(code); this.hits.add(code); },
  keyUp(code) { this.keys.delete(code); },
  /**
   * V5.1 emote slot (0..7) pressed this step by a device, else -1. kb1: Digit1..Digit8, kb2: Numpad4..Numpad9 (slots
   * 0..5), pads: hold BACK + D-pad up / right / down / left (slots 0 / 1 / 2 / 4). Slot -> emote id: game/emotes.js
   * EMOTE_KEYS. Polled in rooms (game/banter.js) and the camp (scenes/hub_npc.js) only.
   */
  emotePressed(dev) {
    if (!dev || this.textFocus) return -1;
    if (dev === 'kb1' || dev === 'kb2') {
      const B = BIND[dev];
      for (let i = 0; i < 8; i++) {
        const list = B['emote' + (i + 1)] || [];
        for (const code of list) if (code && (this.frameHits.has(code) || (dev === 'kb1' && this._mouseHitB(code)))) return i;
      }
      return -1;
    }
    const d = this.devs[dev];
    return d && d.emote != null ? d.emote : -1;
  },
  /** Was this KeyboardEvent.code pressed during the last step? */
  pressedKey(code) { return this.frameHits.has(code); },
  isDown(code) { return this.keys.has(code); },
  anyKeyPressed() { return this._anyPressed; },
  isPad(dev) { return typeof dev === 'string' && dev.startsWith('pad'); },
  /**
   * Short label for UI prompts - follows the player's key bindings. kb1 Skill = 'RMB' by default (HUD draws a mouse
   * glyph for 'RMB'/'LMB'/'MMB'). 'move' = the four movement keys ('WASD', arrows).
   */
  promptFor(dev, action) {
    if (this.alias[dev]) dev = this.alias[dev];   // virtual device shown with a real one's keys (PvP lead hero: game/pvp.js)
    const pad = this.isPad(dev);
    if (dev !== 'kb1' && dev !== 'kb2' && !pad) return '';
    if (action === 'confirm') return dev === 'kb1' ? 'SPC' : dev === 'kb2' ? 'Num↵' : 'A';
    if (action === 'back') return dev === 'kb1' ? 'Esc' : dev === 'kb2' ? 'Num.' : 'B';
    if (action === 'start') return dev === 'kb1' ? 'Esc' : dev === 'kb2' ? 'Num.' : 'Start';
    if (pad) {
      if (action === 'move') return 'LS';
      const l = BIND.pad[action];
      return l && l[0] ? keyLabel(l[0]) : '?';
    }
    const B = BIND[dev];
    if (action === 'move') {
      const u = keyLabel((B.up || [])[0]), d = keyLabel((B.down || [])[0]), l = keyLabel((B.left || [])[0]), r = keyLabel((B.right || [])[0]);
      if (u === '↑' && d === '↓' && l === '←' && r === '→') return '←↑↓→';
      return u + l + d + r;
    }
    const l = B[action];
    const first = l && l.find(Boolean);
    return first ? keyLabel(first) : '?';
  },
  // ---------------------------------------------------------------- bindings API
  /** Replace the active bindings (settings.bindings; missing groups / actions fall back to the defaults). */
  setBindings(b) {
    const out = defaultBindings();
    if (b && typeof b === 'object') {
      for (const g of ['kb1', 'kb2', 'pad']) {
        const src = b[g];
        if (!src || typeof src !== 'object') continue;
        for (const a in out[g]) if (Array.isArray(src[a])) out[g][a] = src[a].filter((c) => typeof c === 'string' && c).slice(0, 2);
      }
    }
    BIND = out;
    KEYMAP = buildKeymap();
    return BIND;
  },
  /** Current bindings (live object - copy before editing). */
  getBindings() { return BIND; },
  _mouseHeld(btn) {
    const m = this.mouse;
    return btn === 0 ? (m.down || this._mouseHit) : btn === 2 ? (m.rdown || this._mouseRHit) : btn === 1 ? (m.mdown || this._mouseMHit) : false;
  },
  _mouseHitB(code) {
    return code === 'Mouse0' ? this._mouseHit : code === 'Mouse2' ? this._mouseRHit : code === 'Mouse1' ? this._mouseMHit : false;
  },
  /** First key / mouse button / pad button pressed this step: {code, kind:'kb'|'pad', dev} or null (bind capture). */
  capturePress() { return this.framePress; },
  /** Prompt label for "whoever is playing" (menus). */
  promptAny(action) { return this.promptFor(this.lastKind === 'pad' ? (this.connected().find((d) => d.startsWith('pad')) || 'kb1') : 'kb1', action); },
  /** Rumble (best effort). */
  rumble(dev, strength = 0.5, ms = 120) {
    try {
      if (this.alias[dev]) dev = this.alias[dev];
      if (!this.isPad(dev)) return;
      const gp = this.pads[+dev.slice(3)];
      const act = gp && gp.vibrationActuator;
      if (act && act.playEffect) act.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 }).catch(() => {});
    } catch (e) { /* ignore */ }
  },
  reset() {
    this.keys.clear(); this.hits.clear(); this.overrides = {}; this.virtual = {};
    for (const id in this.devs) { this.devs[id].prevHeld = {}; this.devs[id].state = zeroInput(); this.devs[id].menu = zeroMenu(); }
  },
};
const ZERO = Object.freeze(zeroInput());
const ZERO_MENU = Object.freeze(zeroMenu());
export { zeroInput };
