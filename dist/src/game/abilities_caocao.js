// CAO CAO (C011, class swordman, code SW; MyTeam Warlords 2026-10-24). Art = c011_caocao2 #5 (assets/src/shu8).
// User kit: "สกิล โจมตีด้วยคลื่นน้ำ พุ่งไปทำให้ศัตรูเปียก สถานะเปียก Armor-30% อัลติบัฟ เพิ่มพลังป้องกันเวท 30% กันกายภาพ 10%
// เพิ่มเลือด 1% ทุกๆ 2 วิ สกิลอยู่ได้ 10 วิ".
//   basic          swordman_basic (Sword Slash), his own basic stats
//   caocao_skill   Tidal Surge   a wave of water rushes forward `range` px (`width` wide): `dmg` water damage to every foe it
//                                touches, and they are WET for `wetDur` s: -wetArmor ARMOR / DEF (combat.js monsterDef reads
//                                _wetUntil / _wetArmor on monsters; heroes take the same cut on their DEF)
//   caocao_ult     Wei Bulwark   every ally within r (him included) for `dur` s: +mdef M.DEF and +def DEF (combat.js reads
//                                _ccGuardUntil / _ccMdef / _ccDef) and healPct of max HP every `tick` s
// Looks (user 2026-10-24: "ออกแบบสกิลโจโฉใหม่ ให้สวยงามยิ่งขึ้น ... อย่างละ 3 แบบ ... สวยๆเรืองแสง"): stats.skill.style /
// stats.ult.style pick one of three glowing designs (layered additive glow like the Mary / Emma / Rurik kits):
//   skill  a  Azure Dragon Wave   a glowing water-dragon head rides the crest, foam rings and sparkling spray
//          b  Crescent Tide       a tall moon-white crescent wall of water with spiral bubbles and light streaks
//          c  Moonlit Torrent     three glowing water ribbons braid forward with caustic light and droplets
//   ult    a  Wei Aegis           a gold-edged hexagon light dome over each ally + a rising banner beam over him
//          b  Azure Dragon Ward   a glowing blue dragon ribbon coils around each ally over a rune circle
//          c  Starlit Mandate     a soft light pillar falls from the sky on each ally + a constellation ring + rising motes
import { spawnEffect } from './entity.js';
import { dealDamage, heal, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';
import { addEffect } from './effects.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const WATER = ['#5ac8ff', '#c8f0ff', '#ffffff'];

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}

/** Put a foe in the WET state: -armor DEF for dur s (refreshes, keeps the stronger cut). */
export function makeWet(world, f, armor, dur) {
  f._wetArmor = Math.max(f._wetUntil > world.time ? f._wetArmor || 0 : 0, armor); f._wetUntil = Math.max(f._wetUntil || 0, world.time + dur);
  addEffect(f, 'wet');   // ONE status system: WET levels (game/effects.js)
}

// ---------------------------------------------------------------- Tidal Surge looks (ctx already at the wave origin, x = along the aim)
const WAVE = {
  a(ctx, d, W, k, t) {   // Azure Dragon Wave
    const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba('#0a4a8a', 0)); g.addColorStop(0.7, rgba('#2a8ae8', 0.35 * k)); g.addColorStop(1, rgba('#7ad8ff', 0.75 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(d * 0.5, 0, d * 0.5 + 10, W * 0.32, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 4; i++) {   // foam rings trailing behind the crest
      const q = (t * 2.2 + i / 4) % 1, x = d - q * d * 0.8;
      ctx.strokeStyle = rgba('#e8faff', 0.5 * (1 - q) * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, 0, 14 + q * 30, (14 + q * 30) * 0.45, 0, 0, TAU); ctx.stroke();
    }
    glow(ctx, d, -10, 70, '#5ac8ff', 0.75 * k); glow(ctx, d, -10, 30, '#ffffff', 0.8 * k);
    // dragon head: a bright crest silhouette with two horns and a glowing eye
    ctx.save(); ctx.translate(d, -18); ctx.scale(1.2, 1.2);
    ctx.fillStyle = rgba('#bff0ff', 0.85 * k); ctx.beginPath();
    ctx.moveTo(26, 0); ctx.quadraticCurveTo(10, -16, -10, -12); ctx.lineTo(-22, -26); ctx.lineTo(-16, -8); ctx.quadraticCurveTo(-30, -2, -28, 8);
    ctx.quadraticCurveTo(-8, 14, 8, 8); ctx.quadraticCurveTo(18, 10, 26, 0); ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.9 * k); ctx.lineWidth = 2; ctx.stroke();
    glow(ctx, 6, -4, 9, '#ffe08a', 0.95 * k);
    ctx.restore();
    for (let i = 0; i < 10; i++) { const q = (i + 0.5) / 10, yy = (q - 0.5) * W * 0.6; glow(ctx, d - 8 + Math.sin(t * 22 + i) * 8, yy - 6 - Math.abs(Math.sin(t * 15 + i * 2)) * 18, 5, '#e8faff', 0.7 * k); }
  },
  b(ctx, d, W, k, t) {   // Crescent Tide
    const h = W * 0.55;
    const g = ctx.createLinearGradient(d - 70, 0, d + 10, 0); g.addColorStop(0, rgba('#1a5aa8', 0)); g.addColorStop(1, rgba('#9ae4ff', 0.8 * k));
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(d - 60, -h); ctx.quadraticCurveTo(d + 26, 0, d - 60, h); ctx.quadraticCurveTo(d - 6, 0, d - 60, -h); ctx.fill();
    ctx.strokeStyle = rgba('#ffffff', 0.95 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(d - 60, -h); ctx.quadraticCurveTo(d + 26, 0, d - 60, h); ctx.stroke();
    glow(ctx, d - 10, 0, h * 1.1, '#5ac8ff', 0.55 * k);
    for (let i = 0; i < 7; i++) {   // light streaks behind
      const yy = (i / 6 - 0.5) * h * 1.6, len = 60 + (i % 3) * 30;
      const s = ctx.createLinearGradient(d - 60 - len, 0, d - 50, 0); s.addColorStop(0, rgba('#c8f0ff', 0)); s.addColorStop(1, rgba('#c8f0ff', 0.6 * k));
      ctx.strokeStyle = s; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(d - 60 - len, yy); ctx.lineTo(d - 50, yy * 0.9); ctx.stroke();
    }
    for (let i = 0; i < 8; i++) {   // spiral bubbles
      const q = (t * 1.6 + i / 8) % 1, ang = q * TAU * 2 + i, rr = 10 + q * 26;
      ctx.strokeStyle = rgba('#e8faff', 0.7 * (1 - q) * k); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(d - 40 - q * 50 + Math.cos(ang) * rr, Math.sin(ang) * rr * 0.6, 3 + (i % 3), 0, TAU); ctx.stroke();
    }
  },
  c(ctx, d, W, k, t) {   // Moonlit Torrent
    const cols = ['#5ac8ff', '#8ab4ff', '#c8f0ff'];
    for (let j = 0; j < 3; j++) {
      ctx.strokeStyle = rgba(cols[j], 0.75 * k); ctx.lineWidth = 9 - j * 2; ctx.lineCap = 'round'; ctx.beginPath();
      for (let x = 0; x <= d; x += 8) { const yy = Math.sin(x / 38 + t * 9 + j * 2.1) * W * 0.22; if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy); }
      ctx.stroke();
      ctx.strokeStyle = rgba('#ffffff', 0.5 * k); ctx.lineWidth = 2; ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {   // caustic light cells on the ground
      const x = d * (0.25 + i * 0.13), yy = Math.sin(i * 1.7 + t * 4) * W * 0.18;
      ctx.strokeStyle = rgba('#bff0ff', 0.35 * k); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(x, yy, 18, 8, t + i, 0, TAU); ctx.stroke();
    }
    glow(ctx, d, 0, 60, '#8ab4ff', 0.7 * k); glow(ctx, d, 0, 22, '#ffffff', 0.9 * k);
    for (let i = 0; i < 12; i++) { const q = (t * 2 + i / 12) % 1; glow(ctx, d - q * 60, Math.sin(i * 2.3) * W * 0.3 - q * 30, 4, '#e8faff', 0.8 * (1 - q) * k); }
  },
};

// ---------------------------------------------------------------- Wei Bulwark looks (one guarded ally a, fade k)
function hexPath(ctx, x, y, rx, ry) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + TAU / 12; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rx, y + Math.sin(a) * ry); } ctx.closePath(); }
const GUARD = {
  a: {   // Wei Aegis
    ground(ctx, a, k, t) {
      ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 90, '#8ab4ff', 0.6 * k); glow(ctx, 0, 0, 40, '#ffffff', 0.35 * k);
      ctx.strokeStyle = rgba('#ffd27a', 0.85 * k); ctx.lineWidth = 3; hexPath(ctx, 0, 0, 46, 46); ctx.stroke();
      ctx.strokeStyle = rgba('#8ab4ff', 0.6 * k); ctx.lineWidth = 2; hexPath(ctx, 0, 0, 36, 36); ctx.stroke();
      ctx.restore();
    },
    top(ctx, a, k, t, h) {
      const cy = a.y - h * 0.5, rx = h * 0.5, ry = h * 0.64;
      const g = ctx.createRadialGradient(a.x, cy, rx * 0.4, a.x, cy, rx * 1.1); g.addColorStop(0, rgba('#8ab4ff', 0)); g.addColorStop(1, rgba('#8ab4ff', 0.5 * k));
      ctx.fillStyle = g; hexPath(ctx, a.x, cy, rx, ry); ctx.fill();
      ctx.strokeStyle = rgba('#ffe8a0', 0.95 * k); ctx.lineWidth = 4; hexPath(ctx, a.x, cy, rx, ry); ctx.stroke(); glow(ctx, a.x, cy - ry, 22, '#ffe8a0', 0.7 * k);
      const ph = (t * 0.8) % 1;   // a light sweep running down the shell
      ctx.strokeStyle = rgba('#ffffff', 0.7 * k * Math.sin(ph * Math.PI)); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a.x - rx * 0.86, cy - ry + ph * ry * 2); ctx.lineTo(a.x + rx * 0.86, cy - ry + ph * ry * 2); ctx.stroke();
    },
  },
  b: {   // Azure Dragon Ward
    ground(ctx, a, k, t) {
      ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 90, '#4a9aff', 0.6 * k); glow(ctx, 0, 0, 40, '#c8f0ff', 0.35 * k);
      ctx.strokeStyle = rgba('#8ad8ff', 0.8 * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.stroke();
      for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + t * 0.6; ctx.fillStyle = rgba('#c8f0ff', 0.85 * k); ctx.beginPath(); ctx.arc(Math.cos(q) * 44, Math.sin(q) * 44, 3.5, 0, TAU); ctx.fill(); }
      ctx.restore();
    },
    top(ctx, a, k, t, h) {
      // a glowing dragon ribbon spiralling up around the ally, its head leading
      const N = 26, pts = [];
      for (let i = 0; i < N; i++) { const q = i / (N - 1), ang = t * 3 + q * TAU * 1.6; pts.push([a.x + Math.cos(ang) * h * 0.42, a.y - q * h * 1.05 + Math.sin(ang) * h * 0.1, Math.sin(ang)]); }
      for (let i = 1; i < N; i++) {
        const [x0, y0, z0] = pts[i - 1], [x1, y1] = pts[i];
        ctx.strokeStyle = rgba(z0 > 0 ? '#8ad8ff' : '#2a6ad8', (0.5 + 0.5 * (i / N)) * k); ctx.lineWidth = 4 + 8 * (i / N);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      const [hx, hy] = pts[N - 1];
      glow(ctx, hx, hy, 34, '#8ad8ff', 0.9 * k); glow(ctx, hx, hy, 7, '#ffffff', 0.95 * k);
    },
  },
  c: {   // Starlit Mandate
    ground(ctx, a, k, t) {
      ctx.save(); ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 90, '#ffd27a', 0.55 * k); glow(ctx, 0, 0, 40, '#ffffff', 0.3 * k);
      ctx.strokeStyle = rgba('#ffe8a0', 0.6 * k); ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i < 7; i++) { const q = i * TAU / 7 + t * 0.3; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(q) * 42, Math.sin(q) * 42); }
      ctx.closePath(); ctx.stroke();
      for (let i = 0; i < 7; i++) { const q = i * TAU / 7 + t * 0.3; glow(ctx, Math.cos(q) * 42, Math.sin(q) * 42, 8, '#ffffff', 0.8 * k); }
      ctx.restore();
    },
    top(ctx, a, k, t, h) {
      const g = ctx.createLinearGradient(0, a.y - h * 1.6, 0, a.y); g.addColorStop(0, rgba('#ffffff', 0)); g.addColorStop(1, rgba('#bcd4ff', 0.55 * k));
      ctx.fillStyle = g; ctx.fillRect(a.x - h * 0.28, a.y - h * 1.6, h * 0.56, h * 1.6);
      for (let i = 0; i < 6; i++) { const q = (t * 0.6 + i / 6) % 1; glow(ctx, a.x + Math.sin(i * 2.1 + t) * h * 0.25, a.y - q * h * 1.3, 9, i % 2 ? '#ffe08a' : '#ffffff', 0.85 * Math.sin(q * Math.PI) * k); }
    },
  },
};

export const ABILITIES_CAOCAO = {
  caocao_skill: { cast(world, p, aim) {
    const b = S(p).skill, a = aim && aim.angle != null ? aim.angle : (p.facing > 0 ? 0 : Math.PI), look = WAVE[b.style] || WAVE.a;
    const ca = Math.cos(a), sa = Math.sin(a), x0 = p.x + ca * 30, y0 = p.y + sa * 30;
    if (Math.abs(ca) > 0.2) p.facing = ca > 0 ? 1 : -1;
    floatLabel(world, p, 'TIDAL SURGE', '#5ac8ff'); shout(p, 'wave', 0.7, 1.4);
    sfx(world, 'holy', p.x, { vol: 0.6, pitch: 0.9 });
    const run = { hits: 0, wet: 0, got: new Set() };
    spawnEffect(world, { x: x0, y: y0, life: b.travel + 0.15, data: run, update(e) {
      // the wave front moves out over `travel` s; every foe it passes is hit once
      const d = b.range * Math.min(1, e.t / b.travel);
      for (const f of targetsFor(world, p.team || 'player')) {
        if (!liveA(f) || run.got.has(f)) continue;   // AREA wave
        const dx = f.x - x0, dy = f.y - y0, along = dx * ca + dy * sa, side = Math.abs(-dx * sa + dy * ca);
        if (along < -20 || along > d + 20 || side > b.width / 2 + (f.radius || 20)) continue;
        run.got.add(f);
        dealDamage(world, f, b.dmg, { source: p, kind: 'water', isSkill: true, knockback: b.knockback, color: '#5ac8ff', aoe: true });
        makeWet(world, f, b.wetArmor, b.wetDur); run.hits++; run.wet++;
        impactFx(world, f.x, f.y - (f.height || 80) * 0.5, '#5ac8ff', 1.1);
        world.particles.burst('spark', f.x, f.y - 30, 10, { colors: WATER, speed: 1.1 });
      }
    }, ground(e, ctx) {
      // a bright water pool under the whole path
      const u = Math.min(1, e.t / b.travel), d = b.range * u, k = e.t > b.travel ? Math.max(0, 1 - (e.t - b.travel) / 0.15) : 1;
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba('#1a6ad8', 0.05 * k)); g.addColorStop(1, rgba('#5ac8ff', 0.5 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(d / 2, 0, d / 2 + 20, b.width * 0.55, 0, 0, TAU); ctx.fill();
      glow(ctx, d, 0, b.width * 0.9, '#5ac8ff', 0.6 * k);
      ctx.restore();
    }, topLayer: true, top(e, ctx) {
      const u = Math.min(1, e.t / b.travel), d = b.range * u, k = e.t > b.travel ? Math.max(0, 1 - (e.t - b.travel) / 0.15) : 1;
      ctx.save(); ctx.translate(x0, y0 - 30); ctx.rotate(a); ctx.scale(1.25, 1.25); ctx.globalCompositeOperation = 'lighter';
      look(ctx, d / 1.25, b.width, k, e.t);
      ctx.restore();
    }, lights(e, L) { const d = b.range * Math.min(1, e.t / b.travel); L.add(x0 + ca * d, y0 + sa * d - 20, 180, { color: '#5ac8ff', intensity: 0.5, glow: 0.3 }); } });
    // glowing drips over every wet foe while it lasts
    spawnEffect(world, { x: p.x, y: p.y, life: b.travel + b.wetDur, top(e, ctx) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const f of run.got) {
        if (!live(f) || !(f._wetUntil > world.time)) continue;
        const hy = f.y - (f.height || 80) * (f.scaleK || 1) - 10;
        glow(ctx, f.x, hy + 6, 22, '#5ac8ff', 0.25);
        for (let i = 0; i < 3; i++) { const q = (e.t * 1.4 + i / 3) % 1; glow(ctx, f.x - 12 + i * 12, hy + q * 30, 5, '#bff0ff', 0.8 * (1 - q)); }
      }
      ctx.restore();
    } });
    return run;
  } },

  caocao_ult: { cast(world, p) {
    const b = S(p).ult, until = world.time + b.dur, got = [], look = GUARD[b.style] || GUARD.a;
    for (const a of new Set(alliesOf(world))) {
      if (gone(a) || Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      a._ccMdef = Math.max(a._ccGuardUntil > world.time ? a._ccMdef || 0 : 0, b.mdef);
      a._ccDef = Math.max(a._ccGuardUntil > world.time ? a._ccDef || 0 : 0, b.def);
      a._ccGuardUntil = Math.max(a._ccGuardUntil || 0, until); got.push(a);
      floatLabel(world, a, 'WEI BULWARK', '#8ab4ff');
    }
    p._ccUlt = { got, heals: 0 };
    world.fx.ring(p.x, p.y, 20, b.r * 0.55, b.style === 'c' ? '#ffd27a' : '#8ab4ff', 0.5, 12);
    if (world.fx.flashScreen) world.fx.flashScreen('#dce8ff', 0.12, 0.22);
    world.particles.burst('spark', p.x, p.y - 50, 26, { colors: ['#8ab4ff', '#ffd27a', '#ffffff'], speed: 1.4 });
    sfx(world, 'holy', p.x, { vol: 0.6, pitch: 0.9 });
    shout(p, 'bulwark', 0.9, 1.6, true);
    let next = b.tick;
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { got }, update(e) {
      // healPct of max HP every `tick` s for every ally still under the bulwark
      while (e.t >= next - 1e-6 && next <= b.dur + 1e-6) {
        next += b.tick;
        for (const a of e.data.got) {
          if (gone(a) || !(a._ccGuardUntil > world.time - 1e-6)) continue;
          heal(world, a, Math.max(1, Math.round(a.maxHp * b.healPct)), p); p._ccUlt.heals++;
        }
      }
    }, ground(e, ctx) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const a of e.data.got) {
        if (gone(a) || !(a._ccGuardUntil > world.time)) continue;
        look.ground(ctx, a, Math.min(1, e.t * 4) * Math.min(1, (a._ccGuardUntil - world.time) * 2), e.t);
      }
      ctx.restore();
    }, top(e, ctx) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const a of e.data.got) {
        if (gone(a) || !(a._ccGuardUntil > world.time)) continue;
        look.top(ctx, a, Math.min(1, e.t * 4) * Math.min(1, (a._ccGuardUntil - world.time) * 2), e.t, a.height || 100);
      }
      // the cast moment: a banner beam over Cao Cao (fades in the first second)
      if (e.t < 1.2) { const q = 1 - e.t / 1.2, h = p.height || 100; glow(ctx, p.x, p.y - h * 1.3, 60 * q + 20, b.style === 'b' ? '#4a9aff' : '#ffd27a', 0.6 * q); }
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 40, 220, { color: '#8ab4ff', intensity: 0.3, glow: 0.2 }); } });
  } },
};
