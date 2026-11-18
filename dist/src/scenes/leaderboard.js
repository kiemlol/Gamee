// LEADERBOARD — the camp notice board (GDD_V2 §5): wooden board with pinned parchment. Tab FASTEST CLEAR (best
// clear times per difficulty, crowns for the top 3) and tab BOSS HUNTERS (online: most Hunt Book bosses beaten this week, mail rewards at the weekly reset, data/board_rewards.js hunt_wins).
// Local to this computer (browser save). Keys: Left/Right difficulty, Up/Down scroll, Tab / 1-5 / pad LB-RB tabs.
// ONLINE tabs (server/online.mjs, needs the game server): STAR SCORE top 30 (status: Online / Searching / In battle /
// Offline, shields with countdown; fights start from SEARCH in the PVP Arena), PVP WINS (most attack wins this week) and LAST WEEK (last weekly reset's top 30 of both boards).
// Server bot players (server/bots.mjs) mix in with real players: small BOT tag under the head + presence dot.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, vignette, roundRect, drawSprite } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { DIFFICULTY } from '../data/config.js';
import { activeProfile, topTimes, topAdventurers, rankFor, titleFor, fmtClock, fmtDate, DIFFS, expProgress } from '../game/profile.js';
import { screenBg, chunky, cream, ink, chevron, crown, icon, hintRow, anyTok, Pointer, Motes, INK, INK_SOFT } from './screens_ui.js';
import { heroHead, rankBadge } from './hub_ui.js';
import { online, fetchBoard, errText, fmtUntil } from '../game/online.js';
import { pill, shieldBadge, sunIcon, statusDot, botTag, STATUS_LABEL } from './online_ui.js';
import { fetchWbBoard } from '../game/world_boss.js';   // WORLD BOSS tab (user 2026-10-21)
import { BOSSES } from '../data/enemies.js';
import { hbRankColor } from '../data/hunt_book.js';
import { tr } from '../core/i18n.js';
import { medal, elementOf } from './wb_decor.js';   // World Boss tab: medals + element tint (user 2026-10-21)

const BOARD = { x: 150, y: 120, w: 1620, h: 880 };
const SHEET = { x: 230, y: 268, w: 1460, h: 690 };
const ROW_H = 58, ROWS = 9;
/** NOTICE BOARD art (user 2026-11-01: "กระดาน Notice Board 1"): ui/notice_board, drawn 9-slice so its parchment (src px
 *  x 200..1450, y 205..755 of 1648x924) fills the content area and the roof / pillars keep their shape. */
import { BOARD_ART, LAYOUT, drawBoardArt, contentPtr } from './han_board.js';   // the painted Han notice board frame (shared with the Prison page)
const CROWN = ['#ffd23f', '#d8e2ec', '#e09a5a'];
const TABS = [{ id: 'fastest', label: 'FASTEST CLEAR' }, { id: 'hunt', label: 'BOSS HUNTERS', online: true }, { id: 'sun', label: 'STAR SCORE', online: true },
  { id: 'wins', label: 'PVP WINS', online: true }, { id: 'last', label: 'LAST WEEK', online: true }, { id: 'wboss', label: 'WORLD BOSS', online: true, icon: 'icons/hub/worldboss_v1' }];
// WORLD BOSS tab: This Week (rank, hunter, team, hunts, best, total, share %, Beastbane last hits) / Last Week / Kill Log (W or click)
const WB_SCOPES = [{ id: 'week', label: 'THIS WEEK' }, { id: 'last', label: 'LAST WEEK' }, { id: 'kills', label: 'KILL LOG' }];

export default class LeaderboardScene {
  constructor(game) {
    this.game = game; this.t = 0; this.tab = 0; this.diff = 0; this.scroll = 0; this.tabT = 0;
    this.ptr = new Pointer(); this.motes = new Motes(28, { colors: ['#ffd890', '#ffb060'], size: 0.8 }); this.rects = { tabs: [], diffs: [] };
    this.padPrev = {}; this.net = {}; this.wbScope = 0;
  }
  enter(params = {}) {
    this.back = params.back || (this.game.profile ? 'hub' : 'title');
    this.game.audio.music('calm');
    this.game.audio.sfx('ui_card');
    const me = activeProfile(this.game);
    // open on the difficulty the adventurer cleared most recently / best
    if (me && me.stats && me.stats.bestTime) { const k = DIFFS.findIndex((d) => me.stats.bestTime[d] != null); if (k >= 0) this.diff = k; }
    const ti = TABS.findIndex((tb) => tb.id === params.tab);
    if (ti >= 0) { this.tab = ti; this.load(); }
  }
  exit() { this.dead = true; }
  /** Online tabs: GET /api/pvp/board (cached 10 s). */
  async load(force = false) {
    const tb = TABS[this.tab];
    if (!tb || !tb.online) return;
    const c = this.net[tb.id];
    if (c && !force && (c.busy || Date.now() - c.at < 10000)) return;
    this.net[tb.id] = Object.assign(c || {}, { busy: true });
    const r = tb.id === 'wboss' ? await fetchWbBoard(WB_SCOPES[this.wbScope].id) : await fetchBoard(tb.id);
    if (this.dead) return;
    this.net[tb.id] = { busy: false, at: Date.now(), ok: r.ok, err: r.ok ? '' : errText(r), data: r.data || {} };
  }
  rows() {
    const tb = TABS[this.tab], c = this.net[tb.id];
    if (tb.online) { const d = (c && c.data) || {}; return tb.id === 'last' ? (d.lastWeek ? d.lastWeek.sun || [] : []) : tb.id === 'wboss' ? (d.rows || (d.last && d.last.top) || d.kills || []) : d.rows || []; }
    return this.tab === 0 ? topTimes(this.game, DIFFS[this.diff]) : topAdventurers(this.game);
  }
  scrollRows() {   // LAST WEEK shows two columns that scroll together
    const tb = TABS[this.tab], d = (this.net.last && this.net.last.data) || {};
    if (tb.id === 'last') return d.lastWeek ? Math.max((d.lastWeek.sun || []).length, (d.lastWeek.wins || []).length) : 0;
    return this.rows().length;
  }
  setTab(i) { i = (i + TABS.length) % TABS.length; if (i === this.tab) return; this.tab = i; this.scroll = 0; this.tabT = this.t; this.game.audio.sfx('ui_card'); this.load(); }
  setDiff(i) { i = (i + DIFFS.length) % DIFFS.length; if (i === this.diff) return; this.diff = i; this.scroll = 0; this.tabT = this.t; this.game.audio.sfx('ui_move'); }
  update(dt) {
    const g = this.game;
    this.t += dt; this.motes.update(dt);
    const m = input.menuAny(), p0 = this.ptr.update(), p = this.cp = (assets.has(BOARD_ART.id) ? contentPtr(p0) : p0);   // content rects are in the scaled sheet's own coords
    if (this.t < 0.2) return;
    const backHit = p0.click && (p0.x - 1712) ** 2 + (p0.y - 150) ** 2 < 44 ** 2;
    if (m.back || backHit) { g.audio.sfx('ui_back'); g.goto(this.back); return; }
    if (input.pressedKey('Tab') || input.pressedKey('KeyE')) this.setTab(this.tab + 1);
    if (input.pressedKey('KeyQ')) this.setTab(this.tab - 1);
    for (let i = 0; i < TABS.length; i++) if (input.pressedKey('Digit' + (i + 1))) this.setTab(i);
    { const c = this.net[TABS[this.tab].id]; if (TABS[this.tab].online && c && !c.busy && Date.now() - c.at > 15000) this.load(); }
    if (p.click && this.rects.retry && p.in(this.rects.retry)) { this.load(true); return; }
    if (TABS[this.tab].id === 'wboss') {   // scope chips / W, the lobby button / Y
      const sc = (this.rects.wbScopes || []).findIndex((r) => r && p.click && p.in(r));
      if (sc >= 0 || input.pressedKey('KeyW')) { this.wbScope = sc >= 0 ? sc : (this.wbScope + 1) % WB_SCOPES.length; this.scroll = 0; this.net.wboss = null; g.audio.sfx('ui_card'); this.load(true); return; }
      if ((this.rects.wbLobby && p.click && p.in(this.rects.wbLobby)) || input.pressedKey('KeyY')) { g.audio.sfx('ui_confirm'); g.goto('worldboss', { back: 'leaderboard' }, 'fade'); return; }
    }
    for (let i = 0; i < 4; i++) {
      const gp = input.pads && input.pads[i];
      if (!gp) continue;
      const b = (k) => { const bt = gp.buttons && gp.buttons[k]; return !!(bt && (bt.pressed || bt.value > 0.5)); };
      const prev = this.padPrev[i] || {}, cur = { lb: b(4), rb: b(5) };
      if (cur.lb && !prev.lb) this.setTab(this.tab - 1);
      if (cur.rb && !prev.rb) this.setTab(this.tab + 1);
      this.padPrev[i] = cur;
    }
    if (this.tab === 0) { if (m.left) this.setDiff(this.diff - 1); if (m.right) this.setDiff(this.diff + 1); }
    else if (m.left || m.right) this.setTab(this.tab + (m.left ? -1 : 1));
    const n = this.scrollRows(), maxS = Math.max(0, n - ROWS);
    if (m.down && this.scroll < maxS) { this.scroll++; g.audio.sfx('ui_move', { vol: 0.5 }); }
    if (m.up && this.scroll > 0) { this.scroll--; g.audio.sfx('ui_move', { vol: 0.5 }); }
    if (p.click) {
      this.rects.tabs.forEach((r, i) => { if (r && p.in(r)) this.setTab(i); });
      if (this.tab === 0) this.rects.diffs.forEach((r, i) => { if (r && p.in(r)) this.setDiff(i); });
    }
    if (m.confirm && this.tab === 0) this.setDiff(this.diff + 1);
  }

  render(ctx) {
    const t = this.t, g = this.game, me = activeProfile(g);
    screenBg(ctx, assets.has('bg/arena_camp_sakura_bright') ? 'bg/arena_camp_sakura_bright' : 'bg/camp', 0.66, { zoom: 1.1, tint: '#0c0612' });
    glow(ctx, W / 2, H, 900, '#ff9a3a', 0.14);
    this.motes.render(ctx, 0.6);
    vignette(ctx, 0.55);
    const k = easeOutBack(clamp(t / 0.4, 0, 1));
    ctx.save(); ctx.translate(0, (1 - k) * 80); ctx.globalAlpha = Math.min(1, t * 5);
    const art = assets.has(BOARD_ART.id);
    if (art) drawBoardArt(ctx);   // the painted Han notice board (user 2026-11-01 pick 1, assets/src/notice_board/nb_1.png)
    else {   // board: posts + roof + planks
      ctx.fillStyle = '#3a2412';
      for (const px of [BOARD.x + 60, BOARD.x + BOARD.w - 80]) { ctx.fillRect(px, BOARD.y + 40, 26, BOARD.h + 60); }
      panel(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 'wood', { seed: 101 });
      ctx.fillStyle = 'rgba(20,10,4,0.35)';
      for (let i = 1; i < 7; i++) ctx.fillRect(BOARD.x + 20, BOARD.y + i * (BOARD.h / 7), BOARD.w - 40, 3);
    }
    // title plank
    panel(ctx, W / 2 - 330, BOARD.y - 54, 660, 108, 'wood', { seed: 102 });
    chunky(ctx, 'NOTICE BOARD', W / 2, BOARD.y, 64, { gradient: ['#fff8d8', '#ffd76a'] });
    // tabs (pinned paper tags) + the sheet: drawn in the old design box, scaled into the painted paper
    if (art) { ctx.save(); ctx.translate(LAYOUT.ox, LAYOUT.oy); ctx.scale(LAYOUT.c, LAYOUT.c); }
    this.rects.tabs = [];
    TABS.forEach((tb, i) => {
      const w = Math.min(292, Math.floor((BOARD.w - 40) / TABS.length) - 12), x = W / 2 - (TABS.length * (w + 12) - 12) / 2 + i * (w + 12), y = BOARD.y + 80, sel = i === this.tab;
      this.rects.tabs.push({ x, y, w, h: 70 });
      ctx.save(); ctx.translate(x + w / 2, y + 35); ctx.rotate(i ? 0.012 : -0.012);
      if (sel) glow(ctx, 0, 0, 260, '#ffd23f', 0.25);
      panel(ctx, -w / 2, -35, w, 70, sel ? 'parchment' : 'dark', { seed: 103 + i });
      const ix = tb.icon && assets.has(tb.icon) ? 30 : 0;   // WORLD BOSS tab: the beast crest badge
      if (ix) icon(ctx, tb.icon, -w / 2 + 28, 0, 50);
      if (sel) ink(ctx, tb.label, ix / 2, 2, 30, { font: 'display', weight: 400, color: tb.online ? '#7a3a06' : '#5a2a0c', maxWidth: w - 24 - ix });
      else cream(ctx, tb.label, ix / 2, 2, 27, Object.assign({ alpha: 0.75, maxWidth: w - 24 - ix }, tb.online ? { color: '#ffd890' } : {}));
      ctx.restore();
    });
    // sheet (the painted board has its own parchment: no second sheet / pins)
    if (!art) panel(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 'parchment', { seed: 104 });
    if (!art) for (const [px, py] of [[SHEET.x + 26, SHEET.y + 22], [SHEET.x + SHEET.w - 26, SHEET.y + 22], [SHEET.x + 26, SHEET.y + SHEET.h - 22], [SHEET.x + SHEET.w - 26, SHEET.y + SHEET.h - 22]]) {
      ctx.beginPath(); ctx.arc(px, py + 3, 11, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
      ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.fillStyle = '#c2361c'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#4a0e06'; ctx.stroke();
      ctx.beginPath(); ctx.arc(px - 3, py - 3, 3, 0, Math.PI * 2); ctx.fillStyle = '#ff9a8a'; ctx.fill();
    }
    const fade = clamp((t - this.tabT) / 0.2, 0, 1);
    ctx.save(); ctx.globalAlpha *= fade;
    this.rects.attacks = []; this.rects.retry = null;
    if (TABS[this.tab].online) this.renderOnline(ctx, TABS[this.tab].id);
    else if (this.tab === 0) this.renderFastest(ctx, me); else this.renderTop(ctx, me);
    ctx.restore();
    if (art) ctx.restore();   // the content scale
    ctx.restore();
    // back button
    const p = this.ptr, hot = (p.x - 1712) ** 2 + (p.y - 150) ** 2 < 44 ** 2;
    ctx.save(); ctx.translate(1712, 150); if (hot) ctx.scale(1.08, 1.08);
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fillStyle = hot ? '#e2582a' : '#c2461c'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#2a0e06'; ctx.stroke();
    ctx.lineWidth = 7; ctx.strokeStyle = '#fff3dc'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(2, 4, 16, Math.PI * 1.05, Math.PI * 2.15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -6); ctx.lineTo(-14, 6); ctx.lineTo(-4, -4); ctx.stroke();
    ctx.restore();
    const hints = [[['Tab'], 'Switch board'], [[anyTok('move')], this.tab === 0 ? 'Difficulty / Scroll' : 'Scroll'], [[anyTok('back')], 'Back']];
    hintRow(ctx, hints, { y: H - 34, size: 24 });
    text(ctx, TABS[this.tab].online ? 'Online board - shared by everyone on this game server' : 'Records are kept on this computer', 60, H - 34, { size: 22, font: 'body', weight: 700, italic: true, color: '#cfc2a8', sw: 4, stroke: '#120a08', align: 'left' });
  }

  header(ctx, cols, y) {
    for (const [label, x, align] of cols) text(ctx, label, x, y, { size: 22, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: align || 'left' });
    ctx.fillStyle = 'rgba(90,58,28,0.4)'; ctx.fillRect(SHEET.x + 40, y + 18, SHEET.w - 80, 3);
  }
  rankCell(ctx, i, x, y) {
    if (i < 3) {
      glow(ctx, x, y, 50, CROWN[i], 0.3);
      crown(ctx, x, y - 4, 22, CROWN[i]);
      text(ctx, String(i + 1), x, y + 14, { size: 20, color: '#fff', sw: 4, stroke: '#3a2412' });
    } else text(ctx, String(i + 1), x, y, { size: 30, color: '#5a3a1c', sw: 0 });
  }
  rowBg(ctx, y, mine, i) {
    if (mine) {
      ctx.fillStyle = 'rgba(255,200,60,0.28)'; roundRect(ctx, SHEET.x + 30, y - ROW_H / 2 + 3, SHEET.w - 60, ROW_H - 6, 10); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(194,120,20,0.8)'; ctx.stroke();
    } else if (i % 2 === 0) { ctx.fillStyle = 'rgba(90,58,28,0.07)'; ctx.fillRect(SHEET.x + 34, y - ROW_H / 2 + 4, SHEET.w - 68, ROW_H - 8); }
  }
  empty(ctx, msg, sub) {
    const cx = SHEET.x + SHEET.w / 2, cy = SHEET.y + SHEET.h / 2 + 30;
    glow(ctx, cx, cy - 70, 160, '#ffd23f', 0.2);
    icon(ctx, 'icons/trophy', cx, cy - 70, 120, 'star', '#c89a2a');
    ink(ctx, msg, cx, cy + 40, 40, { font: 'display', weight: 400, color: '#5a3a1c' });
    ink(ctx, sub, cx, cy + 90, 26, { weight: 700, color: INK_SOFT });
  }
  renderFastest(ctx, me) {
    const t = this.t, list = topTimes(this.game, DIFFS[this.diff]);
    // difficulty selector
    this.rects.diffs = [];
    const dy = SHEET.y + 52;
    DIFFS.forEach((d, i) => {
      const w = 200, x = SHEET.x + SHEET.w / 2 + (i - 1) * 230 - w / 2, sel = i === this.diff;
      this.rects.diffs.push({ x, y: dy - 26, w, h: 52 });
      const col = ['#2e9447', '#c27a1c', '#b8281c'][i];
      ctx.fillStyle = sel ? col : 'rgba(90,58,28,0.15)'; roundRect(ctx, x, dy - 24, w, 48, 24); ctx.fill();
      if (sel) { ctx.lineWidth = 3; ctx.strokeStyle = '#2a1408'; ctx.stroke(); }
      text(ctx, (DIFFICULTY[d] && DIFFICULTY[d].name) || d, x + w / 2, dy + 1, { size: 28, color: sel ? '#fffbe6' : '#7a5a3a', sw: sel ? 4 : 0, stroke: '#2a1408' });
    });
    chevron(ctx, SHEET.x + SHEET.w / 2 - 380 - Math.sin(t * 6) * 4, dy, 18, 'left');
    chevron(ctx, SHEET.x + SHEET.w / 2 + 380 + Math.sin(t * 6) * 4, dy, 18, 'right');
    const X = { rank: SHEET.x + 90, head: SHEET.x + 170, name: SHEET.x + 220, lv: SHEET.x + 640, time: SHEET.x + 900, party: SHEET.x + 1100, date: SHEET.x + 1360 };
    const hy = SHEET.y + 112;
    this.header(ctx, [['Rank', X.rank, 'center'], ['Adventurer', X.name], ['Level', X.lv], ['Time', X.time, 'center'], ['Party', X.party, 'center'], ['Date', X.date, 'right']], hy);
    if (!list.length) { this.empty(ctx, 'No clears yet!', 'Win a run on this difficulty to pin your name here.'); return; }
    const myId = me && me.id;
    list.slice(this.scroll, this.scroll + ROWS).forEach((e, j) => {
      const i = this.scroll + j, y = hy + 62 + j * ROW_H, mine = e.profileId === myId;
      const rk = easeOutBack(clamp((t - this.tabT - j * 0.04) / 0.3, 0, 1));
      ctx.save(); ctx.translate((1 - rk) * 40, 0); ctx.globalAlpha *= Math.min(1, rk * 1.5);
      this.rowBg(ctx, y, mine, i);
      this.rankCell(ctx, i, X.rank, y);
      heroHead(ctx, e.heroId, X.head, y, 22, { ring: mine ? '#c27a1c' : '#7a5a3a' });
      ink(ctx, e.name, X.name, y + 1, 28, { align: 'left', maxWidth: 380, color: mine ? '#7a2a10' : INK });
      if (mine) text(ctx, 'YOU', X.name + Math.min(380, measureName(ctx, e.name)) + 34, y, { size: 18, color: '#fffbe6', sw: 4, stroke: '#7a2a10' });
      rankBadge(ctx, e.level || 1, X.lv + 18, y, 40);
      text(ctx, `Lv ${e.level || 1}`, X.lv + 48, y + 1, { size: 26, color: '#5a3a1c', sw: 0, align: 'left' });
      text(ctx, fmtClock(e.timeSec), X.time, y + 1, { size: 32, color: i === 0 ? '#b07a0a' : '#3a2412', sw: 0 });
      const human = Math.max(1, (e.party || 1) - (e.cpu || 0));
      text(ctx, `${human}P` + (e.cpu ? ` + ${e.cpu} HERO` : ''), X.party, y + 1, { size: 22, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
      text(ctx, fmtDate(e.date), X.date, y + 1, { size: 22, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
      ctx.restore();
    });
    this.scrollInfo(ctx, list.length);
  }
  renderTop(ctx, me) {
    const t = this.t, list = topAdventurers(this.game);
    const X = { rank: SHEET.x + 90, head: SHEET.x + 170, name: SHEET.x + 220, lv: SHEET.x + 600, title: SHEET.x + 760, wins: SHEET.x + 1080, best: SHEET.x + 1360 };
    const hy = SHEET.y + 62;
    this.header(ctx, [['Rank', X.rank, 'center'], ['Adventurer', X.name], ['Level', X.lv], ['Title', X.title], ['Wins', X.wins, 'center'], ['Best (Normal)', X.best, 'right']], hy);
    if (!list.length) { this.empty(ctx, 'The camp is empty!', 'Create an adventurer to start the ranking.'); return; }
    const myId = me && me.id;
    list.slice(this.scroll, this.scroll + ROWS + 1).forEach((pr, j) => {
      const i = this.scroll + j, y = hy + 62 + j * ROW_H, mine = pr.id === myId;
      const rk = easeOutBack(clamp((t - this.tabT - j * 0.04) / 0.3, 0, 1));
      ctx.save(); ctx.translate((1 - rk) * 40, 0); ctx.globalAlpha *= Math.min(1, rk * 1.5);
      this.rowBg(ctx, y, mine, i);
      this.rankCell(ctx, i, X.rank, y);
      heroHead(ctx, pr.heroId, X.head, y, 22, { ring: mine ? '#c27a1c' : '#7a5a3a' });
      ink(ctx, pr.name, X.name, y + 1, 28, { align: 'left', maxWidth: 340, color: mine ? '#7a2a10' : INK });
      const lvl = expProgress(pr.exp).level, r = rankFor(lvl);
      rankBadge(ctx, lvl, X.lv + 18, y, 40);
      text(ctx, `Lv ${lvl}`, X.lv + 48, y + 1, { size: 26, color: '#5a3a1c', sw: 0, align: 'left' });
      text(ctx, `${titleFor(lvl)}  ·  ${r.name}`, X.title, y + 1, { size: 22, font: 'body', weight: 800, color: INK, sw: 0, align: 'left' });
      text(ctx, String((pr.stats && pr.stats.wins) || 0), X.wins, y + 1, { size: 28, color: '#3a2412', sw: 0 });
      const b = pr.stats && pr.stats.bestTime && pr.stats.bestTime.normal;
      text(ctx, b != null ? fmtClock(b) : '--:--', X.best, y + 1, { size: 26, color: '#3a2412', sw: 0, align: 'right' });
      ctx.restore();
    });
    this.scrollInfo(ctx, list.length, ROWS + 1);
  }
  renderOnline(ctx, id) {
    const t = this.t, c = this.net[id], P = this.cp || this.ptr;
    if (!c || (c.busy && !c.data)) { this.empty(ctx, 'Loading...', 'Asking the game server for the board.'); return; }
    if (!c.ok) {
      this.empty(ctx, c.err && /offline/i.test(c.err) ? 'Server offline' : 'Board unavailable', c.err || 'Try again later.');
      const r = this.rects.retry = { x: SHEET.x + SHEET.w / 2 - 120, y: SHEET.y + SHEET.h - 110, w: 240, h: 64 };
      pill(ctx, r, 'Retry', { hot: P.in(r), color: '#7a4a1c' });
      return;
    }
    const d = c.data || {}, age = Date.now() - c.at;
    if (d.nextReset && id !== 'wboss') text(ctx, `Weekly reset: Saturday 21:00  ·  in ${fmtUntil(d.nextReset - (d.serverTime || c.at) - age)}`, SHEET.x + SHEET.w - 50, SHEET.y + 36, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
    if (id === 'last') { this.renderLastWeek(ctx, d); return; }
    if (id === 'wboss') { this.renderWboss(ctx, d); return; }
    const list = d.rows || [];
    const X = { rank: SHEET.x + 90, head: SHEET.x + 170, name: SHEET.x + 220, score: SHEET.x + 860, wins: SHEET.x + 1010, status: SHEET.x + 1250 };
    const hy = SHEET.y + 78;
    const hunt = id === 'hunt';
    this.header(ctx, [['Rank', X.rank, 'center'], ['Player', X.name], [hunt ? 'Boss wins (week)' : 'Star Score', X.score, 'right'], [hunt ? 'All time' : id === 'wins' ? 'Wins (week)' : 'Wins', X.wins, 'center'], ['Status', X.status, 'center']], hy);
    if (hunt) text(ctx, tr('Top 30 get rewards by mail every Saturday 21:00'), SHEET.x + 50, SHEET.y + 36, { size: 20, font: 'body', weight: 800, color: '#7a2a10', sw: 0, align: 'left' });
    if (!list.length) { this.empty(ctx, hunt ? tr('No boss beaten yet this week') : id === 'wins' ? 'No PVP wins yet this week' : 'No players yet', hunt ? tr('Beat a boss from the Hunt Book to appear here.') : id === 'wins' ? 'Win a PVP fight to appear here.' : 'Register an account and enter the PVP Arena.'); return; }
    list.slice(this.scroll, this.scroll + ROWS).forEach((e, j) => {
      const i = this.scroll + j, y = hy + 62 + j * ROW_H;
      const rk = easeOutBack(clamp((t - this.tabT - j * 0.04) / 0.3, 0, 1));
      ctx.save(); ctx.translate((1 - rk) * 40, 0); ctx.globalAlpha *= Math.min(1, rk * 1.5);
      this.rowBg(ctx, y, e.me, i);
      this.rankCell(ctx, hunt ? (e.pos || i + 1) - 1 : i, X.rank, y);
      if (e.heroId) heroHead(ctx, e.heroId, X.head, y, 22, { ring: e.me ? '#c27a1c' : '#7a5a3a' });
      if (e.hunterPts != null) text(ctx, e.name, X.name, y + 1, { size: 28, font: 'body', weight: 800, align: 'left', maxWidth: 330, color: hbRankColor(e.hunterPts, t), stroke: '#2a1408', sw: 3 });   // the hunter rank colours the name (data/hunt_book.js)
      else ink(ctx, e.name, X.name, y + 1, 28, { align: 'left', maxWidth: 330, color: e.me ? '#7a2a10' : INK });
      text(ctx, `ID ${e.id}`, X.name + 350, y + 1, { size: 18, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left', maxWidth: 180 });
      if (!hunt) sunIcon(ctx, X.score - 120, y, 11);
      text(ctx, String(hunt ? e.hunt || 0 : e.score), X.score, y + 1, { size: 30, color: (id === 'sun' || hunt) && i === 0 ? '#b07a0a' : '#3a2412', sw: 0, align: 'right' });
      text(ctx, String(hunt ? e.huntTotal || 0 : e.wins || 0), X.wins, y + 1, { size: 28, color: id === 'wins' ? '#2e7a3a' : '#3a2412', sw: 0 });
      const sh = Math.max(0, (e.shieldMs || 0) - age);
      if (sh > 0) shieldBadge(ctx, X.status - 50, y, 30, sh, { textSize: 22, color: '#1a5a8a', sw: 0 });
      else if (e.me) text(ctx, 'YOU', X.status, y, { size: 20, color: '#fffbe6', sw: 4, stroke: '#7a2a10' });
      else if (!e.hasTeam) text(ctx, 'no team', X.status, y + 1, { size: 18, font: 'body', weight: 700, color: INK_SOFT, sw: 0 });
      // no Online / Offline / In battle status on the boards (user 2026-11-11)
      ctx.restore();
    });
    if (d.me && !list.some((e) => e.me)) text(ctx, hunt ? `${tr('You')}: #${d.me.pos || '-'}  ·  ${d.me.hunt || 0} ${tr('boss wins')}` : `You: #${d.me.pos || '-'}  ·  ${d.me.score} Star Score  ·  ${d.me.wins} wins`, SHEET.x + 50, SHEET.y + SHEET.h - 26, { size: 22, font: 'body', weight: 800, color: '#7a2a10', sw: 0, align: 'left' });
    this.scrollInfo(ctx, list.length);
  }
  renderLastWeek(ctx, d) {
    const lw = d.lastWeek;
    if (!lw) { this.empty(ctx, 'No finished week yet', 'The first weekly reset is Saturday 21:00.'); return; }
    const hy = SHEET.y + 78;
    ink(ctx, `Week ending ${fmtDate(lw.at)}`, SHEET.x + 50, SHEET.y + 36, 22, { align: 'left', color: INK_SOFT });
    const cols = [{ x: SHEET.x + 40, title: 'STAR SCORE TOP 30', list: lw.sun || [], val: (e) => `${e.score}`, col: '#b07a0a' },
      { x: SHEET.x + SHEET.w / 2 + 10, title: 'PVP WINS TOP 30', list: lw.wins || [], val: (e) => `${e.wins} W`, col: '#2e7a3a' }];
    for (const c of cols) {
      const w = SHEET.w / 2 - 50;
      ink(ctx, c.title, c.x + w / 2, hy, 26, { font: 'display', weight: 400, color: c.col });
      ctx.fillStyle = 'rgba(90,58,28,0.4)'; ctx.fillRect(c.x + 10, hy + 18, w - 20, 3);
      if (!c.list.length) ink(ctx, 'Nobody qualified', c.x + w / 2, hy + 90, 24, { color: INK_SOFT });
      c.list.slice(this.scroll, this.scroll + ROWS).forEach((e, j) => {
        const i = this.scroll + j, y = hy + 62 + j * ROW_H;
        if (i % 2 === 0) { ctx.fillStyle = 'rgba(90,58,28,0.07)'; ctx.fillRect(c.x + 4, y - ROW_H / 2 + 4, w - 8, ROW_H - 8); }
        this.rankCell(ctx, i, c.x + 44, y);
        if (e.heroId) heroHead(ctx, e.heroId, c.x + 110, y, 20, { ring: '#7a5a3a' });
        ink(ctx, e.name, c.x + 145, y + 1, 26, { align: 'left', maxWidth: 330, color: INK });
        text(ctx, c.val(e), c.x + w - 20, y + 1, { size: 28, color: c.col, sw: 0, align: 'right' });
      });
    }
    this.scrollInfo(ctx, Math.max((lw.sun || []).length, (lw.wins || []).length));
  }
  /** WORLD BOSS tab (docs/design/world_boss.md §4.1, mock_d_leaderboard.png). */
  renderWboss(ctx, d) {
    const t = this.t, P = this.cp || this.ptr;
    this.rects.wbScopes = WB_SCOPES.map((s, i) => {
      const r = { x: SHEET.x + 50 + i * 190, y: SHEET.y + 16, w: 178, h: 40 }, on = i === this.wbScope;
      ctx.fillStyle = on ? '#8a2a1c' : 'rgba(90,58,28,0.15)'; roundRect(ctx, r.x, r.y, r.w, r.h, 18); ctx.fill();
      text(ctx, s.label, r.x + r.w / 2, r.y + 21, { size: 20, color: on ? '#fff6e0' : '#7a5a3a', sw: on ? 3 : 0, stroke: '#2a0a06' });
      return r;
    });
    const lb = this.rects.wbLobby = { x: SHEET.x + SHEET.w - 330, y: SHEET.y + 14, w: 280, h: 44 };
    ctx.fillStyle = P.in(lb) ? '#3aa457' : '#2e9447'; roundRect(ctx, lb.x, lb.y, lb.w, lb.h, 16); ctx.fill();
    text(ctx, 'Y  World Boss lobby', lb.x + lb.w / 2, lb.y + 23, { size: 21, color: '#fff', stroke: '#0a2010', sw: 3 });
    const bossNm = (id) => tr((BOSSES[id] && BOSSES[id].name) || id || '');
    const scope = WB_SCOPES[this.wbScope].id, hy = SHEET.y + 98;
    if (scope === 'kills') {
      this.header(ctx, [['When', SHEET.x + 60], ['Beast', SHEET.x + 300], ['Level', SHEET.x + 820], ['Last hit (Beastbane)', SHEET.x + 960], ['Hunters', SHEET.x + 1380, 'right']], hy);
      const rows = (d.kills || []).map((k) => Object.assign({ bossId: d.bossId }, k)).concat(...(d.past || []).map((p) => (p.kills || []).map((k) => Object.assign({ bossId: p.bossId }, k)))).sort((a, b) => b.at - a.at);
      if (!rows.length) { this.empty(ctx, 'No server kills yet', 'Hunt together: when the server HP hits 0 the beast is slain.'); return; }
      rows.slice(this.scroll, this.scroll + ROWS).forEach((k, j) => {
        const y = hy + 62 + j * ROW_H;
        this.rowBg(ctx, y, false, j);
        text(ctx, fmtDate(k.at), SHEET.x + 60, y + 1, { size: 22, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'left' });
        ink(ctx, bossNm(k.bossId), SHEET.x + 300, y + 1, 26, { align: 'left', maxWidth: 500 });
        text(ctx, `Lv ${k.level}`, SHEET.x + 820, y + 1, { size: 26, color: '#8a2a1c', sw: 0, align: 'left' });
        ink(ctx, k.name || '-', SHEET.x + 960, y + 1, 26, { align: 'left', maxWidth: 300, color: '#7a2a10' });
        text(ctx, String(k.hitters || 0), SHEET.x + 1380, y + 1, { size: 26, color: '#3a2412', sw: 0, align: 'right' });
      });
      this.scrollInfo(ctx, rows.length);
      return;
    }
    const list = scope === 'last' ? ((d.last && d.last.top) || []) : (d.rows || []);
    if (scope === 'last' && d.last) ink(ctx, `${bossNm(d.last.bossId)}  ·  reached Lv ${d.last.level}`, SHEET.x + 640, SHEET.y + 38, 22, { align: 'left', color: INK_SOFT });
    if (d.bossId && assets.has('bosses/' + d.bossId + '_0')) {   // the week's beast peeking over the sheet, in its element glow
      glow(ctx, SHEET.x + SHEET.w - 120, SHEET.y + SHEET.h - 90, 160, elementOf(d.bossId).col, 0.25);
      ctx.save(); ctx.globalAlpha *= 0.9; drawSprite(ctx, 'bosses/' + d.bossId + '_0', SHEET.x + SHEET.w - 120, SHEET.y + SHEET.h - 30, { h: 190 }); ctx.restore();
    }
    if (scope === 'week' && d.bossId) ink(ctx, `${bossNm(d.bossId)}  ·  Lv ${d.level}`, SHEET.x + 640, SHEET.y + 38, 22, { align: 'left', color: INK_SOFT, maxWidth: 420 });
    const X = { rank: SHEET.x + 90, head: SHEET.x + 170, name: SHEET.x + 220, team: SHEET.x + 560, hunts: SHEET.x + 820, best: SHEET.x + 1010, total: SHEET.x + 1230, share: SHEET.x + 1380 };
    this.header(ctx, [['Rank', X.rank, 'center'], ['Hunter', X.name], ['Team', X.team], ['Hunts', X.hunts, 'center'], ['Best', X.best, 'right'], ['Total', X.total, 'right'], ['Share', X.share, 'right']], hy);
    if (!list.length) { this.empty(ctx, scope === 'last' ? 'No finished week yet' : 'No hunters yet this week', scope === 'last' ? 'The beast changes every Sunday 12:00.' : 'Press Y to open the World Boss lobby and hunt!'); return; }
    const fmt = (n) => Math.round(+n || 0).toLocaleString('en-US');
    list.slice(this.scroll, this.scroll + ROWS).forEach((e, j) => {
      const i = this.scroll + j, y = hy + 62 + j * ROW_H;
      const rk = easeOutBack(clamp((t - this.tabT - j * 0.04) / 0.3, 0, 1));
      ctx.save(); ctx.translate((1 - rk) * 40, 0); ctx.globalAlpha *= Math.min(1, rk * 1.5);
      this.rowBg(ctx, y, e.me, i);
      if (i < 3) medal(ctx, X.rank, y + 4, i + 1, 17); else this.rankCell(ctx, i, X.rank, y);
      const heads = e.heads || [];
      if (heads[0]) heroHead(ctx, heads[0], X.head, y, 22, { ring: e.me ? '#c27a1c' : '#7a5a3a' });
      ink(ctx, e.name, X.name, y + 1, 27, { align: 'left', maxWidth: 300, color: e.me ? '#7a2a10' : INK });
      if (e.me) text(ctx, 'YOU', X.name + Math.min(290, measureName(ctx, e.name)) + 30, y, { size: 16, color: '#fffbe6', sw: 4, stroke: '#7a2a10' });
      if (e.lastHits) { ctx.fillStyle = '#8a2a1c'; roundRect(ctx, X.team - 120, y - 13, 104, 26, 12); ctx.fill(); text(ctx, `Beastbane${e.lastHits > 1 ? ' x' + e.lastHits : ''}`, X.team - 68, y + 1, { size: 13, color: '#ffe0b0', sw: 0, maxWidth: 98 }); }
      heads.slice(1, 4).forEach((h, k) => heroHead(ctx, h, X.team + 20 + k * 40, y, 15, { ring: '#7a5a3a' }));
      text(ctx, String(e.hunts || 0), X.hunts, y + 1, { size: 26, color: '#3a2412', sw: 0 });
      text(ctx, fmt(e.best), X.best, y + 1, { size: 26, color: '#3a2412', sw: 0, align: 'right' });
      text(ctx, fmt(e.total != null ? e.total : e.score), X.total, y + 1, { size: 28, color: i === 0 ? '#b07a0a' : '#8a2a1c', sw: 0, align: 'right' });
      text(ctx, e.share != null ? `${e.share}%` : '', X.share, y + 1, { size: 22, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
      ctx.restore();
    });
    if (d.me && !list.some((e) => e.me)) text(ctx, `You: #${d.me.rank}  ·  ${fmt(d.me.total)} damage  ·  ${d.me.hunts} hunts`, SHEET.x + 50, SHEET.y + SHEET.h - 26, { size: 22, font: 'body', weight: 800, color: '#7a2a10', sw: 0, align: 'left' });
    this.scrollInfo(ctx, list.length);
  }
  scrollInfo(ctx, n, per = ROWS) {
    if (n <= per) return;
    text(ctx, `${this.scroll + 1}-${Math.min(n, this.scroll + per)} of ${n}`, SHEET.x + SHEET.w - 50, SHEET.y + SHEET.h - 26, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
  }
}

function measureName(ctx, s) { ctx.font = '800 28px "Alegreya", "Kanit", Georgia, serif'; const m = ctx.measureText(String(s)); return (m && m.width) || String(s).length * 14; }
