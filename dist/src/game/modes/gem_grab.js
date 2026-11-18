// Mission mode: GEM GRAB (Brawl Stars). The Gem Mine in the middle pops out a gem every few seconds; heroes grab them
// by walking over them (each hero carries their own). When the party holds the target count a countdown starts — drop
// below it and the countdown resets. A downed hero spills every gem they carry. Gem Snatchers (new monster) sprint for
// loose gems, mug carriers and try to escape through the arena edge with up to 3; killing one drops its haul.
// Win: the countdown runs out (bonus for gems over the target). Fail: the mine collapses when the time limit ends.
import { clamp, rng, fmtTime } from '../../core/math.js';
import { drawSprite, drawShadow, glow, text, ring, rgba } from '../../core/render.js';
import { assets } from '../../core/assets.js';
import { Entity } from '../entity.js';
import { ModeObjective, standing, aliveEnemy, freePoint, clearSpot, talk, drawPlate, plateBar, label, drawHint, drawRetreat,
  offscreenArrow, iconGem, TAU } from './common.js';

const GEM_COLS = ['#c07aff', '#5ff0ff', '#ff6ad5', '#7dff8a', '#ffd23f'];
const HOLD = 12, TIME_LIMIT = 200, PICK_R = 50;

class Gem extends Entity {
  constructor(x, y, vx, vy) {
    super({ kind: 'effect', x, y, r: 12 });
    this.solid = false; this.vx = vx; this.vy = vy; this.z = 50; this.vz = 360;
    this.claim = null; this.taken = false; this.col = GEM_COLS[(Math.random() * GEM_COLS.length) | 0];
    this.flying = true;   // world.clampToArena: keep inside bounds, ignore obstacle push (it bounces off them below)
  }
  update(dt, world) {
    this.age += dt;
    if (this.z > 0 || this.vz > 0) {
      this.vz -= 1100 * dt; this.z += this.vz * dt;
      if (this.z <= 0) { this.z = 0; this.vz = this.vz < -160 ? -this.vz * 0.35 : 0; }
    }
    const f = Math.exp(-(this.z > 0 ? 0.6 : 4.5) * dt);
    this.vx *= f; this.vy *= f;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const b = world.arena.bounds;
    this.x = clamp(this.x, b.x + 40, b.x + b.w - 40); this.y = clamp(this.y, b.y + 30, b.y + b.h - 30);
    const q = freePoint(world, this.x, this.y, 16);
    this.x = q.x; this.y = q.y;
  }
  render(ctx) {
    const bob = this.z > 0 ? 0 : Math.sin(this.age * 4 + this.id) * 4;
    drawShadow(ctx, this.x, this.y, 14, 5, 0.35);
    iconGem(ctx, this.x, this.y - 20 - this.z + bob, 14, this.col);
  }
  renderTop(ctx) {
    glow(ctx, this.x, this.y - 20 - this.z, 34 + 5 * Math.sin(this.age * 6), this.col, 0.55);
  }
  addLights(L) { L.add(this.x, this.y - 20, 100, { color: this.col, intensity: 0.55, glow: 0.5 }); }
}

class GemMine extends Entity {
  constructor(obj, x, y) { super({ kind: 'effect', x, y, r: 0, height: 160 }); this.obj = obj; this.solid = false; this.pop = 0; }
  update(dt) { this.age += dt; this.pop = Math.max(0, this.pop - dt * 3); }
  renderGround(ctx) {
    ctx.save();
    ctx.fillStyle = rgba('#c07aff', 0.12 + 0.05 * Math.sin(this.age * 2));
    ctx.beginPath(); ctx.ellipse(this.x, this.y, 150, 58, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = rgba('#e0b8ff', 0.35); ctx.setLineDash([16, 12]); ctx.lineDashOffset = -this.age * 20;
    ctx.beginPath(); ctx.ellipse(this.x, this.y, 150, 58, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  render(ctx, world) {
    const s = 1 + this.pop * 0.12;
    drawShadow(ctx, this.x, this.y, 80, 26, 0.45);
    if (assets.has('props/crystal_cluster')) drawSprite(ctx, 'props/crystal_cluster', this.x, this.y + 6, { h: 185, sx: 1 / s * 1.02, sy: s, zoom: world.camera.zoom });
    else { iconGem(ctx, this.x - 30, this.y - 50, 36, '#c07aff'); iconGem(ctx, this.x + 26, this.y - 40, 28, '#5ff0ff'); iconGem(ctx, this.x, this.y - 80, 44, '#ff6ad5'); }
  }
  renderTop(ctx, world) {
    glow(ctx, this.x, this.y - 80, 110 + 30 * this.pop + 8 * Math.sin(this.age * 3), '#c07aff', 0.4);
    // per-hero gem counts (over the hero tags)
    for (const p of world.players) {
      const n = this.obj.carryOf(p);
      if (!n || !standing(p)) continue;
      const y = p.y - p.height * (p.scaleK || 1) - 78;
      iconGem(ctx, p.x - 14, y, 12, '#c07aff');
      text(ctx, String(n), p.x + 4, y + 2, { size: 26, color: '#f4e4ff', sw: 6, align: 'left' });
    }
  }
}

export default class GemGrabObjective extends ModeObjective {
  constructor(world, node, def) {
    super(world, node, def, { interval: 6, max: 14, groupSize: 3 });
    const b = world.arena.bounds;
    const c = clearSpot(world, b.x + b.w * 0.5, b.y + b.h * 0.42, 80, 300);
    this.mine = world.add(new GemMine(this, c.x, c.y));
    world.arena.obstacles.push({ x: c.x, y: c.y, r: 46, mine: true });
    world.addLightSource({ x: c.x, y: c.y - 30, r: 300, color: '#d8a8ff', intensity: 0.6 });
    const n = this.n;
    this.goal = n <= 2 ? 8 : n <= 4 ? 10 : Math.min(14, 10 + (n - 4));
    this.gems = [];
    this.carry = new Map();
    this.popT = 1.2; this.rate = 4.4 * 4 / (n + 3) + 1.2;
    this.holdT = HOLD; this.holding = false; this.timeLeft = TIME_LIMIT;
    this.thiefT = 13; this.stolen = 0; this.talkT = 8; this.wasDown = new Set();
  }
  // ---------------------------------------------------------------- gem API (Gem Snatcher AI uses these)
  looseGems() { return this.gems; }
  carryOf(p) { return this.carry.get(p) || 0; }
  total() { let n = 0; for (const [p, k] of this.carry) if (!p.out) n += k; return n; }
  takeGem(g, e) {
    if (g.taken) return false;
    g.taken = true; g.dead = true;
    const i = this.gems.indexOf(g); if (i >= 0) this.gems.splice(i, 1);
    if (this.world.game) this.world.game.audio.sfx('pickup', { vol: 0.4, pitch: 0.6 });
    return true;
  }
  dropGems(x, y, n, fromThief = false) {
    const w = this.world;
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * TAU + rng.range(-0.3, 0.3), sp = rng.range(140, 260);
      const g = w.add(new Gem(x, y - 10, Math.cos(a) * sp, Math.sin(a) * sp * 0.7));
      g.age = -0.4;   // a moment before anyone can grab it again
      this.gems.push(g);
    }
    if (n > 0) w.fx.number(x, y - 120, 0, { text: fromThief ? `+${n} GEMS BACK!` : `-${n} GEMS`, color: fromThief ? '#a8f09a' : '#ff8a8a' });
  }
  thiefEscaped(e, n) {
    if (!n) return;
    this.stolen += n;
    this.world.fx.sticker(e.x, e.y - 140, 'GEMS STOLEN!', '#d08aff');
    talk(this.world, ['It got away with our gems!', 'Stop the thieves!']);
  }
  stealFrom(p, e) {
    const k = this.carryOf(p);
    if (!k) return false;
    this.carry.set(p, k - 1);
    this.world.fx.number(p.x, p.y - p.height - 40, 0, { text: '-1 GEM', color: '#ff8a8a' });
    return true;
  }
  richestNear(x, y, r) {
    let best = null, bk = 0;
    for (const p of this.world.players) {
      const k = this.carryOf(p);
      if (!k || !standing(p) || Math.hypot(p.x - x, p.y - y) > r) continue;
      if (k > bk) { bk = k; best = p; }
    }
    return best;
  }
  // ---------------------------------------------------------------- objective
  debug() { return `gems ${this.total()}/${this.goal} loose ${this.gems.length} hold ${this.holding ? this.holdT.toFixed(1) : '-'} stolen ${this.stolen} time ${this.timeLeft | 0}${this.missionFailed ? ' FAILED' : ''}`; }
  lines() {
    if (this.missionFailed) return this.retreatLines();
    return [{ text: `Hold the gems as a team [${Math.min(this.total(), this.goal)}/${this.goal}]`, done: this.complete },
      { text: this.holding ? `Hold on for ${Math.ceil(this.holdT)}s!` : 'Snatchers steal gems - stop them', done: false }];
  }
  start() {
    this.spawner.spawnWave(Math.max(2, Math.round(this.spawner.waveSize(0) * 0.5)));
    this.say('GRAB THE GEMS!');
    talk(this.world, ['Shiny! Grab them all!', 'Gems! Mine! Er, ours!', 'Collect the gems, team!'], true);
  }
  popGem() {
    const m = this.mine, a = rng.range(0, TAU), sp = rng.range(160, 330);
    this.gems.push(this.world.add(new Gem(m.x, m.y - 60, Math.cos(a) * sp, Math.sin(a) * sp * 0.65 + 40)));
    m.pop = 1;
    this.world.particles.burst('magic', m.x, m.y - 90, 8, { color: '#d8a8ff' });
    if (this.world.game) this.world.game.audio.sfx('ice', { vol: 0.3, pitch: 1.6 });
  }
  tick(dt) {
    const w = this.world;
    this.spawner.update(dt);
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.collapse(); return; }
    // the mine
    this.popT -= dt;
    if (this.popT <= 0) { this.popT = this.rate; if (this.gems.length < 9) this.popGem(); }
    // pick-ups
    for (const g of this.gems.slice()) {
      if (g.taken || g.age < 0.25 || g.z > 30) continue;
      let best = null, bd = PICK_R * PICK_R;
      for (const p of w.players) {
        if (!standing(p)) continue;
        const d = (p.x - g.x) ** 2 + (p.y - g.y) ** 2;
        if (d < bd) { bd = d; best = p; }
      }
      if (best && this.takeGem(g, best)) {
        this.carry.set(best, this.carryOf(best) + 1);
        w.particles.burst('magic', g.x, g.y - 20, 6, { color: g.col });
        if (w.game) w.game.audio.sfx('pickup', { vol: 0.5, pitch: 1.3 + this.carryOf(best) * 0.05 });
      }
    }
    // fallen heroes spill their gems
    for (const p of w.players) {
      const down = !standing(p);
      if (down && !this.wasDown.has(p)) {
        this.wasDown.add(p);
        const k = this.carryOf(p);
        if (k) { this.carry.set(p, 0); this.dropGems(p.x, p.y, k); talk(w, ['They dropped the gems!', 'Grab the spilled gems!']); }
      } else if (!down) this.wasDown.delete(p);
    }
    // gem snatchers
    this.thiefT -= dt;
    const thieves = w.enemies.filter((e) => e.type === 'gem_snatcher' && aliveEnemy(e)).length;
    if (this.thiefT <= 0) {
      this.thiefT = 13 / (0.7 + 0.1 * this.n) + rng.range(-2, 2);
      const cap = 2 + Math.floor(this.n / 2);
      const k = Math.min(cap - thieves, 1 + Math.floor(this.n / 3), 3);
      for (let i = 0; i < k; i++) { const s = this.spawner.site(380); this.world.spawnEnemy('gem_snatcher', s.x, s.y, { delay: 0.6 + i * 0.2 }); }
      if (k > 0) this.say('GEM SNATCHERS!');
    }
    // countdown
    const tot = this.total();
    if (tot >= this.goal) {
      if (!this.holding) { this.holding = true; this.holdT = HOLD; this.say('HOLD THE GEMS!'); talk(w, ['Got enough! Now hold on!', 'Don\'t lose them now!'], true); }
      this.holdT -= dt;
      if (this.holdT <= 0) { this.win(Math.min(3, tot - this.goal)); w.fx.sticker(this.mine.x, this.mine.y - 220, 'GEMS SECURED!', '#d8a8ff'); return; }
    } else if (this.holding) { this.holding = false; this.holdT = HOLD; this.say('COUNTDOWN LOST!'); }
    this.progress = this.holding ? 0.6 + 0.4 * (1 - this.holdT / HOLD) : 0.6 * Math.min(1, tot / this.goal);
    this.target = { x: this.mine.x, y: this.mine.y + 120, r: 80 };
    this.talkT -= dt;
    if (this.talkT <= 0) { this.talkT = 10 + Math.random() * 6; if (thieves) talk(w, ['Snatcher! Get it before it runs!', 'Thief! Over there!']); }
  }
  collapse() {
    const w = this.world, m = this.mine;
    w.shake(12, 0.6);
    w.particles.burst('debris', m.x, m.y - 40, 24, { r: 80 });
    w.particles.burst('dust', m.x, m.y, 18, { r: 120 });
    for (const g of this.gems) g.dead = true;
    this.gems.length = 0;
    this.failMission('The mine collapsed');
  }
  botGoal(p, target) {
    if (this.missionFailed) return null;
    const w = this.world;
    // 1) a thief running off with gems: the two closest heroes chase it
    let thief = null, td = 1300;
    for (const e of w.enemies) {
      if (e.type !== 'gem_snatcher' || !aliveEnemy(e) || !(e.mem.carry > 0)) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < td) { td = d; thief = e; }
    }
    if (thief && rankAmong(w, p, thief.x, thief.y) < 2) return { x: thief.x, y: thief.y, stop: 30, target: thief };
    // 2) loose gems: the closest hero for each gem goes (when not swamped)
    let gem = null, gd = 900;
    for (const g of this.gems) {
      if (g.age < 0) continue;
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d < gd && rankAmong(w, p, g.x, g.y) < 1) { gd = d; gem = g; }
    }
    if (gem) {
      let adj = 0;
      for (const e of w.enemies) if (aliveEnemy(e) && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 130 * 130) adj++;
      if (adj < 2 || gd < 140) return { x: gem.x, y: gem.y, stop: 4 };
    }
    // 3) nothing to grab: guard the mine from a ring around it (not in a pile on top of it)
    if (!target) { const a = p.slot * 2.1 + 0.6; return { x: this.mine.x + Math.cos(a) * 230, y: this.mine.y + Math.sin(a) * 140 + 30, stop: 40 }; }
    return null;
  }
  hud(ctx, T) {
    const w = this.world, tot = this.total();
    const pl = drawPlate(ctx, w, { w: 620, h: 104, color: this.def.color, title: 'GEM GRAB', icon: (c, x, y, s) => iconGem(c, x, y, s * 0.9, '#c07aff'), T, urgent: this.timeLeft < 20 && !this.missionFailed });
    if (this.missionFailed) { drawRetreat(ctx, this, pl, T); drawHint(ctx, this, pl, T); return; }
    const tx = pl.cx;
    text(ctx, `${tot}`, tx + 300, pl.y + 25, { size: 36, color: tot >= this.goal ? '#a8f09a' : '#ffffff', sw: 6, align: 'right' });
    text(ctx, `/ ${this.goal}`, tx + 306, pl.y + 27, { size: 24, color: '#d8c8f0', sw: 5, align: 'left' });
    plateBar(ctx, tx, pl.y + 52, 360, 12, tot / this.goal, tot >= this.goal ? '#a8f09a' : '#c07aff');
    for (let i = 1; i < this.goal; i++) { ctx.fillStyle = 'rgba(12,8,16,0.6)'; ctx.fillRect(tx + (360 * i) / this.goal - 1, pl.y + 52, 2, 12); }
    if (this.holding) {
      const k = this.holdT / HOLD, cx = pl.x + pl.w - 62, cy = pl.y + pl.h / 2;
      ring(ctx, cx, cy, 30, k, '#a8f09a', 8);
      text(ctx, String(Math.ceil(this.holdT)), cx, cy + 2, { size: 30, color: '#ffffff', sw: 6 });
      label(ctx, 'HOLD ON!', tx, pl.y + 84, { color: '#a8f09a' });
    } else {
      label(ctx, 'Time ' + fmtTime(this.timeLeft), tx, pl.y + 84, { color: this.timeLeft < 30 ? '#ff8a6a' : '#f2ece0' });
      const th = w.enemies.filter((e) => e.type === 'gem_snatcher' && aliveEnemy(e)).length;
      if (th) label(ctx, `Snatchers: ${th}`, tx + 150, pl.y + 84, { color: '#e0b0ff' });
      if (this.stolen) label(ctx, `Stolen: ${this.stolen}`, tx + 290, pl.y + 84, { color: '#ff9a9a' });
    }
    drawHint(ctx, this, pl, T);
    // thieves carrying gems get an arrow when off screen
    for (const e of w.enemies) if (e.type === 'gem_snatcher' && aliveEnemy(e) && e.mem.carry > 0) offscreenArrow(ctx, w, e.x, e.y - 50, '#d08aff', (c, x, y, s) => iconGem(c, x, y, s, '#d08aff'), T);
  }
}
/** 0 = the closest standing hero to (x, y), 1 = second closest... */
function rankAmong(w, p, x, y) {
  const d0 = Math.hypot(p.x - x, p.y - y);
  let r = 0;
  for (const o of w.players) if (o !== p && standing(o) && Math.hypot(o.x - x, o.y - y) < d0) r++;
  return r;
}
export function icon(ctx, x, y, s) { iconGem(ctx, x, y, s, '#c07aff'); }
