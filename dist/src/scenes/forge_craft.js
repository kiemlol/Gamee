// CRAFT tab of Bruno's Blacksmith (user 2026-10-30: "เอาระบบคราฟไอเทม ไปใส่ใน bruno ... ให้เอาของ ผ้าเหลือง ของกิเลนในอนาคตเอาไปเลือกคราฟ
// ไอเทมได้ ออกแบบให้สวยๆทำ ui ใหม่ดีๆ ไม่มีให้วาด ให้ออกแบบมาใช้งานง่าย"). Code-drawn on the forge parchment, no new art:
//   top     set switch (Yellow Turban / Qilin - locked "coming soon") + slot filter pills
//   left    the recipes of the set: icon, name, job, a READY seal when the bag has everything, "Owned xN"
//   right   the picked piece on a glowing anvil: name (+ Thai), slot / job, stat chips, set bonus, then every material with a
//           have / need bar (green = enough, red = short, gold frame = the Zhang boss part) and one big CRAFT button
// The bag = profile.huntBags.<set> (game/qilin_hunt.js loadBag / canCraft / craft); crafted pieces land in huntBags.yt.gear, worn from the
// hero page / inventory like the dropped ones.
import { act } from '../game/acts.js';   // paid actions go through the server
import { text, roundRect, glow, drawSprite, measure } from '../core/render.js';
import { clamp } from '../core/math.js';
import { HUNTS, loadBag, saveBag, canCraft, craft } from '../game/qilin_hunt.js';
import { YT_SET_BONUS } from '../data/yt_items.js';
import { EX_SET_BONUS, EX_MATS } from '../data/exp_items.js';
import { QILIN_SET_BONUS } from '../data/qilin_items.js';
import { pillButton } from './hub_items.js';
import { INK, INK_SOFT } from './screens_ui.js';
import { CRAFT_EXTRA, CRAFT_GEAR, extraRecipes } from '../data/craft_extra.js';   // back-office recipes (Balance Editor Craft tab)
import { itemDef, itemIcon, itemName, OPTION_INFO } from '../data/items.js';
import { countOf, removeId, addItem } from '../game/inventory.js';
import { recipeKnown, setKnown, syncDiscover, isNewRecipe, clearNewRecipe } from '../game/craft_discover.js';   // hidden until a material is held

/** The craftable sets. `open: false` = shown locked ("coming soon") until its hunt reaches the real game. */
export const CRAFT_SETS = [
  { id: 'yt', label: 'Yellow Turban', bonus: YT_SET_BONUS, col: '#e8b020', open: true },
  { id: 'zombie', label: 'Zombie Mine', bonus: EX_SET_BONUS.zombie, col: '#5ad06a', open: true },   // green armour (data/exp_items.js) + back-office recipes
  { id: 'monkey', label: 'Waterfall Cave', bonus: EX_SET_BONUS.monkey, col: '#4ab8ff', open: true },
  { id: 'tiger', label: 'Tiger King', bonus: EX_SET_BONUS.tiger, col: '#e8862a', open: true },   // the tiger event
  { id: 'panda', label: 'Panda Master', bonus: EX_SET_BONUS.panda, col: '#ff9a3a', open: true },   // the panda event (game/panda_event.js)   // rings / charms
  { id: 'qilin', label: 'Qilin', bonus: QILIN_SET_BONUS, col: '#3adfa0', open: false },
];
const SLOTS = ['weapon', 'armor', 'cloak', 'ring', 'accessory', 'gem'];
const SLOT_LABEL = { all: 'All', weapon: 'Weapon', armor: 'Armor', cloak: 'Cloak', ring: 'Ring', accessory: 'Accessory', gem: 'Gem' };
const JOB_LABEL = { ALL: 'Every job', SW: 'Swordsman', SP: 'Spearman', AC: 'Archer', AS: 'Assassin', AD: 'Mage', SH: 'Guardian', MC: 'Mace', BM: 'Bomber', GU: 'Gunner' };
const TIER = { common: { c: '#6a5038', l: 'Common' }, rare: { c: '#2a7ab8', l: 'Rare' }, token: { c: '#b8860b', l: 'Token' }, legend: { c: '#c8501a', l: 'Boss part' } };
const STAT_LABEL = { atk: 'Damage', matk: 'M.Dmg', def: 'Armor', mdef: 'M.Def', hp: 'MaxHP', crit: 'Crit', spd: 'SPD' };
const GOOD = '#2e8a3e', BAD = '#c0392b';

// layout (inside the forge parchment PX 150..1770, PY 50..1000; the forge's material strip sits at y 904)
const LX = 190, LW = 640, TOP = 214, PILL_Y = 268, LY = 318, RH = 72, RG = 8, ROWS = 7;   // left recipe list
const CX = 860, CW = 870, CY = 214, CH = 676;                                            // right card

/** Per-visit state on the forge scene. */
export function craftState(s) { return s.cr || (s.cr = { set: 'yt', slot: 'all', sel: null, scroll: 0, flash: 0, made: null }); }

// ---- recipes: the set's own gear (HUNTS[set].GEAR, id = gear id) + back-office recipes (id 'x:<recipeId>', data/craft_extra.js).
// A back-office recipe takes its materials from the main bag and makes a stack item (main bag) or set gear (its set bag).
const isX = (id) => typeof id === 'string' && id.startsWith('x:');
/** -> {name, th, slot, job, lv, stats, recipe {mat: n}, icon, n} or null */
function recipeOf(set, id) {
  if (isX(id)) {
    const r = CRAFT_EXTRA[id.slice(2)]; if (!r) return null;
    const G = CRAFT_GEAR[r.item], d = G ? G.def : itemDef(r.item) || {};
    return { name: G ? d.name : itemName(r.item), th: d.th || '', slot: G ? d.slot : 'item', job: G ? (Array.isArray(d.jobs) ? d.jobs.map((j) => JOB_LABEL[j] || j).join(' / ') : d.job) : 'ALL', lv: d.lv || 1, stats: G ? d.stats : null, sheetStats: G ? d.sheetStats : null,
      recipe: Object.fromEntries(r.need), icon: G ? G.icon : itemIcon(r.item), n: r.n || 1, item: r.item, gearBag: G ? G.bag : null };
  }
  const U = HUNTS[set], g = U && U.GEAR[id]; if (!g) return null;
  return Object.assign({}, g, { icon: U.icon(id), n: 1 });
}
const matIcon = (set, m) => (HUNTS[set] && HUNTS[set].MATS[m] ? HUNTS[set].icon(m) : itemIcon(m));
const matInfo = (set, m) => (HUNTS[set] && HUNTS[set].MATS[m]) || (EX_MATS[m] && Object.assign({}, EX_MATS[m], { tier: EX_MATS[m].boss ? 'legend' : EX_MATS[m].tier })) || { name: itemName(m), tier: 'common' };
function recipes(st, p) {
  const U = HUNTS[st.set], own = U ? Object.keys(U.GEAR) : [];
  return own.concat(extraRecipes(st.set).map((k) => 'x:' + k)).filter((id) => { const r = recipeOf(st.set, id); return r && (st.slot === 'all' || r.slot === st.slot) && recipeKnown(p, st.set, id); });
}
/** How many the adventurer holds of a material (back-office recipes: the main bag). */
const haveMat = (st, bag, p, id, m) => (isX(id) ? countOf(p, m) : (bag.mats[m] || 0));
function canDo(st, bag, p, id) {
  if (!isX(id)) return canCraft(bag, id, st.set);
  const r = recipeOf(st.set, id), miss = Object.entries(r.recipe).filter(([m, n]) => countOf(p, m) < n).map(([m]) => m);
  return { ok: !miss.length, miss };
}
/** Owned copies of what a recipe makes. */
function ownedOf(st, bag, p, id) {
  if (!isX(id)) return bag.gear[id] || 0;
  const r = recipeOf(st.set, id);
  if (r.gearBag) return (loadBag(r.gearBag, p).gear || {})[r.item] || 0;
  return countOf(p, r.item);
}
export function craftScroll(s, n) { const st = craftState(s); st.scroll = clamp(st.scroll + n, 0, Math.max(0, recipes(st, s.p).length - ROWS)); }
export function craftTick(s, dt) { const st = craftState(s); if (st.flash > 0) st.flash = Math.max(0, st.flash - dt); }

function doCraft(s, id) {
  const st = craftState(s), g = s.game;
  const bag = loadBag(st.set, s.p), c = canDo(st, bag, s.p, id);
  if (!c.ok) { g.audio.sfx('ui_back'); s.note('Not enough materials yet.', '#ff8a6a'); return; }
  act(g, 'forge.craft', { set: st.set, id }, (r) => {
  if (!r.ok) { g.audio.sfx('ui_back'); s.note(r.msg || 'Not enough materials yet.', '#ff8a6a'); return; }
  if (g.persist) g.persist();
  g.audio.sfx('blessing', { vol: 0.6 });
  st.flash = 1; st.made = id;
  s.burst(CX + 190, CY + 170, '#ffd23f', 34); s.burst(CX + 190, CY + 170, '#ff8a2a', 18);
  s.note(recipeOf(st.set, id).name + ' crafted!', '#9dff8a');
  });
}

/** Wrap stat chips: [label, value] pills in a row. -> next y */
function chips(ctx, list, x, y, maxW) {
  let cx = x;
  for (const [k, v] of list) {
    const s = `${k} +${v}`, w = measure(ctx, s, 20, 'body', 900) + 26;
    if (cx + w > x + maxW) { cx = x; y += 40; }
    ctx.fillStyle = '#3a2412'; roundRect(ctx, cx, y, w, 32, 16); ctx.fill();
    text(ctx, s, cx + w / 2, y + 17, { size: 20, font: 'body', weight: 900, color: '#ffe9a0', sw: 0 });
    cx += w + 8;
  }
  return y + 40;
}

/** The whole Craft tab (the forge's left grid is not drawn on this tab). */
export function drawCraft(s, ctx, els) {
  const st = craftState(s), p = s.p, t = s.t, foc = (id) => s.focus === id;
  if (!st.synced) {   // recipes discovered since the last visit: a note + NEW tags; start on a set the adventurer knows
    st.synced = true;
    const nw = syncDiscover(p);
    if (nw.length) { s.note(`สูตรคราฟใหม่ ${nw.length} รายการ! (ป้าย NEW)`, '#9dff8a'); if (s.game.persist) s.game.persist(); }
    if (!setKnown(p, st.set)) { const k = CRAFT_SETS.find((x) => x.open && setKnown(p, x.id)); if (k) st.set = k.id; }
  }
  const SET = CRAFT_SETS.find((x) => x.id === st.set) || CRAFT_SETS[0];
  const bag = HUNTS[SET.id] ? loadBag(SET.id, p) : { mats: {}, gear: {} };   // zombie / monkey: no set bag yet (back-office recipes only)

  // --- set switch
  CRAFT_SETS.forEach((x, i) => {
    const sw = (LW - (CRAFT_SETS.length - 1) * 6) / CRAFT_SETS.length, r = { x: LX + i * (sw + 6), y: TOP, w: sw, h: 44 }, on = x.id === st.set, known = x.open && setKnown(p, x.id);   // 4 sets in the left column (the card starts at CX)
    ctx.fillStyle = on ? '#7a4a24' : 'rgba(90,58,32,0.18)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.lineWidth = foc('cset:' + x.id) ? 4 : 2; ctx.strokeStyle = foc('cset:' + x.id) ? '#ffd23f' : on ? '#2a1406' : 'rgba(42,20,6,0.45)'; ctx.stroke();
    ctx.fillStyle = known ? x.col : '#8a8078'; ctx.beginPath(); ctx.arc(r.x + 16, r.y + 22, 7, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#2a1406'; ctx.stroke();
    text(ctx, known || !x.open ? x.label : '???', r.x + 28, r.y + 23, { maxWidth: r.w - 34, size: 17, font: 'body', weight: 900, color: on ? '#fff3c4' : known ? INK : INK_SOFT, sw: 0, align: 'left' });   // an unknown set: name hidden
    // (a locked set: grey dot + grey name; clicking it says it opens later)
    els.push(Object.assign({ id: 'cset:' + x.id, act: () => {
      if (!x.open) { s.game.audio.sfx('ui_back'); s.note('The Qilin hunt opens later. Bring its parts then!', '#ffd8a0'); return; }
      if (!known) { s.game.audio.sfx('ui_back'); s.note('ยังไม่รู้จักสูตรชุดนี้ · หาวัตถุดิบของชุดนี้ก่อน แล้วสูตรจะปรากฏ', '#ffd8a0'); return; }
      if (st.set !== x.id) { st.set = x.id; st.sel = null; st.scroll = 0; s.game.audio.sfx('ui_card', { vol: 0.5 }); }
    } }, r));
  });

  // --- slot pills
  const ids7 = ['all'].concat(SLOTS), pw = (LW - 6 * 6) / 7;
  ids7.forEach((sl, i) => {
    const r = { x: LX + i * (pw + 6), y: PILL_Y, w: pw, h: 38 }, on = st.slot === sl;
    ctx.fillStyle = on ? '#7a4a24' : 'rgba(90,58,32,0.18)'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.lineWidth = foc('cslot:' + sl) ? 4 : 2; ctx.strokeStyle = foc('cslot:' + sl) ? '#ffd23f' : on ? '#2a1406' : 'rgba(42,20,6,0.45)'; ctx.stroke();
    text(ctx, SLOT_LABEL[sl], r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 16, font: 'body', weight: 800, color: on ? '#fff3c4' : INK, sw: 0, maxWidth: r.w - 10 });
    els.push(Object.assign({ id: 'cslot:' + sl, act: () => { if (st.slot !== sl) { st.slot = sl; st.scroll = 0; s.game.audio.sfx('ui_card', { vol: 0.5 }); } } }, r));
  });

  // --- recipe list
  const list = recipes(st, p);
  if (!st.sel || !list.includes(st.sel)) st.sel = list.find((id) => canDo(st, bag, p, id).ok) || list[0] || null;
  if (!list.length) text(ctx, 'ยังไม่รู้จักสูตร · หาวัตถุดิบก่อน แล้วสูตรจะปรากฏที่นี่', LX + LW / 2, LY + 40, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, maxWidth: LW - 20 });
  st.scroll = clamp(st.scroll, 0, Math.max(0, list.length - ROWS));
  ctx.fillStyle = 'rgba(40,24,12,0.16)'; roundRect(ctx, LX - 10, LY - 8, LW + 20, ROWS * (RH + RG) + 8, 16); ctx.fill();
  list.slice(st.scroll, st.scroll + ROWS).forEach((id, k) => {
    const gi = recipeOf(SET.id, id), y = LY + k * (RH + RG), r = { x: LX, y, w: LW, h: RH }, sel = id === st.sel, f = foc('crec:' + id);
    const c = canDo(st, bag, p, id), have = ownedOf(st, bag, p, id);
    const need = Object.values(gi.recipe).reduce((a, n) => a + n, 0), got = Object.entries(gi.recipe).reduce((a, [m, n]) => a + Math.min(haveMat(st, bag, p, id, m), n), 0);
    if (c.ok) glow(ctx, r.x + 40, y + RH / 2, 52, '#ffd23f', 0.25 + 0.1 * Math.sin(t * 4 + k));
    ctx.fillStyle = sel ? '#fff4d0' : 'rgba(255,248,226,0.55)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.lineWidth = f ? 5 : sel ? 4 : 2; ctx.strokeStyle = f ? '#ffd23f' : sel ? '#7a4a24' : 'rgba(42,20,6,0.35)'; ctx.stroke();
    if (sel) { ctx.fillStyle = '#7a4a24'; roundRect(ctx, r.x, r.y + 8, 8, r.h - 16, 4); ctx.fill(); }
    drawSprite(ctx, gi.icon, r.x + 48, y + RH / 2, { h: 60, ax: 0.5, ay: 0.5 });
    text(ctx, gi.name + (gi.n > 1 ? ' x' + gi.n : ''), r.x + 92, y + 25, { size: 22, font: 'body', weight: 900, color: INK, sw: 0, align: 'left', maxWidth: 330 });
    text(ctx, gi.slot === 'item' ? 'Item' : `${SLOT_LABEL[gi.slot]} · ${JOB_LABEL[gi.job] || gi.job}`, r.x + 92, y + 52, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: 330 });
    // progress / ready seal on the right
    const bx = r.x + LW - 160;
    if (c.ok) {
      ctx.fillStyle = GOOD; roundRect(ctx, bx, y + 16, 146, 40, 20); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#123a1a'; ctx.stroke();
      text(ctx, 'READY', bx + 73, y + 37, { size: 21, font: 'body', weight: 900, color: '#ffffff', sw: 0 });
    } else {
      const fr = need ? got / need : 0;
      ctx.fillStyle = 'rgba(42,20,6,0.2)'; roundRect(ctx, bx, y + 38, 146, 12, 6); ctx.fill();
      ctx.fillStyle = '#c88a3a'; roundRect(ctx, bx, y + 38, Math.max(12, 146 * fr), 12, 6); ctx.fill();
      text(ctx, Math.round(fr * 100) + '% materials', bx + 73, y + 24, { size: 15, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
    }
    if (sel && isNewRecipe(p, SET.id, id)) clearNewRecipe(p, SET.id, id);
    else if (isNewRecipe(p, SET.id, id)) {   // NEW tag until picked
      ctx.fillStyle = '#d8302a'; roundRect(ctx, r.x + 6, y + 4, 48, 22, 11); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff3c4'; ctx.stroke();
      text(ctx, 'NEW', r.x + 30, y + 15, { size: 14, font: 'body', weight: 900, color: '#ffffff', sw: 0 });
    }
    if (have) {
      ctx.fillStyle = '#e8b020'; roundRect(ctx, r.x + 12, y + RH - 26, 40, 22, 11); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#2a1406'; ctx.stroke();
      text(ctx, 'x' + have, r.x + 32, y + RH - 14, { size: 14, font: 'body', weight: 900, color: '#2a1406', sw: 0 });
    }
    els.push(Object.assign({ id: 'crec:' + id, act: () => { if (st.sel !== id) { st.sel = id; s.game.audio.sfx('ui_card', { vol: 0.5 }); } else if (canDo(st, bag, p, id).ok) doCraft(s, id); } }, r));
  });
  if (list.length > ROWS) {   // scroll arrows
    const n0 = st.scroll, n1 = list.length - ROWS - st.scroll;
    text(ctx, (n0 ? n0 + ' more above' : '') + (n0 && n1 ? '   ' : '') + (n1 ? n1 + ' more below - scroll' : ''), LX + LW / 2, LY + ROWS * (RH + RG) + 14, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
  }

  // --- item card
  const id = st.sel, gi = id && recipeOf(SET.id, id); if (!gi) return;
  const c = canDo(st, bag, p, id), have = ownedOf(st, bag, p, id), fl = st.flash;
  ctx.fillStyle = 'rgba(40,24,12,0.16)'; roundRect(ctx, CX, CY, CW, CH, 22); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(42,20,6,0.35)'; ctx.stroke();
  // anvil disc with the piece
  const ax = CX + 150, ay = CY + 150;
  glow(ctx, ax, ay, 150 + 40 * fl, c.ok || fl ? '#ffd23f' : '#ffb070', 0.35 + 0.5 * fl);
  ctx.fillStyle = '#3a2412'; ctx.beginPath(); ctx.arc(ax, ay, 104, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = c.ok ? '#ffd23f' : '#c88a3a'; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,216,140,0.35)'; ctx.beginPath(); ctx.arc(ax, ay, 90, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {   // little turning sparks around the disc
    const a = t * 0.8 + i * Math.PI / 4; ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff9a3a';
    ctx.beginPath(); ctx.arc(ax + Math.cos(a) * 116, ay + Math.sin(a) * 116, c.ok ? 4 : 2.5, 0, Math.PI * 2); ctx.fill();
  }
  const bob = Math.sin(t * 2.2) * 5, sc = 1 + 0.25 * fl;
  drawSprite(ctx, gi.icon, ax, ay + bob, { h: 150 * sc, ax: 0.5, ay: 0.5 });
  // name, tags, stats, set bonus
  const tx = CX + 290, tw = CW - 320;
  text(ctx, gi.name, tx, CY + 50, { size: 34, font: 'body', weight: 900, color: INK, sw: 0, align: 'left', maxWidth: tw });
  text(ctx, gi.th || '', tx, CY + 86, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: tw });
  let tg = tx;
  for (const [s1, col] of (gi.slot === 'item' ? [['Item' + (gi.n > 1 ? ' x' + gi.n : ''), '#7a4a24'], have ? ['Owned x' + have, '#b8860b'] : null] : [[SLOT_LABEL[gi.slot], '#7a4a24'], [JOB_LABEL[gi.job] || gi.job, '#5a6a8a'], ['Lv ' + (gi.lv || 1), '#6a5038'], have ? ['Owned x' + have, '#b8860b'] : null]).filter(Boolean)) {
    const w = measure(ctx, s1, 17, 'body', 900) + 24;
    ctx.fillStyle = col; roundRect(ctx, tg, CY + 108, w, 30, 15); ctx.fill();
    text(ctx, s1, tg + w / 2, CY + 124, { size: 17, font: 'body', weight: 900, color: '#fff8e0', sw: 0 });
    tg += w + 8;
  }
  const st8 = Object.entries(gi.stats || {}).map(([k, v]) => [STAT_LABEL[k] || k, k === 'crit' ? Math.round(v * 100) + '%' : v]).concat(Object.entries(gi.sheetStats || {}).map(([k, v]) => [k, OPTION_INFO[k] && OPTION_INFO[k].pct ? v + '%' : v]));
  let yy = chips(ctx, st8, tx, CY + 152, tw);
  const bon = SET.bonus.map((b) => `${b.n}: ${b.text}`).join('   ');
  if (bon && gi.slot !== 'item') text(ctx, SET.label + ' Set bonus', tx, yy + 12, { size: 17, font: 'body', weight: 900, color: '#8a5a20', sw: 0, align: 'left' });
  text(ctx, bon, tx, yy + 38, { size: 16, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: tw });

  // materials (2 columns)
  const my = CY + 312, mats = Object.entries(gi.recipe), mw = (CW - 60) / 2, mh = 70;
  ctx.strokeStyle = 'rgba(42,20,6,0.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(CX + 24, my - 16); ctx.lineTo(CX + CW - 24, my - 16); ctx.stroke();
  text(ctx, 'Materials', CX + 30, my + 4, { size: 20, font: 'body', weight: 900, color: INK, sw: 0, align: 'left' });
  text(ctx, c.ok ? 'Everything is ready!' : `${c.miss.length} still short`, CX + CW - 30, my + 4, { size: 18, font: 'body', weight: 900, color: c.ok ? GOOD : BAD, sw: 0, align: 'right' });
  mats.forEach(([m, n], i) => {
    const M = matInfo(SET.id, m), hv = haveMat(st, bag, p, id, m), ok = hv >= n, x = CX + 24 + (i % 2) * (mw + 12), y = my + 26 + Math.floor(i / 2) * (mh + 8);
    const boss = M.tier === 'legend';
    ctx.fillStyle = ok ? 'rgba(46,138,62,0.13)' : 'rgba(192,57,43,0.10)'; roundRect(ctx, x, y, mw, mh, 14); ctx.fill();
    ctx.lineWidth = boss ? 3 : 2; ctx.strokeStyle = boss ? '#d89a2a' : ok ? 'rgba(46,138,62,0.6)' : 'rgba(192,57,43,0.5)'; ctx.stroke();
    if (boss && hv) glow(ctx, x + 36, y + mh / 2, 40, '#ffd23f', 0.3 + 0.12 * Math.sin(t * 3 + i));
    ctx.save(); ctx.globalAlpha = hv ? 1 : 0.45; drawSprite(ctx, matIcon(SET.id, m), x + 36, y + mh / 2, { h: 54, ax: 0.5, ay: 0.5 }); ctx.restore();
    text(ctx, M.name || m, x + 72, y + 22, { size: 18, font: 'body', weight: 900, color: INK, sw: 0, align: 'left', maxWidth: mw - 180 });
    const T = TIER[M.tier] || TIER.common;
    text(ctx, M.boss ? 'Boss part' : T.l, x + 72, y + 47, { size: 14, font: 'body', weight: 800, color: T.c, sw: 0, align: 'left' });
    // have / need + bar
    text(ctx, `${hv}/${n}`, x + mw - 16, y + 24, { size: 22, font: 'body', weight: 900, color: ok ? GOOD : BAD, sw: 0, align: 'right' });
    const bw = 92, bx = x + mw - 16 - bw;
    ctx.fillStyle = 'rgba(42,20,6,0.18)'; roundRect(ctx, bx, y + 44, bw, 10, 5); ctx.fill();
    ctx.fillStyle = ok ? GOOD : '#d86a3a'; roundRect(ctx, bx, y + 44, Math.max(10, bw * Math.min(1, hv / n)), 10, 5); ctx.fill();
  });

  // CRAFT button
  const br = { x: CX + CW / 2 - 170, y: CY + CH - 92, w: 340, h: 72 };
  if (c.ok) glow(ctx, br.x + br.w / 2, br.y + br.h / 2, 210, '#ffd23f', 0.25 + 0.12 * Math.sin(t * 5));
  pillButton(ctx, c.ok ? 'CRAFT' : 'Need materials', br.x, br.y, br.w, br.h, { sel: foc('craftgo'), disabled: !c.ok, color: '#c8641a', size: 32 });
  els.push(Object.assign({ id: 'craftgo', act: () => doCraft(s, id) }, br));
  if (fl > 0) {   // "CRAFTED!" stamp over the anvil
    const k = clamp(fl * 1.4, 0, 1), sz = 1 + (1 - k) * 0.4;
    ctx.save(); ctx.globalAlpha *= k; ctx.translate(ax, ay - 120); ctx.rotate(-0.08); ctx.scale(sz, sz);
    text(ctx, 'CRAFTED!', 0, 0, { size: 44, font: 'display', color: '#ffe23a', stroke: '#1a0d06', sw: 7 });
    ctx.restore();
  }
}
