// Mission mode: HEAT GAUNTLET (Hades' Pact of Punishment). Before the fight four HEAT SHRINES stand in front of the
// party, each with a risk card (rolled from HEATS). Holding Interact on a shrine lights it (again = put it out). The
// gauntlet starts when every standing hero waits in the gate circle, or when the prep timer runs out. Then three rounds,
// each led by a mighty monster (round 2 a "guest" from another land, round 3 two of them with Twin Terror).
// Reward: +2 Silver Tokens per Heat point, bonus loot at Heat 2+ (two rolls at Heat 4+), and the usual rare blessing.
// No mission-fail state: higher Heat is simply a harder fight (a wipe loses the run as usual).
import { clamp, rng } from '../../core/math.js';
import { drawSprite, drawShadow, glow, text, rgba, roundRect, ring, wrapText } from '../../core/render.js';
import { assets } from '../../core/assets.js';
import { tr } from '../../core/i18n.js';
import { Entity } from '../entity.js';
import { ENEMIES, ENEMY_IDS } from '../../data/enemies.js';
import { rollRoomLoot, makeRand, RARITIES, runDropRate } from '../../data/items.js';   // runDropRate: Adventure item drop rule
import { spawnHealMote } from '../pickups.js';
import { ModeObjective, standing, aliveEnemy, holding, freePoint, clearSpot, talk, worldPrompt, drawPlate, label, drawHint,
  iconFlame, iconSkullFlame, TAU } from './common.js';

/** Risk cards. name / desc are card text (translated in Thai via src/i18n/th_modes.js). */
export const HEATS = [
  { id: 'iron_hide', name: 'Iron Hide', heat: 1, desc: 'Monsters have +40% HP.' },
  { id: 'frenzy', name: 'Frenzy', heat: 1, desc: 'Monsters move and attack 20% faster.' },
  { id: 'twin_terror', name: 'Twin Terror', heat: 2, desc: 'The final round brings two mighty monsters.' },
  { id: 'glass', name: 'Glass Lanterns', heat: 1, desc: 'Heroes take 25% more damage.' },
  { id: 'blood_moon', name: 'Blood Moon', heat: 2, desc: 'The Blood Moon rises for the whole fight.' },
  { id: 'swarm', name: 'Swarm', heat: 1, desc: 'Every round brings 50% more escorts.' },
];
const PREP = 22, GATE_R = 150, LIGHT_T = 0.7, ROUNDS = 3;

class HeatShrine extends Entity {
  constructor(obj, x, y, heat) {
    super({ kind: 'effect', x, y, r: 0, height: 170 });
    this.obj = obj; this.heat = heat; this.on = false; this.prog = 0; this.lock = false; this.solid = false; this.pop = 0;
  }
  update(dt, world) {
    this.age += dt; this.pop = Math.max(0, this.pop - dt * 2.5);
    if (this.obj.phase !== 'prep') return;
    let n = 0;
    for (const p of world.players) if (holding(p) && (p.x - this.x) ** 2 + (p.y - this.y) ** 2 < 95 * 95) n++;
    if (!n) { this.lock = false; this.prog = Math.max(0, this.prog - dt * 3); return; }
    if (this.lock) return;
    this.prog += dt / LIGHT_T;
    if (this.prog >= 1) { this.prog = 0; this.lock = true; this.obj.toggle(this); }
  }
  render(ctx, world) {
    drawShadow(ctx, this.x, this.y, 46, 15, 0.45);
    const id = assets.has('props/shrine') ? 'props/shrine' : 'props/obelisk';
    drawSprite(ctx, id, this.x, this.y + 4, { h: 150, tint: this.on ? null : '#202030', tintAlpha: this.on ? 0 : 0.35, zoom: world.camera.zoom });
    if (this.on) iconFlame(ctx, this.x, this.y - 170 + Math.sin(this.age * 5) * 3, 22 * (1 + this.pop * 0.4), this.age, '#ff4a3a');
  }
  renderTop(ctx, world) {
    if (this.on) glow(ctx, this.x, this.y - 170, 80 + 10 * Math.sin(this.age * 8), '#ff4a3a', 0.5);
    if (this.obj.phase !== 'prep') return;
    // the risk card plaque
    const w = 250, h = 108, x = this.x - w / 2, y = this.y + 24;   // the card lies in front of the shrine
    ctx.save();
    ctx.fillStyle = this.on ? 'rgba(70,10,8,0.92)' : 'rgba(16,10,20,0.88)'; roundRect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = this.on ? '#ff6a3a' : 'rgba(255,220,180,0.5)'; ctx.stroke();
    text(ctx, tr(this.heat.name), this.x, y + 22, { size: 24, font: 'body', weight: 800, color: this.on ? '#ffd27a' : '#f2ece0', sw: 0, maxWidth: w - 70 });
    for (let i = 0; i < this.heat.heat; i++) iconFlame(ctx, x + w - 22 - i * 20, y + 22, 9, this.age, this.on ? '#ff4a3a' : '#7a5a50');
    wrapText(ctx, tr(this.heat.desc), this.x, y + 50, w - 24, 23, { size: 19, font: 'body', weight: 600, color: '#e8dccc', align: 'center' });
    ctx.restore();
    if (this.prog > 0) ring(ctx, this.x, this.y - 200, 24, this.prog, '#ff6a3a', 8);
    else worldPrompt(ctx, world, this.x, this.y - 200, 220, this.on ? 'PUT OUT' : 'LIGHT', 0, this.on ? '#ffd27a' : '#ff8a5a');
  }
  addLights(L) { if (this.on) L.add(this.x, this.y - 160, 200, { color: '#ff5a3a', intensity: 0.7, glow: 0.6 }); }
}

class Gate extends Entity {
  constructor(obj, x, y) { super({ kind: 'effect', x, y, r: 0 }); this.obj = obj; this.solid = false; }
  update(dt) { this.age += dt; }
  renderGround(ctx) {
    if (this.obj.phase !== 'prep') return;
    const k = this.obj.gateK, pulse = 0.5 + 0.5 * Math.sin(this.age * 3);
    ctx.save();
    ctx.fillStyle = rgba('#ff6a3a', 0.1 + 0.08 * pulse + 0.2 * k);
    ctx.beginPath(); ctx.ellipse(this.x, this.y, GATE_R, GATE_R * 0.42, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = rgba('#ffb070', 0.7); ctx.setLineDash([22, 14]); ctx.lineDashOffset = -this.age * 40;
    ctx.beginPath(); ctx.ellipse(this.x, this.y, GATE_R, GATE_R * 0.42, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  renderTop(ctx) {
    if (this.obj.phase !== 'prep') return;
    text(ctx, tr('BEGIN'), this.x, this.y - 40, { size: 34, color: '#ffd27a', sw: 6 });
    if (this.obj.gateK > 0) ring(ctx, this.x, this.y - 90, 24, this.obj.gateK, '#ffd27a', 8);
  }
}

export default class HeatGauntletObjective extends ModeObjective {
  constructor(world, node, def) {
    super(world, node, def, { interval: 0 });
    const sp = world.arena.playerSpawn, b = world.arena.bounds;
    const pool = rng.shuffle(HEATS.slice()).slice(0, 4);
    const row = clamp(sp.y - 210, b.y + 190, b.y + b.h - 300);
    this.shrines = pool.map((h, i) => {
      const p = clearSpot(world, clamp(sp.x + (i - 1.5) * 300, b.x + 170, b.x + b.w - 170), row, 50, 190);
      const s = world.add(new HeatShrine(this, p.x, p.y, h));
      world.arena.obstacles.push({ x: p.x, y: p.y, r: 30, shrine: true });
      return s;
    });
    // the gate circle sits off to the side (toward the arena centre), so nobody starts inside it
    const side = sp.x < b.x + b.w / 2 ? 1 : -1;
    const g = clearSpot(world, clamp(sp.x + side * 620, b.x + 200, b.x + b.w - 200), clamp(sp.y + 60, b.y + 160, b.y + b.h - 100), 70, 230);
    this.gate = world.add(new Gate(this, g.x, g.y));
    this.phase = 'prep'; this.prepT = PREP; this.gateT = 0; this.gateK = 0;
    this.round = 0; this.leaders = []; this.breakT = 0; this.heatSet = new Set();
    this.anyHuman = world.players.some((p) => !p.isBot);
    // CPU-only parties (sims) pick Heat themselves: about 2 points
    const want = 1 + (this.n >= 4 ? 1 : 0) + (((world.run && world.run.act) || 0) >= 2 ? 1 : 0);
    this.botPick = []; let h = 0;
    for (const s of this.shrines) if (h + s.heat.heat <= want) { this.botPick.push(s); h += s.heat.heat; }
    this.startDelay = 0.8;
  }
  heat() { let h = 0; for (const s of this.shrines) if (s.on) h += s.heat.heat; return h; }
  has(id) { return this.heatSet.has(id); }
  toggle(s) {
    const w = this.world;
    s.on = !s.on; s.pop = 1;
    if (s.on) { w.fx.ring(s.x, s.y, 20, 180, '#ff4a3a', 0.5, 10); w.particles.burst('fire', s.x, s.y - 160, 12, { r: 20 }); if (w.game) w.game.audio.sfx('fire', { vol: 0.6 }); }
    else if (w.game) w.game.audio.sfx('ui_back', { vol: 0.6 });
    w.fx.number(s.x, s.y - 260, 0, { text: s.on ? `HEAT ${this.heat()}` : 'PUT OUT', color: s.on ? '#ff6a3a' : '#c8b8a8' });
  }
  debug() { return `${this.phase} heat ${this.heat()} [${[...this.heatSet].join(',')}] round ${this.round} leaders ${this.leaders.map((e) => (e.type || '?') + ':' + Math.max(0, e.hp | 0) + '/' + e.maxHp).join(' ')}`; }
  lines() {
    if (this.phase === 'prep') return [{ text: 'Light the Heat Shrines (optional)', done: this.heat() > 0 }, { text: 'Stand in the gate circle to begin', done: false }];
    return [{ text: `Defeat the mighty monsters [${Math.max(0, this.round - (this.roundDone ? 0 : 1))}/${ROUNDS}]`, done: this.complete }, { text: `Heat ${this.heat()}`, done: false }];
  }
  start() {
    this.say('CHOOSE YOUR HEAT');
    talk(this.world, ['More heat, more loot... feeling brave?', 'Light a shrine if you dare!', 'Hmm, which one hurts least?'], true);
  }
  begin() {
    const w = this.world;
    this.phase = 'fight';
    for (const s of this.shrines) if (s.on) this.heatSet.add(s.heat.id);
    const H = this.heat();
    this.say(H ? `HEAT ${H}!` : 'NO HEAT');
    if (this.has('glass')) {
      const inc = w.mods.incoming;
      w.mods.incoming = (src, t, a, o) => { const v = inc(src, t, a, o); return t && t.kind === 'player' && src && src.kind === 'enemy' ? v * 1.25 : v; };
    }
    if (this.has('blood_moon')) {
      if (w.daynight && w.daynight.force) { try { w.daynight.force('bloodmoon', { announce: true }); } catch (e) { /* no day/night */ } }
      else this.heatSet.add('frenzy');
    }
    for (const s of this.shrines) {
      const i = w.arena.obstacles.findIndex((o) => o.shrine && o.x === s.x && o.y === s.y);
      if (i >= 0) w.arena.obstacles.splice(i, 1);
    }
    if (H) talk(w, ['Heat ' + H + '! No turning back!', 'Here it comes, hotter than ever!'], true);
    this.nextRound();
  }
  eliteFor(k) {
    const own = this.spawner.elites.length ? this.spawner.elites : ENEMY_IDS.filter((id) => ENEMIES[id].elite);
    if (k === 1) {   // a "guest" mighty monster from another land
      const guests = ENEMY_IDS.filter((id) => ENEMIES[id].elite && !own.includes(id));
      if (guests.length) return rng.pick(guests);
    }
    return rng.pick(own);
  }
  nextRound() {
    const w = this.world;
    this.round++; this.roundDone = false;
    const k = this.round - 1;
    const twin = this.round === ROUNDS && this.has('twin_terror');
    this.leaders = [];
    for (let i = 0; i < (twin ? 2 : 1); i++) {
      const id = this.eliteFor(k + i);
      const e = this.spawner.spawnElite(id);
      if (e) this.leaders.push(e);
    }
    const esc = Math.round(this.spawner.waveSize(k) * (0.45 + 0.1 * k) * (this.has('swarm') ? 1.5 : 1));
    this.spawner.spawnWave(Math.max(2, esc));
    w.wave = this.round;
    this.say(this.round === ROUNDS ? 'FINAL ROUND' : 'ROUND ' + this.round);
    if (w.game) w.game.audio.sfx('boss_roar', { vol: 0.5, pitch: 1.2 });
  }
  applyHeat() {
    for (const e of this.world.enemies) {
      if (e._heat || !aliveEnemy(e)) continue;
      e._heat = true;
      if (this.has('iron_hide')) { e.maxHp = Math.round(e.maxHp * 1.4); e.hp = Math.round(e.hp * 1.4); e._lastHp = e.hp; }
      if (this.has('frenzy')) { e.baseSpeed *= 1.2; e.speed *= 1.2; e.atkSpeed *= 1.2; }
    }
  }
  tick(dt) {
    const w = this.world;
    if (this.phase === 'prep') {
      this.prepT -= dt;
      const al = w.players.filter(standing);
      const inGate = al.length && al.every((p) => (p.x - this.gate.x) ** 2 + ((p.y - this.gate.y) / 0.42) ** 2 < GATE_R * GATE_R);
      this.gateT = inGate && this.t > this.startDelay + 4 ? this.gateT + dt : 0;
      this.gateK = clamp(this.gateT / 1.5, 0, 1);
      if (this.gateT >= 1.5 || this.prepT <= 0) this.begin();
      this.target = { x: this.gate.x, y: this.gate.y, r: 60 };
      this.progress = 0;
      return;
    }
    this.applyHeat();
    this.spawner.update(dt);
    if (this.breakT > 0) { this.breakT -= dt; if (this.breakT <= 0) this.nextRound(); return; }
    const leadersDown = this.leaders.every((e) => e._killed || e.dead);
    if (leadersDown && !this.roundDone) {
      this.roundDone = true;
      if (this.round >= ROUNDS) { this.finish(); return; }
      this.breakT = 3.5;
      for (let i = 0; i < Math.max(1, Math.round(this.n / 2)); i++) spawnHealMote(w, this.gate.x + rng.range(-120, 120), this.gate.y);
      w.fx.sticker(w.camera.x, w.camera.y - 220, 'ROUND CLEAR!', '#ffb070');
      talk(w, ['One down!', 'Next! Bring it on!', 'Catch your breath!']);
    }
    let hp = 0, max = 0;
    for (const e of this.leaders) { hp += Math.max(0, e._killed ? 0 : e.hp); max += e.maxHp || 1; }
    this.progress = clamp((this.round - 1 + (max ? 1 - hp / max : 1)) / ROUNDS, 0, 1);
    this.target = null;
  }
  finish() {
    const w = this.world, H = this.heat(), run = w.run;
    this.node.modeHeat = H;
    // bonus loot for daring parties (seeded per run + room)
    const rolls = H >= 4 ? 2 : H >= 2 ? 1 : 0;
    if (run && rolls) {
      try {
        const rand = makeRand(((run.seed >>> 0) ^ 0x4e47) + (run.roomLog || []).length * 104729);
        let n = 0, best = null;
        for (let i = 0; i < rolls; i++) {
          const got = rollRoomLoot(rand, { type: 'elite', act: run.act || 0, difficulty: run.difficulty, biome: w.biomeId, rate: runDropRate(run) });
          (run.loot || (run.loot = [])).push(...got);
          for (const e of got) { n += e.base ? 1 : e.n || 1; if (e.rarity && (!best || RARITIES[e.rarity].tier > RARITIES[best].tier)) best = e.rarity; }
        }
        if (n) w.fx.number(w.camera.x, w.camera.y - 300, 0, { text: `HEAT BONUS LOOT x${n}`, color: best ? RARITIES[best].glow : '#ffb070' });
      } catch (e) { console.warn('[modes] heat loot failed', e); }
    }
    w.fx.sticker(w.camera.x, w.camera.y - 240, H ? `GAUNTLET CLEARED · HEAT ${H}` : 'GAUNTLET CLEARED!', '#ff8a5a');
    this.win(H * 2);
  }
  botGoal(p) {
    if (this.phase !== 'prep') return null;
    if (!this.world.players.some((o) => !o.isBot && !o._bot)) {   // no real human (CPU party / sim autopilot): bots pick
      const s = this.botPick.find((q) => !q.on);
      if (s && this.t > this.startDelay + 1) {
        // the closest CPU hero lights it
        const d = Math.hypot(p.x - s.x, p.y - s.y);
        const mine = !this.world.players.some((o) => o !== p && standing(o) && Math.hypot(o.x - s.x, o.y - s.y) < d);
        if (mine) return d < 70 ? { interact: true, x: s.x, y: s.y } : { x: s.x, y: s.y + 30, stop: 8 };
      }
    }
    const a = p.slot * 2.4;
    return { x: this.gate.x + Math.cos(a) * 70, y: this.gate.y + Math.sin(a) * 26, stop: 14 };
  }
  hud(ctx, T) {
    const w = this.world, H = this.heat();
    const pl = drawPlate(ctx, w, { w: 620, h: 104, color: this.def.color, title: 'HEAT GAUNTLET', icon: iconSkullFlame, T });
    const tx = pl.cx;
    label(ctx, 'HEAT', tx, pl.y + 59, { color: '#ffb070' });
    for (let i = 0; i < 6; i++) iconFlame(ctx, tx + 70 + i * 26, pl.y + 58, 10, T + i, i < H ? '#ff4a3a' : '#3a2a2a');
    if (this.phase === 'prep') {
      label(ctx, `Begins in ${Math.ceil(this.prepT)}s`, tx + 240, pl.y + 59, { color: this.prepT < 6 ? '#ff9a6a' : '#f2ece0' });
      label(ctx, `+${H * 2} Silver Tokens${H >= 2 ? ', bonus loot' : ''}`, tx, pl.y + 87, { color: '#ffe08a', size: 18 });
    } else {
      label(ctx, this.round >= ROUNDS ? 'FINAL ROUND' : `ROUND ${this.round}/${ROUNDS}`, tx + 240, pl.y + 59, { color: '#ff8a6a' });
      const act = HEATS.filter((h) => this.heatSet.has(h.id)).map((h) => h.name).join(' · ');
      label(ctx, act || 'No Heat - plain gauntlet', tx, pl.y + 87, { color: '#e0c8b8', size: 17, maxWidth: pl.cw });
    }
    drawHint(ctx, this, pl, T);
  }
}
export { iconSkullFlame as icon };
