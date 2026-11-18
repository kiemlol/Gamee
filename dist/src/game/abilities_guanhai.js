// GUAN HAI (C139, class swordman, code SW; MyTeam Warlords 2026-10-24). Art = Yellow Turban bandit design yt_bandit_m #1.
// User kit: "มีสกิลบัฟเพิ่มพลังโจมตีกายภาพตัวเองและเพื่อน 20% อัลติฟันรุนแรงไปที่ 1 เป้าหมาย".
//   basic           swordman_basic (Sabre Slash), his own basic stats
//   guanhai_skill   Turban War Cry   every ally within r (him included) deals +atk PHYSICAL damage for `dur` s
//                                    (combat.js reads _ghAtkUntil / _ghAtk, magic hits are not raised)
//   guanhai_ult     Rebel Executioner  leaps to the aimed foe (within `reach`) and brings the sabre down in ONE huge cut:
//                                    base + perStr x STR damage (flatPower, crits apply), a short stun and a knockback
// Looks (stats.skill.style / stats.ult.style, 3 each to pick from):
//   skill  a  Yellow Banner   a glowing yellow war-banner aura: cloth ribbons whirling up around each ally, gold rings
//          b  Blood Oath      crimson flame halo with rising embers and a red sabre sigil over each ally
//          c  Heaven's Mandate  a white-gold sky pillar on each ally with Taoist talisman squares orbiting
//   ult    a  Golden Guillotine  a giant falling golden crescent with a shock ring and gold sparks
//          b  Crimson Rend    a huge blood-red X cut that tears the ground with ember cracks
//          c  Thunder Chop    a blue lightning blade bolt that drops from above with a crackling burst
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
/** Rebel Executioner damage before crits: base + perStr x his current STR. */
export function chopDamage(p) { const u = S(p).ult; return u.base + u.perStr * ((p.cs && p.cs.str) || 0); }

// ---------------------------------------------------------------- War Cry looks (one buffed ally a, fade k, time t, height h)
const CRY = {
  a: { col: '#ffd23f', ground(ctx, a, k, t) {   // Yellow Banner
    ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
    glow(ctx, 0, 0, 86, '#ffc020', 0.6 * k);
    for (let i = 0; i < 2; i++) { ctx.strokeStyle = rgba(i ? '#fff0a0' : '#ffc020', 0.9 * k); ctx.lineWidth = i ? 2 : 5; ctx.beginPath(); ctx.arc(0, 0, 40 + i * 10, t * 1.5, t * 1.5 + TAU * 0.8); ctx.stroke(); }
    ctx.restore();
  }, top(ctx, a, k, t, h) {
    for (let i = 0; i < 4; i++) {   // yellow cloth ribbons spiralling up
      ctx.strokeStyle = rgba(i % 2 ? '#fff0a0' : '#ffc020', 0.9 * k); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath();
      for (let s = 0; s <= 12; s++) { const u = s / 12, q = t * 3 + i * TAU / 4 + u * 4, x = a.x + Math.cos(q) * h * 0.38, y = a.y - u * h * 1.15 + Math.sin(q) * 6; ctx[s ? 'lineTo' : 'moveTo'](x, y); }
      ctx.stroke();
    }
    glow(ctx, a.x, a.y - h * 0.55, h * 0.8, '#ffc020', 0.45 * k);
    glow(ctx, a.x, a.y - h * 1.2, 22, '#ffffff', 0.8 * k);
  } },
  b: { col: '#ff4a3a', ground(ctx, a, k) {   // Blood Oath
    ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ); glow(ctx, 0, 0, 90, '#ff2a2a', 0.65 * k);
    ctx.strokeStyle = rgba('#ff6a4a', 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 46, 0, TAU); ctx.stroke(); ctx.restore();
  }, top(ctx, a, k, t, h) {
    glow(ctx, a.x, a.y - h * 0.5, h * 0.85, '#ff2a2a', 0.5 * k);
    for (let i = 0; i < 10; i++) { const q = (t * 1.2 + i / 10) % 1, x = a.x + Math.sin(i * 2.3 + t * 2) * h * 0.4; glow(ctx, x, a.y - q * h * 1.3, 10 * (1 - q) + 4, q < 0.5 ? '#ffb030' : '#ff3a2a', Math.sin(q * Math.PI) * k); }
    const y = a.y - h * 1.25 + Math.sin(t * 3) * 4;   // red sabre sigil
    ctx.strokeStyle = rgba('#ff6a4a', 0.95 * k); ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(a.x - 10, y + 14, 22, -1.9, -0.5); ctx.stroke();
    glow(ctx, a.x, y, 26, '#ffffff', 0.7 * k);
  } },
  c: { col: '#fff3c0', ground(ctx, a, k, t) {   // Heaven's Mandate
    ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ); glow(ctx, 0, 0, 80, '#fff0b0', 0.55 * k);
    ctx.strokeStyle = rgba('#fff8d8', 0.9 * k); ctx.lineWidth = 3; for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + t * 0.8; ctx.beginPath(); ctx.moveTo(Math.cos(q) * 30, Math.sin(q) * 30); ctx.lineTo(Math.cos(q) * 52, Math.sin(q) * 52); ctx.stroke(); }
    ctx.restore();
  }, top(ctx, a, k, t, h) {
    const g = ctx.createLinearGradient(0, a.y - h * 1.6, 0, a.y); g.addColorStop(0, rgba('#ffffff', 0)); g.addColorStop(1, rgba('#fff0a0', 0.55 * k));
    ctx.fillStyle = g; ctx.fillRect(a.x - h * 0.28, a.y - h * 1.6, h * 0.56, h * 1.6);
    for (let i = 0; i < 4; i++) {   // talisman squares orbiting
      const q = t * 2 + i * TAU / 4, x = a.x + Math.cos(q) * h * 0.45, y = a.y - h * 0.6 + Math.sin(q) * 10;
      ctx.fillStyle = rgba('#ffe060', 0.9 * k); ctx.fillRect(x - 6, y - 10, 12, 20); ctx.strokeStyle = rgba('#c03020', 0.9 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7); ctx.stroke();
    }
    glow(ctx, a.x, a.y - h * 0.6, h * 0.7, '#fff0b0', 0.4 * k);
  } },
};

// ---------------------------------------------------------------- Executioner looks (impact at x, y; q 0..1 progress, k fade)
const CHOP = {
  a: { cols: ['#ffd23f', '#fff0a0', '#ffffff'], draw(ctx, x, y, q, k) {   // Golden Guillotine
    const fall = Math.min(1, q * 4), cy = y - 160 + fall * 160;
    glow(ctx, x, cy, 150, '#ffc020', 0.6 * k);
    for (let j = 0; j < 3; j++) { ctx.strokeStyle = rgba(['#ffb020', '#fff0a0', '#ffffff'][j], (0.95 - j * 0.1) * k); ctx.lineWidth = [22, 10, 4][j]; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, cy - 40, 120, 0.35, Math.PI - 0.35); ctx.stroke(); }
    if (fall >= 1) { const r = 40 + q * 220; ctx.strokeStyle = rgba('#fff0a0', 0.9 * k); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(x, y + 40, r, r * 0.4, 0, 0, TAU); ctx.stroke(); }
  } },
  b: { cols: ['#ff2a2a', '#ff8a4a', '#ffffff'], draw(ctx, x, y, q, k) {   // Crimson Rend
    const L = 150 * Math.min(1, q * 3); glow(ctx, x, y, 160, '#ff1a1a', 0.6 * k);
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { ctx.strokeStyle = rgba(['#ff1a1a', '#ff7a4a', '#ffffff'][j], (0.95 - j * 0.1) * k); ctx.lineWidth = [20, 9, 3][j]; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - L * 0.7, y - s * L * 0.7); ctx.lineTo(x + L * 0.7, y + s * L * 0.7); ctx.stroke(); }
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3, r = 30 + q * 120; ctx.strokeStyle = rgba('#ffb030', 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y + 60); ctx.lineTo(x + Math.cos(a) * r, y + 60 + Math.sin(a) * r * 0.4); ctx.stroke(); }
  } },
  c: { cols: ['#6ac8ff', '#c8f0ff', '#ffffff'], draw(ctx, x, y, q, k) {   // Thunder Chop
    const f = Math.min(1, q * 4), top = y - 320;
    glow(ctx, x, y, 170, '#4aa8ff', 0.6 * k);
    for (let j = 0; j < 2; j++) { ctx.strokeStyle = rgba(j ? '#ffffff' : '#6ac8ff', 0.95 * k); ctx.lineWidth = j ? 4 : 14; ctx.lineCap = 'round'; ctx.beginPath();
      for (let s = 0; s <= 10; s++) { const u = s / 10 * f, jit = (s % 2 ? 1 : -1) * (s && s < 10 ? 16 : 0); ctx[s ? 'lineTo' : 'moveTo'](x + jit, top + (y - top) * u); } ctx.stroke(); }
    if (f >= 1) for (let i = 0; i < 8; i++) { const a = i * TAU / 8, r = 30 + q * 150; ctx.strokeStyle = rgba('#c8f0ff', 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5); ctx.stroke(); }
  } },
};

export const ABILITIES_GUANHAI = {
  guanhai_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur, got = [], look = CRY[b.style] || CRY.a;
    for (const a of new Set(alliesOf(world))) {
      if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      a._ghAtk = Math.max(a._ghAtkUntil > world.time ? a._ghAtk || 0 : 0, b.atk); a._ghAtkUntil = Math.max(a._ghAtkUntil || 0, until);
      got.push(a); floatLabel(world, a, `ATK +${Math.round(b.atk * 100)}%`, look.col);
    }
    world.fx.ring(p.x, p.y, 20, b.r * 0.55, look.col, 0.5, 12);
    world.particles.burst('spark', p.x, p.y - 50, 26, { colors: [look.col, '#ffffff'], speed: 1.4 });
    sfx(world, 'blessing', p.x, { vol: 0.55, pitch: 0.9 }); shout(p, 'cry', 0.8, 1.5, true);
    const fade = (a, e) => Math.min(1, e.t * 4) * Math.min(1, (a._ghAtkUntil - world.time) * 2);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { got },
      ground(e, ctx) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const a of e.data.got) if (!gone(a) && a._ghAtkUntil > world.time) look.ground(ctx, a, fade(a, e), e.t); ctx.restore(); },
      top(e, ctx) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const a of e.data.got) if (!gone(a) && a._ghAtkUntil > world.time) look.top(ctx, a, fade(a, e), e.t, a.height || 100); ctx.restore(); },
      lights(e, L) { L.add(p.x, p.y - 40, 200, { color: look.col, intensity: 0.35, glow: 0.2 }); } });
    return { got };
  } },

  guanhai_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = CHOP[b.style] || CHOP.a;
    const ax = aim && aim.x != null ? aim.x : p.x + 200, ay = aim && aim.y != null ? aim.y : p.y;
    let tgt = null, best = Infinity;
    for (const o of targetsFor(world, p.team || 'player')) {
      if (!live(o) || Math.hypot(o.x - p.x, o.y - p.y) > b.reach) continue;
      const d = Math.hypot(o.x - ax, o.y - ay); if (d < best) { best = d; tgt = o; }
    }
    const run = { target: tgt, dmg: 0 };
    floatLabel(world, p, 'EXECUTIONER', look.cols[0]); shout(p, 'chop', 0.9, 1.5, true);
    if (!tgt) return run;
    const side = tgt.x >= p.x ? -1 : 1;
    p.x = tgt.x + side * ((tgt.radius || 30) + 45); p.y = tgt.y; p.facing = -side;
    p.casting = Math.max(p.casting || 0, b.delay + 0.15); p.poseF = 2; p.poseT = b.delay;
    spawnEffect(world, { x: tgt.x, y: tgt.y, life: b.delay, end(e, w) {
      if (!live(tgt) || gone(p)) return;
      p.poseF = 3; p.poseT = 0.35;
      const done = dealDamage(w, tgt, chopDamage(p), { source: p, kind: 'phys', isUlt: true, flatPower: true, heavy: true, knockback: b.knockback, color: look.cols[0], stun: b.stun });
      run.dmg = typeof done === 'number' ? done : 0;
      const hx = tgt.x, hy = tgt.y - (tgt.height || 80) * 0.5;
      spawnEffect(w, { x: hx, y: hy, life: 0.5, topLayer: true, top(e2, ctx) { const q = e2.t / 0.5; ctx.save(); ctx.globalCompositeOperation = 'lighter'; look.draw(ctx, hx, hy, q, 1 - q * q); ctx.restore(); } });
      w.particles.burst('spark', hx, hy, 34, { colors: look.cols, speed: 2.2 });
      w.shake(14, 0.35); w.hitstop(0.1); sfx(w, 'hit_heavy', hx, { vol: 0.9, pitch: 0.7 });
    } });
    return run;
  } },
};
