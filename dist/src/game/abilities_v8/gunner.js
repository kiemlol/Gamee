// V8 Explore heroes, group "gunner": ability implementations, same contract as src/game/abilities_v7.js
// ({ cast(world, player, aim) } on the strike frame). Merged into ABILITIES by src/game/abilities_v8/index.js.
// Numbers live in HEROES_V8_GUNNER.<id>.stats (src/data/heroes_v8/gunner.js); every hit goes through combat.js with the
// hero (or his gadget's owner) as source, so ATK / level / gear / monster DEF all apply. Traits are self-contained here
// (no combat.js hooks): they live in the shots that trigger them.
//   durgan_basic  Royal Blunderbuss     fan of `count` golden pellets (GunnerShot style 'gold'). Trait Crown Jewel: every
//                                       trait.every-th blast (and every blast in Mountain King stance) is a Royal Shot:
//                                       x trait.dmg, +trait.pierce pierce, teal-gold pellets, crown sparkle.
//   durgan_skill  Mountain Breaker      hitArc cone (arc, range) dmg + stun + big knockback, golden cone blast FX, recoil
//                                       slide `recoil` px backwards over recoilT s (p.bashing, like Rei's dash).
//   durgan_ult    King of the Mountain  small hop, slam: hitCircle r (dmg, stun, knockback) + a ring of `spires` crystal
//                                       spires (props/crystal_spire, some gold-tinted) erupting around him in a sweep;
//                                       then `dur` s stance: p.takenMul = takenMul, +aspd buff, p._dgKingT (royal shots),
//                                       golden aura + floating ghost crown.
//   rurik_basic   Rune Shot             GunnerShot 'rune' (a rune glyph inside a cyan slug); brands what it hits.
//   rurik_skill   Thunder Rune          GunnerShot 'thunder': dmg + stun, then `chains` lightning jumps (chainR, x falloff
//                                       each, stun) - every monster struck is branded.
//   rurik_ult     Rune of Ruin          (ultTarget) a rune circle draws itself at the aim point: for `charge` s it pulls
//                                       monsters in (pull px/s, not bosses) and slows them, then erupts (dmg, stun) with
//                                       light pillars and stamps 2 runes on everything inside; glows `glow` s as light.
//   Trait Rune Brand: runeBrand(world, p, enemy, n) - glowing runes orbit the monster's head (e._rune); at trait.stacks
//                     the brand detonates: trait.dmg to it + 50 % to monsters within trait.r. Brands fade after trait.dur s.
//   hawke_basic   Long Rifle            GunnerShot 'bullet' (dmg dealt in onHit). Trait Deadeye: a hit on a monster more
//                                       than trait.dist px from Harok is always CRITICAL (+ red crosshair snap).
//   hawke_skill   Sentry Turret         tosses a turret `place` px ahead; it unfolds, then for `life` s auto-targets the
//                                       nearest monster within `range` and fires a GunnerShot 'tbolt' every `rate` s
//                                       (faster with Harok's ASPD buffs). Max `max` per Harok (p._turrets; the oldest folds
//                                       up). Art props/hawke_turret_base + _head (head rotates on its pivot), procedural
//                                       fallback when the art is missing.
//   hawke_ult     Orb Drones            `drones` orb drones (props/hawke_drone) orbit Harok for `dur` s; each one locks a
//                                       monster within `range` every `rate` s, charges 0.12 s and fires a glowing laser
//                                       (hitLine beamW wide, pierces, runs `over` px past the target; isUlt = no energy).
import { spawnEffect } from '../entity.js';
import { hitCircle, hitArc, hitLine, dealDamage, applyStatus, areaFoe } from '../combat.js';
import { easeOutCubic, easeOutBack, clamp } from '../../core/math.js';
import { glow, rgba, drawShadow, drawSprite, starPath } from '../../core/render.js';
import { assets } from '../../core/assets.js';
import { HeroProjectile, muzzleFx, impactFx, sfx, handPos, smokeFx, floatLabel, zoneDisc } from '../abilities_fx.js';
import { TN } from '../kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.78;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const live = (e) => !!e && !e.dead && !e._killed && !e.untargetable && e.hp > 0;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const gone = (a) => !a || a.dead || a.downed || a.out;
const chest = (e) => e.y - (e.height || 60) * 0.5;
const aspdOf = (p) => 1 + ((p && p.buffs && p.buffs.aspd && p.buffs.aspd.v) || 0);
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function buff(world, a, key, v, t, label, color) {
  const b = a.buffs && a.buffs[key];
  if (!b) return false;
  const fresh = !(b.t > 0 && b.v >= v);
  b.v = Math.max(b.t > 0 ? b.v : 0, v); b.t = Math.max(b.t, t);
  if (label && fresh) floatLabel(world, a, label, color);
  return true;
}
/** Nearest live monster to (x, y) within r (optional skip set / filter). */
function nearestFoe(world, x, y, r, skip, ok = live) {   // ok = liveA for chain jumps (area: hidden heroes too)
  let best = null, bd = r * r;
  for (const e of world.enemies) {
    if (!ok(e) || (skip && skip.has(e))) continue;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

// ================================================================== dwarven runes (shared by Rurik's shots / brands / ult)
// Glyph strokes in a [-1, 1] box (y down): fehu, raido, algiz, tiwaz, sowilo, dagaz, othala, thurisaz, ingwaz.
const RUNES = [
  [[[-0.3, 1], [-0.3, -1]], [[-0.3, -0.35], [0.5, -0.95]], [[-0.3, 0.15], [0.5, -0.45]]],
  [[[-0.4, 1], [-0.4, -1]], [[-0.4, -1], [0.45, -0.5], [-0.4, 0]], [[-0.4, 0], [0.5, 1]]],
  [[[0, 1], [0, -1]], [[0, -0.15], [-0.65, -0.85]], [[0, -0.15], [0.65, -0.85]]],
  [[[0, 1], [0, -1]], [[-0.6, -0.4], [0, -1], [0.6, -0.4]]],
  [[[0.45, -1], [-0.45, -0.25], [0.45, 0.25], [-0.45, 1]]],
  [[[-0.6, -0.85], [-0.6, 0.85], [0.6, -0.85], [0.6, 0.85], [-0.6, -0.85]]],
  [[[-0.55, 1], [0.55, -0.3], [0, -1], [-0.55, -0.3], [0.55, 1]]],
  [[[-0.3, 1], [-0.3, -1]], [[-0.3, -0.5], [0.45, 0], [-0.3, 0.5]]],
  [[[0, -1], [0.55, 0], [0, 1], [-0.55, 0], [0, -1]]],
];
/** Glowing rune glyph (additive): wide soft stroke, coloured stroke, white core. */
function drawRune(ctx, x, y, r, idx, color, alpha = 1, rot = 0, core = '#ffffff') {
  if (alpha <= 0.01 || r <= 0.5) return;
  const g = RUNES[((idx % RUNES.length) + RUNES.length) % RUNES.length];
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  const path = () => { ctx.beginPath(); for (const pl of g) { ctx.moveTo(pl[0][0] * r, pl[0][1] * r); for (let i = 1; i < pl.length; i++) ctx.lineTo(pl[i][0] * r, pl[i][1] * r); } };
  path(); ctx.strokeStyle = rgba(color, 0.32 * alpha); ctx.lineWidth = Math.max(2.5, r * 0.6); ctx.stroke();
  path(); ctx.strokeStyle = rgba(color, 0.95 * alpha); ctx.lineWidth = Math.max(1.6, r * 0.24); ctx.stroke();
  path(); ctx.strokeStyle = rgba(core, 0.9 * alpha); ctx.lineWidth = Math.max(0.8, r * 0.09); ctx.stroke();
  ctx.restore();
}

// ================================================================== projectile looks
/** HeroProjectile with this group's extra looks: 'gold' (Durgan pellet / royal shard), 'rune' + 'thunder' (Rurik),
 *  'tbolt' (Harok's turret bolt). Other styles fall back to HeroProjectile (e.g. 'bullet' for Harok's rifle). */
class GunnerShot extends HeroProjectile {
  constructor(o) { super(o); this.royal = !!o.royal; this.glyph = o.glyph || 0; }
  render(ctx, world) {
    if (this.delay > 0) return;
    switch (this.style) {
      case 'gold': this._gold(ctx); break;
      case 'rune': this._rune(ctx, world, false); break;
      case 'thunder': this._rune(ctx, world, true); break;
      case 'tbolt': this._tbolt(ctx); break;
      default: super.render(ctx, world);
    }
  }
  _gold(ctx) {
    const x = this.x, y = this.y - this.z, s = this.size, a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a);
    const len = Math.min(this.age * this.speed, (this.royal ? 80 : 56) * s);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(this.color, 0.3); ctx.lineWidth = 10 * s;
    ctx.beginPath(); ctx.moveTo(x - ca * len, y - sa * len); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = rgba(this.core, 0.85); ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(x - ca * len * 0.6, y - sa * len * 0.6); ctx.lineTo(x, y); ctx.stroke();
    ctx.restore();
    glow(ctx, x, y, 24 * s, this.color, 0.8);
    if (this.royal) {
      glow(ctx, x, y, 34 * s, this.streak, 0.45);
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = this.color; ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(9 * s, 0); ctx.lineTo(0, -5 * s); ctx.lineTo(-7 * s, 0); ctx.lineTo(0, 5 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(1.5 * s, -1.2 * s, 2.6 * s, 1.4 * s, 0, 0, TAU); ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.arc(x, y, 4.4 * s, 0, TAU); ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = '#8a5a10'; ctx.stroke();
      ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(x - 1.3 * s, y - 1.3 * s, 1.8 * s, 0, TAU); ctx.fill();
    }
  }
  _rune(ctx, world, big) {
    const x = this.x, y = this.y - this.z, s = this.size, a = Math.atan2(this.vy, this.vx);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k, i) => {
      ctx.fillStyle = rgba(i < 3 ? this.core : this.color, 0.42 * k);
      ctx.beginPath(); ctx.arc(tx, ty, (big ? 10 : 6) * s * k + 1.5, 0, TAU); ctx.fill();
    });
    ctx.restore();
    glow(ctx, x, y, (big ? 54 : 32) * s, this.color, 0.85);
    if (big) {
      // crackling arcs around the shell
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let j = 0; j < 3; j++) {
        const b0 = Math.random() * TAU, r0 = 12 * s, r1 = (26 + Math.random() * 14) * s;
        ctx.strokeStyle = rgba(j ? this.color : '#ffffff', 0.8); ctx.lineWidth = j ? 2.2 : 1.4;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(b0) * r0, y + Math.sin(b0) * r0);
        const bm = b0 + (Math.random() - 0.5) * 0.9;
        ctx.lineTo(x + Math.cos(bm) * (r0 + r1) * 0.55 + (Math.random() - 0.5) * 6, y + Math.sin(bm) * (r0 + r1) * 0.55 + (Math.random() - 0.5) * 6);
        ctx.lineTo(x + Math.cos(b0 + 0.3) * r1, y + Math.sin(b0 + 0.3) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }
    // bronze rune slug
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#5a3a1e'; ctx.strokeStyle = this.streak; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 0, (big ? 14 : 10) * s, (big ? 8 : 6) * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
    drawRune(ctx, x, y, (big ? 7.5 : 5) * s, this.glyph, this.color, 1, Math.sin(this.age * 6) * 0.25);
    if (Math.random() < (big ? 0.6 : 0.3)) world.particles.emit('spark', this.x - this.vx * 0.02, y, { n: 1, size: 0.5, speed: 0.3, colors: [this.color, '#ffffff', this.streak] });
  }
  _tbolt(ctx) {
    const x = this.x, y = this.y - this.z, s = this.size, a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a);
    const len = Math.min(this.age * this.speed, 46 * s);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(this.color, 0.42); ctx.lineWidth = 9 * s;
    ctx.beginPath(); ctx.moveTo(x - ca * len, y - sa * len); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.92); ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.moveTo(x - ca * len * 0.7, y - sa * len * 0.7); ctx.lineTo(x, y); ctx.stroke();
    ctx.restore();
    glow(ctx, x, y, 22 * s, this.color, 0.85);
  }
}

// ================================================================== Durgan helpers
/** Blunderbuss discharge: wide bell flash, golden spark fan, smoke, recoil, kick, light, boom. */
function blunderBlast(world, p, a, power, royal) {
  const m = handPos(p, a), ca = Math.cos(a), sa = Math.sin(a), F = p.hero.fx;
  const mx = m.x + ca * 14, my = m.y - m.z + sa * 8, col = royal ? F.alt : F.main;
  muzzleFx(world, mx, my, a, F.main, 0.95 + 0.25 * power);
  muzzleFx(world, mx + ca * 10, my + sa * 5, a, royal ? F.alt : '#ffffff', 0.45 + 0.15 * power);
  world.particles.burst('spark', mx + ca * 12, my, Math.round(8 + 5 * power), { colors: [F.main, col, '#ffffff'], angle: a, spread: 0.55, speed: 1.6 });
  smokeFx(world, m.x + ca * 22, m.y + sa * 14, m.z, a, 0.8 * power, { n: 6 });
  // short golden flash fan that matches the pellet spread
  const life = 0.12;
  spawnEffect(world, { x: mx, y: my + 300, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, R = (70 + 60 * power) * (0.6 + 0.6 * k), half = (14 + 6 * power) * DEG;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(mx, my);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, R);
    g.addColorStop(0, rgba('#ffffff', 0.85 * (1 - k))); g.addColorStop(0.35, rgba(col, 0.55 * (1 - k))); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a - half, a + half); ctx.closePath(); ctx.fill();
    ctx.restore();
  } });
  p.recoilT = 0.16; p.recoilPx = Math.min(18, 9 * power);
  if (world.camera && world.camera.kick) world.camera.kick(-ca, -sa, 3 + 2.5 * power);
  world.fx.light(mx, my, 200 * Math.sqrt(power), F.main, 0.12, 0.8);
  sfx(world, 'explosion', p.x, { pitch: 2.0 + Math.random() * 0.2, vol: 0.28 * power });
  sfx(world, 'hit_heavy', p.x, { pitch: 1.35, vol: 0.22 });
  if (royal) sfx(world, 'pickup', p.x, { pitch: 1.9, vol: 0.32 });
}
/** Crown-gem sparkle on Durgan's head (Royal Shot tell). */
function crownFlash(world, p) {
  const F = p.hero.fx, life = 0.42;
  spawnEffect(world, { x: p.x, y: p.y + 300, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, x = p.x + (p.facing || 1) * p.height * 0.06, y = p.y - p.height * 0.9;
    glow(ctx, x, y, 46 * (1 - k * 0.4), F.alt, 0.9 * (1 - k));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ffffff', 0.95 * (1 - k));
    starPath(ctx, x, y, 18 * (0.6 + 0.6 * Math.sin(Math.min(1, k * 3) * Math.PI * 0.5)) * (1 - k * 0.5), 0.18, 4, e.t * 4); ctx.fill();
    ctx.restore();
  } });
}
/** Mountain Breaker cone: an expanding golden blast wedge with pellet streaks and teal shards. */
function breakerCone(world, p, a, b, F) {
  const m = handPos(p, a), x0 = m.x, y0 = m.y - m.z, half = (b.arc * DEG) / 2, R = b.range, life = 0.42;
  const pa = Math.atan2(Math.sin(a) / SQ, Math.cos(a));
  const streaks = [];
  for (let i = 0; i < 16; i++) streaks.push({ a: a + (Math.random() - 0.5) * 2 * half * 0.95, l: 0.55 + Math.random() * 0.45, w: 2 + Math.random() * 3, teal: Math.random() < 0.3 });
  world.fx.light(x0 + Math.cos(a) * R * 0.5, y0 + Math.sin(a) * R * 0.4, R * 1.6, F.main, 0.35, 1);
  spawnEffect(world, { x: x0, y: y0 + 400, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, g = easeOutCubic(Math.min(1, e.t / 0.14)), fade = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.save(); ctx.translate(x0, y0); ctx.scale(1, SQ);
    const r = R * (0.25 + 0.75 * g);
    const grd = ctx.createRadialGradient(0, 0, 8, 0, 0, r);
    grd.addColorStop(0, rgba('#ffffff', 0.9 * fade)); grd.addColorStop(0.25, rgba(F.main, 0.65 * fade));
    grd.addColorStop(0.75, rgba(F.main, 0.25 * fade)); grd.addColorStop(1, rgba(F.main, 0));
    ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, pa - half, pa + half); ctx.closePath(); ctx.fill();
    // bright leading edge
    ctx.strokeStyle = rgba(F.core, 0.8 * fade); ctx.lineWidth = 6 * fade + 1;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.96, pa - half * 0.9, pa + half * 0.9); ctx.stroke();
    ctx.restore();
    ctx.lineCap = 'round';
    for (const s of streaks) {
      const L = R * s.l * g, ca = Math.cos(s.a), sa = Math.sin(s.a) * SQ, t0 = L * Math.max(0, k * 1.4 - 0.2);
      ctx.strokeStyle = rgba(s.teal ? F.alt : F.main, 0.9 * fade); ctx.lineWidth = s.w;
      ctx.beginPath(); ctx.moveTo(x0 + ca * t0, y0 + sa * t0); ctx.lineTo(x0 + ca * L, y0 + sa * L); ctx.stroke();
    }
    ctx.restore();
    glow(ctx, x0, y0, 90 * fade, '#ffffff', 0.7 * fade);
  } });
  world.particles.burst('spark', x0, y0, 22, { colors: [F.main, F.alt, '#ffffff'], angle: a, spread: half * 2, speed: 2.6 });
  world.particles.burst('debris', p.x + Math.cos(a) * 80, p.y + Math.sin(a) * 50, 8, { r: 40 });
  world.particles.burst('dust', p.x + Math.cos(a) * 60, p.y + Math.sin(a) * 40, 8, { r: 50 });
}
/** One crystal spire of King of the Mountain: rises (easeOutBack) after `delay`, glows, then sinks and crumbles. */
function spire(world, x, y, h, delay, life, F, gold, lean) {
  const id = 'props/crystal_spire';
  return spawnEffect(world, { x, y, life: delay + life, sortBias: 1, data: { up: false }, update(e, w) {
    if (!e.data.up && e.t >= delay) {
      e.data.up = true;
      w.particles.burst('debris', x, y - 4, 4, { r: 16 });
      w.particles.burst('dust', x, y, 3, { r: 18 });
      w.particles.burst('spark', x, y - h * 0.5, 4, { colors: [gold ? F.main : F.alt, '#ffffff'], speed: 1 });
    }
  }, ground(e, ctx) {
    if (e.t < delay) return;
    const t = e.t - delay, k = Math.min(1, t * 6) * Math.min(1, (life - t) * 2);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 2, x, y, h * 0.55);
    g.addColorStop(0, rgba(gold ? F.main : F.alt, 0.5 * k)); g.addColorStop(1, rgba(gold ? F.main : F.alt, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, h * 0.55, h * 0.24, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }, render(e, ctx) {
    if (e.t < delay) return;
    const t = e.t - delay, rise = easeOutBack(Math.min(1, t / 0.18)), sink = t > life - 0.32 ? (t - (life - 0.32)) / 0.32 : 0;
    const sy = Math.max(0.02, rise * (1 - sink)), al = 1 - sink * 0.5;
    drawShadow(ctx, x, y, h * 0.32, h * 0.1, 0.35 * al);
    if (assets.has(id)) {
      drawSprite(ctx, id, x, y, { h, sy, rot: lean * (1 - sink), alpha: al, flip: lean < 0 });
    } else {
      // procedural fallback: faceted crystal prism
      ctx.save(); ctx.translate(x, y); ctx.rotate(lean); ctx.scale(1, sy); ctx.globalAlpha *= al;
      const w = h * 0.26;
      ctx.lineWidth = 3; ctx.strokeStyle = '#10302e';
      ctx.fillStyle = gold ? '#b8862a' : '#1f8a8a';
      ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w * 0.85, -h * 0.72); ctx.lineTo(0, -h); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = gold ? '#ffd86a' : '#7af0e0';
      ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w * 0.85, -h * 0.72); ctx.lineTo(0, -h); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }, top(e, ctx) {
    if (e.t < delay) return;
    const t = e.t - delay, k = Math.max(0, 1 - t / 0.5) + 0.25 * Math.max(0, 1 - Math.max(0, t - (life - 0.4)) / 0.4);
    if (k > 0.02) glow(ctx, x + lean * h * 0.5, y - h * 0.55, h * 0.75, gold ? F.main : F.alt, 0.55 * Math.min(1, k));
  }, lights(e, L) {
    if (e.t < delay) return;
    const t = e.t - delay;
    L.add(x, y - h * 0.5, 150, { color: gold ? F.main : F.alt, intensity: 0.55 * Math.min(1, (life - t) * 2), glow: 0.3 });
  } });
}
/** Ghost crown outline (gold) with a teal gem, centred at (x, y). */
function drawCrown(ctx, x, y, s, F, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
  const path = () => {
    ctx.beginPath(); ctx.moveTo(-20, 10); ctx.lineTo(-22, -10); ctx.lineTo(-11, 0); ctx.lineTo(0, -16); ctx.lineTo(11, 0); ctx.lineTo(22, -10); ctx.lineTo(20, 10); ctx.closePath();
  };
  path(); ctx.fillStyle = rgba(F.main, 0.35); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = rgba(F.main, 0.45); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = rgba('#fff6c8', 0.95); ctx.stroke();
  ctx.fillStyle = rgba(F.alt, 0.95); ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(5, 3); ctx.lineTo(0, 9); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
  ctx.restore();
}
/** Mountain King stance visuals + bookkeeping (takenMul held while it lasts). */
function kingStance(world, p, b, F) {
  p._dgKingT = world.time + b.dur;
  p.takenMul = b.takenMul;
  return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { mote: 0 }, update(e, w, dt) {
    if (gone(p)) { e.t = e.life; return; }
    e.x = p.x; e.y = p.y;
    if (p.takenMul == null || p.takenMul === b.takenMul) p.takenMul = b.takenMul;
    e.data.mote -= dt;
    if (e.data.mote <= 0) {
      e.data.mote = 0.06;
      const a = Math.random() * TAU;
      w.particles.emit(Math.random() < 0.5 ? 'holy' : 'spark', p.x + Math.cos(a) * 34, p.y - Math.random() * p.height * 0.9, { n: 1, colors: [F.main, F.alt, '#ffffff'], speed: 0.3, size: 0.7 });
    }
  }, ground(e, ctx) {
    const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 2), pulse = 0.5 + 0.5 * Math.sin(e.t * 5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, 78);
    g.addColorStop(0, rgba(F.main, 0.4 * k)); g.addColorStop(0.7, rgba(F.alt, 0.16 * k)); g.addColorStop(1, rgba(F.alt, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, 78, 30, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = rgba(F.main, (0.5 + 0.3 * pulse) * k);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 64, 24, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = e.t * 1.2 + (i * TAU) / 6, px = p.x + Math.cos(a) * 64, py = p.y + Math.sin(a) * 24;
      ctx.fillStyle = rgba(i % 2 ? F.alt : F.main, 0.9 * k);
      ctx.beginPath(); ctx.moveTo(px, py - 6); ctx.lineTo(px + 4, py); ctx.lineTo(px, py + 6); ctx.lineTo(px - 4, py); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }, top(e, ctx) {
    const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 2);
    const bob = Math.sin(e.t * 3) * 4, x = p.x, y = p.y - p.height - 62 + bob;
    glow(ctx, x, y, 60, F.main, 0.4 * k);
    drawCrown(ctx, x, y, 1.05, F, k);
    // golden rim light around the king
    glow(ctx, p.x, p.y - p.height * 0.5, p.height * 0.75, F.main, 0.16 * k);
  }, lights(e, L) {
    L.add(p.x, p.y - 60, 240, { color: F.main, intensity: 0.6 * Math.min(1, (b.dur - e.t) * 2), glow: 0.35 });
  }, end() {
    if (p.takenMul === b.takenMul) p.takenMul = null;
    p._dgKingT = 0;
  } });
}

// ================================================================== Rurik helpers
/** Rune muzzle: cyan flash, a glyph popping off the barrel, sparks, a little smoke, recoil. */
function runeMuzzle(world, p, a, power, glyph) {
  const m = handPos(p, a), ca = Math.cos(a), sa = Math.sin(a), F = p.hero.fx;
  const mx = m.x + ca * 16, my = m.y - m.z + sa * 8;
  muzzleFx(world, mx, my, a, F.main, 0.7 + 0.3 * power);
  world.particles.burst('spark', mx + ca * 8, my, Math.round(4 + 4 * power), { colors: [F.main, F.alt, '#ffffff'], angle: a, spread: 0.8, speed: 1.2 });
  smokeFx(world, m.x + ca * 22, m.y + sa * 14, m.z, a, 0.5 * power, { n: 4 });
  const life = 0.35;
  spawnEffect(world, { x: mx, y: my + 300, life, topLayer: true, render(e, ctx) {
    const k = e.t / life;
    drawRune(ctx, mx + ca * 20 * k, my - 18 * k, (9 + 8 * power) * (0.7 + 0.5 * k), glyph, F.main, 1 - k);
  } });
  p.recoilT = 0.14; p.recoilPx = Math.min(16, 7 * power);
  if (world.camera && world.camera.kick) world.camera.kick(-ca, -sa, 2 + 2 * power);
  world.fx.light(mx, my, 170 * Math.sqrt(power), F.main, 0.12, 0.8);
  sfx(world, 'explosion', p.x, { pitch: 2.5 + Math.random() * 0.2, vol: 0.2 * power });
  sfx(world, 'ice', p.x, { pitch: 1.7, vol: 0.18 * power });
}
/** Burst of a detonating brand: big glyph flash, rings, sparks, light. */
function runeBurstFx(world, x, y, r, F, glyph) {
  world.fx.ring(x, y + 30, 10, r * 1.1, F.main, 0.32, 6);
  world.fx.ring(x, y + 30, 6, r * 0.7, '#ffffff', 0.22, 3);
  world.fx.light(x, y, r * 2.6, F.main, 0.3, 1);
  world.particles.burst('magic', x, y, 10, { colors: [F.main, F.rune || F.main, '#ffffff'], r: r * 0.3, speed: 1.3 });
  world.particles.burst('spark', x, y, 8, { colors: [F.main, F.alt, '#ffffff'], speed: 1.4 });
  const life = 0.4;
  spawnEffect(world, { x, y: y + 300, life, topLayer: true, render(e, ctx) {
    const k = e.t / life;
    glow(ctx, x, y, r * (0.6 + 0.6 * k), F.main, 0.8 * (1 - k));
    drawRune(ctx, x, y, 22 + 26 * easeOutCubic(k), glyph, F.main, 1 - k, 0, '#ffffff');
  } });
  sfx(world, 'thunder', x, { pitch: 1.9, vol: 0.32 });
}
/** Rune Brand trait: add `n` runes to monster e (refreshes the brand); at trait.stacks it detonates. */
function runeBrand(world, p, e, n = 1) {
  if (!live(e) || !p || !p.hero) return;
  const T = p.hero.trait || {}, max = T.stacks || 3, F = p.hero.fx;
  let B = e._rune;
  if (!B || B.done) {
    B = e._rune = { n: 0, t: 0, done: false, pop: 0, glyph: Math.floor(Math.random() * RUNES.length) };
    brandFx(world, e, B, F, max);
  }
  B.t = T.dur || 6; B.n += n; B.pop = 0.22;
  if (B.n >= max) {
    B.done = true; B.n = max;
    const x = e.x, cy = chest(e), ex = new Set([e]);
    dealDamage(world, e, T.dmg || 30, { source: p, kind: 'lightning', color: F.main, knockback: TN('rurik', 'trait', 'brandKnockback') });
    hitCircle(world, p, e.x, e.y, T.r || 100, (T.dmg || 30) * TN('rurik', 'trait', 'splashMul'), { kind: 'lightning', knockback: TN('rurik', 'trait', 'splashKnockback'), exclude: ex, color: F.main });
    runeBurstFx(world, x, cy, T.r || 100, F, B.glyph);
  }
}
/** The orbiting brand runes above a branded monster (lives until the brand detonates, fades or the monster dies). */
function brandFx(world, e, B, F, max) {
  return spawnEffect(world, { x: e.x, y: e.y, life: 600, topLayer: true, update(fx, w, dt) {
    B.t -= dt; B.pop = Math.max(0, B.pop - dt);
    if (B.done || B.t <= 0 || !live(e)) { B.done = true; fx.t = fx.life; return; }
    fx.x = e.x; fx.y = e.y;
  }, render(fx, ctx) {
    if (B.done) return;
    const hy = e.y - (e.height || 60) - 18, fade = Math.min(1, B.t * 2);
    for (let i = 0; i < max; i++) {
      const a = fx.t * 2.2 + (i * TAU) / max, x = e.x + Math.cos(a) * 24, y = hy + Math.sin(a) * 7;
      if (i < B.n) {
        const pop = i === B.n - 1 ? 1 + B.pop * 2.5 : 1;
        glow(ctx, x, y, 26 * pop, F.main, 0.6 * fade);
        drawRune(ctx, x, y, 9 * pop, B.glyph + i, F.main, fade);
      } else {
        ctx.save(); ctx.globalAlpha *= 0.35 * fade; ctx.fillStyle = F.main;
        ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
  } });
}
/** Thick glowing cyan arc between two chained monsters (on top of fx.lightning): jagged, re-rolled every 0.05 s. */
function chainArc(world, x1, y1, x2, y2, F) {
  const life = 0.3, pts = [], N = 7;
  const roll = () => {
    pts.length = 0;
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    for (let i = 0; i <= N; i++) { const u = i / N, j = i === 0 || i === N ? 0 : (Math.random() - 0.5) * Math.min(46, L * 0.3); pts.push(x1 + dx * u + nx * j, y1 + dy * u + ny * j); }
  };
  roll();
  return spawnEffect(world, { x: x2, y: y2 + 300, life, topLayer: true, data: { rr: 0 }, update(e, w, dt) { e.data.rr -= dt; if (e.data.rr <= 0) { e.data.rr = 0.05; roll(); } }, render(e, ctx) {
    const k = 1 - e.t / life;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const line = (w, col, al) => { ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); };
    line(16, F.main, 0.22); line(6, F.main, 0.85); line(2.2, '#ffffff', 1);
    ctx.restore();
    glow(ctx, x2, y2, 40 * k + 10, F.main, 0.8 * k);
  } });
}
/** Thunder Rune chain: `chains` lightning jumps from the first monster hit. */
function chainLightning(world, p, first, b, F) {
  const hit = new Set([first]);
  let cx = first.x, cy = first.y, ch = first.height || 60, dmg = b.dmg, i = 0;
  const jump = (w) => {
    if (i >= b.chains || gone(p)) return;
    const nxt = nearestFoe(w, cx, cy, b.chainR, hit, liveA);
    if (!nxt) return;
    i++; dmg *= b.falloff;
    w.fx.lightning(cx, cy - ch * 0.5, nxt.x, chest(nxt), F.main, 0.3);
    chainArc(w, cx, cy - ch * 0.5, nxt.x, chest(nxt), F);
    dealDamage(w, nxt, dmg, { source: p, kind: 'lightning', stun: b.stun, isSkill: true, color: F.main, knockback: TN('rurik', 'skill', 'chainKnockback'), from: { x: cx, y: cy }, aoe: true });
    runeBrand(w, p, nxt, 1);
    sfx(w, 'thunder', nxt.x, { pitch: 1.6 + i * 0.12, vol: 0.3 });
    hit.add(nxt); cx = nxt.x; cy = nxt.y; ch = nxt.height || 60;
    spawnEffect(w, { x: cx, y: cy, life: TN('rurik', 'skill', 'chainDelay'), end(e, w2) { jump(w2); } });
  };
  spawnEffect(world, { x: cx, y: cy, life: TN('rurik', 'skill', 'chainFirstDelay'), end(e, w) { jump(w); } });
}
/** Rune of Ruin: the circle, the pull, the eruption and the afterglow. */
function runeOfRuin(world, p, x, y, b, F) {
  const T0 = TN('rurik', 'ult', 'landDelay'), T1 = T0 + b.charge, life = T1 + b.glow, R = b.r, NP = b.pillars || 6;
  const m = handPos(p, Math.atan2(y - p.y, x - p.x)), sx = m.x, sy = m.y - m.z;
  // (no extra telegraph: the self-drawing rune circle is the warning; player.js already rings the aim point on wind-up)
  const st = { landed: false, erupted: false, eruptT: 0, src: null };
  const pillars = [];
  for (let i = 0; i < NP; i++) { const a = -Math.PI / 2 + (i * TAU) / NP; pillars.push({ a, x: x + Math.cos(a) * R * 0.78, y: y + Math.sin(a) * R * 0.78, g: i * 2 }); }
  const erupt = (w) => {
    st.erupted = true; st.eruptT = 0;
    const hs = hitCircle(w, p, x, y, R, b.dmg, { kind: 'lightning', stun: b.stun, isUlt: true, heavy: true, knockback: TN('rurik', 'ult', 'knockback'), color: F.main });
    for (const t of hs) { impactFx(w, t.x, chest(t), F.main, 1.3); runeBrand(w, p, t, TN('rurik', 'ult', 'brandStacks')); }
    w.fx.flashScreen(F.main, 0.18, 0.16);
    w.fx.ring(x, y, 20, R * 1.25, '#ffffff', 0.4, 12);
    w.fx.ring(x, y, 10, R * 1.05, F.main, 0.55, 9);
    w.fx.ring(x, y, 6, R * 0.6, F.alt, 0.4, 6);
    w.fx.light(x, y - 80, R * 2.6, F.main, 0.6, 1);
    w.particles.burst('magic', x, y - 40, 34, { colors: [F.main, F.rune, F.alt, '#ffffff'], r: R * 0.6, speed: 1.8 });
    w.particles.burst('spark', x, y - 20, 24, { colors: [F.main, '#ffffff', F.alt], r: R * 0.4, speed: 2 });
    for (const q of pillars) w.particles.burst('holy', q.x, q.y - 60, 5, { colors: [F.main, '#ffffff'], r: 20 });
    w.shake(14, 0.4); w.hitstop(0.08);
    sfx(w, 'thunder', x, { pitch: 1.05, vol: 0.85 }); sfx(w, 'explosion', x, { pitch: 1.3, vol: 0.6 }); sfx(w, 'holy', x, { pitch: 0.8, vol: 0.5 });
    if (hs.length >= 3) w.fx.sticker(x, y - R - 70, 'RUNES OF RUIN!', F.main);
    st.src = w.addLightSource ? w.addLightSource({ x, y, r: R + 60, life: b.glow, visual: false, color: F.main }) : null;
  };
  // the shell streaks to the point
  spawnEffect(world, { x, y, life: T0, topLayer: true, render(e, ctx) {
    const k = easeOutCubic(e.t / T0), hx = sx + (x - sx) * k, hy = sy + (y - 20 - sy) * k - Math.sin(k * Math.PI) * 60;
    glow(ctx, hx, hy, 46, F.main, 0.9);
    drawRune(ctx, hx, hy, 10, 6, F.main, 1, e.t * 8);
  } });
  return spawnEffect(world, { x, y, life, data: st, update(e, w, dt) {
    if (!st.landed && e.t >= T0) {
      st.landed = true;
      w.fx.ring(x, y, 10, R, F.main, 0.4, 8);
      w.particles.burst('magic', x, y - 10, 14, { colors: [F.main, '#ffffff'], r: 30 });
      sfx(w, 'holy', x, { pitch: 1.4, vol: 0.5 }); sfx(w, 'hit_heavy', x, { pitch: 0.8, vol: 0.4 });
    }
    if (st.landed && !st.erupted) {
      // pull + slow everything inside the circle
      for (const en of w.enemiesInRadius(x, y, R + TN('rurik', 'ult', 'pullPad'))) {
        if (!live(en)) continue;
        applyStatus(en, { slow: { amt: b.slow, dur: 0.25 } });
        if (en.boss) continue;
        const dx = x - en.x, dy = y - en.y, d = Math.hypot(dx, dy);
        if (d < 24) continue;
        const step = Math.min(d - 20, b.pull * dt * (1 - Math.min(0.9, en.knockResist || 0)) * (en.elite ? TN('rurik', 'ult', 'elitePullMul') : 1));
        en.x += (dx / d) * step; en.y += (dy / d) * step;
      }
      if (Math.random() < dt * 30) {
        const a = Math.random() * TAU, d = R * (0.6 + Math.random() * 0.4);
        w.particles.emit('magic', x + Math.cos(a) * d, y + Math.sin(a) * d - 10, { n: 1, colors: [F.main, F.rune, '#ffffff'], vx: -Math.cos(a) * 160, vy: -Math.sin(a) * 160, speed: 0.2 });
      }
      if (e.t >= T1) erupt(w);
    }
    if (st.erupted) st.eruptT += dt;
  }, ground(e, ctx) {
    if (!st.landed) return;
    const t = e.t - T0, draw = Math.min(1, t / (b.charge * 0.55));
    const fadeOut = st.erupted ? Math.max(0, 1 - st.eruptT / b.glow) : 1;
    const charge = st.erupted ? 1 : Math.min(1, t / b.charge), boom = st.erupted ? Math.max(0, 1 - st.eruptT / 0.4) : 0;
    const A = (0.55 + 0.45 * charge) * fadeOut + boom * 0.5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    // floor glow
    const g = ctx.createRadialGradient(x, y, 10, x, y, R);
    g.addColorStop(0, rgba(F.main, (0.2 + 0.12 * boom) * A)); g.addColorStop(0.75, rgba(F.main, 0.08 * A)); g.addColorStop(1, rgba(F.main, 0.02 * A));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    const rot = e.t * 0.35, arc = (r, w, col, al, dir = 1) => {
      ctx.strokeStyle = rgba(col, al * A); ctx.lineWidth = w;
      ctx.beginPath(); ctx.arc(x, y, r, rot * dir - Math.PI / 2, rot * dir - Math.PI / 2 + TAU * draw); ctx.stroke();
    };
    arc(R, 10, F.main, 0.3); arc(R, 3.5, F.main, 0.95); arc(R - 26, 2.5, F.alt, 0.8, -1); arc(R * 0.42, 3, F.main, 0.85, -1);
    // hexagram
    if (draw > 0.4) {
      const k2 = Math.min(1, (draw - 0.4) / 0.6);
      ctx.strokeStyle = rgba(F.main, 0.7 * A * k2); ctx.lineWidth = 2.2;
      for (let s = 0; s < 2; s++) {
        ctx.beginPath();
        for (let i = 0; i <= 3; i++) { const a = rot + s * Math.PI / 3 + (i * TAU) / 3; const px = x + Math.cos(a) * (R - 26), py = y + Math.sin(a) * (R - 26); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
        ctx.stroke();
      }
    }
    // glyph band between the two outer rings
    const NG = 18;
    for (let i = 0; i < NG; i++) {
      if (i / NG > draw) break;
      const a = -rot * 0.6 + (i * TAU) / NG, gx = x + Math.cos(a) * (R - 13), gy = y + Math.sin(a) * (R - 13);
      drawRune(ctx, gx, gy, 6.5, i, i % 3 ? F.main : F.alt, 0.95 * A, a + Math.PI / 2);
    }
    // big central rune
    drawRune(ctx, x, y, 34 + 10 * boom, 6, F.main, (0.5 + 0.5 * charge) * A, 0);
    ctx.restore();
  }, top(e, ctx) {
    if (!st.landed) return;
    const t = e.t - T0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    if (!st.erupted) {
      // pillars grow while charging
      const k = Math.min(1, t / b.charge);
      for (const q of pillars) {
        const H = 30 + 90 * k, fl = 0.7 + 0.3 * Math.sin(e.t * 20 + q.a * 3);
        ctx.strokeStyle = rgba(F.main, 0.35 * fl); ctx.lineWidth = 14;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x, q.y - H); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.6 * fl); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x, q.y - H * 0.8); ctx.stroke();
        glow(ctx, q.x, q.y - H, 26, F.main, 0.7);
        drawRune(ctx, q.x, q.y - H - 16, 9, q.g, F.alt, 0.9);
      }
      glow(ctx, x, y - 30, 80 + 60 * k, F.main, 0.25 + 0.3 * k);
    } else if (st.eruptT < 0.75) {
      // eruption: tall light columns
      const k = st.eruptT / 0.75, fade = 1 - k, grow = easeOutCubic(Math.min(1, st.eruptT / 0.12));
      // tapered beam: soft wide halo + bright narrowing body + white core, fading upward
      const col = (cx, cy, w, H) => {
        const g2 = ctx.createLinearGradient(cx, cy, cx, cy - H);
        g2.addColorStop(0, rgba(F.main, 0.5 * fade)); g2.addColorStop(0.45, rgba(F.main, 0.22 * fade)); g2.addColorStop(1, rgba(F.main, 0));
        ctx.fillStyle = g2;
        ctx.beginPath(); ctx.moveTo(cx - w, cy); ctx.lineTo(cx - w * 0.3, cy - H); ctx.lineTo(cx + w * 0.3, cy - H); ctx.lineTo(cx + w, cy); ctx.closePath(); ctx.fill();
        const g3 = ctx.createLinearGradient(cx, cy, cx, cy - H * 0.85);
        g3.addColorStop(0, rgba('#ffffff', 0.95 * fade)); g3.addColorStop(0.35, rgba(F.core, 0.6 * fade)); g3.addColorStop(1, rgba(F.main, 0));
        ctx.fillStyle = g3;
        ctx.beginPath(); ctx.moveTo(cx - w * 0.32, cy); ctx.lineTo(cx - w * 0.06, cy - H * 0.85); ctx.lineTo(cx + w * 0.06, cy - H * 0.85); ctx.lineTo(cx + w * 0.32, cy); ctx.closePath(); ctx.fill();
        glow(ctx, cx, cy, w * 1.6, F.main, 0.7 * fade);
      };
      for (const q of pillars) col(q.x, q.y, 22 * (1 - k * 0.5), 440 * grow);
      col(x, y, 42 * (1 - k * 0.4), 720 * grow);
      glow(ctx, x, y - 40, R * 0.7, F.main, 0.32 * fade);
    }
    ctx.restore();
  }, lights(e, L) {
    if (!st.landed) return;
    const k = st.erupted ? Math.max(0, 1 - st.eruptT / b.glow) : 0.5 + 0.5 * Math.min(1, (e.t - T0) / b.charge);
    L.add(x, y - 40, R * 1.6, { color: F.main, intensity: 0.85 * k, glow: 0.4 });
  }, end(e, w) {
    if (st.src && w.removeLightSource) w.removeLightSource(st.src);
  } });
}

// ================================================================== Harok helpers
const TURRET_BASE = 'props/hawke_turret_base', TURRET_HEAD = 'props/hawke_turret_head', DRONE = 'props/hawke_drone';
const BASE_H = 58, HEAD_H = 41, HEAD_PIVOT = { ax: 0.33, ay: 0.85 }, HEAD_TIP = { x: 0.67, y: -0.35 };   // tip offset from the pivot in head content units (x * W, y * H)
const DRONE_H = 54, DRONE_LENS = { x: 0.17, y: -0.03 };   // lens offset from the drone centre (fraction of its height)

/** Rifle report: hot muzzle flash, smoke wisp, recoil, kick. */
function rifleBlast(world, p, a, power) {
  const m = handPos(p, a), ca = Math.cos(a), sa = Math.sin(a), F = p.hero.fx;
  const mx = m.x + ca * 18, my = m.y - m.z + sa * 8;
  muzzleFx(world, mx, my, a, F.main, 0.75 * power);
  muzzleFx(world, mx + ca * 10, my, a, '#ffffff', 0.35 * power);
  world.particles.burst('spark', mx + ca * 10, my, 4, { colors: [F.main, '#ffffff'], angle: a, spread: 0.4, speed: 1.4 });
  smokeFx(world, m.x + ca * 30, m.y + sa * 18, m.z, a, 0.55 * power, { n: 4 });
  p.recoilT = 0.14; p.recoilPx = 10 * power;
  if (world.camera && world.camera.kick) world.camera.kick(-ca, -sa, 3 * power);
  world.fx.light(mx, my, 160, F.main, 0.1, 0.8);
  sfx(world, 'explosion', p.x, { pitch: 2.9 + Math.random() * 0.2, vol: 0.24 * power });
  sfx(world, 'arrow', p.x, { pitch: 0.7, vol: 0.3 });
}
/** Deadeye crit tell: a red crosshair snapping shut on the target. */
function deadeyeFx(world, t, F) {
  const life = 0.36, x = t.x, y = chest(t);
  spawnEffect(world, { x, y: y + 300, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, r = 34 - 16 * easeOutCubic(Math.min(1, k * 2.5)), al = 1 - Math.max(0, k - 0.5) * 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(F.alt, 0.9 * al); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6)); ctx.lineTo(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10)); ctx.stroke();
    }
    ctx.fillStyle = rgba('#ffffff', al); ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fill();
    ctx.restore();
    glow(ctx, x, y, 40, F.alt, 0.5 * al);
  } });
}
function rifleShot(world, p, a, dmg, b) {
  const T = p.hero.trait || {}, F = p.hero.fx, m = handPos(p, a), far2 = (T.dist || 450) ** 2;
  return world.add(new GunnerShot({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, style: 'bullet', speed: b.speed, dmg: 0,
    color: '#ffd27a', core: '#fffbe8', size: 1.15, glow: 90, kind: 'phys', life: b.range / b.speed, radius: TN('hawke', 'basic', 'hitR'),
    onHit(w, t, pr) {
      const far = (t.x - p.x) ** 2 + (t.y - p.y) ** 2 > far2;
      dealDamage(w, t, dmg, { source: p, kind: 'phys', knockback: b.knockback, kx: pr.vx, ky: pr.vy, crit: far ? true : undefined });
      if (far) deadeyeFx(w, t, F);
      impactFx(w, pr.x, pr.y - pr.z, far ? F.alt : F.main, far ? 1 : 0.7);
      w.particles.burst('spark', pr.x, pr.y - pr.z, 4, { colors: [F.main, '#ffffff'], speed: 1 });
    } }));
}

/** Turret drawing: art (base + rotating head) or a procedural fallback. unfold 0..1, aim = screen angle, flip = faces left. */
function drawTurret(ctx, x, y, unfold, aim, flip, recoil, t, F) {
  const sy = 0.55 + 0.45 * unfold;
  const pivotY = y - BASE_H * 0.95 * sy;
  const rot = flip ? wrapA(aim - Math.PI) : aim;
  const back = recoil * 5;
  if (assets.has(TURRET_BASE) && assets.has(TURRET_HEAD)) {
    drawSprite(ctx, TURRET_BASE, x, y, { h: BASE_H, sy });
    const hx = x - Math.cos(aim) * back, hy = pivotY - Math.sin(aim) * back;
    drawSprite(ctx, TURRET_HEAD, hx, hy, { h: HEAD_H * (0.7 + 0.3 * unfold), ax: HEAD_PIVOT.ax, ay: HEAD_PIVOT.ay, rot, flip });
    return;
  }
  // fallback: tripod + brass gun head
  ctx.save();
  ctx.lineCap = 'round'; ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 6;
  for (const lx of [-26, 0, 26]) { ctx.beginPath(); ctx.moveTo(x, pivotY + 8); ctx.lineTo(x + lx * unfold, y - (lx ? 0 : 4)); ctx.stroke(); }
  ctx.strokeStyle = '#c8902a'; ctx.lineWidth = 3;
  for (const lx of [-26, 0, 26]) { ctx.beginPath(); ctx.moveTo(x, pivotY + 8); ctx.lineTo(x + lx * unfold, y - (lx ? 0 : 4)); ctx.stroke(); }
  ctx.fillStyle = '#8a5a1a'; ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(x, pivotY + 6, 16, 5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.translate(x - Math.cos(aim) * back, pivotY - Math.sin(aim) * back); ctx.rotate(rot); if (flip) ctx.scale(-1, 1);
  ctx.fillStyle = '#3a3a44'; ctx.fillRect(4, -9, 34, 6); ctx.fillRect(4, -1, 34, 6); ctx.strokeRect(4, -9, 34, 6); ctx.strokeRect(4, -1, 34, 6);
  ctx.fillStyle = '#d8a040'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-16, -14, 26, 22, 5) : ctx.rect(-16, -14, 26, 22); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff3a3a'; ctx.beginPath(); ctx.arc(-2, -18, 5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}
/** Barrel tip of a turret at (x, y) (screen point) for head aim / flip. */
function turretTip(x, y, aim, flip) {
  const pivotY = y - BASE_H * 0.95;
  if (!assets.has(TURRET_HEAD)) return { x: x + Math.cos(aim) * 40, y: pivotY + Math.sin(aim) * 40 - 2, pivotY };
  const b = assets.bounds(TURRET_HEAD), s = HEAD_H / Math.max(1, b.h);
  const lx = HEAD_TIP.x * b.w * s, ly = HEAD_TIP.y * b.h * s;
  const rot = flip ? wrapA(aim - Math.PI) : aim, fx = flip ? -lx : lx;
  return { x: x + fx * Math.cos(rot) - ly * Math.sin(rot), y: pivotY + fx * Math.sin(rot) + ly * Math.cos(rot), pivotY };
}
function deployTurret(world, p, x, y, b, F) {
  const a0 = Math.atan2(y - p.y, x - p.x), m = handPos(p, a0), x0 = m.x, y0 = m.y, z0 = m.z;
  const TOSS = TN('hawke', 'companion', 'tossT'), UNFOLD = TN('hawke', 'companion', 'unfoldT'), ACT = TOSS + UNFOLD, LIFE = b.life;
  const st = { landed: false, cd: TN('hawke', 'companion', 'firstShot'), aim: p.facing < 0 ? Math.PI : 0, flip: p.facing < 0, target: null, flashT: 0, recoil: 0, dismiss: false, dieT: 0 };
  return spawnEffect(world, { x, y, life: ACT + LIFE + 0.4, data: st, sortBias: 2, update(e, w, dt) {
    const d = e.data;
    d.flashT = Math.max(0, d.flashT - dt); d.recoil = Math.max(0, d.recoil - dt * 7);
    if (e.t < TOSS) return;
    if (!d.landed) {
      d.landed = true;
      w.particles.burst('dust', x, y, 8, { r: 26 });
      w.particles.burst('spark', x, y - 30, 6, { colors: [F.main, '#ffffff'], speed: 0.9 });
      w.fx.ring(x, y, 30, b.range, F.main, 0.7, 3);
      w.shake(3, 0.1);
      sfx(w, 'hit_heavy', x, { pitch: 1.5, vol: 0.45 }); sfx(w, 'shield', x, { pitch: 1.7, vol: 0.4 });
    }
    // fold up: replaced by a newer turret, its time is over, or Harok left the room
    if (!d.dieT && (d.dismiss || e.t >= ACT + LIFE || (p && p.out))) {
      d.dieT = e.t; e.life = e.t + 0.4;
      w.particles.burst('smoke', x, y - 30, 4, { r: 20 });
      w.particles.burst('spark', x, y - 40, 6, { colors: [F.main, '#ffffff'], speed: 0.8 });
      sfx(w, 'shield', x, { pitch: 1.2, vol: 0.35 });
    }
    if (d.dieT || e.t < ACT) return;
    // targeting: keep a live target in range, else the nearest one
    const R = b.range;
    if (!live(d.target) || (d.target.x - x) ** 2 + (d.target.y - y) ** 2 > (R + TN('hawke', 'companion', 'leashPad')) ** 2) d.target = nearestFoe(w, x, y, R);
    const t = d.target;
    if (t) {
      d.flip = t.x < x;
      const pivotY = y - BASE_H * 0.95;
      let want = Math.atan2(chest(t) - pivotY, t.x - x);
      // keep the head within ±40° of horizontal on its side
      const base = d.flip ? Math.PI : 0, rel = clamp(wrapA(want - base), -0.7, 0.7);
      want = base + rel;
      const diff = wrapA(want - d.aim);
      d.aim = wrapA(d.aim + clamp(diff, -12 * dt, 12 * dt));
    }
    d.cd -= dt * aspdOf(p);
    if (d.cd <= 0 && t) {
      d.cd = b.rate;
      const tip = turretTip(x, y, d.aim, d.flip), ga = Math.atan2(t.y - y, t.x - x), z = y - tip.y;
      w.add(new GunnerShot({ x: tip.x, y: y + 2, z, angle: ga, team: 'player', source: p, style: 'tbolt', speed: b.speed, dmg: b.dmg,
        color: F.alt, size: 1, glow: 70, kind: 'phys', radius: TN('hawke', 'companion', 'boltR'), homing: TN('hawke', 'companion', 'boltHoming'), homingRange: TN('hawke', 'companion', 'boltHomingRange'), life: (R + TN('hawke', 'companion', 'boltRangePad')) / b.speed, knockback: TN('hawke', 'companion', 'boltKnockback'),
        hitOpts: { isSkill: true },
        onHit(w2, tt, pr) { w2.particles.burst('spark', pr.x, pr.y - pr.z, 4, { colors: [F.alt, '#ffffff', F.main], speed: 0.9 }); w2.fx.light(pr.x, pr.y - pr.z, 90, F.alt, 0.1, 0.7); } }));
      d.flashT = 0.07; d.recoil = 1;
      w.particles.burst('spark', tip.x, tip.y, 3, { colors: [F.main, '#ffffff'], angle: d.aim, spread: 0.5, speed: 0.8 });
      w.fx.light(tip.x, tip.y, 110, F.main, 0.08, 0.7);
      sfx(w, 'laser', x, { pitch: 2.2 + Math.random() * 0.2, vol: 0.14 });
    }
  }, ground(e, ctx) {
    const d = e.data;
    if (!d.landed) return;
    const t = e.t - TOSS;
    // range disc fades in on landing, then a faint rim stays while it is active
    if (t < 1.4) zoneDisc(ctx, x, y, b.range, F.main, 0.55 * Math.min(1, t * 6) * Math.min(1, (1.4 - t) * 1.6), 3);
    if (!d.dieT && e.t >= ACT) {
      const left = clamp(1 - (e.t - ACT) / LIFE, 0, 1);
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(20,12,6,0.45)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(x, y, 30, 11, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(left < 0.2 ? F.alt : F.main, 0.85); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y, 30, 11, 0, -Math.PI / 2, -Math.PI / 2 + TAU * left); ctx.stroke();
      ctx.restore();
    }
  }, render(e, ctx) {
    const d = e.data;
    if (e.t < TOSS) {
      const k = e.t / TOSS, kk = easeOutCubic(k), tx = x0 + (x - x0) * kk, ty = y0 + (y - y0) * kk, tz = z0 * (1 - k) + 4 * 90 * k * (1 - k);
      drawShadow(ctx, tx, ty, 20, 7, 0.3);
      ctx.save(); ctx.translate(tx, ty - tz); ctx.rotate(e.t * 14 * (p.facing || 1)); ctx.translate(-tx, -(ty - tz));
      drawTurret(ctx, tx, ty - tz + BASE_H * 0.5, 0, d.aim, d.flip, 0, e.t, F);
      ctx.restore();
      return;
    }
    const unfold = easeOutBack(clamp((e.t - TOSS) / UNFOLD, 0, 1));
    const shut = d.dieT ? clamp((e.t - d.dieT) / 0.4, 0, 1) : 0;
    ctx.save();
    if (shut > 0) ctx.globalAlpha *= 1 - shut;
    drawShadow(ctx, x, y, 34, 11, 0.38);
    drawTurret(ctx, x, y, unfold * (1 - shut * 0.6), d.aim, d.flip, d.recoil, e.t, F);
    ctx.restore();
  }, top(e, ctx) {
    const d = e.data;
    if (e.t < ACT || d.dieT) return;
    const tip = turretTip(x, y, d.aim, d.flip);
    // red sighting laser towards the locked target
    if (live(d.target)) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(F.alt, 0.28 + 0.12 * Math.sin(e.t * 18)); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(d.target.x, chest(d.target)); ctx.stroke();
      ctx.restore();
      glow(ctx, d.target.x, chest(d.target), 12, F.alt, 0.55);
    }
    // scope lens glint + muzzle flash
    glow(ctx, x + (d.flip ? 6 : -6), tip.pivotY - HEAD_H * 0.62, 14 + 3 * Math.sin(e.t * 6), F.alt, 0.75);
    if (d.flashT > 0) {
      const k = d.flashT / 0.07;
      glow(ctx, tip.x, tip.y, 34 * k + 10, F.main, 0.95);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(tip.x, tip.y); ctx.rotate(d.aim);
      ctx.fillStyle = rgba('#ffffff', 0.9 * k); ctx.beginPath(); ctx.ellipse(10, 0, 16 * k + 4, 4 * k + 1.5, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }, lights(e, L) {
    if (e.t < TOSS) return;
    L.add(x, y - 50, 130, { color: e.data.flashT > 0 ? F.main : F.alt, intensity: e.data.flashT > 0 ? 0.8 : 0.4, glow: 0.3 });
  } });
}

/** One orb drone: art or procedural brass sphere. (x, y) = centre on screen, s = scale, look = -1 / 1. */
function drawDrone(ctx, x, y, s, look, t, F, charge) {
  const H = DRONE_H * s;
  if (assets.has(DRONE)) {
    drawSprite(ctx, DRONE, x, y + H * 0.5, { h: H, flip: look < 0, rot: Math.sin(t * 2.3) * 0.06 });
    return;
  }
  const r = H * 0.45;
  ctx.save();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#2a1a0e';
  ctx.fillStyle = '#c8902a';
  ctx.beginPath(); ctx.moveTo(x - look * r * 0.6, y - 3); ctx.lineTo(x - look * r * 1.5, y - 8); ctx.lineTo(x - look * r * 1.4, y + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
  g.addColorStop(0, '#ffe39a'); g.addColorStop(0.5, '#c8902a'); g.addColorStop(1, '#5a3410');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#3a3a44'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.22, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff2a3a'; ctx.beginPath(); ctx.arc(x + look * r * 0.35, y - r * 0.05, r * 0.42, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + look * r * 0.25, y - r * 0.2, r * 0.12, 0, TAU); ctx.fill();
  ctx.restore();
}
function spawnDrone(world, p, i, n, b, F) {
  const st = { ph: (i * TAU) / n, cd: TN('hawke', 'companion', 'droneFirstShot') + i * b.rate * TN('hawke', 'companion', 'droneStagger'), charge: 0, target: null, beam: null, beamT: 0, x: p.x, y: p.y, z: p.height * 0.6, look: p.facing || 1, leaving: 0, mate: null };
  const LIFE = b.dur, LAUNCH = TN('hawke', 'companion', 'droneLaunch');
  const fire = (e, w) => {
    const d = e.data, t = d.target;
    if (!live(t)) return;
    const lx = d.x + d.look * DRONE_LENS.x * DRONE_H, ly = d.y - d.z + DRONE_LENS.y * DRONE_H;
    const ux0 = t.x - d.x, uy0 = t.y - d.y, L0 = Math.hypot(ux0, uy0) || 1, ux = ux0 / L0, uy = uy0 / L0;
    const gx2 = t.x + ux * b.over, gy2 = t.y + uy * b.over;
    hitLine(w, p, d.x, d.y, gx2, gy2, b.beamW, b.dmg, { kind: 'lightning', isUlt: true, noFx: true, knockback: TN('hawke', 'companion', 'droneKnockback'), color: F.laser });
    // screen beam: lens -> target chest, continuing `over` px further along the same slope
    const tx = t.x, ty = chest(t), sdx = tx - lx, sdy = ty - ly, sl = Math.hypot(sdx, sdy) || 1, ext = (sl + b.over * 0.8) / sl;
    d.beam = { x1: lx, y1: ly, x2: lx + sdx * ext, y2: ly + sdy * ext, hx: tx, hy: ty };
    d.beamT = 0.16;
    w.particles.burst('spark', tx, ty, 5, { colors: [F.laser, '#ffffff', F.main], speed: 1.1 });
    w.fx.light(tx, ty, 110, F.laser, 0.14, 0.9);
    w.fx.light((lx + tx) / 2, (ly + ty) / 2, 120, F.laser, 0.12, 0.6);
    w.fx.decal(t.x, t.y, 9, 'rgba(60,10,10,0.35)', 1.2);
    sfx(w, 'laser', d.x, { pitch: 1.9 + Math.random() * 0.25, vol: 0.2 });
  };
  return spawnEffect(world, { x: p.x, y: p.y, life: LIFE + LAUNCH, data: st, sortBias: 10, update(e, w, dt) {
    const d = e.data;
    if (!d.leaving && (gone(p) || d.recall || e.t >= LIFE)) { d.leaving = e.t; e.life = e.t + 0.5; d.beamT = 0; }
    d.ph += dt * 1.8;
    const h = p.height || 110, launch = easeOutCubic(clamp(e.t / LAUNCH, 0, 1));
    let tx = p.x + Math.cos(d.ph) * b.orbitR * (0.3 + 0.7 * launch), ty = p.y + Math.sin(d.ph) * b.orbitR * 0.45 + 4;
    let tz = h * (0.45 + 0.42 * launch) + Math.sin(e.t * 3 + i * 1.7) * 7;
    if (d.leaving) { const k = clamp((e.t - d.leaving) / 0.5, 0, 1); tx += (p.x - tx) * k; ty += (p.y - ty) * k; tz += (h * 0.6 - tz) * k; }
    const f = Math.min(1, dt * (d.leaving ? 14 : 9));
    d.x += (tx - d.x) * f; d.y += (ty - d.y) * f; d.z += (tz - d.z) * f;
    e.x = d.x; e.y = d.y;
    if (d.beamT > 0) d.beamT -= dt;
    if (d.target && live(d.target)) d.look = d.target.x >= d.x ? 1 : -1;
    else if (Math.abs(tx - d.x) > 2) d.look = tx > d.x ? 1 : -1;
    if (d.leaving || e.t < LAUNCH) return;
    if (Math.random() < dt * 8) w.particles.emit('spark', d.x, d.y - d.z + DRONE_H * 0.5, { n: 1, colors: [F.laser, F.main], speed: 0.25, size: 0.5 });
    if (d.charge > 0) { d.charge -= dt; if (d.charge <= 0) fire(e, w); return; }
    d.cd -= dt * aspdOf(p);
    if (d.cd > 0) return;
    // pick a monster near Harok, preferring one the other drone is not shooting
    const mateT = d.mate && d.mate.data && d.mate.data.target;
    let best = null, bs = Infinity;
    for (const en of w.enemies) {
      if (!live(en)) continue;
      const dd = (en.x - p.x) ** 2 + (en.y - p.y) ** 2;
      if (dd > b.range * b.range) continue;
      const sc = dd * (en === mateT ? TN('hawke', 'companion', 'droneMatePenalty') : 1) * (en.boss || en.elite ? TN('hawke', 'companion', 'droneBossPriority') : 1);
      if (sc < bs) { bs = sc; best = en; }
    }
    if (best) { d.target = best; d.charge = TN('hawke', 'companion', 'droneCharge'); d.cd = b.rate; sfx(w, 'shield', d.x, { pitch: 2.4, vol: 0.08 }); }
    else { d.target = null; d.cd = TN('hawke', 'companion', 'droneRetry'); }
  }, render(e, ctx) {
    const d = e.data, sc = d.leaving ? 1 - 0.6 * clamp((e.t - d.leaving) / 0.5, 0, 1) : 0.6 + 0.4 * easeOutBack(clamp(e.t / LAUNCH, 0, 1));
    const blink = !d.leaving && e.t > LIFE - 2 && Math.sin(e.t * 22) < -0.3 ? 0.55 : 1;
    drawShadow(ctx, d.x, d.y, 15 * sc, 5 * sc, 0.28);
    ctx.save(); ctx.globalAlpha *= blink;
    drawDrone(ctx, d.x, d.y - d.z, sc, d.look, e.t, F, d.charge);
    ctx.restore();
  }, top(e, ctx) {
    const d = e.data, sc = d.leaving ? 1 - 0.6 * clamp((e.t - d.leaving) / 0.5, 0, 1) : 1;
    const lx = d.x + d.look * DRONE_LENS.x * DRONE_H * sc, ly = d.y - d.z + DRONE_LENS.y * DRONE_H * sc;
    const ch = d.charge > 0 ? 1 - d.charge / TN('hawke', 'companion', 'droneCharge') : 0;
    glow(ctx, lx, ly, (14 + 22 * ch) * sc, F.laser, 0.65 + 0.35 * ch);
    glow(ctx, d.x, d.y - d.z + DRONE_H * 0.5 * sc, 16 * sc, F.laser, 0.45);   // exhaust ring
    if (ch > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba('#ffffff', 0.9 * ch); starPath(ctx, lx, ly, 10 * ch + 3, 0.2, 4, e.t * 6); ctx.fill(); ctx.restore(); }
    if (d.beamT > 0 && d.beam) {
      const B = d.beam, k = d.beamT / 0.16, wob = 1 + 0.15 * Math.sin(e.t * 90);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const seg = (w, col, al) => { ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(B.x1, B.y1); ctx.lineTo(B.x2, B.y2); ctx.stroke(); };
      seg(32 * wob, F.laser, 0.2); seg(14 * wob, F.laser, 0.6); seg(6, '#ffb0b8', 0.9); seg(2.4, '#ffffff', 1);
      ctx.restore();
      glow(ctx, B.hx, B.hy, 46 * k + 10, F.laser, 0.9 * k);
      glow(ctx, B.x1, B.y1, 26, '#ffffff', 0.7 * k);
    }
  }, lights(e, L) {
    const d = e.data;
    L.add(d.x, d.y - d.z, d.beamT > 0 ? 170 : 100, { color: F.laser, intensity: d.beamT > 0 ? 0.8 : 0.4, glow: 0.35 });
  }, end(e, w) {
    w.particles.burst('spark', e.data.x, e.data.y - e.data.z, 5, { colors: [F.main, F.laser, '#ffffff'], speed: 0.7 });
  } });
}

// ================================================================== abilities
export const ABILITIES_V8_GUNNER = {
  // ------------------------------------------------------------------ Durgan (Mountain King)
  durgan_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, T = p.hero.trait || {};
    p._dgShots = (p._dgShots || 0) + 1;
    const king = (p._dgKingT || 0) > world.time;
    const royal = king || p._dgShots % (T.every || 4) === 0;
    const mul = royal ? T.dmg || 1.6 : 1, n = p.stats.projectiles || 1;
    const count = b.count + (n - 1) * TN('durgan', 'basic', 'pelletsPerProj'), spread = b.spread * DEG * (1 + (n - 1) * TN('durgan', 'basic', 'spreadPerProj'));
    const m = handPos(p, aim.angle);
    for (let i = 0; i < count; i++) {
      const u = count > 1 ? i / (count - 1) - 0.5 : 0;
      const a = aim.angle + u * spread + (Math.random() - 0.5) * TN('durgan', 'basic', 'jitterDeg') * DEG, sp = b.speed * (TN('durgan', 'basic', 'speedMin') + Math.random() * TN('durgan', 'basic', 'speedVar'));
      world.add(new GunnerShot({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, style: 'gold', royal,
        speed: sp, dmg: b.dmg * mul, color: royal ? F.alt : F.main, core: F.core, streak: F.main, size: royal ? 1.2 : 1,
        glow: 50, kind: 'phys', life: b.range / sp, radius: TN('durgan', 'basic', 'pelletR'), knockback: b.knockback, pierce: royal ? T.pierce || 1 : 0,
        onHit(w, t, pr) { impactFx(w, pr.x, pr.y - pr.z, royal ? F.alt : F.main, 0.5); } }));
    }
    blunderBlast(world, p, aim.angle, royal ? 1.3 : 1, royal);
    if (royal) crownFlash(world, p);
  } },
  durgan_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle;
    const v = p.hero.voice;
    if (v && v.breaker && Math.random() < 0.6) p.say(v.breaker, 1.4);
    const hs = hitArc(world, p, p.x, p.y, a, b.arc * DEG, b.range, b.dmg, { kind: 'phys', knockback: b.knockback, stun: b.stun, isSkill: true, heavy: true });
    for (const t of hs) {
      impactFx(world, t.x, chest(t), F.main, 1.2);
      world.particles.burst('spark', t.x, chest(t), 6, { colors: [F.main, F.alt, '#ffffff'], speed: 1.2 });
    }
    if (hs.length) world.hitstop(0.06);
    if (hs.length >= 3) world.fx.sticker(p.x + Math.cos(a) * 140, p.y - p.height - 60, 'KNEEL!', F.main);
    breakerCone(world, p, a, b, F);
    blunderBlast(world, p, a, 2.2, true);
    world.shake(10, 0.25);
    // the recoil slides Durgan backwards (movement locked like a dash)
    const ca = Math.cos(a + Math.PI), sa = Math.sin(a + Math.PI), dur = b.recoilT;
    p.casting = Math.max(p.casting, dur); p.bashing = dur; p.poseF = 3; p.poseT = dur + 0.12;
    spawnEffect(world, { x: p.x, y: p.y, life: dur, data: { prev: 0, dust: 0 }, update(e, w, dt) {
      if (p.downed) { e.t = e.life; return; }
      const k = easeOutCubic(e.t / dur), step = (k - e.data.prev) * b.recoil;
      e.data.prev = k;
      p.x += ca * step; p.y += sa * step; w.clampToArena(p);
      e.data.dust -= dt;
      if (e.data.dust <= 0) { e.data.dust = 0.03; w.particles.burst('dust', p.x, p.y, 2, { r: 10 }); }
    }, end() { p.bashing = 0; } });
  } },
  durgan_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    const v = p.hero.voice;
    if (v && v.crown) p.say(v.crown, 1.8, true);
    p.hopT = p.hopDur = TN('durgan', 'ult', 'slamDelay'); p.hopH = 46;
    p.casting = Math.max(p.casting, TN('durgan', 'ult', 'castLock'));
    world.fx.light(p.x, p.y - 60, 260, F.main, 0.3, 0.9);
    spawnEffect(world, { x: p.x, y: p.y, life: TN('durgan', 'ult', 'slamDelay'), end(e, w) {
      if (gone(p)) return;
      const x = p.x, y = p.y;
      const hs = hitCircle(w, p, x, y, b.r, b.dmg, { kind: 'phys', knockback: b.knockback, stun: b.stun, isUlt: true, heavy: true });
      for (const t of hs) impactFx(w, t.x, chest(t), F.main, 1.3);
      w.fx.ring(x, y, 20, b.r * 1.2, '#ffffff', 0.38, 12);
      w.fx.ring(x, y, 14, b.r, F.main, 0.5, 10);
      w.fx.ring(x, y, 10, b.r * 0.65, F.alt, 0.45, 6);
      w.fx.decal(x, y, b.r * 0.55, 'rgba(30,20,10,0.4)', 3);
      w.fx.flashScreen(F.main, 0.22, 0.28);
      w.fx.light(x, y - 40, b.r * 3, F.main, 0.6, 1.2);
      w.particles.burst('debris', x, y, 18, { r: b.r * 0.5 });
      w.particles.burst('dust', x, y, 14, { r: b.r * 0.6 });
      w.particles.burst('holy', x, y - 30, 16, { colors: [F.main, F.alt, '#ffffff'], r: b.r * 0.5 });
      w.shake(15, 0.4); w.hitstop(0.08);
      sfx(w, 'explosion', x, { pitch: 0.65, vol: 0.9 }); sfx(w, 'thunder', x, { pitch: 0.9, vol: 0.55 }); sfx(w, 'blessing', x, { pitch: 0.8, vol: 0.5 });
      // ring of crystal spires sweeping around him
      const N = b.spires || 12, a0 = Math.random() * TAU;
      for (let i = 0; i < N; i++) {
        const a = a0 + (i * TAU) / N + (Math.random() - 0.5) * 0.25, d = b.r * (0.62 + 0.3 * ((i * 7) % 5) / 4);
        const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d * 0.8;
        spire(w, sx, sy, 78 + ((i * 13) % 5) * 9, (i / N) * 0.2, 1.5, F, i % 3 === 1, Math.cos(a) * 0.22);
      }
      // Mountain King stance
      kingStance(w, p, b, F);
      buff(w, p, 'aspd', b.aspd, b.dur, 'ASPD', F.main);
      floatLabel(w, p, 'DEF', F.alt);
    } });
  } },

  // ------------------------------------------------------------------ Rurik (Runesmith)
  rurik_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1;
    const glyph = p._rkGlyph = ((p._rkGlyph || 0) + 1) % RUNES.length;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * (n - 1) * TN('rurik', 'basic', 'spreadDeg') * DEG : 0), m = handPos(p, a);
      world.add(new GunnerShot({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, style: 'rune', glyph: glyph + i,
        speed: b.speed, dmg: b.dmg, color: F.main, core: F.core, streak: F.alt, size: 1, glow: 90, kind: 'phys',
        life: b.range / b.speed, radius: TN('rurik', 'basic', 'hitR'), knockback: b.knockback,
        onHit(w, t, pr) { impactFx(w, pr.x, pr.y - pr.z, F.main, 0.75); runeBrand(w, p, t, 1); } }));
    }
    runeMuzzle(world, p, aim.angle, 1, glyph);
  } },
  rurik_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, m = handPos(p, aim.angle);
    const v = p.hero.voice;
    if (v && v.thunder && Math.random() < 0.5) p.say(v.thunder, 1.4);
    world.add(new GunnerShot({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: 'player', source: p, style: 'thunder', glyph: 4,
      speed: b.speed, dmg: b.dmg, color: F.main, core: F.core, streak: F.alt, size: 1.35, glow: 160, kind: 'lightning',
      life: b.range / b.speed, radius: TN('rurik', 'skill', 'hitR'), knockback: TN('rurik', 'skill', 'knockback'), hitOpts: { isSkill: true, stun: b.stun, heavy: true, color: F.main },
      onHit(w, t, pr) {
        impactFx(w, pr.x, pr.y - pr.z, F.main, 1.4);
        w.fx.ring(t.x, t.y, 10, 120, F.main, 0.3, 5);
        w.particles.burst('magic', pr.x, pr.y - pr.z, 10, { colors: [F.main, '#ffffff', F.alt], speed: 1.4 });
        sfx(w, 'thunder', t.x, { pitch: 1.4, vol: 0.5 });
        runeBrand(w, p, t, 1);
        chainLightning(w, p, t, b, F);
      } }));
    runeMuzzle(world, p, aim.angle, 1.7, 4);
    world.shake(5, 0.15);
  } },
  rurik_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    const v = p.hero.voice;
    if (v && v.ruin) p.say(v.ruin, 1.8, true);
    p.poseF = 3; p.poseT = 0.3;
    runeMuzzle(world, p, Math.atan2(aim.y - p.y, aim.x - p.x), 1.8, 6);
    runeOfRuin(world, p, aim.x, aim.y, b, F);
  } },

  // ------------------------------------------------------------------ Harok (Deadeye Veteran)
  hawke_basic: { cast(world, p, aim) {
    const b = S(p).basic, n = p.stats.projectiles || 1;
    for (let i = 0; i < n; i++) rifleShot(world, p, aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * (n - 1) * TN('hawke', 'basic', 'spreadDeg') * DEG : 0), b.dmg, b);
    rifleBlast(world, p, aim.angle, 1);
  } },
  hawke_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle;
    const v = p.hero.voice;
    if (v && v.turret && Math.random() < 0.5) p.say(v.turret, 1.4);
    const spot = { x: p.x + Math.cos(a) * b.place, y: p.y + Math.sin(a) * b.place * 0.8, r: 22 };
    world.clampToArena(spot);
    const list = (p._turrets || []).filter((e) => !e.dead && !e.data.dieT && world.effects.includes(e));
    while (list.length >= (b.max || 2)) { const old = list.shift(); old.data.dismiss = true; }
    list.push(deployTurret(world, p, spot.x, spot.y, b, F));
    p._turrets = list;
    p.poseF = 3; p.poseT = 0.2;
    sfx(world, 'dash', p.x, { pitch: 1.3, vol: 0.4 });
  } },
  hawke_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    const v = p.hero.voice;
    if (v && v.drones) p.say(v.drones, 1.8, true);
    for (const d of p._drones || []) if (!d.dead) d.data.recall = true;
    const n = b.drones || 2, list = [];
    for (let i = 0; i < n; i++) list.push(spawnDrone(world, p, i, n, b, F));
    for (let i = 0; i < n; i++) list[i].data.mate = list[(i + 1) % n];
    p._drones = list;
    world.fx.ring(p.x, p.y, 20, 160, F.laser, 0.4, 6);
    world.fx.ring(p.x, p.y, 10, 110, F.main, 0.3, 4);
    world.particles.burst('spark', p.x, p.y - p.height * 0.6, 14, { colors: [F.laser, F.main, '#ffffff'], r: 30, speed: 1.2 });
    world.fx.light(p.x, p.y - 60, 280, F.laser, 0.35, 0.9);
    sfx(world, 'blessing', p.x, { pitch: 1.6, vol: 0.5 }); sfx(world, 'laser', p.x, { pitch: 1.2, vol: 0.35 });
  } },
};
