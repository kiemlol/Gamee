// CAO PI (C062, class swordman, code SW; MyTeam Warlords 2026-10-26). Art = c062_caopi #3 (assets/src/c062_caopi/install_cpi_hero.py).
// User kit: "สกิล หมายหัว กดใช้ใส่ศัตรู พลังป้องกันกายภาพและเวทลดลง 25% ระยะเวลา 2 นาที ถ้าตัวละครศัตรูโดนสกิลนี้ก่อนหายตัวก็จะเห็นอยู่ดี
// อัลติ ปล่อยดาบเรืองแสงรอบๆตัว 2-6 เล่ม แล้วพุ่งโจมตีใส่ศัตรู ติดเลือดไหล 1 เลเวลต่อดาบที่โดน".
//   basic         swordman_basic, his own basic stats
//   caopi_skill   Mark of the Emperor  marks the foe nearest the aim (<= reach) for `dur` (120) s: its DEF and M.DEF x (1 - `cut`) (25%;
//                                      combat.js _cpMark / _cpMarkUntil). A marked foe that vanishes is STILL seen and hit (_cpSeen:
//                                      combat.js hittable + the vanish check). A glowing crown-seal hangs over its head while marked
//   caopi_ult     Imperial Blades     `min`..`max` (2-6, random) glowing swords appear circling him, then one by one dart at the nearest foes
//                                      within `reach`: each sword = dmg + 1 BLEED level
// Looks (stats.skill.style / stats.ult.style, 3 each): a Sapphire (blue + white)   b Imperial Gold (gold + navy)   c Violet Night (violet + ice)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { addEffect } from './effects.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3a8aff', c2: '#e0f0ff', d: '#0a1a4a' },
  b: { c: '#ffc23a', c2: '#fff4c8', d: '#1a2a5a' },
  c: { c: '#9a6aff', c2: '#d8f4ff', d: '#1a0a3a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out));
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter((f) => live(f) && (!f.untargetable || f._cpSeen)); }

/** A glowing flying sword pointing along a (blade length l). */
function blade(ctx, x, y, a, l, L, k) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18; ctx.globalAlpha = k;
  glow(ctx, 0, 0, l * 0.8, L.c, 0.4);
  ctx.fillStyle = rgba(L.c, 0.9); ctx.beginPath(); ctx.moveTo(l * 0.6, 0); ctx.lineTo(-l * 0.25, -l * 0.07); ctx.lineTo(-l * 0.25, l * 0.07); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(L.c2, 1); ctx.beginPath(); ctx.moveTo(l * 0.55, 0); ctx.lineTo(-l * 0.2, -l * 0.025); ctx.lineTo(-l * 0.2, l * 0.025); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = rgba(L.c2, 1); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-l * 0.27, -l * 0.15); ctx.lineTo(-l * 0.27, l * 0.15); ctx.stroke();   // guard
  ctx.strokeStyle = rgba(L.c, 1); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-l * 0.28, 0); ctx.lineTo(-l * 0.45, 0); ctx.stroke();   // grip
  ctx.restore();
}

// ================================================================================================== skill: Mark of the Emperor
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let tgt = null, best = Infinity;
  for (const f of foesOf(world, p)) { if (Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < best) { best = d; tgt = f; } }
  const run = { tgt };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  p.facing = tgt.x >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.35; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, 'MARK OF THE EMPEROR', L.c2); shout(p, 'mark', 0.8, 1.4);
  const fresh = !(tgt._cpMarkUntil > world.time);
  tgt._cpMark = b.cut; tgt._cpMarkUntil = world.time + b.dur; tgt._cpSeen = true; tgt._cpMarkLook = b.style;
  floatLabel(world, tgt, `DEF -${Math.round(b.cut * 100)}%`, L.c);
  impactFx(world, tgt.x, hy(tgt), L.c, 1.1); world.particles.burst('spark', tgt.x, hy(tgt), 18, { colors: [WHITE, L.c2, L.c], speed: 1.6 });
  sfx(world, 'curse', tgt.x, { pitch: 1.2, vol: 0.5 }); sfx(world, 'holy', tgt.x, { pitch: 0.8, vol: 0.35 });
  const sx = p.x, sy = p.y - 60;
  spawnEffect(world, { x: sx, y: sy, life: 0.35, topLayer: true, top(e, ctx) {   // a quick beam of light from him to the mark
    const k = 1 - e.t / 0.35; if (!live(tgt)) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 20; ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 5 * k + 1; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tgt.x, hy(tgt)); ctx.stroke(); ctx.restore();
  } });
  if (!fresh) return run;   // the running mark effect keeps drawing (its timer was just refreshed)
  spawnEffect(world, { x: tgt.x, y: tgt.y, life: 1e9, topLayer: true, update(e, w) {
    if (!live(tgt) || !(tgt._cpMarkUntil > w.time)) { tgt._cpSeen = false; e.t = e.life; return; }
    e.x = tgt.x; e.y = tgt.y; tgt._cpSeen = true;
  }, top(e, ctx, w) {   // the imperial crown-seal over the marked foe's head (drawn even while it is hidden)
    if (!live(tgt)) return;
    const LL = LOOK[tgt._cpMarkLook] || L, T = (w && w.time) || e.t, h = (tgt.height || 80) * (tgt.scaleK || 1), x = tgt.x, y = tgt.y - h - 34 + Math.sin(T * 3) * 3, k = Math.min(1, e.t * 5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = LL.c; ctx.shadowBlur = 16;
    glow(ctx, x, y - 6, 54, LL.c, 0.55 * k);
    ctx.strokeStyle = rgba(LL.c2, 0.95 * k); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y - 6, 26, 0, TAU); ctx.stroke();
    ctx.save(); ctx.translate(x, y - 6); ctx.rotate(T * 1.2); ctx.strokeStyle = rgba(LL.c, 0.85 * k); ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(0, 0, 32, i * TAU / 4, i * TAU / 4 + 0.9); ctx.stroke(); } ctx.restore();
    const c = 1.9; ctx.fillStyle = rgba(LL.c, 0.95 * k); ctx.strokeStyle = rgba(LL.c2, 1 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 9 * c, y - 6 + 5 * c); ctx.lineTo(x - 9 * c, y - 6 - 4 * c); ctx.lineTo(x - 4 * c, y - 6 + 1 * c); ctx.lineTo(x, y - 6 - 8 * c); ctx.lineTo(x + 4 * c, y - 6 + 1 * c); ctx.lineTo(x + 9 * c, y - 6 - 4 * c); ctx.lineTo(x + 9 * c, y - 6 + 5 * c); ctx.closePath(); ctx.fill(); ctx.stroke();   // the crown
    ctx.rotate(0); ctx.strokeStyle = rgba(LL.c, 0.7 * k); ctx.lineWidth = 2; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(tgt.x, tgt.y, 36, 14, 0, T * 2, T * 2 + 4.5); ctx.stroke();   // a ring at the feet
    if (tgt.vanishT > 0 || tgt.untargetable) { ctx.globalAlpha = 0.5 * k; ctx.strokeStyle = rgba(LL.c2, 1); ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.strokeRect(tgt.x - 26, tgt.y - h, 52, h); ctx.setLineDash([]); }   // a hidden foe: its outline still shows
    ctx.restore();
  } });
  return run;
}

// ================================================================================================== ult: Imperial Blades
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const n = b.min + Math.floor(rng.next() * (b.max - b.min + 1));
  p.poseF = 2; p.poseT = 0.6; p.casting = Math.max(p.casting || 0, 0.4);
  floatLabel(world, p, 'IMPERIAL BLADES', L.c2); shout(p, 'blades', 1, 1.8, true);
  world.fx.ring(p.x, p.y, 10, 160, L.c, 0.45, 8); sfx(world, 'holy', p.x, { pitch: 0.6, vol: 0.6 }); sfx(world, 'slash', p.x, { pitch: 1.4, vol: 0.4 });
  const run = { swords: n, flown: 0, hits: 0, bleeds: 0 };
  const sw = Array.from({ length: n }, (_, i) => ({ i, state: 'orbit', t0: b.spin + i * b.gap, x: 0, y: 0, a: 0, tgt: null, sx: 0, sy: 0, ft: 0, done: false }));
  spawnEffect(world, { x: p.x, y: p.y, life: b.spin + n * b.gap + b.flight + 0.8, topLayer: true, update(e, w, dt) {
    if (gone(p)) { e.t = e.life; return; }
    e.x = p.x; e.y = p.y;
    for (const s of sw) {
      if (s.state === 'orbit') {
        const a = e.t * 4 + s.i * TAU / n; s.x = p.x + Math.cos(a) * 80; s.y = p.y - 60 + Math.sin(a) * 30; s.a = a + Math.PI / 2;
        if (e.t >= s.t0) {
          const foes = foesOf(w, p).filter((f) => Math.hypot(f.x - p.x, f.y - p.y) <= b.reach);
          if (!foes.length) { s.state = 'gone'; continue; }
          foes.sort((u, v) => Math.hypot(u.x - s.x, u.y - s.y) - Math.hypot(v.x - s.x, v.y - s.y));
          s.tgt = foes[s.i % foes.length]; s.state = 'fly'; s.sx = s.x; s.sy = s.y; s.ft = 0; run.flown++;
          sfx(w, 'slash', p.x, { pitch: 1.6, vol: 0.3 });
        }
      } else if (s.state === 'fly') {
        s.ft += dt; const u = Math.min(1, s.ft / b.flight), tx = live(s.tgt) ? s.tgt.x : s.x, ty = live(s.tgt) ? hy(s.tgt) : s.y;
        s.a = Math.atan2(ty - s.sy, tx - s.sx); s.x = s.sx + (tx - s.sx) * u; s.y = s.sy + (ty - s.sy) * u;
        if (u >= 1) {
          s.state = 'hit'; s.ht = 0;
          if (live(s.tgt)) {
            const dd = dealDamage(w, s.tgt, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.1, knockback: 20 });
            if (dd > 0) run.hits++;
            if (live(s.tgt)) { addEffect(s.tgt, 'bleed', p); run.bleeds++; }
            impactFx(w, s.tgt.x, hy(s.tgt), L.c, 1.1); w.particles.burst('spark', s.x, s.y, 14, { colors: [WHITE, L.c2, L.c], speed: 1.8 });
            sfx(w, 'hit', s.x, { pitch: 1.1, vol: 0.4 });
          }
        }
      } else if (s.state === 'hit') { s.ht += dt; if (s.ht > 0.3) s.state = 'gone'; }
    }
  }, ground(e, ctx, w) {   // a glowing imperial ring under him while the swords circle
    if (e.t > b.spin + n * b.gap) return;
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 90, 0, TAU); ctx.stroke();
    ctx.rotate(T * 2); ctx.strokeStyle = rgba(L.c2, 0.7 * k); ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(0, 0, 70, i * TAU / 6, i * TAU / 6 + 0.6); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx) {
    for (const s of sw) {
      if (s.state === 'gone') continue;
      const k = s.state === 'hit' ? 1 - s.ht / 0.3 : Math.min(1, e.t * 4);
      if (s.state === 'fly') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.5); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(s.sx, s.sy); ctx.lineTo(s.x, s.y); ctx.stroke(); ctx.restore(); }
      blade(ctx, s.x, s.y, s.state === 'orbit' ? -Math.PI / 2 : s.a, 56, L, k);
    }
  }, lights(e, Lt) { Lt.add(p.x, p.y - 60, 200, { color: L.c, intensity: 0.5, glow: 0.4 }); } });
  return run;
}

export const ABILITIES_CAOPI = {
  caopi_skill: { cast: skill },
  caopi_ult: { cast: ult },
};
