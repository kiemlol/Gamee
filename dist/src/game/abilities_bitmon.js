// BITMON kits (b001..b020, data/heroes_bitmon.js). Every Bitmon is a SPELLCASTER that throws its OWN element
// (user 2026-11-17 "แต่ละตัวจะเป็นนักเวททั้งหมดให้ยิงพลังออกมาเหมือนนักเวท ... แต่ละตัวมันมีธาตุให้ดึงอันนั้นมา") and has FOUR skills
// ("ให้สัตว์ 20 ตัวมี 4 สกิล ให้กด e และ r เพิ่มอีก 2 สกิล"): Mouse2, E, R and the ult on Q.
//
// EVERY BITMON IS DIFFERENT (user: "ออกแบบสกิลแต่ละตัวมาแทบจะเหมือนกันหมด ... ทำให้มันต่างกันเหมือนบอสใหม่คนละตัว"): this file is a
// LIBRARY OF 12 MOVES, each with its own shape and its own way of hitting. data/heroes_bitmon.js gives every Bitmon its own
// mix of four of them (MOVES per hero), so no two monsters play the same. Colours come from HEROES.<id>.fx, the numbers
// from .stats, the sound from .element - damage goes through combat.js, so ATK / level / gear scale everything.
//
//   bolt     a bolt with the element's own head (rock / drop / leaf / flame / sting / nail / crystal / spark / ray / fang)
//   orb      a heavy slow orb that pierces and bursts
//   beam     a lance of element, instant, pierces a line
//   pillars  spikes punch out of the floor one after another
//   nova     a ring bursts out of the Bitmon itself
//   wisps    homing wisps that chase the nearest foes
//   orbit    blades circle the Bitmon for a while, hitting whatever comes close
//   chain    a bolt that jumps from foe to foe
//   spray    a wide cone of small bolts
//   meteor   one huge boulder falls on the aimed spot
//   rain     shards rain over a circle
//   zone     a rune field that keeps hurting and slowing
//   ring     an expanding shockwave with stun
import { spawnEffect } from './entity.js';
import { hitCircle, hitLine, hitArc, heal, applyStatus } from './combat.js';
import { cleanseAll } from './abilities_acolyte_job.js';   // the Bitmon support bubble clears bad status like an acolyte
import { glow, rgba, starPath, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { HeroProjectile, impactFx, sfx, handPos } from './abilities_fx.js';
import { emberStorm } from './weather.js';   // b008's ult changes the sky like Zhuge Liang's east wind

const TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;
const FX = (p) => p.hero.fx || { main: '#ffd36a', core: '#ffffff', alt: '#ffe8b0', dark: '#2a1a08' };
const SND = { earth: 'quake', metal: 'slash', water: 'ice', ice: 'ice', fire: 'fire', thunder: 'zap', wind: 'slash', bug: 'slash', light: 'holy', dark: 'dark' };
const snd = (p) => SND[p.hero.element] || 'holy';
const ease = (k) => 1 - (1 - k) * (1 - k);
const fade = (e) => Math.min(1, (1 - e.t / e.life) * 4);
const chestY = (p) => p.y - p.height * 0.5;
const gone = (t) => !t || t.dead || t.out || t.downed;
const foesOf = (world, p) => (p.team === 'enemy' ? world.players || [] : world.enemies || []).filter((t) => !gone(t));

// ================================================================== shared painting
/** A faceted elemental shard: dark body, element face, lit edge. */
function shard(ctx, x, y, a, L, w, F, k) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = rgba(F.dark, 0.9 * k);
  ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(-L * 0.18, w); ctx.lineTo(-L * 0.3, 0); ctx.lineTo(-L * 0.18, -w); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(F.main, 0.95 * k);
  ctx.beginPath(); ctx.moveTo(L * 0.88, 0); ctx.lineTo(-L * 0.12, w * 0.74); ctx.lineTo(-L * 0.2, 0); ctx.lineTo(-L * 0.12, -w * 0.74); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(F.alt || F.core, 0.8 * k);
  ctx.beginPath(); ctx.moveTo(L * 0.8, 0); ctx.lineTo(-L * 0.05, -w * 0.3); ctx.lineTo(-L * 0.1, 0); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, L * 0.4, 0, L * 0.55, F.main, 0.4 * k);
  ctx.restore();
}
/** The head each element's magic is shaped like, drawn at (0,0) pointing right. */
function elemHead(ctx, el, r, F, k, t) {
  const fill = (col, a) => { ctx.fillStyle = rgba(col, a * k); };
  ctx.save();
  switch (el) {
    case 'water': case 'ice': {   // a drop / a crystal
      fill(F.dark, 0.8); ctx.beginPath(); ctx.moveTo(r * 1.5, 0); ctx.lineTo(-r * 0.6, r); ctx.lineTo(-r, 0); ctx.lineTo(-r * 0.6, -r); ctx.closePath(); ctx.fill();
      fill(F.main, 1); ctx.beginPath(); ctx.moveTo(r * 1.25, 0); ctx.lineTo(-r * 0.45, r * 0.8); ctx.lineTo(-r * 0.8, 0); ctx.lineTo(-r * 0.45, -r * 0.8); ctx.closePath(); ctx.fill();
      break;
    }
    case 'fire': {   // a flame petal
      fill(F.dark, 0.7); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r * 0.95, 0, 0, TAU); ctx.fill();
      for (let i = 0; i < 5; i++) { const a = t * 9 + (i * TAU) / 5; fill(i % 2 ? F.alt || F.main : F.main, 0.9); ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.4, r * 0.85, r * 0.5, a, 0, TAU); ctx.fill(); }
      break;
    }
    case 'thunder': {   // a jagged spark
      fill(F.dark, 0.75); ctx.beginPath(); ctx.moveTo(r * 1.6, 0); ctx.lineTo(0, r * 0.9); ctx.lineTo(r * 0.3, 0); ctx.lineTo(-r * 1.2, r * 0.2); ctx.lineTo(-r * 0.2, -r * 0.3); ctx.lineTo(-r * 0.5, -r); ctx.closePath(); ctx.fill();
      fill(F.main, 1); ctx.beginPath(); ctx.moveTo(r * 1.3, 0); ctx.lineTo(r * 0.05, r * 0.65); ctx.lineTo(r * 0.25, 0); ctx.lineTo(-r * 0.9, r * 0.15); ctx.lineTo(-r * 0.15, -r * 0.25); ctx.closePath(); ctx.fill();
      break;
    }
    case 'wind': {   // three curved blades
      for (let i = 0; i < 3; i++) {
        const a = t * 7 + (i * TAU) / 3;
        ctx.save(); ctx.rotate(a);
        fill(F.dark, 0.6); ctx.beginPath(); ctx.ellipse(r * 0.7, 0, r * 0.9, r * 0.28, 0, 0, TAU); ctx.fill();
        fill(F.main, 0.95); ctx.beginPath(); ctx.ellipse(r * 0.7, 0, r * 0.75, r * 0.18, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'bug': {   // a stinger
      fill(F.dark, 0.8); ctx.beginPath(); ctx.moveTo(r * 1.7, 0); ctx.lineTo(-r * 0.5, r * 0.7); ctx.lineTo(-r * 0.9, 0); ctx.lineTo(-r * 0.5, -r * 0.7); ctx.closePath(); ctx.fill();
      fill(F.main, 1); ctx.beginPath(); ctx.ellipse(-r * 0.1, 0, r * 0.9, r * 0.5, 0, 0, TAU); ctx.fill();
      break;
    }
    case 'metal': {   // a nail / bolt
      fill(F.dark, 0.85); ctx.fillRect(-r, -r * 0.45, r * 2.2, r * 0.9);
      fill(F.main, 1); ctx.fillRect(-r * 0.8, -r * 0.3, r * 1.9, r * 0.6);
      fill(F.core, 0.8); ctx.beginPath(); ctx.moveTo(r * 1.5, 0); ctx.lineTo(r * 0.8, r * 0.5); ctx.lineTo(r * 0.8, -r * 0.5); ctx.closePath(); ctx.fill();
      break;
    }
    case 'light': {   // a four-point star
      fill(F.main, 0.95); starPath(ctx, 0, 0, r * 1.5, 0.3, 4, t * 3); ctx.fill();
      fill(F.core, 0.9); starPath(ctx, 0, 0, r * 0.8, 0.35, 4, -t * 4); ctx.fill();
      break;
    }
    case 'dark': {   // a fanged sphere with a shadow skirt
      fill(F.dark, 0.95); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.45, r * 1.15, 0, 0, TAU); ctx.fill();
      fill(F.main, 0.9); ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) { const a = t * 4 + (i * TAU) / 4; fill(F.core, 0.7); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.1); ctx.lineTo(Math.cos(a + 0.3) * r * 0.7, Math.sin(a + 0.3) * r * 0.6); ctx.lineTo(Math.cos(a - 0.3) * r * 0.7, Math.sin(a - 0.3) * r * 0.6); ctx.closePath(); ctx.fill(); }
      break;
    }
    default: {   // earth: a chunk of rock
      fill(F.dark, 0.9); ctx.beginPath(); ctx.moveTo(r * 1.4, -r * 0.3); ctx.lineTo(r * 0.7, r); ctx.lineTo(-r * 0.8, r * 0.8); ctx.lineTo(-r * 1.3, -r * 0.3); ctx.lineTo(-r * 0.2, -r * 1.2); ctx.closePath(); ctx.fill();
      fill(F.main, 1); ctx.beginPath(); ctx.moveTo(r * 1.1, -r * 0.25); ctx.lineTo(r * 0.55, r * 0.75); ctx.lineTo(-r * 0.6, r * 0.6); ctx.lineTo(-r, -r * 0.25); ctx.lineTo(-r * 0.15, -r * 0.95); ctx.closePath(); ctx.fill();
      fill(F.alt || F.core, 0.6); ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 0.6); ctx.lineTo(r * 0.6, 0); ctx.lineTo(0, r * 0.2); ctx.closePath(); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 0, 0, r * 3, F.main, 0.55 * k);
  ctx.fillStyle = rgba(F.core, 0.8 * k); ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, TAU); ctx.fill();
  ctx.restore();
}
/** A cloudy elemental puff that rises. */
function dust(world, x, y, r, F, life = 0.45, rise = 18) {
  spawnEffect(world, { x, y, life, render(e, ctx) {
    const u = e.t / e.life, k = 1 - u, rr = r * (0.55 + 0.9 * u), yy = y - rise * ease(u);
    const blob = (dx, dy, s, col, a) => { ctx.fillStyle = rgba(col, a); ctx.beginPath(); ctx.ellipse(x + dx * rr, yy + dy * rr, rr * s, rr * s * 0.62, 0, 0, TAU); ctx.fill(); };
    ctx.save();
    blob(0, 0.12, 1.05, F.dark, 0.3 * k); blob(-0.5, 0, 0.7, F.dark, 0.26 * k); blob(0.55, -0.05, 0.62, F.dark, 0.24 * k);
    blob(0, 0, 0.92, F.main, 0.48 * k); blob(-0.45, -0.08, 0.6, F.main, 0.4 * k); blob(0.5, -0.12, 0.52, F.main, 0.36 * k);
    ctx.globalCompositeOperation = 'lighter';
    blob(-0.15, -0.2, 0.34, F.alt || F.core, 0.3 * k);
    ctx.restore();
  } });
}
/** Star sparkles flying off a point. */
function sparks(world, x, y, n, F, spread = 60, life = 0.5) {
  const bits = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, sp = 40 + Math.random() * spread;
    bits.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 40, s: 4 + Math.random() * 5, r: Math.random() * TAU });
  }
  spawnEffect(world, { x, y, life, update(e, w, dt) { for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 220 * dt; b.r += dt * 6; } },
    render(e, ctx) {
      const k = 1 - e.t / e.life;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const b of bits) {
        ctx.fillStyle = rgba(F.core, 0.9 * k); starPath(ctx, b.x, b.y, b.s * k + 1.5, 0.35, 4, b.r); ctx.fill();
        ctx.fillStyle = rgba(F.main, 0.5 * k); starPath(ctx, b.x, b.y, b.s * 1.8 * k + 2, 0.3, 4, b.r + 0.5); ctx.fill();
      }
      ctx.restore();
    } });
}
/** A cracked elemental ring painted on the floor. */
function groundRing(ctx, x, y, r, F, k, cracks = 10, ph = 0) {
  if (k <= 0.01) return;
  ctx.save();
  ctx.strokeStyle = rgba(F.dark, 0.8 * k); ctx.lineWidth = 13;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(F.main, 0.95 * k); ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, TAU); ctx.stroke();
  for (let i = 0; i < cracks; i++) {
    const a = ph + (i * TAU) / cracks, c = Math.cos(a), s = Math.sin(a) * 0.6;
    ctx.strokeStyle = rgba(F.dark, 0.75 * k); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x + c * r * 0.82, y + s * r * 0.82); ctx.lineTo(x + c * r * 1.14, y + s * r * 1.14); ctx.stroke();
    ctx.strokeStyle = rgba(F.main, 0.8 * k); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x + c * r * 0.84, y + s * r * 0.84); ctx.lineTo(x + c * r * 1.1, y + s * r * 1.1); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(F.core, 0.5 * k); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.95, r * 0.57, 0, 0, TAU); ctx.stroke();
  glow(ctx, x, y, r * 0.5, F.main, 0.18 * k);
  ctx.restore();
}
/** The caster's own glow as a spell leaves it. */
function castFlash(world, p, F, size = 1) {
  const x = p.x, y = chestY(p);
  spawnEffect(world, { x, y, life: 0.28, render(e, ctx) {
    const k = fade(e), r = 46 * size * (0.7 + 0.5 * (e.t / e.life));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, r * 1.7, F.main, 0.55 * k);
    ctx.fillStyle = rgba(F.core, 0.7 * k); starPath(ctx, x, y, r * 0.5, 0.3, 4, e.t * 6); ctx.fill();
    ctx.restore();
  } });
  sparks(world, x, y, 5, F, 50, 0.4);
}
/** One flying head of element (used by bolt / orb / spray / chain ends). */
function flyer(world, p, x, y, z, angle, b, F, el, size, onHit) {
  const q = world.add(new HeroProjectile({ x, y, z, angle, team: p.team || 'player', source: p, style: 'orb',
    speed: b.speed, dmg: b.dmg, color: F.main, core: F.core, glow: 90 * size, radius: 14 * size, size,
    pierce: b.pierce || 0, life: b.range / b.speed, kind: el, onHit }));
  q.render = function render(ctx) {
    const xx = this.x, yy = this.y - this.z, r = 13 * size;
    ctx.save();
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(F.main, 0.3 * k); ctx.beginPath(); ctx.arc(tx, ty, r * 0.9 * k + 1, 0, TAU); ctx.fill(); });
    ctx.translate(xx, yy); ctx.rotate(Math.atan2(this.vy, this.vx));
    elemHead(ctx, el, r, F, 1, this.age);
    ctx.restore();
  };
  return q;
}

// ================================================================== the moves
const MOVES = {};

// ---- bolt: the plain elemental shot (the basic attack of every Bitmon)
MOVES.bolt = (world, p, aim, b) => {
  const F = FX(p), m = handPos(p, aim.angle);
  flyer(world, p, m.x, m.y, m.z, aim.angle, b, F, p.hero.element, 0.9,
    (w, t, pr) => { impactFx(w, pr.x, pr.y - pr.z, F.main, 0.7); sparks(w, pr.x, pr.y - pr.z, 5, F, 60, 0.4); });
  castFlash(world, p, F, 0.7);
  sfx(world, snd(p), p.x, { vol: 0.35, pitch: 1.5 + Math.random() * 0.2 });
};

// ---- orb: slow, heavy, pierces, bursts on every hit
MOVES.orb = (world, p, aim, b) => {
  const F = FX(p), m = handPos(p, aim.angle);
  flyer(world, p, m.x, m.y, m.z, aim.angle, Object.assign({ pierce: 3 }, b), F, p.hero.element, 2.1,
    (w, t, pr) => { impactFx(w, pr.x, pr.y - pr.z, F.main, 1); sparks(w, pr.x, pr.y - pr.z, 9, F, 90); dust(w, pr.x, pr.y, 30, F); });
  castFlash(world, p, F, 1.2);
  world.shake(3, 0.12);
  sfx(world, snd(p), p.x, { vol: 0.7, pitch: 1.05 });
};

// ---- beam: an instant lance that pierces everything on the line
MOVES.beam = (world, p, aim, b) => {
  const F = FX(p), x0 = p.x, y0 = chestY(p), len = b.range || 620;
  const x1 = x0 + Math.cos(aim.angle) * len, y1 = y0 + Math.sin(aim.angle) * len * 0.75;
  for (const t of hitLine(world, p, x0, y0, x1, y1, b.width || 110, b.dmg, { knockback: 50 })) {
    impactFx(world, t.x, t.y - t.height * 0.45, F.main, 0.9); sparks(world, t.x, t.y - t.height * 0.5, 6, F, 70);
  }
  spawnEffect(world, { x: x0, y: y0, life: 0.42, render(e, ctx) {
    const k = fade(e), grow = Math.min(1, e.t * 9), w = (b.width || 110) * 0.3 * (0.6 + 0.4 * k);
    const ex = x0 + (x1 - x0) * grow, ey = y0 + (y1 - y0) * grow;
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(F.dark, 0.55 * k); ctx.lineWidth = w * 2.2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = rgba(F.main, 0.95 * k); ctx.lineWidth = w * 1.5;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(F.core, 0.85 * k); ctx.lineWidth = w * 0.45;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
    glow(ctx, ex, ey, 110, F.main, 0.6 * k);
    ctx.fillStyle = rgba(F.core, 0.8 * k); starPath(ctx, ex, ey, 50 * k + 10, 0.3, 4, e.t * 5); ctx.fill();
    ctx.restore();
  } });
  for (let i = 1; i <= 5; i++) { const u = i / 6; spawnEffect(world, { x: x0, y: y0, life: 0.02 * i, end(e, w) { dust(w, x0 + (x1 - x0) * u, p.y + (y1 - y0) * u * 0.3, 22, F, 0.4, 14); } }); }
  castFlash(world, p, F, 1.3);
  world.shake(5, 0.16);
  sfx(world, snd(p), p.x, { vol: 0.8, pitch: 0.95 });
};

// ---- pillars: spikes punch out of the floor in a line
function onePillar(world, p, x, y, r, dmg, F) {
  for (const t of hitCircle(world, p, x, y, r, dmg, { knockback: 30 })) impactFx(world, t.x, t.y - t.height * 0.45, F.main, 0.8);
  dust(world, x, y, r * 0.9, F, 0.5, 14);
  sparks(world, x, y - r, 6, F, 60);
  sfx(world, snd(p), x, { vol: 0.5, pitch: 1 + Math.random() * 0.3 });
  spawnEffect(world, { x, y, life: 0.55,
    ground(e, ctx) { groundRing(ctx, x, y, r * (0.7 + 0.5 * ease(Math.min(1, e.t * 5))), F, fade(e), 7, x * 0.01); },
    render(e, ctx) {
      const k = fade(e), h = r * 2.4 * ease(Math.min(1, e.t * 6));
      ctx.save();
      ctx.fillStyle = rgba(F.dark, 0.95 * k);
      ctx.beginPath(); ctx.moveTo(x - r * 0.62, y + 4); ctx.lineTo(x - r * 0.3, y - h * 0.72); ctx.lineTo(x, y - h); ctx.lineTo(x + r * 0.3, y - h * 0.72); ctx.lineTo(x + r * 0.62, y + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(F.main, 0.98 * k);
      ctx.beginPath(); ctx.moveTo(x - r * 0.46, y); ctx.lineTo(x - r * 0.2, y - h * 0.72); ctx.lineTo(x, y - h * 0.9); ctx.lineTo(x + r * 0.2, y - h * 0.72); ctx.lineTo(x + r * 0.46, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(F.alt || F.core, 0.75 * k);
      ctx.beginPath(); ctx.moveTo(x - r * 0.12, y); ctx.lineTo(x - r * 0.06, y - h * 0.8); ctx.lineTo(x + r * 0.1, y - h * 0.6); ctx.lineTo(x + r * 0.16, y); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y - h * 0.55, r * 1.6, F.main, 0.5 * k);
      ctx.fillStyle = rgba(F.core, 0.8 * k); starPath(ctx, x, y - h, 16 * k + 5, 0.33, 4, 0.3); ctx.fill();
      ctx.restore();
    } });
}
MOVES.pillars = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 3, step = (b.range || 480) / n;
  castFlash(world, p, F, 1.1);
  for (let i = 0; i < n; i++) {
    const d = step * (i + 1), x = p.x + Math.cos(aim.angle) * d, y = p.y + Math.sin(aim.angle) * d * 0.6;
    spawnEffect(world, { x, y, life: 0.09 * i + 0.01, end(e, w) { onePillar(w, p, x, y, (b.width || 120) * 0.5, b.dmg, F); } });
  }
  world.shake(4, 0.18);
};

// ---- nova: a ring bursts out of the Bitmon itself
MOVES.nova = (world, p, aim, b) => {
  const F = FX(p), x = p.x, y = p.y, R = b.r || 240;
  for (const t of hitCircle(world, p, x, y, R, b.dmg, { knockback: b.knockback || 120 })) {
    impactFx(world, t.x, t.y - t.height * 0.45, F.main, 1); sparks(world, t.x, t.y - t.height * 0.5, 7, F, 80);
  }
  const petals = [];
  for (let i = 0; i < 10; i++) petals.push({ a: (i * TAU) / 10 + Math.random() * 0.2, L: 26 + Math.random() * 16 });
  spawnEffect(world, { x, y, life: 0.6,
    ground(e, ctx) { groundRing(ctx, x, y, R * ease(Math.min(1, e.t * 2.4)), F, fade(e), 14, e.t * 2); },
    render(e, ctx) {
      const k = fade(e), u = ease(Math.min(1, e.t * 2.4)), r = R * u;
      ctx.save();
      for (const q of petals) shard(ctx, x + Math.cos(q.a) * r * 0.85, y + Math.sin(q.a) * r * 0.85 * 0.6 - 16, q.a, q.L, q.L * 0.45, F, k);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.main, 0.85 * k); ctx.lineWidth = 16 * (1 - u) + 5;
      ctx.beginPath(); ctx.ellipse(x, y - 16, r, r * 0.6, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(F.core, 0.6 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y - 16, r * 0.88, r * 0.53, 0, 0, TAU); ctx.stroke();
      glow(ctx, x, y - 24, r * 0.7, F.main, 0.4 * k);
      ctx.fillStyle = rgba(F.core, 0.5 * k); starPath(ctx, x, y - 26, 60 * (1 - u) + 14, 0.3, 4, e.t * 5); ctx.fill();
      ctx.restore();
    } });
  for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; dust(world, x + Math.cos(a) * R * 0.6, y + Math.sin(a) * R * 0.4, 34, F, 0.55, 22); }
  castFlash(world, p, F, 1.6);
  world.shake(7, 0.26);
  sfx(world, snd(p), p.x, { vol: 0.9, pitch: 0.9 });
};

// ---- wisps: homing lights that chase the nearest foes
MOVES.wisps = (world, p, aim, b) => {
  const F = FX(p);
  castFlash(world, p, F, 1.2);
  for (let i = 0; i < (b.n || 3); i++) {
    const a0 = aim.angle + (i - 1) * 0.5;
    const w = { x: p.x, y: chestY(p), vx: Math.cos(a0) * b.speed, vy: Math.sin(a0) * b.speed * 0.7, trail: [] };
    spawnEffect(world, { x: w.x, y: w.y, life: b.life || 2.2,
      update(e, world2, dt) {
        let best = null, bd = 1e9;
        for (const t of foesOf(world2, p)) { const d = Math.hypot(t.x - w.x, t.y - w.y); if (d < bd) { bd = d; best = t; } }
        if (best) {
          const want = Math.atan2((best.y - best.height * 0.4 - w.y) * 1.3, best.x - w.x), cur = Math.atan2(w.vy, w.vx);
          const d = ((want - cur + Math.PI * 3) % TAU) - Math.PI;
          const a = cur + Math.max(-(b.turn || 5) * dt, Math.min((b.turn || 5) * dt, d));
          w.vx = Math.cos(a) * b.speed; w.vy = Math.sin(a) * b.speed * 0.7;
        }
        w.x += w.vx * dt; w.y += w.vy * dt; e.x = w.x; e.y = w.y + 1;
        w.trail.push(w.x, w.y); if (w.trail.length > 26) w.trail.splice(0, 2);
        for (const t of foesOf(world2, p)) {
          if (Math.hypot(t.x - w.x, t.y - t.height * 0.4 - w.y) > (t.radius || 30) + 18) continue;
          hitCircle(world2, p, w.x, w.y, 26, b.dmg, { knockback: 20 });
          impactFx(world2, t.x, t.y - t.height * 0.45, F.main, 0.8); sparks(world2, w.x, w.y, 7, F, 70);
          e.t = e.life; break;
        }
      },
      render(e, ctx) {
        const k = fade(e), n = w.trail.length / 2;
        ctx.save(); ctx.lineCap = 'round';
        for (let j = 1; j < n; j++) {
          const kk = j / n;
          ctx.strokeStyle = rgba(F.main, 0.45 * kk * k); ctx.lineWidth = 13 * kk + 1;
          ctx.beginPath(); ctx.moveTo(w.trail[(j - 1) * 2], w.trail[(j - 1) * 2 + 1]); ctx.lineTo(w.trail[j * 2], w.trail[j * 2 + 1]); ctx.stroke();
        }
        ctx.translate(w.x, w.y); ctx.rotate(Math.atan2(w.vy, w.vx));
        elemHead(ctx, p.hero.element, 13, F, k, e.t);
        ctx.restore();
      } });
  }
  sfx(world, snd(p), p.x, { vol: 0.6, pitch: 1.3 });
};

// ---- orbit: blades circle the Bitmon and cut whatever comes close
MOVES.orbit = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 4, R = b.r || 150;
  const hitAt = new Map();
  castFlash(world, p, F, 1.3);
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur || 6,
    update(e, w, dt) {
      e.x = p.x; e.y = p.y;
      const ph = e.t * (b.spin || 3);
      for (let i = 0; i < n; i++) {
        const a = ph + (i * TAU) / n, bx = p.x + Math.cos(a) * R, by = p.y + Math.sin(a) * R * 0.6;
        for (const t of foesOf(w, p)) {
          if (Math.hypot(t.x - bx, t.y - t.height * 0.4 - by) > (t.radius || 30) + 26) continue;
          if ((hitAt.get(t) || 0) > e.t) continue;
          hitAt.set(t, e.t + (b.gap || 0.6));
          hitCircle(w, p, bx, by, 24, b.dmg, { knockback: 30 });
          impactFx(w, t.x, t.y - t.height * 0.45, F.main, 0.7); sparks(w, bx, by, 5, F, 60, 0.4);
        }
      }
    },
    render(e, ctx) {
      const k = fade(e), ph = e.t * (b.spin || 3);
      ctx.save();
      for (let i = 0; i < n; i++) {
        const a = ph + (i * TAU) / n, bx = p.x + Math.cos(a) * R, by = p.y + Math.sin(a) * R * 0.6 - 26;
        ctx.save(); ctx.translate(bx, by); ctx.rotate(a + Math.PI / 2);
        elemHead(ctx, p.hero.element, 15, F, k, e.t + i);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.main, 0.25 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 26, R, R * 0.6, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    } });
  sfx(world, snd(p), p.x, { vol: 0.7, pitch: 1.15 });
};

// ---- chain: a bolt that jumps from foe to foe
MOVES.chain = (world, p, aim, b) => {
  const F = FX(p), jumps = b.n || 4, R = b.r || 300;
  const pts = [{ x: p.x, y: chestY(p) }];
  const done = new Set();
  let from = { x: p.x, y: chestY(p) };
  for (let i = 0; i < jumps; i++) {
    let best = null, bd = R;
    for (const t of foesOf(world, p)) {
      if (done.has(t)) continue;
      const d = Math.hypot(t.x - from.x, t.y - t.height * 0.4 - from.y);
      if (d < bd) { bd = d; best = t; }
    }
    if (!best) break;
    done.add(best);
    const at = { x: best.x, y: best.y - best.height * 0.45 };
    pts.push(at);
    hitCircle(world, p, best.x, best.y, 24, b.dmg, { knockback: 16 });
    impactFx(world, at.x, at.y, F.main, 0.9); sparks(world, at.x, at.y, 7, F, 70);
    from = at;
  }
  spawnEffect(world, { x: p.x, y: p.y, life: 0.4, render(e, ctx) {
    const k = fade(e);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const jag = (x0, y0, x1, y1, w, col, a) => {
      ctx.strokeStyle = rgba(col, a * k); ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x0, y0);
      const n = 5;
      for (let i = 1; i < n; i++) {
        const u = i / n, px = x0 + (x1 - x0) * u, py = y0 + (y1 - y0) * u, off = (Math.random() - 0.5) * 26;
        ctx.lineTo(px - (y1 - y0) / 500 * off * 10 + off * 0.3, py + off);
      }
      ctx.lineTo(x1, y1); ctx.stroke();
    };
    for (let i = 1; i < pts.length; i++) {
      jag(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, 12, F.dark, 0.6);
      jag(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, 7, F.main, 0.95);
      ctx.globalCompositeOperation = 'lighter';
      jag(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, 2.5, F.core, 0.9);
      ctx.globalCompositeOperation = 'source-over';
      glow(ctx, pts[i].x, pts[i].y, 70, F.main, 0.5 * k);
    }
    ctx.restore();
  } });
  castFlash(world, p, F, 1.1);
  sfx(world, snd(p), p.x, { vol: 0.75, pitch: 1.25 });
};

// ---- spray: a wide cone of small elemental shots
MOVES.spray = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 7, spread = (b.spread || 60) * (Math.PI / 180), m = handPos(p, aim.angle);
  for (let i = 0; i < n; i++) {
    const a = aim.angle + ((i / (n - 1)) - 0.5) * spread;
    flyer(world, p, m.x, m.y, m.z, a, b, F, p.hero.element, 0.75,
      (w, t, pr) => { impactFx(w, pr.x, pr.y - pr.z, F.main, 0.6); sparks(w, pr.x, pr.y - pr.z, 3, F, 50, 0.35); });
  }
  castFlash(world, p, F, 1.3);
  world.shake(3, 0.12);
  sfx(world, snd(p), p.x, { vol: 0.75, pitch: 1.05 });
};

// ---- meteor: one huge boulder of element falls on the aimed spot
MOVES.meteor = (world, p, aim, b) => {
  const F = FX(p), cx = aim && aim.x != null ? aim.x : p.x + 260, cy = aim && aim.y != null ? aim.y : p.y, R = b.r || 190;
  castFlash(world, p, F, 1.6);
  spawnEffect(world, { x: cx, y: cy, life: b.fall || 0.75,
    ground(e, ctx) { groundRing(ctx, cx, cy, R * (0.5 + 0.5 * (e.t / e.life)), F, 0.8, 12, e.t * 3); },
    render(e, ctx) {
      const u = e.t / e.life, drop = (1 - ease(u)) * 760;
      ctx.save(); ctx.translate(cx, cy - drop); ctx.rotate(e.t * 4);
      elemHead(ctx, p.hero.element, 44, F, 1, e.t);
      ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.main, 0.4); ctx.lineWidth = 26;
      ctx.beginPath(); ctx.moveTo(cx, cy - drop - 220); ctx.lineTo(cx, cy - drop); ctx.stroke();
      ctx.restore();
    },
    end(e, w) {
      for (const t of hitCircle(w, p, cx, cy, R, b.dmg, { knockback: b.knockback || 140, stun: b.stun || 0.4 })) {
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1.2); sparks(w, t.x, t.y - t.height * 0.5, 9, F, 110);
      }
      for (let i = 0; i < 7; i++) { const a = Math.random() * TAU, d = Math.random() * R; dust(w, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, 46, F, 0.6, 26); }
      spawnEffect(w, { x: cx, y: cy, life: 0.6, ground(e2, ctx) { groundRing(ctx, cx, cy, R * (1 + e2.t), F, fade(e2), 14, 0); } });
      w.shake(10, 0.35);
      sfx(w, snd(p), cx, { vol: 1, pitch: 0.75 });
    } });
};

// ---- rain: shards fall over a circle
MOVES.rain = (world, p, aim, b) => {
  const F = FX(p);
  const cx = aim && aim.x != null ? aim.x : p.x, cy = aim && aim.y != null ? aim.y : p.y;
  let left = b.shards || 14;
  spawnEffect(world, { x: cx, y: cy, life: b.dur || 2.4,
    ground(e, ctx) { const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 3); groundRing(ctx, cx, cy, b.r || 260, F, 0.55 * k, 16, e.t); },
    update(e, w, dt) {
      if (left <= 0 || Math.random() > (dt * (b.shards || 14) * 1.6) / (b.dur || 2.4)) return;
      left--;
      const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * (b.r || 260);
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.6;
      spawnEffect(w, { x, y, life: 0.42, render(e2, ctx) {
        const t = e2.t / e2.life, drop = (1 - ease(t)) * 300;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(F.main, 0.5 * (1 - t)); ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(x, y - drop - 60); ctx.lineTo(x, y - drop); ctx.stroke();
        ctx.restore();
        ctx.save(); ctx.translate(x, y - drop); ctx.rotate(Math.PI / 2);
        elemHead(ctx, p.hero.element, 15, F, 1, e2.t);
        ctx.restore();
      }, end(e2, w2) {
        for (const t of hitCircle(w2, p, x, y, b.hitR || 90, b.dmg, { knockback: 24 })) impactFx(w2, t.x, t.y - t.height * 0.45, F.main, 0.8);
        dust(w2, x, y, 40, F, 0.5, 18); sparks(w2, x, y - 10, 7, F, 80);
        spawnEffect(w2, { x, y, life: 0.5, ground(e3, ctx) { groundRing(ctx, x, y, (b.hitR || 90) * (0.5 + e3.t), F, fade(e3), 6, 0); } });
        sfx(w2, snd(p), x, { vol: 0.35, pitch: 1.2 + Math.random() * 0.4 });
      } });
    } });
  castFlash(world, p, F, 1.6);
  world.shake(5, 0.3);
};

// ---- zone: a rune field that keeps hurting and slowing
MOVES.zone = (world, p, aim, b) => {
  const F = FX(p);
  const cx = aim && aim.x != null ? aim.x : p.x, cy = aim && aim.y != null ? aim.y : p.y, R = b.r || 230;
  const motes = [];
  for (let i = 0; i < 16; i++) motes.push({ a: Math.random() * TAU, d: Math.random() * R, z: Math.random() * 90, s: 3 + Math.random() * 4, v: 20 + Math.random() * 40 });
  let tick = 0;
  spawnEffect(world, { x: cx, y: cy, life: b.dur || 6,
    ground(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3);
      groundRing(ctx, cx, cy, R, F, 0.85 * k, 16, e.t * 0.6);
      ctx.save();
      ctx.fillStyle = rgba(F.main, 0.16 * k);
      ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.97, R * 0.58, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.alt || F.core, 0.5 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.55, R * 0.33, 0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = -e.t * 0.7 + (i * TAU) / 6;
        ctx.fillStyle = rgba(F.core, 0.6 * k);
        starPath(ctx, cx + Math.cos(a) * R * 0.78, cy + Math.sin(a) * R * 0.47, 10, 0.35, 4, a); ctx.fill();
      }
      ctx.restore();
    },
    render(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        const x = cx + Math.cos(m.a) * m.d, y = cy + Math.sin(m.a) * m.d * 0.6 - m.z;
        ctx.fillStyle = rgba(F.core, 0.75 * k); starPath(ctx, x, y, m.s, 0.35, 4, e.t * 2 + m.a); ctx.fill();
        glow(ctx, x, y, m.s * 5, F.main, 0.3 * k);
      }
      ctx.restore();
    },
    update(e, w, dt) {
      for (const m of motes) { m.z += m.v * dt; m.a += dt * 0.4; if (m.z > 150) { m.z = 0; m.d = Math.random() * R; m.a = Math.random() * TAU; } }
      tick -= dt;
      if (tick > 0) return;
      tick = b.tick || 0.5;
      const hs = hitCircle(w, p, cx, cy, R, b.dmg, { slow: { amt: b.slow || 0.35, t: (b.tick || 0.5) + 0.3 } });
      for (const t of hs) { impactFx(w, t.x, t.y - t.height * 0.45, F.main, 0.5); sparks(w, t.x, t.y - t.height * 0.5, 3, F, 40, 0.4); }
      if (hs.length) sfx(w, snd(p), cx, { vol: 0.3, pitch: 1.4 });
    } });
  castFlash(world, p, F, 1.7);
  world.shake(4, 0.25);
};

// ---- ring: an expanding shockwave with a stun
MOVES.ring = (world, p, aim, b) => {
  const F = FX(p), x = p.x, y = p.y, hit = new Set();
  const riders = [];
  for (let i = 0; i < 12; i++) riders.push({ a: (i * TAU) / 12 + Math.random() * 0.2, r: Math.random() * TAU, L: 14 + Math.random() * 10 });
  spawnEffect(world, { x, y, life: b.dur || 0.7,
    ground(e, ctx) { const k = e.t / e.life; groundRing(ctx, x, y, (b.r || 420) * k, F, Math.min(1, (1 - k) * 3), 14, e.t * 2); },
    render(e, ctx) {
      const k = e.t / e.life, r = (b.r || 420) * k, a = Math.min(1, (1 - k) * 3);
      ctx.save();
      for (const q of riders) {
        const px = x + Math.cos(q.a) * r, py = y + Math.sin(q.a) * r * 0.6 - 10 - 30 * Math.sin(Math.PI * k);
        shard(ctx, px, py, q.r + e.t * 5, q.L, q.L * 0.5, F, a);
      }
      ctx.strokeStyle = rgba(F.dark, 0.5 * a); ctx.lineWidth = 22 * a + 7;
      ctx.beginPath(); ctx.ellipse(x, y - 14, r, r * 0.6, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(F.main, 0.9 * a); ctx.lineWidth = 15 * a + 4;
      ctx.beginPath(); ctx.ellipse(x, y - 14, r, r * 0.6, 0, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.core, 0.5 * a); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y - 14, r * 0.93, r * 0.56, 0, 0, TAU); ctx.stroke();
      glow(ctx, x, y - 20, r * 0.55, F.main, 0.22 * a);
      ctx.restore();
    },
    update(e, w, dt) {
      const r = (b.r || 420) * (e.t / e.life);
      if (Math.random() < dt * 24) dust(w, x + (Math.random() - 0.5) * r * 2, y + (Math.random() - 0.5) * r * 1.2, 26, F, 0.5, 18);
      for (const t of hitCircle(w, p, x, y, r, 0, { team: p.team })) {
        if (hit.has(t)) continue;
        hit.add(t);
        hitCircle(w, p, t.x, t.y, 10, b.dmg, { knockback: b.knockback || 150, stun: b.stun || 0.6 });
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1); sparks(w, t.x, t.y - t.height * 0.5, 8, F, 90);
      }
    } });
  dust(world, x, y, 70, F, 0.6, 26);
  world.shake(9, 0.4);
  sfx(world, snd(p), p.x, { vol: 1, pitch: 0.7 });
};


// ================================================================== MUDMON's own set (b001, user 2026-11-17)
// Drawn art: assets/img/skills/mud_thorn_0..2 + mud_rock_0..2 (Codex, see assets/src/bitmon_kit/README). When a piece of
// art is missing the move still plays - it falls back to the painted shape - so the kit never breaks.
const art = (id) => (assets.has(id) ? id : null);

// ---- thorns: faint glowing earth thorns stab UP out of the ground in a fan ahead ("ปรับหนามให้จาง เรืองแสงแทงขึ้นมาเป็นดิน")
MOVES.thorns = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 7, reach = b.range || 420, spread = (b.spread || 70) * (Math.PI / 180);
  castFlash(world, p, F, 1.2);
  for (let i = 0; i < n; i++) {
    // a real fan: every thorn sits at its own angle AND its own distance, so they never stack on one spot
    const u = i / (n - 1), a = aim.angle + (u - 0.5) * spread, d = reach * (0.42 + 0.58 * (0.5 + 0.5 * Math.cos((u - 0.5) * Math.PI)));
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d * 0.6;
    const wait = 0.05 + 0.04 * i, big = i % 3;
    spawnEffect(world, { x, y, life: wait, end(e, w) {
      for (const t of hitCircle(w, p, x, y, b.hitR || 72, b.dmg, { knockback: 40 })) {
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 0.8); sparks(w, t.x, t.y - t.height * 0.5, 5, F, 60);
      }
      dust(w, x, y, 26, F, 0.45, 12);
      sfx(w, snd(p), x, { vol: 0.4, pitch: 1.1 + Math.random() * 0.3 });
      spawnEffect(w, { x, y, life: 0.7,
        ground(e2, ctx) { groundRing(ctx, x, y, (b.hitR || 72) * (0.32 + 0.22 * Math.min(1, e2.t * 6)), F, fade(e2) * 0.35, 5, x * 0.02); },
        render(e2, ctx) {
          const k = fade(e2), up = ease(Math.min(1, e2.t * 7)), h = (70 + big * 26) * up;
          const img = art('skills/mud_thorn_' + big);
          ctx.save();
          ctx.globalAlpha = 0.55 * k;   // FAINT, like the user asked - the glow does the work, not the body
          if (img) drawSprite(ctx, img, x, y - h * 0.5, { h, alpha: 0.6 * k });
          else {
            ctx.fillStyle = rgba(F.main, 0.5 * k);
            ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x - 5, y - h); ctx.lineTo(x + 6, y - h * 0.86); ctx.lineTo(x + 17, y); ctx.closePath(); ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, x, y - h * 0.6, 54, F.main, 0.5 * k);
          ctx.strokeStyle = rgba(F.core, 0.75 * k); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 2, y - h * 0.95); ctx.stroke();
          ctx.fillStyle = rgba(F.core, 0.85 * k); starPath(ctx, x + 2, y - h, 13, 0.32, 4, e2.t * 4); ctx.fill();
          ctx.restore();
        } });
    } });
  }
  world.shake(4, 0.2);
};

// ---- rockfall: clear glowing boulders drop on the aimed spot ("วาดก้อนหินตกลงมาเรืองแสง ใส")
/** A rock BURSTING on the ground: white flash, a shockwave ring, chunks thrown out, a dust cloud and a glowing crater. */
function rockBurst(world, p, x, y, F, r) {
  // the flash + shockwave
  spawnEffect(world, { x, y, life: 0.45,
    ground(e, ctx) {
      const k = fade(e), u = ease(Math.min(1, e.t * 3));
      groundRing(ctx, x, y, r * (0.45 + 0.85 * u), F, k, 10, x * 0.03);
      ctx.save();   // scorched crater
      ctx.fillStyle = rgba(F.dark, 0.3 * k);
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.55, r * 0.33, 0, 0, TAU); ctx.fill();
      ctx.restore();
    },
    render(e, ctx) {
      const k = fade(e), u = ease(Math.min(1, e.t * 3.4));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y - 18, r * (1.2 + u * 0.9), F.main, 0.5 * k * (1 - u * 0.5));
      glow(ctx, x, y - 14, r * 0.55, F.alt || F.core, 0.3 * k * (1 - u));
      // the dome of the blast
      ctx.strokeStyle = rgba(F.core, 0.7 * k * (1 - u)); ctx.lineWidth = 7 * (1 - u) + 2;
      ctx.beginPath(); ctx.ellipse(x, y - 10, r * (0.6 + u), r * (0.42 + u * 0.7), 0, Math.PI, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(F.main, 0.85 * k * (1 - u)); ctx.lineWidth = 12 * (1 - u) + 3;
      ctx.beginPath(); ctx.ellipse(x, y - 6, r * (0.5 + u * 1.1), r * (0.3 + u * 0.72), 0, Math.PI, TAU); ctx.stroke();
      ctx.fillStyle = rgba(F.core, 0.9 * k * (1 - u * 1.4 > 0 ? 1 - u * 1.4 : 0));
      starPath(ctx, x, y - 16, r * 0.9 * (1 - u) + 10, 0.3, 4, e.t * 6); ctx.fill();
      ctx.restore();
    } });
  // chunks thrown out of the hole
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = 220 + Math.random() * 260;
    const q = { x, y, vx: Math.cos(a) * sp * 0.8, vy: Math.sin(a) * sp, r: Math.random() * TAU, L: 10 + Math.random() * 14 };
    spawnEffect(world, { x, y, life: 0.55, update(e, w, dt) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 900 * dt; q.r += dt * 10; },
      render(e, ctx) { shard(ctx, q.x, q.y, q.r, q.L, q.L * 0.5, F, fade(e)); } });
  }
  for (let i = 0; i < 3; i++) dust(world, x + (Math.random() - 0.5) * r, y + (Math.random() - 0.5) * r * 0.5, 34 + Math.random() * 18, F, 0.6, 24);
  sparks(world, x, y - 18, 10, F, 110);
}

// ---- rockfall: clear glowing boulders of every shape drop on the aimed spot and BURST on the floor
// (user 2026-11-17: "วาดหินตกลงมาเพิ่มหลากหลายรูปแบบ ไม่ใช้ก้อนเดิม ตกแล้วมีระเบิดที่พื้น")
MOVES.rockfall = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 6, R = b.r || 230;
  const cx = aim && aim.x != null ? aim.x : p.x + 260, cy = aim && aim.y != null ? aim.y : p.y;
  // how many rock pictures there are (assets/img/skills/mud_rock_N, drawn by Codex): never the same one twice in a row
  let kinds = 0;
  while (art('skills/mud_rock_' + kinds)) kinds++;
  const bag = [];
  for (let i = 0; i < Math.max(1, kinds); i++) bag.push(i);
  for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  castFlash(world, p, F, 1.4);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.6;
    const kind = bag.length ? bag[i % bag.length] : 0, size = 54 + (i % 3) * 16, spin = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 3);
    spawnEffect(world, { x, y, life: 0.1 * i + 0.02, end(e, w) {
      spawnEffect(w, { x, y, life: 0.5,
        ground(e2, ctx) {   // the shadow growing on the floor as it comes down: you can tell where it will hit
          const u = e2.t / e2.life;
          ctx.save();
          ctx.fillStyle = rgba(F.dark, 0.18 + 0.3 * u);
          ctx.beginPath(); ctx.ellipse(x, y, (b.hitR || 90) * (0.25 + 0.3 * u), (b.hitR || 90) * (0.15 + 0.18 * u), 0, 0, TAU); ctx.fill();
          ctx.restore();
        },
        render(e2, ctx) {
          const u = e2.t / e2.life, drop = (1 - ease(u)) * 540;
          const img = art('skills/mud_rock_' + kind);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';   // the streak it falls on: a thin tapered trail, not a white bar
          for (let q = 0; q < 3; q++) {
            ctx.strokeStyle = rgba(q === 0 ? F.core : F.main, (0.16 - q * 0.04) * (1 - u * 0.5));
            ctx.lineWidth = 3 + q * 5;
            ctx.beginPath(); ctx.moveTo(x, y - drop - (60 + q * 55)); ctx.lineTo(x, y - drop - 6); ctx.stroke();
          }
          ctx.globalCompositeOperation = 'source-over';
          ctx.save(); ctx.translate(x, y - drop); ctx.rotate(e2.t * spin + kind);
          if (img) drawSprite(ctx, img, 0, 0, { h: size, alpha: 0.78 });
          else elemHead(ctx, 'earth', size * 0.34, F, 0.85, e2.t);
          ctx.restore();
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, x, y - drop, size * 1.4, F.main, 0.5);
          ctx.restore();
        },
        end(e2, w2) {
          for (const t of hitCircle(w2, p, x, y, b.hitR || 90, b.dmg, { knockback: 60 })) {
            impactFx(w2, t.x, t.y - t.height * 0.45, F.main, 0.9); sparks(w2, t.x, t.y - t.height * 0.5, 7, F, 80);
          }
          rockBurst(w2, p, x, y, F, b.hitR || 90);   // the blast on the floor
          w2.shake(5, 0.16);
          sfx(w2, snd(p), x, { vol: 0.55, pitch: 0.85 + Math.random() * 0.35 });
        } });
    } });
  }
};

// ---- dashcrack: a fast rush that circles the spot and leaves the ground split open ("พุ่งแบบเร็วรอบๆ แผ่นดินแตก")
MOVES.dashcrack = (world, p, aim, b) => {
  const F = FX(p), R = b.r || 190, laps = b.laps || 1.25, dur = b.dur || 0.55;
  const x0 = p.x, y0 = p.y, a0 = aim.angle;
  const hit = new Set();
  p.invuln = Math.max(p.invuln || 0, dur);
  castFlash(world, p, F, 1.2);
  const path = [];
  spawnEffect(world, { x: x0, y: y0, life: dur,
    update(e, w, dt) {
      const u = e.t / e.life, a = a0 + u * TAU * laps;
      p.x = x0 + Math.cos(a) * R; p.y = y0 + Math.sin(a) * R * 0.6;
      p.vx = -Math.sin(a) * 900; p.vy = Math.cos(a) * 540; p.moving = true; p.dashing = Math.max(p.dashing || 0, 0.1);
      path.push(p.x, p.y); if (path.length > 60) path.splice(0, 2);
      if (Math.random() < dt * 30) dust(w, p.x, p.y, 24, F, 0.45, 14);
      for (const t of foesOf(w, p)) {
        if (hit.has(t)) continue;
        if (Math.hypot(t.x - p.x, t.y - p.y) > (t.radius || 30) + 56) continue;
        hit.add(t);
        hitCircle(w, p, t.x, t.y, 30, b.dmg, { knockback: b.knockback || 90 });
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1); sparks(w, t.x, t.y - t.height * 0.5, 8, F, 90);
      }
    },
    ground(e, ctx) {
      const k = Math.min(1, (1 - e.t / e.life) * 2 + 0.4), u = e.t / e.life;
      groundRing(ctx, x0, y0, R, F, 0.7 * k, 18, e.t * 2);
      ctx.save();   // the split ground along the rush
      ctx.lineCap = 'round';
      for (let i = 2; i < path.length / 2; i++) {
        const kk = i / (path.length / 2);
        ctx.strokeStyle = rgba(F.dark, 0.5 * kk * k); ctx.lineWidth = 16;
        ctx.beginPath(); ctx.moveTo(path[(i - 1) * 2], path[(i - 1) * 2 + 1]); ctx.lineTo(path[i * 2], path[i * 2 + 1]); ctx.stroke();
        ctx.strokeStyle = rgba(F.main, 0.7 * kk * k); ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(path[(i - 1) * 2], path[(i - 1) * 2 + 1]); ctx.lineTo(path[i * 2], path[i * 2 + 1]); ctx.stroke();
      }
      void u;
      ctx.restore();
    },
    render(e, ctx) {
      const k = fade(e);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 2; i < path.length / 2; i += 2) {
        const kk = i / (path.length / 2);
        glow(ctx, path[i * 2], path[i * 2 + 1] - 24, 46 * kk, F.main, 0.3 * kk * k);
      }
      ctx.restore();
    },
    end(e, w) {
      for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; dust(w, x0 + Math.cos(a) * R, y0 + Math.sin(a) * R * 0.6, 34, F, 0.6, 22); }
      w.shake(8, 0.3);
    } });
  sfx(world, snd(p), p.x, { vol: 0.85, pitch: 1.1 });
};

// ---- rainbow: the Bitmon glows every colour, cannot be hurt for `dur` s, runs faster and rams for heavy damage
MOVES.rainbow = (world, p, aim, b) => {
  const F = FX(p), dur = b.dur || 10, hitAt = new Map();
  p.invuln = Math.max(p.invuln || 0, dur);
  if (p.buffs && p.buffs.speed) { p.buffs.speed.v = Math.max(p.buffs.speed.v, b.speedUp || 0.5); p.buffs.speed.t = Math.max(p.buffs.speed.t, dur); }
  castFlash(world, p, F, 2);
  const HUES = ['#ff4d4d', '#ffa64d', '#ffe24d', '#6bff7a', '#4dd2ff', '#7a6bff', '#ff6bd6'];
  spawnEffect(world, { x: p.x, y: p.y, life: dur,
    update(e, w, dt) {
      e.x = p.x; e.y = p.y;
      p.invuln = Math.max(p.invuln, 0.2);
      for (const t of foesOf(w, p)) {
        if ((hitAt.get(t) || 0) > e.t) continue;
        if (Math.hypot(t.x - p.x, t.y - p.y) > (t.radius || 30) + 52) continue;
        hitAt.set(t, e.t + (b.gap || 0.5));
        hitCircle(w, p, t.x, t.y, 34, b.dmg, { knockback: b.knockback || 120 });
        impactFx(w, t.x, t.y - t.height * 0.45, HUES[Math.floor(e.t * 7) % HUES.length], 1.2);
        sparks(w, t.x, t.y - t.height * 0.5, 10, { main: HUES[Math.floor(e.t * 9) % HUES.length], core: '#ffffff' }, 110);
        w.shake(5, 0.14);
      }
      if (Math.random() < dt * 22) {
        const c = HUES[Math.floor(Math.random() * HUES.length)];
        sparks(w, p.x + (Math.random() - 0.5) * 40, p.y - 30 - Math.random() * 40, 2, { main: c, core: '#ffffff' }, 50, 0.6);
      }
      // a rainbow ghost of the Bitmon every few frames while it runs: you can see it streak
      e._gt = (e._gt || 0) - dt;
      if (e._gt <= 0 && p.moving && w.fx && w.fx.afterimage) {
        e._gt = 0.07;
        const c = HUES[Math.floor(e.t * 12) % HUES.length];
        w.fx.afterimage(`${p.hero.sprite}_${p.frame ? p.frame() : 1}`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: c, dur: 0.3, alpha: 0.6 });
      }
    },
    ground(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      ctx.save();
      for (let i = 0; i < 7; i++) {   // a solid rainbow disc under it, then bright rings on top
        const c = HUES[(i + Math.floor(e.t * 6)) % HUES.length], r = 56 + i * 15;
        ctx.strokeStyle = rgba(c, 0.5 * k); ctx.lineWidth = 11;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.6, 0, 0, TAU); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const c = HUES[(i + Math.floor(e.t * 6)) % HUES.length], r = 56 + i * 15;
        ctx.strokeStyle = rgba(c, 0.55 * k); ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.6, 0, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    },
    render(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2), y = p.y - p.height * 0.5, h = p.height;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // a fat rainbow halo around the body: seven coloured lobes turning + a white heart
      for (let i = 0; i < 7; i++) {
        const c = HUES[(i + Math.floor(e.t * 8)) % HUES.length], a = e.t * 3 + (i * TAU) / 7;
        glow(ctx, p.x + Math.cos(a) * h * 0.3, y + Math.sin(a) * h * 0.22, h * 1.05, c, 0.5 * k);
      }
      glow(ctx, p.x, y, h * 1.5, '#ffffff', 0.4 * k);
      // a rainbow band wrapped round the body
      for (let i = 0; i < 7; i++) {
        const c = HUES[i], a = e.t * 2.2 + (i * TAU) / 7;
        ctx.strokeStyle = rgba(c, 0.75 * k); ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(p.x, y, h * 0.52, h * 0.3, a * 0.4, a, a + 1.5); ctx.stroke();
      }
      for (let i = 0; i < 9; i++) {   // sparkles orbiting
        const c = HUES[(i + Math.floor(e.t * 10)) % HUES.length], a = -e.t * 4 + (i * TAU) / 9;
        ctx.fillStyle = rgba(c, 0.95 * k);
        starPath(ctx, p.x + Math.cos(a) * h * 0.72, y + Math.sin(a) * h * 0.45, 11, 0.32, 4, a); ctx.fill();
      }
      ctx.restore();
    } });
  sfx(world, snd(p), p.x, { vol: 1, pitch: 1.2 });
};


/** How many drawn pieces a set has (skills/<name>_0, _1, ...). */
function artCount(name) { let n = 0; while (art(`skills/${name}_${n}`)) n++; return n; }
/** The glowing aura disc that sits under / behind a rolling rock (Codex: skills/roc_aura_0, painted when it is missing). */
function auraDisc(ctx, x, y, r, F, k) {
  const img = art('skills/roc_aura_0');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (img) drawSprite(ctx, img, x, y, { h: r * 1.5, alpha: 0.55 * k });
  else { ctx.strokeStyle = rgba(F.main, 0.5 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, TAU); ctx.stroke(); }
  glow(ctx, x, y, r * 1.6, F.main, 0.35 * k);
  ctx.restore();
}

// ================================================================== ROCMON's own set (b002, the ram)
// ---- rollrock: a boulder ROLLS along the ground, crushing everything it runs over, and bursts at the end
MOVES.rollrock = (world, p, aim, b) => {
  const F = FX(p), reach = b.range || 560, R = b.hitR || 70;
  const x0 = p.x, y0 = p.y, ca = Math.cos(aim.angle), sa = Math.sin(aim.angle) * 0.6;
  const hit = new Set();
  const kinds = artCount('roc_boulder') || artCount('mud_rock');
  const set = artCount('roc_boulder') ? 'roc_boulder' : 'mud_rock';
  const kind = kinds ? Math.floor(Math.random() * kinds) : 0;
  castFlash(world, p, F, 1.2);
  spawnEffect(world, { x: x0, y: y0, life: b.dur || 0.85,
    update(e, w, dt) {
      const u = e.t / e.life, x = x0 + ca * reach * u, y = y0 + sa * reach * u;
      e.x = x; e.y = y;
      if (Math.random() < dt * 26) dust(w, x, y, 26, F, 0.45, 14);
      for (const t of foesOf(w, p)) {
        if (hit.has(t) || Math.hypot(t.x - x, t.y - y) > (t.radius || 30) + R) continue;
        hit.add(t);
        hitCircle(w, p, t.x, t.y, 26, b.dmg, { knockback: b.knockback || 110 });
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1); sparks(w, t.x, t.y - t.height * 0.5, 7, F, 80);
      }
    },
    ground(e, ctx) {
      const u = e.t / e.life, x = x0 + ca * reach * u, y = y0 + sa * reach * u;
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(F.dark, 0.4); ctx.lineWidth = R * 0.9;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = rgba(F.main, 0.5); ctx.lineWidth = R * 0.45;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
      ctx.restore();
    },
    render(e, ctx) {
      const u = e.t / e.life, x = x0 + ca * reach * u, y = y0 + sa * reach * u, img = art(`skills/${set}_${kind}`);
      auraDisc(ctx, x, y, R * 1.15, F, 1);
      ctx.save();
      ctx.translate(x, y - R * 1.05); ctx.rotate(u * 16 * (ca >= 0 ? 1 : -1));   // the boulder RIDES on the floor (it used to be drawn half-buried)
      if (img) drawSprite(ctx, img, 0, 0, { h: R * 2.1, alpha: 0.85 });
      else elemHead(ctx, 'earth', R * 0.7, F, 1, e.t);
      ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y - R * 1.05, R * 2.2, F.main, 0.45);
      ctx.restore();
    },
    end(e, w) {
      const x = x0 + ca * reach, y = y0 + sa * reach;
      for (const t of hitCircle(w, p, x, y, R * 1.6, b.dmg, { knockback: 130 })) impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1.1);
      rockBurst(w, p, x, y, F, R * 1.5);
      w.shake(7, 0.22);
    } });
  sfx(world, snd(p), p.x, { vol: 0.8, pitch: 0.8 });
};

// ---- stonewall: a wall of stone slabs rises across the aim line and holds, hurting whatever touches it
MOVES.stonewall = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 5, span = b.width || 420, dist = b.range || 230;
  const a = aim.angle, nx = -Math.sin(a), ny = Math.cos(a) * 0.6;
  const cx = p.x + Math.cos(a) * dist, cy = p.y + Math.sin(a) * dist * 0.6;
  const hitAt = new Map();
  castFlash(world, p, F, 1.3);
  const slabs = [];
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1) - 0.5) * span;
    // a stagger in x so the wall reads as a wall in this 3/4 view instead of one stacked column
    slabs.push({ x: cx + nx * u + (i % 2 ? 34 : -22) + (Math.random() - 0.5) * 18, y: cy + ny * u, h: 78 + Math.random() * 46, w: 46 + Math.random() * 22, rot: (Math.random() - 0.5) * 0.22, t0: i * 0.05 });
  }
  spawnEffect(world, { x: cx, y: cy, life: b.dur || 5,
    update(e, w, dt) {
      for (const sl of slabs) {
        for (const t of foesOf(w, p)) {
          if ((hitAt.get(t) || 0) > e.t) continue;
          if (Math.hypot(t.x - sl.x, t.y - sl.y) > (t.radius || 30) + 44) continue;
          hitAt.set(t, e.t + (b.gap || 0.7));
          hitCircle(w, p, t.x, t.y, 26, b.dmg, { knockback: 70 });
          impactFx(w, t.x, t.y - t.height * 0.45, F.main, 0.8); sparks(w, sl.x, sl.y - sl.h * 0.6, 5, F, 60);
        }
      }
    },
    ground(e, ctx) { const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 3); for (const sl of slabs) groundRing(ctx, sl.x, sl.y, 44, F, 0.45 * k, 5, sl.x * 0.02); },
    render(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 3);
      ctx.save();
      for (const sl of slabs) {
        const up = ease(Math.min(1, Math.max(0, (e.t - sl.t0) * 5))), h = sl.h * up;
        if (h <= 1) continue;
        const simg = art(`skills/roc_slab_${(slabs.indexOf(sl)) % Math.max(1, artCount('roc_slab'))}`);
        if (simg) {
          ctx.save(); ctx.translate(sl.x, sl.y); ctx.rotate(sl.rot);
          drawSprite(ctx, simg, 0, -h * 0.5, { h, alpha: 0.95 * k });
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, 0, -h * 0.55, sl.w * 1.8, F.main, 0.4 * k);
          ctx.restore();
          continue;
        }
        ctx.save(); ctx.translate(sl.x, sl.y); ctx.rotate(sl.rot);
        ctx.fillStyle = rgba(F.dark, 0.9 * k);
        ctx.beginPath(); ctx.moveTo(-sl.w * 0.6, 4); ctx.lineTo(-sl.w * 0.45, -h); ctx.lineTo(sl.w * 0.45, -h * 0.92); ctx.lineTo(sl.w * 0.6, 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rgba(F.main, 0.95 * k);
        ctx.beginPath(); ctx.moveTo(-sl.w * 0.45, 0); ctx.lineTo(-sl.w * 0.32, -h * 0.94); ctx.lineTo(sl.w * 0.32, -h * 0.86); ctx.lineTo(sl.w * 0.45, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rgba(F.alt || F.core, 0.5 * k);
        ctx.beginPath(); ctx.moveTo(-sl.w * 0.2, -h * 0.1); ctx.lineTo(-sl.w * 0.1, -h * 0.8); ctx.lineTo(sl.w * 0.06, -h * 0.72); ctx.lineTo(sl.w * 0.1, -h * 0.12); ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, 0, -h * 0.6, sl.w * 1.5, F.main, 0.35 * k);
        ctx.restore();
      }
      ctx.restore();
    } });
  world.shake(5, 0.2);
  sfx(world, snd(p), p.x, { vol: 0.8, pitch: 0.85 });
};

// ---- hornram: a glowing charge. Two horns of light open in front, the Bitmon rushes behind them, the ground splits
// along the run and a crescent shockwave breaks in front of it. Everything is painted light - nothing sits over its head
// (user 2026-11-17: "สกิล r มันแปลกๆ ... สกิลบนหัวคืออะไร ทำใหม่ให้เรืองแสงทั้งหมด").
MOVES.hornram = (world, p, aim, b) => {
  const F = FX(p), reach = b.range || 300;
  const x0 = p.x, y0 = p.y, ca = Math.cos(aim.angle), sa = Math.sin(aim.angle) * 0.6;
  const x1 = x0 + ca * reach, y1 = y0 + sa * reach;
  const CH = 34;   // chest height: every light here lives at the body, never above the head
  p.dashing = Math.max(p.dashing || 0, 0.2);
  p.invuln = Math.max(p.invuln || 0, 0.28);
  p.x = x1; p.y = y1;
  for (const t of hitLine(world, p, x0, y0, x1, y1, b.hitW || 130, b.dmg, { knockback: b.knockback || 170, stun: b.stun || 0.4 })) {
    impactFx(world, t.x, t.y - t.height * 0.45, F.main, 1.2); sparks(world, t.x, t.y - t.height * 0.5, 9, F, 110);
  }
  spawnEffect(world, { x: x1, y: y1, life: 0.5,
    ground(e, ctx) {
      const k = fade(e), grow = ease(Math.min(1, e.t * 5));
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(F.dark, 0.45 * k); ctx.lineWidth = 24;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * grow, y0 + (y1 - y0) * grow); ctx.stroke();
      ctx.strokeStyle = rgba(F.main, 0.8 * k); ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * grow, y0 + (y1 - y0) * grow); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.core, 0.6 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * grow, y0 + (y1 - y0) * grow); ctx.stroke();
      ctx.restore();
      groundRing(ctx, x1, y1, 92 * (0.5 + 0.7 * grow), F, k * 0.9, 12, 0);
    },
    render(e, ctx) {
      const k = fade(e), u = ease(Math.min(1, e.t * 4));
      ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
      // the two horns of light the charge rode on
      for (const off of [-26, 26]) {
        const ox = -sa * off, oy = ca * off;
        ctx.strokeStyle = rgba(F.main, 0.55 * k); ctx.lineWidth = 16;
        ctx.beginPath(); ctx.moveTo(x0 + ox, y0 + oy - CH); ctx.lineTo(x1 + ox, y1 + oy - CH); ctx.stroke();
        ctx.strokeStyle = rgba(F.core, 0.85 * k); ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x0 + ox, y0 + oy - CH); ctx.lineTo(x1 + ox, y1 + oy - CH); ctx.stroke();
      }
      // the crescent that breaks in front of the horns
      const cx = x1 + ca * 46, cy = y1 + sa * 46 - CH, R = 92 * (0.7 + 0.7 * u);
      ctx.strokeStyle = rgba(F.main, 0.9 * k * (1 - u * 0.5)); ctx.lineWidth = 22 * (1 - u) + 6;
      ctx.beginPath(); ctx.arc(cx, cy, R, aim.angle - 1.1, aim.angle + 1.1); ctx.stroke();
      ctx.strokeStyle = rgba(F.core, 0.8 * k * (1 - u * 0.6)); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, aim.angle - 0.95, aim.angle + 0.95); ctx.stroke();
      glow(ctx, cx, cy, R * 1.3, F.main, 0.5 * k * (1 - u * 0.5));
      // sparks shooting off the crescent
      for (let i = 0; i < 5; i++) {
        const a = aim.angle + (i / 4 - 0.5) * 1.8;
        ctx.fillStyle = rgba(F.core, 0.8 * k * (1 - u));
        starPath(ctx, cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.75, 11, 0.32, 4, a + e.t * 4); ctx.fill();
      }
      ctx.restore();
    } });
  for (let i = 0; i < 6; i++) dust(world, x0 + (x1 - x0) * (i / 5), y0 + (y1 - y0) * (i / 5), 30, F, 0.5, 18);
  for (let i = 0; i < 5; i++) shardFlyAt(world, x1, y1, F);
  sparks(world, x1, y1 - CH, 10, F, 120);
  world.shake(9, 0.26);
  sfx(world, snd(p), p.x, { vol: 0.9, pitch: 0.78 });
};
/** One shard thrown up from a spot (shared by the ram and the landslide). */
function shardFlyAt(world, x, y, F) {
  const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, sp = 180 + Math.random() * 200;
  const q = { x, y, vx: Math.cos(a) * sp * 0.7, vy: Math.sin(a) * sp, r: Math.random() * TAU, L: 12 + Math.random() * 12 };
  spawnEffect(world, { x, y, life: 0.6, update(e, w, dt) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 800 * dt; q.r += dt * 9; },
    render(e, ctx) { shard(ctx, q.x, q.y, q.r, q.L, q.L * 0.45, F, fade(e)); } });
}

// ---- landslide (ult): a whole hillside of rocks tumbles across the field from the Bitmon's side
MOVES.landslide = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 14, reach = b.range || 900, band = b.band || 420;
  const dir = (aim && aim.x != null ? (aim.x >= p.x ? 1 : -1) : (p.facing >= 0 ? 1 : -1));
  const set = artCount('roc_boulder') ? 'roc_boulder' : 'mud_rock';
  const kinds = artCount(set);
  castFlash(world, p, F, 1.8);
  world.shake(10, 0.5);
  for (let i = 0; i < n; i++) {
    const lane = (Math.random() - 0.5) * band, delay = Math.random() * (b.dur || 1.6);
    const y = p.y + lane * 0.6, x0 = p.x - dir * 160, speed = (reach / (b.roll || 1.1)) * dir;
    const kind = kinds ? Math.floor(Math.random() * kinds) : 0, size = 48 + Math.random() * 46;
    const hit = new Set();
    spawnEffect(world, { x: x0, y, life: delay + 0.01, end(e, w) {
      spawnEffect(w, { x: x0, y, life: b.roll || 1.1,
        update(e2, w2, dt) {
          const x = x0 + speed * e2.t;
          e2.x = x; e2.y = y;
          if (Math.random() < dt * 18) dust(w2, x, y, 24, F, 0.4, 12);
          for (const t of foesOf(w2, p)) {
            if (hit.has(t) || Math.hypot(t.x - x, t.y - y) > (t.radius || 30) + size * 0.6) continue;
            hit.add(t);
            hitCircle(w2, p, t.x, t.y, 26, b.dmg, { knockback: 120 });
            impactFx(w2, t.x, t.y - t.height * 0.45, F.main, 1); sparks(w2, x, y - 20, 6, F, 80);
          }
        },
        ground(e2, ctx) {
          const x = x0 + speed * e2.t;
          ctx.save(); ctx.fillStyle = rgba(F.dark, 0.28);
          ctx.beginPath(); ctx.ellipse(x, y, size * 0.5, size * 0.22, 0, 0, TAU); ctx.fill(); ctx.restore();
        },
        render(e2, ctx) {
          const x = x0 + speed * e2.t, img = art(`skills/${set}_${kind}`);
          auraDisc(ctx, x, y, size * 0.7, F, 0.8);
          ctx.save(); ctx.translate(x, y - size * 0.52); ctx.rotate(e2.t * 9 * dir);
          if (img) drawSprite(ctx, img, 0, 0, { h: size, alpha: 0.85 });
          else elemHead(ctx, 'earth', size * 0.32, F, 1, e2.t);
          ctx.restore();
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          glow(ctx, x, y - size * 0.4, size * 1.5, F.main, 0.4);
          ctx.restore();
        },
        end(e2, w2) { rockBurst(w2, p, x0 + speed * (b.roll || 1.1), y, F, 70); } });
    } });
  }
  sfx(world, snd(p), p.x, { vol: 1, pitch: 0.7 });
};


// ---- leapslam: holds still for a second, glowing brighter and brighter, then LEAPS and slams down - the ground splits
// and everything around is hit (user 2026-11-17: "ตัวมันช๊าด 1 วิ เรืองแสงแล้วกระโดดลงไปกระแทกดินแตกทำดาเมจหมู่")
MOVES.leapslam = (world, p, aim, b) => {
  const F = FX(p), charge = b.charge || 1, rise = b.rise || 0.42, R = b.r || 300;
  p.casting = Math.max(p.casting || 0, charge + rise);   // it stands and charges, it cannot walk away
  p.poseF = 2; p.poseT = charge;
  sfx(world, snd(p), p.x, { vol: 0.6, pitch: 1.4 });
  // ---- the charge: rings pulling in, sparks rising, the body glowing hotter
  spawnEffect(world, { x: p.x, y: p.y, life: charge,
    update(e, w, dt) {
      e.x = p.x; e.y = p.y;
      if (Math.random() < dt * 24) sparks(w, p.x + (Math.random() - 0.5) * 60, p.y - 10, 2, F, 40, 0.5);
    },
    ground(e, ctx) {
      const u = e.t / e.life;
      for (let i = 0; i < 3; i++) {
        const k = ((u * 1.6 + i / 3) % 1), r = R * (1.05 - k * 0.75);
        groundRing(ctx, p.x, p.y, r, F, 0.5 * (1 - k) * (0.4 + 0.6 * u), 8, e.t * 2 + i);
      }
    },
    render(e, ctx) {
      const u = e.t / e.life, y = p.y - p.height * 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, y, p.height * (0.9 + u * 0.9), F.main, 0.3 + 0.5 * u);
      glow(ctx, p.x, y, p.height * 0.5, F.core, 0.2 + 0.45 * u);
      for (let i = 0; i < 6; i++) {   // chunks of ground pulled up around it
        const a = e.t * 2 + (i * TAU) / 6, d = 90 * (1 - u * 0.5);
        shard(ctx, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.6 - 40 * u, a + e.t * 3, 16 + 8 * u, 7, F, 0.8);
      }
      ctx.restore();
    },
    end(e, w) {
      // ---- the leap: up, hang, then down on the spot it is aimed at
      const tx = aim && aim.x != null ? aim.x : p.x + Math.cos(aim.angle) * (b.hop || 180);
      const ty = aim && aim.y != null ? aim.y : p.y + Math.sin(aim.angle) * (b.hop || 180) * 0.6;
      const x0 = p.x, y0 = p.y;
      p.hopT = rise; p.hopDur = rise; p.hopH = b.high || 260;
      p.invuln = Math.max(p.invuln || 0, rise + 0.1);
      p.poseF = 3; p.poseT = rise;
      sfx(w, snd(p), p.x, { vol: 0.7, pitch: 1.1 });
      spawnEffect(w, { x: x0, y: y0, life: rise,
        update(e2, w2, dt) {
          const u = e2.t / e2.life;
          p.x = x0 + (tx - x0) * u; p.y = y0 + (ty - y0) * u;   // it flies over to the spot
          e2.x = p.x; e2.y = p.y;
          void dt;
        },
        ground(e2, ctx) {   // the shadow of the landing spot grows as it comes down
          const u = e2.t / e2.life;
          groundRing(ctx, tx, ty, R * (0.45 + 0.55 * u), F, 0.5 + 0.4 * u, 12, e2.t * 3);
        },
        render(e2, ctx) {
          const u = e2.t / e2.life;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          glow(ctx, p.x, p.y - p.height * 0.5 - p.hopOffset(), p.height * 1.2, F.main, 0.5 * (1 - u * 0.4));
          ctx.restore();
        },
        end(e2, w2) {
          // ---- the slam
          p.x = tx; p.y = ty;
          const hs = hitCircle(w2, p, tx, ty, R, b.dmg, { knockback: b.knockback || 170, stun: b.stun || 0.5 });
          for (const t of hs) { impactFx(w2, t.x, t.y - t.height * 0.45, F.main, 1.3); sparks(w2, t.x, t.y - t.height * 0.5, 10, F, 120); }
          rockBurst(w2, p, tx, ty, F, R * 0.55);
          for (let i = 0; i < 10; i++) shardFlyAt(w2, tx + (Math.random() - 0.5) * R * 0.8, ty + (Math.random() - 0.5) * R * 0.5, F);
          for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5; dust(w2, tx + Math.cos(a) * R * 0.55, ty + Math.sin(a) * R * 0.35, 52, F, 0.7, 30); }
          // the split ground: cracks running out of the landing spot
          const cracks = [];
          for (let i = 0; i < 9; i++) cracks.push({ a: (i * TAU) / 9 + Math.random() * 0.3, len: R * (0.6 + Math.random() * 0.6) });
          spawnEffect(w2, { x: tx, y: ty, life: 0.9,
            ground(e3, ctx) {
              const k = fade(e3), grow = ease(Math.min(1, e3.t * 4));
              ctx.save(); ctx.lineCap = 'round';
              for (const c of cracks) {
                const ex = tx + Math.cos(c.a) * c.len * grow, ey = ty + Math.sin(c.a) * c.len * 0.6 * grow;
                ctx.strokeStyle = rgba(F.dark, 0.75 * k); ctx.lineWidth = 11;
                ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ex, ey); ctx.stroke();
                ctx.strokeStyle = rgba(F.main, 0.85 * k); ctx.lineWidth = 5;
                ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ex, ey); ctx.stroke();
              }
              ctx.restore();
              groundRing(ctx, tx, ty, R * (0.7 + 0.5 * grow), F, k, 14, 0);
            },
            render(e3, ctx) {
              const k = fade(e3), u = ease(Math.min(1, e3.t * 3));
              ctx.save(); ctx.globalCompositeOperation = 'lighter';
              const star = art('skills/roc_aura_2');
              if (star) drawSprite(ctx, star, tx, ty - 26, { h: 320 * (0.5 + u), alpha: 0.85 * k });
              glow(ctx, tx, ty - 20, R * (0.8 + u * 0.6), F.main, 0.55 * k);
              ctx.restore();
            } });
          w2.shake(14, 0.5);
          w2.hitstop && w2.hitstop(0.06);
          sfx(w2, snd(p), tx, { vol: 1, pitch: 0.7 });
        } });
    } });
};


// ================================================================== PUKOMON's own set (b003, the water turtle MAGE)
// The look follows the game's own spellcasters (memory feedback-skill-fx-style): a glowing seal circle under the caster,
// runes turning in it, ribbons of light and bright cores - everything see-through and layered, never flat shapes.
/** A spell ring on the floor: two glowing rings, bright beads turning on them, a soft disc of light.
 *  NO letters or glyphs of any kind (user 2026-11-17: "ห้ามใส่อะไรที่ภาษาจีนอีก") - it is all light and beads. */
function spellSeal(ctx, x, y, r, F, k, t, beads = 8) {
  if (k <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(F.main, 0.8 * k); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(F.alt || F.core, 0.6 * k); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.74, r * 0.44, 0, 0, TAU); ctx.stroke();
  for (let i = 0; i < beads; i++) {
    const a = t * 0.5 + (i * TAU) / beads, gx = x + Math.cos(a) * r * 0.87, gy = y + Math.sin(a) * r * 0.52;
    ctx.fillStyle = rgba(F.core, 0.8 * k);
    starPath(ctx, gx, gy, r * 0.055 + 4, 0.32, 4, a); ctx.fill();
    glow(ctx, gx, gy, r * 0.18, F.main, 0.35 * k);
  }
  ctx.fillStyle = rgba(F.main, 0.14 * k);
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.95, r * 0.57, 0, 0, TAU); ctx.fill();
  glow(ctx, x, y, r * 0.8, F.main, 0.22 * k);
  ctx.restore();
}
/** A twisting ribbon of elemental light between two points (art skills/puko_vortex_2 when drawn). */
function lightRibbon(ctx, x0, y0, x1, y1, F, k, ph, wide = 1) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, N = 20;
  const amp = Math.min(34, len * 0.16) * wide;
  const pt = (u, off, sh) => { const w = Math.sin(u * Math.PI) * (amp * Math.sin(u * 6 - ph * 8 + sh) + off); return [x0 + dx * u + nx * w, y0 + dy * u + ny * w]; };
  const line = (off, sh) => { ctx.beginPath(); for (let i = 0; i <= N; i++) { const [px, py] = pt(i / N, off, sh); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(F.main, 0.45 * k); ctx.lineWidth = 22 * wide; line(0, 0); ctx.stroke();
  ctx.strokeStyle = rgba(F.alt || F.core, 0.6 * k); ctx.lineWidth = 11 * wide; line(0, 1.2); ctx.stroke();
  ctx.strokeStyle = rgba(F.core, 0.9 * k); ctx.lineWidth = 4 * wide; line(0, 2.4); ctx.stroke();
  ctx.restore();
}

// ---- tidewave: a wall of glowing water rolls out in front, pushing everything back
MOVES.tidewave = (world, p, aim, b) => {
  const F = FX(p), reach = b.range || 520, wide = b.width || 240;
  const ca = Math.cos(aim.angle), sa = Math.sin(aim.angle) * 0.6;
  const hit = new Set();
  castFlash(world, p, F, 1.3);
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur || 0.6,
    update(e, w, dt) {
      const u = e.t / e.life, x = p.x + ca * reach * u, y = p.y + sa * reach * u;
      for (const t of foesOf(w, p)) {
        if (hit.has(t) || Math.hypot(t.x - x, t.y - y) > wide * 0.6) continue;
        hit.add(t);
        hitCircle(w, p, t.x, t.y, 30, b.dmg, { knockback: b.knockback || 150 });
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1); sparks(w, t.x, t.y - t.height * 0.5, 8, F, 90);
      }
      if (Math.random() < dt * 20) sparks(w, x + (Math.random() - 0.5) * wide, y - 20, 2, F, 40, 0.5);
    },
    ground(e, ctx) {
      const u = e.t / e.life, x = p.x + ca * reach * u, y = p.y + sa * reach * u;
      spellSeal(ctx, x, y, wide * 0.55, F, fade(e) * 0.7, e.t, 6);
    },
    render(e, ctx) {
      const u = e.t / e.life, k = fade(e), x = p.x + ca * reach * u, y = p.y + sa * reach * u;
      const img = art('skills/puko_wave_0');
      ctx.save();
      if (img) { drawSprite(ctx, img, x, y - wide * 0.3, { h: wide * 1.15, alpha: 0.9 * k, flip: ca < 0 }); ctx.globalCompositeOperation = 'lighter'; }
      else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(F.main, 0.8 * k); ctx.lineWidth = 34;
        ctx.beginPath(); ctx.arc(x, y - 30, wide * 0.5, aim.angle - 1.2, aim.angle + 1.2); ctx.stroke();
      }
      glow(ctx, x, y - 30, wide * 0.8, F.main, 0.5 * k);
      for (let i = 0; i < 5; i++) {   // foam riding the crest
        const a = aim.angle + (i / 4 - 0.5) * 2;
        ctx.fillStyle = rgba(F.core, 0.8 * k);
        starPath(ctx, x + Math.cos(a) * wide * 0.45, y - 30 + Math.sin(a) * wide * 0.3, 10, 0.3, 4, e.t * 5 + i); ctx.fill();
      }
      ctx.restore();
    } });
  world.shake(5, 0.2);
  sfx(world, snd(p), p.x, { vol: 0.8, pitch: 1 });
};

// ---- bubblestorm: glowing bubbles rise around the Bitmon and pop one by one
MOVES.bubblestorm = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 9, R = b.r || 230;
  castFlash(world, p, F, 1.2);
  const kinds = artCount('puko_bubble');
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R;
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d * 0.6, kind = kinds ? i % kinds : 0;
    const size = 40 + Math.random() * 34, up = 60 + Math.random() * 80;
    spawnEffect(world, { x, y, life: 0.08 * i + 0.02, end(e, w) {
      spawnEffect(w, { x, y, life: 0.7,
        render(e2, ctx) {
          const u = e2.t / e2.life, k = Math.min(1, (1 - u) * 3), yy = y - up * ease(u), img = art('skills/puko_bubble_' + kind);
          ctx.save();
          if (img) drawSprite(ctx, img, x, yy, { h: size * (0.8 + 0.4 * u), alpha: 0.85 * k });
          else { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(F.main, 0.8 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, yy, size * 0.5, 0, TAU); ctx.stroke(); }
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, x, yy, size * 1.3, F.main, 0.45 * k);
          ctx.restore();
        },
        end(e2, w2) {
          const yy = y - up;
          for (const t of hitCircle(w2, p, x, y, b.hitR || 90, b.dmg, { knockback: 30 })) {
            impactFx(w2, t.x, t.y - t.height * 0.45, F.main, 0.8);
          }
          sparks(w2, x, yy, 9, F, 90);
          spawnEffect(w2, { x, y, life: 0.4, render(e3, ctx) {
            const k = fade(e3), u = ease(Math.min(1, e3.t * 4));
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = rgba(F.core, 0.8 * k * (1 - u)); ctx.lineWidth = 6 * (1 - u) + 2;
            ctx.beginPath(); ctx.arc(x, yy, size * (0.5 + u), 0, TAU); ctx.stroke();
            glow(ctx, x, yy, size * (1 + u), F.main, 0.4 * k);
            ctx.restore();
          }, ground(e3, ctx) { spellSeal(ctx, x, y, (b.hitR || 90) * 0.7, F, fade(e3) * 0.6, e3.t, 5); } });
          sfx(w2, snd(p), x, { vol: 0.35, pitch: 1.4 + Math.random() * 0.3 });
        } });
    } });
  }
};

// ---- waterjet: a pressure jet of glowing water, a ribbon of light that pierces everything on the line
MOVES.waterjet = (world, p, aim, b) => {
  const F = FX(p), len = b.range || 620;
  const x0 = p.x, y0 = chestY(p);
  const x1 = x0 + Math.cos(aim.angle) * len, y1 = y0 + Math.sin(aim.angle) * len * 0.75;
  for (const t of hitLine(world, p, x0, y0, x1, y1, b.width || 110, b.dmg, { knockback: 60 })) {
    impactFx(world, t.x, t.y - t.height * 0.45, F.main, 0.9); sparks(world, t.x, t.y - t.height * 0.5, 7, F, 80);
  }
  castFlash(world, p, F, 1.3);
  spawnEffect(world, { x: x0, y: y0, life: 0.45,
    ground(e, ctx) { spellSeal(ctx, p.x, p.y, 120, F, fade(e) * 0.8, e.t, 8); },
    render(e, ctx) {
      const k = fade(e), grow = Math.min(1, e.t * 8);
      const ex = x0 + (x1 - x0) * grow, ey = y0 + (y1 - y0) * grow;
      lightRibbon(ctx, x0, y0, ex, ey, F, k, e.t, 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, ex, ey, 120, F.main, 0.55 * k);
      ctx.fillStyle = rgba(F.core, 0.85 * k); starPath(ctx, ex, ey, 44 * k + 10, 0.3, 4, e.t * 6); ctx.fill();
      ctx.restore();
    } });
  world.shake(4, 0.15);
  sfx(world, snd(p), p.x, { vol: 0.75, pitch: 1.1 });
};

// ---- whirlpool (ult): a seal opens on the floor, drags everything to the middle and keeps hurting it
MOVES.whirlpool = (world, p, aim, b) => {
  const F = FX(p), R = b.r || 300, dur = b.dur || 5;
  const cx = aim && aim.x != null ? aim.x : p.x, cy = aim && aim.y != null ? aim.y : p.y;
  let tick = 0;
  castFlash(world, p, F, 1.8);
  spawnEffect(world, { x: cx, y: cy, life: dur,
    update(e, w, dt) {
      // pull everything towards the eye
      for (const t of foesOf(w, p)) {
        const dx = cx - t.x, dy = cy - t.y, d = Math.hypot(dx, dy);
        if (d > R || d < 6) continue;
        const pull = (b.pull || 190) * dt * (1 - d / R);
        t.x += (dx / d) * pull; t.y += (dy / d) * pull * 0.6;
      }
      tick -= dt;
      if (tick > 0) return;
      tick = b.tick || 0.6;
      for (const t of hitCircle(w, p, cx, cy, R, b.dmg, { slow: { amt: 0.3, t: 0.9 } })) {
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 0.6); sparks(w, t.x, t.y - t.height * 0.5, 4, F, 50, 0.4);
      }
      sfx(w, snd(p), cx, { vol: 0.3, pitch: 1.2 });
    },
    ground(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      spellSeal(ctx, cx, cy, R * 0.92, F, 0.85 * k, e.t, 10);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {   // spiral arms
        const a0 = e.t * 2 + (i * TAU) / 4;
        ctx.strokeStyle = rgba(F.main, 0.5 * k); ctx.lineWidth = 9;
        ctx.beginPath();
        for (let j = 0; j <= 20; j++) { const u = j / 20, a = a0 + u * 2.4, r = R * (1 - u * 0.85); const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * 0.6; j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
      }
      ctx.restore();
    },
    render(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {   // drops spiralling up out of the eye
        const u = ((e.t * 0.8 + i / 10) % 1), a = e.t * 3 + i, r = R * (1 - u) * 0.7, z = u * 150;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.6 - z;
        ctx.fillStyle = rgba(F.core, 0.8 * k * (1 - u)); starPath(ctx, x, y, 9, 0.3, 4, a); ctx.fill();
        glow(ctx, x, y, 34, F.main, 0.3 * k * (1 - u));
      }
      glow(ctx, cx, cy - 20, R * 0.8, F.main, 0.25 * k);
      ctx.restore();
    } });
  world.shake(7, 0.4);
  sfx(world, snd(p), p.x, { vol: 1, pitch: 0.85 });
};


// ---- bubbleshot: a fast stream of glowing bubbles, fired one after another at whatever the mouse points at
// (user 2026-11-17: "สกิลคลิกขวาให้ปล่อยฟองๆ เรืองแสงสวยๆ ออกมา รัวๆ")
MOVES.bubbleshot = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 6, gap = b.gap || 0.07, kinds = artCount('puko_bubble');
  castFlash(world, p, F, 1);
  for (let i = 0; i < n; i++) {
    spawnEffect(world, { x: p.x, y: p.y, life: gap * i + 0.01, end(e, w) {
      if (p.dead || p.out) return;
      const a = (p.aimAngle != null ? p.aimAngle : aim.angle) + (Math.random() - 0.5) * (b.spread || 0.22);
      const m = handPos(p, a), size = 0.8 + Math.random() * 0.5, kind = kinds ? (i % kinds) : 0;
      const q = w.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p,
        style: 'orb', speed: b.speed || 760, dmg: b.dmg, color: F.main, core: F.core, glow: 80, radius: 15 * size, size,
        life: (b.range || 560) / (b.speed || 760), kind: 'water',
        onHit(w2, t, pr) {
          impactFx(w2, pr.x, pr.y - pr.z, F.main, 0.7); sparks(w2, pr.x, pr.y - pr.z, 6, F, 70, 0.4);
          spawnEffect(w2, { x: pr.x, y: pr.y, life: 0.3, render(e2, ctx) {   // the pop
            const k = fade(e2), u = ease(Math.min(1, e2.t * 5));
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = rgba(F.core, 0.85 * k * (1 - u)); ctx.lineWidth = 5 * (1 - u) + 1.5;
            ctx.beginPath(); ctx.arc(pr.x, pr.y - pr.z, 26 * (0.5 + u), 0, TAU); ctx.stroke();
            glow(ctx, pr.x, pr.y - pr.z, 54 * (0.6 + u), F.main, 0.45 * k);
            ctx.restore();
          } });
        } }));
      const img = kinds ? art('skills/puko_bubble_' + kind) : null;
      q.render = function render(ctx) {
        const x = this.x, y = this.y - this.z, r = 17 * size;
        ctx.save();
        this._trail((tx, ty, kk) => { ctx.fillStyle = rgba(F.main, 0.22 * kk); ctx.beginPath(); ctx.arc(tx, ty, r * 0.8 * kk + 1, 0, TAU); ctx.fill(); });
        if (img) drawSprite(ctx, img, x, y, { h: r * 2.6, alpha: 0.9 });
        else { ctx.strokeStyle = rgba(F.main, 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, x, y, r * 2.6, F.main, 0.5);
        ctx.fillStyle = rgba(F.core, 0.7); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.22, 0, TAU); ctx.fill();
        ctx.restore();
      };
      sfx(w, snd(p), p.x, { vol: 0.3, pitch: 1.5 + Math.random() * 0.4 });
    } });
  }
};

// ---- bubbleheal: the same rising bubbles, but they shine in every colour and they HELP - every ally they touch is
// cleansed and healed a little (user: "ให้เรืองแสงหลากสี บัฟล้างสถานะผิดปกติและเพิ่มเลือด 1%")
MOVES.bubbleheal = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 9, R = b.r || 230, kinds = artCount('puko_bubble');
  const HUES = ['#7ad8ff', '#8affd6', '#ffe27a', '#ff9ed2', '#b89cff', '#9effa6'];
  castFlash(world, p, F, 1.2);
  // the help: every ally in the ring at once
  const helped = [];
  for (const a of (world.players || []).concat(world.allies || [])) {
    if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > R) continue;
    helped.push(a);
    cleanseAll(a, world);
    heal(world, a, Math.max(1, Math.round((a.maxHp || 100) * (b.healPct || 0.01))), p);
  }
  for (const a of helped) {
    spawnEffect(world, { x: a.x, y: a.y, life: 0.6, render(e, ctx) {
      const k = fade(e), u = ease(Math.min(1, e.t * 2.2)), y = a.y - a.height * 0.5;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const c = HUES[(i + Math.floor(e.t * 8)) % HUES.length], ang = e.t * 3 + (i * TAU) / 6;
        glow(ctx, a.x + Math.cos(ang) * 22 * u, y + Math.sin(ang) * 16 * u, 48, c, 0.45 * k);
      }
      ctx.restore();
    } });
  }
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * TAU, d = Math.sqrt(Math.random()) * R;
    const x = p.x + Math.cos(ang) * d, y = p.y + Math.sin(ang) * d * 0.6, kind = kinds ? i % kinds : 0;
    const size = 40 + Math.random() * 34, up = 70 + Math.random() * 90, hue = HUES[i % HUES.length];
    const C = { main: hue, core: '#ffffff', alt: hue, dark: F.dark };
    spawnEffect(world, { x, y, life: 0.07 * i + 0.02, end(e, w) {
      spawnEffect(w, { x, y, life: 0.8,
        render(e2, ctx) {
          const u = e2.t / e2.life, k = Math.min(1, (1 - u) * 3), yy = y - up * ease(u), img = kinds ? art('skills/puko_bubble_' + kind) : null;
          ctx.save();
          if (img) drawSprite(ctx, img, x, yy, { h: size * (0.8 + 0.4 * u), alpha: 0.8 * k, tint: hue, tintAlpha: 0.55 });
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, x, yy, size * 1.5, hue, 0.5 * k);
          ctx.fillStyle = rgba('#ffffff', 0.5 * k); starPath(ctx, x, yy, size * 0.3, 0.3, 4, e2.t * 4 + i); ctx.fill();
          ctx.restore();
        },
        end(e2, w2) {
          sparks(w2, x, y - up, 7, C, 80);
          for (const t of hitCircle(w2, p, x, y, b.hitR || 90, b.dmg, { knockback: 24 })) impactFx(w2, t.x, t.y - t.height * 0.45, hue, 0.8);
          sfx(w2, snd(p), x, { vol: 0.3, pitch: 1.5 + Math.random() * 0.3 });
        } });
    } });
  }
  spawnEffect(world, { x: p.x, y: p.y, life: 0.8, ground(e, ctx) {
    const k = fade(e);
    for (let i = 0; i < 3; i++) {
      const c = HUES[(i * 2 + Math.floor(e.t * 6)) % HUES.length];
      spellSeal(ctx, p.x, p.y, R * (0.5 + i * 0.25), { main: c, core: '#ffffff', alt: c, dark: F.dark }, 0.5 * k, e.t + i, 6);
    }
  } });
  sfx(world, snd(p), p.x, { vol: 0.6, pitch: 1.2 });
};

// ---- watercage (ult): a wall of turning water closes around the aimed spot and HOLDS everything inside
// (user: "อัลติให้ปล่อยกำแพงน้ำวนออกมาจับ สกิลหมู่")
MOVES.watercage = (world, p, aim, b) => {
  const F = FX(p), R = b.r || 300, dur = b.dur || 5;
  const cx = aim && aim.x != null ? aim.x : p.x + 220, cy = aim && aim.y != null ? aim.y : p.y;
  let tick = 0;
  castFlash(world, p, F, 1.9);
  spawnEffect(world, { x: cx, y: cy, life: dur,
    update(e, w, dt) {
      // the wall holds them in: anything inside that tries to leave is pushed back
      for (const t of foesOf(w, p)) {
        const dx = t.x - cx, dy = (t.y - cy) / 0.6, d = Math.hypot(dx, dy);
        if (d > R * 1.25) continue;
        if (d > R * 0.92) {
          const k = (d - R * 0.92) / (R * 0.33);
          t.x -= (dx / (d || 1)) * (b.hold || 420) * dt * k;
          t.y -= (dy / (d || 1)) * (b.hold || 420) * dt * k * 0.6;
          if (Math.random() < dt * 8) sparks(w, t.x, t.y - t.height * 0.5, 2, F, 50, 0.4);
        }
      }
      tick -= dt;
      if (tick > 0) return;
      tick = b.tick || 0.7;
      for (const t of hitCircle(w, p, cx, cy, R, b.dmg, { slow: { amt: 0.35, t: 1 } })) {
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 0.6); sparks(w, t.x, t.y - t.height * 0.5, 4, F, 50, 0.4);
      }
      sfx(w, snd(p), cx, { vol: 0.3, pitch: 1.1 });
    },
    ground(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      spellSeal(ctx, cx, cy, R * 0.95, F, 0.8 * k, e.t, 12);
    },
    render(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2), H = b.wall || 190;
      const img = art('skills/puko_wave_2') || art('skills/puko_wave_0');
      ctx.save();
      // the turning wall: columns of water standing on the ring
      const N = 16;
      for (let i = 0; i < N; i++) {
        const a = e.t * 1.2 + (i * TAU) / N, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.6;
        const front = Math.sin(a) > 0;
        if (!front) continue;   // back half first, front half after the seal so it wraps the enemies
        if (img) drawSprite(ctx, img, x, y - H * 0.42, { h: H * 1.05, alpha: 0.62 * k, flip: Math.cos(a) < 0 });
        ctx.globalCompositeOperation = 'lighter';
        // a column of water, not a white bar: wide soft body, a thin lit edge, both in the element colour
        ctx.strokeStyle = rgba(F.main, 0.3 * k); ctx.lineWidth = 26;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 14, y - H * 0.92); ctx.stroke();
        ctx.strokeStyle = rgba(F.alt || F.main, 0.35 * k); ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 12, y - H * 0.86); ctx.stroke();
        glow(ctx, x, y - H * 0.5, 70, F.main, 0.22 * k);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.core, 0.5 * k); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(cx, cy - H * 0.92, R, R * 0.6, 0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 12; i++) {   // droplets riding the rim
        const a = -e.t * 2 + (i * TAU) / 12;
        ctx.fillStyle = rgba(F.core, 0.8 * k);
        starPath(ctx, cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.6 - H * (0.5 + 0.4 * Math.sin(e.t * 3 + i)), 9, 0.3, 4, a); ctx.fill();
      }
      glow(ctx, cx, cy - H * 0.5, R * 0.9, F.main, 0.22 * k);
      ctx.restore();
    } });
  world.shake(8, 0.45);
  sfx(world, snd(p), p.x, { vol: 1, pitch: 0.9 });
};


// ---- waterblades: a fan of crescent water blades flies out, each one curving a little, cutting through everything
// (user 2026-11-17: skill R redone from scratch)
MOVES.waterblades = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 3, reach = b.range || 620, img = art('skills/puko_wave_1');
  castFlash(world, p, F, 1.2);
  for (let i = 0; i < n; i++) {
    const spin = (i - (n - 1) / 2) * (b.fan || 0.26);
    const a0 = aim.angle + spin, curve = -spin * (b.curve || 0.9);
    const hit = new Set();
    const st = { x: p.x, y: chestY(p), a: a0 };
    spawnEffect(world, { x: st.x, y: st.y, life: b.life || 0.55,
      update(e, w, dt) {
        st.a += curve * dt;
        const sp = b.speed || 1150;
        st.x += Math.cos(st.a) * sp * dt; st.y += Math.sin(st.a) * sp * 0.7 * dt;
        e.x = st.x; e.y = st.y + 20;
        for (const t of foesOf(w, p)) {
          if (hit.has(t) || Math.hypot(t.x - st.x, (t.y - t.height * 0.4) - st.y) > (t.radius || 30) + 46) continue;
          hit.add(t);
          hitCircle(w, p, t.x, t.y, 28, b.dmg, { knockback: b.knockback || 60 });
          impactFx(w, t.x, t.y - t.height * 0.45, F.main, 0.95); sparks(w, st.x, st.y, 7, F, 80);
        }
        if (Math.random() < dt * 20) sparks(w, st.x, st.y, 1, F, 30, 0.35);
      },
      render(e, ctx) {
        const k = fade(e);
        ctx.save();
        ctx.translate(st.x, st.y); ctx.rotate(st.a);
        if (img) drawSprite(ctx, img, 0, 0, { h: 150, alpha: 0.9 * k });
        else {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba(F.main, 0.9 * k); ctx.lineWidth = 20;
          ctx.beginPath(); ctx.arc(0, 0, 54, -1.1, 1.1); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, 0, 0, 120, F.main, 0.45 * k);
        ctx.strokeStyle = rgba(F.core, 0.75 * k); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 46, -0.9, 0.9); ctx.stroke();
        ctx.restore();
      } });
  }
  world.shake(4, 0.14);
  sfx(world, snd(p), p.x, { vol: 0.8, pitch: 1.2 });
};

// ---- waterprison (ult): the water clan's own move, turned around (game/enemy_fish.js waterPrison, the koi empress).
// A seal opens under each enemy near the aim; when it closes, each one is shut in a glowing water sphere - held in place
// and losing health every half second (user 2026-11-17: "ไปดูสกิลของตัวสามก๊ก น้ำจับสวยๆ").
MOVES.waterprison = (world, p, aim, b) => {
  const F = FX(p), R = b.r || 320, mark = b.mark || 0.7, hold = b.hold || 3.2, cellR = b.cellR || 120;
  const cx = aim && aim.x != null ? aim.x : p.x + 220, cy = aim && aim.y != null ? aim.y : p.y;
  castFlash(world, p, F, 2);
  // the seal that opens under the whole area first
  spawnEffect(world, { x: cx, y: cy, life: mark + 0.2,
    ground(e, ctx) { spellSeal(ctx, cx, cy, R * (0.6 + 0.4 * Math.min(1, e.t / mark)), F, Math.min(1, e.t * 4) * fade(e), e.t, 12); },
    render(e, ctx) {
      const k = Math.min(1, e.t * 4) * fade(e);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {   // water drawn up into the air before it closes
        const u = ((e.t * 1.4 + i / 10) % 1), a = i * 2.3, r = R * (0.3 + 0.6 * u);
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.6 - u * 150;
        ctx.fillStyle = rgba(F.core, 0.7 * k * (1 - u)); starPath(ctx, x, y, 8, 0.3, 4, a + e.t * 3); ctx.fill();
      }
      ctx.restore();
    },
    end(e, w) {
      const caught = foesOf(w, p).filter((t) => Math.hypot(t.x - cx, (t.y - cy) / 0.6) <= R).slice(0, b.n || 5);
      if (!caught.length) sfx(w, snd(p), cx, { vol: 0.5, pitch: 1.1 });
      for (const t of caught) {
        const X = t.x, Y = t.y, h = (t.height || 90) * (t.scaleK || 1);
        if (t.status) t.status.stun = Math.max(t.status.stun || 0, hold);
        let tick = 0;
        sfx(w, snd(p), X, { vol: 0.6, pitch: 0.75 });
        sparks(w, X, Y - h * 0.5, 12, F, 110);
        spawnEffect(w, { x: X, y: Y, life: hold + 0.4, topLayer: true,
          update(e2, w2, dt) {
            if (gone(t)) { e2.t = e2.life; return; }
            if (e2.t < hold) { t.x = X; t.y = Y; t.vx = 0; t.vy = 0; if (t.status) t.status.stun = Math.max(t.status.stun || 0, 0.2); }
            tick -= dt;
            if (tick > 0) return;
            tick = 0.5;
            if (e2.t < hold) hitCircle(w2, p, X, Y, 24, b.dmg, { knockback: 0 });
          },
          ground(e2, ctx) { spellSeal(ctx, X, Y, cellR * 0.8, F, fade(e2) * 0.8, e2.t, 6); },
          top(e2, ctx, w2) {
            const u = Math.max(0, (e2.t - hold) / 0.4), k = Math.min(1, e2.t * 6) * (1 - u);
            if (k <= 0.01) return;
            const T = (w2 && w2.time) || e2.t, Rs = h * 0.78 * (1 + u * 0.6), cyy = Y - h * 0.5, wob = 1 + 0.05 * Math.sin(T * 7);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            const g = ctx.createRadialGradient(X - Rs * 0.3, cyy - Rs * 0.3, Rs * 0.1, X, cyy, Rs);
            g.addColorStop(0, rgba(F.core, 0.3 * k)); g.addColorStop(0.55, rgba(F.main, 0.4 * k)); g.addColorStop(1, rgba(F.main, 0.85 * k));
            ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X, cyy, Rs * wob, Rs / wob, 0, 0, TAU); ctx.fill();
            ctx.strokeStyle = rgba(F.core, 0.9 * k); ctx.lineWidth = 4;
            ctx.beginPath(); ctx.ellipse(X, cyy, Rs * wob, Rs / wob, 0, 0, TAU); ctx.stroke();
            ctx.fillStyle = rgba('#ffffff', 0.65 * k);
            ctx.beginPath(); ctx.ellipse(X - Rs * 0.35, cyy - Rs * 0.45, Rs * 0.22, Rs * 0.1, -0.6, 0, TAU); ctx.fill();
            for (let i = 0; i < 8; i++) {   // bubbles rising inside the sphere
              const q = (T * 0.9 + i / 8) % 1;
              ctx.strokeStyle = rgba(F.core, 0.8 * k * Math.sin(q * Math.PI)); ctx.lineWidth = 2;
              ctx.beginPath(); ctx.arc(X + Math.sin(i * 2.3) * Rs * 0.5, cyy + Rs * 0.6 - q * Rs * 1.2, 3 + (i % 3) * 2, 0, TAU); ctx.stroke();
            }
            ctx.restore();
          },
          lights(e2, L) { L.add(X, Y - h * 0.5, 180, { color: F.main, intensity: 0.6, glow: 0.4 }); },
          end(e2, w2) { sparks(w2, X, Y - h * 0.5, 14, F, 130); sfx(w2, snd(p), X, { vol: 0.4, pitch: 1.4 }); } });
      }
      w.shake(8, 0.4);
    } });
  sfx(world, snd(p), p.x, { vol: 0.9, pitch: 0.95 });
};


// ================================================================== PUKOMON options (user 2026-11-17: three designs each)
// ---- R option 2: waterdragon - a serpent of water runs along the aim line, its body a chain of glowing coils
MOVES.waterdragon = (world, p, aim, b) => {
  const F = FX(p), reach = b.range || 640, hit = new Set();
  const a0 = aim.angle, x0 = p.x, y0 = chestY(p);
  const body = [];
  spawnEffect(world, { x: x0, y: y0, life: b.life || 0.7,
    update(e, w, dt) {
      const u = Math.min(1, e.t / (e.life * 0.8));
      const sway = Math.sin(e.t * 9) * 46;
      const hx = x0 + Math.cos(a0) * reach * u - Math.sin(a0) * sway;
      const hy = y0 + Math.sin(a0) * reach * 0.7 * u + Math.cos(a0) * sway * 0.5;
      body.push(hx, hy); if (body.length > 44) body.splice(0, 2);
      e.x = hx; e.y = hy + 20;
      for (const t of foesOf(w, p)) {
        if (hit.has(t) || Math.hypot(t.x - hx, (t.y - t.height * 0.4) - hy) > (t.radius || 30) + 52) continue;
        hit.add(t);
        hitCircle(w, p, t.x, t.y, 30, b.dmg, { knockback: b.knockback || 70 });
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1); sparks(w, hx, hy, 8, F, 90);
      }
      if (Math.random() < dt * 26) sparks(w, hx, hy, 1, F, 40, 0.4);
    },
    render(e, ctx) {
      const k = fade(e), n = body.length / 2;
      if (n < 2) return;
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'lighter';
      for (const [w2, col, al] of [[40, F.main, 0.4], [24, F.alt || F.main, 0.5], [9, F.core, 0.8]]) {
        ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = w2;
        ctx.beginPath();
        for (let i = 0; i < n; i++) { const x = body[i * 2], y = body[i * 2 + 1]; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
      for (let i = 2; i < n; i += 3) {   // scales of light along the body
        const x = body[i * 2], y = body[i * 2 + 1], kk = i / n;
        ctx.fillStyle = rgba(F.core, 0.55 * k * kk);
        starPath(ctx, x, y, 12 * kk + 4, 0.3, 4, e.t * 4 + i); ctx.fill();
      }
      const hx = body[(n - 1) * 2], hy = body[(n - 1) * 2 + 1];
      glow(ctx, hx, hy, 130, F.main, 0.6 * k);
      ctx.fillStyle = rgba(F.core, 0.9 * k); ctx.beginPath(); ctx.arc(hx, hy, 20, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(F.main, 0.8 * k);
      ctx.beginPath(); ctx.ellipse(hx, hy, 34, 20, Math.atan2(hy - body[(n - 2) * 2 + 1], hx - body[(n - 2) * 2]), 0, TAU); ctx.fill();
      ctx.restore();
    } });
  castFlash(world, p, F, 1.3);
  world.shake(5, 0.18);
  sfx(world, snd(p), p.x, { vol: 0.85, pitch: 0.95 });
};

// ---- R option 3: watersweep - a wide beam of water that sweeps an arc in front, washing everything in it
MOVES.watersweep = (world, p, aim, b) => {
  const F = FX(p), reach = b.range || 520, arc = b.arc || 1.5, dur = b.dur || 0.55;
  const a0 = aim.angle - arc / 2, x0 = p.x, y0 = chestY(p);
  const hit = new Set();
  castFlash(world, p, F, 1.4);
  spawnEffect(world, { x: x0, y: y0, life: dur,
    update(e, w, dt) {
      const a = a0 + arc * (e.t / e.life);
      const ex = x0 + Math.cos(a) * reach, ey = y0 + Math.sin(a) * reach * 0.7;
      for (const t of foesOf(w, p)) {
        if (hit.has(t)) continue;
        const dx = t.x - x0, dy = (t.y - t.height * 0.4) - y0, d = Math.hypot(dx, dy);
        if (d > reach) continue;
        let da = Math.atan2(dy, dx) - a; da = ((da + Math.PI * 3) % TAU) - Math.PI;
        if (Math.abs(da) > 0.22) continue;
        hit.add(t);
        hitCircle(w, p, t.x, t.y, 30, b.dmg, { knockback: b.knockback || 90 });
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1); sparks(w, t.x, t.y - t.height * 0.5, 8, F, 90);
      }
      if (Math.random() < dt * 30) sparks(w, ex, ey, 2, F, 50, 0.4);
    },
    ground(e, ctx) { spellSeal(ctx, p.x, p.y, 130, F, fade(e) * 0.7, e.t, 6); },
    render(e, ctx) {
      const k = fade(e), u = e.t / e.life, a = a0 + arc * u;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      // the beam
      for (const [w2, col, al] of [[52, F.main, 0.35], [26, F.alt || F.main, 0.45], [10, F.core, 0.8]]) {
        ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = w2;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a) * reach, y0 + Math.sin(a) * reach * 0.7); ctx.stroke();
      }
      // the wash it has already swept
      ctx.strokeStyle = rgba(F.main, 0.22 * k); ctx.lineWidth = 16;
      ctx.beginPath(); ctx.arc(x0, y0, reach * 0.9, a0, a); ctx.stroke();
      glow(ctx, x0 + Math.cos(a) * reach, y0 + Math.sin(a) * reach * 0.7, 120, F.main, 0.5 * k);
      ctx.restore();
    } });
  world.shake(5, 0.2);
  sfx(world, snd(p), p.x, { vol: 0.85, pitch: 1.05 });
};

// ---- ULT option 2: tidalwave - one huge wall of water sweeps the whole field, carrying everything back
MOVES.tidalwave = (world, p, aim, b) => {
  const F = FX(p), reach = b.range || 1100, wide = b.width || 520, dur = b.dur || 1.1;
  const dir = (aim && aim.x != null ? (aim.x >= p.x ? 1 : -1) : (p.facing >= 0 ? 1 : -1));
  const x0 = p.x - dir * 120, y0 = p.y;
  const hit = new Set();
  castFlash(world, p, F, 2);
  spawnEffect(world, { x: x0, y: y0, life: dur,
    update(e, w, dt) {
      const u = e.t / e.life, x = x0 + dir * reach * u;
      for (const t of foesOf(w, p)) {
        if (Math.abs(t.y - y0) > wide * 0.5) continue;
        if (Math.abs(t.x - x) > 90) continue;
        t.x += dir * (b.push || 420) * dt;
        if (hit.has(t)) continue;
        hit.add(t);
        hitCircle(w, p, t.x, t.y, 34, b.dmg, { knockback: b.knockback || 120 });
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1.2); sparks(w, t.x, t.y - t.height * 0.5, 9, F, 110);
      }
      if (Math.random() < dt * 40) sparks(w, x + (Math.random() - 0.5) * 80, y0 + (Math.random() - 0.5) * wide, 2, F, 60, 0.5);
    },
    ground(e, ctx) {
      const u = e.t / e.life, x = x0 + dir * reach * u, k = fade(e);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(F.main, 0.18 * k);
      ctx.beginPath(); ctx.ellipse(x - dir * 160, y0, 260, wide * 0.5, 0, 0, TAU); ctx.fill();
      ctx.restore();
    },
    render(e, ctx) {
      const u = e.t / e.life, x = x0 + dir * reach * u, k = fade(e), H = b.high || 300;
      const img = art('skills/puko_wave_0');
      ctx.save();
      for (let i = -3; i <= 3; i++) {   // the wall, built from the drawn crest side by side
        const y = y0 + i * (wide / 7), wob = Math.sin(e.t * 6 + i) * 16;
        if (img) drawSprite(ctx, img, x + wob, y - H * 0.42, { h: H, alpha: 0.75 * k, flip: dir < 0 });
        else { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(F.main, 0.5 * k); ctx.lineWidth = 40; ctx.beginPath(); ctx.moveTo(x + wob, y); ctx.lineTo(x + wob, y - H); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.core, 0.55 * k); ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(x, y0 - wide * 0.5 - H * 0.9); ctx.lineTo(x, y0 + wide * 0.5 - H * 0.6); ctx.stroke();
      glow(ctx, x, y0 - H * 0.4, wide * 0.7, F.main, 0.3 * k);
      ctx.restore();
    } });
  world.shake(12, 0.6);
  sfx(world, snd(p), p.x, { vol: 1, pitch: 0.7 });
};

// ---- ULT option 3: rainfall - a downpour over a wide circle: columns of water drop, everything inside is soaked and slowed
MOVES.rainfall = (world, p, aim, b) => {
  const F = FX(p), R = b.r || 340, dur = b.dur || 3.4;
  const cx = aim && aim.x != null ? aim.x : p.x + 220, cy = aim && aim.y != null ? aim.y : p.y;
  let tick = 0, drops = 0;
  castFlash(world, p, F, 1.8);
  spawnEffect(world, { x: cx, y: cy, life: dur,
    update(e, w, dt) {
      tick -= dt;
      if (tick <= 0) {
        tick = b.tick || 0.5;
        for (const t of hitCircle(w, p, cx, cy, R, b.dmg, { slow: { amt: 0.3, t: 0.8 } })) {
          impactFx(w, t.x, t.y - t.height * 0.45, F.main, 0.6);
        }
        sfx(w, snd(p), cx, { vol: 0.3, pitch: 1.3 });
      }
      drops -= dt;
      if (drops <= 0) {   // a column of water lands somewhere in the circle
        drops = 0.09;
        const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R;
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.6;
        spawnEffect(w, { x, y, life: 0.35,
          render(e2, ctx) {
            const u = e2.t / e2.life, k = 1 - u, fall = (1 - ease(u)) * 420;
            ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
            ctx.strokeStyle = rgba(F.main, 0.45 * k); ctx.lineWidth = 13;
            ctx.beginPath(); ctx.moveTo(x, y - fall - 90); ctx.lineTo(x, y - fall); ctx.stroke();
            ctx.strokeStyle = rgba(F.core, 0.7 * k); ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(x, y - fall - 60); ctx.lineTo(x, y - fall); ctx.stroke();
            ctx.restore();
          },
          end(e2, w2) {
            spawnEffect(w2, { x, y, life: 0.32, render(e3, ctx) {
              const k = fade(e3), u = ease(Math.min(1, e3.t * 5));
              ctx.save(); ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = rgba(F.core, 0.7 * k * (1 - u)); ctx.lineWidth = 4;
              ctx.beginPath(); ctx.ellipse(x, y, 34 * (0.3 + u), 34 * (0.3 + u) * 0.6, 0, 0, TAU); ctx.stroke();
              glow(ctx, x, y, 44 * (0.5 + u), F.main, 0.35 * k);
              ctx.restore();
            } });
          } });
      }
    },
    ground(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      spellSeal(ctx, cx, cy, R * 0.95, F, 0.75 * k, e.t, 10);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(F.main, 0.12 * k);
      ctx.beginPath(); ctx.ellipse(cx, cy, R * 0.97, R * 0.58, 0, 0, TAU); ctx.fill();
      ctx.restore();
    },
    render(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, cx, cy - 120, R * 1.1, F.main, 0.16 * k);   // the cloud of light overhead
      for (let i = 0; i < 7; i++) {
        const a = e.t * 0.8 + (i * TAU) / 7, x = cx + Math.cos(a) * R * 0.7, y = cy + Math.sin(a) * R * 0.42 - 150;
        glow(ctx, x, y, 90, F.main, 0.14 * k);
      }
      ctx.restore();
    } });
  world.shake(6, 0.35);
  sfx(world, snd(p), p.x, { vol: 0.95, pitch: 0.95 });
};


// ---- R option 3 (new): watergeyser - geysers burst up out of the ground one after another along the aim
MOVES.watergeyser = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 5, step = (b.range || 560) / n;
  castFlash(world, p, F, 1.3);
  for (let i = 0; i < n; i++) {
    const d = step * (i + 1);
    const x = p.x + Math.cos(aim.angle) * d, y = p.y + Math.sin(aim.angle) * d * 0.6;
    spawnEffect(world, { x, y, life: 0.07 * i + 0.01, end(e, w) {
      for (const t of hitCircle(w, p, x, y, b.hitR || 86, b.dmg, { knockback: b.knockback || 70 })) {
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 0.9); sparks(w, t.x, t.y - t.height * 0.5, 6, F, 70);
      }
      sfx(w, snd(p), x, { vol: 0.45, pitch: 1.2 + Math.random() * 0.3 });
      spawnEffect(w, { x, y, life: 0.6,
        ground(e2, ctx) { spellSeal(ctx, x, y, (b.hitR || 86) * 0.8, F, fade(e2) * 0.7, e2.t, 5); },
        render(e2, ctx) {
          const k = fade(e2), up = ease(Math.min(1, e2.t * 5)), H = (b.high || 230) * up;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
          // the jet: a wide soft body, a bright core, a crown of droplets at the top
          ctx.strokeStyle = rgba(F.main, 0.5 * k); ctx.lineWidth = 46;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - H); ctx.stroke();
          ctx.strokeStyle = rgba(F.alt || F.main, 0.55 * k); ctx.lineWidth = 22;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - H * 0.94); ctx.stroke();
          ctx.strokeStyle = rgba(F.core, 0.85 * k); ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - H * 0.88); ctx.stroke();
          for (let j = 0; j < 7; j++) {
            const a = -Math.PI / 2 + (j / 6 - 0.5) * 2.1, r = 40 + 30 * Math.sin(e2.t * 8 + j);
            ctx.fillStyle = rgba(F.core, 0.8 * k);
            starPath(ctx, x + Math.cos(a) * r, y - H + Math.sin(a) * r * 0.6, 9, 0.3, 4, a + e2.t * 5); ctx.fill();
          }
          glow(ctx, x, y - H * 0.6, 120, F.main, 0.45 * k);
          ctx.restore();
        } });
    } });
  }
  world.shake(5, 0.2);
};


// ================================================================== INKMON's own set (b004) - exactly as asked
// (user 2026-11-17: 1 พ่นหมึกดำเรืองแสงม่วงดำ / 2 ละอองน้ำ + ควันพิษรอบตัว ฟ้า-เขียว / 3 น้ำระเบิดลงพื้นติดเปียก 5 วิ /
//  อัลติ พลังน้ำ + ฟองเยอะๆ พุ่งใส่เป้าหมาย เรืองแสงหลากสี)
const INK = { main: '#8a3ad8', core: '#f0d8ff', alt: '#c87aff', dark: '#14061f' };   // glowing purple-black ink
const MIST = { main: '#3aa0ff', core: '#eaf6ff', alt: '#7affc0', dark: '#06243a' };   // blue mist + green fumes

// ---- inkspray: a spray of glowing purple-black ink blobs, fanned at whatever the mouse points at
MOVES.inkspray = (world, p, aim, b) => {
  const F = INK, n = b.n || 8, img = art('skills/ink_spell_0');
  castFlash(world, p, F, 1.3);
  for (let i = 0; i < n; i++) {
    spawnEffect(world, { x: p.x, y: p.y, life: (b.gap || 0.045) * i + 0.01, end(e, w) {
      if (p.dead || p.out) return;
      const a = (p.aimAngle != null ? p.aimAngle : aim.angle) + (Math.random() - 0.5) * (b.spread || 0.5);
      const m = handPos(p, a), size = 0.7 + Math.random() * 0.7;
      const q = w.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p,
        style: 'orb', speed: (b.speed || 700) * (0.85 + Math.random() * 0.3), dmg: b.dmg, color: F.main, core: F.core,
        glow: 90, radius: 16 * size, size, life: (b.range || 480) / (b.speed || 700), kind: 'dark',
        onHit(w2, t, pr) {
          impactFx(w2, pr.x, pr.y - pr.z, F.main, 0.8); sparks(w2, pr.x, pr.y - pr.z, 6, F, 70, 0.45);
          if (t && t.status) applyStatus(t, { blind: true, source: p });   // ink in the eyes
          spawnEffect(w2, { x: pr.x, y: pr.y, life: 0.8, ground(e2, ctx) {   // a stain of ink left on the floor
            const k = fade(e2), r = 40 + 26 * ease(Math.min(1, e2.t * 4));
            ctx.save();
            ctx.fillStyle = rgba(F.dark, 0.45 * k);
            ctx.beginPath(); ctx.ellipse(pr.x, pr.y, r, r * 0.52, 0, 0, TAU); ctx.fill();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = rgba(F.main, 0.6 * k); ctx.lineWidth = 4;
            ctx.beginPath(); ctx.ellipse(pr.x, pr.y, r, r * 0.52, 0, 0, TAU); ctx.stroke();
            ctx.restore();
          } });
        } }));
      q.render = function render(ctx) {
        const x = this.x, y = this.y - this.z, r = 17 * size;
        ctx.save();
        this._trail((tx, ty, kk) => { ctx.fillStyle = rgba(F.dark, 0.35 * kk); ctx.beginPath(); ctx.arc(tx, ty, r * kk + 1, 0, TAU); ctx.fill(); });
        if (img) drawSprite(ctx, img, x, y, { h: r * 2.8, alpha: 0.95 });
        else { ctx.fillStyle = rgba(F.dark, 0.95); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, x, y, r * 2.8, F.main, 0.6);
        ctx.fillStyle = rgba(F.alt, 0.8); ctx.beginPath(); ctx.arc(x, y, r * 0.34, 0, TAU); ctx.fill();
        ctx.restore();
      };
      sfx(w, 'dark', p.x, { vol: 0.3, pitch: 1.2 + Math.random() * 0.4 });
    } });
  }
};

// ---- mistcloud: water mist and green fumes boil out around the Bitmon - everything inside keeps taking damage + poison
MOVES.mistcloud = (world, p, aim, b) => {
  const F = MIST, R = b.r || 250, dur = b.dur || 4;
  let tick = 0;
  castFlash(world, p, F, 1.5);
  const puffs = [];
  for (let i = 0; i < 16; i++) puffs.push({ a: Math.random() * TAU, d: Math.random() * R, z: Math.random() * 60, s: 40 + Math.random() * 50, v: 10 + Math.random() * 26, green: Math.random() < 0.5 });
  spawnEffect(world, { x: p.x, y: p.y, life: dur,
    update(e, w, dt) {
      e.x = p.x; e.y = p.y;
      for (const q of puffs) { q.z += q.v * dt; q.a += dt * 0.3; if (q.z > 120) { q.z = 0; q.d = Math.random() * R; q.a = Math.random() * TAU; } }
      tick -= dt;
      if (tick > 0) return;
      tick = b.tick || 0.55;
      for (const t of hitCircle(w, p, p.x, p.y, R, b.dmg, { slow: { amt: 0.2, t: 0.8 } })) {
        applyStatus(t, { poison: true, source: p });
        impactFx(w, t.x, t.y - t.height * 0.45, F.alt, 0.5);
      }
      sfx(w, 'ice', p.x, { vol: 0.22, pitch: 0.9 });
    },
    ground(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      spellSeal(ctx, p.x, p.y, R * 0.92, F, 0.6 * k, e.t, 8);
    },
    render(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      ctx.save();
      for (const q of puffs) {
        const x = p.x + Math.cos(q.a) * q.d, y = p.y + Math.sin(q.a) * q.d * 0.6 - q.z;
        const col = q.green ? F.alt : F.main, a = 0.2 * k * (1 - q.z / 140);
        ctx.fillStyle = rgba(col, a);
        ctx.beginPath(); ctx.ellipse(x, y, q.s, q.s * 0.62, 0, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const q of puffs) {
        const x = p.x + Math.cos(q.a) * q.d, y = p.y + Math.sin(q.a) * q.d * 0.6 - q.z;
        glow(ctx, x, y, q.s * 1.1, q.green ? F.alt : F.main, 0.16 * k);
      }
      glow(ctx, p.x, p.y - 30, R * 0.8, F.main, 0.14 * k);
      ctx.restore();
    } });
};

// ---- waterbomb: a bomb of water is lobbed to the aimed spot, bursts in a glowing ring and leaves everything WET for 5 s
MOVES.waterbomb = (world, p, aim, b) => {
  const F = FX(p), R = b.r || 220, fall = b.fall || 0.5;
  const cx = aim && aim.x != null ? aim.x : p.x + 260, cy = aim && aim.y != null ? aim.y : p.y;
  const x0 = p.x, y0 = chestY(p);
  castFlash(world, p, F, 1.4);
  spawnEffect(world, { x: cx, y: cy, life: fall,
    ground(e, ctx) { spellSeal(ctx, cx, cy, R * (0.5 + 0.5 * (e.t / e.life)), F, 0.7, e.t * 2, 8); },
    render(e, ctx) {
      const u = e.t / e.life, x = x0 + (cx - x0) * u, y = y0 + (cy - y0) * u - Math.sin(Math.PI * u) * 260;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y, 90, F.main, 0.6);
      ctx.fillStyle = rgba(F.main, 0.9); ctx.beginPath(); ctx.arc(x, y, 26, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(F.core, 0.95); ctx.beginPath(); ctx.arc(x - 7, y - 7, 10, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(F.core, 0.6); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 30 + Math.sin(e.t * 20) * 3, 0, TAU); ctx.stroke();
      ctx.restore();
    },
    end(e, w) {
      for (const t of hitCircle(w, p, cx, cy, R, b.dmg, { knockback: b.knockback || 90 })) {
        applyStatus(t, { wet: true, source: p });
        t._wetUntil = Math.max(t._wetUntil || 0, w.time + (b.wet || 5));
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1.1); sparks(w, t.x, t.y - t.height * 0.5, 9, F, 110);
      }
      // the burst: a ring of water, a dome of light and a shower of droplets
      spawnEffect(w, { x: cx, y: cy, life: 0.7,
        ground(e2, ctx) {
          const k = fade(e2), u = ease(Math.min(1, e2.t * 3));
          spellSeal(ctx, cx, cy, R * (0.6 + 0.6 * u), F, 0.8 * k, e2.t, 10);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = rgba(F.main, 0.18 * k);
          ctx.beginPath(); ctx.ellipse(cx, cy, R * (0.5 + 0.6 * u), R * (0.3 + 0.36 * u), 0, 0, TAU); ctx.fill();
          ctx.restore();
        },
        render(e2, ctx) {
          const k = fade(e2), u = ease(Math.min(1, e2.t * 3));
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba(F.main, 0.9 * k * (1 - u)); ctx.lineWidth = 26 * (1 - u) + 6;
          ctx.beginPath(); ctx.ellipse(cx, cy - 18, R * (0.5 + u), R * (0.3 + u * 0.7), 0, Math.PI, TAU); ctx.stroke();
          ctx.strokeStyle = rgba(F.core, 0.8 * k * (1 - u)); ctx.lineWidth = 6;
          ctx.beginPath(); ctx.ellipse(cx, cy - 14, R * (0.42 + u * 0.9), R * (0.26 + u * 0.6), 0, Math.PI, TAU); ctx.stroke();
          glow(ctx, cx, cy - 20, R * (0.8 + u * 0.6), F.main, 0.55 * k);
          for (let i = 0; i < 12; i++) {
            const a = (i * TAU) / 12, r = R * (0.4 + u * 0.9);
            ctx.fillStyle = rgba(F.core, 0.85 * k * (1 - u));
            starPath(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6 - 30 * Math.sin(Math.PI * u), 11, 0.3, 4, a + e2.t * 5); ctx.fill();
          }
          ctx.restore();
        } });
      for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4; dust(w, cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.3, 44, F, 0.6, 24); }
      w.shake(8, 0.3);
      sfx(w, snd(p), cx, { vol: 0.9, pitch: 0.95 });
    } });
};

// ---- bubblebeam (ult): a torrent of water and bubbles rushes at the aimed spot, every bubble a different colour
MOVES.bubblebeam = (world, p, aim, b) => {
  const F = FX(p), reach = b.range || 760, dur = b.dur || 1.6, kinds = artCount('puko_bubble');
  const HUES = ['#7ad8ff', '#8affd6', '#ffe27a', '#ff9ed2', '#b89cff', '#9effa6'];
  const a0 = aim.angle, x0 = p.x, y0 = chestY(p);
  const hitAt = new Map();
  castFlash(world, p, F, 2);
  p.casting = Math.max(p.casting || 0, dur * 0.5);
  spawnEffect(world, { x: x0, y: y0, life: dur,
    update(e, w, dt) {
      // the torrent keeps washing everything in the line
      for (const t of foesOf(w, p)) {
        const dx = t.x - x0, dy = (t.y - t.height * 0.4) - y0, d = Math.hypot(dx, dy);
        if (d > reach) continue;
        let da = Math.atan2(dy, dx) - a0; da = ((da + Math.PI * 3) % TAU) - Math.PI;
        if (Math.abs(da) > (b.arc || 0.3)) continue;
        if ((hitAt.get(t) || 0) > e.t) continue;
        hitAt.set(t, e.t + (b.gap || 0.25));
        hitCircle(w, p, t.x, t.y, 30, b.dmg, { knockback: 40 });
        impactFx(w, t.x, t.y - t.height * 0.45, HUES[Math.floor(e.t * 8) % HUES.length], 1);
        sparks(w, t.x, t.y - t.height * 0.5, 7, { main: HUES[Math.floor(e.t * 6) % HUES.length], core: '#ffffff' }, 90);
      }
      if (Math.random() < dt * 40) {   // bubbles flying down the beam
        const u = Math.random(), hue = HUES[Math.floor(Math.random() * HUES.length)];
        const off = (Math.random() - 0.5) * 90;
        const bx = x0 + Math.cos(a0) * reach * u - Math.sin(a0) * off, by = y0 + Math.sin(a0) * reach * 0.75 * u + Math.cos(a0) * off * 0.6;
        const kind = kinds ? Math.floor(Math.random() * kinds) : 0, size = 30 + Math.random() * 40;
        spawnEffect(w, { x: bx, y: by, life: 0.5, render(e2, ctx) {
          const k = fade(e2), img = kinds ? art('skills/puko_bubble_' + kind) : null;
          const x = bx + Math.cos(a0) * 260 * e2.t, y = by + Math.sin(a0) * 190 * e2.t;
          ctx.save();
          if (img) drawSprite(ctx, img, x, y, { h: size, alpha: 0.85 * k, tint: hue, tintAlpha: 0.5 });
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, x, y, size * 1.5, hue, 0.5 * k);
          ctx.restore();
        } });
      }
    },
    ground(e, ctx) { spellSeal(ctx, p.x, p.y, 150, F, fade(e) * 0.8, e.t, 8); },
    render(e, ctx) {
      const k = Math.min(1, e.t * 5) * fade(e), ex = x0 + Math.cos(a0) * reach, ey = y0 + Math.sin(a0) * reach * 0.75;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const [w2, col, al] of [[86, F.main, 0.3], [48, F.alt || F.main, 0.35], [18, F.core, 0.7]]) {
        ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = w2;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
      }
      for (let i = 0; i < 7; i++) {   // the rainbow ribbon riding the torrent
        const hue = HUES[(i + Math.floor(e.t * 10)) % HUES.length], u = ((e.t * 1.6 + i / 7) % 1);
        const x = x0 + (ex - x0) * u, y = y0 + (ey - y0) * u + Math.sin(u * 9 + e.t * 10) * 26;
        ctx.fillStyle = rgba(hue, 0.85 * k); starPath(ctx, x, y, 13, 0.3, 4, e.t * 6 + i); ctx.fill();
        glow(ctx, x, y, 54, hue, 0.4 * k);
      }
      glow(ctx, ex, ey, 180, F.main, 0.4 * k);
      ctx.restore();
    } });
  world.shake(9, 0.5);
  sfx(world, snd(p), p.x, { vol: 1, pitch: 1 });
};


// ---- waterlance: spears of living water form in a ring around the Bitmon, then shoot off one by one along the aim.
// Painted light only - no drawn water picture at all (user 2026-11-17: "เลิกใช้ภาพน้ำอันนี้ ออกแบบใหม่ให้เรืองแสง").
MOVES.waterlance = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 5, charge = b.charge || 0.3, speed = b.speed || 1500, reach = b.range || 700;
  const ring = [];
  for (let i = 0; i < n; i++) ring.push({ a: (i / n) * TAU, fired: false });
  castFlash(world, p, F, 1.3);
  // the spears gather first
  spawnEffect(world, { x: p.x, y: p.y, life: charge,
    ground(e, ctx) { spellSeal(ctx, p.x, p.y, 150, F, Math.min(1, e.t * 5) * 0.8, e.t, 6); },
    render(e, ctx) {
      const k = Math.min(1, e.t * 6), u = e.t / e.life, y = chestY(p);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const q of ring) {
        const a = q.a + e.t * 3, r = 120 * (1 - u * 0.45);
        const x = p.x + Math.cos(a) * r, yy = y + Math.sin(a) * r * 0.5;
        const dir = aim.angle;
        ctx.strokeStyle = rgba(F.main, 0.75 * k); ctx.lineWidth = 13;
        ctx.beginPath(); ctx.moveTo(x - Math.cos(dir) * 34, yy - Math.sin(dir) * 20); ctx.lineTo(x + Math.cos(dir) * 34, yy + Math.sin(dir) * 20); ctx.stroke();
        ctx.strokeStyle = rgba(F.core, 0.6 * k); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x - Math.cos(dir) * 30, yy - Math.sin(dir) * 18); ctx.lineTo(x + Math.cos(dir) * 30, yy + Math.sin(dir) * 18); ctx.stroke();
        glow(ctx, x, yy, 54, F.main, 0.4 * k);
      }
      glow(ctx, p.x, y, 150 * (0.6 + u), F.main, 0.3 * k);
      ctx.restore();
    },
    end(e, w) {
      // then they fly, one after another
      for (let i = 0; i < n; i++) {
        spawnEffect(w, { x: p.x, y: p.y, life: (b.gap || 0.06) * i + 0.01, end(e2, w2) {
          if (p.dead || p.out) return;
          const spread = (i - (n - 1) / 2) * (b.fan || 0.1);
          const a = (p.aimAngle != null ? p.aimAngle : aim.angle) + spread;
          const st = { x: p.x, y: chestY(p) }, hit = new Set();
          spawnEffect(w2, { x: st.x, y: st.y, life: reach / speed,
            update(e3, w3, dt) {
              st.x += Math.cos(a) * speed * dt; st.y += Math.sin(a) * speed * 0.72 * dt;
              e3.x = st.x; e3.y = st.y + 20;
              for (const t of foesOf(w3, p)) {
                if (hit.has(t) || Math.hypot(t.x - st.x, (t.y - t.height * 0.4) - st.y) > (t.radius || 30) + 40) continue;
                hit.add(t);
                hitCircle(w3, p, t.x, t.y, 26, b.dmg, { knockback: b.knockback || 70 });
                impactFx(w3, t.x, t.y - t.height * 0.45, F.main, 1); sparks(w3, st.x, st.y, 8, F, 90);
                spawnEffect(w3, { x: st.x, y: st.y, life: 0.28, render(e4, ctx) {   // a splash ring where it bites
                  const kk = fade(e4), uu = ease(Math.min(1, e4.t * 5));
                  ctx.save(); ctx.globalCompositeOperation = 'lighter';
                  ctx.strokeStyle = rgba(F.core, 0.85 * kk * (1 - uu)); ctx.lineWidth = 6 * (1 - uu) + 2;
                  ctx.beginPath(); ctx.arc(st.x, st.y, 30 * (0.4 + uu), 0, TAU); ctx.stroke();
                  glow(ctx, st.x, st.y, 70, F.main, 0.5 * kk);
                  ctx.restore();
                } });
              }
            },
            render(e3, ctx) {
              const k = fade(e3), L = 92, W = 17;
              ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(a);
              // SOLID first so it reads on a bright map: a dark water edge, the blue body, a lit spine. The glow comes after.
              ctx.fillStyle = rgba(F.dark, 0.7 * k);
              ctx.beginPath(); ctx.moveTo(L * 1.04, 0); ctx.quadraticCurveTo(0, W * 1.25, -L * 0.6, 0); ctx.quadraticCurveTo(0, -W * 1.25, L * 1.04, 0); ctx.fill();
              ctx.fillStyle = rgba(F.main, 0.98 * k);
              ctx.beginPath(); ctx.moveTo(L, 0); ctx.quadraticCurveTo(0, W, -L * 0.55, 0); ctx.quadraticCurveTo(0, -W, L, 0); ctx.fill();
              ctx.fillStyle = rgba(F.alt || F.core, 0.65 * k);
              ctx.beginPath(); ctx.moveTo(L * 0.8, 0); ctx.quadraticCurveTo(0, W * 0.42, -L * 0.25, 0); ctx.quadraticCurveTo(0, -W * 0.1, L * 0.8, 0); ctx.fill();
              ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = rgba(F.main, 0.3 * k); ctx.lineWidth = 14;   // a short tail, not a long white smear
              ctx.beginPath(); ctx.moveTo(-L * 1.3, 0); ctx.lineTo(-L * 0.3, 0); ctx.stroke();
              ctx.strokeStyle = rgba(F.core, 0.7 * k); ctx.lineWidth = 3;
              ctx.beginPath(); ctx.moveTo(L * 0.9, 0); ctx.lineTo(-L * 0.2, 0); ctx.stroke();
              glow(ctx, L * 0.78, 0, 54, F.main, 0.4 * k);
              ctx.fillStyle = rgba(F.core, 0.8 * k); starPath(ctx, L, 0, 12, 0.3, 4, e3.t * 8); ctx.fill();
              ctx.restore();
            } });
          sfx(w2, snd(p), p.x, { vol: 0.45, pitch: 1.25 + Math.random() * 0.25 });
        } });
      }
      w.shake(5, 0.18);
    } });
};


// ---- waterstream: pulses of CLEAR water shoot forward - a see-through teardrop of water with light inside, a tail of
// spray and a splash when it lands. Nothing solid, nothing spear-like (user 2026-11-17: "ทำให้เหมือนน้ำ ทำใสๆ เรืองแสง").
MOVES.waterstream = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 5, speed = b.speed || 1150, reach = b.range || 680;
  castFlash(world, p, F, 1.2);
  for (let i = 0; i < n; i++) {
    spawnEffect(world, { x: p.x, y: p.y, life: (b.gap || 0.08) * i + 0.01, end(e, w) {
      if (p.dead || p.out) return;
      const a = (p.aimAngle != null ? p.aimAngle : aim.angle) + (Math.random() - 0.5) * (b.spread || 0.12);
      const st = { x: p.x, y: chestY(p), t: 0 }, hit = new Set();
      const drops = [];
      for (let j = 0; j < 7; j++) drops.push({ o: Math.random(), s: 3 + Math.random() * 5, ph: Math.random() * TAU });
      spawnEffect(w, { x: st.x, y: st.y, life: reach / speed,
        update(e2, w2, dt) {
          st.t += dt;
          st.x += Math.cos(a) * speed * dt; st.y += Math.sin(a) * speed * 0.72 * dt;
          e2.x = st.x; e2.y = st.y + 20;
          for (const t of foesOf(w2, p)) {
            if (hit.has(t) || Math.hypot(t.x - st.x, (t.y - t.height * 0.4) - st.y) > (t.radius || 30) + 44) continue;
            hit.add(t);
            hitCircle(w2, p, t.x, t.y, 28, b.dmg, { knockback: b.knockback || 60 });
            impactFx(w2, t.x, t.y - t.height * 0.45, F.main, 0.9);
            // a splash of clear water, not a star burst
            spawnEffect(w2, { x: st.x, y: st.y, life: 0.34, render(e3, ctx) {
              const k = fade(e3), u = ease(Math.min(1, e3.t * 4));
              ctx.save();
              ctx.strokeStyle = rgba(F.main, 0.5 * k * (1 - u)); ctx.lineWidth = 7 * (1 - u) + 2;
              ctx.beginPath(); ctx.ellipse(st.x, st.y, 40 * (0.4 + u), 40 * (0.4 + u) * 0.55, 0, 0, TAU); ctx.stroke();
              for (let q = 0; q < 8; q++) {
                const ang = (q * TAU) / 8, r = 44 * u;
                ctx.fillStyle = rgba(F.core, 0.55 * k * (1 - u));
                ctx.beginPath(); ctx.ellipse(st.x + Math.cos(ang) * r, st.y + Math.sin(ang) * r * 0.6 - 10 * u, 5, 7, ang, 0, TAU); ctx.fill();
              }
              ctx.globalCompositeOperation = 'lighter';
              glow(ctx, st.x, st.y, 70 * (0.6 + u), F.main, 0.4 * k);
              ctx.restore();
            } });
          }
        },
        render(e2, ctx) {
          const k = fade(e2), L = 74, W = 26, x = st.x, y = st.y;
          ctx.save(); ctx.translate(x, y); ctx.rotate(a);
          // 1. the tail: a thin spray of droplets left behind
          for (const d of drops) {
            const u = d.o, dx = -L * (0.6 + u * 2.4), dy = Math.sin(st.t * 14 + d.ph) * (10 + u * 16);
            ctx.fillStyle = rgba(F.main, 0.3 * k * (1 - u));
            ctx.beginPath(); ctx.ellipse(dx, dy, d.s, d.s * 1.3, 0, 0, TAU); ctx.fill();
          }
          // 2. the body: a CLEAR teardrop - a soft gradient you can see the map through
          const g = ctx.createRadialGradient(L * 0.15, 0, 4, L * 0.1, 0, L * 0.9);
          g.addColorStop(0, rgba(F.core, 0.55 * k));
          g.addColorStop(0.45, rgba(F.main, 0.3 * k));
          g.addColorStop(1, rgba(F.main, 0.05 * k));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(L, 0); ctx.quadraticCurveTo(L * 0.1, W, -L * 0.9, 0); ctx.quadraticCurveTo(L * 0.1, -W, L, 0); ctx.fill();
          // 3. the surface: a thin lit rim and one white glint, like light on water
          ctx.strokeStyle = rgba(F.core, 0.55 * k); ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(L, 0); ctx.quadraticCurveTo(L * 0.1, W, -L * 0.9, 0); ctx.quadraticCurveTo(L * 0.1, -W, L, 0); ctx.stroke();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = rgba('#ffffff', 0.5 * k);
          ctx.beginPath(); ctx.ellipse(L * 0.25, -W * 0.35, L * 0.2, W * 0.12, -0.25, 0, TAU); ctx.fill();
          glow(ctx, L * 0.45, 0, 74, F.main, 0.35 * k);
          ctx.restore();
        } });
      sfx(w, snd(p), p.x, { vol: 0.4, pitch: 1.3 + Math.random() * 0.25 });
    } });
  }
  world.shake(4, 0.14);
};


// ================================================================== PANDAMON's own set (b005, wind) - as asked
// (user 2026-11-17: 1 เมล็ดพืช 3 แฉกวางพื้น เหยียบแล้วติด 2 วิ ดูดเลือด ดาเมจศัตรูเหลือครึ่ง / 2 ลมใบไม้เรืองแสงพุ่งใส่เป้าหมาย /
//  3 บัฟความเร็ว + โล่พลังเขียวเรืองแสง / อัลติ ลำแสงพลังสีเขียว)
const LEAF = { main: '#5fe0a0', core: '#eaffe8', alt: '#b8ff7a', dark: '#0d3a22' };
const G_DARK = '#1f6b3a', G_LIGHT = '#8affa6';   // the two greens every Pandamon leaf is painted from

// ---- seedtrap: seeds are thrown TO THE SPOT THE MOUSE POINTS AT (user 2026-11-17 "ให้โยนให้ตามเป้าที่เล็ง") and open into
// glowing snares. Art: skills/panda_seed_0 (seed) / _1 (snare) / _2 (vine), painted shapes when they are missing.
MOVES.seedtrap = (world, p, aim, b) => {
  const F = LEAF, n = b.n || 3, R = b.r || 86;
  // where the mouse points, anywhere on the field - the seeds spread around that spot
  const tx = aim && aim.x != null ? aim.x : p.x + Math.cos(aim.angle) * (b.range || 420);
  const ty = aim && aim.y != null ? aim.y : p.y + Math.sin(aim.angle) * (b.range || 420) * 0.6;
  castFlash(world, p, F, 1.1);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Math.random(), d = (b.spread || 90) * (0.4 + Math.random() * 0.6);
    const x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d * 0.6;
    const x0 = p.x, y0 = chestY(p), high = 150 + Math.hypot(x - x0, y - y0) * 0.22;
    spawnEffect(world, { x, y, life: b.fly || 0.42,
      ground(e, ctx) {   // where it will land
        const k = Math.min(1, e.t * 4);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba(F.main, 0.45 * k); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(x, y, R * 0.6, R * 0.36, 0, 0, TAU); ctx.stroke();
        ctx.restore();
      },
      render(e, ctx) {
        const u = e.t / e.life, px = x0 + (x - x0) * u, py = y0 + (y - y0) * u - Math.sin(Math.PI * u) * high;
        ctx.save(); ctx.translate(px, py); ctx.rotate(e.t * 7);
        // a clear seed of light
        const sg = ctx.createRadialGradient(-3, -3, 2, 0, 0, 16);
        sg.addColorStop(0, rgba(F.core, 0.85)); sg.addColorStop(0.6, rgba(G_LIGHT, 0.45)); sg.addColorStop(1, rgba(G_DARK, 0.12));
        ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, 0, 15, 11, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(G_LIGHT, 0.7); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 0, 15, 11, 0, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, 0, 0, 54, F.main, 0.55);
        ctx.restore();
      },
      end(e, w) {
        let used = false, open = 0;
        sparks(w, x, y, 6, F, 60, 0.5);
        spawnEffect(w, { x, y, life: b.dur || 12,
          update(e2, w2, dt) {
            open = Math.min(1, open + dt * 2.6);
            if (used) return;
            for (const t of foesOf(w2, p)) {
              if (Math.hypot(t.x - x, (t.y - y) / 0.6) > R + (t.radius || 20)) continue;
              used = true;
              e2.life = e2.t + 0.5;
              if (t.status) { t.status.root = Math.max(t.status.root || 0, b.hold || 2); t.status.stun = Math.max(t.status.stun || 0, b.hold || 2); }
              t._weakUntil = Math.max(t._weakUntil || 0, w2.time + (b.weakFor || 4));
              t._weakAmt = Math.max(t._weakAmt || 0, b.weak || 0.5);
              hitCircle(w2, p, t.x, t.y, 26, b.dmg, { knockback: 0 });
              heal(w2, p, Math.max(1, Math.round(b.dmg * (b.steal || 0.6))), p);
              impactFx(w2, t.x, t.y - t.height * 0.45, F.main, 1);
              sparks(w2, t.x, t.y - t.height * 0.4, 10, F, 90);
              // the vine coils up the prey (drawn art when it is there)
              spawnEffect(w2, { x: t.x, y: t.y, life: (b.hold || 2) + 0.3, render(e3, ctx) {
                const k = fade(e3), hh = (t.height || 90) * 0.95;
                ctx.save(); ctx.lineCap = 'round';
                for (let v = 0; v < 5; v++) {   // clear vines of light winding up the prey
                  const ph = e3.t * 3 + v;
                  for (const [wd, col, al] of [[11, G_DARK, 0.4], [5, G_LIGHT, 0.75], [2, F.core, 0.8]]) {
                    ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = wd;
                    ctx.beginPath();
                    for (let j = 0; j <= 10; j++) { const u2 = j / 10, px2 = t.x + Math.sin(u2 * 6 + ph) * 26 * (1 - u2 * 0.4), py2 = t.y - u2 * hh; j ? ctx.lineTo(px2, py2) : ctx.moveTo(px2, py2); }
                    ctx.stroke();
                  }
                }
                ctx.globalCompositeOperation = 'lighter';
                glow(ctx, t.x, t.y - hh * 0.5, 100, F.main, 0.45 * k);
                ctx.restore();
              } });
              sfx(w2, 'slash', x, { vol: 0.5, pitch: 1.1 });
              break;
            }
          },
          ground(e2, ctx) {
            const k = used ? fade(e2) : Math.min(1, e2.t * 3) * Math.min(1, (e2.life - e2.t) * 2);
            const pulse = 0.9 + 0.12 * Math.sin(e2.t * 3);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = rgba(F.main, 0.4 * k); ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(x, y, R * 0.75 * pulse, R * 0.45 * pulse, 0, 0, TAU); ctx.stroke();
            for (let i2 = 0; i2 < 6; i2++) {   // roots creeping out of the snare
              const a2 = e2.t * 0.4 + (i2 * TAU) / 6;
              ctx.strokeStyle = rgba(F.dark, 0.5 * k); ctx.lineWidth = 4;
              ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a2) * R * 0.8, y + Math.sin(a2) * R * 0.48); ctx.stroke();
            }
            ctx.restore();
          },
          render(e2, ctx) {
            const k = used ? fade(e2) : Math.min(1, e2.t * 3) * Math.min(1, (e2.life - e2.t) * 2);
            // A CLEAR SPROUT OF LIGHT (user 2026-11-17 "ทำใสๆ เรืองแสงแทน"): a see-through green bell with three shoots of
            // light inside it - you can see the ground through the whole thing. No drawn picture.
            const sp = ease(open), pulse = 1 + 0.1 * Math.sin(e2.t * 3.4), H = 76 * sp * pulse;
            ctx.save();
            const g = ctx.createRadialGradient(x, y - H * 0.45, 6, x, y - H * 0.3, H * 0.95);
            g.addColorStop(0, rgba(F.core, 0.4 * k));
            g.addColorStop(0.5, rgba(G_LIGHT, 0.2 * k));
            g.addColorStop(1, rgba(G_DARK, 0.04 * k));
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.ellipse(x, y - H * 0.35, H * 0.62, H * 0.6, 0, 0, TAU); ctx.fill();
            ctx.lineCap = 'round';
            for (let j = 0; j < 3; j++) {
              const a2 = -Math.PI / 2 + (j - 1) * 0.8, L = H * 0.78, ph = Math.sin(e2.t * 2.4 + j) * 0.12;
              const ex = x + Math.cos(a2 + ph) * L, ey = y - 6 + Math.sin(a2 + ph) * L * 0.85;
              ctx.strokeStyle = rgba(G_DARK, 0.5 * k); ctx.lineWidth = 7;   // the shoot: a soft dark core you can see through
              ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.quadraticCurveTo(x + Math.cos(a2 + ph) * L * 0.4, y - 4 + Math.sin(a2 + ph) * L * 0.4, ex, ey); ctx.stroke();
              ctx.globalCompositeOperation = 'lighter';
              ctx.strokeStyle = rgba(G_LIGHT, 0.75 * k); ctx.lineWidth = 3;
              ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.quadraticCurveTo(x + Math.cos(a2 + ph) * L * 0.4, y - 4 + Math.sin(a2 + ph) * L * 0.4, ex, ey); ctx.stroke();
              // a clear leaf of light at the tip
              ctx.fillStyle = rgba(G_LIGHT, 0.45 * k);
              ctx.beginPath(); ctx.ellipse(ex, ey, 13, 7, a2, 0, TAU); ctx.fill();
              ctx.fillStyle = rgba(F.core, 0.5 * k);
              ctx.beginPath(); ctx.ellipse(ex, ey, 7, 3.4, a2, 0, TAU); ctx.fill();
              glow(ctx, ex, ey, 44, G_LIGHT, 0.4 * k);
              ctx.globalCompositeOperation = 'source-over';
            }
            ctx.globalCompositeOperation = 'lighter';
            for (let j = 0; j < 4; j++) {   // motes drifting up out of the sprout
              const u2 = ((e2.t * 0.6 + j / 4) % 1);
              ctx.fillStyle = rgba(F.core, 0.6 * k * (1 - u2));
              starPath(ctx, x + Math.sin(e2.t * 2 + j * 2) * 16, y - 10 - u2 * 70, 6, 0.3, 4, e2.t * 3 + j); ctx.fill();
            }
            glow(ctx, x, y - H * 0.4, 86 * pulse, G_LIGHT, 0.3 * k);
            ctx.restore();
          } });
      } });
  }
  sfx(world, 'slash', p.x, { vol: 0.5, pitch: 1.3 });
};

// ---- leafwind: a gust carrying glowing leaves rushes at whatever is aimed at
MOVES.leafwind = (world, p, aim, b) => {
  const F = LEAF, reach = b.range || 600, dur = b.dur || 0.6, wide = b.width || 150;
  const a0 = aim.angle, x0 = p.x, y0 = chestY(p);
  const hit = new Set(), leaves = [];
  for (let i = 0; i < 26; i++) leaves.push({ o: Math.random(), off: (Math.random() - 0.5) * wide, sp: 0.7 + Math.random() * 0.8, r: Math.random() * TAU, s: 10 + Math.random() * 11, kind: i });
  castFlash(world, p, F, 1.3);
  spawnEffect(world, { x: x0, y: y0, life: dur,
    update(e, w, dt) {
      const u = e.t / e.life, hx = x0 + Math.cos(a0) * reach * u, hy = y0 + Math.sin(a0) * reach * 0.72 * u;
      for (const t of foesOf(w, p)) {
        if (hit.has(t) || Math.hypot(t.x - hx, (t.y - t.height * 0.4) - hy) > wide * 0.7) continue;
        hit.add(t);
        hitCircle(w, p, t.x, t.y, 30, b.dmg, { knockback: b.knockback || 80 });
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1); sparks(w, t.x, t.y - t.height * 0.5, 8, F, 90);
      }
      if (Math.random() < dt * 20) sparks(w, hx, hy, 1, F, 40, 0.4);
    },
    render(e, ctx) {
      const k = fade(e), u = e.t / e.life;
      ctx.save();
      // the gust: three curved bands of wind
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const off = (i - 1) * wide * 0.3, sway = Math.sin(e.t * 9 + i) * 20;
        ctx.strokeStyle = rgba(F.main, 0.4 * k); ctx.lineWidth = 16 - i * 3;
        ctx.beginPath();
        for (let j = 0; j <= 12; j++) {
          const uu = (j / 12) * u, px = x0 + Math.cos(a0) * reach * uu - Math.sin(a0) * (off + Math.sin(uu * 7 + e.t * 8) * 26 + sway);
          const py = y0 + Math.sin(a0) * reach * 0.72 * uu + Math.cos(a0) * (off + Math.sin(uu * 7 + e.t * 8) * 26 + sway) * 0.6;
          j ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      // the leaves riding it: the drawn two-tone leaves when they exist, else painted light / dark green blades
      for (const lf of leaves) {
        const uu = Math.min(1, u * lf.sp + lf.o * 0.3);
        const px = x0 + Math.cos(a0) * reach * uu - Math.sin(a0) * (lf.off + Math.sin(uu * 8 + lf.r) * 24);
        const py = y0 + Math.sin(a0) * reach * 0.72 * uu + Math.cos(a0) * (lf.off + Math.sin(uu * 8 + lf.r) * 24) * 0.6;
        const rot = lf.r + e.t * 7;
        // THE PAINTED LEAF (user 2026-11-17 "เอาแบบเดิมกลับมา เปลี่ยนสีใบไม้ให้เป็นเขียวอ่อนเข้ม"): a DARK green blade with a
        // LIGHT green half and a glowing vein - no drawn picture.
        ctx.save(); ctx.translate(px, py); ctx.rotate(rot);
        ctx.fillStyle = rgba(G_DARK, 0.9 * k);
        ctx.beginPath(); ctx.ellipse(0, 0, lf.s * 1.15, lf.s * 0.5, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(G_LIGHT, 0.85 * k);   // the lit half of the blade
        ctx.beginPath(); ctx.ellipse(0, -lf.s * 0.12, lf.s * 1.02, lf.s * 0.3, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(G_LIGHT, 0.9 * k); ctx.lineWidth = 2;   // the rim
        ctx.beginPath(); ctx.ellipse(0, 0, lf.s * 1.15, lf.s * 0.5, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba(F.core, 0.8 * k); ctx.lineWidth = 1.8;   // the vein
        ctx.beginPath(); ctx.moveTo(-lf.s * 1.1, 0); ctx.lineTo(lf.s * 1.1, 0); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, 0, 0, lf.s * 3.4, G_LIGHT, 0.4 * k);
        ctx.restore();
      }
      ctx.restore();
    } });
  world.shake(4, 0.16);
  sfx(world, 'slash', p.x, { vol: 0.7, pitch: 1.15 });
};

// ---- windguard: a green shield of light wraps the Bitmon and it runs faster for a while
MOVES.windguard = (world, p, aim, b) => {
  const F = LEAF, dur = b.dur || 8;
  if (p.buffs && p.buffs.speed) { p.buffs.speed.v = Math.max(p.buffs.speed.v, b.speedUp || 0.45); p.buffs.speed.t = Math.max(p.buffs.speed.t, dur); }
  if (p.buffs && p.buffs.aspd) { p.buffs.aspd.v = Math.max(p.buffs.aspd.v, b.aspd || 0.25); p.buffs.aspd.t = Math.max(p.buffs.aspd.t, dur); }
  p.takenMul = Math.min(p.takenMul == null ? 1 : p.takenMul, 1 - (b.armor || 0.25));   // the shield soaks part of every hit
  castFlash(world, p, F, 1.6);
  const leaves = [];
  for (let i = 0; i < 10; i++) leaves.push({ a: (i / 10) * TAU, r: 60 + Math.random() * 30, z: Math.random() * 60, s: 10 + Math.random() * 6 });
  spawnEffect(world, { x: p.x, y: p.y, life: dur,
    update(e, w, dt) { e.x = p.x; e.y = p.y; for (const lf of leaves) { lf.a += dt * 1.6; lf.z += dt * 18; if (lf.z > 90) lf.z = 0; } },
    ground(e, ctx) { spellSeal(ctx, p.x, p.y, 110, F, Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2) * 0.7, e.t, 6); },
    render(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2), y = p.y - p.height * 0.5, R = p.height * 0.72;
      ctx.save();
      // the dome: see-through green glass with a lit rim
      const g = ctx.createRadialGradient(p.x - R * 0.3, y - R * 0.3, R * 0.1, p.x, y, R);
      g.addColorStop(0, rgba(F.core, 0.12 * k)); g.addColorStop(0.75, rgba(F.main, 0.12 * k)); g.addColorStop(1, rgba(F.main, 0.4 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, y, R, R * 1.05, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(F.main, 0.7 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, y, R, R * 1.05, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba('#ffffff', 0.35 * k);
      ctx.beginPath(); ctx.ellipse(p.x - R * 0.35, y - R * 0.5, R * 0.22, R * 0.1, -0.5, 0, TAU); ctx.fill();
      // leaves turning around the dome
      for (const lf of leaves) {
        const x = p.x + Math.cos(lf.a) * lf.r, yy = y + Math.sin(lf.a) * lf.r * 0.45 - lf.z * 0.3;
        ctx.save(); ctx.translate(x, yy); ctx.rotate(lf.a + e.t * 3);
        ctx.fillStyle = rgba(F.alt, 0.9 * k);
        ctx.beginPath(); ctx.ellipse(0, 0, lf.s, lf.s * 0.4, 0, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, 0, 0, lf.s * 3, F.main, 0.35 * k);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, y, R * 1.9, F.main, 0.25 * k);
      ctx.restore();
    },
    end(e, w) { if (p.takenMul != null && p.takenMul >= 1 - (b.armor || 0.25)) p.takenMul = null; } });
  sfx(world, 'holy', p.x, { vol: 0.7, pitch: 1.2 });
};

// ---- greenbeam (ult): a wide beam of green light pours out along the aim
MOVES.greenbeam = (world, p, aim, b) => {
  const F = LEAF, reach = b.range || 900, dur = b.dur || 1.4, wide = b.width || 150;
  const a0 = aim.angle, x0 = p.x, y0 = chestY(p);
  const hitAt = new Map();
  castFlash(world, p, F, 2);
  p.casting = Math.max(p.casting || 0, dur * 0.6);
  spawnEffect(world, { x: x0, y: y0, life: dur,
    update(e, w, dt) {
      for (const t of foesOf(w, p)) {
        const dx = t.x - x0, dy = (t.y - t.height * 0.4) - y0, d = Math.hypot(dx, dy);
        if (d > reach) continue;
        let da = Math.atan2(dy, dx) - a0; da = ((da + Math.PI * 3) % TAU) - Math.PI;
        if (Math.abs(da) > (b.arc || 0.2)) continue;
        if ((hitAt.get(t) || 0) > e.t) continue;
        hitAt.set(t, e.t + (b.gap || 0.2));
        hitCircle(w, p, t.x, t.y, 30, b.dmg, { knockback: 30 });
        impactFx(w, t.x, t.y - t.height * 0.45, F.main, 1.1); sparks(w, t.x, t.y - t.height * 0.5, 8, F, 100);
      }
      if (Math.random() < dt * 26) {
        const u = Math.random();
        sparks(w, x0 + Math.cos(a0) * reach * u, y0 + Math.sin(a0) * reach * 0.72 * u + (Math.random() - 0.5) * wide, 1, F, 50, 0.5);
      }
    },
    ground(e, ctx) { spellSeal(ctx, p.x, p.y, 170, F, fade(e) * 0.8, e.t, 8); },
    render(e, ctx) {
      const k = Math.min(1, e.t * 6) * fade(e), grow = Math.min(1, e.t * 7);
      const ex = x0 + Math.cos(a0) * reach * grow, ey = y0 + Math.sin(a0) * reach * 0.72 * grow;
      ctx.save(); ctx.lineCap = 'round';
      // a dark edge and a solid green body FIRST, so the beam reads green instead of burning white on a bright map
      for (const [w2, col, al] of [[wide * 1.05, F.dark, 0.22], [wide * 0.72, F.main, 0.5], [wide * 0.42, F.alt, 0.5]]) {
        ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = w2;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const [w2, col, al] of [[wide * 0.3, F.main, 0.3], [wide * 0.1, F.core, 0.7]]) {
        ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = w2;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
      }
      // rings running down the beam + leaves spinning in it
      for (let i = 0; i < 6; i++) {
        const u = ((e.t * 1.4 + i / 6) % 1), x = x0 + (ex - x0) * u, y = y0 + (ey - y0) * u;
        ctx.strokeStyle = rgba(F.core, 0.45 * k); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(x, y, wide * 0.26, wide * 0.38, a0, 0, TAU); ctx.stroke();
      }
      glow(ctx, ex, ey, wide * 1.6, F.main, 0.4 * k);
      ctx.fillStyle = rgba(F.core, 0.7 * k); starPath(ctx, ex, ey, wide * 0.55, 0.3, 4, e.t * 5); ctx.fill();
      ctx.restore();
    } });
  world.shake(9, 0.5);
  sfx(world, 'holy', p.x, { vol: 1, pitch: 0.95 });
};


// ================================================================== PUIMON's own set (b006, the fluff moth) - as asked
// (user 2026-11-17: 1 ลูกไล่ตาม 3 ลูก ฟ้า ขาว เขียว ดาเมจเบา / E แฉกหลายสีก้อนใหญ่ / R ทอร์นาโดแสงหมุนพุ่งขึ้น /
//  อัลติ ผงแสงรุ้ง 3 สีตกลงมากระแทกพื้นแล้วเหลือละอองเรืองแสงบนพื้น)
const PUI3 = ['#7ad8ff', '#ffffff', '#8affa6'];                                  // cyan-blue / white / green
const PUI_MANY = ['#7ad8ff', '#ffffff', '#8affa6', '#ffe27a', '#ff9ed2', '#b89cff'];

// ---- trioseek: three soft lights that chase the nearest foes - cyan, white and green, light damage each
MOVES.trioseek = (world, p, aim, b) => {
  const F = FX(p);
  castFlash(world, p, F, 1);
  for (let i = 0; i < (b.n || 3); i++) {
    const hue = PUI3[i % PUI3.length], C = { main: hue, core: '#ffffff', alt: hue, dark: '#0a2a30' };
    const a0 = aim.angle + (i - 1) * 0.75;
    const w0 = { x: p.x, y: chestY(p), vx: Math.cos(a0) * (b.speed || 620), vy: Math.sin(a0) * (b.speed || 620) * 0.7, trail: [] };
    spawnEffect(world, { x: w0.x, y: w0.y, life: b.life || 2.4,
      update(e, w, dt) {
        let best = null, bd = 1e9;
        for (const t of foesOf(w, p)) { const d = Math.hypot(t.x - w0.x, t.y - w0.y); if (d < bd) { bd = d; best = t; } }
        if (best && e.t > 0.22) {
          const want = Math.atan2((best.y - best.height * 0.4 - w0.y) * 1.3, best.x - w0.x), cur = Math.atan2(w0.vy, w0.vx);
          const d = ((want - cur + Math.PI * 3) % TAU) - Math.PI;
          const a = cur + Math.max(-(b.turn || 6) * dt, Math.min((b.turn || 6) * dt, d));
          w0.vx = Math.cos(a) * (b.speed || 620); w0.vy = Math.sin(a) * (b.speed || 620) * 0.7;
        }
        w0.x += w0.vx * dt; w0.y += w0.vy * dt; e.x = w0.x; e.y = w0.y + 1;
        w0.trail.push(w0.x, w0.y); if (w0.trail.length > 30) w0.trail.splice(0, 2);
        for (const t of foesOf(w, p)) {
          if (Math.hypot(t.x - w0.x, t.y - t.height * 0.4 - w0.y) > (t.radius || 30) + 20) continue;
          hitCircle(w, p, w0.x, w0.y, 24, b.dmg, { knockback: 14 });
          impactFx(w, t.x, t.y - t.height * 0.45, hue, 0.7); sparks(w, w0.x, w0.y, 7, C, 70);
          e.t = e.life; break;
        }
      },
      render(e, ctx) {
        const k = fade(e), n = w0.trail.length / 2;
        ctx.save(); ctx.lineCap = 'round';
        for (let j = 1; j < n; j++) {
          const kk = j / n;
          ctx.strokeStyle = rgba('#0b1c33', 0.3 * kk * k); ctx.lineWidth = 14 * kk + 3;
          ctx.beginPath(); ctx.moveTo(w0.trail[(j - 1) * 2], w0.trail[(j - 1) * 2 + 1]); ctx.lineTo(w0.trail[j * 2], w0.trail[j * 2 + 1]); ctx.stroke();
          ctx.strokeStyle = rgba(hue, 0.75 * kk * k); ctx.lineWidth = 8 * kk + 1;
          ctx.beginPath(); ctx.moveTo(w0.trail[(j - 1) * 2], w0.trail[(j - 1) * 2 + 1]); ctx.lineTo(w0.trail[j * 2], w0.trail[j * 2 + 1]); ctx.stroke();
        }
        ctx.fillStyle = rgba('#0b1c33', 0.6 * k); starPath(ctx, w0.x, w0.y, 34, 0.34, 4, e.t * 7); ctx.fill();
        ctx.beginPath(); ctx.arc(w0.x, w0.y, 21, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(hue, 0.98 * k); starPath(ctx, w0.x, w0.y, 29, 0.34, 4, e.t * 7); ctx.fill();
        ctx.beginPath(); ctx.arc(w0.x, w0.y, 16, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba('#ffffff', 0.95 * k); ctx.beginPath(); ctx.arc(w0.x, w0.y, 7, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, w0.x, w0.y, 44, hue, 0.55 * k);
        ctx.restore();
      } });
  }
  sfx(world, 'holy', p.x, { vol: 0.45, pitch: 1.5 });
};

// ---- prismburst: big glowing orbs fly out in every direction, each one a different colour
MOVES.prismburst = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 10;
  castFlash(world, p, F, 1.6);
  for (let i = 0; i < n; i++) {
    const hue = PUI_MANY[i % PUI_MANY.length], C = { main: hue, core: '#ffffff', alt: hue, dark: '#101830' };
    const a = aim.angle + ((i / n) - 0.5) * (b.spread || TAU * 0.8);
    const m = handPos(p, a), size = b.size || 1.6;
    const q = world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p,
      style: 'orb', speed: (b.speed || 620) * (0.85 + Math.random() * 0.3), dmg: b.dmg, color: hue, core: '#ffffff',
      glow: 120, radius: 24 * size, size, life: (b.range || 520) / (b.speed || 620), kind: 'wind',
      onHit(w, t, pr) { impactFx(w, pr.x, pr.y - pr.z, hue, 1); sparks(w, pr.x, pr.y - pr.z, 8, C, 90); } }));
    q.render = function render(ctx) {
      const x = this.x, y = this.y - this.z, r = 20 * size;
      ctx.save();
      this._trail((tx, ty, kk) => { ctx.fillStyle = rgba(hue, 0.5 * kk); ctx.beginPath(); ctx.arc(tx, ty, r * kk * 0.9 + 1, 0, TAU); ctx.fill(); });
      ctx.fillStyle = rgba('#0b1c33', 0.4); ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.12, x, y, r);
      g.addColorStop(0, rgba('#ffffff', 0.98)); g.addColorStop(0.45, rgba(hue, 0.95)); g.addColorStop(1, rgba(hue, 0.6));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#ffffff', 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba(hue, 0.55); starPath(ctx, x, y, r * 1.5, 0.28, 4, this.age * 6); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y, r * 2.4, hue, 0.5);
      ctx.restore();
    };
  }
  world.shake(5, 0.2);
  sfx(world, 'holy', p.x, { vol: 0.8, pitch: 1.1 });
};

// ---- lighttornado: a spinning tower of light rises on the spot, pulling and lifting whatever is close
MOVES.lighttornado = (world, p, aim, b) => {
  const F = FX(p), R = b.r || 190, H = b.high || 320, dur = b.dur || 3;
  const cx = aim && aim.x != null ? aim.x : p.x + 200, cy = aim && aim.y != null ? aim.y : p.y;
  let tick = 0;
  const motes = [];
  for (let i = 0; i < 40; i++) motes.push({ a: Math.random() * TAU, z: Math.random(), s: 3 + Math.random() * 5, hue: PUI_MANY[i % PUI_MANY.length], v: 0.5 + Math.random() * 0.9 });
  castFlash(world, p, F, 1.6);
  spawnEffect(world, { x: cx, y: cy, life: dur,
    update(e, w, dt) {
      for (const m of motes) { m.z += m.v * dt * 0.55; if (m.z > 1) m.z -= 1; m.a += dt * (2.6 + m.v); }
      for (const t of foesOf(w, p)) {   // sucked towards the eye of the storm
        const dx = cx - t.x, dy = cy - t.y, d = Math.hypot(dx, dy);
        if (d > R * 1.3 || d < 4) continue;
        t.x += (dx / d) * (b.pull || 150) * dt; t.y += (dy / d) * (b.pull || 150) * dt * 0.6;
      }
      tick -= dt;
      if (tick > 0) return;
      tick = b.tick || 0.4;
      for (const t of hitCircle(w, p, cx, cy, R, b.dmg, { knockback: 10 })) {
        impactFx(w, t.x, t.y - t.height * 0.5, PUI_MANY[Math.floor(e.t * 6) % PUI_MANY.length], 0.6);
      }
      sfx(w, 'slash', cx, { vol: 0.3, pitch: 1.3 });
    },
    ground(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      spellSeal(ctx, cx, cy, R * 0.9, F, 0.6 * k, e.t, 8);
    },
    render(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2), rise = ease(Math.min(1, e.t * 2));
      ctx.save();
      const topR = R * 1.13 * rise, topY = cy - H * rise;
      ctx.fillStyle = rgba('#0b1c33', 0.3 * k);
      ctx.beginPath(); ctx.moveTo(cx - R * 0.28 * rise, cy); ctx.lineTo(cx - topR, topY); ctx.lineTo(cx + topR, topY); ctx.lineTo(cx + R * 0.28 * rise, cy); ctx.closePath(); ctx.fill();
      // the funnel: rings of light, narrow at the floor, wide at the top
      for (let i = 0; i < 9; i++) {
        const u = i / 8, y = cy - H * rise * u, rr = R * (0.28 + 0.85 * u) * rise;
        const hue = PUI_MANY[(i + Math.floor(e.t * 8)) % PUI_MANY.length];
        const wob = Math.sin(e.t * 3 + u * 4) * 14;
        ctx.strokeStyle = rgba('#0b1c33', 0.35 * k); ctx.lineWidth = 12;
        ctx.beginPath(); ctx.ellipse(cx + wob, y, rr, rr * 0.35, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba(hue, 0.95 * k); ctx.lineWidth = 6;
        ctx.beginPath(); ctx.ellipse(cx + wob, y, rr, rr * 0.35, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.5 * k); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx + wob, y, rr, rr * 0.35, 0, 0, TAU); ctx.stroke();
      }
      // the motes spiralling up inside it
      for (const m of motes) {
        const y = cy - H * rise * m.z, rr = R * (0.25 + 0.8 * m.z) * rise;
        const x = cx + Math.cos(m.a) * rr, yy = y + Math.sin(m.a) * rr * 0.32;
        ctx.fillStyle = rgba('#0b1c33', 0.3 * k); starPath(ctx, x, yy, m.s * 1.7, 0.3, 4, m.a + e.t * 4); ctx.fill();
        ctx.fillStyle = rgba(m.hue, 1 * k); starPath(ctx, x, yy, m.s * 1.3, 0.3, 4, m.a + e.t * 4); ctx.fill();
        ctx.fillStyle = rgba('#ffffff', 0.7 * k); ctx.beginPath(); ctx.arc(x, yy, m.s * 0.45, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, cx, cy - H * rise * 0.45, R * 1.3, F.main, 0.25 * k);
      ctx.restore();
    } });
  world.shake(6, 0.3);
  sfx(world, 'slash', p.x, { vol: 0.8, pitch: 1.2 });
};

// ---- rainbowfall (ult): glowing powder in three colours rains down, slams the floor and leaves it shining
MOVES.rainbowfall = (world, p, aim, b) => {
  const F = FX(p), R = b.r || 330, dur = b.dur || 2.2;
  const cx = aim && aim.x != null ? aim.x : p.x + 220, cy = aim && aim.y != null ? aim.y : p.y;
  let left = b.n || 16, tick = 0;
  castFlash(world, p, F, 2);
  spawnEffect(world, { x: cx, y: cy, life: dur,
    ground(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      for (let i = 0; i < 3; i++) spellSeal(ctx, cx, cy, R * (0.55 + i * 0.22), { main: PUI3[i], core: '#ffffff', alt: PUI3[i], dark: '#0a1830' }, 0.45 * k, e.t + i, 8);
    },
    update(e, w, dt) {
      tick -= dt;
      if (left > 0 && tick <= 0) {
        tick = (dur * 0.55) / (b.n || 16);
        left--;
        const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * R;
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.6;
        const hue = PUI3[left % PUI3.length], C = { main: hue, core: '#ffffff', alt: hue, dark: '#0a1830' };
        spawnEffect(w, { x, y, life: 0.6,
          render(e2, ctx) {
            const u = e2.t / e2.life, k2 = 1 - u, fall = (1 - ease(u)) * 420;
            ctx.save();
            // the shaft the powder rides down in: dark edge, then its own colour
            const head = y - fall, tail = head - 230;
            const taper = (w, g) => { ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, tail); ctx.quadraticCurveTo(x - w, tail + 120, x - w * 0.72, head); ctx.lineTo(x + w * 0.72, head); ctx.quadraticCurveTo(x + w, tail + 120, x, tail); ctx.closePath(); ctx.fill(); };
            const gg = ctx.createLinearGradient(0, tail, 0, head);
            gg.addColorStop(0, rgba('#0b1c33', 0)); gg.addColorStop(1, rgba('#0b1c33', 0.22 * k2));
            taper(30, gg);
            const gc = ctx.createLinearGradient(0, tail, 0, head);
            gc.addColorStop(0, rgba(hue, 0)); gc.addColorStop(0.6, rgba(hue, 0.35 * k2)); gc.addColorStop(1, rgba(hue, 0.8 * k2));
            taper(21, gc);
            // a column of glowing powder, grains of light falling
            for (let i = 0; i < 26; i++) {
              const q = (i / 26 + u * 1.4) % 1, yy = y - fall - q * 170, sz = 7 + (i % 3) * 3;
              const px = x + Math.sin(i * 2 + e2.t * 10) * 20;
              ctx.fillStyle = rgba('#0b1c33', 0.3 * k2 * (1 - q)); starPath(ctx, px, yy, sz * 1.7, 0.3, 4, i + e2.t * 5); ctx.fill();
              ctx.fillStyle = rgba(hue, 0.95 * k2 * (1 - q * 0.6)); starPath(ctx, px, yy, sz * 1.25, 0.3, 4, i + e2.t * 5); ctx.fill();
              ctx.fillStyle = rgba('#ffffff', 0.6 * k2 * (1 - q)); ctx.beginPath(); ctx.arc(px, yy, sz * 0.45, 0, TAU); ctx.fill();
            }
            ctx.fillStyle = rgba('#0b1c33', 0.45 * k2); ctx.beginPath(); ctx.arc(x, y - fall, 28, 0, TAU); ctx.fill();
            ctx.fillStyle = rgba(hue, 0.98 * k2); ctx.beginPath(); ctx.arc(x, y - fall, 22, 0, TAU); ctx.fill();
            ctx.fillStyle = rgba('#ffffff', 0.95 * k2); ctx.beginPath(); ctx.arc(x, y - fall, 11, 0, TAU); ctx.fill();
            ctx.globalCompositeOperation = 'lighter';
            glow(ctx, x, y - fall, 60, hue, 0.5 * k2);
            ctx.restore();
          },
          end(e2, w2) {
            for (const t of hitCircle(w2, p, x, y, b.hitR || 100, b.dmg, { knockback: 40 })) {
              impactFx(w2, t.x, t.y - t.height * 0.45, hue, 0.9); sparks(w2, t.x, t.y - t.height * 0.5, 7, C, 90);
            }
            sparks(w2, x, y - 10, 10, C, 110);
            // the powder stays shining on the floor for a while
            spawnEffect(w2, { x, y, life: b.dust || 2.4,
              ground(e3, ctx) {
                const k3 = Math.min(1, e3.t * 4) * Math.min(1, (e3.life - e3.t) * 1.6);
                ctx.save();
                ctx.fillStyle = rgba('#0b1c33', 0.2 * k3);
                ctx.beginPath(); ctx.ellipse(x, y, 80, 47, 0, 0, TAU); ctx.fill();
                ctx.fillStyle = rgba(hue, 0.4 * k3);
                ctx.beginPath(); ctx.ellipse(x, y, 72, 42, 0, 0, TAU); ctx.fill();
                for (let i = 0; i < 14; i++) {
                  const a3 = i * 2.1 + e3.t * 0.6, rr = 18 + (i % 4) * 16;
                  const px = x + Math.cos(a3) * rr, py = y + Math.sin(a3) * rr * 0.6;
                  ctx.fillStyle = rgba('#0b1c33', 0.25 * k3); starPath(ctx, px, py, 8, 0.3, 4, a3); ctx.fill();
                  ctx.fillStyle = rgba(i % 3 === 0 ? '#ffffff' : hue, 0.95 * k3); starPath(ctx, px, py, 6, 0.3, 4, a3); ctx.fill();
                }
                ctx.globalCompositeOperation = 'lighter';
                glow(ctx, x, y, 80, hue, 0.3 * k3);
                ctx.restore();
              } });
            w2.shake(4, 0.14);
            sfx(w2, 'holy', x, { vol: 0.4, pitch: 1.2 + Math.random() * 0.4 });
          } });
      }
    },
    render(e, ctx) {
      const k = Math.min(1, e.t * 3) * Math.min(1, (e.life - e.t) * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) glow(ctx, cx + (i - 1) * R * 0.4, cy - 180, R * 0.8, PUI3[i], 0.16 * k);
      ctx.restore();
    } });
  world.shake(8, 0.45);
  sfx(world, 'holy', p.x, { vol: 1, pitch: 1 });
};


// ---- windspike: glowing wind thorns stab up out of the floor, one after another along the aim
MOVES.windspike = (world, p, aim, b) => {
  const F = FX(p), n = b.n || 7, step = (b.range || 460) / n;
  const a = aim.angle, cx0 = p.x + Math.cos(a) * 70, cy0 = p.y + Math.sin(a) * 70 * 0.6;
  castFlash(world, p, F, 1.4);
  for (let i = 0; i < n; i++) {
    const hue = PUI3[i % PUI3.length];
    const x = cx0 + Math.cos(a) * step * i + (Math.random() - 0.5) * 40;
    const y = cy0 + Math.sin(a) * step * i * 0.6 + (Math.random() - 0.5) * 50;
    const H = (b.high || 150) * (0.8 + Math.random() * 0.5), lean = (Math.random() - 0.5) * 0.5;
    const del = i * (b.gap || 0.055);
    spawnEffect(world, { x, y, life: 0.75 + del,
      update(e, w) {
        if (e.t < del || e._hit) return;
        e._hit = 1;
        for (const t of hitCircle(w, p, x, y, b.hitR || 76, b.dmg, { knockback: b.knockback || 70, up: 1 })) {
          impactFx(w, t.x, t.y - t.height * 0.5, hue, 0.8);
        }
        sparks(w, x, y - 20, 8, { main: hue, core: '#ffffff', alt: hue, dark: '#0b1c33' }, 110);
        sfx(w, 'slash', x, { vol: 0.35, pitch: 1.4 });
      },
      ground(e, ctx) {
        const tt = e.t - del; if (tt < 0) return;
        const k = Math.min(1, tt * 8) * Math.min(1, (e.life - e.t) * 3);
        ctx.save();
        ctx.fillStyle = rgba('#0b1c33', 0.16 * k);
        ctx.beginPath(); ctx.ellipse(x, y, 42, 20, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(hue, 0.5 * k); ctx.lineWidth = 2;
        for (let j = 0; j < 5; j++) {   // the floor splits where it comes through
          const aa = j * 1.4 + i;
          ctx.beginPath(); ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(aa) * (26 + (j % 3) * 10), y + Math.sin(aa) * (14 + (j % 3) * 5)); ctx.stroke();
        }
        ctx.restore();
      },
      render(e, ctx) {
        const tt = e.t - del; if (tt < 0) return;
        const u = tt / 0.75, k = Math.min(1, tt * 9) * Math.min(1, (e.life - e.t) * 3);
        const up = ease(Math.min(1, tt * 5)) * H;         // stabs up fast, then fades
        const tipX = x + lean * up, tipY = y - up, w0 = 26 * (1 - u * 0.25);
        const spikePath = (wid) => {
          ctx.beginPath();
          ctx.moveTo(x - wid, y + 6);
          ctx.quadraticCurveTo(x - wid * 0.45 + lean * up * 0.4, y - up * 0.55, tipX, tipY);
          ctx.quadraticCurveTo(x + wid * 0.45 + lean * up * 0.4, y - up * 0.55, x + wid, y + 6);
          ctx.closePath();
        };
        ctx.save();
        // glassy thorn: faint tinted body, thin bright rim, so it stays see-through
        const gb = ctx.createLinearGradient(0, y + 6, 0, tipY);
        gb.addColorStop(0, rgba(hue, 0.3 * k)); gb.addColorStop(0.6, rgba(hue, 0.14 * k)); gb.addColorStop(1, rgba('#ffffff', 0.3 * k));
        ctx.fillStyle = gb; spikePath(w0); ctx.fill();
        ctx.strokeStyle = rgba(hue, 0.55 * k); ctx.lineWidth = 2; spikePath(w0); ctx.stroke();
        ctx.fillStyle = rgba('#ffffff', 0.3 * k); spikePath(w0 * 0.3); ctx.fill();
        // little barbs of wind peeling off the shaft
        ctx.strokeStyle = rgba(hue, 0.4 * k); ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (let j = 1; j <= 3; j++) {
          const q = j / 4, bx = x + lean * up * q, by = y - up * q, side = j % 2 ? 1 : -1;
          ctx.beginPath(); ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx + side * 26, by - 6, bx + side * 40, by - 26); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba('#ffffff', 0.35 * k); ctx.lineWidth = 1.5; spikePath(w0); ctx.stroke();
        glow(ctx, tipX, tipY, 60, hue, 0.45 * k);
        ctx.fillStyle = rgba('#ffffff', 0.55 * k); starPath(ctx, tipX, tipY, 15, 0.3, 4, tt * 8); ctx.fill();
        ctx.restore();
      } });
  }
  world.shake(5, 0.25);
  sfx(world, 'slash', p.x, { vol: 0.8, pitch: 1.25 });
};


// ================================================================== EMBIMON's own set (b008, the little ember) - as asked
// (user 2026-11-17: 1 พ่นไฟเรืองแสง 5 วิ / E ระเบิดไฟรอบตัว / R ลูกไฟใสๆจางๆ พุ่งไประเบิดตามเป้า /
//  อัลติ เปลี่ยนสภาพอากาศเหมือนขงเบ้ง ฝนไฟเรืองแสง แดง-ส้ม-เหลืองเข้ม เป็นละออง)
const EMB3 = ['#ff4b2b', '#ff9a2b', '#ffd400'];                                  // red / orange / deep yellow

// ---- firebreath: a cone of glowing flame the monster keeps breathing for five seconds
MOVES.firebreath = (world, p, aim, b) => {
  const dur = b.dur || 5, reach = b.range || 420, arc = b.arc || 0.55;
  let ang = aim.angle, tick = 0;
  const puffs = [];
  sfx(world, 'fire', p.x, { vol: 0.8, pitch: 0.9 });
  spawnEffect(world, { x: p.x, y: p.y, life: dur, sortBias: 6,
    update(e, w, dt) {
      if (p.dead) { e.t = e.life; return; }
      // the flame follows where the monster is looking
      const want = p.aimAngle != null ? p.aimAngle : ang;
      const d = ((want - ang + Math.PI * 3) % TAU) - Math.PI;
      ang += Math.max(-7 * dt, Math.min(7 * dt, d));
      e.x = p.x; e.y = p.y;
      for (let i = puffs.length - 1; i >= 0; i--) { const q = puffs[i]; q.t += dt; if (q.t > q.life) puffs.splice(i, 1); }
      if (puffs.length < 130) for (let i = 0; i < 4; i++) {
        const sp = (Math.random() - 0.5) * arc * 1.1;
        puffs.push({ t: 0, life: 0.6 + Math.random() * 0.35, a: sp, v: 440 + Math.random() * 360, r: 14 + Math.random() * 16, c: EMB3[(Math.random() * 3) | 0], w: (Math.random() - 0.5) * 2, rise: 40 + Math.random() * 70 });
      }
      tick -= dt;
      if (tick > 0) return;
      tick = b.tick || 0.3;
      const m = handPos(p, ang);
      hitArc(w, p, m.x, m.y, ang, arc, reach, b.dmg, { knockback: 12, burn: { dps: b.dps || 8, dur: 2 }, kind: 'fire' });
      sfx(w, 'fire', p.x, { vol: 0.25, pitch: 1.1 + Math.random() * 0.2 });
    },
    render(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3);
      const m = handPos(p, ang), ox = m.x, oy = m.y;
      ctx.save();
      // a dark cone under the fire, so the flame does not burn out white on a bright map
      ctx.fillStyle = rgba('#3a1200', 0.14 * k);
      ctx.beginPath(); ctx.moveTo(ox, oy);
      ctx.arc(ox, oy, reach, ang - arc * 0.6, ang + arc * 0.6); ctx.closePath(); ctx.fill();
      // far puffs sit behind, near puffs in front, so the jet looks thick
      const sorted = puffs.slice().sort((A, B) => (B.t / B.life) - (A.t / A.life));
      for (const q of sorted) {
        const u = q.t / q.life, d = q.v * q.t, aa = ang + q.a + q.w * u * 0.25;
        const x = ox + Math.cos(aa) * d, y = oy + Math.sin(aa) * d * 0.72 - ease(u) * q.rise;
        const r = q.r * (0.55 + u * 2.1), al = (1 - u * u) * k;
        ctx.fillStyle = rgba('#5a1b00', 0.2 * al); ctx.beginPath(); ctx.arc(x, y, r * 1.3, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(u > 0.6 ? '#ff4b2b' : q.c, 0.8 * al); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(u > 0.45 ? '#ff9a2b' : '#ffd400', 0.75 * al * (1 - u * 0.4)); ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.fill();
        if (u < 0.5) { ctx.fillStyle = rgba('#fff3b0', 0.8 * al * (1 - u * 2)); ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, TAU); ctx.fill(); }
      }
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, ox + Math.cos(ang) * 120, oy + Math.sin(ang) * 80 - 20, 220, '#ff7a1f', 0.35 * k);
      glow(ctx, ox, oy, 90, '#ffd400', 0.55 * k);
      ctx.restore();
    },
    lights(e, L) { const m = handPos(p, ang); L.add(m.x + Math.cos(ang) * 90, m.y, 260, { color: '#ff8a2b', intensity: 0.5, glow: 0.3 }); } });
};

// ---- flameburst: fire blows up all around the monster
MOVES.flameburst = (world, p, aim, b) => {
  const R = b.r || 250;
  const petals = [];
  for (let i = 0; i < 20; i++) petals.push({ a: (i / 20) * TAU + Math.random() * 0.2, r: 0.75 + Math.random() * 0.45, c: EMB3[i % 3], s: 0.8 + Math.random() * 0.6 });
  castFlash(world, p, { main: '#ff7a1f', core: '#ffd400', alt: '#ff4b2b', dark: '#3a1200' }, 2);
  for (const t of hitCircle(world, p, p.x, p.y, R, b.dmg, { knockback: b.knockback || 140, burn: { dps: b.dps || 10, dur: 3 }, kind: 'fire' })) {
    impactFx(world, t.x, t.y - t.height * 0.5, '#ff9a2b', 1);
  }
  spawnEffect(world, { x: p.x, y: p.y, life: 0.65,
    ground(e, ctx) {
      const u = e.t / e.life, k = 1 - u;
      ctx.save();
      ctx.strokeStyle = rgba('#3a1200', 0.3 * k); ctx.lineWidth = 12;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.3 + u * 0.8), R * (0.3 + u * 0.8) * 0.55, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba('#ff9a2b', 0.85 * k); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.3 + u * 0.8), R * (0.3 + u * 0.8) * 0.55, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba('#ff4b2b', 0.2 * k);
      ctx.beginPath(); ctx.ellipse(e.x, e.y, R * (0.3 + u * 0.8), R * (0.3 + u * 0.8) * 0.55, 0, 0, TAU); ctx.fill();
      ctx.restore();
    },
    render(e, ctx) {
      const u = e.t / e.life, k = 1 - u, out = ease(Math.min(1, u * 1.4));
      ctx.save();
      // each petal is a tongue of flame leaning outward and licking upward
      const tongue = (x, y, r, lean, col) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x - r * 0.75, y + r * 0.5);
        ctx.quadraticCurveTo(x - r * 0.5 + lean * 0.3, y - r * 0.8, x + lean, y - r * 2.1);
        ctx.quadraticCurveTo(x + r * 0.5 + lean * 0.3, y - r * 0.8, x + r * 0.75, y + r * 0.5);
        ctx.quadraticCurveTo(x, y + r * 1.05, x - r * 0.75, y + r * 0.5);
        ctx.closePath(); ctx.fill();
      };
      for (const q of petals) {
        const d = R * q.r * out, x = e.x + Math.cos(q.a) * d, y = e.y + Math.sin(q.a) * d * 0.6 - out * 30;
        const r = 30 * q.s * (0.45 + out * 0.85), lean = Math.cos(q.a) * r * 0.5;
        tongue(x, y, r * 1.2, lean, rgba('#5a1b00', 0.2 * k));
        tongue(x, y, r, lean, rgba(q.c, 0.85 * k));
        tongue(x, y, r * 0.5, lean * 0.6, rgba('#ffd400', 0.8 * k));
        tongue(x, y, r * 0.22, lean * 0.3, rgba('#fff8d8', 0.85 * k));
      }
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, e.x, e.y - 30, R * 1.5, '#ff7a1f', 0.5 * k);
      ctx.strokeStyle = rgba('#ffd400', 0.7 * k); ctx.lineWidth = 7 * k + 2;
      ctx.beginPath(); ctx.ellipse(e.x, e.y - 20, R * out, R * out * 0.5, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    },
    lights(e, L) { L.add(e.x, e.y - 30, R * 2, { color: '#ff8a2b', intensity: 0.7 * (1 - e.t / e.life), glow: 0.35 }); } });
  world.shake(9, 0.3);
  sfx(world, 'explode', p.x, { vol: 0.9 });
};

// ---- fireorb: a clear, see-through fireball flies to where the mouse points and bursts open
MOVES.fireorb = (world, p, aim, b) => {
  const a = aim.angle, m = handPos(p, a), R = b.r || 210;
  const tx = aim && aim.x != null ? aim.x : p.x + Math.cos(a) * (b.range || 560);
  const ty = aim && aim.y != null ? aim.y : p.y + Math.sin(a) * (b.range || 560) * 0.6;
  const sp = b.speed || 760, dist = Math.hypot(tx - m.x, ty - m.y) || 1, fly = Math.min(dist / sp, 1.4);
  sfx(world, 'fire', p.x, { vol: 0.6, pitch: 1.2 });
  spawnEffect(world, { x: m.x, y: m.y, life: fly,
    update(e) { const u = e.t / e.life; e.x = m.x + (tx - m.x) * u; e.y = m.y + (ty - m.y) * u - Math.sin(u * Math.PI) * 70; },
    render(e, ctx) {
      const r = b.size || 34, sp2 = e.t * 9;
      ctx.save();
      // clear glass fireball: faint tinted shell, thin bright rim, light heart
      // a long tail of embers trailing behind it
      for (let i = 1; i <= 12; i++) {
        const u = i / 12, x = e.x - (tx - m.x) / Math.max(1, dist) * u * 150, y = e.y - (ty - m.y) / Math.max(1, dist) * u * 115 + u * 16;
        ctx.fillStyle = rgba('#5a1b00', 0.12 * (1 - u)); ctx.beginPath(); ctx.arc(x, y, r * 0.8 * (1 - u * 0.75) + 2, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(EMB3[i % 3], 0.4 * (1 - u)); ctx.beginPath(); ctx.arc(x, y, r * 0.6 * (1 - u * 0.75), 0, TAU); ctx.fill();
      }
      // the ball itself: see-through glass with an ember heart
      ctx.fillStyle = rgba('#5a1b00', 0.16); ctx.beginPath(); ctx.arc(e.x, e.y, r * 1.14, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(e.x - r * 0.3, e.y - r * 0.35, r * 0.08, e.x, e.y, r);
      g.addColorStop(0, rgba('#fff8d8', 0.8)); g.addColorStop(0.35, rgba('#ffd400', 0.45));
      g.addColorStop(0.7, rgba('#ff9a2b', 0.3)); g.addColorStop(1, rgba('#ff4b2b', 0.16));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#ffd400', 0.75); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba('#ff4b2b', 0.4); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(e.x, e.y, r * 0.66, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, e.x, e.y, r * 3, '#ff9a2b', 0.5);
      ctx.fillStyle = rgba('#fff3b0', 0.35); starPath(ctx, e.x, e.y, r * 0.8, 0.3, 4, sp2); ctx.fill();
      ctx.restore();
    },
    lights(e, L) { L.add(e.x, e.y, 180, { color: '#ff9a2b', intensity: 0.45, glow: 0.3 }); },
    end(e, w) {
      for (const t of hitCircle(w, p, e.x, e.y, R, b.dmg, { knockback: b.knockback || 110, burn: { dps: b.dps || 9, dur: 3 }, kind: 'fire' })) {
        impactFx(w, t.x, t.y - t.height * 0.5, '#ff7a1f', 1);
      }
      const ex = e.x, ey = e.y;
      spawnEffect(w, { x: ex, y: ey, life: 0.55,
        ground(e2, ctx) {
          const k = 1 - e2.t / e2.life, u = e2.t / e2.life;
          ctx.save();
          ctx.strokeStyle = rgba('#ff9a2b', 0.7 * k); ctx.lineWidth = 5;
          ctx.beginPath(); ctx.ellipse(ex, ey, R * (0.35 + u * 0.75), R * (0.35 + u * 0.75) * 0.55, 0, 0, TAU); ctx.stroke();
          ctx.fillStyle = rgba('#ff4b2b', 0.16 * k);
          ctx.beginPath(); ctx.ellipse(ex, ey, R * (0.35 + u * 0.75), R * (0.35 + u * 0.75) * 0.55, 0, 0, TAU); ctx.fill();
          ctx.restore();
        },
        render(e2, ctx) {
          const u = e2.t / e2.life, k = 1 - u, out = ease(Math.min(1, u * 1.5));
          ctx.save();
          for (let i = 0; i < 14; i++) {
            const aa = i * 0.45, d = R * out * (0.5 + (i % 4) * 0.16);
            const x = ex + Math.cos(aa) * d, y = ey + Math.sin(aa) * d * 0.6 - out * 50;
            const rr = 30 * (0.4 + out * 0.8);
            ctx.fillStyle = rgba('#3a1200', 0.18 * k); ctx.beginPath(); ctx.arc(x, y, rr * 1.2, 0, TAU); ctx.fill();
            ctx.fillStyle = rgba(EMB3[i % 3], 0.55 * k); ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
            ctx.fillStyle = rgba('#fff3b0', 0.45 * k); ctx.beginPath(); ctx.arc(x, y, rr * 0.38, 0, TAU); ctx.fill();
          }
          ctx.globalCompositeOperation = 'lighter';
          glow(ctx, ex, ey - 30, R * 1.5, '#ff7a1f', 0.4 * k);
          ctx.restore();
        },
        lights(e2, L) { L.add(ex, ey - 20, R * 2, { color: '#ff8a2b', intensity: 0.6 * (1 - e2.t / e2.life), glow: 0.35 }); } });
      w.shake(7, 0.25);
      sfx(w, 'explode', ex, { vol: 0.8, pitch: 1.1 });
    } });
};

// ---- embersky (ult): the sky itself turns, then glowing ember powder rains over the whole field
MOVES.embersky = (world, p, aim, b) => {
  const dur = b.dur || 8;
  try { emberStorm(world, dur); } catch (err) { /* rooms without weather */ }
  let tick = 0;
  const motes = [];
  for (let i = 0; i < 150; i++) motes.push({ x: Math.random(), y: Math.random(), v: 0.18 + Math.random() * 0.35, s: 2 + Math.random() * 5, c: EMB3[i % 3], w: Math.random() * TAU });
  castFlash(world, p, { main: '#ff7a1f', core: '#ffd400', alt: '#ff4b2b', dark: '#3a1200' }, 2.4);
  spawnEffect(world, { x: p.x, y: p.y, life: dur, topLayer: true,
    update(e, w, dt) {
      for (const m of motes) { m.y += m.v * dt * 0.45; if (m.y > 1.1) { m.y -= 1.2; m.x = Math.random(); } m.w += dt * 2; }
      tick -= dt;
      if (tick > 0) return;
      tick = b.tick || 0.7;
      for (const t of foesOf(w, p)) {
        hitCircle(w, p, t.x, t.y, 30, b.dmg, { knockback: 0, burn: { dps: b.dps || 12, dur: 2 }, kind: 'fire' });
        if (Math.random() < 0.5) impactFx(w, t.x + (Math.random() - 0.5) * 40, t.y - t.height * 0.5, EMB3[(Math.random() * 3) | 0], 0.6);
      }
      sfx(w, 'fire', p.x, { vol: 0.3, pitch: 0.95 });
    },
    top(e, ctx, w) {
      const k = Math.min(1, e.t * 1.5) * Math.min(1, (e.life - e.t) * 1.2);
      const R = w.camera.viewRect(80);
      ctx.save();
      // a warm wash over the view, like a sky turning
      const g = ctx.createLinearGradient(0, R.y, 0, R.y + R.h);
      g.addColorStop(0, rgba('#ff4b2b', 0.2 * k)); g.addColorStop(0.55, rgba('#ff9a2b', 0.09 * k)); g.addColorStop(1, rgba('#ffd400', 0.04 * k));
      ctx.fillStyle = g; ctx.fillRect(R.x, R.y, R.w, R.h);
      // the ember powder falling through it
      for (const m of motes) {
        const x = R.x + m.x * R.w + Math.sin(m.w) * 18, y = R.y + m.y * R.h;
        ctx.fillStyle = rgba('#3a1200', 0.2 * k); ctx.beginPath(); ctx.arc(x, y, m.s * 1.5, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba(m.c, 0.85 * k); ctx.beginPath(); ctx.arc(x, y, m.s, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba('#fff3b0', 0.5 * k); ctx.beginPath(); ctx.arc(x, y, m.s * 0.38, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        if (m.s < 4) continue;
        const x = R.x + m.x * R.w + Math.sin(m.w) * 18, y = R.y + m.y * R.h;
        glow(ctx, x, y, m.s * 7, m.c, 0.35 * k);
      }
      ctx.restore();
    },
    lights(e, L) { L.add(e.x, e.y - 40, 700, { color: '#ff7a1f', intensity: 0.35, glow: 0.25 }); } });
  world.shake(10, 0.6);
  sfx(world, 'explode', p.x, { vol: 1, pitch: 0.75 });
};

/** Which move a Bitmon uses in a slot (data/heroes_bitmon.js `moves`), with a safe fallback. */
function run(slot, world, p, aim) {
  const m = (p.hero.moves && p.hero.moves[slot]) || 'bolt';
  const b = S(p)[slot] || {};
  (MOVES[m] || MOVES.bolt)(world, p, aim, b);
}

export const ABILITIES_BITMON = {
  bitmon_basic: { cast(world, p, aim) { run('basic', world, p, aim); } },
  bitmon_skill: { cast(world, p, aim) { p.poseF = 2; p.poseT = Math.max(p.poseT || 0, 0.18); run('skill', world, p, aim); } },
  bitmon_skill3: { cast(world, p, aim) { p.poseF = 3; p.poseT = 0.24; run('skill3', world, p, aim); } },
  bitmon_skill4: { cast(world, p, aim) { p.poseF = 2; p.poseT = 0.22; run('skill4', world, p, aim); } },
  bitmon_ult: { cast(world, p, aim) { p.poseF = 3; p.poseT = 0.3; run('ult', world, p, aim); } },
};
export const BITMON_MOVES = Object.keys(MOVES);
