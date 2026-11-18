// GAN NING (C022, class bomber, code BM; MyTeam Warlords 2026-10-25). Art = c022_ganning #2 (assets/src/c022_ganning/install_gn_hero.py).
// User kit: "มีสกิลวางระเบิดเพลิง ที่พื้น ถ้าโดนจะติด ไฟไหม้ระดับ 5 โดนหมู่ ศัตรูจะมองไม่เห็นระเบิด อัลติปาระเบิดไฟ 3-5 ลูกสุ่ม
//            ไปที่เป้าหมายที่พื้น ระเบิดเป็นไฟสวยงามเรืองแสง".
//   basic          bomber_basic (Bomb Toss), his own basic stats
//   ganning_skill  Hidden Fire Mine  a TRAP (user 2026-10-26: "ต้องเป็นวางกับดัก ที่พื้นเมื่อศัตรูเดินไปโดนถึงระเบิด"): he crouches and
//                                    buries a fire mine in the ground `place` px in front of him (toward the aim) - never thrown at a foe.
//                                    It arms after `arm` s; foes cannot see it (monsters do not avoid it; his team sees a small buried bomb
//                                    with a blinking fuse). The first foe that steps within `trig` sets it off: a fire blast of radius r -
//                                    dmg to every foe inside and BURN raised to level `burnLv` (5). Up to `max` mines at once (planting
//                                    one more removes the oldest, unexploded); a mine lasts `life` s, then fizzles out
//   ganning_ult    Bomb Storm        3-5 fire bombs (random count) lobbed one after another at random points around the aim (<= reach,
//                                    spread `spread`): each blast = dmg to every foe within r + BURN level `burnLv`
// Looks (stats.skill.style / stats.ult.style, 5 each = the fire colour + blast shape)
//   a  Classic Fire   orange-red flame burst, black smoke ring
//   b  Golden Blaze   gold-white flare with a sun-ray star
//   c  Blue Flame     blue-cyan hot fire with white sparks
//   d  Crimson Lotus  a red flame flower opening its petals
//   e  Phoenix Fire   orange fire with a rising flame-bird wing pair
import { spawnEffect } from './entity.js';
import { dealDamage } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNear, foesNearA, drawBomb } from './abilities_bomber_job.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** BURN up to level lv (refreshes the timer when already there). */
export function burnTo(t, src, lv) {
  while (effectLvl(t, 'burn') < lv) if (!addEffect(t, 'burn', src)) break;
  const f = t.effects && t.effects.burn; if (f && f.t > 0) f.t = Math.max(f.t, 5);   // at the level already: just refresh the time
  return effectLvl(t, 'burn');
}

// ---------------------------------------------------------------- the 5 fire looks: colours + the blast drawing (x, y = ground, R = radius, u = 0..1)
const FIRE = {
  a: { c: ['#ff5a1a', '#ffb03a', '#ffe08a'], smoke: true },
  b: { c: ['#ffb000', '#ffe45a', '#fffbe0'], rays: true },
  c: { c: ['#2a8aff', '#5ae8ff', '#e0fbff'], sparks: true },
  d: { c: ['#ff1a3a', '#ff6a5a', '#ffd0b0'], lotus: true },
  e: { c: ['#ff6a1a', '#ffc04a', '#fff0c0'], wings: true },
};
function blastDraw(ctx, L, x, y, R, u) {
  const [c0, c1, c2] = L.c, a = 1 - u, rr = R * (0.35 + 0.75 * Math.min(1, u * 2.4));
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, c1);
  ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); glow(ctx, 0, 0, rr * 1.2, c0, 0.4 * a); ctx.strokeStyle = rgba(c1, 0.9 * a); ctx.lineWidth = 6 * a + 1; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke(); ctx.restore();
  // the flame column
  const H = R * 1.3 * Math.min(1, u * 3) * (1 - u * 0.4);
  for (let i = 0; i < 7; i++) { const q = i / 6 - 0.5, fx = x + q * R * 0.9 * Math.min(1, u * 3), fh = H * (1 - Math.abs(q) * 1.1); glow(ctx, fx, y - fh * 0.5, R * 0.28, i % 2 ? c0 : c1, 0.42 * a); }
  glow(ctx, x, y - H * 0.45, R * 0.32, c2, 0.5 * a); glow(ctx, x, y - H * 0.45, R * 0.1, WHITE, 0.6 * a);
  if (L.rays) for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + u; ctx.strokeStyle = rgba(c2, 0.85 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + Math.cos(q) * R * 0.2, y - H * 0.45 + Math.sin(q) * R * 0.2); ctx.lineTo(x + Math.cos(q) * R * 1.1, y - H * 0.45 + Math.sin(q) * R * 1.1); ctx.stroke(); }
  if (L.lotus) for (let i = 0; i < 6; i++) { const q = -Math.PI / 2 + (i - 2.5) * 0.45, l = R * 0.9 * Math.min(1, u * 2.5); ctx.fillStyle = rgba(i % 2 ? c0 : c1, 0.8 * a); ctx.beginPath(); ctx.ellipse(x + Math.cos(q) * l * 0.5, y - 20 + Math.sin(q) * l * 0.5, l * 0.45, l * 0.16, q, 0, TAU); ctx.fill(); }
  if (L.wings) for (const sd of [-1, 1]) { ctx.fillStyle = rgba(c1, 0.75 * a); ctx.beginPath(); ctx.moveTo(x, y - H * 0.5); ctx.quadraticCurveTo(x + sd * R * 0.9, y - H * 1.1, x + sd * R * 1.2, y - H * 0.4); ctx.quadraticCurveTo(x + sd * R * 0.5, y - H * 0.55, x, y - H * 0.35); ctx.fill(); }
  ctx.restore();
  if (L.smoke && u > 0.3) { ctx.save(); ctx.translate(x, y - H * 0.6); ctx.strokeStyle = `rgba(40,30,30,${0.45 * a})`; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, R * 0.5 + u * R * 0.4, 0, TAU); ctx.stroke(); ctx.restore(); }
}
/** One fire blast at (x, y): dmg + BURN level burnLv to every foe within r, the drawing, sparks, sound. */
function fireBlast(w, p, x, y, r, dmg, burnLv, L, run, isUlt) {
  for (const f of foesNearA(w, p, x, y, r)) {
    dealDamage(w, f, dmg, { source: p, kind: 'fire', isSkill: !isUlt, isUlt: !!isUlt, knockback: 30, color: L.c[1], aoe: true });
    if (live(f) && burnTo(f, p, burnLv) >= burnLv) run.burned.add(f);
    run.hits++;
  }
  spawnEffect(w, { x, y, life: 0.75, topLayer: true, top(e, ctx) { blastDraw(ctx, L, x, y, r, e.t / 0.75); } });
  w.particles.burst(L.sparks ? 'spark' : 'ember', x, y - 30, 24, { colors: L.c, speed: 2, r: 26 });
  w.fx.light(x, y - 30, r * 3, L.c[0], 0.6, 0.55);
  impactFx(w, x, y - 20, L.c[0], 1.1); w.shake(5, 0.2);
  sfx(w, 'explosion', x, { vol: 0.45, pitch: 0.9 + rng.next() * 0.2 }); sfx(w, 'fire', x, { vol: 0.35 });
}

export const ABILITIES_GANNING = {
  ganning_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = FIRE[b.style] || FIRE.a;
    // planted on the ground just in front of him, toward the aim (a trap, not a throw)
    const a = aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : ((p.facing || 1) > 0 ? 0 : Math.PI);
    let ax = p.x + Math.cos(a) * b.place, ay = p.y + Math.sin(a) * b.place * 0.7;
    if (world.clampPoint) { const c = world.clampPoint(ax, ay); if (c) { ax = c.x; ay = c.y; } }
    if (Math.abs(Math.cos(a)) > 0.15) p.facing = Math.cos(a) > 0 ? 1 : -1;
    p.poseF = 0; p.poseT = 0.3; p.casting = Math.max(p.casting || 0, 0.25);
    floatLabel(world, p, 'FIRE MINE', L.c[1]); shout(p, 'mine', 0.6, 1.4);
    const mines = p._gnMines || (p._gnMines = []);
    while (mines.filter((m) => !m.gone).length >= b.max) { const old = mines.find((m) => !m.gone); old.gone = true; world.particles.burst('smoke', old.run.x, old.run.y - 6, 5, { r: 12 }); }   // the oldest is dug up (no blast)
    const run = { armed: false, fired: false, hits: 0, burned: new Set(), x: ax, y: ay };
    const mine = { gone: false, boom: false, run };
    mines.push(mine);
    world.particles.burst('dust', ax, ay, 8, { r: 16 }); sfx(world, 'slash', ax, { vol: 0.25, pitch: 0.6 });
    spawnEffect(world, { x: ax, y: ay, life: b.life + b.arm + 0.4, data: run, update(e, w) {
      if (mine.gone && !run.fired) { e.t = e.life; return; }
      if (!run.armed) { if (e.t >= b.arm) { run.armed = true; sfx(w, 'blessing', ax, { vol: 0.15, pitch: 2.2 }); } else return; }
      if (run.fired) return;
      const hit = mine.boom || e.t > b.life + b.arm ? null : foesNear(w, p, ax, ay, b.trig)[0];
      if (mine.boom || hit) {
        run.fired = true; mine.gone = true;
        fireBlast(w, p, ax, ay, b.r, b.dmg, b.burnLv, L, run, false);
        e.t = Math.max(e.t, e.life - 0.01);
      } else if (e.t > b.life + b.arm) { mine.gone = true; w.particles.burst('smoke', ax, ay - 6, 5, { r: 12 }); }
    }, ground(e, ctx, w) {
      if (run.fired || mine.gone) return;
      // the buried trap: a dirt mound, the top of a bomb peeking out, a pressure plate and a blinking fuse ember (faint until armed)
      const T = (w && w.time) || e.t, k = run.armed ? 1 : 0.45 + 0.4 * Math.min(1, e.t / b.arm), bl = 0.35 + 0.45 * Math.max(0, Math.sin(T * (run.armed ? 5 : 12)));
      ctx.save();
      ctx.fillStyle = rgba('#3a2a1e', 0.55 * k); ctx.beginPath(); ctx.ellipse(ax, ay, 22, 9, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#1a1414', 0.9 * k); ctx.beginPath(); ctx.ellipse(ax, ay - 3, 12, 8, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = rgba('#8a6a3a', 0.8 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(ax, ay, 18, 7, 0, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, ax + 5, ay - 10, 9, L.c[0], bl * k); glow(ctx, ax, ay - 2, 26, L.c[0], 0.18 * k);
      ctx.restore();
    } });
    return run;
  } },

  ganning_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = FIRE[b.style] || FIRE.a;
    let ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * b.reach * 0.7, ay = aim && aim.y != null ? aim.y : p.y;
    { const d = Math.hypot(ax - p.x, ay - p.y); if (d > b.reach) { ax = p.x + (ax - p.x) * b.reach / d; ay = p.y + (ay - p.y) * b.reach / d; } }
    const near = foesNear(world, p, ax, ay, b.spread * 1.3);
    if (near.length) { ax = near.reduce((s, o) => s + o.x, 0) / near.length; ay = near.reduce((s, o) => s + o.y, 0) / near.length; }
    if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.5); p.poseF = 3; p.poseT = 0.5;
    floatLabel(world, p, 'BOMB STORM', L.c[1]); shout(p, 'storm', 1, 1.8, true);
    const n = b.min + Math.floor(rng.next() * (b.max - b.min + 1));
    const run = { bombs: n, landed: 0, hits: 0, burned: new Set() };
    const fireBomb = (ctx, x, y, r, t) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3, L.c[0], 0.7); ctx.restore(); drawBomb(ctx, x, y, r, t); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + r * 0.6, y - r * 1.4, 12, L.c[2], 0.9); ctx.restore(); };
    for (let i = 0; i < n; i++) {
      const q = rng.next() * TAU, d = Math.sqrt(rng.next()) * b.spread, tx = ax + Math.cos(q) * d, ty = ay + Math.sin(q) * d * 0.7;
      spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
        sfx(w, 'slash', p.x, { vol: 0.3, pitch: 1.2 });
        lob(w, p, tx, ty, b.flight, (w2) => { run.landed++; fireBlast(w2, p, tx, ty, b.r, b.dmg, b.burnLv, L, run, true); }, 13, fireBomb);
      } });
    }
    return run;
  } },
};
