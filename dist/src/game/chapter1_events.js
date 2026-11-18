// CHAPTER 1 battle events (game/march.js hooks; data game/chapter1.js):
//   talkHud      the story lines of a stage (CH1_TALK start / win): a portrait card at the top of the screen, ~3.4 s per line
//   tutorialHud  stage 1 = the first battle with Liu Bei: one "how to play" tip after another during fight 1
//   ch1Win       the last fight is won: stage progress (profile.ch1.cleared), the Peach Blossom girls join after stage 8 / 14,
//                then phase 'outro' (win lines; after stage 2 the PICK popup: Miko or Nami fights with us) -> the room ends
import { input } from '../core/input.js';
import { W, H } from '../core/engine.js';
import { text, drawSprite, roundRect, glow, wrapText } from '../core/render.js';
import { clamp, easeOutBack } from '../core/math.js';
import { activeProfile, grantHero, grantCopy, noteNewHeroes } from './profile.js';
import { HEROES as DB } from '../data/heroes_db.js';
import { DB_ROW } from '../mtw/db_battle.js';
import { heroDisabled } from '../data/heroes.js';
import { HEROES, heroDrawScale } from '../data/heroes.js';
import { expStoryWin, expDungeonClear } from './exp_story.js';
import { recordExdWin } from './exp_dungeon.js';
import { ch1Of, TALK_NAME, PEACH_GIRLS, otherGirl, CH1_SCENES, CH1_COUNT, CH1_BOSS_STAGES } from './chapter1.js';
import { ch2Progress } from './chapter2.js';

const GIRL_TXT = {
  miko: { job: 'ทวน · นักรบง้าวศาลเจ้า', desc: 'มิโกะแห่งศาลเจ้าดอกท้อ ใช้ง้าวยาวกวาดศัตรูเป็นวง ใจกล้า ไม่ยอมแพ้ใคร' },
  rosethief: { job: 'โจร · โจรสาวกุหลาบ', desc: 'นามิ โจรสาวกุหลาบ ว่องไว ฟันเร็ว ชอบแกล้งพวกผ้าเหลือง' },
};
const nameOf = (id) => (HEROES[id] && (HEROES[id].th || HEROES[id].name)) || id;
// stage 3 reward (user 2026-10-28: "เมื่อจบด่าน 3 ให้สุ่มขุนพลระดับ c มาไม่ใช่ตัวเดิม ... เครื่องหมายตกใจที่หน้าหลัก ตรงจัดทัพ"): 2 different
// random class-C database generals that are in the game; owning one already = a real extra copy (profile.js grantCopy)
export const CH1_STAGE3 = { stage: 3, n: 2, cls: 'C' };
export function stage3Pool() { return Object.entries(DB_ROW).filter(([id, no]) => DB[no] && DB[no].Class === CH1_STAGE3.cls && HEROES[id] && !heroDisabled(id) && !id.startsWith('cap_')).map(([id]) => id); }
// ONE stage-3 reward, 2 generals in all (bug 2026-10-29: "หลังจบด่าน 3 ได้ตัวซ้ำผ้าเหลือง มาเพิ่ม จากปกติได้ 2 ตัวกลายเป็น 4 ตัว"):
// the 2 picked here are ALSO the story scene's recruits (profile.ch1.recruits, scenes/ch1talk.js only shows them, grants nothing);
// generals not owned yet come first, a copy only when every one is owned.
export function grantStage3(p, rand = Math.random) {
  const c = ch1Of(p);
  if (Array.isArray(c.stage3Got) && c.stage3Got.length) return [];   // given already (never twice)
  const own = new Set((p && p.unlockedHeroes) || []), all = stage3Pool(), got = [];
  for (const pool of [all.filter((id) => !own.has(id)), all.filter((id) => own.has(id))]) while (got.length < CH1_STAGE3.n && pool.length) got.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  for (const id of got) grantCopy(p, id);
  noteNewHeroes(p, got, 'ch1_03');
  c.stage3Got = got.slice(); c.recruits = got.slice();
  for (const id of got) if (!c.joined.includes(id)) c.joined.push(id);
  return got;
}

// ------------------------------------------------------------------ win -> progress -> outro
/** Explore story fight won (level exd_<dg>_story): the next beat (its guest joins / its scene plays after the results). */
function expWin(o) {
  const w = o.world, g = w.game, p = g ? activeProfile(g) : null;
  const b = p && expStoryWin(p, o.L.exd.dg);
  if (!b) return;
  if (g.persist) g.persist();
  const c = o.partyCenter();
  w.fx.sticker(c.x, c.y - 320, b.reward && b.reward.hero ? 'มีขุนพลใหม่เข้าร่วมกองทัพ!' : 'เนื้อเรื่องดำเนินต่อ!', '#b8f07a');
}
/** A normal dungeon run won: the trust quest of the Explore story counts it (game/exp_story.js expDungeonClear). */
function expTrustWin(o) {
  const w = o.world, g = w.game, p = g ? activeProfile(g) : null;
  const r = p && expDungeonClear(g, p, o.L.exd.dg);
  if (!r) return;
  if (g.persist) g.persist();
  const c = o.partyCenter();
  w.fx.sticker(c.x, c.y - 320, r.beat ? 'ได้รับความไว้ใจแล้ว! มีขุนพลใหม่เข้าร่วมกองทัพ!' : `ความไว้ใจ ${r.done}/${r.runs} รอบ`, '#b8f07a');
}
export function ch1Win(o, fin) {
  if (o.L && o.L.ch2) { ch2Win(o, fin); return; }
  const no = o.L && o.L.ch1;
  if (!no && o.L && o.L.onWin) { try { o.L.onWin(o); } catch (e) { console.warn('[march] onWin', e); }   // war map tower / village fights (game/wp_play.js)
    if (o.nextMsg && o.world && o.world.fx && o.world.fx.sticker) { const c = o.partyCenter(); o.world.fx.sticker(c.x, c.y - 320, o.nextMsg, '#ffd23f'); } }
  if (!no) { if (o.L && o.L.exd) { if (o.L.exd.story) expWin(o); else { recordExdWin(o.world.game ? activeProfile(o.world.game) : null, o.L.exd.dg, o.L.exd.diff); expTrustWin(o); } } fin(); return; }   // recordExdWin: the next difficulty opens
  const w = o.world, g = w.game, p = g ? activeProfile(g) : null, c = ch1Of(p);
  let first = true;   // the win lines play on the first clear only (replays skip them)
  if (p) {
    first = no > c.cleared;
    if (first) c.cleared = no;
    const join = (id, msg) => { if (id && !c.joined.includes(id)) { c.joined.push(id); grantHero(p, id); o.joinMsg = `${nameOf(id)} ${msg}`; } };
    if (no >= CH1_BOSS_STAGES[0] && c.pick) join(c.pick, 'เข้าร่วมกองทัพแล้ว! (บาดเจ็บ · พักที่ซากุระ)');
    if (no >= CH1_BOSS_STAGES[1] && c.pick) join(otherGirl(c.pick), 'เข้าร่วมกองทัพแล้ว!');
    if (first && no === CH1_STAGE3.stage) { const got = grantStage3(p); if (got.length) o.joinMsg = `ได้ขุนพลใหม่ ${got.length} ตัว: ${got.map(nameOf).join(', ')} · ไปจัดทัพได้เลย!`; }
    if (first && no < CH1_COUNT) o.nextMsg = `เปิดด่าน ${no + 1} แล้ว!`;
    if (first && no === CH1_COUNT) o.nextMsg = 'เปิดแคว้นใหม่: แคว้นจงซาน! · หอสัญญาณเปิดให้แย่งชิง';   // region 2 + the war map towers (scenes/warmap.js)
    if (first && CH1_SCENES[no]) c.pendingTalk = no;   // the story scene plays after the results screen (scenes/ch1talk.js)
    if (g.persist) g.persist();
  }
  o.phase = 'outro'; o.phaseT = 0; o.outroDone = fin;
  o.talk = first && o.L.talk && o.L.talk.win ? { lines: o.L.talk.win, i: 0, t: 0 } : null;
  if (o.joinMsg) w.fx.sticker(o.partyCenter().x, o.partyCenter().y - 320, o.joinMsg, '#b8f07a');
  else if (o.nextMsg) w.fx.sticker(o.partyCenter().x, o.partyCenter().y - 320, o.nextMsg, '#ffd23f');
}

/** Chapter 2 (game/chapter2.js): stage progress, the win lines of the first clear, the story scene after the results screen. */
function ch2Win(o, fin) {
  const w = o.world, g = w.game, p = g ? activeProfile(g) : null;
  const r = p ? ch2Progress(p, o.L.ch2) : { first: false, nextMsg: null };
  if (p && g.persist) g.persist();
  o.phase = 'outro'; o.phaseT = 0; o.outroDone = fin;
  o.talk = r.first && o.L.talk && o.L.talk.win ? { lines: o.L.talk.win, i: 0, t: 0 } : null;
  if (r.nextMsg) w.fx.sticker(o.partyCenter().x, o.partyCenter().y - 320, r.nextMsg, '#ffd23f');
}

export function ch1Outro(o, dt) {
  if (o.talk) {
    o.talk.t += dt;
    if (o.talk.t > 3.0) { o.talk.t = 0; if (++o.talk.i >= o.talk.lines.length) o.talk = null; }
    return;
  }
  if (o.ch1Pop) return;
  if (o.phaseT < 1.2) return;
  o.phase = 'done';
  if (o.outroDone) o.outroDone();
}

// ------------------------------------------------------------------ the Peach Blossom pick (world paused)
export function ch1Ui(o) {
  const P = o.ch1Pop;
  P.t += 1 / 60;
  const m = input.menuAny ? input.menuAny() : {}, mouse = input.mouse || { x: -1, y: -1 }, click = !!(input.menu('kb1') || {}).click;
  if (m.left) P.sel = 0;
  if (m.right) P.sel = 1;
  const hit = P.rects.findIndex((r) => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h);
  if (hit >= 0 && (mouse.x !== P.mx || mouse.y !== P.my)) P.sel = hit;
  P.mx = mouse.x; P.my = mouse.y;
  if (P.t > 0.5 && (m.confirm || (click && hit >= 0))) pickGirl(o, PEACH_GIRLS[click && hit >= 0 ? hit : P.sel]);
}

export function pickGirl(o, id) {
  const w = o.world, g = w.game, p = g ? activeProfile(g) : null;
  const c = ch1Of(p);
  c.pick = id;
  if (g && g.persist) g.persist();
  o.ch1Pop = null; w.paused = false; o.phaseT = 0;
  const pc = o.partyCenter();
  w.fx.sticker(pc.x, pc.y - 300, `${nameOf(id)} จะร่วมรบกับเรา!`, '#ffb0d0');
  if (g && g.audio) g.audio.sfx('blessing', { vol: 0.7 });
}

const CW = 520, CH = 560;
export function ch1Hud(ctx, o) {
  const P = o.ch1Pop;
  if (!P) return;
  const k = easeOutBack(clamp(P.t / 0.35, 0, 1));
  ctx.fillStyle = 'rgba(10,4,10,0.74)'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, 120); ctx.scale(k, k);
  glow(ctx, 0, 0, 460, '#ffb0d0', 0.25);
  text(ctx, 'หมู่บ้านดอกท้อ', 0, 0, { size: 70, color: '#ffd8e8', stroke: '#3a0a1c', sw: 10 });
  ctx.restore();
  text(ctx, 'ป้าหัวหน้าหมู่บ้าน: "ลูกหลานของเรา 2 คนอยากร่วมสู้ เลือกได้ 1 คนไปกับท่าน"', W / 2, 200, { size: 28, font: 'body', weight: 800, color: '#f3e3c0', stroke: '#140a10', sw: 4 });
  text(ctx, 'คนที่เลือกจะร่วมรบด่าน 3-8 และเข้ากองทัพหลังด่าน 8 · อีกคนจะมาช่วยด่าน 9-14 และเข้ากองทัพหลังด่าน 14', W / 2, 242, { size: 22, font: 'body', weight: 700, color: '#cdbb98', sw: 0 });
  P.rects = [];
  PEACH_GIRLS.forEach((id, i) => {
    const x = W / 2 + (i ? 40 : -40 - CW), y = 290, sel = P.sel === i, T = GIRL_TXT[id];
    P.rects.push({ x, y, w: CW, h: CH });
    if (sel) glow(ctx, x + CW / 2, y + CH / 2, 380, '#ffb0d0', 0.35);
    roundRect(ctx, x, y, CW, CH, 26); ctx.fillStyle = sel ? '#4a1c30' : '#2a1420'; ctx.fill();
    ctx.lineWidth = sel ? 6 : 3; ctx.strokeStyle = sel ? '#ffd0e0' : '#8a5a6a'; ctx.stroke();
    drawSprite(ctx, `heroes/${id}_0`, x + CW / 2, y + 340, { h: 280 * heroDrawScale(id) });
    text(ctx, nameOf(id), x + CW / 2, y + 392, { size: 40, color: '#fff3f8', stroke: '#2a0a14', sw: 6 });
    text(ctx, T.job, x + CW / 2, y + 434, { size: 24, font: 'body', weight: 800, color: '#ffc0d8', sw: 0 });
    wrapText(ctx, T.desc, x + 30, y + 470, CW - 60, 30, { size: 21, weight: 700, color: '#f0dcc8' });
  });
  text(ctx, 'คลิกการ์ด หรือ ลูกศร + Enter / Space', W / 2, H - 50, { size: 22, font: 'body', weight: 800, color: '#cdbb98', sw: 0 });
}

// ------------------------------------------------------------------ story lines + tutorial tips
export function talkHud(ctx, o) {
  const T = o.talk;
  if (!T || o.ch1Pop || o.pick || o.captivePop) return;
  const ln = T.lines[T.i];
  if (!ln) return;
  const [who, say] = ln, a = clamp(T.t / 0.25, 0, 1), bw = 1100, bh = 150, x = W / 2 - bw / 2, y = 150;
  ctx.save(); ctx.globalAlpha = a;
  roundRect(ctx, x, y, bw, bh, 22); ctx.fillStyle = 'rgba(24,14,8,0.9)'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#d9b45a'; ctx.stroke();
  const hero = HEROES[who];
  if (hero) {
    ctx.save(); roundRect(ctx, x + 14, y + 14, 122, 122, 16); ctx.clip();
    ctx.fillStyle = '#3a2416'; ctx.fillRect(x + 14, y + 14, 122, 122);
    drawSprite(ctx, `heroes/${who}_0`, x + 75, y + 230, { h: 230 * heroDrawScale(who) });
    ctx.restore();
  }
  const tx = hero ? x + 160 : x + 40;
  text(ctx, TALK_NAME[who] || nameOf(who), tx, y + 38, { size: 28, color: '#ffd86a', stroke: '#140a06', sw: 5, align: 'left' });
  wrapText(ctx, say, tx, y + 72, bw - (tx - x) - 30, 34, { size: 27, weight: 800, color: '#fff3d8' });
  ctx.restore();
}

const TIPS = [
  ['เล่าปี่', 'ใช้ปุ่ม WASD หรือลูกศร เพื่อเดิน'],
  ['เล่าปี่', 'กด J หรือคลิกซ้าย เพื่อโจมตี'],
  ['เล่าปี่', 'คลิกขวา เพื่อใช้สกิล (ใช้แล้วต้องรอคูลดาวน์)'],
  ['เล่าปี่', 'กด Q เพื่อใช้อัลติเมต เมื่อเกจเต็ม'],
  ['เล่าปี่', 'กด Space เพื่อพุ่งหลบการโจมตีของศัตรู'],
  ['เล่าปี่', 'กด F1-F4 สั่งทัพ: ปกป้อง / ตั้งแถว / บุก / กำแพงโล่'],
];
export function tutorialHud(ctx, o) {
  const T = o.tut;
  if (!T || o.talk || o.pick) return;
  const tip = TIPS[T.i];
  if (!tip) return;
  const a = clamp(T.t / 0.3, 0, 1) * clamp((5.5 - T.t) / 0.3, 0, 1), bw = 860, x = W / 2 - bw / 2, y = H - 350;
  ctx.save(); ctx.globalAlpha = a;
  roundRect(ctx, x, y, bw, 86, 43); ctx.fillStyle = 'rgba(12,30,18,0.88)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#8ae07a'; ctx.stroke();
  text(ctx, `สอนเล่น ${T.i + 1}/${TIPS.length}`, x + 40, y + 43, { size: 22, color: '#b8f07a', stroke: '#0a1a0a', sw: 4, align: 'left' });
  text(ctx, tip[1], x + bw / 2 + 70, y + 43, { size: 28, font: 'body', weight: 800, color: '#fff3d8', stroke: '#0a1a0a', sw: 4 });
  ctx.restore();
}
