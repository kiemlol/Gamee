// Mission modes — the ONE integration point (loaded through src/game/mode_hook.js; docs/ARCH.md "Mission modes").
// Shared files call only these functions, and only through `MODE.api`:
//   run.js   newRun -> prepareRun(game, run)  (decides once per run which modes may roll; nothing when the system is off)
//            generateActMap -> assignModes(run, cols, act)  (turns a few battle/survive/flag/elite nodes into mode nodes)
//   room.js  enter -> setup(world, node)  (swaps in the mode objective)   render -> hud(ctx, world)  (top-centre plate)
//   map.js   drawNodeIcon(...) / drawPanelTag(...)        options.js  optionsPage(game)        main.js  forceMode(...)
// A mode node keeps a normal `type` (= the mode's base type: feathers, gold, loot and blessing routing follow it) plus
// node.mode / reward / rare / modeFeathers (bonus Silver Tokens, read by run.feathersFor). Mode rolls use their own RNG
// stream (run seed + act), so the rest of the map is identical with modes on or off.
import * as CFG from '../../data/config.js';
import { MODE_LIST, MODES, MODE_IDS, MODE_ROLL } from '../../data/modes.js';
import { MAP_COLUMNS } from '../../data/config.js';
import { createRng } from '../../core/math.js';
import { assets } from '../../core/assets.js';
import { text, glow, measure, roundRect } from '../../core/render.js';
import { iconOr } from '../run_ui.js';
import { registerMonsters } from './monsters.js';
import { ICONS } from './icons.js';
import { ModesPage } from './options_page.js';
import LanternEscort from './lantern_escort.js';
import GemGrab from './gem_grab.js';
import ClosingDark from './closing_dark.js';
import HoldHearth from './hold_hearth.js';
import TreasureDig from './treasure_dig.js';
import HeatGauntlet from './heat_gauntlet.js';

export { MODE_LIST, MODES, MODE_IDS, ICONS };
const IMPL = { lantern_escort: LanternEscort, gem_grab: GemGrab, closing_dark: ClosingDark, hold_hearth: HoldHearth, treasure_dig: TreasureDig, heat_gauntlet: HeatGauntlet };

// ------------------------------------------------------------------ switches
/** Master switch: config MODES_ENABLED (code) > ?modes=off|on (tests) > Options (settings.modes). */
export function systemOn(game) {
  if (CFG.MODES_ENABLED === false) return false;
  const p = (game && game.params) || {};
  if (p.modes === 'off' || p.modes === '0' || p.modes === 'false') return false;
  if (p.modes === 'on' || p.modes === '1' || p.modes === 'true') return true;
  const s = game && game.settings;
  return !s || s.modes !== false;
}
/** One mode's switch (data/modes.js `enabled` + Options toggle). */
export function modeOn(game, id) {
  const d = MODES[id];
  if (!d || d.enabled === false || !IMPL[id]) return false;
  const s = game && game.settings;
  return !(s && s.modeOff && s.modeOff[id]);
}

// ------------------------------------------------------------------ run / map
/** Called by newRun before the first map: remembers which modes this run may roll (or a forced ?mission=<id>). */
export function prepareRun(game, run) {
  if (!game || !run) return;
  const P = game.params || {};
  const force = P.mission && MODES[P.mission] && IMPL[P.mission] ? P.mission : null;
  if (!force && !systemOn(game)) return;
  const ids = force ? [force] : MODE_IDS.filter((id) => modeOn(game, id));
  if (!ids.length) return;
  run.modeCfg = { ids, force };
}
function eligible(n, force) {
  if (!n || n.wild || n.mode || !MODE_ROLL.types.includes(n.type)) return false;
  if (n.col >= MAP_COLUMNS - 1) return false;
  return force ? true : n.col >= 1;
}
/** Turn a node into a mode node (keeps id / position / edges). */
export function applyMode(run, n, def, r) {
  n.mode = def.id; n.type = def.base;
  n.title = r.pick(def.titles); n.quest = n.title;
  n.desc = def.desc; n.objective = def.objective;
  n.heading = def.name; n.typeName = def.name;
  n.reward = def.reward; n.rare = !!def.rare; n.modeFeathers = def.bonus || 0;
  return n;
}
/** generateActMap hook: roll up to MODE_ROLL.perAct mode nodes in columns 1..4 (never a whole column). */
export function assignModes(run, cols, act) {
  const cfg = run && run.modeCfg;
  if (!cfg || !Array.isArray(cols)) return;
  const r = createRng((((run.seed >>> 0) ^ 0x4d4f4445) + act * 7919) >>> 0);
  const nodes = [].concat(...cols);
  if (cfg.force) { for (const n of nodes) if (eligible(n, true)) applyMode(run, n, MODES[cfg.force], r); return; }
  const used = run.modeUsed || (run.modeUsed = []);
  const max = MODE_ROLL.perAct[act] != null ? MODE_ROLL.perAct[act] : 2;
  const perCol = {}, actUsed = new Set();
  let made = 0;
  for (const n of r.shuffle(nodes.filter((x) => eligible(x)))) {
    if (made >= max) break;
    if (!r.chance(MODE_ROLL.chance)) continue;
    const colN = (cols[n.col] || []).length;
    if (colN < 2 || (perCol[n.col] || 0) + 1 >= colN) continue;   // the party can always pick a normal room
    const pool = {};
    for (const id of cfg.ids) { const d = MODES[id]; if (!d || (d.minAct || 0) > act || actUsed.has(id)) continue; pool[id] = (d.weight || 1) * (used.includes(id) ? 0.25 : 1); }
    if (!Object.keys(pool).length) break;
    const id = r.weighted(pool);
    applyMode(run, n, MODES[id], r);
    used.push(id); actUsed.add(id); made++; perCol[n.col] = (perCol[n.col] || 0) + 1;
  }
}
/** Debug / tests (?mission=<id> with ?scene=room): make this node a mode room. */
export function forceMode(game, run, node, id) {
  const d = MODES[id];
  if (!d || !IMPL[id] || !node) return false;
  applyMode(run, node, d, createRng(((run && run.seed) || 1) >>> 0));
  return true;
}

// ------------------------------------------------------------------ room
/** room.js enter: replace the stand-in objective World.setup built for the base type with the mode objective. */
export function setup(world, node) {
  const def = node && MODES[node.mode], C = def && IMPL[node.mode];
  if (!C) return null;
  try {
    registerMonsters();
    const obj = new C(world, node, def);
    world.objective = obj;
    world.mode = obj;
    return obj;
  } catch (e) {
    console.warn('[modes] setup failed, playing the base room', e);
    return null;
  }
}
const warned = new Set();
/** room.js render: the mode's HUD plate (after the normal HUD). */
export function hud(ctx, world) {
  const o = world && world.mode;
  if (!o || world.hudHidden || world.objective !== o || (world.letterbox || 0) > 0.3) return;
  ctx.save();
  try { o.hud(ctx, (world.game && world.game.time) || world.time || 0); }
  catch (e) { if (!warned.has(o.mode)) { warned.add(o.mode); console.warn('[modes] hud failed', e); } }
  ctx.restore();
}

// ------------------------------------------------------------------ map
/** map.js node icon. Returns true when it drew (the default icon is skipped). */
export function drawNodeIcon(ctx, n, x, y, R, st, t) {
  const def = MODES[n.mode];
  if (!def) return false;
  const art = 'icons/node_' + def.id;
  const a0 = ctx.globalAlpha;
  if (st && st.done) ctx.globalAlpha = a0 * 0.55;
  if (assets.has(art)) iconOr(ctx, art, 'star', x, y - R * 0.18, R * 0.95);
  else {
    glow(ctx, x, y - R * 0.1, R * 0.9, def.color, 0.25 + 0.1 * Math.sin(t * 3));
    const ic = ICONS[def.id];
    if (ic) ic(ctx, x, y - R * 0.1, R * 0.42, t);
  }
  // little star badge: "special mission"
  const bx = x + R * 0.62, by = y + R * 0.55;
  ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fillStyle = '#120a10'; ctx.fill();
  ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fillStyle = def.color; ctx.fill();
  text(ctx, '!', bx, by + 1, { size: 16, color: '#120a10', sw: 0 });
  ctx.globalAlpha = a0;
  return true;
}
/** map.js quest panel: the mode tag in the illustration's corner (like FLAG CAPTURE / WILD RIFT). */
export function drawPanelTag(ctx, n, bx, by, bw, bh) {
  const def = MODES[n.mode];
  if (!def) return false;
  const lab = def.name.toUpperCase();
  const tw = measure(ctx, lab, 22, 'body', 800) + 58;
  const tx = bx + bw - tw - 12, ty = by + bh - 46;
  ctx.fillStyle = 'rgba(14,8,12,0.82)'; roundRect(ctx, tx, ty, tw, 36, 9); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = def.color; ctx.stroke();
  const ic = ICONS[def.id];
  if (ic) ic(ctx, tx + 22, ty + 18, 11, 0);
  text(ctx, lab, tx + 42, ty + 19, { size: 22, font: 'body', weight: 800, color: '#fff3e6', sw: 0, align: 'left' });
  return true;
}

// ------------------------------------------------------------------ options
export function optionsPage(game) { return new ModesPage(game); }
