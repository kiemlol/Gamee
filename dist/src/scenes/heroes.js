// HEROES (the camp tent, GDD_V3 §4/§7/§8): roster of every hero (10 with Sora; rows shrink to fit) with their levels; the selected hero shown big and
// animated with level + EXP bar, AP allocation (+ STR / AGI / INT / LUK, Confirm / Reset), SK, the derived stat sheet
// (stats.js computeStats: HP ATK M.ATK DEF M.DEF SPD ASPD LUCKY LDS CRIT), 6 equipment slots + the pet slot (picker
// popups) and "Set as my hero". Mouse (hover + click), keyboard (arrows / WASD, Enter, Esc, Q / E = prev / next hero)
// and gamepad (stick / D-pad, A, B, LB / RB). params {back: 'hub', hero, pick: 'pet'|slot (open that picker)}
// V4: pets have copies (profile.pets): the pet picker shows "x2 (1 free)" + who wears them; picking a pet with no free
// copy moves it from another hero (message), pets not owned point to Neko's shop.
// SKILLS tab (STATS / SKILLS tabs above the sheet; Tab key / pad Y toggles): the hero's Attack / Skill / Ultimate / Passive
// cards (scenes/heroes_skills.js) -> click / confirm opens the skill DETAIL panel (numbers, live preview, next-level preview,
// UPGRADE = game/skills.js upgradeSkill, locked "Coming soon" while data/skills.js SKILL_UPGRADES_ENABLED is false).
// Detail: left / right / Q / E = previous / next skill, confirm = upgrade, Esc / B closes the panel first.
// params.tab 'skills' | 'skills:<basic|skill|ult|trait>' opens the tab (and that skill's detail).
import { heroDrawScale, HEROES as HERO_DEFS } from '../data/heroes.js';
import { HEROES as HERO_DB } from '../data/heroes_db.js';
import { DB_ROW } from '../mtw/db_battle.js';
// the HUNT GEAR (user 2026-10-29: "หน้าสวมใส่ไอเทมของตัวละครบัค", "ไม่เห็นอุปกรณ์สวมใส่ใดๆ"): the Yellow Turban Set / Lv 1 basic pieces
// the adventurer owns are worn from this page too (game/hunt_equip.js; the old gear is out of the game)
import { huntPiece, huntWorn, wearHunt, takeOffHunt, canWearHunt, huntCopies, moveHunt, wornOpts, freeOptsOf, huntGlows } from '../game/hunt_equip.js';
import { optionText, gearLine } from '../data/items.js';   // Blacksmith random options of hunt copies
import { YT_GEAR, YT_BASIC, statLine, ytIcon } from '../data/yt_items.js';
import { EX_GEAR } from '../data/exp_items.js';
import { relicSkillOf } from '../data/relic_skills.js';   // a worn relic's boss skill (2026-11-07)   // Explore dungeon gear in the wear list
const huntTile = (id) => (id ? { id, icon: ytIcon(id) } : null);
/** The Thai name of a general (user 2026-10-29: "ให้ใส่ชื่อภาษาไทยใต้ชื่อภาษาอังกฤษด้วย ในหน้า heroes"): hero.th, else its database row. */
const thaiName = (id) => { const h = HERO_DEFS[id], row = DB_ROW[id] && HERO_DB[DB_ROW[id]]; const th = (h && h.th) || (row && row.Name) || ''; return th && th !== (h && h.name) ? th : ''; };
import { cloudOn } from '../game/cloud_save.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, drawShadow, panel, glow, vignette, roundRect, measure, rgba, wrapText } from '../core/render.js';
import { Particles } from '../core/particles.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { animFrame, drawAnim, actionU } from '../core/anim.js';
import { drawActor } from '../core/rig.js';
import {
  activeProfile, loadProfiles, heroList, updateProfile, heroData, heroBuild, heroExpProgress, spendAP, PRIMARIES, EQUIP_SLOTS, HERO_MAX_LEVEL,
  heroUnlocked, dismissHero, battleSheet, heroCopyCount, heroCopies, switchHeroCopy } from '../game/profile.js';
import { isExploreHero, exploreHint, exploreTag, exploreLockBadge, unlockHint } from './explore_lock.js';   // V8 Explore heroes
import { icon as iconImg } from './screens_ui.js';
import { canHeroEquip, equipItem, unequipSlot, setPet, itemByUid, equippedMap, inventoryOf, petCount, petFree, petUsers, isNew, SeenDwell } from '../game/inventory.js';
import { computeStats, shrineBonus } from '../game/stats.js';
import { GRACE } from '../data/config.js';
import { SLOT_NAMES, RARITY_ORDER, gearClasses, gearClassText, gearLevel, CLASS_NAMES } from '../data/items.js';
import { PETS, PET_ORDER } from '../data/pets.js';
import { drawPet } from '../game/pet.js';
import { drawPip } from '../game/companion.js';
import { drawKuri } from '../game/abilities_barley.js';
import { drawTofu } from '../game/abilities_nils.js';
import { drawPup, pupFor, PUP_NAMES } from '../game/abilities_merchant_job.js';   // MAIN JOB MERCHANT chihuahua
import { looksOf, lookOf, setLook, nextLook, currentLook } from '../game/looks.js';   // main-job looks (Swordman boy / girl)
import { isAway } from '../game/expedition.js';
import { isJobHero } from '../data/jobs.js';   // main jobs can never be dismissed
import { classBadge, classIcon } from './hero_class.js';
import { screenBg, chunky, cream, ink, spotlight, glyph, hintRow, anyTok, Pointer, Motes, INK, INK_SOFT, CREAM } from './screens_ui.js';
import { heroInfo, heroHead, levelPill, expBar, sectionRule, itemTile, wordsOf, newDot } from './hub_ui.js';
import { SHEET, better, itemCard, petLines, navSpatial, bumpers, padFace, backButton, pillButton, wheel } from './hub_items.js';
import { TABS, TAB_ORDER, skillRects, detailRects, DET, renderTabs, renderSkillsTab, renderDetail, U, itemSkillsOf } from './heroes_skills.js';
// MyTeam Warlords stat page (design 4, user 2026-10-23): 8 base stats + combat stats (src/mtw/stats.js), traits, gear tab
import { sheetRow, sheetStats, heroTraits, spendStats, traitInfo, petOf, rerollTrait, traitRerollPrice, BASE as BASE8 } from '../mtw/hero_sheet.js';
import { isThai } from '../core/i18n.js';
import { upgradeMsgTh } from '../i18n/th_skills.js';   // Thai mode: Skills tab toasts (U() = Skills tab UI text)
import { heroSkills, SKILL_SLOTS } from '../data/skills.js';
import { upgradeSkill } from '../game/skills.js';
import { T as descT } from './codex_text.js';   // descriptions: Thai in Thai mode (labels stay English)
import { ScrollView } from './scroll_view.js';   // big rosters scroll (user 2026-10-21)

const ROSTER = { x: 34, y: 150, w: 360, row: 93 };
// Roster viewport (user 2026-10-21: 50+ heroes no longer fit): the 2-column roster keeps readable rows (>= ROW_MIN) and
// scrolls inside this view (wheel, drag, scrollbar, keyboard / pad focus follows); cards are clipped + hit-tested to it.
const RVIEW = { x: ROSTER.x - 4, y: ROSTER.y - 4, w: ROSTER.w + 8, h: 868 };
const ROW_MIN = 62, BAR_W = 10;
const R = { x: 1004, y: 146, w: 884, h: 858 };
const CX = 700, FEET = 712;
const BACK = { x: 1846, y: 70, r: 40 };
const LOOK_BTN = { x: 412, y: 640, w: 170, h: 56 };
const COPY_BTN = { x: 412, y: 704, w: 170, h: 56 };   // hero copies: switch which copy is in use (game/profile.js switchHeroCopy)
const DISMISS_BTN = { x: 1004 + 884 / 2 - 190, y: 146 + 858 - 118, w: 380, h: 78 };   // ไล่ออกจากทัพ (bottom of the อุปกรณ์ tab, R)
const PRIM = [
  ['str', 'STR', 'ATK +3  HP +5  DEF +1  M.DEF +1', '#d8402e'],
  ['agi', 'AGI', 'SPD +5  ·  every 10 AGI: ASPD -0.05s', '#2f9a3c'],
  ['int', 'INT', 'M.ATK +5  M.DEF +2  SPD +1', '#2a6ad0'],
  ['luk', 'LUK', 'LUCKY +1  ·  LDS +0.05 (1 LDS = +1 party slot)', '#b8860b'],
];
const TILE = 92, TGAP = 24;
// MyTeam Warlords 8 base stats (Thai name, what +1 gives - docs/STATS.md, colour) and the combat stat tiles
const STAT8 = {
  HP: ['พลังชีวิต', 'MaxHP +10  Armor +0.2', '#d8402e'], STR: ['พลังกาย', 'Damage +5  Hit +0.2  Counter +0.1', '#e07a1a'],
  DEF: ['ป้องกัน', 'Armor +1  M.Def +0.1  Block +0.2', '#3a6ad0'], AGI: ['ว่องไว', 'Flee +3  ASPD +0.02  Speed +0.3', '#2f9a3c'],
  DEX: ['แม่นยำ', 'Damage +3  M.Dmg +3  Hit +3  Spell +0.1', '#b8860b'], INT: ['ปัญญา', 'M.Dmg +5  Speed +0.1  Spell +0.2', '#7a4ad0'],
  LUK: ['โชค', 'Critical +0.2  Flee +0.5  Hit +0.5  Lucky +0.2', '#d0508a'], SPD: ['ความเร็ว', 'Counter +0.2  ASPD +0.01  Speed +0.2', '#1e8cb0'],
};
const COMBAT8 = [['MaxHP', 'MaxHP'], ['Damage', 'Damage'], ['M.Dmg', 'M.Dmg'], ['Armor', 'Armor'], ['M.Def', 'M.Def'], ['Hit', 'Hit'], ['Flee', 'Flee'],
  ['Critical', 'Critical%'], ['Lucky', 'Lucky%'], ['Block', 'Block%'], ['Counter', 'Counter%'], ['ASPD', 'ASPD'], ['Speed', 'Speed'], ['Spell', 'Spell']];
const S8 = { col: [24, 452], y0: 104, row: 62, w: 408 };   // base stat grid inside R: 2 columns x 4 rows
const blank8 = () => Object.fromEntries(BASE8.map((k) => [k, 0]));
// whole numbers, the fraction cut off (user 2026-10-25: "ทุกอย่างไม่ต้องมีเศษ ยกเว้น aspd spell"); ASPD / Spell keep 2 decimals
const fmt8 = (v, k) => (k === 'ASPD' || k === 'Spell' ? (Math.round(v * 100) / 100).toString() : String(Math.floor(v + 1e-6)));
const PICK = { x: 250, y: 190, w: 1420, h: 740, cols: 6, ts: 100, gap: 16, rows: 4 };
const PET_COLS = 6, PET_ROWS = 2, PET_PER_PAGE = PET_COLS * PET_ROWS;

/** Does the general wear an OLD gear piece in this slot? */
const h0Old = (p, id, slot) => { const h = p && p.heroes && p.heroes[id]; return !!(h && h.equip && h.equip[slot]); };

export default class HeroesScene {
  constructor(game) {
    this.game = game; this.t = 0; this.left = false; this.focus = 0; this.pick = null; this.msg = null;
    this.ptr = new Pointer(); this.parts = new Particles(); this.bump = {};
    this.motes = new Motes(30, { colors: ['#ffd890', '#ffb060', '#fff1c0'], size: 0.8 });
    this.pend = { str: 0, agi: 0, int: 0, luk: 0 }; this.heroT = 0; this.prevHero = null; this.dir = 1; this.pose = 0; this.flashT = 0;
    this.tab = 'stats'; this.det = null; this.prevParts = new Particles();   // Skills tab + skill detail (live preview particles)
    this.pend8 = blank8();   // MyTeam Warlords: unconfirmed points on the 8 base stats
  }
  /** MyTeam Warlords: this hero uses the new 8-stat sheet (it has a HeroID.xlsx row). */
  newSheet(id = this.heroId()) { return !!sheetRow(id); }
  enter(params = {}) {
    const g = this.game;
    loadProfiles(g);
    this.p = activeProfile(g);
    if (!this.p) { this.redirect = true; return; }
    g.audio.music('calm');
    this.back = params.back || 'hub';
    this.setupRoster(params.hero && heroUnlocked(this.p, params.hero) ? params.hero : this.p.heroId);
    const tp = String(params.tab || '');
    if (tp.startsWith('skills')) this.tab = 'skills';
    else if (TAB_ORDER.includes(tp)) this.tab = tp;
    this.buildUi();
    this.focus = this.ui.findIndex((u) => u.id === 'roster' && u.i === this.sel);
    this.revealSel(true);
    this.wheel = wheel();
    if (tp.startsWith('skills:')) { const i = SKILL_SLOTS.indexOf(tp.slice(7)); if (i >= 0) { this.openDetail(i); this.det.t = 1; } }
    if (params.pick && (params.pick === 'pet' || EQUIP_SLOTS.includes(params.pick))) { this.openPick(params.pick); this.pick.t = 1; }
  }
  /** The owned roster (V8.1: only heroes this adventurer owns), its layout / scroll view, selecting `startId`. */
  setupRoster(startId) {
    this.heroes = heroList().filter((id) => heroUnlocked(this.p, id));
    this.sel = Math.max(0, this.heroes.indexOf(startId));
    this.rowH = Math.min(ROSTER.row, Math.floor(864 / Math.max(1, this.heroes.length)));
    // V8: with the 18 Explore heroes the roster is a 2-column grid of compact cells (navSpatial handles the grid)
    this.rosterCols = this.heroes.length > 18 ? 2 : 1;
    if (this.rosterCols > 1) this.rowH = Math.max(ROW_MIN, Math.min(ROSTER.row, Math.floor(864 / Math.ceil(this.heroes.length / 2))));
    this.rosterScroll = Math.ceil(this.heroes.length / this.rosterCols) * this.rowH > 864;   // too many to fit: scroll
    this.sv = new ScrollView(RVIEW, { step: this.rowH, barX: ROSTER.x + ROSTER.w - BAR_W, barW: BAR_W });
  }
  exit() { if (this.wheel) this.wheel.destroy(); }
  heroId() { return this.heroes[this.sel]; }
  say(s, color = '#ffe08a') { this.msg = { s, t: 2.6, color }; }

  buildUi() {
    const ui = [];
    const rh = this.rowH || ROSTER.row;
    const rc = this.rosterCols || 1, rw = ROSTER.w - (this.rosterScroll ? BAR_W + 6 : 0), cw = (rw - (rc - 1) * 8) / rc;   // V8: 2 columns for a big roster (+ room for the scrollbar)
    this.heroes.forEach((id, i) => ui.push({ id: 'roster', i, base: rc > 1 ? { x: ROSTER.x + (i % rc) * (cw + 8), y: ROSTER.y + Math.floor(i / rc) * rh, w: cw, h: rh - 6 } : { x: ROSTER.x, y: ROSTER.y + i * rh, w: rw, h: rh - 8 } }));
    for (const k of TAB_ORDER) ui.push({ id: 'tab', k, r: TABS[k] });
    if (this.tab === 'skills') {
      skillRects(R, itemSkillsOf(this.p, this.heroId()).length).slice(0, 4).forEach((rc, i) => {
        ui.push({ id: 'skill', i, r: rc.card });
        if (SKILL_SLOTS[i] !== 'trait') ui.push({ id: 'skup', i, r: rc.up });
      });
    } else if (this.tab === 'trait') {
      // each rolled trait has its re-roll button (a pet card has none); the first press only asks, the second pays
      const tr = heroTraits(this.p, this.heroId());
      if (tr && !this.locked(this.heroId())) (tr.pet ? [0, 1] : [0, 1, 2]).forEach((slot) => ui.push({ id: 'retrait', slot, r: { x: R.x + R.w - 30 - 250, y: R.y + 84 + slot * 250 + 12, w: 238, h: 71 } }));
    } else if (this.tab === 'gear') {
      EQUIP_SLOTS.concat(['pet']).forEach((s, i) => ui.push({ id: 'slot', s, r: { x: R.x + 34 + i * (TILE + TGAP), y: R.y + 120, w: TILE, h: TILE } }));
      if (this.canDismiss(this.heroId())) ui.push({ id: 'dismiss', r: DISMISS_BTN });   // ไล่ออกจากทัพ (dismissHero)
    } else if (this.newSheet()) {   // MyTeam Warlords 8-stat sheet
      BASE8.forEach((k, i) => {
        const x = R.x + S8.col[i % 2], y = R.y + S8.y0 + Math.floor(i / 2) * S8.row;
        ui.push({ id: 'minus', k, r: { x: x + S8.w - 104, y: y - 22, w: 46, h: 44 } });
        ui.push({ id: 'plus', k, r: { x: x + S8.w - 52, y: y - 22, w: 46, h: 44 } });
      });
      ui.push({ id: 'reset', r: { x: R.x + 470, y: R.y + 352, w: 170, h: 50 } });
      ui.push({ id: 'confirm', r: { x: R.x + 652, y: R.y + 352, w: 196, h: 50 } });
      EQUIP_SLOTS.concat(['pet']).forEach((s, i) => ui.push({ id: 'slot', s, r: { x: R.x + 34 + i * (TILE + TGAP), y: R.y + 690, w: TILE, h: TILE } }));
    } else {
      PRIM.forEach(([k], i) => {
        const y = R.y + 112 + i * 66;
        ui.push({ id: 'minus', k, r: { x: R.x + 690, y: y - 24, w: 50, h: 48 } });
        ui.push({ id: 'plus', k, r: { x: R.x + 752, y: y - 24, w: 50, h: 48 } });
      });
      ui.push({ id: 'reset', r: { x: R.x + 470, y: R.y + 368, w: 170, h: 54 } });
      ui.push({ id: 'confirm', r: { x: R.x + 652, y: R.y + 368, w: 196, h: 54 } });
      EQUIP_SLOTS.concat(['pet']).forEach((s, i) => ui.push({ id: 'slot', s, r: { x: R.x + 34 + i * (TILE + TGAP), y: R.y + 690, w: TILE, h: TILE } }));
    }
    ui.push({ id: 'sethero', r: { x: CX - 190, y: 880, w: 380, h: 74 } });
    ui.push({ id: 'back', r: { x: BACK.x - BACK.r, y: BACK.y - BACK.r, w: BACK.r * 2, h: BACK.r * 2 } });
    ui.push({ id: 'rename', r: { x: 34, y: 34, w: 300, h: 58 } });
    // (the main-job LOOK button - the boy / girl switch - is gone, user 2026-11-06: "ใครให้เอาระบบเปลี่ยนตัวชายหญิงตรงอาชีพหลักมาใส่ เอาออก";
    // the look is picked once with the job: the tutorial / Pip's Change Job)
    // (the 'ตัวที่ 1 / 2' copy switch is gone, user 2026-11-01: every copy is its own general in the list - game/hero_copies.js)
    this.ui = ui;
    if (this.focus != null && this.focus >= ui.length) this.focus = ui.length - 1;
    if (this.sv) { let b = 0; for (const u of ui) if (u.id === 'roster') b = Math.max(b, u.base.y + u.base.h); this.sv.setContent(b + 4 - RVIEW.y); }
    this.layoutRoster();
  }
  /** Roster cards at the current scroll: u.r = the whole card on screen (drawing, pad navigation), u.hit = its visible part
   *  inside the roster view (null when scrolled out: never hovered / clicked). */
  layoutRoster() {
    const sy = this.sv ? Math.round(this.sv.sy) : 0;
    for (const u of this.ui) if (u.id === 'roster') { u.r = { x: u.base.x, y: u.base.y - sy, w: u.base.w, h: u.base.h }; u.hit = this.sv ? this.sv.vis(u.r) : u.r; }
  }
  /** Keep the selected hero's card in view (keyboard / pad / Q E / opening the screen). */
  revealSel(now = false) {
    const u = this.ui && this.ui.find((x) => x.id === 'roster' && x.i === this.sel);
    if (u && this.sv) { this.sv.reveal(u.base.y - RVIEW.y - 4, u.base.y + u.base.h - RVIEW.y + 4, now); this.layoutRoster(); }
  }
  /** STATS / SKILLS tab switch (keeps the focus on the tab, or on the first skill card when switched by key). */
  setTab(k, viaKey = false) {
    if (k === this.tab) return;
    if (k !== 'stats' && (this.pendTotal() || this.pend8Total())) { this.pend = { str: 0, agi: 0, int: 0, luk: 0 }; this.pend8 = blank8(); this.say('Unconfirmed AP were put back.', '#ffb0a0'); }
    const cur = this.ui[this.focus];
    this.tab = k; this.buildUi();
    let f = -1;
    if (cur && cur.id === 'roster') f = this.ui.findIndex((u) => u.id === 'roster' && u.i === cur.i);
    else if (viaKey && k === 'skills') f = this.ui.findIndex((u) => u.id === 'skill');
    if (f < 0) f = this.ui.findIndex((u) => u.id === 'tab' && u.k === k);
    this.focus = f;
    this.game.audio.sfx('ui_card');
  }
  modal() { return !!(this.pick || this.det); }
  /** Skill detail panel of skill index i (0 basic, 1 skill, 2 ult, 3 trait). */
  openDetail(i) {
    const n = heroSkills(this.heroId()).length;
    if (!n) return;
    this.det = { i: ((i % n) + n) % n, t: 0, pt: 0, shake: 0, focusUp: false };
    this.prevParts.clear(); this._prevMem = null;
    this.game.audio.sfx('ui_card');
  }
  stepDetail(d) {
    const n = heroSkills(this.heroId()).length;
    this.det.i = (this.det.i + d + n) % n; this.det.pt = 0; this.prevParts.clear(); this._prevMem = null;
    this.game.audio.sfx('ui_move');
  }
  /** UPGRADE (skill card button or detail panel). Locked / not affordable -> shake + reason. */
  tryUpgrade(i) {
    const g = this.game, id = this.heroId(), sk = heroSkills(id)[i];
    if (!sk) return;
    const r = upgradeSkill(g, this.p, id, sk.slot);
    if (!r.ok) {
      g.audio.sfx('ui_back'); this.lockShake = 0.4; if (this.det) this.det.shake = 0.4;
      if (r.why === 'disabled') this.say(U('Skill upgrades are coming soon!'), '#e0b0ff');
      else this.say(isThai() ? upgradeMsgTh(r.msg) : r.msg, '#ffb0a0');
      return;
    }
    g.audio.sfx('level_up', { vol: 0.7 }); g.audio.sfx('blessing', { vol: 0.5 });
    this.parts.burst('holy', CX, FEET - 200, 30, { r: 120 }); this.flashT = 0.6;
    this.say(`${sk.name} is now Lv ${r.newLv}!`, '#b8f07a');
  }
  updateDetail(m, p, bd) {
    const g = this.game, d = this.det, RR = detailRects(), sk = heroSkills(this.heroId())[d.i];
    d.t += 1 / 60; d.pt += 1 / 60; d.shake = Math.max(0, d.shake - 1 / 60);
    if (bd) this.stepDetail(bd);
    if (m.left) this.stepDetail(-1);
    if (m.right) this.stepDetail(1);
    if (m.down && sk && sk.slot !== 'trait') { d.focusUp = true; g.audio.sfx('ui_move', { vol: 0.6 }); }
    if (m.up && d.focusUp) { d.focusUp = false; g.audio.sfx('ui_move', { vol: 0.6 }); }
    const outside = p.click && !p.in(DET);
    if (m.back || (p.click && p.in(RR.close)) || outside) { this.det = null; g.audio.sfx('ui_back'); return; }
    if (p.click && p.in(RR.prev)) { this.stepDetail(-1); return; }
    if (p.click && p.in(RR.next)) { this.stepDetail(1); return; }
    if ((p.click && p.in(RR.up) && sk && sk.slot !== 'trait') || (m.confirm && d.t > 0.1 && sk && sk.slot !== 'trait')) this.tryUpgrade(d.i);
  }
  pendTotal() { return PRIMARIES.reduce((a, k) => a + this.pend[k], 0); }
  pend8Total() { return BASE8.reduce((a, k) => a + this.pend8[k], 0); }
  build(withPend = true) {
    const b = heroBuild(this.p, this.heroId());
    if (withPend) for (const k of PRIMARIES) b.alloc[k] += this.pend[k];
    return b;
  }
  selectHero(i, viaKeys = false) {
    const n = this.heroes.length;
    i = ((i % n) + n) % n;
    if (i === this.sel) return;
    if (this.pendTotal() || this.pend8Total()) { this.pend = { str: 0, agi: 0, int: 0, luk: 0 }; this.pend8 = blank8(); this.say('Unconfirmed AP were put back.', '#ffb0a0'); }
    this.dir = i > this.sel ? 1 : -1; this.prevHero = this.heroId(); this.sel = i; this.heroT = this.t; this.det = null;
    this.buildUi();   // the LOOK button comes and goes with the hero
    this.revealSel();
    this.game.audio.sfx('ui_move');
    if (viaKeys) { const f = this.ui.findIndex((u) => u.id === 'roster' && u.i === i); if (this.ui[this.focus] && this.ui[this.focus].id === 'roster') this.focus = f; }
  }
  leave() {
    if (this.left) return;
    this.left = true;
    this.game.audio.sfx('ui_back');
    this.game.goto(this.back, { from: 'heroes' }, 'fade');
  }

  // ------------------------------------------------------------------ update
  /** May this general be dismissed? Owned, not the adventurer's hero, not a main job. */
  canDismiss(id) { return !!id && heroUnlocked(this.p, id) && this.p.heroId !== id && !isJobHero(id); }

  /** Dismiss confirm: ไล่ออก / ยกเลิก (mouse, arrows + Enter, Esc). */
  updateAsk(m, p) {
    const A = this.ask, g = this.game;
    A.t += 1 / 60;
    if (m.back) { this.ask = null; g.audio.sfx('ui_back'); return; }
    if (m.left || m.right) A.sel = A.sel ? 0 : 1;
    const hit = (A.rects || []).findIndex((r) => p.in(r));
    if (p.moved && hit >= 0) A.sel = hit;
    const pick = p.click && hit >= 0 ? hit : m.confirm && A.t > 0.25 ? (A.sel || 0) : -1;
    if (pick < 0) return;
    if (pick === 1) { this.ask = null; g.audio.sfx('ui_back'); return; }
    const name = heroInfo(A.id).name, r = dismissHero(g, this.p, A.id);
    this.ask = null;
    if (!r.ok) { g.audio.sfx('ui_back'); this.say('ไล่ขุนพลคนนี้ออกไม่ได้', '#ffb0a0'); return; }
    g.audio.sfx('ui_back', { vol: 0.8 }); g.audio.sfx('step', { vol: 0.6 });
    const old = this.heroes, i0 = old.indexOf(A.id), next = old.slice(i0 + 1).concat(old.slice(0, i0).reverse()).find((x) => x !== A.id && heroUnlocked(this.p, x)) || this.p.heroId;
    this.setupRoster(next);
    this.prevHero = null; this.heroT = this.t; this.det = null; this.pick = null;
    this.buildUi();
    this.focus = Math.max(0, this.ui.findIndex((u) => u.id === 'roster' && u.i === this.sel));   // never on the next hero's dismiss button
    this.revealSel(true);
    this.say(`${name} ออกจากทัพไปแล้ว${r.items ? ` · ถอดของ ${r.items} ชิ้นกลับเข้ากระเป๋า` : ''}`, '#ffd8a0');
  }

  renderAsk(ctx) {
    const A = this.ask;
    if (!A) return;
    const k = easeOutBack(clamp(A.t / 0.3, 0, 1)), name = heroInfo(A.id).name;
    ctx.fillStyle = 'rgba(8,4,12,0.7)'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
    panel(ctx, W / 2 - 400, H / 2 - 200, 800, 400, 'parchment', { seed: 91 });
    drawSprite(ctx, `heroes/${A.id}_0`, W / 2 - 250, H / 2 + 120, { h: 220 * heroDrawScale(A.id) });
    chunky(ctx, `ไล่ ${name} ออก?`, W / 2 + 90, H / 2 - 120, 52, { maxWidth: 520 });
    wrapText(ctx, 'ของที่ใส่อยู่ทุกชิ้นจะถูกถอดกลับเข้ากระเป๋า แล้วขุนพลคนนี้จะออกจากทัพไป เลเวลและ trait จะหายไปด้วย', W / 2 - 120, H / 2 - 50, 420, 34, { size: 24, weight: 700, color: INK });
    A.rects = [{ x: W / 2 - 110, y: H / 2 + 90, w: 200, h: 70 }, { x: W / 2 + 110, y: H / 2 + 90, w: 200, h: 70 }];
    const sel = A.sel || 0;
    pillButton(ctx, 'ไล่ออก', A.rects[0].x, A.rects[0].y, 200, 70, { sel: sel === 0, color: '#b8281e', size: 32 });
    pillButton(ctx, 'ยกเลิก', A.rects[1].x, A.rects[1].y, 200, 70, { sel: sel === 1, color: '#5a4a3a', size: 32 });
    ctx.restore();
  }

  update(dt) {
    const g = this.game;
    if (this.redirect) { this.redirect = false; g.goto('profile', { mode: 'select', back: 'title' }, 'none'); return; }
    if (!this.p) return;
    this.t += dt; this.flashT = Math.max(0, this.flashT - dt); this.lockShake = Math.max(0, (this.lockShake || 0) - dt);
    this.parts.update(dt); this.motes.update(dt); this.prevParts.update(dt);
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    // NEW tags: the gear piece selected in the equip picker (its card is shown) counts as seen after ~0.4 s
    const po = this.pick && this.pick.slot !== 'pet' && this.pick.opts[this.pick.sel];
    (this.seen || (this.seen = new SeenDwell())).tick(this.p, dt, po && po.item ? po.item : null, () => g.persist());
    if (this.p && this.p._traitsRolled) { delete this.p._traitsRolled; g.persist(); }   // a hero just got its first traits (hero_sheet.heroTraits)
    if (this.left || this.t < 0.15) return;
    const m = input.menuAny(), p = this.ptr.update(), bd = bumpers(this.bump);
    if (this.ask) { this.updateAsk(m, p); return; }   // dismiss confirm owns the input
    if (this.pick) { this.updatePick(m, p, bd); if (!this.pick && this.wheel) this.wheel.takePx(); return; }   // picker closed: its wheel never scrolls the roster
    if (this.det) { if (this.wheel) this.wheel.takePx(); if (this.hidden()) this.det = null; else { this.updateDetail(m, p, bd); return; } }
    // roster scrolling: the wheel anywhere on the screen; a drag in progress owns the pointer
    const sv = this.sv, wpx = this.wheel ? this.wheel.takePx() : 0;
    if (wpx && !sv.drag) sv.wheel(wpx);
    sv.update(dt);
    this.layoutRoster();
    if (sv.drag) {
      const k = sv.dragStep(input.mouse);   // released without moving = a click on that card
      this.layoutRoster();
      if (k != null && this.ui[k]) { this.focus = k; this.activate(this.ui[k]); }
      return;
    }
    if (bd) this.selectHero(this.sel + bd, true);
    if (input.pressedKey('Tab') || padFace(this.bump, 'y')) { this.setTab(TAB_ORDER[(TAB_ORDER.indexOf(this.tab) + 1) % TAB_ORDER.length], true); return; }
    const rects = this.ui.map((u) => (u.id === 'roster' ? u.hit : u.r));   // pointer: only the visible part of roster cards
    const nav = this.ui.map((u) => u.r);   // keys / pad: every card (moving past the edge scrolls)
    if (p.moved) { const k = p.pick(rects); if (k >= 0 && k !== this.focus) this.focus = k; }
    for (const d of ['up', 'down', 'left', 'right']) {
      if (!m[d]) continue;
      const f = navSpatial(nav, this.focus, d);
      if (f !== this.focus) {
        this.focus = f; g.audio.sfx('ui_move', { vol: 0.6 });
        const u = this.ui[f];
        if (u.id === 'roster') this.selectHero(u.i);
      }
    }
    if (p.click) {
      const k = p.pick(rects), u = this.ui[k];
      if (!u || u.id === 'roster') {   // the roster view: tap = pick, press + drag = scroll, scrollbar thumb / track
        const r = sv.press(p.x, p.y, input.mouse, u ? k : null);
        if (r === 'tap' && u) { this.focus = k; this.activate(u); return; }
        if (r) { this.layoutRoster(); return; }
      }
      if (k >= 0) { this.focus = k; this.activate(this.ui[k]); return; }
    }
    if (m.confirm) { this.activate(this.ui[this.focus]); return; }
    if (m.back) this.leave();
  }
  /** MyTeam Warlords 8-stat sheet buttons: + / - place AP on HP STR DEF AGI DEX INT LUK SPD, Confirm pays them. */
  activate8(u, h) {
    const g = this.game, id = this.heroId(), pt = this.pend8Total();
    if (u.id === 'plus') {
      if (pt < h.ap) { this.pend8[u.k]++; g.audio.sfx('pickup', { vol: 0.5, pitch: 1 + pt * 0.04 }); }
      else { g.audio.sfx('ui_back', { vol: 0.6 }); this.say(h.ap ? 'ใช้แต้มครบแล้ว กดยืนยันได้เลย' : 'ไม่มีแต้มเหลือ อัพเลเวลเพื่อรับแต้ม', '#ffb0a0'); }
    } else if (u.id === 'minus') {
      if (this.pend8[u.k] > 0) { this.pend8[u.k]--; g.audio.sfx('ui_move'); } else g.audio.sfx('ui_back', { vol: 0.5 });
    } else if (u.id === 'reset') {
      if (pt) { this.pend8 = blank8(); g.audio.sfx('ui_back'); this.say('คืนแต้มแล้ว'); } else g.audio.sfx('ui_back', { vol: 0.5 });
    } else if (u.id === 'confirm') {
      if (pt && spendStats(this.p, id, this.pend8)) {
        this.pend8 = blank8(); g.persist();
        g.audio.sfx('level_up', { vol: 0.7 }); g.audio.sfx('holy', { vol: 0.4 });
        this.parts.burst('holy', CX, FEET - 200, 30, { r: 120 }); this.flashT = 0.6;
        this.say('อัพพลังแล้ว!', '#b8f07a');
      } else { g.audio.sfx('ui_back', { vol: 0.5 }); this.say('กด + ใส่แต้มก่อน', '#ffb0a0'); }
    }
  }
  /** V5.1: Battle Pass heroes (HEROES[id].unlock 'battlepass') can be looked at but not played, levelled or dressed. */
  locked(id = this.heroId()) { return !heroUnlocked(this.p, id); }
  /** V8.1: an Explore hero not found yet: black silhouette, '???', no stats until recruited in Explore. */
  hidden(id = this.heroId()) { return this.locked(id) && isExploreHero(id); }
  activate(u) {
    const g = this.game, id = this.heroId(), h = heroData(this.p, id);
    if (!u) return;
    if (this.locked(id) && !['roster', 'back', 'rename', 'tab', 'skill', 'look'].includes(u.id)) {
      g.audio.sfx('ui_back'); this.lockShake = 0.4;
      this.say(isExploreHero(id) ? `This hero is still unknown — ${exploreHint(id)} (Bonds 100%: joins your party)` : `${heroInfo(id).name} is locked — ${unlockHint(id)}`, isExploreHero(id) ? '#ffb0d0' : '#e0b0ff');
      return;
    }
    if (this.newSheet(id) && ['plus', 'minus', 'reset', 'confirm'].includes(u.id)) { this.activate8(u, h); return; }
    if (u.id !== 'retrait') this.retraitArm = null;
    switch (u.id) {
      case 'retrait': {
        const armed = this.retraitArm === id + ':' + u.slot;
        if (!armed && (+this.p.stars || 0) >= traitRerollPrice()) { this.retraitArm = id + ':' + u.slot; g.audio.sfx('ui_move'); this.say(`กดอีกครั้งเพื่อใช้ ${traitRerollPrice()} Star Token สุ่มใหม่`, '#ffe08a'); break; }
        this.retraitArm = null;
        const done = (r) => {
          if (!r.ok) { g.audio.sfx('ui_back'); this.say(r.msg, '#ffb0a0'); return; }
          g.audio.sfx('blessing'); this.say(`สุ่มใหม่ได้ ${traitInfo(r.id).name}!`, '#b8f07a'); g.persist();
        };
        if (cloudOn()) import('../game/gacha_net.js').then((N) => N.rerollOnServer(g, this.p, id, u.slot, heroTraits)).then(done);   // the real game: the server pays and rolls
        else done(rerollTrait(this.p, id, u.slot));
        break;
      }
      case 'roster': this.selectHero(u.i); g.audio.sfx('ui_confirm', { vol: 0.6 }); break;
      case 'plus':
        if (h.level >= 1 && this.pendTotal() < h.ap) { this.pend[u.k]++; g.audio.sfx('pickup', { vol: 0.5, pitch: 1 + this.pendTotal() * 0.04 }); }
        else { g.audio.sfx('ui_back', { vol: 0.6 }); this.say(h.ap ? 'All AP placed — press Confirm!' : 'No AP left. Level up to earn 2 AP per level!', '#ffb0a0'); }
        break;
      case 'minus':
        if (this.pend[u.k] > 0) { this.pend[u.k]--; g.audio.sfx('ui_move'); } else g.audio.sfx('ui_back', { vol: 0.5 });
        break;
      case 'reset':
        if (this.pendTotal()) { this.pend = { str: 0, agi: 0, int: 0, luk: 0 }; g.audio.sfx('ui_back'); this.say('AP put back.'); }
        else { g.audio.sfx('ui_back', { vol: 0.5 }); this.say('Nothing to reset. (An AP Reset Scroll refunds spent AP.)', '#ffb0a0'); }
        break;
      case 'confirm':
        if (this.pendTotal() && spendAP(this.p, id, this.pend)) {
          this.pend = { str: 0, agi: 0, int: 0, luk: 0 }; g.persist();
          g.audio.sfx('level_up', { vol: 0.7 }); g.audio.sfx('holy', { vol: 0.4 });
          this.parts.burst('holy', CX, FEET - 200, 30, { r: 120 }); this.flashT = 0.6;
          this.say('Attributes raised!', '#b8f07a');
        } else { g.audio.sfx('ui_back', { vol: 0.5 }); this.say('Place some AP with + first.', '#ffb0a0'); }
        break;
      case 'slot': this.openPick(u.s); break;
      case 'tab': this.setTab(u.k); break;
      case 'skill': if (!this.hidden()) this.openDetail(u.i); break;
      case 'skup': this.tryUpgrade(u.i); break;
      case 'sethero':
        if (this.p.heroId === id) { g.audio.sfx('ui_back', { vol: 0.5 }); this.say(`${heroInfo(id).name} is already your hero.`); break; }
        if (isAway(this.p, id)) { g.audio.sfx('ui_back', { vol: 0.6 }); this.say(`${heroInfo(id).name} is away on an expedition (map table, X).`, '#9ad0ff'); break; }
        updateProfile(g, this.p.id, { heroId: id });
        g.audio.sfx('ui_confirm'); g.audio.sfx('blessing', { vol: 0.5 });
        this.parts.burst('confetti', CX, 600, 50, { r: 140 });
        this.say(`${heroInfo(id).name} is now your hero!`, '#b8f07a');
        break;
      case 'look': {   // main job look (Swordman boy / girl): saved in the profile, every screen uses it
        const nl = setLook(g, id, nextLook(id, assets.skinMap[id] ? currentLook(id) : lookOf(this.p, id)));   // a per-look costume counts as its look
        const L = looksOf(id).find((l) => l.id === nl);
        g.audio.sfx('ui_confirm'); this.parts.burst('confetti', CX, FEET - 200, 24, { r: 90 }); this.flashT = 0.4;
        this.say(`Look: ${L ? L.name : nl}`, '#b8f07a');
        break;
      }
      case 'copy': {   // the next spare copy of this hero comes in (own level / points / traits; gear and pet stay)
        if (!switchHeroCopy(this.p, id, 0)) break;
        const L = heroCopies(this.p, id); L.push(L.shift());   // the copy that left goes to the back of the line
        this.copyIdx = ((this.copyIdx || 0) + 1) % heroCopyCount(this.p, id);
        if (g.persist) g.persist();
        if (this.refreshSheet) this.refreshSheet();
        g.audio.sfx('ui_confirm'); this.parts.burst('confetti', CX, FEET - 200, 24, { r: 90 }); this.flashT = 0.4;
        this.say(`ใช้ตัวที่ ${this.copyIdx + 1} / ${heroCopyCount(this.p, id)} · Lv ${heroData(this.p, id).level}`, '#b8f07a');
        break;
      }
      case 'dismiss': this.ask = { id, t: 0 }; g.audio.sfx('ui_card', { vol: 0.7 }); break;
      case 'back': this.leave(); break;
      case 'rename':
        if (!this.left) { this.left = true; g.audio.sfx('ui_confirm'); g.goto('profile', { mode: 'edit', back: 'heroes' }, 'fade'); }
        break;
      default:
    }
  }

  // ------------------------------------------------------------------ picker (equipment slot / pet)
  openPick(slot) {
    const g = this.game, id = this.heroId(), h = heroData(this.p, id);
    let opts;
    const petList = [null].concat(PET_ORDER.filter((pid) => !PETS[pid].bossPet || petCount(this.p, pid) > 0 || h.pet === pid));   // a boss pet shows once it has dropped
    if (slot === 'pet') opts = petList.map((pid) => ({ pet: pid }));
    else {
      const eq = inventoryOf(this.p).equipment.filter((e) => e.slot === slot)
        .sort((a, b) => (b.uid === h.equip[slot]) - (a.uid === h.equip[slot]) || canHeroEquip(this.p, id, b).ok - canHeroEquip(this.p, id, a).ok || RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity));   // V10.1: wearable first, locked after
      opts = (h.equip[slot] ? [{ remove: true }] : []).concat(eq.map((it) => ({ item: it })));
      // + the hunt pieces of this slot the adventurer owns (worn one first, then the ones this general may wear)
      const own = (this.p.huntBags && this.p.huntBags.yt && this.p.huntBags.yt.gear) || {}, E = h.huntEquip || {};
      const hunt = Object.keys(Object.assign({}, YT_GEAR, YT_BASIC, EX_GEAR)).filter((gid) => (own[gid] || 0) > 0 && (huntPiece(gid) || {}).slot === slot)
        .sort((a, b) => (b === E[slot]) - (a === E[slot]) || canWearHunt(id, b).ok - canWearHunt(id, a).ok || !!YT_GEAR[b] - !!YT_GEAR[a]);
      if (E[slot] && !opts.some((o) => o.remove)) opts.unshift({ remove: true });
      opts = opts.concat(hunt.flatMap((gid) => huntCopies(this.p, gid).map((c) => ({ hunt: gid, by: c.by, j: c.j, uid: c.by ? `huntw:${c.by}:${slot}` : `hunt:${gid}:${c.j}`, op: ((c.by ? wornOpts(this.p, c.by, slot, gid) : freeOptsOf(this.p, gid, c.j)) || []).filter(Boolean) }))).sort((a, b) => (b.by === id) - (a.by === id)));   // one tile per piece, never stacked (user 2026-10-29)
    }
    const cur = slot === 'pet' ? Math.max(0, petList.indexOf(h.pet)) : 0;
    this.pick = { slot, opts, sel: Math.min(cur, Math.max(0, opts.length - 1)), scroll: 0, t: 0, rects: [] };
    if (slot === 'pet') this.pick.scroll = petPageOf(this.pick.sel, opts.length);   // many pets: open on the page of the one worn
    g.audio.sfx('ui_card');
  }
  updatePick(m, p, bd) {
    const g = this.game, pk = this.pick, n = pk.opts.length;
    pk.t += 1 / 60;
    void bd;
    if (pk.slot === 'pet') {
      const C = petCols(n), sel0 = pk.sel, pages = petPages(n);
      if (m.left) { pk.sel = (pk.sel + n - 1) % n; g.audio.sfx('ui_move'); }
      if (m.right) { pk.sel = (pk.sel + 1) % n; g.audio.sfx('ui_move'); }
      if (m.up && pk.sel - C >= 0) { pk.sel -= C; g.audio.sfx('ui_move'); }
      if (m.down && C < n && pk.sel + C < n) { pk.sel += C; g.audio.sfx('ui_move'); }
      else if (m.down && C < n && Math.floor(pk.sel / C) < Math.floor((n - 1) / C)) { pk.sel = n - 1; g.audio.sfx('ui_move'); }
      if (pk.sel !== sel0) pk.scroll = petPageOf(pk.sel, n);
      const steps = this.wheel ? this.wheel.take() : 0;
      if (steps && pages > 1) this.petPage(clamp(pk.scroll + Math.sign(steps), 0, pages - 1));
      if (p.click && pk.pageR) { const dir = p.in(pk.pageR.prev) ? -1 : p.in(pk.pageR.next) ? 1 : 0; if (dir) { this.petPage((pk.scroll + dir + pages) % pages); return; } }
    } else if (n) {
      const C = PICK.cols;
      let s = pk.sel;
      if (m.left) s = Math.max(0, s - 1);
      if (m.right) s = Math.min(n - 1, s + 1);
      if (m.up) s = s - C >= 0 ? s - C : s;
      if (m.down) s = Math.min(n - 1, s + C);
      if (s !== pk.sel) { pk.sel = s; g.audio.sfx('ui_move'); }
      const steps = this.wheel ? this.wheel.take() : 0;
      if (steps) pk.scroll = clamp(pk.scroll + steps, 0, Math.max(0, Math.ceil(n / C) - PICK.rows));
      const row = Math.floor(pk.sel / C);
      if (!steps) { if (row < pk.scroll) pk.scroll = row; if (row >= pk.scroll + PICK.rows) pk.scroll = row - PICK.rows + 1; }
    }
    if (p.moved) { const k = p.pick(pk.rects); if (k >= 0) pk.sel = pk.rectIdx[k]; }
    const close = pk.closeR && p.click && p.in(pk.closeR);
    if (m.back || close) { this.pick = null; g.audio.sfx('ui_back'); return; }
    let go = m.confirm && pk.t > 0.1;
    if (p.click) { const k = p.pick(pk.rects); if (k >= 0) { pk.sel = pk.rectIdx[k]; go = true; } }
    if (go) this.choosePick();
  }
  /** Show one page of the pet picker; the selection moves to its first card. */
  petPage(page) { const pk = this.pick; if (page === pk.scroll) return; pk.scroll = page; pk.sel = Math.min(pk.opts.length - 1, page * PET_PER_PAGE); this.game.audio.sfx('ui_move'); }
  choosePick() {
    const g = this.game, pk = this.pick, id = this.heroId(), o = pk.opts[pk.sel];
    if (!o) return;
    if (pk.slot === 'pet') {
      const r = setPet(g, this.p, id, o.pet);
      if (!r.ok) {
        g.audio.sfx('ui_back');
        this.say(`You have no ${PETS[o.pet].name} yet — Neko sells them in the camp shop!`, '#ffb0a0');
        return;
      }
      g.audio.sfx(o.pet ? 'blessing' : 'ui_back', { vol: 0.6 });
      if (r.moved) this.say(`${PETS[o.pet].name} moved from ${heroInfo(r.moved).name} to ${heroInfo(id).name}!`, '#ffd23f');
      else this.say(o.pet ? `${PETS[o.pet].name} joins ${heroInfo(id).name}!` : 'No pet for now.', '#ffe08a');
      if (o.pet) this.parts.burst('confetti', CX + 190, FEET - 60, 30, { r: 60 });
    } else if (o.hunt) {   // a hunt piece: on / off this general
      const E = heroData(this.p, id).huntEquip || {};
      if (o.by === id && E[pk.slot] === o.hunt) { takeOffHunt(this.p, id, pk.slot); g.audio.sfx('ui_back'); this.say(`ถอด ${huntPiece(o.hunt).th} แล้ว`); }
      else {
        const r = o.by ? moveHunt(this.p, o.by, id, o.hunt) : wearHunt(this.p, id, o.hunt, o.j);   // a piece another general wears moves over; a free tile = that very copy
        if (!r.ok) { g.audio.sfx('ui_back'); this.lockShake = 0.4; this.say(r.msg, '#ffb09a'); return; }
        if (h0Old(this.p, id, pk.slot)) unequipSlot(g, this.p, id, pk.slot);   // an old piece in the same slot comes off
        g.audio.sfx('ui_confirm'); g.audio.sfx('hit_heavy', { vol: 0.35 }); this.say(`ใส่ ${huntPiece(o.hunt).th} แล้ว!`, '#b8f07a'); this.flashT = 0.4;
      }
      g.persist && g.persist();
    } else if (o.remove) {
      if ((heroData(this.p, id).huntEquip || {})[pk.slot]) takeOffHunt(this.p, id, pk.slot);
      const it = unequipSlot(g, this.p, id, pk.slot);
      g.audio.sfx('ui_back'); if (it) this.say(`${SLOT_NAMES[pk.slot]} removed.`);
    } else if (o.item) {
      const r = equipItem(g, this.p, id, o.item.uid);
      if (r.ok) {
        g.audio.sfx('ui_confirm'); g.audio.sfx('hit_heavy', { vol: 0.35 });
        this.say(r.from ? `Taken from ${heroInfo(r.from).name} and equipped!` : 'Equipped!', '#b8f07a');
        this.flashT = 0.4;
      } else { g.audio.sfx('ui_back'); this.lockShake = 0.4; if (r.msg) this.say(r.reason === 'class' ? `${r.msg}  ·  ${gearClassText(o.item)} only` : r.msg, '#ffb09a'); return; }   // V10: class / level rule (V10.1: + who may)
    }
    this.pick = null;
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t;
    screenBg(ctx, assets.has('bg/arena_camp_sakura_bright') ? 'bg/arena_camp_sakura_bright' : 'bg/camp', 0.7, { zoom: 1.08 + Math.sin(t * 0.1) * 0.01, tint: '#0c0612' });
    glow(ctx, CX, FEET - 200, 520, '#ff9a3a', 0.1);
    this.motes.render(ctx, 0.6);
    vignette(ctx, 0.5);
    if (!this.p) return;
    const k = easeOutCubic(clamp(t / 0.35, 0, 1));
    ctx.save(); ctx.globalAlpha = k;
    panel(ctx, W / 2 - 250, -6, 500, 104, 'wood', { seed: 41 });
    chunky(ctx, 'HEROES', W / 2, 48, 66, { gradient: ['#fff8d8', '#ffd76a'] });
    this.renderRoster(ctx);
    this.renderShowcase(ctx);
    if (this.tab === 'skills' && !this.hidden()) renderSkillsTab(ctx, this, R);
    else if (this.tab === 'trait' && !this.hidden()) this.renderTraitTab(ctx);
    else if (this.tab === 'gear' && !this.hidden()) this.renderGearTab(ctx);
    else if (this.newSheet() && !this.hidden()) this.renderSheet8(ctx);
    else this.renderSheet(ctx);
    renderTabs(ctx, this);
    const ru = this.ui.find((u) => u.id === 'rename');
    pillButton(ctx, `Rename ${this.p.name}`, ru.r.x, ru.r.y, ru.r.w, ru.r.h, { sel: this.isFocus(ru) || (!this.modal() && this.ptr.in(ru.r)), color: '#6a4a2a', size: 24 });
    const bu = this.ui.find((u) => u.id === 'back');
    backButton(ctx, BACK.x, BACK.y, BACK.r, this.isFocus(bu) || this.ptr.in(bu.r));
    ctx.restore();
    this.parts.render(ctx);
    if (this.pick) this.renderPick(ctx);
    this.renderAsk(ctx);
    if (this.det) renderDetail(ctx, this);
    if (this.msg) {
      const a = Math.min(1, this.msg.t * 3);
      const w = measure(ctx, this.msg.s, 28, 'body', 800) + 60;
      ctx.save(); ctx.globalAlpha = a;
      const mx = this.det ? W / 2 : CX, my = this.det ? DET.y + DET.h + 8 : 120;   // detail open: below the panel
      ctx.fillStyle = 'rgba(16,8,6,0.88)'; roundRect(ctx, mx - w / 2, my, w, 54, 27); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = this.msg.color; ctx.stroke();
      text(ctx, this.msg.s, mx, my + 28, { size: 28, font: 'body', weight: 800, color: this.msg.color, sw: 0 });
      ctx.restore();
    }
    const pad = input.lastKind === 'pad';
    const hints = this.pick
      ? [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], this.pick.slot === 'pet' ? 'Pick pet' : 'Equip'], [[anyTok('back')], 'Close']]
      : this.det
        ? [[[pad ? 'LB' : 'Q', '/', pad ? 'RB' : 'E'], U('Skill')], [[anyTok('confirm')], U('Upgrade')], [[anyTok('back')], U('Close')]]
        : this.tab === 'skills'   // Skills tab: Thai hints in Thai mode (U); the Stats tab stays as it was
          ? [[[anyTok('move')], U('Select')], [[anyTok('confirm')], U('Details')], [[pad ? 'pad:Y' : 'Tab'], U('Stats')], [[pad ? 'LB' : 'Q', '/', pad ? 'RB' : 'E'], U('Hero')], [[anyTok('back')], U('Camp')]]
          : [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'Use'], [[pad ? 'pad:Y' : 'Tab'], 'Skills'], [[pad ? 'LB' : 'Q', '/', pad ? 'RB' : 'E'], 'Hero'], [[anyTok('back')], 'Camp']];
    hintRow(ctx, hints, { y: H - 30, size: 24 });
  }
  isFocus(u) { return !this.modal() && this.ui[this.focus] === u; }

  /** V8: compact 2-column roster (34 heroes): head, name, level; locked Explore heroes get the EXPLORE tag. */
  renderRosterCompact(ctx) {
    const t = this.t, rh = this.rowH || ROSTER.row, rows = Math.ceil(this.heroes.length / 2);
    panel(ctx, ROSTER.x - 14, ROSTER.y - 18, ROSTER.w + 28, Math.min(rows * rh, RVIEW.h + 6) + 22, 'dark', { seed: 42, alpha: 0.9 });
    this.sv.clip(ctx, 8);
    this.ui.filter((u) => u.id === 'roster').forEach((u) => {
      if (u.r.y > RVIEW.y + RVIEW.h || u.r.y + u.r.h < RVIEW.y) return;   // scrolled out
      const id = this.heroes[u.i], r = u.r, h = heroData(this.p, id), hi = heroInfo(id), lk = this.locked(id), ex = lk && isExploreHero(id);
      const sel = u.i === this.sel, foc = this.isFocus(u) || (!this.modal() && !this.sv.drag && !!u.hit && this.ptr.in(u.hit));
      if (sel) { glow(ctx, r.x + 30, r.y + r.h / 2, 70, hi.color || '#ffd23f', 0.3); panel(ctx, r.x, r.y, r.w, r.h, 'wood', { seed: 50 + u.i }); }
      else { ctx.fillStyle = foc ? 'rgba(90,60,30,0.6)' : 'rgba(20,12,10,0.55)'; roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill(); }
      if (foc) { ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke(); }
      const hr = Math.max(12, Math.min(20, r.h * 0.42));
      heroHead(ctx, id, r.x + hr + 8, r.y + r.h / 2, hr, { ring: sel ? '#ffd23f' : ex ? '#5a4a7a' : hi.color || '#e6cf96', frame: sel && !lk ? Math.floor(t * 3) % 2 : 0, alpha: lk && !ex ? 0.55 : 1, sil: ex, bg: ex ? '#120c1e' : undefined });
      const nx = r.x + hr * 2 + 16;
      const thc = ex ? '' : thaiName(id);
      text(ctx, ex ? '???' : hi.name, nx, r.y + r.h * (ex ? 0.34 : thc ? 0.36 : 0.5) + 1, { size: Math.min(21, r.h * (thc ? 0.36 : 0.42)), color: lk ? '#b8a8c8' : sel ? '#fff3c4' : '#e6d4ab', stroke: '#120a08', sw: 3, align: 'left', maxWidth: r.w - hr * 2 - 60 });
      if (thc) text(ctx, thc, nx, r.y + r.h * 0.74, { size: Math.min(15, r.h * 0.3), font: 'body', weight: 700, color: lk ? '#8a7a98' : '#c8b88a', sw: 2, align: 'left', maxWidth: r.w - hr * 2 - 60 });
      if (ex) exploreTag(ctx, nx, r.y + r.h * 0.58, Math.min(18, r.h * 0.34));
      else if (lk) iconImg(ctx, 'icons/hero_lock', r.x + r.w - 22, r.y + r.h / 2, Math.min(30, r.h * 0.7), 'skull', '#c2361c');
      if (!lk) levelPill(ctx, h.level, r.x + r.w - 24, r.y + r.h / 2, Math.min(15, r.h * 0.32));
      if (id === this.p.heroId) glyph(ctx, 'star', r.x + r.w - 52, r.y + r.h / 2, 16, '#ffd23f');
      if (isAway(this.p, id)) { ctx.fillStyle = '#3a6aaa'; roundRect(ctx, r.x + 4, r.y + 2, 44, 15, 7); ctx.fill(); text(ctx, 'AWAY', r.x + 26, r.y + 10, { size: 11, font: 'body', weight: 800, color: '#fff', sw: 0 }); }
    });
    this.sv.unclip(ctx);
    this.sv.drawChrome(ctx, this.modal() ? null : this.ptr, { bg: '24,16,20', fade: 30 });
  }

  renderRoster(ctx) {
    if ((this.rosterCols || 1) > 1) { this.renderRosterCompact(ctx); return; }
    const t = this.t, eqMap = null; void eqMap;
    const rh = this.rowH || ROSTER.row, k = rh / ROSTER.row;
    panel(ctx, ROSTER.x - 14, ROSTER.y - 18, ROSTER.w + 28, Math.min(this.heroes.length * rh, RVIEW.h + 6) + 26, 'dark', { seed: 42, alpha: 0.9 });
    this.sv.clip(ctx, 8);
    this.ui.filter((u) => u.id === 'roster').forEach((u) => {
      if (u.r.y > RVIEW.y + RVIEW.h || u.r.y + u.r.h < RVIEW.y) return;   // scrolled out
      const id = this.heroes[u.i], r = u.r, h = heroData(this.p, id), hi = heroInfo(id);
      const sel = u.i === this.sel, foc = this.isFocus(u) || (!this.modal() && !this.sv.drag && !!u.hit && this.ptr.in(u.hit));
      if (sel) { glow(ctx, r.x + 60, r.y + r.h / 2, 120, hi.color || '#ffd23f', 0.3); panel(ctx, r.x, r.y, r.w, r.h, 'wood', { seed: 50 + u.i }); }
      else { ctx.fillStyle = foc ? 'rgba(90,60,30,0.6)' : 'rgba(20,12,10,0.55)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill(); }
      if (foc) { ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.stroke(); }
      const hid = this.hidden(id);
      heroHead(ctx, id, r.x + 50, r.y + r.h / 2, Math.round(33 * Math.min(1, k + 0.04)), { ring: sel ? '#ffd23f' : hid ? '#5a4a7a' : hi.color || '#e6cf96', frame: sel && !hid ? Math.floor(t * 3) % 2 : 0, sil: hid, bg: hid ? '#120c1e' : undefined });
      const thk = hid ? '' : thaiName(id);
      text(ctx, hid ? '???' : hi.name, r.x + 96, r.y + (thk ? 22 : 28) * k, { size: (thk ? 22 : 26) * Math.min(1, k + 0.05), color: sel ? '#fff3c4' : '#e6d4ab', stroke: '#120a08', sw: 4, align: 'left', maxWidth: 160 });
      if (thk) text(ctx, thk, r.x + 96, r.y + 41 * k, { size: 15 * Math.min(1, k + 0.05), font: 'body', weight: 700, color: '#c8b88a', sw: 2, align: 'left', maxWidth: 160 });
      const pr = heroExpProgress(h);
      expBar(ctx, r.x + 98, r.y + (thk ? 54 : 52) * k, 168, 14 * Math.min(1, k + 0.1), pr.frac, { star: false, fill: '#b8f07a' });
      levelPill(ctx, h.level, r.x + r.w - 48, r.y + 30 * k, 19 * Math.min(1, k + 0.05));
      if (hi.class && !hid) classIcon(ctx, hi.class, r.x + r.w - 96, r.y + 30 * k, 30 * Math.min(1, k + 0.1));
      if (id === this.p.heroId) { glyph(ctx, 'star', r.x + r.w - 48, r.y + 62 * k, 22 * k, '#ffd23f'); }
      if (isAway(this.p, id)) {   // Expeditions: "AWAY" badge on heroes out exploring
        ctx.fillStyle = '#3a6aaa'; roundRect(ctx, r.x + 8, r.y + 4, 58, 20, 10); ctx.fill();
        text(ctx, 'AWAY', r.x + 37, r.y + 14, { size: 14, font: 'body', weight: 800, color: '#fff', sw: 0 });
      }
      if (h.ap > 0) {
        ctx.fillStyle = '#c2361c'; roundRect(ctx, r.x + 276, r.y + 50 * k, 46, 22, 11); ctx.fill();
        text(ctx, `${h.ap}AP`, r.x + 299, r.y + 50 * k + 11, { size: 14, color: '#fff', sw: 0 });
      }
      if (h.pet && PETS[h.pet]) drawPet(ctx, h.pet, r.x + 82, r.y + r.h - 4, { h: 30 * k, frame: 0 });
      if (this.locked(id)) {   // V5.1 Battle Pass hero: padlock + hint instead of the EXP bar
        ctx.fillStyle = 'rgba(20,8,30,0.62)'; roundRect(ctx, r.x + 96, r.y + 38 * k, r.w - 104, r.h - 42 * k, 10); ctx.fill();
        text(ctx, unlockHint(id), r.x + 98, r.y + 54 * k + 2, { size: 15, font: 'body', weight: 800, color: isExploreHero(id) ? '#ffc8b0' : '#f0c8ff', sw: 0, align: 'left', maxWidth: r.w - 150 });
        if (!hid) iconImg(ctx, 'icons/hero_lock', r.x + 50, r.y + r.h / 2, 46 * Math.min(1, k + 0.1), 'skull', '#c2361c');
      }
    });
    this.sv.unclip(ctx);
    this.sv.drawChrome(ctx, this.modal() ? null : this.ptr, { bg: '24,16,20', fade: 30 });
  }

  renderShowcase(ctx) {
    if (this.hidden()) { this.renderHiddenShowcase(ctx); return; }
    const g = this.game, t = this.t, id = this.heroId(), hero = heroInfo(id), h = heroData(this.p, id);
    const col = hero.color || '#ffd23f', light = hero.lightColor || '#ffe2a8';
    spotlight(ctx, CX, FEET, 220, col, 0.9);
    glow(ctx, CX, FEET - 230, 300, light, 0.16 + this.flashT * 0.4);
    const ck = easeOutCubic(clamp((t - this.heroT) / 0.26, 0, 1));
    if (ck < 1 && this.prevHero) drawSprite(ctx, `heroes/${this.prevHero}_1`, CX - this.dir * ck * 220, FEET, { h: 420 * heroDrawScale(this.prevHero), alpha: 1 - ck });
    const ph = (t - this.heroT) % 4.6;
    let frame = ck < 1 ? 1 : 0;
    if (ck >= 1 && ph > 3.2 && ph < 3.48) frame = 2; else if (ck >= 1 && ph >= 3.48 && ph < 4.0) frame = 3;
    if (frame === 3 && this.pose !== Math.floor((t - this.heroT) / 4.6)) {
      this.pose = Math.floor((t - this.heroT) / 4.6);
      this.parts.burst('spark', CX + 110, FEET - 200, 14, { r: 40, color: light });
      g.audio.sfx('slash', { vol: 0.3 });
    }
    if (frame === 3) glow(ctx, CX + 80, FEET - 210, 220, light, 0.32);
    // smooth showcase loop: breathing idle, then a timed attack (windup 3.2-3.48 s, strike until 4.0 s)
    const F = ck < 1 ? animFrame(id, 'run', t)
      : ph > 3.2 && ph < 4.2 ? animFrame(id, 'attack', 0, { u: actionU('attack', { t: ph - 3.2, wind: 0.28, hold: 0.72 }) })
        : animFrame(id, 'idle', t);
    // V8: Isabel's bear Bramble stands behind her on the left (pets/briar_bear_*, attacks with her showcase swing)
    if (hero.companion && hero.companion.type === 'bear') { drawShadow(ctx, CX - 200, FEET - 24, 110, 24, 0.4 * ck); drawSprite(ctx, `pets/briar_bear_${frame >= 2 ? frame : 0}`, CX - 200, FEET - 24, { h: 430, alpha: ck }); }
    // V10: Barley's shiba Kuri sits in front of him on the right (pets/kuri_*; bites along with his showcase swing)
    const kuriFront = hero.companion && hero.companion.type === 'shiba';
    drawShadow(ctx, CX, FEET, 100, 24, 0.5);
    drawActor(ctx, this._rigSt || (this._rigSt = {}), id, { F, action: F.action, now: t, speed: 200 }, CX + this.dir * (1 - ck) * 220, FEET, { h: 420 * heroDrawScale(id), alpha: ck * (this.locked(id) ? 0.45 : 1), flash: this.flashT > 0 ? this.flashT : 0 });
    if (kuriFront) { drawShadow(ctx, CX + 190, FEET + 10, 70, 18, 0.4 * ck); drawKuri(ctx, CX + 190, FEET + 10, 190, ph > 3.3 && ph < 4.0 ? 3 : 0, true, ck); }
    if (hero.companion && hero.companion.type === 'chihuahua') { const pup = pupFor(id); drawShadow(ctx, CX + 180, FEET + 10, 50, 14, 0.4 * ck); drawPup(ctx, pup, CX + 180, FEET + 10, 160, ph > 3.3 && ph < 4.0 ? 3 : 0, true, ck); text(ctx, PUP_NAMES[pup], CX + 180, FEET - 168, { size: 20, font: 'body', weight: 800, color: '#fff2c8', stroke: '#140a08', sw: 4 }); }   // MERCHANT's Lucky / Cola
    // Guardian's Snowy / Yu Jin's Kinlang (user 2026-10-24: "สัตว์เลี้ยงไม่ออกมา ... แสดงสัตว์เลี้ยงด้วย"): any pup-style companion with a sprite
    const PUP_PET = { tabbycat: 'br_cat', whitedog: 'snowy', goldwolf: 'yujin_wolf', boar: 'heyi_boar', tigercub: 'jq_tiger', royaltiger: 'sq_tiger', bigtiger: 'sj_tiger', tortoise: 'dm_tortoise', panda: 'gy_panda', redpanda: 'yx_redpanda', hedgehog: 'yx_hedgehog', whitebear: 'white_bear', blackbear: 'smk_bear', whitebird: 'xz_bird', blackcrow: 'yshao_crow', tribeeagle: 'dtn_eagle', zspshiba: 'zsp_shiba' };
    if (hero.companion && PUP_PET[hero.companion.type]) { const pup = PUP_PET[hero.companion.type]; drawShadow(ctx, CX + 185, FEET + 10, 60, 16, 0.4 * ck); drawPup(ctx, pup, CX + 185, FEET + 10, ({ whitedog: 170, tigercub: 150, royaltiger: 150, bigtiger: 190, tortoise: 140, redpanda: 140, hedgehog: 120, whitebear: 140, whitebird: 110, blackcrow: 110, tribeeagle: 110, zspshiba: 190 })[hero.companion.type] || 200, ph > 3.3 && ph < 4.0 ? 3 : 0, true, ck); }
    if (hero.companion && hero.companion.type === 'polarcub') { drawShadow(ctx, CX + 190, FEET + 10, 70, 18, 0.4 * ck); drawTofu(ctx, CX + 190, FEET + 10, 235, ph > 3.3 && ph < 4.0 ? 3 : 0, true, ck); }   // V10 Nils' cub Tofu
    // pet
    if (h.pet && PETS[h.pet]) {
      const pd = PETS[h.pet], ft = t % 5;
      const hop = ft > 3.6 && ft < 4.2 ? Math.sin(((ft - 3.6) / 0.6) * Math.PI) * 30 : 0;
      const air = pd.flies ? 30 + Math.sin(t * 3) * 8 : 0;
      drawShadow(ctx, CX + 200, FEET + 6, 34, 10, 0.4);
      drawPet(ctx, h.pet, CX + 200, FEET + 6 - hop - air, { h: 104, frame: hop > 4 ? 1 : ft > 4.2 && ft < 4.8 ? 2 : 0, flip: true, sy: 1 + Math.sin(t * 4) * 0.03 });
    }
    // V5: Milo's bird Pip hovers over his shoulder (pets go to the right, Pip to the left)
    if (hero.pip) {
      const px = CX - 170 + Math.cos(t * 1.2) * 20, py = FEET - 330 + Math.sin(t * 3) * 10, pf = frame >= 2 ? frame : Math.sin(t * 1.2) > 0.6 ? 1 : 0;
      drawShadow(ctx, px, FEET + 4, 30, 8, 0.25);
      drawPip(ctx, px, py, 120, pf, false, t, ck);
    }
    // main-job look switch (boy / girl)
    const lb = this.ui.find((x) => x.id === 'look');
    if (lb) {
      const L = looksOf(id), cur = L.find((l) => l.id === currentLook(id)) || L[0];   // what is drawn (a ?look= preview / a per-look costume included)
      pillButton(ctx, `Look: ${cur.name}`, lb.r.x, lb.r.y, lb.r.w, lb.r.h, { sel: this.isFocus(lb) || this.ptr.in(lb.r), color: '#4a6ab0', size: 24 });
    }
    const cb = this.ui.find((x) => x.id === 'copy');   // hero copies: "ตัวซ้ำ k/N" switch
    if (cb) pillButton(ctx, `ตัวที่ ${((this.copyIdx || 0) % heroCopyCount(this.p, id)) + 1}/${heroCopyCount(this.p, id)} ▶`, cb.r.x, cb.r.y, cb.r.w, cb.r.h, { sel: this.isFocus(cb) || this.ptr.in(cb.r), color: '#8a4ab0', size: 24 });
    // name + title
    const nk = easeOutBack(clamp((t - this.heroT) / 0.3, 0, 1));
    ctx.save(); ctx.translate(CX, 196); ctx.scale(0.8 + 0.2 * nk, 0.8 + 0.2 * nk);
    chunky(ctx, hero.name.toUpperCase(), 0, 0, 84, { maxWidth: 560 });
    ctx.restore();
    const thh = thaiName(id);
    if (thh) text(ctx, thh, CX, 254, { size: 32, font: 'body', weight: 900, color: '#ffe08a', stroke: '#120a10', sw: 6, maxWidth: 520 });
    text(ctx, `${hero.title}  ·  ${hero.role}`, CX, thh ? 292 : 258, { size: 26, font: 'body', weight: 800, color: '#f6ead0', stroke: '#120a10', sw: 6, maxWidth: 520 });
    classBadge(ctx, id, CX, 128, { size: 20, glow: true });
    // level + EXP
    const pr = heroExpProgress(h);
    const bx = CX - 210, by = FEET + 44, bw = 420;
    levelPill(ctx, h.level, bx - 46, by + 14, 26);
    expBar(ctx, bx + 14, by, bw, 28, pr.frac, { t, fill: '#b8f07a', star: false });
    text(ctx, pr.max ? 'MAX LEVEL' : `${pr.into} / ${pr.need} EXP`, bx + 14 + bw / 2, by + 14, { size: 20, font: 'body', weight: 800, color: '#fff8e0', stroke: '#2a1408', sw: 4 });
    text(ctx, h.level >= HERO_MAX_LEVEL ? 'Level 30 — the very top!' : `Camp heroes training on the dummy earn EXP (+1 a hit) · adventure to level up`, CX, by + 56, { size: 19, font: 'body', weight: 700, italic: true, color: '#cfc2a8', stroke: '#120a08', sw: 3, maxWidth: 560 });
    // set as my hero
    const u = this.ui.find((x) => x.id === 'sethero');
    const mine = this.p.heroId === id;
    if (this.locked(id)) {
      const sx = this.lockShake > 0 ? Math.sin(t * 60) * 8 * this.lockShake : 0;
      ctx.save(); ctx.translate(sx, 0);
      glow(ctx, CX, FEET - 200, 240, '#a04ae0', 0.3 + Math.sin(t * 3) * 0.06);
      iconImg(ctx, 'icons/hero_lock', CX, FEET - 210, 150, 'skull', '#c2361c');
      ctx.fillStyle = 'rgba(40,10,60,0.92)'; roundRect(ctx, u.r.x - 30, u.r.y, u.r.w + 60, u.r.h, 22); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = this.isFocus(u) || this.ptr.in(u.r) ? '#ffd23f' : '#c890ff'; ctx.stroke();
      const ex = isExploreHero(id);   // V8: recruited in Explore (Bonds 100% + Hero Tale)
      if (ex) exploreLockBadge(ctx, CX, FEET - 150, 220, null, { hint: false, icon: false });
      text(ctx, ex ? 'LOCKED · EXPLORE HERO' : 'LOCKED', CX, u.r.y + 24, { size: 28, color: '#ffe27a', stroke: '#1a0a24', sw: 5 });
      text(ctx, `Unlock: ${unlockHint(id)}`, CX, u.r.y + 54, { size: 21, font: 'body', weight: 800, color: ex ? '#ffd8c0' : '#f0d8ff', sw: 0, maxWidth: u.r.w + 40 });
      ctx.restore();
    } else if (mine) {
      ctx.save(); ctx.translate(CX, u.r.y + u.r.h / 2); ctx.rotate(-0.03);
      glow(ctx, 0, 0, 240, '#ffd23f', 0.22);
      ctx.fillStyle = '#7a4a0a'; roundRect(ctx, -170, -32, 340, 64, 14); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
      glyph(ctx, 'star', -128, 0, 30, '#ffd23f');
      text(ctx, 'MY HERO', 18, 1, { size: 36, color: '#fff3c4', stroke: '#2a1408', sw: 5 });
      ctx.restore();
      if (this.isFocus(u)) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,210,63,0.7)'; roundRect(ctx, u.r.x, u.r.y, u.r.w, u.r.h, 18); ctx.stroke(); }
    } else pillButton(ctx, 'Set as my hero', u.r.x, u.r.y, u.r.w, u.r.h, { sel: this.isFocus(u) || this.ptr.in(u.r), color: '#2e9447', size: 32 });
  }

  /** V8.1: a not-yet-found Explore hero: dark silhouette, '???', where to find them (no name / class / stats). */
  renderHiddenShowcase(ctx) {
    const t = this.t, id = this.heroId(), u = this.ui.find((x) => x.id === 'sethero');
    spotlight(ctx, CX, FEET, 220, '#5a3a8a', 0.7);
    glow(ctx, CX, FEET - 230, 300, '#7a5ab0', 0.14 + Math.sin(t * 2) * 0.04);
    drawShadow(ctx, CX, FEET, 100, 24, 0.5);
    drawSprite(ctx, `heroes/${id}_0`, CX, FEET, { h: 420 * heroDrawScale(id), sil: true });
    chunky(ctx, '???', CX, 196, 84, { maxWidth: 560 });
    text(ctx, 'An unknown hero', CX, 258, { size: 26, font: 'body', weight: 800, color: '#d8c8f0', stroke: '#120a10', sw: 6 });
    const sx = this.lockShake > 0 ? Math.sin(t * 60) * 8 * this.lockShake : 0;
    ctx.save(); ctx.translate(sx, 0);
    exploreLockBadge(ctx, CX, FEET - 210, 220, null, { hint: false });
    ctx.fillStyle = 'rgba(40,10,60,0.92)'; roundRect(ctx, u.r.x - 30, u.r.y, u.r.w + 60, u.r.h, 22); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = this.isFocus(u) || this.ptr.in(u.r) ? '#ffd23f' : '#c890ff'; ctx.stroke();
    text(ctx, 'NOT FOUND YET', CX, u.r.y + 24, { size: 28, color: '#ffe27a', stroke: '#1a0a24', sw: 5 });
    text(ctx, exploreHint(id), CX, u.r.y + 54, { size: 21, font: 'body', weight: 800, color: '#ffd8c0', sw: 0, maxWidth: u.r.w + 40 });
    ctx.restore();
  }
  /** V8.1: stats / skills stay hidden until the hero is found in Explore. */
  renderHiddenSheet(ctx) {
    panel(ctx, R.x, R.y, R.w, R.h, 'parchment', { seed: 43 });
    const cx = R.x + R.w / 2, cy = R.y + R.h / 2;
    glyph(ctx, 'eye', cx, cy - 120, 90, '#7a5ab0');
    chunky(ctx, '???', cx, cy - 10, 72);
    text(ctx, 'Find this hero in Explore to see their story, skills and stats.', cx, cy + 70, { size: 26, font: 'body', weight: 800, color: INK, sw: 0, maxWidth: R.w - 120 });
    text(ctx, 'Send parties out from the map table (X), raise their Bond to 100% and finish their Hero Tale.', cx, cy + 120, { size: 21, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, maxWidth: R.w - 120 });
  }

  renderSheet(ctx) {
    if (this.hidden()) { this.renderHiddenSheet(ctx); return; }
    const t = this.t, id = this.heroId(), h = heroData(this.p, id);
    panel(ctx, R.x, R.y, R.w, R.h, 'parchment', { seed: 43 });
    const now = computeStats(id, this.build(false)), nxt = computeStats(id, this.build(true));
    const pt = this.pendTotal(), apLeft = h.ap - pt;
    // ---- attributes
    sectionRule(ctx, 'Attributes', R.x + 30, R.y + 44, 360);
    const pill = (label, x, color) => {
      const w = measure(ctx, label, 22, 'display') + 30;
      ctx.fillStyle = color; roundRect(ctx, x - w, R.y + 28, w, 34, 17); ctx.fill();
      text(ctx, label, x - w / 2, R.y + 46, { size: 22, color: '#fff8e0', sw: 0 });
      return w;
    };
    const w1 = pill(`SK ${h.sk}`, R.x + R.w - 30, '#6a4a9a');
    pill(`AP ${apLeft}${pt ? ` (+${pt} placed)` : ''}`, R.x + R.w - 42 - w1, apLeft > 0 || pt ? '#c2361c' : '#7a6a58');
    PRIM.forEach(([k, label, desc, color], i) => {
      const y = R.y + 112 + i * 66;
      if (i % 2 === 0) { ctx.fillStyle = 'rgba(90,58,28,0.07)'; ctx.fillRect(R.x + 24, y - 30, R.w - 48, 60); }
      text(ctx, label, R.x + 44, y, { size: 32, color, stroke: '#fff8e6', sw: 4, align: 'left' });
      text(ctx, desc, R.x + 130, y + 1, { size: 19, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: 400 });
      text(ctx, String(nxt[k]), R.x + 630, y, { size: 34, color: this.pend[k] ? '#2f9a3c' : INK, sw: 0, align: 'right' });
      if (this.pend[k]) text(ctx, `+${this.pend[k]}`, R.x + 640, y - 18, { size: 18, color: '#2f9a3c', sw: 0, align: 'left' });
      for (const kind of ['minus', 'plus']) {
        const u = this.ui.find((x) => x.id === kind && x.k === k), r = u.r;
        const on = kind === 'plus' ? apLeft > 0 : this.pend[k] > 0;
        const foc = this.isFocus(u) || (!this.modal() && this.ptr.in(r));
        ctx.fillStyle = on ? (kind === 'plus' ? '#2e9447' : '#a0502a') : 'rgba(90,58,28,0.25)';
        roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
        ctx.lineWidth = foc ? 4 : 2.5; ctx.strokeStyle = foc ? '#ffd23f' : '#3a2412'; ctx.stroke();
        if (foc) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 50, '#ffd23f', 0.25);
        glyph(ctx, kind === 'plus' ? 'plus' : 'minus', r.x + r.w / 2, r.y + r.h / 2, 26, on ? '#fff8e0' : 'rgba(90,58,28,0.6)');
      }
    });
    for (const id2 of ['reset', 'confirm']) {
      const u = this.ui.find((x) => x.id === id2);
      pillButton(ctx, id2 === 'reset' ? 'Reset' : 'Confirm', u.r.x, u.r.y, u.r.w, u.r.h, { sel: this.isFocus(u) || (!this.modal() && this.ptr.in(u.r)), color: id2 === 'reset' ? '#a0502a' : '#2e9447', disabled: !pt, size: 28 });
    }
    text(ctx, '+2 AP and +1 SK every level', R.x + 44, R.y + 386, { size: 19, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left' });
    text(ctx, '(SK: skills coming soon)', R.x + 44, R.y + 410, { size: 17, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left' });
    // ---- derived stats
    const dtl = now.dmgType === 'magic' ? 'Deals MAGIC damage (M.ATK)' : 'Deals PHYSICAL damage (ATK)';
    sectionRule(ctx, 'Stats', R.x + 30, R.y + 456, R.w - 90 - measure(ctx, dtl, 18, 'body', 800));
    const cw = (R.w - 60) / 5;
    const shrine = shrineBonus(nxt, this.game.save && this.game.save.grace);
    SHEET.forEach(([key, label, fmt], i) => {
      const cx = R.x + 30 + (i % 5) * cw + cw / 2, cy = R.y + 500 + Math.floor(i / 5) * 76;
      ctx.fillStyle = 'rgba(90,58,28,0.09)'; roundRect(ctx, cx - cw / 2 + 5, cy - 22, cw - 10, 66, 12); ctx.fill();
      text(ctx, label, cx, cy - 6, { size: 18, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
      const v = nxt[key], d = v - now[key];
      const changed = Math.abs(d) > 1e-6;
      const sb = shrine[key] || 0;   // Shrine bonus (green "+N"), applied in every world by modifiers.js
      if (sb > 0) {
        const vs = fmt(v), bs = key === 'crit' ? `+${Math.round(sb * 1000) / 10}%` : `+${sb}`, wv = measure(ctx, vs, 30, 'display'), wb = measure(ctx, bs, 22, 'display');
        const x0 = cx - (wv + 6 + wb) / 2;
        text(ctx, vs, x0, cy + 24, { size: 30, color: changed ? (better(key, d) ? '#2f9a3c' : '#c2361c') : INK, sw: 0, align: 'left' });
        text(ctx, bs, x0 + wv + 6, cy + 26, { size: 22, color: '#1fa83a', stroke: '#f6ffe8', sw: 3, align: 'left' });
      } else text(ctx, fmt(v), cx, cy + 24, { size: 30, color: changed ? (better(key, d) ? '#2f9a3c' : '#c2361c') : INK, sw: 0 });
      if (key === 'lds') text(ctx, `${nxt.summons} summon${nxt.summons === 1 ? '' : 's'}`, cx, cy + 50, { size: 15, font: 'body', weight: 800, color: nxt.summons ? '#1e8c82' : INK_SOFT, sw: 0 });
    });
    if (shrine.hp || shrine.atk || shrine.matk || shrine.crit || shrine.def || shrine.mdef) {
      const r1 = (v) => Math.round(v * 1000) / 10;
      const lg = `+N = บัฟ (HP +${r1(shrine.hpPct)}%, damage +${r1(shrine.dmgPct)}%${shrine.defPct ? `, DEF +${r1(shrine.defPct)}%` : ''}${shrine.mdefPct ? `, M.DEF +${r1(shrine.mdefPct)}%` : ''}${shrine.crit ? `, crit +${r1(shrine.crit)}%` : ''}, all heroes)`;
      ctx.fillStyle = '#1fa83a'; roundRect(ctx, R.x + 40, R.y + 629, 22, 14, 7); ctx.fill();
      text(ctx, lg, R.x + 70, R.y + 637, { size: 16, font: 'body', weight: 800, italic: true, color: '#1e7a2e', sw: 0, align: 'left', maxWidth: R.w - 110 });
    }
    text(ctx, dtl, R.x + R.w - 34, R.y + 456, { size: 18, font: 'body', weight: 800, italic: true, color: now.dmgType === 'magic' ? '#4a2a9a' : '#8a2a10', sw: 0, align: 'right' });
    this.renderEquip(ctx, R.y + 660);
  }

  /** Equipment + pet slots (rects from this.ui 'slot') under a section rule at ruleY, + the focused slot's summary line. */
  renderEquip(ctx, ruleY) {
    const t = this.t, h = heroData(this.p, this.heroId());
    sectionRule(ctx, 'Equipment & Pet', R.x + 30, ruleY, R.w - 60);
    this.ui.filter((u) => u.id === 'slot').forEach((u) => {
      const r = u.r, foc = this.isFocus(u) || (!this.modal() && this.ptr.in(r));
      if (foc) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 80, '#ffd23f', 0.3);
      if (u.s === 'pet') {
        const pet = h.pet && PETS[h.pet];
        ctx.fillStyle = pet ? rgba(pet.color, 0.35) : 'rgba(40,28,20,0.85)'; roundRect(ctx, r.x, r.y, r.w, r.h, 13); ctx.fill();
        ctx.lineWidth = foc ? 4 : 2.5; ctx.strokeStyle = foc ? '#ffd23f' : pet ? pet.dark : 'rgba(160,136,96,0.6)'; ctx.stroke();
        if (pet) drawPet(ctx, h.pet, r.x + r.w / 2, r.y + r.h - 8, { h: r.h * 0.8, frame: Math.floor(t * 1.5) % 4 === 3 ? 2 : 0 });
        else glyph(ctx, 'heart', r.x + r.w / 2, r.y + r.h / 2, 34, 'rgba(230,207,150,0.4)');
        text(ctx, pet ? pet.name : 'Pet', r.x + r.w / 2, r.y + r.h + 18, { size: 18, font: 'body', weight: 800, color: pet ? '#7a2a10' : INK_SOFT, sw: 0, maxWidth: r.w + TGAP - 4 });
        return;
      }
      const hw = huntWorn(this.p, this.heroId()).find((g) => g.slot === u.s);   // a worn hunt piece (game/hunt_equip.js)
      const it = hw ? huntTile(hw.id) : itemByUid(this.p, h.equip[u.s]);
      itemTile(ctx, it, r.x, r.y, r.w, { sel: foc, glowT: t });
      if (!it) text(ctx, '+', r.x + r.w / 2, r.y + r.h / 2, { size: 40, color: 'rgba(230,207,150,0.35)', sw: 0 });
      const nNew = inventoryOf(this.p).equipment.reduce((a, e) => a + (e.slot === u.s && e.isNew ? 1 : 0), 0);
      if (nNew) newDot(ctx, r.x + r.w - 6, r.y + 4, nNew, t, 12);   // NEW pieces for this slot in the bag
      text(ctx, SLOT_NAMES[u.s], r.x + r.w / 2, r.y + r.h + 18, { size: 18, font: 'body', weight: 800, color: it ? INK : INK_SOFT, sw: 0, maxWidth: r.w + TGAP - 4 });
    });
    // focused slot: one-line summary
    const fu = this.ui[this.focus];
    let line = 'กดช่องเพื่อใส่อุปกรณ์ (ชุดผ้าเหลือง / ของพื้นฐาน Lv 1)  ·  อาวุธต้องตรงอาชีพ';
    if (fu && fu.id === 'slot') {
      if (fu.s === 'pet') line = h.pet ? `${PETS[h.pet].name}: ${petLines(h.pet).join('  ')}` : 'No pet: pick Mochi, Sparky, Hoot - or a +1 Summon pet from Neko';
      else if (huntWorn(this.p, this.heroId()).find((g) => g.slot === fu.s)) { const g = huntWorn(this.p, this.heroId()).find((q) => q.slot === fu.s), op = (wornOpts(this.p, this.heroId(), g.slot, g.id) || []).filter(Boolean); line = `${g.th}  ·  ${gearLine(g)}${relicSkillOf(g.id) ? `  ·  สกิล: ${relicSkillOf(g.id).th} (ทุก 30 วิ)` : ''}${op.length ? '  ·  ' + op.map((q) => optionText(q, isThai())).join(' / ') : ''}`; }
      else { const it = itemByUid(this.p, h.equip[fu.s]); line = it ? `${it.rarity.toUpperCase()}  ` + Object.entries(it.stats).map(([kk, v]) => `${kk === 'aspd' ? 'ASPD ' + v.toFixed(2) + 's' : kk.toUpperCase() + ' +' + v}`).join('  ') : `Empty ${SLOT_NAMES[fu.s]} slot`; }
    }
    text(ctx, line, R.x + R.w / 2, ruleY + 164, { size: 20, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, maxWidth: R.w - 60 });
  }

  // ------------------------------------------------------------------ MyTeam Warlords tabs (stat page design 4)
  /** สถานะ: 8 base stats (2 columns, - / +), AP pill, Reset / Confirm, 14 combat stat tiles, equipment row. */
  renderSheet8(ctx) {
    const id = this.heroId(), h = heroData(this.p, id), pt = this.pend8Total(), apLeft = h.ap - pt;
    panel(ctx, R.x, R.y, R.w, R.h, 'parchment', { seed: 43 });
    const now = battleSheet(this.p, id), nxt = battleSheet(this.p, id, this.pend8);   // gear included = the numbers that hit (profile.battleSheet)
    sectionRule(ctx, 'ค่าหลัก (Attributes)', R.x + 30, R.y + 44, 420);
    const pw = measure(ctx, `แต้ม ${apLeft}`, 22, 'body', 800) + 34;
    ctx.fillStyle = apLeft > 0 || pt ? '#c2361c' : '#7a6a58'; roundRect(ctx, R.x + R.w - 30 - pw, R.y + 28, pw, 34, 17); ctx.fill();
    text(ctx, `แต้ม ${apLeft}${pt ? ` (+${pt})` : ''}`, R.x + R.w - 30 - pw / 2, R.y + 46, { size: 22, font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
    BASE8.forEach((k, i) => {
      const [th, gives, col] = STAT8[k], x = R.x + S8.col[i % 2], y = R.y + S8.y0 + Math.floor(i / 2) * S8.row;
      ctx.fillStyle = 'rgba(90,58,28,0.08)'; roundRect(ctx, x, y - 27, S8.w, 54, 12); ctx.fill();
      text(ctx, k, x + 12, y, { size: 28, color: col, stroke: '#fff8e6', sw: 4, align: 'left' });
      text(ctx, th, x + 84, y - 9, { size: 20, font: 'body', weight: 800, color: INK, sw: 0, align: 'left' });
      text(ctx, gives, x + 84, y + 13, { size: 13, font: 'body', weight: 700, color: INK_SOFT, sw: 0, align: 'left', maxWidth: S8.w - 230 });
      text(ctx, fmt8(nxt[k], k), x + S8.w - 116, y + 1, { size: 30, color: this.pend8[k] ? '#2f9a3c' : INK, sw: 0, align: 'right' });
      if (this.pend8[k]) text(ctx, `+${this.pend8[k]}`, x + S8.w - 116, y - 22, { size: 15, color: '#2f9a3c', sw: 0, align: 'right' });
      for (const kind of ['minus', 'plus']) {
        const u = this.ui.find((q) => q.id === kind && q.k === k);
        if (!u) continue;
        const r = u.r, on = kind === 'plus' ? apLeft > 0 : this.pend8[k] > 0, foc = this.isFocus(u) || (!this.modal() && this.ptr.in(r));
        ctx.fillStyle = on ? (kind === 'plus' ? '#2e9447' : '#a0502a') : 'rgba(90,58,28,0.22)';
        roundRect(ctx, r.x, r.y, r.w, r.h, 11); ctx.fill();
        ctx.lineWidth = foc ? 4 : 2.5; ctx.strokeStyle = foc ? '#ffd23f' : '#3a2412'; ctx.stroke();
        glyph(ctx, kind, r.x + r.w / 2, r.y + r.h / 2, 22, on ? '#fff8e0' : 'rgba(90,58,28,0.55)');
      }
    });
    for (const id2 of ['reset', 'confirm']) {
      const u = this.ui.find((q) => q.id === id2);
      if (u) pillButton(ctx, id2 === 'reset' ? 'ล้างแต้ม' : 'ยืนยัน', u.r.x, u.r.y, u.r.w, u.r.h, { sel: this.isFocus(u) || (!this.modal() && this.ptr.in(u.r)), color: id2 === 'reset' ? '#a0502a' : '#2e9447', disabled: !pt, size: 26 });
    }
    text(ctx, 'เลเวลขึ้นได้ +2 แต้ม', R.x + 44, R.y + 377, { size: 18, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left' });
    // combat stats (7 x 2 tiles), green = what the placed points add
    sectionRule(ctx, 'ค่ารอง (Stats)', R.x + 30, R.y + 432, 380);
    text(ctx, 'รวมไอเทม + ติดตัว + บัฟแล้ว · ใช้ในการต่อสู้', R.x + R.w - 34, R.y + 432, { size: 16, font: 'body', weight: 800, italic: true, color: '#2f6a2c', sw: 0, align: 'right' });
    const cw = (R.w - 60) / 7;
    // user 2026-11-08 ("อัพแล้วไม่เห็นค่าพลังเพิ่มขึ้น"): the Buff levels always worked in battle, this page just never showed them. Same formula as the fight (stats.js shrineBonus / modifiers.js).
    const buff = shrineBonus({ hp: nxt.MaxHP, atk: nxt.Damage, matk: nxt['M.Dmg'], def: nxt.Armor, mdef: nxt['M.Def'] }, this.game.save && this.game.save.grace);
    const buffOf = { MaxHP: buff.hp, Damage: buff.atk, 'M.Dmg': buff.matk, Armor: buff.def, 'M.Def': buff.mdef, Critical: Math.round((buff.crit || 0) * 1000) / 10 };
    COMBAT8.forEach(([key, label], i) => {
      const cx = R.x + 30 + (i % 7) * cw + cw / 2, cy = R.y + 478 + Math.floor(i / 7) * 74;
      ctx.fillStyle = 'rgba(90,58,28,0.1)'; roundRect(ctx, cx - cw / 2 + 4, cy - 22, cw - 8, 64, 11); ctx.fill();
      text(ctx, label, cx, cy - 7, { size: 15, font: 'body', weight: 800, color: INK_SOFT, sw: 0, maxWidth: cw - 12 });
      const d = nxt[key] - now[key];
      const bv = key === 'Damage' || key === 'M.Dmg' ? (nxt[key] > 0 ? buffOf[key] : 0) : (buffOf[key] || 0);
      text(ctx, fmt8(nxt[key] + bv, key), cx, cy + 20, { size: 25, color: Math.abs(d) > 1e-6 ? '#2f9a3c' : INK, sw: 0 });
      if (bv > 0) text(ctx, key === 'Critical' ? `+${bv}%` : `+${bv}`, cx + cw / 2 - 10, cy - 7, { size: 14, font: 'body', weight: 800, color: '#1fa83a', sw: 0, align: 'right' });
      if (key === 'ASPD' && nxt.aspdFaster > 0) text(ctx, `-${nxt.aspdFaster.toFixed(2)}s`, cx + cw / 2 - 10, cy - 7, { size: 14, font: 'body', weight: 800, color: '#6a2aa0', sw: 0, align: 'right' });   // Blacksmith option: basic attacks faster
    });
    this.renderEquip(ctx, R.y + 660);
  }
  /** ติดตัว: the hero's 3 traits (former job + 2 personalities) as big cards with the trait icon. */
  renderTraitTab(ctx) {
    const id = this.heroId(), tr = heroTraits(this.p, id);
    panel(ctx, R.x, R.y, R.w, R.h, 'parchment', { seed: 43 });
    sectionRule(ctx, 'Trait ติดตัว', R.x + 30, R.y + 44, 300);
    text(ctx, tr && tr.pet ? 'อาชีพเก่า 1 + นิสัย 1 + สัตว์เลี้ยง' : 'อาชีพเก่า 1 + นิสัย 2 · สุ่มตอนได้ตัวละคร', R.x + R.w - 34, R.y + 46, { size: 17, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0, align: 'right' });
    if (!tr) {
      glyph(ctx, 'star', R.x + R.w / 2, R.y + 330, 80, 'rgba(90,58,28,0.35)');
      text(ctx, 'ฮีโร่ตัวนี้ยังไม่มี trait', R.x + R.w / 2, R.y + 430, { size: 28, font: 'body', weight: 800, color: INK, sw: 0 });
      text(ctx, 'trait สุ่มให้ตัวหลัก (อาชีพที่เลือกตอนสร้างตัว) และตัวละครที่ได้มาใหม่', R.x + R.w / 2, R.y + 470, { size: 20, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, maxWidth: R.w - 80 });
      return;
    }
    const pet = tr.pet ? petOf(id) : null;
    [[tr.background, 'อาชีพเก่า'], [tr.personality[0], 'นิสัย'], pet ? [null, 'สัตว์เลี้ยง'] : [tr.personality[1], 'นิสัย']].forEach(([tid, lab], i) => {
      const T = tid ? traitInfo(tid) : { name: pet.name, en: '', detail: pet.desc, status: 'สัตว์เลี้ยงคู่ใจ · แทน trait 1 ช่อง', icon: pet.art, pet: true };
      const x = R.x + 30, y = R.y + 84 + i * 250, w = R.w - 60, hgt = 232;
      ctx.fillStyle = 'rgba(255,250,236,0.75)'; roundRect(ctx, x, y, w, hgt, 16); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#c8a878'; ctx.stroke();
      const s = 200;
      ctx.save(); roundRect(ctx, x + 16, y + 16, s, s, 16); ctx.clip();
      if (T.pet) { ctx.fillStyle = '#3a2e22'; ctx.fillRect(x + 16, y + 16, s, s); if (T.icon && assets.has(T.icon)) drawSprite(ctx, T.icon, x + 16 + s / 2, y + 16 + s - 10, { h: s * 0.8 }); }   // the pet itself
      else if (assets.has(T.icon)) ctx.drawImage(assets.img(T.icon), x + 16, y + 16, s, s); else { ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x + 16, y + 16, s, s); }
      ctx.restore(); ctx.lineWidth = 4; ctx.strokeStyle = '#1a0d06'; roundRect(ctx, x + 16, y + 16, s, s, 16); ctx.stroke();
      const tx = x + s + 40;
      text(ctx, lab, tx, y + 34, { size: 19, font: 'body', weight: 800, color: '#a0300f', sw: 0, align: 'left' });
      text(ctx, T.name, tx, y + 72, { size: 38, font: 'body', weight: 800, color: '#5a2a08', sw: 0, align: 'left' });
      text(ctx, T.en, tx + measure(ctx, T.name, 38, 'body', 800) + 14, y + 76, { size: 18, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: T.pet ? undefined : Math.max(40, x + w - 262 - tx - measure(ctx, T.name, 38, 'body', 800) - 14) });
      wrapText(ctx, T.detail, tx, y + 116, w - s - 70, 28, { size: 21, weight: 700, color: INK, maxLines: 2 });
      const sw2 = measure(ctx, T.status, 18, 'body', 800) + 26;
      ctx.fillStyle = '#2e9447'; roundRect(ctx, tx, y + hgt - 52, sw2, 32, 10); ctx.fill();
      text(ctx, T.status, tx + sw2 / 2, y + hgt - 35, { size: 18, font: 'body', weight: 800, color: '#fff', sw: 0 });
      const bu = !T.pet && this.ui.find((u) => u.id === 'retrait' && u.slot === i);
      if (bu) {   // the re-roll button, top right of the card
        const r = bu.r, cx = r.x + r.w / 2, cy = r.y + r.h / 2, hot = this.isFocus(bu), armed = this.retraitArm === id + ':' + i;
        if (hot || armed) glow(ctx, cx, cy, 140, '#ffb84a', 0.32);
        if (assets.has('ui/go_btn')) drawSprite(ctx, 'ui/go_btn', cx, cy, { h: r.h * (hot ? 1.05 : 1), ay: 0.5, raw: true });
        const ty = cy + r.h * 0.093, lab = armed ? 'ยืนยัน' : 'สุ่มใหม่', n = String(traitRerollPrice()), lw = measure(ctx, lab, 20, 'body', 900), nw = measure(ctx, n, 20, 'body', 900), tot = lw + 10 + 24 + 4 + nw, x0 = cx - tot / 2;
        text(ctx, lab, x0, ty, { size: 20, font: 'body', weight: 900, color: '#ffe89a', stroke: '#4a0c08', sw: 4, align: 'left' });
        if (assets.has('items/star_token')) drawSprite(ctx, 'items/star_token', x0 + lw + 22, ty, { h: 26, ay: 0.5, raw: true });
        text(ctx, n, x0 + lw + 38, ty, { size: 20, font: 'body', weight: 900, color: '#ffe89a', stroke: '#4a0c08', sw: 4, align: 'left' });
      }
    });
  }
  /** อุปกรณ์: the equipment + pet slots on their own page. */
  renderGearTab(ctx) {
    panel(ctx, R.x, R.y, R.w, R.h, 'parchment', { seed: 43 });
    this.renderEquip(ctx, R.y + 90);
    const du = this.ui.find((x) => x.id === 'dismiss');
    if (du) this.renderDismiss(ctx, du);
  }

  /** ไล่ออกจากทัพ: a divider, what happens, and a red-lacquer button with a gold rim (pulses on hover / focus). */
  renderDismiss(ctx, u) {
    const r = u.r, on = this.isFocus(u) || this.ptr.in(r), t = this.t, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    ctx.fillStyle = 'rgba(90,58,28,0.3)'; ctx.fillRect(R.x + 40, r.y - 74, R.w - 80, 2);
    text(ctx, 'ส่งขุนพลกลับบ้าน · ของทุกชิ้นจะถูกถอดกลับเข้ากระเป๋า', cx, r.y - 40, { size: 21, font: 'body', weight: 800, color: '#7a4a2a', sw: 0 });
    const s = on ? 1.03 + Math.sin(t * 6) * 0.015 : 1;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
    if (on) glow(ctx, 0, 0, r.w * 0.75, '#ff5a3a', 0.35);
    roundRect(ctx, -r.w / 2 - 6, -r.h / 2 - 6, r.w + 12, r.h + 12, r.h / 2 + 6); ctx.fillStyle = '#3a1406'; ctx.fill();   // dark outer rim
    const g = ctx.createLinearGradient(0, -r.h / 2, 0, r.h / 2);
    g.addColorStop(0, on ? '#e0402a' : '#b8281e'); g.addColorStop(0.55, on ? '#a01c14' : '#8a1a12'); g.addColorStop(1, '#5a0c08');
    roundRect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, r.h / 2); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = on ? '#ffe08a' : '#d9b45a'; ctx.stroke();   // gold rim
    roundRect(ctx, -r.w / 2 + 14, -r.h / 2 + 7, r.w - 28, r.h * 0.32, r.h * 0.16); ctx.fillStyle = 'rgba(255,220,180,0.25)'; ctx.fill();   // lacquer shine
    for (const sx of [-1, 1]) {   // gold studs at the ends
      ctx.beginPath(); ctx.arc(sx * (r.w / 2 - 30), 0, 9, 0, Math.PI * 2); ctx.fillStyle = '#ffd86a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#6a3a0a'; ctx.stroke();
    }
    text(ctx, 'ไล่ออกจากทัพ', 0, 2, { size: 34, color: '#fff3d8', stroke: '#3a0a04', sw: 6 });
    ctx.restore();
  }

  renderPick(ctx) {
    const pk = this.pick, t = this.t, id = this.heroId(), h = heroData(this.p, id);
    ctx.fillStyle = 'rgba(6,3,8,0.66)'; ctx.fillRect(0, 0, W, H);
    const k = easeOutBack(clamp(pk.t / 0.25, 0, 1));
    ctx.save(); ctx.translate(W / 2, PICK.y + PICK.h / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -(PICK.y + PICK.h / 2));
    panel(ctx, PICK.x, PICK.y, PICK.w, PICK.h, 'parchment', { seed: 44 });
    const title = pk.slot === 'pet' ? `Choose a pet for ${heroInfo(id).name}` : `${SLOT_NAMES[pk.slot]} for ${heroInfo(id).name}`;
    ink(ctx, title, W / 2, PICK.y + 54, 42, { font: 'display', weight: 400, color: '#5a3a1c' });
    pk.closeR = backButton(ctx, PICK.x + PICK.w - 40, PICK.y + 40, 30, this.ptr.in({ x: PICK.x + PICK.w - 70, y: PICK.y + 10, w: 60, h: 60 }));
    pk.rects = []; pk.rectIdx = [];
    if (pk.slot === 'pet') {
      // V5: 7 options (no pet + 6 pets) -> 2 rows of 4 compact cards; <= 4 options keep the tall single row
      const n = pk.opts.length, C = petCols(n), compact = C < n;
      // cards shrink to fit the panel when there are many pets (user 2026-10-18: 10 pets overflowed the frame)
      const gap = compact ? 22 : 30, cw = Math.min(300, Math.floor((PICK.w - 70 - (C - 1) * gap) / C)), ch = compact ? 296 : 600, rgap = 14, fk = Math.min(1, cw / 300);
      const y00 = PICK.y + (compact ? 96 : 110), pages = petPages(n);
      pk.scroll = clamp(pk.scroll, 0, pages - 1);
      pk.opts.forEach((o, i) => {
        if (petPageOf(i, n) !== pk.scroll) return;   // more pets than fit: one page at a time (user 2026-11-05: the cards were squeezed on top of each other)
        const col = i % C, rowAll = Math.floor(i / C), inRow = Math.min(C, n - rowAll * C), row = rowAll % PET_ROWS;
        const x0 = W / 2 - (inRow * cw + (inRow - 1) * gap) / 2, y0 = y00 + row * (ch + rgap);
        const x = x0 + col * (cw + gap), sel = i === pk.sel, r = { x, y: y0, w: cw, h: ch };
        pk.rects.push(r); pk.rectIdx.push(i);
        const pd = o.pet && PETS[o.pet];
        if (sel) glow(ctx, x + cw / 2, y0 + ch * 0.37, compact ? 180 : 260, pd ? pd.color : '#ffd23f', 0.35);
        ctx.fillStyle = sel ? 'rgba(255,240,200,0.75)' : 'rgba(90,58,28,0.12)'; roundRect(ctx, x, y0, cw, ch, 22); ctx.fill();
        ctx.lineWidth = sel ? 5 : 2.5; ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(90,58,28,0.4)'; ctx.stroke();
        const fy = compact ? y0 + 150 : y0 + 270, ny = compact ? y0 + 182 : y0 + 316, ly = compact ? y0 + 214 : y0 + 366, lh = compact ? 24 : 32;
        if (pd) {
          const hop = sel ? Math.abs(Math.sin(t * 4)) * (compact ? 14 : 24) : 0;
          drawShadow(ctx, x + cw / 2, fy, compact ? 44 : 60, compact ? 12 : 16, 0.4);
          drawPet(ctx, o.pet, x + cw / 2, fy - hop - (pd.flies ? (compact ? 12 : 20) : 0), { h: compact ? 112 : 190, frame: sel ? (hop > 6 ? 1 : 2) : 0 });
          chunky(ctx, pd.name, x + cw / 2, ny, compact ? Math.round(36 * Math.max(0.8, fk)) : 46, { maxWidth: cw - 16 });
          const pl = petLines(o.pet);
          if (compact) text(ctx, pl.join('  '), x + cw / 2, ly, { size: Math.round(21 * Math.max(0.85, fk)), color: '#2f6a2c', sw: 0, maxWidth: cw - 16 });
          else {
            pl.forEach((l, j) => text(ctx, l, x + cw / 2, ly + j * lh, { size: 26, color: '#2f6a2c', sw: 0 }));
            wrapPet(ctx, descT(pd.desc), x + cw / 2, ly + pl.length * lh + 14, cw - 30);
          }
        } else {
          glyph(ctx, 'minus', x + cw / 2, compact ? y0 + 104 : y0 + 190, compact ? 60 : 80, 'rgba(90,58,28,0.5)');
          chunky(ctx, 'No pet', x + cw / 2, ny, compact ? Math.round(36 * Math.max(0.8, fk)) : 46, { maxWidth: cw - 16 });
          text(ctx, 'Travel light', x + cw / 2, compact ? ly : y0 + 370, { size: compact ? 19 : 22, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 });
        }
        if ((h.pet || null) === (o.pet || null)) text(ctx, 'EQUIPPED', compact ? x + cw - 62 : x + cw / 2, y0 + (compact ? 24 : 30), { size: compact ? 18 : 22, color: '#8a5a0a', sw: 0 });
        if (pd) {
          // V4 copies: "x2 (1 free)" + the heads of the heroes wearing it
          const n = petCount(this.p, o.pet), free = petFree(this.p, o.pet), users = petUsers(this.p, o.pet);
          const cy = y0 + ch - (compact ? 30 : 38);
          ctx.fillStyle = n < 1 ? 'rgba(122,42,28,0.85)' : free > 0 ? 'rgba(46,148,71,0.9)' : 'rgba(138,90,10,0.9)'; roundRect(ctx, x + 18, cy - 20, cw - 36, 40, 20); ctx.fill();
          text(ctx, n < 1 ? (cw < 260 ? 'Not owned' : "Not owned — Neko's shop") : `x${n} (${free} free)`, x + cw / 2, cy + 1, { size: 22, color: '#fff8e0', stroke: '#1a0d06', sw: 3, maxWidth: cw - 50 });
          users.slice(0, Math.max(3, Math.floor((cw - 40) / 36))).forEach((hid, j) => heroHead(ctx, hid, x + 34 + j * 36, y0 + (compact ? 48 : 66), compact ? 14 : 16, { ring: hid === id ? '#4ae070' : '#ffd23f' }));
          if (n >= 1 && free < 1 && (h.pet || null) !== o.pet) text(ctx, `Picking moves it from ${heroInfo(users[0]).name}`, x + cw / 2, cy - 36, { size: 16, font: 'body', weight: 800, italic: true, color: '#8a5a0a', sw: 0, maxWidth: cw - 30 });
        }
      });
      pk.pageR = null;
      if (pages > 1) {   // page arrows along the bottom of the panel
        const py = y00 + PET_ROWS * ch + rgap + 19, cx = W / 2, s = 18, prev = { x: cx - 130, y: py - 22, w: 60, h: 44 }, next = { x: cx + 70, y: py - 22, w: 60, h: 44 };
        pk.pageR = { prev, next };
        for (const [r, dir] of [[prev, -1], [next, 1]]) {
          const hot = this.ptr.in(r), ax = r.x + r.w / 2;
          ctx.beginPath(); ctx.moveTo(ax + dir * s, py); ctx.lineTo(ax - dir * s * 0.7, py - s); ctx.lineTo(ax - dir * s * 0.7, py + s); ctx.closePath();
          ctx.fillStyle = hot ? '#ffd23f' : '#c98a2a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#5a3a1c'; ctx.stroke();
        }
        text(ctx, `${pk.scroll + 1} / ${pages}`, cx, py + 1, { size: 26, font: 'body', weight: 800, color: '#5a3a1c', sw: 0 });
      }
    } else {
      const C = PICK.cols, ts = PICK.ts, gap = PICK.gap, gx = PICK.x + 50, gy = PICK.y + 110;
      const eqMap = equippedMap(this.p);
      if (!pk.opts.length) ink(ctx, `ยังไม่มี${SLOT_NAMES[pk.slot]}ในกระเป๋า — ชนะด่านบทที่ 1 หรือคราฟชุดผ้าเหลืองที่ช่างตีเหล็ก`, PICK.x + 420, PICK.y + 300, 24, { italic: true, color: INK_SOFT, maxWidth: 700 });
      if (this.pickTip) { ink(ctx, this.pickTip, W / 2, PICK.y + PICK.h - 40, 22, { color: '#5a3a1c', maxWidth: PICK.w - 80 }); this.pickTip = null; }
      const first = pk.scroll * C, last = Math.min(pk.opts.length, first + C * PICK.rows);
      for (let i = first; i < last; i++) {
        const o = pk.opts[i], c = (i - first) % C, row = Math.floor((i - first) / C);
        const x = gx + c * (ts + gap), y = gy + row * (ts + 34), sel = i === pk.sel;
        pk.rects.push({ x, y, w: ts, h: ts }); pk.rectIdx.push(i);
        if (o.remove) {
          ctx.fillStyle = sel ? 'rgba(194,54,28,0.3)' : 'rgba(90,58,28,0.15)'; roundRect(ctx, x, y, ts, ts, 14); ctx.fill();
          ctx.lineWidth = sel ? 4 : 2.5; ctx.strokeStyle = sel ? '#ffd23f' : '#a0502a'; ctx.stroke();
          glyph(ctx, 'minus', x + ts / 2, y + ts / 2 - 6, 40, '#a0502a');
          text(ctx, 'Remove', x + ts / 2, y + ts + 15, { size: 17, font: 'body', weight: 800, color: '#a0502a', sw: 0 });
          continue;
        }
        if (o.hunt) {   // a hunt piece tile: icon, name, worn / free / other job
          const hp = huntPiece(o.hunt), onHim = o.by === id, ok = canWearHunt(id, o.hunt).ok;
          if (sel) glow(ctx, x + ts / 2, y + ts / 2, ts, '#ffd23f', 0.3);
          itemTile(ctx, huntTile(o.hunt), x, y, ts, { sel, glowT: t, faded: !ok });
          if (huntGlows(huntPiece(o.hunt))) glow(ctx, x + ts / 2, y + ts / 2, ts * 0.7, '#ffd84a', 0.18);
          if (o.by && !onHim) heroHead(ctx, o.by, x + ts - 12, y + 12, 12, { ring: '#4ae070' });   // worn by another general (click = move it here)
          const lab = onHim ? 'สวมใส่อยู่' : !ok ? 'ต่างอาชีพ' : o.by ? 'สวมใส่อยู่: ' + heroInfo(o.by).name : hp.th;
          text(ctx, lab, x + ts / 2, y + ts + 15, { size: 15, font: 'body', weight: 800, color: onHim ? '#2f9a3c' : !ok ? '#c2361c' : o.by ? '#8a5a0a' : '#5a3a1c', sw: 0, maxWidth: ts + gap - 4 });
          if (o.op.length) {   // this copy's Blacksmith options on its own tile (user 2026-11-09: "ชิ้นไหนออฟชั่นอะไร จะได้เลือกใส่ถูก")
            const lh = 20, sh = o.op.length * lh + 6, sy = y + ts - sh - 3;
            ctx.fillStyle = 'rgba(38,14,60,0.86)'; roundRect(ctx, x + 3, sy, ts - 6, sh, 8); ctx.fill();
            o.op.forEach((q, j) => text(ctx, optionText(q), x + ts / 2, sy + 13 + j * lh, { size: 16, font: 'body', weight: 800, color: '#ecd4ff', sw: 0, maxWidth: ts - 12 }));
          }
          if (sel) this.pickTip = `${hp.th}  ·  ${gearLine(hp)}${o.by && !onHim ? '  ·  ใส่อยู่: ' + heroInfo(o.by).name + ' (กด = ย้ายมาใส่)' : ''}`;
          continue;
        }
        const who = eqMap.get(o.item.uid);
        if (sel) glow(ctx, x + ts / 2, y + ts / 2, ts, '#ffd23f', 0.3);
        const ce = canHeroEquip(this.p, id, o.item), bad = ce && ce.ok === false;   // V10: class / level rule
        itemTile(ctx, o.item, x, y, ts, { sel, glowT: t, faded: bad || (!!who && who !== id), fresh: isNew(this.p, o.item), freshLeft: true });
        if (bad) iconImg(ctx, 'icons/hero_lock', x + ts - 14, y + 14, 24, 'skull', '#c2361c');
        if (bad && !who) {   // V10.1: why it is locked, under the tile ("Lv 10" / "Gunner only" / "Other class")
          const cl = gearClasses(o.item);
          const lab = ce.reason === 'level' ? `Lv ${gearLevel(o.item)}` : cl.length === 1 ? `${CLASS_NAMES[cl[0]] || cl[0]} only` : 'Other class';
          text(ctx, lab, x + ts / 2, y + ts + 15, { size: 15, font: 'body', weight: 800, color: '#c2361c', sw: 0, maxWidth: ts + gap - 4 });
        }
        if (who) {
          heroHead(ctx, who, x + ts - 16, y + 16, 14, { ring: who === id ? '#4ae070' : '#ffd23f' });
          text(ctx, who === id ? 'WORN' : 'EQUIPPED', x + ts / 2, y + ts + 15, { size: 15, color: who === id ? '#2f9a3c' : '#8a5a0a', sw: 0 });
        }
      }
      const rowsAll = Math.ceil(pk.opts.length / C);
      if (rowsAll > PICK.rows) {
        const sx = gx + C * (ts + gap) + 4, sh = PICK.rows * (ts + 34) - 34;
        ctx.fillStyle = 'rgba(90,58,28,0.2)'; roundRect(ctx, sx, gy, 10, sh, 5); ctx.fill();
        const kh = sh * PICK.rows / rowsAll, ky = gy + (sh - kh) * (pk.scroll / Math.max(1, rowsAll - PICK.rows));
        ctx.fillStyle = '#a0703c'; roundRect(ctx, sx, ky, 10, kh, 5); ctx.fill();
      }
      // tooltip + compare
      const o = pk.opts[pk.sel];
      const cur = itemByUid(this.p, h.equip[pk.slot]);
      const cx = PICK.x + PICK.w - 560;
      if (o && o.item) itemCard(ctx, o.item, cx, PICK.y + 104, 520, { compare: cur, wornBy: eqMap.get(o.item.uid) || null, hero: id, heroLevel: heroData(this.p, id).level });
      else if (o && o.hunt) { const en = itemByUid(this.p, o.uid), wearing = o.by !== id && itemByUid(this.p, `huntw:${id}:${pk.slot}`); if (en) itemCard(ctx, en, cx, PICK.y + 104, 520, { compare: wearing || null, wornBy: o.by || null }); }
      else if (o && o.remove && cur) { ink(ctx, 'Take off:', cx + 260, PICK.y + 96, 26, { color: INK_SOFT }); itemCard(ctx, cur, cx, PICK.y + 120, 520, { wornBy: id }); }
    }
    ctx.restore();
  }
}

/** Pet picker columns: one row up to 4 options, else 2 rows. */
function petCols(n) { return n <= 4 ? n : n <= PET_PER_PAGE ? Math.ceil(n / 2) : PET_COLS; }
/** The pet picker pages: PET_COLS x PET_ROWS cards each. */
const petPages = (n) => Math.max(1, Math.ceil(n / PET_PER_PAGE));
const petPageOf = (i, n) => (n <= PET_PER_PAGE ? 0 : Math.floor(i / PET_PER_PAGE));

function wrapPet(ctx, str, x, y, w) {
  const lines = [];
  const words = wordsOf(ctx, String(str), 19, w);
  let cur = '';
  for (const wd of words) { const tr = cur ? cur + ' ' + wd : wd; if (measure(ctx, tr, 19, 'body', 700) > w && cur) { lines.push(cur); cur = wd; } else cur = tr; }
  if (cur) lines.push(cur);
  lines.slice(0, 3).forEach((l, i) => text(ctx, l, x, y + i * 24, { size: 19, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0 }));
}

export { CREAM, cream, INK };
