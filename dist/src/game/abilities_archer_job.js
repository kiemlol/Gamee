// MAIN JOB #5 ARCHER (class archer; art = assets/JOB/archer 7 deer-antler hood = base look, 11 headband huntress = look
// 'f', installed by assets/src/archers_v1/install_archer_job.py; the look is chosen per profile, game/looks.js).
//   archer_basic  Arrow Shot    one arrow (HeroProjectile style 'arrow'); while Eagle Eye is on it flies `rangeMul` x
//                               as far (life = range x rangeMul / speed).
//   archer_skill  Eagle Eye     for `dur` s: basic range x rangeMul and +atk ATK (buffs.dmg); a small focus aura
//                               (thin golden reticle rings). p._eagleUntil = the state.
//   archer_ult    Twin Prism    fires `count` (2) glowing arrows with rainbow trails at ONE target (the foe nearest the
//                               aim point within reach), `gap` s apart; each arrow deals dmg x 2 and shows the black &
//                               white DOUBLE! badge (fx.js style 'double', ONE badge PER ARROW like THIEF's double hits;
//                               a crit adds the small red CRIT! tag). Seeded rng only (PvP v2 safe).
//   Trait Hunter's Patience: +crit chance vs foes farther than `far` px.
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
const gone = (a) => !a || a.dead || a.downed || a.out;
const hsl = (h, s, l, a) => `hsla(${Math.round(h) % 360},${s}%,${l}%,${a})`;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Eagle Eye on right now? */
export const eagleOn = (p, world) => !!(p && p._eagleUntil > world.time);
/** Basic arrow range right now (x rangeMul under Eagle Eye). */
export function arrowRange(p, world) { const b = S(p).basic, s = S(p).skill; return b.range * (eagleOn(p, world) ? s.rangeMul : 1) * teamRangeMul(p, world); }
/** C082 Zhu Jun: Long Reach Banner - every ally's ranged basic reaches x _zjRange while it lasts (arrows, bullets, bombs, mage bolts). */
export const teamRangeMul = (p, world) => (p && world && p._zjRangeUntil > world.time ? p._zjRange || 1 : 1);

export const ABILITIES_ARCHER_JOB = {
  archer_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, R = arrowRange(p, world), on = eagleOn(p, world), tri = p._dyUntil > world.time;   // C111 Ding Yuan: Triple Violet Shot = 3 arrows
    const n = tri ? Math.max(p._dyArrows || 3, p.stats.projectiles || 1) : p.stats.projectiles || 1;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * (n - 1) * TN('archer', 'basic', 'fanDeg') * Math.PI / 180 : 0), m = handPos(p, a);
      world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, style: 'arrow', speed: b.speed, dmg: b.dmg,
        color: tri ? '#b07aff' : on ? '#ffe08a' : F.main, streak: tri ? '#e0c8ff' : on ? '#ffe08a' : F.alt, fletch: F.dark, glow: tri ? 70 : on ? 60 : 0, life: R / b.speed, radius: TN('archer', 'basic', 'arrowRadius'), kind: 'phys', knockback: TN('archer', 'basic', 'knockback'),
        onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, '#ffffff', 0.5); } }));
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.alt, 0.5);
    sfx(world, 'arrow', p.x, { vol: 0.5, pitch: 0.95 + Math.random() * 0.15 });
  } },

  archer_skill: { cast(world, p) {
    const b = S(p).skill;
    p._eagleUntil = world.time + b.dur;
    const B = p.buffs && p.buffs.dmg;
    if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.atk); B.t = Math.max(B.t, b.dur); }
    floatLabel(world, p, 'EAGLE EYE', '#ffe08a');
    world.fx.ring(p.x, p.y, 8, 90, '#ffe08a', 0.3, 5);
    sfx(world, 'blessing', p.x, { vol: 0.35, pitch: 1.6 });
    shout(p, 'eagle', 0.6, 1.3);
    if (p._eagle && !p._eagle.dead) p._eagle.t = p._eagle.life;
    p._eagle = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || p._eagle !== e) { e.t = e.life; return; } e.x = p.x; e.y = p.y; },
      top(e, ctx) {
        if (p._eagle !== e) return;
        // small focus aura: a thin golden reticle turning around his head
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3), h = p.height * (p.scaleK || 1), cx = p.x, cy = p.y - h * 0.62;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 2;
        ctx.strokeStyle = rgba('#ffe08a', 0.45 * k);
        ctx.beginPath(); ctx.arc(cx, cy, h * 0.42, e.t * 1.5, e.t * 1.5 + 1.2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, h * 0.42, e.t * 1.5 + Math.PI, e.t * 1.5 + Math.PI + 1.2); ctx.stroke();
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 - e.t; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * h * 0.36, cy + Math.sin(a) * h * 0.36); ctx.lineTo(cx + Math.cos(a) * h * 0.48, cy + Math.sin(a) * h * 0.48); ctx.stroke(); }
        glow(ctx, cx, cy, h * 0.18, '#ffe08a', 0.18 * k);
        ctx.restore();
      } });
  } },

  archer_ult: { cast(world, p, aim) {
    const b = S(p).ult;
    const ax = aim && aim.x != null ? aim.x : p.x + Math.cos(aim.angle || 0) * TN('archer', 'ult', 'aimDist'), ay = aim && aim.y != null ? aim.y : p.y + Math.sin(aim.angle || 0) * TN('archer', 'ult', 'aimDist');
    let tgt = null, bd = Infinity;
    for (const o of targetsFor(world, p.team || 'player')) {
      if (!live(o) || Math.hypot(o.x - p.x, o.y - p.y) > b.reach) continue;
      const d = (o.x - ax) ** 2 + (o.y - ay) ** 2; if (d < bd) { bd = d; tgt = o; }
    }
    p.casting = Math.max(p.casting || 0, b.gap * b.count + TN('archer', 'ult', 'castPad'));
    p.poseF = 3; p.poseT = b.gap * b.count + 0.2;
    shout(p, 'prism', 0.9, 1.5, true);
    const run = { target: tgt, fired: 0, hits: [], badges: [] };
    p._arUlt = run;
    if (!tgt) return run;
    if (Math.abs(tgt.x - p.x) > 4) p.facing = tgt.x > p.x ? 1 : -1;
    for (let i = 0; i < b.count; i++) {
      const delay = i * b.gap, hue0 = i * 160;
      spawnEffect(world, { x: p.x, y: p.y, life: delay + b.flight + 0.02, topLayer: true, data: { sx: 0, sy: 0, started: false, trail: [] }, update(e, w) {
        const d = e.data;
        if (e.t < delay) return;
        if (!d.started) {
          d.started = true; run.fired++;
          const m = handPos(p, Math.atan2(tgt.y - p.y, tgt.x - p.x)); d.sx = m.x; d.sy = m.y - m.z;
          muzzleFx(w, d.sx, d.sy, Math.atan2(tgt.y - p.y, tgt.x - p.x), '#ffffff', 0.9);
          sfx(w, 'arrow', p.x, { vol: 0.65, pitch: 1.3 + i * 0.1 });
        }
        const u = Math.min(1, (e.t - delay) / b.flight), tx = tgt.x, ty = hy(tgt);
        d.x = d.sx + (tx - d.sx) * u; d.y = d.sy + (ty - d.sy) * u - Math.sin(u * Math.PI) * 30;
        d.trail.push([d.x, d.y]); if (d.trail.length > 12) d.trail.shift();
      }, end(e, w) {
        if (!live(tgt)) return;
        let isCrit = false; const off = w.events.on('damage', (ev) => { if (ev.target === tgt && ev.source === p) isCrit = !!ev.crit; });
        const dealt = dealDamage(w, tgt, b.dmg * TN('archer', 'ult', 'dmgMul'), { source: p, kind: 'phys', isUlt: true, knockback: TN('archer', 'ult', 'knockback'), color: '#ffffff', noNumber: true }) || 0;
        if (typeof off === 'function') off();
        run.hits.push(dealt);
        let badge = null;
        if (w.fx.critBadge) badge = w.fx.critBadge(tgt.x, tgt.y - (tgt.height || 80) * 0.9, dealt, { style: 'double', target: tgt, tag: isCrit ? 'CRIT!' : null });
        run.badges.push(badge);
        impactFx(w, tgt.x, hy(tgt), '#ffffff', 1.1);
        w.particles.burst('spark', tgt.x, hy(tgt), 12, { colors: ['#ff8a8a', '#ffe08a', '#9af09a', '#8ad0ff', '#d0a0ff'], speed: 1.3 });
        w.fx.light(tgt.x, hy(tgt), 180, '#ffffff', 0.3, 0.5);
        w.shake(3, 0.1);
      }, top(e, ctx) {
        const d = e.data;
        if (!d.started || !d.trail.length) return;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        for (let j = 1; j < d.trail.length; j++) {   // rainbow-tinted trail
          const k = j / d.trail.length, [x0, y0] = d.trail[j - 1], [x1, y1] = d.trail[j];
          ctx.strokeStyle = hsl(hue0 + e.t * 600 + j * 25, 95, 65, 0.75 * k); ctx.lineWidth = 2 + 7 * k;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
        const [hx, hyy] = d.trail[d.trail.length - 1], [px, py] = d.trail[Math.max(0, d.trail.length - 2)], a = Math.atan2(hyy - py, hx - px);
        glow(ctx, hx, hyy, 34, hsl(hue0 + e.t * 600, 95, 70, 1), 0.8);
        glow(ctx, hx, hyy, 12, '#ffffff', 0.95);
        ctx.translate(hx, hyy); ctx.rotate(a);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -4); ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      } });
    }
    return run;
  } },
};
