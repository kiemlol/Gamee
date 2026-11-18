// STORY MODE rooms (docs/design/story_territory_worldboss.md §2.3, §3.4): the stage objective, the companion ally and the
// room.js hooks. A stage room is a normal room (scenes/room.js) whose run carries run.story = {ch, stage, lead,
// companion}; room.js calls storyRoomSetup(world, node) after the World is built and storyRoomEnd(game, world) instead of
// run.afterRoom(); pause.js "Abandon" calls storyAbandon(game).
//   StoryObjective   one class, one tick per stage type: battle | gauntlet | elite | boss (scripted waves / boss),
//                    defend (5 fruit baskets + Fruit Snatchers), escort (fruit cart), repair (4 fence posts, hold
//                    Interact), survive (boar stampede timer), chase (the Bell Thief runs 3 checkpoints), ambush (break
//                    the bamboo cage that holds the companion). metrics() feeds the 3-star rating (game/story_mode.js).
//   CompanionAlly    Sergeant Odo / Nell: a CPU hero that never takes a party slot (world.allies, like a summon) with
//                    the base kit's basic attack + two scripted skills (Shield Wall / Taunt Shout, Pebble Volley /
//                    Banana Decoy); a fallen companion is back after STORY_RULES.companionRevive s.
// Monsters: game/story_monsters.js. Waves are written for 3 heroes; party size scales the counts (partyCountMul).
// Chapters 2-3 (docs/design/story_ch2_ch3.md, data/story_ch2.js header): survive rain (snow / masonry, rainHits) + optional
//   charger, defend crates (prop / snatcher), repair lanterns / wall braces (prop), chase thief / loot, ambush with several
//   cages (cages, cageId, caged 'monkeys' | 'companion'), escort where the companion carries a baby monkey (carrier), gauntlet
//   elites, boss arenas (game/story_arena_ch23.js: Moon Pool / camp standing stones + ballista) and the chapter-2 INJURY beat
//   (Frostmane's Avalanche Leap -> onBossLeap / onBossLand: the companion pushes the lead hero out and is hurt until the end).
import { W, H } from '../core/engine.js';
import { rng, clamp, fmtTime } from '../core/math.js';
import { drawSprite, drawShadow, glow, text, ring, keyPrompt } from '../core/render.js';
import { assets } from '../core/assets.js';
import { input } from '../core/input.js';
import { tr } from '../core/i18n.js';
import { HEROES } from '../data/heroes.js';
import { EYE_K } from '../data/eyes.js';
import { partyCountMul, MAX_PARTY } from '../data/config.js';
import { CHAPTERS, COMPANIONS, STORY_RULES, stageGoal } from '../data/story_mode.js';
import { Objective } from './objectives.js';
import { Entity, spawnEffect } from './entity.js';
import { lobShot } from './enemy_v2_fx.js';
import { Spawner } from './spawner.js';
import { clampPoint, isFree } from './arena.js';
import { SpiritAlly } from './spirit.js';
import { Player } from './player.js';
import { classBuild } from './stats.js';
import { registerStoryMonsters } from './story_monsters.js';
import { activeProfile, heroData } from './profile.js';
import { stageEnd, abandonStage, stageOf } from './story_mode.js';

// chapter 2-3 helpers (monster / arena module written alongside; loaded lazily so the room never depends on it at parse time)
let CH23 = null;
import('./story_arena_ch23.js').then((m) => { CH23 = m; }).catch(() => { CH23 = null; });

const TAU = Math.PI * 2;
const standing = (p) => p && !p.dead && !p.downed && !p.out;
const alive = (e) => e && !e.dead && !e._killed;
const BOARS = new Set(['wild_boar', 'boar_rider', 'tusker_boar']);
const SMALL = (e) => e && !e.boss && !e.elite && (e.def.height || 100) <= 110 && e.def.ai !== 'cage';
const SNATCH = (e) => e && e.def && e.def.ai === 'snatcher';

// ================================================================== props (fruit basket, cart, fence post, decoy)
class StoryProp extends Entity {
  constructor(o) { super({ kind: 'effect', x: o.x, y: o.y, r: o.r || 34, height: o.h || 100 }); this.solid = false; Object.assign(this, o); this.t = Math.random() * 3; }
  update(dt) { this.age += dt; this.t += dt; if (this.hitT > 0) this.hitT -= dt; }
  art(ctx, world, id, h, fallback) {
    drawShadow(ctx, this.x, this.y, h * 0.42, h * 0.12, 0.4);
    const k = this.hitT > 0 ? 1 + Math.sin(this.hitT * 40) * 0.03 : 1;
    if (assets.has(id)) drawSprite(ctx, id, this.x, this.y, { h, sx: k, sy: 2 - k, zoom: world && world.camera ? world.camera.zoom : 1, alpha: this.alpha == null ? 1 : this.alpha });
    else fallback(ctx);
  }
  meter(ctx, frac, color, w = 90) {
    const y = this.y - this.h - 26, x = this.x - w / 2;
    ctx.fillStyle = 'rgba(10,6,10,0.8)'; ctx.fillRect(x - 3, y - 3, w + 6, 14);
    ctx.fillStyle = '#2a1d1a'; ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(frac, 0, 1), 8);
  }
}
class Basket extends StoryProp {
  constructor(x, y, fruit, prop) { super({ x, y, r: 36, h: 92, fruit, max: fruit, prop: prop || 'basket' }); }
  render(ctx, world) {
    if (this.prop === 'crate') {   // chapter 3 supply crate
      this.art(ctx, world, 'props/story_crate', this.h * (0.8 + 0.2 * (this.fruit / this.max)), (c) => {
        c.fillStyle = '#9a6a32'; c.fillRect(this.x - 40, this.y - 70, 80, 66); c.lineWidth = 4; c.strokeStyle = '#3a2210'; c.strokeRect(this.x - 40, this.y - 70, 80, 66);
        c.beginPath(); c.moveTo(this.x - 40, this.y - 70); c.lineTo(this.x + 40, this.y - 4); c.moveTo(this.x + 40, this.y - 70); c.lineTo(this.x - 40, this.y - 4); c.stroke();
      });
      if (this.fruit <= 0) text(ctx, tr('EMPTY'), this.x, this.y - 70, { size: 22, color: '#ffb0a0', sw: 4 });
      return;
    }
    this.art(ctx, world, 'props/story_basket', this.h * (0.75 + 0.25 * (this.fruit / this.max)), (c) => {
      c.fillStyle = '#9a6a32'; c.beginPath(); c.ellipse(this.x, this.y - 22, 38, 26, 0, 0, TAU); c.fill();
      c.lineWidth = 4; c.strokeStyle = '#3a2210'; c.stroke();
      for (let i = 0; i < Math.ceil(this.fruit / 2); i++) { c.fillStyle = i % 3 ? '#e03a2a' : '#ffc531'; c.beginPath(); c.arc(this.x - 22 + (i % 5) * 11, this.y - 44 - Math.floor(i / 5) * 9, 8, 0, TAU); c.fill(); }
    });
    if (this.fruit <= 0) { ctx.globalAlpha *= 0.6; text(ctx, tr('EMPTY'), this.x, this.y - 70, { size: 22, color: '#ffb0a0', sw: 4 }); ctx.globalAlpha = 1; }
  }
  renderTop(ctx) { this.meter(ctx, this.fruit / this.max, this.fruit > this.max * 0.4 ? '#ffc531' : '#ff6a4a', 70); }
}
class Cart extends StoryProp {
  constructor(x, y) { super({ x, y, r: 48, h: 120, hp: 100, maxHp: 100 }); this.solid = false; }
  render(ctx, world) {
    this.art(ctx, world, 'props/story_cart', this.h, (c) => {
      c.fillStyle = '#8a5a2a'; c.fillRect(this.x - 60, this.y - 70, 120, 46); c.lineWidth = 4; c.strokeStyle = '#2a160a'; c.strokeRect(this.x - 60, this.y - 70, 120, 46);
      c.fillStyle = '#5a3a1a'; for (const dx of [-36, 36]) { c.beginPath(); c.arc(this.x + dx, this.y - 18, 18, 0, TAU); c.fill(); c.stroke(); }
      c.fillStyle = '#e03a2a'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(this.x - 40 + i * 16, this.y - 76, 9, 0, TAU); c.fill(); }
    });
  }
  renderTop(ctx) { this.meter(ctx, this.hp / this.maxHp, '#7fe07f', 110); }
}
/** Chapter 2 stage 18: the companion carrying a baby black monkey (escorted like the cart, cannot fight). */
class Carrier extends Cart {
  constructor(x, y, comp) { super(x, y); this.comp = comp; this.r = 34; this.h = 112; this.dir = 1; }
  render(ctx, world) {
    const C = this.comp, id = C.sprite + '_' + (this.moving ? (Math.floor(this.t * 6) % 2 ? 1 : 0) : 0), k = EYE_K[C.sprite] || 1;
    drawShadow(ctx, this.x, this.y, 40, 12, 0.4);
    const bob = this.moving ? Math.abs(Math.sin(this.t * 9)) * 4 : 0, hit = this.hitT > 0 ? 1 + Math.sin(this.hitT * 40) * 0.04 : 1;
    if (assets.has(id)) drawSprite(ctx, id, this.x, this.y - bob, { h: 108 * k, sx: hit, flip: this.dir < 0, zoom: world && world.camera ? world.camera.zoom : 1 });
    else { ctx.fillStyle = C.color; ctx.beginPath(); ctx.arc(this.x, this.y - 50, 30, 0, TAU); ctx.fill(); }
    const bx = this.x + (this.dir < 0 ? -18 : 18), by = this.y - 70 - bob;   // the baby monkey in their arms
    if (assets.has('props/story_baby')) drawSprite(ctx, 'props/story_baby', bx, by + 26, { h: 44, flip: this.dir < 0 });
    else { ctx.fillStyle = '#2a2420'; ctx.beginPath(); ctx.arc(bx, by, 13, 0, TAU); ctx.fill(); ctx.fillStyle = '#c8a080'; ctx.beginPath(); ctx.arc(bx + 3, by + 2, 7, 0, TAU); ctx.fill(); }
  }
  renderTop(ctx) { this.meter(ctx, this.hp / this.maxHp, this.hp > this.maxHp * 0.5 ? '#7fe07f' : '#ff8a6a', 110); text(ctx, this.comp.name.toUpperCase(), this.x, this.y - this.h - 44, { size: 18, color: this.comp.color, sw: 4 }); }
}
class Post extends StoryProp {
  constructor(x, y, prop) { super({ x, y, r: 40, h: 120, prog: 0, fixed: false, prop: prop || 'fence' }); }
  render(ctx, world) {
    if (this.prop === 'lantern') {   // chapter 2: a spore lantern (lit = soft blue glow)
      if (this.fixed) glow(ctx, this.x, this.y - 80, 150, '#7fd8ff', 0.35 + 0.08 * Math.sin(this.t * 3));
      this.art(ctx, world, 'props/story_lantern', this.h, (c) => {
        c.fillStyle = '#5a3a1a'; c.fillRect(this.x - 5, this.y - 110, 10, 110);
        c.fillStyle = this.fixed ? '#bfefff' : '#5a6a78'; c.beginPath(); c.arc(this.x + 20, this.y - 92, 18, 0, TAU); c.fill(); c.lineWidth = 3; c.strokeStyle = '#1a1410'; c.stroke();
      });
      if (this.fixed) glow(ctx, this.x + 6, this.y - 92, 46, '#e8fbff', 0.5);
      return;
    }
    this.art(ctx, world, this.fixed ? 'props/story_fence' : 'props/fence_broken', this.h, (c) => {
      c.fillStyle = this.fixed ? '#b07a3a' : '#6a4a2a'; c.fillRect(this.x - 50, this.y - 80, 14, 80); c.fillRect(this.x + 36, this.y - 80, 14, 80);
      c.fillRect(this.x - 50, this.y - 64, 100, 10); if (this.fixed) c.fillRect(this.x - 50, this.y - 36, 100, 10);
    });
    if (this.fixed && this.t < 1) glow(ctx, this.x, this.y - 50, 90, '#ffe08a', 0.4 * (1 - this.t));
  }
  renderTop(ctx, world) {
    if (this.fixed) return;
    const y = this.y - this.h - 34;
    if (this.prog > 0) { ring(ctx, this.x, y, 24, this.prog, '#ffe08a', 8); return; }
    let best = null, bd = 170 * 170;
    for (const p of world.players) { if (!standing(p) || p.isBot) continue; const d = (p.x - this.x) ** 2 + (p.y - this.y) ** 2; if (d < bd) { bd = d; best = p; } }
    if (!best) { tri(ctx, this.x, y + Math.sin(this.age * 5) * 5); return; }
    const kw = keyPrompt(ctx, input.promptFor(best.dev, 'interact'), this.x - 56, y, { size: 28 }) || 40;
    text(ctx, tr(this.prop === 'lantern' ? 'LIGHT' : this.prop === 'brace' ? 'BRACE' : 'REPAIR'), this.x - 56 + kw / 2 + 10, y + 1, { size: 30, color: '#fff3c4', sw: 6, align: 'left' });
  }
}
/** Stolen-loot marker over a chase thief: helmet | pouch | banner. */
function lootIcon(ctx, kind, x, y) {
  glow(ctx, x, y, 30, '#ffd23f', 0.35);
  ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = '#2a1406';
  if (kind === 'helmet') { ctx.fillStyle = '#9aa0a8'; ctx.beginPath(); ctx.arc(x, y + 6, 14, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillRect(x - 17, y + 4, 34, 5); }
  else if (kind === 'banner') { ctx.fillStyle = '#6a4a26'; ctx.fillRect(x - 12, y - 16, 4, 32); ctx.fillStyle = '#3a8a3a'; ctx.beginPath(); ctx.moveTo(x - 8, y - 16); ctx.lineTo(x + 16, y - 10); ctx.lineTo(x - 8, y - 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + 1, y - 9, 3, 0, TAU); ctx.fill(); }
  else { ctx.fillStyle = '#b07a3a'; ctx.beginPath(); ctx.ellipse(x, y + 2, 13, 11, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + 4, y - 9, 5, 0, TAU); ctx.fill(); }
  ctx.restore();
}
function tri(ctx, x, y) { ctx.beginPath(); ctx.moveTo(x - 12, y - 10); ctx.lineTo(x + 12, y - 10); ctx.lineTo(x, y + 6); ctx.closePath(); ctx.fillStyle = '#ffd23f'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#120a10'; ctx.stroke(); }
/** Nell's banana decoy (procedural). */
class Decoy extends StoryProp {
  constructor(x, y, life) { super({ x, y, r: 20, h: 40, life }); this.kind = 'effect'; }
  update(dt) { super.update(dt); this.life -= dt; if (this.life <= 0) this.dead = true; }
  render(ctx) {
    drawShadow(ctx, this.x, this.y, 22, 7, 0.35);
    ctx.save(); ctx.translate(this.x, this.y - 16 - Math.abs(Math.sin(this.t * 6)) * 4);
    ctx.beginPath(); ctx.arc(0, 0, 18, 0.2, Math.PI - 0.2); ctx.lineWidth = 11; ctx.strokeStyle = '#3a2a06'; ctx.stroke();
    ctx.lineWidth = 7; ctx.strokeStyle = '#ffd23f'; ctx.stroke(); ctx.restore();
  }
}

// ================================================================== companion
/** Sergeant Odo / Nell: a CPU ally (world.allies) with the base kit's basic attack and two scripted skills. */
export class CompanionAlly extends SpiritAlly {
  constructor(world, compId, x, y, level = 1) {
    const C = COMPANIONS[compId] || COMPANIONS.odo;
    super(world, C.base, x, y, { spirit: false, summon: true, build: classBuild(C.base, Math.max(1, level), 'none') });
    this.isCompanion = true; this.compId = C.id; this.comp = C;
    const base = HEROES[C.base];
    const k = EYE_K[C.sprite] || 1;
    const look = Object.assign({}, base, { name: C.name, sprite: assets.has(C.sprite + '_0') ? C.sprite : base.sprite, height: Math.round(108 * k), color: C.color, lightColor: C.color,
      fx: C.id === 'odo' ? { main: '#d8c8a0', core: '#fff8e8', dark: '#6a4a26', alt: '#9ad07a' } : { main: '#c8bca8', core: '#ffffff', dark: '#5a4a3a', alt: '#ff8a6a' },
      projColor: '#a89c8c', voice: { kill: C.id === 'odo' ? 'For Dowbrook!' : 'Sorry, monkey!', low: C.id === 'odo' ? 'I need a moment... and a bandage!' : 'Ow ow ow! Help!' } });   // own lines only (the base kit's voice / banter stay with its hero)
    delete look.pip; delete look.companion;
    this.hero = look;
    this.height = look.height;
    this.tagText = C.name.toUpperCase(); this.auraCol = C.color; this.color = C.color;
    const R = STORY_RULES, CH = world && world.story && CHAPTERS[world.story.ch];
    this._hpMul = CH && CH.companionHp != null ? CH.companionHp : R.companionHp; this._atkMul = CH && CH.companionAtk != null ? CH.companionAtk : R.companionAtk;
    this.recalcStats(); this.hp = this.maxHp; this.hpGhost = this.hp; this._lastHp = this.hp;
    this.sk1 = 3; this.sk2 = 8; this.wallT = 0;
  }
  recalcStats() {
    const hp = this.hp;
    super.recalcStats();
    if (this._atkMul) this.stats.damage *= this._atkMul;
    if (this._hpMul) this.maxHp = Math.max(1, Math.round(this.maxHp * this._hpMul));
    if (hp > 0 && this._hpMul) this.hp = Math.min(hp, this.maxHp);   // keep the current HP (the base class rescales it)
  }
  update(dt, world) {
    this.skillCd = 99; this.energy = 0; this.ultReady = false;   // the base kit's skill / ult never fire: scripted skills below
    this.summonT = 0;
    if (this.injured) {   // chapter 2 boss: hurt protecting the lead hero - lies at the edge until the end, never hit
      this.age = (this.age || 0) + dt; this.moving = false; this.invulnerable = true; this.untargetable = true; this.taunt = null;
      if (this.hp < this.maxHp * 0.15) this.hp = Math.max(1, Math.round(this.maxHp * 0.15));
      return;
    }
    super.update(dt, world);
    if (this.dead || this.downed) return;
    this.sk1 -= dt; this.sk2 -= dt;
    if (this.wallT > 0) {
      this.wallT -= dt; this.takenMul = 0.3;
      for (const pr of world.projectiles) {   // Shield Wall: stones / shots in front of Odo are blocked
        if (pr.dead || pr.team !== 'enemy') continue;
        const dx = pr.x - this.x, dy = pr.y - this.y;
        if (dx * dx + dy * dy < 170 * 170 && dx * this.facing > -20) { pr.dead = true; world.particles.burst('debris', pr.x, pr.y - 30, 5, { r: 10 }); world.fx.number(pr.x, pr.y - 60, 0, { text: 'BLOCK', color: '#d8c8a0' }); }
      }
      if (this.wallT <= 0) this.takenMul = null;
    }
    const foes = world.enemies.filter((e) => alive(e) && !e.invulnerable && e.state !== 'spawn' && e.def.ai !== 'cage');
    const near = (r) => foes.filter((e) => Math.hypot(e.x - this.x, e.y - this.y) < r);
    if (this.compId === 'odo') {
      if (this.sk1 <= 0 && near(650).length) { this.sk1 = 10; this.shieldWall(world); }
      else if (this.sk2 <= 0 && near(380).length >= 2) { this.sk2 = 20; this.taunt(world, near(380)); }
    } else {
      if (this.sk1 <= 0 && near(650).length) { this.sk1 = 10; this.volley(world, near(650)); }
      else if (this.sk2 <= 0 && near(500).filter(SMALL).length >= 2) { this.sk2 = 20; this.decoy(world, near(500).filter(SMALL)); }
    }
  }
  shieldWall(world) {
    this.wallT = 3; this.poseF = 2; this.poseT = 0.6;
    world.fx.sticker(this.x, this.y - this.height - 60, 'SHIELD WALL!', '#d8c8a0');
    world.particles.burst('dust', this.x + this.facing * 30, this.y, 10, { r: 30 });
    this.say('Shield wall! Stay behind me!', 1.8, true);
  }
  taunt(world, list) {
    let n = 0;
    for (const e of list.sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))) {
      if (e.boss || n >= 6) continue;
      e.taunt = { by: this, t: 4 }; n++;
    }
    world.fx.ring(this.x, this.y, 30, 380, '#d8c8a0', 0.5, 10);
    world.fx.sticker(this.x, this.y - this.height - 60, 'TAUNT SHOUT!', '#ffd27a');
    this.poseF = 3; this.poseT = 0.5;
    this.say('Hey, monkeys! Over here!', 1.8, true);
  }
  volley(world, list) {
    const tg = list.sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y)).slice(0, 3);
    this.poseF = 3; this.poseT = 0.45;
    tg.forEach((e, i) => {
      const a = Math.atan2(e.y - this.y, e.x - this.x);
      world.spawnProjectile({ x: this.x + Math.cos(a) * 20, y: this.y + 2, angle: a, speed: 950, dmg: 12, team: 'player', source: this, radius: 10, life: 1.0, homing: 3,
        draw: 'orb', color: '#a89c8c', glow: 0, size: 0.8, z: 50, delay: i * 0.08, hitOpts: { stun: 0.6 }, kind: 'phys' });
    });
    world.fx.sticker(this.x, this.y - this.height - 60, 'PEBBLE VOLLEY!', '#ffb08a');
    this.say('Pebbles, go!', 1.6, true);
  }
  decoy(world, list) {
    let cx = 0, cy = 0;
    for (const e of list) { cx += e.x; cy += e.y; }
    cx /= list.length; cy /= list.length;
    const q = clampPoint(world.arena, (cx + this.x) / 2 + rng.range(-60, 60), (cy + this.y) / 2, 30);
    const d = world.add(new Decoy(q.x, q.y, 4));
    for (const e of list) e.taunt = { by: d, t: 4 };
    world.fx.sticker(q.x, q.y - 80, 'BANANA!', '#ffd23f');
    this.poseF = 3; this.poseT = 0.4;
    this.say('Who wants a banana?', 1.8, true);
  }
  render(ctx, world) {
    if (this.injured) {
      const id = this.comp.sprite + '_hurt', k = EYE_K[this.comp.sprite] || 1;
      drawShadow(ctx, this.x, this.y, 46, 12, 0.4);
      if (assets.has(id)) drawSprite(ctx, id, this.x, this.y, { h: 86 * k, flip: this.facing < 0, zoom: world && world.camera ? world.camera.zoom : 1 });
      else if (assets.has(this.comp.sprite + '_0')) { ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(-0.35 * (this.facing || 1)); drawSprite(ctx, this.comp.sprite + '_0', 0, 0, { h: 90 * k, sy: 0.85 }); ctx.restore(); }
      return;
    }
    Player.prototype.render.call(this, ctx, world);
  }
  renderTop(ctx, world) {
    if (this.injured) {
      const y = this.y - 120 + Math.sin((this.age || 0) * 3) * 4;
      text(ctx, tr('INJURED'), this.x, y, { size: 22, color: '#ffb0a0', sw: 5 });
      ctx.fillStyle = '#f2ead8'; ctx.fillRect(this.x - 12, y - 46, 24, 8); ctx.fillRect(this.x - 4, y - 54, 8, 24);   // bandage cross
      return;
    }
    Player.prototype.renderTop.call(this, ctx, world);
    if (this.wallT > 0) {   // Shield Wall: a wooden-coloured arc in front (dust / wood, no magic glow)
      ctx.save(); ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(216,200,160,0.75)';
      const a0 = this.facing > 0 ? -0.9 : Math.PI - 0.9;
      ctx.beginPath(); ctx.ellipse(this.x, this.y - 40, 90, 70, 0, a0, a0 + 1.8); ctx.stroke(); ctx.restore();
    }
  }
  addLights() {}
  saveToSlot() {}
}
/** Spawn (or re-spawn) the stage companion near the party. */
export function spawnCompanion(world, at = null) {
  const S = world.story;
  if (!S || !S.companion || !COMPANIONS[S.companion]) return null;
  const sp = at || world.arena.playerSpawn || { x: world.arena.bounds.x + world.arena.bounds.w / 2, y: world.arena.bounds.y + world.arena.bounds.h * 0.6 };
  const c = new CompanionAlly(world, S.companion, sp.x - 120, sp.y + 40, S.leadLevel || 1);
  if (world.clampToArena) world.clampToArena(c);
  world.add(c);
  world.fx.ring(c.x, c.y, 20, 160, c.color, 0.5, 10);
  world.particles.burst('dust', c.x, c.y, 12, { r: 30 });
  world.companion = c;
  return c;
}

// ================================================================== objective
export class StoryObjective extends Objective {
  constructor(world, node, s) {
    super(world, node, 'story');
    this.s = s; this.kind = s.type;
    this.heading = tr(stageGoal(s));
    this.title = s.title;
    this.intro = s.type === 'boss' ? null : { title: s.title, heading: stageGoal(s), sticker: 'STAGE START' };
    if (s.type === 'boss') this.startDelay = 0.9;
    this.n = clamp(world.players.length || 1, 1, MAX_PARTY);
    this.countK = partyCountMul(this.n) * (+s.count || 1);
    this.spawner = new Spawner(world, { interval: 0 });
    this.setPool(Object.assign({}, ...(s.waves || [{ monkey_club: 1 }])));
    this.m = { time: 0, anyDown: false, fruitFrac: 1, basketLost: false, cartFrac: 1, boarHits: 0, catchT: null, checkpoint: 0, riders: 0, rescueT: null, rainHits: 0, cagesT: null, carrierFrac: 1 };
    this.waveI = 0; this.gap = 0; this.retreating = null; this.compT = 0;
    this.offs = [];
    this.offs.push(world.events.on('kill', (d) => this.onKill(d && d.enemy)));
    this.offs.push(world.events.on('damage', (d) => this.onDamage(d)));
    this.build();
  }
  setPool(P) { const sp = this.spawner; sp.pool = {}; for (const id in P) if (P[id] > 0) sp.pool[id] = P[id]; sp._pool = null; sp.poolNow = () => sp.pool; }
  scaled(n) { return Math.max(1, Math.round(n * this.countK)); }
  // ---------------------------------------------------------------- setup per type
  build() {
    const w = this.world, s = this.s, b = w.arena.bounds, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (s.type === 'defend') {
      const pts = [];
      for (let i = 0; i < (s.baskets || 5); i++) { const a = (i / (s.baskets || 5)) * TAU + 0.3; pts.push(clampPoint(w.arena, cx + Math.cos(a) * 260, cy + Math.sin(a) * 170, 50)); }
      this.baskets = pts.map((p) => w.add(new Basket(p.x, p.y, s.fruit || 10, s.prop)));
      this.fruitMax = this.baskets.reduce((a, k) => a + k.max, 0);
      this.left = s.time || 90;
    } else if (s.type === 'escort') {
      const y = cy + b.h * 0.1;
      this.path = [clampPoint(w.arena, b.x + 170, y, 60), clampPoint(w.arena, cx, y - 40, 60), clampPoint(w.arena, b.x + b.w - 170, y, 60)];
      const comp = s.carrier === 'companion' && w.story && COMPANIONS[w.story.companion];
      if (comp) {   // the companion carries the baby monkey: escorted like the cart (a % meter; carrierHp halves the chip damage)
        this.cart = w.add(new Carrier(this.path[0].x, this.path[0].y, comp)); this.carrier = true;
      } else this.cart = w.add(new Cart(this.path[0].x, this.path[0].y));
      this.leg = 0;
    } else if (s.type === 'repair') {
      const n = s.posts || 4, out = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.8; out.push(clampPoint(w.arena, cx + Math.cos(a) * b.w * 0.33, cy + Math.sin(a) * b.h * 0.3, 60)); }
      this.posts = out.map((p) => w.add(new Post(p.x, p.y, s.prop)));
    } else if (s.type === 'survive') { this.left = s.time || 75; this.rainT = 2; }
    else if (s.type === 'chase') this.left = (s.time || 90) + (w.story && w.story.companion === 'nell' ? 10 : 0);
  }
  // ---------------------------------------------------------------- tracker / banner
  lines() {
    const s = this.s, out = [{ text: tr(stageGoal(s)), done: this.complete }];
    if (this.waves && ['battle', 'gauntlet', 'elite', 'ambush'].includes(s.type)) out.push({ text: `${tr('Waves')} [${Math.min(this.waveI, this.waves.length)}/${this.waves.length}]`, done: this.waveI >= this.waves.length && !this.world.enemyCount() });
    if (s.type === 'defend') out.push({ text: `${tr(s.prop === 'crate' ? 'Supplies' : 'Fruit')} ${this.fruitLeft()}/${this.fruitMax}`, done: false });
    if (s.type === 'repair') out.push({ text: `${tr(s.prop === 'lantern' ? 'Lanterns lit' : s.prop === 'brace' ? 'Walls braced' : 'Posts repaired')} [${this.posts.filter((p) => p.fixed).length}/${this.posts.length}]`, done: this.complete });
    if (s.type === 'escort' && this.cart) out.push({ text: `${tr(this.carrier ? 'Companion' : 'Cart')} ${Math.round(this.cart.hp)}%`, done: false });
    if (s.type === 'ambush' && s.caged === 'monkeys') out.push({ text: `${tr('Cages broken')} [${(this.cages || []).filter((k) => !alive(k)).length}/${(this.cages || []).length}]`, done: !!this.freed });
    else if (s.type === 'ambush') out.push({ text: tr(this.freed ? 'Companion freed!' : s.cageId === 'rm_rubble' ? 'Smash the rock pile' : 'Break the bamboo cage'), done: !!this.freed });
    if (this.injuredComp) out.push({ text: `${this.injuredComp} ${tr('is injured - finish the fight!')}`, done: false });
    if (s.type === 'chase' && this.thief) out.push({ text: `${tr('Checkpoint')} ${Math.min(3, this.m.checkpoint)}/3`, done: false });
    return out;
  }
  banner() {
    if (!this.started || this.complete) return null;
    if (this.s.type === 'survive') return { title: 'SURVIVE!', timer: fmtTime(Math.max(0, this.left)) };
    if (this.s.type === 'defend') return { title: 'DEFEND!', timer: fmtTime(Math.max(0, this.left)) };
    if (this.s.type === 'chase') return { title: 'CATCH IT!', timer: fmtTime(Math.max(0, this.left)) };
    return null;
  }
  metrics() {
    const m = Object.assign({}, this.m);
    m.time = Math.round(this.m.time * 10) / 10;
    if (this.baskets) m.fruitFrac = this.fruitLeft() / Math.max(1, this.fruitMax);
    if (this.cart) m.cartFrac = this.cart.hp / this.cart.maxHp;
    if (this.cart && this.carrier) m.carrierFrac = m.cartFrac;
    if (this.arena && this.arena.metrics) Object.assign(m, this.arena.metrics() || {});
    return m;
  }
  fruitLeft() { return this.baskets ? this.baskets.reduce((a, k) => a + Math.max(0, k.fruit), 0) : 0; }
  // ---------------------------------------------------------------- start
  start() {
    const s = this.s, w = this.world;
    this.waves = (s.waves || []).map((wv) => wv);
    if (s.type === 'boss') { this.spawnBoss(); return; }
    if (s.type === 'ambush') this.spawnCages();
    if (s.type === 'chase') { this.spawnThief(); this.spawner.interval = 7; this.spawner.max = 10; this.spawner.groupSize = 3; this.spawner.t = 3; return; }
    if (s.type === 'defend') { this.spawner.interval = 5; this.spawner.max = 16; this.spawner.groupSize = 4; this.spawner.t = 2; this.snatchT = 2; }
    if (s.type === 'escort') { this.spawner.interval = 5.5; this.spawner.max = 14; this.spawner.groupSize = 4; this.spawner.t = 2; }
    if (s.type === 'repair') { this.spawner.interval = 6; this.spawner.max = 16; this.spawner.groupSize = 4; this.spawner.t = 2; }
    if (s.type === 'survive') { this.spawner.interval = 4.5; this.spawner.max = 18; this.spawner.groupSize = 4; this.spawner.t = 1; this.boarT = 3; }
    if (['battle', 'gauntlet', 'elite', 'ambush'].includes(s.type)) this.nextWave();
    else this.say(s.type === 'survive' ? 'SURVIVE!' : 'STAGE START');
  }
  spawnList(list, site) {
    const sp = this.spawner, out = [];
    const ids = [];
    for (const id in list) for (let i = 0; i < this.scaled(list[id]); i++) ids.push(id);
    const groups = Math.max(1, Math.min(3, Math.round(ids.length / 4)));
    for (let g = 0; g < groups; g++) {
      const st = site || sp.site(380);
      for (let i = g; i < ids.length; i += groups) {
        const def = ids[i], a = rng.range(0, TAU), r = rng.range(30, 90);
        const q = clampPoint(this.world.arena, st.x + Math.cos(a) * r, st.y + Math.sin(a) * r * 0.7, 26);
        const e = this.world.spawnEnemy(def, q.x, q.y, { delay: 0.6 + out.length * 0.08 });
        if (e) { out.push(e); sp.spawned.push(e); }
      }
    }
    return out;
  }
  nextWave() {
    const s = this.s;
    if (this.waveI >= this.waves.length) return;
    const wv = this.waves[this.waveI];
    this.waveI++;
    const last = this.waveI === this.waves.length;
    this.spawnList(wv);
    if (s.type === 'gauntlet') this.say(last ? (s.num > 11 ? 'LAST STRETCH!' : 'TROOP ROCK!') : `LEDGE ${this.waveI}/${this.waves.length}`);
    else this.say(last && this.waves.length > 1 ? 'FINAL WAVE' : 'WAVE ' + this.waveI);
    if (last && s.elite && s.type === 'gauntlet') for (let i = 0; i < Math.max(1, s.elites || 1); i++) this.spawnElite(s.elite);
    this.world.wave = this.waveI;
  }
  spawnElite(id) {
    const w = this.world, st = this.spawner.site(520);
    const e = w.spawnEnemy(id, st.x, st.y, { elite: true, delay: 1.0 });
    if (e) { this.spawner.spawned.push(e); w.fx.ring(st.x, st.y, 30, 220, '#ff3b5c', 0.8, 10); w.shake(8, 0.4); this.say('MIGHTY MONSTER!'); }
    return e;
  }
  spawnBoss() {
    const w = this.world, s = this.s;
    const sp = w.arena.bossSpawn || { x: w.arena.bounds.x + w.arena.bounds.w / 2, y: w.arena.bounds.y + w.arena.bounds.h * 0.3 };
    const b = this.boss = w.spawnEnemy(s.boss || 'blackback_ape', sp.x, sp.y, { boss: true, portal: false });
    if (!b) { this.complete = true; return; }
    w.particles.burst('dust', sp.x, sp.y, 30, { r: 120 });
    w.events.emit('bossIntro', { boss: b });
    if (s.arena && CH23 && CH23.setupBossArena) { try { this.arena = CH23.setupBossArena(this, s.arena); } catch (e) { console.warn('story arena', e); this.arena = null; } }
    // he never dies: at 1 HP he stops, beats his chest softly and leads the troop away (story_mode.js counts it as a win)
    b._guard = (world, dmg) => {
      if (this.retreating) return 0;
      if (b.hp - dmg >= 1) return dmg;
      this.startRetreat();
      return Math.max(0, b.hp - 1);
    };
  }
  startRetreat() {
    const w = this.world, b = this.boss;
    if (this.retreating) return;
    this.retreating = { t: 0 };
    b.interrupt(w); b.cancelTels(); b.invulnerable = true; b.untargetable = true; b.status.stun = 99; b.dmgShield = null;
    w.fx.sticker(b.x, b.y - b.drawH - 60, 'HE BACKS DOWN!', '#ffe08a');
    if (this.arena && this.arena.onRetreat) try { this.arena.onRetreat(); } catch (e) { /* */ }
    w.slowT = Math.max(w.slowT, 0.8); w.shake(10, 0.5);
    for (const e of w.enemies) if (alive(e) && e !== b) { e.taunt = null; e.mem = e.mem || {}; e._flee = true; }
  }
  spawnCage() { this.spawnCages(); }
  /** ambush: 1 cage with the companion (ch1 bamboo cage / ch3 rock pile) or several cages of black monkeys (ch2). */
  spawnCages() {
    const w = this.world, b = w.arena.bounds, s = this.s, n = Math.max(1, s.cages || 1);
    const spots = n === 1 ? [[0.62, 0.42]] : [[0.25, 0.32], [0.75, 0.3], [0.52, 0.74], [0.2, 0.72], [0.8, 0.7]];
    this.cages = [];
    for (let i = 0; i < n; i++) {
      const q = clampPoint(w.arena, b.x + b.w * spots[i % spots.length][0], b.y + b.h * spots[i % spots.length][1], 60);
      const k = w.spawnEnemy(s.cageId || 'vine_cage', q.x, q.y, { portal: false });
      if (k) { k.ignoreCount = true; this.cages.push(k); }
    }
    this.cage = this.cages[0] || null;
    if (this.cage) this.target = { x: this.cage.x, y: this.cage.y + 60 };
  }
  spawnThief() {
    const w = this.world, b = w.arena.bounds, sp = w.arena.playerSpawn || { x: b.x + b.w / 2, y: b.y + b.h * 0.6 };
    const X = (f) => b.x + b.w * f, Y = (f) => b.y + b.h * f;
    const route = [{ x: X(0.25), y: Y(0.25) }, { x: X(0.8), y: Y(0.3) }, { x: X(0.75), y: Y(0.8) }, { x: X(0.1), y: Y(0.75) }].map((p) => clampPoint(w.arena, p.x, p.y, 40));
    this.route = route;
    const q = clampPoint(w.arena, sp.x + 180, sp.y - 60, 30);
    const e = this.thief = w.spawnEnemy(this.s.thief || 'monkey_bellthief', q.x, q.y, { portal: false });
    if (e) { e.mem.route = route; e.mem.idx = 0; e.mem.runT = 0; e.ignoreCount = true; }
    this.say('CATCH IT!');
  }
  // ---------------------------------------------------------------- events
  onKill(e) {
    if (!e || this.world.over) return;
    if (CH23 && CH23.ch23OnKill && e.type !== 'boar_rider') { try { CH23.ch23OnKill(this, e); } catch (err) { console.warn('ch23OnKill', err); } }
    if (e.type === 'boar_rider') {   // the monkey jumps off and keeps fighting
      this.m.riders++;
      const q = clampPoint(this.world.arena, e.x + 30, e.y + 10, 24);
      const m = this.world.spawnEnemy('monkey_club', q.x, q.y, { portal: false });
      if (m) { this.spawner.spawned.push(m); this.world.fx.number(q.x, q.y - 110, 0, { text: 'JUMPS OFF!', color: '#ffe08a' }); }
    }
    if (SNATCH(e) && e.mem && e.mem.carry > 0) {   // fruit dropped back into the basket
      const k = e.mem.from || (this.baskets || [])[0];
      if (k) { k.fruit = Math.min(k.max, k.fruit + e.mem.carry); this.world.fx.number(e.x, e.y - 100, 0, { text: `+${e.mem.carry} ${this.s.prop === 'crate' ? 'SUPPLIES' : 'FRUIT'}`, color: '#ffc531' }); }
      e.mem.carry = 0;
    }
    if (this.cages && this.cages.includes(e)) this.cageBroken(e);
    if (e === this.thief) { this.m.catchT = this.m.time; this.world.fx.sticker(e.x, e.y - 140, this.s.loot ? 'GOT IT BACK!' : 'GOT THE BELL!', '#ffd23f'); this.progress = 1; this.complete = true; }
  }
  onDamage(d) {
    if (!d || !d.target || !d.source) return;
    const src = d.source, t = d.target;
    if (BOARS.has(src.type) && t.kind === 'player' && !t.isSpirit && src.state === 'strike' && src.action) {
      const key = src.action;
      if (this._lastBoarHit !== key + '|' + t.id) { this._lastBoarHit = key + '|' + t.id; this.m.boarHits++; }
    }
  }
  cageBroken(k) {
    const w = this.world;
    if (this.s.caged !== 'monkeys') { this.freeCompanion(); return; }
    w.fx.sticker(k.x, k.y - 150, 'FREED!', '#ffe08a');
    for (let i = 0; i < 3; i++) w.particles.burst('dust', k.x + rng.range(-40, 40), k.y, 6, { r: 20 });
    this.freedMonkeys = (this.freedMonkeys || []).concat([{ x: k.x, y: k.y, t: 0 }]);
    if (this.cages.every((c) => !alive(c) || c === k)) { this.freed = true; this.m.cagesT = this.m.time; this.target = null; this.say('ALL CAGES BROKEN!'); }
    else { const nx = this.cages.find((c) => alive(c) && c !== k); if (nx) this.target = { x: nx.x, y: nx.y + 60 }; }
  }
  freeCompanion() {
    if (this.freed) return;
    this.freed = true; this.m.rescueT = this.m.time; this.target = null;
    const c = spawnCompanion(this.world, { x: this.cage.x + 60, y: this.cage.y + 20 });
    if (c) c.say(c.compId === 'nell' ? 'Thank you! I knew you would come!' : this.s.cageId === 'rm_rubble' ? 'The holding worked perfectly!' : 'The luring worked perfectly!', 2.4, true);
    this.say('COMPANION FREED!');
  }
  // ---------------------------------------------------------------- tick
  tick(dt) {
    const w = this.world, s = this.s;
    this.m.time += dt;
    for (const p of w.players) if (p.downed || p.out) this.m.anyDown = true;
    this.companionTick(dt);
    this.spawner.update(dt);
    if (this.arena && this.arena.tick) this.arena.tick(dt);
    switch (s.type) {
      case 'boss': return this.tickBoss(dt);
      case 'defend': return this.tickDefend(dt);
      case 'escort': this.tickEscort(dt); break;
      case 'repair': this.tickRepair(dt); break;
      case 'survive': return this.tickSurvive(dt);
      case 'chase': return this.tickChase(dt);
      default: break;
    }
    if (this.waves && this.waves.length && ['battle', 'gauntlet', 'elite', 'ambush'].includes(s.type)) this.tickWaves(dt);
  }
  companionTick(dt) {
    const w = this.world, c = w.companion;
    if (!w.story || !w.story.companion || (this.s.type === 'ambush' && this.s.caged !== 'monkeys' && !this.freed) || this.carrier) return;
    if (c && !c.dead) { this.compT = 0; return; }
    this.compT += dt;
    if (this.compT >= STORY_RULES.companionRevive) {
      this.compT = 0;
      const al = w.players.filter(standing)[0];
      const n = spawnCompanion(w, al ? { x: al.x + 120, y: al.y } : null);
      if (n) n.say(n.compId === 'odo' ? 'I am back! That was a tactical nap.' : 'I am okay! Let us go!', 2.2, true);
    }
  }
  tickWaves(dt) {
    const w = this.world, s = this.s;
    const left = this.spawner.aliveSpawned();
    const total = this.waves.length;
    this.progress = (this.waveI - (left ? 1 : 0)) / Math.max(1, total);
    if (s.type === 'elite' && !this.elite && (this.waveI >= 1 && (left <= 1 || this.m.time > 10))) { this.elite = this.spawnElite(s.elite || 'brute_ape'); return; }
    if (left > 0) { this.gap = 1.6; return; }
    if (s.type === 'ambush' && !this.freed) { if (this.waveI < total) { this.gap -= dt; if (this.gap <= 0) this.nextWave(); } return; }
    if (this.waveI < total) {
      if (this.gap === 1.6) { const c = this.partyCenter(); w.fx.sticker(c.x, c.y - 190, s.type === 'gauntlet' ? 'CLIMB!' : 'WAVE CLEAR!', '#5ff0ff'); }
      this.gap -= dt;
      if (this.gap <= 0) this.nextWave();
      return;
    }
    if (s.type === 'elite' && this.elite && alive(this.elite)) return;
    this.progress = 1; this.complete = true;
  }
  tickBoss(dt) {
    const b = this.boss, w = this.world;
    if (!b) { this.complete = true; return; }
    this.progress = 1 - Math.max(0, b.hp - 1) / Math.max(1, b.maxHp - 1);
    if (this.arena && this.arena.target) { try { this.target = this.arena.target() || null; } catch (e) { this.target = null; } }   // camp: walk bots to a loaded ballista
    if (!this.retreating) return;
    const R = this.retreating;
    R.t += dt;
    const top = { x: b.x, y: w.arena.bounds.y - 40 };
    if (R.t > 1.2) { b.y -= 170 * dt; b.facing = b.x < w.arena.bounds.x + w.arena.bounds.w / 2 ? 1 : -1; b.moving = true; b.alpha = clamp(1 - (R.t - 2.2) / 1.2, 0, 1); }
    for (const e of w.enemies) if (alive(e) && e !== b && e._flee) { e.taunt = null; e.y -= 220 * dt; e.alpha = clamp((e.alpha == null ? 1 : e.alpha) - dt * 0.8, 0, 1); }
    if (R.t > 3.5) { this.progress = 1; this.complete = true; w.fx.sticker(top.x, w.arena.bounds.y + 120, 'THE TROOP GOES HOME', '#ffe08a'); }
  }
  tickDefend(dt) {
    const w = this.world;
    this.left -= dt;
    this.snatchT -= dt;
    if (this.snatchT <= 0) {
      this.snatchT = rng.range(3, 4.5) / Math.max(0.7, this.countK);
      const full = this.baskets.filter((k) => k.fruit > 0);
      if (full.length) { const e = this.spawnList({ [this.s.snatcher || 'monkey_snatcher']: 1 })[0]; if (e) { e.mem.goal = rng.pick(full); e.ignoreCount = false; } }
    }
    for (const e of w.enemies) {
      if (!alive(e)) continue;
      if (SNATCH(e)) this.snatch(e);
      else if (e.state !== 'spawn' && !e.taunt && SMALL(e) && Math.random() < dt * 0.15) { const k = this.nearestBasket(e); if (k) e.taunt = { by: k, t: 3 }; }
    }
    for (const k of this.baskets) this.strikes(k, (e) => { if (k.fruit > 0) { k.fruit -= 1; k.hitT = 0.3; w.fx.number(k.x, k.y - 90, 0, { text: '-1', color: '#ff8a6a' }); } });
    for (const k of this.baskets) if (k.fruit <= 0) this.m.basketLost = true;
    this.progress = 1 - Math.max(0, this.left) / (this.s.time || 90);
    if (this.fruitLeft() <= 0) { this.failed = true; this.say(this.s.prop === 'crate' ? 'THE SUPPLIES ARE GONE' : 'THE FRUIT IS GONE'); return; }
    if (this.left <= 0) { this.left = 0; this.progress = 1; this.complete = true; }
  }
  nearestBasket(e) { let best = null, bd = Infinity; for (const k of this.baskets) { if (k.fruit <= 0) continue; const d = Math.hypot(k.x - e.x, k.y - e.y); if (d < bd) { bd = d; best = k; } } return best; }
  snatch(e) {
    const m = e.mem, w = this.world;
    if (m.carry > 0) {
      if (Math.hypot(m.exit.x - e.x, m.exit.y - e.y) < 50) { e.dead = true; e._killed = true; e.ignoreCount = true; w.fx.number(e.x, e.y - 100, 0, { text: 'ESCAPED!', color: '#ff6a5a' }); }
      return;
    }
    if (!m.goal || m.goal.fruit <= 0) m.goal = this.nearestBasket(e);
    if (m.goal && Math.hypot(m.goal.x - e.x, m.goal.y - e.y) < 60) {
      const n = Math.min(2, m.goal.fruit);
      m.goal.fruit -= n; m.goal.hitT = 0.4; m.carry = n; m.from = m.goal;
      const b = w.arena.bounds, ex = e.x < b.x + b.w / 2 ? b.x - 10 : b.x + b.w + 10;
      m.exit = { x: ex, y: clamp(e.y, b.y + 60, b.y + b.h - 60) };
      w.fx.number(e.x, e.y - 100, 0, { text: `-${n} ${this.s.prop === 'crate' ? 'SUPPLIES' : 'FRUIT'}`, color: '#ff8a6a' });
    }
  }
  /** Taunted melee monsters hit an object (basket / cart): onHit once per attack. */
  strikes(obj, onHit) {
    for (const e of this.world.enemies) {
      if (!alive(e) || !e.taunt || e.taunt.by !== obj) continue;
      if (e.state === 'strike' && e.action && e._sAct !== e.action) {
        e._sAct = e.action;
        if (Math.hypot(e.x - obj.x, e.y - obj.y) < (e.def.range || 72) + (obj.r || 40) + 30) onHit(e);
      }
    }
  }
  tickEscort(dt) {
    const w = this.world, c = this.cart, nx = this.path[Math.min(this.path.length - 1, this.leg + 1)];
    const hero = w.players.some((p) => standing(p) && Math.hypot(p.x - c.x, p.y - c.y) < 230);
    const blocked = w.enemies.some((e) => alive(e) && e.state !== 'spawn' && Math.hypot(e.x - c.x, e.y - c.y) < 150);
    const odo = w.companion && !w.companion.dead && w.companion.compId === 'odo' && Math.hypot(w.companion.x - c.x, w.companion.y - c.y) < 260;
    c.moving = hero && !blocked;
    if (nx) c.dir = nx.x >= c.x ? 1 : -1;
    if (c.moving) {
      const sp = 60 * (odo ? 1.15 : 1), dx = nx.x - c.x, dy = nx.y - c.y, d = Math.hypot(dx, dy);
      if (d < sp * dt + 2) { c.x = nx.x; c.y = nx.y; this.leg++; } else { c.x += (dx / d) * sp * dt; c.y += (dy / d) * sp * dt; }
      if (Math.random() < dt * 6) w.particles.emit('dust', c.x - 40, c.y, { n: 1 });
    }
    for (const e of w.enemies) if (alive(e) && e.state !== 'spawn' && SMALL(e) && !e.taunt && Math.random() < dt * 0.2 && e.def.ai === 'chaser') e.taunt = { by: c, t: 3 };
    const lose = this.carrier ? 10 / Math.max(1, +this.s.carrierHp || 1) : 5;   // the carrier: 10 % a hit / carrierHp (x2 HP = 5 %)
    this.strikes(c, (e) => { c.hp = Math.max(0, c.hp - lose); c.hitT = 0.3; w.fx.number(c.x, c.y - 120, 0, { text: '-' + Math.round(lose), color: '#ff8a6a' }); });
    this.target = { x: c.x + 60, y: c.y + 40 };
    const tot = this.path.length - 1;
    this.progress = clamp((this.leg + (1 - Math.hypot(nx.x - c.x, nx.y - c.y) / Math.max(1, Math.hypot(nx.x - this.path[Math.max(0, this.leg)].x, nx.y - this.path[Math.max(0, this.leg)].y))) ) / tot, 0, 1);
    if (c.hp <= 0) { this.failed = true; this.say(this.carrier ? 'YOUR COMPANION IS DOWN' : 'THE CART IS LOST'); return; }
    if (this.leg >= tot) { this.progress = 1; this.complete = true; w.fx.sticker(c.x, c.y - 160, this.carrier ? 'HOME SAFE!' : this.s.num > 11 ? 'SUPPLIES DELIVERED!' : 'MARKET REACHED!', '#7fe07f'); }
  }
  tickRepair(dt) {
    const w = this.world;
    let next = null, bd = Infinity;
    const pc = this.partyCenter();
    for (const p of this.posts) {
      if (p.fixed) continue;
      let n = 0;
      for (const h of [...w.players, ...(w.allies || [])]) if (standing(h) && Math.hypot(h.x - p.x, h.y - p.y) < 130 && (h.isBot || (h.input && h.input.interact))) n++;
      if (n) { p.prog = Math.min(1, p.prog + dt / 3 * (1 + (n - 1) * 0.35)); if (Math.random() < dt * 10) w.particles.emit('debris', p.x + rng.range(-30, 30), p.y - 50, { n: 1 }); }
      else p.prog = Math.max(0, p.prog - dt * 0.15);
      if (p.prog >= 1) { p.fixed = true; p.t = 0; w.fx.sticker(p.x, p.y - 150, 'FIXED!', '#ffe08a'); w.particles.burst('dust', p.x, p.y, 12, { r: 40 }); if (w.game) w.game.audio.sfx('pickup', { pitch: 0.8 }); }
      const d = Math.hypot(p.x - pc.x, p.y - pc.y);
      if (!p.fixed && d < bd) { bd = d; next = p; }
    }
    this.target = next ? { x: next.x, y: next.y + 50, interact: true, r: 100 } : null;
    const done = this.posts.filter((p) => p.fixed).length;
    this.progress = done / this.posts.length;
    if (done >= this.posts.length) this.complete = true;
  }
  tickSurvive(dt) {
    this.left -= dt;
    this.boarT -= dt;
    const charger = this.s.charger === undefined ? 'wild_boar' : this.s.charger;
    if (charger && this.boarT <= 0) { this.boarT = rng.range(6, 9) / Math.max(0.7, this.countK); this.spawnList({ [charger]: 1 }); }
    if (this.s.rain) this.tickRain(dt);
    this.progress = 1 - Math.max(0, this.left) / (this.s.time || 75);
    if (this.left <= 10 && !this._last) { this._last = true; this.say('HOLD ON!'); }
    if (this.left <= 0) { this.left = 0; this.progress = 1; this.complete = true; }
  }
  /** Survive rain (chapter 2 snowballs / chapter 3 masonry): sky lobs on the heroes from a live monster (its damage
   *  scaling = the stage multipliers); every hero hit counts for the "rainHits" star. */
  tickRain(dt) {
    const w = this.world, R = this.s.rain;
    this.rainT -= dt;
    if (this.rainT > 0) return;
    this.rainT = R.every || 2.5;
    const src = w.enemies.find((e) => alive(e) && e.state !== 'spawn' && !e.ignoreCount);
    const ps = w.players.filter(standing);
    if (!src || !ps.length) { this.rainT = 0.5; return; }
    const n = Math.min(4, 1 + Math.floor(ps.length / 2));
    for (let i = 0; i < n; i++) {
      const p = ps[(i + Math.floor(this.m.time)) % ps.length], a = rng.range(0, TAU), rr = i ? rng.range(60, 220) : rng.range(0, 40);
      const q = clampPoint(w.arena, p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr * 0.7, 40);
      lobShot(w, src, q.x, q.y, { style: R.style === 'rock' ? 'mud' : 'snow', sky: true, fall: 0.55, r: R.r || 70, time: 1.1 + i * 0.18, dmg: R.dmg || 8, kind: 'phys',
        knockback: 90, size: R.style === 'rock' ? 1.5 : 1.2,
        onLand: (w2, x, y, hit) => { const hs = (hit || []).filter((t) => t.kind === 'player' && !t.isCompanion && !t.isSpirit && !t.summon); if (hs.length) this.m.rainHits += hs.length; } });
    }
  }
  tickChase(dt) {
    const w = this.world, e = this.thief;
    this.left -= dt;
    if (!e || !alive(e)) return;
    const m = e.mem, nell = w.story && w.story.companion === 'nell';
    m.runT += dt;
    if (m.pant <= 0 && m.runT > 6) { m.runT = 0; m.pant = nell ? 3.2 : 2; w.fx.number(e.x, e.y - 120, 0, { text: 'PANTING!', color: '#7fe0ff' }); }
    const r = this.route[m.idx];
    if (r && Math.hypot(r.x - e.x, r.y - e.y) < 50) {
      m.idx++; this.m.checkpoint = m.idx;
      if (m.idx >= this.route.length) { this.failed = true; this.say('IT GOT AWAY!'); e.dead = true; e._killed = true; return; }
      if (m.idx <= 3) this.say(`CHECKPOINT ${m.idx}`);
    }
    this.target = { x: e.x, y: e.y };
    this.progress = 1 - e.hp / Math.max(1, e.maxHp);
    if (this.left <= 0) { this.failed = true; this.say('IT GOT AWAY!'); }
  }
  /** World-space overlays: bell / fruit icons over the special monkeys, route flags (chase). */
  renderWorld(ctx) {
    const w = this.world, T = w.time;
    for (const e of w.enemies) {
      if (!alive(e)) continue;
      const y = e.y - (e.drawH || 100) - 26 + Math.sin(T * 5 + e.id) * 4;
      if (SNATCH(e) && this.s.prop === 'crate') { ctx.fillStyle = '#b07a3a'; ctx.fillRect(e.x - 10, y - 10, 20, 18); ctx.lineWidth = 3; ctx.strokeStyle = '#3a2210'; ctx.strokeRect(e.x - 10, y - 10, 20, 18); }
      else if (SNATCH(e)) { ctx.fillStyle = '#e03a2a'; ctx.beginPath(); ctx.arc(e.x, y, 11, 0, TAU); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#3a0a06'; ctx.stroke(); ctx.fillStyle = '#5a9a2a'; ctx.fillRect(e.x - 1, y - 17, 3, 7); }
      if (e === this.thief && this.s.loot) lootIcon(ctx, this.lootKind(), e.x, y);
      else if (e.type === 'monkey_bellthief') { glow(ctx, e.x, y, 30, '#ffd23f', 0.35); ctx.fillStyle = '#d8a030'; ctx.beginPath(); ctx.moveTo(e.x - 13, y + 9); ctx.quadraticCurveTo(e.x - 12, y - 14, e.x, y - 14); ctx.quadraticCurveTo(e.x + 12, y - 14, e.x + 13, y + 9); ctx.closePath(); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#4a2a06'; ctx.stroke(); }
    }
    if (this.route && this.thief && alive(this.thief)) this.route.forEach((r, i) => {
      if (i < this.thief.mem.idx) return;
      const last = i === this.route.length - 1;
      ctx.fillStyle = last ? '#3a8a3a' : '#c8a050'; ctx.fillRect(r.x - 3, r.y - 70, 6, 70);
      ctx.fillStyle = last ? '#7fe07f' : '#ffd23f'; ctx.beginPath(); ctx.moveTo(r.x + 3, r.y - 70); ctx.lineTo(r.x + 38, r.y - 58); ctx.lineTo(r.x + 3, r.y - 46); ctx.closePath(); ctx.fill();
      text(ctx, last ? tr(this.s.num > 11 ? 'ESCAPE' : 'BAMBOO') : String(i + 1), r.x, r.y - 86, { size: 22, color: '#fff6e0', sw: 4 });
    });
    for (const f of this.freedMonkeys || []) {   // freed black monkeys scamper off
      f.t += 1 / 60;
      if (f.t > 2.5) continue;
      const a = clamp(1 - f.t / 2.5, 0, 1), id = 'enemies/monkey_club_1';
      ctx.save(); ctx.globalAlpha = a;
      for (let i = 0; i < 2; i++) { const x = f.x + (i ? 1 : -1) * (30 + f.t * 160), y = f.y - f.t * 60; if (assets.has(id)) drawSprite(ctx, id, x, y, { h: 60, flip: !i }); }
      ctx.restore();
    }
    if (this.arena && this.arena.renderWorld) this.arena.renderWorld(ctx);
  }
  lootKind() { const l = this.s.loot; return l === 'pouch' && this.world.story && this.world.story.companion === 'odo' ? 'helmet' : l; }
  // ---------------------------------------------------------------- chapter 2 injury beat (docs §2.5)
  /** Frostmane's Avalanche Leap picked a landing target: the first time in a not-yet-won run he aims at the LEAD hero and
   *  the companion rushes in. -> {target} override or null. */
  onBossLeap(boss, target) {
    const w = this.world, S = w.story;
    if (!S || !S.injury || this.injuryDone || this.injury) return null;
    const lead = w.players.find((p) => standing(p) && !p.isBot) || w.players.find(standing);
    if (!lead) return null;
    let c = w.companion;
    if (!c || c.dead || c.downed) c = spawnCompanion(w, { x: lead.x - 160, y: lead.y + 30 });   // a fallen companion gets up at once
    if (!c) return null;
    this.injury = { lead, comp: c };
    c.say('!', 1.2, true);
    w.slowT = Math.max(w.slowT || 0, 0.4);
    w.fx.sticker(c.x, c.y - c.height - 70, c.compId === 'odo' ? 'ODO!' : 'NELL!', c.color);
    return { target: lead };
  }
  /** The leap lands: the companion shoves the lead hero out of the circle and takes the slam (INJURED until the end). */
  onBossLand(boss, at) {
    const J = this.injury, w = this.world;
    if (!J || this.injuryDone) return;
    this.injuryDone = true;
    const { lead, comp } = J, r = (at && at.r) || 260;
    const ax = at ? at.x : boss.x, ay = at ? at.y : boss.y;
    let a = Math.atan2(lead.y - ay, lead.x - ax); if (!isFinite(a) || (lead.x === ax && lead.y === ay)) a = Math.PI;
    const q = clampPoint(w.arena, ax + Math.cos(a) * (r + 90), ay + Math.sin(a) * (r + 90) * 0.8, 40);
    lead.x = q.x; lead.y = q.y;
    if (lead.vx != null) { lead.vx = 0; lead.vy = 0; }
    lead.iframes = Math.max(lead.iframes || 0, 0.6);
    w.particles.burst('dust', lead.x, lead.y, 12, { r: 30 });
    w.fx.ring(ax, ay, 20, 140, comp.color, 0.5, 10);
    if (comp.interrupt) try { comp.interrupt(w); } catch (e) { /* */ }
    comp.injured = true; comp.invulnerable = true; comp.untargetable = true; comp.wallT = 0; comp.takenMul = null;
    const b = w.arena.bounds, eq = clampPoint(w.arena, ax < b.x + b.w / 2 ? b.x + 90 : b.x + b.w - 90, b.y + b.h * 0.8, 40);
    comp.x = eq.x; comp.y = eq.y; comp.facing = ax < b.x + b.w / 2 ? 1 : -1;
    comp.say(comp.compId === 'odo' ? 'Sir... are you all right...?' : 'Hero... I am okay... go!', 2.6, true);
    this.injuredComp = comp.comp.name;
    w.fx.sticker(eq.x, eq.y - 160, `${comp.comp.name.toUpperCase()} IS INJURED!`, '#ffb0a0');
    // the lead hero: "Protected" +20 % damage for 8 s
    if (lead.buffs && lead.buffs.dmg) { lead.buffs.dmg.v = Math.max(lead.buffs.dmg.v, 0.2); lead.buffs.dmg.t = Math.max(lead.buffs.dmg.t, 8); }
    w.fx.sticker(lead.x, lead.y - 190, 'PROTECTED! +20% DMG', '#ffe08a');
    this.say(`${comp.comp.name.toUpperCase()} IS INJURED - FINISH THE FIGHT!`);
  }
  end(result) { for (const off of this.offs) off(); this.offs.length = 0; }
  update(dt) {
    super.update(dt);
    if (this.world.over && !this._ended) { this._ended = true; this.end(this.world.result); }
  }
}

// ================================================================== room.js hooks
/** room.js hook after the World is built: monsters, stage multipliers, the objective and the companion. */
export function storyRoomSetup(world, node) {
  const run = world && world.run;
  if (!run || !run.story) return;
  registerStoryMonsters();
  const s = stageOf(run.story.ch, run.story.stage);
  if (!s) return;
  const p = world.game ? activeProfile(world.game) : null;
  world.story = Object.assign({}, run.story, { leadLevel: p ? (heroData(p, run.story.lead).level || 1) : 1 });
  if (!world._storyScaled) {
    const inner = world.mods.enemyStat;
    world.mods.enemyStat = (e, n, base) => { const v = inner(e, n, base); return n === 'hp' ? v * (+s.hpMul || 1) : n === 'damage' ? v * (+s.dmgMul || 1) : v; };
    world._storyScaled = true;
  }
  // replace the stand-in objective World.setup built for the base node type
  if (world.objective && world.objective.spawner && world.objective.end) { try { world.objective.end(); } catch (e) { /* */ } }
  world.objective = new StoryObjective(world, node, s);
  if (node) node.story = true;
  if (!(s.type === 'ambush' && s.caged !== 'monkeys') && !(s.type === 'escort' && s.carrier === 'companion')) spawnCompanion(world);
  if (run.story.compSwapMsg && world.objective) world.objective.say(run.story.compSwapMsg.toUpperCase());
  // world-space overlay (bell / fruit markers, chase flags): an invisible effect drawn in the top layer
  const ov = new Entity({ kind: 'effect', x: 0, y: 0, r: 0 }); ov.solid = false; ov.untargetable = true;
  ov.renderTop = (ctx, w) => { const o = w.objective; if (o && o.renderWorld) o.renderWorld(ctx); };
  world.add(ov);
}
/** Metrics of the room (tools / tests). */
export function storyMetrics(world) { return world && world.objective && world.objective.metrics ? world.objective.metrics() : {}; }
/** room.js hook instead of run.afterRoom: book the stage result and go back to the Story page. -> true when handled. */
export function storyRoomEnd(game, world) {
  const run = game && game.run;
  if (!run || !run.story) return false;
  const p = activeProfile(game);
  const result = world && world.result === 'win' ? 'win' : 'lose';
  let res = null;
  if (p) res = stageEnd(game, p, result, { metrics: storyMetrics(world), heroes: (run.players || []).map((sl) => sl.heroId) });
  const X = run.story;
  game.run = null;
  game.goto('story', { ch: X.ch, result: res || { result, ch: X.ch, stage: X.stage } }, 'fade');
  return true;
}
/** pause.js "Abandon": back to the Story page, Stamina refunded. -> true when handled. */
export function storyAbandon(game) {
  const run = game && game.run;
  if (!run || !run.story) return false;
  const p = activeProfile(game);
  const res = p ? abandonStage(game, p) : null;
  const X = run.story;
  game.run = null;
  game.goto('story', { ch: X.ch, result: Object.assign({ result: 'abandon', ch: X.ch, stage: X.stage }, res || {}) }, 'fade');
  return true;
}
export { CHAPTERS };
