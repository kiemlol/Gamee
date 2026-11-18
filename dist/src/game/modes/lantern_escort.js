// Mission mode: LANTERN ESCORT (Overwatch payload). A lantern cart rolls along a path across the arena — only while a
// standing hero walks beside it (faster with more pushers), never while more monsters than heroes crowd it. Melee
// monsters are sent at the cart and burn its oil (HP); Cart Wreckers (elite brutes) hunt it. Two checkpoints refill
// oil, drop heal motes and call a wave. Win: the cart reaches the gate (bonus by oil left). Oil 0 = mission failed.
import { tr } from '../../core/i18n.js';
import { clamp, rng } from '../../core/math.js';
import { drawSprite, drawShadow, glow, text, bar, rgba, diamond } from '../../core/render.js';
import { assets } from '../../core/assets.js';
import { Entity } from '../entity.js';
import { spawnHealMote } from '../pickups.js';
import { ModeObjective, heroesNear, enemiesNear, freePoint, standing, aliveEnemy, isMelee, tauntTo, strikesOn, talk,
  drawPlate, plateBar, label, drawHint, drawRetreat, offscreenArrow, iconLantern, marker, TAU } from './common.js';

const PUSH_R = 280, CONTEST_R = 230, BASE_SPEED = 52;
const CHECKS = [1 / 3, 2 / 3];

/** Build a smooth path across the arena from near the party spawn to the far side (avoids obstacles). */
function buildPath(world) {
  const b = world.arena.bounds, sp = world.arena.playerSpawn || { x: b.x + b.w / 2, y: b.y + b.h * 0.6 };
  const leftStart = sp.x < b.x + b.w / 2;
  const x0 = leftStart ? Math.max(b.x + 150, sp.x - 120) : Math.min(b.x + b.w - 150, sp.x + 120);
  const x1 = leftStart ? b.x + b.w - 170 : b.x + 170;
  const y0 = clamp(sp.y, b.y + 140, b.y + b.h - 120);
  const y1 = b.y + b.h * (0.38 + 0.24 * rng.next());
  // a serpentine road: start -> top -> bottom -> top -> gate (bends alternate, first bend away from the start row)
  const pts = [freePoint(world, x0, y0, 70)];
  const up = y0 > b.y + b.h * 0.5;
  const hiY = b.y + b.h * 0.2, loY = b.y + b.h * 0.8;
  [0.27, 0.52, 0.77].forEach((k, i) => {
    const top = (i % 2 === 0) === up;
    pts.push(freePoint(world, x0 + (x1 - x0) * k, clamp(top ? hiY : loY, b.y + 130, b.y + b.h - 110), 70));
  });
  pts.push(freePoint(world, x1, y1, 70));
  // Catmull-Rom curve through the control points (~24 px samples), pushed out of obstacles, then smoothed
  let S = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(2, Math.round(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 24));
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      S.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  S.push(pts[pts.length - 1]);
  const keepOff = (p) => {   // the road gives flags a wide berth (the cart never drives through a flag zone's pole)
    for (const a of world.altars) {
      const dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy);
      if (d < 175) { const k = 175 / (d || 1); p = { x: a.x + (d ? dx : 1) * k, y: a.y + (d ? dy : 0) * k }; }
    }
    return p;
  };
  for (let pass = 0; pass < 4; pass++) {
    S = S.map((p) => freePoint(world, keepOff(p).x, keepOff(p).y, 66));
    S = S.map((p, i) => (i === 0 || i === S.length - 1 ? p : { x: (S[i - 1].x + p.x * 2 + S[i + 1].x) / 4, y: (S[i - 1].y + p.y * 2 + S[i + 1].y) / 4 }));
  }
  const cum = [0];
  for (let i = 1; i < S.length; i++) cum.push(cum[i - 1] + Math.hypot(S[i].x - S[i - 1].x, S[i].y - S[i - 1].y));
  return { pts: S, cum, len: cum[cum.length - 1] || 1 };
}
function pointAt(path, s) {
  const { pts, cum } = path;
  s = clamp(s, 0, path.len);
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i], seg = cum[i] - cum[i - 1] || 1, k = (s - cum[i - 1]) / seg;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, ang: Math.atan2(b.y - a.y, b.x - a.x) };
}

class LanternCart extends Entity {
  constructor(obj, path, maxHp) {
    const p0 = pointAt(path, 0);
    super({ kind: 'effect', x: p0.x, y: p0.y, r: 46, height: 130, hp: maxHp, maxHp });
    this.obj = obj; this.path = path; this.s = 0; this.solid = false;
    this.isCart = true; this.downed = false; this.team = 'neutral';
    this.speedNow = 0; this.state = 'idle'; this.idleT = 0; this.hitT = 0; this.wheel = 0; this.facing = 1;
    this.obstacle = { x: this.x, y: this.y, r: 44, cart: true };
    this.light = null;
  }
  place() {
    const p = pointAt(this.path, this.s);
    this.x = p.x; this.y = p.y;
    if (Math.abs(Math.cos(p.ang)) > 0.2) this.facing = Math.cos(p.ang) > 0 ? 1 : -1;
    this.obstacle.x = p.x; this.obstacle.y = p.y;
    if (this.light) { this.light.x = p.x; this.light.y = p.y - 60; }
  }
  update(dt) { this.age += dt; if (this.hitT > 0) this.hitT -= dt; }
  renderGround(ctx, world) {
    const { pts, cum } = this.path;
    // trail: travelled part golden, the rest a pale dashed road
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const stroke = (from, to, style, w, dash) => {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < pts.length; i++) {
        if (cum[i] < from - 30 || cum[i] > to + 30) continue;
        if (!started) { ctx.moveTo(pts[i].x, pts[i].y); started = true; } else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.setLineDash(dash || []); ctx.lineWidth = w; ctx.strokeStyle = style; ctx.stroke();
    };
    stroke(this.s, this.path.len, 'rgba(20,12,6,0.35)', 30);
    stroke(this.s, this.path.len, 'rgba(255,236,190,0.45)', 8, [26, 22]);
    stroke(0, this.s, 'rgba(20,12,6,0.35)', 30);
    stroke(0, this.s, 'rgba(255,201,74,0.75)', 10);
    ctx.setLineDash([]);
    ctx.restore();
    // checkpoints + gate
    for (let i = 0; i < CHECKS.length; i++) {
      const s = CHECKS[i] * this.path.len, p = pointAt(this.path, s), done = this.s >= s;
      diamond(ctx, p.x, p.y, 26, done ? '#ffc94a' : 'rgba(30,20,10,0.7)', done ? '#2a1606' : '#ffe9b8', 4);
    }
    const g = pointAt(this.path, this.path.len), pulse = 0.5 + 0.5 * Math.sin(this.age * 3);
    ctx.save();
    ctx.lineWidth = 8; ctx.strokeStyle = rgba('#ffc94a', 0.5 + 0.3 * pulse);
    ctx.beginPath(); ctx.ellipse(g.x, g.y, 90, 36, 0, 0, TAU); ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = rgba('#fff6c8', 0.6);
    ctx.beginPath(); ctx.ellipse(g.x, g.y, 70 + 18 * pulse, 28 + 7 * pulse, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  render(ctx, world) {
    const moving = this.speedNow > 1;
    const bob = moving ? Math.abs(Math.sin(this.wheel * 0.09)) * 3 : 0;
    drawShadow(ctx, this.x, this.y + 4, 66, 20, 0.45);
    const flash = this.hitT > 0 ? this.hitT / 0.15 * 0.6 : 0;
    if (assets.has('props/mine_cart')) drawSprite(ctx, 'props/mine_cart', this.x, this.y + 6 - bob, { h: 118, flip: this.facing < 0, flash, zoom: world.camera.zoom });
    else {
      ctx.fillStyle = '#6a4a26'; ctx.fillRect(this.x - 56, this.y - 74 - bob, 112, 58);
      ctx.lineWidth = 5; ctx.strokeStyle = '#1a0f06'; ctx.strokeRect(this.x - 56, this.y - 74 - bob, 112, 58);
      ctx.fillStyle = '#2a2a30'; for (const dx of [-34, 34]) { ctx.beginPath(); ctx.arc(this.x + dx, this.y - 12, 16, 0, TAU); ctx.fill(); }
    }
    // the great lantern riding on the cart
    const lx = this.x, ly = this.y - 118 - bob, sway = moving ? Math.sin(this.age * 6) * 0.08 : Math.sin(this.age * 1.5) * 0.03;
    ctx.save(); ctx.translate(lx, ly + 34); ctx.rotate(sway); ctx.translate(-lx, -(ly + 34));
    ctx.strokeStyle = '#1a0f06'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(lx, ly + 60); ctx.lineTo(lx, ly + 30); ctx.stroke();
    iconLantern(ctx, lx, ly - 4, 34, this.age);
    ctx.restore();
  }
  renderTop(ctx, world) {
    const oil = this.hp / this.maxHp, lit = 0.6 + 0.4 * oil;
    glow(ctx, this.x, this.y - 118, 120 * lit + 10 * Math.sin(this.age * 7), '#ffc94a', 0.45 * lit);
    // oil bar + state over the cart
    const y = this.y - 190;
    bar(ctx, this.x - 70, y, 140, 14, oil, { fill: oil < 0.3 ? '#ff6a3a' : '#ffc94a', back: '#2a1d16', skew: 6 });
    const st = this.state;
    if (st === 'contested') text(ctx, tr('CONTESTED!'), this.x, y - 26, { size: 26, color: '#ff6a5a', sw: 6 });
    else if (st === 'idle' || st === 'back') {
      text(ctx, st === 'back' ? 'ROLLING BACK!' : 'PUSH ME!', this.x, y - 26, { size: 24, color: st === 'back' ? '#ff9a6a' : '#ffe9b8', sw: 6 });
      marker(ctx, this.x, y - 54, '#ffc94a', this.age);
    } else if (this.pushers > 1) text(ctx, 'x' + this.pushers, this.x + 90, y + 7, { size: 26, color: '#ffe08a', sw: 6 });
  }
}

export default class LanternEscortObjective extends ModeObjective {
  constructor(world, node, def) {
    super(world, node, def, { interval: 0 });
    this.speedK = this.n === 1 ? 1.45 : this.n === 2 ? 1.25 : 1;   // small parties: the cart rolls faster (same room length)
    this.spawnT = 2.5; this.spawnEvery = 3.8 / clamp(this.countK, 0.6, 1.3); this.capK = 12;
    this.path = buildPath(world);
    const act = (world.run && world.run.act) || 0;
    const maxHp = Math.round(680 * (0.6 + 0.4 * this.countK) * (1 + 0.25 * act));
    this.cart = world.add(new LanternCart(this, this.path, maxHp));
    world.arena.obstacles.push(this.cart.obstacle);
    this.cart.light = world.addLightSource({ x: this.cart.x, y: this.cart.y - 60, r: 330, color: '#ffd27a', intensity: 0.85 });
    this.cart.place();
    this.checks = 0; this.wreckers = []; this.wreckT = 22; this.talkT = 6; this.lastS = 0;
    this.title = node.title || def.name;
  }
  debug() { const c = this.cart; return `cart ${c.s | 0}/${this.path.len | 0} oil ${c.hp | 0}/${c.maxHp} ${c.state} x${c.pushers || 0} checks ${this.checks} wreckers ${this.wreckers.length} taunted ${this.world.enemies.filter((e) => e.taunt && e.taunt.by === c && !e._killed).length} dmg ${this.dmgTaken | 0}${this.missionFailed ? ' FAILED' : ''}`; }
  lines() {
    if (this.missionFailed) return this.retreatLines();
    const pct = Math.floor((this.cart.s / this.path.len) * 100);
    return [{ text: `Escort the lantern [${Math.min(100, pct)}/100]`, done: this.complete }, { text: 'Keep its oil burning', done: false }];
  }
  start() {
    this.spawner.spawnWave(Math.max(2, Math.round(this.spawner.waveSize(0) * 0.6)));
    this.say('ESCORT THE LANTERN!');
    talk(this.world, ['Push the cart! Stay beside it!', 'Light on wheels, let\'s roll!', 'Everyone to the lantern!'], true);
  }
  wrecker(n = 1) {
    for (let i = 0; i < n; i++) {
      const s = this.spawner.site(420);
      const e = this.world.spawnEnemy('cart_wrecker', s.x, s.y, { elite: true, delay: 1.0 + i * 0.4 });
      if (e) { this.wreckers.push(e); this.world.fx.ring(s.x, s.y, 30, 240, '#a8c0e0', 0.8, 10); }
    }
    this.say('CART WRECKER!');
    if (this.world.game) this.world.game.audio.sfx('boss_roar', { vol: 0.5, pitch: 1.1 });
  }
  tick(dt) {
    const w = this.world, c = this.cart;
    // ambushes come from the road ahead of the cart (nearest edge portal to a point ~650 px ahead)
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      const ramp = 1 + (c.s / this.path.len) * 0.3;
      this.spawnT = this.spawnEvery / ramp;
      const cap = this.capK * this.spawner.countMul, alive = w.enemyCount();
      if (alive < cap) {
        const ah = pointAt(this.path, c.s + 650);
        let site = null, bd = Infinity;
        for (const s of w.arena.spawnPoints) {
          if (w.players.some((p) => standing(p) && Math.hypot(p.x - s.x, p.y - s.y) < 320)) continue;
          const d = Math.hypot(s.x - ah.x, s.y - ah.y);
          if (d < bd) { bd = d; site = s; }
        }
        const k = Math.max(2, Math.round((3 + this.spawner.act * 0.6) * this.spawner.countMul * ramp));
        this.spawner.spawnGroup(Math.min(k, Math.ceil(cap - alive)), site ? { site } : {});
      }
    }
    // monsters: wreckers always, every other melee monster near the road goes for the cart
    for (const e of w.enemies) {
      if (!aliveEnemy(e) || e.state === 'spawn') continue;
      if (e.type === 'cart_wrecker') { tauntTo(e, c, 2); continue; }
      if (isMelee(e) && e.id % 2 === 0 && Math.hypot(e.x - c.x, e.y - c.y) < 1100) tauntTo(e, c, 1.2);
    }
    strikesOn(w, c, (e, dmg) => this.hurtCart(e, dmg));
    // push / contest
    const nh = heroesNear(w, c.x, c.y, PUSH_R), ne = enemiesNear(w, c.x, c.y, CONTEST_R, false);
    c.pushers = nh;
    let v = 0;
    if (nh > 0 && ne <= nh) {
      v = BASE_SPEED * this.speedK * Math.min(1.5, 1 + 0.12 * (nh - 1)) * (ne > 0 ? 0.5 : 1);
      c.state = 'push'; c.idleT = 0;
    } else if (nh > 0 || ne > 0) { c.state = ne > 0 ? 'contested' : 'push'; c.idleT = 0; }
    else {
      c.idleT += dt;
      const floor = (CHECKS[this.checks - 1] || 0) * this.path.len;
      if (c.idleT > 5 && c.s > floor + 1) { v = -16; c.state = 'back'; } else c.state = 'idle';
    }
    c.speedNow = Math.abs(v);
    c.s = clamp(c.s + v * dt, 0, this.path.len);
    c.wheel += v * dt;
    c.place();
    if (v > 0 && Math.random() < dt * 6) w.particles.emit('dust', c.x - c.facing * 40, c.y, { n: 1 });
    // lantern warmth: heroes walking with a rolling cart slowly heal (0.7 % max HP / s)
    if (c.state === 'push' && v > 0) {
      for (const p of w.players) if (standing(p) && p.hp < p.maxHp && (p.x - c.x) ** 2 + (p.y - c.y) ** 2 < PUSH_R * PUSH_R) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (this.n <= 2 ? 0.012 : 0.009) * dt);
    }
    // oil: slow refill while no monster is close
    if (enemiesNear(w, c.x, c.y, 320) === 0 && c.hp < c.maxHp) c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.01 * dt);
    // checkpoints
    while (this.checks < CHECKS.length && c.s >= CHECKS[this.checks] * this.path.len) this.checkpoint();
    // timed wrecker early on
    this.wreckT -= dt;
    if (this.wreckT <= 0 && this.checks === 0 && !this.wreckers.length && this.n >= 4) this.wrecker(1);   // smaller parties meet the first one at a checkpoint
    this.progress = c.s / this.path.len;
    // bots without a fight walk beside the cart (a little ahead)
    const ahead = pointAt(this.path, c.s + 90);
    this.target = { x: ahead.x, y: ahead.y + 40, r: 60 };
    this.talkT -= dt;
    if (this.talkT <= 0) {
      this.talkT = 9 + Math.random() * 6;
      if (c.state === 'contested') talk(w, ['They are blocking the cart!', 'Clear the cart!']);
      else if (c.state === 'idle') talk(w, ['The cart stopped! Someone push!', 'Back to the lantern!']);
      else if (c.hp < c.maxHp * 0.35) talk(w, ['The lantern is dying!', 'Protect the oil!']);
    }
    if (c.s >= this.path.len - 0.5) this.arrive();
  }
  hurtCart(e, dmg) {
    const c = this.cart, w = this.world;
    const k = 0.55 * (e.type === 'cart_wrecker' ? (e.def.cartMul || 2) : 1);   // the iron-banded cart shrugs off half a hit
    const d = Math.max(1, Math.round(dmg * k));
    c.hp = Math.max(0, c.hp - d); c.hitT = 0.15; this.dmgTaken = (this.dmgTaken || 0) + d;
    w.fx.number(c.x + (Math.random() - 0.5) * 50, c.y - 140, d, { color: '#ffb070' });
    w.particles.burst('ember', c.x, c.y - 110, 5, { r: 20 });
    if (w.game) w.game.audio.sfx('hit', { vol: 0.35, pitch: 0.6 });
    if (c.hp <= 0) this.breakCart();
  }
  breakCart() {
    const c = this.cart, w = this.world;
    c.broken = true;
    if (c.light) { w.removeLightSource(c.light); c.light = null; }
    w.fx.burst(c.x, c.y - 100, 160, '#ff8a3a');
    w.particles.burst('smoke', c.x, c.y - 100, 16, { r: 40 });
    w.shake(10, 0.4);
    this.failMission('The lantern went out');
  }
  checkpoint() {
    const w = this.world, c = this.cart;
    this.checks++;
    c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.35);
    w.fx.sticker(c.x, c.y - 230, 'CHECKPOINT!', '#ffc94a');
    w.fx.ring(c.x, c.y, 40, 420, '#ffc94a', 0.8, 14);
    w.particles.burst('holy', c.x, c.y - 100, 22, { r: 60 });
    for (let i = 0; i < Math.max(3, Math.round(this.n / 2) + 1); i++) spawnHealMote(w, c.x + (Math.random() - 0.5) * 120, c.y - 40, { heal: 18 });
    if (w.game) w.game.audio.sfx('blessing', { vol: 0.6 });
    this.spawner.spawnWave(Math.max(2, Math.round(this.spawner.waveSize(this.checks) * (this.n <= 2 ? 0.4 : this.n <= 4 ? 0.55 : 0.7))));
    this.spawnT = Math.max(this.spawnT, 9);   // the checkpoint ambush replaces the trickle for a while
    if (this.checks === 2 || this.n >= 3) this.wrecker(this.checks === 1 ? 1 : 1 + Math.floor((this.n - 1) / 4));
    talk(w, ['Checkpoint! Keep it rolling!', 'Halfway there... ish!', 'Oil topped up!'], true);
  }
  arrive() {
    const c = this.cart, w = this.world;
    w.fx.sticker(c.x, c.y - 230, 'THE LANTERN ARRIVES!', '#ffe08a');
    w.fx.ring(c.x, c.y, 40, 640, '#ffe08a', 1, 18);
    const oil = c.hp / c.maxHp;
    this.win(oil >= 0.75 ? 2 : oil >= 0.4 ? 1 : 0);
  }
  onEnd() {
    const i = this.world.arena.obstacles.indexOf(this.cart.obstacle);
    if (i >= 0) this.world.arena.obstacles.splice(i, 1);
  }
  botGoal(p, target, dTarget) {
    const c = this.cart;
    if (!c || c.broken || this.missionFailed) return null;
    const d = Math.hypot(p.x - c.x, p.y - c.y);
    const melee = p.hero && p.hero.attackType === 'melee';
    // peel: a monster chewing on the cart is the first target (melee heroes walk to it, ranged shoot from the cart)
    let biter = null, bd = 230;
    for (const e of this.world.enemies) {
      if (!aliveEnemy(e) || e.state === 'spawn' || !e.taunt || e.taunt.by !== c) continue;
      const de = Math.hypot(e.x - c.x, e.y - c.y);
      if (de < bd) { bd = de; biter = e; }
    }
    if (biter && Math.hypot(biter.x - p.x, biter.y - p.y) < 700) {
      return melee ? { x: biter.x, y: biter.y, stop: 50, target: biter } : { x: c.x + (p.slot % 2 ? 90 : -90), y: c.y + 60, stop: 50, target: biter };
    }
    const leash = PUSH_R - 50;
    // stay within pushing range of the cart; fight what is near it, walk back when pulled away
    if (d > leash || (!target && d > 170)) {
      const side = (p.slot % 2 ? 1 : -1) * (70 + (p.slot >> 1) * 30);
      const ahead = pointAt(this.path, c.s + 60);
      return { x: ahead.x + Math.cos(ahead.ang + Math.PI / 2) * side, y: ahead.y + Math.sin(ahead.ang + Math.PI / 2) * side * 0.7, stop: 40 };
    }
    return null;
  }
  hud(ctx, T) {
    const c = this.cart, w = this.world;
    const pl = drawPlate(ctx, w, { w: 640, h: 104, color: this.def.color, title: 'LANTERN ESCORT', icon: iconLantern, T, urgent: c.hp < c.maxHp * 0.3 && !this.missionFailed });
    if (this.missionFailed) { drawRetreat(ctx, this, pl, T); drawHint(ctx, this, pl, T); return; }
    // track
    const tx = pl.cx, tw = pl.cw - 20, ty = pl.y + 52;
    plateBar(ctx, tx, ty, tw, 12, c.s / this.path.len, '#ffc94a');
    for (const k of CHECKS) diamond(ctx, tx + tw * k, ty + 6, 9, c.s >= k * this.path.len ? '#ffc94a' : '#3a2c1c', '#0c0810', 2.5);
    diamond(ctx, tx + tw, ty + 6, 11, '#fff6c8', '#0c0810', 2.5);
    iconLantern(ctx, tx + tw * (c.s / this.path.len), ty - 4, 11, T);
    // oil + state
    const oil = c.hp / c.maxHp;
    label(ctx, 'OIL', tx, pl.y + 84);
    plateBar(ctx, tx + 46, pl.y + 78, 200, 11, oil, oil < 0.3 ? '#ff6a3a' : '#ffb84a');
    const st = c.state === 'contested' ? ['CONTESTED!', '#ff6a5a'] : c.state === 'back' ? ['ROLLING BACK!', '#ff9a6a']
      : c.state === 'idle' ? ['STOPPED - walk beside it', '#ffe9b8'] : [c.speedNow > 1 ? (c.pushers > 1 ? `ROLLING  x${c.pushers}` : 'ROLLING') : 'HOLDING', '#a8f09a'];
    label(ctx, st[0], tx + 266, pl.y + 84, { color: st[1] });
    drawHint(ctx, this, pl, T);
    offscreenArrow(ctx, w, c.x, c.y - 60, this.def.color, iconLantern, T);
  }
}
export { iconLantern as icon };
