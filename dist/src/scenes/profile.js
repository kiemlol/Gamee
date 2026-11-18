// ADVENTURERS — choose / create / delete a profile, or change the active adventurer's hero (GDD_V2 §5).
// params {mode: 'select' | 'create' | 'edit', back}. 'edit' = Change Hero (+ rename) for the active profile.
// Name entry is a real <input> over the canvas (hub_ui TextField): Thai IME works, max 14 chars, and while it has
// focus the game ignores the keyboard. Pads: Y rolls a random name; confirming with an empty name rolls one too.
import { namedHero } from '../game/hero_names.js';
import { isJobHero } from '../data/jobs.js';   // main jobs: one per adventurer, never a random / collectible hero
import { heroDrawScale } from '../data/heroes.js';
import { W, H } from '../core/engine.js';
import { introScene } from './boot.js';   // which prologue plays (modern default / ?intro=classic)
import { tutorialEnabled, startNewAdventure } from '../game/tutorial.js';   // new adventurers: prologue -> tutorial (name + job)
import { input } from '../core/input.js';
import { text, drawSprite, drawShadow, panel, glow, vignette, roundRect, wrapText, measure, rgba, button } from '../core/render.js';
import { Particles } from '../core/particles.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { HEROES } from '../data/heroes.js';
import {
  profiles, activeProfile, setActive, createProfile, updateProfile, deleteProfile, canDeleteProfile, heroList, validHero, randomName,
  canNewAdventurer, adventurerLimit, NEW_PROFILE_THEME, sanitizeName, expProgress, rankFor, titleFor, fmtClock, MAX_PROFILES, heroUnlocked,
} from '../game/profile.js';
import { isExploreHero, exploreHint, exploreTag, unlockHint } from './explore_lock.js';   // V8 Explore heroes
import { icon as iconImg } from './screens_ui.js';
import {
  screenBg, chunky, cream, ink, chevron, spotlight, glyph, medallion, hintRow, anyTok, promptTok, Pointer, Motes, INK, INK_SOFT, CREAM,
} from './screens_ui.js';
import { TextField, heroInfo, heroRatings, heroHead, rankBadge, expBar, sectionRule, statRow } from './hub_ui.js';
import { classBadge, classIcon } from './hero_class.js';
import { isThai } from '../core/i18n.js';
import { T } from './codex_text.js';
import { SKILLS_UI } from '../i18n/th_skills.js';
// Thai mode: the hero card's trait / skill / ultimate text uses the same Thai as Heroes > SKILLS and the Book hero pages
const skT = (s) => (isThai() ? T(s || '') : s);
const skU = (s) => (isThai() && SKILLS_UI[s] ? SKILLS_UI[s] : s);
import { drawPip } from '../game/companion.js';
import { isAway } from '../game/expedition.js';

const CARD = { w: 540, h: 236, gx: 30, gy: 26, top: 190 };
const GRID = { x: 92, y: 372, tile: 176, gap: 14 };
const FIELD = { x: 120, y: 236, w: 470, h: 76 };
const DICE = { x: 612, y: 236, w: 76, h: 76 };
const INFO = { x: 1262, y: 176, w: 600, h: 690 };
const GO = { x: 1562, y: 958, w: 460, h: 96 };
const BACK = { x: 1840, y: 68, r: 40 };

function padPressed(prop) {
  for (const d of input.connected()) if (input.isPad(d) && input.state(d)[prop]) return d;
  return null;
}

export default class ProfileScene {
  constructor(game) {
    this.game = game; this.t = 0; this.modeT = 0; this.sel = 0; this.heroSel = 0; this.heroT = -9; this.prevHero = null; this.dir = 1;
    this.focus = 'grid'; this.confirmDel = null; this.confirmSel = 0; this.msg = null; this.shake = 0; this.left = false;
    this.parts = new Particles(); this.motes = new Motes(36, { colors: ['#ffd890', '#ffb060', '#fff1c0'], size: 0.9 });
    this.ptr = new Pointer(); this.rects = []; this.tiles = []; this.crects = []; this.field = null; this.pose = 0;
  }
  enter(params = {}) {
    const g = this.game;
    profiles(g);
    g.audio.music('title');
    this.back = params.back || null;
    this.explicitCreate = params.mode === 'create';   // debug / shots: ?scene=profile&mode=create keeps the old form
    this.startHero = params.hero && HEROES[params.hero] ? params.hero : null;
    this.heroes = heroList();
    let mode = params.mode || 'select';
    if (mode === 'edit' && !activeProfile(g)) mode = 'create';
    if (mode === 'select' && !profiles(g).length) mode = 'create';
    const act = activeProfile(g);
    this.sel = Math.max(0, profiles(g).indexOf(act));
    this.setMode(mode);
  }
  exit() { if (this.field) { this.field.destroy(); this.field = null; } }

  setMode(mode) {
    const g = this.game;
    // user 2026-10-20: a NEW adventurer is made by the tutorial (name + job), right after the prologue
    if (mode === 'create' && !this.explicitCreate && !canNewAdventurer(g)) mode = 'select';   // the limit (rule maxAdventurers)
    if (mode === 'create' && !this.explicitCreate && tutorialEnabled(g)) {
      this.mode = 'select'; this.modeT = 0; this.left = true; if (this.field) this.field.hide();
      this.newAdventure = true;   // next update (a goto from enter() would be lost inside the running transition)
      return;
    }
    this.mode = mode; this.modeT = 0; this.confirmDel = null; this.msg = null;
    if (mode === 'select') { if (this.field) this.field.hide(); return; }
    const act = activeProfile(g);
    // V8: Explore heroes are met in Explore - only the ones this adventurer recruited are in the picker (keeps the grid small)
    this.heroes = heroList().filter((id) => (!isExploreHero(id) && !isJobHero(id)) || heroUnlocked(mode === 'edit' ? act : null, id));   // main jobs: only your own
    const open = this.heroes.filter((id) => heroUnlocked(mode === 'edit' ? act : null, id));
    const heroId = mode === 'edit' && act ? act.heroId : (this.startHero ? this.startHero : open[(Math.random() * open.length) | 0]);
    this.heroSel = Math.max(0, this.heroes.indexOf(validHero(heroId)));
    this.heroT = this.t; this.prevHero = null;
    if (!this.field) {
      this.field = new TextField({
        placeholder: 'Type your name...',
        onEnter: () => { this.focus = 'grid'; this.game.audio.sfx('ui_confirm'); },
        onFocus: () => { this.focus = 'name'; },
      });
    }
    this.field.value = mode === 'edit' && act ? act.name : '';
    this.focus = 'grid';
    // keyboard players start typing right away (pads pick a hero first)
    if (input.lastKind !== 'pad') { this.focus = 'name'; this.field.show(FIELD, 40); this.field.focus(); }
  }
  heroId() { return this.heroes[this.heroSel] || 'bram'; }
  /** V5.1: Battle Pass heroes stay locked until this adventurer claims them (a new adventurer has none). */
  heroLocked(id = this.heroId()) { return !heroUnlocked(this.mode === 'edit' ? activeProfile(this.game) : null, id); }
  say(s, color = '#ffe08a') { this.msg = { s, t: 2.4, color }; }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    this.t += dt; this.modeT += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.parts.update(dt); this.motes.update(dt);
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    if (this.newAdventure) { this.newAdventure = false; startNewAdventure(g, introScene(g)); return; }
    if (this.left) return;
    const m = input.menuAny(), p = this.ptr.update();
    if (this.mode === 'select') this.updateSelect(dt, m, p);
    else this.updateCreate(dt, m, p);
  }

  cards() { const list = profiles(this.game).slice(); return canNewAdventurer(this.game) ? list.concat([null]) : list; }

  updateSelect(dt, m, p) {
    const g = this.game, cards = this.cards(), n = cards.length;
    if (this.confirmDel) { this.updateDelete(m, p); return; }
    const cols = 3;
    let s = this.sel;
    if (m.left) s = (s + n - 1) % n;
    if (m.right) s = (s + 1) % n;
    if (m.up) s = s - cols >= 0 ? s - cols : s;
    if (m.down) s = s + cols < n ? s + cols : (Math.floor(s / cols) < Math.floor((n - 1) / cols) ? n - 1 : s);
    if (p.moved) { const k = p.pick(this.rects); if (k >= 0) s = k; }
    if (s !== this.sel) { this.sel = s; g.audio.sfx('ui_move'); }
    if (this.modeT < 0.25) return;
    const backClick = p.click && (p.x - BACK.x) ** 2 + (p.y - BACK.y) ** 2 < BACK.r ** 2;
    if (m.back || backClick) { g.audio.sfx('ui_back'); this.leave(this.back || 'title'); return; }
    const delKey = input.pressedKey('Delete') || input.pressedKey('KeyX') || padPressed('ultP');
    const cur = cards[this.sel];
    if (delKey && cur) {
      if (!canDeleteProfile(g, cur.id)) { this.say(isThai() ? 'ลบตัวละครแรกไม่ได้' : 'The first adventurer cannot be deleted.', '#ffb0a0'); g.audio.sfx('ui_back'); return; }
      this.confirmDel = cur; this.confirmSel = 0; g.audio.sfx('ui_card'); return;
    }
    if (m.confirm || (p.click && p.pick(this.rects) === this.sel)) {
      if (!cur) { g.audio.sfx('ui_confirm'); this.setMode('create'); return; }
      setActive(g, cur.id);
      g.audio.sfx('ui_confirm'); g.audio.sfx('blessing', { vol: 0.5 });
      this.burstAt(this.rects[this.sel], 'confetti');
      this.leave('hub');
    }
  }
  updateDelete(m, p) {
    const g = this.game;
    if (m.left || m.right) { this.confirmSel = 1 - this.confirmSel; g.audio.sfx('ui_move'); }
    if (p.moved) { const k = p.pick(this.crects); if (k >= 0) this.confirmSel = k; }
    if (m.back) { this.confirmDel = null; g.audio.sfx('ui_back'); return; }
    if (m.confirm || (p.click && p.pick(this.crects) >= 0)) {
      if (this.confirmSel === 1) {
        deleteProfile(g, this.confirmDel.id);
        g.audio.sfx('curse'); g.audio.sfx('hit_heavy', { vol: 0.5 });
        this.say(`${this.confirmDel.name} left the camp.`, '#ffb0a0');
        this.confirmDel = null;
        if (!profiles(g).length) { this.setMode(tutorialEnabled(g) && !this.explicitCreate ? 'select' : 'create'); return; }
        this.sel = Math.min(this.sel, this.cards().length - 1);
      } else { this.confirmDel = null; g.audio.sfx('ui_back'); }
    }
  }

  updateCreate(dt, m, p) {
    const g = this.game, f = this.field;
    if (f) f.show(FIELD, 40);
    const typing = f && f.focused;
    if (typing) this.focus = 'name';
    else if (this.focus === 'name') this.focus = 'grid';
    // pointer
    if (p.click) {
      if ((p.x - BACK.x) ** 2 + (p.y - BACK.y) ** 2 < BACK.r ** 2) { this.cancel(); return; }
      if (p.in(DICE)) { this.rollName(); return; }
      if (p.in(FIELD)) { if (f) f.focus(); this.focus = 'name'; return; }
      const k = p.pick(this.tiles);
      if (k >= 0) { this.pickHero(k); this.focus = 'grid'; return; }
      const n = this.heroes.length;
      if (Math.abs(p.y - 560) < 50 && Math.abs(p.x - (990 - 236)) < 46) { this.pickHero((this.heroSel + n - 1) % n); return; }
      if (Math.abs(p.y - 560) < 50 && Math.abs(p.x - (990 + 236)) < 46) { this.pickHero((this.heroSel + 1) % n); return; }
      if (p.in({ x: GO.x - GO.w / 2, y: GO.y - GO.h / 2, w: GO.w, h: GO.h })) { this.commit(); return; }
    }
    if (p.moved && !typing) { const k = p.pick(this.tiles); if (k >= 0 && k !== this.heroSel) { this.pickHero(k); this.focus = 'grid'; } }
    // pads may always act; the keyboard is muted by the text field while typing
    if (padPressed('ultP')) this.rollName();
    if (typing) {
      const pm = input.connected().filter((d) => input.isPad(d)).map((d) => input.menu(d));
      for (const pmm of pm) { if (pmm.left || pmm.right || pmm.up || pmm.down) { f.blur(); this.focus = 'grid'; this.navGrid(pmm); } }
      return;
    }
    if (this.modeT < 0.2) return;
    // letters may belong to a name: only Esc/Backspace and Enter/Space (or a pad) act as back / confirm here
    const pads = input.connected().filter((d) => input.isPad(d)).map((d) => input.menu(d));
    const back = input.pressedKey('Escape') || input.pressedKey('Backspace') || input.pressedKey('NumpadDecimal') || pads.some((x) => x.back);
    const ok = input.pressedKey('Enter') || input.pressedKey('Space') || input.pressedKey('NumpadEnter') || pads.some((x) => x.confirm);
    if (back) { this.cancel(); return; }
    if (input.pressedKey('Tab') || input.pressedKey('KeyN')) { if (f) f.focus(); this.focus = 'name'; return; }
    this.navGrid(m);
    if (ok) this.commit();
  }
  navGrid(m) {
    const n = this.heroes.length, cols = this.heroCols();
    let s = this.heroSel;
    if (m.left) s = (s + n - 1) % n;
    if (m.right) s = (s + 1) % n;
    if (m.up) { if (s - cols >= 0) s -= cols; else if (this.field) { this.field.focus(); this.focus = 'name'; return; } }
    if (m.down) s = Math.min(n - 1, s + cols);
    if (s !== this.heroSel) this.pickHero(s);
  }
  // V5: 13 heroes -> 5 columns of smaller tiles (3 rows) so the grid still fits above the footer
  heroCols() { const n = this.heroes ? this.heroes.length : 0; return n > 30 ? 7 : n > 20 ? 6 : n > 12 ? 5 : n > 9 ? 4 : 3; }   // V8: up to 34 heroes still fit above the footer
  pickHero(k) {
    if (k === this.heroSel) return;
    this.prevHero = this.heroId(); this.dir = k > this.heroSel ? 1 : -1;
    this.heroSel = k; this.heroT = this.t; this.pose = 0;
    this.game.audio.sfx('ui_move'); this.game.audio.sfx('step', { vol: 0.5 });
  }
  rollName() {
    if (!this.field) return;
    this.field.value = randomName(this.game);
    this.game.audio.sfx('ui_card'); this.game.audio.sfx('pickup', { vol: 0.5, pitch: 1.3 });
    this.parts.burst('magic', DICE.x + DICE.w / 2, DICE.y + DICE.h / 2, 14, { r: 30 });
  }
  cancel() {
    const g = this.game;
    g.audio.sfx('ui_back');
    if (this.field) this.field.blur();
    if (this.mode === 'edit') { this.leave(this.back || 'hub'); return; }
    if (profiles(g).length) this.setMode('select');
    else this.leave(this.back || 'title');
  }
  commit() {
    const g = this.game;
    const name = sanitizeName(this.field ? this.field.value : '');
    if (!name) {
      this.shake = 0.4;
      if (input.lastKind === 'pad' || !this.field || !this.field.el) { this.rollName(); this.say('How about this name? Press again to begin!'); }
      else { this.say('Type a name for your adventurer!', '#ffb0a0'); this.field.focus(); this.focus = 'name'; g.audio.sfx('ui_back'); }
      return;
    }
    const hero = this.heroId();
    if (this.heroLocked(hero)) {
      this.shake = 0.4; g.audio.sfx('ui_back');
      this.say(`${heroInfo(hero).name} is locked — ${unlockHint(hero)}. Pick another hero!`, '#e0b0ff');
      return;
    }
    if (this.mode === 'edit') {
      const act = activeProfile(g);
      if (act && hero !== act.heroId && isAway(act, hero)) {   // Expeditions: a hero out exploring cannot become the played hero
        this.shake = 0.4; g.audio.sfx('ui_back');
        this.say(`${heroInfo(hero).name} is away on an expedition. Pick another hero!`, '#9ad0ff');
        return;
      }
      if (act) updateProfile(g, act.id, { name, heroId: hero });
      g.audio.sfx('ui_confirm'); g.audio.sfx('holy', { vol: 0.5 });
      this.leave(this.back || 'hub');
      return;
    }
    const pr = createProfile(g, name, hero, { starter: true, own: [hero], theme: NEW_PROFILE_THEME });   // MyBook ownership: Milo + this hero (+ a job later); the rest from MyBook
    if (!pr) { this.say('The camp is full (8 adventurers). Delete one first.', '#ffb0a0'); g.audio.sfx('ui_back'); return; }
    g.audio.sfx('ui_confirm'); g.audio.sfx('level_up', { vol: 0.6 });
    this.parts.burst('confetti', W / 2, 520, 50, { r: 120 });
    // MyTeam Warlords: no prologue cutscene (old "sucked into the Book" story), straight to the camp
    this.leave('hub');
  }
  leave(scene) {
    if (this.left) return;
    this.left = true;
    if (this.field) this.field.hide();
    this.game.goto(scene, scene === 'hub' ? { from: this.mode === 'edit' ? 'edit' : 'profile' } : {});
  }
  burstAt(r, kind) { if (r) this.parts.burst(kind, r.x + r.w / 2, r.y + r.h / 2, 30, { r: 80 }); }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t;
    screenBg(ctx, this.game.assets.has('bg/arena_camp_sakura_bright') ? 'bg/arena_camp_sakura_bright' : 'bg/camp', 0.62, { zoom: 1.06 + Math.sin(t * 0.1) * 0.01, tint: '#0c0612' });
    glow(ctx, W / 2, H * 0.62, 760, '#ff9a3a', 0.16 + Math.sin(t * 3.1) * 0.02);
    this.motes.render(ctx, 0.7);
    vignette(ctx, 0.55);
    const title = this.mode === 'select' ? 'ADVENTURERS' : this.mode === 'edit' ? 'CHANGE HERO' : 'NEW ADVENTURER';
    const tw = 640;
    panel(ctx, W / 2 - tw / 2, -6, tw, 108, 'wood', { seed: 31 });
    chunky(ctx, title, W / 2, 50, 68, { gradient: ['#fff8d8', '#ffd76a'] });
    this.renderBackBtn(ctx);
    if (this.mode === 'select') this.renderSelect(ctx);
    else this.renderCreate(ctx);
    this.parts.render(ctx);
    if (this.msg) {
      const a = Math.min(1, this.msg.t * 3);
      text(ctx, this.msg.s, W / 2, 140, { size: 30, font: 'body', weight: 800, color: this.msg.color, stroke: '#120a08', sw: 6, alpha: a });
    }
    if (this.confirmDel) this.renderDelete(ctx);
  }
  renderBackBtn(ctx) {
    const p = this.ptr, hot = (p.x - BACK.x) ** 2 + (p.y - BACK.y) ** 2 < BACK.r ** 2;
    ctx.save(); ctx.translate(BACK.x, BACK.y); if (hot) ctx.scale(1.08, 1.08);
    ctx.beginPath(); ctx.arc(0, 3, BACK.r + 4, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, BACK.r, 0, Math.PI * 2); ctx.fillStyle = hot ? '#e2582a' : '#c2461c'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#2a0e06'; ctx.stroke();
    ctx.lineWidth = 7; ctx.strokeStyle = '#fff3dc'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(2, 4, 16, Math.PI * 1.05, Math.PI * 2.15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -6); ctx.lineTo(-14, 6); ctx.lineTo(-4, -4); ctx.stroke();
    ctx.restore();
  }

  renderSelect(ctx) {
    const g = this.game, t = this.t, cards = this.cards(), act = activeProfile(g);
    const cols = 3, rows = Math.ceil(cards.length / cols);
    const totalW = cols * CARD.w + (cols - 1) * CARD.gx;
    const x0 = W / 2 - totalW / 2, y0 = rows >= 3 ? CARD.top : CARD.top + (3 - rows) * (CARD.h + CARD.gy) * 0.5;
    this.rects = [];
    cards.forEach((pr, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const x = x0 + c * (CARD.w + CARD.gx), y = y0 + r * (CARD.h + CARD.gy);
      this.rects.push({ x, y, w: CARD.w, h: CARD.h });
      const k = easeOutBack(clamp((this.modeT - i * 0.05) / 0.4, 0, 1));
      if (k <= 0) return;
      const sel = i === this.sel && !this.confirmDel;
      ctx.save();
      ctx.translate(x + CARD.w / 2, y + CARD.h / 2);
      const s = k * (sel ? 1.035 + Math.sin(t * 5) * 0.006 : 1);
      ctx.scale(s, s);
      ctx.translate(-CARD.w / 2, -CARD.h / 2);
      if (pr) this.renderCard(ctx, pr, sel, pr === act, i);
      else this.renderNewCard(ctx, sel);
      ctx.restore();
    });
    const delTok = input.lastKind === 'pad' ? 'pad:Y' : 'X';
    const hints = [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'Play']];
    if (cards[this.sel] && canDeleteProfile(g, cards[this.sel].id)) hints.push([[delTok], 'Delete']);
    hints.push([[anyTok('back')], 'Back']);
    hintRow(ctx, hints);
    text(ctx, `${profiles(g).length} / ${adventurerLimit()} adventurers`, 60, H - 38,
      { size: 22, font: 'body', weight: 700, italic: true, color: '#cfc2a8', sw: 4, stroke: '#120a08', align: 'left' });
  }
  renderCard(ctx, pr, sel, isActive, i) {
    const t = this.t, w = CARD.w, h = CARD.h;
    const prog = expProgress(pr.exp), rk = rankFor(prog.level);
    if (sel) glow(ctx, w / 2, h / 2, w * 0.62, '#ffb84a', 0.3);
    panel(ctx, 0, 0, w, h, 'parchment', { seed: 40 + i });
    if (sel) { ctx.lineWidth = 6; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, -4, -4, w + 8, h + 8, 16); ctx.stroke(); }
    // hero art window
    ctx.save();
    roundRect(ctx, 16, 16, 170, h - 32, 14);
    const bg = ctx.createLinearGradient(0, 16, 0, h - 16);
    bg.addColorStop(0, rgba(rk.color, 0.55)); bg.addColorStop(1, '#2a1a10');
    ctx.fillStyle = bg; ctx.fill(); ctx.clip();
    glow(ctx, 101, h - 40, 120, rk.light, 0.35);
    const hop = sel ? Math.abs(Math.sin(t * 6)) * 10 : 0;
    const frame = sel ? (Math.floor(t * 8) % 2) : 0;
    drawShadow(ctx, 101, h - 26, 44, 10, 0.45);
    drawSprite(ctx, `heroes/${pr.heroId}_${frame}`, 101, h - 24 - hop, { h: 196 * heroDrawScale(pr.heroId), sy: 1 + Math.sin(t * 3 + i) * 0.015 });
    ctx.restore();
    ctx.lineWidth = 4; ctx.strokeStyle = '#3a2412'; roundRect(ctx, 16, 16, 170, h - 32, 14); ctx.stroke();
    // text block
    const tx = 210;
    ink(ctx, pr.name, tx, 44, 38, { align: 'left', font: 'display', weight: 400, color: '#3a1a08', maxWidth: w - tx - 80 });
    rankBadge(ctx, prog.level, w - 46, 48, 62);
    const hero = namedHero(pr.heroId, pr.job && pr.job.heroId === pr.heroId ? pr.name : null) || heroInfo(pr.heroId);   // each adventurer's own name
    text(ctx, `Lv ${prog.level}  ·  ${titleFor(prog.level)}`, tx, 88, { size: 25, font: 'body', weight: 800, color: '#7a2a10', sw: 0, align: 'left' });
    text(ctx, `${hero.name} the ${hero.title}`, tx, 120, { size: 21, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left', maxWidth: w - tx - 24 });
    expBar(ctx, tx + 16, 146, w - tx - 44, 20, prog.frac, { t: sel ? t : null });
    text(ctx, prog.max ? 'MAX LEVEL' : `${Math.floor(prog.into)} / ${prog.need} EXP`, tx + 16 + (w - tx - 44) / 2, 157, { size: 16, font: 'body', weight: 800, color: '#fff8e0', stroke: '#2a1408', sw: 4 });
    const st = pr.stats || {};
    const best = st.bestTime && st.bestTime.normal != null ? fmtClock(st.bestTime.normal) : '--:--';
    text(ctx, `Wins ${st.wins || 0}   Runs ${st.runs || 0}   Best ${best}`, tx, 196, { size: 20, font: 'body', weight: 800, color: INK, sw: 0, align: 'left', maxWidth: w - tx - 24 });
    if (isActive) {
      ctx.fillStyle = '#2e9447'; roundRect(ctx, 24, 24, 76, 28, 14); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#0d2a14'; ctx.stroke();
      text(ctx, 'LAST', 62, 39, { size: 17, color: '#fffbe6', sw: 3, stroke: '#0d2a14' });
    }
  }
  renderNewCard(ctx, sel) {
    const t = this.t, w = CARD.w, h = CARD.h;
    ctx.save();
    ctx.fillStyle = sel ? 'rgba(60,36,18,0.85)' : 'rgba(20,12,10,0.6)';
    roundRect(ctx, 0, 0, w, h, 18); ctx.fill();
    ctx.setLineDash([18, 12]); ctx.lineWidth = 5; ctx.strokeStyle = sel ? '#ffd23f' : 'rgba(255,220,160,0.45)';
    roundRect(ctx, 6, 6, w - 12, h - 12, 16); ctx.stroke();
    ctx.restore();
    const pulse = 1 + Math.sin(t * 4) * 0.06;
    ctx.save(); ctx.translate(110, h / 2); ctx.scale(pulse, pulse);
    glow(ctx, 0, 0, 110, '#ffd23f', sel ? 0.35 : 0.15);
    ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,6,14,0.75)'; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = sel ? '#ffd23f' : '#cfa86a'; ctx.stroke();
    glyph(ctx, 'plus', 0, 0, 70, '#fff6dc');
    ctx.restore();
    cream(ctx, 'New Adventurer', 210, h / 2 - 22, 42, { align: 'left' });
    text(ctx, `Name + one of ${this.heroes ? this.heroes.length : 10} heroes`, 210, h / 2 + 28, { size: 23, font: 'body', weight: 700, italic: true, color: '#e6d4ab', sw: 4, stroke: '#120a08', align: 'left' });
  }
  renderDelete(ctx) {
    const pr = this.confirmDel, k = easeOutBack(clamp(this.modeT > 0 ? 1 : 0, 0, 1));
    ctx.fillStyle = 'rgba(5,3,10,0.62)'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k);
    panel(ctx, -440, -210, 880, 420, 'red', { seed: 14 });
    heroHead(ctx, pr.heroId, 0, -118, 54, { ring: '#2a0808' });
    chunky(ctx, `DELETE ${pr.name}?`, 0, -22, 54, { gradient: ['#fff0e0', '#ffc0a0'], maxWidth: 800 });
    text(ctx, `Level ${pr.level}, ${pr.stats.wins} victories. This cannot be undone.`, 0, 34, { size: 26, font: 'body', weight: 700, color: '#fff2e0', stroke: '#2a0808', sw: 4, maxWidth: 780 });
    ctx.restore();
    this.crects = [];
    ['Keep', 'Delete'].forEach((label, i) => {
      const bx = W / 2 + (i ? 180 : -180), by = H / 2 + 120, sel = i === this.confirmSel;
      this.crects.push({ x: bx - 150, y: by - 38, w: 300, h: 76 });
      if (sel) glow(ctx, bx, by, 220, i ? '#ff4a3a' : '#ffd36b', 0.35);
      panel(ctx, bx - 150, by - 38, 300, 76, sel ? 'wood' : 'dark', { seed: 23 + i });
      if (sel) chunky(ctx, label, bx, by + 2, 42, i ? { gradient: ['#ffb6a0', '#ff4a32'] } : {});
      else cream(ctx, label, bx, by + 2, 36, { alpha: 0.8 });
    });
    hintRow(ctx, [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], 'Confirm'], [[anyTok('back')], 'Cancel']]);
  }

  renderCreate(ctx) {
    const g = this.game, t = this.t, id = this.heroId(), hero = heroInfo(id);
    const col = hero.color || '#ffd23f', light = hero.lightColor || '#ffe2a8';
    const typing = this.field && this.field.focused;
    // ---- left: name plate + hero grid
    panel(ctx, 70, 170, 650, 790, 'dark', { seed: 61, alpha: 0.92 });
    text(ctx, 'Adventurer Name', 120, 208, { size: 26, font: 'body', weight: 800, color: '#e6d4ab', sw: 0, align: 'left' });
    text(ctx, typing ? 'Enter to finish' : (input.lastKind === 'pad' ? 'Y: random name' : 'click to type  ·  Tab'), 688, 208,
      { size: 19, font: 'body', weight: 700, italic: true, color: '#a89878', sw: 0, align: 'right' });
    const sx = this.shake > 0 ? Math.sin(this.shake * 60) * 10 * this.shake : 0;
    ctx.save(); ctx.translate(sx, 0);
    panel(ctx, FIELD.x, FIELD.y, FIELD.w, FIELD.h, 'parchment', { seed: 62 });
    if (this.focus === 'name') { ctx.lineWidth = 5; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, FIELD.x - 4, FIELD.y - 4, FIELD.w + 8, FIELD.h + 8, 12); ctx.stroke(); glow(ctx, FIELD.x + FIELD.w / 2, FIELD.y + FIELD.h / 2, 300, '#ffd23f', 0.12); }
    const val = this.field ? this.field.value : '';
    if (!(this.field && this.field.drawsText)) {
      if (val) ink(ctx, val, FIELD.x + FIELD.w / 2, FIELD.y + FIELD.h / 2 + 2, 40, { font: 'body', weight: 800, maxWidth: FIELD.w - 30 });
      else text(ctx, 'Type your name...', FIELD.x + FIELD.w / 2, FIELD.y + FIELD.h / 2 + 2, { size: 32, font: 'body', weight: 700, italic: true, color: 'rgba(90,58,28,0.5)', sw: 0 });
      if (this.focus === 'name' && Math.floor(t * 2) % 2 === 0) {
        const cw = val ? measure(ctx, val, 40, 'body', 800) : 0;
        ctx.fillStyle = '#c2361c'; ctx.fillRect(FIELD.x + FIELD.w / 2 + cw / 2 + 4, FIELD.y + 18, 4, FIELD.h - 36);
      }
    }
    text(ctx, `${Array.from(val).length}/14`, FIELD.x + FIELD.w - 12, FIELD.y + FIELD.h + 16, { size: 17, font: 'body', weight: 800, color: '#a89878', sw: 0, align: 'right' });
    ctx.restore();
    // dice
    const dh = this.ptr.in(DICE);
    ctx.save(); ctx.translate(DICE.x + DICE.w / 2, DICE.y + DICE.h / 2); ctx.rotate(Math.sin(t * 2) * 0.06); if (dh) ctx.scale(1.08, 1.08);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, -34, -30, 72, 72, 14); ctx.fill();
    ctx.fillStyle = dh ? '#fff8e6' : '#efe2c4'; roundRect(ctx, -36, -36, 72, 72, 14); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#3a2412'; ctx.stroke();
    ctx.fillStyle = '#7a2a10';
    for (const [dx, dy] of [[-16, -16], [16, -16], [0, 0], [-16, 16], [16, 16]]) { ctx.beginPath(); ctx.arc(dx, dy, 6, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    // hero grid
    text(ctx, 'Choose Your Hero', 120, GRID.y - 22, { size: 26, font: 'body', weight: 800, color: '#e6d4ab', sw: 0, align: 'left' });
    this.tiles = [];
    // V4: 10 heroes -> 4 smaller columns (3 rows) so the grid still fits above the footer
    const cols = this.heroCols(), tsz = cols > 6 ? 78 : cols > 5 ? 90 : cols > 4 ? 108 : cols > 3 ? 132 : GRID.tile, gap = cols > 5 ? 6 : cols > 4 ? 10 : cols > 3 ? 12 : GRID.gap;
    this.heroes.forEach((hid, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const x = GRID.x + 20 + c * (tsz + gap), y = GRID.y + r * (tsz + gap);
      this.tiles.push({ x, y, w: tsz, h: tsz });
      const sel = i === this.heroSel, hi = heroInfo(hid);
      const lift = sel ? -6 + Math.sin(t * 5) * 2 : 0;
      ctx.save(); ctx.translate(0, lift);
      if (sel) glow(ctx, x + tsz / 2, y + tsz / 2, tsz * 0.9, hi.color || '#ffd23f', 0.4);
      ctx.fillStyle = sel ? '#4a3018' : 'rgba(26,16,14,0.92)'; roundRect(ctx, x, y, tsz, tsz, 14); ctx.fill();
      ctx.save(); roundRect(ctx, x + 4, y + 4, tsz - 8, tsz - 8, 11); ctx.clip();
      const gr = ctx.createLinearGradient(0, y, 0, y + tsz);
      gr.addColorStop(0, rgba(hi.color || '#888', sel ? 0.55 : 0.28)); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(x, y, tsz, tsz);
      drawSprite(ctx, `heroes/${hid}_${sel ? Math.floor(t * 6) % 2 : 0}`, x + tsz / 2, y + tsz * 1.32, { h: tsz * 1.55 * heroDrawScale(hid) * 110 / 108 });
      const nb = tsz < 100 ? 26 : 36; ctx.fillStyle = 'rgba(10,6,8,0.72)'; ctx.fillRect(x, y + tsz - nb, tsz, nb);
      ctx.restore();
      text(ctx, hi.name, x + tsz / 2, y + tsz - (tsz < 100 ? 13 : 18), { size: tsz < 100 ? 15 : tsz < 120 ? 21 : 24, color: sel ? '#ffe23a' : CREAM, sw: 4, stroke: '#120a08', maxWidth: tsz - 12 });
      if (hi.class) classIcon(ctx, hi.class, x + tsz - (tsz < 100 ? 12 : 17), y + (tsz < 100 ? 12 : 17), tsz < 100 ? 19 : tsz < 120 ? 26 : 30);
      if (this.heroLocked(hid)) {   // V5.1 Battle Pass hero: padlock
        ctx.fillStyle = 'rgba(20,8,30,0.55)'; roundRect(ctx, x, y, tsz, tsz - 36, 14); ctx.fill();
        iconImg(ctx, 'icons/hero_lock', x + tsz / 2, y + tsz * 0.36, tsz * 0.48, 'skull', '#c2361c');
        if (isExploreHero(hid)) exploreTag(ctx, x + tsz / 2, y + tsz * 0.62, Math.max(14, tsz * 0.15), 'center');   // V8
      }
      ctx.lineWidth = sel ? 5 : 3; ctx.strokeStyle = sel ? '#ffd23f' : '#6a5a48';
      roundRect(ctx, x, y, tsz, tsz, 14); ctx.stroke();
      ctx.restore();
    });
    // ---- center: big hero showcase
    const cx = 990, feetY = 800;
    spotlight(ctx, cx, feetY, 230, col, 0.9);
    glow(ctx, cx, 560, 330, light, 0.18);
    const ck = easeOutCubic(clamp((t - this.heroT) / 0.28, 0, 1));
    if (ck < 1 && this.prevHero) drawSprite(ctx, `heroes/${this.prevHero}_1`, cx - this.dir * ck * 240, feetY, { h: 470 * heroDrawScale(this.prevHero), alpha: 1 - ck });
    // showcase pose loop: idle ... windup -> strike
    const ph = ((t - this.heroT) % 4.2);
    let frame = ck < 1 ? 1 : 0;
    if (ck >= 1 && ph > 3.0 && ph < 3.28) frame = 2;
    else if (ck >= 1 && ph >= 3.28 && ph < 3.8) frame = 3;
    if (frame === 3 && this.pose !== Math.floor((t - this.heroT) / 4.2)) {
      this.pose = Math.floor((t - this.heroT) / 4.2);
      this.parts.burst('spark', cx + 120, feetY - 220, 16, { r: 40, color: light });
      g.audio.sfx('slash', { vol: 0.35 });
    }
    if (frame === 3) glow(ctx, cx + 90, feetY - 230, 240, light, 0.35);
    const bob = Math.sin(t * 3);
    drawShadow(ctx, cx, feetY, 110, 26, 0.5);
    drawSprite(ctx, `heroes/${id}_${frame}`, cx + this.dir * (1 - ck) * 240, feetY, { h: 470 * heroDrawScale(id), alpha: ck, sy: 1 + bob * 0.015, sx: 1 - bob * 0.01 });
    // V5: Milo's bird Pip flutters next to him
    if (hero.pip) drawPip(ctx, cx - 200 + Math.cos(t * 1.2) * 18, feetY - 350 + Math.sin(t * 3) * 10, 130, frame >= 2 ? frame : Math.sin(t * 1.2) > 0.6 ? 1 : 0, false, t, ck);
    const nk = easeOutBack(clamp((t - this.heroT) / 0.3, 0, 1));
    ctx.save(); ctx.translate(cx, 216); ctx.scale(0.8 + 0.2 * nk, 0.8 + 0.2 * nk);
    chunky(ctx, hero.name.toUpperCase(), 0, 0, 92, { maxWidth: 520 });
    ctx.restore();
    text(ctx, `${hero.title}  ·  ${hero.role}`, cx, 282, { size: 30, font: 'body', weight: 800, color: '#f6ead0', stroke: '#120a10', sw: 6, maxWidth: 540 });
    classBadge(ctx, id, cx, 150, { size: 21, glow: true });
    chevron(ctx, cx - 236 - Math.sin(t * 6) * 6, 560, 24, 'left');
    chevron(ctx, cx + 236 + Math.sin(t * 6) * 6, 560, 24, 'right');
    if (hero.desc) wrapText(ctx, skT(hero.desc), cx, 858, 560, 30, { size: 23, weight: 700, italic: true, color: '#e6d4ab', align: 'center', stroke: '#120a08', sw: 4 });
    // ---- right: trait / skills / stats parchment
    const P = INFO;
    panel(ctx, P.x, P.y, P.w, P.h, 'parchment', { seed: 63 });
    sectionRule(ctx, skU('Trait'), P.x + 30, P.y + 36, P.w - 60);
    glyph(ctx, 'plus', P.x + 42, P.y + 76, 26, '#3c9a3a');
    // V8: long kits (e.g. Durgan, Mary) shrink the trait / skill text so the stat rows below never get covered
    const traitTxt = `**${hero.trait ? skT(hero.trait.name) : ''}**  ${hero.trait ? skT(hero.trait.desc) : ''}`;
    const fit = (k) => {
      const m = { measureOnly: true, weight: 600 };
      let h = 96 + wrapText(ctx, traitTxt, 0, 0, P.w - 96, Math.round(26 * k), Object.assign({ size: Math.round(22 * k) }, m));
      for (const d of [skT(hero.skillDesc), skT(hero.ultDesc)]) h += Math.max(Math.round(118 * k), Math.round(92 * k) + wrapText(ctx, d || '', 0, 0, P.w - 146, Math.round(24 * k), Object.assign({ size: Math.round(20 * k) }, m)));
      return h;
    };
    let K = 1;
    while (K > 0.74 && fit(K) > P.h - 150) K -= 0.04;
    const th = wrapText(ctx, traitTxt, P.x + 66, P.y + 76, P.w - 96, Math.round(26 * K), { size: Math.round(22 * K), weight: 600, color: INK, boldColor: '#2f6a2c' });
    let y = P.y + 96 + th;
    const block = (label, iconId, name, desc, tag, color) => {
      sectionRule(ctx, label, P.x + 30, y, P.w - 60);
      medallion(ctx, iconId, P.x + 66, y + Math.round(66 * K), 34 * Math.max(0.85, K), color, (name || '?')[0]);
      ink(ctx, name || '', P.x + 116, y + Math.round(44 * K), Math.round(27 * Math.max(0.88, K)), { align: 'left', color: '#7a2a10' });
      if (tag) text(ctx, tag, P.x + P.w - 30, y + Math.round(44 * K), { size: 21, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
      const hh = wrapText(ctx, desc || '', P.x + 116, y + Math.round(76 * K), P.w - 146, Math.round(24 * K), { size: Math.round(20 * K), weight: 600, color: INK });
      y += Math.max(Math.round(118 * K), Math.round(92 * K) + hh);
    };
    const cd = hero.skillCd || (hero.stats && hero.stats.skill && hero.stats.skill.cd);
    block(skU('Skill'), (hero.icons && hero.icons.skill) || `icons/${id}_skill`, skT(hero.skillName), skT(hero.skillDesc), cd ? cd + 's' : '', col);
    block(skU('Ultimate'), (hero.icons && hero.icons.ult) || `icons/${id}_ult`, skT(hero.ultName), skT(hero.ultDesc), 'ULT', light);
    sectionRule(ctx, 'Stats', P.x + 30, y, P.w - 60);
    const R = heroRatings(id);
    const rows = [['HP  ' + (hero.hp || ''), R.hp, '#e0483a'], ['Speed', R.speed, '#3fa9ff'], ['Damage', R.damage, '#ff9a2a'], ['Range', R.range, '#4ee36a']];
    const rsp = Math.max(24, Math.min(34, (P.y + P.h - y - 66) / 3));   // long trait / skill texts (e.g. Liu Bei): squeeze the stat rows
    rows.forEach(([lab, f, c], k) => statRow(ctx, lab, f, P.x + 36, y + 38 + k * rsp, P.w - 72, c));
    // ---- begin button
    const locked = this.heroLocked();
    const ready = !locked && !!sanitizeName(this.field ? this.field.value : '');
    const hot = this.ptr.in({ x: GO.x - GO.w / 2, y: GO.y - GO.h / 2, w: GO.w, h: GO.h });
    const bs = ready ? 1 + Math.sin(t * 5) * 0.03 : 1;
    ctx.save(); ctx.translate(GO.x, GO.y); ctx.scale(bs * (hot ? 1.04 : 1), bs * (hot ? 1.04 : 1));
    button(ctx, locked ? 'Hero locked' : this.mode === 'edit' ? 'Save & Return' : 'Begin Adventure!', 0, 0, GO.w, GO.h, { selected: ready, color: ready ? '#2e9447' : '#4a5a48', size: 40 });
    ctx.restore();
    if (locked) {   // V5.1: Battle Pass hero hint over the showcase
      const lx = 990, ly = 470;
      glow(ctx, lx, ly, 200, '#a04ae0', 0.3);
      iconImg(ctx, 'icons/hero_lock', lx, ly, 120, 'skull', '#c2361c');
      ctx.fillStyle = 'rgba(40,10,60,0.9)'; roundRect(ctx, lx - 230, ly + 70, 460, 56, 28); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#c890ff'; ctx.stroke();
      text(ctx, `Unlock: ${unlockHint(this.heroId())}`, lx, ly + 99, { size: 24, font: 'body', weight: 800, color: '#f0d8ff', sw: 0, maxWidth: 440 });
    }
    const hints = [[[anyTok('move')], 'Hero'], [[anyTok('confirm')], this.mode === 'edit' ? 'Save' : 'Begin'], [[anyTok('back')], 'Back']];
    hintRow(ctx, hints, { x: GO.x - GO.w / 2 - 30, y: H - 38, size: 24 });
  }
}
