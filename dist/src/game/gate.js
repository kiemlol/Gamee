// CAMP GATE (user 2026-10-22, Sakura camp): a closed gate stands in the wall's only gateway. It blocks everybody (solid
// obstacle circles along layout.gate.line) and takes HITS: every enemy-side hero (red team / monsters) standing at it
// bashes it once per GATE_HIT_EVERY s; GATE_HITS[lv] hits break it (40 at Lv 1). Broken -> passable, broken art.
// Upgrades (Lv 1-4) are bought at the gate in the calm farm room with farm produce (profile.farm.gateLv).
// Art: assets/img/farm/gate_closed.png / gate_broken.png = overlays cut from the background at layout.gate.box.
import { Entity } from './entity.js';
import { assets } from '../core/assets.js';
import { bar, text, keyPrompt } from '../core/render.js';
import { ARENA_SCALE } from '../data/biomes.js';
import { activeProfile } from './profile.js';
import { FARM_ITEMS } from '../data/farm.js';

export const GATE_HITS = [0, 40, 60, 80, 100];   // doubled (user 2026-10-22)
/** Upgrade costs (farm storage) to reach Lv 2..4. */
export const GATE_COST = [null, null, { carrot: 5 }, { cabbage: 5, rice: 3 }, { pumpkin: 2, egg: 3 }];
const GATE_HIT_EVERY = 1.5;   // s between two bashes of one attacker

export class Gate extends Entity {
  constructor(world, G, opts = {}) {
    const v = world.arena.view, K = ARENA_SCALE;
    const box = G.box.map((q, i) => (i % 2 ? v.y + q * v.h : v.x + q * v.w));
    super({ kind: 'effect', x: (box[0] + box[2]) / 2, y: box[3] - 10, r: 0, height: 0 });
    this.solid = false; this.box = box; this.K = K;
    this.line = G.line.map(([x, y]) => ({ x: v.x + x * v.w, y: v.y + y * v.h }));
    this.profile = world.game ? activeProfile(world.game) : null;
    this.lv = Math.max(1, Math.min(4, (this.profile && this.profile.farm && this.profile.farm.gateLv) || 1));
    this.maxHits = GATE_HITS[this.lv]; this.hits = this.maxHits;
    this.broken = false; this.flash = 0; this.cd = new Map(); this.near = null;
    this.calm = !!opts.calm;   // calm farm room: upgrades, no attackers
    this.obs = [];
    const [a, b] = this.line, n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 22));
    for (let i = 0; i <= n; i++) this.obs.push({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n, r: 26, gate: true, wall: true });
    world.arena.obstacles.push(...this.obs);
  }
  get cx() { return (this.line[0].x + this.line[1].x) / 2; }
  get cy() { return (this.line[0].y + this.line[1].y) / 2; }
  /** Enemy side of this world: monsters + (Bot Battle) the red heroes. */
  attackers(world) {
    const L = world.enemies.filter((e) => e && !e.dead && !e._killed && !e.out);
    return L;
  }
  update(dt, world) {
    this.age += dt; this.flash = Math.max(0, this.flash - dt * 4);
    if (this.broken) return;
    for (const [k, v] of this.cd) if (v > 0) this.cd.set(k, v - dt);   // per-attacker bash / shot cooldowns
    this.guard(world);
    for (const e of this.attackers(world)) {
      if (Math.hypot(e.x - this.cx, e.y - this.cy) > 150) continue;
      if ((this.cd.get(e) || 0) > 0) continue;
      this.cd.set(e, GATE_HIT_EVERY);
      this.hit(world, e);
      if (this.broken) return;
    }
    // calm farm room: E at the gate (inside) = upgrade
    this.near = null;
    if (this.calm) {
      const p = world.players.find((q) => !q.isBot && !q.dead);
      if (p && Math.hypot(p.x - this.cx, p.y - this.cy) < 190) {
        this.near = p;
        if (p.input && p.input.interactP) this.upgrade(world);
      }
    }
  }
  /** While the gate stands nobody crosses the camp's wall line (x = line x): blink / teleport / dash skills used to put
   *  attackers straight into the camp (user 2026-10-22). A unit that ends a frame on the other side is put back where it
   *  was. Enemy-side projectiles crossing the wall line are stopped; at the gateway they count as hits on the gate. */
  guard(world) {
    const lx = this.line[0].x, y0 = Math.min(this.line[0].y, this.line[1].y), y1 = Math.max(this.line[0].y, this.line[1].y);
    const seen = this.seen || (this.seen = new Map()), alive = new Set();
    for (const L of [world.players, world.allies, world.enemies]) for (const e of L) {
      if (!e || e.dead || e.out) continue;
      alive.add(e);
      const p = seen.get(e);
      if (p && (p.x > lx) !== (e.x > lx)) {
        e.x = p.x; e.y = p.y; e.vx = 0; e.vy = 0;   // back to its own side
        if (e.dashT > 0) e.dashT = 0;
        continue;
      }
      if (p) { p.x = e.x; p.y = e.y; } else seen.set(e, { x: e.x, y: e.y });
    }
    for (const e of seen.keys()) if (!alive.has(e)) seen.delete(e);
    // projectiles of the attacking side
    const pseen = this.pseen || (this.pseen = new Map());
    for (const pr of world.projectiles) {
      if (!pr || pr.dead) continue;
      const enemySide = pr._side === 'red' || pr.team === 'red' || pr.team === 'enemy' || (pr.source && (pr.source._side === 'red' || pr.source.kind === 'enemy'));
      if (!enemySide) continue;
      const px = pseen.get(pr);
      pseen.set(pr, pr.x);
      if (px == null || !(px > lx && pr.x <= lx)) continue;
      pr.dead = true;
      world.particles.burst('spark', lx, pr.y - 20, 4, { color: '#ffd08a', r: 14 });
      if (pr.y > y0 - 140 && pr.y < y1 + 60) {   // at the gateway: a hit on the gate (one per shooter per GATE_HIT_EVERY)
        const by = pr.source || pr, t = this.cd.get(by) || 0;
        if (t <= 0) { this.cd.set(by, GATE_HIT_EVERY); this.hit(world, null); if (this.broken) return; }
      }
    }
    for (const pr of pseen.keys()) if (pr.dead || !world.projectiles.includes(pr)) pseen.delete(pr);
  }
  hit(world, by) {
    this.hits -= 1; this.flash = 1;
    if (by) by.facing = by.x < this.cx ? 1 : -1;
    world.particles.burst('spark', this.cx + (Math.random() - 0.5) * 40, this.cy - 60 - Math.random() * 60, 6, { color: '#ffd08a', r: 20 });
    if (world.fx && world.fx.number) world.fx.number(this.cx, this.cy - 120, 1, { text: `${this.hits}`, color: '#ffcf8a' });
    if (world.game && world.game.audio) world.game.audio.sfx('hit', { vol: 0.5, pitch: 0.6 });
    if (world.shake) world.shake(2, 0.08);
    if (this.hits <= 0) this.break(world);
  }
  break(world) {
    this.broken = true; this.hits = 0;
    const L = world.arena.obstacles;
    for (const o of this.obs) { const i = L.indexOf(o); if (i >= 0) L.splice(i, 1); }
    world.particles.burst('dust', this.cx, this.cy - 40, 40, { r: 60 });
    world.particles.burst('spark', this.cx, this.cy - 60, 30, { color: '#ffb060', r: 50 });
    if (world.fx && world.fx.sticker) world.fx.sticker(this.cx, this.cy - 200, 'ประตูแตก!', '#ff6a4a');
    if (world.shake) world.shake(10, 0.4);
    if (world.game && world.game.audio) world.game.audio.sfx('explosion', { vol: 0.7 });
  }
  cost() { return GATE_COST[this.lv + 1] || null; }
  canPay(st, c) { return !!c && Object.entries(c).every(([k, n]) => (st.store[k] || 0) >= n); }
  upgrade(world) {
    const st = this.profile && this.profile.farm, c = this.cost(), farm = world.objective && world.objective.farm;
    if (!c) { if (farm) farm.toast('ประตูเลเวลสูงสุดแล้ว'); return; }
    if (!st || !this.canPay(st, c)) { if (farm) farm.toast('ผลผลิตไม่พอสำหรับอัปเกรดประตู', '#ffb0a0'); return; }
    for (const [k, n] of Object.entries(c)) st.store[k] -= n;
    this.lv += 1; st.gateLv = this.lv; this.maxHits = this.hits = GATE_HITS[this.lv];
    world.particles.burst('holy', this.cx, this.cy - 80, 24, { colors: ['#ffd23f', '#fff4c0'], r: 40 });
    if (world.fx && world.fx.sticker) world.fx.sticker(this.cx, this.cy - 200, `ประตู Lv${this.lv}!`, '#ffd23f');
    if (farm) { farm.toast(`อัปเกรดประตูเป็น Lv${this.lv} · ทน ${this.maxHits} ครั้ง`, '#ffe08a'); farm.save(); }
  }
  render(ctx) {
    const id = this.broken ? 'farm/gate_broken' : 'farm/gate_closed';
    if (!assets.has(id)) return;
    const img = assets.img(id), [x0, y0, x1, y1] = this.box;
    ctx.save();
    if (this.flash > 0 && !this.broken) { ctx.translate((Math.random() - 0.5) * 6 * this.flash, 0); }
    ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0);
    ctx.restore();
  }
  renderOverhead(ctx, world) {
    const x = this.cx, y = this.box[1] - 20;
    if (!this.broken && (this.hits < this.maxHits || !this.calm)) {
      bar(ctx, x - 70, y, 140, 14, this.hits / this.maxHits, { fill: this.hits / this.maxHits > 0.35 ? '#ffd23f' : '#ff4a3a', skew: 4 });
      text(ctx, `ประตู Lv${this.lv}  ${this.hits}/${this.maxHits}`, x, y - 16, { size: 20, font: 'body', weight: 800, color: '#fff3d8', sw: 5 });
    }
    if (this.near && !this.broken) {
      const c = this.cost();
      const label = c ? `อัปเกรดประตู Lv${this.lv + 1} (${Object.entries(c).map(([k, n]) => `${FARM_ITEMS[k]} ${n}`).join(' · ')})` : `ประตู Lv${this.lv} (สูงสุด) ทน ${this.maxHits} ครั้ง`;
      const ly = y - 50;
      let kw = 0; if (c) kw = keyPrompt(ctx, 'E', x - 160, ly, { size: 26 });
      text(ctx, label, c ? x - 160 + kw / 2 + 10 : x, ly + 1, { size: 24, font: 'body', weight: 800, color: '#fff3c4', sw: 6, align: c ? 'left' : 'center' });
    }
  }
}
