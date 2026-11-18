// LU ZHI (C081, class spearman, glaive; MyTeam Warlords 2026-10-27). Art = c081_luzhi #6 (assets/src/c081_luzhi/install_lz_hero.py).
// User kit: "สกิลฟันน้ำพุ่งไปเป็นปลาโลมา ทำโลมาใสๆ แล้วทำโลมาและน้ำเรืองแสงสวยๆ โดนแล้วติดเปียก / อัลติ กระโดดฟันลงพื้น มีหนวดปลาหมึกยักษ์
// ฟาดขึ้น ทุกๆ ตัวกระเด้งขึ้นแล้วตกลงมา stun 3 วิ ติดเปียกเลเวล 3".
//   basic        guanyu_basic (a wide glaive sweep), his own basic stats
//   luzhi_skill  Dolphin Wave    a glaive slash sends a glowing translucent WATER DOLPHIN (skills/luzhi_dolphin_1..3, cut from codex lz_fx by
//                                assets/src/c081_luzhi/cut_fx.py) leaping `len` px forward over a rushing wave: every foe within `w` of its path is
//                                hit once (dmg) and gets WET (effects.js)
//   luzhi_ult    Kraken Slam     he leaps and slams his glaive into the ground: GIANT OCTOPUS TENTACLES (skills/luzhi_tentacle_1..2) burst up
//                                all around within `r`: every foe takes dmg, is LAUNCHED (`lift` px, `air` s), lands STUNNED `stun` (3) s and gets
//                                WET +`wetLv` (3) levels; bosses are not launched (stunned `bossStun`)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Lagoon (aqua + white)   b Abyss (deep blue + violet)   c Coral (teal + pink)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3ad8ff', c2: '#e8fbff', d: '#0a3a5a', tint: null },
  b: { c: '#5a6aff', c2: '#c8b8ff', d: '#10104a', tint: '#7a6aff' },
  c: { c: '#3affd0', c2: '#ffc8e8', d: '#0a3a3a', tint: '#ff9ad0' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function stunHard(w, t, s) { if (!t.status) return; t.status.stun = Math.max(t.status.stun || 0, s); if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); }
function wet(t, p, lv) { for (let i = 0; i < lv; i++) applyStatus(t, { wet: true, source: p }); }

/** A water sprite (dolphin / tentacle) with a glow copy; (x, y) = anchor (ax, ay), height h, alpha k, flip fx, rot. */
function fxSprite(ctx, id, x, y, h, k, L, o = {}) {
  if (k <= 0.01) return false;
  const img = assets.img(id); if (!img || !img.width) return false;
  ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); if (o.fx) ctx.scale(-1, 1);
  const base = { raw: true, scale: h / img.height, ax: o.ax ?? 0.5, ay: o.ay ?? 0.5 };
  drawSprite(ctx, id, 0, 0, Object.assign({ alpha: 0.85 * k }, base, L.tint ? { tint: L.tint, tintAlpha: 0.35 } : {}));
  ctx.globalCompositeOperation = 'lighter';
  drawSprite(ctx, id, 0, 0, Object.assign({ alpha: 0.35 * k, tint: L.c2, tintAlpha: 0.5 }, base));
  ctx.restore();
  return true;
}

// ================================================================================================== skill: Dolphin Wave
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang), X0 = p.x, Y0 = p.y, f = ux >= 0 ? 1 : -1;
  p.facing = f; p.poseF = 3; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'DOLPHIN WAVE', L.c2); shout(p, 'wave', 0.8, 1.4);
  sfx(world, 'slash', X0, { pitch: 0.9, vol: 0.5 }); sfx(world, 'water', X0, { pitch: 1.1, vol: 0.6 });
  const run = { hits: 0, wet: 0, hit: new Set() };
  const spd = b.len / b.travel;
  spawnEffect(world, { x: X0, y: Y0, life: b.travel + 0.6, topLayer: true, update(e, w) {
    if (e.t > b.travel) return;
    const d = e.t * spd;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || run.hit.has(t)) continue;
      const rx = t.x - X0, ry = t.y - Y0, along = rx * ux + ry * uy, side = Math.abs(-rx * uy + ry * ux);
      if (along < -20 || along > d || side > b.w) continue;
      run.hit.add(t);
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'water', isSkill: true, color: L.c2, flash: 0.1, knockback: 30, kx: ux, ky: uy, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { wet(t, p, b.wetLv); run.wet++; }
      impactFx(w, t.x, hy(t), L.c, 0.9); w.particles.burst('spark', t.x, hy(t), 10, { colors: [WHITE, L.c2, L.c], speed: 1.8 });
    }
    if (Math.random() < 0.6) w.particles.emit('spark', X0 + ux * d, Y0 + uy * d * SQ - 20, { n: 2, colors: [WHITE, L.c2, L.c], speed: 1 });
  }, ground(e, ctx, w) {   // a rushing glowing wave track along the path
    const d = Math.min(b.len, e.t * spd), k = e.t <= b.travel ? 1 : Math.max(0, 1 - (e.t - b.travel) / 0.6), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(X0, Y0); ctx.scale(1, SQ * 1.4); ctx.rotate(Math.atan2(uy, ux)); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 14;
    const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.7, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c2, 0.6 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -b.w * 0.3); ctx.lineTo(d, -b.w * 0.7); ctx.lineTo(d, b.w * 0.7); ctx.lineTo(0, b.w * 0.3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 2.5; ctx.beginPath();
    for (let x = 0; x < d; x += 6) { const y = Math.sin(x * 0.06 - T * 10) * b.w * 0.35; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    ctx.restore();
  }, top(e, ctx, w) {   // the leaping water dolphin (3 frames: leap / level / dive across the travel) + a splash crest under it
    if (e.t > b.travel + 0.15) return;
    const u = Math.min(1, e.t / b.travel), d = u * b.len, T = (w && w.time) || e.t, k = Math.min(1, e.t * 8) * (e.t > b.travel ? 1 - (e.t - b.travel) / 0.15 : 1);
    const hop = Math.sin(u * Math.PI * 2) * 40, x = X0 + ux * d, y = Y0 + uy * d * SQ - 70 - Math.abs(hop);
    const fr = u < 0.33 ? 1 : u < 0.66 ? 3 : 2;   // leap -> swim -> dive
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 110, L.c, 0.55 * k); ctx.restore();
    if (!fxSprite(ctx, `skills/luzhi_dolphin_${fr}`, x, y, b.size, k, L, { fx: f < 0 })) {   // fallback: a drawn water dolphin
      ctx.save(); ctx.translate(x, y); ctx.scale(f, 1); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c, 0.7 * k);
      ctx.beginPath(); ctx.ellipse(0, 0, b.size * 0.6, b.size * 0.22, -0.2, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';   // spray drops
    for (let i = 0; i < 8; i++) { const q = (T * 3 + i * 0.125) % 1; glow(ctx, x - f * (30 + q * 90), y + 30 + q * 30 + Math.sin(i * 3) * 12, 6, L.c2, (1 - q) * k); }
    ctx.restore();
  }, lights(e, Lt) { const d = Math.min(b.len, e.t * spd); Lt.add(X0 + ux * d, Y0 + uy * d * SQ - 60, 240, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

// ================================================================================================== ult: Kraken Slam
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, X = p.x, Y = p.y;
  p.casting = Math.max(p.casting || 0, b.leap + 0.2); p.poseF = 3; p.poseT = b.leap + 0.3;
  floatLabel(world, p, 'KRAKEN SLAM', L.c2); shout(p, 'kraken', 1, 1.8, true);
  sfx(world, 'whoosh', X, { pitch: 0.7, vol: 0.5 });
  const run = { hits: 0, stunned: 0, wet: 0, launched: [], done: false };
  const tent = Array.from({ length: 8 }, (_, i) => { const a = i * TAU / 8 + 0.2, q = 0.55 + 0.4 * ((i * 0.618) % 1); return { x: X + Math.cos(a) * b.r * q, y: Y + Math.sin(a) * b.r * q * SQ, n: 1 + (i % 2), h: 230 + (i % 3) * 50, d: (i % 4) * 0.05, fx: Math.cos(a) < 0 }; });
  spawnEffect(world, { x: X, y: Y, life: b.leap + 2.2, topLayer: true, update(e, w) {
    if (e.t < b.leap && !gone(p)) { p.hopT = e.t; p.hopDur = b.leap; p.hopH = 90; }   // the jump
    for (const L2 of run.launched) {   // launched foes fly up and drop back down
      const u = (w.time - L2.t0) / b.air; if (!live(L2.f) || u > 1) { if (live(L2.f) && !L2.landed) { L2.landed = true; L2.f.y = L2.y; w.particles.burst('dust', L2.f.x, L2.f.y, 8, { r: 18 }); } continue; }
      L2.f.y = L2.y - Math.sin(Math.PI * u) * b.lift; L2.f.x = L2.x;
    }
    if (run.done || e.t < b.leap) return;
    run.done = true;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - X, (t.y - Y) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'water', isUlt: true, color: L.c2, flash: 0.15, knockback: 0, aoe: true });
      if (dd > 0) run.hits++;
      if (!liveA(t)) continue;
      stunHard(w, t, t.boss ? b.bossStun : b.stun + b.air); run.stunned++;
      wet(t, p, b.wetLv); run.wet++;
      if (!t.boss) run.launched.push({ f: t, x: t.x, y: t.y, t0: w.time, landed: false });
      impactFx(w, t.x, hy(t), L.c, 1.2);
    }
    w.shake && w.shake(14, 0.45); w.hitstop && w.hitstop(0.1); w.fx.flashScreen && w.fx.flashScreen(L.c, 0.15, 0.25);
    w.fx.ring(X, Y, 10, b.r, L.c2, 0.5, 12); w.particles.burst('spark', X, Y - 20, 50, { colors: [WHITE, L.c2, L.c], speed: 3.2 });
    sfx(w, 'explosion', X, { pitch: 0.6, vol: 0.7 }); sfx(w, 'water', X, { pitch: 0.6, vol: 0.8 });
  }, ground(e, ctx, w) {   // a swirling whirlpool under the slam
    const t2 = e.t - b.leap, T = (w && w.time) || e.t;
    const k = t2 < 0 ? 0.4 * (e.t / b.leap) : Math.max(0, Math.min(1, (e.life - e.t) / 0.6));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.c, 0.3 * k)); g.addColorStop(0.6, rgba(L.c, 0.22 * k)); g.addColorStop(1, rgba(L.d, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.rotate(-T * 3); ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); for (let s = 0; s < 1; s += 0.05) { const a = i * TAU / 4 + s * 4, rr = b.r * (0.15 + s * 0.85); s ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // giant water tentacles whip up out of the ground, sway, then sink back
    const t2 = e.t - b.leap; if (t2 < 0) return;
    const T = (w && w.time) || e.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; if (t2 < 0.2) glow(ctx, X, Y - 40, b.r * 0.9, L.c, 0.6 * (1 - t2 / 0.2)); ctx.restore();
    for (const s of tent.slice().sort((a, c) => a.y - c.y)) {
      const q = t2 - s.d; if (q < 0) continue;
      const rise = Math.min(1, q / 0.18), fall = Math.max(0, Math.min(1, (e.life - e.t) / 0.6)), k = rise * fall, h = s.h * (0.3 + 0.7 * rise) * (0.6 + 0.4 * fall);
      if (!fxSprite(ctx, `skills/luzhi_tentacle_${s.n}`, s.x, s.y + 8, h, k, L, { ax: 0.5, ay: 1, fx: s.fx, rot: Math.sin(T * 3 + s.x) * 0.08 })) {   // fallback: a drawn tentacle
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.lineWidth = 16; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.quadraticCurveTo(s.x + 30, s.y - h * 0.6, s.x - 10, s.y - h); ctx.stroke(); ctx.restore();
      }
      if (q < 0.25) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, s.x, s.y, 40, L.c2, 0.5 * (1 - q / 0.25)); ctx.restore(); }   // the splash at its base
    }
  }, lights(e, Lt) { Lt.add(X, Y - 40, b.r * 1.6, { color: L.c, intensity: e.t >= b.leap ? 0.9 : 0.3, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_LUZHI = {
  luzhi_skill: { cast: skill },
  luzhi_ult: { cast: ult },
};
