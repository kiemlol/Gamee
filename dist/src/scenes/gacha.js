// GENERAL GACHA SCENE (user 2026-10-30: the 5 Codex summon screens "สวยทำทุกแบบเลย มาดูหน่อย"): ?scene=gacha (params.style 1-5).
// Five looks on painted plates (assets/img/ui/gacha/bg1..bg5, bg3c = the gate closed; tablet = a face-down general tablet;
// assets/src/gacha_ui), the show drawn on top in code; the odds / costs live in game/gacha.js.
//   1 Fortune sticks   the bamboo cylinder shakes, a stick shoots out, its tip = the best tier
//   2 Imperial edict   a yellow edict unrolls in the hall, a jade seal stamps it in the tier colour
//   3 City gate        the shut gate glows at the seam, bursts open, a general's shadow walks out of the light
//   4 Star cauldron    a shooting star in the tier colour falls into the bronze ding, the general rises from the burst
//   5 General tablets  face-down tablets on the red table flip one by one (an SSR shakes and glows first)
// Then the reveal: one big card (x1) or the 2 x 5 grid (x10); any click / key -> back to the banner.
// LIVE (user 2026-10-31: "ราคา 1 ครั้ง 100 star token 10 ครั้ง 900 ... ใส่ไว้ในหน้า mybook ของมิสะ"): MyBook pushes this scene as an
// OVERLAY with {live: true} -> look 5 only (no look tabs), Back pops back to MyBook; {tab: 'exch'} opens the exchange page directly.
// ?scene=gacha (test link) keeps the 5 look tabs. EXCHANGE PAGE (same day: "ซ้ายเป็นรูปตัวละครยืน ขวาเป็นการแลก"): left = the
// picked general standing big on a lit dais in his tier glow, right = tier tabs with tickets, a paged general grid, the แลก button,
// a confirm step, then the reveal card.
import { cloudOn } from '../game/cloud_save.js';
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, drawSprite, drawCover, glow, roundRect, vignette, measure } from '../core/render.js';
import { easeOutCubic, easeOutBack, clamp } from '../core/math.js';
import { HEROES } from '../data/heroes.js';
import { HEROES as DB } from '../data/heroes_db.js';
import { DB_ROW } from '../mtw/db_battle.js';
import { EYE_K } from '../data/eyes.js';
import { activeProfile, heroCopyCount } from '../game/profile.js';
import { GACHA, RARITY, TIERS, FREE_TEST, FEATURED_RATE, FEATURED_TIER, gachaRates, featuredOf, setFeatured, FEATURED_DEFAULT, gachaPool, gachaPull, pityLeft, gachaState, gachaExchange, TICKET_COST, testGrantCandidates, revertTestGrants, skipTestRevert } from '../game/gacha.js';
import { Pointer, hintRow, anyTok } from './screens_ui.js';
import { MISA_ART, misaPerkOf } from '../data/mybook.js';   // MISA = the summon keeper on look 5 (user 2026-10-31: "ให้มี misa ด้วย")
import { speechBubble } from './hub_ui.js';
import { gachaPrice } from '../game/gacha.js';
MISA_ART.has = (id) => assets.has(id);

const TAU = Math.PI * 2;
const STYLES = [
  { name: 'เซียมซี', focus: { x: 1168, y: 470 } },   // focus = the painted centre piece on each plate (1920 x 1080)
  { name: 'ราชโองการ', focus: { x: 1110, y: 470 } },
  { name: 'ประตูเมือง', focus: { x: 995, y: 520 } },
  { name: 'ดาวตก', focus: { x: 1150, y: 600 } },
  { name: 'ป้ายขุนพล', focus: { x: 1120, y: 560 } },
];
const SHOW_FEATURED = true, FEAT = { x: 70, y: 130, w: 520, h: 800 };   // the rate-up card is back and can be changed (user 2026-10-30)
const BTN1 = { x: 1060, y: 922, w: 380, h: 130 }, BTN10 = { x: 1480, y: 922, w: 380, h: 130 }, /* the three buttons one size (user 2026-10-30) */ BACK = { x: 24, y: 20, w: 92, h: 82 };
const EXCH = { x: 640, y: 922, w: 380, h: 130 }, PANEL = { x: 150, y: 110, w: 1620, h: 900 }, CLOSE = { x: 1690, y: 120, w: 70, h: 70 };
const RATEBTN = { x: 1690, y: 92, w: 200, h: 62 };
const KF = ['feat', 'exch', 'x1', 'x10', 'rates'];   // keyboard focus order on the banner
// MISA on the look 5 landing page: she stands at the right end of the table (her camp art props/npc_misa_0, idle breath, hops
// when you pull / cheers on SS+), a speech bubble over her and her friendship chip (Lv + pull discount) under ดูเรท.
const MISA_AT = { x: 1726, y: 905, h: 470 }, BOND = { x: 1500, y: 168, w: 390, h: 70 };
// MISA DESIGN 4 (user 2026-10-31: "Misa แบบ 4"; LIVE since 2026-11-01; mockup assets/src/summon_hall/misa_4.png;
// the old small Misa: &misa=old). A big half-body Misa (props/misa_summon_4, 999 x 1472) leans in from the
// right edge (wink, thumbs-up, spear), swaying from her bottom-right; her bubble above-left of her head; the friendship chip
// becomes a small wooden sign hanging below her, above x10 (click / Enter: her friendship panel).
const MISA4 = { art: 'props/misa_summon_4', x: 1535, y: 250, h: 640 }, SIGN4 = { x: 1540, y: 760, w: 362, h: 84 };   // up 150 (user: "เอา misa ขยับขึ้นไปอีก"); the sign at her waist, above x10
/** Design 4: what a click / the keyboard focus on Misa hits = the sign + her body (opens her friendship panel, "กดปุ่มของ misa ไม่ได้"). */
const MISA4_HIT = [{ x: SIGN4.x - 6, y: SIGN4.y - 50, w: SIGN4.w + 12, h: SIGN4.h + 56 }, { x: 1590, y: 300, w: 330, h: 450 }];
const MISA4_CARDS = (i, n) => (n === 1 ? { x: 1090, y: 560, w: 380, h: 570 } : { x: 672 + (i % 5) * 186, y: 400 + Math.floor(i / 5) * 336, w: 176, h: 264 });   // the 10 cards clear of her
const MISA_SAY = {
  greet: (m) => (m.lv <= 0 ? ['ยินดีต้อนรับ! มาอัญเชิญขุนพลกันเถอะ', 'ให้ของขวัญมิสะบ้างสิ แล้วมิสะจะลดราคาให้นะ'] : m.free ? [`เพื่อนสนิทที่สุด! ลดให้ ${m.pct}% แถมสุ่ม x1 ฟรีวันละครั้ง`] : [`ความสนิทเรา Lv${m.lv} มิสะลดราคาให้ ${m.pct}% เลยนะ!`, `ราคาพิเศษสำหรับเพื่อน: ลด ${m.pct}%!`]),
  idle: ['การันตี SSR อีก {pity} ครั้งนะ', 'ตั๋วที่ได้ เก็บไว้แลกขุนพลที่อยากได้ได้นะ', 'กดการ์ดซ้ายมือ เลือกขุนพลเพิ่มเรทได้นะ', 'สุ่ม x10 ได้ SS ขึ้นไปแน่นอนอย่างน้อย 1 ใบ!'],
  pull: ['ขอให้ได้ SSR! พลิกป้ายเลย!', 'ตื่นเต้นจัง! ใครจะออกมานะ?', 'มิสะเอาใจช่วยนะ!'],
  SSR: ['ว้าว! SSR! สุดยอดไปเลย!', 'SSR!! มิสะขนลุกเลย!'], SS: ['ขุนพล SS! เก่งมาก!', 'ได้ SS แล้ว ดีจัง!'], A: ['ครั้งหน้าต้องได้ของดีแน่!', 'ไม่เป็นไร ตั๋วเก็บไว้แลกได้นะ'],
  short: ['Star Token ไม่พอนะ...', 'เก็บ Star Token ก่อนแล้วค่อยมาใหม่นะ'], exch: ['แลกสำเร็จ! ดูแลเขาดีๆ นะ'],
};
const pickL = (a) => a[Math.floor(Math.random() * a.length)];   // "ดูเรท" (user 2026-10-31): every rate of the gacha, on all 5 looks
const CLEAN_YES = { x: 640, y: 700, w: 300, h: 90 }, CLEAN_NO = { x: 980, y: 700, w: 300, h: 90 };
const cellRect = (i) => ({ x: 200 + (i % 10) * 153, y: 225 + Math.floor(i / 10) * 138, w: 145, h: 130 });
const TICKET_ART = { SSR: 'ui/gacha/ticket_ssr', SS: 'ui/gacha/ticket_ss', A: 'ui/gacha/ticket_a' };
const tabRect = (i) => ({ x: 640 + i * 170, y: 22, w: 160, h: 56 });
// ---- the exchange page (phase 'exch')
const XSTAGE = { x: 40, y: 112, w: 760, h: 940 }, XPANEL = { x: 830, y: 112, w: 1050, h: 940 };
const xTab = (i) => ({ x: 862 + i * 334, y: 132, w: 318, h: 108 });
const XCOLS = 7, XROWS = 3, XPER = XCOLS * XROWS;
const xCell = (j) => ({ x: 862 + (j % XCOLS) * 142, y: 262 + Math.floor(j / XCOLS) * 178, w: 132, h: 168 });
const XPREV = { x: 862, y: 806, w: 84, h: 52 }, XNEXT = { x: 1762, y: 806, w: 84, h: 52 }, XGO = { x: 1436, y: 884, w: 418, h: 140 };
const XCF = { x: 410, y: 230, w: 1100, h: 600 }, XCF_YES = { x: 1110, y: 702, w: 360, h: 96 }, XCF_NO = { x: 800, y: 702, w: 280, h: 96 };
const JOB_TH = { SW: 'นักดาบ', SP: 'ทหารทวน', AC: 'นักธนู', AS: 'นักฆ่า', AD: 'นักเวท', SH: 'ดาบโล่', MC: 'พ่อค้า', BM: 'นักระเบิด', GU: 'มือปืน' };
const dbRow = (id) => DB[DB_ROW[id]] || null;   // clear of the currency box (x 1490+)
/** EYE-LINE size (user 2026-10-30: "ใช้การวัดดวงตาแบบเดิมจะได้ขนาดพอๆกัน"): every general drawn so its eyes sit at the same height (data/eyes.js EYE_K, Milo rule). */
const heroH = (id, base) => base * (EYE_K['heroes/' + id] || 1);
const thName = (id) => { const row = DB[DB_ROW[id]]; return (row && row.Name) || (HEROES[id] && (HEROES[id].th || HEROES[id].name)) || id; };   // the database Thai name

function rays(ctx, x, y, col, a, t, n = 16, len = 1100) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.25); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    ctx.rotate(TAU / n);
    const g = ctx.createLinearGradient(0, 0, len, 0); g.addColorStop(0, rgbaHex(col, a)); g.addColorStop(1, rgbaHex(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, -34); ctx.lineTo(len, 34); ctx.fill();
  }
  ctx.restore();
}
function rgbaHex(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
/** Frame colour of a tier: SSR = a moving rainbow, SS gold, A red. */
function tierStroke(ctx, k, w, h, t) {
  if (!RARITY[k].rainbow) return RARITY[k].col;
  const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2), o = (t * 0.4) % 1;
  ['#ff5a8a', '#ffc83a', '#7aff8a', '#3ad8ff', '#b06aff', '#ff5a8a'].forEach((c, i) => g.addColorStop((i / 5 + o) % 1, c));
  return g;
}
const PETAL_COLS = ['#ffc0d8', '#ff9ac0', '#ffe0ec', '#ffb0cc'];
/** A sakura petal (start = scattered over the screen, else entering from the left / top). */
function newPetal(start) {
  const s = 5 + Math.random() * 7, top = Math.random() < 0.5;
  return { x: start ? Math.random() * W : top ? Math.random() * W * 0.7 : -30, y: start ? Math.random() * H : top ? -30 : Math.random() * H * 0.8,
    vx: 70 + Math.random() * 90, vy: 25 + Math.random() * 45, s, rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 4, f: 0.8 + Math.random() * 1.4, ph: Math.random() * TAU,
    a: 0.55 + Math.random() * 0.4, c: PETAL_COLS[Math.floor(Math.random() * PETAL_COLS.length)] };
}
/** A faint wind streak gliding left -> right. */
function newStreak(start) { const len = 160 + Math.random() * 260; return { x: start ? Math.random() * W : -40, y: 80 + Math.random() * (H - 260), len, v: 260 + Math.random() * 200, l: 0, ph: Math.random() * TAU }; }
const FRAME_ART = { SSR: 'ui/gacha/frame_ssr', SS: 'ui/gacha/frame_ss', A: 'ui/gacha/frame_a' };
const FRAME_IN = { x: 0.08, y: 0.13, w: 0.84, h: 0.75, plate: 0.935 };   // frame set 4 'ink & seal' (user pick 2026-10-30), measured on 600 x 900: window 54..560 x 137..781, plate 794..885   // measured on frame_ssr / ss / a (600 x 900): window 110..490 x 128..672, plate 731..817   // the open window / name plate of the frame art (fractions)
/** A point on the card rim (u 0..1 around), half sizes hw / hh. */
function rimPoint(u, hw, hh) { const per = 4 * (hw + hh), d = u * per; if (d < 2 * hw) return { x: -hw + d, y: -hh }; if (d < 2 * hw + 2 * hh) return { x: hw, y: -hh + (d - 2 * hw) }; if (d < 4 * hw + 2 * hh) return { x: hw - (d - 2 * hw - 2 * hh), y: hh }; return { x: -hw, y: hh - (d - 4 * hw - 2 * hh) }; }
/** A 4-point twinkle star. */
function star4(ctx, x, y, r, col) {
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, r * 2.2, col, 0.5);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.quadraticCurveTo(0, 0, 0, r); ctx.quadraticCurveTo(0, 0, -r, 0); ctx.quadraticCurveTo(0, 0, 0, -r); ctx.fill(); ctx.restore();
}
function flash(ctx, a, col = '#ffffff') { if (a <= 0) return; ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); ctx.restore(); }

export default class GachaScene {
  constructor(game) { this.game = game; this.ptr = new Pointer(); this.covers = true; }   // covers: the summon hall fills the screen - the camp under it is not drawn (engine._renderScene)
  enter(params = {}) {
    this.params = params; this.t = 0; this.p = activeProfile(this.game);
    this.live = !!(params.live || this.isOverlay);   // the real game (MyBook): look 5 only, no look tabs
    this.misaV = String(params.misa || '') !== 'old';   // Misa design 4 = LIVE since 2026-11-01 ("เอาหน้ากาชาที่เทส อัพขึ้นหน้าหลัก"); &misa=old = the small camp-sprite Misa (test option)
    this.style = this.live ? 4 : clamp((+params.style || 5) - 1, 0, 4);   // look 5 (general tablets) picked by the user 2026-10-30
    this.rings = []; this.beams = []; this.shakeT = 0;
    this.petals = Array.from({ length: 46 }, () => newPetal(true)); this.streaks = Array.from({ length: 7 }, () => newStreak(true));
    this.phase = 'idle'; this.A = null; this.note = null; this.parts = []; this.kf = 'x1'; this.kbNav = false; this.fsel = 0;
    this.ex = { tier: 'SSR', sel: null, page: 0, confirm: false, direct: params.tab === 'exch', t: 0 };
    this.mi = { line: null, lt: 0, dur: 4, hop: 0, cheer: 0, idleT: 9 };
    this.misaSay(pickL(MISA_SAY.greet(misaPerkOf(this.p))), 5);
    this.clean = this.p ? testGrantCandidates(this.p) : [];   // generals the first build granted during the free test: ask to take them back
    if (this.clean.length) this.phase = 'clean';
    else if (params.tab === 'exch') this.openExchange(true);
    if (!this.isOverlay) this.game.audio.music && this.game.audio.music('calm');   // over MyBook the camp music keeps playing
  }
  say(s, col = '#ffd0a0') { this.note = { s, t: 2.4, col }; }
  /** Misa's speech bubble (look 5). */
  misaSay(s, dur = 3.6) { if (!s) return; this.mi.line = String(s).replace('{pity}', this.p ? pityLeft(this.p) : GACHA.pity); this.mi.lt = 0; this.mi.dur = dur; }
  async pull(n) {
    const g = this.game;
    if (!this.p) { this.say('ต้องมีตัวละครก่อน'); return; }
    if (this.pulling) return;
    let r;
    if (cloudOn()) { this.pulling = true; r = await (await import('../game/gacha_net.js')).pullOnServer(g, this.p, n); this.pulling = false; }   // the real game: the server pays and rolls
    else r = gachaPull(g, this.p, n);
    if (!r.ok) { g.audio.sfx('ui_back'); this.say(r.msg); if (r.reason === 'stars') this.misaSay(pickL(MISA_SAY.short)); return; }
    this.misaSay(pickL(MISA_SAY.pull), 3); this.mi.hop = 0.5;
    const order = { SSR: 3, SS: 2, A: 1 };
    const best = r.res.reduce((a, x) => (order[x.k] > order[a.k] ? x : a), r.res[0]);
    const bestHero = r.res.find((x) => x.k === best.k && x.kind === 'hero') || null;   // the silhouette in the gate / star shows: a general of the best tier, else its ticket
    this.A = { t: 0, res: r.res, best, bestHero, n, silver: r.silver, fx: {}, test: r.test };
    this.phase = 'anim'; this.parts = [];
    g.audio.sfx('ui_confirm');
  }
  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game; this.t += dt;
    if (this.note && (this.note.t -= dt) <= 0) this.note = null;
    { const M = this.mi; M.lt += dt; M.hop = Math.max(0, M.hop - dt); M.cheer = Math.max(0, M.cheer - dt);   // Misa: timers + idle chatter
      if (M.line && M.lt > M.dur) M.line = null;
      if (this.phase === 'idle' && !M.line && (M.idleT -= dt) <= 0) { M.idleT = 8 + Math.random() * 5; this.misaSay(pickL(MISA_SAY.idle), 4.2); } }
    const m = input.menuAny(), p = this.ptr.update();
    for (const q of this.parts) {
      if (q.tx != null) { q.x += (q.tx - q.x) * Math.min(1, dt * 5); q.y += (q.ty - q.y) * Math.min(1, dt * 5); }   // converging sparks (SSR build-up)
      else { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.g != null ? q.g : 520) * dt; q.vx *= 1 - dt * 0.8; }
      q.l -= dt * (q.fade || 0.8);
    }
    this.parts = this.parts.filter((q) => q.l > 0);
    for (const r of this.rings) { r.r += (r.max - r.r) * Math.min(1, dt * 5); r.l -= dt * 1.5; }
    this.rings = this.rings.filter((r) => r.l > 0);
    for (const b of this.beams) b.l -= dt * 0.75;
    this.beams = this.beams.filter((b) => b.l > 0);
    if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - dt);
    // a soft breeze (user 2026-10-30: "ทำฉากหลังให้มันเคลื่อนไหวหน่อย มีลมอ่อนๆพัด"): gusts come and go, the petals ride them
    const gust = 0.6 + 0.4 * Math.sin(this.t * 0.45) + 0.25 * Math.sin(this.t * 1.3);
    for (const q of this.petals) {
      q.x += (q.vx * gust + Math.sin(this.t * q.f + q.ph) * 18) * dt; q.y += (q.vy + Math.cos(this.t * q.f + q.ph) * 10) * dt; q.rot += q.spin * gust * dt;
      if (q.x > W + 40 || q.y > H + 40) Object.assign(q, newPetal(false));
    }
    for (const s of this.streaks) { s.x += s.v * gust * dt; s.l += dt; if (s.x - s.len > W) Object.assign(s, newStreak(false)); }
    if (this.phase === 'anim') {
      this.A.t += dt; this.sfxBeats();
      if ((p.click || m.confirm || m.back) && this.A.t > 0.4) this.A.t = Math.max(this.A.t, this.animLen() - 0.05);   // tap = skip to the reveal
      if (this.A.t >= this.animLen()) {
        this.phase = 'reveal'; this.A.rt = 0; g.audio.sfx(this.A.best.k === 'SSR' ? 'level_up' : 'blessing', { vol: 0.7 });
        this.misaSay(pickL(MISA_SAY[this.A.best.k] || MISA_SAY.A), 4); if (this.A.best.k !== 'A') this.mi.cheer = this.A.best.k === 'SSR' ? 1.6 : 0.8;
      }
      return;
    }
    if (this.phase === 'reveal') {
      this.A.rt += dt;
      const full = this.A.n === 1 ? 0.6 : 0.6 + this.A.n * 0.12;
      if ((p.click || m.confirm || m.back) && this.A.rt > full) { this.phase = this.A.exch ? 'exch' : 'idle'; this.A = null; g.audio.sfx('ui_card'); }
      return;
    }
    if (this.phase === 'clean') {   // take back the generals of the first free test
      if (p.click && p.in(CLEAN_YES)) { revertTestGrants(g, this.p, this.clean); g.audio.sfx('ui_confirm'); this.say(`เอาขุนพลจากการทดสอบออกแล้ว ${this.clean.length} ตัว`, '#9dff8a'); this.clean = []; this.phase = 'idle'; }
      else if ((p.click && p.in(CLEAN_NO)) || m.back) { skipTestRevert(g, this.p); g.audio.sfx('ui_back'); this.clean = []; this.phase = 'idle'; }
      if (this.phase === 'idle' && this.ex.direct) this.openExchange(true);
      return;
    }
    if (this.phase === 'exch') { this.updExchange(p, m); return; }
    if (this.phase === 'rates') {   // the rate panel: X / tap outside / Esc closes
      if (m.back || m.confirm || (p.click && (p.in(CLOSE) || !p.in(PANEL)))) { this.phase = 'idle'; g.audio.sfx('ui_back'); }
      return;
    }
    if (this.phase === 'feat') {   // pick the rate-up SS general
      if (m.back || (p.click && p.in(CLOSE))) { this.phase = 'idle'; g.audio.sfx('ui_back'); return; }
      { const L = gachaPool()[FEATURED_TIER], mv = m.left ? -1 : m.right ? 1 : m.up ? -10 : m.down ? 10 : 0, j = this.fsel + mv;   // keyboard: arrows + Enter
        if (mv && j >= 0 && j < L.length) { this.fsel = j; g.audio.sfx('ui_move', { vol: 0.5 }); }
        if (m.confirm && L[this.fsel]) { setFeatured(g, this.p, L[this.fsel]); g.audio.sfx('level_up', { vol: 0.5 }); this.say(`เพิ่มเรท: ${thName(L[this.fsel])}`, '#9dff8a'); this.phase = 'idle'; return; } }
      if (p.click) { const L = gachaPool()[FEATURED_TIER]; for (let i = 0; i < L.length; i++) if (p.in(cellRect(i))) { setFeatured(g, this.p, L[i]); g.audio.sfx('level_up', { vol: 0.5 }); this.say(`เพิ่มเรท: ${thName(L[i])}`, '#9dff8a'); this.phase = 'idle'; return; } }
      return;
    }
    // idle: tabs, x1 / x10, ticket exchange, back
    if (!this.live) for (let i = 0; i < 5; i++) if (input.pressedKey('Digit' + (i + 1))) this.setStyle(i);
    if (p.click) {
      if (this.misaHot(p, true)) { this.openMisaBond(); return; }   // design 4: her sign / herself -> her friendship panel
      if (!this.live) for (let i = 0; i < 5; i++) if (p.in(tabRect(i))) { this.setStyle(i); return; }
      if (p.in(BTN1)) { this.pull(1); return; }
      if (p.in(BTN10)) { this.pull(10); return; }
      if (p.in(RATEBTN)) { this.phase = 'rates'; g.audio.sfx('ui_card'); return; }
      if (p.in(EXCH)) { this.openExchange(); return; }
      if (SHOW_FEATURED && p.in(FEAT)) { this.kf = 'feat'; this.useKf(); return; }
      if (p.in(BACK)) { this.leave(); return; }
    }
    // keyboard / pad (re-check 2026-10-31): Left / Right move a focus over the rate-up card, แลกตั๋ว, x1, x10, ดูเรท; Enter uses it
    if (m.left || m.right) { const F = this.misaV ? KF.concat('misa') : KF, i = F.indexOf(this.kf); this.kf = F[(i + (m.right ? 1 : F.length - 1)) % F.length]; this.kbNav = true; g.audio.sfx('ui_move', { vol: 0.5 }); }
    if (p.moved) this.kbNav = false;
    if (m.confirm) { this.useKf(); return; }
    if (m.back) this.leave();
  }
  /** Design 4: the pointer is on Misa's sign / Misa (or the keyboard focus is on her when kb is set). */
  misaHot(p = this.ptr, mouseOnly = false) {
    if (!this.misaV || !assets.has(MISA4.art) || this.style !== 4) return false;
    if (MISA4_HIT.some((r) => p.in(r))) return true;
    return !mouseOnly && this.kbNav && this.kf === 'misa';
  }
  /** Misa's friendship / gift panel (the one F opens on her in camp: gifts, level up, the summon perks) over this page; the
   *  prices here are read live, so closing it shows the new discount at once. */
  openMisaBond() {
    const g = this.game;
    if (!g.scenes || !g.scenes.townbond) { g.audio.sfx('ui_back'); return; }
    g.audio.sfx('ui_confirm', { vol: 0.7 });
    this.mi.hop = 0.5;
    g.pushOverlay('townbond', { npc: 'misa', onClose: (r) => { if (r && r.leveled) { const mp = misaPerkOf(this.p); this.misaSay(`ความสนิท Lv${mp.lv} แล้ว! ลดราคาสุ่ม ${mp.pct}%${mp.free ? ' แถมสุ่ม x1 ฟรีวันละครั้ง' : ''}`, 4.5); this.mi.cheer = 1; } } });
  }
  /** Enter on the focused banner control (x1 when nothing was moved to). */
  useKf() {
    const g = this.game, k = this.kf;
    if (k === 'x10') this.pull(10);
    else if (k === 'exch') this.openExchange();
    else if (k === 'rates') { this.phase = 'rates'; g.audio.sfx('ui_card'); }
    else if (k === 'misa' && this.misaV) this.openMisaBond();
    else if (k === 'feat' && SHOW_FEATURED) { this.phase = 'feat'; this.fsel = Math.max(0, gachaPool()[FEATURED_TIER].indexOf(featuredOf(this.p))); g.audio.sfx('ui_card'); }
    else this.pull(1);
  }
  /** A banner control is lit: the mouse is on it, or the keyboard focus is (after an arrow key). */
  hotK(r, k) { return this.ptr.in(r) || (this.kbNav && this.kf === k); }
  setStyle(i) { if (i !== this.style) { this.style = i; this.game.audio.sfx('ui_move'); } }
  leave() {
    if (this.left) return;
    this.left = true; this.game.audio.sfx('ui_back');
    if (this.isOverlay) { this.game.popOverlay(); if (this.params.onClose) this.params.onClose(); return; }   // back to MyBook
    this.game.goto(this.params.back || 'hub', {}, 'iris');
  }
  animLen() { if (this.style !== 4) return 3.0; const A = this.A, i = A.n - 1; return this.flipAt(A.res[i], i) + 1.3; }
  sfxBeats() {
    const A = this.A, a = this.game.audio, once = (k, t, fn) => { if (A.t >= t && !A.fx[k]) { A.fx[k] = 1; fn(); } };
    const big = A.best.k === 'SSR';
    if (this.style === 0) { once('shake', 0.1, () => a.sfx('whoosh', { vol: 0.4 })); once('pop', 1.6, () => a.sfx('pickup', { vol: 0.6, pitch: big ? 0.7 : 1 })); }
    if (this.style === 1) { once('roll', 0.3, () => a.sfx('whoosh', { vol: 0.4, pitch: 0.8 })); once('seal', 2.0, () => a.sfx('hit_heavy', { vol: 0.6 })); }
    if (this.style === 2) { once('boom', 1.0, () => a.sfx('explosion', { vol: 0.5, pitch: 0.7 })); }
    if (this.style === 3) { once('fall', 0.4, () => a.sfx('whoosh', { vol: 0.5, pitch: 1.3 })); once('hit', 1.6, () => a.sfx('explosion', { vol: 0.6 })); }
    if (this.style === 4) A.res.forEach((r, i) => once('f' + i, this.flipAt(r, i), () => a.sfx(r.k === 'SSR' ? 'level_up' : 'ui_card', { vol: 0.5 })));
  }
  fxRing(x, y, c, max = 260, w = 10) { this.rings.push({ x, y, r: 12, max, c, l: 1, w }); }
  fxBeam(x, y, c, w = 120, rainbow = false) { this.beams.push({ x, y, c, w, l: 1, rainbow }); }
  sparks(x, y, c, n, sp = 420, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = (0.2 + Math.random()) * sp, d = (o.spread || 30) * Math.random(); this.parts.push(Object.assign({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 160, l: 0.7 + Math.random() * 0.5, c, sz: 2 + Math.random() * 4, g: 380, fade: 0.9 }, o)); } }
  burst(x, y, col, n, sp = 520) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = (0.3 + Math.random()) * sp; this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 200, l: 1, c: col }); } }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t, A = this.A, st = STYLES[this.style];
    let bg = 'ui/gacha/bg' + (this.style + 1);
    if (this.style === 2 && (!A || A.t < 1.0) && this.phase !== 'reveal') bg = 'ui/gacha/bg3c';   // the gate opens with the summon
    ctx.fillStyle = '#120a10'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (this.shakeT > 0) ctx.translate((Math.random() - 0.5) * 22 * this.shakeT, (Math.random() - 0.5) * 16 * this.shakeT);
    if (A && this.phase === 'anim' && this.style === 0 && A.t < 1.6) ctx.translate(Math.sin(A.t * 47) * 6 * (A.t / 1.6), Math.cos(A.t * 41) * 3);
    if (assets.has(bg)) drawCover(ctx, bg, 0, 0, W, H, { zoom: 1.03 + Math.sin(t * 0.25) * 0.008 });   // a slow breath so the hall never sits still
    ctx.restore();
    this.drBreeze(ctx, t);
    const misaOn = this.style === 4 && !(this.phase === 'exch' || (A && A.exch));
    if (misaOn) this.drMisa(ctx, t);
    if (this.beams.length) this.drBeams(ctx);
    if (this.phase === 'anim') [this.drFortune, this.drEdict, this.drGate, this.drStar, this.drTablets][this.style].call(this, ctx, A, st.focus);
    if (this.phase === 'reveal' && this.style === 4) this.drTabletsDone(ctx, A);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rings) { ctx.strokeStyle = rgbaHex(r.c, r.l * 0.9); ctx.lineWidth = r.w * r.l; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.42, 0, 0, TAU); ctx.stroke(); }
    for (const q of this.parts) { const s = (q.sz || 3 + q.l * 5) * (0.6 + q.l * 0.6); ctx.fillStyle = rgbaHex(q.c, q.l * 0.35); ctx.beginPath(); ctx.arc(q.x, q.y, s * 2.4, 0, TAU); ctx.fill(); if (q.core !== false) { ctx.fillStyle = rgbaHex('#ffffff', q.l * 0.7); ctx.beginPath(); ctx.arc(q.x, q.y, s * 0.45, 0, TAU); ctx.fill(); } ctx.fillStyle = rgbaHex(q.c, q.l); ctx.beginPath(); ctx.arc(q.x, q.y, s, 0, TAU); ctx.fill(); }
    ctx.restore();
    if (this.phase === 'exch' || (this.phase === 'reveal' && A && A.exch)) this.drExchange(ctx, t);   // the reveal card plays over the exchange page
    if (this.phase === 'reveal') this.drReveal(ctx, A);
    if (this.phase === 'idle') this.drBanner(ctx, t);
    else if (this.style === 4 && (this.phase === 'anim' || (this.phase === 'reveal' && !(A && A.exch)))) this.drBanner(ctx, t, true);
    if (misaOn && (this.phase === 'idle' || this.phase === 'anim' || this.phase === 'reveal')) this.drMisaUi(ctx, t);
    if (this.phase === 'feat') this.drFeatPick(ctx, t);
    if (this.phase === 'rates') this.drRates(ctx, t);
    if (this.phase === 'clean') this.drClean(ctx);
    this.drTop(ctx);
    if (this.note) text(ctx, this.note.s, W / 2, 860, { size: 34, font: 'body', weight: 900, color: this.note.col, sw: 6, alpha: Math.min(1, this.note.t * 2) });
  }
  // ---- idle banner: featured SSR card, pity bar, x1 / x10
  drBanner(ctx, t, onlyCard = false) {
    const x = 70, y = 130, w = 520, h = 800;
    const FEATURED = this.p ? featuredOf(this.p) : FEATURED_DEFAULT;
    if (SHOW_FEATURED) {   // the rate-up general in his tier frame (user 2026-10-30: "ใส่กรอบให้จูล่งด้วย"; SS since 2026-10-31)
      const cw = 500, ch = 750, cx = x + w / 2, cy = y + 390;
      this.card(ctx, cx, cy, cw, ch, { kind: 'hero', k: FEATURED_TIER, id: FEATURED });
      roundRect(ctx, cx - 190, cy + ch / 2 + 6, 380, 46, 23); ctx.fillStyle = 'rgba(30,8,4,0.85)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b040'; ctx.stroke();
      text(ctx, `เพิ่มเรท ${FEATURED_TIER} · ${FEATURED_RATE}%`, cx, cy + ch / 2 + 30, { size: 24, font: 'body', weight: 900, color: '#ffe08a', sw: 4 });
      const hot = this.hotK(FEAT, 'feat');
      roundRect(ctx, cx + 60, cy - ch / 2 + 22, 160, 50, 25); ctx.fillStyle = hot ? '#e8b040' : 'rgba(30,8,4,0.88)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
      text(ctx, 'เปลี่ยนตัว', cx + 140, cy - ch / 2 + 48, { size: 24, font: 'body', weight: 900, color: hot ? '#3a1404' : '#ffe8b0', sw: 3 });
    }
    if (onlyCard) return;   // the rate-up card stays on screen while the tablets play
    if (this.style === 4 && this.phase === 'idle') this.drIdleTable(ctx, t);
    { const hot = this.hotK(RATEBTN, 'rates'), r = RATEBTN;   // "ดูเรท"
      ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); const s = hot ? 1.06 : 1; ctx.scale(s, s);
      glow(ctx, 0, 0, r.w * 0.7, '#ffc83a', hot ? 0.45 : 0.2);
      roundRect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, r.h / 2); const bg = ctx.createLinearGradient(0, -r.h / 2, 0, r.h / 2); bg.addColorStop(0, hot ? '#c8402a' : '#9a2414'); bg.addColorStop(1, hot ? '#7a1e12' : '#4a0e08'); ctx.fillStyle = bg; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
      ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(-r.w / 2 + 34, 0, 17, 0, TAU); ctx.fill(); text(ctx, '%', -r.w / 2 + 34, 1, { size: 22, color: '#5a1408', sw: 0 });
      text(ctx, 'ดูเรท', 18, 1, { size: 30, font: 'body', weight: 900, color: '#fff3d0', stroke: '#2a0804', sw: 5 });
      ctx.restore(); }
    // pity bar
    const left = this.p ? pityLeft(this.p) : GACHA.pity, k = 1 - left / GACHA.pity, bx = 660, by = 860, bw = 760, bh = 34;   // left of Misa (2026-10-31)
    roundRect(ctx, bx, by, bw, bh, 17); ctx.fillStyle = 'rgba(20,8,6,0.8)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    if (k > 0) { roundRect(ctx, bx + 4, by + 4, (bw - 8) * k, bh - 8, 13); const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#ffb020'); pg.addColorStop(1, '#ffe680'); ctx.fillStyle = pg; ctx.fill(); }
    text(ctx, `การันตี SSR อีก ${left} ครั้ง`, bx + bw / 2, by + bh / 2 + 1, { size: 22, font: 'body', weight: 900, color: '#fff', sw: 4 });
    const pp = this.ptr, tk = this.p ? gachaState(this.p).tickets : {};
    // painted buttons (user 2026-10-30: "ออกแบบปุ่มสุ่มใหม่ด้วย"): ui/gacha/btn_exch|x1|x10, the label written on their open middle
    this.artBtn(ctx, EXCH, 'ui/gacha/btn_exch', this.hotK(EXCH, 'exch'), t, '#c080ff');
    text(ctx, 'แลกตั๋ว', EXCH.x + EXCH.w / 2 + 18, EXCH.y + EXCH.h / 2 - 14, { size: 32, font: 'body', weight: 900, color: '#fff3d0', sw: 5 });
    TIERS.forEach((k, i) => { const x = EXCH.x + 120 + i * 70; this.ticket(ctx, k, x, EXCH.y + EXCH.h / 2 + 22, 40); text(ctx, String(tk[k] || 0), x + 26, EXCH.y + EXCH.h / 2 + 24, { size: 20, color: '#fff', sw: 4, align: 'left' }); });
    this.btn(ctx, BTN1, 'x1', gachaPrice(this.p, 1), 'ui/gacha/btn_x1', '#7aff9a', this.hotK(BTN1, 'x1'), t);
    this.btn(ctx, BTN10, 'x10', gachaPrice(this.p, 10), 'ui/gacha/btn_x10', '#ffb070', this.hotK(BTN10, 'x10'), t);
  }
  /** MISA, the summon keeper (user 2026-10-31: "ให้มี misa ด้วย"): her camp art (props/npc_misa_0) standing at the right end of the
   *  table on a soft spotlight, breathing; she hops when you pull and jumps for joy (with sparkles) on an SS / SSR. */
  drMisa(ctx, t) {
    const M = this.mi, P = MISA_AT, id = MISA_ART.sprite() + '_0';
    const hop = M.hop > 0 ? Math.sin((1 - M.hop / 0.5) * Math.PI) * 26 : 0, cheer = M.cheer > 0 ? Math.abs(Math.sin(M.cheer * 9)) * 34 : 0;
    if (this.misaV && assets.has(MISA4.art)) {   // TEST design 4: half-body, swaying from her bottom-right corner
      const Q = MISA4, w = Q.h * 999 / 1472, px = Q.x + w, py = Q.y + Q.h;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, Q.x + w * 0.45, Q.y + Q.h * 0.35, Q.h * 0.55, '#ffd27a', 0.18 + 0.05 * Math.sin(t * 1.6)); ctx.restore();
      ctx.save(); ctx.translate(px, py - hop - cheer); ctx.rotate(Math.sin(t * 1.1) * 0.012 - (cheer ? 0.03 : 0));
      drawSprite(ctx, MISA4.art, 0, 0, { h: Q.h, ax: 1, ay: 1, sy: 1 + Math.sin(t * 2.3) * 0.01 });
      ctx.restore();
      if (M.cheer > 0 && Math.random() < 0.5) this.parts.push({ x: Q.x + Math.random() * w, y: Q.y + Math.random() * Q.h * 0.6, vx: (Math.random() - 0.5) * 80, vy: -120 - Math.random() * 80, g: 60, l: 1, fade: 1.2, c: ['#ffd86a', '#ff9ae0', '#9ae8ff'][Math.floor(Math.random() * 3)], sz: 3 });
      return;
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, P.x, P.y - P.h * 0.45, P.h * 0.75, '#ffd27a', 0.2 + 0.05 * Math.sin(t * 1.6)); ctx.restore();
    ctx.save(); ctx.globalAlpha = 0.45; ctx.fillStyle = '#1a0402'; ctx.beginPath(); ctx.ellipse(P.x, P.y, 120 - (hop + cheer) * 0.6, 22, 0, 0, TAU); ctx.fill(); ctx.restore();
    if (assets.has(id)) drawSprite(ctx, id, P.x, P.y - hop - cheer, { h: P.h, sy: 1 + Math.sin(t * 2.3) * 0.012 });
    if (M.cheer > 0 && Math.random() < 0.5) this.parts.push({ x: P.x + (Math.random() - 0.5) * 220, y: P.y - P.h * (0.4 + Math.random() * 0.6), vx: (Math.random() - 0.5) * 80, vy: -120 - Math.random() * 80, g: 60, l: 1, fade: 1.2, c: ['#ffd86a', '#ff9ae0', '#9ae8ff'][Math.floor(Math.random() * 3)], sz: 3 });
  }
  /** Over everything on look 5: Misa's friendship chip (Lv + pull discount, free x1 today) and her speech bubble. */
  drMisaUi(ctx, t) {
    const m = misaPerkOf(this.p), B = BOND, M = this.mi, fr = this.p ? gachaPrice(this.p, 1).free : false;
    if (this.misaV && assets.has(MISA4.art)) { this.drMisaUi4(ctx, t, m, fr); return; }
    ctx.save();
    roundRect(ctx, B.x, B.y, B.w, B.h, 22); const g = ctx.createLinearGradient(0, B.y, 0, B.y + B.h); g.addColorStop(0, '#6a1a10'); g.addColorStop(1, '#2a0806'); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
    const hx = B.x + 36, hy = B.y + B.h / 2, hs = 15 + Math.sin(t * 4) * 1.2;   // a beating heart with the level
    ctx.fillStyle = '#ff5a8a'; ctx.beginPath(); ctx.moveTo(hx, hy + hs * 0.9); ctx.bezierCurveTo(hx - hs * 1.6, hy - hs * 0.2, hx - hs * 0.6, hy - hs * 1.4, hx, hy - hs * 0.45); ctx.bezierCurveTo(hx + hs * 0.6, hy - hs * 1.4, hx + hs * 1.6, hy - hs * 0.2, hx, hy + hs * 0.9); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff0f4'; ctx.stroke();
    text(ctx, `${m.lv}`, hx, hy - 1, { size: 15, weight: 900, color: '#fff', sw: 3 });
    text(ctx, `มิสะ · ความสนิท Lv${m.lv}`, B.x + 64, B.y + 22, { size: 22, font: 'body', weight: 900, color: '#ffe8b0', stroke: '#1a0804', sw: 4, align: 'left', maxWidth: B.w - 80 });
    const sub = m.pct ? `ลดราคาสุ่ม ${m.pct}%${m.free ? (fr ? ' · x1 ฟรีวันนี้!' : ' · x1 ฟรีพรุ่งนี้') : ''}` : 'ให้ของขวัญมิสะ เพื่อลดราคาสุ่ม';
    text(ctx, sub, B.x + 64, B.y + 50, { size: 19, font: 'body', weight: 800, color: m.pct ? '#9dff8a' : '#e6c890', stroke: '#1a0804', sw: 3, align: 'left', maxWidth: B.w - 80 });
    ctx.restore();
    if (M.line) {
      const a = Math.min(1, M.lt / 0.15, (M.dur - M.lt) / 0.3), pop = M.lt < 0.15 ? 0.85 + M.lt : 1;
      speechBubble(ctx, M.line, MISA_AT.x - 10, MISA_AT.y - MISA_AT.h - 6, { size: 22, maxW: 330, pop, alpha: Math.max(0, a), fill: '#fff8e6', border: '#7a1e12' });
    }
  }
  /** TEST design 4: the friendship chip as a wooden sign hanging below Misa (above x10) + her bubble above-left of her head. */
  drMisaUi4(ctx, t, m, fr) {
    const S = SIGN4, M = this.mi, sw = Math.sin(t * 1.3) * 0.015, hot = this.phase === 'idle' && this.misaHot();
    ctx.save(); ctx.translate(S.x + S.w / 2, S.y - 46); ctx.rotate(sw); ctx.translate(-(S.x + S.w / 2), -(S.y - 46));
    ctx.strokeStyle = '#4a2a10'; ctx.lineWidth = 4;   // two cords up to a gold ring
    for (const dx of [0.22, 0.78]) { ctx.beginPath(); ctx.moveTo(S.x + S.w * dx, S.y + 6); ctx.lineTo(S.x + S.w / 2, S.y - 40); ctx.stroke(); }
    ctx.fillStyle = '#ffd86a'; ctx.beginPath(); ctx.arc(S.x + S.w / 2, S.y - 44, 7, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#6a3a10'; ctx.stroke();
    if (hot) { glow(ctx, S.x + S.w / 2, S.y + S.h / 2, S.w * 0.75, '#ffd86a', 0.5); ctx.translate(S.x + S.w / 2, S.y + S.h / 2); ctx.scale(1.05, 1.05); ctx.translate(-(S.x + S.w / 2), -(S.y + S.h / 2)); }
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, S.x + 4, S.y + 8, S.w, S.h, 14); ctx.fill();
    roundRect(ctx, S.x, S.y, S.w, S.h, 14); const g = ctx.createLinearGradient(0, S.y, 0, S.y + S.h); g.addColorStop(0, '#8a5a2c'); g.addColorStop(1, '#4a2a12'); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#2a1406'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,150,0.18)'; ctx.lineWidth = 2;   // wood grain
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(S.x + 12, S.y + i * S.h / 4); ctx.bezierCurveTo(S.x + S.w * 0.3, S.y + i * S.h / 4 - 4, S.x + S.w * 0.7, S.y + i * S.h / 4 + 4, S.x + S.w - 12, S.y + i * S.h / 4); ctx.stroke(); }
    roundRect(ctx, S.x + 6, S.y + 6, S.w - 12, S.h - 12, 10); ctx.lineWidth = hot ? 3 : 2; ctx.strokeStyle = hot ? '#ffe08a' : 'rgba(255,216,106,0.55)'; ctx.stroke();
    if (hot) { roundRect(ctx, S.x - 3, S.y - 3, S.w + 6, S.h + 6, 16); ctx.lineWidth = 4; ctx.strokeStyle = '#ffd23f'; ctx.stroke(); }
    for (const [nx, ny] of [[S.x + 14, S.y + 14], [S.x + S.w - 14, S.y + 14], [S.x + 14, S.y + S.h - 14], [S.x + S.w - 14, S.y + S.h - 14]]) { ctx.fillStyle = '#ffd86a'; ctx.beginPath(); ctx.arc(nx, ny, 4, 0, TAU); ctx.fill(); }
    const hx = S.x + 40, hy = S.y + S.h / 2, hs = 15 + Math.sin(t * 4) * 1.2;   // the beating heart with the level
    ctx.fillStyle = '#ff5a8a'; ctx.beginPath(); ctx.moveTo(hx, hy + hs * 0.9); ctx.bezierCurveTo(hx - hs * 1.6, hy - hs * 0.2, hx - hs * 0.6, hy - hs * 1.4, hx, hy - hs * 0.45); ctx.bezierCurveTo(hx + hs * 0.6, hy - hs * 1.4, hx + hs * 1.6, hy - hs * 0.2, hx, hy + hs * 0.9); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff0f4'; ctx.stroke();
    text(ctx, `${m.lv}`, hx, hy - 1, { size: 15, weight: 900, color: '#fff', sw: 3 });
    text(ctx, `มิสะ · ความสนิท Lv${m.lv}`, S.x + 70, S.y + 28, { size: 22, font: 'body', weight: 900, color: '#ffe8b0', stroke: '#1a0804', sw: 4, align: 'left', maxWidth: S.w - 86 });
    const sub = m.pct ? `ลดราคาสุ่ม ${m.pct}%${m.free ? (fr ? ' · x1 ฟรีวันนี้!' : ' · x1 ฟรีพรุ่งนี้') : ''}` : 'ให้ของขวัญมิสะ เพื่อลดราคาสุ่ม';
    text(ctx, hot ? 'แตะเพื่อเปิดความสนิท · ให้ของขวัญ' : sub, S.x + 70, S.y + 58, { size: 19, font: 'body', weight: 800, color: m.pct ? '#b8ffa8' : '#f0dcb0', stroke: '#1a0804', sw: 3, align: 'left', maxWidth: S.w - 86 });
    ctx.restore();
    if (M.line) {
      const a = Math.min(1, M.lt / 0.15, (M.dur - M.lt) / 0.3), pop = M.lt < 0.15 ? 0.85 + M.lt : 1;
      speechBubble(ctx, M.line, 1600, MISA4.y + 52, { size: 22, maxW: 330, pop, alpha: Math.max(0, a), fill: '#fff8e6', border: '#7a1e12' });
    }
  }
  /** SUMMON LANDING (user 2026-10-31: "ออกแบบอะไรสวยๆให้กด อัญเชิญสุ่มได้เลย"): five face-down general tablets wait on the red
   *  table, breathing in a warm light with a shine running over them and gold motes rising; a call line under them and the
   *  tickets held as a chip row under the title. Drawn on the look 5 banner only while idle. */
  drIdleTable(ctx, t) {
    const cx = 1080, y = 548, n = 5, w = 160, h = 240, gap = 26, x0 = cx - ((n - 1) * (w + gap)) / 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, y + 40, 720, '#ffd27a', 0.16 + 0.05 * Math.sin(t * 1.4)); ctx.restore();
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (w + gap), f = Math.sin(t * 1.8 + i * 0.9) * 8;
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#2a0604'; ctx.beginPath(); ctx.ellipse(x, y + h / 2 + 18, w * 0.42, 14, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.save(); ctx.translate(x, y + f);
      glow(ctx, 0, 0, w * 0.85, i === 2 ? '#ffc83a' : '#ff8a3a', 0.18 + 0.1 * Math.sin(t * 2.2 + i));
      this.tabletBack(ctx, w, h);
      const sw = ((t * 0.32 + i * 0.07) % 1) * 2.2 - 0.6;   // the shine band, one tablet after another
      if (sw > -0.3 && sw < 1.3) { ctx.save(); roundRect(ctx, -w / 2, -h / 2, w, h, 14); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; const bx = -w / 2 + sw * w, g = ctx.createLinearGradient(bx - 40, -h / 2, bx + 40, h / 2); g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(0.5, 'rgba(255,240,200,0.42)'); g.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore(); }
      ctx.restore();
    }
    if (Math.random() < 0.35) this.parts.push({ x: cx + (Math.random() - 0.5) * 1000, y: 820, vx: (Math.random() - 0.5) * 20, vy: -50 - Math.random() * 60, g: 0, l: 1, fade: 0.5, c: '#ffe08a', sz: 1.5 + Math.random() * 2 });
    const pulse = 0.75 + 0.25 * Math.sin(t * 3);
    text(ctx, 'กด สุ่ม เพื่อพลิกป้ายขุนพล', cx, 790, { size: 34, font: 'body', weight: 900, gradient: ['#fff8e0', '#ffd86a'], stroke: '#3a0804', sw: 6, alpha: pulse });
    // tickets held: a chip row under the title plaque
    const tk = this.p ? gachaState(this.p).tickets : {}, ry = 112, rw = 150;
    TIERS.forEach((k, i) => {
      const x = 1050 + (i - 1) * (rw + 12) - rw / 2, R = RARITY[k];
      roundRect(ctx, x, ry, rw, 44, 22); ctx.fillStyle = 'rgba(30,8,4,0.86)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = R.rainbow ? '#ff9ae0' : R.col; ctx.stroke();
      this.ticket(ctx, k, x + 42, ry + 22, 62);
      text(ctx, `x${tk[k] || 0}`, x + 82, ry + 23, { size: 24, weight: 900, color: R.rainbow ? '#ffe0f8' : R.col2, sw: 4, align: 'left' });
    });
  }
  /** A painted button stretched to rect r (hover: bigger + glow + a light sweep). */
  artBtn(ctx, r, art, hot, t, col) {
    ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); const s = hot ? 1.06 : 1 + Math.sin(t * 2.4 + r.x) * 0.012; ctx.scale(s, s);
    glow(ctx, 0, 0, r.w * 0.75, col, hot ? 0.5 : 0.22);
    if (assets.has(art)) { const tall = art.endsWith('x10'), h = r.h * (tall ? 1.18 : 1); drawSprite(ctx, art, 0, h / 2 - (tall ? r.h * 0.09 : 0), { w: r.w, h, raw: true }); }   // same body size; the x10 dragon sits above
    else { roundRect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 30); ctx.fillStyle = col; ctx.fill(); }
    const sw = ((t * 0.4 + r.x * 0.001) % 1) * 2 - 0.5;   // a shine running over it
    if (sw > -0.2 && sw < 1.2) { ctx.globalCompositeOperation = 'lighter'; const bx = -r.w / 2 + sw * r.w, g = ctx.createLinearGradient(bx - 40, 0, bx + 40, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,250,230,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; roundRect(ctx, -r.w / 2 + 20, -r.h / 2 + 18, r.w - 40, r.h - 36, 24); ctx.fill(); }
    ctx.restore();
  }
  /** pr = gachaPrice(): the price Misa gives you; a discount shows the base price crossed out after it, the free daily x1 says ฟรีวันนี้. */
  btn(ctx, r, label, pr, art, col, hot, t) {
    const cost = pr.cost;
    this.artBtn(ctx, r, art, hot, t, col);
    const cx = r.x + r.w / 2 + 14, cy = r.y + r.h / 2;
    text(ctx, label === 'x10' ? 'สุ่ม x10' : 'สุ่ม x1', cx, cy - 13, { size: 36, font: 'body', weight: 900, color: '#fff8e0', stroke: label === 'x10' ? '#5a0c08' : '#0e3a14', sw: 6 });
    drawSprite(ctx, 'items/star_token', cx - 70, cy + 34, { h: 30 });
    const short = cost > 0 && this.p && (+this.p.stars || 0) < cost;   // not enough Star Tokens: the price turns red
    const s1 = cost > 0 ? String(cost) : FREE_TEST ? 'ฟรี (ทดสอบ)' : pr.free ? 'ฟรีวันนี้!' : 'ฟรี';
    text(ctx, s1, cx - 48, cy + 20, { size: 24, font: 'body', weight: 900, color: short ? '#ff8a7a' : pr.free ? '#9dff8a' : '#ffe8b0', stroke: '#1a0804', sw: 4, align: 'left' });
    if (pr.base > cost) {   // the base price, crossed out, + Misa's -%
      const ox = cx - 48 + measure(ctx, s1, 24, 'body', 900) + 12, s0 = String(pr.base), w0 = measure(ctx, s0, 18, 'body', 800);
      text(ctx, s0, ox, cy + 22, { size: 18, font: 'body', weight: 800, color: '#d8c0a0', stroke: '#1a0804', sw: 3, align: 'left' });
      ctx.save(); ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ox - 2, cy + 23); ctx.lineTo(ox + w0 + 2, cy + 21); ctx.stroke(); ctx.restore();
      if (!pr.free && pr.pct) { const tx = ox + w0 + 8; roundRect(ctx, tx, cy + 9, 52, 26, 13); ctx.fillStyle = '#c8301e'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd86a'; ctx.stroke(); text(ctx, `-${pr.pct}%`, tx + 26, cy + 22, { size: 16, weight: 900, color: '#fff8e0', sw: 3 }); }
    }
  }
  drTop(ctx) {
    const pp = this.ptr;
    roundRect(ctx, BACK.x, BACK.y, BACK.w, BACK.h, 20); ctx.fillStyle = pp.in(BACK) ? '#a8301e' : '#7a1e12'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    text(ctx, '<', BACK.x + BACK.w / 2, BACK.y + BACK.h / 2, { size: 54, color: '#ffe08a', sw: 6 });
    if (this.phase === 'idle' && this.live) {   // live: one look, a title plaque where the look tabs were
      const cx = 1050, cy = 52;
      ctx.save(); glow(ctx, cx, cy, 300, '#ffc83a', 0.18);
      roundRect(ctx, cx - 250, cy - 32, 500, 64, 32); const pg = ctx.createLinearGradient(0, cy - 32, 0, cy + 32); pg.addColorStop(0, '#a82a16'); pg.addColorStop(1, '#5a0e08'); ctx.fillStyle = pg; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#ffd86a'; ctx.stroke(); roundRect(ctx, cx - 242, cy - 24, 484, 48, 24); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,216,106,0.55)'; ctx.stroke();
      text(ctx, 'อัญเชิญขุนพล', cx, cy + 1, { size: 38, font: 'body', weight: 900, color: '#fff3d0', gradient: ['#fff8e0', '#ffc83a'], stroke: '#2a0804', sw: 6 });
      ctx.restore();
    }
    if (this.phase === 'idle' && !this.live) for (let i = 0; i < 5; i++) {
      const r = tabRect(i), on = i === this.style, hot = pp.in(r);
      roundRect(ctx, r.x, r.y, r.w, r.h, 18); ctx.fillStyle = on ? '#e8b040' : hot ? 'rgba(90,20,12,0.95)' : 'rgba(40,12,8,0.85)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b040'; ctx.stroke();
      text(ctx, `${i + 1} ${STYLES[i].name}`, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 22, font: 'body', weight: 900, color: on ? '#3a1404' : '#ffe8b0', stroke: on ? '#fff3c0' : '#1a0804', sw: 4 });
    }
    const stars = this.p ? +this.p.stars || 0 : 0, silver = +this.game.save.feathers || 0;
    const px = W - 430, py = 24;
    roundRect(ctx, px, py, 400, 54, 27); ctx.fillStyle = 'rgba(30,10,8,0.85)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    drawSprite(ctx, 'items/star_token', px + 34, py + 46, { h: 40 }); text(ctx, String(stars), px + 64, py + 28, { size: 28, color: '#f0d8ff', sw: 5, align: 'left' });
    drawSprite(ctx, 'icons/feather', px + 230, py + 46, { h: 38 }); text(ctx, String(silver), px + 258, py + 28, { size: 28, color: '#e8eef8', sw: 5, align: 'left' });
  }
  // ---- 1 fortune sticks
  drFortune(ctx, A, F) {
    const R = RARITY[A.best.k], t = A.t;
    glow(ctx, F.x, F.y, 260 + Math.sin(t * 9) * 20, R.col, 0.25 + 0.2 * (t / 1.6));
    if (t > 1.6) {
      const k = easeOutCubic(clamp((t - 1.6) / 0.5, 0, 1)), sy = F.y - 60 - k * 300;
      rays(ctx, F.x, sy, R.col, 0.35 * k, t);
      glow(ctx, F.x, sy, 200, R.col, 0.7 * k);
      ctx.save(); ctx.translate(F.x, sy); ctx.rotate(Math.sin(t * 6) * 0.08);
      ctx.fillStyle = '#e8c070'; ctx.strokeStyle = '#6a3a10'; ctx.lineWidth = 4; roundRect(ctx, -12, -20, 24, 300, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = R.col; roundRect(ctx, -14, -26, 28, 62, 12); ctx.fill(); ctx.stroke();
      ctx.restore();
      if (!A.fx.b1 && k >= 1) { A.fx.b1 = 1; this.burst(F.x, sy, R.col, A.best.k === 'SSR' ? 90 : 40); }
      text(ctx, A.best.k === 'SSR' ? 'มหามงคล!' : A.best.k === 'SS' ? 'มงคล!' : 'ได้ไม้แล้ว', W / 2, 150, { size: 64, color: R.col2, stroke: '#3a1404', sw: 9, alpha: k });
    }
    flash(ctx, (A.t - 2.55) * 3, '#fffbe8');
  }
  // ---- 2 imperial edict
  drEdict(ctx, A, F) {
    const R = RARITY[A.best.k], t = A.t, open = easeOutCubic(clamp((t - 0.3) / 1.3, 0, 1)), half = 50 + open * 430, y0 = F.y - 150, hh = 300;
    glow(ctx, F.x, F.y, 600, '#ffe08a', 0.3);
    ctx.save();
    const g = ctx.createLinearGradient(0, y0, 0, y0 + hh); g.addColorStop(0, '#fff2b0'); g.addColorStop(1, '#f0c850');
    ctx.fillStyle = g; ctx.fillRect(F.x - half, y0, half * 2, hh); ctx.strokeStyle = '#b07a18'; ctx.lineWidth = 6; ctx.strokeRect(F.x - half, y0, half * 2, hh);
    ctx.strokeStyle = 'rgba(176,122,24,0.5)'; ctx.lineWidth = 3; ctx.strokeRect(F.x - half + 16, y0 + 16, half * 2 - 32, hh - 32);
    for (const s of [-1, 1]) {
      const x = F.x + s * half; const rg = ctx.createLinearGradient(x - 28, 0, x + 28, 0); rg.addColorStop(0, '#5a2a10'); rg.addColorStop(0.5, '#b0602a'); rg.addColorStop(1, '#5a2a10');
      ctx.fillStyle = rg; roundRect(ctx, x - 28, y0 - 26, 56, hh + 52, 22); ctx.fill();
      ctx.fillStyle = '#ffd86a'; ctx.fillRect(x - 32, y0 - 34, 64, 20); ctx.fillRect(x - 32, y0 + hh + 14, 64, 20);
    }
    if (open > 0.7) {
      const a = clamp((open - 0.7) * 3.3, 0, 1);
      text(ctx, '奉天承運 皇帝詔曰', F.x, y0 + 80, { size: 46, color: '#8a2a10', stroke: '#fff6d0', sw: 4, alpha: a });
      text(ctx, 'ขุนพลผู้กล้า จงเข้าร่วมทัพ!', F.x - 70, y0 + 160, { size: 46, font: 'body', weight: 900, color: '#5a1a08', stroke: '#fff6d0', sw: 4, alpha: a });
    }
    if (t > 1.8) {
      const k = easeOutCubic(clamp((t - 1.8) / 0.3, 0, 1)), sx = F.x + half - 110, sy = y0 + hh - 70, sc = 3 - k * 2;
      ctx.translate(sx, sy); ctx.scale(sc, sc); ctx.globalAlpha = k;
      glow(ctx, 0, 0, 110, R.col, 0.7);
      ctx.fillStyle = A.best.k === 'SSR' ? '#c040a0' : A.best.k === 'SS' ? '#d8a020' : '#b8281a'; roundRect(ctx, -56, -56, 112, 112, 12); ctx.fill();
      ctx.strokeStyle = '#fff4c0'; ctx.lineWidth = 5; ctx.strokeRect(-40, -40, 80, 80);
      text(ctx, A.best.k, 0, 2, { size: 40, color: '#fff8e0', stroke: '#3a1404', sw: 5 });
      if (!A.fx.b2 && k >= 1) { A.fx.b2 = 1; this.burst(sx, sy, R.col, 60); }
    }
    ctx.restore();
    if (t > 2.1) rays(ctx, F.x, F.y, R.col, 0.25, t);
    flash(ctx, (A.t - 2.6) * 3, '#fffbe8');
  }
  // ---- 3 city gate
  drGate(ctx, A, F) {
    const R = RARITY[A.best.k], t = A.t;
    if (t < 1.0) {   // light leaks through the seam of the shut gate
      const k = t / 1.0;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(F.x - 30, 0, F.x + 30, 0); g.addColorStop(0, rgbaHex(R.col, 0)); g.addColorStop(0.5, rgbaHex(R.col2, 0.9 * k)); g.addColorStop(1, rgbaHex(R.col, 0));
      ctx.fillStyle = g; ctx.fillRect(F.x - 30, F.y - 260, 60, 480); ctx.restore();
      glow(ctx, F.x, F.y, 200 + k * 120, R.col, 0.4 * k);
    } else {
      const k = clamp((t - 1.0) / 1.6, 0, 1);
      rays(ctx, F.x, F.y, R.col, 0.4 * (1 - k * 0.3), t, 18, 1300);
      glow(ctx, F.x, F.y, 520, R.col, 0.6);
      if (!A.fx.b3) { A.fx.b3 = 1; this.burst(F.x, F.y, R.col, 70, 700); }
      const hk = easeOutCubic(clamp((t - 1.2) / 1.3, 0, 1));
      this.bestArt(ctx, A, F.x, F.y + 230 + hk * 40, 300 + hk * 140, clamp(hk * 2, 0, 1), 0.92 - clamp((t - 2.3) * 2, 0, 0.9));
      flash(ctx, 1 - (t - 1.0) * 4, '#ffffff');
    }
    flash(ctx, (A.t - 2.65) * 3, '#fffbe8');
  }
  // ---- 4 star cauldron
  drStar(ctx, A, F) {
    const R = RARITY[A.best.k], t = A.t, f = clamp((t - 0.4) / 1.2, 0, 1), e = f * f;
    const sx = W + 80, sy = -120, mx = sx + (F.x - sx) * e, my = sy + (F.y - 60 - sy) * e;
    if (t > 0.4 && f < 1) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const g = ctx.createLinearGradient(mx, my, mx + 420, my - 300); g.addColorStop(0, rgbaHex(R.col2, 1)); g.addColorStop(0.3, rgbaHex(R.col, 0.8)); g.addColorStop(1, rgbaHex(R.col, 0));
      ctx.strokeStyle = g; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 420, my - 300); ctx.stroke(); ctx.restore();
      glow(ctx, mx, my, 120, R.col2, 0.95);
    }
    if (f >= 1) {
      if (!A.fx.b4) { A.fx.b4 = 1; this.burst(F.x, F.y - 80, R.col, A.best.k === 'SSR' ? 130 : 60, 760); }
      const k = clamp((t - 1.6) / 1.0, 0, 1);
      rays(ctx, F.x, F.y - 100, R.col, 0.35, t);
      glow(ctx, F.x, F.y - 120, 460, R.col, 0.7);
      this.bestArt(ctx, A, F.x, F.y - 60 - k * 60, 380, k, 0.9 - clamp((t - 2.2) * 2, 0, 0.9));
      flash(ctx, 1 - (t - 1.6) * 5, '#ffffff');
    }
    flash(ctx, (A.t - 2.65) * 3, '#fffbe8');
  }
  // ---- 5 general tablets
  // ---- 5 general tablets (redone 2026-10-30: "ทำอนิเมชั่นใหม่ ให้มีแสงมี vfx สวยกว่านี้"):
  //   0.0 the hall dims, light shafts fall on the table, the tablets drop in (gold dust rings where they land)
  //   0.6 a shine sweeps across the tablets, motes drift up
  //   then each tablet lifts and spins over: a flash ring, a pillar of light in its tier colour and a burst of sparks;
  //   an SSR first trembles with rainbow light while sparks rush into it, then a rainbow pillar, a double shockwave and a shake
  flipAt(r, i) { let s = 1.25 + i * 0.26; for (let j = 0; j <= i; j++) if (this.A.res[j].k === 'SSR') s += 0.9; return s; }
  tabletPos(i, n) { if (this.misaV) return MISA4_CARDS(i, n); return n === 1 ? { x: 1090, y: 560, w: 380, h: 570 } : { x: 700 + (i % 5) * 200, y: 400 + Math.floor(i / 5) * 336, w: 190, h: 285 }; }   // left of Misa (2026-10-31; was x 770 + i * 235, 220 x 330)   // bigger (user 2026-10-30), right of the rate-up card   // on the red table of bg5
  drTablets(ctx, A) {
    const t = A.t, cx = 1240, cy = 590;   // the table area right of the rate-up card
    // dim + spotlight on the table
    ctx.fillStyle = `rgba(12,4,16,${0.45 * clamp(t * 2, 0, 1)})`; ctx.fillRect(0, 0, W, H);
    glow(ctx, cx, cy, 760, '#ffd27a', 0.28 * clamp(t * 2, 0, 1));
    // light shafts from above
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 6; k++) {
      const x = cx - 520 + k * 210 + Math.sin(t * 0.7 + k) * 30, a = 0.1 * clamp(t * 1.5, 0, 1) * (0.6 + 0.4 * Math.sin(t * 1.3 + k * 1.7));
      const g = ctx.createLinearGradient(0, -50, 0, 900); g.addColorStop(0, rgbaHex('#fff0c0', a)); g.addColorStop(1, rgbaHex('#fff0c0', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 30, -50); ctx.lineTo(x + 30, -50); ctx.lineTo(x + 150, 900); ctx.lineTo(x - 90, 900); ctx.fill();
    }
    ctx.restore();
    if (Math.random() < 0.5) this.parts.push({ x: cx + (Math.random() - 0.5) * 1000, y: 900, vx: (Math.random() - 0.5) * 30, vy: -60 - Math.random() * 80, g: 0, l: 1, fade: 0.45, c: '#ffe08a', sz: 2 + Math.random() * 2 });   // drifting motes
    // the shine sweep
    const sw = (t - 0.6) / 0.7;
    A.res.forEach((r, i) => {
      const P = this.tabletPos(i, A.n), R = RARITY[r.k], at = this.flipAt(r, i), ft = clamp((t - at) / 0.34, 0, 1);
      const dropK = clamp((t - i * 0.05) / 0.42, 0, 1), drop = easeOutBack(dropK);
      if (dropK >= 1 && !A.fx['l' + i]) { A.fx['l' + i] = 1; this.fxRing(P.x, P.y + P.h / 2, '#ffd27a', P.w * 0.9, 6); this.sparks(P.x, P.y + P.h / 2, '#ffd27a', 8, 220, { g: 300, core: false, fade: 1.8, spread: P.w * 0.45 }); }
      const pre = r.k === 'SSR' && t > at - 0.9 && ft <= 0;
      if (pre) {   // SSR build-up: rainbow glow, trembling, sparks rushing in
        const pk = clamp((t - (at - 0.9)) / 0.9, 0, 1);
        ctx.fillStyle = `rgba(6,2,10,${0.35 * pk})`; ctx.fillRect(0, 0, W, H);
        glow(ctx, P.x, P.y, P.w * (1.4 + pk), ['#ff5a8a', '#ffc83a', '#3ad8ff', '#b06aff'][Math.floor(t * 8) % 4], 0.5 + pk * 0.3);
        if (Math.random() < 0.9) { const a = Math.random() * TAU, d = 260 + Math.random() * 200; this.parts.push({ x: P.x + Math.cos(a) * d, y: P.y + Math.sin(a) * d, tx: P.x, ty: P.y, l: 0.9, fade: 1.6, c: ['#ff5a8a', '#ffc83a', '#7aff8a', '#3ad8ff', '#b06aff'][Math.floor(Math.random() * 5)], sz: 3 }); }
      }
      if (ft > 0.5 && !A.fx['t' + i]) {   // the flip moment
        A.fx['t' + i] = 1;
        const ssr = r.k === 'SSR', ss = r.k === 'SS';
        this.fxRing(P.x, P.y + P.h * 0.3, R.col, P.w * (ssr ? 2.6 : ss ? 1.8 : 1.3), ssr ? 16 : 10);
        if (ssr) { this.fxRing(P.x, P.y + P.h * 0.3, '#ffffff', P.w * 3.6, 8); this.shakeT = 0.45; }
        this.fxBeam(P.x, P.y + P.h / 2, R.col, P.w * (ssr ? 1.3 : 0.9), ssr);
        this.sparks(P.x, P.y, R.col, ssr ? 90 : ss ? 40 : 16, ssr ? 760 : 460, { spread: P.w * 0.5, fade: 1.2 });
        if (ssr) this.sparks(P.x, P.y, '#ffffff', 30, 900, { g: 120, sz: 2, spread: P.w * 0.6, fade: 1.3 });
      }
      const lift = ft > 0 ? -Math.sin(Math.min(1, ft) * Math.PI) * 30 : 0;
      ctx.save();
      ctx.translate(P.x + (pre ? Math.sin(t * 70) * 5 : 0), P.y - (1 - drop) * 320 + lift);
      ctx.globalAlpha = clamp(dropK * 3, 0, 1);
      if (ft >= 0.5) glow(ctx, 0, 0, P.w * (0.9 + 0.1 * Math.sin(t * 5 + i)), R.col, r.k === 'A' ? 0.3 : 0.55);   // the aura of a turned card
      if (ft <= 0) this.tabletBack(ctx, P.w, P.h);
      else if (ft < 0.5) { ctx.scale(1 - ft * 2, 1); this.tabletBack(ctx, P.w, P.h); }
      else { ctx.scale((ft - 0.5) * 2, 1); this.card(ctx, 0, 0, P.w, P.h, r); }
      // the shine band across a face-down tablet
      if (ft <= 0 && sw > -0.2 && sw < 1.4) {
        const bx = (sw * 1400 - 700) - (P.x - cx);
        ctx.save(); roundRect(ctx, -P.w / 2, -P.h / 2, P.w, P.h, 14); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(bx - 60, -P.h / 2, bx + 60, P.h / 2); g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(0.5, 'rgba(255,240,200,0.55)'); g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = g; ctx.fillRect(-P.w / 2, -P.h / 2, P.w, P.h); ctx.restore();
      }
      ctx.restore();
    });
  }
  /** The breeze: faint wind streaks and sakura petals drifting across the plate. */
  drBreeze(ctx, t) {
    ctx.save();
    for (const s of this.streaks) {
      const a = 0.16 * Math.sin(Math.min(1, s.l / 1.2) * Math.PI / 2);
      const g = ctx.createLinearGradient(s.x - s.len, 0, s.x, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, rgbaHex('#ffffff', a));
      ctx.strokeStyle = g; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath();
      for (let k = 0; k <= 12; k++) { const x = s.x - s.len + (s.len * k) / 12, y = s.y + Math.sin(x * 0.012 + t * 2 + s.ph) * 10; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
    for (const q of this.petals) {
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.sin(q.rot * 1.7)));   // the petal tumbles
      ctx.globalAlpha = q.a; ctx.fillStyle = q.c;
      ctx.beginPath(); ctx.ellipse(0, 0, q.s, q.s * 0.62, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(-q.s * 0.25, -q.s * 0.15, q.s * 0.35, q.s * 0.2, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  /** Pillars of light behind the turned tablets (drawn before them). */
  drBeams(ctx) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const b of this.beams) {
      const a = b.l, w = b.w * (0.6 + 0.4 * a), g = ctx.createLinearGradient(b.x - w, 0, b.x + w, 0);
      const c = b.rainbow ? ['#ff5a8a', '#ffc83a', '#3ad8ff', '#b06aff'][Math.floor(this.t * 10) % 4] : b.c;
      g.addColorStop(0, rgbaHex(c, 0)); g.addColorStop(0.5, rgbaHex(c, 0.95 * a)); g.addColorStop(1, rgbaHex(c, 0));
      ctx.fillStyle = g; ctx.fillRect(b.x - w, -20, w * 2, b.y + 20);
      const g2 = ctx.createLinearGradient(b.x - w * 0.25, 0, b.x + w * 0.25, 0); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.5, rgbaHex('#ffffff', 0.8 * a)); g2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g2; ctx.fillRect(b.x - w * 0.25, -20, w * 0.5, b.y + 20);
    }
    ctx.restore();
  }
  tabletBack(ctx, w, h) {
    if (assets.has('ui/gacha/tablet')) { drawSprite(ctx, 'ui/gacha/tablet', 0, h / 2, { h }); return; }
    roundRect(ctx, -w / 2, -h / 2, w, h, 14); ctx.fillStyle = '#7a3a18'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    text(ctx, '將', 0, 0, { size: w * 0.45, color: '#ffd86a', sw: 4 });
  }
  // ---- result cards
  /** Behind an SS / SSR card: turning light rays (gold / rainbow), a breathing halo ring and sparks rising past it. */
  cardAura(ctx, w, h, k, T, seed) {
    const ssr = k === 'SSR', n = ssr ? 18 : 12, len = w * (ssr ? 1.35 : 1.05), RB = ['#ff5a8a', '#ffc83a', '#7aff8a', '#3ad8ff', '#b06aff'];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.save(); ctx.rotate(T * (ssr ? 0.5 : 0.3) + seed);
    for (let i = 0; i < n; i++) {
      ctx.rotate(TAU / n);
      const c = ssr ? RB[(i + Math.floor(T * 3)) % 5] : '#ffd86a', a = (ssr ? 0.32 : 0.22) * (0.6 + 0.4 * Math.sin(T * 4 + i));
      const g = ctx.createLinearGradient(0, 0, len, 0); g.addColorStop(0, rgbaHex(c, a)); g.addColorStop(1, rgbaHex(c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, -len * 0.08); ctx.lineTo(len, len * 0.08); ctx.fill();
    }
    ctx.restore();
    // halo rings
    const pr = 0.5 + 0.5 * Math.sin(T * 2.5 + seed);
    ctx.lineWidth = w * 0.012; ctx.strokeStyle = rgbaHex(ssr ? RB[Math.floor(T * 4) % 5] : '#ffe08a', 0.18 + 0.14 * pr);   /* softer halo */
    ctx.beginPath(); ctx.ellipse(0, 0, w * (0.72 + 0.06 * pr), h * (0.62 + 0.05 * pr), 0, 0, TAU); ctx.stroke();
    if (ssr) { ctx.lineWidth = w * 0.008; ctx.strokeStyle = rgbaHex(RB[(Math.floor(T * 4) + 2) % 5], 0.2); ctx.beginPath(); ctx.ellipse(0, 0, w * (0.82 - 0.05 * pr), h * (0.7 - 0.04 * pr), 0, 0, TAU); ctx.stroke(); }
    // rising sparks / feathers (deterministic, so the card can be drawn anywhere)
    const m = ssr ? 22 : 12;
    for (let i = 0; i < m; i++) {
      const rnd = Math.abs(Math.sin(i * 12.9898 + seed * 78.233)) % 1, ph = (T * (0.35 + rnd * 0.3) + i / m) % 1;
      const x = (rnd - 0.5) * w * 1.25 + Math.sin(T * 2 + i) * w * 0.05, y = h * 0.6 - ph * h * 1.3, a = Math.sin(ph * Math.PI);
      const c = ssr ? RB[i % 5] : (i % 3 ? '#ffd86a' : '#ff8a3a'), s = w * (0.012 + rnd * 0.018);
      glow(ctx, x, y, s * 5, c, 0.45 * a); ctx.fillStyle = rgbaHex('#ffffff', 0.8 * a); ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  /** Over an SS / SSR frame: a glowing rim tracer, more stars, and (SSR) a rainbow shimmer on the frame + a lens flare. */
  cardRimFx(ctx, w, h, k, T, seed) {
    const ssr = k === 'SSR', RB = ['#ff5a8a', '#ffc83a', '#7aff8a', '#3ad8ff', '#b06aff'];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // tracer lights running around the rim
    const nT = ssr ? 3 : 2;
    for (let j = 0; j < nT; j++) for (let q = 0; q < 10; q++) {
      const u = (T * (ssr ? 0.32 : 0.24) + j / nT - q * 0.006 + seed) % 1, pp = rimPoint((u + 1) % 1, w * 0.47, h * 0.47), a = (1 - q / 10) * 0.8;
      glow(ctx, pp.x, pp.y, w * 0.06 * (1 - q / 14), ssr ? RB[(j * 2 + q) % 5] : '#fff0a0', a);
    }
    // a breathing edge glow
    const pr = 0.5 + 0.5 * Math.sin(T * 3.2 + seed);
    roundRect(ctx, -w / 2 + w * 0.02, -h / 2 + h * 0.02, w * 0.96, h * 0.96, w * 0.07); ctx.lineWidth = w * 0.025;
    ctx.strokeStyle = ssr ? tierStroke(ctx, 'SSR', w, h, T) : rgbaHex('#ffe08a', 0.4 + 0.3 * pr); ctx.globalAlpha = ssr ? 0.35 + 0.3 * pr : 1; ctx.stroke(); ctx.globalAlpha = 1;
    if (ssr) {
      for (let i = 0; i < 4; i++) { const u = (T * 0.12 + i / 4 + seed + 0.125) % 1, pp = rimPoint(u, w * 0.5, h * 0.5); star4(ctx, pp.x, pp.y, w * 0.06 * (0.6 + 0.4 * Math.sin(T * 7 + i)), RB[i]); }
      const f = Math.max(0, Math.sin(T * 1.3 + seed)) ** 6;   // a lens flare flashes on the top-right corner now and then
      if (f > 0.02) { star4(ctx, w * 0.4, -h * 0.42, w * 0.22 * f, '#ffffff'); glow(ctx, w * 0.4, -h * 0.42, w * 0.35 * f, '#ffe0ff', 0.6 * f); }
    }
    ctx.restore();
  }
  // ---- result cards (redone 2026-10-30: "ออกแบบกรอบการ์ดใหม่ ให้สวยขึ้น ให้เอฟเฟกมากกว่านี้"): painted tier frames
  //   (ui/gacha/frame_ssr|ss|a, FRAME_IN = the open window) over a lit window: tier-coloured backdrop, turning light rays,
  //   SSR holo foil; on top a light sweep every few seconds, a breathing outer glow, SSR stars orbiting the frame, SS corner twinkles
  card(ctx, x, y, w, h, r) {
    const R = RARITY[r.k], T = this.t, art = FRAME_ART[r.k], has = assets.has(art), F = FRAME_IN;
    const ssr = r.k === 'SSR', ix = -w / 2 + F.x * w, iy = -h / 2 + F.y * h, iw = F.w * w, ih = F.h * h, seed = (r.id || r.k).length * 1.7 + w;
    ctx.save(); ctx.translate(x, y);
    if (ssr || r.k === 'SS') this.cardAura(ctx, w, h, r.k, T, seed);   // user 2026-10-30: "ss ให้มีเอฟเฟกอลังกว่านี้ ส่วน ssr ยิ่งอลังกว่า"
    glow(ctx, 0, 0, w * (0.95 + 0.06 * Math.sin(T * 3 + seed)), R.col, ssr ? 0.7 : r.k === 'SS' ? 0.5 : 0.35);
    // the window
    ctx.save(); roundRect(ctx, ix, iy, iw, ih, w * 0.05); ctx.clip();
    const bg = ctx.createRadialGradient(0, iy + ih * 0.45, 4, 0, iy + ih * 0.45, ih * 0.75); bg.addColorStop(0, ssr ? '#5a2a6a' : r.k === 'SS' ? '#6a4a14' : '#5a1810'); bg.addColorStop(1, '#120608');
    ctx.fillStyle = bg; ctx.fillRect(ix, iy, iw, ih);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(0, iy + ih * 0.42); ctx.rotate(T * 0.35 + seed);
    for (let k = 0; k < 12; k++) { ctx.rotate(TAU / 12); ctx.fillStyle = rgbaHex(R.col, 0.12); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ih, -ih * 0.09); ctx.lineTo(ih, ih * 0.09); ctx.fill(); }
    ctx.restore();
    if (ssr) {   // holo foil: a rainbow band drifting over the window
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; const o = (T * 0.25 + seed) % 1;
      const hg = ctx.createLinearGradient(ix - iw + o * iw * 3, iy, ix + o * iw * 3, iy + ih);
      ['#ff5a8a', '#ffc83a', '#7aff8a', '#3ad8ff', '#b06aff'].forEach((c, i) => hg.addColorStop(i / 4, rgbaHex(c, 0.14)));
      ctx.fillStyle = hg; ctx.fillRect(ix, iy, iw, ih); ctx.restore();
    }
    if (r.kind === 'ticket') this.ticket(ctx, r.k, 0, iy + ih * 0.46, iw * 0.92);
    else drawSprite(ctx, 'heroes/' + r.id + '_0', 0, iy + ih * 0.97, { h: heroH(r.id, ih * 0.86) });
    ctx.restore();
    // the frame
    if (has) drawSprite(ctx, art, 0, h / 2, { w, h, raw: true });
    else { roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.08); ctx.lineWidth = Math.max(4, w * 0.035); ctx.strokeStyle = tierStroke(ctx, r.k, w, h, T); ctx.stroke(); text(ctx, R.name, -w / 2 + w * 0.16, -h / 2 + h * 0.08, { size: w * 0.16, color: R.col, stroke: '#1a0804', sw: 5 }); }
    if (ssr || r.k === 'SS') this.cardRimFx(ctx, w, h, r.k, T, seed);
    // light sweep over the whole card every ~3 s
    const sw = ((T * 0.33 + seed * 0.13) % 1) * 2.4 - 0.7;
    if (sw > -0.3 && sw < 1.3) {
      ctx.save(); roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.08); ctx.clip(); ctx.globalCompositeOperation = 'lighter';
      const bx = -w / 2 + sw * w * 1.6 - w * 0.3, g = ctx.createLinearGradient(bx - w * 0.25, -h / 2, bx + w * 0.25, h / 2);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,250,230,0.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore();
    }
    // sparkles
    if (ssr) for (let k = 0; k < 4; k++) { const u = (T * 0.18 + k / 4 + seed) % 1, pp = rimPoint(u, w * 0.5, h * 0.5); star4(ctx, pp.x, pp.y, w * 0.07 * (0.7 + 0.3 * Math.sin(T * 6 + k)), ['#ffffff', '#ffe0ff', '#c0f0ff', '#fff0b0'][k]); }
    if (r.k === 'SS') for (const [cx, cy, k] of [[-w * 0.42, -h * 0.44, 0], [w * 0.42, -h * 0.44, 1], [-w * 0.42, h * 0.3, 2], [w * 0.42, h * 0.3, 3]]) { const a = Math.max(0, Math.sin(T * 2.4 + k * 1.6 + seed)); if (a > 0.05) star4(ctx, cx, cy, w * 0.08 * a, '#fff4c0'); }
    // name on the plate
    text(ctx, r.kind === 'ticket' ? 'ตั๋วแลกขุนพล' : thName(r.id), 0, -h / 2 + F.plate * h, { size: w * 0.115, font: 'body', weight: 900, color: R.col2, stroke: '#1a0804', sw: Math.max(3, w * 0.025), maxWidth: w * 0.78 });
    if (r.isNew) text(ctx, 'NEW', w / 2 - w * 0.2, -h / 2 + h * 0.07, { size: w * 0.12, color: '#ff6a5a', stroke: '#fff', sw: 4 });
    else if (r.copy) text(ctx, 'x' + r.count, w / 2 - w * 0.2, -h / 2 + h * 0.07, { size: w * 0.11, color: '#ffe08a', stroke: '#1a0804', sw: 4 });
    else if (r.silver) text(ctx, '+' + r.silver, w / 2 - w * 0.2, -h / 2 + h * 0.07, { size: w * 0.11, color: '#e8eef8', stroke: '#1a0804', sw: 4 });
    ctx.restore();
  }
  /** A ticket of tier k centred at (x, y), width w (painted art, else drawn). */
  ticket(ctx, k, x, y, w) {
    const R = RARITY[k], id = TICKET_ART[k];
    if (assets.has(id)) { const img = assets.img(id), h = w * img.height / img.width; glow(ctx, x, y, w * 0.7, R.col, 0.35); drawSprite(ctx, id, x, y + h / 2, { h }); return; }
    const h = w * 0.5; ctx.save(); ctx.translate(x, y);
    roundRect(ctx, -w / 2, -h / 2, w, h, h * 0.18); ctx.fillStyle = tierStroke(ctx, k, w, h, this.t); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff4c0'; ctx.stroke();
    text(ctx, k, 0, 2, { size: h * 0.55, color: '#fff', stroke: '#3a1404', sw: 6 }); ctx.restore();
  }
  /** The general (dark silhouette fading in) of the best tier for the gate / star shows - or its ticket when only tickets came. */
  bestArt(ctx, A, x, yBottom, h, alpha, tintA) {
    if (A.bestHero) { drawSprite(ctx, 'heroes/' + A.bestHero.id + '_0', x, yBottom, { h: heroH(A.bestHero.id, h), alpha, tint: '#0a0614', tintAlpha: tintA }); return; }
    ctx.save(); ctx.globalAlpha = alpha; this.ticket(ctx, A.best.k, x, yBottom - h * 0.45, h * 0.9); ctx.restore();
  }
  // ---- EXCHANGE PAGE (user 2026-10-31: "ออกแบบหน้าแลกตัวละครใหม่ให้เท่ๆ ซ้ายเป็นรูปตัวละครยืน ขวาเป็นการแลก"):
  //   left  = the picked general standing big on a lit dais: tier rays + glow (SSR rainbow / SS gold / A red), tier seal, name,
  //           job, owned copies ("มีแล้ว x2" / "ขุนพลใหม่")
  //   right = tier tabs (ticket art, tickets held, cost 2 / 3 / 4), a paged 7 x 3 grid of that tier's generals (owned badge),
  //           the ticket meter + a big แลก button (greyed with the reason when short) -> confirm -> the reveal card -> back here
  openExchange(direct = false) {
    const E = this.ex; this.phase = 'exch'; E.confirm = false; E.t = 0; if (direct) E.direct = true;
    if (!E.sel || !(gachaPool()[E.tier] || []).includes(E.sel)) {   // first open: a tier the tickets can pay for (else SSR)
      const st = this.p ? gachaState(this.p) : { tickets: {} };
      this.exTier(TIERS.find((k) => (st.tickets[k] || 0) >= TICKET_COST[k]) || E.tier, true);
    }
    this.game.audio.sfx('ui_card');
  }
  /** Switch the exchange tier; the first general of it is picked. */
  exTier(k, quiet = false) {
    const E = this.ex, L = gachaPool()[k] || [];
    E.tier = k; E.page = 0; E.sel = L[0] || null; E.pick = this.t;
    if (!quiet) this.game.audio.sfx('ui_move');
  }
  exSelect(id) {
    const E = this.ex, L = gachaPool()[E.tier] || [], i = L.indexOf(id);
    if (i < 0) return;
    if (E.sel !== id) { E.sel = id; E.pick = this.t; this.game.audio.sfx('ui_card', { vol: 0.5 }); }
    E.page = Math.floor(i / XPER);
  }
  exCan() { const E = this.ex, st = this.p ? gachaState(this.p) : { tickets: {} }; return !!E.sel && (st.tickets[E.tier] || 0) >= TICKET_COST[E.tier]; }
  /** Trade the tickets now (after the confirm step) and play the reveal card over the page. */
  async doExchange() {
    const g = this.game, E = this.ex;
    E.confirm = false;
    const r = cloudOn() ? await (await import('../game/gacha_net.js')).exchangeOnServer(g, this.p, E.tier, E.sel) : gachaExchange(g, this.p, E.tier, E.sel);
    if (!r.ok) { g.audio.sfx('ui_back'); this.say(r.msg, '#ff9a8a'); return r; }
    const res = [{ kind: 'hero', k: E.tier, id: E.sel, isNew: !r.copy, copy: r.copy, count: r.count }];
    this.A = { t: 0, res, best: res[0], bestHero: res[0], n: 1, silver: 0, fx: {}, rt: 0, exch: true }; this.phase = 'reveal';
    this.parts = []; this.sparks(W / 2, H / 2, RARITY[E.tier].col, E.tier === 'SSR' ? 120 : 60, 820, { spread: 120, fade: 1 }); this.fxRing(W / 2, H / 2 + 120, RARITY[E.tier].col, 620, 14);
    if (E.tier === 'SSR') this.shakeT = 0.4;
    g.audio.sfx('level_up', { vol: 0.7 }); g.audio.sfx('blessing', { vol: 0.5 });
    this.misaSay(pickL(MISA_SAY.exch), 3.5);
    return r;
  }
  exBack() {
    const g = this.game;
    if (this.ex.confirm) { this.ex.confirm = false; g.audio.sfx('ui_back'); return; }
    if (this.ex.direct) { this.leave(); return; }   // opened straight from MyBook: back = MyBook
    this.phase = 'idle'; g.audio.sfx('ui_back');
  }
  updExchange(p, m) {
    const g = this.game, E = this.ex, L = gachaPool()[E.tier] || [], pages = Math.max(1, Math.ceil(L.length / XPER));
    if (m.back || (p.click && p.in(BACK))) { this.exBack(); return; }
    if (E.confirm) {
      if ((p.click && p.in(XCF_YES)) || m.confirm) { this.doExchange(); return; }
      if (p.click && (p.in(XCF_NO) || !p.in(XCF))) { E.confirm = false; g.audio.sfx('ui_back'); }
      return;
    }
    // keyboard / pad: arrows move in the grid, Q / E (or 1-3) switch tier, Enter = แลก
    const i = Math.max(0, L.indexOf(E.sel));
    const mv = m.left ? -1 : m.right ? 1 : m.up ? -XCOLS : m.down ? XCOLS : 0;
    if (mv && L[i + mv]) this.exSelect(L[i + mv]);   // stays put at the ends (no jump to the first / last general)
    for (let k = 0; k < 3; k++) if (input.pressedKey('Digit' + (k + 1)) && E.tier !== TIERS[k]) this.exTier(TIERS[k]);
    if (input.pressedKey('KeyQ') || input.pressedKey('KeyE')) this.exTier(TIERS[(TIERS.indexOf(E.tier) + (input.pressedKey('KeyQ') ? 2 : 1)) % 3]);
    if (m.confirm) { this.exGo(); return; }
    if (!p.click) return;
    for (let k = 0; k < 3; k++) if (p.in(xTab(k))) { if (E.tier !== TIERS[k]) this.exTier(TIERS[k]); return; }
    if (pages > 1 && p.in(XPREV)) { E.page = (E.page + pages - 1) % pages; g.audio.sfx('ui_move'); return; }
    if (pages > 1 && p.in(XNEXT)) { E.page = (E.page + 1) % pages; g.audio.sfx('ui_move'); return; }
    for (let j = 0; j < XPER; j++) { const id = L[E.page * XPER + j]; if (id && p.in(xCell(j))) { this.exSelect(id); return; } }
    if (p.in(XGO)) this.exGo();
  }
  /** แลก: the confirm step when the tickets are there, else the reason. */
  exGo() {
    const g = this.game;
    if (this.exCan()) { this.ex.confirm = true; g.audio.sfx('ui_card'); return true; }
    g.audio.sfx('ui_back'); this.say(this.exReason(), '#ff9a8a'); return false;
  }
  exReason() {
    const E = this.ex, st = this.p ? gachaState(this.p) : { tickets: {} }, have = st.tickets[E.tier] || 0, need = TICKET_COST[E.tier];
    if (!E.sel) return 'เลือกขุนพลก่อน';
    return have >= need ? '' : `ตั๋ว ${E.tier} ไม่พอ · มี ${have} ใบ ขาดอีก ${need - have} ใบ`;
  }
  /** A lacquered red panel with a double gold rim (the exchange page boxes). */
  lacquer(ctx, r, rad = 26, top = '#4a1410', bot = '#1e0806') {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, r.x + 6, r.y + 10, r.w, r.h, rad); ctx.fill();
    roundRect(ctx, r.x, r.y, r.w, r.h, rad); const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, top); g.addColorStop(1, bot); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    roundRect(ctx, r.x + 10, r.y + 10, r.w - 20, r.h - 20, rad - 8); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,216,106,0.45)'; ctx.stroke();
    for (const [cx, cy] of [[r.x + 10, r.y + 10], [r.x + r.w - 10, r.y + 10], [r.x + 10, r.y + r.h - 10], [r.x + r.w - 10, r.y + r.h - 10]]) {   // gold corner studs
      ctx.fillStyle = '#ffd86a'; ctx.beginPath(); ctx.arc(cx, cy, 7, 0, TAU); ctx.fill(); ctx.fillStyle = '#8a5a14'; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  /** Tier seal: a lacquered diamond with the tier letters (SSR rainbow / SS gold / A red). */
  tierSeal(ctx, k, x, y, s, t) {
    const R = RARITY[k];
    ctx.save(); ctx.translate(x, y);
    glow(ctx, 0, 0, s * 1.3, R.col, 0.45 + 0.15 * Math.sin(t * 3));
    ctx.rotate(Math.PI / 4); roundRect(ctx, -s / 2, -s / 2, s, s, s * 0.14);
    const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2); g.addColorStop(0, '#5a1408'); g.addColorStop(1, '#240604'); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = s * 0.08; ctx.strokeStyle = tierStroke(ctx, k, s, s, t); ctx.stroke();
    ctx.rotate(-Math.PI / 4);
    text(ctx, k, 0, 2, Object.assign({ size: s * (k.length > 2 ? 0.38 : k.length > 1 ? 0.46 : 0.6), weight: 900, stroke: '#1a0804', sw: 5 }, R.rainbow ? { color: '#fff', gradient: ['#ffb0f0', '#8ae0ff'] } : { color: R.col2, gradient: ['#fff8e0', R.col] }));
    ctx.restore();
  }
  drExchange(ctx, t) {
    const E = this.ex, st = this.p ? gachaState(this.p) : { tickets: {} }, pp = this.ptr, L = gachaPool()[E.tier] || [], R = RARITY[E.tier];
    const pages = Math.max(1, Math.ceil(L.length / XPER)), live = this.phase === 'exch' && !E.confirm;
    if (E.page >= pages) E.page = pages - 1;
    // the hall dims into a red-lacquer room
    ctx.fillStyle = 'rgba(14,4,6,0.74)'; ctx.fillRect(0, 0, W, H);
    { const v = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 1100); v.addColorStop(0, 'rgba(120,20,10,0.18)'); v.addColorStop(1, 'rgba(0,0,0,0.6)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }
    // title plaque
    { const cx = 1050, cy = 52;
      glow(ctx, cx, cy, 320, '#ffc83a', 0.2);
      roundRect(ctx, cx - 250, cy - 34, 500, 68, 34); const pg = ctx.createLinearGradient(0, cy - 34, 0, cy + 34); pg.addColorStop(0, '#a82a16'); pg.addColorStop(1, '#5a0e08'); ctx.fillStyle = pg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
      text(ctx, 'แลกขุนพล', cx, cy + 1, { size: 42, font: 'body', weight: 900, gradient: ['#fff8e0', '#ffc83a'], stroke: '#2a0804', sw: 6 }); }
    // ---------------- LEFT: the standing general
    const S = XSTAGE, id = E.sel, pick = clamp((this.t - (E.pick || 0)) / 0.35, 0, 1);
    this.lacquer(ctx, S, 30, '#3a0e0a', '#140405');
    ctx.save(); roundRect(ctx, S.x + 12, S.y + 12, S.w - 24, S.h - 24, 22); ctx.clip();
    const cx = S.x + S.w / 2, footY = S.y + 742;
    { const bg = ctx.createRadialGradient(cx, footY - 300, 20, cx, footY - 300, 620); bg.addColorStop(0, rgbaHex(R.col, R.rainbow ? 0.42 : 0.36)); bg.addColorStop(0.55, rgbaHex(R.col, 0.08)); bg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = bg; ctx.fillRect(S.x, S.y, S.w, S.h); }
    ctx.save(); ctx.translate(cx, footY - 300); this.cardAura(ctx, 560, 820, E.tier === 'A' ? 'SS' : E.tier, t, 0.7); ctx.restore();   // turning rays + rising sparks
    if (E.tier === 'A') { ctx.fillStyle = 'rgba(60,8,4,0.4)'; ctx.fillRect(S.x, S.y, S.w, S.h); }   // an A general: the same show, dimmer and redder
    // banner silks hanging behind
    for (const sx of [-1, 1]) {
      const bx = cx + sx * 300, g = ctx.createLinearGradient(0, S.y, 0, S.y + 520); g.addColorStop(0, '#8a1a10'); g.addColorStop(1, 'rgba(90,14,8,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(bx - 34, S.y + 12); ctx.lineTo(bx + 34, S.y + 12); ctx.lineTo(bx + 34, S.y + 470); ctx.lineTo(bx, S.y + 520); ctx.lineTo(bx - 34, S.y + 470); ctx.fill();
      ctx.strokeStyle = 'rgba(255,216,106,0.55)'; ctx.lineWidth = 2; ctx.stroke();
      // (no Chinese text on the exchange banners, user 2026-11-01: "ในหน้าแลกตั๋ว กาชาเอาข้อความภาษาจีนออก")
    }
    // the dais
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, footY, 300, R.col, 0.4); ctx.restore();
    ctx.fillStyle = '#2a0c06'; ctx.beginPath(); ctx.ellipse(cx, footY + 26, 250, 56, 0, 0, TAU); ctx.fill();
    { const dg = ctx.createLinearGradient(0, footY - 40, 0, footY + 30); dg.addColorStop(0, '#c8902a'); dg.addColorStop(1, '#6a3a10'); ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(cx, footY + 6, 236, 48, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#8a1a10'; ctx.beginPath(); ctx.ellipse(cx, footY, 214, 40, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(cx, footY); ctx.lineWidth = 4; ctx.strokeStyle = tierStroke(ctx, E.tier, 428, 80, t); ctx.beginPath(); ctx.ellipse(0, 0, 214, 40, 0, 0, TAU); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 3; ctx.strokeStyle = rgbaHex(R.col, 0.35 + 0.25 * Math.sin(t * 3)); ctx.beginPath(); ctx.ellipse(cx, footY, 150 + 20 * Math.sin(t * 2), 26, 0, 0, TAU); ctx.stroke(); ctx.restore();
    if (id) {   // the general: idle sprite, eye-line sized, a soft breath + a pop when picked
      const hh = heroH(id, 560), sc = 0.9 + 0.1 * easeOutBack(pick), br = 1 + Math.sin(t * 2.2) * 0.008;
      drawSprite(ctx, 'heroes/' + id + '_0', cx, footY + 8, { h: hh * sc, sy: br, alpha: clamp(pick * 2.5, 0, 1) });
      if (pick < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, footY - 260, 340, R.col2, 0.5 * (1 - pick)); ctx.restore(); }
    }
    ctx.restore();
    // tier seal + owned pill + the name plaque
    this.tierSeal(ctx, E.tier, S.x + 96, S.y + 96, 104, t);
    if (id) {
      const n = this.p ? heroCopyCount(this.p, id) : 0, ow = n > 0, pw = 230, px = S.x + S.w - pw - 34, py = S.y + 50;
      roundRect(ctx, px, py, pw, 56, 28); ctx.fillStyle = ow ? 'rgba(40,10,6,0.9)' : 'rgba(18,70,30,0.92)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = ow ? '#e8b040' : '#7aff9a'; ctx.stroke();
      text(ctx, ow ? `มีแล้ว x${n}` : 'ขุนพลใหม่!', px + pw / 2, py + 29, { size: 28, font: 'body', weight: 900, color: ow ? '#ffe08a' : '#c8ffd0', stroke: '#1a0804', sw: 5 });
      if (ow) text(ctx, 'แลกได้ · ได้ตัวเพิ่ม ติดตัวใหม่', px + pw / 2, py + 82, { size: 19, font: 'body', weight: 800, color: '#e6c890', sw: 3 });
      const row = dbRow(id), ny = S.y + S.h - 150;
      roundRect(ctx, S.x + 70, ny - 20, S.w - 140, 128, 22); { const g = ctx.createLinearGradient(0, ny - 20, 0, ny + 108); g.addColorStop(0, 'rgba(26,6,4,0.94)'); g.addColorStop(1, 'rgba(60,14,8,0.94)'); ctx.fillStyle = g; ctx.fill(); }
      ctx.save(); ctx.translate(cx, ny + 44); ctx.lineWidth = 4; ctx.strokeStyle = tierStroke(ctx, E.tier, S.w - 140, 128, t); roundRect(ctx, -(S.w - 140) / 2, -64, S.w - 140, 128, 22); ctx.stroke(); ctx.restore();
      text(ctx, thName(id), cx, ny + 30, Object.assign({ size: 60, font: 'body', weight: 900, stroke: '#1a0804', sw: 8, maxWidth: S.w - 180 }, R.rainbow ? { color: '#fff', gradient: ['#ffe0fa', '#9ae8ff'] } : { color: R.col2, gradient: ['#fff8e0', R.col] }));
      const sub = [row && row.Name2, row && JOB_TH[row.Job], `ขุนพล ${E.tier}`].filter(Boolean).join('  ·  ');
      text(ctx, sub, cx, ny + 82, { size: 24, font: 'body', weight: 800, color: '#e6d4ab', sw: 4, maxWidth: S.w - 180 });
    }
    // ---------------- RIGHT: the exchange
    this.lacquer(ctx, XPANEL, 30);
    TIERS.forEach((k, i) => {
      const r = xTab(i), on = E.tier === k, hot = live && pp.in(r), have = st.tickets[k] || 0, need = TICKET_COST[k], RR = RARITY[k];
      ctx.save();
      if (on) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.7, RR.col, 0.35);
      roundRect(ctx, r.x, r.y, r.w, r.h, 20);
      const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, on ? '#fff0c8' : hot ? '#5a1a10' : '#2e0a06'); g.addColorStop(1, on ? '#e8b860' : hot ? '#3a0e08' : '#1a0604'); ctx.fillStyle = g; ctx.fill();
      ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.lineWidth = on ? 5 : 3; ctx.strokeStyle = tierStroke(ctx, k, r.w, r.h, t); roundRect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 20); ctx.stroke(); ctx.restore();
      this.ticket(ctx, k, r.x + 70, r.y + r.h / 2, 112);
      text(ctx, `ตั๋ว ${k}`, r.x + 140, r.y + 30, { size: 26, font: 'body', weight: 900, color: on ? '#3a1404' : '#ffe8b0', stroke: on ? '#fff6dc' : '#1a0804', sw: 4, align: 'left' });
      text(ctx, `มี ${have} ใบ`, r.x + 140, r.y + 63, { size: 26, font: 'body', weight: 900, color: have >= need ? (on ? '#1a6a2a' : '#9dff8a') : (on ? '#8a2a14' : '#ffb0a0'), stroke: on ? '#fff6dc' : '#1a0804', sw: 4, align: 'left' });
      text(ctx, `${need} ใบ = 1 ตัว`, r.x + 140, r.y + 92, { size: 19, font: 'body', weight: 800, color: on ? '#5a3010' : '#c8a880', sw: 0, align: 'left' });
      ctx.restore();
    });
    // the grid
    const p0 = E.page * XPER;
    for (let j = 0; j < XPER; j++) {
      const hid = L[p0 + j]; if (!hid) break;
      const r = xCell(j), sel = hid === E.sel, hot = live && pp.in(r), n = this.p ? heroCopyCount(this.p, hid) : 0;
      ctx.save();
      if (sel) { glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.95, R.col, 0.5); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(1.05, 1.05); ctx.translate(-r.x - r.w / 2, -r.y - r.h / 2); }
      roundRect(ctx, r.x, r.y, r.w, r.h, 16);
      const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h); g.addColorStop(0, sel ? rgbaHex(R.col, 0.45) : hot ? 'rgba(120,40,24,0.9)' : 'rgba(54,16,10,0.92)'); g.addColorStop(1, 'rgba(14,4,4,0.95)'); ctx.fillStyle = g; ctx.fill();
      ctx.save(); roundRect(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 13); ctx.clip();
      drawSprite(ctx, 'heroes/' + hid + '_0', r.x + r.w / 2, r.y + r.h - 22, { h: heroH(hid, 126) });
      const ng = ctx.createLinearGradient(0, r.y + r.h - 48, 0, r.y + r.h); ng.addColorStop(0, 'rgba(10,2,2,0)'); ng.addColorStop(1, 'rgba(10,2,2,0.95)'); ctx.fillStyle = ng; ctx.fillRect(r.x, r.y + r.h - 48, r.w, 48);
      ctx.restore();
      ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.lineWidth = sel ? 5 : 2.5; ctx.strokeStyle = sel ? tierStroke(ctx, E.tier, r.w, r.h, t) : hot ? '#ffd86a' : rgbaHex(R.col, 0.55); roundRect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 16); ctx.stroke(); ctx.restore();
      text(ctx, thName(hid), r.x + r.w / 2, r.y + r.h - 16, { size: 19, font: 'body', weight: 900, color: sel ? '#fff8e0' : '#f0dcc0', sw: 4, maxWidth: r.w - 10 });
      if (n > 0) { roundRect(ctx, r.x + r.w - 50, r.y + 6, 44, 28, 14); ctx.fillStyle = 'rgba(30,8,4,0.92)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#e8b040'; ctx.stroke(); text(ctx, 'x' + n, r.x + r.w - 28, r.y + 21, { size: 18, weight: 900, color: '#ffe08a', sw: 3 }); }
      ctx.restore();
    }
    if (!L.length) text(ctx, 'ไม่มีขุนพลระดับนี้', XPANEL.x + XPANEL.w / 2, 520, { size: 36, font: 'body', weight: 900, color: '#ffe8b0', sw: 5 });
    // pages
    if (pages > 1) {
      for (const [r, s] of [[XPREV, '<'], [XNEXT, '>']]) { const hot = live && pp.in(r); roundRect(ctx, r.x, r.y, r.w, r.h, 26); ctx.fillStyle = hot ? '#c8402a' : '#6a160c'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b040'; ctx.stroke(); text(ctx, s, r.x + r.w / 2, r.y + r.h / 2, { size: 34, color: '#ffe08a', sw: 4 }); }
      const mx = XPANEL.x + XPANEL.w / 2;
      for (let i = 0; i < pages; i++) { const on = i === E.page, dx = mx + (i - (pages - 1) / 2) * 34; ctx.fillStyle = on ? '#ffd86a' : 'rgba(255,216,106,0.3)'; ctx.beginPath(); ctx.arc(dx, 818, on ? 9 : 7, 0, TAU); ctx.fill(); }
      text(ctx, `หน้า ${E.page + 1} / ${pages}  ·  ขุนพล ${E.tier} ${L.length} ตัว`, mx, 848, { size: 20, font: 'body', weight: 800, color: '#c8a880', sw: 3 });
    }
    // ticket meter + the แลก button
    { const have = st.tickets[E.tier] || 0, need = TICKET_COST[E.tier], can = this.exCan(), mx = 870, my = 884;
      roundRect(ctx, mx, my, 540, 140, 22); ctx.fillStyle = 'rgba(10,2,2,0.55)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(232,176,64,0.5)'; ctx.stroke();
      text(ctx, `ใช้ตั๋ว ${E.tier} ${need} ใบ`, mx + 24, my + 30, { size: 26, font: 'body', weight: 900, color: '#ffe8b0', sw: 4, align: 'left' });
      for (let i = 0; i < need; i++) {   // one ticket per needed slot: lit when held
        const tx = mx + 70 + i * 96, ty = my + 92, okk = i < have;
        ctx.save(); ctx.globalAlpha = okk ? 1 : 0.28; this.ticket(ctx, E.tier, tx, ty, 86); ctx.restore();
        if (!okk) { ctx.save(); ctx.strokeStyle = 'rgba(255,140,120,0.7)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); roundRect(ctx, tx - 44, ty - 26, 88, 52, 10); ctx.stroke(); ctx.restore(); }
      }
      text(ctx, `มี ${have} ใบ`, mx + 516, my + 30, { size: 26, font: 'body', weight: 900, color: have >= need ? '#9dff8a' : '#ffb0a0', sw: 4, align: 'right' });
      const r = XGO, hot = live && pp.in(r) && can;
      ctx.save(); ctx.translate(r.x + r.w / 2, r.y + r.h / 2); const s = hot ? 1.04 : can ? 1 + Math.sin(t * 3) * 0.012 : 1; ctx.scale(s, s);
      if (can) glow(ctx, 0, 0, r.w * 0.75, R.col, hot ? 0.55 : 0.3);
      roundRect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 34); const bg = ctx.createLinearGradient(0, -r.h / 2, 0, r.h / 2);
      bg.addColorStop(0, can ? (hot ? '#e8502a' : '#c83a1e') : '#5a4a44'); bg.addColorStop(1, can ? '#6a0e08' : '#2e2622'); ctx.fillStyle = bg; ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = can ? '#ffd86a' : '#8a7a6a'; ctx.stroke();
      roundRect(ctx, -r.w / 2 + 10, -r.h / 2 + 10, r.w - 20, r.h - 20, 26); ctx.lineWidth = 2; ctx.strokeStyle = can ? 'rgba(255,240,180,0.5)' : 'rgba(200,190,180,0.25)'; ctx.stroke();
      text(ctx, 'แลก', 0, -14, { size: 58, font: 'body', weight: 900, color: can ? '#fff8e0' : '#b8ab98', gradient: can ? ['#fffbe8', '#ffd86a'] : null, stroke: '#2a0804', sw: 7 });
      text(ctx, can ? thName(id) : this.exReason(), 0, 40, { size: can ? 24 : 21, font: 'body', weight: 900, color: can ? '#ffe8b0' : '#ffb0a0', sw: 4, maxWidth: r.w - 40 });   // greyed: the reason instead of the name
      if (can) { const sw = ((t * 0.45) % 1) * 2 - 0.5; if (sw > -0.2 && sw < 1.2) { ctx.globalCompositeOperation = 'lighter'; const bx = -r.w / 2 + sw * r.w, gg = ctx.createLinearGradient(bx - 50, 0, bx + 50, 0); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,250,230,0.32)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gg; roundRect(ctx, -r.w / 2 + 12, -r.h / 2 + 12, r.w - 24, r.h - 24, 24); ctx.fill(); } }
      ctx.restore(); }
    if (E.confirm && this.phase === 'exch') this.drExConfirm(ctx, t);
  }
  /** The confirm step: the general's card + "ใช้ตั๋ว X n ใบ แลก <name>" + tickets left + what he becomes (new / copy n). */
  drExConfirm(ctx, t) {
    const E = this.ex, st = this.p ? gachaState(this.p) : { tickets: {} }, pp = this.ptr, have = st.tickets[E.tier] || 0, need = TICKET_COST[E.tier], R = RARITY[E.tier];
    const n = this.p ? heroCopyCount(this.p, E.sel) : 0, C = XCF;
    ctx.fillStyle = 'rgba(6,2,4,0.62)'; ctx.fillRect(0, 0, W, H);
    this.lacquer(ctx, C, 30, '#5a1a10', '#220806');
    text(ctx, 'ยืนยันการแลก', C.x + C.w / 2, C.y + 58, { size: 46, font: 'body', weight: 900, gradient: ['#fff8e0', '#ffc83a'], stroke: '#2a0804', sw: 7 });
    this.card(ctx, C.x + 200, C.y + 320, 260, 390, { kind: 'hero', k: E.tier, id: E.sel });
    const lx = C.x + 400;
    text(ctx, `ใช้ตั๋ว ${E.tier} ${need} ใบ แลก`, lx, C.y + 150, { size: 32, font: 'body', weight: 900, color: '#fff3d0', sw: 5, align: 'left' });
    text(ctx, thName(E.sel), lx, C.y + 216, Object.assign({ size: 58, font: 'body', weight: 900, stroke: '#1a0804', sw: 8, align: 'left', maxWidth: 640 }, R.rainbow ? { color: '#fff', gradient: ['#ffe0fa', '#9ae8ff'] } : { color: R.col2, gradient: ['#fff8e0', R.col] }));
    for (let i = 0; i < need; i++) this.ticket(ctx, E.tier, lx + 50 + i * 100, C.y + 300, 88);
    text(ctx, `ตั๋ว ${E.tier} มี ${have} เหลือ ${have - need} ใบ`, lx + 10 + need * 100 + 10, C.y + 300, { size: 28, font: 'body', weight: 900, color: '#ffe08a', sw: 4, align: 'left', maxWidth: 1060 - need * 100 - 400 });
    text(ctx, n > 0 ? `มีแล้ว x${n} · ได้ตัวที่ ${n + 1} (สุ่มติดตัวใหม่ ไม่ซ้ำตัวเดิม)` : 'ขุนพลใหม่ เข้าร่วมกองทัพ!', lx, C.y + 384, { size: 26, font: 'body', weight: 800, color: n > 0 ? '#ffd0a0' : '#9dff8a', sw: 4, align: 'left', maxWidth: 660 });
    for (const [r, s, c] of [[XCF_NO, 'ยกเลิก', '#5a4a44'], [XCF_YES, 'ยืนยันแลก', '#c8301e']]) {
      const hot = pp.in(r);
      roundRect(ctx, r.x, r.y, r.w, r.h, 30); ctx.fillStyle = hot ? (c === '#c8301e' ? '#e8502a' : '#7a6a64') : c; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#e8b040'; ctx.stroke();
      text(ctx, s, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 36, font: 'body', weight: 900, color: '#fff3d0', sw: 5 });
    }
  }
  drFeatPick(ctx, t) {
    const pp = this.ptr, cur = featuredOf(this.p), TK = FEATURED_TIER;
    ctx.fillStyle = 'rgba(8,4,8,0.6)'; ctx.fillRect(0, 0, W, H);
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 30); const g = ctx.createLinearGradient(0, PANEL.y, 0, PANEL.y + PANEL.h); g.addColorStop(0, '#5a1a10'); g.addColorStop(1, '#2a0a06'); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    text(ctx, `เลือกขุนพล ${TK} ที่จะเพิ่มเรท (${FEATURED_RATE}% ของการสุ่มทั้งหมด)`, W / 2, 168, { size: 36, font: 'body', weight: 900, color: '#ffe08a', sw: 6 });
    gachaPool()[TK].forEach((id, i) => {
      const r = cellRect(i), on = id === cur, hot = pp.in(r) || i === this.fsel;
      roundRect(ctx, r.x, r.y, r.w, r.h, 14); ctx.fillStyle = on ? 'rgba(255,230,160,0.35)' : hot ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.35)'; ctx.fill();
      ctx.lineWidth = on ? 5 : 2; ctx.strokeStyle = on ? tierStroke(ctx, TK, r.w, r.h, t) : 'rgba(232,176,64,0.5)'; ctx.stroke();
      ctx.save(); roundRect(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 12); ctx.clip();
      drawSprite(ctx, 'heroes/' + id + '_0', r.x + r.w / 2, r.y + r.h - 26, { h: heroH(id, 92) }); ctx.restore();
      text(ctx, thName(id), r.x + r.w / 2, r.y + r.h - 13, { size: 17, font: 'body', weight: 800, color: '#fff3d0', sw: 3, maxWidth: r.w - 8 });
    });
    roundRect(ctx, CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h, 18); ctx.fillStyle = pp.in(CLOSE) ? '#a8301e' : '#7a1e12'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    text(ctx, 'X', CLOSE.x + CLOSE.w / 2, CLOSE.y + CLOSE.h / 2, { size: 38, color: '#ffe08a', sw: 5 });
  }
  /** "ดูเรท": every result with its % (of all pulls), the % of one general in each tier, pity / 10-pull / ticket rules, the names. */
  drRates(ctx, t) {
    const pp = this.ptr, R = gachaRates(this.p), P = R.pool, fmt = (v) => (Math.round(v * 1000) / 1000).toString() + '%';
    const tcol = (k) => (RARITY[k].rainbow ? { color: '#fff', gradient: ['#ffb0f0', '#8ae0ff'] } : { color: RARITY[k].col });
    ctx.fillStyle = 'rgba(8,4,8,0.66)'; ctx.fillRect(0, 0, W, H);
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 30); const g = ctx.createLinearGradient(0, PANEL.y, 0, PANEL.y + PANEL.h); g.addColorStop(0, '#5a1a10'); g.addColorStop(1, '#2a0a06'); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    roundRect(ctx, PANEL.x + 14, PANEL.y + 14, PANEL.w - 28, PANEL.h - 28, 22); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(232,176,64,0.4)'; ctx.stroke();
    text(ctx, 'อัตราการสุ่มขุนพล', W / 2, 168, { size: 46, font: 'body', weight: 900, color: '#ffe08a', stroke: '#2a0804', sw: 7 });
    // ---- left: the results table
    const LX = 200, LW = 760, cols = [LX + 16, LX + 120, LX + 560, LX + LW - 16];
    let y = 236;
    roundRect(ctx, LX, y - 24, LW, 46, 12); ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fill();
    [['ระดับ', cols[0], 'left'], ['ผลที่ได้', cols[1], 'left'], ['อัตรา', cols[2], 'right'], ['ต่อตัว', cols[3], 'right']].forEach(([s, x, a]) => text(ctx, s, x, y, { size: 22, font: 'body', weight: 900, color: '#e6c890', sw: 3, align: a }));
    y += 52;
    let tot = 0;
    R.rows.forEach((r, i) => {
      tot += r.pct;
      const RR = RARITY[r.k], rowH = 54;
      roundRect(ctx, LX, y - rowH / 2 + 2, LW, rowH - 4, 12); ctx.fillStyle = r.feat ? 'rgba(255,200,58,0.18)' : i % 2 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.05)'; ctx.fill();
      if (r.feat) { ctx.lineWidth = 2; ctx.strokeStyle = '#ffc83a'; ctx.stroke(); }
      roundRect(ctx, cols[0], y - 17, 78, 34, 10); ctx.fillStyle = 'rgba(20,6,4,0.9)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = tierStroke(ctx, r.k, 78, 34, t); ctx.stroke();
      text(ctx, RR.name, cols[0] + 39, y + 1, Object.assign({ size: 22, weight: 900, stroke: '#1a0804', sw: 4 }, tcol(r.k)));
      const lab = r.kind === 'ticket' ? `ตั๋วแลกขุนพล ${r.k}` : r.feat ? `ขุนพลเพิ่มเรท · ${thName(R.featured)}` : r.k === FEATURED_TIER ? `ขุนพล ${r.k} ตัวอื่น (${r.n} ตัว)` : `ขุนพล ${r.k} (${r.n} ตัว)`;
      text(ctx, lab, cols[1], y + 1, { size: 24, font: 'body', weight: 800, color: r.feat ? '#ffe8a0' : '#fff3d0', sw: 4, align: 'left', maxWidth: 330 });
      text(ctx, fmt(r.pct), cols[2], y + 1, Object.assign({ size: 28, weight: 900, stroke: '#1a0804', sw: 5, align: 'right' }, tcol(r.k)));
      text(ctx, r.kind === 'ticket' ? '-' : fmt(r.each), cols[3], y + 1, { size: 24, font: 'body', weight: 800, color: '#ffe8b0', sw: 4, align: 'right' });
      y += rowH;
    });
    ctx.strokeStyle = 'rgba(232,176,64,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(LX, y - 22); ctx.lineTo(LX + LW, y - 22); ctx.stroke();
    text(ctx, `รวม SSR ${fmt(R.tier.SSR)} · SS ${fmt(R.tier.SS)} · A ${fmt(R.tier.A)}`, cols[1], y + 6, { size: 22, font: 'body', weight: 800, color: '#e6c890', sw: 3, align: 'left' });
    text(ctx, fmt(tot), cols[2], y + 6, { size: 26, weight: 900, color: '#fff', sw: 4, align: 'right' });
    // the rules
    y += 58;
    const rules = [
      ['การันตี', `สุ่มครบ ${R.pity} ครั้งยังไม่ได้ SSR ครั้งที่ ${R.pity} ได้ขุนพล SSR แน่นอน`],
      ['สุ่ม x10', 'ได้ระดับ SS ขึ้นไปอย่างน้อย 1 อย่าง (ถ้าไม่มี ช่องสุดท้ายเป็นขุนพล SS)'],
      ['แลกตั๋ว', `${TIERS.map((k) => `${k} ${R.cost[k]} ใบ`).join(' / ')} = ขุนพลระดับนั้น 1 ตัว (มีแล้วก็แลกได้ ได้ตัวเพิ่มติดตัวใหม่)`],
      ['เพิ่มเรท', `เลือกได้เฉพาะขุนพล ${FEATURED_TIER} · ตัวที่เลือกได้ ${fmt(FEATURED_RATE)} ของการสุ่มทั้งหมด`],
    ];
    for (const [h, s] of rules) {
      roundRect(ctx, LX, y - 22, 118, 40, 12); ctx.fillStyle = '#7a1e12'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#e8b040'; ctx.stroke();
      text(ctx, h, LX + 59, y - 1, { size: 20, font: 'body', weight: 900, color: '#ffe08a', sw: 3 });
      text(ctx, s, LX + 132, y - 1, { size: 21, font: 'body', weight: 800, color: '#fff3d0', sw: 3, align: 'left', maxWidth: LW - 140 });
      y += 50;
    }
    // ---- right: the generals of each tier
    const RX = 1010, RW = 720, NC = 5, cw = RW / NC;
    roundRect(ctx, RX - 14, 212, RW + 28, 730, 18); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
    y = 240;
    for (const k of TIERS) {
      const L = P[k];
      text(ctx, `ขุนพล ${k} · ${L.length} ตัว`, RX, y, Object.assign({ size: 24, font: 'body', weight: 900, stroke: '#1a0804', sw: 4, align: 'left' }, tcol(k)));
      ctx.strokeStyle = rgbaHex(RARITY[k].col, 0.5); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(RX + 210, y); ctx.lineTo(RX + RW, y); ctx.stroke();
      y += 32;
      L.forEach((id, i) => {
        const x = RX + (i % NC) * cw, yy = y + Math.floor(i / NC) * 25, f = k === FEATURED_TIER && id === R.featured;
        if (f) { roundRect(ctx, x - 2, yy - 12, cw - 6, 24, 8); ctx.fillStyle = 'rgba(255,200,58,0.28)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffc83a'; ctx.stroke(); }
        text(ctx, thName(id), x + 4, yy, { size: 17, font: 'body', weight: f ? 900 : 700, color: f ? '#ffe08a' : '#eadcc4', sw: 3, align: 'left', maxWidth: cw - 8 });
      });
      y += Math.ceil(L.length / NC) * 25 + 24;
    }
    text(ctx, 'แตะนอกกรอบ / Esc เพื่อปิด', W / 2, PANEL.y + PANEL.h - 36, { size: 20, font: 'body', weight: 700, color: '#c8a880', sw: 3 });
    roundRect(ctx, CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h, 18); ctx.fillStyle = pp.in(CLOSE) ? '#a8301e' : '#7a1e12'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    text(ctx, 'X', CLOSE.x + CLOSE.w / 2, CLOSE.y + CLOSE.h / 2, { size: 38, color: '#ffe08a', sw: 5 });
  }
  drClean(ctx) {
    ctx.fillStyle = 'rgba(8,4,8,0.7)'; ctx.fillRect(0, 0, W, H);
    roundRect(ctx, 460, 260, 1000, 580, 30); ctx.fillStyle = '#3a1008'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#e8b040'; ctx.stroke();
    text(ctx, 'ขุนพลที่ได้จากการสุ่มทดสอบ', W / 2, 330, { size: 44, color: '#ffe08a', sw: 7 });
    text(ctx, `${this.clean.length} ตัว: ${this.clean.map(thName).join(', ')}`, W / 2, 470, { size: 26, font: 'body', weight: 800, color: '#fff3d0', sw: 4, maxWidth: 900 });
    text(ctx, 'เอาออกจากกองทัพไหม? (อาวุธที่ติดตัวมายังอยู่ในกระเป๋า)', W / 2, 560, { size: 26, font: 'body', weight: 800, color: '#ffd0a0', sw: 4 });
    for (const [r, s, c] of [[CLEAN_YES, 'เอาออก', '#c8301e'], [CLEAN_NO, 'เก็บไว้', '#5a4a44']]) {
      roundRect(ctx, r.x, r.y, r.w, r.h, 24); ctx.fillStyle = this.ptr.in(r) ? '#e8502a' : c; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#e8b040'; ctx.stroke();
      text(ctx, s, r.x + r.w / 2, r.y + r.h / 2 + 1, { size: 36, font: 'body', weight: 900, color: '#fff3d0', sw: 5 });
    }
  }
  /** Look 5 after the flips: the turned cards stay on the table, floating softly in their aura. */
  drTabletsDone(ctx, A) {
    ctx.fillStyle = 'rgba(12,4,16,0.45)'; ctx.fillRect(0, 0, W, H);
    A.res.forEach((r, i) => {
      const P = this.tabletPos(i, A.n), R = RARITY[r.k], f = Math.sin(this.t * 2 + i * 0.7) * 6;
      glow(ctx, P.x, P.y + f, P.w * 0.95, R.col, r.k === 'A' ? 0.3 : 0.6);
      this.card(ctx, P.x, P.y + f, P.w, P.h, r);
    });
  }
  drReveal(ctx, A) {
    const t = A.rt;
    if (this.style === 4 && !A.exch) {   // look 5: the cards are already on the table - just the summary line
      const nw = A.res.filter((r) => r.isNew).length, nt = A.res.filter((r) => r.kind === 'ticket').length, r0 = A.res[0];
      const nc = A.res.filter((r) => r.copy).length;
      const s = A.n === 1 ? (r0.kind === 'ticket' ? `ได้ตั๋วแลกขุนพล ${r0.k}!` : thName(r0.id) + (r0.isNew ? ' เข้าร่วมกองทัพ!' : r0.copy ? ` ตัวที่ ${r0.count} · ติดตัวใหม่!` : '')) : A.test ? `ขุนพล ${A.n - nt} · ตั๋ว ${nt}` : `ขุนพลใหม่ ${nw} ตัว${nc ? ` · ตัวซ้ำ ${nc} ตัว (ติดตัวใหม่)` : ''} · ตั๋ว ${nt} ใบ${A.silver ? ` · Silver Token +${A.silver}` : ''}`;
      if (A.test) text(ctx, s + '   (ทดสอบ: ไม่ได้รับจริง)', W / 2, 1030, { size: 36, font: 'body', weight: 900, color: '#ffe08a', sw: 6, alpha: clamp(t * 3, 0, 1) });
      if (t > 1.0) text(ctx, 'แตะเพื่อกลับ', W - 140, H - 30, { size: 24, font: 'body', weight: 800, color: '#e6d4ab', sw: 4, alpha: 0.6 + Math.sin(this.t * 4) * 0.3 });
      return;
    }
    ctx.fillStyle = 'rgba(8,4,8,0.55)'; ctx.fillRect(0, 0, W, H);
    if (A.n === 1) {
      const r = A.res[0], R = RARITY[r.k], k = easeOutBack(clamp(t / 0.5, 0, 1));
      rays(ctx, W / 2, H / 2, R.col, 0.3, this.t);
      ctx.save(); ctx.translate(W / 2, H / 2 + 10); ctx.scale(0.4 + k * 0.6, 0.4 + k * 0.6); this.card(ctx, 0, 0, 420, 620, r); ctx.restore();
      if (t > 0.2 && A.exch) text(ctx, 'แลกสำเร็จ!', W / 2, 168, { size: 64, font: 'body', weight: 900, gradient: ['#fff8e0', RARITY[r.k].rainbow ? '#ff9ae0' : R.col], stroke: '#2a0804', sw: 9, alpha: clamp((t - 0.2) * 4, 0, 1) });
      if (t > 0.5) text(ctx, (r.kind === 'ticket' ? `ได้ตั๋วแลกขุนพล ${r.k}!` : r.isNew ? `${thName(r.id)} เข้าร่วมกองทัพ!` : r.copy ? `${thName(r.id)} ตัวที่ ${r.count} · ติดตัวใหม่!` : r.silver ? `มีแล้ว · ได้ Silver Token +${r.silver}` : thName(r.id)) + (A.test ? '   (ทดสอบ: ไม่ได้รับจริง)' : ''), W / 2, 1000, { size: 40, font: 'body', weight: 900, color: R.col2, sw: 7 });
    } else {
      A.res.forEach((r, i) => {
        const d = clamp((t - i * 0.12) * 3, 0, 1); if (d <= 0) return;
        ctx.save(); ctx.globalAlpha = d; ctx.translate(390 + (i % 5) * 285, 330 + Math.floor(i / 5) * 420); const s = 0.6 + easeOutBack(d) * 0.4; ctx.scale(s, s);
        this.card(ctx, 0, 0, 250, 380, r); ctx.restore();
      });
      if (A.test && t > 0.6 + A.n * 0.12) {   // summary caption only on test pulls (user 2026-10-31: removed)
        const nw = A.res.filter((r) => r.isNew).length, nt = A.res.filter((r) => r.kind === 'ticket').length;
        const nc = A.res.filter((r) => r.copy).length;
        text(ctx, A.test ? `ขุนพล ${A.n - nt} · ตั๋ว ${nt}   (ทดสอบ: ไม่ได้รับจริง)` : `ขุนพลใหม่ ${nw} ตัว${nc ? ` · ตัวซ้ำ ${nc} ตัว` : ''} · ตั๋ว ${nt} ใบ${A.silver ? ` · Silver Token +${A.silver}` : ''}`, W / 2, 1030, { size: 36, font: 'body', weight: 900, color: '#ffe08a', sw: 6 });
      }
    }
    if (t > 1.2) text(ctx, 'แตะเพื่อกลับ', W - 140, H - 30, { size: 24, font: 'body', weight: 800, color: '#e6d4ab', sw: 4, alpha: 0.6 + Math.sin(this.t * 4) * 0.3 });
  }
}

// shared with the forge-style SUMMON page kept on disk (scenes/summon.js, not wired)
export { heroH, thName, tierStroke, rgbaHex, JOB_TH, dbRow, rays, star4 };
