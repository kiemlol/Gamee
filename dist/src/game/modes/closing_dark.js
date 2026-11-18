// Mission mode: CLOSING DARK (battle-royale storm). A circle of light covers the arena and shrinks in four steps toward
// a random spot (the next circle is shown as a dashed ring before each shrink). Outside it the dark burns heroes
// (5 % max HP per second + courage drain); inside it counts as a light source (courage safe). Monsters keep coming.
// After the last shrink the GLOOM WARDEN (new mini-boss) rises in the circle; its lantern slam snuffs a little light.
// Win: defeat the Warden. (No mission-fail state: the dark itself is the threat — a wipe loses the run as usual.)
import { clamp, rng, lerp, easeInOutQuad, fmtTime } from '../../core/math.js';
import { glow, text, rgba, roundRect } from '../../core/render.js';
import { W, H } from '../../core/engine.js';
import { Entity } from '../entity.js';
import { dealDamage } from '../combat.js';
import { partyColor } from '../../core/ui.js';
import { ModeObjective, standing, aliveEnemy, talk, drawPlate, label, drawHint, offscreenArrow, iconStorm, TAU } from './common.js';

const HOLD = [12, 10, 9, 8], SHRINK = [8, 7, 6, 6], FRACS = [0.66, 0.46, 0.32];
const BURN = 0.025, BURN_TICK = 0.5;

class DarkStorm extends Entity {
  constructor(obj) { super({ kind: 'effect', x: 0, y: 0, r: 0 }); this.obj = obj; this.solid = false; }
  update(dt) { this.age += dt; }
  renderTop(ctx, world) {
    const o = this.obj, c = o.cur, v = world.camera.viewRect(60);
    ctx.save();
    ctx.globalAlpha = 1;
    // the dark outside the circle
    ctx.beginPath();
    ctx.rect(v.x, v.y, v.w, v.h);
    ctx.moveTo(c.x + c.r, c.y);
    ctx.arc(c.x, c.y, c.r, 0, TAU, true);
    ctx.fillStyle = 'rgba(30,6,56,0.5)';
    ctx.fill('evenodd');
    // the storm wall
    const pulse = 0.5 + 0.5 * Math.sin(this.age * 4);
    ctx.lineWidth = 26; ctx.strokeStyle = rgba('#7a3aff', 0.22 + 0.1 * pulse);
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 10, 0, TAU); ctx.stroke();
    ctx.lineWidth = 7; ctx.strokeStyle = rgba('#c8a8ff', 0.85);
    ctx.setLineDash([46, 18]); ctx.lineDashOffset = -this.age * 60;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, TAU); ctx.stroke();
    // the next circle
    if (o.next && o.state !== 'done') {
      const n = o.next;
      ctx.lineWidth = 5; ctx.strokeStyle = rgba('#ffffff', 0.55 + 0.25 * pulse);
      ctx.setLineDash([18, 16]); ctx.lineDashOffset = this.age * 30;
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, TAU); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
    // a few motes drifting on the wall
    if (Math.random() < 0.6) {
      const a = Math.random() * TAU;
      world.particles.emit('shadow', c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r, { n: 1 });
    }
  }
}

export default class ClosingDarkObjective extends ModeObjective {
  constructor(world, node, def) {
    super(world, node, def, { interval: 5, max: 14, groupSize: 3 });
    const b = world.arena.bounds;
    this.r0 = Math.hypot(b.w, b.h) * 0.5 + 60;
    this.cur = { x: b.x + b.w / 2, y: b.y + b.h / 2, r: this.r0 };
    this.from = Object.assign({}, this.cur);
    this.finalR = Math.min(480, 300 + 28 * (this.n - 1));
    this.phase = 0; this.state = 'hold'; this.stateT = HOLD[0]; this.next = this.rollNext(0);
    this.storm = world.add(new DarkStorm(this));
    this.safe = world.addLightSource({ x: this.cur.x, y: this.cur.y, r: this.cur.r, visual: false });
    this.burnT = 0; this.warden = null; this.downs = 0; this.outside = new Set(); this.talkT = 5;
    this.on('playerDowned', () => { this.downs++; });
  }
  rollNext(i) {
    const c = this.cur, b = this.world.arena.bounds;
    const r = i < FRACS.length ? Math.max(this.finalR, this.r0 * FRACS[i]) : this.finalR;
    const a = rng.range(0, TAU), d = rng.range(0, Math.max(0, c.r - r) * 0.75);
    let x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
    // keep most of the circle on walkable ground
    const mx = Math.min(r * 0.8, b.w * 0.5 - 80), my = Math.min(r * 0.6, b.h * 0.5 - 60);
    x = clamp(x, b.x + mx, b.x + b.w - mx); y = clamp(y, b.y + my, b.y + b.h - my);
    return { x, y, r };
  }
  debug() { const wd = this.warden; return `phase ${this.phase} ${this.state} r ${this.cur.r | 0} out ${this.outside.size} warden ${wd ? (wd.hp | 0) + '/' + wd.maxHp : '-'} downs ${this.downs}`; }
  lines() {
    const ph = Math.min(this.phase + 1, HOLD.length);
    if (this.state === 'warden') return [{ text: 'Stay inside the light', done: true }, { text: 'Defeat the Gloom Warden', done: this.complete }];
    return [{ text: `Survive the closing dark [${Math.min(this.phase, HOLD.length)}/${HOLD.length}]`, done: false }, { text: 'Stay inside the light circle', done: false }];
  }
  start() {
    this.spawner.spawnWave(Math.max(2, Math.round(this.spawner.waveSize(0) * 0.6)));
    this.say('THE DARK CLOSES IN');
    talk(this.world, ['Stay inside the light!', 'The dark is moving... watch the ring!', 'Into the circle, everyone!'], true);
  }
  inside(x, y, pad = 0) { const c = this.cur; return (x - c.x) ** 2 + (y - c.y) ** 2 <= (c.r - pad) ** 2; }
  tick(dt) {
    const w = this.world;
    this.spawner.ramp = 1 + this.phase * 0.18;
    if (this.state !== 'warden' || !this.warden || this.warden._killed) this.spawner.update(dt);
    // circle schedule
    this.stateT -= dt;
    if (this.state === 'hold' && this.stateT <= 0) {
      this.state = 'shrink'; this.stateT = SHRINK[this.phase]; this.from = Object.assign({}, this.cur);
      this.say('THE CIRCLE CLOSES!');
      if (w.game) w.game.audio.sfx('curse', { vol: 0.5, pitch: 1.3 });
    } else if (this.state === 'shrink') {
      const k = easeInOutQuad(1 - this.stateT / SHRINK[this.phase]);
      this.cur.x = lerp(this.from.x, this.next.x, k); this.cur.y = lerp(this.from.y, this.next.y, k); this.cur.r = lerp(this.from.r, this.next.r, k);
      if (this.stateT <= 0) {
        this.cur = Object.assign({}, this.next);
        this.phase++;
        if (this.phase >= HOLD.length) { this.state = 'warden'; this.next = null; this.callWarden(); }
        else { this.state = 'hold'; this.stateT = HOLD[this.phase]; this.next = this.rollNext(this.phase); this.say(`CIRCLE ${this.phase + 1}`); }
      }
    }
    this.safe.x = this.cur.x; this.safe.y = this.cur.y; this.safe.r = this.cur.r;
    // the dark burns
    this.burnT -= dt;
    const tickNow = this.burnT <= 0;
    if (tickNow) this.burnT = BURN_TICK;
    for (const p of w.players) {
      if (!standing(p)) continue;
      const out = !this.inside(p.x, p.y);
      if (out) {
        if (p.sanity != null) p.sanity = Math.max(0, p.sanity - 9 * dt);
        if (Math.random() < dt * 10) w.particles.emit('shadow', p.x + (Math.random() - 0.5) * 40, p.y - 30, { n: 1 });
        if (tickNow) dealDamage(w, p, Math.max(1, p.maxHp * BURN * BURN_TICK * 2), { kind: 'dark', isDot: true, effectTick: true, color: '#b07aff' });   // already HP points (audit 2026-10-25: was converted to % max HP twice)
        if (!this.outside.has(p)) { this.outside.add(p); if (p.say) p.say('The dark burns! Get back in!', 2, true); }
      } else this.outside.delete(p);
    }
    // the Warden fight
    if (this.state === 'warden') {
      if (!this.warden) { this.wardenT = (this.wardenT || 0) + dt; if (this.wardenT > 15) this.win(0); }
      else if (this.warden._killed || this.warden.dead) {
        this.world.fx.sticker(this.warden.x, this.warden.y - 280, 'THE DARK LIFTS!', '#c8a8ff');
        this.win(this.downs === 0 ? 1 : 0);
        return;
      }
    }
    this.progress = this.state === 'warden' ? 0.8 + (this.warden ? 0.2 * (1 - this.warden.hp / this.warden.maxHp) : 0) : (this.phase + (this.state === 'shrink' ? 0.5 : 0)) / HOLD.length * 0.8;
    this.target = { x: this.cur.x, y: this.cur.y + 40, r: Math.min(160, this.cur.r * 0.4) };
    this.talkT -= dt;
    if (this.talkT <= 0) { this.talkT = 11 + Math.random() * 5; if (this.state === 'hold' && this.stateT < 5) talk(w, ['Move to the next circle!', 'The ring is moving, follow the light!']); }
  }
  callWarden() {
    const w = this.world, c = this.cur;
    // rise on the side of the circle away from the party
    let px = 0, py = 0, k = 0;
    for (const p of w.players) if (standing(p)) { px += p.x; py += p.y; k++; }
    const a = k ? Math.atan2(c.y - py / k, c.x - px / k) : -Math.PI / 2;
    const x = c.x + Math.cos(a) * c.r * 0.45, y = c.y + Math.sin(a) * c.r * 0.35;
    const e = w.spawnEnemy('gloom_warden', x, y, { elite: true, portal: false, hpMul: this.n === 1 ? 0.55 : this.n === 2 ? 0.8 : 1 });
    this.warden = e;
    if (!e) return;
    e.name = 'Gloom Warden'; e.phase = 1;
    e.state = 'chase'; e.stateT = 0; e.invulnerable = false;   // visible through the intro cinematic (no emerge fade)
    w.fx.ring(x, y, 40, 460, '#9b6bff', 0.9, 16);
    w.particles.burst('shadow', x, y - 120, 40, { r: 140 });
    w.events.emit('bossIntro', { boss: e, name: e.name, subtitle: e.def.subtitle });
    this.say('THE GLOOM WARDEN!');
  }
  /** Lantern slam: the light circle loses a little ground (never below 70 % of the final size). */
  snuff(e) {
    if (this.cur.r <= this.finalR * 0.7) return;
    this.cur.r = Math.max(this.finalR * 0.7, this.cur.r - 22);
    this.world.fx.number(e.x, e.y - e.drawH - 40, 0, { text: 'THE LIGHT FLICKERS!', color: '#c8a8ff' });
  }
  botGoal(p) {
    let c = this.cur;
    if (this.state === 'hold' && this.stateT < 4.5 && this.next) c = this.next;
    else if (this.state === 'shrink' && this.next) c = { x: this.next.x, y: this.next.y, r: Math.max(this.next.r, this.cur.r * 0.9) };
    const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy);
    if (d < c.r - 90) return null;
    const k = (c.r * 0.45) / (d || 1);
    return { x: c.x + dx * k, y: c.y + dy * k, stop: 30, dash: d > c.r + 60 };
  }
  hud(ctx, T) {
    const w = this.world;
    let human = null;
    for (const p of w.players) if (!p.isBot && standing(p)) { human = p; break; }
    const outHuman = human && !this.inside(human.x, human.y);
    const pl = drawPlate(ctx, w, { w: 700, h: 104, color: this.def.color, title: 'CLOSING DARK', icon: iconStorm, T, urgent: outHuman });
    const tx = pl.cx;
    // phase pips
    for (let i = 0; i < HOLD.length; i++) {
      const done = i < this.phase, now = i === this.phase && this.state !== 'warden';
      ctx.beginPath(); ctx.arc(tx + 12 + i * 30, pl.y + 58, 10, 0, TAU);
      ctx.fillStyle = done ? '#9b6bff' : now ? '#ffffff' : '#2a1d36'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#0c0810'; ctx.stroke();
    }
    let st;
    if (this.state === 'hold') st = ['Closing in ' + fmtTime(this.stateT), this.stateT < 4 ? '#ff9a6a' : '#f2ece0'];
    else if (this.state === 'shrink') st = ['THE CIRCLE CLOSES!', '#c8a8ff'];
    else st = [this.warden && !this.warden._killed ? 'Defeat the Gloom Warden!' : 'Hold the light!', '#ff8a8a'];
    label(ctx, st[0], tx + 128, pl.y + 59, { color: st[1], size: 19 });
    if (outHuman) label(ctx, 'YOU ARE IN THE DARK - GET IN!', tx, pl.y + 88, { color: '#ff6a5a', size: 19 });
    else label(ctx, 'Outside the light: -5% HP/s', tx, pl.y + 88, { color: '#b8a8d0', size: 17, weight: 700 });
    this.radar(ctx, pl.x + pl.w - 160, pl.y + 10, 146, 84, T);
    drawHint(ctx, this, pl, T);
    if (outHuman) {
      offscreenArrow(ctx, w, this.cur.x, this.cur.y, '#c8a8ff', iconStorm, T);
      // purple screen edge while burning
      const a = 0.22 + 0.12 * Math.sin(T * 8);
      ctx.save(); ctx.lineWidth = 60; ctx.strokeStyle = rgba('#5a1aa0', a); ctx.strokeRect(0, 0, W, H); ctx.restore();
    }
  }
  /** Mini map of the arena: current circle, next circle, hero dots. */
  radar(ctx, x, y, w, h, T) {
    const b = this.world.arena.bounds, k = Math.min(w / b.w, h / b.h);
    const ox = x + (w - b.w * k) / 2, oy = y + (h - b.h * k) / 2;
    const X = (v) => ox + (v - b.x) * k, Y = (v) => oy + (v - b.y) * k;
    ctx.save();
    ctx.fillStyle = 'rgba(30,8,52,0.85)'; roundRect(ctx, ox - 3, oy - 3, b.w * k + 6, b.h * k + 6, 6); ctx.fill();
    ctx.beginPath(); ctx.rect(ox, oy, b.w * k, b.h * k); ctx.clip();
    ctx.fillStyle = 'rgba(255,240,200,0.22)'; ctx.beginPath(); ctx.arc(X(this.cur.x), Y(this.cur.y), this.cur.r * k, 0, TAU); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#c8a8ff'; ctx.stroke();
    if (this.next && this.state !== 'warden') { ctx.setLineDash([4, 3]); ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(X(this.next.x), Y(this.next.y), this.next.r * k, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    for (const p of this.world.players) {
      if (p.dead) continue;
      ctx.fillStyle = p.downed ? '#777' : partyColor(p.colorIdx != null ? p.colorIdx : p.slot || 0);
      ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 3.2, 0, TAU); ctx.fill();
    }
    if (this.warden && !this.warden._killed) { ctx.fillStyle = '#ff4a5a'; ctx.beginPath(); ctx.arc(X(this.warden.x), Y(this.warden.y), 4, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
}
export { iconStorm as icon };
