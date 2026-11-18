// LU MENG (C026, class bomber, code BM; MyTeam Warlords 2026-10-26). Art = c026_lumeng #8 (assets/src/c026_lumeng/install_lm_hero.py).
// User kit: "สกิล วางกับดักระเบิดน้ำแข็ง โดนแล้วติด100% แบบหมู่ อัลติ โยนระเบิดน้ำแข็งไปที่เป้าหมาย 3-5 ลูก มีโอกาสแช่แข็ง 50%
//            ทำสกิลสวยๆเรืองแสง ระเบิดน้ำแข็งกระจาย". The ice twin of Gan Ning's kit (abilities_ganning.js).
//   basic         bomber_basic (Bomb Toss), his own basic stats
//   lumeng_skill  Frost Mine Trap   a TRAP (user 2026-10-26: "สกิลให้เป็น การวาง กับดัก ไม่ใช่ปาใส่"): he buries an ice mine `place` px in front
//                                   of him (toward the aim), armed after `arm` s; foes cannot see it. The first foe that steps within `trig`
//                                   sets it off: an ice blast of radius r - dmg to every foe inside and every one of them is FROZEN `freeze` s.
//                                   Up to `max` traps (planting one more removes the oldest, unexploded); a trap lasts `life` s
//   lumeng_ult    Blizzard Bombs    3-5 ice bombs (random count) lobbed one after another at random points around the aim (<= reach,
//                                   spread `spread`): each blast = dmg to every foe within r + `chance` (50%) to be FROZEN `freeze` s
// Looks (stats.skill.style / stats.ult.style, 5 each = the ice colour + blast shape)
//   a  Ice Shard     cyan ice spikes bursting out of the ground
//   b  Snow Flower   a white snowflake flower opening, snow puff
//   c  Glacier Blue  deep-blue ice crystal pillars with white sparks
//   d  Aurora        cyan-violet aurora shimmer with a ring of ice
//   e  Diamond Dust  a burst of glittering white diamond dust and a star flash
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, areaFoe, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNear, drawBomb } from './abilities_bomber_job.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const areaNear = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 1.25) <= r);   // foesNear for AREA damage (bomber_job dist)
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** FROZEN for s seconds; true when it took (bosses / ccResist may shrug it off). */
export function freezeOn(w, t, src, s) {
  applyStatus(t, { freeze: s, source: src });
  if (t.status && t.status.freeze > 0) { floatLabel(w, t, 'FROZEN', '#c8f0ff'); return true; }
  return false;
}

// ---------------------------------------------------------------- the 5 ice looks: colours + the blast drawing (x, y = ground, R = radius, u = 0..1)
const FIRE = {
  a: { c: ['#2ab0ff', '#7ae8ff', '#e8fbff'], spikes: true },
  b: { c: ['#8ad0ff', '#e0f4ff', '#ffffff'], lotus: true },
  c: { c: ['#1a5ad0', '#4ab0ff', '#d8f0ff'], sparks: true, spikes: true },
  d: { c: ['#3ae8d8', '#a07aff', '#e8fbff'], rays: true },
  e: { c: ['#a8e0ff', '#ffffff', '#ffffff'], sparks: true, rays: true },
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
  if (L.spikes) for (let i = 0; i < 7; i++) { const q = -Math.PI / 2 + (i - 3) * 0.32, l = R * (0.6 + 0.4 * ((i * 37) % 5) / 5) * Math.min(1, u * 3); ctx.fillStyle = rgba(i % 2 ? c1 : c2, 0.85 * a); ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); ctx.lineTo(x + 9, y); ctx.closePath(); ctx.fill(); }
  if (L.wings) for (const sd of [-1, 1]) { ctx.fillStyle = rgba(c1, 0.75 * a); ctx.beginPath(); ctx.moveTo(x, y - H * 0.5); ctx.quadraticCurveTo(x + sd * R * 0.9, y - H * 1.1, x + sd * R * 1.2, y - H * 0.4); ctx.quadraticCurveTo(x + sd * R * 0.5, y - H * 0.55, x, y - H * 0.35); ctx.fill(); }
  ctx.restore();
  if (L.smoke && u > 0.3) { ctx.save(); ctx.translate(x, y - H * 0.6); ctx.strokeStyle = `rgba(40,30,30,${0.45 * a})`; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, R * 0.5 + u * R * 0.4, 0, TAU); ctx.stroke(); ctx.restore(); }
}
/** One ice blast at (x, y): dmg to every foe within r + a `frz` chance (1 = always) to FREEZE `fs` s, the drawing, sparks, sound. */
function fireBlast(w, p, x, y, r, dmg, frz, fs, L, run, isUlt) {
  for (const f of areaNear(w, p, x, y, r)) {
    dealDamage(w, f, dmg, { source: p, kind: 'ice', isSkill: !isUlt, isUlt: !!isUlt, knockback: 20, color: L.c[1], aoe: true });
    run.rolls = (run.rolls || 0) + 1;
    if (liveA(f) && Math.random() < frz && freezeOn(w, f, p, fs)) run.frozen.add(f);
    run.hits++;
  }
  spawnEffect(w, { x, y, life: 0.75, topLayer: true, top(e, ctx) { blastDraw(ctx, L, x, y, r, e.t / 0.75); } });
  w.particles.burst('spark', x, y - 30, L.sparks ? 30 : 20, { colors: L.c, speed: 2, r: 26 }); w.particles.burst('holy', x, y - 30, 10, { colors: [WHITE, L.c[2]], r: 30 });
  w.fx.light(x, y - 30, r * 3, L.c[0], 0.6, 0.55);
  impactFx(w, x, y - 20, L.c[0], 1.1); w.shake(5, 0.2);
  sfx(w, 'explosion', x, { vol: 0.4, pitch: 1.2 + rng.next() * 0.2 }); sfx(w, 'ice', x, { vol: 0.5 });
}

export const ABILITIES_LUMENG = {
  lumeng_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = FIRE[b.style] || FIRE.a;
    const a = aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : ((p.facing || 1) > 0 ? 0 : Math.PI);
    let ax = p.x + Math.cos(a) * b.place, ay = p.y + Math.sin(a) * b.place * 0.7;
    if (world.clampPoint) { const c = world.clampPoint(ax, ay); if (c) { ax = c.x; ay = c.y; } }
    if (Math.abs(Math.cos(a)) > 0.15) p.facing = Math.cos(a) > 0 ? 1 : -1;
    p.poseF = 0; p.poseT = 0.3; p.casting = Math.max(p.casting || 0, 0.25);
    floatLabel(world, p, 'FROST MINE', L.c[1]); shout(p, 'mine', 0.6, 1.4);
    const mines = p._lmMines || (p._lmMines = []);
    while (mines.filter((m) => !m.gone).length >= b.max) { const old = mines.find((m) => !m.gone); old.gone = true; world.particles.burst('smoke', old.run.x, old.run.y - 6, 5, { r: 12 }); }   // the oldest is dug up (no blast)
    const run = { armed: false, fired: false, hits: 0, frozen: new Set(), x: ax, y: ay };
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
        fireBlast(w, p, ax, ay, b.r, b.dmg, 1, b.freeze, L, run, false);
        e.t = Math.max(e.t, e.life - 0.01);
      } else if (e.t > b.life + b.arm) { mine.gone = true; w.particles.burst('smoke', ax, ay - 6, 5, { r: 12 }); }
    }, ground(e, ctx, w) {
      if (run.fired || mine.gone) return;
      // the buried trap: a frosty mound, the top of an ice bomb peeking out, a frost ring and a blinking ice glint (faint until armed)
      const T = (w && w.time) || e.t, k = run.armed ? 1 : 0.45 + 0.4 * Math.min(1, e.t / b.arm), bl = 0.35 + 0.45 * Math.max(0, Math.sin(T * (run.armed ? 5 : 12)));
      ctx.save();
      ctx.fillStyle = rgba('#3a4a5a', 0.55 * k); ctx.beginPath(); ctx.ellipse(ax, ay, 22, 9, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#141a24', 0.9 * k); ctx.beginPath(); ctx.ellipse(ax, ay - 3, 12, 8, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = rgba('#c8f0ff', 0.7 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(ax, ay, 18, 7, 0, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, ax + 5, ay - 10, 9, L.c[0], bl * k); glow(ctx, ax, ay - 2, 26, L.c[0], 0.18 * k);
      ctx.restore();
    } });
    return run;
  } },

  lumeng_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = FIRE[b.style] || FIRE.a;
    let ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * b.reach * 0.7, ay = aim && aim.y != null ? aim.y : p.y;
    { const d = Math.hypot(ax - p.x, ay - p.y); if (d > b.reach) { ax = p.x + (ax - p.x) * b.reach / d; ay = p.y + (ay - p.y) * b.reach / d; } }
    const near = foesNear(world, p, ax, ay, b.spread * 1.3);
    if (near.length) { ax = near.reduce((s, o) => s + o.x, 0) / near.length; ay = near.reduce((s, o) => s + o.y, 0) / near.length; }
    if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.5); p.poseF = 3; p.poseT = 0.5;
    floatLabel(world, p, 'BLIZZARD BOMBS', L.c[1]); shout(p, 'storm', 1, 1.8, true);
    const n = b.min + Math.floor(rng.next() * (b.max - b.min + 1));
    const run = { bombs: n, landed: 0, hits: 0, frozen: new Set() };
    const fireBomb = (ctx, x, y, r, t) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3, L.c[0], 0.7); ctx.restore(); drawBomb(ctx, x, y, r, t); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + r * 0.6, y - r * 1.4, 12, L.c[2], 0.9); ctx.restore(); };
    for (let i = 0; i < n; i++) {
      const q = rng.next() * TAU, d = Math.sqrt(rng.next()) * b.spread, tx = ax + Math.cos(q) * d, ty = ay + Math.sin(q) * d * 0.7;
      spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
        sfx(w, 'slash', p.x, { vol: 0.3, pitch: 1.2 });
        lob(w, p, tx, ty, b.flight, (w2) => { run.landed++; fireBlast(w2, p, tx, ty, b.r, b.dmg, b.chance, b.freeze, L, run, true); }, 13, fireBomb);
      } });
    }
    return run;
  } },
};
