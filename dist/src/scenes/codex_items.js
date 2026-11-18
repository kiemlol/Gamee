// V8 Book "Items" tab: every item in the game (data/items.js: equipment by slot, Mythic, consumables, materials, tokens)
// with its full details: stats per rarity, bonus lines, effects, prices / market value, where to get it and which
// monsters / bosses drop it (data/drops.js, links open their Book page). Stat colours: buff green, nerf red (statColor).
// V10: classic gear = one fixed tier with fixed stats: the page shows Type, Classes, Required level and the stats (no
// rarity tables); the 25 Lv 1 pieces (Iron Spear included) and their 25 blue Lv 10 `_r` twins are listed per slot.
// Built by codex_pages (entries + pages); the link grid uses the same block interface as the Drops grid, so codex.js
// handles mouse / keys for both (blk.links = true -> Confirm / click opens the linked page).
import { roundRect, rgba, shade, glow } from '../core/render.js';
import { EQUIPMENT, CONSUMABLES, MATERIALS, GOLD, STAR, RARITIES, RARITY_ORDER, SLOTS, SLOT_NAMES, materialRarity, itemDef,
  ROOM_DROPS, SNACKS, WINTER, WINTER_MYTHIC, PRESENT_GOODIES, CLASS_MYTHIC_WEAPON as CLASS_WEAPONS, MYTHIC_DROPS, MYTHIC_ONLY_ITEMS,
  COMMON_GEAR_IDS, RARE_GEAR_IDS, gearType, gearClasses, gearLevel, LOOT_RULES, isDraftItem } from '../data/items.js';
import { BOX_TABLES, BOX_IDS, boxTable } from '../data/items.js';   // live box tables (Balance Editor Boxes tab)
import { ENEMIES, BOSSES } from '../data/enemies.js';
import { BIOMES } from '../data/biomes.js';
import { LOCATIONS } from '../data/expeditions.js';
import { CLASSES } from '../data/heroes.js';
import { SUPPLIES, SPECIAL_POOL, DAILY_BUFFS, STAR_OFFERS, sellPrice } from '../data/shop.js';
import { BP_TRACK } from '../data/battlepass.js';
import { keyInfo, consumableTradable } from '../data/market.js';
import { dropsFor, chanceText, materialChance, equipChance, consumableChance } from '../data/drops.js';
import { itemTile } from './hub_ui.js';
import { fmt, range, statLabel, useLines, statColor, STAT_NEUTRAL } from './codex_drops.js';
import { T, N, F, Page, rawText, fitTitle, pill, layoutRich, drawRich, lineH, spriteInBox, INK, INK_SOFT } from './codex_text.js';
import { seenEnemy, seenBoss } from '../game/seen.js';

const TAU = Math.PI * 2;
const RAR4 = ['common', 'rare', 'epic', 'legendary'];
/** Readable rarity colour on parchment (list sub lines, pills). */
export function rarInk(r) { const R = RARITIES[r] || RARITIES.common; return R.id === 'common' ? '#6b4a2c' : R.ink || shade(R.color, -0.38); }
const rarPill = (r) => { const R = RARITIES[r] || RARITIES.common; return R.ink || (R.tier ? shade(R.color, -0.3) : R.dark); };

// ------------------------------------------------------------------ catalogue
const CONS_GROUPS = [
  ['Potions & Food', ['atpower', 'stamina', 'snack', 'exp', 'levelup', 'sk', 'apReset', 'treat', 'party']],
  ['Boosts', ['boost']],
  ['Boxes & Keys', ['box', 'key', 'petEgg']],
  ['Tickets & Tools', null],
];
/** Rarity range [lo, hi] of an item id. */
export function itemRarities(id) {
  const d = itemDef(id);
  if (!d) return ['common', 'common'];
  if (d.kind === 'equipment') return d.mythic ? ['mythic', 'mythic'] : [d.rarity || 'common', d.rarity || 'common'];   // V10: one fixed tier
  if (d.kind === 'material') { const r = materialRarity(id); return [r, r]; }
  const r = d.rarity && RARITIES[d.rarity] ? d.rarity : 'common';
  return [r, r];
}
const tileOf = (id) => { const d = itemDef(id); return d && d.kind === 'equipment' ? { base: id, rarity: d.rarity || (d.mythic ? 'mythic' : 'common'), stats: Object.assign({}, d.mythic ? {} : d.stats) } : { id, n: 1 }; };
function rarLabel(r) { return r[0] === r[1] ? T(RARITIES[r[0]].name) : `${T(RARITIES[r[0]].name)} - ${T(RARITIES[r[1]].name)}`; }
function kindLabel(d) {
  if (d.kind === 'equipment') return T(SLOT_NAMES[d.slot] || 'Equipment');
  return T({ material: 'Material', consumable: 'Consumable', currency: 'Currency' }[d.kind] || 'Item');
}
/** Short list line: V10 classic gear "Sword · Lv 10 · ATK +32"; Mythic its main stat ranges; else the rarity. */
function subLine(id) {
  const d = itemDef(id);
  if (d.kind === 'equipment' && !d.mythic) {
    const ty = gearType(d), ks = Object.keys(d.stats || {});
    return [ty ? T(ty.name) : '', `Lv ${gearLevel(d)}`, ks.slice(0, 1).map((k) => `${statLabel(k)} ${fmt(k, d.stats[k])}`).join('')].filter(Boolean).join('  ·  ');
  }
  if (d.kind === 'equipment') {
    const ks = d.pick && d.pool ? d.pool : Object.keys(d.main);
    return ks.slice(0, 2).map((k) => { const rg = d.pick ? Object.values(d.main)[0] : d.main[k]; const [lo] = range(k, rg, 0, 0, 1, !!d.mythic), [, hi] = range(k, rg, 3, 3, 1, !!d.mythic); return `${statLabel(k)} ${fmt(k, lo)}~${fmt(k, hi)}`; }).join('  ');
  }
  return rarLabel(itemRarities(id));
}

/** Book list entries for the Items tab: headers + one row per item. build(id) makes the page. */
export function itemEntries(build) {
  const out = [];
  const row = (id) => {
    const d = itemDef(id), r = itemRarities(id);
    out.push({ id, label: N(d.name), sub: subLine(id), subColor: rarInk(r[1]), thumb: { kind: 'item', entry: tileOf(id) }, color: RARITIES[r[1]].color, build: () => build(id) });
  };
  const group = (label, color, ids) => { if (!ids.length) return; out.push({ header: true, label, color }); ids.forEach(row); };
  // V10: per slot the Lv 1 pieces, then their blue Lv 10 twins
  for (const s of SLOTS) group(T(SLOT_NAMES[s]), '#7a4a22', COMMON_GEAR_IDS.concat(RARE_GEAR_IDS).filter((id) => EQUIPMENT[id] && EQUIPMENT[id].slot === s));
  // V8.1 (user): Mythic (red) items stay hidden in the Book while they cannot drop (items.MYTHIC_DROPS)
  const my = MYTHIC_DROPS ? Object.keys(EQUIPMENT).filter((id) => EQUIPMENT[id].mythic).sort((a, b) => SLOTS.indexOf(EQUIPMENT[a].slot) - SLOTS.indexOf(EQUIPMENT[b].slot)) : [];
  if (my.length) group(T('Mythic Equipment'), RARITIES.mythic.ink, my);
  const used = new Set();
  for (const [name, uses] of CONS_GROUPS) {
    const ids = Object.keys(CONSUMABLES).filter((id) => !used.has(id) && !isDraftItem(id) && (!uses || uses.includes(CONSUMABLES[id].use)) && (MYTHIC_DROPS || !MYTHIC_ONLY_ITEMS.includes(id)));   // V11: Mythic Box / Gold Key hidden while Mythic is off
    ids.forEach((id) => used.add(id));
    ids.sort((a, b) => RARITY_ORDER.indexOf(itemRarities(a)[0]) - RARITY_ORDER.indexOf(itemRarities(b)[0]));
    group(T(name), '#2a6a8a', ids);
  }
  for (const r of RARITY_ORDER) group(T(`${RARITIES[r].name} Materials`), r === 'common' ? '#6a5a3a' : rarPill(r), Object.keys(MATERIALS).filter((id) => materialRarity(id) === r && !isDraftItem(id)));   // DRAFT boss items stay out of the Book
  group(T('Tokens'), '#b8860b', [GOLD.id, STAR.id]);
  const n = out.filter((e) => !e.header).length;
  out.unshift({ header: true, label: F('{n} items', { n }), color: '#3a4680' });
  return out;
}

// ------------------------------------------------------------------ page blocks
/** Dark inset table: headers [{text, color}], rows [{label, cells:[{text, v?, k?}], sep?}]. cols[0] = label share. */
function insetTable(headers, rows, o = {}) {
  const RH = 40, HH = headers ? 44 : 0;
  return {
    k: 'head', h: HH + rows.length * RH + 16,
    draw(ctx, x, y, w) {
      ctx.fillStyle = 'rgba(42,26,14,0.9)'; roundRect(ctx, x, y, w, this.h, 14); ctx.fill();
      const lw = Math.round(w * (o.labelShare || 0.26)), n = Math.max(1, (headers || rows[0].cells.map(() => 0)).length - (headers ? 1 : 0));
      const cw = (w - lw - 16) / n;
      const cx = (i) => x + lw + cw * i + cw / 2;
      let cy = y + 8;
      if (headers) {
        headers.forEach((hd, i) => {
          if (i === 0) rawText(ctx, hd.text, x + 20, cy + HH / 2, { size: 20, weight: 800, color: '#c8b48a' });
          else rawText(ctx, hd.text, cx(i - 1), cy + HH / 2, { size: 22, font: 'display', color: hd.color || STAT_NEUTRAL, align: 'center', maxWidth: cw - 8 });
        });
        ctx.fillStyle = 'rgba(246,230,192,0.18)'; ctx.fillRect(x + 14, cy + HH - 2, w - 28, 2);
        cy += HH;
      }
      rows.forEach((r, ri) => {
        if (ri % 2) { ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(x + 8, cy, w - 16, RH); }
        if (r.sep) { ctx.fillStyle = 'rgba(246,230,192,0.14)'; ctx.fillRect(x + 14, cy, w - 28, 1.5); }
        rawText(ctx, r.label, x + 20, cy + RH / 2, { size: 20, weight: 800, italic: !!r.italic, color: r.italic ? '#c8b48a' : STAT_NEUTRAL, maxWidth: lw - 26 });
        r.cells.forEach((c, i) => {
          const al = o.right ? 'right' : 'center', tx = o.right ? x + w - 22 : cx(i);
          rawText(ctx, c.text, tx, cy + RH / 2 + 1, { size: c.small ? 19 : 22, font: c.small ? 'body' : 'display', weight: 800, color: c.v != null ? statColor(c.v, c.k) : c.color || STAT_NEUTRAL, align: al, maxWidth: o.right ? w - lw - 30 : cw - 10 });
        });
        cy += RH;
      });
    },
  };
}
const DASH = { text: '-', color: 'rgba(246,230,192,0.35)' };
const rng = (k, lo, hi) => ({ text: lo === hi ? fmt(k, lo) : `${fmt(k, lo)} ~ ${fmt(k, hi)}`, v: lo, k });
const H = (text, glyph) => ({ k: 'h', text: T(text), glyph });
const NOTE = (text) => ({ k: 'p', text, size: 20, italic: true, color: INK_SOFT });

/** V10 classic piece: one column - type, classes, required level, the fixed stats, Neko / market value. */
function fixedTable(id) {
  const b = EQUIPMENT[id], ty = gearType(b), rows = [];
  if (ty) rows.push({ label: T('Type'), cells: [{ text: T(ty.name), small: true }] });
  const cls = gearClasses(b);
  rows.push({ label: T('Classes'), cells: [{ text: cls.length >= Object.keys(CLASSES).length ? T('All classes') : cls.map((c) => T((CLASSES[c] || {}).name || c)).join(', '), small: true }] });
  rows.push({ label: T('Required level'), cells: [{ text: `Lv ${gearLevel(b)}`, color: gearLevel(b) > 1 ? '#7fc4ff' : STAT_NEUTRAL }] });
  let first = true;
  for (const k of Object.keys(b.stats || {})) { rows.push({ label: statLabel(k), sep: first, cells: [{ text: fmt(k, b.stats[k]), v: b.stats[k], k }] }); first = false; }
  rows.push({ label: T('Neko buys for'), sep: true, cells: [{ text: F('{n} Gold Tokens', { n: sellPrice({ base: id, rarity: b.rarity }) }), color: '#ffd890', small: true }] });
  const mk = keyInfo(`eq:${id}:${b.rarity}`);
  if (mk) rows.push({ label: T('Market value'), cells: [{ text: F('about {n} Gold Tokens', { n: mk.value }), color: '#ffd890', small: true }] });
  return insetTable(null, rows, { right: true, labelShare: 0.4 });
}
function equipTable(id) {
  const b = EQUIPMENT[id];
  if (!b.mythic) return fixedTable(id);
  const rars = b.mythic ? ['mythic'] : RAR4;
  const headers = [{ text: T('Stat') }].concat(rars.map((r) => ({ text: T(RARITIES[r].name), color: RARITIES[r].color })));
  const rows = [];
  const mainKs = b.pick && b.pool ? b.pool : Object.keys(b.main);
  for (const k of mainKs) {
    const rg = b.pick ? Object.values(b.main)[0] : b.main[k];
    rows.push({ label: statLabel(k), cells: rars.map((r) => { const t = RARITIES[r].tier; const [lo, hi] = range(k, rg, Math.min(3, t), Math.min(3, t), 1, !!b.mythic); return rng(k, lo, hi); }) });
  }
  const ex = Object.keys(b.extra || {});
  if (ex.length) {
    rows.push({ label: T('Bonus lines'), italic: true, sep: true, cells: rars.map((r) => { const n = r === 'mythic' ? 3 : Math.max(0, RARITIES[r].tier - 1); return { text: String(n), color: '#c8b48a' }; }) });
    for (const k of ex) rows.push({ label: statLabel(k), cells: rars.map((r) => { const t = RARITIES[r].tier; if (!b.mythic && t < 2) return DASH; const [lo, hi] = range(k, b.extra[k], Math.min(3, t), Math.min(3, t), b.mythic ? 0.75 : 0.5, !!b.mythic); return rng(k, lo, hi); }) });
  }
  rows.push({ label: T('Neko buys for'), sep: true, cells: rars.map((r) => ({ text: String(sellPrice({ base: id, rarity: r })), color: '#ffd890', small: true })) });
  rows.push({ label: T('Market value'), cells: rars.map((r) => { const k = keyInfo(`eq:${id}:${r}`); return k ? { text: String(k.value), color: '#ffd890', small: true } : DASH; }) });
  return insetTable(headers, rows, { labelShare: b.mythic ? 0.4 : 0.22 });
}

/** Opens / box / use info lines for a consumable ({label, text}). */
function useInfo(d) {
  const o = [];
  if (d.use === 'key' && d.opens && itemDef(d.opens)) o.push([T('Opens'), N(itemDef(d.opens).name)]);
  if (d.key && itemDef(d.key)) o.push([T('Needs'), N(itemDef(d.key).name)]);
  if (d.use === 'levelup') o.push([T('Hero level'), { text: '+1', v: 1 }]);
  if (d.use === 'party') o.push([T('EXP to every hero'), { text: '+' + d.amount, v: 1 }]);
  if (d.use === 'stars') o.push([T('Star Tokens'), { text: '+' + d.amount, v: 1 }]);
  if (d.use === 'shard') o.push([T('Fuse'), F('{n} shards = 1 Star Token', { n: d.cost })]);
  if (d.hero) o.push([T('Target'), T('The selected hero')]);
  return o;
}

// ------------------------------------------------------------------ where to get it
function bpLevels(id) {
  const lv = [];
  for (let l = 1; l < BP_TRACK.length; l++) {
    const r = BP_TRACK[l];
    if (!r) continue;
    for (const tr of ['free', 'premium']) for (const x of r[tr] || []) {
      if (x.id === id || x.gear === id || (x.gear === 'class' && Object.values(CLASS_WEAPONS).includes(id))) lv.push(l + (tr === 'premium' ? ' (Premium)' : ''));
    }
  }
  return lv;
}
const BOX_LISTS = [   // mirrors items.rollBoxContents
  ['Wooden Boxes and Treasure Boxes', SNACKS], ['Snow Globes', WINTER.concat(['frost_crystal', 'moon_stone'])], ['Present Boxes', PRESENT_GOODIES.map(([id]) => id)],
  ['Silver Boxes', ['exp_scroll', 'stamina_potion', 'star_shard', 'pet_treat', 'bubbling_tonic']], ['Golden Treasure Boxes', ['grand_stamina_potion', 'exp_scroll', 'stamina_potion', 'star_shard', 'key_bronze']],
  ['Treasure Boxes', ['pet_treat', 'stamina_potion']], ['Gem Pouches', ['ruby_shard', 'sapphire_shard', 'emerald_shard', 'amethyst_shard', 'topaz_shard', 'diamond']],
];
function sources(id) {
  const d = itemDef(id), o = [];
  if (d.kind === 'equipment') {
    if (d.mythic) {
      o.push(T('Mythic Box (opened with a Gold Key): 1 guaranteed Mythic piece.'));
      o.push(F('Boss rooms: {p} per won boss room (Normal, Act 1).', { p: chanceText(equipChance(id, 'boss')) }));
      if (WINTER_MYTHIC.includes(id)) o.push(T('Snow Globes: a small chance.'));
    } else if (d.of) {   // V10 blue Lv 10 piece
      o.push(F('Won rooms from Act 2 on: {p} per won room (blue pieces never drop in Act 1).', { p: chanceText(equipChance(id, 'battle', LOOT_RULES.rareFromAct)) }));
      o.push(T('Golden, Silver and Present Boxes.'));
      if (d.slot === 'gem') o.push(T('Gem Pouches.'));
    } else {
      o.push(F('Won rooms: {a} per won room in Act 1, {b} from Act 2 on.', { a: chanceText(equipChance(id, 'battle', 0)), b: chanceText(equipChance(id, 'battle', LOOT_RULES.rareFromAct)) }));
      o.push(T('Treasure Boxes and Wooden Boxes.'));
    }
  } else if (d.kind === 'material') {
    o.push(F('Won rooms: {p} per won room in any land.', { p: chanceText(materialChance(id, null)) }));
    const lands = (d.biomes || []).filter((b) => BIOMES[b]);
    if (lands.length) o.push(F('More common in {lands}: {p} per won room.', { lands: lands.map((b) => N(BIOMES[b].name)).join(', '), p: chanceText(materialChance(id, lands[0])) }));
    const locs = Object.values(LOCATIONS).filter((L) => (L.mats || []).some(([m]) => m === id)).map((L) => N(L.name));
    if (locs.length) o.push(F('Explore trips: {places}.', { places: locs.join(', ') }));
    o.push(T('Material Crates and most boxes.'));
    if (!d.vol && materialRarity(id) !== 'legendary') o.push(T("Neko's daily stock (some days)."));
  } else if (d.kind === 'consumable') {
    const w = (ROOM_DROPS.find(([x]) => x === id) || [])[1];
    if (w) o.push(F('Won rooms: {p} per won room (small item roll).', { p: chanceText(consumableChance(id)) }));
    if (!Object.keys(BOX_TABLES).length) { for (const [name, ids] of BOX_LISTS) if (ids.includes(id)) o.push(F('Found in {boxes}.', { boxes: T(name) })); }
    else {   // a box table was edited (Balance Editor Boxes tab): list the boxes whose live table names this item
      const bx = BOX_IDS.filter((b) => (boxTable(b).groups || []).some((g) => (g.entries || []).some((e) => e.item === id)));
      if (bx.length) o.push(F('Found in {boxes}.', { boxes: bx.map((b) => N(CONSUMABLES[b].name)).join(', ') }));
    }
    const sup = SUPPLIES.find((s) => s.id === id), spe = SPECIAL_POOL.find((s) => s.id === id), dly = DAILY_BUFFS.find((s) => s.id === id);
    if (sup) o.push(F("Neko's Supplies: {n} Gold Tokens.", { n: sup.price }));
    if (spe) o.push(F("Neko's Daily Specials (some days): {n} Gold Tokens.", { n: spe.price }));
    if (dly) o.push(F("Neko's daily stock (some days, 1-5 in stock): {n} Gold Tokens.", { n: dly.price }));
    const so = STAR_OFFERS.find((s) => s.item === id || (s.extra || []).some((x) => x.id === id));
    if (so) o.push(F("Neko's Star tab: {n} Star Tokens.", { n: so.price }));
  } else if (id === GOLD.id) {
    o.push(T('Every won room, opened boxes, selling items to Neko and the Central Market.'));
  } else if (id === STAR.id) {
    o.push(T('Boss rooms (20% each, max 1 per run), victories, the first win of the day and Star Shards.'));
  }
  const bp = bpLevels(id);
  if (bp.length) o.push(F('Battle Pass: level {lv}.', { lv: bp.slice(0, 5).join(', ') + (bp.length > 5 ? ' ...' : '') }));
  return o;
}

/** [{tab, id, name, chance, sprite, locked}] of the monsters / bosses whose Book drop list has this item. */
export function droppedBy(itemId, prof) {
  const out = [];
  for (const id in BOSSES) { const x = dropsFor(id).find((d) => d.id === itemId); if (x) out.push({ tab: 'bosses', id, name: BOSSES[id].name, chance: x.chance, sprite: BOSSES[id].sprite || 'bosses/' + id, locked: !seenBoss(prof, id) }); }
  for (const id in ENEMIES) { const x = dropsFor(id).find((d) => d.id === itemId); if (x) out.push({ tab: 'monsters', id, name: ENEMIES[id].name, chance: x.chance, sprite: ENEMIES[id].sprite || 'enemies/' + id, locked: !seenEnemy(prof, id) }); }
  return out.sort((a, b) => b.chance - a.chance);
}
/** Link grid (same interface as the Drops grid; blk.links = true). */
function linkBlock(links) {
  const COLS = 3, CH = 84, GAP = 12;
  const rows = Math.ceil(links.length / COLS);
  const blk = {
    k: 'head', h: rows * CH + (rows - 1) * GAP, drops: links, links: true, hits: [], sel: -1, hover: -1, cols: COLS,
    cell(i, w) { const cw = (w - GAP * (COLS - 1)) / COLS; return { x: (i % COLS) * (cw + GAP), y: Math.floor(i / COLS) * (CH + GAP), w: cw, h: CH }; },
    draw(ctx, x, y, w, t) {
      links.forEach((l, i) => {
        const c = blk.cell(i, w), cx = x + c.x, cy = y + c.y, on = i === blk.sel || i === blk.hover;
        ctx.fillStyle = on ? 'rgba(255,210,63,0.24)' : 'rgba(120,80,30,0.13)'; roundRect(ctx, cx, cy, c.w, c.h, 14); ctx.fill();
        if (on) { ctx.lineWidth = 3.5; ctx.strokeStyle = '#c0832a'; roundRect(ctx, cx, cy, c.w, c.h, 14); ctx.stroke(); }
        const r = 30, tx = cx + 14 + r, ty = cy + c.h / 2;
        ctx.beginPath(); ctx.arc(tx, ty, r + 2, 0, TAU); ctx.fillStyle = '#1a0d06'; ctx.fill();
        ctx.beginPath(); ctx.arc(tx, ty, r, 0, TAU); ctx.fillStyle = l.locked ? '#aab2d6' : '#4a3424'; ctx.fill();
        ctx.save(); ctx.beginPath(); ctx.arc(tx, ty, r, 0, TAU); ctx.clip();
        spriteInBox(ctx, l.sprite, tx - r * 0.95, ty - r * 0.9, r * 1.9, r * 1.85, t, { still: true, shadow: false, glyph: 'skull', color: '#e6d8c0', sil: l.locked });
        ctx.restore();
        ctx.beginPath(); ctx.arc(tx, ty, r, 0, TAU); ctx.lineWidth = 2.5; ctx.strokeStyle = on ? '#ffd23f' : '#e6cf96'; ctx.stroke();
        const nx = tx + r + 14, nw = cx + c.w - nx - 12;
        rawText(ctx, l.locked ? '???' : N(l.name), nx, ty - 13, { size: 21, font: 'display', color: INK, maxWidth: nw });
        rawText(ctx, `${l.tab === 'bosses' ? T('Boss') : T('Monster')}  ·  ${chanceText(l.chance)}`, nx, ty + 16, { size: 18, weight: 800, color: l.tab === 'bosses' ? '#a0201a' : INK_SOFT, maxWidth: nw });
        blk.hits[i] = { x: cx, y: cy, w: c.w, h: c.h };
      });
    },
  };
  return blk;
}

// ------------------------------------------------------------------ the page
export function itemPage(id, prof) {
  const d = itemDef(id);
  const rar = itemRarities(id), R = RARITIES[rar[1]];
  const desc = T(d.desc || '');
  const head = {
    k: 'head', h: 330,
    draw(ctx, x, y, w, t) {
      const pw = 320;
      const g = ctx.createRadialGradient(x + pw / 2, y + 160, 10, x + pw / 2, y + 160, 220);
      g.addColorStop(0, rgba(R.color === '#f2efe6' ? '#c8a060' : R.color, 0.42)); g.addColorStop(1, rgba(R.color, 0));
      ctx.fillStyle = 'rgba(70,40,16,0.10)'; roundRect(ctx, x, y, pw, 320, 22); ctx.fill();
      ctx.fillStyle = g; roundRect(ctx, x, y, pw, 320, 22); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = rgba(shade(R.color, -0.4), 0.55); roundRect(ctx, x, y, pw, 320, 22); ctx.stroke();
      if (R.tier >= 2) glow(ctx, x + pw / 2, y + 160, 170, R.glow, 0.2);
      itemTile(ctx, tileOf(id), x + pw / 2 - 110, y + 50, 220, { glowT: t, count: false });
      const rx = x + pw + 30, rw = w - pw - 30;
      fitTitle(ctx, N(d.name), rx, y + 40, 64, rw);
      let px = rx;
      px += pill(ctx, rarLabel(rar), px, y + 104, { size: 21, h: 36, color: rarPill(rar[1]), icon: 'star' }) + 10;
      px += pill(ctx, kindLabel(d), px, y + 104, { size: 21, h: 36, color: '#7a4a22', icon: d.kind === 'equipment' ? 'sword' : d.kind === 'material' ? 'feather' : 'plus' }) + 10;
      if (d.kind === 'consumable' || d.kind === 'material') {
        const tradable = d.kind === 'material' || consumableTradable(id);
        pill(ctx, tradable ? T('Tradable') : T('Account-bound'), px, y + 104, { size: 21, h: 36, color: tradable ? '#2f7a34' : '#6a5a7a', icon: tradable ? 'sun' : 'shield' });
      }
      const ll = layoutRich(ctx, desc, rw, 25, { italic: true });
      drawRich(ctx, ll.slice(0, 5), rx, y + 142, lineH(25), 25, { italic: true, color: INK_SOFT });
    },
  };
  const blocks = [head];
  if (d.kind === 'equipment' && !d.mythic) {   // V10 fixed piece
    blocks.push(H('Stats', 'sword'), equipTable(id));
    blocks.push(NOTE(T('Fixed stats: every copy of this item is exactly the same.')));
    if (d.upgrade && EQUIPMENT[d.upgrade]) blocks.push(NOTE(F('Stronger version: {name} (blue, Lv {lv}).', { name: N(EQUIPMENT[d.upgrade].name), lv: gearLevel(d.upgrade) })));
    if (d.of && EQUIPMENT[d.of]) blocks.push(NOTE(F('The blue version of {name}. Needs a hero of Lv {lv}.', { name: N(EQUIPMENT[d.of].name), lv: gearLevel(d) })));
    blocks.push(H('Classes', 'heart'), { k: 'chips', items: gearClasses(d).filter((c) => CLASSES[c]).map((c) => ({ label: T(CLASSES[c].name), color: CLASSES[c].color, icon: CLASSES[c].glyph })) });
  } else if (d.kind === 'equipment') {
    blocks.push(H('Stats by rarity', 'sword'), equipTable(id));
    if (d.pick) blocks.push(NOTE(F('{n} of the main stats are picked at random.', { n: d.pick })));
    blocks.push(NOTE(T('Mythic pieces roll every stat inside its range and add 3 random bonus lines at 75% strength.')));
    blocks.push(NOTE(F('Needs a hero of Lv {lv}.', { lv: gearLevel(d) })));   // V10.1 Mythic class + level lock
    blocks.push(H('Classes', 'heart'), { k: 'chips', items: gearClasses(d).filter((c) => CLASSES[c]).map((c) => ({ label: T(CLASSES[c].name), color: CLASSES[c].color, icon: CLASSES[c].glyph })) });
    if (d.cls && d.cls.length && d.cls.length < gearClasses(d).length) blocks.push(H('Best for', 'heart'), { k: 'chips', items: d.cls.filter((c) => CLASSES[c]).map((c) => ({ label: T(CLASSES[c].name), color: CLASSES[c].color, icon: CLASSES[c].glyph })) });
  } else {
    const fx = d.kind === 'consumable' ? useLines(d).map((l) => ({ label: T(l.label), cells: [{ text: l.text, v: l.v, k: l.k }] })) : [];
    const info = d.kind === 'consumable' ? useInfo(d).map(([l, v]) => ({ label: l, cells: [typeof v === 'string' ? { text: v, small: true } : v] })) : [];
    if (fx.length || info.length) blocks.push(H('Effect', 'plus'), insetTable(null, fx.concat(info), { right: true, labelShare: 0.4 }));
    const price = [];
    const sp = sellPrice({ id });
    if (sp) price.push({ label: T('Neko buys for'), cells: [{ text: F('{n} Gold Tokens', { n: sp }), color: '#ffd890', small: true }] });
    const mk = keyInfo(id);
    if (mk) price.push({ label: T('Market value'), cells: [{ text: F('about {n} Gold Tokens', { n: mk.value }), color: '#ffd890', small: true }] });
    else if (d.kind === 'consumable') price.push({ label: T('Central Market'), cells: [{ text: T('Cannot be traded'), color: '#ff9a8a', small: true }] });
    if (price.length) blocks.push(H('Value', 'sun'), insetTable(null, price, { right: true, labelShare: 0.4 }));
  }
  const src = sources(id);
  if (src.length) blocks.push(H('Where to get it', 'star'), { k: 'bul', items: src });
  const by = droppedBy(id, prof);
  let lb = null;
  if (by.length) {
    lb = linkBlock(by);
    blocks.push(H('Dropped by', 'skull'), lb, NOTE(d.of ? T('Chances are per won room (Normal, Act 2 and later). Click a monster (or press Confirm) to open its page.')
      : T('Chances are per won room (Normal, Act 1). Click a monster (or press Confirm) to open its page.')));
  }
  const page = new Page(blocks);
  page.drops = lb;
  return page;
}
