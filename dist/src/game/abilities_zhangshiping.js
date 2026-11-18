// ZHANG SHIPING เตียวสิเพง (C097, class swordman = SW, ONE huge engraved iron WAR HAMMER; MyTeam Warlords 2026-10-31). Art = design
// c097_zhangshiping #3 (assets/src/c097_zhangshiping/install_zsp_hero.py) + costumes runestone / goldhorse / caravan / goldcoin.
// User kit: skill = LEAP down onto the target, then SPIN the hammer for 3 s hitting the foes around him, STUN 2 s; ult = a GROUP BUFF:
// allies get LUCKY +100 for 5 s, shown as beautiful glowing 4-PETAL FLOWERS; 3 skill looks + 3 ult looks that are different DESIGNS
// (stats.skill.style / stats.ult.style chosen apart).
//   basic               swordman_basic (Hammer Swing), his own basic stats
//   PET passive         shiba_jinbao  (user 2026-10-31: "เปลี่ยนติดตัว โชคลาภพ่อค้า เป็นสัตว์เลี้ยง ชิบะ ช่วยโจมตี ให้พลังป้องกันกายภาพ"; replaced
//                                     Merchant's Fortune +20 LUCKY) JINBAO กิมป้อ, his loyal shiba (COMPANION_KINDS.zspshiba, PupCompanion /
//                                     Kuri rules, art pets/zsp_shiba_0..4 = the Kuri shiba art): follows him, BITES foes near him every `rate` s
//                                     for dmg + perStr x his STR (pet formula: physical, minus armour), takes `share` (15%) of his damage,
//                                     every barkCd s BARKS at the nearest foe within barkR: a barkStun s stun. While Jinbao is awake (not
//                                     knocked out) Zhang Shiping has ARMOR +`armor` (20) vs PHYSICAL hits only (combat.js, owner._zspDog).
//   zhangshiping_skill  Hammer Burst  he LEAPS (`leap` s, `height` px arc, untouchable in the air) onto the foe nearest the aim (<= `reach`;
//                                     no foe -> the aim point), landing beside it, clamped inside the arena + out of obstacles (arena.js
//                                     clampPoint, the Lady Wu leap). Landing: `landDmg` phys to every foe within `landR`. Then he SPINS the
//                                     hammer for `spin` (3) s (p.whirl: he can WALK at `moveMul` speed, no basic attacks / dash): every
//                                     `tick` (0.5) s every foe within `r` takes `dmg` phys. Every foe hit (landing or spin) is STUNNED
//                                     `stun` (2) s ONCE per cast (combat.js applyStatus: boss / elite ccResist shortens it; no stun-lock).
//   zhangshiping_ult    Fortune's Favour  EVERY ally on the map (dcAllies, the Diao Chan Hundred-Flower Blessing rule: same team, heroes +
//                                     summoned allies, himself too) gets +`luk` (100) LUCKY for `dur` (5) s (own fields _zspLuk /
//                                     _zspLuckUntil, read in combat.js + mtw_hit.js next to the thief's _luckLuk, so it stacks with a Lucky
//                                     Streak instead of overwriting it). Glowing 4-PETAL FLOWERS bloom over every buffed ally for the 5 s.
// Skill looks (stats.skill.style, ZSP_LOOK): a Iron Gold (gold shockwave + coin glints)  b Thunder Steel (blue-white lightning arcs)
// c Ember Forge (molten orange cracks + embers).
// Ult designs (stats.ult.style, ZSP_ULT, picked on their own): a Golden Fortune Blossom (a crown of gold 4-petal blossoms over each ally +
// spinning gold coins)  b Jade Clover Wind (jade 4-leaf clovers spiralling up round each ally on a green wind ribbon)  c Lucky Horse Lanterns
// (red-gold 4-petal lantern blossoms floating over each ally, a gold horseshoe charm + tassel hanging under each).
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { clampPoint } from './arena.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { hyyTarget } from './abilities_hyy.js';
import { dcAllies } from './abilities_diaochan.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', IRON = '#5a6068', IRON_D = '#16181c';
export const ZSP_LOOK = {
  a: { name: 'Iron Gold', fx: 'gold', c: '#ffc23a', c2: '#fff2b8', solid: '#9a6400', d: '#2e1c00' },
  b: { name: 'Thunder Steel', fx: 'thunder', c: '#6ad4ff', c2: '#f0fbff', solid: '#14589a', d: '#061a34' },
  c: { name: 'Ember Forge', fx: 'ember', c: '#ff6a1a', c2: '#ffd890', solid: '#a02a06', d: '#300800' },
};
/** The 3 ULT designs (stats.ult.style): same mechanics, different drawings. */
export const ZSP_ULT = {
  a: { name: 'Golden Fortune Blossom', design: 'fortune', c: '#ffcc3a', c2: '#fff6c8', c3: '#ff9a3a', solid: '#9a6000', d: '#2e1a00' },
  b: { name: 'Jade Clover Wind', design: 'clover', c: '#3ee08a', c2: '#eafff0', c3: '#ffe27a', solid: '#0e7a40', d: '#032a14' },
  c: { name: 'Lucky Horse Lanterns', design: 'lantern', c: '#ff4a3a', c2: '#ffe8b0', c3: '#ffc23a', solid: '#9a1408', d: '#300400' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const H = (p) => (p.height || 100) * (p.scaleK || 1);
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
const foesNear = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((t) => liveA(t) &&   // area only (landing + spin)
  Math.hypot(t.x - x, (t.y - y) / 0.75) <= r + (t.r || 20) * 0.5);

/** Is the ult's Lucky buff on unit u now? */
export const zspLuckOn = (u, w) => !!(u && w && u._zspLuckUntil > w.time);

// ---------------------------------------------------------------------------------------------------- Jinbao the shiba (PET passive)
/** His STR (hero-page sheet). */
const strOf = (p) => (p && p.cs && ((p.cs.sheet && p.cs.sheet.STR) || p.cs.str)) || 0;
/** Jinbao's bite before the pet formula: dmg + perStr x STR. */
export const shibaBiteDmg = (o, d) => (d.dmg || 10) + (d.perStr || 0) * strOf(o);
/** ARMOR bonus Jinbao gives his owner u right now (0 while knocked out / gone). Read by combat.js (physical hits only). */
export function zspDogArmor(u) {
  const g = u && u._zspDog;
  return g && g.owner === u && !g.dead && !(g.leaving > 0) && g.state !== 'ko' ? g.def.armor || 0 : 0;
}
class ShibaCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'zsp_shiba'; this.companionId = 'zspshiba'; this.yipText = 'WOOF!'; this.yipCd = 3;
    owner._zspDog = this;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.barkCd; d.yipR = d.barkR; d.yipStun = d.barkStun;   // PupCompanion's yip = Jinbao's bark
    super.update(dt, world);
    if (this.owner && this.owner._zspDog !== this && !this.dead && !(this.leaving > 0)) this.owner._zspDog = this;
  }
  bite(world, t) {
    const d = this.def, base = d.dmg;
    d.dmg = shibaBiteDmg(this.owner, d);
    try { super.bite(world, t); } finally { d.dmg = base; }
  }
}
COMPANION_KINDS.zspshiba = (owner, def) => new ShibaCompanion(owner, def);
/** Jinbao of this Zhang Shiping in the room, or null. */
export function shibaOf(world, p) {
  for (const e of world.effects || []) if (e.isCompanion && e.companionId === 'zspshiba' && e.owner === p && !e.dead && !(e.leaving > 0)) return e;
  return null;
}
/** Make sure Jinbao is there (rooms without the companion watcher, e.g. Training Arena / Bot Battle). */
function ensureShiba(world, p) {
  if (!p || !p.hero || !p.hero.companion || p.hero.companion.type !== 'zspshiba' || shibaOf(world, p) || (world.effects || []).some((e) => e.isCompanion && e.owner === p && !e.dead && !(e.leaving > 0))) return;
  world.add(new ShibaCompanion(p, p.hero.companion));
}

// ---------------------------------------------------------------------------------------------------- drawing helpers
/** The iron hammer head (rounded block with gold bands) at (x, y), turned by a, size s, alpha k; glow colour L.c behind it. */
function hammerHead(ctx, x, y, a, s, L, k) {
  if (k <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 46 * s, L.c, 0.7 * k);
  ctx.globalCompositeOperation = 'source-over';
  const blk = (w, h) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, 4 * s); else ctx.rect(-w / 2, -h / 2, w, h); };
  ctx.fillStyle = rgba(IRON_D, k); blk(30 * s, 44 * s); ctx.fill();
  ctx.fillStyle = rgba(IRON, k); blk(24 * s, 38 * s); ctx.fill();
  ctx.fillStyle = rgba(L.solid, k); ctx.fillRect(-12 * s, -16 * s, 24 * s, 5 * s); ctx.fillRect(-12 * s, 11 * s, 24 * s, 5 * s);
  ctx.fillStyle = rgba(L.c, k); ctx.fillRect(-12 * s, -15 * s, 24 * s, 2.5 * s); ctx.fillRect(-12 * s, 12 * s, 24 * s, 2.5 * s);
  ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 1.6 * s; blk(24 * s, 38 * s); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 12 * s, WHITE, 0.6 * k);
  ctx.restore();
}

/** A 4-PETAL flower at (x, y), radius r, turned rot; shape 'round' (gold blossom) / 'heart' (clover leaf) / 'point' (lantern blossom).
 *  Order: soft halo (lighter) -> DARK outline -> SOLID body -> colour body -> white highlight -> glowing heart. bloom 0..1 opens it. */
export function flower4(ctx, x, y, r, rot, U, a, bloom = 1, shape = 'round', sy = 1) {
  if (r < 1 || a <= 0.01 || bloom <= 0.01) return;
  const R = r * (0.3 + 0.7 * bloom);
  ctx.save(); ctx.translate(x, y); ctx.scale(1, sy); ctx.rotate(rot);
  const petal = (q, sc) => {
    ctx.save(); ctx.rotate(q); ctx.scale(sc, sc); ctx.beginPath();
    if (shape === 'heart') { ctx.moveTo(0, 0); ctx.bezierCurveTo(R * 0.15, -R * 0.55, R * 0.95, -R * 0.55, R * 0.82, R * 0.02); ctx.bezierCurveTo(R * 0.95, R * 0.55, R * 0.15, R * 0.55, 0, 0); }
    else if (shape === 'point') { ctx.moveTo(0, 0); ctx.quadraticCurveTo(R * 0.55, -R * 0.5, R * 1.05, 0); ctx.quadraticCurveTo(R * 0.55, R * 0.5, 0, 0); }
    else { ctx.moveTo(0, 0); ctx.bezierCurveTo(R * 0.2, -R * 0.62, R * 1.05, -R * 0.5, R * 0.95, 0); ctx.bezierCurveTo(R * 1.05, R * 0.5, R * 0.2, R * 0.62, 0, 0); }
    ctx.closePath(); ctx.restore();
  };
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, R * 1.9, U.c, 0.55 * a);
  ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round';
  for (let i = 0; i < 4; i++) { petal(i * TAU / 4, 1); ctx.strokeStyle = rgba(U.d, 0.9 * a); ctx.lineWidth = Math.max(2, R * 0.16); ctx.stroke(); }
  for (let i = 0; i < 4; i++) { petal(i * TAU / 4, 1); ctx.fillStyle = rgba(U.solid, a); ctx.fill(); }
  for (let i = 0; i < 4; i++) { petal(i * TAU / 4, 0.78); ctx.fillStyle = rgba(U.c, a); ctx.fill(); }
  if (shape === 'point') for (let i = 0; i < 4; i++) { petal(i * TAU / 4, 1); ctx.strokeStyle = rgba(U.c3, 0.95 * a); ctx.lineWidth = Math.max(1, R * 0.07); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) { petal(i * TAU / 4, 0.42); ctx.fillStyle = rgba(WHITE, 0.45 * a); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(U.d, a); ctx.beginPath(); ctx.arc(0, 0, R * 0.24, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(shape === 'heart' ? U.c2 : U.c3, a); ctx.beginPath(); ctx.arc(0, 0, R * 0.17, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, R * 0.55, WHITE, 0.85 * a);
  ctx.restore();
}

/** A gold coin seen spinning (width by cos), solid dark rim, square hole. */
function coin(ctx, x, y, r, spin, U, a) {
  if (a <= 0.01) return;
  const w = Math.max(0.15, Math.abs(Math.cos(spin)));
  ctx.save(); ctx.translate(x, y); ctx.scale(w, 1);
  ctx.fillStyle = rgba(U.d, a); ctx.beginPath(); ctx.arc(0, 0, r + 1.8, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(U.c, a); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(U.d, a); ctx.fillRect(-r * 0.3, -r * 0.3, r * 0.6, r * 0.6);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, -r * 0.3, -r * 0.3, r * 1.2, U.c2, 0.6 * a);
  ctx.restore();
}

/** A gold horseshoe charm with a red tassel (the Lucky Horse lantern). */
function horseshoe(ctx, x, y, s, U, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
  const arc = () => { ctx.beginPath(); ctx.arc(0, 0, 7 * s, Math.PI * 0.15, Math.PI * 0.85, true); };
  ctx.strokeStyle = rgba(U.d, a); ctx.lineWidth = 6 * s; arc(); ctx.stroke();
  ctx.strokeStyle = rgba(U.c3, a); ctx.lineWidth = 3.4 * s; arc(); ctx.stroke();
  ctx.fillStyle = rgba(U.solid, a); ctx.beginPath(); ctx.moveTo(-3 * s, 8 * s); ctx.lineTo(3 * s, 8 * s); ctx.lineTo(0, 20 * s); ctx.closePath(); ctx.fill();   // tassel
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -2 * s, 12 * s, U.c3, 0.6 * a);
  ctx.restore();
}

/** A jagged lightning bolt from (x0, y0) to (x1, y1) (seeded so it holds a few frames). */
function bolt(ctx, x0, y0, x1, y1, L, a, seed) {
  const pts = [[x0, y0]], n = 6;
  for (let i = 1; i < n; i++) { const f = i / n, j = Math.sin(seed * 12.9 + i * 78.2) * 14; pts.push([x0 + (x1 - x0) * f + j, y0 + (y1 - y0) * f + Math.cos(seed * 4.1 + i * 3.7) * 10]); }
  pts.push([x1, y1]);
  const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(L.d, 0.8 * a); ctx.lineWidth = 6; path(); ctx.stroke();
  ctx.strokeStyle = rgba(L.c, a); ctx.lineWidth = 3; path(); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.9 * a); ctx.lineWidth = 1.2; path(); ctx.stroke();
  ctx.restore();
}

// ================================================================================================== skill: Hammer Burst
function arcAt(x0, y0, tx, ty, u, hgt) { return [x0 + (tx - x0) * u, y0 + (ty - y0) * u, Math.sin(Math.PI * Math.pow(Math.max(0, Math.min(1, u)), 0.7)) * hgt]; }

/** Where the leap lands for this aim: beside the foe nearest the aim (<= reach), else the aim point (<= reach); inside the map. */
export function zspLanding(world, p, aim) {
  const b = S(p).skill;
  const t = hyyTarget(world, p, aim, b.reach + 40);
  let tx, ty;
  if (t) {   // land just in front of the foe (on his side), so the hammer comes down on it
    const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy) || 1, off = Math.min(d, (t.r || 22) + 24);
    tx = t.x - dx / d * off; ty = t.y - dy / d * off;
  } else {
    tx = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 260; ty = aim && aim.y != null ? aim.y : p.y;
  }
  const dx = tx - p.x, dy = ty - p.y, dl = Math.hypot(dx, dy);
  if (dl > b.reach) { tx = p.x + dx / dl * b.reach; ty = p.y + dy / dl * b.reach; }
  if (world.arena && world.arena.bounds) { const c = clampPoint(world.arena, tx, ty, 44); tx = c.x; ty = c.y; }
  return { x: tx, y: ty, target: t };
}

function skill(world, p, aim) {
  const b = S(p).skill, L = ZSP_LOOK[b.style] || ZSP_LOOK.a, FX = L.fx;
  const land = zspLanding(world, p, aim), tx = land.x, ty = land.y, x0 = p.x, y0 = p.y;
  if (land.target) p.facing = land.target.x >= tx ? 1 : -1; else if (Math.abs(tx - x0) > 8) p.facing = tx > x0 ? 1 : -1;
  p.casting = Math.max(p.casting || 0, b.leap + 0.05); p.poseF = 2; p.poseT = b.leap;
  p.hopDur = p.hopT = b.leap; p.hopH = b.height; p.invuln = Math.max(p.invuln || 0, b.leap + 0.05);
  floatLabel(world, p, 'HAMMER BURST!', L.c2); shout(p, 'burst', 0.9, 1.4, true);
  sfx(world, 'dash', p.x, { pitch: 0.7, vol: 0.6 }); sfx(world, 'whoosh', p.x, { pitch: 0.7, vol: 0.5 });
  const end = b.leap + b.spin + 0.35;
  const run = { target: land.target, x: tx, y: ty, from: { x: x0, y: y0 }, landed: false, spinning: false, ticks: 0, hits: 0, landHits: 0,
    hitFoes: new Set(), stunned: new Set(), stunOf: new Map(), spinEndAt: -1 };
  const hitOne = (w, t, dmg, kb) => {
    const dd = dealDamage(w, t, dmg, { source: p, kind: 'phys', isSkill: true, color: L.c, flash: 0.06, knockback: kb, aoe: true });   // landing / spin = area hits
    if (dd > 0) { run.hits++; run.hitFoes.add(t); }
    if (liveA(t) && !run.stunned.has(t)) {   // ONE stun per foe per cast (boss / elite ccResist shortens it)
      run.stunned.add(t); applyStatus(t, { stun: b.stun, source: p }); run.stunOf.set(t, t.status ? t.status.stun : 0);
    }
    w.particles.burst('spark', t.x, hy(t), 6, { colors: [WHITE, L.c2, L.c], speed: 1.6 });
  };
  const e0 = spawnEffect(world, { x: tx, y: ty, life: end, topLayer: true, data: run, update(e, w, dt) {
    if (!run.landed) {
      if (gone(p)) { e.t = e.life; return; }
      const u = Math.min(1, e.t / b.leap); p.x = x0 + (tx - x0) * u; p.y = y0 + (ty - y0) * u; p.invuln = Math.max(p.invuln || 0, 0.06);
      p.hopDur = b.leap; p.hopH = b.height; p.hopT = Math.max(0.001, b.leap - e.t);
      if (Math.random() < 0.6) w.particles.burst('spark', p.x, p.y - H(p) * 0.5 - Math.sin(Math.PI * Math.pow(u, 0.7)) * b.height, 2, { colors: [WHITE, L.c2, L.c], speed: 0.8 });
      if (u < 1) return;
      // ---- LANDING: the hammer smashes down
      run.landed = true; run.spinning = true; run.landAt = e.t; p.x = tx; p.y = ty; p.hopT = 0; p.casting = 0;
      p.whirl = Math.max(p.whirl || 0, b.spin); run.spinEndAt = e.t + b.spin;
      w.fx.ring(tx, ty, 10, b.landR, L.c, 0.4, 12); w.fx.ring(tx, ty, 10, b.landR * 0.6, L.c2, 0.3, 6);
      w.particles.burst('dust', tx, ty, 28, { r: b.landR * 0.5 }); w.particles.burst('spark', tx, ty - 20, 26, { colors: [WHITE, L.c2, L.c], speed: 2.4 });
      w.shake && w.shake(10, 0.25); w.hitstop && w.hitstop(0.05);
      sfx(w, 'hit_heavy', tx, { vol: 0.85, pitch: 0.6 }); sfx(w, 'explosion', tx, { vol: 0.45, pitch: 1.2 });
      for (const t of foesNear(w, p, tx, ty, b.landR)) { run.landHits++; hitOne(w, t, b.landDmg, 30); }
      e.data.next = b.tick;
      return;
    }
    if (!run.spinning) return;
    if (gone(p) || e.t >= run.spinEndAt) { run.spinning = false; if (!gone(p)) { w.fx.ring(p.x, p.y, 10, b.r, L.c2, 0.3, 8); } return; }
    e.x = p.x; e.y = p.y;
    p.whirl = Math.max(p.whirl || 0, 0.05);   // keep spinning even if something reset it (a stun keeps the hammer going)
    const st = e.t - run.landAt;
    while (run.ticks < Math.round(b.spin / b.tick) && st >= (run.ticks + 1) * b.tick - 1e-6) {
      run.ticks++;
      for (const t of foesNear(w, p, p.x, p.y, b.r)) hitOne(w, t, b.dmg, 14);
      sfx(w, 'slash', p.x, { pitch: 0.7 + (run.ticks % 3) * 0.1, vol: 0.35 });
      if (FX === 'thunder') sfx(w, 'thunder', p.x, { pitch: 2.2, vol: 0.18, duck: false });
    }
  }, ground(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (!run.landed) {   // landing marker while he flies
      const u = Math.min(1, e.t / b.leap), R = b.landR * (0.8 - 0.25 * u);
      ctx.save(); ctx.translate(tx, ty); ctx.scale(1, SQ);
      ctx.strokeStyle = rgba(L.d, 0.8); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(L.c, 0.95); ctx.lineWidth = 3.5; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -T * 60; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore(); return;
    }
    const lt = e.t - run.landAt;
    // the crater where he landed (fades over the spin): radial cracks, solid under the glow
    const ck = Math.max(0, 1 - lt / (b.spin + 0.3));
    if (ck > 0) {
      ctx.save(); ctx.translate(tx, ty); ctx.scale(1, SQ); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.fillStyle = rgba(L.d, 0.35 * ck); ctx.beginPath(); ctx.arc(0, 0, b.landR * 0.45, 0, TAU); ctx.fill();
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9 + 0.3, crack = () => { ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); for (let j = 1; j <= 3; j++) { const r = j * b.landR * 0.27, aa = a + Math.sin(i * 7 + j * 3) * 0.18; ctx.lineTo(Math.cos(aa) * r, Math.sin(aa) * r); } };
        ctx.strokeStyle = rgba(L.d, 0.9 * ck); ctx.lineWidth = 7; crack(); ctx.stroke();
        ctx.strokeStyle = rgba(FX === 'ember' ? L.c : L.solid, ck); ctx.lineWidth = 3.5; crack(); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.8 * ck); ctx.lineWidth = 1.4; crack(); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    }
    if (!run.spinning) return;
    const k = Math.min(1, lt * 6, (run.spinEndAt - e.t) * 5), X = e.x, Y = e.y, R = b.r;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.fillStyle = rgba(L.d, 0.22 * k); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.rotate(T * 9); ctx.lineCap = 'round';   // 3 sweeping wind arcs of the hammer on the ground
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = rgba(L.solid, 0.85 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, R * (0.55 + i * 0.13), i * TAU / 3, i * TAU / 3 + 1.5); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.75 * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, R * (0.55 + i * 0.13), i * TAU / 3 + 0.5, i * TAU / 3 + 1.5); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(X, Y); ctx.scale(1, SQ);
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, R); g.addColorStop(0, rgba(L.c2, 0.25 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.restore();
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (!run.landed) {   // ---- the LEAP arc: path so far (solid under glow) + the raised hammer glowing over his head
      if (gone(p)) return;
      const u = Math.min(1, e.t / b.leap), hb = H(p) * 0.5, N = 18, pts = [];
      for (let i = 0; i <= N; i++) { const [x, y, z] = arcAt(x0, y0, tx, ty, u * i / N, b.height); pts.push([x, y - z - hb]); }
      const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = rgba(L.d, 0.6); ctx.lineWidth = 22; path(); ctx.stroke();
      ctx.strokeStyle = rgba(L.solid, 0.85); ctx.lineWidth = 12; path(); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.45); ctx.lineWidth = 32; path(); ctx.stroke();
      ctx.strokeStyle = rgba(L.c2, 0.9); ctx.lineWidth = 4; path(); ctx.stroke();
      ctx.restore();
      const [hx, hyy] = pts[N];
      hammerHead(ctx, hx + (p.facing || 1) * 10, hyy - hb * 0.9, (p.facing || 1) * (0.2 + u * 1.2), 1.15, L, 1);
      if (FX === 'thunder') bolt(ctx, hx, hyy - hb * 1.4, hx + Math.sin(T * 9) * 30, hyy - hb * 2.4, L, 0.9, Math.floor(T * 14));
      return;
    }
    const lt = e.t - run.landAt;
    if (lt < 0.45) {   // ---- LANDING impact flash + shockwave
      const f = 1 - lt / 0.45, g = lt / 0.45;
      ctx.save();
      ctx.strokeStyle = rgba(L.d, 0.7 * f); ctx.lineWidth = 12; ctx.beginPath(); ctx.ellipse(tx, ty, b.landR * (0.3 + 0.8 * g), b.landR * (0.3 + 0.8 * g) * SQ, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(L.c, 0.95 * f); ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(tx, ty, b.landR * (0.3 + 0.8 * g), b.landR * (0.3 + 0.8 * g) * SQ, 0, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, tx, ty - 30, 170 * (0.6 + g * 0.5), L.c, 0.85 * f); glow(ctx, tx, ty - 20, 55, WHITE, f);
      ctx.restore();
      for (let i = 0; i < 8; i++) {   // flying rock chips
        const a = -Math.PI + (i + 0.5) * Math.PI / 8, r = 30 + 110 * g;
        const x = tx + Math.cos(a) * r, y = ty + Math.sin(a) * r * 0.5 - Math.sin(g * Math.PI) * 50;
        ctx.save(); ctx.fillStyle = rgba(IRON_D, f); ctx.fillRect(x - 5, y - 5, 10, 10); ctx.fillStyle = rgba(FX === 'ember' ? L.c : '#8a7a68', f); ctx.fillRect(x - 3, y - 3, 6, 6); ctx.restore();
      }
    }
    if (!run.spinning || gone(p)) return;
    // ---- the SPIN: the iron hammer orbits him at chest height with a glowing motion trail
    const k = Math.min(1, lt * 6, (run.spinEndAt - e.t) * 5), X = p.x, cy = p.y - H(p) * 0.42, R = b.r * 0.8, th = T * 13;
    const P = (a) => [X + Math.cos(a) * R, cy + Math.sin(a) * R * SQ];
    ctx.save(); ctx.lineCap = 'round';
    const trail = (lw, col, al, add) => {
      ctx.globalCompositeOperation = add ? 'lighter' : 'source-over'; ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = lw;
      ctx.beginPath(); for (let j = 0; j <= 14; j++) { const [x, y] = P(th - 2.2 * j / 14); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke();
    };
    trail(20, L.d, 0.5, false); trail(11, L.solid, 0.85, false); trail(30, L.c, 0.35, true); trail(3.5, L.c2, 0.9, true);
    ctx.restore();
    const [hx, hyy] = P(th);
    ctx.save(); ctx.lineCap = 'round';   // the shaft from his hands to the head
    ctx.strokeStyle = rgba(IRON_D, k); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(X, cy); ctx.lineTo(hx, hyy); ctx.stroke();
    ctx.strokeStyle = rgba('#3a2a1a', k); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X, cy); ctx.lineTo(hx, hyy); ctx.stroke();
    ctx.restore();
    hammerHead(ctx, hx, hyy, th + Math.PI / 2, 1.35, L, k);
    // look motif round the whirl
    if (FX === 'gold') {
      for (let i = 0; i < 6; i++) { const a = th - 0.4 - i * 0.35, [x, y] = P(a); coin(ctx, x + Math.sin(i * 5 + T * 3) * 10, y - 12 - i * 3, 6, T * 9 + i, L, k * (1 - i / 7)); }
    } else if (FX === 'thunder') {
      const sd = Math.floor(T * 14);
      for (let i = 0; i < 3; i++) { const a = th - 0.6 - i * 1.6, [x, y] = P(a), [x2, y2] = P(a - 0.9); bolt(ctx, x, y, x2, y2 - 24, L, 0.9 * k, sd + i); }
      bolt(ctx, hx, hyy, X + Math.sin(sd) * 16, cy - 20, L, 0.6 * k, sd + 7);
    } else {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) { const q = (T * 0.9 + i / 12) % 1, a = th - 0.3 - i * 0.4, [x, y] = P(a); glow(ctx, x + Math.sin(i * 3 + T * 7) * 8, y - q * 70, 9 * (1 - q) + 3, i % 3 ? L.c : L.c2, Math.sin(q * Math.PI) * k); }
      ctx.restore();
    }
  }, lights(e, Lt) { Lt.add(run.landed && !gone(p) ? p.x : tx, (run.landed && !gone(p) ? p.y : ty) - 50, b.r * 1.7, { color: L.c, intensity: run.spinning ? 0.55 : 0.4, glow: 0.4 }); } });
  run.effect = e0;
  return run;
}

// ================================================================================================== ult: Fortune's Favour
/** The design's flowers over one buffed ally a at time T (k = fade, bloom = opening). */
function allyBloom(ctx, a, U, T, k, bloom, seed) {
  const h = H(a), X = a.x, top = a.y - h, D = U.design;
  if (D === 'fortune') {   // a crown of 5 gold blossoms circling over the head, a big one in the middle, gold coins spinning down
    for (let i = 0; i < 6; i++) { const q = (T * 0.45 + i / 6 + seed) % 1, x = X + Math.sin(i * 2.4 + T * 1.6) * h * 0.4, y = top + q * h * 1.0; coin(ctx, x, y, 5.5, T * 7 + i, U, k * Math.sin(q * Math.PI) * 0.95); }
    for (let i = 0; i < 5; i++) { const ang = T * 1.4 + i * TAU / 5, x = X + Math.cos(ang) * 40, y = top - 22 + Math.sin(ang) * 11; flower4(ctx, x, y, 13, T * 1.5 + i, U, k * (Math.sin(ang) > -0.2 ? 1 : 0.75), bloom, 'round'); }
    flower4(ctx, X, top - 30 + Math.sin(T * 3 + seed * 9) * 3, 22, T * 0.8, U, k, bloom, 'round');
  } else if (D === 'clover') {   // a green wind ribbon spiralling up round the body + 4-leaf clovers riding it
    const ribbon = (ph) => { ctx.beginPath(); for (let j = 0; j <= 22; j++) { const f = j / 22, ang = ph + f * 4.4, x = X + Math.cos(ang) * h * 0.42, y = a.y - 6 - f * h * 1.1 + Math.sin(ang) * 9; if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); } };
    ctx.save(); ctx.lineCap = 'round';
    for (const ph of [T * 3 + seed * 5, T * 3 + seed * 5 + Math.PI]) {
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(U.d, 0.55 * k); ctx.lineWidth = 7; ribbon(ph); ctx.stroke();
      ctx.strokeStyle = rgba(U.solid, 0.85 * k); ctx.lineWidth = 4; ribbon(ph); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(U.c2, 0.7 * k); ctx.lineWidth = 1.5; ribbon(ph); ctx.stroke();
    }
    ctx.restore();
    for (let i = 0; i < 5; i++) { const f = ((T * 0.35 + i / 5 + seed) % 1), ang = T * 3 + seed * 5 + f * 4.4 + (i % 2) * Math.PI, x = X + Math.cos(ang) * h * 0.42, y = a.y - 6 - f * h * 1.1 + Math.sin(ang) * 9;
      flower4(ctx, x, y, 10 + 3 * Math.sin(f * Math.PI), T * 2 + i, U, k * Math.min(1, Math.sin(f * Math.PI) * 2.5), bloom, 'heart'); }
    flower4(ctx, X, top - 24 + Math.sin(T * 3 + seed * 9) * 3, 20, Math.PI / 4 + Math.sin(T * 2) * 0.3, U, k, bloom, 'heart');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const q = (T * 0.7 + i / 6) % 1; glow(ctx, X + Math.sin(i * 4 + T) * h * 0.35, a.y - q * h * 1.2, 5, WHITE, 0.8 * k * Math.sin(q * Math.PI)); } ctx.restore();
  } else {   // 3 red-gold lantern blossoms floating over him on gold strings, a horseshoe charm + tassel under each
    for (let i = 0; i < 3; i++) {
      const x = X + (i - 1) * 30, y = top - 18 - (i === 1 ? 14 : 0) + Math.sin(T * 2.6 + i * 2 + seed * 7) * 4, sw = Math.sin(T * 2 + i) * 0.15;
      ctx.save(); ctx.strokeStyle = rgba(U.c3, 0.85 * k); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x + sw * 20, y + 22); ctx.stroke(); ctx.restore();
      horseshoe(ctx, x + sw * 20, y + 26, 0.85, U, k * bloom);
      flower4(ctx, x, y, i === 1 ? 20 : 15, Math.PI / 4 + sw, U, k, bloom, 'point');
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const q = (T * 0.5 + i / 5 + seed) % 1; glow(ctx, X + Math.sin(i * 3.3 + T) * h * 0.4, top - 10 + q * h * 0.9, 6, U.c3, 0.7 * k * Math.sin(q * Math.PI)); } ctx.restore();
  }
  // a soft gold-luck aura on the body
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, a.y - h * 0.5, h * 0.75, U.c, 0.22 * k); ctx.restore();
}

function ult(world, p) {
  const b = S(p).ult, U = ZSP_ULT[b.style] || ZSP_ULT.a, D = U.design, shape = D === 'clover' ? 'heart' : D === 'lantern' ? 'point' : 'round';
  const allies = dcAllies(world, p);
  if (!allies.includes(p) && !gone(p)) allies.push(p);
  const until = world.time + b.dur;
  floatLabel(world, p, "FORTUNE'S FAVOUR!", U.c2); shout(p, 'fortune', 1, 1.6, true);
  p.poseF = 2; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
  world.fx.flashScreen && world.fx.flashScreen(U.c, 0.12, 0.18);
  sfx(world, 'buff', p.x, { vol: 0.75, pitch: 1.1 }); sfx(world, 'im_chime', p.x, { vol: 0.5, pitch: 1.2 });
  const run = { allies: [], until, design: D };
  allies.forEach((a, i) => {
    a._zspLuk = b.luk; a._zspLuckUntil = until; run.allies.push(a);
    world.particles.burst('spark', a.x, a.y - H(a) * 0.6, 14, { colors: [WHITE, U.c2, U.c, U.c3], speed: 1.6 });
    if (a !== p) floatLabel(world, a, 'LUCKY +' + b.luk, U.c2);   // (his own label is the ult name)
    const seed = (i * 0.37) % 1;
    spawnEffect(world, { x: a.x, y: a.y, life: b.dur, topLayer: true, update(e) { if (gone(a)) { e.t = e.life; return; } e.x = a.x; e.y = a.y; },
      ground(e, ctx, w) {   // a 4-petal seal under the ally: solid petals, colour rim, slow turn
        if (gone(a)) return;
        const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5, (e.life - e.t) * 3), bloom = Math.min(1, e.t / 0.4);
        ctx.save(); ctx.translate(a.x, a.y); ctx.scale(1, SQ);
        ctx.strokeStyle = rgba(U.d, 0.7 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba(U.c, 0.9 * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.stroke();
        ctx.restore();
        flower4(ctx, a.x, a.y, 38, T * 0.6, U, 0.8 * k, bloom, shape, SQ);
      },
      top(e, ctx, w) {
        if (gone(a)) return;
        const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5, (e.life - e.t) * 3), bloom = Math.min(1, e.t / 0.4);
        allyBloom(ctx, a, U, T, k, bloom, seed);
        if (e.t < 0.5) {   // the bloom-in pop
          const f = 1 - e.t / 0.5; ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, a.x, a.y - H(a) * 0.6, 90 * (1.4 - f * 0.6), U.c, 0.7 * f); ctx.restore();
          for (let j = 0; j < 4; j++) { const q = j * TAU / 4 + e.t * 3, r = 20 + 60 * (1 - f); flower4(ctx, a.x + Math.cos(q) * r, a.y - H(a) * 0.6 + Math.sin(q) * r * 0.6, 12, q, U, f, 1, shape); }
        }
      },
      lights(e, Lt) { if (!gone(a)) Lt.add(a.x, a.y - 50, 140, { color: U.c, intensity: 0.4, glow: 0.3 }); } });
  });
  // the cast burst on him: a big 4-petal bloom opening + a ring
  spawnEffect(world, { x: p.x, y: p.y, life: 0.9, topLayer: true, top(e, ctx) {
    const f = 1 - e.t / 0.9, g = e.t / 0.9, cy = p.y - H(p) * 0.55;
    ctx.save(); ctx.strokeStyle = rgba(U.d, 0.7 * f); ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(p.x, p.y, 60 + 220 * g, (60 + 220 * g) * SQ, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(U.c, 0.95 * f); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(p.x, p.y, 60 + 220 * g, (60 + 220 * g) * SQ, 0, 0, TAU); ctx.stroke(); ctx.restore();
    flower4(ctx, p.x, cy - 40 * g, 30 + 40 * g, g * 2, U, f, Math.min(1, g * 3), shape);
    for (let j = 0; j < 8; j++) { const q = j * TAU / 8 + g * 2, r = 40 + 160 * g; flower4(ctx, p.x + Math.cos(q) * r, cy + Math.sin(q) * r * 0.55, 13, q, U, f, 1, shape); }
  } });
  return run;
}

export const ABILITIES_ZHANGSHIPING = {
  zhangshiping_skill: { cast(world, p, aim) { ensureShiba(world, p); return skill(world, p, aim); } },
  zhangshiping_ult: { cast(world, p, aim) { ensureShiba(world, p); return ult(world, p, aim); } },
};
