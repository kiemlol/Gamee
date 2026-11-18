// WORLD / REGION (user 2026-10-24: "ระบบยึดเมืองสำหรับผู้เล่นในอนาคต ... ปิดจุดต่างๆก่อน เหลือแค่เมืองเดียว เมื่อกดเข้าไปจะมี map ที่ซูมเข้าไป"):
// the world view shows only game/regions.js WORLD_CITIES; picking one zooms into its REGION map (home landmarks + 30 stages,
// a boss every 10th); Back / Esc zooms out. params.region opens a region directly. Plan: docs/design/warmap_regions_plan.md.
// WAR MAP (user 2026-10-24: "ลองออกแบบ แผนที่ใหญ่สามก๊ก ... กด adventure แล้วเลือกสถานที่เราจะไปได้ ... เมื่อกดเลือกไปจะบอกรายละเอียดว่า
// มีบอสอะไร ด่านเป็นแบบไหน ดรอปอะไรบ้าง ถึงไปได้ ไม่ต้องเข้าหน้า loadout หรือจัดทัพแล้ว เพราะจัดเสร็จแล้วในเมือง เข้าสู้ได้เลย").
// Camp ADVENTURE opens this painted map of the Three Kingdoms (bg/warmap) with one pin per place (game/march.js
// MARCH_LOCATIONS). Picking a pin opens the parchment panel: the boss, the land / stage type, the foes, the drops
// (game/node_info.js, the same rules as the room loot) and the Stamina cost. GO starts the march at once with the army
// saved in camp (march.armyParty: profile.army + row buffs, arranged with the MyTeam button) - no army page in between.
// Places without a level yet are locked ("coming soon").
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, drawCover, panel, glow, vignette, button, roundRect, wrapText } from '../core/render.js';
import { header, heroBadge } from '../core/ui.js';
import { clamp, easeOutBack } from '../core/math.js';
import { ALL_ENEMIES } from '../data/enemies.js';
import { HEROES } from '../data/heroes.js';
import { activeProfile, armyOf, canAdventure, staminaNextMs, fmtCountdown, tickStamina } from '../game/profile.js';
import { ch1Open, ch1Of } from '../game/chapter1.js';
import { ch2Open, ch2Of } from '../game/chapter2.js';   // Chapter 2: the Zhongshan stages
import { withGuests } from '../game/chapter1_start.js';   // Chapter 1: stages open one by one, the Peach Blossom guest
import { MARCH_TIME, MARCH_LEVELS, levelFoes, armyParty, startMarch } from '../game/march.js';
import { WORLD_CITIES, REGIONS, REGION2_STORY } from '../game/regions.js';   // world view = open cities only; a city zooms into its region (30 stages)
// WAR MAP TOWERS + VILLAGES + REGION 2 (user 2026-10-31): the two watchtowers (online capture points, game/war_points.js + game/wp_play.js),
// the villages (game/villages.js) and Zhongshan open after Zhang Jiao; panels / the station picker / the story beat: scenes/warmap_points.js
import { WAR_POINTS, WP_ORDER, wpUnlocked, pointWord } from '../game/war_points.js';
import { VILLAGES } from '../game/villages.js';
import { WP, wpRefresh, wpResolve, wpAttack, wpClaim, isMine } from '../game/wp_play.js';
import { renderTowerPanel, renderVillagePanel, renderStory, renderPointPin, renderPlates, renderFoodPopup, openPicker, storyClick, wpFmt } from './warmap_points.js';
import { nodeInfo } from '../game/node_info.js';
import { stageDropPreview } from '../game/qilin_hunt.js';   // the real Chapter 1 drops of a stage
import { clockPhase, phaseName, nightAmount, twilightAmount, nextPhase, fmtClock, TIME_TH } from '../game/world_clock.js';
import { itemTile } from './hub_ui.js';
import { spriteInBox } from './codex_text.js';
import { screenBg, chunky, ink, icon, Pointer, hintRow, anyTok, INK, INK_SOFT } from './screens_ui.js';

const PX = 1250, PY = 120, PW = 640, PH = 880;   // detail panel (right side)
const PIN_R = 30;
const ZOOM_T = 0.75;   // world -> region zoom (s)
// DAY / NIGHT (user 2026-10-24: "ใน map ยังมีลูกเล่นไม่พอ ให้ทำโหมดกลางวันกลางคืนด้วย" -> "ไม่ให้กดได้เอง มันจะมีเวลาของมัน กลางวัน 40 นาที
// กลางคืน 20 นาที"): the map follows the shared real-time clock (game/world_clock.js): day, a warm dusk, a moonlit night
// (bg/warmap_night cross-fades in, lanterns glow at every place, fireflies), a pink dawn. The sun / moon on the header only SHOWS
// the time and how long until it changes. Clouds drift over the map by day. ?clock=<minutes> shifts the clock (testing).
const nightOf = nightAmount, glowOf = twilightAmount;
const DN_BTN = { x: 1850, y: 56, r: 34 };   // clock (display only), right of the header sign
const PRISON_BTN = { x: 150, y: 32, w: 220, h: 52 };   // left of the header sign   // คุกเชลย (scenes/prison.js)
/** Place types (game/march.js MARCH_LOCATIONS type) -> Thai label; icons/place/<type> (assets/src/march/place_icons). */
const isCh2 = (loc) => !!(loc && loc.level && loc.level.startsWith('ch2_'));
const TYPE_TH = { city: 'เมือง', village: 'หมู่บ้าน', bandit: 'รังโจร', mine: 'เหมืองแร่', mill: 'โรงตัดไม้', fort: 'ป้อมปราการ', port: 'ท่าเรือ', temple: 'วัด / ศาลเจ้า', camp: 'ค่ายทหาร', pass: 'ด่านช่องเขา', tomb: 'สุสานโบราณ', boss: 'สนามรบใหญ่',
  farm: 'นาข้าว', market: 'เมืองตลาด', training: 'ลานฝึกทหาร', watchtower: 'หอสัญญาณ', bridge: 'สะพาน', cave: 'ถ้ำภูเขา', bamboo: 'ป่าไผ่',
  ranch: 'คอกม้า', forge: 'โรงตีเหล็ก', palace: 'พระราชวัง', maze: 'ค่ายกลแปดทิศ', navy: 'ค่ายทัพเรือ' };   // 12 more icons (user 2026-10-24: "เอาไปใส่เลย สวยดี")

export default class WarMapScene {
  constructor(game) { this.game = game; this.t = 0; this.flies = null; this.clouds = null; this.sel = 0; this.open = false; this.ptr = new Pointer(); this.pins = []; this.btn = null; this.toast = null; this.done = false; this.view = 'world'; this.region = null; this.zoom = null; }

  enter(params = {}) {
    this.params = params; this.t = 0; this.done = false; this.toast = null; this.open = !!params.open;
    this.view = params.region && REGIONS[params.region] ? 'region' : 'world'; this.region = this.view === 'region' ? params.region : null; this.zoom = null;
    this.sel = this.firstSel(); this.pick = null; this.story = null; this.pbtns = []; this.busy = false; this._world = null;
    if (params.focus) { const k = this.places().findIndex((q) => q.id === params.focus); if (k >= 0) { this.sel = k; this.open = true; } }
    this.game.audio.music('title');
    // region 2 just opened (or an old save that beat Zhang Jiao before it existed): the story beat once (profile.wmSeen.zs)
    const p = activeProfile(this.game);
    if (p && wpUnlocked(p) && !(p.wmSeen && p.wmSeen.zs)) this.story = { t: 0, data: REGION2_STORY };
    if (p && wpUnlocked(p)) this.refreshPoints(!!params.resolve || !!p.wpPending);
    if (params.stationMsg) this.say(params.stationMsg, '#b8f07a');   // back from the station army page
    const vp = p && p.vPending;   // a won village fight: what it paid
    if (vp && VILLAGES[vp.id]) { delete p.vPending; this.say(`${VILLAGES[vp.id].th}: Silver +${vp.silver} · ความสัมพันธ์ +${vp.gw}${vp.lvUp ? ` · Lv ${vp.lvUp}!` : ''}`, '#b8f07a'); }
  }
  /** Towers: refresh (server / save), then settle a won tower fight -> the station picker. */
  async refreshPoints(resolve) {
    this.busy = true;
    try {
      await wpRefresh(this.game);
      if (resolve) {
        const r = await wpResolve(this.game);
        if (r && r.ok) { this.say(`ยึด${WAR_POINTS[r.id].th}สำเร็จ! เลือกขุนพลไปเฝ้า${pointWord(r.id)}`, '#b8f07a'); this.focusPin(r.id); openPicker(this, r.id); }
        else if (r) { this.say(r.err || 'ยึดไม่สำเร็จ', '#ff9a8a'); this.focusPin(r.id); }
      }
    } catch (e) { console.warn('[warmap] towers', e); }
    this.busy = false;
  }
  focusPin(id) { if (this.view !== 'world') return; const k = this.places().findIndex((q) => q.id === id); if (k >= 0) { this.sel = k; this.open = true; } }
  /** A tower / village action from its panel (async server calls: one at a time). */
  async act(fn) {
    if (this.busy) return;
    this.busy = true;
    try { await fn(); } catch (e) { console.warn('[warmap] action', e); this.say('เกิดข้อผิดพลาด ลองใหม่อีกครั้ง', '#ff9a8a'); }
    this.busy = false;
  }

  update(dt) {
    const g = this.game;
    this.t += dt;
    if (this.toast && (this.toast.t -= dt) <= 0) this.toast = null;
    if (this.zoom && (this.zoom.t += dt) >= ZOOM_T) this.zoomDone();
    if (this.done || this.zoom) return;
    if (this.story) { this.story.t += dt; storyClick(this, this.ptr.update(), input.menuAny()); return; }   // the region-2 story beat (modal)
    const m = input.menuAny(), p = this.ptr.update(), n = this.places().length;
    if (m.back) {
      g.audio.sfx('ui_back');
      if (this.open) { this.open = false; return; }
      if (this.view === 'region') { this.zoomOut(); return; }
      this.done = true; g.goto(this.params.back || 'hub', { from: 'warmap' }, 'iris'); return;
    }
    let s = this.sel;
    if (m.left || m.up) s = (s + n - 1) % n;
    if (m.right || m.down) s = (s + 1) % n;
    if (s !== this.sel) { this.sel = s; this.open = true; g.audio.sfx('ui_move'); }
    if (p.click) {
      if (this.open && this.btn && p.in(this.btn)) { this.go(); return; }
      if (this.open) { const b = (this.pbtns || []).find((q) => q.fn && p.in(q)); if (b) { this.game.audio.sfx('ui_confirm'); b.fn(); return; } }   // tower / village panel buttons
      if (this.backBtn && p.in(this.backBtn)) { g.audio.sfx('ui_back'); if (this.view === 'region') this.zoomOut(); else { this.done = true; g.goto(this.params.back || 'hub', { from: 'warmap' }, 'iris'); } return; }
      const k = this.pins.findIndex((r) => Math.hypot(p.x - r.x, p.y - r.y) < PIN_R + 10);
      if (k >= 0) { this.sel = k; this.open = true; g.audio.sfx('ui_card', { vol: 0.7 }); return; }
      if (this.open && !(p.x >= PX && p.x <= PX + PW && p.y >= PY && p.y <= PY + PH)) this.open = false;
      return;
    }
    if (this.t > 0.3 && m.confirm) { if (!this.open) { this.open = true; g.audio.sfx('ui_card', { vol: 0.7 }); } else this.go(); }
  }

  /** Shared world clock phase 0..1 (game/world_clock.js; ?clock=<minutes> shifts it for testing). */
  // NO day / night and NO prison on the map (user 2026-10-29: "ในหน้า story ให้เอากลางวันกลางคืนออก คุกเชลย ออก"): always plain daytime
  get ph() { return 0.4; }

  /** The pins of the current view: open world cities, or the region's home landmarks + stages. */
  // stages not reached yet are HIDDEN (user 2026-10-25: "ด่านที่ยังไม่ถึงคิว ซ่อนไว้ก่อน แสดงแค่ด่านถัดไปแค่นั้นพอ"): cleared stages + the next one only
  places() {
    if (this.view === 'region' && REGIONS[this.region]) { const R = REGIONS[this.region]; return R.places.filter((q) => !q.no || R.preview || this.stageOpen(q)); }   // preview: a new region shows its planned stages
    const p = activeProfile(this.game);
    if (!wpUnlocked(p)) return WORLD_CITIES.filter((c) => !c.unlock);   // before Zhang Jiao: Jizhou only
    if (!this._world) this._world = WORLD_CITIES.concat(WP_ORDER.map((id) => Object.assign({ wpoint: id }, WAR_POINTS[id])),
      Object.values(VILLAGES).filter((v) => v.map === 'world').map((v) => ({ id: v.id, village: true, name: v.name, th: v.th, type: 'village', x: v.x, y: v.y })));
    return this._world;
  }
  firstSel() { const L = this.places(); return Math.max(0, this.view === 'region' ? L.findIndex((q) => q.no === 1) : 0); }
  /** Zoom from the world map into a city's region (and back). */
  enterRegion(city) {
    if (!city || !REGIONS[city.region]) return;
    this.zoom = { t: 0, dir: 1, x: city.x * W, y: city.y * H, to: city.region }; this.open = false;
    this.game.audio.sfx('blessing', { vol: 0.5 });
  }
  zoomOut() {
    const c = WORLD_CITIES.find((q) => q.region === this.region) || WORLD_CITIES[0];
    this.zoom = { t: 0, dir: -1, x: c.x * W, y: c.y * H, to: null }; this.open = false;
    this.game.audio.sfx('ui_back');
  }
  zoomDone() {
    const z = this.zoom; this.zoom = null;
    if (z.dir > 0) { this.view = 'region'; this.region = z.to; } else { this.view = 'world'; this.region = null; }
    this.sel = this.firstSel(); this.pins0 = null;
  }

  /** Day / night layers over the day painting: night painting cross-fade, dusk / dawn tint, drifting clouds, fireflies. */
  renderSky(ctx, t, nightBg = 'bg/warmap_night') {
    const n = nightOf(this.ph), gk = glowOf(this.ph);
    if (n > 0.01) {
      if (nightBg && assets.has(nightBg)) { const a = ctx.globalAlpha; ctx.globalAlpha = a * n; drawCover(ctx, nightBg, 0, 0, W, H, { zoom: 1 }); ctx.globalAlpha = a; }
      else { ctx.fillStyle = `rgba(10,18,60,${0.55 * n})`; ctx.fillRect(0, 0, W, H); }
    }
    if (gk > 0.01) { ctx.fillStyle = phaseName(this.ph) === 'dawn' ? `rgba(255,150,170,${0.16 * gk})` : `rgba(255,120,40,${0.2 * gk})`; ctx.fillRect(0, 0, W, H); }
    // clouds: soft white puffs drifting east (fade out at night)
    if (!this.clouds) this.clouds = Array.from({ length: 7 }, (_, i) => ({ x: Math.random() * W, y: 160 + Math.random() * 760, r: 140 + Math.random() * 120, v: 14 + Math.random() * 16 }));
    const ca = 0.16 * (1 - n * 0.75);
    for (const c of this.clouds) {
      c.x += c.v / 60; if (c.x - c.r * 1.6 > W) { c.x = -c.r * 1.6; c.y = 160 + Math.random() * 760; }
      glow(ctx, c.x, c.y, c.r, '#ffffff', ca); glow(ctx, c.x + c.r * 0.7, c.y + 14, c.r * 0.75, '#ffffff', ca * 0.9); glow(ctx, c.x - c.r * 0.6, c.y + 20, c.r * 0.6, '#ffffff', ca * 0.8);
    }
    // fireflies by night
    if (n > 0.2) {
      if (!this.flies) this.flies = Array.from({ length: 46 }, () => ({ x: Math.random() * W, y: 130 + Math.random() * 850, s: Math.random() * 10, v: 0.4 + Math.random() * 0.8 }));
      for (const f of this.flies) {
        const fx = f.x + Math.sin(t * f.v + f.s) * 40, fy = f.y + Math.cos(t * f.v * 0.8 + f.s * 2) * 26;
        const tw = 0.5 + 0.5 * Math.sin(t * 3 + f.s * 7);
        glow(ctx, fx, fy, 14, '#d8ff7a', (n - 0.2) * 0.9 * tw);
      }
    }
  }

  openPrison() { const g = this.game; g.audio.sfx('ui_confirm'); this.done = true; g.goto('prison', { back: 'warmap', backParams: { back: this.params.back || 'hub', hostDev: this.params.hostDev, region: this.view === 'region' ? this.region : undefined } }, 'fade'); }   // back to the same view

  /** Header: the carved red-lacquer beam with gold dragons and the title plaque (codex, ui/warmap_header; user 2026-10-24:
   *  "เปลี่ยนแผ่นป้ายไม้ข้างบนใหม่ วาดใหม่ตกแต่งให้สวยงาม"). Fallback: the old plank header. */
  renderHeader(ctx, t) {
    if (!assets.has('ui/warmap_header')) { header(ctx, 'WAR MAP', 50, { h: 92, size: 66 }); return; }
    const rv = this.view === 'region', sw = rv ? 900 : 1120, img = assets.img('ui/warmap_header'), sh = sw * img.height / img.width, x0 = W / 2 - sw / 2, y0 = rv ? -26 : -14;   // region: a smaller sign (stages near the top)
    const sway = Math.sin(t * 1.3) * 0.004;   // lanterns / tassels swing a little
    ctx.save(); ctx.translate(W / 2, y0); ctx.rotate(sway); ctx.drawImage(img, -sw / 2, 0, sw, sh); ctx.restore();
    const n = nightOf(this.ph);
    if (n > 0.2) for (const fx of [0.055, 0.945]) glow(ctx, x0 + sw * fx, y0 + sh * 0.68, 60, '#ffc060', 0.5 * n * (0.85 + 0.15 * Math.sin(t * 6 + fx * 9)));   // lit lanterns at night
    const title = rv && REGIONS[this.region] ? REGIONS[this.region].name.toUpperCase() : 'WAR MAP';
    chunky(ctx, title, W / 2, y0 + sh * 0.31, rv ? 48 : 58, { gradient: ['#fff6c8', '#ffb81e'], maxWidth: sw * 0.34 });
  }

  /** Sun / moon clock on the header (display only) + the time until the next change. */
  renderClock(ctx, t) {
    // คุกเชลย button (prisoners waiting for an answer)
    const nP = ((activeProfile(this.game) || {}).captives || []).length, B = PRISON_BTN;
    roundRect(ctx, B.x, B.y, B.w, B.h, 24); ctx.fillStyle = nP ? 'rgba(60,24,12,0.88)' : 'rgba(20,12,8,0.78)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = nP ? '#ffd86a' : '#8a6a3a'; ctx.stroke();
    text(ctx, nP ? `คุกเชลย (${nP})` : 'คุกเชลย', B.x + B.w / 2, B.y + B.h / 2 + 1, { size: 24, font: 'body', weight: 800, color: nP ? '#ffe6a0' : '#cdbb98', sw: 3 });
    if (nP) glow(ctx, B.x + B.w - 10, B.y + 8, 26, '#ff6a3a', 0.5 + 0.2 * Math.sin(t * 5));
    const n = nightOf(this.ph), { x, y, r } = DN_BTN;
    const nx = nextPhase();
    const label = TIME_TH[phaseName(this.ph)], sub = `${TIME_TH[nx.name]}ใน ${fmtClock(nx.ms)}`;
    roundRect(ctx, x - 260, y - 30, 238, 60, 22); ctx.fillStyle = 'rgba(20,12,8,0.8)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c9a050'; ctx.stroke();
    text(ctx, label, x - 141, y - 9, { size: 24, font: 'body', weight: 900, color: n > 0.5 ? '#cfe0ff' : '#ffe6a0', sw: 3 });
    text(ctx, sub, x - 141, y + 15, { size: 17, font: 'body', weight: 700, color: '#d8c8a8', sw: 3 });
    glow(ctx, x, y, r * 2, n > 0.5 ? '#9fc0ff' : '#ffd040', 0.45);
    const tid = 'icons/time_' + phaseName(this.ph);   // Three Kingdoms time medallions (user 2026-10-25: new day / night art)
    if (assets.has(tid)) drawSprite(ctx, tid, x, y, { ax: 0.5, ay: 0.5, h: r * 2.5, raw: true });
  }

  say(msg, color = '#ffd0a0') { this.toast = { s: msg, t: 2.6, color }; }
  /** Chapter 1: a region stage is open once the stage before it is won (game/chapter1.js ch1Open; ?ch1=all opens all). */
  stageOpen(loc) { return !loc || !loc.no || (isCh2(loc) ? ch2Open : ch1Open)(activeProfile(this.game), loc.no, this.game.params); }
  /** Stages of this place's chapter already won. */
  wonUpTo(loc) { const p = activeProfile(this.game); return isCh2(loc) ? ch2Of(p).cleared || 0 : ch1Of(p).cleared; }
  /** 'day' | 'dusk' | 'night' | 'dawn' from the shared world clock (the battle keeps it: game/march.js MARCH_TIME). */
  timeOfDay() { return phaseName(this.ph); }

  /** Tower panel main button: claim the food (ours) or attack. */
  towerGo(id) {
    const g = this.game, st = WP.points[id], prof = activeProfile(g);
    if (!st || this.busy) return;
    if (isMine(st)) {
      this.act(async () => { const r = await wpClaim(g, id); if (r.ok) { g.audio.sfx('blessing', { vol: 0.6 }); this.gotFood = { item: r.item, n: r.n, mailed: r.mailed, t: 0 }; this.say(r.mailed ? `กระเป๋าเต็ม · ส่ง ${r.mailed} ชิ้นไปที่จดหมาย` : 'ได้เสบียงแล้ว! กดใช้ในกระเป๋าเพื่อเติม Stamina', '#9fe8ff'); } else this.say(r.err, '#ffd0a0'); });   // the item popup: scenes/warmap_points.js renderFoodPopup
      return;
    }
    if (st.shieldUntil > Date.now()) { g.audio.sfx('ui_back'); this.say(`${pointWord(id)}นี้ยังมีโล่ตั้งตัว · อีก ${wpFmt(st.shieldUntil - Date.now())}`); return; }
    if (prof && !canAdventure(g, prof)) { g.audio.sfx('ui_back'); this.say(`Stamina หมด · +1 ใน ${fmtCountdown(staminaNextMs(prof))}`); return; }
    this.act(async () => { const r = await wpAttack(g, id); if (r.ok) this.done = true; else { g.audio.sfx('ui_back'); this.say(r.err || 'บุกไม่ได้', '#ff9a8a'); } });
  }

  /** GO: the saved army marches into the chosen place (no army page). */
  go() {
    const g = this.game, loc = this.places()[this.sel];
    if (loc && loc.region) { this.enterRegion(loc); return; }   // world city -> its region map
    if (loc && loc.village) return;   // villages: the panel buttons
    if (loc && loc.wpoint) { this.towerGo(loc.wpoint); return; }
    if (loc && loc.camp) { g.audio.sfx('ui_confirm'); this.done = true; g.goto('hub', { from: 'warmap' }, 'iris'); return; }   // our castle = the camp
    if (!loc || !loc.level || !MARCH_LEVELS[loc.level]) { g.audio.sfx('ui_back'); this.say(loc && loc.home ? 'เนื้อเรื่องเร็วๆ นี้' : 'ยังไม่เปิด · เร็วๆ นี้'); return; }
    if (!this.stageOpen(loc)) { g.audio.sfx('ui_back'); this.say(`ผ่านด่าน ${loc.no - 1} ก่อน`); return; }
    const prof = activeProfile(g);
    if (prof && !canAdventure(g, prof)) { g.audio.sfx('ui_back'); this.say(`Stamina หมด · +1 ใน ${fmtCountdown(staminaNextMs(prof))}`); return; }
    const players = armyParty(g, this.params.hostDev);
    if (!players.length) return;
    if (loc.no) withGuests(g, players, loc.no, loc.level);   // story guests: the three brothers (stages 1-2), the Peach Blossom girl (3-30)
    this.done = true;
    if (prof) prof.lastStage = { region: this.region, no: loc.no || 0, level: loc.level };   // AUTO replays the last stage fought (autoplay.js mapLoop)
    g.lobby = players; g.lobbySummons = []; g.lobbyFrom = 'warmap';
    g.audio.sfx('blessing');
    startMarch(g, players, loc.level, this.timeOfDay());   // the battle keeps the map's time of day (game/march.js MARCH_TIME)
  }

  render(ctx) {
    const t = this.t;
    ctx.fillStyle = '#0b0712'; ctx.fillRect(0, 0, W, H);
    if (this.zoom) { this.renderZoom(ctx, t); return; }
    this.renderMap(ctx, t, this.view);
    vignette(ctx, 0.35 + 0.2 * nightOf(this.ph));
    this.renderHeader(ctx, t);   // under the pins: the hanging lanterns / tassels never hide a place
    if (this.view === 'region') this.renderRoad(ctx, t);
    this.renderPins(ctx, t);
    this.renderArmy(ctx);
    this.pbtns = [];
    if (this.open) this.renderPanel(ctx, t);
    // back button (top-left)
    this.backBtn = { x: 24, y: 120, w: 170, h: 64 };
    button(ctx, 'Back', 24 + 85, 120 + 32, 170, 64, { color: '#6a4a2a', size: 30 });
    if (this.toast) {
      const a = clamp(this.toast.t / 0.4, 0, 1);
      roundRect(ctx, W / 2 - 460, H - 190, 920, 64, 32); ctx.fillStyle = `rgba(16,8,6,${0.85 * a})`; ctx.fill();
      text(ctx, this.toast.s, W / 2, H - 158, { size: 28, font: 'body', weight: 800, color: this.toast.color, sw: 4, alpha: a, maxWidth: 880 });
    }
    if (this.gotFood) renderFoodPopup(ctx, this, t);   // รับเสบียง: the food item popup
    if (this.story) renderStory(ctx, this, t);
    const cur = this.places()[this.sel];
    const act = !this.open ? 'ดูรายละเอียด' : cur && cur.region ? 'เข้าแคว้น' : cur && cur.camp ? 'กลับค่าย' : cur && cur.level ? 'ไปรบ!' : cur && cur.wpoint ? (isMine(WP.points[cur.wpoint]) ? 'รับเสบียง' : 'บุกยึด') : cur && cur.village ? 'กดปุ่มในแผง' : 'ยังไม่เปิด';
    hintRow(ctx, [[[anyTok('move')], 'เลือกสถานที่'], [[anyTok('confirm')], act], [[anyTok('back')], this.view === 'region' ? 'แผนที่โลก' : 'กลับ']]);
  }

  /** The painting of a view + its day / night layers. */
  renderMap(ctx, t, view) {
    const R = view === 'region' ? REGIONS[this.region] : null, bg = R ? R.bg : 'bg/warmap';
    if (assets.has(bg)) drawCover(ctx, bg, 0, 0, W, H, { zoom: 1 });
    else if (R && R.fallback && assets.has(R.fallback.bg)) {   // the region painting is not drawn yet: the world map zoomed on the town (placeholder)
      const F = R.fallback;
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(F.zoom, F.zoom); ctx.translate(-F.x * W, -F.y * H); drawCover(ctx, F.bg, 0, 0, W, H, { zoom: 1 }); ctx.restore();
      ctx.fillStyle = 'rgba(40,24,8,0.18)'; ctx.fillRect(0, 0, W, H);
    } else screenBg(ctx, 'bg/results_win', 0.4);
    this.renderSky(ctx, t, view === 'world' ? 'bg/warmap_night' : null);
  }
  /** World <-> region zoom: the world map scales up around the city pin and the region painting fades in. */
  renderZoom(ctx, t) {
    const z = this.zoom, k0 = clamp(z.t / ZOOM_T, 0, 1), k = z.dir > 0 ? k0 : 1 - k0, e = k * k * (3 - 2 * k);
    const sc = 1 + e * 2.6, cx = z.x + (W / 2 - z.x) * e, cy = z.y + (H / 2 - z.y) * e;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-z.x, -z.y);
    const v0 = this.view; this.view = 'world'; this.renderMap(ctx, t, 'world'); this.view = v0;
    ctx.restore();
    const fa = clamp((e - 0.45) / 0.55, 0, 1);
    if (fa > 0) {
      const a = ctx.globalAlpha, rg = z.to || this.region, bg = REGIONS[rg] && REGIONS[rg].bg;
      ctx.globalAlpha = a * fa;
      if (bg && assets.has(bg)) drawCover(ctx, bg, 0, 0, W, H, { zoom: 1 + (1 - fa) * 0.25 });
      ctx.globalAlpha = a;
    }
    vignette(ctx, 0.45);
  }
  /** Region road: a dotted gold line through the stages in order (1 -> 30). */
  renderRoad(ctx, t) {
    if (REGIONS[this.region] && REGIONS[this.region].paintedRoad) return;   // the new map paints its own road
    const L = this.places().filter((q) => q.no).sort((a, b) => a.no - b.no);
    ctx.save(); ctx.lineWidth = 5; ctx.lineCap = 'round';
    if (ctx.setLineDash) ctx.setLineDash([2, 16]);
    ctx.strokeStyle = 'rgba(255,220,120,0.75)';
    ctx.beginPath(); L.forEach((q, i) => { if (i) ctx.lineTo(q.x * W, q.y * H); else ctx.moveTo(q.x * W, q.y * H); }); ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);
    ctx.restore();
  }

  /** Map pins: open places glow gold (the picked one pulses), locked ones are grey with a lock. */
  renderPins(ctx, t) {
    this.pins = [];
    const hov = this.pins0 ? this.pins0.findIndex((r) => Math.hypot(this.ptr.x - r.x, this.ptr.y - r.y) < PIN_R + 10) : -1;
    const region = this.view === 'region';
    this.places().forEach((loc, i) => {
      const x = loc.x * W, y = loc.y * H, on = !!((loc.level && this.stageOpen(loc)) || loc.region || loc.camp), sel = i === this.sel && this.open, hv = i === hov;
      this.pins.push({ x, y });
      if (loc.wpoint || loc.village) { renderPointPin(ctx, this, loc, i, x, y, sel, hv, t); return; }   // towers / villages (scenes/warmap_points.js)
      const k = easeOutBack(clamp((t - 0.1 - i * 0.025) / 0.4, 0, 1));
      if (k <= 0) return;
      const r = PIN_R * k * (loc.region ? 1.6 : region && loc.type === 'boss' ? 1.35 : region && !loc.home ? 0.85 : 1) * (sel ? 1.3 + Math.sin(t * 4) * 0.05 : hv ? 1.15 : on ? 1.1 : 1);
      if (on || sel) glow(ctx, x, y, r * 3, sel ? '#ffd23f' : '#ffb040', sel ? 0.6 : 0.35 + Math.sin(t * 3 + i) * 0.08);
      const nk = nightOf(this.ph);   // night: every place glows like a lantern (bandit dens: red campfire)
      if (nk > 0.15) glow(ctx, x, y, r * 2.8, loc.type === 'bandit' ? '#ff5a2a' : '#ffb040', 0.45 * nk * (0.85 + 0.15 * Math.sin(t * 5 + i * 1.7)));
      // map marker: dark disc + ring (gold = open, ivory = locked) so the place reads on the busy painting, the place icon on top
      ctx.beginPath(); ctx.arc(x, y + 6, r * 1.18, 0, Math.PI * 2); ctx.fillStyle = 'rgba(8,4,2,0.55)'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r * 1.12, 0, Math.PI * 2); ctx.fillStyle = on ? '#5a140e' : '#231a14'; ctx.fill();
      ctx.lineWidth = sel ? 6 : 4; ctx.strokeStyle = on ? '#ffd23f' : sel || hv ? '#fff3d0' : '#d8c8a8'; ctx.stroke();
      const ic = 'icons/place/' + (loc.type || 'city');
      if (assets.has(ic)) icon(ctx, ic, x, y - r * 0.12, r * 2.2, 'star', INK);
      else { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = on ? '#b8281e' : '#5a5046'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#ffd86a'; ctx.stroke(); }
      if (loc.no) {   // stage number badge (region)
        const bx = x - r * 0.78, by = y - r * 0.7;
        ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2); ctx.fillStyle = loc.type === 'boss' ? '#a01e14' : '#2a1a10'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
        text(ctx, String(loc.no), bx, by + 1, { size: 16, font: 'body', weight: 900, color: '#fff3d0', sw: 2 });
      }
      if (!on && !loc.home) {   // small lock badge: not built yet
        const lx = x + r * 0.72, ly = y + r * 0.62;
        ctx.beginPath(); ctx.arc(lx, ly, 11, 0, Math.PI * 2); ctx.fillStyle = '#2a201a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#c9b48a'; ctx.stroke();
        ctx.strokeStyle = '#e6dccb'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lx, ly - 2, 4, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#e6dccb'; ctx.fillRect(lx - 5, ly - 2, 10, 7);
      } else if (loc.no && loc.no <= this.wonUpTo(loc)) {   // won already: a green tick ribbon
        roundRect(ctx, x - 40, y - r - 24, 80, 24, 12); ctx.fillStyle = '#2e7a3a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
        text(ctx, 'ผ่านแล้ว', x, y - r - 12, { size: 17, font: 'body', weight: 900, color: '#f0fff0', sw: 3 });
      } else if (loc.level || loc.region) {   // open: a red "battle" / "enter" ribbon
        roundRect(ctx, x - 34, y - r - 24, 68, 24, 12); ctx.fillStyle = '#b8281e'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
        text(ctx, loc.region ? 'เข้าแคว้น' : 'ไปรบ', x, y - r - 12, { size: 17, font: 'body', weight: 900, color: '#fff3d0', sw: 3 });
      }
      // name plate: open places, the picked one and the one under the mouse (30+ places would crowd the map)
      if (loc.no) return;   // stages: no name plate (user 2026-10-25: "ไม่ต้องแสดงชื่อของด่าน มันรก เหลือแค่ชื่อปราสาทและหมู่บ้าน")
      if (!(on || sel || hv || loc.home || (region && loc.type === 'boss'))) return;
      const lw = Math.max(130, loc.name.length * 13 + 28);
      roundRect(ctx, x - lw / 2, y + r + 4, lw, 32, 16); ctx.fillStyle = sel ? 'rgba(90,20,14,0.94)' : 'rgba(20,12,8,0.86)'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = on ? '#e9c46a' : '#9a8e7c'; ctx.stroke();
      text(ctx, loc.name, x, y + r + 20, { size: 19, font: 'body', weight: 800, color: on ? '#fff3d8' : '#e6dccb', sw: 3 });
    });
    renderPlates(ctx, this);   // the picked tower / village name plate, over the other pins
    this.pins0 = this.pins;
  }

  /** The saved army (bottom-left): who marches if you press GO. */
  renderArmy(ctx) {
    const prof = activeProfile(this.game), a = armyOf(prof), ids = [];
    for (const k of ['front', 'mid', 'back']) for (const id of a[k]) if (HEROES[id]) ids.push(id);
    const x0 = 40, y0 = H - 128;
    roundRect(ctx, x0 - 16, y0 - 46, Math.max(460, 120 + ids.length * 64), 128, 18); ctx.fillStyle = 'rgba(16,9,6,0.82)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#c9a050'; ctx.stroke();
    const st = prof ? tickStamina(prof) : null;
    text(ctx, 'กองทัพของเรา', x0, y0 - 24, { size: 24, font: 'body', weight: 800, color: '#ffd86a', sw: 3, align: 'left' });
    if (st) text(ctx, `Stamina ${st.cur}/${st.max}`, x0 + 230, y0 - 24, { size: 22, font: 'body', weight: 800, color: '#9fe8ff', sw: 3, align: 'left' });
    if (!ids.length) { text(ctx, 'ยังไม่ได้จัดทัพ · จัดได้ที่ปุ่ม MyTeam (T) ในค่าย', x0, y0 + 30, { size: 22, font: 'body', weight: 700, color: '#f0d8b0', sw: 3, align: 'left' }); return; }
    ids.forEach((id, i) => heroBadge(ctx, id, x0 + 30 + i * 64, y0 + 32, 28, i));
  }

  /** Parchment panel of a world city (enter the region), a home landmark, or a coming-soon stage (with its planned boss). */
  renderInfoPanel(ctx, t, loc) {
    panel(ctx, PX, PY, PW, PH, 'parchment', { seed: 91 + this.sel });
    const cx = PX + PW / 2, l = PX + 40;
    chunky(ctx, loc.name.toUpperCase(), cx, PY + 64, 50, { maxWidth: PW - 60, gradient: loc.region || loc.camp ? ['#fff3c8', '#ffb81e'] : ['#e8e0d0', '#a89a88'] });
    ink(ctx, (loc.no ? `ด่าน ${loc.no} · ` : '') + loc.th, cx, PY + 112, 28, { color: '#7a2a10' });
    const ic = 'icons/place/' + (loc.type || 'city');
    if (assets.has(ic)) icon(ctx, ic, cx, PY + 250, 190);
    text(ctx, TYPE_TH[loc.type] || '', cx, PY + 362, { size: 26, font: 'body', weight: 900, color: '#7a2a10', sw: 0 });
    let y = PY + 410;
    if (loc.landTh) { wrapText(ctx, loc.landTh, l, y, PW - 80, 34, { size: 24, weight: 600, color: INK }); y += 80; }
    if (loc.story) { wrapText(ctx, loc.story, l, y, PW - 80, 32, { size: 22, weight: 600, color: INK_SOFT }); y += 80; }
    if (loc.boss) { text(ctx, 'บอส: ' + loc.boss, l, y + 10, { size: 23, font: 'body', weight: 900, color: '#a02a1a', sw: 0, align: 'left', maxWidth: PW - 80 }); y += 50; }
    this.btn = null;
    if (loc.region) {
      const R = REGIONS[loc.region], st = R ? R.places.filter((q) => q.no) : [], open = st.filter((q) => q.level && this.stageOpen(q)).length;
      text(ctx, `${st.length} ด่าน · บอส ${st.filter((q) => q.type === 'boss').length} แห่ง · เปิดแล้ว ${open} ด่าน`, cx, y + 20, { size: 24, font: 'body', weight: 800, color: INK, sw: 0 });
    }
    if (loc.region || loc.camp) {
      const by = PY + PH - 84, bs = 1 + Math.sin(t * 5) * 0.03;
      this.btn = { x: cx - 160, y: by - 40, w: 320, h: 80 };
      ctx.save(); ctx.translate(cx, by); ctx.scale(bs, bs);
      button(ctx, loc.region ? 'เข้าแคว้น' : 'กลับค่าย', 0, 0, 320, 80, { selected: true, color: '#b8281e', size: 40 });
      ctx.restore();
      return;
    }
    if (loc.level && loc.no) {   // Chapter 1 stage not reached yet
      chunky(ctx, 'LOCKED', cx, PY + PH - 120, 52, { gradient: ['#e8e0d0', '#9a8e7c'] });
      ink(ctx, `ผ่านด่าน ${loc.no - 1} ก่อน จึงจะเปิดด่านนี้`, cx, PY + PH - 62, 26, { color: INK_SOFT });
      return;
    }
    chunky(ctx, 'COMING SOON', cx, PY + PH - 120, 52, { gradient: ['#e8e0d0', '#9a8e7c'] });
    ink(ctx, loc.home ? 'เนื้อเรื่องเร็วๆ นี้' : 'ยังไม่เปิด · กำลังสร้างด่านนี้', cx, PY + PH - 62, 26, { color: INK_SOFT });
  }

  /** Parchment details of the picked place. */
  renderPanel(ctx, t) {
    const loc = this.places()[this.sel];
    if (!loc) return;
    if (loc.wpoint) { renderTowerPanel(ctx, this, loc, t); return; }
    if (loc.village) { renderVillagePanel(ctx, this, loc, t); return; }
    if (loc.region || loc.home || (!loc.level && loc.no) || !this.stageOpen(loc)) { this.renderInfoPanel(ctx, t, loc); return; }
    const L = loc.level && MARCH_LEVELS[loc.level];
    panel(ctx, PX, PY, PW, PH, 'parchment', { seed: 91 + this.sel });
    const cx = PX + PW / 2, l = PX + 40, r = PX + PW - 40;
    chunky(ctx, loc.name.toUpperCase(), cx, PY + 64, 52, { maxWidth: PW - 60, gradient: L ? ['#fff3c8', '#ffb81e'] : ['#e8e0d0', '#a89a88'] });
    ink(ctx, loc.th, cx, PY + 112, 28, { color: '#7a2a10' });
    this.btn = null;
    if (!L) {
      const ic = 'icons/place/' + (loc.type || 'city');
      if (assets.has(ic)) icon(ctx, ic, cx, PY + 260, 200);
      text(ctx, TYPE_TH[loc.type] || '', cx, PY + 380, { size: 26, font: 'body', weight: 900, color: '#7a2a10', sw: 0 });
      if (loc.landTh) wrapText(ctx, loc.landTh, l, PY + 430, PW - 80, 34, { size: 24, weight: 600, color: INK });
      chunky(ctx, 'COMING SOON', cx, PY + 640, 56, { gradient: ['#e8e0d0', '#9a8e7c'] });
      ink(ctx, 'ยังไม่เปิด · กำลังสร้างด่านนี้', cx, PY + 704, 26, { color: INK_SOFT });
      return;
    }
    if (loc.story) wrapText(ctx, loc.story, l, PY + 160, PW - 80, 32, { size: 23, weight: 600, color: INK });
    // boss
    const boss = levelFoes(loc.level).find((f) => f.boss), bd = boss && ALL_ENEMIES[boss.id];
    let y = PY + 236;
    ctx.fillStyle = 'rgba(90,58,28,0.3)'; ctx.fillRect(l, y - 8, PW - 80, 2);
    text(ctx, bd ? 'BOSS' : 'ศึกครั้งนี้', l, y + 18, { size: 24, font: 'body', weight: 900, color: '#a02a1a', sw: 0, align: 'left' });
    if (!bd && L.ch1) {   // Chapter 1 stage without a boss: its size and power
      const nw = L.stages.reduce((n, q) => n + q.waves.length, 0);
      text(ctx, `${L.stages.length} ช่วง · ${nw} ระลอก · พลังศัตรู x${L.power}`, l, y + 70, { size: 28, font: 'body', weight: 900, color: '#3a1a0a', sw: 0, align: 'left' });
      if (L.talk && L.talk.start) wrapText(ctx, L.talk.start[0][1], l, y + 110, PW - 80, 30, { size: 21, weight: 700, color: INK_SOFT });
    }
    if (bd) {
      roundRect(ctx, l, y + 36, 150, 150, 18); ctx.fillStyle = '#4a2420'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#ffc93c'; ctx.stroke();
      ctx.save(); roundRect(ctx, l, y + 36, 150, 150, 18); ctx.clip();
      spriteInBox(ctx, bd.sprite || 'bosses/' + boss.id, l + 6, y + 40, 138, 142, t, { still: true, shadow: false });
      ctx.restore();
      text(ctx, bd.name, l + 172, y + 74, { size: 30, font: 'body', weight: 900, color: '#3a1a0a', sw: 0, align: 'left', maxWidth: PW - 260 });
      text(ctx, bd.subtitle || '', l + 172, y + 110, { size: 22, font: 'body', weight: 700, italic: true, color: '#7a4a2a', sw: 0, align: 'left', maxWidth: PW - 260 });
      text(ctx, L.ch1 ? `บอสอยู่ช่วงสุดท้าย · พลัง x${L.power}${L.duel ? ' · มีการประลอง' : ''}` : `ด่าน: ${L.stages.length} ด่าน · บอสอยู่ด่าน ${L.stages.length}`, l + 172, y + 146, { size: 22, font: 'body', weight: 700, color: INK, sw: 0, align: 'left' });
    }
    // time of day: the battle keeps the map's phase (game/march.js MARCH_TIME)
    const tod = this.timeOfDay(), TM = MARCH_TIME[tod];
    if (TM) text(ctx, `ตอนนี้${TM.th}: ${TM.fx}`, boss ? l + 172 : l, boss ? y + 176 : y + 184, { size: 17, font: 'body', weight: 800, color: tod === 'night' ? '#2a3a8a' : tod === 'dusk' ? '#b0501a' : '#7a5a1a', sw: 0, align: 'left', maxWidth: PW - 80 });
    // land + foes
    y += 210;
    ctx.fillStyle = 'rgba(90,58,28,0.3)'; ctx.fillRect(l, y - 8, PW - 80, 2);
    text(ctx, 'สนามรบ', l, y + 18, { size: 24, font: 'body', weight: 900, color: '#6a4a2a', sw: 0, align: 'left' });
    text(ctx, loc.landTh || loc.land || '', l + 110, y + 18, { size: 22, font: 'body', weight: 700, color: INK, sw: 0, align: 'left', maxWidth: PW - 190 });
    // foes: normal ones first, then the elites; only as many as fit at a readable size (user 2026-10-30: "พวกตัวอีลิทที่เยอะไปจนภาพเหลือ
    // เล็กๆ ... แสดงผลเท่าที่ได้พอ") - the rest is a "+N" tile
    const allFoes = levelFoes(loc.level).filter((f) => !f.boss).sort((a, b) => !!(ALL_ENEMIES[a.id] || {}).elite - !!(ALL_ENEMIES[b.id] || {}).elite);
    const FMAX = 6, more = Math.max(0, allFoes.length - FMAX), foes = more ? allFoes.slice(0, FMAX - 1) : allFoes;
    const fsp = (PW - 80) / FMAX, fb = 76;
    if (more) {   // "+N more"
      const fx = l + foes.length * fsp + (fsp - fb) / 2;
      roundRect(ctx, fx, y + 40, fb, fb, 12); ctx.fillStyle = '#5a4030'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e6cf96'; ctx.stroke();
      text(ctx, `+${more + 1}`, fx + fb / 2, y + 40 + fb / 2, { size: 30, font: 'body', weight: 900, color: '#ffe9b0', sw: 0 });
      text(ctx, 'อีกหลายแบบ', fx + fb / 2, y + fb + 54, { size: 14, font: 'body', weight: 800, color: '#3a2414', sw: 0, maxWidth: fsp - 4 });
    }
    foes.forEach((f, k) => {
      const d = ALL_ENEMIES[f.id] || {}, fx = l + k * fsp + (fsp - fb) / 2;
      roundRect(ctx, fx, y + 40, fb, fb, 12); ctx.fillStyle = d.elite ? '#4a2424' : '#4a3424'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = d.elite ? '#e0302a' : '#e6cf96'; ctx.stroke();
      ctx.save(); roundRect(ctx, fx, y + 40, fb, fb, 12); ctx.clip();
      spriteInBox(ctx, d.sprite || 'enemies/' + f.id, fx + 3, y + 43, fb - 6, fb - 6, t, { still: true, shadow: false });
      ctx.restore();
      const nm = (d.name || f.id).replace('Yellow Turban ', '');
      text(ctx, nm, fx + fb / 2, y + fb + 54, { size: 14, font: 'body', weight: 800, color: '#3a2414', sw: 0, maxWidth: fsp - 4 });
      if (d.elite) { ctx.fillStyle = '#c0302a'; roundRect(ctx, fx + fb / 2 - 26, y + 36, 52, 18, 9); ctx.fill(); text(ctx, 'ELITE', fx + fb / 2, y + 46, { size: 12, font: 'body', weight: 900, color: '#ffffff', sw: 0 }); }   // a badge on the box (it overlapped the note line)
    });
    text(ctx, 'ศัตรูเป็นมนุษย์ทั้งหมด · จำนวนเพิ่มตามขนาดทัพ · กรอบแดง = อีลิต', l, y + 158, { size: 18, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left' });
    // drops (the same rules as the room loot, game/node_info.js)
    y += 184;
    ctx.fillStyle = 'rgba(90,58,28,0.3)'; ctx.fillRect(l, y - 8, PW - 80, 2);
    text(ctx, 'ของดรอป', l, y + 18, { size: 24, font: 'body', weight: 900, color: '#6a4a2a', sw: 0, align: 'left' });
    const LV = MARCH_LEVELS[loc.level] || {};
    if (LV.ytDrops) {   // the stage's REAL drops (user 2026-10-30): the Yellow Turban tables its foes use (game/qilin_hunt.js stageDropPreview)
      text(ctx, 'กรอบส้ม = ชิ้นส่วนบอส · เขียว = สวมใส่ · ฟ้า = หายาก', r, y + 18, { size: 16, font: 'body', weight: 800, color: '#6a5040', sw: 0, align: 'right' });
      const all = stageDropPreview(levelFoes(loc.level), 'yt', LV.ch1 || 0, ALL_ENEMIES);
      const RANK = { boss: 0, set: 1, gear: 2, rare: 3, '': 4 }, DMAX = 8;
      const pick = all.slice().sort((a, b) => RANK[a.tag] - RANK[b.tag]).slice(0, DMAX);   // boss part / wearables / rares always shown, then the likeliest materials
      pick.sort((a, b) => (RANK[a.tag] === 4) - (RANK[b.tag] === 4));
      const sp = (PW - 80) / DMAX, ts = 62, x0 = l + sp / 2;
      const TAG = { boss: ['ชิ้นส่วนบอส', '#c8501a'], set: ['ชุดผ้าเหลือง', '#2e8a3e'], gear: ['สวมใส่ Lv1', '#2e8a3e'], rare: ['หายาก', '#2a6ab0'] };
      pick.forEach((d, k) => {
        const dx = x0 + k * sp, T = TAG[d.tag];
        roundRect(ctx, dx - ts / 2, y + 40, ts, ts, 10); ctx.fillStyle = '#4a3424'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = T ? T[1] : '#e6cf96'; ctx.stroke();
        drawSprite(ctx, d.icon, dx, y + 40 + ts / 2, { h: ts - 8, ax: 0.5, ay: 0.5 });
        text(ctx, d.name, dx, y + 116, { size: 14, font: 'body', weight: 800, color: '#3a2414', sw: 0, maxWidth: sp - 4 });
      });
    } else {
      const I = nodeInfo(null, { type: 'boss', biome: 'forest', bossId: boss ? boss.id : null });
      if (I.lootText) text(ctx, I.lootText, r, y + 18, { size: 19, font: 'body', weight: 700, color: '#6a5040', sw: 0, align: 'right' });
      const drops = [{ entry: { id: 'gold_coin', n: 1 }, label: 'Gold Tokens' }].concat(I.drops);
      const sp = Math.min(96, (PW - 80) / drops.length), ts = Math.min(58, sp - 14), x0 = cx - (sp * (drops.length - 1)) / 2;
      drops.forEach((d, k) => {
        const dx = x0 + k * sp;
        itemTile(ctx, d.entry, dx - ts / 2, y + 40, ts, { count: false });
        text(ctx, d.label, dx, y + 116, { size: 15, font: 'body', weight: 800, color: '#3a2414', sw: 0, maxWidth: sp - 4 });
      });
    }
    // GO
    const prof = activeProfile(this.game), ok = !prof || canAdventure(this.game, prof);
    const by = PY + PH - 84, bs = ok ? 1 + Math.sin(t * 5) * 0.03 : 1;
    this.btn = { x: cx - 160, y: by - 40, w: 320, h: 80 };
    text(ctx, 'ใช้ Stamina 1', cx, by + 56, { size: 22, font: 'body', weight: 800, color: ok ? '#2a6a8a' : '#a02a1a', sw: 0 });
    ctx.save(); ctx.translate(cx, by); ctx.scale(bs, bs);
    button(ctx, 'ไปรบ!', 0, 0, 320, 80, { selected: ok, color: ok ? '#b8281e' : '#5a4a48', size: 42 });
    ctx.restore();
  }
}
