// DENG MAO (C143, class archer, code AC; MyTeam Warlords 2026-10-24). Art = Yellow Turban bandit design yt_bandit_m #5.
// User kit: "สกิล ยิงธนูไฟ เมื่อกด การโจมตีปกติจะยิงแล้วเป็นธนูไฟ ยิงแล้วติดไฟไหม้รุนแรง เพิ่มระยะยิง 25% นาน 15 วินาที
// สกิลอัลติ โจมตีด้วยธนูไฟแบบล็อคเป้า".
//   dengmao_basic   Turban Arrow   one arrow (GoldArrow). While Fire Arrows is on: a FIRE arrow (look palette), range x
//                                  (1 + range), and every hit sets the foe ablaze (burn dps / dur)
//   dengmao_skill   Fire Arrows    for `dur` s his basic arrows become fire arrows (p._dmFireUntil); flame aura on him
//   dengmao_ult     Blazing Seeker a huge flaming arrow LOCKED onto the foe nearest the aim point (SeekerArrow, curves after it):
//                                  dmg + a strong burn + a fire burst around the target
// Looks (stats.skill.style / stats.ult.style, 3 each to pick from) = palettes + aura:
//   skill  a  Wildfire        orange-red flames, ember sparks       ult  a  Phoenix Arrow   gold-orange phoenix trail
//          b  Blue Inferno    blue-white hot flames                      b  Dragon Flame    crimson-black dragon fire
//          c  Ghost Fire      purple-green will-o'-wisp flames           c  Sun Comet       white-gold comet with a huge flare
import { spawnEffect } from './entity.js';
import { applyStatus } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos, muzzleFx } from './abilities_fx.js';
import { GoldArrow, SeekerArrow } from './abilities_v10.js';

const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !e.untargetable;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const FIRE = {
  a: { main: '#ff6a1a', core: '#fff0b0', alt: '#ffb030', teal: '#ff3a1a' },
  b: { main: '#3a8aff', core: '#ffffff', alt: '#9ad8ff', teal: '#5ad0ff' },
  c: { main: '#9a4aff', core: '#d8ffb0', alt: '#7affa0', teal: '#c080ff' },
};
const ULT = {
  a: { main: '#ffa020', core: '#ffffff', alt: '#ffe070', teal: '#ff5a1a' },
  b: { main: '#e01a2a', core: '#ffd0a0', alt: '#ff6a2a', teal: '#3a0a0a' },
  c: { main: '#fff0a0', core: '#ffffff', alt: '#ffd040', teal: '#ffb020' },
};
const PLAIN = { main: '#d8b070', core: '#fff8e0', alt: '#ffe8b0', teal: '#c8a060' };
export const fireOn = (world, p) => p._dmFireUntil > world.time;

function fireBurst(w, x, y, F, n = 10) {
  w.particles.burst('spark', x, y, n, { colors: [F.core, F.alt, F.main], speed: 1.4 });
  w.particles.burst('ember', x, y, Math.ceil(n / 2), { r: 18 });
}

export const ABILITIES_DENGMAO = {
  dengmao_basic: { cast(world, p, aim) {
    const b = S(p).basic, sk = S(p).skill, fire = fireOn(world, p), F = fire ? FIRE[sk.style] || FIRE.a : PLAIN;
    const range = b.range * (fire ? 1 + sk.range : 1), m = handPos(p, aim.angle);
    const pr = new GoldArrow({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'phys', knockback: b.knockback, life: range / b.speed, radius: 10, glow: fire ? 120 : 70, color: F.main,
      onHit(w, t, q) {
        impactFx(w, q.x, q.y - q.z, F.main, fire ? 1 : 0.7);
        if (fire) { applyStatus(t, { burn: { dps: sk.burnDps, dur: sk.burnDur }, source: p }); fireBurst(w, q.x, q.y - q.z, F, 8); }
      } });
    pr.fxp = F; world.add(pr);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, fire ? 1 : 0.6);
    sfx(world, 'arrow', p.x, { vol: 0.6, pitch: 0.9 + Math.random() * 0.1 });
    if (fire) sfx(world, 'fire', p.x, { vol: 0.25, pitch: 1.3 });
    return pr;
  } },

  dengmao_skill: { cast(world, p) {
    const b = S(p).skill, F = FIRE[b.style] || FIRE.a;
    p._dmFireUntil = world.time + b.dur;
    floatLabel(world, p, 'FIRE ARROWS', F.alt); shout(p, 'fire', 0.8, 1.5, true);
    world.fx.ring(p.x, p.y, 20, 180, F.main, 0.5, 10); fireBurst(world, p.x, p.y - 50, F, 24);
    sfx(world, 'fire', p.x, { vol: 0.6, pitch: 0.9 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e) { if (p.dead || p.out || !fireOn(world, p)) e.t = e.life; e.x = p.x; e.y = p.y;
      if (Math.random() < 0.4) world.particles.emit('ember', p.x + (Math.random() - 0.5) * 40, p.y - Math.random() * 90, { n: 1 }); },
      top(e, ctx) {
        const k = Math.min(1, e.t * 4) * Math.min(1, (p._dmFireUntil - world.time) * 2), h = p.height || 100;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, p.x, p.y - h * 0.5, h * 0.8, F.main, 0.4 * k);
        for (let i = 0; i < 8; i++) { const q = (e.t * 1.4 + i / 8) % 1, x = p.x + Math.sin(i * 2.1 + e.t * 3) * h * 0.35; glow(ctx, x, p.y - q * h * 1.1, 14 * (1 - q) + 5, q < 0.5 ? F.alt : F.main, Math.sin(q * Math.PI) * k); }
        const m = handPos(p, p.facing > 0 ? 0 : Math.PI); glow(ctx, m.x, m.y - m.z, 30, F.core, 0.8 * k);   // the bow hand burns
        ctx.restore();
      },
      lights(e, L) { L.add(p.x, p.y - 50, 220, { color: F.main, intensity: 0.45, glow: 0.3, flicker: 0.2 }); } });
  } },

  dengmao_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = ULT[b.style] || ULT.a;
    const cand = world.enemies.filter((e) => live(e) && Math.hypot(e.x - p.x, e.y - p.y) <= b.reach);
    let tgt = null, bd = Infinity;
    for (const e of cand) { const d = Math.hypot(e.x - aim.x, e.y - aim.y); if (d < bd) { bd = d; tgt = e; } }
    const a = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) - 0.5 : aim.angle, m = handPos(p, a);
    const pr = new SeekerArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'phys', knockback: 60, life: b.life, radius: 16, glow: 180, color: F.main, tgt, turn: b.turn, turnUp: b.turnUp,
      hitOpts: { isUlt: true, flash: 0.15 },
      onHit(w, t, q) {
        applyStatus(t, { burn: { dps: b.burnDps, dur: b.burnDur }, source: p });
        impactFx(w, q.x, q.y - q.z, F.core, 1.6);
        w.fx.ring(t.x, t.y, 10, 170, F.main, 0.45, 9); w.fx.light(t.x, t.y - 40, 360, F.main, 0.45, 1.2);
        fireBurst(w, q.x, q.y - q.z, F, 30); w.hitstop(0.06); w.shake(9, 0.25);
        sfx(w, 'explosion', q.x, { vol: 0.6, pitch: 1.2 }); sfx(w, 'fire', q.x, { vol: 0.5 });
      } });
    pr.fxp = F; world.add(pr);
    p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
    floatLabel(world, p, 'BLAZING SEEKER', F.alt); shout(p, 'seeker', 0.8, 1.5, true);
    muzzleFx(world, m.x, m.y - m.z, a, F.main, 1.6); fireBurst(world, m.x, m.y - m.z, F, 16);
    sfx(world, 'arrow', p.x, { pitch: 0.6, vol: 0.9 }); sfx(world, 'fire', p.x, { vol: 0.5, pitch: 0.8 });
    return pr;
  } },
};
