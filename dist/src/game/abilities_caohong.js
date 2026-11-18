// CAO HONG (C065, class archer, code AC; MyTeam Warlords 2026-10-26). Art = c025_sunce #6 (assets/src/c065_caohong/install_ch_hero.py).
// User kit: "สกิลโจมตีด้วยธนูไฟ 5 ดอกสาดกระจายออกไป ใครโดนจะติดไฟไหม้ 100% อัลติ ยิงสหิลหมู่ธนูไฟลงพื้น สวยๆ ออร่าไฟๆ มีโอกาสติดไฟไหม้ 30%".
//   basic          archer_basic (Arrow Shot), his own basic stats
//   caohong_skill  Fire Fan Volley   `arrows` (5) flaming arrows fan out over `spread` (deg) along the aim, range `range`: each one hits the first
//                                    foe in its way for dmg and ALWAYS sets it on fire (BURN +1 level per arrow)
//   caohong_ult    Rain of Fire      (ultTarget) a fire circle (r) blazes at the aim (<= reach) and `waves` waves of fire arrows rain into it,
//                                    `gap` s apart: every wave hits every foe inside for dmg, each hit `chance` (30%) to BURN (+1 level)
// Looks (stats.skill.style / stats.ult.style, 3 each)
//   skill  a  Blaze Arrows   orange-red flame arrows with ember trails
//          b  Phoenix Plume  gold arrows with a flame-feather tail
//          c  Blue Inferno   blue-white hot flame arrows
//   ult    a  Fire Ring      a blazing ring on the ground, flame tongues licking up, red arrows falling
//          b  Sun Seal       a gold sun-seal circle with rays, golden fire arrows
//          c  Ember Storm    a dark-red ember field, swirling sparks, crimson arrows
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos } from './abilities_fx.js';
import { foesNearA } from './abilities_bomber_job.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, DEG = Math.PI / 180, WHITE = '#ffffff';
const SKL = {
  a: { c: '#ff5a1a', c2: '#ffb03a' },
  b: { c: '#ffb000', c2: '#fff08a', plume: true },
  c: { c: '#3a8aff', c2: '#d0f4ff' },
};
const ULT = {
  a: { c: '#ff4a1a', c2: '#ffb03a', c3: '#ffe08a' },
  b: { c: '#ffb000', c2: '#ffe45a', c3: '#fffbe0', rays: true },
  c: { c: '#c81a1a', c2: '#ff6a3a', c3: '#ffc08a', swirl: true },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** One fire arrow at (x, y) heading along angle a, length L (screen space). */
function fireArrow(ctx, x, y, a, len, c, c2, plume, k = 1) {
  const ca = Math.cos(a), sa = Math.sin(a);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, c);
  glow(ctx, x, y, 22, c, 0.7 * k);
  ctx.strokeStyle = rgba(c, 0.9 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x - ca * len * 1.6, y - sa * len * 1.6); ctx.lineTo(x, y); ctx.stroke();   // flame tail
  ctx.strokeStyle = rgba(c2, k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - ca * len, y - sa * len); ctx.lineTo(x, y); ctx.stroke();   // shaft
  ctx.fillStyle = rgba(WHITE, k); ctx.beginPath(); ctx.moveTo(x + ca * 10, y + sa * 10); ctx.lineTo(x - sa * 5, y + ca * 5); ctx.lineTo(x + sa * 5, y - ca * 5); ctx.closePath(); ctx.fill();   // head
  if (plume) for (const s of [-1, 1]) { ctx.fillStyle = rgba(c2, 0.8 * k); ctx.beginPath(); ctx.ellipse(x - ca * len - sa * s * 8, y - sa * len + ca * s * 8, 12, 4, a + s * 0.5, 0, TAU); ctx.fill(); }
  ctx.restore();
}
/** A SOLID glowing arrow (user 2026-10-26: "อัลติไม่ออกมาเป็นลูกธนู ออกแค่แสงๆ"): wooden shaft, steel head, feather fletching, flame
 *  glow round the head. (x, y) = the tip; a = heading; len = shaft length; k = alpha; buried = how much of the tip is in the ground. */
function solidArrow(ctx, x, y, a, len, c, c2, k = 1, buried = 0) {
  const ca = Math.cos(a), sa = Math.sin(a), tx = x - ca * buried, ty = y - sa * buried;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, tx, ty, 26, c, 0.6 * k); glow(ctx, tx - ca * len * 0.5, ty - sa * len * 0.5, 18, c2, 0.3 * k);
  ctx.strokeStyle = rgba(c, 0.55 * k); ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx - ca * len * 1.5, ty - sa * len * 1.5); ctx.lineTo(tx, ty); ctx.stroke();   // flame trail
  ctx.restore();
  ctx.save(); ctx.globalAlpha = k; ctx.lineCap = 'round';
  ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(tx - ca * len, ty - sa * len); ctx.lineTo(tx, ty); ctx.stroke();   // shaft outline
  ctx.strokeStyle = '#c8904a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(tx - ca * len, ty - sa * len); ctx.lineTo(tx, ty); ctx.stroke();   // wooden shaft
  for (const sd of [-1, 1]) {   // fletching
    ctx.fillStyle = sd > 0 ? c2 : WHITE; ctx.beginPath(); const fx = tx - ca * len, fy = ty - sa * len;
    ctx.moveTo(fx + ca * 12, fy + sa * 12); ctx.lineTo(fx - sa * sd * 7 - ca * 2, fy + ca * sd * 7 - sa * 2); ctx.lineTo(fx - ca * 4, fy - sa * 4); ctx.closePath(); ctx.fill();
  }
  if (buried < 6) { ctx.fillStyle = '#e8eef8'; ctx.strokeStyle = '#2a2a3a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(tx + ca * 10, ty + sa * 10); ctx.lineTo(tx - sa * 5, ty + ca * 5); ctx.lineTo(tx + sa * 5, ty - ca * 5); ctx.closePath(); ctx.fill(); ctx.stroke(); }   // steel head
  ctx.restore();
}
function burn(w, t, src) { applyStatus(t, { burn: { dps: 0, dur: 0 }, source: src }); }

class FireArrow extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const L = this.look, a = Math.atan2(this.vy, this.vx);
    this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 10 * k + 3, L.c, 0.45 * k); });
    fireArrow(ctx, this.x, this.y - this.z, a, 26, L.c, L.c2, L.plume);
  }
}

export const ABILITIES_CAOHONG = {
  caohong_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = SKL[b.style] || SKL.a, a0 = aim.angle, m = handPos(p, a0);
    p.facing = Math.cos(a0) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.3;
    floatLabel(world, p, 'FIRE FAN VOLLEY', L.c); shout(p, 'volley', 0.6, 1.4);
    const run = { hits: 0, burned: new Set() };
    for (let i = 0; i < b.arrows; i++) {
      const a = a0 + (i - (b.arrows - 1) / 2) * (b.spread * DEG / Math.max(1, b.arrows - 1));
      const pr = new FireArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, style: 'arrow', speed: b.speed, dmg: b.dmg, pierce: 0,
        kind: 'fire', knockback: 30, life: b.range / b.speed, radius: 18, glow: 70, color: L.c, hitOpts: { isSkill: true },
        onHit(w, t, q) { run.hits++; burn(w, t, p); run.burned.add(t); impactFx(w, q.x, q.y - q.z, L.c, 1); w.particles.burst('ember', q.x, q.y - q.z, 8, { r: 14, speed: 1.4 }); } });
      pr.look = L; world.add(pr);
    }
    world.fx.light(m.x, m.y - m.z, 240, L.c, 0.5, 0.5);
    sfx(world, 'slash', p.x, { pitch: 1.4, vol: 0.5 }); sfx(world, 'fire', p.x, { vol: 0.5 });
    return run;
  } },

  caohong_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = ULT[b.style] || ULT.a, look = ULT[b.style] ? b.style : 'a';
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 3; p.poseT = 0.5;
    floatLabel(world, p, 'RAIN OF FIRE', L.c); shout(p, 'rain', 1, 2, true);
    const m = handPos(p, -Math.PI / 2);
    // the signal arrow streaks up into the sky
    spawnEffect(world, { x: m.x, y: m.y, life: 0.35, topLayer: true, top(e, ctx) { const u = e.t / 0.35; fireArrow(ctx, m.x, m.y - m.z - u * 400, -Math.PI / 2, 30, L.c, L.c2, false, 1 - u * 0.5); } });
    sfx(world, 'slash', p.x, { pitch: 1.2, vol: 0.5 });
    const R = b.r, run = { waves: 0, hits: 0, burned: new Set(), rolls: 0 };
    const falling = [], stuck = [];
    let next = b.delay;
    return spawnEffect(world, { x: ax, y: ay, life: b.delay + b.waves * b.gap + 0.8, topLayer: true, data: run, update(e, w, dt) {
      // keep a few arrows falling all the time (visual), each wave = one damage tick
      if (e.t > b.delay * 0.6 && e.t < b.delay + b.waves * b.gap) for (let i = 0; i < 3; i++) if (Math.random() < 0.7) { const q = Math.random() * TAU, d = Math.sqrt(Math.random()) * R; falling.push({ x: ax + Math.cos(q) * d, y: ay + Math.sin(q) * d * SQ, t: 0, T: 0.35 + Math.random() * 0.15 }); }
      for (const f of falling) f.t += dt;
      while (falling.length && falling[0].t > falling[0].T) { const f = falling.shift(); stuck.push({ x: f.x, y: f.y, tilt: 0.25 * (Math.random() - 0.5), born: e.t }); if (stuck.length > 40) stuck.shift(); if (Math.random() < 0.5) w.particles.emit('ember', f.x, f.y - 4, { n: 1, size: 1 }); }
      while (e.t >= next && run.waves < b.waves) {
        next += b.gap; run.waves++;
        for (const f of foesNearA(w, p, ax, ay, R)) {   // AREA arrow rain (stealth rule: hits + reveals vanish-hidden heroes)
          dealDamage(w, f, b.dmg, { source: p, kind: 'fire', isUlt: true, crit: false, color: L.c, flash: 0.05, aoe: true });
          run.hits++; run.rolls++;
          if (live(f) && rng.next() < b.chance) { burn(w, f, p); run.burned.add(f); }
        }
        w.particles.burst('ember', ax + (Math.random() - 0.5) * R, ay, 6, { r: 20, speed: 1.2 });
        if (run.waves % 2) sfx(w, 'fire', ax, { vol: 0.3, pitch: 0.9 + Math.random() * 0.3 });
      }
    }, ground(e, ctx, w) {
      const al = Math.min(1, e.t * 3, Math.max(0, (e.life - e.t) / 0.6)), T = (w && w.time) || e.t, rr = R * Math.min(1, 0.4 + e.t * 2);
      ctx.save(); ctx.translate(ax, ay); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      glow(ctx, 0, 0, rr * 1.15, L.c, 0.45 * al); glow(ctx, 0, 0, rr * 0.5, L.c2, 0.35 * al);
      ctx.strokeStyle = rgba(L.c2, 0.9 * al); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
      if (L.rays) for (let i = 0; i < 12; i++) { const q = T * 0.6 + i * TAU / 12; ctx.strokeStyle = rgba(L.c3, 0.7 * al); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(Math.cos(q) * rr * 0.3, Math.sin(q) * rr * 0.3); ctx.lineTo(Math.cos(q) * rr * 0.95, Math.sin(q) * rr * 0.95); ctx.stroke(); }
      if (L.swirl) for (let i = 0; i < 4; i++) { ctx.strokeStyle = rgba(L.c2, 0.7 * al); ctx.lineWidth = 4; ctx.beginPath(); for (let j = 0; j <= 20; j++) { const u = j / 20, q = T * 2 + i * TAU / 4 + u * 3, r = rr * (1 - u); j ? ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r) : ctx.moveTo(Math.cos(q) * r, Math.sin(q) * r); } ctx.stroke(); }
      ctx.restore();
    }, top(e, ctx, w) {
      const al = Math.min(1, e.t * 3, Math.max(0, (e.life - e.t) / 0.6)), T = (w && w.time) || e.t, rr = R * Math.min(1, 0.4 + e.t * 2);
      // flame tongues licking up along the ring
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) { const q = i * TAU / 14, fh = 26 + 18 * Math.sin(T * 9 + i * 1.7); glow(ctx, ax + Math.cos(q) * rr, ay + Math.sin(q) * rr * SQ - fh * 0.5, 12, i % 2 ? L.c : L.c2, 0.6 * al); }
      ctx.restore();
      // arrows stuck in the ground (drawn by depth), then the falling ones
      for (const a of stuck.slice().sort((A, B) => A.y - B.y)) solidArrow(ctx, a.x, a.y, Math.PI / 2 + a.tilt, 34, L.c, L.c2, al * Math.min(1, (e.t - a.born) * 8 + 0.6), 8);
      for (const f of falling) { const u = f.t / f.T; solidArrow(ctx, f.x, f.y - (1 - u) * 280, Math.PI / 2 + 0.15, 34, L.c, L.c2, al); }
    }, lights(e, Lt) { Lt.add(ax, ay - 30, R * 2, { color: L.c, intensity: 0.6, glow: 0.35 }); } });
  } },
};
