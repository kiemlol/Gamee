// SUN QIAN (ซุนเขียน, C136, class mage, fan / staff; MyTeamWarlords 2026-10-27). Art = the NPCTOWN Peony Strategist 13 (men5_s3_13_peony_13,
// strat3_m #13; assets/src/c136_sunqian/install_sq_hero.py). User kit: "สกิล ปล่อยพลังเสียงลงพื้น ศัตรูมาโดนจะติด stun 2 วิ / อัลติ ปล่อยคลื่นเสียง
// หน้ากระดานใหญ่หน่อย รุนแรงใส่ศัตรู ทำให้ศัตรูถอยหลัง 3 วิ หยุดนิ่งเดินไม่ได้".
//   basic          magefire_basic, his own basic stats
//   sunqian_skill  Echo Seal       a glowing ring of sound sinks into the ground at the aim (<= reach) and stays `dur` s, pulsing: any foe
//                                  inside it (now or walking in later) takes dmg x intBoost and is STUNNED `stun` (2) s - once per foe
//   sunqian_ult    Thunder Voice   a huge glowing sound wave rolls `len` px forward across a WIDE front (`width`): every foe it reaches takes
//                                  dmg x intBoost, is SHOVED back along the wave (`push` px) and ROOTED `root` (3) s (cannot walk)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Peony (pink + gold)   b Jade (green + white)   c Azure (blue + white)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ff6aaa', c2: '#ffe8a0' },
  b: { c: '#4aff9a', c2: '#effff4' },
  c: { c: '#4ab0ff', c2: '#eaf6ff' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
/** Music notes floating up (little eighth notes), glowing. */
function note(ctx, x, y, s, c, a, rot = 0) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = c; ctx.shadowBlur = 10;
  ctx.fillStyle = rgba(c, a); ctx.strokeStyle = rgba(c, a); ctx.lineWidth = s * 0.18;
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.45, s * 0.32, -0.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(s * 0.38, -s * 0.1); ctx.lineTo(s * 0.38, -s * 1.3); ctx.quadraticCurveTo(s * 0.9, -s * 1.1, s * 0.85, -s * 0.6); ctx.stroke();
  ctx.restore();
}

// ================================================================================================== skill: Echo Seal
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let X = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, Y = aim && aim.y != null ? aim.y : p.y;
  { const dx = X - p.x, dy = Y - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { X = p.x + dx / d * b.reach; Y = p.y + dy / d * b.reach; } }
  if (Math.abs(X - p.x) > 4) p.facing = X > p.x ? 1 : -1;
  p.poseF = 3; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'ECHO SEAL', L.c2); shout(p, 'seal', 0.8, 1.4);
  sfx(world, 'blessing', X, { pitch: 1.6, vol: 0.5 });
  const run = { hits: 0, stunned: 0, done: new Set(), pops: [] };
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.5, topLayer: true, data: { tick: 0 }, update(e, w, dt) {
    if (e.t > b.dur) return;
    e.data.tick -= dt; if (e.data.tick > 0) return; e.data.tick = 0.1;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || run.done.has(t) || Math.hypot(t.x - X, (t.y - Y) / SQ) > b.r) continue;
      run.done.add(t);
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'sound', dmgType: 'magic', isSkill: true, aoe: true, knockback: 0, flash: 0.12, color: L.c2 });
      if (dd > 0) run.hits++;
      if (live(t)) { const s = t.boss ? b.stun * 0.5 : b.stun; applyStatus(t, { stun: s, source: p }); if (t.status) t.status.stun = Math.max(t.status.stun || 0, s); run.stunned++; w.fx.number(t.x, t.y - (t.height || 80) - 10, 0, { text: 'STUN', color: L.c2 }); }
      run.pops.push({ x: t.x, y: t.y, t: e.t }); impactFx(w, t.x, hy(t), L.c, 1); sfx(w, 'hit', t.x, { pitch: 1.8, vol: 0.4 });
    }
  }, ground(e, ctx, w) {   // the seal: rings of sound pulsing outward from a glowing core, a peony-like ring pattern
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (b.dur + 0.5 - e.t) / 0.5));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 14;
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0.05 * k)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
    for (let i = 0; i < 3; i++) { const q = (T * 0.9 + i / 3) % 1; ctx.strokeStyle = rgba(L.c2, 0.8 * k * (1 - q)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r * q, 0, TAU); ctx.stroke(); }
    ctx.rotate(T * 0.5); ctx.strokeStyle = rgba(L.c2, 0.7 * k); ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.ellipse(Math.cos(a) * b.r * 0.55, Math.sin(a) * b.r * 0.55, b.r * 0.28, b.r * 0.12, a, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // music notes rising from the seal, a burst of notes on each foe it catches
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (b.dur + 0.5 - e.t) / 0.5));
    for (let i = 0; i < 8; i++) { const q = (T * 0.6 + i / 8) % 1, a = i * 2.4 + T * 0.3, rr = b.r * 0.7 * ((i * 0.37) % 1); note(ctx, X + Math.cos(a) * rr, Y + Math.sin(a) * rr * SQ - q * 90, 10, i % 2 ? L.c : L.c2, 0.9 * k * Math.sin(q * Math.PI), Math.sin(T + i) * 0.3); }
    for (const P of run.pops) { const q = (e.t - P.t) / 0.7; if (q > 1) continue; for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + q; note(ctx, P.x + Math.cos(a) * 40 * q, P.y - 60 - q * 40 + Math.sin(a) * 14 * q, 12, L.c2, 1 - q, a); } }
  }, lights(e, Lt) { Lt.add(X, Y - 20, b.r * 1.4, { color: L.c, intensity: 0.5, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Thunder Voice
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, X0 = p.x, Y0 = p.y;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.6; p.casting = Math.max(p.casting || 0, 0.35);
  floatLabel(world, p, 'THUNDER VOICE', L.c2); shout(p, 'voice', 1, 1.6, true);
  sfx(world, 'thunder', X0, { pitch: 0.5, vol: 0.8 }); world.shake && world.shake(10, 0.45);
  const run = { hits: 0, rooted: 0, pushed: [], hit: new Set() };
  const spd = b.len / b.travel;
  spawnEffect(world, { x: X0, y: Y0, life: b.travel + 0.5, topLayer: true, update(e, w) {
    for (const P of run.pushed) {   // shoved back along the wave, then held in place
      const f = P.f; if (!live(f)) continue;
      const u = Math.min(1, (w.time - P.t0) / 0.35), q = 1 - (1 - u) * (1 - u);
      let x = P.x + ux * b.push * q, y = P.y + uy * b.push * q * SQ; if (w.clampPoint) { const c = w.clampPoint(x, y); if (c) { x = c.x; y = c.y; } }
      f.x = x; f.y = y;
    }
    if (e.t > b.travel) return;
    const d = e.t * spd;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || run.hit.has(t)) continue;
      const rx = t.x - X0, ry = (t.y - Y0) / SQ, along = rx * ux + ry * uy, side = Math.abs(rx * nx + ry * ny);
      if (along < -20 || along > d || side > b.width / 2) continue;
      run.hit.add(t);
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'sound', dmgType: 'magic', isUlt: true, aoe: true, knockback: 0, flash: 0.15, color: L.c2 });
      if (dd > 0) run.hits++;
      if (!live(t)) continue;
      const rt = t.boss ? b.bossRoot : b.root; applyStatus(t, { root: rt, source: p }); if (t.status) t.status.root = Math.max(t.status.root || 0, rt); run.rooted++;
      if (!t.boss) run.pushed.push({ f: t, x: t.x, y: t.y, t0: w.time });
      w.fx.number(t.x, t.y - (t.height || 80) - 10, 0, { text: 'ROOTED', color: L.c2 }); impactFx(w, t.x, hy(t), L.c, 1.1);
    }
  }, top(e, ctx, w) {   // big glowing sound-wave arcs rolling across the whole front, music notes riding them
    const T = (w && w.time) || e.t, d = Math.min(b.len, e.t * spd), k = e.t <= b.travel ? Math.min(1, e.t * 8) : Math.max(0, 1 - (e.t - b.travel) / 0.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 22; ctx.lineCap = 'round';
    for (let j = 0; j < 6; j++) {
      const dj = d - j * 50; if (dj < 20) continue;
      const half = Math.min(b.width / 2, 50 + dj * 0.6), a = k * (1 - j * 0.15), cx = X0 + ux * dj, cy = Y0 + uy * dj * SQ - 60;
      ctx.strokeStyle = rgba(j % 2 ? L.c : L.c2, 0.9 * a); ctx.lineWidth = j ? 7 : 12;
      ctx.beginPath(); ctx.ellipse(cx - ux * half * 0.35, cy, half * 0.42, half * 0.85, 0, -1.15, 1.15); ctx.stroke();
    }
    glow(ctx, X0 + ux * 40, Y0 - 60, 80, L.c, 0.6 * k * (e.t < 0.3 ? 1 : 0.5));
    ctx.restore();
    for (let i = 0; i < 12; i++) { const s = ((i * 0.618) % 1 - 0.5) * b.width * 0.9, q = (T * 2 + i * 0.13) % 1, dd = Math.max(0, d - q * 70); note(ctx, X0 + ux * dd + nx * s, Y0 + (uy * dd + ny * s) * SQ - 70 - q * 30, 13, i % 2 ? L.c : L.c2, k * (1 - q), Math.sin(T * 4 + i) * 0.4); }
  }, ground(e, ctx, w) {
    const d = Math.min(b.len, e.t * spd), k = e.t <= b.travel ? 1 : Math.max(0, 1 - (e.t - b.travel) / 0.5);
    ctx.save(); ctx.translate(X0, Y0); ctx.scale(1, SQ); ctx.rotate(Math.atan2(uy, ux)); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.8, rgba(L.c, 0.22 * k)); g.addColorStop(1, rgba(L.c2, 0.4 * k)); ctx.fillStyle = g; ctx.fillRect(0, -b.width / 2, d, b.width);
    ctx.restore();
    for (const P of run.pushed) { const f = P.f; if (!live(f) || !(f.status && f.status.root > 0)) continue; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.7); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(f.x, f.y, 34, 12, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
  }, lights(e, Lt) { const d = Math.min(b.len, e.t * spd); Lt.add(X0 + ux * d, Y0 + uy * d * SQ - 60, b.width, { color: L.c, intensity: 0.8, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_SUNQIAN = {
  sunqian_skill: { cast: skill },
  sunqian_ult: { cast: ult },
};
