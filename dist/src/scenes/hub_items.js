// V3 meta-screen helpers shared by the Heroes and Inventory screens (and lobby): item tooltip card with compare
// lines, stat-sheet labels, spatial focus navigation for keyboard / gamepad, LB/RB (Q/E) bumpers, mouse wheel.
import { input } from '../core/input.js';
import { isBrowser } from '../core/env.js';
import { assets } from '../core/assets.js';
import { text, roundRect, rgba, measure, wrapText, wrapHeight, glow } from '../core/render.js';
import { itemSheetList } from '../data/items.js';
import { itemDef, itemName, rarityOf, entryRarity, rarityStroke, statLines, SLOT_NAMES, STAT_NAMES, tabOf, gearType, gearLevel, gearClassText, canEquip, setIconProbe, itemOptions, optionText } from '../data/items.js';
import { isThai } from '../core/i18n.js';   // option lines: Thai name + sheet key in Thai mode
import { CLASSES } from '../data/heroes.js';
import { PETS, petBonusText } from '../data/pets.js';
import { HEROES } from '../data/heroes.js';
import { heroHead, itemTile } from './hub_ui.js';
import { INK, INK_SOFT } from './screens_ui.js';
import { T as descT } from './codex_text.js';   // descriptions: Thai in Thai mode (labels stay English)

// V10: item art probe - a blue `_r` piece (or the Iron Spear) whose own icon is not in the manifest yet borrows its base
// art with a blue aura (data/items.js icon / tint getters).
try { setIconProbe((id) => !!(assets && assets.has && assets.has(id))); } catch (e) { /* stub assets (Node) */ }

/** Derived-stat rows for the hero sheet: [key, label, format]. */
export const SHEET = [
  ['hp', 'MaxHP', (v) => String(Math.round(v))], ['atk', 'Damage', (v) => String(Math.round(v))], ['matk', 'M.Dmg', (v) => String(Math.round(v))],
  ['def', 'Armor', (v) => String(Math.round(v))], ['mdef', 'M.Def', (v) => String(Math.round(v))], ['spd', 'SPD', (v) => String(Math.round(v))],
  ['aspd', 'ASPD', (v) => v.toFixed(2) + 's'], ['lucky', 'LUCKY', (v) => Math.round(v) + '%'], ['lds', 'LDS', (v) => v.toFixed(2)],
  ['crit', 'CRIT', (v) => Math.round(v * 100) + '%'],
];
/** Higher is better for every sheet stat except ASPD (seconds between attacks). */
export function better(key, d) { return key === 'aspd' ? d < 0 : d > 0; }

/** V10: can hero `heroId` (level `level`) wear item x? -> {ok, reason, msg} ("Mages cannot use Axes" / "Lv 10 required").
 *  For equip pickers (the Heroes screen can grey out / label pieces with it). */
export function gearCheck(x, heroId, level = 1) {
  const h = HEROES[heroId];
  return canEquip(x, h ? h.class : null, level);
}
/**
 * Parchment-style item card (tooltip). (x, y) top-left, width w. opts {compare: item|null (worn in that slot),
 * wornBy: heroId|null, dark: bool, hero: heroId + heroLevel (V10: red "cannot equip" line when that hero may not wear
 * it)}. Equipment shows its Type, allowed classes and required level (V10). Returns the drawn height.
 */
export function itemCard(ctx, item, x, y, w, opts = {}) {
  if (!item) return 0;
  const d = itemDef(item) || {};
  const rar = item.base ? rarityOf(item) : null;
  const lines = item.base ? statLines(item) : [];
  const cmp = opts.compare && opts.compare !== item ? opts.compare : null;
  const cmpMap = {};
  if (cmp) for (const l of statLines(cmp)) cmpMap[l.key] = l.value;
  const keys = new Set(lines.map((l) => l.key).concat(Object.keys(cmpMap)));
  const dsc = d.desc ? descT(d.desc) : '';   // Thai mode: the item's Thai description
  const descH = dsc ? Math.max(26, wrapHeight(ctx, dsc, w - 60, 26, { size: 20, weight: 700, italic: true })) : 26;   // exact height of the wrapText below
  // V5.1: Mythic "Best for" classes, stack rarity, an extra note line (opts.note, e.g. "You have 1 Gold Key")
  const srar = item.base ? null : entryRarity(item);
  const best = d.mythic && Array.isArray(d.cls) ? (d.cls.length >= Object.keys(CLASSES || {}).length ? 'every hero' : d.cls.map((c) => (CLASSES && CLASSES[c] && CLASSES[c].name) || c).join(', ')) : null;
  // V10 gear rules: Type · Lv N, Classes, and (opts.hero) why that hero cannot wear it
  const gear = item.base && d.kind === 'equipment';   // V10.1: Mythic pieces too (class + Lv 20 lock)
  const ty = gear ? gearType(d) : null, glv = gear ? gearLevel(d) : 1;
  const why = item.base && opts.hero ? gearCheck(item, opts.hero, opts.heroLevel || 1) : null;
  const gearH = (gear ? 60 : 0) + (why && !why.ok ? 32 : 0);
  const optl = item.base ? itemSheetList(item).concat(itemOptions(item).filter(Boolean)) : [], optH = optl.length ? 8 + optl.length * 28 : 0;   // Blacksmith random options
  const h = 120 + Math.max(1, keys.size) * 32 + descH + (cmp ? 34 : 0) + (opts.wornBy ? 34 : 0) + (item.base ? 0 : 6) + (best ? 30 : 0) + (opts.note ? 30 : 0) + (opts.wornBy && (best || opts.note) ? 12 : 0) + gearH + optH + (opts.wornBy ? 8 : 0);   // V10.1: a little slack so "Worn by" never touches the frame
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, x + 6, y + 8, w, h, 18); ctx.fill();
  ctx.fillStyle = opts.dark ? '#2a1c14' : '#f3e6c8'; roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.lineWidth = rar && rar.grad ? 6 : 4; ctx.strokeStyle = rar ? rarityStroke(ctx, rar, x, y, w, h) : srar ? srar.color : '#8a6a3a'; ctx.stroke();
  const ink = opts.dark ? '#f6ead0' : INK, soft = opts.dark ? '#cbb894' : INK_SOFT;
  itemTile(ctx, item, x + 18, y + 18, 84, { count: true });
  const nameCol = rar && rar.grad ? rar.grad[0] : rar && rar.tier ? rar.color : ink;
  text(ctx, itemName(item), x + 118, y + 40, { size: 28, color: nameCol, gradient: rar && rar.grad ? [rar.grad[2], rar.grad[0]] : null, stroke: opts.dark || (rar && rar.tier) ? '#1a0d06' : null, sw: rar && rar.tier ? 4 : 0, align: 'left', maxWidth: w - 136 });
  const sub = item.base ? (ty ? `${rar.name} ${ty.name}  ·  Lv ${glv}` : `${rar.name} ${SLOT_NAMES[item.slot] || ''}`) : tabOf(item) === 'consumable' ? `Consumable${srar ? '  ·  ' + srar.name : ''}` : `Material${srar ? '  ·  ' + srar.name : ''}  ·  sell at Neko's`;
  text(ctx, sub, x + 118, y + 74, { size: 20, font: 'body', weight: 800, italic: true, color: soft, sw: 0, align: 'left' });
  if (!item.base && item.n > 1) text(ctx, `x${item.n}`, x + w - 20, y + 74, { size: 22, color: soft, sw: 0, align: 'right' });
  let yy = y + 128;
  for (const k of keys) {
    const ln = lines.find((l) => l.key === k);
    const v = ln ? ln.value : 0;
    const label = STAT_NAMES[k] || k.toUpperCase();
    text(ctx, label, x + 30, yy, { size: 22, font: 'body', weight: 800, color: soft, sw: 0, align: 'left' });
    text(ctx, ln ? ln.text : '—', x + 170, yy, { size: 24, color: ln ? (opts.dark ? '#b8f07a' : '#2f6a2c') : soft, sw: 0, align: 'left' });
    if (cmp) {
      const dv = v - (cmpMap[k] || 0);
      if (Math.abs(dv) > 1e-6) {
        const good = better(k, dv);
        const txt = k === 'aspd' ? `${dv > 0 ? '+' : '-'}${Math.abs(dv).toFixed(2)}s` : `${dv > 0 ? '+' : ''}${Math.round(dv)}`;
        text(ctx, txt, x + w - 30, yy, { size: 22, color: good ? '#2f9a3c' : '#c2361c', sw: 0, align: 'right' });
        arrowTri(ctx, x + w - 42 - measure(ctx, txt, 22, 'display'), yy, good);
      }
    }
    yy += 32;
  }
  if (!keys.size && d.desc == null) yy += 4;
  if (optl.length) {
    yy += 4;
    for (const o of optl) { text(ctx, '• ' + optionText(o, isThai()), x + 30, yy, { size: 21, font: 'body', weight: 800, color: opts.dark ? '#d8b0ff' : '#6a2aa0', sw: 0, align: 'left', maxWidth: w - 60 }); yy += 28; }
    yy += 4;
  }
  if (gear) {   // V10: classes + required level
    text(ctx, `Class: ${gearClassText(d)}`, x + 30, yy + 2, { size: 19, font: 'body', weight: 800, color: opts.dark ? '#bfe0ff' : '#1a4a9a', sw: 0, align: 'left', maxWidth: w - 60 });
    yy += 30;
    const low = why && why.reason === 'level';
    text(ctx, `Requires Lv ${glv}`, x + 30, yy + 2, { size: 19, font: 'body', weight: 800, color: low ? '#c2361c' : opts.dark ? '#bfe0ff' : '#1a4a9a', sw: 0, align: 'left', maxWidth: w - 60 });
    yy += 30;
  }
  if (why && !why.ok) {
    ctx.fillStyle = opts.dark ? 'rgba(194,54,28,0.35)' : 'rgba(194,54,28,0.14)'; roundRect(ctx, x + 18, yy - 12, w - 36, 28, 10); ctx.fill();
    text(ctx, why.reason === 'class' ? "Your class can't use this" : why.reason === 'level' ? `Too low: hero is Lv ${opts.heroLevel || 1}, needs Lv ${glv}` : `Cannot equip: ${why.msg}`, x + 30, yy + 2, { size: 19, font: 'body', weight: 800, color: '#c2361c', sw: 0, align: 'left', maxWidth: w - 60 });
    yy += 32;
  }
  if (best) { text(ctx, `Best for: ${best}`, x + 30, yy + 2, { size: 19, font: 'body', weight: 800, color: opts.dark ? '#ffb08a' : '#a0102c', sw: 0, align: 'left', maxWidth: w - 60 }); yy += 30; }
  if (d.desc) { wrapText(ctx, dsc, x + 30, yy + 4, w - 60, 26, { size: 20, weight: 700, italic: true, color: soft }); yy += descH + 6; }
  if (opts.note) { text(ctx, opts.note, x + 30, yy + 8, { size: 19, font: 'body', weight: 800, color: opts.noteColor || (opts.dark ? '#ffe08a' : '#8a5a0a'), sw: 0, align: 'left', maxWidth: w - 60 }); yy += 30; }
  if (cmp) { text(ctx, `vs worn: ${itemName(cmp)}`, x + 30, yy + 8, { size: 19, font: 'body', weight: 800, italic: true, color: soft, sw: 0, align: 'left', maxWidth: w - 60 }); yy += 34; }
  if (opts.wornBy) {
    heroHead(ctx, opts.wornBy, x + 44, yy + 10, 15, { ring: '#ffd23f' });
    text(ctx, `Worn by ${(HEROES[opts.wornBy] || {}).name || opts.wornBy}`, x + 68, yy + 10, { size: 20, font: 'body', weight: 800, color: opts.dark ? '#ffe08a' : '#8a5a0a', sw: 0, align: 'left' });
  }
  ctx.restore();
  return h;
}
function arrowTri(ctx, x, y, up) {
  ctx.beginPath();
  if (up) { ctx.moveTo(x - 8, y + 6); ctx.lineTo(x + 8, y + 6); ctx.lineTo(x, y - 7); }
  else { ctx.moveTo(x - 8, y - 6); ctx.lineTo(x + 8, y - 6); ctx.lineTo(x, y + 7); }
  ctx.closePath(); ctx.fillStyle = up ? '#2f9a3c' : '#c2361c'; ctx.fill();
}

/** Pet info card (picker / hero screen). */
export function petLines(petId) {
  const p = PETS[petId];
  if (!p) return [];
  // hero page words (fix 2026-11-01): MaxHP / Damage / Armor ... = what the pet adds to the hero page sheet (data/pets.js PET_STAT_INFO)
  const t = petBonusText(p.stats, '|');
  return t ? t.split('|') : [];
}

/**
 * Spatial navigation: from rects[sel] go toward dir ('up'|'down'|'left'|'right'); returns the new index (or sel).
 * rects = [{x, y, w, h, skip?}] (null / skip entries are ignored).
 */
export function navSpatial(rects, sel, dir) {
  const a = rects[sel];
  if (!a) { const i = rects.findIndex((r) => r && !r.skip); return i < 0 ? sel : i; }
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
  let best = -1, bestS = Infinity;
  rects.forEach((r, i) => {
    if (!r || r.skip || i === sel) return;
    const bx = r.x + r.w / 2, by = r.y + r.h / 2, dx = bx - ax, dy = by - ay;
    let main, side;
    if (dir === 'left') { main = -dx; side = Math.abs(dy); } else if (dir === 'right') { main = dx; side = Math.abs(dy); }
    else if (dir === 'up') { main = -dy; side = Math.abs(dx); } else { main = dy; side = Math.abs(dx); }
    if (main <= 4) return;
    const sc = main + side * 2.2;
    if (sc < bestS) { bestS = sc; best = i; }
  });
  return best < 0 ? sel : best;
}

/** Edge-detected LB / RB (pads) and Q / E (keyboard): -1 / +1 / 0. `mem` = per-scene memory object. */
export function bumpers(mem) {
  let d = 0;
  if (input.pressedKey('KeyQ') || input.pressedKey('PageUp')) d = -1;
  if (input.pressedKey('KeyE') || input.pressedKey('PageDown')) d = 1;
  for (let i = 0; i < 4; i++) {
    const gp = input.pads && input.pads[i];
    if (!gp) continue;
    const btn = (k) => { const b = gp.buttons && gp.buttons[k]; return !!(b && (b.pressed || b.value > 0.5)); };
    const prev = mem[i] || {}, cur = { lb: btn(4), rb: btn(5), x: btn(2), y: btn(3) };
    if (cur.lb && !prev.lb) d = -1;
    if (cur.rb && !prev.rb) d = 1;
    cur.xP = cur.x && !prev.x; cur.yP = cur.y && !prev.y;
    mem[i] = cur;
  }
  return d;
}
/** Pad face button X / Y pressed this step (after bumpers(mem) was called). */
export function padFace(mem, k) { for (const i in mem) if (mem[i] && mem[i][k + 'P']) return true; return false; }

/** Mouse wheel accumulator (browser only): returns a {take() -> steps, takePx() -> pixels, destroy()} object. */
const WHEELS = new Set();   // live wheel() readers (simWheel feeds them in headless tests)
/** Headless tests: deliver a wheel event {deltaX, deltaY, deltaMode, shiftKey} to every live wheel() reader. */
export function simWheel(e) { for (const on of WHEELS) on(e); }
export function wheel() {
  let acc = 0, px = 0, hx = 0;
  // deltaMode 1 = lines, 2 = pages (Firefox) -> pixels; px = raw pixel delta for smooth scrollers (takePx)
  // hx = horizontal pixels for side-scrolling lists (takeH): trackpad deltaX + the vertical wheel (shift+wheel included)
  const on = (e) => {
    const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1, dy = (e.deltaY || 0) * k, dx = (e.deltaX || 0) * k;
    acc += dy; px += dy; hx += dx + dy;
  };
  WHEELS.add(on);
  if (isBrowser && typeof window !== 'undefined' && window.addEventListener) window.addEventListener('wheel', on, { passive: true });
  return {
    take() { const n = Math.trunc(acc / 60); if (n) acc -= n * 60; hx = 0; return n; },
    /** Pixels scrolled since the last call (also drains the step counter). */
    takePx() { const v = px; px = 0; acc = 0; hx = 0; return v; },
    /** Horizontal pixels since the last call: deltaX (trackpads, shift+wheel) + deltaY (a plain wheel scrolls sideways). */
    takeH() { const v = hx; hx = 0; px = 0; acc = 0; return v; },
    destroy() { WHEELS.delete(on); if (isBrowser && typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('wheel', on); },
  };
}

/** Small round "back" button (top-right), same look as the profile screen. Returns its hit circle. */
export function backButton(ctx, x, y, r, hot) {
  ctx.save(); ctx.translate(x, y); if (hot) ctx.scale(1.08, 1.08);
  ctx.beginPath(); ctx.arc(0, 3, r + 4, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = hot ? '#e2582a' : '#c2461c'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#2a0e06'; ctx.stroke();
  ctx.lineWidth = 7; ctx.strokeStyle = '#fff3dc'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(2, 4, 16, Math.PI * 1.05, Math.PI * 2.15); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-22, -6); ctx.lineTo(-14, 6); ctx.lineTo(-4, -4); ctx.stroke();
  ctx.restore();
  return { x: x - r, y: y - r, w: r * 2, h: r * 2 };
}

/** Flat pill button with a label; returns its rect. opts {color, sel, disabled, size} */
export function pillButton(ctx, label, x, y, w, h, opts = {}) {
  ctx.save();
  if (opts.sel && !opts.disabled) glow(ctx, x + w / 2, y + h / 2, w * 0.7, '#ffd23f', 0.3);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, x + 3, y + 5, w, h, h / 2); ctx.fill();
  ctx.fillStyle = opts.disabled ? '#5a5048' : opts.color || '#2e9447'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.lineWidth = opts.sel ? 4 : 3; ctx.strokeStyle = opts.sel && !opts.disabled ? '#ffd23f' : '#1a0d06'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, x + 6, y + 4, w - 12, h * 0.38, h * 0.2); ctx.fill();
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size: opts.size || Math.min(30, h * 0.5), color: opts.disabled ? '#b8ab98' : '#fff8e0', stroke: '#1a0d06', sw: 4, maxWidth: w - 16 });
  ctx.restore();
  return { x, y, w, h };
}

export { rgba };
