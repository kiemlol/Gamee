// DIAN WEI (C013, class swordman, code SW; MyTeam Warlords 2026-10-24). Art = c013_dianwei #2 (assets/src/shu8).
// User kit: "สกิลบัฟหมู่เพิ่มพลังป้องกัน 10% เพิ่มค่า block 20 หน่วย เพิ่มเลือด 1% ทุกๆ3 วินาที สกิลนาน 12 วิ อัลติ ฟันไปที่ตัวเป้าซ้ำๆ
// 3 ครั้ง ฟันครั้งแรกจะติด stun ทันที เพิ่มความแรงด้วยค่า str".
//   basic           swordman_basic (Sword Slash), his own basic stats
//   dianwei_skill   Iron Guard     every ally within r (him included) for `dur` s: +def DEF / M.DEF (the shared
//                                  _cfUntil / _cfAmt hook in combat.js), `block` BLOCK = block % chance that a hit does
//                                  0 damage (combat.js reads _dwBlockUntil / _dwBlock), and healPct of max HP every
//                                  `tick` s
//   dianwei_ult     Triple Cleave  dashes to the aimed foe (within `reach`) and cleaves it `hits` times `gap` s apart:
//                                  each hit base + perStr x STR (p.cs.str, flatPower: no ATK curve / DEF on top, crits
//                                  still apply); the FIRST hit stuns it for `stun` s on the spot
// Looks (user 2026-10-24: "ออกแบบสกิลเตียนอุยใหม่หมด ... อย่างละ 3 แบบ สกิลต้องเรืองแสงสวยๆ"): stats.skill.style / stats.ult.style
//   skill  a  Iron Bastion   a glowing gold tower-shield emblem floats over each ally, iron plates orbit the feet
//          b  Tiger Guard    an orange tiger-spirit aura: flame tongues + claw rings rising around each ally
//          c  Bronze Bell    a translucent bronze war-bell dome rings over each ally with ripple waves
//   ult    a  Blood Crescent three huge glowing crimson crescents, one per hit, with ember sparks
//          b  Tiger Fang     three blazing orange claw slashes; the first hit flashes a tiger head (the stun)
//          c  Thunder Cleave three blue-white lightning cleaves with crackling arcs and a shock ring
import { spawnEffect } from './entity.js';
import { dealDamage, heal, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Triple Cleave damage per hit before crits: base + perStr x his current STR (user formula). */
export function cleaveDamage(p) { const u = S(p).ult; return u.base + u.perStr * ((p.cs && p.cs.str) || 0); }

// ---------------------------------------------------------------- Iron Guard looks (one guarded ally a, fade k)
function shieldPath(ctx, x, y, w, h) {
  ctx.beginPath(); ctx.moveTo(x - w, y - h); ctx.lineTo(x + w, y - h); ctx.lineTo(x + w, y + h * 0.2);
  ctx.quadraticCurveTo(x + w * 0.9, y + h * 0.8, x, y + h); ctx.quadraticCurveTo(x - w * 0.9, y + h * 0.8, x - w, y + h * 0.2); ctx.closePath();
}
const GUARD = {
  a: {   // Iron Bastion
    ground(ctx, a, k, t) {
      ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 80, '#ffb030', 0.55 * k);
      ctx.strokeStyle = rgba('#ffd060', 0.95 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.stroke();
      for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + t * 1.1; ctx.save(); ctx.translate(Math.cos(q) * 44, Math.sin(q) * 44); ctx.rotate(q); ctx.fillStyle = rgba('#a8c0e8', 0.95 * k); ctx.fillRect(-7, -5, 14, 10); ctx.restore(); }
      ctx.restore();
    },
    top(ctx, a, k, t, h) {
      const y = a.y - h * 1.15 + Math.sin(t * 2.5) * 4;
      glow(ctx, a.x, y, 70, '#ff9a20', 0.85 * k);
      ctx.fillStyle = rgba('#ffb030', 0.8 * k); shieldPath(ctx, a.x, y, 22, 28); ctx.fill();
      ctx.strokeStyle = rgba('#fff0b0', 1 * k); ctx.lineWidth = 4; shieldPath(ctx, a.x, y, 22, 28); ctx.stroke();
      glow(ctx, a.x, y - 2, 10, '#ffffff', 0.9 * k);
      const g = ctx.createRadialGradient(a.x, a.y - h * 0.5, h * 0.2, a.x, a.y - h * 0.5, h * 0.62); g.addColorStop(0, rgba('#ffb030', 0)); g.addColorStop(1, rgba('#ffb030', 0.45 * k)); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(a.x, a.y - h * 0.5, h * 0.44, h * 0.62, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#ffd060', 0.9 * k); ctx.lineWidth = 3; ctx.stroke();
    },
  },
  b: {   // Tiger Guard
    ground(ctx, a, k, t) {
      ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 84, '#ff6a1a', 0.6 * k);
      for (let i = 0; i < 3; i++) { const r = 30 + i * 12, q = t * (2 - i * 0.5); ctx.strokeStyle = rgba(i ? '#ff8a2a' : '#ffd060', 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, q, q + 1.6); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r, q + Math.PI, q + Math.PI + 1.6); ctx.stroke(); }
      ctx.restore();
    },
    top(ctx, a, k, t, h) {
      for (let i = 0; i < 9; i++) {   // flame tongues licking upward around the body
        const q = (t * 1.3 + i / 9) % 1, side = i % 2 ? 1 : -1, x = a.x + side * (h * 0.3 + Math.sin(i * 1.7 + t * 3) * 6), y = a.y - q * h * 1.05;
        glow(ctx, x, y, 22 * (1 - q) + 8, q < 0.5 ? '#ffb030' : '#ff5a1a', 1 * Math.sin(q * Math.PI) * k);
      }
      glow(ctx, a.x, a.y - h * 0.5, h * 0.75, '#ff6a1a', 0.5 * k);
      for (let i = 0; i < 3; i++) { const q = (t * 0.9 + i / 3) % 1; ctx.strokeStyle = rgba('#ffd060', 0.9 * Math.sin(q * Math.PI) * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(a.x, a.y - q * h * 1.1, h * 0.4, h * 0.13, 0, 0, TAU); ctx.stroke(); }
    },
  },
  c: {   // Bronze Bell
    ground(ctx, a, k, t) {
      ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 80, '#d8a040', 0.5 * k);
      for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; ctx.strokeStyle = rgba('#ffe0a0', 0.85 * (1 - q) * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 30 + q * 50, 0, TAU); ctx.stroke(); }
      ctx.restore();
    },
    top(ctx, a, k, t, h) {
      const cy = a.y - h * 0.55, w = h * 0.5;
      const g = ctx.createLinearGradient(0, cy - h * 0.6, 0, a.y); g.addColorStop(0, rgba('#ffd890', 0.75 * k)); g.addColorStop(1, rgba('#d8902a', 0.3 * k));
      ctx.fillStyle = g; ctx.beginPath();   // bell silhouette: dome top, flared rim at the feet
      ctx.moveTo(a.x - w, a.y); ctx.quadraticCurveTo(a.x - w * 0.8, cy, a.x - w * 0.55, cy - h * 0.35);
      ctx.quadraticCurveTo(a.x, cy - h * 0.75, a.x + w * 0.55, cy - h * 0.35); ctx.quadraticCurveTo(a.x + w * 0.8, cy, a.x + w, a.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba('#fff0c0', 0.85 * k); ctx.lineWidth = 2.5; ctx.stroke();
      glow(ctx, a.x, cy - h * 0.6, 26, '#ffffff', 0.9 * k); glow(ctx, a.x, a.y - h * 0.4, h * 0.6, '#ffb030', 0.35 * k);
    },
  },
};

// ---------------------------------------------------------------- Triple Cleave looks (one hit i on target f)
const CLEAVE = {
  a: { cols: ['#ff2a3a', '#ff8a6a', '#ffffff'], draw(ctx, x, y, ang, q, k, i) {   // Blood Crescent
    const r = 70 + i * 10, sweep = 2.2, a0 = ang - sweep / 2 + q * 0.4;
    glow(ctx, x, y, r * 1.1, '#ff2a3a', 0.45 * k);
    for (let j = 0; j < 3; j++) { ctx.strokeStyle = rgba(['#ff1a2a', '#ff6a5a', '#ffffff'][j], (0.95 - j * 0.15) * k); ctx.lineWidth = [16, 8, 3][j]; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, r - j * 2, a0, a0 + sweep * Math.min(1, q * 3)); ctx.stroke(); }
  } },
  b: { cols: ['#ff8a1a', '#ffd060', '#ffffff'], draw(ctx, x, y, ang, q, k, i) {   // Tiger Fang
    glow(ctx, x, y, 80, '#ff7a1a', 0.5 * k);
    for (let j = 0; j < 3; j++) {
      const off = (j - 1) * 16, L = 90 * Math.min(1, q * 3);
      const dx = Math.cos(ang + 0.9), dy = Math.sin(ang + 0.9), nx = -dy, ny = dx;
      ctx.strokeStyle = rgba('#ffb030', 0.95 * k); ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - dx * 45 + nx * off, y - dy * 45 + ny * off); ctx.lineTo(x - dx * 45 + dx * L + nx * off, y - dy * 45 + dy * L + ny * off); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.9 * k); ctx.lineWidth = 3; ctx.stroke();
    }
    if (i === 0) {   // the stun: a roaring tiger head flash
      const s = 1 + q * 0.6; glow(ctx, x, y - 70, 50 * s, '#ffb030', 0.7 * k * (1 - q));
      ctx.strokeStyle = rgba('#fff0c0', 0.9 * k * (1 - q)); ctx.lineWidth = 3; ctx.beginPath();
      ctx.arc(x, y - 70, 22 * s, 0, TAU); ctx.moveTo(x - 20 * s, y - 88 * s + 18); ctx.lineTo(x - 12 * s, y - 100 * s + 30); ctx.moveTo(x + 20 * s, y - 88 * s + 18); ctx.lineTo(x + 12 * s, y - 100 * s + 30); ctx.stroke();
    }
  } },
  c: { cols: ['#6ac8ff', '#c8f0ff', '#ffffff'], draw(ctx, x, y, ang, q, k, i) {   // Thunder Cleave
    glow(ctx, x, y, 90, '#4aa8ff', 0.55 * k);
    const dx = Math.cos(ang + 0.6), dy = Math.sin(ang + 0.6), L = 110 * Math.min(1, q * 3);
    for (let j = 0; j < 2; j++) {
      ctx.strokeStyle = rgba(j ? '#ffffff' : '#6ac8ff', 0.95 * k); ctx.lineWidth = j ? 3 : 10; ctx.lineCap = 'round'; ctx.beginPath();
      for (let s = 0; s <= 8; s++) { const u = s / 8, jit = (s % 2 ? 1 : -1) * (s && s < 8 ? 8 : 0); ctx[s ? 'lineTo' : 'moveTo'](x - dx * 55 + dx * L * u - dy * jit, y - dy * 55 + dy * L * u + dx * jit); }
      ctx.stroke();
    }
    ctx.strokeStyle = rgba('#c8f0ff', 0.8 * k * (1 - q)); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y + 40, 30 + q * 70, (30 + q * 70) * 0.4, 0, 0, TAU); ctx.stroke();
  } },
};

export const ABILITIES_DIANWEI = {
  dianwei_skill: { cast(world, p) {
    const b = S(p).skill, until = world.time + b.dur, got = [], look = GUARD[b.style] || GUARD.a;
    for (const a of new Set(alliesOf(world))) {
      if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      a._cfAmt = Math.max(a._cfUntil > world.time ? a._cfAmt || 0 : 0, b.def); a._cfUntil = Math.max(a._cfUntil || 0, until);   // (shares Nils's campfire DEF hook)
      a._dwBlock = Math.max(a._dwBlockUntil > world.time ? a._dwBlock || 0 : 0, b.block); a._dwBlockUntil = Math.max(a._dwBlockUntil || 0, until);
      a._dwGuardUntil = until; got.push(a);
      floatLabel(world, a, 'IRON GUARD', '#ffd27a');
    }
    p._dwSkill = { got, heals: 0 };
    world.fx.ring(p.x, p.y, 20, b.r * 0.55, b.style === 'b' ? '#ff8a2a' : '#ffd27a', 0.5, 12);
    world.particles.burst('spark', p.x, p.y - 50, 26, { colors: ['#ffd27a', '#ffb030', '#ffffff'], speed: 1.4 });
    sfx(world, 'blessing', p.x, { vol: 0.5, pitch: 0.8 });
    shout(p, 'guard', 0.8, 1.5, true);
    let next = b.tick;
    const fade = (a, e) => Math.min(1, e.t * 4) * Math.min(1, (a._dwGuardUntil - world.time) * 2);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { got }, update(e) {
      // healPct of max HP every `tick` s for every ally still under the guard
      while (e.t >= next - 1e-6 && next <= b.dur + 1e-6) {
        next += b.tick;
        for (const a of e.data.got) {
          if (gone(a) || !(a._dwGuardUntil > world.time - 1e-6)) continue;
          heal(world, a, Math.max(1, Math.round(a.maxHp * b.healPct)), p); p._dwSkill.heals++;
        }
      }
    }, ground(e, ctx) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const a of e.data.got) if (!gone(a) && a._dwGuardUntil > world.time) look.ground(ctx, a, fade(a, e), e.t);
      ctx.restore();
    }, top(e, ctx) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const a of e.data.got) if (!gone(a) && a._dwGuardUntil > world.time) look.top(ctx, a, fade(a, e), e.t, a.height || 100);
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 40, 200, { color: '#ffd27a', intensity: 0.35, glow: 0.2 }); } });
  } },

  dianwei_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = CLEAVE[b.style] || CLEAVE.a;
    const ax = aim && aim.x != null ? aim.x : p.x + Math.cos(aim.angle || 0) * 200, ay = aim && aim.y != null ? aim.y : p.y + Math.sin(aim.angle || 0) * 150;
    // the target: the foe nearest the aim point within reach of him
    let tgt = null, best = Infinity;
    for (const o of targetsFor(world, p.team || 'player')) {
      if (!live(o) || Math.hypot(o.x - p.x, o.y - p.y) > b.reach) continue;
      const d = Math.hypot(o.x - ax, o.y - ay);
      if (d < best) { best = d; tgt = o; }
    }
    const run = { target: tgt, hits: 0, stunned: false, dmg: [] };
    floatLabel(world, p, 'TRIPLE CLEAVE', look.cols[0]); shout(p, 'cleave', 0.9, 1.5, true);
    if (!tgt) return run;
    // dash beside the target (on the side he comes from), a glowing streak along the dash
    const side = tgt.x >= p.x ? -1 : 1, fx0 = p.x, fy0 = p.y;
    p.x = tgt.x + side * ((tgt.radius || 30) + 40); p.y = tgt.y; p.facing = -side;
    spawnEffect(world, { x: p.x, y: p.y, life: 0.3, topLayer: true, top(e, ctx) {
      const k = 1 - e.t / 0.3; ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(fx0, fy0, p.x, p.y); g.addColorStop(0, rgba(look.cols[0], 0)); g.addColorStop(1, rgba(look.cols[1], 0.8 * k));
      ctx.strokeStyle = g; ctx.lineWidth = 18 * k; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(fx0, fy0 - 45); ctx.lineTo(p.x, p.y - 45); ctx.stroke(); ctx.restore();
    } });
    p.casting = Math.max(p.casting || 0, b.gap * b.hits + 0.1);
    for (let i = 0; i < b.hits; i++) {
      spawnEffect(world, { x: tgt.x, y: tgt.y, life: i * b.gap + 0.01, end(e, w) {
        if (!live(tgt) || gone(p)) return;
        const first = i === 0, dmg = cleaveDamage(p) * (i === b.hits - 1 ? b.lastMul || 1 : 1);
        const done = dealDamage(w, tgt, dmg, { source: p, kind: 'phys', isUlt: true, flatPower: true, heavy: true, knockback: i === b.hits - 1 ? b.knockback : 0, color: look.cols[0], stun: first ? b.stun : 0 });
        run.hits++; run.dmg.push(typeof done === 'number' ? done : 0);
        if (first && tgt.status && tgt.status.stun > 0) run.stunned = true;
        const ang = (p.facing > 0 ? 0 : Math.PI) + (i - 1) * 0.7, hx = tgt.x, hy = tgt.y - (tgt.height || 80) * 0.5;
        spawnEffect(w, { x: hx, y: hy, life: 0.35, topLayer: true, top(e2, ctx) {
          const q = e2.t / 0.35; ctx.save(); ctx.globalCompositeOperation = 'lighter'; look.draw(ctx, hx, hy, ang, q, 1 - q * q, i); ctx.restore();
        } });
        w.particles.burst('spark', hx, hy, first ? 22 : 14, { colors: look.cols, speed: 1.8 });
        impactFx(w, hx, hy, look.cols[0], first ? 1.8 : 1.3);
        sfx(w, 'slash', tgt.x, { vol: 0.6, pitch: 0.8 + i * 0.1 });
        w.shake(first ? 6 : 4, 0.15);
        p.poseF = i % 2 ? 2 : 3; p.poseT = b.gap;   // pose frames 0..3 (idle, run, wind-up, strike): strike / wind-up / strike
      } });
    }
    return run;
  } },
};
