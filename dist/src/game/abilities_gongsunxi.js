// GONGSUN XI (C126, class bomber, code BM; MyTeam Warlords 2026-10-26). Art = c026_lumeng #4 (assets/src/c126_gongsunxi/install_gx_hero.py).
// User kit: "สกิล บัฟเพิ่มระยะโจมตีไกล*2 ความเร็วในการโจมตี 20% อัลติ โยนสกิลหมู่ระเบิดแสง ทำให้ศัตรูติดตาบอด เลเวล 3 ทำเรืองแสงสวยๆหน่อย อลังการแสบตา".
//   basic            jiangwei_basic (Bomb Toss, range x rangeMul while _jwPlanUntil is on - the same flag as Jiang Wei's Battle Plan;
//                    bot.js doubles his reach too)
//   gongsunxi_skill  Long Throw         for `dur` s: basic toss range x `rangeMul` (2) and +`aspd` (20%) attack speed (buffs.aspd)
//   gongsunxi_ult    Blinding Flash Bomb (ultTarget) a glowing flash bomb lobbed at the aim (<= reach): a HUGE white-gold starburst -
//                    dmg to every foe within r and BLIND raised to level `blindLv` (3); a screen flash, lens flares and light rays
// Looks (stats.skill.style / stats.ult.style, 3 each)
//   skill  a  Golden Arm     a gold glow on his throwing arm + gold spark ring
//          b  Teal Plan      teal trigram ring at his feet (like a strategist's plan)
//          c  Wind Streaks   white wind streaks rushing past him
//   ult    a  Sun Burst      gold-white sun with long rays and a rainbow lens-flare
//          b  Prism Nova     rainbow prism rings bursting out, white core
//          c  Star Flash     a giant four-point star flash and glitter
import { spawnEffect } from './entity.js';
import { dealDamage } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNear, foesNearA, drawBomb } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', GOLD = '#ffd25a', TEAL = '#5ae0c0';
const RAINBOW = ['#ff4a5a', '#ffa03a', '#ffe14a', '#5ae07a', '#4ac0ff', '#8a6aff'];
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 22; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** BLIND up to level lv (refreshes the time when already there). */
export function blindTo(t, src, lv) {
  while (effectLvl(t, 'blind') < lv) if (!addEffect(t, 'blind', src)) break;
  const f = t.effects && t.effects.blind; if (f && f.t > 0) f.t = Math.max(f.t, 5);
  return effectLvl(t, 'blind');
}
function star4(ctx, x, y, r, rot, c) {
  ctx.fillStyle = c; ctx.beginPath();
  for (let i = 0; i < 8; i++) { const q = rot + i * Math.PI / 4, rr = i % 2 ? r * 0.18 : r; i ? ctx.lineTo(x + Math.cos(q) * rr, y + Math.sin(q) * rr) : ctx.moveTo(x + Math.cos(q) * rr, y + Math.sin(q) * rr); }
  ctx.closePath(); ctx.fill();
}

const AURA = {
  a(ctx, p, k, T) { const f = p.facing || 1, x = p.x + f * 16, y = p.y - p.height * 0.55; ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 34, GOLD, 0.6 * k); glow(ctx, x, y, 12, WHITE, 0.8 * k);
    ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ); neon(ctx, GOLD); for (let i = 0; i < 8; i++) { const q = T * 2 + i * TAU / 8; glow(ctx, Math.cos(q) * 46, Math.sin(q) * 46, 7, GOLD, 0.9 * k); } ctx.restore(); },
  b(ctx, p, k, T) { ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, TEAL); ctx.strokeStyle = rgba(TEAL, 0.8 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 50, 0, TAU); ctx.stroke();
    for (let i = 0; i < 8; i++) { const q = T * 1.2 + i * TAU / 8; ctx.fillStyle = rgba(i % 2 ? GOLD : TEAL, 0.9 * k); ctx.fillRect(Math.cos(q) * 50 - 6, Math.sin(q) * 50 - 3, 12, 6); } ctx.restore(); },
  c(ctx, p, k, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const u = (T * 2.4 + i / 7) % 1, y = p.y - 12 - i * 12, x = p.x - (p.facing || 1) * (16 + u * 80); ctx.strokeStyle = rgba(WHITE, 0.8 * k * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (p.facing || 1) * 40, y); ctx.stroke(); } ctx.restore(); },
};
/** The blinding burst at (x, y): radius R, u = 0..1 over its life. */
const FLASH = {
  a(ctx, x, y, R, u) { const a = 1 - u, rr = R * (0.3 + 0.9 * Math.min(1, u * 4)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, GOLD);
    glow(ctx, x, y, rr * 1.6, GOLD, 0.7 * a); glow(ctx, x, y, rr * 0.7, WHITE, a);
    for (let i = 0; i < 16; i++) { const q = i * TAU / 16 + u * 0.6, l = rr * (i % 2 ? 1.3 : 2.1); ctx.strokeStyle = rgba(i % 2 ? GOLD : WHITE, 0.85 * a); ctx.lineWidth = i % 2 ? 4 : 7; ctx.beginPath(); ctx.moveTo(x + Math.cos(q) * rr * 0.2, y + Math.sin(q) * rr * 0.2); ctx.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); ctx.stroke(); }
    for (let i = 0; i < 4; i++) glow(ctx, x + (i + 1) * rr * 0.45, y + (i + 1) * rr * 0.12, 14 + i * 4, RAINBOW[i * 2 % 6], 0.6 * a);   // lens flare
    ctx.restore(); },
  b(ctx, x, y, R, u) { const a = 1 - u; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, R * 1.4, WHITE, 0.8 * a);
    RAINBOW.forEach((c, i) => { const rr = R * (0.2 + u * 1.4) * (1 + i * 0.12); neon(ctx, c); ctx.strokeStyle = rgba(c, 0.9 * a); ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.7, 0, 0, TAU); ctx.stroke(); });
    ctx.restore(); },
  c(ctx, x, y, R, u) { const a = 1 - u, rr = R * (0.5 + 1.6 * Math.min(1, u * 3)); ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, WHITE);
    glow(ctx, x, y, rr, '#fff6c0', 0.8 * a); star4(ctx, x, y, rr, u * 0.8, rgba(WHITE, a)); star4(ctx, x, y, rr * 0.6, u * 0.8 + Math.PI / 4, rgba(GOLD, a));
    for (let i = 0; i < 24; i++) { const q = i * 2.39, d = R * (0.3 + (i % 5) * 0.25) * (0.5 + u); star4(ctx, x + Math.cos(q) * d, y + Math.sin(q) * d * 0.7, 6, u * 4 + i, rgba(i % 2 ? GOLD : WHITE, a)); }
    ctx.restore(); },
};

export const ABILITIES_GONGSUNXI = {
  gongsunxi_skill: { cast(world, p) {
    const b = S(p).skill, look = AURA[b.style] ? b.style : 'a';
    p._jwPlanUntil = world.time + b.dur;
    const B = p.buffs && p.buffs.aspd; if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.aspd); B.t = Math.max(B.t, b.dur); }
    floatLabel(world, p, `LONG THROW  RANGE x${b.rangeMul}`, GOLD); shout(p, 'throw', 0.7, 1.4);
    p.poseF = 3; p.poseT = 0.35;
    world.fx.ring(p.x, p.y, 10, 140, look === 'b' ? TEAL : GOLD, 0.4, 6);
    world.particles.burst('spark', p.x, p.y - 40, 16, { colors: [GOLD, WHITE, TEAL], speed: 1.3 });
    sfx(world, 'blessing', p.x, { vol: 0.4, pitch: 1.4 });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._jwPlanUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
      top(e, ctx, w) { AURA[look](ctx, p, Math.min(1, e.t * 5, (p._jwPlanUntil - w.time) * 3), (w && w.time) || e.t); } });
  } },

  gongsunxi_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = FLASH[b.style] ? b.style : 'a';
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const near = foesNear(world, p, ax, ay, b.r * 1.3);
    if (near.length) { ax = near.reduce((s, o) => s + o.x, 0) / near.length; ay = near.reduce((s, o) => s + o.y, 0) / near.length; }
    if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.35); p.poseF = 3; p.poseT = 0.4;
    floatLabel(world, p, 'BLINDING FLASH BOMB', WHITE); shout(p, 'flash', 1, 1.6, true);
    const run = { landed: false, hits: 0, blind: new Set() };
    const fBomb = (ctx, x, y, r, t) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3.4, WHITE, 0.6 + 0.3 * Math.sin(t * 30)); ctx.restore(); drawBomb(ctx, x, y, r, t); ctx.save(); ctx.globalCompositeOperation = 'lighter'; star4(ctx, x, y, r * 2.4, t * 6, rgba(WHITE, 0.8)); ctx.restore(); };
    lob(world, p, ax, ay, b.flight, (w) => {
      run.landed = true;
      for (const f of foesNearA(w, p, ax, ay, b.r)) {
        dealDamage(w, f, b.dmg, { source: p, kind: 'holy', isUlt: true, knockback: 20, color: GOLD, aoe: true });
        run.hits++;
        if (live(f) && blindTo(f, p, b.blindLv) >= b.blindLv) { run.blind.add(f); floatLabel(w, f, 'BLIND', '#fff6c0'); }
      }
      if (w.fx.flashScreen) w.fx.flashScreen('#ffffff', 0.55, 0.45);
      w.fx.light(ax, ay - 30, b.r * 5, WHITE, 1, 0.9); impactFx(w, ax, ay - 30, GOLD, 2.4); w.shake(6, 0.25);
      w.particles.burst('spark', ax, ay - 30, 50, { colors: [WHITE, GOLD, ...RAINBOW], speed: 2.6, r: 30 });
      sfx(w, 'explosion', ax, { vol: 0.5, pitch: 1.5 }); sfx(w, 'holy', ax, { vol: 0.6, pitch: 1.6 });
      spawnEffect(w, { x: ax, y: ay, life: 0.9, topLayer: true, top(e, ctx) { FLASH[look](ctx, ax, ay - 40, b.r, e.t / 0.9); } });
      // swirling dazzle stars over the blinded foes for a moment
      spawnEffect(w, { x: ax, y: ay, life: 2.5, topLayer: true, top(e, ctx) {
        const a = Math.min(1, (2.5 - e.t) * 2);
        for (const f of run.blind) { if (!live(f)) continue; const hy = f.y - (f.height || 80) * (f.scaleK || 1) - 10; for (let i = 0; i < 3; i++) { const q = e.t * 6 + i * TAU / 3; ctx.save(); ctx.globalCompositeOperation = 'lighter'; star4(ctx, f.x + Math.cos(q) * 18, hy + Math.sin(q) * 6, 7, e.t * 5, rgba(i ? GOLD : WHITE, a)); ctx.restore(); } }
      } });
    }, 15, fBomb);
    sfx(world, 'slash', p.x, { vol: 0.4, pitch: 1 });
    return run;
  } },
};
