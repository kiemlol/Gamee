// BATTLE PASS (V5.1, "Season 1 — Frost & Fireworks"): 100 levels, a FREE row and a PREMIUM row of rewards that scroll
// sideways, the current level marker + XP bar, Claim / Claim all, reward tooltips, celebrations (claim pops, hero /
// theme unlock banners, "PREMIUM UNLOCKED!"). Premium = 1 Star Token once per season (confirm dialog).
// Data + rules: src/data/battlepass.js; claiming / buying: game/inventory.js (claimBpReward, claimAllBp, buyBpPremium).
// Input: mouse (hover, click, wheel / drag = scroll), keyboard (arrows / WASD move, Enter claim, F claim all,
// P premium, Q / E page, Esc back) and gamepad (stick / D-pad, A claim, Y claim all, LB / RB page, B back).
// params {back: 'hub', level (scroll to)}
import { act } from '../game/acts.js';   // paid actions go through the server
import { heroDrawScale } from '../data/heroes.js';
import { T as descT } from './codex_text.js';   // descriptions: Thai in Thai mode (labels stay English)
import { W, H } from '../core/engine.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, panel, glow, vignette, roundRect, measure, rgba, drawSprite, drawShadow } from '../core/render.js';
import { Particles } from '../core/particles.js';
import { easeOutBack, easeOutCubic, clamp } from '../core/math.js';
import { activeProfile, loadProfiles } from '../game/profile.js';
import { buyBpPremium, claimBpReward, claimAllBp } from '../game/inventory.js';
import {
  BP_SEASON, BP_MAX, BP_HIGHLIGHTS, BP_XP, bpRewards, bpProgress, bpOf, claimState, countClaimable, rewardName, rewardDesc, classWeapon, bpSeasonCaption,
} from '../data/battlepass.js';
import { itemName, rollEquipment, makeRand, rarityOf, GOLD_ID, STAR_ID, MYTHIC_DROPS } from '../data/items.js';
/** V11 (user): what Lv 25 / 50 / 75 / 100 premium give while Mythic is off (data/battlepass.js noMythicRewards). */
const BIG_GEAR = MYTHIC_DROPS ? 'Mythic gear' : 'Legendary boxes';
import { HEROES } from '../data/heroes.js';
import { PETS } from '../data/pets.js';
import { drawPet } from '../game/pet.js';
import { screenBg, chunky, cream, ink, hintRow, anyTok, Pointer, lightRays, icon, INK, INK_SOFT } from './screens_ui.js';
import { itemTile, starToken, starPill, fmtGold, heroHead, wrapLines, heroInfo } from './hub_ui.js';
import { pillButton, backButton, wheel, bumpers, itemCard } from './hub_items.js';
import { Ambient, drawThemeThumb } from './hub_theme.js';

const COLW = 168, VIEW = { x: 262, w: 1626 };
const ROWS = { free: { y: 292, h: 230 }, premium: { y: 568, h: 256 } };
const STRIP_Y = 258;
const BACK = { x: 1858, y: 58, r: 36 };
const CTA = { x: 1316, y: 118, w: 470, h: 86 };
const CLAIM_ALL = { x: 1520, y: 884, w: 360, h: 78 };
const TRACKS = ['free', 'premium'];

/** Padlock badge (icons/hero_lock art, else a drawn lock). */
export function lockBadge(ctx, x, y, size, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha;
  if (assets.has('icons/hero_lock')) icon(ctx, 'icons/hero_lock', x, y, size);
  else {
    const s = size / 2;
    ctx.fillStyle = '#c2361c'; ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = s * 0.16; ctx.strokeStyle = '#e8e0d0'; ctx.beginPath(); ctx.arc(x, y - s * 0.12, s * 0.32, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#e8e0d0'; roundRect(ctx, x - s * 0.45, y - s * 0.12, s * 0.9, s * 0.62, s * 0.12); ctx.fill();
  }
  ctx.restore();
}

export default class BattlePassScene {
  constructor(game) {
    this.game = game; this.t = 0; this.left = false; this.sel = { level: 1, track: 'free' }; this.zone = 'cells';
    this.scroll = 0; this.scrollTo = 0; this.drag = null; this.msg = null; this.confirm = null; this.modal = null; this.modalQ = [];
    this.pops = []; this.bump = {}; this.padPrev = {};
    this.ptr = new Pointer(); this.parts = new Particles(); this.snow = new Ambient('christmas', { lights: false });
    this.previews = new Map();
  }
  enter(params = {}) {
    const g = this.game;
    loadProfiles(g);
    this.p = activeProfile(g);
    if (!this.p) { this.redirect = true; return; }
    g.audio.music('calm');
    this.back = params.back || 'hub';
    bpOf(this.p);
    const pr = bpProgress(this.p);
    // start on the first unclaimed ready cell, else the current level
    let start = pr.level;
    for (let L = 1; L <= pr.level; L++) if (claimState(this.p, L, 'free') === 'ready' || claimState(this.p, L, 'premium') === 'ready') { start = L; break; }
    if (params.level) start = clamp(+params.level | 0, 1, BP_MAX);
    this.sel = { level: start, track: claimState(this.p, start, 'free') === 'ready' || !bpOf(this.p).premium ? 'free' : 'premium' };
    this.scroll = this.scrollTo = this.clampScroll((start - 1) * COLW - VIEW.w * 0.3);
    this.wheel = wheel();
  }
  exit() { if (this.wheel) this.wheel.destroy(); }
  maxScroll() { return Math.max(0, BP_MAX * COLW - VIEW.w); }
  clampScroll(v) { return clamp(v, 0, this.maxScroll()); }
  colX(level) { return VIEW.x + (level - 1) * COLW - this.scroll; }
  cellRect(level, track) { const R = ROWS[track]; return { x: this.colX(level) + 8, y: R.y, w: COLW - 16, h: R.h }; }
  ensureVisible(level) {
    const x = (level - 1) * COLW;
    if (x < this.scrollTo + COLW * 0.5) this.scrollTo = this.clampScroll(x - COLW * 0.5);
    if (x + COLW > this.scrollTo + VIEW.w - COLW * 0.5) this.scrollTo = this.clampScroll(x + COLW - VIEW.w + COLW * 0.5);
  }
  note(s, color = '#ffe08a') { this.msg = { s, t: 2.8, color }; }
  leave() {
    if (this.left) return;
    this.left = true;
    this.game.audio.sfx('ui_back');
    this.game.goto(this.back, { from: 'battlepass' }, 'fade');
  }
  /** Deterministic preview of a Mythic gear reward (stats shown in the tooltip; the real roll happens on claim). */
  preview(r, level) {
    const key = level + ':' + r.gear;
    if (!this.previews.has(key)) {
      const base = r.gear === 'class' ? classWeapon((HEROES[this.p.heroId] || {}).class) : r.gear;
      const pv = rollEquipment(makeRand(level * 7919), { base }); this.previews.set(key, pv ? Object.assign(pv, { preview: true }) : null);   // NO_OLD_GEAR: null
    }
    return this.previews.get(key);
  }

  // ------------------------------------------------------------------ actions
  claim(level, track) {
    const g = this.game, st = claimState(this.p, level, track);
    if (st === 'claimed') { g.audio.sfx('ui_back', { vol: 0.5 }); this.note('Already claimed.'); return; }
    if (st === 'level') { g.audio.sfx('ui_back', { vol: 0.5 }); this.note(`Reach Battle Pass Lv ${level} first!`, '#ffb0a0'); this.shake(level, track); return; }
    if (st === 'premium') { g.audio.sfx('ui_back', { vol: 0.5 }); this.note('Premium reward — unlock Premium for 1 Star Token!', '#e0b0ff'); this.shake(level, track); return; }
    const r = claimBpReward(g, this.p, level, track);
    if (!r.ok) { g.audio.sfx('ui_back'); this.note(r.reason === 'full' ? 'Your bag is full! Make some room in the Inventory.' : 'Cannot claim that.', '#ffb0a0'); return; }
    this.celebrate([{ level, track }], r.got, r.unlocks);
  }
  claimAll() {
    const g = this.game;
    if (!countClaimable(this.p)) { g.audio.sfx('ui_back', { vol: 0.5 }); this.note('Nothing to claim right now — win rooms to earn BP XP!', '#ffb0a0'); return; }
    const r = claimAllBp(g, this.p);
    if (!r.ok) { g.audio.sfx('ui_back'); this.note(r.full ? 'Your bag is full! Make some room in the Inventory.' : 'Nothing to claim.', '#ffb0a0'); return; }
    this.celebrate(r.cells, r.got, r.unlocks);
    if (r.full) this.note('Bag full — some rewards are still waiting.', '#ffb0a0');
    else this.note(`${r.n} reward${r.n > 1 ? 's' : ''} claimed!`, '#b8f07a');
    if (r.got.length > 2) this.modalQ.unshift({ kind: 'summary', got: r.got, t: 0 });
  }
  celebrate(cells, got, unlocks) {
    const g = this.game;
    g.audio.sfx('pickup', { vol: 0.8 }); g.audio.sfx('blessing', { vol: 0.5 });
    cells.slice(0, 12).forEach((c, i) => {
      const r = this.cellRect(c.level, c.track);
      if (r.x + r.w < VIEW.x || r.x > VIEW.x + VIEW.w) return;
      this.parts.burst('confetti', r.x + r.w / 2, r.y + r.h / 2, 26, { r: 60 });
      this.parts.burst('spark', r.x + r.w / 2, r.y + r.h / 2, 14, { r: 30 });
      this.pops.push({ level: c.level, track: c.track, t: -i * 0.05 });
    });
    for (const u of unlocks || []) this.modalQ.push(Object.assign({ kind: u.hero ? 'hero' : 'theme', t: 0 }, u));
    if (cells.length === 1 && got && got.length && !(unlocks || []).length) this.note(`+ ${got.map((e) => this.gotName(e)).join(', ')}`, '#b8f07a');
  }
  gotName(e) {
    if (e.base) return `${itemName(e)} (${rarityOf(e).name})`;
    if (e.hero) return heroInfo(e.hero).name;
    if (e.theme) return 'Sakura Christmas';
    if (e.pet) return `${(PETS[e.pet] || {}).name || e.pet} copy`;
    if (e.id === GOLD_ID) return `${fmtGold(e.n)} Gold Token${e.n > 1 ? 's' : ''}`;
    if (e.id === STAR_ID) return `${e.n} Star Token${e.n > 1 ? 's' : ''}`;
    return `${e.n > 1 ? e.n + 'x ' : ''}${itemName(e.id)}`;
  }
  shake(level, track) { this.shakeCell = { level, track, t: 0.4 }; }
  openPremium() {
    const g = this.game;
    if (bpOf(this.p).premium) { g.audio.sfx('ui_back', { vol: 0.5 }); this.note('Premium is already active. Enjoy!', '#ffe08a'); return; }
    this.confirm = { t: 0, sel: 1, rects: [] };
    g.audio.sfx('ui_card');
  }
  doBuyPremium() {
    this.confirm = null;
    act(this.game, 'bp.buy', {}, (r) => this.afterBuyPremium(r));
  }
  afterBuyPremium(r) {
    const g = this.game;
    if (!r.ok) { g.audio.sfx('ui_back'); this.note(r.reason === 'stars' ? 'Not enough Star Tokens! Get them from daily rewards, expeditions and the Battle Pass.' : 'Premium is already active.', '#ffb0a0'); return; }
    g.audio.sfx('level_up', { vol: 0.8 }); g.audio.sfx('blessing', { vol: 0.6 });
    this.parts.burst('confetti', CTA.x + CTA.w / 2, CTA.y + CTA.h / 2, 60, { r: 140 });
    this.unlockT = 0;
    this.modalQ.push({ kind: 'premium', t: 0 });
    this.sel = { level: 1, track: 'premium' }; this.zone = 'cells'; this.ensureVisible(1);
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    if (this.redirect) { this.redirect = false; g.goto('profile', { mode: 'select', back: 'title' }, 'none'); return; }
    if (!this.p) return;
    this.t += dt;
    this.parts.update(dt); this.snow.update(dt);
    if (this.unlockT != null) this.unlockT += dt;
    for (const pp of this.pops) pp.t += dt;
    this.pops = this.pops.filter((pp) => pp.t < 0.8);
    if (this.shakeCell) { this.shakeCell.t -= dt; if (this.shakeCell.t <= 0) this.shakeCell = null; }
    if (this.msg) { this.msg.t -= dt; if (this.msg.t <= 0) this.msg = null; }
    this.scroll += (this.scrollTo - this.scroll) * Math.min(1, dt * 12);
    if (this.left || this.t < 0.15) return;
    const m = input.menuAny(), p = this.ptr.update();
    if (!this.modal && this.modalQ.length) { this.modal = this.modalQ.shift(); this.modal.t = 0; if (this.modal.kind !== 'summary') g.audio.sfx('level_up', { vol: 0.7 }); }
    if (this.modal) {
      this.modal.t += dt;
      if (this.modal.t > 0.45 && (m.confirm || m.back || p.click)) { this.modal = null; g.audio.sfx('ui_confirm'); }
      return;
    }
    if (this.confirm) { this.updateConfirm(m, p, dt); return; }
    const pad = this.padButtons();
    // paging / wheel / drag
    const bd = bumpers(this.bump);
    if (bd) { this.scrollTo = this.clampScroll(this.scrollTo + bd * COLW * 8); this.sel.level = clamp(this.sel.level + bd * 8, 1, BP_MAX); g.audio.sfx('ui_move'); }
    const steps = this.wheel ? this.wheel.take() : 0;
    if (steps) this.scrollTo = this.clampScroll(this.scrollTo + steps * COLW * 1.5);
    const mouse = input.mouse;
    const inTracks = p.x >= VIEW.x && p.x <= VIEW.x + VIEW.w && p.y >= STRIP_Y - 30 && p.y <= ROWS.premium.y + ROWS.premium.h;
    if (mouse.down && inTracks && !this.drag) this.drag = { x: p.x, s: this.scrollTo, moved: false };
    if (this.drag) {
      if (!mouse.down) this.drag = null;
      else if (Math.abs(p.x - this.drag.x) > 8) { this.drag.moved = true; this.scrollTo = this.scroll = this.clampScroll(this.drag.s - (p.x - this.drag.x)); }
    }
    // keys
    if (input.pressedKey('KeyF') || pad.y) { this.claimAll(); return; }
    if (input.pressedKey('KeyP')) { this.openPremium(); return; }
    if (m.back) { this.leave(); return; }
    // pointer hover / click
    const hit = this.hitTest(p);
    if (p.moved && hit) { if (hit.cell) { this.sel = hit.cell; this.zone = 'cells'; } else this.zone = hit.zone; }
    if (p.click && !(this.drag && this.drag.moved)) {
      if (hit && hit.cell) { this.sel = hit.cell; this.zone = 'cells'; this.claim(hit.cell.level, hit.cell.track); return; }
      if (hit && hit.zone === 'premium') { this.openPremium(); return; }
      if (hit && hit.zone === 'claimall') { this.claimAll(); return; }
      if (hit && hit.zone === 'back') { this.leave(); return; }
      if (hit && hit.zone === 'scrollbar') { this.scrollTo = this.clampScroll(((p.x - VIEW.x) / VIEW.w) * BP_MAX * COLW - VIEW.w / 2); return; }
    }
    // directional focus
    if (this.zone === 'cells') {
      let { level, track } = this.sel;
      if (m.left) level = Math.max(1, level - 1);
      if (m.right) level = Math.min(BP_MAX, level + 1);
      if (m.up) { if (track === 'premium') track = 'free'; else { this.zone = 'premium'; g.audio.sfx('ui_move'); } }
      if (m.down) { if (track === 'free') track = 'premium'; else { this.zone = 'claimall'; g.audio.sfx('ui_move'); } }
      if (level !== this.sel.level || track !== this.sel.track) { this.sel = { level, track }; this.ensureVisible(level); g.audio.sfx('ui_move', { vol: 0.5 }); }
      if (m.confirm) this.claim(this.sel.level, this.sel.track);
    } else if (this.zone === 'premium') {
      if (m.down) { this.zone = 'cells'; this.sel.track = 'free'; g.audio.sfx('ui_move'); }
      if (m.right) { this.zone = 'back'; g.audio.sfx('ui_move'); }
      if (m.confirm) this.openPremium();
    } else if (this.zone === 'claimall') {
      if (m.up) { this.zone = 'cells'; this.sel.track = 'premium'; g.audio.sfx('ui_move'); }
      if (m.confirm) this.claimAll();
    } else if (this.zone === 'back') {
      if (m.left || m.down) { this.zone = 'premium'; g.audio.sfx('ui_move'); }
      if (m.confirm) this.leave();
    }
  }
  padButtons() {
    const out = { y: false };
    for (let i = 0; i < 4; i++) {
      const gp = input.pads && input.pads[i];
      if (!gp) continue;
      const bt = gp.buttons && gp.buttons[3], down = !!(bt && (bt.pressed || bt.value > 0.5));
      if (down && !this.padPrev[i]) out.y = true;
      this.padPrev[i] = down;
    }
    return out;
  }
  hitTest(p) {
    const inR = (r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    if (inR({ x: BACK.x - BACK.r, y: BACK.y - BACK.r, w: BACK.r * 2, h: BACK.r * 2 })) return { zone: 'back' };
    if (inR(CTA)) return { zone: 'premium' };
    if (inR(CLAIM_ALL)) return { zone: 'claimall' };
    if (inR({ x: VIEW.x, y: 836, w: VIEW.w, h: 26 })) return { zone: 'scrollbar' };
    if (p.x < VIEW.x || p.x > VIEW.x + VIEW.w) return null;
    for (const track of TRACKS) {
      const R = ROWS[track];
      if (p.y < R.y || p.y > R.y + R.h) continue;
      const level = Math.floor((p.x - VIEW.x + this.scroll) / COLW) + 1;
      if (level >= 1 && level <= BP_MAX) return { cell: { level, track } };
    }
    return null;
  }
  updateConfirm(m, p) {
    const c = this.confirm, g = this.game;
    c.t += 1 / 60;
    if (m.left || m.right) { c.sel = 1 - c.sel; g.audio.sfx('ui_move'); }
    if (p.moved) { const k = c.rects.findIndex((r) => p.in(r.r)); if (k >= 0) c.sel = c.rects[k].i; }
    if (m.back) { this.confirm = null; g.audio.sfx('ui_back'); return; }
    let go = m.confirm && c.t > 0.15;
    if (p.click) { const k = c.rects.findIndex((r) => p.in(r.r)); if (k >= 0) { c.sel = c.rects[k].i; go = true; } else { this.confirm = null; return; } }
    if (go) { if (c.sel === 1) this.doBuyPremium(); else { this.confirm = null; g.audio.sfx('ui_back'); } }
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    const t = this.t;
    screenBg(ctx, assets.has('bg/camp_sakura_fest4') ? 'bg/camp_sakura_fest4' : 'bg/arena_camp_sakura_bright', 0.62, { zoom: 1.08, tint: '#0a0a24' });
    this.snow.render(ctx);
    vignette(ctx, 0.55);
    if (!this.p) return;
    const k = easeOutCubic(clamp(t / 0.3, 0, 1));
    ctx.save(); ctx.globalAlpha = k;
    this.renderHeader(ctx);
    this.renderTracks(ctx);
    this.renderFooter(ctx);
    ctx.restore();
    this.parts.render(ctx);
    if (this.msg) {
      const a = Math.min(1, this.msg.t * 3), w = measure(ctx, this.msg.s, 28, 'body', 800) + 60;
      ctx.save(); ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(16,8,6,0.92)'; roundRect(ctx, W / 2 - w / 2, 214, w, 52, 26); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = this.msg.color; ctx.stroke();
      text(ctx, this.msg.s, W / 2, 241, { size: 26, font: 'body', weight: 800, color: this.msg.color, sw: 0, maxWidth: W - 120 });
      ctx.restore();
    }
    if (this.confirm) this.renderConfirm(ctx);
    if (this.modal) this.renderModal(ctx);
    const pad = input.lastKind === 'pad';
    const hints = this.modal ? [[[anyTok('confirm')], 'OK']] : this.confirm ? [[[anyTok('move')], 'Choose'], [[anyTok('confirm')], 'OK'], [[anyTok('back')], 'Cancel']]
      : [[[anyTok('move')], 'Move'], [[anyTok('confirm')], 'Claim'], [[pad ? 'Y' : 'F'], 'Claim all'], [[pad ? 'LB' : 'Q', '/', pad ? 'RB' : 'E'], 'Page'], [[anyTok('back')], 'Camp']];
    hintRow(ctx, hints, { y: H - 26, size: 22 });
  }

  renderHeader(ctx) {
    const t = this.t, p = this.p, pr = bpProgress(p), b = bpOf(p);
    // title plate
    panel(ctx, 24, 14, 560, 196, 'wood', { seed: 81 });
    icon(ctx, 'icons/bp_ticket', 96, 82, 104, 'star', '#ffd23f');
    chunky(ctx, 'BATTLE PASS', 352, 70, 58, { gradient: ['#fff8d8', '#ffd76a'], maxWidth: 400 });
    text(ctx, bpSeasonCaption(), 352, 122, { size: 24, font: 'body', weight: 800, color: '#ffe8c0', stroke: '#1a0d06', sw: 4, maxWidth: 420 });   // 'Season 3  ·  12 d left' (season rollover)
    text(ctx, '100 levels  ·  Free & Premium rewards', 352, 160, { size: 19, font: 'body', weight: 700, italic: true, color: '#e6d4ab', sw: 0 });
    // level badge + XP bar
    const bx = 612, by = 18;
    ctx.fillStyle = 'rgba(16,8,6,0.78)'; roundRect(ctx, bx, by, 680, 186, 26); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,210,140,0.5)'; ctx.stroke();
    const pulse = 1 + Math.sin(t * 3) * 0.03;
    ctx.save(); ctx.translate(bx + 92, by + 92); ctx.scale(pulse, pulse);
    glow(ctx, 0, 0, 110, '#ffb84a', 0.35);
    icon(ctx, 'icons/bp_level', 0, 0, 148, 'star', '#ffb84a');
    ctx.restore();
    text(ctx, String(pr.level), bx + 92, by + 102, { size: 50, color: '#fff8e0', stroke: '#3a1a04', sw: 8 });
    text(ctx, 'LEVEL', bx + 92, by + 162, { size: 20, color: '#ffe08a', stroke: '#1a0d06', sw: 4 });
    text(ctx, pr.max ? 'MAX LEVEL!' : `Next level: ${fmtGold(pr.into)} / ${fmtGold(pr.need)} XP`, bx + 190, by + 46, { size: 28, color: '#ffe08a', stroke: '#1a0d06', sw: 5, align: 'left' });
    const barX = bx + 190, barY = by + 74, barW = 460, barH = 30;
    ctx.fillStyle = '#10202a'; roundRect(ctx, barX, barY, barW, barH, barH / 2); ctx.fill();
    const fw = Math.max(barH, barW * pr.frac);
    const gr = ctx.createLinearGradient(barX, 0, barX + barW, 0); gr.addColorStop(0, '#5ab8ff'); gr.addColorStop(1, '#b86aff');
    if (pr.frac > 0) { ctx.fillStyle = gr; roundRect(ctx, barX, barY, fw, barH, barH / 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; roundRect(ctx, barX + 6, barY + 4, Math.max(0, fw - 12), barH * 0.32, 6); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#06121a'; roundRect(ctx, barX, barY, barW, barH, barH / 2); ctx.stroke();
    text(ctx, `Total ${fmtGold(pr.xp)} XP`, barX, by + 128, { size: 21, font: 'body', weight: 800, color: '#bfefff', sw: 0, align: 'left' });
    const ready = countClaimable(p);
    text(ctx, ready ? `${ready} reward${ready > 1 ? 's' : ''} ready!` : 'All caught up', barX + barW, by + 128, { size: 21, font: 'body', weight: 800, color: ready ? '#b8f07a' : '#c8b898', sw: 0, align: 'right' });
    text(ctx, `+${BP_XP.room.battle} / room  ·  +${BP_XP.room.boss} / boss  ·  +${BP_XP.victory} victory  ·  +${BP_XP.daily} first win of the day  ·  Hard x1.25, Extreme x1.5`, barX, by + 164, { size: 15, font: 'body', weight: 700, italic: true, color: '#c8b898', sw: 0, align: 'left', maxWidth: barW });
    // stars + back
    starPill(ctx, p.stars || 0, 1316, 60);
    const bh = this.zone === 'back' || this.ptr.in({ x: BACK.x - BACK.r, y: BACK.y - BACK.r, w: BACK.r * 2, h: BACK.r * 2 });
    backButton(ctx, BACK.x, BACK.y, BACK.r, bh);
    // premium CTA / status
    const hot = (this.zone === 'premium') || this.ptr.in(CTA);
    if (!b.premium) {
      const s = hot ? 1.04 : 1 + Math.sin(t * 4) * 0.012;
      ctx.save(); ctx.translate(CTA.x + CTA.w / 2, CTA.y + CTA.h / 2); ctx.scale(s, s); ctx.translate(-(CTA.x + CTA.w / 2), -(CTA.y + CTA.h / 2));
      glow(ctx, CTA.x + CTA.w / 2, CTA.y + CTA.h / 2, 300, '#c87aff', hot ? 0.45 : 0.28);
      const g2 = ctx.createLinearGradient(CTA.x, CTA.y, CTA.x, CTA.y + CTA.h);
      g2.addColorStop(0, '#9a5aff'); g2.addColorStop(1, '#5a1aa8');
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, CTA.x + 4, CTA.y + 6, CTA.w, CTA.h, 26); ctx.fill();
      ctx.fillStyle = g2; roundRect(ctx, CTA.x, CTA.y, CTA.w, CTA.h, 26); ctx.fill();
      ctx.lineWidth = hot ? 5 : 3.5; ctx.strokeStyle = hot ? '#ffd23f' : '#ffe08a'; ctx.stroke();
      icon(ctx, 'icons/bp_premium', CTA.x + 52, CTA.y + CTA.h / 2, 76, 'star', '#ffd23f');
      text(ctx, 'UNLOCK PREMIUM', CTA.x + 98, CTA.y + 32, { size: 32, color: '#fff8e0', gradient: ['#ffffff', '#ffe27a'], stroke: '#2a0a4a', sw: 6, align: 'left' });
      text(ctx, `Liu Bei · Sakura Christmas · ${BIG_GEAR}`, CTA.x + 98, CTA.y + 64, { size: 18, font: 'body', weight: 800, color: '#f0d8ff', sw: 0, align: 'left', maxWidth: 270 });
      ctx.fillStyle = '#2a0a4a'; roundRect(ctx, CTA.x + CTA.w - 100, CTA.y + 20, 84, 46, 23); ctx.fill();
      starToken(ctx, CTA.x + CTA.w - 74, CTA.y + 43, 16);
      text(ctx, String(BP_SEASON.premiumPrice), CTA.x + CTA.w - 42, CTA.y + 44, { size: 28, color: '#f0d8ff', sw: 0 });
      ctx.restore();
    } else {
      glow(ctx, CTA.x + CTA.w / 2, CTA.y + CTA.h / 2, 260, '#ffd23f', 0.22 + Math.sin(t * 2) * 0.05);
      const g2 = ctx.createLinearGradient(CTA.x, CTA.y, CTA.x + CTA.w, CTA.y + CTA.h);
      g2.addColorStop(0, '#ffe27a'); g2.addColorStop(0.5, '#ffb020'); g2.addColorStop(1, '#ffe27a');
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, CTA.x + 4, CTA.y + 6, CTA.w, CTA.h, 26); ctx.fill();
      ctx.fillStyle = g2; roundRect(ctx, CTA.x, CTA.y, CTA.w, CTA.h, 26); ctx.fill();
      ctx.lineWidth = hot ? 5 : 3; ctx.strokeStyle = '#7a4a06'; ctx.stroke();
      icon(ctx, 'icons/bp_premium', CTA.x + 52, CTA.y + CTA.h / 2, 76, 'star', '#ffd23f');
      text(ctx, 'PREMIUM ACTIVE', CTA.x + 98, CTA.y + 34, { size: 32, color: '#5a2a04', sw: 0, align: 'left' });
      text(ctx, 'Every premium reward is yours to claim!', CTA.x + 98, CTA.y + 64, { size: 18, font: 'body', weight: 800, color: '#6a3a08', sw: 0, align: 'left', maxWidth: 350 });
    }
  }

  renderTracks(ctx) {
    const t = this.t, p = this.p, pr = bpProgress(p), b = bpOf(p);
    // row labels
    const lab = (track, y, h) => {
      const prem = track === 'premium';
      panel(ctx, 26, y, 222, h, prem ? 'wood' : 'dark', { seed: prem ? 83 : 82, alpha: 0.95 });
      icon(ctx, prem ? 'icons/bp_premium' : 'icons/bp_free', 137, y + h / 2 - 34, prem ? 110 : 96, 'star', '#ffd23f');
      text(ctx, prem ? 'PREMIUM' : 'FREE', 137, y + h / 2 + 46, { size: prem ? 32 : 34, color: prem ? '#ffe27a' : '#dff8ff', gradient: prem ? ['#fff8d8', '#ffb020'] : null, stroke: '#1a0d06', sw: 6 });
      if (prem && !b.premium) { lockBadge(ctx, 210, y + 34, 50); text(ctx, 'Locked', 137, y + h / 2 + 84, { size: 19, font: 'body', weight: 800, color: '#f0c8ff', sw: 0 }); }
      else if (prem) text(ctx, 'Unlocked!', 137, y + h / 2 + 84, { size: 19, font: 'body', weight: 800, color: '#ffe08a', sw: 0 });
      else text(ctx, 'For everyone', 137, y + h / 2 + 84, { size: 19, font: 'body', weight: 800, color: '#bfefff', sw: 0 });
    };
    lab('free', ROWS.free.y, ROWS.free.h);
    lab('premium', ROWS.premium.y, ROWS.premium.h);
    // track backdrop
    ctx.fillStyle = 'rgba(10,8,20,0.55)'; roundRect(ctx, VIEW.x - 6, STRIP_Y - 34, VIEW.w + 12, ROWS.premium.y + ROWS.premium.h - STRIP_Y + 46, 20); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.rect(VIEW.x, STRIP_Y - 40, VIEW.w, ROWS.premium.y + ROWS.premium.h - STRIP_Y + 60); ctx.clip();
    const first = Math.max(1, Math.floor(this.scroll / COLW) + 1), last = Math.min(BP_MAX, first + Math.ceil(VIEW.w / COLW) + 1);
    // progress strip: line + level nodes
    const lineY = STRIP_Y;
    ctx.fillStyle = '#20182e'; ctx.fillRect(VIEW.x, lineY - 7, VIEW.w, 14);
    const curX = this.colX(pr.level) + COLW / 2 + (pr.max ? 0 : pr.frac * COLW);
    const g3 = ctx.createLinearGradient(VIEW.x, 0, curX, 0); g3.addColorStop(0, '#5ab8ff'); g3.addColorStop(1, '#ffd23f');
    if (curX > VIEW.x) { ctx.fillStyle = g3; ctx.fillRect(VIEW.x, lineY - 7, Math.min(VIEW.w, curX - VIEW.x), 14); }
    for (let L = first; L <= last; L++) {
      const cx = this.colX(L) + COLW / 2, reached = L <= pr.level, isCur = L === pr.level;
      const r = isCur ? 25 : 20;
      if (isCur) glow(ctx, cx, lineY, 70, '#ffd23f', 0.45 + Math.sin(t * 5) * 0.1);
      ctx.beginPath(); ctx.arc(cx, lineY, r, 0, Math.PI * 2);
      ctx.fillStyle = reached ? (isCur ? '#ffb020' : '#3a7ad0') : '#2a2438'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = reached ? '#fff3c4' : '#6a5a7a'; ctx.stroke();
      text(ctx, String(L), cx, lineY + 1, { size: L >= 100 ? 17 : 20, color: reached ? '#ffffff' : '#a898b8', stroke: '#1a0d06', sw: 3 });
    }
    // cells
    for (const track of TRACKS) for (let L = first; L <= last; L++) this.renderCell(ctx, L, track);
    // current level marker (both rows)
    const mx = this.colX(pr.level) + COLW / 2;
    if (mx > VIEW.x - 40 && mx < VIEW.x + VIEW.w + 40) {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(t * 4) * 0.15;
      const gl = ctx.createLinearGradient(0, ROWS.free.y, 0, ROWS.premium.y + ROWS.premium.h);
      gl.addColorStop(0, 'rgba(255,210,63,0.0)'); gl.addColorStop(0.5, 'rgba(255,210,63,0.35)'); gl.addColorStop(1, 'rgba(255,210,63,0.0)');
      ctx.fillStyle = gl; ctx.fillRect(mx - COLW / 2 + 2, ROWS.free.y - 6, COLW - 4, ROWS.premium.y + ROWS.premium.h - ROWS.free.y + 12);
      ctx.restore();
      // "YOU" flag with the adventurer's hero
      const fy = ROWS.premium.y - 23;   // in the gap between the rows, clear of the premium cards' NEW HERO / CAMP THEME ribbons
      ctx.fillStyle = '#c2361c'; roundRect(ctx, mx - 44, fy - 14, 88, 28, 14); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke();
      text(ctx, 'YOU', mx + 12, fy + 1, { size: 18, color: '#fff8e0', sw: 0 });
      heroHead(ctx, this.p.heroId, mx - 26, fy, 16, { ring: '#ffd23f' });
    }
    ctx.restore();
    // edge fades
    for (const [x0, dir] of [[VIEW.x, 1], [VIEW.x + VIEW.w, -1]]) {
      const gf = ctx.createLinearGradient(x0, 0, x0 + dir * 50, 0);
      gf.addColorStop(0, 'rgba(8,6,16,0.75)'); gf.addColorStop(1, 'rgba(8,6,16,0)');
      ctx.fillStyle = gf; ctx.fillRect(Math.min(x0, x0 + dir * 50), STRIP_Y - 34, 50, ROWS.premium.y + ROWS.premium.h - STRIP_Y + 40);
    }
    // scrollbar
    const sy = 846, sw = VIEW.w, kw = Math.max(60, sw * VIEW.w / (BP_MAX * COLW)), kx = VIEW.x + (sw - kw) * (this.scroll / Math.max(1, this.maxScroll()));
    ctx.fillStyle = 'rgba(255,240,210,0.14)'; roundRect(ctx, VIEW.x, sy - 6, sw, 12, 6); ctx.fill();
    const px = VIEW.x + sw * ((pr.level - 0.5) / BP_MAX);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(px, sy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8a060'; roundRect(ctx, kx, sy - 6, kw, 12, 6); ctx.fill();
    for (const L of [25, 50, 75, 100]) { const tx = VIEW.x + sw * ((L - 0.5) / BP_MAX); ctx.fillStyle = '#ff3d5e'; ctx.fillRect(tx - 1.5, sy - 10, 3, 20); }
  }

  renderCell(ctx, L, track) {
    const t = this.t, p = this.p, st = claimState(p, L, track), prem = track === 'premium';
    let r = this.cellRect(L, track);
    const sel = this.zone === 'cells' && this.sel.level === L && this.sel.track === track;
    const hl = prem ? BP_HIGHLIGHTS[L] : null;
    const pop = this.pops.find((pp) => pp.level === L && pp.track === track);
    ctx.save();
    if (this.shakeCell && this.shakeCell.level === L && this.shakeCell.track === track) ctx.translate(Math.sin(t * 70) * 8 * this.shakeCell.t, 0);
    if (pop && pop.t > 0) { const s = 1 + Math.sin(clamp(pop.t / 0.5, 0, 1) * Math.PI) * 0.15; ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.scale(s, s); ctx.translate(-(r.x + r.w / 2), -(r.y + r.h / 2)); }
    const dim = st === 'level' ? 0.62 : 1;
    // card
    if (sel) glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.9, '#ffd23f', 0.4);
    if (st === 'ready') glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.85, prem ? '#ffb020' : '#7fe0ff', 0.28 + Math.sin(t * 5 + L) * 0.1);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, r.x + 4, r.y + 6, r.w, r.h, 18); ctx.fill();
    const gc = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    if (prem) { gc.addColorStop(0, hl ? '#6a2a9a' : '#4a2a6a'); gc.addColorStop(1, '#22123a'); } else { gc.addColorStop(0, '#2a4a6a'); gc.addColorStop(1, '#142232'); }
    ctx.globalAlpha *= dim;
    ctx.fillStyle = gc; roundRect(ctx, r.x, r.y, r.w, r.h, 18); ctx.fill();
    if (hl) { // headline frame: crimson-gold
      const gb = ctx.createLinearGradient(r.x, r.y + r.h, r.x + r.w, r.y); gb.addColorStop(0, '#ff2a4a'); gb.addColorStop(0.5, '#ff8a3a'); gb.addColorStop(1, '#ffd23f');
      ctx.lineWidth = 5; ctx.strokeStyle = gb;
    } else { ctx.lineWidth = sel ? 4 : 2.5; ctx.strokeStyle = sel ? '#ffd23f' : prem ? '#c890ff' : '#6aa8d8'; }
    roundRect(ctx, r.x, r.y, r.w, r.h, 18); ctx.stroke();
    if (sel && hl) { ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 20); ctx.stroke(); }
    // headline ribbon
    // (a padlock card keeps its lock in the same top-right spot as every other card: the ribbon stops short of it)
    const lockOn = st === 'premium' || (st !== 'claimed' && st !== 'ready' && prem && !bpOf(p).premium);
    if (hl) {
      const rw = r.w - 16 - (lockOn ? 40 : 0);
      ctx.fillStyle = '#c2183a'; roundRect(ctx, r.x + 8, r.y + 8, rw, 26, 13); ctx.fill();
      text(ctx, hl, r.x + 8 + rw / 2, r.y + 21, { size: 15, color: '#fff3c4', sw: 0, maxWidth: rw - 8 });
    }
    // rewards
    const list = bpRewards(L, track);
    const top = r.y + (hl ? 40 : 18), area = r.h - (hl ? 40 : 18) - 64;
    this.drawRewards(ctx, list, r.x, top, r.w, area, L);
    // label
    const label = list.length === 1 ? rewardName(list[0], list[0].hero ? heroInfo(list[0].hero).name : null) : list.map((e) => rewardName(e, e.hero ? heroInfo(e.hero).name : null)).join(' + ');
    const lines = wrapLines(ctx, label, 16, r.w - 14, 'body', 800).slice(0, 2);
    lines.forEach((ln, i) => text(ctx, ln, r.x + r.w / 2, r.y + r.h - 54 + i * 18 - (lines.length - 1) * 9, { size: 16, font: 'body', weight: 800, color: prem ? '#f0d8ff' : '#dff0ff', sw: 0, maxWidth: r.w - 10 }));
    ctx.globalAlpha /= dim;
    // state footer
    const fy = r.y + r.h - 22;
    if (st === 'claimed') {
      ctx.fillStyle = 'rgba(10,8,8,0.45)'; roundRect(ctx, r.x, r.y, r.w, r.h, 18); ctx.fill();
      ctx.fillStyle = '#2e9447'; ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + r.h * 0.42, 30, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#d8ffc8'; ctx.stroke();
      ctx.lineWidth = 7; ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(r.x + r.w / 2 - 13, r.y + r.h * 0.42 + 1); ctx.lineTo(r.x + r.w / 2 - 3, r.y + r.h * 0.42 + 11); ctx.lineTo(r.x + r.w / 2 + 15, r.y + r.h * 0.42 - 11); ctx.stroke();
      text(ctx, 'CLAIMED', r.x + r.w / 2, fy, { size: 17, color: '#b8f07a', stroke: '#0a1a08', sw: 3 });
    } else if (st === 'ready') {
      const s = 1 + Math.sin(t * 6 + L) * 0.05;
      ctx.save(); ctx.translate(r.x + r.w / 2, fy); ctx.scale(s, s);
      ctx.fillStyle = prem ? '#ffb020' : '#2e9447'; roundRect(ctx, -56, -15, 112, 30, 15); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff3c4'; ctx.stroke();
      text(ctx, 'CLAIM!', 0, 1, { size: 19, color: '#fff8e0', stroke: '#1a0d06', sw: 3 });
      ctx.restore();
      if (assets.has('icons/gift')) icon(ctx, 'icons/gift', r.x + r.w - 20, r.y + (hl ? 52 : 22), 34);
    } else if (st === 'premium') {
      ctx.fillStyle = 'rgba(20,6,30,0.42)'; roundRect(ctx, r.x, r.y, r.w, r.h, 18); ctx.fill();
      lockBadge(ctx, r.x + r.w - 24, r.y + 24, 40);
      text(ctx, 'PREMIUM', r.x + r.w / 2, fy, { size: 16, color: '#e0b8ff', stroke: '#1a0a24', sw: 3 });
    } else {
      if (prem && !bpOf(p).premium) lockBadge(ctx, r.x + r.w - 24, r.y + 24, 40, 0.85);
      text(ctx, `Lv ${L}`, r.x + r.w / 2, fy, { size: 17, color: '#a898b8', stroke: '#1a0d06', sw: 3 });
    }
    // premium unlock sweep (just bought): locks pop away left to right
    if (prem && this.unlockT != null && this.unlockT < 2.2) {
      const local = this.unlockT - (L - Math.floor(this.scroll / COLW)) * 0.06;
      if (local > 0 && local < 0.5) {
        const k = local / 0.5;
        ctx.save(); ctx.globalAlpha = 1 - k;
        lockBadge(ctx, r.x + r.w - 24, r.y + 24 - k * 60, 40 * (1 + k * 0.6));
        ctx.restore();
        glow(ctx, r.x + r.w / 2, r.y + r.h / 2, r.w, '#ffd23f', 0.35 * (1 - k));
      }
    }
    ctx.restore();
  }
  /** Reward visuals inside a cell (1-3 entries). */
  drawRewards(ctx, list, x, y, w, h, L) {
    const t = this.t, n = Math.min(3, list.length);
    const big = n === 1, ts = big ? Math.min(108, h - 6) : n === 2 ? Math.min(74, h * 0.62) : 58;
    list.slice(0, 3).forEach((r, i) => {
      let cx = x + w / 2, cy = y + h / 2;
      if (n === 2) { cx = x + w / 2 + (i ? 26 : -26); cy = y + h / 2 + (i ? 14 : -14); }
      if (n === 3) { cx = x + w / 2 + [-36, 36, 0][i]; cy = y + h / 2 + [-20, -20, 24][i]; }
      this.drawReward(ctx, r, cx, cy, ts, L, t);
    });
  }
  drawReward(ctx, r, cx, cy, ts, L, t) {
    if (r.hero) {
      const hi = HEROES[r.hero] || {};
      glow(ctx, cx, cy, ts * 1.1, hi.color || '#ffd23f', 0.4 + Math.sin(t * 3) * 0.1);
      lightRays(ctx, cx, cy, ts * 0.9, t, 0.25);
      if (assets.has(`heroes/${r.hero}_0`)) drawSprite(ctx, `heroes/${r.hero}_${Math.floor(t * 2) % 2}`, cx, cy + ts * 0.62, { h: ts * 1.45 * heroDrawScale(r.hero) * 110 / 108 });
      else heroHead(ctx, r.hero, cx, cy, ts * 0.42, { ring: '#ffd23f' });
      return;
    }
    if (r.theme) {
      drawThemeThumb(ctx, r.theme, cx - ts * 0.62, cy - ts * 0.44, ts * 1.24, ts * 0.88, t);
      ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, cx - ts * 0.62, cy - ts * 0.44, ts * 1.24, ts * 0.88, 12); ctx.stroke();
      if (assets.has('icons/xmas_tree')) icon(ctx, 'icons/xmas_tree', cx, cy, ts * 0.72);
      return;
    }
    if (r.pet) {
      const pd = PETS[r.pet];
      glow(ctx, cx, cy, ts * 0.8, (pd && pd.color) || '#ffd23f', 0.35);
      drawShadow(ctx, cx, cy + ts * 0.36, ts * 0.3, ts * 0.08, 0.35);
      drawPet(ctx, r.pet, cx, cy + ts * 0.36 - Math.abs(Math.sin(t * 3 + L)) * 6, { h: ts * 0.78, frame: 0 });
      return;
    }
    if (r.gear) {
      const it = this.preview(r, L);
      itemTile(ctx, it, cx - ts / 2, cy - ts / 2, ts, { glowT: t });
      if (r.gear === 'class') text(ctx, '?', cx + ts / 2 - 10, cy - ts / 2 + 12, { size: 24, color: '#ffe27a', stroke: '#1a0d06', sw: 4 });
      return;
    }
    itemTile(ctx, { id: r.id, n: r.n || 1 }, cx - ts / 2, cy - ts / 2, ts, { glowT: t, count: (r.n || 1) > 1 });
  }

  renderFooter(ctx) {
    const t = this.t, p = this.p;
    // focused reward details
    const fx = 26, fy = 872, fw = 1470, fh = 160;
    panel(ctx, fx, fy, fw, fh, 'parchment', { seed: 84, alpha: 0.96 });
    if (this.zone === 'cells') {
      const { level, track } = this.sel, st = claimState(p, level, track), list = bpRewards(level, track);
      const prem = track === 'premium';
      icon(ctx, prem ? 'icons/bp_premium' : 'icons/bp_free', fx + 58, fy + 52, 66, 'star', '#ffd23f');
      text(ctx, `Lv ${level}`, fx + 58, fy + 112, { size: 26, color: '#5a3a1c', sw: 0 });
      text(ctx, prem ? 'PREMIUM' : 'FREE', fx + 58, fy + 140, { size: 17, color: prem ? '#7a3aa8' : '#1a5a8a', sw: 0 });
      let x = fx + 120;
      list.slice(0, 3).forEach((r, i) => {
        const w = list.length > 1 ? (fw - 380) / Math.min(3, list.length) : fw - 380;
        const nm = rewardName(r, r.hero ? heroInfo(r.hero).name : null);
        const box = { x, y: fy + 14, w: w - 12 };
        this.drawReward(ctx, r, box.x + 44, fy + 62, 70, level, t);
        text(ctx, nm, box.x + 92, fy + 38, { size: 24, color: r.gear ? '#a0102c' : '#3a2412', sw: 0, align: 'left', maxWidth: box.w - 100 });
        let desc = descT(rewardDesc(r));   // reward description: Thai in Thai mode
        if (r.gear) { const it = this.preview(r, level); desc = `${(rarityOf(it) || {}).name || 'Mythic'} ${it.slot}: ` + Object.entries(it.stats).slice(0, 4).map(([k, v]) => `${k.toUpperCase()} ${k === 'crit' ? '+' + Math.round(v * 100) + '%' : k === 'aspd' ? v.toFixed(2) + 's' : '+' + v}`).join(', ') + ' (rolled on claim)'; }
        wrapLines(ctx, desc, 18, box.w - 100, 'body', 700).slice(0, 4).forEach((ln, j) => text(ctx, ln, box.x + 92, fy + 68 + j * 22, { size: 18, font: 'body', weight: 700, italic: true, color: INK_SOFT, sw: 0, align: 'left' }));
        x += w;
      });
      const stTxt = { claimed: 'Claimed', ready: 'Ready — press to claim!', level: `Reach BP Lv ${level}`, premium: 'Needs Premium (1 Star Token)' }[st];
      const stCol = { claimed: '#2f6a2c', ready: '#c2361c', level: '#6a5a48', premium: '#7a3aa8' }[st];
      text(ctx, stTxt, fx + fw - 24, fy + fh - 22, { size: 21, color: stCol, sw: 0, align: 'right' });
    } else {
      const txt = this.zone === 'premium' ? (bpOf(p).premium ? 'Premium is active: claim every premium reward as you level up.' : `Premium: Liu Bei (Lv 1), Christmas Camp (Lv 10), ${BIG_GEAR} (Lv 25 / 50 / 75 / 100) and bigger rewards on every level.`)
        : this.zone === 'claimall' ? 'Claim every reward you have reached in one go.' : 'Back to the camp.';
      ink(ctx, txt, fx + fw / 2, fy + fh / 2, 24, { italic: true, color: INK_SOFT, maxWidth: fw - 60 });
    }
    // claim all
    const n = countClaimable(p), hot = this.zone === 'claimall' || this.ptr.in(CLAIM_ALL);
    pillButton(ctx, n ? `Claim all (${n})` : 'Claim all', CLAIM_ALL.x, CLAIM_ALL.y, CLAIM_ALL.w, CLAIM_ALL.h, { color: n ? '#2e9447' : '#5a5048', sel: hot, disabled: !n, size: 32 });
    if (n) { glow(ctx, CLAIM_ALL.x + CLAIM_ALL.w / 2, CLAIM_ALL.y + CLAIM_ALL.h / 2, 220, '#b8f07a', 0.15 + Math.sin(t * 4) * 0.06); icon(ctx, 'icons/gift', CLAIM_ALL.x + 40, CLAIM_ALL.y + CLAIM_ALL.h / 2, 52); }
  }

  renderConfirm(ctx) {
    const c = this.confirm, k = easeOutBack(clamp(c.t / 0.22, 0, 1)), p = this.p;
    ctx.fillStyle = `rgba(6,3,8,${0.66 * Math.min(1, c.t * 6)})`; ctx.fillRect(0, 0, W, H);
    const w = 900, h = 560, x = W / 2 - w / 2, y = H / 2 - h / 2;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
    glow(ctx, W / 2, y + 120, 420, '#c87aff', 0.3);
    panel(ctx, x, y, w, h, 'parchment', { seed: 85 });
    icon(ctx, 'icons/bp_premium', W / 2, y + 74, 110, 'star', '#ffd23f');
    chunky(ctx, 'Unlock PREMIUM?', W / 2, y + 160, 54);
    const lines = ['Hero LIU BEI joins your camp (Premium Lv 1 — claim right away!)', 'Christmas Camp theme (Premium Lv 10)', `${BIG_GEAR} at Lv 25 / 50 / 75 / 100`, 'Bigger rewards on all 100 levels — even the ones you already passed'];   // AUTO is not a Battle Pass perk any more (user 2026-11-05): it belongs to Jinli's Premium account
    lines.forEach((l, i) => {
      ctx.fillStyle = '#c2183a'; ctx.beginPath(); ctx.arc(x + 90, y + 216 + i * 34, 7, 0, Math.PI * 2); ctx.fill();   // 34 px rows: 5 perks fit above the price
      text(ctx, l, x + 110, y + 217 + i * 34, { size: 23, font: 'body', weight: 800, color: '#3a2412', sw: 0, align: 'left', maxWidth: w - 150 });
    });
    const have = p.stars || 0, price = BP_SEASON.premiumPrice, short = have < price;
    text(ctx, 'Price', W / 2 - 60, y + 400, { size: 30, font: 'body', weight: 800, color: '#5a3a1c', sw: 0, align: 'right' });
    starToken(ctx, W / 2 - 22, y + 398, 22);
    text(ctx, `${price} Star Token`, W / 2 + 6, y + 400, { size: 32, color: short ? '#c2361c' : '#7a3aa8', sw: 0, align: 'left' });
    text(ctx, short ? `You have ${have}. Get them from daily rewards, expeditions and the Battle Pass.` : `You have ${have}  ·  ${have - price} left after`, W / 2, y + 438, { size: 19, font: 'body', weight: 800, italic: true, color: short ? '#c2361c' : INK_SOFT, sw: 0 });
    c.rects = [];
    [['Not now', '#6a5a48', 0], [short ? 'Need a Star' : 'Unlock!', short ? '#5a5048' : '#7a3ad0', 1]].forEach(([lab, col, i]) => {
      const r = { x: W / 2 + (i ? 30 : -30 - 300), y: y + h - 100, w: 300, h: 72 };
      c.rects.push({ i, r });
      pillButton(ctx, lab, r.x, r.y, r.w, r.h, { color: col, sel: c.sel === i || this.ptr.in(r), size: 32, disabled: i === 1 && short });
    });
    ctx.restore();
  }

  renderModal(ctx) {
    const md = this.modal, t = this.t, k = easeOutBack(clamp(md.t / 0.35, 0, 1));
    ctx.fillStyle = `rgba(6,3,8,${0.72 * Math.min(1, md.t * 5)})`; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
    if (md.kind === 'summary') {
      const got = md.got.slice(0, 18), n = got.length, cols = Math.min(9, n), ts = 104, gap = 22;
      const rows = Math.ceil(n / cols), w = Math.max(760, cols * (ts + gap) + 100), h = 230 + rows * (ts + 50);
      const x = W / 2 - w / 2, y = H / 2 - h / 2;
      glow(ctx, W / 2, H / 2, 560, '#ffd23f', 0.25);
      panel(ctx, x, y, w, h, 'parchment', { seed: 86 });
      chunky(ctx, 'REWARDS CLAIMED!', W / 2, y + 64, 54);
      const gx = W / 2 - (cols * ts + (cols - 1) * gap) / 2;
      got.forEach((e, i) => {
        const st = 0.2 + i * 0.06, pk = easeOutBack(clamp((md.t - st) / 0.3, 0, 1));
        if (pk <= 0) return;
        const ix = gx + (i % cols) * (ts + gap), iy = y + 120 + Math.floor(i / cols) * (ts + 50);
        ctx.save(); ctx.translate(ix + ts / 2, iy + ts / 2); ctx.scale(pk, pk); ctx.translate(-(ix + ts / 2), -(iy + ts / 2));
        if (e.hero || e.theme || e.pet) this.drawReward(ctx, e, ix + ts / 2, iy + ts / 2, ts * 0.9, 1, t);
        else itemTile(ctx, e, ix, iy, ts, { glowT: t });
        text(ctx, this.gotName(e), ix + ts / 2, iy + ts + 20, { size: 15, font: 'body', weight: 800, color: e.base && e.rarity === 'mythic' ? '#a0102c' : INK, sw: 0, maxWidth: ts + gap - 4 });
        ctx.restore();
      });
      if (md.got.length > n) text(ctx, `+${md.got.length - n} more in your bag`, W / 2, y + h - 74, { size: 20, font: 'body', weight: 800, color: INK_SOFT, sw: 0 });
      pillButton(ctx, 'Nice!', W / 2 - 110, y + h - 62, 220, 52, { sel: true, size: 28 });
    } else {
      const prem = md.kind === 'premium', hero = md.kind === 'hero';
      const col = prem ? '#c87aff' : hero ? ((HEROES[md.hero] || {}).color || '#ffd23f') : '#7fe0a0';
      lightRays(ctx, W / 2, H / 2 - 60, 560, t, 0.5);
      glow(ctx, W / 2, H / 2 - 40, 520, col, 0.45);
      const title = prem ? 'PREMIUM UNLOCKED!' : hero ? 'NEW HERO UNLOCKED!' : 'NEW CAMP THEME!';
      chunky(ctx, title, W / 2, H / 2 - 300, 84, { gradient: ['#ffffff', prem ? '#e0a8ff' : '#ffd23f'] });
      if (hero) {
        const hi = heroInfo(md.hero);
        drawShadow(ctx, W / 2, H / 2 + 150, 120, 26, 0.5);
        drawSprite(ctx, `heroes/${md.hero}_${md.t % 1.2 < 0.6 ? 0 : 3}`, W / 2, H / 2 + 150, { h: 400 * heroDrawScale(md.hero) });
        chunky(ctx, hi.name || md.hero, W / 2, H / 2 + 210, 64);
        text(ctx, 'He joins your camp! Pick him in the Heroes tent (H) or the lobby.', W / 2, H / 2 + 268, { size: 26, font: 'body', weight: 800, color: '#fff3dc', stroke: '#1a0d06', sw: 4 });
      } else if (prem) {
        icon(ctx, 'icons/bp_premium', W / 2, H / 2 - 30, 260, 'star', '#ffd23f');
        text(ctx, 'Every premium reward is now unlocked. Claim Liu Bei at Premium Lv 1!', W / 2, H / 2 + 160, { size: 28, font: 'body', weight: 800, color: '#fff3dc', stroke: '#1a0d06', sw: 4 });
      } else {
        drawThemeThumb(ctx, md.theme, W / 2 - 300, H / 2 - 200, 600, 340, t);
        ctx.lineWidth = 6; ctx.strokeStyle = '#ffd23f'; roundRect(ctx, W / 2 - 300, H / 2 - 200, 600, 340, 14); ctx.stroke();
        chunky(ctx, 'Christmas Camp', W / 2, H / 2 + 190, 60);
        text(ctx, 'Choose it in the camp with T or the "Camp Theme" button.', W / 2, H / 2 + 248, { size: 26, font: 'body', weight: 800, color: '#fff3dc', stroke: '#1a0d06', sw: 4 });
      }
      if (md.t > 0.45) text(ctx, 'Press any button', W / 2, H - 90, { size: 24, font: 'body', weight: 800, color: '#e6d4ab', stroke: '#120a08', sw: 4, alpha: 0.6 + Math.sin(t * 4) * 0.3 });
    }
    ctx.restore();
    void cream; void INK;
  }
}
