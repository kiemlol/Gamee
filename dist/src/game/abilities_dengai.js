// DENG AI (C069, class spearman, spear; MyTeam Warlords 2026-10-27). Art = c069_dengai #7 (assets/src/c069_dengai/install_dga_hero.py).
// User kit: "บัฟหมู่ เพิ่ม Counter +10 Block +10 heal 1% ทุกๆ 2 วิ 12 วิ / อัลติ ปาหอกพลังเรืองแสงสวยๆ 5 อันเรียงหน้ากระดาน เมื่อโดนจะติด stun 2 วิ".
//   basic        guanyu_basic (a wide spear sweep), his own basic stats
//   dengai_skill Mountain March  TEAM buff: every hero within `r` gets Counter +`counter` (10) and Block +`block` (10) (mtw_hit.js _dgaUntil /
//                                _dgaCounter / _dgaBlock) and heals `heal` (1) % max HP every `tick` (2) s for `dur` (12) s; a glowing mountain
//                                seal under each of them
//   dengai_ult   Spear Volley    `n` (5) glowing spirit spears fly forward side by side in a line (spread `spread`): each spear hits every foe
//                                within `w` of its lane once (dmg) and STUNS `stun` (2) s
// Looks (stats.skill.style / stats.ult.style, 3 each): a Azure (blue + white)   b Gold (gold + white)   c Jade (green + white)
import { spawnEffect } from './entity.js';
import { dealDamage, heal, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#4a9aff', c2: '#e0f0ff', d: '#0a1a4a' },
  b: { c: '#ffc23a', c2: '#fff6d0', d: '#4a3000' },
  c: { c: '#3aff9a', c2: '#e8fff0', d: '#003a1a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function stunHard(w, t, s) { if (!t.status) return; t.status.stun = Math.max(t.status.stun || 0, s); if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); }

/** A glowing spirit spear pointing along +x, tip at (0, 0), length l, alpha k. */
function spear(ctx, l, k, L) {
  ctx.shadowColor = L.c; ctx.shadowBlur = 18; ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(L.c, 0.7 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(-l * 0.2, 0); ctx.stroke();   // glow of the shaft
  ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(-l * 0.2, 0); ctx.stroke();
  ctx.fillStyle = rgba(L.c2, 0.95 * k); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-l * 0.22, -l * 0.07); ctx.lineTo(-l * 0.18, 0); ctx.lineTo(-l * 0.22, l * 0.07); ctx.closePath(); ctx.fill();   // the leaf blade
  ctx.strokeStyle = rgba(WHITE, k); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = rgba(L.c, 0.9 * k); ctx.beginPath(); ctx.moveTo(-l * 0.2, -l * 0.05); ctx.lineTo(-l * 0.26, 0); ctx.lineTo(-l * 0.2, l * 0.05); ctx.closePath(); ctx.fill();   // tassel guard
  glow(ctx, -l * 0.1, 0, l * 0.3, L.c, 0.6 * k);
  for (let i = 1; i <= 4; i++) glow(ctx, -l - i * 26, 0, 14 - i * 2, L.c2, (0.5 - i * 0.1) * k);   // the light trail
}

// ================================================================================================== skill: Mountain March
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, until = world.time + b.dur;
  const team = (world.players || []).filter((q) => !gone(q) && Math.hypot(q.x - p.x, q.y - p.y) <= b.r);
  for (const q of team) { q._dgaUntil = until; q._dgaBlock = b.block; q._dgaCounter = b.counter; }
  p.poseF = 2; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, `MOUNTAIN MARCH  BLOCK +${b.block}  COUNTER +${b.counter}`, L.c2); shout(p, 'march', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, b.r, L.c, 0.45, 12); world.particles.burst('spark', p.x, p.y - 60, 28, { colors: [WHITE, L.c2, L.c], speed: 2 });
  sfx(world, 'blessing', p.x, { pitch: 0.9, vol: 0.55 }); sfx(world, 'shield', p.x, { pitch: 0.8, vol: 0.4 });
  const run = { team: team.length, heals: 0, healed: 0 };
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.3, sortBias: -2, data: { tick: b.tick }, update(e, w, dt) {
    const d = e.data, last = run.heals >= Math.round(b.dur / b.tick);
    if (gone(p) && last) { e.t = e.life; return; }
    e.x = p.x; e.y = p.y; d.tick -= dt;
    if (d.tick <= 1e-6 && !last) {
      d.tick += b.tick; run.heals++;
      for (const q of team) { if (gone(q)) continue; run.healed += heal(w, q, (q.maxHp || 100) * b.heal / 100, p) || 0; w.particles.burst('spark', q.x, q.y - 40, 6, { colors: [L.c2, L.c], speed: 1 }); }
    }
  }, ground(e, ctx, w) {   // a glowing mountain seal under every buffed hero
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4));
    for (const q of team) {
      if (gone(q)) continue;
      ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 14;
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 84); g.addColorStop(0, rgba(L.c, 0.4 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 84, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, 80, 0, TAU); ctx.stroke(); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 66, 0, TAU); ctx.stroke();
      ctx.rotate(T * 0.8); ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath();   // a little mountain-peak glyph
      ctx.lineWidth = 4; ctx.moveTo(-46, 18); ctx.lineTo(-18, -26); ctx.lineTo(0, 0); ctx.lineTo(18, -34); ctx.lineTo(46, 18); ctx.stroke();
      ctx.restore();
    }
  }, render(e, ctx, w) {   // a soft shield aura + rising motes on each
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.4));
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const q of team) {
      if (gone(q)) continue; const h = (q.height || 100) * (q.scaleK || 1);
      glow(ctx, q.x, q.y - h * 0.5, h * 0.95, L.c, 0.4 * k);
      ctx.strokeStyle = rgba(L.c2, 0.45 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(q.x, q.y - h * 0.5, h * 0.45, h * 0.62, 0, 0, TAU); ctx.stroke();   // a shield shell
      for (let i = 0; i < 7; i++) { const u = (T * 0.8 + i * 0.143) % 1; glow(ctx, q.x + Math.sin(i * 2 + T) * h * 0.4, q.y - u * h * 1.1, 9, L.c2, Math.sin(u * Math.PI) * k); }
    }
    ctx.restore();
  } });
  return run;
}

// ================================================================================================== ult: Spear Volley
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, X0 = p.x, Y0 = p.y;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'SPEAR VOLLEY', L.c2); shout(p, 'volley', 1, 1.6, true);
  sfx(world, 'holy', X0, { pitch: 1.1, vol: 0.5 }); sfx(world, 'whoosh', X0, { pitch: 0.8, vol: 0.6 });
  const run = { hits: 0, stunned: 0, hitBy: b.n ? Array.from({ length: b.n }, () => new Set()) : [] };
  const lanes = Array.from({ length: b.n }, (_, i) => (i - (b.n - 1) / 2) * b.spread);   // side offsets, a straight battle line
  const spd = b.len / b.travel;
  spawnEffect(world, { x: X0, y: Y0, life: b.delay + b.travel + 0.5, topLayer: true, update(e, w) {
    const t2 = e.t - b.delay; if (t2 < 0 || t2 > b.travel) return;
    const d = t2 * spd;
    for (let i = 0; i < lanes.length; i++) {
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || run.hitBy[i].has(t)) continue;   // AREA spear-line sweep
        const rx = t.x - X0, ry = (t.y - Y0) / SQ, along = rx * ux + ry * uy, side = rx * nx + ry * ny;
        if (along < 0 || along > d || Math.abs(side - lanes[i]) > b.w) continue;
        run.hitBy[i].add(t);
        const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.12, knockback: 25, kx: ux, ky: uy, aoe: true });
        if (dd > 0) run.hits++;
        if (live(t)) { stunHard(w, t, t.boss ? b.bossStun : b.stun); run.stunned++; }
        impactFx(w, t.x, hy(t), L.c, 1); w.particles.burst('spark', t.x, hy(t), 12, { colors: [WHITE, L.c2, L.c], speed: 2 });
      }
    }
  }, top(e, ctx, w) {   // first the 5 spears gather glowing in a row beside him, then they fly forward together
    const h = (p.height || 108) * (p.scaleK || 1), cy = -h * 0.5, l = 150;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lanes.length; i++) {
      const sx = nx * lanes[i], sy = ny * lanes[i] * SQ;
      let d, k;
      if (e.t < b.delay) { d = 30 - 20 * (1 - e.t / b.delay); k = Math.min(1, e.t / (b.delay * 0.6)); }
      else { const t2 = e.t - b.delay; d = 30 + t2 * spd; k = t2 > b.travel ? Math.max(0, 1 - (t2 - b.travel) / 0.4) : 1; }
      const x = X0 + sx + ux * d, y = Y0 + sy + uy * d * SQ + cy;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(uy * SQ, ux)); spear(ctx, l, k, L); ctx.restore();
    }
    ctx.restore();
  }, ground(e, ctx) {   // five glowing lane lines on the ground
    const t2 = e.t - b.delay; if (t2 < 0) return;
    const d = Math.min(b.len, t2 * spd), k = t2 > b.travel ? Math.max(0, 1 - (t2 - b.travel) / 0.5) : 1;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 10; ctx.lineCap = 'round';
    for (const o of lanes) { const x0 = X0 + nx * o, y0 = Y0 + ny * o * SQ; ctx.strokeStyle = rgba(L.c, 0.45 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + ux * d, y0 + uy * d * SQ); ctx.stroke(); }
    ctx.restore();
  }, lights(e, Lt) { const t2 = Math.max(0, e.t - b.delay), d = Math.min(b.len, t2 * spd); Lt.add(X0 + ux * d, Y0 - 50, 300, { color: L.c, intensity: 0.8, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_DENGAI = {
  dengai_skill: { cast: skill },
  dengai_ult: { cast: ult },
};
