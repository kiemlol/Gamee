// HUANG GAI (C077, class swordman, big war club; MyTeam Warlords 2026-10-26). Art = c077_huanggai #8 (assets/src/c077_huanggai/install_hg_hero.py).
// User kit: "สกิล เมื่อกดบัฟ จะดูดความเสียหายเพื่อนๆ รอบๆ ตัว heal 1% ทุกๆ 2 วิ 12 วิ / อัลติ ฟาดกระบองไปข้างหน้าทำให้ติด stun 3 วิ".
//   basic          swordman_basic (a heavy club smash), his own basic stats
//   huanggai_skill Bitter Flesh   (the "self-inflicted injury" ruse of Red Cliffs) for `dur` (12) s he takes `share` (50%) of every hit on
//                                 an ally within `r` into his own HP (combat.js _hgUntil / _hgShare / _hgR, never below 1 HP) and heals
//                                 `heal` (1) % max HP every `tick` (2) s; glowing tethers link him to the allies he guards
//   huanggai_ult   Fire Ship Smash he slams his club down forward: a shockwave of fire rolls `len` px ahead, every foe within `w` of it
//                                 takes dmg and is STUNNED `stun` (3) s (bosses `bossStun`)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Ember (orange + gold)   b Blood Oath (crimson + gold)   c Spirit Jade (jade + white)
import { spawnEffect } from './entity.js';
import { dealDamage, heal, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ff8a2a', c2: '#ffe08a', d: '#4a1a00' },
  b: { c: '#ff2a4a', c2: '#ffc04a', d: '#3a0010' },
  c: { c: '#3affb0', c2: '#e8fff4', d: '#003a2a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
const alliesNear = (w, p, r) => (w.players || []).filter((q) => q !== p && !gone(q) && Math.hypot(q.x - p.x, q.y - p.y) <= r);

// ================================================================================================== skill: Bitter Flesh
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, until = world.time + b.dur;
  p._hgUntil = until; p._hgShare = b.share; p._hgR = b.r;
  p.poseF = 2; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, `BITTER FLESH  GUARD ${Math.round(b.share * 100)}%`, L.c2); shout(p, 'flesh', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, b.r, L.c, 0.5, 10); world.particles.burst('spark', p.x, p.y - 60, 26, { colors: [WHITE, L.c2, L.c], speed: 2 });
  sfx(world, 'shield', p.x, { pitch: 0.6, vol: 0.55 }); sfx(world, 'blessing', p.x, { pitch: 0.8, vol: 0.4 });
  const run = { heals: 0, healed: 0 };
  if (p._hgFx && !p._hgFx.dead) p._hgFx.t = p._hgFx.life;
  p._hgFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.3, sortBias: -2, data: { tick: b.tick }, update(e, w, dt) {
    const d = e.data, last = run.heals >= Math.round(b.dur / b.tick);
    if (gone(p) || p._hgFx !== e || (!(p._hgUntil > w.time) && last)) { e.t = Math.max(e.t, e.life - 0.3); return; }
    e.x = p.x; e.y = p.y;
    d.tick -= dt;
    if (d.tick <= 1e-6 && !last) {
      d.tick += b.tick; run.heals++;
      run.healed += heal(w, p, (p.maxHp || 100) * b.heal / 100, p) || 0;
      w.particles.burst('spark', p.x, p.y - 40, 10, { colors: [L.c2, L.c], speed: 1.2 });
    }
  }, ground(e, ctx, w) {   // the guard circle (its radius = the share range)
    if (p._hgFx !== e) return; const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4));
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
    const g = ctx.createRadialGradient(0, 0, b.r * 0.2, 0, 0, b.r); g.addColorStop(0, rgba(L.c, 0.18 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.75 * k); ctx.lineWidth = 3; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -T * 40; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.stroke();
    ctx.restore();
  }, render(e, ctx, w) {   // a burning aura on him + glowing tethers to every guarded ally (a shield sigil over each)
    if (p._hgFx !== e) return; const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4)), h = (p.height || 108) * (p.scaleK || 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 1.2, L.c, 0.5 * k);
    for (let i = 0; i < 14; i++) {
      const u = (T * 1.4 + i * 0.137) % 1, side = (i % 2 ? 1 : -1) * (0.45 + 0.55 * ((i * 5) % 7) / 6), x = p.x + side * h * 0.4 * (1 - u * 0.4), y = p.y - 2 - u * h * 0.95, a = Math.sin(u * Math.PI) * k;
      const gg = ctx.createRadialGradient(x, y, 1, x, y, h * 0.28); gg.addColorStop(0, rgba(WHITE, 0.85 * a)); gg.addColorStop(0.35, rgba(L.c2, 0.75 * a)); gg.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(x, y, h * 0.12, h * 0.28, 0, 0, TAU); ctx.fill();
    }
    ctx.shadowColor = L.c; ctx.shadowBlur = 14; ctx.lineCap = 'round';
    for (const q of alliesNear(w, p, b.r)) {
      const qh = (q.height || 100) * (q.scaleK || 1), x0 = p.x, y0 = p.y - h * 0.55, x1 = q.x, y1 = q.y - qh * 0.55, mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 40;
      ctx.strokeStyle = rgba(L.c, 0.7 * k); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
      ctx.strokeStyle = rgba(WHITE, 0.8 * k); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
      const u = (T * 0.8) % 1, px = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * mx + u * u * x0, py = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * my + u * u * y0;   // a mote flowing to him
      glow(ctx, px, py, 16, L.c2, 0.9 * k);
      const sy = q.y - qh - 18 + Math.sin(T * 3) * 3;   // the shield sigil over the ally
      ctx.fillStyle = rgba(L.c, 0.55 * k); ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(q.x, sy - 12); ctx.lineTo(q.x + 10, sy - 7); ctx.lineTo(q.x + 8, sy + 5); ctx.lineTo(q.x, sy + 12); ctx.lineTo(q.x - 8, sy + 5); ctx.lineTo(q.x - 10, sy - 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }, lights(e, Lt) { if (p._hgFx === e) Lt.add(p.x, p.y - 50, 220, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Fire Ship Smash
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang), X0 = p.x, Y0 = p.y;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.6; p.casting = Math.max(p.casting || 0, 0.35);
  floatLabel(world, p, 'FIRE SHIP SMASH', L.c2); shout(p, 'smash', 1, 1.6, true);
  sfx(world, 'slash', X0, { pitch: 0.5, vol: 0.6 });
  const run = { hits: 0, stunned: 0, done: false };
  spawnEffect(world, { x: X0, y: Y0, life: b.windup + 1.3, topLayer: true, update(e, w) {
    if (run.done || e.t < b.windup) return;
    run.done = true;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t)) continue;
      const rx = t.x - X0, ry = t.y - Y0, along = rx * ux + ry * uy, side = Math.abs(-rx * uy + ry * ux);
      if (along < -10 || along > b.len || side > b.w) continue;
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.15, knockback: 20, kx: ux, ky: uy, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t) && t.status) { t.status.stun = Math.max(t.status.stun || 0, t.boss ? b.bossStun : b.stun); run.stunned++; }
      impactFx(w, t.x, hy(t), L.c, 1.2);
    }
    w.shake && w.shake(12, 0.4); w.hitstop && w.hitstop(0.08); w.fx.flashScreen && w.fx.flashScreen(L.c, 0.15, 0.2);
    const hx = X0 + ux * 90, hyy = Y0 + uy * 90 * SQ;
    w.fx.ring(hx, hyy, 10, 160, L.c2, 0.4, 10); w.particles.burst('spark', hx, hyy - 20, 40, { colors: [WHITE, L.c2, L.c], speed: 3 }); w.particles.burst('fire', hx, hyy, 20, { r: 50 });
    sfx(w, 'explosion', hx, { pitch: 0.7, vol: 0.7 }); sfx(w, 'stun', hx, { pitch: 0.9, vol: 0.5 });
  }, ground(e, ctx, w) {   // the strike zone during the wind-up, then a burning crack + shockwave rolling forward
    const T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(X0, Y0); ctx.scale(1, SQ * 1.4); ctx.rotate(Math.atan2(uy, ux)); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    if (e.t < b.windup) {
      const k = e.t / b.windup; ctx.strokeStyle = rgba(L.c2, 0.6 * k); ctx.lineWidth = 2; ctx.setLineDash([12, 8]); ctx.strokeRect(0, -b.w, b.len, b.w * 2); ctx.setLineDash([]);
      ctx.fillStyle = rgba(L.c, 0.15 * k); ctx.fillRect(0, -b.w, b.len * k, b.w * 2);
    } else {
      const t2 = e.t - b.windup, k = Math.max(0, 1 - t2 / 1.3), d = Math.min(b.len, t2 * b.len / 0.25);
      const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba(L.c, 0.6 * k)); g.addColorStop(1, rgba(L.c2, 0.25 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(40, -b.w * 0.4); ctx.lineTo(d, -b.w); ctx.lineTo(d + 20, 0); ctx.lineTo(d, b.w); ctx.lineTo(40, b.w * 0.4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(WHITE, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(60, 0);   // the jagged crack
      for (let x = 60; x < d; x += 22) ctx.lineTo(x, ((x * 7) % 23 - 11) * 1.3);
      ctx.stroke();
      ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(d - 30, 0, b.w * 0.9, -1.1, 1.1); ctx.stroke();   // the shock front
    }
    ctx.restore();
  }, top(e, ctx, w) {   // a giant glowing club-arc slamming down + flames along the crack
    const T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (e.t < b.windup + 0.25) {
      const u = Math.min(1, e.t / b.windup), k = e.t < b.windup ? 0.5 + 0.5 * u : 1 - (e.t - b.windup) / 0.25, a0 = -Math.PI * 0.85 + u * Math.PI * 0.85, cx = X0, cy = Y0 - h * 0.45, R = 130;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(ux >= 0 ? 1 : -1, 1); ctx.shadowColor = L.c; ctx.shadowBlur = 26; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 22; ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI * 0.85, a0); ctx.stroke();
      ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, R, Math.max(-Math.PI * 0.85, a0 - 0.6), a0); ctx.stroke();
      glow(ctx, Math.cos(a0) * R, Math.sin(a0) * R, 60, L.c2, 0.9 * k);
      ctx.restore();
    }
    if (e.t >= b.windup) {
      const t2 = e.t - b.windup, k = Math.max(0, 1 - t2 / 1.3), d = Math.min(b.len, t2 * b.len / 0.25);
      for (let x = 70; x < d; x += 40) {
        const fx = X0 + ux * x, fy = Y0 + uy * x * SQ * 1.4, fh = (40 + 18 * Math.sin(x * 0.2 + T * 9)) * k;
        const g = ctx.createRadialGradient(fx, fy - fh * 0.4, 1, fx, fy - fh * 0.4, fh * 0.7); g.addColorStop(0, rgba(WHITE, 0.8 * k)); g.addColorStop(0.4, rgba(L.c2, 0.6 * k)); g.addColorStop(1, rgba(L.c, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(fx, fy - fh * 0.4, fh * 0.3, fh * 0.6, 0, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X0 + ux * 120, Y0 - 30, 280, { color: L.c, intensity: e.t >= b.windup ? 0.9 : 0.4, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_HUANGGAI = {
  huanggai_skill: { cast: skill },
  huanggai_ult: { cast: ult },
};
