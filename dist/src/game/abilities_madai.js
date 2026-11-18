// MA DAI (C057, class swordman, code GS / great sword; MyTeam Warlords 2026-10-26). Art = c057_madai #2 (assets/src/c057_madai/install_md_hero.py).
// User kit: "สกิลหมู่ลงพื้น ปล่อยพลังแสงแห่งดาบพุ่งขึ้นจากพื้น ทุกตัวที่โดนจะกระเด้งแล้วตกลงมาติด stun 3 วิ อัลติ กระโดดฟาดดาบลงแบบหมู่ด้วยความรุนแรง
// ทำสกิลเรืองแสงสีเขียว วาดดาบขึ้นมาสวยๆ". Spirit swords = skills/madai_sword_1..5 (assets/src/c057_madai/cut_swords.py).
//   basic         swordman_basic (a heavy great-sword cleave), his own basic stats
//   madai_skill   Rising Blades   a glowing green rune circle at the aim (<= reach, radius r); after `delay` s glowing spirit great swords burst
//                                 UP out of the ground: every foe inside takes dmg, is LAUNCHED up (`lift` px, `air` s) and lands STUNNED `stun`
//                                 (3) s (ignores ccResist; bosses are not launched, stunned `bossStun` s)
//   madai_ult     Heaven Cleaver  leaps (`leapT` s, `height` px) onto the foe nearest the aim (<= reach) and brings the great sword down:
//                                 heavy `dmg` to every foe within `r` + knockback; a giant spirit sword slams down with him, a green crater
// Looks (stats.skill.style / stats.ult.style, 3 each): a Jade (sword 1, green + white)   b Emerald Dragon (sword 2, green + gold)   c Spirit Leaf (sword 4, lime + teal)
import { spawnEffect } from './entity.js';
import { dealDamage, areaFoe, targetsFor } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { foesNear } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3ae88a', c2: '#e8fff0', d: '#0a3a1a', sw: [1, 3, 5] },
  b: { c: '#2ad86a', c2: '#ffe27a', d: '#0a3a14', sw: [2, 1, 2] },
  c: { c: '#9aff3a', c2: '#3affd8', d: '#14400a', sw: [4, 5, 4] },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const areaNear = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 1.25) <= r);   // foesNear for AREA damage (bomber_job dist)
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function stunHard(w, t, s) { if (!t.status) return; t.status.stun = Math.max(t.status.stun || 0, s); if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); }

/** A spirit sword sprite, tip up, its foot at (x, y), height h, alpha k (+ a glow copy). */
function sword(ctx, n, x, y, h, k, L) {
  if (k <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - h * 0.5, h * 0.55, L.c, 0.4 * k); ctx.restore();
  const id = `skills/madai_sword_${n}`, img = assets.img(id);
  if (img && img.width) {
    const o = { raw: true, scale: h / img.height, ax: 0.5, ay: 1, alpha: 0.9 * k };
    drawSprite(ctx, id, x, y, o);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, id, x, y, Object.assign({}, o, { alpha: 0.35 * k, tint: L.c2, tintAlpha: 0.5 })); ctx.restore();
  } else { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c, 0.8 * k); ctx.fillRect(x - h * 0.08, y - h, h * 0.16, h); ctx.restore(); }
}

// ================================================================================================== skill: Rising Blades
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let dx = aim.x - p.x, dy = aim.y - p.y; const dl = Math.hypot(dx, dy) || 1;
  if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  const R = b.r;
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'RISING BLADES', L.c2); shout(p, 'blades', 0.8, 1.4);
  sfx(world, 'holy', X, { pitch: 0.6, vol: 0.5 }); sfx(world, 'slash', p.x, { pitch: 0.6, vol: 0.5 });
  const run = { hits: 0, stunned: 0, launched: [], done: false };
  const blades = Array.from({ length: 7 }, (_, i) => { const a = i * TAU / 7 + 0.3, q = i === 0 ? 0 : 0.45 + 0.4 * ((i * 0.618) % 1); return { x: X + Math.cos(a) * R * q, y: Y + Math.sin(a) * R * q * SQ, n: L.sw[i % 3], h: i === 0 ? 190 : 120 + (i % 3) * 22, d: (i % 3) * 0.05 }; });
  spawnEffect(world, { x: X, y: Y, life: b.delay + 1.4, update(e, w) {
    for (const L2 of run.launched) {   // the launched foes fly up and drop back down
      const u = (w.time - L2.t0) / b.air; if (!live(L2.f) || u > 1) { if (live(L2.f) && !L2.landed) { L2.landed = true; L2.f.y = L2.y; w.particles.burst('dust', L2.f.x, L2.f.y, 8, { r: 18 }); } continue; }
      L2.f.y = L2.y - Math.sin(Math.PI * u) * b.lift; L2.f.x = L2.x;
    }
    if (run.done || e.t < b.delay) return;
    run.done = true;
    for (const t of areaNear(w, p, X, Y, R)) {
      const ex = (t.x - X) / R, ey = (t.y - Y) / (R * SQ); if (ex * ex + ey * ey > 1) continue;
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isSkill: true, color: L.c2, flash: 0.15, aoe: true });
      if (dd > 0) run.hits++;
      if (!liveA(t)) continue;
      stunHard(w, t, t.boss ? b.bossStun : b.stun + b.air); run.stunned++;
      if (!t.boss) run.launched.push({ f: t, x: t.x, y: t.y, t0: w.time, landed: false });
      impactFx(w, t.x, hy(t), L.c, 1.1);
    }
    w.fx.ring(X, Y, 10, R, L.c2, 0.45, 10); w.fx.flashScreen && w.fx.flashScreen(L.c, 0.12, 0.15); w.shake && w.shake(8, 0.3);
    w.particles.burst('spark', X, Y - 40, 34, { colors: [WHITE, L.c2, L.c], speed: 2.6 });
    sfx(w, 'explosion', X, { pitch: 0.8, vol: 0.5 }); sfx(w, 'slash', X, { pitch: 1.3, vol: 0.5 });
  }, ground(e, ctx, w) {   // the glowing rune circle that marks where the swords will rise
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.5));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
    const g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R); g.addColorStop(0, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.rotate(T * 0.8); ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 0; i <= 6; i++) { const a = i * TAU * 2 / 6; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); } ctx.stroke();   // a 6-point sword star
    ctx.restore();
  }, top(e, ctx, w) {   // the spirit swords burst up out of the ground, hang glowing, then sink back
    const t = e.t - b.delay; if (t < -0.15) return;
    for (const s of blades) {
      const tt = t - s.d; if (tt <= -0.1) continue;
      const rise = Math.min(1, Math.max(0, (tt + 0.1) / 0.18)), k = Math.min(1, rise * 2) * Math.max(0, Math.min(1, (1.2 - tt) / 0.4));
      ctx.save(); ctx.beginPath(); ctx.rect(s.x - 200, s.y - 400, 400, 400); ctx.clip();   // the swords come up OUT of the ground (clipped at the floor)
      sword(ctx, s.n, s.x, s.y + s.h * (1 - rise), s.h, k, L);
      ctx.restore();
      if (tt > 0 && tt < 0.3) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, s.x, s.y, 50, L.c2, 0.6 * (1 - tt / 0.3)); ctx.restore(); }
    }
  }, lights(e, Lt) { Lt.add(X, Y - 40, R * 1.4, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

// ================================================================================================== ult: Heaven Cleaver
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let tgt = null, best = Infinity;
  for (const f of foesNear(world, p, p.x, p.y, b.reach)) { if (!live(f)) continue; const dd = Math.hypot(f.x - aim.x, f.y - aim.y); if (dd < best) { best = dd; tgt = f; } }
  const sx = p.x, sy = p.y;
  let ex = tgt ? tgt.x : sx + Math.cos(aim.angle || 0) * 220, ey = tgt ? tgt.y : sy + Math.sin(aim.angle || 0) * 120;
  if (world.clampPoint) { const c = world.clampPoint(ex, ey); if (c) { ex = c.x; ey = c.y; } }
  p.facing = ex >= sx ? 1 : -1;
  p.casting = Math.max(p.casting || 0, b.leapT + 0.2); p.poseF = 2; p.poseT = b.leapT;
  p.hopDur = p.hopT = b.leapT; p.hopH = b.height;
  floatLabel(world, p, 'HEAVEN CLEAVER', L.c2); shout(p, 'cleave', 1, 1.8, true);
  sfx(world, 'dash', sx, { pitch: 0.6, vol: 0.6 });
  const run = { hits: 0, landed: false };
  spawnEffect(world, { x: ex, y: ey, life: b.leapT + 1.3, topLayer: true, update(e, w) {
    if (gone(p)) { e.t = e.life; return; }
    if (run.landed) return;
    const u = Math.min(1, e.t / b.leapT); p.x = sx + (ex - sx) * u; p.y = sy + (ey - sy) * u; p.invuln = Math.max(p.invuln || 0, 0.1);
    if (u < 1) return;
    run.landed = true; p.poseF = 3; p.poseT = 0.4;
    for (const f of areaNear(w, p, p.x, p.y, b.r)) { const dd = dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.18, knockback: 90, aoe: true }); if (dd > 0) run.hits++; impactFx(w, f.x, hy(f), L.c, 1.5); }
    w.fx.ring(p.x, p.y, 10, b.r, L.c2, 0.5, 16); w.fx.ring(p.x, p.y, 10, b.r * 0.6, L.c, 0.4, 10); w.fx.flashScreen && w.fx.flashScreen(L.c, 0.2, 0.2);
    w.shake && w.shake(16, 0.5); w.hitstop && w.hitstop(0.09);
    w.particles.burst('dust', p.x, p.y, 40, { r: b.r * 0.7 }); w.particles.burst('spark', p.x, p.y - 30, 40, { colors: [WHITE, L.c2, L.c], speed: 3 });
    sfx(w, 'explosion', p.x, { pitch: 0.5, vol: 0.8 }); sfx(w, 'hit_heavy', p.x, { pitch: 0.5, vol: 0.7 });
  }, ground(e, ctx, w) {   // the target circle while he flies, then a glowing cracked green crater
    ctx.save(); ctx.translate(ex, ey); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
    if (!run.landed) { const u = Math.min(1, e.t / b.leapT); ctx.strokeStyle = rgba(L.c, 0.9); ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.beginPath(); ctx.arc(0, 0, b.r * (1.2 - 0.2 * u), 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); return; }
    const t2 = e.t - b.leapT, k = Math.max(0, 1 - t2 / 1.3);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.75 * k)); g.addColorStop(0.5, rgba(L.c, 0.4 * k)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.shadowColor = L.c; ctx.shadowBlur = 18; ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + 0.2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); ctx.lineTo(Math.cos(a + 0.12) * b.r * 0.55, Math.sin(a + 0.12) * b.r * 0.55); ctx.lineTo(Math.cos(a - 0.05) * b.r * (0.8 + 0.15 * Math.sin(i * 5)), Math.sin(a - 0.05) * b.r * (0.8 + 0.15 * Math.sin(i * 5))); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // a GIANT spirit sword falls from the sky with him and stabs into the crater, then fades
    const n = L.sw[0], H = 330;
    if (!run.landed) { const u = Math.min(1, e.t / b.leapT); sword(ctx, n, ex, ey - (1 - u) * 260 + 30, H, Math.min(1, u * 2) * 0.8, L); return; }
    const t2 = e.t - b.leapT, k = Math.max(0, 1 - t2 / 1.1);
    ctx.save(); ctx.beginPath(); ctx.rect(ex - 300, ey - 600, 600, 600 + 40); ctx.clip(); sword(ctx, n, ex, ey + 40, H, k, L); ctx.restore();
    if (t2 < 0.35) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, ex, ey - 40, b.r * 0.9, L.c2, 0.7 * (1 - t2 / 0.35)); ctx.restore(); }
  }, lights(e, Lt) { Lt.add(ex, ey - 40, b.r * 1.5, { color: L.c, intensity: 0.8, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_MADAI = {
  madai_skill: { cast: skill },
  madai_ult: { cast: ult },
};
