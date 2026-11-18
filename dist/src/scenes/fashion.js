// FASHION SHOP overlay (COSTUMES, user 2026-10-20). Data: data/costumes.js, rules: game/costumes.js, camp station + Pip:
// scenes/hub_fashion.js. Opened with game.pushOverlay('fashion', {onClose}) (E at Pip / click / key R).
//   Left     Pip (portrait, speech, Friendship Lv + perk) above a big MIRROR: the focused costume worn by its hero
//            (idle bob; "Try on" = walks in the mirror), Daily Style Tip button (Pip Lv 3+), Friendship (F).
//   SHOP     one card per costume, DATA-DRIVEN from data/skins.js SKINS (no 'default' / main-job looks): animated preview
//            (the costume's own frames + walk), hero name, costume name (Thai name in Thai mode), price + currency or a
//            badge (OWNED / NEED HERO / EXCLUSIVE Pip Lv 4 / NEW), "Try on". Owned heroes only; "Show all heroes" toggle
//            lists the rest as NEED HERO (cannot be bought). Card -> confirm modal -> buy -> NEW COSTUME! (Wear it now).
//   WARDROBE pick an owned hero (chips), then its looks: Original + every owned costume -> Wear (saved per adventurer,
//            profile.costumes.equipped; the camp / rooms / lobby / PvP draw it at once).
//   PER-LOOK (ARCHER boy / girl on one hero id, data/costumes.js costumeLook): shop cards name the look ("Girl look");
//            an owned costume of the other look shows FOR GIRL LOOK / FOR BOY LOOK; the Wardrobe lists only costumes of
//            the adventurer's current look and its "Original look" is that look's own base art.
// Input: mouse (hover / click / wheel), keyboard (arrows / WASD, Enter / Space, Esc back, Q / E tabs, T try on, F
// friendship) and gamepad (stick / D-pad, A, B, LB / RB tabs, Y try on, X friendship). UI labels English (user rule);
// Pip's lines + messages are Thai in Thai mode (src/i18n/th_costumes.js).
// EVERY COSTUME ON SALE (user 2026-10-21): the shop lists and sells every costume, owned hero or not, all at full
// opacity; each card names who wears it ("Job: ARCHER · Girl look"). One the adventurer cannot wear now (other job /
// other look) waits in the wardrobe (buy modal note, celebration button "Saved"). CHANGE JOB button (top right) ->
// game/job_change.js screen (scenes/tutorial.js params.jobChange). The old "Showing: my / all heroes" toggle is gone.
// params {onClose({bought: [key], changed, line}), tab 'shop'|'wardrobe', all (show all heroes), modal 'buy:<hero:skin>',
//         hero (wardrobe hero), tryOn '<hero:skin>', celebrate '<hero:skin>'}
import { act } from '../game/acts.js';   // paid actions go through the server
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, roundRect, drawShadow, measure, rgba, shade } from '../core/render.js';
import { easeOutBack, clamp } from '../core/math.js';
import { tr, isThai } from '../core/i18n.js';
import { animFrame, moveAction } from '../core/anim.js';
import { drawActor } from '../core/rig.js';
import { HEROES, heroDrawScale } from '../data/heroes.js';
import { activeProfile, heroUnlocked } from '../game/profile.js';
import { isJobHero, FEMALE_JOB_HEROES, JOB_OF_HERO } from '../data/jobs.js';
import { jobName } from '../game/hero_names.js';
import {
  COSTUME_CURRENCIES, PIP, PIP_ART, PIP_PERK_TEXT, pipPerkOf, splitKey, costumeState,
  PIP_GREET_LINES, PIP_BUY_LINES, PIP_EQUIP_LINES, PIP_DEFAULT_LINES, PIP_SHORT_LINES, PIP_OWNED_LINES, PIP_NEED_HERO_LINES,
  PIP_EXCLUSIVE_LINES, PIP_TRY_LINES, PIP_TIP_LINES, profileLook,
} from '../data/costumes.js';
import {
  shopList, allCostumes, priceOf, costumeStatus, buyCostume, equipCostume, wardrobeOf, wardrobeHeroes, walletOf, equippedSkin,
  canClaimTip, claimTip, seedFashionDemo, fitsLook, canWearNow,
} from '../game/costumes.js';
import { chunky, hintRow, anyTok, Pointer, icon } from './screens_ui.js';
import { speechBubble, starToken, goldCoin, heroInfo, heroHead } from './hub_ui.js';
import { navSpatial, bumpers, padFace, backButton, pillButton, wheel } from './hub_items.js';
import { npcHead } from './town_bond.js';
import { pipReact } from './hub_fashion.js';

PIP_ART.has = (id) => assets.has(id);
const TAU = Math.PI * 2;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const TABS = [{ id: 'shop', label: 'Shop' }, { id: 'wardrobe', label: 'Wardrobe' }];
/** Card grid (right of the mirror column). */
export const GRID = { x: 540, y: 300, cols: 4, cw: 300, ch: 318, gap: 22, rows: 2 };
const MIRROR = { x: 143, y: 466, w: 314, h: 370 };   // glass oval (decor 2026-10-21: sized to the gold frame art's opening)
const ACCENT = '#ff9a6a';
/** Decor art fit (ui/fashion/*): rug image = fraction of its height above the feet line. */
const RUG_TOP = 0.32;
/** Mirror frame art (ui/fashion/mirror_frame): its transparent oval opening as fractions of the image (fit onto the glass). */
const MIRROR_FRAME = { x0: 0.102, x1: 0.894, y0: 0.143, y1: 0.878 };

/** Hero label on cards: a main job reads "MAGE · Flame" (heroInfo would give the adventurer's own name). */
export const heroLabel = (id) => (isJobHero(id) && HEROES[id] ? `${HEROES[id].name} · ${HEROES[id].title}` : heroInfo(id).name);
/** Look tag of a per-look costume ('Girl look' / 'Boy look'; '' for heroes without looks). Look 'f' = the girl look. */
export const lookTag = (look) => (look == null ? '' : look === 'f' ? 'Girl look' : 'Boy look');
/** Card sub line: hero label + the look a per-look costume is for. */
export const costumeHeroLine = (c) => (c && c.look != null ? `${heroLabel(c.hero)} · ${lookTag(c.look)}` : heroLabel(c.hero));
/** Who wears a costume: a main job reads "Job: ARCHER · Girl look" (any job, owned or not); other heroes as before. */
export function wearerLine(c) {
  if (!c || !isJobHero(c.hero)) return costumeHeroLine(c);
  const two = Object.values(JOB_OF_HERO).filter((j) => j === JOB_OF_HERO[c.hero]).length > 1;   // Mage / Acolyte: one id per gender
  const tag = c.look != null ? lookTag(c.look) : two ? (FEMALE_JOB_HEROES.includes(c.hero) ? 'Girl look' : 'Boy look') : '';
  return `Job: ${jobName(c.hero).toUpperCase()}${tag ? ' · ' + tag : ''}`;
}
/** Costume display name (Thai name in Thai mode when the SKINS entry has one). */
export const costumeName = (c) => (isThai() && c && c.th ? c.th : (c && c.name) || '');
/** Currency icon (Sun / Star / Silver Token). */
export function curIcon(ctx, cur, x, y, r) {
  if (cur === 'star') starToken(ctx, x, y, r);
  else if (cur === 'sun') goldCoin(ctx, x, y, r);
  else icon(ctx, COSTUME_CURRENCIES.moon.icon, x, y, r * 2.1, 'feather', '#ffe08a');
}
function priceTag(ctx, cur, n, x, y, size, opts = {}) {
  const s = String(n), w = measure(ctx, s, size, 'display') + size * 1.5;
  const x0 = opts.align === 'center' ? x - w / 2 : x;
  curIcon(ctx, cur, x0 + size * 0.5, y, size * 0.48);
  text(ctx, s, x0 + size * 1.1, y + 1, { size, color: opts.color || '#fff4c8', stroke: '#1a0d06', sw: 5, align: 'left' });
  return w;
}
/**
 * Draw a hero wearing a costume (skin 'default' = base look) through the costume's own frames: idle, or its walk cycle
 * in place. st = per-figure rig state. Restores the global skin map afterwards (assets.withSkin).
 */
export function drawLook(ctx, st, hero, skin, x, y, h, t, walk = false, opts = {}) {
  walk = false;   // user 2026-10-21: shop / mirror / wardrobe previews always play the IDLE animation (no walk on hover)
  assets.withSkin(hero, skin || 'default', () => {
    const act = walk ? moveAction(hero) : 'idle';
    const F = animFrame(hero, act, t);
    drawShadow(ctx, x, y, h * 0.24, h * 0.06, 0.45);
    drawActor(ctx, st, hero, { F, action: F.action, now: t, speed: walk ? 200 : 0 }, x, y, { h: h * heroDrawScale(hero), alpha: opts.alpha == null ? 1 : opts.alpha, flip: !!opts.flip, ghosts: false, smear: false });
  });
}

export default class FashionScene {
  constructor(game) { this.game = game; this.ptr = new Pointer(); this.pads = {}; }
  enter(params = {}) {
    this.params = params;
    const g = this.game;
    this.p = activeProfile(g);
    this.t = 0; this.tab = params.tab === 'wardrobe' ? 'wardrobe' : 'shop'; this.all = !!params.all; this.scroll = 0;
    this.focus = 'card:0'; this.els = []; this.modal = null; this.cele = null; this.msg = null; this.fx = [];
    this.bought = []; this.changed = false; this.lastLine = null; this.tryOn = null; this.rig = {}; this.closing = false;
    if (!this.wheel) this.wheel = wheel();
    if (this.p && params.demo) seedFashionDemo(g, this.p);
    this.bub = { text: pick(PIP_GREET_LINES), t: 0, dur: 4 };
    const hs = this.p ? wardrobeHeroes(this.p) : [];
    this.hero = params.hero && HEROES[params.hero] ? params.hero : (this.p && hs.includes(this.p.heroId) ? this.p.heroId : hs[0] || null);
    if (params.tryOn) this.startTry(String(params.tryOn), true);
    if (params.modal) { const [kind, ...rest] = String(params.modal).split(':'); const key = rest.join(':'); const c = allCostumes().find((x) => x.key === key); if (kind === 'buy' && c) { this.modal = { kind: 'buy', c }; this.focus = 'yes'; } }
    if (params.celebrate) { const c = allCostumes().find((x) => x.key === String(params.celebrate)); if (c) this.cele = { c, t: 1.2 }; }
    g.audio.sfx('ui_card', { vol: 0.5 });
  }
  exit() { if (this.wheel) { this.wheel.destroy(); this.wheel = null; } }
  // ------------------------------------------------------------------ helpers
  say(line, dur = 3.4) { if (line) this.bub = { text: line, t: 0, dur }; }
  note(s, color = '#ffe08a') { this.msg = { text: s, color, t: 0 }; }
  close() {
    if (this.closing) return;
    this.closing = true;
    this.game.audio.sfx('ui_back');
    if (this.wheel) { this.wheel.destroy(); this.wheel = null; }
    this.game.popOverlay();
    const r = { bought: this.bought.slice(), changed: this.changed, line: this.lastLine };
    if (this.bought.length || this.changed) { try { pipReact(this.lastLine); } catch (e) { /* camp gone */ } }
    if (this.params.onClose) this.params.onClose(r);
  }
  /** Skin to DRAW for a wardrobe entry: 'default' of a hero with looks = that look's own base art (e.g. ARCHER 'f'). */
  drawSkin(hero, skin) { if (skin && skin !== 'default') return skin; const lk = profileLook(this.p, hero); return lk && lk !== 'default' ? lk : 'default'; }
  /** Shop cards (costumes) for the current filter. */
  shopCards() { return this.p ? shopList(this.p, { all: this.all }) : []; }
  /** Wardrobe looks of the selected hero: [{hero, skin, c (costume record or null for the original)}]. */
  looks() {
    if (!this.p || !this.hero) return [];
    const list = allCostumes();
    return wardrobeOf(this.p, this.hero).map((skin) => ({ hero: this.hero, skin, c: skin === 'default' ? null : list.find((x) => x.key === `${this.hero}:${skin}`) }));
  }
  items() { return this.tab === 'shop' ? this.shopCards() : this.looks(); }
  /** Grid rect of item i (null when scrolled out of view). */
  cardRect(i) {
    const G = GRID, row = Math.floor(i / G.cols) - this.scroll, col = i % G.cols;
    if (row < 0 || row >= G.rows) return null;
    return { x: G.x + col * (G.cw + G.gap), y: G.y + row * (G.ch + G.gap), w: G.cw, h: G.ch };
  }
  maxScroll() { return Math.max(0, Math.ceil(this.items().length / GRID.cols) - GRID.rows); }
  /** Keep item i visible. */
  reveal(i) {
    const row = Math.floor(i / GRID.cols);
    if (row < this.scroll) this.scroll = row; else if (row >= this.scroll + GRID.rows) this.scroll = row - GRID.rows + 1;
    this.scroll = clamp(this.scroll, 0, this.maxScroll());
  }
  setTab(id) {
    if (this.tab === id) return;
    this.tab = id; this.scroll = 0; this.focus = 'card:0'; this.tryOn = null;
    this.game.audio.sfx('ui_card', { vol: 0.6 });
  }
  /** The costume shown in the mirror: try-on > focused card > what the hero wears now. */
  mirrorLook() {
    if (this.tryOn) return this.tryOn;
    const m = /^(card|try):(\d+)$/.exec(this.focus || ''), it = m ? this.items()[+m[2]] : null;
    if (it) return this.tab === 'shop' ? { hero: it.hero, skin: it.skin, c: it } : { hero: it.hero, skin: it.skin, c: it.c };
    if (this.hero) { const sk = equippedSkin(this.p, this.hero) || 'default'; return { hero: this.hero, skin: sk, c: allCostumes().find((x) => x.key === `${this.hero}:${sk}`) || null }; }
    return null;
  }

  // ------------------------------------------------------------------ actions
  startTry(key, silent) {
    const c = allCostumes().find((x) => x.key === key);
    if (!c) return;
    this.tryOn = { hero: c.hero, skin: c.skin, c, t: 0 };
    if (!silent) { this.game.audio.sfx('im_sparkle', { vol: 0.6 }); this.say(pick(PIP_TRY_LINES), 2.6); }
    this.note(`Trying on: ${costumeName(c)}`, '#ffd0b8');
  }
  pickShop(i) {
    const c = this.shopCards()[i], g = this.game;
    if (!c) return;
    const st = costumeStatus(g, this.p, c);
    if (st === 'owned') { g.audio.sfx('ui_back', { vol: 0.6 }); this.say(pick(PIP_OWNED_LINES), 2.8); return; }
    if (st === 'exclusive') { g.audio.sfx('ui_back'); this.say(pick(PIP_EXCLUSIVE_LINES), 3); this.note('Exclusive: reach Pip Friendship Lv 4 first.', '#e0b0ff'); return; }
    if (st === 'offsale') { g.audio.sfx('ui_back'); this.note('This costume is not for sale right now.', '#ffb0a0'); return; }
    this.modal = { kind: 'buy', c }; this.focus = st === 'buy' ? 'yes' : 'no';
    g.audio.sfx('ui_card');
  }
  confirm() {
    const m = this.modal, g = this.game;
    if (!m) return;
    act(g, 'costume.buy', { key: m.c.key }, (r) => this.afterBuy(m, r));
  }
  afterBuy(m, r) {
    const g = this.game;
    if (!r.ok) {
      g.audio.sfx('ui_back'); this.note(r.msg, '#ffb0a0');
      if (r.reason === 'tokens') this.say(pick(PIP_SHORT_LINES));
      if (r.reason !== 'tokens') this.modal = null;
      return;
    }
    this.modal = null;
    this.bought.push(m.c.key);
    this.lastLine = pick(PIP_BUY_LINES); this.say(this.lastLine);
    this.cele = { c: m.c, t: 0, back: r.back };
    this.confetti(W / 2, 520, 100);
    g.audio.sfx('level_up', { vol: 0.8 }); g.audio.sfx('im_fanfare', { vol: 0.6 });
    this.focus = 'wear';
  }
  wear(hero, skin) {
    const g = this.game, r = equipCostume(g, this.p, hero, skin);
    if (!r.ok) { g.audio.sfx('ui_back'); this.note(r.msg, '#ffb0a0'); return false; }
    this.changed = true;
    this.lastLine = pick(skin === 'default' ? PIP_DEFAULT_LINES : PIP_EQUIP_LINES); this.say(this.lastLine, 3);
    const c = skin === 'default' ? null : allCostumes().find((x) => x.key === `${hero}:${skin}`);
    this.note(skin === 'default' ? 'Back to the original look.' : r.other ? r.msg : `Now wearing: ${costumeName(c)}`, r.other ? '#9ad0ff' : '#b8f07a');
    g.audio.sfx('im_sparkle', { vol: 0.7 }); g.audio.sfx('pickup', { vol: 0.6 });
    this.confetti(MIRROR.x + MIRROR.w / 2, MIRROR.y + MIRROR.h * 0.55, 40);
    return true;
  }
  /** Close the shop and open the CHANGE JOB screen (scenes/tutorial.js params.jobChange). */
  openJobChange() {
    const g = this.game;
    this.close();
    g.goto('tutorial', { jobChange: true, npc: 'pip' }, 'fade');
  }
  tip() {
    const r = claimTip(this.game, this.p);
    if (!r.ok) return;
    this.game.audio.sfx('pickup'); this.say(pick(PIP_TIP_LINES)); this.note(`+${r.n} Gold Tokens from Pip's style tip!`, '#ffe08a');
  }
  friendship() {
    const g = this.game;
    if (!g.scenes || !g.scenes.townbond) return;
    g.audio.sfx('ui_confirm', { vol: 0.7 });
    g.pushOverlay('townbond', { npc: 'pip' });
  }
  confetti(x, y, n = 60) {
    const cols = ['#ffd23f', '#ff6a9a', '#7fe0ff', '#b8f07a', '#ffffff', '#ff9a6a'];
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, sp = 400 + Math.random() * 700; this.fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 1.2 + Math.random() * 0.8, color: cols[i % cols.length], s: 4 + Math.random() * 5, grav: 1100 }); }
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    this.t += dt;
    if (this.bub) { this.bub.t += dt; if (this.bub.t > this.bub.dur) this.bub = null; }
    if (this.msg) { this.msg.t += dt; if (this.msg.t > 3.2) this.msg = null; }
    if (this.tryOn) this.tryOn.t += dt;
    for (const f of this.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += (f.grav || 380) * dt; f.vx *= 1 - dt * 1.2; }
    this.fx = this.fx.filter((f) => f.t < f.life);
    if (this.cele) this.cele.t += dt;
    if (!this.p) { if (this.t > 0.2) this.close(); return; }
    if (this.t < 0.15) return;
    const m = input.menuAny(), ptr = this.ptr.update(), bump = bumpers(this.pads);
    const steps = this.wheel ? this.wheel.take() : 0;
    if (this.cele) {
      if (this.cele.t > 0.6) {
        const els = this.els, hit = ptr.pick(els);
        if (ptr.click && hit >= 0) { this.focus = els[hit].id; els[hit].act(); return; }
        if (m.left || m.right) this.focus = this.focus === 'wear' ? 'later' : 'wear';
        if (m.confirm) { const el = els.find((e) => e.id === this.focus); if (el) el.act(); return; }
        if (m.back) { this.cele = null; return; }
      }
      return;
    }
    if (m.back) {
      if (this.modal) { this.modal = null; this.focus = 'card:0'; g.audio.sfx('ui_back'); }
      else if (this.tryOn) { this.tryOn = null; this.note('Try-on ended.', '#ffd0b8'); g.audio.sfx('ui_back', { vol: 0.6 }); }
      else this.close();
      return;
    }
    if (!this.modal) {
      if (bump) { this.setTab(TABS[(TABS.findIndex((x) => x.id === this.tab) + bump + TABS.length) % TABS.length].id); return; }
      if (input.pressedKey('KeyF') || padFace(this.pads, 'x')) { this.friendship(); return; }
      if (input.pressedKey('KeyT') || padFace(this.pads, 'y')) {
        const mm = /^(card|try):(\d+)$/.exec(this.focus || ''), it = mm && this.items()[+mm[2]];
        if (it && this.tab === 'shop') { this.startTry(it.key); return; }
      }
      if (steps) { this.scroll = clamp(this.scroll + Math.sign(steps), 0, this.maxScroll()); }
    }
    const els = this.els, hit = ptr.pick(els);
    if (ptr.moved && hit >= 0 && els[hit].id !== this.focus) this.focus = els[hit].id;
    if (ptr.click && hit >= 0) { this.focus = els[hit].id; if (els[hit].act) els[hit].act(); return; }
    const dir = m.up ? 'up' : m.down ? 'down' : m.left ? 'left' : m.right ? 'right' : null;
    if (dir) {
      // grid paging: moving past the visible rows scrolls the list
      const cm = /^card:(\d+)$/.exec(this.focus || '');
      if (cm && !this.modal && (dir === 'down' || dir === 'up')) {
        const n = this.items().length, j = +cm[1] + (dir === 'down' ? GRID.cols : -GRID.cols);
        if (j >= 0 && j < n) { this.reveal(j); this.focus = 'card:' + j; g.audio.sfx('ui_move', { vol: 0.5 }); return; }
      }
      const i = els.findIndex((e) => e.id === this.focus), j = navSpatial(els, i < 0 ? 0 : i, dir);
      if (j >= 0 && els[j] && els[j].id !== this.focus) { this.focus = els[j].id; g.audio.sfx('ui_move', { vol: 0.5 }); }
    }
    if (m.confirm) { const el = els.find((e) => e.id === this.focus); if (el && el.act) el.act(); }
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t, a = Math.min(1, t * 6);
    ctx.fillStyle = `rgba(10,4,8,${0.86 * a})`; ctx.fillRect(0, 0, W, H);
    const els = this.els = [];
    if (!this.p) return;
    ctx.save(); ctx.globalAlpha = a;
    panel(ctx, 70, 110, W - 140, 880, 'wood', { seed: 71 });
    this.drawBoutique(ctx);
    chunky(ctx, 'Fashion Shop', W / 2, 74, 58, { gradient: ['#fff3e0', ACCENT] });
    this.drawTabs(ctx, els);
    this.drawMirror(ctx);   // mirror first: its frame / drapes stay under Pip's perk text + Style Tip button
    this.drawPip(ctx, els);
    if (this.tab === 'shop') this.drawShop(ctx, els); else this.drawWardrobe(ctx, els);
    this.drawWallet(ctx);
    const cb = backButton(ctx, W - 70, 66, 32, this.focus === 'close');
    els.push(Object.assign({ id: 'close', act: () => this.close() }, cb));
    ctx.restore();
    this.drawFx(ctx);
    if (this.modal) { this.els.length = 0; this.drawModal(ctx, this.els); }
    if (this.cele) { this.els.length = 0; this.drawCele(ctx, this.els); }
    if (this.msg) {
      const mm = this.msg, al = clamp((3.2 - mm.t) / 0.4, 0, 1), s = tr(mm.text), w = Math.min(900, measure(ctx, s, 26, 'body', 800) + 60);
      ctx.save(); ctx.globalAlpha = al;
      ctx.fillStyle = 'rgba(20,12,8,0.92)'; roundRect(ctx, W / 2 - w / 2, 1000 - 30, w, 56, 20); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = mm.color; ctx.stroke();
      text(ctx, s, W / 2, 1000, { size: 26, font: 'body', weight: 800, color: mm.color, sw: 0, maxWidth: w - 30 });
      ctx.restore();
    }
    if (!this.modal && !this.cele && !this.els.some((e) => e.id === this.focus) && this.els.length) this.focus = (this.els.find((e) => /^card:/.test(e.id)) || this.els[0]).id;
    const hints = this.cele ? [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'OK']]
      : this.modal ? [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'Confirm'], [[anyTok('back')], 'Back']]
        : this.tab === 'shop' ? [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'Buy'], [['T'], 'Try on'], [['Q', 'E'], 'Tabs'], [['F'], 'Friendship'], [[anyTok('back')], this.tryOn ? 'Stop try-on' : 'Close']]
          : [[[anyTok('move')], 'Select'], [[anyTok('confirm')], 'Wear'], [['Q', 'E'], 'Tabs'], [['F'], 'Friendship'], [[anyTok('back')], 'Close']];
    hintRow(ctx, hints, { size: 22, y: 1050 });
  }
  /**
   * BOUTIQUE DECOR (user 2026-10-21 "ตกแต่งให้สวยงามขึ้น"): painted tent-boutique back wall (ui/fashion/backdrop: shelves of
   * folded cloth, hat stands, mannequins, bunting, lanterns) under a warm wash that keeps cards / prices readable, lantern
   * glow pools, slow drifting sparkle dust, a velvet curtain valance (ui/fashion/drapes) and a soft vignette. Every image is
   * optional: without the art it falls back to the old striped curtain wall.
   */
  drawBoutique(ctx) {
    const X = 100, Y = 140, BW = W - 200, BH = 820, t = this.t;
    ctx.save(); ctx.beginPath(); roundRect(ctx, X, Y, BW, BH, 18); ctx.clip();
    ctx.fillStyle = '#2a1416'; ctx.fillRect(X, Y, BW, BH);
    if (assets.has('ui/fashion/backdrop')) {   // cover-fit the painting into the inner wall
      const im = assets.img('ui/fashion/backdrop'), k = Math.max(BW / im.width, BH / im.height), iw = im.width * k, ih = im.height * k;
      ctx.drawImage(im, X + (BW - iw) / 2, Y + (BH - ih) / 2, iw, ih);
      // warm wash: darker behind the card grid (right) so names / prices stay readable, lighter behind Pip + the mirror
      const wash = ctx.createLinearGradient(X, 0, X + BW, 0);
      wash.addColorStop(0, 'rgba(30,10,14,0.30)'); wash.addColorStop(0.24, 'rgba(30,10,14,0.38)'); wash.addColorStop(0.32, 'rgba(30,10,14,0.58)'); wash.addColorStop(1, 'rgba(30,10,14,0.58)');
      ctx.fillStyle = wash; ctx.fillRect(X, Y, BW, BH);
    } else {   // fallback: striped curtain wall
      for (let x = X; x < X + BW; x += 64) { ctx.fillStyle = rgba('#5a1a24', (x / 64) % 2 ? 0.55 : 0.3); ctx.fillRect(x, Y, 32, BH); }
    }
    // lantern glow pools (gentle flicker)
    for (const [lx, ly, r, c] of [[300, 180, 260, '#ffb46a'], [860, 170, 220, '#ffc880'], [1400, 170, 220, '#ffc880'], [1760, 200, 240, '#ffb46a']]) {
      glow(ctx, lx, ly, r * (1 + Math.sin(t * 2.1 + lx) * 0.04), c, 0.22);
    }
    glow(ctx, 300, 700, 300, '#ffd8b0', 0.14);   // warm light pooling on the mirror corner
    // drifting sparkle dust (deterministic: no per-frame allocation)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) {
      const sx = X + ((i * 397.3 + t * (8 + (i % 5) * 3)) % BW), sy = Y + BH - ((i * 233.7 + t * (14 + (i % 7) * 4)) % BH);
      const tw = 0.5 + 0.5 * Math.sin(t * (1.4 + (i % 4) * 0.5) + i), s = 1.4 + (i % 3) * 0.9;
      ctx.fillStyle = rgba(i % 3 ? '#ffe6b0' : '#ffc0d8', 0.22 + 0.4 * tw);
      ctx.beginPath(); ctx.arc(sx, sy, s, 0, TAU); ctx.fill();
      if (i % 6 === 0) { ctx.fillRect(sx - s * 3 * tw, sy - 0.6, s * 6 * tw, 1.2); ctx.fillRect(sx - 0.6, sy - s * 3 * tw, 1.2, s * 6 * tw); }
    }
    ctx.restore();
    // soft vignette
    const vg = ctx.createRadialGradient(X + BW / 2, Y + BH / 2, BH * 0.45, X + BW / 2, Y + BH / 2, BW * 0.62);
    vg.addColorStop(0, 'rgba(10,2,6,0)'); vg.addColorStop(1, 'rgba(10,2,6,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(X, Y, BW, BH);
    ctx.restore();
    // gold inner trim line around the wall
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(232,184,96,0.75)'; roundRect(ctx, X + 4, Y + 4, BW - 8, BH - 8, 15); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,230,170,0.35)'; roundRect(ctx, X + 10, Y + 10, BW - 20, BH - 20, 12); ctx.stroke();
  }
  /** Velvet stage curtains framing the mirror (ui/fashion/drapes): swag over its top, tied-back curtains at its sides. */
  drawDrapes(ctx) {
    if (!assets.has('ui/fashion/drapes')) return;
    const M = MIRROR, im = assets.img('ui/fashion/drapes'), w = 440, h = w * im.height / im.width;
    ctx.drawImage(im, M.x + M.w / 2 - w / 2, M.y - 44, w, h);
  }
  /** Gold filigree corners + inner hairline on a card (shop / wardrobe). */
  cardTrim(ctx, x, y, w, h, col = '#e8b860') {
    ctx.save();
    ctx.lineWidth = 1.5; ctx.strokeStyle = rgba(col, 0.55); roundRect(ctx, x + 7, y + 7, w - 14, h - 14, 13); ctx.stroke();
    ctx.fillStyle = col; ctx.strokeStyle = '#3a1a08'; ctx.lineWidth = 1.5;
    for (const [cx, cy, sx, sy] of [[x + 8, y + 8, 1, 1], [x + w - 8, y + 8, -1, 1], [x + 8, y + h - 8, 1, -1], [x + w - 8, y + h - 8, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + sx * 22, cy, cx + sx * 26, cy + sy * 6); ctx.quadraticCurveTo(cx + sx * 12, cy + sy * 4, cx + sx * 4, cy + sy * 4);
      ctx.quadraticCurveTo(cx + sx * 4, cy + sy * 12, cx + sx * 6, cy + sy * 26); ctx.quadraticCurveTo(cx, cy + sy * 22, cx, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + sx * 7, cy + sy * 7, 3, 0, TAU); ctx.fillStyle = '#ff8ab0'; ctx.fill(); ctx.fillStyle = col;
    }
    ctx.restore();
  }
  /** Little display podium (rug) under a preview figure; ui/fashion/rug or a painted ellipse. */
  podium(ctx, cx, cy, w) {
    if (assets.has('ui/fashion/rug')) {
      const im = assets.img('ui/fashion/rug'), h = w * im.height / im.width;
      ctx.drawImage(im, cx - w / 2, cy - h * RUG_TOP, w, h);
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(cx, cy + 6, w / 2, w * 0.13, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#b06a3a'; ctx.beginPath(); ctx.ellipse(cx, cy + 2, w / 2, w * 0.13, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e07a9a'; ctx.beginPath(); ctx.ellipse(cx, cy, w / 2 - 6, w * 0.13 - 5, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#ffd890'; ctx.stroke();
  }
  drawTabs(ctx, els) {
    let x = 540;
    for (const tb of TABS) {
      const on = this.tab === tb.id, w = 230;
      const r = pillButton(ctx, tb.label, x, 168, w, 62, { color: on ? '#c2461c' : '#5a3a2a', sel: this.focus === 'tab:' + tb.id, size: 30 });
      if (on) { ctx.fillStyle = '#ffd23f'; roundRect(ctx, x + 30, 232, w - 60, 6, 3); ctx.fill(); }
      els.push(Object.assign({ id: 'tab:' + tb.id, act: () => this.setTab(tb.id) }, r));
      x += w + 18;
    }
    {   // CHANGE JOB (game/job_change.js): wear the costumes of another job
      const r = pillButton(ctx, 'Change Job', W - 560, 172, 330, 54, { color: '#8a4ac0', sel: this.focus === 'jobchange', size: 24 });
      els.push(Object.assign({ id: 'jobchange', act: () => this.openJobChange() }, r));
    }
  }
  /** Pip: portrait + name + perk + speech bubble (top of the left column). */
  drawPip(ctx, els) {
    const pk = pipPerkOf(this.p), x = 300, y = 248, r = 64;
    npcHead(ctx, PIP_ART.sprite(), x - 70, y, r, this.t, PIP.color);
    text(ctx, PIP.name, x + 10, y - 26, { size: 40, color: '#fff0e4', stroke: '#3a0a06', sw: 6, align: 'left' });
    text(ctx, `${PIP.title}  ·  Friendship Lv ${pk.lv}`, x + 10, y + 12, { size: 19, font: 'body', weight: 800, color: '#ffcdb8', stroke: '#2a0a06', sw: 4, align: 'left', maxWidth: 200 });
    const fr = pillButton(ctx, 'Friendship', x + 6, y + 36, 170, 44, { color: '#a8325a', sel: this.focus === 'friend', size: 20 });
    els.push(Object.assign({ id: 'friend', act: () => this.friendship() }, fr));
    text(ctx, PIP_PERK_TEXT[pk.lv], 300, 372, { size: 16, font: 'body', weight: 800, color: '#f0d8c8', sw: 0, maxWidth: 360 });
    if (canClaimTip(this.p)) {
      const tb = pillButton(ctx, `Style Tip +${pk.tip}`, 175, 396, 250, 46, { color: '#c08a10', sel: this.focus === 'tip', size: 22 });
      els.push(Object.assign({ id: 'tip', act: () => this.tip() }, tb));
    }
    if (this.bub) {
      const b = this.bub, pop = Math.min(1, b.t / 0.15) * (b.t < 0.15 ? 1.08 : 1);
      speechBubble(ctx, String(b.text).replace(/\{name\}/g, this.p.name), 330, y - r - 8, { size: 20, maxW: 330, pop: Math.max(0.2, pop), alpha: Math.min(1, (b.dur - b.t) / 0.3), fill: '#fff4ec', border: '#6a1a10' });
    }
  }
  /** The big mirror: the focused / tried-on costume worn by its hero. */
  drawMirror(ctx) {
    const M = MIRROR, cx = M.x + M.w / 2, cy = M.y + M.h / 2, t = this.t;
    ctx.save();
    // carved wooden frame + glass
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(cx + 6, cy + 10, M.w / 2 + 10, M.h / 2 + 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a5a2a'; ctx.beginPath(); ctx.ellipse(cx, cy, M.w / 2 + 12, M.h / 2 + 12, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#2a1408'; ctx.stroke();
    ctx.fillStyle = '#c89a4a'; ctx.beginPath(); ctx.ellipse(cx, cy, M.w / 2 + 2, M.h / 2 + 2, 0, 0, TAU); ctx.fill();
    const gr = ctx.createLinearGradient(M.x, M.y, M.x + M.w, M.y + M.h);
    gr.addColorStop(0, '#cfe8f0'); gr.addColorStop(0.55, '#8ab8c8'); gr.addColorStop(1, '#5a8aa0');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(cx, cy, M.w / 2 - 6, M.h / 2 - 6, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, M.w / 2 - 6, M.h / 2 - 6, 0, 0, TAU); ctx.clip();
    glow(ctx, cx, cy + 40, M.w * 0.6, '#ffffff', 0.35);
    glow(ctx, cx, M.y + 40, M.w * 0.55, '#ffe0b0', 0.3);   // warm spotlight from above
    const L = this.mirrorLook();
    this.podium(ctx, cx, M.y + M.h - 52, 230);   // display stage under the reflection
    if (L) {
      const walk = !!this.tryOn, k = this.tryOn ? easeOutBack(clamp(this.tryOn.t / 0.35, 0, 1)) : 1;
      drawLook(ctx, this.rig.mirror || (this.rig.mirror = {}), L.hero, this.drawSkin(L.hero, L.skin), cx, M.y + M.h - 52, 272 * k, walk ? t * 1.1 : t, walk);
      if (this.tryOn) {   // sparkles around the tried-on look
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 6; i++) { const a = t * 1.6 + i * 1.05, rx = cx + Math.cos(a) * 120, ry = cy + Math.sin(a * 1.3) * 150; glow(ctx, rx, ry, 18, '#fff2c8', 0.6); }
        ctx.restore();
      }
    }
    // glass shine
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.ellipse(cx - M.w * 0.22, cy - M.h * 0.22, 28, 120, 0.4, 0, TAU); ctx.fill();
    ctx.restore();
    if (assets.has('ui/fashion/mirror_frame')) {   // ornate gold frame over the carved wooden rim: its opening fits the glass
      const im = assets.img('ui/fashion/mirror_frame'), F = MIRROR_FRAME;
      const sx = (M.w + 4) / ((F.x1 - F.x0) * im.width), sy = (M.h + 4) / ((F.y1 - F.y0) * im.height);
      const fw = im.width * sx, fh = im.height * sy;
      ctx.drawImage(im, cx - fw * (F.x0 + F.x1) / 2, cy - fh * (F.y0 + F.y1) / 2, fw, fh);
    }
    this.drawDrapes(ctx);
    ctx.restore();
    if (L) {
      ctx.fillStyle = 'rgba(20,8,8,0.55)'; roundRect(ctx, cx - 190, M.y + M.h + 64, 380, 64, 16); ctx.fill();
      text(ctx, L.c ? costumeName(L.c) : 'Original look', cx, M.y + M.h + 82, { size: 26, color: '#fff6dc', stroke: '#1a0d06', sw: 5, maxWidth: M.w + 40 });
      text(ctx, `${L.c ? wearerLine(L.c) : heroLabel(L.hero)}${this.tryOn ? '  ·  TRY ON' : ''}`, cx, M.y + M.h + 110, { size: 18, font: 'body', weight: 800, color: this.tryOn ? '#ffd0b8' : '#d8c0a8', sw: 0 });
    }
  }
  /** Sun / Star / Moon balances (top right, under the close button row). */
  drawWallet(ctx) {
    const g = this.game, items = ['sun', 'star', 'moon'].map((c) => [c, walletOf(g, this.p, c)]);
    let x = W - 130;
    for (let i = items.length - 1; i >= 0; i--) {
      const [cur, n] = items[i], s = String(n), w = measure(ctx, s, 28, 'display') + 70;
      x -= w;
      ctx.fillStyle = 'rgba(16,8,6,0.85)'; roundRect(ctx, x, 40, w, 52, 26); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = rgba(COSTUME_CURRENCIES[cur].color, 0.75); ctx.stroke();
      curIcon(ctx, cur, x + 28, 66, 16);
      text(ctx, s, x + 52, 67, { size: 28, color: COSTUME_CURRENCIES[cur].color, sw: 5, align: 'left' });
      x -= 12;
    }
  }
  drawScrollbar(ctx, n) {
    const rows = Math.ceil(n / GRID.cols);
    if (rows <= GRID.rows) return;
    const x = GRID.x + GRID.cols * (GRID.cw + GRID.gap) - 4, y0 = GRID.y, hh = GRID.rows * (GRID.ch + GRID.gap) - GRID.gap;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, x, y0, 10, hh, 5); ctx.fill();
    const k = GRID.rows / rows, pos = this.scroll / Math.max(1, rows - GRID.rows);
    ctx.fillStyle = ACCENT; roundRect(ctx, x, y0 + (hh - hh * k) * pos, 10, hh * k, 5); ctx.fill();
  }
  drawShop(ctx, els) {
    const cards = this.shopCards();
    this.scroll = clamp(this.scroll, 0, this.maxScroll());
    if (!cards.length) {
      text(ctx, tr('No costumes in the shop yet.'), 1180, 520, { size: 36, color: '#ffe0c8', stroke: '#1a0d06', sw: 6 });
      return;
    }
    cards.forEach((c, i) => {
      const r = this.cardRect(i);
      if (!r) return;
      this.costumeCard(ctx, c, r, i);
      const tryR = { x: r.x + r.w - 104, y: r.y + 12, w: 92, h: 40 };
      els.push({ id: 'try:' + i, x: tryR.x, y: tryR.y, w: tryR.w, h: tryR.h, act: () => this.startTry(c.key) }, { id: 'card:' + i, x: r.x, y: r.y, w: r.w, h: r.h, act: () => this.pickShop(i) });
    });
    this.drawScrollbar(ctx, cards.length);
  }
  /** One shop card. */
  costumeCard(ctx, c, r, i) {
    const g = this.game, st = costumeStatus(g, this.p, c), pr = priceOf(this.p, c), foc = this.focus === 'card:' + i || this.focus === 'try:' + i;
    const dim = false, { x, y, w, h } = r;   // every card at full opacity (user 2026-10-21)
    ctx.save();
    if (foc) glow(ctx, x + w / 2, y + h / 2, w * 0.9, ACCENT, 0.4);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, x + 6, y + 10, w, h, 18); ctx.fill();
    const gr = ctx.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, st === 'owned' ? '#3a5a3a' : st === 'exclusive' ? '#4a2a6a' : '#7a3a2a'); gr.addColorStop(1, '#2a1410');
    ctx.fillStyle = gr; roundRect(ctx, x, y, w, h, 18); ctx.fill();
    ctx.lineWidth = foc ? 6 : 4; ctx.strokeStyle = foc ? '#ffd23f' : '#1a0d06'; ctx.stroke();
    this.cardTrim(ctx, x, y, w, h, st === 'exclusive' ? '#e0b0ff' : '#e8b860');
    ctx.save(); ctx.beginPath(); roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 14); ctx.clip();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + w / 2, y + h * 0.48, w * 0.55, dim ? '#808080' : '#ffd8b0', 0.25); ctx.globalCompositeOperation = 'source-over';
    this.podium(ctx, x + w / 2, y + h - 104, 170);
    drawLook(ctx, this.rig[c.key] || (this.rig[c.key] = {}), c.hero, c.skin, x + w / 2, y + h - 104, 190, this.t + i * 0.37, foc, { alpha: dim ? 0.55 : 1 });
    ctx.restore();
    if (dim) { ctx.fillStyle = 'rgba(10,6,4,0.35)'; roundRect(ctx, x, y, w, h, 18); ctx.fill(); }
    // badges (top-left)
    let bx = x + 12;
    const badge = (label, col, ink = '#ffffff') => { const bw = measure(ctx, label, 16, 'body', 900) + 22; ctx.fillStyle = col; roundRect(ctx, bx, y + 14, bw, 28, 14); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); text(ctx, label, bx + bw / 2, y + 29, { size: 16, font: 'body', weight: 900, color: ink, sw: 0 }); bx += bw + 6; };
    const rule = c.rule || {};
    if (rule.isNew && st !== 'owned') badge('NEW', '#e0306a');
    if (rule.bondOnly) badge('EXCLUSIVE', '#7a3ac0');
    if (!rule.onSale && st !== 'owned') badge('OFF SALE', '#6a6a6a');
    // try-on button (top-right)
    const tf = this.focus === 'try:' + i;
    ctx.fillStyle = tf ? '#ffd23f' : 'rgba(20,10,8,0.8)'; roundRect(ctx, x + w - 104, y + 12, 92, 40, 20); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
    text(ctx, 'Try on', x + w - 58, y + 33, { size: 18, font: 'body', weight: 900, color: tf ? '#3a1a08' : '#ffe0c8', sw: 0 });
    // name plate + price / status
    ctx.fillStyle = 'rgba(14,8,4,0.82)'; roundRect(ctx, x + 10, y + h - 96, w - 20, 86, 12); ctx.fill();
    text(ctx, costumeName(c), x + w / 2, y + h - 76, { size: 24, color: '#fff6dc', stroke: '#1a0d06', sw: 4, maxWidth: w - 30 });
    text(ctx, wearerLine(c), x + w / 2, y + h - 50, { size: 16, font: 'body', weight: 800, color: '#d8c0a8', sw: 0, maxWidth: w - 30 });
    const tagY = y + h - 26;
    const pill = (label, col, ink) => { const bw = Math.max(130, measure(ctx, label, 18, 'body', 900) + 30); ctx.fillStyle = col; roundRect(ctx, x + w / 2 - bw / 2, tagY - 15, bw, 30, 15); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); text(ctx, label, x + w / 2, tagY, { size: 18, font: 'body', weight: 900, color: ink, sw: 0 }); };
    if (st === 'owned' && !heroUnlocked(this.p, c.hero)) pill('IN WARDROBE', '#3a6ab0', '#eaf2ff');   // owned, another job
    else if (st === 'owned' && !fitsLook(this.p, c)) pill(c.look === 'f' ? 'FOR GIRL LOOK' : 'FOR BOY LOOK', '#3a6ab0', '#eaf2ff');   // owned, other look
    else if (st === 'owned') pill(equippedSkin(this.p, c.hero) === c.skin ? 'WEARING' : 'OWNED', '#2e9447', '#eaffe0');
    else if (st === 'exclusive') pill('Pip Friendship Lv 4', '#7a3ac0', '#f4e8ff');
    else if (st === 'offsale') pill('NOT FOR SALE', '#5a5048', '#e8dccc');
    else {
      priceTag(ctx, pr.currency, pr.cost, x + w / 2, tagY, 22, { align: 'center', color: st === 'short' ? '#ff9a8a' : '#fff4c8' });
      if (pr.disc) text(ctx, String(pr.base), x + w - 24, tagY, { size: 15, font: 'body', weight: 800, color: '#b8a888', sw: 0, align: 'right' });
    }
    ctx.restore();
  }
  drawWardrobe(ctx, els) {
    const hs = wardrobeHeroes(this.p);
    if (!hs.length) { text(ctx, tr('None of your heroes has costumes yet.'), 1180, 520, { size: 34, color: '#ffe0c8', stroke: '#1a0d06', sw: 6 }); return; }
    if (!this.hero || !hs.includes(this.hero)) this.hero = hs[0];
    // hero chips
    let x = GRID.x;
    const st = costumeState(this.p);
    text(ctx, 'Hero', GRID.x, 292, { size: 20, font: 'body', weight: 900, color: '#ffcdb8', sw: 0, align: 'left' });
    hs.slice(0, 8).forEach((h, i) => {
      const on = h === this.hero, foc = this.focus === 'hero:' + i, cx = x + 140 + i * 120, cy = 292;
      if (foc || on) glow(ctx, cx, cy, 70, on ? ACCENT : '#ffd23f', 0.35);
      heroHead(ctx, h, cx, cy, 38, { ring: on ? '#ffd23f' : foc ? '#ffe8a0' : '#6a4a3a' });
      const n = st.owned.filter((k) => splitKey(k)[0] === h).length;
      if (n) { ctx.fillStyle = '#c2461c'; ctx.beginPath(); ctx.arc(cx + 30, cy - 28, 14, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke(); text(ctx, String(n), cx + 30, cy - 27, { size: 16, font: 'body', weight: 900, color: '#fff', sw: 0 }); }
      els.push({ id: 'hero:' + i, x: cx - 44, y: cy - 44, w: 88, h: 88, act: () => { if (this.hero !== h) { this.hero = h; this.scroll = 0; this.focus = 'card:0'; this.game.audio.sfx('ui_card', { vol: 0.6 }); } } });
    });
    const looks = this.looks(), wearing = equippedSkin(this.p, this.hero) || 'default';
    const hl = (HEROES[this.hero] || {}).looks, lk = profileLook(this.p, this.hero);
    if (lk != null && Array.isArray(hl)) {   // per-look costumes: only this look's costumes are listed
      const ln = (hl.find((l) => l.id === lk) || {}).name || lk;
      text(ctx, `${lookTag(lk)}: ${ln}`, W - 150, 280, { size: 20, font: 'body', weight: 900, color: '#ffe08a', sw: 0, align: 'right', maxWidth: 300 });
      text(ctx, 'Change looks in the Heroes tent', W - 150, 306, { size: 16, font: 'body', weight: 800, color: '#d8c0a8', sw: 0, align: 'right', maxWidth: 300 });
    }
    const G0 = GRID.y, C0 = GRID.ch;
    GRID.y = 352; GRID.ch = 270;   // looks grid sits under the hero chips (two rows of shorter cards)
    try {
      this.scroll = clamp(this.scroll, 0, this.maxScroll());
      looks.forEach((L, i) => {
        const r = this.cardRect(i);
        if (!r) return;
        const rr = { x: r.x, y: r.y, w: r.w, h: r.h };
        this.lookCard(ctx, L, rr, i, L.skin === wearing);
        els.push({ id: 'card:' + i, x: rr.x, y: rr.y, w: rr.w, h: rr.h, act: () => { if (L.skin !== wearing) this.wear(this.hero, L.skin); } });
      });
      if (looks.length <= 1) text(ctx, tr('Nothing to wear yet: buy a costume in the Shop tab!'), GRID.x + 470, GRID.y + 140, { size: 24, font: 'body', weight: 800, color: '#ffd0b8', sw: 0, align: 'left', maxWidth: 820 });
      this.drawScrollbar(ctx, looks.length);
    } finally { GRID.y = G0; GRID.ch = C0; }
  }
  lookCard(ctx, L, r, i, wearing) {
    const foc = this.focus === 'card:' + i, { x, y, w, h } = r;
    ctx.save();
    if (foc) glow(ctx, x + w / 2, y + h / 2, w * 0.9, ACCENT, 0.4);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, x + 6, y + 10, w, h, 18); ctx.fill();
    const gr = ctx.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, wearing ? '#3a6a3a' : '#6a3a3a'); gr.addColorStop(1, '#2a1410');
    ctx.fillStyle = gr; roundRect(ctx, x, y, w, h, 18); ctx.fill();
    ctx.lineWidth = foc ? 6 : 4; ctx.strokeStyle = foc ? '#ffd23f' : wearing ? '#7fe07f' : '#1a0d06'; ctx.stroke();
    this.cardTrim(ctx, x, y, w, h, wearing ? '#a8f0a0' : '#e8b860');
    ctx.save(); ctx.beginPath(); roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 14); ctx.clip();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + w / 2, y + h * 0.42, w * 0.5, '#ffd8b0', 0.22); ctx.globalCompositeOperation = 'source-over';
    this.podium(ctx, x + w / 2, y + h - 84, 160);
    drawLook(ctx, this.rig['w:' + L.hero + ':' + L.skin] || (this.rig['w:' + L.hero + ':' + L.skin] = {}), L.hero, this.drawSkin(L.hero, L.skin), x + w / 2, y + h - 84, 176, this.t + i * 0.41, foc);
    ctx.restore();
    ctx.fillStyle = 'rgba(14,8,4,0.82)'; roundRect(ctx, x + 10, y + h - 76, w - 20, 66, 12); ctx.fill();
    text(ctx, L.c ? costumeName(L.c) : 'Original look', x + w / 2, y + h - 56, { size: 22, color: '#fff6dc', stroke: '#1a0d06', sw: 4, maxWidth: w - 30 });
    const label = wearing ? 'WEARING' : 'Wear', col = wearing ? '#2e9447' : '#c2461c', bw = 130;
    ctx.fillStyle = col; roundRect(ctx, x + w / 2 - bw / 2, y + h - 40, bw, 28, 14); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
    text(ctx, label, x + w / 2, y + h - 26, { size: 17, font: 'body', weight: 900, color: '#ffffff', sw: 0 });
    ctx.restore();
  }
  drawModal(ctx, els) {
    const m = this.modal, g = this.game, c = m.c;
    ctx.fillStyle = 'rgba(4,2,10,0.62)'; ctx.fillRect(0, 0, W, H);
    const w = 940, h = 480, x = W / 2 - w / 2, y = H / 2 - h / 2 - 20;
    panel(ctx, x, y, w, h, 'parchment', { seed: 73 });
    const INK = '#3a2210', pr = priceOf(this.p, c), have = walletOf(g, this.p, pr.currency), can = have >= pr.cost;
    ctx.save(); glow(ctx, x + 170, y + 230, 200, ACCENT, 0.35);
    ctx.fillStyle = '#5a2a20'; roundRect(ctx, x + 50, y + 50, 240, 350, 20); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#1a0d06'; ctx.stroke();
    ctx.beginPath(); roundRect(ctx, x + 54, y + 54, 232, 342, 18); ctx.clip();
    if (assets.has('ui/fashion/backdrop')) {   // a slice of the boutique wall behind the costume
      const im = assets.img('ui/fashion/backdrop'), bh = 342, bw = bh * im.width / im.height;
      ctx.drawImage(im, x + 170 - bw / 2, y + 54, bw, bh);
      ctx.fillStyle = 'rgba(40,14,18,0.35)'; ctx.fillRect(x + 54, y + 54, 232, 342);
    }
    glow(ctx, x + 170, y + 120, 170, '#ffe0b0', 0.3);
    this.podium(ctx, x + 170, y + 370, 200);
    drawLook(ctx, this.rig.modal || (this.rig.modal = {}), c.hero, c.skin, x + 170, y + 370, 270, this.t, true);
    ctx.restore();
    this.cardTrim(ctx, x + 50, y + 50, 240, 350);
    text(ctx, 'Buy this costume?', x + 330, y + 80, { size: 40, color: '#fff3c4', stroke: '#1a0d06', sw: 6, align: 'left', maxWidth: w - 370 });
    text(ctx, costumeName(c), x + 332, y + 132, { size: 30, font: 'body', weight: 900, color: INK, sw: 0, align: 'left', maxWidth: w - 370 });
    text(ctx, `for ${wearerLine(c)}`, x + 332, y + 168, { size: 20, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'left', maxWidth: w - 370 });
    text(ctx, 'Price', x + 332, y + 226, { size: 22, font: 'body', weight: 800, color: '#6a4a2a', sw: 0, align: 'left' });
    priceTag(ctx, pr.currency, pr.cost, x + 400, y + 226, 36);
    if (pr.disc) text(ctx, `(${pr.base} - ${Math.round(pr.disc * 100)}% Pip's friendship)`, x + 560, y + 228, { size: 18, font: 'body', weight: 800, color: '#a8325a', sw: 0, align: 'left' });
    text(ctx, `You have ${have} ${COSTUME_CURRENCIES[pr.currency].name}`, x + 332, y + 280, { size: 21, font: 'body', weight: 800, color: can ? '#2e7a3a' : '#b03020', sw: 0, align: 'left' });
    const back = pipPerkOf(this.p).back;
    if (back) text(ctx, `+${back} Star Tokens back (Pip's friendship)`, x + 332, y + 312, { size: 18, font: 'body', weight: 800, color: '#7a3ac0', sw: 0, align: 'left' });
    if (!canWearNow(this.p, c)) {   // another job / look: it waits in the wardrobe
      const why = !heroUnlocked(this.p, c.hero) ? 'Kept in your wardrobe until you have this job.' : c.look === 'f' ? 'Kept in your wardrobe until you switch to the girl look.' : 'Kept in your wardrobe until you switch to the boy look.';
      text(ctx, tr(why), x + 332, y + (back ? 340 : 312), { size: 19, font: 'body', weight: 800, color: '#2a5a9a', sw: 0, align: 'left', maxWidth: w - 370 });
    }
    const yr = pillButton(ctx, can ? 'Buy' : 'Not enough', x + 330, y + h - 110, 250, 74, { color: '#2e9447', sel: this.focus === 'yes', size: 32, disabled: !can });
    const nr = pillButton(ctx, 'Cancel', x + 600, y + h - 110, 220, 74, { color: '#8a5a3a', sel: this.focus === 'no', size: 30 });
    els.push(Object.assign({ id: 'yes', act: () => this.confirm() }, yr), Object.assign({ id: 'no', act: () => { this.modal = null; g.audio.sfx('ui_back'); this.focus = 'card:0'; } }, nr));
  }
  /** NEW COSTUME! celebration after a purchase (Wear it now / Later). */
  drawCele(ctx, els) {
    const cl = this.cele, c = cl.c, k = clamp(cl.t / 0.35, 0, 1), e = easeOutBack(k);
    ctx.save();
    ctx.fillStyle = `rgba(10,4,8,${0.9 * k})`; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + cl.t * 0.3;
      ctx.fillStyle = rgba(i % 2 ? '#ffd23f' : ACCENT, 0.1 * k);
      ctx.beginPath(); ctx.moveTo(W / 2, 480); ctx.lineTo(W / 2 + Math.cos(a - 0.08) * 1200, 480 + Math.sin(a - 0.08) * 1200); ctx.lineTo(W / 2 + Math.cos(a + 0.08) * 1200, 480 + Math.sin(a + 0.08) * 1200); ctx.closePath(); ctx.fill();
    }
    glow(ctx, W / 2, 480, 420, ACCENT, 0.5 * k); glow(ctx, W / 2, 480, 220, '#ffffff', 0.35 * k);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = k; this.podium(ctx, W / 2, 700, 340 * Math.max(0.2, e)); ctx.restore();
    drawLook(ctx, this.rig.cele || (this.rig.cele = {}), c.hero, c.skin, W / 2, 700, 380 * Math.max(0.2, e), cl.t, cl.t > 0.5);
    chunky(ctx, 'NEW COSTUME!', W / 2, 170, 86 * Math.max(0.3, e), { gradient: ['#fffbe0', ACCENT] });
    text(ctx, costumeName(c), W / 2, 772, { size: 56, color: '#fff6dc', stroke: '#1a0d06', sw: 8, alpha: k });
    text(ctx, `for ${wearerLine(c)}`, W / 2, 826, { size: 26, font: 'body', weight: 800, color: '#f0e0c0', stroke: '#1a0d06', sw: 4, alpha: k });
    if (cl.back) text(ctx, `+${cl.back} Star Tokens back from Pip`, W / 2, 862, { size: 22, font: 'body', weight: 800, color: '#e0c8ff', stroke: '#1a0d06', sw: 4, alpha: k });
    if (cl.t > 0.6) {
      // can wear now -> "Wear it now"; another look of an owned job -> "Saved" (set for that look); another job -> "Saved"
      const fit = canWearNow(this.p, c), mine = heroUnlocked(this.p, c.hero);
      const wr = pillButton(ctx, fit ? 'Wear it now' : 'Saved', W / 2 - 300, 900, 280, 70, { color: fit ? '#c2461c' : '#3a6ab0', sel: this.focus === 'wear', size: 30 });
      const lr = pillButton(ctx, 'Later', W / 2 + 20, 900, 280, 70, { color: '#5a3a2a', sel: this.focus === 'later', size: 30 });
      els.push(Object.assign({ id: 'wear', act: () => { this.cele = null; this.focus = 'card:0'; if (mine) { this.hero = c.hero; this.wear(c.hero, c.skin); } else this.note('Saved! Change your job to wear it.', '#9ad0ff'); } }, wr),
        Object.assign({ id: 'later', act: () => { this.cele = null; this.focus = 'card:0'; } }, lr));
    }
    ctx.restore();
  }
  drawFx(ctx) {
    ctx.save();
    for (const f of this.fx) {
      const a = 1 - f.t / f.life;
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.t * 8 + f.s); ctx.fillStyle = rgba(f.color, a); ctx.fillRect(-f.s, -f.s * 0.5, f.s * 2, f.s); ctx.restore();
    }
    ctx.restore();
  }
}
