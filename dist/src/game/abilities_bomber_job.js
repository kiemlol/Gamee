// MAIN JOB BOMBER (class bomber, code BM; MyTeam Warlords 2026-10-23). Art = round-1 picks: #1 Firecracker Kid = base
// look, #6 Spark Peony = look 'f' (assets/src/bomber/install_bomber_job.py; the look is chosen per profile).
// User kit: trait = a bomb that hits blows up on its neighbours too; skill = a land mine that blows up when a foe steps
// on it; ult = a volley of bombs that leave glowing burning ground.
//   bomber_basic  Bomb Toss    lobs a bomb (arc) at the foe nearest the aim line within range (else to max range);
//                              on landing: full damage to the foe hit + trait.splash x damage to every foe within splashR.
//   bomber_skill  Land Mine    drops a mine at the feet (max `max`, the oldest goes): arms after `arm` s, a foe within
//                              `trigger` px sets it off: dmg to every foe within `r`. Lasts `life` s.
//   bomber_ult    Fire Rain    `count` bombs rain around the aim point (foe cluster in `reach`), `gap` s apart: each
//                              deals dmg within `r` and leaves a burning patch (`burnR`, `burnDur` s, `burnDps` per tick).
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos } from './abilities_fx.js';

const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const TAU = Math.PI * 2;
const dist = (a, x, y) => Math.hypot(a.x - x, (a.y - y) * 1.25);

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Foes within r of (x, y) (slightly flattened circle, like the floor). */
export function foesNear(world, p, x, y, r) { return targetsFor(world, p.team || 'player').filter((o) => live(o) && dist(o, x, y) <= r); }
/** AREA version of foesNear (for blasts / zones that DAMAGE everyone inside): also vanish-hidden heroes - pair with dealDamage { aoe: true }. */
export function foesNearA(world, p, x, y, r) { return targetsFor(world, p.team || 'player').filter((o) => liveA(o) && dist(o, x, y) <= r); }

/** Cartoon bomb: black ball, highlight, fuse with a spark. */
export function drawBomb(ctx, x, y, r, t) {
  ctx.save();
  ctx.fillStyle = '#1e1a22'; ctx.strokeStyle = '#0a0608'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c8a060'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + r * 0.5, y - r * 0.7); ctx.quadraticCurveTo(x + r, y - r * 1.5, x + r * 0.6, y - r * 1.7); ctx.stroke();
  glow(ctx, x + r * 0.6, y - r * 1.7, 10 + Math.sin(t * 40) * 3, '#ffd060', 0.9);
  ctx.restore();
}
/** Explosion at (x, y): damage foes within r (main target first at full dmg), FX + sound. -> hits */
export function explode(world, p, x, y, r, dmg, o = {}) {
  let hits = 0;
  for (const f of foesNearA(world, p, x, y, r)) {   // AREA blast: also hits + reveals vanish-hidden heroes
    const d = f === o.main ? dmg : dmg * (o.splash != null ? o.splash : 1);
    dealDamage(world, f, d, { source: p, kind: 'phys', isUlt: !!o.ult, knockback: o.knockback || 26, color: '#ffb040', aoe: true });
    hits++;
  }
  world.fx.ring(x, y, 10, r, '#ffb040', 0.3, 6);
  world.fx.light(x, y - 20, r * 2, '#ff9030', 0.5, 0.35);
  world.particles.burst('spark', x, y - 16, 16, { colors: ['#ffd060', '#ff8030', '#ffffff'], speed: 1.4 });
  impactFx(world, x, y - 18, '#ffb040', 1 + r / 160);
  sfx(world, 'explosion', x, { vol: 0.32, pitch: 1.1 + Math.random() * 0.15 });
  world.shake(o.ult ? 4 : 2, 0.12);
  return hits;
}
/** A lobbed bomb from the hand to (tx, ty), landing after `flight` s, then onLand(world). */
export function lob(world, p, tx, ty, flight, onLand, size = 9, draw = drawBomb) {   // draw: custom bomb look (Jiang Wei's rainbow bomb)
  const m = handPos(p, Math.atan2(ty - p.y, tx - p.x)), sx = m.x, sy = m.y - m.z, h = 70 + Math.hypot(tx - sx, ty - sy) * 0.18;
  return spawnEffect(world, { x: sx, y: sy, life: flight, topLayer: true, data: { x: sx, y: sy }, update(e) {
    const u = Math.min(1, e.t / flight); e.data.x = sx + (tx - sx) * u; e.data.y = sy + (ty - sy) * u - Math.sin(u * Math.PI) * h; e.x = e.data.x; e.y = ty;
  }, end(e, w) { onLand(w); }, top(e, ctx) { draw(ctx, e.data.x, e.data.y, size, e.t); } });
}

/** FREE THROW (user 2026-10-28: "การโจมตีด้วยการปาระเบิด ไม่ต้องล็อคเป้าที่ศัตรู ต้องเลือกปาได้เอง จะปาลงพื้นก็ได้"): a human-steered hero throws at
 *  the aim point (mouse / stick / auto-aim point), clamped to `range` - no lock-on. CPU heroes (bots) keep the lock-on below.
 *  -> {x, y} or null (bot: use the lock-on). */
export function freeThrowPoint(p, aim, range) {
  if (!p || p.isBot || !aim || aim.x == null || aim.y == null) return null;
  const dx = aim.x - p.x, dy = (aim.y - p.y) / 0.8, d = Math.hypot(dx, dy);   // y is squashed (ground plane), like the lock-on's max point
  const k = d > range ? range / d : 1;
  return { x: p.x + dx * k, y: p.y + dy * k * 0.8 };
}
/** The foe a bomb that lands at (x, y) hits square on (the nearest one inside r), for the full-damage main hit. */
export function foeAt(world, p, x, y, r) {
  let best = null, bd = r;
  for (const o of targetsFor(world, p.team || 'player')) { if (!live(o)) continue; const d = dist(o, x, y); if (d < bd) { bd = d; best = o; } }
  return best;
}

export const ABILITIES_BOMBER_JOB = {
  bomber_basic: { cast(world, p, aim) {
    const b0 = S(p).basic, T = p.hero.trait || {}, a = aim.angle || 0, b = p._zjRangeUntil > world.time ? Object.assign({}, b0, { range: b0.range * (p._zjRange || 1) }) : b0;   // C082 Zhu Jun's banner: x range
    // the foe nearest the aim line within range (35 deg cone), else the point at max range
    const fp = freeThrowPoint(p, aim, b.range);   // a player throws where he aims (the ground too); bots lock on
    let tgt = null, best = Infinity;
    if (!fp) for (const o of targetsFor(world, p.team || 'player')) {
      if (!live(o)) continue;
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy);
      if (d > b.range) continue;
      let da = Math.abs(Math.atan2(dy, dx) - a); if (da > Math.PI) da = TAU - da;
      if (da < 0.6 && da * 300 + d < best) { best = da * 300 + d; tgt = o; }
    }
    const tx = fp ? fp.x : tgt ? tgt.x : p.x + Math.cos(a) * b.range, ty = fp ? fp.y : tgt ? tgt.y : p.y + Math.sin(a) * b.range * 0.8;
    if (Math.abs(tx - p.x) > 4) p.facing = tx > p.x ? 1 : -1;
    lob(world, p, tx, ty, b.flight, (w) => {
      if (fp) tgt = foeAt(w, p, tx, ty, T.splashR || 90);   // free throw: whoever stands where it lands takes the main hit
      const main = tgt && live(tgt) && dist(tgt, tx, ty) < (T.splashR || 90) ? tgt : null;
      explode(w, p, tgt && live(tgt) ? tgt.x : tx, tgt && live(tgt) ? tgt.y : ty, T.splashR || 90, b.dmg, { main, splash: T.splash != null ? T.splash : 0.6, knockback: 18 });
    });
    sfx(world, 'slash', p.x, { vol: 0.3, pitch: 1.4 });
  } },

  bomber_skill: { cast(world, p) {
    const b = S(p).skill;
    const mines = (p._mines || []).filter((m) => !m.dead);
    while (mines.length >= b.max) { const old = mines.shift(); old.t = old.life; }
    const x = p.x + p.facing * 40, y = p.y + 6;
    floatLabel(world, p, 'LAND MINE', '#ffb040');
    sfx(world, 'pickup', p.x, { vol: 0.4, pitch: 0.7 });
    const mine = spawnEffect(world, { x, y, life: b.life, data: { armed: false, boom: false }, update(e, w) {
      if (e.data.boom) return;
      if (!e.data.armed && e.t >= b.arm) e.data.armed = true;
      if (e.data.armed && foesNear(w, p, x, y, b.trigger).length) { e.data.boom = true; explode(w, p, x, y, b.r, b.dmg, { knockback: 40 }); e.t = e.life; }
    }, ground(e, ctx) {
      if (e.data.boom) return;
      const blink = e.data.armed ? 0.5 + 0.5 * Math.sin(e.t * 8) : 0.2;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 20, 7, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3a3440'; ctx.strokeStyle = '#120c14'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - 3, 17, 9, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6a5a4a'; ctx.beginPath(); ctx.ellipse(x, y - 6, 10, 5, 0, 0, TAU); ctx.fill();
      glow(ctx, x, y - 8, 14, '#ff3a2a', 0.8 * blink);
      ctx.fillStyle = rgba('#ff3a2a', 0.6 + 0.4 * blink); ctx.beginPath(); ctx.arc(x, y - 8, 3, 0, TAU); ctx.fill();
      if (e.data.armed) { ctx.strokeStyle = rgba('#ff6040', 0.18 * blink); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, b.trigger, b.trigger * 0.8, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
    } });
    mines.push(mine); p._mines = mines;
    return mine;
  } },

  bomber_ult: { cast(world, p, aim) {
    const b = S(p).ult;
    // aim point (clamped to reach), pulled toward the biggest group of foes there
    let ax = aim && aim.x != null ? aim.x : p.x + Math.cos(aim.angle || 0) * b.reach * 0.7, ay = aim && aim.y != null ? aim.y : p.y + Math.sin(aim.angle || 0) * b.reach * 0.6;
    const d0 = Math.hypot(ax - p.x, ay - p.y); if (d0 > b.reach) { ax = p.x + (ax - p.x) * b.reach / d0; ay = p.y + (ay - p.y) * b.reach / d0; }
    const near = foesNear(world, p, ax, ay, b.spread * 1.6);
    if (near.length) { ax = near.reduce((s, o) => s + o.x, 0) / near.length; ay = near.reduce((s, o) => s + o.y, 0) / near.length; }
    if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
    p.casting = Math.max(p.casting || 0, b.count * b.gap + 0.2); p.poseF = 3; p.poseT = b.count * b.gap + 0.25;
    floatLabel(world, p, 'FIRE RAIN', '#ff8030'); shout(p, 'rain', 0.9, 1.5, true);
    const run = { thrown: 0, landed: 0, burns: 0 };
    p._bmUlt = run;
    for (let i = 0; i < b.count; i++) {
      const ang = (i / b.count) * TAU + Math.random() * 0.5, rr = i === 0 ? 0 : b.spread * (0.45 + Math.random() * 0.55);
      const tx = ax + Math.cos(ang) * rr, ty = ay + Math.sin(ang) * rr * 0.7;
      spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
        run.thrown++;
        lob(w, p, tx, ty, b.flight, (w2) => {
          run.landed++;
          explode(w2, p, tx, ty, b.r, b.dmg, { ult: true, knockback: 30 });
          // burning ground: glowing fire patch that hurts foes standing in it
          run.burns++;
          spawnEffect(w2, { x: tx, y: ty, life: b.burnDur, data: { tick: 0 }, update(e3, w3, dt) {
            e3.data.tick += dt || 1 / 60;
            if (e3.data.tick >= b.burnTick) { e3.data.tick = 0; for (const f of foesNearA(w3, p, tx, ty, b.burnR)) dealDamage(w3, f, b.burnDps, { source: p, kind: 'fire', isDot: true, proc: true, noFx: true, silent: true, color: '#ffa04a', isUlt: true, aoe: true }); }
            if (Math.random() < 0.25) w3.particles.burst('spark', tx + (Math.random() - 0.5) * b.burnR, ty + (Math.random() - 0.5) * b.burnR * 0.6, 1, { colors: ['#ffd060', '#ff8030'], speed: 0.5 });
          }, ground(e3, ctx) {
            const k = Math.min(1, e3.t * 4) * Math.min(1, (e3.life - e3.t) * 1.5), f = 1 + Math.sin(e3.t * 12 + tx) * 0.06;
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, b.burnR * f);
            g.addColorStop(0, rgba('#ffe080', 0.55 * k)); g.addColorStop(0.5, rgba('#ff7a20', 0.35 * k)); g.addColorStop(1, 'rgba(255,60,20,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(tx, ty, b.burnR * f, b.burnR * 0.6 * f, 0, 0, TAU); ctx.fill();
            for (let j = 0; j < 5; j++) {   // little flame tongues
              const fx = tx + Math.cos(j * 1.3 + tx) * b.burnR * 0.5, fy = ty + Math.sin(j * 1.7 + ty) * b.burnR * 0.25, fh = (18 + Math.sin(e3.t * 10 + j) * 6) * k;
              ctx.fillStyle = rgba(j % 2 ? '#ff8a2a' : '#ffd060', 0.6 * k);
              ctx.beginPath(); ctx.moveTo(fx - 7, fy); ctx.quadraticCurveTo(fx, fy - fh * 1.4, fx + 7, fy); ctx.closePath(); ctx.fill();
            }
            ctx.restore();
          }, lights(e3, L) { L.add(tx, ty - 10, b.burnR * 2.2, { color: '#ff8030', intensity: 0.5, glow: 0.3 }); } });
        }, 11);
        sfx(w, 'slash', p.x, { vol: 0.25, pitch: 1.2 + Math.random() * 0.3 });
      } });
    }
    return run;
  } },
};
