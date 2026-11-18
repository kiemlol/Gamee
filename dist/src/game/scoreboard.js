// Combat scoreboard counters (TAB overlay in rooms = scenes/scoreboard.js, results screen). docs/ARCH.md "Combat scoreboard (TAB)".
// Every hero actor (kind 'player': party heroes incl. CPU allies, V3 summons, V2.1 yellow-flag spirits) scores into two
// flat records of numbers: this room + the whole run. Hooks are plain field increments on records cached on the actor
// (no per-hit allocation):
//   combat.js  dealDamage -> scoreHit, handleZeroHp -> scoreKill / scoreDown, heal -> scoreHeal
//   player.js  fire -> scoreCast (skill / ult), revive -> scoreRevive
//   altar.js   capture progress / light restore -> scoreLight, capture done -> scoreFlag
// Where the records live ("holder"): party hero -> its run slot (run.players[i].sb run, .sbRoom room), summon ->
// its run.summons[i] entry, spirit -> run.sbSpirits[] ({heroId, spirit}). A holder's room record is zeroed the first
// time it is touched in a new World (holder.sbW = world id); roomScore() returns ZERO_SCORE for a stale one.
// Record fields: dmg (to monsters) = phys + magic, elite (to elites / bosses), kills, taken, heal (to other heroes),
// selfHeal, downs, revives (given), flags (captures taken part in), light (flag light points: capture progress x100
// split between the capturers + light pulled back up), skills, ults (casts), crit (highest critical hit).
import { input } from '../core/input.js';

export const SCORE_FIELDS = ['dmg', 'phys', 'magic', 'elite', 'kills', 'taken', 'heal', 'selfHeal', 'downs', 'revives', 'flags', 'light', 'skills', 'ults', 'crit'];
export function newScore() {
  return { dmg: 0, phys: 0, magic: 0, elite: 0, kills: 0, taken: 0, heal: 0, selfHeal: 0, downs: 0, revives: 0, flags: 0, light: 0, skills: 0, ults: 0, crit: 0 };
}
export const ZERO_SCORE = Object.freeze(newScore());

let SEQ = 0;
/** Stable numeric id of a World (room). */
export function worldId(w) { return w ? (w._sbId || (w._sbId = ++SEQ)) : 0; }

function stamp(h, w) {
  if (!h.sb) h.sb = newScore();
  if (!h.sbRoom) h.sbRoom = newScore();
  const id = worldId(w);
  if (h.sbW !== id) { const r = h.sbRoom; for (const k in r) r[k] = 0; h.sbW = id; }
}

function spiritHolder(w, e) {
  const run = w && w.run, id = e.hero && e.hero.id;
  const list = run ? (run.sbSpirits || (run.sbSpirits = [])) : w ? (w._sbSpirits || (w._sbSpirits = [])) : null;
  if (!list) return null;
  for (let i = 0; i < list.length; i++) if (list[i].heroId === id) return list[i];
  const h = { heroId: id, spirit: true };
  list.push(h);
  return h;
}

/** Score holder of an actor (a hero, or anything whose `owner` is a hero); null for monsters / props. Cached. */
export function holderOf(e) {
  if (!e) return null;
  if (e.kind !== 'player') { const o = e.owner; return o && o !== e && o.kind === 'player' ? holderOf(o) : null; }
  let h = e._sbH;
  if (h !== undefined) return h;
  const w = e.world || null;
  h = e.isSummon && e.entry ? e.entry : e.isSpirit ? spiritHolder(w, e) : (e.slotData || null);
  if (h) {
    stamp(h, w);
    if (e.isSpirit && w) { const L = w._sbAllies || (w._sbAllies = []); if (L.indexOf(h) < 0) L.push(h); }
  }
  e._sbH = h;
  return h;
}

// ------------------------------------------------------------------ hooks (hot paths: increments only)
/** combat.dealDamage: `dmg` actually dealt by src to tgt (after DEF / shields). */
export function scoreHit(src, tgt, dmg, crit, opts) {
  if (tgt.kind === 'player') {
    const ht = holderOf(tgt);
    if (ht) { ht.sbRoom.taken += dmg; ht.sb.taken += dmg; }
    return;   // friendly fire / self damage never counts as damage dealt
  }
  if (!src || tgt.kind !== 'enemy') return;
  const h = holderOf(src);
  if (!h) return;
  const R = h.sbRoom, U = h.sb;
  R.dmg += dmg; U.dmg += dmg;
  if (opts && opts.dmgType === 'magic') { R.magic += dmg; U.magic += dmg; } else { R.phys += dmg; U.phys += dmg; }
  if (tgt.boss || tgt.elite) { R.elite += dmg; U.elite += dmg; }
  if (crit && !(opts && opts.isDot)) { if (dmg > R.crit) R.crit = dmg; if (dmg > U.crit) U.crit = dmg; }
}
/** combat.handleZeroHp: a monster died, src got the kill. */
export function scoreKill(src) { const h = holderOf(src); if (h) { h.sbRoom.kills++; h.sb.kills++; } }
/** combat.handleZeroHp: a hero (party, summon or spirit) fell. */
export function scoreDown(p) { const h = holderOf(p); if (h) { h.sbRoom.downs++; h.sb.downs++; } }
/** combat.heal: `amt` HP actually restored to tgt by owner (heals on other heroes = heal, on itself = selfHeal). */
export function scoreHeal(owner, tgt, amt) {
  if (!owner || !tgt || tgt.kind !== 'player') return;
  const h = holderOf(owner);
  if (!h) return;
  if (tgt === owner || holderOf(tgt) === h) { h.sbRoom.selfHeal += amt; h.sb.selfHeal += amt; }
  else { h.sbRoom.heal += amt; h.sb.heal += amt; }
}
/** player.revive: `by` lifted a downed ally. */
export function scoreRevive(by) { const h = holderOf(by); if (h) { h.sbRoom.revives++; h.sb.revives++; } }
/** player.fire: a skill / ult went off. */
export function scoreCast(p, slot) {
  if (slot !== 'skill' && slot !== 'ult') return;
  const h = holderOf(p);
  if (!h) return;
  if (slot === 'ult') { h.sbRoom.ults++; h.sb.ults++; } else { h.sbRoom.skills++; h.sb.skills++; }
}
/** altar.js: flag capture finished with p capturing. */
export function scoreFlag(p) { const h = holderOf(p); if (h) { h.sbRoom.flags++; h.sb.flags++; } }
/** altar.js: p added `pts` flag light (capture progress x 100 / capturers, or light pulled back up). */
export function scoreLight(p, pts) { if (!(pts > 0)) return; const h = holderOf(p); if (h) { h.sbRoom.light += pts; h.sb.light += pts; } }

// ------------------------------------------------------------------ reading
/** Room record of a holder for World w (ZERO_SCORE when it scored nothing there yet). */
export function roomScore(h, w) { return h && h.sbRoom && h.sbW === worldId(w) ? h.sbRoom : ZERO_SCORE; }
/** Run record of a holder. */
export function runScore(h) { return (h && h.sb) || ZERO_SCORE; }
/** Seconds of this room so far (pause excluded). */
export function roomTime(w) {
  const rs = w && w.roomScene;
  return rs && rs.roomT != null ? rs.roomT : w ? w.time || 0 : 0;
}
/** Seconds inside rooms this run, the current room included. */
export function runTime(run, w) {
  let t = (run && run.roomTime) || 0;
  const rs = w && w.roomScene;
  if (w && !(rs && rs.logged)) t += roomTime(w);
  return t;
}

/**
 * Scoreboard rows for a scope ('room' | 'run'): party slots first (OUT heroes included), then summons, then spirits.
 * Row {kind 'hero'|'summon'|'spirit', heroId, colorIdx, isBot, dev, slot, holder, actor (live hero or null),
 *  level, out, downed, rec}. world may be null (results screen: run scope only).
 */
export function scoreRows(run, world, scope) {
  const rows = [];
  if (!run && !world) return rows;
  const room = scope === 'room' && !!world;
  const findActor = (pred) => {
    if (!world) return null;
    for (const L of [world.players, world.allies, world.outHeroes || []]) for (const a of L) if (pred(a)) return a;
    return null;
  };
  if (world) for (const a of world.allies || []) holderOf(a);   // allies that have not scored yet still get a row
  const slots = (run && run.players) || (world ? world.players.map((p) => p.slotData).filter(Boolean) : []);
  slots.forEach((sl, i) => {
    if (!sl) return;
    const actor = findActor((a) => a.slotData === sl);
    if (actor) holderOf(actor);
    rows.push({
      kind: 'hero', heroId: sl.heroId, colorIdx: sl.colorIdx != null ? sl.colorIdx : i, isBot: !!sl.isBot, dev: sl.dev, slot: sl, holder: sl,
      actor, level: lvlOf(actor, sl), out: !!(sl.out || (actor && actor.out)), downed: !!(actor && actor.downed && !actor.out),
      rec: room ? roomScore(sl, world) : runScore(sl),
    });
  });
  const allyRow = (h, kind) => {
    const actor = findActor((a) => a._sbH === h);
    return { kind, heroId: h.heroId, colorIdx: -1, isBot: true, dev: null, slot: null, holder: h, actor, level: lvlOf(actor, h),
      out: !!h.out, downed: !!(actor && actor.dead), rec: room ? roomScore(h, world) : runScore(h) };
  };
  if (room) {
    const L = world._sbAllies || [];
    for (const h of L) if (!h.spirit) rows.push(allyRow(h, 'summon'));
    for (const h of L) if (h.spirit) rows.push(allyRow(h, 'spirit'));
  } else {
    for (const e of (run && run.summons) || []) if (e && e.sb) rows.push(allyRow(e, 'summon'));
    for (const h of (run && run.sbSpirits) || (world && world._sbSpirits) || []) if (h.sb) rows.push(allyRow(h, 'spirit'));
  }
  return rows;
}
function lvlOf(actor, h) {
  if (actor && actor.heroLevel) return actor.heroLevel;
  const b = h && h.build;
  return (b && b.level) || 1;
}

// ------------------------------------------------------------------ open key (room scene)
// Keyboard: TAB (press opens; hold > 0.3 s and release = peek, a quick tap keeps it open). Gamepad: a quick tap of
// Back / View (released within 0.45 s without a D-pad press, so Back + D-pad emotes still work).
const PADS = [0, 1, 2, 3].map(() => ({ down: false, n: 0, dpad: false }));
function padBtn(gp, k) { const b = gp && gp.buttons && gp.buttons[k]; return !!(b && (b.pressed || b.value > 0.5)); }
/** Room scene, once per update: opens the scoreboard overlay when its key was used. Returns true when it opened. */
export function scoreboardKey(game) {
  if (!game || !game.scenes || !game.scenes.scoreboard || input.textFocus) return false;
  if (input.pressedKey('Tab')) { game.pushOverlay('scoreboard', { hold: 'Tab' }); return true; }
  for (let i = 0; i < 4; i++) {
    const gp = input.pads && input.pads[i], st = PADS[i];
    if (!gp) { st.down = false; continue; }
    const back = padBtn(gp, 8), dp = padBtn(gp, 12) || padBtn(gp, 13) || padBtn(gp, 14) || padBtn(gp, 15);
    if (back) {
      if (!st.down) { st.down = true; st.n = 0; st.dpad = false; }
      st.n++; if (dp) st.dpad = true;
    } else if (st.down) {
      st.down = false;
      if (!st.dpad && st.n <= 27) { game.pushOverlay('scoreboard', { pad: i }); return true; }
    }
  }
  return false;
}
/** Overlay closed: a Back still held must not reopen it on release. */
export function scoreboardClosed() { for (const st of PADS) { st.down = true; st.dpad = true; } }
