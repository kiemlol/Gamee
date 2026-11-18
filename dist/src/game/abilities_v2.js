// V2 hero abilities (GDD_V2 §1) — Heroes agent: Brakka (orc berserker), Lisa (id sera, flame sorceress), Garrick (musketeer).
// Same contract as abilities.js (merged into ABILITIES there): { cast(world, player, aim) } called on the strike frame.
// Player-side state used here (player.js): whirl, casting, bashing, invuln, rage {t, dur, aspd, dmg, steal, scale},
// poseF/poseT (forced sprite frame), hopT/hopDur/hopH (leap), recoilT/recoilPx (gun kick), stillT (Steady Aim).
import { spawnEffect } from './entity.js';
import { TRAITS } from '../data/config.js';
import { hitArc, hitCircle, heal, applyStatus, powerCurve } from './combat.js';
import { rng, easeOutCubic } from '../core/math.js';
import { TN } from './kit_tune.js';
import { glow, glowSprite, rgba, starPath, drawShadow } from '../core/render.js';
import { HeroProjectile, slashFx, muzzleFx, impactFx, zoneDisc, sfx, handPos, floatLabel, smokeFx, calloutFx } from './abilities_fx.js';
import { critBase } from './mtw_hit.js';   // ONE crit formula: Critical - Lucky (audit 2026-10-25)

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const chestY = (p) => p.y - p.height * 0.4;
/** Trait numbers: config TRAITS (V2 tuning) first, hero data as fallback. */
const trait = (p) => Object.assign({}, p.hero.trait, (TRAITS && TRAITS[p.hero.id]) || {});
const burnMul = (p) => trait(p).burnMul || 1;

function fan(angle, n, spread, fn) {
  for (let i = 0; i < n; i++) fn(angle + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0), i);
}
function shoot(world, p, a, o) {
  const m = handPos(p, a);
  return world.add(new HeroProjectile(Object.assign({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p }, o)));
}
function reach(p, x, y, max) {
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
  if (d <= max) return { x, y };
  return { x: p.x + (dx / d) * max, y: p.y + (dy / d) * max };
}
/** Weighted center of the monsters around (x, y) (bosses / elites count more). */
function groupCenter(world, x, y, r) {
  let sx = 0, sy = 0, n = 0;
  for (const e of world.enemiesInRadius(x, y, r)) {
    if (e.untargetable) continue;
    const k = e.boss ? 3 : e.elite ? 2 : 1;
    sx += e.x * k; sy += e.y * k; n += k;
  }
  return n ? { x: sx / n, y: sy / n } : { x, y };
}
/** Teardrop flame (tip up) with its round base centered at (x, y). */
function flame(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.bezierCurveTo(x + w * 0.35, y - h * 0.55, x + w * 1.15, y - h * 0.32, x + w, y);
  ctx.arc(x, y, w, 0, Math.PI);
  ctx.bezierCurveTo(x - w * 1.15, y - h * 0.32, x - w * 0.35, y - h * 0.55, x, y - h);
  ctx.fill();
}
/** Two-tone flame tongue (outer color, hot core) — normal blend so it reads in daylight, plus a soft additive glow. */
function flameTongue(ctx, x, y, w, h, outer, inner, al) {
  if (h < 2 || al <= 0.01) return;
  ctx.globalAlpha = al * 0.9;
  ctx.fillStyle = outer; flame(ctx, x, y, w, h);
  ctx.fillStyle = inner; flame(ctx, x, y + w * 0.15, w * 0.55, h * 0.62);
  ctx.globalAlpha = al;
}

// ------------------------------------------------------------------ Brakka helpers
/** Jagged glowing cracks radiating from (x, y): molten for ~1.4 s, then dark scars that fade (Earthsplitter). */
function cracksFx(world, x, y, r, F, life = 3.4) {
  const cracks = [];
  const n = 10;
  for (let i = 0; i < n; i++) {
    let a = (i / n) * TAU + (Math.random() - 0.5) * 0.45, d = 18, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    const pts = [px, py], L = r * (0.6 + Math.random() * 0.45);
    while (d < L) {
      const step = 22 + Math.random() * 26;
      a += (Math.random() - 0.5) * 0.7; d += step;
      px += Math.cos(a) * step; py += Math.sin(a) * step;
      pts.push(px, py);
    }
    cracks.push(pts);
    if (Math.random() < 0.6) {
      const k = 2 + Math.floor(Math.random() * Math.max(1, pts.length / 2 - 2)) * 2;
      if (k < pts.length - 2) {
        let ba = a + (Math.random() < 0.5 ? 0.9 : -0.9), bx = pts[k], by = pts[k + 1];
        const bp = [bx, by];
        for (let j = 0; j < 3; j++) { const st = 16 + Math.random() * 18; ba += (Math.random() - 0.5) * 0.6; bx += Math.cos(ba) * st; by += Math.sin(ba) * st; bp.push(bx, by); }
        cracks.push(bp);
      }
    }
  }
  const stroke = (ctx, pts, w0) => {
    const m = pts.length / 2 - 1;
    for (let i = 0; i < m; i++) {
      ctx.lineWidth = Math.max(1, w0 * (1 - i / (m + 1)));
      ctx.beginPath(); ctx.moveTo(pts[i * 2], pts[i * 2 + 1]); ctx.lineTo(pts[i * 2 + 2], pts[i * 2 + 3]); ctx.stroke();
    }
  };
  return spawnEffect(world, { x, y, life, ground(e, ctx) {
    const k = e.t / life, fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3, hot = Math.max(0, 1 - e.t / 1.4);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha *= fade;
    ctx.fillStyle = 'rgba(28,14,8,0.45)';
    ctx.beginPath(); ctx.ellipse(x, y, 62, 46, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(30,14,8,0.85)';
    for (const c of cracks) stroke(ctx, c, 9);
    if (hot > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.main, 0.85 * hot);
      for (const c of cracks) stroke(ctx, c, 4.5);
      ctx.strokeStyle = rgba('#ffe0a0', 0.8 * hot);
      for (const c of cracks) stroke(ctx, c, 1.8);
    }
    ctx.restore();
  }, lights(e, L) { const hot = Math.max(0, 1 - e.t / 1.4); if (hot > 0) L.add(x, y - 10, r * 1.3, { color: F.main, intensity: 0.6 * hot, glow: 0.35 }); } });
}

function earthsplitter(w, p, b, F) {
  const x = p.x, y = p.y;
  p.poseF = 3; p.poseT = 0.36; p.hopT = 0;
  const hs = hitCircle(w, p, x, y, b.slamR, b.slamDmg, { kind: 'phys', stun: b.stun, knockback: TN('brakka', 'ult', 'slamKnockback'), isUlt: true, heavy: true });
  calloutFx(w, p, 'EARTHSPLITTER!', F.main);
  w.shake(18, 0.5); w.hitstop(0.09);
  if (w.camera && w.camera.kick) w.camera.kick(0, 1, 16);
  w.fx.flashScreen('#ffb03a', 0.18, 0.12);
  w.fx.ring(x, y, 30, b.slamR * 1.15, F.main, 0.45, 16);
  w.fx.ring(x, y, 10, b.slamR * 0.75, F.alt, 0.35, 8);
  w.fx.light(x, y - 20, b.slamR * 2.4, F.main, 0.55, 1);
  w.particles.burst('debris', x, y - 8, 22, { r: b.slamR * 0.4 });
  w.particles.burst('dust', x, y, 26, { r: b.slamR * 0.65 });
  w.particles.burst('ember', x, y - 20, 18, { r: b.slamR * 0.4, speed: 2.4 });
  cracksFx(w, x, y, b.slamR, F);
  for (const t of hs) impactFx(w, t.x, t.y - t.height * 0.5, F.alt, 1.2);
  sfx(w, 'explosion', x, { pitch: 0.75, vol: 0.9 }); sfx(w, 'hit_heavy', x, { pitch: 0.6, vol: 0.8 });
}

// ------------------------------------------------------------------ Lisa (sera) helpers
function infernoPoint(world, p, aim, b) {
  let x = aim.x, y = aim.y;
  const exact = p.aimMode === 'mouse' || (p.input && p.input.aimDist != null);
  if (!exact && p.autoTarget && !p.autoTarget.dead && !p.autoTarget._killed) {
    // auto / stick aim: drop the field on the densest group around the auto target
    const c = groupCenter(world, p.autoTarget.x, p.autoTarget.y, b.r);
    x = c.x; y = c.y;
  }
  return reach(p, x, y, b.reach);
}

function infernoErupt(w, p, x, y, b, F, bm) {
  const hs = hitCircle(w, p, x, y, b.r, b.dmg, { kind: 'fire', stun: b.stun, knockback: TN('sera', 'skill', 'knockback'), isSkill: true, burn: { dps: TN('sera', 'skill', 'eruptBurnDps') * bm, dur: TN('sera', 'skill', 'eruptBurnDur') } });
  if (hs.length) {
    w.hitstop(0.05);
    for (const t of hs) impactFx(w, t.x, t.y - t.height * 0.5, F.alt, 1);
    if (hs.length >= 3) w.fx.sticker(x, y - 150, 'STUNNED!', F.alt);
  }
  w.fx.burst(x, y - 10, b.r * 0.75, F.main);
  w.fx.ring(x, y, b.r * 0.3, b.r * 1.12, F.alt, 0.35, 12);
  w.fx.decal(x, y, b.r * 0.9, 'rgba(34,12,4,0.42)', b.groundDur + 1.2);
  w.fx.light(x, y - 30, b.r * 2.6, F.main, 0.45, 0.95);
  w.particles.burst('fire', x, y - 20, 26, { r: b.r * 0.55, speed: 1.4 });
  w.particles.burst('ember', x, y - 20, 16, { r: b.r * 0.5, speed: 2.6 });
  w.shake(9, 0.25);
  sfx(w, 'explosion', x, { pitch: 1.15, vol: 0.7 }); sfx(w, 'fire', x, { pitch: 0.6, vol: 0.9 });
  // eruption: a ring of fire pillars + a tall center column
  const pillars = [];
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + Math.random() * 0.3; pillars.push({ x: x + Math.cos(a) * b.r * 0.84, y: y + Math.sin(a) * b.r * 0.84, h: 110 + Math.random() * 70, w: 18 + Math.random() * 8, d: Math.random() * 0.1 }); }
  pillars.push({ x, y, h: 230, w: 34, d: 0 });
  pillars.sort((a, c) => a.y - c.y);
  spawnEffect(w, { x, y, life: 0.75, topLayer: true, render(e, ctx) {
    ctx.save();
    for (const q of pillars) {
      const k = (e.t - q.d) / 0.62;
      if (k <= 0 || k >= 1) continue;
      const grow = easeOutCubic(Math.min(1, k * 4)), fade = 1 - k * k;
      flameTongue(ctx, q.x, q.y, q.w * (1 - k * 0.45), q.h * grow * (1 - k * 0.35), rgba(F.main, 0.92), rgba(F.alt, 0.95), fade);
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, q.x, q.y - q.h * 0.4 * grow, q.w * 2.4, F.main, 0.6 * fade);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  } });
  // burning ground: counts as light at night (sanity / courage light) and keeps monsters burning while inside
  const src = w.addLightSource ? w.addLightSource({ x, y, r: b.r + TN('sera', 'skill', 'lightPad'), life: b.groundDur, visual: false, color: F.main }) : null;
  const tongues = [];
  for (let i = 0; i < 18; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * b.r * 0.9; tongues.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.92, ph: Math.random() * TAU, sp: 6 + Math.random() * 6, s: 0.6 + Math.random() * 0.6 }); }
  tongues.sort((a, c) => a.y - c.y);
  const life = b.groundDur;
  spawnEffect(w, { x, y, life, topLayer: true, data: { tick: 0 }, update(e, w2, dt) {
    e.data.tick -= dt;
    if (e.data.tick <= 0) {
      e.data.tick += TN('sera', 'skill', 'groundTick');
      for (const en of w2.enemiesInRadius(x, y, b.r)) applyStatus(en, { burn: { dps: b.groundDps * bm, dur: TN('sera', 'skill', 'groundBurnDur') }, source: p });
    }
    if (Math.random() < dt * 22) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * b.r; w2.particles.emit(Math.random() < 0.6 ? 'fire' : 'ember', x + Math.cos(a) * r, y + Math.sin(a) * r - 6, { n: 1, size: 0.8, speed: 0.5 }); }
    if (Math.random() < dt * 2) sfx(w2, 'fire', x, { vol: 0.14, pitch: 0.7 + Math.random() * 0.3 });
  }, ground(e, ctx) {
    const k = Math.min(1, e.t * 6) * Math.min(1, (life - e.t) * 1.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ff5a1a', 0.14 * k);
    ctx.beginPath(); ctx.arc(x, y, b.r, 0, TAU); ctx.fill();
    ctx.restore();
    zoneDisc(ctx, x, y, b.r, F.main, 0.85 * k, 5);
  }, render(e, ctx) {
    const k = Math.min(1, e.t * 5) * Math.min(1, (life - e.t) * 1.5);
    ctx.save();
    for (const t of tongues) {
      const fl = 0.55 + 0.45 * Math.sin(e.t * t.sp + t.ph);
      flameTongue(ctx, t.x, t.y, (11 + 4 * fl) * t.s, (34 + 40 * fl) * t.s, rgba(F.main, 0.88), rgba(F.alt, 0.95), 0.85 * k);
    }
    ctx.restore();
  }, lights(e, L) {
    const k = Math.min(1, (life - e.t) * 1.5);
    L.add(x, y - 20, b.r * 1.7, { color: F.main, intensity: 0.75 * k, glow: 0.35, flicker: 0.25 });
  }, end(e, w2) { if (src && w2.removeLightSource) w2.removeLightSource(src); } });
}

/** One wing of the phoenix (local space, bird facing +x); side = -1 upper, +1 lower; K = span factor (flap). */
const WING = [[-50, 150], [-88, 128], [-52, 118], [-92, 98], [-50, 88], [-88, 66], [-44, 58], [-76, 38], [-36, 28], [-58, 12]];
function wingPath(ctx, side, K) {
  const s = side;
  ctx.beginPath();
  ctx.moveTo(16, s * 4);
  ctx.quadraticCurveTo(26, s * 50 * K, -4, s * 86 * K);
  ctx.quadraticCurveTo(-18, s * 128 * K, WING[0][0], s * WING[0][1] * K);
  for (let i = 1; i < WING.length; i++) {
    const [x, y] = WING[i], [px, py] = WING[i - 1], tip = i % 2 === 1;
    // feather tips curl back like flame tongues
    ctx.quadraticCurveTo((x + px) / 2 + (tip ? -6 : 8), s * ((y + py) / 2 + (tip ? 10 : -4)) * K, x, s * y * K);
  }
  ctx.quadraticCurveTo(-40, s * 4, -30, s * 2);
  ctx.closePath();
}
function drawPhoenix(ctx, x, y, dx, dy, t, F, al, sc) {
  const ang = Math.atan2(dy * 0.8, dx);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  if (dx < 0) ctx.scale(sc, -sc); else ctx.scale(sc, sc);
  ctx.globalAlpha *= al;
  const flap = Math.sin(t * 12), K = 0.68 + 0.32 * flap;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha *= 0.42;
  ctx.drawImage(glowSprite(F.main), -230, -190, 460, 380);
  ctx.globalAlpha /= 0.42;
  // tail streamers
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    for (const [col, wd, al2] of [[F.dark, 20, 0.45], [F.main, 12, 0.65], [F.alt, 4, 0.85]]) {
      ctx.strokeStyle = rgba(col, al2); ctx.lineWidth = wd - Math.abs(i) * 4;
      ctx.beginPath(); ctx.moveTo(-34, i * 4);
      ctx.bezierCurveTo(-100, i * 18 + Math.sin(t * 9 + i) * 14, -170, i * 40 + Math.sin(t * 7 + i * 2) * 22, -250 - Math.abs(i) * 20, i * 58 + Math.sin(t * 8 + i) * 30);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  // wings: layered flame colors from a crimson rim to a white-hot root
  for (const side of [-1, 1]) {
    const kk = K * (side < 0 ? 1 : 0.88);
    for (const [col, k] of [[F.dark, 1], [F.main, 0.84], [F.alt, 0.6], ['#fff6d0', 0.32]]) {
      ctx.save(); ctx.translate(-6 * (1 - k), 0); ctx.scale(k, k);
      wingPath(ctx, side, kk);
      ctx.fillStyle = col; ctx.fill();
      ctx.restore();
    }
    ctx.save(); wingPath(ctx, side, kk); ctx.strokeStyle = rgba('#7a1008', 0.8); ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
  }
  // body + head + beak + crest
  ctx.fillStyle = '#7a1008';
  ctx.beginPath(); ctx.ellipse(0, 0, 54, 19, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = F.main;
  ctx.beginPath(); ctx.ellipse(2, 0, 49, 15, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = F.alt;
  ctx.beginPath(); ctx.ellipse(8, -2, 32, 8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#7a1008';
  ctx.beginPath(); ctx.arc(46, -2, 16, 0, TAU); ctx.fill();
  ctx.fillStyle = F.alt;
  ctx.beginPath(); ctx.arc(46, -2, 13.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff6d0';
  ctx.beginPath(); ctx.arc(48, -5, 6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd23a'; ctx.strokeStyle = '#7a1008'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(57, -7); ctx.lineTo(76, 0); ctx.lineTo(57, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2a0604';
  ctx.beginPath(); ctx.arc(52, -6, 2.6, 0, TAU); ctx.fill();
  // flame crest sweeping back from the head
  for (let i = 0; i < 3; i++) {
    const fl = 1 + Math.sin(t * 14 + i * 2) * 0.12;
    ctx.save(); ctx.translate(38 - i * 9, -10); ctx.rotate(-1.05 - i * 0.28);
    ctx.fillStyle = '#7a1008'; flame(ctx, 0, 0, 6.5, (30 - i * 5) * fl);
    ctx.fillStyle = F.main; flame(ctx, 0, -1, 4.6, (26 - i * 5) * fl);
    ctx.fillStyle = F.alt; flame(ctx, 0, -1, 2.4, (16 - i * 3) * fl);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 6, 0, 34, '#fff2c0', 0.45);
  ctx.restore();
}

// ------------------------------------------------------------------ Garrick helpers
function starFlash(world, x, y, size, rot) {
  return spawnEffect(world, { x, y: y + 200, life: 0.09, topLayer: true, render(e, ctx) {
    const k = e.t / 0.09;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = rgba('#ffe9a0', 0.95 * (1 - k));
    starPath(ctx, x, y, 34 * size * (0.8 + 0.5 * k), 0.28, 6, rot); ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 1 - k);
    starPath(ctx, x, y, 16 * size, 0.35, 6, rot + 0.3); ctx.fill();
    ctx.restore();
  } });
}
/** Black-powder discharge: muzzle flash star, sparks, billowing smoke, recoil kick, light. */
function musketBlast(world, p, a, power) {
  const m = handPos(p, a), ca = Math.cos(a), sa = Math.sin(a);
  const mx = m.x + ca * 12, my = m.y - m.z + sa * 8;
  muzzleFx(world, mx, my, a, '#ffd27a', 1.05 * power);
  starFlash(world, mx + ca * 10, my + sa * 4, power, a);
  world.particles.burst('spark', mx + ca * 14, my, Math.round(4 + 3 * power), { color: '#ffd27a', speed: 1.5, r: 6 });
  smokeFx(world, m.x + ca * 22, m.y + sa * 16, m.z, a, power);
  p.recoilT = 0.16; p.recoilPx = Math.min(18, 8 * power);
  if (world.camera && world.camera.kick) world.camera.kick(-ca, -sa, 3 + 3 * power);
  world.fx.light(mx, my, 230 * Math.sqrt(power), '#ffc860', 0.12, 1);
}
/** Lingering hot tracer from the muzzle to a (piercing) round, fading out. */
function tracerFx(world, pr, x0, y0, F) {
  const life = pr.life + 0.45;
  return spawnEffect(world, { x: x0, y: y0 + 300, life, topLayer: true, data: { ex: pr.x, ey: pr.y - pr.z }, update(e) {
    if (!pr.dead) { e.data.ex = pr.x; e.data.ey = pr.y - pr.z; }
  }, render(e, ctx) {
    const al = 1 - e.t / life, ex = e.data.ex, ey = e.data.ey;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(F.main, 0.2 * al); ctx.lineWidth = 22 * (0.4 + 0.6 * al);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.55 * al * al); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.restore();
  } });
}
const bulletHit = (w, t, pr) => {
  impactFx(w, pr.x, pr.y - pr.z, '#fff2c0', 0.8 * pr.size);
  w.particles.burst('spark', pr.x, pr.y - pr.z, 4, { color: '#ffd27a', speed: 1.3 });
};
const bulletEnd = (w, pr) => { if (!pr.hits || !pr.hits.size) w.particles.burst('dust', pr.x, pr.y, 2, { r: 6 }); };

// ================================================================== abilities
export const ABILITIES_V2 = {
  // ------------------------------------------------------------------ Brakka (Orc Berserker)
  brakka_basic: { cast(world, p, aim) {
    const b = S(p).basic, k = p.stats.arc || 1, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
    const raging = p.rage && p.rage.t > 0;
    const arc = Math.min(TAU * TN('brakka', 'basic', 'arcCap'), b.arc * DEG * k), range = b.range * k * (raging ? TN('brakka', 'basic', 'rageRangeMul') : 1);
    const hits = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys' });
    slashFx(world, p.x + ca * 4, chestY(p) + sa * 8, a, range * 1.1, arc * 1.04, raging ? '#ff3a1a' : F.main, F.core,
      { flip: p.swing < 0, dur: 0.26, width: 0.62, edge: raging ? '#ff1a0a' : '#ff2a10', solid: raging ? '#9a0c06' : '#c4300e' });
    if (hits.length) {
      if (world.camera && world.camera.kick) world.camera.kick(ca, sa, 4 + Math.min(5, hits.length));
      for (const t of hits) impactFx(world, t.x, t.y - t.height * 0.45, F.alt, 0.95);
      if (hits.length >= 3) { world.hitstop(0.05); world.shake(5 + Math.min(6, hits.length), 0.14); }
      sfx(world, 'hit_heavy', p.x, { vol: 0.32, pitch: 1.25 });
    }
    world.particles.burst('dust', p.x + ca * 40, p.y + sa * 20, 3, { r: 18 });
    sfx(world, 'slash', p.x, { pitch: 0.6 + Math.random() * 0.12, vol: 1 });
  } },
  brakka_skill: { cast(world, p) {
    const b = S(p).skill, F = p.hero.fx;
    p.whirl = b.dur;
    world.fx.ring(p.x, p.y, 20, b.r * 1.15, F.main, 0.3, 10);
    world.particles.burst('dust', p.x, p.y, 14, { r: 50 });
    if (world.camera && world.camera.kick) world.camera.kick(0, 1, 4);
    sfx(world, 'dash', p.x, { pitch: 0.65 }); sfx(world, 'slash', p.x, { pitch: 0.5 });
    const streaks = [];
    for (let i = 0; i < 8; i++) streaks.push({ r: 0.45 + Math.random() * 0.6, a: Math.random() * TAU, len: 0.6 + Math.random() * 0.8, w: 2 + Math.random() * 3 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, data: { tick: TN('brakka', 'skill', 'firstTick'), ang: 0, n: 0 }, update(e, w, dt) {
      if (p.downed || p.dead) { e.t = e.life; return; }
      const D = e.data;
      e.x = p.x; e.y = p.y; D.ang += dt * 16;
      D.tick -= dt;
      if (D.tick <= 0) {
        D.tick += b.tick; D.n++;
        const hs = hitCircle(w, p, p.x, p.y, b.r, b.dmg, { kind: 'phys', isSkill: true, silent: D.n % 2 === 0 });
        for (const en of w.enemiesInRadius(p.x, p.y, b.r + TN('brakka', 'skill', 'pullPad'))) {
          if (en.boss || en.elite || en.untargetable) continue;
          const dx = p.x - en.x, dy = p.y - en.y;
          if (dx * dx + dy * dy > TN('brakka', 'skill', 'pullMinDist') * TN('brakka', 'skill', 'pullMinDist')) en.applyKnockback(dx, dy, b.pull);
        }
        if (hs.length) {
          w.shake(2 + Math.min(4, hs.length * 0.6), 0.08);
          for (const t of hs) w.particles.emit('spark', t.x, t.y - t.height * 0.5, { n: 2, color: F.alt, speed: 1.2 });
        }
        sfx(w, 'slash', p.x, { vol: 0.45, pitch: 0.68 + (D.n % 3) * 0.12 });
      }
      if (Math.random() < dt * 45) {
        const a = D.ang + Math.random() * 0.6;
        w.particles.emit('spark', p.x + Math.cos(a) * b.r * 0.92, p.y - p.height * 0.3 + Math.sin(a) * b.r * 0.4, { n: 1, color: Math.random() < 0.5 ? F.main : F.alt, speed: 1.4 });
      }
      if (Math.random() < dt * 24) { const a = Math.random() * TAU; w.particles.emit('dust', p.x + Math.cos(a) * b.r * 0.85, p.y + Math.sin(a) * b.r * 0.55, { n: 1 }); }
    }, render(e, ctx) {
      const k = Math.min(1, e.t * 7) * Math.min(1, (e.life - e.t) * 5);
      const cy = p.y - p.height * 0.3, rx = b.r * 0.95, ry = rx * 0.42, A = e.data.ang;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(F.main, 0.13 * k); ctx.lineWidth = 34;
      ctx.beginPath(); ctx.ellipse(p.x, cy, rx, ry, 0, 0, TAU); ctx.stroke();
      for (const s of streaks) {
        const a0 = A * (0.75 + s.r * 0.45) + s.a;
        ctx.strokeStyle = rgba(F.alt, 0.32 * k); ctx.lineWidth = s.w;
        ctx.beginPath(); ctx.ellipse(p.x, cy - 12 + s.r * 16, rx * s.r, ry * s.r, 0, a0, a0 + s.len); ctx.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const a0 = A + (i * TAU) / 3;
        ctx.strokeStyle = rgba(F.main, 0.34 * k); ctx.lineWidth = 24;
        ctx.beginPath(); ctx.ellipse(p.x, cy, rx, ry, 0, a0, a0 + 1.5); ctx.stroke();
        ctx.strokeStyle = rgba('#ff7a3a', 0.85 * k); ctx.lineWidth = 9;
        ctx.beginPath(); ctx.ellipse(p.x, cy, rx * 0.97, ry * 0.97, 0, a0 + 0.45, a0 + 1.5); ctx.stroke();
        ctx.strokeStyle = rgba('#fff0c8', 0.9 * k); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(p.x, cy, rx * 0.95, ry * 0.95, 0, a0 + 1.05, a0 + 1.5); ctx.stroke();
      }
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 40, b.r * 1.5, { color: F.main, intensity: 0.55, glow: 0.4 }); } });
  } },
  brakka_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx, R = p.rage;
    if (!R) return;
    R.t = b.dur; R.dur = b.dur; R.aspd = b.aspd; R.dmg = b.dmg; R.steal = b.steal; R.scale = b.scale;
    world.fx.flashScreen('#ff2a1a', 0.3, 0.16);
    world.fx.ring(p.x, p.y, 20, 280, F.main, 0.5, 14);
    world.fx.ring(p.x, p.y, 10, 180, F.alt, 0.4, 6);
    world.fx.light(p.x, p.y - 50, 420, F.main, 0.6, 1);
    world.particles.burst('smoke', p.x, p.y - p.height * 0.8, 10, { r: 30 });
    world.particles.burst('ember', p.x, p.y - 50, 16, { r: 40, speed: 1.8 });
    world.shake(9, 0.35);
    sfx(world, 'boss_roar', p.x, { pitch: 1.35, vol: 0.5, duck: 0.75 }); sfx(world, 'fire', p.x, { pitch: 0.6, vol: 0.6 });
    floatLabel(world, p, 'RAGE', '#ff5a3a');
    if (p.hero.voice && p.hero.voice.rage) p.say(p.hero.voice.rage, 1.6);
    const tongues = [];
    for (let i = 0; i < 7; i++) tongues.push({ x: (i / 6 - 0.5) * 1.1, ph: Math.random() * TAU, sp: 5 + Math.random() * 4, h: 0.35 + Math.random() * 0.3 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, sortBias: -3, data: { last: p.track ? p.track.dmg : 0, acc: 0, healT: TN('brakka', 'ult', 'healFirst'), slam: false, cancel: false }, update(e, w, dt) {
      const D = e.data;
      if (p.downed || p.dead) { D.cancel = true; R.t = 0; p.hopT = 0; p.poseT = 0; e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      // lifesteal from every point of damage Brakka deals (hits, burns, procs)
      const tot = p.track ? p.track.dmg : 0, dealt = tot - D.last;
      D.last = tot;
      if (dealt > 0) D.acc += dealt * b.steal;
      D.healT -= dt;
      if (D.healT <= 0 && D.acc >= 1) {
        D.healT = TN('brakka', 'ult', 'healEvery');
        const n = Math.floor(D.acc); D.acc -= n;
        if (heal(w, p, n, p) > 0) w.particles.burst('spark', p.x, p.y - p.height * 0.6, 4, { color: '#ff3a3a', r: 26 });
      }
      // steam + embers
      if (Math.random() < dt * 9) w.particles.emit('smoke', p.x + (Math.random() - 0.5) * 50, p.y - p.height * (0.75 + Math.random() * 0.4), { n: 1, size: 0.6, speed: 0.4 });
      if (Math.random() < dt * 14) w.particles.emit('ember', p.x + (Math.random() - 0.5) * 60, p.y - Math.random() * p.height, { n: 1, size: 0.6, speed: 0.6 });
      // Earthsplitter: leap in the last moments, slam at the end
      if (!D.slam && e.t >= e.life - b.leap) {
        D.slam = true;
        p.casting = Math.max(p.casting, b.leap + TN('brakka', 'ult', 'leapLock'));
        if (p.act) p.act.on = false;
        p.poseF = 2; p.poseT = b.leap; p.hopT = b.leap; p.hopDur = b.leap; p.hopH = 90;
        sfx(w, 'dash', p.x, { pitch: 0.6 });
        w.particles.burst('dust', p.x, p.y, 8, { r: 20 });
      }
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3), pulse = 0.75 + 0.25 * Math.sin(e.t * 9);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rgba(F.main, 0.18 * k * pulse);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 74, 28, 0, 0, TAU); ctx.fill();
      ctx.restore();
      if (e.data.slam) { const q = 1 - Math.max(0, e.life - e.t) / b.leap; zoneDisc(ctx, p.x, p.y, b.slamR * (0.55 + 0.45 * q), F.main, 0.85 * q, 5); }
    }, render(e, ctx) {
      // red aura flames licking up behind Brakka (sorted just before him, so the sprite stays readable)
      const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 3);
      const h = p.height * (p.scaleK || 1), by = p.y - (p.hopOffset ? p.hopOffset() : 0);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, by - h * 0.5, h * 0.85, '#ff2a1a', 0.3 * k);
      for (const tg of tongues) {
        const fl = 0.6 + 0.4 * Math.sin(e.t * tg.sp + tg.ph), tx = p.x + tg.x * h * 0.8, th = h * (tg.h + 0.25) * fl, ty = by - h * 0.05 - Math.abs(tg.x) * h * 0.25;
        ctx.fillStyle = rgba('#ff3a1a', 0.45 * k); flame(ctx, tx, ty, 11 * fl + 6, th);
        ctx.fillStyle = rgba('#ffb03a', 0.4 * k); flame(ctx, tx, ty, 5 * fl + 3, th * 0.6);
      }
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, 260, { color: '#ff4a2a', intensity: 0.55, glow: 0.3, flicker: 0.3 }); },
    end(e, w) { R.t = 0; if (!e.data.cancel && !p.downed) earthsplitter(w, p, b, F); } });
  } },

  // ------------------------------------------------------------------ Lisa (id 'sera', Flame Sorceress)
  sera_basic: { cast(world, p, aim) {
    const b = S(p).basic, n = p.stats.projectiles || 1, F = p.hero.fx, bm = burnMul(p);
    fan(aim.angle, n, (n - 1) * TN('sera', 'basic', 'fanDeg') * DEG, (a) => shoot(world, p, a, { style: 'lance', speed: b.speed, dmg: b.dmg, color: F.main, core: F.core, streak: F.dark,
      glow: 130, kind: 'fire', life: b.range / b.speed, radius: TN('sera', 'basic', 'lanceR'), hitOpts: { burn: { dps: b.burnDps * bm, dur: b.burnDur } },
      onHit(w, t, pr) { impactFx(w, pr.x, pr.y - pr.z, F.alt, 0.75); w.particles.burst('ember', pr.x, pr.y - pr.z, 3, { speed: 1.4 }); } }));
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.85);
    sfx(world, 'fire', p.x, { vol: 0.42, pitch: 1.45 + Math.random() * 0.2 });
  } },
  sera_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, bm = burnMul(p);
    const c = infernoPoint(world, p, aim, b), x = c.x, y = c.y;
    const m = handPos(p, aim.angle), sx = m.x, sy = m.y - m.z;
    muzzleFx(world, sx, sy, -Math.PI / 2, F.main, 1.2);
    world.particles.burst('fire', sx, sy, 8, { r: 10, speed: 1 });
    sfx(world, 'fire', p.x, { pitch: 0.85, vol: 0.7 });
    // a comet of fire arcs from her staff onto the spot while the field charges
    const mx = (sx + x) / 2, my = Math.min(sy, y) - 170;
    spawnEffect(world, { x, y, life: b.tel, topLayer: true, data: { qx: sx, qy: sy }, update(e, w, dt) {
      const k = Math.min(1, e.t / b.tel), u = 1 - k;
      e.data.qx = u * u * sx + 2 * u * k * mx + k * k * x; e.data.qy = u * u * sy + 2 * u * k * my + k * k * (y - 12);
      if (Math.random() < dt * 60) w.particles.emit('fire', e.data.qx, e.data.qy, { n: 1, size: 0.9, speed: 0.3 });
    }, render(e, ctx) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, e.data.qx, e.data.qy, 46, F.main, 0.95); glow(ctx, e.data.qx, e.data.qy, 16, '#ffffff', 0.95);
      ctx.restore();
    }, lights(e, L) { L.add(e.data.qx, e.data.qy, 220, { color: F.main, intensity: 0.8, glow: 0.5 }); } });
    world.fx.telegraphCircle(x, y, b.r, b.tel, { color: F.main, team: 'player', alpha: 0.9, onDone(w) { infernoErupt(w, p, x, y, b, F, bm); } });
  } },
  sera_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, bm = burnMul(p), a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
    const x0 = p.x + ca * TN('sera', 'ult', 'startOffset'), y0 = p.y + sa * TN('sera', 'ult', 'startOffset'), len = b.len, fly = len / b.speed, life = fly + b.trail;
    const hit = new Set(), healed = new Set([p]);
    const step = 44, tongues = [];
    for (let d = step * 0.5; d < len; d += step) {
      const off = (Math.random() - 0.5) * b.trailW * 0.7;
      tongues.push({ d, x: x0 + ca * d - sa * off, y: y0 + sa * d + ca * off, ph: Math.random() * TAU, sp: 6 + Math.random() * 6, s: 0.7 + Math.random() * 0.6 });
    }
    sfx(world, 'fire', p.x, { pitch: 0.5, vol: 1 }); sfx(world, 'explosion', p.x, { pitch: 1.4, vol: 0.45 }); sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.5 });
    world.fx.flashScreen(F.main, 0.25, 0.14);
    world.shake(6, 0.3);
    world.particles.burst('fire', x0, y0 - 80, 16, { r: 30, speed: 1.6 });
    spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { d: 0, tick: TN('sera', 'ult', 'trailFirstTick') }, update(e, w, dt) {
      const D = e.data;
      if (D.d < len) {
        D.d = Math.min(len, D.d + b.speed * dt);
        const hx = x0 + ca * D.d, hy = y0 + sa * D.d;
        const first = hit.size === 0;
        const hs = hitCircle(w, p, hx, hy, b.width / 2, b.dmg, { kind: 'fire', exclude: hit, burn: { dps: b.burnDps * bm, dur: b.burnDur }, knockback: TN('sera', 'ult', 'knockback'), kx: ca, ky: sa, isUlt: true, heavy: first });
        for (const t of hs) impactFx(w, t.x, t.y - t.height * 0.5, F.alt, 1.3);
        if (hs.length) w.shake(4 + Math.min(6, hs.length), 0.15);
        for (const al of w.playersInRadius(hx, hy, b.width / 2 + TN('sera', 'ult', 'healPad'))) {
          if (healed.has(al)) continue;
          healed.add(al); heal(w, al, b.heal * powerCurve(p), p);
          w.particles.burst('heal', al.x, al.y - 50, 8, { r: 20 });
        }
        w.particles.emit('fire', hx + (Math.random() - 0.5) * 60, hy - 70 + (Math.random() - 0.5) * 40, { n: 3, size: 1.1, speed: 0.6 });
        if (Math.random() < 0.6) w.particles.emit('ember', hx, hy - 80, { n: 2, speed: 1.4 });
      }
      // the fire trail keeps monsters burning
      D.tick -= dt;
      if (D.tick <= 0 && e.t < life - 0.3) {
        D.tick = TN('sera', 'ult', 'trailTick');
        const hw = b.trailW / 2;
        for (const en of w.enemies) {
          if (en.dead || en._killed || en.untargetable) continue;
          const u = Math.max(0, Math.min(D.d, (en.x - x0) * ca + (en.y - y0) * sa));
          const px = x0 + ca * u, py = y0 + sa * u, rr = hw + (en.r || 0);
          if ((en.x - px) ** 2 + (en.y - py) ** 2 < rr * rr) applyStatus(en, { burn: { dps: b.trailDps * bm, dur: TN('sera', 'ult', 'trailBurnDur') }, source: p });
        }
      }
      if (Math.random() < dt * 18) {
        const t = tongues[Math.floor(Math.random() * tongues.length)];
        if (t && t.d < D.d) w.particles.emit(Math.random() < 0.5 ? 'fire' : 'ember', t.x, t.y - 10, { n: 1, size: 0.7, speed: 0.4 });
      }
    }, ground(e, ctx) {
      const fade = Math.min(1, (life - e.t) / 0.9), D = e.data;
      const hx = x0 + ca * D.d, hy = y0 + sa * D.d;
      ctx.save(); ctx.lineCap = 'round';
      ctx.globalAlpha *= fade;
      ctx.strokeStyle = 'rgba(40,14,6,0.32)'; ctx.lineWidth = b.trailW;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(F.main, 0.22); ctx.lineWidth = b.trailW * 0.7;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.strokeStyle = rgba(F.alt, 0.3); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.restore();
      if (D.d < len) drawShadow(ctx, hx, hy, 110, 24, 0.28);
    }, render(e, ctx) {
      const D = e.data, fade = Math.min(1, (life - e.t) / 0.9);
      ctx.save();
      for (const t of tongues) {
        if (t.d > D.d) break;
        const age = (D.d - t.d) / b.speed, grow = Math.min(1, age * 6), fl = 0.55 + 0.45 * Math.sin(e.t * t.sp + t.ph);
        flameTongue(ctx, t.x, t.y, (8 + 4 * fl) * t.s, (24 + 34 * fl) * t.s * grow, rgba(F.main, 0.85), rgba(F.alt, 0.95), 0.85 * fade);
      }
      ctx.restore();
      if (D.d < len) {
        const hx = x0 + ca * D.d, hy = y0 + sa * D.d, z = 92 + Math.sin(e.t * 7) * 8;
        const grow = Math.min(1, e.t / 0.14), out = Math.min(1, (len - D.d) / 140);
        drawPhoenix(ctx, hx, hy - z, ca, sa, e.t, F, Math.min(grow, 0.35 + 0.65 * out), (0.45 + 0.55 * grow) * 1.15);
      }
    }, lights(e, L) {
      const D = e.data, fade = Math.min(1, (life - e.t) / 0.9);
      if (D.d < len) L.add(x0 + ca * D.d, y0 + sa * D.d - 90, 340, { color: F.main, intensity: 0.95, glow: 0.6 });
      for (let i = 1; i <= 3; i++) { const d = D.d * (i / 3.5); L.add(x0 + ca * d, y0 + sa * d - 10, 200, { color: F.main, intensity: 0.5 * fade, glow: 0.25, flicker: 0.25 }); }
    } });
  } },

  // ------------------------------------------------------------------ Garrick (Musketeer)
  garrick_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, T = trait(p), n = p.stats.projectiles || 1;
    const steady = T.still != null && (p.stillT || 0) >= T.still;
    p.stillT = 0;
    const crit = steady ? rng.chance(Math.min(1, critBase(p, null) + (T.crit || 0))) : undefined;
    const dmg = b.dmg * (steady ? T.dmgMul || T.dmg || 1 : 1);
    fan(aim.angle, n, (n - 1) * TN('garrick', 'basic', 'fanDeg') * DEG, (a) => shoot(world, p, a, { style: 'bullet', speed: b.speed, dmg, color: steady ? '#ffe27a' : F.main, core: F.core,
      glow: steady ? 110 : 80, kind: 'phys', life: b.range / b.speed, radius: TN('garrick', 'basic', 'bulletR'), knockback: b.knockback, size: steady ? 1.2 : 1,
      hitOpts: crit === undefined ? null : { crit }, onHit: bulletHit, onExpire: bulletEnd }));
    musketBlast(world, p, aim.angle, steady ? 1.15 : 1);
    if (steady) world.particles.burst('spark', p.x, p.y - p.height * 0.9, 3, { color: '#ffe27a', r: 12 });
    sfx(world, 'thunder', p.x, { pitch: 2.0 + Math.random() * 0.15, vol: 0.34, duck: false }); sfx(world, 'hit_heavy', p.x, { pitch: 1.5, vol: 0.32 });
  } },
  garrick_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
    const m = handPos(p, a);
    p.stillT = 0;
    const pr = shoot(world, p, a, { style: 'bullet', speed: b.speed, dmg: b.dmg, pierce: TN('garrick', 'skill', 'pierce'), size: 2.1, color: F.main, core: '#ffffff', glow: 230,
      kind: 'phys', life: b.range / b.speed, radius: TN('garrick', 'skill', 'shotR'), knockback: b.knockback, hitOpts: { isSkill: true, heavy: true },
      onHit(w, t, q) {
        impactFx(w, t.x, t.y - t.height * 0.5, F.main, 1.6);
        w.particles.burst('spark', t.x, t.y - t.height * 0.5, 8, { color: '#ffe9a0', speed: 1.8 });
        w.shake(5, 0.12);
      } });
    tracerFx(world, pr, m.x, m.y - m.z, F);
    musketBlast(world, p, a, 2.2);
    smokeFx(world, p.x - ca * 10, p.y + 4, 30, a + Math.PI, 1.4, { ring: true, n: 6, sortBias: -10 });
    world.fx.ring(m.x + ca * 20, m.y + sa * 12, 10, 130, '#fff2c0', 0.25, 8);
    world.shake(12, 0.3); world.hitstop(0.07);
    if (world.camera && world.camera.kick) world.camera.kick(-ca, -sa, 12);
    sfx(world, 'thunder', p.x, { pitch: 1.25, vol: 0.8 }); sfx(world, 'explosion', p.x, { pitch: 1.5, vol: 0.5 });
    if (Math.random() < 0.4 && p.hero.voice && p.hero.voice.reload) p.say(p.hero.voice.reload, 1.3);
  } },
  garrick_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a), dur = b.dist / b.speed;
    const hit = new Set();
    p.casting = dur + TN('garrick', 'ult', 'castPad'); p.invuln = Math.max(p.invuln, dur + TN('garrick', 'ult', 'invulnPad')); p.bashing = dur; p.poseF = 2; p.poseT = dur + 0.02;
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    sfx(world, 'dash', p.x, { pitch: 0.7 }); sfx(world, 'shield', p.x, { pitch: 0.8, vol: 0.6 });
    world.particles.burst('dust', p.x, p.y, 12, { r: 20 });
    if (world.camera && world.camera.kick) world.camera.kick(ca, sa, 8);
    spawnEffect(world, { x: p.x, y: p.y, life: dur, data: { after: 0, cancel: false }, update(e, w, dt) {
      if (p.downed) { e.data.cancel = true; p.bashing = 0; p.poseT = 0; e.t = e.life; return; }
      p.x += ca * b.speed * dt; p.y += sa * b.speed * dt; w.clampToArena(p);
      const hs = hitCircle(w, p, p.x + ca * TN('garrick', 'ult', 'hitFwdX'), p.y + sa * TN('garrick', 'ult', 'hitFwdY'), TN('garrick', 'ult', 'hitR'), b.dmg, { stun: b.stun, exclude: hit, knockback: TN('garrick', 'ult', 'knockback'), isUlt: true, kind: 'phys', heavy: hit.size === 0 });
      for (const t of hs) { impactFx(w, t.x, t.y - t.height * 0.5, F.main, 1.2); w.particles.burst('spark', t.x, t.y - t.height * 0.5, 6, { color: '#ffffff' }); }
      if (hs.length) w.shake(6, 0.12);
      e.data.after -= dt;
      if (e.data.after <= 0) { e.data.after = 0.03; w.fx.afterimage(`${p.hero.sprite}_2`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: F.alt, dur: 0.24, alpha: 0.5 }); }
      if (Math.random() < 0.7) w.particles.emit('dust', p.x - ca * 18, p.y, { n: 1 });
    }, top(e, ctx) {
      const m = handPos(p, a), k = 1 - e.t / e.life;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, m.x + ca * 30, m.y - m.z, 60, F.alt, 0.6 * k + 0.2);
      glow(ctx, m.x + ca * 30, m.y - m.z, 18, '#ffffff', 0.9);
      ctx.restore();
    }, end(e, w) {
      p.bashing = 0;
      if (e.data.cancel || p.downed) return;
      // point-blank blast
      p.poseF = 3; p.poseT = 0.34; p.facing = Math.abs(ca) > 0.15 ? (ca > 0 ? 1 : -1) : p.facing;
      const hs = hitArc(w, p, p.x, p.y, a, b.blastArc * DEG, b.blastR, b.blastDmg, { knockback: b.knockback, isUlt: true, heavy: true, kind: 'phys' });
      for (const t of hs) impactFx(w, t.x, t.y - t.height * 0.5, F.main, 1.4);
      musketBlast(w, p, a, 2.2);
      const m = handPos(p, a);
      smokeFx(w, m.x + ca * 60, m.y + sa * 40, m.z * 0.7, a, 1.7, { ring: true, n: 7, life: 1.2 });
      w.fx.burst(m.x + ca * 70, m.y + sa * 50, 110, F.main);
      w.fx.light(m.x, m.y - m.z, 420, '#ffc860', 0.25, 1);
      w.shake(14, 0.35); w.hitstop(0.08);
      sfx(w, 'thunder', p.x, { pitch: 1.0, vol: 1 }); sfx(w, 'explosion', p.x, { pitch: 1.1, vol: 0.7 });
      // cone of fire from the barrel
      spawnEffect(w, { x: p.x, y: p.y, life: 0.26, topLayer: true, render(ef, ctx) {
        const k = ef.t / 0.26, R = b.blastR * (0.5 + 0.6 * easeOutCubic(k)), half = (b.blastArc * DEG) / 2, sx = m.x, sy = m.y - m.z;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.translate(sx, sy); ctx.scale(1, 0.78);
        const pa = a; // the 0.78 squash maps the ground angle onto the 3/4 view
        for (const [col, rk, al] of [[F.dark, 1, 0.35], [F.main, 0.8, 0.55], ['#fff6d0', 0.5, 0.75]]) {
          ctx.fillStyle = rgba(col, al * (1 - k));
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * rk, pa - half * rk, pa + half * rk); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      } });
    } });
  } },
};
