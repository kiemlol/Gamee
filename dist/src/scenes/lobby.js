// V4.2: mouse - click the "+" of an empty column -> hero picker (a CPU ally); click a CPU column -> change or remove it.
// V5.1: summons are NOT party members - the MAX_PARTY columns hold only the party; P1's summons (any number: floor LDS +
// "+1 Summon" pets) live in the teal SUMMON strip top-right (cards for <= 3 slots, compact head chips + "+N" beyond) and
// the summon picker (grid sized to the roster); locked heroes (profile.heroUnlocked, when META provides it) are hidden.
// LOADOUTS lobby (style_chars_select.png): 4 columns H1-H4. Any device joins with confirm/start; left/right
// picks a hero (each hero once), confirm = READY stamp, back = unready / leave. A joined player adds a CPU ally
// with Ult (Q / Num3 / Y, or C) and removes the last one with Interact/Dash/X (E / Num0 / X, or X key).
// V4.3: up to MAX_PARTY (config.js, 8) columns: the classic 4 full-height columns while fewer than 4 are taken, then a
// compact grid of 2 rows (MAX_PARTY / 2 cells each) with every slot H1..H8 (colours from config PLAYER_COLORS). Humans
// join with kb1 / kb2 / pad0-3 (MAX_HUMANS 6); the other seats are CPU allies or summons (click a "+").
// Everybody ready -> COUNT 3..1 -> difficulty. Debug/URL: ?bots=N pre-adds CPUs, ?join=kb1,kb2 pre-joins humans.
// PARTY CAP (user 2026-10-20: "เริ่มต้นมา จะให้ผู้เล่น พาขุนพลเข้า loadouts ได้มากสุดแค่ 3 ตัวเท่านั้น รวมผู้เล่น ตัวที่ 4 ถึง 8 ต้องใช้ค่า
// LDS มีแจ้งเตือนผู้เล่น เป็น popup"): partyCap() = config partyBase() (3, P1 included) + 1 column per whole LDS point of
// P1's hero (profile.partySlots: the same floor LDS + "+1 Summon" pets as summonSlots), max MAX_PARTY; guests = partyBase.
// Columns >= seatCap() draw a padlock ("Needs LDS n", "LDS x.xx / n.00"); clicking one, or adding a CPU ally past the cap
// (Q / C / ult / "+" / picker), opens the LOCK popup (this.lock, OK button). CPU hero allies are capped; real humans
// (own keyboard / pad) may still join up to MAX_H past it (they bump CPU allies first): seats = max(cap, humans).
// Re-seated parties (g.lobby prev, ?bots=N, the tutorial partner) are trimmed to the cap; a P1 hero change that lowers
// the cap only marks the extra CPU allies ("Over the LDS cap") and drops them when the countdown starts.
// V2: coming from the camp hub, P1 is the active adventurer (their device + hero, name on the tag strip); Back on an
// un-ready P1 returns to the camp. The roster strip shows all 9 heroes.
// V3 (GDD_V3 §6): every slot carries a `build` (P1 = the profile's hero build, guests / CPUs level 1) shown as the hero
// level + real stats + pet; P1 with floor(LDS) >= 1 picks up to that many of their OTHER heroes as Summons (K / RB or
// click the teal SUMMON cards: game.lobbySummons -> run.summons via profile.stampRun); the countdown needs 1 Stamina.
import { localHero } from '../game/hero_names.js';
import { isJobHero } from '../data/jobs.js';   // main jobs: one per adventurer, never a random / collectible hero
import { heroDrawScale } from '../data/heroes.js';
/** EYE-LINE size rule in the picker tiles: hero height relative to Milo (108) -> every face sits at the same height. */
const tileK = (id) => heroDrawScale(id) * 110 / 108;
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { text, drawSprite, drawShadow, panel, glow, vignette, wrapText, wrapHeight, roundRect, rgba, measure } from '../core/render.js';
import { header, partyColor } from '../core/ui.js';
import { MAX_PARTY, MAX_HUMANS } from '../data/config.js';
import { Particles } from '../core/particles.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { animFrame, drawAnim, actionU } from '../core/anim.js';
import { drawActor } from '../core/rig.js';
import { HEROES, HERO_ORDER as ALL_ORDER } from '../data/heroes.js';
import {
  activeProfile, updateProfile, heroBuild, guestBuild, summonSlots, heroData, canAdventure, tickStamina, staminaNextMs, fmtCountdown, STAMINA_MAX,
  partySlots,
} from '../game/profile.js';
import { STAT_RULES } from '../game/stats.js';   // ldsPerLuk for the party-cap LOCK popup text (user 2026-10-20)
import * as PROF from '../game/profile.js';   // V5.1: heroUnlocked (META, optional)
import { exploreLockBadge } from './explore_lock.js';   // V8: locked Explore heroes in the hero picker
import { isAway } from '../game/expedition.js';
import { computeStats, withShrine } from '../game/stats.js';
import { classBadge } from './hero_class.js';
import { drawPet } from '../game/pet.js';
import { PETS } from '../data/pets.js';
import { heroHead, levelPill, staminaBar } from './hub_ui.js';
import { pillButton } from './hub_items.js';
import { T as descT } from './codex_text.js';   // descriptions: Thai in Thai mode (labels stay English)
import {
  screenBg, chunky, cream, ink, chevron, spotlight, crown, tagStrip, stamp, medallion, glyph, drawKeys, keysWidth,
  promptTok, hintRow, deviceName, Motes, INK, INK_SOFT,
} from './screens_ui.js';

const CLASSIC = Math.min(4, MAX_PARTY);   // full-height columns of the classic layout
const MAX_H = Math.min(MAX_HUMANS, MAX_PARTY);
const GRID = { top: 104, bottom: 1040, rows: 2 };   // compact grid (5+ columns)
const HERO_ORDER = ALL_ORDER.filter((id) => HEROES[id]);
const COUNT_FROM = 3;

function addTok(dev) { return promptTok(dev, 'ult'); }
const SUMMON_COL = '#3ad0c0';
function summonAction(dev) { return input.isPad(dev) ? 'interact' : 'skill'; }
function removeAction(dev) { return input.isPad(dev) ? 'attack' : dev === 'kb2' ? 'dash' : 'interact'; }
export const LOCK_COL = '#ffcf4a';
/** Party-cap padlock centred on (x, y), s = height in px (user 2026-10-20; also the PvP Team Setup locks, scenes/pvplobby.js). */
export function padlock(ctx, x, y, s, color = LOCK_COL) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 26, s / 26); ctx.translate(0, -2.5);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6.5, 2); ctx.lineTo(-6.5, -3); ctx.arc(0, -3, 6.5, Math.PI, 0); ctx.lineTo(6.5, 2);
  ctx.lineWidth = 6; ctx.strokeStyle = '#2a1406'; ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = '#e8e0d0'; ctx.stroke();
  roundRect(ctx, -10, 0, 20, 15, 3.5); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#2a1406'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-7.5, 2, 15, 3);
  ctx.fillStyle = '#2a1406'; ctx.beginPath(); ctx.arc(0, 6.5, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-1.1, 6.5, 2.2, 5);
  ctx.restore();
}

export default class LobbyScene {
  constructor(game) {
    this.game = game; this.t = 0; this.slots = []; this.count = -1; this.lastTick = 0;
    this.parts = new Particles(); this.motes = new Motes(26, { colors: ['#ffd890', '#ffb060'], size: 0.8 });
    this.summons = []; this.spick = null; this.msg = null; this.summonRects = [];
    this.hpick = null; this.colRects = []; this.sumSlots = {};
    this.lock = null;   // party-cap LOCK popup {col, t, ok, panel} (user 2026-10-20)
  }
  enter(params = {}) {
    const g = this.game;
    g.audio.music('title');
    this.profile = activeProfile(g);
    this.home = this.profile ? 'hub' : 'title';
    const prev = Array.isArray(g.lobby) ? g.lobby : null;
    this.summons = Array.isArray(g.lobbySummons) ? g.lobbySummons.slice() : [];
    if (this.profile && (params.from === 'hub' || !prev || !prev.length)) {
      // P1 = the adventurer from the camp; CPU allies from the last party come along again
      const live = input.connected();
      const dev = live.includes(params.hostDev) ? params.hostDev : 'kb1';
      const idx = Math.max(0, HERO_ORDER.indexOf(this.profile.heroId));
      const p1 = this.mkSlot(dev, false, idx, false);
      p1.profile = true;
      this.slots.push(p1);
      // friends from the last party stay seated (un-ready) if their device is still here
      if (prev) for (const p of prev) {
        if (p.isBot || p.profile || p.dev === dev || !live.includes(p.dev) || this.slots.length >= MAX_PARTY || this.humans().length >= MAX_H) continue;
        this.slots.push(this.mkSlot(p.dev, false, this.freeHero(Math.max(0, HERO_ORDER.indexOf(p.heroId))), false));
      }
      const bots = prev ? prev.filter((p) => p.isBot).length : Math.max(0, Math.min(MAX_PARTY - 1, +(g.params.bots || 0)));
      for (let i = 0; i < bots && this.slots.length < MAX_PARTY; i++) this.addBot(true);
      // tutorial partner (profile.partner, game/tutorial.js): the very first adventure seats Milo as a CPU ally
      const partner = this.profile.partner;
      if (!prev && partner && HEROES[partner] && HERO_ORDER.includes(partner) && this.owns(partner) && partner !== this.profile.heroId && this.slots.length < this.seatCap() && !this.slots.some((s) => s.heroId === partner)) {   // (bug 2026-11-06: an old save's partner Milo is out of the game -> HERO_ORDER -1 = a CPU seat with no hero)
        const s = this.mkSlot(this.nextBotDev(), true, HERO_ORDER.indexOf(partner), true); s.readyT = this.t; this.slots.push(s);
      }
    } else if (prev && prev.length) {
      // coming back from the difficulty screen: keep the party, humans un-ready
      const live = input.connected();
      for (const p of prev) {
        if (this.slots.length >= MAX_PARTY) break;
        if (!p.isBot && !live.includes(p.dev)) continue; // that gamepad is gone
        let idx = Math.max(0, HERO_ORDER.indexOf(p.heroId));
        if ((p.isBot || p.profile) && this.profile && !this.owns(HERO_ORDER[idx])) {   // not owned (e.g. old party): swap or drop
          idx = this.freeHero(idx, 1, null, true);
          if (idx < 0) continue;
        }
        const sl = this.mkSlot(p.dev, !!p.isBot, idx, !!p.isBot);
        if (p.profile && this.profile) sl.profile = true;
        this.slots.push(sl);
      }
    } else {
      const join = String(g.params.join || '').split(',').map((s) => s.trim()).filter((d) => d && !d.startsWith('bot'));
      for (const d of join) if (this.slots.length < MAX_PARTY) this.slots.push(this.mkSlot(d, false, this.freeHero(this.slots.length * 2 % HERO_ORDER.length), g.params.ready === '1'));
      const bots = Math.max(0, Math.min(MAX_PARTY - 1, +(g.params.bots || 0)));
      for (let i = 0; i < bots && this.slots.length < MAX_PARTY; i++) this.addBot(true);
    }
    this.trimParty();   // party cap (user 2026-10-20): a re-seated party never starts over the LDS cap
    // debug / screenshots: ?pick=hero opens the "+" hero picker on the first empty column
    if (g.params && g.params.pick === 'hero' && this.columns().length < this.seatCap()) this.openHeroPick(this.columns().length);
  }
  // ------------------------------------------------------------------ party cap (LDS, user 2026-10-20)
  /** P1's party slots: {cap, base, extra, lds, max} (profile.partySlots; guests / no P1: partyBase only). */
  capInfo() {   // cached per step (computeStats is not free; render asks once per column)
    const p1 = this.p1(), key = (this.profile && p1 ? p1.heroId : '-') + '@' + this.t;
    if (this._capKey !== key) { this._capKey = key; this._cap = this.profile && p1 ? partySlots(this.profile, p1.heroId) : partySlots(null, null); }
    return this._cap;
  }
  /** Heroes the party may hold (P1 included): partyBase() + floor LDS (+ "+1 Summon" pets), max MAX_PARTY. */
  partyCap() { return this.capInfo().cap; }
  /** Seats right now: the cap, or more when more real humans joined (humans may always join, up to MAX_H). */
  seatCap() { return Math.min(MAX_PARTY, Math.max(this.partyCap(), this.humans().length)); }
  /** Column i is behind the LDS padlock (empty and past seatCap). */
  colLocked(i) { return i >= this.seatCap() && i < MAX_PARTY && !this.slots[i]; }
  /** Drop the last CPU allies until the party fits the seats (re-seat / countdown start). -> number dropped. */
  trimParty() {
    let n = 0;
    while (this.slots.length > this.seatCap()) {
      const i = this.slots.map((s) => s.isBot).lastIndexOf(true);
      if (i < 0) break;
      this.slots.splice(i, 1); n++;
    }
    return n;
  }
  /** Add a CPU ally, or open the LOCK popup when the next column is behind the LDS padlock. */
  tryAddBot() {
    const n = this.slots.length;
    if (n >= this.seatCap() && n < MAX_PARTY) { this.openLock(n); return false; }
    return this.addBot();
  }
  /** The LOCK popup for party column `col` (0-based). */
  openLock(col) {
    this.lock = { col: Math.max(0, Math.min(MAX_PARTY - 1, col | 0)), t: 0, ok: null, panel: null };
    this.hpick = null; this.spick = null;
    this.game.audio.sfx('ui_back', { vol: 0.6 }); this.game.audio.sfx('ui_card', { vol: 0.5 });
  }
  /** LDS a column needs: slot k (1-based) needs k - base whole LDS points. */
  ldsNeed(col) { return Math.max(1, col + 1 - this.capInfo().base); }
  /** Popup text (English; th_ui.js rules translate it). */
  lockText(col) {
    // army rule (user): 9 seats + 1 per +1 Summon pet, max MAX_PARTY - LDS no longer opens seats (profile.js partySlots)
    return `Party slot ${col + 1} is locked. Each +1 Summon pet opens one more slot (up to ${MAX_PARTY}).`;
  }
  /** LOCK popup: OK / any confirm / back / click closes it. */
  updateLock(dt) {
    const g = this.game, L = this.lock, mm = input.menuAny();
    L.t += dt;
    if (L.t < 0.15) return;
    let key = mm.confirm || mm.back || input.menu('kb1').click;
    for (const dev of input.connected()) { const m = input.menu(dev); if (m.confirm || m.back || m.start) key = true; }
    if (key) { this.lock = null; g.audio.sfx('ui_confirm', { vol: 0.7 }); }
  }
  mkSlot(dev, isBot, heroIdx, ready) {
    return { dev, isBot, heroIdx, heroId: HERO_ORDER[heroIdx], prevId: null, dir: 1, changeT: -9, ready, readyT: ready ? -9 : -1, joinT: this.t, bump: 0 };
  }
  taken(id, self) { return this.slots.some((s) => s !== self && s.heroId === id); }
  /** V8: an Explore hero (HEROES[id].unlock 'explore') this adventurer has not recruited yet: shown with an "Explore"
   *  lock in the hero picker, skipped when cycling heroes and hidden from the roster strips. */
  exploreLocked(id) { const h = HEROES[id]; if (h && isJobHero(id)) return !(this.profile && PROF.heroUnlocked(this.profile, id));   // main jobs: only your own
    return !!(h && h.unlock === 'explore' && this.profile && !PROF.heroUnlocked(this.profile, id)); }
  /** Heroes a slot can cycle through / the roster strips show (V8: minus the locked Explore heroes). */
  rosterIds() { return HERO_ORDER.filter((id) => !this.exploreLocked(id) && (!this.profile || !PROF.heroUnlocked || PROF.heroUnlocked(this.profile, id))); }
  /** Does the adventurer own this hero (MyBook / job / Explore)? Guests (no profile) own everyone. */
  owns(id) { return !this.profile || typeof PROF.heroUnlocked !== 'function' || !!PROF.heroUnlocked(this.profile, id); }
  /** own = only heroes the adventurer owns (CPU allies + P1): -1 when none is free. */
  freeHero(from = 0, dir = 1, self = null, own = false) {
    const n = HERO_ORDER.length;
    for (let k = 0; k < n; k++) {
      const idx = (((from + k * dir) % n) + n) % n;
      if (!this.taken(HERO_ORDER[idx], self) && !this.exploreLocked(HERO_ORDER[idx]) && (!own || this.owns(HERO_ORDER[idx]))) return idx;
    }
    return own ? -1 : ((from % n) + n) % n;
  }
  nextBotDev() { for (let i = 0; i < MAX_PARTY; i++) if (!this.slots.some((s) => s.dev === 'bot' + i)) return 'bot' + i; return 'bot' + (MAX_PARTY - 1); }
  addBot(silent = false) {
    if (this.slots.length >= this.seatCap()) return false;   // party cap (LDS, user 2026-10-20)
    let idx = this.freeHero((this.slots.length * 2 + 1) % HERO_ORDER.length, 1, null, true);   // CPU allies: owned heroes only
    if (idx < 0) return false;
    // V5.1: a new CPU ally prefers a hero that is not one of P1's summons (else that summon would be dropped)
    for (let k = 0; k < HERO_ORDER.length && this.summons.includes(HERO_ORDER[idx]); k++) {
      const nx = this.freeHero(idx + 1, 1, null, true);
      if (nx < 0 || nx === idx) break;
      idx = nx;
    }
    const s = this.mkSlot(this.nextBotDev(), true, idx, true);
    s.readyT = this.t;
    this.slots.push(s);
    if (!silent) { this.game.audio.sfx('ui_confirm'); this.game.audio.sfx('holy', { vol: 0.35 }); this.burst(this.slots.length - 1, 'magic'); }
    return true;
  }
  removeBot() {
    const i = this.slots.map((s) => s.isBot).lastIndexOf(true);
    if (i < 0) return false;
    this.slots.splice(i, 1);
    this.game.audio.sfx('ui_back');
    return true;
  }
  burst(col, kind = 'confetti') {
    const c = this.cell(col), x = c.x + c.w / 2, y = c.compact ? c.y + 200 : 420;
    if (kind === 'confetti') this.parts.burst('confetti', x, y, 34, { r: 60 });
    else this.parts.burst(kind, x, y - 40, 22, { r: 90 });
  }
  /** V4.3 layout: classic (CLASSIC full-height columns) until 4 columns are taken, then the compact MAX_PARTY grid. */
  layout() {
    const n = this.columns().length;
    if (MAX_PARTY <= 4 || n < 4) return { n: CLASSIC, compact: false, perRow: CLASSIC, cw: W / CLASSIC, ch: H };
    const perRow = Math.ceil(MAX_PARTY / GRID.rows);
    return { n: MAX_PARTY, compact: true, perRow, cw: W / perRow, ch: (GRID.bottom - GRID.top) / GRID.rows };
  }
  /** Screen rect of column i: {x, y, w, h, compact}. */
  cell(i, L = this._lay || this.layout()) {
    if (!L.compact) return { x: i * L.cw, y: 0, w: L.cw, h: H, compact: false };
    const r = Math.floor(i / L.perRow), c = i % L.perRow;
    return { x: c * L.cw, y: GRID.top + r * L.ch, w: L.cw, h: L.ch, compact: true };
  }
  humans() { return this.slots.filter((s) => !s.isBot); }
  partyList() { return this.slots.map((s, i) => ({ heroId: s.heroId, dev: s.dev, isBot: s.isBot, colorIdx: i, profile: !!s.profile, build: this.buildOf(s) })); }
  // user 2026-10-20: CPU allies are the adventurer's OWN heroes (level, stats, gear, pet), not Lv 1 starter copies
  buildOf(s) { return (s.profile || s.summon || (s.isBot && this.owns(s.heroId))) && this.profile ? heroBuild(this.profile, s.heroId) : guestBuild(s.heroId); }
  p1() { return this.slots.find((sl) => sl.profile) || null; }
  summonMax() { const p1 = this.p1(); return p1 && this.profile ? summonSlots(this.profile, p1.heroId) : 0; }
  /** V5.1: can the adventurer summon this hero? (profile.heroUnlocked when META provides it, else every hero) */
  unlocked(id) {
    if (this.profile && isAway(this.profile, id)) return false;   // Expeditions: heroes out exploring cannot be summoned
    const f = PROF.heroUnlocked; return !this.profile || typeof f !== 'function' || !!f(this.profile, id);
  }
  /** Heroes P1 may summon right now: not in the party, unlocked. */
  summonable() { return HERO_ORDER.filter((id) => !this.slots.some((sl) => sl.heroId === id) && this.unlocked(id)); }
  /** Drop summons that are now in the party, locked or over the slot count. */
  fixSummons() {
    const max = this.summonMax();
    this.summons = this.summons.filter((id, k) => HEROES[id] && !this.slots.some((sl) => sl.heroId === id) && this.summons.indexOf(id) === k && this.unlocked(id)).slice(0, max);
  }
  say(s, color = '#ffe08a') { this.msg = { s, t: 2.6, color }; }
  openSummons(dev) {
    const g = this.game, max = this.summonMax();
    if (max < 1) { g.audio.sfx('ui_back', { vol: 0.6 }); this.say('Summons need a +1 Summon item: equip a Summon pet (Kitten, Raccoon, Panda) to call a friend!', '#9ff0e6'); return; }
    const ids = this.summonable();
    this.spick = { dev, ids, sel: 0, t: 0, rects: [], cols: 5 };
    g.audio.sfx('ui_card');
  }
  updateSummonPick(dt) {
    const g = this.game, sp = this.spick, m = input.menu(sp.dev), mm = input.menuAny(), ptr = input.mouse;
    sp.t += dt;
    const n = sp.ids.length + 1, cols = sp.cols || 5;   // + Done (V5.1: cols set by renderSummonPick)
    const mv = (d) => { sp.sel = Math.max(0, Math.min(n - 1, sp.sel + d)); g.audio.sfx('ui_move'); };
    if (m.left || mm.left) mv(-1);
    if (m.right || mm.right) mv(1);
    if (m.up || mm.up) mv(-cols);
    if (m.down || mm.down) mv(sp.sel + cols < n ? cols : n - 1 - sp.sel);
    const mk = input.menu('kb1');
    const hit = sp.rects.findIndex((r) => ptr.x >= r.x && ptr.x <= r.x + r.w && ptr.y >= r.y && ptr.y <= r.y + r.h);
    if (hit >= 0 && input.frame - (ptr.lastMove || -999) < 3) sp.sel = hit;
    let go = (m.confirm || mm.confirm) && sp.t > 0.15;
    if (mk.click && hit >= 0) { sp.sel = hit; go = true; }
    if ((m.back || mm.back) && sp.t > 0.1) { this.spick = null; g.audio.sfx('ui_back'); return; }
    if (!go) return;
    if (sp.sel >= sp.ids.length) { this.spick = null; g.audio.sfx('ui_confirm'); return; }
    const id = sp.ids[sp.sel], i = this.summons.indexOf(id), max = this.summonMax();
    if (i >= 0) { this.summons.splice(i, 1); g.audio.sfx('ui_back'); }
    else if (this.summons.length < max) { this.summons.push(id); g.audio.sfx('holy', { vol: 0.6 }); g.audio.sfx('ui_confirm'); }
    else { g.audio.sfx('ui_back', { vol: 0.6 }); this.say(`Only ${max} summon slot${max > 1 ? 's' : ''} (+1 Summon items). Remove one first.`, '#9ff0e6'); }
  }
  leader() { return this.humans()[0] || null; }
  /** AUTO adventure (game/autoplay.js, user 2026-10-20): READY P1 like a confirm press (pickers close). false = no
   *  Stamina (AUTO stops instead of re-readying forever). */
  autoReady() {
    const g = this.game, s = this.p1();
    if (!s) return false;
    if (this.profile && !canAdventure(g, this.profile)) { this.say(`Out of Stamina! +1 in ${fmtCountdown(staminaNextMs(this.profile))}`, '#7fe8ff'); return false; }
    this.hpick = null; this.spick = null; this.lock = null;
    if (!s.ready) {
      s.ready = true; s.readyT = this.t; s.bump = 1;
      g.audio.sfx('ui_confirm'); g.audio.sfx('hit_heavy', { vol: 0.55 });
      this.burst(this.slots.indexOf(s), 'confetti');
    }
    return true;
  }

  // ------------------------------------------------------------------ V4.2 mouse: click a column to add / change allies
  /** What each column shows: the party slots, then empty "+" columns (MAX_PARTY total). V5.1: summons are not party
   *  members and no longer take columns (SUMMON strip, renderSummonStrip). */
  columns() { return this.slots.slice(0, MAX_PARTY); }
  /** Which way a hero picked from an empty "+" joins (V5.1: always a CPU ally; summons use the SUMMON strip). */
  addMode() { return this.slots.length < this.seatCap() ? 'cpu' : null; }   // party cap: past it = the LOCK popup
  /** Open the hero picker for column `col`: target null = add, else the CPU / summon slot to change or remove. */
  openHeroPick(col, target = null) {
    const g = this.game;
    const mode = target ? (target.summon ? 'summon' : 'cpu') : this.addMode();
    if (!mode && this.slots.length < MAX_PARTY) { this.openLock(Math.max(col, this.slots.length)); return; }   // party cap (LDS)
    if (!mode) { g.audio.sfx('ui_back', { vol: 0.6 }); this.say(`The party is full (${MAX_PARTY} heroes).`); return; }
    // user: the picker only lists heroes this adventurer owns (locked / not-found-yet heroes are hidden)
    const ids = HERO_ORDER.filter((id) => !this.slots.some((sl) => sl.heroId === id) && !this.summons.includes(id) && this.unlocked(id));
    this.hpick = { col, target, mode, ids, sel: 0, t: 0, rects: [], dev: (this.p1() || this.leader() || { dev: 'kb1' }).dev };
    g.audio.sfx('ui_card');
  }
  hitRect(rects, x, y) { return rects.findIndex((r) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h); }
  updateHeroPick(dt) {
    const g = this.game, hp = this.hpick, m = input.menu(hp.dev), mm = input.menuAny(), ptr = input.mouse;
    hp.t += dt;
    const extra = hp.target ? ['__remove', '__cancel'] : ['__cancel'];
    const opts = hp.ids.concat(extra), n = opts.length, cols = hp.cols || 5;   // V8: cols set by renderHeroPick
    const mv = (d) => { hp.sel = Math.max(0, Math.min(n - 1, hp.sel + d)); g.audio.sfx('ui_move'); };
    if (m.left || mm.left) mv(-1);
    if (m.right || mm.right) mv(1);
    if (m.up || mm.up) mv(-cols);
    if (m.down || mm.down) mv(hp.sel + cols < n ? cols : n - 1 - hp.sel);
    const hit = this.hitRect(hp.rects, ptr.x, ptr.y);
    if (hit >= 0 && input.frame - (ptr.lastMove || -999) < 3) hp.sel = hit;
    let go = (m.confirm || mm.confirm) && hp.t > 0.15;
    if (input.menu('kb1').click && hp.t > 0.1) {
      if (hit >= 0) { hp.sel = hit; go = true; }
      else if (!hp.panel || this.hitRect([hp.panel], ptr.x, ptr.y) < 0) { this.hpick = null; g.audio.sfx('ui_back'); return; }
    }
    if ((m.back || mm.back) && hp.t > 0.1) { this.hpick = null; g.audio.sfx('ui_back'); return; }
    if (!go) return;
    const id = opts[hp.sel];
    if (this.exploreLocked(id)) {   // V8: not recruited yet - the picker stays open
      g.audio.sfx('ui_back', { vol: 0.6 }); hp.shake = 0.4;
      this.say('This hero is still unknown: find them in Explore (Bonds 100% = joins your party)', '#ffb0d0');
      return;
    }
    this.hpick = null;
    if (id === '__cancel') { g.audio.sfx('ui_back'); return; }
    this.applyPick(hp, id);
  }
  applyPick(hp, id) {
    const g = this.game, tg = hp.target;
    if (id === '__remove') {
      if (tg.summon) { const k = this.summons.indexOf(tg.heroId); if (k >= 0) this.summons.splice(k, 1); }
      else { const k = this.slots.indexOf(tg); if (k >= 0) this.slots.splice(k, 1); }
      g.audio.sfx('ui_back');
      return;
    }
    const idx = HERO_ORDER.indexOf(id);
    if (tg && tg.summon) {
      const k = this.summons.indexOf(tg.heroId);
      if (k >= 0) this.summons[k] = id; else this.summons.push(id);
    } else if (tg) {
      tg.prevId = tg.heroId; tg.heroIdx = idx; tg.heroId = id; tg.dir = 1; tg.changeT = this.t;
    } else if (hp.mode === 'summon') {
      if (this.summons.length < this.summonMax()) this.summons.push(id);
    } else {
      if (!this.addBot(true)) { g.audio.sfx('ui_back', { vol: 0.6 }); return; }
      const s = this.slots[this.slots.length - 1];
      s.heroIdx = idx; s.heroId = id;
    }
    g.audio.sfx('ui_confirm'); g.audio.sfx('holy', { vol: 0.5 });
    const col = this.columns().findIndex((c) => c.heroId === id);
    if (col >= 0) this.burst(col, 'magic');
  }
  /** Mouse clicks on the columns: "+" of an empty column -> picker (add); a CPU / summon column -> picker (change). */
  updateColumnClicks() {
    if (!input.menu('kb1').click || this.t < 0.3) return false;
    const i = this.hitRect(this.colRects.map((c) => c && c.r), input.mouse.x, input.mouse.y);
    if (i < 0) return false;
    const c = this.colRects[i];
    if (c.locked) { this.openLock(i); return true; }   // party cap: a padlocked column (user 2026-10-20)
    // no human seated yet (title -> lobby): the mouse belongs to keyboard 1, so it joins first
    if (!this.humans().length && !c.slot) {
      if (this.slots.some((s) => s.dev === 'kb1')) return false;
      const s = this.mkSlot('kb1', false, this.freeHero(0), false);
      this.slots.unshift(s);
      this.game.audio.sfx('ui_confirm'); this.burst(0, 'holy');
      return true;
    }
    this.openHeroPick(i, c.slot || null);
    return true;
  }

  update(dt) {
    const g = this.game;
    this.t += dt;
    this.parts.update(dt); this.motes.update(dt);
    for (const s of this.slots) s.bump = Math.max(0, s.bump - dt * 4);
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    this.fixSummons();
    if (this.lock) { this.updateLock(dt); return; }   // party-cap LOCK popup (user 2026-10-20)
    if (this.spick) { this.updateSummonPick(dt); return; }
    if (this.hpick) { this.updateHeroPick(dt); return; }
    if (this.updateColumnClicks()) return;
    // V3 summons: P1's Skill (keyboards) / Interact (pads) or a click on the SUMMON strip
    const p1 = this.p1();
    if (p1 && !p1.ready && this.t > 0.3) {
      const st1 = input.state(p1.dev), mk = input.menu('kb1');
      const clickS = mk.click && this.summonRects.some((r) => input.mouse.x >= r.x && input.mouse.x <= r.x + r.w && input.mouse.y >= r.y && input.mouse.y <= r.y + r.h);
      if (st1[summonAction(p1.dev) + 'P'] || clickS) { this.openSummons(p1.dev); return; }
    }
    // joins: any real device not in a column
    for (const dev of input.connected()) {
      if (this.slots.some((s) => s.dev === dev)) continue;
      const m = input.menu(dev);
      if (!(m.confirm || (m.start && !m.back))) continue;
      if (this.humans().length >= MAX_H) break;
      // a human always gets a seat: bump the last CPU (party cap, user 2026-10-20: seats = max(LDS cap, humans))
      if (this.slots.length >= Math.min(MAX_PARTY, Math.max(this.partyCap(), this.humans().length + 1))) this.removeBot();
      const nh = this.humans().length;
      const s = this.mkSlot(dev, false, this.freeHero(nh * 2 % HERO_ORDER.length), false);
      this.slots.splice(nh, 0, s);
      g.audio.sfx('ui_confirm'); g.audio.sfx('pickup', { vol: 0.6 });
      input.rumble(dev, 0.4, 120);
      this.burst(nh, 'holy');
    }
    // keyboard shortcuts for CPU allies (C add / X remove) once somebody joined
    if (this.humans().length) {
      if (input.pressedKey('KeyC')) this.tryAddBot();   // past the LDS cap: LOCK popup
      if (input.pressedKey('KeyX')) this.removeBot();
    }
    let left = false;
    for (const s of this.slots.slice()) {
      if (s.isBot) continue;
      if (s.joinT === this.t) continue;
      const m = input.menu(s.dev), st = input.state(s.dev);
      if (st.ultP) { if (!this.tryAddBot() && !this.lock) g.audio.sfx('ui_back', { vol: 0.5 }); }
      if (this.lock) return;
      if (st[removeAction(s.dev) + 'P']) this.removeBot();
      if (!s.ready) {
        if (m.left || m.right) {
          const dir = m.right ? 1 : -1;
          const idx = this.freeHero(s.heroIdx + dir, dir, s, !!s.profile);   // the adventurer cycles only owned heroes
          if (idx >= 0 && idx !== s.heroIdx) {
            s.prevId = s.heroId; s.heroIdx = idx; s.heroId = HERO_ORDER[idx]; s.dir = dir; s.changeT = this.t;
            g.audio.sfx('ui_move');
          }
        }
        if (m.confirm && this.t - s.joinT > 0.15) {
          s.ready = true; s.readyT = this.t; s.bump = 1;
          g.audio.sfx('ui_confirm'); g.audio.sfx('hit_heavy', { vol: 0.55 });
          input.rumble(s.dev, 0.6, 160);
          this.burst(this.slots.indexOf(s), 'confetti');
        } else if (m.back) {
          if (s.profile) { g.audio.sfx('ui_back'); g.lobby = this.partyList(); g.goto(this.home, { from: 'lobby' }); this.count = 99; return; }
          this.slots.splice(this.slots.indexOf(s), 1);
          g.audio.sfx('ui_back');
          left = true;
        }
      } else if (m.back) { s.ready = false; s.readyT = -1; g.audio.sfx('ui_back'); }
    }
    // nobody here -> back to the title
    if (!left && !this.humans().length && this.t > 0.3) {
      const m = input.menuAny();
      if (m.back) { g.audio.sfx('ui_back'); g.goto(this.home, { from: 'lobby' }); return; }
    }
    // everybody ready -> COUNT down
    const hs = this.humans();
    if (hs.length && hs.every((s) => s.ready)) {
      if (this.count < 0) {
        this.count = COUNT_FROM; this.lastTick = COUNT_FROM;
        const cut = this.trimParty();   // P1 changed to a hero with less LDS: the extra CPU allies stay home
        if (cut) this.say(`Party trimmed to ${this.slots.length} heroes (LDS cap).`, LOCK_COL);
      }
      this.count -= dt;
      if (Math.ceil(this.count) < this.lastTick && this.count > 0) { this.lastTick = Math.ceil(this.count); g.audio.sfx('ui_move', { pitch: 1.4 }); }
      if (this.count <= 0 && this.profile && this.p1() && !canAdventure(g, this.profile)) {
        // V3: no stamina -> nobody leaves; P1 un-readies
        const p1s = this.p1(); p1s.ready = false; p1s.readyT = -1; this.count = -1;
        g.audio.sfx('ui_back'); this.say(`Out of Stamina! +1 in ${fmtCountdown(staminaNextMs(this.profile))}`, '#7fe8ff');
        return;
      }
      if (this.count <= 0) {
        const players = this.partyList();
        g.lobbySummons = this.summons.slice(0, this.summonMax());
        g.lobby = players;
        const p1 = this.slots.find((sl) => sl.profile);
        if (p1 && this.profile && p1.heroId !== this.profile.heroId) updateProfile(g, this.profile.id, { heroId: p1.heroId });
        g.audio.sfx('blessing');
        g.goto('difficulty', { players });
        this.count = 99;
      }
    } else this.count = -1;
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t;
    screenBg(ctx, 'bg/old_well_village', 0.8, { zoom: 1.08 });
    const L = this._lay = this.layout();
    // dark wooden column dividers (V4.3 compact grid: + a row divider)
    for (let i = 1; i < L.perRow; i++) {
      const x = i * L.cw;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - 5, 96, 10, L.compact ? GRID.bottom - 96 : H);
      ctx.fillStyle = 'rgba(255,220,160,0.06)'; ctx.fillRect(x + 5, 96, 2, L.compact ? GRID.bottom - 96 : H);
    }
    if (L.compact) for (let r = 1; r < GRID.rows; r++) {
      const y = GRID.top + r * L.ch;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, y - 5, W, 10);
      ctx.fillStyle = 'rgba(255,220,160,0.06)'; ctx.fillRect(0, y + 5, W, 2);
    }
    this.motes.render(ctx, 0.6);
    const cols = this.columns();
    this.colRects = [];
    for (let i = 0; i < L.n; i++) {
      const s = cols[i], c = this.cell(i, L);
      const locked = !s && this.colLocked(i);   // party cap: padlocked column (LDS, user 2026-10-20)
      if (c.compact) { if (s) this.renderSlotCompact(ctx, s, i, c); else if (locked) this.renderLocked(ctx, i, c); else this.renderEmptyCompact(ctx, i, c); }
      else if (s) this.renderSlot(ctx, s, i, c); else if (locked) this.renderLocked(ctx, i, c); else this.renderEmpty(ctx, i, c);
      if (s && s.isBot && i >= this.seatCap()) this.renderOverCap(ctx, i, c);
      // V4.2 click targets: the "+" circle of an empty column, the whole card of a CPU / summon column
      const cx = c.x + c.w / 2, py = c.compact ? c.y + 190 : 420, pr = c.compact ? 86 : 110;
      if (locked) this.colRects[i] = { r: c.compact ? { x: c.x + 12, y: c.y + 8, w: c.w - 24, h: c.h - 16 } : { x: c.x + 30, y: 112, w: c.w - 60, h: 880 }, slot: null, locked: true };
      else if (!s) this.colRects[i] = { r: { x: cx - pr, y: py - pr, w: pr * 2, h: pr * 2 }, slot: null };
      else if (s.isBot) this.colRects[i] = { r: c.compact ? { x: c.x + 12, y: c.y + 8, w: c.w - 24, h: c.h - 16 } : { x: c.x + 30, y: 112, w: c.w - 60, h: 880 }, slot: s };
      else this.colRects[i] = null;
    }
    this.parts.render(ctx);
    vignette(ctx, 0.45);
    // header: LOADOUTS / COUNT n
    const counting = this.count > 0 && this.count < 50;
    const title = counting ? 'COUNT ' + Math.ceil(this.count) : 'LOADOUTS';
    header(ctx, null, 46, { h: 92 });
    const tw = 470, pulse = counting ? 1 + Math.max(0, (this.count % 1) - 0.7) * 0.5 : 1;
    panel(ctx, W / 2 - tw / 2, -6, tw, 104, 'wood', { seed: 9 });
    ctx.save(); ctx.translate(W / 2, 48); ctx.scale(pulse, pulse);
    chunky(ctx, title, 0, 0, 70, { gradient: counting ? ['#fff6c8', '#ffb020'] : ['#fff8d8', '#ffd76a'] });
    ctx.restore();
    // global footer
    const lead = this.leader();
    const hints = [];
    if (lead) {
      hints.push([[promptTok(lead.dev, 'ult')], 'Add HERO']);
      if (this.slots.some((s) => s.isBot)) hints.push([[promptTok(lead.dev, removeAction(lead.dev))], 'Remove HERO']);
      hints.push([[promptTok(lead.dev, 'back')], lead.profile && !lead.ready ? 'Back to camp' : 'Unready / Back']);
    } else hints.push([['Esc'], 'Back']);
    if (!this.spick && !this.hpick && !this.lock) hintRow(ctx, hints, { y: H - 26, size: 24 });
    this.renderSummonStrip(ctx);
    if (this.profile) { const st = tickStamina(this.profile); staminaBar(ctx, st.cur, STAMINA_MAX, 20, 22, 250, { h: 44 }); }
    if (this.spick) this.renderSummonPick(ctx);
    if (this.hpick) this.renderHeroPick(ctx);
    if (this.lock) this.renderLock(ctx);
    if (this.msg) {
      const ms = descT(this.msg.s);   // user 2026-10-20: lobby messages in Thai mode too (th_ui.js)
      const a = Math.min(1, this.msg.t * 3), w = Math.min(W - 80, measure(ctx, ms, 26, 'body', 800) + 60);
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(10,20,24,0.92)'; roundRect(ctx, W / 2 - w / 2, 118, w, 52, 26); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = this.msg.color; ctx.stroke();
      text(ctx, ms, W / 2, 145, { size: 26, font: 'body', weight: 800, color: this.msg.color, sw: 0, maxWidth: w - 40 });
      ctx.restore();
    }
  }

  /** Teal SUMMON strip (right of the header) — P1's summoned heroes. <= 3 slots: the classic 196 px cards (one per
   *  slot, "+" for free ones); more (V5.1, any number): a "SUMMONS k / max" label + compact head chips, one "+" chip for
   *  the free slots and a "+N" chip when the chips do not fit. Any click opens the summon picker. */
  renderSummonStrip(ctx) {
    this.summonRects = [];
    const p1 = this.p1();
    if (!p1 || !this.profile) return;
    const t = this.t, max = this.summonMax(), y = 6, R = W - 24, L0 = W / 2 + 255;
    if (max < 1) {
      const r = { x: R - 196, y, w: 196, h: 80 };
      this.summonRects.push(r);
      ctx.fillStyle = 'rgba(10,30,32,0.7)'; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
      ctx.setLineDash([8, 6]); ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(SUMMON_COL, 0.5); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, 'SUMMON', r.x + r.w / 2, r.y + 26, { size: 22, color: rgba(SUMMON_COL, 0.7), sw: 3, stroke: '#06121a' });
      text(ctx, 'needs a +1 Summon item', r.x + r.w / 2, r.y + 56, { size: 18, font: 'body', weight: 800, color: '#9fc8c4', sw: 0 });
      return;
    }
    let left;
    if (max <= 3) {
      const cw = 196, ch = 80, gap = 12;
      let x = left = R - max * cw - (max - 1) * gap;
      for (let i = 0; i < max; i++, x += cw + gap) this.summonCard(ctx, { x, y, w: cw, h: ch }, this.summons[i], i, t);
    } else {
      const n = this.summons.length, free = Math.max(0, max - n), cw = 66, gap = 6, pitch = cw + gap, LW = 118;
      const cap = Math.max(2, Math.floor((R - (L0 + LW) + gap) / pitch));
      const want = n + (free ? 1 : 0);
      const showN = want <= cap ? n : Math.max(0, cap - 1 - (free ? 1 : 0));
      const chips = this.summons.slice(0, showN).map((id) => ({ id }));
      if (showN < n) chips.push({ more: n - showN });
      if (free) chips.push({ free });
      let x = left = R - chips.length * pitch + gap;
      for (const c of chips) { this.summonChip(ctx, { x, y, w: cw, h: 80 }, c, t); x += pitch; }
      // label: SUMMONS k / max
      const lr = { x: left - 10 - LW, y, w: LW, h: 80 };
      this.summonRects.push(lr);
      ctx.fillStyle = 'rgba(6,24,26,0.82)'; roundRect(ctx, lr.x, lr.y, lr.w, lr.h, 14); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = SUMMON_COL; ctx.stroke();
      text(ctx, 'SUMMONS', lr.x + lr.w / 2, y + 24, { size: 19, color: SUMMON_COL, sw: 3, stroke: '#06121a' });
      text(ctx, `${n} / ${max}`, lr.x + lr.w / 2, y + 56, { size: 28, color: '#e8fffb', sw: 4, stroke: '#06121a' });
      left = lr.x;
    }
    if (!p1.ready) drawKeys(ctx, [promptTok(p1.dev, summonAction(p1.dev))], left - 14, y + 40, 22, 'right');
  }
  /** Classic SUMMON card (<= 3 slots). */
  summonCard(ctx, r, id, i, t) {
    this.summonRects.push(r);
    ctx.save();
    if (id) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, 120, SUMMON_COL, 0.22 + Math.sin(t * 3 + i) * 0.05);
    const gr = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    gr.addColorStop(0, id ? '#1e6a66' : 'rgba(10,30,32,0.8)'); gr.addColorStop(1, id ? '#0c3a38' : 'rgba(6,16,18,0.8)');
    ctx.fillStyle = gr; roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = id ? SUMMON_COL : rgba(SUMMON_COL, 0.5); ctx.stroke();
    if (id) {
      heroHead(ctx, id, r.x + 42, r.y + r.h / 2, 28, { ring: SUMMON_COL });
      text(ctx, 'SUMMON', r.x + 82, r.y + 22, { size: 17, color: SUMMON_COL, sw: 3, stroke: '#06121a', align: 'left' });
      text(ctx, (HEROES[id] || {}).name || id, r.x + 82, r.y + 46, { size: 24, color: '#e8fffb', sw: 4, stroke: '#06121a', align: 'left', maxWidth: r.w - 90 });
      text(ctx, `Lv ${heroData(this.profile, id).level}`, r.x + 82, r.y + 68, { size: 16, font: 'body', weight: 800, color: '#9ff0e6', sw: 0, align: 'left' });
    } else {
      glyph(ctx, 'plus', r.x + 36, r.y + r.h / 2, 30, rgba(SUMMON_COL, 0.8));
      text(ctx, 'SUMMON', r.x + 66, r.y + 30, { size: 22, color: SUMMON_COL, sw: 3, stroke: '#06121a', align: 'left' });
      text(ctx, 'free slot', r.x + 66, r.y + 56, { size: 17, font: 'body', weight: 800, color: '#9fc8c4', sw: 0, align: 'left' });
    }
    ctx.restore();
  }
  /** V5.1 compact chip: a summoned hero (head + Lv), "+N" hidden summons, or the free-slot "+" (n free). */
  summonChip(ctx, r, c, t) {
    this.summonRects.push(r);
    ctx.save();
    const on = !!c.id;
    const gr = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    gr.addColorStop(0, on ? '#1e6a66' : 'rgba(10,30,32,0.85)'); gr.addColorStop(1, on ? '#0c3a38' : 'rgba(6,16,18,0.85)');
    ctx.fillStyle = gr; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = on || c.more ? SUMMON_COL : rgba(SUMMON_COL, 0.5);
    if (c.free) ctx.setLineDash([6, 5]);
    ctx.stroke(); ctx.setLineDash([]);
    const cx = r.x + r.w / 2;
    if (on) {
      heroHead(ctx, c.id, cx, r.y + 31, 22, { ring: SUMMON_COL });
      text(ctx, `Lv ${heroData(this.profile, c.id).level}`, cx, r.y + 68, { size: 15, font: 'body', weight: 800, color: '#9ff0e6', sw: 3, stroke: '#06121a' });
    } else if (c.more) {
      text(ctx, `+${c.more}`, cx, r.y + 34, { size: 30, color: '#e8fffb', sw: 4, stroke: '#06121a' });
      text(ctx, 'more', cx, r.y + 64, { size: 15, font: 'body', weight: 800, color: '#9ff0e6', sw: 0 });
    } else {
      glyph(ctx, 'plus', cx, r.y + 32, 24, rgba(SUMMON_COL, 0.85));
      text(ctx, `${c.free} free`, cx, r.y + 64, { size: 15, font: 'body', weight: 800, color: '#9fc8c4', sw: 0 });
    }
    ctx.restore();
  }

  renderSummonPick(ctx) {
    const sp = this.spick, t = this.t, max = this.summonMax();
    ctx.fillStyle = 'rgba(4,10,12,0.72)'; ctx.fillRect(0, 0, W, H);
    const k = easeOutBack(clamp(sp.t / 0.25, 0, 1));
    // V5.1: the grid grows with the roster (5 columns up to 3 rows, then wider rows of smaller tiles)
    const nT = sp.ids.length + 1, gap = 22;
    const cols = sp.cols = Math.max(5, Math.ceil(nT / 3)), rows = Math.ceil(nT / cols);
    const ts = Math.max(96, Math.min(190, Math.floor((W - 200 - (cols - 1) * gap) / cols), Math.floor((H - 250) / rows) - 60));
    const pw = cols * ts + (cols - 1) * gap + 100, ph = rows * (ts + 60) + 210, px = W / 2 - pw / 2, py = Math.max(10, H / 2 - ph / 2);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -H / 2);
    panel(ctx, px, py, pw, ph, 'dark', { seed: 33 });
    ctx.lineWidth = 4; ctx.strokeStyle = SUMMON_COL; roundRect(ctx, px + 8, py + 8, pw - 16, ph - 16, 18); ctx.stroke();
    chunky(ctx, `SUMMONS  ${this.summons.length} / ${max}`, W / 2, py + 62, 58, { gradient: ['#e8fffb', SUMMON_COL] });
    text(ctx, 'Your other heroes join every room as AI allies (full EXP), not party members. Each +1 Summon item (Summon pets) = 1 summon slot.', W / 2, py + 112, { size: 21, font: 'body', weight: 700, italic: true, color: '#bfe8e2', sw: 0, maxWidth: pw - 80 });
    sp.rects = [];
    const gx = W / 2 - (cols * ts + (cols - 1) * gap) / 2;
    const nameSz = Math.round(26 * Math.min(1, ts / 190));
    sp.ids.concat(['__done']).forEach((id, i) => {
      const c = i % cols, r0 = Math.floor(i / cols);
      const x = gx + c * (ts + gap), y = py + 150 + r0 * (ts + 60), sel = i === sp.sel;
      const r = { x, y, w: ts, h: ts + 40 };
      sp.rects.push(r);
      if (id === '__done') {
        pillButton(ctx, 'Done', x + 10, y + ts / 2 - 10, ts - 20, 70, { sel, color: '#2e9447', size: 34 });
        return;
      }
      const on = this.summons.includes(id), h = heroData(this.profile, id);
      if (sel) glow(ctx, x + ts / 2, y + ts / 2, ts * 0.8, SUMMON_COL, 0.35);
      ctx.fillStyle = on ? '#1e6a66' : 'rgba(20,14,18,0.9)'; roundRect(ctx, x, y, ts, ts + 40, 16); ctx.fill();
      ctx.lineWidth = sel ? 5 : 3; ctx.strokeStyle = sel ? '#ffd23f' : on ? SUMMON_COL : '#5a4a3a'; ctx.stroke();
      ctx.save(); roundRect(ctx, x + 5, y + 5, ts - 10, ts - 10, 12); ctx.clip();
      drawSprite(ctx, `heroes/${id}_${sel ? Math.floor(t * 6) % 2 : 0}`, x + ts / 2, y + ts * 1.3, { h: ts * 1.5 * tileK(id) });
      ctx.restore();
      text(ctx, (HEROES[id] || {}).name || id, x + ts / 2, y + ts + 4, { size: nameSz, color: on ? '#e8fffb' : '#f6ead0', stroke: '#120a08', sw: 4, maxWidth: ts - 10 });
      levelPill(ctx, h.level, x + ts / 2, y + ts + 28, 15);
      if (on) { ctx.save(); ctx.translate(x + ts - 30, y + 30); glow(ctx, 0, 0, 40, SUMMON_COL, 0.5); ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fillStyle = SUMMON_COL; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#06121a'; ctx.stroke(); text(ctx, String(this.summons.indexOf(id) + 1), 0, 1, { size: 22, color: '#06121a', sw: 0 }); ctx.restore(); }
      if (h.pet && PETS[h.pet]) drawPet(ctx, h.pet, x + 30, y + ts - 6, { h: 40 });
    });
    ctx.restore();
    hintRow(ctx, [[[promptTok(sp.dev, 'move')], 'Choose'], [[promptTok(sp.dev, 'confirm')], 'Add / remove'], [[promptTok(sp.dev, 'back')], 'Done']], { y: H - 26, size: 24 });
  }

  /** V4.2 hero picker (mouse "+" / CPU / summon columns): every hero not in the party yet. */
  renderHeroPick(ctx) {
    const hp = this.hpick, t = this.t, tg = hp.target;
    const col = hp.mode === 'summon' ? SUMMON_COL : partyColor(hp.col);
    ctx.fillStyle = 'rgba(4,8,12,0.72)'; ctx.fillRect(0, 0, W, H);
    const k = easeOutBack(clamp(hp.t / 0.25, 0, 1));
    const opts = hp.ids.concat(tg ? ['__remove', '__cancel'] : ['__cancel']);
    // V8: the grid grows with the roster (5 columns up to 3 rows, then wider rows of smaller tiles; like the summon picker)
    const cols = hp.cols = Math.max(5, Math.ceil(opts.length / 4)), gap = 22, rows = Math.ceil(opts.length / cols);
    const ts = Math.max(96, Math.min(176, Math.floor((W - 200 - (cols - 1) * gap) / cols), Math.floor((H - 240) / rows) - 56));
    if (hp.shake) hp.shake = Math.max(0, hp.shake - 1 / 60);
    const pw = cols * ts + (cols - 1) * gap + 100, ph = rows * (ts + 56) + 200, px = W / 2 - pw / 2, py = Math.max(20, H / 2 - ph / 2);
    hp.panel = { x: px, y: py, w: pw, h: ph };
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -H / 2);
    panel(ctx, px, py, pw, ph, 'dark', { seed: 34 });
    ctx.lineWidth = 4; ctx.strokeStyle = col; roundRect(ctx, px + 8, py + 8, pw - 16, ph - 16, 18); ctx.stroke();
    const title = tg ? (tg.summon ? 'CHANGE SUMMON' : 'CHANGE HERO ALLY') : hp.mode === 'summon' ? `ADD A SUMMON  ${this.summons.length + 1} / ${this.summonMax()}` : 'ADD A HERO ALLY';
    chunky(ctx, title, W / 2, py + 58, 54, { gradient: ['#ffffff', col] });
    const sub = hp.mode === 'summon' ? 'One of your other heroes joins every room as an AI ally (+1 Summon item slot, full EXP).'
      : this.profile ? 'One of your heroes joins the party with its own level and gear, and earns EXP too.' : 'A level 1 hero ally joins the party and follows you.';
    text(ctx, sub, W / 2, py + 106, { size: 21, font: 'body', weight: 700, italic: true, color: '#d8e8e4', sw: 0, maxWidth: pw - 80 });
    hp.rects = [];
    const gx = W / 2 - (cols * ts + (cols - 1) * gap) / 2;
    opts.forEach((id, i) => {
      const c = i % cols, r0 = Math.floor(i / cols);
      const x = gx + c * (ts + gap), y = py + 140 + r0 * (ts + 56), sel = i === hp.sel;
      hp.rects.push({ x, y, w: ts, h: ts + 36 });
      if (id === '__cancel' || id === '__remove') {
        pillButton(ctx, id === '__cancel' ? 'Cancel' : 'Remove', x + 10, y + ts / 2 - 10, ts - 20, 70, { sel, color: id === '__cancel' ? '#6a5a48' : '#b03a2a', size: 32 });
        return;
      }
      if (sel) glow(ctx, x + ts / 2, y + ts / 2, ts * 0.8, col, 0.35);
      ctx.fillStyle = 'rgba(20,14,18,0.92)'; roundRect(ctx, x, y, ts, ts + 36, 16); ctx.fill();
      ctx.lineWidth = sel ? 5 : 3; ctx.strokeStyle = sel ? '#ffd23f' : '#5a4a3a'; ctx.stroke();
      ctx.save(); roundRect(ctx, x + 5, y + 5, ts - 10, ts - 10, 12); ctx.clip();
      const lockedX = this.exploreLocked(id);   // V8: Explore hero not recruited yet
      drawSprite(ctx, `heroes/${id}_${sel && !lockedX ? Math.floor(t * 6) % 2 : 0}`, x + ts / 2, y + ts * 1.3, { h: ts * 1.5 * tileK(id), sil: lockedX });   // V8.1: not found yet = dark silhouette
      ctx.restore();
      text(ctx, lockedX ? '???' : (HEROES[id] || {}).name || id, x + ts / 2, y + ts + 2, { size: Math.round(25 * Math.min(1, ts / 176)), color: lockedX ? '#c8b8d8' : '#f6ead0', stroke: '#120a08', sw: 4, maxWidth: ts - 10 });
      if (lockedX) {
        const sx = sel && hp.shake ? Math.sin(t * 60) * 6 * hp.shake : 0;
        exploreLockBadge(ctx, x + ts / 2 + sx, y + ts * 0.42, ts, null);   // no name: the hero is not found yet
        return;
      }
      const lv = this.profile && this.owns(id) ? heroData(this.profile, id).level : 1;   // CPU allies + summons: your own hero's level
      levelPill(ctx, lv, x + ts / 2, y + ts + 25, 14);
    });
    ctx.restore();
    hintRow(ctx, [[['LMB'], 'Pick'], [[promptTok(hp.dev, 'move')], 'Choose'], [[promptTok(hp.dev, 'confirm')], tg ? 'Pick' : 'Add'], [[promptTok(hp.dev, 'back')], 'Cancel']], { y: H - 26, size: 24 });
  }

  // ------------------------------------------------------------------ party cap (LDS, user 2026-10-20): locked columns + popup
  /** LDS progress bar: lds / need, label "LDS x.xx / n.00" on it. */
  ldsBar(ctx, x, y, w, h, lds, need) {
    const k = clamp(lds / Math.max(0.01, need), 0, 1);
    ctx.fillStyle = 'rgba(8,6,10,0.85)'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
    if (k > 0) { ctx.fillStyle = '#b8861c'; roundRect(ctx, x + 3, y + 3, Math.max(h - 6, (w - 6) * k), h - 6, (h - 6) / 2); ctx.fill(); }
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#7a5a20'; roundRect(ctx, x, y, w, h, h / 2); ctx.stroke();
    text(ctx, `LDS ${lds.toFixed(2)} / ${need.toFixed(2)}`, x + w / 2, y + h / 2 + 1, { size: Math.round(h * 0.62), font: 'body', weight: 800, color: '#fff6dc', stroke: '#120a08', sw: 4 });
  }
  /** An empty party column past the cap (classic or compact cell): padlock, "Needs LDS n", LDS bar, where to raise it. */
  renderLocked(ctx, i, c) {
    const t = this.t, cx = c.x + c.w / 2, col = partyColor(i), info = this.capInfo(), need = this.ldsNeed(i), cp = c.compact;
    const top = cp ? c.y + 14 : 130, hh = cp ? c.h - 28 : 860;
    ctx.save();
    ctx.fillStyle = 'rgba(6,4,8,0.5)'; roundRect(ctx, c.x + (cp ? 22 : 34), top, c.w - (cp ? 44 : 68), hh, cp ? 20 : 24); ctx.fill();
    ctx.setLineDash([cp ? 14 : 16, cp ? 10 : 12]); ctx.lineWidth = cp ? 3.5 : 4; ctx.strokeStyle = rgba(LOCK_COL, 0.3); ctx.stroke();
    ctx.restore();
    if (cp) tagStrip(ctx, i, c.x + 30, c.y + 46, c.w - 60, 'Locked slot', { color: rgba(col, 0.35), h: 42, size: 22, tagW: 58 });
    else tagStrip(ctx, i, c.x + 40, 140, c.w - 80, 'Locked slot', { color: rgba(col, 0.35) });
    const ly = cp ? c.y + 165 : 400, ls = cp ? 92 : 150;
    glow(ctx, cx, ly, ls * 1.3, LOCK_COL, 0.16 + Math.sin(t * 2 + i) * 0.04);
    padlock(ctx, cx, ly, ls);
    chunky(ctx, `Needs LDS ${need}`, cx, cp ? c.y + 262 : 560, cp ? 34 : 44, { gradient: ['#fff6c8', LOCK_COL] });
    const bw = Math.min(c.w - (cp ? 90 : 120), 340);
    this.ldsBar(ctx, cx - bw / 2, cp ? c.y + 292 : 610, bw, cp ? 34 : 42, info.lds, need);
    const sz = cp ? 20 : 25, mw = c.w - (cp ? 60 : 80);
    text(ctx, descT('Raise LUK in the Heroes tent'), cx, cp ? c.y + 356 : 700, { size: sz, font: 'body', weight: 800, color: '#ffe6a8', stroke: '#120a10', sw: 4, maxWidth: mw });
    text(ctx, descT('Each 1.00 LDS = +1 party slot'), cx, cp ? c.y + 388 : 742, { size: sz - 2, font: 'body', weight: 700, italic: true, color: '#cfc2a8', stroke: '#120a10', sw: 4, maxWidth: mw });
    if (!cp) wrapText(ctx, descT('Friends with their own controller can still join.'), cx, 880, mw, 28, { size: 21, weight: 700, italic: true, color: '#a89c88', align: 'center', maxLines: 2 });
    const mo = input.mouse, r = cp ? { x: c.x + 12, y: c.y + 8, w: c.w - 24, h: c.h - 16 } : { x: c.x + 30, y: 112, w: c.w - 60, h: 880 };
    if (!this.hpick && !this.spick && !this.lock && mo.x >= r.x && mo.x <= r.x + r.w && mo.y >= r.y && mo.y <= r.y + r.h) {
      ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = rgba(LOCK_COL, 0.8); roundRect(ctx, c.x + (cp ? 22 : 34), top, c.w - (cp ? 44 : 68), hh, cp ? 20 : 24); ctx.stroke(); ctx.restore();
    }
  }
  /** A CPU ally seated past the cap (P1 switched to a hero with less LDS): it stays home when the countdown starts. */
  renderOverCap(ctx, i, c) {
    const cx = c.x + c.w / 2, y = c.compact ? c.y + 96 : 196, w = Math.min(c.w - 70, 360);
    ctx.save();
    ctx.fillStyle = 'rgba(70,12,10,0.88)'; roundRect(ctx, cx - w / 2, y - 18, w, 36, 18); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff8a6a'; ctx.stroke();
    padlock(ctx, cx - w / 2 + 22, y, 22);
    text(ctx, descT('Over the LDS cap: stays home'), cx + 12, y + 1, { size: 18, font: 'body', weight: 800, color: '#ffd0c0', sw: 0, maxWidth: w - 56 });
    ctx.restore();
  }
  /** The LOCK popup (party column past the cap): padlock, title, rule text, P1's LDS bar, OK. */
  renderLock(ctx) {
    const L = this.lock, t = this.t, info = this.capInfo(), need = this.ldsNeed(L.col);
    ctx.fillStyle = `rgba(4,6,10,${0.72 * Math.min(1, L.t * 6)})`; ctx.fillRect(0, 0, W, H);
    const k = easeOutBack(clamp(L.t / 0.22, 0, 1));
    const pw = 980, ph = 600, px = W / 2 - pw / 2, py = H / 2 - ph / 2;
    L.panel = { x: px, y: py, w: pw, h: ph };
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -H / 2);
    glow(ctx, W / 2, py + 90, 360, LOCK_COL, 0.18);
    panel(ctx, px, py, pw, ph, 'dark', { seed: 35 });
    ctx.fillStyle = 'rgba(14,10,16,0.86)'; roundRect(ctx, px + 10, py + 10, pw - 20, ph - 20, 18); ctx.fill();   // solid enough to read over the columns
    ctx.lineWidth = 4; ctx.strokeStyle = LOCK_COL; roundRect(ctx, px + 8, py + 8, pw - 16, ph - 16, 18); ctx.stroke();
    padlock(ctx, W / 2, py + 82 + Math.sin(t * 3) * 3, 92);
    chunky(ctx, `PARTY SLOT ${L.col + 1} LOCKED`, W / 2, py + 172, 52, { gradient: ['#fff6c8', LOCK_COL] });
    wrapText(ctx, descT(this.lockText(L.col)), W / 2, py + 232, pw - 140, 36, { size: 27, weight: 700, color: '#f6ead0', align: 'center' });
    const bw = 520;
    text(ctx, descT(`Your hero: ${info.cap} party slot${info.cap === 1 ? '' : 's'} now`), W / 2, py + 352, { size: 22, font: 'body', weight: 800, color: '#cfc2a8', sw: 0 });
    this.ldsBar(ctx, W / 2 - bw / 2, py + 378, bw, 44, info.lds, need);
    text(ctx, descT('Friends with their own controller can still join.'), W / 2, py + 456, { size: 20, font: 'body', weight: 700, italic: true, color: '#a89c88', sw: 0 });
    const ow = 220, oh = 66;
    L.ok = { x: W / 2 - ow / 2, y: py + ph - oh - 26, w: ow, h: oh };
    const hov = input.mouse.x >= L.ok.x && input.mouse.x <= L.ok.x + ow && input.mouse.y >= L.ok.y && input.mouse.y <= L.ok.y + oh;
    pillButton(ctx, 'OK', L.ok.x, L.ok.y, ow, oh, { sel: true, color: hov ? '#3aa857' : '#2e9447', size: 34 });
    ctx.restore();
  }

  // ------------------------------------------------------------------ V4.3 compact grid cells (5..MAX_PARTY columns)
  renderEmptyCompact(ctx, i, c) {
    const t = this.t, cx = c.x + c.w / 2, col = partyColor(i), py = c.y + 190;
    ctx.save();
    ctx.setLineDash([14, 10]); ctx.lineWidth = 3.5; ctx.strokeStyle = rgba(col, 0.35);
    roundRect(ctx, c.x + 22, c.y + 14, c.w - 44, c.h - 28, 20); ctx.stroke();
    ctx.restore();
    tagStrip(ctx, i, c.x + 30, c.y + 46, c.w - 60, 'Open slot', { color: rgba(col, 0.55), h: 42, size: 22, tagW: 58 });
    const pulse = 1 + Math.sin(t * 3 + i) * 0.06;
    ctx.save(); ctx.translate(cx, py); ctx.scale(pulse, pulse);
    glow(ctx, 0, 0, 120, col, 0.22);
    ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,6,14,0.7)'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = col; ctx.stroke();
    glyph(ctx, 'plus', 0, 0, 64, '#fff6dc');
    ctx.restore();
    const keys = ['pad:A', '/', 'Enter'], kw = keysWidth(ctx, keys, 24), lw = measure(ctx, 'Press', 26, 'display');
    const x1 = cx - (lw + kw + 14) / 2;
    cream(ctx, 'Press', x1 + lw / 2, c.y + 300, 26);
    drawKeys(ctx, keys, x1 + lw + 14, c.y + 300, 24, 'left', { sepColor: '#cfc2a8' });
    cream(ctx, 'to join!', cx, c.y + 340, 26);
    const lead = this.leader(), mode = this.addMode();
    if (lead && mode) {
      text(ctx, mode === 'summon' ? 'or click + to summon a hero' : 'or click + to add a hero ally', cx, c.y + 386, { size: 21, font: 'body', weight: 800, color: mode === 'summon' ? '#9ff0e6' : '#cfc2a8', sw: 4, stroke: '#120a10', maxWidth: c.w - 60 });
      if (mode === 'cpu') drawKeys(ctx, [addTok(lead.dev)], cx, c.y + 424, 22, 'center');
    }
    const mo = input.mouse, hov = Math.hypot(mo.x - cx, mo.y - py) < 86 && !this.hpick && !this.spick;
    if (hov) { ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(cx, py, 70, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  }

  renderSlotCompact(ctx, s, i, c) {
    const t = this.t, col = partyColor(i), hero = (s.profile ? localHero(s.heroId) : HEROES[s.heroId]) || HEROES.bram, build = this.buildOf(s);
    const jk = easeOutBack(clamp((t - s.joinT) / 0.4, 0, 1));
    // card backing + colour stripe
    ctx.fillStyle = 'rgba(12,8,14,0.42)'; roundRect(ctx, c.x + 14, c.y + 12, c.w - 28, c.h - 24, 18); ctx.fill();
    ctx.fillStyle = rgba(s.summon ? SUMMON_COL : col, 0.8); ctx.fillRect(c.x + 30, c.y + 14, c.w - 60, 4);
    const label = s.summon ? `Summon  ·  Lv ${build.level || 1}` : s.profile && this.profile ? `${this.profile.name}  ·  Lv ${this.profile.level}` : deviceName(s.dev);
    tagStrip(ctx, i, c.x + 30, c.y + 46, c.w - 60, label, Object.assign({ h: 42, size: 22, tagW: 58 }, s.summon ? { tag: 'S', color: SUMMON_COL } : { tag: 'H' + (i + 1) }));
    if (s === this.leader()) crown(ctx, c.x + 62, c.y + 22 + Math.sin(t * 3) * 2, 14);
    if (s.isBot) glyph(ctx, 'sun', c.x + c.w - 56, c.y + 46, 24, INK_SOFT);
    // left: hero art (slides on change)
    const narrow = c.w < 400;   // MAX_PARTY > 8: cells under 400 px stack name / art vertically, no stat text
    const ax = narrow ? c.x + c.w / 2 : c.x + 128, feetY = c.y + (narrow ? 352 : 336);
    spotlight(ctx, ax, feetY, 120, s.summon ? SUMMON_COL : col, 0.8 + Math.sin(t * 2 + i) * 0.1);
    glow(ctx, ax, feetY - 110, 130, col, 0.1);
    const ck = easeOutCubic(clamp((t - s.changeT) / 0.22, 0, 1));
    if (ck < 1 && s.prevId) drawSprite(ctx, `heroes/${s.prevId}_1`, ax - s.dir * ck * 110, feetY, { h: (narrow ? 180 : 205) * heroDrawScale(s.prevId), alpha: 1 - ck });
    const rk = s.ready && s.readyT >= 0 ? clamp((t - s.readyT) / 0.6, 0, 1) : 1;
    const F = s.ready && rk < 1 ? animFrame(s.heroId, 'attack', 0, { u: actionU('attack', { t: rk * 0.6, wind: 0.18, hold: 0.42 }) })
      : ck < 1 ? animFrame(s.heroId, 'run', t) : animFrame(s.heroId, 'idle', t + i * 0.7);
    const bob = Math.sin(t * 3 + i * 1.3), hop = s.ready && rk < 1 ? Math.sin(rk * Math.PI) * 30 : 0;
    drawShadow(ctx, ax, feetY, 54, 14, 0.5);
    drawActor(ctx, s._rigSt || (s._rigSt = {}), s.heroId, { F, action: F.action, now: t, speed: 200 }, ax + s.dir * (1 - ck) * 110, feetY - hop, { h: (narrow ? 180 : 205) * jk * heroDrawScale(s.heroId), alpha: ck });
    if (build.pet && PETS[build.pet] && ck >= 1) {
      const pd = PETS[build.pet];
      drawPet(ctx, build.pet, ax + 82, feetY + 4 - (pd.flies ? 20 + Math.sin(t * 3) * 5 : Math.max(0, Math.sin(t * 5 + i)) * 6), { h: 52, flip: true });
    }
    if (!s.ready && !s.isBot) {
      const wob = Math.sin(t * 6) * 5;
      chevron(ctx, c.x + 36 - wob, feetY - 96, 20, 'left');
      chevron(ctx, narrow ? c.x + c.w - 36 + wob : c.x + 222 + wob, feetY - 96, 20, 'right');
    }
    if (narrow) {
      const nk = clamp((t - s.changeT) / 0.25, 0, 1), ns = (0.85 + 0.15 * easeOutBack(nk)) * jk, cx = c.x + c.w / 2;
      ctx.save(); ctx.translate(cx, c.y + 100); ctx.scale(ns, ns); chunky(ctx, hero.name.toUpperCase(), 0, 0, 40, { maxWidth: c.w - 40 }); ctx.restore();
      const lb = hero.role || '', pw = 44, tw = Math.min(c.w - 90, measure(ctx, lb, 17, 'body', 800));
      levelPill(ctx, build.level || 1, cx - (pw + 6 + tw) / 2 + pw / 2, c.y + 138, 14);
      text(ctx, lb, cx - (pw + 6 + tw) / 2 + pw + 6, c.y + 138, { size: 17, font: 'body', weight: 800, color: '#f6ead0', stroke: '#120a10', sw: 4, align: 'left', maxWidth: c.w - 90 });
      classBadge(ctx, s.heroId, cx, c.y + 166, { size: 13 });
      if (s.ready) {
        const sk = s.readyT < 0 ? 1 : clamp((t - s.readyT) / 0.28, 0, 1);
        stamp(ctx, s.summon ? 'SUMMON' : s.isBot ? 'HERO' : 'READY', cx + c.w * 0.18, c.y + 300, 0.34 * (1 + (1 - easeOutBack(sk)) * 1.4), Math.min(1, sk * 1.5), -0.14, s.summon ? SUMMON_COL : s.isBot ? '#8fd0ff' : '#e9c43c');
      }
    } else {
      // right: name, class, stats, skill / ult
      const rx = c.x + 246, rw = c.w - 266, rc = rx + rw / 2;
      const nk = clamp((t - s.changeT) / 0.25, 0, 1);
      ctx.save(); ctx.translate(rc, c.y + 104); const ns = (0.85 + 0.15 * easeOutBack(nk)) * jk; ctx.scale(ns, ns);
      chunky(ctx, hero.name.toUpperCase(), 0, 0, 46, { maxWidth: rw });
      ctx.restore();
      levelPill(ctx, build.level || 1, rx + 24, c.y + 144, 15);
      text(ctx, hero.role || '', rx + 50, c.y + 144, { size: 19, font: 'body', weight: 800, color: '#f6ead0', stroke: '#120a10', sw: 4, align: 'left', maxWidth: rw - 52 });
      classBadge(ctx, s.heroId, rc, c.y + 172, { size: 14 });
      if (!s.ready) {
        const cs = withShrine(computeStats(s.heroId, build), this.game.save && this.game.save.grace);   // + Shrine HP / damage
        const rows = [['heart', '#ff7a6a', `HP ${cs.hp}`], ['sword', '#ffd36b', cs.dmgType === 'magic' ? `M.ATK ${Math.round(cs.matk)}` : `ATK ${Math.round(cs.atk)}`], ['feather', '#8fd0ff', `SPD ${Math.round(cs.spd)}`]];
        rows.forEach(([gk, gc, lb], k) => {
          const y = c.y + 202 + k * 27;
          glyph(ctx, gk, rx + 14, y, 18, gc);
          text(ctx, lb, rx + 30, y + 1, { size: 18, font: 'body', weight: 800, color: '#f6efd8', stroke: '#120a10', sw: 3, align: 'left' });
        });
        const mini = (iconId, name, color, y, tag) => {
          medallion(ctx, iconId, rx + 22, y, 19, color, (name || 'X')[0]);
          text(ctx, tag, rx + 50, y - 11, { size: 13, font: 'body', weight: 800, color: '#bfb3a0', sw: 0, align: 'left' });
          text(ctx, name || '', rx + 50, y + 8, { size: 18, color: '#ffe9c0', stroke: '#120a10', sw: 4, align: 'left', maxWidth: rw - 54 });
        };
        mini(((hero.icons && hero.icons.skill) || `icons/${hero.id}_skill`), hero.skillName, hero.color, c.y + 300, 'SKILL');
        mini(((hero.icons && hero.icons.ult) || `icons/${hero.id}_ult`), hero.ultName, hero.lightColor || '#ffd23f', c.y + 346, 'ULT');
      } else {
        const sk = s.readyT < 0 ? 1 : clamp((t - s.readyT) / 0.28, 0, 1);
        const mid = [[((hero.icons && hero.icons.skill) || `icons/${hero.id}_skill`), hero.skillName, hero.color], [((hero.icons && hero.icons.ult) || `icons/${hero.id}_ult`), hero.ultName, hero.lightColor || '#ffd23f']];
        mid.forEach(([id, name, color], k) => { medallion(ctx, id, rx + rw * (0.27 + k * 0.46), c.y + 222, 24, color, (name || 'X')[0]); });
        const sc = 0.42 * (1 + (1 - easeOutBack(sk)) * 1.4);
        stamp(ctx, s.summon ? 'SUMMON' : s.isBot ? 'HERO' : 'READY', rc, c.y + 314, sc, Math.min(1, sk * 1.5), -0.14, s.summon ? SUMMON_COL : s.isBot ? '#8fd0ff' : '#e9c43c');
        if (sk < 1) glow(ctx, rc, c.y + 314, 160 * (1 - sk), '#fff0b0', 0.5);
      }
    }
    // roster strip (a human still choosing) + Ready hint, or the CPU / summon hint
    const hy = c.y + c.h - 34;
    if (!s.isBot && !s.ready) {
      const RO = this.rosterIds();   // V8: locked Explore heroes are not in the strip
      const nH = RO.length, gap = 4, bw = Math.min(36, Math.floor((c.w - 60 - (nH - 1) * gap) / nH));
      const rx0 = c.x + c.w / 2 - (nH * bw + (nH - 1) * gap) / 2, by = c.y + c.h - 100;
      RO.forEach((id, k) => {
        const bx = rx0 + k * (bw + gap), owner = this.slots.findIndex((o) => o.heroId === id), mine = owner === i;
        ctx.fillStyle = mine ? '#3a2a18' : 'rgba(20,12,18,0.85)'; roundRect(ctx, bx, by, bw, bw, 6); ctx.fill();
        ctx.save(); roundRect(ctx, bx + 2, by + 2, bw - 4, bw - 4, 5); ctx.clip();
        drawSprite(ctx, `heroes/${id}_0`, bx + bw / 2, by + bw * 1.9, { h: bw * 2.2 * tileK(id), alpha: owner >= 0 && !mine ? 0.35 : 1 });
        ctx.restore();
        ctx.lineWidth = mine ? 3 : 2; ctx.strokeStyle = mine ? '#ffd23f' : owner >= 0 ? partyColor(owner) : '#6a5a48';
        roundRect(ctx, bx, by, bw, bw, 6); ctx.stroke();
      });
    }
    if (!s.isBot) {
      const tok = promptTok(s.dev, s.ready ? 'back' : 'confirm'), lb = s.ready ? 'Unready' : 'Ready';
      const kw = keysWidth(ctx, [tok], 22), total = kw + 8 + measure(ctx, lb, 22, 'body', 800);
      drawKeys(ctx, [tok], c.x + c.w / 2 - total / 2, hy, 22);
      text(ctx, lb, c.x + c.w / 2 - total / 2 + kw + 8, hy, { size: 22, font: 'body', weight: 800, color: '#f6efd8', stroke: '#120a10', sw: 4, align: 'left' });
    } else {
      text(ctx, s.summon ? 'Summon  ·  click to change' : 'hero ally  ·  click to change', c.x + c.w / 2, hy, { size: 19, font: 'body', weight: 700, italic: true, color: '#bfb3a0', sw: 4, stroke: '#120a10' });
    }
  }

  renderEmpty(ctx, i, c) {
    const t = this.t, x0 = c.x, COLW = c.w, cx = x0 + COLW / 2;
    const col = partyColor(i);
    ctx.save();
    ctx.setLineDash([16, 12]); ctx.lineWidth = 4; ctx.strokeStyle = rgba(col, 0.35);
    roundRect(ctx, x0 + 34, 130, COLW - 68, 860, 24); ctx.stroke();
    ctx.restore();
    tagStrip(ctx, i, x0 + 40, 140, COLW - 80, 'Open slot', { color: rgba(col, 0.55) });
    const pulse = 1 + Math.sin(t * 3 + i) * 0.06;
    ctx.save(); ctx.translate(cx, 420); ctx.scale(pulse, pulse);
    glow(ctx, 0, 0, 150, col, 0.22);
    ctx.beginPath(); ctx.arc(0, 0, 70, 0, Math.PI * 2); ctx.fillStyle = 'rgba(10,6,14,0.7)'; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke();
    glyph(ctx, 'plus', 0, 0, 80, '#fff6dc');
    ctx.restore();
    cream(ctx, 'Press', cx, 560, 36);
    drawKeys(ctx, ['pad:A', '/', 'Enter', '/', 'NumEnt'], cx, 618, 30, 'center', { sepColor: '#cfc2a8' });
    cream(ctx, 'to join!', cx, 676, 36);
    const lead = this.leader(), mode = this.addMode();
    if (lead && mode) {
      text(ctx, mode === 'summon' ? 'or click + to summon a hero' : 'or click + to add a hero ally', cx, 790, { size: 26, font: 'body', weight: 800, color: mode === 'summon' ? '#9ff0e6' : '#cfc2a8', sw: 4, stroke: '#120a10', maxWidth: COLW - 70 });
      if (mode === 'cpu') drawKeys(ctx, [addTok(lead.dev)], cx, 840, 28, 'center');
    }
    // mouse hover: a bright ring round the "+"
    const mo = input.mouse, hov = Math.hypot(mo.x - cx, mo.y - 420) < 110 && !this.hpick && !this.spick;
    if (hov) { ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(cx, 420, 86, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  }

  renderSlot(ctx, s, i, c) {
    const t = this.t, x0 = c.x, COLW = c.w, cx = x0 + COLW / 2;
    const col = partyColor(i);
    const hero = (s.profile ? localHero(s.heroId) : HEROES[s.heroId]) || HEROES.bram;   // main jobs: your name on your job hero
    const jk = easeOutBack(clamp((t - s.joinT) / 0.4, 0, 1));
    // P tag strip + leader crown
    const label = s.summon ? `Summon  ·  Lv ${this.buildOf(s).level || 1}` : s.profile && this.profile ? `${this.profile.name}  ·  Lv ${this.profile.level}` : deviceName(s.dev);
    tagStrip(ctx, i, x0 + 40, 140, COLW - 80, label, s.summon ? { tag: 'S', color: SUMMON_COL } : { tag: 'H' + (i + 1) });
    if (s === this.leader()) crown(ctx, x0 + 78, 116 + Math.sin(t * 3) * 2, 17);
    if (s.isBot) glyph(ctx, 'sun', x0 + COLW - 70, 140, 30, INK_SOFT);
    // spotlight + hero art (slide on change)
    const feetY = 505;
    spotlight(ctx, cx, feetY, 175, col, 0.85 + Math.sin(t * 2 + i) * 0.1);
    glow(ctx, cx, 380, 190, col, 0.12);
    const ck = easeOutCubic(clamp((t - s.changeT) / 0.22, 0, 1));
    if (ck < 1 && s.prevId) {
      drawSprite(ctx, `heroes/${s.prevId}_1`, cx - s.dir * ck * 160, feetY, { h: 270 * heroDrawScale(s.prevId), alpha: 1 - ck });
    }
    const rk = s.ready && s.readyT >= 0 ? clamp((t - s.readyT) / 0.6, 0, 1) : 1;
    const F = s.ready && rk < 1 ? animFrame(s.heroId, 'attack', 0, { u: actionU('attack', { t: rk * 0.6, wind: 0.18, hold: 0.42 }) })
      : ck < 1 ? animFrame(s.heroId, 'run', t) : animFrame(s.heroId, 'idle', t + i * 0.7);
    const bob = Math.sin(t * 3 + i * 1.3);
    const hop = s.ready && rk < 1 ? Math.sin(rk * Math.PI) * 40 : 0;
    drawShadow(ctx, cx, feetY, 70, 18, 0.5);
    drawActor(ctx, s._rigSt || (s._rigSt = {}), s.heroId, { F, action: F.action, now: t, speed: 200 }, cx + s.dir * (1 - ck) * 160, feetY - hop, { h: 270 * jk * heroDrawScale(s.heroId), alpha: ck });
    const build = this.buildOf(s);
    if (build.pet && PETS[build.pet] && ck >= 1) {
      const pd = PETS[build.pet];
      drawPet(ctx, build.pet, cx + 118, feetY + 6 - (pd.flies ? 26 + Math.sin(t * 3) * 6 : Math.max(0, Math.sin(t * 5 + i)) * 8), { h: 70, flip: true });
    }
    // hero name (over the art so wide strike poses never hide it)
    const nk = clamp((t - s.changeT) / 0.25, 0, 1);
    ctx.save(); ctx.translate(cx, 222); const ns = 0.85 + 0.15 * easeOutBack(nk); ctx.scale(ns * jk, ns * jk);
    chunky(ctx, hero.name.toUpperCase(), 0, 0, 84, { maxWidth: COLW - 40 });
    ctx.restore();
    // chevrons while choosing
    if (!s.ready && !s.isBot) {
      const wob = Math.sin(t * 6) * 6;
      chevron(ctx, x0 + 46 - wob, 380, 26, 'left');
      chevron(ctx, x0 + COLW - 46 + wob, 380, 26, 'right');
    }
    // title / role caption
    const cap = `${hero.title}  ·  ${hero.role}`, lvl = this.buildOf(s).level || 1;
    const pillW = measure(ctx, 'Lv ' + lvl, 19, 'display') + 19 * 0.9, capMax = COLW - 60 - pillW - 12;
    const capW = Math.min(capMax, measure(ctx, cap, 26, 'body', 800)), x1 = cx - (pillW + 12 + capW) / 2;
    levelPill(ctx, lvl, x1 + pillW / 2, 540, 19);
    classBadge(ctx, s.heroId, cx, 500, { size: 17 });
    text(ctx, cap, x1 + pillW + 12, 540, { size: 26, font: 'body', weight: 800, color: '#f6ead0', stroke: '#120a10', sw: 5, maxWidth: capMax, align: 'left' });
    // roster strip (each hero once)
    const RO = this.rosterIds();   // V8: locked Explore heroes are not in the strip
    const nH = RO.length, gap = nH > 6 ? 5 : 8, bw = Math.min(58, Math.floor((COLW - 44 - (nH - 1) * gap) / nH));
    const rx = cx - (nH * bw + (nH - 1) * gap) / 2;
    RO.forEach((id, k) => {
      const bx = rx + k * (bw + gap), by = 568;
      const owner = this.slots.findIndex((o) => o.heroId === id);
      const mine = owner === i;
      ctx.fillStyle = mine ? '#3a2a18' : 'rgba(20,12,18,0.85)';
      roundRect(ctx, bx, by, bw, bw, 8); ctx.fill();
      ctx.save(); roundRect(ctx, bx + 3, by + 3, bw - 6, bw - 6, 6); ctx.clip();
      drawSprite(ctx, `heroes/${id}_0`, bx + bw / 2, by + bw * 1.9, { h: bw * 2.2 * tileK(id), alpha: owner >= 0 && !mine ? 0.35 : 1 });
      ctx.restore();
      ctx.lineWidth = mine ? 4 : 2.5;
      ctx.strokeStyle = mine ? '#ffd23f' : owner >= 0 ? partyColor(owner) : '#6a5a48';
      roundRect(ctx, bx, by, bw, bw, 8); ctx.stroke();
      if (mine) glow(ctx, bx + bw / 2, by + bw / 2, 44, '#ffd23f', 0.25);
      if (owner >= 0 && !mine) text(ctx, 'H' + (owner + 1), bx + bw - 11, by + bw - 9, { size: 15, color: partyColor(owner), sw: 3 });
    });
    // parchment loadout card
    const px = x0 + 26, py = 642, pw = COLW - 52, ph = 350;
    panel(ctx, px, py, pw, ph, 'parchment', { seed: 20 + i });
    const sect = (label, yy) => {
      ink(ctx, label, px + 26, yy, 25, { align: 'left', font: 'display', weight: 400, color: '#5a3a1c' });
      ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(px + 26 + measure(ctx, label, 25, 'display') + 14, yy, pw - 80 - measure(ctx, label, 25, 'display'), 2);
    };
    if (!s.ready) {
      sect('Trait', py + 30);
      glyph(ctx, 'plus', px + 38, py + 60, 24, '#3c9a3a');
      // long V2 descriptions: shrink the trait + skill text until everything fits above the stat line
      // (a 4-line trait used to push the ULT text over the HP / ATK / SPD row)
      const traitStr = `**${hero.trait.name}**  ${descT(hero.trait.desc)}`, dw = pw - 120, skD = descT(hero.skillDesc || ''), ulD = descT(hero.ultDesc || '');
      // block height: >= 82 so the SKILL / ULT label under the medallion (yy + 74) stays clear of the next block / stat row
      const BLK = 82, blockH = (h) => Math.max(BLK, 30 + h);
      let fs = 18, lh = 22, hS = 0, hU = 0, tS = 20, tL = 22, th = 0, fits = false;
      for (const [tf, f] of [[20, 18], [20, 16.5], [18, 15], [17, 14], [16, 13]]) {
        tS = tf; tL = Math.round(tf * 1.1); fs = f; lh = Math.round(f * 1.2);
        th = wrapHeight(ctx, traitStr, pw - 84, tL, { size: tf, weight: 600 });
        hS = wrapHeight(ctx, skD, dw, lh, { size: f, weight: 600 });
        hU = wrapHeight(ctx, ulD, dw, lh, { size: f, weight: 600 });
        if (blockH(hS) + 8 + blockH(hU) <= py + 292 - (py + 68 + th)) { fits = true; break; }
      }
      wrapText(ctx, traitStr, px + 58, py + 60, pw - 84, tL, { size: tS, weight: 600, color: INK, boldColor: '#2f6a2c', maxLines: 3 });
      th = Math.min(th, 3 * tL);
      const sy0 = py + 68 + th;
      // still too long at the smallest size: share the room and clip each text with '…' (full text: Heroes screen)
      let mlS = 0, mlU = 0;
      if (!fits) {
        const room = py + 292 - sy0 - 8;
        mlU = Math.max(1, Math.floor((room - blockH(Math.min(hS, 2 * lh)) - 30) / lh));
        mlU = Math.min(mlU, Math.round(hU / lh));
        hU = mlU * lh;
        mlS = Math.max(1, Math.floor((room - blockH(hU) - 30) / lh));
        hS = Math.min(hS, mlS * lh);
      }
      const skillBlock = (label, iconId, name, desc, cd, color, yy, ml) => {
        medallion(ctx, iconId, px + 50, yy + 30, 28, color, name[0]);
        text(ctx, label, px + 50, yy + 74, { size: 15, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
        ink(ctx, name, px + 94, yy + 6, 24, { align: 'left', color: '#7a2a10', maxWidth: pw - 94 - 24 - (cd ? measure(ctx, cd, 20, 'body', 800) + 12 : 0) });   // long names never run into the cooldown / ULT tag
        if (cd) text(ctx, cd, px + pw - 24, yy + 6, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0, align: 'right' });
        wrapText(ctx, desc, px + 94, yy + 30, dw, lh, { size: fs, weight: 600, color: INK, maxLines: ml });
      };
      const cd = hero.skillCd || (hero.stats && hero.stats.skill && hero.stats.skill.cd);
      skillBlock('SKILL', ((hero.icons && hero.icons.skill) || `icons/${hero.id}_skill`), hero.skillName, skD, cd ? cd + 's' : '', hero.color, sy0, mlS);
      skillBlock('ULT', ((hero.icons && hero.icons.ult) || `icons/${hero.id}_ult`), hero.ultName, ulD, 'ULT', hero.lightColor || '#ffd23f', sy0 + blockH(hS) + 8, mlU);
      // stat line
      const y = py + 316;
      ctx.fillStyle = 'rgba(90,58,28,0.16)'; ctx.fillRect(px + 16, y - 16, pw - 32, 32);
      const cs = withShrine(computeStats(s.heroId, this.buildOf(s)), this.game.save && this.game.save.grace);   // + Shrine HP / damage
      const pw2 = cs.dmgType === 'magic' ? `M.ATK ${Math.round(cs.matk)}` : `ATK ${Math.round(cs.atk)}`;
      const stats = [['heart', '#c0392b', `HP ${cs.hp}`], ['sword', '#5a3a1c', pw2], ['feather', '#3a6a9a', `SPD ${Math.round(cs.spd)}`]];
      let sx = px + 30;
      for (const [gk, gc, label] of stats) {
        glyph(ctx, gk, sx + 10, y, 22, gc);
        text(ctx, label, sx + 26, y + 1, { size: 19, font: 'body', weight: 800, color: INK, sw: 0, align: 'left' });
        sx += 40 + measure(ctx, label, 19, 'body', 800) + 10;
      }
    } else {
      // "Selected Loadout" summary + READY stamp
      const sk = s.readyT < 0 ? 1 : clamp((t - s.readyT) / 0.28, 0, 1);
      ink(ctx, 'Selected Loadout', cx, py + 32, 26, { font: 'display', weight: 400, color: '#5a3a1c' });
      ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(px + 30, py + 32, 70, 2); ctx.fillRect(px + pw - 100, py + 32, 70, 2);
      const mid = [[((hero.icons && hero.icons.skill) || `icons/${hero.id}_skill`), hero.skillName, 'Skill', hero.color], [((hero.icons && hero.icons.ult) || `icons/${hero.id}_ult`), hero.ultName, 'Ultimate', hero.lightColor || '#ffd23f']];
      mid.forEach(([id, name, label, color], k) => {
        const mx = px + pw * (0.27 + k * 0.46);
        text(ctx, label, mx, py + 66, { size: 19, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
        medallion(ctx, id, mx, py + 112, 32, color, name[0]);
        ink(ctx, name, mx, py + 162, 21, { color: '#7a2a10', maxWidth: pw * 0.44 });
      });
      const sc = 0.6 * (1 + (1 - easeOutBack(sk)) * 1.4);
      stamp(ctx, s.summon ? 'SUMMON' : s.isBot ? 'HERO' : 'READY', cx, py + 268, sc, Math.min(1, sk * 1.5), -0.14, s.summon ? SUMMON_COL : s.isBot ? '#8fd0ff' : '#e9c43c');
      if (sk < 1) glow(ctx, cx, py + 268, 220 * (1 - sk), '#fff0b0', 0.5);
    }
    // per-column hint
    const hy = 1022;
    if (!s.isBot) {
      const tok = promptTok(s.dev, s.ready ? 'back' : 'confirm');
      const label = s.ready ? 'Unready' : 'Ready';
      const kw = keysWidth(ctx, [tok], 26);
      const total = kw + 10 + measure(ctx, label, 26, 'body', 800);
      drawKeys(ctx, [tok], cx - total / 2, hy, 26);
      text(ctx, label, cx - total / 2 + kw + 10, hy, { size: 26, font: 'body', weight: 800, color: '#f6efd8', stroke: '#120a10', sw: 5, align: 'left' });
    } else {
      text(ctx, s.summon ? 'Summon  ·  click to change' : 'hero ally  ·  click to change', cx, hy, { size: 22, font: 'body', weight: 700, italic: true, color: '#bfb3a0', sw: 4, stroke: '#120a10' });
    }
  }
}
