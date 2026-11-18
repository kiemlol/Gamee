// WANG YUN (อ้องอุ้น, C128, class mage; MyTeamWarlords 2026-10-27). Art = c107_liubiao #10 (assets/src/c128_wangyun/install_wy_hero.py).
// User kit: "สกิลปล่อยดวงดาวใส่ศัตรูที่พื้น มีโอกาสติด stun 25% 2 วิ / อัลติ ปล่อยลำแสงดวงดาวลงมาที่ตัวเอง 3-10 นัด รุนแรง รอบๆตัวเอง
// ทำสกิลสวยงาม ตอนใช้ให้มีแสงดวงดาวที่พื้น".
//   basic          magefire_basic, his own basic stats
//   wangyun_skill  Falling Star   a glowing star drops on the aim (<= reach) after `fall` s: every foe within `r` takes dmg x intBoost and has a
//                                 `stunCh` (25%) chance to be STUNNED `stun` (2) s; a star sigil glows on the ground where it lands
//   wangyun_ult    Starfall       a big glowing star sigil spreads on the ground round him and `minBeams`..`maxBeams` (3-10, random) heavy
//                                 star beams crash down round him one after another (`gap` s apart, each on a random foe within `r`, else a random spot): each hits every
//                                 foe within `beamR` for dmg x intBoost
// Looks (stats.skill.style / stats.ult.style, 3 each): a Gold Star (gold + white)   b Moon Star (silver-blue + violet)   c Rose Star (pink + gold)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ffd23a', c2: '#fffbe0', d: '#3a2a08' },
  b: { c: '#8ab8ff', c2: '#e0d8ff', d: '#14143a' },
  c: { c: '#ff8ac8', c2: '#fff0a0', d: '#3a1028' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function starPath(ctx, x, y, r, rot, inner = 0.42) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * inner : r; i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }
/** A glowing five-point star (filled, white core). */
function star(ctx, x, y, r, rot, L, k) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 2.2, L.c, 0.55 * k); ctx.shadowColor = L.c; ctx.shadowBlur = 20;
  ctx.fillStyle = rgba(L.c, 0.95 * k); starPath(ctx, x, y, r, rot); ctx.fill();
  ctx.fillStyle = rgba(WHITE, 0.95 * k); starPath(ctx, x, y, r * 0.5, rot); ctx.fill(); ctx.restore();
}
/** A star sigil on the ground: ring + a five-point star outline + tiny twinkles (in ground space, squashed). */
function sigil(ctx, x, y, R, rot, L, k, T) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
  const g = ctx.createRadialGradient(0, 0, 6, 0, 0, R); g.addColorStop(0, rgba(L.c2, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, R * 0.88, 0, TAU); ctx.stroke();
  ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 2.5; starPath(ctx, 0, 0, R * 0.85, rot, 0.38); ctx.stroke();
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + rot * 0.5, tw = 0.5 + 0.5 * Math.sin(T * 6 + i * 1.7); glow(ctx, Math.cos(a) * R * 0.94, Math.sin(a) * R * 0.94, 5, WHITE, tw * k); }
  ctx.restore();
}

// ================================================================================================== skill: Falling Star
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let X = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, Y = aim && aim.y != null ? aim.y : p.y;
  { const dx = X - p.x, dy = Y - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { X = p.x + dx / d * b.reach; Y = p.y + dy / d * b.reach; } }
  if (Math.abs(X - p.x) > 4) p.facing = X > p.x ? 1 : -1;
  p.poseF = 3; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'FALLING STAR', L.c2); shout(p, 'star', 0.8, 1.4);
  sfx(world, 'holy', X, { pitch: 1.6, vol: 0.5 });
  const run = { hits: 0, stunned: 0, done: false };
  spawnEffect(world, { x: X, y: Y, life: b.fall + 1.4, topLayer: true, update(e, w) {
    if (run.done || e.t < b.fall) return;
    run.done = true;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - X, (t.y - Y) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'holy', dmgType: 'magic', isSkill: true, aoe: true, knockback: 30, flash: 0.15, color: L.c2 });
      if (dd > 0) run.hits++;
      if (live(t) && rng.chance(b.stunCh)) { const s = t.boss ? b.stun * 0.5 : b.stun; applyStatus(t, { stun: s, source: p }); if (t.status) t.status.stun = Math.max(t.status.stun || 0, s); run.stunned++; w.fx.number(t.x, t.y - (t.height || 80) - 10, 0, { text: 'STUN', color: L.c2 }); }
      impactFx(w, t.x, hy(t), L.c, 1.1);
    }
    w.shake && w.shake(7, 0.2); w.fx.ring(X, Y, 10, b.r * 1.2, L.c2, 0.4, 10); w.particles.burst('spark', X, Y - 30, 40, { colors: [WHITE, L.c2, L.c], speed: 3.2 });
    sfx(w, 'explosion', X, { pitch: 1.6, vol: 0.5 }); sfx(w, 'holy', X, { pitch: 1.2, vol: 0.5 });
  }, ground(e, ctx, w) {   // the star sigil appears where it will land, brightest on impact
    const T = (w && w.time) || e.t, k = e.t < b.fall ? 0.5 + 0.5 * e.t / b.fall : Math.max(0, 1 - (e.t - b.fall) / 1.4);
    sigil(ctx, X, Y, b.r, T * 0.8, L, k, T);
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (e.t < b.fall) {   // the star streaking down from the sky
      const u = e.t / b.fall, x = X - 220 * (1 - u), y = Y - 40 - 560 * (1 - u);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 10; i++) glow(ctx, x - i * 16, y - i * 40, 26 - i * 2, i < 3 ? L.c2 : L.c, 0.5 * (1 - i / 11));
      ctx.restore();
      star(ctx, x, y, 34, T * 6, L, 1); return;
    }
    const q = (e.t - b.fall) / 0.6; if (q > 1) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 40, b.r * (0.8 + q), L.c2, 0.8 * (1 - q)); ctx.restore();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + q, d = b.r * (0.2 + q); star(ctx, X + Math.cos(a) * d, Y - 40 + Math.sin(a) * d * 0.6, 9 * (1 - q) + 2, T * 5 + i, L, 1 - q); }
  }, lights(e, Lt) { Lt.add(X, Y - 40, b.r * 1.6, { color: L.c, intensity: e.t < b.fall ? 0.4 : 0.9, glow: 0.6 }); } });
  return run;
}

// ================================================================================================== ult: Starfall
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const n = b.minBeams + Math.floor(rng.next() * (b.maxBeams - b.minBeams + 1));
  p.poseF = 2; p.poseT = n * b.gap + 0.4; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, `STARFALL x${n}`, L.c2); shout(p, 'starfall', 1, 1.6, true);
  sfx(world, 'holy', p.x, { pitch: 0.8, vol: 0.7 });
  const run = { beams: n, fired: 0, hits: 0 };
  const spots = Array.from({ length: n }, (_, i) => { const a = rng.next() * TAU, q = 0.25 + 0.75 * Math.sqrt(rng.next()); return { a, q, t: b.delay + i * b.gap }; });
  spawnEffect(world, { x: p.x, y: p.y, life: b.delay + n * b.gap + 0.8, topLayer: true, update(e, w) {
    if (!gone(p)) { e.x = p.x; e.y = p.y; }
    for (const s of spots) {
      if (s.done || e.t < s.t) continue;
      s.done = true; run.fired++; s.at = e.t;
      const near = targetsFor(w, p.team || 'player').filter((t) => live(t) && Math.hypot(t.x - e.x, (t.y - e.y) / SQ) <= b.r);   // aim at a foe round him (random one), else a random spot
      if (near.length) { const f = near[Math.floor(rng.next() * near.length)]; s.x = f.x + (rng.next() - 0.5) * 30; s.y = f.y + (rng.next() - 0.5) * 16; }
      else { s.x = e.x + Math.cos(s.a) * b.r * s.q; s.y = e.y + Math.sin(s.a) * b.r * s.q * SQ; }
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || Math.hypot(t.x - s.x, (t.y - s.y) / SQ) > b.beamR) continue;
        const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'holy', dmgType: 'magic', isUlt: true, aoe: true, knockback: 25, flash: 0.15, color: L.c2 });
        if (dd > 0) run.hits++;
        impactFx(w, t.x, hy(t), L.c, 1.1);
      }
      w.shake && w.shake(6, 0.15); w.particles.burst('spark', s.x, s.y - 20, 22, { colors: [WHITE, L.c2, L.c], speed: 3 });
      sfx(w, 'thunder', s.x, { pitch: 1.6 + rng.next() * 0.3, vol: 0.45 });
    }
  }, ground(e, ctx, w) {   // the big star sigil round him + a small one at every beam spot
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * Math.max(0, Math.min(1, (e.life - e.t) / 0.6));
    sigil(ctx, e.x, e.y, b.r, T * 0.5, L, k, T);
    for (const s of spots) { if (!s.done) continue; const q = (e.t - s.at) / 0.7; if (q < 1) sigil(ctx, s.x, s.y, b.beamR * (0.6 + 0.4 * q), T, L, 1 - q, T); }
  }, top(e, ctx, w) {   // the beams: tall columns of starlight crashing down, a star at the bottom, twinkles
    const T = (w && w.time) || e.t;
    for (const s of spots) {
      if (!s.done) continue;
      const q = (e.t - s.at) / 0.5; if (q > 1) continue;
      const a = 1 - q, W = b.beamR * 0.5 * (1 - q * 0.6);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(s.x, s.y - 520, s.x, s.y); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.6, rgba(L.c, 0.6 * a)); g.addColorStop(1, rgba(L.c2, 0.95 * a));
      ctx.fillStyle = g; ctx.fillRect(s.x - W, s.y - 520, W * 2, 520);
      ctx.fillStyle = rgba(WHITE, 0.9 * a); ctx.fillRect(s.x - W * 0.25, s.y - 520, W * 0.5, 520);
      glow(ctx, s.x, s.y - 20, b.beamR * 1.2, L.c2, 0.8 * a); ctx.restore();
      star(ctx, s.x, s.y - 26, 22 * a + 6, T * 4, L, a);
    }
    const k = Math.min(1, e.t * 4) * Math.max(0, Math.min(1, (e.life - e.t) / 0.6));   // starlight motes rising round him
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) { const q = (T * 0.8 + i / 14) % 1, ang = i * 2.39 + T * 0.5, d = b.r * 0.9 * ((i * 0.37) % 1); glow(ctx, e.x + Math.cos(ang) * d, e.y + Math.sin(ang) * d * SQ - q * 120, 4, i % 2 ? L.c2 : L.c, k * Math.sin(q * Math.PI)); }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(e.x, e.y - 40, b.r * 1.6, { color: L.c, intensity: 0.9, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_WANGYUN = {
  wangyun_skill: { cast: skill },
  wangyun_ult: { cast: ult },
};
