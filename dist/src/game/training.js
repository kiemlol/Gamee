// TRAINING ARENA — a practice room to test hero skills. Entered from the camp's wooden dummy (station 'arena', key Y).
// A normal room (scenes/room.js) whose node type is 'training': the TrainingObjective below never completes, spawns
// three wooden Training Dummies (enemy 'training_dummy': no AI, no attacks, pinned in place, big HP that refills 3 s
// after the last hit, respawn when broken) and every tick refills the hero: skill / dash cooldown 0, ult energy full,
// HP / sanity full. The quest panel shows DPS / last hit / total. Keys: [ / ] switch hero (restarts the arena with the
// next / previous unlocked hero), R reset dummies + meter, Esc -> pause "Leave Arena" (pause.js calls trainingExit()).
// No rewards, no stamina, does not count as a run, dummies never enter the Book.
// Bot Battle (game/bot_battle.js): launchTraining(..., {battle: 1|4|8}) -> node type 'botbattle' (BLUE vs RED CPU heroes);
// the mode is picked on entry (scenes/arena_pick.js, from the camp dummy / pause 'Arena Mode').
import { text } from '../core/render.js';
import { ALL_ENEMIES } from '../data/enemies.js';
import { BIOMES } from '../data/biomes.js';
import { installFarm } from './farm.js';
import { Gate } from './gate.js';
import { HEROES, HERO_ORDER } from '../data/heroes.js';
import { COMBAT } from '../data/config.js';
import { input } from '../core/input.js';
import { AI } from './enemy_ai.js';
import { Objective, registerObjective } from './objectives.js';
import { newRun, makeNode } from './run.js';
import { heroBuild, heroUnlocked, activeProfile } from './profile.js';
import { BATTLE_SIZES, pickHeroes, trainingOverhead } from './bot_battle.js';   // Bot Battle 1v1 / 4v4 / 8v8 (registers objective 'botbattle')
import { questEvent } from './quest_events.js';   // camp UI v2.1 daily / weekly quest progress

export const DUMMY_ID = 'training_dummy';
const DUMMY_HP = 20000;
const REGEN_AFTER = 3;      // s without a hit -> HP back to full
const RESPAWN = 1.2;        // s after a dummy breaks
const DPS_WINDOW = 4;       // s of hits the DPS meter averages

ALL_ENEMIES[DUMMY_ID] = {
  id: DUMMY_ID, name: 'Training Dummy', biome: 'camp', hp: DUMMY_HP, speed: 0, dmg: 0, r: 30, height: 140,
  ai: 'training_dummy', static: true, training: true, sprite: 'props/training_dummy', mass: 999, knockResist: 1,
  blood: '#c8a050', death: 'dust',
};
/** Plain melee foe for the automated tests (tools/*_test.mjs): the old run's basic grunt numbers (HP 100 as it was tuned
 *  in the back office) on the Yellow Turban spearman art. Not in ENEMIES / MARCH_FOES, so no spawner, Book page or room
 *  ever uses it (user 2026-10-30: the old TK4 monsters are out of the game). */
ALL_ENEMIES.test_grunt = {
  id: 'test_grunt', name: 'Test Bandit', biome: 'forest', hp: 100, speed: 140, dmg: 8, r: 22, height: 100,
  ai: 'chaser', windup: 0.45, range: 72, arc: 100, cooldown: 1.1, blood: '#c0392b', death: 'goo', sprite: 'enemies/yt_spear', test: true,
  boss: false, elite: false,
};
// no thinking, no moving, no attacks
AI[DUMMY_ID] = { think(w, e) { e.moving = false; }, idle(w, e) { e.moving = false; } };

class TrainingObjective extends Objective {
  constructor(world, node) {
    super(world, node, 'training');
    this.heading = 'Training Arena';
    this.title = 'Training Arena';
    this.startDelay = 0.6;
    this.intro = null;   // Training grounds UI: no title card (user 2026-10-22; was 'Training Arena' / 'TRAINING')
    this.hideQuest = true;   // Training grounds UI: no DPS / quest panel (user 2026-10-22)
    for (const p of world.players) p.renderOverhead = trainingOverhead;   // same overhead as the battles (no H tag)
    this.slots = []; this.hits = []; this.total = 0; this.last = 0; this.best = 0;
    this.calm = !!(BIOMES[world.arena.biome] && BIOMES[world.arena.biome].calm);   // e.g. Sakura camp: a quiet place to walk
    if (this.calm) { for (const a of world.altars) a.dead = true; world.altars.length = 0; }
    if (world.arena.gate) this.gate = world.add(new Gate(world, world.arena.gate, { calm: this.calm }));   // camp gate
    if (this.calm) { this.farm = installFarm(world); this.heading = this.title = 'Our Farm'; if (node) node.title = node.quest = node.heading = 'Our Farm'; }   // Sakura camp = our farm (game/farm.js)
  }
  renderHUD(ctx) { if (this.farm) this.farm.renderHUD(ctx); }   // farm panel / picker / toasts (room scene calls it)
  lines() {
    const dps = this.dps();
    return [
      { text: 'Skill · Ult · Dash: NO COOLDOWN', done: true },
      { text: `DPS ${dps}  ·  best ${this.best}`, done: false },
      { text: `Last hit ${this.last}  ·  Total ${this.total}`, done: false },
      { text: '[ / ] switch hero  ·  R reset  ·  Esc leave', done: false },
    ];
  }
  dps() {
    const now = this.t, hs = this.hits;
    while (hs.length && now - hs[0].t > DPS_WINDOW) hs.shift();
    if (!hs.length) return 0;
    const span = Math.max(1, Math.min(DPS_WINDOW, now - hs[0].t));
    return Math.round(hs.reduce((a, h) => a + h.v, 0) / span);
  }
  start() {
    const w = this.world, sp = w.arena.playerSpawn || { x: w.arena.bounds.x + w.arena.bounds.w / 2, y: w.arena.bounds.y + w.arena.bounds.h / 2 };
    const spots = [{ x: 250, y: 0 }, { x: 420, y: -150 }, { x: 420, y: 150 }];
    if (this.calm) { this.slots = []; return; }   // no straw dummies
    // armour per dummy (user 2026-10-25: "ตัวแรกไม่มีเกราะ ตัวสองมีเกราะกายภาพและเวท 300 ตัวสามมีเกราะกายภาพและเวท 1000")
    const ARMOR = [0, 300, 1000];
    this.slots = spots.map((o, i) => ({ x: sp.x + o.x, y: sp.y + o.y, e: null, t: 0, armor: ARMOR[i] || 0 }));
    for (const s of this.slots) this.spawn(s);
  }
  spawn(s) {
    const w = this.world;
    const e = w.spawnEnemy(DUMMY_ID, s.x, s.y, { delay: 0.4 });
    if (!e) return;
    e.hp = e.maxHp = DUMMY_HP; e._lastHp = e.hp; e.ignoreCount = true; e.facing = -1;
    e.flatArmor = e.flatMArmor = s.armor || 0;   // combat.js uses it as the exact Armor / M.Def
    const base = e.renderOverhead.bind(e), tag = `เกราะ ${s.armor || 0}`;
    e.renderOverhead = (ctx, w2) => { base(ctx, w2); text(ctx, tag, e.x, e.y + 34, { size: 22, font: 'body', weight: 900, color: s.armor ? '#ffe08a' : '#d8f0d0', stroke: '#2a1408', sw: 4 }); };
    w.clampToArena(e);
    s.x = e.x; s.y = e.y; s.e = e; s.t = 0; s.hp = e.hp; s.hitAt = -9;
  }
  reset() {
    for (const s of this.slots) {
      if (s.e && !s.e._killed) { s.e.hp = s.e.maxHp; s.hp = s.e.hp; }
    }
    this.hits.length = 0; this.total = 0; this.last = 0; this.best = 0;
    this.say('RESET');
  }
  tick(dt) {
    const w = this.world;
    // the hero: everything ready, always
    for (const p of w.players) {
      p.skillCd = 0; p.dashCd = 0; p.energy = COMBAT.ultMax;
      if (!p.downed && !p.dead) { p.hp = p.maxHp; p.sanity = Math.max(p.sanity, 100); }
    }
    // dummies: damage meter, pin in place, regen, respawn
    for (const s of this.slots) {
      const e = s.e;
      if (!e || e._killed || e.dead) {
        // the finishing blow: only HP it actually lost (a dummy removed without damage - scripts / tests clearing the
        // arena - used to count its whole 20000 HP as one hit)
        if (e && s.hp > 0) { this.hit(s.hp - Math.max(0, Math.min(s.hp, e.hp || 0))); s.hp = 0; }
        s.t += dt;
        if (s.t > RESPAWN) this.spawn(s);
        continue;
      }
      if (e.state === 'spawn') continue;
      if (e.hp < s.hp) { this.hit(s.hp - e.hp); s.hitAt = this.t; }
      e.x = s.x; e.y = s.y; e.vx = 0; e.vy = 0;
      if (this.t - s.hitAt > REGEN_AFTER && e.hp < e.maxHp) e.hp = e.maxHp;
      s.hp = e.hp;
    }
    const d = this.dps();
    if (d > this.best) this.best = d;
    // keys
    if (input.pressedKey('KeyR')) this.reset();
    const g = w.game;
    if (g && !this._swapped) {
      const dir = input.pressedKey('BracketRight') || input.pressedKey('PageDown') ? 1 : input.pressedKey('BracketLeft') || input.pressedKey('PageUp') ? -1 : 0;
      if (dir) { this._swapped = true; switchTrainingHero(g, dir); }
    }
  }
  hit(v) {
    v = Math.round(v);
    if (v <= 0) return;
    this.hits.push({ t: this.t, v }); this.total += v; this.last = v;
  }
}
registerObjective('training', TrainingObjective);

/** Unlocked heroes in roster order (the arena's [ / ] cycle). */
export function trainingHeroes(game) {
  const p = activeProfile(game);
  return HERO_ORDER.filter((id) => HEROES[id] && (!p || heroUnlocked(p, id)));
}

/** Training Arena "Test HP" option (settings.arenaTestHp): 0 = off, else +N MAX HP for every Bot Battle hero.
 *  Old saves stored `true` (the first version, +9999). */
export const TEST_HP_STEPS = [0, 300, 500, 1000, 5000, 9999];
export function testHpBonus(game) {
  const v = game && game.settings ? game.settings.arenaTestHp : 0;
  if (v === true) return 9999;
  return TEST_HP_STEPS.includes(+v) ? +v : 0;
}

/** Start the Training Arena with `heroId` as the player. opts {dev, transition, biome, battle: 1|4|8 (Bot Battle NvN,
 *  game/bot_battle.js; omitted = the dummies), redIds / blueIds (fixed red team / blue CPU heroes: Rematch, tests)}. */
export function launchTraining(game, heroId, opts = {}) {
  if (!game || !game.scenes || !game.scenes.room) return false;
  const p = activeProfile(game);
  if (p) questEvent(p, 'training', 1);   // camp UI v2.1 quests
  // FORMATION prototype (user 2026-10-22, auto-battler test, formation.html): opts.formation = {blue: [{id, row}], red: [...]},
  // row 'front' | 'mid' | 'back'; up to 9 per side (3 per line); the FIRST blue hero is the leader the player controls,
  // the others are CPU generals that follow battle orders (game/command.js); every hero uses a level-1 guest build
  let fm = opts.formation && Array.isArray(opts.formation.blue) && opts.formation.blue.length ? opts.formation : null;
  if (fm) {   // per line up to 3 heroes + 2 summons (entry.s = summon); heroes play, summons join as SummonAllies
    const H0 = (L0) => L0.filter((e) => !e.s), S0 = (L0) => L0.filter((e) => e.s);
    if (!fm.blueS) fm = { blue: H0(fm.blue), red: H0(fm.red), blueS: S0(fm.blue), redS: S0(fm.red) };   // rematch: already split
    heroId = fm.blue[0].id; opts = { ...opts, formation: fm, blueIds: fm.blue.slice(1).map((e) => e.id), redIds: fm.red.map((e) => e.id) };
  }
  const id = HEROES[heroId] ? heroId : trainingHeroes(game)[0] || 'milo';
  const dev = opts.dev || (input.lastKind === 'pad' ? (input.connected().find((d) => String(d).startsWith('pad')) || 'kb1') : 'kb1');
  const battle = fm ? fm.blue.length : BATTLE_SIZES.includes(+opts.battle) ? +opts.battle : 0;
  const runsBefore = game.save && game.save.stats ? game.save.stats.runs || 0 : 0;
  const seed = opts.seed != null ? (+opts.seed >>> 0) : (Date.now() & 0x7fffffff) >>> 0;
  const slots = [{ heroId: id, dev, isBot: false, colorIdx: 0 }];   // FORMATION: the leader (first hero) is played by the player (user 2026-10-22)
  if (battle > 1) {
    // Bot Battle: blue CPU teammates, random from the whole roster (seeded so a test can replay a match)
    let s = (seed ^ 0x9e3779b9) >>> 0;
    const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const blue = Array.isArray(opts.blueIds) && opts.blueIds.length === battle - 1 ? opts.blueIds : pickHeroes(rand, battle - 1, [id].concat(opts.redIds || []));
    for (const hid of blue) slots.push({ heroId: hid, dev: 'bot' + slots.length, isBot: true, colorIdx: slots.length });
  }
  const run = newRun(game, { players: slots, difficulty: 'normal', seed, profile: p, maxParty: fm ? 9 : undefined });   // FORMATION: up to 9 (3 per line)
  if (game.save && game.save.stats) game.save.stats.runs = runsBefore;   // practice is not an adventure run
  // the player's hero: its real build; Bot Battle CPU heroes: level-1 guest builds
  run.players.forEach((sl) => { sl.build = p && !sl.isBot && !fm ? heroBuild(p, sl.heroId) : (battle ? null : p ? heroBuild(p, sl.heroId) : null); sl.profile = false; if (p && !sl.isBot) sl.ownerName = p.name; });   // CPU copies keep the job name
  run._v3 = true; run.summons = []; run._boostsDone = true; run._staminaPaid = true;
  run.training = { hero: id, dev, battle, redIds: opts.redIds || null, pick: opts.pick || null,
    testHp: battle ? testHpBonus(game) : 0 };   // arena_pick.js option: +N MAX HP for every hero   // pick: the team-pick screen's manual choices
  if (fm) {
    run.training.formation = fm;
    run.training.blueSummons = fm.blueS.map((e) => ({ heroId: e.id }));   // bot_battle.js spawns + lines them up
    run.training.redSummons = fm.redS.map((e) => ({ heroId: e.id }));
  }
  const node = makeNode(run, 'battle', opts.biome || 'forest', 0, 0);
  const title = fm ? `Formation ${battle}v${fm.red.length}` : battle ? `Bot Battle ${battle}v${battle}` : 'Training Arena';
  node.type = battle ? 'botbattle' : 'training'; node.title = title; node.quest = title; node.heading = title; node.training = true;
  if (battle) node.battle = battle;
  if (fm) { node.battleRed = fm.red.length; node.pvpTitle = title; }
  run.map.nodes.push(node); run.map.current = node.id;
  game.run = run;
  game._battleChoose = battleChoose; game._battleEnd = null; game._pvpLeave = null;
  game.goto('room', { node }, opts.transition || 'iris');
  return true;
}

/** Bot Battle end menu: 'rematch' (same heroes on both sides) | 'newteams' (new random teams, same size) | 'arena' (back to the dummies) | 'leave' (camp). */
export function battleChoose(game, choice, size) {
  const run = game && game.run;
  if (!run || !run.training) return false;
  const { hero, dev } = run.training;
  const n = size || run.training.battle;
  // FORMATION prototype: rematch = the same lines again; new teams / arena = back to the formation page
  const fm = run.training.formation;
  if (fm && choice === 'rematch') return launchTraining(game, hero, { dev, formation: fm, transition: 'fade' });
  if (fm && (choice === 'newteams' || choice === 'arena') && typeof location !== 'undefined') { location.href = 'formation.html'; return true; }
  // same teams: the same heroes on both sides (fresh HP); new teams: a new random roll of the same size
  if (choice === 'rematch') {
    const blueIds = run.players.filter((sl) => sl.isBot).map((sl) => sl.heroId);
    return launchTraining(game, hero, { dev, battle: n, transition: 'fade', blueIds, redIds: (run.training.lastRed || run.training.redIds || null), pick: run.training.pick });
  }
  if (choice === 'newteams') {
    // teams chosen on the team-pick screen: re-open it with the manual picks kept (random-filled slots are empty again
    // and get re-rolled on Start); a quick-start battle (?battle=N) simply rolls new random teams
    const pick = run.training.pick;
    if (pick && game.scenes.teampick && game.pushOverlay) {
      game.pushOverlay('teampick', { battle: n, hero, dev, pick,
        onStart: (cfg) => launchTraining(game, cfg.hero, { dev, battle: n, transition: 'fade', blueIds: cfg.blueIds, redIds: cfg.redIds, pick: cfg.pick }),
        onBack: () => { const o = game.scene && game.scene.world && game.scene.world.objective; if (o) o._chosen = null; } });
      return true;
    }
    return launchTraining(game, hero, { dev, battle: n, transition: 'fade' });
  }
  if (choice === 'arena') return launchTraining(game, hero, { dev, transition: 'fade' });
  return trainingExit(game);
}

/** [ / ]: restart the arena with the next / previous unlocked hero. */
export function switchTrainingHero(game, dir) {
  const run = game && game.run;
  if (!run || !run.training) return;
  const list = trainingHeroes(game);
  const i = Math.max(0, list.indexOf(run.training.hero));
  const next = list[(i + dir + list.length) % list.length];
  launchTraining(game, next, { dev: run.training.dev, transition: 'fade' });
}

/** pause.js "Leave Arena" -> back to the camp at the dummy. -> true when handled. */
export function trainingExit(game) {
  const run = game && game.run;
  if (!run || !run.training) return false;
  if (run.training.pvp && game._pvpLeave) return game._pvpLeave(game);   // PVP fight: forfeit -> PVP lobby (game/pvp.js)
  const hero = run.training.hero;
  game.run = null;
  game.goto('hub', { from: 'arena', hero }, 'fade');
  return true;
}
