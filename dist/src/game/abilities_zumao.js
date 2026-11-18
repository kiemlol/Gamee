// ZU MAO (C074, class swordman, code GS / great sword; MyTeam Warlords 2026-10-26). Art = the NPCTOWN Glacier Blade (gsword2_m #2,
// assets/src/c074_zumao/install_zm_hero.py). User kit: "สกิล ดาบน้ำแข็ง ปล่อยลงที่พื้นโดนหมู่ แช่แข็ง 2 วิ อัลติ เหวี่ยงดาบน้ำแข็ง
// โจมตีศัตรูรอบๆ 5 วิ โอกาสแช่แข็ง 30% ออกแบบสกิลสวยๆ ออร่าๆ เรืองแสง".
//   basic       swordman_basic (a heavy great-sword cleave), his own basic stats
//   zumao_skill Glacier Fall    a GIANT glowing ice sword drops from the sky onto the aim (<= reach) after `drop` s and shatters: every foe
//                               within r takes dmg and is FROZEN `freeze` (2) s (bosses `bossFreeze` s); ice spikes burst from the ground
//   zumao_ult   Frost Tempest   for `dur` (5) s he whirls his great sword in a ring of glowing ice: every `tick` s each foe within r takes
//                               dmg and has `chance` (30%) to be FROZEN `freeze` s; snow and ice shards swirl round him
// Looks (stats.skill.style / stats.ult.style, 3 each): a Glacier (ice blue + white)   b Aurora (teal + violet)   c Frost Moon (silver + pale gold)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, areaFoe, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { foesNear } from './abilities_bomber_job.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#5ac8ff', c2: '#e8faff', d: '#0a2a4a' },
  b: { c: '#3affd8', c2: '#c8a8ff', d: '#0a2a3a' },
  c: { c: '#c8d8ff', c2: '#fff0b0', d: '#1a2a4a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const foesNearA = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 1.25) <= r);
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function freeze(w, t, p, s) { if (!live(t)) return; applyStatus(t, { freeze: s, source: p }); if (t.status) t.status.freeze = Math.max(t.status.freeze || 0, s); }

/** A giant translucent ice great-sword, tip DOWN at (x, y), length l, alpha k. */
function iceSword(ctx, x, y, l, k, L) {
  ctx.save(); ctx.translate(x, y); ctx.globalAlpha = k;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -l * 0.5, l * 0.55, L.c, 0.35); ctx.restore(); ctx.shadowColor = L.c; ctx.shadowBlur = 20;
  const w = l * 0.13;
  const g = ctx.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, rgba(L.d, 0.8)); g.addColorStop(0.3, rgba(L.c, 0.85)); g.addColorStop(0.55, rgba(L.c2, 0.9)); g.addColorStop(1, rgba(L.c, 0.75));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-w, -l * 0.12); ctx.lineTo(-w, -l * 0.72); ctx.lineTo(w, -l * 0.72); ctx.lineTo(w, -l * 0.12); ctx.closePath(); ctx.fill();   // blade
  ctx.strokeStyle = rgba(WHITE, 0.95); ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -l * 0.05); ctx.lineTo(0, -l * 0.7); ctx.stroke();   // fuller
  ctx.fillStyle = rgba(L.c2, 0.95); ctx.beginPath(); ctx.moveTo(-w * 2.6, -l * 0.72); ctx.lineTo(0, -l * 0.66); ctx.lineTo(w * 2.6, -l * 0.72); ctx.lineTo(w * 2.2, -l * 0.78); ctx.lineTo(-w * 2.2, -l * 0.78); ctx.closePath(); ctx.fill();   // crystal guard
  ctx.fillStyle = rgba(L.c, 0.9); ctx.fillRect(-w * 0.5, -l * 0.95, w, l * 0.17);   // grip
  ctx.fillStyle = rgba(WHITE, 1); ctx.beginPath(); ctx.moveTo(0, -l * 1.04); ctx.lineTo(w * 0.8, -l * 0.97); ctx.lineTo(0, -l * 0.92); ctx.lineTo(-w * 0.8, -l * 0.97); ctx.closePath(); ctx.fill();   // crystal pommel
  ctx.restore();
}
/** An ice spike rising out of the ground at (x, y), height h, alpha k. */
function spike(ctx, x, y, h, k, L, lean) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(lean); ctx.globalAlpha = k; ctx.shadowColor = L.c; ctx.shadowBlur = 12;
  const g = ctx.createLinearGradient(-h * 0.18, 0, h * 0.18, 0); g.addColorStop(0, rgba(L.d, 0.85)); g.addColorStop(0.5, rgba(L.c, 0.85)); g.addColorStop(1, rgba(L.c2, 0.85)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-h * 0.18, 0); ctx.lineTo(0, -h); ctx.lineTo(h * 0.18, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(L.c2, 0.95); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(h * 0.04, 0); ctx.stroke();
  ctx.restore();
}

// ================================================================================================== skill: Glacier Fall
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let dx = aim.x - p.x, dy = aim.y - p.y; const dl = Math.hypot(dx, dy) || 1;
  if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  const R = b.r;
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'GLACIER FALL', L.c2); shout(p, 'fall', 0.8, 1.4);
  sfx(world, 'ice', X, { pitch: 0.6, vol: 0.55 }); sfx(world, 'holy', X, { pitch: 1.4, vol: 0.3 });
  const run = { hits: 0, frozen: 0, done: false };
  const spikes = Array.from({ length: 14 }, (_, i) => { const a = i * TAU / 14 + (i % 2) * 0.2, q = 0.4 + 0.55 * ((i * 0.618) % 1); return { x: X + Math.cos(a) * R * q, y: Y + Math.sin(a) * R * q * SQ, h: 40 + (i % 4) * 16, lean: Math.cos(a) * 0.35 }; });
  spawnEffect(world, { x: X, y: Y, life: b.drop + 1.4, topLayer: true, update(e, w) {
    if (run.done || e.t < b.drop) return;
    run.done = true;
    for (const t of foesNearA(w, p, X, Y, R)) {
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'ice', isSkill: true, color: L.c2, flash: 0.15, knockback: 30, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { freeze(w, t, p, t.boss ? b.bossFreeze : b.freeze); run.frozen++; }
      impactFx(w, t.x, hy(t), L.c, 1.1);
    }
    w.fx.ring(X, Y, 10, R, L.c2, 0.45, 12); w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.15, 0.18); w.shake && w.shake(9, 0.3); w.hitstop && w.hitstop(0.06);
    w.particles.burst('ice', X, Y - 20, 30, { r: R * 0.5 }); w.particles.burst('spark', X, Y - 40, 34, { colors: [WHITE, L.c2, L.c], speed: 2.6 });
    sfx(w, 'ice', X, { pitch: 0.4, vol: 0.7 }); sfx(w, 'explosion', X, { pitch: 1.3, vol: 0.4 });
  }, ground(e, ctx, w) {   // the frost circle marking the drop, then a frozen glowing patch
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.6)), hit = e.t >= b.drop;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R); g.addColorStop(0, rgba(L.c, (hit ? 0.4 : 0.15) * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * (hit ? 1 : 0.6 + 0.4 * e.t / b.drop), 0, TAU); ctx.stroke();
    ctx.rotate(T * 0.6); ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * 0.85, Math.sin(a) * R * 0.85); ctx.moveTo(Math.cos(a) * R * 0.5 + Math.cos(a + 0.6) * R * 0.15, Math.sin(a) * R * 0.5 + Math.sin(a + 0.6) * R * 0.15); ctx.lineTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5); ctx.lineTo(Math.cos(a) * R * 0.5 + Math.cos(a - 0.6) * R * 0.15, Math.sin(a) * R * 0.5 + Math.sin(a - 0.6) * R * 0.15); }
    ctx.stroke();   // a big snowflake
    ctx.restore();
  }, top(e, ctx) {   // the giant ice sword falls, stabs in, ice spikes burst out, then it all melts away
    const L2 = 260;
    if (e.t < b.drop) { const u = e.t / b.drop; iceSword(ctx, X, Y - (1 - u * u) * 420, L2, Math.min(1, e.t * 6), L); return; }
    const t2 = e.t - b.drop, k = Math.max(0, 1 - t2 / 1.4);
    ctx.save(); ctx.beginPath(); ctx.rect(X - 300, Y - 600, 600, 600 + 30); ctx.clip(); iceSword(ctx, X, Y + 30, L2, k, L); ctx.restore();
    const rise = Math.min(1, t2 / 0.15);
    for (const s of spikes) spike(ctx, s.x, s.y, s.h * rise, k, L, s.lean);
    if (t2 < 0.25) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 40, R * 0.8, L.c, 0.45 * (1 - t2 / 0.25)); ctx.restore(); }
  }, lights(e, Lt) { Lt.add(X, Y - 40, R * 1.4, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

// ================================================================================================== ult: Frost Tempest
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  floatLabel(world, p, 'FROST TEMPEST', L.c2); shout(p, 'tempest', 1, 1.8, true);
  world.fx.ring(p.x, p.y, 10, b.r, L.c, 0.5, 10); world.fx.flashScreen && world.fx.flashScreen(L.c2, 0.15, 0.2);
  sfx(world, 'ice', p.x, { pitch: 0.5, vol: 0.7 }); sfx(world, 'slash', p.x, { pitch: 0.7, vol: 0.6 });
  const run = { ticks: 0, hits: 0, frozen: 0, spinning: true };
  const flakes = Array.from({ length: 26 }, (_, i) => ({ a: i * 2.4, r: 0.4 + 0.6 * ((i * 0.618) % 1), h: 20 + (i % 5) * 18, s: 4 + (i % 3) * 3 }));
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.5, topLayer: true, data: { tick: 0 }, update(e, w, dt) {
    if (gone(p)) { e.t = e.life; run.spinning = false; return; }
    e.x = p.x; e.y = p.y;
    if (e.t >= b.dur) { if (run.spinning) { run.spinning = false; w.fx.ring(p.x, p.y, 10, b.r, L.c2, 0.35, 8); w.particles.burst('ice', p.x, p.y - 30, 20, { r: b.r * 0.5 }); } return; }
    p.poseF = Math.floor(e.t * 10) % 2 ? 3 : 2; p.poseT = 0.1; p.facing = Math.floor(e.t * 5) % 2 ? 1 : -1;
    const d = e.data; d.tick -= dt; if (d.tick > 0) return;
    d.tick += b.tick; run.ticks++;
    for (const t of foesNearA(w, p, p.x, p.y, b.r)) {
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'ice', isUlt: true, color: L.c2, flash: 0.05, knockback: 12, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t) && rng.next() < b.chance) { freeze(w, t, p, t.boss ? b.bossFreeze : b.freeze); run.frozen++; w.particles.burst('ice', t.x, hy(t), 8, { r: 20 }); }
    }
    sfx(w, 'slash', p.x, { pitch: 1 + (run.ticks % 3) * 0.12, vol: 0.35 });
  }, ground(e, ctx, w) {   // a glowing frost ring + a spinning snowflake under him
    if (!run.spinning) return;
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6);
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
    ctx.rotate(-T * 3); ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * b.r * 0.7, Math.sin(a) * b.r * 0.7); } ctx.stroke();
    ctx.restore();
  }, top(e, ctx, w) {   // ice-blade arcs whirling at chest height + a snow storm swirling round him
    if (!run.spinning) return;
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6), h = (p.height || 110) * (p.scaleK || 1), cy = e.y - h * 0.45;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x, cy, b.r * 0.8, L.c, 0.16 * k); ctx.restore();
    ctx.save(); ctx.shadowColor = L.c; ctx.shadowBlur = 16; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {   // ice-blade trails
      const a0 = T * 10 + i * TAU / 3, rr = b.r * (0.6 + 0.08 * (i % 2)), yo = cy + (i - 1) * 12;
      ctx.strokeStyle = rgba(L.c, 0.75 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(e.x, yo, rr, rr * 0.38, 0, a0, a0 + 1.2); ctx.stroke();
      ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(e.x, yo, rr, rr * 0.38, 0, a0 + 0.8, a0 + 1.2); ctx.stroke();
    }
    ctx.restore();
    const sw = [];   // 4 ice great-swords orbiting him, drawn back to front
    for (let i = 0; i < 4; i++) { const a = T * 4 + i * TAU / 4; sw.push({ a, x: e.x + Math.cos(a) * b.r * 0.78, y: cy + Math.sin(a) * b.r * 0.3 }); }
    sw.sort((u, v) => u.y - v.y);
    for (const q of sw) { ctx.save(); ctx.translate(q.x, q.y + 30); ctx.rotate(Math.cos(q.a) * 0.35); iceSword(ctx, 0, 0, 78, k * (0.75 + 0.25 * Math.sin(q.a)), L); ctx.restore(); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const f of flakes) { const a = f.a + T * 4, x = e.x + Math.cos(a) * b.r * f.r, y = e.y - f.h + Math.sin(a) * b.r * f.r * 0.35; ctx.fillStyle = rgba(WHITE, 0.85 * k); ctx.beginPath(); ctx.arc(x, y, f.s * 0.5, 0, TAU); ctx.fill(); glow(ctx, x, y, f.s * 2, L.c2, 0.5 * k); }
    ctx.restore();
  }, lights(e, Lt) { if (run.spinning) Lt.add(e.x, e.y - 40, b.r * 1.4, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_ZUMAO = {
  zumao_skill: { cast: skill },
  zumao_ult: { cast: ult },
};
