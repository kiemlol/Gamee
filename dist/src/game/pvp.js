// PVP v2 ARENA FIGHTS (live matchmaking + replays) on the Bot Battle engine (game/bot_battle.js, 4v4).
// MANUAL PVP (user 2026-10-20: "ระบบ pvp ผู้เล่นต้องเล่นเองสิ ไม่ใช่ ออโต้สู้"): each human steers their OWN lead hero (team[0],
// their saved build) with the normal room controls (move / attack / skill / ult / dodge, keyboard + mouse or pad); the
// other heroes of both teams stay CPU. The fight is still a pure function of (seed, teams, input frames, engine version):
// one compact frame per 60 Hz tick per manual side (game/pvp_input.js) is applied through input.override(DEV[side]).
//   - LIVE (two humans, match.kind 'live'): blue lead = the joiner / attacker, red lead = the room owner. Deterministic
//     LOCKSTEP (game/pvp_net.js): every tick each client samples its local frame INPUT_DELAY ticks ahead, the frames go
//     through the server relay (HTTP, POST /api/pvp/input, ~50 ms batches + long poll), and a tick only runs once both
//     frames are here (else the fight waits: "Waiting for opponent..."; a side silent for 10 s loses by 'left'). Both
//     clients therefore play the identical fight; the server-assigned HOST reports the result (HMAC match token), the
//     other client's report confirms it. The server keeps both relayed logs for the replay.
//   - BOT / REVENGE / async attack (the defender is CPU: a PvP bot or an offline player's defense team): only the
//     attacker's client simulates; it steers the blue lead (no input delay) and reports the result as before, plus its
//     input log (packed) for the replay.
//   - REPLAY = {seed, teams, inputs {blue, red} (packed logs), result, v}: re-simulated with the recorded frames (no live
//     control; play / pause, 1x 2x 4x, skip). Old replays (v < 3, no inputs) play back as the pure auto battle they were.
// The red-side human sees the fight from red: own camera following the red team, HUD panels of the red team (runAs).
// Determinism: while the battle scene updates, Math.random is a seeded mulberry32 stream and core/math.js rng runs on the
// fight's own seeded state (render keeps the real ones; the audio + particle modules captured the real Math.random at
// load, so cosmetic particle counts never shift the stream),
// the graphics options that change what the update does (weather motes, hit-stop, bubbles, damage numbers, shake) are
// pinned to the defaults during a step (canon), the room is built synchronously (no transition frames), the run
// carries no curses / blessings / grace / mission mode and the arena biome comes from the seed. Updates always use the
// fixed DT, at any playback speed. AUTO (game/autoplay.js) never runs here (stopped at launch; autoDrives skips slot.pvpHuman).
// BLUE = match.a (the player who joined / attacked), RED = match.d (room owner / defender). spec.me = 'blue'|'red'|null.
// v4 TEAMS (user 2026-10-20): each side brings its own LDS team - up to 8 heroes + its summons (team entries with
// summon: true, splitTeam), uneven sides allowed; every hero / summon runs its owner's real build (level, AP, gear with
// +N / options, pet, skill levels; game/online.js re-reads them on every upload). MAX HP x arenaHpMul (avg level + field
// size). HP bars: the viewer's side keeps the normal party colours, the other side is red (bot_battle.js barColor).
import { OV } from '../data/overrides.js';   // the balance numbers this page plays with: the server's re-run uses the same
import { drawReticle, reticleStyle } from './reticle.js';   // the aim reticle (Options > Aim Reticle)
import { input } from '../core/input.js';
import { DT, W, H } from '../core/engine.js';
import { text, roundRect, glow } from '../core/render.js';
import { L } from '../core/i18n.js';
import { newRun, makeNode } from './run.js';
import { MAX_PARTY } from '../data/config.js';   // MYTEAM army size (PVP_MAX_HEROES)
import { activeProfile } from './profile.js';
import { reportResult, applyPenalties, online, matchStatus } from './online.js';
import { questEvent } from './quest_events.js';   // daily/weekly 'pvp' quests
import { iconButton } from '../scenes/online_ui.js';
import { Q } from '../core/quality.js';
import { rng } from '../core/math.js';   // the shared gameplay RNG (crits, dodges ...): each fight keeps its own seeded state
import { Camera } from '../core/camera.js';
import { renderHUD } from './hud.js';
import { runAs } from './bot_battle.js';
import { AUTO, stopAuto } from './autoplay.js';   // AUTO never steers a PvP hero (user 2026-10-20)
import { NEUTRAL, encodeFrame, decodeFrame, packLog, unpackLog } from './pvp_input.js';
import { COMMANDS, commandRects, giveCommand } from './command.js';   // F1-F4 orders travel in the input frames (2026-10-29)
import { Lockstep, STALL_SHOW, STALL_LONG } from './pvp_net.js';
import { wsOpen, wsPvp } from './ws.js';
import { api } from './online.js';
import { mulberry32, canonOn, canonOff } from './lockstep.js';   // shared deterministic step (World Boss hunts use it too)
export { mulberry32 };

export const REPLAY_V = 5;      // bump when the battle engine changes in a way that alters old replays (5: PvP scenes only march.js BT_ARENA_POOL; 3: manual lead heroes + input logs; 4: LDS team sizes + summons, user 2026-10-20)
export const SPEEDS = [1, 2, 4];
const ARENAS = ['forest', 'desert', 'snow', 'crystal', 'volcano', 'sky'];
const BEAT_MS = 3000;
export const ARENA_HP = 4;   // hero MAX HP multiplier in arena fights (v3: always; v4: arenaHpMul)
// TEAM SIZES (v4, user 2026-10-20: "ถ้าอีกฝ่าย lds เยอะก็ลงไป 8 ตัวรวมซัมม่อนอีก"): each side brings what its own LDS
// allows - min(MAX_PARTY, partyBase + LDS slots of the lead) heroes + summonSlots summons (game/online.js pvpTeam /
// pvpSummons, checked again by server/online.mjs cleanTeam). Team arrays carry the summons as entries with summon: true.
export const PVP_MAX_HEROES = MAX_PARTY, PVP_MAX_SUMMONS = 12;   // MYTEAM army: up to 15 heroes per side (was 8)
/** A side's team array -> {heroes, summons} (v3 teams have no summon entries). */
export function splitTeam(side) {
  const T = Array.isArray(side && side.team) ? side.team.filter((h) => h && h.heroId) : [];
  return { heroes: T.filter((h) => !h.summon).slice(0, PVP_MAX_HEROES), summons: T.filter((h) => h.summon).slice(0, PVP_MAX_SUMMONS) };
}
/** v4 MAX HP multiplier (user 2026-10-20: aim for 1-2.5 minute matches; measured with tools/pvp_teams_test.mjs
 *  --balance on CPU-vs-CPU fights). ARENA_HP x4 left geared Lv 15+ teams fighting 10-25 s (gear / +N / skill levels grow
 *  damage much faster than HP), so ARENA_HP is scaled by the average hero level of both teams (x2 up to Lv 5 -> x4
 *  from Lv 15: 8..16x MAX HP) and +6 % per fighter past 4 on the smaller side. Measured CPU-vs-CPU: 4v4 35-80 s, 8+4
 *  a side 40-180 s, a steered lead fights longer; 8+4 vs 3 stays a 15-20 s stomp (LDS is power). Pure function of the team arrays
 *  (same on every client / in replays). nb / nr = fighters (heroes + summons) per side, lv = average build level. */
export function arenaHpMul(nb, nr, lv = 5) {
  const n = Math.max(1, Math.min(nb, nr));
  const levelK = Math.max(2, Math.min(4, 2 + (Math.max(1, +lv || 1) - 5) * 0.2));
  return Math.round(ARENA_HP * levelK * (1 + Math.max(0, n - 4) * 0.06) * 100) / 100;
}
/** Average build level of every hero + summon in the given team entries. */
export function avgLevel(entries) {
  let s = 0, k = 0;
  for (const h of entries) { s += Math.max(1, Math.min(60, Math.floor(+(h && h.build && h.build.level)) || 1)); k++; }
  return k ? s / k : 1;
}
/** Virtual input devices of the two manual lead heroes (input.override per tick; never a real keyboard / pad). */
export const DEV = { blue: 'pvpB', red: 'pvpR' };
// (mulberry32 + the CANON graphics options pinned during a step: game/lockstep.js)
export const arenaOf = (seed) => ARENAS[(seed >>> 0) % ARENAS.length];

/** Server match payload ({match, blue, red}) -> arena spec for launchArena. */
export function liveSpec(payload) {
  const m = payload.match;
  return { kind: 'live', mode: m.mode, seed: m.seed >>> 0, blue: payload.blue, red: payload.red, me: m.side, match: m };
}
/** Which lead heroes are human-steered: live -> both (red only in a 'live' match vs a human), bot / revenge -> blue;
 *  replay -> the sides with a recorded input log (none = an old auto-battle replay, old: true). */
export function manualSides(spec) {
  if (!spec) return { blue: false, red: false, old: false };
  if (spec.kind === 'replay') {
    const ins = spec.replay && spec.replay.inputs;
    if (!ins || typeof ins !== 'object') return { blue: false, red: false, old: !!spec.replay };
    return { blue: typeof ins.blue === 'string', red: typeof ins.red === 'string', old: false };
  }
  const m = spec.match || {};
  return { blue: !(spec.blue && spec.blue.bot), red: m.kind === 'live' && !(spec.red && spec.red.bot), old: false };
}
/** Stored replay (GET /api/pvp/replay) -> arena spec. */
export function replaySpec(rp, me = null) {
  return { kind: 'replay', mode: rp.mode, seed: rp.seed >>> 0, blue: rp.blue, red: rp.red, me, replay: rp };
}

/**
 * Build the battle room for a spec and enter it (synchronously). opts {back: params for the lobby, post (lockstep
 * transport override, tests), sample(pv) -> frame (scripted local input, tests), delay (input delay ticks)}.
 * Headless tools can drive it with game.update(DT) and read game.run.training.pvp.
 */
export function launchArena(game, spec, opts = {}) {
  if (!game || !game.scenes || !game.scenes.room || !spec || !spec.blue || !spec.red) return false;
  // engine version of this fight: a replay keeps the one it was recorded with (v < 4: equal 4v4-capped sides, no
  // summons, ARENA_HP - exactly as those replays were played); live / bot / revenge fights use REPLAY_V
  const v = spec.kind === 'replay' ? Math.floor(+(spec.replay && spec.replay.v)) || 0 : REPLAY_V;
  let blue, red, bSum = [], rSum = [];
  if (v < 4) {
    const n = Math.min((spec.blue.team || []).length, (spec.red.team || []).length, 4);
    if (n < 1) return false;
    blue = spec.blue.team.slice(0, n); red = spec.red.team.slice(0, n);
  } else {   // v4: each side its own LDS team (uneven sides allowed) + its summons
    const B = splitTeam(spec.blue), R = splitTeam(spec.red);
    if (!B.heroes.length || !R.heroes.length) return false;
    blue = B.heroes; red = R.heroes; bSum = B.summons; rSum = R.summons;
  }
  const hpMul = v < 4 ? ARENA_HP : arenaHpMul(blue.length + bSum.length, red.length + rSum.length, avgLevel(blue.concat(bSum, red, rSum)));
  const seed = spec.seed >>> 0;
  const manual = manualSides(spec);   // which lead heroes humans steer (user 2026-10-20)
  if (AUTO.on) stopAuto(game, 'off');   // AUTO is an adventure perk: never in PvP
  // main jobs: a human side's job heroes carry that player's name (recorded in the match / replay); bot sides keep job names
  const owner = (side) => (side && side.name ? String(side.name) : null);   // bots too (2026-11-06: their job hero carries the bot's name, like a player's)
  const slots = blue.map((h, i) => (i === 0 && manual.blue ? { heroId: h.heroId, dev: DEV.blue, isBot: false, colorIdx: i } : { heroId: h.heroId, dev: 'bot' + i, isBot: true, colorIdx: i }));
  const runsBefore = game.save && game.save.stats ? game.save.stats.runs || 0 : 0;
  const real = Math.random, rnd = mulberry32(seed ^ 0x2545f491);
  for (const d of Object.values(DEV)) input.override(d, null);
  // core/math.js rng is ONE stream for the whole page (seeded from the clock): crits / dodges / misses drawn from it
  // would differ per client. A fight swaps in its own state (seeded from the match seed) around every step.
  const rngKeep = rng.state;
  let rngFight = (seed ^ 0x6c8e9cf5) >>> 0 || 1;
  rng.state = rngFight;
  Math.random = rnd;
  try {
    const run = newRun(game, { players: slots, difficulty: 'normal', seed, profile: { id: 'pvp', name: 'PVP', level: 1, stats: {} } });
    if (game.save && game.save.stats) game.save.stats.runs = runsBefore;   // a PVP fight is not an adventure run
    run.curses = {}; run.blessings = {}; run.grace = {}; run.nightmare = 0;   // nothing local may tilt the fight
    run.players.forEach((sl, i) => {
      const human = i === 0 && manual.blue;
      sl.build = blue[i].build || null; sl.profile = false; sl.isBot = !human; sl.ownerName = owner(spec.blue);
      sl.skin = (blue[i].build && typeof blue[i].build.skin === 'string' && blue[i].build.skin) || 'default';   // COSTUMES: each side wears its own costumes (never my global look)
      if (human) { sl.dev = DEV.blue; sl.pvpHuman = true; }   // the blue lead: steered by input frames (never by AUTO)
    });
    run._v3 = true; run.summons = []; run._boostsDone = true; run._staminaPaid = true;
    const pv = { kind: spec.kind, mode: spec.mode, seed, me: spec.me || null, match: spec.match || null, replay: spec.replay || null,
      blue: { id: spec.blue.id, name: spec.blue.name, score: spec.blue.score, bot: !!spec.blue.bot }, red: { id: spec.red.id, name: spec.red.name, score: spec.red.score, bot: !!spec.red.bot },
      defender: { id: (spec.me === 'red' ? spec.blue : spec.red).id, name: (spec.me === 'red' ? spec.blue : spec.red).name },
      scoreBefore: online.pvp ? online.pvp.score : null, status: spec.kind === 'replay' ? 'replay' : 'fighting', outcome: null, error: '', local: null,
      manual, tick: 0, logs: { blue: null, red: null }, net: null, stallT: 0, oldReplay: !!manual.old, v, hpMul,
      sizes: { blue: blue.length, red: red.length, blueSummons: bSum.length, redSummons: rSum.length } };
    run.training = { hero: blue[0].heroId, dev: manual.blue ? DEV.blue : 'bot0', battle: blue.length, redIds: red.map((h) => h.heroId), redBuilds: red.map((h) => h.build || null), redOwner: owner(spec.red), pick: null, pvp: pv,
      redHuman: manual.red ? { dev: DEV.red } : null,
      // ARMY LINES (user 2026-10-29: PvP "เอาให้มันเหมือนกับระบบสู้ กับผ้าเหลือง"): teams sent with their army rows stand in
      // front / middle / back lines with the row buffs (bot_battle.js placeFormation) and the HUD shows the line bar; old replays
      // without rows keep the old line-up (same fight)
      formation: blue.concat(red).some((h) => h.row) ? { pvp: true, blue: blue.map((h) => ({ row: h.row || 'mid', lineBuff: h.lineBuff || null })), red: red.map((h) => ({ row: h.row || 'mid', lineBuff: h.lineBuff || null })) } : null,   // bot_battle.js start(): the red lead is steered by input frames
      blueSummons: bSum.map((h) => ({ heroId: h.heroId, build: h.build || null, skin: (h.build && h.build.skin) || 'default' })), redSummons: rSum.map((h) => ({ heroId: h.heroId, build: h.build || null, skin: (h.build && h.build.skin) || 'default' })),   // COSTUMES: skin per summon
      view: spec.me === 'red' ? 'red' : 'blue' };   // HP bar colours: the viewer's side normal, the other red (cosmetic)
    const node = makeNode(run, 'battle', arenaOf(seed), 0, 0);
    const title = spec.kind === 'replay' ? `Replay: ${spec.blue.name} vs ${spec.red.name}` : `${spec.mode === 'hardcore' ? 'Hardcore' : 'Rank'} PVP: ${spec.blue.name} vs ${spec.red.name}`;
    delete node.mode;
    node.type = 'botbattle'; node.title = title; node.quest = title; node.heading = title; node.training = true; node.oldArena = v < 5; node.battle = blue.length; node.battleRed = red.length; node.pvpTitle = title;
    run.map.nodes.push(node); run.map.current = node.id;
    game.run = run;
    game._battleChoose = pvpChoose;
    game._battleEnd = pvpEnd;
    game._pvpLeave = pvpLeave;
    game._pvpBack = opts.back || {};
    game.goto('room', { node }, 'none');
  } finally { Math.random = real; rngFight = rng.state; rng.state = rngKeep; }
  const sc = game.scene, pv = game.run.training.pvp;
  // input logs: replay = the recorded frames; live = lockstep (my log + the opponent's, relayed); bot / revenge = my log
  const mk = pv.match && pv.match.kind;
  pv.sync = pv.kind !== 'replay' && mk === 'live' && manual.blue && manual.red && (pv.me === 'blue' || pv.me === 'red');
  if (pv.kind === 'replay') {
    const ins = (pv.replay && pv.replay.inputs) || {};
    for (const side of ['blue', 'red']) if (manual[side]) pv.logs[side] = unpackLog(ins[side]) || [];
  } else if (pv.sync) {
    const post = opts.post || ((body) => (pv.api ? pv.api('/api/pvp/input', { body }) : api('/api/pvp/input', { body })));
    pv.net = new Lockstep({ match: pv.match, post, delay: opts.delay, live: opts.post || opts.api ? null : wsOpen });
    if (!opts.post && !opts.api) wsPvp((m) => { if (m.id === pv.match.id && pv.net && game.scene === sc) pv.net.receive(m.from, m.opp, m.lag); });
    pv.logs[pv.me] = pv.net.mine; pv.logs[pv.me === 'blue' ? 'red' : 'blue'] = pv.net.opp;
  } else {
    if (manual.blue) pv.logs.blue = [];
    if (manual.red) pv.logs.red = [];   // (a live spec opened without a side: nobody steers red - neutral frames)
  }
  // the side THIS client steers (live: my side; bot / revenge: blue, the attacker)
  pv.localSide = pv.kind === 'replay' ? null : manual[pv.me] ? pv.me : (!pv.me && manual.blue ? 'blue' : null);
  pv.sample = opts.sample || null;
  pv.api = opts.api || null;
  pv.pend = {};   // presses seen since the last sampled frame (a stall must not swallow a tap)
  // arena fights between levelled, geared teams were over in 5-10 s (hero kits are tuned against monster HP pools):
  // once both teams stand in the arena every hero gets ARENA_HP x its MAX HP (same on every client) so a match lasts
  // long enough to fight it out and the ult meters get used
  const boostHp = () => {
    const w = sc.world, o = w && w.objective;
    if (pv.hpDone || !o || !o.started || !w._battle || !w._battle.red.length) return;
    pv.hpDone = true;
    // v4: the summons of both sides too (spawned with the red team; none before v4), with the field-size multiplier
    const sums = v < 4 ? [] : w.allies.concat(w._battle.redAllies).filter((p) => p.isSummon && !p.dead);
    for (const p of w.players.concat(w._battle.red, sums)) { p._testHp = Math.round(p.maxHp * (pv.hpMul - 1)); p.recalcStats(); p.hp = p.maxHp; p.hpGhost = p.hp; }
  };
  pv.ctl = { speed: 1, paused: false, skip: false, rects: {}, beatT: 0, hidden: pv.kind === 'replay' && replayBarHidden };
  const upd = sc.update.bind(sc), ren = sc.render.bind(sc);
  /** One fixed tick: each manual hero gets its frame for this tick, graphics options pinned, seeded random. */
  const stepSim = () => {
    const t = pv.tick;
    const orders = [];
    for (const side of ['blue', 'red']) { const L0 = pv.logs[side]; if (!L0) continue; const fr = decodeFrame(L0[t] || NEUTRAL); input.override(DEV[side], fr); if (fr.cmd) orders.push([side, COMMANDS[fr.cmd - 1].id]); }
    const saved = canonOn(game), rngKeep2 = rng.state;
    rng.state = rngFight; Math.random = rnd;
    try { for (const [side, id] of orders) if (sc.world) giveCommand(sc.world, id, side); upd(DT); boostHp(); } finally { Math.random = real; rngFight = rng.state; rng.state = rngKeep2; canonOff(game, saved); }
    pv.tick = t + 1;
    if (pv.onStep) pv.onStep(t);   // tests: state hashes at a given tick
  };
  pv.stepSim = stepSim;
  /** One frame of the fight. under = the pause menu is open (live: the fight goes on, my hero idles). */
  const frame = (under) => {
    const c = pv.ctl;
    if (!under) controls(game, pv);
    if (game.scene !== sc) return;
    if (pv.kind === 'live') { c.beatT = (c.beatT || 0) + DT; if (c.beatT >= BEAT_MS / 1000) { c.beatT = 0; heartbeat(pv); } }
    const o = sc.world && sc.world.objective;
    if (pv.localSide) collectPresses(pv, under);
    if (pv.kind === 'replay' && c.skip && o && !o.result) {   // skip to the end: a few thousand fixed steps per frame (stays responsive)
      for (let i = 0; i < 1500 && !o.result && game.scene === sc; i++) stepSim();
      return;
    }
    if (pv.sync) { lockstepFrame(game, sc, pv, stepSim, under); followCam(sc, pv); return; }
    if (under) return;   // bot / revenge fights (only this client simulates): the pause menu really pauses
    if (pv.kind === 'replay' && c.paused && !(o && o.result)) return;
    const k = o && o.result ? 1 : pv.kind === 'replay' ? c.speed : 1;
    for (let i = 0; i < k && game.scene === sc; i++) {
      if (pv.localSide && !(o && o.result)) pv.logs[pv.localSide][pv.tick] = sampleLocal(game, sc, pv);   // no input delay: nobody to wait for
      stepSim();
    }
    followCam(sc, pv);
  };
  sc.update = (dt) => { frame(false); void dt; };
  sc.updateUnder = (dt) => { if (pv.sync) frame(true); void dt; };   // engine.js: runs while an overlay (pause) is up
  sc.render = (ctx) => {
    markHeroes(sc, pv);
    if (pv.view === 'red' && pv.viewCam) renderRedView(ctx, sc, pv); else ren(ctx);
    renderControls(ctx, game, pv, sc);
  };
  return true;
}


const BTNS = ['attack', 'skill', 'ult', 'dash', 'interact'];
/** Real devices this player may use: keyboard 1 + mouse, every connected pad (kb2 = a local P2's keys, not used). */
function localDevs() { return ['kb1'].concat(input.connected().filter((d) => String(d).startsWith('pad'))); }
/** Remember every press since the last sampled frame (a stalled tick must not lose a tap). */
function collectPresses(pv, under) {
  if (under || input.textFocus) return;
  for (const d of localDevs()) { const s = input.state(d); for (const k of BTNS) if (s[k + 'P']) pv.pend[k] = true; }
}
/** The local player's input right now -> one frame (world-space aim: every client decodes the same thing). */
function sampleLocal(game, sc, pv) {
  if (pv.sample) { const f = pv.sample(pv); pv.pend = {}; return typeof f === 'string' ? f : NEUTRAL; }
  const w = sc.world, me = myHero(sc, pv);
  if (!w || !me || me.dead || me.out || game.overlays.length || input.textFocus) { pv.pend = {}; return NEUTRAL; }
  let mx = 0, my = 0, best = 0, aim = null;
  const held = {}, pressed = Object.assign({}, pv.pend);
  pv.pend = {};
  for (const d of localDevs()) {
    const s = input.state(d), m = Math.hypot(s.mx, s.my);
    if (m > best) { best = m; mx = s.mx; my = s.my; }
    for (const k of BTNS) { if (s[k]) held[k] = true; if (s[k + 'P']) pressed[k] = true; }
  }
  const kb = input.state('kb1');
  if (kb.aimMouse) {   // mouse: the world point under the cursor (seen through MY camera), sent as angle + distance
    const cam = pv.view === 'red' && pv.viewCam ? pv.viewCam : w.camera, q = cam.toWorld(kb.mouseX, kb.mouseY), h = me.height || 120;
    aim = { ang: Math.atan2(q.y + h * 0.42 - me.y, q.x - me.x), dist: Math.max(24, Math.hypot(q.x - me.x, q.y + h * 0.15 - me.y)) };
  } else {
    for (const d of localDevs()) { const s = input.state(d); if (d !== 'kb1' && s.aimActive) { aim = { ang: Math.atan2(s.ay, s.ax), dist: 0 }; break; } }
  }
  // F1-F4 (or a click on the order buttons): the order rides in this frame, both clients apply it on the same tick
  let cmd = 0;
  COMMANDS.forEach((c, i) => { if (input.pressedKey(c.key)) cmd = i + 1; });
  const ms = input.mouse;
  if (!cmd && ms && (input.clickStep || input._mouseHit) && ms.inside !== false) { const hit = commandRects().findIndex((r) => ms.x >= r.x && ms.x <= r.x + r.w && ms.y >= r.y && ms.y <= r.y + r.h); if (hit >= 0) cmd = hit + 1; }
  return encodeFrame(mx, my, held, pressed, aim, cmd);
}
/** Lockstep: run every tick whose two frames are here (catch up a little when the opponent is ahead), else wait. */
function lockstepFrame(game, sc, pv, stepSim, under) {
  const net = pv.net, o = sc.world && sc.world.objective;
  // a reported result (the host was a few ticks ahead) does not stop me: I play the same ticks to the same end; a
  // leave / forfeit / no contest does (the pause-free VICTORY / DEFEAT panel takes over)
  const fighting = !(o && o.result) && !(pv.outcome && !pv.local && pv.outcome.reason !== 'report');
  if (!fighting) {   // over: keep the end screen animating; flush my last frames (the other client may still need them)
    if (!net.flushed()) net.pump(true);
    if (o && o.result) stepSim();
    pv.stallT = 0;
    return;
  }
  let steps = 0;
  const max = net.ahead(pv.tick) > net.delay + 2 ? 3 : 1;
  while (steps < max && game.scene === sc && !(o && o.result)) {
    if (!net.has(pv.tick)) break;
    while (net.mine.length <= pv.tick + net.delay) net.mine.push(under ? (pv.pend = {}, NEUTRAL) : sampleLocal(game, sc, pv));
    stepSim();
    steps++;
  }
  pv.stallT = steps ? 0 : pv.stallT + DT;
  net.pump(!steps);
  if (net.status === 'done' && !pv.outcome && !pv._closedBeat) { pv._closedBeat = true; heartbeat(pv); }   // the relay says the match is decided: fetch the outcome now
}
/** The hero this client steers (or null). */
export function myHero(sc, pv) {
  const w = sc && sc.world, side = pv && pv.localSide;
  if (!w || !side) return null;
  const dev = DEV[side];
  const L0 = side === 'blue' ? w.players : (w._battle ? w._battle.red : []);
  return L0.find((p) => p.dev === dev) || null;
}
/** Cosmetic flags for overheads (YOU / rival name) + the red-side view; never read by the fight itself. */
function markHeroes(sc, pv) {
  const w = sc.world;
  if (!w || !w._battle) return;
  for (const p of w.players.concat(w._battle.red)) {
    if (p.isBot || p._pvpMarked) continue;
    p._pvpMarked = true;
    const side = p.dev === DEV.red ? 'red' : 'blue';
    p._pvpLocal = pv.localSide === side; p._pvpRemote = !p._pvpLocal;
    p._pvpName = side === 'red' ? pv.red.name : pv.blue.name;
  }
  if (pv.localSide === 'red' && !pv.view && w._battle.red.length) {   // the red player: own camera + red HUD panels
    pv.view = 'red';
    const c0 = w.camera, cam = pv.viewCam = new Camera(c0.game);
    cam.minZoom = c0.minZoom; cam.baseZoom = c0.baseZoom; cam.margin = c0.margin;
    pv.redSlots = w._battle.red.map((p) => p.slotData).filter(Boolean);
    cam.update(0, w._battle.red, w.arena.view); cam.snap();
  }
}
/** Red view camera: follows the red team (outside the seeded fight step; mirrors the fight camera's shake / kick). */
function followCam(sc, pv) {
  const w = sc.world, cam = pv.viewCam;
  if (!cam || !w || !w._battle) return;
  const alive = w._battle.red.filter((p) => !p.dead && !p.out && !p.downed);
  cam.update(DT, alive.length ? alive : w.players.filter((p) => !p.dead && !p.out), w.arena.view);
  const c0 = w.camera;
  cam.sx = c0.sx; cam.sy = c0.sy; cam.kickX = c0.kickX; cam.kickY = c0.kickY;
}
/** The room render seen from red: my camera, the red team's HUD panels (world seen from red), the shared team plate. */
function renderRedView(ctx, sc, pv) {
  const w = sc.world, c0 = w.camera, run = w.run, P0 = run && run.players;
  w.camera = pv.viewCam;
  try {
    w.render(ctx);
    if (sc.intro && !w.over && w.letterbox < 0.3 && sc._renderIntro) sc._renderIntro(ctx);
    if (run && pv.redSlots && pv.redSlots.length) run.players = pv.redSlots;
    try { runAs(w, 'red', () => renderHUD(ctx, w)); } finally { if (run) run.players = P0; }
    if (w.objective && w.objective.renderHUD) w.objective.renderHUD(ctx);
  } finally { w.camera = c0; }
}

// server calls of a fight: online.js by default; opts.api (tests: a second client with its own session) overrides
const reportOf = (pv, res) => (pv.api ? pv.api('/api/pvp/result', { body: Object.assign({ id: pv.match.id, token: pv.match.token }, res) }) : reportResult(pv.match, res));
const statusOf = (pv) => (pv.api ? pv.api('/api/pvp/match?id=' + encodeURIComponent(pv.match.id)) : matchStatus(pv.match.id));
/** Live fights (every BEAT_MS of game time): keep the server's heartbeat fresh; pick up a forfeit / left outcome from the opponent. */
function heartbeat(pv) {
  if (!pv.match || pv.status === 'done') return;
  statusOf(pv).then((r) => {
    if (!r || !r.ok || !r.data) return;
    pv.oppFresh = r.data.oppFresh !== false;
    if (r.data.outcome && !pv.outcome) { pv.outcome = r.data.outcome; if (r.data.pvp) online.pvp = r.data.pvp; if (pv.status !== 'reporting') pv.status = 'done'; }
  });
}

/** Replay keys / clicks: Space pause, 1 / 2 / 4 speed, E skip, Esc back. Fights: Esc / pad Start = the pause menu
 *  (Forfeit Match; a live fight keeps running under it - frame(under)), Enter continues once the match was decided by
 *  a leave / forfeit. */
function controls(game, pv) {
  const c = pv.ctl, P = input.mouse || { x: -1, y: -1 }, click = !!(input.menu('kb1') || {}).click;
  const hit = (r) => r && click && P.x >= r.x && P.x <= r.x + r.w && P.y >= r.y && P.y <= r.y + r.h;
  if (pv.kind === 'replay') {
    // user 2026-10-20: hide the replay toolbar for clean VOD recordings - small corner icon / H key toggles it
    if (input.pressedKey('KeyH') || hit(c.rects.hide)) { c.hidden = !c.hidden; replayBarHidden = c.hidden; return; }
    const done = !!(game.scene && game.scene.world && game.scene.world.objective && game.scene.world.objective.result);
    if (c.hidden && !done) {   // toolbar hidden: its buttons are gone, the keys still work (Space / 1 2 4 / E / Esc)
      if (input.pressedKey('Space') || input.pressedKey('KeyP')) c.paused = !c.paused;
      if (input.pressedKey('Digit1')) c.speed = 1;
      if (input.pressedKey('Digit2')) c.speed = 2;
      if (input.pressedKey('Digit4') || input.pressedKey('Digit3')) c.speed = 4;
      if (input.pressedKey('KeyE') || input.pressedKey('End')) c.skip = true;
      if (input.pressedKey('Escape') || (input.menuAny().back && !input.pressedKey('Escape'))) { pvpChoose(game); }
      return;
    }
    if (input.pressedKey('Space') || input.pressedKey('KeyP') || hit(c.rects.play)) c.paused = !c.paused;
    if (input.pressedKey('Digit1') || hit(c.rects.s1)) c.speed = 1;
    if (input.pressedKey('Digit2') || hit(c.rects.s2)) c.speed = 2;
    if (input.pressedKey('Digit4') || input.pressedKey('Digit3') || hit(c.rects.s4)) c.speed = 4;
    if (input.pressedKey('KeyE') || input.pressedKey('End') || hit(c.rects.skip)) c.skip = true;
    const m = input.menuAny();
    if (input.pressedKey('Escape') || hit(c.rects.exit) || (m.back && !input.pressedKey('Escape'))) { pvpChoose(game); return; }
  } else if (pv.outcome && !pv.local && (pv.outcome.reason === 'left' || pv.outcome.reason === 'forfeit')) {
    const m = input.menuAny();
    if (m.confirm || hit(c.rects.cont)) pvpChoose(game);
  } else if (pv.localSide && !pv.local && !input.textFocus && game.pushOverlay) {
    // the manual hero's Pause button never reaches the fight (input frames carry no pause): open the menu here
    if (input.pressedKey('Escape') || input.menuAny().start) game.pushOverlay('pause', {});
  }
}
function renderControls(ctx, game, pv, sc) {
  const c = pv.ctl, P = input.mouse || { x: -1, y: -1 }, o = sc.world && sc.world.objective;
  const inR = (r) => P.x >= r.x && P.x <= r.x + r.w && P.y >= r.y && P.y <= r.y + r.h;
  const btn = (r, label, on, key) => iconButton(ctx, r, label, key || null, { hot: inR(r), sel: on, color: on ? '#c89a2a' : '#3a2a4a', size: 24, iconSize: 44 });
  // side banner (who is who)
  if (!(o && o.result)) {
    ctx.save();
    const y = 46;
    ctx.fillStyle = 'rgba(10,6,16,0.72)'; roundRect(ctx, W / 2 - 430, y - 24, 860, 48, 14); ctx.fill();
    const tag = (side) => (pv.me === side ? ' (YOU)' : '');
    text(ctx, `${pv.blue.name}${tag('blue')}`, W / 2 - 40, y + 1, { size: 24, color: '#7fc0ff', stroke: '#0a0610', sw: 5, align: 'right', maxWidth: 360 });
    text(ctx, 'VS', W / 2, y + 1, { size: 26, color: '#ffe08a', stroke: '#0a0610', sw: 5 });
    text(ctx, `${pv.red.name}${tag('red')}`, W / 2 + 40, y + 1, { size: 24, color: '#ff8a90', stroke: '#0a0610', sw: 5, align: 'left', maxWidth: 360 });
    ctx.restore();
  }
  if (pv.kind === 'replay' && c.hidden && !(o && o.result)) {   // toolbar hidden (VOD mode): only the small show icon in the corner
    c.rects = { hide: { x: 18, y: H - 262, w: 56, h: 56 } };
    barToggle(ctx, c.rects.hide, true, inR(c.rects.hide));
    return;
  }
  if (pv.kind === 'replay') {
    const y = H - 96, x0 = W / 2 - 450;
    c.rects = { play: { x: x0, y, w: 170, h: 60 }, s1: { x: x0 + 190, y, w: 90, h: 60 }, s2: { x: x0 + 290, y, w: 90, h: 60 }, s4: { x: x0 + 390, y, w: 90, h: 60 },
      skip: { x: x0 + 500, y, w: 190, h: 60 }, exit: { x: x0 + 710, y, w: 190, h: 60 } };
    if (o && o.result) { c.rects = { exit: c.rects.exit }; }
    ctx.save();
    if (!(o && o.result)) {
      ctx.fillStyle = 'rgba(5,3,10,0.6)'; roundRect(ctx, x0 - 20, y - 46, 940, 126, 18); ctx.fill();
      text(ctx, (pv.oldReplay ? L('REPLAY - re-simulated from the saved seed and teams', 'รีเพลย์ - จำลองใหม่จากซีดและทีมที่บันทึกไว้') : L('REPLAY - re-simulated from the saved seed, teams and inputs', 'รีเพลย์ - จำลองใหม่จากซีด ทีม และการกดของผู้เล่นที่บันทึกไว้')), W / 2, y - 22, { size: 20, font: 'body', weight: 800, color: '#ffe08a', sw: 0 });
      btn(c.rects.play, c.paused ? 'Play' : 'Pause', c.paused, 'replay');
      btn(c.rects.s1, '1x', c.speed === 1); btn(c.rects.s2, '2x', c.speed === 2); btn(c.rects.s4, '4x', c.speed === 4);
      btn(c.rects.skip, 'Skip to End', false);
    } else if (pv.replay && pv.replay.result) {
      const same = pv.local && pv.local.winner === pv.replay.result.winner;
      text(ctx, same ? L('Replay matches the recorded result.', 'รีเพลย์ตรงกับผลที่บันทึกไว้') : L('Recorded result differs (older game version?)', 'ผลที่บันทึกไว้ต่างออกไป (เวอร์ชันเกมเก่า?)'), W / 2, 60, { size: 22, font: 'body', weight: 800, color: same ? '#9dff8a' : '#ffb0a0', stroke: '#0a0610', sw: 4 });
    }
    btn(c.rects.exit, 'Exit', false, 'back');
    c.rects.hide = { x: 18, y: H - 262, w: 56, h: 56 };   // above the front-line cards (user 2026-10-30: was on top of ทัพหน้า)
    barToggle(ctx, c.rects.hide, false, inR(c.rects.hide));
    ctx.restore();
  } else if (pv.outcome && !pv.local && (pv.outcome.reason === 'left' || pv.outcome.reason === 'forfeit')) {
    const won = pv.outcome.result !== 'lose';
    ctx.save();
    ctx.fillStyle = 'rgba(5,3,10,0.7)'; ctx.fillRect(0, H / 2 - 120, W, 240);
    glow(ctx, W / 2, H / 2 - 40, 400, won ? '#ffcf70' : '#ff3a4a', 0.25);
    text(ctx, won ? 'VICTORY' : 'DEFEAT', W / 2, H / 2 - 50, { size: 84, color: won ? '#ffe08a' : '#ff6a6a', stroke: '#140a10', sw: 10 });
    text(ctx, won ? L('Your opponent left the arena - you win by forfeit.', 'คู่ต่อสู้ออกจากสนาม - คุณชนะโดยปริยาย')
      : L('Your game stopped answering the arena - the match counts as a loss.', 'เกมของคุณขาดการเชื่อมต่อกับสนาม - นับเป็นการแพ้'), W / 2, H / 2 + 20, { size: 28, font: 'body', weight: 800, color: '#fff2e0', stroke: '#140a10', sw: 5 });
    c.rects.cont = { x: W / 2 - 150, y: H / 2 + 56, w: 300, h: 56 };
    btn(c.rects.cont, 'Continue', true, 'vs');
    ctx.restore();
  } else if (pv.localSide && !(o && o.result)) {
    renderPlayHud(ctx, game, pv, sc);
  }
  if (pv.kind === 'replay' && pv.oldReplay && !(o && o.result) && !c.hidden) {
    text(ctx, L('Old replay format - played back as an auto battle', 'รีเพลย์รูปแบบเก่า - เล่นย้อนแบบต่อสู้อัตโนมัติ'), W / 2, 92, { size: 20, font: 'body', weight: 800, color: '#ffd8a0', stroke: '#0a0610', sw: 4 });
  }
}
/** Replay toolbar show / hide toggle (user 2026-10-20): a small corner icon - toolbar glyph + eye; hidden = faint so it
 *  barely shows in a VOD, full on hover. Remembered for the next replay this session (replayBarHidden). */
let replayBarHidden = false;
function barToggle(ctx, r, hidden, hot) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  ctx.save();
  ctx.globalAlpha *= hidden && !hot ? 0.35 : 1;
  if (hot) glow(ctx, cx, cy, r.w, '#ffe08a', 0.35);
  ctx.fillStyle = 'rgba(10,6,16,0.75)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = hot ? '#ffe08a' : 'rgba(255,224,138,0.6)'; ctx.stroke();
  ctx.fillStyle = '#ffe08a';   // three toolbar bars
  for (let i = 0; i < 3; i++) { roundRect(ctx, cx - 16, cy - 13 + i * 9, 32, 5, 2.5); ctx.fill(); }
  if (!hidden) {   // visible: a slash = "hide it"
    ctx.strokeStyle = '#ff8a90'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 18, cy + 16); ctx.lineTo(cx + 18, cy - 16); ctx.stroke();
  }
  if (hot) text(ctx, hidden ? L('Show controls (H)', 'แสดงแถบควบคุม (H)') : L('Hide controls (H)', 'ซ่อนแถบควบคุม (H)'), r.x + r.w + 12, cy, { size: 18, font: 'body', weight: 800, color: '#ffe08a', stroke: '#0a0610', sw: 4, align: 'left' });
  ctx.restore();
}
/** Manual fight HUD extras: mouse reticle, controls hint, the lockstep "Waiting for opponent..." stall pill (my hero's
 *  YOU marker: bot_battle.js battleOverhead; my HP / skill / ult panel: the room HUD, red view: renderRedView). */
function renderPlayHud(ctx, game, pv, sc) {
  const me = myHero(sc, pv), w = sc.world;
  const pad = input.lastKind === 'pad', dev = pad ? (input.connected().find((d) => String(d).startsWith('pad')) || 'kb1') : 'kb1';
  input.alias[DEV[pv.localSide]] = dev;   // HUD key prompts of my panel follow the device I play with
  ctx.save();
  // mouse reticle where the frames aim (keyboard + mouse player)
  const kb = input.state('kb1');
  if (!pad && kb.aimMouse && me && !me.dead && !me.out && !game.overlays.length) {
    drawReticle(ctx, kb.mouseX, kb.mouseY, w ? w.time : 0, reticleStyle(game), pv.localSide === 'red' ? '#ff8a90' : '#7fc0ff');   // the player's reticle (Options)
  }
  // (no controls hint bar: it covered the line cards - user 2026-10-30: "เอาแถบข้อความดำๆ ออกมันบัง ใน pvp")
  // lockstep stall: the opponent's input has not arrived yet
  if (pv.sync && pv.stallT >= STALL_SHOW && !pv.outcome) {
    const long = pv.stallT >= STALL_LONG, y = 214, t = (game && game.time) || 0;
    ctx.fillStyle = 'rgba(10,6,16,0.86)'; roundRect(ctx, W / 2 - 300, y - 30, 600, 60, 18); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = long ? '#ff8a70' : '#ffe08a'; ctx.stroke();
    for (let i = 0; i < 8; i++) {   // spinner
      const a = t * 6 + i * (Math.PI / 4);
      ctx.globalAlpha = 0.25 + 0.75 * (i / 7);
      ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(W / 2 - 250 + Math.cos(a) * 12, y + Math.sin(a) * 12, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const secs = Math.floor(pv.stallT);
    text(ctx, long ? L('Opponent not responding - the arena will decide...', 'คู่ต่อสู้ไม่ตอบสนอง - สนามกำลังตัดสิน...') : `${L('Waiting for opponent...', 'กำลังรอคู่ต่อสู้...')}${secs >= 1 ? ` ${secs}s` : ''}`,
      W / 2 + 20, y + 1, { size: 26, font: 'body', weight: 800, color: long ? '#ffb0a0' : '#fff2e0', stroke: '#0a0610', sw: 4, maxWidth: 500 });
  }
  ctx.restore();
}

/** bot_battle.js end(): live -> report (host decides; the other client confirms); replay -> compare. */
export function pvpEnd(game, info) {
  const pv = game && game.run && game.run.training && game.run.training.pvp;
  if (!pv || pv.local) return;
  const res = { ovAt: (OV && OV.savedAt) || null, winner: info.result === 'win' ? 'blue' : 'red', fightT: Math.round(info.fightT * 10) / 10, blueAlive: info.blueAlive, redAlive: info.redAlive, timeUp: !!info.timeUp,
    v: REPLAY_V, ticks: pv.tick + 1 };   // ticks: the fight ended in tick #pv.tick (frames 0..tick were used)
  // only this client simulated (bot / revenge): its own input log goes into the replay (live: the server's relay copy)
  if (pv.kind !== 'replay' && !pv.sync && pv.localSide && pv.logs[pv.localSide]) res.inputs = { [pv.localSide]: packLog(pv.logs[pv.localSide].slice(0, res.ticks)) };
  pv.local = res;
  if (pv.kind === 'replay') { pv.status = 'replay-done'; return; }
  if (pv.status === 'done' && pv.outcome) return;   // opponent already left / forfeited
  pv.status = 'reporting';
  return reportOf(pv, res).then(async (r) => {
    if (r.ok && r.data && r.data.pending) {   // non-host: wait for the host's report (or the server's fallback)
      for (let i = 0; i < 40 && !pv.outcome; i++) {
        await new Promise((ok) => setTimeout(ok, 1500));
        const s = await statusOf(pv);
        if (s && s.ok && s.data && s.data.outcome) { pv.outcome = s.data.outcome; if (s.data.pvp) online.pvp = s.data.pvp; }
      }
    } else pv.outcome = (r.data && r.data.outcome) || pv.outcome;
    pv.status = pv.outcome ? 'done' : 'error';
    pv.error = pv.outcome ? '' : (r.offline ? 'Server offline - result not saved' : (r.error || 'No result from the server'));
    if (r.data && r.data.pvp) online.pvp = r.data.pvp;
    if (pv.outcome) { try { const p = activeProfile(game); if (p) { questEvent(p, 'pvp'); if (game.persist) game.persist(); } } catch (e) { /* quests are optional */ } }
    if (pv.outcome && pv.outcome.itemsLost && pv.outcome.itemsLost.length) { try { pv.removed = await applyPenalties(game); } catch (e) { /* lobby retries */ } }
  });
}
/** Battle end menu (one button): Continue -> PVP lobby (result panel / history tab for replays). */
export function pvpChoose(game) {
  const pv = game.run && game.run.training && game.run.training.pvp;
  const back = game._pvpBack || {};
  for (const side in DEV) { input.override(DEV[side], null); delete input.alias[DEV[side]]; }
  if (pv && pv.net) pv.net.closed = true;
  game.run = null;
  game._battleEnd = null; game._pvpLeave = null; game._battleChoose = null;
  game.goto('pvplobby', Object.assign({}, back, pv && pv.kind !== 'replay' ? { result: pv } : {}), 'fade');
  return true;
}
/** pause > Forfeit Match: report a forfeit (a loss) and go back to the lobby. */
export function pvpLeave(game) {
  const pv = game.run && game.run.training && game.run.training.pvp;
  if (pv && pv.kind !== 'replay' && pv.status === 'fighting' && pv.match) {
    pv.status = 'reporting';
    reportOf(pv, { result: 'forfeit' }).then((r) => {
      pv.status = r.ok ? 'done' : 'error'; pv.outcome = (r.data && r.data.outcome) || null; pv.error = r.ok ? '' : r.error;
      if (r.data && r.data.pvp) online.pvp = r.data.pvp;
    });
  }
  return pvpChoose(game);
}
