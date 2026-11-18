// HE JIN (โฮจิ๋น, C135, class gunner, twin flintlock pistols; MyTeamWarlords 2026-10-27). Art = gunner3 #8 (assets/src/c135_hejin/install_hj_hero.py).
// User kit: "สกิล บัฟเพิ่มความเร็วในการโจมตี, เพิ่มพลังโจมตี 20% ยิงกระสุนสายฟ้าแล้วติดชา / อัลติ ยิงกระสุนสายฟ้าช็อต เมื่อโดน ศัตรูที่อยู่ใกล้กันจะชิ่ง
// ไปหาอีก 3 ตัว". Twin pistols trait = 2 bullets per shot (memory feedback-gunner-kit-rule).
//   hejin_basic  Twin Shot       gunner_basic (2 bullets); while Storm Rounds is on, both bullets are crackling LIGHTNING bullets (+1 paralysis each)
//   hejin_skill  Storm Rounds    buff for `dur` s: +`aspd` attack speed (buffs.aspd), +`atk` attack damage (_hjAtk, combat.js), lightning bullets
//   hejin_ult    Chain Lightning one big lightning bullet from both pistols along the aim: the first foe it hits takes dmg + paralysis, then the
//                                lightning JUMPS to the nearest new foe within `jumpR`, up to `jumps` (3) more foes, dmg x `falloff` each jump
// Looks (stats.skill.style / stats.ult.style, 3 each): a Azure (blue + white)   b Violet (violet + pink)   c Gold (gold + white)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow } from '../core/render.js';
import { sfx, floatLabel, impactFx, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { ABILITIES_GUNNER_JOB, bulletRange } from './abilities_gunner_job.js';
import { gunAura } from './abilities_lijue.js';
import { bolt } from './abilities_liubiao.js';

const LOOK = {
  a: { c: '#4ab8ff', c2: '#e8f8ff', d: '#14284a' },
  b: { c: '#b05aff', c2: '#ffd0ff', d: '#2a103a' },
  c: { c: '#ffd23a', c2: '#fffbe0', d: '#3a2a10' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

export const ABILITIES_HEJIN = {
  hejin_basic: { cast(world, p, aim) {
    if (!(p._hjUntil > world.time)) return ABILITIES_GUNNER_JOB.gunner_basic.cast(world, p, aim);
    const b = S(p).basic, L = LOOK[S(p).skill.style] || LOOK.a, R = bulletRange(p, world), shots = (p.hero.trait && p.hero.trait.shots) || 2;
    const nx = -Math.sin(aim.angle), ny = Math.cos(aim.angle);
    for (let i = 0; i < shots; i++) {
      const off = (i - (shots - 1) / 2) * 12, m = handPos(p, aim.angle);
      world.add(new HeroProjectile({ x: m.x + nx * off, y: m.y + ny * off * 0.6, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'bullet', delay: i * 0.05,
        speed: b.speed, dmg: b.dmg, color: L.c, core: L.c2, glow: 110, life: R / b.speed, radius: 9, kind: 'thunder', knockback: 8, size: 1.3,
        onHit(w, t, q) { addEffect(t, 'paralysis', p); impactFx(w, q.x, q.y - q.z, L.c, 0.6); w.particles.burst('spark', q.x, q.y - q.z, 8, { colors: ['#ffffff', L.c2, L.c], speed: 1.8 }); } }));
    }
    const m = handPos(p, aim.angle); muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.8);
    sfx(world, 'thunder', p.x, { pitch: 2.4 + Math.random() * 0.2, vol: 0.26, duck: false });
  } },

  hejin_skill: { cast(world, p) {
    const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
    p._hjUntil = world.time + b.dur; p._hjAtk = b.atk;
    const A = p.buffs && p.buffs.aspd; if (A) { A.v = Math.max(A.t > 0 ? A.v : 0, b.aspd); A.t = Math.max(A.t, b.dur); }
    floatLabel(world, p, `STORM ROUNDS  ASPD +${Math.round(b.aspd * 100)}%  ATK +${Math.round(b.atk * 100)}%`, L.c2); shout(p, 'storm', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 110, L.c, 0.35, 8); world.particles.burst('spark', p.x, p.y - 50, 20, { colors: ['#ffffff', L.c2, L.c], speed: 2 });
    sfx(world, 'thunder', p.x, { pitch: 1.8, vol: 0.4 }); sfx(world, 'buff', p.x, { pitch: 1.2, vol: 0.4 });
    if (p._hjFx && !p._hjFx.dead) p._hjFx.t = p._hjFx.life;
    p._hjFx = gunAura(world, p, '_hjUntil', L, 'ember');
    const until = p._hjUntil;   // little arcs crackling over him while it lasts
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._hjUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; }, top(e, ctx, w) {
      const T = (w && w.time) || e.t; if (p.vanishT > 0) return; const k = Math.min(1, e.t * 5, (until - w.time) * 3), H = p.height;
      for (let i = 0; i < 2; i++) { const a = T * 5 + i * Math.PI, x0 = p.x + Math.cos(a) * 26, y0 = p.y - H * (0.3 + 0.3 * ((T * 2 + i) % 1)); bolt(ctx, x0, y0, x0 + Math.cos(a + 1) * 24, y0 - 18, L, 0.7 * k, Math.floor(T * 20) + i, 2); }
    } });
    return { until };
  } },

  hejin_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
    const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
    p.facing = Math.cos(ang) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
    floatLabel(world, p, 'CHAIN LIGHTNING', L.c2); shout(p, 'chain', 1, 1.6, true);
    const run = { first: null, chain: [], hits: 0 };
    const links = [];   // drawn arcs: [x0, y0, x1, y1, t0]
    const m0 = handPos(p, ang);
    world.add(new HeroProjectile({ x: m0.x, y: m0.y, z: m0.z, angle: ang, team: p.team || 'player', source: p, style: 'bullet', speed: b.speed, dmg: b.dmg,
      color: L.c, core: '#ffffff', glow: 200, life: b.range / b.speed, radius: 16, kind: 'thunder', knockback: 20, size: 2.4, hitOpts: { isUlt: true },
      onHit(w, t, q) {
        run.first = t; run.hits++; addEffect(t, 'paralysis', p);
        impactFx(w, q.x, q.y - q.z, L.c, 1.5); w.shake && w.shake(5, 0.15); sfx(w, 'thunder', t.x, { pitch: 1.2, vol: 0.6 });
        const hit = new Set([t]); let from = t, dmg = b.dmg;
        for (let j = 0; j < b.jumps; j++) {   // the lightning jumps to the nearest new foe, one after another
          let best = null, bd = b.jumpR;
          for (const f of targetsFor(w, p.team || 'player')) { if (!liveA(f) || hit.has(f)) continue; const d = Math.hypot(f.x - from.x, f.y - from.y); if (d < bd) { bd = d; best = f; } }
          if (!best) break;
          hit.add(best); dmg *= b.falloff; const src = from, dst = best, dd = dmg, delay = (j + 1) * b.hop;
          links.push([src.x, hy(src), dst.x, hy(dst), w.time + delay]);
          spawnEffect(w, { x: dst.x, y: dst.y, life: delay + 0.01, end(e, ww) {
            if (!liveA(dst)) return;
            dealDamage(ww, dst, dd, { source: p, kind: 'thunder', isUlt: true, knockback: 0, flash: 0.12, color: L.c2, aoe: true }); addEffect(dst, 'paralysis', p);
            run.chain.push(dst); run.hits++; impactFx(ww, dst.x, hy(dst), L.c, 1.1); ww.particles.burst('spark', dst.x, hy(dst), 14, { colors: ['#ffffff', L.c2, L.c], speed: 2.4 });
            sfx(ww, 'thunder', dst.x, { pitch: 1.5 + j * 0.15, vol: 0.45 });
          } });
          from = best;
        }
      } }));
    muzzleFx(world, m0.x, m0.y - m0.z, ang, L.c, 1.6); world.particles.burst('spark', m0.x, m0.y - m0.z, 16, { colors: ['#ffffff', L.c2, L.c], speed: 2.4 });
    sfx(world, 'thunder', p.x, { pitch: 1, vol: 0.6, duck: false });
    spawnEffect(world, { x: p.x, y: p.y, life: b.range / b.speed + b.jumps * b.hop + 0.6, topLayer: true, top(e, ctx, w) {   // the jumping arcs
      const T = (w && w.time) || e.t;
      for (const [x0, y0, x1, y1, t0] of links) { const q = (w.time - t0 + 0.12) / 0.7; if (q < 0 || q > 1) continue; bolt(ctx, x0, y0, x1, y1, L, 1 - q * q, Math.floor(T * 30) + x0, 10); bolt(ctx, x0, y0, x1, y1, L, 0.6 * (1 - q), Math.floor(T * 30) + x0 + 7, 5); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x1, y1, 46, L.c2, 0.8 * (1 - q)); ctx.restore(); }
    } });
    return run;
  } },
};
