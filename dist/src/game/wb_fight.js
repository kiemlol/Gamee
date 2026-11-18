// WORLD BOSS HUNT ROOM (docs/design/world_boss.md §1.4, §3): a 90 s boss room against this week's beast, built from the
// server's /api/wboss/start answer (seed, cleaned team, boss snapshot, room config). The player steers the LEAD hero
// (team[0]); the other heroes are CPU, summons come only from "+1 Summon" items (run.summons), AUTO is off.
// DETERMINISM (same discipline as PvP, game/lockstep.js): every fixed-DT update runs with the seeded Math.random / rng
// and the canon graphics options; the lead hero is driven ONLY by one input frame per tick (game/pvp_input.js) through
// input.override(WB_DEV) - the frames are logged and sent with the result, so the server can re-simulate the hunt
// (server/wb_verify.mjs -> simulateHunt) and must get the same boss damage.
//   * world.worldBoss = room config (data/world_boss.js roomConfig): hpScale / dmgScale / enrage / noDeath (game/bosses.js
//     applyWorldBoss); the room boss starts at maxHp x the server pool fraction, so phase 2 shows under 50 %.
//   * Damage counted = the sum of the 'damage' events whose target is the boss (before the noDeath clamp).
//   * The hunt ends when the timer runs out, when every hero is down, or on Retreat (pause menu / Esc - the damage
//     still counts; the frames stop there, so the re-sim stops on the same tick).
// room.js calls wbRoomSetup(world, node) after the World is built and wbRoomEnd(game, world) instead of run.afterRoom.
import { input } from '../core/input.js';
import { DT, W, H } from '../core/engine.js';
import { text, roundRect, glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { L, tr, isThai } from '../core/i18n.js';
import { newRun, makeNode } from './run.js';
import { Objective } from './objectives.js';
import { BOSSES } from '../data/enemies.js';
import { AUTO, stopAuto } from './autoplay.js';
import { NEUTRAL, encodeFrame, decodeFrame, packLog, unpackLog } from './pvp_input.js';
import { makeStepper } from './lockstep.js';
import { OV } from '../data/overrides.js';   // the balance overrides this page applied (savedAt): the server re-sims with the same
import { WB_V, gradeOf, WB_DEFAULTS } from '../data/world_boss.js';
import { rageDmgK } from './boss_rage.js';
import { ornateFrame, shinyBar, elementOf, wbFace } from '../scenes/wb_decor.js';   // World Boss decoration kit (cosmetic)

export const WB_DEV = 'wbL';
export const WB_BT_BG = 1;   // the World Boss arena: battle-test background 1 (game/march.js BT_BGS) - fixed, so every hunt and its re-sim match
/** Longest pre-fight part (room intro + boss intro) in seconds: a hunt is at most (WB_PRE_SECS + secs) x 60 ticks long;
 *  server/world_boss.mjs refuses longer reports. */
export const WB_PRE_SECS = 25;   // virtual input device of the lead hero (frames only, never a real keyboard / pad)
const fmtN = (n) => Math.round(n || 0).toLocaleString('en-US');
const fmtT = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const bossName = (id) => { const b = BOSSES[id]; return b && b.th && isThai() ? b.th : tr((b && b.name) || id); };   // Thai name (th) of the dragons / qilins

// ------------------------------------------------------------------ objective
export class WorldBossObjective extends Objective {
  constructor(world, node, spec) {
    super(world, node, 'boss');
    this.spec = spec; this.secs = spec.secs || WB_DEFAULTS.hunt.attemptSecs; this.left = this.secs;
    this.boss = null; this.dmg = 0; this.perSec = []; this.fightT = 0; this.contrib = {}; this.startDelay = 0.9; this.intro = null;
    this.title = 'World Boss';
    this.off = world.events.on('damage', (d) => this.onDamage(d));
  }
  lines() { return [{ text: 'Hunt the World Boss', done: this.complete }]; }
  start() {
    const w = this.world, id = this.spec.boss.id;
    const sp = w.arena.bossSpawn || { x: w.arena.bounds.x + w.arena.bounds.w / 2, y: w.arena.bounds.y + w.arena.bounds.h * 0.3 };
    this.boss = w.spawnEnemy(id, sp.x, sp.y, { boss: true, portal: false });
    if (!this.boss) { this.complete = true; return; }
    const f = Math.max(0.02, Math.min(1, +(this.spec.room && this.spec.room.startFrac) || 1));
    this.boss.hp = Math.max(1, Math.round(this.boss.maxHp * f)); this.boss._lastHp = this.boss.hp;
    if (this.boss.hpGhost != null) this.boss.hpGhost = this.boss.hp;
    w.fx.ring(sp.x, sp.y, 40, 420, '#ff4a6a', 0.8, 16);
    w.events.emit('bossIntro', { boss: this.boss });
  }
  onDamage(d) {
    if (!this.started || this.complete || this.world.over || !d || !this.boss || d.target !== this.boss) return;
    const a = Math.max(0, Math.round(+d.amount || 0));
    if (!a) return;
    this.dmg += a;
    const src = d.source, hid = src && src.hero && src.hero.id;   // team contribution (results screen; cosmetic)
    if (hid) this.contrib[hid] = (this.contrib[hid] || 0) + a;
    const s = Math.min(this.secs + 14, Math.floor(this.fightT));
    this.perSec[s] = (this.perSec[s] || 0) + a;
  }
  /** The hunt clock runs in FIXED FIGHT TICKS (clockTick, called by stepHunt once per 60 Hz tick), never in world time:
   *  hit-stop / slow-mo pause world time, and a strong team's constant hits used to stretch a "90 s" hunt to 140+ s of
   *  ticks (the server refused it: user bug 2026-10-21). Now a hunt is exactly secs x 60 ticks after the start. */
  tick() {}
  clockTick() {
    if (!this.started || this.complete) return;
    this.fightTicks = (this.fightTicks || 0) + 1;
    this.fightT = this.fightTicks * DT;
    this.left = Math.max(0, this.secs - this.fightT);
    this.progress = Math.min(1, this.fightT / this.secs);
    const b = this.boss, ea = this.world.worldBoss && this.world.worldBoss.enrageAt;
    if (b && b.mem && b.mem.wb && ea > 0 && this.fightT >= ea && !b.mem.enraged) b.age = Math.max(b.age || 0, ea);   // enrage on the hunt clock too
    if (b && b.mem && b.mem.enraged && this.enragedAt == null) this.enragedAt = this.fightT;
    if (this.fightTicks >= Math.round(this.secs * 60)) { this.complete = true; this.timeUp = true; }
  }
  end() { if (this.off) { this.off(); this.off = null; } }
  renderHUD(ctx) { const hb = this.world.run && this.world.run.worldBoss; if (hb) renderHuntHud(ctx, this.world, this, hb); }
}

// ------------------------------------------------------------------ room.js hooks
export function wbRoomSetup(world, node) {
  const run = world && world.run, hb = run && run.worldBoss;
  if (!hb) return;
  world.worldBoss = Object.assign({}, hb.spec.room, { on: true, noDeath: true, players: 1 });
  world.worldBossHud = true;
  if (world.altars) world.altars.length = 0;   // pure arena: no flags (so no flag spirits either; docs §1.4)
  if (world.objective && world.objective.end) { try { world.objective.end(); } catch (e) { /* */ } }
  world.objective = new WorldBossObjective(world, node, hb.spec);
  hb.obj = world.objective;
}
export function wbRoomEnd(game, world) {
  const run = game && game.run, hb = run && run.worldBoss;
  if (!hb) return false;
  input.override(WB_DEV, null); delete input.alias[WB_DEV];
  game.run = null;
  if (hb.headless) return true;
  if (hb.spec.test) {   // scenes/wb_test.js: back to the test page, nothing else happens
    const st = hb.stats || {}, dmg = (hb.local && hb.local.dmg) || 0, id = hb.spec.boss.id;
    game.goto('wbtest', { result: { boss: id, dmg, grade: gradeOf(dmg, id), fightT: st.fightT || 0, standing: st.standing || 0, heroes: st.heroes || 0, retreated: !!hb.stop, lost: !hb.stop && !!(hb.sc && hb.sc.world && hb.sc.world.result === 'lose') } }, 'fade');
    return true;
  }
  game.goto('worldboss', Object.assign({}, game._wbBack || {}, { view: 'result', hunt: summaryOf(hb) }), 'fade');
  return true;
}
/** pause.js Retreat: stop the hunt now (the damage so far counts). */
export function wbRetreat(game) {
  const hb = game && game.run && game.run.worldBoss;
  if (!hb) return false;
  hb.stop = true;
  return true;
}
const summaryOf = (hb) => ({ status: hb.status, outcome: hb.outcome, error: hb.error, local: hb.local, boss: hb.spec.boss, pool: hb.spec.pool || null, me: hb.spec.me || null, hb });

// ------------------------------------------------------------------ build + run
/** Room + run for a hunt spec (synchronously, inside the seeded stepper). -> hb (run.worldBoss) | null */
function buildHunt(game, spec, opts) {
  const team = Array.isArray(spec.team) ? spec.team.filter((h) => h && h.heroId) : [];
  const heroes = team.filter((h) => !h.summon), sums = team.filter((h) => h.summon);
  if (!heroes.length || !spec.boss || !BOSSES[spec.boss.id] || !game || !game.scenes || !game.scenes.room) return null;
  const seed = spec.seed >>> 0, S = makeStepper(game, seed);
  if (AUTO.on) stopAuto(game, 'off');   // no AUTO in the World Boss (fairness + determinism, like PvP)
  input.override(WB_DEV, null);
  const hb = { spec, seed, S, tick: 0, log: Array.isArray(opts.log) ? opts.log : [], replay: !!opts.log, status: 'fighting', outcome: null, error: '', local: null, pend: {},
    sample: opts.sample || null, headless: !!opts.headless, stop: false, ended: false };
  const runsBefore = game.save && game.save.stats ? game.save.stats.runs || 0 : 0;
  S.run(() => {
    const slots = heroes.map((h, i) => Object.assign(i === 0 ? { heroId: h.heroId, dev: WB_DEV, isBot: false, colorIdx: 0 } : { heroId: h.heroId, dev: 'bot' + i, isBot: true, colorIdx: i },
      h.row ? { row: h.row, lineBuff: h.lineBuff || null } : {}));   // MYTEAM army line + buff (server cleanTeam): lineUpArmy + the row HUD like the march
    const run = newRun(game, { players: slots, difficulty: 'normal', seed, profile: { id: 'wboss', name: 'World Boss', level: 1, stats: {} } });
    if (game.save && game.save.stats) game.save.stats.runs = runsBefore;   // a hunt is not an adventure run
    run.curses = {}; run.blessings = {}; run.grace = {}; run.nightmare = 0;
    run.players.forEach((sl, i) => {
      const b = heroes[i].build || null;
      sl.build = b; sl.profile = false; sl.isBot = i > 0;
      sl.skin = (b && typeof b.skin === 'string' && b.skin) || 'default';
      if (i === 0) { sl.dev = WB_DEV; sl.pvpHuman = true; }   // the lead: frames only, never AUTO
    });
    run._v3 = true; run._boostsDone = true; run._staminaPaid = true;
    run.summons = sums.map((h) => ({ heroId: h.heroId, build: h.build || null, skin: (h.build && h.build.skin) || 'default' }));
    run.worldBoss = hb;
    const def = BOSSES[spec.boss.id];
    const node = makeNode(run, 'boss', def.biome || 'forest', 0, 0);
    delete node.mode;
    node.bossId = spec.boss.id; node.wboss = true;
    node.btBg = WB_BT_BG;   // one fixed side-view background (march.js battleArena): the server re-sim builds exactly the same room
    node.title = node.quest = node.heading = `World Boss: ${def.name}`;
    run.map.nodes.push(node); run.map.current = node.id;
    game.run = run;
    game._wbBack = opts.back || {};
    game.goto('room', { node }, 'none');
  }, false);
  const sc = game.scene;
  if (!sc || !sc.world || !(game.run && game.run.worldBoss === hb)) return null;
  hb.sc = sc;
  hb.upd = sc.update.bind(sc);
  return hb;
}
/** One fixed tick: the lead gets its frame for this tick, seeded random + canon options. */
function stepHunt(hb) {
  const t = hb.tick;
  input.override(WB_DEV, decodeFrame(hb.log[t] || NEUTRAL));
  hb.S.run(() => {
    hb.upd(DT);
    const o = hb.obj;
    if (o && !o.started && !o.complete && t + 1 >= WB_PRE_SECS * 60) { o.started = true; o.start(); }   // the intro can never eat the budget
    if (o && o.clockTick) o.clockTick();
  });
  hb.tick = t + 1;
}
/** The hunt's result numbers (what POST /api/wboss/result carries). */
function resultOf(hb) {
  const o = hb.obj || {}, ps = [];
  const n = Math.max(0, (o.perSec || []).length);
  for (let i = 0; i < n; i++) ps.push(o.perSec[i] || 0);
  return { dmg: o.dmg || 0, perSec: ps, ticks: hb.tick, inputs: packLog(hb.log.slice(0, hb.tick)), v: WB_V, timeUp: !!o.timeUp };
}
/** Cosmetic numbers of the finished room for the results screen (never sent). */
function statsOf(hb) {
  const o = hb.obj || {}, w = hb.sc && hb.sc.world;
  const team = (hb.spec.team || []).map((h) => ({ heroId: h.heroId, summon: !!h.summon, dmg: (o.contrib || {})[h.heroId] || 0 }));
  return { fightT: o.fightT || 0, secs: o.secs, enragedAt: o.enragedAt == null ? null : o.enragedAt, standing: w ? w.players.filter((p) => !p.dead && !p.downed && !p.out).length : 0,
    heroes: w ? w.players.length : 0, phase2: !!(o.boss && o.boss.phase === 2), team, retreated: !!o.retreated };
}
const huntOver = (hb) => { const w = hb.sc && hb.sc.world, o = w && w.objective; return !!(w && (w.over || (o && o.complete))); };
function finish(game, hb) {
  if (hb.ended) return;
  hb.ended = true;
  const o = hb.obj;
  if (o && !o.complete) { o.complete = true; o.retreated = true; }
  hb.local = resultOf(hb); hb.stats = statsOf(hb);
  if (hb.headless || hb.replay) { hb.status = 'done'; return; }
  hb.status = 'reporting';
  const post = hb.spec.post || ((body) => import('./online.js').then((m) => m.api('/api/wboss/result', { body })));
  Promise.resolve(post(Object.assign({ attemptId: hb.spec.attempt.id, token: hb.spec.attempt.token, ovAt: (OV && OV.savedAt) || null }, hb.local))).then(async (r) => {
    if (r && r.ok && r.data && r.data.outcome) {
      const O = r.data.outcome;
      if (!hb.spec.test && !r.data.repeat && !O.error && O.dmg > 0) {   // a counted hunt rolls the boss's parts, relic and pet (dynamic: the server's re-sim loads this file too)
        try { hb.huntDrops = (await import('./hunt_book_drops.js')).wbHuntDrops(game, hb.spec.boss.id, O.grade); } catch (e) { console.warn('hunt book drops', e); }
      }
      hb.outcome = O; hb.me = r.data.me; hb.status = 'done';
    }
    else { hb.status = 'error'; hb.error = (r && (r.error || (r.offline ? 'Server offline - the hunt was not saved' : ''))) || 'No answer from the server'; if (r && r.data && r.data.outcome) hb.outcome = r.data.outcome; }
  }).catch((e) => { hb.status = 'error'; hb.error = String(e && e.message || e); });
}

/** Enter the hunt room (real game). spec = /api/wboss/start answer + {boss, room, team, attempt, seed, secs, pool, me}.
 *  opts {back, sample (tests: scripted frames)} -> true when the room is up. */
export function launchWorldBoss(game, spec, opts = {}) {
  const hb = buildHunt(game, spec, opts);
  if (!hb) return false;
  const sc = hb.sc, ren = sc.render.bind(sc);
  const frame = (under) => {
    if (!under) controls(game, hb);
    if (game.scene !== sc) return;
    if (hb.stop && !hb.ended) finish(game, hb);   // Retreat: no more fight ticks (the re-sim stops on the same tick)
    if (!hb.ended && !hb.replay) hb.log[hb.tick] = under || hb.stop ? (hb.pend = {}, NEUTRAL) : sampleLocal(game, sc, hb);
    if (hb.stop) { hb.upd(DT); return; }   // the room keeps animating its end (not part of the hunt any more)
    stepHunt(hb);
    if (!hb.ended && huntOver(hb)) finish(game, hb);
  };
  sc.update = () => frame(false);
  sc.updateUnder = () => { if (!hb.ended) frame(true); };   // the hunt goes on under the pause menu (the server clock does too)
  sc.render = (ctx) => { ren(ctx); renderHints(ctx, game, hb); };
  return true;
}
/** Headless re-simulation (server verifier, tests): build the same room, feed the logged frames for exactly `ticks`
 *  ticks (or until the hunt ends) -> {dmg, ticks, perSec}. */
export function simulateHunt(game, spec, inputs, ticks, opts = {}) {
  const log = typeof inputs === 'string' ? unpackLog(inputs, 1e6) : Array.isArray(inputs) ? inputs.slice() : [];
  if (!log) return { error: 'bad input log' };
  const hb = buildHunt(game, spec, { log, headless: true, sample: null });
  if (!hb) return { error: 'cannot build the hunt room' };
  const max = Math.max(0, Math.floor(+ticks || 0)) || (spec.secs + 15) * 60;
  while (hb.tick < max && !huntOver(hb)) { stepHunt(hb); if (opts.onStep) opts.onStep(hb); }
  const out = resultOf(hb);
  input.override(WB_DEV, null);
  if (game.run && game.run.worldBoss === hb) game.run = null;
  return { dmg: out.dmg, ticks: hb.tick, perSec: out.perSec, over: huntOver(hb) };
}
/** Tests: build a hunt that is stepped by hand (sample(hb) -> frame each tick). -> {hb, step(), over(), result()} */
export function testHunt(game, spec, sample) {
  const hb = buildHunt(game, spec, { headless: true, sample });
  if (!hb) return null;
  return { hb, step() { if (hb.ended) return; hb.log[hb.tick] = sample ? sample(hb) || NEUTRAL : NEUTRAL; stepHunt(hb); if (huntOver(hb)) finish(game, hb); }, over: () => huntOver(hb), result: () => resultOf(hb) };
}

// ------------------------------------------------------------------ local input -> frames (as game/pvp.js sampleLocal)
const BTNS = ['attack', 'skill', 'ult', 'dash', 'interact'];
function localDevs() { return ['kb1'].concat(input.connected().filter((d) => String(d).startsWith('pad'))); }
function sampleLocal(game, sc, hb) {
  if (hb.sample) { const f = hb.sample(hb); hb.pend = {}; return typeof f === 'string' ? f : NEUTRAL; }
  const w = sc.world, me = w && w.players.find((p) => p.dev === WB_DEV);
  if (!w || !me || me.dead || me.out || game.overlays.length || input.textFocus) { hb.pend = {}; return NEUTRAL; }
  let mx = 0, my = 0, best = 0, aim = null;
  const held = {}, pressed = Object.assign({}, hb.pend);
  hb.pend = {};
  for (const d of localDevs()) {
    const s = input.state(d), m = Math.hypot(s.mx, s.my);
    if (m > best) { best = m; mx = s.mx; my = s.my; }
    for (const k of BTNS) { if (s[k]) held[k] = true; if (s[k + 'P']) pressed[k] = true; }
  }
  const kb = input.state('kb1');
  if (kb.aimMouse) {
    const q = w.camera.toWorld(kb.mouseX, kb.mouseY), h = me.height || 120;
    aim = { ang: Math.atan2(q.y + h * 0.42 - me.y, q.x - me.x), dist: Math.max(24, Math.hypot(q.x - me.x, q.y + h * 0.15 - me.y)) };
  } else {
    for (const d of localDevs()) { const s = input.state(d); if (d !== 'kb1' && s.aimActive) { aim = { ang: Math.atan2(s.ay, s.ax), dist: 0 }; break; } }
  }
  return encodeFrame(mx, my, held, pressed, aim);
}
function controls(game, hb) {
  if (hb.ended || input.textFocus || !game.pushOverlay) return;
  for (const d of localDevs()) { const s = input.state(d); for (const k of BTNS) if (s[k + 'P']) hb.pend[k] = true; }
  if (input.pressedKey('Escape') || input.menuAny().start) game.pushOverlay('pause', {});
}

// ------------------------------------------------------------------ HUD (mock_b_fight_hud.png)
function bar(ctx, x, y, w, h, frac, col, back = 'rgba(20,10,16,0.85)') {
  ctx.fillStyle = back; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  const f = Math.max(0, Math.min(1, frac));
  if (f > 0) { ctx.fillStyle = col; roundRect(ctx, x, y, Math.max(h, w * f), h, h / 2); ctx.fill(); }
}
function renderHuntHud(ctx, world, o, hb) {
  const spec = hb.spec, pool = spec.pool || { hp: 1, hpMax: 1, level: spec.boss.level }, b = o.boss, T = world.time || 0;
  const enraged = !!(b && b.mem && b.mem.enraged), frenzy = !!spec.boss.frenzy;
  ctx.save();
  // ---- top panel: boss name, level, room HP sliver, SERVER TOTAL bar
  const X = W / 2 - 460, Y = 8, PW = 920, PH = 136;
  const ec = elementOf(spec.boss.id).col;
  ornateFrame(ctx, X, Y, PW, PH, { r: 22, rim: frenzy ? '#ff6a6a' : '#e8b44a', glowCol: enraged || frenzy ? '#ff3040' : null, glowA: 0.15 });
  ctx.save(); ctx.beginPath(); ctx.arc(X + 62, Y + 66, 46, 0, Math.PI * 2); ctx.fillStyle = rgba(ec, 0.35); ctx.fill(); ctx.clip();
  wbFace(ctx, spec.boss.id, X + 62, Y + 66, 46);
  ctx.restore();
  ctx.beginPath(); ctx.arc(X + 62, Y + 66, 46, 0, Math.PI * 2); ctx.lineWidth = 3.5; ctx.strokeStyle = '#e8b44a'; ctx.stroke();
  text(ctx, bossName(spec.boss.id), X + 124, Y + 30, { size: 30, font: 'body', weight: 800, color: '#fff2dc', stroke: '#140a10', sw: 5, align: 'left', maxWidth: 440 });
  ctx.fillStyle = '#ffd36a'; roundRect(ctx, X + 580, Y + 14, 72, 32, 16); ctx.fill();
  text(ctx, `Lv ${spec.boss.level}`, X + 616, Y + 30, { size: 20, color: '#3a2008', sw: 0 });
  if (enraged || frenzy) {
    const a = 0.7 + 0.3 * Math.sin(T * 8), tag = enraged && frenzy ? 'ENRAGED + FRENZY' : enraged ? `ENRAGED x${rageDmgK(b)}` : 'FRENZY';
    ctx.fillStyle = rgba('#c0202a', 0.9 * a); roundRect(ctx, X + PW - 230, Y + 12, 212, 36, 18); ctx.fill();
    text(ctx, tag, X + PW - 124, Y + 31, { size: 20, color: '#fff', sw: 0, maxWidth: 200 });
  }
  if (b) bar(ctx, X + 124, Y + 54, PW - 150, 12, b.hp / Math.max(1, b.maxHp), '#ff5a5a');
  const left = Math.max(0, pool.hp - o.dmg), frac = left / Math.max(1, pool.hpMax);
  text(ctx, 'SERVER TOTAL', X + 124, Y + 92, { size: 22, color: '#7fe0b0', stroke: '#140a10', sw: 4, align: 'left' });
  shinyBar(ctx, X + 300, Y + 80, PW - 326, 24, frac, frenzy ? '#ff5a5a' : '#3ad08a', T, frenzy ? { hi: '#ffb0a0', lo: '#8a1a1a' } : {});
  text(ctx, `${fmtN(left)} / ${fmtN(pool.hpMax)}  ${Math.round(frac * 100)}%`, X + 300 + (PW - 326) / 2, Y + 93, { size: 18, font: 'body', weight: 800, color: '#fff', stroke: '#0a0610', sw: 4 });
  text(ctx, `-${fmtN(o.dmg)} ${L('from you this hunt', 'จากคุณในการล่าครั้งนี้')}`, X + PW - 26, Y + 122, { size: 17, font: 'body', weight: 700, italic: true, color: '#ffd8a0', sw: 0, align: 'right' });
  // ---- timer
  const TX = W / 2, TY = Y + PH + 34, warn = o.left <= 10;
  ornateFrame(ctx, TX - 84, TY - 32, 168, 64, { r: 18, corners: false, rim: warn || enraged ? '#ff5a5a' : '#e8b44a' });
  text(ctx, fmtT(o.started ? o.left : o.secs), TX, TY + 1, { size: 42, color: warn ? '#ff8a8a' : '#fff6e0', stroke: '#140a10', sw: 6 });
  const ea = (world.worldBoss && world.worldBoss.enrageAt) || 0;
  if (enraged) text(ctx, L(`ENRAGE since ${fmtT(ea)} - the boss hits harder and faster, and is tougher`, `คลั่งตั้งแต่ ${fmtT(ea)} - บอสตีแรง เร็ว และถึกขึ้น`), TX, TY + 48, { size: 19, font: 'body', weight: 800, color: '#ffb0a0', stroke: '#140a10', sw: 4 });
  else if (ea > 0 && o.started) text(ctx, L(`Enrage in ${fmtT(Math.max(0, ea - o.fightT))}`, `บอสคลั่งในอีก ${fmtT(Math.max(0, ea - o.fightT))}`), TX, TY + 48, { size: 18, font: 'body', weight: 800, color: '#ffe0b0', stroke: '#140a10', sw: 4 });
  // ---- YOUR DAMAGE (right)
  const RX = W - 420, RY = 430, RW = 396, RH = 176;   // (under the quest tracker)
  ornateFrame(ctx, RX, RY, RW, RH, { r: 18 });
  text(ctx, 'YOUR DAMAGE', RX + 22, RY + 28, { size: 24, color: '#ffe08a', stroke: '#140a10', sw: 4, align: 'left' });
  const me = spec.me || {};
  if (me.rank) text(ctx, `#${me.rank} ${L('this week', 'สัปดาห์นี้')}`, RX + RW - 20, RY + 28, { size: 18, font: 'body', weight: 800, color: '#f2e2c4', sw: 0, align: 'right' });
  text(ctx, fmtN(o.dmg), RX + 22, RY + 80, { size: 56, color: '#fff', stroke: '#140a10', sw: 7, align: 'left' });
  const dps = o.fightT > 1 ? o.dmg / o.fightT : 0;
  text(ctx, `${fmtN(dps)} / s`, RX + RW - 20, RY + 80, { size: 24, color: '#ffd36a', stroke: '#140a10', sw: 4, align: 'right' });
  const cfgG = spec.grades || WB_DEFAULTS.grades, par = spec.par || 1, G = gradeOf(o.dmg, spec.boss.id, { grades: cfgG, perBoss: { [spec.boss.id]: { par } } });
  const order = ['C', 'B', 'A', 'S', 'SS'], nx = order[Math.min(order.length - 1, order.indexOf(G) + 1)], need = nx === G ? cfgG.SS * par : (cfgG[nx] || 0) * par, prev = G === 'C' ? 0 : cfgG[G] * par;
  text(ctx, 'Grade', RX + 22, RY + 128, { size: 20, font: 'body', weight: 800, color: '#f2e2c4', sw: 0, align: 'left' });
  text(ctx, G, RX + 106, RY + 128, { size: 26, color: G === 'C' ? '#c8c0b0' : '#9dff8a', stroke: '#140a10', sw: 4 });
  bar(ctx, RX + 140, RY + 119, RW - 210, 18, nx === G ? 1 : (o.dmg - prev) / Math.max(1, need - prev), '#ffb84a');
  if (nx !== G) text(ctx, nx, RX + RW - 40, RY + 128, { size: 22, color: '#ffe08a', stroke: '#140a10', sw: 4 });
  text(ctx, `${nx !== G ? `${nx} ${L('at', 'ที่')} ${fmtN(need)}` : L('Top grade!', 'เกรดสูงสุด!')}${me.best ? `  ·  ${L('best', 'ดีที่สุด')} ${fmtN(me.best)}` : ''}`, RX + 22, RY + 158, { size: 17, font: 'body', weight: 700, color: '#d8c8a8', sw: 0, align: 'left' });
  // frenzy / enrage red edge vignette
  if (enraged || frenzy) { const a = 0.18 + 0.08 * Math.sin(T * 4); glow(ctx, 0, H / 2, 320, '#ff2030', a); glow(ctx, W, H / 2, 320, '#ff2030', a); }
  ctx.restore();
}
function renderHints(ctx, game, hb) {
  if (hb.ended) {
    const t = hb.status === 'reporting' ? L('Sending your damage to the server...', 'กำลังส่งดาเมจไปยังเซิร์ฟเวอร์...') : hb.status === 'done' ? L('Damage counted for the whole server!', 'ดาเมจของคุณถูกนับรวมให้ทั้งเซิร์ฟเวอร์แล้ว!') : `${L('NOT COUNTED', 'ไม่ถูกนับ')}: ${hb.error}`;
    if (t) text(ctx, t, W / 2, H - 120, { size: 26, font: 'body', weight: 800, color: hb.status === 'error' ? '#ffb0a0' : '#fff2c0', stroke: '#140a10', sw: 5 });
    return;
  }
  // (no bottom hint bar: user 2026-10-29 "เอาข้อความล่างสุดกลางจอออก" - Esc still retreats)
}
