// SHEN PEI (สิมโพย, C134, class mage, fan / staff; MyTeamWarlords 2026-10-27). Art = the NPCTOWN Jade Strategist 8 (men5_s3_08_jade_8,
// strat3_m #8; assets/src/c134_shenpei/install_sp_hero.py). User kit: "สกิล ลมพายุ ปล่อยพายุลมจับศัตรูให้ลอย 3 วิ / อัลติ ปล่อยทอร์นาโดเรืองแสง
// หมุนๆ โจมตีศัตรู 6 วินาที".
//   basic          magefire_basic, his own basic stats
//   shenpei_skill  Gale Lift     a whirling gust bursts at the aim (<= reach): every foe within `r` takes dmg x intBoost and is LIFTED into the
//                                air, spinning slowly, for `lift` (3) s (stunned, cannot act; bosses only `bossLift` s) then drops back
//   shenpei_ult    Jade Tornado  a huge glowing tornado spins at the aim (<= reach) for `dur` (6) s, drifting toward the nearest foe (`drift`
//                                px/s): every `tick` s each foe within `r` takes dmg x intBoost and is tugged toward its core
// Looks (stats.skill.style / stats.ult.style, 3 each): a Jade (green + white)   b Sky (cyan + white)   c Violet (violet + pink)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#4aff9a', c2: '#e8fff4' },
  b: { c: '#5ad8ff', c2: '#eafcff' },
  c: { c: '#b06aff', c2: '#ffe0ff' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5 - (t.z || 0);
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function aimAt(world, p, aim, reach) {
  let X = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, Y = aim && aim.y != null ? aim.y : p.y;
  const dx = X - p.x, dy = Y - p.y, d = Math.hypot(dx, dy); if (d > reach) { X = p.x + dx / d * reach; Y = p.y + dy / d * reach; }
  if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  if (Math.abs(X - p.x) > 4) p.facing = X > p.x ? 1 : -1; return [X, Y];
}
/** A glowing swirl (wind funnel) drawn as stacked spinning ellipse arcs from ground y0 up to height h, radius r0 (bottom) -> r1 (top). */
function funnel(ctx, x, y0, h, r0, r1, L, k, T, spin, rings = 9) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
  for (let i = 0; i < rings; i++) {
    const q = i / (rings - 1), y = y0 - h * q, r = r0 + (r1 - r0) * q * q, wob = Math.sin(T * 3 + i * 0.9) * r * 0.12, a0 = T * spin + i * 0.8;
    ctx.strokeStyle = rgba(i % 2 ? L.c : L.c2, (0.35 + 0.45 * (1 - Math.abs(q - 0.5))) * k); ctx.lineWidth = 2 + 4 * (1 - q * 0.5);
    ctx.beginPath(); ctx.ellipse(x + wob, y, r, r * 0.28, 0, a0, a0 + 4.2); ctx.stroke();
  }
  ctx.restore();
}

// ================================================================================================== skill: Gale Lift
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, [X, Y] = aimAt(world, p, aim, b.reach);
  p.poseF = 3; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'GALE LIFT', L.c2); shout(p, 'gale', 0.8, 1.4);
  sfx(world, 'whoosh', X, { pitch: 0.8, vol: 0.7 });
  const run = { hits: 0, lifted: [] };
  for (const t of targetsFor(world, p.team || 'player')) {
    if (!liveA(t) || Math.hypot(t.x - X, (t.y - Y) / SQ) > b.r) continue;
    const dd = dealDamage(world, t, b.dmg * intBoost(p), { source: p, kind: 'wind', dmgType: 'magic', isSkill: true, knockback: 0, flash: 0.12, color: L.c2, aoe: true });
    if (dd > 0) run.hits++;
    if (!liveA(t)) continue;
    const dur = t.boss ? b.bossLift : b.lift;
    applyStatus(t, { stun: dur, source: p }); if (t.status) t.status.stun = Math.max(t.status.stun || 0, dur);
    run.lifted.push({ f: t, x: t.x, y: t.y, t0: world.time, dur, boss: !!t.boss });
    impactFx(world, t.x, hy(t), L.c, 0.9);
  }
  world.particles.burst('dust', X, Y, 20, { r: b.r * 0.6 }); world.fx.ring(X, Y, 10, b.r, L.c2, 0.4, 8);
  spawnEffect(world, { x: X, y: Y, life: b.lift + 0.6, topLayer: true, update(e, w) {
    for (const F of run.lifted) {   // float up, bob and spin in the wind, then drop
      const f = F.f; if (!live(f)) continue;
      const u = (w.time - F.t0) / F.dur;
      if (u < 1) { const up = F.boss ? 20 : b.height; f.z = up * Math.min(1, u * 5) * (u > 0.9 ? (1 - u) * 10 : 1) + Math.sin(w.time * 4 + F.x) * 6; f.x = F.x; f.y = F.y; f.facing = Math.sin(w.time * 6) > 0 ? 1 : -1; }
      else if (!F.down) { F.down = true; f.z = 0; w.particles.burst('dust', f.x, f.y, 8, { r: 20 }); }
    }
  }, ground(e, ctx, w) {   // a swirling glowing circle of wind on the ground
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6) * Math.max(0, Math.min(1, (e.life - e.t) / 0.6));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 12;
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = rgba(i ? L.c : L.c2, 0.7 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r * (0.5 + i * 0.25), T * 3 + i * 2, T * 3 + i * 2 + 3.5); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // a small wind funnel under each lifted foe + leaves and motes swirling round them
    const T = (w && w.time) || e.t;
    for (const F of run.lifted) {
      const f = F.f, u = (w.time - F.t0) / F.dur; if (!live(f) || u >= 1) continue;
      const k = Math.min(1, u * 8) * Math.min(1, (1 - u) * 6), z = f.z || 0;
      funnel(ctx, f.x, f.y + 4, z + 40, 16, 44, L, k, T, 7, 6);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) { const a = T * 5 + i * TAU / 6; glow(ctx, f.x + Math.cos(a) * 34, f.y - z - (f.height || 80) * 0.5 + Math.sin(a) * 10, 4, L.c2, 0.9 * k); }
      ctx.restore();
    }
    const q = e.t / 0.5; if (q < 1) funnel(ctx, X, Y, 160 * Math.min(1, q * 2), 30, b.r * 0.9, L, 1 - q, T, 9, 8);   // the burst
  }, lights(e, Lt) { Lt.add(X, Y - 40, b.r * 1.4, { color: L.c, intensity: 0.6, glow: 0.5 }); } });
  return run;
}

// ================================================================================================== ult: Jade Tornado
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, [X, Y] = aimAt(world, p, aim, b.reach);
  p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'JADE TORNADO', L.c2); shout(p, 'tornado', 1, 1.6, true);
  sfx(world, 'whoosh', X, { pitch: 0.4, vol: 0.9 });
  const run = { ticks: 0, hits: 0, path: 0 };
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.6, topLayer: true, data: { tick: 0.2 }, update(e, w, dt) {
    if (e.t > b.dur) return;
    let best = null, bd = Infinity;   // drift toward the nearest foe
    for (const t of targetsFor(w, p.team || 'player')) { if (!live(t)) continue; const d = Math.hypot(t.x - e.x, t.y - e.y); if (d < bd) { bd = d; best = t; } }
    if (best && bd > 10) { const v = Math.min(bd, b.drift * dt); let nx = e.x + (best.x - e.x) / bd * v, ny = e.y + (best.y - e.y) / bd * v; if (w.clampPoint) { const c = w.clampPoint(nx, ny); if (c) { nx = c.x; ny = c.y; } } run.path += Math.hypot(nx - e.x, ny - e.y); e.x = nx; e.y = ny; }
    for (const t of targetsFor(w, p.team || 'player')) {   // tug foes toward the core
      if (!live(t) || t.boss) continue; const dx = e.x - t.x, dy = e.y - t.y, d = Math.hypot(dx, dy); if (d > b.r || d < 16) continue;
      const v = Math.min(d - 14, b.pull * dt); t.x += dx / d * v; t.y += dy / d * v;
    }
    e.data.tick -= dt; if (e.data.tick > 0) return; e.data.tick += b.tick; run.ticks++;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - e.x, (t.y - e.y) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'wind', dmgType: 'magic', isUlt: true, knockback: 0, color: L.c2, aoe: true });
      if (dd > 0) run.hits++;
      w.particles.burst('spark', t.x, hy(t), 6, { colors: [L.c2, L.c, WHITE], speed: 1.8 });
    }
    sfx(w, 'whoosh', e.x, { pitch: 0.5 + Math.random() * 0.2, vol: 0.35 });
  }, ground(e, ctx, w) {   // a glowing swirl on the ground under it + dust
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * Math.max(0, Math.min(1, (e.life - e.t) / 0.6));
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 6, 0, 0, b.r); g.addColorStop(0, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.shadowColor = L.c; ctx.shadowBlur = 12; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { ctx.strokeStyle = rgba(i % 2 ? L.c : L.c2, 0.75 * k); ctx.lineWidth = 3; ctx.beginPath(); for (let s = 0; s <= 20; s++) { const q = s / 20, a = T * 4 + i * TAU / 5 + q * 3, rr = b.r * (1 - 0.85 * q); s ? ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // the tornado: a tall glowing spinning funnel, a bright core, leaves and debris whirling round it
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 3) * Math.max(0, Math.min(1, (e.life - e.t) / 0.6)), H = b.height;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(e.x, e.y, e.x, e.y - H); g.addColorStop(0, rgba(L.c2, 0.35 * k)); g.addColorStop(1, rgba(L.c, 0.05 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(e.x - 26, e.y); ctx.lineTo(e.x - b.r * 0.75, e.y - H); ctx.lineTo(e.x + b.r * 0.75, e.y - H); ctx.lineTo(e.x + 26, e.y); ctx.closePath(); ctx.fill();
    ctx.restore();
    funnel(ctx, e.x, e.y, H, 26, b.r * 0.75, L, k, T, 10, 14);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) { const q = (T * 0.6 + i / 18) % 1, a = T * 9 + i * 2.4, rr = 26 + (b.r * 0.75 - 26) * q * q, x = e.x + Math.cos(a) * rr, y = e.y - H * q + Math.sin(a) * rr * 0.28; glow(ctx, x, y, 5, i % 3 ? L.c2 : L.c, 0.9 * k); if (i % 3 === 0) { ctx.fillStyle = rgba(L.c, 0.8 * k); ctx.beginPath(); ctx.ellipse(x, y, 6, 2.5, a, 0, TAU); ctx.fill(); } }
    glow(ctx, e.x, e.y - H * 0.35, 40, WHITE, 0.4 * k);
    ctx.restore();
  }, lights(e, Lt) { Lt.add(e.x, e.y - b.height * 0.4, b.r * 1.6, { color: L.c, intensity: 0.8, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_SHENPEI = {
  shenpei_skill: { cast: skill },
  shenpei_ult: { cast: ult },
};
