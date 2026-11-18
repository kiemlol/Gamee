// BOT BATTLE — Training Arena test mode (game/training.js launchTraining(game, hero, {battle: 1|4|8})): BLUE = the
// player's hero + (N-1) CPU heroes (run.players, the normal party), RED = N CPU heroes. Picks are random from the whole
// hero roster (HERO_ORDER: the 16 adventure heroes + the 18 Explore hero NPCs, unlocked or not), never twice in a match.
// Bots run on level-1 guest builds; the player's hero keeps its real build. Last team standing wins; nobody revives
// (every hero starts on its last life: the first fall is OUT). No rewards: the room never completes (no feathers / loot /
// EXP / quests / run stats), the end menu offers Rematch / Back to Arena / Leave.
//
// How the red team works without a second copy of the combat code: every hero ability, bot brain, projectile and AoE is
// written from the party's point of view (hit world.enemies, heal / buff world.players + world.allies). Red heroes are
// real Player objects (team 'red') living in world.enemies, so the blue side sees them as foes. Whenever something of
// the red side runs (a red hero's update / render, a projectile, effect or telegraph callback it created) the world is
// temporarily seen from the red side (runAs): world.players = red heroes, world.allies = red summons, world.enemies =
// the blue side. Projectiles / effects / telegraphs created while seen from red are tagged (_side 'red', team 'red') and
// keep that point of view for their whole life. dealDamage's same-team guard (source.team === target.team) blocks any
// friendly fire on both sides.
import { isJobHero } from '../data/jobs.js';   // main jobs: one per adventurer, never a random / collectible hero
import { HEROES, HERO_ORDER } from '../data/heroes.js';
import { RUN_LIVES, Player, overheadLift, drawLeader } from './player.js';
import { Objective, registerObjective } from './objectives.js';
import { updateHeroAuras } from './abilities_v51.js';
import { input } from '../core/input.js';
import { COMBAT } from '../data/config.js';
import { W, H } from '../core/engine.js';
import { text, bar, roundRect, glow, rgba } from '../core/render.js';
import { L } from '../core/i18n.js';
import { installStats, pollDeaths, drawTables, drawLiveBoard } from './battle_board.js';
import { spawnCompanions } from './companion.js';
import { SummonAlly } from './spirit.js';   // PvP teams bring their summons (user 2026-10-20)
import { partyColor } from '../data/config.js';
import { playerTag } from '../core/ui.js';
import { updateCommands } from './command.js';
import { Gate } from './gate.js';
import { drawStyledBar, unitBarState } from './hud_hpbar.js';

export const BATTLE_SIZES = [1, 4, 8];
export const TEAM_COL = { blue: '#4aa8ff', red: '#ff4d5a' };
/** FORMATION line buffs (user 2026-10-22): front DEF +10%, middle ATK +10%, back CRIT +10. Labels: hud_skillbar.js. */
import { LINE_BUFF } from '../data/config.js';
export { LINE_BUFF };   // fixed line buffs (data/config.js)
/** HP bar colours (user 2026-10-20: "หลอดเลือดเรา ให้เป็นสีปกติไม่ต้อง น้ำเงิน ส่วนศัตรูสีแดง"): the viewer's own side keeps
 *  the normal adventure party colours (H1..H8 tags, party-coloured bars, teal SUMMON bars); the other side is red.
 *  view = the viewer's side ('blue' | 'red'; run.training.view, set by game/pvp.js; Training Bot Battle: blue). */
export function barColor(p, view = 'blue') {
  const side = p && (p._side === 'red' || p.team === 'red') ? 'red' : 'blue';
  if (side !== (view === 'red' ? 'red' : 'blue')) return TEAM_COL.red;
  if (p && p.isSummon) return p.auraCol || '#3ad0c0';
  return p ? partyColor(p.colorIdx != null ? p.colorIdx : 0) : partyColor(0);
}
const viewOf = (w) => (w && w.run && w.run.training && w.run.training.view === 'red' ? 'red' : 'blue');
const MATCH_CAP = 180;        // s: time-up -> more heroes standing, then more HP, wins
const PVP_DMG = 0.45;
const ULT_FILL = 13;           // s: every hero's ult fills by itself in this long (plus the normal gain from hits)         // hero-vs-hero damage multiplier (hero kits are tuned against monster HP pools)
const CHEERS = ['Victory is ours!', 'Good fight!', 'Blue team wins!'];
const RED_CHEERS = ['Red team wins!', 'Too easy!', 'Better luck next time!'];

/** Side of an actor / projectile / effect: 'red' | 'blue' | null (monsters, hazards). */
export function sideOf(x) {
  if (!x) return null;
  if (x._side === 'red' || x.team === 'red') return 'red';
  if (x.owner && x.owner !== x) return sideOf(x.owner);
  if (x.kind === 'player' || x.team === 'player') return 'blue';
  return null;
}

/** Run fn with the world seen from `side` ('red' swaps the lists; anything else runs as is). Nested calls are no-ops. */
export function runAs(world, side, fn) {
  const B = world && world._battle;
  if (!B || side !== 'red' || world._battleSide === 'red') return fn();
  const P = world.players, A = world.allies, E = world.enemies;
  const foes = [];
  for (let i = 0; i < P.length; i++) if (!P[i].dead) foes.push(P[i]);
  for (let i = 0; i < A.length; i++) if (!A[i].dead) foes.push(A[i]);
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (e._side !== 'red' && !e.dead) foes.push(e); }   // monsters (none in a battle)
  const n0 = B.redAllies.length;
  world.players = B.red; world.allies = B.redAllies; world.enemies = foes; world._battleSide = 'red';
  try { return fn(); } finally {
    world.players = P; world.allies = A; world.enemies = E; world._battleSide = null;
    // summons / spirits the red side created: they fight for red (targetable by blue through world.enemies)
    for (let i = n0; i < B.redAllies.length; i++) { const a = B.redAllies[i]; markRed(world, a); if (!E.includes(a)) E.push(a); }
  }
}

/** Tag an entity as red and make its update keep the red point of view. */
function markRed(world, e) {
  if (!e || e._side === 'red') return e;
  e._side = 'red';
  if (e.team === 'player') e.team = 'red';
  const u = e.update;
  if (typeof u === 'function') e.update = function (dt, w) { return runAs(w || world, 'red', () => u.call(this, dt, w)); };
  if (e.kind === 'player') {
    for (const k of ['render', 'renderTop', 'renderGround', 'renderOverhead']) {
      const f = e[k];
      if (typeof f === 'function') e[k] = function (ctx, w) { return runAs(w || world, 'red', () => f.call(this, ctx, w)); };
    }
  }
  return e;
}

/** Hook the world for a battle (list swap, tagging, no party-wipe end, softer screen shake). */
function installBattle(world, obj) {
  const B = world._battle = { obj, red: [], redAllies: [], blue: world.players };
  const add0 = world.add;
  world.add = function (e) { const r = add0.call(this, e); if (this._battleSide === 'red' && e) markRed(this, e); return r; };
  const fx = world.fx;
  for (const k of ['telegraphCircle', 'telegraphCone', 'telegraphLine']) {
    const f = fx[k];
    if (typeof f !== 'function') continue;
    fx[k] = function (...args) {
      const t = f.apply(this, args);
      if (t && world._battleSide === 'red') {
        t.team = 'red';
        if (t.onDone) { const od = t.onDone; t.onDone = (w2, tt) => runAs(world, 'red', () => od(w2, tt)); }
      }
      return t;
    };
  }
  world.partyLost = () => false;   // the battle objective decides the end (and never ends the room)
  const shake0 = world.shake;
  if (typeof shake0 === 'function') world.shake = function (amt, dur) { return shake0.call(this, (amt || 0) * 0.3, dur); };
  world._camTargets = function () {
    const t = this._camT || (this._camT = []);
    t.length = 0;
    for (const p of this.players) if (!p.downed && !p.dead) t.push(p);
    if (!t.length) for (const p of B.red) if (!p.dead) t.push(p);
    if (!t.length) for (const p of this.players) t.push(p);
    return t;
  };
  // hero-vs-hero hits are softened (kits are tuned for monster HP); monsters are untouched
  const inc0 = world.mods.incoming;
  world.mods.incoming = (s, t, a, o) => {
    const v = inc0 ? inc0(s, t, a, o) : a;
    return t && t.kind === 'player' && sideOf(s) ? v * PVP_DMG : v;
  };
  return B;
}

/** Compact overhead for battle heroes: name plate + HP bar (+ YOU for the human). Our side (the viewer's): the normal
 *  party look (H tag + party-coloured bar); the other side: red (barColor, user 2026-10-20). Name shows the real level. */
function battleOverhead(ctx) {
  if (this.out || this.dead) return;
  const red = this._side === 'red', view = viewOf(this.world), ours = red === (view === 'red');
  const col = barColor(this, view);
  const top = this.y - this.height * (this.scaleK || 1) - 26 - (this.hopOffset ? this.hopOffset() : 0);
  const bw = 96;
  // SIDE VIEW (user 2026-10-29: "h1-h5 มายังไงหลอดเลือดก็ไม่เหมือนกัน ... เอาให้มันเหมือนกับระบบสู้ กับผ้าเหลือง"): like the march, our
  // heroes carry nothing on the body (HP / ult live on the bottom line cards); the other side keeps a plain bar like a monster's
  if (this.world && this.world.arena && this.world.arena.sideView) { if (!ours && this.hp < this.maxHp) bar(ctx, this.x - 32, top + 10, 64, 8, Math.max(0, this.hp) / Math.max(1, this.maxHp), { fill: '#ff5a4a', back: '#2a1016', skew: 3 }); return; }   // the other side: the march monsters' small red bar (enemy.js), shown once hurt
  // the human hero: YOU (+ a bobbing marker) for the one this client steers; a PvP rival's lead shows its player's name
  // (game/pvp.js markHeroes sets _pvpLocal / _pvpRemote - cosmetic only, user 2026-10-20)
  if (!this.isBot && !this._pvpRemote) {
    text(ctx, 'YOU', this.x, top - 34, { size: 20, color: '#fff6c0', stroke: '#140a12', sw: 5 });
    if (this._pvpLocal) {
      const by = top - 62 + Math.sin((this.age || 0) * 5) * 4;
      ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = '#140a12'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(this.x - 11, by - 9); ctx.lineTo(this.x + 11, by - 9); ctx.lineTo(this.x, by + 4); ctx.closePath(); ctx.stroke(); ctx.fill();
    }
  } else if (this._pvpRemote) {
    text(ctx, String(this._pvpName || 'RIVAL').slice(0, 14), this.x, top - 34, { size: 18, color: red ? '#ffc0c4' : '#c0e0ff', stroke: '#140a12', sw: 5 });
  }
  const lv = this.heroLevel > 1 ? `Lv${this.heroLevel} ` : '';
  text(ctx, lv + this.hero.name, this.x, top - 14, { size: 17, color: ours ? '#fff3d8' : '#ffb0b6', stroke: '#0c0812', sw: 4 });
  if (isFm(this.world)) { fmBar(ctx, this, this.x - 56, top - 8, 112, 16, col, 5); return; }   // FORMATION: our bubble (Vial) bar, ult lives on the bottom cards
  const low = ours && this.hp < this.maxHp * 0.3 && Math.sin((this.age || 0) * 12) > 0;   // the adventure bar's low-HP flash
  bar(ctx, this.x - bw / 2, top - 4, bw, 13, this.hp / Math.max(1, this.maxHp), { fill: low ? '#ffffff' : col, skew: 5, ghostFrac: (this.hpGhost || this.hp) / Math.max(1, this.maxHp) });
  const fmTags = isFm(this.world);   // Training grounds UI: no H1..H8 tags (user 2026-10-22)
  if (ours && !this.isSummon && !fmTags) playerTag(ctx, this.colorIdx || 0, this.x - bw / 2 - 20, top + 2, { size: 15 });   // H1..H8 like the adventure overhead
  // ult meter (fills by itself in a battle): cyan strip under the HP bar, glows when ready
  const e = Math.max(0, Math.min(1, (this.energy || 0) / COMBAT.ultMax));
  ctx.fillStyle = 'rgba(8,10,20,0.85)'; ctx.fillRect(this.x - bw / 2 + 4, top + 11, bw - 8, 6);
  ctx.fillStyle = e >= 1 ? '#aaffff' : '#3fc8e8'; ctx.fillRect(this.x - bw / 2 + 5, top + 12, (bw - 10) * e, 4);
  if (e >= 1) glow(ctx, this.x + bw / 2 + 8, top + 12, 14, '#5ff0ff', 0.7);
}

const isFm = (w) => !!(w && w.run && w.run.training && !w.run.training.pvp);   // Training grounds UI (formation-test look), not PvP
/** FORMATION overhead HP (user 2026-10-22: "เปลี่ยนเป็นหลอดเลือดของเราที่มีฟองๆสวยๆ"): the adventure hero bar look
 *  (hud_hpbar.js 5 Vial = glass tube + bubbling liquid; summons 3 Gem) with its damage trail / heal flash. */
function fmBar(ctx, p, x, y, w, h, col, look) {
  const T = (p.world && p.world.time) || 0, f = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp))), s = unitBarState(p, f, T);
  drawStyledBar(ctx, look, { x, y, w, h, col, f, ghost: s.ghost, hold: s.hold, heal: s.heal, flash: s.flash, T, seed: (p.slot || 0) * 1.7, small: h < 14 });
}

/** MARCH adventure heroes (game/march.js, user 2026-10-24: "เอา h1-h9 ออกให้หมด ให้เป็นหลอดเลือดฟองๆสีๆ พอ"): only the
 *  colourful bubble (Vial) bar over the head - no H tag, no name. */
export function bubbleOverhead(ctx) {
  if (this.out || this.dead) return;
  const top = this.y - this.height * (this.scaleK || 1) - 26 - (this.hopOffset ? this.hopOffset() : 0);
  fmBar(ctx, this, this.x - 50, top - 4, 100, 15, partyColor(this.colorIdx || 0), 5);
}

/** BATTLE TEST side view (user 2026-10-28: "ลองเอาหลอดเลือดที่หัว ย้ายมาใส่ด้านล่างแทน ทำหลอดเลือดอีกชั้นลงไป"): the bars sit UNDER the
 *  hero's feet - the HP bubble bar (party colour, white damage trail) and, one layer below, the ult energy bar (gold when full). */
export function feetOverhead(ctx) {
  if (this.out || this.dead) return;
  const y = this.y + 18, w = 92, x = this.x - w / 2;
  fmBar(ctx, this, x, y, w, 13, partyColor(this.colorIdx || 0), 5);
  const e = Math.max(0, Math.min(1, (this.energy || 0) / 100)), full = e >= 1, T = (this.world && this.world.time) || 0;
  bar(ctx, x + 6, y + 16, w - 12, 6, e, { fill: full ? '#ffd23f' : '#5fd8ff', back: '#0c1420', skew: 3, border: full ? `rgba(255,236,150,${0.6 + 0.4 * Math.sin(T * 8)})` : '#0c0812' });
}

/** Training Arena heroes (Training grounds UI): name + bubble bar like the battles, no H tag (game/training.js). */
export function trainingOverhead(ctx) {
  if (this.out || this.dead) return;
  const top = this.y - this.height * (this.scaleK || 1) - 26 - (this.hopOffset ? this.hopOffset() : 0);
  text(ctx, this.hero.name, this.x, top - 14, { size: 17, color: '#fff3d8', stroke: '#0c0812', sw: 4 });
  fmBar(ctx, this, this.x - 56, top - 8, 112, 16, partyColor(this.colorIdx || 0), 5);
}

/** PvP summons (user 2026-10-20): the adventure SUMMON tag + bar; teal on our side, red on the other (barColor). */
function battleSummonOverhead(ctx, world) {
  if (this.out || this.dead) return;
  const top = this.y - this.height * (this.scaleK || 1) - 30 - (this.hopOffset ? this.hopOffset() : 0);
  const bw = 74, x0 = this.x - bw / 2 + 4, view = viewOf(world || this.world), ours = (this._side === 'red') === (view === 'red');
  const W0 = world || this.world;
  if (W0 && W0.arena && W0.arena.sideView) { if (!ours && this.hp < this.maxHp) bar(ctx, this.x - 32, top + 14, 64, 8, Math.max(0, this.hp) / Math.max(1, this.maxHp), { fill: '#ff5a4a', back: '#2a1016', skew: 3 }); return; }   // side view: like the march (no plate; the other side's small red bar)
  const lift = overheadLift(this, world || this.world);
  ctx.save();
  if (lift > 0.5) { drawLeader(ctx, this, lift); ctx.translate(0, -lift); }
  text(ctx, this.heroLevel > 1 ? `SUMMON Lv${this.heroLevel}` : 'SUMMON', this.x, top - 17, { size: 14, color: ours ? '#d8fff8' : '#ffc0c4', stroke: ours ? '#04332e' : '#3a0a10', sw: 4 });
  if (isFm(world || this.world)) fmBar(ctx, this, this.x - 42, top - 8, 84, 12, barColor(this, view), 3);   // FORMATION: bubble (Gem) bar
  else bar(ctx, x0, top - 6, bw, 10, this.hp / Math.max(1, this.maxHp), { fill: barColor(this, view), skew: 5, ghostFrac: (this.hpGhost || this.hp) / Math.max(1, this.maxHp), back: ours ? '#08302c' : '#30080c', borderW: 2 });
  ctx.restore();
}

/** Random distinct hero ids (the whole roster; `taken` excluded while possible). */
export function pickHeroes(rand, n, taken = []) {
  const pool = HERO_ORDER.filter((id) => HEROES[id] && !isJobHero(id) && !taken.includes(id));
  const out = [];
  while (out.length < n) {
    const src = pool.length ? pool : HERO_ORDER.filter((id) => HEROES[id] && !isJobHero(id));
    const i = Math.floor(rand() * src.length) % src.length;
    out.push(src[i]);
    if (pool.length) pool.splice(i, 1);
  }
  return out;
}

class BattleObjective extends Objective {
  constructor(world, node) {
    super(world, node, 'botbattle');
    const n = this.size = node.battle || 1;
    // PvP teams follow each player's LDS slots (user 2026-10-20): the sides may differ (node.battleRed = red heroes)
    const nr = this.sizeRed = node.battleRed || n;
    this.heading = this.title = node.pvpTitle || `Bot Battle ${n}v${nr}`;
    this.startDelay = 1.2;
    this.intro = { title: node.pvpTitle || `Bot Battle ${n}v${nr}`, heading: 'Last team standing wins', sticker: 'FIGHT!' };
    this.result = null; this.endT = 0; this.sel = 0; this.rects = [];
    this.ownsTab = true;     // room scene: Tab / pad Back do not open the paused scoreboard; hold = live battle board
    this.boardK = 0; this.boardHeld = false; this._padBack = false; this._padEmote = false;
    this.stats = null;      // battle_board.js per-hero stats (installed when the red team spawns)
    this.hideQuest = true;   // HUD: no right-side quest panel (the BLUE · RED plate shows counts + timer)
    this.B = installBattle(world, this);
    // no flags in a battle (zone buffs, flag feathers and yellow-flag spirits would skew / reward the match)
    for (const a of world.altars) a.dead = true;
    world.altars.length = 0;
    this._target = null;
    // the blue side (world.players, already spawned by World.setup): line up on the left
    const b = world.arena.bounds;
    this.blueX = b.x + b.w * 0.2; this.redX = b.x + b.w * 0.8;
    this.fm = world.run && world.run.training && world.run.training.formation;   // FORMATION prototype (formation.html)
    if (world.arena.gate) this.gate = world.add(new Gate(world, world.arena.gate));   // camp gate: the red side must break it
    // archer platforms (user 2026-10-22): our ranged CPU generals (bows / magic, not the player's hero) climb them and shoot down
    if (world.arena.towers && world.arena.towers.length) {
      const T = world.arena.towers, spots = new Map();
      const rng = world.players.filter((p) => p.isBot && p.hero.attackType !== 'melee');
      rng.slice(0, T.length * 2).forEach((p, i) => { const t = T[i % T.length], k = Math.floor(i / T.length); spots.set(p, { x: t.x + (k ? 40 : -30), y: t.y + (k ? 26 : -10) }); });
      world.towerSpots = spots;
    }
    if (world.arena.music === 'sakura') { world.arena.music = 'battle'; if (world.game && world.game.audio) world.game.audio.music('battle'); }   // the farm tune is for the calm farm only
    this.ui = isFm(world);   // Training grounds UI: no title card / FIGHT! sticker / BLUE-RED plate (user 2026-10-22)
    if (this.ui) this.intro = null;
    if (this.fm) this.placeFormation(world.players, this.fm.blue, 1);
    else this.lineUp(world.players, this.blueX, 1);
    for (const p of world.players) this.dress(p, 'blue');
  }
  /** FORMATION prototype (user 2026-10-22): each hero starts in its chosen line - front near the middle of the arena, back
   *  near its own wall; heroes of one line are spread top to bottom. rows[i].row belongs to list[i]. */
  placeFormation(list, rows, dir, summon = false) {
    const w = this.world, b = w.arena.bounds, cx = b.x + b.w / 2, cy = b.y + b.h * 0.52;
    const X = { front: 0.1, mid: 0.22, back: 0.34 };
    const byRow = {};
    const lbOf = new Map();
    list.forEach((p, i) => { const r = (rows[i] && rows[i].row) || 'mid'; (byRow[r] = byRow[r] || []).push(p); if (rows[i] && rows[i].lineBuff) lbOf.set(p, rows[i].lineBuff); });
    const F = w.arena.formation && w.arena.formation[dir > 0 ? 'blue' : 'red'];   // background's own start lines (Our Camp)
    for (const [r, L0] of Object.entries(byRow)) {
      const y0 = F ? F.y[0] : cy - b.h * 0.375, y1 = F ? F.y[1] : cy + b.h * 0.375;
      const gap = Math.min(150, (y1 - y0) / Math.max(1, L0.length));
      L0.forEach((p, k) => {
        p.x = F ? F[r] || F.mid : cx - dir * b.w * (X[r] || X.mid); p.y = (y0 + y1) / 2 + (k - (L0.length - 1) / 2) * gap;
        if (F && L0.length > 1 && (y1 - y0) < 150) p.x -= dir * k * 70;   // a narrow bridge: queue up one behind the other
        if (summon) { p.x -= dir * 75; p.y += gap * 0.5; }   // a line's summons stand just behind its heroes
        p.facing = dir; p.aimAngle = dir > 0 ? 0 : Math.PI; p.formRow = r;
        p.lineBuff = LINE_BUFF[r] || null;   /* always the fixed line buff (old saved / uploaded army buffs are ignored) */ if (p.recalcStats) { p.recalcStats(); p.hp = p.maxHp; p.hpGhost = p.hp; }   // line buff (player.js)
        w.clampToArena(p);
      });
    }
  }
  // bots walk toward the other team when nobody is in reach (bot.js reads objective.target)
  get target() {
    const w = this.world;
    if (!w || !w._battle || !this.started || this.result) return null;
    const foes = w._battleSide === 'red' ? w.players.filter((p) => !p.dead && !p._side) : this.B.red;
    let x = 0, y = 0, k = 0;
    for (const p of foes) if (!p.dead && !p.out) { x += p.x; y += p.y; k++; }
    if (!k) return null;
    const t = this._target || (this._target = { x: 0, y: 0, r: 120 });
    t.x = x / k; t.y = y / k;
    return t;
  }
  set target(v) { /* derived (see getter) */ }
  /** FORMATION prototype: line discipline for CPU heroes (bot.js 2b hook). The front line fights freely; a middle /
   *  back hero never walks past the line in front of it (the most forward living ally of an earlier line) minus a gap,
   *  so the lines stay apart. Returns null = fight normally (it still shoots / casts while holding its line). */
  botGoal(p) {
    if (!this.fm || !this.started || this.result || !p.formRow || p.formRow === 'front') return null;
    const red = p.team === 'red' || p._side === 'red', dir = red ? -1 : 1;
    const mine = red ? this.B.red : this.blueSide || [];
    const before = p.formRow === 'back' ? ['front', 'mid'] : ['front'];
    let lead = null;
    for (const a of mine) if (a !== p && !a.dead && !a.out && !a.downed && before.includes(a.formRow) && (!lead || dir * (a.x - lead.x) > 0)) lead = a;
    if (!lead) return null;   // the lines in front fell: this one is the front now
    const gap = p.formRow === 'back' ? (lead.formRow === 'mid' ? 120 : 220) : 110;
    const lineX = lead.x - dir * gap;
    if (dir * (p.x - lineX) <= 10) return null;
    return { x: lineX, y: p.y, stop: 12 };
  }

  lineUp(list, x0, dir) {
    const w = this.world, b = w.arena.bounds, cy = b.y + b.h * 0.52;
    const n = list.length, cols = n > 4 ? 2 : 1, rows = Math.ceil(n / cols);
    list.forEach((p, i) => {
      const c = Math.floor(i / rows), r = i % rows;
      p.x = x0 - dir * c * 120; p.y = cy + (r - (rows - 1) / 2) * Math.min(150, (b.h * 0.7) / Math.max(1, rows));
      p.facing = dir; p.aimAngle = dir > 0 ? 0 : Math.PI;
      w.clampToArena(p);
    });
  }
  /** Summons of one side (user 2026-10-20): 4 per column behind the team's hero columns while there is room toward
   *  the side's own wall, then in front of them. */
  placeSummons(list, x0, dir, nHeroes) {
    if (!list.length) return;
    const w = this.world, b = w.arena.bounds, cy = b.y + b.h * 0.52, rows = 4, step = 115;
    const heroCols = nHeroes > 4 ? 2 : 1, cols = Math.ceil(list.length / rows);
    const back = dir > 0 ? x0 - b.x - 50 : b.x + b.w - x0 - 50;
    const xs = [];
    for (let c = 0; xs.length < cols && (heroCols + c) * step <= back; c++) xs.push(x0 - dir * (heroCols + c) * step);
    for (let c = 0; xs.length < cols; c++) xs.push(x0 + dir * (c + 1) * step);
    list.forEach((s, k) => {
      const c = Math.floor(k / rows), r = k % rows, inCol = Math.min(rows, list.length - c * rows);
      s.x = xs[c]; s.y = cy + (r - (inCol - 1) / 2) * Math.min(150, (b.h * 0.7) / rows);
      s.facing = dir; s.aimAngle = dir > 0 ? 0 : Math.PI;
      w.clampToArena(s);
    });
  }
  dress(p, side) {
    const slot = p.slotData;
    if (slot) slot.falls = RUN_LIVES - 1;   // last life: the first fall is OUT (no revives in a battle)
    // colour (cosmetic: fx rings, HUD panels, minimap): the viewer's side keeps its normal party colours, the other side
    // is red (user 2026-10-20; was blue / red team colours)
    p.color = side === viewOf(this.world) ? partyColor(p.colorIdx != null ? p.colorIdx : 0) : TEAM_COL.red;
    p.renderOverhead = battleOverhead;
    p.ultReady = false;
  }
  start() {
    const w = this.world, run = w.run;
    const rand = (run && run.rng && run.rng.next) ? () => run.rng.next() : Math.random;
    const taken = w.players.map((p) => p.hero.id);
    const ids = (run && run.training && run.training.redIds) || pickHeroes(rand, this.size, taken);
    const builds = run && run.training && run.training.redBuilds;   // PVP (game/pvp.js): the defender's saved builds
    const red = [];
    ids.forEach((heroId, i) => {
      const slot = { slot: 20 + i, heroId, isBot: true, dev: 'botR' + i, colorIdx: i, hpFrac: 1, sanity: 100, energy: 0, maxHpBonus: 0,
        falls: RUN_LIVES - 1, track: { dmg: 0, taken: 0, heal: 0, kills: 0, prays: 0, revives: 0 } };
      if (builds && builds[i]) slot.build = builds[i];
      slot.skin = (builds && builds[i] && typeof builds[i].skin === 'string' && builds[i].skin) || 'default';   // COSTUMES: the red side wears its own costumes (PvP) or the base look (bots)
      if (run && run.training && run.training.redOwner) slot.ownerName = run.training.redOwner;   // PVP: the defender's name on their job hero
      // live PvP (game/pvp.js, user 2026-10-20): the red lead is the room owner's own hero, steered by its input frames
      const rh = i === 0 && run && run.training && run.training.redHuman;
      if (rh) { slot.isBot = false; slot.dev = rh.dev; slot.pvpHuman = true; }
      const p = new Player(w, slot, this.redX, w.arena.bounds.y + w.arena.bounds.h / 2);
      p.world = w; p.team = 'red'; p.isBot = !rh;
      markRed(w, p);
      this.dress(p, 'red');
      red.push(p);
    });
    if (this.fm) { this.placeFormation(red, this.fm.red, -1); this.blueSide = w.players.slice(); }
    else this.lineUp(red, this.redX, -1);
    for (const p of red) { this.B.red.push(p); w.enemies.push(p); w.particles.burst('magic', p.x, p.y - 40, 10, { color: TEAM_COL.red }); }
    if (run && run.training) run.training.lastRed = ids.slice();
    // PvP summons (user 2026-10-20: "ลงไป 8 ตัวรวมซัมม่อนอีก"): each side's summoned heroes (run.training.blueSummons /
    // redSummons = [{heroId, build}], team order) join as adventure SummonAllies with their own builds, lined up behind
    // their team; red's are created while seen from red (tagged red, hunt the blue side). Fixed spawn order (lockstep /
    // replays); they fight on but never count as standing heroes (alive()).
    const tr = run && run.training;
    if (tr && ((tr.blueSummons && tr.blueSummons.length) || (tr.redSummons && tr.redSummons.length))) {
      const view = viewOf(w);
      const mk = (list, side) => (list || []).map((e, i) => {
        const s = new SummonAlly(w, { heroId: e.heroId, build: e.build || null, hpFrac: 1, skin: e.skin || (e.build && e.build.skin) || 'default' }, i, side === 'red' ? this.redX : this.blueX, w.arena.bounds.y + w.arena.bounds.h / 2);
        s.renderOverhead = battleSummonOverhead;
        if (side !== view) s.color = TEAM_COL.red;
        w.add(s);
        return s;
      });
      const bs = mk(tr.blueSummons, 'blue');
      const rs = runAs(w, 'red', () => mk(tr.redSummons, 'red'));
      if (this.fm) { this.placeFormation(bs, this.fm.blueS || [], 1, true); this.placeFormation(rs, this.fm.redS || [], -1, true); }   // FORMATION: summons join their line
      else { this.placeSummons(bs, this.blueX, 1, w.players.length); this.placeSummons(rs, this.redX, -1, red.length); }
      this.blueSummons = bs;
      for (const s of bs.concat(rs)) w.particles.burst('spark', s.x, s.y - s.height * 0.5, 12, { r: 30, color: s.auraCol });
    }
    // Training Arena option "Test HP +N" (scenes/arena_pick.js): every hero on both sides gets +N MAX HP (longer tests)
    if (run && run.training && run.training.testHp) {
      for (const p of w.players.concat(red)) { p._testHp = run.training.testHp; p.recalcStats(); p.hp = p.maxHp; p.hpGhost = p.hp; }
    }
    // hero-kit companions (Pip, Isabel's bear, Kuri, Tofu ...) for both teams: blue already has them (room.js
    // watchCompanions); red's spawn seen from the red side -> tagged red (markRed via world.add), hunt the blue team
    try { spawnCompanions(w); runAs(w, 'red', () => spawnCompanions(w)); } catch (e) { console.warn('[bot_battle] companions', e); }
    this.stats = installStats(w, w.players.slice(), red);
    if (!this.ui) this.say('FIGHT!');
    if (w.game && w.game.audio) w.game.audio.sfx('level_up', { vol: 0.5, pitch: 0.9 });
  }
  // a Status-trait summon (game/trait_fx.js summonAlly, p.tfxSummon) is a CPU helper like the PvP summons: it fights on but is never a
  // standing hero (2026-11-06: it was counted, so a PvP report said "blue 10 alive" for a 9-hero team and the server refused it)
  alive(side) {
    const L0 = side === 'red' ? this.B.red : this.world.players;
    let n = 0;
    for (const p of L0) if (!p.dead && !p.out && !p.downed && !p.tfxSummon) n++;
    return n;
  }
  hpFrac(side) {
    const L0 = side === 'red' ? this.B.red : this.world.players;
    let s = 0;
    for (const p of L0) if (!p.dead && !p.out && !p.tfxSummon) s += p.hp / Math.max(1, p.maxHp);
    return s;
  }
  lines() {
    const n = this.size, nr = this.sizeRed;
    if (!this.started) return [{ text: this.title || `Bot Battle ${n}v${nr}`, done: false }, { text: 'Get ready...', done: false }];
    return [
      { text: `BLUE ${this.alive('blue')} · RED ${this.alive('red')}`, done: !!this.result },
      { text: 'No revives · last team standing wins', done: false },
      { text: this.result ? 'Rematch · New Teams · Back to Arena · Leave' : `Time ${Math.max(0, Math.ceil(MATCH_CAP - this.fightT()))} s · Esc leave`, done: false },
    ];
  }
  fightT() { return Math.max(0, this.t - this.startDelay); }
  tick(dt) {
    const w = this.world, B = this.B;
    // drop fallen red heroes / summons from the red lists (World._cleanup only sweeps the world lists)
    if (B.red.some((p) => p.dead)) B.red = B.red.filter((p) => !p.dead);
    if (B.redAllies.some((p) => p.dead)) B.redAllies = B.redAllies.filter((p) => !p.dead);
    if (B.red.length) runAs(w, 'red', () => updateHeroAuras(w, dt));
    // ult charge over time for both teams (so ultimates get tested; hits still add the normal energy)
    if (!this.result) {
      const gain = (COMBAT.ultMax / ULT_FILL) * dt;
      for (const L0 of [w.players, B.red]) for (const p of L0) if (!p.dead && !p.out && !p.downed && !p._wyHide) p.energy = Math.min(COMBAT.ultMax, (p.energy || 0) + gain);   // no charge while hidden (stealth rule)
      // PvP summons charge their ult the same way (user 2026-10-20; no summons before replay v4, so old replays are unchanged)
      for (const L0 of [w.allies, B.redAllies]) for (const p of L0) if (p.isSummon && !p.dead && !p.out) p.energy = Math.min(COMBAT.ultMax, (p.energy || 0) + gain);
    }   // V5.1 regen aura for red's Liu Bei
    // pause when the human hero is OUT (the room scene only listens to living human heroes). Not in PvP: real keys must
    // never change what a fight step does (lockstep / replays) - game/pvp.js opens the pause menu outside the step
    if (w.game && !this.pvp() && !w.players.some((p) => !p.isBot) && (input.pressedKey('Escape') || input.menuAny().start) && w.game.pushOverlay) { w.game.pushOverlay('pause', {}); return; }
    if (this.result) return;   // end menu: uiUpdate (room scene, every frame)
    if (this.ui) updateCommands(w);   // Training grounds: F1-F4 battle orders (game/command.js)
    pollDeaths(this.stats);
    const a = this.alive('blue'), r = this.alive('red');
    if (a === 0 || r === 0) this.end(a > 0 ? 'win' : 'lose');
    else if (this.fightT() >= MATCH_CAP) {
      // time up: the bigger SHARE of heroes standing wins, then the bigger HP share (uneven PvP sides, user 2026-10-20;
      // cross-multiplied, so equal sides decide exactly as before)
      const sb = this.size, sr = this.sizeRed;
      this.end(a * sr !== r * sb ? (a * sr > r * sb ? 'win' : 'lose') : (this.hpFrac('blue') * sr > this.hpFrac('red') * sb ? 'win' : 'lose'), true);
    }
  }
  end(result, timeUp = false) {
    const w = this.world;
    pollDeaths(this.stats);
    this.result = result; this.timeUp = timeUp; this.endT = 0; this.sel = 0; this.matchT = this.fightT();
    const winners = (result === 'win' ? w.players : this.B.red).filter((p) => !p.dead && !p.out);
    const talker = winners[(Math.random() * winners.length) | 0];
    const lines = result === 'win' ? CHEERS : RED_CHEERS;
    if (talker) runAs(w, talker._side, () => talker.say(lines[(Math.random() * lines.length) | 0], 2.4, true));
    for (const p of winners) w.particles.burst('confetti', p.x, p.y - 120, 14, { r: 60 });
    w.slowT = Math.max(w.slowT || 0, 0.8);
    w.fx.flashScreen(result === 'win' ? '#fff6d8' : '#300010', 0.3, 0.4);
    if (w.game && w.game.audio) w.game.audio.sfx(result === 'win' ? 'blessing' : 'curse', { vol: 0.7 });
    w.events.emit('battleEnd', { result, timeUp });
    // PVP (game/pvp.js): report the result to the server right away
    const tr = w.run && w.run.training, hook = w.game && w.game._battleEnd;
    if (tr && tr.pvp && hook) {
      try { hook(w.game, { result, timeUp, fightT: this.matchT, blueAlive: this.alive('blue'), redAlive: this.alive('red') }); } catch (e) { console.warn('[bot_battle] pvp report', e); }
    }
  }
  /** PVP fight (run.training.pvp) or null. */
  pvp() { const tr = this.world && this.world.run && this.world.run.training; return (tr && tr.pvp) || null; }
  /** End-menu buttons: [label, Thai sub-line, hotkey label, key codes]. */
  items() {
    if (this.pvp()) return [{ id: 'leave', label: 'Continue', th: 'กลับลานประลอง', key: 'C', codes: ['KeyC'] }];
    return [
      { id: 'rematch', label: 'Rematch', th: 'แข่งใหม่ (ทีมเดิม)', key: 'R', codes: ['KeyR'] },
      { id: 'newteams', label: 'Rematch (New Teams)', th: 'แข่งใหม่ (สุ่มทีมใหม่)', key: 'N', codes: ['KeyN'] },
      { id: 'arena', label: 'Back to Arena', th: 'กลับลานฝึก (หุ่นซ้อม)', key: 'B', codes: ['KeyB'] },
      { id: 'leave', label: 'Leave', th: 'กลับแคมป์', key: 'L', codes: ['KeyL'] },
    ];
  }
  /** Button rects in screen px (shared by input + render, so a click always matches what is drawn). */
  buttonRects() {
    const its = this.items(), bw = 390, bh = 100, gap = 22, by = 948;   // under the summary tables
    const x0 = W / 2 - (its.length * bw + (its.length - 1) * gap) / 2;
    return its.map((it, i) => ({ x: x0 + i * (bw + gap), y: by, w: bw, h: bh }));
  }
  /** End menu input — called by the room scene EVERY frame (game/real dt, before world.update): mouse hover / click,
   *  arrows + Enter / Space / pad A, hotkeys R / N / B / L. Works whether the player's hero is alive or OUT. */
  uiUpdate(dt) {
    this.boardUpdate(dt);
    if (!this.result) return false;
    this.endT += dt;
    const g = this.world.game;
    if (!g || this._chosen) return true;
    const its = this.items(), R = this.buttonRects(), mo = input.mouse || { x: -1, y: -1 };
    let hover = -1;
    for (let i = 0; i < R.length; i++) { const r = R[i]; if (mo.x >= r.x && mo.x <= r.x + r.w && mo.y >= r.y && mo.y <= r.y + r.h) hover = i; }
    if (hover >= 0 && (mo.x !== this._mx || mo.y !== this._my) && hover !== this.sel) { this.sel = hover; if (g.audio) g.audio.sfx('ui_move'); }
    this._mx = mo.x; this._my = mo.y; this.hover = hover;
    if (this.endT < 0.9) return true;   // let the banner land (and the last attack clicks fade) before taking input
    const m = input.menuAny();
    if (m.left || m.up) { this.sel = (this.sel + its.length - 1) % its.length; if (g.audio) g.audio.sfx('ui_move'); }
    if (m.right || m.down) { this.sel = (this.sel + 1) % its.length; if (g.audio) g.audio.sfx('ui_move'); }
    let pick = null;
    const click = !!(input.menu('kb1') || {}).click;
    if (click && hover >= 0) pick = its[hover].id;
    else if (m.confirm && !click) pick = its[this.sel].id;
    for (const it of its) if (it.codes.some((c) => input.pressedKey(c))) pick = it.id;
    if (pick) this.choose(pick);
    return true;
  }
  /** Live scoreboard: shown while Tab (keyboard) or Back / View (any pad) is held during the fight. A pad Back hold
   *  that presses the D-pad is an emote (input.js: Back + D-pad), so it hides the board until Back is let go. */
  boardUpdate(dt) {
    let pad = false, padEmote = this._padEmote;
    const pb = (gp, k) => { const b = gp && gp.buttons && gp.buttons[k]; return !!(b && (b.pressed || b.value > 0.5)); };
    let anyBack = false;
    for (let i = 0; i < 4; i++) {
      const gp = input.pads && input.pads[i];
      if (!gp || !pb(gp, 8)) continue;
      anyBack = true;
      if (pb(gp, 12) || pb(gp, 13) || pb(gp, 14) || pb(gp, 15)) padEmote = true;
    }
    if (!anyBack) padEmote = false;
    pad = anyBack && !padEmote;
    this._padEmote = padEmote; this._padBack = pad;
    const kb = !input.textFocus && input.isDown('Tab');
    this.boardHeld = !!(this.started && this.stats && !this.result && (kb || pad));
    this.boardK = this.boardHeld ? Math.min(1, this.boardK + dt * 9) : Math.max(0, this.boardK - dt * 9);
  }
  choose(id) {
    const g = this.world.game;
    if (!g || this._chosen) return;
    this._chosen = id;
    if (g.audio) g.audio.sfx('ui_confirm');
    const fn = g._battleChoose;   // set by training.js (avoids an import cycle)
    if (fn) fn(g, id, this.size);
  }

  /** Screen-space HUD (room scene calls objective.renderHUD after the main HUD): team count plate + end banner. */
  renderHUD(ctx) {
    if (!this.started) return;
    if (this.result) { this.renderEnd(ctx); return; }   // summary screen (has its own team counts)
    if (this.ui) return;   // Training grounds UI: no BLUE · RED plate / timer (user 2026-10-22)
    const a = this.alive('blue'), r = this.alive('red'), n = this.size, nr = this.sizeRed;
    const cx = W / 2, y = 132;
    ctx.save();
    ctx.fillStyle = 'rgba(10,6,16,0.78)'; roundRect(ctx, cx - 230, y - 30, 460, 60, 16); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,240,210,0.25)'; ctx.stroke();
    text(ctx, `BLUE ${a}`, cx - 110, y + 1, { size: 36, color: TEAM_COL.blue, stroke: '#0a0610', sw: 6 });
    text(ctx, '·', cx, y, { size: 36, color: '#f2e6c8', stroke: '#0a0610', sw: 5 });
    text(ctx, `RED ${r}`, cx + 110, y + 1, { size: 36, color: TEAM_COL.red, stroke: '#0a0610', sw: 6 });
    // pips: one per hero of each side
    for (let i = 0; i < Math.max(n, nr); i++) {
      const py = y + 40;
      if (i < n) { const px = cx - 214 + i * 13; ctx.beginPath(); ctx.arc(px + 6, py, 5, 0, Math.PI * 2); ctx.fillStyle = i < a ? TEAM_COL.blue : 'rgba(80,90,110,0.6)'; ctx.fill(); }
      if (i < nr) { const qx = cx + 214 - i * 13; ctx.beginPath(); ctx.arc(qx - 6, py, 5, 0, Math.PI * 2); ctx.fillStyle = i < r ? TEAM_COL.red : 'rgba(110,80,90,0.6)'; ctx.fill(); }
    }
    if (!this.result) {
      const left = Math.max(0, Math.ceil(MATCH_CAP - this.fightT()));
      text(ctx, `${n}v${nr} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, cx, y + 62, { size: 20, font: 'body', weight: 800, color: '#e8dcc0', stroke: '#0a0610', sw: 4 });
    }
    ctx.restore();
    if (this.boardK > 0 && this.stats) {
      drawLiveBoard(ctx, this.stats, this.boardK, { alive: { blue: a, red: r },
        hint: input.lastKind === 'pad' ? L('Release Back to close', 'ปล่อยปุ่ม Back เพื่อปิด') : L('Release Tab to close', 'ปล่อย Tab เพื่อปิด') });
    }
  }
  renderEnd(ctx) {
    const t = this.endT, k = Math.min(1, t / 0.35), win = this.result === 'win';
    const cx = W / 2;
    ctx.save();
    ctx.globalAlpha = k;
    // summary screen: dark backdrop, banner, both team tables (battle_board.js), buttons
    ctx.fillStyle = 'rgba(5,3,10,0.84)'; ctx.fillRect(0, 0, W, H);
    glow(ctx, cx, 80, 460, win ? '#ffcf70' : '#ff3a4a', 0.22);
    const s = 1 + (1 - k) * 0.5;
    text(ctx, win ? 'VICTORY' : 'DEFEAT', cx, 74, { size: 104 * s, color: win ? '#ffe08a' : '#ff6a6a', stroke: '#140a10', sw: 12, shadow: true });
    const sub = this.timeUp ? (win ? 'Time up! Your team held on longer.' : 'Time up! The red team held on longer.')
      : (win ? 'Your team wins the battle!' : 'The red team wins the battle.');
    const ft = Math.round(this.matchT != null ? this.matchT : this.fightT()), clock = `${Math.floor(ft / 60)}:${String(ft % 60).padStart(2, '0')}`;
    text(ctx, `${L(sub, SUB_TH[sub] || sub)}   ·   ${this.size}v${this.sizeRed}   ·   ${clock}`, cx, 148, { size: 28, font: 'body', weight: 800, color: '#fff2e0', stroke: '#140a10', sw: 6 });
    if (this.stats) drawTables(ctx, this.stats, 178, 900, { alive: { blue: this.alive('blue'), red: this.alive('red') } });
    const pv = this.pvp();
    if (pv) {   // PVP: what the server made of it (Star Score change / items)
      const o = pv.outcome;
      let line = pv.status === 'reporting' ? 'Sending the result to the server...' : pv.error ? pv.error : '';
      if (o && o.mode === 'rank') line = `Star Score ${o.scoreBefore} -> ${o.scoreAfter} (${o.delta >= 0 ? '+' : ''}${o.delta})   ·   Shield 10:00`;
      else if (o) line = `Hardcore: ${(o.itemsWon || []).length ? `won ${o.itemsWon.length} item(s)` : (o.itemsLost || []).length ? `lost ${o.itemsLost.length} item(s)` : 'no items dropped'}   ·   Shield 10:00`;
      if (line) text(ctx, line, cx, 900, { size: 30, font: 'body', weight: 800, color: o && (o.delta > 0 || (o.itemsWon || []).length) ? '#ffe08a' : o ? '#ffb0a0' : '#e8dcc0', stroke: '#140a10', sw: 6 });
    }
    // menu: big buttons (hover = mouse, sel = keys / pad); key hint in the corner of each
    const its = this.items(), R = this.buttonRects();
    its.forEach((it, i) => {
      const r = R[i], sel = i === this.sel, bx = r.x + r.w / 2;
      if (sel) glow(ctx, bx, r.y + r.h / 2, 260, '#ffd36b', 0.3);
      ctx.fillStyle = sel ? 'rgba(255,214,120,0.97)' : 'rgba(20,12,24,0.9)';
      roundRect(ctx, r.x, r.y, r.w, r.h, 18); ctx.fill();
      ctx.lineWidth = sel ? 5 : 3; ctx.strokeStyle = sel ? '#fff6d0' : 'rgba(255,240,210,0.45)'; ctx.stroke();
      text(ctx, it.label, bx, r.y + 40, { size: it.label.length > 14 ? 30 : 38, color: sel ? '#2a1606' : '#f2e6c8', stroke: sel ? '#ffe9b0' : '#0a0610', sw: sel ? 2 : 5, maxWidth: r.w - 70 });
      text(ctx, L(`Press ${it.key} or click`, `กด ${it.key} หรือคลิก · ${it.th}`), bx, r.y + 78, { size: 19, font: 'body', weight: 800, color: sel ? '#5a3410' : '#cfc2a8', sw: 0, maxWidth: r.w - 24 });
      // hotkey badge
      ctx.fillStyle = sel ? '#2a1606' : '#ffd36b'; roundRect(ctx, r.x + 10, r.y + 10, 34, 34, 8); ctx.fill();
      text(ctx, it.key, r.x + 27, r.y + 28, { size: 22, color: sel ? '#ffd36b' : '#2a1606', sw: 0 });
    });
    text(ctx, L('Click a button · arrows + Enter · Esc pause', 'คลิกปุ่ม · ลูกศร + Enter · Esc หยุดเกม'), cx, R[0].y - 24, { size: 20, font: 'body', weight: 700, color: '#cfc2a8', stroke: '#0a0610', sw: 4 });
    ctx.restore();
  }
  debug() { return `${this.size}v${this.sizeRed} blue ${this.alive('blue')} red ${this.alive('red')} t ${this.fightT().toFixed(1)} ${this.result || ''}`; }
}
registerObjective('botbattle', BattleObjective);

// Thai sub-lines of the end banner (descriptive text; the big VICTORY / DEFEAT label stays English like all UI labels)
const SUB_TH = {
  'Your team wins the battle!': 'ทีมของเราชนะการต่อสู้!',
  'The red team wins the battle.': 'ทีมแดงชนะการต่อสู้',
  'Time up! Your team held on longer.': 'หมดเวลา! ทีมของเรายืนหยัดได้นานกว่า',
  'Time up! The red team held on longer.': 'หมดเวลา! ทีมแดงยืนหยัดได้นานกว่า',
};
