// WORLD BOSS screen (docs/design/world_boss.md §2.2, mockups docs/design/world_boss/mock_a / c / e): opened from the camp
// badge under Star Score (key Y), the Notice Board WORLD BOSS tab and the server marquee.
//   view 'lobby'    boss showcase + SERVER HP (P2 / FRENZY marks), countdown, YOUR HUNT parchment (tickets, best, week
//                   total, rank, milestones, every-attempt + server-kill rewards, top hunters), team strip, HUNT!
//   view 'calendar' the Beast Calendar: this week, the next 11 beasts (the order loops), last week's result
//   view 'result'   HUNT COMPLETE: damage, grade, time / enrage / heroes standing / phase, team contribution, server HP
//                   before -> after, week total / rank, rewards (sent to the Mailbox)
//   modal 'team'    hunt team (3 + LDS heroes, summons from +1 Summon items only; first pick = the lead you steer)
// Keys: Enter / H hunt, T team, L calendar, B leaderboard, Tab view, Esc back. Mouse on everything. UI labels English;
// sentences L(en, th); Thai barks / toasts in i18n/th_world_boss.js.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, glow, roundRect, panel, button, drawSprite, rgba } from '../core/render.js';
import { clamp, easeOutBack } from '../core/math.js';
import { L, tr } from '../core/i18n.js';
import { HEROES } from '../data/heroes.js';
import { BOSSES } from '../data/enemies.js';
/** Frame 0 of a beast (the dragons / qilins live in enemies/, see their def.sprite). */
const bossArt = (id) => ((BOSSES[id] && BOSSES[id].sprite) || 'bosses/' + id) + '_0';
import { itemIcon, itemName } from '../data/items.js';
import { WB_PLACE, WB_TROPHY, WB_DEFAULTS, gradeOf } from '../data/world_boss.js';
import { activeProfile, heroList } from '../game/profile.js';
import { online, pvpAvailable, pvpSlots, errText } from '../game/online.js';
import { wb, refreshWb, fetchWbCalendar, wbTeam, wbSummons, setWbTeam, startHunt, huntSpec, wbUnlocked, wbStoryUnlocked } from '../game/world_boss.js';
import { launchWorldBoss, bossName } from '../game/wb_fight.js';
import { screenBg, chunky, cream, hintRow, anyTok, Pointer, Motes, icon } from './screens_ui.js';
import { heroHead } from './hub_ui.js';
import { fetchServerMail } from '../game/mail.js';
import { entryRarity } from '../data/items.js';
import { hubIcon } from '../data/hub_icons.js';
import { wbBackdrop, ornateFrame, pedestal, auraMotes, shinyBar, phaseMarker, medal, navButton, elementBadge, elementOf, iconArt, WB_ICONS } from './wb_decor.js';   // decoration kit (user 2026-10-21)
import { TH } from '../i18n/index.js';   // the Thai beast names on the calendar cards (like the mockup)
const short = (n) => String(n || '').split(' the ')[0].split(',')[0];

/** Daily Hunt Ticket hour from the server rules (back office hunt.resetHour), e.g. '05:00'. */
const ticketHour = (s) => `${String(s && s.rules && s.rules.resetHour != null ? s.rules.resetHour : 5).padStart(2, '0')}:00`;
const fmtN = (n) => Math.round(+n || 0).toLocaleString('en-US');
const fmtK = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
const fmtLeft = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return d ? `${d}d ${h}h ${m}m` : h ? `${h}h ${m}m` : `${m}m ${s % 60}s`; };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dateOf = (ms) => { const d = new Date(ms); return `${MON[d.getMonth()]} ${d.getDate()}`; };
const BIOME_COL = { forest: '#6ac04a', snow: '#8ad0ff', sky: '#7fd8ff', castle: '#d8d0c0', crystal: '#9ac8ff', volcano: '#ff8a4a', mire: '#c890ff', desert: '#ffc04a' };
const GRADE_COL = { C: '#8a8070', B: '#4a8ad0', A: '#2e8a4a', S: '#c08a20', SS: '#c02a6a' };
export const WB_ICON = 'icons/hub/worldboss_v1';

/** Item tile: icon + count (rewards rows). */
function tile(ctx, id, n, x, y, s = 64, opts = {}) {
  ctx.save();
  const rar = entryRarity(id);   // rarity glow behind the slot
  if (rar) glow(ctx, x + s / 2, y + s / 2, s * 0.85, rar.glow, 0.45);
  ctx.fillStyle = opts.bg || 'rgba(58,36,22,0.9)'; roundRect(ctx, x, y, s, s, 10); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = opts.ring || (rar ? rar.color : '#8a6a3a'); ctx.stroke();
  icon(ctx, itemIcon(id), x + s / 2, y + s / 2, s * 0.78, 'star', '#ffe08a');
  if (n > 1 || opts.showOne) text(ctx, fmtK(n), x + s - 6, y + s - 12, { size: Math.round(s * 0.32), color: '#fff', stroke: '#1a0d06', sw: 4, align: 'right' });
  if (opts.ok) { ctx.fillStyle = '#2e8a4a'; roundRect(ctx, x + s - 30, y - 8, 34, 20, 9); ctx.fill(); text(ctx, 'OK', x + s - 13, y + 2, { size: 14, color: '#fff', sw: 0 }); }
  ctx.restore();
}
/** Plank header (wood panel + chunky title). */
function plank(ctx, title, y = 20, w = 640) {
  panel(ctx, W / 2 - w / 2, y, w, 104, 'wood', { seed: 41 });
  if (assets.has(WB_ICON)) drawSprite(ctx, WB_ICON, W / 2 - w / 2 - 6, y + 104, { h: 110 });
  chunky(ctx, title, W / 2 + 20, y + 54, 66, { gradient: ['#fff6d8', '#ffd76a'] });
}
function ticketGlyph(ctx, x, y, on) {
  if (on) glow(ctx, x, y, 44, '#ffd23f', 0.35);
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.18);
  ctx.fillStyle = on ? '#ffd23f' : 'rgba(120,110,95,0.6)'; roundRect(ctx, -28, -16, 56, 32, 6); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = on ? '#8a5a10' : '#6a6050'; ctx.stroke();
  ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(-12, 14); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}

export default class WorldBossScene {
  constructor(game) { this.game = game; this.t = 0; this.ptr = new Pointer(); this.motes = new Motes(24, { colors: ['#ffd890', '#ff9a6a'], size: 0.8 }); this.rects = {}; this.msg = null; }
  enter(params = {}) {
    this.params = params; this.back = params.back || 'hub';
    this.view = params.view === 'calendar' ? 'calendar' : params.hunt ? 'result' : 'lobby';
    this.hunt = params.hunt || null; this.modal = null; this.t = 0; this.starting = false; this.dead = false;
    this.game.audio.music('boss');
    this.game.audio.sfx('ui_card');
    this.load();
    if (this.view === 'calendar') this.loadCal();
  }
  exit() { this.dead = true; }
  async load() { const r = await refreshWb(); if (!this.dead && !r.ok) this.err = errText(r); else this.err = ''; }
  async loadCal() { const r = await fetchWbCalendar(); if (!this.dead && r.ok) wb.calendar = r.data; }
  note(m, col = '#ffe0b0') { this.msg = { m, col, t: 0 }; }
  setView(v) { if (v === this.view) return; this.view = v; this.t = 0.3; this.game.audio.sfx('ui_card'); if (v === 'calendar') this.loadCal(); if (v === 'lobby') this.load(); }

  // ------------------------------------------------------------------ hunt
  async hunt_() {
    const g = this.game, p = activeProfile(g), s = wb.state;
    if (this.starting) return;
    if (!online.user) { g.audio.sfx('ui_back'); this.note(L('Log in with an online account to hunt the World Boss.', 'เข้าสู่ระบบบัญชีออนไลน์ก่อนเพื่อล่าบอสโลก')); return; }
    if (!s) { g.audio.sfx('ui_back'); this.note(this.err || L('Server offline', 'เซิร์ฟเวอร์ออฟไลน์')); return; }
    if (!wbUnlocked(p)) { g.audio.sfx('ui_back'); this.note(L('Clear Chapter 1 stage 8 (the first boss) to unlock the World Boss.', 'ผ่านบทที่ 1 ด่าน 8 (บอสแรก) เพื่อปลดล็อกบอสโลก')); return; }
    if (s.me && s.me.tickets < 1) { g.audio.sfx('ui_back'); this.note(L(`No Hunt Tickets left - ${s.me.perDay || 3} new ones every day at ${ticketHour(s)} (Thai time).`, `ตั๋วล่าหมดแล้ว - ได้ใหม่ ${s.me.perDay || 3} ใบทุกวันเวลา ${ticketHour(s)} (เวลาไทย)`)); return; }
    this.starting = true;
    g.audio.sfx('ui_confirm');
    const r = await startHunt(g);
    this.starting = false;
    if (this.dead) return;
    if (!r.ok) { this.note(errText(r), '#ffb0a0'); this.load(); return; }
    g.audio.sfx('boss_roar', { vol: 0.8 });
    if (!launchWorldBoss(g, huntSpec(r.data), { back: { back: this.back } })) this.note('Could not open the hunt room', '#ffb0a0');
  }

  // ------------------------------------------------------------------ team modal
  openTeam() {
    const p = activeProfile(this.game);
    if (!p) return;
    // MYTEAM (user 2026-10-24): the army page sets the hunt team now (scenes/army.js -> profile.army -> world_boss.wbTeam)
    this.game.audio.sfx('ui_card'); this.game.goto('army', { mode: 'edit', back: 'worldboss', backParams: { back: this.back } });
    if (this.game) return;   // the old team modal below stays for reference
    this.modal = 'team'; this.teamSel = wbTeam(p); this.sumSel = wbSummons(p, this.teamSel); this.teamRow = 'heroes';
    this.game.audio.sfx('ui_card');
  }
  teamCaps(p) { const sl = pvpSlots(p, this.teamSel[0] || null); return { heroes: sl.heroes, summons: sl.summons }; }
  toggleHero(p, id) {
    const iH = this.teamSel.indexOf(id), iS = this.sumSel.indexOf(id), cap = this.teamCaps(p);
    if (iH < 0 && iS < 0 && !pvpAvailable(p, id)) { this.note(L('That hero is away on an Expedition.', 'ฮีโร่ตัวนั้นออกสำรวจอยู่')); return; }
    if (iH >= 0) this.teamSel.splice(iH, 1);
    else if (iS >= 0) this.sumSel.splice(iS, 1);
    else if (this.teamRow === 'summons' && cap.summons > 0) { if (this.sumSel.length < cap.summons) this.sumSel.push(id); else this.note(L('Summon slots are full.', 'ช่องซัมมอนเต็มแล้ว')); }
    else if (this.teamSel.length < cap.heroes) this.teamSel.push(id);
    else this.note(L('Team is full - more slots come from LDS on the lead.', 'ทีมเต็มแล้ว - ช่องเพิ่มได้จาก LDS ของฮีโร่ตัวหลัก'));
    const c2 = this.teamCaps(p);
    if (this.teamSel.length > c2.heroes) this.teamSel.length = c2.heroes;
    this.sumSel = this.sumSel.filter((x) => !this.teamSel.includes(x)).slice(0, c2.summons);
    this.game.audio.sfx('ui_move');
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    this.t += dt; this.motes.update(dt);
    if (this.msg) { this.msg.t += dt; if (this.msg.t > 3.5) this.msg = null; }
    if (this.hunt && this.hunt.hb && this.hunt.hb.status !== this.hunt.status) {   // the report came back
      const hb = this.hunt.hb; this.hunt.status = hb.status; this.hunt.outcome = hb.outcome; this.hunt.error = hb.error;
      if (hb.status === 'done') { this.load(); fetchServerMail(g, { p: activeProfile(g) }).catch(() => {}); }
    }
    const m = input.menuAny(), P = this.ptr.update(), R = this.rects, hit = (r) => r && P.click && P.in(r);
    if (this.t < 0.25) return;
    const p = activeProfile(g);
    if (this.modal === 'team') {
      if (m.back || hit(R.tClose)) { this.modal = null; g.audio.sfx('ui_back'); return; }
      if (hit(R.tSave) || input.pressedKey('Enter')) {
        if (!this.teamSel.length) { this.note(L('Pick at least 1 hero.', 'เลือกฮีโร่อย่างน้อย 1 ตัว')); return; }
        setWbTeam(g, p, this.teamSel, this.sumSel); this.modal = null; g.audio.sfx('ui_confirm'); this.note(L('Hunt team saved.', 'บันทึกทีมล่าแล้ว'), '#9dff8a'); return;
      }
      if (hit(R.tRowH)) this.teamRow = 'heroes';
      if (hit(R.tRowS) && this.teamCaps(p).summons > 0) this.teamRow = 'summons';
      if (input.pressedKey('KeyS') && this.teamCaps(p).summons > 0) this.teamRow = this.teamRow === 'summons' ? 'heroes' : 'summons';
      for (const r of R.tGrid || []) if (hit(r)) { this.toggleHero(p, r.id); return; }
      return;
    }
    if (m.back || hit(R.back)) {
      g.audio.sfx('ui_back');
      if (this.view === 'calendar') { this.setView('lobby'); return; }
      g.goto(this.back === 'leaderboard' ? 'leaderboard' : 'hub', this.back === 'leaderboard' ? { back: 'hub', tab: 'wboss' } : { from: 'worldboss' }, 'fade');
      return;
    }
    if (input.pressedKey('KeyL') || hit(R.cal)) { this.setView(this.view === 'calendar' ? 'lobby' : 'calendar'); return; }
    if (input.pressedKey('KeyB') || hit(R.board)) { g.audio.sfx('ui_confirm'); g.goto('leaderboard', { back: 'hub', tab: 'wboss' }, 'fade'); return; }
    if (this.view === 'result') {
      if (hit(R.again) || input.pressedKey('KeyH')) { this.view = 'lobby'; this.hunt = null; this.hunt_(); return; }
      if (hit(R.camp)) { g.audio.sfx('ui_back'); g.goto('hub', { from: 'worldboss' }, 'fade'); return; }
      if (m.confirm || input.pressedKey('Enter')) { this.view = 'lobby'; this.hunt = null; this.load(); return; }
      return;
    }
    if (this.view === 'lobby') {
      if (input.pressedKey('KeyT') || hit(R.team)) { this.openTeam(); return; }
      if (hit(R.hunt) || input.pressedKey('KeyH') || input.pressedKey('Enter')) { this.hunt_(); return; }
      if (hit(R.login)) { g.goto('account', { back: 'worldboss' }, 'fade'); return; }
    }
    if (input.pressedKey('Tab')) this.setView(this.view === 'lobby' ? 'calendar' : 'lobby');
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const s = wb.state, bossId = (this.hunt && this.hunt.boss && this.hunt.boss.id) || (s && s.week ? s.week.bossId : 'panda_sage'), biome = (BOSSES[bossId] || {}).biome || 'forest';
    wbBackdrop(ctx, bossId, this.t, this.view === 'result' ? 0.68 : 0.5);   // the beast's arena, element glow, embers
    this.motes.render(ctx);
    this.rects = {};
    if (this.view === 'calendar') this.renderCalendar(ctx);
    else if (this.view === 'result') this.renderResult(ctx);
    else this.renderLobby(ctx, s, bossId);
    if (this.modal === 'team') this.renderTeam(ctx);
    // back button + hints + message
    const bk = this.rects.back = { x: 24, y: 24, w: 140, h: 56 };
    ctx.fillStyle = this.ptr.in(bk) ? 'rgba(80,50,30,0.95)' : 'rgba(30,18,12,0.85)'; roundRect(ctx, bk.x, bk.y, bk.w, bk.h, 16); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#e6cf96'; ctx.stroke();
    text(ctx, 'Back', bk.x + bk.w / 2, bk.y + bk.h / 2 + 1, { size: 26, color: '#fff2dc', stroke: '#1a0d06', sw: 4 });
    if (this.msg) {
      const a = Math.min(1, (3.5 - this.msg.t) * 2);
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(16,8,8,0.9)'; roundRect(ctx, W / 2 - 520, 140, 1040, 54, 18); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = this.msg.col; ctx.stroke();
      text(ctx, this.msg.m, W / 2, 168, { size: 24, font: 'body', weight: 800, color: this.msg.col, sw: 0, maxWidth: 1000 });
      ctx.restore();
    }
  }
  renderLobby(ctx, s, bossId) {
    const p = activeProfile(this.game), t = this.t, P = this.ptr, R = this.rects;
    plank(ctx, 'WORLD BOSS');
    const def = BOSSES[bossId] || {}, pool = (s && s.pool) || { level: 1, hp: 1, hpMax: 1, frac: 1 }, wk = (s && s.week) || null;
    // ---- left: name plate
    const el = elementOf(bossId);
    ornateFrame(ctx, 120, 150, 800, 72, { r: 20, glowCol: el.col, glowA: 0.12 });
    text(ctx, bossName(bossId), 150, 187, { size: 40, color: '#fff6e0', stroke: '#0a1410', sw: 6, align: 'left', maxWidth: 510 });
    ctx.fillStyle = '#ffd36a'; roundRect(ctx, 790, 166, 100, 40, 20); ctx.fill();
    text(ctx, `Lv ${pool.level}`, 840, 187, { size: 26, color: '#3a2008', sw: 0 });
    elementBadge(ctx, 676, 187, def.biome);
    if (wk) text(ctx, `${L('Week', 'สัปดาห์ที่')} ${(wk.slot || 0) + 1} ${L('of the Beast Calendar', 'ของปฏิทินสัตว์เทพ')}  ·  ${tr(WB_PLACE[bossId] || '')}`, 150, 246, { size: 24, font: 'body', weight: 700, italic: true, color: '#cfeee0', stroke: '#0a1410', sw: 4, align: 'left' });
    // boss art
    const bob = Math.sin(t * 1.6) * 6;
    glow(ctx, 470, 560, 380, el.col, 0.24);
    pedestal(ctx, 470, 742, 420, el.col, t);
    auraMotes(ctx, 470, 720, 230, el.col, t, 22);
    const art = bossArt(bossId); if (assets.has(art)) drawSprite(ctx, art, 470, 760 + bob, { h: 470 });
    auraMotes(ctx, 470, 700, 180, '#fff2c0', t * 0.8, 10);
    // kill feed toast (latest)
    const fd = s && s.feed && s.feed.find((f) => f.kind === 'kill');
    if (fd) {
      const msg = L(`${fd.name} landed the final blow on Lv ${fd.level}! Kill rewards are in the Mailbox.`, `${fd.name} ปิดฉากบอส Lv ${fd.level} แล้ว! ทุกคนที่ร่วมล่าได้รับรางวัลทางจดหมาย`);
      ctx.fillStyle = 'rgba(40,12,10,0.88)'; roundRect(ctx, 112, 306, 640, 46, 14); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff9a6a'; ctx.stroke();
      text(ctx, msg, 130, 330, { size: 19, font: 'body', weight: 800, color: '#fff0e0', sw: 0, align: 'left', maxWidth: 610 });
    }
    // ---- SERVER HP
    ornateFrame(ctx, 110, 795, 830, 168, { r: 22, top: 'rgba(14,40,32,0.94)', bottom: 'rgba(6,18,14,0.96)', rim: pool.frenzy ? '#ff6a6a' : '#e8b44a', glowCol: pool.frenzy ? '#ff3030' : null });
    text(ctx, 'SERVER HP', 140, 826, { size: 30, color: '#7fe0b0', stroke: '#0a1410', sw: 5, align: 'left' });
    text(ctx, `${fmtN(pool.hp)} / ${fmtN(pool.hpMax)}`, 910, 826, { size: 30, color: '#fff6e0', stroke: '#0a1410', sw: 5, align: 'right' });
    const bx = 145, by = 852, bw = 760, bh = 40;
    shinyBar(ctx, bx, by, bw, bh, pool.frac, pool.frenzy ? '#ff5a5a' : '#3ad08a', t, pool.frenzy ? { hi: '#ffb0a0', lo: '#8a1a1a' } : {});
    const rules = (s && s.rules) || { frenzyAt: 0.2 };
    phaseMarker(ctx, bx + bw * (rules.frenzyAt || 0.2), by, bh, 'FRENZY', 'frenzy');
    phaseMarker(ctx, bx + bw * 0.5, by, bh, 'P2', 'p2');
    const lastKill = pool.kills && pool.kills.length ? pool.kills[pool.kills.length - 1] : null;
    const info = `${Math.round(pool.frac * 100)}%${lastKill ? `  ·  Lv ${lastKill.level} ${L('slain by the server on', 'ถูกปราบเมื่อ')} ${DAY[new Date(lastKill.at).getDay()]} ${new Date(lastKill.at).toTimeString().slice(0, 5)}` : ''}  ·  ${wk ? wk.hunters : 0} ${L('hunters this week', 'นักล่าสัปดาห์นี้')}`;
    text(ctx, info, 140, 942, { size: 21, font: 'body', weight: 700, color: '#d8f0e4', sw: 0, align: 'left', maxWidth: 780 });
    // ---- countdown
    ornateFrame(ctx, 110, 978, 490, 64, { r: 18, corners: false });
    hourglass(ctx, 146, 1010, t);
    const left = wk ? wk.end - (Date.now() + (online.serverOffset || 0)) : 0;
    text(ctx, `${L('Hunt ends in', 'การล่าจบใน')}  ${wk ? fmtLeft(left) : '--'}`, 176, 1010, { size: 26, color: '#ffd36a', stroke: '#1a0d06', sw: 4, align: 'left' });
    // ---- right: YOUR HUNT parchment
    const X = 1005, Y = 145, PW = 850, PH = 815;
    panel(ctx, X, Y, PW, PH, 'wood', { seed: 11 });
    panel(ctx, X + 26, Y + 26, PW - 52, PH - 52, 'parchment', { seed: 12 });
    const ink = '#3a2410', x0 = X + 56;
    iconArt(ctx, WB_ICONS.badge, X + PW - 70, Y + 52, 74);
    chunky(ctx, 'YOUR HUNT', x0, Y + 72, 38, { align: 'left', gradient: ['#8a3a10', '#5a2008'], stroke: '#f6e2b8', sw: 3, shadow: false });
    const me = s && s.me;
    text(ctx, 'Hunt Tickets', x0, Y + 124, { size: 26, font: 'body', weight: 800, color: ink, sw: 0, align: 'left' });
    const tk = me ? me.tickets : 0, perDay = me ? me.perDay : 3;
    for (let i = 0; i < Math.max(perDay, Math.min(6, tk)); i++) ticketGlyph(ctx, x0 + 250 + i * 66, Y + 122, i < tk);
    text(ctx, me ? `${tk} ${L('left', 'ใบ')}` : '--', X + PW - 60, Y + 124, { size: 26, color: '#2e7a3a', sw: 0, align: 'right' });
    text(ctx, L(`Free every day at ${ticketHour(wb.state)} · bank up to ${me ? me.bank : 6} · no Stamina, no ATpower`, `ฟรีทุกวัน ${ticketHour(wb.state)} · สะสมได้ ${me ? me.bank : 6} ใบ · ไม่ใช้ Stamina / ATpower`), x0, Y + 162, { size: 19, font: 'body', weight: 700, italic: true, color: '#6a4a2a', sw: 0, align: 'left' });
    const box = (bx2, lab, val, col) => {
      ctx.fillStyle = 'rgba(255,248,230,0.55)'; roundRect(ctx, bx2, Y + 186, 236, 90, 12); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c8a878'; ctx.stroke();
      text(ctx, lab, bx2 + 118, Y + 210, { size: 20, font: 'body', weight: 800, color: '#7a5a3a', sw: 0 });
      text(ctx, val, bx2 + 118, Y + 250, { size: 34, color: col || ink, sw: 0 });
    };
    box(x0, 'Best attempt', me && me.best ? fmtN(me.best) : '-');
    box(x0 + 256, 'Week total', me && me.total ? fmtN(me.total) : '-');
    box(x0 + 512, 'Rank', me && me.rank ? `#${me.rank}` : '-', '#c0302a');
    // milestones
    const rw = (s && s.rewards) || null, ms = rw ? rw.milestones : [];
    text(ctx, 'Weekly damage milestones', x0, Y + 312, { size: 24, font: 'body', weight: 800, color: ink, sw: 0, align: 'left' });
    const tx0 = x0 + 30, tw = PW - 172, top = ms.length ? ms[ms.length - 1].at : 1;
    ctx.fillStyle = '#a8906a'; roundRect(ctx, tx0, Y + 412, tw, 14, 7); ctx.fill();
    const tot = me ? me.total : 0;
    let pos = 0;
    ms.forEach((mm, i) => { if (tot >= mm.at) pos = i + 1; });
    const fracMs = !ms.length ? 0 : pos >= ms.length ? 1 : (pos + (tot - (pos ? ms[pos - 1].at : 0)) / (ms[pos].at - (pos ? ms[pos - 1].at : 0))) / ms.length;
    ctx.fillStyle = '#e8a020'; roundRect(ctx, tx0, Y + 412, Math.max(14, tw * fracMs), 14, 7); ctx.fill();
    ms.forEach((mm, i) => {
      const cx = tx0 + tw * ((i + 1) / ms.length) - 32, it = mm.items[0];
      if (it) tile(ctx, it.id, it.n, cx, Y + 334, 64, { ok: me && me.milestones.includes(mm.at) });
      text(ctx, fmtK(mm.at), cx + 32, Y + 446, { size: 20, color: '#2e7a3a', sw: 0 });
    });
    // every attempt / server kill
    text(ctx, 'Every attempt', x0, Y + 492, { size: 24, font: 'body', weight: 800, color: ink, sw: 0, align: 'left' });
    text(ctx, 'Server kill (everyone who hit)', x0 + 330, Y + 492, { size: 24, font: 'body', weight: 800, color: ink, sw: 0, align: 'left' });
    (rw ? rw.hunt : []).slice(0, 4).forEach((e, i) => tile(ctx, e.id, e.n, x0 + i * 74, Y + 512, 64, { showOne: true }));
    (rw ? rw.kill : []).slice(0, 5).forEach((e, i) => tile(ctx, e.id, e.n, x0 + 330 + i * 74, Y + 512, 64, { showOne: true, ring: '#9a5ae0', bg: 'rgba(60,30,80,0.85)' }));
    // top hunters
    chunky(ctx, 'TOP HUNTERS', x0, Y + 618, 28, { align: 'left', gradient: ['#8a3a10', '#5a2008'], stroke: '#f6e2b8', sw: 3, shadow: false });
    const tops = (s && s.top) || [];
    if (!tops.length) text(ctx, L('Nobody has hunted yet this week - be the first!', 'ยังไม่มีใครล่าในสัปดาห์นี้ - เป็นคนแรกเลย!'), x0, Y + 660, { size: 21, font: 'body', weight: 700, italic: true, color: '#6a4a2a', sw: 0, align: 'left' });
    tops.slice(0, 4).forEach((r, i) => {
      const yy = Y + 660 + i * 36;
      if (r.me) { ctx.fillStyle = 'rgba(255,210,100,0.45)'; roundRect(ctx, x0 - 10, yy - 17, PW - 92, 34, 8); ctx.fill(); }
      medal(ctx, x0 + 14, yy, r.rank, 14);
      if (r.heads && r.heads[0]) heroHead(ctx, r.heads[0], x0 + 60, yy - 2, 14);
      text(ctx, `${r.name}${r.me ? '  (you)' : ''}`, x0 + 90, yy, { size: 23, font: 'body', weight: 800, color: ink, sw: 0, align: 'left' });
      text(ctx, fmtN(r.score), X + PW - 64, yy, { size: 24, color: ink, sw: 0, align: 'right' });
    });
    // ---- team strip
    const TX = 640, TY = 978, TWd = 780, THt = 96;
    ornateFrame(ctx, TX, TY, TWd, THt, { r: 18 });
    const team = p ? wbTeam(p) : [], sums = p ? wbSummons(p, team) : [], sl = p ? pvpSlots(p, team[0]) : { heroes: 3, summons: 0, base: 3, lds: 0 };
    text(ctx, `TEAM  ${team.length} ${L('heroes', 'ฮีโร่')} (${sl.base || 3} + LDS ${Math.max(0, sl.heroes - (sl.base || 3))})  ·  ${sums.length} ${L('summon', 'ซัมมอน')} (+1 Summon)`, TX + 18, TY + 20, { size: 19, font: 'body', weight: 800, color: '#f6e2b8', sw: 0, align: 'left', maxWidth: TWd - 30 });
    team.slice(0, 8).forEach((id, i) => heroHead(ctx, id, TX + 44 + i * 56, TY + 62, 22, { ring: i === 0 ? '#ffd23f' : '#e6cf96' }));
    sums.slice(0, 4).forEach((id, i) => heroHead(ctx, id, TX + 44 + (team.length + i) * 56, TY + 62, 22, { ring: '#3ad0c0' }));
    const tb = R.team = { x: TX + TWd - 200, y: TY + 38, w: 186, h: 46 };
    navButton(ctx, tb, hubIcon('heroes'), 'Team', 'T', P.in(tb), 'team');
    // ---- HUNT!
    const hr = R.hunt = { x: 1450, y: 978, w: 405, h: 92 };
    const unlocked = wbUnlocked(p), canHunt = !!(online.user && s && unlocked && me && me.tickets > 0 && s.enabled !== false);
    const pulse = canHunt ? 1 + Math.sin(t * 4) * 0.02 : 1;
    ctx.save(); ctx.translate(hr.x + hr.w / 2, hr.y + hr.h / 2); ctx.scale(pulse, pulse);
    if (canHunt) glow(ctx, 0, 0, 260, '#7dff8a', P.in(hr) ? 0.32 : 0.18);
    button(ctx, this.starting ? '...' : 'HUNT!', 18, -8, hr.w, hr.h, { selected: canHunt, color: canHunt ? '#2e9447' : '#5a5a62', size: 52 });
    iconArt(ctx, WB_ICONS.badge, -hr.w / 2 + 34, -4, 86);
    text(ctx, !online.user ? L('log in to hunt', 'เข้าสู่ระบบเพื่อล่า') : !unlocked ? L('locked: Chapter 1 stage 8', 'ล็อก: บทที่ 1 ด่าน 8') : L('uses 1 Hunt Ticket', 'ใช้ตั๋วล่า 1 ใบ'), 0, 30, { size: 18, font: 'body', weight: 800, color: '#f0ffe8', stroke: '#0a2010', sw: 3 });
    ctx.restore();
    // ---- states
    if (s && s.test) { ctx.fillStyle = 'rgba(160,30,40,0.92)'; roundRect(ctx, W / 2 - 170, 126, 340, 32, 12); ctx.fill(); text(ctx, 'TEST MODE (back office)', W / 2, 143, { size: 19, color: '#fff', sw: 0 }); }
    if (!online.user || !s) {
      ctx.fillStyle = 'rgba(10,6,10,0.9)'; roundRect(ctx, 150, 380, 700, 150, 20); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffb06a'; ctx.stroke();
      text(ctx, !online.user ? L('The World Boss needs an online account.', 'บอสโลกต้องใช้บัญชีออนไลน์') : (this.err || L('Server offline', 'เซิร์ฟเวอร์ออฟไลน์')), 500, 425, { size: 26, font: 'body', weight: 800, color: '#ffe0b0', sw: 0, maxWidth: 660 });
      if (!online.user) { const lr = R.login = { x: 380, y: 455, w: 240, h: 54 }; ctx.fillStyle = P.in(lr) ? '#4a9a5a' : '#2e7a3a'; roundRect(ctx, lr.x, lr.y, lr.w, lr.h, 14); ctx.fill(); text(ctx, 'Log in', lr.x + lr.w / 2, lr.y + 28, { size: 26, color: '#fff', sw: 3, stroke: '#0a2010' }); }
    } else if (!unlocked) {
      ctx.fillStyle = 'rgba(10,6,10,0.88)'; roundRect(ctx, 150, 400, 700, 110, 20); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffb06a'; ctx.stroke();
      text(ctx, 'LOCKED', 500, 430, { size: 32, color: '#ffb06a', stroke: '#1a0d06', sw: 5 });
      text(ctx, L('Clear Chapter 1 stage 8 (the first boss) to unlock the World Boss.', 'ผ่านบทที่ 1 ด่าน 8 (บอสแรก) เพื่อปลดล็อกบอสโลก'), 500, 476, { size: 21, font: 'body', weight: 800, color: '#ffe0b0', sw: 0, maxWidth: 660 });
    }
    // small nav buttons (calendar / board)
    const cb = R.cal = { x: 1300, y: 34, w: 270, h: 62 }, lb = R.board = { x: 1590, y: 34, w: 270, h: 62 };
    navButton(ctx, cb, WB_ICONS.calendar, 'Beast Calendar', 'L', P.in(cb), 'scroll');
    navButton(ctx, lb, WB_ICONS.board, 'Leaderboard', 'B', P.in(lb), 'trophy');
  }
  renderCalendar(ctx) {
    plank(ctx, 'BEAST CALENDAR', 14, 720);
    const c = wb.calendar, s = wb.state, sch = (c && c.schedule) || (s && s.rules && s.rules.schedule) || WB_DEFAULTS.schedule;
    const hh = `${String(sch.hour).padStart(2, '0')}:${String(sch.minute).padStart(2, '0')}`;
    text(ctx, L(`One World Boss per week  ·  ${DAY[sch.day]} ${hh} -> next ${DAY[sch.day]} ${hh} (Thai time)  ·  the 12 beasts loop forever`, `บอสโลกสัปดาห์ละ 1 ตัว  ·  ${DAY[sch.day]} ${hh} -> ${DAY[sch.day]} ถัดไป ${hh} (เวลาไทย)  ·  สัตว์เทพ 12 ตัววนไปเรื่อย ๆ`), W / 2, 140, { size: 24, font: 'body', weight: 800, color: '#ffe8b8', stroke: '#1a0d06', sw: 4 });
    const weeks = c ? c.weeks.filter((w) => w.state !== 'past').slice(0, 12) : [];
    if (!weeks.length) { text(ctx, this.err || L('Loading...', 'กำลังโหลด...'), W / 2, 500, { size: 30, color: '#fff', sw: 4, stroke: '#000' }); return; }
    weeks.forEach((w, i) => {
      const col = i % 6, row = Math.floor(i / 6), x = 100 + col * 290, y = 182 + row * 400, cw = 270, ch = 368, def = BOSSES[w.bossId] || {}, bc = BIOME_COL[def.biome] || '#e6cf96';
      const now = w.state === 'now';
      const ec = elementOf(w.bossId).col;
      if (now) glow(ctx, x + cw / 2, y + ch / 2, 260, '#ffd23f', 0.22 + 0.08 * Math.sin(this.t * 3));
      ornateFrame(ctx, x, y, cw, ch, { r: 18, rim: now ? '#ffd23f' : bc, top: 'rgba(40,20,36,0.95)', bottom: 'rgba(14,8,18,0.96)', inner: rgba(ec, 0.5) });
      if (now) { ctx.lineWidth = 3; ctx.strokeStyle = rgba('#fff2a0', 0.5 + 0.4 * Math.sin(this.t * 4)); roundRect(ctx, x - 5, y - 5, cw + 10, ch + 10, 22); ctx.stroke(); }
      if (now) { ctx.fillStyle = '#ffd23f'; roundRect(ctx, x + cw / 2 - 74, y - 16, 148, 30, 12); ctx.fill(); text(ctx, 'HUNTING NOW', x + cw / 2, y - 1, { size: 18, color: '#3a2008', sw: 0 }); }
      text(ctx, i === 0 ? 'THIS WEEK' : `+${i} WEEK${i > 1 ? 'S' : ''}`, x + 16, y + 28, { size: 20, color: '#fff2dc', sw: 3, stroke: '#0a0610', align: 'left' });
      text(ctx, dateOf(w.start), x + cw - 16, y + 28, { size: 20, color: '#fff2dc', sw: 3, stroke: '#0a0610', align: 'right' });
      if (now) { const pl = (s && s.pool) || {}; ctx.fillStyle = '#c0302a'; roundRect(ctx, x + cw - 132, y + 46, 118, 28, 12); ctx.fill(); text(ctx, `Lv ${pl.level || 1} · ${Math.round((pl.frac || 1) * 100)}%`, x + cw - 73, y + 60, { size: 16, color: '#fff', sw: 0 }); }
      glow(ctx, x + cw / 2, y + 160, 120, ec, 0.22);
      ctx.fillStyle = 'rgba(60,48,70,0.9)'; ctx.beginPath(); ctx.ellipse(x + cw / 2, y + 246, 86, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = ec; ctx.stroke();
      if (assets.has(bossArt(w.bossId))) drawSprite(ctx, bossArt(w.bossId), x + cw / 2, y + 250 + (now ? Math.sin(this.t * 2) * 3 : 0), { h: 180 });
      elementBadge(ctx, x + 14, y + 60, def.biome);
      text(ctx, def.name ? short(def.name) : w.bossId, x + cw / 2, y + 280, { size: 30, color: '#fff6e0', stroke: '#0a0610', sw: 5, maxWidth: cw - 20 });
      text(ctx, `${String(TH[def.name] || '').split(' ')[0]}  ·  ${def.biome || ''}`, x + cw / 2, y + 312, { size: 19, font: 'body', weight: 800, color: bc, sw: 0, maxWidth: cw - 20 });
      const tro = WB_TROPHY[w.bossId];
      icon(ctx, itemIcon(tro), x + 34, y + 346, 34, 'star', '#ffe08a');
      text(ctx, itemName({ id: tro }), x + 58, y + 346, { size: 18, font: 'body', weight: 700, italic: true, color: '#e6d8c0', sw: 0, align: 'left', maxWidth: cw - 70 });
    });
    const nx = weeks[1];
    ornateFrame(ctx, 100, 974, 1720, 92, { r: 18 });
    text(ctx, L('Each week: shared server HP pool  ·  killed early? it rises again one level stronger  ·  every level killed pays everyone who hit it', 'ทุกสัปดาห์: HP บอสใช้ร่วมกันทั้งเซิร์ฟเวอร์ · ฆ่าได้ก่อนหมดสัปดาห์? บอสฟื้นคืนชีพแข็งแกร่งขึ้น 1 เลเวล · ทุกเลเวลที่ล้มได้ ทุกคนที่ร่วมตีได้รางวัล'), 130, 1004, { size: 21, font: 'body', weight: 800, color: '#fff2dc', sw: 0, align: 'left', maxWidth: 1660 });
    if (nx) text(ctx, L(`Next week: ${bossName(nx.bossId)} at the ${WB_PLACE[nx.bossId]} - get your team ready!`, `สัปดาห์หน้า: ${bossName(nx.bossId)} ที่${tr(WB_PLACE[nx.bossId])} - เตรียมทีมให้พร้อม!`), 130, 1040, { size: 21, font: 'body', weight: 800, color: '#ffd36a', sw: 0, align: 'left', maxWidth: 1660 });
  }
  renderResult(ctx) {
    plank(ctx, 'HUNT COMPLETE', 14, 720);
    const h = this.hunt || {}, hb = h.hb || {}, loc = hb.local || h.local || { dmg: 0 }, st = hb.stats || {}, spec = hb.spec || {};
    // a REJECTED / failed report (user bug 2026-10-21): never shown as counted - the room's own number in grey + the reason
    const raw = h.outcome || hb.outcome, rejected = !!(raw && raw.error) || hb.status === 'error' || h.status === 'error';
    const out = rejected ? null : raw, why = (raw && raw.error) || h.error || hb.error || '';
    const boss = (spec.boss || h.boss || {}), dmg = out ? out.dmg : loc.dmg, s = wb.state;
    const X = 160, Y = 150, PW = 1600, PH = 800, P = this.ptr, R = this.rects;
    panel(ctx, X, Y, PW, PH, 'wood', { seed: 21 });
    panel(ctx, X + 26, Y + 26, PW - 52, PH - 52, 'parchment', { seed: 22 });
    const ink = '#3a2410', x0 = X + 64;
    text(ctx, `DAMAGE TO ${short(BOSSES[boss.id] ? BOSSES[boss.id].name : boss.id).toUpperCase()}  (Lv ${boss.level || 1})`, x0, Y + 72, { size: 28, color: '#8a3a10', sw: 0, align: 'left' });
    const k = easeOutBack(clamp(this.t / 0.6, 0, 1));
    text(ctx, fmtN(dmg * Math.min(1, this.t / 0.8)), x0, Y + 160, { size: 96 * (0.8 + 0.2 * k), color: rejected ? '#8a7a6a' : '#d02a2a', stroke: '#3a0a0a', sw: 8, align: 'left' });
    if (rejected) {
      ctx.save(); ctx.translate(x0 + 120, Y + 240); ctx.rotate(-0.06);
      ctx.lineWidth = 4; ctx.strokeStyle = '#c0302a'; roundRect(ctx, -120, -24, 240, 48, 8); ctx.stroke();
      text(ctx, 'NOT COUNTED', 0, 2, { size: 30, color: '#c0302a', sw: 0 });
      ctx.restore();
    }
    const grade = (out && out.grade) || gradeOf(dmg, boss.id, { grades: spec.grades || WB_DEFAULTS.grades, perBoss: { [boss.id]: { par: spec.par || 1 } } }) || 'C';
    const gx = X + 620, gy = Y + 160;
    glow(ctx, gx, gy, 130, '#ffe08a', 0.35);
    if (!rejected) {   // golden rays behind the grade badge
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(this.t * 0.4); ctx.fillStyle = 'rgba(255,214,100,0.35)';
      for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.lineTo(0, 124); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(gx, gy, 90, 0, Math.PI * 2); ctx.lineWidth = 6; ctx.strokeStyle = '#e8b44a'; ctx.stroke();
    ctx.beginPath(); ctx.arc(gx, gy, 78, 0, Math.PI * 2); ctx.fillStyle = rejected ? '#7a6a5a' : GRADE_COL[grade] || '#2e8a4a'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#f6e2b8'; ctx.stroke();
    text(ctx, String(grade), gx, gy + 4, { size: grade.length > 1 ? 70 : 82, color: '#fff', stroke: '#1a0d06', sw: 6 });
    if (rejected) text(ctx, 'grade not counted', gx, gy + 104, { size: 18, font: 'body', weight: 800, color: '#8a5a4a', sw: 0 });
    const old = spec.me && spec.me.best;
    if (!rejected && out && old != null && dmg > old) { ctx.fillStyle = '#ffd23f'; roundRect(ctx, x0, Y + 222, 160, 36, 16); ctx.fill(); text(ctx, 'NEW BEST!', x0 + 80, Y + 241, { size: 20, color: '#5a2008', sw: 0 }); }
    if (old && !rejected) text(ctx, `old best ${fmtN(old)}`, x0 + 186, Y + 241, { size: 20, font: 'body', weight: 700, color: '#7a5a3a', sw: 0, align: 'left' });
    if (!rejected && hb.huntDrops && hb.huntDrops.length) text(ctx, `${L('Dropped', 'ได้รับ')}: ${hb.huntDrops.map((d) => d.name).join(' · ')}`, x0, Y + 276, { size: 22, font: 'body', weight: 800, color: '#a0520a', sw: 0, align: 'left', maxWidth: 740 });
    const rowsL = [['Time', `${(st.fightT || 0).toFixed(1)} s${st.retreated ? ' (retreated)' : st.fightT >= (st.secs || 90) - 0.1 ? ' (full)' : ''}`], ['Enrage', st.enragedAt != null ? `reached at ${Math.floor(st.enragedAt / 60)}:${String(Math.floor(st.enragedAt % 60)).padStart(2, '0')}` : 'not reached'],
      ['Heroes standing', `${st.standing || 0} / ${st.heroes || 0}`], ['Phase', (() => { const pf = spec.boss && spec.boss.poolFrac != null ? spec.boss.poolFrac : 1, p2 = pf < 0.5;   // from the server pool snapshot (design §1.4)
        return `${p2 ? 'P2' : 'P1'} (server pool ${Math.round(pf * 100)}%)${!p2 && st.phase2 ? ' · P2 in hunt' : ''}`; })()]];
    rowsL.forEach(([a, b], i) => { text(ctx, a, x0, Y + 300 + i * 40, { size: 24, font: 'body', weight: 700, color: '#7a5a3a', sw: 0, align: 'left' }); text(ctx, b, x0 + 260, Y + 300 + i * 40, { size: 24, font: 'body', weight: 800, color: ink, sw: 0, align: 'left' }); });
    text(ctx, 'TEAM CONTRIBUTION', x0, Y + 480, { size: 26, color: '#8a3a10', sw: 0, align: 'left' });
    const team = (st.team || []).slice(0, 6), maxD = Math.max(1, ...team.map((x) => x.dmg));
    team.forEach((m, i) => {
      const yy = Y + 528 + i * 44;
      heroHead(ctx, m.heroId, x0 + 18, yy - 2, 17, { ring: m.summon ? '#3ad0c0' : '#e6cf96' });
      text(ctx, `${(HEROES[m.heroId] || {}).name || m.heroId}${i === 0 ? ' (lead)' : m.summon ? ' (summon)' : ''}`, x0 + 48, yy, { size: 22, font: 'body', weight: 800, color: ink, sw: 0, align: 'left', maxWidth: 230 });
      ctx.fillStyle = '#a8906a'; roundRect(ctx, x0 + 290, yy - 10, 330, 20, 10); ctx.fill();
      ctx.fillStyle = '#e05a4a'; roundRect(ctx, x0 + 290, yy - 10, Math.max(20, 330 * m.dmg / maxD), 20, 10); ctx.fill();
      text(ctx, fmtN(m.dmg), x0 + 720, yy, { size: 22, color: ink, sw: 0, align: 'right' });
    });
    // right column
    const rx = X + 840;
    ctx.fillStyle = '#c8a878'; ctx.fillRect(rx - 30, Y + 60, 3, PH - 120);
    text(ctx, 'SERVER HP', rx, Y + 72, { size: 28, color: '#8a3a10', sw: 0, align: 'left' });
    const before = spec.boss ? spec.boss.poolFrac : 1, pool = out && out.pool ? out.pool : s && s.pool;
    const after = pool ? pool.frac : before;
    ctx.fillStyle = '#5a4a3a'; roundRect(ctx, rx, Y + 100, 680, 40, 20); ctx.fill();
    ctx.fillStyle = '#3ad08a'; roundRect(ctx, rx, Y + 100, Math.max(40, 680 * after), 40, 20); ctx.fill();
    text(ctx, out ? `${Math.round(before * 100)}% -> ${Math.round(after * 100)}%  (-${fmtN(out.applied)})${out.killed && out.killed.length ? `  ·  Lv ${out.killed.join(', ')} SLAIN!` : ''}` : '', rx + 680, Y + 166, { size: 22, color: '#2e7a3a', sw: 0, align: 'right' });
    text(ctx, 'YOUR WEEK', rx, Y + 222, { size: 28, color: '#8a3a10', sw: 0, align: 'left' });
    const me0 = spec.me || {};
    if (out) {
      text(ctx, `Total  ${fmtN(me0.total || 0)}  ->  ${fmtN(out.total)}`, rx, Y + 268, { size: 26, font: 'body', weight: 800, color: ink, sw: 0, align: 'left' });
      text(ctx, `Rank  ${me0.rank ? '#' + me0.rank : '-'}  ->  ${out.rank ? '#' + out.rank : '-'}`, rx, Y + 308, { size: 26, font: 'body', weight: 800, color: ink, sw: 0, align: 'left' });
      if (out.flag === 'cap') text(ctx, L('Damage capped by the server (over what this team can do).', 'ดาเมจถูกจำกัดโดยเซิร์ฟเวอร์ (เกินกว่าที่ทีมนี้ทำได้)'), rx, Y + 348, { size: 19, font: 'body', weight: 700, italic: true, color: '#c0302a', sw: 0, align: 'left' });
    } else if (rejected) {
      text(ctx, L('The server did NOT count this hunt.', 'เซิร์ฟเวอร์ไม่ได้นับการล่าครั้งนี้'), rx, Y + 268, { size: 26, font: 'body', weight: 800, color: '#c0302a', sw: 0, align: 'left', maxWidth: 680 });
      text(ctx, `${L('Reason', 'เหตุผล')}: ${why || '?'}`, rx, Y + 306, { size: 21, font: 'body', weight: 700, color: '#8a3a2a', sw: 0, align: 'left', maxWidth: 680 });
      text(ctx, L('If the server was at fault, the back office can refund the ticket (World Boss > LIVE SERVER).', 'ถ้าเป็นความผิดพลาดของเซิร์ฟเวอร์ หลังบ้านคืนตั๋วให้ได้ (World Boss > LIVE SERVER)'), rx, Y + 340, { size: 18, font: 'body', weight: 700, italic: true, color: '#7a5a3a', sw: 0, align: 'left', maxWidth: 680 });
    } else {
      const msg = h.status === 'reporting' || hb.status === 'reporting' ? L('Sending your damage to the server...', 'กำลังส่งดาเมจไปยังเซิร์ฟเวอร์...') : L('Waiting for the server...', 'กำลังรอเซิร์ฟเวอร์...');
      text(ctx, msg, rx, Y + 280, { size: 24, font: 'body', weight: 800, color: ink, sw: 0, align: 'left', maxWidth: 680 });
    }
    text(ctx, 'REWARDS', rx, Y + 410, { size: 28, color: '#8a3a10', sw: 0, align: 'left' });
    if (!rejected) text(ctx, 'sent to your Mailbox', rx + 680, Y + 410, { size: 20, font: 'body', weight: 700, italic: true, color: '#7a5a3a', sw: 0, align: 'right' });
    (out && out.items ? out.items : []).slice(0, 7).forEach((e, i) => tile(ctx, e.id, e.n, rx + i * 96, Y + 440, 84, { showOne: true }));
    if (out && !(out.items || []).length) text(ctx, L(`Hit at least ${fmtN((s && s.rules && s.rules.minDmg) || 1000)} damage for the hunt reward.`, `ทำดาเมจอย่างน้อย ${fmtN((s && s.rules && s.rules.minDmg) || 1000)} เพื่อรับรางวัลการล่า`), rx, Y + 470, { size: 20, font: 'body', weight: 700, color: '#7a5a3a', sw: 0, align: 'left' });
    ctx.fillStyle = 'rgba(255,250,236,0.7)'; roundRect(ctx, rx, Y + 580, 690, 130, 14); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c8a878'; ctx.stroke();
    const bark = tr(`wb_bark_result_${boss.id}`);
    text(ctx, `${short(bossName(boss.id))}: "${bark.startsWith('wb_bark') ? 'You have not seen the last of me!' : bark}"`, rx + 20, Y + 620, { size: 22, font: 'body', weight: 800, color: '#2e7a3a', sw: 0, align: 'left', maxWidth: 650 });
    text(ctx, rejected ? L('This hunt was not added to the server\'s boss HP.', 'การล่าครั้งนี้ไม่ได้ถูกนับรวมใน HP บอสของเซิร์ฟเวอร์') : out ? L('Your team\'s damage was added to the whole server\'s boss HP.', 'ดาเมจของทีมคุณถูกนับรวมใน HP บอสของทั้งเซิร์ฟเวอร์แล้ว') : L('Waiting for the server to count your damage...', 'กำลังรอเซิร์ฟเวอร์นับดาเมจของคุณ...'), rx + 20, Y + 664, { size: 20, font: 'body', weight: 700, color: ink, sw: 0, align: 'left', maxWidth: 650 });
    // buttons
    const left = s && s.me ? s.me.tickets : 0;
    const ag = R.again = { x: 560, y: 978, w: 380, h: 84 }, cp = R.camp = { x: 980, y: 978, w: 380, h: 84 };
    ctx.save(); ctx.translate(ag.x + ag.w / 2, ag.y + ag.h / 2); button(ctx, 'HUNT AGAIN', 0, -6, ag.w, ag.h, { selected: left > 0, color: left > 0 ? '#2e9447' : '#5a5a62', size: 40 });
    text(ctx, `${left} ${L(left === 1 ? 'ticket left' : 'tickets left', 'ตั๋วเหลือ')}`, 0, 28, { size: 17, font: 'body', weight: 800, color: '#f0ffe8', stroke: '#0a2010', sw: 3 }); ctx.restore();
    ctx.save(); ctx.translate(cp.x + cp.w / 2, cp.y + cp.h / 2); button(ctx, 'BACK TO CAMP', 0, 0, cp.w, cp.h, { selected: P.in(cp), color: '#c08a20', size: 38 }); ctx.restore();
  }
  renderTeam(ctx) {
    const g = this.game, p = activeProfile(g), P = this.ptr, R = this.rects;
    if (!p) return;
    ctx.fillStyle = 'rgba(5,3,10,0.78)'; ctx.fillRect(0, 0, W, H);
    const X = 200, Y = 110, PW = 1520, PH = 860;
    panel(ctx, X, Y, PW, PH, 'dark', { seed: 7 });
    const cap = this.teamCaps(p);
    chunky(ctx, `HUNT TEAM · ${cap.heroes} + ${cap.summons}`, W / 2, Y + 50, 44);
    text(ctx, L('First pick = the lead you steer. LDS on the lead = more heroes, +1 Summon items = summons (like Loadouts).', 'ตัวแรก = ฮีโร่ที่คุณบังคับ LDS ของตัวหลัก = ฮีโร่เพิ่ม ไอเทม +1 Summon = ซัมมอน (เหมือน Loadouts)'), W / 2, Y + 100, { size: 21, font: 'body', weight: 700, color: '#f2e2c4', sw: 0, maxWidth: PW - 60 });
    const rowH = R.tRowH = { x: X + 40, y: Y + 130, w: 900, h: 90 }, rowS = R.tRowS = { x: X + 960, y: Y + 130, w: 520, h: 90 };
    for (const [r, on, lab] of [[rowH, this.teamRow !== 'summons', 'HEROES'], [rowS, this.teamRow === 'summons', 'SUMMONS (S)']]) {
      ctx.fillStyle = on ? 'rgba(80,60,30,0.8)' : 'rgba(30,20,20,0.7)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill(); ctx.lineWidth = on ? 3 : 1.5; ctx.strokeStyle = on ? '#ffd23f' : '#6a5a4a'; ctx.stroke();
      text(ctx, lab, r.x + 14, r.y + 16, { size: 16, color: '#e6cf96', sw: 0, align: 'left' });
    }
    for (let i = 0; i < cap.heroes; i++) { const id = this.teamSel[i]; if (id) heroHead(ctx, id, rowH.x + 50 + i * 106, rowH.y + 56, 28, { ring: i === 0 ? '#ffd23f' : '#e6cf96' }); else { ctx.beginPath(); ctx.arc(rowH.x + 50 + i * 106, rowH.y + 56, 28, 0, Math.PI * 2); ctx.strokeStyle = '#6a5a4a'; ctx.lineWidth = 2; ctx.stroke(); } }
    for (let i = 0; i < cap.summons; i++) { const id = this.sumSel[i]; if (id) heroHead(ctx, id, rowS.x + 50 + i * 86, rowS.y + 56, 26, { ring: '#3ad0c0' }); }
    if (!cap.summons) text(ctx, L('No summon slots (+1 Summon items)', 'ไม่มีช่องซัมมอน (ไอเทม +1 Summon)'), rowS.x + rowS.w / 2, rowS.y + 56, { size: 19, font: 'body', weight: 700, color: '#a89c88', sw: 0 });
    const ids = heroList().filter((id) => HEROES[id]);
    R.tGrid = [];
    ids.forEach((id, i) => {
      const c = i % 14, r = Math.floor(i / 14), x = X + 60 + c * 100, y = Y + 270 + r * 104, rr = { x: x - 40, y: y - 40, w: 80, h: 92, id };
      const inT = this.teamSel.includes(id), inS = this.sumSel.includes(id), ok = pvpAvailable(p, id);
      ctx.save(); if (!ok) ctx.globalAlpha = 0.35;
      if (P.in(rr)) glow(ctx, x, y, 60, '#ffe08a', 0.3);
      heroHead(ctx, id, x, y, 32, { ring: inT ? '#ffd23f' : inS ? '#3ad0c0' : '#6a5a4a' });
      text(ctx, (HEROES[id].name || id).split(' ')[0], x, y + 44, { size: 15, font: 'body', weight: 800, color: inT || inS ? '#ffe08a' : '#d8c8a8', sw: 0, maxWidth: 92 });
      ctx.restore();
      R.tGrid.push(rr);
    });
    const sv = R.tSave = { x: W / 2 + 20, y: Y + PH - 86, w: 260, h: 60 }, cl = R.tClose = { x: W / 2 - 280, y: Y + PH - 86, w: 260, h: 60 };
    ctx.fillStyle = P.in(sv) ? '#3aa457' : '#2e9447'; roundRect(ctx, sv.x, sv.y, sv.w, sv.h, 16); ctx.fill(); text(ctx, 'Save Team', sv.x + sv.w / 2, sv.y + 31, { size: 28, color: '#fff', stroke: '#0a2010', sw: 4 });
    ctx.fillStyle = P.in(cl) ? '#7a5a4a' : '#5a4a3a'; roundRect(ctx, cl.x, cl.y, cl.w, cl.h, 16); ctx.fill(); text(ctx, 'Cancel', cl.x + cl.w / 2, cl.y + 31, { size: 28, color: '#fff', stroke: '#1a0d06', sw: 4 });
    void rgba; void hintRow; void anyTok; void cream; void wbStoryUnlocked;
  }
}
/** Small animated hourglass (countdown panel). */
function hourglass(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.5) * 0.08);
  ctx.fillStyle = '#e8b44a'; ctx.fillRect(-12, -18, 24, 4); ctx.fillRect(-12, 14, 24, 4);
  ctx.beginPath(); ctx.moveTo(-9, -14); ctx.lineTo(9, -14); ctx.lineTo(1.5, 0); ctx.lineTo(9, 14); ctx.lineTo(-9, 14); ctx.lineTo(-1.5, 0); ctx.closePath();
  ctx.fillStyle = 'rgba(200,230,255,0.35)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
  const k = (t * 0.25) % 1;
  ctx.fillStyle = '#ffcf5a';
  ctx.beginPath(); ctx.moveTo(-7 * (1 - k), -12 + 12 * k); ctx.lineTo(7 * (1 - k), -12 + 12 * k); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8 * k, 13); ctx.lineTo(8 * k, 13); ctx.lineTo(0, 13 - 10 * k); ctx.closePath(); ctx.fill();
  ctx.fillRect(-0.8, -1, 1.6, 14);
  ctx.restore();
}
