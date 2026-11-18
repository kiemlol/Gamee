// DUNGEON GATE (user 2026-10-30: the mock-up "หน้าเข้าดัน" was approved - "ทำดันเจี้ยนต่อ"). ?scene=dungeon&dg=zombie|monkey.
// Left: the dungeon's battle painting with its story boss and two minions. Right: a parchment card - name, blurb, Normal / Hard / Hell,
// the 3 rooms (room 1, room 2, BOSS), the possible bosses, the drops (dungeon materials + basic resources, no wearables), the
// recommended power and ENTER (1 Stamina, like every battle). Entering = game/march.js startMarch on level exd_<dg>_<diff>
// (game/exp_dungeon.js); the army is the one arranged in camp (march.armyParty). The last difficulty is kept per dungeon (profile.exd).
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, drawCover, vignette, glow, roundRect, wrapText } from '../core/render.js';
import { clamp } from '../core/math.js';
import { activeProfile, canAdventure, staminaNextMs, fmtCountdown, tickStamina } from '../game/profile.js';
import { armyParty, startMarch } from '../game/march.js';
import { DUNGEONS, DUNGEON_ORDER, DIFFS, DIFF_ORDER, levelIdOf, dropPreview, storyLevelOf, diffOpen } from '../game/exp_dungeon.js';
import { expStoryFight, expGuest, playPreScene } from '../game/exp_story.js';
import { EXD_BOSS_IDS, EXD_MINIONS, EXD_BOSSES } from '../data/enemies_exd.js';
import { EX_MATS } from '../data/exp_items.js';
import { itemIcon, itemName } from '../data/items.js';
import { Pointer, hintRow, anyTok } from './screens_ui.js';

const PX = 1130, PY = 40, PW = 760, PH = 1000;   // the parchment card
const ENTER = { x: PX + 140, y: PY + PH - 120, w: PW - 280, h: 92 }, BACK = { x: 24, y: 20, w: 92, h: 82 };
const tabR = (i) => ({ x: PX + 40 + i * ((PW - 80) / 3), y: PY + 190, w: (PW - 80) / 3 - 10, h: 62 });
const INK = '#3a1e0c';
const STORY = { x: 300, y: 930, w: 520, h: 96 };   // the Explore story fight (game/exp_story.js), over the painting

export default class DungeonScene {
  constructor(game) { this.game = game; this.ptr = new Pointer(); }
  enter(params = {}) {
    this.params = params; this.t = 0; this.note = null; this.left = false;
    this.p = activeProfile(this.game);
    this.dg = DUNGEONS[params.dg] ? params.dg : DUNGEON_ORDER[0];
    const mem = this.p && this.p.exd && this.p.exd[this.dg];
    this.diff = DIFFS[params.diff] ? params.diff : mem && DIFFS[mem.diff] ? mem.diff : 'normal';
    while (!diffOpen(this.p, this.dg, this.diff)) this.diff = DIFF_ORDER[DIFF_ORDER.indexOf(this.diff) - 1];   // a locked difficulty is never picked
    this.focusStory = !!(this.p && expStoryFight(this.p, this.dg));   // keyboard / pad: up / down picks the story fight or the normal entry
  }
  say(s, col = '#ffd0a0') { this.note = { s, t: 2.6, col }; }
  setDiff(d) {
    if (d === this.diff) return;
    if (!diffOpen(this.p, this.dg, d)) { this.game.audio.sfx('ui_back'); this.say(`ผ่านระดับ${DIFFS[DIFF_ORDER[DIFF_ORDER.indexOf(d) - 1]].th}ก่อน ถึงจะเปิดระดับ${DIFFS[d].th}`); return; }   // one by one
    this.diff = d; this.game.audio.sfx('ui_move');
  }
  go(story) {
    const g = this.game, p = this.p, beat = story && p ? expStoryFight(p, this.dg) : null;
    if (p && !canAdventure(g, p)) { g.audio.sfx('ui_back'); this.say(`Stamina หมด · +1 ใน ${fmtCountdown(staminaNextMs(p))}`); return; }
    const players = armyParty(g, this.params.hostDev);
    if (!players.length) { g.audio.sfx('ui_back'); this.say('จัดทัพก่อน (MyTeam)'); return; }
    if (beat) {   // story: the pre-scene, then the run with the guest
      this.left = true; g.audio.sfx('ui_confirm');
      const ps = expGuest(players, beat.guest), dg = this.dg;
      playPreScene(g, beat, (gg) => { gg.lobby = ps; gg.lobbySummons = []; gg.lobbyFrom = 'dungeon'; gg.audio.sfx('blessing'); startMarch(gg, ps, storyLevelOf(dg), 'day'); });
      return;
    }
    if (p) { p.exd = p.exd && typeof p.exd === 'object' ? p.exd : {}; p.exd[this.dg] = Object.assign({}, p.exd[this.dg], { diff: this.diff }); if (g.persist) g.persist(); }
    this.left = true;
    g.lobby = players; g.lobbySummons = []; g.lobbyFrom = 'dungeon';
    g.audio.sfx('blessing');
    startMarch(g, players, levelIdOf(this.dg, this.diff), 'day');
  }
  leave() { this.left = true; this.game.audio.sfx('ui_back'); this.game.goto(this.params.back || 'expedition', {}, 'iris'); }
  update(dt) {
    this.t += dt;
    if (this.note && (this.note.t -= dt) <= 0) this.note = null;
    if (this.left) return;
    const m = input.menuAny(), p = this.ptr.update(), i = DIFF_ORDER.indexOf(this.diff);
    if (m.left) this.setDiff(DIFF_ORDER[Math.max(0, i - 1)]);
    if (m.right) this.setDiff(DIFF_ORDER[Math.min(DIFF_ORDER.length - 1, i + 1)]);
    if (p.click) {
      for (let k = 0; k < 3; k++) if (p.in(tabR(k))) { this.setDiff(DIFF_ORDER[k]); return; }
      if (p.in(ENTER)) { this.go(); return; }
      if (this.p && expStoryFight(this.p, this.dg) && p.in(STORY)) { this.go(true); return; }
      if (p.in(BACK)) { this.leave(); return; }
    }
    const hasStory = !!(this.p && expStoryFight(this.p, this.dg));
    if (hasStory && (m.up || m.down)) { this.focusStory = !this.focusStory; this.game.audio.sfx('ui_move'); }
    if (m.confirm) this.go(hasStory && this.focusStory);
    else if (m.back) this.leave();
  }
  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t, D = DUNGEONS[this.dg], F = DIFFS[this.diff], pp = this.ptr;
    ctx.fillStyle = '#120a10'; ctx.fillRect(0, 0, W, H);
    // the painting + the story boss and two of its minions
    if (assets.has(`bg/exd/${D.bg}_0`)) drawCover(ctx, `bg/exd/${D.bg}_0`, 0, 0, W, H, { zoom: 1.04 + Math.sin(t * 0.25) * 0.006 });
    ctx.fillStyle = 'rgba(10,6,14,0.25)'; ctx.fillRect(0, 0, W, H);
    const boss = EXD_BOSS_IDS[this.dg][0], M = EXD_MINIONS[this.dg], fy = 930;
    glow(ctx, 560, fy - 260, 380, D.col, 0.22 + Math.sin(t * 2) * 0.05);
    for (const [id, x, h] of [[M[1], 280, 230], [M[0], 850, 230]]) drawSprite(ctx, `enemies/${id}_0`, x, fy - 30, { h: h * 1.25, flip: x > 560 });
    drawSprite(ctx, `enemies/${boss}_0`, 560, fy, { h: 560, sy: 1 + Math.sin(t * 2.2) * 0.01 });
    vignette(ctx, 0.45);
    text(ctx, D.th, 560, 120, { size: 64, color: '#fff3d0', stroke: '#1a0804', sw: 10 });
    text(ctx, D.name, 560, 180, { size: 30, font: 'body', weight: 900, color: D.col, sw: 6 });
    // the card
    ctx.save();
    roundRect(ctx, PX, PY, PW, PH, 28); const g = ctx.createLinearGradient(0, PY, 0, PY + PH); g.addColorStop(0, '#f6e6c0'); g.addColorStop(1, '#e8d09a');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#7a4a1c'; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(122,74,28,0.5)'; roundRect(ctx, PX + 14, PY + 14, PW - 28, PH - 28, 20); ctx.stroke();
    ctx.restore();
    text(ctx, D.th, PX + PW / 2, PY + 70, { size: 48, color: '#fff3d0', stroke: '#5a2a0a', sw: 9 });
    wrapText(ctx, D.blurbTh || D.blurb, PX + 50, PY + 130, PW - 100, 26, { size: 20, font: 'body', weight: 700, color: '#5a3a1c' });
    // difficulty tabs
    DIFF_ORDER.forEach((k, i) => {
      const r = tabR(i), on = k === this.diff, hot = pp.in(r), Fk = DIFFS[k], lock = !diffOpen(this.p, this.dg, k);
      if (lock) {   // locked: grey, 'ล็อก'
        roundRect(ctx, r.x, r.y, r.w, r.h, 20); ctx.fillStyle = 'rgba(90,70,50,0.18)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#a89878'; ctx.stroke();
        text(ctx, Fk.th, r.x + r.w / 2, r.y + r.h / 2 - 8, { size: 28, font: 'body', weight: 900, color: '#a89878', sw: 0 });
        text(ctx, 'ล็อก · ผ่านระดับก่อนหน้า', r.x + r.w / 2, r.y + r.h / 2 + 18, { size: 14, font: 'body', weight: 800, color: '#8a7a5a', sw: 0 });
        return;
      }
      roundRect(ctx, r.x, r.y, r.w, r.h, 20); ctx.fillStyle = on ? Fk.col : hot ? 'rgba(122,74,28,0.25)' : 'rgba(122,74,28,0.12)'; ctx.fill();
      ctx.lineWidth = on ? 5 : 3; ctx.strokeStyle = on ? '#fff3c0' : Fk.col; ctx.stroke();
      text(ctx, Fk.th, r.x + r.w / 2, r.y + r.h / 2 - 8, { size: 28, font: 'body', weight: 900, color: on ? '#fff' : Fk.col, stroke: on ? '#2a1406' : '#f6e6c0', sw: 4 });
      text(ctx, Fk.name, r.x + r.w / 2, r.y + r.h / 2 + 18, { size: 16, font: 'body', weight: 800, color: on ? '#fff3d0' : '#7a5a3a', sw: 0 });
    });
    // rooms
    let y = PY + 300;
    text(ctx, 'เส้นทาง', PX + 50, y, { size: 24, font: 'body', weight: 900, color: INK, sw: 0, align: 'left' });
    const rooms = [['ห้อง 1', `${F.waves[0]} ระลอก`], ['ห้อง 2', `${F.waves[1]} ระลอก`], ['บอส', F.bossCall ? `สุ่ม 1/5 · เรียกบอส ${Math.round(F.bossCall * 100)}%` : 'สุ่ม 1 จาก 5']];
    rooms.forEach(([a, b], i) => {
      const cx = PX + 150 + i * 230, cy = y + 74, boss = i === 2;
      if (i < 2) { ctx.strokeStyle = '#a07a4a'; ctx.setLineDash([10, 8]); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx + 54, cy); ctx.lineTo(cx + 176, cy); ctx.stroke(); ctx.setLineDash([]); }
      if (boss) glow(ctx, cx, cy, 90, '#ff4a2a', 0.3 + Math.sin(t * 4) * 0.08);
      ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.fillStyle = boss ? '#8a1a10' : '#4a2a14'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = boss ? '#ffd23f' : '#c89a5a'; ctx.stroke();
      if (boss) drawSprite(ctx, `enemies/${EXD_BOSS_IDS[this.dg][Math.floor(t / 1.2) % 5]}_0`, cx, cy + 40, { h: 82 });
      else drawSprite(ctx, `enemies/${M[i * 2]}_0`, cx, cy + 38, { h: 74 });
      text(ctx, a, cx, cy + 74, { size: 22, font: 'body', weight: 900, color: INK, sw: 0 });
      text(ctx, b, cx, cy + 100, { size: 16, font: 'body', weight: 800, color: boss && F.bossHelp ? '#c0301a' : '#7a5a3a', sw: 0 });
    });
    // drops
    y += 205;
    text(ctx, 'ของที่ดรอป', PX + 50, y, { size: 24, font: 'body', weight: 900, color: INK, sw: 0, align: 'left' });
    text(ctx, `วัตถุดิบ x${F.mats}`, PX + PW - 50, y, { size: 20, font: 'body', weight: 900, color: F.col, sw: 0, align: 'right' });
    const drops = dropPreview(this.dg);
    drops.forEach((d, i) => {
      const x = PX + 50 + (i % 4) * 168, yy = y + 30 + Math.floor(i / 4) * 92;
      roundRect(ctx, x, yy, 158, 82, 14); ctx.fillStyle = d.tag === 'boss' ? 'rgba(255,200,60,0.35)' : d.tag === 'rare' ? 'rgba(90,140,255,0.22)' : 'rgba(122,74,28,0.12)'; ctx.fill();
      if (d.tag) { ctx.lineWidth = 3; ctx.strokeStyle = d.tag === 'boss' ? '#d89a2a' : '#4a7ad8'; ctx.stroke(); }
      drawSprite(ctx, itemIcon(d.id), x + 40, yy + 41, { h: 60, ax: 0.5, ay: 0.5 });
      text(ctx, (EX_MATS[d.id] || {}).th || itemName(d.id), x + 76, yy + 32, { size: 15, font: 'body', weight: 900, color: INK, sw: 0, align: 'left', maxWidth: 78 });
      text(ctx, d.tag === 'boss' ? `บอส x${F.part[0]}${F.part[1] > F.part[0] ? '-' + F.part[1] : ''}` : d.tag === 'rare' ? 'หายาก' : 'ทั่วไป', x + 76, yy + 58, { size: 14, font: 'body', weight: 800, color: d.tag === 'boss' ? '#a06010' : d.tag === 'rare' ? '#2a5ab0' : '#7a5a3a', sw: 0, align: 'left' });
    });
    text(ctx, 'ไม่มีของสวมใส่ดรอป · เอาวัตถุดิบไปคราฟที่ Bruno', PX + PW / 2, y + 30 + 2 * 92 + 14, { size: 17, font: 'body', weight: 800, color: '#7a5a3a', sw: 0 });
    // power + stamina + enter
    const st = this.p ? tickStamina(this.p) : null;
    text(ctx, `พลังแนะนำ ${F.rec.toLocaleString()}`, PX + 50, ENTER.y - 40, { size: 24, font: 'body', weight: 900, color: INK, sw: 0, align: 'left' });
    if (st) text(ctx, `Stamina ${st.cur}/${st.max}`, PX + PW - 50, ENTER.y - 40, { size: 22, font: 'body', weight: 900, color: st.cur >= 1 ? '#2e8a3e' : '#c0392b', sw: 0, align: 'right' });
    const hot = pp.in(ENTER) || (this.p && expStoryFight(this.p, this.dg) && !this.focusStory);
    glow(ctx, ENTER.x + ENTER.w / 2, ENTER.y + ENTER.h / 2, ENTER.w * 0.6, '#ffd23f', hot ? 0.45 : 0.2 + Math.sin(t * 3) * 0.06);
    roundRect(ctx, ENTER.x, ENTER.y, ENTER.w, ENTER.h, 30); ctx.fillStyle = hot ? '#3ab84a' : '#2e9447'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    text(ctx, 'เข้าดันเจี้ยน', ENTER.x + ENTER.w / 2, ENTER.y + 36, { size: 38, color: '#fff8e0', stroke: '#0e3a14', sw: 7 });
    text(ctx, 'ใช้ Stamina 1', ENTER.x + ENTER.w / 2, ENTER.y + 72, { size: 18, font: 'body', weight: 900, color: '#fff3c0', sw: 3 });
    const sb = this.p && expStoryFight(this.p, this.dg);
    if (sb) {   // the story fight waits here
      const sh = pp.in(STORY) || this.focusStory, bs = 1 + Math.sin(t * 4) * 0.03;
      ctx.save(); ctx.translate(STORY.x + STORY.w / 2, STORY.y + STORY.h / 2); ctx.scale(bs, bs);
      glow(ctx, 0, 0, STORY.w * 0.65, '#ff7a3a', sh ? 0.5 : 0.3);
      roundRect(ctx, -STORY.w / 2, -STORY.h / 2, STORY.w, STORY.h, 30); ctx.fillStyle = sh ? '#d0382a' : '#b8281e'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
      text(ctx, 'ด่านเนื้อเรื่อง', 0, -10, { size: 38, color: '#fff8e8', stroke: '#3a0a04', sw: 7 });
      text(ctx, sb.chapter, 0, 28, { size: 20, font: 'body', weight: 900, color: '#ffe0b0', sw: 3 });
      ctx.restore();
    }
    // back
    roundRect(ctx, BACK.x, BACK.y, BACK.w, BACK.h, 20); ctx.fillStyle = pp.in(BACK) ? '#a8301e' : '#7a1e12'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    text(ctx, '<', BACK.x + BACK.w / 2, BACK.y + BACK.h / 2, { size: 54, color: '#ffe08a', sw: 6 });
    hintRow(ctx, [[[anyTok('move')], 'เลือกระดับ'], [[anyTok('confirm')], 'เข้าดัน'], [[anyTok('back')], 'กลับ']], { size: 24, x: PX - 20 });
    if (this.note) text(ctx, this.note.s, 560, 1000, { size: 32, font: 'body', weight: 900, color: this.note.col, sw: 6, alpha: Math.min(1, this.note.t * 2) });
  }
}
