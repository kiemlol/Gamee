// EXPLORE v2 — the Fight card (a paused trip waiting at a battle) and the battle result card after a room battle
// launched from the Explore page (docs/ARCH.md §21). Logic: game/explore_battle.js.
// V9: the auto-resolve chance is pendingFight().chance (the trip's camp perks applied: Lan Ying's tactics = party power
// +10 %, Smudge's ink = Gloom foes -10 %); active perks show as chips next to the power line, V9 places show their volume.
import { W, H } from '../core/engine.js';
import { tr } from '../core/i18n.js';
import { text, panel, glow, roundRect, drawSprite, drawShadow, measure } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { assets } from '../core/assets.js';
import { HEROES } from '../data/heroes.js';
import { LOCATIONS, EXP_TYPES } from '../data/expeditions.js';
import { pendingFight, foeMonster, autoChance, roomFor, gloomFoe } from '../game/explore_battle.js';
import { monsterInfo } from '../game/explore_monsters.js';
import { chunky, cream, stamp, drawKeys, CREAM } from './screens_ui.js';
import { levelPill } from './hub_ui.js';
import { pillButton, backButton } from './hub_items.js';
import { verdict, fightAlert } from './expedition_ui.js';
export { fightAlert };
import { BEAT_BY_ID } from '../data/explore_story.js';
import { ARC_BY_ID } from '../data/explore_heroes.js';   // V8 Hero Tale battles (story.side)

const TAU = Math.PI * 2;
const inR = (S, r) => S.ptr && S.ptr.in(r);
const hname = (id) => (HEROES[id] && HEROES[id].name) || id;

function modalFrame(ctx, S, x, y, w, h, k, color) {
  ctx.fillStyle = 'rgba(6,4,10,0.74)'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H / 2); const s = 0.9 + 0.1 * easeOutBack(clamp(k / 0.25, 0, 1)); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = '#1c1418'; roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 22); ctx.fill();
  panel(ctx, x, y, w, h, 'dark', { seed: 171 });
  ctx.lineWidth = 5; ctx.strokeStyle = color; roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 18); ctx.stroke();
  S.modalRect = { x, y, w, h };
  const br = backButton(ctx, x + w - 18, y + 18, 28, S.isFocus('close') || inR(S, { x: x + w - 46, y: y - 10, w: 56, h: 56 }));
  return () => { S.hit('close', br, () => S.back()); ctx.restore(); };
}

/** S.fc = {entryId, hero, t} */
export function drawFightCard(ctx, S, t, now) {
  const fc = S.fc, pf = pendingFight(S.p, fc.entryId, now);
  if (!pf) { S.mode = 'map'; S.fc = null; return; }
  const story = pf.story, L = LOCATIONS[pf.loc], mon = foeMonster(pf.foe);
  const x = 250, y = 90, w = W - 500, h = H - 180, col = story ? '#ffb020' : '#ff4a3a';
  const done = modalFrame(ctx, S, x, y, w, h, fc.t, col);
  chunky(ctx, story ? (story.side ? 'HERO TALE BATTLE!' : 'STORY BATTLE!') : 'FIGHT!', W / 2, y + 64, 64, { gradient: story ? (story.side ? ['#ffe0f0', '#ff6a9a'] : ['#fff4c8', '#ffb020']) : ['#ffe0d0', '#ff5a3a'] });
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
  text(ctx, `${L.vol > 1 ? tr(L.name) : L.name}  ·  ${EXP_TYPES[L.type].name}${pf.vol > 1 ? `  ·  Vol ${ROMAN[pf.vol] || pf.vol}` : ''}`, W / 2, y + 118, { size: 24, font: 'body', weight: 800, color: '#e6d4ab', sw: 0 });
  // foe art
  const fx = x + 330, fy = y + 560;
  glow(ctx, fx, fy - 170, 300, story ? '#ffb020' : '#9b6bff', 0.3 + Math.sin(t * 3) * 0.06);
  drawShadow(ctx, fx, fy, 150, 34, 0.5);
  if (mon && assets.has(mon.sprite)) {
    const hh = mon.boss ? 380 : mon.elite ? 330 : 250;
    drawSprite(ctx, mon.sprite, fx, fy, { h: hh, flip: false, sy: 1 + Math.sin(t * 2.5) * 0.015, tint: mon.tint, tintAlpha: 0.35 });
  }
  const foeName = tr(pf.name);
  chunky(ctx, foeName.charAt(0).toUpperCase() + foeName.slice(1), fx, fy + 60, 40, { maxWidth: 560, gradient: ['#ffffff', story ? '#ffd23f' : '#ff9a7a'] });
  if (story) text(ctx, story.side && ARC_BY_ID[story.side] ? `${ARC_BY_ID[story.side].title}  ·  ${story.title}` : story.title, fx, fy + 106, { size: 24, font: 'body', weight: 800, italic: true, color: '#ffe08a', sw: 0, maxWidth: 600 });
  // right side: power, hero choice, buttons
  const rx = x + 660, rw = w - 700;
  const pw = pf.entry.power, vd = verdict(pw, pf.rec), ch = pf.chance != null ? pf.chance : autoChance(pw, pf.rec, pf.foe, pf.perks);
  cream(ctx, 'YOUR PARTY', rx, y + 190, 28, { align: 'left' });
  text(ctx, `Power ${pw}  vs  recommended ${pf.rec}`, rx, y + 232, { size: 24, font: 'body', weight: 800, color: vd.color, sw: 0, align: 'left' });
  // V9: camp perks that change the auto-resolve chance (pf.chance already has them): chips on the YOUR PARTY line
  const K = pf.perks || {}, chips = [];
  if (K.tactics) chips.push([`Tactics +${Math.round(K.tactics * 100)}% power`, '#3a7ab0']);
  if (K.ink && gloomFoe(pf.foe)) chips.push([`Ink: foe -${Math.round(K.ink * 100)}%`, '#5a4aa8']);
  let cx = rx + rw;
  for (const [lab, col] of chips.reverse()) {
    const cw = measure(ctx, lab, 16, 'body', 800) + 24;
    cx -= cw;
    ctx.fillStyle = col; roundRect(ctx, cx, y + 176, cw, 28, 14); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#e6cf96'; ctx.stroke();
    text(ctx, lab, cx + cw / 2, y + 191, { size: 16, font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
    cx -= 8;
  }
  text(ctx, 'Choose who YOU play. The others fight beside you as hero allies.', rx, y + 270, { size: 20, font: 'body', weight: 700, italic: true, color: '#d8c8a8', sw: 0, align: 'left', maxWidth: rw });
  const ids = pf.entry.heroes.map((hh) => hh.id);
  if (!ids.includes(fc.hero)) fc.hero = ids[0];
  const tw = Math.min(200, (rw - 20 * (ids.length - 1)) / ids.length);
  ids.forEach((id, i) => {
    const r = { x: rx + i * (tw + 20), y: y + 300, w: tw, h: 220 }, on = fc.hero === id, foc = S.isFocus('fh:' + id) || inR(S, r);
    if (on) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.7, '#ffd23f', 0.3);
    ctx.fillStyle = on ? '#3a5a2a' : 'rgba(34,24,22,0.95)'; roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
    ctx.lineWidth = on ? 4 : foc ? 3 : 2; ctx.strokeStyle = on ? '#ffd23f' : foc ? '#e6cf96' : '#5a4a3a'; ctx.stroke();
    ctx.save(); roundRect(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 60, 12); ctx.clip();
    drawSprite(ctx, `heroes/${id}_${on ? Math.floor(t * 4) % 2 : 0}`, r.x + r.w / 2, r.y + r.h - 50, { h: (r.h - 60) * 0.95 });
    ctx.restore();
    text(ctx, hname(id), r.x + r.w / 2, r.y + r.h - 38, { size: 22, color: on ? '#fff3c4' : '#e6d4ab', stroke: '#120a08', sw: 4, maxWidth: r.w - 10 });
    const hh = pf.entry.heroes[i];
    levelPill(ctx, hh.level, r.x + r.w / 2, r.y + r.h - 14, 14);
    if (on) { ctx.fillStyle = '#ffd23f'; roundRect(ctx, r.x + r.w / 2 - 34, r.y - 14, 68, 26, 13); ctx.fill(); text(ctx, 'YOU', r.x + r.w / 2, r.y - 1, { size: 17, color: '#2a1406', sw: 0 }); }
    S.hit('fh:' + id, r, () => { fc.hero = id; S.sfx('ui_card', { vol: 0.6 }); });
  });
  // what waits in the room (biome pool + Explore monsters)
  const R = roomFor(pf), mons = [];
  if (R.boss) mons.push(R.boss); if (R.elite) mons.push(R.elite);
  for (const [id] of Object.entries(R.pool).sort((a2, b2) => b2[1] - a2[1])) { if (mons.length >= 4) break; if (!mons.includes(id)) mons.push(id); }
  cream(ctx, 'YOU WILL FACE', rx, y + 546, 20, { align: 'left' });
  mons.forEach((id, i) => {
    const mi = monsterInfo(id), mx = rx + rw / 8 + i * (rw / 4);
    if (!mi) return;
    drawShadow(ctx, mx, y + 622, 34, 9, 0.4);
    if (assets.has(mi.sprite)) drawSprite(ctx, mi.sprite, mx, y + 622, { h: mi.boss ? 60 : mi.elite ? 56 : 50, tint: mi.tint, tintAlpha: 0.35 });
    text(ctx, mi.name, mx, y + 644, { size: 15, font: 'body', weight: 800, color: mi.boss || mi.elite ? '#ffb09a' : '#e6d4ab', sw: 0, maxWidth: rw / 4 - 8 });
  });
  // buttons
  const by = y + h - 220;
  const fr = { x: rx, y: by, w: rw, h: 84 };
  glow(ctx, fr.x + fr.w / 2, fr.y + 42, 300, '#ff5a3a', 0.2 + Math.sin(t * 5) * 0.06);
  pillButton(ctx, 'FIGHT!', fr.x, fr.y, fr.w, fr.h, { sel: S.isFocus('fight') || inR(S, fr), color: '#c2361c', size: 40 });
  drawKeys(ctx, ['F'], fr.x - 4, fr.y - 4, 18);
  S.hit('fight', fr, () => S.launchFight());
  const ar = { x: rx, y: by + 100, w: rw * 0.6, h: 62 }, lr = { x: rx + rw * 0.6 + 14, y: by + 100, w: rw * 0.4 - 14, h: 62 };
  pillButton(ctx, `Auto-resolve (${Math.round(ch * 100)}%)`, ar.x, ar.y, ar.w, ar.h, { sel: S.isFocus('auto') || inR(S, ar), color: '#5a4a8a', size: 22 });
  drawKeys(ctx, ['R'], ar.x - 4, ar.y - 4, 16);
  pillButton(ctx, 'Later', lr.x, lr.y, lr.w, lr.h, { sel: S.isFocus('later') || inR(S, lr), color: '#6a4a2a', size: 22 });
  S.hit('auto', ar, () => S.autoFight());
  S.hit('later', lr, () => S.back());
  text(ctx, story ? (story.side ? 'Win it to continue the Hero Tale! Lose, and you can challenge it again on the next trip.' : 'Win it to continue the story! Auto-resolve: 70% loot, story only on a win.') : 'Win in battle: +50% loot and bonus EXP. Auto-resolve: 70% loot.', W / 2, y + h - 40, { size: 19, font: 'body', weight: 700, italic: true, color: '#bfae8c', sw: 0, maxWidth: w - 80 });
  if (!S.focus || S.focus === 'close') S.focus = 'fight';
  done();
}

/** S.br = {result, won, foe, story, reached, t} */
export function drawBattleResult(ctx, S, t) {
  const br = S.br;
  const x = 460, y = 240, w = W - 920, h = 560;
  const win = br.result === 'win' && br.won, abandon = br.result === 'abandon';
  const done = modalFrame(ctx, S, x, y, w, h, br.t, win ? '#7dff8a' : abandon ? '#a08860' : '#ff5a3a');
  if (abandon) {
    chunky(ctx, 'BATTLE LEFT', W / 2, y + 90, 60);
    text(ctx, 'The party is still waiting at the battle. Fight again or auto-resolve when you are ready.', W / 2, y + 200, { size: 24, font: 'body', weight: 700, color: '#e6d4ab', sw: 0, maxWidth: w - 100 });
  } else {
    stamp(ctx, win ? 'VICTORY!' : 'DEFEAT', W / 2, y + 120, 0.95, Math.min(1, br.t * 3), -0.06, win ? '#5ac04a' : '#e0402a');
    const foe = br.foe ? tr(br.foe) : 'the monsters';
    text(ctx, win ? 'The party pushes on with extra loot!' : 'The party retreats home with what it found.', W / 2, y + 260, { size: 28, font: 'body', weight: 800, color: CREAM, sw: 0, maxWidth: w - 80 });
    text(ctx, foe, W / 2, y + 304, { size: 22, font: 'body', weight: 700, italic: true, color: '#bfae8c', sw: 0, maxWidth: w - 80 });
    if (win && br.story) {
      glow(ctx, W / 2, y + 370, 260, '#ffd23f', 0.3);
      const b = BEAT_BY_ID[br.story];
      text(ctx, b && b.side ? 'HERO TALE CONTINUES!' : 'STORY CONTINUES!', W / 2, y + 368, { size: 34, color: '#ffe27a', stroke: '#2a1406', sw: 6 });
      if (b) text(ctx, `${b.title} complete  ·  +1 Star Token`, W / 2, y + 408, { size: 21, font: 'body', weight: 800, color: '#f6ead0', sw: 0 });
    }
  }
  const r = { x: W / 2 - 160, y: y + h - 110, w: 320, h: 70 };
  pillButton(ctx, 'Continue', r.x, r.y, r.w, r.h, { sel: true, color: '#2e9447', size: 30 });
  S.hit('ok', r, () => S.closeResult());
  if (!S.focus || S.focus === 'close') S.focus = 'ok';
  done();
}
