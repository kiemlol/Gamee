// Room scene (Room agent): builds the World for a map node, runs it with the HUD, plays the quest intro (the HUD
// draws the "QUEST START" sticker on 'roomStart'; this scene adds the quest-name card under it), pause on any
// hero's Pause, room-clear celebration (slow-mo, flash, confetti, everyone revived at 25 %, reward feathers flying
// into the HUD counter; the HUD stamps "CLEAR!") or defeat, then writes hp/sanity/energy back to run.players and
// hands over to run.afterRoom(game, result). params {node} (default: the run's current node).
// V2: a "Wild Rift" node (node.wild = biome id) is fought in that biome's arena / monster pool; every room end appends
// run.roomLog {type, biome, act, result, time, phase (strongest day/night phase seen), endPhase, kills, wild, node}
// and adds its time to run.roomTime (seconds inside rooms, pause excluded); the Blood Moon / Dusk feather bonus flies
// in with the room reward; the music follows the phase (Blood Moon -> boss track).
// V3: after the World is built, every hero whose build has a pet gets its follower (game/pet.js) and the run's summons
// join as AI allies (spirit.spawnSummons, STATS); a WON room rolls its loot (data/items.rollRoomLoot) into run.loot
// (granted to the inventory on the Results screen) and pops "LOOT xN" over the party.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, glow, rgba } from '../core/render.js';
import { createCanvas } from '../core/env.js';
import { clamp, easeOutCubic, rng } from '../core/math.js';
import { World } from '../game/world.js';
import { renderHUD } from '../game/hud.js';
import { spawnFeathers, spawnHealMote } from '../game/pickups.js';
import { currentNode, afterRoom, feathersFor, finishRun } from '../game/run.js';
import { ROOM, REVIVE, GAME_RULES } from '../data/config.js';
import { phaseMusic } from '../game/daynight.js';
import * as spirit from '../game/spirit.js';
import { spawnPartyPets } from '../game/pet.js';
import { watchCompanions } from '../game/companion.js';
import { rollRoomLoot, makeRand, RARITIES, lootLeft, runDropRate } from '../data/items.js';   // runDropRate: GAME_RULES.dropRate (Adventure x0.5)
import { bossScrollDrops } from '../game/forge.js';   // Blacksmith scrolls from every boss
import { runStarRoll, STAR_REWARD } from '../data/shop.js';
import { MODE } from '../game/mode_hook.js';   // optional mission modes (MODE.api null when src/game/modes/ is absent)
import { scoreboardKey } from '../game/scoreboard.js';
import { journalHover } from '../game/hud_widgets.js';   // V5.2 TAB journal icon under the Silver Tokens (click = open)
import { exploreRoomSetup, exploreRoomEnd } from '../game/explore_battle.js';   // Explore v2 room battles
import { roomDrops, starChance, starRollWith, OV } from '../data/overrides.js';   // dev Balance Editor: edited drop lists
import { tutorialRoomEnd } from '../game/tutorial.js';   // new-adventurer tutorial battle (node type 'tutorial')
import { storyRoomSetup, storyRoomEnd } from '../game/story_room.js';   // STORY mode stages (run.story)
import { wbRoomSetup, wbRoomEnd } from '../game/wb_fight.js';   // WORLD BOSS hunts (run.worldBoss)
import { marchArena, marchRoomSetup, battleArena } from '../game/march.js';
import { activeProfile, armyRows } from '../game/profile.js';   // army lines for every side-view fight
import { updateCommands } from '../game/command.js';   // MARCH adventure (run.march): long strip, 3 stages + boss

const INTRO_IN = 0.4, INTRO_OUT = 2.1;
const WIN_HOLD = 3.0, LOSE_HOLD = 3.4;
const CHEERS = ['The field is ours!', 'The enemy is routed!', 'For the people!', 'Sound the victory drums!'];

let BAND = null;
/** Horizontal dark band (transparent at both ends) behind the intro title — cached. */
function bandSprite() {
  if (BAND !== null) return BAND;
  BAND = createCanvas(512, 64);
  if (!BAND) return BAND;
  const g = BAND.getContext('2d');
  try {
    const grd = g.createLinearGradient(0, 0, 512, 0);
    grd.addColorStop(0, 'rgba(8,5,12,0)'); grd.addColorStop(0.2, 'rgba(8,5,12,0.78)'); grd.addColorStop(0.8, 'rgba(8,5,12,0.78)'); grd.addColorStop(1, 'rgba(8,5,12,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 64);
  } catch (e) { /* */ }
  return BAND;
}

/** Every fight room uses the side-view battle (user 2026-10-29: "ระบบสู้นี้จะใช้แทนทั้งเกมเลย") - except the camp rooms (camp / campsakura / campfort: town walk, farm) and
 *  ?oldarena=1 (compare with the old top-down rooms). */
function sideRoom(node) {
  let old = false; try { old = new URLSearchParams(location.search).get('oldarena') === '1'; } catch (e) { old = false; }
  if (typeof process !== 'undefined' && process.env && process.env.MTW_OLD_ARENA) old = true;   // headless tests: compare with the old rooms
  return !old && !String(node.wild || node.biome || '').startsWith('camp') && !node.oldArena;
}

export default class RoomScene {
  constructor(game) {
    this.game = game; this.world = null; this.left = false;
    this.t = 0; this.endT = 0; this.ended = null;
    this.featherAdded = 0; this.feathersFlying = 0; this.featherPop = 0;
    this.redirect = null;
    this.roomT = 0; this.kills = 0; this.phaseBonus = 0; this.logged = false;
  }

  enter(params = {}) {
    const g = this.game;
    const node = params.node || currentNode(g.run) || { type: 'battle', biome: 'forest', title: 'Lost in a Forest', col: 0 };
    this.node = node;
    if (node.type === 'event' || node.type === 'rest') { this.redirect = node.type === 'event' ? ['nightmare', { source: 'event' }] : ['rest', {}]; return; }
    // ARMY LINES everywhere (user 2026-10-29: "ปรับให้เป็น เหมือนกันทุกการสู้"): a side-view fight whose heroes carry no army row yet
    // (Expedition, Tutorial ...) takes each hero's row + buff from the army page, so they stand front / middle / back (world.js
    // lineUpArmy) with the line bar at the bottom like the march. Not the seeded fights (World Boss / PvP: rows come in their spec).
    if (!node.march && sideRoom(node) && g.run && !g.run.worldBoss && !g.run.training) {
      const prof = activeProfile(g), R = prof ? armyRows(prof) : null;
      if (R) for (const sl of g.run.players || []) if (sl && !sl.row && R.rowOf[sl.heroId]) { sl.row = R.rowOf[sl.heroId]; sl.lineBuff = R.buffs[sl.row] || null; }
    }
    const w = this.world = new World(g, Object.assign({ biomeId: node.wild || node.biome || 'forest', node }, node.march ? { arena: marchArena(node.march), phase: node.phase || 'day', cycle: false } : node.training || node.wboss ? { phase: 'day', cycle: false } : node.story ? { phase: node.night ? 'night' : 'day', cycle: false } : {},
      !node.march && sideRoom(node) ? { arena: battleArena(node), cycle: false } : {}));   // THE NEW BATTLE SYSTEM everywhere (game/march.js battleArena)   // Training Arena: always daytime
    w.roomScene = this;
    if (node.mode && MODE.api) MODE.api.setup(w, node);   // mission mode room: swaps in the mode objective
    if (g.run && g.run.explore) exploreRoomSetup(w, node);   // Explore battle: location monsters (game/explore_battle.js)
    if (g.run && g.run.story) storyRoomSetup(w, node);   // STORY stage: its objective, monsters and companion (game/story_room.js)
    if (g.run && g.run.worldBoss) wbRoomSetup(w, node);
    if (node.march) marchRoomSetup(w, node);   // MARCH: stages / waves / formation march (game/march.js)   // WORLD BOSS hunt: 90 s timer, server pool, damage counter (game/wb_fight.js)
    this.roomT = 0; this.kills = 0; this.phaseBonus = 0; this.logged = false;
    w.events.on('kill', (d) => { if (!w.over && d && d.enemy && !d.enemy.ignoreCount) this.kills++; });
    // HEAL ORBS (user 2026-10-29: "มอนเตอร์ที่ตายมีโอกาสดรอปเลือด15% เป็นแสงกลมเรืองแสงสีเขียวที่เก็บแล้วได้เลือด +20 ตัวอีลิด +50"): every
    // side-view fight except the seeded ones (World Boss / PvP); chance + HP in the หลังบ้าน Rules tab (Battle heal)
    if (w.arena.sideView && !(g.run && (g.run.worldBoss || (g.run.training && g.run.training.pvp)))) w.events.on('kill', (d) => {
      const e = d && d.enemy;
      if (!e || e.ignoreCount || e.team === 'player' || !rng.chance(GAME_RULES.healOrbChance != null ? GAME_RULES.healOrbChance : 0.15)) return;
      const big = e.elite || e.boss || (e.def && e.def.boss);
      spawnHealMote(w, e.x, e.y - 10, { heal: big ? (GAME_RULES.healOrbEliteHp || 50) : (GAME_RULES.healOrbHp || 20), sanity: 0, life: 14, magnet: false });   // no magnet (user 2026-10-30: HP rose by itself mid-fight) - walk onto the orb
    });
    this.killIds = {};   // monster id -> kills (custom per-kill drops, data/overrides.js)
    w.events.on('kill', (d) => { const id = d && d.enemy && (d.enemy.type || (d.enemy.def && d.enemy.def.id)); if (id) this.killIds[id] = (this.killIds[id] || 0) + 1; });
    w.events.on('phaseChange', () => { if (g.audio && !w.over && w.arena.music !== null) g.audio.music(phaseMusic(w.arena.music || 'battle', w)); });
    const a = w.arena;
    if (a.minZoom) { w.camera.minZoom = Math.max(w.camera.minZoom || 0.72, a.minZoom); w.camera.update(0, w.players, a.view); w.camera.snap(); }
    if (a.sideView) { w.camera.baseZoom = 1.15; w.camera.minZoom = 1.15; w.camera.margin = 160; w.camera.fixY = a.total.h * 0.48; w.camera.update(0, w.players, a.view); w.camera.snap(); }   // BATTLE TEST side view: a little closer, the sky + field in frame   // BATTLE TEST side view: closer on the fight (bigger heroes)
    for (const s of a.lightSources || []) w.addLightSource(Object.assign({}, s));
    if (a.sideView && !node.march && !node.training) for (const p of w.players) p.renderOverhead = () => {};   // like the march: no H tag / bar on the body - HP lives on the bottom line cards (hud_skillbar.js)
    if (!node.training) this._companions(w);   // Training Arena: no summons / pets (clean DPS numbers)
    else { try { watchCompanions(w); } catch (e) { console.warn('[room] companions failed', e); } }   // ...but hero-kit companions (Pip, bear, Kuri, Tofu) are part of the hero: dummies + Bot Battle / PVP (red side: bot_battle.js start)
    this.intro = w.objective && w.objective.intro ? w.objective.intro : null;
    if (this.intro && g.audio) g.audio.sfx('ui_card', { vol: 0.7 });
  }

  /** V3: summons (STATS' spirit.spawnSummons, if present) + pet followers. Cosmetic failures never break a room. */
  _companions(w) {
    const run = this.game.run;
    try { if (run && typeof spirit.spawnSummons === 'function' && Array.isArray(run.summons) && run.summons.length) spirit.spawnSummons(w, run); }
    catch (e) { console.warn('[room] spawnSummons failed', e); }
    try { spawnPartyPets(w); } catch (e) { console.warn('[room] pets failed', e); }
  }

  /** V3: loot of a won room -> run.loot (deterministic per run seed + room index). V10: 20 % per room, 1-3 items,
   *  capped at 3 per act and 9 per run (items.lootLeft); each entry is tagged with its act (`_act`, stripped by grantLoot). */
  _loot(w, cx, cy) {
    const run = this.game.run;
    if (!run || !this.node || this.node.tutorial || run.story || run.worldBoss) return;
    if (run.explore && run.explore.exd) return;   // new-monster trip battle: its loot is the trip's (MTW_FOES loot), never old-game room drops   // (World Boss: rewards come by mail)   // the tutorial battle drops nothing (Starter Pack instead); STORY: own rewards (story_mode.js)
    const idx = (run.roomLog || []).length;
    const rand = makeRand(((run.seed >>> 0) ^ 0x10075) + idx * 7919);
    const rate = runDropRate(run);   // Adventure item drop rule (config GAME_RULES.dropRate, 0.5 = half); Explore / Training: 1
    const got = rollRoomLoot(rand, { type: this.node.type, act: run.act || 0, difficulty: run.difficulty, biome: w.biomeId, vol: run.explore ? run.explore.vol : undefined, left: lootLeft(run), rate });   // V9: Explore page loot
    // Blacksmith: every boss room also rolls the Anti-Break / Option Lock Scroll (12 % x rate each, own seeded stream, outside the caps)
    if (this.node.type === 'boss') got.push(...bossScrollDrops(makeRand(((run.seed >>> 0) ^ 0xf0763) + idx * 104723), rate));
    // dev Balance Editor: monsters with an edited drop list give exactly that list (own seeded stream, data/overrides.js; chances x rate)
    if (OV.active && this.killIds) { const fin = roomDrops(this.killIds, got, makeRand(((run.seed >>> 0) ^ 0xd209b) + idx * 7907), rate); if (fin !== got) got.splice(0, got.length, ...fin); }
    if (!got.length) return;
    for (const e of got) e._act = run.act || 0;
    (run.loot || (run.loot = [])).push(...got);
    const best = got.reduce((b, e) => (e.rarity && (!b || RARITIES[e.rarity].tier > RARITIES[b].tier) ? e.rarity : b), null);
    const n = got.reduce((a, e) => a + (e.base ? 1 : e.n || 1), 0);
    w.fx.number(cx, cy - 250, 0, { text: `LOOT x${n}`, color: best ? RARITIES[best].glow : '#ffe08a' });
  }

  /** V4.2: '+1 Star Token!' pop near the boss when this boss room's seeded 25 % roll hit (see _log). */
  _starPop(w, cx, cy) {
    const log = this.game.run && this.game.run.roomLog;
    const e = log && log[log.length - 1];
    if (!e || !e.star) return;
    const b = w.boss;
    const x = b ? b.x : cx, y = b ? b.y - (b.radius || 60) * 2 - 60 : cy - 200;
    w.fx.sticker(x, y - 120, '+1 Star Token!', '#b05ae0');
    const it = w.fx.texts[w.fx.texts.length - 1];
    if (it && it.k === 'sticker') it.dur = 2.8;   // outlives the CLEAR! stamp's pop
    w.fx.ring(x, y + 40, 20, 220, '#e6a8ff', 0.8, 10);
    w.particles.burst('holy', x, y + 40, 26, { r: 90 });
    if (this.game.audio) this.game.audio.sfx('level_up', { vol: 0.6, pitch: 1.4 });
  }

  exit() { if (this.world) this.world.events.clear(); }
  onHidden() { if (!this.game.overlays.length && this.world && !this.world.over) this.game.pushOverlay('pause', {}); }

  update(dt) {
    const g = this.game;
    if (this.redirect) { const [n, p] = this.redirect; this.redirect = null; g.goto(n, p); return; }
    const w = this.world;
    if (!w) return;
    if (w.objective && w.objective.uiUpdate) w.objective.uiUpdate(dt);   // Bot Battle end menu (mouse / keys / pad, every frame)
    // pause: any human hero's Pause button
    if (!w.over) {
      for (const p of w.players) {
        if (p.isBot) continue;
        if (input.state(p.dev).pauseP) { g.pushOverlay('pause', {}); return; }
      }
    }
    // TAB / pad View: scoreboard + journal overlay (scenes/scoreboard.js); a Bot Battle (objective.ownsTab) shows its
    // own live board while Tab / Back is held instead (game/bot_battle.js boardUpdate, the fight keeps running)
    if (!(w.objective && w.objective.ownsTab) && scoreboardKey(g)) return;
    if (!(w.objective && w.objective.ownsTab) && !w.over && !w.hudHidden && g.scenes && g.scenes.scoreboard && (input.menu('kb1') || {}).click && journalHover()) {
      g.pushOverlay('scoreboard', {}); return;
    }
    this.t += dt;
    if (!w.over) this.roomT += dt;
    if (this.intro && !this._started && this.t > 0.2) { this._started = true; w.events.emit('roomStart', { node: this.node }); g.audio.sfx('level_up', { vol: 0.45, pitch: 1.2 }); }
    w.update(dt);
    if (w.arena.sideView && !w.over && w.objective && w.objective.type !== 'march' && w.objective.type !== 'botbattle') updateCommands(w);   // F1-F4 orders in every side-view room
    if (this.featherPop > 0) this.featherPop = Math.max(0, this.featherPop - dt * 3);
    if (w.over) {
      if (!this.ended) this._onEnd(w);
      this.endT += dt;
      const hold = w.result === 'win' ? Math.max(WIN_HOLD, ROOM.winDelay) : Math.max(LOSE_HOLD, ROOM.loseDelay);
      const waitFeathers = w.result === 'win' && this.feathersFlying > 0 && this.endT < hold + 3;
      if (!this.left && this.endT > hold && !waitFeathers) this._leave(w);
    }
  }

  _onEnd(w) {
    this.ended = w.result;
    const g = this.game;
    this._log(w);
    if (w.result === 'win') {
      w.slowT = Math.max(w.slowT, 1.1);
      w.fx.flashScreen('#fff6d8', 0.3, 0.3);
      const alive = w.players.filter((p) => !p.dead);
      let cx = 0, cy = 0;
      for (const p of alive) { cx += p.x; cy += p.y; }
      if (alive.length) { cx /= alive.length; cy /= alive.length; } else { cx = w.camera.x; cy = w.camera.y; }
      w.fx.ring(cx, cy, 40, 520, '#ffe08a', 0.9, 16);
      w.particles.burst('holy', cx, cy - 80, 30, { r: 120 });
      for (const p of alive) {
        if (p.downed) continue;
        w.particles.burst('heal', p.x, p.y - 50, 8, { r: 20 });
      }
      const talker = alive.length ? rng.pick(alive) : null;
      if (talker && talker.say) talker.say(rng.pick(CHEERS), 2.2);
      if (g.audio) g.audio.sfx('blessing', { vol: 0.7 });
      w.events.emit('roomClear', { node: this.node });
      try { this._loot(w, cx, cy); } catch (e) { console.warn('[room] loot failed', e); }
      try { this._starPop(w, cx, cy); } catch (e) { console.warn('[room] star pop failed', e); }
      // reward feathers fly into the HUD counter (run.completeNode() books the same amount for real)
      const run = g.run;
      const base = run && this.node && !run.story && !run.worldBoss ? feathersFor(this.node, run.difficulty) : 0;   // STORY stages: no Silver Token room reward
      // Dusk (x1.1) / Blood Moon (x2) bonus: booked here (completeNode only books the base reward)
      const fm = w.daynight && w.daynight.featherMul ? w.daynight.featherMul() : 1;
      this.phaseBonus = base > 0 && fm > 1 ? Math.max(1, Math.round(base * (fm - 1))) : 0;
      const total = base + this.phaseBonus;
      if (this.phaseBonus > 0) {
        const bm = w.daynight.strongest === 'bloodmoon';
        w.fx.number(cx, cy - 200, 0, { text: bm ? 'BLOOD MOON BONUS!' : 'DUSK BONUS!', color: bm ? '#ff5a6a' : '#ffb070' });
      }
      if (total > 0 && !run.march) {   // MARCH battles: no Silver Tokens flying into the HUD at the end (user 2026-10-25: "จบเกม moon token ไม่ต้องกระเด้งเข้า เอาออก"); completeNode still books them
        const fs = spawnFeathers(w, cx, cy - 60, total, (world, v) => {
          run.feathers += v; this.featherAdded += v; this.feathersFlying = Math.max(0, this.feathersFlying - 1); this.featherPop = 1;
        });
        this.feathersFlying = fs.length;
      }
    } else {
      if (g.audio) g.audio.sfx('downed', { vol: 0.6, pitch: 0.7 });
      w.fx.flashScreen('#300010', 0.6, 0.5);
    }
  }

  _leave(w) {
    this.left = true;
    const g = this.game;
    const solo = w.players.length === 1 && w.result === 'win';
    for (const p of w.players) {
      if (solo && !p.downed) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.15);   // solo assist: catch a breath
      if (p.saveToSlot) p.saveToSlot();
      else if (p.slotData || p.slot) {
        const s = p.slotData || (g.run && g.run.players[p.slot]);
        if (s) { s.hpFrac = p.downed ? REVIVE.roomWinHpFrac : clamp(p.hp / Math.max(1, p.maxHp), 0.01, 1); s.sanity = p.sanity; s.energy = p.energy; }
      }
    }
    // the flying feathers were a preview: completeNode() (inside afterRoom) books the room reward
    if (g.run && this.featherAdded) { g.run.feathers -= this.featherAdded; this.featherAdded = 0; }
    if (g.run && w.result === 'win' && this.phaseBonus > 0) { g.run.feathers += this.phaseBonus; this.phaseBonus = 0; }
    if (g.run && g.run.explore && exploreRoomEnd(g, w)) return;   // Explore battle: back to the Explore page
    if (g.run && g.run.story && storyRoomEnd(g, w)) return;   // STORY stage: stars / rewards, back to the Story page
    if (g.run && g.run.worldBoss && wbRoomEnd(g, w)) return;   // WORLD BOSS hunt: results screen
    if (g.run && g.run.tutorial && tutorialRoomEnd(g, w)) return;   // tutorial battle: Margaret + Neko, then the camp
    if (g.run && g.run.march) { finishRun(g, w.result === 'win' ? 'win' : 'lose'); return; }   // MARCH: one battle = the whole adventure
    if (g.run) afterRoom(g, w.result);
    else g.goto(g.profile ? 'hub' : 'title');
  }

  /** Append this room to run.roomLog / run.roomTime (GDD_V2 §6) — once, when the room ends. */
  _log(w) {
    const run = this.game.run;
    if (!run || this.logged) return;
    this.logged = true;
    const dn = w.daynight;
    const time = Math.round(this.roomT * 10) / 10;
    const entry = {
      type: (this.node && this.node.type) || 'battle', biome: w.biomeId, act: run.act || 0, result: w.result === 'win' ? 'win' : 'lose',
      time, phase: dn ? dn.logPhase(dn.strongest) : 'night', endPhase: dn ? dn.logPhase(dn.phase) : 'night',
      expMul: dn ? dn.expMul() : 1, kills: this.kills, wild: (this.node && this.node.wild) || null, node: this.node ? this.node.id : null,
    };
    // fix 2026-10-25: gated on STAR_REWARD.boss > 0 (boss 0 = no '+1 Star Token!' popup)
    // V4.2: a won boss room may drop a Star Token (seeded per run + room; profile.computeRunStars reads it). V10: 20 %, the
    // Elixir of Luck re-roll is folded in here, and at most ONE boss Star Token per run (later bosses: star = false).
    if (entry.type === 'boss' && entry.result === 'win' && STAR_REWARD.boss > 0 && !run.worldBoss) Object.assign(entry, runStarRoll(run, (run.roomLog || []).length));
    // dev Balance Editor: an edited boss drop list sets (or removes) the Star Token chance; still max one per run
    const sc = entry.type === 'boss' && entry.result === 'win' && STAR_REWARD.boss > 0 && OV.active && !run.worldBoss ? starChance(this.killIds) : null;
    if (sc != null) {
      const idx = (run.roomLog || []).length, had = (run.roomLog || []).some((r) => r && r.type === 'boss' && r.star);
      entry.star = !had && sc > 0 && (starRollWith(run.seed, idx, sc) || !!(run.boosts && run.boosts.luck && starRollWith((run.seed ^ 0x1ac4) >>> 0, idx, sc)));
      delete entry.lucky;
    }
    if (this.node && this.node.mode) { entry.mode = this.node.mode; entry.modeResult = this.node.modeResult || null; }   // mission modes
    (run.roomLog || (run.roomLog = [])).push(entry);
    run.roomTime = Math.round(((run.roomTime || 0) + time) * 10) / 10;
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const w = this.world;
    if (!w) { ctx.fillStyle = '#07050c'; ctx.fillRect(0, 0, W, H); return; }
    w.render(ctx);
    if (this.ended) this._renderEnd(ctx);
    if (this.intro && !w.over && w.letterbox < 0.3) this._renderIntro(ctx);
    renderHUD(ctx, w);
    if (w.objective && w.objective.renderHUD) w.objective.renderHUD(ctx);   // Bot Battle team plate + end menu (game/bot_battle.js)
    if (w.mode && MODE.api) MODE.api.hud(ctx, w);   // mission mode plate (top centre)
    if (this.featherPop > 0) glow(ctx, 1850, 1004, 70 * this.featherPop + 30, '#8dffb0', 0.5 * this.featherPop);
  }

  /** Quest-name card (lower third) while the HUD shows its "QUEST START" sticker. */
  _renderIntro(ctx) {
    const t = this.t;
    if (t < INTRO_IN || t > INTRO_OUT + 0.35) return;
    const it = this.intro;
    const kIn = easeOutCubic(clamp((t - INTRO_IN) / 0.35, 0, 1));
    const kOut = 1 - clamp((t - INTRO_OUT) / 0.35, 0, 1);
    const a = kIn * kOut;
    if (a <= 0) return;
    const a0 = ctx.globalAlpha;
    const y = 770, slide = (1 - kIn) * -90;
    const band = bandSprite();
    ctx.globalAlpha = a0 * a;
    if (band) ctx.drawImage(band, W / 2 - 560, y - 62, 1120, 124);
    text(ctx, it.title, W / 2 + slide, y - 14, { size: 54, font: 'body', weight: 800, color: '#fff6e0', sw: 7, stroke: '#140a10', shadow: true });
    if (it.heading) text(ctx, it.heading, W / 2 - slide * 0.6, y + 32, { size: 32, font: 'body', weight: 700, italic: true, color: '#ffd27a', sw: 5, stroke: '#140a10' });
    ctx.globalAlpha = a0;
  }

  /** World-space afterglow of the room end (drawn under the HUD's CLEAR! / QUEST FAILED stamp). */
  _renderEnd(ctx) {
    const t = this.endT;
    if (this.ended === 'win') {
      const k = clamp(t / 0.3, 0, 1) * (1 - clamp((t - 2.2) / 0.8, 0, 1));
      if (k > 0) glow(ctx, W / 2, H / 2, 640, '#ffcf70', 0.22 * k);
    } else {
      ctx.fillStyle = rgba('#12020a', 0.4 * clamp(t / 1.2, 0, 1));
      ctx.fillRect(0, 0, W, H);
    }
  }
}
