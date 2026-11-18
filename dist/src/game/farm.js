// FARM (prototype, user 2026-10-22): installed into the calm Sakura camp Training room (game/training.js). Walk up and
// press Interact (E) - the action depends on the spot:
//   empty field cell -> dig a plot (up to FARM_RULES.startPlots) · empty plot -> seed picker (A/D or arrows, E plant,
//   Esc / move away cancels) · dry growing plot -> water · ripe plot -> harvest · coop -> collect eggs / feed hens ·
//   campfire -> eat one meal (+Stamina, daily cap).
// Growth runs on real time (also while away): each crop's growth is split into `waters` parts and a part only grows
// while the plot is wet; a finished part dries the plot again. ?farmspeed=N speeds the clock up for tests.
// State: profile.farm (saved with game.persist()); no profile (headless) -> a world-local state.
import { CROPS, CROP_ORDER, FARM_RULES, FARM_ITEMS } from '../data/farm.js';
import { Entity } from './entity.js';
import { input } from '../core/input.js';
import { assets } from '../core/assets.js';
import { drawSprite, drawShadow, glow, keyPrompt, text, roundRect } from '../core/render.js';
import { W, H } from '../core/engine.js';
import { activeProfile, addStamina, tickStamina } from './profile.js';

const COLS = 6, ROWS = 4, CW = 128, CH = 92, GAP = 16;
const MIN = 60000;
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

function newState(now) {
  return { v: 1, plots: {}, seeds: { ...FARM_RULES.starterSeeds }, store: {}, unlocked: FARM_RULES.startPlots,
    hens: Array.from({ length: FARM_RULES.startChickens }, () => ({ fedAt: 0, laid: true })), eggs: 0, goldEggs: 0,
    meal: { day: dayKey(now), n: 0 } };
}

class Farm {
  constructor(world) {
    this.world = world; this.game = world.game;
    const P = (this.game && this.game.params) || {};
    this.speed = Math.max(1, +P.farmspeed || 1);
    this.clock = Date.now();   // farm clock: real time, advanced by game time x speed while here (pauses with the game)
    this.profile = this.game ? activeProfile(this.game) : null;
    const st = this.profile ? this.profile.farm : null;
    this.st = st && st.v === 1 ? st : newState(this.now());
    if (this.profile) this.profile.farm = this.st;
    const v = world.arena.view;
    this.origin = { x: v.x + v.w * 0.19, y: v.y + v.h * 0.27 };   // field grid (6 x 4) on the open ground
    this.coop = { x: v.x + v.w * 0.36, y: v.y + v.h * 0.8 };
    this.pen = { x0: v.x + v.w * 0.43, x1: v.x + v.w * 0.6, y0: v.y + v.h * 0.7, y1: v.y + v.h * 0.82 };
    this.fire = world.arena.campfire || { x: v.x + v.w * 0.105, y: v.y + v.h * 0.2 };   // centre bonfire (layout campfire)
    this.target = null; this.picker = null; this.toasts = [];
    this.advanceAll();
  }
  now() { return this.clock; }
  save() { if (this.game && this.game.persist) this.game.persist(); }
  toast(msg, col = '#fff3c4') { this.toasts.push({ msg, col, t: 0 }); if (this.toasts.length > 4) this.toasts.shift(); }
  cell(i) { const c = i % COLS, r = Math.floor(i / COLS); return { x: this.origin.x + c * (CW + GAP), y: this.origin.y + r * (CH + GAP), w: CW, h: CH, cx: this.origin.x + c * (CW + GAP) + CW / 2, cy: this.origin.y + r * (CH + GAP) + CH / 2 }; }
  dug() { return Object.keys(this.st.plots).length; }

  // ---------------------------------------------------------------- growth
  advance(pl, now) {
    if (!pl.crop) { pl.lastT = now; return; }
    const C = CROPS[pl.crop];
    if (pl.wet && pl.prog < 1) {
      const seg = 1 / C.waters, end = Math.min(1, (Math.floor(pl.prog / seg + 1e-9) + 1) * seg);
      pl.prog = Math.min(end, pl.prog + Math.max(0, now - (pl.lastT || now)) / MIN / C.grow);
      if (pl.prog >= end - 1e-9) { pl.prog = end; if (end < 1) pl.wet = false; }
    }
    pl.lastT = now;
  }
  advanceAll() {
    const now = this.now();
    for (const k in this.st.plots) this.advance(this.st.plots[k], now);
    for (const h of this.st.hens) if (!h.laid && h.fedAt && now - h.fedAt >= FARM_RULES.layMinutes * MIN) {
      h.laid = true;
      if (Math.random() < FARM_RULES.goldenEggChance) this.st.goldEggs++; else this.st.eggs++;
    }
  }
  stage(pl) { return !pl.crop ? -1 : pl.prog >= 1 ? 3 : Math.min(2, Math.floor(pl.prog * 3)); }
  minsLeft(pl) {
    const C = CROPS[pl.crop]; return Math.max(0, Math.ceil((1 - pl.prog) * C.grow / this.speed));
  }

  // ---------------------------------------------------------------- what Interact would do here
  findTarget(p) {
    const fx = p.x, fy = p.y;
    for (let i = 0; i < COLS * ROWS; i++) {
      const c = this.cell(i);
      if (fx > c.x - 14 && fx < c.x + c.w + 14 && fy > c.y - 10 && fy < c.y + c.h + 26) {
        const pl = this.st.plots[i];
        if (!pl) return this.dug() < this.st.unlocked ? { kind: 'dig', i, c, label: 'ขุดแปลง' } : { kind: 'full', i, c, label: `ขุดได้ ${this.st.unlocked} แปลง` };
        if (!pl.crop) return { kind: 'plant', i, c, label: 'เลือกเมล็ด' };
        const s = this.stage(pl);
        if (s === 3) return { kind: 'harvest', i, c, label: `เก็บ${CROPS[pl.crop].th}` };
        if (!pl.wet) return { kind: 'water', i, c, label: 'รดน้ำ' };
        return { kind: 'wait', i, c, label: `อีก ${this.minsLeft(pl)} นาที` };
      }
    }
    if (Math.hypot(fx - this.coop.x, fy - this.coop.y) < 170) {
      if (this.st.eggs + this.st.goldEggs > 0) return { kind: 'eggs', label: `เก็บไข่ (${this.st.eggs + this.st.goldEggs})`, at: this.coop };
      const hungry = this.st.hens.filter((h) => this.hungry(h)).length;
      if (hungry) return { kind: 'feed', label: this.feedItem() ? `ให้อาหารไก่ (${hungry} ตัว)` : 'ไม่มีอาหารไก่', at: this.coop, n: hungry };
      return { kind: 'wait', label: 'ไก่อิ่มแล้ว รอไข่', at: this.coop };
    }
    if (Math.hypot(fx - this.fire.x, fy - this.fire.y) < 190) {
      const m = this.st.meal, left = FARM_RULES.dailyStamina - (m.day === dayKey(this.now()) ? m.n : 0);
      if (left <= 0) return { kind: 'wait', label: 'อิ่มแล้ววันนี้', at: this.fire };
      return { kind: 'eat', label: this.mealItem() ? `กินอาหาร (+${FARM_RULES.staminaPerMeal} Stamina)` : 'ไม่มีอาหาร', at: this.fire };
    }
    return null;
  }
  hungry(h) { return h.laid && (!h.fedAt || dayKey(h.fedAt) !== dayKey(this.now())); }
  feedItem() { const s = this.st.store; return (s.rice > 0 && 'rice') || CROP_ORDER.find((id) => s[id] > 0) || null; }
  mealItem() {
    const s = this.st.store;
    if (s.goldegg > 0) return 'goldegg';
    if (s.egg > 0) return 'egg';
    return CROP_ORDER.slice().sort((a, b) => CROPS[b].food - CROPS[a].food).find((id) => s[id] > 0) || null;
  }

  // ---------------------------------------------------------------- actions
  act(p, t) {
    const W0 = this.world, st = this.st, now = this.now(), fx = W0.fx, par = W0.particles;
    const sfx = (n, o) => { if (this.game && this.game.audio) this.game.audio.sfx(n, o); };
    if (t.kind === 'dig') {
      st.plots[t.i] = { crop: null, prog: 0, wet: false, lastT: now, harvests: 0 };
      par.burst('dust', t.c.cx, t.c.cy, 14, { r: 30 }); sfx('hit', { vol: 0.4, pitch: 0.7 }); this.toast('ขุดแปลงแล้ว');
    } else if (t.kind === 'plant') {
      const have = CROP_ORDER.filter((id) => st.seeds[id] > 0);
      if (!have.length) { this.toast('ไม่มีเมล็ดเหลือ', '#ffb0a0'); return; }
      this.picker = { i: t.i, list: have, sel: 0, p, t: 0 }; W0.inputLock = p; sfx('ui_confirm', { vol: 0.5 });
      return;
    } else if (t.kind === 'water') {
      const pl = st.plots[t.i]; pl.wet = true; pl.lastT = now;
      par.burst('magic', t.c.cx, t.c.cy - 10, 16, { color: '#6fc8ff', r: 40 }); sfx('pickup', { vol: 0.4, pitch: 1.3 }); this.toast('รดน้ำแล้ว', '#a8e0ff');
    } else if (t.kind === 'harvest') {
      const pl = st.plots[t.i], C = CROPS[pl.crop];
      st.store[C.id] = (st.store[C.id] || 0) + C.yield;
      const sb = C.seedBack + (Math.random() < C.seedChance ? 1 : 0);
      if (sb) st.seeds[C.id] = (st.seeds[C.id] || 0) + sb;
      pl.harvests = (pl.harvests || 0) + 1;
      if (C.regrow && pl.harvests < C.regrow) { pl.prog = 2 / 3; pl.wet = false; }
      else { pl.crop = null; pl.prog = 0; pl.wet = false; pl.harvests = 0; }
      par.burst('confetti', t.c.cx, t.c.cy - 30, 20, { r: 30 }); if (fx.sticker) fx.sticker(t.c.cx, t.c.cy - 90, `+${C.yield} ${C.th}`, C.color);
      sfx('pickup', { vol: 0.6 }); this.toast(`เก็บ${C.th} +${C.yield}${sb ? ` · เมล็ด +${sb}` : ''}`, '#c8ffb0');
    } else if (t.kind === 'eggs') {
      const n = st.eggs, g = st.goldEggs;
      st.store.egg = (st.store.egg || 0) + n; st.store.goldegg = (st.store.goldegg || 0) + g; st.eggs = 0; st.goldEggs = 0;
      par.burst('confetti', this.coop.x, this.coop.y - 40, 14, { r: 30 }); sfx('pickup', { vol: 0.6 });
      this.toast(`เก็บไข่ +${n}${g ? ` · ไข่ทองคำ +${g}` : ''}`, '#fff0b0');
    } else if (t.kind === 'feed') {
      let fed = 0;
      for (const h of st.hens) {
        if (!this.hungry(h)) continue;
        const it = this.feedItem(); if (!it) break;
        st.store[it]--; h.fedAt = now; h.laid = false; fed++;
      }
      if (!fed) { this.toast('ไม่มีอาหารไก่ ปลูกข้าวหรือผักก่อน', '#ffb0a0'); return; }
      par.burst('spark', this.coop.x, this.coop.y - 30, 12, { color: '#ffe08a', r: 40 }); sfx('ui_confirm', { vol: 0.5 });
      this.toast(`ให้อาหารไก่ ${fed} ตัว · ไข่ออกใน ${Math.ceil(FARM_RULES.layMinutes / this.speed)} นาที`, '#fff0b0');
    } else if (t.kind === 'eat') {
      const m = st.meal, d = dayKey(now);
      if (m.day !== d) { m.day = d; m.n = 0; }
      if (m.n >= FARM_RULES.dailyStamina) { this.toast(`วันนี้กินครบ ${FARM_RULES.dailyStamina} มื้อแล้ว`, '#ffb0a0'); return; }
      const it = this.mealItem();
      if (!it) { this.toast('ไม่มีอาหาร เก็บผักหรือไข่ก่อน', '#ffb0a0'); return; }
      st.store[it]--;
      m.n++;
      const gain = it === 'goldegg' ? FARM_RULES.staminaPerMeal * 2 : FARM_RULES.staminaPerMeal;
      const cur = this.profile ? addStamina(this.profile, gain) : null;
      par.burst('holy', this.fire.x, this.fire.y - 40, 18, { colors: ['#ffd23f', '#7dff8a'], r: 30 }); sfx('blessing', { vol: 0.5 });
      this.toast(`กิน${FARM_ITEMS[it]} +${gain} Stamina${cur != null ? ` (${cur})` : ''} · วันนี้ ${m.n}/${FARM_RULES.dailyStamina}`, '#b0ffb0');
    } else return;
    this.save();
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const W0 = this.world;
    this.clock = Math.max(this.clock + dt * 1000 * this.speed, this.speed === 1 ? Date.now() : 0);
    this.advanceAll();
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter((t) => t.t < 3.2);
    const p = W0.players.find((q) => !q.isBot && !q.dead && !q.out) || W0.players[0];
    if (!p) return;
    if (this.picker) {   // seed picker owns the keys
      const k = this.picker; k.t += dt;
      const L = input.pressedKey('KeyA') || input.pressedKey('ArrowLeft'), R = input.pressedKey('KeyD') || input.pressedKey('ArrowRight');
      if (L) k.sel = (k.sel + k.list.length - 1) % k.list.length;
      if (R) k.sel = (k.sel + 1) % k.list.length;
      if (k.t > 0.15 && (input.pressedKey('KeyE') || input.pressedKey('Enter') || input.pressedKey('Space'))) {
        const id = k.list[k.sel], pl = this.st.plots[k.i], now = this.now();
        this.st.seeds[id]--; pl.crop = id; pl.prog = 0; pl.wet = false; pl.lastT = now; pl.harvests = 0;
        const c = this.cell(k.i);
        W0.particles.burst('spark', c.cx, c.cy, 10, { color: CROPS[id].color, r: 30 });
        this.toast(`ปลูก${CROPS[id].th}แล้ว · อย่าลืมรดน้ำ`, '#c8ffb0'); this.save();
        this.picker = null; W0.inputLock = null;
      } else if (input.pressedKey('Escape') || input.pressedKey('KeyQ')) { this.picker = null; W0.inputLock = null; }
      return;
    }
    this.target = this.findTarget(p);
    if (this.target && p.input && p.input.interactP && this.target.kind !== 'wait' && this.target.kind !== 'full') this.act(p, this.target);
  }

  // ---------------------------------------------------------------- drawing (world space)
  renderGround(ctx) {
    for (let i = 0; i < COLS * ROWS; i++) {
      const c = this.cell(i), pl = this.st.plots[i];
      if (!pl) {   // faint stake outline where a plot can go
        if (this.dug() < this.st.unlocked) { ctx.save(); ctx.setLineDash([8, 8]); roundRect(ctx, c.x, c.y, c.w, c.h, 14); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,240,200,0.28)'; ctx.stroke(); ctx.restore(); }
        continue;
      }
      roundRect(ctx, c.x - 3, c.y - 3, c.w + 6, c.h + 6, 16); ctx.fillStyle = 'rgba(40,22,10,0.55)'; ctx.fill();
      roundRect(ctx, c.x, c.y, c.w, c.h, 14); ctx.fillStyle = pl.wet ? '#4a2c18' : '#7a5230'; ctx.fill();
      ctx.strokeStyle = pl.wet ? 'rgba(20,10,4,0.55)' : 'rgba(60,34,14,0.6)'; ctx.lineWidth = 3;
      for (let k = 1; k < 4; k++) { const y = c.y + (c.h * k) / 4; ctx.beginPath(); ctx.moveTo(c.x + 10, y); ctx.lineTo(c.x + c.w - 10, y); ctx.stroke(); }
      if (pl.wet) { ctx.fillStyle = 'rgba(140,200,255,0.12)'; roundRect(ctx, c.x + 6, c.y + 6, c.w - 12, c.h * 0.35, 10); ctx.fill(); }
    }
    const t = this.target;
    if (t && t.c) { roundRect(ctx, t.c.x - 4, t.c.y - 4, t.c.w + 8, t.c.h + 8, 16); ctx.lineWidth = 4; ctx.strokeStyle = '#ffd86a'; ctx.stroke(); }
    // hen pen fence (drawn)
    const P = this.pen;
    ctx.save(); ctx.strokeStyle = '#6a4424'; ctx.lineWidth = 6; ctx.setLineDash([2, 18]); ctx.lineCap = 'round';
    roundRect(ctx, P.x0, P.y0, P.x1 - P.x0, P.y1 - P.y0, 20); ctx.stroke(); ctx.restore();
  }
  renderCrops(ctx, world, row) {
    for (let i = row * COLS; i < (row + 1) * COLS; i++) {
      const pl = this.st.plots[i]; if (!pl || !pl.crop) continue;
      const c = this.cell(i), s = this.stage(pl), id = `farm/crop_${pl.crop}_${s}`;
      for (const [ox, oy] of [[-30, -6], [30, -6], [0, 22]]) {
        const x = c.cx + ox, y = c.cy + oy + 10, h = [34, 52, 70, 84][s];
        if (assets.has(id)) drawSprite(ctx, id, x, y, { h, zoom: world.camera.zoom });
        else { ctx.fillStyle = s === 3 ? CROPS[pl.crop].color : '#5fbf4a'; ctx.beginPath(); ctx.ellipse(x, y - h * 0.4, h * 0.25, h * 0.4, 0, 0, Math.PI * 2); ctx.fill(); }
      }
      if (s === 3) glow(ctx, c.cx, c.cy - 20, 60 + 6 * Math.sin((world.time || 0) * 4 + i), '#fff3a0', 0.35);
    }
  }
  renderOverhead(ctx, world) {
    const t = this.target; if (!t || this.picker) return;
    const x = t.c ? t.c.cx : t.at.x, y = t.c ? t.c.y - 40 : t.at.y - 150;
    const ok = t.kind !== 'wait' && t.kind !== 'full';
    let kw = 0;
    if (ok) kw = keyPrompt(ctx, 'E', x - 60, y, { size: 28 });
    text(ctx, t.label, ok ? x - 60 + kw / 2 + 10 : x, y + 1, { size: 28, font: 'body', weight: 800, color: ok ? '#fff3c4' : '#d8d0c0', sw: 6, align: ok ? 'left' : 'center' });
  }

  // ---------------------------------------------------------------- HUD (screen space)
  renderHUD(ctx) {
    const st = this.st, x = 22, y = 22, w = 330;
    const rows = [['เมล็ด', CROP_ORDER.filter((id) => st.seeds[id] > 0).map((id) => `${CROPS[id].th} ${st.seeds[id]}`).join(' · ') || '-'],
      ['ผลผลิต', Object.keys(FARM_ITEMS).filter((k) => st.store[k] > 0).map((k) => `${FARM_ITEMS[k]} ${st.store[k]}`).join(' · ') || '-'],
      ['ไก่', `${st.hens.length} ตัว · ไข่รอเก็บ ${st.eggs + st.goldEggs}`],
      ['อาหารวันนี้', `${st.meal.day === dayKey(this.now()) ? st.meal.n : 0}/${FARM_RULES.dailyStamina} มื้อ${this.profile ? ` · Stamina ${tickStamina(this.profile).cur}` : ''}`]];
    const h = 46 + rows.length * 34;
    ctx.save();
    roundRect(ctx, x, y, w + 120, h, 16); ctx.fillStyle = 'rgba(16,12,24,0.78)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(232,200,120,0.6)'; ctx.stroke();
    text(ctx, 'ฟาร์มของเรา', x + 18, y + 24, { size: 24, font: 'body', weight: 800, color: '#ffd86a', sw: 4, align: 'left' });
    if (this.speed > 1) text(ctx, `x${this.speed} เวลา`, x + w + 100, y + 24, { size: 16, font: 'body', color: '#a8e0ff', sw: 3, align: 'right' });
    rows.forEach(([k, v], i) => {
      text(ctx, k, x + 18, y + 60 + i * 34, { size: 18, font: 'body', weight: 700, color: '#c8b890', sw: 3, align: 'left' });
      text(ctx, v, x + 120, y + 60 + i * 34, { size: 18, font: 'body', weight: 700, color: '#fff3e0', sw: 3, align: 'left', maxWidth: w - 10 });
    });
    ctx.restore();
    // toasts (bottom centre, above the hero card; hidden under the seed picker)
    if (!this.picker) this.toasts.forEach((t, i) => {
      const a = t.t > 2.6 ? Math.max(0, 1 - (t.t - 2.6) / 0.6) : 1;
      text(ctx, t.msg, W / 2, H - 230 - (this.toasts.length - 1 - i) * 38 - Math.min(1, t.t * 4) * 6, { size: 26, font: 'body', weight: 800, color: t.col, sw: 6, alpha: a });
    });
    // seed picker
    const k = this.picker;
    if (k) {
      const n = k.list.length, cw = 150, tw = n * cw + (n - 1) * 14, x0 = W / 2 - tw / 2, y0 = H / 2 + 40;
      roundRect(ctx, x0 - 24, y0 - 64, tw + 48, 250, 20); ctx.fillStyle = 'rgba(16,12,24,0.88)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd86a'; ctx.stroke();
      text(ctx, 'เลือกเมล็ดที่จะปลูก', W / 2, y0 - 34, { size: 26, font: 'body', weight: 800, color: '#ffd86a', sw: 5 });
      k.list.forEach((id, i) => {
        const C = CROPS[id], cx = x0 + i * (cw + 14), on = i === k.sel;
        roundRect(ctx, cx, y0, cw, 150, 14); ctx.fillStyle = on ? 'rgba(80,60,20,0.95)' : 'rgba(40,32,52,0.9)'; ctx.fill();
        ctx.lineWidth = on ? 4 : 2; ctx.strokeStyle = on ? '#ffd86a' : 'rgba(232,220,192,0.4)'; ctx.stroke();
        if (assets.has(`farm/crop_${id}_3`)) drawSprite(ctx, `farm/crop_${id}_3`, cx + cw / 2, y0 + 96, { h: 74 });
        text(ctx, C.th, cx + cw / 2, y0 + 116, { size: 20, font: 'body', weight: 800, color: '#fff3e0', sw: 4 });
        text(ctx, `เมล็ด ${this.st.seeds[id]} · ${Math.ceil(C.grow / this.speed)} นาที · รดน้ำ ${C.waters}`, cx + cw / 2, y0 + 138, { size: 13, font: 'body', color: '#c8b890', sw: 3, maxWidth: cw - 8 });
      });
      text(ctx, 'A / D เลือก · E ปลูก · Esc ยกเลิก', W / 2, y0 + 172, { size: 18, font: 'body', color: '#d8d0c0', sw: 4 });
    }
  }
}

/** Ground + crops + overhead drawing entity (kind 'effect': world.effects runs update / render / renderGround). */
class FarmLayer extends Entity {
  constructor(farm, row) {
    super({ kind: 'effect', x: 0, y: farm.origin.y + row * (CH + GAP) + CH, r: 0, height: 0 });
    this.farm = farm; this.row = row; this.solid = false;
  }
  update(dt) { if (this.row === 0) this.farm.update(dt); }
  renderGround(ctx) { if (this.row === 0) this.farm.renderGround(ctx); }
  render(ctx, world) { this.farm.renderCrops(ctx, world, this.row); }
  renderOverhead(ctx, world) { if (this.row === 0) this.farm.renderOverhead(ctx, world); }
}

class Coop extends Entity {
  constructor(farm) { super({ kind: 'effect', x: farm.coop.x, y: farm.coop.y, r: 0, height: 0 }); this.farm = farm; this.solid = false; }
  update() {}
  render(ctx, world) {
    drawShadow(ctx, this.x, this.y, 150, 36, 0.35);
    if (assets.has('farm/coop')) drawSprite(ctx, 'farm/coop', this.x, this.y, { h: 300, zoom: world.camera.zoom });
    else { ctx.fillStyle = '#8a5a30'; ctx.fillRect(this.x - 80, this.y - 120, 160, 120); ctx.fillStyle = '#5a3418'; ctx.beginPath(); ctx.moveTo(this.x - 100, this.y - 115); ctx.lineTo(this.x, this.y - 180); ctx.lineTo(this.x + 100, this.y - 115); ctx.fill(); }
    const n = this.farm.st.eggs, g = this.farm.st.goldEggs;
    for (let i = 0; i < Math.min(6, n + g); i++) {
      const id = i < g ? 'farm/goldegg' : 'farm/egg', ex = this.x + 70 + (i % 3) * 22, ey = this.y + 6 + Math.floor(i / 3) * 16;
      if (assets.has(id)) drawSprite(ctx, id, ex, ey, { h: 22, zoom: world.camera.zoom });
      else { ctx.fillStyle = i < g ? '#ffd23f' : '#fff4e0'; ctx.beginPath(); ctx.ellipse(ex, ey - 9, 7, 9, 0, 0, Math.PI * 2); ctx.fill(); }
    }
  }
}

class Hen extends Entity {
  constructor(farm, k) {
    const P = farm.pen;
    super({ kind: 'effect', x: P.x0 + 40 + Math.random() * (P.x1 - P.x0 - 80), y: P.y0 + 30 + Math.random() * (P.y1 - P.y0 - 50), r: 0, height: 0 });
    this.farm = farm; this.k = k; this.solid = false; this.tx = this.x; this.ty = this.y; this.wait = Math.random() * 2; this.face = 1; this.peck = 0;
  }
  update(dt) {
    const P = this.farm.pen;
    this.age += dt;
    if (this.peck > 0) { this.peck -= dt; return; }
    const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
    if (d < 6) {
      this.wait -= dt;
      if (this.wait <= 0) {
        if (Math.random() < 0.4) { this.peck = 0.8 + Math.random(); this.wait = 0.5; return; }
        this.tx = P.x0 + 40 + Math.random() * (P.x1 - P.x0 - 80); this.ty = P.y0 + 30 + Math.random() * (P.y1 - P.y0 - 50); this.wait = 1 + Math.random() * 2.5;
      }
    } else { const v = 60 * dt; this.x += (dx / d) * Math.min(v, d); this.y += (dy / d) * Math.min(v, d); this.face = dx >= 0 ? 1 : -1; }
  }
  render(ctx, world) {
    const moving = Math.hypot(this.tx - this.x, this.ty - this.y) > 6 && !(this.peck > 0);
    const fr = this.peck > 0 ? 2 : moving ? (Math.floor(this.age * 6) % 2 ? 1 : 0) : (this.farm.hungry(this.farm.st.hens[this.k] || {}) ? 0 : 3);
    drawShadow(ctx, this.x, this.y, 22, 7, 0.3);
    if (assets.has(`farm/hen_${fr}`)) drawSprite(ctx, `farm/hen_${fr}`, this.x, this.y, { h: 66, flip: this.face < 0, zoom: world.camera.zoom });
    else { ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.ellipse(this.x, this.y - 18, 16, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#e83a2a'; ctx.fillRect(this.x + this.face * 8, this.y - 36, 6, 6); }
  }
}

/** Put the farm into a world (called by the calm Training room). Returns the Farm (objective.farm draws the HUD). */
export function installFarm(world) {
  const farm = new Farm(world);
  for (let r = 0; r < ROWS; r++) world.add(new FarmLayer(farm, r));
  world.add(new Coop(farm));
  farm.st.hens.forEach((_, k) => world.add(new Hen(farm, k)));
  return farm;
}
