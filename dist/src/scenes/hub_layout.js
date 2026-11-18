// Adventurers' Camp layout (logical 1920x1080 screen = hub world): walkable area, props, stations, seats, hub times,
// plus procedural stand-ins for camp props whose art has not landed yet. Used by src/scenes/hub.js.
import { drawJinli } from './hub_premium.js';
import { assets } from '../core/assets.js';
import { drawSprite, drawShadow, glow, roundRect, rgba, shade } from '../core/render.js';
import { MAP_BOARD, WREN, EXP_STATION, drawWren } from './hub_expedition.js';
import { SMITH, SMITH_STATION, SMITH_BRAZIER, drawSmith } from './hub_smith.js';
import { BOOK_PILE, MISA_POS, MYBOOK_STATION, drawBookPile, drawMisa } from './hub_mybook.js';   // MyBook book pile + Misa
import { PIP_POS, FASHION_STATION, drawPip } from './hub_fashion.js';   // COSTUMES: Pip the Stylist (Fashion Shop)
// (SMITH_STATION / MYBOOK_STATION / FASHION_STATION / EXP_STATION are imported for setLayout below)

export const FIRE = { x: 960, y: 600 };
/** How far above FIRE.y the flame of the campfire sprite sits (flame overlay, sparks and glow are drawn there). */
export const FLAME_DY = 44;
export const WALK = { cx: 960, cy: 668, rx: 850, ry: 292 };      // walkable ellipse (y 376..960)
export const DUMMY = { x: 1318, y: 838, h: 190, r: 30 };

/** Props: id (props/<id>), x, y (feet), h (draw height), r (collision radius, 0 = walk-through), station, light. */
export const PROPS = [
  { id: 'adventurer_tent', x: 392, y: 470, h: 314, r: 114, station: 'tent' },   // yurt art (2026-10-30), 5% smaller than the old 330 (user: "เล็กลง 5% พอ")
  // (MyBook, user 2026-10-20: the notice board (Leaderboard) and the crates pile + yellow flag (Inventory) were removed from
  // the camp - Leaderboard (B) and Inventory (I) stay on the bottom bar; the crates' spot is now the MyBook book pile)
  // V4: shrine + green / yellow flags moved in from the painted edge (stream / rocks / shore in most camp themes)
  // (V8.1: the Shrine was removed from the camp - the Shrine stays on the bottom bar, key G; Explore took its spot)
  { id: 'npc_jinli', x: 1650, y: 790, h: 190, r: 26, station: 'jinli', draw: drawJinli },   // Jinli the fish seller stands where the Adventure signpost was (user 2026-11-04), GO! GO! opens the War Map
  { id: 'book_pile', x: BOOK_PILE.x, y: BOOK_PILE.y, h: BOOK_PILE.h, r: BOOK_PILE.r, station: 'mybook', draw: drawBookPile },
  { id: 'npc_misa', x: MISA_POS.x, y: MISA_POS.y, h: 150, r: MISA_POS.r, draw: drawMisa },   // Misa the bookkeeper (hub_mybook.js)
  { id: 'npc_pip', x: PIP_POS.x, y: PIP_POS.y, h: 300, r: PIP_POS.r, station: 'fashion', draw: drawPip },   // (h 300: the E prompt + F pill sit above his speech bubble)   // COSTUMES: Pip the Stylist, Fashion Shop (hub_fashion.js)
  // (camp UI v2, user 2026-10-19: the top-left lamp post between the tent and Neko's cart (x 694) was removed with its light)
  // (user 2026-10-21: Pip's backdrop = the Tailor's Tent (pick #3 of docs/fashion_npc/backdrops/sheet.png), just behind his feet
  // (y 16 px above -> drawn behind him); r 70 keeps heroes out of the tent body, his stand point FASHION_STATION stays reachable)
  { id: 'fashion_tent', x: PIP_POS.x - 14, y: PIP_POS.y - 16, h: 210, r: 70, draw: drawPipShop },   // Pip's shop = pick 5 of docs/pip_shop_placed.png when its art exists (2026-10-30)
  // (user 2026-10-21 "เพิ่ม ตะเกียงที่เต็นท์": a lantern hangs from the tent's left beam end (props/tent_lantern = the lamp post's
  // lantern) and lights the spot the removed lamp post used to light. Feet y 1 px below the tent -> drawn right after it, before
  // Pip; r 0 (it hangs). The light / lamp halo sit on the lantern body: x + 30, y - h * lamp (hub.js lighting pass).
  { id: 'tent_lantern', x: PIP_POS.x - 112, y: PIP_POS.y - 15, h: 100, r: 0, lamp: 1.03, light: { r: 230, color: '#ffc870', intensity: 0.85, flicker: 0.12 }, draw: drawTentLantern },
  // (user 2026-10-21: the top-right lamp post (x 1236) + blue flag (x 1350) next to Pip were removed, and the green flag (x 262))
  // Blacksmith Bruno + his anvil took the bottom-left lantern post's spot (station 'smith', key U, scenes/forge.js)
  // (2026-10-21 user: the smithy weapon rack at Bruno's left was removed again - too big; Bruno keeps x 480)
  // (user 2026-10-21: small coal brazier behind Bruno, peeking out on his left; glowing coals = a small warm light)
  { id: 'smith_brazier', x: SMITH_BRAZIER.x, y: SMITH_BRAZIER.y, h: SMITH_BRAZIER.h, r: SMITH_BRAZIER.r, light: { r: 150, color: '#ff9a4a', intensity: 0.7, flicker: 0.2 } },
  { id: 'blacksmith', x: SMITH.x, y: SMITH.y, h: SMITH.h, r: SMITH.r, station: 'smith', draw: drawSmith },
  { id: 'lantern_post', x: 1532, y: 946, h: 240, r: 16, light: { r: 260, color: '#ffc870', intensity: 0.9, flicker: 0.12 }, lamp: 0.86 },
  // V4: Neko's shop stall, top centre (Neko paces in front of it; V4.1 moved up, its feet y 304 sit above the walk ellipse)
  { id: 'shop_stall', x: 960, y: 268, h: 250, r: 92, station: 'shop' },   // V4.1 / V8.1: moved up toward the top edge (y 304 -> 268)
  // Central Market: Penny's trading post, top left next to Neko's shop (Penny idles at its left side; station 'market', key M; hub_market.js)
  // (V8.1: Penny's market stall was removed - the Central Market opens from the 'Market' pill under Camp Theme, key M)
  // Explore (expeditions): map table (station 'expedition', key X) + Margaret the scout beside it, left side (old shrine spot) (hub_expedition.js)
  // (user 2026-10-21: the map table was removed; Margaret's map pinboard easel behind her is the Explore station prop now)
  { id: 'margaret_map_board', x: MAP_BOARD.x, y: MAP_BOARD.y, h: MAP_BOARD.h, r: MAP_BOARD.r, station: 'expedition' },
  { id: 'expedition_scout', x: WREN.x, y: WREN.y, h: WREN.h, r: 16, draw: drawWren },
  // Training Arena station anchor = the wooden dummy (drawn by drawDummy; this entry only places the prompt / highlight)
  { id: 'training_arena', x: DUMMY.x, y: DUMMY.y, h: DUMMY.h + 70, r: 0, draw: () => {} },
  // camp UI v2: campfire station anchor (station 'fire' -> PVP; the fire itself is drawn by drawCampfire)
  { id: 'campfire_anchor', x: FIRE.x, y: FIRE.y + 20, h: 190, r: 0, draw: () => {} },
  // (user 2026-10-21: the Story Board + Chief Alder left the camp - Story is the bottom-bar button next to ADVENTURE (key K);
  // Chief Alder's friendship opens from Town Bonds (P))
];
export const STALL_IDX = PROPS.findIndex((p) => p.id === 'shop_stall');
/** Interaction points (where the hero stands) + labels. */
export const STATIONS = {
  // camp UI v2: the tent opens the CAMP THEME picker (Heroes = bottom bar button / key H)
  tent: { x: 470, y: 560, label: 'Camp Theme', icon: 'shield', key: 'T', propIdx: PROPS.findIndex((p) => p.id === 'adventurer_tent') },
  jinli: { x: 1578, y: 830, label: 'Premium', icon: 'star', key: 'E', propIdx: PROPS.findIndex((p) => p.id === 'npc_jinli') },
  // MyBook (key L): the book pile + Misa -> scenes/mybook.js (hub_mybook.js)
  mybook: Object.assign({}, MYBOOK_STATION, { propIdx: PROPS.findIndex((p) => p.id === 'book_pile') }),
  // COSTUMES (key R): Pip the Stylist up-left of the book pile -> scenes/fashion.js (hub_fashion.js)
  fashion: Object.assign({}, FASHION_STATION, { propIdx: PROPS.findIndex((p) => p.id === 'npc_pip') }),
  shop: { x: 960, y: 400, label: 'Shop', icon: 'star', key: 'N', propIdx: PROPS.findIndex((p) => p.id === 'shop_stall') },
  // Training Arena: interact at the wooden dummy (key Y) -> practice room with no cooldowns (game/training.js)
  arena: { x: DUMMY.x, y: DUMMY.y + 70, label: 'Training Arena', icon: 'sword', key: 'Z', propIdx: PROPS.findIndex((p) => p.id === 'training_arena') },
  expedition: Object.assign({}, EXP_STATION, { propIdx: PROPS.findIndex((p) => p.id === 'margaret_map_board') }),
  smith: Object.assign({}, SMITH_STATION, { propIdx: PROPS.findIndex((p) => p.id === 'blacksmith') }),
  // camp UI v2: E at the campfire -> PVP lobby (scene 'pvplobby'; "coming online soon" toast while it is not registered)
  fire: { x: FIRE.x, y: FIRE.y + 110, label: 'PVP', icon: 'sword', key: 'E', propIdx: PROPS.findIndex((p) => p.id === 'campfire_anchor') },
};
/** Fire spots where NPCs STAND facing the fire to warm up (V3: no sitting/squash pose; the log benches were removed). */
export const SEATS = [
  { x: 776, y: 556, face: 1 }, { x: 790, y: 664, face: 1 },
  { x: 1144, y: 556, face: -1 }, { x: 1130, y: 664, face: -1 },
  { x: 872, y: 494, face: 1 }, { x: 1050, y: 494, face: -1 },
];
export const ENTRY = { x: 1640, y: 880 };   // where a returning party walks in

/** Hub times of day (random on entering): ambient darkness + colour, firefly count, sky icon. */
export const HUB_TIMES = {
  // phase = data/config DAYNIGHT phase whose colour grade the camp uses (lighting.beginGrade); ambient/color = V1 fallback
  evening: { name: 'Evening', phase: 'dusk', gradeMul: 1.7, icon: 'icons/time_dusk', ambient: 0.34, color: '#2a1440', tint: '#ff9a5c', tintA: 0, fireflies: 26, music: 'calm' },
  night: { name: 'Night', phase: 'night', gradeMul: 1.55, icon: 'icons/time_night', ambient: 0.52, color: '#0a1234', tint: '#3a4a9a', tintA: 0, fireflies: 44, music: 'calm' },
  morning: { name: 'Morning', phase: 'dawn', gradeMul: 0.6, icon: 'icons/time_day', ambient: 0.06, color: '#4a3048', tint: '#ffe0b0', tintA: 0.05, fireflies: 0, music: 'title' },
  // V4 bright camp themes: no grade at all (hub.js skips the lighting pass)
  day: { name: 'Day', phase: 'day', bright: true, icon: 'icons/time_day', ambient: 0, color: '#ffffff', tint: '#fff4d8', tintA: 0, fireflies: 0, music: 'calm' },
};
/** V4: apply a theme's optional walkable-ellipse override (src/data/hub_themes.js `walk`); null = the default. */
const WALK0 = Object.assign({}, WALK);
export function setWalk(w) { Object.assign(WALK, WALK0, w || {}); }

// ------------------------------------------------------------------ per-theme layout (MyTeam Warlords Sakura camp)
// A theme can carry `layout` (src/data/hub_themes.js): {ax, bx} squeezes every camp x into x' = ax + bx * x (the Sakura
// castle painting has walls + a moat on the right, so the camp lives in its plaza); fire / dummy = {sprite, h} art
// swaps (LOOK). Every position object the camp and its NPC modules share is moved in place and restored on the next theme.
export const LOOK = { fire: null, dummy: null };
let laidOut = null;   // [[obj, x0], ...] originals
function layoutObjects() {
  const set = new Set([FIRE, DUMMY, ENTRY, ...PROPS, ...Object.values(STATIONS), ...SEATS,
    BOOK_PILE, MISA_POS, MYBOOK_STATION, PIP_POS, FASHION_STATION, SMITH, SMITH_STATION, SMITH_BRAZIER, WREN, MAP_BOARD, EXP_STATION]);
  return [...set];
}
export function setLayout(L) {
  if (!laidOut) laidOut = layoutObjects().map((o) => [o, o.x, o.y]);
  for (const [o, x0, y0] of laidOut) { o.x = x0; o.y = y0; }
  LOOK.fire = (L && L.fire) || null; LOOK.dummy = (L && L.dummy) || null;
  if (!L || L.bx == null) return;
  for (const [o, x0] of laidOut) o.x = Math.round(L.ax + L.bx * x0);
  // hand-placed spots after the squeeze: props {propId: {x, y}}, stations {stationId: {x, y}}
  for (const [id, pos] of Object.entries(L.props || {})) { const p = PROPS.find((q) => q.id === id); if (p) Object.assign(p, pos); }
  for (const [id, pos] of Object.entries(L.stations || {})) if (STATIONS[id]) Object.assign(STATIONS[id], pos);
  // whole NPC corners moved by a theme (user 2026-10-30: Misa + her book stall moved to the left of Margaret's board):
  // spots {misa, pile, mybook} move the shared position objects too (talk distance, bubble, hit box use them)
  const S0 = L.spots || {};
  if (S0.misa) { Object.assign(MISA_POS, S0.misa); const p = PROPS.find((q) => q.id === 'npc_misa'); if (p) Object.assign(p, S0.misa); }
  if (S0.pile) { Object.assign(BOOK_PILE, S0.pile); const p = PROPS.find((q) => q.id === 'book_pile'); if (p) Object.assign(p, S0.pile); }
  if (S0.mybook) { Object.assign(MYBOOK_STATION, S0.mybook); if (STATIONS.mybook) Object.assign(STATIONS.mybook, S0.mybook); }
  if (S0.margaret) {   // Margaret + her map board + her talk spot shift together (user 2026-10-30: "ขยับ margaret มาทางขวานิดหน่อย")
    const dx = S0.margaret.dx || 0, dy = S0.margaret.dy || 0;
    for (const o of [WREN, MAP_BOARD, EXP_STATION]) { o.x += dx; o.y += dy; }
    for (const id of ['expedition_scout', 'margaret_map_board']) { const p = PROPS.find((q) => q.id === id); if (p) { p.x += dx; p.y += dy; } }
    if (STATIONS.expedition) { STATIONS.expedition.x += dx; STATIONS.expedition.y += dy; }
  }
  if (S0.pip) {   // Pip + his tent + its lantern + his talk spot move together (user 2026-10-30: "ย้าย pip ไปข้าง เนโกะ")
    const dx = S0.pip.x - PIP_POS.x, dy = S0.pip.y - PIP_POS.y;
    for (const id of ['npc_pip', 'fashion_tent', 'tent_lantern']) { const p = PROPS.find((q) => q.id === id); if (p) { p.x += dx; p.y += dy; } }
    Object.assign(PIP_POS, S0.pip);
    FASHION_STATION.x += dx; FASHION_STATION.y += dy;
    for (let k = 0; k < 40 && !inWalk(FASHION_STATION.x, FASHION_STATION.y, 24); k++) FASHION_STATION.y += 5;   // the talk spot stays on walkable ground
    if (STATIONS.fashion) { STATIONS.fashion.x = FASHION_STATION.x; STATIONS.fashion.y = FASHION_STATION.y; }
  }
}

export function inWalk(x, y, margin = 0) {
  const dx = (x - WALK.cx) / (WALK.rx - margin), dy = (y - WALK.cy) / (WALK.ry - margin);
  return dx * dx + dy * dy <= 1;
}
/** Keep an actor inside the walkable ellipse and out of solid props / the fire / the dummy. */
export function clampWalk(a, r = 22) {
  const dx = (a.x - WALK.cx) / (WALK.rx - r), dy = (a.y - WALK.cy) / (WALK.ry - r * 0.5);
  const d = Math.hypot(dx, dy);
  if (d > 1) { a.x = WALK.cx + (dx / d) * (WALK.rx - r); a.y = WALK.cy + (dy / d) * (WALK.ry - r * 0.5); }
  pushOut(a, FIRE.x, FIRE.y, 62 + r);
  pushOut(a, DUMMY.x, DUMMY.y, DUMMY.r + r);
  for (const p of PROPS) if (p.r > 0) pushOut(a, p.x, p.y - p.r * 0.15, p.r * 0.75 + r);
}
function pushOut(a, x, y, rr) {
  const dx = a.x - x, dy = (a.y - y) * 1.6, d = Math.hypot(dx, dy);
  if (d >= rr || d < 0.001) return;
  const k = rr / d;
  a.x = x + dx * k; a.y = y + (dy * k) / 1.6;
}
export function randomPoint(rand = Math.random) {
  for (let i = 0; i < 30; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * 0.88;
    const x = WALK.cx + Math.cos(a) * WALK.rx * d, y = WALK.cy + Math.sin(a) * WALK.ry * d;
    const o = { x, y };
    clampWalk(o);
    if (Math.hypot(o.x - FIRE.x, o.y - FIRE.y) > 120) return o;
  }
  return { x: WALK.cx + 300, y: WALK.cy + 120 };
}

// ------------------------------------------------------------------ prop drawing (art or procedural stand-ins)
const STANDIN = { adventurer_tent: 'props/goblin_tent', shrine: null, lantern_post: null, shop_stall: null };

/** Draw a camp prop (sprite if the art exists). Waving flags are sliced so the cloth sways. */
export function drawProp(ctx, p, t) {
  if (p.draw) { p.draw(ctx, p, t); return; }   // animated prop (expedition scout Margaret)
  const id = 'props/' + p.id;
  drawShadow(ctx, p.x, p.y, Math.max(26, (p.r || 20) * 1.1), Math.max(9, (p.r || 20) * 0.36), p.log ? 0.3 : 0.35);
  if (assets.has(id)) {
    if (p.wave) drawWaving(ctx, id, p.x, p.y, p.h, t + p.x * 0.01);
    else drawSprite(ctx, id, p.x, p.y, { h: p.h, flip: !!p.flip });
    return;
  }
  const alt = STANDIN[p.id];
  if (alt && assets.has(alt)) { drawSprite(ctx, alt, p.x, p.y, { h: p.h * 0.9, flip: !!p.flip }); return; }
  drawStandin(ctx, p, t);
}

const SLICES = 14;
function drawWaving(ctx, id, x, y, h, t) {
  const img = assets.img(id);
  const iw = img.width || 1, ih = img.height || 1, k = h / ih, w = iw * k;
  const x0 = x - w / 2, y0 = y - h;
  const split = 0.62;                       // the lower part (pole base) stays still
  ctx.drawImage(img, 0, ih * split, iw, ih * (1 - split), x0, y0 + h * split, w, h * (1 - split));
  const sw = iw / SLICES;
  for (let i = 0; i < SLICES; i++) {
    const f = i / (SLICES - 1);
    const dy = Math.sin(t * 3.2 - i * 0.55) * 7 * f;
    ctx.drawImage(img, i * sw, 0, sw + 0.6, ih * split + 1, x0 + i * sw * k, y0 + dy, sw * k + 0.8, h * split + 1);
  }
}

const FLAG_COL = { flag_red: '#e0483a', flag_blue: '#3f8fe0', flag_green: '#4ec46a', flag_yellow: '#f2c43a', flag_neutral: '#9a948a' };
/** Simple painted stand-ins (visible until the Codex art lands). */
function drawStandin(ctx, p, t) {
  const { x, y, h } = p;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const ol = '#1a0d06';
  switch (p.id) {
    case 'signpost': {
      ctx.fillStyle = '#6a4224'; ctx.strokeStyle = ol; ctx.lineWidth = 5;
      ctx.fillRect(x - 8, y - h, 16, h); ctx.strokeRect(x - 8, y - h, 16, h);
      const plank = (py, dir, col) => {
        ctx.fillStyle = col; ctx.beginPath();
        ctx.moveTo(x - 50 * dir, py - 18); ctx.lineTo(x + 60 * dir, py - 18); ctx.lineTo(x + 84 * dir, py); ctx.lineTo(x + 60 * dir, py + 18); ctx.lineTo(x - 50 * dir, py + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
      };
      plank(y - h * 0.82, 1, '#a0703c'); plank(y - h * 0.58, -1, '#8a5c30');
      break;
    }
    case 'bench_log': {
      const w = h * 2.6;
      ctx.fillStyle = '#6a4224'; ctx.strokeStyle = ol; ctx.lineWidth = 5;
      roundRect(ctx, x - w / 2, y - h * 0.62, w, h * 0.62, h * 0.3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c89a5a'; ctx.beginPath(); ctx.ellipse(x + w / 2 - h * 0.18, y - h * 0.31, h * 0.2, h * 0.29, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(30,15,5,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - w * 0.4, y - h * 0.4); ctx.lineTo(x + w * 0.2, y - h * 0.42); ctx.stroke();
      break;
    }
    case 'lantern_post': {
      ctx.fillStyle = '#3a2a20'; ctx.strokeStyle = ol; ctx.lineWidth = 4;
      ctx.fillRect(x - 6, y - h, 12, h); ctx.strokeRect(x - 6, y - h, 12, h);
      ctx.fillRect(x - 6, y - h, 44, 8);
      const lx = x + 34, ly = y - h + 40;
      glow(ctx, lx, ly, 70, '#ffc870', 0.6 + Math.sin(t * 8) * 0.05);
      ctx.fillStyle = '#ffd890'; roundRect(ctx, lx - 13, ly - 20, 26, 36, 6); ctx.fill(); ctx.stroke();
      break;
    }
    case 'shop_stall': {
      // placeholder market cart: counter, striped awning, cat sign, goods
      const w = h * 1.05, top = y - h;
      ctx.fillStyle = '#7a4a24'; ctx.strokeStyle = ol; ctx.lineWidth = 5;
      for (const px of [x - w * 0.42, x + w * 0.42]) { ctx.fillRect(px - 8, top + h * 0.22, 16, h * 0.78); ctx.strokeRect(px - 8, top + h * 0.22, 16, h * 0.78); }
      ctx.fillStyle = '#9a6234'; roundRect(ctx, x - w * 0.48, y - h * 0.42, w * 0.96, h * 0.36, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#efe2c4'; ctx.fillRect(x - w * 0.4, y - h * 0.34, w * 0.8, h * 0.12); ctx.strokeRect(x - w * 0.4, y - h * 0.34, w * 0.8, h * 0.12);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#fff0d8' : '#d8402e';
        ctx.beginPath(); ctx.moveTo(x - w * 0.55 + i * w * 0.183, top + h * 0.08); ctx.lineTo(x - w * 0.55 + (i + 1) * w * 0.183, top + h * 0.08);
        ctx.lineTo(x - w * 0.55 + (i + 1) * w * 0.183, top + h * 0.3); ctx.quadraticCurveTo(x - w * 0.55 + (i + 0.5) * w * 0.183, top + h * 0.36, x - w * 0.55 + i * w * 0.183, top + h * 0.3);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      const goods = ['#5ad0ff', '#7fe07f', '#ff9ac0', '#ffd23f'];
      goods.forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x - w * 0.3 + i * w * 0.2, y - h * 0.48, h * 0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
      // cat face sign
      const sx = x + w * 0.58, sy = top + h * 0.34;
      ctx.fillStyle = '#c89a5a'; ctx.beginPath(); ctx.arc(sx, sy, h * 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx + s2 * h * 0.04, sy - h * 0.08); ctx.lineTo(sx + s2 * h * 0.09, sy - h * 0.15); ctx.lineTo(sx + s2 * h * 0.1, sy - h * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      break;
    }
    case 'shrine': {
      ctx.fillStyle = '#8a8a94'; ctx.strokeStyle = ol; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x - 48, y); ctx.lineTo(x - 34, y - h * 0.62); ctx.lineTo(x + 34, y - h * 0.62); ctx.lineTo(x + 48, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6a6a78'; ctx.fillRect(x - 60, y - 22, 120, 22); ctx.strokeRect(x - 60, y - 22, 120, 22);
      const cy = y - h * 0.78 + Math.sin(t * 2) * 6;
      glow(ctx, x, cy, 110, '#a8e0ff', 0.55);
      ctx.fillStyle = '#bfefff'; ctx.beginPath(); ctx.moveTo(x, cy - 34); ctx.lineTo(x + 20, cy); ctx.lineTo(x, cy + 34); ctx.lineTo(x - 20, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    default: {
      if (p.id.startsWith('flag_')) {
        const col = FLAG_COL[p.id] || '#aaa';
        ctx.fillStyle = '#5a5a60'; ctx.strokeStyle = ol; ctx.lineWidth = 4;
        roundRect(ctx, x - 26, y - 22, 52, 22, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#4a3020'; ctx.fillRect(x - 5, y - h, 10, h - 18); ctx.strokeRect(x - 5, y - h, 10, h - 18);
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + 5, y - h + 8);
        for (let i = 0; i <= 6; i++) ctx.lineTo(x + 5 + i * 16, y - h + 8 + Math.sin(t * 3.2 - i * 0.7) * 6 * (i / 6));
        for (let i = 6; i >= 0; i--) ctx.lineTo(x + 5 + i * 16, y - h + 78 + Math.sin(t * 3.2 - i * 0.7) * 6 * (i / 6) - (i === 6 ? 14 : 0));
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = shade(col, 0.4); ctx.fillRect(x + 12, y - h + 18, 60, 6);
      } else {
        ctx.fillStyle = '#5a3a20'; ctx.strokeStyle = ol; ctx.lineWidth = 5;
        roundRect(ctx, x - h * 0.4, y - h * 0.8, h * 0.8, h * 0.8, 10); ctx.fill(); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** The Tailor's Tent lantern (user 2026-10-21): hangs from the tent's left beam end at (x + 30, y - 137), sways a little. */
/** Pip's tailor shop (user 2026-10-30 pick 5: a folding screen with robes + hats, a table of scissors / threads, a needle sign),
 *  standing a little up-right of him so he stands in front of it; the old Tailor's Tent when the art is missing. */
function drawPipShop(ctx, p, t) {
  if (assets.has('props/pip_shop/shop_5')) { drawShadow(ctx, p.x + 40, p.y - 6, 120, 22, 0.3); drawSprite(ctx, 'props/pip_shop/shop_5', p.x + 40, p.y - 4, { h: 190, raw: true }); return; }
  drawSprite(ctx, 'props/' + p.id, p.x, p.y, { h: p.h });
}
function drawTentLantern(ctx, p, t) {
  if (assets.has('props/pip_shop/shop_5')) return;   // the new shop has its own lanterns
  const hx = p.x + 30, hy = p.y - 137;
  if (assets.has('props/tent_lantern')) drawSprite(ctx, 'props/tent_lantern', hx, hy, { h: 56, ay: 0, rot: Math.sin(t * 1.7 + 0.6) * 0.05 });
  else { ctx.save(); ctx.fillStyle = '#ffd890'; ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = 3; roundRect(ctx, hx - 10, hy + 18, 20, 30, 5); ctx.fill(); ctx.stroke(); ctx.restore(); }
}

/** Training dummy (art or stand-in); wob = wobble angle. */
export function drawDummy(ctx, t, wob, flash) {
  const { x, y } = DUMMY, look = LOOK.dummy && assets.has(LOOK.dummy.sprite) ? LOOK.dummy : null;
  const h = look ? look.h : DUMMY.h, sprite = look ? look.sprite : 'props/training_dummy';
  drawShadow(ctx, x, y, 40, 13, 0.4);
  if (assets.has(sprite)) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(wob);
    drawSprite(ctx, sprite, 0, 0, { h, flash });
    ctx.restore();
    return;
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(wob);
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = 5;
  ctx.fillStyle = '#5a3a20'; ctx.fillRect(-7, -h * 0.55, 14, h * 0.55); ctx.strokeRect(-7, -h * 0.55, 14, h * 0.55);
  ctx.fillStyle = flash > 0 ? '#fff6d8' : '#d8b060';
  roundRect(ctx, -34, -h * 0.82, 68, h * 0.42, 18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = flash > 0 ? '#fff6d8' : '#c8a050';
  ctx.fillRect(-60, -h * 0.74, 120, 16); ctx.strokeRect(-60, -h * 0.74, 120, 16);
  ctx.beginPath(); ctx.arc(0, -h * 0.9, 26, 0, Math.PI * 2); ctx.fillStyle = flash > 0 ? '#fff6d8' : '#e0c070'; ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#c2361c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, -h * 0.62, 12, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -h * 0.62, 3, 0, Math.PI * 2); ctx.fillStyle = '#c2361c'; ctx.fill();
  ctx.restore();
}

/** Animated campfire: sprite (or stones + logs) with a flickering flame body. */
export function drawCampfire(ctx, t) {
  const { x, y } = FIRE;
  // theme bonfire art (Sakura camp: props/camp_bonfire, lit in the painting itself) - no extra flame tongues
  if (LOOK.fire && assets.has(LOOK.fire.sprite)) {
    drawShadow(ctx, x, y + 10, 70, 20, 0.35);
    drawSprite(ctx, LOOK.fire.sprite, x, y + 20, { h: LOOK.fire.h, sy: 1 + Math.sin(t * 9) * 0.01 });
    return;
  }
  drawShadow(ctx, x, y, 80, 24, 0.4);
  if (assets.has('props/campfire')) drawSprite(ctx, 'props/campfire', x, y + 18, { h: 150, sy: 1 + Math.sin(t * 11) * 0.025, sx: 1 + Math.sin(t * 7.3) * 0.02 });
  else {
    ctx.save(); ctx.fillStyle = '#6a6a74'; ctx.strokeStyle = '#1a0d06'; ctx.lineWidth = 4;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 58, y + Math.sin(a) * 20, 16, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  // living flame tongues on top (additive), lifted onto the sprite's flame
  const fy = y - FLAME_DY;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const ph = t * (6 + i * 1.3) + i * 2.1;
    const fx = x + (i - 2) * 14 + Math.sin(ph) * 5, fh = 70 + Math.sin(ph * 1.7) * 18 - Math.abs(i - 2) * 12;
    ctx.fillStyle = rgba(i % 2 ? '#ff7a2a' : '#ffb347', 0.5);
    ctx.beginPath(); ctx.moveTo(fx - 16, fy - 6); ctx.quadraticCurveTo(fx - 12, fy - fh * 0.5, fx + Math.sin(ph * 2) * 8, fy - fh);
    ctx.quadraticCurveTo(fx + 12, fy - fh * 0.5, fx + 16, fy - 6); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,240,180,0.55)';
  ctx.beginPath(); ctx.ellipse(x, fy - 22, 20, 30 + Math.sin(t * 13) * 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
