// V10 Celine (Acolyte, "Dawn Sister"; art = assets/src/acolytes_v1 design 12, installed by install_12.py): a gentle
// sister in a white wimple with a book and a golden round mace. Fills the roster gaps of a SINGLE-TARGET HEALING LINK
// (a beam that follows the most hurt ally) and a SANCTUARY that blocks projectiles and gives a SECOND CHANCE (nobody else
// stops enemy shots or saves a falling hero). Same contract as the other V10 kits, merged into ABILITIES in abilities.js;
// allies come from alliesOf, enemy projectiles from world.projectiles (team != hers), so Bot Battle / PvP v2 work.
//   celine_basic  Mace Blessing      a golden mace blow in front (hitArc arc / range, knockback).
//   celine_skill  Lightthread        a glowing thread of light links her to the MOST HURT ally within range (herself
//                                    when nobody else is hurt) for `dur` s: heals hpsPct x max HP per second (ticks
//                                    every `tick` s); it snaps when they are more than `breakR` apart.
//   celine_ult    Sanctuary of Wings a dome of light with two soft wings (r) on her spot for `dur` s: enemy projectiles
//                                    that enter it dissolve, heroes inside take `dr` less damage (combat.js) and the
//                                    first hero inside who would fall is SAVED once (back at `saveHeal` x max HP,
//                                    `invuln` s untouchable; combat.js sanctuarySave).
//   Trait Gentle Wings: her heals on allies below `below` of max HP are x(1 + bonus).
import { spawnEffect } from './entity.js';
import { hitArc, heal } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';
import { TN } from './kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const hy = (t) => t.y - (t.height || 80) * 0.5;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Her heal with the Gentle Wings bonus on badly hurt allies. */
function gentleHeal(world, p, a, amt) {
  const tr = p.hero.trait;
  if (tr && tr.id === 'gentle_wings' && a.hp < a.maxHp * tr.below) amt *= 1 + tr.bonus;
  return heal(world, a, amt, p);
}
/** Most hurt ally (lowest HP fraction) within range of p; p herself when nobody else is below 98 %. */
export function linkTarget(world, p, range) {
  let best = null, bf = TN('celine', 'skill', 'hurtBelow');
  for (const a of alliesOf(world)) {
    if (a === p || gone(a) || a.kind !== 'player' || Math.hypot(a.x - p.x, a.y - p.y) > range) continue;
    const f = a.hp / Math.max(1, a.maxHp);
    if (f < bf) { bf = f; best = a; }
  }
  return best || p;
}
/** Wing shape (one side), drawn as layered feather arcs. */
function wing(ctx, x, y, s, side, k) {
  ctx.save(); ctx.translate(x, y); ctx.scale(side * s, s);
  for (let i = 0; i < 5; i++) {
    const len = 70 - i * 9, a0 = -0.9 + i * 0.32;
    ctx.fillStyle = rgba(i % 2 ? '#fff2c8' : '#ffffff', (0.4 - i * 0.045) * k);
    ctx.beginPath(); ctx.ellipse(Math.cos(a0) * len * 0.55, Math.sin(a0) * len * 0.55, len * 0.55, 9 - i, a0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

export const ABILITIES_CELINE = {
  celine_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const j = p._ceSide = p._ceSide ? 0 : 1;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, F.alt, '#ffffff', { flip: j === 1, dur: 0.18, width: 0.3, edge: F.dark, sparks: false });
    for (const t of hs) { impactFx(world, t.x, hy(t), F.main, 0.8); world.particles.burst('holy', t.x, hy(t), 2, { colors: ['#ffffff', F.main], r: 10 }); }
    if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
    sfx(world, 'hit_heavy', p.x, { pitch: 1.5 + Math.random() * 0.15, vol: hs.length ? 0.3 : 0.15 });
  } },

  celine_skill: { cast(world, p, aim) {
    const b = S(p).skill;
    const t = aim && aim.ally && !gone(aim.ally) && Math.hypot(aim.ally.x - p.x, aim.ally.y - p.y) <= b.range ? aim.ally : linkTarget(world, p, b.range);   // ally reticle (game/ally_target.js)
    p._ceLinks = (p._ceLinks || 0) + 1; p._ceLinkTo = t; p._ceLinkHeal = 0;
    if (p._ceLink && !p._ceLink.dead) p._ceLink.t = p._ceLink.life;
    floatLabel(world, t, 'LIGHTTHREAD', '#fff2b0');
    sfx(world, 'blessing', p.x, { vol: 0.4, pitch: 1.6 });
    shout(p, 'thread', 0.6, 1.3);
    p._ceLink = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { next: 0 }, update(e, w) {
      if (gone(p) || gone(t) || Math.hypot(t.x - p.x, t.y - p.y) > b.breakR) { e.t = e.life; return; }
      e.x = (p.x + t.x) / 2; e.y = (p.y + t.y) / 2;
      while (e.t >= e.data.next && e.data.next < b.dur - 1e-6) {
        e.data.next += b.tick;
        p._ceLinkHeal += gentleHeal(w, p, t, t.maxHp * b.hpsPct * b.tick * (t === p ? b.selfMul : 1));   // on herself: x selfMul (5 s cooldown)
        w.particles.burst('holy', t.x, t.y - (t.height || 100) * 0.55, 2, { colors: ['#ffffff', '#fff2b0'], r: 12 });
      }
    }, top(e, ctx) {
      if (gone(p) || gone(t)) return;
      const k = Math.min(1, e.t * 6) * Math.min(1, (e.life - e.t) * 4);
      const x0 = p.x, y0 = p.y - p.height * 0.62, x1 = t.x, y1 = t.y - (t.height || 100) * 0.55;
      if (t === p) { glow(ctx, x0, y0, 60, '#fff2b0', 0.45 * k); return; }
      const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 40 - 8 * Math.sin(e.t * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const [wd, col, al] of [[12, '#ffd27a', 0.18], [5, '#fff2b0', 0.55], [2, '#ffffff', 0.9]]) {
        ctx.strokeStyle = rgba(col, al * k); ctx.lineWidth = wd;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
      }
      for (let i = 0; i < 3; i++) {   // light beads travelling along the thread toward the ally
        const u = (e.t * 0.9 + i / 3) % 1, iu = 1 - u;
        const bx = iu * iu * x0 + 2 * iu * u * mx + u * u * x1, by = iu * iu * y0 + 2 * iu * u * my + u * u * y1;
        glow(ctx, bx, by, 14, '#fff2b0', 0.8 * k);
      }
      glow(ctx, x1, y1, 34, '#fff2b0', 0.4 * k);
      ctx.restore();
    }, lights(e, L) { if (!gone(t)) L.add(t.x, t.y - 30, 110, { color: '#fff2b0', intensity: 0.3, glow: 0.2 }); } });
  } },

  celine_ult: { cast(world, p) {
    const b = S(p).ult;
    const cx = p.x, cy = p.y, until = world.time + b.dur;
    const rec = { saved: null, heal: b.saveHeal, invuln: b.invuln, blocked: 0 };
    p._ceSanct = rec;
    world.fx.flashScreen('#fff6e8', 0.14, 0.25);
    world.fx.ring(cx, cy, 20, b.r, '#fff2c8', 0.45, 10);
    sfx(world, 'holy', cx, { vol: 0.6, pitch: 1.1 });
    shout(p, 'sanctuary', 0.9, 1.6, true);
    const team = p.team;
    spawnEffect(world, { x: cx, y: cy, life: b.dur, data: { feathers: [] }, update(e, w) {
      for (const a of alliesOf(w)) {
        if (gone(a)) continue;
        if (Math.hypot(a.x - cx, (a.y - cy) / SQ) <= b.r) { a._sanctUntil = Math.min(until, w.time + TN('celine', 'ult', 'linger')); a._sanctW = w; a._sanctDr = b.dmgCut; a._sanct = rec; }
      }
      for (const pr of w.projectiles) {
        if (pr.dead || pr.team === team || pr._ceSeen === rec) continue;
        if (Math.hypot(pr.x - cx, (pr.y - cy) / SQ) > b.r) continue;
        pr._ceSeen = rec; pr.dead = true; rec.blocked++;
        w.particles.burst('holy', pr.x, pr.y - (pr.z || 30), 6, { colors: ['#ffffff', '#fff2c8'], r: 10 });
        w.fx.ring(pr.x, pr.y, 4, 30, '#fff2c8', 0.25, 3);
      }
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3);
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, b.r * 0.2, 0, 0, b.r);
      g.addColorStop(0, rgba('#fff6e0', 0.2 * k)); g.addColorStop(0.85, rgba('#fff2c8', 0.16 * k)); g.addColorStop(1, rgba('#fff2c8', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#ffffff', 0.55 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba('#fff2c8', 0.35 * k); starPath(ctx, 0, 0, b.r * 0.3, 0.4, 8, e.t * 0.5); ctx.fill();
      ctx.restore();
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // the dome: a soft upper arc + two folded wings over it
      const dh = b.r * 0.75;
      ctx.strokeStyle = rgba('#fff2c8', 0.35 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy, b.r, dh, 0, Math.PI, TAU); ctx.stroke();
      const flap = Math.sin(e.t * 2) * 0.05;
      wing(ctx, cx - 18, cy - dh + 16, 1.2 + flap, -1, k);
      wing(ctx, cx + 18, cy - dh + 16, 1.2 + flap, 1, k);
      glow(ctx, cx, cy - dh + 10, 40, '#fff6e0', 0.45 * k);
      for (let i = 0; i < 4; i++) {   // drifting feathers inside
        const q = (e.t * 0.35 + i / 4) % 1, fx = cx + Math.sin(i * 2.3 + e.t) * b.r * 0.6;
        ctx.fillStyle = rgba('#ffffff', 0.5 * Math.sin(q * Math.PI) * k);
        ctx.beginPath(); ctx.ellipse(fx, cy - dh * (1 - q), 7, 2.5, Math.sin(e.t * 2 + i), 0, TAU); ctx.fill();
      }
      ctx.restore();
    }, lights(e, L) { L.add(cx, cy - 40, b.r * 1.6, { color: '#fff2c8', intensity: 0.4, glow: 0.25 }); } });
  } },
};
