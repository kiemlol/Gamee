// ZHUGE JIN (C072, class mage/strategist, code AD; MyTeam Warlords 2026-10-25). Art = c020_simayi #5, the iron fan (assets/src/c072_zhugejin/install_zgj_hero.py).
// User kit: "สกิลปล่อยดวงดาวพุ่งออกไปแนวลึก มีโอกาสติด stun50% 2 วิ ให้เป็นดาวเรือแสงสวยๆวิบวั๊บ อัลติ ปล่อยหมู่ดาวที่พื้น สร้างความสับสน stun 50% 3 วิ".
//   basic          magefire_basic-style orb (his own basic stats)
//   zhugejin_skill Shooting Star        a big twinkling star flies far along the aim (range) and PIERCES every foe on the line: dmg each,
//                                       `chance` (50%) to STUN `stun` (2) s
//   zhugejin_ult   Falling Constellation (ultTarget) a constellation of glowing stars lights up on the ground at the aim (<= reach), radius r,
//                                       for `dur` s: every `tick` s every foe inside takes dmg; each foe rolls ONCE `chance` (50%) to be
//                                       STUNNED (confused, dizzy stars) `stun` (3) s
// Looks (user: "ออกแบบสกิล 3 แบบ"): stats.skill.style / stats.ult.style
//   skill  a  Gold Star      a big spinning gold five-point star, a twinkling sparkle tail
//          b  Comet Star     a white-blue star with a long comet tail and star dust
//          c  Star Chain     three small stars chasing in a twisting line, linked by light
//   ult    a  Star Chart     a gold star-map circle with constellation lines that draw themselves, stars twinkle on the points
//          b  Star Rain      little stars rain down into a glowing violet circle and twinkle on the ground
//          c  Zodiac Wheel   a slowly turning wheel of twelve star signs with a bright pole star in the middle
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const GOLD = '#ffd25a', PALE = '#fff4c0', SKY = '#9fd8ff', WHITE = '#ffffff', VIOLET = '#9a7aff', NIGHT = '#1a1a4a';
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c = GOLD) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function foesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(live); }
function areaFoesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(liveA); }
/** A five-point star at (x, y), outer radius r, turned by rot. */
function star(ctx, x, y, r, rot, fill) {
  ctx.fillStyle = fill; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const q = rot - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; i ? ctx.lineTo(x + Math.cos(q) * rr, y + Math.sin(q) * rr) : ctx.moveTo(x + Math.cos(q) * rr, y + Math.sin(q) * rr); }
  ctx.closePath(); ctx.fill();
}
/** Twinkle: a 4-ray sparkle that blinks (T = time, s = seed). */
function twinkle(ctx, x, y, r, T, s, c = WHITE) {
  const k = 0.4 + 0.6 * Math.abs(Math.sin(T * 7 + s * 3.1));
  glow(ctx, x, y, r * 1.6 * k, c, 0.6 * k);
  ctx.strokeStyle = rgba(WHITE, 0.95 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - r * k, y); ctx.lineTo(x + r * k, y); ctx.moveTo(x, y - r * k); ctx.lineTo(x, y + r * k); ctx.stroke();
}
/** STUN with dizzy stars circling the head while it lasts. */
function daze(w, t, src, s) {
  applyStatus(t, { stun: s, source: src });
  if (!(t.status && t.status.stun > 0)) return false;
  if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w);
  floatLabel(w, t, 'STUN', GOLD);
  spawnEffect(w, { x: t.x, y: t.y, life: s, update(e) { if (!live(t) || !(t.status && t.status.stun > 0)) e.t = e.life; }, top(e, ctx) {
    const x = t.x, y = t.y - (t.height || 80) * (t.scaleK || 1) - 10;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    for (let i = 0; i < 3; i++) { const q = e.t * 5 + i * TAU / 3; star(ctx, x + Math.cos(q) * 22, y + Math.sin(q) * 7, 7, e.t * 4, rgba(i ? GOLD : PALE, 0.95)); }
    ctx.restore();
  } });
  return true;
}

// ---------------------------------------------------------------- the star projectile
class StarShot extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, T = this.age, rot = T * 10;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    if (this.look === 'b') {   // Comet Star
      this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 30 * k + 6, SKY, 0.4 * k); if (k > 0.3 && (tx | 0) % 5 === 0) twinkle(ctx, tx, ty - this.z + 10 * Math.sin(tx), 5, T, tx, SKY); });
      glow(ctx, x, y, 50, SKY, 0.8); star(ctx, x, y, 22, rot, WHITE); glow(ctx, x, y, 14, WHITE, 1);
    } else if (this.look === 'c') {   // Star Chain
      const a = Math.atan2(this.vy, this.vx), nx = -Math.sin(a), ny = Math.cos(a);
      this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 10 * k + 3, GOLD, 0.35 * k); });
      const pts = [0, 1, 2].map((i) => { const back = i * 26, wob = Math.sin(T * 14 + i * 2.1) * 16; return [x - Math.cos(a) * back + nx * wob, y - Math.sin(a) * back + ny * wob]; });
      ctx.strokeStyle = rgba(PALE, 0.8); ctx.lineWidth = 2; ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
      pts.forEach(([px, py], i) => { glow(ctx, px, py, 28 - i * 5, GOLD, 0.7); star(ctx, px, py, 14 - i * 2, rot + i, i ? PALE : WHITE); });
    } else {   // Gold Star
      this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 16 * k + 4, GOLD, 0.45 * k); if ((tx | 0) % 4 === 0) twinkle(ctx, tx + 6 * Math.sin(ty), ty - this.z + 8 * Math.cos(tx), 6 * k, T, tx); });
      glow(ctx, x, y, 54, GOLD, 0.75); star(ctx, x, y, 26, rot, GOLD); star(ctx, x, y, 13, rot, WHITE);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- the constellation looks (x, y = centre, R = radius, a = fade, T = time)
const SKY_PTS = [[-0.7, -0.2], [-0.35, 0.35], [0, -0.1], [0.3, 0.45], [0.65, 0.05], [0.25, -0.55], [-0.3, -0.6]];
const CHART = {
  a: {   // Star Chart
    ground(ctx, x, y, R, a, T, age) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      glow(ctx, 0, 0, R * 1.1, NIGHT, 0.6 * a);
      ctx.strokeStyle = rgba(GOLD, 0.85 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, R * 0.82, 0, TAU); ctx.stroke();
      const n = Math.min(SKY_PTS.length - 1, age * 10);   // the lines draw themselves
      ctx.strokeStyle = rgba(PALE, 0.8 * a); ctx.lineWidth = 2.5; ctx.beginPath();
      for (let i = 0; i <= n; i++) { const [px, py] = SKY_PTS[i]; i ? ctx.lineTo(px * R, py * R) : ctx.moveTo(px * R, py * R); } ctx.stroke();
      ctx.restore();
    },
    top(ctx, x, y, R, a, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; SKY_PTS.forEach(([px, py], i) => { twinkle(ctx, x + px * R, y + py * R * SQ, 10, T, i, GOLD); }); ctx.restore(); },
  },
  b: {   // Star Rain
    ground(ctx, x, y, R, a, T) { ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, VIOLET); glow(ctx, 0, 0, R * 1.1, VIOLET, 0.45 * a); ctx.strokeStyle = rgba(VIOLET, 0.8 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.restore(); },
    top(ctx, x, y, R, a, T) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      for (let i = 0; i < 14; i++) {
        const u = (T * 1.4 + i * 0.137) % 1, gx = x + Math.cos(i * 2.39) * R * 0.8 * ((i % 5) / 5 + 0.2), gy = y + Math.sin(i * 2.39) * R * 0.8 * SQ * ((i % 5) / 5 + 0.2);
        if (u < 0.7) { const k = u / 0.7, sy = gy - 260 * (1 - k); glow(ctx, gx, sy, 14, PALE, 0.7 * a); star(ctx, gx, sy, 8, T * 6 + i, rgba(GOLD, a)); ctx.strokeStyle = rgba(PALE, 0.4 * a); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx, sy - 40); ctx.lineTo(gx, sy); ctx.stroke(); }
        else twinkle(ctx, gx, gy, 12 * (1 - (u - 0.7) / 0.3) + 3, T, i, GOLD);
      }
      ctx.restore();
    },
  },
  c: {   // Zodiac Wheel
    ground(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.rotate(T * 0.6); ctx.globalCompositeOperation = 'lighter'; neon(ctx, SKY);
      glow(ctx, 0, 0, R * 1.1, NIGHT, 0.55 * a);
      ctx.strokeStyle = rgba(SKY, 0.85 * a); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.arc(0, 0, R * 0.7, 0, TAU); ctx.stroke();
      for (let i = 0; i < 12; i++) { const q = i * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.cos(q) * R * 0.7, Math.sin(q) * R * 0.7); ctx.lineTo(Math.cos(q) * R, Math.sin(q) * R); ctx.stroke(); star(ctx, Math.cos(q + 0.26) * R * 0.85, Math.sin(q + 0.26) * R * 0.85, 9, -T, rgba(i % 2 ? GOLD : PALE, 0.95 * a)); }
      ctx.restore();
    },
    top(ctx, x, y, R, a, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx); glow(ctx, x, y - 30, 50, PALE, 0.6 * a); star(ctx, x, y - 30, 20, T * 2, rgba(WHITE, a)); ctx.restore(); },
  },
};

export const ABILITIES_ZHUGEJIN = {
  zhugejin_skill: { cast(world, p, aim) {
    const b = S(p).skill, look = ['a', 'b', 'c'].includes(b.style) ? b.style : 'a', a = aim.angle, m = handPos(p, a);
    const run = { hits: 0, stunned: 0, hit: new Set() };
    floatLabel(world, p, 'SHOOTING STAR', GOLD); shout(p, 'star', 0.7, 1.4);
    p.casting = Math.max(p.casting || 0, 0.25); p.facing = Math.cos(a) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.35;
    const pr = new StarShot({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, style: 'arrow', speed: b.speed, dmg: b.dmg, pierce: 99,
      kind: 'magic', knockback: 20, life: b.range / b.speed, radius: 30, glow: 110, color: GOLD, hitOpts: { isSkill: true },
      onHit(w, t, q) { run.hits++; run.hit.add(t); impactFx(w, q.x, q.y - q.z, GOLD, 1); w.particles.burst('spark', q.x, q.y - q.z, 12, { colors: [WHITE, PALE, GOLD], speed: 1.6 });
        if (rng.next() < b.chance && daze(w, t, p, b.stun)) run.stunned++; } });
    pr.look = look; world.add(pr);
    muzzleFx(world, m.x, m.y - m.z, a, GOLD, 1.2); world.fx.light(m.x, m.y - m.z, 240, GOLD, 0.45, 0.6);
    sfx(world, 'holy', p.x, { pitch: 1.5, vol: 0.6 });
    return run;
  } },

  zhugejin_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = CHART[b.style] ? b.style : 'a';
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const R = b.r, run = { ticks: 0, hits: 0, rolled: new Set(), stunned: 0 };
    p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 3; p.poseT = 0.5;
    floatLabel(world, p, 'FALLING CONSTELLATION', GOLD); shout(p, 'constellation', 1, 2, true);
    world.fx.ring(ax, ay, 20, R * 1.2, GOLD, 0.5, 9); sfx(world, 'holy', ax, { pitch: 0.7, vol: 0.8 }); sfx(world, 'blessing', ax, { pitch: 1.2, vol: 0.4 });
    let next = 0.25;
    return spawnEffect(world, { x: ax, y: ay, life: b.dur + 0.6, topLayer: true, data: run, update(e, w) {
      if (e.t > b.dur) return;
      while (e.t >= next && next <= b.dur) {
        next += b.tick; run.ticks++;
        for (const f of areaFoesOf(w, p)) {
          if (Math.hypot(f.x - ax, (f.y - ay) / SQ) > R + (f.r || 0)) continue;
          dealDamage(w, f, b.dmg, { source: p, kind: 'magic', isUlt: true, crit: false, color: GOLD, flash: 0.06, aoe: true });
          run.hits++;
          if (liveA(f) && !run.rolled.has(f)) { run.rolled.add(f); if (rng.next() < b.chance && daze(w, f, p, b.stun)) run.stunned++; }
        }
        w.particles.burst('spark', ax + rng.range(-R, R) * 0.6, ay - 20, 6, { colors: [WHITE, PALE, GOLD], speed: 1.2 });
      }
    }, ground(e, ctx, w) {
      const al = Math.min(1, e.t * 3, Math.max(0, (b.dur + 0.6 - e.t) / 0.6)); CHART[look].ground(ctx, ax, ay, R * Math.min(1, 0.4 + e.t * 2), al, (w && w.time) || e.t, e.t);
    }, top(e, ctx, w) {
      const al = Math.min(1, e.t * 3, Math.max(0, (b.dur + 0.6 - e.t) / 0.6)); CHART[look].top(ctx, ax, ay, R * Math.min(1, 0.4 + e.t * 2), al, (w && w.time) || e.t, e.t);
    }, lights(e, L) { L.add(ax, ay - 30, R * 1.8, { color: GOLD, intensity: 0.5, glow: 0.35 }); } });
  } },
};
