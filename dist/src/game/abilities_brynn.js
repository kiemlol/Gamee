// V10 Brynn (Swordman, "Feather Squire"; art = assets/src/swordsmen_v1 design 09E, installed by install_9e.py).
// Same contract as abilities_v10.js ({ cast(world, player, aim) } on the strike frame), merged into ABILITIES in
// abilities.js. Numbers live in HEROES.brynn.stats (data/heroes.js); damage goes through combat.js (ATK / level / gear /
// skStats upgrades). Written from the party's point of view (hitArc / hitCircle through targetsFor, world.players for
// allies), so Bot Battle's runAs makes it work for red-team heroes too.
//   brynn_basic  Sword Combo     two quick slashes (hitArc arc / range): the first at once, the second `gap` s later
//                                in the other direction (an effect, so CAST.slot stays 'basic' -> crit badge). Every
//                                trait.every-th SWING (counted on her, p._brSwing) is a HEAVY CUT: dmg x trait.heavyMul +
//                                stun trait.stun s (applyStatus: ccResist shortens it) + a brass flash.
//   brynn_skill  Lunge Bash      dash `dist` px in `dur` s (p.bashing: strike pose, brief invuln) leaving a feather-white
//                                streak; every foe touched (hitCircle hitR, each once) takes dmg, is stunned `stun` s and
//                                knocked back along the lunge.
//   brynn_ult    Rallying Whirl  she spins in place: `whirls` sword whirls (hitCircle r, dmg each, `gap` s apart), then a
//                                ground shockwave ring (hitCircle ringR, ringDmg, big knockback). On the ring every ally
//                                hero within buffR (herself included) gets buffs.dmg = buff (+ATK) for buffDur s.
//   Trait Squire's Resolve: heavy cut above + combat.js (taken damage x trait.takenMul while below trait.below max HP).
import { spawnEffect } from './entity.js';
import { hitArc, hitCircle, applyStatus } from './combat.js';
import { rng, easeOutCubic } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const hy = (t) => t.y - (t.height || 80) * 0.5;
const friends = (world) => (world.allies && world.allies.length ? world.players.concat(world.allies) : world.players);

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function stun(world, t, dur) {
  if (gone(t) || t.invulnerable || !(dur > 0)) return;
  applyStatus(t, { stun: dur });
  if (t.status && t.status.stun > 0 && typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(world);
}

// ================================================================== fx (palette: cream / brown / brass / white feather)
/** One small drifting white feather (quill + vane), drawn at (x, y) rotated by rot. */
function feather(ctx, x, y, s, rot, a, F) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a;
  ctx.fillStyle = F.core;
  ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(-s * 0.2, -s * 0.42, s, -s * 0.05); ctx.quadraticCurveTo(-s * 0.2, s * 0.36, -s, 0); ctx.fill();
  ctx.strokeStyle = F.dark; ctx.lineWidth = Math.max(1, s * 0.08);
  ctx.beginPath(); ctx.moveTo(-s * 1.2, 0); ctx.lineTo(s * 0.9, -s * 0.03); ctx.stroke();
  ctx.restore();
}
/** A few feathers puffing out at (x, y) and drifting down (short-lived, small). */
function featherPuff(world, x, y, n, F, spread = 60) {
  const fs = [];
  for (let i = 0; i < n; i++) fs.push({ x: (rng.next() - 0.5) * spread * 0.4, y: (rng.next() - 0.5) * spread * 0.3, vx: (rng.next() - 0.5) * spread * 2.2, vy: -40 - rng.next() * 70, r: rng.next() * TAU, vr: (rng.next() - 0.5) * 6, s: 6 + rng.next() * 4 });
  const life = 0.9;
  return spawnEffect(world, { x, y: y + 120, life, topLayer: true, update(e, w, dt) {
    for (const f of fs) { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - dt * 2.5; f.vy = Math.min(60, f.vy + 140 * dt); f.r += f.vr * dt; }
  }, render(e, ctx) {
    const a = 1 - e.t / life;
    for (const f of fs) feather(ctx, x + f.x + Math.sin(e.t * 6 + f.r) * 4, y + f.y, f.s, f.r, a, F);
  } });
}
/** Feather-white lunge streak that follows her while dashing, then fades. */
function lungeStreak(world, p, x0, y0, dur, F) {
  const linger = 0.35, life = dur + linger;
  return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { x1: p.x, y1: p.y }, update(e) {
    if (e.t <= dur && !gone(p)) { e.data.x1 = p.x; e.data.y1 = p.y; }
  }, render(e, ctx) {
    const d = e.data, fade = e.t <= dur ? 1 : 1 - (e.t - dur) / linger, h = p.height || 110;
    const ya = y0 - h * 0.42, yb = d.y1 - h * 0.42;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const [w, col, al] of [[46, F.main, 0.16], [24, F.alt, 0.32], [10, F.core, 0.85]]) {
      ctx.strokeStyle = rgba(col, al * fade); ctx.lineWidth = w * (0.5 + 0.5 * fade);
      ctx.beginPath(); ctx.moveTo(x0, ya); ctx.lineTo(d.x1, yb); ctx.stroke();
    }
    glow(ctx, d.x1, yb, 40, F.core, 0.45 * fade);
    ctx.restore();
  } });
}
/** A full circular sword whirl around her (radius r), cream body, brass edge. */
function whirlFx(world, p, r, F, flip) {
  const life = 0.26;
  return spawnEffect(world, { x: p.x, y: p.y + 2, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, sweep = easeOutCubic(Math.min(1, k / 0.6)), fade = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5;
    const cx = p.x, cy = chestY(p) + 20, a0 = (flip ? -1 : 1) * k * 2.2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const [w, col, al] of [[22, F.main, 0.28], [10, F.alt, 0.55], [4, F.core, 0.9]]) {
      ctx.strokeStyle = rgba(col, al * fade); ctx.lineWidth = w;
      ctx.beginPath(); ctx.ellipse(cx, cy, r * (0.75 + 0.25 * sweep), r * 0.5 * (0.75 + 0.25 * sweep), 0, a0, a0 + TAU * 0.85 * sweep, !!flip); ctx.stroke();
    }
    ctx.restore();
  } });
}

// ================================================================== abilities
export const ABILITIES_BRYNN = {
  brynn_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, T = p.hero.trait || {}, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const swing = (w, i) => {
      if (gone(p)) return;
      const n = p._brSwing = (p._brSwing || 0) + 1, heavy = T.every > 0 && n % T.every === 0;
      const dmg = b.dmg * (heavy ? T.heavyMul || 1.6 : 1);
      const hs = hitArc(w, p, p.x, p.y, a, arc, range, dmg, { knockback: heavy ? b.knockback * TN('brynn', 'basic', 'heavyKbMul') : b.knockback, kind: 'phys', color: heavy ? F.alt : F.main, heavy });
      slashFx(w, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, heavy ? F.alt : F.main, F.core,
        { flip: i === 1, dur: heavy ? 0.22 : 0.15, width: heavy ? 0.34 : 0.24, edge: F.dark, sparks: false });
      if (heavy) {
        for (const t of hs) { stun(w, t, T.stun || 0.4); impactFx(w, t.x, hy(t), F.alt, 1.2); }
        if (hs.length) { floatLabel(w, hs[0], 'HEAVY CUT', F.alt); featherPuff(w, hs[0].x, hy(hs[0]), 3, F, 50); }
        w.shake(4, 0.12);
        sfx(w, 'hit_heavy', p.x, { pitch: 1.2, vol: 0.4 });
      } else for (const t of hs) impactFx(w, t.x, hy(t), F.main, 0.7);
      if (hs.length) w.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
      sfx(w, 'slash', p.x, { pitch: (i ? 1.12 : 1.0) + Math.random() * 0.1, vol: 0.5 });
    };
    swing(world, 0);
    spawnEffect(world, { x: p.x, y: p.y, life: b.gap, end(e, w) {
      p.poseF = 3; p.poseT = 0.1;
      swing(w, 1);
    } });
  } },
  brynn_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a), sp = b.dist / b.dur;
    const hit = new Set();
    p.casting = b.dur + TN('brynn', 'skill', 'castPad'); p.invuln = Math.max(p.invuln, b.dur + TN('brynn', 'skill', 'invulnPad')); p.bashing = b.dur;
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    p.aimAngle = a;
    p.poseF = 3; p.poseT = b.dur + 0.2;
    world.particles.burst('dust', p.x, p.y, 8, { r: 16 });
    world.camera.kick(ca, sa, 5);
    sfx(world, 'dash', p.x, { pitch: 1.1 }); sfx(world, 'slash', p.x, { pitch: 0.9, vol: 0.6 });
    shout(p, 'lunge', 0.4);
    lungeStreak(world, p, p.x, p.y, b.dur, F);
    featherPuff(world, p.x, chestY(p), 3, F, 50);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { after: 0 }, update(e, w, dt) {
      if (gone(p)) { e.t = e.life; return; }
      p.x += ca * sp * dt; p.y += sa * sp * dt; w.clampToArena(p);
      const hs = hitCircle(w, p, p.x + ca * TN('brynn', 'skill', 'hitFwdX'), p.y + sa * TN('brynn', 'skill', 'hitFwdY'), b.hitR, b.dmg, { exclude: hit, kx: ca, ky: sa, knockback: b.knockback, isSkill: true, kind: 'phys', color: F.main, flash: 0.06 });
      for (const t of hs) {
        stun(w, t, b.stun);
        impactFx(w, t.x, hy(t), F.core, 1.1);
        w.particles.burst('spark', t.x, hy(t), 6, { colors: ['#ffffff', F.main, F.alt] });
        if (t.status && t.status.stun > 0) floatLabel(w, t, 'STUN', F.main);
      }
      if (hs.length) { w.hitstop(0.03); w.shake(4 + Math.min(4, hs.length), 0.14); sfx(w, 'hit_heavy', p.x, { pitch: 1.1, vol: 0.45 }); }
      e.data.after -= dt;
      if (e.data.after <= 0) { e.data.after = 0.07; w.fx.afterimage(`${p.hero.sprite}_3`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: '#fff3dc', dur: 0.2, alpha: 0.22 }); }
    }, end() { p.bashing = 0; } });
  } },
  brynn_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    const total = b.whirls * b.gap + TN('brynn', 'ult', 'ringDelay');
    p.casting = Math.max(p.casting || 0, total + TN('brynn', 'ult', 'castPad'));
    p.vx = 0; p.vy = 0;
    shout(p, 'rally', 1, 1.8, true);
    world.fx.light(p.x, p.y - 50, b.r * 2.4, F.main, total + 0.3, 0.8);
    sfx(world, 'slash', p.x, { pitch: 0.8, vol: 0.7 });
    spawnEffect(world, { x: p.x, y: p.y, life: total, data: { n: 0, tick: 0 }, update(e, w, dt) {
      const d = e.data;
      if (gone(p)) { e.t = e.life; return; }
      d.tick -= dt;
      if (d.tick <= 0 && d.n < b.whirls) {
        d.tick += b.gap;
        const i = d.n++;
        p.facing = i % 2 ? -1 : 1; p.poseF = 3; p.poseT = b.gap;
        const hs = hitCircle(w, p, p.x, p.y, b.r, b.dmg, { knockback: TN('brynn', 'ult', 'whirlKb'), kind: 'phys', isUlt: true, color: F.main, flash: 0.04 });
        whirlFx(w, p, b.r, F, i % 2 === 1);
        for (const t of hs) impactFx(w, t.x, hy(t), F.alt, 0.8);
        if (hs.length) w.hitstop(0.015);
        if (rng.chance(0.6)) featherPuff(w, p.x, chestY(p), 2, F, 80);
        sfx(w, 'slash', p.x, { pitch: 1.0 + i * 0.1, vol: 0.55 });
      }
    }, end(e, w) {
      if (gone(p)) return;
      // ground shockwave ring + rally
      const hs = hitCircle(w, p, p.x, p.y, b.ringR, b.ringDmg, { knockback: b.knockback, kind: 'phys', isUlt: true, heavy: true, color: F.core });
      w.fx.ring(p.x, p.y, 20, b.ringR, F.alt, 0.45, 12);
      w.fx.ring(p.x, p.y, 10, b.ringR * 0.8, F.core, 0.35, 6);
      w.fx.ring(p.x, p.y, 30, b.buffR, F.main, 0.6, 3);
      w.fx.light(p.x, p.y - 40, b.ringR * 2.2, F.alt, 0.45, 1);
      w.particles.burst('dust', p.x, p.y, 14, { r: 50 });
      featherPuff(w, p.x, chestY(p), 6, F, 120);
      for (const t of hs) impactFx(w, t.x, hy(t), F.core, 1.3);
      w.shake(7 + Math.min(4, hs.length), 0.22);
      sfx(w, 'hit_heavy', p.x, { pitch: 0.8, vol: 0.6 }); sfx(w, 'holy', p.x, { pitch: 1.3, vol: 0.4 });
      for (const al of friends(w)) {
        if (gone(al) || !al.buffs || !al.buffs.dmg || Math.hypot(al.x - p.x, al.y - p.y) > b.buffR) continue;
        const bf = al.buffs.dmg;
        bf.v = Math.max(bf.t > 0 ? bf.v : 0, b.buff); bf.t = Math.max(bf.t, b.buffDur);
        floatLabel(w, al, 'ATK UP', F.alt);
        w.fx.ring(al.x, al.y, 8, 60, F.alt, 0.4, 4);
      }
    } });
  } },
};
