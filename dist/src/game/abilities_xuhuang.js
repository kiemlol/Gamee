// XU HUANG (C015, class swordman, code SW; MyTeam Warlords 2026-10-25). Art = c015_xuhuang #1 (assets/src/c015_xuhuang/install_xh_hero.py).
// User kit: "ให้มีสกิล ปาขวานไปด้านหน้าแบบหมุนๆโดนหลายตัวมีโอกาสติดเลือดไหล อัลติหมุนขวานรอบๆตัวสร้างความเสียหายต่อเนื่องมีโอกาสเลือดไหล หมุนนาน 12 วิ
// เป็นขวานเรืองแสงสวยๆ".
//   basic          swordman_basic (Axe Swing), his own basic stats
//   xuhuang_skill  Spinning Axe    a glowing spinning axe flies forward along the aim (len px) and comes back to him: every foe it
//                                  passes takes dmg (x the hero page Damage like a basic hit; once on the way out, once on the way back)
//                                  and has `chance` to BLEED (+1 level, game/effects.js)
//   xuhuang_ult    Axe Cyclone     for `dur` (12) s glowing axes orbit him (r): every `tick` s every foe in the ring takes dmg and has
//                                  `chance` to BLEED; he can walk and fight while it spins
// Looks (redesigned 2026-10-25, user: "สกิลไม่สวยไปออกแบบมาใหม่ ขวานไม่ใช่ง้าว" - the thrown / orbiting weapon is now HIS OWN great axe,
// skills/xuhuang_axe.png cut from his run frame): stats.skill.style / stats.ult.style
//   skill  a  Golden Tempest  the spinning axe leaves gold afterimages, a blazing gold smear ring and a trail of sparks
//          b  Crimson Reaper  red afterimages, a blood-red smear arc round the blade path and embers
//          c  Azure Moon      pale-blue moonlight smear disc, star sparkles and a cold glow
// User picks (2026-10-25): skill look c, ult look c; icons skill = option 3, ult = option 3 (spares in assets/NPCSK).
//   ult    a  Golden Tempest  two great axes orbit him with gold afterimages on a glowing ring
//          b  Crimson Reaper  three great axes, red slash rings and embers
//          c  Azure Moon      two great axes in a pale-blue moon halo with wind streaks
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { impactFx, sfx, floatLabel } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const GOLD = '#ffd25a', WHITE = '#fffbe6', SILVER = '#dfe8f4', CRIMSON = '#ff3a3a', BLOOD = '#b0101a', MOON = '#bfe0ff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c = GOLD) { ctx.shadowColor = c; ctx.shadowBlur = 22; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function bleed(w, t, src, chance) {
  if (!live(t) || rng.next() >= chance) return false;
  addEffect(t, 'bleed', src);
  w.particles.burst('spark', t.x, hy(t), 8, { colors: [CRIMSON, BLOOD, '#ffffff'], speed: 1.1 });
  return true;
}
const LOOK = { a: [GOLD, WHITE], b: [CRIMSON, GOLD], c: [MOON, SILVER] };
const AXE = 'skills/xuhuang_axe', AXE_H = 100;   // his own great axe (cut from the run frame), as tall as the one in his hands
/** The great axe spinning at (x, y) turned by ang, with `n` fading afterimages behind it (tinted c0) - the core of every look. */
function spinAxe(ctx, x, y, ang, look, k = 1, n = 4, step = 0.32) {
  const [c0] = LOOK[look];
  for (let i = n; i >= 1; i--) drawSprite(ctx, AXE, x, y, { h: AXE_H * k, ax: 0.5, ay: 0.33, rot: ang - i * step, alpha: 0.42 * (1 - i / (n + 1)), tint: c0, tintAlpha: 0.9 });
  drawSprite(ctx, AXE, x, y, { h: AXE_H * k, ax: 0.5, ay: 0.33, rot: ang });
}
/** The smear the blade tip draws while spinning (lighter blending). */
function smear(ctx, x, y, ang, look, R, T) {
  const [c0, c1] = LOOK[look];
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, c0);
  if (look === 'b') {
    glow(ctx, x, y, R * 1.25, CRIMSON, 0.35);
    for (let j = 0; j < 3; j++) { ctx.strokeStyle = rgba(j ? CRIMSON : '#ffd0c0', 0.9 - j * 0.25); ctx.lineWidth = 10 - j * 3; ctx.beginPath(); ctx.arc(x, y, R * (0.92 - j * 0.12), ang - 1.9, ang - 0.1); ctx.stroke(); }
  } else if (look === 'c') {
    const g = ctx.createRadialGradient(x, y, R * 0.2, x, y, R * 1.1); g.addColorStop(0, rgba(MOON, 0.0)); g.addColorStop(0.75, rgba(MOON, 0.35)); g.addColorStop(1, rgba(MOON, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 1.1, 0, TAU); ctx.fill();
    for (let i = 0; i < 5; i++) { const q = T * 3 + i * 1.3; glow(ctx, x + Math.cos(q) * R * 0.9, y + Math.sin(q) * R * 0.9, 7, '#ffffff', 0.9); }
    ctx.strokeStyle = rgba('#ffffff', 0.8); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, R * 0.92, ang - 2.4, ang - 0.1); ctx.stroke();
  } else {
    glow(ctx, x, y, R * 1.3, GOLD, 0.4);
    ctx.strokeStyle = rgba(GOLD, 0.9); ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(x, y, R * 0.9, ang - 2.2, ang - 0.1); ctx.stroke();
    ctx.strokeStyle = rgba(WHITE, 0.95); ctx.lineWidth = 4; ctx.stroke();
  }
  ctx.restore();
}

export const ABILITIES_XUHUANG = {
  xuhuang_skill: { cast(world, p, aim) {
    const b = S(p).skill, look = ['a', 'b', 'c'].includes(b.style) ? b.style : 'a', [c0, c1] = LOOK[look];
    const ux = Math.cos(aim.angle), uy = Math.sin(aim.angle), x0 = p.x, y0 = p.y;
    const run = { hits: 0, bleeds: 0, foes: new Set() }, hitOut = new Set(), hitBack = new Set();
    floatLabel(world, p, 'SPINNING AXE', c0); shout(p, 'throw', 0.7, 1.4);
    p.casting = Math.max(p.casting || 0, 0.3); p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.35;
    sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.8 });
    const T = b.len / b.speed, life = T * 2 + 0.05;
    return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: run, update(e, w) {
      const out = e.t <= T, k = out ? e.t / T : Math.max(0, 1 - (e.t - T) / T);
      // out along the aim, back to where he stands now
      const ex = out ? x0 + ux * b.len * k : (gone(p) ? x0 : p.x) + (x0 + ux * b.len - (gone(p) ? x0 : p.x)) * k;
      const ey = out ? y0 + uy * b.len * k : (gone(p) ? y0 : p.y) + (y0 + uy * b.len - (gone(p) ? y0 : p.y)) * k;
      e.data.ax = ex; e.data.ay = ey;
      const hitT = out ? hitOut : hitBack;
      for (const f of targetsFor(w, p.team || 'player')) {
        if (!liveA(f) || hitT.has(f) || Math.hypot(f.x - ex, (f.y - ey) / SQ) > b.r + (f.r || 0)) continue;
        hitT.add(f); run.foes.add(f);
        const d = dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isSkill: true, aoe: true, knockback: 20, kx: ux, ky: uy, color: c0 });
        run.hits++;
        if (d > 0 && bleed(w, f, p, b.chance)) run.bleeds++;
        impactFx(w, f.x, hy(f), c0, 0.9);
      }
      if (Math.floor(e.t * 12) !== Math.floor((e.t - 1 / 60) * 12)) { sfx(w, 'hit', ex, { vol: 0.15, pitch: 1.8 }); w.particles.burst('spark', ex, ey - 55, 4, { colors: look === 'b' ? [CRIMSON, '#ff8a5a', GOLD] : look === 'c' ? ['#ffffff', MOON, SILVER] : ['#ffffff', GOLD, WHITE], speed: 0.8 }); }
    }, render(e, ctx, w) {
      const d = e.data; if (d.ax == null) return;
      const x = d.ax, y = d.ay - 55, spin = e.t * 24, R = AXE_H * 0.62;
      smear(ctx, x, y, spin - Math.PI / 2, look, R, e.t);
      spinAxe(ctx, x, y, spin, look, 1, 4, 0.34);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 30, c1, 0.7); ctx.restore();
    }, lights(e, L) { const d = e.data; if (d.ax != null) L.add(d.ax, d.ay - 50, 220, { color: c0, intensity: 0.5, glow: 0.3 }); } });
  } },

  xuhuang_ult: { cast(world, p) {
    const b = S(p).ult, look = ['a', 'b', 'c'].includes(b.style) ? b.style : 'a', [c0, c1] = LOOK[look];
    const run = { ticks: 0, hits: 0, bleeds: 0 };
    floatLabel(world, p, 'AXE CYCLONE', c0); shout(p, 'cyclone', 1, 2, true);
    world.fx.ring(p.x, p.y, 20, b.r * 1.2, c0, 0.45, 9); world.shake(5, 0.2);
    sfx(world, 'boss_roar', p.x, { vol: 0.5, pitch: 1.3 }); sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.7 });
    if (p._xhCyc && !p._xhCyc.dead) p._xhCyc.t = p._xhCyc.life;
    let next = 0;
    p._xhCyc = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: run, update(e, w) {
      if (gone(p) || p._xhCyc !== e) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      while (e.t >= next) {
        next += b.tick; run.ticks++;
        for (const f of targetsFor(w, p.team || 'player')) {
          if (!liveA(f) || Math.hypot(f.x - p.x, (f.y - p.y) / SQ) > b.r + (f.r || 0)) continue;
          const d = dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, aoe: true, knockback: 6, from: p, color: c0, noNumber: false });
          run.hits++;
          if (d > 0 && bleed(w, f, p, b.chance)) run.bleeds++;
        }
        if (run.ticks % 2) sfx(w, 'dash', p.x, { vol: 0.25, pitch: 1.2 + rng.next() * 0.2 });
        w.particles.burst('spark', p.x + rng.range(-b.r, b.r), p.y - 30 + rng.range(-b.r, b.r) * SQ, 5, { colors: look === 'b' ? [CRIMSON, '#ff8a5a', GOLD] : look === 'c' ? ['#ffffff', MOON, SILVER] : ['#ffffff', GOLD, WHITE], speed: 0.9 });
      }
    }, ground(e, ctx, w) {
      if (p._xhCyc !== e) return;
      const T = (w && w.time) || e.t, al = Math.min(1, e.t * 4, (b.dur - e.t) * 2), R = b.r;
      ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ); neon(ctx, c0);
      glow(ctx, 0, 0, R * 1.1, c0, 0.3 * al);
      ctx.strokeStyle = rgba(c1, 0.8 * al); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
      if (look === 'b') for (let i = 0; i < 8; i++) { const q = T * 7 + i * TAU / 8; ctx.strokeStyle = rgba(WHITE, 0.6 * al); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * (0.6 + 0.05 * i), q, q + 0.7); ctx.stroke(); }
      if (look === 'c') for (let i = 0; i < 3; i++) { const q = T * 9 + i * TAU / 3; ctx.strokeStyle = rgba(i % 2 ? MOON : CRIMSON, 0.9 * al); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, R * 0.85, q, q + 1.4); ctx.stroke(); }
      ctx.restore();
    }, top(e, ctx, w) {
      if (p._xhCyc !== e) return;
      const T = (w && w.time) || e.t, al = Math.min(1, e.t * 4, (b.dur - e.t) * 2), R = b.r * 0.85, h = p.height || 100, n = look === 'b' ? 3 : 2;
      ctx.save(); ctx.globalAlpha *= al;
      for (let i = 0; i < n; i++) {
        const q = T * 6 + i * TAU / n, x = p.x + Math.cos(q) * R, y = p.y - h * 0.42 + Math.sin(q) * R * SQ;
        smear(ctx, x, y, T * 20 + i - Math.PI / 2, look, AXE_H * 0.5, T + i);
        spinAxe(ctx, x, y, T * 20 + i, look, 0.85, 3, 0.36);
      }
      ctx.restore();
    }, lights(e, L) { if (p._xhCyc === e) L.add(p.x, p.y - 40, b.r * 1.5, { color: c0, intensity: 0.45, glow: 0.3 }); } });
    return p._xhCyc;
  } },
};
