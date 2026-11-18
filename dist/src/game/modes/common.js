// Mission modes — shared base objective + helpers (party scaling, interact checks, monster "strikes" on non-hero
// targets, HUD plate drawing, world prompts, off-screen arrows). Every mode module builds on ModeObjective, which
// implements the room Objective contract (docs/ARCH.md objectives.js): lines(), banner(), update(dt), complete,
// failed, progress, target, announce, intro. Extra mode hooks: hud(ctx, T) (top-centre plate, drawn by room.js after
// the HUD), botGoal(p, target, dTarget) (CPU heroes, bot.js step 2b), onEnd(result).
import { W, H } from '../../core/engine.js';
import { clamp, easeOutBack } from '../../core/math.js';
import { text, glow, roundRect, rgba, keyPrompt, ring, measure, tri } from '../../core/render.js';
import { assets } from '../../core/assets.js';
import { input } from '../../core/input.js';
import { Spawner } from '../spawner.js';
import { clampPoint, isFree } from '../arena.js';
import { START_DELAY } from '../objectives.js';
import { MAX_PARTY, partyCountMul } from '../../data/config.js';

export const TAU = Math.PI * 2;
/** Seconds a failed mission keeps the party fighting before the room ends ("retreat"). */
export const RETREAT = 9;

// ------------------------------------------------------------------ party / world queries
/** Heroes in the room (CPU allies count, summons / spirits do not), 1..MAX_PARTY. */
export function partySize(world) { return clamp((world.players && world.players.length) || 1, 1, MAX_PARTY); }
export const standing = (p) => p && !p.dead && !p.downed && !p.out;
export const aliveEnemy = (e) => e && !e.dead && !e._killed;
/** Standing heroes within r of (x, y). */
export function heroesNear(world, x, y, r) {
  let n = 0;
  for (const p of world.players) if (standing(p) && (p.x - x) ** 2 + (p.y - y) ** 2 < r * r) n++;
  return n;
}
/** Living monsters within r of (x, y) (flying ones only when `flying`). */
export function enemiesNear(world, x, y, r, flying = true) {
  let n = 0;
  for (const e of world.enemies) {
    if (!aliveEnemy(e) || e.state === 'spawn' || (!flying && e.flying)) continue;
    if ((e.x - x) ** 2 + (e.y - y) ** 2 < (r + (e.r || 0)) ** 2) n++;
  }
  return n;
}
/** Hero is holding Interact for a mode object (not reviving / capturing a flag). */
export function holding(p) { return standing(p) && p.input && p.input.interact && !p.reviving && !p.praying; }
/** Hero pressed Interact this step. */
export function pressed(p) { return standing(p) && p.input && p.input.interactP && !p.reviving; }
/** A random standing hero says a line (speech bubble; translated by fx.bubble in Thai). */
export function talk(world, lines, important = false) {
  const al = world.players.filter(standing);
  if (!al.length) return;
  const p = al[(Math.random() * al.length) | 0];
  const s = Array.isArray(lines) ? lines[(Math.random() * lines.length) | 0] : lines;
  if (p.say) p.say(s, 2.4, important);
}
/** Free point near (x, y) inside the arena (pushed out of obstacles). */
export function freePoint(world, x, y, r = 40) { return clampPoint(world.arena, x, y, r); }
/** A free spot near (x, y) for a big mode object: clear of obstacles (r) and >= avoidR from every flag. */
export function clearSpot(world, x, y, r = 60, avoidR = 280) {
  const ok = (px, py) => isFree(world.arena, px, py, r) && world.altars.every((a) => Math.hypot(a.x - px, a.y - py) >= avoidR);
  if (ok(x, y)) return { x, y };
  for (let d = 50; d < 1000; d += 50) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU + d * 0.013, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.7;
      if (ok(px, py)) return { x: px, y: py };
    }
  }
  return freePoint(world, x, y, r);
}
/** n well-spread free points (>= minDist apart and from `avoid` [{x,y,r}]), seeded by `rand` (0..1 fn). */
export function spreadPoints(world, n, minDist, avoid = [], rand = Math.random, margin = 110) {
  const b = world.arena.bounds, out = [];
  for (let tries = 0; tries < 400 && out.length < n; tries++) {
    const d = tries > 250 ? minDist * 0.7 : minDist;
    const x = b.x + margin + rand() * (b.w - margin * 2), y = b.y + margin * 0.7 + rand() * (b.h - margin * 1.4);
    if (!isFree(world.arena, x, y, 56)) continue;
    if (out.some((q) => Math.hypot(q.x - x, q.y - y) < d)) continue;
    if (avoid.some((a) => Math.hypot(a.x - x, a.y - y) < (a.r || 200))) continue;
    if (world.altars.some((a) => Math.hypot(a.x - x, a.y - y) < 150)) continue;
    out.push({ x, y });
  }
  return out;
}
/** Nearest point on the arena's walkable edge (for escaping thieves). */
export function edgePoint(world, x, y, inset = 40) {
  const b = world.arena.bounds;
  const dl = x - b.x, dr = b.x + b.w - x, dt = y - b.y, db = b.y + b.h - y;
  const m = Math.min(dl, dr, dt * 1.4, db * 1.4);
  if (m === dl) return { x: b.x + inset, y };
  if (m === dr) return { x: b.x + b.w - inset, y };
  if (m === dt * 1.4) return { x, y: b.y + inset * 0.6 };
  return { x, y: b.y + b.h - inset * 0.6 };
}
/** Point the monster walks to (cart / hearth taunt): keeps the enemy AI targeting a non-hero object. */
export function tauntTo(e, obj, t = 1.5) {
  if (e.taunt && e.taunt.by !== obj && e.taunt.t > 0 && e.taunt.by && e.taunt.by.kind === 'player') return;   // a hero's taunt wins
  if (!e.taunt || e.taunt.by !== obj) e.taunt = { by: obj, t };
  else e.taunt.t = Math.max(e.taunt.t, t);
}
/** Melee AIs that can be sent at an object (ranged / casters keep shooting heroes). */
const RANGED_AI = new Set(['archer', 'mage', 'shaman', 'eye', 'crystal', 'snowshaman', 'frog', 'sprite', 'wisp']);
export function isMelee(e) { return e && e.def && !e.boss && !RANGED_AI.has(e.def.ai) && !e.def.keepDist; }
/**
 * Monsters taunted onto `obj` hurt it when their strike lands within reach (one hit per attack) and when a bomber
 * explodes next to it. onHit(e, dmg) is called with the monster's normal damage.
 */
export function strikesOn(world, obj, onHit, reachPad = 30) {
  for (const e of world.enemies) {
    if (!e || e.dead) continue;
    if (e.exploded && !e._mBlast) {
      e._mBlast = true;
      if (Math.hypot(e.x - obj.x, e.y - obj.y) < (e.def.blastR || 110) + (obj.r || 40)) onHit(e, e.dmg(e.def.dmg) * 1.5);
      continue;
    }
    if (e._killed || !e.taunt || e.taunt.by !== obj) continue;
    if (e.state === 'strike' && e.action && e._mAct !== e.action) {
      e._mAct = e.action;
      const reach = (e.def.range || 70) * (e.drawH / (e.def.height || 100)) + (obj.r || 40) + reachPad;
      if (Math.hypot(e.x - obj.x, e.y - obj.y) < reach) onHit(e, e.dmg(e.def.swingDmg || e.def.dmg));
    }
  }
}

// ------------------------------------------------------------------ base objective
export class ModeObjective {
  constructor(world, node, def, spawnOpts = {}) {
    this.world = world; this.node = node || {}; this.def = def;
    this.mode = def.id; this.type = def.id;          // never 'altar' / 'boss' -> no flag-quest / boss-room special cases
    this.heading = def.name;
    this.title = (node && node.title) || def.name;
    this.complete = false; this.failed = false; this.progress = 0;
    this.t = 0; this.target = null; this.started = false; this.startDelay = START_DELAY;
    this.announce = null;
    this.intro = { title: this.title, heading: def.name, sticker: 'MISSION START' };
    this.n = partySize(world);
    this.countK = partyCountMul(this.n);
    this.spawner = new Spawner(world, spawnOpts);
    this.missionFailed = false; this.retreatT = 0;
    this.offs = [];
  }
  lines() { return []; }
  banner() { return null; }
  say(s) { this.announce = { text: s, t: 0 }; }
  on(name, fn) { this.offs.push(this.world.events.on(name, fn)); }
  update(dt) {
    this.t += dt;
    if (this.announce) { this.announce.t += dt; if (this.announce.t > 2.2) this.announce = null; }
    if (!this.started && this.t > this.startDelay) { this.started = true; this.start(); }
    if (this.world.over) { if (!this._ended) { this._ended = true; this.end(this.world.result); } return; }
    if (!this.started || this.complete) return;
    if (this.missionFailed) this.retreat(dt); else this.tick(dt);
  }
  start() {}
  tick() {}
  /** Room over (win / lose): drop listeners, let the mode tidy up. */
  end(result) { for (const off of this.offs) off(); this.offs.length = 0; if (this.onEnd) this.onEnd(result); }
  /** Full win: the mode's bonus Silver Tokens (+ `extra` for performance) are booked on the node (run.feathersFor). */
  win(extra = 0) {
    if (this.complete) return;
    this.node.modeFeathers = Math.max(0, Math.round((this.def.bonus || 0) + extra));
    this.node.modeResult = 'win';
    this.progress = 1; this.complete = true;
  }
  /** Mission failed: no bonus, no rare card; monsters surge and the party holds out RETREAT s, then the room ends. */
  failMission(reason) {
    if (this.missionFailed || this.complete) return;
    const w = this.world;
    this.missionFailed = true; this.failReason = reason || 'Mission failed'; this.retreatT = RETREAT;
    this.node.modeFeathers = 0; this.node.rare = false; this.node.modeResult = 'failed';
    this.say('MISSION FAILED');
    w.fx.flashScreen('#300010', 0.45, 0.35);
    if (w.game) w.game.audio.sfx('curse', { vol: 0.7 });
    this.spawner.spawnWave(Math.max(2, Math.round(this.spawner.waveSize(0) * 0.6)));
    talk(w, ['Fall back! Hold them off!', 'We lost it... just survive!', 'Retreat! Stay together!'], true);
    if (this.onFail) this.onFail();
  }
  retreat(dt) {
    this.retreatT -= dt;
    this.spawner.update(dt);
    if (this.retreatT <= 0) { this.retreatT = 0; this.progress = 1; this.complete = true; }
  }
  hud() {}
  botGoal() { return null; }
  /** Quest-tracker line shared by every mode while retreating. */
  retreatLines() { return [{ text: this.failReason || 'Mission failed', done: false }, { text: `Retreat in ${Math.ceil(this.retreatT)}s`, done: false }]; }
}

// ------------------------------------------------------------------ HUD helpers (screen space)
const PLATE_Y = 14;
/**
 * Top-centre mission plate (dark glass + accent border + icon disc + title). Returns its rect {x, y, w, h, cx (content
 * x), cy}. y shifts down under the boss bar while a mini-boss is up.
 */
export function drawPlate(ctx, world, o) {
  const w = o.w || 600, h = o.h || 96;
  if (!o.art && world.mode && world.mode.def) o.art = 'icons/node_' + world.mode.def.id;
  const bossUp = world.boss && !world.boss.dead && !(world.boss._killed && world.boss.hp <= 0);
  const y = (o.y != null ? o.y : PLATE_Y) + (bossUp ? 122 : 0);
  const x = W / 2 - w / 2, col = o.color || '#ffd23f';
  const k = o.pop ? easeOutBack(clamp(o.pop, 0, 1)) : 1;
  ctx.save();
  ctx.translate(W / 2, y + h / 2); ctx.scale(k, k); ctx.translate(-W / 2, -(y + h / 2));
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, x + 4, y + 6, w, h, 18); ctx.fill();
  ctx.fillStyle = 'rgba(10,6,16,0.86)'; roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = rgba(col, 0.9); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; roundRect(ctx, x + 6, y + 5, w - 12, 10, 5); ctx.fill();
  const ix = x + 52, iy = y + h / 2;
  if (o.urgent) glow(ctx, ix, iy, 70, '#ff4a3a', 0.35 + 0.25 * Math.sin((o.T || 0) * 10));
  const art = o.art && assets.has(o.art) ? assets.img(o.art) : null;
  if (art) {
    const k = 76 / Math.max(art.width, art.height);
    ctx.drawImage(art, ix - art.width * k / 2, iy - art.height * k / 2, art.width * k, art.height * k);
  } else {
    ctx.beginPath(); ctx.arc(ix, iy, 34, 0, TAU); ctx.fillStyle = '#1a1020'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
    if (o.icon) o.icon(ctx, ix, iy, 26, o.T || 0);
  }
  if (o.title) text(ctx, o.title, x + 98, y + 24, { size: 26, gradient: ['#ffffff', col], stroke: '#140a10', sw: 6, align: 'left', maxWidth: w - 120 });
  ctx.restore();
  return { x, y, w, h, cx: x + 98, cw: w - 120, bottom: y + h };
}
/** A slim progress bar inside the plate. */
export function plateBar(ctx, x, y, w, h, frac, fill, back = '#2a1d2e') {
  ctx.fillStyle = '#0c0810'; roundRect(ctx, x - 2, y - 2, w + 4, h + 4, (h + 4) / 2); ctx.fill();
  ctx.fillStyle = back; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  const f = clamp(frac, 0, 1);
  if (f > 0) {
    ctx.fillStyle = fill; roundRect(ctx, x, y, Math.max(h, w * f), h, h / 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; roundRect(ctx, x + 3, y + 2, Math.max(4, w * f - 6), Math.max(2, h * 0.3), h * 0.15); ctx.fill();
  }
}
/** Small label text (body font) for plate rows. */
export function label(ctx, s, x, y, o = {}) {
  text(ctx, s, x, y, Object.assign({ size: 19, font: 'body', weight: 800, color: '#f2ece0', sw: 0, align: 'left' }, o));
}
/** The one-line "how to play" under the plate for the first seconds of the room (fades out). */
export function drawHint(ctx, obj, plate, T) {
  const t = obj.t;
  if (!obj.def.intro || t < 0.6 || t > 11 || obj.missionFailed) return;
  const a = clamp((t - 0.6) / 0.4, 0, 1) * clamp((11 - t) / 0.8, 0, 1);
  const y = plate.bottom + 26, s = obj.def.intro;
  const w = measure(ctx, s, 22, 'body', 700) + 60;
  ctx.save(); ctx.globalAlpha *= a;
  ctx.fillStyle = 'rgba(8,5,12,0.72)'; roundRect(ctx, W / 2 - w / 2, y - 19, w, 38, 19); ctx.fill();
  text(ctx, s, W / 2, y + 1, { size: 22, font: 'body', weight: 700, italic: true, color: '#ffe9b8', sw: 0 });
  ctx.restore();
}
/** Retreat / failed overlay row inside a plate. */
export function drawRetreat(ctx, obj, plate, T) {
  label(ctx, 'MISSION FAILED', plate.cx, plate.y + 58, { color: '#ff6a5a', size: 22 });
  const s = 'Retreat in ' + Math.ceil(obj.retreatT) + 's';
  label(ctx, s, plate.cx + 200, plate.y + 58, { color: '#ffe9b8', size: 22 });
}
/** Edge-of-screen arrow pointing at a world point that is off screen (with an optional icon). */
export function offscreenArrow(ctx, world, x, y, color, icon, T = 0) {
  const cam = world.camera;
  const s = cam.toScreen(x, y);
  const m = 70;
  if (s.x > m && s.x < W - m && s.y > m && s.y < H - m) return;
  const cx = W / 2, cy = H / 2, dx = s.x - cx, dy = s.y - cy;
  const k = Math.min((W / 2 - m) / Math.max(1, Math.abs(dx)), (H / 2 - m) / Math.max(1, Math.abs(dy)));
  const ax = cx + dx * k, ay = cy + dy * k, a = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(ax, ay);
  glow(ctx, 0, 0, 46, color, 0.3 + 0.15 * Math.sin(T * 6));
  ctx.beginPath(); ctx.arc(0, 0, 25, 0, TAU); ctx.fillStyle = 'rgba(12,8,16,0.88)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.stroke();
  if (icon) icon(ctx, 0, 0, 15, T);
  ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(26, -10); ctx.lineTo(26, 10); ctx.closePath();
  ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#120a10'; ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ world-space helpers
/** "[E] LABEL" prompt above a world point for the nearest human hero in range (bots never get prompts). */
export function worldPrompt(ctx, world, x, y, r, labelStr, progress = 0, color = '#fff3c4') {
  if (progress > 0) { ring(ctx, x, y, 24, progress, color, 8); return; }
  let best = null, bd = r * r;
  for (const p of world.players) {
    if (!standing(p) || p.isBot) continue;
    const d = (p.x - x) ** 2 + (p.y - y - 140) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  if (!best) return;
  const tw = measure(ctx, labelStr, 30, 'display'), kx = x - tw / 2 - 22;
  const kw = keyPrompt(ctx, input.promptFor(best.dev, 'interact'), kx, y, { size: 28 }) || 40;
  text(ctx, labelStr, kx + kw / 2 + 10, y + 1, { size: 30, color, sw: 6, align: 'left' });
}
/** Small pointer triangle above something important (world space). */
export function marker(ctx, x, y, color, T) { tri(ctx, x, y + Math.sin(T * 5) * 5, 14, 'down', color, '#120a10', 4); }

// ------------------------------------------------------------------ tiny procedural icons (map nodes, HUD discs)
export function iconGem(ctx, x, y, s, col = '#c07aff') {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.8, -s * 0.25); ctx.lineTo(0, s); ctx.lineTo(-s * 0.8, -s * 0.25); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = Math.max(2, s * 0.14); ctx.strokeStyle = '#1a0a24'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.8, -s * 0.25); ctx.lineTo(s * 0.8, -s * 0.25); ctx.moveTo(0, -s); ctx.lineTo(-s * 0.25, -s * 0.25); ctx.lineTo(0, s); ctx.lineTo(s * 0.25, -s * 0.25); ctx.closePath();
  ctx.lineWidth = Math.max(1, s * 0.07); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(-s * 0.28, -s * 0.5, s * 0.14, 0, TAU); ctx.fill();
  ctx.restore();
}
export function iconLantern(ctx, x, y, s, T = 0) {
  ctx.save(); ctx.translate(x, y);
  glow(ctx, 0, 0, s * 1.6, '#ffc94a', 0.45 + 0.1 * Math.sin(T * 6));
  ctx.lineWidth = Math.max(2, s * 0.13); ctx.strokeStyle = '#1a0f06';
  ctx.fillStyle = '#6a4a26'; ctx.fillRect(-s * 0.55, -s * 0.85, s * 1.1, s * 0.22); ctx.strokeRect(-s * 0.55, -s * 0.85, s * 1.1, s * 0.22);
  ctx.fillStyle = '#ffd86a'; roundRect(ctx, -s * 0.45, -s * 0.62, s * 0.9, s * 1.05, s * 0.18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.ellipse(0, -s * 0.05, s * 0.18, s * 0.3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#6a4a26'; ctx.fillRect(-s * 0.6, s * 0.43, s * 1.2, s * 0.24); ctx.strokeRect(-s * 0.6, s * 0.43, s * 1.2, s * 0.24);
  ctx.beginPath(); ctx.arc(0, -s * 0.95, s * 0.22, Math.PI, 0); ctx.stroke();
  ctx.restore();
}
export function iconStorm(ctx, x, y, s, T = 0) {
  ctx.save(); ctx.translate(x, y);
  ctx.lineWidth = Math.max(2, s * 0.16);
  ctx.strokeStyle = '#9b6bff'; ctx.setLineDash([s * 0.35, s * 0.22]); ctx.lineDashOffset = -T * 20;
  ctx.beginPath(); ctx.arc(0, 0, s * 0.95, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#1a0a24'; ctx.lineWidth = Math.max(1.5, s * 0.1); ctx.stroke();
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, 0, s * 0.24, 0, TAU); ctx.fill();
  ctx.restore();
}
export function iconFlame(ctx, x, y, s, T = 0, col = '#ff8a3a') {
  ctx.save(); ctx.translate(x, y);
  const f = 1 + 0.06 * Math.sin(T * 9);
  ctx.beginPath(); ctx.moveTo(0, -s * f); ctx.bezierCurveTo(s * 0.75, -s * 0.2, s * 0.7, s * 0.75, 0, s * 0.85);
  ctx.bezierCurveTo(-s * 0.7, s * 0.75, -s * 0.75, -s * 0.2, 0, -s * f); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = Math.max(2, s * 0.13); ctx.strokeStyle = '#2a0a06'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -s * 0.25); ctx.bezierCurveTo(s * 0.4, s * 0.15, s * 0.35, s * 0.7, 0, s * 0.7);
  ctx.bezierCurveTo(-s * 0.35, s * 0.7, -s * 0.4, s * 0.15, 0, -s * 0.25); ctx.fillStyle = '#ffe58a'; ctx.fill();
  ctx.restore();
}
export function iconShovel(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.7);
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, s * 0.26); ctx.strokeStyle = '#1a0f06';
  ctx.beginPath(); ctx.moveTo(0, -s * 0.95); ctx.lineTo(0, s * 0.2); ctx.stroke();
  ctx.lineWidth = Math.max(2, s * 0.14); ctx.strokeStyle = '#a8743a';
  ctx.beginPath(); ctx.moveTo(0, -s * 0.9); ctx.lineTo(0, s * 0.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.32, -s * 0.95); ctx.lineTo(s * 0.32, -s * 0.95); ctx.lineWidth = Math.max(2, s * 0.18); ctx.strokeStyle = '#1a0f06'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.42, s * 0.15); ctx.lineTo(s * 0.42, s * 0.15); ctx.lineTo(s * 0.32, s * 0.75); ctx.quadraticCurveTo(0, s * 1.05, -s * 0.32, s * 0.75); ctx.closePath();
  ctx.fillStyle = '#d8dce6'; ctx.fill(); ctx.lineWidth = Math.max(2, s * 0.12); ctx.stroke();
  ctx.restore();
  ctx.save(); ctx.translate(x + s * 0.55, y + s * 0.55);
  ctx.lineWidth = Math.max(2, s * 0.14); ctx.strokeStyle = '#c0302a';
  ctx.beginPath(); ctx.moveTo(-s * 0.25, -s * 0.25); ctx.lineTo(s * 0.25, s * 0.25); ctx.moveTo(s * 0.25, -s * 0.25); ctx.lineTo(-s * 0.25, s * 0.25); ctx.stroke();
  ctx.restore();
}
export function iconSkullFlame(ctx, x, y, s, T = 0) {
  iconFlame(ctx, x, y - s * 0.15, s * 1.05, T, '#ff4a3a');
  ctx.save(); ctx.translate(x, y + s * 0.2);
  ctx.fillStyle = '#f2ead8'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.36, 0, 0, TAU); ctx.fill();
  ctx.fillRect(-s * 0.24, s * 0.2, s * 0.48, s * 0.2);
  ctx.fillStyle = '#2a0a06'; ctx.beginPath(); ctx.arc(-s * 0.16, -s * 0.02, s * 0.1, 0, TAU); ctx.arc(s * 0.16, -s * 0.02, s * 0.1, 0, TAU); ctx.fill();
  ctx.restore();
}
