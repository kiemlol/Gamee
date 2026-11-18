// Options > Key Bindings: every gameplay action x (Keyboard 1, Keyboard 2, Gamepad), two slots each (primary / alt).
// Select a cell (arrows / D-pad / mouse hover) -> Confirm or click -> "Press a key..." capture (Esc cancels; keyboard 1
// also takes LMB / RMB / MMB, gamepad columns take A B X Y LB RB LT RT Back Start LS RS). A key already used by another
// action (on either keyboard / on the pad) is swapped into the edited cell's old slot (toast says so). Delete or right
// click clears a cell. "Reset" buttons restore one device's defaults. Saved in settings.bindings, applied at once
// (input.setBindings via game.applySettings), so HUD prompts (input.promptFor) show the new keys.
import { W } from '../core/engine.js';
import { input, BIND_ACTIONS, defaultBindings, keyLabel } from '../core/input.js';
import { text, panel, glow, roundRect, rgba } from '../core/render.js';
import { chunky, ink, drawKeys, INK, INK_SOFT } from './screens_ui.js';

const ACTION_NAMES = {
  up: 'Move Up', down: 'Move Down', left: 'Move Left', right: 'Move Right', attack: 'Attack', skill: 'Skill', ult: 'Ultimate',
  dash: 'Dash', interact: 'Interact / Revive', pause: 'Pause', emote: 'Emote modifier (pad)',
};
for (let i = 1; i <= 8; i++) ACTION_NAMES['emote' + i] = 'Emote ' + i;
const PAD_DIR = { emote1: 'Up', emote2: 'Right', emote3: 'Down', emote5: 'Left' };   // pad emotes: hold modifier + D-pad (input.js)
const ROWS = BIND_ACTIONS.concat(['emote']);
// columns: [group, slot]
const COLS = [['kb1', 0], ['kb1', 1], ['kb2', 0], ['kb2', 1], ['pad', 0], ['pad', 1]];
const GROUP_NAMES = { kb1: 'Keyboard 1', kb2: 'Keyboard 2', pad: 'Gamepad' };
const GROUP_COLORS = { kb1: '#ff4d4d', kb2: '#3fa9ff', pad: '#4ee36a' };
const RESERVED = new Set(['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', 'MetaLeft', 'MetaRight', 'ContextMenu']);

export const BIND_PANEL = { x: 60, y: 96, w: W - 120, h: 900 };
const P = BIND_PANEL;
const TOP = P.y + 128, RH = 34, LBLX = P.x + 60, C0 = P.x + 400, CW = (P.w - 440) / 6;
const BTN_Y = P.y + P.h - 58;
const BUTTONS = [
  { id: 'reset_kb1', label: 'Reset Keyboard 1' }, { id: 'reset_kb2', label: 'Reset Keyboard 2' },
  { id: 'reset_pad', label: 'Reset Gamepad' }, { id: 'back', label: 'Back' },
];

/** Is cell (row action, group) editable? (pads: movement is the stick / D-pad; emotes are modifier + D-pad) */
function editable(action, group) {
  if (group === 'pad') return action === 'attack' || action === 'skill' || action === 'ult' || action === 'dash' || action === 'interact' || action === 'pause' || action === 'emote';
  return action !== 'emote';
}

export class BindingsPage {
  constructor(game) { this.game = game; this.row = 0; this.col = 0; this.cap = null; this.toast = null; this.toastT = 0; this.btn = -1; }
  enter() { this.row = 0; this.col = 0; this.cap = null; this.toast = null; this.btn = -1; }
  binds() {
    const s = this.game.settings;
    if (!s.bindings) s.bindings = JSON.parse(JSON.stringify(input.getBindings()));
    for (const g of ['kb1', 'kb2', 'pad']) if (!s.bindings[g]) s.bindings[g] = defaultBindings(g);
    return s.bindings;
  }
  cellCode(action, group, slot) {
    const B = this.binds()[group] || {};
    const l = B[action] || [];
    return l[slot] || '';
  }
  save(msg) {
    const g = this.game;
    g.applySettings();
    g.persist();
    if (msg) this.say(msg);
  }
  say(msg, bad = false) { this.toast = { msg, bad }; this.toastT = 3.2; }
  setCell(action, group, slot, code) {
    const B = this.binds();
    const list = (B[group][action] || []).slice(0, 2);
    while (list.length < 2) list.push('');
    list[slot] = code;
    B[group][action] = list.filter(Boolean);   // an alt left alone moves up to primary
  }
  /** Assign a captured code to the selected cell (conflict swap). */
  assign(code) {
    const action = ROWS[this.row], [group, slot] = COLS[this.col];
    const old = this.cellCode(action, group, slot);
    if (code === old) { this.say(keyLabel(code) + ' is already set here.'); return; }
    if (RESERVED.has(code)) { this.say(keyLabel(code) + ' is reserved.', true); return; }
    if (code === 'Escape' && action !== 'pause') { this.say('Esc is reserved for Pause / Back.', true); return; }
    if (code.startsWith('Mouse') && group !== 'kb1') { this.say('Mouse buttons work on Keyboard 1 only.', true); return; }
    const B = this.binds();
    // conflicts: keyboards share one keyboard (kb1 + kb2), the pad group is separate; Pause may share Esc
    const scope = group === 'pad' ? ['pad'] : ['kb1', 'kb2'];
    let swapped = null;
    for (const g of scope) {
      for (const a of Object.keys(B[g])) {
        const l = B[g][a] || [];
        for (let k = 0; k < l.length; k++) {
          if (l[k] !== code || (g === group && a === action && k === slot)) continue;
          if (a === 'pause' && action === 'pause') continue;   // both keyboards may pause with Esc
          this.setCell(a, g, k, old);   // swap: the other action gets this cell's old key (or nothing)
          swapped = { a, g };
        }
      }
    }
    this.setCell(action, group, slot, code);
    const name = keyLabel(code);
    if (swapped) this.save(`${name} was on ${ACTION_NAMES[swapped.a]} (${GROUP_NAMES[swapped.g]}) - swapped${old ? ' with ' + keyLabel(old) : ''}.`);
    else this.save(`${ACTION_NAMES[action]} (${GROUP_NAMES[group]}) = ${name}`);
    if (!swapped) this.game.audio.sfx('ui_confirm');
    else this.game.audio.sfx('ui_card');
  }
  clear() {
    const action = ROWS[this.row], [group, slot] = COLS[this.col];
    if (!editable(action, group) || !this.cellCode(action, group, slot)) return;
    this.setCell(action, group, slot, '');
    this.save(`${ACTION_NAMES[action]} (${GROUP_NAMES[group]}) cleared.`);
    this.game.audio.sfx('ui_back');
  }
  reset(group) {
    const B = this.binds();
    B[group] = defaultBindings(group);
    // the other keyboard may hold one of the restored keys: clear it there (keyboards share one physical keyboard)
    const other = group === 'kb1' ? 'kb2' : group === 'kb2' ? 'kb1' : null;
    const cleared = [];
    if (other) {
      const used = new Set();
      for (const a in B[group]) for (const c of B[group][a] || []) if (c && a !== 'pause') used.add(c);
      for (const a in B[other]) {
        const l = B[other][a] || [];
        const keep = l.filter((c) => !(used.has(c) && a !== 'pause'));
        if (keep.length !== l.length) { cleared.push(ACTION_NAMES[a]); B[other][a] = keep; }
      }
    }
    this.save(GROUP_NAMES[group] + ' reset to defaults.' + (cleared.length ? ` Cleared clashing keys on ${GROUP_NAMES[other]}: ${cleared.join(', ')}.` : ''));
    this.game.audio.sfx('ui_confirm');
  }
  cellRect(r, c) { return { x: C0 + c * CW + 6, y: TOP + r * RH - RH / 2 + 2, w: CW - 12, h: RH - 4 }; }
  btnRect(i) { const w = 330, gap = 24, x0 = W / 2 - (BUTTONS.length * w + (BUTTONS.length - 1) * gap) / 2; return { x: x0 + i * (w + gap), y: BTN_Y - 28, w, h: 56 }; }
  /** Returns 'back' when the page should close. */
  update(dt, m, p) {
    const g = this.game;
    if (this.toastT > 0) this.toastT -= dt;
    // ---- capture
    if (this.cap) {
      this.cap.t += dt;
      const press = input.capturePress();
      if (this.cap.t < 0.15) return null;   // ignore the press that opened the capture
      if (this.cap.t > 8) { this.cap = null; this.say('No key pressed - cancelled.'); return null; }
      if (!press) return null;
      const [group] = COLS[this.col];
      if (press.kind === 'kb' && press.code === 'Escape' && ROWS[this.row] !== 'pause') { this.cap = null; g.audio.sfx('ui_back'); this.say('Cancelled.'); return null; }
      if (press.kind === 'kb' && press.code === 'Escape' && group === 'pad') { this.cap = null; g.audio.sfx('ui_back'); this.say('Cancelled.'); return null; }
      if ((group === 'pad') !== (press.kind === 'pad')) { this.say(group === 'pad' ? 'Press a gamepad button (Esc cancels).' : 'Press a key (Esc cancels).', true); return null; }
      this.cap = null;
      this.assign(press.code);
      return null;
    }
    if (m.back) { g.audio.sfx('ui_back'); return 'back'; }
    // ---- navigation: rows 0..ROWS-1 = table, row ROWS = button bar
    const nRows = ROWS.length + 1;
    if (m.up) { this.row = (this.row + nRows - 1) % nRows; g.audio.sfx('ui_move'); }
    if (m.down) { this.row = (this.row + 1) % nRows; g.audio.sfx('ui_move'); }
    const onBar = this.row === ROWS.length;
    const nCols = onBar ? BUTTONS.length : COLS.length;
    if (onBar && this.btn < 0) this.btn = Math.min(BUTTONS.length - 1, Math.floor(this.col * BUTTONS.length / COLS.length));
    if (m.left || m.right) {
      const d = m.left ? -1 : 1;
      if (onBar) this.btn = (this.btn + d + nCols) % nCols; else this.col = (this.col + d + nCols) % nCols;
      g.audio.sfx('ui_move');
    }
    if (!onBar) this.btn = -1;
    // mouse
    let hover = null;
    for (let r = 0; r < ROWS.length && !hover; r++) for (let c = 0; c < COLS.length; c++) if (p.in(this.cellRect(r, c))) { hover = { r, c }; break; }
    let hb = -1;
    for (let i = 0; i < BUTTONS.length; i++) if (p.in(this.btnRect(i))) hb = i;
    if (p.moved) {
      if (hover && (hover.r !== this.row || hover.c !== this.col)) { this.row = hover.r; this.col = hover.c; g.audio.sfx('ui_move'); }
      else if (hb >= 0 && (this.row !== ROWS.length || this.btn !== hb)) { this.row = ROWS.length; this.btn = hb; g.audio.sfx('ui_move'); }
    }
    const rclick = input.menu('kb1').rclick;
    if (rclick && hover) { this.row = hover.r; this.col = hover.c; this.clear(); return null; }
    if (input.pressedKey('Delete') && this.row < ROWS.length) { this.clear(); return null; }
    const act = m.confirm || (p.click && (hover || hb >= 0));
    if (!act) return null;
    if (this.row === ROWS.length) {
      const b = BUTTONS[p.click && hb >= 0 ? hb : this.btn];
      if (!b) return null;
      if (b.id === 'back') { g.audio.sfx('ui_confirm'); return 'back'; }
      this.reset(b.id.slice(6));
      return null;
    }
    const action = ROWS[this.row], [group] = COLS[this.col];
    if (!editable(action, group)) { this.say(group === 'pad' ? 'Gamepad movement is the left stick / D-pad; emotes = modifier + D-pad.' : 'Keyboards use Emote 1-8 keys.', true); return null; }
    this.cap = { t: 0 };
    g.audio.sfx('ui_card');
    return null;
  }
  // ------------------------------------------------------------------ render
  render(ctx, t) {
    panel(ctx, P.x, P.y, P.w, P.h, 'parchment', { seed: 23 });
    panel(ctx, W / 2 - 260, P.y - 50, 520, 100, 'wood', { seed: 24 });
    chunky(ctx, 'KEY BINDINGS', W / 2, P.y, 58);
    // column heads
    for (let c = 0; c < COLS.length; c += 2) {
      const [group] = COLS[c], x = C0 + c * CW, w = CW * 2;
      ctx.fillStyle = rgba(GROUP_COLORS[group], 0.9); roundRect(ctx, x + 8, TOP - 76, w - 16, 38, 10); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#2a1608'; ctx.stroke();
      text(ctx, GROUP_NAMES[group], x + w / 2, TOP - 57, { size: 25, color: '#fff', stroke: '#1a0d06', sw: 5 });
      ink(ctx, 'Primary', x + CW / 2, TOP - 26, 18, { color: INK_SOFT });
      ink(ctx, 'Alt', x + CW * 1.5, TOP - 26, 18, { color: INK_SOFT });
    }
    const capCell = this.cap ? { r: this.row, c: this.col } : null;
    ROWS.forEach((action, r) => {
      const y = TOP + r * RH;
      if (r % 2 === 0) { ctx.fillStyle = 'rgba(120,80,30,0.10)'; ctx.fillRect(P.x + 36, y - RH / 2, P.w - 72, RH); }
      const rowSel = r === this.row;
      ink(ctx, ACTION_NAMES[action], LBLX, y, 23, { align: 'left', color: rowSel ? '#a0300f' : INK });
      for (let c = 0; c < COLS.length; c++) {
        const [group, slot] = COLS[c], q = this.cellRect(r, c);
        const sel = rowSel && c === this.col && this.row < ROWS.length;
        const ed = editable(action, group);
        const cx = q.x + q.w / 2;
        if (sel) {
          ctx.fillStyle = this.cap ? 'rgba(255,200,80,0.55)' : 'rgba(255,180,60,0.35)'; roundRect(ctx, q.x, q.y, q.w, q.h, 8); ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = '#a0300f'; ctx.stroke();
        }
        if (capCell && sel) {
          const a = 0.6 + 0.4 * Math.sin(t * 8);
          ink(ctx, group === 'pad' ? 'Press a button...' : 'Press a key...', cx, y, 19, { color: rgba('#a0300f', a) });
          continue;
        }
        if (!ed) {
          let info = '';
          if (group === 'pad' && slot === 0) {
            if (['up', 'down', 'left', 'right'].includes(action)) info = 'Stick / D-pad';
            else if (PAD_DIR[action]) info = keyLabel((this.binds().pad.emote || [])[0]) + ' + ' + PAD_DIR[action];
          }
          ink(ctx, info || '·', cx, y, 18, { color: INK_SOFT, italic: !!info });
          continue;
        }
        const code = this.cellCode(action, group, slot);
        if (!code) { ink(ctx, '—', cx, y, 22, { color: 'rgba(90,60,30,0.45)' }); continue; }
        drawKeys(ctx, [tokFor(code)], cx, y, 22, 'center');
      }
    });
    // buttons
    BUTTONS.forEach((b, i) => {
      const q = this.btnRect(i), sel = this.row === ROWS.length && this.btn === i;
      if (sel) glow(ctx, q.x + q.w / 2, q.y + q.h / 2, 160, '#ffb84a', 0.3);
      panel(ctx, q.x, q.y, q.w, q.h, 'wood', { seed: 30 + i });
      text(ctx, b.label, q.x + q.w / 2, q.y + q.h / 2 + 1, { size: 26, color: sel ? '#ffe23a' : '#f2e6c8', stroke: '#1a0d06', sw: 5 });
    });
    // toast / help line
    const msg = this.cap ? (COLS[this.col][0] === 'pad' ? 'Press a gamepad button for ' : 'Press a key for ') + ACTION_NAMES[ROWS[this.row]] + '  (Esc cancels)'
      : this.toastT > 0 && this.toast ? this.toast.msg : 'Confirm / click a cell to rebind  ·  Delete / right-click clears  ·  a used key is swapped';
    const bad = !this.cap && this.toastT > 0 && this.toast && this.toast.bad;
    ink(ctx, msg, W / 2, BTN_Y - 50, 22, { italic: true, color: bad ? '#c0301a' : this.cap ? '#a0300f' : INK_SOFT, alpha: this.toastT > 0 && !this.cap ? Math.min(1, this.toastT * 2) : 1 });
  }
}
function tokFor(code) {
  if (code === 'Mouse0') return 'LMB';
  if (code === 'Mouse2') return 'RMB';
  if (['A', 'B', 'X', 'Y'].includes(code)) return 'pad:' + code;
  const l = keyLabel(code);
  if (l === 'Num↵') return 'key:NumEnt';   // the display font has no ↵ glyph
  return l.startsWith('arrow:') ? l : ({ '↑': 'arrow:up', '↓': 'arrow:down', '←': 'arrow:left', '→': 'arrow:right' })[l] || 'key:' + l;
}
