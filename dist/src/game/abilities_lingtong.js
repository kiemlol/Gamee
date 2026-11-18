// LING TONG (C028, class thief, code AS, twin daggers; MyTeam Warlords 2026-10-26). Art = c028_lingtong #9 (assets/src/c028_lingtong/install_lt_hero.py).
// User kit: "สกิล เมื่อกดใช้ จะโจมตีศัตรูแล้วมีโอกาสติดพิษ30% ติดไฟไหม้30% Critical+20 อัลติ หายตัวได้ ความเร็วในการโจมตี,พลังโจมตี+20%
//            ไม่โดนโจมตีกายภาพและเวท แต่ยังโดนเวทหมู่ บันทึกลงในกฏกายหายตัว".
//   basic          thief_basic (twin dagger slashes), his own basic stats
//   lingtong_skill Venom Flame Fangs  he dashes onto the foe nearest the aim (<= reach) with a double X-slash (dmg x2), and for `dur` s every
//                                     hit of his has `poison` (30%) to POISON, `burn` (30%) to BURN and +`crit` (20) Critical (combat.js _lt*)
//   lingtong_ult   Vanishing Blade    the stealth rule (memory feedback-stealth-rule, same flags as Wei Yan / Zhou Tai): for `dur` s targeted
//                                     physical + magic attacks miss him; ground AoE magic still hits and REVEALS him. The whole `dur`:
//                                     +`atk` (20%) PHYSICAL damage (_ltAtk) and +`aspd` (20%) attack speed
// Looks (stats.skill.style / stats.ult.style, 3 each)
//   skill  a  Venom & Flame  green poison + orange fire slash pair     b  Viper Fire   green-gold   c  Crimson Toxin   violet-red
//   ult    a  Shadow Smoke   violet smoke, red eyes                    b  Ink Ghost    black ink    c  Blood Mist      crimson mist
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, slashFx } from './abilities_fx.js';

const TAU = Math.PI * 2, WHITE = '#ffffff';
const SKL = { a: { c1: '#5aff5a', c2: '#ff8a2a' }, b: { c1: '#9aff3a', c2: '#ffd25a' }, c: { c1: '#b05aff', c2: '#ff3a4a' } };
const ULT = { a: { c: '#9a7aff', mote: '#b8a8ff' }, b: { c: '#3a3040', mote: '#2a2030', ink: true }, c: { c: '#ff3a4a', mote: '#ff7a7a' } };
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function buff(p, key, v, t) { const B = p.buffs && p.buffs[key]; if (!B) return; B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t); }
function reveal(world, p, quiet) {
  if (!p._wyHide) return;
  p._wyHide = false; p.vanishT = 0; p.untargetable = false;
  if (!quiet) { p._ltRevealed = (p._ltRevealed || 0) + 1; floatLabel(world, p, 'REVEALED!', '#ff8a6a'); world.particles.burst('smoke', p.x, p.y - 40, 8, { r: 30 }); }
}

export const ABILITIES_LINGTONG = {
  lingtong_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = SKL[b.style] || SKL.a;
    p._ltUntil = world.time + b.dur; p._ltPoison = b.poison; p._ltBurn = b.burn; p._ltCrit = b.crit;
    floatLabel(world, p, `VENOM FLAME FANGS  CRIT +${b.crit}`, L.c1); shout(p, 'fangs', 0.7, 1.4);
    let tgt = null, best = Infinity;
    for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < best) { best = d; tgt = f; } }
    const run = { hits: 0, tgt };
    if (tgt) {
      const sx = p.x, sy = p.y, ex = tgt.x - (tgt.x >= sx ? 1 : -1) * 60, ey = tgt.y;
      p.facing = tgt.x >= sx ? 1 : -1; p.poseF = 2; p.poseT = 0.2;
      spawnEffect(world, { x: sx, y: sy, life: 0.16, topLayer: true, update(e) { const u = Math.min(1, e.t / 0.16); p.x = sx + (ex - sx) * u; p.y = sy + (ey - sy) * u; },
        top(e, ctx) { const u = Math.min(1, e.t / 0.16); ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) { ctx.strokeStyle = rgba(i ? L.c2 : L.c1, 0.8); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(sx, sy - 40 + i * 14); ctx.lineTo(sx + (ex - sx) * u, sy - 40 + i * 14 + (ey - sy) * u); ctx.stroke(); } ctx.restore(); },
        end(e, w) {
          p.x = ex; p.y = ey; p.poseF = 3; p.poseT = 0.25;
          for (let k = 0; k < 2; k++) {
            if (!live(tgt)) break;
            dealDamage(w, tgt, b.dmg, { source: p, kind: 'phys', isSkill: true, color: k ? L.c2 : L.c1, flash: 0.08 }); run.hits++;
            slashFx(w, tgt.x, hy(tgt), (k ? -0.8 : 0.8) + (p.facing < 0 ? Math.PI : 0), 100, 1.4, k ? L.c2 : L.c1, WHITE, { dur: 0.2, width: 0.35, edge: k ? L.c2 : L.c1 });
          }
          impactFx(w, tgt.x, hy(tgt), L.c1, 1.2); w.particles.burst('spark', tgt.x, hy(tgt), 16, { colors: [L.c1, L.c2, WHITE], speed: 1.8 });
          sfx(w, 'slash', tgt.x, { pitch: 1.3, vol: 0.6 });
        } });
    }
    // the buff: one dagger dripping venom, the other burning (glows on him while it lasts)
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._ltUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; }, top(e, ctx, w) {
      if (p.vanishT > 0) return;
      const k = Math.min(1, e.t * 5, (p._ltUntil - w.time) * 3), f = p.facing || 1, T = (w && w.time) || e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x + f * 34, p.y - p.height * 0.35, 22, L.c2, 0.6 * k); glow(ctx, p.x - f * 24, p.y - p.height * 0.4, 20, L.c1, 0.6 * k);
      for (let i = 0; i < 3; i++) { const u = (T * 1.5 + i / 3) % 1; glow(ctx, p.x - f * 24, p.y - p.height * 0.4 + u * 30, 5, L.c1, 0.8 * k * (1 - u)); glow(ctx, p.x + f * 34, p.y - p.height * 0.35 - u * 30, 6, L.c2, 0.8 * k * (1 - u)); }
      ctx.restore();
    } });
    return run;
  } },

  lingtong_ult: { cast(world, p) {
    const b = S(p).ult, L = ULT[b.style] || ULT.a;
    p._ltAtk = b.atk; p._ltAtkUntil = world.time + b.dur; buff(p, 'aspd', b.aspd, b.dur);
    p._wyHide = true; p.vanishT = b.dur; p.untargetable = true; p._wyReveal = (w) => reveal(w, p);
    for (const e of world.enemies) if (e.target === p) { e.target = null; e.retarget = 0; }
    floatLabel(world, p, 'VANISHING BLADE', L.c === '#3a3040' ? '#b8a8ff' : L.c); shout(p, 'vanish', 0.9, 1.5, true);
    world.particles.burst('smoke', p.x, p.y - 30, 12, { r: 34 }); world.fx.ring(p.x, p.y, 10, 130, L.mote, 0.3, 6);
    sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.7 });
    const run = { revealed: false };
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: run, update(e, w, dt) {
      if (gone(p)) { reveal(w, p, true); e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (p._wyHide) { p.vanishT = Math.max(0.0001, b.dur - e.t); p.untargetable = true; } else run.revealed = true;
      e.after = (e.after || 0) - dt;
      if (p._wyHide && p.moving && !(e.after > 0)) { e.after = 0.1; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: L.mote, dur: 0.3, alpha: 0.14 }); }
    }, end(e, w) { reveal(w, p, true); }, top(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 3), cy = p.y - p.height * 0.5;
      ctx.save(); ctx.globalCompositeOperation = L.ink ? 'source-over' : 'lighter';
      if (p._wyHide) for (let i = 0; i < 7; i++) { const q = (e.t * 0.7 + i / 7) % 1, x = p.x + Math.sin(i * 2.3 + e.t * 2) * 24, y = cy + 34 - q * 80, a = Math.sin(q * Math.PI) * k;
        if (L.ink) { ctx.fillStyle = rgba(L.mote, 0.6 * a); ctx.beginPath(); ctx.ellipse(x, y, 9, 5, 0.6, 0, TAU); ctx.fill(); } else glow(ctx, x, y, 7, L.mote, 0.6 * a); }
      else { ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, cy, 46, L.mote, 0.16 * k); }
      if (p._wyHide) { ctx.globalCompositeOperation = 'lighter'; const f = p.facing || 1; glow(ctx, p.x + f * 10, p.y - p.height * 0.7, 8, '#ff3a3a', 0.9 * k); }   // glowing red eyes in the smoke
      ctx.restore();
    } });
  } },
};
