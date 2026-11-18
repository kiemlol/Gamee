// LI RU (C088, class bomber, code BM; MyTeamWarlords 2026-10-27). Art = c088_liru #3 (assets/src/c088_liru/install_lr_hero.py).
// User kit: "สกิลบัฟเพิ่มระยะการโจมตี เพิ่มความแรงโจมตีกายภาพและเวท +20% / อัลติ โยนระเบิดรุ้งเรืองแสง ระเบิดดูดศัตรูให้เข้ามาหาที่ระเบิด 3 วิ
// ก่อนระเบิดออก ทำเรืองแสงสวยๆ".
//   basic        jiangwei_basic (Bomb Toss, range x rangeMul while _jwPlanUntil is on - the same flag as Jiang Wei / Gongsun Xi)
//   liru_skill   Dark Scheme      for `dur` s: basic toss range x `rangeMul` and +`atk` (20%) PHYSICAL and MAGIC damage (_lrAtk, combat.js)
//   liru_ult     Rainbow Vortex   (ultTarget) a glowing rainbow bomb lobbed at the aim (<= reach): it lands and spins into a rainbow
//                                 VORTEX for `pull` (3) s - every foe within `pullR` is dragged toward it (`pullSpeed` px/s, bosses x bossPull)
//                                 - then it BLOWS UP: dmg to every foe within `r`
// Looks (stats.skill.style / stats.ult.style, 3 each)
//   skill  a  Violet Scheme (violet + gold)   b  Jade Ink (green + white)   c  Crimson Plot (red + gold)
//   ult    a  Prism (rainbow)                 b  Galaxy (violet cosmic)     c  Candy (pastel)
import { spawnEffect } from './entity.js';
import { dealDamage, areaFoe, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNear, drawBomb } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const SKL = { a: { c: '#a86aff', c2: '#ffd25a' }, b: { c: '#4ad88a', c2: '#e8fff0' }, c: { c: '#ff3a4a', c2: '#ffd25a' } };
const ULT = {
  a: ['#ff4a5a', '#ffa03a', '#ffe14a', '#5ae07a', '#4ac0ff', '#8a6aff'],
  b: ['#6a3aff', '#b05aff', '#ff5ae0', '#4ac0ff', '#ffffff', '#8a6aff'],
  c: ['#ff9ac8', '#ffd0a0', '#fff0a0', '#a0ffd0', '#a0d8ff', '#d0b0ff'],
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const areaNear = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 1.25) <= r);   // foesNear for AREA damage (bomber_job dist)
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

export const ABILITIES_LIRU = {
  liru_skill: { cast(world, p) {
    const b = S(p).skill, L = SKL[b.style] || SKL.a;
    p._jwPlanUntil = world.time + b.dur; p._lrUntil = world.time + b.dur; p._lrAtk = b.atk;
    floatLabel(world, p, `DARK SCHEME  RANGE x${b.rangeMul}  ATK +${Math.round(b.atk * 100)}%`, L.c2); shout(p, 'scheme', 0.7, 1.4);
    p.poseF = 3; p.poseT = 0.35;
    world.fx.ring(p.x, p.y, 10, 150, L.c, 0.4, 8); world.particles.burst('spark', p.x, p.y - 40, 20, { colors: [L.c, L.c2, WHITE], speed: 1.6 });
    sfx(world, 'curse', p.x, { vol: 0.45, pitch: 1.2 }); sfx(world, 'buff', p.x, { vol: 0.4, pitch: 1.1 });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._lrUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
      ground(e, ctx, w) {   // a turning scheme circle at his feet: two rings, trigram bars, a long dashed arc showing the longer reach
        const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5, (p._lrUntil - w.time) * 3); if (k <= 0) return;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
        ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 58, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba(L.c2, 0.6 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.stroke();
        ctx.rotate(T * 0.8);
        for (let i = 0; i < 8; i++) { const q = i * TAU / 8; ctx.save(); ctx.rotate(q); ctx.fillStyle = rgba(i % 2 ? L.c2 : L.c, 0.85 * k); ctx.fillRect(46, -8, 10, 4); if (i % 2) ctx.fillRect(46, 4, 10, 4); else { ctx.fillRect(46, 4, 4, 4); ctx.fillRect(52, 4, 4, 4); } ctx.restore(); }
        ctx.restore();
      }, top(e, ctx, w) {   // a glowing hand + motes rising round him
        const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5, (p._lrUntil - w.time) * 3); if (k <= 0) return;
        const f = p.facing || 1, hx = p.x + f * 22, hy = p.y - p.height * 0.55;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, p.x, p.y - p.height * 0.5, p.height * 0.7, L.c, 0.12 * k); glow(ctx, hx, hy, 26 + 4 * Math.sin(T * 7), L.c, 0.6 * k); glow(ctx, hx, hy, 9, L.c2, 0.9 * k);
        for (let i = 0; i < 8; i++) { const u = (T * 0.9 + i / 8) % 1, a = i * 2.4 + T; glow(ctx, p.x + Math.cos(a) * 34, p.y - u * p.height * 1.2, 4, i % 2 ? L.c2 : L.c, 0.9 * k * Math.sin(u * Math.PI)); }
        ctx.restore();
      } });
  } },

  liru_ult: { cast(world, p, aim) {
    const b = S(p).ult, C = ULT[b.style] || ULT.a;
    let ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, ay = aim && aim.y != null ? aim.y : p.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    if (world.clampPoint) { const c = world.clampPoint(ax, ay); if (c) { ax = c.x; ay = c.y; } }
    if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.35); p.poseF = 3; p.poseT = 0.4;
    floatLabel(world, p, 'RAINBOW VORTEX', C[2]); shout(p, 'vortex', 1, 1.6, true);
    const run = { landed: false, pulled: new Set(), moved: 0, hits: 0, blown: false };
    const rBomb = (ctx, x, y, r, t) => {   // the rainbow bomb in flight: a glowing rainbow halo + a spinning colour ring
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3.6, C[(Math.floor(t * 12)) % 6], 0.6); ctx.restore();
      drawBomb(ctx, x, y, r, t);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) { ctx.strokeStyle = rgba(C[i], 0.9); ctx.beginPath(); ctx.arc(x, y, r * 1.5, t * 8 + i * TAU / 6, t * 8 + (i + 1) * TAU / 6); ctx.stroke(); }
      ctx.restore();
    };
    lob(world, p, ax, ay, b.flight, (w) => {
      run.landed = true; run.t0 = w.time;
      sfx(w, 'portal', ax, { vol: 0.6, pitch: 0.8 }); w.fx.ring(ax, ay, 10, b.pullR, C[4], 0.5, 8);
      spawnEffect(w, { x: ax, y: ay, life: b.pull + 1, topLayer: true, update(e, ww, dt) {
        if (e.t < b.pull) {   // the pull: every foe in pullR slides toward the bomb
          for (const f of foesNear(ww, p, ax, ay, b.pullR)) {
            const dx = ax - f.x, dy = ay - f.y, d = Math.hypot(dx, dy); if (d < 18) continue;
            const v = Math.min(d - 14, b.pullSpeed * (f.boss ? b.bossPull : 1) * dt);
            let nx = f.x + dx / d * v, ny = f.y + dy / d * v;
            if (ww.clampPoint) { const c = ww.clampPoint(nx, ny); if (c) { nx = c.x; ny = c.y; } }
            run.moved += Math.hypot(nx - f.x, ny - f.y); f.x = nx; f.y = ny; run.pulled.add(f);
          }
        } else if (!run.blown) {   // BOOM
          run.blown = true;
          for (const f of areaNear(ww, p, ax, ay, b.r)) { dealDamage(ww, f, b.dmg, { source: p, kind: 'fire', isUlt: true, knockback: 60, color: C[2], aoe: true }); run.hits++; }
          ww.shake && ww.shake(12, 0.4); ww.fx.flashScreen && ww.fx.flashScreen(C[2], 0.25, 0.25); ww.fx.light(ax, ay - 30, b.r * 4, WHITE, 1, 0.8);
          impactFx(ww, ax, ay - 30, C[0], 2.4); ww.particles.burst('spark', ax, ay - 30, 60, { colors: C.concat(WHITE), speed: 3.4, r: 30 }); ww.particles.burst('smoke', ax, ay - 20, 10, { r: 40 });
          sfx(ww, 'explosion', ax, { vol: 0.8, pitch: 0.9 });
        }
      }, ground(e, ctx, ww) {   // the vortex on the ground: rainbow spiral arms turning faster and faster, a glowing rim
        const T = (ww && ww.time) || e.t; if (e.t > b.pull) return;
        const k = Math.min(1, e.t * 4), spin = T * (2 + e.t * 3), R = b.pullR;
        ctx.save(); ctx.translate(ax, ay); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 6, 0, 0, R); g.addColorStop(0, rgba(WHITE, 0.4 * k)); g.addColorStop(0.4, rgba(C[5], 0.22 * k)); g.addColorStop(1, rgba(C[5], 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
        ctx.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          ctx.strokeStyle = rgba(C[i], 0.85 * k); ctx.lineWidth = 6; ctx.shadowColor = C[i]; ctx.shadowBlur = 14; ctx.beginPath();
          for (let s = 0; s <= 24; s++) { const q = s / 24, a = spin + i * TAU / 6 + q * 3.2, rr = R * (0.95 - 0.85 * q); s ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          ctx.stroke();
        }
        ctx.strokeStyle = rgba(WHITE, 0.7 * k); ctx.lineWidth = 3; ctx.setLineDash([16, 10]); ctx.rotate(-spin * 0.5); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
        ctx.restore();
      }, top(e, ctx, ww) {
        const T = (ww && ww.time) || e.t;
        if (e.t <= b.pull) {   // the bomb spinning in the middle, swelling and flashing faster before it blows; motes sucked inward
          const u = e.t / b.pull, r = 12 + 6 * u, fl = 0.5 + 0.5 * Math.sin(T * (10 + 30 * u));
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, ax, ay - 24, 60 + 50 * u, C[Math.floor(T * 10) % 6], (0.4 + 0.4 * fl) * Math.min(1, e.t * 4)); ctx.restore();
          rBomb(ctx, ax, ay - 24, r, T);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 18; i++) { const q = (T * 0.8 + i / 18) % 1, a = i * 2.39 + T * 3, d = b.pullR * (1 - q); glow(ctx, ax + Math.cos(a) * d, ay - 20 + Math.sin(a) * d * SQ, 5, C[i % 6], 0.9 * q); }
          for (const f of run.pulled) if (live(f) && Math.hypot(f.x - ax, f.y - ay) > 20) { ctx.strokeStyle = rgba(C[(f.id || 0) % 6] || C[0], 0.35); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x, f.y - 30); ctx.lineTo(ax, ay - 24); ctx.stroke(); }
          ctx.restore();
          return;
        }
        const u = (e.t - b.pull) / 1, a = 1 - u;   // the rainbow blast: rings of every colour + a white core + rays
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, ax, ay - 40, b.r * (0.8 + u), WHITE, 0.8 * a);
        C.forEach((c, i) => { const rr = b.r * (0.2 + u * 1.3) * (1 + i * 0.1); ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.strokeStyle = rgba(c, 0.9 * a); ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(ax, ay - 30, rr, rr * 0.6, 0, 0, TAU); ctx.stroke(); });
        for (let i = 0; i < 12; i++) { const q = i * TAU / 12 + u, l = b.r * (0.6 + u); ctx.strokeStyle = rgba(C[i % 6], 0.8 * a); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(ax, ay - 40); ctx.lineTo(ax + Math.cos(q) * l, ay - 40 + Math.sin(q) * l * 0.7); ctx.stroke(); }
        ctx.restore();
      }, lights(e, Lt) { Lt.add(ax, ay - 30, e.t < b.pull ? b.pullR * 1.2 : b.r * 2, { color: C[e.t < b.pull ? 5 : 2], intensity: e.t < b.pull ? 0.6 : 1, glow: 0.6 }); } });
    }, 13, rBomb);
    sfx(world, 'slash', p.x, { vol: 0.4, pitch: 1 });
    return run;
  } },
};
