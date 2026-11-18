// Results (GDD §8, Three Kingdoms look 2026-10-24). params {result:'win'|'lose'}.
// War plaque ชนะศึก! / พ่ายศึก + the battle's name and clear time on a scroll; the heroes grouped by army line
// (ทัพหลัง / ทัพกลาง / ทัพหน้า banners) on gold-trimmed wood cards (hero on a pedestal, MVP tiger seal, counting stats);
// Silver Tokens on a scroll, the gold ไปต่อ button. Feathers + stats are banked by run.finishRun (called here if a run
// ends up here directly).
// V2: then the adventurer's EXP panel (count-up lines, EXP bar, LEVEL UP!, NEW RECORD!) via profile.awardRun.
// Win -> camp hub. Lose -> short "defeat" dialogue at the campfire -> camp hub.
// V3: a third page "HEROES & LOOT": EXP of the hero played (100 %) and the summons (50 %) with LEVEL UP (+AP / SK),
// and the run's loot (run.loot from won rooms + a Stamina Potion on victory) granted to the bag once (run._lootResult).
// V5.1: the loot page also shows the BATTLE PASS XP of the run (award.bp / award.bpLines: bar fills old -> new, LEVEL UP)
// and lists every hero (played + all summons; compact rows when more than 4, "+N more" past 8).
import { VILLAGES } from '../game/villages.js';   // won village fights return to their village on the war map
import { slotHero, localHero } from '../game/hero_names.js';
import { heroDrawScale } from '../data/heroes.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text as text0, drawSprite, drawShadow, panel, glow, vignette, roundRect, drawCover, button as button0, rgba, measure } from '../core/render.js';
import { thai } from '../core/i18n.js';
import { HEROES as HERO_DB } from '../data/heroes_db.js';   // Thai hero names (Name2 -> Name)
import { Particles } from '../core/particles.js';
import { easeOutBack, easeOutCubic, clamp, fmtTime, roman } from '../core/math.js';
import { HEROES } from '../data/heroes.js';
import { finishRun } from '../game/run.js';
import { MARCH_LEVELS } from '../game/march.js';   // the battle's name on the title scroll
import { playStory } from '../data/story.js';
import { awardRun, stampRun, levelFromExp, expProgress, rankFor, titleFor, fmtClock, clearTimeOf } from '../game/profile.js';
import { rankBadge, expBar, heroHead, itemTile } from './hub_ui.js';
import { grantLoot } from '../game/inventory.js';
import { ch1Of } from '../game/chapter1.js';
import { ch2Of, CH2_SCENES } from '../game/chapter2.js';
import { expPending, playExpScene } from '../game/exp_story.js';
import { itemName, rarityOf, RARITY_ORDER, tabOf, GOLD_ID, STAR_ID, lootCaps } from '../data/items.js';   // V10 run loot cap: lootCaps (LOOT_RULES x the Adventure drop rule)
import {
  screenBg, chunky as chunky0, spotlight, crown, lightRays, Motes, Pointer, icon, hintRow, anyTok, drawKeys,
  ink as ink0, INK, INK_SOFT,
} from './screens_ui.js';

// The results screens are always in Thai (user 2026-10-24: "แปลภาษาไทย"): every drawn string goes through the Thai
// dictionaries (core/i18n thai()); hero names come from the hero sheet (heroes_db Name2 -> Name).
const TH_NAME = {};
for (const k in HERO_DB) { const r = HERO_DB[k]; if (r && r.Name2 && r.Name) TH_NAME[String(r.Name2).toLowerCase()] = r.Name; }
const TH_EXTRA = {
  'Total DMG': 'ดาเมจรวม', 'DMG Taken': 'ดาเมจที่รับ', 'Healing': 'ฮีล', 'Kills': 'สังหาร', 'Revives': 'ชุบชีวิต',
  'Full scoreboard': 'ตารางคะแนนทั้งหมด', 'Continue': 'ไปต่อ',
};
const T = (s) => {
  if (typeof s !== 'string') return s;
  return TH_NAME[s.toLowerCase()] || TH_EXTRA[s] || thai(s);
};
const text = (ctx, s, ...a) => text0(ctx, T(s), ...a);
const ink = (ctx, s, ...a) => ink0(ctx, T(s), ...a);
const chunky = (ctx, s, ...a) => chunky0(ctx, T(s), ...a);
const button = (ctx, s, ...a) => button0(ctx, T(s), ...a);

const ROWS = [['dmg', 'Total DMG'], ['taken', 'DMG Taken'], ['heal', 'Healing'], ['kills', 'Kills'], ['revives', 'Revives']];   // no Flags (old adventure)
// MYTEAM army lines, left -> right like the army map (front on the right), each with its war banner (ui/army kit)
const ARMY_ROWS = [
  { row: 'back', th: 'ทัพหลัง', banner: 'ui/army/banner_gold' },
  { row: 'mid', th: 'ทัพกลาง', banner: 'ui/army/banner_red' },
  { row: 'front', th: 'ทัพหน้า', banner: 'ui/army/banner_blue' },
];

/** 9-slice draw of a framed sprite (corners kept, edges / centre stretched). b = corner size in source px, k = corner
 *  scale on screen. Returns false when the art is missing. */
function nine(ctx, id, x, y, w, h, b, k = 1) {
  const im = assets.has(id) ? assets.img(id) : null;
  if (!im || !im.width) return false;
  const sw = im.width, sh = im.height, d = b * k;
  const sx = [0, b, sw - b, sw], sy = [0, b, sh - b, sh], dx = [x, x + d, x + w - d, x + w], dy = [y, y + d, y + h - d, y + h];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    ctx.drawImage(im, sx[c], sy[r], sx[c + 1] - sx[c], sy[r + 1] - sy[r], dx[c], dy[r], dx[c + 1] - dx[c], dy[r + 1] - dy[r]);
  }
  return true;
}


export default class ResultsScene {
  constructor(game) {
    this.game = game; this.t = 0; this.k = 0; this.tick = 0; this.left = false;
    this.parts = new Particles(); this.ptr = new Pointer();
  }
  enter(params = {}) {
    const g = this.game, run = g.run;
    this.result = params.result || (run && run.result) || 'lose';
    this.win = this.result === 'win';
    if (run && !run.result) finishRun(g, this.result, { go: false });
    if (run && !run._resultsSaved) {
      run._resultsSaved = true;
      const st = g.save.stats || (g.save.stats = {});
      st.kills = (st.kills || 0) + run.players.reduce((a, p) => a + ((p.track && p.track.kills) || 0), 0);
      st.feathersEarned = (st.feathersEarned || 0) + (run.feathersBanked || 0);
      g.persist();
    }
    this.motes = this.win ? new Motes(40, { colors: ['#fff1a8', '#ffd060'] }) : new Motes(60, { dir: 1, colors: ['#5a4a6a', '#3a2a4a', '#8a6a7a'], speed: 0.7 });
    g.audio.music(this.win ? 'title' : 'calm');
    g.audio.sfx(this.win ? 'level_up' : 'curse');
    this.duration = run ? Math.max(0, (g.time - (run.startedAt || 0))) : 0;
    this.clearSec = run ? clearTimeOf(g, run) : 0;   // frozen: the fallback (no room time) would keep ticking
    const ps = run ? run.players : [];
    this.mvp = ps.reduce((b, p) => (p.track && p.track.dmg > 0 && (!b || p.track.dmg > b.track.dmg) ? p : b), null);
    this.best = {};
    for (const [key] of ROWS) this.best[key] = Math.max(0, ...ps.map((p) => (p.track && p.track[key]) || 0));
    // V2: EXP for the active adventurer (booked once per run, even if the player skips the panel)
    this.phase = 'stats'; this.et = 0; this.lastLine = -1; this.expDone = false; this.lvlPop = 0; this.recordT = -1;
    this.award = null;
    if (run) {
      stampRun(g, run);
      try { this.award = awardRun(g, run, this.result); } catch (e) { console.warn('[results] awardRun failed', e); this.award = null; }
      if (this.award && this.award.profile) g.lastAward = this.award;
    }
    // V3 loot -> the adventurer's bag (once per run)
    this.lt = 0; this.lootDone = false; this.lootShown = 0; this.lvlSeen = {};
    if (run && this.award && this.award.profile) {
      if (!run._lootResult) {
        // V10: never more than LOOT_RULES.perRun (9; x GAME_RULES.dropRate in Adventure -> 5) dropped items per run (mission modes may add their own drops)
        // (bonus entries such as the Blacksmith boss scrolls are outside that cap)
        const capRun = lootCaps(run).perRun;   // 9 x the Adventure item drop rule (GAME_RULES.dropRate; Explore / Training 9)
        if (Array.isArray(run.loot) && run.loot.filter((e) => !(e && e._bonus)).length > capRun) {
          const main = run.loot.filter((e) => !(e && e._bonus)), bonus = run.loot.filter((e) => e && e._bonus);
          run.loot = main.slice(0, capRun).concat(bonus);
        }
        if (this.win) (run.loot || (run.loot = [])).push({ id: 'stamina_potion', n: 1, _bonus: true });
        try { run._lootResult = grantLoot(g, this.award.profile, run.loot || []); } catch (e) { console.warn('[results] loot failed', e); run._lootResult = { got: [], lost: [] }; }
      }
    }
    this.loot = (run && run._lootResult) || { got: [], lost: [] };
    this.lootTiles = mergeLoot(this.loot.got);
    // V4: the run's room gold (profile.awardRun) leads the loot grid as a coin tile
    if (this.award && this.award.gold > 0 && this.award.profile) this.lootTiles.unshift({ id: GOLD_ID, n: this.award.gold });
    // V4.1: Star Tokens (bosses / victory / first win of the day) right after the gold
    if (this.award && this.award.stars > 0 && this.award.profile) this.lootTiles.splice(this.award.gold > 0 ? 1 : 0, 0, { id: STAR_ID, n: this.award.stars });
    // the Yellow Turban drops of the fight (game/qilin_hunt.js run.huntLoot: banked into the bag when they fell) join the grid
    if (run && Array.isArray(run.huntLoot) && this.award && this.award.profile) {
      const by = new Map(); for (const e of run.huntLoot) { const o = by.get(e.id); if (o) o.n += e.n; else by.set(e.id, Object.assign({}, e)); }
      this.lootTiles.push(...by.values());
    }
    this.lostN = this.loot.lost.reduce((a, e) => a + (e.base ? 1 : e.n || 1), 0);
    const A = this.award;
    if (params.phase === 'exp' && this.hasExp()) { this.phase = 'exp'; this.t = 3; this.k = 1; }
    if (params.phase === 'loot' && this.hasLootPage()) { this.phase = 'loot'; this.t = 3; this.k = 1; this.expDone = true; }
    this.expShown = A ? A.oldExp : 0;
    this.shownLevel = A ? A.oldLevel : 1;
  }
  hasExp() { return !!(this.award && this.award.profile); }
  hasLootPage() { return this.hasExp() && ((this.award.heroes && this.award.heroes.length) || this.lootTiles.length || this.lostN); }
  lootEnd() { return 0.5 + Math.max((this.award.heroes || []).length * 0.35 + 1.4, this.lootTiles.length * 0.12 + 0.4); }
  linesEnd() { return 0.55 + (this.award ? this.award.lines.length : 0) * 0.42 + 0.25; }
  proceed() {
    if (this.left) return;
    this.left = true;
    const g = this.game;
    g.audio.sfx('ui_confirm');
    const home = g.profile ? 'hub' : 'title';
    if (!this.win && g.run) playStory(g, { script: 'defeat', next: home, nextParams: { from: 'results' } });   // hub/title clear g.run on enter
    else if (this.win && g.run && /^(wp|vb)_/.test(String(g.run.march || ''))) {   // a won war map tower / village fight: back to the war map (the tower is settled there)
      const lid = String(g.run.march), vid = lid.startsWith('vb_') ? lid.slice(3) : null, V = vid && VILLAGES[vid];
      g.run = null; g.goto('warmap', { back: 'hub', from: 'results', resolve: true, focus: vid || lid.slice(3), region: V && V.map !== 'world' ? V.map : undefined }, 'iris');
    }
    else if (this.win && g.profile && ch1Of(g.profile).pendingTalk) { g.run = null; g.goto('ch1talk', { no: ch1Of(g.profile).pendingTalk }); }   // Chapter 1 story scene
    else if (this.win && g.profile && CH2_SCENES[ch2Of(g.profile).pendingTalk]) {   // Chapter 2 story scene, then back to the Zhongshan map
      const c = ch2Of(g.profile), no = c.pendingTalk; g.run = null;
      g.goto('ch1talk', { scene: CH2_SCENES[no], then: (gg) => { c.pendingTalk = null; if (gg.persist) gg.persist(); gg.goto('warmap', { back: 'hub', from: 'results', region: 'zs' }, 'fade'); } });
    }
    else if (this.win && g.profile && expPending(g.profile)) { g.run = null; playExpScene(g, g.profile, 'expedition'); }   // Explore story scene
    else { g.run = null; g.goto(home, { from: 'results' }); }
  }
  update(dt) {
    const g = this.game;
    this.t += dt;
    this.parts.update(dt); this.motes.update(dt);
    if (this.win && Math.random() < dt * 5) this.parts.burst('confetti', Math.random() * W, -20, 3, { rain: true });
    const prevK = this.k;
    this.k = clamp((this.t - 0.9) / 1.6, 0, 1);
    if (this.k > 0 && this.k < 1) { this.tick -= dt; if (this.tick <= 0) { this.tick = 0.09; g.audio.sfx('pickup', { vol: 0.18, pitch: 0.8 + this.k * 0.8 }); } }
    if (prevK < 1 && this.k >= 1 && this.mvp) g.audio.sfx('blessing', { vol: 0.6 });
    if (this.phase === 'exp') this.updateExp(dt);
    if (this.phase === 'loot') this.updateLoot(dt);
    if (this.left) return;
    // TAB: the run's full scoreboard + journal (scenes/scoreboard.js, Whole Run scope)
    if (this.phase === 'stats' && g.run && this.t > 0.8 && g.scenes.scoreboard && input.pressedKey('Tab')) { g.pushOverlay('scoreboard', { scope: 'run', from: 'results' }); return; }
    const m = input.menuAny(), p = this.ptr.update();
    if ((m.confirm || m.start || (p.click && this.btn && p.in(this.btn))) && this.t > 0.8) {
      if (this.k < 1) { this.t = Math.max(this.t, 2.6); this.k = 1; }
      else if (this.phase === 'stats' && this.hasExp()) { this.phase = 'exp'; this.et = 0; g.audio.sfx('ui_card'); }
      else if (this.phase === 'exp' && !this.expDone) { this.et = Math.max(this.et, this.linesEnd() + 1.8); }
      else if (this.phase === 'exp' && this.hasLootPage()) { this.phase = 'loot'; this.lt = 0; g.audio.sfx('ui_card'); }
      else if (this.phase === 'loot' && !this.lootDone) { this.lt = Math.max(this.lt, this.lootEnd()); }
      else this.proceed();
    }
  }
  updateExp(dt) {
    const g = this.game, A = this.award;
    this.et += dt;
    this.lvlPop = Math.max(0, this.lvlPop - dt * 1.4);
    const n = A.lines.length;
    const li = Math.floor((this.et - 0.55) / 0.42);
    if (li >= 0 && li < n && li !== this.lastLine) { this.lastLine = li; g.audio.sfx('pickup', { vol: 0.45, pitch: 0.9 + li * 0.08 }); }
    if (li === n && this.lastLine !== n) { this.lastLine = n; g.audio.sfx('ui_confirm'); }
    const bk = clamp((this.et - this.linesEnd()) / 1.8, 0, 1);
    const e = bk < 0.5 ? 2 * bk * bk : 1 - Math.pow(-2 * bk + 2, 2) / 2;
    this.expShown = A.oldExp + (A.newExp - A.oldExp) * e;
    if (bk > 0 && bk < 1 && Math.random() < dt * 14) g.audio.sfx('pickup', { vol: 0.12, pitch: 1.2 + bk });
    const lvl = levelFromExp(this.expShown);
    if (lvl > this.shownLevel) {
      this.shownLevel = lvl; this.lvlPop = 1;
      g.audio.sfx('level_up'); g.audio.sfx('holy', { vol: 0.5 });
      this.parts.burst('confetti', 520, 420, 60, { r: 140 });
      this.parts.burst('holy', 520, 520, 30, { r: 120 });
    }
    if (bk >= 1 && !this.expDone) {
      this.expDone = true;
      if (A.newRecord) { this.recordT = this.et; g.audio.sfx('blessing'); g.audio.sfx('hit_heavy', { vol: 0.5 }); this.parts.burst('confetti', 1420, 300, 50, { r: 90 }); }
    }
  }
  render(ctx) {
    const g = this.game, run = g.run, t = this.t, win = this.win;
    const bgId = win ? (assets.has('bg/results_win') ? 'bg/results_win' : 'bg/old_well_village') : (assets.has('bg/results_lose') ? 'bg/results_lose' : 'bg/camp');   // Three Kingdoms war camp / lost battlefield (user 2026-10-24)
    // bright like the job opening story, no darkening (user 2026-11-04: "ให้เหมือน เนื้อเรื่องตอนเริ่มสร้างอาชีพ"); art prompts assets/src/results_bg
    screenBg(ctx, bgId, 0, { zoom: 1.06 + Math.sin(t * 0.15) * 0.01 });
    if (win) lightRays(ctx, W / 2, -80, 1200, t, 0.3);
    this.motes.render(ctx, 0.8);
    if (!run) { hintRow(ctx, [[[anyTok('confirm')], 'Continue']]); return; }
    if (this.phase === 'exp') { this.renderExp(ctx); return; }
    if (this.phase === 'loot') { this.renderLoot(ctx); return; }
    this.renderTitle(ctx, run, win, t);
    this.renderArmy(ctx, run, win, t);
    this.renderFooter(ctx, run, t);
    this.parts.render(ctx);
  }

  /** War plaque (codex ui/res/plaque_win|lose) with ชนะศึก! / พ่ายศึก, the battle's name + clear time on a scroll below. */
  renderTitle(ctx, run, win, t) {
    const k = easeOutBack(clamp((t - 0.05) / 0.5, 0, 1));
    const pid = win ? 'ui/res/plaque_win' : 'ui/res/plaque_lose';
    ctx.save();
    ctx.translate(W / 2, 92); ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); ctx.globalAlpha = Math.min(1, t * 4);
    glow(ctx, 0, 0, 520, win ? '#ffc040' : '#6a7a9a', 0.28);
    if (assets.has(pid)) drawSprite(ctx, pid, 0, 0, { ax: 0.5, ay: 0.5, h: 190 });
    else panel(ctx, -330, -70, 660, 140, 'wood', { seed: 9 });
    chunky(ctx, win ? 'ชนะศึก!' : 'พ่ายศึก', 0, 4, 84, { gradient: win ? ['#fff8c8', '#ffb81e'] : ['#e8eef8', '#8a9ab8'] });
    ctx.restore();
    const L = run.march && MARCH_LEVELS[run.march];
    const name = L ? (L.th || L.title) : '';
    const sub = (name ? name + '   ·   ' : '') + `เวลา ${fmtClock(this.clearSec || 0)}`;
    ctx.save(); ctx.globalAlpha = clamp((t - 0.35) * 3, 0, 1);
    nine(ctx, 'ui/army/scroll_s', W / 2 - 330, 176, 660, 76, 80, 76 / 172);   // stretched between its rollers
    ink(ctx, sub, W / 2, 214, 26, { color: '#5a2a10', maxWidth: 560 });
    ctx.restore();
  }

  /** Heroes in their army lines, left to right ทัพหลัง -> ทัพกลาง -> ทัพหน้า (as on the MYTEAM map): gold-trimmed wood
   *  cards (ui/army/panel, 9-slice) under the line's war banner, the hero on a bronze pedestal, the counting stats. */
  renderArmy(ctx, run, win, t) {
    const ps = run.players, ek = this.k <= 0 ? 0 : easeOutCubic(this.k);
    const groups = ARMY_ROWS.map((g) => ({ ...g, L: ps.filter((p) => (p.row || 'mid') === g.row) })).filter((g) => g.L.length);
    const n = ps.length, GG = 46, gap = 12;
    const cw = Math.min(250, Math.floor((W - 80 - GG * (groups.length - 1) - gap * (n - groups.length)) / Math.max(1, n)));
    const total = n * cw + gap * (n - groups.length) + GG * (groups.length - 1);
    const sm = cw / 250, y0 = 340;   // sm: type / sprite scale for narrow cards
    // card height = what it holds (user 2026-11-06: "กรอบมันยืน ไม่สวย" - narrow cards kept the full 575 px and stood half empty):
    // pedestal + name + the 5 stat rows (heroCard's own layout numbers) + a bottom margin
    const s0 = Math.max(0.8, sm), rh0 = 34 * Math.max(0.85, sm), ch = Math.min(575, Math.round(300 * s0 + 92 + 4.5 * rh0 + 34));
    let x = W / 2 - total / 2, idx = 0;
    for (const g of groups) {
      const gw = g.L.length * cw + (g.L.length - 1) * gap;
      ctx.save(); ctx.globalAlpha = clamp((t - 0.3) * 3, 0, 1);
      if (assets.has(g.banner)) drawSprite(ctx, g.banner, x + gw / 2, y0 - 34, { ax: 0.5, ay: 0.5, h: 74 });
      chunky(ctx, g.th, x + gw / 2 + 16, y0 - 38, 30, { gradient: ['#ffffff', '#f3e3c0'] });
      ctx.restore();
      g.L.forEach((p, k) => {
        const i = idx++, cx = x + k * (cw + gap);
        const ck = easeOutBack(clamp((t - 0.4 - i * 0.07) / 0.5, 0, 1));
        if (ck <= 0) return;
        ctx.save(); ctx.globalAlpha = Math.min(1, ck * 1.5);
        this.heroCard(ctx, p, cx, y0 + 10 + (1 - ck) * 120, cw, ch, sm, win, t, ek, n, i);
        ctx.restore();
      });
      x += gw + GG;
    }
  }

  heroCard(ctx, p, x, y, cw, ch, sm, win, t, ek, n, i) {
    const hero = slotHero(p) || HEROES.bram, mvp = p === this.mvp && this.k >= 1, s = Math.max(0.8, sm);
    if (mvp) glow(ctx, x + cw / 2, y + ch * 0.35, cw * 1.1, '#ffd23f', 0.35 + Math.sin(t * 3) * 0.08);
    if (!nine(ctx, 'ui/army/panel', x, y, cw, ch, 62, 0.62)) panel(ctx, x, y, cw, ch, 'dark', { seed: 50 + i });
    if (!win) { ctx.fillStyle = 'rgba(20,24,40,0.35)'; ctx.fillRect(x + 10, y + 10, cw - 20, ch - 20); }
    // the hero on a bronze pedestal
    const fy = y + 300 * s, cxm = x + cw / 2, hh = 225 * Math.max(0.78, sm);
    if (assets.has('ui/army/base')) drawSprite(ctx, 'ui/army/base', cxm, fy + 14, { ax: 0.5, ay: 0.5, h: 50 * s });
    else drawShadow(ctx, cxm, fy, 56, 15, 0.45);
    if (win) {
      const hop = Math.max(0, Math.sin(t * 4 + i * 1.3)) * 16;
      drawSprite(ctx, `heroes/${p.heroId}_${hop > 8 ? 3 : 0}`, cxm, fy - hop, { h: hh * heroDrawScale(p.heroId) });
    } else {
      drawSprite(ctx, `heroes/${p.heroId}_0`, cxm, fy, { h: hh * 0.95 * heroDrawScale(p.heroId), tint: '#2a3040', tintAlpha: 0.4, rot: (i % 2 ? 1 : -1) * 0.05, sy: 0.96 });
    }
    if (!p.isBot) text(ctx, 'ผู้นำ', x + 30 + 20 * s, y + 42, { size: 22 * s, color: '#ffe08a', stroke: '#2a1408', sw: 5 });
    if (mvp) {
      const mk = easeOutBack(clamp((t - 2.5) / 0.4, 0, 1));
      ctx.save(); ctx.translate(x + cw - 42 * s, y + 52); ctx.scale(mk, mk); ctx.rotate(Math.sin(t * 2) * 0.08);
      if (assets.has('ui/res/mvp_seal')) drawSprite(ctx, 'ui/res/mvp_seal', 0, 0, { ax: 0.5, ay: 0.5, h: 92 * s });
      else { glow(ctx, 0, 0, 70, '#ffd23f', 0.45); crown(ctx, 0, 0, 30); }
      ctx.restore();
      text(ctx, 'MVP', x + cw - 42 * s, y + 112, { size: 24, color: '#ffd23f', stroke: '#3a1a04', sw: 6, alpha: mk });
    }
    chunky(ctx, TH_NAME[hero.name.toLowerCase()] || hero.name.toUpperCase(), cxm, fy + 50, Math.min(38, cw * 0.17), { maxWidth: cw - 30 });
    // counting stats
    const sy = fy + 92, rh = 34 * Math.max(0.85, sm), pad = 22;
    ROWS.forEach(([key, label], r) => {
      const ry = sy + r * rh;
      if (r % 2 === 0) { ctx.fillStyle = 'rgba(255,226,160,0.08)'; ctx.fillRect(x + 16, ry - rh / 2 + 2, cw - 32, rh - 4); }
      const v = Math.round(((p.track && p.track[key]) || 0) * ek);
      const top = this.k >= 1 && n > 1 && key !== 'taken' && this.best[key] > 0 && p.track && p.track[key] === this.best[key];
      text(ctx, label, x + pad, ry, { size: 18 * Math.max(0.85, sm), font: 'body', weight: 700, color: '#e8d6ae', sw: 0, align: 'left' });
      text(ctx, String(v), x + cw - pad, ry, { size: 24 * Math.max(0.85, sm), color: top ? '#ffd23f' : '#fff', sw: 5, align: 'right' });
    });
  }

  /** Silver Tokens on a scroll (left), the gold "ไปต่อ" button (right). */
  renderFooter(ctx, run, t) {
    const g = this.game, fk = this.k;
    const earned = (run.feathersBanked != null ? run.feathersBanked : run.feathers) + (run.coinSilver || 0);   // + the Silver Tokens picked up in battle (already in the wallet: qilin_hunt.js give)
    nine(ctx, 'ui/army/scroll', 120, 976, 470, 92, 110, 92 / 232);
    icon(ctx, 'icons/feather', 200, 1020, 48, 'feather', '#ffe08a');
    ink(ctx, `+${Math.round(earned * (fk > 0 ? easeOutCubic(fk) : 0))} Silver Token`, 250, 1010, 28, { align: 'left', color: '#5a2a10' });
    ink(ctx, `รวม ${g.save.feathers || 0}`, 250, 1040, 20, { align: 'left', color: '#8a5a2a' });
    // prisoners taken in this battle (game/march_duel.js capture -> run.captives, also saved in profile.captives)
    const caps = run.captives || [];
    if (caps.length) {
      glow(ctx, W / 2, 950, 220, '#7fe0ff', 0.18 + Math.sin(t * 3) * 0.05);
      const FATE = { joined: 'เข้าทัพ', prison: 'อยู่ในคุก', executed: 'ประหาร', ransom: 'ค่าไถ่' };
      text(ctx, `เชลย: ${caps.map((c) => (c.th || c.name) + (FATE[c.fate] ? ` (${FATE[c.fate]})` : '')).join(', ')}`, W / 2, 950, { size: 28, color: '#bff2ff', stroke: '#0a1a24', sw: 6, maxWidth: 1200 });
    }
    const ready = this.k >= 1;
    const bs = ready ? 1 + Math.sin(t * 5) * 0.03 : 1;
    this.btn = { x: W - 420, y: 972, w: 340, h: 96 };
    ctx.save(); ctx.translate(W - 250, 1020); ctx.scale(bs, bs); ctx.globalAlpha = ready ? 1 : 0.6;
    if (assets.has('ui/army/btn_gold')) { drawSprite(ctx, 'ui/army/btn_gold', 0, 0, { ax: 0.5, ay: 0.5, h: 104 }); chunky(ctx, 'ไปต่อ', 0, 2, 44, { gradient: ['#fff8e0', '#ffd27a'] }); }
    else button(ctx, 'Continue', 0, 0, 300, 80, { selected: ready, color: '#2e9447', size: 40 });
    ctx.restore();
    drawKeys(ctx, [anyTok('confirm')], W - 440, 1020, 26, 'right');
    if (g.scenes.scoreboard && input.lastKind !== 'pad') {   // TAB -> full run scoreboard overlay
      text(ctx, 'Full scoreboard', W - 540, 1020, { size: 24, font: 'body', weight: 800, color: '#e6d4ab', stroke: '#120a10', sw: 4, align: 'right' });
      drawKeys(ctx, ['Tab'], W - 552 - measure(ctx, T('Full scoreboard'), 24, 'body', 800), 1020, 22, 'right');
    }
  }

  // ------------------------------------------------------------------ V2 EXP panel
  renderExp(ctx) {
    const t = this.t, et = this.et, A = this.award, p = A.profile;
    const k = easeOutBack(clamp(et / 0.45, 0, 1));
    const px = 220, py = 196, pw = 1480, ph = 760;
    const lx = px + 300, fy = py + 520;
    const prog = expProgress(this.expShown), lvl = prog.level, rk = rankFor(lvl);
    ctx.save();
    ctx.translate(W / 2, py + ph / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -(py + ph / 2));
    ctx.globalAlpha = Math.min(1, et * 4);
    panel(ctx, px, py, pw, ph, 'parchment', { seed: 77 });
    // ---- left: the adventurer
    ctx.save(); roundRect(ctx, px + 40, py + 40, 520, ph - 80, 22); ctx.clip();
    const bgc = ctx.createLinearGradient(0, py + 40, 0, py + ph - 40);
    bgc.addColorStop(0, '#3a2a40'); bgc.addColorStop(1, '#1a1018');
    ctx.fillStyle = bgc; ctx.fillRect(px + 40, py + 40, 520, ph - 80);
    if (this.win) lightRays(ctx, lx, py + 60, 600, t, 0.25);
    glow(ctx, lx, fy - 160, 300, rk.color, 0.25 + this.lvlPop * 0.4);
    spotlight(ctx, lx, fy, 170, rk.color, 0.8);
    const hop = this.lvlPop > 0 ? Math.sin((1 - this.lvlPop) * Math.PI) * 60 : (this.win ? Math.max(0, Math.sin(t * 3.4)) * 10 : 0);
    const fr = this.lvlPop > 0.4 ? 3 : this.lvlPop > 0 ? 2 : 0;
    drawShadow(ctx, lx, fy, 80, 20, 0.5);
    drawSprite(ctx, `heroes/${p.heroId}_${fr}`, lx, fy - hop, { h: 380 * heroDrawScale(p.heroId) });
    ctx.restore();
    ctx.lineWidth = 5; ctx.strokeStyle = '#3a2412'; roundRect(ctx, px + 40, py + 40, 520, ph - 80, 22); ctx.stroke();
    chunky(ctx, p.name, lx, py + 600, 54, { maxWidth: 480 });
    const ps = 1 + this.lvlPop * 0.5;
    ctx.save(); ctx.translate(lx, py + 664); ctx.scale(ps, ps);
    text(ctx, `Lv ${lvl}  ·  ${titleFor(lvl)}`, 0, 0, { size: 34, color: this.lvlPop > 0 ? '#ffe23a' : rankLight(rk), stroke: '#1a0d06', sw: 6 });
    ctx.restore();
    rankBadge(ctx, lvl, px + 100, py + 100, 96, { glow: this.lvlPop > 0 });
    text(ctx, rk.name, px + 100, py + 164, { size: 22, font: 'body', weight: 800, color: '#fff3c4', stroke: '#1a0d06', sw: 4 });
    // ---- right: EXP lines
    const rx = px + 600, rw = pw - 640;
    ink(ctx, 'ADVENTURER EXP', rx + rw / 2, py + 64, 40, { font: 'display', weight: 400, color: '#5a3a1c' });
    ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(rx + 30, py + 96, rw - 60, 3);
    A.lines.forEach((ln, i) => {
      const st = 0.55 + i * 0.42, lk = clamp((et - st) / 0.35, 0, 1);
      if (et < st) return;
      const y = py + 140 + i * 50;
      const slide = (1 - easeOutCubic(clamp((et - st) / 0.25, 0, 1))) * 60;
      if (i % 2 === 0) { ctx.fillStyle = 'rgba(90,58,28,0.08)'; ctx.fillRect(rx + 20, y - 25, rw - 40, 50); }
      text(ctx, ln.label, rx + 40 + slide, y, { size: 29, font: 'body', weight: 800, color: ln.color ? inkFor(ln.color) : INK, sw: 0, align: 'left', alpha: Math.min(1, lk * 3) });
      const v = Math.round(ln.value * lk);
      text(ctx, (v >= 0 ? '+' : '') + v, rx + rw - 40, y, { size: 36, color: ln.value < 0 ? '#c2361c' : '#2f6a2c', stroke: '#fff8e6', sw: 5, align: 'right', alpha: Math.min(1, lk * 3) });
    });
    const tEnd = this.linesEnd() - 0.25;
    const ty = py + 140 + A.lines.length * 50 + 14;
    if (et >= tEnd) {
      const tk = easeOutBack(clamp((et - tEnd) / 0.35, 0, 1));
      ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(rx + 30, ty - 28, rw - 60, 3);
      ctx.save(); ctx.translate(rx + rw - 40, ty + 14); ctx.scale(tk, tk);
      chunky(ctx, `+${A.expGained} EXP`, 0, 0, 54, { align: 'right' });
      ctx.restore();
      ink(ctx, 'Total', rx + 40, ty + 14, 32, { align: 'left', font: 'display', weight: 400, color: '#5a3a1c' });
    }
    // EXP bar
    const by = py + ph - 112, bx = rx + 70, bw = rw - 110;
    expBar(ctx, bx, by, bw, 34, prog.frac, { t });
    text(ctx, prog.max ? 'MAX LEVEL' : `${Math.floor(prog.into)} / ${prog.need}`, bx + bw / 2, by + 17, { size: 22, font: 'body', weight: 800, color: '#fff8e0', stroke: '#2a1408', sw: 4 });
    text(ctx, `Lv ${lvl}`, bx - 8, by - 24, { size: 26, color: '#7a2a10', sw: 0, align: 'left' });
    if (!prog.max) text(ctx, `Lv ${lvl + 1}`, bx + bw, by - 24, { size: 26, color: '#7a2a10', sw: 0, align: 'right' });
    const clear = `เวลาเคลียร์ ${fmtClock(A.clearSec)}` + (A.entry && A.boardRank >= 0 ? `  ·  อันดับ ${A.boardRank + 1} ของกระดาน` : '');
    text(ctx, this.win ? clear : 'Retreat: you keep 70% of the EXP you earned.', bx + bw / 2, by + 62, { size: 24, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
    ctx.restore();
    // LEVEL UP! banner
    if (this.lvlPop > 0) {
      const lk = 1 - this.lvlPop, s = easeOutBack(clamp(lk / 0.3, 0, 1));
      ctx.save(); ctx.translate(lx, py + 230); ctx.scale(s, s); ctx.rotate(-0.06);
      glow(ctx, 0, 0, 360, '#ffd23f', 0.5 * this.lvlPop);
      chunky(ctx, 'LEVEL UP!', 0, 0, 96, { gradient: ['#fffbe0', '#ffb81e'] });
      ctx.restore();
    }
    // NEW RECORD! stamp
    if (A.newRecord && this.recordT >= 0) {
      const rk2 = clamp((et - this.recordT) / 0.3, 0, 1);
      const sc = 1 + (1 - easeOutBack(rk2)) * 1.2;
      const ry = py + 140 + A.lines.length * 50 + 106;
      ctx.save(); ctx.translate(1290, ry); ctx.rotate(-0.05); ctx.scale(sc, sc); ctx.globalAlpha = Math.min(1, rk2 * 1.5);
      glow(ctx, 0, 0, 300, '#7fe0ff', 0.35 + Math.sin(t * 6) * 0.08);
      icon(ctx, 'icons/trophy', -250, 0, 78, 'star', '#ffd23f');
      chunky(ctx, 'NEW RECORD!', 20, -6, 70, { gradient: ['#f0ffff', '#4ac8ff'] });
      text(ctx, `Best ${fmtClock(A.clearSec)}` + (A.prevBest != null ? `  (was ${fmtClock(A.prevBest)})` : '  (first clear!)'), 20, 46, { size: 24, font: 'body', weight: 800, color: '#1a4a6a', sw: 0 });
      ctx.restore();
    }
    this.parts.render(ctx);
    const ready = this.expDone;
    const bs = ready ? 1 + Math.sin(t * 5) * 0.03 : 1;
    this.btn = { x: W - 380, y: 978, w: 300, h: 80 };
    ctx.save(); ctx.translate(W - 230, 1018); ctx.scale(bs, bs);
    button(ctx, ready ? (this.hasLootPage() ? 'Next' : 'To the Camp') : 'Skip', 0, 0, 300, 80, { selected: ready, color: ready ? '#2e9447' : '#4a5a48', size: 38 });
    ctx.restore();
    drawKeys(ctx, [anyTok('confirm')], W - 400, 1018, 26, 'right');
  }

}

// ------------------------------------------------------------------ V3 heroes & loot page
const HERO_ROW = 150;
/** V5.1: hero rows on the loot page — full 150 px rows up to 4 heroes, then compact rows (all summons listed). */
function heroRowsLayout(n) {
  if (n <= 4) return { rh: HERO_ROW, show: n, compact: false };
  const show = Math.min(n, 8);
  return { rh: Math.floor(616 / show), show: n > 8 ? 7 : show, compact: true };
}
Object.assign(ResultsScene.prototype, {
  /** Animated EXP bar position of a hero award at time k (0..1): {level, frac}. */
  heroAt(h, k) {
    const a = h.oldLevel + h.oldFrac, b = h.newLevel + (h.newLevel >= 30 ? 0 : h.newFrac);
    const v = a + (b - a) * k;
    const level = Math.min(h.newLevel, Math.floor(v + 1e-9));
    return { level, frac: level >= 30 ? 1 : v - level };
  },
  updateLoot(dt) {
    const g = this.game, A = this.award;
    this.lt += dt;
    (A.heroes || []).forEach((h, i) => {
      const k = clamp((this.lt - 0.5 - i * 0.35) / 1.4, 0, 1);
      const lv = this.heroAt(h, easeOutCubic(k)).level;
      if (lv > (this.lvlSeen[h.heroId] || h.oldLevel)) {
        this.lvlSeen[h.heroId] = lv;
        g.audio.sfx('level_up', { vol: 0.7 }); this.parts.burst('confetti', 520, 300 + i * heroRowsLayout((A.heroes || []).length).rh, 30, { r: 80 });
      }
    });
    const n = Math.min(this.lootTiles.length, Math.floor((this.lt - 0.5) / 0.12) + 1);
    if (n > this.lootShown && this.lt > 0.5) {
      const it = this.lootTiles[n - 1];
      const tier = it && it.base ? rarityOf(it).tier : 0;
      g.audio.sfx(tier >= 2 ? 'blessing' : 'pickup', { vol: tier >= 2 ? 0.5 : 0.35, pitch: 0.9 + n * 0.03 });
      this.lootShown = n;
    }
    if (!this.lootDone && this.lt >= this.lootEnd()) { this.lootDone = true; g.audio.sfx('ui_confirm'); }
  },
  renderLoot(ctx) {
    const t = this.t, lt = this.lt, A = this.award;
    const k = easeOutBack(clamp(lt / 0.45, 0, 1));
    const px = 120, py = 196, pw = 1680, ph = 760;
    ctx.save();
    ctx.translate(W / 2, py + ph / 2); ctx.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); ctx.translate(-W / 2, -(py + ph / 2));
    ctx.globalAlpha = Math.min(1, lt * 4);
    panel(ctx, px, py, pw, ph, 'parchment', { seed: 78 });
    // ---- left: hero EXP
    const lx = px + 40, lw = 760;
    ink(ctx, 'HERO EXP', lx + lw / 2, py + 60, 40, { font: 'display', weight: 400, color: '#5a3a1c' });
    ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(lx + 20, py + 92, lw - 40, 3);
    const heroes = A.heroes || [];
    if (!heroes.length) ink(ctx, 'No hero EXP this time.', lx + lw / 2, py + 200, 28, { italic: true, color: INK_SOFT });
    const HL = heroRowsLayout(heroes.length);
    if (HL.compact) {
      heroes.slice(0, HL.show).forEach((h, i) => this.renderHeroRowCompact(ctx, h, i, lx, py + 112 + i * HL.rh, lw, HL.rh));
      if (heroes.length > HL.show) text(ctx, `และฮีโร่อีก ${heroes.length - HL.show} ตัว (ได้ EXP ทุกตัว)`, lx + lw / 2, py + 112 + HL.show * HL.rh + 24, { size: 21, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
    }
    (HL.compact ? [] : heroes.slice(0, 4)).forEach((h, i) => {
      const y = py + 118 + i * HERO_ROW, st = 0.3 + i * 0.25;
      if (lt < st) return;
      const ck = easeOutBack(clamp((lt - st) / 0.35, 0, 1));
      const hero = localHero(h.heroId) || HEROES.bram;
      const summon = h.role === 'summon';
      ctx.save(); ctx.globalAlpha *= Math.min(1, ck * 1.4);
      ctx.translate((1 - ck) * -60, 0);
      ctx.fillStyle = summon ? 'rgba(40,180,170,0.12)' : 'rgba(90,58,28,0.10)'; roundRect(ctx, lx + 10, y, lw - 20, HERO_ROW - 14, 18); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = summon ? 'rgba(30,140,130,0.6)' : 'rgba(90,58,28,0.35)'; ctx.stroke();
      const kk = easeOutCubic(clamp((lt - 0.5 - i * 0.35) / 1.4, 0, 1));
      const cur = this.heroAt(h, kk);
      const up = cur.level > h.oldLevel;
      if (up) glow(ctx, lx + 88, y + 66, 90, '#ffd23f', 0.3 + Math.sin(t * 6) * 0.08);
      heroHead(ctx, h.heroId, lx + 88, y + 66, 50, { ring: summon ? '#3ad0c0' : '#ffd23f', frame: up ? 3 : 0 });
      text(ctx, hero.name, lx + 160, y + 34, { size: 34, color: '#3a2412', sw: 0, align: 'left' });
      const tag = `${summon ? 'SUMMON' : h.role === 'ally' ? 'ALLY' : 'PLAYED'}  ·  ${Math.round((h.share != null ? h.share : summon ? 0.5 : 1) * 100)}%`;
      const tw = measure(ctx, tag, 17, 'body', 800) + 22;
      const tx = lx + 172 + measure(ctx, hero.name, 34, 'display');
      ctx.fillStyle = summon ? '#1e8c82' : '#8a5a0a'; roundRect(ctx, tx, y + 21, tw, 28, 14); ctx.fill();
      text(ctx, tag, tx + tw / 2, y + 35, { size: 17, font: 'body', weight: 800, color: '#fff8e0', sw: 0 });
      text(ctx, `+${h.gained} EXP`, lx + lw - 40, y + 34, { size: 32, color: '#2f6a2c', stroke: '#fff8e6', sw: 5, align: 'right' });
      // bar
      const bx = lx + 218, bw = lw - 276, by = y + 66;
      expBar(ctx, bx, by, bw, 26, cur.frac, { t, fill: summon ? '#4ad8c8' : undefined, star: false });
      text(ctx, `Lv ${cur.level}`, bx - 14, by + 13, { size: 24, color: up ? '#c2361c' : '#7a2a10', sw: 0, align: 'right' });
      if (cur.level >= 30) text(ctx, 'MAX', bx + bw / 2, by + 13, { size: 20, font: 'body', weight: 800, color: '#fff8e0', stroke: '#2a1408', sw: 4 });
      if (h.levels > 0 && kk >= 1) {
        const pk = easeOutBack(clamp((lt - 0.5 - i * 0.35 - 1.4) / 0.3, 0, 1));
        ctx.save(); ctx.translate(bx + bw / 2, y + 116); ctx.scale(pk, pk);
        text(ctx, `เลเวลอัป!  Lv ${h.oldLevel} > ${h.newLevel}   +${h.ap} AP   +${h.sk} SK`, 0, 0, { size: 24, color: '#c2361c', stroke: '#fff8e6', sw: 5 });
        ctx.restore();
      } else if (kk >= 1) {
        const pr = h.newLevel >= 30 ? 'Max level' : `${Math.round(h.newFrac * 100)}% to Lv ${h.newLevel + 1}`;
        text(ctx, pr, bx + bw / 2, y + 116, { size: 20, font: 'body', weight: 800, italic: true, color: INK_SOFT, sw: 0 });
      }
      ctx.restore();
    });
    // ---- right: LOOT grid
    const rx = px + 840, rw = pw - 880;
    ctx.fillStyle = 'rgba(90,58,28,0.3)'; ctx.fillRect(px + 818, py + 40, 3, ph - 80);
    ink(ctx, 'LOOT', rx + rw / 2, py + 60, 40, { font: 'display', weight: 400, color: '#5a3a1c' });
    ctx.fillStyle = 'rgba(90,58,28,0.35)'; ctx.fillRect(rx + 20, py + 92, rw - 40, 3);
    const tiles = this.lootTiles, cols = 6, ts = 96, gap = 30;
    const gx = rx + (rw - (cols * ts + (cols - 1) * gap)) / 2, gy = py + 118;
    const maxShow = cols * 3;   // V5.1: 3 rows (the gold / star / bag lines sit below)
    if (!tiles.length) ink(ctx, this.win ? 'No loot this time.' : 'No loot... the monsters kept it all.', rx + rw / 2, py + 240, 28, { italic: true, color: INK_SOFT });
    tiles.slice(0, maxShow).forEach((it, j) => {
      const st = 0.5 + j * 0.12;
      if (lt < st) return;
      const pk = easeOutBack(clamp((lt - st) / 0.28, 0, 1));
      const x = gx + (j % cols) * (ts + gap), y = gy + Math.floor(j / cols) * (ts + 40);
      ctx.save(); ctx.translate(x + ts / 2, y + ts / 2); ctx.scale(pk, pk); ctx.translate(-(x + ts / 2), -(y + ts / 2));
      const rar = it.base ? rarityOf(it) : null;
      if (rar && rar.tier >= 1) glow(ctx, x + ts / 2, y + ts / 2, ts * 0.9, rar.glow, 0.22 + rar.tier * 0.06);
      itemTile(ctx, it, x, y, ts, { glowT: t });
      const nm = it.id === STAR_ID ? `+${it.n} Star Token${it.n > 1 ? 's' : ''}` : it.name ? `${it.name}${it.n > 1 ? ' x' + it.n : ''}` : itemName(it);   // it.name: a Yellow Turban drop (Thai)
      text(ctx, nm, x + ts / 2, y + ts + 16, { size: 16, font: 'body', weight: 800, color: rar && rar.tier ? shadeInk(rar.id) : INK, sw: 0, maxWidth: ts + gap - 6 });
      ctx.restore();
    });
    if (tiles.length > maxShow) text(ctx, `และอีก ${tiles.length - maxShow} ชิ้น`, rx + rw / 2, gy + 3 * (ts + 40) + 4, { size: 22, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
    void lw;
    if (lt > 0.6) {
      const nItems = this.loot.got.reduce((a, e) => a + (e.base ? 1 : e.id === GOLD_ID || e.id === STAR_ID ? 0 : e.n || 1), 0) + ((this.game.run && this.game.run.huntLoot) || []).reduce((a, e) => a + (e.n || 1), 0);
      if (A.gold > 0) ink(ctx, `+${A.gold} Gold Tokens from ${this.game.run && this.game.run.march ? 'the battle' : 'won rooms'}  ·  ${A.goldTotal != null ? A.goldTotal : ''} Gold Tokens in your purse`, rx + rw / 2, py + ph - 96, 22, { color: '#8a5a0a' });
      if (A.stars > 0) ink(ctx, `+${A.stars} Star Token (${(A.starLines || []).map((l) => T(l.label) + ' +' + l.n).join(', ')})  ·  รวม ${A.starsTotal}`, rx + rw / 2, py + ph - 128, 20, { color: '#7a3aa8' });
      const sy = py + ph - 64;
      if (nItems) ink(ctx, `${nItems} item${nItems > 1 ? 's' : ''} added to your bag  ·  open boxes in the camp Inventory`, rx + rw / 2, sy, 22, { italic: true, color: INK_SOFT });
      if (this.lostN) ink(ctx, `Bag full! ${this.lostN} item${this.lostN > 1 ? 's' : ''} could not be carried home.`, rx + rw / 2, sy + 32, 22, { color: '#c2361c' });
    }
    ctx.restore();
    this.renderBpStrip(ctx);
    this.parts.render(ctx);
    const ready = this.lootDone;
    const bs = ready ? 1 + Math.sin(t * 5) * 0.03 : 1;
    this.btn = { x: W - 380, y: 978, w: 300, h: 80 };
    ctx.save(); ctx.translate(W - 230, 1018); ctx.scale(bs, bs);
    button(ctx, ready ? 'To the Camp' : 'Skip', 0, 0, 300, 80, { selected: ready, color: ready ? '#2e9447' : '#4a5a48', size: 38 });
    ctx.restore();
    drawKeys(ctx, [anyTok('confirm')], W - 400, 1018, 26, 'right');
  },
});

Object.assign(ResultsScene.prototype, {
  /** V5.1 compact hero EXP row (5+ heroes on the loot page). */
  renderHeroRowCompact(ctx, h, i, lx, y, lw, rh) {
    const lt = this.lt, t = this.t, st = 0.3 + i * 0.12;
    if (lt < st) return;
    const ck = easeOutBack(clamp((lt - st) / 0.3, 0, 1)), summon = h.role === 'summon';
    const hero = localHero(h.heroId) || HEROES.bram;
    ctx.save(); ctx.globalAlpha *= Math.min(1, ck * 1.4); ctx.translate((1 - ck) * -60, 0);
    ctx.fillStyle = summon ? 'rgba(40,180,170,0.12)' : 'rgba(90,58,28,0.10)'; roundRect(ctx, lx + 10, y, lw - 20, rh - 8, 14); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = summon ? 'rgba(30,140,130,0.6)' : 'rgba(90,58,28,0.35)'; ctx.stroke();
    const kk = easeOutCubic(clamp((lt - 0.5 - i * 0.2) / 1.2, 0, 1)), cur = this.heroAt(h, kk), up = cur.level > h.oldLevel;
    const r = Math.min(30, rh * 0.36), cy = y + (rh - 8) / 2;
    if (up) glow(ctx, lx + 56, cy, r * 2, '#ffd23f', 0.3 + Math.sin(t * 6) * 0.08);
    heroHead(ctx, h.heroId, lx + 56, cy, r, { ring: summon ? '#3ad0c0' : '#ffd23f', frame: up ? 3 : 0 });
    text(ctx, hero.name, lx + 100, cy - rh * 0.2, { size: 22, color: '#3a2412', sw: 0, align: 'left', maxWidth: 200 });
    text(ctx, `${summon ? 'อัญเชิญ' : h.role === 'ally' ? 'ขุนพล' : 'เล่นเอง'} ${Math.round((h.share != null ? h.share : summon ? 0.5 : 1) * 100)}%`, lx + 100, cy + rh * 0.2, { size: 15, font: 'body', weight: 800, color: summon ? '#1e8c82' : '#8a5a0a', sw: 0, align: 'left' });
    const bx = lx + 330, bw = lw - 500;
    expBar(ctx, bx, cy - 10, bw, 20, cur.frac, { t, fill: summon ? '#4ad8c8' : undefined, star: false });
    text(ctx, `Lv ${cur.level}`, bx - 12, cy, { size: 20, color: up ? '#c2361c' : '#7a2a10', sw: 0, align: 'right' });
    text(ctx, up && kk >= 1 ? `อัป! +${h.ap} AP` : `+${h.gained} EXP`, lx + lw - 30, cy, { size: 22, color: up && kk >= 1 ? '#c2361c' : '#2f6a2c', sw: 0, align: 'right' });
    ctx.restore();
  },
  /** V5.1 Battle Pass strip under the loot panel: +XP, bar old -> new (wraps on level up), breakdown, LEVEL UP. */
  renderBpStrip(ctx) {
    const A = this.award, bp = A && A.bp;
    if (!bp || !A.profile) return;
    const lt = this.lt, t = this.t, k = easeOutCubic(clamp((lt - 0.9) / 1.6, 0, 1));
    if (lt < 0.6) return;
    const x = 120, y = 972, w = 1300, h = 92;
    ctx.save(); ctx.globalAlpha *= Math.min(1, (lt - 0.6) * 3);
    ctx.fillStyle = 'rgba(16,8,24,0.86)'; roundRect(ctx, x, y, w, h, 24); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(200,144,255,0.75)'; ctx.stroke();
    // level now (counts up through level ups)
    const span = bp.levels + bp.newFrac - bp.oldFrac, pos = bp.oldFrac + span * k;
    const lvl = Math.min(bp.newLevel, bp.oldLevel + Math.floor(pos)), frac = bp.levels && lvl >= bp.newLevel ? bp.newFrac : pos - Math.floor(pos);
    const up = lvl > bp.oldLevel;
    if (up) glow(ctx, x + 54, y + h / 2, 70, '#ffb84a', 0.35 + Math.sin(t * 6) * 0.1);
    icon(ctx, 'icons/bp_level', x + 54, y + h / 2, 76, 'star', '#ffb84a');
    text(ctx, String(lvl), x + 54, y + h / 2 + 5, { size: 28, color: '#fff8e0', stroke: '#3a1a04', sw: 6 });
    text(ctx, 'แบทเทิลพาส', x + 104, y + 28, { size: 24, color: '#e0c8ff', stroke: '#1a0a24', sw: 4, align: 'left' });
    text(ctx, `+${Math.round(bp.gained * k)} XP`, x + 290, y + 28, { size: 28, color: '#b8f07a', stroke: '#0a1a08', sw: 5, align: 'left' });
    const bx = x + 104, bw = 470, by = y + 54;
    ctx.fillStyle = '#140a24'; roundRect(ctx, bx, by, bw, 18, 9); ctx.fill();
    ctx.fillStyle = '#b88aff'; roundRect(ctx, bx, by, Math.max(18, bw * clamp(frac, 0, 1)), 18, 9); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#06020c'; roundRect(ctx, bx, by, bw, 18, 9); ctx.stroke();
    if (up) {
      const pk = easeOutBack(clamp((lt - 1.2) / 0.3, 0, 1));
      ctx.save(); ctx.translate(x + 700, y + 30); ctx.scale(pk, pk);
      text(ctx, `เลเวลอัป!  Lv ${bp.oldLevel} > ${bp.newLevel}`, 0, 0, { size: 26, color: '#ffe27a', stroke: '#3a1a04', sw: 5 });
      ctx.restore();
      text(ctx, 'มีรางวัลใหม่รออยู่: กด V ในแคมป์', x + 700, y + 64, { size: 18, font: 'body', weight: 800, color: '#e0c8ff', sw: 0 });
    }
    const lines = (A.bpLines || []).map((l) => `${T(String(l.label).replace(/^Rooms won x(\d+)(?: \((\d+) boss(?:es)?\))?/, (m, n, k) => `ชนะศึก x${n}` + (k ? ` (บอส ${k})` : '')))} +${l.n}`).join('  ·  ');
    text(ctx, lines, x + w - 20, up ? y + 64 : y + 46, { size: 17, font: 'body', weight: 800, italic: true, color: '#cbb8e0', sw: 0, align: 'right', maxWidth: up ? 420 : 680 });
    ctx.restore();
  },
});

/** Loot list for display: stacks merged by id, equipment best rarity first, then consumables, then materials. */
function mergeLoot(list) {
  const eq = [], st = new Map();
  for (const e of list || []) {
    if (!e) continue;
    if (e.base) eq.push(e);
    else st.set(e.id, (st.get(e.id) || 0) + (e.n || 1));
  }
  eq.sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity));
  const stacks = [...st].map(([id, n]) => ({ id, n }));
  stacks.sort((a, b) => (tabOf(a) === 'consumable' ? 0 : 1) - (tabOf(b) === 'consumable' ? 0 : 1));
  return eq.concat(stacks);
}
function shadeInk(rid) { return ({ rare: '#1a4a9a', epic: '#6a1aa0', legendary: '#8a5a06', mythic: '#a0102c' })[rid] || INK; }

function rankLight(rk) { return rk && rk.light ? rk.light : '#fff3c4'; }
function inkFor(c) {
  return ({ '#ffd23f': '#8a5a0a', '#7fe0ff': '#1a6a8a', '#9fb4ff': '#3a4a9a', '#ff5a5a': '#a01c2c', '#ff7a6a': '#a0281c' })[c] || INK;
}
