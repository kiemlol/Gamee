// Mission mode: HOLD THE HEARTH (Orcs Must Die / Plants vs Zombies tower defense). The party defends a great campfire
// against 3-4 waves. Most melee monsters march on the hearth and hit it; bombers blow up on it. Fallen monsters drop
// LIGHT SHARDS (team pool; they fly to a nearby hero or home to the hearth). Holding Interact on a stone pad builds a
// totem there (6 shards) or upgrades it (10): SUN totems shoot homing light bolts, FROST totems slow and chip monsters
// around them. A short BUILD phase comes before every wave. Win: every wave beaten (bonus by hearth HP left).
// Fail: the hearth goes out.
import { clamp, rng } from '../../core/math.js';
import { drawSprite, drawShadow, glow, text, bar, rgba, ring } from '../../core/render.js';
import { assets } from '../../core/assets.js';
import { Entity } from '../entity.js';
import { dealDamage } from '../combat.js';
import { spawnHealMote } from '../pickups.js';
import { ModeObjective, standing, aliveEnemy, freePoint, clearSpot, holding, isMelee, tauntTo, strikesOn, talk, worldPrompt,
  drawPlate, plateBar, label, drawHint, drawRetreat, offscreenArrow, iconFlame, iconGem, TAU } from './common.js';

const COST = [6, 10], BUILD_T = 1.0, PAD_R = 78;
const SHARD_COL = '#7af0ff';

class Shard extends Entity {
  constructor(obj, x, y) {
    super({ kind: 'effect', x, y, r: 10 });
    this.obj = obj; this.solid = false; this.z = 30; this.vz = 300;
    this.vx = rng.range(-120, 120); this.vy = rng.range(-80, 80); this.home = null;
  }
  update(dt, world) {
    this.age += dt;
    if (this.z > 0 || this.vz > 0) { this.vz -= 1000 * dt; this.z = Math.max(0, this.z + this.vz * dt); if (this.z === 0) this.vz = 0; }
    this.vx *= Math.exp(-3 * dt); this.vy *= Math.exp(-3 * dt);
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.age < 0.5) return;
    let tgt = this.home;
    if (!tgt) {
      let bd = 260 * 260;
      for (const p of world.players) { if (!standing(p)) continue; const d = (p.x - this.x) ** 2 + (p.y - this.y) ** 2; if (d < bd) { bd = d; tgt = p; } }
      if (!tgt && this.age > 7) this.home = tgt = this.obj.hearth;
    }
    if (!tgt) return;
    const dx = tgt.x - this.x, dy = tgt.y - 30 - this.y, d = Math.hypot(dx, dy) || 1;
    const sp = Math.min(d / dt, (this.home ? 700 : 900) * Math.min(1, (this.age - 0.4) * 2));
    this.x += (dx / d) * sp * dt; this.y += (dy / d) * sp * dt;
    if (d < 30) { this.dead = true; this.obj.addShards(1, this.x, this.y); }
  }
  render(ctx) {
    drawShadow(ctx, this.x, this.y, 9, 4, 0.3);
    iconGem(ctx, this.x, this.y - 16 - this.z + Math.sin(this.age * 6) * 2, 9, SHARD_COL);
  }
  renderTop(ctx) { glow(ctx, this.x, this.y - 16 - this.z, 24, SHARD_COL, 0.5); }
}

class Hearth extends Entity {
  constructor(x, y, maxHp) { super({ kind: 'effect', x, y, r: 62, height: 170, hp: maxHp, maxHp }); this.solid = false; this.downed = false; this.isHearth = true; this.hitT = 0; }
  update(dt, world) {
    this.age += dt; if (this.hitT > 0) this.hitT -= dt;
    const k = this.hp / this.maxHp;
    if (Math.random() < dt * 10 * (0.3 + k)) world.particles.emit('ember', this.x + rng.range(-30, 30), this.y - 60, { n: 1 });
  }
  renderGround(ctx) {
    ctx.save();
    ctx.fillStyle = rgba('#ff8a3a', 0.12 + 0.04 * Math.sin(this.age * 3));
    ctx.beginPath(); ctx.ellipse(this.x, this.y, 200, 78, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  render(ctx, world) {
    const k = this.hp / this.maxHp, f = this.hitT > 0 ? this.hitT / 0.15 * 0.5 : 0;
    drawShadow(ctx, this.x, this.y + 4, 90, 28, 0.45);
    if (assets.has('props/campfire')) drawSprite(ctx, 'props/campfire', this.x, this.y + 10, { h: 150 * (0.85 + 0.15 * k), flash: f, zoom: world.camera.zoom });
    else iconFlame(ctx, this.x, this.y - 60, 60 * (0.6 + 0.4 * k), this.age);
  }
  renderTop(ctx) {
    const k = this.hp / this.maxHp;
    glow(ctx, this.x, this.y - 70, (150 + 20 * Math.sin(this.age * 7)) * (0.5 + 0.5 * k), '#ff9a3a', 0.5);
    bar(ctx, this.x - 90, this.y - 200, 180, 16, k, { fill: k < 0.3 ? '#ff4a3a' : '#ffa03a', back: '#2a1410', skew: 6 });
  }
}

class Pad extends Entity {
  constructor(obj, x, y, type) {
    super({ kind: 'effect', x, y, r: 0, height: 150 });
    this.obj = obj; this.type = type; this.level = 0; this.prog = 0; this.solid = false; this.cd = 0.5; this.zap = 0; this.obstacle = null;
  }
  cost() { return this.level < 2 ? COST[this.level] : Infinity; }
  update(dt, world) {
    this.age += dt;
    // building
    let builders = 0;
    for (const p of world.players) if (holding(p) && (p.x - this.x) ** 2 + (p.y - this.y) ** 2 < (PAD_R + 20) ** 2) builders++;
    const can = this.level < 2 && this.obj.shards >= this.cost() && !this.obj.missionFailed;
    if (builders && can) {
      this.prog += (dt / BUILD_T) * (1 + 0.4 * (builders - 1));
      if (Math.random() < dt * 14) world.particles.emit('spark', this.x + rng.range(-30, 30), this.y - 40, { n: 1, color: SHARD_COL });
      if (this.prog >= 1) this.obj.build(this);
    } else this.prog = Math.max(0, this.prog - dt * 2);
    // totem attacks
    if (!this.level || world.over) return;
    this.zap = Math.max(0, this.zap - dt * 3);
    this.cd -= dt;
    if (this.cd > 0) return;
    const act = (world.run && world.run.act) || 0, dk = 1 + 0.6 * act;
    if (this.type === 'sun') {
      const range = this.level > 1 ? 620 : 540;
      const e = world.nearestEnemy(this.x, this.y, range, (en) => en.state !== 'spawn');
      this.cd = e ? (this.level > 1 ? 0.62 : 1.0) : 0.25;
      if (!e) return;
      const a = Math.atan2(e.y - e.drawH * 0.4 - (this.y - 120), e.x - this.x);
      world.spawnProjectile({ x: this.x, y: this.y, z: 120, angle: a, speed: 900, dmg: (this.level > 1 ? 21 : 13) * dk, team: 'player', source: null,
        draw: 'orb', color: '#ffe08a', glow: 100, homing: 4, life: 1.2, radius: 14, kind: 'holy', size: this.level > 1 ? 1.2 : 1 });
      this.zap = 1;
      if (world.game) world.game.audio.sfx('holy', { vol: 0.25, pitch: 1.6 });
    } else {
      const R = this.level > 1 ? 300 : 240;
      this.cd = 1.0;
      let any = false;
      for (const e of world.enemiesInRadius(this.x, this.y, R)) {
        if (e.state === 'spawn') continue;
        any = true;
        const s = e.status;
        if (s && !e.boss) { s.slow.amt = Math.max(s.slow.amt, this.level > 1 ? 0.5 : 0.38); s.slow.t = Math.max(s.slow.t, 1.3); }
        dealDamage(world, e, (this.level > 1 ? 9 : 5) * dk, { kind: 'ice', noFx: true, proc: true });
      }
      if (any) { this.zap = 1; world.fx.ring(this.x, this.y, 30, R, '#9fe0ff', 0.45, 6); }
    }
  }
  renderGround(ctx) {
    const c = this.type === 'sun' ? '#ffd23f' : '#7ad8ff';
    ctx.save();
    ctx.fillStyle = 'rgba(20,14,24,0.45)'; ctx.beginPath(); ctx.ellipse(this.x, this.y + 4, PAD_R + 4, PAD_R * 0.42 + 3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#8a8496'; ctx.beginPath(); ctx.ellipse(this.x, this.y, PAD_R, PAD_R * 0.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#a8a2b4'; ctx.beginPath(); ctx.ellipse(this.x, this.y - 3, PAD_R - 10, PAD_R * 0.4 - 6, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = rgba(c, this.level ? 0.95 : 0.6 + 0.3 * Math.sin(this.age * 3));
    ctx.beginPath(); ctx.ellipse(this.x, this.y - 3, PAD_R - 18, PAD_R * 0.4 - 10, 0, 0, TAU); ctx.stroke();
    if (!this.level) {   // rune mark
      ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(this.x - 16, this.y - 3); ctx.lineTo(this.x, this.y - 12); ctx.lineTo(this.x + 16, this.y - 3); ctx.lineTo(this.x, this.y + 6); ctx.closePath(); ctx.stroke();
    }
    if (this.type === 'frost' && this.level) {
      const R = this.level > 1 ? 300 : 240;
      ctx.setLineDash([10, 12]); ctx.lineWidth = 2.5; ctx.strokeStyle = rgba('#9fe0ff', 0.35);
      ctx.beginPath(); ctx.ellipse(this.x, this.y, R, R * 0.55, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
  }
  render(ctx, world) {
    if (!this.level) return;
    const art = 'props/totem_' + this.type;
    if (assets.has(art)) {
      const hh = this.level > 1 ? 172 : 138;
      drawShadow(ctx, this.x, this.y, 40, 13, 0.45);
      drawSprite(ctx, art, this.x, this.y + 8, { h: hh, sy: 1 + 0.03 * this.zap, flash: 0.25 * this.zap, zoom: world ? world.camera.zoom : 1 });
      return;
    }
    const x = this.x, y = this.y, h = this.level > 1 ? 130 : 104, col = this.type === 'sun' ? '#ffd23f' : '#7ad8ff';
    drawShadow(ctx, x, y, 30, 10, 0.4);
    // carved totem pole
    ctx.save();
    ctx.lineWidth = 4; ctx.strokeStyle = '#1a0f06';
    for (let i = 0; i < (this.level > 1 ? 3 : 2); i++) {
      const by = y - 8 - i * 34;
      ctx.fillStyle = i % 2 ? '#8a5a2e' : '#a8743a';
      ctx.beginPath(); ctx.rect(x - 22, by - 34, 44, 34); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1a0f06'; ctx.fillRect(x - 12, by - 24, 7, 7); ctx.fillRect(x + 5, by - 24, 7, 7); ctx.fillRect(x - 9, by - 12, 18, 4);
    }
    // wings
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - 22, y - 50); ctx.lineTo(x - 46, y - 64); ctx.lineTo(x - 22, y - 70); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 22, y - 50); ctx.lineTo(x + 46, y - 64); ctx.lineTo(x + 22, y - 70); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    const oy = y - h - 12 + Math.sin(this.age * 3) * 4;
    if (this.type === 'sun') { ctx.beginPath(); ctx.arc(x, oy, 16, 0, TAU); ctx.fillStyle = '#fff3b0'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#1a0f06'; ctx.stroke(); }
    else iconGem(ctx, x, oy, 17, '#9fe0ff');
  }
  renderTop(ctx, world) {
    const col = this.type === 'sun' ? '#ffd23f' : '#7ad8ff';
    if (this.level) glow(ctx, this.x, this.y - (this.level > 1 ? 150 : 120), 50 + 40 * this.zap, col, 0.45 + 0.3 * this.zap);
    if (this.level >= 2) return;
    const y = this.y - (this.level ? 205 : 70);
    const cost = this.cost(), afford = this.obj.shards >= cost;
    if (this.prog > 0) { ring(ctx, this.x, y, 24, this.prog, SHARD_COL, 8); return; }
    const name = (this.level ? 'UPGRADE ' : '') + (this.type === 'sun' ? 'SUN TOTEM' : 'FROST TOTEM');
    text(ctx, name, this.x, y - 30, { size: 20, font: 'body', weight: 800, color: col, sw: 4, stroke: '#120a10' });
    iconGem(ctx, this.x - 14, y, 9, SHARD_COL);
    text(ctx, String(cost), this.x + 2, y + 1, { size: 24, color: afford ? '#ffffff' : '#ff8a8a', sw: 5, align: 'left' });
    if (afford) worldPrompt(ctx, world, this.x, y - 64, 260, 'BUILD', 0, col);
  }
  addLights(L) { if (this.level) L.add(this.x, this.y - 110, 170, { color: this.type === 'sun' ? '#ffd27a' : '#9fe0ff', intensity: 0.6, glow: 0.5 }); }
}

export default class HoldHearthObjective extends ModeObjective {
  constructor(world, node, def) {
    super(world, node, def, { interval: 0 });
    const b = world.arena.bounds;
    const c = clearSpot(world, b.x + b.w * 0.5, b.y + b.h * 0.48, 90, 360);
    const maxHp = Math.round(520 * (0.6 + 0.4 * this.countK));
    this.hearth = world.add(new Hearth(c.x, c.y, maxHp));
    world.arena.obstacles.push({ x: c.x, y: c.y, r: 58, hearth: true });
    world.addLightSource({ x: c.x, y: c.y - 40, r: 430, color: '#ffb070', intensity: 0.9 });
    const np = this.n > 4 ? 6 : 4;
    this.pads = [];
    for (let i = 0; i < np; i++) {
      const a = (i / np) * TAU + Math.PI / np;
      const p = clearSpot(world, c.x + Math.cos(a) * 310, c.y + Math.sin(a) * 210, 60, 170);
      this.pads.push(world.add(new Pad(this, p.x, p.y, i % 2 ? 'frost' : 'sun')));
    }
    this.shards = COST[0];
    this.waves = 3 + (((world.run && world.run.act) || 0) >= 1 ? 1 : 0);
    this.wave = 0; this.phase = 'build'; this.phaseT = 10; this.reinforced = false; this.waveN = 0; this.talkT = 7;
    this.on('kill', (d) => this.onKill(d));
  }
  addShards(n, x, y) {
    this.shards += n;
    if (this.world.game && Math.random() < 0.5) this.world.game.audio.sfx('pickup', { vol: 0.3, pitch: 1.7 });
  }
  onKill(d) {
    const e = d && d.enemy;
    if (!e || this.world.over) return;
    const n = e.elite ? 4 : rng.chance(0.6) ? 1 : 0;
    for (let i = 0; i < n; i++) this.world.add(new Shard(this, e.x, e.y - 20));
  }
  build(pad) {
    const w = this.world, cost = pad.cost();
    if (this.shards < cost) return;
    this.shards -= cost; pad.level++; pad.prog = 0; pad.cd = 0.3;
    if (!pad.obstacle) { pad.obstacle = { x: pad.x, y: pad.y, r: 24, totem: true }; w.arena.obstacles.push(pad.obstacle); }
    w.fx.sticker(pad.x, pad.y - 190, pad.level > 1 ? 'TOTEM UPGRADED!' : pad.type === 'sun' ? 'SUN TOTEM!' : 'FROST TOTEM!', pad.type === 'sun' ? '#ffd23f' : '#7ad8ff');
    w.fx.ring(pad.x, pad.y, 20, 200, pad.type === 'sun' ? '#ffd23f' : '#7ad8ff', 0.6, 10);
    w.particles.burst('holy', pad.x, pad.y - 60, 16, { r: 40 });
    if (w.game) w.game.audio.sfx('level_up', { vol: 0.5, pitch: 1.3 });
  }
  debug() { const h = this.hearth; return `wave ${this.wave}/${this.waves} ${this.phase} hearth ${h.hp | 0}/${h.maxHp} shards ${this.shards} totems ${this.pads.map((p) => p.type[0] + p.level).join(' ')} taunted ${this.world.enemies.filter((e) => e.taunt && e.taunt.by === h && !e._killed).length} near ${this.world.enemies.filter((e) => !e._killed && Math.hypot(e.x - h.x, e.y - h.y) < 200).length}${this.missionFailed ? ' FAILED' : ''}`; }
  lines() {
    if (this.missionFailed) return this.retreatLines();
    return [{ text: `Hold the hearth [${Math.min(this.wave - (this.phase === 'fight' ? 1 : 0), this.waves)}/${this.waves}]`, done: this.complete },
      { text: this.phase === 'build' ? 'Build totems with light shards' : 'Kill the raiders before they reach it', done: false }];
  }
  start() {
    this.say('BUILD YOUR DEFENSES!');
    talk(this.world, ['Build a totem on the stone pads!', 'Keep the fire burning, everyone!', 'They want our fire? Over my body!'], true);
  }
  startWave() {
    this.wave++; this.phase = 'fight'; this.reinforced = false;
    const n = Math.round(this.spawner.waveSize(this.wave - 1) * 1.6);
    this.waveN = n;
    this.spawner.spawnWave(Math.ceil(n * 0.65));
    // a mighty raider leads the later waves (two in the last wave for big parties)
    const act = (this.world.run && this.world.run.act) || 0;
    if (this.spawner.elites.length && this.wave >= this.waves - (act >= 1 ? 1 : 0)) {
      for (let i = 0; i < (this.wave === this.waves && this.n >= 5 ? 2 : 1); i++) this.spawner.spawnElite();
    }
    this.world.wave = this.wave;
    this.say(this.wave === this.waves ? 'FINAL WAVE' : 'WAVE ' + this.wave);
  }
  tick(dt) {
    const w = this.world, h = this.hearth;
    // monsters march on the hearth
    for (const e of w.enemies) {
      if (!aliveEnemy(e) || e.state === 'spawn') continue;
      if (isMelee(e)) tauntTo(e, h, 1.2);   // every melee raider marches on the fire
    }
    strikesOn(w, h, (e, dmg) => this.hurtHearth(e, dmg));
    if (this.phase === 'build') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) this.startWave();
    } else {
      const alive = w.enemyCount();
      if (!this.reinforced && alive <= Math.max(2, Math.round(this.waveN * 0.3))) {
        this.reinforced = true;
        this.spawner.spawnWave(Math.max(1, this.waveN - Math.ceil(this.waveN * 0.65)));
      } else if (this.reinforced && alive === 0) {
        if (this.wave >= this.waves) {
          const k = h.hp / h.maxHp;
          w.fx.sticker(h.x, h.y - 240, 'THE HEARTH HOLDS!', '#ffb070');
          this.win(k >= 0.75 ? 2 : k >= 0.4 ? 1 : 0);
          return;
        }
        this.phase = 'build'; this.phaseT = 8;
        this.say('BUILD PHASE');
        for (let i = 0; i < Math.max(1, Math.round(this.n / 2)); i++) spawnHealMote(w, h.x + rng.range(-80, 80), h.y + 60);
        h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.1);
        talk(w, ['Wave down! Build while you can!', 'Quick, more totems!', 'Breathe... they will be back.']);
      }
    }
    const done = this.wave - (this.phase === 'fight' ? 1 : 0);
    this.progress = clamp(done / this.waves, 0, 1);
    this.target = { x: h.x, y: h.y + 150, r: 80 };
    this.talkT -= dt;
    if (this.talkT <= 0) { this.talkT = 10 + Math.random() * 6; if (h.hp < h.maxHp * 0.35) talk(w, ['The hearth is fading!', 'Protect the fire!']); }
  }
  hurtHearth(e, dmg) {
    const h = this.hearth, w = this.world, d = Math.max(1, Math.round(dmg));
    h.hp = Math.max(0, h.hp - d); h.hitT = 0.15;
    w.fx.number(h.x + rng.range(-40, 40), h.y - 150, d, { color: '#ffb070' });
    if (h.hp <= 0) {
      w.fx.burst(h.x, h.y - 60, 180, '#ff8a3a'); w.particles.burst('smoke', h.x, h.y - 60, 20, { r: 50 }); w.shake(10, 0.4);
      this.failMission('The hearth went out');
    }
  }
  /** Cheapest pad the party can build / upgrade right now. */
  buildable() {
    let best = null;
    for (const p of this.pads) if (p.level < 2 && this.shards >= p.cost() && (!best || p.cost() < best.cost() || (p.cost() === best.cost() && p.level < best.level))) best = p;
    return best;
  }
  botGoal(p, target) {
    if (this.missionFailed) return null;
    const w = this.world, h = this.hearth;
    const pad = this.buildable();
    if (pad) {
      // the closest CPU hero builds; humans may also build (bots leave it to them when they are on the pad)
      let mine = true;
      const d0 = Math.hypot(p.x - pad.x, p.y - pad.y);
      for (const o of w.players) if (o !== p && standing(o) && (o.isBot || (o.x - pad.x) ** 2 + (o.y - pad.y) ** 2 < (PAD_R + 20) ** 2) && Math.hypot(o.x - pad.x, o.y - pad.y) < d0) { mine = false; break; }
      const busy = w.enemiesInRadius(pad.x, pad.y, 170).length;
      if (mine && (busy === 0 || this.phase === 'build' || d0 < PAD_R)) {
        if (d0 < PAD_R - 14) return { interact: true, x: pad.x, y: pad.y };
        return { x: pad.x, y: pad.y + 10, stop: 8 };
      }
    }
    const d = Math.hypot(p.x - h.x, p.y - h.y);
    if (d > 620 || (!target && d < 150)) return { x: h.x + Math.cos(p.slot * 1.7 + 0.4) * 240, y: h.y + Math.sin(p.slot * 1.7 + 0.4) * 160, stop: 60 };
    return null;
  }
  hud(ctx, T) {
    const w = this.world, h = this.hearth, k = h.hp / h.maxHp;
    const pl = drawPlate(ctx, w, { w: 640, h: 104, color: this.def.color, title: 'HOLD THE HEARTH', icon: iconFlame, T, urgent: k < 0.3 && !this.missionFailed });
    if (this.missionFailed) { drawRetreat(ctx, this, pl, T); drawHint(ctx, this, pl, T); return; }
    const tx = pl.cx;
    label(ctx, 'HEARTH', tx, pl.y + 58);
    plateBar(ctx, tx + 104, pl.y + 51, 226, 13, k, k < 0.3 ? '#ff4a3a' : '#ffa03a');
    const st = this.phase === 'build' ? [`BUILD PHASE ${Math.ceil(this.phaseT)}s`, '#9fe0ff'] : [this.wave === this.waves ? 'FINAL WAVE' : `WAVE ${this.wave}/${this.waves}`, '#ffb070'];
    label(ctx, st[0], tx + 352, pl.y + 58, { color: st[1] });
    iconGem(ctx, tx + 10, pl.y + 86, 10, SHARD_COL);
    label(ctx, `${this.shards} light shards`, tx + 28, pl.y + 87, { color: '#c8f6ff' });
    const bp = this.buildable();
    label(ctx, bp ? 'A totem is ready to build!' : `Totem ${COST[0]} / upgrade ${COST[1]}`, tx + 220, pl.y + 87, { color: bp ? '#a8f09a' : '#b8a8c0', size: 17 });
    drawHint(ctx, this, pl, T);
    offscreenArrow(ctx, w, h.x, h.y - 60, '#ffa03a', iconFlame, T);
  }
}
export { iconFlame as icon };
