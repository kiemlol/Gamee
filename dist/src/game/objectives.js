// Room objectives (Room agent) — GDD §4.7.
// Objective: {type, title (flavor quest name), heading ('Eliminate the Monster'...), lines() -> [{text, done}],
//   banner() -> null | {title:'SURVIVE!', timer:'00:45'}, update(dt), complete, failed, progress (0..1),
//   target? {x, y, interact} (bots walk there when no monsters are around), announce? {text, t} (HUD center banner),
//   intro {title, heading, sticker} (room scene intro card), started}
import { tr } from '../core/i18n.js';
import { rng, fmtTime } from '../core/math.js';
import { ROOM, QUEST_HEADINGS } from '../data/config.js';
import { BOSS_BY_BIOME, ENEMIES, ALL_ENEMIES } from '../data/enemies.js';
import { Spawner } from './spawner.js';
import { Entity } from './entity.js';
import { drawSprite, drawShadow, glow, keyPrompt, text, ring } from '../core/render.js';
import { input } from '../core/input.js';

export const START_DELAY = 2.5;     // the intro card plays before the first portals open

export class Objective {
  constructor(world, node, type) {
    this.world = world; this.node = node || {}; this.type = type;
    this.heading = QUEST_HEADINGS[type] || '';
    this.title = (node && node.title) || this.heading || 'Quest';
    this.complete = false; this.failed = false; this.progress = 0;
    this.t = 0; this.target = null;
    this.spawner = new Spawner(world, {});
    this.started = false;
    this.startDelay = START_DELAY;
    this.announce = null;    // {text, t} wave banners for the HUD
    this.intro = { title: this.title, heading: this.heading, sticker: 'MISSION START' };
  }
  lines() { return []; }
  banner() { return null; }
  say(textStr) { this.announce = { text: textStr, t: 0 }; }
  update(dt) {
    this.t += dt;
    if (this.announce) { this.announce.t += dt; if (this.announce.t > 2.2) this.announce = null; }
    if (!this.started && this.t > this.startDelay) { this.started = true; this.start(); }
    if (this.started && !this.complete && !this.world.over) this.tick(dt);
  }
  start() {}
  tick() {}
  /** Elite Tide curse: an extra elite joins every battle. */
  eliteTide() { const n = this.world.mods.has('elite_tide'); for (let i = 0; i < n; i++) this.spawner.spawnElite(); }
  partyCenter() {
    let x = 0, y = 0, n = 0;
    for (const p of this.world.players) { if (p.downed || p.dead) continue; x += p.x; y += p.y; n++; }
    if (!n) return this.world.arena.playerSpawn;
    const c = this._pc || (this._pc = { x: 0, y: 0 });
    c.x = x / n; c.y = y / n;
    return c;
  }
}

// ------------------------------------------------------------------ battle: 3 waves
class WavesObjective extends Objective {
  constructor(world, node) { super(world, node, 'battle'); this.total = ROOM.battleWaves; this.wave = 0; this.cleared = 0; this.gap = 0; this.reinforced = false; this.waveN = 0; }
  lines() { return [{ text: `Defeat waves of monsters [${this.cleared}/${this.total}]`, done: this.complete }]; }
  start() { this.nextWave(); this.eliteTide(); }
  nextWave() {
    this.wave++;
    this.reinforced = false;
    const k = this.wave - 1;
    const n = this.spawner.waveSize(k);
    this.waveN = n;
    this.spawner.spawnWave(Math.ceil(n * 0.7));
    this.world.wave = this.wave;
    this.world.events.emit('waveStart', { n: this.wave });
    this.say(this.wave === this.total ? 'FINAL WAVE' : 'WAVE ' + this.wave);
  }
  tick(dt) {
    const alive = this.world.enemyCount();
    // the rest of the wave pours in once the first rush is thinned out
    if (!this.reinforced && alive <= Math.max(2, Math.round(this.waveN * 0.3))) {
      this.reinforced = true;
      const rest = Math.max(1, this.waveN - Math.ceil(this.waveN * 0.7));
      this.spawner.spawnGroup(rest);
      if (this.wave === this.total && this.spawner.elites.length && this.world.run && this.world.run.act > 0 && rng.chance(0.25)) this.spawner.spawnElite();
      return;
    }
    this.progress = (this.cleared + (this.reinforced && alive === 0 ? 1 : 0)) / this.total;
    if (alive > 0 || !this.reinforced) { this.gap = ROOM.waveGap; return; }
    if (this.cleared < this.wave) {
      this.cleared = this.wave;
      if (this.cleared < this.total) this.world.fx.sticker(this.partyCenter().x, this.partyCenter().y - 190, 'WAVE CLEAR!', '#5ff0ff');
    }
    this.gap -= dt;
    if (this.gap > 0 && this.wave < this.total) return;
    if (this.wave >= this.total) { this.progress = 1; this.complete = true; } else this.nextWave();
  }
}

// ------------------------------------------------------------------ survive: endless raid for 45-60 s
class SurviveObjective extends Objective {
  constructor(world, node) {
    super(world, node, 'survive');
    this.duration = rng.int(ROOM.surviveTime[0], ROOM.surviveTime[1]);
    this.left = this.duration;
    this.spawner = new Spawner(world, { interval: 4.6, max: 18, groupSize: 3 });
    this.half = false; this.last = false;
  }
  lines() { return [{ text: 'Withstand the monster raid', done: this.complete }, { text: `Survive ${fmtTime(this.left)}`, done: this.complete }]; }
  banner() { return this.started && !this.complete ? { title: 'SURVIVE!', timer: fmtTime(this.left) } : null; }
  start() { this.spawner.spawnWave(); this.eliteTide(); this.say('SURVIVE!'); }
  tick(dt) {
    this.left -= dt;
    this.progress = 1 - this.left / this.duration;
    this.spawner.ramp = 1 + this.progress * 0.6;
    this.spawner.update(dt);
    if (!this.half && this.progress >= 0.5) { this.half = true; this.spawner.spawnWave(Math.round(this.spawner.waveSize(0) * 0.6)); this.say('HALFWAY!'); }
    if (!this.last && this.left <= 10) { this.last = true; this.say('HOLD ON!'); }
    if (this.left <= 0) { this.left = 0; this.progress = 1; this.complete = true; }
  }
}

// ------------------------------------------------------------------ flag capture (V2; type id stays 'altar'): 3 neutral flags
class AltarObjective extends Objective {
  constructor(world, node) {
    super(world, node, 'altar');
    this.spawner = new Spawner(world, { interval: 8, max: 16, budget: 4, groupSize: 3 });
    this.offPray = world.events.on('prayDone', (d) => this.onPray(d));
    this.offLost = world.events.on('flagLost', (d) => { if (d && !d.torn && !this.complete && !world.over) this.say('FLAG LOST!'); });
    this.guarded = new Set();   // quest flags whose guard pack already came out
  }
  /** Each uncaptured quest flag is guarded: a pack portals in right beside it (far side) as the heroes close in. */
  guard(a, c) {
    this.guarded.add(a);
    const w = this.world, b = w.arena.bounds;
    const dx = a.x - c.x, dy = a.y - c.y, d = Math.hypot(dx, dy) || 1;
    let x = a.x + (dx / d) * 120, y = a.y + (dy / d) * 80;
    x = Math.max(b.x + 80, Math.min(b.x + b.w - 80, x)); y = Math.max(b.y + 60, Math.min(b.y + b.h - 60, y));
    const n = Math.max(2, Math.round(this.spawner.waveSize(0) * 0.75));
    const out = this.spawner.spawnGroup(n, { site: { x, y } });
    if (out.length) w.fx.ring(a.x, a.y, 60, 260, '#ff4a6a', 0.6, 10);
  }
  quests() {
    if (!this._q || !this._q.length) { const q = this.world.altars.filter((a) => a.quest); this._q = q.length ? q : this.world.altars.slice(); }
    return this._q;
  }
  count() { let n = 0; for (const a of this.quests()) if (a.everLit) n++; return n; }
  lines() { const q = this.quests(); return [{ text: `Capture the flags [${this.count()}/${q.length}]`, done: this.complete }]; }
  start() {
    // a lone hero gets a safe foothold: the first flag already flies in their colour
    if (this.world.players.length === 1) {
      const a = this.quests()[0], p = this.world.players[0];
      if (a && !a.lit) {
        const ci = p ? (p.colorIdx != null ? p.colorIdx : p.slot || 0) : 3;
        if (a.setCaptured) a.setCaptured(ci, 100); else { a.lit = true; a.light = 100; a.everLit = true; }
      }
    }
    // every flag still to take is guarded (see tick); a smaller roaming wave comes in from the edges
    this.spawner.spawnWave(Math.max(2, Math.round(this.spawner.waveSize() * 0.45))); this.eliteTide(); this.say('CAPTURE THE FLAGS');
  }
  onPray(d) {
    if (!d || !d.lit || this.complete) return;
    const n = this.count(), total = this.quests().length;
    if (n < total) {
      this.say(`FLAG ${n}/${total}`);
      // the dark answers: a group rushes the party from the far side
      this.spawner.spawnGroup(Math.max(2, Math.round(3 * this.spawner.countMul + this.spawner.act)));
    }
  }
  tick(dt) {
    this.spawner.update(dt);
    const q = this.quests(), n = this.count(), total = Math.max(1, q.length);
    this.progress = n / total;
    // HUD light bar follows the best-held captured flag
    const main = this.world.altars.find((a) => a.main);
    if (main && !main.lit) {
      let best = null;
      for (const a of this.world.altars) if (a.lit && (!best || a.light > best.light)) best = a;
      if (best) { main.main = false; best.main = true; }
    }
    // bots: go capture the closest flag not captured yet
    const c = this.partyCenter();
    let next = null, bd = Infinity;
    for (const a of q) {
      if (a.everLit) continue;
      const d = Math.hypot(a.x - c.x, a.y - c.y);
      if (d < bd) { bd = d; next = a; }
      if (!this.guarded.has(a) && (d < 760 || this.world.players.some((p) => !p.downed && !p.dead && Math.hypot(p.x - a.x, p.y - a.y) < 560))) this.guard(a, c);
    }
    this.target = next ? { x: next.x, y: next.y + 70, interact: true } : null;
    if (n >= total) { this.complete = true; this.progress = 1; if (this.offPray) this.offPray(); if (this.offLost) this.offLost(); }
  }
}

// ------------------------------------------------------------------ elite: defeat the mighty monster (+ escorts)
class EliteObjective extends Objective {
  constructor(world, node) {
    super(world, node, 'elite');
    this.elite = null; this.eliteT = 0; this.called = false;
    this.spawner = new Spawner(world, { interval: 11, max: 10, groupSize: 2 });
  }
  lines() {
    const nm = this.elite ? this.elite.name || 'the elite' : 'the Mighty Monster';
    return [{ text: 'Break the escort', done: this.called }, { text: `Defeat ${nm}`, done: this.complete }];
  }
  start() {
    // an escort rush first, then the elite crashes in through a big portal
    this.spawner.spawnWave(Math.max(2, Math.round(this.spawner.waveSize() * 0.6)));
    this.eliteTide();
    this.say('WAVE 1');
  }
  callElite() {
    this.called = true;
    const id = this.node.eliteId && ENEMIES[this.node.eliteId] ? this.node.eliteId : undefined;
    this.elite = this.spawner.spawnElite(id);
    this.spawner.spawnGroup(Math.max(1, Math.round(2 * this.spawner.countMul)));
    this.say('MIGHTY MONSTER!');
    this.world.shake(8, 0.4);
  }
  tick(dt) {
    this.eliteT += dt;
    if (!this.called) {
      if (this.eliteT > 9 || this.world.enemyCount() <= Math.max(1, Math.round(this.spawner.waveSize() * 0.2))) this.callElite();
      return;
    }
    if (!this.elite) {
      // no elite available for this biome: clearing the escorts wins
      if (this.world.enemyCount() === 0) { this.progress = 1; this.complete = true; }
      return;
    }
    this.spawner.update(dt);
    this.progress = 1 - Math.max(0, this.elite.hp) / Math.max(1, this.elite.maxHp);
    if (this.elite._killed || this.elite.dead) { this.progress = 1; this.complete = true; }
  }
}

// ------------------------------------------------------------------ boss
class BossObjective extends Objective {
  constructor(world, node) {
    super(world, node, 'boss');
    this.boss = null;
    this.startDelay = 0.9;
    this.intro = null;          // the boss intro cinematic replaces the quest card
  }
  lines() { return [{ text: 'Defeat ' + (this.boss ? this.boss.name : 'the boss'), done: this.complete }]; }
  start() {
    const w = this.world;
    // a saved run may name a boss that no longer exists (removed rotation boss): fall back to the biome's classic boss
    const want = this.node.bossId;
    const id = (want && ALL_ENEMIES[want] ? want : null) || BOSS_BY_BIOME[w.biomeId] || 'goblin_king';
    const sp = w.arena.bossSpawn || { x: w.arena.bounds.x + w.arena.bounds.w / 2, y: w.arena.bounds.y + w.arena.bounds.h * 0.3 };
    this.boss = w.spawnEnemy(id, sp.x, sp.y, { boss: true, portal: false });
    if (this.boss) {
      // tracker title = the quest's flavour name (the boss bar already shows the boss's name)
      this.title = (this.node && this.node.quest && this.node.quest !== this.boss.name) ? this.node.quest : 'Defeat the Mighty Monster';
      w.fx.ring(sp.x, sp.y, 40, 420, '#ff4a6a', 0.8, 16);
      w.particles.burst('shadow', sp.x, sp.y - 120, 30, { r: 120 });
      w.events.emit('bossIntro', { boss: this.boss });
    }
  }
  tick() {
    if (!this.boss) { this.complete = true; return; }
    this.progress = 1 - Math.max(0, this.boss.hp) / Math.max(1, this.boss.maxHp);
    if (this.boss._killed || this.boss.dead) { this.progress = 1; this.complete = true; }
  }
}

// ------------------------------------------------------------------ treasure chest (no combat)
/** Treasure chest: hold Interact next to it to open -> free blessing vote. */
export class Chest extends Entity {
  constructor(x, y) { super({ kind: 'effect', x, y, r: 34, height: 100 }); this.open = false; this.progress = 0; this.solid = false; this.near = null; this.latch = null; this.openT = 0; }
  update(dt, world) {
    this.age += dt;
    if (this.open) { this.openT += dt; return; }
    this.near = null;
    let holding = 0, latchOk = false;
    for (const p of world.players) {
      if (p.downed || p.dead || p.out) continue;
      if (Math.hypot(p.x - this.x, p.y - this.y) < 120) {
        if (!this.near || !p.isBot) this.near = p;
        // a human PRESS (tap E / RB / touch) latches the opening: it keeps filling while that hero stays next to the chest
        // (solo players tapping Interact never filled the 0.7 s hold; 2026-10-21)
        if (!p.isBot && p.input && p.input.interactP) this.latch = p;
        if (this.latch === p) latchOk = true;
        if ((p.input && p.input.interact) || this.latch === p) holding++;
      }
    }
    if (!latchOk) this.latch = null;
    this.progress = holding ? this.progress + (dt / 0.7) * (1 + (holding - 1) * 0.3) : Math.max(0, this.progress - dt);
    if (holding && Math.random() < dt * 12) world.particles.emit('spark', this.x + (Math.random() - 0.5) * 60, this.y - 40, { n: 1, color: '#ffd23f' });
    if (this.progress >= 1) {
      this.open = true;
      world.particles.burst('confetti', this.x, this.y - 70, 50, { r: 40 });
      world.particles.burst('holy', this.x, this.y - 60, 30, { r: 30 });
      world.fx.ring(this.x, this.y - 30, 20, 260, '#ffd23f', 0.6, 12);
      world.fx.light(this.x, this.y - 60, 600, '#ffd27a', 0.9, 1);
      world.fx.sticker(this.x, this.y - 170, 'TREASURE!', '#ffd23f');
      world.shake(8, 0.3);
      if (world.game) { world.game.audio.sfx('blessing'); world.game.audio.sfx('pickup', { pitch: 0.8 }); }
    }
  }
  render(ctx, world) {
    drawShadow(ctx, this.x, this.y, 58, 18, 0.45);
    const wob = this.open ? 1 : 1 + Math.sin(this.age * 4) * 0.02 + (this.progress > 0 ? Math.sin(this.age * 40) * 0.02 * this.progress : 0);
    const pop = this.open && this.openT < 0.3 ? 1 + Math.sin((this.openT / 0.3) * Math.PI) * 0.15 : 1;
    drawSprite(ctx, this.open ? 'props/chest_open' : 'props/chest_closed', this.x, this.y, { h: this.open ? 118 : 96, sy: wob * pop, sx: (2 - wob) * pop, zoom: world ? world.camera.zoom : 1 });
  }
  renderTop(ctx) {
    const k = this.open ? Math.max(0, 1 - this.openT / 2) : 1;
    if (k <= 0) return;
    glow(ctx, this.x, this.y - 50, (95 + Math.sin(this.age * 3) * 10) * (this.open ? 1.6 : 1), '#ffd23f', 0.4 * k);
  }
  addLights(L) { L.add(this.x, this.y - 40, this.open ? 320 : 270, { color: '#ffd27a', intensity: 0.85, glow: 0.6 }); }
  renderOverhead(ctx) {
    if (this.open) return;
    const y = this.y - 150;
    if (this.progress > 0) { ring(ctx, this.x, y, 26, this.progress, '#ffd23f', 8); return; }
    if (!this.near || this.near.isBot) return;
    const kw = keyPrompt(ctx, input.promptFor(this.near.dev, 'interact'), this.x - 50, y, { size: 30 });
    text(ctx, tr('OPEN'), this.x - 50 + kw / 2 + 10, y + 1, { size: 34, color: '#fff3c4', sw: 6, align: 'left' });
  }
}
class TreasureObjective extends Objective {
  constructor(world, node) {
    super(world, node, 'treasure');
    const c = world.arena.chest || { x: world.arena.bounds.x + world.arena.bounds.w / 2, y: world.arena.bounds.y + world.arena.bounds.h * 0.26 };
    this.chest = world.add(new Chest(c.x, c.y));
    this.target = { x: this.chest.x, y: this.chest.y + 20, interact: true, r: 100 };   // r: interact radius (chest opens < 120 px)
    this.title = (node && node.title && node.title !== this.heading) ? node.title : 'A Glimmer in the Dark';
    this.intro = { title: this.title, heading: 'Treasure', sticker: 'TREASURE!' };
    this.startDelay = 0.5;
  }
  lines() { return [{ text: 'Open the treasure chest', done: this.chest.open }]; }
  tick() {
    if (this.chest.open) { this.progress = 1; this.target = null; if (this.chest.openT > 1.2) this.complete = true; }
  }
}

/** Extra room types (e.g. game/training.js 'training'). */
export function registerObjective(type, C) { TYPES[type] = C; }
const TYPES = { battle: WavesObjective, survive: SurviveObjective, altar: AltarObjective, elite: EliteObjective, boss: BossObjective, treasure: TreasureObjective };

export function createObjective(world, node) {
  const C = TYPES[node && node.type] || WavesObjective;
  return new C(world, node || { type: 'battle' });
}
