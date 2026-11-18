// Mission mode: TREASURE DIG (Spelunky / Minecraft treasure hunting, with Mimics). 7-8 dig sites are buried around the
// arena, hidden until found: a hero PINGS (press Interact away from sites / flags / fallen allies; 4 s cooldown each)
// to send a sonar pulse that reveals every site in range and says HOT / WARM / COLD for the nearest relic; walking
// close to a site also uncovers it. Holding Interact on a mound digs it up (faster with more diggers): a RELIC, an
// AMBUSH (monsters burst out) or a MIMIC (mini-boss). Revealed mounds give subtle tells (glint / twitch / shadows).
// Win: 3 relics dug up (bonus per Mimic slain). No mission-fail state: the risk is the ambushes and mimics.
import { clamp, rng } from '../../core/math.js';
import { drawSprite, drawShadow, glow, text, rgba, ring } from '../../core/render.js';
import { assets } from '../../core/assets.js';
import { Entity } from '../entity.js';
import { ALTAR, REVIVE } from '../../data/config.js';
import { spawnHealMote } from '../pickups.js';
import { ModeObjective, partySize, standing, aliveEnemy, holding, pressed, talk, spreadPoints, worldPrompt, drawPlate, label,
  drawHint, offscreenArrow, iconShovel, TAU } from './common.js';

const PING_R = 720, PING_CD = 4, AUTO_R = 230, DIG_R = 92, DIG_T = 2.3, NEED = 3;

class DigSite extends Entity {
  constructor(obj, x, y, kind) {
    super({ kind: 'effect', x, y, r: 0, height: 80 });
    this.obj = obj; this.content = kind; this.solid = false;
    this.revealed = false; this.revealT = 0; this.dug = false; this.prog = 0; this.dugT = 0; this.tellT = rng.range(1, 4); this.shake = 0;
  }
  update(dt, world) {
    this.age += dt;
    if (this.dug) { this.dugT += dt; return; }
    if (!this.revealed) {
      for (const p of world.players) if (standing(p) && (p.x - this.x) ** 2 + (p.y - this.y) ** 2 < AUTO_R * AUTO_R) { this.obj.reveal(this); break; }
      return;
    }
    this.revealT += dt;
    this.shake = Math.max(0, this.shake - dt * 3);
    // subtle tells
    this.tellT -= dt;
    if (this.tellT <= 0) {
      this.tellT = rng.range(2.5, 5);
      if (this.content === 'relic') world.particles.emit('spark', this.x + rng.range(-20, 20), this.y - 10, { n: 2, color: '#ffe08a' });
      else if (this.content === 'mimic') { this.shake = 1; world.particles.emit('dust', this.x, this.y - 6, { n: 3 }); }
      else world.particles.emit('shadow', this.x + rng.range(-24, 24), this.y - 10, { n: 2 });
    }
    // digging
    if (this.obj.done || this.obj.missionFailed) return;
    let diggers = 0;
    for (const p of world.players) if (holding(p) && (p.x - this.x) ** 2 + (p.y - this.y) ** 2 < DIG_R * DIG_R) { diggers++; if (Math.random() < dt * 6) world.particles.emit('dust', this.x + rng.range(-30, 30), this.y - 4, { n: 1 }); }
    if (diggers) {
      this.prog += (dt / (DIG_T * this.obj.digK)) * (1 + 0.5 * Math.min(2, diggers - 1));
      if (world.game && Math.random() < dt * 3) world.game.audio.sfx('step', { vol: 0.5, pitch: 0.6 });
      if (this.prog >= 1) this.obj.dig(this);
    } else this.prog = Math.max(0, this.prog - dt * 0.4);
  }
  renderGround(ctx) {
    if (!this.revealed) return;
    const k = clamp(this.revealT / 0.4, 0, 1);
    ctx.save();
    if (this.dug) {
      ctx.fillStyle = 'rgba(20,12,6,0.75)'; ctx.beginPath(); ctx.ellipse(this.x, this.y, 52, 20, 0, 0, TAU); ctx.fill();
      ctx.restore(); return;
    }
    ctx.globalAlpha *= k;
    ctx.fillStyle = 'rgba(70,46,24,0.9)'; ctx.beginPath(); ctx.ellipse(this.x, this.y, 62, 24, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  render(ctx) {
    if (!this.revealed) return;
    const k = clamp(this.revealT / 0.4, 0, 1), x = this.x + (this.shake ? Math.sin(this.age * 60) * 4 * this.shake : 0);
    if (this.dug) {
      if (this.content === 'relic' && this.dugT < 4) {
        const a = clamp((4 - this.dugT) / 0.6, 0, 1);
        drawSprite(ctx, assets.has('props/chest_open') ? 'props/chest_open' : 'props/chest_closed', this.x, this.y + 4, { h: 92, alpha: a });
      }
      return;
    }
    // dirt mound with a red X
    ctx.save(); ctx.globalAlpha *= k;
    ctx.fillStyle = '#8a5a2e'; ctx.beginPath(); ctx.ellipse(x, this.y - 8, 50, 26, 0, Math.PI, 0); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#2a1606'; ctx.stroke();
    ctx.fillStyle = '#a8743a'; ctx.beginPath(); ctx.ellipse(x - 10, this.y - 18, 22, 9, -0.2, 0, TAU); ctx.fill();
    ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.strokeStyle = '#c0302a';
    ctx.beginPath(); ctx.moveTo(x - 16, this.y - 30); ctx.lineTo(x + 16, this.y - 12); ctx.moveTo(x + 16, this.y - 30); ctx.lineTo(x - 16, this.y - 12); ctx.stroke();
    ctx.restore();
  }
  renderTop(ctx, world) {
    if (!this.revealed || this.dug) return;
    glow(ctx, this.x, this.y - 20, 50 + 8 * Math.sin(this.age * 3), '#ffd27a', 0.22);
    const y = this.y - 92;
    if (this.prog > 0) ring(ctx, this.x, y, 24, this.prog, '#ffd23f', 8);
    else worldPrompt(ctx, world, this.x, y, 230, 'DIG', 0, '#ffe9b8');
  }
}

export default class TreasureDigObjective extends ModeObjective {
  constructor(world, node, def) {
    super(world, node, def, { interval: partySize(world) <= 2 ? 12 : 9, max: 10, groupSize: 2 });
    const sp = world.arena.playerSpawn;
    const nSites = 7 + (this.n > 4 ? 2 : 0);
    const pts = spreadPoints(world, nSites, 330, [{ x: sp.x, y: sp.y, r: 300 }], () => rng.next());
    const act = (world.run && world.run.act) || 0;
    const kinds = ['relic', 'relic', 'relic', 'mimic', act >= 1 || this.n >= 4 ? 'mimic' : 'ambush'].concat(this.n >= 5 ? ['relic'] : []);
    while (kinds.length < pts.length) kinds.push('ambush');
    rng.shuffle(kinds);
    // never put two relics both right next to the start
    this.sites = pts.map((p, i) => world.add(new DigSite(this, p.x, p.y, kinds[i] || 'ambush')));
    this.need = Math.min(NEED + (this.n >= 5 ? 1 : 0), this.sites.filter(Boolean).length);   // 5-8 heroes dig up 4 relics
    while (this.sites.filter((s) => s.content === 'relic').length < this.need) this.sites.find((s) => s.content !== 'relic').content = 'relic';
    this.digK = 1 + 0.08 * Math.max(0, this.n - 3);   // big parties dig a little slower per mound
    this.relics = 0; this.mimics = 0; this.mimicsSlain = 0; this.pingCd = new Map(); this.pinged = []; this.talkT = 6; this.done = false;
    this.mimicList = [];
    // bot exploration waypoints (a coarse grid over the arena)
    const b = world.arena.bounds;
    this.way = [];
    for (let gx = 0; gx < 3; gx++) for (let gy = 0; gy < 2; gy++) this.way.push({ x: b.x + b.w * (0.18 + gx * 0.32), y: b.y + b.h * (0.3 + gy * 0.42), done: false });
  }
  debug() { return `relics ${this.relics}/${this.need} found ${this.sites.filter((s) => s.revealed).length}/${this.sites.length} dug ${this.sites.filter((s) => s.dug).map((s) => s.content[0]).join('')} mimics ${this.mimics} slain ${this.mimicsSlain}`; }
  lines() {
    const found = this.sites.filter((s) => s.revealed).length;
    return [{ text: `Dig up the lost relics [${this.relics}/${this.need}]`, done: this.complete }, { text: `Dig sites found [${found}/${this.sites.length}]`, done: found >= this.sites.length }];
  }
  start() {
    this.spawner.spawnWave(Math.max(2, Math.round(this.spawner.waveSize(0) * 0.45)));
    this.say('FIND THE RELICS!');
    talk(this.world, ['Ping around to find the dig sites!', 'X marks the spot... somewhere.', 'Careful, some chests bite!'], true);
  }
  reveal(s, quiet) {
    if (s.revealed) return;
    s.revealed = true; s.revealT = 0;
    if (!quiet) this.world.fx.number(s.x, s.y - 90, 0, { text: 'DIG SITE!', color: '#ffe9b8' });
  }
  ping(p) {
    const w = this.world;
    this.pingCd.set(p, PING_CD);
    w.fx.ring(p.x, p.y, 30, PING_R, '#ffd23f', 0.75, 7);
    w.fx.ring(p.x, p.y, 20, PING_R * 0.6, '#fff3c4', 0.55, 4);
    if (w.game) w.game.audio.sfx('lute', { vol: 0.4, pitch: 1.8 });
    let nearest = Infinity;
    for (const s of this.sites) {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < PING_R) this.reveal(s);
      if (!s.dug && s.content === 'relic') nearest = Math.min(nearest, d);
    }
    const word = nearest < 500 ? ['HOT!', '#ff7a3a'] : nearest < 950 ? ['WARM', '#ffd23f'] : ['COLD', '#8fd4ff'];
    w.fx.number(p.x, p.y - p.height - 60, 0, { text: word[0], color: word[1] });
    for (const wp of this.way) if (Math.hypot(wp.x - p.x, wp.y - p.y) < 520) wp.done = true;
  }
  canPing(p) {
    if ((this.pingCd.get(p) || 0) > 0) return false;
    const w = this.world;
    for (const s of this.sites) if (s.revealed && !s.dug && (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < (DIG_R + 40) ** 2) return false;
    for (const o of w.players) if (o !== p && o.downed && !o.dead && (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < (REVIVE.range + 30) ** 2) return false;
    const capR = (ALTAR.captureRange || ALTAR.prayRange || 130) + 40;
    for (const a of w.altars) if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < capR * capR && !(a.lit && a.light >= 99.5)) return false;
    return true;
  }
  dig(s) {
    const w = this.world;
    s.dug = true; s.prog = 0; s.dugT = 0;
    w.particles.burst('debris', s.x, s.y - 10, 14, { colors: ['#8a5a2e', '#a8743a', '#5a3a1a'], r: 30 });
    w.particles.burst('dust', s.x, s.y, 10, { r: 40 });
    if (s.content === 'relic') {
      this.relics++;
      w.fx.sticker(s.x, s.y - 170, 'RELIC FOUND!', '#ffd23f');
      w.fx.ring(s.x, s.y, 20, 260, '#ffd23f', 0.6, 12);
      w.particles.burst('confetti', s.x, s.y - 80, 30, { r: 40 });
      w.fx.light(s.x, s.y - 40, 420, '#ffd27a', 0.9, 1);
      spawnHealMote(w, s.x, s.y - 20);
      if (w.game) { w.game.audio.sfx('blessing', { vol: 0.6 }); w.game.audio.sfx('pickup', { pitch: 0.8 }); }
      talk(w, ['A relic! Shiny!', 'Got one!', 'Treasure! Keep digging!'], true);
      if (this.relics >= this.need) { this.done = true; this.win(Math.min(2, this.mimicsSlain)); }
      else this.spawner.spawnGroup(Math.max(2, Math.round(2 * this.countK + this.spawner.act)));
    } else if (s.content === 'mimic') {
      const e = w.spawnEnemy('mimic', s.x, s.y, { elite: true, portal: false });
      if (e) { this.mimicList.push(e); this.mimics++; e.phase = 1; w.boss = e; }
      w.fx.sticker(s.x, s.y - 190, 'IT\'S A MIMIC!', '#ff6a8a');
      w.shake(10, 0.4);
      if (w.game) w.game.audio.sfx('boss_roar', { vol: 0.6, pitch: 1.5 });
      this.say('MIMIC!');
      talk(w, ['That chest has TEETH!', 'Mimic! Get back!', 'Nope, nope, nope!'], true);
    } else {
      const n = Math.max(2, Math.round(this.spawner.waveSize(0) * (this.n <= 2 ? 0.55 : 0.75)));
      this.spawner.spawnGroup(n, { site: { x: s.x, y: s.y }, delay: 0.35 });
      w.fx.sticker(s.x, s.y - 170, 'AMBUSH!', '#ff4a6a');
      w.fx.ring(s.x, s.y, 40, 260, '#ff4a6a', 0.6, 10);
      this.say('AMBUSH!');
    }
  }
  tick(dt) {
    const w = this.world;
    this.spawner.update(dt);
    for (const [p, t] of this.pingCd) this.pingCd.set(p, Math.max(0, t - dt));
    for (const p of w.players) if (pressed(p) && this.canPing(p)) this.ping(p);
    for (const e of this.mimicList) if (!e._counted && (e._killed || e.dead) && !e.escaped) {
      e._counted = true; this.mimicsSlain++;
      w.fx.sticker(e.x, e.y - 170, 'MIMIC SLAIN!', '#ffd23f');
      for (let i = 0; i < 3; i++) spawnHealMote(w, e.x + rng.range(-50, 50), e.y - 10);
      w.particles.burst('spark', e.x, e.y - 60, 24, { colors: ['#ffd23f', '#fff6b0'] });
      const alive = this.mimicList.find((m) => !m._killed && !m.dead);
      if (alive) w.boss = alive;
    }
    const found = this.sites.filter((s) => s.revealed).length;
    if (this.relics >= this.need && !this.done) { this.done = true; this.win(0); return; }
    this.progress = (this.relics + found / Math.max(1, this.sites.length) * 0.5) / (this.need + 0.5);
    this.target = null;
    this.talkT -= dt;
    if (this.talkT <= 0) {
      this.talkT = 12 + Math.random() * 6;
      if (!this.sites.some((s) => s.revealed && !s.dug)) talk(w, ['Ping again, there must be more!', 'Where is that treasure...']);
    }
  }
  botGoal(p, target) {
    if (this.done) return null;
    const w = this.world;
    let adj = 0;
    for (const e of w.enemies) if (aliveEnemy(e) && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 150 * 150) adj++;
    if (this.mimicList.some((m) => !m._killed && !m.dead && Math.hypot(m.x - p.x, m.y - p.y) < 700)) return null;   // fight the mimic first
    // dig the closest revealed mound (at most two CPU heroes per mound)
    let best = null, bd = 1500;
    for (const s of this.sites) {
      if (!s.revealed || s.dug) continue;
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      let ahead = 0;
      for (const o of w.players) if (o !== p && o.isBot && standing(o) && Math.hypot(o.x - s.x, o.y - s.y) < d) ahead++;
      if (ahead >= 2) continue;
      if (d < bd) { bd = d; best = s; }
    }
    if (best && (adj < 2 || bd < DIG_R)) {
      if (bd < DIG_R - 22) return { interact: true, x: best.x, y: best.y };
      return { x: best.x, y: best.y + 20, stop: 10 };
    }
    if (adj >= 2 || target) return null;
    // explore: walk to an unpinged waypoint and ping there
    let wp = null, wd = Infinity;
    for (const q of this.way) { if (q.done) continue; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < wd) { wd = d; wp = q; } }
    if (!wp) { for (const q of this.way) q.done = false; return null; }
    if (wd < 220 && this.canPing(p)) return { press: true, x: p.x, y: p.y };
    if (wd < 220) { wp.done = true; return null; }
    return { x: wp.x, y: wp.y, stop: 60 };
  }
  hud(ctx, T) {
    const w = this.world;
    const pl = drawPlate(ctx, w, { w: 600, h: 104, color: this.def.color, title: 'TREASURE DIG', icon: iconShovel, T });
    const tx = pl.cx;
    for (let i = 0; i < this.need; i++) {
      const x = tx + 22 + i * 54, y = pl.y + 62, got = i < this.relics;
      if (got) glow(ctx, x, y, 34, '#ffd23f', 0.4);
      drawSprite(ctx, got ? (assets.has('props/chest_open') ? 'props/chest_open' : 'props/chest_closed') : 'props/chest_closed', x, y + 16, { h: 36, alpha: got ? 1 : 0.35 });
    }
    const found = this.sites.filter((s) => s.revealed).length;
    label(ctx, `Relics ${this.relics}/${this.need}`, tx + 176, pl.y + 58, { color: '#ffe08a' });
    label(ctx, `Sites found ${found}/${this.sites.length}`, tx + 300, pl.y + 58, { color: '#e8d8c0', size: 17 });
    let human = null;
    for (const p of w.players) if (!p.isBot && standing(p)) { human = p; break; }
    const cd = human ? this.pingCd.get(human) || 0 : 0;
    label(ctx, cd > 0 ? `Ping ready in ${Math.ceil(cd)}s` : 'Press Interact to PING', tx + 176, pl.y + 86, { color: cd > 0 ? '#b8a8c0' : '#a8f09a', size: 17 });
    const mim = this.mimicList.filter((m) => !m._killed && !m.dead).length;
    if (mim) label(ctx, `MIMIC x${mim}!`, tx + 390, pl.y + 86, { color: '#ff6a8a', size: 18 });
    drawHint(ctx, this, pl, T);
    const cam = w.camera, open = this.sites.filter((s) => s.revealed && !s.dug);
    open.sort((a, b) => Math.hypot(a.x - cam.x, a.y - cam.y) - Math.hypot(b.x - cam.x, b.y - cam.y));
    for (const s of open.slice(0, 3)) offscreenArrow(ctx, w, s.x, s.y - 30, '#ffd23f', iconShovel, T);
  }
}
export { iconShovel as icon };
