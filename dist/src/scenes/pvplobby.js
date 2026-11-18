// PVP ARENA v2 (opened from the camp CAMPFIRE): live matchmaking against other players / the queued bot
// (server/online.mjs, server/bots.mjs), fights where each player steers their own lead hero (game/pvp.js, user 2026-10-20),
// replays, history, Attacked By.
//   Header: arena banner, week timer, replay slots (Battle Pass Premium: 5, else 1).
//   Left:   player card (rank emblem by Star Score tier, Star Score, rank, week W/L, shield) + PVP team (Team Setup).
//   Centre: RANK / HARDCORE, the big SEARCH button, players searching, ARENA FEED.
//   Right:  tabs TOP 30 | HISTORY | ATTACKED BY | REPLAYS (Replay / Revenge / Watch on the rows).
//   Modals: searching popup (timer, Cancel), VS splash (both teams) -> the fight, result, rules, team setup,
//           hardcore confirmation.
// Keys: 1/2 mode, F / Enter search, T team, Q/E or Tab or LB/RB tabs, Up/Down rows, R revenge, W watch replay,
// L leaderboard, H rules, Esc back / cancel. Mouse on everything; pad: D-pad, A search, B back, LB/RB tabs, X revenge, Y replay.
// params {result (game/pvp.js pvp record after a fight), tab, back}
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, glow, vignette, roundRect } from '../core/render.js';
import { clamp, easeOutBack } from '../core/math.js';
import { L } from '../core/i18n.js';
import { HEROES } from '../data/heroes.js';
import { activeProfile, heroList, heroUnlocked } from '../game/profile.js';
import { isAway } from '../game/expedition.js';   // away heroes: shown greyed, not pickable
import {
  online, refreshMe, uploadTeam, fetchBoard, applyPenalties, ackNotices, errText, pvpTeam, pvpSummons, pvpSlots, setPvpTeam, stakeOf, fmtUntil,
  searchStart, searchPoll, searchCancel, revenge, fetchHistory, fetchReplays, fetchReplay, pvpAvailable,
} from '../game/online.js';
import { launchArena, liveSpec, replaySpec } from '../game/pvp.js';
import { tickAt, atNextMs, AT_MAX } from '../game/atpower.js';   // ATpower: 1 per match (charged when the server creates it)
import { atBar } from './hub_ui.js';
import { screenBg, chunky, cream, hintRow, anyTok, Pointer, Motes } from './screens_ui.js';
import { heroHead } from './hub_ui.js';
import { playerTag } from '../core/ui.js';
import { padlock, LOCK_COL } from './lobby.js';   // the LOADOUTS party-cap lock look (Team Setup locked slots)
import { MAX_PARTY } from '../data/config.js';
import { pill, shieldBadge, sunIcon, itemChip, statusDot, botTag, SUN_COL, SHIELD_COL, STATUS_COL, STATUS_LABEL,
  pvpIcon, iconButton, rankEmblem, tierOf, framePanel, resultStamp } from './online_ui.js';

const LEFT = { x: 36, y: 182, w: 520, h: 770 }, MID = { x: 584, y: 182, w: 600, h: 770 }, RIGHT = { x: 1212, y: 182, w: 672, h: 770 };
// HARDCORE OFF (user 2026-11-01: "pvp ปิดโหมต hardcore ไปก่อน ให้ปุ่มกดไม่ได้"): the button is drawn greyed out and cannot be picked.
export const HARDCORE_OFF = true;
const MODES = [
  { id: 'rank', label: 'RANK', col: '#e0a020', en: 'Win: take HALF of the loser\'s Star Score.', th: 'ชนะ: ได้ Star Score ครึ่งหนึ่งของฝ่ายแพ้' },
  { id: 'hardcore', label: 'HARDCORE', col: '#d0402c', en: 'Star Score stays. The loser drops 1-2 bag stacks to the winner.', th: 'Star Score ไม่เปลี่ยน ผู้แพ้ทำของในกระเป๋าหล่น 1-2 กองให้ผู้ชนะ' },
];
const TABS = [{ id: 'top', label: 'TOP 30', icon: 'top' }, { id: 'history', label: 'HISTORY', icon: 'history' }, { id: 'attacked', label: 'ATTACKED BY', icon: 'defense' },
  { id: 'replays', label: 'REPLAYS', icon: 'replay' }];
const ROW = { top: 52, history: 104, attacked: 104, replays: 104 };
const POLL_MS = 1500, VS_TIME = 3.4;
const RULES = [
  ['SEARCH puts you in the matchmaking queue. Another player who searches joins your room.', 'กด SEARCH เพื่อเข้าคิว ผู้เล่นอื่นที่ค้นหาจะเข้าห้องเดียวกับคุณ'],
  ['You control your lead hero (the first of your team) yourself; your other heroes fight on their own with their saved builds.', 'คุณบังคับฮีโร่ตัวหลัก (ตัวแรกของทีม) ด้วยตัวเอง ฮีโร่ที่เหลือต่อสู้เองด้วยค่าที่บันทึกไว้'],
  ['Team size follows your lead hero, like Loadouts: 3 heroes + 1 per LDS (max 8). Summon slots come only from +1 Summon items (Summon pets).', 'ขนาดทีมตามฮีโร่ตัวหลักเหมือน Loadouts: ฮีโร่ 3 ตัว + 1 ต่อ LDS 1 (สูงสุด 8) ช่องซัมมอนได้จากไอเทม +1 Summon (สัตว์เลี้ยงซัมมอน) เท่านั้น'],
  ['RANK: the winner takes half of the loser\'s Star Score. A player with 1 Star Score has nothing to take.', 'RANK: ผู้ชนะได้ Star Score ครึ่งหนึ่งของผู้แพ้ ผู้ที่มี 1 แต้มจะไม่เสียอะไร'],
  ['HARDCORE: Star Score stays; the loser drops 1-2 bag stacks. Gear, Star Tokens and Gold Tokens are always safe.', 'HARDCORE: Star Score ไม่เปลี่ยน ผู้แพ้ทำของหล่น 1-2 กอง อุปกรณ์ Star Token และ Gold Token ปลอดภัยเสมอ'],
  ['Leaving a fight counts as a loss. If your opponent leaves, you win.', 'ออกจากการต่อสู้กลางคันนับว่าแพ้ ถ้าคู่ต่อสู้ออกไป คุณชนะ'],
  ['While you are away, other players may attack your defense team. Check ATTACKED BY and take REVENGE.', 'ระหว่างที่คุณไม่อยู่ ผู้เล่นคนอื่นอาจโจมตีทีมป้องกันของคุณ ดูได้ที่ ATTACKED BY แล้วกด REVENGE'],
  ['Replays: Battle Pass Premium keeps your last 5, everyone else the latest 1.', 'รีเพลย์: Battle Pass Premium เก็บได้ 5 รายการล่าสุด ผู้เล่นทั่วไปเก็บได้ 1 รายการ'],
  ['Weekly reset: Saturday 21:00 - top 30 get rewards by mail, everyone back to 1000.', 'รีเซ็ตทุกสัปดาห์: วันเสาร์ 21:00 - 30 อันดับแรกได้รางวัลทางจดหมาย ทุกคนกลับไปที่ 1000'],
];

const ago = (ms) => { const m = Math.floor(Math.max(0, ms) / 60000); return m < 1 ? 'now' : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`; };
const KIND = { live: 'Match', bot: 'Match', revenge: 'Revenge', raid: 'Raid' };
const when = (ts) => { const d = new Date(ts || 0), p2 = (n) => String(n).padStart(2, '0'); return `${d.getDate()}/${d.getMonth() + 1} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };

export default class PvpLobbyScene {
  constructor(game) {
    this.game = game; this.t = 0; this.ptr = new Pointer(); this.motes = new Motes(36, { colors: ['#ffb060', '#ff7a3a', '#ffd890'], size: 0.9 });
    this.state = 'loading'; this.mode = 0; this.board = []; this.boardAt = 0; this.msg = ''; this.msgCol = '#ffb0a0';
    this.modal = null; this.rects = {}; this.busy = false; this.tab = 0; this.sel = 0; this.scroll = 0;
    this.hist = null; this.notices = null; this.replays = null; this.feed = []; this.padPrev = {};
  }
  enter(params = {}) {
    this.params = params;
    this.back = params.back || 'hub';
    this.game.audio.music && this.game.audio.music('calm');
    this.game.audio.sfx('ui_card');
    const ti = TABS.findIndex((x) => x.id === params.tab);
    if (ti >= 0) this.tab = ti;
    if (params.result) { this.result = params.result; this.modal = 'result'; this.modalT = 0; if (params.result.mode === 'hardcore' && !HARDCORE_OFF) this.mode = 1; }
    if (params.mode === 'hardcore' && !HARDCORE_OFF) this.mode = 1;
    this.load();
  }
  exit() { this.dead = true; if (this.modal === 'search') searchCancel(); }
  note(m, col = '#ffb0a0') { this.msg = m; this.msgCol = col; this.msgT = this.t; }
  async load() {
    this.state = 'loading';
    const r = await refreshMe(this.game);
    if (this.dead) return;
    if (r.offline) { this.state = 'offline'; return; }
    if (!online.user) { this.state = 'login'; return; }
    this.state = 'ready';
    const pr = activeProfile(this.game);
    if (pr) await uploadTeam(this.game);   // your defense team + Battle Pass status (replay slots)
    if (online.pvp && online.pvp.penalties && online.pvp.penalties.length) {
      const lost = await applyPenalties(this.game);
      if (lost.length && !this.dead) this.note(`Hardcore: you lost ${lost.length} item(s) while you were away.`, '#ff9a8a');
    }
    this.refreshBoard(); this.loadLists();
    if (online.pvp && online.pvp.searching) this.openSearch(online.pvp.searching === 'hardcore' ? 1 : 0, true);
    try {   // weekly rewards / hardcore spoils -> the camp Mailbox (game/mail.js merges server letters by id)
      const mail = await import('../game/mail.js');
      const got = mail.fetchServerMail ? await mail.fetchServerMail(this.game) : null;
      if (got && got.added && !this.dead) this.note(`${got.added} new letter(s) in your Mailbox!`, '#9dff8a');
    } catch (e) { /* mailbox not installed */ }
  }
  async refreshBoard() {
    const r = await fetchBoard('sun');
    if (this.dead) return;
    if (r.ok) { this.board = r.data.rows || []; this.boardAt = Date.now(); this.feed = r.data.feed || []; this.searching = r.data.searching || 0; this.boardOffset = (r.data.serverTime || Date.now()) - Date.now(); }
  }
  async loadLists() {
    const [h, rp] = await Promise.all([fetchHistory(), fetchReplays()]);
    if (this.dead) return;
    if (h.ok) { this.hist = h.data.history || []; this.notices = h.data.notices || []; }
    if (rp.ok) { this.replays = rp.data.replays || []; this.repLimit = rp.data.limit; this.repBp = rp.data.bp; }
    this.listsAt = Date.now();
  }
  setTab(i) {
    i = (i + TABS.length) % TABS.length;
    if (i === this.tab) return;
    this.tab = i; this.sel = 0; this.scroll = 0; this.game.audio.sfx('ui_card');
    if (TABS[i].id === 'attacked' && online.pvp && online.pvp.unseen) ackNotices();
    this.loadLists();
  }
  rows() {
    const id = TABS[this.tab].id;
    return id === 'top' ? this.board : id === 'history' ? this.hist || [] : id === 'attacked' ? this.notices || [] : this.replays || [];
  }

  // ------------------------------------------------------------------ matchmaking
  /** 0 ATpower: the block popup (time to the next point) instead of a search. -> blocked */
  atBlocked() {
    const pr = activeProfile(this.game);
    if (!pr || tickAt(pr).cur >= 1) return false;
    this.modal = 'noat'; this.modalT = 0; this.game.audio.sfx('ui_back');
    return true;
  }
  async search() {
    const pr = activeProfile(this.game);
    if (!pr || this.busy || this.modal) return;
    if (this.atBlocked()) return;
    if (HARDCORE_OFF && MODES[this.mode].id === 'hardcore') { this.mode = 0; this.note(L('Hardcore is closed for now.', 'โหมด Hardcore ปิดชั่วคราว')); return; }
    if (MODES[this.mode].id === 'hardcore') {
      if (!stakeOf(pr).length) { this.note('Hardcore needs at least 1 consumable or material in your bag.'); return; }
      this.modal = 'confirm'; this.modalT = 0; this.game.audio.sfx('ui_card'); return;
    }
    this.openSearch(this.mode);
  }
  async openSearch(modeIdx, resume = false) {
    this.busy = true;
    if (!resume) { const up = await uploadTeam(this.game); if (!up.ok) { this.busy = false; this.note(errText(up)); return; } }
    const pr = activeProfile(this.game);
    const r = resume ? await searchPoll() : await searchStart(MODES[modeIdx].id, pr ? tickAt(pr).cur : 0);
    this.busy = false;
    if (this.dead) return;
    if (!r.ok) { if (r.data && r.data.code === 'noat') { this.modal = 'noat'; this.modalT = 0; return; } this.note(errText(r)); return; }
    this.mode = modeIdx;
    if (r.data.status === 'matched') { this.toVs(r.data); return; }
    if (r.data.status !== 'waiting') return;
    this.modal = 'search'; this.modalT = 0; this.searchInfo = r.data; this.searchAt = Date.now() - (r.data.elapsed || 0); this.pollAt = Date.now();
    this.game.audio.sfx('ui_confirm');
  }
  async pollSearch() {
    if (this._polling) return;
    this._polling = true;
    const r = await searchPoll();
    this._polling = false;
    if (this.dead || this.modal !== 'search') return;
    if (r.ok && r.data.status === 'matched') { this.toVs(r.data); return; }
    if (r.ok && r.data.status === 'waiting') this.searchInfo = r.data;
    else if (r.ok && r.data.status === 'idle') { this.modal = null; this.note('Search ended - press SEARCH to try again.'); }
    else if (!r.ok) { this.modal = null; this.note(errText(r)); }
  }
  async cancelSearch() {
    this.modal = null; this.game.audio.sfx('ui_back');
    const r = await searchCancel();
    if (!this.dead && r.ok && r.data.status === 'matched') this.toVs(r.data);   // someone joined just before the cancel
  }
  toVs(payload) {
    this.vs = payload; this.modal = 'vs'; this.modalT = 0;
    refreshMe(this.game).catch(() => {});   // the match was created: pay its ATpower charge now
    this.game.audio.sfx('level_up', { vol: 0.6 });
  }
  launch() {
    if (!this.vs) return;
    const ok = launchArena(this.game, liveSpec(this.vs), { back: { back: this.back, tab: 'history' } });
    if (!ok) { this.modal = null; this.note('Could not start the battle.'); }
  }
  async doRevenge(e) {
    if (this.busy || !e) return;
    if (this.atBlocked()) return;
    const target = e.byId || (e.opp && e.opp.id);
    this.busy = true; this.note('Looking for ' + (e.by || (e.opp && e.opp.name) || target) + '...', '#e8dcc0');
    const up = await uploadTeam(this.game);
    const pr = activeProfile(this.game);
    const r = up.ok ? await revenge(target, e.id, e.mode, pr ? tickAt(pr).cur : 0) : up;
    this.busy = false;
    if (this.dead) return;
    if (!r.ok) { if (r.data && r.data.code === 'noat') { this.modal = 'noat'; this.modalT = 0; return; } this.note(errText(r)); this.loadLists(); return; }
    this.msg = ''; e.revenged = true;
    this.toVs(r.data);
  }
  async watch(id) {
    if (this.busy || !id) return;
    this.busy = true;
    const r = await fetchReplay(id);
    this.busy = false;
    if (this.dead) return;
    if (!r.ok) { this.note(errText(r)); return; }
    launchArena(this.game, replaySpec(r.data.replay, r.data.side), { back: { back: this.back, tab: TABS[this.tab].id } });
  }
  // TEAM SETUP (user 2026-10-20: "ถ้าอีกฝ่าย lds เยอะก็ลงไป 8 ตัวรวมซัมม่อนอีก ให้เค้าเลือกได้ให้หมด"): hero slots = the lead's
  // LOADOUTS cap (partyBase + LDS, max 8; the rest locked "Needs LDS n"), summon slots = the lead's summonSlots. A hero
  // tile goes into the active row (click a hero / summon slot, or S, to switch rows); owned heroes only, each once.
  openTeam() {
    const pr = activeProfile(this.game); if (!pr) return;
    // MYTEAM (user 2026-10-24): the army page sets the PvP team now (scenes/army.js -> profile.army -> online.pvpTeam)
    this.game.audio.sfx('ui_card'); this.game.goto('army', { mode: 'edit', back: 'pvplobby', backParams: { back: this.back, tab: TABS[this.tab] && TABS[this.tab].id } });
    if (this.game) return;   // the old TEAM SETUP modal below stays for reference
    this.modal = 'team'; this.modalT = 0; this.teamSel = pvpTeam(pr); this.sumSel = pvpSummons(pr, this.teamSel); this.teamRow = 'heroes';
    this.game.audio.sfx('ui_card');
  }
  /** Slots of the lead picked right now + how many owned heroes can fill them. */
  teamCaps(pr) {
    const sl = pvpSlots(pr, this.teamSel[0] || null);
    const owned = heroList().filter((id) => pvpAvailable(pr, id)).length;   // owned + at the camp
    return Object.assign(sl, { needH: Math.min(sl.heroes, owned), needS: Math.min(sl.summons, Math.max(0, owned - Math.min(sl.heroes, owned))) });
  }
  /** Tile click: remove a picked hero, else add it to the active row (full row: replaces its last pick). */
  pickTeamHero(pr, id) {
    const g = this.game, iH = this.teamSel.indexOf(id), iS = this.sumSel.indexOf(id);
    if (iH < 0 && iS < 0 && !pvpAvailable(pr, id)) {   // out on an Expedition (or not owned): cannot join the team
      g.audio.sfx('ui_back', { vol: 0.6 }); this.toastAway = { at: this.t, id }; return;
    }
    if (iH >= 0) { this.teamSel.splice(iH, 1); g.audio.sfx('ui_back'); }
    else if (iS >= 0) { this.sumSel.splice(iS, 1); g.audio.sfx('ui_back'); }
    else {
      const cap = this.teamCaps(pr), row = this.teamRow === 'summons' && cap.summons > 0 ? this.sumSel : this.teamSel, max = row === this.sumSel ? cap.summons : cap.heroes;
      if (row.length < max) row.push(id); else row[max - 1] = id;
      g.audio.sfx('ui_confirm');
    }
    this.fitTeam(pr);
  }
  /** A new lead changes the slots: extra picks past the caps drop off (summons never repeat a team hero). */
  fitTeam(pr) {
    const cap = this.teamCaps(pr);
    if (this.teamSel.length > cap.heroes) this.teamSel.length = cap.heroes;
    this.sumSel = this.sumSel.filter((id) => !this.teamSel.includes(id)).slice(0, cap.summons);
    if (!cap.summons) this.teamRow = 'heroes';
  }
  async saveTeam() {
    const pr = activeProfile(this.game);
    const cap = this.teamCaps(pr);
    if (this.teamSel.length < cap.needH) { this.note(L(`Pick ${cap.needH} heroes.`, `เลือกฮีโร่ ${cap.needH} ตัว`)); return; }
    if (this.sumSel.length < cap.needS) { this.note(L(`Pick ${cap.needS} summons.`, `เลือกซัมม่อน ${cap.needS} ตัว`)); return; }
    setPvpTeam(this.game, pr, this.teamSel, this.sumSel);
    this.modal = null; this.game.audio.sfx('ui_confirm');
    if (online.user) { const r = await uploadTeam(this.game); if (!this.dead) this.note(r.ok ? L('Team saved - this is also your defense team.', 'บันทึกทีมแล้ว - ทีมนี้เป็นทีมป้องกันของคุณด้วย') : errText(r), r.ok ? '#9dff8a' : '#ffb0a0'); }
  }

  // ------------------------------------------------------------------ input
  update(dt) {
    const g = this.game;
    this.t += dt; this.motes.update(dt);
    if (this.modal) this.modalT = (this.modalT || 0) + dt;
    if (this.state === 'ready' && Date.now() - this.boardAt > 12000 && !this._boardBusy) { this._boardBusy = true; this.refreshBoard().then(() => { this._boardBusy = false; }); }
    if (this.state === 'ready' && this.listsAt && Date.now() - this.listsAt > 30000) this.loadLists();
    if (this.modal === 'search' && Date.now() - this.pollAt > POLL_MS) { this.pollAt = Date.now(); this.pollSearch(); }
    if (this.modal === 'vs' && this.modalT >= VS_TIME) { this.modal = null; this.launch(); return; }
    const p = this.ptr.update(), m = input.menuAny(), R = this.rects;
    const pad = this.padTabs();
    if (this.t < 0.2) return;
    if (this.modal) return this.updateModal(p, m);
    const hit = (r) => r && p.click && p.in(r);
    if (hit(R.back) || m.back || m.start) { g.audio.sfx('ui_back'); g.goto(this.back, { from: 'pvplobby', spot: 'fire' }); return; }
    if (hit(R.board) || input.pressedKey('KeyL')) { g.audio.sfx('ui_confirm'); g.goto('leaderboard', { back: 'pvplobby', tab: 'sun' }); return; }
    if (hit(R.rules) || input.pressedKey('KeyH')) { this.modal = 'rules'; this.modalT = 0; g.audio.sfx('ui_card'); return; }
    if (this.state === 'login' || this.state === 'offline') {
      if (hit(R.login) || m.confirm) {
        if (this.state === 'offline') { g.audio.sfx('ui_confirm'); this.load(); return; }
        g.audio.sfx('ui_confirm'); g.goto('account', { back: 'pvplobby', next: 'pvplobby', tab: 'login' }); return;
      }
      return;
    }
    if (this.state !== 'ready') return;
    if (hit(R.account)) { g.audio.sfx('ui_confirm'); g.goto('account', { back: 'pvplobby', next: 'pvplobby' }); return; }
    (R.modes || []).forEach((r, i) => { if (hit(r) && this.mode !== i) { if (HARDCORE_OFF && MODES[i].id === 'hardcore') { this.note(L('Hardcore is closed for now.', 'โหมด Hardcore ปิดชั่วคราว')); return; } this.mode = i; g.audio.sfx('ui_card'); } });
    if (input.pressedKey('Digit1')) this.mode = 0;
    if (input.pressedKey('Digit2') && !HARDCORE_OFF) this.mode = 1;
    if (hit(R.search) || input.pressedKey('KeyF') || (m.confirm && !p.click)) { this.search(); return; }
    if (hit(R.team) || input.pressedKey('KeyT')) { this.openTeam(); return; }
    (R.tabs || []).forEach((r, i) => { if (hit(r)) this.setTab(i); });
    if (input.pressedKey('KeyE') || input.pressedKey('Tab') || pad.rb) this.setTab(this.tab + 1);
    if (input.pressedKey('KeyQ') || pad.lb) this.setTab(this.tab - 1);
    for (const b of R.rowBtns || []) if (hit(b.r)) { g.audio.sfx('ui_confirm'); if (b.act === 'revenge') this.doRevenge(b.e); else this.watch(b.id); return; }
    if (R.up && hit(R.up)) this.scroll = Math.max(0, this.scroll - 1);
    if (R.down && hit(R.down)) this.scroll++;
    const rows = this.rows(), n = rows.length;
    if (n) {
      if (m.down) { this.sel = Math.min(n - 1, this.sel + 1); g.audio.sfx('ui_move', { vol: 0.5 }); }
      if (m.up) { this.sel = Math.max(0, this.sel - 1); g.audio.sfx('ui_move', { vol: 0.5 }); }
      const per = this.perPage();
      if (this.sel < this.scroll) this.scroll = this.sel;
      if (this.sel >= this.scroll + per) this.scroll = this.sel - per + 1;
      const e = rows[this.sel];
      if (e && (input.pressedKey('KeyR') || pad.x) && this.canRevenge(e)) this.doRevenge(e);
      if (e && (input.pressedKey('KeyW') || pad.y)) { const id = TABS[this.tab].id === 'replays' ? e.id : e.replay; if (id) this.watch(id); }
    }
    this.scroll = clamp(this.scroll, 0, Math.max(0, n - this.perPage()));
  }
  padTabs() {
    const out = { lb: false, rb: false, x: false, y: false };   // pad LB / RB tabs, X revenge, Y replay
    for (let i = 0; i < 4; i++) {
      const gp = input.pads && input.pads[i];
      if (!gp) continue;
      const b = (k) => { const bt = gp.buttons && gp.buttons[k]; return !!(bt && (bt.pressed || bt.value > 0.5)); };
      const prev = this.padPrev[i] || {}, cur = { lb: b(4), rb: b(5), x: b(2), y: b(3) };
      for (const k of ['lb', 'rb', 'x', 'y']) if (cur[k] && !prev[k]) out[k] = true;
      this.padPrev[i] = cur;
    }
    return out;
  }
  perPage() { const id = TABS[this.tab].id; return Math.floor((RIGHT.h - 150) / ROW[id]); }
  canRevenge(e) {
    if (!e || e.revenged || e.result !== 'lose') return false;
    return !!(e.byId || (e.opp && e.opp.id));
  }
  updateModal(p, m) {
    const g = this.game, R = this.rects, hit = (r) => r && p.click && p.in(r);
    if (this.modalT < 0.25) return;
    if (this.modal === 'search') { if (hit(R.cancel) || m.back || input.pressedKey('Escape')) this.cancelSearch(); return; }
    if (this.modal === 'vs') { if (this.modalT > 1.2 && (m.confirm || hit(R.go))) { this.modal = null; this.launch(); } return; }
    if (this.modal === 'result') {
      if (hit(R.watchRes) || (input.pressedKey('KeyW') && R.watchRes)) { const id = this.result && this.result.outcome && this.result.outcome.replayId; this.modal = null; this.result = null; this.watch(id); return; }
      if (hit(R.ok) || m.confirm || m.back) { g.audio.sfx('ui_confirm'); this.modal = null; this.result = null; this.refreshBoard(); this.loadLists(); refreshMe(g); }
      return;
    }
    if (this.modal === 'rules') { if (hit(R.ok) || m.confirm || m.back) { g.audio.sfx('ui_back'); this.modal = null; } return; }
    if (this.modal === 'noat') { if (hit(R.ok) || m.confirm || m.back) { g.audio.sfx('ui_back'); this.modal = null; } return; }
    if (this.modal === 'confirm') {
      if (hit(R.cancel) || m.back) { g.audio.sfx('ui_back'); this.modal = null; return; }
      if (hit(R.enter) || (m.confirm && !p.click)) { this.modal = null; this.openSearch(1); }
      return;
    }
    if (this.modal === 'team') {
      const pr = activeProfile(g);
      if (hit(R.cancel) || m.back) { g.audio.sfx('ui_back'); this.modal = null; return; }
      if (hit(R.save)) { this.saveTeam(); return; }
      for (const lk of R.locks || []) if (hit(lk.r)) { this.note(L(`Needs LDS ${lk.need} - raise LUK in the Heroes tent (each 1.00 LDS = +1 slot).`, `ต้องมี LDS ${lk.need} - เพิ่ม LUK ที่เต็นท์ฮีโร่ (LDS 1.00 = +1 ช่อง)`), '#ffe08a'); g.audio.sfx('ui_back'); return; }
      for (const r of R.heroSlots || []) if (hit(r)) { this.teamRow = 'heroes'; g.audio.sfx('ui_card'); return; }
      for (const r of R.sumSlots || []) if (hit(r)) { this.teamRow = 'summons'; g.audio.sfx('ui_card'); return; }
      if (input.pressedKey('KeyS') && this.teamCaps(pr).summons > 0) { this.teamRow = this.teamRow === 'summons' ? 'heroes' : 'summons'; g.audio.sfx('ui_card'); return; }
      for (const tl of R.tiles || []) if (hit(tl.r)) { this.pickTeamHero(pr, tl.id); return; }
    }
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t, g = this.game, pr = activeProfile(g);
    const bg = ['bg/arena_castle_1', 'bg/arena_camp_sakura_bright', 'bg/camp'].find((k) => assets.has(k)) || 'bg/camp';
    screenBg(ctx, bg, 0.62, { zoom: 1.08 + Math.sin(t * 0.1) * 0.01, tint: '#14060a' });
    glow(ctx, W / 2, H + 80, 1000, '#ff7a2a', 0.22);
    for (const [x, y] of [[90, 120], [W - 90, 120]]) glow(ctx, x, y + Math.sin(t * 7 + x) * 3, 140 + Math.sin(t * 9 + x) * 10, '#ffa040', 0.35);
    this.motes.render(ctx, 0.7);
    vignette(ctx, 0.55);
    this.rects = { rowBtns: [] };
    const k = easeOutBack(clamp(t / 0.4, 0, 1));
    ctx.save(); ctx.translate(0, (1 - k) * 60); ctx.globalAlpha = Math.min(1, t * 5);
    this.renderHeader(ctx);
    if (this.state === 'ready') { this.renderLeft(ctx, pr); this.renderMid(ctx, pr); this.renderRight(ctx); }
    else this.renderGate(ctx);
    ctx.restore();
    // bottom bar
    const P = this.ptr, y = 978;
    const bk = this.rects.back = { x: 36, y, w: 200, h: 66 }, bb = this.rects.board = { x: 252, y, w: 290, h: 66 }, ru = this.rects.rules = { x: 558, y, w: 210, h: 66 };
    iconButton(ctx, bk, 'Back', 'back', { hot: P.in(bk), color: '#5a3a5a', size: 28, keyTok: 'Esc' });
    iconButton(ctx, bb, 'Leaderboard', 'leaderboard', { hot: P.in(bb), color: '#8a5a1c', size: 28, keyTok: 'L' });
    iconButton(ctx, ru, 'Rules', 'rules', { hot: P.in(ru), color: '#3a6a5a', size: 28, keyTok: 'H' });
    if (this.state === 'ready') { const ac = this.rects.account = { x: 784, y, w: 230, h: 66 }; iconButton(ctx, ac, 'Account', 'account', { hot: P.in(ac), color: '#3a5a7a', size: 28 }); }
    if (this.msg && !this.modal) text(ctx, this.msg, MID.x + MID.w / 2, MID.y + MID.h - 26, { size: 22, font: 'body', weight: 800, color: this.msgCol, stroke: '#120806', sw: 5, maxWidth: MID.w - 30 });
    hintRow(ctx, this.state === 'ready' ? [[['F'], 'Search'], [['T'], 'Team'], [['Q', 'E'], 'Tabs'], [['R'], 'Revenge'], [['W'], 'Replay']] : [[[anyTok('confirm')], this.state === 'offline' ? 'Retry' : 'Log In'], [[anyTok('back')], 'Back']], { y: 1011, size: 21 });
    if (this.modal) this.renderModal(ctx, pr);
  }
  renderHeader(ctx) {
    const t = this.t, cx = W / 2;
    // banner: wooden plank with crossed swords
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; roundRect(ctx, cx - 380, 22, 760, 112, 22); ctx.fill();
    let g = '#6a3a16';
    try { g = ctx.createLinearGradient(0, 14, 0, 124); g.addColorStop(0, '#9a5a24'); g.addColorStop(1, '#4a260c'); } catch (e) { g = '#6a3a16'; }
    ctx.fillStyle = g; roundRect(ctx, cx - 380, 14, 760, 110, 22); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#e8b84a'; ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,230,160,0.35)'; roundRect(ctx, cx - 368, 24, 736, 90, 16); ctx.stroke();
    pvpIcon(ctx, 'vs', cx - 330, 68, 86); pvpIcon(ctx, 'vs', cx + 330, 68, 86);
    chunky(ctx, 'PVP ARENA', cx, 62, 64, { gradient: ['#fff3c8', '#ff9a3a'] });
    text(ctx, L('Search for a rival - you steer your lead hero, your team fights beside you.', 'ค้นหาคู่แข่ง - คุณบังคับฮีโร่ตัวหลัก ทีมของคุณสู้เคียงข้าง'), cx, 106, { size: 19, font: 'body', weight: 700, italic: true, color: '#f4e2c0', stroke: '#120806', sw: 4, maxWidth: 540 });
    ctx.restore();
    // week timer (left) + replay slots (right)
    const P = online.pvp || {};
    const nr = P.nextReset ? P.nextReset - (Date.now() + (online.serverOffset || 0)) : null;
    const chip = (x, y, w, key, label, sub, col) => {
      ctx.fillStyle = 'rgba(14,8,16,0.82)'; roundRect(ctx, x, y, w, 70, 16); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
      pvpIcon(ctx, key, x + 38, y + 35, 52);
      text(ctx, label, x + 74, y + 24, { size: 20, font: 'body', weight: 800, color: col, sw: 0, align: 'left', maxWidth: w - 84 });
      text(ctx, sub, x + 74, y + 50, { size: 22, font: 'display', color: '#fff3d8', stroke: '#140a10', sw: 4, align: 'left', maxWidth: w - 84 });
    };
    if (this.state === 'ready') {
      chip(36, 30, 360, 'timer', 'WEEK ENDS (SAT 21:00)', nr != null ? fmtUntil(nr) : '-', '#ffcf8a');
      const lim = this.repLimit || (P.replayLimit || 1);
      chip(W - 396, 30, 360, 'replay', P.bp ? 'REPLAY SLOTS · PREMIUM' : 'REPLAY SLOTS', `${(this.replays || []).length} / ${lim}`, P.bp ? '#e0b0ff' : '#9fd0ff');
    }
    void t;
  }
  renderGate(ctx) {
    const cx = W / 2, cy = 560, P = this.ptr;
    framePanel(ctx, cx - 520, cy - 260, 1040, 520, this.state === 'loading' ? 'CONNECTING' : this.state === 'offline' ? 'OFFLINE' : 'LOG IN', { icon: 'vs' });
    if (this.state === 'loading') { cream(ctx, 'Connecting to the arena...', cx, cy, 44); return; }
    const off = this.state === 'offline';
    shieldBadge(ctx, cx, cy - 140, 90, null);
    cream(ctx, off ? 'SERVER OFFLINE' : 'LOG IN TO FIGHT', cx, cy - 40, 56);
    text(ctx, off ? L('The game server cannot be reached. Adventures still work offline - PVP needs the server.', 'เชื่อมต่อเซิร์ฟเวอร์เกมไม่ได้ ผจญภัยแบบออฟไลน์ได้ตามปกติ - PVP ต้องใช้เซิร์ฟเวอร์')
      : L('PVP needs an online account (ID + password). Your adventurer gets linked to it.', 'PVP ต้องใช้บัญชีออนไลน์ (ID + รหัสผ่าน) นักผจญภัยของคุณจะผูกกับบัญชีนั้น'),
    cx, cy + 30, { size: 26, font: 'body', weight: 700, color: '#f4e6d0', stroke: '#120806', sw: 4, maxWidth: 940 });
    const r = this.rects.login = { x: cx - 230, y: cy + 110, w: 460, h: 90 };
    iconButton(ctx, r, off ? 'Retry' : 'Log In / Register', off ? 'search' : 'account', { hot: P.in(r), color: off ? '#7a4a1c' : '#2e9447' });
  }
  renderLeft(ctx, pr) {
    const B = LEFT, P = online.pvp || {}, x = B.x + 28, t = this.t;
    framePanel(ctx, B.x, B.y, B.w, 440, 'MY ARENA RANK', { icon: 'top' });
    text(ctx, online.user.id, x, B.y + 50, { size: 34, font: 'display', color: '#fff3c4', stroke: '#140a10', sw: 6, align: 'left', maxWidth: 300 });
    if (pr) text(ctx, `Adventurer: ${pr.name}`, x, B.y + 84, { size: 19, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, align: 'left', maxWidth: 300 });
    if (online.user.code) text(ctx, `Code: ${online.user.code}`, x, B.y + 116, { size: 22, font: 'display', color: '#d8b0ff', stroke: '#140a10', sw: 4, align: 'left' });
    const tr = rankEmblem(ctx, P.score, B.x + B.w - 92, B.y + 92, 118, t);
    text(ctx, tr.name.toUpperCase(), B.x + B.w - 92, B.y + 164, { size: 22, font: 'display', color: tr.col, stroke: '#140a10', sw: 5 });
    // Star Score plate
    ctx.fillStyle = 'rgba(255,178,46,0.12)'; roundRect(ctx, B.x + 20, B.y + 190, B.w - 40, 124, 18); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,178,46,0.55)'; ctx.stroke();
    sunIcon(ctx, x + 36, B.y + 252, 26);
    text(ctx, 'STAR SCORE', x + 82, B.y + 222, { size: 20, font: 'body', weight: 800, color: '#ffd890', sw: 0, align: 'left' });
    text(ctx, String(P.score != null ? P.score : '-'), x + 82, B.y + 272, { size: 60, font: 'display', color: SUN_COL, stroke: '#3a1a04', sw: 7, align: 'left' });
    text(ctx, P.rank ? `Rank #${P.rank}` : 'Unranked', B.x + B.w - 44, B.y + 236, { size: 32, font: 'display', color: P.rank && P.rank <= 30 ? '#ffe08a' : '#e8dcc0', stroke: '#140a10', sw: 5, align: 'right' });
    text(ctx, `${P.weekWins || 0} W · ${P.weekLosses || 0} L this week`, B.x + B.w - 44, B.y + 278, { size: 20, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, align: 'right' });
    // next tier bar
    const tiers = [800, 1300, 2200, 4000], next = tiers.find((v) => (P.score || 0) < v);
    if (next) {
      const prev = [0, ...tiers][tiers.indexOf(next)], f = clamp(((P.score || 0) - prev) / (next - prev), 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; roundRect(ctx, x, B.y + 334, B.w - 56, 16, 8); ctx.fill();
      ctx.fillStyle = tierOf(next).col; roundRect(ctx, x, B.y + 334, Math.max(16, (B.w - 56) * f), 16, 8); ctx.fill();
      text(ctx, `${next - (P.score || 0)} to ${tierOf(next).name}`, B.x + B.w / 2, B.y + 368, { size: 18, font: 'body', weight: 800, color: '#cfc2a8', sw: 0 });
    }
    const sh = Math.max(0, (P.shieldMs || 0) - (Date.now() - online.at));
    if (sh > 0) { shieldBadge(ctx, x + 20, B.y + 404, 36, sh, { textSize: 24 }); text(ctx, L('Shield: no attacks on your defense team', 'โล่: ทีมป้องกันของคุณจะไม่ถูกโจมตี'), x + 132, B.y + 405, { size: 17, font: 'body', weight: 800, color: SHIELD_COL, sw: 0, align: 'left', maxWidth: B.w - 170 }); }
    else text(ctx, L('Your defense team can be attacked while you are away.', 'ทีมป้องกันของคุณอาจถูกโจมตีระหว่างที่คุณไม่อยู่'), B.x + B.w / 2, B.y + 405, { size: 18, font: 'body', weight: 700, italic: true, color: '#a89c88', sw: 0, maxWidth: B.w - 40 });
    // team
    const TY = B.y + 476;
    framePanel(ctx, B.x, TY, B.w, B.h - 476, 'MY TEAM', { icon: 'team' });
    // up to 8 heroes (the lead's LDS slots) + the summons, with their real levels (user 2026-10-20)
    const team = pr ? pvpTeam(pr) : [], sums = pr ? pvpSummons(pr, team) : [];
    const lvOf = (id) => (pr && pr.heroes && pr.heroes[id] ? pr.heroes[id].level : 1);
    const big = team.length <= 4, step = big ? 125 : 60, hr = big ? 44 : 25;
    team.forEach((id, i) => {
      const hx = B.x + (big ? 72 : 46) + i * step, hy = TY + (big ? 92 : 78);
      glow(ctx, hx, hy, hr * 1.6, '#4aa8ff', 0.2);
      heroHead(ctx, id, hx, hy, hr, { ring: i === 0 ? '#ffd36b' : '#7fb8ff' });
      text(ctx, `Lv ${lvOf(id)}`, hx, hy + hr + 16, { size: big ? 20 : 16, font: 'body', weight: 800, color: '#fff3d8', stroke: '#140a10', sw: 4 });
      if (big && !sums.length) text(ctx, (HEROES[id] || {}).name || id, hx, hy + 84, { size: 16, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, maxWidth: 118 });
    });
    if (sums.length) {   // (big heads: 3 summon heads + "+N", clear of the Team Setup button)
      const sy = TY + (big ? 172 : 142), shown = big ? 3 : 9;
      text(ctx, 'SUMMONS', B.x + 30, sy, { size: 16, color: '#3ad0c0', stroke: '#06121a', sw: 3, align: 'left' });
      sums.slice(0, shown).forEach((id, k) => heroHead(ctx, id, B.x + 136 + k * 40, sy, 16, { ring: '#3ad0c0' }));
      if (sums.length > shown) text(ctx, `+${sums.length - shown}`, B.x + 122 + shown * 40, sy + 1, { size: 17, font: 'body', weight: 800, color: '#3ad0c0', sw: 0, align: 'left' });
    }
    if (P.power) text(ctx, `Team Power ${P.power}`, B.x + 30, TY + 214, { size: 20, font: 'body', weight: 800, color: '#ffd890', sw: 0, align: 'left' });
    const tb = this.rects.team = { x: B.x + B.w - 250, y: TY + 190, w: 226, h: 60 };
    iconButton(ctx, tb, 'Team Setup', 'team', { hot: this.ptr.in(tb), color: '#3a6a9a', size: 24, keyTok: 'T' });
  }
  renderMid(ctx, pr) {
    const B = MID, P = this.ptr, cx = B.x + B.w / 2, t = this.t;
    framePanel(ctx, B.x, B.y, B.w, B.h, 'MATCHMAKING', { icon: 'search' });
    this.rects.modes = [];
    MODES.forEach((md, i) => {
      const w = 250, r = { x: cx + (i ? 10 : -10 - w), y: B.y + 44, w, h: 60 }, sel = i === this.mode, off = HARDCORE_OFF && md.id === 'hardcore';
      this.rects.modes.push(r);
      if (off) { ctx.save(); ctx.globalAlpha = 0.4; ctx.fillStyle = 'rgba(120,110,100,0.25)'; roundRect(ctx, r.x, r.y, w, 60, 30); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(200,190,170,0.4)'; ctx.stroke();
        text(ctx, md.label, r.x + w / 2, r.y + 27, { size: 26, font: 'display', color: '#9a8e80', stroke: '#140a10', sw: 3 }); ctx.restore();
        text(ctx, L('closed for now', 'ปิดชั่วคราว'), r.x + w / 2, r.y + 50, { size: 15, font: 'body', weight: 800, color: '#ff9a8a', sw: 0 }); return; }
      if (sel) glow(ctx, r.x + w / 2, r.y + 30, 200, md.col, 0.3);
      ctx.fillStyle = sel ? md.col : P.in(r) ? 'rgba(255,240,210,0.16)' : 'rgba(255,240,210,0.07)'; roundRect(ctx, r.x, r.y, w, 60, 30); ctx.fill();
      ctx.lineWidth = sel ? 4 : 2; ctx.strokeStyle = sel ? '#fff3d0' : 'rgba(255,240,210,0.35)'; ctx.stroke();
      text(ctx, md.label, r.x + w / 2, r.y + 31, { size: 30, font: 'display', color: sel ? '#fffbe6' : '#cfc2a8', stroke: '#140a10', sw: sel ? 5 : 3 });
      text(ctx, String(i + 1), r.x + 22, r.y + 31, { size: 18, font: 'body', weight: 800, color: sel ? '#3a1a04' : '#8a7a6a', sw: 0 });
    });
    const md = MODES[this.mode];
    text(ctx, L(md.en, md.th), cx, B.y + 130, { size: 19, font: 'body', weight: 800, color: '#ffe08a', sw: 0, maxWidth: B.w - 50 });
    if (md.id === 'hardcore' && pr) text(ctx, `Your droppable stacks: ${stakeOf(pr).length}`, cx, B.y + 158, { size: 17, font: 'body', weight: 800, color: '#ff9a8a', sw: 0, maxWidth: B.w - 40 });
    // ATpower (PvP energy): 1 per match
    if (pr) {
      const at = tickAt(pr);
      atBar(ctx, at.cur, AT_MAX, cx - 200, B.y + 176, 400, { h: 42 });
      if (at.cur < at.max) { const s0 = Math.ceil(atNextMs(pr) / 1000); text(ctx, `+1 in ${Math.floor(s0 / 60)}:${String(s0 % 60).padStart(2, '0')}`, cx + 212, B.y + 198, { size: 18, font: 'body', weight: 800, color: '#ffb0a0', sw: 0, align: 'left' }); }
    }
    // the SEARCH medallion
    const sy = B.y + 330, rr = 112, hot = Math.hypot(P.x - cx, P.y - sy) < rr;
    const r = this.rects.search = { x: cx - rr, y: sy - rr, w: rr * 2, h: rr * 2 };
    ctx.save();
    for (let i = 0; i < 3; i++) { const ph = (t * 0.6 + i / 3) % 1; ctx.beginPath(); ctx.arc(cx, sy, rr + ph * 70, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,200,90,${0.35 * (1 - ph)})`; ctx.lineWidth = 4; ctx.stroke(); }
    glow(ctx, cx, sy, rr * 1.9, md.col, hot ? 0.55 : 0.35);
    ctx.beginPath(); ctx.arc(cx, sy + 8, rr, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
    let gr = md.col;
    try { gr = ctx.createRadialGradient(cx - 30, sy - 40, 10, cx, sy, rr); gr.addColorStop(0, '#fff0b0'); gr.addColorStop(0.45, md.col); gr.addColorStop(1, '#5a2a08'); } catch (e) { gr = md.col; }
    ctx.beginPath(); ctx.arc(cx, sy - (hot ? 3 : 0), rr, 0, Math.PI * 2); ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = 7; ctx.strokeStyle = hot ? '#fff6d0' : '#3a1a06'; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,240,200,0.6)'; ctx.beginPath(); ctx.arc(cx, sy - (hot ? 3 : 0), rr - 12, 0, Math.PI * 2); ctx.stroke();
    pvpIcon(ctx, 'search', cx, sy - 30 - (hot ? 3 : 0), 120);
    text(ctx, this.busy ? '...' : 'SEARCH', cx, sy + 62 - (hot ? 3 : 0), { size: 46, font: 'display', color: '#fffbe6', stroke: '#2a1206', sw: 8 });
    ctx.restore();
    text(ctx, L('Press SEARCH (1 ATpower): another player joins your room.', 'กด SEARCH (ใช้ ATpower 1): ผู้เล่นอื่นจะเข้าห้องของคุณ'), cx, sy + rr + 30, { size: 18, font: 'body', weight: 700, color: '#cfc2a8', sw: 0, maxWidth: B.w - 40 });
    statusDot(ctx, cx - 120, sy + rr + 60, 'searching', 6, t);
    text(ctx, `Searching now: ${this.searching || 0}`, cx - 104, sy + rr + 61, { size: 20, font: 'body', weight: 800, color: '#ffd23f', sw: 0, align: 'left' });
    this.renderFeed(ctx, B);
  }
  renderFeed(ctx, B) {
    const feed = (this.feed || []).slice(0, 4), x = B.x + 40, y0 = B.y + 562;
    ctx.fillStyle = 'rgba(255,240,210,0.05)'; roundRect(ctx, B.x + 20, y0 - 30, B.w - 40, 180, 14); ctx.fill();
    text(ctx, 'ARENA FEED', x, y0, { size: 22, font: 'display', color: '#fff3c4', stroke: '#140a10', sw: 5, align: 'left' });
    if (!feed.length) { text(ctx, L('No fights yet - be the first!', 'ยังไม่มีการต่อสู้ - มาเป็นคนแรกกันเถอะ!'), B.x + B.w / 2, y0 + 64, { size: 20, font: 'body', weight: 700, italic: true, color: '#a89c88', sw: 0 }); return; }
    const nowS = Date.now() + (this.boardOffset || 0);
    feed.forEach((f, i) => {
      const y = y0 + 36 + i * 32;
      const line = f.win ? L(`${f.a} defeated ${f.d}`, `${f.a} เอาชนะ ${f.d}`) : L(`${f.d} held off ${f.a}`, `${f.d} ป้องกัน ${f.a} ได้`);
      pvpIcon(ctx, f.kind === 'raid' ? 'revenge' : 'vs', x + 10, y, 24);
      text(ctx, line, x + 30, y + 1, { size: 18, font: 'body', weight: 800, color: '#f4e6d0', sw: 0, align: 'left', maxWidth: 360 });
      const take = Math.abs(f.delta || 0);
      if (f.mode === 'rank') text(ctx, `+${take}`, B.x + B.w - 120, y + 1, { size: 18, font: 'body', weight: 800, color: take ? '#9dff8a' : '#a89c88', sw: 0, align: 'right' });
      text(ctx, ago(nowS - (f.at || nowS)), B.x + B.w - 44, y + 1, { size: 17, font: 'body', weight: 800, color: '#a89c88', sw: 0, align: 'right' });
    });
  }
  renderRight(ctx) {
    const B = RIGHT, P = this.ptr, id = TABS[this.tab].id;
    framePanel(ctx, B.x, B.y, B.w, B.h, null);
    // tabs
    this.rects.tabs = [];
    const unseen = (online.pvp && online.pvp.unseen) || 0;
    TABS.forEach((tb, i) => {
      const w = (B.w - 40) / TABS.length, r = { x: B.x + 20 + i * w, y: B.y + 18, w: w - 6, h: 64 }, sel = i === this.tab;
      this.rects.tabs.push(r);
      ctx.fillStyle = sel ? '#b8862e' : P.in(r) ? 'rgba(255,240,210,0.16)' : 'rgba(255,240,210,0.07)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
      ctx.lineWidth = sel ? 3 : 2; ctx.strokeStyle = sel ? '#fff3d0' : 'rgba(255,240,210,0.3)'; ctx.stroke();
      pvpIcon(ctx, tb.icon, r.x + 30, r.y + 32, 44);
      text(ctx, tb.label, r.x + 58 + (r.w - 62) / 2, r.y + 33, { size: 19, font: 'display', color: sel ? '#2a1606' : '#e8dcc0', stroke: sel ? '#ffe9b0' : '#140a10', sw: sel ? 1 : 3, maxWidth: r.w - 66 });
      if (tb.id === 'attacked' && unseen) { ctx.beginPath(); ctx.arc(r.x + r.w - 8, r.y + 8, 13, 0, Math.PI * 2); ctx.fillStyle = '#e0302a'; ctx.fill(); text(ctx, String(unseen), r.x + r.w - 8, r.y + 9, { size: 16, font: 'body', weight: 800, color: '#fff', sw: 0 }); }
    });
    const rows = this.rows(), y0 = B.y + 104, per = this.perPage(), h = ROW[id];
    if (id !== 'top' && this[id === 'history' ? 'hist' : id === 'attacked' ? 'notices' : 'replays'] == null) { text(ctx, 'Loading...', B.x + B.w / 2, B.y + 260, { size: 26, font: 'body', weight: 800, color: '#a89c88', sw: 0 }); return; }
    if (id === 'replays') text(ctx, online.pvp && online.pvp.bp ? L('Battle Pass Premium: your last 5 fights are kept.', 'Battle Pass Premium: เก็บ 5 การต่อสู้ล่าสุด') : L('Only your latest fight is kept - Battle Pass Premium keeps 5.', 'เก็บเฉพาะการต่อสู้ล่าสุด - Battle Pass Premium เก็บได้ 5'), B.x + B.w / 2, y0 + 4, { size: 17, font: 'body', weight: 800, color: '#e0b0ff', sw: 0, maxWidth: B.w - 40 });
    const top = id === 'replays' ? y0 + 22 : y0;
    if (!rows.length) {
      const msg = { top: ['No players yet', 'ยังไม่มีผู้เล่น'], history: ['No fights yet - press SEARCH!', 'ยังไม่มีการต่อสู้ - กด SEARCH เลย!'], attacked: ['Nobody has attacked you yet.', 'ยังไม่มีใครโจมตีคุณ'], replays: ['No replays yet.', 'ยังไม่มีรีเพลย์'] }[id];
      pvpIcon(ctx, TABS[this.tab].icon, B.x + B.w / 2, B.y + 300, 120, { alpha: 0.5 });
      text(ctx, L(msg[0], msg[1]), B.x + B.w / 2, B.y + 400, { size: 24, font: 'body', weight: 800, italic: true, color: '#a89c88', sw: 0 });
      return;
    }
    const nowS = Date.now() + (this.boardOffset || 0);
    rows.slice(this.scroll, this.scroll + per).forEach((e, j) => {
      const i = this.scroll + j, y = top + j * h, sel = i === this.sel;
      if (sel) { ctx.fillStyle = 'rgba(255,200,60,0.16)'; roundRect(ctx, B.x + 16, y, B.w - 32, h - 6, 12); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,210,100,0.6)'; ctx.stroke(); }
      else if (j % 2 === 0) { ctx.fillStyle = 'rgba(255,240,210,0.045)'; roundRect(ctx, B.x + 16, y, B.w - 32, h - 6, 12); ctx.fill(); }
      if (id === 'top') this.rowTop(ctx, e, B, y + h / 2 - 3);
      else if (id === 'replays') this.rowReplay(ctx, e, B, y, h, nowS);
      else this.rowFight(ctx, e, B, y, h, nowS, id);
    });
    if (rows.length > per) {
      text(ctx, `${this.scroll + 1}-${Math.min(rows.length, this.scroll + per)} of ${rows.length}`, B.x + B.w - 30, B.y + B.h - 24, { size: 17, font: 'body', weight: 800, color: '#a89c88', sw: 0, align: 'right' });
      const up = this.rects.up = { x: B.x + 24, y: B.y + B.h - 44, w: 60, h: 34 }, dn = this.rects.down = { x: B.x + 92, y: B.y + B.h - 44, w: 60, h: 34 };
      pill(ctx, up, 'Up', { hot: P.in(up), color: '#5a4a6a', size: 16 }); pill(ctx, dn, 'Down', { hot: P.in(dn), color: '#5a4a6a', size: 16 });
    }
  }
  rowTop(ctx, r, B, y) {
    const me = r.me, rc = r.pos <= 3 ? ['#ffd23f', '#d8e2ec', '#e09a5a'][r.pos - 1] : '#e8dcc0';
    text(ctx, String(r.pos), B.x + 50, y + 1, { size: 26, font: 'display', color: rc, stroke: '#140a10', sw: 4 });
    if (r.heroId) heroHead(ctx, r.heroId, B.x + 102, y, 20, { ring: me ? '#ffd23f' : '#7a6a5a' });
    text(ctx, r.name, B.x + 134, y + 1, { size: 23, font: 'body', weight: 800, color: me ? '#ffe08a' : '#fff3d8', sw: 0, align: 'left', maxWidth: 210 });
    rankEmblem(ctx, r.score, B.x + 372, y, 34, 0);
    text(ctx, String(r.score), B.x + 470, y + 1, { size: 25, font: 'display', color: SUN_COL, stroke: '#3a1a04', sw: 4, align: 'right' });
    const sh = Math.max(0, (r.shieldMs || 0) - (Date.now() - this.boardAt));
    if (me) text(ctx, 'YOU', B.x + 570, y + 1, { size: 20, font: 'display', color: '#ffd23f', stroke: '#140a10', sw: 4 });
    else if (sh > 0) shieldBadge(ctx, B.x + 520, y, 28, sh, { textSize: 19 });
    // no Online / Offline / In battle status on the board (user 2026-11-11)
  }
  rowFight(ctx, e, B, y, h, nowS, id) {
    const P = this.ptr, att = id === 'attacked';
    const oppName = att ? e.by : e.opp && e.opp.name, oppHero = att ? e.byHero : e.opp && e.opp.heroId, oppBot = att ? e.byBot : e.opp && e.opp.bot;
    const oppTeam = (att ? e.byTeam : e.opp && e.opp.team) || [];
    resultStamp(ctx, e.result, B.x + 70, y + 30, 20);
    text(ctx, att ? (e.result === 'win' ? 'Defended' : 'Defeated') : (KIND[e.kind] || 'Match') + (e.role === 'attack' ? ' · attack' : e.role === 'defend' ? ' · defense' : ''), B.x + 70, y + 64, { size: 15, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, maxWidth: 110 });
    if (oppHero) heroHead(ctx, oppHero, B.x + 160, y + 30, 22, { ring: '#ff6a5a' });
    text(ctx, (att ? 'by ' : 'vs ') + (oppName || '?'), B.x + 192, y + 20, { size: 21, font: 'body', weight: 800, color: '#fff3d8', sw: 0, align: 'left', maxWidth: 200 });
    // line 2: their team vs ours
    oppTeam.slice(0, 4).forEach((hid, k) => heroHead(ctx, hid, B.x + 206 + k * 30, y + 52, 13, { ring: '#ff6a5a' }));
    const my = e.my || [];
    if (my.length) { text(ctx, 'vs', B.x + 334, y + 53, { size: 14, font: 'body', weight: 800, color: '#a89c88', sw: 0 }); my.slice(0, 4).forEach((hid, k) => heroHead(ctx, hid, B.x + 362 + k * 28, y + 52, 12, { ring: '#4aa8ff' })); }
    // line 3: date / time
    text(ctx, `${when(e.at || e.ts)}  ·  ${ago(nowS - (e.at || e.ts || nowS))}`, B.x + 192, y + 84, { size: 15, font: 'body', weight: 800, color: '#a89c88', sw: 0, align: 'left' });
    const d = e.delta || 0;
    text(ctx, e.mode === 'hardcore' ? `${e.items ? (Array.isArray(e.items) ? e.items.length : e.items) : 0} item(s)` : `${d >= 0 ? '+' : ''}${d}`, B.x + 476, y + 20, { size: 22, font: 'display', color: d > 0 ? '#9dff8a' : d < 0 ? '#ff8a7a' : '#e8dcc0', stroke: '#140a10', sw: 3, align: 'right' });
    if (e.mode === 'rank') text(ctx, 'Sun', B.x + 476, y + 84, { size: 14, font: 'body', weight: 800, color: SUN_COL, sw: 0, align: 'right' });
    let bx = B.x + B.w - 30;
    if (this.canRevenge(e)) {
      const r = { x: bx - 150, y: y + 10, w: 150, h: 40 };
      iconButton(ctx, r, 'Revenge', 'revenge', { hot: P.in(r), color: '#c2361c', size: 19, iconSize: 34 });
      this.rects.rowBtns.push({ r, act: 'revenge', e }); bx -= 0;
    } else if (e.revenged && e.result === 'lose') text(ctx, 'Avenged', bx - 75, y + 30, { size: 17, font: 'body', weight: 800, color: '#a89c88', sw: 0 });
    if (e.replay) {
      const r = { x: bx - 150, y: y + 54, w: 150, h: 38 };
      iconButton(ctx, r, 'Replay', 'replay', { hot: P.in(r), color: '#3a5a8a', size: 19, iconSize: 32 });
      this.rects.rowBtns.push({ r, act: 'watch', id: e.replay });
    }
  }
  rowReplay(ctx, e, B, y, h, nowS) {
    const P = this.ptr, mine = e.side, won = e.result && e.result.winner === mine;
    resultStamp(ctx, won ? 'win' : 'lose', B.x + 70, y + 30, 20);
    text(ctx, (KIND[e.kind] || 'Match') + (e.mode === 'hardcore' ? ' · HC' : ''), B.x + 70, y + 62, { size: 15, font: 'body', weight: 800, color: '#cfc2a8', sw: 0 });
    const side = (s, x, col) => {
      heroHead(ctx, s.heroId || (s.team && s.team[0]) || 'milo', x, y + 26, 20, { ring: col });
      text(ctx, s.name, x + 28, y + 26, { size: 19, font: 'body', weight: 800, color: col, sw: 0, align: 'left', maxWidth: 106 });
      (s.team || []).slice(0, 4).forEach((hid, k) => heroHead(ctx, hid, x + 36 + k * 27, y + 60, 12, { ring: col }));
    };
    side(e.blue, B.x + 150, '#7fc0ff');
    text(ctx, 'VS', B.x + 314, y + 28, { size: 22, font: 'display', color: '#ffe08a', stroke: '#140a10', sw: 4 });
    side(e.red, B.x + 350, '#ff8a90');
    text(ctx, `${when(e.at)}  ·  ${ago(nowS - e.at)}`, B.x + 150, y + 84, { size: 14, font: 'body', weight: 800, color: '#a89c88', sw: 0, align: 'left' });
    const r = { x: B.x + B.w - 180, y: y + 20, w: 150, h: 48 };
    iconButton(ctx, r, 'Watch', 'replay', { hot: P.in(r), color: '#3a5a8a', size: 21, iconSize: 38 });
    this.rects.rowBtns.push({ r, act: 'watch', id: e.id });
  }

  // ------------------------------------------------------------------ modals
  renderModal(ctx, pr) {
    const P = this.ptr, k = easeOutBack(clamp((this.modalT || 0) / 0.3, 0, 1));
    if (this.modal === 'vs') { this.renderVs(ctx); return; }
    ctx.fillStyle = 'rgba(5,3,10,0.74)'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k); ctx.translate(-W / 2, -H / 2);
    if (this.modal === 'search') this.renderSearch(ctx);
    else if (this.modal === 'confirm') {
      framePanel(ctx, W / 2 - 500, 250, 1000, 540, 'ENTER HARDCORE?', { icon: 'revenge', rim: '#d0402c' });
      const lines = [L('If you LOSE, 1-2 random item stacks from your bag (1-3 of each) go to the winner.', 'ถ้าแพ้ ของในกระเป๋า 1-2 กอง (กองละ 1-3 ชิ้น) จะตกเป็นของผู้ชนะ'),
        L('Equipment, Star Tokens and Gold Tokens are always safe.', 'อุปกรณ์ Star Token และ Gold Token ปลอดภัยเสมอ'),
        L('If you WIN, you take 1-2 of theirs. Star Score does not change.', 'ถ้าชนะ คุณได้ของของอีกฝ่าย 1-2 กอง Star Score ไม่เปลี่ยน'),
        L('Hardcore rooms can take a little longer to find an opponent.', 'ห้อง Hardcore อาจใช้เวลาหาคู่ต่อสู้นานขึ้นเล็กน้อย')];
      lines.forEach((ln, i) => text(ctx, ln, W / 2, 360 + i * 56, { size: 25, font: 'body', weight: 800, color: i === 0 ? '#ffe08a' : '#fff2e0', stroke: '#2a0808', sw: 4, maxWidth: 900 }));
      const c = this.rects.cancel = { x: W / 2 - 340, y: 660, w: 310, h: 84 }, e = this.rects.enter = { x: W / 2 + 30, y: 660, w: 310, h: 84 };
      iconButton(ctx, c, 'Cancel', 'back', { hot: P.in(c), color: '#5a4a3a' });
      iconButton(ctx, e, 'Search HC', 'search', { hot: P.in(e), color: '#c2361c' });
    } else if (this.modal === 'rules') {
      framePanel(ctx, W / 2 - 640, 130, 1280, 800, 'ARENA RULES', { icon: 'rules' });
      RULES.forEach(([en, th], i) => {
        const y = 222 + i * 70;
        pvpIcon(ctx, ['search', 'vs', 'team', 'top', 'revenge', 'back', 'defense', 'replay', 'timer'][i], W / 2 - 570, y, 46);
        text(ctx, L(en, th), W / 2 - 530, y + 1, { size: 23, font: 'body', weight: 800, color: '#f4e6d0', sw: 0, align: 'left', maxWidth: 1130 });
      });
      const ok = this.rects.ok = { x: W / 2 - 150, y: 846, w: 300, h: 70 };
      iconButton(ctx, ok, 'Got it', null, { hot: P.in(ok), color: '#2e9447' });
    } else if (this.modal === 'noat') this.renderNoAt(ctx, pr);
    else if (this.modal === 'team') this.renderTeam(ctx, pr);
    else if (this.modal === 'result') this.renderResult(ctx);
    ctx.restore();
  }
  /** 0 ATpower: no PvP until the next point (or an ATpower Potion). */
  renderNoAt(ctx, pr) {
    const P = this.ptr, cx = W / 2, at = pr ? tickAt(pr) : { cur: 0 };
    framePanel(ctx, cx - 470, 250, 940, 560, 'OUT OF ATPOWER', { icon: 'vs', rim: '#d0402c' });
    glow(ctx, cx, 420, 260, '#ff3a2a', 0.25);
    atBar(ctx, at.cur, AT_MAX, cx - 220, 360, 440, { h: 56 });
    const ms = pr ? atNextMs(pr) : 0, s = Math.ceil(ms / 1000);
    text(ctx, `+1 in ${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`, cx, 470, { size: 44, font: 'display', color: '#ffb0a0', stroke: '#2a0808', sw: 6 });
    text(ctx, L('Every PvP match costs 1 ATpower. It refills +1 every hour, up to 20.', 'การประลอง PvP แต่ละครั้งใช้ ATpower 1 แต้ม ฟื้นฟู +1 ทุกชั่วโมง สูงสุด 20'), cx, 540, { size: 24, font: 'body', weight: 800, color: '#fff2e0', sw: 0, maxWidth: 860 });
    text(ctx, L('ATpower Potions (Inventory) refill it right away.', 'ยา ATpower (กระเป๋า) เติมได้ทันที'), cx, 586, { size: 24, font: 'body', weight: 800, color: '#ffd0c0', sw: 0, maxWidth: 860 });
    const ok = this.rects.ok = { x: cx - 150, y: 680, w: 300, h: 80 };
    iconButton(ctx, ok, 'OK', 'back', { hot: P.in(ok), color: '#7a3a2a' });
  }
  renderSearch(ctx) {
    const P = this.ptr, t = this.modalT, cx = W / 2, cy = 400, info = this.searchInfo || {};
    framePanel(ctx, cx - 440, 170, 880, 690, 'SEARCHING', { icon: 'search' });
    // radar: rotating sweep + orbiting swords
    ctx.save();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx, cy, 55 + i * 45, 0, Math.PI * 2); ctx.strokeStyle = `rgba(255,210,110,${0.25 - i * 0.06})`; ctx.lineWidth = 3; ctx.stroke(); }
    const a = t * 2.4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 145, a, a + 0.7); ctx.closePath(); ctx.fillStyle = 'rgba(255,200,80,0.18)'; ctx.fill();
    for (let i = 0; i < 3; i++) { const b = -t * 1.3 + (i * Math.PI * 2) / 3; pvpIcon(ctx, 'vs', cx + Math.cos(b) * 140, cy + Math.sin(b) * 140, 46); }
    glow(ctx, cx, cy, 120, '#ffcf70', 0.35 + Math.sin(t * 5) * 0.1);
    pvpIcon(ctx, 'search', cx, cy - 4 + Math.sin(t * 4) * 5, 116);
    ctx.restore();
    const el = Math.max(0, Date.now() - (this.searchAt || Date.now())), s = Math.floor(el / 1000);
    text(ctx, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, cx, cy + 205, { size: 46, font: 'display', color: '#fff3c4', stroke: '#140a10', sw: 6 });
    text(ctx, L(`Looking for an opponent${'...'.slice(0, 1 + (Math.floor(t * 2) % 3))}`, `กำลังหาคู่ต่อสู้${'...'.slice(0, 1 + (Math.floor(t * 2) % 3))}`), cx, cy + 258, { size: 26, font: 'body', weight: 800, color: '#ffe08a', stroke: '#140a10', sw: 4 });
    const sub = MODES[this.mode].label;   // user 2026-10-21: no 'players searching' count while searching - only the mode
    text(ctx, sub, cx, cy + 300, { size: 20, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, maxWidth: 780 });
    const c = this.rects.cancel = { x: cx - 150, y: 752, w: 300, h: 74 };
    iconButton(ctx, c, 'Cancel', 'back', { hot: P.in(c), color: '#7a3a2a', keyTok: 'Esc' });
  }
  renderVs(ctx) {
    const v = this.vs, t = this.modalT, P = this.ptr;
    if (!v) return;
    const k = clamp(t / 0.45, 0, 1), e = easeOutBack(k);
    // split screen: blue from the left, red from the right, diagonal seam
    ctx.save();
    ctx.fillStyle = '#05030a'; ctx.fillRect(0, 0, W, H);
    const off = (1 - e) * W * 0.6;
    const half = (side) => {
      const blue = side === 'blue';
      ctx.save();
      ctx.beginPath();
      if (blue) { ctx.moveTo(-off, 0); ctx.lineTo(W / 2 + 90 - off, 0); ctx.lineTo(W / 2 - 90 - off, H); ctx.lineTo(-off, H); }
      else { ctx.moveTo(W + off, 0); ctx.lineTo(W / 2 + 90 + off, 0); ctx.lineTo(W / 2 - 90 + off, H); ctx.lineTo(W + off, H); }
      ctx.closePath();
      let g = blue ? '#1a3a7a' : '#7a1a24';
      try { g = ctx.createLinearGradient(blue ? 0 : W, 0, W / 2, H); g.addColorStop(0, blue ? '#0c1c46' : '#460c14'); g.addColorStop(1, blue ? '#2a6ac8' : '#c82a3a'); } catch (er) { g = blue ? '#1a3a7a' : '#7a1a24'; }
      ctx.fillStyle = g; ctx.fill();
      ctx.restore();
    };
    half('blue'); half('red');
    ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(W / 2 + 90, 0); ctx.lineTo(W / 2 - 90, H); ctx.stroke();
    const drawSide = (s, side) => {
      const blue = side === 'blue', x0 = blue ? 380 - off : W - 380 + off, me = v.match.side === side;
      glow(ctx, x0, 360, 380, blue ? '#4aa8ff' : '#ff4d5a', 0.35);
      if (me) text(ctx, 'YOU', x0, 160, { size: 34, font: 'display', color: '#fff6c0', stroke: '#140a10', sw: 6 });
      text(ctx, s.name, x0, 222, { size: 64, font: 'display', color: '#fffbe6', stroke: '#0a0610', sw: 9, maxWidth: 640 });
      rankEmblem(ctx, s.score, x0 - 120, 330, 70, t);
      sunIcon(ctx, x0 - 20, 330, 18);
      text(ctx, `${s.score}`, x0 + 6, 332, { size: 40, font: 'display', color: SUN_COL, stroke: '#3a1a04', sw: 6, align: 'left' });
      text(ctx, `${s.rank ? 'Rank #' + s.rank + '  ·  ' : ''}Power ${s.power || '-'}`, x0, 390, { size: 22, font: 'body', weight: 800, color: '#f0e6d0', stroke: '#0a0610', sw: 4 });
      const all = (s.team || []).filter((h) => h && h.heroId), heroes = all.filter((h) => !h.summon), sums = all.filter((h) => h.summon);
      if (heroes.length <= 4) {
        heroes.forEach((h, i) => {
          const hx = x0 - 255 + i * 170, hy = 560 + (i % 2) * 24;
          glow(ctx, hx, hy, 90, blue ? '#7fc0ff' : '#ff8a90', 0.3);
          heroHead(ctx, h.heroId, hx, hy, 66, { ring: blue ? '#7fc0ff' : '#ff8a90' });
          text(ctx, `Lv ${(h.build && h.build.level) || 1}`, hx, hy + 88, { size: 26, font: 'display', color: '#fff3d8', stroke: '#140a10', sw: 5 });
          text(ctx, (HEROES[h.heroId] || {}).name || h.heroId, hx, hy + 120, { size: 20, font: 'body', weight: 800, color: '#e8dcc0', stroke: '#140a10', sw: 3, maxWidth: 160 });
        });
      } else {   // 5-8 heroes (LDS teams, user 2026-10-20): two rows of smaller heads
        heroes.forEach((h, i) => {
          const r = Math.floor(i / 4), c = i % 4, hx = x0 - 240 + c * 160 + r * 40, hy = 500 + r * 170;
          heroHead(ctx, h.heroId, hx, hy, 50, { ring: blue ? '#7fc0ff' : '#ff8a90' });
          text(ctx, `Lv ${(h.build && h.build.level) || 1}`, hx, hy + 70, { size: 22, font: 'display', color: '#fff3d8', stroke: '#140a10', sw: 5 });
        });
      }
      text(ctx, `${heroes.length} heroes${sums.length ? ` + ${sums.length} summons` : ''}`, x0, 456, { size: 24, font: 'body', weight: 800, color: sums.length ? '#9af5ea' : '#f0e6d0', stroke: '#0a0610', sw: 4 });
    };
    drawSide(v.blue, 'blue'); drawSide(v.red, 'red');
    // VS
    const vs = 1 + Math.max(0, 0.6 - t) * 2 + Math.sin(t * 6) * 0.03;
    glow(ctx, W / 2, 420, 300, '#ffcf70', 0.5);
    pvpIcon(ctx, 'vs', W / 2, 420, 220 * vs);
    chunky(ctx, 'VS', W / 2, 430, 150 * vs, { gradient: ['#fff6c0', '#ff9a3a'] });
    const mode = v.match.mode === 'hardcore' ? 'HARDCORE' : 'RANK', kind = v.match.kind === 'revenge' ? 'REVENGE' : 'LIVE MATCH';
    text(ctx, `${kind}  ·  ${mode}`, W / 2, 80, { size: 36, font: 'display', color: '#ffe08a', stroke: '#140a10', sw: 6 });
    // countdown bar
    const f = clamp(t / VS_TIME, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; roundRect(ctx, W / 2 - 360, 930, 720, 26, 13); ctx.fill();
    ctx.fillStyle = '#ffd23f'; roundRect(ctx, W / 2 - 360, 930, Math.max(26, 720 * f), 26, 13); ctx.fill();
    text(ctx, L(`Battle starts in ${Math.max(1, Math.ceil(VS_TIME - t))}...`, `การต่อสู้จะเริ่มใน ${Math.max(1, Math.ceil(VS_TIME - t))}...`), W / 2, 900, { size: 26, font: 'body', weight: 800, color: '#fff3d8', stroke: '#140a10', sw: 5 });
    if (t > 1.2) { const go = this.rects.go = { x: W / 2 - 120, y: 978, w: 240, h: 66 }; iconButton(ctx, go, 'Start', 'vs', { hot: P.in(go), color: '#2e9447', size: 26 }); }
    ctx.restore();
  }
  renderTeam(ctx, pr) {
    const P = this.ptr, X = 160, Y = 110, Wd = 1600, Ht = 860, t = this.t;
    const cap = this.teamCaps(pr), SUM = '#3ad0c0';
    framePanel(ctx, X, Y, Wd, Ht, `TEAM SETUP · ${cap.heroes} + ${cap.summons}`, { icon: 'team', ribbonW: 460 });
    text(ctx, L('Your team fights every arena battle with its real levels, stats and gear. You steer the lead; LDS on the lead = more heroes, +1 Summon items = summons (like Loadouts).',
      'ทีมนี้ต่อสู้ทุกการประลองด้วยเลเวล ค่าพลัง และอุปกรณ์จริง คุณบังคับตัวหลัก LDS ของตัวหลัก = ลงฮีโร่ได้มากขึ้น ไอเทม +1 Summon = ช่องซัมมอน (เหมือน Loadouts)'), W / 2, Y + 54, { size: 19, font: 'body', weight: 800, color: '#cfc2a8', sw: 0, maxWidth: Wd - 80 });
    text(ctx, `Lead LDS ${cap.lds.toFixed(2)}  ·  ${cap.heroes} / ${cap.max} heroes  ·  ${cap.summons} summons`, W / 2, Y + 84, { size: 19, font: 'body', weight: 800, color: '#ffe08a', sw: 0 });
    const lvOf = (id) => (pr && pr.heroes && pr.heroes[id] ? pr.heroes[id].level : 1);
    this.rects.heroSlots = []; this.rects.sumSlots = []; this.rects.locks = [];
    // hero row: MAX_PARTY slots, the ones past the lead's cap locked like the LOADOUTS columns
    const bw = 176, gap = 12, x0 = W / 2 - (MAX_PARTY * bw + (MAX_PARTY - 1) * gap) / 2, sy = Y + 160, bh = 100;
    const hRow = this.teamRow !== 'summons';
    for (let i = 0; i < MAX_PARTY; i++) {
      const bx = x0 + i * (bw + gap), r = { x: bx, y: sy - bh / 2, w: bw, h: bh }, id = this.teamSel[i];
      if (i >= cap.heroes) {
        const need = Math.max(1, i + 1 - cap.base);
        ctx.save(); ctx.fillStyle = 'rgba(6,4,8,0.5)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
        ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeStyle = P.in(r) ? 'rgba(255,207,74,0.8)' : 'rgba(255,207,74,0.3)'; ctx.stroke(); ctx.restore();
        padlock(ctx, bx + bw / 2, sy - 14, 40);
        text(ctx, `Needs LDS ${need}`, bx + bw / 2, sy + 30, { size: 19, font: 'display', color: LOCK_COL, stroke: '#140a10', sw: 4, maxWidth: bw - 12 });
        this.rects.locks.push({ r, need });
        continue;
      }
      this.rects.heroSlots.push(r);
      ctx.fillStyle = hRow ? 'rgba(255,240,210,0.12)' : 'rgba(255,240,210,0.06)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
      ctx.lineWidth = hRow ? 3.5 : 2; ctx.strokeStyle = i === 0 ? '#ffd36b' : hRow ? '#7fb8ff' : 'rgba(127,184,255,0.45)'; ctx.stroke();
      playerTag(ctx, i, bx + 22, r.y + 16, { size: 14 });
      if (i === 0) text(ctx, 'LEAD · YOU', bx + bw / 2, r.y - 14, { size: 17, font: 'body', weight: 800, color: '#ffe08a', stroke: '#140a10', sw: 4 });   // the hero you steer in PvP (user 2026-10-20)
      if (id) {
        heroHead(ctx, id, bx + 44, sy + 6, 32);
        text(ctx, (HEROES[id] || {}).name || id, bx + 84, sy - 8, { size: 17, font: 'body', weight: 800, color: '#fff3d8', sw: 0, align: 'left', maxWidth: bw - 92 });
        text(ctx, `Lv ${lvOf(id)}`, bx + 84, sy + 18, { size: 18, font: 'display', color: '#ffe08a', stroke: '#140a10', sw: 3, align: 'left' });
      } else text(ctx, 'empty', bx + bw / 2, sy + 4, { size: 20, font: 'body', weight: 800, color: '#8a7a6a', sw: 0 });
    }
    // summon row (teal, like the adventure lobby's SUMMON strip): summonSlots of the lead, one locked slot past it
    const sY = Y + 282, sw = 112, sh = 84, nS = Math.min(12, cap.summons), sx0 = W / 2 - ((nS + 1) * (sw + 10) + 170) / 2;
    const lab = { x: sx0, y: sY - sh / 2, w: 160, h: sh };
    ctx.fillStyle = 'rgba(6,24,22,0.7)'; roundRect(ctx, lab.x, lab.y, lab.w, lab.h, 14); ctx.fill();
    ctx.lineWidth = this.teamRow === 'summons' ? 3.5 : 2; ctx.strokeStyle = SUM; ctx.stroke();
    text(ctx, 'SUMMONS', lab.x + lab.w / 2, sY - 14, { size: 21, color: SUM, stroke: '#06121a', sw: 4 });
    text(ctx, `${this.sumSel.length} / ${cap.summons}`, lab.x + lab.w / 2, sY + 18, { size: 22, font: 'display', color: '#e8fffb', stroke: '#06121a', sw: 4 });
    for (let k = 0; k <= nS; k++) {
      const bx = lab.x + lab.w + 10 + k * (sw + 10), r = { x: bx, y: sY - sh / 2, w: sw, h: sh };
      if (k === nS) {   // the next summon slot: locked
        const need = cap.summons + 1;
        ctx.save(); ctx.fillStyle = 'rgba(6,4,8,0.5)'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
        ctx.setLineDash([8, 7]); ctx.lineWidth = 2.5; ctx.strokeStyle = P.in(r) ? 'rgba(255,207,74,0.8)' : 'rgba(255,207,74,0.3)'; ctx.stroke(); ctx.restore();
        padlock(ctx, bx + sw / 2, sY - 12, 30);
        text(ctx, `Needs LDS ${need}`, bx + sw / 2, sY + 24, { size: 15, font: 'display', color: LOCK_COL, stroke: '#140a10', sw: 3, maxWidth: sw - 8 });
        this.rects.locks.push({ r, need });
        continue;
      }
      this.rects.sumSlots.push(r);
      const id = this.sumSel[k], on = this.teamRow === 'summons';
      ctx.fillStyle = on ? 'rgba(20,70,64,0.85)' : 'rgba(10,40,36,0.7)'; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
      ctx.lineWidth = on ? 3 : 2; ctx.strokeStyle = id ? SUM : 'rgba(58,208,192,0.5)'; ctx.stroke();
      if (id) {
        if (on) glow(ctx, bx + sw / 2, sY, 70, SUM, 0.18 + Math.sin(t * 3 + k) * 0.05);
        heroHead(ctx, id, bx + sw / 2, sY - 8, 26, { ring: SUM });
        text(ctx, `Lv ${lvOf(id)}`, bx + sw / 2, sY + 30, { size: 16, font: 'display', color: '#e8fffb', stroke: '#06121a', sw: 3 });
      } else text(ctx, '+', bx + sw / 2, sY + 2, { size: 34, color: 'rgba(58,208,192,0.8)', sw: 0 });
    }
    const hint = cap.summons ? L('Click a hero or SUMMON slot (or press S) to pick the row, then click heroes below.', 'คลิกช่องฮีโร่หรือช่อง SUMMON (หรือกด S) เพื่อเลือกแถว แล้วคลิกฮีโร่ด้านล่าง')
      : L('Click heroes below to fill your team. Click a picked hero to take it out.', 'คลิกฮีโร่ด้านล่างเพื่อลงทีม คลิกตัวที่เลือกแล้วเพื่อนำออก');
    const ta = this.toastAway && this.t - this.toastAway.at < 2.4 ? this.toastAway : null;   // a click on an AWAY hero
    if (ta) text(ctx, L(`${(HEROES[ta.id] || {}).name || ta.id} is away on an Expedition - only heroes at the camp can fight in PvP.`, `${(HEROES[ta.id] || {}).name || ta.id} ออกสำรวจอยู่ - ลง PvP ได้เฉพาะฮีโร่ที่อยู่ในค่าย`), W / 2, Y + 352, { size: 19, font: 'body', weight: 800, color: '#ffb070', sw: 0, maxWidth: Wd - 80 });
    else text(ctx, hint, W / 2, Y + 352, { size: 18, font: 'body', weight: 700, italic: true, color: '#a89c88', sw: 0, maxWidth: Wd - 80 });
    // owned heroes only (heroUnlocked); heroes away on an Expedition are shown greyed with AWAY and cannot be picked
    const ids = heroList().filter((id) => HEROES[id] && heroUnlocked(pr, id));
    const cols = 16, ts = 84, tg = 8, gx = W / 2 - (cols * (ts + tg) - tg) / 2, gy = Y + 378;
    this.rects.tiles = [];
    ids.forEach((id, i) => {
      const c = i % cols, r = Math.floor(i / cols), x = gx + c * (ts + tg), y = gy + r * (ts + tg);
      if (y + ts > Y + Ht - 104) return;
      const hi = this.teamSel.indexOf(id), si = this.sumSel.indexOf(id), rr = { x, y, w: ts, h: ts };
      this.rects.tiles.push({ r: rr, id });
      ctx.fillStyle = hi >= 0 ? 'rgba(40,80,140,0.95)' : si >= 0 ? 'rgba(16,80,72,0.95)' : P.in(rr) ? 'rgba(80,60,90,0.95)' : 'rgba(30,22,36,0.92)'; roundRect(ctx, x, y, ts, ts, 10); ctx.fill();
      const away = isAway(pr, id);
      ctx.save(); if (away) ctx.globalAlpha *= 0.4;
      heroHead(ctx, id, x + ts / 2, y + 34, 26, { ring: hi >= 0 ? '#ffd23f' : si >= 0 ? SUM : '#7a6a5a' });
      text(ctx, `Lv ${lvOf(id)}`, x + ts / 2, y + ts - 13, { size: 15, font: 'body', weight: 800, color: '#fff3d8', stroke: '#140a10', sw: 3 });
      ctx.restore();
      if (away) { ctx.fillStyle = 'rgba(120,70,20,0.92)'; roundRect(ctx, x + 6, y + ts / 2 - 13, ts - 12, 24, 8); ctx.fill(); text(ctx, 'AWAY', x + ts / 2, y + ts / 2 - 1, { size: 15, color: '#ffe08a', sw: 0 }); }
      if (hi >= 0) { ctx.fillStyle = '#ffd23f'; roundRect(ctx, x + 3, y + 3, 24, 22, 7); ctx.fill(); text(ctx, String(hi + 1), x + 15, y + 15, { size: 15, color: '#2a1606', sw: 0 }); }
      else if (si >= 0) { ctx.fillStyle = SUM; roundRect(ctx, x + 3, y + 3, 24, 22, 7); ctx.fill(); text(ctx, 'S', x + 15, y + 15, { size: 15, color: '#06121a', sw: 0 }); }
    });
    const c = this.rects.cancel = { x: W / 2 - 330, y: Y + Ht - 90, w: 300, h: 70 }, sv = this.rects.save = { x: W / 2 + 30, y: Y + Ht - 90, w: 300, h: 70 };
    iconButton(ctx, c, 'Cancel', 'back', { hot: P.in(c), color: '#5a4a3a' });
    iconButton(ctx, sv, 'Save Team', 'team', { hot: P.in(sv), color: '#2e9447', disabled: this.teamSel.length < cap.needH || this.sumSel.length < cap.needS });
  }
  renderResult(ctx) {
    const P = this.ptr, pv = this.result || {}, o = pv.outcome;
    const win = o ? o.result === 'win' : !!(pv.local && pv.me && pv.local.winner === pv.me);
    framePanel(ctx, W / 2 - 580, 160, 1160, 740, null, { rim: win ? '#ffd23f' : '#c2361c' });
    glow(ctx, W / 2, 250, 460, win ? '#ffcf70' : '#ff3a4a', 0.28);
    const nc = o && o.result === 'nocontest';
    chunky(ctx, nc ? 'NO CONTEST' : win ? 'VICTORY' : 'DEFEAT', W / 2, 250, 100, win ? { gradient: ['#fff6c0', '#ffc414'] } : { gradient: ['#ffd0c0', '#ff5a4a'] });
    const opp = pv.me === 'red' ? pv.blue : pv.red;
    text(ctx, `${pv.mode === 'hardcore' ? 'HARDCORE' : 'RANK'} vs ${(o && o.opponent) || (opp && opp.name) || '?'}`, W / 2, 334, { size: 32, font: 'display', color: '#fff3c4', stroke: '#140a10', sw: 6 });
    if (!o) {
      text(ctx, pv.status === 'reporting' || pv.status === 'fighting' ? L('Waiting for the result from the server...', 'กำลังรอผลจากเซิร์ฟเวอร์...') : (pv.error || 'The server did not answer.'), W / 2, 470, { size: 28, font: 'body', weight: 800, color: '#ffb0a0', stroke: '#140a10', sw: 4, maxWidth: 1000 });
    } else if (nc) {
      text(ctx, L('Both players left the arena - nothing changes.', 'ผู้เล่นทั้งสองออกจากสนาม - ไม่มีอะไรเปลี่ยนแปลง'), W / 2, 470, { size: 28, font: 'body', weight: 800, color: '#e8dcc0', stroke: '#140a10', sw: 4 });
    } else if (o.mode === 'rank') {
      rankEmblem(ctx, o.scoreAfter, W / 2 - 380, 460, 110, this.t);
      sunIcon(ctx, W / 2 - 250, 450, 26);
      text(ctx, `${o.scoreBefore}`, W / 2 - 210, 452, { size: 54, font: 'display', color: '#e8dcc0', stroke: '#140a10', sw: 6, align: 'left' });
      text(ctx, '->', W / 2 + 10, 452, { size: 46, font: 'display', color: '#cfc2a8', stroke: '#140a10', sw: 5 });
      text(ctx, `${o.scoreAfter}`, W / 2 + 80, 452, { size: 64, font: 'display', color: SUN_COL, stroke: '#3a1a04', sw: 7, align: 'left' });
      text(ctx, `${o.delta >= 0 ? '+' : ''}${o.delta} Star Score`, W / 2, 532, { size: 38, font: 'display', color: o.delta > 0 ? '#9dff8a' : o.delta < 0 ? '#ff8a7a' : '#e8dcc0', stroke: '#140a10', sw: 6 });
      text(ctx, `${o.opponent || 'Opponent'} now has ${o.oppScoreAfter}`, W / 2, 582, { size: 24, font: 'body', weight: 800, color: '#cfc2a8', sw: 0 });
    } else {
      const items = (o.itemsWon && o.itemsWon.length) ? o.itemsWon : o.itemsLost || [];
      const won = !!(o.itemsWon && o.itemsWon.length);
      text(ctx, items.length ? (won ? 'ITEMS WON (sent to your Mailbox)' : 'ITEMS LOST') : L('No items dropped (the loser had nothing to drop)', 'ไม่มีของหล่น (ผู้แพ้ไม่มีของให้หล่น)'), W / 2, 420, { size: 30, font: 'display', color: won ? '#9dff8a' : '#ff9a8a', stroke: '#140a10', sw: 5 });
      let x = W / 2 - 360;
      items.forEach((e, i) => { const w = itemChip(ctx, e, x, 490 + Math.floor(i / 2) * 64, { size: 44 }); x += w + 20; if (i % 2 === 1) x = W / 2 - 360; });
    }
    if (o && o.reason && o.reason !== 'report') {
      const why = { forfeit: ['A player forfeited the fight.', 'มีผู้เล่นยอมแพ้'], left: ['A player left the arena: forfeit.', 'มีผู้เล่นออกจากสนาม: ถือว่าแพ้'], expired: ['The match expired.', 'การแข่งขันหมดเวลา'], implausible: ['The result looked wrong and was rejected.', 'ผลการแข่งขันผิดปกติจึงถูกปฏิเสธ'] }[o.reason];
      if (why) text(ctx, L(why[0], why[1]), W / 2, 640, { size: 22, font: 'body', weight: 800, color: '#ffb0a0', sw: 0 });
    }
    if (o && o.replayId) text(ctx, L('Replay saved - watch it any time in REPLAYS.', 'บันทึกรีเพลย์แล้ว - ดูได้ทุกเมื่อที่ REPLAYS'), W / 2, 690, { size: 22, font: 'body', weight: 800, color: '#9fd0ff', sw: 0 });
    const ok = this.rects.ok = { x: W / 2 + (o && o.replayId ? 20 : -160), y: 770, w: 320, h: 84 };
    iconButton(ctx, ok, 'OK', 'vs', { hot: P.in(ok), color: '#2e9447' });
    if (o && o.replayId) { const wr = this.rects.watchRes = { x: W / 2 - 340, y: 770, w: 320, h: 84 }; iconButton(ctx, wr, 'Watch Replay', 'replay', { hot: P.in(wr), color: '#3a5a8a', keyTok: 'W' }); }
    else this.rects.watchRes = null;
  }
}
