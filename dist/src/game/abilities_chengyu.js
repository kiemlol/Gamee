// CHENG YU (C104, class mage, fan; MyTeamWarlords 2026-10-27). Art = c071_lusu #2 (assets/src/c104_chengyu/install_chengyu_hero.py).
// User kit: "สกิล ปล่อยลูกไฟลงพื้น stun 2 วิและติดไฟไหม้ / อัลติ ปล่อยหงส์เพลิงพุ่งผ่านแนวลึก ทำให้ติดไฟไหม้ ทำสกิลสวยๆเรืองแสง ที่พื้นมีสะเก็ดไฟ".
//   basic          magefire_basic, his own basic stats
//   chengyu_skill  Falling Star    a blazing meteor (skills/fire_meteor) drops on the aim (<= reach): every foe within `r` takes
//                                  dmg x intBoost, is STUNNED `stun` (2) s (bosses `bossStun`) and BURNS (`burn` stacks); embers glow on the
//                                  ground for `embers` s
//   chengyu_ult    Phoenix Charge  a fire PHOENIX (skills/fire_phoenix) flies `len` px forward through the whole depth of the field
//                                  (`width` px wide): every foe it passes takes dmg x intBoost and BURNS (`burn` stacks); a trail of embers
//                                  burns on the ground behind it
//   (sprites from codex fire_fx, cut by assets/src/c104_chengyu/cut_fx.py; drawn flames when missing)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Sunfire (orange + gold)   b Crimson (red + amber)   c Azure (blue fire)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const FIRE_LOOK = {
  a: { c: '#ff7a1a', c2: '#ffe08a', d: '#5a1400', hot: '#fff4c0', tint: null },
  b: { c: '#ff3a2a', c2: '#ffb050', d: '#4a0008', hot: '#ffe0b0', tint: '#ff4a3a' },
  c: { c: '#3a9aff', c2: '#a0e8ff', d: '#0a1a4a', hot: '#e8f8ff', tint: '#4aa8ff', tintA: 0.85 },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
export function burnN(t, src, n) { let k = 0; for (let i = 0; i < n; i++) if (addEffect(t, 'burn', src)) k++; return k; }
export function aimAt(world, p, aim, reach) {
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 300, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  if (dl > reach) { dx *= reach / dl; dy *= reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  p.facing = dx >= 0 ? 1 : -1; return [X, Y];
}
/** A fire sprite with the look's tint, drawn twice (normal + a lighter glow pass). */
export function fireSprite(ctx, id, x, y, o, L, k) {
  const img = assets.img(id); if (!img || !img.width || k <= 0.01) return false;
  const t = L.tint ? { tint: L.tint, tintAlpha: L.tintA || 0.5 } : {};
  drawSprite(ctx, id, x, y, Object.assign({ raw: true, alpha: k }, o, t));
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, id, x, y, Object.assign({ raw: true, alpha: 0.3 * k }, o, t)); ctx.restore();
  return true;
}
/** Glowing embers scattered on the ground around (x, y) within radius r, flickering. */
export function embers(ctx, x, y, r, L, k, T, n = 18, seed = 0) {
  if (k <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = (i + seed) * 2.39996, q = Math.sqrt(((i * 0.618 + seed * 0.13) % 1)), ex = x + Math.cos(a) * r * q, ey = y + Math.sin(a) * r * q * SQ;
    const f = 0.55 + 0.45 * Math.sin(T * (5 + (i % 4)) + i * 1.7);
    glow(ctx, ex, ey, 5 + (i % 3) * 2, L.c2, 0.8 * k * f); glow(ctx, ex, ey, 2, L.hot, k * f);
    if (i % 3 === 0) { const q2 = (T * 0.9 + i * 0.21) % 1; glow(ctx, ex + Math.sin(T * 3 + i) * 5, ey - q2 * 40, 2.5, L.c2, (1 - q2) * 0.8 * k); }
  }
  ctx.restore();
}

// ================================================================================================== skill: Falling Star
function skill(world, p, aim) {
  const b = S(p).skill, L = FIRE_LOOK[b.style] || FIRE_LOOK.a, [X, Y] = aimAt(world, p, aim, b.reach);
  p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'FALLING STAR', L.c2); shout(p, 'star', 0.8, 1.4);
  sfx(world, 'whoosh', X, { pitch: 0.6, vol: 0.5 });
  const run = { hits: 0, stunned: 0, burned: 0, done: false };
  spawnEffect(world, { x: X, y: Y, life: b.fall + b.embers, topLayer: true, update(e, w) {
    if (run.done || e.t < b.fall) return;
    run.done = true;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - X, (t.y - Y) / SQ) > b.r) continue;   // AREA meteor
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'fire', dmgType: 'magic', isSkill: true, color: L.c2, flash: 0.15, knockback: 0, aoe: true });
      if (dd > 0) run.hits++;
      if (!live(t)) continue;
      const st = t.boss ? b.bossStun : b.stun; applyStatus(t, { stun: st, source: p }); if (t.status) t.status.stun = Math.max(t.status.stun || 0, st); run.stunned++;
      if (burnN(t, p, b.burn)) run.burned++;
      impactFx(w, t.x, hy(t), L.c, 1.2);
    }
    w.shake && w.shake(9, 0.3); w.fx.ring(X, Y, 10, b.r * 1.1, L.c2, 0.4, 12);
    w.particles.burst('spark', X, Y - 20, 40, { colors: [L.hot, L.c2, L.c], speed: 3.4 }); w.particles.burst('dust', X, Y, 24, { r: b.r * 0.5 });
    sfx(w, 'explosion', X, { pitch: 0.9, vol: 0.7 });
  }, ground(e, ctx, w) {   // the target circle while it falls, then a scorched glowing crater with embers
    const T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
    if (e.t < b.fall) {
      const u = e.t / b.fall; ctx.strokeStyle = rgba(L.c2, 0.4 + 0.5 * u); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r * u); g.addColorStop(0, rgba(L.c, 0.35 * u)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.restore(); return;
    }
    const k = Math.max(0, Math.min(1, (e.life - e.t) / 0.8)), t2 = e.t - b.fall;
    const g = ctx.createRadialGradient(0, 0, 6, 0, 0, b.r); g.addColorStop(0, rgba(L.hot, 0.6 * k * Math.max(0.3, 1 - t2))); g.addColorStop(0.5, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.6 * k); ctx.lineWidth = 2.5; ctx.shadowColor = L.c; ctx.shadowBlur = 14;   // glowing cracks
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(Math.cos(a + 0.15) * b.r * 0.5, Math.sin(a + 0.15) * b.r * 0.5); ctx.lineTo(Math.cos(a - 0.05) * b.r * 0.85, Math.sin(a - 0.05) * b.r * 0.85); ctx.stroke(); }
    ctx.restore();
    const im = assets.img('skills/fire_embers'); if (im && im.width) fireSprite(ctx, 'skills/fire_embers', X, Y + 4, { scale: b.r * 1.8 / im.width, ax: 0.5, ay: 0.5 }, L, 0.85 * k);
    embers(ctx, X, Y, b.r * 1.05, L, k, T, 22);
  }, top(e, ctx, w) {   // the meteor falling from high above, then the flash and a rising fire burst
    const T = (w && w.time) || e.t;
    if (e.t < b.fall) {
      const u = e.t / b.fall, x = X - 160 * (1 - u), y = Y - 620 * (1 - u) * (1 - u * 0.15);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 70, L.c, 0.6); glow(ctx, x, y, 30, L.hot, 0.9); ctx.restore();
      const im = assets.img('skills/fire_meteor');
      if (!(im && im.width && fireSprite(ctx, 'skills/fire_meteor', x, y + 30, { scale: 180 / im.height, ax: 0.5, ay: 1, rot: -0.25 }, L, 1))) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 8; i++) glow(ctx, x - i * 6, y - i * 18, 26 - i * 2.5, L.c2, 0.6); ctx.restore(); }
      return;
    }
    const t2 = e.t - b.fall; if (t2 > 0.6) return;
    const q = t2 / 0.6;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 20, b.r * (0.6 + q), L.c2, 0.8 * (1 - q)); glow(ctx, X, Y - 10, b.r * 0.4, WHITE, 0.9 * (1 - q) * (1 - q));
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12, rr = b.r * 0.9 * q; glow(ctx, X + Math.cos(a) * rr, Y + Math.sin(a) * rr * SQ - 40 * Math.sin(q * Math.PI), 10, L.c2, 0.8 * (1 - q)); }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X, Y - 30, b.r * 1.6, { color: L.c, intensity: e.t < b.fall ? 0.4 : 0.9 * Math.max(0.3, 1 - (e.t - b.fall)), glow: 0.6 }); } });
  return run;
}

// ================================================================================================== ult: Phoenix Charge
function ult(world, p, aim) {
  const b = S(p).ult, L = FIRE_LOOK[b.style] || FIRE_LOOK.a;
  const ang = aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, X0 = p.x, Y0 = p.y;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'PHOENIX CHARGE', L.c2); shout(p, 'phoenix', 1, 1.6, true);
  sfx(world, 'fire', X0, { pitch: 0.6, vol: 0.8 }); sfx(world, 'whoosh', X0, { pitch: 0.5, vol: 0.6 });
  const run = { hits: 0, burned: 0, hit: new Set() };
  const spd = b.len / b.travel, pt = (a, s = 0) => [X0 + ux * a + nx * s, Y0 + (uy * a + ny * s) * SQ];
  spawnEffect(world, { x: X0, y: Y0, life: b.travel + b.trail, topLayer: true, update(e, w) {
    if (e.t > b.travel) return;
    const d = e.t * spd;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || run.hit.has(t)) continue;   // AREA charge line
      const rx = t.x - X0, ry = (t.y - Y0) / SQ, along = rx * ux + ry * uy, side = Math.abs(rx * nx + ry * ny);
      if (along < -20 || along > d || side > b.width / 2) continue;
      run.hit.add(t);
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'fire', dmgType: 'magic', isUlt: true, color: L.c2, flash: 0.15, knockback: 0, aoe: true });
      if (dd > 0) run.hits++;
      if (live(t) && burnN(t, p, b.burn)) run.burned++;
      impactFx(w, t.x, hy(t), L.c, 1.2); w.particles.burst('spark', t.x, hy(t), 16, { colors: [L.hot, L.c2, L.c], speed: 2.6 });
    }
  }, ground(e, ctx, w) {   // the burning trail: a glowing scorched band + embers along the whole path
    const T = (w && w.time) || e.t, d = Math.min(b.len, e.t * spd), k = e.t <= b.travel ? 1 : Math.max(0, 1 - (e.t - b.travel) / b.trail);
    ctx.save(); ctx.translate(X0, Y0); ctx.scale(1, SQ); ctx.rotate(Math.atan2(uy, ux)); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba(L.c, 0.12 * k)); g.addColorStop(0.8, rgba(L.c, 0.3 * k)); g.addColorStop(1, rgba(L.c2, 0.5 * k));
    ctx.fillStyle = g; ctx.fillRect(0, -b.width * 0.35, d, b.width * 0.7);
    ctx.restore();
    for (let i = 1; i <= 7; i++) { const a = d * i / 7.5; if (a < 20) continue; const [x, y] = pt(a, Math.sin(i * 2.3) * b.width * 0.15); embers(ctx, x, y, b.width * 0.42, L, k, T, 6, i * 5); }
  }, top(e, ctx, w) {   // the phoenix: the sprite (or a drawn fire bird) with a long flame tail and a bright aura
    if (e.t > b.travel + 0.15) return;
    const T = (w && w.time) || e.t, d = Math.min(b.len, e.t * spd), kf = Math.min(1, e.t * 8) * (e.t > b.travel ? 1 - (e.t - b.travel) / 0.15 : 1);
    const [x, y0] = pt(d), y = y0 - 70 - Math.sin(T * 9) * 6;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= 12; i++) { const [tx, ty] = pt(Math.max(0, d - i * 26)); glow(ctx, tx, ty - 70 + Math.sin(T * 9 + i) * 4, 34 - i * 2, i < 4 ? L.c2 : L.c, 0.55 * kf * (1 - i / 13)); }
    glow(ctx, x, y, 120, L.c, 0.5 * kf); glow(ctx, x, y, 50, L.hot, 0.7 * kf);
    ctx.restore();
    const im = assets.img('skills/fire_phoenix');
    if (!(im && im.width && fireSprite(ctx, 'skills/fire_phoenix', x, y, { scale: 230 / im.width, ax: 0.62, ay: 0.5, flip: ux < 0, rot: ux < 0 ? -Math.atan2(uy * SQ, -ux) : Math.atan2(uy * SQ, ux) }, L, kf))) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(ux < 0 ? -1 : 1, 1);
      const flap = Math.sin(T * 18) * 0.5;
      for (const sgn of [-1, 1]) { ctx.fillStyle = rgba(L.c2, 0.75 * kf); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-40, sgn * (60 + flap * 30), -110, sgn * (50 + flap * 40)); ctx.quadraticCurveTo(-60, sgn * 18, 0, 0); ctx.fill(); }
      glow(ctx, 18, -4, 16, WHITE, 0.9 * kf); ctx.restore();
    }
  }, lights(e, Lt) { const d = Math.min(b.len, e.t * spd); Lt.add(X0 + ux * d, Y0 + uy * d * SQ - 60, 260, { color: L.c, intensity: e.t <= b.travel ? 1 : 0.4, glow: 0.7 }); } });
  return run;
}

export const ABILITIES_CHENGYU = {
  chengyu_skill: { cast: skill },
  chengyu_ult: { cast: ult },
};
