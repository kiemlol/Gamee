// GONGSUN DU (C124, class spearman, code SP; MyTeam Warlords 2026-10-25). Art = c016_zhangliao #5 (assets/src/c124_gongsundu/install_gsd_hero.py).
// User kit: "มีสกิลพุ่งเสียบศัตรู ไปด้านหน้า อัลติแทงไปที่ด้านหน้าแบบหมู่หลายครั้ง สกิลขอเรืองแสง".
//   basic            guanyu_basic (Crescent Sweep), his own basic stats
//   gongsundu_skill  Piercing Lunge     he dashes `dist` px along the aim in `dashT` s with the glaive thrust out: every foe on the way
//                                       (width) takes dmg once (x the hero page Damage like a basic hit) and is knocked forward
// Icons (user pick 2026-10-25): skill = option 1, ult = option 5 (spares in assets/NPCSK).
//   gongsundu_ult    Thousand Thrusts   `hits` glowing thrusts into the cone in front of him (range x arc), `gap` s apart: every thrust
//                                       hits every foe in the cone; the last one hits harder and knocks back
import { spawnEffect } from './entity.js';
import { targetsFor, dealDamage, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel } from './abilities_fx.js';
import { rng } from '../core/math.js';

const SQ = 0.5, CYAN = '#5ae6ff', ICE = '#d8fbff', GOLD = '#ffd25a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const chestY = (p) => p.y - (p.height || 100) * 0.42;
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** One glowing thrust streak from (x, y) along angle a, length L, lasting dur s. */
function thrust(world, x, y, a, L, dur = 0.22, wd = 12) {
  const ca = Math.cos(a), sa = Math.sin(a);
  spawnEffect(world, { x, y, life: dur, topLayer: true, render(e, ctx) {
    const k = e.t / dur, reach = L * Math.min(1, k / 0.35), fade = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5;
    const ex = x + ca * reach, ey = y + sa * reach * SQ;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = CYAN; ctx.shadowBlur = 18;
    const g = ctx.createLinearGradient(x, y, ex, ey); g.addColorStop(0, rgba(CYAN, 0)); g.addColorStop(1, rgba(CYAN, 0.9 * fade));
    ctx.strokeStyle = g; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = rgba(ICE, fade); ctx.lineWidth = wd * 0.3; ctx.stroke();
    glow(ctx, ex, ey, wd * 3, CYAN, 0.8 * fade); glow(ctx, ex, ey, wd, '#ffffff', fade);
    ctx.restore();
  } });
}

export const ABILITIES_GONGSUNDU = {
  gongsundu_skill: { cast(world, p, aim) {
    const b = S(p).skill, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a), x0 = p.x, y0 = p.y;
    const hit = new Set(), run = { hits: 0, foes: hit };
    floatLabel(world, p, 'PIERCING LUNGE', CYAN); shout(p, 'lunge', 0.7, 1.4);
    p.casting = Math.max(p.casting || 0, b.dashT + 0.1); p.invuln = Math.max(p.invuln || 0, b.dashT); p.facing = ca >= 0 ? 1 : -1;
    sfx(world, 'dash', p.x, { vol: 0.7, pitch: 1.1 });
    return spawnEffect(world, { x: x0, y: y0, life: b.dashT + 0.35, topLayer: true, data: run, update(e, w) {
      const u = Math.min(1, e.t / b.dashT);
      if (!gone(p) && e.t <= b.dashT + 1e-6) {
        p.x = x0 + ca * b.dist * u; p.y = y0 + sa * b.dist * u * SQ; p.poseF = 3; p.poseT = 0.1;
        if (w.clampToArena) w.clampToArena(p);
        for (const f of targetsFor(w, p.team || 'player')) {
          if (!liveA(f) || hit.has(f)) continue;
          const rx = f.x - p.x, ry = (f.y - p.y) / SQ, along = rx * ca + ry * sa, side = Math.abs(-rx * sa + ry * ca);
          if (along < -40 || along > 110 || side > b.width / 2 + (f.r || 0)) continue;
          hit.add(f); run.hits++;
          dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isSkill: true, heavy: true, knockback: b.knockback, kx: ca, ky: sa, color: CYAN, aoe: true });
          impactFx(w, f.x, hy(f), CYAN, 1.3); w.fx.ring(f.x, hy(f), 8, 80, ICE, 0.25, 5); w.hitstop(0.03);
        }
        if (Math.random() < 0.7) w.particles.emit('magic', p.x - ca * 30, chestY(p), { n: 1, colors: [CYAN, ICE, GOLD], size: 1 });
      }
    }, render(e, ctx) {   // the glowing streak he leaves + the blazing glaive tip
      const u = Math.min(1, e.t / b.dashT), fade = e.t < b.dashT ? 1 : Math.max(0, 1 - (e.t - b.dashT) / 0.35);
      const hx = x0 + ca * b.dist * u, hy0 = y0 + sa * b.dist * u * SQ, cy = -(p.height || 100) * 0.42;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = CYAN; ctx.shadowBlur = 24;
      const g = ctx.createLinearGradient(x0, y0 + cy, hx, hy0 + cy); g.addColorStop(0, rgba(CYAN, 0)); g.addColorStop(1, rgba(CYAN, 0.75 * fade));
      ctx.strokeStyle = g; ctx.lineWidth = b.width * 0.55; ctx.beginPath(); ctx.moveTo(x0, y0 + cy); ctx.lineTo(hx, hy0 + cy); ctx.stroke();
      ctx.strokeStyle = rgba(ICE, 0.9 * fade); ctx.lineWidth = 5; ctx.stroke();
      const tx = hx + ca * 120, ty = hy0 + cy + sa * 120 * SQ;
      glow(ctx, tx, ty, 50, CYAN, 0.85 * fade); glow(ctx, tx, ty, 16, '#ffffff', fade);
      ctx.restore();
    }, lights(e, L) { if (!gone(p)) L.add(p.x + ca * 100, p.y - 40, 260, { color: CYAN, intensity: 0.6, glow: 0.35 }); } });
  } },

  gongsundu_ult: { cast(world, p, aim) {
    const b = S(p).ult, a = aim.angle, ca = Math.cos(a), arc = b.arc * Math.PI / 180, run = { thrusts: 0, hits: 0 };
    p.casting = Math.max(p.casting || 0, b.gap * b.hits + 0.15); p.facing = ca >= 0 ? 1 : -1;
    floatLabel(world, p, 'THOUSAND THRUSTS', CYAN); shout(p, 'thrusts', 1, 2, true);
    sfx(world, 'boss_roar', p.x, { pitch: 1.5, vol: 0.4 });
    for (let i = 0; i < b.hits; i++) {
      spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
        if (gone(p)) return;
        const last = i === b.hits - 1; run.thrusts++;
        p.poseF = i % 2 ? 2 : 3; p.poseT = b.gap;
        for (const f of targetsFor(w, p.team || 'player')) {
          if (!liveA(f)) continue;
          const dx = f.x - p.x, dy = (f.y - p.y) / SQ, d = Math.hypot(dx, dy);
          if (d > b.range + (f.r || 0)) continue;
          let da = Math.atan2(dy, dx) - a; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          if (Math.abs(da) > arc / 2 && d > 40) continue;
          dealDamage(w, f, b.dmg * (last ? b.lastMul : 1), { source: p, kind: 'phys', isUlt: true, heavy: last, knockback: last ? b.knockback : 4, kx: ca, ky: Math.sin(a), color: CYAN, noNumber: false, aoe: true });
          run.hits++; if (last) impactFx(w, f.x, hy(f), CYAN, 1.4);
        }
        // 3 glowing thrust streaks per beat, fanned inside the cone
        for (let j = 0; j < (last ? 5 : 3); j++) thrust(w, p.x + ca * 30, chestY(p), a + (rng.next() - 0.5) * arc, b.range * (0.75 + rng.next() * 0.3), last ? 0.32 : 0.2, last ? 20 : 11);
        w.particles.burst('spark', p.x + ca * b.range * 0.6, chestY(p), last ? 16 : 5, { colors: ['#ffffff', CYAN, GOLD], speed: 1.4 });
        w.fx.light(p.x + ca * b.range * 0.5, chestY(p), b.range * 1.4, CYAN, 0.3, 0.4);
        if (last) { w.shake(6, 0.2); w.hitstop(0.05); w.fx.ring(p.x + ca * b.range * 0.6, p.y, 10, b.range * 0.6, CYAN, 0.35, 7); }
        sfx(w, 'slash', p.x, { pitch: 1.3 + (i % 3) * 0.1, vol: last ? 0.8 : 0.45 });
      } });
    }
    return run;
  } },
};
