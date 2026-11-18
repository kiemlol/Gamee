// EXPLORE v2 — battles the player fights (docs/ARCH.md §21). A battle in an 'ask' trip (and every story battle) PAUSES
// the trip (game/expedition.js plan.pause); the Explore page shows a red "!" and a Fight card:
//   * FIGHT!  launchBattle(): a real room (scenes/room.js) in the location's biome with its monster pool + the Explore
//     monsters (game/explore_monsters.js), the chosen party hero as the player (keyboard 1 / the last pad) and the other
//     party members as CPU allies. room.js calls exploreRoomSetup() after building the World and exploreRoomEnd()
//     instead of run.afterRoom(); pause.js "Abandon" calls exploreAbandon(). The result is stored in the trip
//     (fights[k] = {r: 'win'|'lose', t, hero, loot}) and the page reopens with a result card.
//   * Auto-resolve: autoResolve() -> fights[k] = {r: 'auto'}: the old seeded power roll, 70 % loot (idle play).
// Everything is stored in the save (entry.fights, profile.expedition.battle while a room is open), so reloads are safe.
// V9 (docs/STORY_V9.md §7.2, §9, §11e, §11f): Volume 2-4 trip foes (V9_FOE_ROOMS) + every story beat's foe room join
// FOE_ROOMS; rooms on pages 2-4 scale every spawned monster by VOL_SCALE[vol] (world.mods.enemyStat), roll page loot
// (rollRoomLoot ctx.vol via run.explore.vol) and cap normal / elite gear at Rare (run.explore.gearMax); camp perks:
// tactics / ink (autoChance) and drill (+20 % hero EXP for a won room battle, resolveFight).
import { LOCATIONS, LOCATION_ROOMS, FOES, V9_FOE_ROOMS, VOL_SCALE, volOf } from '../data/expeditions.js';
import { BEAT_BY_ID, BEATS, STORY_FOES } from '../data/explore_story.js';
import { ARCS } from '../data/explore_heroes.js';
import { BIOMES } from '../data/biomes.js';
import { ENEMIES } from '../data/enemies.js';
import { ROOM } from '../data/config.js';
import { input } from '../core/input.js';
import { expOf, progressOf, planOf, syncClock, hashStr } from './expedition.js';
import { winStoryBattle } from './explore_story.js';
import { expHuntWin } from './exp_story.js';
import { heroBuild, activeProfile, addHeroExp } from './profile.js';
import { registerExploreMonsters, monsterInfo } from './explore_monsters.js';
import { newRun, makeNode } from './run.js';
import { EXD_MINIONS } from '../data/enemies_exd.js';
import { WILD_FOES } from '../data/enemies_wild.js';   // wild beasts in the forest trip battles
import { ALL_ENEMIES } from '../data/enemies.js';
/** Black-clad forest bandits weakest first (1-3 per fight), looked up when used (data/enemies_bandit.js registers them). */
const banditOrder = () => ['bb_dagger', 'bb_saber', 'bb_spear', 'bb_xbow', 'bb_club'].filter((id) => ALL_ENEMIES[id]);
export const HUNT_HP = 1.4, HUNT_DMG = 1.1;   // pack-leader fights: x FOES pow on top of the trip tier
/** Wild beasts weakest first (tripTier opens them in this order). */
const WILD_ORDER = ['wb_stag', 'wb_wolf', 'wb_leopard', 'wb_tiger', 'wb_boar', 'wb_buffalo', 'wb_panda', 'wb_bear'].filter((id) => WILD_FOES[id]);
const minionsOf = (dg) => (dg === 'wild' ? WILD_ORDER : dg === 'bandit' ? banditOrder() : EXD_MINIONS[dg] || []);   // trip battles: the new zombies / monkeys only (data/expeditions_mtw.js MTW_FOES)

/** NEW-MONSTER TRIP BATTLES (user 2026-10-30: "ด่านลิงหรือซอมบี้ควรมีด่านอ่อนๆก่อนค่อยๆไปเก่ง เพราะไปได้แค่ 3 ตัวเท่านั้น"): the tier
 *  grows with the place's danger and with every trip battle the adventurer has won (profile.expedition.stats.expWins): tier 0-1 =
 *  the two weakest minions and soft stats, then more kinds and harder hits, up to tier 6. -> {tier, pool, hp, dmg} */
export function tripTier(p, loc, dg) {
  const L = LOCATIONS[loc] || { danger: 1 }, wins = (p && p.expedition && p.expedition.stats && p.expedition.stats.expWins) || 0;
  const tier = Math.max(0, Math.min(6, (L.danger || 1) - 1 + Math.floor(wins / 3)));
  const M = minionsOf(dg), kinds = Math.min(M.length, tier <= 1 ? 2 : tier <= 3 ? 4 : tier <= 4 ? 5 : M.length), pool = {};
  M.slice(0, kinds).forEach((id, i) => { pool[id] = 10 - i * 2; });
  return { tier, pool, hp: 0.18 * (1 + 0.22 * tier), dmg: 0.035 * (1 + 0.22 * tier) };
}

const persist = (game) => { if (game && game.persist) game.persist(); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Featured room monsters of the trip foes (the location pool + Explore monsters fill the rest). */
export const FOE_ROOMS = {
  wolves: { pool: { frost_wolf: 3 } }, spiders: { pool: { cave_spider: 4 } }, golem: { elite: 'crystal_golem' },
  skeletons: { pool: { skeleton_warrior: 3, skeleton_archer: 2 } }, goblins: { pool: { goblin_grunt: 3, goblin_archer: 2 }, elite: 'goblin_brute' },
  ogre: { elite: 'bog_troll' }, shadow: { pool: { shadow_hound: 3, void_imp: 2 } }, crabs: { pool: { sand_scorpion: 3 } },
  imps: { pool: { fire_imp: 4 } }, drake: { pool: { lava_salamander: 3 }, elite: 'lava_golem' }, yeti: { pool: { yeti_cub: 3 }, elite: 'frost_troll' },
  wisps: { pool: { shadow_wisp: 3, storm_sprite: 2 } }, bandits: { pool: { dune_raider: 3, goblin_grunt: 2 } }, dragon: { boss: 'cinder_drake' },
  bear: { pool: { yeti_cub: 2 } }, slimes: { pool: { magma_slime: 2, swamp_frog: 2 } }, mimic: { pool: { goblin_grunt: 2 } }, pirates: { pool: { mummy: 2, ice_wraith: 2 } },
  bramble_boars: { pool: { bramble_boar: 5 } }, gloom_pack: { pool: { gloom_wolf: 5 } },
  gloom_wolves: { pool: { gloom_wolf: 5 } }, ruin_guardian: { elite: 'ruin_guardian' }, gloom_shamans: { pool: { gloom_shaman: 4 } }, gloom_drake: { boss: 'gloom_drake' },
};
// V9: Volume 2-4 trip foes (data/expeditions.js V9_FOE_ROOMS)
for (const f in V9_FOE_ROOMS) if (!FOE_ROOMS[f]) FOE_ROOMS[f] = V9_FOE_ROOMS[f];
// V8 Hero Tale battle foes (data/explore_heroes.js) + V9 story battle foes (every BEATS battle with a room): their room's
// monsters (Fight card art = boss / elite / first pool monster). Existing entries (Vol 1 story foes) stay as they were.
const foeRoom = (b) => { if (b && b.room && !FOE_ROOMS[b.foe]) FOE_ROOMS[b.foe] = { pool: b.room.pool, elite: b.room.elite, boss: b.room.boss }; };
for (const a of ARCS) for (const s of a.steps) foeRoom(s.objective && s.objective.battle);
for (const b of BEATS) foeRoom(b.objective && b.objective.battle);
/** V9 perk 'ink': a gloom / story foe (a Volume 2-4 trip foe, or any story / tale battle foe). */
export function gloomFoe(foe) { return !!((FOES[foe] && FOES[foe].vol > 1) || STORY_FOES[foe]); }
/** Monster shown on the Fight card for a foe (art id + name). */
export function foeMonster(foe) {
  registerExploreMonsters();
  const R = FOE_ROOMS[foe] || {};
  const id = R.boss || R.elite || (R.pool && Object.keys(R.pool)[0]) || 'goblin_grunt';
  return monsterInfo(id) || monsterInfo('goblin_grunt');
}

/** The battle a trip is waiting at: {entry, k, foe, name, rec, story (beat|null), loc, power, at, vol (map page),
 *  perks (the trip's camp perks), chance (auto-resolve win chance with those perks: show this on the Fight card)} or null. */
export function pendingFight(p, entryId, now = Date.now()) {
  if (!p || !p.expedition) return null;
  const a = expOf(p).active.find((x) => x.id === entryId);
  if (!a) return null;
  const pr = progressOf(a, now);
  if (!pr.paused) return null;
  const pd = pr.pending, F = FOES[pd.foe] || {}, perks = a.perks || {};
  return { entry: a, k: pd.k, foe: pd.foe, name: F.name || pd.foe, rec: pd.rec, story: pd.story ? BEAT_BY_ID[pd.story] : null, loc: a.loc, power: a.power, at: pd.at,
    vol: volOf(a.loc), perks, chance: autoChance(a.power, pd.rec, pd.foe, perks) };
}
export function pendingFights(p, now = Date.now()) {
  if (!p || !p.expedition) return [];
  return expOf(p).active.map((a) => pendingFight(p, a.id, now)).filter(Boolean);
}
/** Rough auto-resolve win chance for the Fight card (same curve as the plan's battle roll, average enemy).
 *  perks = the trip's camp perks (entry.perks): V9 'tactics' = party power x(1 + v), 'ink' = gloom foes x(1 - v). */
export function autoChance(power, rec, foe, perks = null) {
  const F = FOES[foe] || { pow: 1 }, K = perks || {};
  const pow = F.pow * (K.ink && gloomFoe(foe) ? 1 - K.ink : 1);
  const ratio = (power * (1 + (K.tactics || 0))) / Math.max(1, rec * pow * 0.75);
  return ratio >= 1 ? Math.min(0.98, 0.92 + (ratio - 1) * 0.3) : Math.max(0.04, 0.92 - (1 - ratio) * 1.6);
}

/** Store the outcome of a pending battle. result 'win' | 'lose' (room) | 'auto'. -> {ok, won, story, ev} */
export function resolveFight(game, p, entryId, result, opts = {}) {
  const now = opts.now != null ? opts.now : Date.now();
  syncClock(p, now);
  const pf = pendingFight(p, entryId, now);
  if (!pf) return { ok: false, msg: 'Nothing to fight here.' };
  const a = pf.entry, e = expOf(p);
  a.fights = a.fights || [];
  a.fights[pf.k] = { r: result, t: now, hero: opts.hero || null, loot: Array.isArray(opts.loot) ? opts.loot.slice(0, 12) : [] };
  const ev = planOf(a).events.find((x) => x.manual && x.fightK === pf.k);
  const won = !!(ev && ev.won);
  e.stats.fought = (e.stats.fought || 0) + 1;
  if (result === 'win' && FOES[pf.foe] && FOES[pf.foe].exd) e.stats.expWins = (e.stats.expWins || 0) + 1;   // tripTier grows
  const hunt = won && FOES[pf.foe] && FOES[pf.foe].hunt ? expHuntWin(p, pf.foe) : null;   // chapter 2: a pack leader down -> the next beat
  if (e.battle && e.battle.entryId === entryId) e.battle = null;
  let story = null;
  if (won && pf.story) story = winStoryBattle(game, p, pf.story.id, now);
  const drill = won && result === 'win' ? drillExp(p, a, pf.loc) : null;   // V9 perk 'drill' (Momo)
  persist(game);
  return { ok: true, won, story, ev, foe: pf.name, loc: pf.loc, storyBeat: pf.story, drill, hunt };
}
export function autoResolve(game, p, entryId, now = Date.now()) { return resolveFight(game, p, entryId, 'auto', { now }); }
/** EXP of a won room battle in the trip plan (game/expedition.js buildPlan: 25 x danger per hero, x(1 + exp perk)). */
export const ROOM_WIN_EXP = 25;
/** V9 perk 'drill': a won ROOM battle gives every party hero +v (20 %) of that battle's EXP, right away.
 *  -> {each, heroes: [addHeroExp result]} or null (no perk). */
export function drillExp(p, a, loc) {
  const K = (a && a.perks) || {};
  if (!K.drill || !LOCATIONS[loc]) return null;
  const each = Math.max(1, Math.round(ROOM_WIN_EXP * LOCATIONS[loc].danger * K.drill * (1 + (K.exp || 0))));
  return { each, heroes: a.heroes.map((h) => addHeroExp(p, h.id, each)) };
}

// ------------------------------------------------------------------ room battles
/** Biome, monster pool, elite / boss, title and volume (map page) for a pending fight's room. Pages 2-4 use only their
 *  own story monsters (the place's monsters + the foe's), never the roguelite biome pool. */
export function roomFor(pf) {
  const XF = FOES[pf.foe];
  if (XF && XF.exd) {   // a new-monster trip battle: their own minions only, no elite / boss / flags, tier from tripTier
    const L = LOCATIONS[pf.loc], T0 = tripTier(pf.p || null, pf.loc, XF.exd);
    // a hunt's pack leader is a real boss fight for 3 heroes (user: "ของเก่งๆหน่อย"): its own tier + more HP / harder hits by FOES pow
    const T = XF.hunt ? Object.assign({}, T0, { tier: Math.max(T0.tier, 3), hp: T0.hp * XF.pow * HUNT_HP, dmg: T0.dmg * XF.pow * HUNT_DMG }) : T0;
    // a hunt (chapter 2) = its pack leader as the boss; deep in the woods (tier 5+) a wild alpha may lead the pack as an elite
    const elite = !XF.boss && XF.exd === 'wild' && T.tier >= 5 ? (hashStr(`${pf.entry && pf.entry.seed}|${pf.k}`) % 2 ? 'wa_bear' : 'wa_panther') : null;
    // bandits: only 1-3 of them (XF.count), the number from the trip seed + the tier
    const count = XF.count ? Math.min(XF.count[1], XF.count[0] + (hashStr(`${pf.entry && pf.entry.seed}|${pf.k}|n`) % (XF.count[1] - XF.count[0] + 1)) + (T.tier >= 4 ? 1 : 0)) : 0;
    return { biome: 'forest', pool: T.pool, boss: XF.boss || null, elite, type: XF.boss ? 'boss' : elite ? 'elite' : 'battle', title: `${XF.th || XF.name} · ${L ? L.name : ''}`, vol: 1, tint: null, exd: XF.exd, tier: T, count };
  }
  registerExploreMonsters();
  const L = LOCATIONS[pf.loc], LR = LOCATION_ROOMS[pf.loc] || { biome: 'forest', monsters: {} }, vol = volOf(pf.loc);
  const story = pf.story && pf.story.objective && pf.story.objective.battle && pf.story.objective.battle.room;
  const biome = (story && story.biome) || LR.biome || 'forest';
  const FR = FOE_ROOMS[pf.foe] || {};
  let pool;
  if (story && story.pool) pool = Object.assign({}, story.pool);
  else {
    pool = {};
    const bp = (vol === 1 && BIOMES[biome] && BIOMES[biome].pool) || {};
    for (const id in bp) pool[id] = bp[id] / 10;
    for (const id in LR.monsters || {}) pool[id] = (pool[id] || 0) + LR.monsters[id] * 2;
    for (const id in FR.pool || {}) pool[id] = (pool[id] || 0) + FR.pool[id] * 3;
  }
  const boss = (story && story.boss) || FR.boss || null;
  const elite = (story && story.elite) || FR.elite || null;
  const type = (story && story.type) || (boss ? 'boss' : elite ? 'elite' : 'battle');
  const title = (story && story.title) || `${(FOES[pf.foe] || {}).name || 'Monsters'} at ${L.name}`;
  return { biome, pool, boss, elite, type, title, vol, tint: LR.tint || null };
}
/** Act used for monster scaling from the place's danger (1-2 -> I, 3 -> II, 4-5 -> III). */
const actFor = (danger) => (danger >= 4 ? 2 : danger >= 3 ? 1 : 0);
/**
 * Build the run + room node of an Explore room battle (no scene change): `pf` = a pendingFight() (or a stand-in
 * {entry: {id, heroes: [{id}], seed}, k, loc, foe, story (beat | null)} for tools / tests), heroId = the player's hero
 * (the other party heroes are CPU allies). opts {dev} = the player's input device. -> {run, node, room (roomFor), lead}
 */
export function battleRun(game, p, pf, heroId, opts = {}) {
  const ids = pf.entry.heroes.map((h) => h.id);
  const lead = ids.includes(heroId) ? heroId : ids[0];
  const order = [lead, ...ids.filter((id) => id !== lead)];
  const pad = opts.dev || (input.lastKind === 'pad' ? (input.connected().find((d) => String(d).startsWith('pad')) || 'kb1') : 'kb1');
  const players = order.map((id, i) => ({ heroId: id, dev: i === 0 ? pad : 'bot' + (i - 1), isBot: i > 0, colorIdx: i }));
  const runsBefore = game.save && game.save.stats ? game.save.stats.runs || 0 : 0;
  const seed = hashStr(`${pf.entry.seed}|${pf.k}|${pf.loc}`) >>> 0;
  const R = roomFor(Object.assign({ p }, pf));
  const run = newRun(game, { players, difficulty: 'normal', seed, profile: p });
  if (game.save && game.save.stats) game.save.stats.runs = runsBefore;   // an Explore battle is not an adventure run
  run.act = actFor(LOCATIONS[pf.loc].danger);
  run.players.forEach((sl) => { sl.build = heroBuild(p, sl.heroId); sl.profile = false; });
  run._v3 = true; run.summons = []; run._boostsDone = true; run._staminaPaid = true;
  run.explore = { entryId: pf.entry.id, k: pf.k, loc: pf.loc, foe: pf.foe, story: pf.story ? pf.story.id : null, hero: lead, pool: R.pool, elite: R.elite,
    vol: R.vol, gearMax: R.type === 'boss' ? null : 'rare', exd: R.exd || null, tier: R.tier || null, count: R.count || 0 };   // V9: page scaling + page loot; Rare gear cap below bosses
  const node = makeNode(run, R.type === 'boss' ? 'boss' : R.type, R.biome, 2, 0);
  if (R.boss) node.bossId = R.boss;
  node.title = R.title; node.quest = R.title; node.explore = true;
  if (R.vol > 1) node.vol = R.vol;
  run.map.nodes.push(node); run.map.current = node.id;
  return { run, node, room: R, lead };
}
/** Start the room battle for a pending fight with `heroId` as the player. -> {ok, msg} */
export function launchBattle(game, p, entryId, heroId, now = Date.now()) {
  const pf = pendingFight(p, entryId, now);
  if (!pf) return { ok: false, msg: 'Nothing to fight here.' };
  if (!game || !game.scenes || !game.scenes.room) return { ok: false, msg: 'Battles are not available.' };
  const { run, node, lead } = battleRun(game, p, pf, heroId);
  game.run = run;
  const e = expOf(p);
  e.battle = { entryId, k: pf.k, hero: lead, at: now };
  persist(game);
  game.goto('room', { node }, 'iris');
  return { ok: true };
}
/** V9: the night monster of each page (replaces the roguelite night shadow wisps in page 2-4 rooms). */
export const NIGHT_MONSTER = { 2: 'lantern_ghost', 3: 'sky_jelly', 4: 'frost_moth' };
/** room.js hook after the World is built: Explore monster pool + elite for an Explore battle room. */
export function exploreRoomSetup(world, node) {
  const run = world && world.run;
  if (!run || !run.explore) return;
  registerExploreMonsters();
  // V9: Volume 2-4 rooms - every monster spawned in this room gets the page's hp / damage multiplier (on top of ACT_MULT)
  const VS = VOL_SCALE[run.explore.vol];
  if (VS && (VS.hp !== 1 || VS.dmg !== 1) && !world._volScaled) {
    const inner = world.mods.enemyStat;
    world.mods.enemyStat = (e, n, base) => {
      const v = inner(e, n, base);
      return n === 'hp' ? v * VS.hp : n === 'damage' ? v * VS.dmg : v;
    };
    world._volScaled = run.explore.vol; world._volInner = inner;   // inner = the unscaled stat (tools/v9_monsters_test.mjs)
  }
  world.explore = run.explore;
  if (node) node.explore = true;
  if (run.explore.exd && run.explore.tier && !world._exdTier) {   // new-monster trip battle: soft at first, harder with the tier (only 3 heroes go)
    const T = run.explore.tier, inner = world.mods.enemyStat;
    world.mods.enemyStat = (e, n, base) => { const v = inner(e, n, base); return n === 'hp' ? v * T.hp : n === 'damage' ? v * T.dmg : v; };
    world._exdTier = T.tier;
  }
  const sp = world.objective && world.objective.spawner;
  if (!sp) return;
  const O = world.objective;
  if (run.explore.count && O && !O._count) {   // a fixed 1-3 foes fight (bandits): one wave of exactly `count`, no reinforcements
    O._count = run.explore.count; O.total = 1; sp.waveSize = () => run.explore.count;
    const nw = O.nextWave.bind(O); O.nextWave = () => { nw(); O.reinforced = true; };
  }
  const pool = {};
  for (const id in run.explore.pool || {}) if (run.explore.pool[id] > 0) pool[id] = run.explore.pool[id];
  if (Object.keys(pool).length) { sp.pool = pool; sp._pool = null; sp._poolKey = null; }
  // V9: on pages 2-4 the night's shadow wisps are the page's own night monster (lantern ghosts / sky jellies / frost moths)
  const nightId = NIGHT_MONSTER[run.explore.vol];
  if (nightId && !sp._v9Night) {
    const poolNow = sp.poolNow.bind(sp);
    sp.poolNow = function poolNowV9() {
      const P = poolNow();
      if (!P || !P.shadow_wisp) return P;
      const out = Object.assign({}, P);
      out[nightId] = (out[nightId] || 0) + out.shadow_wisp;
      delete out.shadow_wisp;
      return out;
    };
    sp._v9Night = nightId;
  }
  const el = run.explore.elite;
  if (el) {
    sp.elites = [el];
    if (!ENEMIES[el]) {   // Explore elites live in ALL_ENEMIES only: spawn them like Spawner.spawnElite does
      sp.spawnElite = function spawnExploreElite(id = el) {
        const w = this.world, s = this.site(ROOM.spawnMinDist + 150);
        const en = w.spawnEnemy(id || el, s.x, s.y, { elite: true, delay: 1.0, wave: this.waves });
        if (en) { this.spawned.push(en); w.fx.ring(s.x, s.y, 30, 220, '#ff3b5c', 0.8, 10); if (w.game) w.game.audio.sfx('boss_roar', { vol: 0.45, pitch: 1.3 }); }
        return en;
      };
    }
  }
}
/** room.js hook instead of run.afterRoom: store the result and go back to the Explore page. -> true when handled. */
export function exploreRoomEnd(game, world, now = Date.now()) {
  const run = game && game.run;
  if (!run || !run.explore) return false;
  const p = activeProfile(game);
  const x = run.explore, result = world && world.result === 'win' ? 'win' : 'lose';
  let res = null;
  if (p) res = resolveFight(game, p, x.entryId, result, { now, hero: x.hero, loot: result === 'win' ? (run.loot || []) : [] });
  game.run = null;
  game.goto('expedition', { back: 'hub', loc: x.loc, battle: { entryId: x.entryId, result, won: !!(res && res.won), foe: res && res.foe, story: x.story, reached: res && res.story ? res.story.reached.map((b) => b.id) : [] } }, 'fade');
  return true;
}
/** pause.js "Abandon" during an Explore battle: back to the page, the battle stays pending. -> true when handled. */
export function exploreAbandon(game) {
  const run = game && game.run;
  if (!run || !run.explore) return false;
  const p = activeProfile(game);
  if (p && p.expedition) expOf(p).battle = null;
  const x = run.explore;
  game.run = null;
  persist(game);
  game.goto('expedition', { back: 'hub', loc: x.loc, battle: { entryId: x.entryId, result: 'abandon' } }, 'fade');
  return true;
}
export { clamp };
