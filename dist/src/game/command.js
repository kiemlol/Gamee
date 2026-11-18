// BATTLE COMMANDS (user 2026-10-22, formation prototype): the player leads the army with four orders.
//   F1 ปกป้องผู้นำ (protect) - every general gathers around the commander and does not wander off; melee fight only
//                         foes that come close, ranged heroes keep shooting / casting from beside the commander
//   F4 ตั้งรับ (guard)   - shield wall: the physical (melee) heroes stand shoulder to shoulder in one straight line facing
//                         the enemy like a Viking shield wall; each keeps its own spot, hits what comes into reach and
//                         walks back to its spot; ranged heroes hold a second line behind the wall
//   F2 จัดแถว (line up)  - a battle line where the order was given: archers / mages / gunners behind, every other class
//                         in front facing the enemy; nobody escorts the commander any more
//   F3 บุกโจมตี (charge) - everybody attacks: go for the nearest foe, no line discipline
// Only our side (blue) obeys. The commander = the human hero, else the first hero of the team (all-CPU formation).
// bot.js asks commandGoal() before the room objective's botGoal; the HUD buttons are drawn by drawCommandBar().
import { input } from '../core/input.js';
import { text, glow, roundRect } from '../core/render.js';
import { assets } from '../core/assets.js';
import { drawIcon, cached } from './hud_util.js';

export const COMMANDS = [
  { id: 'protect', key: 'F1', th: 'ปกป้องผู้นำ', en: 'Protect', say: 'ปกป้องผู้นำ! รวมพลรอบข้า!', color: '#c08aff', icon: 'icons/cmd_protect' },
  { id: 'line', key: 'F2', th: 'จัดแถว', en: 'Line up', say: 'จัดแถว! ธนูกับเวทถอยหลัง!', color: '#ffc94a', icon: 'icons/cmd_line' },
  { id: 'charge', key: 'F3', th: 'บุกโจมตี', en: 'Charge', say: 'บุก! โจมตีให้หมด!', color: '#ff5a4a', icon: 'icons/cmd_charge' },
  { id: 'guard', key: 'F4', th: 'ตั้งรับ', en: 'Shield wall', say: 'ตั้งโล่! อย่าถอย!', color: '#4aa8ff', icon: 'icons/cmd_guard' },
];
const BYID = Object.fromEntries(COMMANDS.map((c) => [c.id, c]));
const GUARD_R = 230;     // generals stay within this of the commander
const GUARD_FIGHT = 340; // melee only chase foes this close to the commander

const ours = (p) => p && !p._side && p.team !== 'red';
// PvP (2026-10-29: "f1-f4 ใน pvp ใช้ไม่ได้แก้ด้วย"): each side has its own order - blue = world.command, red = world.commandRed
// (given through the lockstep input frames, game/pvp.js), so both armies obey their own player
const sideOf = (p) => (p && p._side === 'red' ? 'red' : 'blue');
const keyOf = (side) => (side === 'red' ? 'commandRed' : 'command');
function teamOf(world, side) {
  if (side === 'red') return ((world._battle && world._battle.red) || []).filter((p) => p && p._side === 'red');
  return ((world.objective && world.objective.blueSide) || world.players || []).filter(ours);
}
function foesOf(world, side) {
  const red = (world._battle && world._battle.red) || [];
  return side === 'red' ? teamOf(world, 'blue') : (world.enemies || []).concat(red);
}
const ranged = (p) => p && p.hero && p.hero.attackType !== 'melee';
const alive = (p) => p && !p.dead && !p.out && !p.downed;

/** Our commander: the human hero, else the first living hero of our side. */
export function commander(world, side = 'blue') {
  const L0 = teamOf(world, side);
  return L0.find((p) => alive(p) && !p.isBot) || L0.find((p) => alive(p)) || null;
}

/** Give an order (id or null = none). The commander shouts it; a ring + sound mark it. */
export function giveCommand(world, id, side = 'blue') {
  const c = BYID[id];
  if (!c) { world[keyOf(side)] = null; return; }
  const lead = commander(world, side);
  const cmd = { id, t: world.time || 0, x: lead ? lead.x : 0, y: lead ? lead.y : 0, dir: 1 };
  // the line faces the enemy: direction from our centre to theirs (x only, the arena is side-on)
  const mine = teamOf(world, side).filter(alive);
  const foes = foesOf(world, side).filter((e) => e && !e.dead && !e._killed && !e.out);
  if (mine.length) { cmd.x = mine.reduce((s, p) => s + p.x, 0) / mine.length; cmd.y = mine.reduce((s, p) => s + p.y, 0) / mine.length; }
  if (foes.length) cmd.dir = foes.reduce((s, e) => s + e.x, 0) / foes.length >= cmd.x ? 1 : -1;
  if (id === 'protect' && lead) { cmd.x = lead.x; cmd.y = lead.y; }
  if (id === 'guard') {   // shield wall: fixed spots handed out now (melee top -> bottom in one line, ranged behind)
    const bots = mine.filter((p) => p.isBot);   // the player's own hero keeps its freedom
    const mel = bots.filter((p) => !ranged(p)).sort((a, b) => a.y - b.y), rng = bots.filter(ranged).sort((a, b) => a.y - b.y);
    const b = world.arena && world.arena.bounds, wx = cmd.x + cmd.dir * 60;
    const put = (L0, x, step) => L0.forEach((p, k) => {
      let y = cmd.y + (k - (L0.length - 1) / 2) * step;
      if (b) y = Math.max(b.y + 50, Math.min(b.y + b.h - 50, y));
      cmd.spots.set(p, { x, y });
    });
    cmd.spots = new Map();
    put(mel, wx, 78); put(rng, wx - cmd.dir * 170, 110);
  }
  world[keyOf(side)] = cmd;
  if (lead) {
    try { lead.say(c.say, 2.2, true); } catch (e) { /* no speech bubble */ }
    if (world.fx && world.fx.ring) world.fx.ring(lead.x, lead.y, 30, id === 'protect' ? GUARD_R : 300, c.color, 0.8, 10);
  }
  if (world.game && world.game.audio) world.game.audio.sfx(id === 'charge' ? 'level_up' : 'ui_confirm', { vol: 0.6 });
}

/** Read F1 .. F4 (not while the debug overlay owns them). */
export function updateCommands(world) {
  const g = world.game;
  if (g && g.debug && g.debug.on) return;
  for (const c of COMMANDS) if (input.pressedKey(c.key)) giveCommand(world, c.id);
  const m = input.mouse;   // click a button on the HUD bar
  if (m && (input.clickStep || input._mouseHit) && m.inside !== false) {
    const hit = commandRects().find((r) => m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h);
    if (hit) giveCommand(world, hit.id);
  }
}

/**
 * bot.js hook. Returns undefined = no order for this hero (room objective / normal play decides),
 * null = obey by fighting normally (skip the room objective's line discipline), or a goal {x, y, stop}.
 */
export function commandGoal(world, p, target, dTarget) {
  // archer platforms: hold the spot and shoot (only F3 charge sends them out)
  const tw = world.towerSpots && world.towerSpots.get(p);
  if (tw && !(world.command && world.command.id === 'charge') && !p.dead && !p.downed) {
    return { x: tw.x, y: tw.y, stop: 16 };   // always a goal: they stand still up there (bot.js still aims + shoots)
  }
  const side = sideOf(p), cmd = world[keyOf(side)];
  if (!cmd || (side === 'blue' && !ours(p))) return undefined;
  if (cmd.id === 'charge') {
    // everybody attacks: walk at the nearest foe when it is out of reach
    if (target && dTarget > 520) return { x: target.x, y: target.y, stop: 80 };
    return null;
  }
  if (cmd.id === 'guard') {
    const sp = cmd.spots && cmd.spots.get(p);
    if (!sp) return null;   // joined after the order (summon): fight normally
    const d = Math.hypot(p.x - sp.x, p.y - sp.y);
    if (!ranged(p)) {
      // hold the wall: hit whatever is in reach from the spot; drifted -> walk back (still swinging on the way)
      if (d < 26 && target && dTarget < 170) return null;
      return d > 10 ? { x: sp.x, y: sp.y, stop: 8 } : (target && dTarget < 170 ? null : { x: sp.x, y: sp.y, stop: 8 });
    }
    return d > 40 ? { x: sp.x, y: sp.y, stop: 12 } : null;   // ranged: shoot / cast from the second line
  }
  if (cmd.id === 'protect') {
    const lead = commander(world, side);
    const ax = lead && !lead.isBot ? lead.x : cmd.x, ay = lead && !lead.isBot ? lead.y : cmd.y;
    if (p === lead && lead.isBot) {   // a CPU commander holds the spot too
      if (target && Math.hypot(target.x - ax, target.y - ay) < GUARD_FIGHT) return null;
      return Math.hypot(p.x - ax, p.y - ay) > 40 ? { x: ax, y: ay, stop: 20 } : null;
    }
    const d = Math.hypot(p.x - ax, p.y - ay);
    const slot = (p.slot || 0) * 2.1, ring = ranged(p) ? 90 : 150;
    const home = { x: ax + Math.cos(slot) * ring, y: ay + Math.sin(slot) * ring * 0.6, stop: 24 };
    if (d > (ranged(p) ? GUARD_R * 0.6 : GUARD_R)) return home;   // ranged stay tight beside the commander
    // melee: only foes that came near the commander; ranged: shoot from where they stand (null = normal fight)
    if (!ranged(p) && target && Math.hypot(target.x - ax, target.y - ay) > GUARD_FIGHT) return home;
    return null;
  }
  if (cmd.id === 'line') {
    const mine = teamOf(world, side).filter(alive);
    const back = ranged(p), row = mine.filter((q) => ranged(q) === back);
    const k = Math.max(0, row.indexOf(p)), n = Math.max(1, row.length);
    const gx = cmd.x + cmd.dir * (back ? -170 : 110);
    const gy = cmd.y + (k - (n - 1) / 2) * Math.min(130, 520 / n);
    // front line: hit foes that reach the line; back line: hold and shoot
    if (!back && target && Math.abs(target.x - gx) < 260 && Math.abs(target.y - gy) < 260) return null;
    if (Math.hypot(p.x - gx, p.y - gy) > 30) return { x: gx, y: gy, stop: 14 };
    return back || !target ? { x: gx, y: gy, stop: 14 } : null;
  }
  return undefined;
}

// ------------------------------------------------------------------ HUD: three buttons in the top-left corner
const BTN = 92, GAPB = 14, X0 = 22, Y0 = 22;
export function commandRects() { return COMMANDS.map((c, i) => ({ id: c.id, x: X0 + i * (BTN + GAPB), y: Y0, w: BTN, h: BTN })); }

function glyph(ctx, id, cx, cy, s, col) {   // drawn fallback when the icon art is missing
  ctx.save(); ctx.translate(cx, cy); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = '#120a12'; ctx.fillStyle = col; ctx.lineWidth = 4;
  if (id === 'guard') {   // shield
    ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.85, -s * 0.6); ctx.lineTo(s * 0.7, s * 0.4); ctx.lineTo(0, s); ctx.lineTo(-s * 0.7, s * 0.4); ctx.lineTo(-s * 0.85, -s * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (id === 'line') {   // two rows of pips
    for (const [y, n] of [[-s * 0.45, 3], [s * 0.45, 3]]) for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc((i - 1) * s * 0.7, y, s * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  } else {   // crossed swords
    for (const a of [-0.8, 0.8]) { ctx.save(); ctx.rotate(a); ctx.fillRect(-s * 0.12, -s, s * 0.24, s * 1.6); ctx.strokeRect(-s * 0.12, -s, s * 0.24, s * 1.6); ctx.restore(); }
  }
  ctx.restore();
}

function btnFace(ctx, c, on, hov, X, Y) {
    roundRect(ctx, X - 4, Y - 4, BTN + 8, BTN + 8, 16); ctx.fillStyle = '#120a12'; ctx.fill();
    roundRect(ctx, X, Y, BTN, BTN, 12); ctx.fillStyle = on ? 'rgba(60,40,20,0.95)' : hov ? 'rgba(40,30,44,0.92)' : 'rgba(22,16,30,0.85)'; ctx.fill();
    if (assets.has(c.icon)) {
      const img = assets.img(c.icon), k = (BTN - 10) / Math.max(img.width, img.height);
      ctx.save(); roundRect(ctx, X, Y, BTN, BTN, 12); ctx.clip();
      ctx.drawImage(img, X + (BTN - img.width * k) / 2, Y + (BTN - img.height * k) / 2, img.width * k, img.height * k); ctx.restore();
    } else glyph(ctx, c.id, X + BTN / 2, Y + BTN / 2 - 4, 26, c.color);
    if (!on) { roundRect(ctx, X, Y, BTN, BTN, 12); ctx.fillStyle = 'rgba(10,6,16,0.25)'; ctx.fill(); }
    roundRect(ctx, X, Y, BTN, BTN, 12); ctx.lineWidth = on ? 4 : 2.5; ctx.strokeStyle = on ? c.color : 'rgba(232,220,192,0.55)'; ctx.stroke();
    // key badge (top-left) + Thai label under the button
    roundRect(ctx, X - 8, Y - 8, 40, 26, 8); ctx.fillStyle = on ? c.color : '#e8dcc0'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#120a12'; ctx.stroke();
    text(ctx, c.key, X + 12, Y + 5.5, { size: 17, font: 'body', weight: 900, color: '#1a1020', sw: 0 });
    text(ctx, c.th, X + BTN / 2, Y + BTN + 20, { size: 21, font: 'body', weight: 800, color: on ? c.color : '#f3ead8', sw: 5, maxWidth: BTN + 10 });
}
export function drawCommandBar(ctx, world, T) {
  const pv = world.run && world.run.training && world.run.training.pvp, vc = world[keyOf(pv && pv.view === 'red' ? 'red' : 'blue')];   // PvP: the viewer's own side
  const cur = vc && vc.id, m = input.mouse;
  for (const r of commandRects()) {
    const c = BYID[r.id], on = cur === r.id, hov = m && m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h;
    ctx.save();
    if (on) glow(ctx, r.x + BTN / 2, r.y + BTN / 2, BTN * 0.9 + 6 * Math.sin(T * 5), c.color, 0.55);
    // baked once per button state (2026-11-07 phone perf: ~12 rounded paths + a clip per button per frame)
    const ready = assets.ready ? (assets.ready(c.icon) ? 1 : 0) : (assets.has(c.icon) ? 1 : 0), P = 12, S2 = 2;   // ready: a lazy icon still loading must not be baked blank
    const face = cached('cmdbtn|' + c.id + '|' + (on ? 1 : 0) + (hov ? 1 : 0) + ready, (BTN + 2 * P + 20) * S2, (BTN + 2 * P + 30) * S2, (g) => { g.scale(S2, S2); btnFace(g, c, on, hov, P, P); });
    if (face) ctx.drawImage(face, r.x - P, r.y - P, BTN + 2 * P + 20, BTN + 2 * P + 30);
    else btnFace(ctx, c, on, hov, r.x, r.y);
    ctx.restore();
  }
}
