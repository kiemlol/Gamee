// FA ZHENG (C103, class mage, staff; MyTeamWarlords 2026-10-27). Art = c068_xunyu #9 (assets/src/c103_fazheng/install_fz_hero.py).
// User kit: "สกิลเป็น ปล่อยคลื่นไฟ ไปที่พื้นหน้ากระดาน โดนแล้วติดไฟไหม้ ทำออร่าไฟเรืองแสงสวยๆ / อัลติเป็น ปล่อยลาวาลงที่พื้น แบบเดือดปุดๆ
// เรืองแสง ใครโดนติดไฟไหม้รุนแรง และใครเดินผ่านมีโอกาสติดไฟไหม้ 50%".
//   basic        magefire_basic, his own basic stats
//   fazheng_skill  Fire Front    a WIDE wall of glowing flame (`width` px) runs `len` px forward along the ground: every foe it reaches
//                                takes dmg x intBoost and BURNS (`burn` stacks of the burn effect)
//   fazheng_ult    Lava Pool     molten lava splashes down at the aim (<= reach): every foe within `r` takes dmg x intBoost and BURNS HARD
//                                (`burnHard` stacks); the bubbling glowing pool stays `field` s - each foe walking in it rolls a `walkChance`
//                                (50%) chance to catch fire once every `walkCd` s
// Looks (stats.skill.style / stats.ult.style, 3 each): a Inferno (orange + gold)   b Crimson (red + amber)   c Spirit (blue-violet fire)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ff7a1a', c2: '#ffe08a', d: '#5a1400', hot: '#fff4c0' },
  b: { c: '#ff3a2a', c2: '#ffb050', d: '#4a0008', hot: '#ffe0b0' },
  c: { c: '#8a5aff', c2: '#7ae0ff', d: '#1a0a4a', hot: '#e8f0ff' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function burn(t, src, n) { let k = 0; for (let i = 0; i < n; i++) if (addEffect(t, 'burn', src)) k++; return k; }

/** One flame tongue (foot at (x, y), height h) in lighter mode. */
function flame(ctx, x, y, h, w, L, k, T, seed) {
  if (h < 2 || k <= 0.01) return;
  const sw = Math.sin(T * 11 + seed) * w * 0.35, g = ctx.createLinearGradient(x, y, x, y - h);
  g.addColorStop(0, rgba(L.hot, 0.85 * k)); g.addColorStop(0.35, rgba(L.c2, 0.7 * k)); g.addColorStop(0.75, rgba(L.c, 0.45 * k)); g.addColorStop(1, rgba(L.c, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w, y);
  ctx.bezierCurveTo(x - w, y - h * 0.4, x + sw - w * 0.3, y - h * 0.7, x + sw, y - h);
  ctx.bezierCurveTo(x + sw + w * 0.3, y - h * 0.7, x + w, y - h * 0.4, x + w, y); ctx.closePath(); ctx.fill();
}

// ================================================================================================== skill: Fire Front
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, X0 = p.x, Y0 = p.y;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'FIRE FRONT', L.c2); shout(p, 'fire', 0.8, 1.4);
  sfx(world, 'fire', X0, { pitch: 0.8, vol: 0.7 }); sfx(world, 'whoosh', X0, { pitch: 0.6, vol: 0.5 });
  const run = { hits: 0, burned: 0, hit: new Set() };
  const spd = b.len / b.travel, pt = (s, a) => [X0 + ux * a + nx * s, Y0 + (uy * a + ny * s) * SQ];
  spawnEffect(world, { x: X0, y: Y0, life: b.travel + b.linger, topLayer: true, update(e, w) {
    if (e.t > b.travel) return;
    const d = e.t * spd;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || run.hit.has(t)) continue;
      const rx = t.x - X0, ry = (t.y - Y0) / SQ, along = rx * ux + ry * uy, side = Math.abs(rx * nx + ry * ny);
      if (along < -20 || along > d || side > b.width / 2) continue;
      run.hit.add(t);
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'fire', dmgType: 'magic', isSkill: true, color: L.c2, flash: 0.12, knockback: 0, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t) && burn(t, p, b.burn)) run.burned++;
      impactFx(w, t.x, hy(t), L.c, 1); w.particles.burst('spark', t.x, hy(t), 12, { colors: [L.hot, L.c2, L.c], speed: 2.4 });
    }
  }, ground(e, ctx, w) {   // the scorched glowing track the fire front leaves behind, fading out
    const d = Math.min(b.len, e.t * spd), k = e.t <= b.travel ? 1 : Math.max(0, 1 - (e.t - b.travel) / b.linger);
    ctx.save(); ctx.translate(X0, Y0); ctx.scale(1, SQ); ctx.rotate(Math.atan2(uy, ux)); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.7, rgba(L.c, 0.3 * k)); g.addColorStop(1, rgba(L.c2, 0.55 * k));
    ctx.fillStyle = g; ctx.fillRect(0, -b.width / 2, d, b.width);
    ctx.restore();
  }, top(e, ctx, w) {   // the fire front: a row of tall dancing flames across the whole width + embers, small flames left burning behind
    const T = (w && w.time) || e.t, d = Math.min(b.len, e.t * spd), N = 13;
    const kf = e.t <= b.travel ? Math.min(1, e.t * 8) : Math.max(0, 1 - (e.t - b.travel) / 0.25);
    const kl = e.t <= b.travel ? 1 : Math.max(0, 1 - (e.t - b.travel) / b.linger);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
    for (let j = 1; j <= 3; j++) for (let i = 0; i <= N; i += 2) {   // embers of fire left on the track
      const a = d * (1 - j * 0.24); if (a < 30) continue; const [x, y] = pt((i / N - 0.5) * b.width * 0.9, a + ((i * 37) % 20));
      flame(ctx, x, y, b.height * 0.4 * kl * (0.7 + 0.3 * Math.sin(T * 7 + i + j)), 16, L, 0.7 * kl, T, i * 3 + j);
    }
    if (kf > 0) {
      const order = [...Array(N + 1).keys()].map((i) => ({ i, s: (i / N - 0.5) * b.width })).sort((A, B) => pt(A.s, d)[1] - pt(B.s, d)[1]);
      for (const { i, s } of order) {
        const edge = Math.sin(Math.PI * i / N), [x, y] = pt(s, d), h = b.height * (0.55 + 0.45 * edge) * (0.85 + 0.15 * Math.sin(T * 13 + i * 1.7));
        glow(ctx, x, y - h * 0.35, h * 0.45, L.c, 0.35 * kf);
        flame(ctx, x, y, h, 30, L, kf, T, i);
        flame(ctx, x + 4, y, h * 0.55, 11, { c: L.c2, c2: L.hot, hot: WHITE }, 0.8 * kf, T, i + 9);
      }
      for (let i = 0; i < 20; i++) { const s = ((i * 0.618) % 1 - 0.5) * b.width, q = (T * 2.5 + i * 0.11) % 1, [x, y] = pt(s, d - q * 50); glow(ctx, x + Math.sin(T * 5 + i) * 8, y - b.height * (0.6 + q * 0.8), 4, L.c2, (1 - q) * kf); }
    }
    ctx.restore();
  }, lights(e, Lt) { const d = Math.min(b.len, e.t * spd); Lt.add(X0 + ux * d, Y0 + uy * d * SQ - 40, b.width, { color: L.c, intensity: e.t <= b.travel ? 0.9 : 0.4, glow: 0.6 }); } });
  return run;
}

// ================================================================================================== ult: Lava Pool
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 300, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'LAVA POOL', L.c2); shout(p, 'lava', 1, 1.6, true);
  sfx(world, 'fire', X, { pitch: 0.5, vol: 0.8 });
  const run = { hits: 0, burned: 0, walkBurns: 0, done: false, cd: new Map() };
  const inField = (t) => Math.hypot(t.x - X, (t.y - Y) / SQ) <= b.r;
  const bub = Array.from({ length: 16 }, (_, i) => { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 16) * 0.85; return { x: Math.cos(a) * b.r * q, y: Math.sin(a) * b.r * q * SQ, ph: (i * 0.37) % 1, sp: 0.8 + (i % 5) * 0.15, s: 6 + (i % 4) * 3 }; });
  spawnEffect(world, { x: X, y: Y, life: b.delay + b.field, data: { tick: 0 }, update(e, w, dt) {
    if (e.t < b.delay) return;
    if (!run.done) {
      run.done = true;
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || !inField(t)) continue;
        const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'fire', dmgType: 'magic', isUlt: true, color: L.c2, flash: 0.15, knockback: 0, aoe: true });
        if (dd > 0) run.hits++;
        if (liveA(t) && burn(t, p, b.burnHard)) run.burned++;
        run.cd.set(t, w.time + b.walkCd);   // the splash already set them on fire
        impactFx(w, t.x, hy(t), L.c, 1.3);
      }
      w.shake && w.shake(10, 0.35); w.fx.flashScreen && w.fx.flashScreen(L.c, 0.15, 0.2); w.fx.ring(X, Y, 10, b.r, L.c2, 0.5, 12);
      w.particles.burst('spark', X, Y - 30, 44, { colors: [L.hot, L.c2, L.c], speed: 3.4 });
      sfx(w, 'explosion', X, { pitch: 0.7, vol: 0.6 });
    }
    const d = e.data; d.tick -= dt; if (d.tick > 0) return; d.tick = 0.2;   // walking through the lava: a 50% chance to catch fire, once per walkCd
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!live(t) || !inField(t) || (run.cd.get(t) || 0) > w.time) continue;
      run.cd.set(t, w.time + b.walkCd);
      run.rolls = (run.rolls || 0) + 1;
      if (rng.chance(b.walkChance) && burn(t, p, 1)) { run.walkBurns++; w.particles.burst('spark', t.x, t.y - 10, 8, { colors: [L.hot, L.c2, L.c], speed: 1.6 }); }
    }
  }, ground(e, ctx, w) {   // the molten pool: dark crust rim, glowing lava, slow swirling hot veins and boiling bubbles
    const T = (w && w.time) || e.t, pre = e.t < b.delay, k = pre ? Math.min(1, e.t / b.delay) * 0.5 : Math.max(0, Math.min(1, (e.life - e.t) / 0.8));
    const R = b.r * (pre ? e.t / b.delay : 1) * (1 + 0.015 * Math.sin(T * 3));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.fillStyle = rgba(L.d, 0.75 * k); ctx.beginPath(); ctx.arc(0, 0, R * 1.04, 0, TAU); ctx.fill();   // the crust
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, R); g.addColorStop(0, rgba(L.c2, 0.9 * k)); g.addColorStop(0.5, rgba(L.c, 0.88 * k)); g.addColorStop(0.9, rgba(L.d, 0.9 * k)); g.addColorStop(1, rgba(L.d, 0.6 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 0.96, 0, TAU); ctx.fill();   // the molten lava itself (deep, not washed out)
    ctx.fillStyle = rgba(L.d, 0.45 * k);   // dark cooling crust plates drifting on the surface
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + T * 0.08, rr = R * (0.35 + 0.45 * ((i * 0.53) % 1)); ctx.beginPath(); ctx.ellipse(Math.cos(a) * rr, Math.sin(a) * rr, R * 0.13, R * 0.08, a, 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 22;
    ctx.rotate(T * 0.25); ctx.strokeStyle = rgba(L.hot, 0.55 * k); ctx.lineWidth = 3; ctx.lineCap = 'round';   // hot swirling veins
    for (let i = 0; i < 5; i++) { ctx.beginPath(); const a0 = i * TAU / 5; for (let s = 0; s <= 10; s++) { const q = s / 10, a = a0 + q * 1.6, rr = R * (0.15 + 0.7 * q); s ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); }
    ctx.restore();
    ctx.save(); ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3; ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.ellipse(X, Y, R, R * SQ, 0, 0, TAU); ctx.stroke(); ctx.restore();
  }, top(e, ctx, w) {   // boiling bubbles that swell and pop, little lava splashes and rising heat sparks
    if (e.t < b.delay) return;
    const T = (w && w.time) || e.t, k = Math.max(0, Math.min(1, (e.life - e.t) / 0.8));
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 12;
    const t2 = e.t - b.delay; if (t2 < 0.3) glow(ctx, X, Y - 30, b.r * 0.9, L.c2, 0.6 * (1 - t2 / 0.3));
    for (const B of bub) {
      const q = (T * B.sp + B.ph) % 1, x = X + B.x, y = Y + B.y;
      if (q < 0.75) { const r = B.s * (0.3 + q / 0.75); ctx.fillStyle = rgba(L.c2, 0.55 * k); ctx.beginPath(); ctx.ellipse(x, y - r * 0.4, r, r * 0.75, 0, 0, TAU); ctx.fill(); glow(ctx, x - r * 0.3, y - r * 0.8, r * 0.4, L.hot, 0.8 * k); }
      else { const u = (q - 0.75) / 0.25; for (let j = 0; j < 4; j++) { const a = -Math.PI / 2 + (j - 1.5) * 0.6; glow(ctx, x + Math.cos(a) * u * 16, y - B.s + Math.sin(a) * u * 22 + u * u * 18, 3, L.c2, (1 - u) * k); } }
    }
    for (let i = 0; i < 12; i++) { const q = (T * 0.6 + i * 0.083) % 1, a = i * 2.1; glow(ctx, X + Math.cos(a) * b.r * 0.7 * ((i * 0.37) % 1) + Math.sin(T * 3 + i) * 6, Y + Math.sin(a) * b.r * 0.35 * ((i * 0.37) % 1) - q * 110, 3.5, L.c2, (1 - q) * 0.9 * k); }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X, Y - 30, b.r * 1.6, { color: L.c, intensity: e.t >= b.delay ? 0.9 : 0.3, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_FAZHENG = {
  fazheng_skill: { cast: skill },
  fazheng_ult: { cast: ult },
};
