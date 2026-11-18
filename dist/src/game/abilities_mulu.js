// KING MULU (บกล๊กไต๋อ๋อง, C102, class mage, peacock fan; MyTeamWarlords 2026-10-27). Art = c102_mulu #7 (assets/src/c102_mulu/install_mlu_hero.py).
// User kit: "สกิล ปล่อยก้อนหินพุ่งใส่ศัตรู แนวลึก ติด stun 2 วิ / อัลติ ปล่อยก้อนใหญ่ตกลงใส่หัว วาดใหม่ stun 3 วิ ทำสกิลเรืองแสงสวยๆ".
// Rock art = skills/mulu_rock_1..2 (flying rocks), mulu_boulder (the falling giant), mulu_chunks, mulu_crater (codex mlu_rocks, cut by
// assets/src/c102_mulu/cut_fx.py); drawn rocks when missing.
//   basic       magefire_basic, his own basic stats
//   mulu_skill  Stone Lance       a glowing rune rock flies `len` px along the aim through the whole depth of the field: every foe it passes
//                                 (within `width`) takes dmg x intBoost and is STUNNED `stun` (2) s (bosses `bossStun`)
//   mulu_ult    Heaven's Boulder  a HUGE glowing boulder drops out of the sky onto the head of the foe nearest the aim (<= reach) after `fall` s:
//                                 every foe within `r` takes dmg x intBoost and is STUNNED `stun` (3) s (bosses `bossStun`); a glowing crater stays
// Looks (stats.skill.style / stats.ult.style, 3 each): a Sun Rune (gold + orange)   b Jade Rune (green + teal)   c Spirit Rune (violet + cyan)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor, areaFoe } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ffb43a', c2: '#fff0b0', tint: null },
  b: { c: '#3affa0', c2: '#d8fff0', tint: '#5affc0' },
  c: { c: '#a86aff', c2: '#c8f4ff', tint: '#b08aff' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function stun(w, t, s, L) { applyStatus(t, { stun: s }); if (t.status) t.status.stun = Math.max(t.status.stun || 0, s); w.fx.number(t.x, t.y - (t.height || 80) - 10, 0, { text: 'STUN', color: L.c2 }); }
/** A rock sprite (rotated), its rune glow tinted to the look; a drawn rock when the art is missing. */
function rock(ctx, id, x, y, size, rot, L, k = 1) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, size * 1.1, L.c, 0.5 * k); ctx.restore();
  const img = assets.img(id);
  if (img && img.width) {
    drawSprite(ctx, id, x, y, { raw: true, scale: size / Math.max(img.width, img.height), ax: 0.5, ay: 0.5, rot, alpha: k });
    if (L.tint) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, id, x, y, { raw: true, scale: size / Math.max(img.width, img.height), ax: 0.5, ay: 0.5, rot, alpha: 0.35 * k, tint: L.tint, tintAlpha: 0.9 }); ctx.restore(); }
    return;
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = '#6a5a4a'; ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 3;
  ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9, r = size * 0.5 * (0.8 + 0.2 * Math.sin(i * 2.7)); i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-size * 0.2, -size * 0.1); ctx.lineTo(0, size * 0.1); ctx.lineTo(size * 0.2, -size * 0.15); ctx.stroke();
  ctx.restore();
}

// ================================================================================================== skill: Stone Lance
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, X0 = p.x + ux * 30, Y0 = p.y;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'STONE LANCE', L.c2); shout(p, 'stone', 0.8, 1.4);
  sfx(world, 'whoosh', X0, { pitch: 0.5, vol: 0.7 }); sfx(world, 'hit_heavy', X0, { pitch: 0.6, vol: 0.4 });
  const run = { hits: 0, stunned: 0, hit: new Set() };
  const spd = b.len / b.travel, Z = 54;
  spawnEffect(world, { x: X0, y: Y0, life: b.travel + 0.3, topLayer: true, update(e, w) {
    if (e.t > b.travel) return;
    const d = e.t * spd, cx = X0 + ux * d, cy = Y0 + uy * d * SQ;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || run.hit.has(t)) continue;
      if (Math.abs((t.x - cx) * nx + ((t.y - cy) / SQ) * ny) > b.width / 2 || Math.abs((t.x - cx) * ux + ((t.y - cy) / SQ) * uy) > 40) continue;
      run.hit.add(t);
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'magic', dmgType: 'magic', isSkill: true, knockback: 50, flash: 0.15, color: L.c2, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { stun(w, t, t.boss ? b.bossStun : b.stun, L); run.stunned++; }
      impactFx(w, t.x, hy(t), L.c, 1.3); w.particles.burst('debris', t.x, hy(t), 8, { r: 20 }); w.particles.burst('spark', t.x, hy(t), 14, { colors: [L.c2, L.c, WHITE], speed: 2.4 });
      w.shake && w.shake(4, 0.12); sfx(w, 'hit_heavy', t.x, { pitch: 0.8, vol: 0.5 });
    }
  }, ground(e, ctx) {   // its shadow racing along the ground + a glowing groove
    const d = Math.min(b.len, e.t * spd), k = e.t <= b.travel ? 1 : Math.max(0, 1 - (e.t - b.travel) / 0.3);
    ctx.save(); ctx.translate(X0, Y0); ctx.scale(1, SQ); ctx.rotate(Math.atan2(uy, ux)); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(1, rgba(L.c, 0.35 * k)); ctx.fillStyle = g; ctx.fillRect(0, -b.width * 0.25, d, b.width * 0.5);
    ctx.restore();
    ctx.save(); ctx.fillStyle = `rgba(0,0,0,${0.25 * k})`; ctx.beginPath(); ctx.ellipse(X0 + ux * d, Y0 + uy * d * SQ, 30, 10, 0, 0, TAU); ctx.fill(); ctx.restore();
  }, top(e, ctx, w) {   // the rock: spinning, glowing runes, a long light trail and orbiting pebbles
    if (e.t > b.travel) return;
    const T = (w && w.time) || e.t, d = e.t * spd, cx = X0 + ux * d, cy = Y0 + uy * d * SQ - Z;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= 10; i++) { const q = i / 10; glow(ctx, cx - ux * i * 22, cy - uy * i * 22 * SQ, 30 * (1 - q * 0.6), i < 3 ? L.c2 : L.c, 0.5 * (1 - q)); }
    ctx.restore();
    rock(ctx, `skills/mulu_rock_${b.style === 'b' ? 2 : 1}`, cx, cy, b.size || 78, T * 10, L);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) { const a = T * 8 + i * TAU / 5, rr = (b.size || 78) * 0.7; glow(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.42, 6, L.c2, 0.9); }
    ctx.restore();
  }, lights(e, Lt) { const d = Math.min(b.len, e.t * spd); Lt.add(X0 + ux * d, Y0 + uy * d * SQ - Z, 200, { color: L.c, intensity: 0.8, glow: 0.5 }); } });
  return run;
}

// ================================================================================================== ult: Heaven's Boulder
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, ay = aim && aim.y != null ? aim.y : p.y;
  let tgt = null, best = Infinity;
  for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - ax, f.y - ay); if (d < best) { best = d; tgt = f; } }
  let X = tgt ? tgt.x : ax, Y = tgt ? tgt.y : ay;
  if (!tgt) { const dx = X - p.x, dy = Y - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { X = p.x + dx / d * b.reach; Y = p.y + dy / d * b.reach; } }
  if (Math.abs(X - p.x) > 4) p.facing = X > p.x ? 1 : -1;
  p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, "HEAVEN'S BOULDER", L.c2); shout(p, 'boulder', 1, 1.6, true);
  sfx(world, 'whoosh', X, { pitch: 0.3, vol: 0.8 });
  const run = { tgt, hits: 0, stunned: 0, done: false };
  spawnEffect(world, { x: X, y: Y, life: b.fall + b.crater, topLayer: true, update(e, w) {
    if (!run.done && tgt && live(tgt) && e.t < b.fall * 0.85) { X = tgt.x; Y = tgt.y; }   // it tracks his head until the last moment
    if (run.done || e.t < b.fall) return;
    run.done = true;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - X, (t.y - Y) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'magic', dmgType: 'magic', isUlt: true, knockback: 0, flash: 0.2, color: L.c2, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { stun(w, t, t.boss ? b.bossStun : b.stun, L); run.stunned++; }
      impactFx(w, t.x, hy(t), L.c, 1.6);
    }
    w.shake && w.shake(18, 0.5); w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.25, 0.25); w.fx.ring(X, Y, 10, b.r * 1.3, L.c2, 0.5, 14);
    w.particles.burst('debris', X, Y - 20, 30, { r: 60 }); w.particles.burst('dust', X, Y, 40, { r: b.r * 0.7 }); w.particles.burst('spark', X, Y - 40, 50, { colors: [L.c2, L.c, WHITE], speed: 3.6 });
    sfx(w, 'explosion', X, { pitch: 0.5, vol: 0.9 }); sfx(w, 'hit_heavy', X, { pitch: 0.4, vol: 0.9 });
  }, ground(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (e.t < b.fall) {   // the warning shadow growing under him
      const u = e.t / b.fall; ctx.save(); ctx.fillStyle = `rgba(0,0,0,${0.15 + 0.3 * u})`; ctx.beginPath(); ctx.ellipse(X, Y, b.r * u, b.r * u * SQ, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.5 + 0.4 * Math.sin(T * 20)); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(X, Y, b.r, b.r * SQ, 0, 0, TAU); ctx.stroke(); ctx.restore(); return;
    }
    const k = Math.max(0, Math.min(1, (e.life - e.t) / 0.8));   // the glowing crater
    const img = assets.img('skills/mulu_crater');
    if (img && img.width) drawSprite(ctx, 'skills/mulu_crater', X, Y, Object.assign({ raw: true, scale: b.r * 2.2 / img.width, ax: 0.5, ay: 0.5, alpha: k }, L.tint ? { tint: L.tint, tintAlpha: 0.3 } : {}));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + 0.2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * b.r * 0.3, Math.sin(a) * b.r * 0.3); ctx.lineTo(Math.cos(a + 0.1) * b.r * 0.65, Math.sin(a + 0.1) * b.r * 0.65); ctx.lineTo(Math.cos(a - 0.05) * b.r, Math.sin(a - 0.05) * b.r); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (e.t < b.fall) {   // the boulder dropping from far above, trail streaming up, swelling as it nears
      const u = e.t / b.fall, z = 700 * (1 - u * u), size = 140 + 90 * u, x = X, y = Y - z - size * 0.35;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 8; i++) glow(ctx, x, y - i * 30, size * 0.5 * (1 - i / 10), L.c, 0.4 * (1 - i / 9));
      glow(ctx, x, y, size * 0.9, L.c2, 0.35); ctx.restore();
      rock(ctx, 'skills/mulu_boulder', x, y, size, T * 2, L);
      return;
    }
    const t2 = e.t - b.fall; if (t2 > 0.6) return;
    const q = t2 / 0.6, a = 1 - q;   // the impact: a flash, rings and flying chunks
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 40, b.r * (0.8 + q), L.c2, 0.8 * a); glow(ctx, X, Y - 30, 60, WHITE, a); ctx.restore();
    const img = assets.img('skills/mulu_chunks');
    if (img && img.width) drawSprite(ctx, 'skills/mulu_chunks', X, Y - 40 - q * 40, { raw: true, scale: (b.r * 1.6 * (0.6 + q)) / img.width, ax: 0.5, ay: 0.5, alpha: a });
  }, lights(e, Lt) { Lt.add(X, Y - 40, b.r * 2, { color: L.c, intensity: e.t < b.fall ? 0.4 : 1, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_MULU = {
  mulu_skill: { cast: skill },
  mulu_ult: { cast: ult },
};
