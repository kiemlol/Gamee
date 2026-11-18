// ZANG BA (C118, class spearman, spear; MyTeam Warlords 2026-10-27). Art = c069_dengai design #8 (assets/src/c118_zangba/install_zb_hero.py).
// User kit: "สกิลบัฟเพิ่มพลังโจมตีกายภาพและความเร็วเคลื่อนที่ +15% / อัลติ ปล่อยสกิลเขี้ยวปีศาจจากใต้พื้น stun 2 วิ และติดเลือดไหลเลเวล 3
// ทำสกิลสวยๆ วาดเขี้ยวขึ้นมาทำเรืองแสง".
//   basic        guanyu_basic (a wide spear sweep), his own basic stats
//   zangba_skill Bandit King's Rush  for `dur` (12) s: +`atk` (15%) PHYSICAL damage (combat.js _hdAtk) and +`speed` (15%) move speed (buffs.speed)
//   zangba_ult   Demon Fangs         a dark seal spreads at the aim (<= reach); after `delay` s GIANT glowing DEMON FANGS (skills/zangba_fang_1..4,
//                                    cut from codex zb_fang by assets/src/c118_zangba/cut_fangs.py) burst up out of the ground: every foe within
//                                    `r` takes dmg, is STUNNED `stun` (2) s and gets BLEED +`bleedLv` (3) levels
// Looks (stats.skill.style / stats.ult.style, 3 each): a Blood (crimson + gold)   b Abyss (violet + pink)   c Hellfire (orange + yellow)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { addEffect } from './effects.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ff1a3a', c2: '#ffd06a', d: '#2a0008', tint: null },
  b: { c: '#b03aff', c2: '#ff9ad8', d: '#1a0030', tint: '#c06aff' },
  c: { c: '#ff7a1a', c2: '#ffee6a', d: '#3a1000', tint: '#ffa03a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function stunHard(w, t, s) { if (!t.status) return; t.status.stun = Math.max(t.status.stun || 0, s); if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); }

/** One demon fang sprite (foot at (x, y), height h, alpha k) with a glow pass; a drawn fang if the sprite is missing. */
export function fang(ctx, n, x, y, h, k, L, flip, T = 0) {
  if (k <= 0.01 || h <= 1) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - h * 0.45, h * 0.6, L.c, 0.6 * k); glow(ctx, x, y - h * 0.8, h * 0.3, L.c2, 0.5 * k); ctx.restore();
  const id = `skills/zangba_fang_${n}`, img = assets.img(id);
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  if (img && img.width) {
    const o = { raw: true, scale: h / img.height, ax: 0.5, ay: 1 };
    // CLEAR + GLOWING fangs (user 2026-10-28: "zang ba อัลติ ให้เขี้ยวมันใสแล้วเรืองแสงหน่อย"): a see-through body, then additive
    // light passes in the look colour and a soft white shimmer that pulses
    const sh = 0.5 + 0.5 * Math.sin(T * 6 + x * 0.05);
    drawSprite(ctx, id, 0, 0, Object.assign({ alpha: 0.45 * k }, o, L.tint ? { tint: L.tint, tintAlpha: 0.35 } : {}));
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, id, 0, 0, Object.assign({ alpha: 0.42 * k, tint: L.c, tintAlpha: 0.7 }, o));
    drawSprite(ctx, id, 0, 0, Object.assign({ alpha: (0.06 + 0.14 * sh) * k, tint: WHITE, tintAlpha: 0.7 }, o));
  } else {
    ctx.fillStyle = rgba('#fff4e8', 0.95 * k); ctx.beginPath(); ctx.moveTo(-h * 0.16, 0); ctx.quadraticCurveTo(-h * 0.14, -h * 0.6, h * 0.08, -h); ctx.quadraticCurveTo(h * 0.02, -h * 0.5, h * 0.16, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.restore();
}

// ================================================================================================== skill: Bandit King's Rush
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, until = world.time + b.dur;
  p._hdAtk = b.atk; p._hdAtkUntil = until;
  const B = p.buffs && p.buffs.speed; if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.speed); B.t = Math.max(B.t, b.dur); }
  p.poseF = 2; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, `BANDIT KING  ATK +${Math.round(b.atk * 100)}%  SPEED +${Math.round(b.speed * 100)}%`, L.c2); shout(p, 'rush', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 140, L.c, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 26, { colors: [WHITE, L.c2, L.c], speed: 2.2 });
  sfx(world, 'buff', p.x, { pitch: 0.9, vol: 0.55 }); sfx(world, 'whoosh', p.x, { pitch: 1.2, vol: 0.4 });
  if (p._zbaFx && !p._zbaFx.dead) p._zbaFx.t = p._zbaFx.life;
  p._zbaFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._zbaFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
    ground(e, ctx, w) {   // a fanged war seal + wind streaks behind him
      if (p._zbaFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 80); g.addColorStop(0, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 80, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.stroke();
      ctx.rotate(T * 2); ctx.fillStyle = rgba(L.c, 0.8 * k);
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(56, -6); ctx.lineTo(74, 0); ctx.lineTo(56, 6); ctx.closePath(); ctx.fill(); ctx.restore(); }   // little fangs round the ring
      ctx.restore();
    }, render(e, ctx, w) {   // a fierce aura + speed streaks
      if (p._zbaFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1), f = p.facing || 1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 1.05, L.c, 0.4 * k);
      ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) { const u = (T * 2 + i * 0.2) % 1, y = p.y - h * (0.2 + i * 0.15), x0 = p.x - f * h * (0.4 + u * 0.6); ctx.strokeStyle = rgba(L.c2, 0.6 * (1 - u) * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 - f * 40, y); ctx.stroke(); }
      ctx.restore();
    }, lights(e, Lt) { if (p._zbaFx === e) Lt.add(p.x, p.y - 50, 220, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
}

// ================================================================================================== ult: Demon Fangs
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 250, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'DEMON FANGS', L.c2); shout(p, 'fangs', 1, 1.6, true);
  sfx(world, 'curse', X, { pitch: 0.6, vol: 0.6 });
  const run = { hits: 0, stunned: 0, bled: 0, done: false };
  const fangs = Array.from({ length: 9 }, (_, i) => { const a = i * TAU / 9 + 0.3, q = i === 0 ? 0 : 0.45 + 0.45 * ((i * 0.618) % 1); return { x: X + Math.cos(a) * b.r * q, y: Y + Math.sin(a) * b.r * q * SQ, n: 1 + (i % 4), h: i === 0 ? 210 : 120 + (i % 3) * 30, d: (i % 3) * 0.05, fl: Math.cos(a) < 0 }; });
  spawnEffect(world, { x: X, y: Y, life: b.delay + 1.6, topLayer: true, update(e, w) {
    if (run.done || e.t < b.delay) return;
    run.done = true;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - X, (t.y - Y) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.18, knockback: 0, aoe: true });
      if (dd > 0) run.hits++;
      if (!liveA(t)) continue;
      stunHard(w, t, t.boss ? b.bossStun : b.stun); run.stunned++;
      for (let i = 0; i < b.bleedLv; i++) addEffect(t, 'bleed', p); run.bled++;
      impactFx(w, t.x, hy(t), L.c, 1.3);
    }
    w.shake && w.shake(14, 0.45); w.hitstop && w.hitstop(0.1); w.fx.flashScreen && w.fx.flashScreen(L.c, 0.15, 0.22);
    w.fx.ring(X, Y, 10, b.r, L.c2, 0.5, 12); w.particles.burst('spark', X, Y - 30, 44, { colors: [WHITE, L.c2, L.c], speed: 3.2 }); w.particles.burst('dust', X, Y, 18, { r: b.r * 0.6 });
    sfx(w, 'explosion', X, { pitch: 0.6, vol: 0.7 }); sfx(w, 'slash', X, { pitch: 0.5, vol: 0.6 });
  }, ground(e, ctx, w) {   // a dark demon seal with glowing cracks, then a cracked crater
    const T = (w && w.time) || e.t, pre = e.t < b.delay, k = pre ? Math.min(1, e.t / (b.delay * 0.7)) : Math.max(0, Math.min(1, (e.life - e.t) / 0.6));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.d, 0.65 * k)); g.addColorStop(1, rgba(L.d, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r * (pre ? 0.5 + 0.5 * e.t / b.delay : 1), 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + 0.2; let x = 0, y = 0; ctx.moveTo(0, 0); for (let j = 1; j <= 4; j++) { x = Math.cos(a + Math.sin(i * 7 + j) * 0.25) * b.r * j / 4; y = Math.sin(a + Math.sin(i * 7 + j) * 0.25) * b.r * j / 4; ctx.lineTo(x, y); } }
    ctx.stroke();
    ctx.restore();
  }, top(e, ctx) {   // the giant demon fangs burst up, hold, then sink
    const t2 = e.t - b.delay; if (t2 < 0) return;
    ctx.save(); if (t2 < 0.25) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 50, b.r * 1.1, L.c, 0.8 * (1 - t2 / 0.25)); } ctx.restore();
    for (const s of fangs.slice().sort((a, c) => a.y - c.y)) {
      const q = t2 - s.d; if (q < 0) continue;
      const rise = Math.min(1, q / 0.12), sink = Math.max(0, Math.min(1, (e.life - e.t) / 0.5)), h = s.h * rise * (0.5 + 0.5 * sink);
      fang(ctx, s.n, s.x, s.y + 6, h, sink, L, s.fl, e.t);
      if (q < 0.2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, s.x, s.y, 46, L.c2, 0.7 * (1 - q / 0.2)); ctx.restore(); }
    }
  }, lights(e, Lt) { Lt.add(X, Y - 40, b.r * 1.6, { color: L.c, intensity: e.t >= b.delay ? 0.9 : 0.4, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_ZANGBA = {
  zangba_skill: { cast: skill },
  zangba_ult: { cast: ult },
};
