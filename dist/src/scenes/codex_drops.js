// V8 Book "Drops": the drop grid on a Monster / Boss page (codex_pages) and the item detail card the Book scene shows
// for the hovered / selected drop (codex.js). Data: data/drops.js (real per-room chances). Stat values in the card:
// positive = green, negative = red, neutral = cream.
import { roundRect, rgba, shade, glow, panel } from '../core/render.js';
import { itemDef, RARITIES, STAT_NAMES, SLOT_NAMES, RUN_BOOSTS, materialRarity, rarityStroke, gearType, gearLevel, gearClassText } from '../data/items.js';
import { dropsFor, chanceText } from '../data/drops.js';
import { itemTile } from './hub_ui.js';
import { T, N, rawText, layoutRich, drawRich, lineH, pill, INK, INK_SOFT } from './codex_text.js';

export const STAT_GREEN = '#7ee08a', STAT_RED = '#ff6a5a', STAT_NEUTRAL = '#f6e6c0';
const COLS = 5, CELL_H = 178, GAP = 14, TILE = 92;

/** Colour of a stat value: + green, - red, 0 / text neutral. */
/** Stats where a LOWER number is better (ASPD = seconds per attack): their sign is flipped for the colour. */
const LOWER_BETTER = new Set(['aspd']);
/** + (a buff) green, - (a nerf) red, 0 neutral. `k` = stat key (ASPD -0.05s = faster = green). */
export function statColor(v, k) { const g = LOWER_BETTER.has(k) ? -v : v; return g > 0 ? STAT_GREEN : g < 0 ? STAT_RED : STAT_NEUTRAL; }

/** Tile entry for itemTile (equipment: its fixed tier frame - V10 blue for `_r`; Mythic its crimson frame). */
export function tileEntry(d) {
  if (d.kind === 'equipment') { const def = itemDef(d.id); return { base: d.id, rarity: d.rarities ? d.rarities[0] : (def && def.rarity) || 'common', stats: Object.assign({}, (def && def.stats) || {}) }; }
  return { id: d.id, n: 1 };
}

/**
 * Page block with the drop grid of monster / boss `id`. locked -> "???" tiles (monster not seen yet).
 * The scene reads `blk.drops`, `blk.hits` (screen rects filled while drawing) and sets `blk.sel` / `blk.hover`.
 */
export function dropsBlock(id, locked = false) {
  const drops = dropsFor(id);
  if (!drops.length) return null;
  const rows = Math.ceil(drops.length / COLS);
  const blk = {
    k: 'head', h: rows * CELL_H + (rows - 1) * GAP, drops, locked, hits: [], sel: -1, hover: -1, cols: COLS,
    /** Rect of cell i relative to the block's top-left, for a page width w. */
    cell(i, w) { const cw = (w - GAP * (COLS - 1)) / COLS; return { x: (i % COLS) * (cw + GAP), y: Math.floor(i / COLS) * (CELL_H + GAP), w: cw, h: CELL_H }; },
    draw(ctx, x, y, w, t) {
      drops.forEach((d, i) => {
        const c = blk.cell(i, w), cx = x + c.x, cy = y + c.y;
        const on = !locked && (i === blk.sel || i === blk.hover);
        ctx.fillStyle = on ? 'rgba(255,210,63,0.22)' : 'rgba(120,80,30,0.13)'; roundRect(ctx, cx, cy, c.w, c.h, 16); ctx.fill();
        if (on) { ctx.lineWidth = 4; ctx.strokeStyle = i === blk.sel ? '#c0832a' : 'rgba(192,131,42,0.6)'; roundRect(ctx, cx, cy, c.w, c.h, 16); ctx.stroke(); }
        const tx = cx + c.w / 2 - TILE / 2, ty = cy + 12;
        if (locked) {
          itemTile(ctx, null, tx, ty, TILE);
          rawText(ctx, '?', tx + TILE / 2, ty + TILE / 2 + 2, { size: 52, font: 'display', color: '#e6cf96', stroke: '#1a0d06', sw: 6, align: 'center' });
          rawText(ctx, '???', cx + c.w / 2, cy + 128, { size: 22, font: 'display', color: INK_SOFT, align: 'center' });
          pill(ctx, '???', cx + c.w / 2, cy + c.h - 22, { size: 18, h: 30, color: '#5a5a7a', align: 'center' });
        } else {
          const def = itemDef(d.id);
          itemTile(ctx, tileEntry(d), tx, ty, TILE, { sel: on, glowT: t });
          rawText(ctx, N(def ? def.name : d.id), cx + c.w / 2, cy + 128, { size: 21, font: 'display', color: INK, align: 'center', maxWidth: c.w - 14 });
          pill(ctx, chanceText(d.chance), cx + c.w / 2, cy + c.h - 22, { size: 18, h: 30, color: d.chance >= 0.995 ? '#2f7a34' : d.chance >= 0.1 ? '#c0832a' : '#7a4a22', align: 'center' });
        }
        blk.hits[i] = { x: cx, y: cy, w: c.w, h: c.h };
      });
    },
  };
  return blk;
}

// ------------------------------------------------------------------ stat lines
export function fmt(k, v) {
  if (k === 'aspd') return `${v < 0 ? '-' : '+'}${Math.abs(v).toFixed(Math.abs(v * 100) % 1 ? 3 : 2)}s`;
  if (k === 'crit') return `${v < 0 ? '-' : '+'}${Math.round(Math.abs(v) * 100)}%`;
  return `${v < 0 ? '-' : '+'}${Math.abs(v)}`;
}
function rnd(k, v) {
  if (k === 'aspd') return -Math.max(0.005, Math.round(Math.abs(v) * 200) / 200);
  if (k === 'crit') return Math.max(0.01, Math.round(v * 100) / 100);
  return Math.max(1, Math.round(v));
}
/** [lo, hi] a stat can roll for rarity tiers tLo..tHi (items.rollStat quarters; Mythic = whole range). */
export function range(k, [a, b], tLo, tHi, strength, mythic) {
  const lo = mythic ? a : a + (b - a) * (tLo / 4), hi = mythic ? b : a + (b - a) * ((tHi + 1) / 4);
  return [rnd(k, lo * strength), rnd(k, hi * strength)];
}
export const statLabel = (k) => STAT_NAMES[k] || k.toUpperCase();
/** {main:[{label, lo, hi, text}], bonus:[...], bonusNote} for an equipment drop. V10: classic pieces have FIXED stats. */
function equipLines(d) {
  const b = itemDef(d.id), r = d.rarities || ['common', 'legendary'];
  if (!b.mythic && b.stats) return { main: Object.keys(b.stats).map((k) => ({ label: statLabel(k), k, v: b.stats[k], text: fmt(k, b.stats[k]) })), bonus: null, mainNote: T('Fixed stats'), bonusNote: null };
  const tLo = RARITIES[r[0]].tier, tHi = Math.min(3, RARITIES[r[1]].tier), my = !!b.mythic;
  const line = (k, rg, s, lo0 = tLo) => { const [lo, hi] = range(k, rg, lo0, tHi, s, my); return { label: statLabel(k), k, v: lo, text: lo === hi ? fmt(k, lo) : `${fmt(k, lo)} ~ ${fmt(k, hi)}` }; };
  const main = b.pick && b.pool ? b.pool.map((k) => line(k, Object.values(b.main)[0], 1)) : Object.keys(b.main).map((k) => line(k, b.main[k], 1));
  const bonus = Object.keys(b.extra || {}).map((k) => line(k, b.extra[k], my ? 0.75 : 0.5, Math.max(2, tLo)));   // bonus lines roll from Epic up
  const mainNote = b.pick ? T(`${b.pick} of these, picked at random`) : null;
  const bonusNote = my ? T('3 bonus lines, picked at random') : T('Epic: +1 bonus line, Legendary: +2 (random)');
  return { main, bonus: bonus.length ? bonus : null, mainNote, bonusNote };
}
/** Effect lines of a consumable / currency ({label, v, text}). */
export function useLines(def) {
  const o = [];
  const add = (label, v, text) => o.push({ label, v, text: text || fmt('x', v) });
  const amt = (a) => (Array.isArray(a) ? `+${a[0]} ~ +${a[1]}` : null);
  switch (def.use) {
    case 'stamina': add('Stamina', def.amount); break;
    case 'atpower': add('ATpower', def.amount); break;
    case 'exp': add('EXP', def.amount); break;
    case 'snack': if (def.atpower) add('ATpower', def.atpower); if (def.stamina) add('Stamina', def.stamina); if (def.exp) add('EXP', def.exp); break;
    case 'gold': add('Gold Tokens', Array.isArray(def.amount) ? def.amount[0] : def.amount, amt(def.amount)); break;
    case 'feathers': add('Silver Tokens', def.amount); break;
    case 'bpxp': add('BP XP', def.amount); break;
    case 'sk': add('SK', def.amount); break;
    case 'treat': add('Pet EXP', def.amount); break;
    case 'boost': { const B = RUN_BOOSTS[def.boost]; if (B && /^[+-]\d/.test(B.short)) add(B.short.replace(/^[+-][\d.]+%?\s*/, ''), B.short[0] === '-' ? -1 : 1, B.short.match(/^[+-][\d.]+%?/)[0]); break; }
    default: break;
  }
  return o;
}

// ------------------------------------------------------------------ detail card
const CARD_W = 560, PAD = 22;
const KIND_NAME = { material: 'Material', consumable: 'Consumable', currency: 'Currency' };
const CACHE = new Map();
/** Card model for a drop (laid out once per drop + language). */
function cardFor(ctx, d) {
  const def = itemDef(d.id);
  if (!def) return null;
  const key = d.id + '|' + (d.room || '') + '|' + T('Drops');
  let c = CACHE.get(key);
  if (c) return c;
  const iw = CARD_W - PAD * 2;
  const rar = d.kind === 'equipment' ? d.rarities : d.kind === 'material' ? [materialRarity(d.id), materialRarity(d.id)] : def.rarity ? [def.rarity, def.rarity] : null;
  const desc = layoutRich(ctx, T(def.desc || ''), iw, 21, { italic: true });
  const info = [[T('Drop chance'), `${chanceText(d.chance)} ${T('per won room')}${d.act ? ' ' + T('(Act 2+)') : ''}${d.perRun ? ' ' + T('(max 1 per run)') : ''}`]];
  if (d.kind === 'equipment' && !def.mythic) {   // V10: type, classes, required level
    const ty = gearType(def);
    if (ty) info.push([T('Type'), T(ty.name)]);
    info.push([T('Classes'), T(gearClassText(def))], [T('Required level'), `Lv ${gearLevel(def)}`]);
  }
  if (d.n && d.kind !== 'equipment') info.push([T('Amount'), d.n[0] === d.n[1] ? String(d.n[0]) : `${d.n[0]} - ${d.n[1]}`]);
  if (def.price) info.push([T('Sells for'), `${def.price} ${T('Gold Tokens')}`]);
  const eq = d.kind === 'equipment' ? equipLines(d) : null;
  const uses = d.kind === 'equipment' ? null : useLines(def);
  const sections = [];
  if (eq) {
    sections.push({ title: T('Stats'), note: eq.mainNote, lines: eq.main });
    if (eq.bonus) sections.push({ title: T('Bonus stats'), note: eq.bonusNote, lines: eq.bonus });
  } else if (uses.length) sections.push({ title: T('Effect'), lines: uses });
  const LH = 34;
  let h = PAD + 104 + 12 + desc.length * lineH(21) + 14 + info.length * 30 + 6;
  for (const s of sections) h += 44 + (s.note ? 26 : 0) + s.lines.length * LH + 18;
  h += PAD;
  c = { def, rar, desc, info, sections, h, LH };
  CACHE.set(key, c);
  return c;
}
/**
 * Draw the detail card for drop d next to the anchor rect a (screen coords), kept inside bounds {x,y,w,h}.
 */
export function drawDropCard(ctx, d, a, bounds, t) {
  const c = cardFor(ctx, d);
  if (!c) return;
  const w = CARD_W, h = Math.min(c.h, bounds.h);
  let x = a.x + a.w + 16;
  if (x + w > bounds.x + bounds.w) x = a.x - w - 16;
  if (x < bounds.x) x = Math.max(bounds.x, Math.min(bounds.x + bounds.w - w, a.x + a.w / 2 - w / 2));
  let y = Math.max(bounds.y, Math.min(bounds.y + bounds.h - h, a.y + a.h / 2 - h / 2));
  const R = c.rar ? RARITIES[c.rar[1]] || RARITIES.common : null;
  ctx.save();
  ctx.fillStyle = 'rgba(20,10,4,0.45)'; roundRect(ctx, x + 8, y + 10, w, h, 22); ctx.fill();
  panel(ctx, x, y, w, h, 'parchment', { seed: 91 });
  const edge = R ? (R.grad ? rarityStroke(ctx, R, x, y, w, h) : shade(R.color, R.tier ? -0.15 : -0.55)) : '#7a4a22';
  ctx.lineWidth = 5; ctx.strokeStyle = edge; roundRect(ctx, x + 3, y + 3, w - 6, h - 6, 18); ctx.stroke();
  // head: tile + name + rarity / type pills
  let cy = y + PAD;
  const ix = x + PAD;
  if (R && R.tier >= 2) glow(ctx, ix + 50, cy + 50, 80, R.glow, 0.25);
  itemTile(ctx, tileEntry(d), ix, cy, 100, { glowT: t });
  const nx = ix + 118, nw = w - PAD - 118 - PAD;
  rawText(ctx, N(c.def.name), nx, cy + 26, { size: 32, font: 'display', color: INK, maxWidth: nw });
  let px = nx;
  if (c.rar) {
    const r0 = RARITIES[c.rar[0]], r1 = RARITIES[c.rar[1]];
    const lab = c.rar[0] === c.rar[1] ? T(r0.name) : `${T(r0.name)} - ${T(r1.name)}`;
    px += pill(ctx, lab, px, cy + 70, { size: 18, h: 32, color: r1.ink || (r1.tier ? shade(r1.color, -0.3) : r1.dark) }) + 8;
  }
  const kind = d.kind === 'equipment' ? T(SLOT_NAMES[c.def.slot] || 'Equipment') : T(KIND_NAME[d.kind] || 'Item');
  pill(ctx, kind, px, cy + 70, { size: 18, h: 32, color: '#7a4a22' });
  cy += 104 + 12;
  // description
  drawRich(ctx, c.desc, ix, cy, lineH(21), 21, { italic: true, color: INK_SOFT });
  cy += c.desc.length * lineH(21) + 14;
  // drop info rows
  for (const [l, v] of c.info) {
    rawText(ctx, l, ix, cy + 13, { size: 20, weight: 800, color: INK_SOFT });
    rawText(ctx, v, x + w - PAD, cy + 13, { size: 21, font: 'display', color: INK, align: 'right', maxWidth: w - PAD * 2 - 170 });
    cy += 30;
  }
  cy += 6;
  // stat sections: dark inset, + green / - red
  for (const s of c.sections) {
    rawText(ctx, s.title, ix, cy + 20, { size: 24, font: 'display', color: '#5a3a1c' });
    cy += 40;
    if (s.note) { rawText(ctx, s.note, ix, cy + 10, { size: 18, italic: true, weight: 700, color: INK_SOFT, maxWidth: w - PAD * 2 }); cy += 26; }
    const bh = s.lines.length * c.LH + 10;
    ctx.fillStyle = 'rgba(42,26,14,0.9)'; roundRect(ctx, ix, cy, w - PAD * 2, bh, 12); ctx.fill();
    s.lines.forEach((ln, i) => {
      const ly = cy + 5 + i * c.LH + c.LH / 2;
      rawText(ctx, ln.label, ix + 16, ly, { size: 21, weight: 800, color: STAT_NEUTRAL });
      rawText(ctx, ln.text, x + w - PAD - 16, ly + 1, { size: 23, font: 'display', color: statColor(ln.v, ln.k), align: 'right' });
    });
    cy += bh + 18;
  }
  ctx.restore();
}
