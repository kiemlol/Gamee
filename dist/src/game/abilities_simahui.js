// SIMA HUI สุมาเต็กโช (C098, class mage = AD, gold staff with a silver mirror disc + red gem; MyTeam Warlords 2026-10-31). Art = design
// c098_simahui #2. User kit: "สกิลและอัลติเหมือน INVO เดิม แต่เอฟเฟกต์ใหม่" -> the SAME mechanics + numbers as the removed hero Invo
// (abilities_invo_zen.js invo_skill / invo_ult, NOT modified - the logic is copied here) with NEW visuals: the 'Water Mirror' sage, mirror /
// water-reflection, red-gold-crimson, silver mirror disc, ink-and-light.
//   simahui_basic  Mirror Glint      a small silver mirror shard with a crimson rim (HeroProjectile) -> `dmg` magic.
//   simahui_skill  Water Mirror Wave a crescent wave of mirror-light travels FORWARD (len px at `speed` px/s, `width` wide); every foe it reaches
//                                    takes `dmg` (isSkill) once, is STUNNED `stun` s (applyStatus: ccResist shortens it) and is pushed BACKWARD
//                                    SLOWLY along the wave for that time (`push` px over the full stun; a shorter stun = a shorter push).
//                                    Pushed foes carry t._smhPushUntil (the ult combo + the bot read it).
//   simahui_ult    Mirror Star       a star falls from the sky onto the aim point (`fall` s, aim clamped to `reach`): impact r, `dmg` (isUlt)
//                                    + burn; then it ROLLS rollLen px in the cast direction over rollDur s: every foe it rolls over (hitR)
//                                    takes rollDmg + burn (once per hitCd s while touching). Every contact sets the burn timer to burnDur again.
//   Trait Mirror's Insight            his hits deal +trait.buff damage to foes that are stunned or burning (KIT_HOOKS.outgoing.simahui, not DoT).
// SKILL looks (stats.skill.style): a Water Mirror (default)  b Crimson Moon  c Ink Moon   (SMH_LOOK: crescent colours + ground trail kind)
// ULT designs (stats.ult.style, independent of the skill look) - same mechanics, three DIFFERENT drawings (SMH_ULT):
//   a Crimson Comet     a molten red-gold comet with a long flame tail and a flame corona crashes, then rolls on trailing crimson fire
//   b Mirror Moon       a great silver mirror disc (gold rim, red gem) spins down in a pillar of moonlight, shatters into light shards on impact,
//                       then rolls on as a spinning mirror WHEEL with afterimages over a shimmering silver-water trail
//   c Ink Phoenix Star  a five-point star of black ink rimmed in crimson flame with two phoenix flame wings dives down, splashes ink on impact,
//                       then rolls on as a spinning ink star leaving a brush-stroke trail of ink licked by red flames
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { hitCircle, applyStatus, targetsFor, KIT_HOOKS, areaFoe } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';

const TAU = Math.PI * 2, WHITE = '#ffffff';
// tuning copied from Invo's kit_tuning (group_g.js invo): cast locks, wave start / hit depth, basic fan + hit radius
const K = { skLock: 0.25, spawnFwd: 30, backTol: 40, ultLock: 0.4, fanDeg: 10, projR: 14 };
//   c = saturated main colour, g = glow, h = white-hot highlight, body = crescent body, edge = rim, solid = dark under-layer, trail = ground trail kind
export const SMH_LOOK = {
  a: { name: 'Water Mirror', body: '#e8f2ff', c: '#e8202a', g: '#9fd8ff', h: '#ffffff', edge: '#ffc840', solid: '#3a0610', trail: 'ripple', spark: ['#ffffff', '#9fd8ff', '#ffc840', '#e8202a'] },
  b: { name: 'Crimson Moon', body: '#ff4a3a', c: '#c80a1e', g: '#ff7a3a', h: '#fff2c0', edge: '#ffd040', solid: '#4a0408', trail: 'ember', spark: ['#fff2c0', '#ffd040', '#ff7a3a', '#ff2a2a'] },
  c: { name: 'Ink Moon', body: '#1a1018', c: '#d81a2a', g: '#ff5a3a', h: '#fff0d0', edge: '#ffc840', solid: '#0a0408', trail: 'ink', spark: ['#fff0d0', '#ffc840', '#ff5a3a', '#d81a2a'] },
};
export const SMH_ULT = {
  a: { name: 'Crimson Comet', kind: 'comet', c: '#ff3a1a', g: '#ff8a2a', h: '#fff2c0', edge: '#ffd040', solid: '#3a0606', rock: '#5a0c08', spark: ['#ffffff', '#ffd040', '#ff8a2a', '#ff3a1a'] },
  b: { name: 'Mirror Moon', kind: 'mirror', c: '#e8202a', g: '#9fd8ff', h: '#ffffff', edge: '#ffc840', solid: '#0e1630', rock: '#c8d4e8', spark: ['#ffffff', '#cfe8ff', '#9fd8ff', '#ffc840'] },
  c: { name: 'Ink Phoenix Star', kind: 'ink', c: '#e8102a', g: '#ff6a2a', h: '#fff0d0', edge: '#ffc840', solid: '#0a0406', rock: '#140a10', spark: ['#fff0d0', '#ffc840', '#ff6a2a', '#e8102a'] },
};
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const lookOf = (s) => SMH_LOOK[s] || SMH_LOOK.a;
const ultOf = (s) => SMH_ULT[s] || SMH_ULT.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function clampReach(p, aim, reach) {
  let ax = aim.x, ay = aim.y;
  const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy);
  if (d > reach) { ax = p.x + dx / d * reach; ay = p.y + dy / d * reach; }
  return [ax, ay];
}
const foesOf = (w, p) => targetsFor(w, p.team || 'player');

// trait Mirror's Insight: +buff on his hits against foes that are stunned or burning (never DoT ticks) - Invo's Moonlit Hymn rule
KIT_HOOKS.outgoing.simahui = (world, src, target, dmg, opts) => {
  const T = src && src.hero && src.hero.trait, s = target && target.status;
  if (!T || T.id !== 'smh_mirror_insight' || opts.isDot || !s) return dmg;
  return s.stun > 0 || (s.burn && s.burn.t > 0) ? dmg * (1 + (T.buff || 0.15)) : dmg;
};

// ================================================================================================== drawing helpers
/** Crescent path facing +x, radius r (horns back toward -x). */
function crescentPath(ctx, r, thick = 0.55) {
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI * 0.62, Math.PI * 0.62, false);
  ctx.arc(-r * thick, 0, r * 0.95, Math.PI * 0.5, -Math.PI * 0.5, true);
  ctx.closePath();
}
/** The skill's crescent wave at (x, y) heading `ang`, radius R, look L, alpha k. Solid under-layers + body + glow + white rim. */
function drawWave(ctx, x, y, R, ang, L, k, T, flat = true) {
  if (k <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); if (flat) ctx.scale(1.35, 0.6); else ctx.scale(0.55, 1); ctx.lineJoin = 'round';   // flat (user 2026-10-31): the crescent LIES on the ground like a horizontal ink slash
  const wob = Math.sin(T * 9) * 0.03; ctx.rotate(wob);
  // back glow (lighter) first so the solid shape sits on it
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 0, 0, R * 1.9, L.g, 0.4 * k); glow(ctx, R * 0.4, 0, R * 0.9, L.c, 0.3 * k);
  // SOLID dark under-crescent (reads on snow), then a saturated rim crescent, then the body
  ctx.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.scale(1.18, 1.12); crescentPath(ctx, R); ctx.fillStyle = rgba(L.solid, 0.85 * k); ctx.fill(); ctx.restore();
  ctx.save(); ctx.scale(1.08, 1.05); crescentPath(ctx, R); ctx.fillStyle = rgba(L.c, 0.95 * k); ctx.fill(); ctx.restore();
  crescentPath(ctx, R * 0.97, 0.62); ctx.fillStyle = rgba(L.body, 0.95 * k); ctx.fill();
  if (L.trail === 'ripple') {   // mirror sheen: diagonal light streaks across a silver face + a red gem at the crescent's heart
    ctx.save(); crescentPath(ctx, R * 0.97, 0.62); ctx.clip();
    ctx.strokeStyle = rgba('#b8d0ec', 0.8 * k); ctx.lineWidth = R * 0.08;
    for (let i = -2; i <= 2; i++) { const o = i * R * 0.35 + ((T * 120) % (R * 0.35)); ctx.beginPath(); ctx.moveTo(o - R, -R); ctx.lineTo(o + R * 0.2, R); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = rgba(L.solid, k); ctx.beginPath(); ctx.arc(R * 0.62, 0, R * 0.13, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(L.c, k); ctx.beginPath(); ctx.arc(R * 0.62, 0, R * 0.09, 0, TAU); ctx.fill();
  } else if (L.trail === 'ember') {   // a golden inner crescent + hot white edge
    ctx.save(); ctx.translate(R * 0.12, 0); crescentPath(ctx, R * 0.78, 0.6); ctx.fillStyle = rgba(L.edge, 0.85 * k); ctx.fill(); ctx.restore();
  } else {   // ink: rough brush bristle lines through the black body, a crimson flame edge
    ctx.save(); crescentPath(ctx, R * 0.97, 0.62); ctx.clip();
    ctx.strokeStyle = rgba('#3a2a34', 0.9 * k); ctx.lineWidth = 2;
    for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.arc(-R * 0.1, 0, R * (0.8 + i * 0.025), -1.1, 1.1); ctx.stroke(); }
    ctx.restore();
  }
  ctx.strokeStyle = rgba(L.edge, k); ctx.lineWidth = Math.max(2, R * 0.05); ctx.beginPath(); ctx.arc(0, 0, R * 1.02, -Math.PI * 0.6, Math.PI * 0.6); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(L.h, 0.95 * k); ctx.lineWidth = Math.max(1.5, R * 0.03); ctx.beginPath(); ctx.arc(0, 0, R * 1.06, -Math.PI * 0.55, Math.PI * 0.55); ctx.stroke();
  glow(ctx, R * 0.9, 0, R * 0.5, L.h, 0.45 * k);
  if (L.trail === 'ink') { glow(ctx, R * 0.9, 0, R * 0.8, L.c, 0.55 * k); }
  ctx.restore();
}
/** A small mirror disc (silver face, gold rim, red gem), squashed by sx (0..1 = turned away), at (x, y), radius r. */
function mirrorDisc(ctx, x, y, r, sx, rot, D, a = 1, T = 0) {
  if (a <= 0.01 || r < 1) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(Math.max(0.08, Math.abs(sx)), 1);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(D.solid, 0.9 * a); ctx.beginPath(); ctx.arc(0, 0, r * 1.16, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(D.edge, a); ctx.beginPath(); ctx.arc(0, 0, r * 1.06, 0, TAU); ctx.fill();
  try {
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, rgba('#ffffff', a)); g.addColorStop(0.45, rgba('#c8d8ee', a)); g.addColorStop(0.55, rgba('#8aa4c8', a)); g.addColorStop(1, rgba('#e8f2ff', a));
    ctx.fillStyle = g;
  } catch (err) { ctx.fillStyle = rgba('#d8e4f4', a); }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, TAU); ctx.clip();   // moving reflection streak
  const o = ((T * 2) % 2 - 1) * r * 1.6; ctx.fillStyle = rgba('#ffffff', 0.75 * a); ctx.beginPath(); ctx.moveTo(o - r * 0.3, -r); ctx.lineTo(o + r * 0.05, -r); ctx.lineTo(o + r * 0.35 - r * 0.5, r); ctx.lineTo(o - r * 0.6, r); ctx.fill();
  ctx.restore();
  ctx.fillStyle = rgba(D.solid, a); ctx.beginPath(); ctx.arc(0, 0, r * 0.26, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(D.c, a); ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 0, 0, r * 0.6, D.c, 0.6 * a); glow(ctx, -r * 0.06, -r * 0.08, r * 0.14, WHITE, a);
  ctx.strokeStyle = rgba(D.h, 0.7 * a); ctx.lineWidth = Math.max(1, r * 0.05); ctx.beginPath(); ctx.arc(0, 0, r * 1.1, 0, TAU); ctx.stroke();
  ctx.restore();
}
/** Five-point star path at (0, 0), outer r. */
function starPath(ctx, r, inner = 0.45) {
  ctx.beginPath();
  for (let j = 0; j < 10; j++) { const b = -Math.PI / 2 + j * Math.PI / 5, rr = j % 2 ? r * inner : r; ctx.lineTo(Math.cos(b) * rr, Math.sin(b) * rr); }
  ctx.closePath();
}

// ================================================================================================== basic: Mirror Glint
class MirrorGlint extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const L = this.look, x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), T = this.age * 10 + this.seed;
    const tr = []; this._trail((tx, ty, k) => tr.push([tx, ty, k]));
    ctx.save(); ctx.lineCap = 'round';
    if (tr.length > 1) {
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.5); ctx.lineWidth = 9; ctx.beginPath(); tr.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = rgba(L.c, 0.8); ctx.lineWidth = 5; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.g, 0.6); ctx.lineWidth = 8; ctx.stroke();
    }
    glow(ctx, x, y, 46, L.g, 0.55); glow(ctx, x, y, 20, L.h, 0.5);
    ctx.translate(x, y); ctx.rotate(a);
    ctx.save(); ctx.scale(0.8, 1); ctx.globalCompositeOperation = 'source-over';
    crescentPath(ctx, 15); ctx.fillStyle = rgba(L.solid, 0.9); ctx.fill();
    ctx.save(); ctx.scale(0.9, 0.9); crescentPath(ctx, 15, 0.6); ctx.fillStyle = rgba(L.body, 1); ctx.fill(); ctx.restore();
    ctx.strokeStyle = rgba(L.edge, 1); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 14, -1.8, 1.8); ctx.stroke();
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.h, 0.9); ctx.beginPath(); ctx.arc(9 + Math.sin(T) * 1.5, 0, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }
}
function basic(world, p, aim) {
  const b = S(p).basic, L = lookOf((S(p).skill || {}).style), n = p.stats.projectiles || 1, fan = (n - 1) * K.fanDeg * Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
    const pr = new MirrorGlint({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'holy', life: b.range / b.speed, radius: K.projR, glow: 100, color: L.c, homing: b.homing || 0, homingRange: b.range,
      onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, L.g, 0.75); w.particles.burst('spark', q.x, q.y - q.z, 6, { colors: L.spark, speed: 0.9 }); } });
    pr.look = L; world.add(pr);
  }
  const m = handPos(p, aim.angle);
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.g, 0.6);
  sfx(world, 'holy', p.x, { vol: 0.3, pitch: 1.8 + Math.random() * 0.15 });
}

// ================================================================================================== skill: Water Mirror Wave
function smhPush(w, t, dx, dy, v, dur) {
  t._smhPush = { dx, dy, v, until: w.time + dur };
  t._smhPushUntil = w.time + dur;
}
function skill(world, p, aim) {
  const b = S(p).skill, L = lookOf(b.style), h = p.height || 108;
  const ang = aim.angle, ca = Math.cos(ang), sa = Math.sin(ang), x0 = p.x + ca * K.spawnFwd, y0 = p.y + sa * K.spawnFwd;
  const travel = b.len / b.speed, pushV = b.push / Math.max(0.1, b.stun);
  p.casting = Math.max(p.casting || 0, K.skLock);
  p.poseF = 3; p.poseT = 0.45;
  floatLabel(world, p, 'WATER MIRROR WAVE', L.h); shout(p, 'wave', 0.55, 1.5);
  world.fx.light(p.x, p.y - h * 0.6, 260, L.g, 0.45, 0.8);
  world.fx.ring(p.x, p.y, 10, 110, L.solid, 0.35, 8); world.fx.ring(p.x, p.y, 10, 100, L.g, 0.35, 4);
  sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.5 }); sfx(world, 'swing', p.x, { pitch: 0.7, vol: 0.45 });
  const run = { hit: new Set(), pushed: [], stuns: [] };
  return spawnEffect(world, { x: x0, y: y0, life: travel + b.stun + 0.6, topLayer: true, data: { front: 0, hit: run.hit, pushed: run.pushed, drops: [], lastDrop: -99, run }, update(e, w, dt) {
    const d = e.data, prev = d.front;
    d.front = Math.min(b.len, b.speed * e.t);
    if (e.t <= travel + 0.05) {
      e.x = x0 + ca * d.front; e.y = y0 + sa * d.front;
      if (d.front - d.lastDrop > 46) { d.lastDrop = d.front; d.drops.push({ x: e.x, y: e.y, t: e.t, s: rng.range(-1, 1) }); }
      for (const t of foesOf(w, p)) {
        if (!liveA(t) || d.hit.has(t)) continue;   // the wave = AREA (hitCircle adds aoe)
        const ox = t.x - x0, oy = t.y - y0, u = ox * ca + oy * sa, perp = Math.abs(ox * -sa + oy * ca), r = t.r || 16;
        if (u < prev - K.backTol - r || u > d.front + r || perp > b.width / 2 + r) continue;
        d.hit.add(t);
        const hs = hitCircle(w, p, t.x, t.y, 1, b.dmg, { isSkill: true, kind: 'holy', color: L.c, flash: 0.12, filter: (q) => q === t });
        if (!hs.length || gone(t) || t._killed) continue;
        applyStatus(t, { stun: b.stun });
        const st = t.status && t.status.stun > 0 ? t.status.stun : 0;
        run.stuns.push(st);
        if (st > 0) {
          if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w);
          smhPush(w, t, ca, sa, pushV, st);
          d.pushed.push(t);
          floatLabel(w, t, 'MIRRORED', L.h);
        }
        w.particles.burst('spark', t.x, hy(t), 8, { colors: L.spark, speed: 1.2 });
      }
    }
    // the slow push: foes slide backward along the wave direction and cannot act while it lasts
    for (const t of d.pushed) {
      const P = t._smhPush;
      if (!P || P.until <= w.time || !live(t)) continue;
      t.x += P.dx * P.v * dt; t.y += P.dy * P.v * dt;
      if (t.status) { t.status.stun = Math.max(t.status.stun, P.until - w.time); if (t.status.knock) { t.status.knock.x = 0; t.status.knock.y = 0; } }
      if (Math.random() < dt * 14) w.particles.emit('spark', t.x + rng.range(-1, 1) * (t.r || 16), hy(t), { n: 1, speed: 0.3, colors: L.spark });
    }
  }, ground(e, ctx, w) {
    // the wave's ground trail: a solid-backed band under the wave + look-specific marks that fade
    const d = e.data, T = (w && w.time) || e.t;
    ctx.save(); ctx.lineCap = 'round';
    for (const q of d.drops) {
      const age = e.t - q.t, f = Math.max(0, 1 - age / 1.4); if (f <= 0) continue;
      if (L.trail === 'ripple') {   // water-mirror ripples: expanding rings, solid + glow
        const rr = 30 + age * 70;
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.45 * f); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(q.x, q.y, rr, rr * 0.4, 0, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.g, 0.8 * f); ctx.lineWidth = 2.5; ctx.stroke();
        ctx.strokeStyle = rgba(L.h, 0.5 * f); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(q.x, q.y, rr * 0.6, rr * 0.24, 0, 0, TAU); ctx.stroke();
      } else if (L.trail === 'ember') {   // a glowing crimson scorch with gold embers
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.4 * f); ctx.beginPath(); ctx.ellipse(q.x, q.y, 46, 18, 0, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, q.x, q.y, 50, L.c, 0.5 * f);
        for (let i = 0; i < 3; i++) glow(ctx, q.x + Math.sin(i * 2.1 + q.s * 5) * 30, q.y + Math.cos(i * 1.7 + q.s) * 10 - age * 30 * (i + 1) * 0.4, 8, L.edge, f * (0.6 + 0.4 * Math.sin(T * 12 + i)));
      } else {   // ink blots splashed on the ground with a crimson glow rim
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.body, 0.75 * f);
        for (let i = 0; i < 4; i++) { const a0 = q.s * 3 + i * 1.6, rr = 8 + ((i * 7 + 3) % 11); ctx.beginPath(); ctx.ellipse(q.x + Math.cos(a0) * 26, q.y + Math.sin(a0) * 9, rr, rr * 0.45, 0, 0, TAU); ctx.fill(); }
        ctx.beginPath(); ctx.ellipse(q.x, q.y, 22, 9, 0, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.6 * f); ctx.lineWidth = 2; ctx.stroke();
      }
    }
    for (const t of d.pushed) {   // a small flat crescent at the feet of every pushed foe, on the caster side (under the sprite)
      const P = t._smhPush; if (!P || P.until <= ((w && w.time) || 0) || !live(t)) continue;
      drawWave(ctx, t.x - P.dx * ((t.r || 16) + 14), t.y, Math.max(22, (t.height || 80) * 0.32), Math.atan2(P.dy, P.dx), L, 0.85, T);
    }
    if (e.t < travel + 0.25) {   // a solid band under the wave front (it reads on snow)
      const k = e.t < travel ? Math.min(1, e.t * 8) : 1 - (e.t - travel) / 0.25, fx = x0 + ca * d.front, fy = y0 + sa * d.front;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.35 * k); ctx.beginPath(); ctx.ellipse(fx, fy, b.width * 0.35, b.width * 0.5 * 0.45, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, fx, fy, b.width * 0.6, L.g, 0.35 * k);
    }
    ctx.restore();
  }, render(e, ctx, w) {
    const d = e.data, T = (w && w.time) || e.t;
    if (e.t < travel + 0.25) {
      const k = e.t < travel ? Math.min(1, e.t * 8) : 1 - (e.t - travel) / 0.25;
      const fx = x0 + ca * d.front, fy = y0 + sa * d.front - 14, R = b.width * 0.62;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 5; i++) {   // afterimage crescents behind the wave (mirror reflections)
        const back = d.front - i * 40; if (back < 0) break;
        glow(ctx, x0 + ca * back, y0 + sa * back - 14, R * (0.9 - i * 0.1), i % 2 ? L.g : L.c, 0.16 * k * (1 - i / 6));
      }
      ctx.restore();
      { const bl = Math.min(d.front, 260), bx = x0 + ca * (d.front - bl), by = y0 + sa * (d.front - bl) - 14;
        ctx.save(); ctx.lineCap = 'round';
        for (const [lw, col, al, mode] of [[R * 0.5, L.solid, 0.55, 'source-over'], [R * 0.3, L.c, 0.8, 'source-over'], [R * 0.14, L.body, 0.9, 'source-over'], [R * 0.4, L.g, 0.35, 'lighter']]) {
          ctx.globalCompositeOperation = mode; ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = lw;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(fx - ca * R * 0.3, fy - sa * R * 0.3); ctx.stroke();
        }
        ctx.restore(); }
      for (let i = 2; i >= 1; i--) { const back = d.front - i * 34; if (back > 0) drawWave(ctx, x0 + ca * back, y0 + sa * back - 14, R * (1 - i * 0.12), ang, L, k * (0.32 - i * 0.1), T); }
      drawWave(ctx, fx, fy, R, ang, L, k, T);
    }
    // a mirror mark on every foe still being pushed: solid ring + glow + a small crescent pressing on it
    const now = (w && w.time) || 0;
    for (const t of d.pushed) {
      const P = t._smhPush;
      if (!P || P.until <= now || !live(t)) continue;
      const hh = t.height || 80, cx = t.x, cy = t.y - hh * 0.5, rr = Math.max(34, hh * 0.55);
      ctx.save();
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.7); ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(t.x, t.y, rr, rr * 0.38, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(L.c, 0.95); ctx.lineWidth = 3.5; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.g, 0.8); ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const a0 = T * 3 + i * TAU / 3; ctx.beginPath(); ctx.ellipse(t.x, t.y, rr * 1.15, rr * 0.44, 0, a0, a0 + 1.2); ctx.stroke(); }
      glow(ctx, cx, cy, Math.max(40, hh * 0.7), L.g, 0.25 + 0.1 * Math.sin(T * 8));
      ctx.restore();
    }
  }, lights(e, Lt) {
    if (e.t < travel + 0.2) Lt.add(x0 + ca * e.data.front, y0 + sa * e.data.front - 40, 260, { color: L.g, intensity: 0.7, glow: 0.3 });
  } });
}

// ================================================================================================== ult: Mirror Star
function ult(world, p, aim) {
  const b = S(p).ult, D = ultOf(b.style), h = p.height || 108;
  const [ix, iy] = clampReach(p, aim, b.reach);
  let ang = Math.atan2(iy - p.y, ix - p.x);
  if (Math.hypot(ix - p.x, iy - p.y) < 20) ang = aim.angle;
  const ca = Math.cos(ang), sa = Math.sin(ang), dir = ca >= 0 ? 1 : -1;
  const sx = ix - ca * 260, sy = iy - 760;   // where the star comes from (high up, a little behind)
  const burn = { dps: b.burnDps, dur: b.burnDur };
  const life = b.fall + b.rollDur + b.burnDur + 0.6;
  p.casting = Math.max(p.casting || 0, K.ultLock);
  p.poseF = 2; p.poseT = 0.55;
  floatLabel(world, p, 'MIRROR STAR', D.h); shout(p, 'star', 1, 2.2, true);
  world.fx.flashScreen(D.g, 0.2, 0.12);
  sfx(world, 'holy', ix, { pitch: 0.5, vol: 0.5 });
  const posAt = (t) => {   // star ground position + height z at effect time t
    if (t < b.fall) { const k = t / b.fall, kk = k * k; return { x: sx + (ix - sx) * kk, y: iy, z: (iy - sy) * (1 - kk), roll: 0 }; }
    const u = Math.min(1, (t - b.fall) / b.rollDur), q = u * (1.15 - 0.15 * u);   // slight slow-down at the end
    return { x: ix + ca * b.rollLen * q, y: iy + sa * b.rollLen * q, z: 0, roll: q };
  };
  const trail = [];
  // impact pieces: mirror shards (b) / ink blots (c) / flame tongues (a), fixed per cast
  const bits = []; for (let i = 0; i < 16; i++) bits.push({ a: i * TAU / 16 + rng.range(-0.15, 0.15), v: 160 + rng.next() * 220, s: 6 + rng.next() * 10, spin: rng.range(-9, 9) });
  const run = { design: D.kind, hits: 0, combo: 0, impact: [], rollHit: new Set() };
  const contact = (w, d, t, dmg, label) => {
    const hs = hitCircle(w, p, t.x, t.y, 1, dmg, { isUlt: true, kind: 'fire', color: D.c, flash: 0.1, burn, knockback: 0, filter: (q) => q === t });
    if (!hs.length) return false;
    if (t.status && t.status.burn) t.status.burn.t = b.burnDur;   // the burn counts from THIS contact (refresh, never stacks)
    d.last.set(t, w.time); d.hits++; run.hits++;
    if (t._smhPushUntil > w.time) { d.combo++; run.combo++; if (label) floatLabel(w, t, 'COMBO!', D.h); }
    if (D.kind === 'mirror') w.particles.burst('spark', t.x, hy(t), 8, { colors: D.spark, speed: 1.2 });
    else w.particles.burst('fire', t.x, hy(t), 6, { r: 16 });
    return true;
  };
  const wheelR = b.hitR * 0.85;
  return spawnEffect(world, { x: ix, y: iy, life, topLayer: true, data: { landed: false, landT: 0, done: false, last: new Map(), hits: 0, combo: 0, pos: { x: sx, y: iy, z: iy - sy, roll: 0 }, run }, update(e, w, dt) {
    const d = e.data, P = posAt(e.t);
    d.pos = P; e.x = P.x; e.y = P.y;
    if (!d.landed && e.t >= b.fall) {
      d.landed = true; d.landT = e.t;
      const Lf = foesOf(w, p).filter((t) => liveA(t) && Math.hypot(t.x - ix, t.y - iy) <= b.r + (t.r || 0));
      for (const t of Lf) if (contact(w, d, t, b.dmg, false)) run.impact.push(t);
      w.fx.ring(ix, iy, 20, b.r * 1.25, D.solid, 0.45, 14); w.fx.ring(ix, iy, 20, b.r * 1.2, D.g, 0.4, 8);
      w.fx.light(ix, iy - 40, b.r * 3, D.g, 0.6, 1.2);
      w.fx.flashScreen(D.kind === 'mirror' ? '#e0f0ff' : '#ffb060', 0.22, 0.12);
      if (D.kind === 'mirror') { w.particles.burst('spark', ix, iy - 30, 40, { colors: D.spark, speed: 2.4 }); w.particles.burst('fire', ix, iy - 20, 12, { r: b.r * 0.5 }); }
      else { w.particles.burst('fire', ix, iy - 20, 30, { r: b.r * 0.6 }); w.particles.burst('spark', ix, iy - 30, 26, { colors: D.spark, speed: 2 }); }
      if (D.kind !== 'mirror') w.particles.burst('smoke', ix, iy - 20, D.kind === 'ink' ? 18 : 6, { r: b.r * 0.5 });
      w.hitstop(0.06); w.shake(12, 0.35);
      sfx(w, 'explosion', ix, { vol: 0.8, pitch: D.kind === 'mirror' ? 1.1 : 0.7 }); sfx(w, D.kind === 'mirror' ? 'holy' : 'hit_heavy', ix, { pitch: 0.6, vol: 0.7 });
    }
    if (d.landed && e.t <= b.fall + b.rollDur) {
      if (!trail.length || Math.hypot(P.x - trail[trail.length - 1][0], P.y - trail[trail.length - 1][1]) > 24) trail.push([P.x, P.y, e.t]);
      for (const t of foesOf(w, p)) {
        if (!liveA(t)) continue;
        if (Math.hypot(t.x - P.x, t.y - P.y) > b.hitR + (t.r || 0)) continue;
        const last = d.last.get(t);
        if (last != null && w.time - last < b.hitCd) continue;
        if (contact(w, d, t, b.rollDmg, true)) run.rollHit.add(t);
      }
      if (D.kind === 'mirror') { if (Math.random() < dt * 30) w.particles.emit('spark', P.x + rng.range(-1, 1) * b.hitR * 0.6, P.y - rng.next() * 60, { n: 1, colors: D.spark, speed: 0.5 }); }
      else if (Math.random() < dt * 40) w.particles.emit('fire', P.x + rng.range(-1, 1) * b.hitR * 0.6, P.y - rng.next() * 50, { n: 1, size: 1.2 });
      if (D.kind !== 'mirror' && Math.random() < dt * (D.kind === 'ink' ? 14 : 6)) w.particles.emit('smoke', P.x - ca * b.hitR, P.y - 30, { n: 1 });
      if (Math.random() < dt * 4) w.shake(3, 0.08);
    }
    if (!d.done && e.t > b.fall + b.rollDur) {
      d.done = true;
      w.particles.burst(D.kind === 'mirror' ? 'spark' : 'fire', P.x, P.y - 30, 18, D.kind === 'mirror' ? { colors: D.spark, speed: 1.6 } : { r: b.hitR });
      w.particles.burst('spark', P.x, P.y - 30, 16, { colors: D.spark, speed: 1.6 });
      w.fx.ring(P.x, P.y, 10, b.hitR * 1.6, D.solid, 0.4, 10); w.fx.ring(P.x, P.y, 10, b.hitR * 1.6, D.g, 0.35, 6);
      sfx(w, 'explosion', P.x, { vol: 0.5, pitch: 1.1 });
    }
    if (D.kind !== 'mirror' && e.t < b.fall + b.rollDur + 1.5 && Math.random() < dt * 18 && trail.length) {
      const q = trail[(Math.random() * trail.length) | 0];
      w.particles.emit('fire', q[0] + rng.range(-20, 20), q[1] + rng.range(-10, 10), { n: 1, size: 0.6 });
    }
  }, ground(e, ctx, w) {
    const T = (w && w.time) || e.t, d = e.data;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (!d.landed) {   // telegraph: solid shadow + rim + the roll line
      const k = e.t / b.fall;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgba(D.solid, 0.25 + 0.35 * k); ctx.beginPath(); ctx.ellipse(ix, iy, b.r * (0.4 + 0.6 * k), b.r * 0.45 * (0.4 + 0.6 * k), 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(D.solid, 0.7); ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(ix, iy, b.r, b.r * 0.45, 0, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(D.g, 0.8); ctx.lineWidth = 3; ctx.stroke();
      if (D.kind === 'mirror') { ctx.strokeStyle = rgba(D.edge, 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(ix, iy, b.r * 0.7, b.r * 0.315, 0, T * 2, T * 2 + 4); ctx.stroke(); }
      ctx.strokeStyle = rgba(D.c, 0.45); ctx.lineWidth = 4; ctx.setLineDash([16, 12]);
      ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix + ca * b.rollLen, iy + sa * b.rollLen); ctx.stroke(); ctx.setLineDash([]);
    }
    if (d.landed) {
      const age = e.t - b.fall, fade = Math.min(1, Math.max(0, (life - e.t) / 1.2)), hot = Math.max(0.2, 1 - age / (b.rollDur + b.burnDur));
      const path = () => { ctx.beginPath(); ctx.moveTo(ix, iy); for (const q of trail) ctx.lineTo(q[0], q[1]); if (e.t <= b.fall + b.rollDur) ctx.lineTo(d.pos.x, d.pos.y); };
      // crater
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = rgba(D.kind === 'mirror' ? '#1e3a7a' : D.kind === 'ink' ? '#0a0406' : '#5a0a06', 0.5 * fade); ctx.beginPath(); ctx.ellipse(ix, iy, b.r * 0.85, b.r * 0.38, 0, 0, TAU); ctx.fill();
      if (trail.length > 1 || e.t <= b.fall + b.rollDur) {
        if (D.kind === 'comet') {
          for (const [lw, col, al, mode] of [[b.hitR * 1.5, '#5a0a06', 0.42, 'source-over'], [b.hitR * 1.05, '#d8200e', 0.45, 'source-over'], [b.hitR * 1.0, D.c, 0.32, 'lighter'], [b.hitR * 0.45, D.edge, 0.4, 'lighter'], [8, '#fff0c0', 0.35, 'lighter']]) {
            ctx.globalCompositeOperation = mode; const flick = mode === 'lighter' ? (0.75 + 0.25 * Math.sin(T * 13)) * hot : 1;
            ctx.strokeStyle = rgba(col, al * fade * flick); ctx.lineWidth = lw; path(); ctx.stroke();
          }
        } else if (D.kind === 'mirror') {   // a shimmering silver-water streak, solid deep-blue under it, wavy light lines on top
          ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba('#1e3a7a', 0.45 * fade); ctx.lineWidth = b.hitR * 1.4; path(); ctx.stroke();
          ctx.strokeStyle = rgba('#7aa6e0', 0.55 * fade); ctx.lineWidth = b.hitR * 1.0; path(); ctx.stroke();
          ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(D.g, 0.35 * fade * hot); ctx.lineWidth = b.hitR * 0.8; path(); ctx.stroke();
          const pts = trail.concat(e.t <= b.fall + b.rollDur ? [[d.pos.x, d.pos.y]] : []);
          for (const off of [-0.3, 0, 0.3]) {
            ctx.strokeStyle = rgba(off ? '#ffffff' : D.edge, 0.55 * fade * hot); ctx.lineWidth = 2; ctx.beginPath();
            pts.forEach((q, n) => { const wv = Math.sin(n * 1.3 + T * 6 + off * 9) * 6; const X = q[0] - sa * (off * b.hitR + wv), Y = q[1] + ca * (off * b.hitR + wv) * 0.45; n ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
            ctx.stroke();
          }
          for (let n = 0; n < pts.length; n += 2) glow(ctx, pts[n][0], pts[n][1], 26, n % 4 ? D.g : D.c, 0.35 * fade * (0.6 + 0.4 * Math.sin(T * 9 + n)));
        } else {   // ink: a wide black brush stroke with dry-brush edges, crimson flames licking along it
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = rgba('#0a0406', 0.75 * fade); ctx.lineWidth = b.hitR * 1.3; path(); ctx.stroke();
          ctx.strokeStyle = rgba('#2a1a22', 0.6 * fade); ctx.lineWidth = 3;
          for (const off of [-0.55, -0.4, 0.4, 0.55]) { ctx.beginPath(); trail.forEach((q, n) => { const X = q[0] - sa * off * b.hitR * 1.3, Y = q[1] + ca * off * b.hitR * 0.6; n ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke(); }
          ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(D.c, 0.3 * fade * hot); ctx.lineWidth = b.hitR * 0.5; path(); ctx.stroke();
          for (let n = 0; n < trail.length; n++) {   // flame tongues
            const q = trail[n], fl = (0.6 + 0.4 * Math.sin(T * 14 + n * 1.7)) * fade * hot, H = 26 + 14 * Math.sin(T * 9 + n);
            ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(D.solid, 0.6 * fl);
            ctx.beginPath(); ctx.moveTo(q[0] - 12, q[1]); ctx.quadraticCurveTo(q[0] - 4, q[1] - H * 0.6, q[0], q[1] - H - 4); ctx.quadraticCurveTo(q[0] + 4, q[1] - H * 0.6, q[0] + 12, q[1]); ctx.fill();
            ctx.fillStyle = rgba(D.c, 0.9 * fl);
            ctx.beginPath(); ctx.moveTo(q[0] - 9, q[1]); ctx.quadraticCurveTo(q[0] - 3, q[1] - H * 0.6, q[0], q[1] - H); ctx.quadraticCurveTo(q[0] + 3, q[1] - H * 0.6, q[0] + 9, q[1]); ctx.fill();
            ctx.globalCompositeOperation = 'lighter'; glow(ctx, q[0], q[1] - H * 0.4, 22, D.g, 0.5 * fl);
          }
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, ix, iy, b.r * 1.1, D.g, 0.35 * fade * Math.max(0.3, 1 - age));
      // impact pieces on the ground: ink blots (c) stay as splashes
      if (D.kind === 'ink') {
        ctx.globalCompositeOperation = 'source-over';
        for (const q of bits) { const rr = Math.min(1, age * 6) * q.v * 0.45; ctx.fillStyle = rgba('#0a0406', 0.8 * fade); ctx.beginPath(); ctx.ellipse(ix + Math.cos(q.a) * rr, iy + Math.sin(q.a) * rr * 0.42, q.s * 1.3, q.s * 0.55, 0, 0, TAU); ctx.fill(); }
      }
    }
    ctx.restore();
  }, render(e, ctx, w) {
    const d = e.data, T = (w && w.time) || e.t;
    // impact pieces in the air: mirror shards (b) / flame tongues (a) / ink droplets (c) for 0.7 s after landing
    if (d.landed && e.t - d.landT < 0.7) {
      const k = (e.t - d.landT) / 0.7, a = 1 - k;
      ctx.save();
      for (const q of bits) {
        const rr = q.v * k, X = ix + Math.cos(q.a) * rr, Y = iy - 40 + Math.sin(q.a) * rr * 0.6 - 120 * k + 260 * k * k;
        if (D.kind === 'mirror') {
          ctx.save(); ctx.translate(X, Y); ctx.rotate(q.spin * k + q.a);
          ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(D.solid, 0.85 * a); ctx.beginPath(); ctx.moveTo(0, -q.s * 1.3); ctx.lineTo(q.s * 0.8, q.s); ctx.lineTo(-q.s * 0.8, q.s * 0.6); ctx.closePath(); ctx.fill();
          ctx.fillStyle = rgba(q.s > 11 ? '#ffffff' : '#cfe0f4', a); ctx.beginPath(); ctx.moveTo(0, -q.s); ctx.lineTo(q.s * 0.6, q.s * 0.8); ctx.lineTo(-q.s * 0.6, q.s * 0.45); ctx.closePath(); ctx.fill();
          ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, q.s * 2, D.g, 0.35 * a);
          ctx.restore();
        } else if (D.kind === 'ink') {
          ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba('#0a0406', 0.9 * a); ctx.beginPath(); ctx.arc(X, Y, q.s * 0.6, 0, TAU); ctx.fill();
          ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y, q.s * 1.8, D.c, 0.6 * a);
        } else {
          ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y, q.s * 2.4, q.s > 11 ? D.edge : D.c, 0.8 * a); glow(ctx, X, Y, q.s * 0.8, WHITE, 0.6 * a);
        }
      }
      // the design's shockwave: a solid ring + design shapes (reads on snow)
      const RR = b.r * (0.35 + 0.9 * Math.sqrt(k));
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = rgba(D.kind === 'mirror' ? '#1e3a7a' : D.solid, 0.75 * a); ctx.lineWidth = 16 * a + 3; ctx.beginPath(); ctx.ellipse(ix, iy, RR, RR * 0.45, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(D.kind === 'mirror' ? '#9fd8ff' : D.c, 0.95 * a); ctx.lineWidth = 8 * a + 2; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(D.h, a); ctx.lineWidth = 2.5; ctx.stroke();
      if (D.kind === 'comet') for (let i = 0; i < 12; i++) {   // flame spikes thrown outward along the ring
        const q = i * TAU / 12 + 0.2, x1 = ix + Math.cos(q) * RR, y1 = iy + Math.sin(q) * RR * 0.45, ln = 40 * a + 10;
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(i % 2 ? D.c : '#c81a0a', a);
        ctx.beginPath(); ctx.moveTo(x1 - 9, y1); ctx.lineTo(x1 + Math.cos(q) * 10, y1 - ln); ctx.lineTo(x1 + 9, y1); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, x1, y1 - ln * 0.5, 20, D.edge, 0.7 * a);
      }
      if (D.kind === 'ink') for (let i = 0; i < 8; i++) {   // ink tendrils splashing up
        const q = i * TAU / 8, x1 = ix + Math.cos(q) * RR * 0.8, y1 = iy + Math.sin(q) * RR * 0.36;
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba('#0a0406', 0.9 * a); ctx.lineWidth = 9 * a + 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ix + Math.cos(q) * 20, iy - 10); ctx.quadraticCurveTo(x1, y1 - 70 * a, x1 + Math.cos(q) * 20, y1 - 20 * a); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, x1, y1 - 20 * a, 18, D.c, 0.7 * a);
      }
      if (D.kind === 'mirror') {   // a ring flash of light
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(D.solid, 0.6 * a); ctx.lineWidth = 12 * a + 2; ctx.beginPath(); ctx.ellipse(ix, iy - 30, b.r * (0.4 + k), b.r * (0.4 + k) * 0.5, 0, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba('#ffffff', a); ctx.lineWidth = 4 * a + 1; ctx.stroke();
      }
      ctx.restore();
    }
    if (e.t > b.fall + b.rollDur + 0.15) return;
    const P = d.pos, R = wheelR, cy = P.y - P.z - R * 0.85, spin = P.roll * b.rollLen / R * dir + T * 2;
    ctx.save(); ctx.lineCap = 'round';
    if (D.kind === 'comet') {
      ctx.globalCompositeOperation = 'lighter';
      if (!d.landed) {   // a long fiery tail back up the sky: solid dark smoke under it
        const tx = P.x - (ix - sx) * 0.4, ty = cy - (iy - sy) * 0.4;
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(D.solid, 0.5); ctx.lineWidth = R * 1.9; ctx.beginPath(); ctx.moveTo(P.x, cy); ctx.lineTo((P.x + tx) / 2, (cy + ty) / 2); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        try { const g = ctx.createLinearGradient(P.x, cy, tx, ty); g.addColorStop(0, rgba(D.c, 0.9)); g.addColorStop(0.5, rgba(D.g, 0.4)); g.addColorStop(1, rgba(D.g, 0)); ctx.strokeStyle = g; } catch (err) { ctx.strokeStyle = rgba(D.c, 0.5); }
        ctx.lineWidth = R * 1.7; ctx.beginPath(); ctx.moveTo(P.x, cy); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.lineWidth = R * 0.7; ctx.strokeStyle = rgba(D.h, 0.45); ctx.beginPath(); ctx.moveTo(P.x, cy); ctx.lineTo((P.x + tx) / 2, (cy + ty) / 2); ctx.stroke();
      } else for (let i = 1; i <= 5; i++) glow(ctx, P.x - ca * i * 22, cy - sa * i * 10 - i * 6, R * (1.3 - i * 0.15), i % 2 ? D.c : D.g, 0.32 * (1 - i / 6));
      glow(ctx, P.x, cy, R * 3.2, D.c, 0.45); glow(ctx, P.x, cy, R * 1.9, D.g, 0.55);
      // flame corona: tongues round the rock (solid crimson under, gold over)
      for (let i = 0; i < 10; i++) {
        const q = -spin * 0.3 + i * TAU / 10, ln = R * (1.35 + 0.18 * Math.sin(T * 14 + i * 2));
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(i % 2 ? D.c : '#c81a0a', 0.95);
        ctx.beginPath(); ctx.moveTo(P.x + Math.cos(q - 0.3) * R * 0.9, cy + Math.sin(q - 0.3) * R * 0.9); ctx.lineTo(P.x + Math.cos(q) * ln, cy + Math.sin(q) * ln); ctx.lineTo(P.x + Math.cos(q + 0.3) * R * 0.9, cy + Math.sin(q + 0.3) * R * 0.9); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = D.solid; ctx.beginPath(); ctx.arc(P.x, cy, R * 1.04, 0, TAU); ctx.fill();
      ctx.fillStyle = D.rock; ctx.beginPath(); ctx.arc(P.x, cy, R, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      try { const g = ctx.createRadialGradient(P.x - R * 0.25, cy - R * 0.25, R * 0.1, P.x, cy, R); g.addColorStop(0, rgba(D.h, 0.95)); g.addColorStop(0.45, rgba(D.g, 0.8)); g.addColorStop(1, rgba(D.c, 0.25)); ctx.fillStyle = g; } catch (err) { ctx.fillStyle = rgba(D.g, 0.7); }
      ctx.beginPath(); ctx.arc(P.x, cy, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(D.h, 0.85); ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) { const q = spin + i * TAU / 4; ctx.beginPath(); ctx.moveTo(P.x + Math.cos(q) * R * 0.2, cy + Math.sin(q) * R * 0.2); ctx.lineTo(P.x + Math.cos(q + 0.4) * R * 0.6, cy + Math.sin(q + 0.4) * R * 0.6); ctx.lineTo(P.x + Math.cos(q + 0.2) * R * 0.92, cy + Math.sin(q + 0.2) * R * 0.92); ctx.stroke(); }
    } else if (D.kind === 'mirror') {
      if (!d.landed) {   // a pillar of moonlight from the sky down to the aim, the mirror spinning down inside it
        const k = e.t / b.fall;
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(D.solid, 0.25 * k); ctx.fillRect(ix - R * 0.9, iy - 900, R * 1.8, 900);
        ctx.globalCompositeOperation = 'lighter';
        try { const g = ctx.createLinearGradient(ix - R, 0, ix + R, 0); g.addColorStop(0, rgba(D.g, 0)); g.addColorStop(0.5, rgba('#ffffff', 0.45 * k)); g.addColorStop(1, rgba(D.g, 0)); ctx.fillStyle = g; } catch (err) { ctx.fillStyle = rgba(D.g, 0.3 * k); }
        ctx.fillRect(ix - R, iy - 900, R * 2, 900);
        for (let i = 0; i < 3; i++) { const yy = cy + ((T * 200 + i * 120) % 360) - 180; glow(ctx, P.x, yy, R * 0.6, D.g, 0.35); }
        glow(ctx, P.x, cy, R * 3, D.g, 0.5); glow(ctx, P.x, cy, R * 1.6, '#ffffff', 0.4);
        mirrorDisc(ctx, P.x, cy, R * 1.15, Math.cos(T * 9), 0, D, 1, T);
      } else {   // rolling mirror wheel: afterimages behind, a light halo, spokes of light turning
        for (let i = 3; i >= 1; i--) { const gx = P.x - ca * i * 34, gy = cy - sa * i * 14; mirrorDisc(ctx, gx, gy, R * (1 - i * 0.08), 0.55, spin - i * 0.5, D, 0.22 * (4 - i) / 3, T); }
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, P.x, cy, R * 2.4, D.g, 0.4); glow(ctx, P.x, cy, R * 1.4, '#ffffff', 0.15);
        mirrorDisc(ctx, P.x, cy, R * 1.05, 0.62 + 0.08 * Math.sin(T * 7), 0, D, 1, T);
        ctx.save(); ctx.translate(P.x, cy); ctx.scale(0.62, 1); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 6; i++) { const q = spin + i * TAU / 6; ctx.strokeStyle = rgba(i % 2 ? D.edge : '#ffffff', 0.85); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(Math.cos(q) * R * 0.3, Math.sin(q) * R * 0.3); ctx.lineTo(Math.cos(q) * R * 1.0, Math.sin(q) * R * 1.0); ctx.stroke(); }
        ctx.restore();
      }
    } else {   // ink phoenix star
      const Rs = R * 1.2, rot = d.landed ? spin : T * 4;
      if (!d.landed) {   // brush-stroke tail + two phoenix flame wings sweeping back
        const tx = P.x - (ix - sx) * 0.35, ty = cy - (iy - sy) * 0.35;
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba('#0a0406', 0.85); ctx.lineWidth = R * 1.2; ctx.beginPath(); ctx.moveTo(P.x, cy); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(D.c, 0.5); ctx.lineWidth = R * 1.6; ctx.stroke();
        const bx = (ix - sx), by = (iy - sy), bl = Math.hypot(bx, by), ux = bx / bl, uy = by / bl;
        for (const side of [-1, 1]) {
          const flap = Math.sin(T * 12) * 0.25, nx = -uy * side, ny = ux * side;
          const wx = P.x - ux * R * 2.2 + nx * R * (2.6 + flap * 2), wy = cy - uy * R * 2.2 + ny * R * (2.6 + flap * 2);
          const poly = () => { ctx.beginPath(); ctx.moveTo(P.x - ux * R * 0.4, cy - uy * R * 0.4); ctx.quadraticCurveTo(P.x + nx * R * 2.2, cy + ny * R * 2.2, wx, wy); ctx.quadraticCurveTo(P.x - ux * R * 1.6 + nx * R * 0.8, cy - uy * R * 1.6 + ny * R * 0.8, P.x - ux * R * 1.4, cy - uy * R * 1.4); ctx.closePath(); };
          ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(D.solid, 0.85); poly(); ctx.fill(); ctx.fillStyle = rgba(D.c, 0.85); ctx.save(); ctx.translate(P.x, cy); ctx.scale(0.85, 0.85); ctx.translate(-P.x, -cy); poly(); ctx.fill(); ctx.restore();
          ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(D.edge, 0.9); ctx.lineWidth = 2.5; poly(); ctx.stroke(); glow(ctx, wx, wy, 24, D.g, 0.8);
        }
      } else for (let i = 1; i <= 4; i++) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, P.x - ca * i * 24, cy - i * 8, R * (1.2 - i * 0.18), i % 2 ? D.c : D.g, 0.3 * (1 - i / 5)); }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, P.x, cy, R * 3, D.c, 0.5); glow(ctx, P.x, cy, R * 1.6, D.g, 0.45);
      ctx.save(); ctx.translate(P.x, cy); ctx.rotate(rot);
      ctx.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.scale(1.22, 1.22); starPath(ctx, Rs); ctx.fillStyle = rgba(D.c, 1); ctx.fill(); ctx.restore();   // crimson flame rim
      starPath(ctx, Rs * 1.06); ctx.strokeStyle = rgba(D.solid, 1); ctx.lineWidth = 3; ctx.stroke();
      starPath(ctx, Rs); ctx.fillStyle = rgba(D.rock, 1); ctx.fill();
      ctx.strokeStyle = rgba('#3a2a34', 0.9); ctx.lineWidth = 2; for (let i = 0; i < 5; i++) { const q = -Math.PI / 2 + i * TAU / 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q) * Rs * 0.85, Math.sin(q) * Rs * 0.85); ctx.stroke(); }
      ctx.globalCompositeOperation = 'lighter'; starPath(ctx, Rs * 1.12); ctx.strokeStyle = rgba(D.edge, 0.95); ctx.lineWidth = 2.5; ctx.stroke();
      glow(ctx, 0, 0, Rs * 0.55, D.c, 0.9); glow(ctx, 0, 0, Rs * 0.2, D.h, 1);
      ctx.restore();
    }
    ctx.restore();
  }, lights(e, Lt) {
    const d = e.data, P = d.pos;
    if (e.t <= b.fall + b.rollDur + 0.2) Lt.add(P.x, P.y - P.z - 40, 340, { color: D.g, intensity: 0.9, glow: 0.35 });
    if (d.landed) Lt.add(ix, iy - 20, b.r * 1.6, { color: D.c, intensity: 0.4 * Math.max(0, 1 - (e.t - b.fall) / 3), glow: 0.2 });
  } });
}

export const ABILITIES_SIMAHUI = {
  simahui_basic: { cast: basic },
  simahui_skill: { cast: skill },
  simahui_ult: { cast: ult },
};
