// MYTEAM army formation (user 2026-10-24: "เอาใส่ตัวเกมหลัก ทำ icon สวยๆให้ใส่ แล้วเอาเป็นระบบจัดทัพก่อนไปสู้ แทนระบบ loadout ของตัวเกมเก่า").
// The army page (army_table.html: war map, 3 armies x 5 seats, Summon-locked seats, row buffs) runs in a full-screen iframe on
// top of the canvas; this scene owns it and talks to it with postMessage:
//   page -> game  {type: 'mtw-army', action: 'back'}                     leave (camp)
//                 {type: 'mtw-army', action: 'go', rows: {back, mid, front}}   start the adventure (mode 'battle' only)
//                 rows[k] = {ids: [heroId...], buff: {atk, def, crit}}
// params.mode 'battle' (camp ADVENTURE, replaces the old LOADOUTS lobby) or 'edit' (camp MYTEAM button: arrange only).
// 'go' builds the party and starts the MARCH adventure (game/march.js; the old difficulty -> map flow is retired): P1 = the adventurer's own hero (the player steers it; user answer: "ตัวหลักของผู้เล่น"),
// then EVERY army hero as a CPU ally (user answer: "ทุกตัวในทัพ"; may pass MAX_PARTY: run.maxParty), each with its army row and that
// row's buff (world.setup lines them up and applies slot.lineBuff). P1 stands in the row it has on the map, else the middle.
import { heroUnlocked, activeProfile, canAdventure, staminaNextMs, fmtCountdown, armyOf, setArmy, armySummons, jobHeroOf, controlHeroOf, clearNewHeroes, newHeroCount } from '../game/profile.js';
import { W, H } from '../core/engine.js';
import { startMarch, armyParty, startBattleTest } from '../game/march.js';
import { heroState } from '../game/expedition.js';
import { wpBusy, WAR_POINTS } from '../game/war_points.js';
import { heroTraitIds } from '../game/trait_fx_profile.js';
import { isCopyId, baseHeroId, copyNo } from '../game/hero_copies.js';
import { DB_ROW } from '../mtw/db_battle.js';   // hero copies = own roster rows (id~N)   // line traits shown under each line (data/trait_line.js)
import { pointOf, wpStation, guardLayout, stationCandidates } from '../game/wp_play.js';   // STATION mode: the guard army of a war map point
/** Generals out on an Explore trip (or hurt on one): off the army page until they are back (user 2026-10-30: "เมื่อตัวเอาออกไปสำรวจ
 *  ตัวนั้นจะหายไปจากหน้าจัดทัพ เอาไปใช้อันอื่นไม่ได้"). Their saved seat is kept (keepExplorers) so they sit there again when back. */
export function exploringIds(p) {
  if (!p || !Array.isArray(p.unlockedHeroes)) return [];
  const towers = wpBusy(p);   // + generals stationed at a war map tower (game/war_points.js): off the page until recalled / the tower falls
  // bug 2026-11-01 (user: "เอาตัวหลักไปสำรวจ แต่ตัวยังอยู่ที่จัดทัพเพราะเอาออกไม่ได้" - 10 on the page, 9 in the fight): the JOB hero is not in
  // unlockedHeroes (owned through profile.job), so out exploring he stayed on the page while the battle (game/march.js armyParty) left
  // him home. Now he is checked too; only the general the player steers never leaves the page (the battle always takes him).
  const steer = controlHeroOf(p) || jobHeroOf(p) || p.heroId, job = jobHeroOf(p);
  const ids = [...new Set([...p.unlockedHeroes, ...(job ? [job] : [])])];
  return ids.filter((id) => id !== steer && (towers.has(id) || (p.expedition && ['away', 'injured'].includes(heroState(p, id).kind))));
}
/** Generals hurt on an Explore trip -> {id: ms when healed} (user 2026-11-07 "ให้โชว์ว่าบาดเจ็บ"): the page shows them greyed with the time left. */
export function injuredMap(p, now = Date.now()) {
  const out = {};
  for (const id of exploringIds(p)) { const s = heroState(p, id, now); if (s.kind === 'injured') out[id] = s.until; }
  return out;
}
/** The page saved a new army without the explorers: put each one back in its old row / seat (never doubled). */
function keepExplorers(p, rows, seats) {
  const gone = exploringIds(p), old = armyOf(p), oldSeats = p.armySeats || {};
  for (const k of ['back', 'mid', 'front']) {
    for (const id of gone) {
      if (!(old[k] || []).includes(id) || ['back', 'mid', 'front'].some((r) => (rows[r] || []).includes(id))) continue;
      rows[k] = (rows[k] || []).concat(id).slice(0, 5);
      const S = seats && Array.isArray(seats[k]) ? seats[k] : null, i = Array.isArray(oldSeats[k]) ? oldSeats[k].indexOf(id) : -1;
      if (S && i >= 0 && !S[i]) S[i] = id;
    }
  }
}
import { CAPTIVE_HEROES, HEROES, STORY_HEROES } from '../data/heroes.js';
/** The generals this adventurer really owns (bug 2026-10-29: "ผมสร้างตัวใหม่ แต่หน้า จัดทัพ ดันวางขุนพลของตัวเก่าๆได้เกือบ 100 ตัว" - the page
 *  listed every database general): the page drops every roster entry not in this list. Battle test: no list (all). */
const ownedIds = (p) => (p ? Object.keys(HEROES).filter((id) => heroUnlocked(p, id)) : []);
import { sheetRow, classRow } from '../mtw/hero_sheet.js';

/** HERO COPIES (user 2026-11-01: "ต้องเป็นตัวใหม่ แถวใหม่เลย"): every owned copy id~N is its own roster row (key '<DB no>~N', the base art). */
function copyRoster(p) {
  return ownedIds(p).filter(isCopyId).map((id) => { const base = baseHeroId(id), no = DB_ROW[base] || (CAPTIVE_HEROES[base] && CAPTIVE_HEROES[base].no); return no ? { id, base, no, key: `${no}~${copyNo(id)}`, th: (HEROES[id] && HEROES[id].th) || id } : null; }).filter(Boolean);
}
/** Captive generals this adventurer recruited (scenes/prison.js) for the army page roster: {id, no (DB row), key, th}. */
function captiveRoster(p) {
  return Object.entries(CAPTIVE_HEROES).filter(([id]) => p && Array.isArray(p.unlockedHeroes) && p.unlockedHeroes.includes(id))
    .map(([id, c]) => ({ id, no: c.no, key: c.no + '-' + id, th: c.th }))
    // the Chapter 1 story girls (data/heroes.js STORY_HEROES, Miko / Nami) are not database generals either: same path, their battle /
    // class row for stats (bug 2026-10-29: "จบด่าน 8 แล้ว ได้ตัว ที่เลือก 1 ใน 2 มา แต่หน้า จัดทัพไม่มีตัวละครขึ้น")
    .concat(Object.keys(STORY_HEROES).filter((id) => p && heroUnlocked(p, id)).map((id) => { const no = sheetRow(id) || classRow(id); return no && { id, no, key: no + '-' + id, th: STORY_HEROES[id].th || id }; }).filter(Boolean));
}

/** The adventurer's own main hero for the roster (fix 2026-10-25, user: "หน้าจัดทัพ ตัวหลักหายหาไม่เจอ"): it is not a database
 *  general (DB_ROW), so the page gets it here - its job's DB row (stats), its name, its look's art. */
function leadInfo(p) {
  // fix 2026-10-25 (user: "ตอนแรกผมเลือกอาชีพหลักปืน ... ผมเปลี่ยนเป็นเคาทู ตัวหลักปืนหายไปเลย"): the leader is the adventurer's own JOB
  // hero (gunner ...), not whichever hero is picked as the main hero right now - a database general picked as main (Xu Zhu) is on the
  // roster anyway, and the job hero must never drop off the roster / out of the army when the main hero changes.
  const id = (p && jobHeroOf(p)) || (p && p.heroId), no = id && (sheetRow(id) || classRow(id));
  if (!id || !no) return null;
  const look = p.looks && p.looks[id], art = look && look !== 'default' ? `heroes/skins/${id}_${look}_0` : `heroes/${id}_0`;
  return { id, no, key: no + '-' + id, th: p.name || id, art, eye: art };
}

const MSG = 'mtw-army';

export default class ArmyScene {
  constructor(game) { this.game = game; this.frame = null; this.onMsg = null; this.t = 0; }

  enter(params = {}) {
    this.params = params; this.mode = params.mode === 'edit' ? 'edit' : params.mode === 'station' ? 'station' : 'battle'; this.t = 0;
    // STATION mode (user 2026-11-01: "จัดทัพให้หน้าเดียวกับ หน้าหลักจัดทัพ เพราะต้องวางหน้ากลางหลัง มีวางซัมม่อนได้เหมือนทีมหลักทุกอย่าง"): the same page
    // arranges the guard army of a war map tower / village (params.point): its own lines, seats and Summon seats; saved to the point
    // (game/wp_play.js wpStation) on บันทึก / Back. Only stationCandidates may stand there (never the steered hero, explorers, other guards).
    this.point = this.mode === 'station' && WAR_POINTS[params.point] ? params.point : null; this.pending = null;
    if (params.mode === 'station' && !this.point) this.mode = 'edit';
    // params.test (BATTLE TEST picker, ?scene=battletest; user 2026-10-28: "ทำระบบให้ ใส่เลือกขุนพลลงไปสู้เองได้"): the same page, but
    // nothing is saved - the picked army lives in game.battleTestArmy - and 'go' starts a test fight (game/march.js startBattleTest)
    this.test = !!params.test;
    { const pr = activeProfile(this.game); if (newHeroCount(pr)) { clearNewHeroes(pr); if (this.game.persist) this.game.persist(); } }   // the camp MyTeam "!" (new heroes) is seen
    this.game.audio.music('title');
    if (typeof document === 'undefined' || !document.body || typeof addEventListener !== 'function') return;   // headless tests: no real DOM
    const f = document.createElement('iframe');
    f.src = `army_table.html?embed=1&mode=${this.mode}`;
    // hidden until the page says it is whole ('shown', army_table.html shownWhenReady; bug 2026-11-06: a half-drawn page flashed first)
    f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:50;background:#0e0a07;opacity:0;transition:opacity .18s ease-out';
    f.setAttribute('allow', 'autoplay');
    document.body.appendChild(f);
    this.frame = f;
    const show = () => { if (this.frame === f) f.style.opacity = '1'; };
    this.showTimer = setTimeout(show, 4000);   // never stuck hidden (an old cached page with no 'shown')
    this.onMsg = (e) => { const d = e.data; if (d && d.type === MSG && e.source === f.contentWindow) { if (d.action === 'shown') { clearTimeout(this.showTimer); show(); return; } this.message(d); } };
    addEventListener('message', this.onMsg);
    setTimeout(() => { try { f.focus(); } catch (err) { /* ignore */ } }, 50);
  }

  exit() {
    if (this.onMsg && typeof removeEventListener === 'function') removeEventListener('message', this.onMsg);
    clearTimeout(this.showTimer);
    if (this.frame) this.frame.remove();
    this.frame = null; this.onMsg = null;
  }

  /** STATION mode 'init': the point's guard army, only the generals that may stand guard there. */
  stationInit() {
    const g = this.game, p = activeProfile(g), id = this.point, st = pointOf(id) || {}, L = guardLayout(st), ok = stationCandidates(p, id), okSet = new Set(ok);
    return { action: 'init', station: true, title: `จัดทัพเฝ้า${WAR_POINTS[id].th}`, icon: 'assets/img/icons/place/' + WAR_POINTS[id].type + '.png',
      army: L.army, seats: L.seats, unlocked: L.unlocked, lead: null, ctrl: null, leadInfo: null, summons: armySummons(p),
      captives: captiveRoster(p).filter((c) => okSet.has(c.id)), guards: [], dismissed: [], exploring: [], owned: ok,
      levels: p ? Object.fromEntries(ok.map((h) => [h, (p.heroes && p.heroes[h] && p.heroes[h].level) || 1])) : null };
  }
  /** STATION mode: save the page's layout to the point (online: the server). -> promise */
  async commitStation(toast = true) {
    if (!this.pending) return { ok: true, n: null };
    const r = await wpStation(this.game, this.point, this.pending);
    if (r.ok) this.pending = null;
    if (toast) this.post({ action: 'toast', text: r.ok ? `ส่งขุนพล ${r.n} นายไปเฝ้า${WAR_POINTS[this.point].th}แล้ว ✓` : r.err });
    return r;
  }

  message(d) {
    const g = this.game;
    if (this.mode === 'station') {   // the war map guard army (never the main army)
      if (d.action === 'ready') { this.post(this.stationInit()); return; }
      if (d.action === 'save') { this.pending = { army: d.army || {}, seats: d.seats || null, unlocked: Array.isArray(d.unlocked) ? d.unlocked : [] }; return; }
      if (d.action === 'commit') { this.commitStation(true); return; }
      if (d.action === 'back') {
        g.audio.sfx('ui_back');
        const go = (r) => g.goto(this.params.back || 'warmap', Object.assign({ from: 'army', focus: this.point, stationMsg: r && r.ok && r.n != null ? `ส่งขุนพล ${r.n} นายไปเฝ้า${WAR_POINTS[this.point].th}แล้ว` : r && !r.ok ? r.err : null }, this.params.backParams || {}));
        this.commitStation(false).then(go, () => go(null));
      }
      return;
    }
    if (this.test && d.action === 'save') { g.battleTestArmy = d.army || {}; g.battleTestBuffs = d.buffs || null; return; }   // test: never the save
    if (d.action === 'save') { const p = activeProfile(g); if (p) { const rows = Object.assign({}, d.army || {}); keepExplorers(p, rows, d.seats); if (Array.isArray(d.unlocked)) p.armyUnlocked = d.unlocked.filter((k) => typeof k === 'string').slice(0, 6);   // the seats the player unlocked with Summon points (game/army_seats.js)
      if (d.buffs) p.armyBuff = d.buffs; if (d.seats) p.armySeats = d.seats; setArmy(g, p, rows); } return; }   // explorers keep their seat   // armySeats: who sits in which seat (army = the plain lists)   // every change on the page (+ row buffs for the war map)
    if (d.action === 'ready') { const p = activeProfile(g); this.post({ action: 'init', army: (this.test && g.battleTestArmy) || armyOf(p), seats: this.test ? null : (p && p.armySeats) || null, lead: p && p.heroId, ctrl: controlHeroOf(p), leadInfo: leadInfo(p), summons: armySummons(p), unlocked: this.test ? null : (p && Array.isArray(p.armyUnlocked) ? p.armyUnlocked : null), captives: captiveRoster(p), guards: (p && p.prisonGuards) || [], dismissed: (p && p.dismissedHeroes) || [], exploring: this.test ? [] : exploringIds(p), injured: this.test ? {} : injuredMap(p), now: Date.now(), owned: this.test ? null : ownedIds(p), levels: p ? Object.fromEntries(ownedIds(p).map((id) => [id, (p.heroes && p.heroes[id] && p.heroes[id].level) || 1])) : null, traits: p ? Object.fromEntries(ownedIds(p).map((id) => [id, heroTraitIds(p, id)])) : null, copies: copyRoster(p) }); return; }   // levels: the roster showed Lv1 for everyone (bug 2026-10-29)   // dismissed: off the roster (fix 2026-10-25)
    if (d.action === 'back') { g.audio.sfx('ui_back'); g.goto(this.params.back || 'hub', Object.assign({ from: 'army' }, this.params.backParams || {})); return; }
    if (d.action !== 'go' || this.mode !== 'battle') return;
    if (this.test) { this.goTest(d.rows || {}); return; }
    const prof = activeProfile(g);
    if (prof && !canAdventure(g, prof)) {
      g.audio.sfx('ui_back');
      this.post({ action: 'toast', text: `Stamina หมด · +1 ใน ${fmtCountdown(staminaNextMs(prof))}` });
      return;
    }
    const rows = d.rows || {};
    if (prof) { prof.armyBuff = Object.fromEntries(['back', 'mid', 'front'].map((k) => [k, (rows[k] && rows[k].buff) || null])); const ar = Object.fromEntries(['back', 'mid', 'front'].map((k) => [k, (rows[k] && rows[k].ids) || []])); keepExplorers(prof, ar, null); setArmy(g, prof, ar); }   // explorers keep their seat
    const players = armyParty(g, this.params.hostDev);
    if (!players.length) return;
    g.lobby = players; g.lobbySummons = []; g.lobbyFrom = 'army';
    g.audio.sfx('blessing');
    startMarch(g, players);   // MARCH adventure (game/march.js) - the old difficulty -> mission map flow is retired
  }

  /** BATTLE TEST: the picked rows -> a test fight (the leader first, then front / mid / back), nothing saved, no stamina. */
  goTest(rows) {
    const g = this.game, p = activeProfile(g), rowOf = {}, buffs = {}, ids = [];
    for (const k of ['front', 'mid', 'back']) {
      buffs[k] = (rows[k] && rows[k].buff) || null;
      for (const id of (rows[k] && rows[k].ids) || []) if (!rowOf[id]) { rowOf[id] = k; ids.push(id); }
    }
    g.battleTestArmy = Object.fromEntries(['back', 'mid', 'front'].map((k) => [k, (rows[k] && rows[k].ids) || []]));
    const lead = p && (controlHeroOf(p) || jobHeroOf(p) || p.heroId), order =   // the steered general first (= the war, bug 2026-10-31)
      ids.includes(lead) ? [lead].concat(ids.filter((id) => id !== lead)) : ids;
    if (!order.length) { this.post({ action: 'toast', text: 'ใส่ขุนพลลงทัพก่อน' }); return; }
    g.audio.sfx('blessing');
    startBattleTest(g, { heroes: order.join(','), rows: rowOf, buffs, picked: true, bg: g.battleTestBg || 0, foes: g.battleTestFoes || '', boss: g.battleTestBoss || 0, diff: g.battleTestDiff || '' });
  }

  post(o) { try { this.frame && this.frame.contentWindow.postMessage(Object.assign({ type: MSG }, o), '*'); } catch (e) { /* ignore */ } }

  update(dt) { this.t += dt; }
  render(ctx) { ctx.fillStyle = '#0e0a07'; ctx.fillRect(0, 0, W, H); }
}
