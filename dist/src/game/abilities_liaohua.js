// LIAO HUA (C101, class archer, code AC; MyTeam Warlords 2026-10-24). Art = Zhang Liang design c089_zhangliang #10 (user: "เตียวเหลียงแบบ 10
// ให้ใส่แทน เลียวฮัว c101"; install_lh_hero.py). User kit: "สกิลบัฟแล้วธนู ยิงไปติดพิษรุนแรง ระยะยิงเพิ่มขึ้น อัลติเป็นยิงธนูพิษใส่อย่างรุนแรง
// ล็อคเป้า เมื่อโดนศัตรูจะกระเด็นถอยหลังแล้วติด stun ด้วย".
//   liaohua_basic  Shu Arrow        one arrow (GoldArrow); while Venom Arrows is on: a poison arrow, range x (1 + range), heavy POISON
//   liaohua_skill  Venom Arrows     for `dur` s his basic arrows are poison arrows (p._lhVenomUntil)
//   liaohua_ult    Serpent Fang     a huge poison arrow LOCKED onto the foe nearest the aim point (SeekerArrow): dmg + a heavier
//                                   POISON, it is KNOCKED BACK hard and STUNNED, a toxic burst splashes around it
// POISON (export poison): t._lhPoison = {dps, t, src}; a stronger / longer application replaces it; every 0.5 s dps x 0.5 through
// dealDamage (isDot), green bubbles while it lasts.
// Looks (stats.skill.style, 3 to pick from):
//   skill  a  Viper Green   bright toxic green with yellow-green bubbles
//          b  Nightshade    violet-purple poison with dark mist
//          c  Scorpion Gold amber-gold venom with orange drips
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos, muzzleFx } from './abilities_fx.js';
import { GoldArrow, SeekerArrow } from './abilities_v10.js';
import { addEffect } from './effects.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const VENOM = {
  a: { main: '#6aff3a', core: '#f0ffd0', alt: '#d8ff6a', teal: '#2ad85a', dark: '#0a3a10' },
  b: { main: '#b04aff', core: '#f0d8ff', alt: '#ff6ad8', teal: '#7a2ad8', dark: '#2a0a3a' },
  c: { main: '#ffb020', core: '#fff8d0', alt: '#ff7a2a', teal: '#ffd84a', dark: '#4a2a04' },
};
const PLAIN = { main: '#d8b070', core: '#fff8e0', alt: '#ffe8b0', teal: '#c8a060' };
export const venomOn = (w, p) => p._lhVenomUntil > w.time;
const look = (p) => VENOM[S(p).skill.style] || VENOM.a;

/** Heavy POISON: the stronger / longer one wins; ticks every 0.5 s through dealDamage (isDot), green bubbles on the foe. */
export function poison(w, p, t, dps, dur) {
  if (!live(t)) return;
  addEffect(t, 'poison', p);   // ONE status system: POISON levels (game/effects.js)
  const F = look(p), cur = t._lhPoison;
  if (cur && cur.t > 0 && cur.dps * cur.t >= dps * dur) return;
  const fresh = !(cur && cur.t > 0);
  t._lhPoison = { dps, t: dur, src: p, acc: 0 };
  if (!fresh) return;
  spawnEffect(w, { x: t.x, y: t.y, life: 60, update(e, w2, dt) {
    const P = t._lhPoison;
    if (!live(t) || !P || P.t <= 0) { e.t = e.life; return; }
    e.x = t.x; e.y = t.y; P.t -= dt; P.acc += dt;
    while (P.acc >= 0.5) P.acc -= 0.5;  // the damage = the stacking POISON effect (game/effects.js)
    if (Math.random() < dt * 10) w2.particles.emit('spark', t.x + (Math.random() - 0.5) * 30, hy(t) + (Math.random() - 0.5) * 30, { n: 1, colors: [F.main, F.alt] });
  }, top(e, ctx) {
    if (!live(t)) return;
    const h = t.height || 80, k = Math.min(1, e.t * 5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, t.x, hy(t), h * 0.55, F.main, 0.28 * k);
    for (let i = 0; i < 5; i++) { const q = (e.t * 0.9 + i / 5) % 1; glow(ctx, t.x + Math.sin(i * 2.4 + e.t * 2) * h * 0.25, t.y - q * h * 1.1, 6 + 4 * (1 - q), i % 2 ? F.alt : F.main, Math.sin(q * Math.PI) * 0.9 * k); }
    ctx.restore();
  } });
}
function toxicBurst(w, x, y, F, n = 12) {
  w.particles.burst('spark', x, y, n, { colors: [F.core, F.main, F.alt], speed: 1.3 });
  w.fx.ring(x, y + 30, 10, 110, F.main, 0.35, 6);
}

export const ABILITIES_LIAOHUA = {
  liaohua_basic: { cast(world, p, aim) {
    const b = S(p).basic, sk = S(p).skill, on = venomOn(world, p), F = on ? look(p) : PLAIN;
    const range = b.range * (on ? 1 + sk.range : 1), m = handPos(p, aim.angle);
    const pr = new GoldArrow({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'phys', knockback: b.knockback, life: range / b.speed, radius: 10, glow: on ? 120 : 70, color: F.main,
      onHit(w, t, q) {
        impactFx(w, q.x, q.y - q.z, F.main, on ? 1 : 0.7);
        if (on) { poison(w, p, t, sk.poisonDps, sk.poisonDur); toxicBurst(w, q.x, q.y - q.z, F, 6); }
      } });
    pr.fxp = F; world.add(pr);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, on ? 1 : 0.6);
    sfx(world, 'arrow', p.x, { vol: 0.6, pitch: 0.92 + Math.random() * 0.1 });
    return pr;
  } },

  liaohua_skill: { cast(world, p) {
    const b = S(p).skill, style = b.style || 'a', F = look(p), h = p.height || 100;
    p._lhVenomUntil = world.time + b.dur;
    p.poseF = 2; p.poseT = 0.4;
    floatLabel(world, p, 'VENOM ARROWS', F.alt); shout(p, 'venom', 0.8, 1.5, true);
    world.fx.ring(p.x, p.y, 20, 200, F.main, 0.5, 10); toxicBurst(world, p.x, p.y - h * 0.5, F, 22);
    sfx(world, 'buff', p.x, { vol: 0.6, pitch: 0.7 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e, w, dt) {
      if (gone(p) || !venomOn(w, p)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (Math.random() < dt * 12) w.particles.emit('spark', p.x + (Math.random() - 0.5) * h * 0.6, p.y - Math.random() * h, { n: 1, colors: [F.main, F.alt] });
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      if (style === 'b') { ctx.fillStyle = rgba(F.dark, 0.45 * k); ctx.beginPath(); ctx.arc(0, 0, 90, 0, TAU); ctx.fill(); }   // dark nightshade mist
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 100, F.main, 0.6 * k);
      ctx.strokeStyle = rgba(F.alt, 0.85 * k); ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) { const a0 = t * 1.6 + i * TAU / 3; ctx.beginPath(); ctx.arc(0, 0, 52, a0, a0 + 1.4); ctx.stroke(); }   // a coiling snake ring
      ctx.restore();
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y - h * 0.5, h * 0.95, F.main, (0.42 + 0.12 * Math.sin(t * 7)) * k);
      for (let i = 0; i < 10; i++) {   // rising bubbles / drips
        const q = (t * 0.9 + i / 10) % 1, x = p.x + Math.sin(i * 2.1 + t * 2) * h * 0.4, y = style === 'c' ? p.y - h * 1.1 + q * h * 1.1 : p.y - q * h * 1.2;
        ctx.strokeStyle = rgba(i % 2 ? F.alt : F.main, Math.sin(q * Math.PI) * 0.95 * k); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 4 + 5 * (1 - q), 0, TAU); ctx.stroke();
      }
      const m = handPos(p, p.facing > 0 ? 0 : Math.PI); glow(ctx, m.x, m.y - m.z, 32, F.main, 0.8 * k);   // the bow hand drips venom
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, 220, { color: F.main, intensity: 0.45, glow: 0.3, flicker: 0.15 }); } });
  } },

  liaohua_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = look(p);
    const cand = world.enemies.filter((e) => live(e) && Math.hypot(e.x - p.x, e.y - p.y) <= b.reach);
    let tgt = null, bd = Infinity;
    for (const e of cand) { const d = Math.hypot(e.x - aim.x, e.y - aim.y); if (d < bd) { bd = d; tgt = e; } }
    const a = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) - 0.4 : aim.angle, m = handPos(p, a);
    const pr = new SeekerArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'phys', knockback: 0, life: b.life, radius: 18, glow: 190, color: F.main, tgt, turn: b.turn, turnUp: b.turnUp,
      hitOpts: { isUlt: true, flash: 0.15 },
      onHit(w, t, q) {
        const dx = t.x - p.x, dy = t.y - p.y, l = Math.hypot(dx, dy) || 1;
        if (t.applyKnockback) t.applyKnockback(dx / l, dy / l, b.knockback);
        applyStatus(t, { stun: b.stun, source: p });
        poison(w, p, t, b.poisonDps, b.poisonDur);
        toxicBurst(w, q.x, q.y - q.z, F, 30); impactFx(w, q.x, q.y - q.z, F.core, 1.6);
        w.fx.light(t.x, t.y - 40, 340, F.main, 0.45, 1.2); w.hitstop(0.07); w.shake(10, 0.28);
        sfx(w, 'hit_heavy', q.x, { vol: 0.8, pitch: 0.7 }); sfx(w, 'explosion', q.x, { vol: 0.4, pitch: 1.5 });
        floatLabel(w, t, 'STUN', F.alt);
      } });
    pr.fxp = F; world.add(pr);
    p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
    floatLabel(world, p, 'SERPENT FANG', F.alt); shout(p, 'fang', 1, 1.6, true);
    muzzleFx(world, m.x, m.y - m.z, a, F.main, 1.6); toxicBurst(world, m.x, m.y - m.z, F, 14);
    sfx(world, 'arrow', p.x, { pitch: 0.55, vol: 1 });
    return pr;
  } },
};
