// CHAPTER 1 STORY SCENE (user 2026-10-25: "เมื่อชนะทำบทสนทนาเนื้อเรื่องต่อ ป้าแก่ npc จะมาคุยด้วย แล้วคนในหมู่บ้านจะเข้ามาช่วยกัน
// อาสาออกรบ โดยให้เลือก 2 ตัว ... เมื่อชนะด่าน 3 ลุงก็จะมาคุยเรื่องน้ำในบ่อ"). Plays game/chapter1.js CH1_SCENES[no] once after the
// results screen of the first win of stage `no` (profile.ch1.pendingTalk): a Three Kingdoms background, the cast standing left /
// right (speaker lit and bobbing, the others darkened), the red-lacquer talk board (dialogue.js boardCanvas) with a typewriter.
// Then: scene.pick -> the Peach Blossom choice (Miko / Nami); scene.next 'stage2' -> forced play: a big button starts stage 2;
// else back to the camp.  params {no}
// Explore story (game/exp_story.js): params {scene, heading, names, art, beat, back, backParams, then} plays that scene instead;
// Chapter 1 progress is never touched, then -> then() | goto(back).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, drawCover, vignette, wrapText, glow, roundRect } from '../core/render.js';
import { easeOutCubic, easeOutBack, clamp } from '../core/math.js';
import { HEROES, heroDrawScale } from '../data/heroes.js';
import { activeProfile, grantHero, canAdventure, staminaNextMs, fmtCountdown } from '../game/profile.js';
import { CH1_SCENES, TALK_NAME, PEACH_GIRLS, ch1Of, ch1Recruits } from '../game/chapter1.js';
import { startCh1Stage } from '../game/chapter1_start.js';
import { expSeen } from '../game/exp_story.js';
import { BOX, boardCanvas, namePlate, revealRich, plainLen } from './dialogue.js';
import { chevron, letterbox, hintRow, anyTok, chunky, INK, Pointer } from './screens_ui.js';

const CPS = 46, FEET = 820, FIG_H = 495;
const NPC_ART = { chief: 'npcs/ch1_chief_0', aunt: 'npcs/ch1_aunt_0' };   // Han village heads (assets/src/ch1_npc)
const GIRL_TXT = {
  miko: { job: 'ทวน · นักรบง้าวศาลเจ้า', desc: 'ใช้ง้าวยาวกวาดศัตรูเป็นวง ใจกล้า ไม่ยอมแพ้ใคร' },
  rosethief: { job: 'โจร · โจรสาวกุหลาบ', desc: 'ว่องไว ฟันเร็ว ชอบแกล้งพวกผ้าเหลือง' },
};
let EXT = null;   // the Explore story params while one plays
const nameOf = (id) => (EXT && EXT.names && EXT.names[id]) || TALK_NAME[id] || (HEROES[id] && (HEROES[id].th || HEROES[id].name)) || id;

export default class Ch1TalkScene {
  constructor(game) { this.game = game; this.ptr = new Pointer(); }
  enter(params = {}) {
    const g = this.game;
    this.p = activeProfile(g);
    this.ext = EXT = params.scene ? params : null;
    this.no = +params.no || (this.p && ch1Of(this.p).pendingTalk) || 1;
    this.sc = this.ext ? this.ext.scene : CH1_SCENES[this.no];
    this.t = 0; this.i = 0; this.chars = 0; this.lineT = 0; this.phase = 'talk'; this.sel = 0; this.rects = []; this.left = false;
    if (!this.sc) { this.finish(); return; }
    if (this.sc.recruit && this.p) {   // stage 3: the two random Class C recruits take the 'r1' / 'r2' places
      const [r1, r2] = ch1Recruits(this.p), sub = (id) => (id === 'r1' ? r1 : id === 'r2' ? r2 : id);
      this.recruits = [r1, r2].filter(Boolean); this.rn = { r1n: nameOf(r1), r2n: nameOf(r2) };
      this.sc = Object.assign({}, this.sc, { left: this.sc.left.map(sub), right: this.sc.right.map(sub).filter(Boolean), lines: this.sc.lines.map((l) => [sub(l[0]), l[1], l[2]]) });
    }
    if (params.go && this.sc.next === 'stage2') { this.phase = 'go'; this.t = 1; }   // back in Sakura before stage 2: straight to the button
    this.cast = [];
    this.sc.left.forEach((id, k) => this.cast.push({ id, side: 'left', x: 330 + k * 300, k, lit: 0 }));
    this.sc.right.forEach((id, k) => this.cast.push({ id, side: 'right', x: W - 360 - k * 300, k, lit: 0 }));
    g.audio.music('calm');
  }
  get line() { return this.sc.lines[this.i]; }
  say(l) { return String(l[1]).replace(/\{name\}/g, (this.p && this.p.name) || '').replace(/\{(r[12]n)\}/g, (m, k) => (this.rn && this.rn[k]) || ''); }

  update(dt) {
    if (this.left) return;
    const g = this.game, m = input.menuAny ? input.menuAny() : {};
    const click = !!(input.menu('kb1') || {}).click, mouse = input.mouse || { x: -1, y: -1 };
    this.t += dt; this.lineT += dt; if (this.noteT > 0) this.noteT -= dt;
    if (this.phase === 'talk') {
      const len = plainLen(this.say(this.line));
      this.chars = Math.min(len, this.chars + CPS * dt);
      for (const c of this.cast) c.lit += ((c.id === this.line[0] ? 1 : 0) - c.lit) * Math.min(1, dt * 8);
      if ((m.confirm || click) && this.t > 0.4) {
        if (this.chars < len) { this.chars = len; return; }
        if (this.i + 1 < this.sc.lines.length) { this.i++; this.chars = 0; this.lineT = 0; g.audio.sfx('ui_card', { vol: 0.45 }); if (this.line[2] === 'jump') g.audio.sfx('pickup', { vol: 0.4, pitch: 1.4 }); }
        else this.endTalk();
      }
      if (m.back && this.t > 0.6) this.endTalk();   // skip the rest
      return;
    }
    // choice / go buttons
    const hit = this.rects.findIndex((r) => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h);
    if (hit >= 0 && (mouse.x !== this.mx || mouse.y !== this.my)) this.sel = hit;
    this.mx = mouse.x; this.my = mouse.y;
    if (m.left) this.sel = 0;
    if (m.right) this.sel = Math.min(this.rects.length - 1, 1);
    if (this.lineT < 0.5) return;
    const pickK = click && hit >= 0 ? hit : m.confirm ? this.sel : -1;
    if (pickK < 0) return;
    if (this.phase === 'pick') this.choose(PEACH_GIRLS[pickK]);
    else if (this.phase === 'go') {
      const prof = activeProfile(g);   // fix 2026-10-25: the same Stamina check as the war map's GO (scenes/warmap.js); the cost is paid by the run as usual
      if (prof && !canAdventure(g, prof)) { g.audio.sfx('ui_back'); this.note = `Stamina หมด · +1 ใน ${fmtCountdown(staminaNextMs(prof))}`; this.noteT = 2.5; return; }
      g.audio.sfx('blessing'); this.left = true; startCh1Stage(g, 2);
    }
  }
  endTalk() {
    this.game.audio.sfx('ui_confirm');
    if (this.recruits && this.p) {   // the stage-3 recruits join the army now
      const c = ch1Of(this.p);
      for (const id of this.recruits) if (!c.joined.includes(id)) c.joined.push(id);   // already given by the stage-3 win (chapter1_events.js grantStage3) - never a 2nd grant
      this.recruits = null; this.game.audio.sfx('level_up', { vol: 0.7 });
    }
    this.lineT = 0; this.sel = 0;
    if (this.sc.pick && this.p && !ch1Of(this.p).pick) { this.phase = 'pick'; return; }
    if (this.sc.next === 'stage2') { this.done(); this.phase = 'go'; return; }
    this.finish();
  }
  choose(id) {
    const g = this.game, c = ch1Of(this.p);
    c.pick = id; this.chosen = id;
    g.audio.sfx('level_up', { vol: 0.7 }); g.audio.sfx('blessing', { vol: 0.5 });
    this.finish();
  }
  done() { if (this.ext) { if (this.ext.beat && this.p) expSeen(this.p, this.ext.beat); if (this.game.persist) this.game.persist(); return; } if (this.p) { const c = ch1Of(this.p); if (c.pendingTalk === this.no) c.pendingTalk = null; if (this.game.persist) this.game.persist(); } }
  finish() {
    this.done();
    if (this.left) return;
    this.left = true;
    const X = this.ext; EXT = null;
    if (X && X.then) { X.then(this.game); return; }
    if (X) { this.game.goto(X.back || 'expedition', X.backParams || {}, 'fade'); return; }
    this.game.goto('hub', { from: 'results' }, 'fade');
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t;
    ctx.fillStyle = '#0b0712'; ctx.fillRect(0, 0, W, H);
    if (!this.sc) return;
    const bg = assets.has(this.sc.bg) ? this.sc.bg : 'bg/old_well_village';
    drawCover(ctx, bg, 0, 0, W, H, { zoom: 1.04 + Math.min(0.04, t * 0.002) });
    // no vignette: the story backgrounds keep the new bright colours (user 2026-11-01: "ไปทำฉากแบบนี้กับเนื้องเรื่องอื่นๆด้วยให้แนวเดียวกัน")
    const line = this.line;
    const order = this.cast.slice().sort((a, b) => (a.id === line[0]) - (b.id === line[0]) || b.k - a.k);
    for (const c of order) {
      const k = easeOutCubic(clamp((t - 0.05 - c.k * 0.1) / 0.55, 0, 1));
      if (k <= 0) continue;
      const act = this.phase === 'talk' && c.id === line[0], dir = c.side === 'left' ? 1 : -1;
      let x = c.x + (1 - k) * -dir * 700, y = FEET + (1 - c.lit) * 18;
      if (act) {
        if (this.chars < plainLen(this.say(line))) y -= Math.abs(Math.sin(this.lineT * 11)) * 7;
        if (line[2] === 'jump' && this.lineT < 0.5) y -= Math.sin((this.lineT / 0.5) * Math.PI) * 60;
        if (line[2] === 'shake' && this.lineT < 0.6) x += Math.sin(this.lineT * 70) * 9 * (1 - this.lineT / 0.6);
      }
      if (c.lit > 0.05) glow(ctx, x, FEET - 280, 280, '#ffd890', 0.16 * c.lit);
      this.figure(ctx, c.id, x, y, { flip: c.side === 'right', tint: c.lit < 0.99 ? '#07040e' : null, tintAlpha: 0.6 * (1 - c.lit), alpha: k });
    }
    if (this.phase === 'talk') this.renderBoard(ctx, line);
    else if (this.phase === 'pick') this.renderPick(ctx);
    else if (this.phase === 'go') this.renderGo(ctx);
    letterbox(ctx, Math.min(1, t * 3), 44);
    chunky(ctx, this.ext ? this.ext.heading || '' : `บทที่ 1 · หลังด่าน ${this.no}`, W / 2, 24, 30, { gradient: ['#fff3c8', '#ffb81e'] });
  }
  figure(ctx, id, x, y, o) {
    const me = id === 'you' ? (this.p && this.p.heroId) : null;
    const xa = this.ext && this.ext.art && this.ext.art[id];
    const spr = me ? `heroes/${me}_0` : xa && assets.has(xa) ? xa : NPC_ART[id] && assets.has(NPC_ART[id]) ? NPC_ART[id] : HEROES[id] ? `heroes/${id}_0` : id === 'chief' ? 'props/npc_chief_0' : null;
    if (!spr) return;
    const hid = me || (HEROES[id] ? id : null);
    drawSprite(ctx, spr, x, y, { h: FIG_H * (hid ? heroDrawScale(hid) / heroDrawScale('milo') : 1), flip: o.flip, tint: o.tint, tintAlpha: o.tintAlpha, alpha: o.alpha, sy: 1 + Math.sin(this.t * 2.4 + x) * 0.008 });
  }
  renderBoard(ctx, line) {
    const bk = easeOutBack(clamp((this.t - 0.15) / 0.45, 0, 1));
    ctx.save(); ctx.translate(0, (1 - bk) * 380);
    const bc = boardCanvas();
    if (bc) ctx.drawImage(bc, BOX.x - 30, BOX.y - 30);
    const right = this.cast.find((c) => c.id === line[0] && c.side === 'right');
    const pw = 400, ph = 96, nx = right ? BOX.x + BOX.w - 70 - pw : BOX.x + 70, ny = BOX.y - 64;
    ctx.save(); ctx.translate(nx + pw / 2, ny + ph / 2);
    namePlate(ctx, pw, ph);
    const nm = line[0] === 'you' ? (this.p && this.p.name) || 'You' : nameOf(line[0]);
    text(ctx, nm, 0, 3, { size: nm.length > 12 ? 34 : 44, color: '#4a1408', stroke: '#f6ecd4', sw: 4, maxWidth: pw - 80 });
    ctx.restore();
    const str = this.say(line);
    wrapText(ctx, revealRich(str, Math.floor(this.chars)), BOX.x + 130, BOX.y + 92, BOX.w - 260, 50, { size: 38, weight: 700, color: INK, boldColor: '#a0300f' });
    if (this.chars >= plainLen(str)) chevron(ctx, BOX.x + BOX.w - 110, BOX.y + BOX.h - 52 + Math.sin(this.t * 7) * 6, 14, 'down', '#a0300f');
    ctx.restore();
    hintRow(ctx, [[[anyTok('confirm')], 'ต่อไป'], [[anyTok('back')], 'ข้าม']], { y: H - 22, size: 24, x: W - 420 });
  }
  renderPick(ctx) {
    const k = easeOutBack(clamp(this.lineT / 0.35, 0, 1)), CW = 500, CH = 520;
    ctx.fillStyle = 'rgba(10,4,10,0.6)'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 130); ctx.scale(k, k);
    text(ctx, 'เลือกคนที่จะไปรบกับเรา', 0, 0, { size: 64, color: '#ffd8e8', stroke: '#3a0a1c', sw: 10 });
    ctx.restore();
    text(ctx, 'คนที่เลือกร่วมรบด่าน 3-8 · อีกคนจะมาช่วยด่าน 9-14 · จบด่าน 14 ได้ทั้งสองคนเข้ากองทัพ', W / 2, 200, { size: 24, font: 'body', weight: 800, color: '#f3e3c0', stroke: '#140a10', sw: 4 });
    this.rects = [];
    PEACH_GIRLS.forEach((id, i) => {
      const x = W / 2 + (i ? 40 : -40 - CW), y = 250, sel = this.sel === i, T = GIRL_TXT[id];
      this.rects.push({ x, y, w: CW, h: CH });
      if (sel) glow(ctx, x + CW / 2, y + CH / 2, 360, '#ffb0d0', 0.35);
      roundRect(ctx, x, y, CW, CH, 26); ctx.fillStyle = sel ? 'rgba(90,24,40,0.95)' : 'rgba(42,20,32,0.92)'; ctx.fill();
      ctx.lineWidth = sel ? 6 : 3; ctx.strokeStyle = sel ? '#ffd27a' : '#8a5a6a'; ctx.stroke();
      drawSprite(ctx, `heroes/${id}_0`, x + CW / 2, y + 330, { h: 270 * heroDrawScale(id) });
      text(ctx, nameOf(id), x + CW / 2, y + 382, { size: 40, color: '#fff3f8', stroke: '#2a0a14', sw: 6 });
      text(ctx, T.job, x + CW / 2, y + 424, { size: 24, font: 'body', weight: 800, color: '#ffc0d8', sw: 0 });
      wrapText(ctx, T.desc, x + 30, y + 460, CW - 60, 30, { size: 22, weight: 700, color: '#f0dcc8' });
    });
    hintRow(ctx, [[[anyTok('move')], 'เลือก'], [[anyTok('confirm')], 'ตกลง']], { y: H - 22, size: 24, x: W - 420 });
  }
  renderGo(ctx) {
    const k = easeOutBack(clamp(this.lineT / 0.4, 0, 1)), bs = 1 + Math.sin(this.t * 5) * 0.04;
    ctx.fillStyle = 'rgba(10,4,4,0.45)'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 360); ctx.scale(k, k);
    text(ctx, 'หมู่บ้านดอกท้อกำลังตกอยู่ในอันตราย!', 0, 0, { size: 54, color: '#ffe6b0', stroke: '#3a1004', sw: 9 });
    ctx.restore();
    const bw = 620, bh = 130, x = W / 2 - bw / 2, y = 470;
    this.rects = [{ x, y, w: bw, h: bh }];
    ctx.save(); ctx.translate(W / 2, y + bh / 2); ctx.scale(bs * k, bs * k);
    glow(ctx, 0, 0, 380, '#ff8a3a', 0.4);
    roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 30); ctx.fillStyle = '#b8281e'; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
    text(ctx, 'ไปรบ! ด่าน 2', 0, -8, { size: 56, color: '#fff8e8', stroke: '#3a0a04', sw: 8 });
    text(ctx, 'ช่วยหมู่บ้านดอกท้อ', 0, 40, { size: 24, font: 'body', weight: 800, color: '#ffe0b0', sw: 0 });
    ctx.restore();
    if (this.noteT > 0 && this.note) text(ctx, this.note, W / 2, y + bh + 60, { size: 30, font: 'body', weight: 800, color: '#ff9a7a', stroke: '#2a0a04', sw: 5 });   // no Stamina (fix 2026-10-25)
    hintRow(ctx, [[[anyTok('confirm')], 'ไปรบ!']], { y: H - 22, size: 24, x: W - 300 });
  }
}
