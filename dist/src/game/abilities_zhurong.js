// LADY ZHURONG จกหยง (C043, class thief = AS, twin daggers; MyTeam Warlords 2026-10-31). Art = design c043_zhurong #2 (+ looks d6 / d9 / d10,
// assets/src/c043_zhurong/install_zr_hero.py / install_zr_looks.py). User kit: "สกิล หายตัว ความเร็วในการเคลื่อนที่+25% Critical+20 อัลติ ปล่อยใบมีด
// รอบๆตัว 3 ครั้ง ทำให้ศัตรูช้าลง 25% และติดเลือดไหล+2 ต่อครั้งที่โดน / สกิลติดตัวเพิ่ม ตี ดับเบิ้ล แบบโจร / ทำสกิล 3 แบบ".
//   basic          thief_basic (two dagger stabs per swing), her own basic stats
//   trait          thief_double  the THIEF's DOUBLE, always on: every basic hit has `doubleChance` (30%, the thief Frenzy chance) to hit
//                                DOUBLE (x2 damage, the DOUBLE! badge) - combat.js dealDamage reads trait.doubleChance
//   zhurong_skill  Fire Shadow   she VANISHES for `dur` (5) s under the stealth rule (memory feedback-stealth-rule, the shared flags
//                                _wyHide / vanishT / untargetable / _wyReveal of Wei Yan / Ling Tong): targeted physical + magic attacks
//                                miss her, foes lose her; ground AoE magic still hits and REVEALS her. The whole `dur` (even after a
//                                reveal): move speed +`speed` (25%, buffs.speed) and Critical +`crit` (20 points, combat.js _hdCrit).
//                                She stays hidden while she attacks (the same as every other vanish of the game). Visual: a see-through
//                                shimmer silhouette + a glowing trail of fire feathers / embers behind her while she moves.
//   zhurong_ult    Flying Blade Storm   `waves` (3) pulses `gap` s apart: a ring of `blades` spinning glowing blades flies out round her
//                                body; every pulse hits each foe within `r` for `dmg`, SLOWS it `slow` (25%, `slowDur` s, refreshed by
//                                every hit; combat.js applyStatus) and adds BLEED +`bleedLv` (2) levels (effects.js 'bleed')
// Looks (stats.skill.style / stats.ult.style, 3 each): a Fire Queen (red-gold)  b Jungle Jade (jade-gold)  c Shadow Violet (violet-rose).
// Every glow has a SOLID coloured under-layer (source-over) so it reads on bright maps.
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba, dot, bakedShape } from '../core/render.js';
import { Q } from '../core/quality.js';
import { sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const ZR_LOOK = {
  a: { name: 'Fire Queen', c: '#ff5a1a', c2: '#ffd23a', solid: '#b02a08', d: '#3a0c00', feather: ['#ff3a1a', '#ff9a2a', '#ffd23a'] },
  b: { name: 'Jungle Jade', c: '#2adf8a', c2: '#e8ff8a', solid: '#108a50', d: '#04301a', feather: ['#2adf8a', '#9aff5a', '#ffd86a'] },
  c: { name: 'Shadow Violet', c: '#b45aff', c2: '#ff8ad8', solid: '#5a1a9a', d: '#1a0630', feather: ['#b45aff', '#ff5aa8', '#e0b8ff'] },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const H = (p) => (p.height || 108) * (p.scaleK || 1);
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function buff(p, key, v, t) { const B = p.buffs && p.buffs[key]; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }
function reveal(world, p, quiet) {
  if (!p._wyHide) return;
  p._wyHide = false; p.vanishT = 0; p.untargetable = false;
  if (!quiet) { p._zrRevealed = (p._zrRevealed || 0) + 1; floatLabel(world, p, 'REVEALED!', '#ff8a6a'); world.particles.burst('smoke', p.x, p.y - 40, 8, { r: 30 }); }
}
/** A feather (leaf shape) at (x, y), angle a, length l: solid dark rim, colour body, bright glowing quill. */
// (2026-11-10, renderer step 3: her trail drew dozens of these as curves every frame) the same feather, baked once per colour + size into
// two pictures - the solid rim (drawn normally) and the glowing body + quill (drawn as light) - then stamped turned
const FS = 3;   // baked at 3x for sharpness when the fight is zoomed in
function featherPics(l, col, solid) {
  const W = l * 1.2 * FS, Hh = l * 0.7 * FS;
  const at = (g) => { g.translate(W / 2, Hh / 2); g.scale(FS, FS); };
  const leaf = (g, len, wd) => { g.beginPath(); g.moveTo(-len, 0); g.quadraticCurveTo(0, -wd, len, 0); g.quadraticCurveTo(0, wd, -len, 0); };
  const rim = bakedShape(`zrF0|${solid}|${l}`, W, Hh, (g) => { at(g); g.fillStyle = solid; leaf(g, l * 0.55, l * 0.3); g.fill(); });
  const lit = bakedShape(`zrF1|${col}|${l}`, W, Hh, (g) => { at(g); g.fillStyle = rgba(col, 0.9); leaf(g, l * 0.45, l * 0.2); g.fill();
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(WHITE, 0.7); g.lineWidth = 1.2; g.beginPath(); g.moveTo(-l * 0.5, 0); g.lineTo(l * 0.45, 0); g.stroke(); });
  return { rim, lit, w: W / FS, h: Hh / FS };
}
function feather(ctx, x, y, a, l, col, solid, k) {
  const F = featherPics(l, col, solid), ga = ctx.globalAlpha;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = ga * 0.75 * k; ctx.drawImage(F.rim, -F.w / 2, -F.h / 2, F.w, F.h);
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * k; ctx.drawImage(F.lit, -F.w / 2, -F.h / 2, F.w, F.h);
  ctx.restore(); ctx.globalAlpha = ga; glow(ctx, x, y, l * 0.9, col, 0.35 * k);
}

// ================================================================================================== skill: Fire Shadow (vanish)
function skill(world, p) {
  const b = S(p).skill, L = ZR_LOOK[b.style] || ZR_LOOK.a, until = world.time + b.dur;
  buff(p, 'speed', b.speed, b.dur); p._hdCrit = b.crit; p._hdCritUntil = until;   // +move speed, +Critical points (combat.js _hdCrit*)
  p._zrUntil = until; p._zrCasts = (p._zrCasts || 0) + 1;
  p._wyHide = true; p.vanishT = b.dur; p.untargetable = true; p._wyReveal = (w) => reveal(w, p);
  for (const e of world.enemies) if (e.target === p) { e.target = null; e.retarget = 0; }
  p.poseF = 2; p.poseT = 0.3;
  floatLabel(world, p, `FIRE SHADOW  SPEED +${Math.round(b.speed * 100)}%  CRIT +${b.crit}`, L.c2); shout(p, 'shadow', 0.9, 1.5, true);
  world.particles.burst('smoke', p.x, p.y - 30, 10, { r: 30 }); world.particles.burst('spark', p.x, p.y - 50, 26, { colors: [WHITE, L.c2, L.c], speed: 2.2 });
  world.fx.ring(p.x, p.y, 10, 140, L.c, 0.35, 8);
  sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.8 }); sfx(world, 'whoosh', p.x, { vol: 0.4, pitch: 1.3 });
  const run = { revealed: false, motes: [], until };
  if (p._zrFx && !p._zrFx.dead) p._zrFx.t = p._zrFx.life;
  p._zrFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: run, update(e, w, dt) {
    if (gone(p) || p._zrFx !== e) { if (p._zrFx === e) reveal(w, p, true); e.t = e.life; return; }
    e.x = p.x; e.y = p.y;
    if (p._wyHide) { p.vanishT = Math.max(0.0001, b.dur - e.t); p.untargetable = true; } else run.revealed = true;
    e.after = (e.after || 0) - dt; e.drop = (e.drop || 0) - dt;
    if (p._wyHide && p.moving && !(e.after > 0)) { e.after = 0.09; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: H(p), flip: p.facing < 0, color: L.c, dur: 0.32, alpha: 0.16 }); }
    if (p.moving && !(e.drop > 0)) {   // the trail: fire feathers + embers drop behind her and drift up
      e.drop = 0.03; const f = p.facing || 1;
      for (let i = 0; i < 3; i++) run.motes.push({ x: p.x - f * (10 + Math.random() * 24), y: p.y - H(p) * (0.2 + Math.random() * 0.6), vx: -f * (20 + Math.random() * 40), vy: -20 - Math.random() * 30,
        a: Math.random() * TAU, va: (Math.random() - 0.5) * 6, t: 0, life: 0.8 + Math.random() * 0.5, col: L.feather[(Math.random() * 3) | 0], ember: Math.random() < 0.45 });
    }
    for (const m of run.motes) { m.t += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.a += m.va * dt; m.vx *= 0.96; }
    run.motes = run.motes.filter((m) => m.t < m.life);
  }, end(e, w) { if (p._zrFx === e || !p._zrFx || p._zrFx.dead) reveal(w, p, true); }, top(e, ctx, w) {
    const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 3), T = (w && w.time) || e.t, h = H(p), cy = p.y - h * 0.5;
    ctx.save();
    for (let j = 0, st = Q.fxStep || 1; j < run.motes.length; j += st) { const m = run.motes[j], q = m.t / m.life, a = Math.sin(q * Math.PI) * k;
      if (m.ember) { ctx.globalCompositeOperation = 'source-over'; dot(ctx, m.x, m.y, 3.4, L.solid, 0.7 * a); ctx.globalCompositeOperation = 'lighter'; glow(ctx, m.x, m.y, 16, m.col, a); glow(ctx, m.x, m.y, 5, WHITE, a); }
      else feather(ctx, m.x, m.y, m.a, 24, m.col, L.solid, a); }
    if (p._wyHide) {   // the shimmer silhouette: heat-haze bands sweep up her body + a soft rim of light, glowing eyes
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.35 * k); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(p.x, cy, h * 0.32, h * 0.52, 0, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.5 * k); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, cy, h * 0.32 + Math.sin(T * 9) * 2, h * 0.52, 0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 4; i++) { const u = (T * 0.9 + i / 4) % 1, y = p.y - u * h, w2 = h * 0.3 * Math.sin(u * Math.PI) + 6;
        ctx.strokeStyle = rgba(i % 2 ? L.c : L.c2, 0.45 * Math.sin(u * Math.PI) * k); ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(p.x - w2, y); ctx.quadraticCurveTo(p.x, y - 6 + Math.sin(T * 12 + i) * 4, p.x + w2, y); ctx.stroke(); }
      glow(ctx, p.x, cy, h * 0.75, L.c, 0.22 * k);
      const f = p.facing || 1; glow(ctx, p.x + f * 12, p.y - h * 0.68, 8, L.c2, 0.9 * k);
    } else { ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, cy, h * 0.6, L.c, 0.18 * k); }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(p.x, p.y - 50, 160, { color: L.c, intensity: 0.45, glow: 0.3 }); } });
  return run;
}

// ================================================================================================== ult: Flying Blade Storm
/** A small glowing blade, tip toward +x: solid dark under-layer, the coloured blade, a white core. */
function blade(ctx, x, y, a, len, col, solid, k) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(solid, 0.85 * k);
  ctx.beginPath(); ctx.moveTo(len * 0.62, 0); ctx.lineTo(-len * 0.1, -len * 0.17); ctx.lineTo(-len * 0.45, -len * 0.08); ctx.lineTo(-len * 0.45, len * 0.08); ctx.lineTo(-len * 0.1, len * 0.17); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(col, 0.95 * k);
  ctx.beginPath(); ctx.moveTo(len * 0.55, 0); ctx.lineTo(-len * 0.08, -len * 0.11); ctx.lineTo(-len * 0.08, len * 0.11); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(WHITE, 0.85 * k); ctx.beginPath(); ctx.moveTo(len * 0.45, 0); ctx.lineTo(0, -len * 0.04); ctx.lineTo(0, len * 0.04); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(col, 0.9 * k); ctx.fillRect(-len * 0.42, -len * 0.05, len * 0.3, len * 0.1);   // the grip
  ctx.restore(); glow(ctx, x, y, len * 0.7, col, 0.45 * k);
}

function ult(world, p) {
  const b = S(p).ult, L = ZR_LOOK[b.style] || ZR_LOOK.a;
  p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'FLYING BLADE STORM!', L.c2); shout(p, 'storm', 1, 1.6, true);
  sfx(world, 'whoosh', p.x, { pitch: 0.7, vol: 0.6 });
  const run = { waves: 0, hits: 0, bled: 0, slowed: 0, hitFoes: new Set(), perWave: [] };
  const OUT = 0.38, end = b.delay + (b.waves - 1) * b.gap + OUT + 0.35;
  return Object.assign(spawnEffect(world, { x: p.x, y: p.y, life: end, topLayer: true, data: run, update(e, w) {
    if (!gone(p)) { e.x = p.x; e.y = p.y; }
    while (run.waves < b.waves && e.t >= b.delay + run.waves * b.gap) {   // one pulse
      const n = run.waves++; let hit = 0;
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || Math.hypot(t.x - e.x, (t.y - e.y) / SQ) > b.r) continue;
        const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c, flash: 0.08, knockback: 12, aoe: true });
        if (dd > 0) { run.hits++; hit++; run.hitFoes.add(t); }
        if (!liveA(t)) continue;
        applyStatus(t, { slow: { amt: b.slow, dur: b.slowDur } }); run.slowed++;
        for (let i = 0; i < b.bleedLv; i++) addEffect(t, 'bleed', p);
        run.bled++;
        w.particles.burst('spark', t.x, t.y - (t.height || 80) * 0.5, 6, { colors: [WHITE, L.c2, L.c], speed: 1.6 });
      }
      run.perWave.push(hit);
      w.fx.ring(e.x, e.y, 20, b.r, L.c, 0.32, 9); w.fx.ring(e.x, e.y, 10, b.r * 0.7, L.c2, 0.26, 5);
      w.particles.burst('spark', e.x, e.y - 50, 22, { colors: [WHITE, L.c2, L.c], speed: 2.6 });
      w.shake && w.shake(3, 0.1); sfx(w, 'slash', e.x, { pitch: 1.1 + n * 0.12, vol: 0.55 }); sfx(w, 'whoosh', e.x, { pitch: 1.4, vol: 0.3 });
      if (p.poseF != null) { p.poseF = n % 2 ? 2 : 3; p.poseT = 0.2; }
    }
  }, ground(e, ctx, w) {   // the storm seal under her feet: solid ring first, then the glow
    const k = Math.min(1, e.t * 5, (end - e.t) * 3), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, SQ);
    ctx.fillStyle = rgba(L.d, 0.25 * k); ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.solid, 0.8 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) { const a = T * 2.2 + i * TAU / 8; ctx.beginPath(); ctx.arc(0, 0, b.r - 8, a, a + 0.5); ctx.stroke(); }
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.25 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.restore();
  }, top(e, ctx) {   // every wave: a ring of spinning blades flies out round her body + one bright burst
    const h = H(p), cy = e.y - h * 0.45;
    ctx.save();
    for (let n = 0; n < run.waves; n++) {
      const u = (e.t - b.delay - n * b.gap) / OUT; if (u < 0 || u > 1.25) continue;
      const q = Math.min(1, u), k = Math.min(1, (1.25 - u) * 4), ease = 1 - (1 - q) * (1 - q), R = 30 + (b.r - 30) * ease, spin = u * 9 + n;
      if (u < 0.3) {   // the burst of this wave: a solid shock ring + a bright flash
        const f = 1 - u / 0.3, rr = 40 + R * 0.9;
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.7 * f); ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(e.x, cy, rr, rr * SQ, 0, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x, cy, 130 * (0.5 + u), L.c, 0.8 * f); glow(ctx, e.x, cy, 50, WHITE, 0.9 * f);
        ctx.strokeStyle = rgba(L.c2, 0.9 * f); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(e.x, cy, rr, rr * SQ, 0, 0, TAU); ctx.stroke();
      }
      for (let i = 0; i < b.blades; i++) {
        const a = i * TAU / b.blades + n * 0.35 + ease * 1.3, x = e.x + Math.cos(a) * R, y = cy + Math.sin(a) * R * SQ;
        if (u < 1) {   // the spin trail: solid under-stroke, then the glow (reads on snow)
          ctx.save(); ctx.translate(e.x, cy); ctx.scale(1, SQ);
          ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.6 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, Math.max(1, R), a - 0.5, a, false); ctx.stroke();
          ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, Math.max(1, R), a - 0.5, a, false); ctx.stroke(); ctx.restore();
        }
        blade(ctx, x, y, a + spin, 50, i % 2 ? L.c : L.c2, L.solid, k);
      }
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(e.x, e.y - 50, b.r * 1.6, { color: L.c, intensity: 0.6, glow: 0.45 }); } }), { run });
}

function ultCast(world, p) { const e = ult(world, p); return e.run; }

export const ABILITIES_ZHURONG = {
  zhurong_skill: { cast: skill },
  zhurong_ult: { cast: ultCast },
};
