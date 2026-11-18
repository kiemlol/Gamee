// YUAN SHAO (C033, class bomber, code BM; MyTeam Warlords 2026-10-26). Art = c033_yuanshao #1 (assets/src/c033_yuanshao/install_yx_hero.py).
// User kit: "สกิลโยนระเบิด หมู่ลงพื้น เป็นระเบิดควันพุ่งออกมาทำให้ศัตรูตาบอด เลเวล3 อัลติบัฟเพิ่มเลือด 1% ทุกๆ 2 วิ นาน 12 วิ เพิ่มค่า ตีสวนกลับ +50
// blcok +20 ป้องกันกายภาพและเวท 10% ... มีสัตว์เลี้ยงเป็นนกตัวสี ดำ คอยช่วยโจมตีระยะไกล".
//   basic            bomber_basic (Bomb Toss), his own basic stats
//   yuanshao_skill   Smoke Bomb Volley  `bombs` smoke bombs lobbed one after another at points around the aim (<= reach, spread):
//                                       each burst = dmg to every foe within r + BLIND raised to level `blindLv` (3); the smoke cloud
//                                       stays `smokeT` s and keeps every foe inside blinded (refresh every 0.5 s)
//   yuanshao_ult     Lord's Guard       for `dur` (12) s: heals `healPct` (1%) max HP every `tick` (2) s, Counter +`counter` (50),
//                                       Block +`block` (20) (mtw_hit.js _yshCounter / _yshBlock; the counter works for him although he
//                                       fights at range), DEF and M.DEF +`def` (10%) (combat.js _yshDef)
//   pet              Shadowwing (blackcrow)  a little black crow (pets/yshao_crow_0..4 = idle, flap A, flap B, shoot, knocked out) flies at
//                                       his shoulder and every `rate` s shoots a glowing dark feather at the nearest foe within `range`
//                                       (dmg, a proc hit like the other pets). It never takes hits. The kit passive (memory: pet = kit passive)
// Looks (stats.skill.style / stats.ult.style, 5 each): a Jade   b Violet Night   c Imperial Gold   d Crimson   e Ink Storm
import { Entity, spawnEffect } from './entity.js';
import { dealDamage, targetsFor, heal } from './combat.js';
import { glow, rgba, drawSprite, starPath } from '../core/render.js';
import { COMPANION_KINDS } from './companion.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNear, foesNearA, drawBomb } from './abilities_bomber_job.js';
import { blindTo } from './abilities_gongsunxi.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
// smoke = the cloud colour, c = glow, c2 = sparks / rim
const LOOK = {
  a: { smoke: '#3a5a4a', c: '#2ad88a', c2: '#ffd25a' },
  b: { smoke: '#3a2a5a', c: '#a05aff', c2: '#e0c8ff' },
  c: { smoke: '#5a5040', c: '#ffc23a', c2: '#fff08a' },
  d: { smoke: '#5a2a2a', c: '#ff4a3a', c2: '#ffb08a' },
  e: { smoke: '#14161e', c: '#3ab8ff', c2: '#c8f4ff' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// ================================================================================================== skill: Smoke Bomb Volley
/** A billowing smoke cloud (u = 0..1 of its life): puffs that swell, a glowing core, sparks. */
function drawSmoke(ctx, x, y, R, L, u, T, seed) {
  const k = Math.min(1, u * 8) * Math.min(1, (1 - u) * 4), grow = 0.55 + 0.45 * Math.min(1, u * 5);
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const a = seed + i * TAU / 9 + T * 0.3, d = R * 0.45 * grow * (0.6 + 0.4 * ((i * 7) % 5) / 4), px = x + Math.cos(a) * d, py = y - 18 + Math.sin(a) * d * 0.5 - u * 20;
    const r = R * 0.62 * grow * (0.8 + 0.2 * Math.sin(T * 2 + i));
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, rgba(L.smoke, 0.9 * k)); g.addColorStop(0.7, rgba(L.smoke, 0.6 * k)); g.addColorStop(1, rgba(L.smoke, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y - 24, R * 1.1 * grow, L.c, 0.45 * k);
  for (let i = 0; i < 6; i++) { const a = seed * 3 + i * 1.7 + T * 1.5, d = R * 0.6 * ((i * 0.37 + T * 0.4) % 1); glow(ctx, x + Math.cos(a) * d, y - 20 + Math.sin(a) * d * 0.5, 8, L.c2, 0.95 * k); }
  ctx.restore();
}
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * b.reach * 0.7, ay = aim && aim.y != null ? aim.y : p.y;
  { const d = Math.hypot(ax - p.x, ay - p.y); if (d > b.reach) { ax = p.x + (ax - p.x) * b.reach / d; ay = p.y + (ay - p.y) * b.reach / d; } }
  if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
  p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 3; p.poseT = 0.45;
  floatLabel(world, p, 'SMOKE BOMB VOLLEY', L.c2); shout(p, 'smoke', 0.7, 1.4);
  const run = { bombs: b.bombs, landed: 0, hits: 0, blinded: new Set() };
  const smokeBomb = (ctx, x, y, r, t) => { drawBomb(ctx, x, y, r, t); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 2.6, L.c, 0.5); ctx.restore(); };
  for (let i = 0; i < b.bombs; i++) {
    const q = i === 0 ? 0 : rng.next() * TAU, d = i === 0 ? 0 : (0.4 + 0.6 * Math.sqrt(rng.next())) * b.spread, tx = ax + Math.cos(q) * d, ty = ay + Math.sin(q) * d * 0.7;
    spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
      if (gone(p)) return;
      sfx(w, 'slash', p.x, { vol: 0.3, pitch: 1.3 });
      lob(w, p, tx, ty, b.flight, (w2) => {
        run.landed++;
        for (const f of foesNearA(w2, p, tx, ty, b.r)) {   // AREA bomb blast: also hits + reveals vanish-hidden heroes
          dealDamage(w2, f, b.dmg, { source: p, kind: 'phys', isSkill: true, aoe: true, color: L.c, flash: 0.05 });
          blindTo(f, p, b.blindLv); run.hits++; run.blinded.add(f);
        }
        w2.particles.burst('smoke', tx, ty - 20, 14, { r: b.r * 0.5 }); w2.particles.burst('spark', tx, ty - 20, 10, { colors: [WHITE, L.c2, L.c], speed: 1.2 });
        w2.fx.ring(tx, ty, 10, b.r, L.c, 0.3, 5); w2.shake(3, 0.1); sfx(w2, 'explosion', tx, { pitch: 1.6, vol: 0.35 });
        const seed = rng.next() * TAU;
        spawnEffect(w2, { x: tx, y: ty, life: b.smokeT, topLayer: true, data: { tick: 0 }, update(e2, w3, dt) {   // the cloud keeps them blind
          e2.data.tick += dt; if (e2.data.tick < 0.5) return; e2.data.tick = 0;
          if (!gone(p)) for (const f of foesNear(w3, p, tx, ty, b.r)) { blindTo(f, p, b.blindLv); run.blinded.add(f); }
        }, top(e2, ctx, w3) { drawSmoke(ctx, tx, ty, b.r, L, e2.t / b.smokeT, (w3 && w3.time) || e2.t, seed); } });
      }, 11, smokeBomb);
    } });
  }
  return run;
}

// ================================================================================================== ult: Lord's Guard
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  p._yshUntil = world.time + b.dur; p._yshCounter = b.counter; p._yshBlock = b.block; p._yshDef = b.def;
  floatLabel(world, p, "LORD'S GUARD", L.c2); shout(p, 'guard', 1, 1.6, true);
  p.poseF = 0; p.poseT = 0.3;
  world.fx.ring(p.x, p.y, 10, 150, L.c, 0.4, 8); world.fx.light(p.x, p.y - 50, 320, L.c, 0.5, 0.8);
  world.particles.burst('spark', p.x, p.y - 60, 18, { colors: [WHITE, L.c2, L.c], speed: 1.5 });
  sfx(world, 'blessing', p.x, { vol: 0.5, pitch: 0.9 }); sfx(world, 'holy', p.x, { vol: 0.35, pitch: 1.2 });
  const run = { healed: 0, ticks: 0 };
  if (p._yshFx && !p._yshFx.dead) p._yshFx.t = p._yshFx.life;
  p._yshFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { tick: 0 }, update(e, w, dt) {
    if (gone(p) || p._yshFx !== e) { e.t = e.life; return; }
    e.x = p.x; e.y = p.y; e.data.tick += dt;
    if (e.data.tick >= b.tick) {
      e.data.tick -= b.tick; run.ticks++;
      const got = heal(w, p, p.maxHp * b.healPct, p); run.healed += got || 0;
      w.particles.burst('heal', p.x, p.y - 60, 5, { colors: [WHITE, L.c] });
    }
  }, ground(e, ctx, w) {   // the noble seal under him
    if (p._yshFx !== e) return;
    const k = Math.min(1, e.t * 4, (e.life - e.t) * 3), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 90); g.addColorStop(0, rgba(L.c2, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 90, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 72, 0, TAU); ctx.stroke();
    ctx.rotate(T * 0.6); ctx.fillStyle = rgba(L.c, 0.45 * k); starPath(ctx, 0, 0, 52, 0.55, 8, 0); ctx.fill();
    ctx.restore();
  }, top(e, ctx, w) {   // a glowing dome shield with a lion crest + rising heal motes
    if (p._yshFx !== e) return;
    const k = Math.min(1, e.t * 4, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = p.height || 100, cx = p.x, cy = p.y - h * 0.5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    const R = h * 0.78, pu = 0.85 + 0.15 * Math.sin(T * 4);
    const g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R);
    g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.85, rgba(L.c, 0.16 * k * pu)); g.addColorStop(1, rgba(L.c2, 0.4 * k * pu));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 1.05, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.55 * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(cx, cy, R, R * 1.05, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 6; i++) {   // hexagon glints running over the dome
      const a = T * 0.8 + i * TAU / 6, x = cx + Math.cos(a) * R * 0.92, y = cy + Math.sin(a) * R * 0.95;
      glow(ctx, x, y, 10, L.c2, 0.7 * k);
    }
    const sy = cy - R - 14 + Math.sin(T * 3) * 3;   // the crest over his head
    glow(ctx, cx, sy, 24, L.c, 0.7 * k); ctx.fillStyle = rgba(L.c2, 0.95 * k); starPath(ctx, cx, sy, 13, 0.45, 5, T); ctx.fill();
    for (let i = 0; i < 5; i++) { const u = (T * 0.6 + i * 0.2) % 1, x = cx + Math.sin(i * 2.1 + T) * h * 0.35; ctx.fillStyle = rgba(WHITE, 0.8 * k * Math.sin(u * Math.PI)); ctx.fillRect(x - 1.5, p.y - 10 - u * h * 1.1 - 5, 3, 10); ctx.fillRect(x - 5, p.y - 10 - u * h * 1.1 - 1.5, 10, 3); }
    ctx.restore();
  }, lights(e, Lg) { Lg.add(p.x, p.y - 50, 240, { color: L.c, intensity: 0.55, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== pet: Shadowwing, the black crow
class BlackCrowCompanion extends Entity {
  constructor(owner, def) {
    super({ kind: 'effect', x: owner.x - 40, y: owner.y, r: 4 });
    this.owner = owner; this.def = def;
    this.solid = false; this.untargetable = true; this.ignoreCount = true; this.isCompanion = true; this.companionId = 'blackcrow';
    this.topLayer = true; this.t = Math.random() * 3; this.cd = 1; this.shootT = 0; this.facing = 1; this.leaving = 0; this.shots = 0;
  }
  update(dt, world) {
    const o = this.owner, d = this.def;
    this.t += dt; this.shootT = Math.max(0, this.shootT - dt);
    if (this.leaving > 0 || !o || o.out || (o.dead && !o.downed)) { this.leaving += dt; if (this.leaving > 0.8) this.dead = true; return; }
    const tx = o.x - (o.facing || 1) * 46, ty = o.y + 2, k = Math.min(1, dt * 6);   // hover behind his shoulder
    this.x += (tx - this.x) * k; this.y += (ty - this.y) * k;
    if (o.downed) return;
    this.cd -= dt;
    let best = null, bd = d.range;
    for (const f of targetsFor(world, o.team || 'player')) { if (!live(f)) continue; const dd = Math.hypot(f.x - this.x, f.y - this.y); if (dd < bd) { bd = dd; best = f; } }
    this.facing = best ? (best.x >= this.x ? 1 : -1) : (o.facing || 1);
    if (!best || this.cd > 0) return;
    this.cd = d.rate; this.shootT = 0.25; this.shots++;
    const f = best, x0 = this.x + this.facing * 20, y0 = this.y - this.lift(), fly = Math.max(0.12, bd / d.speed), tr = [];
    spawnEffect(world, { x: x0, y: y0, life: fly, topLayer: true, data: { x: x0, y: y0 }, update(e) {
      const u = Math.min(1, e.t / fly), hx = f.x, hy = f.y - (f.height || 80) * 0.55;
      e.data.x = x0 + (hx - x0) * u; e.data.y = y0 + (hy - y0) * u - Math.sin(u * Math.PI) * 30; tr.push([e.data.x, e.data.y]); if (tr.length > 7) tr.shift();
    }, top(e, ctx) {   // a dark feather with a violet glow trail
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      tr.forEach(([x, y], j) => glow(ctx, x, y, 6 + 10 * j / tr.length, '#8a5aff', 0.4 * (j + 1) / tr.length));
      glow(ctx, e.data.x, e.data.y, 20, '#8a5aff', 0.7); ctx.restore();
      ctx.fillStyle = '#14101c'; ctx.beginPath(); ctx.ellipse(e.data.x, e.data.y, 9, 3.5, 0.3 * this.facing, 0, TAU); ctx.fill();
    }, end(e, w) {
      if (!live(f) || gone(o)) return;
      dealDamage(w, f, d.dmg, { source: o, kind: 'phys', proc: true, pet: true, color: '#c8a8ff' });
      w.particles.burst('spark', f.x, f.y - (f.height || 80) * 0.55, 8, { colors: ['#ffffff', '#8a5aff'], speed: 1.1 });
    } });
  }
  lift() { return (this.owner && this.owner.height || 100) * 0.72 + Math.sin(this.t * 4) * 6; }
  render(ctx) {
    const alpha = this.leaving > 0 ? Math.max(0, 1 - this.leaving / 0.8) : 1;
    const o = this.owner, fr = o && o.downed ? 4 : this.shootT > 0 ? 3 : 1 + (Math.floor(this.t * 8) % 2);
    const y = o && o.downed ? this.y : this.y - this.lift();
    glow(ctx, this.x, y - 20, 30, '#8a5aff', 0.2 * alpha);
    drawSprite(ctx, `pets/yshao_crow_${fr}`, this.x, y, { h: this.def.h || 46, flip: this.facing < 0, alpha });
  }
}
COMPANION_KINDS.blackcrow = (owner, def) => new BlackCrowCompanion(owner, def);
/** Shadowwing of this Yuan Shao in the room, or null. */
export function crowOf(world, p) {
  for (const e of world.effects || []) if (e.isCompanion && e.companionId === 'blackcrow' && e.owner === p && !e.dead && !(e.leaving > 0)) return e;
  return null;
}

export const ABILITIES_YUANSHAO = {
  yuanshao_skill: { cast: skill },
  yuanshao_ult: { cast: ult },
};
