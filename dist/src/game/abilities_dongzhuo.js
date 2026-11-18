// DONG ZHUO (C061, class swordman, code SW, great sword; MyTeam Warlords 2026-10-26). Art = c061_dongzhuo #9 (assets/src/c061_dongzhuo/install_dz_hero.py).
// User kit: "สกิลปาเหรียญทองใส่เป็นหมู่ ตัวที่โดนจะวิ่งไปหยุดที่เหรียญ 3 วิ อัลติ ฟาดดาบลงพื้นแบบหมู่ อย่างแรง ทำให้มีโอกาส stun 50% ทำสกิลเรืองแสงสวยๆ".
//   basic           swordman_basic (his great sword), his own basic stats
//   dongzhuo_skill  Golden Bait     a pouch of gold coins lobbed at the aim (<= reach) bursts into a glowing coin pile: every foe within r
//                                   takes dmg and is LURED for `lure` s (bosses bossLure): it runs to the coins and stands there grabbing
//                                   gold, no attacks (enemy.js _lureUntil / _lureX / _lureY; enemy heroes in PvP: no attacks, player.js)
//   dongzhuo_ult    Tyrant's Quake  he leaps and slams the great sword into the ground: every foe within r takes dmg (x his power) and has
//                                   `stunChance` (50%) to be STUNNED `stun` s; a crater of light, cracks and a shockwave
// Looks (stats.skill.style / stats.ult.style, 3 each): a Imperial Gold   b Crimson Greed   c Jade Fortune
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNearA } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = { a: { c: '#ffc23a', c2: '#fff08a', c3: '#ffffff', coin: '#ffd23a' }, b: { c: '#ff3a1a', c2: '#ffc23a', c3: '#fff0c8', coin: '#ffb43a' }, c: { c: '#2ad88a', c2: '#ffe07a', c3: '#e8fff0', coin: '#e8d060' } };
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
/** A glowing gold coin (ellipse squashed by the spin angle q). */
function coin(ctx, x, y, r, q, L, k = 1) {
  const w = Math.max(0.15, Math.abs(Math.cos(q)));
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 2.4, L.c, 0.45 * k); ctx.restore();
  ctx.fillStyle = rgba(L.coin, k); ctx.beginPath(); ctx.ellipse(x, y, r * w, r, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba('#8a5a10', k); ctx.lineWidth = 1.5; ctx.stroke();
  if (w > 0.4) { ctx.fillStyle = rgba('#8a5a10', 0.8 * k); ctx.fillRect(x - r * 0.25 * w, y - r * 0.25, r * 0.5 * w, r * 0.5); }   // the square hole of a Han coin
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x - r * 0.3 * w, y - r * 0.3, r * 0.5, WHITE, 0.6 * k); ctx.restore();
}

// ================================================================================================== skill: Golden Bait
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * b.reach * 0.7, ay = aim && aim.y != null ? aim.y : p.y;
  { const d = Math.hypot(ax - p.x, ay - p.y); if (d > b.reach) { ax = p.x + (ax - p.x) * b.reach / d; ay = p.y + (ay - p.y) * b.reach / d; } }
  if (world.clampPoint) { const c = world.clampPoint(ax, ay); if (c) { ax = c.x; ay = c.y; } }
  if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
  p.casting = Math.max(p.casting || 0, 0.3); p.poseF = 3; p.poseT = 0.35;
  floatLabel(world, p, 'GOLDEN BAIT', L.c2); shout(p, 'gold', 0.8, 1.4);
  sfx(world, 'slash', p.x, { vol: 0.35, pitch: 1.4 });
  const run = { landed: false, hits: 0, lured: new Set(), x: ax, y: ay };
  const pouch = (ctx, x, y, r, t) => { for (let i = 0; i < 5; i++) coin(ctx, x + Math.cos(t * 9 + i * 1.3) * r * 0.9, y + Math.sin(t * 7 + i * 1.7) * r * 0.6, r * 0.55, t * 12 + i, L); };
  lob(world, p, ax, ay, b.flight, (w) => {
    run.landed = true;
    for (const f of foesNearA(w, p, ax, ay, b.r)) {   // AREA pouch blast (stealth rule: hits + reveals vanish-hidden heroes)
      dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isSkill: true, color: L.c, flash: 0.05, aoe: true });
      if (!live(f)) continue;
      const dur = f.boss ? b.bossLure : f.kind === 'player' ? b.lure * 0.5 : b.lure;
      f._lureUntil = Math.max(f._lureUntil || 0, w.time + dur); f._lureX = ax + (Math.random() - 0.5) * 40; f._lureY = ay + (Math.random() - 0.5) * 24;
      if (typeof f.interrupt === 'function' && f.kind !== 'player') f.interrupt(w);
      if (f.target) f.target = null;
      run.hits++; run.lured.add(f); floatLabel(w, f, '$ GOLD! $', L.c2);
    }
    w.particles.burst('spark', ax, ay - 20, 26, { colors: [WHITE, L.c2, L.coin], speed: 1.8 }); w.fx.ring(ax, ay, 10, b.r, L.c, 0.35, 6);
    w.fx.light(ax, ay - 20, 300, L.c, 0.6, 0.6); w.shake(3, 0.12); sfx(w, 'holy', ax, { pitch: 1.8, vol: 0.45 }); sfx(w, 'hit_heavy', ax, { pitch: 1.9, vol: 0.3 });
    const seeds = []; for (let i = 0; i < 18; i++) seeds.push({ a: Math.random() * TAU, d: Math.sqrt(Math.random()) * b.r * 0.55, q: Math.random() * TAU, h: 40 + Math.random() * 80 });
    spawnEffect(w, { x: ax, y: ay, life: b.lure + 0.4, data: { run }, ground(e, ctx, w2) {   // the glowing coin pile + a golden ring that pulls them in
      const k = Math.min(1, e.t * 5, (e.life - e.t) * 2.5), T = (w2 && w2.time) || e.t;
      ctx.save(); ctx.translate(ax, ay); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.45 * k)); g.addColorStop(0.5, rgba(L.c, 0.18 * k)); g.addColorStop(1, rgba(L.c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c2, 0.7 * k); ctx.lineWidth = 3; ctx.setLineDash([10, 14]); ctx.lineDashOffset = T * 60; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.8, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }, render(e, ctx, w2) {
      const k = Math.min(1, e.t * 5, (e.life - e.t) * 2.5), T = (w2 && w2.time) || e.t, u = Math.min(1, e.t / 0.35);
      for (const s of seeds) { const x = ax + Math.cos(s.a) * s.d * u, y = ay + Math.sin(s.a) * s.d * 0.5 * u - Math.sin(u * Math.PI) * s.h; coin(ctx, x, y - 6, 7, s.q + T * 3, L, k); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) { const ph = (T * 0.9 + i / 6) % 1; glow(ctx, ax + Math.sin(i * 2.1 + T) * 40, ay - 10 - ph * 70, 6, L.c3, 0.8 * k * Math.sin(ph * Math.PI)); }
      ctx.restore();
    }, top(e, ctx, w2) {   // gold-greed eyes: a spinning coin over every lured foe
      const T = (w2 && w2.time) || e.t;
      for (const f of run.lured) { if (!live(f) || !(f._lureUntil > w2.time)) continue; coin(ctx, f.x, f.y - (f.height || 80) * (f.scaleK || 1) - 16, 9, T * 6, L); }
    }, lights(e, Lg) { Lg.add(ax, ay - 20, 220, { color: L.c, intensity: 0.5, glow: 0.35 }); } });
  }, 12, pouch);
  return run;
}

// ================================================================================================== ult: Tyrant's Quake
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, X = p.x, Y = p.y;
  p.casting = Math.max(p.casting || 0, b.delay + 0.3); p.poseF = 2; p.poseT = b.delay;
  floatLabel(world, p, "TYRANT'S QUAKE", L.c2); shout(p, 'quake', 1, 1.6, true);
  sfx(world, 'boss_roar', p.x, { pitch: 0.7, vol: 0.5 });
  const run = { hits: 0, stunned: 0, foes: new Set() };
  spawnEffect(world, { x: X, y: Y, life: b.delay + 0.001, top(e, ctx) {   // the sword gathers light before the slam
    if (gone(p)) return; const k = e.t / b.delay; ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x + (p.facing || 1) * 30, p.y - p.height * 0.9, 30 + 50 * k, L.c, 0.4 + 0.5 * k); ctx.restore();
  }, end(e, w) {
    if (gone(p)) return;
    p.poseF = 3; p.poseT = 0.35;
    for (const f of foesNearA(w, p, p.x, p.y, b.r)) {   // AREA slam
      dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c, flash: 0.12, knockback: 60, aoe: true });
      run.hits++; run.foes.add(f); impactFx(w, f.x, hy(f), L.c, 1.3);
      if (live(f) && Math.random() < b.stunChance) { applyStatus(f, { stun: f.boss ? b.bossStun : b.stun, source: p }); if (typeof f.interrupt === 'function' && f.kind !== 'player') f.interrupt(w); run.stunned++; floatLabel(w, f, 'STUN', '#ffe07a'); }
    }
    w.fx.flashScreen(L.c2, 0.18, 0.18); w.shake(12, 0.4); w.hitstop(0.07);
    w.fx.ring(p.x, p.y, 10, b.r, L.c, 0.45, 12); w.fx.ring(p.x, p.y, 10, b.r * 0.6, L.c2, 0.35, 8); w.fx.light(p.x, p.y - 20, 420, L.c, 0.8, 0.8);
    w.particles.burst('dust', p.x, p.y, 26, { r: b.r * 0.6 }); w.particles.burst('spark', p.x, p.y - 20, 36, { colors: [WHITE, L.c2, L.c], speed: 2.6 });
    sfx(w, 'explosion', p.x, { pitch: 0.6, vol: 0.8 }); sfx(w, 'hit_heavy', p.x, { pitch: 0.5, vol: 0.7 });
    const cx = p.x + (p.facing || 1) * 40, cy = p.y;
    spawnEffect(w, { x: cx, y: cy, life: 1.1, ground(e2, ctx) {   // the crater: glowing cracks running out + a hot core
      const u = Math.min(1, e2.t / 0.25), A = Math.min(1, (e2.life - e2.t) * 1.6);
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r * 0.6); g.addColorStop(0, rgba(L.c3, 0.7 * A)); g.addColorStop(0.4, rgba(L.c, 0.4 * A)); g.addColorStop(1, rgba(L.c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c2, 0.95 * A); ctx.lineWidth = 5;
      for (let i = 0; i < 10; i++) { const q = i * TAU / 10 + 0.2, l = b.r * u * (0.65 + 0.35 * ((i * 7) % 5) / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q + 0.12) * l * 0.5, Math.sin(q + 0.12) * l * 0.5); ctx.lineTo(Math.cos(q - 0.05) * l * 0.8, Math.sin(q - 0.05) * l * 0.8); ctx.lineTo(Math.cos(q) * l, Math.sin(q) * l); ctx.stroke(); }
      ctx.restore();
    }, top(e2, ctx) {   // a pillar of light where the blade hit + flying rocks
      const u = Math.min(1, e2.t / 0.7), A = 1 - u;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      const H = 260 * Math.min(1, u * 5), g = ctx.createLinearGradient(cx, cy, cx, cy - H); g.addColorStop(0, rgba(L.c3, 0.9 * A)); g.addColorStop(1, rgba(L.c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy - H * 0.5, 30 * (1 - u * 0.5), H * 0.5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(L.c2, 0.8 * A); starPath(ctx, cx, cy - 30, 40 + 60 * u, 0.35, 8, u * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = rgba('#5a4030', A);
      for (let i = 0; i < 12; i++) { const q = i * TAU / 12 + 0.3, d = 40 + b.r * 0.8 * u, x = cx + Math.cos(q) * d, y = cy - 20 - Math.sin(u * Math.PI) * (70 + (i % 3) * 30) + Math.sin(q) * d * 0.4; ctx.beginPath(); ctx.arc(x, y, 5 + (i % 3) * 2, 0, TAU); ctx.fill(); }
    } });
  } });
  return run;
}

export const ABILITIES_DONGZHUO = {
  dongzhuo_skill: { cast: skill },
  dongzhuo_ult: { cast: ult },
};
