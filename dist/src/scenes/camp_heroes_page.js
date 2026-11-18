// CAMP HEROES page of the Town Bonds screen (user 2026-10-19; scenes/town_bonds.js page 'camp', Tab / pad LT RT / the
// page tabs in the header). The player picks which owned heroes come down to the camp; logic in game/camp_heroes.js.
//   Left:  class filter tabs (All / In camp / Swordman ... Spearman; Q / E, LB / RB, click) + a 7-column grid of hero
//          cards (eye-locked round portrait ringed in the class colour, class icon, name, status, a check badge when the
//          hero is in the camp; your own hero = YOU, always there; heroes on an expedition = AWAY; heroes not joined yet
//          are dimmed silhouettes at the end). Click / Enter / Space / pad A toggles. Scrolling: wheel anywhere
//          (1 notch = 1 row, smooth), drag the scrollbar thumb (release anywhere), click the track to page, press-and-drag
//          the grid (a press without a drag = toggle on release), arrows / pad follow the focus.
//   Right: "In camp 8 / 13" counter + pips, mode chip (Auto / Custom picks), a live preview of the camp fire with every
//          picked hero standing around it (real camp actors, idle animation, hop when invited), the focused hero (class
//          badge, a camp line in its own voice - Thai in Thai mode), Invite / Send to rest, quick actions Random (R, pad X)
//          / Clear (C, pad Y) / Auto (T).
// Every change is saved at once (profile.campHeroes); the camp rebuilds its heroes when you walk back.
import { isJobHero } from '../data/jobs.js';   // main jobs: one per adventurer, never a random / collectible hero
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { text, glow, roundRect, measure, drawCover, rgba } from '../core/render.js';
import { clamp } from '../core/math.js';
import { say as speak } from '../core/i18n.js';
import { icon, drawKeys } from './screens_ui.js';
import { heroHead, heroInfo, wrapLines } from './hub_ui.js';
import { classIcon, classBadge } from './hero_class.js';
import { HubActor, lineFor } from './hub_npc.js';
import { pillButton, inRect } from './camp_overlay_ui.js';
import { themeBg } from '../data/hub_themes.js';
import { heroList, heroUnlocked } from '../game/profile.js';
import { HEROES, CLASSES, CLASS_ORDER, heroClass } from '../data/heroes.js';
import { awayIds } from '../game/expedition.js';
import {
  CAMP_CAP, campPicks, isCustomCamp, playerHero, toggleCampHero, randomCamp, clearCamp, autoCamp,
} from '../game/camp_heroes.js';

export const CGRID = { x: 40, y: 254, cols: 7, cw: 168, ch: 176, gx: 12, gy: 14, rows: 4 };
const ROW_H = CGRID.ch + CGRID.gy;                        // 190 px per card row
const VIEW_H = CGRID.rows * ROW_H - CGRID.gy;              // visible grid height (746)
const GRID_R = CGRID.x + CGRID.cols * (CGRID.cw + CGRID.gx) - CGRID.gx;   // right edge of the cards (1288)
/** Grid viewport (wheel / drag area; cards are clipped to it). */
export const VIEW = { x: CGRID.x - 10, y: CGRID.y, w: GRID_R - CGRID.x + 36, h: VIEW_H };
const WHEEL_K = ROW_H / 100;   // one mouse-wheel notch (deltaY 100) = one card row; trackpads scroll smoothly
const DRAG_SLOP = 10;          // px before a press on a card becomes a drag-scroll instead of a toggle
const P = { x: 1316, y: 186, w: 564, h: 832 };
const STAGE = { x: P.x + 20, y: P.y + 116, w: P.w - 40, h: 330 };

/** Filters: all / in camp / one per class (classes with at least one hero). */
export function campFilters() {
  const used = new Set(heroList().map((id) => HEROES[id] && HEROES[id].class));
  return [{ id: 'all', label: 'All' }, { id: 'camp', label: 'In camp' }, ...CLASS_ORDER.filter((c) => used.has(c) && CLASSES[c]).map((c) => ({ id: c, label: CLASSES[c].name, cls: c }))];
}

export class CampHeroesPage {
  constructor(scene) {
    this.s = scene; this.filter = 'all'; this.sel = 0; this.st = 0; this.sy = 0; this.drag = null; this.actors = new Map(); this.lines = new Map();
    this.refresh();
  }
  get p() { return this.s.p; }
  refresh() {
    const p = this.p, keep = this.list && this.list[this.sel];
    this.me = playerHero(p);
    this.picks = campPicks(p);
    this.away = awayIds(p);
    const pick = new Set(this.picks);
    this.all = heroList().filter((id) => !isJobHero(id) || heroUnlocked(p, id)).map((id) => ({   // main jobs: only your own
      id, owned: heroUnlocked(p, id), me: id === this.me, on: pick.has(id) || id === this.me, away: this.away.has(id), cls: heroClass(id),
    }));
    // owned first (roster order), heroes not joined yet at the end
    this.all.sort((a, b) => (b.owned - a.owned));
    this.list = this.all.filter((h) => this.match(h, this.filter));
    if (keep) { const i = this.list.findIndex((h) => h.id === keep.id); if (i >= 0) this.sel = i; }
    this.sel = clamp(this.sel, 0, Math.max(0, this.list.length - 1));
    this.st = clamp(this.st, 0, this.maxScroll()); this.sy = clamp(this.sy, 0, this.maxScroll());   // keep the spot
  }
  match(h, f) { return f === 'all' || (f === 'camp' ? h.on : h.cls && h.cls.id === f); }
  cur() { return this.list[this.sel] || null; }
  setFilter(f) { if (this.filter === f) return; this.filter = f; this.sel = 0; this.st = 0; this.sy = 0; this.drag = null; this.refresh(); if (this.s.game.audio) this.s.game.audio.sfx('ui_card', { vol: 0.5 }); }
  saved(msg, warn) { this.s.game.persist && this.s.game.persist(); this.refresh(); if (msg) this.s.note(msg, warn); }

  // ------------------------------------------------------------------ actions
  toggle(id) {
    const h = id ? this.all.find((x) => x.id === id) : this.cur();
    if (!h) return;
    const r = toggleCampHero(this.p, h.id);
    if (!r.ok) { this.s.note(r.msg, true); this.shake = { id: h.id, t: 0 }; return r; }
    if (r.on) {
      const a = this.actor(h.id); a.jump(340);
      if (this.s.game.audio) this.s.game.audio.sfx('ui_confirm', { vol: 0.6 });
    }
    this.saved(r.msg, false);
    return r;
  }
  random() { randomCamp(this.p); for (const id of campPicks(this.p)) this.actor(id).jump(200 + Math.random() * 200); this.saved(`${campPicks(this.p).length} heroes picked at random`); }
  clear() { if (!campPicks(this.p).length) { this.s.note('The camp is already empty.', true); return; } clearCamp(this.p); this.saved('Everyone rests in the tent. Only your hero stays by the fire.'); }
  auto() {
    if (!isCustomCamp(this.p)) { this.s.note('Already on Auto: recruits first, then the rest.', true); return; }
    autoCamp(this.p); this.saved('Auto: newest recruits first, then the rest of your heroes');
  }
  actor(id) {
    let a = this.actors.get(id);
    if (!a) { a = new HubActor(id, 0, 0, { name: heroInfo(id).name }); a.sitting = false; this.actors.set(id, a); }
    return a;
  }
  lineOf(id) {   // one camp line per hero while the page is open (character speech: Thai in Thai mode)
    if (!this.lines.has(id)) { let l = ''; try { l = lineFor(id, 'idle', this.p.name); } catch (e) { l = ''; } this.lines.set(id, l); }
    return this.lines.get(id);
  }

  // ------------------------------------------------------------------ update
  update(dt, m, mouse) {
    const s = this.s, n = this.list.length, C = CGRID.cols;
    for (const a of this.actors.values()) a.update(dt);
    if (this.shake) { this.shake.t += dt; if (this.shake.t > 0.4) this.shake = null; }
    const bd = s.bumperDir;
    if (bd) { const F = campFilters(), k = F.findIndex((f) => f.id === this.filter); this.setFilter(F[(k + bd + F.length) % F.length].id); return; }
    const mv = (d) => { if (!n) return; const v = clamp(this.sel + d, 0, n - 1); if (v !== this.sel) { this.sel = v; this.reveal(v); s.game.audio.sfx('ui_move', { vol: 0.5 }); } };
    if (m.left) mv(-1); if (m.right) mv(1); if (m.up) mv(-C); if (m.down) mv(C);
    const px = s.wheel && s.wheel.takePx ? s.wheel.takePx() : 0;
    if (px && !this.drag) this.onWheel(px);
    // smooth scroll toward the target (drags set both, so they never lag)
    this.sy += (this.st - this.sy) * Math.min(1, dt * 16);
    if (Math.abs(this.st - this.sy) < 0.5) this.sy = this.st;
    if (this.drag) { this.dragStep(mouse); return; }
    if (input.pressedKey('KeyR') || padFace(s, 'x')) { this.random(); return; }
    if (input.pressedKey('KeyC') || input.pressedKey('Delete') || padFace(s, 'y')) { this.clear(); return; }
    if (input.pressedKey('KeyT')) { this.auto(); return; }
    if (m.click) {
      const R = s.rects;
      // hit-test at the PRESS point (input records it at mousedown): on a slow frame the pointer may already have
      // moved on, and a drag must never fire a button it merely passed over
      const pr = input.mouse.pressY != null ? { x: input.mouse.pressX, y: input.mouse.pressY } : mouse;
      const f = (R.ctabs || []).find((x) => inRect(x.r, pr.x, pr.y));
      if (f) { this.setFilter(f.id); return; }
      if (inRect(R.toggle, pr.x, pr.y)) { this.toggle(); return; }
      if (inRect(R.random, pr.x, pr.y)) { this.random(); return; }
      if (inRect(R.clear, pr.x, pr.y)) { this.clear(); return; }
      if (inRect(R.auto, pr.x, pr.y)) { this.auto(); return; }
      const sb = this.bar();
      if (sb && inRect(sb.hit, pr.x, pr.y)) {   // scrollbar: grab the thumb, or page toward the click
        if (pr.y >= sb.ty && pr.y <= sb.ty + sb.th) { this.drag = { kind: 'thumb', grab: pr.y - sb.ty }; this.dragStep(mouse); }
        else this.scrollTo(this.st + Math.sign(pr.y - (sb.ty + sb.th / 2)) * (VIEW_H - ROW_H * 0.5));
        return;
      }
      if (!input.mouse.down && inRect(VIEW, pr.x, pr.y) && Math.abs(mouse.y - pr.y) > DRAG_SLOP) { this.scrollTo(this.st - (mouse.y - pr.y), true); return; }   // a flick done between two frames
      const c = (R.hcards || []).find((x) => inRect(x.r, pr.x, pr.y));
      if (c) {
        if (input.mouse.down) { this.drag = { kind: 'grid', y0: pr.y, s0: this.st, id: c.id, moved: false }; this.dragStep(mouse); return; }   // toggle on release
        this.sel = c.i; this.toggle(); return;   // a click (pressed + released within one frame)
      }
      if (inRect(VIEW, pr.x, pr.y) && input.mouse.down) { this.drag = { kind: 'grid', y0: pr.y, s0: this.st, id: null, moved: false }; this.dragStep(mouse); return; }
      const sa = (R.stage || []).find((x) => inRect(x.r, pr.x, pr.y));   // click a hero in the preview = focus it
      if (sa) { const i = this.list.findIndex((h) => h.id === sa.id); if (i >= 0) this.sel = i; else { this.setFilter('all'); this.sel = Math.max(0, this.list.findIndex((h) => h.id === sa.id)); } }
    } else if (m.confirm) this.toggle();
  }
  // ------------------------------------------------------------------ scrolling (pixels; this.st = target, this.sy = shown)
  contentH() { return Math.max(0, Math.ceil(this.list.length / CGRID.cols) * ROW_H - CGRID.gy); }
  maxScroll() { return Math.max(0, this.contentH() - VIEW_H); }
  scrollTo(y, now = false) { this.st = clamp(y, 0, this.maxScroll()); if (now) this.sy = this.st; }
  onWheel(deltaPx) { this.scrollTo(this.st + deltaPx * WHEEL_K); }
  /** Keyboard / pad focus: scroll just enough to show card i's row. */
  reveal(i) {
    const top = Math.floor(i / CGRID.cols) * ROW_H, bot = top + CGRID.ch;
    if (top < this.st) this.scrollTo(top);
    else if (bot > this.st + VIEW_H) this.scrollTo(bot - VIEW_H);
  }
  /** Scrollbar geometry (drawn + hit area from the same numbers): null when everything fits. */
  bar() {
    const max = this.maxScroll();
    if (max <= 0) return null;
    const x = GRID_R + 8, y = VIEW.y, w = 12, h = VIEW_H;
    const th = Math.max(56, Math.round(h * VIEW_H / this.contentH())), ty = y + (h - th) * (this.sy / max);
    return { x, y, w, h, th, ty, max, hit: { x: x - 6, y, w: w + 14, h } };
  }
  /** While the mouse button is held after grabbing the thumb / the grid (released anywhere = end). */
  dragStep(mouse) {
    const d = this.drag;
    // follow the pointer first (also on the release frame: a fast drag ends exactly where the pointer let go)
    if (d.kind === 'thumb') {
      const sb = this.bar();
      if (!sb) { this.drag = null; return; }
      this.scrollTo((mouse.y - d.grab - sb.y) / Math.max(1, sb.h - sb.th) * sb.max, true);
    } else {
      const dy = mouse.y - d.y0;
      if (!d.moved && Math.abs(dy) > DRAG_SLOP) d.moved = true;
      if (d.moved) this.scrollTo(d.s0 - dy, true);
    }
    if (!input.mouse.down) {   // released (anywhere)
      if (d.kind === 'grid' && !d.moved && d.id) { const i = this.list.findIndex((h) => h.id === d.id); if (i >= 0) { this.sel = i; this.toggle(); } }
      this.drag = null;
    }
  }

  // ------------------------------------------------------------------ render
  header(ctx) {   // chips under the title (replace the residents chips on this page)
    const owned = this.all.filter((h) => h.owned).length, n = this.picks.length;
    const chips = [
      [`${owned} heroes owned`, '#e6cf96'],
      [`In camp ${n} / ${CAMP_CAP}  + you`, n >= CAMP_CAP ? '#ffd23f' : '#b8f07a'],
      [isCustomCamp(this.p) ? 'Custom picks' : 'Auto · newest recruits first', isCustomCamp(this.p) ? '#ffb0c8' : '#9fc8ff'],
    ];
    let x = 140;
    for (const [lbl, col] of chips) {
      const w = measure(ctx, lbl, 21, 'body', 800) + 30;
      ctx.fillStyle = 'rgba(16,8,6,0.75)'; roundRect(ctx, x, 104, w, 38, 19); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = rgba(col, 0.7); ctx.stroke();
      text(ctx, lbl, x + w / 2, 124, { size: 21, font: 'body', weight: 800, color: col, sw: 0 });
      x += w + 10;
    }
  }
  render(ctx, t, mouse, R) {
    R.hcards = []; R.ctabs = []; R.stage = [];
    this.tabs(ctx, mouse, R);
    this.grid(ctx, t, mouse, R);
    this.panel(ctx, t, mouse, R);
  }
  tabs(ctx, mouse, R) {
    let x = CGRID.x;
    for (const f of campFilters()) {
      const n = this.all.filter((h) => this.match(h, f.id)).length, on = this.filter === f.id;
      const lbl = f.cls ? (on ? `${f.label} ${n}` : String(n)) : `${f.label} (${n})`;
      const tw = measure(ctx, lbl, 22, 'body', 900), w = tw + (f.cls ? 64 : 40), r = { x, y: 192, w, h: 44 }, hot = inRect(r, mouse.x, mouse.y);
      ctx.fillStyle = on ? '#e0a020' : hot ? 'rgba(90,56,20,0.9)' : 'rgba(16,8,6,0.75)'; roundRect(ctx, r.x, r.y, r.w, r.h, 22); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = on ? '#fff3c4' : f.cls ? rgba(CLASSES[f.cls].color, 0.85) : 'rgba(255,210,140,0.5)'; ctx.stroke();
      if (f.cls) { classIcon(ctx, f.cls, x + 26, 214, 34); text(ctx, lbl, x + 48 + tw / 2, 215, { size: 22, font: 'body', weight: 900, color: on ? '#2a1406' : '#f6ead0', sw: 0 }); }
      else text(ctx, lbl, x + w / 2, 215, { size: 22, font: 'body', weight: 900, color: on ? '#2a1406' : '#f6ead0', sw: 0 });
      if (hot && f.cls && !on) {   // class name tooltip
        const nw = measure(ctx, f.label, 18, 'body', 900) + 20;
        ctx.fillStyle = 'rgba(16,8,6,0.92)'; roundRect(ctx, x + w / 2 - nw / 2, 160, nw, 28, 14); ctx.fill();
        text(ctx, f.label, x + w / 2, 175, { size: 18, font: 'body', weight: 900, color: '#ffe8b0', sw: 0 });
      }
      R.ctabs.push({ id: f.id, r });
      x += w + 8;
    }
    drawKeys(ctx, ['Q'], CGRID.x - 4, 186, 15); drawKeys(ctx, ['E'], x - 16, 186, 15);
  }
  grid(ctx, t, mouse, R) {
    const G = CGRID, n = this.list.length;
    if (!n) {
      const cx = G.x + (G.cols * (G.cw + G.gx)) / 2;
      text(ctx, this.filter === 'camp' ? 'Only your hero is by the fire.' : 'No heroes here yet.', cx, G.y + 200, { size: 32, font: 'body', weight: 800, italic: true, color: '#cfc2a8', sw: 0 });
      text(ctx, this.filter === 'camp' ? 'Pick heroes from All, or press R for a random camp.' : 'Recruit more heroes on Explore trips and in the Battle Pass.', cx, G.y + 250, { size: 22, font: 'body', weight: 700, color: '#a89a80', sw: 0 });
      return;
    }
    const sy = Math.round(this.sy), r0 = Math.max(0, Math.floor(sy / ROW_H)), r1 = Math.min(Math.ceil(n / G.cols) - 1, Math.floor((sy + VIEW_H) / ROW_H));
    const over = inRect(VIEW, mouse.x, mouse.y) && (!this.drag || this.drag.kind !== 'thumb');
    ctx.save();
    ctx.beginPath(); ctx.rect(0, VIEW.y - 8, GRID_R + 6, VIEW_H + 16); ctx.clip();   // partly scrolled rows are cut at the edges
    for (let i = r0 * G.cols; i < Math.min(n, (r1 + 1) * G.cols); i++) {
      const x = G.x + (i % G.cols) * (G.cw + G.gx), y = G.y + Math.floor(i / G.cols) * ROW_H - sy;
      const r = { x, y, w: G.cw, h: G.ch };
      const y0 = Math.max(r.y, VIEW.y), y1 = Math.min(r.y + r.h, VIEW.y + VIEW_H);   // hit area = the visible part only
      const hr = { x: r.x, y: y0, w: r.w, h: y1 - y0 };
      this.card(ctx, this.list[i], r, i === this.sel, over && hr.h > 0 && inRect(hr, mouse.x, mouse.y), t);
      if (hr.h > 4) R.hcards.push({ i, id: this.list[i].id, r: hr });
    }
    ctx.restore();
    const sb = this.bar();
    R.scrollbar = sb;
    if (sb) {
      const hot = (this.drag && this.drag.kind === 'thumb') || inRect(sb.hit, mouse.x, mouse.y);
      ctx.fillStyle = 'rgba(16,8,6,0.55)'; roundRect(ctx, sb.x, sb.y, sb.w, sb.h, sb.w / 2); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,210,140,0.35)'; ctx.stroke();
      ctx.fillStyle = hot ? '#ffc840' : '#e0a020'; roundRect(ctx, sb.x + 1, sb.ty + 1, sb.w - 2, sb.th - 2, (sb.w - 2) / 2); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#5a3a10'; ctx.stroke();
      // arrows: more heroes above / below
      if (sy > 2) { ctx.fillStyle = '#ffe8b0'; ctx.beginPath(); ctx.moveTo(sb.x + sb.w / 2, VIEW.y - 18); ctx.lineTo(sb.x - 2, VIEW.y - 8); ctx.lineTo(sb.x + sb.w + 2, VIEW.y - 8); ctx.closePath(); ctx.fill(); }
      if (sy < sb.max - 2) { const by = VIEW.y + VIEW_H; ctx.fillStyle = '#ffe8b0'; ctx.beginPath(); ctx.moveTo(sb.x + sb.w / 2, by + 18); ctx.lineTo(sb.x - 2, by + 8); ctx.lineTo(sb.x + sb.w + 2, by + 8); ctx.closePath(); ctx.fill(); }
    }
  }
  card(ctx, h, b, sel, hot, t) {
    const info = heroInfo(h.id), cc = h.cls ? h.cls.color : '#e6cf96';
    let dx = 0;
    if (this.shake && this.shake.id === h.id) dx = Math.sin(this.shake.t * 50) * 6 * (1 - this.shake.t / 0.4);
    ctx.save(); ctx.translate(dx, 0);
    if (sel) glow(ctx, b.x + b.w / 2, b.y + b.h / 2, b.w * 0.75, '#ffd23f', 0.3);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, b.x + 3, b.y + 5, b.w, b.h, 16); ctx.fill();
    const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    if (!h.owned) { g.addColorStop(0, '#9a8e7a'); g.addColorStop(1, '#7a6e5c'); }
    else if (h.on) { g.addColorStop(0, sel ? '#f4ffd8' : '#eef6d4'); g.addColorStop(1, sel ? '#cfe6a0' : '#c4d89c'); }
    else { g.addColorStop(0, sel ? '#fff2cc' : hot ? '#f8ecd0' : '#efe0c0'); g.addColorStop(1, sel ? '#f0d890' : '#d8c49c'); }
    ctx.fillStyle = g; roundRect(ctx, b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.lineWidth = sel ? 5 : h.on ? 3.5 : 2.5; ctx.strokeStyle = sel ? '#e0a020' : h.on ? '#4a8a3a' : '#6a4a2a'; ctx.stroke();
    const cx = b.x + b.w / 2, hy = b.y + 72;
    ctx.save();
    if (!h.owned) ctx.globalAlpha *= 0.55;
    else if (!h.on) ctx.globalAlpha *= 0.82;
    if (h.on && h.owned) glow(ctx, cx, hy, 70, cc, 0.25);
    heroHead(ctx, h.id, cx, hy, 52, { ring: h.owned ? cc : '#5a5046', sil: !h.owned, bg: h.owned ? '#3a2a20' : '#2a2420' });
    ctx.restore();
    if (h.cls) classIcon(ctx, h.cls.id, b.x + 22, b.y + 24, 32, { alpha: h.owned ? 1 : 0.5 });
    // check badge (top-right)
    const bx = b.x + b.w - 22, by = b.y + 24;
    if (h.owned) {
      ctx.beginPath(); ctx.arc(bx, by, 16, 0, Math.PI * 2);
      ctx.fillStyle = h.me ? '#e0a020' : h.on ? '#3a9a2a' : 'rgba(255,248,230,0.85)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = h.on ? '#123a0a' : '#6a4a2a'; ctx.stroke();
      if (h.on) {
        ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(bx - 7, by + 1); ctx.lineTo(bx - 2, by + 7); ctx.lineTo(bx + 8, by - 6); ctx.stroke(); ctx.restore();
      }
    } else icon(ctx, 'icons/hero_lock', bx, by, 34, 'shield', '#3a2a1a');
    // name + status
    text(ctx, info.name, cx, b.y + 136, { size: 22, color: h.owned ? '#2a1406' : '#3a3026', sw: 0, maxWidth: b.w - 14 });
    let st = 'Resting', col = '#7a6a52';
    if (!h.owned) { const U = HEROES[h.id] && HEROES[h.id].unlock; st = U === 'battlepass' ? 'Battle Pass' : U === 'story' ? `Story Chapter ${String(HEROES[h.id].storyUnlock || '').replace(/^c/, '') || '?'}` : 'Not joined yet'; col = '#3a3026'; }   // STORY heroes: joined by a Story chapter
    else if (h.me) { st = 'YOU'; col = '#b06a00'; }
    else if (h.on && h.away) { st = 'Away · on a trip'; col = '#3a6ab0'; }
    else if (h.on) { st = 'In camp'; col = '#2e6a1e'; }
    const cw = Math.min(b.w - 16, measure(ctx, st, 15, 'body', 900) + 20);
    if (h.owned && (h.on || h.me)) { ctx.fillStyle = col; roundRect(ctx, cx - cw / 2, b.y + 146, cw, 22, 11); ctx.fill(); }
    text(ctx, st, cx, b.y + 158, { size: 15, font: 'body', weight: 900, color: h.owned && (h.on || h.me) ? '#fff8e0' : col, sw: 0, maxWidth: b.w - 20, italic: !h.on && !h.me });
    ctx.restore();
  }
  panel(ctx, t, mouse, R) {
    const p = this.p, n = this.picks.length, h = this.cur();
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; roundRect(ctx, P.x + 4, P.y + 6, P.w, P.h, 22); ctx.fill();
    ctx.fillStyle = '#efe2c4'; roundRect(ctx, P.x, P.y, P.w, P.h, 22); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#8a5a2a'; ctx.stroke();
    // counter + pips
    text(ctx, 'Heroes in camp', P.x + 24, P.y + 38, { size: 30, color: '#3a220e', sw: 0, align: 'left' });
    const full = n >= CAMP_CAP;
    text(ctx, `${n} / ${CAMP_CAP}`, P.x + P.w - 24, P.y + 40, { size: 40, color: full ? '#c2361c' : '#2e6a1e', stroke: '#fff8e0', sw: 3, align: 'right' });
    const pw = (P.w - 48) / CAMP_CAP;
    for (let i = 0; i < CAMP_CAP; i++) {
      const x = P.x + 24 + i * pw;
      ctx.fillStyle = i < n ? (full ? '#e0a020' : '#4a9a3a') : 'rgba(90,58,28,0.18)'; roundRect(ctx, x + 2, P.y + 66, pw - 4, 12, 6); ctx.fill();
    }
    const mode = isCustomCamp(p) ? 'Custom picks  ·  plus your own hero' : 'Auto  ·  newest recruits first, then the rest';
    text(ctx, mode, P.x + 24, P.y + 98, { size: 18, font: 'body', weight: 800, italic: true, color: '#6a4a2a', sw: 0, align: 'left', maxWidth: P.w - 48 });
    this.stage(ctx, t, mouse, R);
    // focused hero
    let y = STAGE.y + STAGE.h + 18;
    R.toggle = null;
    if (h) {
      const info = heroInfo(h.id);
      glow(ctx, P.x + 70, y + 52, 70, h.cls ? h.cls.color : '#ffd890', 0.25);
      heroHead(ctx, h.id, P.x + 70, y + 52, 46, { ring: h.cls ? h.cls.color : '#e6cf96', sil: !h.owned });
      text(ctx, info.name, P.x + 134, y + 30, { size: 32, color: '#2a1406', sw: 0, align: 'left', maxWidth: 230 });
      const bw = classBadge(ctx, h.id, P.x + 134, y + 70, { size: 16, align: 'left', dark: false }).w;
      let st = 'Resting in the tent', col = '#7a6a52';
      if (!h.owned) { st = 'Not joined yet'; col = '#7a5a3a'; }
      else if (h.me) { st = 'Your hero · always here'; col = '#b06a00'; }
      else if (h.on && h.away) { st = 'Picked · away on a trip'; col = '#3a6ab0'; }
      else if (h.on) { st = 'In the camp'; col = '#2e6a1e'; }
      text(ctx, st, P.x + 134 + bw + 12, y + 71, { size: 18, font: 'body', weight: 900, color: col, sw: 0, align: 'left', maxWidth: P.w - 170 - bw });
      // a camp line in the hero's own voice
      if (h.owned) {
        const line = speak(this.lineOf(h.id));
        if (line) {
          const qy = y + 104, lines = wrapLines(ctx, '“' + line + '”', 18, P.w - 76, 'body', 700).slice(0, 2);
          ctx.fillStyle = 'rgba(255,248,230,0.7)'; roundRect(ctx, P.x + 20, qy, P.w - 40, 22 + lines.length * 23, 12); ctx.fill();
          lines.forEach((ln, i) => text(ctx, ln, P.x + 36, qy + 22 + i * 23, { size: 18, font: 'body', weight: 700, italic: true, color: '#4a2a10', sw: 0, align: 'left', maxWidth: P.w - 72 }));
        }
      }
      y += 180;
      let label = 'Invite to camp', c = '#2e9447', dis = false;
      if (!h.owned) { label = 'Not joined yet'; dis = true; }
      else if (h.me) { label = 'Always with you'; dis = true; }
      else if (h.on) { label = 'Send to rest'; c = '#8a5a2a'; }
      else if (full) { label = 'Camp is full'; c = '#8a5a2a'; }
      const tb = { x: P.x + 20, y, w: P.w - 40, h: 58 };
      R.toggle = pillButton(ctx, label, tb.x, tb.y, tb.w, tb.h, { color: c, hot: inRect(tb, mouse.x, mouse.y), disabled: dis, key: 'Enter' });
    } else y += 180;
    // quick actions
    y += 76;
    const qw = (P.w - 40 - 20) / 3;
    const qa = [['random', 'Random', '#3a6ab0', input.lastKind === 'pad' ? 'pad:X' : 'R'], ['clear', 'Clear', '#c2461c', input.lastKind === 'pad' ? 'pad:Y' : 'C'], ['auto', 'Auto', '#6a4a8a', 'T']];
    qa.forEach(([k, lbl, col, key], i) => {
      const r = { x: P.x + 20 + i * (qw + 10), y, w: qw, h: 52 };
      R[k] = pillButton(ctx, lbl, r.x, r.y, r.w, r.h, { color: col, hot: inRect(r, mouse.x, mouse.y), key, disabled: k === 'auto' && !isCustomCamp(p) });
    });
    text(ctx, 'Your hero and the helpers (Neko, Margaret, Bruno) always stay.', P.x + P.w / 2, P.y + P.h - 20, { size: 16, font: 'body', weight: 800, italic: true, color: '#7a5a3a', sw: 0, maxWidth: P.w - 40 });
  }
  /** Live preview: the camp fire with your hero in front and every picked hero around it (real camp actors). */
  stage(ctx, t, mouse, R) {
    const S = STAGE, theme = this.s.theme;
    ctx.save();
    roundRect(ctx, S.x, S.y, S.w, S.h, 16); ctx.clip();
    ctx.fillStyle = '#20140c'; ctx.fillRect(S.x, S.y, S.w, S.h);
    if (theme) drawCover(ctx, themeBg(theme, (id) => assets.has(id)), S.x, S.y, S.w, S.h, { zoom: 1.9, oy: 30 });
    ctx.fillStyle = 'rgba(20,10,4,0.35)'; ctx.fillRect(S.x, S.y, S.w, S.h);
    const fx = S.x + S.w / 2, fy = S.y + S.h * 0.66;
    glow(ctx, fx, fy, 190, '#ffb050', 0.45 + Math.sin(t * 7) * 0.04);
    // little camp fire: stones + flame
    ctx.fillStyle = '#5a4a3a'; for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 24, fy + Math.sin(a) * 8, 8, 5, 0, 0, Math.PI * 2); ctx.fill(); }
    for (let i = 0; i < 3; i++) {
      const k = 1 - i * 0.28, fl = Math.sin(t * 9 + i) * 2;
      ctx.fillStyle = ['#ff7a1a', '#ffb02a', '#fff0a0'][i];
      ctx.beginPath(); ctx.moveTo(fx - 14 * k, fy); ctx.quadraticCurveTo(fx - 10 * k, fy - 26 * k, fx + fl, fy - 42 * k); ctx.quadraticCurveTo(fx + 10 * k, fy - 26 * k, fx + 14 * k, fy); ctx.closePath(); ctx.fill();
    }
    // positions: your hero in front of the fire, the picks on an ellipse around it
    const ids = this.picks.filter((id) => !this.away.has(id)), n = ids.length, K = 0.5;
    const spots = [{ id: this.me, x: fx + 6, y: S.y + S.h - 14, me: true }];
    ids.forEach((id, i) => {
      const a = Math.PI * (0.5 + 0.2) + (n > 1 ? i / (n - 1) : 0.5) * Math.PI * 1.6;
      const ring = i % 2 ? 0.82 : 1;
      spots.push({ id, x: fx + Math.cos(a) * 222 * ring, y: fy - 6 + Math.sin(a) * 74 * ring });
    });
    spots.sort((a, b) => a.y - b.y);
    const focus = this.cur() && this.cur().id;
    for (const sp of spots) {
      const a = this.actor(sp.id);
      a.x = sp.x / K; a.y = sp.y / K; a.facing = sp.me ? 1 : sp.x < fx ? 1 : -1;
      ctx.save(); ctx.scale(K, K);
      try { a.draw(ctx, t); } catch (e) { /* art still loading */ }
      ctx.restore();
      const hr = { x: sp.x - 30, y: sp.y - 78, w: 60, h: 80 };
      R.stage.push({ id: sp.id, r: hr });
      if (sp.id === focus) {
        const by = sp.y - 90 - a.hop * K + Math.sin(t * 5) * 3;
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(sp.x - 9, by - 10); ctx.lineTo(sp.x + 9, by - 10); ctx.lineTo(sp.x, by); ctx.closePath(); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#2a1406'; ctx.stroke();
      }
      if (sp.me) text(ctx, 'YOU', sp.x + 38, sp.y - 10, { size: 15, font: 'body', weight: 900, color: '#ffe27a', stroke: '#1a0d06', sw: 4 });
    }
    if (!n) text(ctx, 'Just you and the fire tonight...', S.x + S.w / 2, S.y + 36, { size: 20, font: 'body', weight: 800, italic: true, color: '#ffe8c0', stroke: '#1a0d06', sw: 4 });
    const awayN = this.picks.length - n;
    text(ctx, awayN ? `Live preview  ·  ${awayN} away on a trip` : 'Live preview', S.x + 12, S.y + S.h - 14, { size: 15, font: 'body', weight: 900, color: '#fff3d6', stroke: '#1a0d06', sw: 4, align: 'left' });
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = '#6a4a2a'; roundRect(ctx, S.x, S.y, S.w, S.h, 16); ctx.stroke();
  }
}

function padFace(s, k) { const mem = s.pad || {}; for (const i in mem) if (mem[i] && mem[i][k + 'P']) return true; return false; }
