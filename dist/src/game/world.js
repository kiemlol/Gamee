// World: the simulation container for one room (entities, collisions, camera, lighting, FX).
import { W, H } from '../core/engine.js';
import { createCanvas } from '../core/env.js';
import { PX } from '../core/pixi_layer.js';   // PixiJS world layer
import { PixiCtx } from '../core/pixi_ctx.js';   // stage A: the whole world pass in PixiJS, in order   // ambient flake sprites (ambSprite)
import { Camera, NO_SHAKE } from '../core/camera.js';
import { Lighting } from '../core/lighting.js';
import { Particles } from '../core/particles.js';
import { Tweens } from '../core/tween.js';
import { assets } from '../core/assets.js';
import { vignette, glow, rgba } from '../core/render.js';
import { rng, clamp } from '../core/math.js';
import { FX } from './fx.js';
import { Projectile } from './projectile.js';
import { Prop, Entity } from './entity.js';
import { dealDamage, heal, tickStatus, kill } from './combat.js';
import { buildArena } from './arena.js';
import { Player } from './player.js';
import { Altar } from './altar.js';
import { updateZoneBuffs, zoneBuffsAt } from './flag_zone.js';
import { dismissSpirits } from './spirit.js';
import { createEnemy } from './enemy.js';
import { installWeather } from './enemy_v2_fx.js';
import { createObjective } from './objectives.js';
import { createMods } from './modifiers.js';
import { createDayNight, phaseMusic } from './daynight.js';
import { SANITY, REVIVE, DARK_COLOR, LINE_BUFF } from '../data/config.js';
import { BIOMES } from '../data/biomes.js';
import { updateHeroAuras } from './abilities_v51.js';
import { updateBanter } from './banter.js';
import { renderEmotes } from './emotes.js';
import { Q } from '../core/quality.js';
import { noteSeen } from './seen.js';
import { tfxStart } from './trait_fx.js';   // trait Details Sk221-270 (hearts, team shouts, summons)   // V8 Book collection
import { createWeather, gradeFor, mapFxFor } from './weather.js';   // dynamic room weather (cosmetic)
import { postProcess } from '../core/gl_post.js';                   // WebGL world post-process (map shader)
/** Poisson-ish integer count for a fractional per-frame rate (cosmetic; Math.random). */
const rngInt = (x) => Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0);

/** Tiny event emitter. */
export class Emitter {
  constructor() { this.map = new Map(); }
  on(name, fn) {
    let l = this.map.get(name);
    if (!l) { l = []; this.map.set(name, l); }
    l.push(fn);
    return () => this.off(name, fn);
  }
  once(name, fn) { const off = this.on(name, (d) => { off(); fn(d); }); return off; }
  off(name, fn) { const l = this.map.get(name); if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } }
  emit(name, data) {
    const l = this.map.get(name);
    if (!l || !l.length) return;
    const copy = l.slice();
    for (const fn of copy) fn(data);
  }
  clear() { this.map.clear(); }
}

const IDENTITY_MODS = {
  stat: (p, n, base) => base, enemyStat: (e, n, base) => base,
  outgoing: (s, t, a) => a, incoming: (s, t, a) => a,
  onHit() {}, onKill() {}, onRoomStart() {}, update() {}, has: () => 0,
};

// ambient flakes / petals / leaves baked once per colour (world._renderAmbient): the shape fills the whole canvas
const AMB = new Map();
function ambSprite(kind, color) {
  const key = kind + color; let c = AMB.get(key);
  if (c !== undefined) return c;
  c = null;
  try {
    const W0 = 32, H0 = kind === 'petals' ? 20 : kind === 'leaves' ? 14 : 32;
    c = createCanvas(W0, H0); const g = c && c.getContext('2d');
    if (g) {
      g.fillStyle = color; g.beginPath();
      if (kind === 'snow') g.arc(16, 16, 15.5, 0, Math.PI * 2);
      else if (kind === 'petals') g.ellipse(16, 10, 15.5, 9.5, 0, 0, Math.PI * 2);
      else { g.moveTo(0.5, 7); g.quadraticCurveTo(16, -5.6, 31.5, 7); g.quadraticCurveTo(16, 19.6, 0.5, 7); }
      g.fill();
    } else c = null;
  } catch (e) { c = null; }
  if (AMB.size > 200) AMB.clear();
  AMB.set(key, c);
  return c;
}


export class World {
  /**
   * opts {biomeId, node, arena, setup=true, phase (force the starting day/night phase), cycle=true (phases advance),
   *       daynight=true (false: no day/night at all -> V1 darkness overlay from arena.ambient)}
   * setup() spawns run.players as Player, arena.altars as Altar, arena.props as Prop, creates the objective,
   * calls mods.onRoomStart and starts the arena music. Pass setup:false to do it yourself.
   */
  constructor(game, opts = {}) {
    this.game = game;
    this.run = game ? game.run : null;
    this.time = 0;
    this.node = opts.node || { type: 'battle' };
    this.biomeId = opts.biomeId || this.node.biome || 'forest';
    this.arena = opts.arena || buildArena(this.biomeId, this.node.type, rng);
    const b = this.arena.bounds;
    if (!this.arena.view) this.arena.view = { x: b.x - 200, y: b.y - 260, w: b.w + 400, h: b.h + 420 };
    if (!this.arena.obstacles) this.arena.obstacles = [];
    if (!this.arena.spawnPoints) this.arena.spawnPoints = [];
    this.players = []; this.enemies = []; this.projectiles = []; this.pickups = []; this.props = []; this.altars = []; this.effects = [];
    this.allies = [];   // V2.1 spirit allies (spirit.js) — heroes that are NOT party members
    this.camera = new Camera(game);
    this.lighting = new Lighting(game);
    this.particles = new Particles();
    this.fx = new FX(this);
    this.tweens = new Tweens();
    this.events = new Emitter();
    let mods = null;
    try { mods = createMods(this.run, this); } catch (e) { console.warn('[world] createMods failed', e); }
    this.mods = Object.assign({}, IDENTITY_MODS, mods || {});
    if (mods && mods.has) this.mods.has = mods.has.bind(mods);
    this.objective = null;
    this.paused = false;
    this.over = false; this.result = null; this.overT = 0;
    this.boss = null;
    this.hitstopT = 0;
    this.slowT = 0;
    this.cinematicT = 0;
    this.letterbox = 0; this.letterboxTarget = 0;
    this.ambient = this.arena.ambient != null ? this.arena.ambient : 0.82;
    this.ambientColor = this.arena.ambientColor || DARK_COLOR;
    // V2 day / night (GDD_V2 §3): colour grade + phase rules (mods / sanity / spawner read it)
    this.daynight = null;
    if (opts.daynight !== false) {
      try { this.daynight = createDayNight(this, { phase: opts.phase, cycle: opts.cycle }); } catch (e) { console.warn('[world] daynight failed', e); }
    }
    // dynamic weather (rain / storm / snow / sandstorm / fog / clear; cosmetic only, game/weather.js)
    this.wx = null;
    if (!(this.arena && this.arena.sideView)) { try { this.wx = createWeather(this); } catch (e) { console.warn('[world] weather failed', e); } }   // BATTLE TEST side view: no random rain (indoor halls)
    this.lightSources = [];   // {x, y, r, life?} extra sanity light (Sanctuary, campfire...)
    this.pending = [];        // enemies waiting in spawn portals
    this.wave = 0;
    this._sorted = []; this._actors = [];
    this.events.on('bossIntro', (d) => this._bossIntro(d && d.boss));
    // no multi-kill words in battle since user 2026-11-05 ("ล้มสามนาย" / "ล้มห้านาย" / "ไร้เทียมทาน" were text only, they never paid EXP)
    if (opts.setup !== false) this.setup();
  }

  get view() { return this.arena.view; }
  get bounds() { return this.arena.bounds; }

  /** MYTEAM army (scenes/army.js): heroes that carry an army row stand in three lines around the spawn - back on the left,
   *  front on the right (facing right), each line spread top to bottom - and get their row's buff (player.js lineBuff). */
  lineUpArmy(slots) {
    const L = this.players.filter((p) => p.slotData && p.slotData.row);
    if (!L.length) return;
    const a = this.arena, b = a.bounds, sp = a.playerSpawn || { x: b.x + b.w / 2, y: b.y + b.h * 0.6 };
    const DX = { back: -150, mid: 0, front: 150 };
    for (const r of ['back', 'mid', 'front']) {
      const row = L.filter((p) => p.slotData.row === r), gap = Math.min(90, (b.h * 0.6) / Math.max(1, row.length));
      row.forEach((p, k) => {
        p.x = sp.x + DX[r]; p.y = sp.y + (k - (row.length - 1) / 2) * gap; p.facing = 1; p.aimAngle = 0; p.formRow = r;   // HUD line groups + line discipline
        if (LINE_BUFF[r]) { p.lineBuff = LINE_BUFF[r]; if (p.recalcStats) { p.recalcStats(); p.hp = Math.min(p.hp, p.maxHp); } }
        this.clampToArena(p);
      });
    }
  }

  setup() {
    const a = this.arena;
    const slots = (this.run && this.run.players) || [];
    const sp = a.playerSpawn || { x: a.bounds.x + a.bounds.w / 2, y: a.bounds.y + a.bounds.h * 0.6 };
    slots.forEach((slot, i) => {
      if (slot && slot.out) return;   // V4 two-strike rule: OUT heroes are not spawned in later rooms (HUD shows them greyed)
      const ang = (i / Math.max(1, slots.length)) * Math.PI * 2 + 0.4;
      const rk = slots.length > 1 ? Math.max(1, Math.sqrt(slots.length / 4)) : 0;   // V4.3: a wider ring for 5-8 heroes
      const p = new Player(this, slot, sp.x + Math.cos(ang) * 70 * rk, sp.y + Math.sin(ang) * 45 * rk);
      this.add(p);
    });
    this.lineUpArmy(slots);
    this._tfxNewPlayer = (slot, x, y) => new Player(this, slot, x, y);   // trait summons (game/trait_fx.js summonAlly)
    tfxStart(this);   // Status traits Sk221-270: the Detail effects (game/trait_fx.js)
    for (const al of a.altars || []) this.add(new Altar(this, al));
    for (const pr of a.props || []) this.add(pr instanceof Prop ? pr : new Prop(pr));
    for (const pr of a.decor || []) this.add(pr instanceof Prop ? pr : new Prop(pr));
    try { this.objective = createObjective(this, this.node); } catch (e) { console.error('[world] createObjective failed', e); this.objective = null; }
    this.mods.onRoomStart(this);
    this.camera.update(0, this.players, this.arena.view);
    this.camera.snap();
    if (this.game && a.music !== null) this.game.audio.music(phaseMusic(a.music || 'battle', this));
  }

  /** V2 name for the capture points (same list as world.altars). */
  get flags() { return this.altars; }

  /** Push an entity into the list matching entity.kind. */
  add(e) {
    if (!e) return e;
    e.world = this;
    switch (e.kind) {
      case 'player': (e.isSpirit ? this.allies : this.players).push(e); break;
      case 'enemy': this.enemies.push(e); if (this.game) noteSeen(this.game, e); break;   // V8 Book: monsters / bosses met
      case 'projectile': this.projectiles.push(e); break;
      case 'pickup': this.pickups.push(e); break;
      case 'prop': this.props.push(e); break;
      case 'altar': this.altars.push(e); break;
      default: this.effects.push(e);
    }
    return e;
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    if (this.paused) return;
    if (this.game && this.game.fpsCap === 120) this._snapPrev();   // 120 FPS: positions to interpolate from
    const targets = this._camTargets();
    if (this.hitstopT > 0) {
      this.hitstopT -= dt;
      this.camera.update(dt, targets, this.arena.view);
      return;
    }
    if (this.slowT > 0) { this.slowT -= dt; dt *= 0.35; }
    this.time += dt;
    this.tweens.update(dt);
    // light sources expiry
    if (this.lightSources.length) {
      let j = 0;
      for (const s of this.lightSources) { if (s.life != null) s.life -= dt; if (s.life == null || s.life > 0) this.lightSources[j++] = s; }
      this.lightSources.length = j;
    }
    // portals -> enemies
    if (this.pending.length) {
      let j = 0;
      for (const p of this.pending) {
        p.t -= dt;
        if (p.t <= 0) {
          this.add(p.enemy);
          this.particles.burst('shadow', p.enemy.x, p.enemy.y - 30, 8, { r: 30 });
          this.particles.burst('magic', p.enemy.x, p.enemy.y - 30, 6, { color: '#9b6bff' });
        } else this.pending[j++] = p;
      }
      this.pending.length = j;
    }
    const cine = this.cinematicT > 0;
    if (cine) this.cinematicT -= dt;
    this.mods.update(this, dt);
    if (this.daynight && !cine) this.daynight.update(dt);
    if (!cine) {
      for (let i = 0; i < this.players.length; i++) { const p = this.players[i]; tickStatus(this, p, dt); p.update(dt, this); }
      for (let i = 0; i < this.allies.length; i++) { const p = this.allies[i]; if (p.dead) continue; tickStatus(this, p, dt); p.update(dt, this); }
      for (let i = 0; i < this.enemies.length; i++) { const e = this.enemies[i]; if (e.dead) continue; tickStatus(this, e, dt); e.update(dt, this); }
      for (let i = 0; i < this.projectiles.length; i++) { const p = this.projectiles[i]; if (!p.dead) p.update(dt, this); }
      for (let i = 0; i < this.pickups.length; i++) this.pickups[i].update(dt, this);
      for (let i = 0; i < this.effects.length; i++) { const e = this.effects[i]; if (!e.dead) e.update(dt, this); }
      for (let i = 0; i < this.altars.length; i++) this.altars[i].update(dt, this);
      updateZoneBuffs(this, dt);
      updateHeroAuras(this, dt);   // V5.1 Liu Bei's Benevolent Lord aura (+15% attack speed since 2026-10-30)
      this._collide();
      this._stragglers(dt);
    }
    for (let i = 0; i < this.props.length; i++) this.props[i].update(dt, this);
    const al = Q.weather ? this.arena.lights : null;   // Options > Graphics > Weather also hides ambient embers / motes
    if (al) for (let i = 0; i < al.length; i++) {
      const l = al[i];
      if (l.fire && Math.random() < dt * 7) this.particles.emit('ember', l.x + (Math.random() - 0.5) * 30, l.y - 10, { n: 1 });
    }
    // drifting atmosphere in view: dust/pollen by day, warm motes at dusk, fireflies at night, falling red embers
    // under the Blood Moon, violet motes in the eclipse
    const ph = this.daynight ? this.daynight.def : null;
    const rate = !ph ? 5 : ph.embers ? 11 : ph.firefly ? 8 : 5;
    if (Q.weather && Math.random() < dt * rate) {
      const v = this.camera.viewRect(0);
      const x = v.x + Math.random() * v.w;
      if (ph && ph.embers) this.particles.emit('ember', x, v.y + Math.random() * v.h * 0.75, { n: 1, colors: ph.motes, vy: 120, life: 1.8, size: 1.3 });
      else this.particles.emit('mote', x, v.y + Math.random() * v.h, ph ? { n: 1, colors: ph.motes, size: ph.firefly ? 1.7 : 1, life: ph.firefly ? 1.3 : 1 } : { n: 1 });
    }
    this._weather(dt);
    this.particles.update(dt);
    this.fx.update(dt);
    updateBanter(this, dt);   // V5.1 hero banter + emotes (game/banter.js)
    if (this.objective && this.objective.update && !cine) this.objective.update(dt);
    this.camera.update(dt, targets, this.arena.view);
    this.letterbox += (this.letterboxTarget - this.letterbox) * Math.min(1, dt * 6);
    if (this.cinematicT <= 0) this.letterboxTarget = 0;
    this._checkOver(dt);
    this._cleanup();
  }

  _camTargets() {
    const t = this._camT || (this._camT = []);
    t.length = 0;
    for (const p of this.players) if (!p.downed && !p.dead) t.push(p);
    if (!t.length) for (const p of this.players) t.push(p);
    // BATTLE TEST side view (game/march.js sideView): the foes inside the fenced stage count too - the camera sits on the middle of the fight
    if (this.arena && this.arena.sideView && t.length) { const b = this.arena.bounds; for (const e of this.enemies) if (!e.dead && !e._killed && e.x >= b.x - 200 && e.x <= b.x + b.w + 200) t.push(e); }
    if (this.camExtra && t.length) t.push(this.camExtra);   // VILLAGE GATE EVENT: the gate always stays in the picture
    return t;
  }

  _collide() {
    const A = this._actors;
    A.length = 0;
    for (const p of this.players) if (!p.dead && !p.downed && p.solid !== false) A.push(p);
    for (const p of this.allies) if (!p.dead) A.push(p);
    for (const e of this.enemies) if (!e.dead && e.solid !== false && !e.flying && !e._killed) A.push(e);
    const n = A.length;
    for (let i = 0; i < n; i++) {
      const a = A[i];
      for (let j = i + 1; j < n; j++) {
        const b = A[j];
        const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
        if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        let d = Math.sqrt(d2);
        let nx, ny;
        if (d < 1e-4) { nx = Math.random() - 0.5; ny = Math.random() - 0.5; d = Math.hypot(nx, ny); nx /= d; ny /= d; d = 0; } else { nx = dx / d; ny = dy / d; }
        const over = (rr - d) * 0.5;
        // players are hard to shove by crowds; bosses are immovable
        const ma = a.kind === 'player' ? Math.max(a.mass, 3) : a.mass, mb = b.kind === 'player' ? Math.max(b.mass, 3) : b.mass;
        const ka = mb / (ma + mb), kb = ma / (ma + mb);
        a.x -= nx * over * 2 * ka; a.y -= ny * over * 2 * ka;
        b.x += nx * over * 2 * kb; b.y += ny * over * 2 * kb;
      }
    }
    for (const p of this.players) this.clampToArena(p);
    for (const p of this.allies) if (!p.dead) this.clampToArena(p);
    for (const e of this.enemies) if (!e.dead) this.clampToArena(e);
  }

  /** Keep inside bounds & push out of obstacle circles. */
  clampToArena(e) {
    const b = this.arena.bounds, r = e.r || 0;
    if (!e.flying) {
      for (const o of this.arena.obstacles) {
        const dx = e.x - o.x, dy = e.y - o.y, rr = o.r + r;
        if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 1e-3;
          e.x = o.x + (dx / d) * rr; e.y = o.y + (dy / d) * rr;
        }
      }
    }
    if (e.x < b.x + r) e.x = b.x + r; else if (e.x > b.x + b.w - r) e.x = b.x + b.w - r;
    if (e.y < b.y + r * 0.5) e.y = b.y + r * 0.5; else if (e.y > b.y + b.h - r * 0.5) e.y = b.y + b.h - r * 0.5;
  }

  /** V2 biome weather (BIOMES[b].weather): falling snow, blowing sand, rising forge embers — cosmetic, in view only. */
  _weather(dt) {
    if (this.wx) this.wx.update(dt);   // dynamic weather states (timers keep running; drawing obeys Q.weather)
    if (!Q.weather) return;
    if (!this._wxV3) installWeather(this);   // V3 weather (mist / clouds / sparkles) also in rooms without monsters
    const B = BIOMES[this.biomeId], kind = B && B.weather;
    if (!kind || !this.camera) return;
    const v = this.camera.viewRect(0), P = this.particles;
    if (kind === 'snow') {
      for (let n = rngInt(dt * 16); n > 0; n--) P.emit('snowflake', v.x + Math.random() * v.w * 1.1, v.y + Math.random() * v.h * 0.85, { vx: -28, vy: 62 + Math.random() * 30 });
    } else if (kind === 'sand') {
      for (let n = rngInt(dt * 12); n > 0; n--) P.emit('sandgrain', v.x + Math.random() * v.w * 0.8, v.y + Math.random() * v.h, { vx: 300 + Math.random() * 160, vy: 26 });
      if (Math.random() < dt * 1.6) P.emit('dust', v.x + Math.random() * v.w * 0.7, v.y + v.h * (0.35 + Math.random() * 0.6), { n: 1, vx: 150, size: 2.2, life: 2.6, speed: 0.3 });
    } else if (kind === 'embers') {
      for (let n = rngInt(dt * 9); n > 0; n--) P.emit('ember', v.x + Math.random() * v.w, v.y + v.h * (0.55 + Math.random() * 0.5), { n: 1, vy: -30, rise: 95, life: 1.9, size: 1.1 });
    }
  }
  _checkOver(dt) {
    if (this.over) { this.overT += dt; return; }
    if (this.objective && this.objective.complete) this.finish('win');
    else if (this.objective && this.objective.failed) this.finish('lose');
    else if (this.partyLost()) this.finish('lose');
  }

  /** Room lost: every hero down or OUT, or (V4 two-strike rule) every human-controlled hero OUT — CPU allies can't
   *  carry the quest alone. Without human slots (sims: all CPU) only "everyone OUT / down" counts. */
  partyLost() {
    const slots = (this.run && this.run.players) || [];
    if (slots.length) {
      const humans = slots.filter((s) => s && !s.isBot);
      if (humans.length ? humans.every((s) => s.out) : slots.every((s) => !s || s.out)) return true;
    }
    return this.players.length > 0 && this.players.every((p) => p.downed || p.dead || p.out);
  }

  /** End the room: 'win' revives downed heroes (25% HP) and clears monsters; 'lose' freezes. */
  finish(result) {
    if (this.over) return;
    this.over = true; this.result = result; this.overT = 0;
    this.slowT = 0.8;
    for (const t of this.fx.telegraphs) t.cancel();
    dismissSpirits(this);
    if (result === 'win') {
      for (const p of this.players) {
        if (p.downed && !p.out) {   // V4: OUT heroes are never auto-revived (they already left world.players)
          if (p.revive) p.revive(this, null, REVIVE.roomWinHpFrac);
          else { p.downed = false; p.hp = Math.max(1, Math.round(p.maxHp * REVIVE.roomWinHpFrac)); }
        }
      }
      for (const e of this.enemies) {
        if (e.dead || e._killed) continue;
        e._killed = true; e.hp = 0;
        if (e.die) e.die(this, null); else e.dead = true;
      }
      for (const pr of this.projectiles) if (pr.team === 'enemy') pr.dead = true;
      this.pending.length = 0;
      this.particles.burst('confetti', this.camera.x, this.camera.y - 200, 50, { r: 400 });
      if (this.game) this.game.audio.sfx('level_up');
    } else if (this.game) this.game.audio.sfx('curse');
    this.events.emit(result === 'win' ? 'roomWin' : 'roomLose', { result });
  }

  _cleanup() {
    const lists = [this.players, this.allies, this.enemies, this.projectiles, this.pickups, this.props, this.altars, this.effects];
    for (const l of lists) {
      let j = 0;
      for (let i = 0; i < l.length; i++) { const e = l[i]; if (!e.dead || e.keep) l[j++] = e; }
      l.length = j;
    }
    if (this.boss && this.boss.dead && !this.boss.keep) { /* keep reference for HUD until room ends */ }
  }

  _bossIntro(boss) {
    if (!boss) return;
    const cur = this.boss;   // a helper's intro never takes the big HP bar from a living boss (user 2026-11-01, hud_banners.js helper bars)
    if (!cur || cur === boss || cur.dead || cur._killed || !(cur.hp > 0)) this.boss = boss;
    this.cinematicT = 2.6;
    this.letterboxTarget = 1;
    this.camera.lookAt(boss.x, boss.y - 100, { zoom: 0.9, dur: 2.4 });
    this.camera.focus.target = boss;
    if (this.game) this.game.audio.sfx('boss_roar');
    this.shake(10, 0.8);
  }

  // ------------------------------------------------------------------ render
  render(ctx) {
    // Options > Graphics: flashy effects are dimmed (Q.fxA) and world glow() halos obey the Glow toggle only while
    // the world draws; menus / HUD always draw at full strength.
    // PERF: 'high' image smoothing doubled the GPU cost of a heavy frame (Chrome resamples every scaled sprite with
    // a high-quality filter); world sprites already come from pre-shrunk mips (render.js mipFor), so bilinear ('low')
    // looks the same here. Menus / HUD keep the engine's 'high'.
    const sq = ctx.imageSmoothingQuality;
    ctx.imageSmoothingQuality = 'low';
    Q.inWorld = true; Q.fxA = Q.fxOpacity;
    { const n = (this.players ? this.players.length : 0) + (this.allies ? this.allies.length : 0) + (this.enemies ? this.enemies.length : 0);
      Q.fxStep = (Q.particles >= 0.45 ? 1 : Q.particles >= 0.2 ? 2 : 3) * (n > 24 ? 2 : 1); }
    const g = this.game, lerp = g && g.renderAlpha < 0.999 && this._ifr === g.frame && g.fpsCap === 120;
    if (lerp) this._lerpIn(g.renderAlpha);
    try {
      // PixiJS (core/pixi_ctx.js, ?pixi=1): the whole world pass - backdrop, generals, foes, effects, lighting, overhead bars - becomes a
      // PixiJS stage drawn on the canvas under the game canvas; the HUD stays on the game canvas above
      const px = g && g.pixiOn && ctx.isGL && PX.stage;
      if (px) { const pc = PX.ctx || (PX.ctx = new PixiCtx()); pc.begin(ctx, PX.stage); try { this._render(pc); } finally { pc.end(); } }
      else this._render(ctx);
      // WebGL map shader / post-process on the world layer only (the room HUD draws after this)
      if (!px && ctx.isGL && Q.post > 0 && g && g.view) postProcess(ctx, g.view, gradeFor(this));
    } finally { if (lerp) this._lerpOut(); Q.inWorld = false; Q.fxA = 1; Q.fxStep = 1; ctx.imageSmoothingQuality = sq; }
  }
  /** 120 FPS: remember positions before this update (render interpolates between them and the new ones). */
  _snapPrev() {
    const f = this._ifr = this.game.frame, c = this.camera;
    c._px = c.x; c._py = c.y; c._pz = c.zoom;
    const L = this._lerpLists || (this._lerpLists = [this.players, this.allies, this.enemies, this.projectiles, this.pickups, this.effects]);
    for (let li = 0; li < L.length; li++) { const l = L[li]; for (let i = 0; i < l.length; i++) { const e = l[i]; e._px = e.x; e._py = e.y; e._pf = f; } }
  }
  /** Move everything to its interpolated position for this render (k = 0 previous update .. 1 latest). */
  _lerpIn(k) {
    const c = this.camera, f = this._ifr, D = this._lerped || (this._lerped = []);
    D.length = 0;
    c._cx = c.x; c._cy = c.y; c._cz = c.zoom;
    if (c._px != null && Math.abs(c.x - c._px) < 200 && Math.abs(c.y - c._py) < 200) { c.x = c._px + (c.x - c._px) * k; c.y = c._py + (c.y - c._py) * k; c.zoom = c._pz + (c.zoom - c._pz) * k; }
    const L = this._lerpLists;
    for (let li = 0; li < L.length; li++) {
      const l = L[li];
      for (let i = 0; i < l.length; i++) {
        const e = l[i];
        if (e._pf !== f) continue;
        const dx = e.x - e._px, dy = e.y - e._py;
        if (!(dx || dy) || dx > 160 || dx < -160 || dy > 160 || dy < -160) continue;   // still, or teleported
        e._cx = e.x; e._cy = e.y; e.x = e._px + dx * k; e.y = e._py + dy * k;
        D.push(e);
      }
    }
  }
  _lerpOut() {
    const c = this.camera, D = this._lerped;
    c.x = c._cx; c.y = c._cy; c.zoom = c._cz;
    for (let i = 0; i < D.length; i++) { const e = D[i]; e.x = e._cx; e.y = e._cy; }
    D.length = 0;
  }
  _render(ctx) {
    const cam = this.camera;
    const low = !!(ctx.isGL && ctx.lowK && ctx.beginLow && ctx.beginLow(ctx.lowK));   // phones: the fight at low resolution (gl2d beginLow); bars and numbers below at full size
    cam.apply(ctx);
    this.particles.view = cam.viewRect(90);   // particles outside the view are skipped
    this._renderBackground(ctx);
    // ground layer
    // PixiJS (ctx.isPixi, core/pixi_ctx.js stage B): each thing draws into ITS OWN retained container (pc.enter / leave), by layer
    const pc = ctx.isPixi ? ctx : null;
    for (const p of this.props) if (p.layer === 'ground') { if (pc) pc.enter(p, 0); p.render(ctx, this); if (pc) pc.leave(); }
    const groundLists = [this.altars, this.effects, this.players, this.allies, this.enemies, this.pickups];
    for (const l of groundLists) for (const e of l) if (e.renderGround) { if (pc) pc.enter(e, 1); e.renderGround(ctx, this); if (pc) pc.leave(); }
    this.fx.renderGround(ctx);
    // sorted actors
    const S = this._sorted;
    S.length = 0;
    const view = cam.viewRect(260);
    const vx0 = view.x, vx1 = view.x + view.w, vy0 = view.y, vy1 = view.y + view.h + 400;
    for (const p of this.props) if (p.layer !== 'ground' && p.x > vx0 && p.x < vx1 && p.y > vy0 && p.y < vy1) S.push(p);
    for (const e of this.altars) S.push(e);
    for (const e of this.pickups) S.push(e);
    for (let i = 0; i < this.enemies.length; i++) { const e = this.enemies[i]; if (e.x > vx0 && e.x < vx1 && e.y > vy0 && e.y < vy1) S.push(e); }
    for (const e of this.players) S.push(e);
    for (const e of this.allies) if (!e.dead) S.push(e);
    for (const e of this.effects) if (e.render && !e.topLayer) S.push(e);
    // insertion sort (mostly sorted frame to frame)
    for (let i = 1; i < S.length; i++) {
      const e = S[i], y = e.y + (e.sortBias || 0);
      let j = i - 1;
      while (j >= 0 && S[j].y + (S[j].sortBias || 0) > y) { S[j + 1] = S[j]; j--; }
      S[j + 1] = e;
    }
    if (pc) for (const e of S) { pc.enter(e, 0); e.render(ctx, this); pc.leave(); }
    else for (const e of S) e.render(ctx, this);
    this.particles.renderUnder(ctx);
    if (this.game && this.game.debug && this.game.debug.hitboxes) this._renderHitboxes(ctx);
    cam.reset(ctx);

    // lighting
    const L = this.lighting;
    const dn = this.daynight;
    if (this.flatLight) L.begin(0, '#000000');   // MARCH battles (user 2026-10-29 "ให้มันสว่างปกติ ไม่ต้องมีระบบกลางวันกลางคืน"): plain full light, no grade
    else if (dn && dn.enabled) {
      // bosses may still write world.ambient (Colossus deepens / lifts the eclipse): scale the tint with it
      const base = this.arena.ambient || 0.8;
      L.beginGrade(dn.grade, (Math.abs(this.ambient - base) < 1e-3 ? 1 : clamp(this.ambient / base, 0.3, 1.3)) * (this.gradeMul || 1));   // gradeMul: MARCH nights are darker
    } else L.begin(this.ambient, this.ambientColor);
    for (const a of this.altars) if (a.addLights) a.addLights(L, this);
    for (const p of this.props) if (p.addLights) p.addLights(L, this);
    for (const p of this.allies) if (!p.dead) p.addLights(L, this);
    for (const p of this.players) {
      if (p.addLights) p.addLights(L, this);
      else if (!p.dead) L.add(p.x, p.y - 50, 180, { color: '#fff0d0', intensity: 0.6, glow: 0.25 });
    }
    for (const e of this.enemies) if (e.addLights && !e.dead) e.addLights(L, this);
    for (const p of this.projectiles) if (p.addLights && !p.dead) p.addLights(L, this);
    for (const p of this.pickups) if (p.addLights) p.addLights(L, this);
    for (const e of this.effects) if (e.addLights && !e.dead) e.addLights(L, this);
    const al = this.arena.lights;
    if (al) for (const l of al) L.add(l.x, l.y, l.r, { color: l.color, intensity: l.intensity, flicker: l.flicker || 0, glow: l.fire ? 0.7 : 0.45, soft: 0.65 });
    for (const s of this.lightSources) if (s.visual !== false) L.add(s.x, s.y, s.r, { color: s.color || '#ffe6a0', intensity: s.intensity || 0.9, glow: 0.4 });
    this.fx.addLights(L);
    L.render(ctx, cam);
    if (this.wx) this.wx.render(ctx);   // weather layer (screen space): above the lit world, below effects / text

    // glow layer
    cam.apply(ctx);
    for (const p of this.props) if (p.renderGlow) { if (pc) pc.enter(p, 2); p.renderGlow(ctx, this); if (pc) pc.leave(); }
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * Q.fxA;   // effects opacity: glows, slashes, rings, beams above the lighting
    const TL = this._topLists || (this._topLists = [this.altars, this.effects, this.players, this.allies, this.enemies]);
    for (let li = 0; li < TL.length; li++) { const l = TL[li]; for (let i = 0; i < l.length; i++) { const e = l[i]; if (e.renderTop && !e.dead) { if (pc) pc.enter(e, 3); e.renderTop(ctx, this); if (pc) pc.leave(); } } }
    for (let i = 0; i < this.effects.length; i++) { const e = this.effects[i]; if (e.topLayer && e.render && !e.dead) { if (pc) pc.enter(e, 0); e.render(ctx, this); if (pc) pc.leave(); } }
    ctx.globalAlpha = a0;
    for (const p of this.projectiles) if (!p.dead) { if (pc) pc.enter(p, 0); p.render(ctx, this); if (pc) pc.leave(); }
    this.particles.renderOver(ctx);
    ctx.globalAlpha = a0 * Q.fxA;
    this.fx.renderTop(ctx);
    ctx.globalAlpha = a0;
    this._renderFront(ctx);   // BATTLE TEST 3-layer: the blurred front layer over the fight
    if (low) ctx.endLow();
    // overhead UI (unlit)
    const over = (e) => { if (pc) pc.enter(e, 4); e.renderOverhead(ctx, this); if (pc) pc.leave(); };
    for (const a of this.altars) if (a.renderOverhead) over(a);
    for (const e of this.enemies) if (!e.dead && e.renderOverhead) over(e);
    for (const p of this.players) if (p.renderOverhead) over(p);
    for (const p of this.allies) if (!p.dead) over(p);
    // effects with overhead UI (the treasure Chest's "E OPEN" prompt + progress ring; base Entity = no-op). Was missing:
    // the chest gave no prompt / no fill feedback, so a solo player never saw how to open it (2026-10-21)
    for (let i = 0; i < this.effects.length; i++) { const e = this.effects[i]; if (!e.dead && e.renderOverhead !== Entity.prototype.renderOverhead && e.renderOverhead) e.renderOverhead(ctx, this); }
    if (Q.bubbles) renderEmotes(ctx, this);   // V5.1 emote bubbles (Options > Graphics > Speech & emote bubbles)
    this.fx.renderText(ctx);
    cam.reset(ctx);
    vignette(ctx, dn && dn.enabled ? 0.18 + 0.2 * Math.min(1, dn.grade.strength * 2) : 0.45);
    ctx.globalAlpha = a0 * Q.fxA;   // screen flashes
    this.fx.renderScreen(ctx);
    ctx.globalAlpha = a0;
    if (this.letterbox > 0.01) {
      const h = 110 * this.letterbox;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h);
    }
  }

  _renderBackground(ctx) {
    const a = this.arena, v = a.view;
    const cv = this.camera.viewRect(4);
    const L = a.layers, backY = L && L.back ? L.backY || 0 : 0, backH = (a.total || cv).h;
    // (2026-11-10: drawing only the "visible rows" of the backdrop layers showed BLACK SEAMS on a tablet - the row test, made on a small
    //  copy of each painting, missed thin see-through gaps. The layers are drawn whole again; the tablet's GPU was never the limit.)
    if (!ctx.divert) { ctx.fillStyle = '#07050c'; ctx.fillRect(cv.x, cv.y, cv.w, cv.h); }   // PixiJS mode: its own canvas is the black under it
    if (L && L.back) this._drawParallax(ctx, L.back, L.backK, backY, backH, cv);   // BATTLE TEST 3-layer: the far back
    if (a.strip) {   // MARCH (game/march.js): one long painting in panels, left to right
      for (const p of a.strip) {
        const im = assets.img(p.id);
        if (!im || !im.width) continue;
        const x0 = Math.max(cv.x, p.x), x1 = Math.min(cv.x + cv.w, p.x + p.w), y0 = Math.max(cv.y, 0), y1 = Math.min(cv.y + cv.h, p.h);
        if (x1 <= x0 || y1 <= y0) continue;
        const kx = im.width / p.w, ky = im.height / p.h;
        // each panel reaches 2 px over the next one (user 2026-11-10 tablet photo: a thin dark line at a panel join once the fight was
        // drawn at low resolution - the join fell between pixels); the next panel is drawn on top, so nothing shows twice
        const ov = x1 >= p.x + p.w - 0.01 ? 2 : 0;
        ctx.drawImage(im, (x0 - p.x) * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0 + ov, y1 - y0);
      }
      if (a.layers && a.layers.ambient) this._renderAmbient(ctx, a.layers.ambient, cv, a.strip[0].h || 1080, false);
      return;
    }
    const img = assets.img(a.bgId || 'bg/arena_forest_1');
    if (!img || !img.width) return;
    const x0 = Math.max(cv.x, v.x), y0 = Math.max(cv.y, v.y);
    const x1 = Math.min(cv.x + cv.w, v.x + v.w), y1 = Math.min(cv.y + cv.h, v.y + v.h);
    if (x1 <= x0 || y1 <= y0) return;
    const kx = img.width / v.w, ky = img.height / v.h;
    const fx = ctx.isGL && ctx.drawImageFX ? mapFxFor(this) : null;   // WebGL map shader: heat haze / water shimmer
    if (fx) ctx.drawImageFX(img, (x0 - v.x) * kx, (y0 - v.y) * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0, fx);
    else ctx.drawImage(img, (x0 - v.x) * kx, (y0 - v.y) * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0, y0, x1 - x0, y1 - y0);
  }

  /** BATTLE TEST 3-layer scenes (game/march.js BT_LAYERS): one picture tiled left-right, h world px high from y, moving k times the
   *  camera's speed (k < 1 = far, slower; k > 1 = close, faster). */
  _drawParallax(ctx, id, k, y, h, cv, alpha = 1, tile = false) {   // tile: plain repeats (a front made of separate clumps, nothing to mirror)
    const im = assets.img(id);
    if (!im || !im.width) return;
    const w = im.width * h / im.height, off = this.camera.x * (1 - k);
    // every other copy MIRRORED (user 2026-10-28: "ภาพหลังให้ไม่มีรอยต่อ"): a picture always meets its own mirror image, so the joins
    // match pixel for pixel - no seam whatever the painting
    const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * alpha;
    for (let n = Math.floor((cv.x - off) / w), x = n * w + off; x < cv.x + cv.w; x += w, n++) {
      if ((n & 1) && !tile) { ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, w + 1, h); ctx.restore(); }
      else ctx.drawImage(im, x, y, w + 1, h);
    }
    ctx.globalAlpha = a0;
  }

  /** BATTLE TEST 3-layer: the blurred close-up rocks / bushes along the bottom of the view, over the fighters. */
  _renderFront(ctx) {
    const ly = this.arena.layers;
    if (!ly || !ly.front) return;
    const cv = this.camera.viewRect(0), h = (ly.frontH || 380) / Math.max(0.5, this.camera.zoom) * 1.15;
    this._drawParallax(ctx, ly.front, ly.frontK || 1.4, cv.y + cv.h - h, h, cv, ly.frontA == null ? 1 : ly.frontA, !!ly.frontTile);   // frontA: see-through
    if (ly.ambient) this._renderAmbient(ctx, ly.ambient, this.camera.viewRect(4), (this.arena.strip && this.arena.strip[0].h) || 1080, true);
  }

  /** Scene AMBIENT VFX (game/march.js BT_AMBIENT): each scene picks its OWN kinds (user 2026-10-29: "ทำไมใส่ vfx ทุกฉากเหมือนกันหมด ไม่มีสไตล์
   *  ... ต้องเลือกด้วยว่าอันไหนควรจะสีอะไร"). am.fx = [{ t: kind, n, c: [colours], front }] - front: drawn over the fighters, else behind.
   *  Kinds: snow (flakes falling + swaying), petals (pink petals tumbling on the wind), leaves (autumn leaves spinning down), embers (sparks
   *  shooting up, flickering), dust (slow warm motes floating in the light), beams (light shafts from above, breathing), twinkle (star
   *  glints blinking in place along the middle strip), wisps (spirit orbs rising in waves with a trail), fireflies (wandering blinking
   *  lights), sand (wind-blown sand streaks), pulse (big glows breathing along the strip). Seeds are fixed per index - nothing pops. */
  _renderAmbient(ctx, am, cv, H, front) {
    const T = this.time || 0, hz = H * 0.34 + 40;   // the middle strip's foot line (compose_props.py: ground from 0.34 + 40)
    const fr = (i, s) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v); };
    const wrap = (v, w) => ((v % w) + w) % w;
    for (const F of am.fx || []) {
      if (!!F.front !== front) continue;
      const n = F.n || 30, C = F.c || ['#ffffff'], col = (i) => C[i % C.length];
      ctx.save();
      if (F.t === 'snow' || F.t === 'petals' || F.t === 'leaves') {   // falling over the whole view (screen-space wrap)
        const fall = F.t === 'snow' ? 55 : F.t === 'petals' ? 45 : 70, wind = F.t === 'snow' ? 12 : F.t === 'petals' ? 40 : 25;
        for (let i = 0; i < n; i++) {
          const sp = fall * (0.6 + fr(i, 1) * 0.8), y = cv.y + wrap(fr(i, 2) * cv.h + T * sp, cv.h + 60) - 30;
          const x = cv.x + wrap(fr(i, 3) * cv.w + T * wind * (0.5 + fr(i, 4)) + Math.sin(T * (0.8 + fr(i, 5)) + i) * 30, cv.w + 60) - 30;
          const s = (F.t === 'snow' ? 3 : 7) * (0.6 + fr(i, 6) * 0.9) * (front ? 1.5 : 1), a = front ? 0.85 : 0.7;
          // (2026-11-07 phone perf) one baked flake / petal / leaf per colour (ambSprite) instead of a new curved path per piece per frame
          const sp0 = ambSprite(F.t, col(i));
          if (F.t === 'snow') {
            ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, s * 3, col(i), 0.35 * a);
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
            if (sp0) ctx.drawImage(sp0, x - s, y - s, s * 2, s * 2); else { ctx.fillStyle = col(i); ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill(); }
          } else {
            const rot = T * (1.5 + fr(i, 7) * 2) + i, flip = Math.cos(T * (2 + fr(i, 8) * 2) + i);   // tumbling: the petal / leaf flips edge-on
            ctx.globalAlpha = a; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, Math.max(0.15, Math.abs(flip)));
            const hh = F.t === 'petals' ? s * 0.6 : s * 0.4;
            if (sp0) ctx.drawImage(sp0, -s, -hh, s * 2, hh * 2);
            else { ctx.fillStyle = col(i); ctx.beginPath(); if (F.t === 'petals') ctx.ellipse(0, 0, s, s * 0.6, 0, 0, Math.PI * 2); else { ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.8, s, 0); ctx.quadraticCurveTo(0, s * 0.8, -s, 0); } ctx.fill(); }
            ctx.restore();
          }
        }
      } else if (F.t === 'embers') {   // sparks shooting up from the ground band, zig-zagging, flickering
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n; i++) {
          const q = wrap(T * (0.25 + fr(i, 1) * 0.35) + fr(i, 2), 1), x = cv.x + wrap(fr(i, 3) * cv.w + Math.sin(T * 4 + i) * 10 + q * 40, cv.w);
          const y = cv.y + cv.h * (0.95 - q), a = (1 - q) * (0.6 + 0.4 * Math.sin(T * 14 + i * 3));
          glow(ctx, x, y, 9, col(i), 0.8 * a); glow(ctx, x, y, 2.5, '#fff4c0', a);
          ctx.strokeStyle = col(i); ctx.globalAlpha = 0.35 * Math.max(0, a); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 22); ctx.stroke();
        }
      } else if (F.t === 'dust') {   // slow warm motes floating in the light
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n; i++) {
          const x = cv.x + wrap(fr(i, 1) * cv.w + T * (6 + fr(i, 2) * 8), cv.w), y = cv.y + cv.h * (0.1 + fr(i, 3) * 0.6) + Math.sin(T * 0.6 + i) * 20;
          const a = 0.35 + 0.35 * Math.sin(T * (0.8 + fr(i, 4)) + i * 2);
          glow(ctx, x, y, 6 + fr(i, 5) * 6, col(i), 0.55 * a); glow(ctx, x, y, 1.6, '#ffffff', 0.8 * a);
        }
      } else if (F.t === 'beams') {   // slanted light shafts from above, slowly breathing
        ctx.globalCompositeOperation = 'lighter';
        const every = F.every || 520;
        for (let x = Math.floor(cv.x / every) * every; x < cv.x + cv.w + every; x += every) {
          const i = Math.round(x / every), k = 0.5 + 0.5 * Math.sin(T * 0.35 + i * 1.7), w = 90 + fr(i, 1) * 90, X = x + fr(i, 2) * 200;
          const g = ctx.createLinearGradient(0, cv.y, 0, cv.y + hz + 60); g.addColorStop(0, rgba(col(i), 0.22 * k)); g.addColorStop(1, rgba(col(i), 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X, cv.y); ctx.lineTo(X + w, cv.y); ctx.lineTo(X + w + 160, cv.y + hz + 60); ctx.lineTo(X + 160 - w * 0.2, cv.y + hz + 60); ctx.fill();
        }
      } else if (F.t === 'twinkle' || F.t === 'wisps' || F.t === 'fireflies') {   // anchored along the middle strip (world space)
        ctx.globalCompositeOperation = 'lighter';
        const span = 2000;
        for (let base = Math.floor(cv.x / span) * span; base < cv.x + cv.w + span; base += span) for (let i = 0; i < n; i++) {
          const xb = base + fr(i, 1) * span;
          if (xb < cv.x - 80 || xb > cv.x + cv.w + 80) continue;
          if (F.t === 'twinkle') {   // star glints blinking in place (crystals, ice, gold)
            const y = hz - 20 - fr(i, 2) * 220, a = Math.pow(Math.max(0, Math.sin(T * (1.2 + fr(i, 3) * 1.5) + i * 2.3)), 6), s = 10 + fr(i, 4) * 14;
            if (a < 0.02) continue;
            glow(ctx, xb, y, s * 1.6, col(i), 0.7 * a);
            ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = a; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(xb - s, y); ctx.lineTo(xb + s, y); ctx.moveTo(xb, y - s); ctx.lineTo(xb, y + s); ctx.stroke();
          } else if (F.t === 'wisps') {   // spirit orbs rising in slow waves with a fading trail
            const q = wrap(T * (0.06 + fr(i, 2) * 0.06) + fr(i, 3), 1), a = Math.sin(q * Math.PI);
            for (let k = 0; k < 5; k++) {
              const qq = q - k * 0.012, y = hz + 30 - qq * (hz + 80), x = xb + Math.sin(qq * 14 + i) * 26;
              glow(ctx, x, y, (9 - k * 1.4) * (1 + fr(i, 4)), col(i), 0.6 * a * (1 - k / 5));
            }
          } else {   // fireflies: wandering near the strip and the ground, blinking on and off
            const x = xb + Math.sin(T * (0.3 + fr(i, 2) * 0.4) + i) * 60 + Math.sin(T * 1.3 + i * 2) * 12;
            const y = hz - 160 + fr(i, 3) * 320 + Math.cos(T * (0.25 + fr(i, 4) * 0.4) + i) * 40, a = Math.max(0, Math.sin(T * (0.9 + fr(i, 5)) + i * 1.9)) ** 2;
            glow(ctx, x, y, 14, col(i), 0.7 * a); glow(ctx, x, y, 3, '#ffffe0', a);
          }
        }
      } else if (F.t === 'sand') {   // wind-blown sand streaks racing low across the ground
        const SP = Q.fxStep > 1 ? 3 : 6, SI = Q.fxStep > 2 ? 2 : 1;   // big fights / low graphics: fewer streaks, 3 pieces each
        for (let i = 0; i < n; i += SI) {
          const x = cv.x + wrap(fr(i, 1) * cv.w + T * (380 + fr(i, 2) * 260), cv.w + 300) - 150, y = cv.y + cv.h * (0.45 + fr(i, 3) * 0.5);
          const a = 0.18 + 0.15 * Math.sin(T * 2 + i), L = 60 + fr(i, 4) * 120;
          // the same fading curve as 6 plain pieces getting brighter (2026-11-10: a gradient line per streak was 2 GPU passes + a new gradient each, ~37 batch breaks a frame on sand maps)
          ctx.lineWidth = 2 + fr(i, 5) * 2;
          let qx = x - L, qy = y + 4;
          for (let k = 1; k <= SP; k++) { const t = k / SP, u = 1 - t, nx = u * u * (x - L) + 2 * u * t * (x - L / 2) + t * t * x, ny = u * u * (y + 4) + 2 * u * t * (y - 3) + t * t * y; ctx.strokeStyle = rgba(col(i), a * (k - 0.5) / SP); ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(nx, ny); ctx.stroke(); qx = nx; qy = ny; }
        }
      } else if (F.t === 'pulse') {   // big soft glows breathing along the strip (glowing runes / crystals / lava come alive)
        ctx.globalCompositeOperation = 'lighter';
        const every = F.every || 280;
        for (let x = Math.floor(cv.x / every) * every; x < cv.x + cv.w + every; x += every) {
          const i = Math.round(x / every), k = 0.5 + 0.5 * Math.sin(T * (0.9 + fr(i, 1) * 0.8) + i * 2.1), y = hz - 90 - fr(i, 2) * 90, X = x + fr(i, 3) * 120;
          glow(ctx, X, y, 160 + 80 * k, col(0), 0.3 + 0.35 * k); glow(ctx, X, y, 55 + 25 * k, col(1), 0.45 * k);
        }
      }
      ctx.restore();
    }
  }

  _renderHitboxes(ctx) {
    ctx.save();
    ctx.lineWidth = 2;
    const b = this.arena.bounds;
    ctx.strokeStyle = 'rgba(0,255,255,0.7)'; ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = 'rgba(255,128,0,0.7)';
    for (const o of this.arena.obstacles) { ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.stroke(); }
    for (const l of [this.players, this.enemies, this.projectiles, this.pickups]) {
      for (const e of l) {
        ctx.strokeStyle = e.team === 'player' ? 'rgba(80,255,80,0.8)' : 'rgba(255,60,60,0.8)';
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r || 4, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255,255,0,0.8)';
    for (const s of this.arena.spawnPoints) ctx.fillRect(s.x - 5, s.y - 5, 10, 10);
    ctx.restore();
  }

  // ------------------------------------------------------------------ helpers
  hitstop(sec) { if (Q.hitstop && !NO_SHAKE) this.hitstopT = Math.max(this.hitstopT, Math.min(0.12, sec)); }   // Options: Hit-stop; off with NO_SHAKE (the freeze frames read as stutter too)
  shake(amount, dur = 0.25) { this.camera.shake(amount, dur); }
  damage(target, amount, opts) { return dealDamage(this, target, amount, opts); }
  heal(target, amount, source) { return heal(this, target, amount, source); }

  alivePlayers() { return this.players.filter((p) => !p.downed && !p.dead); }
  /** Enemies alive in the world + still emerging from portals. */
  enemyCount() {
    let n = this.pending.length;
    for (const e of this.enemies) if (!e.dead && !e._killed && !e.ignoreCount) n++;
    return n;
  }
  nearestEnemy(x, y, maxDist = Infinity, filterFn = null) {
    let best = null, bd = maxDist * maxDist;
    for (const e of this.enemies) {
      if (e.dead || e._killed || e.untargetable) continue;
      if (filterFn && !filterFn(e)) continue;
      const dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  enemiesInRadius(x, y, r) {
    const out = [];
    for (const e of this.enemies) {
      if (e.dead || e._killed) continue;
      const dx = e.x - x, dy = e.y - y, rr = r + (e.r || 0);
      if (dx * dx + dy * dy <= rr * rr) out.push(e);
    }
    return out;
  }
  playersInRadius(x, y, r, includeDowned = false) {
    const out = [];
    for (const p of this.players) {
      if (p.dead || (!includeDowned && p.downed)) continue;
      const dx = p.x - x, dy = p.y - y;
      if (dx * dx + dy * dy <= r * r) out.push(p);
    }
    return out;
  }
  nearestPlayer(x, y, aliveOnly = true) {
    let best = null, bd = Infinity;
    for (const p of this.players) {
      if (p.dead || (aliveOnly && p.downed)) continue;
      const dx = p.x - x, dy = p.y - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  /** 0..1 — 1 inside a light source (Sanctuary, burning ground, campfire; soft edge), else 0. V2.1: flags give no light. */
  lightAt(x, y) {
    let best = 0;
    for (const s of this.lightSources) {
      const v = soft(x - s.x, y - s.y, s.r);
      if (v > best) { best = v; if (best >= 1) return 1; }
    }
    return best;
  }
  /** V2.1 flag-zone buffs of a hero: {green, blue, red, yellow, any} (flag_zone.js). */
  zoneBuffs(p) { return (p && p.zone) || zoneBuffsAt(this, p ? p.x : 0, p ? p.y : 0); }
  isInLight(x, y) { return this.lightAt(x, y) > SANITY.lightThreshold; }
  /** Add a sanity light source {x,y,r,life?,color?,visual?}; returns it (set .life = 0 or remove to end). */
  addLightSource(src) { this.lightSources.push(src); return src; }
  removeLightSource(src) { const i = this.lightSources.indexOf(src); if (i >= 0) this.lightSources.splice(i, 1); }

  /**
   * Spawn an enemy (createEnemy from enemy.js). opts {elite, boss, wave, portal=true, delay=0.6, ...}
   * With a portal the enemy object is returned immediately but only joins world.enemies when it emerges.
   */
  spawnEnemy(id, x, y, opts = {}) {
    const e = createEnemy(this, id, x, y, opts);
    if (!e) return null;
    if (e.frames && e.frames[0]) assets.fightArt(e.frames[0]);   // ART BY SCENE: a family not seen yet comes first
    if (opts.wave != null) e.wave = opts.wave;
    if (opts.portal === false) { this.add(e); return e; }
    const delay = opts.delay != null ? opts.delay : 0.6;
    this.fx.portal(x, y, delay + 0.25, { size: e.boss ? 2.2 : e.elite ? 1.5 : 1 });
    this.pending.push({ enemy: e, t: delay });
    if (this.game) this.game.audio.sfx('portal', { vol: 0.5, pan: this.game.audio.panFor(x, this.camera.x) });
    return e;
  }
  spawnProjectile(opts) { return this.add(new Projectile(opts)); }
  /** Random spawn point at least `minDist` from every hero. */
  spawnPoint(minDist = 300) {
    const pts = this.arena.spawnPoints;
    const ok = pts.filter((s) => this.players.every((p) => p.downed || Math.hypot(p.x - s.x, p.y - s.y) >= minDist));
    const pool = ok.length ? ok : pts;
    if (pool.length) return rng.pick(pool);
    const b = this.arena.bounds;
    return { x: b.x + rng.range(0.1, 0.9) * b.w, y: b.y + rng.range(0.1, 0.9) * b.h };
  }
  /**
   * Anti-softlock: when only a few monsters are left and one keeps hanging far from every hero (stuck on painted
   * scenery, kiting into a corner), it loses patience and steps out of a portal near the party.
   */
  _stragglers(dt) {
    if (this.over || this.enemies.length > 6) return;
    const alive = this.players.filter((p) => !p.downed && !p.dead);
    if (!alive.length) return;
    let left = 0;
    for (const e of this.enemies) if (!e.dead && !e._killed && !e.ignoreCount) left++;
    if (left > 3) return;
    for (const e of this.enemies) {
      if (e.dead || e._killed || e.boss || e.ignoreCount || (e.def && e.def.static) || e.state === 'spawn') continue;
      let near = Infinity;
      for (const p of alive) near = Math.min(near, Math.hypot(p.x - e.x, p.y - e.y));
      e._strayT = near > 560 ? (e._strayT || 0) + dt : 0;
      if (e._strayT < 9) continue;
      e._strayT = 0;
      const p = rng.pick(alive), b = this.arena.bounds;
      let best = null;
      for (let k = 0; k < 10 && !best; k++) {
        const a = rng.range(0, Math.PI * 2), d = rng.range(330, 470);
        const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d * 0.75;
        if (x < b.x + 60 || x > b.x + b.w - 60 || y < b.y + 50 || y > b.y + b.h - 50) continue;
        if (this.arena.obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + (e.r || 20) + 10)) continue;
        best = { x, y };
      }
      if (!best) continue;
      if (this.fx.portal) { this.fx.portal(e.x, e.y, 0.6); this.fx.portal(best.x, best.y, 0.8); }
      e.x = best.x; e.y = best.y; e.vx = 0; e.vy = 0;
      this.clampToArena(e);
    }
  }
  /** Debug: kill every enemy. */
  killAll() { for (const e of this.enemies.slice()) if (!e.dead && !e._killed) kill(this, e, null); this.pending.length = 0; }
  /** Debug: win the room now. */
  winNow() { if (this.objective) this.objective.complete = true; this.finish('win'); }
}

function soft(dx, dy, R) {
  const d2 = dx * dx + dy * dy;
  if (d2 >= R * R) return 0;
  const inner = R * 0.82;
  if (d2 <= inner * inner) return 1;
  return (R - Math.sqrt(d2)) / (R - inner);
}
