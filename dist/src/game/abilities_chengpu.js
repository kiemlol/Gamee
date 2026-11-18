// CHENG PU (C076, class spearman, glaive; MyTeam Warlords 2026-10-26). Art = c076_chengpu #9 (assets/src/c076_chengpu/install_cpu_hero.py).
// User kit: "สกิล บัฟฟันด้วยไฟ เมื่อโจมตี โอกาส 50% จะติดไฟไหม้ เวลา 12 วิ / อัลติ ฟาดฟันง้าว ทะลวงไปด้านหน้า ทำให้ติดไฟไหม้ทุกตัวที่โดน
// ทำสกิลเรืองแสงไฟๆ สวยๆ".
//   basic          guanyu_basic (a wide glaive sweep), his own basic stats
//   chengpu_skill  Blazing Glaive  for `dur` (12) s his glaive burns: every hit has `burnCh` (50%) to BURN (combat.js Ling Tong hook
//                                  _ltUntil / _ltBurn, the stacking flat-per-second BURN status); flames lick up his glaive and body
//   chengpu_ult    Inferno Thrust  a flaming glaive slash that PIERCES forward: a fire wave rushes `len` px along the aim, every foe
//                                  within `w` of the line takes dmg + is BURNED (+`burnLv` levels), a trail of fire left behind
// Looks (stats.skill.style / stats.ult.style, 3 each): a Ember (orange + gold)   b Phoenix (crimson + gold)   c Azure Flame (blue fire + white)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { targetsFor, areaFoe } from './combat.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ff7a1a', c2: '#ffd04a', d: '#5a1a00' },
  b: { c: '#ff2a3a', c2: '#ffb03a', d: '#4a0010' },
  c: { c: '#3a8aff', c2: '#c8f0ff', d: '#0a1a4a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** A flame tongue at (x, y), height h, alpha a. */
function flame(ctx, x, y, h, a, L, lean = 0) {
  const g = ctx.createRadialGradient(x, y - h * 0.3, 1, x, y - h * 0.3, h * 0.7);
  g.addColorStop(0, rgba(WHITE, 0.85 * a)); g.addColorStop(0.3, rgba(L.c2, 0.75 * a)); g.addColorStop(0.7, rgba(L.c, 0.5 * a)); g.addColorStop(1, rgba(L.c, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - h * 0.22, y); ctx.quadraticCurveTo(x - h * 0.25 + lean * h * 0.2, y - h * 0.6, x + lean * h * 0.4, y - h);
  ctx.quadraticCurveTo(x + h * 0.25 + lean * h * 0.2, y - h * 0.6, x + h * 0.22, y); ctx.closePath(); ctx.fill();
}

// ================================================================================================== skill: Blazing Glaive
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, until = world.time + b.dur;
  p._ltUntil = until; p._ltBurn = b.burnCh; p._ltPoison = 0;
  floatLabel(world, p, `BLAZING GLAIVE  BURN ${Math.round(b.burnCh * 100)}%`, L.c2); shout(p, 'blaze', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 10, 140, L.c, 0.45, 10); world.fx.flashScreen && world.fx.flashScreen(L.c, 0.1, 0.15);
  world.particles.burst('spark', p.x, p.y - 60, 30, { colors: [WHITE, L.c2, L.c], speed: 2 }); world.particles.burst('fire', p.x, p.y - 40, 16, { r: 40 });
  sfx(world, 'fire', p.x, { vol: 0.55, pitch: 0.8 }); sfx(world, 'blessing', p.x, { vol: 0.35, pitch: 1.1 });
  if (p._cpuFx && !p._cpuFx.dead) p._cpuFx.t = p._cpuFx.life;
  const run = { on: true };
  p._cpuFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -2, update(e) { if (gone(p) || p._cpuFx !== e) { e.t = e.life; run.on = false; return; } e.x = p.x; e.y = p.y; if (e.t >= e.life - 0.02) run.on = false; },
    ground(e, ctx, w) {   // a burning rune ring under him
      if (p._cpuFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 80); g.addColorStop(0, rgba(L.c, 0.3 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 80, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.stroke();
      ctx.rotate(T * 1.6); ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(0, 0, 56, i * TAU / 6, i * TAU / 6 + 0.6); ctx.stroke(); }
      ctx.restore();
    }, render(e, ctx, w) {   // flames rising off his body + a burning glaive blade (a column of fire on his weapon side)
      if (p._cpuFx !== e) return; const k = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t, h = (p.height || 108) * (p.scaleK || 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, p.y - h * 0.5, h * 1.1, L.c, 0.42 * k);
      for (let i = 0; i < 12; i++) {
        const u = (T * 1.6 + i * 0.137) % 1, side = (i % 2 ? 1 : -1) * (0.45 + 0.55 * ((i * 5) % 7) / 6), x = p.x + side * h * 0.38 * (1 - u * 0.4), y = p.y - 2 - u * h * 0.9;
        flame(ctx, x, y, h * 0.4 * (1 - u * 0.4), Math.sin(u * Math.PI) * k, L, side * 0.2);
      }
      const gx = p.x + (p.facing || 1) * h * 0.42;   // the glaive hand side: a tall flame along the pole
      for (let i = 0; i < 4; i++) { const ph = (T * 3 + i * 0.25) % 1; flame(ctx, gx + Math.sin(T * 6 + i) * 3, p.y - h * (0.3 + i * 0.24), h * 0.45, (0.6 + 0.4 * Math.sin(ph * Math.PI)) * k, L, Math.sin(T * 4 + i) * 0.3); }
      ctx.restore();
    }, lights(e, Lt) { if (p._cpuFx === e) Lt.add(p.x, p.y - 50, 220, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

// ================================================================================================== ult: Inferno Thrust
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang), X0 = p.x, Y0 = p.y;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'INFERNO THRUST', L.c2); shout(p, 'thrust', 1, 1.6, true);
  world.fx.flashScreen && world.fx.flashScreen(L.c, 0.15, 0.2); world.shake && world.shake(8, 0.35);
  sfx(world, 'fire', X0, { vol: 0.7, pitch: 0.6 }); sfx(world, 'slash', X0, { vol: 0.6, pitch: 0.7 });
  const run = { hits: 0, burned: 0, hit: new Set() };
  const spd = b.len / b.travel;
  spawnEffect(world, { x: X0, y: Y0, life: b.travel + b.trail, topLayer: true, update(e, w) {
    const d = Math.min(b.len, e.t * spd);   // the fire wave's head
    if (e.t > b.travel + 0.05) return;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || run.hit.has(t)) continue;   // AREA fire wave
      const rx = t.x - X0, ry = t.y - Y0, along = rx * ux + ry * uy, side = Math.abs(-rx * uy + ry * ux);
      if (along < -20 || along > d || side > b.w) continue;
      run.hit.add(t);
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'fire', isUlt: true, color: L.c2, flash: 0.12, knockback: 40, kx: ux, ky: uy, aoe: true });
      if (dd > 0) run.hits++;
      if (live(t)) { for (let i = 0; i < b.burnLv; i++) applyStatus(t, { burn: { dps: 0, dur: 0 }, source: p }); run.burned++; }
      impactFx(w, t.x, hy(t), L.c, 1); w.particles.burst('fire', t.x, hy(t), 10, { r: 24 });
    }
  }, ground(e, ctx, w) {   // a scorched burning trail along the line
    const d = Math.min(b.len, e.t * spd), k = Math.max(0, Math.min(1, (e.life - e.t) / 0.6)), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(X0, Y0); ctx.scale(1, SQ * 1.4); ctx.rotate(Math.atan2(uy / (SQ * 1.4) * SQ * 1.4, ux)); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba(L.c, 0.15 * k)); g.addColorStop(0.8, rgba(L.c, 0.45 * k)); g.addColorStop(1, rgba(L.c2, 0.7 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -b.w * 0.5); ctx.lineTo(d, -b.w * 0.8); ctx.lineTo(d + 30, 0); ctx.lineTo(d, b.w * 0.8); ctx.lineTo(0, b.w * 0.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 2; ctx.beginPath(); for (let x = 0; x < d; x += 24) { ctx.moveTo(x, Math.sin(x * 0.05 + T * 8) * b.w * 0.3); ctx.lineTo(x + 14, Math.sin((x + 14) * 0.05 + T * 8) * b.w * 0.3); } ctx.stroke();
    ctx.restore();
  }, top(e, ctx, w) {   // a wall of flames racing forward + a giant glowing glaive slash crescent at the head
    const d = Math.min(b.len, e.t * spd), k = Math.max(0, Math.min(1, (e.life - e.t) / 0.6)), T = (w && w.time) || e.t, moving = e.t <= b.travel;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let x = 20; x < d; x += 34) {   // flame trail
      const fade = moving ? 0.4 + 0.6 * x / Math.max(1, d) : 1, fx = X0 + ux * x, fy = Y0 + uy * x * SQ * 1.4;
      flame(ctx, fx + Math.sin(x + T * 9) * 4, fy, 54 + 20 * Math.sin(x * 0.3 + T * 7), fade * k, L, Math.sin(x + T * 5) * 0.3);
    }
    if (moving) {   // the slash crescent at the wave head
      const hx = X0 + ux * d, hyy = Y0 + uy * d * SQ * 1.4 - 50;
      glow(ctx, hx, hyy, 140, L.c, 0.6);
      ctx.save(); ctx.translate(hx, hyy); ctx.scale(ux >= 0 ? 1 : -1, 1); ctx.shadowColor = L.c; ctx.shadowBlur = 26;
      ctx.strokeStyle = rgba(L.c, 0.9); ctx.lineWidth = 18; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(-40, 0, 80, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = rgba(L.c2, 0.95); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(-40, 0, 80, -1.0, 1.0); ctx.stroke();
      ctx.strokeStyle = rgba(WHITE, 0.95); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-40, 0, 80, -0.8, 0.8); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }, lights(e, Lt) { const d = Math.min(b.len, e.t * spd); Lt.add(X0 + ux * d, Y0 + uy * d * SQ - 40, 260, { color: L.c, intensity: 0.8, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_CHENGPU = {
  chengpu_skill: { cast: skill },
  chengpu_ult: { cast: ult },
};
