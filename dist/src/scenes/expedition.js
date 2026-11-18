// EXPEDITIONS world map (docs/ARCH.md §20): send 1-3 of the adventurer's heroes on real-time trips to the Frontier Wilds
// (mines, forests, ruins, villages, monster lairs, shrines), watch their tokens walk the trails, read the story log when
// they come home and claim the loot. Opened from the camp map table (station 'expedition', key X). params {back, loc,
// open: 'pick'|'report'|'camp'|'logs'} (debug / shots; ?expdemo=1 seeds a lived-in state, ?expspeed=N shortens trips).
// Input: mouse (hover / click), keyboard (arrows / WASD move focus, Enter select, Esc back, U Upgrade Explore (Margaret's
// Town Friendship overlay 'townbond'), C claim box, L logs,
// Q / E browse logs, 1-3 stance, T pickaxe, F9 finish trips in debug) and gamepad (stick / D-pad, A, B, Y camp, X logs,
// LB / RB; Y = Upgrade Explore). Logic: game/expedition.js (pure); drawing: expedition_ui.js (map) + expedition_panels.js (column, modals).
// Explore v2 (§21): tabs MAP / STORY / BONDS (Tab, pad LB / RB), cutscenes (mode 'cut', auto-played when new scenes are
// waiting), the Fight card (mode 'fight') for trips paused at a battle (FIGHT! = a real room battle, A = auto-resolve)
// and the battle result card (mode 'result', params.battle after a room). Extra params: {tab, npc, battle}.
// V9 map pages (docs/STORY_V9.md §11a, game/expedition.js pagesOf / setPage / markPageSeen): one painted map per volume.
// Flip pages with the ribbon tabs I-IV (sealed pages toast how to open them), the curled page corners, [ / ] or
// PageUp / PageDown (map tab) and pad LT / RT; a page turn animates (this.flip, expedition_ui.js drawPageTurn). A page's
// FIRST opening (pagesOf().justOpened, after the previous volume's finale scene) plays mode 'opening': page turn, the
// wax seal cracks, a "NEW VOLUME" banner drops, then the new volume's first scene. Debug: ?exppage=N[:all] ?expvol=N
// ?expperks=... (seedExpDebug), ?expflip=<page>[:<0..1 frozen progress>] (a page turn), ?explegend=1 (a finished page
// 2-4 trip whose report holds a legendary encounter, report open).
import { EXPLORE_STORY, EXPLORE_NPCS } from '../data/config.js';   // old story / NPCs off (2026-10-30)
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { Particles } from '../core/particles.js';
import { vignette, glow, roundRect, text } from '../core/render.js';
import { tr } from '../core/i18n.js';
import { activeProfile, loadProfiles, canAdventure, spendStamina, tickStamina } from '../game/profile.js';
import {
  expOf, syncClock, startExpedition, claimExpedition, claimBox, progressOf, craftPickaxe, healHero,
  locState, expSpeed, debugFinish, heroState, seedDemo, maxParties, heroPower,
  pagesOf, setPage, markPageSeen, seedExpDebug, planOf, snapshotHero, encSnapshot, roster, MIN_MS,
} from '../game/expedition.js';
import { LOCATIONS, CAMP_ID, STANCE_ORDER, PARTY_MAX, PICKAXE_ID, MAPS, volOf, locsOfVol } from '../data/expeditions.js';
import { countOf } from '../game/inventory.js';
import { launchBattle, autoResolve, pendingFight, pendingFights, resolveFight } from '../game/explore_battle.js';
import { nextUnseen, markSeen, objectiveInfo, storyBattleAt, advanceStory, seedStoryDemo, stepToward, FINALE_REWARD } from '../game/explore_story.js';
import { talkNpc, giveGift, turnInQuest, inviteNpc, doTrade, questOf, canInvite, seedBondsDemo } from '../game/explore_bonds.js';
import { NPC_ROSTER } from '../data/explore_npcs.js';
import { BEATS, VOLUMES } from '../data/explore_story.js';
import { itemName } from '../data/items.js';
import { drawStoryTab, drawCutscene, makeCut, cutLineDone, cutJump, makeArcCut, cutBeat } from './expedition_story.js';
// V8 Hero Tales + recruitment (game/explore_arcs.js, scenes/expedition_tales.js): Story tab view 'tales', tale cutscenes
// (cut.arc), the recruit celebration card (mode 'recruit'). Debug: ?exparc=<tale>:<step> (seed a tale), ?expview=tales,
// ?exptale=<tale> (select), ?exprecruit=<heroNpc> (show the card), ?expfilter=heroes|town (Bonds list filter).
import { nextArcUnseen, markArcSeen, advanceArcs, seedArcDemo, arcState, arcObjectiveInfo } from '../game/explore_arcs.js';
import { ARC_BY_ID } from '../data/explore_heroes.js';
import { drawRecruitCard } from './expedition_tales.js';
import { seedArcBattleDemo } from '../game/explore_arcs_debug.js';
import { drawBondsTab } from './expedition_bonds.js';
import { drawFightCard, drawBattleResult } from './expedition_fight.js';
import { Pointer } from './screens_ui.js';
import { navSpatial, bumpers, padFace, wheel } from './hub_items.js';
import {
  drawMapBase, buildFog, drawFog, drawEdges, drawTokens, drawPins, routePoly, pinXY, placeLabel, ROMAN, drawPageFrame,
  drawPageTurn, drawVolumeBanner, TURN_DUR, OPEN_T, ribbonRect,
} from './expedition_ui.js';
import { expPending, playExpScene, expBeat, expScoutHint, expGoalText, expTrustTry, expStoryOf, openTownsfolkQuests, expTownsfolkTry } from '../game/exp_story.js';
import { EXP_STORY_TITLE, EXP_BEATS } from '../data/exp_story.js';
import { drawColumn, drawPicker, drawReport, drawCamp, drawToast, reportFromEntry, drawScoutCard } from './expedition_panels.js';

export default class ExpeditionScene {
  constructor(game) {
    this.game = game; this.t = 0; this.ui = []; this.prevUi = []; this.focus = null; this.mode = 'map';
    this.ptr = new Pointer(); this.padMem = {}; this.parts = new Particles(); this.toasts = [];
    this.sel = CAMP_ID; this.pop = 0; this.hover = null; this.fog = null; this.fogKey = '';
    this.tab = 'map'; this.cut = null; this.fc = null; this.br = null; this.storyCh = null; this.bondSel = null; this.bondLine = null; this.bondTalkT = 0;
    this.fightMode = 'ask';
    this.storyView = 'main'; this.talesSel = null; this.talesScroll = 0; this.bondScroll = 0; this.bondFilter = 'all'; this.rc = null; this.focusMoved = false;
    this.fogs = {}; this.flip = null; this.opening = null; this.trigMem = {}; this.storyVol = 0;   // V9 map pages
  }
  enter(params = {}) {
    const g = this.game;
    loadProfiles(g);
    this.params = params;
    this.p = activeProfile(g);
    if (!this.p) { this.redirect = true; return; }
    this.expWait = true;
    if (expTrustTry(g, this.p) && g.persist) g.persist();
    this.movedInNow = expTownsfolkTry(g, this.p);   // a townsfolk quest finished while away (story part / items in the bag now)
    if (this.movedInNow.length && g.persist) g.persist();   // a trust quest completed outside a dungeon run (items gathered later): hand them over now
    this.now = Date.now();
    syncClock(this.p, this.now);
    if (g.params && g.params.expdemo && g.params.expdemo !== '0') seedDemo(g, this.p, this.now, +g.params.expdemo || 1);   // debug / shots
    if (g.params && g.params.expstory != null) seedStoryDemo(g, this.p, +g.params.expstory, g.params.expscenes === '0');   // debug / shots
    if (g.params && g.params.expbonds) seedBondsDemo(g, this.p, g.params.expbonds);                                   // debug / shots
    if (g.params && g.params.expbeat != null) { const es = expStoryOf(this.p); es.beat = Math.max(0, Math.min(EXP_BEATS.length - 1, +g.params.expbeat | 0)); es.seen = EXP_BEATS.slice(0, es.beat + 1).map((b) => b.id); }   // debug / shots: the new Explore story at beat N, scenes seen
    if (g.params && g.params.exparc) for (const sp of String(g.params.exparc).split(',')) seedArcDemo(g, this.p, sp);  // debug / shots (V8)
    if (g.params && g.params.expdemoarc) seedArcBattleDemo(g, this.p, g.params.expdemoarc, this.now);                 // V8: a tale battle waits
    seedExpDebug(g, this.p, this.now);                                                                                // V9: ?expvol= ?exppage= ?expperks=
    this.e = expOf(this.p);
    advanceArcs(g, this.p, this.now);   // V8: tales opened by story progress made before this version
    this.speed = expSpeed(g);
    g.audio.music('map');
    this.wheel = wheel();
    // V9: the page shown = the remembered page (params.loc flips to its page); the selection stays on that page
    if (params.loc && LOCATIONS[params.loc]) setPage(g, this.p, volOf(params.loc));
    const pg = this.page, onPg = this.e.active.filter((a) => volOf(a.loc) === pg);
    const first = onPg.find((a) => progressOf(a, this.now).done);
    this.sel = params.loc && (LOCATIONS[params.loc] || params.loc === CAMP_ID) ? params.loc : first ? first.loc : onPg[0] ? onPg[0].loc : this.e.unlocked.find((id) => volOf(id) === pg) || CAMP_ID;
    this.focus = 'pin:' + this.sel;
    if (params.open === 'pick') this.openPick(this.sel, true);
    else if (params.open === 'report') {
      const a = this.e.active.find((x) => x.loc === params.loc) || first || this.e.active[0];
      if (a) { this.openReport(a.id); if (g.params && g.params.expclaim && progressOf(a, this.now).done) this.claim(); }   // debug / shots: ?expclaim=1
      else if (this.e.logs.length) this.openLog(this.e.logs.length - 1);
    }
    else if (params.open === 'logs' && this.e.logs.length) this.openLog(this.e.logs.length - 1);
    else if (params.open === 'camp') this.openCamp();
    // Explore v2: tab / NPC / fight card / battle result / scenes
    this.fightMode = this.e.fightPref === 'auto' ? 'auto' : 'ask';
    const gp = g.params || {};
    const tab = params.tab || gp.exptab;
    if ((tab === 'story' && EXPLORE_STORY) || (tab === 'bonds' && EXPLORE_NPCS)) this.tab = tab;
    const npc = params.npc || gp.expnpc;
    if (npc && NPC_ROSTER[npc]) { this.tab = 'bonds'; this.bondSel = npc; }
    if (gp.expfilter === 'heroes' || gp.expfilter === 'town') this.bondFilter = gp.expfilter;   // V8 debug / shots
    if (params.view === 'tales' || gp.expview === 'tales') { this.tab = 'story'; this.storyView = 'tales'; }
    const tale = params.tale || gp.exptale;
    if (tale && ARC_BY_ID[tale]) { this.tab = 'story'; this.storyView = 'tales'; this.talesSel = tale; }
    if (gp.exprecruit && NPC_ROSTER[gp.exprecruit] && !this._recruitShown) { this._recruitShown = true; this.openRecruit(gp.exprecruit); }
    if (params.battle) { this.br = Object.assign({ t: 0 }, params.battle); this.mode = 'result'; this.focus = null; }
    else if (gp.expfight && !this._fought) {   // debug / shots: ?expfight=1 launches the waiting battle, =win|lose resolves it
      this._fought = true;
      const pf = pendingFights(this.p, this.now)[0];
      if (pf && (gp.expfight === 'win' || gp.expfight === 'lose')) {
        const r = resolveFight(g, this.p, pf.entry.id, gp.expfight, { now: this.now, hero: pf.entry.heroes[0].id });
        this.br = { result: gp.expfight, won: r.won, foe: r.foe, story: r.won && pf.story ? pf.story.id : null, t: 0 }; this.mode = 'result';
      } else if (pf) { this.openFight(pf.entry.id); this.launchFight(); }
    }
    else if (params.open === 'fight' || gp.expopen === 'fight') { const pf = pendingFights(this.p, this.now)[0]; if (pf) this.openFight(pf.entry.id); }
    else if (gp.expscene != null && BEATS[+String(gp.expscene).split(':')[0]]) {   // ?expscene=N or N:line
      const [si, li] = String(gp.expscene).split(':').map(Number);
      this.playScene(si, false); cutJump(this, li, this.p);
    }
    else if (gp.exparcscene && ARC_BY_ID[String(gp.exparcscene).split(':')[0]]) {   // V8 debug / shots: ?exparcscene=<tale>:<step>[:line]
      const [ai, si, li] = String(gp.exparcscene).split(':');
      this.playArcScene(ai, +si || 0, false, true); if (this.cut) cutJump(this, +li || 0, this.p);
    }
    else if (gp.explegend && !this._legend) { this._legend = true; this.legendDemo(); }   // V9 debug / shots
    else if (gp.expflip && !this._flipped && this.mode === 'map') {   // V9 debug / shots: ?expflip=<page>[:<frozen progress 0..1>]
      this._flipped = true;
      const [fv, fk] = String(gp.expflip).split(':');
      if (this.flipTo(+fv) && this.flip && fk != null && fk !== '') this.flip.freeze = Math.max(0, Math.min(1, +fk)) * this.flip.dur;
    }
    else if (!params.open && !gp.expopen && this.mode === 'map' && pagesOf(this.p).justOpened) this.startOpening(pagesOf(this.p).justOpened);   // V9
    else if (!params.open && !gp.expopen && gp.expscenes !== '0' && this.mode === 'map' && nextUnseen(this.p) >= 0) this.playScene(nextUnseen(this.p), true);
    if (gp.expstoryvol && this.tab === 'story') this.storyVol = +gp.expstoryvol || 0;   // V9 debug / shots: Story tab volume
  }
  exit() { if (this.wheel) this.wheel.destroy(); this.game.persist(); }

  // ------------------------------------------------------------------ helpers
  hit(id, r, act, opts = {}) { this.ui.push(Object.assign({ id, r, act }, opts)); return r; }
  toast(title, sub = '', color = '#ffe08a') { this.toasts = [{ title, sub, color, t: 0, dur: 3 }]; }
  sfx(n, o) { this.game.audio.sfx(n, o); }
  /** Select a pin; a place on another map page flips to that page first (animated on the map, instant behind a modal). */
  selectLoc(id) {
    if (LOCATIONS[id] && volOf(id) !== this.page && pagesOf(this.p).open.includes(volOf(id))) this.flipTo(volOf(id), { keepSel: true, instant: !(this.mode === 'map' && this.tab === 'map') });
    if (this.sel !== id) { this.sel = id; this.pop = 0; }
  }
  /** V9: the map page shown (1-4). */
  get page() { return pagesOf(this.p).cur; }
  isFocus(id) { return this.focus === id; }
  countOf(id) { return countOf(this.p, id); }
  /** Hero power (stats.js via game/expedition.js), cached for a second (the panels ask every frame). */
  pow(id) {
    let c = this._pow;
    if (!c || this.t - c.t > 1) c = this._pow = { t: this.t, m: new Map() };
    let v = c.m.get(id);
    if (v == null) { v = heroPower(this.p, id); c.m.set(id, v); }
    return v;
  }

  // ------------------------------------------------------------------ actions
  activatePin(id) {
    if (this.sel !== id) { this.selectLoc(id); this.sfx('ui_card', { vol: 0.6 }); return; }
    if (id === CAMP_ID) { this.openCamp(); return; }
    const st = locState(this.p, id);
    if (st !== 'unlocked') { this.sfx('ui_back', { vol: 0.6 }); this.toast('Hidden in the fog', 'Explore a neighbouring place first: scouting reveals what is next to it.', '#c8d4f0'); return; }
    const a = this.e.active.find((x) => x.loc === id);
    if (a && progressOf(a, this.now).paused) { this.openFight(a.id); return; }
    if (a) { this.openReport(a.id); return; }
    this.openPick(id);
  }
  openPick(loc, quiet) {
    if (!LOCATIONS[loc] || locState(this.p, loc) !== 'unlocked') return;
    const busy = this.e.active.find((x) => x.loc === loc);
    if (busy) { this.openReport(busy.id); return; }
    if (this.e.active.length >= maxParties(this.p)) {
      this.sfx('ui_back'); this.toast('All parties are out', 'Wait for one to return, or Upgrade Explore: befriend Margaret (U).', '#ffb09a');
      if (!quiet) return;
    }
    const prev = this.pk && this.pk.loc === loc ? this.pk : null;
    this.pk = { loc, ids: prev ? prev.ids.filter((id) => heroState(this.p, id, this.now).kind === 'free') : [], stance: prev ? prev.stance : 'balanced', tool: false, t: 0, fight: this.fightMode, story: storyBattleAt(this.p, loc) };
    if (LOCATIONS[loc].type === 'mine' && countOf(this.p, PICKAXE_ID) > 0) this.pk.tool = true;
    if (quiet && this.game.params && this.game.params.exppick) this.pk.ids = String(this.game.params.exppick).split(',').filter((id) => heroState(this.p, id, this.now).kind === 'free').slice(0, PARTY_MAX);
    this.mode = 'pick'; this.focus = null;
    this.sfx('ui_confirm');
  }
  pickHero(id) {
    const pk = this.pk, st = heroState(this.p, id, this.now);
    if (st.kind === 'main') { this.sfx('ui_back', { vol: 0.6 }); this.toast('Your own hero stays at camp', 'Send your other heroes. (Switch hero in the Heroes tent.)'); return; }
    if (st.kind === 'away' || st.kind === 'back') { this.sfx('ui_back', { vol: 0.6 }); this.toast('On an expedition', 'This hero is already out exploring.'); return; }
    if (st.kind === 'injured') {
      const r = healHero(this.game, this.p, id, this.now);
      if (r.ok) { this.sfx('heal'); this.toast('Healed!', 'Three Herbs and a nap: ready to go again.', '#b8f07a'); }
      else { this.sfx('ui_back', { vol: 0.6 }); this.toast('Injured', `${r.msg || ''} Or wait for the rest to end.`, '#ffb09a'); }
      return;
    }
    const i = pk.ids.indexOf(id);
    if (i >= 0) { pk.ids.splice(i, 1); this.sfx('ui_back', { vol: 0.5 }); }
    else if (pk.ids.length < PARTY_MAX) { pk.ids.push(id); this.sfx('ui_card'); }
    else { this.sfx('ui_back', { vol: 0.6 }); this.toast('Party is full', `Up to ${PARTY_MAX} heroes per expedition.`); }
  }
  send() {
    const pk = this.pk;
    // every party sent costs 1 Stamina (same pool as adventures)
    if (pk.ids.length && !canAdventure(this.game, this.p)) { this.sfx('ui_back'); this.toast('Not enough Stamina', 'Sending a party costs 1 Stamina. It refills +1 every hour.', '#ffb09a'); return; }
    const r = startExpedition(this.game, this.p, pk.loc, pk.ids, { stance: pk.stance, tool: pk.tool, now: this.now, speed: this.speed, fight: pk.fight });
    this.e.fightPref = pk.fight; this.fightMode = pk.fight;
    if (!r.ok) { this.sfx('ui_back'); this.toast('Cannot send yet', r.msg || '', '#ffb09a'); return; }
    spendStamina(this.game, this.p);
    import('../game/cloud_save.js').then((C) => C.cloudOn() && C.askTicket(this.game, 'trip')).catch(() => null);   // the server's ticket for this trip
    // user 2026-10-20: heroes out exploring leave the PvP team - refresh the server copy (defence team) right away
    import('../game/online.js').then((O) => { if (O.online && O.online.user) O.uploadTeam(this.game).catch(() => {}); }).catch(() => {});
    this.sfx('ui_confirm'); this.sfx('blessing', { vol: 0.5 });
    const { x, y } = pinXY(CAMP_ID, volOf(pk.loc));
    this.parts.burst('confetti', x, y - 30, 30, { r: 50 });
    this.toast('Party sent!', `${placeLabel(pk.loc)} · back in about ${Math.round(r.entry.dur / 60000) || 1} min · -1 Stamina (${tickStamina(this.p).cur} left)`, '#b8f07a');
    this.mode = 'map'; this.focus = 'pin:' + pk.loc; this.pk = null;
  }
  openReport(entryId) {
    const a = this.e.active.find((x) => x.id === entryId);
    if (!a) return;
    this.rep = { entryId, log: reportFromEntry(a, this.now), claimed: false, scroll: 0, t: 0 };
    this.mode = 'report'; this.focus = null; this.selectLoc(a.loc);
    this.sfx('ui_card');
  }
  openLog(idx) {
    const logs = this.e.logs;
    if (!logs.length) { this.toast('No reports yet', 'Send a party: their story shows up here when they come home.'); return; }
    idx = Math.max(0, Math.min(logs.length - 1, idx));
    this.rep = { entryId: null, log: logs[idx], idx, claimed: true, past: true, scroll: 0, t: 0 };
    this.mode = 'report'; this.focus = null;
    this.sfx('ui_card');
  }
  claim() {
    const R = this.rep;
    this.expWait = true;
    if (!R || !R.entryId) return;
    const res = claimExpedition(this.game, this.p, R.entryId, this.now);
    if (!res.ok) { this.sfx('ui_back'); this.toast('Still exploring', 'They are not back yet.'); return; }
    R.log = res.log; R.claimed = true; R.entryId = null; R.result = res; R.t = 0;
    this.sfx('level_up', { vol: 0.7 }); this.sfx('pickup');
    this.parts.burst('confetti', 1490, 900, 50, { r: 80 });
    if (res.unlocked.length) { this.fogs = {}; this.toast('New lands discovered!', res.unlocked.map(placeLabel).join(', '), '#ffe27a'); }
    else if (res.over.length) this.toast('Bag full!', 'Some loot waits in the Claim Box (C).', '#ffb09a');
    for (const m of res.movedIn || []) this.toast(`${NPC_ROSTER[m.id].name} ย้ายมาอยู่ค่ายแล้ว!`, m.line, '#9dff8a');   // townsfolk quest done
    if (res.expBeat) this.toast('เนื้อเรื่องดำเนินต่อ!', res.expBeat.chapter, '#ffe27a');
    else if (res.story && res.story.length) { R.storyNext = true; this.toast('The story continues!', `New scene: ${tr(res.story[0].title)}`, '#ffe27a'); }
    else if (res.bonds && res.bonds.some((b) => b.first)) { const nb = res.bonds.find((b) => b.first); this.toast('New friend met!', `${NPC_ROSTER[nb.id].name}  ·  see the Bonds tab`, '#ff9ac0'); }
  }
  openCamp() { this.mode = 'camp'; this.cm = { t: 0 }; this.focus = null; this.sfx('ui_card'); }
  /** Upgrade Explore = Margaret's Town Friendship panel (overlay); a level up there adds a party slot. */
  upgrade() { this.openMargaret(); }
  openMargaret() {
    this.sfx('ui_confirm', { vol: 0.7 });
    this.game.pushOverlay('townbond', { npc: 'margaret', onClose: (r) => {
      if (!r || !r.leveled) return;
      const n = maxParties(this.p);
      this.sfx('level_up'); this.parts.burst('confetti', W / 2, 300, 50, { r: 120 });
      this.toast(`Explore Lv ${n}!`, `${n} parties can explore at once.`, '#ffe27a');
    } });
  }
  craft() {
    const r = craftPickaxe(this.game, this.p);
    if (r.ok) { this.sfx('hit_heavy', { vol: 0.6 }); this.sfx('pickup'); this.toast('Miner\'s Pickaxe crafted!', `You have ${r.have}. Mines dig +60% ore with one.`, '#b8f07a'); }
    else { this.sfx('ui_back'); this.toast('Missing materials', r.msg, '#ffb09a'); }
  }
  takeBox() {
    if (!this.e.claim.length) { this.sfx('ui_back', { vol: 0.6 }); this.toast('Claim Box is empty', 'Loot that does not fit in your bag waits here.'); return; }
    const r = claimBox(this.game, this.p);
    this.sfx(r.got.length ? 'pickup' : 'ui_back');
    this.toast(r.left ? 'Bag still full' : 'Claim Box emptied!', r.left ? `${r.got.length} moved, ${r.left} still waiting. Make room in the Inventory.` : `${r.got.length} stack${r.got.length === 1 ? '' : 's'} moved to your bag.`, r.left ? '#ffb09a' : '#b8f07a');
  }
  back() {
    if (this.mode === 'cut') { this.endScene(true); return; }
    if (this.mode === 'result') { this.closeResult(); return; }
    if (this.mode === 'recruit') { this.closeRecruit(); return; }
    const storyNext = this.mode === 'report' && this.rep && this.rep.storyNext;
    // (tools/sim autopilot alternates Enter / Esc after 15 s: in headless runs a late Back leaves from a modal too)
    if (this.mode !== 'map' && !(globalThis.__HEADLESS__ && this.t > 20)) {
      this.mode = 'map'; this.focus = 'pin:' + this.sel; this.sfx('ui_back');
      if (storyNext) this.playNextUnseen();
      return;
    }
    if (this.tab !== 'map' && !(globalThis.__HEADLESS__ && this.t > 20)) { this.setTab('map'); return; }
    if (this.left) return;
    this.left = true; this.sfx('ui_back');
    this.game.goto((this.params && this.params.back) || 'hub', { from: 'expedition' }, 'fade');
  }

  // ------------------------------------------------------------------ Explore v2 actions
  setTab(tab) {
    if (tab === 'stages') return;   // the old Story mode is out
    if ((tab === 'story' && !EXPLORE_STORY) || (tab === 'bonds' && !EXPLORE_NPCS)) return;   // removed tabs (2026-10-30)
    if (this.tab === tab) return;
    this.tab = tab; this.focus = null; this.sfx('ui_card', { vol: 0.6 });
    if (tab === 'map') this.focus = 'pin:' + this.sel;
  }
  playScene(idx, chain) {
    if (!EXPLORE_STORY) return;   // the old Explore story / Hero Tale scenes never play (MTW story: game/exp_story.js, scenes/ch1talk.js)
    if (idx < 0 || !BEATS[idx] || idx > this.e.story.beat) return;
    this.cut = makeCut(idx, chain); this.mode = 'cut'; this.focus = null;
    this.sfx('ui_card');
  }
  /** V8: play a Hero Tale step scene (reached steps only; force = debug / shots). */
  playArcScene(arcId, idx, chain, force) {
    if (!EXPLORE_STORY) return;
    const a = ARC_BY_ID[arcId];
    if (!a || !a.steps[idx] || (!force && idx > arcState(this.p, arcId).step)) return;
    this.cut = makeArcCut(arcId, idx, chain); this.mode = 'cut'; this.focus = null;
    this.sfx('ui_card');
  }
  /** Next scene not watched yet: the main story first, then the Hero Tales. -> true when one started. */
  playNextUnseen() {
    const m = nextUnseen(this.p);
    if (m >= 0) { this.playScene(m, true); return true; }
    const a = nextArcUnseen(this.p);
    if (a) { this.playArcScene(a.arc.id, a.idx, true); return true; }
    return false;
  }
  advanceCut() {
    const c = this.cut;
    if (!c) return;
    if (c.vcard > 0) { c.vcard = 0; return; }   // V9 volume title card
    if (c.card > 0) { c.card = 0; c.lt = 0; return; }
    if (!cutLineDone(this)) { c.lt = 99; return; }
    const b = cutBeat(c);
    if (b && c.line < b.lines.length - 1) { c.line += 1; c.lt = 0; this.sfx('ui_move', { vol: 0.5 }); return; }
    this.endScene(false);
  }
  endScene(skip) {
    const c = this.cut;
    if (!c) return;
    const seen0 = this.e.story.seen;
    if (c.arc) markArcSeen(this.game, this.p, c.arc, skip && c.chain ? arcState(this.p, c.arc).step : c.idx);   // V8 tale scene
    else markSeen(this.game, this.p, skip && c.chain ? this.e.story.beat : c.idx);   // Esc skips the rest of a chain too
    if (c.music) this.game.audio.music('map');   // V9: a scene switched the music
    if (!c.arc && c.idx > seen0) this.finaleToast(c.idx);   // V9 §7.3: a volume finale scene watched the first time -> its rewards
    if (pagesOf(this.p).justOpened && !c.arc) {   // V9: a finale opened the next map page: its first opening plays first
      this.cut = null; this.startOpening(pagesOf(this.p).justOpened);
      return;
    }
    if (!skip && c.chain) {
      const nx = nextUnseen(this.p);
      if (nx >= 0 && (c.arc || nx > c.idx)) { this.cut = makeCut(nx, true); return; }
      const na = nextArcUnseen(this.p);
      if (na) { this.cut = makeArcCut(na.arc.id, na.idx, true); return; }
    }
    this.cut = null; this.mode = 'map'; this.focus = null;
    const oi = c.arc ? arcObjectiveInfo(this.p, c.arc) : objectiveInfo(this.p);
    if (oi && oi.loc && this.tab === 'map') this.selectLoc(oi.hidden && oi.via ? oi.via : oi.loc);
    this.sfx('ui_confirm', { vol: 0.6 });
  }
  /** V8: the Story tab's Hero Tales view on one tale. */
  openTale(arcId) {
    if (!ARC_BY_ID[arcId]) return;
    this.setTab('story'); this.storyView = 'tales'; this.talesSel = arcId; this.focus = 'tale:' + arcId; this.focusMoved = true;
  }
  /** V8: Bonds tab on one NPC (list filter widened when needed). */
  openBondsFor(id) {
    if (!NPC_ROSTER[id]) return;
    if (this.bondFilter === 'town' && NPC_ROSTER[id].hero) this.bondFilter = 'all';
    this.bondSel = id; this.setTab('bonds'); this.focus = 'npc:' + id; this.focusMoved = true;
  }
  gotoArcObjective(arcId) {
    const oi = arcObjectiveInfo(this.p, arcId);
    if (!oi || !oi.loc) return;
    const loc = oi.hidden ? (stepToward(this.p, oi.loc) || oi.loc) : oi.loc;
    this.setTab('map'); this.selectLoc(loc); this.focus = 'pin:' + loc;
  }
  /** V8: "<Name> joined your party! Now playable." */
  openRecruit(id) {
    this.rc = { id, t: 0 }; this.mode = 'recruit'; this.focus = 'rc_ok';
    this.sfx('level_up'); this.sfx('blessing', { vol: 0.6 });
    this.parts.burst('confetti', W / 2, 360, 90, { r: 220 });
  }
  closeRecruit() { this.rc = null; this.mode = 'map'; this.focus = null; this.sfx('ui_confirm', { vol: 0.6 }); }
  gotoObjective() {
    const oi = objectiveInfo(this.p);
    if (oi.quest) { const npc = Object.keys(NPC_ROSTER).find((k) => NPC_ROSTER[k].quests.some((q) => q.id === oi.quest)); if (npc) { this.bondSel = npc; this.setTab('bonds'); return; } }
    const loc = oi.hidden && oi.via ? oi.via : oi.loc;
    if (loc) { this.setTab('map'); this.selectLoc(loc); this.focus = 'pin:' + loc; }
    else if (oi.page && oi.page !== this.page) { this.setTab('map'); this.flipTo(oi.page); }   // V9: "Show on map" flips to the right page
  }

  // ------------------------------------------------------------------ V9 map pages
  /** Turn to open page v (animated unless opts.instant). opts.keepSel keeps the selection (else the page's camp). */
  flipTo(v, opts = {}) {
    const P = pagesOf(this.p), from = P.cur;
    v = +v;
    if (!MAPS[v] || v === from) return false;
    if (!P.open.includes(v)) { this.sealedToast(v); return false; }
    setPage(this.game, this.p, v);
    this.flip = opts.instant ? null : { from, to: v, t: 0, dur: TURN_DUR };
    if (!opts.instant) this.sfx('ui_card', { vol: 0.8, pitch: 0.7 });
    if (!opts.keepSel) { this.sel = CAMP_ID; this.pop = 0; this.focus = 'pin:' + CAMP_ID; }   // focus moves to the new page's camp
    return true;
  }
  /** Previous / next page (d = -1 / +1). */
  flipBy(d) {
    const v = this.page + d;
    if (!MAPS[v]) { this.sfx('ui_back', { vol: 0.5 }); return; }
    this.flipTo(v);
  }
  /** Ribbon tab clicked: flip there, or tell how to break its seal. */
  ribbon(v) {
    if (v === this.page) { this.sfx('ui_move', { vol: 0.5 }); return; }
    this.flipTo(v);
  }
  sealedToast(v) {
    this.sfx('ui_back', { vol: 0.6 });
    this.toast(tr(`Volume ${ROMAN[v]} is sealed`), tr(`Finish Volume ${v - 1} to break the seal.`), '#ffb09a');
  }
  /** First opening of page v: turn from the previous page, the seal cracks, the banner drops (mode 'opening'). */
  startOpening(v) {
    const P = pagesOf(this.p);
    if (!P.open.includes(v)) return;
    const from = [...P.open].reverse().find((x) => x < v) || v;
    setPage(this.game, this.p, v);
    this.opening = { v, t: 0, cracked: false };
    this.flip = from !== v ? { from, to: v, t: 0, dur: TURN_DUR } : null;
    this.mode = 'opening'; this.tab = 'map'; this.cut = null; this.focus = null;
    this.sel = CAMP_ID; this.pop = 0;
    this.sfx('ui_card', { vol: 0.8, pitch: 0.7 });
  }
  finishOpening() {
    const o = this.opening;
    if (!o) return;
    this.opening = null; this.flip = null; this.mode = 'map'; this.focus = 'pin:' + CAMP_ID;
    markPageSeen(this.game, this.p, o.v);
    if (!(this.game.params && this.game.params.expscenes === '0')) this.playNextUnseen();
  }
  /** V9 §7.3: after a volume finale scene: toast its rewards (granted by game/explore_story.js when it was reached). */
  finaleToast(idx) {
    const b = BEATS[idx], V = b && VOLUMES[b.vol || 1];
    if (!V || V.finale !== b.id || !V.badge || !Array.isArray(this.p.badges) || !this.p.badges.includes(V.badge)) return;
    this.sfx('level_up', { vol: 0.7 }); this.parts.burst('confetti', 720, 200, 60, { r: 160 });
    this.toast(tr(`Volume ${ROMAN[b.vol]} complete!`), tr(`+${FINALE_REWARD.stars} Star Tokens  ·  Treasure Box  ·  Badge: ${V.badge}`), '#ffe27a');
  }
  /** Pad LT / RT (buttons 6 / 7) presses: -1 / +1. */
  triggers() {
    let d = 0;
    for (let i = 0; i < 4; i++) {
      const gp = input.pads && input.pads[i];
      if (!gp) continue;
      const btn = (k) => { const b = gp.buttons && gp.buttons[k]; return !!(b && (b.pressed || b.value > 0.5)); };
      const prev = this.trigMem[i] || {}, cur = { lt: btn(6), rt: btn(7) };
      if (cur.lt && !prev.lt) d = -1;
      if (cur.rt && !prev.rt) d = 1;
      this.trigMem[i] = cur;
    }
    return d;
  }
  /** One map page: painting, fog, trails, pins, party tokens (live = the interactive page: selection + hover). */
  drawPage(ctx, v, t, now, live) {
    const key = this.e.unlocked.join(',') + '|' + pagesOf(this.p).open.join(',');
    let F = this.fogs[v];
    if (!F || F.key !== key) F = this.fogs[v] = { key, c: buildFog(this.p, v) };
    drawMapBase(ctx, t, v);
    const hot = new Set();
    for (const a of this.e.active) if (volOf(a.loc) === v) for (const k of routePoly(a.loc).keys) hot.add(k);
    drawFog(ctx, F.c, t);
    drawEdges(ctx, this.p, t, hot, v);
    const pins = drawPins(ctx, this.p, { v, sel: live ? this.sel : null, hover: live ? this.hover : null, t, now, pop: this.pop });
    drawTokens(ctx, this.p, t, now, v);
    return pins;
  }
  /** The first-opening overlay: seal crack burst + the NEW VOLUME banner (the ribbon / seal are drawn by drawPageFrame). */
  drawOpening(ctx, t) {
    const o = this.opening, B = OPEN_T;
    if (!o) return;
    if (o.t >= B.banner) {
      const k = (o.t - B.banner) / 0.55, a = Math.min(1, (B.end - o.t) / 0.45);
      drawVolumeBanner(ctx, o.v, k, a, t);
    }
  }
  /** Debug / screenshots (?explegend=1): a finished trip on the newest open page 2-4 whose log holds a legendary encounter. */
  legendDemo() {
    const p = this.p, e = this.e, P = pagesOf(p), v = P.open.filter((x) => x > 1).pop();
    if (!v) return;
    const ids = roster(p).filter((id) => heroState(p, id, this.now).kind === 'free').slice(0, 3);
    if (!ids.length) return;
    for (const loc of locsOfVol(v).filter((id) => e.unlocked.includes(id) && !e.active.some((a) => a.loc === id))) {
      const enc = Object.assign(encSnapshot(p, loc, this.now), { legendOk: true });
      const heroes = ids.map((id) => snapshotHero(p, id));
      for (let seed = 1; seed < 3000; seed++) {
        const probe = { id: 'legend' + seed, loc, heroes, stance: 'balanced', tool: false, start: 0, dur: 1, seed, speed: 1, fight: 'auto', fights: [], story: null, perks: {}, enc };
        probe.power = heroes.reduce((s, h) => s + h.power, 0);
        const P0 = planOf(probe);
        if (P0.pause || P0.outcome !== 'complete' || !P0.events.some((ev) => ev.rarity === 'legendary')) continue;
        const dur = LOCATIONS[loc].minutes * MIN_MS;
        const r = startExpedition(this.game, p, loc, ids, { seed, fight: 'auto', stance: 'balanced', now: this.now - dur - 60000 });
        if (!r.ok) return;
        r.entry.enc = enc; r.entry.perks = {};
        this.openReport(r.entry.id);
        return;
      }
    }
  }
  openFight(entryId) {
    const pf = pendingFight(this.p, entryId, this.now);
    if (!pf) return;
    this.fc = { entryId, hero: pf.entry.heroes[0].id, t: 0 };
    this.mode = 'fight'; this.focus = null; this.tab = 'map'; this.selectLoc(pf.loc);
    this.sfx('boss_roar', { vol: 0.35, pitch: 1.4 }); this.sfx('ui_card');
  }
  launchFight() {
    const fc = this.fc;
    if (!fc) return;
    const r = launchBattle(this.game, this.p, fc.entryId, fc.hero, this.now);
    if (!r.ok) { this.sfx('ui_back'); this.toast('Cannot fight', r.msg || '', '#ffb09a'); return; }
    this.left = true; this.sfx('ui_confirm'); this.sfx('boss_roar', { vol: 0.5 });
  }
  autoFight() {
    const fc = this.fc;
    if (!fc) return;
    const pf = pendingFight(this.p, fc.entryId, this.now);
    const r = autoResolve(this.game, this.p, fc.entryId, this.now);
    if (!r.ok) return;
    this.sfx(r.won ? 'blessing' : 'downed', { vol: 0.6 });
    this.fc = null;
    this.br = { result: r.won ? 'win' : 'lose', won: r.won, foe: r.foe, story: r.won && pf && pf.story ? pf.story.id : null, t: 0, auto: true };
    this.mode = 'result'; this.focus = null;
  }
  closeResult() {
    this.br = null; this.mode = 'map'; this.focus = 'pin:' + this.sel;
    this.playNextUnseen();   // main story scenes first, then V8 Hero Tale scenes
  }
  questAction(id) {
    const qi = questOf(this.p, id);
    if (qi.state === 'ready') {
      const r = turnInQuest(this.game, this.p, id);
      if (!r.ok) return;
      this.sfx('level_up', { vol: 0.6 }); this.parts.burst('confetti', 900, 560, 40, { r: 90 });
      this.bondLine = { id, text: r.quest.done, t: 0 };
      this.toast('Favour done!', `+${r.gained}% bond  ·  +${r.gold} Gold Tokens`, '#ff9ac0');
      if (advanceStory(this.game, this.p, this.now).length) this.toast('The story continues!', 'A new scene is waiting (Story tab)', '#ffe27a');
      return;
    }
    const q = qi.quest;
    if (q && q.loc) { this.setTab('map'); this.selectLoc(q.loc); this.focus = 'pin:' + q.loc; return; }
    this.sfx('ui_back', { vol: 0.6 });
    if (q) this.toast('Not yet', `Bring ${q.n} ${itemName(q.item)} first.`, '#ffb09a');
  }
  talk(id) {
    const r = talkNpc(this.game, this.p, id, this.now);
    if (!r.line) return;
    this.bondLine = { id, text: r.line, t: 0 }; this.bondTalkT = 1.2;
    this.sfx('ui_card', { vol: 0.5 });
    if (r.gained) this.toast(`+${r.gained}% bond`, `${NPC_ROSTER[id].name} enjoyed the chat. (Once a day)`, '#ff9ac0');
  }
  gift(id) {
    const r = giveGift(this.game, this.p, id, null, this.now);
    if (!r.ok) { this.sfx('ui_back', { vol: 0.6 }); this.toast('Cannot give a gift', r.msg, '#ffb09a'); return; }
    this.sfx('pickup'); this.parts.burst('heal', 680, 470, 16, { r: 40 });
    this.toast(`+${r.gained}% bond`, `${NPC_ROSTER[id].name} loves the ${itemName(r.item)}!`, '#ff9ac0');
  }
  invite(id) {
    if (!canInvite(this.p, id)) return;
    const r = inviteNpc(this.game, this.p, id, this.now);
    if (r.ok && r.hero) { this.openRecruit(id); return; }   // V8: a hero NPC joins the party (hero unlocked)
    if (r.ok) { this.sfx('level_up'); this.parts.burst('confetti', 680, 420, 60, { r: 120 }); this.toast(`${NPC_ROSTER[id].name} moves into your camp!`, r.perk ? tr(r.perk.name) : '', '#ffe27a'); }
  }
  trade() {
    const r = doTrade(this.game, this.p, this.now);
    if (!r.ok) { this.sfx('ui_back', { vol: 0.6 }); this.toast('No trade', r.msg, '#ffb09a'); return; }
    this.sfx('pickup'); this.toast("Snik's trade!", `${itemName(r.gave)}  ->  ${itemName(r.got)}`, '#b8f07a');
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    if (this.redirect) { this.redirect = false; g.goto('profile', { mode: 'select', back: 'title' }, 'none'); return; }
    if (!this.p || this.left) return;
    if (this.movedInNow && this.movedInNow.length) { const m = this.movedInNow.shift(); this.toast(`${NPC_ROSTER[m.id].name} ย้ายมาอยู่ค่ายแล้ว!`, m.line, '#9dff8a'); }   // townsfolk quest done
    if (this.expWait && this.mode === 'map' && !this.opening && expPending(this.p)) { this.expWait = false; this.left = true; playExpScene(g, this.p, 'expedition', { loc: this.sel }); return; }   // Explore story scene (game/exp_story.js)
    this.t += dt; this.pop += dt;
    this.now = Date.now();
    syncClock(this.p, this.now);
    for (const ts of this.toasts) ts.t += dt;
    this.toasts = this.toasts.filter((ts) => ts.t < ts.dur);
    if (this.pk) this.pk.t += dt;
    if (this.rep) this.rep.t += dt;
    if (this.cm) this.cm.t += dt;
    if (this.fc) this.fc.t += dt;
    if (this.br) this.br.t += dt;
    if (this.cut) { this.cut.t += dt; if (this.cut.vcard > 0) this.cut.vcard = Math.max(0, this.cut.vcard - dt); else if (this.cut.card > 0) this.cut.card = Math.max(0, this.cut.card - dt); else { this.cut.lt += dt; this.cut.st = (this.cut.st || 0) + dt; } }
    if (this.flip) { this.flip.t = this.flip.freeze != null ? this.flip.freeze : this.flip.t + dt; if (this.flip.freeze == null && this.flip.t >= this.flip.dur) this.flip = null; }   // V9 page turn
    if (this.opening) {   // V9 first opening of a page
      const o = this.opening;
      o.t += dt;
      if (!o.cracked && o.t >= OPEN_T.crack) {
        o.cracked = true;
        const r = ribbonRect(o.v), x = r.x + r.w / 2, y = 84 - 30;
        this.parts.burst('debris', x, y, 14, { r: 10, colors: ['#b8261c', '#e8b84a', '#7a140e'] }); this.parts.burst('spark', x, y, 16, { r: 8 });
        this.parts.burst('confetti', x + 200, 120, 40, { r: 120 });
        this.sfx('hit_heavy', { vol: 0.6, pitch: 1.4 }); this.sfx('blessing', { vol: 0.6 });
      }
      if (o.t >= OPEN_T.end) this.finishOpening();
    }
    if (this.rc) this.rc.t += dt;
    if (this.bondLine) this.bondLine.t += dt;
    this.bondTalkT = Math.max(0, this.bondTalkT - dt);
    this.parts.update(dt);
    if (this.t < 0.25) return;
    if (this.mode === 'cut') {   // cutscene: click / confirm = next line (or reveal the line), back = skip
      const mc = input.menuAny(), pc = this.ptr.update();
      if (mc.back) this.endScene(true);
      else if (mc.confirm || pc.click) this.advanceCut();
      return;
    }
    if (this.mode === 'opening') {   // V9 first opening of a page: any key / click skips (after a moment)
      const mc = input.menuAny(), pc = this.ptr.update();
      if (this.opening && this.opening.t > 0.8 && (mc.confirm || mc.back || pc.click)) this.finishOpening();
      return;
    }
    if (this.mode === 'recruit') {   // V8 recruit card: any confirm / click / back closes it
      const mc = input.menuAny(), pc = this.ptr.update();
      if (this.rc && this.rc.t > 0.5 && (mc.confirm || mc.back || pc.click)) this.closeRecruit();
      return;
    }
    const m = input.menuAny(), ptr = this.ptr.update(), bump = bumpers(this.padMem);
    const ui = this.prevUi;
    const idx = ui.findIndex((u) => u.id === this.focus);
    // V8: scrolling lists (Bonds / Hero Tales): mouse wheel over the page
    if (this.mode === 'map' && this.tab !== 'map' && this.listBox && this.wheel) {
      const ws = this.wheel.take();
      if (ws) { const L = this.listBox; this[L.key] = Math.max(0, Math.min(L.max, (this[L.key] || 0) + ws * 80)); }
    }
    // mouse: hover moves the focus (pins also select), click activates (rows scrolled out of a list are `off`)
    let k = -1;
    if (ptr.x >= 0) k = ui.findIndex((u) => !u.noFocus && !u.off && ptr.in(u.r));
    this.hover = k >= 0 && ui[k].pin ? ui[k].pin : null;
    if (ptr.moved && k >= 0 && ui[k].id !== this.focus) { this.focus = ui[k].id; if (ui[k].pin && this.mode === 'map') this.selectLoc(ui[k].pin); }
    if (ptr.click) {
      if (k >= 0) { this.focus = ui[k].id; ui[k].act(); return; }
      if (this.mode !== 'map' && this.modalRect && !ptr.in(this.modalRect)) { this.back(); return; }
    }
    // keyboard / pad focus moves
    const dir = m.up ? 'up' : m.down ? 'down' : m.left ? 'left' : m.right ? 'right' : null;
    if (dir) {
      const rects = ui.map((u) => (u.noFocus ? null : u.r));
      const n = idx < 0 ? ui.findIndex((u) => !u.noFocus) : navSpatial(rects, idx, dir);
      if (n >= 0 && n !== idx) { this.focus = ui[n].id; this.focusMoved = true; if (ui[n].pin && this.mode === 'map') this.selectLoc(ui[n].pin); this.sfx('ui_move', { vol: 0.6 }); }
    }
    if (m.confirm && idx >= 0) { ui[idx].act(); return; }
    if (m.back) { this.back(); return; }
    // hotkeys
    const key = (c) => input.pressedKey(c);
    if (this.mode === 'pick' && this.pk) {
      for (let i = 0; i < 3; i++) if (key('Digit' + (i + 1))) { this.pk.stance = STANCE_ORDER[i]; this.sfx('ui_move'); }
      if (bump) { const i = STANCE_ORDER.indexOf(this.pk.stance); this.pk.stance = STANCE_ORDER[(i + bump + 3) % 3]; this.sfx('ui_move'); }
      if (key('KeyT') || padFace(this.padMem, 'y')) this.toggleTool();
      if (key('KeyF') || padFace(this.padMem, 'x')) this.send();
      return;
    }
    if (this.mode === 'report' && this.rep) {
      const wsteps = this.wheel ? this.wheel.take() : 0;
      const st = input.state(input.lastKind === 'pad' ? (input.connected().find((d) => d.startsWith('pad')) || 'kb1') : 'kb1');
      this.rep.scroll = Math.max(0, Math.min(this.rep.maxScroll || 0, this.rep.scroll + wsteps * 60 + (Math.abs(st.ay || 0) > 0.3 && !st.aimMouse ? st.ay * 900 * dt : 0)
        + (key('PageDown') ? 300 : 0) - (key('PageUp') ? 300 : 0)));
      if (this.rep.past && bump) this.openLog(this.rep.idx + bump);
      if (!this.rep.claimed && (key('KeyC') || padFace(this.padMem, 'x'))) this.claim();
      return;
    }
    if (this.mode === 'camp') {
      if (key('KeyP') || padFace(this.padMem, 'x')) this.craft();
      if (key('KeyC')) this.takeBox();
      return;
    }
    if (this.mode === 'fight') {
      if (key('KeyF') || padFace(this.padMem, 'y')) this.launchFight();
      else if (key('KeyR') || padFace(this.padMem, 'x')) this.autoFight();
      return;
    }
    if (this.mode === 'result') return;
    // V9 map pages: [ / ] , PageUp / PageDown (map tab), pad LT / RT
    const pd = this.triggers();
    if (this.tab === 'map' && !this.flip && (key('BracketLeft') || key('BracketRight') || key('PageUp') || key('PageDown') || pd)) {
      this.flipBy(key('BracketLeft') || key('PageUp') || pd < 0 ? -1 : 1);
      return;
    }
    // tabs: Tab / Shift+Tab, pad LB / RB
    const TABS = ['map'].concat(EXPLORE_STORY ? ['story'] : [], EXPLORE_NPCS ? ['bonds'] : []);   // (2026-10-30: old story + NPCs off)    // (the STAGES tab = the old Odo / Nell Story mode is out (user 2026-10-29: "เนื้อเรื่องเก่า Odo/Nell อะไรพวกนี้เอาออกหมดก่อน"))
    if (key('Tab') || bump) {
      const d = bump || (input.isDown && (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) ? -1 : 1);
      this.setTab(TABS[(TABS.indexOf(this.tab) + d + TABS.length) % TABS.length]);
      return;
    }
    if (key('KeyU') || key('KeyF') || padFace(this.padMem, 'y')) { this.openMargaret(); return; }   // Margaret's friendship panel
    if (key('KeyL') || padFace(this.padMem, 'x')) { this.openLog(this.e.logs.length - 1); return; }
    if (key('KeyC')) { this.takeBox(); return; }
    if (key('F9') && (g.debug.on || this.speed > 1 || (g.params && g.params.debug))) { debugFinish(this.p, this.now); this.toast('Debug', 'Every party is back.'); }
  }
  toggleTool() {
    const pk = this.pk;
    if (!pk || LOCATIONS[pk.loc].type !== 'mine') return;
    if (!pk.tool && countOf(this.p, PICKAXE_ID) < 1) { this.sfx('ui_back', { vol: 0.6 }); this.toast('No Miner\'s Pickaxe', 'Craft one in the Camp workshop (home pin): 3 Iron Ore + 2 Wood.', '#ffb09a'); return; }
    pk.tool = !pk.tool; this.sfx('ui_move');
  }
  cycleParty(d) {
    const act = this.e.active;
    if (!act.length) return;
    const i = act.findIndex((a) => a.loc === this.sel);
    const a = act[(i + d + act.length) % act.length];
    this.selectLoc(a.loc); this.focus = 'pin:' + a.loc; this.sfx('ui_move');
  }

  /** Explore story 'ลมสงบแห่งดินแดนซากุระ' (game/exp_story.js): the current goal on a banner, a bouncing arrow over its place. */
  drawExpGoal(ctx, t) {
    const b = expBeat(this.p);
    if (!b) return;
    // the target still in the fog: point at the explored place next to it and say so (it is found by exploring)
    const hidden = b.marker && LOCATIONS[b.marker] && locState(this.p, b.marker) !== 'unlocked';
    const at = hidden ? expScoutHint(this.p, Object.fromEntries(Object.entries(LOCATIONS).map(([k, L]) => [k, L.links])), this.e.unlocked) : b.marker;
    if (at && LOCATIONS[at] && volOf(at) === this.page) {
      const q = pinXY(at, this.page), y = q.y - 92 - Math.abs(Math.sin(t * 3.2)) * 16;
      glow(ctx, q.x, q.y - 20, 90, '#ffcf4a', 0.28 + Math.sin(t * 4) * 0.08);
      ctx.save(); ctx.translate(q.x, y);
      ctx.beginPath(); ctx.moveTo(-20, -26); ctx.lineTo(20, -26); ctx.lineTo(20, 2); ctx.lineTo(34, 2); ctx.lineTo(0, 34); ctx.lineTo(-34, 2); ctx.lineTo(-20, 2); ctx.closePath();
      ctx.fillStyle = '#ffcf3a'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#5a2a08'; ctx.stroke();
      ctx.restore();
    }
    // townsfolk quests in progress (data/exp_story.js TOWNSFOLK_QUESTS): one line each over the goal banner
    const tq = openTownsfolkQuests(this.p);
    tq.forEach((tt, k) => {
      const Q = tt.q, parts = [];
      if (Q.after) parts.push(`${Q.afterTh} ${tt.after ? 'สำเร็จ' : 'ยังไม่ผ่าน'}`);
      if (Q.trips) parts.push(`${Q.trips.th} ${tt.trips}/${Q.trips.n}`);
      if (Q.wins) parts.push(`${Q.wins.th} ${tt.wins}/${Q.wins.n}`);
      for (const it of tt.items) parts.push(`${itemName(it.id)} ${Math.min(it.have, it.need)}/${it.need}`);
      const yy = 968 - 26 - (tq.length - 1 - k) * 36, ww = 1000, xx = 810 - ww / 2;
      ctx.save(); roundRect(ctx, xx, yy - 16, ww, 32, 14); ctx.fillStyle = 'rgba(30,40,20,0.85)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#9dd06a'; ctx.stroke(); ctx.restore();
      text(ctx, `${NPC_ROSTER[tt.id].name} · ${Q.title}: ${parts.join(' · ')}`, 810, yy, { size: 18, font: 'body', weight: 800, color: '#e8ffd0', sw: 0, maxWidth: ww - 24 });
    });
    const w = 760, x = 810 - w / 2, y = 968;
    ctx.save(); roundRect(ctx, x, y, w, 76, 22); ctx.fillStyle = 'rgba(58,22,10,0.88)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#e8b040'; ctx.stroke(); ctx.restore();
    text(ctx, `${EXP_STORY_TITLE} · ${b.chapter}`, 810, y + 24, { size: 20, font: 'body', weight: 800, color: '#ffd890', sw: 0 });
    text(ctx, hidden ? `สำรวจต่อไปจนพบ ${placeLabel(b.marker)} (ยังอยู่ในหมอก)` : expGoalText(this.p, b), 810, y + 54, { size: 28, font: 'body', weight: 900, color: '#fff8e8', stroke: '#2a0e04', sw: 4, maxWidth: w - 40 });
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    if (!this.p) { ctx.fillStyle = '#0b0712'; ctx.fillRect(0, 0, W, H); return; }
    const t = this.t, now = this.now || Date.now();
    this.ui = []; this.listBox = null;
    // V9: the current map page (or a page turn between two pages) + the book frame and ribbon tabs
    let pins = [];
    if (this.flip) drawPageTurn(ctx, this.flip, (v) => this.drawPage(ctx, v, t, now, false));
    else pins = this.drawPage(ctx, this.page, t, now, true);
    vignette(ctx, 0.28);
    if (this.mode === 'map' && this.tab === 'map' && !this.flip) for (const pn of pins) this.hit('pin:' + pn.id, pn.r, () => this.activatePin(pn.id), { pin: pn.id });
    drawPageFrame(ctx, this, t, now);   // after the pins: a pin under a page corner stays clickable
    if (this.tab === 'map' && !this.flip) this.drawExpGoal(ctx, t);   // Explore story: goal banner + arrow over the target pin
    if (this.tab !== 'map') {   // Story / Bonds pages cover the map (the right column stays)
      const n0 = this.ui.length;
      if (this.tab === 'story') drawStoryTab(ctx, this, t, now); else drawBondsTab(ctx, this, t, now);
      if (this.mode !== 'map') this.ui.length = n0;
    }
    // (Margaret's card on the map removed 2026-10-30: "margaret บังหมู่บ้านเอาออกเลย" - Upgrade Explore stays on the column's U button)
    drawColumn(ctx, this, t, now);
    if (this.opening) this.drawOpening(ctx, t);
    this.modalRect = null;

    if (this.mode === 'pick' && this.pk) drawPicker(ctx, this, t, now);
    else if (this.mode === 'report' && this.rep) drawReport(ctx, this, t, now);
    else if (this.mode === 'camp') drawCamp(ctx, this, t, now);
    else if (this.mode === 'fight' && this.fc) drawFightCard(ctx, this, t, now);
    else if (this.mode === 'result' && this.br) drawBattleResult(ctx, this, t, now);
    else if (this.mode === 'cut' && this.cut) drawCutscene(ctx, this, t, now);
    else if (this.mode === 'recruit' && this.rc) drawRecruitCard(ctx, this, t);   // V8
    this.focusMoved = false;
    this.parts.renderUnder(ctx); this.parts.renderOver(ctx);
    drawToast(ctx, this, t);
    // focus fallback: first element of the current layer
    if (!this.ui.some((u) => u.id === this.focus)) {
      const f = this.ui.find((u) => !u.noFocus && (this.mode === 'map' && this.tab === 'map' ? u.pin === this.sel : true));
      this.focus = f ? f.id : null;
    }
    this.prevUi = this.ui;
  }
}
