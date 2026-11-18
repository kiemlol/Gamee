// Boot: create the Game, register every scene (dynamically, so one broken scene file never takes the
// whole game down), handle URL debug params, start the loop. Also used by tools/sim.mjs + tools/shot.mjs.
import { isJobHero } from './data/jobs.js';   // main jobs are never auto-picked
import { Game, W, H } from './core/engine.js';
import { assets } from './core/assets.js';
import { input } from './core/input.js';
import { audio } from './core/audio.js';
import { isBrowser, isHeadless, urlParams } from './core/env.js';
import { text } from './core/render.js';
import { HEROES, HERO_ORDER } from './data/heroes.js';
import { MAX_PARTY, MAX_HUMANS } from './data/config.js';
import { skinMap, skinScales, skinAlias } from './data/skins.js';
import { applyCostumes, SKIN_LOCKED, seedFashionDemo, equipCostume } from './game/costumes.js';
import { costumeState, isCostumeSkin, costumeLook } from './data/costumes.js';   // COSTUMES: per-adventurer equipped costumes
import { applyHubIconParam } from './data/hub_icons.js';

// Hero templates (src/data/skins.js); ?skin=bram:roman,mira:x previews a template without editing the file.
assets.skinMap = skinMap();
assets.skinScale = skinScales();
try {
  const sp = isBrowser ? new URLSearchParams(location.search).get('skin') : null;
  if (sp) for (const pair of sp.split(',')) { const [h, k] = pair.split(':'); if (h && k) { const s = skinAlias(h, k); assets.skinMap[h] = s === 'default' ? undefined : s; SKIN_LOCKED.add(h); } }   // (a ?skin preview beats the adventurer's costume)
} catch (e) { /* ignore */ }
// V6 camp button icons (src/data/hub_icons.js); ?hubicons=inventory:3,book:7 previews a choice without editing the file.
try { applyHubIconParam(urlParams().hubicons); } catch (e) { /* ignore */ }
import { loadProfiles, activeProfile, createProfile, stampRun, addBoardEntry, heroList, expForLevel, levelFromExp, applyRunBoosts, BOOST_IDS } from './game/profile.js';
import { debugFill, buyBpPremium, claimAllBp } from './game/inventory.js';
import { demoMarkNew } from './game/newitems.js';
import { townOf, syncExplore } from './game/town_bonds.js';
import { townMax } from './data/town_npcs.js';
import { bpOf, BP_XP_PER_LEVEL, BP_MAX } from './data/battlepass.js';
import { boostList } from './data/items.js';
import { premiumBuffIcons } from './game/premium.js';
import { boostIcons } from './scenes/hub_ui.js';
import { initLang } from './core/i18n.js';
import { GRACE_ORDER, GRACE_PAGES } from './data/config.js';
import { shrineOf, levelCap, startPage } from './game/shrine.js';
import { applyLooks, setLook } from './game/looks.js';
import { installAutoplay } from './game/autoplay.js';   // AUTO adventure (Premium members only, user 2026-11-05)
import { installTouch } from './core/touch.js';   // phone / tablet joystick + buttons, taps = clicks (user 2026-10-20)

/** Shrine debug: ?shrine=<pages>:<level|max> (e.g. 1:5 = page 1 full, 2:5 = page 2 open + empty, 5:max = everything),
 *  ?feathers=N (Silver Tokens). Core lines get <level>; a line that opens on page s gets <level> - 5*(s-1). */
function applyShrineParams(game, params) {
  const save = game.save;
  if (params.shrine) {
    const [pg, lv] = String(params.shrine).split(':');
    save.gracePages = Math.max(1, Math.min(GRACE_PAGES, +pg || 1));
    save.grace = save.grace || {};
    for (const id of GRACE_ORDER) {
      const cap = levelCap(id, save.gracePages);
      save.grace[id] = lv === 'max' ? cap : Math.max(0, Math.min(cap, (+lv || 0) - 5 * (startPage(id) - 1)));
    }
  }
  if (params.feathers != null && Number.isFinite(+params.feathers)) save.feathers = Math.max(0, Math.floor(+params.feathers));
  shrineOf(save);
}

/** name -> module path (relative to this file). Each scene module default-exports its Scene class. */
export const SCENE_LIST = [
  ['boot', './scenes/boot.js'], ['title', './scenes/title.js'], ['lobby', './scenes/lobby.js'],
  ['army', './scenes/army.js'],
  ['qilincraft', './scenes/qilincraft.js'],   // QILIN HUNT test bag + Qilin Set crafting (?scene=qilincraft)
  ['warmap', './scenes/warmap.js'],
  ['huntbook', './scenes/huntbook.js'],   // หนังสือล่าอสูร (game/hunt_book.js)
  ['prison', './scenes/prison.js'],   // คุกเชลย: persuade prisoners to join the army (game/captives.js)   // WAR MAP: camp ADVENTURE -> pick a place -> march with the saved army   // MYTEAM army formation (iframe army_table.html), replaces LOADOUTS before an adventure
  ['difficulty', './scenes/difficulty.js'], ['dialogue', './scenes/dialogue.js'], ['map', './scenes/map.js'],
  ['room', './scenes/room.js'], ['blessing', './scenes/blessing.js'], ['nightmare', './scenes/nightmare.js'],
  ['rest', './scenes/rest.js'], ['results', './scenes/results.js'], ['grace', './scenes/grace.js'],
  ['pause', './scenes/pause.js'], ['options', './scenes/options.js'], ['scoreboard', './scenes/scoreboard.js'],
  ['profile', './scenes/profile.js'], ['hub', './scenes/hub.js'], ['leaderboard', './scenes/leaderboard.js'],
  ['heroes', './scenes/heroes.js'], ['inventory', './scenes/inventory.js'], ['shop', './scenes/shop.js'],
  ['codex', './scenes/codex.js'], ['battlepass', './scenes/battlepass.js'],
  ['expedition', './scenes/expedition.js'],   // Expeditions world map (camp map table, key X)
  ['story', './scenes/story.js'],   // STORY mode stage map (Explore STAGES tab, camp bottom-bar Story button / key K)
  ['market', './scenes/market.js'],   // Central Market (Penny's trading post in camp, key M)
  ['townbond', './scenes/town_bond.js'],   // Town Friendship overlay (Neko / Margaret; pushOverlay('townbond', {npc}))
  ['npcgift', './scenes/npc_gift.js'],   // NPC2 fetch-trip gift popup (camp; pushOverlay('npcgift', {id, got, kept, line, flavor}))
  ['arenapick', './scenes/arena_pick.js'],
  ['serverdown', './scenes/server_down.js'],   // no server: the game waits
  ['banned', './scenes/banned.js'],   // the account is banned: no way into the game until the time is up
  ['forge', './scenes/forge.js'],   // camp Blacksmith overlay (Upgrade / Options / Fusion / Exchange; pushOverlay('forge', {hero}))
  ['teampick', './scenes/team_pick.js'],   // Bot Battle team pick (Blue heroes, Red random / chosen)   // Training Arena mode picker overlay (Dummies / Bot Battle 1v1 / 4v4 / 8v8)   // prologue cutscene "sucked into the Book of Heroes" (first start + title > Prologue)
  ['wbtest', './scenes/wb_test.js'],   // WORLD BOSS TEST MODE: ?scene=wbtest [&boss=<id>] [&heroes=...]
  ['worldboss', './scenes/world_boss.js'],   // WORLD BOSS lobby / calendar / results (camp badge under Star Score, key Y)
  ['account', './scenes/account.js'], ['pvplobby', './scenes/pvplobby.js'],   // online account (login / register) + PVP Arena lobby (campfire)
  ['mailbox', './scenes/mailbox.js'], ['mailcompose', './scenes/mail_compose.js'], ['daily', './scenes/daily_reward.js'], ['quests', './scenes/quests.js'],   // camp UI v2 overlays (game/mail.js, game/daily.js, game/quests.js)
  ['townbonds', './scenes/town_bonds.js'],   // camp UI v2.1 Town Bonds screen (bottom bar, key P; game/town_hall.js)
  // ('mybook' book shop overlay REMOVED 2026-10-31: "ระบบเปิดหนังสือเอาออก" - Misa / key L / ?scene=mybook open the summon page 'gacha' {live}; old file in backup/mybook_book_ui_2026-10-31)
  ['fashion', './scenes/fashion.js'],   // COSTUMES: Fashion Shop overlay (Pip the Stylist next to the book pile, key R; game/costumes.js)
  ['tutorial', './scenes/tutorial.js'],
  ['villagestory', './scenes/villagestory.js'],   // VILLAGE EVENT: the story and the choice before the fight
  ['ch1talk', './scenes/ch1talk.js'],   // Chapter 1 story scenes after a won stage
  ['gacha', './scenes/gacha.js'],
  // ('summon' = the forge-style SUMMON page, scenes/summon.js: NOT wired since 2026-10-31 "ไม่ผ่านเอาหน้าเดิมกลับมาก่อน"; backup/summon_forge_style_2026-10-31)
  ['dungeon', './scenes/dungeon.js'],   // Explore dungeons gate (Zombie Mine / Waterfall Cave; game/exp_dungeon.js) - ?scene=dungeon&dg=zombie|monkey   // GENERAL GACHA (5 summon looks, Star Tokens; game/gacha.js) - test: ?scene=gacha&style=1..5
  ['guidecongrats', './scenes/guide_congrats.js'],   // guided first adventure cleared (game/guide.js), overlay   // new-adventurer tutorial after the prologue (game/tutorial.js; ?scene=tutorial)
];
/** V4: scenes another engineer may still be writing — a MISSING file gets a "coming soon" stand-in instead of an error. */
const OPTIONAL_SCENES = new Set(['codex']);
const isMissingModule = (e) => /Cannot find module|ERR_MODULE_NOT_FOUND|Failed to fetch dynamically imported|error loading dynamically imported|Importing a module script failed|404/i.test(String((e && (e.code || '') + ' ' + e.message) || e));

/** Stand-in for an optional scene whose file is not there yet (works as an overlay or a scene; any key returns). */
function comingSoonScene(name) {
  return class ComingSoonScene {
    constructor(game) { this.game = game; this.t = 0; }
    enter(params = {}) { this.params = params; }
    update(dt) {
      this.t += dt;
      const m = input.menuAny();
      if (this.t > 0.3 && (m.confirm || m.back || m.start || (input.menu('kb1') || {}).click)) {
        if (this.isOverlay) this.game.popOverlay(); else this.game.goto(this.params.back || 'hub');
      }
    }
    render(ctx) {
      ctx.fillStyle = 'rgba(8,4,10,0.86)'; ctx.fillRect(0, 0, W, H);
      text(ctx, name === 'codex' ? 'Book' : name, W / 2, H / 2 - 40, { size: 72, color: '#ffe27a' });
      text(ctx, 'Coming soon!', W / 2, H / 2 + 30, { size: 34, font: 'body', weight: 800, color: '#f4e6d0', sw: 0 });
      text(ctx, 'Press any key to go back', W / 2, H / 2 + 90, { size: 26, font: 'body', color: '#aaa', sw: 0 });
    }
  };
}

/** Shown instead of a scene whose module failed to load (keeps the flow alive while others work on it). */
function brokenScene(name, err) {
  return class BrokenScene {
    constructor(game) { this.game = game; this.err = String((err && err.message) || err); }
    enter() {}
    update() {
      const m = input.menuAny();
      if (m.confirm || m.back) this.game.goto(name === 'title' ? 'lobby' : 'title');
    }
    render(ctx) {
      ctx.fillStyle = '#12070c'; ctx.fillRect(0, 0, W, H);
      text(ctx, `Scene "${name}" failed to load`, W / 2, H / 2 - 60, { size: 56, color: '#ff6a5a' });
      text(ctx, this.err.slice(0, 140), W / 2, H / 2 + 20, { size: 26, font: 'body', color: '#f4e6d0', sw: 0 });
      text(ctx, 'Press confirm to continue', W / 2, H / 2 + 90, { size: 28, font: 'body', color: '#aaa', sw: 0 });
    }
  };
}

/** Pick the scene class out of a module: default export, else the first exported class. */
function sceneClassOf(mod) {
  if (mod && typeof mod.default === 'function') return mod.default;
  for (const k in mod) if (typeof mod[k] === 'function' && /^[A-Z]/.test(k)) return mod[k];
  return null;
}

/** Create a Game and register all scenes. params = URL-style params (strings). */
export async function createGame(canvas = null, params = null) {
  const game = new Game(canvas, { params: params || urlParams() });
  if (params && params.hubicons) applyHubIconParam(params.hubicons);   // V6 (sim/shot --hubicons)
  game.sceneErrors = {};
  await Promise.all(SCENE_LIST.map(async ([name, rel]) => {
    try {
      const mod = await import(rel);
      const S = sceneClassOf(mod);
      if (!S) throw new Error('no scene class exported');
      game.register(name, S);
    } catch (e) {
      if (OPTIONAL_SCENES.has(name) && isMissingModule(e)) { console.warn(`[main] optional scene ${name} not there yet`); game.register(name, comingSoonScene(name)); return; }
      console.error(`[main] scene ${name} failed:`, e);
      game.sceneErrors[name] = e;
      game.register(name, brokenScene(name, e));
    }
  }));
  // optional mission modes (src/game/modes/): let the guarded loader finish so the very first run already sees them
  try { await (await import('./game/mode_hook.js')).modeReady; } catch (e) { /* modes not installed */ }
  installDebug(game);
  // V2 meta: profiles / leaderboard live in the save; every new run is stamped with the active adventurer
  try { loadProfiles(game); } catch (e) { console.warn('[main] profiles', e); }
  try { const { seedGiftMailAll } = await import('./game/mail.js'); if (seedGiftMailAll(game)) game.persist(); } catch (e) { console.warn('[main] gift mail', e); }   // one-time gift letters (SSR generals 2026-10-31) on save load, even without a camp visit
  try { applyLooks(game); } catch (e) { console.warn('[main] looks', e); }   // main-job looks (Swordman boy / girl)
  game.onScene(() => { try { applyLooks(game); } catch (e) { /* cosmetic */ } });
  // COSTUMES (game/costumes.js): the active adventurer's worn costumes on every screen (after the looks)
  try { applyCostumes(game); } catch (e) { console.warn('[main] costumes', e); }
  game.onScene(() => { try { applyCostumes(game); } catch (e) { /* cosmetic */ } });
  installAutoplay(game);   // AUTO button: lobby + run screens play themselves until the camp (game/autoplay.js, user 2026-10-20)
  try { const AN = await import('./game/announce.js'), OL = await import('./game/online.js'); AN.installAnnouncements(game, () => OL.api('/api/announce')); } catch (e) { console.warn('[main] announcements', e); }   // server marquee (user 2026-10-21)
  installTouch(game, canvas);
  { const PG = await import('./game/perf_guard.js'); PG.installPerfGuard(game); }   // auto quality on slow devices + device / FPS reports (2026-11-07 tablet 4 FPS)
  { const GW = await import('./core/gpu_warm.js'); GW.installWarm(game); game.warmPump = (ms) => GW.warmPump(game, ms); }   // sprites to the GPU before their first draw (2026-11-07 phone stutter)   // touch controls: merged into kb1, drawn by engine.touchRender (core/touch.js, user 2026-10-20)
  try { initLang(game); } catch (e) { console.warn('[main] lang', e); }
  game.onScene(() => { if (game.run && !game.run._ticketAsked && !game.run.test && !game.run.training && (game.run.march || game.run.story)) { game.run._ticketAsked = true; import('./game/cloud_save.js').then((C) => C.cloudOn() && C.askTicket(game, game.run && game.run.story ? 'story' : 'march')).catch(() => null); } });   // the server's ticket for this fight (step 4)
  game.onScene(() => { if (game.run) { stampRun(game, game.run); try { applyRunBoosts(game, game.run); } catch (e) { console.warn('[main] boosts', e); } } });
  installRunBoosts(game);
  try { (await import('./game/tutorial.js')).installTutorial(game); } catch (e) { console.warn('[main] tutorial', e); }   // camp gate: unfinished tutorial resumes
  { const sp = game.params || {}; if (sp.shrine || sp.feathers != null) applyShrineParams(game, sp); }   // Shrine pages debug (sim / shot)
  // where boot goes after loading
  game.startTarget = () => quickStart(game, game.params);
  return game;
}

/**
 * Debug / test entry: ?scene=room&biome=castle&node=boss&heroes=bram,rosa&bots=2&seed=1&difficulty=hard&act=1
 * Players: slot 0 = human on kb1, slots 1..bots = CPU, any extra heroes = humans on kb2/pad0/pad1.
 * Total players = max(heroes.length, 1 + bots) (max 4). Missing heroes are picked from HERO_ORDER.
 * Returns the scene name it went to.
 */
export async function quickStart(game, params = {}) {
  if (!globalThis.__HEADLESS__) {   // bans come first; ?scene= test links away from this computer are for GMs
    const OL = await import('./game/online.js');
    if (await OL.banGate(game)) { game.goto('banned', {}, 'none'); return 'banned'; }
    if (params.scene && !OL.testUrlOk(game)) params = Object.assign({}, params, { scene: 'title' });
  }
  const scene = params.scene || 'title';
  // Training Arena: ?scene=training [&heroes=<id>] [&battle=1|4|8 (Bot Battle 1v1 / 4v4 / 8v8, '4v4' works too)] (game/training.js)
  if (scene === 'training') {
    ensureProfile(game, params);
    const tr = await import('./game/training.js');
    tr.launchTraining(game, String(params.heroes || '').split(',')[0] || (activeProfile(game) || {}).heroId, { transition: 'none', biome: params.biome || undefined,   // &biome=campfort (Our Camp prototype)
      battle: params.battle ? parseInt(String(params.battle), 10) : 0, seed: params.battle && params.seed != null ? +params.seed : undefined });   // &battle=1|4|8 (Bot Battle)
    return 'room';
  }
  // BATTLE TEST (user 2026-10-28): ?scene=battletest [&bg=1..15] [&foes=qilin (the qilin hunt) | yt (the Yellow Turban hunt, &boss=1..3)] [&heroes=id,id,...] [&auto=1 (the lead fights by itself too)] - the
  // side-view background + fight camera with a fixed army vs the Yellow Turbans; nothing is saved (game/march.js startBattleTest)
  if (scene === 'battletest') {
    ensureProfile(game, params);
    // no &heroes / &auto (user 2026-10-28: "ทำระบบให้ ใส่เลือกขุนพลลงไปสู้เองได้"): pick the army on the army page first (scenes/army.js test)
    if (!params.heroes && !(params.auto === '1' || params.auto === 1 || params.auto === true)) { game.battleTestBg = +params.bg || 0; game.battleTestFoes = params.foes || ''; game.battleTestBoss = +params.boss || 0; game.battleTestDiff = params.diff || ''; game.goto('army', { mode: 'battle', test: true }); return 'army'; }
    (await import('./game/march.js')).startBattleTest(game, { bg: +params.bg || 0, foes: params.foes || '', boss: +params.boss || 0, heroes: params.heroes || '', auto: params.auto === '1' || params.auto === 1 || params.auto === true });
    return 'room';
  }
  // FORMATION prototype (formation.html): ?scene=formation&blue=bram:front,mira:back,gus:mid:s&red=... [&biome=&seed=] (':s' = a summon)
  if (scene === 'formation') {
    ensureProfile(game, params);
    const parse = (s) => String(s || '').split(',').filter(Boolean).map((e) => { const [id, row, f] = e.split(':'); return { id, row: ['front', 'mid', 'back'].includes(row) ? row : 'mid', s: f === 's' }; });   // id:row[:s] (s = summon)
    const formation = { blue: parse(params.blue), red: parse(params.red) };
    if (formation.blue.length && formation.red.length) {
      const tr = await import('./game/training.js');
      tr.launchTraining(game, formation.blue[0].id, { transition: 'none', formation, biome: params.biome || undefined, seed: params.seed != null ? +params.seed : undefined });
      return 'room';
    }
  }
  // Prologue cutscene: ?scene=intro (plays, then the title; ?lang=th for the Thai captions)
  // new-adventurer tutorial: ?scene=tutorial [&tutstep=meet|name|smith|job|gift|battle|thanks|reward &tutjob=mage &tutgender=f &profile=Name]
  if (scene === 'tutorial' && game.scenes.tutorial) { loadProfiles(game); return (await import('./game/tutorial.js')).quickTutorial(game, params); }
  // MISA'S SUMMON PAGE (the MyBook book screen is gone since 2026-10-31): ?scene=mybook or ?scene=summon = the camp at Misa + the SUMMON landing page (gacha look 5, live) [&gtab=exch]
  if (scene === 'mybook' || scene === 'summon') {
    ensureProfile(game, params);
    game.goto('hub', { from: 'quick', time: params.time, spot: 'mybook' }, 'none');
    game.pushOverlay('gacha', { live: true, tab: params.gtab, misa: params.misa });   // Misa design 4 is the default; &misa=old = the old small Misa (test)
    return 'hub';
  }
  if (scene === 'title' || scene === 'boot' || !game.scenes[scene]) { game.goto('title', params.phase === 'menu' ? { phase: 'menu', sel: params.sel } : {}, 'none'); return 'title'; }
  if (params.demo === '1' || params.demo === true) seedDemo(game);
  if (['hub', 'leaderboard', 'pvplobby', 'worldboss', 'wbtest', 'account', 'lobby', 'grace', 'results', 'heroes', 'inventory', 'shop', 'codex', 'battlepass', 'expedition', 'market', 'townbond', 'forge'].includes(scene) || params.profile) ensureProfile(game, params);
  // Central Market: ?scene=market [&mkttab=browse|sell|mine|mail &mktdemo=1 &mktq= &mktsel= &mktrange= &mkthover= &mktkey= &mktmodal=0]
  // Town Friendship: ?scene=townbond&townnpc=neko|margaret [&towndemo=1|ready &towntalk=1 &townlv=neko:2,margaret:1]
  // (opens on top of the Shop for Neko / the Explore page for Margaret; ?townback=hub puts it on the camp instead)
  if (scene === 'townbond') {
    const npc = ['margaret', 'misa', 'pip', 'chief'].includes(params.townnpc) ? params.townnpc : 'neko';
    const base = params.townback || (npc === 'neko' ? 'shop' : npc === 'misa' || npc === 'pip' || npc === 'chief' ? 'hub' : 'expedition');
    game.goto(base, { back: 'hub', theme: params.hubtheme, from: 'quick' }, 'none');
    game.pushOverlay('townbond', { npc });
    return scene;
  }
  // Blacksmith forge on top of the camp: ?scene=forge [&forgetab=upgrade|options|fusion|exchange &forgedemo=1 (sample gear + materials)]
  // camp UI v2 overlays on top of the camp: ?scene=mailbox|daily|quests
  // camp UI v2.1: ?scene=townbonds [&townbondsdemo=1 (townsfolk in every trip state)]
  if (scene === 'townbonds') { ensureProfile(game, params); game.goto('townbonds', { back: 'hub' }, 'none'); return scene; }
  // COSTUMES Fashion Shop on top of the camp: ?scene=fashion [&fashiondemo=1 (tokens + one costume per hero) &fstab=shop|wardrobe
  //   &fsall=1 (show all heroes) &fsmodal=buy:<hero:skin> &fshero=<hero> (wardrobe) &fstry=<hero:skin> &wear=<hero:skin,...>
  //   &fscelebrate=<hero:skin> &townlv=pip:4]
  if (scene === 'fashion') {
    ensureProfile(game, params);
    const p = activeProfile(game);
    if (p && params.fashiondemo) seedFashionDemo(game, p);
    game.goto('hub', { from: 'quick', time: params.time, spot: 'fashion' }, 'none');
    game.pushOverlay('fashion', { tab: params.fstab, all: params.fsall === '1', modal: params.fsmodal, hero: params.fshero, tryOn: params.fstry, celebrate: params.fscelebrate });
    return 'hub';
  }
  if (scene === 'mailbox' || scene === 'daily' || scene === 'quests') {
    ensureProfile(game, params);
    game.goto('hub', { from: 'quick', time: params.time }, 'none');
    game.pushOverlay(scene, {});
    return 'hub';
  }
  if (scene === 'forge') {
    game.goto('hub', { from: 'quick', time: params.time, spot: 'smith' }, 'none');
    game.pushOverlay('forge', { tab: params.forgetab, demo: params.forgedemo, force: params.forgeforce, auto: params.forgeauto, filter: params.forgefilter, bond: params.forgebond, pay: params.forgepay });   // &forgeforce=success|kept|broken &forgeauto=upgrade|options|fusion
    return 'hub';
  }
  if (scene === 'market') { game.goto('market', { back: 'hub', tab: params.mkttab, theme: params.hubtheme }, 'none'); return scene; }
  // Expeditions map: ?scene=expedition [&exploc=<location id> &expopen=pick|report|camp|logs &expdemo=1 &expspeed=60]
  if (scene === 'expedition') { game.goto('expedition', { back: 'hub', loc: params.exploc, open: params.expopen }, 'none'); return scene; }
  // STORY mode: ?scene=story [&storydemo=N &storycomp=odo|nell &storystage=s4 &storydlg=p|s2i|s11o|e &storyline=N &storypick=1 &storyres=win|lose]
  if (scene === 'story') { ensureProfile(game, params); game.goto('hub', { from: 'quick' }, 'none'); return 'hub'; }   // the old Odo / Nell Story mode is out (user 2026-10-29: "เนื้อเรื่องเก่า Odo/Nell อะไรพวกนี้เอาออกหมดก่อน")
  // V5.1 Battle Pass screen: ?scene=battlepass [&bpxp=N &bppremium=1 &bpclaim=all &bplevel=L (scroll to)]
  if (scene === 'battlepass') { game.goto('battlepass', { back: 'hub', level: params.bplevel != null ? +params.bplevel : undefined }, 'none'); return scene; }
  if (scene === 'heroes' || scene === 'inventory') { game.goto(scene, { back: 'hub', hero: String(params.heroes || '').split(',')[0] || null, tab: params.tab, pick: params.pick, cursor: params.cursor }, 'none'); return scene; }
  // V4: ?scene=shop [&shoptab=buy|sell] [&hubtheme=]   ?scene=codex (on top of the camp)
  if (scene === 'shop') { game.goto('shop', { back: 'hub', tab: params.shoptab || params.tab, theme: params.hubtheme }, 'none'); return scene; }
  if (scene === 'codex') { game.goto('hub', { from: 'quick', time: params.time }, 'none'); game.pushOverlay('codex', { overlay: true, back: 'hub', from: 'hub', tab: params.tab }); return 'hub'; }
  if (scene === 'profile') { game.goto('profile', { mode: params.mode || 'select', back: 'title', hero: String(params.heroes || '').split(',')[0] || null }, 'none'); return scene; }
  if (scene === 'hub' && params.summons) game.lobbySummons = String(params.summons).split(',').map((x) => x.trim());
  if (scene === 'hub') { game.goto('hub', { from: params.from || 'quick', time: params.time, spot: params.spot }, 'none'); return scene; }   // ?hubtheme=<id> is read by hub.js
  if (scene === 'leaderboard') { game.goto('leaderboard', { back: 'hub', tab: params.tab }, 'none'); return scene; }
  // online: ?scene=account [&tab=register]  ?scene=pvplobby [&mode=hardcore]  (needs the game server; offline shows a notice)
  if (scene === 'account') { game.goto('account', { back: 'title', tab: params.tab }, 'none'); return scene; }
  if (scene === 'pvplobby') { game.goto('pvplobby', { back: 'hub', mode: params.mode }, 'none'); return scene; }
  if (scene === 'wbtest') { game.goto('wbtest', { boss: params.boss, heroes: params.heroes }, 'none'); return scene; }
  if (scene === 'worldboss') { game.goto('worldboss', { back: 'hub', view: params.tab }, 'none'); return scene; }   // ?scene=worldboss [&tab=calendar]
  if (scene === 'lobby') {
    if (params.summons) game.lobbySummons = String(params.summons).split(',').map((x) => x.trim());   // preset SUMMON picks (lobby / hub)
    game.goto(scene, { from: 'hub', hostDev: 'kb1' }, 'none'); return scene;
  }
  if (scene === 'grace' || scene === 'options') { game.goto(scene, {}, 'none'); return scene; }
  const run = await import('./game/run.js');
  const seed = params.seed != null ? +params.seed : undefined;
  const heroes = String(params.heroes || '').split(',').map((s) => s.trim()).filter((h) => HERO_ORDER.includes(h));
  // V4.3: up to MAX_PARTY heroes (config.js); humans beyond the first take kb2 / pad0..3 (MAX_HUMANS)
  const bots = params.bots != null ? Math.max(0, Math.min(MAX_PARTY - 1, +params.bots || 0)) : (heroes.length > 1 ? heroes.length - 1 : 0);
  const total = Math.min(MAX_PARTY, Math.max(1, heroes.length, 1 + bots));
  const humanDevs = ['kb1', 'kb2', 'pad0', 'pad1', 'pad2', 'pad3'].slice(0, MAX_HUMANS);
  const players = [];
  let h = 0;
  for (let i = 0; i < total; i++) {
    let heroId = heroes[i];
    const N = HERO_ORDER.length;
    if (!heroId) { while (players.some((p) => p.heroId === HERO_ORDER[h % N]) || heroes.includes(HERO_ORDER[h % N]) || isJobHero(HERO_ORDER[h % N])) h++; heroId = HERO_ORDER[h % N]; h++; }   // auto picks: no main-job heroes
    const isBot = i > 0 && i <= bots;
    const dev = isBot ? 'bot' + (i - 1) : humanDevs[players.filter((p) => !p.isBot).length] || 'kb2';
    players.push({ heroId, dev, isBot, colorIdx: i });
  }
  // V3: ?profile=Name makes P1 the adventurer (profile hero build, pets, stamina) in quick-start runs
  if (params.profile && players[0] && !players[0].isBot) players[0].profile = true;
  const g = run.newRun(game, { players, difficulty: params.difficulty || 'normal', seed });
  game.run = g;
  stampRun(game, g);
  try { applyRunBoosts(game, g); } catch (e) { /* debug ?boosts= */ }
  const biome = params.biome || 'forest';
  const act = params.act != null ? +params.act : ({ forest: 0, castle: 1, rift: 2 })[biome] || 0;
  if (act !== g.act && run.generateActMap) { g.act = act; run.generateActMap(g, act); }
  if (scene === 'room' || scene === 'pause') {
    const type = params.node || 'battle';
    const node = (run.makeNode ? run.makeNode(g, type, biome) : null) || { id: 'debug', type, biome, title: 'Debug Room', col: 0, row: 0, next: [] };
    node.biome = biome;
    // ?wild=snow: make it a Wild Rift room (that biome's arena + pool, swirl tag, rift title)
    if (params.wild && run.makeWild) { node.home = biome; run.makeWild(g, node, String(params.wild)); }
    // ?mission=<id>: a mission-mode room (src/game/modes; ignored when the folder is absent)
    if (params.mission) { const mh = await import('./game/mode_hook.js'); const api = await mh.modeReady; if (api) api.forceMode(game, g, node, String(params.mission)); }
    g.map.nodes.push(node);
    g.map.current = node.id;
    game.goto('room', { node }, 'none');
    if (scene === 'pause') { game.pushOverlay('pause', {}); return 'pause'; }
    return 'room';
  }
  const extra = {};
  if (scene === 'dialogue') Object.assign(extra, { script: params.script || 'intro', next: 'map', force: true });
  if (scene === 'blessing') Object.assign(extra, { rare: params.rare === '1' || params.rare === true, variant: params.variant === 'boss' ? 'boss' : undefined });
  if (scene === 'results') {
    Object.assign(extra, { result: params.result || 'win', phase: params.phase });
    if (params.rich === '1' || params.loot === '1') {   // sample loot + a profile slot so the hero EXP / LOOT pages show
      const { rollRoomLoot, makeRand } = await import('./data/items.js');
      const r = makeRand(+params.seed || 7); g.loot = [];
      for (const type of ['battle', 'elite', 'battle', 'boss', 'treasure']) g.loot.push(...rollRoomLoot(r, { type, act: 1, difficulty: g.difficulty }));
      if (g.players[0]) g.players[0].profile = true;
      if (params.summons) g.summons = String(params.summons).split(',').map((x) => x.trim()).filter((id) => HEROES[id] && !g.players.some((pl) => pl.heroId === id)).map((heroId) => ({ heroId, build: { level: 1 } }));
      g.roomLog = [{ type: 'battle', act: 0, result: 'win', time: 60, phase: 'day' }, { type: 'elite', act: 1, result: 'win', time: 80, phase: 'night' }, { type: 'boss', act: 1, result: 'win', time: 120, phase: 'day' }];
      g.roomTime = 260; g.depth = Math.max(g.depth || 0, g.roomLog.length);   // debug stills: '3 rooms cleared' matches the sample log
    }
  }
  game.goto(scene, extra, 'none');
  return scene;
}

/** quickStart helper: make sure an adventurer exists (hub / leaderboard / results need one). */
function ensureProfile(game, params = {}) {
  loadProfiles(game);
  let p = activeProfile(game);
  if (!p) {
    const heroes = String(params.heroes || '').split(',').map((x) => x.trim()).filter((x) => HEROES[x]);
    // ?starter=1: a NEW adventurer under the MyBook rule (owns Milo + its hero only); default = an older-style adventurer
    const starter = params.starter === '1' || params.starter === true;
    p = createProfile(game, params.profile && params.profile !== true ? String(params.profile) : 'Tester', heroes[0] || (starter ? 'milo' : heroList()[0]) || 'bram', starter ? { starter: true, own: heroes.slice(0, 1) } : {});
    if (p) p.noJobOffer = true;   // debug adventurer: no Bruno job offer in the camp (?joboffer=1 forces it)
    if (p && params.level) { p.exp = expForLevel(Math.max(1, +params.level || 1)) + 10; p.level = levelFromExp(p.exp); game.persist(); }
    // V3 debug: ?rich=1 = levelled heroes + a full bag (screenshots)
    if (p && (params.rich === '1' || params.rich === true)) debugFill(game, p);
  }
  // NEW item tags debug: ?newdemo=1 tags a sample of the bag NEW (screenshots)
  if (p && params.newdemo && params.newdemo !== '0') { demoMarkNew(p); game.persist(); }
  // V4: ?gold=N sets the adventurer's gold (shop testing)
  if (p && params.gold != null && Number.isFinite(+params.gold)) { p.gold = Math.max(0, Math.floor(+params.gold)); game.persist(); }
  if (p && params.stars != null && Number.isFinite(+params.stars)) { p.stars = Math.max(0, Math.floor(+params.stars)); game.persist(); }   // V4.1 debug: ?stars=N
  // V5.1 debug: ?bpxp=N (Battle Pass XP), ?bppremium=1 (buys Premium, adds the Star Token it costs), ?bpclaim=all,
  // ?unlock=liubei,christmas (BP hero / theme unlocks), ?boosts=might,phoenix (queued next-adventure boosts)
  if (p && params.bpxp != null && Number.isFinite(+params.bpxp)) { bpOf(p).xp = Math.max(0, Math.min(BP_XP_PER_LEVEL * (BP_MAX - 1), Math.floor(+params.bpxp))); game.persist(); }
  if (p && (params.bppremium === '1' || params.bppremium === true) && !bpOf(p).premium) { p.stars = (p.stars || 0) + 1; buyBpPremium(game, p); }
  if (p && params.bpclaim === 'all') claimAllBp(game, p);
  if (p && params.unlock) for (const id of String(params.unlock).split(',')) {
    const k = id.trim(); if (!k) continue;
    if (HEROES[k]) { if (!p.unlockedHeroes.includes(k)) p.unlockedHeroes.push(k); } else if (!p.unlockedThemes.includes(k)) p.unlockedThemes.push(k);
  }
  // Town Friendship debug: ?townlv=neko:2,margaret:1 (friendship levels; Margaret = Explore Lv - 1)
  if (p && params.townlv) { const t = townOf(p); for (const pair of String(params.townlv).split(',')) { const [k, v] = pair.split(':'); if (t[k]) { t[k].lv = Math.max(0, Math.min(townMax(k), +v || 0)); t[k].given = {}; } } syncExplore(p); game.persist(); }
  // COSTUMES debug: ?wear=magefire:mage_m_frost[,mageice:mage_f_fox,archer:f_blossom] gives (free) + equips costumes on this adventurer
  if (p && params.wear) for (const pair of String(params.wear).split(',')) {
    const [h, k] = pair.split(':'); if (!h || !k) continue;
    const st = costumeState(p); if (!st.owned.includes(h + ':' + k) && isCostumeSkin(h, k)) st.owned.push(h + ':' + k);
    const lk = isCostumeSkin(h, k) ? costumeLook(h, k) : null; if (lk) setLook(game, h, lk);   // per-look costume (ARCHER girl ...): its look too
    equipCostume(game, p, h, k);
  }
  if (p && params.boosts) { p.nextRun = {}; for (const id of String(params.boosts).split(',')) if (BOOST_IDS.includes(id.trim())) p.nextRun[id.trim()] = 1; }
  // ?stamina=N sets the stamina (and turns the headless stamina bypass off), ?stamina=inf never runs out
  if (p && params.stamina != null && params.stamina !== 'inf' && Number.isFinite(+params.stamina)) { p.stamina.cur = Math.max(0, Math.min(99, +params.stamina)); p.stamina.last = Date.now() - (+params.staminaAgo || 0) * 1000; game.persist(); }
  return p;
}

/** quickStart ?demo=1: a few adventurers + leaderboard rows (screenshots / manual testing; in-memory in tools). */
function seedDemo(game) {
  loadProfiles(game);
  if (game.save.profiles.length) return;
  const ids = heroList();
  const demo = [['Moss', 'brakka', 23, 9], ['สมชาย', 'sera', 31, 14], ['Captain Glow', 'garrick', 12, 4], ['Pip', 'fen', 6, 1], ['Biscuit', 'rosa', 2, 0]];
  const now = Date.now();
  demo.forEach(([name, hero, lvl, wins], i) => {
    const p = createProfile(game, name, HEROES[hero] ? hero : ids[i % ids.length]);
    if (!p) return;
    p.noJobOffer = true;
    p.exp = expForLevel(lvl) + 40 * (i + 1); p.level = levelFromExp(p.exp);
    Object.assign(p.stats, { runs: wins * 2 + 3, wins, losses: wins + 3, kills: wins * 180 + 40 });
    for (let k = 0; k < wins; k++) {
      const d = k % 3 === 2 ? 'hard' : k % 5 === 4 ? 'extreme' : 'normal';
      const tsec = 900 + ((i * 97 + k * 131) % 700) - lvl * 6;
      if (p.stats.bestTime[d] == null || tsec < p.stats.bestTime[d]) p.stats.bestTime[d] = tsec;
      addBoardEntry(game, { profileId: p.id, name: p.name, heroId: p.heroId, level: p.level, difficulty: d, timeSec: tsec, party: 1 + ((k + i) % MAX_PARTY), cpu: (k + i) % 3, date: now - (k + 1) * 86400000 * (i + 1) });
    }
  });
  game.save.activeProfile = game.save.profiles[0] && game.save.profiles[0].id;
  loadProfiles(game);
  game.persist();
}

/**
 * V5.1 next-adventure boosts inside rooms (glue, wraps the room scene's update / render once):
 *  - Phoenix Feather (run.boosts.phoenix): ~1 s after the adventurer's hero goes down it rises at 60 % HP in a burst of
 *    flame; the fall does not count toward the two-strike rule. (HUD/player code may take this over: set
 *    globalThis.__PHOENIX_HANDLED__ = true to switch this hook off.)
 *  - buff icons of run.boosts under the top-left H1 panel stack, unless the HUD draws them itself
 *    (globalThis.__HUD_DRAWS_BOOSTS__ = true). Helpers: items.boostList(run), hub_ui.boostIcons(ctx, list, x, y, size).
 */
function installRunBoosts(game) {
  const R = game.scenes.room;
  if (!R || !R.prototype || R.prototype.__boosts) return;
  R.prototype.__boosts = true;
  const up = R.prototype.update, draw = R.prototype.render;
  R.prototype.update = function (dt) {
    up.call(this, dt);
    try { phoenixTick(game, this.world, dt); } catch (e) { /* never break a room */ }
  };
  R.prototype.render = function (ctx) {
    draw.call(this, ctx);
    if (globalThis.__HUD_DRAWS_BOOSTS__) return;
    try {
      const run = game.run, list = run && run.boosts ? boostList(run.boosts) : [];   // (a used Phoenix Feather disappears)
      const pvp = !!(run && (run.pvp || (run.training && run.training.pvp)));   // (Jinli's buff never goes to PvP)
      if (!pvp) list.push(...premiumBuffIcons(activeProfile(game)));
      if (!list.length || !this.world) return;
      const t = this.world.time || 0;
      // bottom centre (free with <= 4 heroes); 5+ heroes use the HUD bottom row -> right of the H1 panel's hearts
      const big = (this.world.players || []).filter((pl) => !pl.isSpirit && !pl.isSummon).length > 4;
      boostIcons(ctx, list.filter((b) => b.id !== 'phoenix' || run.boosts.phoenix > 0), big ? 410 : 1920 / 2 - (list.length * 40) / 2, big ? 183 : 1048, 34, { t });
    } catch (e) { /* cosmetic */ }
  };
}
function phoenixTick(game, world, dt) {
  const run = game.run, b = run && run.boosts;
  if (globalThis.__PHOENIX_HANDLED__ || !world || !b || !(b.phoenix > 0)) return;
  for (const pl of world.players || []) {
    const sl = pl && pl.slotData;
    if (!sl || !sl.profile || pl.isSpirit || !pl.downed || pl.out || pl.dead) { if (pl) pl._phxT = 0; continue; }
    pl._phxT = (pl._phxT || 0) + dt;
    if (pl._phxT < 1.1) continue;
    pl._phxT = 0; b.phoenix -= 1;
    sl.falls = Math.max(0, (sl.falls || 1) - 1);
    pl.revive(world, null, 0.6);
    const h = pl.height || 120;
    if (world.fx && world.fx.sticker) world.fx.sticker(pl.x, pl.y - h - 96, 'PHOENIX REBIRTH!', '#ff8a3a');
    if (world.fx) { world.fx.ring(pl.x, pl.y, 20, 260, '#ff8a3a', 0.7, 12); world.fx.light(pl.x, pl.y - 60, 420, '#ffb060', 0.9, 1.2); }
    if (world.particles) { world.particles.burst('holy', pl.x, pl.y - 60, 26, { colors: ['#ff6a2a', '#ffb84a', '#ffe27a'], r: 40 }); world.particles.burst('spark', pl.x, pl.y - 40, 20, { r: 50, color: '#ffb060' }); }
    if (world.shake) world.shake(8, 0.3);
  }
}

/** Debug overlay + keys: F1 invincible, F2 kill all, F3 win room, F4 hitboxes, F6 toggle overlay. */
function installDebug(game) {
  game.debugUpdate = () => {
    const d = game.debug;
    if (input.pressedKey('F6')) d.on = !d.on;
    if (!d.on) return;
    const w = game.scene && game.scene.world;
    if (input.pressedKey('F1')) d.invincible = !d.invincible;
    if (input.pressedKey('F2') && w && w.killAll) w.killAll();
    if (input.pressedKey('F3') && w && w.winNow) w.winNow();
    if (input.pressedKey('F4')) d.hitboxes = !d.hitboxes;
  };
  game.debugRender = (ctx) => {
    const d = game.debug;
    if (!d.on) return;
    const w = game.scene && game.scene.world;
    const parts = [`${d.fps} fps`, game.sceneName];
    if (w) parts.push(`E${w.enemies.length} P${w.projectiles.length} part${w.particles.alive || 0} L${w.lighting.count}`);
    if (d.invincible) parts.push('INVINCIBLE');
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, 760, 40);
    text(ctx, parts.join('  |  '), 12, 20, { size: 22, font: 'body', align: 'left', sw: 0, color: '#9dff8a' });
    text(ctx, 'F1 god  F2 kill  F3 win  F4 hitbox', W - 12, 20, { size: 18, font: 'body', align: 'right', sw: 0, color: '#ccc' });
    const errs = game.errors;
    for (let i = 0; i < errs.length; i++) text(ctx, errs[i].split('\n').slice(0, 2).join(' '), 12, 70 + i * 26, { size: 18, font: 'body', align: 'left', sw: 3, color: '#ff6a5a', maxWidth: W - 24 });
    ctx.restore();
  };
}

/** Browser entry. */
async function boot() {
  const canvas = document.getElementById('game');
  const game = await createGame(canvas);
  window.__game = game;
  input.attach(window, canvas);
  const unlock = () => audio.unlock();
  for (const ev of ['keydown', 'mousedown', 'pointerdown', 'touchstart']) window.addEventListener(ev, unlock, { passive: true });
  window.addEventListener('gamepadconnected', () => { input.lastKind = 'pad'; });
  game.goto('boot', {}, 'none');
  game.start();
}

if (isBrowser && !isHeadless) boot().catch((e) => { console.error(e); document.body.textContent = 'Failed to start: ' + e; });

export { assets };
