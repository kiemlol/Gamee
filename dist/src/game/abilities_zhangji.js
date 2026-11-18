// ZHANG JI (C145, class swordman, great sword; MyTeam Warlords 2026-10-27). Art = the NPCTOWN Desert Blade (men5_g2_08_desert = gsword2_m #8,
// assets/src/c145_zhangji/install_zj_hero.py). User kit: "สกิล ฟันไปที่เป้าหมาย 3 ครั้ง มีโอกาสติดเลือดไหล / อัลติ หมุนตัวฟันด้วยดาบ 5 วินาที".
//   basic         swordman_basic (a heavy great-sword cleave), his own basic stats
//   zhangji_skill Sandstorm Triple   locks the foe nearest the aim (<= reach), steps in and cuts it THREE times (`gap` s apart, `dmg` each, the third
//                                    cut heavier x`lastMul`); each cut has `bleedCh` (40%) to add BLEED +1 (effects.js); a sand-gold slash per cut
//   zhangji_ult   Desert Whirlwind   for `dur` (5) s he spins his great sword in a sandstorm: every `tick` s each foe within `r` takes `dmg`
// Looks (stats.skill.style / stats.ult.style, 3 each): a Dune (sand gold + white)   b Mirage (orange + violet)   c Sandstorm (amber + teal)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { addEffect } from './effects.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ffc85a', c2: '#fff4d0', d: '#5a3a10' },
  b: { c: '#ff8a3a', c2: '#d8a8ff', d: '#4a1a20' },
  c: { c: '#ffb02a', c2: '#a0fff0', d: '#3a2a00' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// ================================================================================================== skill: Sandstorm Triple
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 200, ay = aim && aim.y != null ? aim.y : p.y;
  let tgt = null, best = 1e9;
  for (const t of targetsFor(world, p.team || 'player')) { if (!live(t) || Math.hypot(t.x - p.x, t.y - p.y) > b.reach) continue; const d = Math.hypot(t.x - ax, t.y - ay); if (d < best) { best = d; tgt = t; } }
  const run = { target: tgt, cuts: 0, hits: 0, bleeds: 0 };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', L.c2); p.skillCd = Math.min(p.skillCd || 0, 1); return run; }
  const X0 = p.x, Y0 = p.y, dir = tgt.x >= p.x ? 1 : -1, ex = tgt.x - dir * 80, ey = tgt.y;
  p.facing = dir; p.casting = Math.max(p.casting || 0, b.step + b.gap * 3); p.invuln = Math.max(p.invuln || 0, b.step);
  floatLabel(world, p, 'SANDSTORM TRIPLE', L.c2); shout(p, 'triple', 0.8, 1.4);
  sfx(world, 'dash', X0, { pitch: 1, vol: 0.4 });
  const slashes = [];
  spawnEffect(world, { x: tgt.x, y: tgt.y, life: b.step + b.gap * 3 + 0.5, topLayer: true, data: { n: 0 }, update(e, w) {
    if (gone(p)) { e.t = e.life; return; }
    if (e.t < b.step) { const u = e.t / b.step; p.x = X0 + (ex - X0) * u; p.y = Y0 + (ey - Y0) * u; p.poseF = 1; p.poseT = 0.1; return; }
    const d = e.data;
    while (d.n < 3 && e.t >= b.step + d.n * b.gap) {
      d.n++; run.cuts++; p.poseF = d.n % 2 ? 3 : 2; p.poseT = 0.15;
      slashes.push({ t: e.t, a: [-0.6, 0.6, 0][d.n - 1], big: d.n === 3 });
      if (!live(tgt)) continue;
      e.x = tgt.x; e.y = tgt.y;
      const dd = dealDamage(w, tgt, b.dmg * (d.n === 3 ? b.lastMul : 1), { source: p, kind: 'phys', isSkill: true, color: L.c2, flash: 0.1, knockback: d.n === 3 ? 40 : 8, kx: dir, ky: 0 });
      if (dd > 0) run.hits++;
      if (live(tgt) && rng.next() < b.bleedCh) { addEffect(tgt, 'bleed', p); run.bleeds++; }
      impactFx(w, tgt.x, hy(tgt), L.c, d.n === 3 ? 1.4 : 0.9); w.particles.burst('spark', tgt.x, hy(tgt), 12, { colors: [WHITE, L.c2, L.c], speed: 2 });
      sfx(w, 'slash', tgt.x, { pitch: 0.8 + d.n * 0.15, vol: 0.55 }); if (d.n === 3) { w.shake && w.shake(8, 0.2); w.hitstop && w.hitstop(0.06); }
    }
  }, top(e, ctx) {   // three crossing sand-gold crescent slashes over the target, the last one huge
    const th = live(tgt) ? (tgt.height || 80) : 80, X = e.x, Y = e.y - th * 0.5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 22;
    for (const s of slashes) {
      const age = e.t - s.t, life = s.big ? 0.45 : 0.3; if (age > life) continue;
      const k = 1 - age / life, R = s.big ? 110 : 80;
      ctx.save(); ctx.translate(X, Y); ctx.rotate(s.a); ctx.scale(dir, 1);
      ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = s.big ? 18 : 11; ctx.beginPath(); ctx.arc(-R * 0.5, 0, R, -1, 1); ctx.stroke();
      ctx.strokeStyle = rgba(WHITE, 0.95 * k); ctx.lineWidth = s.big ? 5 : 3; ctx.beginPath(); ctx.arc(-R * 0.5, 0, R, -0.8, 0.8); ctx.stroke();
      ctx.restore();
      if (age < 0.15) glow(ctx, X, Y, s.big ? 100 : 60, L.c2, 0.8 * (1 - age / 0.15));
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(e.x, e.y - 40, 200, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Desert Whirlwind
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  floatLabel(world, p, 'DESERT WHIRLWIND', L.c2); shout(p, 'whirl', 1, 1.8, true);
  world.fx.ring(p.x, p.y, 10, b.r, L.c, 0.5, 10);
  sfx(world, 'whoosh', p.x, { pitch: 0.6, vol: 0.7 }); sfx(world, 'slash', p.x, { pitch: 0.7, vol: 0.6 });
  const run = { ticks: 0, hits: 0, spinning: true };
  const grains = Array.from({ length: 40 }, (_, i) => ({ a: i * 2.4, r: 0.3 + 0.7 * ((i * 0.618) % 1), h: 10 + (i % 6) * 18, s: 2 + (i % 3) }));
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.5, topLayer: true, data: { tick: 0 }, update(e, w, dt) {
    if (gone(p)) { e.t = e.life; run.spinning = false; return; }
    e.x = p.x; e.y = p.y;
    if (e.t >= b.dur) { if (run.spinning) { run.spinning = false; w.fx.ring(p.x, p.y, 10, b.r, L.c2, 0.35, 8); w.particles.burst('dust', p.x, p.y, 20, { r: b.r * 0.5 }); } return; }
    p.poseF = Math.floor(e.t * 10) % 2 ? 3 : 2; p.poseT = 0.1; p.facing = Math.floor(e.t * 5) % 2 ? 1 : -1;
    const d = e.data; d.tick -= dt; if (d.tick > 0) return;
    d.tick += b.tick; run.ticks++;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - p.x, (t.y - p.y) / SQ) > b.r) continue;
      if (dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.05, knockback: 14, kx: t.x - p.x, ky: t.y - p.y, aoe: true }) > 0) run.hits++;
    }
    sfx(w, 'slash', p.x, { pitch: 1 + (run.ticks % 3) * 0.12, vol: 0.35 });
  }, ground(e, ctx, w) {   // a swirling sand ring
    if (!run.spinning) return;
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6);
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.c, 0.3 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.rotate(-T * 4); ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); for (let s = 0; s <= 1; s += 0.05) { const a = i * TAU / 4 + s * 3, rr = b.r * (0.2 + 0.8 * s); s ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // great-sword arcs whirling + a sandstorm of glowing grains round him
    if (!run.spinning) return;
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6), h = (p.height || 108) * (p.scaleK || 1), cy = e.y - h * 0.45;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x, cy, b.r * 0.8, L.c, 0.22 * k); ctx.shadowColor = L.c; ctx.shadowBlur = 20; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a0 = T * 12 + i * TAU / 3, rr = b.r * (0.62 + 0.06 * (i % 2)), yo = cy + (i - 1) * 12;
      ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 10; ctx.beginPath(); ctx.ellipse(e.x, yo, rr, rr * 0.38, 0, a0, a0 + 1.4); ctx.stroke();
      ctx.strokeStyle = rgba(WHITE, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(e.x, yo, rr, rr * 0.38, 0, a0 + 0.9, a0 + 1.4); ctx.stroke();
    }
    for (const g of grains) { const a = g.a + T * 5, x = e.x + Math.cos(a) * b.r * g.r, y = e.y - g.h + Math.sin(a) * b.r * g.r * 0.35; glow(ctx, x, y, g.s * 2.5, g.s > 3 ? L.c2 : L.c, 0.7 * k); }
    ctx.restore();
  }, lights(e, Lt) { if (run.spinning) Lt.add(e.x, e.y - 40, b.r * 1.4, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_ZHANGJI = {
  zhangji_skill: { cast: skill },
  zhangji_ult: { cast: ult },
};
