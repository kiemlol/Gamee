// Meta-screen helpers (hub / profile / leaderboard / results EXP): HTML name field overlaid on the canvas, hero head
// portraits, rank badges, EXP bars, the profile card and speech bubbles. Not a scene.
import { localHero } from '../game/hero_names.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { isBrowser, isHeadless } from '../core/env.js';
import { text, drawSprite, glow, roundRect, measure, rgba, shade, bar, starPath, wrapText, bake, bakeScale } from '../core/render.js';
import { HEROES } from '../data/heroes.js';
import { EYE_PX, EYE_REF } from '../data/eyes.js';
import { expProgress, rankFor, titleFor, MAX_NAME } from '../game/profile.js';
import { INK, INK_SOFT, CREAM } from './screens_ui.js';
import { itemDef, rarityOf, entryRarity, rarityStroke, GOLD_ID, STAR_ID } from '../data/items.js';
import { say as speak } from '../core/i18n.js';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ hero info (works before the V2 heroes land)
const V2_FALLBACK = {
  brakka: { id: 'brakka', name: 'Brakka', title: 'Orc Berserker', role: 'Melee Bruiser', hp: 190, speed: 245, color: '#d84a2a', lightColor: '#ff8a5a',
    trait: { name: 'Bloodlust', desc: '+1% damage for every 4% HP missing (max +25%).' },
    basicName: 'Cleave', skillName: 'Axe Whirl', skillDesc: 'Spin for 1.4 s, hitting everything around you and pulling small foes in.', skillCd: 7,
    ultName: 'Blood Rage', ultDesc: '7 s of rage: faster, harder hits and lifesteal, ending in a ground-splitting slam.',
    stats: { basic: { dmg: 20, rate: 0.48, range: 125 } } },
  sera: { id: 'sera', name: 'Lisa', title: 'Flame Sorceress', role: 'Ranged Control', hp: 95, speed: 255, color: '#ff7a2a', lightColor: '#ffc070',
    trait: { name: 'Blazing Heart', desc: 'Her burns deal +30% and she is immune to chill.' },
    basicName: 'Flame Lance', skillName: 'Inferno Field', skillDesc: 'The ground erupts in fire: damage and a 1.6 s STUN, then burning ground.', skillCd: 8,
    ultName: 'Phoenix', ultDesc: 'A flaming phoenix sweeps forward, burning foes and healing allies.',
    stats: { basic: { dmg: 13, rate: 0.38, range: 900 } } },
  garrick: { id: 'garrick', name: 'Garrick', title: 'Musketeer', role: 'Long-range Sniper', hp: 120, speed: 250, color: '#4a7ac8', lightColor: '#ffe0a0',
    trait: { name: 'Steady Aim', desc: 'Standing still 0.5 s makes the next shot +30% damage.' },
    basicName: 'Musket Shot', skillName: 'Heavy Shot', skillDesc: 'Aim, then fire a massive piercing shot that sends monsters flying.', skillCd: 6,
    ultName: 'Bayonet Charge', ultDesc: 'Charge through the enemy line, stunning everyone, then a point-blank blast.',
    stats: { basic: { dmg: 28, rate: 0.9, range: 1150 } } },
};
export function heroInfo(id) { return (HEROES[id] && localHero(id)) || V2_FALLBACK[id] || HEROES.bram; }   // main jobs: your own job hero carries your name
/** 0..1 ratings for the stat bars: hp, speed, damage, range. */
export function heroRatings(id) {
  const h = heroInfo(id), b = (h.stats && h.stats.basic) || {};
  const dps = ((b.dmg || 10) * (b.count || 1)) / Math.max(0.15, b.rate || 0.5);
  const range = b.range || 120;
  return {
    hp: Math.min(1, (h.hp || 100) / 200),
    speed: Math.min(1, Math.max(0.15, ((h.speed || 250) - 200) / 85)),
    damage: Math.min(1, Math.max(0.15, dps / 45)),
    range: Math.min(1, Math.max(0.12, range / 1150)),
  };
}

// ------------------------------------------------------------------ PHONE EDIT BAR (user 2026-11-07: "เวอร์ชั่นมือถือ ตอนสมัครไอดี บัคมาก ช่องไม่ตรง ...
// ตัวหนังสืออ่านไม่ได้"): on a phone / tablet the <input> no longer floats over the canvas at canvas scale (a ~8 px font, and the page
// zoomed / slid when the keyboard opened). Tapping a field opens ONE big edit bar at the top of the screen: the field's name, a 20 px
// input in the page's own Thai font, OK. Its text goes straight into the field (TextField.value); OK / Enter = the field's onEnter.
const ME = { f: null, root: null, inp: null, lab: null };
export function touchPhone() {
  try { const d = document.documentElement && document.documentElement.dataset.device; return !isHeadless && (d === 'phone' || d === 'tablet'); } catch (e) { return false; }
}
function mobileRoot() {
  if (ME.root) return ME.root;
  const root = document.createElement('div');
  root.id = 'mobile-edit';
  root.style.cssText = 'position:fixed;inset:0;z-index:60;display:none;background:rgba(8,4,12,0.62);font-family:"Kanit","Alegreya",sans-serif;-webkit-text-size-adjust:100%;touch-action:manipulation';
  root.innerHTML = '<div style="position:absolute;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);width:min(560px,calc(100% - 24px));box-sizing:border-box;'
    + 'background:#f7ecd2;border:3px solid #2a1408;border-radius:16px;padding:12px 14px 14px;box-shadow:0 8px 24px rgba(0,0,0,.5)">'
    + '<div data-k="lab" style="font:600 16px/1.3 Kanit,sans-serif;color:#6b4a2c;margin:0 4px 8px"></div>'
    + '<div style="display:flex;gap:10px;align-items:center">'
    + '<input data-k="inp" style="flex:1;min-width:0;height:48px;box-sizing:border-box;font:500 20px/1.2 Kanit,sans-serif;color:#2a1a0e;background:#fffaf0;border:2px solid #c2361c;border-radius:12px;padding:0 12px;outline:none">'
    + '<button data-k="ok" type="button" style="height:48px;padding:0 20px;font:700 18px/1 Kanit,sans-serif;color:#fff;background:#2e9447;border:2px solid #1a4a22;border-radius:12px">ตกลง</button>'
    + '</div></div>';
  document.body.appendChild(root);
  ME.root = root; ME.inp = root.querySelector('[data-k=inp]'); ME.lab = root.querySelector('[data-k=lab]');
  const stop = (e) => e.stopPropagation();
  for (const ev of ['touchstart', 'touchmove', 'touchend', 'mousedown', 'pointerdown', 'keyup']) root.addEventListener(ev, stop);
  root.addEventListener('click', (e) => { if (e.target === root) closeMobileEdit(false); });   // tap outside the bar = done typing
  root.querySelector('[data-k=ok]').addEventListener('click', (e) => { e.preventDefault(); closeMobileEdit(true); });
  ME.inp.addEventListener('input', () => { if (ME.f) ME.f.value = ME.inp.value; });
  ME.inp.addEventListener('compositionstart', () => { ME.comp = true; });
  ME.inp.addEventListener('compositionend', () => { ME.comp = false; if (ME.f) ME.f.value = ME.inp.value; });
  ME.inp.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.isComposing || ME.comp || e.keyCode === 229) return;
    if (e.key === 'Enter') { e.preventDefault(); closeMobileEdit(true); }
    else if (e.key === 'Escape') { e.preventDefault(); closeMobileEdit(false); }
  });
  return root;
}
function mobileEdit(f) {
  if (ME.f && ME.f !== f) closeMobileEdit(false);
  const root = mobileRoot(), inp = ME.inp;
  ME.f = f; f.focused = true; input.setTextFocus && input.setTextFocus(true);
  inp.type = f.el && f.el.type === 'password' ? 'password' : 'text';
  inp.maxLength = f.max; inp.placeholder = f.placeholder || '';
  inp.setAttribute('autocomplete', (f.el && f.el.getAttribute && f.el.getAttribute('autocomplete')) || 'off');
  inp.autocapitalize = 'off'; inp.spellcheck = false;
  ME.lab.textContent = (f.el && f.el.getAttribute && f.el.getAttribute('aria-label')) || f.placeholder || '';
  inp.value = f.value;
  root.style.display = 'block';
  try { inp.focus({ preventScroll: true }); const n = inp.value.length; inp.setSelectionRange(n, n); } catch (e) { /* */ }
  if (f.onFocus) f.onFocus();
}
function closeMobileEdit(enter) {
  const f = ME.f; if (!f) return;
  f.value = ME.inp.value;
  ME.f = null; f.focused = false;
  try { ME.inp.blur(); } catch (e) { /* */ }
  ME.root.style.display = 'none';
  input.setTextFocus && input.setTextFocus(false);
  try { window.scrollTo(0, 0); } catch (e) { /* the page never stays slid up after the keyboard */ }
  if (enter && f.onEnter) f.onEnter(f.value);
}

// ------------------------------------------------------------------ HTML text field (Thai IME friendly)
/**
 * <input> overlaid on the canvas at a logical rect. While it has focus the game ignores the keyboard
 * (input.textFocus). Headless: a stub element; `value` can be set directly.
 */
export class TextField {
  constructor(opts = {}) {
    this.max = opts.maxLength || MAX_NAME;
    this.placeholder = opts.placeholder || '';
    this.onEnter = opts.onEnter || null; this.onEscape = opts.onEscape || null; this.onFocus = opts.onFocus || null;
    this.el = null; this.rect = null; this.size = opts.size || 40; this.visible = false; this.focused = false; this._value = opts.value || '';
    this.composing = false;
    if (!isBrowser || typeof document === 'undefined' || !document.createElement) return;
    try {
      const el = document.createElement('input');
      if (!el || typeof el !== 'object') return;
      el.type = 'text';
      el.maxLength = this.max;
      el.autocomplete = 'off'; el.spellcheck = false;
      if (el.setAttribute) { el.setAttribute('aria-label', 'Adventurer name'); el.setAttribute('autocomplete', 'off'); el.setAttribute('maxlength', String(this.max)); }
      el.placeholder = this.placeholder;
      el.value = this._value;
      el.className = 'gu-textfield';
      Object.assign(el.style || (el.style = {}), {
        position: 'fixed', display: 'none', zIndex: '20', border: 'none', outline: 'none', background: 'transparent',
        color: '#2a1a0e', padding: '0 0.4em', margin: '0', boxSizing: 'border-box', textAlign: 'center',
        fontFamily: '"Alegreya", "Kanit", Georgia, serif', fontWeight: '800', caretColor: '#c2361c',
      });
      const stop = (e) => { if (e && e.stopPropagation) e.stopPropagation(); };
      if (el.addEventListener) {
        el.addEventListener('click', () => { if (touchPhone()) mobileEdit(this); });
        el.addEventListener('focus', () => { if (touchPhone()) return; this.focused = true; input.setTextFocus && input.setTextFocus(true); if (this.onFocus) this.onFocus(); });
        el.addEventListener('blur', () => { if (touchPhone()) return; this.focused = false; input.setTextFocus && input.setTextFocus(false); });
        el.addEventListener('compositionstart', () => { this.composing = true; });
        el.addEventListener('compositionend', () => { this.composing = false; });
        el.addEventListener('keydown', (e) => {
          stop(e);
          if (e.isComposing || this.composing || e.keyCode === 229) return;
          if (e.key === 'Enter' || e.code === 'NumpadEnter') { if (e.preventDefault) e.preventDefault(); this.blur(); if (this.onEnter) this.onEnter(this.value); }
          else if (e.key === 'Escape') { if (e.preventDefault) e.preventDefault(); this.blur(); if (this.onEscape) this.onEscape(); }
          else if (e.key === 'Tab') { if (e.preventDefault) e.preventDefault(); this.blur(); }
        });
        el.addEventListener('keyup', stop);
        el.addEventListener('mousedown', stop);
        el.addEventListener('pointerdown', stop);
      }
      if (document.body && document.body.appendChild) document.body.appendChild(el);
      this.el = el;
    } catch (e) { this.el = null; }
  }
  get value() { return this.el ? String(this.el.value || '') : this._value; }
  set value(v) { v = Array.from(String(v || '')).slice(0, this.max).join(''); this._value = v; if (this.el) this.el.value = v; }
  /** True when the DOM element draws the text itself (real browser, visible + focused). */
  get drawsText() { return !!(this.el && this.visible && this.focused && !isHeadless && ME.f !== this); }
  /** Place over a logical rect {x,y,w,h} (call every frame while shown). */
  show(rect, size) {
    this.rect = rect; if (size) this.size = size;
    this.visible = true;
    const el = this.el;
    if (!el || !el.style) return;
    let left = 0, top = 0;
    try {
      const cv = document.getElementById && document.getElementById('game');
      const r = cv && cv.getBoundingClientRect ? cv.getBoundingClientRect() : { left: 0, top: 0 };
      left = r.left; top = r.top;
    } catch (e) { /* */ }
    const v = input.viewport || { ox: 0, oy: 0, scale: 1 };
    const css = (n) => Math.round(n * 100) / 100 + 'px';
    el.style.left = css(left + v.ox + rect.x * v.scale);
    el.style.top = css(top + v.oy + rect.y * v.scale);
    el.style.width = css(rect.w * v.scale);
    el.style.height = css(rect.h * v.scale);
    el.style.fontSize = css(this.size * v.scale);
    // the canvas draws the text while the field is not being edited (keeps the look consistent)
    el.style.display = 'block';
    el.style.opacity = this.focused ? '1' : '0.01';
    // phones / tablets: the box over the canvas is only a see-through TAP target (read-only, no keyboard, 16 px so iOS never zooms);
    // the tap opens the big edit bar (mobileEdit) inside the same touch, so iOS lets its keyboard open
    if (touchPhone()) { el.readOnly = true; el.style.opacity = '0.01'; el.style.fontSize = '16px'; }
  }
  hide() {
    this.visible = false;
    if (this.focused) this.blur();
    if (this.el && this.el.style) this.el.style.display = 'none';
  }
  focus() {
    if (this.el && touchPhone()) { mobileEdit(this); return; }
    if (!this.el) { this.focused = true; return; }
    if (this.el.style) { this.el.style.display = 'block'; this.el.style.opacity = '1'; }
    try { this.el.focus && this.el.focus({ preventScroll: true }); } catch (e) { /* */ }
    try { const n = this.value.length; this.el.setSelectionRange && this.el.setSelectionRange(n, n); } catch (e) { /* */ }
    if (isHeadless) this.focused = true;
  }
  blur() {
    if (ME.f === this) closeMobileEdit(false);
    if (this.el) { try { this.el.blur && this.el.blur(); } catch (e) { /* */ } }
    this.focused = false;
    input.setTextFocus && input.setTextFocus(false);
    try { const cv = document.getElementById && document.getElementById('game'); if (cv && cv.focus) cv.focus({ preventScroll: true }); } catch (e) { /* */ }
  }
  destroy() {
    this.hide();
    const el = this.el;
    this.el = null;
    try { if (el && el.parentNode) el.parentNode.removeChild(el); else if (el && el.remove) el.remove(); } catch (e) { /* */ }
    input.setTextFocus && input.setTextFocus(false);
  }
}

// ------------------------------------------------------------------ portraits & badges
/** Round hero head portrait (clipped from frame 0). */
/**
 * EYE-LOCK rule for round avatars (user rule): both eyes sit at the CENTRE of the circle, zoom from the eye -> feet
 * distance (tools/eyes.py EYE_PX), so every hero / costume / tall-glaive hero shows the same face size and position.
 * -> {id (skinned sprite), ax, ay (image-fraction anchor = eye centre), scale} or null (no eye data).
 * hh = the draw height Milo's body would have (Milo's eye->feet = EYE_REF x hh).
 */
const HEAD_K = 0.86;   // a touch less zoom than the old feet-anchored crop so the hair / hats stay inside the ring
export function eyeLock(spriteId, hh) {
  const id = assets.skinned(spriteId), e = EYE_PX[id.replace(/_\d+$/, '')];
  const img = e && assets.img(id);
  if (!img || !img.width) return null;
  return { id, ax: e[0] / img.width, ay: e[1] / img.height, scale: (EYE_REF * hh) / Math.max(1, e[2] - e[1]) };
}
export function heroHead(ctx, heroId, x, y, r, opts = {}) {
  const ring = opts.ring || '#e6cf96', bg = opts.bg || '#3a2a20';
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y + 3, r + 5, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r + 4, 0, TAU); ctx.fillStyle = '#1a0d06'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  const g = ctx.createRadialGradient(x, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, shade(bg, 0.35)); g.addColorStop(1, bg);
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  const hh = r * (opts.zoom || 3.6);
  // eye data is for frame 0: the eye-locked head always uses the idle frame (frame 1 = a small hop instead)
  const eye = !opts.sil && eyeLock(`heroes/${heroId}_0`, hh * HEAD_K);   // silhouettes keep the full-body crop
  if (eye) drawSprite(ctx, eye.id, x + (opts.dx || 0) * r, y - (opts.frame ? r * 0.06 : 0), { raw: true, ax: eye.ax, ay: eye.ay, scale: eye.scale, flip: !!opts.flip, alpha: opts.alpha == null ? 1 : opts.alpha, sil: opts.sil });
  else drawSprite(ctx, `heroes/${heroId}_${opts.frame || 0}`, x + (opts.dx || 0) * r, y - r * 1.02 + hh, { h: hh, flip: !!opts.flip, alpha: opts.alpha == null ? 1 : opts.alpha, sil: opts.sil });
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = Math.max(2, r * 0.09); ctx.strokeStyle = ring; ctx.stroke();
  ctx.restore();
}

/** Rank badge for a level: icons/rank_* art, or a vector shield in the rank colour. */
export function rankBadge(ctx, level, x, y, size, opts = {}) {
  const rk = rankFor(level);
  if (opts.glow) glow(ctx, x, y, size * 1.1, rk.color, 0.35);
  if (assets.has(rk.icon)) {
    const img = assets.img(rk.icon), k = size / Math.max(img.width, img.height);
    ctx.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k);
    return rk;
  }
  const s = size / 2;
  ctx.save(); ctx.translate(x, y);
  const shield = () => {
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.86, -s * 0.62); ctx.lineTo(s * 0.78, s * 0.2);
    ctx.quadraticCurveTo(s * 0.5, s * 0.78, 0, s); ctx.quadraticCurveTo(-s * 0.5, s * 0.78, -s * 0.78, s * 0.2); ctx.lineTo(-s * 0.86, -s * 0.62); ctx.closePath();
  };
  shield(); ctx.fillStyle = '#1a0d06'; ctx.lineWidth = s * 0.22; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  const g = ctx.createLinearGradient(0, -s, 0, s);
  g.addColorStop(0, rk.light); g.addColorStop(0.5, rk.color); g.addColorStop(1, rk.dark);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = s * 0.07; ctx.strokeStyle = rgba('#ffffff', 0.55); ctx.save(); ctx.scale(0.74, 0.74); shield(); ctx.stroke(); ctx.restore();
  starPath(ctx, 0, -s * 0.05, s * 0.42, 0.45, 5); ctx.fillStyle = rgba('#fffbe8', 0.92); ctx.fill();
  ctx.lineWidth = s * 0.06; ctx.strokeStyle = rk.dark; ctx.stroke();
  ctx.restore();
  return rk;
}

/** "Lv 12" pill. */
export function levelPill(ctx, level, x, y, size = 22, opts = {}) {
  const label = 'Lv ' + level;
  const w = measure(ctx, label, size, 'display') + size * 0.9, h = size * 1.3;
  const rk = rankFor(level);
  ctx.fillStyle = '#1a0d06'; roundRect(ctx, x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, h / 2 + 3); ctx.fill();
  ctx.fillStyle = opts.fill || shade(rk.dark, -0.2); roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
  text(ctx, label, x, y + 1, { size, color: opts.color || rk.light, sw: 0 });
  return w;
}

/** The EXP bar's moving shine alone (a baked bar gets it drawn live on top). */
export function expShine(ctx, x, y, w, h, frac, t) {
  if (!(frac > 0.02)) return;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w * frac, h); ctx.clip();
  const sx = x + ((t * 0.6) % 1.6) * w * frac - 40;
  const g = ctx.createLinearGradient(sx, 0, sx + 80, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,240,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(sx, y, 80, h);
  ctx.restore();
}
/** Golden EXP bar with a moving shine. frac 0..1, ghost (optional) = gain preview. */
export function expBar(ctx, x, y, w, h, frac, opts = {}) {
  bar(ctx, x, y, w, h, frac, { fill: opts.fill || '#ffc83a', back: opts.back || '#2a1a14', border: '#120a08', skew: opts.skew == null ? h * 0.5 : opts.skew, ghostFrac: opts.ghost, ghostColor: '#fff4c0' });
  if (opts.t != null) expShine(ctx, x, y, w, h, frac, opts.t);
  if (opts.star !== false) {
    const sx = x - h * 0.3, sy = y + h / 2;
    if (assets.has('icons/exp_star')) { const img = assets.img('icons/exp_star'), k = (h * 2.1) / Math.max(img.width, img.height); ctx.drawImage(img, sx - img.width * k / 2, sy - img.height * k / 2, img.width * k, img.height * k); }
    else { starPath(ctx, sx, sy, h * 0.95, 0.48, 5); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#4a2a06'; ctx.stroke(); }
  }
}

/**
 * Profile card (hub top-left / profile select): head, name, rank badge, "Lv 12 · Veteran", EXP bar + numbers.
 * profile {name, heroId, exp}; opts {w, t, flash (level-up glow 0..1), expShown (animated exp)}.
 */
export function profileCard(ctx, p, x, y, opts = {}) {
  const w = opts.w || 560, h = 150;
  const exp = opts.expShown != null ? opts.expShown : p.exp;
  const pr = expProgress(exp);
  // opts.bake (the camp's top bar): drawn once into a canvas, again only when what it shows changes; the shine stays live
  if (opts.bake && !(opts.flash > 0) && !(opts.goldFlash > 0)) {
    const key = [p.name, p.heroId, Math.floor(exp), p.gold, p.stars, w, opts.gold].join('|');
    bake(ctx, 'profileCard', key, x, y, w + 6, h + 8, (g) => profileCard(g, p, x, y, Object.assign({}, opts, { bake: false, t: null })));
    const tx = x + 162, bx = tx + 26, bw = w - (bx - x) - 30;
    if (opts.t != null) expShine(ctx, bx, y + 106, bw, 22, pr.frac, opts.t);
    return { x, y, w, h };
  }
  const rk = rankFor(pr.level);
  ctx.save();
  // plate
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, x + 6, y + 8, w, h, 22); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#4a3020'); g.addColorStop(1, '#2a1a10');
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 22); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = rgba(rk.color, 0.6); roundRect(ctx, x + 7, y + 7, w - 14, h - 14, 17); ctx.stroke();
  if (opts.flash > 0) glow(ctx, x + 90, y + h / 2, 200, '#ffe27a', opts.flash * 0.7);
  heroHead(ctx, p.heroId, x + 84, y + h / 2 - 4, 56, { ring: rk.color });
  rankBadge(ctx, pr.level, x + 36, y + h - 34, 50);
  const tx = x + 162;
  const showGold = opts.gold !== false && p.gold != null;
  let gw = showGold ? goldPill(ctx, p.gold, x + w - 22, y + 40, { size: 22, align: 'right', flash: opts.goldFlash || 0 }) + 14 : 0;
  if (showGold) gw += starPill(ctx, p.stars || 0, x + w - 22 - gw, y + 40, { size: 22, align: 'right' }) + 10;   // V4.1 Star Tokens
  text(ctx, p.name, tx, y + 42, { size: 40, color: CREAM, stroke: '#120a08', sw: 6, align: 'left', maxWidth: w - 200 - gw });
  text(ctx, `Lv ${pr.level}  ·  ${titleFor(pr.level)}`, tx, y + 84, { size: 25, font: 'body', weight: 800, color: rk.light, stroke: '#120a08', sw: 4, align: 'left' });
  text(ctx, rk.name, x + w - 26, y + 84, { size: 21, font: 'body', weight: 800, italic: true, color: rgba(rk.color, 0.95), sw: 0, align: 'right' });
  const bx = tx + 26, bw = w - (bx - x) - 30;
  expBar(ctx, bx, y + 106, bw, 22, pr.frac, { t: opts.t });
  const nums = pr.max ? 'MAX' : `${Math.floor(pr.into)} / ${pr.need}`;
  text(ctx, nums, bx + bw / 2, y + 118, { size: 17, font: 'body', weight: 800, color: '#fff8e0', stroke: '#2a1408', sw: 4 });
  ctx.restore();
  return { x, y, w, h };
}

// ------------------------------------------------------------------ speech bubble
/** Cream speech bubble with a tail pointing at (x, y). alpha / pop (0..1 scale-in). */
const SB_LAYOUT = new Map();
export function speechBubble(ctx, str, x, y, opts = {}) {
  str = speak(String(str == null ? '' : str));   // character speech (Thai in Thai mode)
  const size = opts.size || 22, maxW = opts.maxW || 300;
  // BAKED (2026-11-08: bubbles were ~17 % of a camp frame on a slow tablet - wrap + measure + paths + every line's outline, each frame):
  // laid out once per line said, drawn once into a canvas, then only scaled (pop) / faded
  const lk = str + '|' + size + '|' + maxW;
  let L = SB_LAYOUT.get(lk);
  if (!L) {
    ctx.font = `800 ${size}px "Alegreya", "Kanit", Georgia, serif`;
    const lines = wrapLines(ctx, str, size, maxW, 'body', 800);
    const lh = size * 1.18;
    const w = Math.min(maxW, Math.max(...lines.map((l) => measure(ctx, l, size, 'body', 800)))) + size * 1.2;
    L = { lines, lh, w, h: lines.length * lh + size * 0.7 };
    if (SB_LAYOUT.size > 300) SB_LAYOUT.clear();
    SB_LAYOUT.set(lk, L);
  }
  const pop = opts.pop == null ? 1 : opts.pop;
  ctx.save();
  ctx.globalAlpha *= opts.alpha == null ? 1 : opts.alpha;
  ctx.translate(x, y);
  const sc = bakeScale(ctx);
  ctx.scale(pop, pop);
  const key = lk + '|' + (opts.fill || '') + (opts.border || '') + (opts.color || '');
  bake(ctx, 'sb:' + key, key, -L.w / 2, -L.h - 16, L.w + 8, L.h + 22, (g) => speechBody(g, L, size, opts), 10, sc);
  ctx.restore();
}
function speechBody(ctx, L, size, opts) {
  const { lines, lh, w, h } = L;
  ctx.save();
  const bx = -w / 2, by = -h - 16;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, bx + 4, by + 5, w, h, 14); ctx.fill();
  ctx.beginPath();
  roundRect(ctx, bx, by, w, h, 14);
  ctx.fillStyle = opts.fill || '#fff8e6'; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = opts.border || '#2a1a0e'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-10, by + h - 2); ctx.lineTo(0, -2); ctx.lineTo(10, by + h - 2); ctx.closePath();
  ctx.fillStyle = opts.fill || '#fff8e6'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-10, by + h); ctx.lineTo(0, -2); ctx.lineTo(10, by + h); ctx.stroke();
  ctx.fillStyle = opts.fill || '#fff8e6'; ctx.fillRect(-8.5, by + h - 6, 17, 5);
  lines.forEach((l, i) => text(ctx, l, 0, by + size * 0.35 + lh * (i + 0.5), { size, font: 'body', weight: 800, color: opts.color || INK, sw: 0 }));
  ctx.restore();
}

// Thai has no spaces between words: a word wider than the line is broken between characters (combining vowel /
// tone marks stay with their base letter).
const THAI_MARK = /[ัิ-ฺ็-๎]/;
function charChunks(ctx, word, size, maxW, font, weight) {
  const out = []; let cur = '';
  for (const ch of Array.from(word)) {
    const tryS = cur + ch;
    if (cur && !THAI_MARK.test(ch) && measure(ctx, tryS, size, font, weight) > maxW) { out.push(cur); cur = ch; } else cur = tryS;
  }
  if (cur) out.push(cur);
  return out;
}
// V4.1: a long spaceless Thai run is first split between words (Intl.Segmenter), then between characters if needed.
let thSeg = null;
function thaiWords(word) {
  if (!/[฀-๿]/.test(word)) return [word];
  if (thSeg === null) { try { thSeg = new Intl.Segmenter('th', { granularity: 'word' }); } catch (e) { thSeg = false; } }
  if (!thSeg) return [word];
  const out = [];
  for (const sg of thSeg.segment(word)) {
    const t = sg.segment;
    if (out.length && (THAI_MARK.test(t[0]) || /^[!?.,~)\]…ๆฯ]+$/.test(t))) out[out.length - 1] += t; else out.push(t);
  }
  return out.length ? out : [word];
}
/** Words of an (already translated) string, long / spaceless words pre-broken to fit maxW. */
export function wordsOf(ctx, str, size, maxW, font = 'body', weight = 700) {
  const out = [];
  for (const wd of String(str).split(' ')) {
    if (!wd) continue;
    if (measure(ctx, wd, size, font, weight) > maxW) out.push(...charChunks(ctx, wd, size, maxW, font, weight)); else out.push(wd);
  }
  return out;
}
/** Greedy line wrap (Thai-safe). Thai chunks join without spaces. */
export function wrapLines(ctx, str, size, maxW, font = 'body', weight = 700) {
  const lines = [];
  for (const para of String(str).split('\n')) {
    let cur = '';
    for (const wd of String(para).split(' ')) {
      if (!wd) continue;
      const parts = measure(ctx, wd, size, font, weight) > maxW ? thaiWords(wd).flatMap((q) => (measure(ctx, q, size, font, weight) > maxW ? charChunks(ctx, q, size, maxW, font, weight) : [q])) : [wd];
      parts.forEach((pt, i) => {
        const tryS = cur ? cur + (i > 0 ? '' : ' ') + pt : pt;
        if (cur && measure(ctx, tryS, size, font, weight) > maxW) { lines.push(cur); cur = pt; } else cur = tryS;
      });
    }
    lines.push(cur);
  }
  return lines.length ? lines : [''];
}

/** Gold coin: items/gold_coin art or a drawn coin. r = radius. */
export function goldCoin(ctx, x, y, r, opts = {}) {
  if (opts.glow) glow(ctx, x, y, r * 2.4, '#ffd23f', opts.glow);
  if (assets.has('items/gold_coin')) {
    const img = assets.img('items/gold_coin'), k = (r * 2.3) / Math.max(img.width, img.height);
    ctx.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k);
    return;
  }
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.12, r, r * 0.96, 0, 0, TAU); ctx.fillStyle = '#8a5a0a'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff6b0'); g.addColorStop(0.55, '#ffd23f'); g.addColorStop(1, '#d08a10');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.strokeStyle = '#5a3a06'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.66, 0, TAU); ctx.lineWidth = Math.max(1, r * 0.08); ctx.strokeStyle = 'rgba(140,90,10,0.7)'; ctx.stroke();
  starPath(ctx, x, y, r * 0.42, 0.45, 5); ctx.fillStyle = '#fff2a0'; ctx.fill(); ctx.lineWidth = Math.max(1, r * 0.06); ctx.strokeStyle = '#8a5a0a'; ctx.stroke();
  ctx.restore();
}
/** V4.1 Star Token: items/star_token art (7-colour crystal star) or a drawn rainbow star. r = radius. */
export function starToken(ctx, x, y, r, opts = {}) {
  if (opts.glow) glow(ctx, x, y, r * 2.4, '#d8a0ff', opts.glow);
  if (assets.has('items/star_token')) {
    const img = assets.img('items/star_token'), k = (r * 2.4) / Math.max(img.width, img.height);
    ctx.drawImage(img, x - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k);
    return;
  }
  ctx.save();
  starPath(ctx, x, y, r, 0.48, 5);
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  ['#ff5a6a', '#ffa03a', '#ffe04a', '#6ae06a', '#4ac8ff', '#6a7aff', '#c86aff'].forEach((c, i) => g.addColorStop(i / 6, c));
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.strokeStyle = '#2a1440'; ctx.stroke();
  ctx.restore();
}
/** Star Token balance pill (goldPill with the star icon). */
export function starPill(ctx, amount, x, y, opts = {}) { return goldPill(ctx, amount, x, y, Object.assign({ star: true, border: 'rgba(200,144,255,0.7)' }, opts)); }
/** Dark pill with a coin and an amount ("1,250"). Returns the width. align 'left' | 'right' | 'center' at x. */
export function goldPill(ctx, amount, x, y, opts = {}) {
  const size = opts.size || 26, h = Math.round(size * 1.6), str = fmtGold(amount);
  const tw = measure(ctx, str, size, 'display'), w = h + tw + size * 0.9;
  const x0 = opts.align === 'right' ? x - w : opts.align === 'center' ? x - w / 2 : x;
  ctx.save();
  if (opts.shake) ctx.translate(Math.sin((opts.t || 0) * 60) * 8 * opts.shake, 0);
  ctx.fillStyle = opts.bg || 'rgba(16,8,6,0.78)'; roundRect(ctx, x0, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = opts.border || 'rgba(255,210,63,0.65)'; ctx.stroke();
  if (opts.star) starToken(ctx, x0 + h / 2, y, h * 0.4, { glow: opts.flash ? 0.5 * opts.flash : 0 });
  else goldCoin(ctx, x0 + h / 2, y, h * 0.36, { glow: opts.flash ? 0.5 * opts.flash : 0 });
  text(ctx, str, x0 + h * 0.92, y + 1, { size, color: opts.color || (opts.star ? '#f0d8ff' : '#ffe27a'), stroke: '#2a1406', sw: Math.max(3, size * 0.17), align: 'left' });
  ctx.restore();
  return w;
}
export function fmtGold(n) { return String(Math.max(0, Math.floor(+n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

/** Ink section label with a rule line (parchment pages). */
export function sectionRule(ctx, label, x, y, w, size = 26) {
  text(ctx, label, x, y, { size, font: 'display', color: '#5a3a1c', sw: 0, align: 'left' });
  const lw = measure(ctx, label, size, 'display');
  ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(x + lw + 14, y, Math.max(0, w - lw - 14), 2);
}

/** Labelled stat bar row on parchment (hero picker). */
export function statRow(ctx, label, frac, x, y, w, color) {
  text(ctx, label, x, y, { size: 22, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
  const bx = x + 110, bw = w - 110;
  bar(ctx, bx, y - 10, bw, 20, frac, { fill: color, back: 'rgba(90,58,28,0.25)', border: '#3a2412', skew: 6, segments: 5 });
}

export { wrapText, INK };

// ------------------------------------------------------------------ V3 items / stamina widgets
/** Procedural icon for an item whose art (items/<id>) has not landed yet. */
export function itemGlyph(ctx, entry, x, y, s) {
  if (entry && (entry.id === GOLD_ID || entry === GOLD_ID)) { goldCoin(ctx, x, y, s * 0.3); return; }
  if (entry && (entry.id === STAR_ID || entry === STAR_ID)) { starToken(ctx, x, y, s * 0.32); return; }
  const d = itemDef(entry) || {}, col = d.color || '#c8b48a', id = d.id || '';
  const slot = d.slot || (d.kind === 'consumable' ? d.use : 'mat');
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, s * 0.06); ctx.strokeStyle = '#1a0d06';
  const r = s * 0.36;
  const fillStroke = () => { ctx.fill(); ctx.stroke(); };
  ctx.fillStyle = col;
  switch (slot) {
    case 'weapon': {
      const magic = /staff|wand|book|lute/.test(id);
      if (id === 'spellbook') {
        ctx.fillRect(-r * 0.8, -r * 0.9, r * 1.6, r * 1.8); ctx.strokeRect(-r * 0.8, -r * 0.9, r * 1.6, r * 1.8);
        ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, TAU); ctx.fill();
        break;
      }
      ctx.rotate(-0.78);
      ctx.fillStyle = magic ? '#8a5a2a' : '#6a4224';
      ctx.fillRect(-s * 0.04, -r * 0.1, s * 0.08, r * 1.15); ctx.strokeRect(-s * 0.04, -r * 0.1, s * 0.08, r * 1.15);
      ctx.fillStyle = col;
      if (magic) {
        ctx.beginPath(); ctx.arc(0, -r * 0.45, r * 0.42, 0, TAU); fillStroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(-r * 0.12, -r * 0.58, r * 0.12, 0, TAU); ctx.fill();
      } else if (id === 'bow') {
        ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.9, -Math.PI * 0.85, -Math.PI * 0.15); ctx.lineWidth = s * 0.09; ctx.strokeStyle = col; ctx.stroke();
      } else if (id === 'battle_axe') {
        ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.9, -r * 0.8, r * 0.7, -r * 0.1); ctx.lineTo(0, -r * 0.35); ctx.closePath(); fillStroke();
      } else {
        ctx.beginPath(); ctx.moveTo(-s * 0.07, -r * 0.1); ctx.lineTo(-s * 0.07, -r * 1.05); ctx.lineTo(0, -r * 1.3); ctx.lineTo(s * 0.07, -r * 1.05); ctx.lineTo(s * 0.07, -r * 0.1); ctx.closePath(); fillStroke();
        ctx.fillStyle = '#c89a4a'; ctx.fillRect(-r * 0.4, -r * 0.16, r * 0.8, s * 0.07);
      }
      break;
    }
    case 'armor':
      ctx.beginPath(); ctx.moveTo(-r, -r * 0.7); ctx.lineTo(-r * 0.4, -r); ctx.lineTo(r * 0.4, -r); ctx.lineTo(r, -r * 0.7); ctx.lineTo(r * 0.7, -r * 0.2);
      ctx.lineTo(r * 0.7, r); ctx.lineTo(-r * 0.7, r); ctx.lineTo(-r * 0.7, -r * 0.2); ctx.closePath(); fillStroke();
      break;
    case 'cloak':
      ctx.beginPath(); ctx.moveTo(-r * 0.35, -r); ctx.lineTo(r * 0.35, -r); ctx.quadraticCurveTo(r * 1.1, r * 0.2, r * 0.9, r); ctx.lineTo(-r * 0.9, r);
      ctx.quadraticCurveTo(-r * 1.1, r * 0.2, -r * 0.35, -r); ctx.closePath(); fillStroke();
      break;
    case 'ring':
      ctx.lineWidth = s * 0.1; ctx.beginPath(); ctx.arc(0, r * 0.2, r * 0.62, 0, TAU); ctx.stroke();
      ctx.lineWidth = s * 0.06; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
      ctx.fillStyle = col; ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.beginPath(); ctx.arc(0, -r * 0.45, r * 0.32, 0, TAU); fillStroke();
      break;
    case 'accessory':
      ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -r * 0.4, r * 0.7, Math.PI * 0.1, Math.PI * 0.9, true); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, r * 0.35, r * 0.48, 0, TAU); fillStroke();
      break;
    case 'gem':
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.85, -r * 0.2); ctx.lineTo(0, r); ctx.lineTo(-r * 0.85, -r * 0.2); ctx.closePath(); fillStroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.5); ctx.lineTo(0, -r * 0.8); ctx.lineTo(r * 0.1, -r * 0.3); ctx.closePath(); ctx.fill();
      break;
    case 'exp':
      ctx.fillStyle = '#efe2c4'; ctx.fillRect(-r * 0.75, -r * 0.8, r * 1.5, r * 1.6); ctx.strokeRect(-r * 0.75, -r * 0.8, r * 1.5, r * 1.6);
      ctx.fillStyle = col; starPath(ctx, 0, 0, r * 0.45, 0.45, 5); fillStroke();
      break;
    case 'treat':
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.9, r * 0.55, -0.4, 0, TAU); fillStroke();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.15, r * 0.12, 0, TAU); ctx.fill();
      break;
    case 'atpower':
    case 'stamina':
      ctx.beginPath(); ctx.moveTo(-r * 0.25, -r); ctx.lineTo(r * 0.25, -r); ctx.lineTo(r * 0.25, -r * 0.45); ctx.quadraticCurveTo(r, -r * 0.2, r * 0.8, r * 0.5);
      ctx.quadraticCurveTo(r * 0.6, r, 0, r); ctx.quadraticCurveTo(-r * 0.6, r, -r * 0.8, r * 0.5); ctx.quadraticCurveTo(-r, -r * 0.2, -r * 0.25, -r * 0.45); ctx.closePath(); fillStroke();
      ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.moveTo(r * 0.1, -r * 0.2); ctx.lineTo(-r * 0.25, r * 0.25); ctx.lineTo(0, r * 0.25); ctx.lineTo(-r * 0.1, r * 0.65);
      ctx.lineTo(r * 0.3, r * 0.1); ctx.lineTo(r * 0.05, r * 0.1); ctx.closePath(); ctx.fill();
      break;
    case 'box':
      ctx.fillRect(-r, -r * 0.4, r * 2, r * 1.3); ctx.strokeRect(-r, -r * 0.4, r * 2, r * 1.3);
      ctx.beginPath(); ctx.moveTo(-r, -r * 0.4); ctx.quadraticCurveTo(0, -r * 1.3, r, -r * 0.4); ctx.closePath(); fillStroke();
      ctx.fillStyle = '#ffe08a'; ctx.fillRect(-r * 0.15, -r * 0.5, r * 0.3, r * 0.5); ctx.strokeRect(-r * 0.15, -r * 0.5, r * 0.3, r * 0.5);
      break;
    case 'apReset':
      ctx.fillStyle = '#efe2c4'; ctx.fillRect(-r * 0.6, -r, r * 1.2, r * 2); ctx.strokeRect(-r * 0.6, -r, r * 1.2, r * 2);
      ctx.strokeStyle = col; ctx.lineWidth = s * 0.06; ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0.4, Math.PI * 1.8); ctx.stroke();
      break;
    default: { // materials: a lumpy pile
      ctx.beginPath(); ctx.moveTo(-r, r * 0.6);
      for (let i = 0; i <= 6; i++) { const a = Math.PI + (i / 6) * Math.PI; ctx.lineTo(Math.cos(a) * r * (0.8 + ((i * 37 + id.length * 13) % 5) * 0.06), r * 0.3 + Math.sin(a) * r * 0.9); }
      ctx.lineTo(r, r * 0.6); ctx.closePath(); fillStroke();
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.1, r * 0.15, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Inventory tile: rarity frame + icon (items/<id> art or glyph) + stack count. entry = item instance or {id, n}
 * (null = empty slot). opts {sel, faded, count:false, glowT, bg}
 */
export function itemTile(ctx, entry, x, y, size, opts = {}) {
  const rar = entry && entry.base ? rarityOf(entry) : null;
  const srar = !rar && entry ? entryRarity(entry) : null;   // V5.1: consumable / material rarity tint
  const mythic = (rar || srar) && (rar || srar).id === 'mythic';
  const edge = rar ? (mythic ? rarityStroke(ctx, rar, x, y, size, size) : rar.color) : srar ? (mythic ? rarityStroke(ctx, srar, x, y, size, size) : srar.color) : entry ? '#a08860' : 'rgba(160,136,96,0.45)';
  ctx.save();
  if (opts.faded) ctx.globalAlpha *= 0.42;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, x + 3, y + 4, size, size, size * 0.14); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + size);
  g.addColorStop(0, rar ? shade(rar.dark, 0.25) : entry ? '#4a3a2a' : '#2e241a'); g.addColorStop(1, rar ? shade(rar.dark, -0.35) : entry ? '#241a12' : '#1a120c');
  ctx.fillStyle = opts.bg || g; roundRect(ctx, x, y, size, size, size * 0.14); ctx.fill();
  if (rar && rar.tier >= 2) glow(ctx, x + size / 2, y + size / 2, size * 0.6, rar.glow, 0.18 + (opts.glowT != null ? Math.sin(opts.glowT * 3) * 0.06 : 0));
  if (mythic) glow(ctx, x + size / 2, y + size / 2, size * 0.75, '#ff4a5a', 0.16 + (opts.glowT != null ? Math.sin(opts.glowT * 2.2) * 0.06 : 0));
  if (entry) {
    const d = itemDef(entry) || (entry.icon ? { icon: entry.icon } : null);   // entry.icon: a hunt gear piece (results.js run.huntLoot)
    const art = d && d.icon;
    if (d && d.tint) glow(ctx, x + size / 2, y + size / 2, size * 0.62, d.tint, 0.42 + (opts.glowT != null ? Math.sin(opts.glowT * 3) * 0.08 : 0));   // V4.1 legendary_box: pink-gold aura
    if (art && assets.has(art)) {
      const img = assets.img(art), k = (size * 0.8) / Math.max(img.width, img.height);
      ctx.drawImage(img, x + size / 2 - img.width * k / 2, y + size / 2 - img.height * k / 2, img.width * k, img.height * k);
    } else itemGlyph(ctx, entry, x + size / 2, y + size / 2 + size * 0.03, size);
  }
  ctx.lineWidth = opts.sel ? 4 : Math.max(2, size * (mythic ? 0.05 : 0.035));
  ctx.strokeStyle = opts.sel ? '#ffd23f' : edge;
  roundRect(ctx, x, y, size, size, size * 0.14); ctx.stroke();
  if (mythic && opts.sel) { ctx.lineWidth = 2.5; ctx.strokeStyle = rarityStroke(ctx, rar || srar, x, y, size, size); roundRect(ctx, x + 5, y + 5, size - 10, size - 10, size * 0.1); ctx.stroke(); }
  if ((rar || srar) && !opts.sel && !mythic) { ctx.lineWidth = 1.5; ctx.strokeStyle = rgba('#ffffff', 0.18); roundRect(ctx, x + 4, y + 4, size - 8, size - 8, size * 0.1); ctx.stroke(); }
  if (mythic) mythicSparkles(ctx, x, y, size, opts.glowT != null ? opts.glowT : 0);
  if (entry && !entry.base && opts.count !== false && (entry.n || 1) > 1) {
    text(ctx, String(entry.n), x + size - 6, y + size - size * 0.16, { size: Math.max(14, size * 0.24), color: '#fff8e0', stroke: '#120a08', sw: 4, align: 'right' });
  }
  ctx.restore();
  if (entry && opts.fresh) newBadge(ctx, opts.freshLeft ? x + size * 0.04 : x + size * 0.96, y + size * 0.02, size, opts.glowT != null ? opts.glowT : 0, opts.freshLeft ? 'left' : 'right');
}

/** "NEW" ribbon on a tile corner (items that entered the bag and were not looked at yet; game/newitems.js): a red-gold
 *  pill with a gentle pulse. (x, y) = the tile corner it hangs on; side 'right' grows leftwards. */
export function newBadge(ctx, x, y, size = 92, t = 0, side = 'right') {
  const h = Math.max(17, Math.min(30, size * 0.24)), fs = h * 0.68, w = h * 2.3;
  const pulse = 1 + Math.sin(t * 4.2) * 0.06;
  const cx = side === 'right' ? x - w / 2 + h * 0.35 : x + w / 2 - h * 0.35, cy = y;
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(pulse, pulse); ctx.rotate(side === 'right' ? 0.12 : -0.12);
  glow(ctx, 0, 0, w * 0.9, '#ff5a3a', 0.28 + Math.sin(t * 4.2) * 0.1);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, -w / 2 + 1.5, -h / 2 + 2.5, w, h, h / 2); ctx.fill();
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#ff6a4a'); g.addColorStop(1, '#d01e2a');
  ctx.fillStyle = g; roundRect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.lineWidth = Math.max(1.5, h * 0.1); ctx.strokeStyle = '#ffd23f'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; roundRect(ctx, -w / 2 + h * 0.25, -h / 2 + h * 0.14, w - h * 0.5, h * 0.26, h * 0.13); ctx.fill();
  text(ctx, 'NEW', 0, 1, { size: fs, color: '#fff8e0', stroke: '#5a0a10', sw: Math.max(2, fs * 0.18) });
  ctx.restore();
}
/** Small red count dot (camp buttons / tabs with NEW items). */
export function newDot(ctx, x, y, n, t = 0, r = 15) {
  if (!n) return;
  const s = n > 99 ? '99+' : String(n);
  const pulse = 1 + Math.sin(t * 4.2) * 0.07, w = Math.max(r * 2, r * 1.2 + s.length * r * 0.62);
  ctx.save();
  ctx.translate(x, y); ctx.scale(pulse, pulse);
  glow(ctx, 0, 0, r * 2.6, '#ff3a3a', 0.35);
  ctx.fillStyle = '#e8262e'; roundRect(ctx, -w / 2, -r, w, r * 2, r); ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.18); ctx.strokeStyle = '#fff3d0'; ctx.stroke();
  text(ctx, s, 0, 1, { size: r * 1.15, color: '#ffffff', stroke: '#5a0a10', sw: 2 });
  ctx.restore();
}

/** V5.1 Mythic tiles: 4 twinkling four-point sparkles orbiting the frame (deterministic per tile position). */
export function mythicSparkles(ctx, x, y, size, t = 0) {
  ctx.save();
  const seed = ((x * 13 + y * 7) | 0) % 97;
  for (let i = 0; i < 4; i++) {
    const ph = t * (1.3 + i * 0.17) + seed * 0.37 + i * 1.7;
    const k = Math.max(0, Math.sin(ph));
    if (k < 0.05) continue;
    const a = (i / 4) * TAU + seed;
    const px = x + size / 2 + Math.cos(a) * size * 0.42, py = y + size / 2 + Math.sin(a) * size * 0.42;
    const r = size * (0.05 + 0.05 * k);
    ctx.globalAlpha = 0.9 * k;
    ctx.fillStyle = i % 2 ? '#ffe27a' : '#ffffff';
    ctx.beginPath(); ctx.moveTo(px, py - r * 1.6); ctx.lineTo(px + r * 0.35, py - r * 0.35); ctx.lineTo(px + r * 1.6, py); ctx.lineTo(px + r * 0.35, py + r * 0.35);
    ctx.lineTo(px, py + r * 1.6); ctx.lineTo(px - r * 0.35, py + r * 0.35); ctx.lineTo(px - r * 1.6, py); ctx.lineTo(px - r * 0.35, py - r * 0.35); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
/** V5.1: small row of next-adventure boost icons (run.boosts / profile.nextRun) with a label pill; returns the width. */
export function boostIcons(ctx, list, x, y, size = 40, opts = {}) {
  if (!list || !list.length) return 0;
  ctx.save();
  const gap = 6, w = list.length * (size + gap) - gap + (opts.label ? 0 : 0);
  if (opts.back !== false) { ctx.fillStyle = opts.back || 'rgba(16,8,6,0.72)'; roundRect(ctx, x - 8, y - size / 2 - 6, w + 16, size + 12, (size + 12) / 2); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,210,140,0.5)'; ctx.stroke(); }
  list.forEach((b, i) => {
    const cx = x + i * (size + gap) + size / 2;
    glow(ctx, cx, y, size * 0.8, b.color || '#ffd23f', 0.25 + (opts.t != null ? Math.sin(opts.t * 3 + i) * 0.08 : 0));
    if (assets.has(b.icon)) {
      const img = assets.img(b.icon), k = size / Math.max(img.width, img.height);
      ctx.drawImage(img, cx - img.width * k / 2, y - img.height * k / 2, img.width * k, img.height * k);
    } else { ctx.fillStyle = b.color || '#ffd23f'; ctx.beginPath(); ctx.arc(cx, y, size * 0.36, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); }
  });
  ctx.restore();
  return w;
}

/** Stamina pill (camp UI v2, user 2026-10-19): the golden stamina-potion icon (icons/hub/stamina_v1) at the start, a
 *  warm yellow-gold bar (soft quarter ticks, no stripes) and "cur/max" (overfill = brighter amber; 0 = red edge).
 *  Falls back to the old drawn bolt when the art is missing. */
export function staminaBar(ctx, cur, max, x, y, w, opts = {}) {
  const h = opts.h || 46, cy = y + h / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(24,12,4,0.8)'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = cur <= 0 ? '#ff6a4a' : 'rgba(255,200,80,0.75)'; ctx.stroke();
  const ix = x + h * 0.5, is = h * 1.32;
  glow(ctx, ix, cy, h * 0.9, '#ffd23f', 0.35);
  if (assets.has('icons/hub/stamina_v1')) {
    const img = assets.img('icons/hub/stamina_v1'), k = is / Math.max(img.width, img.height);
    ctx.drawImage(img, ix - img.width * k / 2, cy - img.height * k / 2, img.width * k, img.height * k);
  } else {
    const bx = ix;
    ctx.beginPath(); ctx.moveTo(bx + 4, cy - 15); ctx.lineTo(bx - 9, cy + 2); ctx.lineTo(bx - 1, cy + 2); ctx.lineTo(bx - 5, cy + 15); ctx.lineTo(bx + 9, cy - 3); ctx.lineTo(bx + 1, cy - 3); ctx.closePath();
    ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#4a2a06'; ctx.stroke();
  }
  const label = `${cur}/${max}`;
  const lw = measure(ctx, label, 24, 'display') + 10;
  const barX = x + h * 1.12, barW = Math.max(40, w - (barX - x) - lw - 22), bh = Math.max(12, Math.round(h * 0.4)), by = cy - bh / 2;
  const frac = Math.max(0, Math.min(1, cur / max)), over = cur > max;
  ctx.fillStyle = '#2a1806'; roundRect(ctx, barX, by, barW, bh, bh / 2); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#120802'; ctx.stroke();
  if (frac > 0) {
    ctx.save(); roundRect(ctx, barX, by, barW, bh, bh / 2); ctx.clip();
    const g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, over ? '#fff0a0' : '#ffe680'); g.addColorStop(0.5, over ? '#ffc02a' : '#ffcc2a'); g.addColorStop(1, over ? '#ff8a1a' : '#e89a10');
    ctx.fillStyle = g; ctx.fillRect(barX, by, barW * frac, bh);
    ctx.fillStyle = 'rgba(255,255,240,0.45)'; ctx.fillRect(barX + 4, by + 2, Math.max(0, barW * frac - 8), Math.max(2, bh * 0.22));
    ctx.fillStyle = 'rgba(80,40,0,0.35)';
    for (let i = 1; i < 4; i++) ctx.fillRect(barX + (barW * i) / 4 - 1, by + 2, 2, bh - 4);   // quarter ticks
    ctx.restore();
  }
  text(ctx, label, x + w - 14, cy + 1, { size: 24, color: over ? '#ffe8a0' : cur <= 0 ? '#ff9a7a' : '#fff3c4', stroke: '#2a1406', sw: 4, align: 'right' });
  ctx.restore();
}

/** ATpower pill (PvP energy, 2026-10-20): same shape as the Stamina pill, RED - icons/hub/atpower_v1 (crossed swords +
 *  red bolt) at the start, "cur/max" at the end (overfill = brighter, 0 = red edge). */
export function atBar(ctx, cur, max, x, y, w, opts = {}) {
  const h = opts.h || 46, cy = y + h / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(28,6,6,0.82)'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = cur <= 0 ? '#ff6a4a' : 'rgba(255,110,90,0.75)'; ctx.stroke();
  const ix = x + h * 0.5, is = h * 1.32;
  glow(ctx, ix, cy, h * 0.9, '#ff4a3a', 0.4);
  if (assets.has('icons/hub/atpower_v1')) {
    const img = assets.img('icons/hub/atpower_v1'), k = is / Math.max(img.width, img.height);
    ctx.drawImage(img, ix - img.width * k / 2, cy - img.height * k / 2, img.width * k, img.height * k);
  } else {   // drawn fallback: crossed swords + red bolt
    ctx.beginPath(); ctx.arc(ix, cy, h * 0.5, 0, Math.PI * 2); ctx.fillStyle = '#1a2040'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b84a'; ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = '#d8e0ea'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ix - 12, cy - 12); ctx.lineTo(ix + 12, cy + 12); ctx.moveTo(ix + 12, cy - 12); ctx.lineTo(ix - 12, cy + 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ix + 4, cy - 15); ctx.lineTo(ix - 9, cy + 2); ctx.lineTo(ix - 1, cy + 2); ctx.lineTo(ix - 5, cy + 15); ctx.lineTo(ix + 9, cy - 3); ctx.lineTo(ix + 1, cy - 3); ctx.closePath();
    ctx.fillStyle = '#ff3a2a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#3a0606'; ctx.stroke();
  }
  const label = `${cur}/${max}`;
  const lw = measure(ctx, label, 24, 'display') + 10;
  const barX = x + h * 1.12, barW = Math.max(40, w - (barX - x) - lw - 22), bh = Math.max(12, Math.round(h * 0.4)), by = cy - bh / 2;
  const frac = Math.max(0, Math.min(1, cur / max)), over = cur > max;
  ctx.fillStyle = '#2a0808'; roundRect(ctx, barX, by, barW, bh, bh / 2); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#120202'; ctx.stroke();
  if (frac > 0) {
    ctx.save(); roundRect(ctx, barX, by, barW, bh, bh / 2); ctx.clip();
    const g = ctx.createLinearGradient(0, by, 0, by + bh);
    g.addColorStop(0, over ? '#ffb0a0' : '#ff8a70'); g.addColorStop(0.5, over ? '#ff5a3a' : '#f0402a'); g.addColorStop(1, over ? '#c82a1a' : '#a81a10');
    ctx.fillStyle = g; ctx.fillRect(barX, by, barW * frac, bh);
    ctx.fillStyle = 'rgba(255,230,220,0.45)'; ctx.fillRect(barX + 4, by + 2, Math.max(0, barW * frac - 8), Math.max(2, bh * 0.22));
    ctx.fillStyle = 'rgba(60,0,0,0.35)';
    for (let i = 1; i < 4; i++) ctx.fillRect(barX + (barW * i) / 4 - 1, by + 2, 2, bh - 4);
    ctx.restore();
  }
  text(ctx, label, x + w - 14, cy + 1, { size: 24, color: over ? '#ffd0c0' : cur <= 0 ? '#ff9a7a' : '#ffe8e0', stroke: '#2a0606', sw: 4, align: 'right' });
  ctx.restore();
}
/** Star Score chip (PvP ladder score): icons/hub/starscore_v1 (gold star) + the number; hot = hover glow. */
export function starScoreChip(ctx, score, x, y, w, opts = {}) {
  const h = opts.h || 46, cy = y + h / 2, hot = !!opts.hot;
  ctx.save();
  if (hot) glow(ctx, x + w / 2, cy, w * 0.6, '#ffd23f', 0.35);
  ctx.fillStyle = hot ? 'rgba(60,40,8,0.9)' : 'rgba(24,14,4,0.8)'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = hot ? '#ffe08a' : 'rgba(255,200,80,0.6)'; ctx.stroke();
  const ix = x + h * 0.5, is = h * 1.32;
  glow(ctx, ix, cy, h * 0.9, '#ffd23f', 0.35);
  if (assets.has('icons/hub/starscore_v1')) {
    const img = assets.img('icons/hub/starscore_v1'), k = is / Math.max(img.width, img.height);
    ctx.drawImage(img, ix - img.width * k / 2, cy - img.height * k / 2, img.width * k, img.height * k);
  } else {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? h * 0.2 : h * 0.46; ctx[i ? 'lineTo' : 'moveTo'](ix + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = '#ffc531'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#6a3a06'; ctx.stroke();
  }
  text(ctx, 'Star Score', x + h * 1.15, cy + 1, { size: 20, font: 'body', weight: 800, color: '#ffd890', stroke: '#2a1406', sw: 3, align: 'left' });
  text(ctx, score == null ? '-' : String(score), x + w - 14, cy + 1, { size: 26, color: '#ffe08a', stroke: '#2a1406', sw: 4, align: 'right' });
  ctx.restore();
}
/** WORLD BOSS chip (camp HUD, under the Star Score chip; user 2026-10-21): icons/hub/worldboss_v1 (beast skull crest; a
 *  code-drawn crest when the art is missing) + "World Boss" + a live HP ring of the server pool (green, red in FRENZY)
 *  + a red ticket-count badge + the Y key cap. info = game/world_boss.js badgeInfo() | null (offline / logged out),
 *  locked = Chapter 1 stage 8 not cleared yet. */
export function worldBossChip(ctx, info, x, y, w, opts = {}) {
  const h = opts.h || 46, cy = y + h / 2, hot = !!opts.hot, t = opts.t || 0, locked = !!opts.locked;
  ctx.save();
  if (hot) glow(ctx, x + w / 2, cy, w * 0.6, '#ff5a6a', 0.35);
  ctx.fillStyle = hot ? 'rgba(70,10,20,0.92)' : 'rgba(30,6,12,0.82)'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = hot ? '#ffb0b8' : 'rgba(230,90,110,0.75)'; ctx.stroke();
  const ix = x + h * 0.5, is = h * 1.32;
  glow(ctx, ix, cy, h * 0.9, '#ff4a5a', 0.3 + (info && info.tickets > 0 ? 0.12 * Math.sin(t * 4) : 0));
  if (assets.has('icons/hub/worldboss_v1')) {
    const img = assets.img('icons/hub/worldboss_v1'), k = is / Math.max(img.width, img.height);
    ctx.drawImage(img, ix - img.width * k / 2, cy - img.height * k / 2, img.width * k, img.height * k);
  } else {   // placeholder crest: crimson disc, bone horns, crossed blades
    ctx.beginPath(); ctx.arc(ix, cy, h * 0.46, 0, Math.PI * 2); ctx.fillStyle = '#8a1a26'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffd36a'; ctx.stroke();
    ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ix - 12, cy + 10); ctx.lineTo(ix + 12, cy - 12); ctx.moveTo(ix + 12, cy + 10); ctx.lineTo(ix - 12, cy - 12); ctx.stroke();
    ctx.beginPath(); ctx.arc(ix, cy, 7, 0, Math.PI * 2); ctx.fillStyle = '#f2ead8'; ctx.fill();
  }
  text(ctx, 'World Boss', x + h * 1.15, cy + 1, { size: 20, font: 'body', weight: 800, color: locked ? '#c8a8a8' : '#ffd0d4', stroke: '#2a0608', sw: 3, align: 'left' });
  // HP ring (server pool) + ticket badge, right side
  const rx = x + w - 52, r = 14;
  if (info && !locked) {
    ctx.beginPath(); ctx.arc(rx, cy, r, 0, Math.PI * 2); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.stroke();
    const f = Math.max(0, Math.min(1, info.frac));
    ctx.beginPath(); ctx.arc(rx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); ctx.lineWidth = 5; ctx.strokeStyle = f < 0.2 ? '#ff5a5a' : '#3ad08a'; ctx.stroke();
    text(ctx, String(info.level || 1), rx, cy + 1, { size: 14, color: '#fff', stroke: '#1a0608', sw: 3 });
    if (info.tickets > 0) {
      const bx = rx + 26, by = y + 6;
      ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI * 2); ctx.fillStyle = '#e02a2a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff2c0'; ctx.stroke();
      text(ctx, String(info.tickets), bx, by + 1, { size: 14, color: '#fff', sw: 0 });
    }
  } else if (locked) {
    text(ctx, 'LOCKED', x + w - 14, cy + 1, { size: 16, color: '#c8a8a8', stroke: '#1a0608', sw: 3, align: 'right' });
  } else text(ctx, '-', x + w - 20, cy + 1, { size: 24, color: '#ffd0d4', stroke: '#1a0608', sw: 3, align: 'right' });
  ctx.restore();
}
