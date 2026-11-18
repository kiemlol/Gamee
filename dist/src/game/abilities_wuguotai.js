// LADY WU งอก๊กไถ้ (Wu Guotai, C092, class gunner = GU, TWIN gold-engraved flintlock pistols; MyTeam Warlords 2026-10-31). Art = design
// c092_wuguotai #3 (assets/src/c092_wuguotai/install_wgt_hero.py 3). User kit: skill = 10 rapid shots at ONE target, every shot BLEED +1;
// ult = she LEAPS to the chosen ground spot, lands, then fires bullets all around herself 5 times (5 ring waves) with BLEED; 3 skill looks
// + 3 ult looks that are different DESIGNS (stats.skill.style / stats.ult.style chosen apart).
//   basic           gunner_basic (Twin Shot: trait twin_pistols = 2 bullets per shot, the gunner kit rule), her own basic stats
//   wuguotai_skill  Tiger Barrage   `shots` (10) bullets `gap` s apart, the two pistols in turn, LOCKED on the foe nearest the aim (<= `range`):
//                                   they fly PAST other foes to that one target (Huang Yueying's locked bullet). Each hit `dmg` phys + BLEED +1
//                                   (effects.js 'bleed'). A lock-on reticle sits on the target for the barrage.
//   wuguotai_ult    Tiger Mother's Storm   (ultTarget) she LEAPS (`leap` s, `height` px arc, untouchable in the air) to the aimed ground point
//                                   (<= `reach`, clamped inside the arena + out of obstacles: arena.js clampPoint), lands with an impact, then
//                                   `waves` (5) rings of `bullets` bullets fly out round her `gap` s apart; the ring front reaches `r`; every foe it
//                                   passes takes `dmg` phys per wave + BLEED +1 per wave.
// BLEED cap: her skill / ult only add levels while the foe's bleed is below `bleedCap` (10); at the cap a hit only restarts the 10 s timer.
// So her kit alone takes a foe to Lv 10 at most (10 HP/s x 10 = 100 HP/s, Damage / M.Dmg -30); other heroes' bleed still stacks on top.
// Skill looks (stats.skill.style, WGT_LOOK): a Tiger Gold (round gold rounds, teal rim, tiger-stripe trail)  b Azure Tide (teal water-drop
// rounds, bubble trail)  c Crimson Fang (red fang-shaped rounds, ember trail).
// Ult designs (stats.ult.style, WGT_ULT, chosen independently): a Tiger Leap (golden tiger-spirit leap arc, claw-slash landing, rings of gold
// claw bullets)  b Tidal Vortex (teal wave-ribbon arc, splash-crown landing, spiral rings of water drops over a turning vortex)
// c Jade Lotus (petal-shedding jade arc, a lotus seal that blooms on landing, alternating rings of petal bullets).
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps.
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { clampPoint } from './arena.js';
import { MTW_FORMULA } from '../data/config.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { hyyTarget } from './abilities_hyy.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', BLOOD = '#ff2a3a', BLOOD_D = '#5a0008';
export const WGT_LOOK = {
  a: { name: 'Tiger Gold', shape: 'round', c: '#ffc23a', c2: '#fff2b8', rim: '#3ae0d0', solid: '#9a6400', d: '#2e1c00' },
  b: { name: 'Azure Tide', shape: 'drop', c: '#3adcf0', c2: '#e8ffff', rim: '#ffffff', solid: '#0a6e8a', d: '#032634' },
  c: { name: 'Crimson Fang', shape: 'fang', c: '#ff503a', c2: '#ffd8a0', rim: '#ffc23a', solid: '#9a1408', d: '#300400' },
};
/** The 3 ULT designs (stats.ult.style): same mechanics, different shapes. */
export const WGT_ULT = {
  a: { name: 'Tiger Leap', design: 'tiger', shape: 'claw', c: '#ffb81a', c2: '#fff0b0', alt: '#3ae0d0', solid: '#9a5c00', d: '#2a1600' },
  b: { name: 'Tidal Vortex', design: 'tide', shape: 'drop', c: '#2ad4ea', c2: '#e8ffff', alt: '#ffffff', solid: '#0a6488', d: '#022432' },
  c: { name: 'Jade Lotus', design: 'lotus', shape: 'petal', c: '#3ee08e', c2: '#f0fff4', alt: '#ffe27a', solid: '#0e7a44', d: '#032a14' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const H = (p) => (p.height || 100) * (p.scaleK || 1);
const look = (st) => WGT_LOOK[st && st.style] || WGT_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** BLEED +1 on t, never past `cap` from her kit (at the cap the 10 s timer restarts). -> the level now. */
export function wgtBleed(p, t, cap) {
  if (!live(t)) return 0;
  const lv = effectLvl(t, 'bleed');
  if (lv < cap) return addEffect(t, 'bleed', p);
  const f = t.effects && t.effects.bleed; if (f) { f.t = MTW_FORMULA.effects.dur; f.src = p; }
  return lv;
}

/** One bullet head at (x, y) flying along a, scale s, look L (c / c2 / solid / d + rim or alt), alpha k. Shapes:
 *  round = a gold round with a coloured rim; drop = a water drop (round head, pointed tail); fang / claw = a curved tiger fang;
 *  petal = a lotus petal with a white midrib. Order: soft halo (lighter) -> DARK solid outline -> opaque colour body -> white-hot core. */
export function wgtBullet(ctx, x, y, a, s, L, k, shape) {
  if (k <= 0.01) return;
  const rim = L.rim || L.alt || WHITE;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const body = () => {
    ctx.beginPath();
    if (shape === 'drop') { ctx.moveTo(-22 * s, 0); ctx.quadraticCurveTo(-6 * s, -9 * s, 2 * s, -8 * s); ctx.arc(2 * s, 0, 8 * s, -Math.PI / 2, Math.PI / 2); ctx.quadraticCurveTo(-6 * s, 9 * s, -22 * s, 0); }
    else if (shape === 'fang' || shape === 'claw') { ctx.moveTo(12 * s, -1 * s); ctx.quadraticCurveTo(-2 * s, -14 * s, -20 * s, -10 * s); ctx.quadraticCurveTo(-6 * s, -6 * s, -4 * s, 4 * s); ctx.quadraticCurveTo(2 * s, 6 * s, 12 * s, -1 * s); }
    else if (shape === 'petal') { ctx.moveTo(14 * s, 0); ctx.quadraticCurveTo(0, -11 * s, -16 * s, 0); ctx.quadraticCurveTo(0, 11 * s, 14 * s, 0); }
    else ctx.arc(0, 0, 8.5 * s, 0, TAU);
    ctx.closePath();
  };
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 34 * s, L.c, 0.8 * k);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(L.d, 0.95 * k); ctx.lineWidth = 6 * s; body(); ctx.stroke();
  ctx.fillStyle = rgba(L.solid, k); body(); ctx.fill();
  ctx.save(); ctx.scale(0.72, 0.72); ctx.fillStyle = rgba(L.c, k); body(); ctx.fill(); ctx.restore();
  ctx.strokeStyle = rgba(rim, 0.95 * k); ctx.lineWidth = 1.8 * s; body(); ctx.stroke();
  if (shape === 'petal') { ctx.strokeStyle = rgba(WHITE, 0.9 * k); ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.moveTo(-12 * s, 0); ctx.lineTo(11 * s, 0); ctx.stroke(); }
  if (shape === 'claw' || shape === 'fang') { ctx.strokeStyle = rgba(WHITE, 0.85 * k); ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.moveTo(9 * s, -2 * s); ctx.quadraticCurveTo(-2 * s, -10 * s, -15 * s, -8 * s); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, shape === 'drop' ? 2 * s : 4 * s, 0, 10 * s, WHITE, 0.95 * k);
  ctx.restore();
}

/** A short streak behind a bullet from (x0, y0) to (x, y): solid dark line, colour line, additive glow, white core. */
function streak(ctx, x0, y0, x, y, L, k, w = 1) {
  if (k <= 0.01) return;
  ctx.save(); ctx.lineCap = 'round';
  const ln = (lw, col, al) => { ctx.strokeStyle = rgba(col, al); ctx.lineWidth = lw * w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); };
  ctx.globalCompositeOperation = 'source-over'; ln(8, L.d, 0.6 * k); ln(4, L.c, 0.85 * k);
  ctx.globalCompositeOperation = 'lighter'; ln(16, L.c, 0.22 * k); ln(1.6, WHITE, 0.75 * k);
  ctx.restore();
}

/** The skill round: locked on its target (flies past other foes), drawn as the look's bullet + its own trail motif. */
class WgtRound extends HeroProjectile {
  constructor(o) { super(Object.assign({ style: 'bullet' }, o)); this.L = o.look; this.lock = o.lock || null; this.big = o.big || 1; }
  _homeTarget(world) { return this.lock && live(this.lock) ? this.lock : (this.lock ? null : super._homeTarget(world)); }
  hitTarget(world, t) { if (this.lock && live(this.lock) && t !== this.lock) return; super.hitTarget(world, t); }
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, s = this.big, L = this.L, a = Math.atan2(this.vy, this.vx);
    const pts = [[x, y]]; this._trail((tx, ty) => pts.push([tx, ty]));
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (pts.length > 1) {
      const line = (w, col, al) => { ctx.strokeStyle = rgba(col, al); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); };
      ctx.globalCompositeOperation = 'source-over'; line(8 * s, L.d, 0.55); line(4 * s, L.c, 0.85);
      ctx.globalCompositeOperation = 'lighter'; line(15 * s, L.c, 0.2); line(1.8 * s, WHITE, 0.8);
      for (let i = 2; i < pts.length; i += 2) {
        const k = 1 - i / pts.length, [px, py] = pts[i];
        if (L.shape === 'round') {   // tiger-stripe chevrons (dark) along the gold trail
          ctx.save(); ctx.translate(px, py); ctx.rotate(a); ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(3 * s, -6 * s); ctx.lineTo(-3 * s, 0); ctx.lineTo(3 * s, 6 * s); ctx.stroke(); ctx.restore();
        } else if (L.shape === 'drop') {   // bubbles
          const j = Math.sin(i * 2.3 + this.age * 16) * 7 * s;
          ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.8 * k); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(px, py + j, 3.5 * s, 0, TAU); ctx.stroke();
          ctx.globalCompositeOperation = 'lighter'; glow(ctx, px, py + j, 7 * s, L.c2, 0.7 * k);
        } else { ctx.globalCompositeOperation = 'lighter'; glow(ctx, px + Math.sin(i * 3 + this.age * 30) * 4, py + Math.cos(i * 1.7) * 5, 7 * s, i % 4 ? L.c : L.rim, 0.85 * k); }   // embers
      }
    }
    ctx.restore();
    wgtBullet(ctx, x, y, a, s, L, 1, L.shape);
  }
}

function hitFx(world, t, L, size = 1) {
  if (!t) return;
  world.particles.burst('spark', t.x, hy(t), Math.round(8 * size), { colors: [WHITE, L.c2, L.c, BLOOD], speed: 1.8 * size });
  spawnEffect(world, { x: t.x, y: t.y + 200, life: 0.24, topLayer: true, top(e, ctx) {
    const k = e.t / 0.24, X = t.x + (e._ox || (e._ox = (Math.random() - 0.5) * 18)), Y = hy(t) + (e._oy || (e._oy = (Math.random() - 0.5) * 24));
    ctx.save(); ctx.fillStyle = rgba(L.solid, 0.5 * (1 - k)); ctx.beginPath(); ctx.arc(X, Y, 14 * size * (0.6 + k), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y, 44 * size * (0.6 + k * 0.6), L.c, 0.95 * (1 - k)); glow(ctx, X, Y, 14 * size, WHITE, 1 - k);
    ctx.restore();
    for (let i = 0; i < 3; i++) {   // blood drops (solid dark rim + red body)
      const aa = -Math.PI / 2 + (i - 1) * 0.8, r = 10 + 26 * k;
      const bx = X + Math.cos(aa) * r, by = Y + Math.sin(aa) * r + 30 * k * k;
      ctx.save(); ctx.fillStyle = rgba(BLOOD_D, 0.9 * (1 - k)); ctx.beginPath(); ctx.arc(bx, by, 4.6 * size, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(BLOOD, 1 - k); ctx.beginPath(); ctx.arc(bx, by, 3 * size, 0, TAU); ctx.fill(); ctx.restore();
    }
  } });
}

/** The lock-on reticle over the skill target for the barrage: a solid ring + 4 turning gold ticks + glow. */
function reticle(world, t, L, life) {
  return spawnEffect(world, { x: t.x, y: t.y + 200, life, topLayer: true, top(e, ctx, w) {
    if (!live(t)) return;
    const k = Math.min(1, e.t * 8, (e.life - e.t) * 6), T = (w && w.time) || e.t, X = t.x, Y = hy(t), R = Math.max(30, (t.r || 24) * 1.25) * (1.25 - 0.25 * Math.min(1, e.t * 4));
    ctx.save();
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c, k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.stroke();
    ctx.translate(X, Y); ctx.rotate(T * 2.5);
    for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.fillStyle = rgba(L.d, 0.9 * k); ctx.fillRect(R - 4, -4.5, 16, 9); ctx.fillStyle = rgba(L.rim, k); ctx.fillRect(R - 2, -2.5, 12, 5); }
    ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y, R * 1.5, L.c, 0.35 * k); ctx.restore();
  } });
}

// ================================================================================================== skill: Tiger Barrage
function skill(world, p, aim) {
  const b = S(p).skill, L = look(b);
  let t = hyyTarget(world, p, aim, b.range);
  const ang0 = t ? Math.atan2(t.y - p.y, t.x - p.x) : (aim && aim.angle != null ? aim.angle : ((p.facing || 1) > 0 ? 0 : Math.PI));
  if (t) p.facing = t.x >= p.x ? 1 : -1;
  const dur = (b.shots - 1) * b.gap;
  p.poseF = 3; p.poseT = dur + 0.2; p.casting = Math.max(p.casting || 0, dur + 0.1);
  const run = { target: t, fired: 0, hits: 0, hitFoes: new Set(), bleedMax: 0, labeled: false };
  floatLabel(world, p, 'TIGER BARRAGE!', L.c2); shout(p, 'barrage', 0.8, 1.3);
  if (t) reticle(world, t, L, dur + 0.5);
  const ax = aim && aim.x != null ? aim.x : p.x + Math.cos(ang0) * 300, ay = aim && aim.y != null ? aim.y : p.y + Math.sin(ang0) * 300;
  spawnEffect(world, { x: p.x, y: p.y, life: dur + 0.2, data: { next: 0 }, update(e, w) {
    if (gone(p)) { e.t = e.life; return; }
    const d = e.data;
    while (d.next < b.shots && e.t >= d.next * b.gap) {
      if (!live(t)) t = run.target = hyyTarget(w, p, { x: ax, y: ay, angle: ang0 }, b.range);   // the target fell: lock the next one near the aim
      const ang = t ? Math.atan2(t.y - p.y, t.x - p.x) : ang0;
      if (t) p.facing = t.x >= p.x ? 1 : -1;
      const side = d.next % 2 ? 1 : -1, nx = -Math.sin(ang), ny = Math.cos(ang), m = handPos(p, ang);
      const sx = m.x + nx * side * 9, sy = m.y + ny * side * 6;
      w.add(new WgtRound({ x: sx, y: sy, z: m.z, angle: ang, team: 'player', source: p, speed: b.speed, dmg: b.dmg, look: L, color: L.c,
        lock: t, homing: t ? 16 : 0, glow: 70, life: b.range / b.speed + 0.5, radius: 9, kind: 'phys', knockback: 3, big: 1.05, hitOpts: { isSkill: true },
        onHit(w2, q) {
          run.hits++; run.hitFoes.add(q);
          const lv = wgtBleed(p, q, b.bleedCap); run.bleedMax = Math.max(run.bleedMax, lv);
          if (!run.labeled && lv > 0) { run.labeled = true; floatLabel(w2, q, 'BLEED', BLOOD); }
          hitFx(w2, q, L, 0.8);
        } }));
      muzzleFx(w, sx, sy - m.z, ang, L.c, 0.7);
      sfx(w, 'thunder', p.x, { pitch: 2.5 + (d.next % 3) * 0.12, vol: 0.2, duck: false });
      p.poseF = 3; p.poseT = Math.max(p.poseT || 0, b.gap + 0.1);
      d.next++; run.fired = d.next;
    }
  }, lights(e, Lt) { if (!gone(p)) Lt.add(p.x, p.y - 50, 150, { color: L.c, intensity: 0.45, glow: 0.35 }); } });
  return run;
}

// ================================================================================================== ult: Tiger Mother's Storm
/** Ground point of the leap at progress u (0..1) + the lift (same curve as player.hopOffset). */
function arcAt(x0, y0, tx, ty, u, hgt) { return [x0 + (tx - x0) * u, y0 + (ty - y0) * u, Math.sin(Math.PI * Math.pow(Math.max(0, Math.min(1, u)), 0.7)) * hgt]; }

function ult(world, p, aim) {
  const b = S(p).ult, U = WGT_ULT[b.style] || WGT_ULT.a, D = U.design;
  let tx = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 260, ty = aim && aim.y != null ? aim.y : p.y;
  const dx = tx - p.x, dy = ty - p.y, dl = Math.hypot(dx, dy);
  if (dl > b.reach) { tx = p.x + dx / dl * b.reach; ty = p.y + dy / dl * b.reach; }
  if (world.arena && world.arena.bounds) { const c = clampPoint(world.arena, tx, ty, 44); tx = c.x; ty = c.y; }   // lands safely inside the map
  const x0 = p.x, y0 = p.y;
  if (Math.abs(tx - x0) > 8) p.facing = tx > x0 ? 1 : -1;
  const T0 = b.leap + b.delay, fireEnd = T0 + (b.waves - 1) * b.gap, end = fireEnd + b.out + 0.6;
  p.casting = Math.max(p.casting || 0, fireEnd + 0.1); p.poseF = 2; p.poseT = b.leap;
  p.hopDur = p.hopT = b.leap; p.hopH = b.height; p.invuln = Math.max(p.invuln || 0, b.leap + 0.05);
  floatLabel(world, p, "TIGER MOTHER'S STORM!", U.c2); shout(p, 'storm', 1, 1.6, true);
  sfx(world, 'dash', p.x, { pitch: 0.75, vol: 0.6 }); sfx(world, 'whoosh', p.x, { pitch: 0.8, vol: 0.5 });
  const run = { landed: false, x: tx, y: ty, from: { x: x0, y: y0 }, waves: 0, hits: 0, perWave: [], waveSets: [], hitFoes: new Set(), bleedMax: 0, labeled: new Set() };
  const e0 = spawnEffect(world, { x: tx, y: ty, life: end, topLayer: true, data: run, update(e, w) {
    if (!run.landed) {
      if (gone(p)) { e.t = e.life; return; }
      const u = Math.min(1, e.t / b.leap); p.x = x0 + (tx - x0) * u; p.y = y0 + (ty - y0) * u; p.invuln = Math.max(p.invuln || 0, 0.06);
      p.hopDur = b.leap; p.hopH = b.height; p.hopT = Math.max(0.001, b.leap - e.t);   // the jump lift stays in step with the move (player.hopOffset)
      if (Math.random() < 0.6) w.particles.burst('spark', p.x, p.y - H(p) * 0.5 - Math.sin(Math.PI * Math.pow(u, 0.7)) * b.height, 2, { colors: [WHITE, U.c2, U.c], speed: 0.8 });
      if (u < 1) return;
      run.landed = true; p.x = tx; p.y = ty; p.hopT = 0; p.poseF = 3; p.poseT = 0.3;
      w.fx.ring(tx, ty, 10, b.r * 0.9, U.c, 0.45, 12); w.fx.ring(tx, ty, 10, b.r * 0.55, U.c2, 0.32, 6);
      w.particles.burst('dust', tx, ty, 26, { r: b.r * 0.45 }); w.particles.burst('spark', tx, ty - 30, 30, { colors: [WHITE, U.c2, U.c, U.alt], speed: 2.6 });
      w.shake && w.shake(9, 0.25); w.hitstop && w.hitstop(0.05);
      sfx(w, 'hit_heavy', tx, { vol: 0.8, pitch: 0.7 }); sfx(w, D === 'tide' ? 'whoosh' : 'explosion', tx, { vol: 0.5, pitch: D === 'lotus' ? 1.5 : 1.1 });
    }
    while (run.waves < b.waves && e.t >= T0 + run.waves * b.gap) {   // a new ring leaves her pistols
      if (gone(p)) { run.waves = b.waves; break; }
      const n = run.waves++; run.waveSets.push(new Set()); run.perWave.push(0);
      w.particles.burst('spark', tx, ty - H(p) * 0.45, 18, { colors: [WHITE, U.c2, U.c, U.alt], speed: 2.4 });
      w.shake && w.shake(2.5, 0.08); sfx(w, 'thunder', tx, { pitch: 2 + n * 0.1, vol: 0.32, duck: false }); sfx(w, 'whoosh', tx, { pitch: 1.4 + n * 0.05, vol: 0.3 });
      p.poseF = 3; p.poseT = 0.2; p.facing = n % 2 ? -(p.facing || 1) : (p.facing || 1);
    }
    for (let n = 0; n < run.waves; n++) {   // each live ring: the front sweeps out to r; every foe it reaches is hit once by that ring
      const u = (e.t - T0 - n * b.gap) / b.out; if (u < 0 || u > 1.05) continue;
      const q = Math.min(1, u), R = 24 + (b.r - 24) * (1 - (1 - q) * (1 - q)), hit = run.waveSets[n];
      if (!hit) continue;   // (she fell mid-ult: the rings left uncast were never made)
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || hit.has(t)) continue;
        const d = Math.hypot(t.x - tx, (t.y - ty) / SQ);
        if (d > b.r + (t.r || 20) * 0.5 || d > R + (t.r || 20)) continue;
        hit.add(t);
        const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, aoe: true, color: U.c, flash: 0.08, knockback: 8 });
        if (dd > 0) { run.hits++; run.perWave[n]++; run.hitFoes.add(t); }
        const lv = wgtBleed(p, t, b.bleedCap); run.bleedMax = Math.max(run.bleedMax, lv);
        if (lv > 0 && !run.labeled.has(t)) { run.labeled.add(t); floatLabel(w, t, 'BLEED', BLOOD); }
        w.particles.burst('spark', t.x, hy(t), 6, { colors: [WHITE, U.c2, BLOOD], speed: 1.6 });
      }
    }
  }, ground(e, ctx, w) {
    const T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(tx, ty); ctx.scale(1, SQ);
    if (!run.landed) {   // the landing marker while she flies: solid ring + a dashed colour ring closing in + the design's mark
      const u = Math.min(1, e.t / b.leap), R = b.r * (0.75 - 0.25 * u);
      ctx.strokeStyle = rgba(U.d, 0.8); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(U.c, 0.95); ctx.lineWidth = 3.5; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -T * 60; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, 0, 4, 0, 0, R); g.addColorStop(0, rgba(U.c2, 0.35 * u)); g.addColorStop(1, rgba(U.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.restore(); return;
    }
    const t2 = e.t - b.leap, k = Math.min(1, t2 * 6, (end - e.t) * 2.5), bloom = Math.min(1, t2 / 0.35), R = b.r;
    ctx.fillStyle = rgba(U.d, 0.3 * k); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(U.d, 0.85 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(U.c, 0.95 * k); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    if (D === 'tiger') {   // tiger-stripe chevrons round the rim + 3 big claw slashes across the seal
      ctx.save(); ctx.rotate(T * 0.5);
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.save(); ctx.rotate(a); ctx.translate(R - 18, 0);
        ctx.strokeStyle = rgba(U.d, 0.9 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-8, -12); ctx.lineTo(4, 0); ctx.lineTo(-8, 12); ctx.stroke();
        ctx.strokeStyle = rgba(U.c, 0.95 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, -12); ctx.lineTo(4, 0); ctx.lineTo(-8, 12); ctx.stroke(); ctx.restore(); }
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const o = (i - 1) * R * 0.28, cl = () => { ctx.beginPath(); ctx.moveTo(-R * 0.62 + o, -R * 0.55); ctx.quadraticCurveTo(-R * 0.05 + o, -R * 0.05, R * 0.45 + o, R * 0.62); };
        ctx.lineCap = 'round'; ctx.strokeStyle = rgba(U.d, 0.75 * k * bloom); ctx.lineWidth = 15; cl(); ctx.stroke();
        ctx.strokeStyle = rgba(U.solid, 0.9 * k * bloom); ctx.lineWidth = 9; cl(); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(U.c2, 0.85 * k * bloom); ctx.lineWidth = 3; cl(); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      }
    } else if (D === 'tide') {   // a turning water vortex: 5 spiral arms + 2 wave rings
      for (let i = 0; i < 5; i++) {
        const a0 = -T * 2.2 + i * TAU / 5, arm = () => { ctx.beginPath(); for (let j = 0; j <= 16; j++) { const f = j / 16, r = 18 + (R - 26) * f * bloom, a = a0 + f * 2.6; if (j) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } };
        ctx.lineCap = 'round'; ctx.strokeStyle = rgba(U.d, 0.8 * k); ctx.lineWidth = 11; arm(); ctx.stroke();
        ctx.strokeStyle = rgba(U.solid, 0.95 * k); ctx.lineWidth = 6; arm(); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(U.c2, 0.75 * k); ctx.lineWidth = 2; arm(); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      }
      for (const f of [0.45, 0.75]) { const rr = R * f + Math.sin(T * 4 + f * 9) * 5; ctx.strokeStyle = rgba(U.c, 0.7 * k); ctx.lineWidth = 3; ctx.beginPath(); for (let j = 0; j <= 48; j++) { const a = j * TAU / 48, r2 = rr + Math.sin(a * 8 + T * 6) * 4; if (j) ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); else ctx.moveTo(Math.cos(a) * r2, Math.sin(a) * r2); } ctx.stroke(); }
    } else {   // a jade lotus seal: 8 outer + 8 inner petals that bloom open on landing, a gold heart
      const petal = (a, r0, len, wd) => { ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(r0, 0); ctx.quadraticCurveTo(r0 + len * 0.5, -wd, r0 + len, 0); ctx.quadraticCurveTo(r0 + len * 0.5, wd, r0, 0); ctx.restore(); };
      for (const [n, r0, len, wd, rot, col] of [[8, 22, R * 0.78, R * 0.2, T * 0.25, U.c], [8, 14, R * 0.5, R * 0.14, -T * 0.4 + Math.PI / 8, U.c2]]) {
        for (let i = 0; i < n; i++) { const a = rot + i * TAU / n;
          ctx.fillStyle = rgba(U.solid, 0.7 * k); petal(a, r0, len * bloom, wd * bloom); ctx.fill();
          ctx.strokeStyle = rgba(U.d, 0.85 * k); ctx.lineWidth = 4; petal(a, r0, len * bloom, wd * bloom); ctx.stroke();
          ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(col, 0.85 * k); ctx.lineWidth = 2; petal(a, r0, len * bloom, wd * bloom); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
      }
      ctx.fillStyle = rgba(U.d, 0.9 * k); ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill(); ctx.fillStyle = rgba(U.alt, k); ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, R); g.addColorStop(0, rgba(U.c2, 0.28 * k)); g.addColorStop(1, rgba(U.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.restore();
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (!run.landed) {   // ---- the LEAP arc: the path flown so far (solid under the glow) + the design's spirit on her
      if (gone(p)) return;
      const u = Math.min(1, e.t / b.leap), hb = H(p) * 0.5, N = 20, pts = [];
      for (let i = 0; i <= N; i++) { const [x, y, z] = arcAt(x0, y0, tx, ty, u * i / N, b.height); pts.push([x, y - z - hb]); }
      const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const W = D === 'tiger' ? 1.3 : 1;
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(U.d, 0.6); ctx.lineWidth = 22 * W; path(); ctx.stroke();
      ctx.strokeStyle = rgba(U.solid, 0.85); ctx.lineWidth = 13 * W; path(); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(U.c, 0.45); ctx.lineWidth = 34 * W; path(); ctx.stroke();
      ctx.strokeStyle = rgba(U.c2, 0.9); ctx.lineWidth = 4; path(); ctx.stroke();
      // the rest of the arc ahead: a thin dashed guide to the landing point
      ctx.globalCompositeOperation = 'source-over'; ctx.setLineDash([10, 10]); ctx.strokeStyle = rgba(U.c, 0.7); ctx.lineWidth = 3; ctx.beginPath();
      for (let i = 0; i <= 12; i++) { const [x, y, z] = arcAt(x0, y0, tx, ty, u + (1 - u) * i / 12, b.height); const yy = y - z - hb; if (i) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); }
      ctx.stroke(); ctx.setLineDash([]);
      const [hx, hyy] = pts[N], [bx, byy] = pts[Math.max(0, N - 2)], dir = Math.atan2(hyy - byy, hx - bx);
      if (D === 'tiger') {   // dark tiger stripes across the gold trail + a tiger-spirit head (ears + eyes) leading her
        for (let i = 3; i < N; i += 3) { const [x, y] = pts[i], [x2, y2] = pts[i - 1], a = Math.atan2(y - y2, x - x2);
          ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = rgba(U.d, 0.9); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(4, 0); ctx.lineTo(-6, 14); ctx.stroke(); ctx.restore(); }
        // the golden TIGER SPIRIT face leaps just ahead of her (upright, facing the way she flies): round head, 2 ears, forehead
        // stripes, glowing teal eyes, white muzzle - solid dark outline + gold body, then the glow
        const fx = hx + Math.cos(dir) * 62, fy = hyy + Math.sin(dir) * 62 - 6, fs = (tx >= x0 ? 1 : -1);
        ctx.save(); ctx.translate(fx, fy); ctx.scale(fs, 1);
        const face = () => { ctx.beginPath(); ctx.ellipse(0, 0, 34, 30, 0, 0, TAU); };
        const ear = (sg) => { ctx.beginPath(); ctx.moveTo(sg * 14, -24); ctx.lineTo(sg * 30, -40); ctx.lineTo(sg * 32, -16); ctx.closePath(); };
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 90, U.c, 0.65);
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineJoin = 'round'; ctx.strokeStyle = rgba(U.d, 0.95); ctx.lineWidth = 7;
        for (const sg of [-1, 1]) { ear(sg); ctx.stroke(); } face(); ctx.stroke();
        ctx.fillStyle = rgba(U.c, 0.95); for (const sg of [-1, 1]) { ear(sg); ctx.fill(); } face(); ctx.fill();
        ctx.fillStyle = rgba(U.c2, 0.95); ctx.beginPath(); ctx.ellipse(4, 12, 18, 12, 0, 0, TAU); ctx.fill();   // muzzle
        ctx.strokeStyle = rgba(U.d, 0.95); ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (const [x1, y1, x2, y2] of [[0, -28, 0, -16], [-10, -26, -6, -16], [10, -26, 6, -16], [-33, -4, -22, -2], [33, -4, 22, -2], [-32, 8, -22, 6], [32, 8, 22, 6]]) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
        ctx.fillStyle = rgba(U.d, 1); ctx.beginPath(); ctx.moveTo(-2, 6); ctx.lineTo(10, 6); ctx.lineTo(4, 13); ctx.closePath(); ctx.fill();   // nose
        for (const sg of [-1, 1]) { ctx.fillStyle = rgba(U.d, 1); ctx.beginPath(); ctx.ellipse(sg * 13 + 3, -5, 7, 5, 0, 0, TAU); ctx.fill(); }
        ctx.globalCompositeOperation = 'lighter';
        for (const sg of [-1, 1]) { glow(ctx, sg * 13 + 3, -5, 12, U.alt, 1); glow(ctx, sg * 13 + 3, -5, 4, WHITE, 1); }
        ctx.strokeStyle = rgba(WHITE, 0.8); ctx.lineWidth = 2; face(); ctx.stroke();
        ctx.restore();
      } else if (D === 'tide') {   // a curling wave ribbon under the arc + flying droplets
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 2; i < N; i += 2) { const [x, y] = pts[i], wv = Math.sin(i * 0.9 + T * 10) * 12;
          ctx.fillStyle = rgba(U.d, 0.8); ctx.beginPath(); ctx.arc(x, y + 16 + wv, 7, 0, TAU); ctx.fill();
          ctx.fillStyle = rgba(U.c, 0.95); ctx.beginPath(); ctx.arc(x, y + 16 + wv, 4.5, 0, TAU); ctx.fill(); }
        ctx.save(); ctx.translate(hx, hyy); ctx.rotate(dir);
        const curl = () => { ctx.beginPath(); ctx.moveTo(-60, 26); ctx.quadraticCurveTo(-10, 30, 18, 4); ctx.quadraticCurveTo(34, -18, 14, -30); ctx.quadraticCurveTo(-4, -34, -4, -16); };
        ctx.lineCap = 'round'; ctx.strokeStyle = rgba(U.d, 0.85); ctx.lineWidth = 16; curl(); ctx.stroke(); ctx.strokeStyle = rgba(U.solid, 1); ctx.lineWidth = 10; curl(); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(U.c2, 0.95); ctx.lineWidth = 3; curl(); ctx.stroke(); glow(ctx, 0, 0, 70, U.c, 0.6);
        ctx.restore();
      } else {   // jade petals shed along the arc + a small lotus bud glowing on her
        for (let i = 2; i < N; i += 2) { const [x, y] = pts[i]; wgtBullet(ctx, x + Math.sin(i * 1.3 + T * 5) * 14, y + 12 + Math.cos(i + T * 4) * 10, T * 3 + i, 0.8, U, 0.9 * (i / N), 'petal'); }
        ctx.save(); ctx.translate(hx, hyy);
        for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.42; wgtBullet(ctx, Math.cos(a) * 24, Math.sin(a) * 24 + 10, a, 1.3, U, 1, 'petal'); }
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 70, U.c, 0.55); ctx.restore();
      }
      ctx.restore();
      return;
    }
    // ---- LANDING impact (0.45 s): tiger = 3 huge claw slashes + gold burst; tide = splash crown of drops; lotus = petals burst open
    const t2 = e.t - b.leap, cy = ty - H(p) * 0.45;
    if (t2 < 0.45) {
      const f = 1 - t2 / 0.45, g = t2 / 0.45;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(U.d, 0.35 * f); ctx.beginPath(); ctx.ellipse(tx, ty, b.r * (0.4 + 0.6 * g), b.r * (0.4 + 0.6 * g) * SQ, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, tx, ty - 30, 190 * (0.6 + g * 0.5), U.c, 0.85 * f); glow(ctx, tx, ty - 30, 60, WHITE, f);
      ctx.restore();
      if (D === 'tiger') {
        for (let i = 0; i < 3; i++) { const o = (i - 1) * 34, cl = () => { ctx.beginPath(); ctx.moveTo(tx - 90 + o, ty - 170); ctx.quadraticCurveTo(tx - 10 + o, ty - 90, tx + 60 + o, ty + 10); };
          const k2 = Math.min(1, g * 4) * f; ctx.save(); ctx.lineCap = 'round';
          ctx.strokeStyle = rgba(U.d, 0.85 * k2); ctx.lineWidth = 18; cl(); ctx.stroke(); ctx.strokeStyle = rgba(U.c, k2); ctx.lineWidth = 10; cl(); ctx.stroke();
          ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, 0.9 * k2); ctx.lineWidth = 3.5; cl(); ctx.stroke(); ctx.restore(); }
      } else if (D === 'tide') {
        for (let i = 0; i < 18; i++) { const a = i * TAU / 18, r = 30 + b.r * 0.6 * g, x = tx + Math.cos(a) * r, y = ty + Math.sin(a) * r * SQ - Math.sin(g * Math.PI) * (50 + (i % 3) * 22);
          wgtBullet(ctx, x, y, -Math.PI / 2 + Math.cos(a) * 0.5, 1.1, U, f, 'drop'); }
      } else {
        for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + g, r = 20 + b.r * 0.55 * g; wgtBullet(ctx, tx + Math.cos(a) * r, cy + 20 + Math.sin(a) * r * SQ, a, 1.4, U, f, 'petal'); }
      }
    }
    // ---- the 5 RING waves flying out from her body
    for (let n = 0; n < run.waves; n++) {
      const u = (e.t - T0 - n * b.gap) / b.out; if (u < 0 || u > 1.25) continue;
      const q = Math.min(1, u), k = Math.min(1, (1.25 - u) * 4), ease = 1 - (1 - q) * (1 - q), R = 26 + (b.r - 26) * ease;
      if (u < 0.3) {   // the muzzle burst of this ring
        const f = 1 - u / 0.3, rr = 26 + R * 0.9;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(U.solid, 0.7 * f); ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(tx, cy, rr, rr * SQ, 0, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, tx, cy, 120 * (0.5 + u), U.c, 0.75 * f); glow(ctx, tx, cy, 40, WHITE, 0.85 * f);
        ctx.strokeStyle = rgba(U.c2, 0.9 * f); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(tx, cy, rr, rr * SQ, 0, 0, TAU); ctx.stroke();
        ctx.restore();
      }
      const NB = b.bullets;
      for (let i = 0; i < NB; i++) {
        let a, r0, x, y, dir;
        if (D === 'tide') {   // spiral: each drop swings 1.3 rad round as it flies out, rings alternate the turn
          const sw = (n % 2 ? -1 : 1) * 1.3, a0 = i * TAU / NB + n * 0.35, pos = (ee) => { const r = 26 + (b.r - 26) * ee, aa = a0 + ee * sw; return [tx + Math.cos(aa) * r, cy + Math.sin(aa) * r * SQ]; };
          [x, y] = pos(ease); const [xb, yb] = pos(Math.max(0, ease - 0.05)); dir = Math.atan2(y - yb, x - xb);
          if (u < 1) { ctx.save(); ctx.lineCap = 'round'; const path = () => { ctx.beginPath(); for (let j = 0; j <= 8; j++) { const [px, py] = pos(Math.max(0, ease - 0.3 * j / 8)); if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); } };
            ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(U.d, 0.55 * k); ctx.lineWidth = 8; path(); ctx.stroke(); ctx.strokeStyle = rgba(U.c, 0.85 * k); ctx.lineWidth = 3.5; path(); ctx.stroke();
            ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(U.c2, 0.6 * k); ctx.lineWidth = 1.5; path(); ctx.stroke(); ctx.restore(); }
          wgtBullet(ctx, x, y, dir, 0.95, U, k, 'drop');
        } else {
          a = i * TAU / NB + (D === 'lotus' ? (n % 2) * (Math.PI / NB) : n * (TAU / NB / b.waves)); const ca = Math.cos(a), sa = Math.sin(a);
          x = tx + ca * R; y = cy + sa * R * SQ; dir = Math.atan2(sa * SQ, ca); r0 = Math.max(20, R - 64);
          if (u < 1) streak(ctx, tx + ca * r0, cy + sa * r0 * SQ, x, y, U, k, D === 'tiger' ? 1.1 : 0.9);
          if (D === 'tiger') wgtBullet(ctx, x, y, dir, 1.05, U, k, 'claw');
          else { wgtBullet(ctx, x, y, dir + (n % 2 ? 0.25 : -0.25), 1.05, U, k, 'petal'); if (i % 2 === 0) wgtBullet(ctx, tx + ca * R * 0.8, cy + sa * R * 0.8 * SQ, dir, 0.7, U, k * 0.9, 'petal'); }
        }
      }
    }
  }, lights(e, Lt) { Lt.add(run.landed ? tx : (gone(p) ? tx : p.x), (run.landed ? ty : p.y) - 50, b.r * 1.6, { color: U.c, intensity: run.landed ? 0.6 : 0.4, glow: 0.45 }); } });
  run.effect = e0;
  return run;
}

export const ABILITIES_WUGUOTAI = {
  wuguotai_skill: { cast: skill },
  wuguotai_ult: { cast: ult },
};
