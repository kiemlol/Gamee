// XU ZHU (C012, class swordman, code SW; MyTeam Warlords 2026-10-25). Art = c012_xuzhu2 #3 (assets/src/c012_xuzhu2/install_xz_hero.py).
// User kit: "สกิล หมุนลูกตุ้มด้วยแสงสีน้ำเงินเรืองแสงสวยๆ อัลติเป็นพาลูกตุ้มโจมตีแนวยาวทำให้ศัตรู stun 100% 3 วิ / มีสัตว์เลี้ยงเป็นนกตัวสีขาว คอยช่วยยิง".
//   basic          swordman_basic (Mace Swing), his own basic stats
//   xuzhu_skill    Azure Whirl     spins the glowing mace for `dur` s: every `tick` s it hits every foe within r for dmg (x the hero
//                                  page Damage like a basic hit), the last spin knocks them back
//   xuzhu_ult      Tiger Lane      a spirit tiger runs ahead along the aimed line (len x width) and he charges after it: every foe
//                                  in the lane takes dmg and is STUNNED for `stun` s - always (100%: no ccResist cut, bosses too)
// Looks (user 2026-10-25: "ทำสกิลให้เลือก 5 แบบ ... สกิล หมายถึง effect vfx ในเกม"): stats.skill.style / stats.ult.style
//   skill  a  Azure Whirlwind  swirling blue light ribbons round him + ice-blue sparks
//          b  Mace Orbit       three glowing ghost maces orbit on a blue ring
//          c  Thunder Spin     crackling blue lightning ring with arcs
//          d  Triple Rings     three stacked glowing rings rising round his body
//          e  Blue Vortex      a blue tornado spiral over him, light sucked inward
//   ult    a  Spirit Tiger     a glowing blue tiger runs down the lane
//          b  Earth Split      a glowing blue crack races down the lane
//          c  Comet Lane       a blue shockwave lane bursts forward
//          d  Thunder Road     blue lightning pillars burst in a row
//          e  Tiger Claws      three blue claw streaks rake down the lane
// Pet (user: "มีสัตว์เลี้ยงเป็นนกตัวสีขาว คอยช่วยยิง"; pet = the kit passive): SNOWFEATHER, a little white hawk (COMPANION_KINDS.whitebird,
//   art pets/xz_bird_0..4 = idle, flap A, flap B, shoot, knocked out) flies at his shoulder and every `rate` s shoots a glowing white
//   feather at the nearest foe within `range` (dmg, like the other pets: proc hit). It never takes hits (untargetable).
import { Entity, spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { COMPANION_KINDS } from './companion.js';
import { impactFx, sfx, floatLabel } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5;
const BLUE = '#1e90ff', ICE = '#7fd4ff', DEEP = '#1450c8', GOLD = '#ffd25a';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes

/** Neon look for every stroke of the kit: a wide soft blue halo (shadow blur) under the bright line. */
function neon(ctx) { ctx.globalCompositeOperation = 'source-over'; ctx.shadowColor = '#3aa0ff'; ctx.shadowBlur = 22; ctx.lineJoin = 'round'; }

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}

// ---------------------------------------------------------------- Azure Whirl looks (hero p, fade k, time t, height h, radius r)
const SPIN = {
  a: {   // Azure Whirlwind
    ground(ctx, p, k, t, r) {
      ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, r * 1.1, BLUE, 0.55 * k);
      for (let i = 0; i < 4; i++) { const q = t * 9 + i * TAU / 4; ctx.strokeStyle = rgba(i % 2 ? ICE : BLUE, 0.9 * k); ctx.lineWidth = 16 - i * 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, r * (0.7 + i * 0.08), q, q + 1.9); ctx.stroke(); }
      ctx.restore();
    },
    top(ctx, p, k, t, h, r) {
      for (let j = 0; j < 3; j++) {
        const y = p.y - h * (0.25 + j * 0.22);
        ctx.save(); ctx.translate(p.x, y); ctx.scale(1, 0.35);
        const q = t * (10 - j) + j * 2;
        ctx.strokeStyle = rgba(j === 1 ? '#ffffff' : ICE, 0.85 * k); ctx.lineWidth = 11.2 - j; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, r * (0.75 - j * 0.12), q, q + 2.6); ctx.stroke();
        ctx.restore();
      }
      glow(ctx, p.x, p.y - h * 0.45, h * 0.9, BLUE, 0.45 * k);
    },
  },
  b: {   // Mace Orbit
    ground(ctx, p, k, t, r) {
      ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, r, DEEP, 0.5 * k);
      ctx.strokeStyle = rgba(BLUE, 0.9 * k); ctx.lineWidth = 6.4; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(ICE, 0.7 * k); ctx.lineWidth = 3.2; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -t * 120; ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    },
    top(ctx, p, k, t, h, r) {
      for (let i = 0; i < 3; i++) {   // three ghost maces on the orbit, each with a comet tail
        const q = t * 7 + i * TAU / 3;
        for (let s = 5; s >= 0; s--) {
          const qq = q - s * 0.12, x = p.x + Math.cos(qq) * r * 0.8, y = p.y - h * 0.4 + Math.sin(qq) * r * 0.8 * SQ;
          glow(ctx, x, y, 34 - s * 4, s ? BLUE : '#ffffff', (s ? 0.5 - s * 0.07 : 0.95) * k);
        }
        const x = p.x + Math.cos(q) * r * 0.8, y = p.y - h * 0.4 + Math.sin(q) * r * 0.8 * SQ;
        const gb = ctx.createRadialGradient(x - 5, y - 5, 2, x, y, 16); gb.addColorStop(0, rgba('#ffffff', k)); gb.addColorStop(0.4, rgba(ICE, k)); gb.addColorStop(1, rgba(BLUE, 0.95 * k));
        ctx.fillStyle = gb; ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(ICE, k); ctx.lineWidth = 4.8; ctx.stroke();
        for (let j = 0; j < 6; j++) { const a = j * TAU / 6 + t * 4; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); ctx.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22); ctx.stroke(); }
      }
    },
  },
  c: {   // Thunder Spin
    ground(ctx, p, k, t, r) {
      ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, r * 1.1, BLUE, 0.6 * k);
      for (let j = 0; j < 2; j++) {
        ctx.strokeStyle = rgba(j ? '#ffffff' : BLUE, 0.95 * k); ctx.lineWidth = j ? 2.5 : 8; ctx.beginPath();
        for (let s = 0; s <= 36; s++) { const a = s * TAU / 36 + t * 3, rr = r * 0.8 + ((s * 7 + Math.floor(t * 20)) % 5 - 2) * 6; ctx[s ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.stroke();
      }
      ctx.restore();
    },
    top(ctx, p, k, t, h, r) {
      glow(ctx, p.x, p.y - h * 0.5, h * 0.8, BLUE, 0.5 * k);
      const n = 4, f = Math.floor(t * 18);
      for (let i = 0; i < n; i++) {   // arcs jumping from his mace to the ring
        const a = i * TAU / n + f * 0.7, x1 = p.x + Math.cos(a) * r * 0.8, y1 = p.y + Math.sin(a) * r * 0.8 * SQ;
        for (let j = 0; j < 2; j++) {
          ctx.strokeStyle = rgba(j ? '#ffffff' : ICE, 0.9 * k); ctx.lineWidth = j ? 1.5 : 4; ctx.beginPath();
          for (let s = 0; s <= 6; s++) { const u = s / 6, jit = s && s < 6 ? (((s + f + i) % 3) - 1) * 14 : 0; ctx[s ? 'lineTo' : 'moveTo'](p.x + (x1 - p.x) * u + jit, p.y - h * 0.45 + (y1 - p.y + h * 0.45) * u - jit * 0.5); }
          ctx.stroke();
        }
      }
    },
  },
  d: {   // Triple Rings
    ground(ctx, p, k, t, r) {
      ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, r, BLUE, 0.5 * k);
      ctx.strokeStyle = rgba(ICE, 0.9 * k); ctx.lineWidth = 4.8; ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, TAU); ctx.stroke();
      ctx.restore();
    },
    top(ctx, p, k, t, h, r) {
      for (let j = 0; j < 3; j++) {
        const q = (t * 0.9 + j / 3) % 1, y = p.y - h * (0.1 + q * 0.95), rr = r * (0.55 + 0.25 * Math.sin(q * Math.PI));
        const a = Math.sin(q * Math.PI) * k;
        glow(ctx, p.x, y, rr * 0.9, BLUE, 0.35 * a);
        ctx.save(); ctx.translate(p.x, y); ctx.scale(1, 0.28);
        ctx.strokeStyle = rgba(BLUE, 0.95 * a); ctx.lineWidth = 19.2; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.95 * a); ctx.lineWidth = 6.4; ctx.stroke();
        ctx.restore();
      }
    },
  },
  e: {   // Blue Vortex
    ground(ctx, p, k, t, r) {
      ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, r * 1.2, DEEP, 0.55 * k);
      for (let i = 0; i < 5; i++) {   // spiral arms pulling inward
        ctx.strokeStyle = rgba(i % 2 ? ICE : BLUE, 0.85 * k); ctx.lineWidth = 6.4; ctx.beginPath();
        for (let s = 0; s <= 20; s++) { const u = s / 20, a = i * TAU / 5 - t * 5 + u * 3.2, rr = r * (1.1 - u * 0.9); ctx[s ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.stroke();
      }
      ctx.restore();
    },
    top(ctx, p, k, t, h, r) {
      for (let j = 0; j < 7; j++) {   // tornado: stacked spinning ellipses, wider at the top
        const u = j / 6, y = p.y - h * (0.2 + u * 1.15), rr = r * (0.25 + u * 0.6), q = t * (8 + j) + j;
        ctx.save(); ctx.translate(p.x + Math.sin(t * 3 + j) * 6, y); ctx.scale(1, 0.3);
        ctx.strokeStyle = rgba(j % 2 ? ICE : BLUE, (0.85 - u * 0.3) * k); ctx.lineWidth = 11.2 - u * 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, rr, q, q + 4.2); ctx.stroke(); ctx.restore();
      }
      glow(ctx, p.x, p.y - h * 0.9, h * 0.9, BLUE, 0.45 * k);
      glow(ctx, p.x, p.y - h * 1.2, 30, '#ffffff', 0.8 * k);
    },
  },
};

// ---------------------------------------------------------------- Tiger Lane looks (lane from (x0,y0) along unit (dx,dy), length L, width W, progress q, fade k)
function tigerShape(ctx, x, y, dir, s, k, t) {   // a glowing running tiger, side view, facing dir (+1 right / -1 left)
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * s, s);
  const leg = Math.sin(t * 22) * 10;
  ctx.fillStyle = rgba(BLUE, 0.55 * k); ctx.strokeStyle = rgba(ICE, 0.95 * k); ctx.lineWidth = 4.8;
  ctx.beginPath(); ctx.ellipse(0, -40, 46, 20, -0.05, 0, TAU); ctx.fill(); ctx.stroke();   // body
  ctx.beginPath(); ctx.arc(48, -52, 18, 0, TAU); ctx.fill(); ctx.stroke();   // head
  ctx.beginPath(); ctx.moveTo(40, -66); ctx.lineTo(44, -78); ctx.lineTo(50, -68); ctx.moveTo(52, -68); ctx.lineTo(58, -78); ctx.lineTo(60, -64); ctx.stroke();   // ears
  ctx.beginPath(); for (const [lx, d] of [[-30, leg], [-18, -leg], [22, -leg], [34, leg]]) { ctx.moveTo(lx, -30); ctx.lineTo(lx + d, 0); } ctx.lineWidth = 11.2; ctx.stroke();   // legs
  ctx.beginPath(); ctx.moveTo(-44, -46); ctx.quadraticCurveTo(-72, -70 + leg, -84, -50); ctx.lineWidth = 8; ctx.stroke();   // tail
  ctx.strokeStyle = rgba(DEEP, 0.9 * k); ctx.lineWidth = 4.8; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 14, -58); ctx.lineTo(i * 14 + 6, -36); ctx.stroke(); }   // stripes
  ctx.restore();
  glow(ctx, x + dir * 20 * s, y - 45 * s, 90 * s, BLUE, 0.55 * k);
  glow(ctx, x + dir * 50 * s, y - 55 * s, 14 * s, '#ffffff', 0.9 * k);
}
function lanePath(ctx, x0, y0, dx, dy, L, W) {
  const nx = -dy, ny = dx;
  ctx.beginPath(); ctx.moveTo(x0 + nx * W / 2, y0 + ny * W / 2 * SQ); ctx.lineTo(x0 + dx * L + nx * W / 2, y0 + dy * L + ny * W / 2 * SQ);
  ctx.lineTo(x0 + dx * L - nx * W / 2, y0 + dy * L - ny * W / 2 * SQ); ctx.lineTo(x0 - nx * W / 2, y0 - ny * W / 2 * SQ); ctx.closePath();
}
const LANE = {
  a: { draw(ctx, x0, y0, dx, dy, L, W, q, k, t) {   // Spirit Tiger
    const u = Math.min(1, q * 1.4), hx = x0 + dx * L * u, hy = y0 + dy * L * u;
    const g = ctx.createLinearGradient(x0, y0, hx, hy); g.addColorStop(0, rgba(BLUE, 0)); g.addColorStop(1, rgba(BLUE, 0.6 * k));
    ctx.strokeStyle = g; ctx.lineWidth = W * 0.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(hx, hy); ctx.stroke();
    if (u < 1) tigerShape(ctx, hx, hy, dx >= 0 ? 1 : -1, 1.3, k, t);
    else glow(ctx, hx, hy - 40, 120 * (1 - (q - 0.71) * 2), ICE, 0.7 * k);
  } },
  b: { draw(ctx, x0, y0, dx, dy, L, W, q, k, t) {   // Earth Split
    const u = Math.min(1, q * 1.6), n = 18, nx = -dy, ny = dx;
    glow(ctx, x0 + dx * L * u, y0 + dy * L * u, 70, BLUE, 0.7 * k);
    for (let j = 0; j < 2; j++) {
      ctx.strokeStyle = rgba(j ? '#ffffff' : BLUE, 0.95 * k); ctx.lineWidth = j ? 3 : 12; ctx.lineCap = 'round'; ctx.beginPath();
      for (let s = 0; s <= n * u; s++) { const v = s / n, jit = ((s * 37) % 7 - 3) * 6; ctx[s ? 'lineTo' : 'moveTo'](x0 + dx * L * v + nx * jit, y0 + dy * L * v + ny * jit * SQ); }
      ctx.stroke();
    }
    for (let s = 2; s < n * u; s += 3) { const v = s / n; glow(ctx, x0 + dx * L * v, y0 + dy * L * v - 20, 30, ICE, 0.5 * k); }
  } },
  c: { draw(ctx, x0, y0, dx, dy, L, W, q, k, t) {   // Comet Lane
    const u = Math.min(1, q * 1.5);
    ctx.save(); lanePath(ctx, x0, y0, dx, dy, L * u, W);
    const g = ctx.createLinearGradient(x0, y0, x0 + dx * L, y0 + dy * L); g.addColorStop(0, rgba(DEEP, 0.15 * k)); g.addColorStop(1, rgba(BLUE, 0.65 * k));
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = rgba(ICE, 0.9 * k); ctx.lineWidth = 4.8; ctx.stroke(); ctx.restore();
    for (let i = 0; i < 4; i++) { const v = Math.max(0, u - i * 0.12); const x = x0 + dx * L * v, y = y0 + dy * L * v;
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.strokeStyle = rgba(i ? ICE : '#ffffff', (0.9 - i * 0.2) * k); ctx.lineWidth = 9.6 - i; ctx.beginPath(); ctx.arc(0, 0, W * 0.5 + i * 10, 0, TAU); ctx.stroke(); ctx.restore(); }
    const hx = x0 + dx * L * u, hy = y0 + dy * L * u; glow(ctx, hx, hy - 30, 90, BLUE, 0.8 * k); glow(ctx, hx, hy - 30, 26, '#ffffff', k);
  } },
  d: { draw(ctx, x0, y0, dx, dy, L, W, q, k, t) {   // Thunder Road
    const n = 7, u = Math.min(1, q * 1.5);
    for (let i = 0; i < n; i++) {
      const v = (i + 0.5) / n; if (v > u) break;
      const x = x0 + dx * L * v, y = y0 + dy * L * v, a = Math.min(1, (u - v) * 6) * k, H = 220;
      glow(ctx, x, y - H * 0.5, 70, BLUE, 0.55 * a);
      for (let j = 0; j < 2; j++) {
        ctx.strokeStyle = rgba(j ? '#ffffff' : ICE, 0.95 * a); ctx.lineWidth = j ? 3 : 10; ctx.beginPath();
        for (let s = 0; s <= 8; s++) { const jit = s && s < 8 ? (((s + i + Math.floor(t * 20)) % 3) - 1) * 12 : 0; ctx[s ? 'lineTo' : 'moveTo'](x + jit, y - H + s * H / 8); }
        ctx.stroke();
      }
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.strokeStyle = rgba(ICE, 0.8 * a); ctx.lineWidth = 6.4; ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.stroke(); ctx.restore();
    }
  } },
  e: { draw(ctx, x0, y0, dx, dy, L, W, q, k, t) {   // Tiger Claws
    const u = Math.min(1, q * 1.7), nx = -dy, ny = dx;
    for (let j = -1; j <= 1; j++) {
      const off = j * W * 0.28, sx = x0 + nx * off, sy = y0 + ny * off * SQ, ex = sx + dx * L * u, ey = sy + dy * L * u;
      const g = ctx.createLinearGradient(sx, sy, ex, ey); g.addColorStop(0, rgba(BLUE, 0)); g.addColorStop(1, rgba(BLUE, 0.95 * k));
      ctx.strokeStyle = g; ctx.lineWidth = 25.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.9 * k); ctx.lineWidth = 6.4; ctx.beginPath(); ctx.moveTo(sx + dx * L * u * 0.4, sy + dy * L * u * 0.4); ctx.lineTo(ex, ey); ctx.stroke();
      glow(ctx, ex, ey, 40, ICE, 0.8 * k);
    }
  } },
};

/** Stun stars on a foe stunned by Tiger Lane (gold stars circling over the head). */
function starsFx(world, f, dur) {
  spawnEffect(world, { x: f.x, y: f.y, life: dur, topLayer: true, top(e, ctx) {
    if (!live(f)) return;
    const h = f.height || 80, k = Math.min(1, e.t * 6) * Math.min(1, (dur - e.t) * 3);
    for (let i = 0; i < 3; i++) { const a = e.t * 6 + i * TAU / 3, x = f.x + Math.cos(a) * 24, y = f.y - h - 10 + Math.sin(a) * 8; glow(ctx, x, y, 12, GOLD, 0.9 * k); glow(ctx, x, y, 4, '#ffffff', k); }
  } });
}

export const ABILITIES_XUZHU = {
  xuzhu_skill: { cast(world, p) {
    const b = S(p).skill, look = SPIN[b.style] || SPIN.a, run = { ticks: 0, hits: 0 };
    floatLabel(world, p, 'AZURE WHIRL', BLUE); shout(p, 'whirl', 0.8, 1.5, true);
    sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.7 });
    p.casting = Math.max(p.casting || 0, b.dur);
    let next = 0;
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e, w) {
      e.x = p.x; e.y = p.y;
      if (gone(p) || (p.status && p.status.stun > 0)) { e.t = e.life; p.casting = 0; return; }   // stunned = the whirl stops (audit 2026-10-25)
      p.poseF = Math.floor(e.t / 0.12) % 2 ? 2 : 3; p.poseT = 0.13; p.facing = Math.floor(e.t / 0.18) % 2 ? 1 : -1;   // wind-up / strike, turning: the spin
      while (e.t >= next - 1e-6 && next <= b.dur + 1e-6) {
        const last = next + b.tick > b.dur + 1e-6;
        next += b.tick; run.ticks++;
        for (const f of targetsFor(w, p.team || 'player')) {
          if (!liveA(f) || Math.hypot(f.x - p.x, (f.y - p.y) / SQ) > b.r + (f.r || 0)) continue;
          dealDamage(w, f, b.dmg * (last ? b.lastMul : 1), { source: p, kind: 'phys', isSkill: true, aoe: true, from: p, knockback: last ? b.knockback : 0, color: BLUE });
          run.hits++;
          w.particles.burst('spark', f.x, f.y - (f.height || 80) * 0.5, 6, { colors: [ICE, BLUE, '#ffffff'], speed: 1.2 });
        }
        if (last) { w.fx.ring(p.x, p.y, 20, b.r * 1.1, BLUE, 0.4, 12); w.shake(4, 0.15); sfx(w, 'hit_heavy', p.x, { vol: 0.5, pitch: 0.9 }); }
      }
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 6) * Math.min(1, (b.dur - e.t) * 4);
      ctx.save(); neon(ctx); look.ground(ctx, p, k, e.t, b.r); ctx.restore();
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 6) * Math.min(1, (b.dur - e.t) * 4);
      ctx.save(); neon(ctx); look.top(ctx, p, k, e.t, p.height || 100, b.r); ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, b.r * 1.6, { color: BLUE, intensity: 0.5, glow: 0.3 }); } });
    return run;
  } },

  xuzhu_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = LANE[b.style] || LANE.a;
    let ang = aim && aim.angle != null ? aim.angle : 0;
    if (aim && aim.x != null) ang = Math.atan2((aim.y - p.y) / SQ, aim.x - p.x);
    const dx = Math.cos(ang), dy = Math.sin(ang) * SQ, nl = Math.hypot(dx, dy), ux = dx / nl, uy = dy / nl;
    const x0 = p.x, y0 = p.y, L = b.len, W = b.width, run = { hit: [], stunned: 0 };
    floatLabel(world, p, 'TIGER LANE', BLUE); shout(p, 'lane', 0.9, 1.5, true);
    sfx(world, 'boss_roar', p.x, { vol: 0.7, pitch: 1.1 }); world.shake(6, 0.3);
    // every foe in the lane: damage + a 3 s stun that always lands (100 %: straight onto status.stun, past ccResist)
    const hitT = new Set();
    p.casting = Math.max(p.casting || 0, b.dash + 0.2); p.invuln = Math.max(p.invuln || 0, b.dash + 0.2);
    spawnEffect(world, { x: x0, y: y0, life: b.life, update(e, w) {
      const u = Math.min(1, e.t / b.dash);
      if (!gone(p) && !(p.status && p.status.stun > 0) && e.t <= b.dash + 1e-6) { p.x = x0 + ux * L * u * b.carry; p.y = y0 + uy * L * u * b.carry; p.facing = ux >= 0 ? 1 : -1; p.poseF = 1; p.poseT = 0.1; }
      const reach = L * Math.min(1, e.t / (b.dash * 0.7));
      for (const f of targetsFor(w, p.team || 'player')) {
        if (!liveA(f) || hitT.has(f)) continue;
        const rx = f.x - x0, ry = f.y - y0, along = rx * ux + ry * uy, side = Math.abs(-rx * uy + ry * ux);
        if (along < -20 || along > reach || side > W / 2 + (f.r || 0) * SQ) continue;
        hitT.add(f);
        const d = dealDamage(w, f, b.dmg, { source: p, kind: 'phys', isUlt: true, heavy: true, aoe: true, from: p, color: BLUE });
        run.hit.push(typeof d === 'number' ? d : 0);
        // only a hit that landed stuns (not MISS / BLOCK / COUNTER), through applyStatus (Vanish / Corin's CC immunity); the 3 s
        // stays full on bosses too (user: "stun100% 3 วิ") - the stun is divided up front so ccResist takes it back to b.stun
        if (d > 0 && f.status && live(f)) { applyStatus(f, { stun: b.stun / (1 - Math.min(0.9, f.ccResist || 0)), source: p }); if (f.status.stun > 0) { run.stunned++; starsFx(w, f, b.stun); } }
        impactFx(w, f.x, f.y - (f.height || 80) * 0.5, BLUE, 1.4);
        w.particles.burst('spark', f.x, f.y - (f.height || 80) * 0.5, 14, { colors: [ICE, BLUE, GOLD], speed: 1.6 });
      }
    }, ground(e, ctx) {
      const q = e.t / b.life, k = Math.min(1, (b.life - e.t) * 3);
      ctx.save(); neon(ctx); look.draw(ctx, x0, y0, ux, uy, L, W, q, k, e.t); ctx.restore();
    }, lights(e, L2) { L2.add(x0 + ux * L * 0.5, y0 + uy * L * 0.5, L * 0.6, { color: BLUE, intensity: 0.5, glow: 0.3 }); } });
    return run;
  } },
};

// ---------------------------------------------------------------- SNOWFEATHER, the white hawk (the kit passive)
class WhiteBirdCompanion extends Entity {
  constructor(owner, def) {
    super({ kind: 'effect', x: owner.x - 40, y: owner.y, r: 4 });
    this.owner = owner; this.def = def;
    this.solid = false; this.untargetable = true; this.ignoreCount = true; this.isCompanion = true; this.companionId = 'whitebird';
    this.topLayer = true; this.t = Math.random() * 3; this.cd = 1; this.shootT = 0; this.facing = 1; this.leaving = 0; this.shots = 0;
  }
  update(dt, world) {
    const o = this.owner, d = this.def;
    this.t += dt; this.shootT = Math.max(0, this.shootT - dt);
    if (this.leaving > 0 || !o || o.out || (o.dead && !o.downed)) { this.leaving += dt; if (this.leaving > 0.8) this.dead = true; return; }
    // hover behind his shoulder, bobbing
    const tx = o.x - (o.facing || 1) * 46, ty = o.y + 2;
    const k = Math.min(1, dt * 6); this.x += (tx - this.x) * k; this.y += (ty - this.y) * k;
    if (o.downed) return;
    this.cd -= dt;
    let best = null, bd = d.range;
    for (const f of targetsFor(world, o.team || 'player')) { if (!live(f)) continue; const dd = Math.hypot(f.x - this.x, f.y - this.y); if (dd < bd) { bd = dd; best = f; } }
    this.facing = best ? (best.x >= this.x ? 1 : -1) : (o.facing || 1);
    if (!best || this.cd > 0) return;
    this.cd = d.rate; this.shootT = 0.25; this.shots++;
    const f = best, x0 = this.x + this.facing * 20, y0 = this.y - this.lift(), fly = Math.max(0.12, bd / d.speed);
    spawnEffect(world, { x: x0, y: y0, life: fly, topLayer: true, data: { x: x0, y: y0 }, update(e) {
      const u = Math.min(1, e.t / fly), hx = f.x, hy = f.y - (f.height || 80) * 0.55;
      e.data.x = x0 + (hx - x0) * u; e.data.y = y0 + (hy - y0) * u - Math.sin(u * Math.PI) * 30;
    }, top(e, ctx) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, e.data.x, e.data.y, 26, ICE, 0.8); glow(ctx, e.data.x, e.data.y, 9, '#ffffff', 1);
      ctx.restore();
    }, end(e, w) {
      if (!live(f) || gone(o)) return;
      dealDamage(w, f, d.dmg, { source: o, kind: 'phys', proc: true, pet: true, color: '#e8f4ff' });
      w.particles.burst('spark', f.x, f.y - (f.height || 80) * 0.55, 8, { colors: ['#ffffff', ICE], speed: 1.1 });
    } });
  }
  lift() { return (this.owner && this.owner.height || 100) * 0.72 + Math.sin(this.t * 4) * 6; }
  render(ctx) {
    const alpha = this.leaving > 0 ? Math.max(0, 1 - this.leaving / 0.8) : 1;
    const o = this.owner, fr = o && o.downed ? 4 : this.shootT > 0 ? 3 : 1 + (Math.floor(this.t * 8) % 2);
    const y = o && o.downed ? this.y : this.y - this.lift();
    glow(ctx, this.x, y - 20, 34, ICE, 0.25 * alpha);
    drawSprite(ctx, `pets/xz_bird_${fr}`, this.x, y, { h: this.def.h || 44, flip: this.facing < 0, alpha });
  }
}
COMPANION_KINDS.whitebird = (owner, def) => new WhiteBirdCompanion(owner, def);
/** Snowfeather of this Xu Zhu in the room, or null. */
export function birdOf(world, p) {
  for (const e of world.effects || []) if (e.isCompanion && e.companionId === 'whitebird' && e.owner === p && !e.dead && !(e.leaving > 0)) return e;
  return null;
}
