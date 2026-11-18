// STORY page (docs/design/story_territory_worldboss.md §2.2-2.3): the chapter's stage map on the Vol 1 Explore map art
// (numbered pins joined by a dashed trail, stars, mission icons, NEW / lock), the stage card (objective, Rec. power vs
// your party, enemies, first-clear / replay rewards, 3-star conditions, companion, party, START (Stamina) / SWEEP),
// dialogue scenes (prologue -> companion choice, stage intro / outro, epilogue; Thai via i18n say()), the result card.
// Opened from the Explore page (STAGES tab) and the camp bottom-bar Story button (key K). params {back, ch, stage, result, scene}.
// Chapters 2-3 (docs/design/story_ch2_ch3.md §6.5, 2026-10-21): ONE map with all 30 pins - chapter 1 on the yellow trail
// from Dowbrook, chapter 2 (12-20) on the red trail left into the Glowing Wood, chapter 3 (21-30) on the orange trail right
// to the ruins - each chapter with a header flag (locked until the chapter before is finished); the pin / card show the
// global stage number (`num`); a chapter-clear that brings a companion into the army shows the NEW HERO card after the
// epilogue. Keys 1 / 2 / 3 jump to a chapter. &storydemo=N clears stages up to number N (1..30) across chapters.
// Debug / shots: ?scene=story [&storydemo=N (stages 1..N cleared, companion odo) &storycomp=odo|nell &storystage=s4
//   &storydlg=p|s2i|s11o|e (a dialogue scene) &storyline=N &storypick=1 (companion choice) &storyres=win|lose (result)].
// Input: mouse / touch (tap pins and buttons), arrows (stage), Enter (START), Q / E (lead hero), C (companion), R (story),
// W (sweep), Esc (back); pad: D-pad, A, B, LB / RB (lead), Y (companion), X (sweep).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { say, L as LL, isThai } from '../core/i18n.js';
import { text, glow, roundRect, drawSprite, drawShadow, wrapText, starPath, measure, rgba } from '../core/render.js';
import { Pointer } from './screens_ui.js';
import { drawStoryPin, PIN_STYLES } from './story_pins.js';
import { backButton, pillButton } from './hub_items.js';
import { itemTile, heroHead, goldPill } from './hub_ui.js';
import { HEROES, heroDrawScale } from '../data/heroes.js';
import { itemName } from '../data/items.js';
import { EYE_K } from '../data/eyes.js';
import { CHAPTERS, CHAPTER_ORDER, COMPANIONS, COMPANION_ORDER, STORY_RULES, ALL_STORY_STAGES, chapterOfStage, stageNum, stageGoal } from '../data/story_mode.js';
import { activeProfile, loadProfiles, tickStamina } from '../game/profile.js';
import { heroPower } from '../game/expedition.js';
import {
  storyOf, chapterOf, stageState, stageOf, totalStars, starLines, canStart, startStage, storyParty, chooseCompanion, markSeen,
  claimChests, canSweep, sweepStage, stageCost, repeatReward, chapterUnlocked, currentChapter, canPickCompanion, autoCompanion, needsPrologue, stageCompanion,
} from '../game/story_mode.js';
import { grantHero } from '../game/profile.js';
import { storyMonsterInfo, registerStoryMonsters } from '../game/story_monsters.js';

const TAU = Math.PI * 2;
const MAP_ART = 'bg/expedition_map';
const VIEW = { x0: 0.0, x1: 0.5, y0: 0.15, y1: 0.84 };   // the part of the Vol 1 map around Dowbrook + the ridge behind it
const MAP_R = { x: 0, y: 0, w: 1300, h: 1080 };
const COL_X = 1310;

export default class StoryScene {
  constructor(game) { this.game = game; this.t = 0; this.ptr = new Pointer(); this.hits = []; this.mode = 'map'; this.toastT = 0; }
  enter(params = {}) {
    const g = this.game;
    loadProfiles(g);
    this.p = activeProfile(g);
    this.params = params;
    this.back = params.back || 'hub';
    if (!this.p) { this.redirect = true; return; }
    registerStoryMonsters();
    storyOf(this.p);
    const gp = g.params || {};
    if (gp.storydemo != null && !g._storyDemo) { g._storyDemo = true; seedDemo(g, this.p, CHAPTERS[gp.storych] ? gp.storych : 'c1', +gp.storydemo || 0, gp.storycomp); }
    const pick = params.ch && CHAPTERS[params.ch] ? params.ch : gp.storystage && chapterOfStage(gp.storystage) ? chapterOfStage(gp.storystage) : CHAPTERS[gp.storych] ? gp.storych : currentChapter(this.p);
    this.ch = pick;
    this.C = CHAPTERS[this.ch];
    autoCompanion(this.p, this.ch);
    const c = chapterOf(this.p, this.ch);
    this.sel = params.stage && this.C.byId[params.stage] ? params.stage : (gp.storystage && this.C.byId[gp.storystage] ? gp.storystage : this.C.stages[Math.min(this.C.stages.length, c.stage) - 1].id);
    this.lead = (this.p.story && this.p.story.lastLead) || this.p.heroId;
    this.mode = 'map'; this.dlg = null; this.res = null; this.t = 0;
    g.audio.music('map');
    if (params.result) this.showResult(params.result);
    else if (gp.storyres && !this._res) { this._res = true; this.showResult({ result: gp.storyres, ch: this.ch, stage: this.sel, stars: gp.storyres === 'win' ? [true, true, false] : [false, false, false], first: gp.storyres === 'win', rewards: gp.storyres === 'win' ? this.stage().firstReward.items.map((x) => ({ id: x.id, n: x.n })) : [], refund: gp.storyres === 'win' ? 0 : 1 }); }
    else if (gp.storypick && !this._pick) { this._pick = true; this.mode = 'pick'; this.pickSel = 0; }
    else if (gp.storydlg && !this._dlg) { this._dlg = true; this.playBeat(String(gp.storydlg), null); if (this.dlg && gp.storyline) { this.dlg.i = Math.min(this.dlg.lines.length - 1, +gp.storyline || 0); this.dlg.t = 9; } }
    else if (chapterUnlocked(this.p, this.ch) && needsPrologue(this.p, this.ch)) this.chapterPrologue();
  }
  /** Prologue of the current chapter, then the companion choice where the chapter allows one (chapter 3: automatic). */
  chapterPrologue() {
    const c = chapterOf(this.p, this.ch);
    this.playBeat('p', () => {
      autoCompanion(this.p, this.ch);
      if (this.C.companionMode === 'other' && c.companion) { if (!c.seen.includes('p')) c.seen.push('p'); return; }
      if (!c.companion || canPickCompanion(this.p, this.ch)) { this.mode = 'pick'; this.pickSel = Math.max(0, COMPANION_ORDER.indexOf(c.companion || chapterOf(this.p, 'c1').companion)); }
    });
  }
  /** Select a stage of any chapter (switches the chapter; a locked chapter only shows a toast). */
  selectStage(id) {
    const ch = chapterOfStage(id);
    if (!ch) return;
    if (!chapterUnlocked(this.p, ch)) { this.sfx('ui_back'); this.toast(`Finish Chapter ${CHAPTERS[ch].n - 1} first.`); return; }
    const C = CHAPTERS[ch], s = C.byId[id], c = chapterOf(this.p, ch);
    if (s.n > c.stage) { this.sfx('ui_back'); this.toast('Clear the previous stage first.'); return; }
    const switched = ch !== this.ch;
    this.ch = ch; this.C = C; this.sel = id; this.sfx('ui_move');
    autoCompanion(this.p, ch);
    if (switched && needsPrologue(this.p, ch)) this.chapterPrologue();
  }
  /** Jump to a chapter (its latest open stage). */
  gotoChapter(ch) {
    if (!CHAPTERS[ch]) return;
    const C = CHAPTERS[ch], c = chapterOf(this.p, ch);
    if (!chapterUnlocked(this.p, ch)) { this.sfx('ui_back'); this.toast(`Finish Chapter ${C.n - 1} first.`); return; }
    this.selectStage(C.stages[Math.min(C.stages.length, c.stage) - 1].id);
  }
  stage() { return this.C.byId[this.sel] || this.C.stages[0]; }
  sfx(n, o) { try { this.game.audio.sfx(n, o); } catch (e) { /* headless */ } }
  toast(msg) { this.toastMsg = msg; this.toastT = 2.6; }

  // ------------------------------------------------------------------ dialogue
  /** Beat ids: 'p' prologue, 'e' epilogue, '<stage>i' / '<stage>o' a stage's intro / outro. */
  linesOf(beat) {
    const c = chapterOf(this.p, this.ch), comp = c.companion;
    let raw = [];
    if (beat === 'p') raw = this.C.prologue.lines;
    else if (beat === 'e') raw = this.C.epilogue.lines;
    else { const s = this.C.byId[beat.slice(0, -1)]; raw = s ? (beat.endsWith('i') ? s.lines.intro : s.lines.outro) : []; }
    const party = storyParty(this.game, this.p, this.lead).ids;
    return raw.filter((l) => !l[2] || l[2] === comp || (String(l[2]).startsWith('hero:') && party.includes(String(l[2]).slice(5))));
  }
  playBeat(beat, onDone) {
    const lines = this.linesOf(beat);
    if (!lines.length) { if (onDone) onDone(); return; }
    this.dlg = { beat, lines, i: 0, t: 0, onDone };
    this.mode = 'dlg';
    markSeen(this.game, this.p, this.ch, beat);
  }
  dlgNext() {
    const d = this.dlg;
    const full = say(d.lines[d.i][1]);
    if (d.t * 40 < full.length) { d.t = 99; return; }   // typewriter: first press shows the whole line
    d.i++; d.t = 0; this.sfx('ui_move', { vol: 0.5 });
    if (d.i >= d.lines.length) { this.dlg = null; this.mode = 'map'; if (d.onDone) d.onDone(); }
  }
  skipDlg() { const d = this.dlg; this.dlg = null; this.mode = 'map'; if (d && d.onDone) d.onDone(); }

  // ------------------------------------------------------------------ actions
  async start() {
    const s = this.stage(), g = this.game, c = chapterOf(this.p, this.ch);
    const ck = canStart(g, this.p, this.ch, s.id);
    if (!ck.ok) { this.sfx('ui_back'); this.toast(ck.msg); return; }
    const go = async () => {
      this.p.story.lastLead = this.lead;
      const r = await startStage(g, this.p, this.ch, s.id, { lead: this.lead, dev: input.lastKind === 'pad' ? (input.connected().find((d) => String(d).startsWith('pad')) || 'kb1') : 'kb1' });
      if (!r.ok) this.toast(r.msg);
    };
    if (!c.seen.includes(s.id + 'i')) this.playBeat(s.id + 'i', go); else go();
  }
  sweep() {
    const s = this.stage(), ck = canSweep(this.game, this.p, this.ch, s.id);
    if (!ck.ok) { this.sfx('ui_back'); this.toast(ck.msg); return; }
    const r = sweepStage(this.game, this.p, this.ch, s.id);
    this.sfx('blessing', { vol: 0.6 });
    this.showResult(r);
  }
  pickCompanion(id) {
    if (!chooseCompanion(this.game, this.p, this.ch, id)) { this.sfx('ui_back'); this.toast('The companion is locked for this chapter.'); this.mode = 'map'; return; }
    this.sfx('blessing', { vol: 0.6 });
    this.mode = 'map';
    this.toast(`${COMPANIONS[id].name} joins you!`);
  }
  cycleLead(d) {
    const ids = storyParty(this.game, this.p, this.lead).ids, all = Object.keys(HEROES).filter((id) => storyParty(this.game, this.p, id).lead === id);
    if (!all.length) return;
    const i = all.indexOf(this.lead);
    this.lead = all[(i + d + all.length) % all.length];
    this.sfx('ui_move');
    void ids;
  }
  showResult(r) {
    this.res = Object.assign({ t: 0 }, r);
    this.mode = 'result';
    if (r && r.stage && chapterOfStage(r.stage) && chapterOfStage(r.stage) !== this.ch) { this.ch = chapterOfStage(r.stage); this.C = CHAPTERS[this.ch]; }
    if (r && r.stage && this.C.byId[r.stage]) this.sel = r.stage;
    this.res.chests = r && r.result === 'win' ? claimChests(this.game, this.p, this.ch) : [];
    const c = chapterOf(this.p, this.ch);
    if (r && r.result === 'win' && !c.seen.includes(r.stage + 'o')) this.playBeat(r.stage + 'o', () => this.afterOutro());
    else if (r && r.chapterDone) this.afterOutro();
    if (r && r.result === 'win') {
      const s = this.C.byId[r.stage];
      if (s && s.n < this.C.stages.length && !r.chapterDone) this.nextSel = this.C.stages[s.n].id;
      else if (r.chapterDone) { const nx = CHAPTERS[CHAPTER_ORDER[CHAPTER_ORDER.indexOf(this.ch) + 1]]; if (nx) this.nextSel = nx.stages[0].id; }
    }
  }
  afterOutro() {
    const r = this.res;
    this.mode = 'result';
    const hero = () => { if (r && r.heroJoined) { this.newHero = { id: r.heroJoined, comp: r.companionJoined, t: 0 }; this.mode = 'newhero'; this.sfx('blessing', { vol: 0.8 }); } else this.mode = 'result'; };
    if (r && r.chapterDone && !chapterOf(this.p, this.ch).seen.includes('e')) this.playBeat('e', hero);
    else if (r && r.chapterDone) hero();
  }
  closeNewHero(lead) { if (lead && this.newHero) { this.lead = this.newHero.id; this.p.story.lastLead = this.lead; } this.newHero = null; this.mode = 'result'; }
  closeResult() {
    this.res = null; this.mode = 'map';
    if (this.nextSel) { const id = this.nextSel; this.nextSel = null; if (chapterOfStage(id) !== this.ch) this.selectStage(id); else this.sel = id; }
  }
  goBack() { this.sfx('ui_back'); this.game.goto(this.back === 'expedition' ? 'expedition' : 'hub', this.back === 'expedition' ? { back: 'hub' } : { from: 'story' }, 'fade'); }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    if (this.redirect) { this.redirect = false; g.goto('hub'); return; }
    this.t += dt;
    if (this.toastT > 0) this.toastT -= dt;
    this.ptr.update();
    const m = input.menuAny();
    const key = (k) => input.pressedKey && input.pressedKey(k);
    if (this.mode === 'dlg') {
      this.dlg.t += dt;
      if (key('Escape') || m.back) { this.skipDlg(); return; }
      if (m.confirm || this.ptr.click || key('Space')) this.dlgNext();
      return;
    }
    if (this.mode === 'pick') {
      if (m.left || m.up) this.pickSel = 0;
      if (m.right || m.down) this.pickSel = 1;
      for (const h of this.hits) if (h.pick != null && this.ptr.in(h)) { this.pickSel = h.pick; if (this.ptr.click) { this.pickCompanion(COMPANION_ORDER[h.pick]); return; } }
      if (m.confirm) { this.pickCompanion(COMPANION_ORDER[this.pickSel]); return; }
      if (m.back || key('Escape')) { if (chapterOf(this.p, this.ch).companion) this.mode = 'map'; else this.goBack(); }   // no companion yet: leave (the prologue plays again next time)
      return;
    }
    if (this.mode === 'newhero') {
      if (this.newHero) this.newHero.t += dt;
      for (const h of this.hits) if (h.nh && this.ptr.click && this.ptr.in(h) && this.newHero && this.newHero.t > 0.6) { this.closeNewHero(h.nh === 'lead'); return; }
      if ((m.confirm || m.back) && this.newHero && this.newHero.t > 0.6) { this.closeNewHero(false); this.sfx('ui_confirm'); }
      return;
    }
    if (this.mode === 'result') {
      if (this.res) this.res.t += dt;
      if ((m.confirm || m.back || (this.ptr.click && this.res && this.res.t > 0.4)) && this.res && this.res.t > 0.4) { this.closeResult(); this.sfx('ui_confirm'); }
      return;
    }
    // map
    if (this.ptr.click) for (const h of this.hits) if (this.ptr.in(h) && h.act) { h.act(); return; }
    const st = this.C.stages, i = st.findIndex((s) => s.id === this.sel);
    if (m.left || m.up) { if (i > 0) { this.sel = st[i - 1].id; this.sfx('ui_move'); } else { const pv = CHAPTER_ORDER[CHAPTER_ORDER.indexOf(this.ch) - 1]; if (pv) this.gotoChapter(pv); } }
    if (m.right || m.down) {
      const c = chapterOf(this.p, this.ch);
      if (i + 1 < st.length && i + 1 < c.stage) { this.sel = st[i + 1].id; this.sfx('ui_move'); }
      else if (i + 1 >= st.length) { const nx = CHAPTER_ORDER[CHAPTER_ORDER.indexOf(this.ch) + 1]; if (nx && chapterUnlocked(this.p, nx)) this.gotoChapter(nx); }
    }
    for (let k = 0; k < CHAPTER_ORDER.length; k++) if (key('Digit' + (k + 1))) { this.gotoChapter(CHAPTER_ORDER[k]); return; }
    if (m.confirm || key('Enter')) { this.start(); return; }
    if (key('KeyQ')) this.cycleLead(-1);
    if (key('KeyE')) this.cycleLead(1);
    if (key('KeyC')) { if (!canPickCompanion(this.p, this.ch)) { this.toast(this.C.companionMode === 'other' ? 'Your companion for this chapter is fixed by the story.' : 'Your companion is locked for this chapter.'); return; } this.mode = 'pick'; this.pickSel = Math.max(0, COMPANION_ORDER.indexOf(chapterOf(this.p, this.ch).companion)); return; }
    if (key('KeyR')) { this.playBeat(this.sel + 'i', null); return; }
    if (key('KeyW')) { this.sweep(); return; }
    if (m.back || key('Escape')) { this.goBack(); }
  }

  // ------------------------------------------------------------------ render
  mapXY(s) { return { x: MAP_R.x + ((s.x - VIEW.x0) / (VIEW.x1 - VIEW.x0)) * MAP_R.w, y: MAP_R.y + ((s.y - VIEW.y0) / (VIEW.y1 - VIEW.y0)) * MAP_R.h }; }
  render(ctx) {
    this.hits = [];
    ctx.fillStyle = '#120c0a'; ctx.fillRect(0, 0, W, H);
    if (!this.p) return;
    this.drawMap(ctx);
    this.drawColumn(ctx);
    if (this.mode === 'pick') this.drawPick(ctx);
    if ((this.mode === 'result' || this.mode === 'newhero') && this.res) this.drawResult(ctx);
    if (this.mode === 'newhero' && this.newHero) this.drawNewHero(ctx);
    if (this.mode === 'dlg' && this.dlg) this.drawDialogue(ctx);
    if (this.toastT > 0 && this.toastMsg) {
      const a = Math.min(1, this.toastT * 2), w = measure(ctx, this.toastMsg, 26, 'body', 800) + 60;
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(16,8,6,0.92)'; roundRect(ctx, MAP_R.w / 2 - w / 2, 960, w, 52, 26); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
      text(ctx, this.toastMsg, MAP_R.w / 2, 987, { size: 26, font: 'body', weight: 800, color: '#fff3d0', sw: 0 }); ctx.restore();
    }
  }
  drawMap(ctx) {
    const t = this.t, c = chapterOf(this.p, this.ch);
    if (assets.has(MAP_ART)) {
      const img = assets.img(MAP_ART);
      ctx.drawImage(img, VIEW.x0 * img.width, VIEW.y0 * img.height, (VIEW.x1 - VIEW.x0) * img.width, (VIEW.y1 - VIEW.y0) * img.height, MAP_R.x, MAP_R.y, MAP_R.w, MAP_R.h);
    } else { ctx.fillStyle = '#3a5a2a'; ctx.fillRect(MAP_R.x, MAP_R.y, MAP_R.w, MAP_R.h); }
    ctx.fillStyle = 'rgba(10,6,4,0.18)'; ctx.fillRect(MAP_R.x, MAP_R.y, MAP_R.w, MAP_R.h);
    // the village (chapter home)
    const vil = this.mapXY({ x: 0.128, y: 0.735 });
    glow(ctx, vil.x, vil.y - 20, 90, '#ffd27a', 0.35);
    text(ctx, 'Dowbrook Village', vil.x, vil.y + 46, { size: 26, color: '#fff3d0', stroke: '#2a1406', sw: 6 });
    if (assets.has('props/npc_chief_0')) drawSprite(ctx, 'props/npc_chief_' + (Math.floor(t * 1.2) % 3 === 2 ? 2 : 0), vil.x - 54, vil.y + 20, { h: 104 });
    // trails: chapter 1 (yellow) from the village; chapters 2 (red, left) and 3 (orange, right) branch off its last stage
    const st = this.C.stages;
    ctx.save(); ctx.setLineDash([14, 12]); ctx.lineDashOffset = -t * 20; ctx.lineCap = 'round';
    const ch1End = this.mapXY(CHAPTERS[CHAPTER_ORDER[0]].stages[CHAPTERS[CHAPTER_ORDER[0]].stages.length - 1]);
    for (const cid of CHAPTER_ORDER) {
      const CC = CHAPTERS[cid], cc = chapterOf(this.p, cid), on = chapterUnlocked(this.p, cid);
      let prev = cid === CHAPTER_ORDER[0] ? vil : ch1End;
      for (const s2 of CC.stages) {
        const q = this.mapXY(s2), open = on && s2.n <= cc.stage;
        ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(30,16,6,0.6)'; ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        ctx.lineWidth = 5; ctx.strokeStyle = open ? (CC.trail || '#ffe08a') : on ? 'rgba(220,210,190,0.5)' : 'rgba(150,140,130,0.35)'; ctx.stroke();
        prev = q;
      }
    }
    ctx.restore();
    // pins
    const gp = this.game.params || {}, pinStyle = PIN_STYLES.includes(String(gp.pinstyle || '').toUpperCase()) ? String(gp.pinstyle).toUpperCase() : 'B';   // user 2026-10-21 picked B (Banner Shield) as the default; ?pinstyle=A|C still previews the others
    for (const s of ALL_STORY_STAGES) {
      const sch = chapterOfStage(s.id), SC = CHAPTERS[sch], scc = chapterOf(this.p, sch), q = this.mapXY(s), ss = stageState(this.p, sch, s.id), sel = s.id === this.sel, boss = s.type === 'boss';
      const pk = sch === CHAPTER_ORDER[0] ? 1 : 0.86, R = (boss ? 42 : 34) * pk, open = chapterUnlocked(this.p, sch) && s.n <= scc.stage;
      if (pinStyle) {
        const hot = this.mode === 'map' && this.ptr.in({ x: q.x - R, y: q.y - R, w: R * 2, h: R * 2 });
        drawStoryPin(ctx, pinStyle, { x: q.x, y: q.y, n: stageNum(s), boss, ch: +gp.pinch || SC.n || 1, open, cleared: ss.cleared, stars: ss.stars, sel, hot, isNew: open && !ss.cleared && !!scc.companion, icon: s.icon, t, scale: pk });
        if (this.mode === 'map') this.hits.push({ x: q.x - R, y: q.y - R, w: R * 2, h: R * 2, act: () => this.selectStage(s.id) });
        continue;
      }
      if (sch !== this.ch) continue;   // the old disc pins (pinstyle off): current chapter only
      const hot = this.mode === 'map' && this.ptr.in({ x: q.x - R, y: q.y - R, w: R * 2, h: R * 2 });
      if (sel) glow(ctx, q.x, q.y, R * 2.4, boss ? '#ff6a4a' : '#ffd23f', 0.45 + 0.1 * Math.sin(t * 4));
      ctx.beginPath(); ctx.arc(q.x, q.y + 4, R + 4, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
      ctx.beginPath(); ctx.arc(q.x, q.y, R, 0, TAU);
      ctx.fillStyle = !open ? '#4a4038' : ss.cleared ? (boss ? '#8a2a1a' : '#2e7a3a') : boss ? '#c2361c' : '#c88a1a'; ctx.fill();
      ctx.lineWidth = sel || hot ? 6 : 4; ctx.strokeStyle = sel ? '#fff3c4' : '#1a0d06'; ctx.stroke();
      if (open) text(ctx, String(stageNum(s)), q.x, q.y + 2, { size: boss ? 34 : 30, color: '#fff8e0', stroke: '#1a0d06', sw: 5 });
      else lock(ctx, q.x, q.y, 14);
      // mission icon chip
      ctx.beginPath(); ctx.arc(q.x + R * 0.8, q.y - R * 0.75, 15, 0, TAU); ctx.fillStyle = '#1a0d06'; ctx.fill();
      missionIcon(ctx, s.icon, q.x + R * 0.8, q.y - R * 0.75, 9);
      // stars
      for (let k = 0; k < 3; k++) {
        ctx.save(); starPath(ctx, q.x - 26 + k * 26, q.y + R + 14, 11);
        ctx.fillStyle = k < ss.stars ? '#ffd23f' : 'rgba(40,30,20,0.85)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); ctx.restore();
      }
      if (open && !ss.cleared && c.companion) {
        const bob = Math.sin(t * 5) * 3;
        ctx.fillStyle = '#c2361c'; roundRect(ctx, q.x - 28, q.y - R - 34 + bob, 56, 24, 12); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
        text(ctx, 'NEW', q.x, q.y - R - 22 + bob, { size: 16, font: 'body', weight: 800, color: '#fff', sw: 0 });
      }
      if (this.mode === 'map') this.hits.push({ x: q.x - R, y: q.y - R, w: R * 2, h: R * 2, act: () => { if (open) { this.sel = s.id; this.sfx('ui_move'); } else { this.sfx('ui_back'); this.toast('Clear the previous stage first.'); } } });
    }
    // header
    ctx.fillStyle = 'rgba(14,10,16,0.78)'; roundRect(ctx, 20, 18, 760, 112, 18); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,210,140,0.6)'; ctx.stroke();
    text(ctx, `STORY  ·  CHAPTER ${this.C.n}`, 44, 46, { size: 22, font: 'body', weight: 800, color: '#ffe08a', sw: 0, align: 'left' });
    text(ctx, this.C.title, 44, 88, { size: 40, color: '#fff3d0', stroke: '#2a1406', sw: 6, align: 'left', maxWidth: 520 });
    if (isThai()) text(ctx, this.C.th, 44, 118, { size: 20, font: 'body', color: '#e8d8b8', sw: 0, align: 'left' });
    const tot = totalStars(this.p, this.ch);
    ctx.save(); starPath(ctx, 610, 74, 22); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); ctx.restore();
    text(ctx, `${tot} / ${this.C.stages.length * 3}`, 640, 76, { size: 30, color: '#fff3d0', stroke: '#2a1406', sw: 5, align: 'left' });
    // chest milestones
    this.C.chests.forEach((k, i) => {
      const x = 820 + i * 92, y = 74, got = c.chest.includes(k.at), ready = !got && tot >= k.at;
      ctx.fillStyle = got ? 'rgba(40,90,40,0.92)' : ready ? 'rgba(160,110,20,0.95)' : 'rgba(14,10,16,0.82)'; roundRect(ctx, x - 40, y - 40, 80, 80, 14); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = ready ? '#ffe27a' : 'rgba(255,210,140,0.5)'; ctx.stroke();
      if (assets.has('items/golden_box')) drawSprite(ctx, 'items/golden_box', x, y + 14, { h: 44, alpha: got ? 0.5 : 1 });
      text(ctx, `★${k.at}`, x, y + 28, { size: 18, color: '#fff3d0', stroke: '#1a0d06', sw: 4 });
      if (got) text(ctx, '✔', x + 26, y - 26, { size: 22, color: '#9dff8a', sw: 3 });
    });
    // area label (chapter 1: by its boss pin; chapters 2-3: under their first pin flag)
    if (this.C.n === 1) { const top = this.mapXY(st[st.length - 1]); text(ctx, this.C.area, top.x + 70, top.y + 10, { size: 28, color: '#fff3d0', stroke: '#2a1406', sw: 6, align: 'left', italic: true }); }
    // chapter tabs (keys 1-3): bottom-left corner of the map, under the village
    CHAPTER_ORDER.forEach((cid, i) => {
      const CC = CHAPTERS[cid], on = chapterUnlocked(this.p, cid), x = 20 + i * 112, y = MAP_R.h - 58, cur = cid === this.ch;
      ctx.fillStyle = cur ? 'rgba(120,70,20,0.95)' : 'rgba(14,10,16,0.82)'; roundRect(ctx, x, y, 104, 40, 14); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = cur ? '#ffe08a' : on ? (CC.trail || '#ffe08a') : 'rgba(200,190,170,0.4)'; ctx.stroke();
      text(ctx, `Ch.${CC.n}`, x + (on ? 52 : 62), y + 21, { size: 20, font: 'body', weight: 800, color: on ? '#fff3d0' : '#a89c88', sw: 0 });
      if (!on) lock(ctx, x + 24, y + 21, 8);
      if (this.mode === 'map') this.hits.push({ x, y, w: 104, h: 40, act: () => this.gotoChapter(cid) });
    });
  }
  drawColumn(ctx) {
    const x0 = COL_X, w = W - COL_X - 16, s = this.stage(), ss = stageState(this.p, this.ch, s.id), c = chapterOf(this.p, this.ch);
    ctx.fillStyle = 'rgba(14,10,16,0.94)'; ctx.fillRect(x0 - 10, 0, W - x0 + 10, H);
    const bb = backButton(ctx, W - 54, 54, 30, this.mode === 'map' && this.ptr.in({ x: W - 88, y: 20, w: 68, h: 68 }));
    if (this.mode === 'map') this.hits.push(Object.assign({ act: () => this.goBack() }, bb));
    // stamina + gold
    const stam = tickStamina(this.p);
    ctx.fillStyle = 'rgba(40,28,22,0.95)'; roundRect(ctx, x0 + 10, 28, 220, 44, 22); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd23f'; ctx.stroke();
    text(ctx, `Stamina ${stam.cur}/${stam.max}`, x0 + 120, 51, { size: 24, color: '#ffe27a', stroke: '#1a0d06', sw: 4 });
    goldPill(ctx, this.p.gold || 0, x0 + 246, 50, { size: 22 });
    let y = 108;
    text(ctx, `CHAPTER ${this.C.n}  ·  STAGE ${stageNum(s)}`, x0 + 14, y, { size: 22, font: 'body', weight: 800, color: s.type === 'boss' ? '#ff8a6a' : '#ffe08a', sw: 0, align: 'left' });
    y += 42;
    text(ctx, s.title, x0 + 14, y, { size: 40, color: '#fff3d0', stroke: '#2a1406', sw: 6, align: 'left', maxWidth: w - 20 });
    if (isThai()) { y += 34; text(ctx, s.th, x0 + 14, y, { size: 22, font: 'body', color: '#e8d8b8', sw: 0, align: 'left' }); }
    y += 38;
    text(ctx, stageGoal(s), x0 + 14, y, { size: 24, font: 'body', weight: 700, italic: true, color: '#bfe8a0', sw: 0, align: 'left' });
    // rec power vs the party's best
    y += 40;
    const party = storyParty(this.game, this.p, this.lead), party0 = party;
    let pow = 0;
    try { pow = Math.round(heroPower(this.p, party.lead)); } catch (e) { pow = 0; }
    text(ctx, `Rec. Power ${s.rec}`, x0 + 14, y, { size: 22, font: 'body', weight: 800, color: '#f2e6c8', sw: 0, align: 'left' });
    text(ctx, `Your lead ${pow}`, x0 + w - 10, y, { size: 22, font: 'body', weight: 800, color: pow >= s.rec ? '#9dff8a' : '#ffb08a', sw: 0, align: 'right' });
    // enemies
    y += 30;
    const ens = s.enemies || [];
    ens.slice(0, 5).forEach((id, i) => {
      const mi = storyMonsterInfo(id), ex = x0 + 50 + i * 104, ey = y + 96;
      ctx.fillStyle = 'rgba(60,40,30,0.6)'; roundRect(ctx, ex - 46, y + 4, 92, 104, 12); ctx.fill();
      if (mi && assets.has(mi.sprite)) drawSprite(ctx, mi.sprite, ex, ey, { h: mi.boss ? 96 : mi.elite ? 92 : 80 });
      if (mi) text(ctx, mi.name, ex, y + 120, { size: 13, font: 'body', weight: 800, color: '#e8d8b8', sw: 0, maxWidth: 98 });
    });
    y += 146;
    // stars
    const lines = starLines(s);
    lines.forEach((ln, k) => {
      const on = k < ss.stars;
      ctx.save(); starPath(ctx, x0 + 30, y + k * 34, 12); ctx.fillStyle = on ? '#ffd23f' : 'rgba(80,60,40,0.9)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); ctx.restore();
      text(ctx, ln, x0 + 52, y + k * 34 + 1, { size: 21, font: 'body', weight: 700, color: on ? '#ffe9a8' : '#d8ccb8', sw: 0, align: 'left', maxWidth: w - 60 });
    });
    y += 112;
    // rewards
    const first = !ss.cleared, R = first ? s.firstReward : repeatReward(s, () => 0);
    text(ctx, first ? 'FIRST CLEAR' : 'REPLAY (Gold 40% + drops)', x0 + 14, y, { size: 20, font: 'body', weight: 800, color: first ? '#ffd23f' : '#bfae8c', sw: 0, align: 'left' });
    y += 18;
    const items = first ? R.items : [...R.items, ...(s.repeatDrops || []).map(([id, n]) => ({ id, n, chance: true }))];
    items.slice(0, 6).forEach((it, i) => this.rewardTile(ctx, it, x0 + 14 + i * 94, y, 84));
    y += 96;
    text(ctx, `EXP ${R.exp || 0}  ·  BP XP ${R.bp || 0}${first && s.firstReward.title ? '  ·  Title: ' + s.firstReward.title : ''}`, x0 + 14, y, { size: 18, font: 'body', weight: 800, color: '#d8ccb8', sw: 0, align: 'left', maxWidth: w - 20 });
    // companion + party
    y += 26;
    const realComp = stageCompanion(this.p, this.ch, party0.ids.concat(party0.summons)), comp = COMPANIONS[realComp.id];
    ctx.fillStyle = 'rgba(40,28,22,0.92)'; roundRect(ctx, x0 + 10, y, w - 10, 92, 14); ctx.fill();
    if (comp) {
      portrait(ctx, comp.sprite + '_0', x0 + 56, y + 46, 36, comp.color);
      text(ctx, comp.name, x0 + 104, y + 30, { size: 24, color: comp.color, stroke: '#1a0d06', sw: 4, align: 'left' });
      text(ctx, realComp.swapped ? `Companion · ${COMPANIONS[c.companion].name} is in your party` : `Companion · ${comp.role}`, x0 + 104, y + 60, { size: 17, font: 'body', weight: 700, color: realComp.swapped ? '#ffd08a' : '#d8ccb8', sw: 0, align: 'left', maxWidth: w - 290 });
      const can = canPickCompanion(this.p, this.ch);
      const r = pillButton(ctx, can ? 'Change (C)' : 'Locked', x0 + w - 170, y + 24, 150, 44, { color: can ? '#5a3a1c' : '#3a3430', size: 19, sel: can && this.mode === 'map' && this.ptr.in({ x: x0 + w - 170, y: y + 24, w: 150, h: 44 }) });
      if (this.mode === 'map') this.hits.push(Object.assign({ act: () => { if (!can) { this.toast(this.C.companionMode === 'other' ? 'Your companion for this chapter is fixed by the story.' : 'Your companion is locked for this chapter.'); return; } this.mode = 'pick'; this.pickSel = Math.max(0, COMPANION_ORDER.indexOf(c.companion)); } }, r));
    } else if (c.companion && realComp.swapped) text(ctx, realComp.msg, x0 + 30, y + 46, { size: 20, font: 'body', weight: 700, color: '#ffd08a', sw: 0, align: 'left', maxWidth: w - 40 });
    else if (!chapterUnlocked(this.p, this.ch)) text(ctx, `Finish Chapter ${this.C.n - 1} first`, x0 + 30, y + 46, { size: 22, font: 'body', weight: 700, color: '#ffb08a', sw: 0, align: 'left' });
    else text(ctx, 'Choose a companion (prologue)', x0 + 30, y + 46, { size: 22, font: 'body', weight: 700, color: '#ffb08a', sw: 0, align: 'left' });
    y += 104;
    text(ctx, `PARTY ${party.ids.length}/${party.cap}  ·  SUMMONS ${party.summons.length}`, x0 + 14, y, { size: 18, font: 'body', weight: 800, color: '#bfae8c', sw: 0, align: 'left' });
    y += 14;
    party.ids.slice(0, 8).forEach((id, i) => heroHead(ctx, id, x0 + 40 + i * 64, y + 34, 26, { ring: i === 0 ? '#ffd23f' : '#8a7a60' }));
    party.summons.slice(0, 3).forEach((id, i) => heroHead(ctx, id, x0 + w - 30 - i * 56, y + 34, 22, { ring: '#5ad8c8' }));
    const lr = { x: x0 + 8, y: y + 2, w: 68, h: 66 };
    if (this.mode === 'map') this.hits.push(Object.assign({ act: () => this.cycleLead(1) }, lr));
    text(ctx, 'Q / E: lead hero', x0 + 14, y + 80, { size: 15, font: 'body', weight: 700, color: '#9a8a70', sw: 0, align: 'left' });
    // buttons
    const by = 974, cost = stageCost(s), ck = canStart(this.game, this.p, this.ch, s.id), sw = canSweep(this.game, this.p, this.ch, s.id);
    const hotS = this.mode === 'map' && this.ptr.in({ x: x0 + 10, y: by, w: 330, h: 70 });
    const rs = pillButton(ctx, `START  (${cost} Stamina)`, x0 + 10, by, 330, 70, { color: ck.ok ? '#2e9447' : '#6a5a48', size: 27, sel: hotS });
    if (this.mode === 'map') this.hits.push(Object.assign({ act: () => this.start() }, rs));
    const rw = pillButton(ctx, 'SWEEP', x0 + 352, by + 8, 120, 54, { color: sw.ok ? '#3a6ad0' : '#4a4038', size: 22, sel: this.mode === 'map' && this.ptr.in({ x: x0 + 352, y: by + 8, w: 120, h: 54 }) });
    if (this.mode === 'map') this.hits.push(Object.assign({ act: () => this.sweep() }, rw));
    const rr = pillButton(ctx, 'STORY', x0 + 482, by + 8, 104, 54, { color: '#7a4a1c', size: 21, sel: this.mode === 'map' && this.ptr.in({ x: x0 + 482, y: by + 8, w: 104, h: 54 }) });
    if (this.mode === 'map') this.hits.push(Object.assign({ act: () => this.playBeat(s.id + 'i', null) }, rr));
    text(ctx, 'Lost or left stages give the Stamina back.', x0 + 14, by - 18, { size: 16, font: 'body', weight: 700, color: '#9a8a70', sw: 0, align: 'left' });
  }
  rewardTile(ctx, it, x, y, size) {
    if (it.id === 'moon') {
      ctx.fillStyle = '#2a2448'; roundRect(ctx, x, y, size, size, 12); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#a8b8ff'; ctx.stroke();
      if (assets.has('icons/feather')) drawSprite(ctx, 'icons/feather', x + size / 2, y + size * 0.78, { h: size * 0.6 });
      text(ctx, `x${it.n}`, x + size - 8, y + size - 12, { size: 20, color: '#fff', stroke: '#1a0d06', sw: 4, align: 'right' });
      return;
    }
    itemTile(ctx, { id: it.id, n: it.n }, x, y, size, {});
    if (it.chance) text(ctx, '%', x + 12, y + 14, { size: 18, color: '#9dff8a', stroke: '#1a0d06', sw: 3 });
  }
  drawPick(ctx) {
    ctx.fillStyle = 'rgba(8,4,10,0.82)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'Choose your companion', W / 2, 120, { size: 56, color: '#fff3d0', stroke: '#2a1406', sw: 8 });
    text(ctx, this.C.companionMode === 'locked' ? 'Who goes into the Glowing Wood with you? Locked once Stage 12 is cleared - they will see it through to the end.'
      : 'Your companion fights beside you in every stage (no party slot). You can change later.', W / 2, 180, { size: 24, font: 'body', weight: 700, color: '#d8ccb8', sw: 0, maxWidth: W - 120 });
    COMPANION_ORDER.forEach((id, i) => {
      const C = COMPANIONS[id], x = W / 2 - 520 + i * 560, y = 240, w = 480, h = 660, sel = this.pickSel === i;
      if (sel) glow(ctx, x + w / 2, y + h / 2, 420, C.color, 0.28);
      ctx.fillStyle = 'rgba(30,20,16,0.96)'; roundRect(ctx, x, y, w, h, 24); ctx.fill();
      ctx.lineWidth = sel ? 6 : 3; ctx.strokeStyle = sel ? C.color : 'rgba(255,210,140,0.4)'; ctx.stroke();
      const art = C.sprite + '_' + (sel ? (Math.floor(this.t * 1.5) % 2 ? 3 : 0) : 0);
      drawShadow(ctx, x + w / 2, y + 330, 70, 20, 0.4);
      if (assets.has(art)) drawSprite(ctx, art, x + w / 2, y + 330, { h: 270 * (EYE_K[C.sprite] || 1) });
      text(ctx, C.name, x + w / 2, y + 380, { size: 44, color: C.color, stroke: '#1a0d06', sw: 7 });
      text(ctx, C.role, x + w / 2, y + 424, { size: 24, font: 'body', weight: 800, color: '#ffe08a', sw: 0 });
      wrapText(ctx, C.desc, x + 30, y + 466, w - 60, 28, { size: 20, color: '#e8dcc8' });
      C.skills.forEach((k, j) => { text(ctx, `${k.name} (${k.cd}s)`, x + 30, y + 548 + j * 40, { size: 21, font: 'body', weight: 800, color: '#bfe8a0', sw: 0, align: 'left' }); });
      text(ctx, C.perk, x + w / 2, y + 636, { size: 17, font: 'body', weight: 700, italic: true, color: '#c8b898', sw: 0, maxWidth: w - 40 });
      this.hits.push({ x, y, w, h, pick: i });
    });
    text(ctx, 'Click a card or press Enter', W / 2, 960, { size: 26, font: 'body', weight: 700, color: '#bfae8c', sw: 0 });
  }
  drawResult(ctx) {
    const r = this.res, win = r.result === 'win' || r.result === 'sweep', s = this.C.byId[r.stage] || this.stage();
    ctx.fillStyle = 'rgba(8,4,10,0.78)'; ctx.fillRect(0, 0, W, H);
    const x = W / 2 - 520, y = 150, w = 1040, h = 760;
    ctx.fillStyle = 'rgba(30,20,16,0.97)'; roundRect(ctx, x, y, w, h, 26); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = win ? '#ffd23f' : '#c2361c'; ctx.stroke();
    const head = r.result === 'sweep' ? 'SWEPT!' : win ? 'STAGE CLEAR!' : r.result === 'abandon' ? 'STAGE LEFT' : 'DEFEATED...';
    text(ctx, head, W / 2, y + 74, { size: 72, color: win ? '#ffe27a' : '#ff8a6a', stroke: '#2a1406', sw: 9 });
    text(ctx, `Stage ${stageNum(s)} · ${s.title}`, W / 2, y + 140, { size: 30, font: 'body', weight: 800, color: '#f2e6c8', sw: 0 });
    // stars
    const st = r.stars || [false, false, false], lines = starLines(s);
    for (let k = 0; k < 3; k++) {
      const pop = Math.min(1, Math.max(0, (r.t - 0.3 - k * 0.25) * 4)), on = st[k] && pop > 0;
      ctx.save(); starPath(ctx, W / 2 - 130 + k * 130, y + 230, 48 * (on ? 0.6 + 0.4 * pop : 1)); ctx.fillStyle = on ? '#ffd23f' : 'rgba(70,52,36,0.95)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); ctx.restore();
      text(ctx, lines[k] || '', W / 2 - 130 + k * 130, y + 300, { size: 15, font: 'body', weight: 700, color: st[k] ? '#ffe9a8' : '#9a8a70', sw: 0, maxWidth: 124 });
    }
    let ry = y + 360;
    if (win) {
      text(ctx, r.first ? 'FIRST CLEAR REWARDS' : 'REWARDS', W / 2, ry, { size: 26, font: 'body', weight: 800, color: r.first ? '#ffd23f' : '#d8ccb8', sw: 0 });
      ry += 24;
      const items = (r.rewards || []).filter((it) => it.id !== 'exp' && it.id !== 'bp');
      const n = Math.min(8, items.length), x0 = W / 2 - (n * 104) / 2;
      items.slice(0, 8).forEach((it, i) => this.rewardTile(ctx, it, x0 + i * 104 + 6, ry, 92));
      if (!n) text(ctx, 'No drops this time (replay drops x Story drop rate)', W / 2, ry + 46, { size: 22, font: 'body', weight: 700, color: '#bfae8c', sw: 0 });
      ry += 120;
      const exp = (r.rewards || []).find((it) => it.id === 'exp'), bp = (r.rewards || []).find((it) => it.id === 'bp');
      text(ctx, `Hero EXP +${exp ? exp.n : 0} each  ·  Battle Pass XP +${bp ? bp.n : 0}${r.gained ? `  ·  +${r.gained} ★` : ''}`, W / 2, ry, { size: 24, font: 'body', weight: 800, color: '#bfe8a0', sw: 0 });
      ry += 40;
      if (r.title) text(ctx, `New title: ${r.title}`, W / 2, ry, { size: 28, color: '#ffe27a', stroke: '#2a1406', sw: 5 });
      for (const k of r.chests || []) { ry += 38; text(ctx, `Star chest ★${k.at} opened!`, W / 2, ry, { size: 24, font: 'body', weight: 800, color: '#ffd23f', sw: 0 }); }
      if (r.chapterDone) {
        ry += 50;
        glow(ctx, W / 2, ry, 300, '#ffd23f', 0.25);
        text(ctx, `CHAPTER ${this.C.n} COMPLETE!`, W / 2, ry, { size: 40, color: '#ffe27a', stroke: '#2a1406', sw: 7 });
        const nx = CHAPTERS[CHAPTER_ORDER[CHAPTER_ORDER.indexOf(this.ch) + 1]];
        const sub = this.C.n === 1 ? 'Thornback Outpost is open for Territory (coming soon).' : r.heroJoined ? `${(HEROES[r.heroJoined] || {}).name || r.heroJoined} joined your heroes!${nx ? `  ·  Chapter ${nx.n} is open.` : ''}` : nx ? `Chapter ${nx.n} is open.` : 'The Fruit Treaty holds. Every troop has its own land.';
        text(ctx, sub, W / 2, ry + 42, { size: 22, font: 'body', weight: 700, color: '#d8ccb8', sw: 0, maxWidth: w - 60 });
      }
    } else {
      text(ctx, r.refund ? `Stamina returned: +${r.refund}` : 'No Stamina was spent.', W / 2, ry + 30, { size: 30, font: 'body', weight: 800, color: '#9dff8a', sw: 0 });
      text(ctx, 'Tip: your companion and CPU heroes level with your party. Try another lead hero (Q / E).', W / 2, ry + 90, { size: 22, font: 'body', weight: 700, color: '#bfae8c', sw: 0 });
    }
    if (r.t > 0.4) text(ctx, 'Click or press Enter to continue', W / 2, y + h - 34, { size: 22, font: 'body', weight: 700, color: '#bfae8c', sw: 0 });
  }
  /** NEW HERO card (a companion joined the army: chapters 2-3), with the hero's kit and a "Lead with" button. */
  drawNewHero(ctx) {
    const N = this.newHero, h = HEROES[N.id] || {}, C = COMPANIONS[N.comp] || COMPANIONS[N.id] || {}, t = N.t;
    ctx.fillStyle = 'rgba(6,3,8,0.86)'; ctx.fillRect(0, 0, W, H);
    const x = W / 2 - 560, y = 110, w = 1120, hh = 860, col = C.color || '#ffd23f';
    for (let i = 0; i < 12; i++) {   // rays
      const a = t * 0.3 + (i / 12) * TAU; ctx.save(); ctx.globalAlpha = 0.08; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x + 300, y + 420);
      ctx.lineTo(x + 300 + Math.cos(a - 0.08) * 700, y + 420 + Math.sin(a - 0.08) * 700); ctx.lineTo(x + 300 + Math.cos(a + 0.08) * 700, y + 420 + Math.sin(a + 0.08) * 700); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = 'rgba(30,20,16,0.97)'; roundRect(ctx, x, y, w, hh, 28); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke();
    const pop = Math.min(1, t * 2.5);
    text(ctx, 'NEW HERO!', W / 2, y + 70, { size: 76 * (0.7 + 0.3 * pop), color: '#ffe27a', stroke: '#2a1406', sw: 10 });
    glow(ctx, x + 290, y + 480, 260, col, 0.35 + 0.08 * Math.sin(t * 3));
    const art = (C.sprite || 'heroes/story_odo') + '_' + (Math.floor(t * 1.4) % 2 ? 3 : 0);
    drawShadow(ctx, x + 290, y + 660, 110, 26, 0.45);
    if (assets.has(art)) drawSprite(ctx, art, x + 290, y + 660, { h: 430 * (EYE_K[C.sprite] || 1) * pop });
    const tx = x + 560;
    text(ctx, h.name || C.heroName || N.id, tx, y + 190, { size: 64, color: col, stroke: '#1a0d06', sw: 8, align: 'left' });
    text(ctx, C.heroRole || h.title || '', tx, y + 246, { size: 28, font: 'body', weight: 800, color: '#ffe08a', sw: 0, align: 'left' });
    text(ctx, `${C.heroName || h.name || ''} joins your heroes!`, tx, y + 292, { size: 24, font: 'body', weight: 700, color: '#e8dcc8', sw: 0, align: 'left' });
    const kit = [['skill', { name: h.skillName, desc: h.skillDesc }], ['ult', { name: h.ultName, desc: h.ultDesc }]];
    kit.forEach(([k, sk], i) => {
      const yy = y + 330 + i * 178, icon = (h.icons && h.icons[k]) || `icons/${N.id}_${k}`;
      ctx.fillStyle = 'rgba(60,40,30,0.7)'; roundRect(ctx, tx - 10, yy - 10, 530, 166, 16); ctx.fill();
      if (assets.has(icon)) drawSprite(ctx, icon, tx + 50, yy + 102, { h: 96 }); else { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(tx + 50, yy + 54, 44, 0, TAU); ctx.fill(); }
      text(ctx, (k === 'skill' ? 'SKILL · ' : 'ULT · ') + ((sk && sk.name) || '?'), tx + 112, yy + 22, { size: 24, font: 'body', weight: 800, color: '#fff3d0', sw: 0, align: 'left', maxWidth: 390 });
      if (sk && sk.desc) wrapText(ctx, say(sk.desc), tx + 112, yy + 50, 400, 22, { size: 16, color: '#d8ccb8' });
    });
    if (h.trait && h.trait.name) text(ctx, `Trait · ${h.trait.name}`, tx, y + 700, { size: 22, font: 'body', weight: 800, color: '#bfe8a0', sw: 0, align: 'left', maxWidth: 520 });
    const b1 = { x: tx, y: y + 740, w: 260, h: 64 }, b2 = { x: tx + 280, y: y + 745, w: 220, h: 54 };
    pillButton(ctx, `Lead with ${h.name || 'them'}`, b1.x, b1.y, b1.w, b1.h, { color: '#2e9447', size: 24, sel: this.ptr.in(b1) });
    pillButton(ctx, 'Continue', b2.x, b2.y, b2.w, b2.h, { color: '#5a3a1c', size: 22, sel: this.ptr.in(b2) });
    this.hits.push(Object.assign({ nh: 'lead' }, b1), Object.assign({ nh: 'close' }, b2));
    text(ctx, 'Find them in the Heroes tent, Loadouts and PvP teams.', W / 2, y + hh - 30, { size: 20, font: 'body', weight: 700, color: '#bfae8c', sw: 0 });
  }
  drawDialogue(ctx) {
    const d = this.dlg, ln = d.lines[d.i], who = ln[0];
    ctx.fillStyle = 'rgba(8,4,10,0.74)'; ctx.fillRect(0, 0, W, H);
    // speakers: the NPC side (left) and the hero side (right)
    const left = who === 'lead' ? (this._lastLeft || 'chief') : who === 'narrator' ? (this._lastLeft || null) : who;
    if (who !== 'lead' && who !== 'narrator') this._lastLeft = who;
    const lead = this.lead || this.p.heroId;
    const hurt = this.C.n === 2 && d.beat === 'e' && d.i < 5 && (left === 'odo' || left === 'nell');   // chapter-2 epilogue: the injured companion
    if (left) speaker(ctx, left, 520, 860, 470, this.t, who !== left && who !== 'narrator', false, hurt);
    speaker(ctx, 'lead:' + lead, W - 520, 860, 470, this.t, who !== 'lead', true);
    // text box
    const bx = 200, by = 800, bw = W - 400, bh = 230;
    ctx.fillStyle = 'rgba(20,12,10,0.95)'; roundRect(ctx, bx, by, bw, bh, 24); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#e6cf96'; ctx.stroke();
    const nm = speakerName(who, lead);
    if (nm) {
      const nw = measure(ctx, nm, 30, 'display') + 60;
      ctx.fillStyle = speakerColor(who); roundRect(ctx, bx + 40, by - 30, nw, 54, 18); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
      text(ctx, nm, bx + 40 + nw / 2, by - 2, { size: 30, color: '#fff8e8', stroke: '#1a0d06', sw: 5 });
    }
    const full = say(ln[1]), shown = full.slice(0, Math.floor(d.t * 40));
    wrapText(ctx, shown, bx + 50, by + 60, bw - 100, 44, { size: 32, color: who === 'narrator' ? '#d8ccb8' : '#fff3e0', italic: who === 'narrator' });
    text(ctx, `${d.i + 1}/${d.lines.length}   ·   Enter / click: next   ·   Esc: skip`, bx + bw - 30, by + bh - 24, { size: 18, font: 'body', weight: 700, color: '#9a8a70', sw: 0, align: 'right' });
    const title = d.beat === 'p' ? this.C.prologue.title : d.beat === 'e' ? this.C.epilogue.title : (this.C.byId[d.beat.slice(0, -1)] || {}).title;
    if (title) text(ctx, title, W / 2, 190, { size: 44, color: '#fff3d0', stroke: '#2a1406', sw: 7 });
  }
}

// ------------------------------------------------------------------ helpers
/** Tiny procedural mission icons (map pins): sword | shield | cart | paw | skull. */
function missionIcon(ctx, kind, x, y, r) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  if (kind === 'sword') { ctx.beginPath(); ctx.moveTo(-r * 0.8, r * 0.8); ctx.lineTo(r * 0.8, -r * 0.8); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.75, r * 0.15); ctx.lineTo(-r * 0.15, r * 0.75); ctx.stroke(); }
  else if (kind === 'shield') { ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.85, -r * 0.6); ctx.quadraticCurveTo(r * 0.8, r * 0.6, 0, r); ctx.quadraticCurveTo(-r * 0.8, r * 0.6, -r * 0.85, -r * 0.6); ctx.closePath(); ctx.fill(); }
  else if (kind === 'cart') { ctx.fillRect(-r * 0.9, -r * 0.6, r * 1.8, r * 0.9); ctx.beginPath(); ctx.arc(-r * 0.45, r * 0.55, r * 0.35, 0, TAU); ctx.arc(r * 0.45, r * 0.55, r * 0.35, 0, TAU); ctx.fill(); }
  else if (kind === 'paw') { ctx.beginPath(); ctx.ellipse(0, r * 0.35, r * 0.5, r * 0.4, 0, 0, TAU); ctx.fill(); for (const [dx, dy] of [[-0.6, -0.3], [-0.2, -0.75], [0.2, -0.75], [0.6, -0.3]]) { ctx.beginPath(); ctx.arc(dx * r, dy * r, r * 0.22, 0, TAU); ctx.fill(); } }
  else if (kind === 'skull') { ctx.beginPath(); ctx.arc(0, -r * 0.15, r * 0.75, 0, TAU); ctx.fill(); ctx.fillRect(-r * 0.4, r * 0.3, r * 0.8, r * 0.5); ctx.fillStyle = '#1a0d06'; ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.15, r * 0.2, 0, TAU); ctx.arc(r * 0.3, -r * 0.15, r * 0.2, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function lock(ctx, x, y, s) {
  ctx.fillStyle = '#d8ccb8'; roundRect(ctx, x - s, y - s * 0.2, s * 2, s * 1.5, 4); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#d8ccb8'; ctx.beginPath(); ctx.arc(x, y - s * 0.3, s * 0.65, Math.PI, 0); ctx.stroke();
}
function portrait(ctx, id, x, y, r, ring) {
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = '#3a2a20'; ctx.fill(); ctx.clip();
  if (assets.has(id)) drawSprite(ctx, id, x, y + r * 2.5, { h: r * 3.6 });
  ctx.restore(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = 4; ctx.strokeStyle = ring || '#e6cf96'; ctx.stroke();
}
const CAST_NAMES = { chief: 'Seera', odo: 'Sergeant Odo', nell: 'Nell', narrator: '' };
function speakerName(who, lead) {
  if (who === 'lead') return (HEROES[lead] || {}).name || 'Hero';
  if (who.startsWith('mon:')) { const mi = storyMonsterInfo(who.slice(4)); return mi ? mi.name : '???'; }
  return CAST_NAMES[who] != null ? CAST_NAMES[who] : who;
}
function speakerColor(who) { return who === 'chief' ? '#a0702a' : who === 'odo' ? '#4a7a3a' : who === 'nell' ? '#b04a3a' : who.startsWith('mon:') ? '#4a4a52' : '#5a3a8a'; }
/** Big standing art: 'chief' | 'odo' | 'nell' | 'lead:<hero>' | 'mon:<id>'. */
function speaker(ctx, who, x, y, h, t, dim, flip, hurt = false) {
  let id = null, hh = h, fl = flip;
  const bob = 1 + Math.sin(t * 2.2 + x) * 0.012;
  if (who === 'chief') { id = 'props/npc_chief_' + (dim ? 0 : (Math.floor(t * 0.8) % 2 ? 3 : 0)); hh = h * (EYE_K['props/npc_chief'] || 1) * (108 / 110); }
  else if (who === 'odo' || who === 'nell') { const C = COMPANIONS[who]; id = hurt && assets.has(C.sprite + '_hurt') ? C.sprite + '_hurt' : C.sprite + '_0'; hh = h * (EYE_K[C.sprite] || 1) * (108 / 110) * (id.endsWith('_hurt') ? 0.78 : 1); }
  else if (who.startsWith('lead:')) { const hid = who.slice(5); id = `heroes/${hid}_0`; hh = h * heroDrawScale(hid); }
  else if (who.startsWith('mon:')) { const mi = storyMonsterInfo(who.slice(4)); id = mi && mi.sprite; hh = h * (mi && mi.boss ? 1.35 : 1); fl = false; }
  if (!id || !assets.has(id)) return;
  drawShadow(ctx, x, y, hh * 0.22, hh * 0.06, 0.35);
  drawSprite(ctx, id, x, y, { h: hh, flip: !!fl, sy: bob, tint: dim ? '#140c1c' : null, tintAlpha: dim ? 0.55 : 0 });
}
/** Debug / shots: stages 1..n cleared (3 stars each but the last), companion chosen, every beat before them seen. */
export function seedDemo(game, p, ch, n, comp) {
  // n = the global stage number (1..30): every stage up to it is cleared, across chapters (chapter 1 companion = comp,
  // chapter 2 = the same one, who joins as a hero at the end of chapter 2; chapter 3 = the other one)
  const first = COMPANIONS[comp] ? comp : 'odo', other = COMPANION_ORDER.find((x) => x !== first);
  const st = storyOf(p);
  for (const cid of CHAPTER_ORDER) {
    const C = CHAPTERS[cid], c = chapterOf(p, cid);
    if (C.requires && !st.flags[C.requires]) break;
    c.companion = C.companionMode === 'other' ? (st.joined[first] ? other : first) : first;
    if (!c.seen.includes('p')) c.seen.push('p');
    for (const s of C.stages) if (stageNum(s) <= n) { c.won[s.id] = Date.now(); c.stars[s.id] = stageNum(s) === n ? 2 : 3; c.seen.push(s.id + 'i', s.id + 'o'); }
    c.stage = Math.max(1, Math.min(C.stages.length, C.stages.filter((s) => c.won[s.id]).length + 1));
    if (C.stages.every((s) => c.won[s.id])) {
      c.done = true; st.flags[C.flag] = true; c.seen.push('e');
      const cp = COMPANIONS[c.companion];
      if (C.heroJoin === 'companion' && cp && cp.hero && !st.joined[cp.id]) { st.joined[cp.id] = cid; grantHero(p, cp.hero); }
    }
  }
  if (game && game.persist) game.persist();
}
export { LL, rgba, itemName, STORY_RULES };
