// WORLD BOSS TEST MODE (user 2026-11-04: "ทำโหมตให้สู้ทดสอกับบอสเวิดหน่อย"): ?scene=wbtest [&boss=<id>] [&heroes=id,id,...]. Pick any beast of the calendar and fight the REAL hunt room (game/wb_fight.js): same room numbers, 90 s, the boss never dies, enrage at 60 s.
// No server, no tickets, no rewards, nothing is saved; the damage + grade come back to this page. Not linked from the game.
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, glow, panel, drawSprite, rgba, roundRect } from '../core/render.js';
import { BOSSES } from '../data/enemies.js';
import { HEROES } from '../data/heroes.js';
import { OV } from '../data/overrides.js';
import { WB_CALENDAR, WB_V, gradeOf, roomConfig, wbConfig } from '../data/world_boss.js';
import { activeProfile, heroBuild } from '../game/profile.js';
import { BATTLE_TEST_ARMY } from '../game/march.js';
import { launchWorldBoss, bossName } from '../game/wb_fight.js';
import { chunky, Pointer } from './screens_ui.js';
import { ornateFrame, elementOf } from './wb_decor.js';

const ROWS = ['front', 'front', 'mid', 'mid', 'mid', 'back', 'back', 'back', 'back'];
const fmt = (n) => Math.round(n || 0).toLocaleString('en-US');
const CARD = (i) => ({ x: 100 + (i % 6) * 290, y: 170 + Math.floor(i / 6) * 390, w: 270, h: 370 });
const BACK = { x: 40, y: 30, w: 150, h: 64 };

/** The spec launchWorldBoss wants, made here instead of by /api/wboss/start. */
function testSpec(game, bossId, heroes) {
  const p = activeProfile(game), cfg = wbConfig((OV && OV.worldboss) || {});
  const ids = (heroes ? String(heroes).split(',') : BATTLE_TEST_ARMY).filter((id) => HEROES[id]).slice(0, ROWS.length);
  const seed = (Math.random() * 0xffffffff) >>> 0, secs = cfg.hunt.attemptSecs;
  return { test: true, seed, secs, attempt: { id: 'test', token: '', seed, secs, v: WB_V }, boss: { id: bossId, level: 1, poolFrac: 1, frenzy: false }, room: roomConfig(cfg, bossId, 1),
    team: ids.map((heroId, i) => ({ heroId, build: p ? heroBuild(p, heroId) : null, row: ROWS[i] })), pool: { hp: cfg.pool.hpPerPlayer * cfg.pool.minPlayers, hpMax: cfg.pool.hpPerPlayer * cfg.pool.minPlayers, level: 1 }, me: null, grades: cfg.grades, par: 1,
    post: () => Promise.resolve({ ok: true, data: { outcome: { test: true } } }) };   // nothing goes to the server
}

export default class WbTestScene {
  constructor(game) { this.game = game; this.ptr = new Pointer(); this.t = 0; this.sel = 0; this.msg = null; }
  enter(params = {}) {
    const g = this.game; this.t = 0; this.heroes = params.heroes || this.heroes || null;
    this.results = g._wbTestResults = g._wbTestResults || {};
    const r = params.result; this.last = r || null;
    if (r) { this.results[r.boss] = r; this.sel = Math.max(0, WB_CALENDAR.indexOf(r.boss)); }
    if (g.audio) g.audio.music('title');
    if (params.boss && WB_CALENDAR.includes(params.boss)) this.fight(params.boss);
  }
  fight(id) {
    const g = this.game;
    if (g.audio) g.audio.sfx('boss_roar', { vol: 0.8 });
    if (!launchWorldBoss(g, testSpec(g, id, this.heroes), { back: {} })) this.msg = 'เปิดห้องต่อสู้ไม่ได้';
  }
  back() { const g = this.game; g.audio.sfx('ui_back'); g.goto('hub', { from: 'wbtest' }, 'fade'); }
  update(dt) {
    this.t += dt;
    const m = input.menuAny(), pt = this.ptr.update(), n = WB_CALENDAR.length;
    if (m.back) { this.back(); return; }
    if (m.left) this.sel = (this.sel + n - 1) % n;
    if (m.right) this.sel = (this.sel + 1) % n;
    if (m.up || m.down) this.sel = (this.sel + 6) % n;
    WB_CALENDAR.forEach((id, i) => { if (pt.in(CARD(i))) this.sel = i; });
    if (m.confirm && !pt.click) { this.fight(WB_CALENDAR[this.sel]); return; }
    if (pt.click) {
      if (pt.in(BACK)) { this.back(); return; }
      const i = WB_CALENDAR.findIndex((id, k) => pt.in(CARD(k)));
      if (i >= 0) this.fight(WB_CALENDAR[i]);
    }
  }
  render(ctx) {
    ctx.fillStyle = '#17101c'; ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 400, 14, 800, 104, 'wood', { seed: 41 });
    chunky(ctx, 'ทดสอบบอสโลก', W / 2, 66, 60, { gradient: ['#fff6d8', '#ffd76a'] });
    text(ctx, 'เลือกตัวที่จะสู้ · ห้องจริง 90 วินาที บอสไม่ตาย คลั่งที่ 60 วินาที · ไม่ใช้ตั๋ว ไม่มีรางวัล ไม่บันทึก', W / 2, 142, { size: 24, font: 'body', weight: 800, color: '#ffe8b8', stroke: '#1a0d06', sw: 4 });
    roundRect(ctx, BACK.x, BACK.y, BACK.w, BACK.h, 14); ctx.fillStyle = this.ptr.in(BACK) ? 'rgba(90,50,30,0.95)' : 'rgba(40,24,18,0.92)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b83c'; ctx.stroke();
    text(ctx, 'กลับ', BACK.x + BACK.w / 2, BACK.y + BACK.h / 2, { size: 30, font: 'body', weight: 800, color: '#ffe9a8', sw: 0 });
    WB_CALENDAR.forEach((id, i) => {
      const c = CARD(i), def = BOSSES[id] || {}, ec = elementOf(id).col, on = i === this.sel, res = this.results[id], art = def.sprite ? def.sprite + '_0' : null;
      if (on) glow(ctx, c.x + c.w / 2, c.y + c.h / 2, 260, '#ffd23f', 0.24);
      ornateFrame(ctx, c.x, c.y, c.w, c.h, { r: 18, rim: on ? '#ffd23f' : ec, top: 'rgba(40,20,36,0.95)', bottom: 'rgba(14,8,18,0.96)', inner: rgba(ec, 0.5) });
      text(ctx, String(i + 1), c.x + 26, c.y + 30, { size: 26, color: '#fff2dc', stroke: '#0a0610', sw: 4 });
      glow(ctx, c.x + c.w / 2, c.y + 150, 120, ec, 0.22);
      if (art && assets.has(art)) drawSprite(ctx, art, c.x + c.w / 2, c.y + 244 + (on ? Math.sin(this.t * 3) * 3 : 0), { h: 190 });
      text(ctx, bossName(id), c.x + c.w / 2, c.y + 276, { size: 25, font: 'body', weight: 800, color: '#fff6e0', stroke: '#0a0610', sw: 4, maxWidth: c.w - 20 });
      if (res) {
        text(ctx, `ดาเมจ ${fmt(res.dmg)}`, c.x + c.w / 2, c.y + 312, { size: 22, font: 'body', weight: 800, color: '#a8f0b0', sw: 0, maxWidth: c.w - 20 });
        text(ctx, `เกรด ${res.grade} · ${res.fightT | 0} วินาที`, c.x + c.w / 2, c.y + 342, { size: 19, font: 'body', weight: 700, color: '#e6d8c0', sw: 0, maxWidth: c.w - 20 });
      } else text(ctx, on ? 'กดเพื่อสู้' : 'ยังไม่ได้สู้', c.x + c.w / 2, c.y + 326, { size: 21, font: 'body', weight: 700, color: on ? '#ffd76a' : '#8a7f90', sw: 0 });
    });
    const L = this.last;
    const line = this.msg || (L ? `${bossName(L.boss)}: ดาเมจ ${fmt(L.dmg)} · เกรด ${L.grade} · ${L.fightT | 0} วินาที${L.retreated ? ' (ถอยออกมา)' : L.lost ? ' (ฮีโร่ที่บังคับล้ม)' : ' (หมดเวลา)'}` : 'เม้าส์หรือลูกศรเลือก · Enter สู้ · Esc กลับ');
    text(ctx, line, W / 2, 1052, { size: 24, font: 'body', weight: 800, color: '#ffe8b8', stroke: '#1a0d06', sw: 4, maxWidth: 1700 });
  }
}
