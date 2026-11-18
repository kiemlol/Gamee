// CHEN DENG (C138, class mage/strategist, code AD; MyTeam Warlords 2026-10-25). Art = c019_guojia #2 (assets/src/c138_chendeng/install_cd_hero.py).
// User kit: "มีสกิล บัฟน้ำหมู่เพิ่มโจมตีเวท,ความเร็วในการโจมตี 20% อัลติโจมตีหมู่เป็นน้ำพุ วนลอบๆโจมตีศัตรู ติดเปียกเลเวล 3 ทำสกิลสวยๆน้ำเรืองแสง".
//   basic          magefire_basic-style orb (his own basic stats)
//   chendeng_skill Tide Blessing   he and every ally within r: +`matk` MAGIC damage (combat.js _cdMatk) and +`aspd` basic attack
//                                  speed (player.js _cdAspd) for `dur` s; a glowing water ring swirls round each buffed hero
//   chendeng_ult   Fountain Whirl  (ultTarget) a glowing water fountain whirls at the aim point (<= reach) for `dur` s, radius r:
//                                  every `tick` s every foe inside takes dmg; every foe it touches is soaked to WET level `wetLv` (3)
// Looks (3 each): stats.skill.style / stats.ult.style
//   skill  a  Water Ribbons   glowing aqua ribbons spiral up round each ally
//          b  Tide Ring       a bright water ring on the ground with rising bubbles
//          c  Rain Halo       a halo of glowing droplets orbiting the head and shoulders
//   ult    a  Grand Fountain  a tall glowing water column with spray arcs whirling round it
//          b  Whirlpool       a spinning aqua whirlpool on the ground, foam spiral arms, splash rings
//          c  Water Dragons   three glowing water streams chasing each other round the circle
import { spawnEffect } from './entity.js';
import { dealDamage, areaFoe } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, handPos, muzzleFx } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const AQUA = '#3ae8ff', TEAL = '#2ac8d8', FOAM = '#e6fbff', DEEP = '#1a5ad0', WHITE = '#ffffff';
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function neon(ctx, c = AQUA) { ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function foesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(live); }
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function areaFoesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(liveA); }
function alliesOf(world, p) { return world.players.filter((q) => live(q) && (q.team || 'player') === (p.team || 'player')); }
function soak(t, src, lv) {   // WET up to level lv (refresh when already there)
  while (effectLvl(t, 'wet') < lv) if (!addEffect(t, 'wet', src)) break;
  const f = t.effects && t.effects.wet; if (f && f.t > 0) { f.t = Math.max(f.t, 5); f.src = src; }   // keep it soaked while it stays inside
  return effectLvl(t, 'wet');
}

// ---------------------------------------------------------------- the buff aura on one hero (x, y = feet, a = fade, T = time)
const AURA = {
  a(ctx, x, y, a, T) {   // Water Ribbons
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    for (let k = 0; k < 2; k++) { ctx.strokeStyle = rgba(k ? FOAM : AQUA, 0.85 * a); ctx.lineWidth = 4; ctx.beginPath();
      for (let i = 0; i <= 28; i++) { const u = i / 28, q = T * 4 + k * Math.PI + u * 9, rr = 38 - u * 10; const px = x + Math.cos(q) * rr, py = y - u * 110 + Math.sin(q) * rr * 0.35; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke(); }
    ctx.restore();
  },
  b(ctx, x, y, a, T) {   // Tide Ring
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); glow(ctx, 0, 0, 52, TEAL, 0.4 * a); ctx.strokeStyle = rgba(AQUA, 0.9 * a); ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(T * 6) * 3, 0, TAU); ctx.stroke(); ctx.restore();
    for (let i = 0; i < 6; i++) { const u = (T * 0.8 + i / 6) % 1, q = i * 2.1; glow(ctx, x + Math.cos(q) * 30, y - u * 100, 6 * (1 - u) + 2, FOAM, 0.8 * a * (1 - u)); }
    ctx.restore();
  },
  c(ctx, x, y, a, T) {   // Rain Halo
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
    for (let i = 0; i < 8; i++) { const q = T * 3 + i * TAU / 8; glow(ctx, x + Math.cos(q) * 34, y - 92 + Math.sin(q) * 10, 7, i % 2 ? FOAM : AQUA, 0.9 * a); }
    ctx.restore();
  },
};

// ---------------------------------------------------------------- the fountain looks (x, y = centre, R = radius, a = fade, T = time)
const FOUNT = {
  a: {   // Grand Fountain
    ground(ctx, x, y, R, a, T) { ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx); glow(ctx, 0, 0, R * 1.1, DEEP, 0.45 * a); ctx.strokeStyle = rgba(AQUA, 0.8 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.restore(); },
    top(ctx, x, y, R, a, T) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      const g = ctx.createLinearGradient(x, y, x, y - 230); g.addColorStop(0, rgba(AQUA, 0.8 * a)); g.addColorStop(1, rgba(FOAM, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.quadraticCurveTo(x - 14 + Math.sin(T * 9) * 6, y - 120, x - 6, y - 230); ctx.lineTo(x + 6, y - 230); ctx.quadraticCurveTo(x + 14 + Math.sin(T * 9 + 1) * 6, y - 120, x + 30, y); ctx.closePath(); ctx.fill();
      for (let k = 0; k < 6; k++) {   // spray arcs whirling round the column
        const q = T * 3 + k * TAU / 6, ex = x + Math.cos(q) * R * 0.85, ey = y + Math.sin(q) * R * 0.85 * SQ;
        ctx.strokeStyle = rgba(k % 2 ? FOAM : AQUA, 0.85 * a); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, y - 200); ctx.quadraticCurveTo((x + ex) / 2, y - 250, ex, ey); ctx.stroke();
        glow(ctx, ex, ey, 14, FOAM, 0.8 * a);
      }
      glow(ctx, x, y - 220, 36, WHITE, 0.8 * a);
      ctx.restore();
    },
  },
  b: {   // Whirlpool
    ground(ctx, x, y, R, a, T) {
      ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      glow(ctx, 0, 0, R * 1.1, DEEP, 0.55 * a); glow(ctx, 0, 0, R * 0.35, AQUA, 0.7 * a);
      for (let arm = 0; arm < 6; arm++) { ctx.strokeStyle = rgba(arm % 2 ? FOAM : AQUA, 0.85 * a); ctx.lineWidth = 6; ctx.beginPath();
        for (let i = 0; i <= 30; i++) { const u = i / 30, q = T * 4 + arm * TAU / 6 + u * 4.5, rr = R * (1 - u); i ? ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr) : ctx.moveTo(Math.cos(q) * rr, Math.sin(q) * rr); } ctx.stroke(); }
      for (let j = 0; j < 3; j++) { const u = (T * 0.9 + j / 3) % 1; ctx.strokeStyle = rgba(FOAM, 0.6 * a * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * (0.3 + u * 0.8), 0, TAU); ctx.stroke(); }
      ctx.restore();
    },
    top(ctx, x, y, R, a, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 12; i++) { const q = T * 4 + i * TAU / 12, h = 20 + ((T * 90 + i * 37) % 120); glow(ctx, x + Math.cos(q) * R * 0.6, y - h + Math.sin(q) * R * 0.3, 8, i % 2 ? FOAM : AQUA, 0.85 * a); } ctx.restore(); },
  },
  c: {   // Water Dragons
    ground(ctx, x, y, R, a, T) { ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); neon(ctx); glow(ctx, 0, 0, R, TEAL, 0.35 * a); ctx.setLineDash([16, 12]); ctx.lineDashOffset = T * 90; ctx.strokeStyle = rgba(FOAM, 0.8 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R * 0.95, 0, TAU); ctx.stroke(); ctx.restore(); },
    top(ctx, x, y, R, a, T) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx);
      for (let k = 0; k < 3; k++) {
        const q0 = T * 3.5 + k * TAU / 3;
        for (let i = 0; i < 16; i++) {   // a stream body: head bright, tail fading, bobbing up and down
          const q = q0 - i * 0.12, h = 60 + Math.sin(q * 2 + k) * 30, px = x + Math.cos(q) * R * 0.75, py = y - h + Math.sin(q) * R * 0.75 * SQ, k2 = 1 - i / 16;
          glow(ctx, px, py, 16 * k2 + 4, i ? AQUA : WHITE, 0.85 * a * k2);
        }
      }
      ctx.restore();
    },
  },
};

export const ABILITIES_CHENDENG = {
  chendeng_skill: { cast(world, p) {
    const b = S(p).skill, look = AURA[b.style] ? b.style : 'a';
    const run = { buffed: [] };
    floatLabel(world, p, 'TIDE BLESSING', AQUA); shout(p, 'tide', 1, 1.6, true);
    p.casting = Math.max(p.casting || 0, 0.3); p.poseF = 2; p.poseT = 0.45;
    const m = handPos(p, p.facing >= 0 ? 0 : Math.PI); muzzleFx(world, m.x, m.y - m.z, -Math.PI / 2, AQUA, 1.2);
    world.fx.ring(p.x, p.y, 20, b.r, AQUA, 0.5, 7); world.fx.light(p.x, p.y - 50, 300, AQUA, 0.5, 0.8);
    sfx(world, 'heal', p.x, { pitch: 1.1, vol: 0.7 });
    for (const q of alliesOf(world, p)) {
      if (Math.hypot(q.x - p.x, (q.y - p.y) / SQ) > b.r) continue;
      q._cdMatk = b.matk; q._cdMatkUntil = world.time + b.dur; q._cdAspd = b.aspd; q._cdAspdUntil = world.time + b.dur;
      run.buffed.push(q);
      world.particles.burst('holy', q.x, q.y - 50, 10, { r: 30, colors: [WHITE, FOAM, AQUA] });
      spawnEffect(world, { x: q.x, y: q.y, life: b.dur, update(e) { e.x = q.x; e.y = q.y; if (!live(q) || !(q._cdAspdUntil > world.time)) e.t = e.life; },
        render(e, ctx, w) { AURA[look](ctx, q.x, q.y, Math.min(1, e.t * 4, (e.life - e.t) / 0.5), (w && w.time) || e.t); },
        lights(e, L) { L.add(q.x, q.y - 50, 120, { color: AQUA, intensity: 0.35, glow: 0.25 }); } });
    }
    return run;
  } },

  chendeng_ult: { cast(world, p, aim) {
    const b = S(p).ult, look = FOUNT[b.style] ? b.style : 'a';
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const R = b.r, run = { ticks: 0, hits: 0, wet: new Set() };
    p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 2; p.poseT = 0.5;
    floatLabel(world, p, 'FOUNTAIN WHIRL', AQUA); shout(p, 'fountain', 1, 2, true);
    world.fx.ring(ax, ay, 20, R * 1.2, AQUA, 0.5, 9); sfx(world, 'holy', ax, { pitch: 0.7, vol: 0.9 }); sfx(world, 'dash', ax, { pitch: 0.5, vol: 0.5 });
    let next = 0.2;
    return spawnEffect(world, { x: ax, y: ay, life: b.dur + 0.6, topLayer: true, data: run, update(e, w) {
      if (e.t > b.dur) return;
      while (e.t >= next && next <= b.dur) {
        next += b.tick; run.ticks++;
        for (const f of areaFoesOf(w, p)) {   // AREA tick
          if (Math.hypot(f.x - ax, (f.y - ay) / SQ) > R + (f.r || 0)) continue;
          dealDamage(w, f, b.dmg, { source: p, kind: 'water', isUlt: true, crit: false, color: AQUA, flash: 0.06, aoe: true });
          run.hits++;
          if (live(f) && soak(f, p, b.wetLv) >= b.wetLv && !run.wet.has(f)) { run.wet.add(f); floatLabel(w, f, `WET Lv${b.wetLv}`, AQUA); }
        }
        w.particles.burst('spark', ax + rng.range(-R, R) * 0.6, ay - 40, 6, { colors: [WHITE, FOAM, AQUA], speed: 1.4 });
        if (run.ticks % 2) sfx(w, 'ice', ax, { vol: 0.3, pitch: 1.1 + rng.next() * 0.3 });
      }
    }, ground(e, ctx, w) {
      const al = Math.min(1, e.t * 3, Math.max(0, (b.dur + 0.6 - e.t) / 0.6)); FOUNT[look].ground(ctx, ax, ay, R * Math.min(1, 0.4 + e.t * 2), al, (w && w.time) || e.t);
    }, top(e, ctx, w) {
      const al = Math.min(1, e.t * 3, Math.max(0, (b.dur + 0.6 - e.t) / 0.6)); FOUNT[look].top(ctx, ax, ay, R * Math.min(1, 0.4 + e.t * 2), al, (w && w.time) || e.t);
    }, lights(e, L) { L.add(ax, ay - 60, R * 1.8, { color: AQUA, intensity: 0.55, glow: 0.35 }); } });
  } },
};
