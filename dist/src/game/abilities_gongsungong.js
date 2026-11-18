// GONGSUN GONG (C122, class mage/strategist, code AD; MyTeam Warlords 2026-10-25). Art = c019_guojia #9 (assets/src/c122_gongsungong/install_gsg_hero.py).
// User kit: "มีสกิล ก้อนน้ำแข็งพุ่งไปด้านหน้าโจมตีใส่ มีโอกาสแช่แข็ง 20% อัลติหมู่พายุน้ำแข็งหมุนๆวนๆ มีโอกาสแช่แข็ง 50% ทำเป็นเรืองแสงให้สวยๆหมุนๆ".
//   basic             magefire_basic-style orb (his own basic stats)
//   gongsungong_skill Ice Lance Shot   a spinning glowing ice chunk flies along the aim (range): the first foe it hits takes dmg (x the hero
//                                      page M.Dmg like a basic hit) and has `chance` (20%) to be FROZEN `freeze` s
//   gongsungong_ult   Frost Cyclone    (ultTarget) a glowing ice cyclone spins at the aim point (<= reach) for `dur` s, radius r: every
//                                      `tick` s every foe inside takes dmg and is pulled a little to the centre; each foe rolls ONCE per cast
//                                      `chance` (50%) to be FROZEN `freeze` s
// Looks (3 each): stats.skill.style / stats.ult.style
//   skill  a  Ice Shard      a jagged cyan ice chunk spinning, a frost trail, a shard burst on the hit
//          b  Frost Comet    a round glowing ice comet with a long white tail, a snow puff on the hit
//          c  Crystal Star   a six-point ice star spinning fast, a star of ice spikes on the hit
//   ult    a  Ice Tornado    spiral arms of ice shards and snow spinning in rising rings
//          b  Frozen Vortex  a glowing whirlpool on the ground pulling white swirls inward
//          c  Crystal Storm  big ice crystals orbiting fast round a bright cyan core
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const ICE = '#9fe8ff', CYAN = '#3ad0ff', PALE = '#e4f8ff', DEEP = '#2a6ad0', WHITE = '#ffffff';
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c = CYAN) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function foesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(live); }
function areaFoesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(liveA); }
function freeze(w, t, src, s) { applyStatus(t, { freeze: s, source: src }); if (t.status && t.status.freeze > 0) { floatLabel(w, t, 'FROZEN', PALE); return true; } return false; }

// ---------------------------------------------------------------- the ice projectile
class IceShot extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a), T = this.age, rot = T * 18;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    if (this.look === 'b') {   // Frost Comet
      this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 26 * k + 6, PALE, 0.35 * k); });
      glow(ctx, x, y, 46, CYAN, 0.75); glow(ctx, x, y, 18, WHITE, 1);
    } else if (this.look === 'c') {   // Crystal Star
      this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 12 * k + 4, ICE, 0.4 * k); });
      glow(ctx, x, y, 40, CYAN, 0.7);
      ctx.fillStyle = PALE; ctx.beginPath();
      for (let i = 0; i < 12; i++) { const q = rot + i * TAU / 12, r = i % 2 ? 9 : 26; i ? ctx.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r) : ctx.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r); }
      ctx.closePath(); ctx.fill();
    } else {   // Ice Shard
      this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 14 * k + 4, ICE, 0.45 * k); });
      glow(ctx, x, y, 40, CYAN, 0.7);
      ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = ICE; ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(6, 12); ctx.lineTo(-18, 8); ctx.lineTo(-22, -6); ctx.lineTo(4, -14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = WHITE; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
  }
}
function shotHit(w, x, y, look) {
  impactFx(w, x, y, ICE, 1.1); w.fx.ring(x, y + 30, 8, 90, CYAN, 0.3, 6); w.fx.light(x, y, 220, CYAN, 0.35, 0.7);
  w.particles.burst('spark', x, y, look === 'c' ? 20 : 14, { colors: [WHITE, PALE, ICE], speed: 1.6 });
  if (look === 'b') w.particles.burst('holy', x, y, 8, { r: 26, colors: [WHITE, PALE, ICE] });
  if (look === 'c') spawnEffect(w, { x, y, life: 0.6, render(e, ctx) {
    const k = Math.min(1, e.t / 0.12), al = 1 - Math.max(0, (e.t - 0.3) / 0.3); ctx.save(); neon(ctx);
    for (let i = 0; i < 6; i++) { const q = i * TAU / 6; ctx.fillStyle = rgba(i % 2 ? PALE : ICE, 0.9 * al); ctx.beginPath(); ctx.moveTo(x + Math.cos(q + 0.2) * 10, y + Math.sin(q + 0.2) * 10); ctx.lineTo(x + Math.cos(q) * 55 * k, y + Math.sin(q) * 55 * k); ctx.lineTo(x + Math.cos(q - 0.2) * 10, y + Math.sin(q - 0.2) * 10); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  } });
}

// ---------------------------------------------------------------- the cyclone looks (x, y = centre, R = radius, a = fade, T = time)
const CYCLONE = {
  a: {   // Ice Tornado
    ground(ctx, x, y, R, a, T) { ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx); glow(ctx, 0, 0, R * 1.1, CYAN, 0.35 * a); ctx.strokeStyle = rgba(ICE, 0.8 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.restore(); },
    top(ctx, x, y, R, a, T) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      for (let j = 0; j < 6; j++) {   // rising rings, each smaller and faster
        const hh = j * 38, rr = R * (1 - j * 0.12), q0 = T * (4 + j);
        ctx.save(); ctx.translate(x, y - hh); ctx.scale(1, 0.35);
        for (let arm = 0; arm < 3; arm++) { ctx.strokeStyle = rgba(arm ? ICE : WHITE, 0.85 * a); ctx.lineWidth = 6 - j * 0.6; ctx.beginPath(); ctx.arc(0, 0, rr, q0 + arm * TAU / 3, q0 + arm * TAU / 3 + 1.4); ctx.stroke(); }
        ctx.restore();
      }
      for (let i = 0; i < 14; i++) { const q = T * 5 + i * TAU / 14, hh = (i * 23 + T * 80) % 220, rr = R * (1 - hh / 300); glow(ctx, x + Math.cos(q) * rr, y - hh + Math.sin(q) * rr * 0.35, 9, PALE, 0.9 * a); }
      ctx.restore();
    },
  },
  b: {   // Frozen Vortex
    ground(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      glow(ctx, 0, 0, R * 1.1, DEEP, 0.5 * a); glow(ctx, 0, 0, R * 0.4, CYAN, 0.6 * a);
      for (let arm = 0; arm < 5; arm++) { ctx.strokeStyle = rgba(arm % 2 ? WHITE : ICE, 0.85 * a); ctx.lineWidth = 6; ctx.beginPath();
        for (let i = 0; i <= 30; i++) { const u = i / 30, q = T * 3 + arm * TAU / 5 + u * 5, rr = R * (1 - u); i ? ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr) : ctx.moveTo(Math.cos(q) * rr, Math.sin(q) * rr); } ctx.stroke(); }
      ctx.restore();
    },
    top(ctx, x, y, R, a, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 10; i++) { const q = -T * 3 + i * TAU / 10, rr = R * (0.3 + ((T * 0.8 + i * 0.1) % 1) * 0.7); glow(ctx, x + Math.cos(q) * rr, y - 30 + Math.sin(q) * rr * SQ, 10, WHITE, 0.8 * a); } ctx.restore(); },
  },
  c: {   // Crystal Storm
    ground(ctx, x, y, R, a, T) { ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx); glow(ctx, 0, 0, R, CYAN, 0.3 * a); ctx.setLineDash([18, 12]); ctx.lineDashOffset = -T * 80; ctx.strokeStyle = rgba(PALE, 0.8 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R * 0.95, 0, TAU); ctx.stroke(); ctx.restore(); },
    top(ctx, x, y, R, a, T) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx); glow(ctx, x, y - 60, 70, CYAN, 0.7 * a); glow(ctx, x, y - 60, 24, WHITE, a);
      for (let i = 0; i < 8; i++) {
        const q = T * 4 + i * TAU / 8, rr = R * (0.55 + 0.25 * (i % 2)), cx = x + Math.cos(q) * rr, cy = y - 50 + Math.sin(q) * rr * SQ;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(q * 2); ctx.fillStyle = rgba(i % 2 ? PALE : ICE, 0.9 * a); ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(8, 0); ctx.lineTo(0, 18); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    },
  },
};

export const ABILITIES_GONGSUNGONG = {
  gongsungong_skill: { cast(world, p, aim) {
    const b = S(p).skill, look = ['a', 'b', 'c'].includes(b.style) ? b.style : 'a', a = aim.angle, m = handPos(p, a);
    const run = { hit: null, frozen: false };
    floatLabel(world, p, 'ICE LANCE', ICE); shout(p, 'ice', 0.7, 1.4);
    p.casting = Math.max(p.casting || 0, 0.25); p.facing = Math.cos(a) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.35;
    const pr = new IceShot({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, style: 'arrow', speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'ice', knockback: 30, life: b.range / b.speed, radius: 22, glow: 90, color: ICE, hitOpts: { isSkill: true },
      onHit(w, t, q) { run.hit = t; shotHit(w, q.x, q.y - q.z, look); if (rng.next() < b.chance) run.frozen = freeze(w, t, p, b.freeze); } });
    pr.look = look; world.add(pr);
    muzzleFx(world, m.x, m.y - m.z, a, ICE, 1.1);
    sfx(world, 'ice', p.x, { pitch: 1.3, vol: 0.6 });
    return run;
  } },

  gongsungong_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = CYCLONE[b.style] ? b.style : 'a';
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const R = b.r, run = { ticks: 0, hits: 0, rolled: new Set(), frozen: 0 };
    p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 2; p.poseT = 0.5;
    floatLabel(world, p, 'FROST CYCLONE', ICE); shout(p, 'cyclone', 1, 2, true);
    world.fx.ring(ax, ay, 20, R * 1.2, ICE, 0.5, 9); sfx(world, 'ice', ax, { pitch: 0.6, vol: 0.8 }); sfx(world, 'dash', ax, { pitch: 0.5, vol: 0.6 });
    let next = 0.2;
    return spawnEffect(world, { x: ax, y: ay, life: b.dur + 0.6, topLayer: true, data: run, update(e, w, dt) {
      if (e.t > b.dur) return;
      for (const f of foesOf(w, p)) {   // a light pull toward the centre
        const dx = ax - f.x, dy = ay - f.y, d = Math.hypot(dx, dy / SQ);
        if (d > R + (f.r || 0) || d < 8 || f.boss) continue;
        f.x += dx / d * b.pull * dt; f.y += dy / d * b.pull * dt * SQ;
      }
      while (e.t >= next && next <= b.dur) {
        next += b.tick; run.ticks++;
        for (const f of areaFoesOf(w, p)) {
          if (Math.hypot(f.x - ax, (f.y - ay) / SQ) > R + (f.r || 0)) continue;
          const d = dealDamage(w, f, b.dmg, { source: p, kind: 'ice', isUlt: true, crit: false, color: ICE, flash: 0.06, aoe: true });
          run.hits++;
          if (d > 0 && !run.rolled.has(f)) { run.rolled.add(f); if (rng.next() < b.chance && freeze(w, f, p, b.freeze)) run.frozen++; }
        }
        w.particles.burst('spark', ax + rng.range(-R, R) * 0.6, ay - 40, 6, { colors: [WHITE, PALE, ICE], speed: 1.4 });
        if (run.ticks % 2) sfx(w, 'ice', ax, { vol: 0.3, pitch: 1.2 + rng.next() * 0.3 });
      }
    }, ground(e, ctx, w) {
      const al = Math.min(1, e.t * 3, Math.max(0, (b.dur + 0.6 - e.t) / 0.6)); CYCLONE[look].ground(ctx, ax, ay, R * Math.min(1, 0.4 + e.t * 2), al, (w && w.time) || e.t);
    }, top(e, ctx, w) {
      const al = Math.min(1, e.t * 3, Math.max(0, (b.dur + 0.6 - e.t) / 0.6)); CYCLONE[look].top(ctx, ax, ay, R * Math.min(1, 0.4 + e.t * 2), al, (w && w.time) || e.t);
    }, lights(e, L) { L.add(ax, ay - 50, R * 1.8, { color: CYAN, intensity: 0.55, glow: 0.35 }); } });
  } },
};
