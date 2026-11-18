// CHEN WU (C080, class spearman, glaive; MyTeam Warlords 2026-10-26). Art = c080_chenwu #7 (assets/src/c080_chenwu/install_cw_hero.py).
// User kit: "สกิล บัฟเพิ่มพลังโจมตี, ความเร็วในการโจมตี 25% / อัลติ ปล่อยง้าวเรืองแสง พุ่งปักลงรัวๆ ที่พื้น โดนหมู่ 3-10 ครั้ง มีโอกาส stun 25%".
//   basic        guanyu_basic (a wide glaive sweep), his own basic stats
//   chenwu_skill Elite Guard's Fury  for `dur` (12) s: +`atk` (25%) PHYSICAL damage (combat.js _hdAtk) and +`aspd` (25%) attack speed
//                                    (buffs.aspd); a war-banner aura and glowing glaive-blade wings behind him
//   chenwu_ult   Glaive Rain         `minN`-`maxN` (3-10) glowing spirit glaives fall one after another onto the area round the aim (<= reach):
//                                    each one stabs into the ground and bursts - every foe within `r` takes dmg and has `stunCh` (25%) to be
//                                    STUNNED `stun` s
// Looks (stats.skill.style / stats.ult.style, 3 each): a Crimson (red + gold)   b Sky (blue + white)   c Gold (gold + white)
import { spawnEffect } from './entity.js';
import { dealDamage } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { foesNearA } from './abilities_bomber_job.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ff3a3a', c2: '#ffd06a', d: '#4a0a0a' },
  b: { c: '#3a9aff', c2: '#e0f4ff', d: '#0a1a4a' },
  c: { c: '#ffb81a', c2: '#fff6c8', d: '#4a3000' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** His OWN glaive (skills/chenwu_glaive, cut from his art by assets/src/c080_chenwu/cut_glaive.py) as a faint glowing spirit copy:
 *  blade DOWN with its tip at (0, 0), length l, alpha k. Falls back to a drawn blade if the sprite is missing. */
const GID = 'skills/chenwu_glaive';
function glaive(ctx, l, k, L) {
  if (k <= 0.01) return;
  const img = assets.img(GID);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -l * 0.25, l * 0.32, L.c, 0.55 * k); glow(ctx, 0, -l * 0.7, l * 0.25, L.c, 0.25 * k); ctx.restore();
  ctx.save(); ctx.translate(0, -l); ctx.rotate(Math.PI);   // the sprite is blade-up: flip it so the blade tip lands on (0, 0)
  if (img && img.width) {
    const o = { raw: true, scale: l / img.height, ax: 0.5, ay: 1 };
    drawSprite(ctx, GID, 0, 0, Object.assign({ alpha: 0.8 * k }, o));   // faint (a spirit copy of his glaive)
    ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, GID, 0, 0, Object.assign({ alpha: 0.22 * k, tint: L.c2, tintAlpha: 0.6 }, o));   // the glow pass
    drawSprite(ctx, GID, 0, 0, Object.assign({ alpha: 0.25 * k, tint: L.c, tintAlpha: 0.9, scale: l * 1.06 / img.height }, o));
  } else { ctx.fillStyle = rgba(L.c, 0.8 * k); ctx.fillRect(-l * 0.04, -l, l * 0.08, l); }
  ctx.restore();
}

// ================================================================================================== skill: Elite Guard's Fury
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, until = world.time + b.dur;
  p._hdAtk = b.atk; p._hdAtkUntil = until;
  const B = p.buffs && p.buffs.aspd; if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.aspd); B.t = Math.max(B.t, b.dur); }
  p.poseF = 2; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, `ELITE FURY  ATK +${Math.round(b.atk * 100)}%  SPD +${Math.round(b.aspd * 100)}%`, L.c2); shout(p, 'fury', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 140, L.c, 0.45, 10); world.particles.burst('spark', p.x, p.y - 60, 28, { colors: [WHITE, L.c2, L.c], speed: 2.2 });
  sfx(world, 'buff', p.x, { pitch: 0.9, vol: 0.6 }); sfx(world, 'slash', p.x, { pitch: 1.2, vol: 0.35 });
  if (p._cwFx && !p._cwFx.dead) p._cwFx.t = p._cwFx.life;
  p._cwFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._cwFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
    ground(e, ctx, w) {   // a spinning war-seal on the ground
      if (p._cwFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
      ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 72, 0, TAU); ctx.stroke();
      ctx.rotate(T * 2); ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); ctx.lineTo(Math.cos(a) * 64, Math.sin(a) * 64); ctx.stroke(); }
      ctx.restore();
    }, render(e, ctx, w) {   // a fiery aura + four spirit glaive-blades fanned behind him like wings
      if (p._cwFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 1.1, L.c, 0.4 * k);
      const f = p.facing || 1;
      for (let i = 0; i < 4; i++) {
        const a = (-0.9 + i * 0.4 + Math.sin(T * 2 + i) * 0.05) * -f, bx = p.x - f * h * 0.25, by = p.y - h * 0.55;
        ctx.save(); ctx.translate(bx, by); ctx.rotate(a); ctx.translate(0, -h * 1.1); ctx.rotate(Math.PI); glaive(ctx, h * 1.05, 0.85 * k, L); ctx.restore();
      }
      for (let i = 0; i < 8; i++) { const u = (T * 1.5 + i * 0.125) % 1; glow(ctx, p.x + Math.sin(i * 2.3 + T) * h * 0.4, p.y - u * h * 1.1, 10, L.c2, Math.sin(u * Math.PI) * k); }
      ctx.restore();
    }, lights(e, Lt) { if (p._cwFx === e) Lt.add(p.x, p.y - 50, 220, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
}

// ================================================================================================== ult: Glaive Rain
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 250, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  const n = b.minN + Math.floor(rng.next() * (b.maxN - b.minN + 1));
  floatLabel(world, p, `GLAIVE RAIN x${n}`, L.c2); shout(p, 'rain', 1, 1.6, true);
  sfx(world, 'holy', X, { pitch: 0.8, vol: 0.5 });
  const run = { n, landed: 0, hits: 0, stuns: 0 };
  const drops = Array.from({ length: n }, (_, i) => {   // the first one on the aim, the rest scattered round it
    const a = rng.next() * TAU, r = i ? b.spread * Math.sqrt(rng.next()) : 0;
    return { x: X + Math.cos(a) * r, y: Y + Math.sin(a) * r * SQ, t: b.delay + i * b.gap, done: false };
  });
  const last = b.delay + (n - 1) * b.gap;
  spawnEffect(world, { x: X, y: Y, life: last + 1.2, topLayer: true, update(e, w) {
    for (const d of drops) {
      if (d.done || e.t < d.t) continue;
      d.done = true; run.landed++;
      for (const t of foesNearA(w, p, d.x, d.y, b.r)) {   // AREA glaive landing (stealth rule: hits + reveals vanish-hidden heroes)
        const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.1, knockback: 10, aoe: true });
        if (dd > 0) run.hits++;
        if (live(t) && t.status && rng.next() < b.stunCh) { t.status.stun = Math.max(t.status.stun || 0, t.boss ? b.bossStun : b.stun); run.stuns++; }
        impactFx(w, t.x, hy(t), L.c, 0.8);
      }
      w.fx.ring(d.x, d.y, 8, b.r * 1.2, L.c2, 0.35, 10); w.fx.ring(d.x, d.y, 4, b.r * 0.7, L.c, 0.25, 6);
      w.particles.burst('spark', d.x, d.y - 10, 26, { colors: [WHITE, L.c2, L.c], speed: 3 }); w.particles.burst('dust', d.x, d.y, 10, { r: b.r * 0.4 });
      w.shake && w.shake(4, 0.12); sfx(w, 'slash', d.x, { pitch: 1.3 + (run.landed % 3) * 0.1, vol: 0.4 });
    }
  }, ground(e, ctx, w) {   // a glowing circle marks each landing spot; a stabbed-in glaive leaves a cracked rune
    const T = (w && w.time) || e.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 12;
    for (const d of drops) {
      const pre = d.t - e.t, post = e.t - d.t;
      if (pre > 0.5) continue;
      const k = pre > 0 ? 1 - pre / 0.5 : Math.max(0, 1 - post / 1);
      ctx.save(); ctx.translate(d.x, d.y); ctx.scale(1, SQ);
      ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, pre > 0 ? b.r * (0.4 + 0.6 * k) : b.r, 0, TAU); ctx.stroke();
      if (post >= 0) { const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r); g.addColorStop(0, rgba(L.c, 0.55 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    ctx.restore();
  }, top(e, ctx) {   // each glaive streaks down from the sky, stabs in, and fades
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const d of drops) {
      const pre = d.t - e.t, post = e.t - d.t, l = 230;
      if (pre > 0.35) continue;
      ctx.save();
      if (pre > 0) { const u = 1 - pre / 0.35; ctx.translate(d.x, d.y - (1 - u * u) * 360);
        ctx.strokeStyle = rgba(L.c2, 0.5); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, -l); ctx.lineTo(0, -l - 140); ctx.stroke();   // its light trail
        glaive(ctx, l, 1, L); }
      else if (post < 0.9) {
        ctx.translate(d.x, d.y + 14); glaive(ctx, l, 1 - post / 0.9, L);
        if (post < 0.35) {   // the ground blast: a white-hot flash, a swelling fireball and shock rays
          const q = post / 0.35; glow(ctx, 0, -14, 70 + 110 * q, L.c, 0.9 * (1 - q)); glow(ctx, 0, -14, 40 + 30 * q, WHITE, 0.9 * (1 - q));
          ctx.strokeStyle = rgba(L.c2, 0.9 * (1 - q)); ctx.lineWidth = 3; ctx.beginPath();
          for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + d.x; ctx.moveTo(Math.cos(a) * 30 * (1 + q), -14 + Math.sin(a) * 15 * (1 + q)); ctx.lineTo(Math.cos(a) * (60 + 90 * q), -14 + Math.sin(a) * (30 + 45 * q)); }
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X, Y - 40, b.spread + 120, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_CHENWU = {
  chenwu_skill: { cast: skill },
  chenwu_ult: { cast: ult },
};
