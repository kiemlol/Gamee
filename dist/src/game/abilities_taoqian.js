// TAO QIAN (C119, class bomber, code BM; MyTeamWarlords 2026-10-27). Art = c119_taoqian #10 (assets/src/c119_taoqian/install_tqn_hero.py).
// User kit: "สกิล ใช้รากไม้จับศัตรู 1 เป้าหมาย 5 วิ วาดใหม่ ทำเรืองแสงมีหิงห้อยสวยๆ / อัลติ โยนระเบิดพืชลงไป มีรากไม้ออกมาโจมตีด้วยหลังระเบิด
// 3 วิ รุนแรงเรืองแสง". Root art = skills/taoqian_root_1..3, taoqian_seed, taoqian_roots (codex tqn_roots, cut by assets/src/c119_taoqian/cut_fx.py).
//   basic          jiangwei_basic (Bomb Toss), his own basic stats
//   taoqian_skill  Root Snare     glowing tree roots burst up round the foe nearest the aim (<= reach) and HOLD it `hold` (5) s
//                                 (bosses `bossHold`): it cannot move or attack (stun), takes `dmg` every 1 s; glowing fireflies drift round it
//   taoqian_ult    Seed Bomb      (ultTarget) a glowing seed bomb lobbed at the aim (<= reach): it bursts - `dmg` to every foe within `r` - and
//                                 roots tear up out of the ground for `dur` (3) s, lashing every foe inside for `rootDmg` every `tick` s
// Looks (stats.skill.style / stats.ult.style, 3 each): a Forest (green + gold)   b Moonwood (cyan + silver)   c Autumn (orange + red)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNear, foesNearA } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#7aff4a', c2: '#ffe88a', fly: '#d8ff6a', tint: null },
  b: { c: '#4ae8ff', c2: '#e8f8ff', fly: '#a8f0ff', tint: '#6ad8ff' },
  c: { c: '#ff8a2a', c2: '#ffd08a', fly: '#ffc04a', tint: '#ff9a3a' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function rootSprite(ctx, id, x, y, h, L, k, flip) {
  const img = assets.img(id); if (!img || !img.width || k <= 0.01) return false;
  const o = { raw: true, scale: h / img.height, ax: 0.5, ay: 1, alpha: k, flip }, t = L.tint ? { tint: L.tint, tintAlpha: 0.35 } : {};
  // faint + see-through roots that GLOW green (user 2026-10-28: "tao qian ให้สกิล และอัลติ ที่เป็นต้นไม้ จางๆใสๆลง ให้เรืองแสงสีเขียวเพิ่มแทน"):
  // the wood itself at 35 %, then strong additive light passes in the look colour (green for the Forest look)
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - h * 0.5, h * 0.55, L.c, 0.45 * k); ctx.restore();
  drawSprite(ctx, id, x, y, Object.assign({}, o, t, { alpha: 0.35 * k }));
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  drawSprite(ctx, id, x, y, Object.assign({}, o, { alpha: 0.6 * k, tint: L.c, tintAlpha: 0.75 }));
  drawSprite(ctx, id, x, y, Object.assign({}, o, { alpha: 0.18 * k, tint: L.c2, tintAlpha: 0.6 }));
  ctx.restore();
  return true;
}
/** Drawn fallback root: a thick curling tendril from (x, y) up h px. */
function drawRoot(ctx, x, y, h, L, k, T, seed) {
  ctx.save(); ctx.lineCap = 'round';
  for (const [w, c, a] of [[12, '#3a2210', 0.95], [4, L.c, 0.9]]) {
    ctx.strokeStyle = c === L.c ? rgba(c, a * k) : `rgba(58,34,16,${a * k})`; ctx.lineWidth = w; if (c === L.c) { ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 12; }
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 1; s <= 10; s++) { const q = s / 10, sw = Math.sin(q * 5 + seed + T * 3) * 14 * q; ctx.lineTo(x + sw + q * q * 18 * Math.sin(seed), y - h * q); }
    ctx.stroke();
  }
  ctx.restore();
}
/** Glowing fireflies drifting round (x, y). */
function fireflies(ctx, x, y, R, L, k, T, n = 10) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = T * (0.6 + (i % 3) * 0.25) + i * 2.4, fx = x + Math.cos(a) * R * (0.5 + 0.5 * Math.sin(i * 1.7 + T * 0.7)), fy = y - 30 - Math.sin(a * 1.3 + i) * R * 0.5 - (i % 4) * 12;
    const tw = 0.55 + 0.45 * Math.sin(T * 7 + i * 2.1);
    glow(ctx, fx, fy, 20, L.fly, 0.6 * k * tw); glow(ctx, fx, fy, 6, WHITE, k * tw);
  }
  ctx.restore();
}

// ================================================================================================== skill: Root Snare
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, ay = aim && aim.y != null ? aim.y : p.y;
  let tgt = null, best = Infinity;
  for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - ax, f.y - ay); if (d < best) { best = d; tgt = f; } }
  p.poseF = 3; p.poseT = 0.4; if (tgt) p.facing = tgt.x >= p.x ? 1 : -1;
  floatLabel(world, p, 'ROOT SNARE', L.c2); shout(p, 'roots', 0.8, 1.4);
  const run = { tgt, held: 0, ticks: 0 };
  if (!tgt) return run;
  const hold = tgt.boss ? b.bossHold : b.hold, px = tgt.x, py = tgt.y;
  applyStatus(tgt, { stun: hold, source: p }); if (tgt.status) tgt.status.stun = Math.max(tgt.status.stun || 0, hold); run.held = hold;
  world.fx.number(tgt.x, tgt.y - (tgt.height || 80) - 10, 0, { text: 'HELD', color: L.c2 });
  sfx(world, 'curse', tgt.x, { pitch: 0.7, vol: 0.5 }); world.particles.burst('dust', tgt.x, tgt.y, 14, { r: 30 });
  spawnEffect(world, { x: px, y: py, life: hold + 0.5, topLayer: true, data: { tick: 1 }, update(e, w, dt) {
    if (e.t > hold || !live(tgt)) return;
    tgt.x = px; tgt.y = py;   // the roots hold him in place
    if (tgt.status) tgt.status.stun = Math.max(tgt.status.stun || 0, Math.min(0.2, hold - e.t));
    e.data.tick -= dt; if (e.data.tick > 0) return; e.data.tick += 1; run.ticks++;
    dealDamage(w, tgt, b.dmg, { source: p, kind: 'phys', isSkill: true, knockback: 0, color: L.c2 });
  }, ground(e, ctx, w) {   // a glowing ring of moss and roots spreading under him
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * Math.max(0, Math.min(1, (hold + 0.5 - e.t) / 0.5));
    ctx.save(); ctx.translate(px, py); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 14;
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 80); g.addColorStop(0, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 80, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.quadraticCurveTo(Math.cos(a + 0.4) * 40, Math.sin(a + 0.4) * 40, Math.cos(a + 0.1) * 72, Math.sin(a + 0.1) * 72); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // the root cage rising round him + glowing fireflies
    const T = (w && w.time) || e.t, rise = Math.min(1, e.t / 0.3), k = Math.max(0, Math.min(1, (hold + 0.5 - e.t) / 0.5)), H = (tgt.height || 80) * 0.95;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, px, py - H * 0.4, H * 0.8, L.c, 0.3 * k); ctx.restore();
    if (!rootSprite(ctx, 'skills/taoqian_root_1', px, py + 8, H * rise, L, k, false)) for (let i = 0; i < 5; i++) drawRoot(ctx, px + (i - 2) * 16, py + 4, H * rise * (0.8 + (i % 2) * 0.25), L, k, T, i * 1.7);
    fireflies(ctx, px, py, 70, L, k * rise, T, 12);
  }, lights(e, Lt) { Lt.add(px, py - 40, 160, { color: L.c, intensity: 0.5, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Seed Bomb
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, ay = aim && aim.y != null ? aim.y : p.y;
  { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
  if (world.clampPoint) { const c = world.clampPoint(ax, ay); if (c) { ax = c.x; ay = c.y; } }
  if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
  p.casting = Math.max(p.casting || 0, 0.35); p.poseF = 3; p.poseT = 0.4;
  floatLabel(world, p, 'SEED BOMB', L.c2); shout(p, 'seed', 1, 1.6, true);
  const run = { landed: false, hits: 0, rootHits: 0, ticks: 0 };
  const seedDraw = (ctx, x, y, r, t) => {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3.2, L.c, 0.6); ctx.restore();
    const img = assets.img('skills/taoqian_seed');
    if (img && img.width) drawSprite(ctx, 'skills/taoqian_seed', x, y, Object.assign({ raw: true, scale: r * 3.4 / img.height, ax: 0.5, ay: 0.5, rot: t * 6 }, L.tint ? { tint: L.tint, tintAlpha: 0.35 } : {}));
    else { ctx.fillStyle = '#3a6a1a'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.2, t * 6, 0, TAU); ctx.fill(); }
  };
  const roots = Array.from({ length: 11 }, (_, i) => { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 11) * 0.9; return { x: Math.cos(a) * b.r * q, y: Math.sin(a) * b.r * q * SQ, h: 90 + (i % 4) * 30, ph: i * 0.37, n: i % 2 ? 3 : 2, fl: Math.cos(a) < 0 }; });
  lob(world, p, ax, ay, b.flight, (w) => {
    run.landed = true;
    for (const f of foesNearA(w, p, ax, ay, b.r)) { dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, aoe: true, knockback: 30, color: L.c2 }); run.hits++; }
    w.shake && w.shake(10, 0.3); w.fx.ring(ax, ay, 10, b.r, L.c, 0.45, 12); impactFx(w, ax, ay - 30, L.c, 2);
    w.particles.burst('spark', ax, ay - 30, 40, { colors: [L.c, L.c2, L.fly, WHITE], speed: 3 }); w.particles.burst('dust', ax, ay, 24, { r: b.r * 0.5 });
    sfx(w, 'explosion', ax, { vol: 0.6, pitch: 1.1 });
    spawnEffect(w, { x: ax, y: ay, life: b.dur + 0.6, topLayer: true, data: { tick: 0.15 }, update(e, ww, dt) {
      if (e.t > b.dur) return;
      e.data.tick -= dt; if (e.data.tick > 0) return; e.data.tick += b.tick; run.ticks++;
      for (const f of foesNearA(ww, p, ax, ay, b.r)) { dealDamage(ww, f, b.rootDmg, { source: p, kind: 'phys', isUlt: true, proc: true, aoe: true, knockback: 0, color: L.c }); run.rootHits++; ww.particles.burst('spark', f.x, f.y - 20, 6, { colors: [L.c, L.fly], speed: 1.4 }); }
      sfx(ww, 'hit', ax, { pitch: 0.6 + Math.random() * 0.2, vol: 0.35 });
    }, ground(e, ctx, ww) {   // a glowing carpet of roots and moss
      const k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (b.dur + 0.6 - e.t) / 0.6));
      const img = assets.img('skills/taoqian_roots');
      if (img && img.width) rootSprite(ctx, 'skills/taoqian_roots', ax, ay + b.r * SQ * 0.6, b.r * 1.2, L, 0.9 * k, false);
      ctx.save(); ctx.translate(ax, ay); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, b.r); g.addColorStop(0, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c2, 0.7 * k); ctx.lineWidth = 3; ctx.shadowColor = L.c; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      ctx.restore();
    }, top(e, ctx, ww) {   // roots tearing up and lashing, each on its own rhythm, + fireflies
      const T = (ww && ww.time) || e.t, k = Math.max(0, Math.min(1, (b.dur + 0.6 - e.t) / 0.6));
      for (const R of roots.slice().sort((A, B) => A.y - B.y)) {
        const ph = (e.t * 2 + R.ph) % 1, lash = Math.sin(ph * Math.PI), h = R.h * Math.min(1, e.t / 0.25) * (0.55 + 0.45 * lash);
        const id = `skills/taoqian_root_${R.n}`;
        if (!rootSprite(ctx, id, ax + R.x, ay + R.y + 6, h, L, k, R.fl)) drawRoot(ctx, ax + R.x, ay + R.y, h, L, k, T, R.ph * 7);
        if (lash > 0.95) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, ax + R.x, ay + R.y - h, 22, L.c2, 0.8 * k); ctx.restore(); }
      }
      fireflies(ctx, ax, ay, b.r * 0.8, L, k, T, 16);
    }, lights(e, Lt) { Lt.add(ax, ay - 40, b.r * 1.6, { color: L.c, intensity: 0.8, glow: 0.5 }); } });
  }, 12, seedDraw);
  sfx(world, 'slash', p.x, { vol: 0.4, pitch: 1 });
  return run;
}

export const ABILITIES_TAOQIAN = {
  taoqian_skill: { cast: skill },
  taoqian_ult: { cast: ult },
};
