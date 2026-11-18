// MENG HUO (C038, class swordman, code AX / great axe; MyTeam Warlords 2026-10-26). Art = c038_menghuo #1 (assets/src/c038_menghuo/install_mh_hero.py);
// spirit elephants = skills/menghuo_elephant_1..5 (assets/src/c038_menghuo/elephant/cut_elephants.py).
// User kit: "สกิล ปล่อยช้างพุ่งโจมตีแนวลึก วาดช้าง ทำช้างจางๆเรืองแสงพุ่งใส่ ทำให้ศัตรู stun100% 2 วิ ทุกตัวที่โดน อัลติ กระโดดโจมตีไปที่เป้าหมาย
// ลงพื้น แล้วหมุนโจมตี 5 วินาที ตอนหมุนจะอมตะ".
//   basic          swordman_basic (his great axe), his own basic stats
//   menghuo_skill  Spirit Elephant Stampede  a translucent glowing war elephant (painted sprite, faded + glow copy) charges `range` px along
//                                           the aim (`speed` px/s, lane `width`): every foe in the lane is hit once (dmg) and STUNNED `stun`
//                                           s - 100%: ccResist ignored, bosses too
//   menghuo_ult    King's Whirlwind          leaps (`leapT` s) to the foe nearest the aim (<= reach), smashes the ground (slamDmg within r),
//                                           then spins for `dur` s: every `tick` s every foe within r takes dmg; he is INVULNERABLE while
//                                           spinning (p.invuln)
// Looks (stats.skill.style / stats.ult.style, 5 each): skill = elephant sprite N; ult = the whirlwind colour
import { spawnEffect } from './entity.js';
import { hitLine, dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba, drawSprite, starPath } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { foesNear } from './abilities_bomber_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const ELE = { a: { n: 1, c: '#ffc23a', c2: '#fff08a' }, b: { n: 2, c: '#2ad88a', c2: '#d8ffe8' }, c: { n: 3, c: '#ff5a1a', c2: '#ffc23a' }, d: { n: 4, c: '#3ab8ff', c2: '#e0f4ff' }, e: { n: 5, c: '#a05aff', c2: '#ffd25a' } };
const SPIN = { a: { c: '#ffc23a', c2: '#fff08a' }, b: { c: '#ff5a1a', c2: '#ffc23a' }, c: { c: '#2ad88a', c2: '#ffd25a' }, d: { c: '#3ab8ff', c2: '#ffffff' }, e: { c: '#c03aff', c2: '#ffd25a' } };
const ELE_H = 190;
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const areaNear = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 1.25) <= r);   // foesNear for AREA damage (bomber_job dist)
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function stunHard(w, t, s) { if (!t.status) return; t.status.stun = Math.max(t.status.stun || 0, s); if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); }

// ================================================================================================== skill
function skill(world, p, aim) {
  const b = S(p).skill, L = ELE[b.style] || ELE.a, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a), d = ca >= 0 ? 1 : -1;
  p.facing = d; p.poseF = 3; p.poseT = 0.35;
  floatLabel(world, p, 'SPIRIT ELEPHANT', L.c2); shout(p, 'elephant', 0.8, 1.4);
  const x0 = p.x + ca * 30, y0 = p.y + sa * 20, life = b.range / b.speed + 0.4, hits = new Set(), run = { hits: 0, stunned: hits };
  const id = `skills/menghuo_elephant_${L.n}`, tr = [];
  sfx(world, 'boss_roar', p.x, { pitch: 1.6, vol: 0.5 }); sfx(world, 'dash', p.x, { pitch: 0.5, vol: 0.6 });
  spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { px: x0, py: y0 }, update(e, w) {
    const D = e.data, k = Math.min(b.range, b.speed * e.t), nx = x0 + ca * k, ny = y0 + sa * k * 0.92;
    if (e.t * b.speed <= b.range + 1) {
      const hs = hitLine(w, p, D.px, D.py, nx, ny, b.width, b.dmg, { exclude: hits, kind: 'phys', knockback: b.knockback, isSkill: true, color: L.c, flash: 0.08 });
      for (const t of hs) { run.hits++; if (live(t)) { stunHard(w, t, b.stun); floatLabel(w, t, `STUN ${b.stun}s`, '#ffe07a'); } impactFx(w, t.x, hy(t), L.c, 1.2); w.particles.burst('dust', t.x, t.y, 6, { r: 20 }); }
      if (hs.length) { w.hitstop(0.03); w.shake(5, 0.15); }
      if (Math.random() < 0.6) w.shake(2, 0.05);
    }
    D.px = nx; D.py = ny; e.x = nx; e.y = ny; tr.push([nx, ny]); if (tr.length > 14) tr.shift();
    if (Math.random() < 0.9) w.particles.emit('dust', nx - ca * 60, ny, { n: 1, size: 1.2 });
  }, ground(e, ctx) {   // glowing footprint road under the elephant
    const fade = e.t < life - 0.35 ? 1 : Math.max(0, (life - e.t) / 0.35);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    tr.forEach(([x, y], j) => { const q = (j + 1) / tr.length; ctx.fillStyle = rgba(L.c, 0.25 * q * fade); ctx.beginPath(); ctx.ellipse(x, y, b.width * 0.5, b.width * 0.18, 0, 0, TAU); ctx.fill(); });
    ctx.restore();
  }, render(e, ctx, w) {   // the elephant: FADED (see-through) with a glow copy and a light trail
    const fade = e.t < life - 0.35 ? 1 : Math.max(0, (life - e.t) / 0.35), k = Math.min(1, e.t * 6), bob = Math.abs(Math.sin(e.t * 14)) * 6, img = assets.img(id);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < tr.length - 1; j += 3) { const q = (j + 1) / tr.length; glow(ctx, tr[j][0], tr[j][1] - ELE_H * 0.45, ELE_H * 0.6 * q, L.c, 0.25 * q * fade); }
    glow(ctx, e.x, e.y - ELE_H * 0.45, ELE_H * 0.9, L.c, 0.32 * fade);
    ctx.restore();
    if (img && img.width) {
      const o = { raw: true, scale: ELE_H * k / img.height, ax: 0.5, ay: 0.95, flip: d < 0, alpha: 0.55 * fade };
      for (let j = 0; j < tr.length - 1; j += 4) { const q = (j + 1) / tr.length; drawSprite(ctx, id, tr[j][0], tr[j][1] + 10, Object.assign({}, o, { alpha: 0.12 * q * fade })); }   // afterimages
      drawSprite(ctx, id, e.x, e.y + 10 - bob, o);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, id, e.x, e.y + 10 - bob, Object.assign({}, o, { alpha: 0.35 * fade, tint: L.c2, tintAlpha: 0.6 })); ctx.restore();
    } else { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x, e.y - 60, 90, L.c2, fade); ctx.restore(); }
  }, lights(e, Lt) { Lt.add(e.data.px, e.data.py - 60, 320, { color: L.c, intensity: 0.8, glow: 0.45 }); } });
  return run;
}

// ================================================================================================== ult
function ult(world, p, aim) {
  const b = S(p).ult, L = SPIN[b.style] || SPIN.a;
  let tgt = null, best = Infinity;
  for (const f of targetsFor(world, p.team || 'player')) { if (!live(f) || Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const dd = Math.hypot(f.x - aim.x, f.y - aim.y); if (dd < best) { best = dd; tgt = f; } }
  const sx = p.x, sy = p.y;
  let ex = tgt ? tgt.x : sx + Math.cos(aim.angle) * 200, ey = tgt ? tgt.y : sy + Math.sin(aim.angle) * 120;
  if (world.clampPoint) { const c = world.clampPoint(ex, ey); if (c) { ex = c.x; ey = c.y; } }
  p.facing = ex >= sx ? 1 : -1;
  p.casting = Math.max(p.casting || 0, b.leapT + 0.1); p.poseF = 2; p.poseT = b.leapT;
  p.hopDur = p.hopT = b.leapT; p.hopH = b.height;
  floatLabel(world, p, "KING'S WHIRLWIND", L.c2); shout(p, 'whirl', 1, 1.8, true);
  sfx(world, 'dash', sx, { pitch: 0.7, vol: 0.6 });
  const run = { slamHits: 0, ticks: 0, hits: 0, spinning: false };
  spawnEffect(world, { x: sx, y: sy, life: b.leapT + b.dur + 0.5, topLayer: true, data: { phase: 0, tick: 0 }, update(e, w, dt) {
    const D = e.data;
    if (gone(p)) { e.t = e.life; return; }
    if (D.phase === 0) {
      const u = Math.min(1, e.t / b.leapT); p.x = sx + (ex - sx) * u; p.y = sy + (ey - sy) * u;
      if (u >= 1) {   // the slam
        D.phase = 1; D.t0 = e.t; run.spinning = true;
        for (const f of areaNear(w, p, p.x, p.y, b.r)) { dealDamage(w, f, b.slamDmg, { source: p, kind: 'phys', isUlt: true, color: L.c, flash: 0.12, knockback: 60, aoe: true }); run.slamHits++; impactFx(w, f.x, hy(f), L.c, 1.3); }
        w.fx.ring(p.x, p.y, 10, b.r, L.c, 0.45, 12); w.fx.flashScreen(L.c2, 0.15, 0.15); w.shake(10, 0.35); w.hitstop(0.06);
        w.particles.burst('dust', p.x, p.y, 24, { r: b.r * 0.6 }); w.particles.burst('spark', p.x, p.y - 30, 26, { colors: [WHITE, L.c2, L.c], speed: 2.4 });
        sfx(w, 'explosion', p.x, { pitch: 0.7, vol: 0.7 }); sfx(w, 'hit_heavy', p.x, { pitch: 0.6, vol: 0.6 });
      }
    } else if (D.phase === 1) {   // the whirlwind: invulnerable, every tick hits everyone around
      const k = e.t - D.t0;
      p.invuln = Math.max(p.invuln || 0, 0.15); p.casting = Math.max(p.casting || 0, 0.05);
      p.facing = Math.floor(k * 10) % 2 ? 1 : -1; p.poseF = Math.floor(k * 10) % 2 ? 3 : 2; p.poseT = 0.1;
      D.tick += dt;
      while (D.tick >= b.tick) {
        D.tick -= b.tick; run.ticks++;
        for (const f of areaNear(w, p, p.x, p.y, b.r)) { dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c, flash: 0.05, knockback: 20, aoe: true }); run.hits++; }
        sfx(w, 'slash', p.x, { pitch: 0.9 + (run.ticks % 3) * 0.1, vol: 0.4 });
      }
      if (k >= b.dur) { D.phase = 2; run.spinning = false; p.invuln = 0; w.fx.ring(p.x, p.y, 10, b.r, L.c, 0.35, 8); }
    }
  }, ground(e, ctx, w) {
    const D = e.data; if (D.phase !== 1 || gone(p)) return;
    const T = (w && w.time) || e.t, k = Math.min(1, (e.t - D.t0) * 5, (b.dur - (e.t - D.t0)) * 3 + 0.01);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.4 * k)); g.addColorStop(0.7, rgba(L.c, 0.2 * k)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.92, T * 6, T * 6 + 4.5); ctx.stroke();
    ctx.restore();
  }, top(e, ctx, w) {   // the whirlwind: spinning glowing axe arcs round him + a gold shield shimmer (invulnerable)
    const D = e.data; if (D.phase !== 1 || gone(p)) return;
    const T = (w && w.time) || e.t, k = Math.min(1, (e.t - D.t0) * 5, (b.dur - (e.t - D.t0)) * 3 + 0.01), h = p.height || 110, cy = p.y - h * 0.45;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    for (let i = 0; i < 3; i++) { const a0 = T * 16 + i * TAU / 3; ctx.strokeStyle = rgba(i ? L.c : WHITE, 0.9 * k); ctx.lineWidth = 10 - i * 2; ctx.beginPath(); ctx.ellipse(p.x, cy + 10, b.r * 0.8, b.r * 0.3, 0, a0, a0 + 1.8); ctx.stroke(); }
    ctx.strokeStyle = rgba(L.c2, 0.45 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, cy, h * 0.75, h * 0.85, 0, 0, TAU); ctx.stroke();   // shield shimmer
    glow(ctx, p.x, cy, h * 0.9, L.c, 0.3 * k);
    for (let i = 0; i < 6; i++) { const a = T * 10 + i * TAU / 6; ctx.fillStyle = rgba(L.c2, 0.9 * k); starPath(ctx, p.x + Math.cos(a) * b.r * 0.8, cy + 10 + Math.sin(a) * b.r * 0.3, 7, 0.4, 4, a); ctx.fill(); }
    ctx.restore();
  }, lights(e, Lt) { if (e.data.phase === 1) Lt.add(p.x, p.y - 50, b.r * 1.8, { color: L.c, intensity: 0.7, glow: 0.45 }); } });
  return run;
}

export const ABILITIES_MENGHUO = {
  menghuo_skill: { cast: skill },
  menghuo_ult: { cast: ult },
};
