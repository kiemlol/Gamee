// ADVENTURERS' CAMP — the V2 main page (GDD_V2 §5). The active adventurer's hero walks around a small forest camp
// (WASD / arrows / stick, or mouse click-to-move), swings at the training dummy, and visits the stations:
// tent = Change Hero, notice board = Leaderboard, shrine = Shrine upgrades, signpost = Adventure. The other 8 heroes
// live in the camp as NPCs. Bottom button bar (mouse / shortcut keys / pad LB-RB + A); ADVENTURE! -> lobby.
// params {from: 'results'|'profile'|..., hostDev}
// V3: tent = HEROES screen (levels / AP / gear / pet), crates = INVENTORY; Stamina bar under the profile card (ADVENTURE
// locks at 0 with a countdown); V8.1: every hit of an NPC hero (the camp heroes who wander over to train) on the training
// dummy = +1 EXP to THAT hero (floating "+1 EXP" + its name, level-up toast); the player's own hero earns nothing there
// (it could hit forever); pets follow their heroes around the camp.
// V4: camp THEMES (data/hub_themes.js; profile.hubTheme, ?hubtheme=<id> preview, T / "Camp Theme" pill opens the picker;
// bright themes skip the night grade and get their own ambient particles), NEKO the shop keeper pacing in front of her
// stall at the top of the camp (E near her / the stall, N or the Shop button -> 'shop' scene), CODEX button (C) ->
// codex overlay, 9 NPC heroes (10-hero roster), Gold (Gold Tokens) on the profile card + "+N Gold Tokens" toast after a run.
// V6: bar buttons + Camp Theme pill draw the chosen medallion icons (data/hub_icons.js ACTIVE_HUB_ICONS, glyph fallback);
// the Codex button is shown as "Book" (scene id 'codex', key C unchanged).
// V5.1: BATTLE PASS button under the Camp Theme pill (V / pad View button / click) with the pass level, an XP sliver and
// a red badge of rewards ready; "+N BP XP" / "BATTLE PASS Lv N!" toasts after a run; queued next-adventure boosts
// (elixirs, Phoenix Feather...) shown under the hero strip; Battle Pass themes (Christmas) locked in the picker.
// CAMP UI v2 (user 2026-10-19): the tent opens the CAMP THEME picker (E at the tent / click it / T; Heroes = bar button H);
// the Camp Theme / Market / Battle Pass pills became the top-right ICON cluster (scenes/hub_topicons.js: Market M +
// Options O on row 1, Mailbox + Daily Reward + Battle Pass V on row 2, tooltips + red dots); the campfire (E / click)
// opens the PVP lobby (scene 'pvplobby', "coming online soon" toast while it is not there); the bottom bar has QUESTS
// (Q, scenes/quests.js) in the old Options slot and TOWN BONDS (P, Explore > Bonds) in the old Adventurers slot;
// Mailbox (game/mail.js, scenes/mailbox.js) + Daily Reward (game/daily.js, scenes/daily_reward.js) overlays.
// MYBOOK (user 2026-10-20): the notice board + crates pile left the camp (Leaderboard B / Inventory I = bottom bar only);
// the crates' spot is a pile of books with Misa the bookkeeper (scenes/hub_mybook.js): E / click / L -> MyBook screen
// (overlay 'mybook', scenes/mybook.js), F (pad X) next to her -> her friendship panel ('townbond' npc 'misa').
// COSTUMES (user 2026-10-20): Pip the Stylist up-left of the book pile (scenes/hub_fashion.js): E / click / R -> the
// Fashion Shop overlay ('fashion', scenes/fashion.js: buy costumes + wardrobe), F next to him -> 'townbond' npc 'pip'.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { EVENTS, EVENT_IDS, eventState, popupDue, popupSeen, startEventStory, fmtLeft } from '../game/qilin_event.js';   // QILIN RAID EVENT popup + icon
import { setQeParams } from './hub_topicons.js';
import { assets } from '../core/assets.js';
import { hbOf } from '../game/hunt_book.js';
import { PremiumPop, jinliHubUpdate, jinliHubRender } from './hub_premium.js';
import { premiumBuffIcons, buffLeftMs } from '../game/premium.js';
import { StorePop } from './hub_store.js';
import { Lighting } from '../core/lighting.js';
import { Particles } from '../core/particles.js';
import { text, drawCover, drawSprite, glow, vignette, panel, roundRect, rgba, measure, button, bake } from '../core/render.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { HEROES } from '../data/heroes.js';
import * as CONFIG from '../data/config.js';
import { graceValue } from '../game/shrine.js';   // Shrine Might / Precision on the camp dummy
import {
  activeProfile, loadProfiles, heroList, rankFor, titleFor, heroData, heroStats, addHeroExp, heroExpProgress, tickStamina, staminaNextMs, canAdventure,
  fmtCountdown, STAMINA_MAX, heroUnlocked, newHeroCount } from '../game/profile.js';
import { CampPet } from '../game/pet.js';
import { PETS, PET_ORDER } from '../data/pets.js';
import { CampCompanion, campCompanionArt } from '../game/pet.js';
import { chunky, cream, glyph, icon, drawKeys, keysWidth, promptTok, lightRays, CREAM, Pointer } from './screens_ui.js';
import { profileCard, rankBadge, levelPill, heroInfo, staminaBar, expBar, goldCoin, boostIcons, newDot, atBar, starScoreChip, worldBossChip } from './hub_ui.js';
import { refreshWb, badgeInfo, wbUnlocked } from '../game/world_boss.js';   // WORLD BOSS chip under Star Score (key Y, user 2026-10-21)
import { tickAt, atNextMs, AT_MAX } from '../game/atpower.js';   // ATpower (PvP energy) bar under the Stamina bar
import { online as onlineState, refreshMe } from '../game/online.js';   // Star Score chip (PvP ladder score)
import { boostList, itemName } from '../data/items.js';
import { inventoryOf, takeGearNotice, newCount } from '../game/inventory.js';   // V10.1 one-time "gear taken off" notice
import { HUB_THEMES, themeOf, themeBg, validTheme } from '../data/hub_themes.js';
import { Ambient, ThemePicker } from './hub_theme.js';
import { hubIcon } from '../data/hub_icons.js';
import { Neko, NEKO_H } from './hub_neko.js';
import { launchTraining } from '../game/training.js';   // Training Arena (station 'arena' at the wooden dummy, key Y)
import { topIconAt, drawTopIcons } from './hub_topicons.js';   // camp UI v2 top-right icon cluster
import { seedWelcomeMail, seedGiftMail, fetchServerMail } from '../game/mail.js';
import { bankHuntCoins } from '../game/qilin_hunt.js';   // tokens left in old hunt bags -> the wallet
import { questsReady } from '../game/quests.js';
import { setQuestOnline } from '../game/quest_events.js';
import { sightTick, sightTellDue, sightComing } from '../game/monster_sighting.js';
import { SightPop } from './hub_sightpop.js';
import { syncDiscover } from '../game/craft_discover.js';   // new craft recipes -> a camp toast
import { expeditionHubUpdate, expeditionHubRender, WREN } from './hub_expedition.js';   // Expeditions: map table + Margaret (station 'expedition', key X)
import { awayIds } from '../game/expedition.js';
import { campHeroIds } from '../game/camp_heroes.js';
import { smithHubUpdate, smithHubRender, smithReact } from './hub_smith.js';   // Blacksmith Bruno (station 'smith', key U -> forge overlay)
import { mybookHubUpdate, mybookHubRender, hitMisa, misaWave, misaReact } from './hub_mybook.js';   // MyBook: book pile + Misa (station 'mybook', key L)
import { MISA_GREET_LINES } from '../data/mybook.js';
import { fashionHubUpdate, fashionHubRender, hitPip, pipWave, pipReact } from './hub_fashion.js';   // COSTUMES: Pip the Stylist (station 'fashion', key R)
import { PIP_GREET_LINES } from '../data/costumes.js';
import { nekoLine } from '../data/shop.js';
import { timeOfDay, nextPhase, fmtClock, TIME_TH, nightAmount, twilightAmount, phaseName } from '../game/world_clock.js';   // the camp's light follows the shared day / night clock
import { HubActor, HERO_H, updateNpc, placeNpcs, separate, lineFor } from './hub_npc.js';
import { ch1Of } from '../game/chapter1.js';   // Chapter 1: stage 2 is forced after stage 1
import {
  FIRE, FLAME_DY, DUMMY, PROPS, STATIONS, ENTRY, HUB_TIMES, clampWalk, drawProp, drawDummy, drawCampfire, setWalk, setLayout,
} from './hub_layout.js';

const BAR = [
  { id: 'board', label: 'Leaderboard', key: 'B', code: 'KeyB', glyph: 'star', hubIcon: 'leaderboard' },
  { id: 'heroes', label: 'Heroes', key: 'H', code: 'KeyH', glyph: 'shield', hubIcon: 'heroes' },
  { id: 'crates', label: 'Inventory', key: 'I', code: 'KeyI', glyph: 'plus', hubIcon: 'inventory' },
  { id: 'myteam', label: 'MyTeam', key: 'T', code: 'KeyT', glyph: 'shield', art: 'icons/hub/myteam_v1' },   // MYTEAM army formation (scenes/army.js, user 2026-10-24)
  // MyTeam Warlords (user 2026-10-23): old Story mode button removed (old game's story); scenes/story.js still exists
  { id: 'huntbook', label: 'Hunt Book', key: '9', code: 'Digit9', glyph: 'star', art: 'icons/hub/huntbook_v2' },   // moved from the left of the camp, next to GO! GO! (user 2026-11-04): 5 buttons on each side
  { id: 'adventure', label: 'GO! GO!', key: 'Enter', code: 'Enter', big: true },
  { id: 'codex', label: 'Book', key: 'C', code: 'KeyC', glyph: 'eye', hubIcon: 'book' },   // V6: shown as BOOK (scene id stays 'codex')
  { id: 'shrine', label: 'Buff', key: 'G', code: 'KeyG', glyph: 'feather', hubIcon: 'grace' },
  { id: 'quests', label: 'Quests', key: 'Q', code: 'KeyQ', glyph: 'star', art: 'icons/hub/quests_v1' },   // camp UI v2 (old Options slot)
  { id: 'bonds', label: 'Town Bonds', key: 'P', code: 'KeyP', glyph: 'heart', art: 'icons/hub/bonds_v1' },   // camp UI v2 (old Adventurers slot)
  { id: 'prison', label: 'Prison', key: '0', code: 'Digit0', glyph: 'shield', art: 'icons/hub/prison_v1' },   // คุกเชลย: guards + prisoners (scenes/prison.js)
];
const STAR_CHIP = { x: 320, y: 183, w: 284, h: 44 };   // Star Score chip on the Stamina row, right of the bar, ending with the profile card (user 2026-10-30: "ขยับไปอยู่แถวเดียวกับ stamina")
const WB_CHIP = { x: 320, y: STAR_CHIP.y + 56, w: 284, h: 44 };   // WORLD BOSS chip on the ATpower row, under Star Score (user 2026-10-21; key Y)
const BAR_Y = 1022, SMALL_W = 140, BIG_W = 400, GAP = 8;   // 10 buttons since the Prison (was 172; 186 / 318 / 10 before MYTEAM)
const ADV_IDX = BAR.findIndex((b) => b.big);
const THEME_ORDER_IDX = (id) => Object.keys(HUB_THEMES).indexOf(id);
const SHOT_SFX = { mira: 'fire', sera: 'fire', fen: 'arrow', yuki: 'ice', rosa: 'holy', gus: 'lute', garrick: 'explosion' };

function isRanged(hero) { const b = hero.stats && hero.stats.basic; return !!(b && (b.speed || (b.range || 0) > 300)); }

/** The camp look for the world clock: dawn / day = morning light, dusk = evening, night = night. */
function clockHubTime() { const t = timeOfDay(); return t === 'night' ? 'night' : t === 'dusk' ? 'evening' : 'morning'; }

export default class HubScene {
  constructor(game) {
    this.game = game; this.t = 0; this.leaving = null; this.redirect = false;
    this.parts = new Particles(); this.projs = []; this.slashes = []; this.nums = []; this.toasts = []; this.rects = [];
    this.dummy = { wob: 0, wv: 0, flash: 0, hits: [] };
    this.barSel = ADV_IDX; this.hover = null; this.near = null; this.moveTarget = null; this.pending = null; this.hostDev = 'kb1';
    this.padPrev = {}; this.lastHitT = -99; this.cardFlash = 0; this.stepT = 0; this.mouseHover = -1;
    this.ptr = new Pointer(); this.themePick = null; this.goldFlash = 0;
    try { this.lighting = new Lighting(game); } catch (e) { this.lighting = null; }
  }
  enter(params = {}) {
    const g = this.game;
    loadProfiles(g);
    g.run = null;
    this.params = params;
    const p = activeProfile(g);
    if (!p) { this.redirect = true; return; }
    this.profile = p;
    this.hostDev = params.hostDev || 'kb1';
    // V4 camp theme: ?hubtheme=<id> previews (not saved), else the adventurer's saved theme
    const pv = g.params && g.params.hubtheme;
    this.previewTheme = pv && HUB_THEMES[pv] ? pv : null;
    this.ambient = new Ambient(null);
    this.setTheme(this.previewTheme || validTheme(p.hubTheme), params.time);
    g.audio.music(this.tod.music || 'calm');
    const heroes = heroList();
    const back = params.from === 'results';
    this.player = new HubActor(HEROES[p.heroId] ? p.heroId : heroes[0], back ? ENTRY.x + 120 : FIRE.x + 40, back ? ENTRY.y : FIRE.y + 190, { player: true, name: p.name });
    this.player.facing = -1;
    if (ch1Of(p).cleared === 1 || ch1Of(p).pendingTalk) this.ch1Redirect = true;   // Chapter 1: forced play - the story scene / the stage 2 button (scenes/ch1talk.js)
    const away = awayIds(p);   // heroes out on an expedition are not in the camp
    // Camp Heroes (game/camp_heroes.js, picked on the Town Bonds screen): AUTO = the V8 rule (Explore recruits first,
    // newest first, up to 6, the rest fill to 13); CUSTOM = exactly the picked heroes (minus your own and away ones)
    this.npcs = campHeroIds(p, away).filter((id) => id !== this.player.heroId).map((id) => new HubActor(id, 0, 0, { name: heroInfo(id).name }));
    this.neko = new Neko();
    this.mkt = null;   // V8.1: Penny's stall left the camp; the Market opens from the pill under Camp Theme (M)
    // speech bubbles: actors share one list so lines never stack on top of each other (HubActor.say)
    this.talkers = [this.player, ...this.npcs];
    for (const a of this.talkers) a.peers = this.talkers;
    placeNpcs(this.npcs, p);
    this.actors = [this.player, ...this.npcs];
    // V3 pets: the player's hero pet + NPC heroes of this profile that have one
    this.pets = [];
    for (const a of this.actors) {
      const pet = p.heroes && p.heroes[a.heroId] && p.heroes[a.heroId].pet;
      if (pet && PETS[pet]) { const cp = new CampPet(pet, a); cp.owner = a; a.pet = cp; this.pets.push(cp); }
      // the hero's own kit pet (its passive) walks with it too, every hero that has one (user 2026-10-24)
      const art = campCompanionArt(HEROES[a.heroId]);
      if (art) { const cc = new CampCompanion(art[0], art[1], a); cc.owner = a; this.pets.push(cc); }
    }
    if (this.game.params && this.game.params.petparade) this.petParade();   // TEST: old + new pets walk around the camp
    this.dirty = false; this.saveT = 0; this.expPops = [];
    tickStamina(p);
    if (back) this.moveTarget = { x: ENTRY.x - 160, y: ENTRY.y - 30 };
    if (params.spot === 'fire') { this.player.x = FIRE.x - 112; this.player.y = FIRE.y + 26; this.player.facing = 1; }   // debug / shots
    if (params.spot === 'neko') { this.player.x = this.neko.x + 10; this.player.y = this.neko.y + 6; this.player.facing = -1; }   // V4.1 shots: standing on Neko
    if (params.from === 'arena') { this.player.x = DUMMY.x - 120; this.player.y = DUMMY.y + 10; this.player.facing = 1; }   // back from the Training Arena
    if (params.from === 'shop' || params.spot === 'shop') {   // back from Neko's shop (or debug / shots): by the stall
      this.player.x = STATIONS.shop.x - 120; this.player.y = STATIONS.shop.y + 70; this.player.facing = 1;
      this.neko.x = STATIONS.shop.x + 40; this.neko.facing = -1;
      if (params.from === 'shop') { this.neko.wave(nekoLine('bye', p.name)); this.neko.waveCd = 20; }
    }
    // craft recipes discovered (game/craft_discover.js): Bruno tells the camp
    { const nw = syncDiscover(p); if (nw.length) { this.toast('สูตรคราฟใหม่!', `${nw.length} รายการ · ไปคราฟที่ Bruno`, '#9dff8a', 'craft'); if (g.persist) g.persist(); } }
    // returning from a run: toasts + NPC mood
    const aw = g.lastAward;
    this.mood = null;
    if (back && aw && aw.profile && aw.profile.id === p.id) {
      this.mood = aw.result === 'win' ? 'win' : 'lose';
      if (aw.levelsGained > 0) {
        this.toast('LEVEL UP!', `Level ${aw.newLevel}  ·  ${titleFor(aw.newLevel)}`, '#ffd23f', 'level', aw.newLevel);
        if (rankFor(aw.newLevel).id !== rankFor(aw.oldLevel).id) this.toast(`${rankFor(aw.newLevel).name.toUpperCase()} RANK!`, 'A new badge for your camp card', rankFor(aw.newLevel).color, 'level', aw.newLevel);
        this.cardFlash = 2.5;
      } else this.toast(`+${aw.expGained} EXP`, `${aw.result === 'win' ? 'Victory' : 'Retreat'} rewards`, '#ffe08a', 'exp');
      for (const hh of aw.heroes || []) if (hh.levels > 0) this.toast(`${heroInfo(hh.heroId).name} Lv ${hh.newLevel}!`, `+${hh.ap} AP  ·  +${hh.sk} SK  —  visit the Heroes tent (H)`, '#ffd23f', 'herolevel', hh.newLevel);
      if (aw.newRecord) this.toast('NEW RECORD!', `Fastest clear on ${aw.difficulty}: ${fmt(aw.clearSec)}`, '#7fe0ff', 'trophy');
      if (aw.gold > 0) { this.toast(`+${aw.gold} Gold Tokens`, "Spend them at Neko's shop (N)", '#ffd23f', 'gold'); this.goldFlash = 3; }
      if (aw.bp && aw.bp.gained > 0) {
        if (aw.bp.levels > 0) this.toast(`BATTLE PASS Lv ${aw.bp.newLevel}!`, `+${aw.bp.gained} BP XP  ·  new rewards to claim (V)`, '#c890ff', 'bp');
        else this.toast(`+${aw.bp.gained} BP XP`, `Battle Pass Lv ${aw.bp.newLevel}  ·  ${Math.round(aw.bp.newFrac * 100)}% to the next level`, '#a8c8ff', 'bp');
        this.bpFlash = 3;
      }
      g.audio.sfx(aw.levelsGained > 0 ? 'level_up' : 'pickup', { vol: 0.7 });
      // a few heroes react right away
      this.npcs.slice(0, 3).forEach((n, i) => { n.waveCd = 0.6 + i * 0.9; });
    } else if (params.from === 'edit') {
      this.toast(`${heroInfo(p.heroId).name} it is!`, 'Your adventurer changed hero.', '#ffe08a', 'level', p.level);
      this.player.jump(380); this.player.say(lineFor(p.heroId, 'greet', p.name), 2.6, true);
    } else if (params.from === 'profile') {
      this.toast(`Welcome, ${p.name}!`, p.stats && p.stats.runs ? 'The fire is warm. Adventure awaits.' : 'Press GO! GO! to begin.', '#ffe08a', 'exp');
    }
    g.lastAward = null;
    // camp UI v2: one-time welcome letter + letters from the server (online accounts; silent when offline / logged out)
    { const w = seedWelcomeMail(p), gifts = seedGiftMail(p); if (w || gifts.length) g.persist(); }   // + one-time gift letters (game/mail.js GIFT_LETTERS)
    { const m = bankHuntCoins(g, p); if (m.silver || m.gold) this.toast('Tokens banked', `+${m.silver} Silver · +${m.gold} Gold (from battle drops)`, '#ffe08a', 'exp'); }   // old hunt-bag tokens -> the wallet (bug 2026-10-29)
    setQuestOnline(p, !!(g.scenes && g.scenes.pvplobby && !(g.sceneErrors && g.sceneErrors.pvplobby)));   // PVP quests once the lobby exists
    // online account: refresh first (Star Score chip, ATpower charges, the server's "while you were away" PVP letter),
    // then pull letters (silent when offline / logged out)
    (g.account || (g.save && g.save.account) ? refreshMe(g).catch(() => {}) : Promise.resolve()).then(() => fetchServerMail(g, { p })).then(() => refreshWb()).catch(() => {});
    // back from Stripe Checkout (web top-up, user 2026-11-14): the server checks that session and pays the pack once
    import('../game/web_pay.js').then((W) => W.claimOnReturn(g)).then((r) => { if (r && r.msg) { this.toast(r.ok ? 'เติมเงินสำเร็จ!' : 'เติมเงิน', r.msg, r.ok ? '#ffd23f' : '#ffb0a0', 'exp'); if (g.audio) g.audio.sfx(r.ok ? 'blessing' : 'ui_back'); } }).catch(() => {});
    // V10.1: pieces a hero may no longer wear (class / level lock) were moved back to the bag on load -> tell once
    inventoryOf(p);
    const gn = takeGearNotice(p);
    if (gn.length) {
      const one = gn[0], who = heroInfo(one.hero).name;
      this.toast(gn.length === 1 ? 'Gear moved to your bag' : `${gn.length} pieces moved to your bag`,
        gn.length === 1 ? `${who} can't use ${itemName({ base: one.base })} (${one.msg})  ·  Inventory (I)` : `Your heroes can't use them (class / level)  ·  nothing was lost  ·  Inventory (I)`, '#ffb09a', 'lock');
      g.persist();
    }
    if (g.params && g.params.themepick) { this.openThemes(); if (this.themePick) { this.themePick.t = 1; const k = THEME_ORDER_IDX(g.params.themepick); if (k >= 0) this.themePick.sel = k; } }   // debug / shots
    for (let i = 0; i < 40; i++) this.parts.emit('ember', FIRE.x + (Math.random() - 0.5) * 60, FIRE.y - 20 - Math.random() * 200, { n: 1 });
  }
  /** World clock (game/world_clock.js, user 2026-10-24): the camp turns to evening / night with the rest of the world. */
  syncClock() {
    if (this.fixedTime || (this.theme && this.theme.bright)) return;
    const id = clockHubTime();
    if (id !== this.timeId) { this.timeId = id; this.tod = HUB_TIMES[id] || HUB_TIMES.evening; }
  }
  /** V4: switch the camp theme (background, bright / night look, ambient particles, optional walk area). */
  setTheme(id, time) {
    this.themeId = validTheme(id);
    this.theme = themeOf(this.themeId);
    setWalk(this.theme.walk || null);
    setLayout(this.theme.layout || null);   // MyTeam Warlords Sakura camp: stations squeezed into the castle plaza
    if (this.theme.bright) this.timeId = 'day';
    else if (!this.timeId || this.timeId === 'day' || time) {
      this.fixedTime = !!(time && HUB_TIMES[time] && time !== 'day');   // ?time= / params.time pins it (tests, previews)
      this.timeId = this.fixedTime ? time : clockHubTime();
    }
    this.tod = HUB_TIMES[this.timeId] || HUB_TIMES.evening;
    this.ambient.setTheme(this.theme);
  }
  openThemes() {
    if (this.themePick || this.leaving) return;
    this.themePick = new ThemePicker(this.themeId, this.profile);
    this.game.audio.sfx('ui_card');
  }
  /** Camp UI v2: the campfire -> PVP lobby (the online agent's scene 'pvplobby'); a toast while it is not there. */
  openPvp() {
    const g = this.game;
    if (this.leaving) return;
    if (g.scenes && g.scenes.pvplobby && !(g.sceneErrors && g.sceneErrors.pvplobby)) {
      g.audio.sfx('ui_confirm');
      this.leaving = { t: 0, to: 'pvplobby', params: { back: 'hub', hostDev: this.hostDev }, tr: 'fade', dur: 0.12 };
      return;
    }
    g.audio.sfx('ui_back');
    if (!this.toasts.some((ts) => ts.kind === 'pvp')) this.toast('PVP coming online soon', 'Duels around the campfire open with online accounts', '#ff8a5a', 'pvp');
  }
  /** Camp UI v2 overlays: Daily Reward / Mailbox / Quests (the camp waits underneath). */
  openPanel(id) {
    const g = this.game;
    this.moveTarget = null; this.pending = null; this.player.moving = false;
    g.audio.sfx('ui_confirm', { vol: 0.7 });
    const onClose = () => { this.dirty = true; };
    if (id === 'daily') {
      g.pushOverlay('daily', { onClose: (r) => {
        onClose();
        if (r && r.ok) { if (r.reward && r.reward.gold) this.goldFlash = 3; this.parts.burst('confetti', this.player.x, this.player.y - 120, 30, { r: 80 }); }
      } });
    } else if (id === 'mail') g.pushOverlay('mailbox', { onClose });
    else g.pushOverlay('quests', { onClose, go: (target) => this.questGo(target) });
  }
  /** A Quests row was picked: open its place. */
  questGo(target) {
    const [k, arg] = String(target || '').split(':');
    if (k === 'friend' && arg) { this.openFriend(arg); return; }
    if (k === 'bonds') { this.game.audio.sfx('ui_confirm'); this.leaving = { t: 0, to: 'expedition', params: { back: 'hub', tab: 'bonds', npc: arg }, tr: 'fade', dur: 0.12 }; return; }
    if (k === 'adventure') { this.activate('adventure'); return; }   // never starts a run by itself: the War Map opens
    const map = { townbonds: 'bonds', expedition: 'expedition', smith: 'smith', arena: 'arena', inventory: 'crates', pvp: 'fire', battlepass: 'battlepass', daily: 'daily', mail: 'mail' };
    if (map[k]) this.activate(map[k]);
  }
  // ------------------------------------------------------------------ QILIN RAID EVENT (game/qilin_event.js)
  /** Once a second: when the raid is open and this opening was not shown yet, pop the notice. */
  qeCheck(dt) {
    if ((this._qeT = (this._qeT || 0) - dt) > 0) return false;
    this._qeT = 1; setQeParams(this.game.params);
    if (sightTick(this.game, this.profile)) { this.game.audio.sfx('blessing'); this.sightPop = new SightPop(this, this.profile); return true; }   // MONSTER SIGHTED pops up once
    { const at = sightTellDue(this.profile); if (at) { this.sightSay(at); this.game.persist(); } }   // the next one is on its way: said once per wait, the icon keeps counting
    for (const kind of EVENT_IDS) {
      const st = eventState(kind, Date.now(), this.game.params);
      if (!popupDue(kind, this.profile, st)) continue;
      this.qePop = { t: 0, st, kind }; popupSeen(kind, this.game, this.profile, st); this.game.audio.sfx('blessing'); return true;
    }
    return false;
  }
  openQe(kind = 'qilin') { const st = eventState(kind, Date.now(), this.game.params); if (!st.active) { this.toast('อีเวนต์ปิดแล้ว', 'รอรอบถัดไป', '#ffb070', 'qe'); return; } this.qePop = { t: 0, st, kind }; this.game.audio.sfx('ui_card'); }
  updateQePop(dt) {
    const P = this.qePop; if (!P) return;
    P.t += dt; const mm = input.menu('kb1'), m = input.mouse;
    const B = this.qeRects || {}, inR = (r) => r && m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h;
    P.hot = inR(B.go) ? 'go' : inR(B.later) ? 'later' : null;
    const go = (mm.click && P.hot === 'go') || input.pressedKey('Enter'), later = (mm.click && P.hot === 'later') || mm.back || input.pressedKey('Escape');
    if (P.t < 0.4) return;
    if (later) { this.qePop = null; this.game.audio.sfx('ui_back'); return; }
    if (go) {
      this.qePop = null; this.game.audio.sfx('ui_confirm');
      startEventStory(P.kind, this.game, 'hub').then((err) => { if (err) { this.game.audio.sfx('ui_back'); this.toast('เข้าศึกไม่ได้', err, '#ffb070', 'qe'); } });
    }
  }
  renderQePop(ctx) {
    const P = this.qePop, k = Math.min(1, P.t / 0.3), E = EVENTS[P.kind], st = eventState(P.kind, Date.now(), this.game.params);
    ctx.save(); ctx.fillStyle = `rgba(8,2,2,${0.72 * k})`; ctx.fillRect(0, 0, W, H);
    const w = 820, h = 560, x = W / 2 - w / 2, y = H / 2 - h / 2 + (1 - k) * 60;
    ctx.globalAlpha = k;
    glow(ctx, W / 2, y + 150, 420, E.glow, 0.35);
    ctx.fillStyle = '#2a0a06'; roundRect(ctx, x, y, w, h, 28); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#ffc24a'; ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,200,90,0.45)'; roundRect(ctx, x + 12, y + 12, w - 24, h - 24, 22); ctx.stroke();
    const bob = Math.sin(this.t * 4) * 6;
    icon(ctx, E.icon, W / 2, y + 120 + bob, 190, 'star', '#ffd23f');
    chunky(ctx, E.title, W / 2, y + 270, 64, { gradient: ['#fffbe0', '#ff9a4a'] });
    const lines = E.text.split('! ');   // two lines, never wider than the panel (user 2026-11-01: "อย่าให้ข้อความมันเกินกว่า ui")
    lines.forEach((ln, i) => text(ctx, ln + (i < lines.length - 1 ? '!' : ''), W / 2, y + 322 + i * 34, { size: 26, font: 'body', weight: 800, color: '#f6ead0', sw: 0, maxWidth: w - 80 }));
    text(ctx, `เหลือเวลา ${fmtLeft(st.end - Date.now())}   ·   ใช้ Stamina 1`, W / 2, y + 394, { size: 26, font: 'body', weight: 800, color: '#ffd27a', sw: 0, maxWidth: w - 80 });
    const bw = 300, bh = 84, by = y + h - 130;
    this.qeRects = { go: { x: W / 2 - bw - 20, y: by, w: bw, h: bh }, later: { x: W / 2 + 20, y: by, w: bw, h: bh } };
    for (const [id, lab, c] of [['go', 'เข้าสู้!', '#d8402e'], ['later', 'ไว้ทีหลัง', '#5a4a3a']]) {
      const r = this.qeRects[id], hot = P.hot === id;
      ctx.fillStyle = hot ? '#ffcc5a' : c; roundRect(ctx, r.x, r.y, r.w, r.h, 22); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#ffe7a0'; ctx.stroke();
      text(ctx, lab, r.x + r.w / 2, r.y + r.h / 2 + 2, { size: 38, font: 'body', weight: 900, color: hot ? '#3a0a04' : '#fff6e0', stroke: hot ? null : '#2a0604', sw: hot ? 0 : 4 });
    }
    ctx.restore();
  }
  /** "A monster comes in N minutes". */
  sightSay(at) { const m = Math.max(1, Math.ceil((at - Date.now()) / 60000)); this.toast('อสูรกำลังจะมา!', `จะปรากฏตัวในอีกประมาณ ${m} นาที`, '#ffb04a', 'trophy'); }
  toast(title, sub, color, kind, level) { this.toasts.push({ title, sub, color, kind, level, t: -this.toasts.length * 0.9, dur: 4.2 }); }
  onHidden() {}

  // ------------------------------------------------------------------ actions
  activate(id) {
    const g = this.game;
    if (this.leaving) return;
    // Chapter 1 (user 2026-10-25: "เข้าสู่หน้าเมืองหลักซากุระ แต่ยังคงบังคับเล่นต่อ ให้ไปด่านที่ 2"): after stage 1 only ADVENTURE works
    if (ch1Of(this.profile).cleared === 1 && id !== 'adventure') {
      g.audio.sfx('ui_back'); this.lockShake = 0.4;
      if (!this.toasts.some((ts) => ts.kind === 'ch1')) this.toast('ไปช่วยหมู่บ้านดอกท้อก่อน!', 'กด GO! GO! แล้วเลือกด่าน 2', '#ffb0d0', 'ch1');
      return;
    }
    if (id === 'margaret') { this.openFriend('margaret'); return; }   // Town Friendship: E / click on Margaret herself
    if (id === 'jinli') { g.audio.sfx('ui_card'); this.premiumPop = new PremiumPop(this, this.profile); return; }   // Jinli: the Premium window (scenes/hub_premium.js)
    if (id === 'adventure') {
      // no Stamina: the War Map still opens (user 2026-11-01: "stamina หมดก็ต้องกดไปหน้า war map ได้"); starting a fight there checks it
      g.audio.sfx('ui_confirm'); g.audio.sfx('blessing', { vol: 0.5 });
      this.player.say(this.player.heroId === 'garrick' ? 'Forward, march!' : "Let's go!", 1.2, true);
      this.player.jump(420);
      for (const n of this.npcs) if (Math.random() < 0.5) n.say(['Good luck!', 'Come back shining!', 'Go get them!', 'Bring snacks!'][(Math.random() * 4) | 0], 1.4);
      this.leaving = { t: 0, to: 'warmap', params: { from: 'hub', back: 'hub', hostDev: this.hostDev }, tr: 'iris', dur: 0.8 };   // WAR MAP: pick a place, fight with the army saved in camp (user 2026-10-24)
      this.moveTarget = { x: ENTRY.x + 140, y: ENTRY.y + 20 };
      return;
    }
    const map = {
      myteam: ['army', { back: 'hub', mode: 'edit', hostDev: this.hostDev }],
      prison: ['prison', { back: 'hub' }],
      board: ['leaderboard', { back: 'hub' }], heroes: ['heroes', { back: 'hub', hero: this.player.heroId }], shrine: ['grace', { back: 'hub' }],
      switch: ['profile', { mode: 'select', back: 'hub' }], bonds: ['townbonds', { back: 'hub' }], crates: ['inventory', { back: 'hub', hero: this.player.heroId }],
      shop: ['shop', { back: 'hub', theme: this.themeId }], neko: ['shop', { back: 'hub', theme: this.themeId }],
      market: ['market', { back: 'hub', theme: this.themeId }],
      expedition: ['expedition', { back: 'hub' }],
    };
    if (id === 'arena') {   // Training Arena: mode picker (Dummies / Bot Battle 1v1 / 4v4 / 8v8) -> game/training.js
      g.audio.sfx('ui_confirm');
      g.pushOverlay('arenapick', { hero: this.player.heroId, dev: this.hostDev, back: 'hub', onPick: (battle, cfg) => {
        this.player.say('Training time!', 1, true);
        g.persist();
        launchTraining(g, cfg ? cfg.hero : this.player.heroId, Object.assign({ dev: this.hostDev, battle }, cfg ? { blueIds: cfg.blueIds, redIds: cfg.redIds, pick: cfg.pick } : {}));
        this.leaving = { t: 0, to: null, params: {}, tr: 'iris', dur: 99 };
      } });
      return;
    }
    if (id === 'options') { g.audio.sfx('ui_confirm'); g.pushOverlay('options', { overlay: true }); return; }
    if (id === 'smith') {   // Blacksmith forge overlay (scenes/forge.js); the camp waits underneath
      g.audio.sfx('ui_confirm'); this.moveTarget = null; this.pending = null; this.player.moving = false;
      g.pushOverlay('forge', { hero: this.player.heroId, onResult: (kind) => smithReact(kind), onClose: () => { this.dirty = true; } });
      return;
    }
    if (id === 'codex') { g.audio.sfx('ui_confirm'); g.pushOverlay('codex', { overlay: true, back: 'hub', from: 'hub' }); return; }
    if (id === 'mybook') { this.openMyBook(); return; }
    if (id === 'fashion') { this.openFashion(); return; }   // COSTUMES: Fashion Shop (Pip)
    if (id === 'theme' || id === 'tent') { this.openThemes(); return; }   // camp UI v2: the tent = Camp Theme
    if (id === 'fire' || id === 'pvp') { this.openPvp(); return; }
    if (id === 'worldboss') {   // WORLD BOSS lobby (it shows the lock / login / offline state itself)
      if (!(g.scenes && g.scenes.worldboss) || (g.sceneErrors && g.sceneErrors.worldboss)) { g.audio.sfx('ui_back'); return; }
      g.audio.sfx('ui_confirm');
      this.leaving = { t: 0, to: 'worldboss', params: { back: 'hub' }, tr: 'fade', dur: 0.12 };
      return;
    }
    if (id === 'daily' || id === 'mail' || id === 'quests') { this.openPanel(id); return; }
    if (id === 'gacha') { this.openMyBook(); return; }
    if (id === 'chat') { import('../game/world_chat.js').then((W) => W.chatOpen()).catch(() => null); this.game.audio.sfx('ui_confirm'); return; }   // WORLD CHAT (2026-11-06)
    if (id === 'huntbook') { g.audio.sfx('ui_confirm'); this.leaving = { t: 0, to: 'huntbook', params: { back: 'hub', hostDev: this.hostDev }, tr: 'fade', dur: 0.15 }; return; }
    if (id === 'qevent') { this.openQe('qilin'); return; }
    if (id === 'pevent') { this.openQe('panda'); return; }
    if (id === 'fevent') { this.openQe('fish'); return; }
    if (id === 'vevent') { this.openQe('village'); return; }
    if (id === 'wevent') { this.openQe('whale'); return; }
    if (id === 'jevent') { this.openQe('jelly'); return; }
    if (id === 'store') { g.audio.sfx('ui_card'); this.storePop = new StorePop(this, this.profile); return; }
    if (id === 'scome') { this.game.audio.sfx('ui_card'); const at = sightComing(this.profile); if (at) this.sightSay(at); return; }
    if (id === 'sevent') { this.game.audio.sfx('ui_card'); this.sightPop = new SightPop(this, this.profile); return; }
    if (id === 'tevent') { this.openQe('tiger'); return; }
    if (id === 'mevent') { this.openQe('monkey'); return; }
    if (id === 'devent') { this.openQe('dragon'); return; }
    if (id === 'battlepass') { g.audio.sfx('ui_confirm'); this.leaving = { t: 0, to: 'battlepass', params: { back: 'hub' }, tr: 'fade', dur: 0.12 }; return; }
    if (id === 'shop' || id === 'neko') { this.neko.wave(nekoLine('greet', this.profile.name)); this.player.say('Shopping time!', 1, true); }
    if (id === 'market' && this.mkt) this.mkt.greet();
    const m = map[id];
    if (!m) return;
    g.audio.sfx('ui_confirm');
    this.leaving = { t: 0, to: m[0], params: m[1], tr: 'fade', dur: 0.12 };
  }

  /** TEST (?petparade=1, user 2026-10-30): every pet (data/pets.js PET_ORDER) walks its own lane on the open ground below
   *  the fire: an invisible walker paces left / right and stops now and then (so the pet sits / sleeps too). */
  petParade() {
    this.npcs = []; this.actors = [this.player]; this.talkers = [this.player]; this.player.peers = this.talkers;   // clear ground: no camp heroes
    this.pets = this.pets.filter((pp) => pp.owner === this.player);
    this.player.x = 380; this.player.y = 700;
    this.parade = [];
    const rows = [PET_ORDER];
    rows.forEach((ids, r) => ids.forEach((id, i) => {
      const cx = 560 + i * 110, y = 600 + r * 150;
      const w = { x: cx, y, facing: 1, moving: false, speed: 60, cx, dir: i % 2 ? -1 : 1, wait: Math.random() * 3,
        tick(dt) { if (this.wait > 0) { this.wait -= dt; this.moving = false; return; }
          this.moving = true; this.x += this.dir * 60 * dt; this.facing = this.dir;
          if (Math.abs(this.x - this.cx) > 45) { this.x = this.cx + Math.sign(this.x - this.cx) * 45; this.dir *= -1; this.wait = 1 + Math.random() * 4; } } };
      const cp = new CampPet(id, w); cp.owner = w; cp.x = cx; cp.y = y + 18; this.pets.push(cp); this.parade.push(w);
    }));
  }
  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    if (this.redirect) { this.redirect = false; g.goto('profile', { mode: 'select', back: 'title' }, 'none'); return; }
    if (this.ch1Redirect) { this.ch1Redirect = false; const c = ch1Of(this.profile); g.goto('ch1talk', c.pendingTalk ? { no: c.pendingTalk } : { no: 1, go: true }, 'fade'); return; }
    if (!this.player) return;
    this.t += dt;
    if ((this._clockT = (this._clockT || 0) - dt) <= 0) { this._clockT = 5; this.syncClock(); }
    this.cardFlash = Math.max(0, this.cardFlash - dt);
    for (const ts of this.toasts) ts.t += dt;
    this.toasts = this.toasts.filter((ts) => ts.t < ts.dur);
    this.updateFx(dt);
    this.ambient.update(dt);
    this.goldFlash = Math.max(0, this.goldFlash - dt);
    this.lockShake = Math.max(0, (this.lockShake || 0) - dt);
    this.bpFlash = Math.max(0, (this.bpFlash || 0) - dt);
    if (this.parade) for (const w of this.parade) w.tick(dt);   // TEST pet parade lanes
    for (const pp of this.pets) pp.update(dt, pp.owner);
    this.neko.update(dt, { player: this.player, name: this.profile.name, stall: PROPS.find((q) => q.id === 'shop_stall') });
    if (this.mkt) this.mkt.update(dt, this.player);
    expeditionHubUpdate(this, dt);
    smithHubUpdate(this, dt);
    mybookHubUpdate(this, dt);
    fashionHubUpdate(this, dt);
    jinliHubUpdate(this, dt);
    if (this.storePop) { this.storePop.update(dt); return; }
    if (this.premiumPop) { this.premiumPop.update(dt); return; }
    if (this.sightPop) { this.sightPop.update(dt); return; }
    if (this.qePop || this.qeCheck(dt)) { this.updateQePop(dt); return; }
    if (this.themePick) { this.updateThemePick(dt); return; }
    this.saveT += dt;
    if (this.dirty && (this.saveT > 3 || this.leaving)) { this.dirty = false; this.saveT = 0; g.persist(); }
    if (this.leaving) {
      const L = this.leaving;
      L.t += dt;
      const P = this.player;
      if (this.moveTarget) { P.moving = !P.steer(this.moveTarget.x, this.moveTarget.y, dt, 1.1, 6); }
      P.update(dt);
      for (const n of this.npcs) { updateNpc(n, dt, this.hubCtx()); n.update(dt); }
      if (L.t >= L.dur && !L.done) { L.done = true; g.goto(L.to, L.params, L.tr); }
      return;
    }
    this.updatePlayer(dt);
    const ctx = this.hubCtx();
    for (const n of this.npcs) {
      updateNpc(n, dt, ctx);
      n.update(dt);
      if (n.act && !n.act.fired && n.act.t >= n.act.wind) { n.act.fired = true; this.fireAttack(n); }
    }
    separate(this.actors);
    this.updateBar(dt);
  }
  updateThemePick(dt) {
    const g = this.game, tp = this.themePick;
    const res = tp.update(dt, input.menuAny(), this.ptr.update());
    for (const n of this.npcs) { updateNpc(n, dt, this.hubCtx()); n.update(dt); }
    this.player.moving = false; this.player.update(dt);
    if (res === 'move') { g.audio.sfx('ui_move'); this.setTheme(tp.id()); }
    else if (res === 'cancel') { g.audio.sfx('ui_back'); this.setTheme(tp.start); this.themePick = null; }
    else if (res === 'locked') { g.audio.sfx('ui_back'); if (!this.toasts.some((ts) => ts.kind === 'lock')) this.toast('Locked theme!', `Unlock it: ${tp.lockHint ? tp.lockHint() : 'Battle Pass — Premium Lv 10'}`, '#c890ff', 'lock'); }
    else if (res === 'apply') {
      this.setTheme(tp.id());
      this.themePick = null;
      this.profile.hubTheme = this.themeId; this.previewTheme = null; g.persist();
      g.audio.sfx('ui_confirm'); g.audio.sfx('blessing', { vol: 0.45 });
      this.toast(this.theme.name, 'Camp theme saved for ' + this.profile.name, '#b8f07a', 'theme');
      this.parts.burst('confetti', FIRE.x, FIRE.y - 120, 40, { r: 120 });
    }
  }
  hubCtx() {
    if (!this._ctx) {
      this._ctx = {
        player: this.player, npcs: this.npcs, name: this.profile.name, mood: this.mood,
        dummyFree: (n) => Math.hypot(this.player.x - DUMMY.x, this.player.y - DUMMY.y) > 230 && !this.npcs.some((o) => o !== n && o.state === 'train'),
      };
    }
    return this._ctx;
  }

  updatePlayer(dt) {
    const g = this.game, P = this.player;
    let mx = 0, my = 0, attack = false, dash = false, interact = false, friendP = false;
    for (const dev of input.connected()) {
      const st = input.state(dev);
      if (Math.hypot(st.mx, st.my) > 0.2) { mx = st.mx; my = st.my; this.hostDev = dev; }
      if (dev === 'kb1') {
        if (input.pressedKey('KeyJ') || input.pressedKey('KeyK')) { attack = true; this.hostDev = dev; }
        if (st.dashP) { dash = true; this.hostDev = dev; }
      } else if (input.isPad(dev)) {
        if (st.attackP) { if (this.friend) friendP = true; else attack = true; this.hostDev = dev; }   // Town Friendship: pad X by Neko / Margaret
        if (st.skillP) { dash = true; this.hostDev = dev; }
        if (st.ultP) { interact = true; this.hostDev = dev; }
        continue;
      } else {
        if (st.attackP) { attack = true; this.hostDev = dev; }
        if (st.dashP) { dash = true; this.hostDev = dev; }
      }
      if (st.interactP) { interact = true; this.hostDev = dev; }
    }
    // mouse: click-to-move / click a station, NPC or the dummy; right click = attack toward the cursor
    const mm = input.menu('kb1'), mouse = input.mouse;
    this.hover = null;
    const overBar = this.barIndexAt(mouse.x, mouse.y);
    const mouseLive = mouse.inside !== false && input.frame - (mouse.lastMove || -999) < 60 * 5;
    if (overBar < 0 && (mouseLive || mm.click)) this.hover = this.pickWorld(mouse.x, mouse.y);
    // camp UI v2: top-right icon cluster (Market / Options / Mailbox / Daily Reward / Battle Pass)
    const topId = mouse.inside !== false ? topIconAt(mouse.x, mouse.y) : null;
    if (topId) this.hover = { top: topId };
    // Star Score chip (under the ATpower bar): click -> PVP Arena
    const sr = STAR_CHIP, overStar = mouse.inside !== false && mouse.x >= sr.x && mouse.x <= sr.x + sr.w && mouse.y >= sr.y && mouse.y <= sr.y + sr.h;
    this.hoverStar = overStar;
    if (overStar) { this.hover = { starScore: true }; if (mm.click) { this.openPvp(); return; } }
    const wr = WB_CHIP, overWb = mouse.inside !== false && mouse.x >= wr.x && mouse.x <= wr.x + wr.w && mouse.y >= wr.y && mouse.y <= wr.y + wr.h;
    this.hoverWb = overWb;
    if (overWb) { this.hover = { worldBoss: true }; if (mm.click) { this.activate('worldboss'); return; } }
    if (mm.click && topId) { this.activate(topId); return; }
    if (mm.click && overBar < 0 && mouse.y < 975 && !topId) {
      this.hostDev = 'kb1';
      const h = this.hover;
      if (h && h.station) { const s = STATIONS[h.station]; this.moveTarget = { x: s.x, y: s.y }; this.pending = { station: h.station }; }
      else if (h && h.dummy) { const side = P.x < DUMMY.x ? -1 : 1; this.moveTarget = { x: DUMMY.x + side * (isRanged(P.hero) ? 300 : 100), y: DUMMY.y + 6 }; this.pending = { attack: true }; }
      else if (h && h.margaret) { this.moveTarget = { x: WREN.x + 70, y: WREN.y + 8 }; this.pending = { station: 'margaret' }; }
      else if (h && h.neko) { this.moveTarget = { x: this.neko.x + (P.x < this.neko.x ? -80 : 80), y: this.neko.y + 10 }; this.pending = { station: 'shop' }; }
      else if (h && h.npc) { this.moveTarget = { x: h.npc.x + (P.x < h.npc.x ? -80 : 80), y: h.npc.y + 4 }; this.pending = { npc: h.npc }; }
      else { this.moveTarget = { x: mouse.x, y: mouse.y }; this.pending = null; this.parts.burst('dust', mouse.x, mouse.y, 4, { r: 10 }); }
      clampWalk(this.moveTarget, 20);
    }
    if (mm.rclick && overBar < 0) { attack = true; this.attackAim = { x: mouse.x, y: mouse.y }; this.hostDev = 'kb1'; }
    // movement
    P.moving = false;
    const mul = P.dashT > 0 ? 2.7 : 1;
    if (Math.hypot(mx, my) > 0.2) {
      this.moveTarget = null; this.pending = null;
      P.x += mx * P.speed * mul * dt; P.y += my * P.speed * mul * dt * 0.9;
      // keep the real heading on the actor: art with its own 8 directions (the Bitmon, hub_npc.js draw) reads vx / vy,
      // and walking with the keys only moved x / y, so a Bitmon could only ever face left or right (user 2026-11-17).
      P.vx = mx * P.speed * mul; P.vy = my * P.speed * mul * 0.9;
      if (Math.abs(mx) > 0.15) P.facing = mx > 0 ? 1 : -1;
      P.moving = true;
    } else if (this.moveTarget) {
      const arrived = P.steer(this.moveTarget.x, this.moveTarget.y, dt, mul, 8);
      P.moving = !arrived;
      if (arrived) {
        const pend = this.pending; this.moveTarget = null; this.pending = null;
        if (pend && pend.station) this.activate(pend.station);
        else if (pend && pend.attack) { P.facing = DUMMY.x >= P.x ? 1 : -1; attack = true; this.attackAim = { x: DUMMY.x, y: DUMMY.y - 70 }; }
        else if (pend && pend.npc) { const n = pend.npc; n.facing = P.x >= n.x ? 1 : -1; n.say(lineFor(n.heroId, 'talk', this.profile.name), 3.4, true); if (!n.sitting) n.jump(320); g.audio.sfx('ui_card', { vol: 0.5 }); }
      }
    }
    if (dash && P.dashT <= 0) {
      P.dashT = 0.2; g.audio.sfx('dash', { vol: 0.6 });
      this.parts.burst('dust', P.x, P.y, 8, { r: 16 });
    }
    clampWalk(P, 22);
    if (P.moving) {
      this.stepT -= dt;
      if (this.stepT <= 0) { this.stepT = 0.26; this.parts.emit('dust', P.x - P.facing * 14, P.y, { n: 1 }); g.audio.sfx('step', { vol: 0.18 }); }
    }
    if (attack && P.startAttack(this.attackAim ? this.attackAim.x : P.x + P.facing * 100, this.attackAim ? this.attackAim.y : P.y - 60)) {
      this.attackAim = null;
    }
    this.attackAim = null;
    P.update(dt);
    if (P.act && !P.act.fired && P.act.t >= P.act.wind) { P.act.fired = true; this.fireAttack(P); }
    // stations
    this.near = null;
    let best = 150;
    for (const k in STATIONS) {
      if (k === 'fire') continue;
      const s = STATIONS[k], d = Math.hypot(s.x - P.x, s.y - P.y);
      if (d < best) { best = d; this.near = k; }
    }
    // camp UI v2: the campfire (PVP) - standing right next to the fire ring (any side)
    const dF = Math.hypot(P.x - FIRE.x, (P.y - FIRE.y) * 1.25);
    if (dF < 135 && dF < best) { best = dF; this.near = 'fire'; }
    const dN = Math.hypot(this.neko.x - P.x, this.neko.y - P.y);
    if (dN < Math.min(best, 140)) this.near = 'neko';
    // Margaret herself (left of the map table, station 'expedition'): E opens her friendship panel
    const dW = Math.hypot(WREN.x - P.x, WREN.y - P.y);
    if (dW < 125 && (this.near !== 'expedition' || dW < Math.hypot(STATIONS.expedition.x - P.x, STATIONS.expedition.y - P.y))) this.near = 'margaret';
    // Town Friendship (scenes/town_bond.js): F (pad X) next to Neko / her stall or Margaret / the map table
    this.friend = this.near === 'neko' || this.near === 'shop' ? 'neko' : this.near === 'expedition' || this.near === 'margaret' ? 'margaret' : this.near === 'mybook' ? 'misa' : this.near === 'fashion' ? 'pip' : null;
    if (this.friend && (friendP || input.pressedKey('KeyF'))) { this.openFriend(this.friend); return; }
    if (interact && this.near) this.activate(this.near);
  }

  /** Misa's station (click / E / key L) + the top-right Summon icon: the SUMMON landing page - the live general gacha, look 5
   *  ป้ายขุนพล with Misa (scenes/gacha.js {live}); the camp waits underneath and Back returns here. (Was the MyBook book shop until 2026-10-31: "ระบบเปิดหนังสือเอาออก".) */
  openMyBook() {
    const g = this.game;
    if (this.leaving) return;
    if (!g.scenes || !g.scenes.gacha) { g.audio.sfx('ui_back'); return; }
    g.audio.sfx('ui_confirm', { vol: 0.7 });
    this.moveTarget = null; this.pending = null; this.player.moving = false;
    misaWave(MISA_GREET_LINES[Math.floor(Math.random() * MISA_GREET_LINES.length)]);
    g.pushOverlay('gacha', { live: true, onClose: () => { this.dirty = true; } });
  }
  /** Fashion Shop (COSTUMES overlay; the camp waits underneath). Pip reacts to purchases / outfit changes in there; the
   *  hero's new look shows at once (game/costumes.js applyCostumes). */
  openFashion() {
    const g = this.game;
    if (this.leaving) return;
    if (!g.scenes || !g.scenes.fashion) { g.audio.sfx('ui_back'); return; }
    g.audio.sfx('ui_confirm', { vol: 0.7 });
    this.moveTarget = null; this.pending = null; this.player.moving = false;
    pipWave(PIP_GREET_LINES[Math.floor(Math.random() * PIP_GREET_LINES.length)]);
    g.pushOverlay('fashion', { onClose: (r) => {
      this.dirty = true;
      if (r && (r.bought && r.bought.length || r.changed)) {
        pipReact(r.line || null);
        if (r.bought && r.bought.length) {
          this.parts.burst('confetti', this.player.x, this.player.y - 120, 40, { r: 90 });
          this.toast(r.bought.length === 1 ? 'New costume!' : `${r.bought.length} new costumes!`, 'Wear them from the Wardrobe (key R)', '#ffb08a', 'friend');
        }
      }
    } });
  }
  /** Town Friendship overlay for Neko / Margaret / Misa (the camp waits underneath; a level up gets a little cheer). */
  openFriend(npc) {
    const g = this.game;
    g.audio.sfx('ui_confirm', { vol: 0.7 });
    this.moveTarget = null; this.pending = null; this.player.moving = false;
    if (npc === 'neko') this.neko.wave(nekoLine('greet', this.profile.name));
    if (npc === 'misa') misaWave();
    if (npc === 'pip') pipWave();
    g.pushOverlay('townbond', { npc, onClose: (r) => {
      if (!r || !r.leveled) return;
      this.parts.burst('confetti', this.player.x, this.player.y - 120, 40, { r: 90 });
      if (npc === 'neko') { this.neko.wave(nekoLine('buy', this.profile.name)); this.toast(`Neko Friendship Lv ${r.lv}!`, 'Better prices at her shop', '#ff9ac0', 'friend'); }
      else if (npc === 'misa') { misaWave(); this.toast(`Misa Friendship Lv ${r.lv}!`, 'New MyBook perks', '#9ac8ff', 'friend'); }
      else if (npc === 'pip') { pipWave(); this.toast(`Pip Friendship Lv ${r.lv}!`, 'New Fashion Shop perks', '#ffb08a', 'friend'); }
      else this.toast(`Explore Lv ${1 + r.lv}!`, `${1 + r.lv} parties can explore at once  ·  map table (X)`, '#7fd08a', 'friend');
    } });
  }
  /** What is under the mouse in the camp: {station} | {dummy} | {npc} | null */
  pickWorld(x, y) {
    if (Math.abs(x - DUMMY.x) < 50 && y > DUMMY.y - DUMMY.h && y < DUMMY.y + 10) return { dummy: true };
    if (Math.abs(x - this.neko.x) < 40 && y > this.neko.y - NEKO_H && y < this.neko.y + 8) return { neko: true };
    if (Math.abs(x - WREN.x) < 44 && y > WREN.y - WREN.h && y < WREN.y + 8) return { margaret: true };   // Town Friendship
    if (hitMisa(x, y)) return { station: 'mybook' };   // Misa herself opens MyBook too
    if (hitPip(x, y)) return { station: 'fashion' };   // COSTUMES: Pip opens the Fashion Shop
    if (this.mkt && this.mkt.hit(x, y)) return { station: 'market' };
    for (const n of this.npcs) if (Math.abs(x - n.x) < 42 && y > n.y - HERO_H && y < n.y + 8) return { npc: n };
    for (const k in STATIONS) {
      const p = PROPS[STATIONS[k].propIdx];
      const hw = k === 'tent' ? 150 : k === 'jinli' ? 50 : k === 'mybook' ? 96 : k === 'fashion' ? 46 : k === 'shop' ? 125 : k === 'fire' ? 80 : 90;
      if (Math.abs(x - p.x) < hw && y > p.y - p.h && y < p.y + 12) return { station: k };
    }
    return null;
  }

  fireAttack(a) {
    const g = this.game, hero = a.hero, fx = hero.fx || {}, b = (hero.stats && hero.stats.basic) || {};
    const col = fx.main || hero.lightColor || '#ffd23f';
    const tx = a.act && a.act.tx != null ? a.act.tx : a.x + a.facing * 100, ty = a.act && a.act.ty != null ? a.act.ty : a.y - 60;
    const vol = a.isPlayer ? 0.7 : 0.25;
    if (isRanged(hero)) {
      const mz = hero.muzzle || { x: 0.55, y: 0.55 };
      const sx = a.x + a.facing * HERO_H * mz.x * 0.8, sy = a.y - HERO_H * mz.y;
      // auto-aim at the dummy when it is roughly in front
      let ax = tx, ay = ty;
      const toD = DUMMY.x - a.x;
      if (Math.sign(toD) === a.facing && Math.abs(DUMMY.y - a.y) < 200 && Math.abs(toD) < 900) { ax = DUMMY.x; ay = DUMMY.y - 80; }
      const ang = Math.atan2(ay - sy, ax - sx);
      const garrick = a.heroId === 'garrick';
      this.projs.push({ x: sx, y: sy, vx: Math.cos(ang) * (garrick ? 2000 : 1250), vy: Math.sin(ang) * (garrick ? 2000 : 1250), life: 0.75, col, owner: a, bullet: garrick, dmg: b.dmg || 10 });
      if (garrick) {
        this.parts.burst('smoke', sx + a.facing * 16, sy, 6, { r: 12, color: '#d8d2c8' });
        this.parts.emit('flare', sx + a.facing * 10, sy);
        a.x -= a.facing * 8;
      } else this.parts.burst('magic', sx, sy, 4, { r: 8, color: col });
      g.audio.sfx(SHOT_SFX[a.heroId] || 'fire', { vol });
    } else {
      const range = Math.max(110, b.range || 115);
      const arc = ((b.arc || 120) * Math.PI) / 180;
      this.slashes.push({ x: a.x + a.facing * 18, y: a.y - HERO_H * 0.42, ang: a.facing > 0 ? 0 : Math.PI, r: range * 0.95, arc, col, core: fx.core || '#fff8d8', t: 0, dur: 0.2 });
      g.audio.sfx('slash', { vol });
      const dx = DUMMY.x - a.x, dy = DUMMY.y - a.y;
      if (Math.sign(dx) === a.facing && Math.abs(dx) < range + 60 && Math.abs(dy) < 70) this.hitDummy(a, b.dmg || 15);
    }
  }
  hitDummy(a, base) {
    const g = this.game;
    // Shrine (game/shrine.js): Might = +damage and Precision = +crit for every hero, like modifiers.js in a world
    // (user bug report: buying Shrine levels did not change the camp dummy's numbers)
    const gr = (g.save && g.save.grace) || {};
    const crit = Math.random() < (a.isPlayer ? 0.18 : 0.12) + graceValue('grace_precision', gr.grace_precision);
    // user bug report: equipment did not raise the camp dummy's numbers. Use the hero's real stat sheet (gear, AP, pet)
    // the same way combat.js powerCurve does (power / level-1 power; the dummy has no DEF)
    let mul = 1 + graceValue('grace_might', gr.grace_might);
    try { const cs = this.profile ? heroStats(this.profile, a.heroId) : null; if (cs && cs.powerMul > 0) mul *= cs.powerMul; } catch (e) { /* guest */ }
    const v = Math.max(1, Math.round(base * mul * (crit ? 2 : 1) * (0.9 + Math.random() * 0.2)));
    if (!a.isPlayer) this.trainExp(a);   // V8.1: NPC heroes train for EXP; the player's hero does not (unlimited hits)
    const d = this.dummy;
    d.wv += (a.x < DUMMY.x ? 1 : -1) * (crit ? 5.5 : 3.2);
    d.flash = 0.12;
    this.nums.push({ x: DUMMY.x + 34 + Math.random() * 46, y: DUMMY.y - DUMMY.h + 10, v, crit, t: 0, col: a.isPlayer ? (crit ? '#ffd23f' : '#ffffff') : '#d8cfc0', big: a.isPlayer });
    this.parts.burst('hit', DUMMY.x, DUMMY.y - DUMMY.h * 0.6, crit ? 12 : 7, { r: 14 });
    if (a.isPlayer) { d.hits.push({ t: this.t, v }); this.lastHitT = this.t; }
    g.audio.sfx(crit ? 'crit' : 'hit', { vol: a.isPlayer ? 0.7 : 0.25 });
  }

  /** +1 EXP to an NPC hero per dummy hit (floating "+1 EXP" with its name; level-up toast + cheer). */
  trainExp(a) {
    const r = addHeroExp(this.profile, a.heroId, 1);
    this.dirty = true;
    if (!r.gained) return;
    this.expPops.push({ x: DUMMY.x - 70 - Math.random() * 40, y: DUMMY.y - DUMMY.h * 0.75, t: 0, name: heroInfo(a.heroId).name });
    if (r.levels > 0) {
      const name = heroInfo(a.heroId).name;
      this.toast(`${name} Lv ${r.newLevel}!`, `+${r.ap} AP  ·  +${r.sk} SK  —  spend them in the Heroes tent (H)`, '#ffd23f', 'herolevel', r.newLevel);
      this.game.audio.sfx('level_up', { vol: 0.8 });
      this.parts.burst('confetti', a.x, a.y - HERO_H, 40, { r: 60 });
      a.jump(420); a.say('LEVEL UP!', 1.6, true);
      if (a.pet) a.pet.cheer(2);
      this.dirty = false; this.game.persist();
    }
  }

  updateFx(dt) {
    for (const e of this.expPops) { e.t += dt; e.y -= 46 * dt; }
    this.expPops = this.expPops.filter((e) => e.t < 1.1);
    const d = this.dummy;
    d.wv += (-d.wob * 60 - d.wv * 6) * dt; d.wob += d.wv * dt * 0.1; d.flash = Math.max(0, d.flash - dt);
    d.hits = d.hits.filter((h) => this.t - h.t < 4);
    for (const n of this.nums) { n.t += dt; n.y -= (70 - n.t * 40) * dt; }
    this.nums = this.nums.filter((n) => n.t < 0.95);
    for (const s of this.slashes) s.t += dt;
    this.slashes = this.slashes.filter((s) => s.t < s.dur);
    for (const p of this.projs) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (Math.random() < 0.6) this.parts.emit(p.bullet ? 'spark' : 'ember', p.x, p.y, { n: 1, color: p.col });
      const dx = p.x - DUMMY.x, dy = p.y - (DUMMY.y - 80);
      if (dx * dx + dy * dy < 50 * 50) { p.life = 0; this.hitDummy(p.owner, p.dmg); if (p.bullet) this.parts.burst('smoke', p.x, p.y, 3, { r: 8, color: '#cfc8bc' }); }
    }
    this.projs = this.projs.filter((p) => p.life > 0);
    // campfire, fireflies, lantern sparkle
    const P = this.parts;
    if (Math.random() < dt * 20) P.emit('fire', FIRE.x + (Math.random() - 0.5) * 60, FIRE.y - FLAME_DY - 12, { n: 1 });
    if (Math.random() < dt * 9) P.emit('ember', FIRE.x + (Math.random() - 0.5) * 50, FIRE.y - FLAME_DY - 40, { n: 1 });
    if (Math.random() < dt * 2.5) P.emit('smoke', FIRE.x + (Math.random() - 0.5) * 30, FIRE.y - FLAME_DY - 120, { n: 1 });
    const ff = this.tod && !(this.theme && this.theme.bright) ? this.tod.fireflies : 0;
    if (ff && Math.random() < dt * ff * 0.35) P.emit('mote', 80 + Math.random() * 1760, 330 + Math.random() * 620, { n: 1, color: Math.random() < 0.6 ? '#d8ff7a' : '#fff1a8' });
    P.update(dt);
  }

  // ------------------------------------------------------------------ bottom bar
  barLayout() {
    if (this._bar) return this._bar;
    let x = W / 2 - BIG_W / 2 - ADV_IDX * (SMALL_W + GAP);   // GO! GO! stands in the exact middle of the screen (user 2026-11-04), the others run out from it
    this._bar = BAR.map((b) => { const w = b.big ? BIG_W : SMALL_W, h = b.big ? 119 : 86; const r = { x, y: BAR_Y - h / 2 - (b.big ? 8 : 0), w, h }; x += w + GAP; return r; });
    return this._bar;
  }
  barIndexAt(x, y) { const L = this.barLayout(); for (let i = 0; i < L.length; i++) { const r = L[i]; if (x >= r.x && x <= r.x + r.w && y >= r.y - 6 && y <= r.y + r.h + 6) return i; } return -1; }
  updateBar() {
    const g = this.game, mm = input.menu('kb1');
    if (this.t < 0.5) return;
    const hov = this.barIndexAt(input.mouse.x, input.mouse.y);
    if (hov >= 0 && hov !== this.mouseHover && input.mouse.inside !== false && input.frame - (input.mouse.lastMove || -999) < 30) { this.barSel = hov; g.audio.sfx('ui_move', { vol: 0.5 }); }
    this.mouseHover = hov;
    if (mm.click && hov >= 0) { this.activate(BAR[hov].id); return; }
    for (const b of BAR) if (input.pressedKey(b.code)) { this.activate(b.id); return; }
    if (input.pressedKey('KeyT')) { this.openThemes(); return; }
    if (input.pressedKey('KeyV')) { this.activate('battlepass'); return; }
    if (input.pressedKey('KeyO')) { this.activate('options'); return; }   // camp UI v2: Options = top-right icon (O)
    if (input.pressedKey('KeyM')) { this.activate('market'); return; }   // Central Market (hotkey + the top-right Market icon)
    if (input.pressedKey('KeyN')) { this.activate('shop'); return; }   // Neko's shop (the stall; left the bottom bar for Story, user 2026-10-21)
    if (input.pressedKey('KeyX')) { this.activate('expedition'); return; }   // Expeditions (map table + Margaret)
    if (input.pressedKey('KeyY')) { this.activate('worldboss'); return; }   // WORLD BOSS (chip under Star Score, user 2026-10-21)
    if (input.pressedKey('KeyZ')) { this.activate('arena'); return; }   // Training Arena (wooden dummy; Z since Y went to the World Boss)
    if (input.pressedKey('KeyU')) { this.activate('smith'); return; }   // Blacksmith forge (Bruno)
    if (input.pressedKey('KeyL')) { this.activate('mybook'); return; }   // MyBook (Misa's book pile)
    if (input.pressedKey('KeyR')) { this.activate('fashion'); return; }   // COSTUMES: Fashion Shop (Pip)
    if (input.pressedKey('Escape')) { this.activate('options'); return; }
    // pads: LB / RB cycle, A presses, Start = ADVENTURE
    for (let i = 0; i < 4; i++) {
      const gp = input.pads && input.pads[i];
      if (!gp) continue;
      const btn = (k) => { const bt = gp.buttons && gp.buttons[k]; return !!(bt && (bt.pressed || bt.value > 0.5)); };
      const prev = this.padPrev[i] || {};
      const cur = { lb: btn(4), rb: btn(5), a: btn(0), st: btn(9), view: btn(8) };
      if (cur.view && !prev.view) { this.padPrev[i] = cur; this.hostDev = 'pad' + i; this.activate('battlepass'); return; }   // V5.1 View/Select = Battle Pass
      if (cur.lb && !prev.lb) { this.barSel = (this.barSel + BAR.length - 1) % BAR.length; g.audio.sfx('ui_move'); }
      if (cur.rb && !prev.rb) { this.barSel = (this.barSel + 1) % BAR.length; g.audio.sfx('ui_move'); }
      this.padPrev[i] = cur;
      if (cur.a && !prev.a) { this.hostDev = 'pad' + i; this.activate(BAR[this.barSel].id); return; }
      if (cur.st && !prev.st) { this.hostDev = 'pad' + i; this.activate('adventure'); return; }
    }
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    if (!this.player) { ctx.fillStyle = '#0b0712'; ctx.fillRect(0, 0, W, H); return; }
    const t = this.t, tod = this.tod;
    ctx.fillStyle = '#0b0712'; ctx.fillRect(0, 0, W, H);
    const theme = this.theme, bright = !!theme.bright;
    drawCover(ctx, themeBg(theme, (id) => assets.has(id)), 0, 0, W, H, { zoom: 1.02 });
    if (tod.tintA > 0) { ctx.fillStyle = rgba(tod.tint, tod.tintA); ctx.fillRect(0, 0, W, H); }
    if (theme.tint) { ctx.fillStyle = rgba(theme.tint[0], theme.tint[1]); ctx.fillRect(0, 0, W, H); }
    if (bright) {   // bright camps skip the light grade: the world clock still dims them at night and warms them at dusk / dawn
      const nk = nightAmount(), tw = twilightAmount();
      if (nk > 0.01) { ctx.fillStyle = rgba('#101a4a', 0.42 * nk); ctx.fillRect(0, 0, W, H); }
      if (tw > 0.01) { ctx.fillStyle = rgba(phaseName() === 'dawn' ? '#ff9ab0' : '#ff8a3a', 0.18 * tw); ctx.fillRect(0, 0, W, H); }
    }
    // ground: fire light pool + station highlights + slashes under actors
    glow(ctx, FIRE.x, FIRE.y - FLAME_DY, bright ? 300 + 160 * nightAmount() : 420, '#ff9a3a', (bright ? 0.1 + 0.25 * nightAmount() : 0.18) + Math.sin(t * 9) * 0.02);   // brighter campfire at night
    const hk = this.hover && this.hover.station ? this.hover.station : this.near;
    // near Neko = the shop stall glows ('neko' is not a STATIONS key: looking it up used to throw every frame,
    // aborting render() right after the background -> no actors / UI while the player stood by Neko)
    const hs = hk && STATIONS[hk === 'neko' ? 'shop' : hk], hp = hs && PROPS[hs.propIdx];
    if (hp) glow(ctx, hp.x, hp.y - 20, 170, '#ffe08a', 0.3 + Math.sin(t * 5) * 0.06);
    if (this.moveTarget && !this.leaving) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,240,190,0.75)'; ctx.lineWidth = 3;
      const r = 16 + Math.sin(t * 8) * 3; ctx.beginPath(); ctx.ellipse(this.moveTarget.x, this.moveTarget.y, r, r * 0.4, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    // depth-sorted props + actors
    const list = this._list || (this._list = []);
    list.length = 0;
    for (const p of PROPS) list.push({ y: p.y, p });
    for (const a of this.actors) list.push({ y: a.y, a });
    for (const pp of this.pets) list.push({ y: pp.y, pet: pp });
    list.push({ y: this.neko.y, neko: 1 });
    if (this.mkt) list.push({ y: this.mkt.y, mk: 1 });
    list.push({ y: DUMMY.y, d: 1 }, { y: FIRE.y, f: 1 });
    list.sort((u, v) => u.y - v.y);
    for (const it of list) {
      if (it.p) drawProp(ctx, it.p, t);
      else if (it.a) it.a.draw(ctx, t);
      else if (it.pet) it.pet.draw(ctx);
      else if (it.neko) this.neko.draw(ctx, t);
      else if (it.mk) this.mkt.draw(ctx, t);
      else if (it.d) drawDummy(ctx, t, this.dummy.wob, Math.min(0.5, this.dummy.flash * 4));
      else drawCampfire(ctx, t);
    }
    this.parts.renderUnder(ctx);
    // lighting
    const L = bright ? null : this.lighting;
    if (bright) {
      // bright daytime themes: no grade — only a soft warm glow from the campfire and the lanterns
      const fk = theme.fire == null ? 0.5 : theme.fire;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, FIRE.x, FIRE.y - 40, 200, '#ffb060', 0.22 * fk + Math.sin(t * 9) * 0.015);
      for (const p of PROPS) if (p.light && p.lamp) glow(ctx, p.x + 30, p.y - p.h * p.lamp, 46, p.light.color, 0.14);
      ctx.restore();
      lightRays(ctx, W * 0.82, -80, 1150, t, 0.1);
    }
    if (L) {
      const DN = CONFIG.DAYNIGHT, ph = DN && DN.phases && DN.phases[tod.phase];
      if (L.beginGrade && ph) L.beginGrade(ph, tod.gradeMul || 1); else L.begin(tod.ambient, tod.color);
      // the camp is small: lights only partly cut the grade so the time of day still reads around the fire
      const night = this.timeId === 'night', cut = this.timeId === 'morning' ? 1 : night ? 0.5 : 0.58;
      L.add(FIRE.x, FIRE.y - 30, night ? 470 : 520, { color: '#ffb060', intensity: 1, flicker: 0.16, glow: night ? 1.3 : 1.1, cut: cut + 0.1 });
      for (const p of PROPS) if (p.light) L.add(p.x + (p.lamp ? 30 : 0), p.y - p.h * (p.lamp || 0.6), p.light.r * 0.85, { color: p.light.color, intensity: p.light.intensity, flicker: p.light.flicker || 0, glow: night ? 0.9 : 0.7, cut });
      L.add(this.player.x, this.player.y - 60, 190, { color: '#fff0c8', intensity: 0.45, glow: 0.25, cut: cut * 0.6 });
      for (const pr of this.projs) L.add(pr.x, pr.y, 120, { color: pr.col, intensity: 0.8, glow: 0.8, cut: 0.4 });
      try { L.render(ctx, null); } catch (e) { /* lighting is cosmetic */ }
    }
    if (this.timeId === 'morning') lightRays(ctx, W * 0.78, -60, 1100, t, 0.16);
    // bright layer: slashes, projectiles, additive particles
    this.renderSlashes(ctx);
    this.renderProjs(ctx);
    this.parts.renderOver(ctx);
    this.ambient.render(ctx);
    this.neko.drawFx(ctx);
    vignette(ctx, bright ? 0.22 : 0.42);
    // world UI: prompts, name tags, numbers, bubbles
    this.renderPrompts(ctx);
    this.renderTags(ctx);
    this.renderNums(ctx);
    for (const a of this.actors) a.drawBubble(ctx);
    this.neko.drawBubble(ctx);
    if (this.mkt) this.mkt.drawUi(ctx, t, this.near === 'market', this.player);
    expeditionHubRender(ctx, this);
    smithHubRender(ctx, this);
    mybookHubRender(ctx, this);
    fashionHubRender(ctx, this);
    jinliHubRender(ctx, this);
    this.renderMargaretPrompt(ctx);   // Town Friendship: E at Margaret (on top of her bubble)
    // screen UI
    this.renderTopBar(ctx);
    this.renderBar(ctx);
    this.renderToasts(ctx);
    if (this.qePop) this.renderQePop(ctx);
    if (this.sightPop) this.sightPop.render(ctx);
    if (this.premiumPop) this.premiumPop.render(ctx);
    if (this.storePop) this.storePop.render(ctx);
    if (this.themePick) this.themePick.render(ctx, t, this.ptr);
  }
  renderSlashes(ctx) {
    for (const s of this.slashes) {
      const k = s.t / s.dur, a = 1 - k;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.translate(s.x, s.y); ctx.scale(1, 0.62);
      const a0 = s.ang - s.arc / 2, a1 = s.ang + s.arc / 2;
      const sweep = easeOutCubic(Math.min(1, k * 2.2));
      const end = a0 + (a1 - a0) * sweep;
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(s.col, 0.75 * a); ctx.lineWidth = 26 * (1 - k * 0.6);
      ctx.beginPath(); ctx.arc(0, 0, s.r * (0.85 + k * 0.2), a0, end); ctx.stroke();
      ctx.strokeStyle = rgba(s.core, 0.9 * a); ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(0, 0, s.r * (0.85 + k * 0.2), a0, end); ctx.stroke();
      ctx.restore();
    }
  }
  renderProjs(ctx) {
    for (const p of this.projs) {
      const ang = Math.atan2(p.vy, p.vx), len = p.bullet ? 70 : 34;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y, p.bullet ? 34 : 54, p.col, 0.7);
      ctx.strokeStyle = rgba(p.bullet ? '#fff4c8' : p.col, 0.8); ctx.lineWidth = p.bullet ? 5 : 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - Math.cos(ang) * len, p.y - Math.sin(ang) * len); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(p.x, p.y, p.bullet ? 5 : 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  renderPrompts(ctx) {
    const t = this.t;
    const showAt = (px, py, label, withKey) => {
      const y = py + Math.sin(t * 4) * 4;
      const tok = withKey ? (input.isPad(this.hostDev) ? 'pad:Y' : promptTok(this.hostDev === 'kb2' ? 'kb2' : 'kb1', 'interact')) : null;
      const lw = measure(ctx, label, 30, 'display');
      const kw = tok ? keysWidth(ctx, [tok], 26) + 12 : 0;
      const w = lw + kw + 36;
      ctx.fillStyle = 'rgba(16,8,6,0.82)'; roundRect(ctx, px - w / 2, y - 26, w, 52, 14); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
      if (tok) drawKeys(ctx, [tok], px - w / 2 + 16, y, 26);
      cream(ctx, label, px - w / 2 + 18 + kw + lw / 2, y + 1, 30);
      return { x: px - w / 2, y: y - 26, w, h: 52 };
    };
    const show = (k, withKey) => {
      const s = STATIONS[k], p = s && PROPS[s.propIdx];
      if (!p) return null;
      return showAt(p.x, Math.max(34, p.y - p.h - 26), s.label, withKey);   // never above the screen (shop stall sits at the top edge)
    };
    // Town Friendship: a small "F Friendship" pill right of the E prompt (or over Margaret when only she is near)
    const friendAt = (x, y) => {
      const tok = input.isPad(this.hostDev) ? 'pad:X' : 'F', label = 'Friendship';
      const lw = measure(ctx, label, 22, 'body', 800), kw = keysWidth(ctx, [tok], 22) + 8, w = lw + kw + 46;
      const yy = y + Math.sin(t * 4) * 4;
      ctx.fillStyle = 'rgba(58,12,30,0.88)'; roundRect(ctx, x, yy - 20, w, 40, 12); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff9ac0'; ctx.stroke();
      drawKeys(ctx, [tok], x + 10, yy, 22);
      ctx.save(); ctx.translate(x + kw + 20, yy + 1); ctx.fillStyle = '#ff6a9a';
      ctx.beginPath(); ctx.moveTo(0, 7); ctx.bezierCurveTo(-12, 0, -6, -10, 0, -4); ctx.bezierCurveTo(6, -10, 12, 0, 0, 7); ctx.fill(); ctx.restore();
      text(ctx, label, x + kw + 34, yy + 1, { size: 22, font: 'body', weight: 800, color: '#ffe8f0', sw: 0, align: 'left' });
    };
    // V4.1: Neko's [E] Shop prompt sits on top of the stall (above her speech bubble, never hidden behind it)
    let er = null;
    if (this.near === 'neko') er = show('shop', true);
    else if (this.near) er = show(this.near, true);
    // (near Margaret herself: 'E Friendship' is drawn at her feet AFTER the speech bubbles, see renderMargaretPrompt)
    this._showAt = showAt;
    // the F pill is drawn later (renderMargaretPrompt), on top of name tags / bubbles, just under the E prompt
    this._friendPill = this.friend && this.near !== 'margaret' && er ? () => friendAt(er.x + 6, er.y + er.h + 26) : null;
    if (this.hover && this.hover.neko && this.near !== 'neko' && this.near !== 'shop') show('shop', false);
    const hk = this.hover && this.hover.station;
    if (hk && hk !== this.near) show(hk, false);
    // dummy hint + DPS
    const dd = Math.hypot(this.player.x - DUMMY.x, this.player.y - DUMMY.y);
    if (this.t - this.lastHitT < 3 && this.dummy.hits.length > 1) {
      const span = Math.max(1, Math.min(4, this.t - this.dummy.hits[0].t));
      const dps = Math.round(this.dummy.hits.reduce((a, h) => a + h.v, 0) / span);
      const dx = DUMMY.x + 96, dy = DUMMY.y - DUMMY.h * 0.55;
      ctx.fillStyle = 'rgba(16,8,6,0.75)'; roundRect(ctx, dx - 6, dy - 22, 150, 44, 12); ctx.fill();
      text(ctx, `DPS ${dps}`, dx + 69, dy + 1, { size: 28, color: '#ffe08a', sw: 5, stroke: '#2a1408' });
    } else if ((dd < 260 && this.near !== 'expedition') || (this.hover && this.hover.dummy)) {   // the map table prompt wins near it
      const tok = input.isPad(this.hostDev) ? 'pad:X' : this.hostDev === 'kb2' ? 'Num1' : 'J';
      const w = 200;
      const y = DUMMY.y - DUMMY.h - 40;
      ctx.fillStyle = 'rgba(16,8,6,0.75)'; roundRect(ctx, DUMMY.x - w / 2, y - 22, w, 44, 12); ctx.fill();
      drawKeys(ctx, [tok], DUMMY.x - w / 2 + 12, y, 22);
      text(ctx, 'Attack!', DUMMY.x + 22, y + 1, { size: 26, font: 'body', weight: 800, color: CREAM, sw: 0 });
    }
  }
  /** 'E Friendship' at Margaret's feet when the player stands by her (or the mouse hovers her). */
  renderMargaretPrompt(ctx) {
    if (this._friendPill) this._friendPill();
    if (!this._showAt) return;
    if (this.near === 'margaret') this._showAt(WREN.x, WREN.y + 52, 'Friendship', true);
    else if (this.hover && this.hover.margaret) this._showAt(WREN.x, WREN.y + 52, 'Friendship', false);
  }
  renderTags(ctx) {
    const P = this.player, pr = this.profile;
    const y = P.y - HERO_H - 30 - P.hop;
    if (!P.bubble) {
      const nw = measure(ctx, pr.name, 30, 'display');
      const pw = 64;
      const total = nw + pw + 14;
      const x0 = P.x - total / 2;
      levelPill(ctx, pr.level, x0 + pw / 2, y, 20);
      text(ctx, pr.name, x0 + pw + 14 + nw / 2, y, { size: 30, color: CREAM, sw: 6, stroke: '#1a0d06' });
      // tiny pointer
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(P.x - 9, y + 22); ctx.lineTo(P.x + 9, y + 22); ctx.lineTo(P.x, y + 32); ctx.closePath(); ctx.fill();
    }
    {
      const nk = this.neko, d = Math.hypot(nk.x - P.x, nk.y - P.y);
      if (this.near !== 'neko') nk.drawTag(ctx, (this.hover && this.hover.neko) ? 1 : clamp((300 - d) / 80, 0.45, 1));
    }
    for (const n of this.npcs) {
      if (n.bubble) continue;
      const d = Math.hypot(n.x - P.x, n.y - P.y);
      const hov = this.hover && this.hover.npc === n;
      const a = hov ? 1 : clamp((190 - d) / 60, 0, 1);
      if (a <= 0.02) continue;
      text(ctx, n.hero.name, n.x, n.y - HERO_H - 20 - n.hop, { size: 22, font: 'body', weight: 800, color: '#f6ead0', sw: 5, stroke: '#1a0d06', alpha: a });
    }
  }
  renderNums(ctx) {
    for (const e of this.expPops) {
      const k = e.t / 1.1, s = e.t < 0.1 ? 0.7 + e.t * 3 : 1;
      const al = 1 - Math.max(0, k - 0.6) / 0.4;
      text(ctx, '+1 EXP', e.x, e.y, { size: 24 * s, color: '#b8f07a', stroke: '#14280a', sw: 5, alpha: al });
      if (e.name) text(ctx, e.name, e.x, e.y - 22 * s, { size: 17 * s, font: 'body', weight: 800, color: '#f6ead0', stroke: '#14280a', sw: 4, alpha: al });
    }
    for (const n of this.nums) {
      const k = n.t / 0.95, s = n.t < 0.12 ? 1 + (1 - n.t / 0.12) * 0.6 : 1;
      const size = (n.crit ? 46 : 34) * (n.big ? 1 : 0.75) * s;
      text(ctx, String(n.v), n.x, n.y, { size, color: n.col, sw: 6, stroke: '#1a0d06', alpha: 1 - Math.max(0, k - 0.6) / 0.4 });
      if (n.crit && n.big) text(ctx, 'CRIT!', n.x, n.y - size * 0.8, { size: 22, color: '#ff8a3a', sw: 5, stroke: '#1a0d06', alpha: 1 - k });
    }
  }
  renderTopBar(ctx) {
    const t = this.t, g = this.game;
    profileCard(ctx, this.profile, 24, 20, { w: 580, t, bake: true, flash: Math.min(1, this.cardFlash) * (0.6 + Math.sin(t * 10) * 0.4), goldFlash: Math.min(1, this.goldFlash) * (0.6 + Math.sin(t * 8) * 0.4) });
    this.renderHeroStrip(ctx, 24, 182, 580);
    // time of day + feathers (top right)
    const tod = this.tod, x = W - 30;
    const nx = nextPhase(), label = `${TIME_TH[timeOfDay()]} · ${TIME_TH[nx.name]}ใน ${fmtClock(nx.ms)}`, fe = String(g.save.feathers || 0);
    const wt = timeOfDay();   // the pill follows the world clock (bright camps too)
    bake(ctx, 'hubClock', label + '|' + fe + '|' + wt, x - 700, 20, 700, 76, (ctx) => {   // (baked: it changes once a second)
      const lw = measure(ctx, label, 28, 'body', 800), fw = measure(ctx, fe, 32, 'display');
      const pw = 84 + lw + 40 + 46 + fw + 30;
      ctx.fillStyle = 'rgba(16,8,6,0.72)'; roundRect(ctx, x - pw, 26, pw, 64, 32); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,210,140,0.5)'; ctx.stroke();
      icon(ctx, wt === 'night' ? 'icons/time_night' : wt === 'dusk' ? 'icons/time_dusk' : 'icons/time_day', x - pw + 38, 58, 50, wt === 'night' ? 'eye' : 'sun', '#ffe08a');
      text(ctx, label, x - pw + 74, 58, { size: 28, font: 'body', weight: 800, color: CREAM, sw: 0, align: 'left' });
      ctx.fillStyle = 'rgba(255,210,140,0.35)'; ctx.fillRect(x - fw - 92, 38, 2, 40);
      icon(ctx, 'icons/feather', x - fw - 58, 58, 40, 'feather', '#ffe08a');
      text(ctx, fe, x - fw - 30, 58, { size: 32, color: '#ffe08a', sw: 5, align: 'left' });
    });
    // camp UI v2: icon cluster (Market / Options, Mailbox / Daily / Battle Pass) instead of the Camp Theme / Market / BP pills
    drawTopIcons(ctx, this);
  }
  /** V3: stamina pill (+ countdown) and the played hero's level / EXP / unspent AP under the profile card. */
  renderHeroStrip(ctx, x, y, w) {
    const p = this.profile, st = tickStamina(p), t = this.t;
    const sx = x + (this.lockShake > 0 ? Math.sin(t * 60) * 8 * this.lockShake : 0);
    const BW = 286;   // the bars share their rows with the Star Score / World Boss chips (STAR_CHIP / WB_CHIP), so the "+1 in" countdown sits on the bar
    const at = tickAt(p);
    const sTxt = st.cur < st.max ? `+1 in ${fmtCountdown(staminaNextMs(p))}` : '', aTxt = at.cur < at.max ? `+1 in ${fmtCountdown(atNextMs(p))}` : '';
    const bars = (ctx) => {
      staminaBar(ctx, st.cur, STAMINA_MAX, sx, y, BW);
      if (sTxt) text(ctx, sTxt, sx + 132, y + 24, { size: 17, font: 'body', weight: 800, color: st.cur <= 0 ? '#ffb09a' : '#ffffff', stroke: '#120a08', sw: 4 });
      // camp UI v2.1 (user 2026-10-19): no "Stamina full" text - a full bar speaks for itself
      // ATpower (PvP energy, red) right below the Stamina bar + the Star Score chip (click -> PVP Arena)
      atBar(ctx, at.cur, AT_MAX, x, y + 56, BW);
      if (aTxt) text(ctx, aTxt, x + 132, y + 80, { size: 17, font: 'body', weight: 800, color: at.cur <= 0 ? '#ffb09a' : '#ffffff', stroke: '#120a08', sw: 4 });
    };
    if (sx !== x) bars(ctx);   // shaking (locked): live
    else bake(ctx, 'hubBars', [st.cur, at.cur, sTxt, aTxt].join('|'), x - 30, y - 10, BW + 60, 110, bars);
    const ps = onlineState.pvp && onlineState.user ? onlineState.pvp.score : null;
    starScoreChip(ctx, ps, STAR_CHIP.x, STAR_CHIP.y, STAR_CHIP.w, { h: STAR_CHIP.h, hot: this.hoverStar });
    if (this.hoverStar) text(ctx, ps == null ? 'PVP Arena (log in to get a Star Score)' : 'Open the PVP Arena', STAR_CHIP.x + STAR_CHIP.w + 12, STAR_CHIP.y + STAR_CHIP.h / 2 + 1, { size: 19, font: 'body', weight: 800, color: '#ffe8a0', stroke: '#120a08', sw: 4, align: 'left' });
    // WORLD BOSS chip (user 2026-10-21): live HP ring + tickets; Y / click -> the World Boss lobby
    const wbi = badgeInfo(), wbLocked = !wbUnlocked(p);
    worldBossChip(ctx, wbi, WB_CHIP.x, WB_CHIP.y, WB_CHIP.w, { h: WB_CHIP.h, hot: this.hoverWb, t, locked: wbLocked });
    drawKeys(ctx, ['Y'], WB_CHIP.x + WB_CHIP.w - 8, WB_CHIP.y - 6, 17);
    if (this.hoverWb) text(ctx, wbLocked ? 'World Boss: clear Chapter 1 stage 8 to unlock' : wbi ? `World Boss Lv ${wbi.level} - ${Math.round(wbi.frac * 100)}% HP - ${wbi.tickets} Hunt Ticket${wbi.tickets === 1 ? '' : 's'}` : 'World Boss (log in to hunt)', WB_CHIP.x + WB_CHIP.w + 12, WB_CHIP.y + WB_CHIP.h / 2 + 1, { size: 19, font: 'body', weight: 800, color: '#ffd0d4', stroke: '#120a08', sw: 4, align: 'left' });
    const bl = boostList(p.nextRun || {});
    if (bl.length) {
      const by = y + 132;   // (under the Stamina / ATpower rows)
      text(ctx, 'Next adventure:', x + 6, by, { size: 20, font: 'body', weight: 800, color: '#b8f07a', stroke: '#120a08', sw: 4, align: 'left' });
      boostIcons(ctx, bl, x + 176, by, 34, { t });
    }
    const pb = premiumBuffIcons(p);   // Jinli's buff: an icon like a used elixir, with its time left
    if (pb.length) {
      const by = y + 132 + (bl.length ? 50 : 0);
      text(ctx, 'Premium buff:', x + 6, by, { size: 20, font: 'body', weight: 800, color: '#ffe27a', stroke: '#120a08', sw: 4, align: 'left' });
      boostIcons(ctx, pb, x + 176, by, 34, { t });
      text(ctx, fmtCountdown(buffLeftMs(p)), x + 176 + 34 + 18, by, { size: 18, font: 'body', weight: 800, color: '#ffffff', stroke: '#120a08', sw: 4, align: 'left' });
    }
    void w;
  }
  renderBar(ctx) {
    const t = this.t, L = this.barLayout();
    ctx.fillStyle = 'rgba(8,4,6,0.55)'; ctx.fillRect(0, BAR_Y - 56, W, H - BAR_Y + 56);
    BAR.forEach((b, i) => {
      const r = L[i], sel = i === this.barSel, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      ctx.save(); ctx.translate(cx, cy);
      const s = sel ? 1.05 + Math.sin(t * 6) * 0.012 : 1;
      ctx.scale(s, s);
      if (b.big) {
        const locked = false;   // always opens the War Map (no Stamina: fights are refused there, user 2026-11-01)
        if (locked) {
          if (this.lockShake > 0) ctx.translate(Math.sin(t * 60) * 10 * this.lockShake, 0);
          button(ctx, '', 0, 0, r.w, r.h, { selected: false, color: '#4a4a52', size: 40 });
          text(ctx, 'NO STAMINA', 0, -14, { size: 30, color: '#d8d0c8', stroke: '#1a1418', sw: 5 });
          text(ctx, `+1 in ${fmtCountdown(staminaNextMs(this.profile))}`, 0, 22, { size: 23, font: 'body', weight: 800, color: '#bfefff', stroke: '#1a1418', sw: 4 });
        } else {
          const pulse = 1 + Math.sin(t * 4) * 0.025;
          ctx.scale(pulse, pulse);
          glow(ctx, 0, 0, 260, '#ffb84a', sel ? 0.3 : 0.16);
          if (assets.has('ui/go_btn')) {   // (user 2026-11-04: "เปลี่ยนปุ่ม adventure ตรงกลางใหม่ ให้เป็นแนวจีนๆแล้ว ... GO! GO!") art assets/src/ui_plaque/go_btn.txt
            drawSprite(ctx, 'ui/go_btn', 0, 0, { h: r.h, ay: 0.5, raw: true });
            text(ctx, b.label, 0, r.h * 0.093, { size: 58, color: '#ffe89a', stroke: '#4a0c08', sw: 9 });
          } else button(ctx, b.label, 0, 0, r.w, r.h, { selected: true, color: '#b02a20', size: 40 });
        }
      } else {
        if (sel) glow(ctx, 0, 0, 170, '#ffb84a', 0.28);
        panel(ctx, -r.w / 2, -r.h / 2, r.w, r.h, sel ? 'wood' : 'dark', { seed: 70 + i });
        const hid = b.art || (b.hubIcon && hubIcon(b.hubIcon));   // V6 medallion art (data/hub_icons.js) / camp UI v2 art, glyph fallback
        const art = !!(hid && assets.has(hid));
        if (art) icon(ctx, hid, 0, -14, 50);   // icon on top, the name under it: the names were squeezed beside the icon (user 2026-11-04)
        else if (b.glyph === 'coin') goldCoin(ctx, 0, -14, 14);
        else glyph(ctx, b.glyph, 0, -14, 28, sel ? '#ffd23f' : '#e6cf96');
        cream(ctx, b.label, 0, 26, 22, { maxWidth: r.w - 10, alpha: sel ? 1 : 0.85 });
        if (b.id === 'heroes' && heroData(this.profile, this.player.heroId).ap > 0) {
          ctx.fillStyle = '#c2361c'; ctx.beginPath(); ctx.arc(r.w / 2 - 10, -r.h / 2 + 8, 13, 0, Math.PI * 2); ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
          text(ctx, '!', r.w / 2 - 10, -r.h / 2 + 9, { size: 18, color: '#fff', sw: 0 });
        }
        if (b.id === 'myteam' && newHeroCount(this.profile) > 0) {   // new heroes (Chapter 1 stage 3 reward...) waiting on the army page
          ctx.fillStyle = '#c2361c'; ctx.beginPath(); ctx.arc(r.w / 2 - 10, -r.h / 2 + 8, 13 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2); ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
          text(ctx, '!', r.w / 2 - 10, -r.h / 2 + 9, { size: 18, color: '#fff', sw: 0 });
          text(ctx, `ขุนพลใหม่ ${newHeroCount(this.profile)} ตัว`, 0, r.h / 2 + 14, { size: 16, color: '#ffe08a', stroke: '#2a1408', sw: 4, weight: 900 });
        }
        if (b.id === 'huntbook') newDot(ctx, r.w / 2 - 14, -r.h / 2 + 2, hbOf(this.profile).fresh, t, 14);   // new parts / relics in the book
        if (b.id === 'crates') newDot(ctx, r.w / 2 - 30, -r.h / 2 + 2, newCount(this.profile), t, 14);   // NEW items in the bag
        if (b.id === 'quests') newDot(ctx, r.w / 2 - 14, -r.h / 2 + 2, questsReady(this.profile), t, 14);   // objectives ready to act on
      }
      ctx.restore();
      drawKeys(ctx, [b.key], r.x - 4, r.y - 2, 19);
    });
  }
  renderToasts(ctx) {
    this.toasts.forEach((ts, i) => {
      if (ts.t < 0) return;
      const k = easeOutBack(clamp(ts.t / 0.4, 0, 1)), out = clamp((ts.dur - ts.t) / 0.35, 0, 1);
      const w = 620, h = 104, x = W / 2 - w / 2, y = 24 + i * 116 - (1 - k) * 140;
      ctx.save(); ctx.globalAlpha = out;
      glow(ctx, W / 2, y + h / 2, 380, ts.color, 0.25);
      panel(ctx, x, y, w, h, 'wood', { seed: 90 + i });
      if (ts.kind === 'level') rankBadge(ctx, ts.level || 1, x + 62, y + h / 2, 74, { glow: true });
      else if (ts.kind === 'herolevel') { glow(ctx, x + 62, y + h / 2, 70, '#ffd23f', 0.4); levelPill(ctx, ts.level || 1, x + 62, y + h / 2, 26); }
      else if (ts.kind === 'stamina') staminaBolt(ctx, x + 62, y + h / 2, 30);
      else if (ts.kind === 'gold') goldCoin(ctx, x + 62, y + h / 2, 30, { glow: 0.4 });
      else if (ts.kind === 'pvp') icon(ctx, 'icons/hub/pvp_v1', x + 62, y + h / 2, 76, 'sword', ts.color);
      else if (ts.kind === 'bp' || ts.kind === 'lock') icon(ctx, ts.kind === 'bp' ? 'icons/bp_level' : 'icons/hero_lock', x + 62, y + h / 2, 72, 'star', ts.color);
      else if (ts.kind === 'theme') { const sw = this.theme.swatch || ['#6ac04a', '#ffe27a']; for (let k = 0; k < 2; k++) { ctx.beginPath(); ctx.arc(x + 50 + k * 24, y + h / 2, 22, 0, Math.PI * 2); ctx.fillStyle = sw[k]; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); } }
      else icon(ctx, ts.kind === 'trophy' ? 'icons/trophy' : 'icons/exp_star', x + 62, y + h / 2, 66, 'star', ts.color);
      chunky(ctx, ts.title, x + 116, y + 40, 44, { align: 'left', gradient: ['#fffbe0', ts.color], maxWidth: w - 140 });
      text(ctx, ts.sub, x + 118, y + 80, { size: 23, font: 'body', weight: 800, color: '#f6ead0', stroke: '#1a0d06', sw: 4, align: 'left', maxWidth: w - 140 });
      ctx.restore();
    });
  }
}

function staminaBolt(ctx, x, y, s) {
  if (assets.has('icons/hub/stamina_v1')) { glow(ctx, x, y, s * 2.2, '#ffd23f', 0.4); icon(ctx, 'icons/hub/stamina_v1', x, y, s * 2.4); return; }   // camp UI v2
  glow(ctx, x, y, s * 2.2, '#7fe8ff', 0.4);
  ctx.beginPath(); ctx.moveTo(x + s * 0.3, y - s); ctx.lineTo(x - s * 0.6, y + s * 0.15); ctx.lineTo(x - s * 0.05, y + s * 0.15);
  ctx.lineTo(x - s * 0.35, y + s); ctx.lineTo(x + s * 0.6, y - s * 0.2); ctx.lineTo(x + s * 0.05, y - s * 0.2); ctx.closePath();
  ctx.fillStyle = '#7fe8ff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#0a2a3a'; ctx.stroke();
}
function fmt(sec) { const s = Math.round(sec || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
