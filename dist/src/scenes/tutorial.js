// NEW-ADVENTURER TUTORIAL screens (logic + battle objective: game/tutorial.js). Plays after the modern prologue for a
// new adventurer (profile.js > intro_modern > here) and resumes from profile.tutorial.step (camp hub gate).
// Phases: meet (Milo finds the fallen gamer) > name (text field + validation + "is that right?") > named > smith
// (Bruno) > job (6 jobs, male / female look, one pick, confirm) > gift (Bruno's +3 weapon card, the goblin warning,
// Milo volunteers) > battle (room, game/tutorial.js) > thanks (Margaret + Neko) > reward (Starter Pack) > camp.
// Dialogue look = the story dialogue board (scenes/dialogue.js boardCanvas) with full-height portraits; every spoken line
// goes through i18n say() (Thai: src/i18n/th_tutorial.js). Screen labels / buttons stay English (UI rule).
// Skip: HOLD Esc / pad Start (~0.8 s, ring on the Skip button) or click it - the name + job are still asked and the
// rewards are the same. Debug: ?scene=tutorial [&tutstep=...] (game/tutorial.js quickTutorial).
// CHANGE JOB mode (params.jobChange, game/job_change.js; opened from Bruno's forge / Pip's Fashion Shop): the same job
// select with the current job marked, the Star Token price, a confirm card listing what carries / resets, then a NEW JOB
// result card (Heroes tent / camp). Debug: ?scene=tutorial&tutstep=jobchange [&jclevel=12 &jcstars=80 &tutjob=mage].
import { act } from '../game/acts.js';   // paid actions go through the server
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, drawCover, panel, vignette, wrapText, glow, measure, roundRect, button } from '../core/render.js';
import { easeOutCubic, easeOutBack, clamp } from '../core/math.js';
import { say, isThai } from '../core/i18n.js';
import { HEROES, CLASSES, heroDrawScale } from '../data/heroes.js';
import { itemName, statLines } from '../data/items.js';
import { activeProfile, profiles, randomName, MAX_NAME, jobHeroOf } from '../game/profile.js';
import { canChangeJob, changeJob, refreshOnlineTeam, costOf, JOB_CHANGE_LINES } from '../game/job_change.js';   // CHANGE JOB mode
import { jobChangeCost, jobChangeFreeLv } from '../data/config.js';   // free change below Lv 20 (user 2026-11-01)
import { starToken } from './hub_ui.js';
import { jobName } from '../game/hero_names.js';
const JOB_TH_NAMES = { Swordman: 'นักดาบ', Thief: 'โจร', Mage: 'จอมเวท', Acolyte: 'นักบวช', Archer: 'นักธนู', Merchant: 'พ่อค้า' };
import { itemByUid } from '../game/inventory.js';
import { ch1Of } from '../game/chapter1.js';
import { startCh1Stage } from '../game/chapter1_start.js';
import {
  TUTORIAL_LINES, TUTORIAL_UI_LINES, NAME_ERROR_LINES, CAST, PARTNER, jobOptions, validateName, createTutorialProfile, applyJob,
  giftWeapon, grantStarterPack, finishTutorial, launchTutorialBattle, tutorialOf, setStep, canCreate, postponeJobOffer, finishJobOffer, JOBS,
} from '../game/tutorial.js';
import { BOX, boardCanvas, boardArt, namePlate, revealRich, plainLen } from './dialogue.js';
import { chunky, cream, chevron, letterbox, Motes, hintRow, anyTok, Pointer, drawKeys, keysWidth, INK } from './screens_ui.js';
import { TextField, speechBubble, itemTile, eyeLock } from './hub_ui.js';
import { EYE_PX } from '../data/eyes.js';
import { skillIcon } from './heroes_skills.js';   // the Skills-tab skill icons (painted skill / ult art, glyphs for attack / trait)
import { heroSkills } from '../data/skills.js';
import { classIcon } from './hero_class.js';
import { TRAITS } from '../data/heroes_db.js';   // MyTeam Warlords trait names (starter pack screen)
import { T as codexT } from './codex_text.js';

const TAU = Math.PI * 2;
const TXT = { x: BOX.x + 300, y: BOX.y + 92, w: BOX.w - 600, lh: 50, size: 38 };
const CPS = 52;
const VN_K = 3.3;         // camp px -> portrait px (hub heroes are ~150 px tall, portraits ~500)
const FEET = 820;         // portraits stand behind the dialogue board (top 690): head + body show
const HOLD_SKIP = 0.8;
const SKIP_PHASES = new Set(['hunter', 'meet', 'named', 'smith', 'gift', 'thanks', 'giftOffer', 'liubei']);
const DIALOG_PHASES = ['hunter', 'meet', 'named', 'smith', 'gift', 'thanks', 'offer', 'giftOffer', 'liubei'];
const OPENING = new Set(['hunter', 'liubei']);
const BG_TEA = 'bg/hunter_teahouse', BG_ROAD = 'bg/hunter_road', BG_VILLAGE = 'bg/hunter_village', BG_CAMP = 'bg/arena_camp_sakura_bright', BG_FOREST = 'bg/arena_forest_1';
// name screen
const FIELD = { x: 560, y: 470, w: 620, h: 88 };
const DICE = { x: 1200, y: 476, w: 76, h: 76 };
const OKB = { x: 870, y: 640, w: 300, h: 84 };
// job screen
// job cards share the 1780 px row (9 jobs in MyTeam Warlords): w = (row - gaps) / count
const CARD_ROW = 1780, CARD_GAP = 12;
// layout 1 "card row" (user pick 2026-10-23, docs/jobpage design 1): 9 tall full-body cards + an info bar below
const CARD = { x: 70, y: 128, w: Math.floor((CARD_ROW - CARD_GAP * (JOBS.length - 1)) / JOBS.length), h: 470, gap: CARD_GAP };
const INFO = { x: 70, y: 628, w: 1780, h: 330 };
const GO = { x: 1630, y: 1012, w: 420, h: 84 };
const skT = (s) => (isThai() ? codexT(s || '') : s || '');

const NEW_JOBS = new Set(['shieldman']);   // job cards with a NEW tag
// job card fine-tuning (user 2026-10-23): the spear heroes have smaller heads than the rest at the same eye line -> a bit
// bigger; the Storm Ronin girl stands a bit to the left. Code-tag colours: AD pink, SH the old AD purple, AS white.
const CARD_SIZE = { spearman: 1.1 };   // heroId -> extra size on the job card
const CARD_DX = { 'swordman:f': -18 };   // heroId:look -> x shift (px) on the job card
const CODE_COL = { mage: ['#e0609a', '#fff8e6'], shieldman: ['#7a4ad0', '#fff8e6'], thief: ['#f4f0e8', '#2a1a10'] };   // cls -> [tag fill, text]
const rgbaHex = (hex, a) => { const n = parseInt(String(hex).slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
/** Draw hero `heroId` in look `look` (temporarily remaps the skin so both looks can stand side by side). */
function drawLook(ctx, heroId, look, x, y, h, opts = {}) {
  const prev = assets.skinMap[heroId];
  assets.skinMap[heroId] = look && look !== 'default' ? look : undefined;
  try {
    // eye-line lock (user 2026-10-23: heroes with a tall spear / sword above the head came out smaller): every hero's
    // eye-to-feet distance = Milo's at this zoom, feet on y; heroes without an eye line keep the old height rule
    const e = !opts.frame && eyeLock(`heroes/${heroId}_0`, h * heroDrawScale('milo')), px = e && EYE_PX[e.id.replace(/_\d+$/, '')];
    if (e && px) drawSprite(ctx, e.id, x, y, Object.assign({}, opts, { raw: true, ax: e.ax, ay: px[2] / assets.img(e.id).height, scale: e.scale }));
    else drawSprite(ctx, `heroes/${heroId}_${opts.frame || 0}`, x, y, Object.assign({ h: h * heroDrawScale(heroId) }, opts));
  } finally { assets.skinMap[heroId] = prev; }
}
/** Head-and-shoulders bust of hero `heroId` in look `look`: eyes exactly at (x, eyeY) (eye-lock rule, hub_ui.eyeLock),
 *  so every job card shows both faces at the same height. hh = the body height Milo would have at this zoom. */
function drawBust(ctx, heroId, look, x, eyeY, hh, opts = {}) {
  const prev = assets.skinMap[heroId];
  assets.skinMap[heroId] = look && look !== 'default' ? look : undefined;
  try {
    const e = eyeLock(`heroes/${heroId}_0`, hh);
    if (e) drawSprite(ctx, e.id, x, eyeY, { raw: true, ax: e.ax, ay: e.ay, scale: e.scale, flip: !!opts.flip, alpha: opts.alpha == null ? 1 : opts.alpha });
    else drawSprite(ctx, `heroes/${heroId}_0`, x, eyeY + hh * 0.75, { h: hh * heroDrawScale(heroId), flip: !!opts.flip, alpha: opts.alpha == null ? 1 : opts.alpha });
  } finally { assets.skinMap[heroId] = prev; }
}
const TH_HERO = { liubei: 'เล่าปี่', guanyu: 'กวนอู', zhangfei: 'เตียวหุย' };
const fill = (s, vars) => String(s).replace(/\{name\}/g, vars.name || '').replace(/\{job\}/g, vars.job || '');

export default class TutorialScene {
  constructor(game) {
    this.game = game; this.t = 0; this.phase = null; this.phaseT = 0; this.p = null; this.left = false;
    this.ptr = new Pointer(); this.motes = new Motes(30, { colors: ['#ffd890', '#fff1c0'], size: 0.8 });
    this.hold = 0; this.skipRect = null; this.field = null; this.dlg = null; this.msg = null; this.shake = 0;
    this.jobs = []; this.jobSel = 0; this.gender = 'm'; this.ask = null; this.askSel = 0; this.rects = {}; this.reward = null;
    this.bubble = null; this.skipped = false;
  }
  enter(params = {}) {
    this._entering = true;
    try { this.enter2(params); } finally { this._entering = false; }
  }
  enter2(params) {
    const g = this.game;
    this.params = params;
    g.run = null;
    g.audio.music('calm');
    this.jobs = jobOptions();
    const firstOpen = Math.max(0, this.jobs.findIndex((j) => j.available));
    this.jobSel = firstOpen;
    if (params.jobPreview) {   // TEST VIEW (user 2026-10-23: a link straight to the job select): ?scene=tutorial&jobPreview=1, nothing is saved
      this.p = null; this.preview = true;
      this.setPhase('job');
      return;
    }
    if (params.jobChange) {   // CHANGE JOB (game/job_change.js): Bruno / Pip -> the job select in change mode
      this.p = activeProfile(g);
      const cur = jobHeroOf(this.p);
      if (!cur) { this.leave('hub', { from: 'profile' }); return; }
      this.change = { npc: params.npc === 'pip' ? 'pip' : 'bruno', cur, done: null };
      const k = this.jobs.findIndex((j) => j.id === this.p.job.id);
      if (k >= 0) this.jobSel = k;
      this.gender = this.p.job.gender === 'f' ? 'f' : 'm';
      this.setPhase('job');
      this.miloSays(JOB_CHANGE_LINES[this.change.npc === 'pip' ? 'pip' : 'intro']);
      return;
    }
    if (params.jobOffer) {   // older adventurer without a main job: Bruno offers one (no battle)
      this.p = activeProfile(g); this.offer = true;
      if (!this.p) { this.leave('title'); return; }
      this.setPhase('offer');
      return;
    }
    if (params.fresh) {
      this.p = null;
      if (!canCreate(g)) { this.leave('profile', { mode: 'select', back: 'title' }); return; }
      this.setPhase(params.phase === 'hunter' || params.phase === 'name' ? params.phase : 'meet');
      return;
    }
    const p = this.p = activeProfile(g);
    const t = tutorialOf(p);
    if (!p || !t) { this.leave(p ? 'hub' : 'title', p ? { from: 'profile' } : {}); return; }
    this.skipped = !!t.skipped;
    if (t.job) { const k = this.jobs.findIndex((j) => j.id === t.job); if (k >= 0) this.jobSel = k; this.gender = t.gender === 'f' ? 'f' : 'm'; }
    const map = { smith: 'smith', job: 'job', gift: 'gift', battle: 'battle', thanks: 'thanks', reward: 'reward' };
    const ph = params.phase && ['smith', 'job', 'gift', 'thanks', 'reward', 'battle'].includes(params.phase) ? params.phase : map[t.step];
    if (!ph) { this.leave('hub', { from: 'profile', tutorial: true }); return; }
    if (params.from === 'battle' && params.result === 'win') this.cheer = 1;
    this.setPhase(ph);
  }
  exit() { if (this.field) { this.field.destroy(); this.field = null; } }
  leave(scene, params = {}, tr = 'fade') {
    if (this.left) return;
    this.left = true;
    if (this.field) this.field.hide();
    // a goto from enter() would be swallowed by the running transition: do it on the first update instead
    if (this._entering) this.deferred = () => this.game.goto(scene, params, tr);
    else this.game.goto(scene, params, tr);
  }
  get pname() { return (this.p && this.p.name) || this.pendingName || ''; }
  get job() { return this.jobs[this.jobSel] || this.jobs[0]; }
  look(gender = this.gender) { const j = this.job; return j ? (gender === 'f' ? j.f : j.m) : { ok: false }; }
  /** The player's hero once a job is picked (null before). */
  myHero() {
    const t = tutorialOf(this.p);
    if (t && t.heroId && HEROES[t.heroId]) return { heroId: t.heroId, look: t.look || 'default' };
    if (this.offer && this.p && HEROES[this.p.heroId]) return { heroId: this.p.heroId, look: (this.p.looks && this.p.looks[this.p.heroId]) || 'default' };   // an older adventurer: their current hero
    return null;
  }

  // ------------------------------------------------------------------ phases
  setPhase(ph) {
    const g = this.game;
    this.phase = ph; this.phaseT = 0; this.ask = null; this.msg = null; this.hold = 0;
    if (this.field && ph !== 'name') this.field.hide();
    const lines = (k) => TUTORIAL_LINES[k];
    if (ph === 'hunter') this.startDialog(lines('hunter'), BG_ROAD, () => this.setPhase('name'));   // the new opening: a monster hunter on the road
    else if (ph === 'meet') this.startDialog(lines('meet'), BG_CAMP, () => this.setPhase('name'));
    else if (ph === 'liubei') this.startDialog(lines('liubei'), BG_VILLAGE, () => this.setPhase('job'));   // Chapter 1: meet Liu Bei, then the job
    else if (ph === 'named') this.startDialog(lines('named'), BG_CAMP, () => this.setPhase(this.skipped ? 'job' : 'smith'));
    else if (ph === 'smith') { if (this.p) setStep(g, this.p, 'smith'); this.startDialog(lines('smith'), BG_CAMP, () => this.setPhase('job')); }
    else if (ph === 'gift') {
      if (this.p) { giftWeapon(g, this.p); setStep(g, this.p, 'gift'); }
      this.startDialog(lines('gift'), BG_CAMP, () => { this.leaving = true; launchTutorialBattle(g); });
    } else if (ph === 'thanks') { if (this.p) setStep(g, this.p, 'thanks'); this.startDialog(lines('thanks'), BG_FOREST, () => this.setPhase('reward')); }
    else if (ph === 'name') this.enterName();
    else if (ph === 'job') { if (this.p && !this.offer && !this.change) setStep(g, this.p, 'job'); this.miloSays(null); }
    else if (ph === 'offer') this.startDialog(lines('offer'), BG_CAMP, () => { this.ask = { kind: 'offer' }; this.askSel = 0; this.phaseT = 0; });
    else if (ph === 'giftOffer') { if (this.p) giftWeapon(g, this.p); this.startDialog(lines('giftOffer'), BG_CAMP, () => this.finishOffer()); }
    else if (ph === 'reward') {
      if (this.p) { setStep(g, this.p, 'reward'); this.reward = grantStarterPack(g, this.p); }
      g.audio.sfx('level_up', { vol: 0.7 }); g.audio.sfx('blessing', { vol: 0.5 });
    } else if (ph === 'battle') { this.leaving = true; if (this._entering) this.deferred = () => launchTutorialBattle(g, { transition: 'fade' }); else launchTutorialBattle(g, { transition: 'fade' }); }
  }
  startDialog(lines, bg, onDone) {
    this.dlg = { lines, i: 0, chars: 0, lineT: 0, wait: 0, blip: 0, bg, onDone, done: false };
    this.cast = this.castFor(this.phase);
    for (const c of this.cast) { c.lit = 0; }
  }
  castFor(ph) {
    const L = [], R = [];
    if (ph === 'hunter') { L.push('you'); R.push('aunt'); }
    else if (ph === 'thanks') { L.push('you', 'milo'); R.push('margaret', 'neko'); }
    else if (ph === 'liubei') { L.push('you', 'chief'); R.push('liubei', 'guanyu', 'zhangfei'); }
    else if (ph === 'offer' || ph === 'giftOffer') { L.push('you'); R.push('bruno'); }
    else if (ph === 'smith' || ph === 'gift') { L.push('you'); R.push('bruno', 'milo'); }
    else { L.push('you'); R.push('milo'); }
    const out = [];
    const tight = ph === 'liubei';   // 5 people on screen: nobody stands on anybody
    L.forEach((id, k) => out.push({ id, side: 'left', x: (tight ? 260 : 400) + k * (tight ? 300 : 330), k }));
    R.forEach((id, k) => out.push({ id, side: 'right', x: W - (tight ? 280 : 420) - k * (tight ? 300 : 360), k }));
    return out;
  }
  get line() { return this.dlg ? this.dlg.lines[this.dlg.i] : null; }
  lineText(l) {
    const job = this.job ? this.job.name : '';
    return say(fill(l.text, { name: this.pname, job }));
  }
  advance() {
    const d = this.dlg, g = this.game;
    if (!d || d.done) return;
    const len = plainLen(this.lineText(this.line));
    if (d.chars < len) { d.chars = len; return; }
    if (d.i + 1 < d.lines.length) { d.i++; d.chars = 0; d.lineT = 0; d.wait = 0.08; g.audio.sfx('ui_card', { vol: 0.45 }); if (this.line.fx === 'jump') g.audio.sfx('pickup', { vol: 0.4, pitch: 1.4 }); }
    else { d.done = true; g.audio.sfx('ui_confirm'); d.onDone(); }
  }
  /** Hold-to-skip: jump to the next required choice (name, job) or straight to the rewards. */
  skip() {
    const g = this.game;
    g.audio.sfx('ui_back', { vol: 0.6 });
    this.skipped = true;
    if (this.p && this.p.tutorial) { this.p.tutorial.skipped = true; g.persist(); }
    if (!this.p) { this.setPhase('name'); return; }
    const t = tutorialOf(this.p);
    if (!t || !t.heroId) { this.setPhase('job'); return; }
    if (this.offer) { this.finishOffer(); return; }
    giftWeapon(g, this.p);
    this.setPhase('reward');
  }

  // ------------------------------------------------------------------ name
  enterName() {
    if (!this.field) {
      this.field = new TextField({ placeholder: 'Type your name...', maxLength: MAX_NAME,
        onEnter: () => { this.submitName(); }, onFocus: () => {} });
    }
    this.field.value = this.pendingName || '';
    this.miloSays(TUTORIAL_UI_LINES.askName);
    if (input.lastKind !== 'pad') { this.field.show(FIELD, 44); this.field.focus(); }
  }
  miloSays(line, err = false) { this.bubble = line ? { text: line, t: 0, err } : null; }
  takenNames() { return profiles(this.game).filter((q) => q !== this.p).map((q) => q.name); }
  /** Check the typed name: an error makes Milo say what is wrong; a good one asks "is that right?". -> result */
  submitName(raw = this.field ? this.field.value : '') {
    const g = this.game;
    if (this.ask || this.phase !== 'name') return null;
    const r = validateName(raw, { taken: this.takenNames() });
    if (!r.ok) {
      // pads / no text field: an empty confirm rolls a random name instead of scolding
      if (r.error === 'empty' && (input.lastKind === 'pad' || !this.field || !this.field.el)) { this.rollName(); return r; }
      this.shake = 0.45; g.audio.sfx('ui_back');
      this.lastError = r.error;
      this.miloSays(NAME_ERROR_LINES[r.error] || NAME_ERROR_LINES.chars, true);
      if (this.field && input.lastKind !== 'pad') this.field.focus();
      return r;
    }
    this.lastError = null;
    this.pendingName = r.name;
    if (this.field) { this.field.value = r.name; this.field.blur(); }
    this.ask = { kind: 'name' }; this.askSel = 0;
    g.audio.sfx('ui_confirm');
    this.miloSays(fill(TUTORIAL_UI_LINES.confirm, { name: r.name }));
    return r;
  }
  rollName() {
    if (!this.field) return;
    this.field.value = randomName(this.game);
    this.game.audio.sfx('ui_card');
    this.lastError = null; this.miloSays(TUTORIAL_UI_LINES.askName);
  }
  /** "Is that right?" answered. */
  answerName(yes) {
    const g = this.game;
    this.ask = null;
    if (!yes) { g.audio.sfx('ui_back'); this.miloSays(TUTORIAL_UI_LINES.again); if (this.field && input.lastKind !== 'pad') this.field.focus(); return; }
    const p = createTutorialProfile(g, this.pendingName);
    if (!p) { this.shake = 0.4; this.msg = { s: 'The camp is full (8 adventurers). Delete one first.', t: 3 }; this.leave('profile', { mode: 'select', back: 'title' }); return; }
    this.p = p;
    this.skipped = true;   // MyTeam Warlords: no story dialogues / tutorial battle - name -> job -> starter pack -> camp
    if (this.field) this.field.hide();
    g.audio.sfx('level_up', { vol: 0.6 });
    this.setPhase('liubei');   // Chapter 1: Liu Bei first, then the job
  }

  // ------------------------------------------------------------------ job
  pickJob(k) {
    if (k === this.jobSel || k < 0 || k >= this.jobs.length) return;
    this.jobSel = k; this.jobT = this.t;
    const j = this.job;
    if (j.available && !this.look().ok) this.gender = this.gender === 'f' ? 'm' : 'f';
    this.game.audio.sfx('ui_move');
  }
  pickGender(gd) {
    if (gd === this.gender) return;
    if (!this.look(gd).ok) { this.game.audio.sfx('ui_back'); return; }
    this.gender = gd; this.genderT = this.t;
    this.game.audio.sfx('ui_card', { vol: 0.6 });
  }
  /** Confirm button: asks once ("only one job"), then applies. */
  confirmJob() {
    const g = this.game, j = this.job;
    if (!j || !j.available || !this.look().ok) { this.shake = 0.4; g.audio.sfx('ui_back'); this.miloSays(TUTORIAL_UI_LINES.soon, true); return false; }
    if (this.change) {   // CHANGE JOB: refused (same hero / away / Stars) -> the NPC says why; else the confirm card
      const c = canChangeJob(g, this.p, j.id, this.gender);
      if (!c.ok) { this.shake = 0.4; g.audio.sfx('ui_back'); this.miloSays(c.msg, true); return false; }
      this.ask = { kind: 'change', c }; this.askSel = 0;
      g.audio.sfx('ui_card');
      return true;
    }
    if (this.preview) { this.shake = 0.2; g.audio.sfx('ui_card'); this.miloSays('Preview only - nothing is saved.'); return false; }
    this.ask = { kind: 'job' }; this.askSel = 0;
    g.audio.sfx('ui_card');
    return true;
  }
  /** Apply the chosen job (tests call this directly). -> {heroId, look} | null */
  chooseJob(jobId = this.job.id, gender = this.gender) {
    const g = this.game;
    const k = this.jobs.findIndex((j) => j.id === jobId);
    if (k >= 0) this.jobSel = k;
    this.gender = gender === 'f' ? 'f' : 'm';
    if (!this.p) return null;
    if (this.change) {   // CHANGE JOB: pay + move the level, refund AP / SK (game/job_change.js)
      let out = null;   // (with no server the act runs at once and tools read the result)
      act(g, 'job.change', { job: jobId, gender: this.gender }, (c) => {
      if (!c.ok) { this.ask = null; this.shake = 0.4; g.audio.sfx('ui_back'); this.miloSays(c.msg, true); return; }
      this.ask = null; this.change.done = c; this.askSel = 0;
      g.audio.sfx('level_up', { vol: 0.7 }); g.audio.sfx('blessing', { vol: 0.5 });
      refreshOnlineTeam(g);
      this.setPhase('changed');
      this.miloSays(JOB_CHANGE_LINES.done.replace('{job}', jobName(c.to.heroId)));
      out = { heroId: c.to.heroId, look: c.to.look };
      });
      return out;
    }
    const r = applyJob(g, this.p, jobId, this.gender);
    if (!r) return null;
    this.ask = null;
    g.audio.sfx('level_up', { vol: 0.7 }); g.audio.sfx('blessing', { vol: 0.5 });
    if (this.offer) this.setPhase('giftOffer');
    else if (this.skipped) { giftWeapon(g, this.p); this.setPhase('reward'); }
    else this.setPhase('gift');
    return r;
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    this.t += dt; this.phaseT += dt; this.motes.update(dt);
    this.shake = Math.max(0, this.shake - dt);
    if (this.bubble) this.bubble.t += dt;
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    if (this.cheer) this.cheer = Math.max(0, this.cheer - dt * 0.4);
    if (this.deferred) { const f = this.deferred; this.deferred = null; f(); return; }
    if (this.left || this.leaving) return;
    const p = this.ptr.update();
    const m = input.menuAny();
    // hold to skip (dialogue phases)
    if (SKIP_PHASES.has(this.phase)) {
      let held = input.isDown('Escape');
      for (const id in input.devs || {}) { const d = input.devs[id]; if (id.startsWith('pad') && d && d.prevHeld && (d.prevHeld.start || d.prevHeld.back)) held = true; }
      this.hold = held && this.phaseT > 0.2 ? this.hold + dt : Math.max(0, this.hold - dt * 3);
      if (this.hold >= HOLD_SKIP || (p.click && this.skipRect && p.in(this.skipRect))) { this.hold = 0; this.skip(); return; }
    }
    if (this.phase === 'offer' && this.ask) this.updateOffer(dt, m, p);
    else if (this.dlg && DIALOG_PHASES.includes(this.phase)) this.updateDialog(dt, m, p);
    else if (this.phase === 'name') this.updateName(dt, m, p);
    else if (this.phase === 'job') this.updateJob(dt, m, p);
    else if (this.phase === 'reward') this.updateReward(dt, m, p);
    else if (this.phase === 'changed') this.updateChanged(dt, m, p);
  }
  /** CHANGE JOB result card: Heroes tent (spend AP / SK) or back to the camp. */
  updateChanged(dt, m, p) {
    if (this.phaseT < 0.5) return;
    const r = this.rects;
    if (m.left || m.right) { this.askSel = 1 - (this.askSel | 0); this.game.audio.sfx('ui_move'); }
    if (p.moved) { if (r.heroes && p.in(r.heroes)) this.askSel = 0; else if (r.camp && p.in(r.camp)) this.askSel = 1; }
    let pick = null;
    if (p.click) { if (r.heroes && p.in(r.heroes)) pick = 0; else if (r.camp && p.in(r.camp)) pick = 1; }
    if (m.confirm) pick = this.askSel | 0;
    if (m.back) pick = 1;
    if (pick === 0) { this.game.audio.sfx('ui_confirm'); this.leave('heroes', { back: 'hub', hero: this.change.done.to.heroId }); }
    else if (pick === 1) { this.game.audio.sfx('ui_confirm'); this.leave('hub', { from: 'profile' }); }
  }
  updateDialog(dt, m, p) {
    const d = this.dlg, g = this.game;
    if (d.done) return;
    d.lineT += dt;
    const str = this.lineText(this.line), len = plainLen(str);
    if (this.phaseT > 0.5 && d.chars < len) {
      if (d.wait > 0) d.wait -= dt;
      else {
        const before = Math.floor(d.chars);
        d.chars = Math.min(len, d.chars + dt * CPS);
        const now = Math.floor(d.chars);
        if (now > before) {
          const ch = str.replace(/\*\*/g, '')[now - 1] || '';
          if ('.!?'.includes(ch)) d.wait = 0.12; else if (ch === ',') d.wait = 0.05;
          d.blip += now - before;
          if (d.blip >= 3 && ch !== ' ') { d.blip = 0; g.audio.sfx('ui_move', { vol: 0.06, pitch: (this.line.who === 'bruno' ? 0.8 : this.line.who === 'neko' ? 1.3 : 1.05) * (0.94 + Math.random() * 0.12) }); }
        }
      }
    }
    for (const c of this.cast) c.lit += ((c.id === this.line.who ? 1 : 0) - c.lit) * Math.min(1, dt * 9);
    const onSkip = this.skipRect && p.in(this.skipRect);
    if ((m.confirm || (p.click && !onSkip)) && this.phaseT > 0.35) this.advance();
  }
  /** Bruno's offer card: Yes = job select now, Later = back to the camp (asked again next session). */
  updateOffer(dt, m, p) {
    const g = this.game, r = this.rects;
    if (m.left || m.right || m.up || m.down) { this.askSel = 1 - this.askSel; g.audio.sfx('ui_move'); }
    if (p.moved) { if (r.yes && p.in(r.yes)) this.askSel = 0; else if (r.no && p.in(r.no)) this.askSel = 1; }
    let pick = null;
    if (p.click) { if (r.yes && p.in(r.yes)) pick = true; else if (r.no && p.in(r.no)) pick = false; }
    if (m.back) pick = false;
    if (m.confirm && this.phaseT > 0.2) pick = this.askSel === 0;
    if (pick === true) { this.ask = null; g.audio.sfx('ui_confirm'); this.setPhase('job'); }
    else if (pick === false) this.later();
  }
  /** "Later": no job yet; the camp asks again next time the game starts. */
  later() {
    const g = this.game;
    postponeJobOffer(g, this.p);
    g.audio.sfx('ui_back');
    this.leave('hub', { from: 'profile' });
  }
  finishOffer() {
    if (this.left) return;
    finishJobOffer(this.game, this.p);
    this.game.audio.sfx('blessing', { vol: 0.5 });
    this.leave('hub', { from: 'profile' });
  }
  updateName(dt, m, p) {
    const g = this.game, f = this.field;
    if (f && !this.ask) f.show(FIELD, 44);
    if (this.ask) {
      if (m.left || m.right || m.up || m.down) { this.askSel = 1 - this.askSel; g.audio.sfx('ui_move'); }
      const r = this.rects;
      if (p.moved) { if (r.yes && p.in(r.yes)) this.askSel = 0; else if (r.no && p.in(r.no)) this.askSel = 1; }
      if (p.click) { if (r.yes && p.in(r.yes)) { this.answerName(true); return; } if (r.no && p.in(r.no)) { this.answerName(false); return; } }
      if (m.back) { this.answerName(false); return; }
      if (m.confirm && this.phaseT > 0.2) this.answerName(this.askSel === 0);
      return;
    }
    const typing = f && f.focused;
    if (p.click) {
      if (p.in(FIELD)) { if (f) f.focus(); return; }
      if (p.in(DICE)) { this.rollName(); return; }
      if (p.in(OKB)) { this.submitName(); return; }
    }
    // pads: Y = random name, A = confirm (an empty name rolls one)
    for (const d of input.connected()) if (input.isPad(d)) { const st = input.state(d); if (st.ultP) this.rollName(); }
    if (typing) return;
    if (this.phaseT < 0.2) return;
    const pads = input.connected().filter((d) => input.isPad(d)).map((d) => input.menu(d));
    const ok = input.pressedKey('Enter') || input.pressedKey('NumpadEnter') || pads.some((x) => x.confirm);
    if (input.pressedKey('Tab') || input.pressedKey('KeyN')) { if (f) f.focus(); return; }
    if (ok) this.submitName();
  }
  updateJob(dt, m, p) {
    const g = this.game, n = this.jobs.length;
    if (this.ask) {
      if (m.left || m.right || m.up || m.down) { this.askSel = 1 - this.askSel; g.audio.sfx('ui_move'); }
      const r = this.rects;
      if (p.moved) { if (r.yes && p.in(r.yes)) this.askSel = 0; else if (r.no && p.in(r.no)) this.askSel = 1; }
      if (p.click) { if (r.yes && p.in(r.yes)) { this.chooseJob(); return; } if (r.no && p.in(r.no)) { this.ask = null; g.audio.sfx('ui_back'); return; } }
      if (m.back) { this.ask = null; g.audio.sfx('ui_back'); return; }
      if (m.confirm && this.phaseT > 0.2) { if (this.askSel === 0) this.chooseJob(); else { this.ask = null; g.audio.sfx('ui_back'); } }
      return;
    }
    if (this.phaseT < 0.25) return;
    if (this.change && (m.back || (p.click && this.rects.back && p.in(this.rects.back)))) { g.audio.sfx('ui_back'); this.leave('hub', { from: 'profile' }); return; }
    for (let k = 0; k < n; k++) if (input.pressedKey('Digit' + (k + 1)) || input.pressedKey('Numpad' + (k + 1))) this.pickJob(k);
    if (m.left) this.pickJob((this.jobSel + n - 1) % n);
    if (m.right) this.pickJob((this.jobSel + 1) % n);
    if (m.up || m.down || input.pressedKey('Tab')) this.pickGender(this.gender === 'm' ? 'f' : 'm');
    if (input.pressedKey('KeyM')) this.pickGender('m');
    if (input.pressedKey('KeyF')) this.pickGender('f');
    const r = this.rects;
    if (p.click || p.moved) {
      (r.cards || []).forEach((c, k) => { if (c && p.in(c) && p.click) this.pickJob(k); });
      if (p.click && r.male && p.in(r.male)) this.pickGender('m');
      if (p.click && r.female && p.in(r.female)) this.pickGender('f');
      if (p.click && r.go && p.in(r.go)) { this.confirmJob(); return; }
    }
    if (m.confirm) this.confirmJob();
  }
  updateReward(dt, m, p) {
    if (this.phaseT < 0.8) return;
    const r = this.rects;
    if (m.confirm || (p.click && r.go && p.in(r.go))) this.finish();
  }
  /** Rewards are already granted: mark done, into the camp. */
  finish() {
    const g = this.game;
    if (this.left) return;
    if (this.p) finishTutorial(g, this.p);
    g.audio.sfx('ui_confirm'); g.audio.sfx('blessing', { vol: 0.5 });
    // Chapter 1 (user 2026-10-25: "พอเลือกอาชีพ เล่าปี่จะพาเราสู้กับด่านที่ 1"): a new adventurer goes straight into stage 1
    if (this.p && !this.offer && !this.change && ch1Of(this.p).cleared === 0) {
      this.left = true;
      const go = () => startCh1Stage(g, 1);
      if (this._entering) this.deferred = go; else go();
      return;
    }
    this.leave('hub', { from: 'profile', tutorial: true });
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const ph = this.phase;
    ctx.fillStyle = '#0b0712'; ctx.fillRect(0, 0, W, H);
    if (ph === 'job') this.renderJob(ctx);
    else if (ph === 'changed') this.renderChanged(ctx);
    else if (ph === 'name') this.renderName(ctx);
    else if (ph === 'reward') this.renderReward(ctx);
    else if (this.dlg) { this.renderDialog(ctx); if (this.phase === 'offer' && this.ask) this.renderAsk(ctx, 'Main Job', 'Pick your job now?', ['Yes!', 'Later']); }
    else { drawCover(ctx, BG_CAMP, 0, 0, W, H, { zoom: 1.04 }); ctx.fillStyle = 'rgba(8,4,14,0.5)'; ctx.fillRect(0, 0, W, H); }
    if (this.msg) text(ctx, this.msg.s, W / 2, 150, { size: 30, font: 'body', weight: 800, color: '#ffb0a0', stroke: '#120a08', sw: 6 });
    if (this.phaseT < 0.35) { ctx.fillStyle = `rgba(0,0,0,${(1 - this.phaseT / 0.35).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  }
  bg(ctx, id, dark = 0) {
    drawCover(ctx, assets.has(id) ? id : BG_CAMP, 0, 0, W, H, { zoom: 1.05 + Math.min(0.04, this.t * 0.002), ox: Math.sin(this.t * 0.1) * 8 });
    if (dark) { ctx.fillStyle = `rgba(10,6,20,${dark})`; ctx.fillRect(0, 0, W, H); }
    this.motes.render(ctx, 0.6);
  }
  /** One cast member, feet at (x, y). k = 0..1 appearance, lit = speaker emphasis. */
  drawFigure(ctx, id, x, y, opts = {}) {
    const flip = !!opts.flip, tint = opts.tint, tintAlpha = opts.tintAlpha || 0, alpha = opts.alpha == null ? 1 : opts.alpha, sc = opts.sc || 1;
    const bob = 1 + Math.sin(this.t * 2.4 + x) * 0.008;
    if (id === 'you') {
      const me = this.myHero();
      if (me) { drawLook(ctx, me.heroId, me.look, x, y, 150 * VN_K * sc, { flip, tint, tintAlpha, alpha, sy: bob }); return; }
      if (assets.has('npcs/hunter_traveler_0')) drawSprite(ctx, 'npcs/hunter_traveler_0', x, y, { h: 150 * VN_K * sc, flip, tint, tintAlpha, alpha, sy: bob });   // the hooded hunter until a job is picked
      else drawLook(ctx, 'swordman', 'default', x, y, 150 * VN_K * sc, { flip, tint, tintAlpha, alpha, sy: bob });   // never the missing-art box
      return;
    }
    const c = CAST[id];
    if (!c) return;
    if (c.hero) drawLook(ctx, c.hero, 'default', x, y, 150 * VN_K * sc, { flip, tint, tintAlpha, alpha, sy: bob });
    else drawSprite(ctx, c.sprite, x, y, { h: (c.h || 150) * VN_K * sc, flip, tint, tintAlpha, alpha, sy: bob });
  }
  speakerName(who) {
    if (who === 'you') return this.pname || 'นักเดินทาง';
    if (who === 'milo' && !this.miloKnown()) return '???';
    if (CAST[who] && CAST[who].hero && TH_HERO[who]) return TH_HERO[who];
    return (CAST[who] && CAST[who].name) || who;
  }
  /** Milo introduces himself at the end of the gift talk ("just call me Milo"). */
  miloKnown() {
    if (this.phase === 'meet' || this.phase === 'named' || this.phase === 'name' || this.phase === 'smith') return false;
    if (this.phase === 'gift' && this.dlg) { const k = this.dlg.lines.findIndex((l) => l.reveal); return k >= 0 && this.dlg.i >= k; }
    return true;
  }
  renderDialog(ctx) {
    const d = this.dlg, t = this.t, line = this.line;
    let sceneBg = d.bg; for (let k = 0; k <= d.i; k++) if (d.lines[k].bg) sceneBg = d.lines[k].bg;   // a line may change the scene (the new opening)
    this.bg(ctx, assets.has(sceneBg) ? sceneBg : 'bg/old_well_village', OPENING.has(this.phase) ? 0 : this.phase === 'thanks' ? 0.12 : 0.2);
    if (!OPENING.has(this.phase)) vignette(ctx, 0.6);   // the opening keeps the new bright colours (user: "เอาสีสันแบบนี้ฉากหลังเนื้อเรื่อง")
    if (this.cheer > 0) { ctx.save(); ctx.globalAlpha = this.cheer; glow(ctx, W / 2, 300, 800, '#ffe08a', 0.3); ctx.restore(); }
    // cast (speaker last = on top)
    const intro = this.phaseT;
    const order = this.cast.slice().sort((a, b) => (a.id === line.who) - (b.id === line.who) || b.k - a.k);
    for (const c of order) {
      const k = easeOutCubic(clamp((intro - 0.05 - c.k * 0.1) / 0.55, 0, 1));
      if (k <= 0) continue;
      const act = c.id === line.who, dir = c.side === 'left' ? 1 : -1;
      let x = c.x + (1 - k) * -dir * 700 + dir * c.lit * 30, y = FEET + (1 - c.lit) * 22;
      if (act) {
        if (d.chars < plainLen(this.lineText(line))) y -= Math.abs(Math.sin(d.lineT * 11)) * 7;
        if (line.fx === 'jump' && d.lineT < 0.5) y -= Math.sin((d.lineT / 0.5) * Math.PI) * 70;
        if (line.fx === 'shake' && d.lineT < 0.6) x += Math.sin(d.lineT * 70) * 9 * (1 - d.lineT / 0.6);
      }
      if (c.lit > 0.05) glow(ctx, x, FEET - 300, 300, '#ffd890', 0.16 * c.lit);
      const tint = c.lit < 0.99 ? '#07040e' : null;
      // sprites face right: the right side faces left (Bruno's art faces the other way)
      const flip = c.side === 'right';
      this.drawFigure(ctx, c.id, x, y, { flip, tint, tintAlpha: 0.6 * (1 - c.lit), alpha: k, sc: 0.95 + c.lit * 0.05 });
    }
    // Bruno's gift: the weapon card
    if (line.gift) this.renderGiftCard(ctx, d.lineT);
    // board + name plate + text
    const bk = easeOutBack(clamp((intro - 0.15) / 0.45, 0, 1));
    ctx.save(); ctx.translate(0, (1 - bk) * 380);
    const bc = boardCanvas();
    if (bc) ctx.drawImage(bc, BOX.x - 30, BOX.y - 30);
    const right = this.cast.find((c) => c.id === line.who && c.side === 'right');
    const pk = easeOutBack(clamp(d.lineT / 0.25, 0, 1));
    const pw = 400, ph = 96, nx = right ? BOX.x + BOX.w - 70 - pw : BOX.x + 70, ny = BOX.y - 64;
    ctx.save(); ctx.translate(nx + pw / 2, ny + ph / 2); ctx.scale(0.9 + 0.1 * pk, 0.9 + 0.1 * pk);
    const np = namePlate(ctx, pw, ph);
    text(ctx, this.speakerName(line.who).toUpperCase(), 0, 3, { size: 46, color: np ? '#4a1408' : INK, stroke: '#f6ecd4', sw: 4, maxWidth: pw - 80 });
    ctx.restore();
    const str = this.lineText(line);
    const T2 = boardArt() ? { x: BOX.x + 130, w: BOX.w - 260 } : TXT;   // the new board: one wide paper panel
    wrapText(ctx, revealRich(str, Math.floor(d.chars)), T2.x, TXT.y, T2.w, TXT.lh, { size: TXT.size, weight: 700, color: INK, boldColor: '#a0300f' });
    if (d.chars >= plainLen(str)) chevron(ctx, BOX.x + BOX.w - (boardArt() ? 110 : 290), BOX.y + BOX.h - 52 + Math.sin(t * 7) * 6, 14, 'down', '#a0300f');
    const n = d.lines.length;
    for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.arc(W / 2 - (n - 1) * 9 + k * 18, BOX.y + BOX.h - 10, k === d.i ? 5 : 3.5, 0, TAU); ctx.fillStyle = k <= d.i ? '#ffd23f' : 'rgba(255,240,200,0.35)'; ctx.fill(); }
    ctx.restore();
    letterbox(ctx, Math.min(1, this.phaseT * 3), 44);
    this.renderSkip(ctx);
    hintRow(ctx, [[[anyTok('confirm')], 'Next']], { y: H - 22, size: 24, x: W - 330 });
  }
  renderGiftCard(ctx, lt) {
    const t = tutorialOf(this.p), it = t && t.weaponUid ? itemByUid(this.p, t.weaponUid) : null;
    if (!it) return;
    const k = easeOutBack(clamp(lt / 0.45, 0, 1)), cx = W / 2, cy = 330, w = 520, h = 300;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); ctx.rotate(Math.sin(this.t * 1.6) * 0.012);
    glow(ctx, 0, 0, 380, '#ffd27a', 0.35);
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, -w / 2 + 6, -h / 2 + 10, w, h, 22); ctx.fill();
    panel(ctx, -w / 2, -h / 2, w, h, 'parchment', { seed: 113 });
    ctx.lineWidth = 5; ctx.strokeStyle = '#c8902a'; roundRect(ctx, -w / 2, -h / 2, w, h, 20); ctx.stroke();
    text(ctx, 'NEW WEAPON!', 0, -h / 2 + 36, { size: 34, color: '#fff3c4', stroke: '#5a2a08', sw: 7 });
    itemTile(ctx, it, -w / 2 + 36, -40, 132);
    text(ctx, itemName(it), -w / 2 + 196, -16, { size: 34, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: w - 220 });
    const sl = (statLines(it) || []).slice(0, 2).map((s) => (typeof s === 'string' ? s : `${s.label} ${s.text}`)).join('  ·  ');
    text(ctx, sl || 'Bruno\'s own work', -w / 2 + 196, 26, { size: 24, font: 'body', weight: 800, color: '#7a3a10', sw: 0, align: 'left', maxWidth: w - 220 });
    text(ctx, 'Equipped', -w / 2 + 196, 66, { size: 22, font: 'body', weight: 800, italic: true, color: '#2e8a3a', sw: 0, align: 'left' });
    ctx.restore();
  }
  renderSkip(ctx) {
    if (!SKIP_PHASES.has(this.phase)) { this.skipRect = null; return; }
    const tok = anyTok('back'), size = 24, label = 'Hold to Skip';
    const lw = measure(ctx, label, size, 'body', 800), kw = keysWidth(ctx, [tok], 22);
    const w = lw + kw + 46 + 40, h = 44, x = W - 28 - w, y = 18;
    const hot = this.ptr.in({ x, y, w, h }) || this.hold > 0;
    ctx.save(); ctx.globalAlpha *= hot ? 1 : 0.8;
    roundRect(ctx, x, y, w, h, 22); ctx.fillStyle = hot ? 'rgba(40,30,70,0.9)' : 'rgba(10,8,22,0.72)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = hot ? '#ffd27a' : 'rgba(255,214,140,0.55)'; ctx.stroke();
    drawKeys(ctx, [tok], x + 16, y + h / 2, 22);
    text(ctx, label, x + 16 + kw + 12, y + h / 2 + 1, { size, font: 'body', weight: 800, color: '#fff3d6', stroke: '#0a0612', sw: 4, align: 'left' });
    const rx = x + w - 26, ry = y + h / 2, k = clamp(this.hold / HOLD_SKIP, 0, 1);
    ctx.beginPath(); ctx.arc(rx, ry, 12, 0, TAU); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.stroke();
    if (k > 0) { ctx.beginPath(); ctx.arc(rx, ry, 12, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.strokeStyle = '#ffd27a'; ctx.stroke(); }
    ctx.restore();
    this.skipRect = { x, y, w, h };
  }
  /** Milo's speech bubble (character speech -> Thai via speechBubble). */
  renderBubble(ctx, x, y, maxW = 420) {
    const b = this.bubble;
    if (!b) return;
    const pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
    const sx = b.err && this.shake > 0 ? Math.sin(this.shake * 60) * 8 * this.shake : 0;
    speechBubble(ctx, fill(b.text, { name: this.pendingName || this.pname }), x + sx, y, { size: 28, maxW, pop: Math.max(0.2, pop), fill: b.err ? '#fff0ec' : '#fff8e6', border: b.err ? '#a0301a' : '#2a1a0e' });
  }
  renderName(ctx) {
    const t = this.t, f = this.field;
    this.bg(ctx, assets.has(BG_TEA) ? BG_TEA : 'bg/old_well_village', 0.08);
    // the hunter (left) and the tea stall aunt (right)
    this.drawFigure(ctx, 'you', 330, 960, { sc: 1 });
    this.drawFigure(ctx, 'aunt', 1600, 1000, { flip: true, sc: 1.05 });
    this.renderBubble(ctx, 1560, 400, 460);
    // header
    const tw = 760;
    panel(ctx, W / 2 - tw / 2, -6, tw, 108, 'wood', { seed: 31 });
    chunky(ctx, 'ท่านชื่ออะไร?', W / 2, 50, 62, { gradient: ['#fff8d8', '#ffd76a'] });
    // name card
    const cx0 = FIELD.x - 60, cy0 = 330, cw = FIELD.w + 120 + 110, ch = 450;
    panel(ctx, cx0, cy0, cw, ch, 'dark', { seed: 61, alpha: 0.92 });
    cream(ctx, 'ชื่อนักล่าอสูร', FIELD.x, cy0 + 46, 34, { align: 'left' });
    const typing = f && f.focused;
    text(ctx, typing ? 'Enter to confirm' : (input.lastKind === 'pad' ? 'A: confirm  ·  Y: random' : 'click to type'), FIELD.x + FIELD.w + 86, cy0 + 46,
      { size: 20, font: 'body', weight: 700, italic: true, color: '#a89878', sw: 0, align: 'right' });
    const sx = this.shake > 0 ? Math.sin(this.shake * 60) * 10 * this.shake : 0;
    ctx.save(); ctx.translate(sx, 0);
    panel(ctx, FIELD.x, FIELD.y, FIELD.w, FIELD.h, 'parchment', { seed: 62 });
    const err = !!this.lastError;
    ctx.lineWidth = 5; ctx.strokeStyle = err ? '#e2482a' : typing ? '#ffd23f' : 'rgba(255,210,63,0.35)'; roundRect(ctx, FIELD.x - 4, FIELD.y - 4, FIELD.w + 8, FIELD.h + 8, 12); ctx.stroke();
    const val = f ? f.value : (this.pendingName || '');
    if (!(f && f.drawsText)) {
      if (val) text(ctx, val, FIELD.x + FIELD.w / 2, FIELD.y + FIELD.h / 2 + 2, { size: 44, font: 'body', weight: 800, color: INK, sw: 0, maxWidth: FIELD.w - 30 });
      else text(ctx, 'Type your name...', FIELD.x + FIELD.w / 2, FIELD.y + FIELD.h / 2 + 2, { size: 34, font: 'body', weight: 700, italic: true, color: 'rgba(90,58,28,0.5)', sw: 0 });
      if (typing && Math.floor(t * 2) % 2 === 0) { const cw2 = val ? Math.min(FIELD.w - 30, measure(ctx, val, 44, 'body', 800)) : 0; ctx.fillStyle = '#c2361c'; ctx.fillRect(FIELD.x + FIELD.w / 2 + cw2 / 2 + 4, FIELD.y + 20, 4, FIELD.h - 40); }
    }
    const n = Array.from(val).length;
    text(ctx, `${n}/${MAX_NAME}`, FIELD.x + FIELD.w - 10, FIELD.y + FIELD.h + 20, { size: 19, font: 'body', weight: 800, color: n > MAX_NAME ? '#ff8a6a' : '#a89878', sw: 0, align: 'right' });
    ctx.restore();
    text(ctx, '2-14 letters · Thai or English · numbers OK', FIELD.x, FIELD.y + FIELD.h + 20, { size: 19, font: 'body', weight: 700, color: '#a89878', sw: 0, align: 'left', maxWidth: FIELD.w - 110 });
    // dice (random name)
    const dh = this.ptr.in(DICE);
    ctx.save(); ctx.translate(DICE.x + DICE.w / 2, DICE.y + DICE.h / 2); ctx.rotate(Math.sin(t * 2) * 0.06); if (dh) ctx.scale(1.08, 1.08);
    ctx.fillStyle = dh ? '#fff8e6' : '#efe2c4'; roundRect(ctx, -36, -36, 72, 72, 14); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#3a2412'; ctx.stroke();
    ctx.fillStyle = '#7a2a10'; for (const [dx, dy] of [[-16, -16], [16, -16], [0, 0], [-16, 16], [16, 16]]) { ctx.beginPath(); ctx.arc(dx, dy, 6, 0, TAU); ctx.fill(); }
    ctx.restore();
    // OK button
    const okHot = this.ptr.in(OKB);
    button(ctx, 'OK!', OKB.x + OKB.w / 2, OKB.y + OKB.h / 2, OKB.w, OKB.h, { selected: okHot || (!typing && !this.ask), size: 40 });
    hintRow(ctx, [[[input.lastKind === 'pad' ? 'pad:A' : 'Enter'], 'Confirm'], [[input.lastKind === 'pad' ? 'pad:Y' : 'Tab'], input.lastKind === 'pad' ? 'Random' : 'Type']]);
    if (this.ask) this.renderAsk(ctx, `"${this.pendingName}"`, 'Is that right?');
  }
  /** Yes / No card in the middle of the screen. */
  renderAsk(ctx, title, sub, labels = ['Yes!', 'No']) {
    ctx.fillStyle = 'rgba(6,4,12,0.55)'; ctx.fillRect(0, 0, W, H);
    const w = 720, h = 300, x = W / 2 - w / 2, y = 380, k = easeOutBack(clamp(this.phaseT * 4, 0, 1));
    ctx.save(); ctx.translate(W / 2, y + h / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -(y + h / 2));
    panel(ctx, x, y, w, h, 'parchment', { seed: 141 });
    text(ctx, title, W / 2, y + 70, { size: 50, font: 'body', weight: 800, color: INK, sw: 0, maxWidth: w - 60 });
    text(ctx, sub, W / 2, y + 130, { size: 30, font: 'body', weight: 800, color: '#6b4a2c', sw: 0, maxWidth: w - 60 });
    const yes = { x: W / 2 - 250, y: y + 180, w: 230, h: 80 }, no = { x: W / 2 + 20, y: y + 180, w: 230, h: 80 };
    button(ctx, labels[0], yes.x + yes.w / 2, yes.y + yes.h / 2, yes.w, yes.h, { selected: this.askSel === 0, size: 36 });
    button(ctx, labels[1], no.x + no.w / 2, no.y + no.h / 2, no.w, no.h, { selected: this.askSel === 1, size: 36, color: '#9a3a2a' });
    ctx.restore();
    this.rects.yes = yes; this.rects.no = no;
  }
  renderJob(ctx) {
    const t = this.t, j = this.job, rects = this.rects;
    this.bg(ctx, this.change ? BG_CAMP : BG_VILLAGE, 0.55);
    vignette(ctx, 0.55);
    const tw = 760;
    panel(ctx, W / 2 - tw / 2, -6, tw, 108, 'wood', { seed: 31 });
    chunky(ctx, this.change ? 'CHANGE JOB' : 'CHOOSE YOUR JOB', W / 2, 50, 62, { gradient: ['#fff8d8', '#ffd76a'] });
    if (this.change) this.renderChangeTop(ctx, tw);
    else text(ctx, 'Only one job per adventurer', W / 2 + tw / 2 + 24, 52, { size: 22, font: 'body', weight: 800, italic: true, color: '#ffe0a0', stroke: '#140a10', sw: 4, align: 'left' });
    // job cards: the picked gender's hero in full body, eye-locked (same body size in every card, feet on one line)
    rects.cards = [];
    const jt = clamp((t - (this.jobT || 0)) / 0.35, 0, 1);
    this.jobs.forEach((job, k) => {
      const x = CARD.x + k * (CARD.w + CARD.gap), y = CARD.y, sel = k === this.jobSel, hot = this.ptr.in({ x, y, w: CARD.w, h: CARD.h });
      const lift = sel ? -14 : hot ? -5 : 0;
      const col = (CLASSES[job.cls] && CLASSES[job.cls].color) || '#a08860';
      ctx.save(); ctx.translate(0, lift);
      if (sel) glow(ctx, x + CARD.w / 2, y + CARD.h / 2, 300, col, 0.45);
      panel(ctx, x, y, CARD.w, CARD.h, 'dark', { seed: 200 + k, alpha: job.available ? 1 : 0.6 });
      ctx.save(); ctx.beginPath(); roundRect(ctx, x + 4, y + 4, CARD.w - 8, CARD.h - 8, 14); ctx.clip();
      const g = ctx.createLinearGradient(0, y, 0, y + CARD.h); g.addColorStop(0, rgbaHex(col, sel ? 0.55 : 0.3)); g.addColorStop(0.65, 'rgba(20,14,28,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, CARD.w, CARD.h);
      const L = this.gender === 'f' && job.f.ok ? job.f : job.m.ok ? job.m : job.f;
      if (job.available && L.ok) {
        const fy = y + CARD.h - 78;
        ctx.save(); ctx.globalAlpha = 0.4; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x + CARD.w / 2, fy, 62, 13, 0, 0, TAU); ctx.fill(); ctx.restore();
        drawLook(ctx, L.heroId, L.look, x + CARD.w / 2 + (CARD_DX[`${L.heroId}:${L.look}`] || 0), fy, 300 * (CARD_SIZE[L.heroId] || 1) * (sel ? 0.95 + 0.05 * easeOutCubic(jt) : 0.95), { tint: sel ? null : '#07040e', tintAlpha: sel ? 0 : 0.35 });
      } else text(ctx, 'Coming soon', x + CARD.w / 2, y + CARD.h / 2, { size: 24, font: 'body', weight: 800, italic: true, color: '#b8a888', sw: 0 });
      ctx.restore();
      ctx.lineWidth = sel ? 6 : 3; ctx.strokeStyle = sel ? '#ffd23f' : job.available ? 'rgba(255,214,140,0.5)' : 'rgba(160,140,120,0.35)'; roundRect(ctx, x, y, CARD.w, CARD.h, 16); ctx.stroke();
      // number badge, class icon, NEW tag, name plate with the job code
      ctx.beginPath(); ctx.arc(x + 30, y + 30, 20, 0, TAU); ctx.fillStyle = sel ? '#c2361c' : '#3a2a20'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
      text(ctx, String(job.num), x + 30, y + 31, { size: 24, color: '#fff3c4', sw: 0 });
      classIcon(ctx, job.cls, x + CARD.w - 26, y + 26, 36, { alpha: job.available ? 1 : 0.4 });
      const by = y + CARD.h - 62;
      ctx.fillStyle = sel ? 'rgba(90,40,8,0.85)' : 'rgba(10,6,4,0.8)'; roundRect(ctx, x + 8, by, CARD.w - 16, 54, 10); ctx.fill();
      if (job.code) {
        const cw = 46, cc = CODE_COL[job.cls] || [col, '#fff8e6']; roundRect(ctx, x + CARD.w / 2 - cw / 2, by - 13, cw, 24, 7); ctx.fillStyle = cc[0]; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
        text(ctx, job.code, x + CARD.w / 2, by - 1, { size: 18, color: cc[1], stroke: cc[1] === '#fff8e6' ? '#1a0d06' : '#fff8e6', sw: cc[1] === '#fff8e6' ? 3 : 0 });
      }
      text(ctx, job.name.toUpperCase(), x + CARD.w / 2, by + 32, { size: 28, color: sel ? '#fff8d8' : job.available ? '#f4e6d0' : '#9a8a70', stroke: sel ? '#5a2a08' : '#140a10', sw: 6, maxWidth: CARD.w - 22 });
      if (this.change && (job.m.heroId === this.change.cur || job.f.heroId === this.change.cur)) {   // CHANGE JOB: your job now
        const tw3 = 128; roundRect(ctx, x + CARD.w / 2 - tw3 / 2, y - 14, tw3, 30, 10); ctx.fillStyle = '#2f8a4a'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#0d2a14'; ctx.stroke();
        text(ctx, 'CURRENT', x + CARD.w / 2, y + 1, { size: 18, font: 'body', weight: 900, color: '#eaffef', sw: 0 });
      } else if (NEW_JOBS.has(job.id)) {
        ctx.save(); ctx.translate(x + CARD.w - 38, y + 66); ctx.rotate(0.12);
        roundRect(ctx, -30, -13, 60, 26, 9); ctx.fillStyle = '#e83a4a'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
        text(ctx, 'NEW', 0, 1, { size: 18, color: '#fff', sw: 0 }); ctx.restore();
      }
      ctx.restore();
      rects.cards.push({ x, y, w: CARD.w, h: CARD.h });
    });
    // info bar: name + role + Male / Female on the left, trait / attack / skill / ultimate in a 2 x 2 grid on the right
    const L = this.look(), hero = L.ok ? HEROES[L.heroId] : null;
    panel(ctx, INFO.x, INFO.y, INFO.w, INFO.h, 'parchment', { seed: 81 });
    const ix = INFO.x + 36;
    classIcon(ctx, j.cls, ix + 30, INFO.y + 52, 60);
    text(ctx, j.name.toUpperCase(), ix + 74, INFO.y + 54, { size: 50, color: '#fff3c4', stroke: '#5a2a08', sw: 8, align: 'left', maxWidth: 380 });
    if (hero) text(ctx, `${hero.title && !/main job/i.test(hero.title) ? hero.title + '  ·  ' : ''}${hero.role || ''}`, ix, INFO.y + 104, { size: 22, font: 'body', weight: 800, italic: true, color: '#7a5a3a', sw: 0, align: 'left', maxWidth: 440 });
    if (this.change && L.ok && this.isCurrent(L)) text(ctx, 'YOUR JOB NOW', ix, INFO.y + 140, { size: 24, font: 'body', weight: 900, color: '#2f8a4a', sw: 0, align: 'left' });
    [['m', 'Male'], ['f', 'Female']].forEach(([gd, label], i) => {
      const LL = gd === 'm' ? j.m : j.f, sel = gd === this.gender, bw = 200, bh = 62, bx = ix + i * (bw + 20), by = INFO.y + INFO.h - 96;
      const hot = this.ptr.in({ x: bx, y: by, w: bw, h: bh });
      ctx.save(); ctx.globalAlpha *= LL.ok ? 1 : 0.45;
      roundRect(ctx, bx, by, bw, bh, 31); ctx.fillStyle = sel ? (gd === 'm' ? '#2f6fd0' : '#d0508a') : hot ? 'rgba(60,44,80,0.95)' : 'rgba(20,14,28,0.9)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = sel ? '#fff3c4' : 'rgba(255,214,140,0.5)'; ctx.stroke();
      genderGlyph(ctx, gd, bx + 38, by + bh / 2, 14, '#fff3c4');
      text(ctx, label, bx + bw / 2 + 18, by + bh / 2 + 1, { size: 28, font: 'body', weight: 800, color: '#fff3c4', stroke: '#140a10', sw: 4 });
      ctx.restore();
      rects[gd === 'm' ? 'male' : 'female'] = { x: bx, y: by, w: bw, h: bh };
    });
    const gx = INFO.x + 520, gw = INFO.w - 520 - 36, colW = (gw - 30) / 2;
    if (!hero) {
      wrapText(ctx, skT((CLASSES[j.cls] || {}).desc || ''), gx, INFO.y + 60, gw, 34, { size: 26, weight: 700, color: INK });
      text(ctx, 'This job is still being trained. Coming soon!', gx, INFO.y + 170, { size: 28, font: 'body', weight: 800, italic: true, color: '#a0300f', sw: 0, align: 'left' });
    } else {
      const TAGS = { trait: ['TRAIT', '#6a4a8a'], basic: ['ATTACK', '#8a5a2a'], skill: ['SKILL', '#2a6a8a'], ult: ['ULTIMATE', '#a0300f'] };
      const sks = heroSkills(L.heroId), bySlot = Object.fromEntries(sks.map((k2) => [k2.slot, k2]));
      ['trait', 'basic', 'skill', 'ult'].forEach((slot, i) => {
        const sk = bySlot[slot];
        if (!sk || !sk.name) return;
        const [tag, col] = TAGS[slot], cx0 = gx + (i % 2) * (colW + 30), cy0 = INFO.y + 46 + Math.floor(i / 2) * 140;
        skillIcon(ctx, L.heroId, sk, cx0 + 34, cy0 + 18, 66, this.t);
        const tx = cx0 + 82;
        ctx.font = '800 16px "Alegreya", "Kanit", Georgia, serif';
        const tw2 = measure(ctx, tag, 16, 'body', 800) + 20;
        roundRect(ctx, tx, cy0 - 12, tw2, 24, 8); ctx.fillStyle = col; ctx.fill();
        text(ctx, tag, tx + tw2 / 2, cy0, { size: 16, font: 'body', weight: 800, color: '#fff8e6', sw: 0 });
        text(ctx, skT(sk.name), tx + tw2 + 12, cy0, { size: 25, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: colW - tw2 - 96 });
        wrapText(ctx, skT(sk.desc), tx, cy0 + 30, colW - 84, 24, { size: 19, weight: 700, color: '#5a3a1c', maxLines: 3 });
      });
    }
    // confirm button
    const same = !!(this.change && L.ok && L.heroId === this.change.cur);
    const ok = j.available && L.ok && !same, hot = this.ptr.in({ x: GO.x - GO.w / 2, y: GO.y - GO.h / 2, w: GO.w, h: GO.h });
    ctx.save(); if (!ok) ctx.globalAlpha *= 0.5;
    button(ctx, same ? (this.isCurrent(L) ? 'Your job now' : 'Free look: Heroes tent') : !(j.available && L.ok) ? 'Coming soon' : this.change ? `Change to ${j.name}` : `Become a ${j.name}!`, GO.x, GO.y, GO.w, GO.h, { selected: hot || ok, size: 34 });
    ctx.restore();
    rects.go = { x: GO.x - GO.w / 2, y: GO.y - GO.h / 2, w: GO.w, h: GO.h };
    hintRow(ctx, [[['1', '-', String(this.jobs.length)], 'Job'], [[input.lastKind === 'pad' ? 'pad:A' : 'arrow:up'], 'Male / Female'], [[anyTok('confirm')], 'Choose']].concat(this.change ? [[[anyTok('back')], 'Back']] : []), { x: GO.x - GO.w / 2 - 30, y: H - 40 });
    if (this.bubble && (this.bubble.err || this.change) && !(this.change && (this.bubble.t > 5 || this.ask))) this.renderBubble(ctx, GO.x, GO.y - 60, 420);
    if (this.ask && this.ask.kind === 'change') this.renderChangeAsk(ctx, this.ask.c);
    else if (this.ask) this.renderAsk(ctx, `${j.name}!`, 'You can only pick one job. Ready?');
  }
  // ------------------------------------------------------------------ CHANGE JOB mode (game/job_change.js)
  /** Is look L ({heroId, look}) the adventurer's job + look right now? */
  isCurrent(L) {
    const j = this.p && this.p.job;
    return !!(j && L && L.heroId === this.change.cur && (L.look || 'default') === (j.look || 'default'));
  }
  /** Header extras: Back button (left) + price / wallet (right of the title board). */
  renderChangeTop(ctx, tw) {
    const back = { x: 30, y: 16, w: 190, h: 72 }, hot = this.ptr.in(back);
    button(ctx, 'Back', back.x + back.w / 2, back.y + back.h / 2, back.w, back.h, { selected: hot, size: 32, color: '#6a4a2a' });
    this.rects.back = back;
    const x = W / 2 + tw / 2 + 24, y = 52, cost = costOf(this.p), have = Math.floor(+(this.p && this.p.stars) || 0);
    ctx.fillStyle = 'rgba(14,8,20,0.78)'; roundRect(ctx, x, y - 34, 520, 68, 20); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,214,140,0.6)'; ctx.stroke();
    text(ctx, 'Price', x + 20, y, { size: 24, font: 'body', weight: 800, color: '#ffe0a0', sw: 0, align: 'left' });
    starToken(ctx, x + 108, y, 20);
    text(ctx, cost ? String(cost) : (isThai() ? 'ฟรี' : 'FREE'), x + 136, y + 1, { size: 32, color: '#fff4c8', stroke: '#1a0d06', sw: 5, align: 'left' });
    text(ctx, `You have ${have}`, x + 500, y, { size: 24, font: 'body', weight: 800, color: have >= cost ? '#9dff8a' : '#ffb0a0', sw: 0, align: 'right' });
  }
  /** Confirm card: what carries over / resets. */
  renderChangeAsk(ctx, c) {
    ctx.fillStyle = 'rgba(6,4,12,0.6)'; ctx.fillRect(0, 0, W, H);
    const w = 1120, h = 660, x = W / 2 - w / 2, y = 200, k = easeOutBack(clamp(this.phaseT * 4, 0, 1));
    const th = isThai(), jn = jobName(c.to.heroId), on = jobName(c.from), JT = (n) => JOB_TH_NAMES[n] || n;
    const L = (en, tt) => (th ? tt : en);
    ctx.save(); ctx.translate(W / 2, y + h / 2); ctx.scale(0.94 + 0.06 * k, 0.94 + 0.06 * k); ctx.translate(-W / 2, -(y + h / 2));
    panel(ctx, x, y, w, h, 'parchment', { seed: 143 });
    const looks = HEROES[c.to.heroId] && Array.isArray(HEROES[c.to.heroId].looks) && HEROES[c.to.heroId].looks.length > 1;
    const tag = this.gender === 'f' ? 'Girl' : 'Boy';
    text(ctx, `Become a ${jn}?`, W / 2, y + 62, { size: 50, font: 'body', weight: 800, color: INK, sw: 0, maxWidth: w - 80 });
    text(ctx, `${jn} · ${looks || jn === 'Mage' || jn === 'Acolyte' ? tag + ' look' : ''}`.replace(/ · $/, ''), W / 2, y + 108, { size: 24, font: 'body', weight: 800, italic: true, color: '#7a5a3a', sw: 0 });
    // price
    const py = y + 158;
    starToken(ctx, W / 2 - 150, py, 22);
    text(ctx, c.cost ? `${c.cost} Star Tokens` : L(`FREE (below Lv ${jobChangeFreeLv()})`, `ฟรี (เลเวลยังไม่ถึง ${jobChangeFreeLv()})`), W / 2 - 118, py + 1, { size: 32, color: '#fff4c8', stroke: '#1a0d06', sw: 5, align: 'left' });
    text(ctx, `(you have ${Math.floor(+this.p.stars || 0)})`, W / 2 + 160, py + 1, { size: 22, font: 'body', weight: 800, color: '#6b4a2c', sw: 0, align: 'left' });
    const rows = [
      ['#2f8a4a', L(`Level ${c.level} and its EXP move to your new ${jn}`, `เลเวล ${c.level} และ EXP ย้ายไปที่อาชีพใหม่ ${JT(jn)}`)],
      ['#2a6a8a', L(`All ${c.ap} AP and ${c.sk} SK come back - spend them again`, `คืน AP ทั้งหมด ${c.ap} แต้ม และ SK ${c.sk} แต้ม ให้อัปใหม่`)],
      ['#6a4a8a', L('Skill upgrades go back to Lv 1 (Gold and Magic Ink are not refunded)', 'สกิลที่อัปไว้กลับเป็น Lv 1 (ไม่คืน Gold และ Magic Ink)')],
      ['#8a5a2a', c.gearOff.length ? L(`${c.gearOff.length} worn piece(s) the ${jn} cannot use go back to your bag`, `อุปกรณ์ ${c.gearOff.length} ชิ้นที่${JT(jn)}ใช้ไม่ได้ จะถูกถอดเก็บเข้ากระเป๋า`)
        : L(`Your worn gear fits the ${jn}`, `อุปกรณ์ที่สวมอยู่ใช้กับ${JT(jn)}ได้ทั้งหมด`)],
      ['#c2306a', L(`Costumes stay yours - ${jn} costumes you own can be worn now`, `ชุดแฟชั่นยังเป็นของคุณทั้งหมด - ชุดของ${JT(jn)}ที่มีอยู่ใส่ได้ทันที`)],
      ['#a0300f', L(`Your ${on} hero leaves. Changing again is free below Lv ${jobChangeFreeLv()}, then ${jobChangeCost()} Star Tokens`, `ฮีโร่${JT(on)}จะหายไป เปลี่ยนอีกครั้งฟรีถ้าเลเวลยังไม่ถึง ${jobChangeFreeLv()} หลังจากนั้นใช้ ${jobChangeCost()} Star Token`)],
    ];
    let ry = y + 222;
    for (const [col, s] of rows) {
      ctx.beginPath(); ctx.arc(x + 70, ry, 9, 0, TAU); ctx.fillStyle = col; ctx.fill();
      text(ctx, s, x + 92, ry, { size: 26, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: w - 140 });
      ry += 50;
    }
    const yes = { x: W / 2 - 270, y: y + h - 116, w: 250, h: 82 }, no = { x: W / 2 + 20, y: y + h - 116, w: 250, h: 82 };
    button(ctx, 'Change!', yes.x + yes.w / 2, yes.y + yes.h / 2, yes.w, yes.h, { selected: this.askSel === 0, size: 36 });
    button(ctx, 'Cancel', no.x + no.w / 2, no.y + no.h / 2, no.w, no.h, { selected: this.askSel === 1, size: 36, color: '#9a3a2a' });
    ctx.restore();
    this.rects.yes = yes; this.rects.no = no;
  }
  /** NEW JOB result: the new hero + what to spend. */
  renderChanged(ctx) {
    const t = this.t, d = this.change && this.change.done;
    this.bg(ctx, BG_CAMP, 0.5);
    vignette(ctx, 0.6);
    const tw = 760;
    panel(ctx, W / 2 - tw / 2, -6, tw, 108, 'wood', { seed: 31 });
    chunky(ctx, 'NEW JOB!', W / 2, 50, 64, { gradient: ['#fff8d8', '#ffd76a'] });
    if (!d) return;
    const k = easeOutBack(clamp(this.phaseT / 0.6, 0, 1)), jn = jobName(d.to.heroId);
    glow(ctx, 520, 640, 460, '#ffd890', 0.35);
    ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(520, 960, 170, 34, 0, 0, TAU); ctx.fill(); ctx.restore();
    drawLook(ctx, d.to.heroId, d.to.look, 520, 960, 150 * 2.9 * (0.7 + 0.3 * k), { sy: 1 + Math.sin(t * 2.4) * 0.01 });
    const px = 960, py = 190, pw = 880, ph = 640;
    panel(ctx, px, py, pw, ph, 'parchment', { seed: 151 });
    classIcon(ctx, (HEROES[d.to.heroId] || {}).class, px + 70, py + 70, 64);
    text(ctx, `${this.pname} the ${jn}`, px + 120, py + 70, { size: 44, color: '#fff3c4', stroke: '#5a2a08', sw: 8, align: 'left', maxWidth: pw - 150 });
    const rows = [
      ['Level', `Lv ${d.level}  (EXP kept)`, '#2f8a4a'],
      ['AP to spend', String(d.ap), '#2a6a8a'],
      ['SK to spend', String(d.sk), '#6a4a8a'],
      ['Paid', `${d.paid} Star Tokens`, '#a0300f'],
      ['Gear', d.gearOff.length ? `${d.gearOff.length} piece(s) back in the bag` : 'All worn gear still fits', '#8a5a2a'],
    ];
    let y = py + 160;
    for (const [lab, val, col] of rows) {
      roundRect(ctx, px + 50, y - 26, 230, 52, 14); ctx.fillStyle = col; ctx.fill();
      text(ctx, lab, px + 165, y, { size: 26, font: 'body', weight: 800, color: '#fff8e6', sw: 0, maxWidth: 210 });
      text(ctx, val, px + 310, y, { size: 32, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: pw - 350 });
      y += 76;
    }
    const hb = { x: W / 2 - 40, y: H - 130, w: 420, h: 88 }, cb = { x: W / 2 + 410, y: H - 130, w: 420, h: 88 };
    if (this.phaseT > 0.5) {
      button(ctx, 'Heroes tent', hb.x + hb.w / 2, hb.y + hb.h / 2, hb.w, hb.h, { selected: (this.askSel | 0) === 0, size: 36 });
      button(ctx, 'To the camp', cb.x + cb.w / 2, cb.y + cb.h / 2, cb.w, cb.h, { selected: (this.askSel | 0) === 1, size: 36, color: '#6a4a2a' });
    }
    this.rects.heroes = hb; this.rects.camp = cb;
    this.renderBubble(ctx, 520, 300, 520);
  }
  renderReward(ctx) {
    const t = this.t, k = easeOutBack(clamp(this.phaseT / 0.6, 0, 1));
    this.bg(ctx, BG_CAMP, 0.5);
    vignette(ctx, 0.6);
    const tw = 760;
    panel(ctx, W / 2 - tw / 2, -6, tw, 108, 'wood', { seed: 31 });
    chunky(ctx, 'STARTER PACK', W / 2, 50, 64, { gradient: ['#fff8d8', '#ffd76a'] });
    // left: your new hero (MyTeam Warlords: no Milo partner / story)
    const me = this.myHero();
    glow(ctx, 420, 600, 420, '#ffd890', 0.3);
    if (me) this.drawFigure(ctx, 'you', 430, 940, { sc: 0.95 });
    chunky(ctx, `WELCOME, ${String(this.pname).toUpperCase()}!`, 430, 220, 44, { gradient: ['#eaffef', '#7fffa0'], maxWidth: 760 });
    text(ctx, 'Your adventure starts in the camp', 430, 276, { size: 26, font: 'body', weight: 800, italic: true, color: '#e8f8e8', stroke: '#140a10', sw: 5 });
    // MyTeam Warlords: the rolled traits (former job + 2 personalities, data/source/Trait.xlsx names)
    const tr = this.p && this.p.mtwTraits;
    if (tr) {
      const nm = (id) => (TRAITS[id] ? TRAITS[id].Name2 || TRAITS[id].Name : id);
      text(ctx, `อาชีพเก่า: ${nm(tr.background)}`, 430, 322, { size: 26, font: 'body', weight: 800, color: '#ffe08a', stroke: '#140a10', sw: 5 });
      text(ctx, `นิสัย: ${tr.personality.map(nm).join(' · ')}`, 430, 360, { size: 26, font: 'body', weight: 800, color: '#ffe08a', stroke: '#140a10', sw: 5 });
    }
    // right: the items
    const px = 880, py = 170, pw = 980, ph = 780;
    ctx.save(); ctx.translate(px + pw / 2, py + ph / 2); ctx.scale(k, k); ctx.translate(-(px + pw / 2), -(py + ph / 2));
    panel(ctx, px, py, pw, ph, 'parchment', { seed: 151 });
    const list = (this.reward && this.reward.entries) || [];
    const cols = 5, size = 132, gap = 48, x0 = px + (pw - (cols * size + (cols - 1) * gap)) / 2, y0 = py + 60;
    list.forEach((e, i) => {
      const c = i % cols, r = Math.floor(i / cols), x = x0 + c * (size + gap), y = y0 + r * (size + 66);
      const a = clamp((this.phaseT - 0.3 - i * 0.05) / 0.25, 0, 1);
      if (a <= 0) return;
      ctx.save(); ctx.globalAlpha *= a;
      itemTile(ctx, e, x, y + (1 - a) * 20, size);
      text(ctx, e.base ? itemName(e) : (e.id === 'gold_coin' ? `${e.n} Gold Tokens` : `${itemName(e)}${e.n > 1 ? ' x' + e.n : ''}`), x + size / 2, y + size + 22, { size: 18, font: 'body', weight: 800, color: INK, sw: 0, maxWidth: size + gap - 6 });
      ctx.restore();
    });
    text(ctx, 'Armor + amulet are already equipped  ·  everything else is in your Inventory', px + pw / 2, py + ph - 36, { size: 22, font: 'body', weight: 800, italic: true, color: '#6b4a2c', sw: 0, maxWidth: pw - 60 });
    ctx.restore();
    const go = { x: W / 2 - 230, y: H - 118, w: 460, h: 88 };
    if (this.phaseT > 0.8) button(ctx, 'To the camp!', go.x + go.w / 2, go.y + go.h / 2, go.w, go.h, { selected: true, size: 38 });
    this.rects.go = go;
    void t;
  }
}

/** Small male / female symbol (drawn: the fonts have no ♂ ♀). */
function genderGlyph(ctx, gd, x, y, r, col) {
  ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.lineCap = 'round';
  if (gd === 'm') {
    ctx.beginPath(); ctx.arc(x - 3, y + 3, r * 0.7, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x + r, y - r); ctx.moveTo(x + r - 8, y - r); ctx.lineTo(x + r, y - r); ctx.lineTo(x + r, y - r + 8); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(x, y - 4, r * 0.7, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 4 + r * 0.7); ctx.lineTo(x, y + r + 2); ctx.moveTo(x - 7, y + r - 4); ctx.lineTo(x + 7, y + r - 4); ctx.stroke();
  }
  ctx.restore();
}

