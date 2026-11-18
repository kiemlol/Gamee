// ZHUGE KE (C141, class bomber, code BM; MyTeam Warlords 2026-10-26). Art = c033_yuanshao #8 (assets/src/c141_zhugeke/install_zk_hero.py).
// User kit: "สกิล บัฟเพิ่ม ระยะการโจมตี*2 เพิ่มความแรง 20% 12วิ อัลติ โยนระเบิดไป 3 ลูก สร้างความเสียหายที่เป้าหมาย".
//   basic          bomber_basic (Bomb Toss), his own basic stats
//   zhugeke_skill  Far-Reaching Genius  for `dur` (12) s: his attack range x`rangeMul` (2; the shared reach flag _zjRange / _zjRangeUntil
//                                       that bomber_basic reads through teamRangeMul) and +`atk` (20%) physical damage (combat.js _zkAtk)
//   zhugeke_ult    Triple Bomb Barrage  locks on the foe nearest the aim (<= reach) and lobs `bombs` (3) glowing bombs at it, `gap` s
//                                       apart: each blast = dmg to every foe within r of the target
// Looks (stats.skill.style / stats.ult.style, 3 each): a Teal Genius   b Golden Sun   c Violet Star
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNear, drawBomb } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = { a: { c: '#2ad8c8', c2: '#ffd25a' }, b: { c: '#ffb43a', c2: '#fff08a' }, c: { c: '#a05aff', c2: '#e0c8ff' } };
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const foesNearA = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 1.25) <= r);
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// ================================================================================================== skill: Far-Reaching Genius
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  p._zjRange = Math.max(p._zjRangeUntil > world.time ? p._zjRange || 1 : 1, b.rangeMul); p._zjRangeUntil = Math.max(p._zjRangeUntil || 0, world.time + b.dur);
  p._zkAtk = b.atk; p._zkAtkUntil = world.time + b.dur;
  floatLabel(world, p, `RANGE x${b.rangeMul}  ATK +${Math.round(b.atk * 100)}%`, L.c2); shout(p, 'genius', 0.7, 1.4);
  p.poseF = 0; p.poseT = 0.3;
  world.fx.ring(p.x, p.y, 10, 140, L.c, 0.4, 6); world.fx.light(p.x, p.y - 50, 280, L.c, 0.45, 0.6);
  world.particles.burst('spark', p.x, p.y - 50, 16, { colors: [WHITE, L.c2, L.c], speed: 1.4 });
  sfx(world, 'blessing', p.x, { vol: 0.45, pitch: 1.3 });
  if (p._zkFx && !p._zkFx.dead) p._zkFx.t = p._zkFx.life;
  p._zkFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || p._zkFx !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
    ground(e, ctx, w) {   // a long glowing range circle (his new reach) faintly drawn round him + a bright seal at his feet
      if (p._zkFx !== e) return;
      const k = Math.min(1, e.t * 4, (e.life - e.t) * 3), T = (w && w.time) || e.t, R = 110;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, R); g.addColorStop(0, rgba(L.c2, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.lineWidth = 3; ctx.setLineDash([16, 10]); ctx.lineDashOffset = -T * 50; ctx.beginPath(); ctx.arc(0, 0, R * 0.75, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      for (let i = 0; i < 4; i++) { const a = T * 1.2 + i * TAU / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); ctx.lineTo(Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05); ctx.stroke(); }
      ctx.restore();
    }, top(e, ctx, w) {   // a power aura on his throwing hand + a crest of light over his head
      if (p._zkFx !== e) return;
      const k = Math.min(1, e.t * 4, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = p.height || 100, f = p.facing || 1;
      const hx = p.x + f * h * 0.28, hy = p.y - h * 0.42;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      glow(ctx, hx, hy, 34 + 6 * Math.sin(T * 6), L.c, 0.7 * k); glow(ctx, hx, hy, 14, WHITE, 0.8 * k);
      for (let i = 0; i < 3; i++) { const a = T * 4 + i * TAU / 3; glow(ctx, hx + Math.cos(a) * 24, hy + Math.sin(a) * 12, 6, L.c2, 0.9 * k); }
      const sy = p.y - h - 22 + Math.sin(T * 3) * 3;
      glow(ctx, p.x, sy, 22, L.c, 0.6 * k); ctx.fillStyle = rgba(L.c2, 0.95 * k); starPath(ctx, p.x, sy, 11, 0.45, 6, T * 1.5); ctx.fill();
      ctx.restore();
    } });
}

// ================================================================================================== ult: Triple Bomb Barrage
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let tgt = null, best = Infinity;
  for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < best) { best = d; tgt = f; } }
  const run = { tgt, thrown: 0, landed: 0, hits: 0, onTgt: 0 };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  p.facing = tgt.x >= p.x ? 1 : -1; p.casting = Math.max(p.casting || 0, b.bombs * b.gap + 0.2);
  floatLabel(world, p, 'TRIPLE BOMB BARRAGE', L.c2); shout(p, 'barrage', 1, 1.6, true);
  const glowBomb = (ctx, x, y, r, t) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3, L.c, 0.7); ctx.restore(); drawBomb(ctx, x, y, r, t); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + r * 0.6, y - r * 1.4, 12, L.c2, 0.9); ctx.restore(); };
  for (let i = 0; i < b.bombs; i++) {
    spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
      if (gone(p)) return;
      p.poseF = 3; p.poseT = Math.min(0.25, b.gap); run.thrown++;
      sfx(w, 'slash', p.x, { vol: 0.3, pitch: 1.2 + i * 0.1 });
      const tx = live(tgt) ? tgt.x : run.lx, ty = live(tgt) ? tgt.y : run.ly; run.lx = tx; run.ly = ty;
      lob(w, p, tx, ty, b.flight, (w2) => {
        run.landed++;
        const X = live(tgt) ? tgt.x : tx, Y = live(tgt) ? tgt.y : ty;
        for (const f of foesNearA(w2, p, X, Y, b.r)) { dealDamage(w2, f, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c, flash: 0.08, aoe: true }); run.hits++; if (f === tgt) run.onTgt++; impactFx(w2, f.x, f.y - (f.height || 80) * 0.5, L.c, 1.2); }
        w2.particles.burst('spark', X, Y - 30, 20, { colors: [WHITE, L.c2, L.c], speed: 2 }); w2.particles.burst('smoke', X, Y - 20, 6, { r: 30 });
        w2.fx.ring(X, Y, 10, b.r, L.c, 0.35, 7); w2.fx.light(X, Y - 30, 260, L.c, 0.6, 0.4); w2.shake(5 + i * 2, 0.2);
        sfx(w2, 'explosion', X, { pitch: 1.1 - i * 0.1, vol: 0.55 });
        spawnEffect(w2, { x: X, y: Y, life: 0.5, topLayer: true, top(e2, ctx) {   // the blast: a glowing flower of light
          const u = e2.t / 0.5, A = 1 - u;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
          glow(ctx, X, Y - 30, 40 + b.r * u, L.c, 0.8 * A); glow(ctx, X, Y - 30, 30, WHITE, 0.9 * A);
          ctx.fillStyle = rgba(L.c2, 0.85 * A); starPath(ctx, X, Y - 30, 24 + 40 * u, 0.4, 8, u * 2); ctx.fill();
          ctx.restore();
        } });
      }, 13, glowBomb);
    } });
  }
  return run;
}

export const ABILITIES_ZHUGEKE = {
  zhugeke_skill: { cast: skill },
  zhugeke_ult: { cast: ult },
};
