// V3 boss kits (GDD_V3 §10): Grogg the Toad King (mire), Zephyra the Storm Griffin (sky), Queen Arachnia the Crystal
// Spider (crystal). Same contract as bosses_kits.js / bosses_v2.js ({attacks:[{id, weight, start}], phase2, update,
// death, aura, ground/top/lights}); merged into KITS by bosses.js. Every hit is announced by a fill-up telegraph
// (>= 0.35 s). `e.mem.hidden` = airborne boss (untargetable + invulnerable, no aura ring / footsteps).
//   Grogg     tongue lash (line, yanks heroes in), belly-flop (big circle + mud pools), poison spit pools, croak
//             (summons swamp frogs). Phase 2 SWAMP GAS: drifting poison clouds roam the marsh until he falls.
//   Zephyra   dive-bomb (line across the arena), wind gust (knockback ring), lightning strikes (circles, shock),
//             feather volley (fan of aimed feathers). Phase 2 STORM: a roaming tornado + she flies off and strafes
//             the arena in telegraphed passes, then crashes back down.
//   Arachnia  web shots (slowing web zones), crystal spike lines (one per hero), leg stabs (rapid circles),
//             spiderlings. Phase 2 SHARD STORM: crystal shards rain on red circles + permanent web zones.
// Must NOT import enemy.js.
import { rng, clamp } from '../core/math.js';
import { hitCircle, hitLine } from './combat.js';
import { drawShadow } from '../core/render.js';
import { sfx, impactFx, inBounds, rayToBounds, setLine, TAU } from './enemy_ai.js';
import { dashAttack } from './enemy_ai_v2.js';
import { landed, groundHazard, lobShot, lightningStrike, gasCloud, crystalSpikes, MUD, CRYSTAL } from './enemy_v2_fx.js';
import { mudBurst, crystalBurst, featherPuff } from './enemy_ai_v3.js';
import { aliveTargets, live, converge, spotsAround, summon, hide, tornado } from './bosses_v2.js';

const WIND = ['#ffffff', '#dfefff', '#c8d8f0'];
const WIND_TWISTER = { floor: '#24304a', a: '#e8f0fa', b: '#a8bcd8', line: '#4a5a7a', hi: '#ffffff', dust: WIND };

// =================================================================== Grogg the Toad King (mire)
function tkTongue(w, e, t) {
  const T = e.def.attacks.tongue, a = e.angleTo(t);
  const x0 = e.x + Math.cos(a) * e.r * 0.6, y0 = e.y + Math.sin(a) * e.r * 0.4;
  const len = Math.max(200, Math.min(T.len, rayToBounds(w, x0, y0, a, 20))), wd = T.width;
  const tel = w.fx.telegraphLine(x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len, wd, T.time);
  e.aimAngle = a; e.faceAngle(a);
  sfx(w, 'boss_roar', e.x, { vol: 0.35, pitch: 1.5 });
  const S = { ext: 0 };
  e.startAction({ windup: T.time, tel, pose: 2, light: '#ff8aa0', active: 0.5, recover: 0.6,
    windupTick(w2, en, dt, k) { en.sxMul = 1 + 0.08 * k; en.syMul = 1 - 0.05 * k; },
    strike(w2, en) {
      en.sxMul = en.syMul = 1;
      const hit = hitLine(w2, en, x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len, wd, en.dmg(T.dmg), { team: 'enemy', knockback: 0, heavy: true });
      for (const p of landed(w2, en, hit)) {                            // yank the hero in front of the toad
        const d = Math.hypot(p.x - en.x, p.y - en.y);
        if (p.applyKnockback) p.applyKnockback(en.x - p.x, en.y - p.y, clamp(d - en.r - 70, 0, T.pull));
        w2.fx.number(p.x, p.y - (p.height || 100) - 24, 0, { text: 'YANK!', color: '#ff8aa0' });
      }
      sfx(w2, 'slash', en.x, { vol: 0.8, pitch: 0.6 });
      w2.shake(5, 0.2);
    },
    during(w2, en, dt, k) { S.ext = k < 0.3 ? k / 0.3 : Math.max(0, 1 - (k - 0.3) / 0.7); },
    top(ctx, w2, en) {
      if (en.state !== 'strike') return;
      const L = len * S.ext, sx = x0, sy = y0 - en.drawH * 0.3, ex = x0 + Math.cos(a) * L, ey = y0 + Math.sin(a) * L - 36;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#4a0c1c'; ctx.lineWidth = 28;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + ex) / 2, (sy + ey) / 2 - 20, ex, ey); ctx.stroke();
      ctx.strokeStyle = '#ff7a9a'; ctx.lineWidth = 19;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + ex) / 2, (sy + ey) / 2 - 20, ex, ey); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,220,230,0.6)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(sx, sy - 4); ctx.quadraticCurveTo((sx + ex) / 2, (sy + ey) / 2 - 26, ex, ey - 4); ctx.stroke();
      ctx.fillStyle = '#ff5a86'; ctx.strokeStyle = '#4a0c1c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(ex, ey, 22, 16, a, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    } });
}
function tkFlop(w, e, t) {
  const F = e.def.attacks.flop, p2 = e.phase === 2, m = e.mem;
  m.flopCd = 5;
  const tg = live(e, t), q = inBounds(w, tg.x, tg.y, 100), tx = q.x, ty = q.y, x0 = e.x, y0 = e.y;
  const tel = w.fx.telegraphCircle(tx, ty, F.r, F.rise + F.air);
  e.faceTo(tg);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.1 });
  let jt = 0;
  e.startAction({ windup: F.rise, tel, pose: 2, active: F.air + 0.05, recover: 0.9,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.3 * k; en.sxMul = 1 + 0.18 * k; if (Math.random() < dt * 20) w2.particles.emit('dust', en.x + rng.range(-en.r, en.r), en.y, { n: 1, colors: MUD }); },
    strike(w2, en) { en.syMul = 1.25; en.sxMul = 0.85; mudBurst(w2, en.x, en.y, 10, en.r); sfx(w2, 'dash', en.x, { vol: 0.8, pitch: 0.4 }); },
    during(w2, en, dt) {
      jt += dt;
      const k = clamp(jt / F.air, 0, 1);
      en.x = x0 + (tx - x0) * k; en.y = y0 + (ty - y0) * k; en.z = Math.sin(k * Math.PI) * F.peak; en.moving = true;
      if (k < 1) return false;
      en.z = 0; en.sxMul = 1.25; en.syMul = 0.8;
      w2.clampToArena(en);
      hitCircle(w2, en, tx, ty, F.r, en.dmg(F.dmg), { team: 'enemy', knockback: 300, heavy: true, stun: 0.35 });
      impactFx(w2, tx, ty, F.r, '#c8d890', 20);
      mudBurst(w2, tx, ty, 20, F.r * 0.6);
      w2.fx.ring(tx, ty, F.r, F.r * 2.1, '#a89060', 0.5, 10);          // splash wave
      const M = F.mud, n = M.n + (p2 ? 2 : 0);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rng.range(-0.3, 0.3), d = F.r * rng.range(0.85, 1.2);
        const q2 = inBounds(w2, tx + Math.cos(a) * d, ty + Math.sin(a) * d * 0.7, 50);
        groundHazard(w2, en, q2.x, q2.y, { kind: 'mud', r: M.r, life: M.life, slow: { amt: 0.35, dur: 0.6 } });
      }
      sfx(w2, 'explosion', tx, { vol: 0.9, pitch: 0.5 });
      return true;
    },
    cancel(w2, en) { en.z = 0; } });
}
function tkSpit(w, e, t) {
  const S = e.def.attacks.spit, n = S.count + (e.phase === 2 ? 1 : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 140, 320);
  spots.forEach((q, i) => lobShot(w, e, q.x, q.y, { style: 'venom', r: S.r, time: S.time + i * 0.14, throwAt: 0.3 + i * 0.14, dmg: S.dmg, kind: 'poison',
    poison: S.poison, knockback: 60, size: 1.8, fromX: e.x + e.facing * 70, fromY: e.y, fromZ: e.drawH * 0.6,
    hazard: { kind: 'poison', r: S.r, life: S.life, dps: S.dps } }));
  e.startAction({ windup: 0.45, pose: 2, light: '#9be04a', active: 0.3 + n * 0.14, recover: 0.45,
    windupTick(w2, en, dt, k) { en.sxMul = 1 + 0.12 * k; },
    strike(w2, en) { en.sxMul = 1; sfx(w2, 'hit', en.x, { vol: 0.6, pitch: 0.45 }); } });
}
function tkCroak(w, e, t) {
  const H = e.def.attacks.croak;
  e.mem.croakCd = 15;
  e.faceTo(t);
  let ringT = 0;
  e.startAction({ windup: 0.7, pose: 2, active: 0.9, recover: 0.4,
    windupTick(w2, en, dt, k) { en.sxMul = 1 + 0.22 * k; },            // throat sac inflates
    strike(w2, en) {
      en.sxMul = 1;
      summon(w2, en, H, 'CROAK!', '#c8f070');
      w2.shake(6, 0.5);
      sfx(w2, 'boss_roar', en.x, { vol: 0.9, pitch: 0.55 });
    },
    during(w2, en, dt) {
      ringT -= dt;
      if (ringT <= 0) { ringT = 0.18; w2.fx.ring(en.x + en.facing * 40, en.y - en.drawH * 0.4, 20, 300, '#c8f070', 0.5, 7); }
    } });
}
function tkGasAt(w, e, x, y) {
  const G = e.def.attacks.gas, m = e.mem;
  const c = gasCloud(w, e, x, y, { r: G.r, speed: G.speed, dmg: G.dmg, tick: G.tick, poison: G.poison });
  if (c) (m.clouds || (m.clouds = [])).push(c);
  w.fx.ring(x, y, 20, G.r, '#c8f070', 0.6, 8);
  w.particles.burst('magic', x, y - 20, 10, { color: '#d8f070', r: G.r * 0.5 });
  sfx(w, 'curse', x, { vol: 0.4, pitch: 0.5 });
}

// =================================================================== Zephyra the Storm Griffin (sky)
/** Feather projectile (replaces Projectile.render; `this` = projectile). */
function drawFeather(ctx) {
  const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx);
  drawShadow(ctx, this.x, this.y, 14, 5, 0.25);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(a); ctx.scale(1.2, 1.2);
  ctx.fillStyle = '#f6f0e4'; ctx.strokeStyle = '#2a2638'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.quadraticCurveTo(4, -11, -22, -3); ctx.lineTo(-22, 3); ctx.quadraticCurveTo(4, 11, 26, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7ac8ff';
  ctx.beginPath(); ctx.moveTo(26, 0); ctx.quadraticCurveTo(18, -6, 11, -6); ctx.lineTo(11, 6); ctx.quadraticCurveTo(18, 6, 26, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8aa0c0'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(24, 0); ctx.stroke();
  ctx.restore();
}
function gzDive(w, e, t) {
  const D = e.def.attacks.dive;
  sfx(w, 'curse', e.x, { vol: 0.5, pitch: 1.6 });                     // shriek
  dashAttack(w, e, t, { dist: D.dist, speed: D.speed, time: D.time, width: D.width, dmg: D.dmg, kb: 260, arcZ: 60, color: '#bfe8ff', recover: 0.8,
    pitch: 1.2, dashPitch: 0.6, hit: { heavy: true },
    trail: (w2, en, dt) => {
      if (Math.random() < dt * 30) w2.particles.emit('dust', en.x, en.y - 10, { n: 1, colors: WIND });
      if (Math.random() < dt * 10) featherPuff(w2, en.x, en.chestY(), 1);
    },
    end: (w2, en) => { w2.fx.ring(en.x, en.y, 20, 260, '#ffffff', 0.35, 8); w2.shake(5, 0.2); } });
}
function gzGust(w, e, t) {
  const G = e.def.attacks.gust;
  const tel = w.fx.telegraphCircle(e.x, e.y, G.r, G.time, { follow: e });
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 1.5 });
  e.startAction({ windup: G.time, tel, pose: 2, light: '#dff4ff', active: 0.3, recover: 0.6,
    windupTick(w2, en, dt, k) { en.syMul = 1 + 0.08 * k; converge(w2, en, dt, k, 'dust', null, 30); },
    strike(w2, en) {
      en.syMul = 1;
      hitCircle(w2, en, en.x, en.y, G.r, en.dmg(G.dmg), { team: 'enemy', knockback: G.kb, heavy: true });
      w2.fx.ring(en.x, en.y, 40, G.r * 1.8, '#ffffff', 0.45, 20);
      w2.fx.ring(en.x, en.y, 20, G.r * 1.3, '#bfe8ff', 0.35, 8);
      w2.particles.burst('dust', en.x, en.y, 18, { colors: WIND, r: G.r * 0.7 });
      featherPuff(w2, en.x, en.chestY(), 10);
      w2.shake(10, 0.35);
      sfx(w2, 'dash', en.x, { vol: 1, pitch: 0.4 });
    } });
}
function gzLightning(w, e, t) {
  const L = e.def.attacks.lightning, p2 = e.phase === 2;
  const n = rng.int(L.count[0], L.count[1]) + (p2 ? 2 : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 120, 360);
  sfx(w, 'thunder', e.x, { vol: 0.5, pitch: 0.7 });
  e.startAction({ windup: 0.6, pose: 2, light: '#9fe0ff', active: 0.4, recover: 0.5,
    windupTick(w2, en, dt, k) { converge(w2, en, dt, k, 'spark', '#bfe8ff', 34); },
    strike(w2, en) {
      spots.forEach((q, i) => lightningStrike(w2, en, q.x, q.y, { r: L.r, time: L.time + i * 0.12, dmg: L.dmg, stun: L.stun, color: '#bfe8ff' }));
      w2.fx.lightning(en.x, en.y - en.drawH * 0.8, en.x + rng.range(-60, 60), en.y - en.drawH - 300, '#ffffff', 0.25);
      w2.fx.flashScreen('#dff4ff', 0.15, 0.2);
    } });
}
function gzFeathers(w, e, t) {
  const F = e.def.attacks.feathers, n = F.n + (e.phase === 2 ? 2 : 0), spread = F.spread;
  e.aimAngle = e.angleTo(t); e.faceAngle(e.aimAngle);
  const ang = (i, base) => base + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
  const lenAt = (x, y, a) => Math.min(F.len, rayToBounds(w, x, y, a, 0) + 40);
  const tels = [];
  for (let i = 0; i < n; i++) {
    const a = ang(i, e.aimAngle), tel = w.fx.telegraphLine(e.x, e.y, e.x, e.y, 22, F.time, { alpha: 0.85 });
    setLine(tel, e.x, e.y, a, lenAt(e.x, e.y, a));
    tels.push(tel);
  }
  sfx(w, 'step', e.x, { vol: 0.5, pitch: 1.4 });
  e.startAction({ windup: F.time, tels, pose: 2, light: '#ffffff', active: 0.2, recover: 0.5,
    windupTick(w2, en, dt, k) {
      if (k < 0.5 && en.target) { en.aimAngle = en.angleTo(en.target); en.faceAngle(en.aimAngle); }
      for (let i = 0; i < n; i++) { const a = ang(i, en.aimAngle); setLine(tels[i], en.x, en.y, a, lenAt(en.x, en.y, a)); }
    },
    strike(w2, en) {
      for (let i = 0; i < n; i++) {
        const a = ang(i, en.aimAngle);
        const p = w2.spawnProjectile({ x: en.x + Math.cos(a) * 40, y: en.y + Math.sin(a) * 16, angle: a, speed: F.speed, dmg: en.dmg(F.dmg), team: 'enemy', source: en,
          draw: 'arrow', color: '#f6f0e4', glow: 40, radius: 12, life: lenAt(en.x, en.y, a) / F.speed, z: en.drawH * 0.45, knockback: 50, kind: 'phys' });
        if (p) p.render = drawFeather;
      }
      featherPuff(w2, en.x, en.chestY(), 8);
      sfx(w2, 'arrow', en.x, { vol: 0.8, pitch: 0.7 });
    } });
}
/** Phase 2: she flies off, strafes the arena in telegraphed passes (one line through a hero each) and crashes down. */
function gzFlyoff(w, e, t) {
  const F = e.def.attacks.flyoff, m = e.mem, LD = F.land;
  m.flyCd = 15;
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.8, pitch: 1.1 });
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'TAKE TO THE SKY!', '#bfe8ff');
  let ph = 'rise', T = 0, pass = 0, P = null, ghost = 0, land = null;
  const newPass = (w2, en) => {
    const tg = live(en, t), dir = rng.chance(0.5) ? 0 : Math.PI, ang = dir + rng.range(-0.35, 0.35);
    const back = rayToBounds(w2, tg.x, tg.y, ang + Math.PI, 0), fwd = rayToBounds(w2, tg.x, tg.y, ang, 0);
    const x1 = tg.x - Math.cos(ang) * back, y1 = tg.y - Math.sin(ang) * back;
    en.trackTel(w2.fx.telegraphLine(x1, y1, tg.x + Math.cos(ang) * fwd, tg.y + Math.sin(ang) * fwd, F.width, F.time));
    P = { ang, len: back + fwd, trav: 0, hit: new Set() };
    en.x = x1; en.y = y1; en.faceAngle(ang);
    sfx(w2, 'curse', x1, { vol: 0.4, pitch: 1.8 });
  };
  e.startAction({ windup: F.rise, pose: 2, light: '#bfe8ff', active: 30, recover: 0.9,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.15 * k; if (Math.random() < dt * 30) w2.particles.emit('dust', en.x + rng.range(-en.r * 2, en.r * 2), en.y, { n: 1, colors: WIND }); },
    strike(w2, en) {
      en.syMul = 1; hide(en, true);
      w2.particles.burst('dust', en.x, en.y, 20, { colors: WIND, r: en.r * 1.5 });
      featherPuff(w2, en.x, en.chestY(), 10);
      w2.fx.ring(en.x, en.y, 40, 360, '#ffffff', 0.4, 12);
      sfx(w2, 'dash', en.x, { vol: 1, pitch: 0.35 });
    },
    during(w2, en, dt) {
      T += dt;
      if (ph === 'rise' || ph === 'rise2') {                            // climb out of sight
        en.z = Math.min(1200, en.z + dt * 2600);
        if (T > (ph === 'rise' ? 0.5 : 0.3)) { ph = 'tel'; T = 0; newPass(w2, en); }
        return false;
      }
      if (ph === 'tel') {                                               // hovering high above the start of the line
        en.z = 1200;
        if (T >= F.time) { ph = 'swoop'; T = 0; en.z = 70; sfx(w2, 'dash', en.x, { vol: 0.9, pitch: 0.5 }); }
        return false;
      }
      if (ph === 'swoop') {
        const step = Math.min(F.speed * dt, P.len - P.trav);
        P.trav += step;
        en.x += Math.cos(P.ang) * step; en.y += Math.sin(P.ang) * step; en.moving = true;
        hitCircle(w2, en, en.x, en.y, F.width * 0.5, en.dmg(F.dmg), { team: 'enemy', exclude: P.hit, knockback: 260, heavy: true });
        ghost -= dt;
        if (ghost <= 0) {
          ghost = 0.045;
          w2.fx.afterimage(en.frames[3], en.x, en.y - en.z, { h: en.drawH, flip: en.facing < 0, color: '#bfe8ff', dur: 0.22, alpha: 0.4 });
          w2.particles.emit('dust', en.x, en.y, { n: 1, colors: WIND });
        }
        if (P.trav < P.len - 0.5) return false;
        pass++;
        ph = pass < F.passes ? 'rise2' : 'land'; T = 0;
        return false;
      }
      if (ph === 'land') {                                              // crash back down on a red circle
        if (!land) {
          const tg = live(en, t), b = w2.arena.bounds;
          const q = inBounds(w2, (tg.x + b.x + b.w / 2) / 2, (tg.y + b.y + b.h / 2) / 2, 140);
          land = { x: q.x, y: q.y };
          en.trackTel(w2.fx.telegraphCircle(land.x, land.y, LD.r, LD.time));
          en.x = land.x; en.y = land.y;
        }
        const k = clamp(T / LD.time, 0, 1);
        en.z = 1200 * (1 - k) * (1 - k);
        if (k < 1) return false;
        en.z = 0; hide(en, false);
        w2.clampToArena(en);
        hitCircle(w2, en, land.x, land.y, LD.r, en.dmg(LD.dmg), { team: 'enemy', knockback: 320, heavy: true });
        impactFx(w2, land.x, land.y, LD.r, '#dff4ff', 18);
        featherPuff(w2, land.x, land.y - 60, 12);
        w2.fx.ring(land.x, land.y, 30, LD.r * 1.8, '#ffffff', 0.45, 14);
        return true;
      }
      return true;
    },
    cancel(w2, en) { hide(en, false); en.z = 0; } });
}

// =================================================================== Queen Arachnia the Crystal Spider (crystal)
function qaWeb(w, e, t) {
  const W = e.def.attacks.web, n = W.n + (e.phase === 2 ? 1 : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 150, 320);
  spots.forEach((q, i) => lobShot(w, e, q.x, q.y, { style: 'web', r: W.r, time: W.time + i * 0.12, throwAt: 0.25 + i * 0.12, dmg: W.dmg, kind: 'phys',
    slow: W.slow, knockback: 30, size: 1.8, fromX: e.x + e.facing * 50, fromY: e.y, fromZ: e.drawH * 0.5,
    hazard: { kind: 'web', r: W.r, life: W.life, slow: { amt: 0.4, dur: 0.6 } } }));
  e.startAction({ windup: 0.5, pose: 2, light: '#f0f0ff', active: 0.3 + n * 0.12, recover: 0.45,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.08 * k; },
    strike(w2, en) { en.syMul = 1; sfx(w2, 'arrow', en.x, { vol: 0.6, pitch: 0.7 }); } });
}
function qaSpikes(w, e, t) {
  const S = e.def.attacks.spikes, n = S.n + (e.phase === 2 ? 1 : 0);
  const angs = [];
  for (const p of aliveTargets(w, t)) { if (angs.length < n) angs.push(e.angleTo(p)); }
  const a0 = e.angleTo(t);
  for (let k = 1; angs.length < n; k++) angs.push(a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.55);
  const lines = angs.map((a) => {
    const x0 = e.x + Math.cos(a) * e.r * 0.7, y0 = e.y + Math.sin(a) * e.r * 0.5;
    const len = Math.max(150, Math.min(S.len, rayToBounds(w, x0, y0, a, 20)));
    return { a, x0, y0, len, tel: w.fx.telegraphLine(x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len, S.width, S.time) };
  });
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 1.2 });
  const hitSet = new Set();
  e.startAction({ windup: S.time, tels: lines.map((L) => L.tel), pose: 2, light: '#c070ff', active: 0.3, recover: 0.7,
    windupTick(w2, en, dt, k) { converge(w2, en, dt, k, 'magic', '#d8b8ff', 26); },
    strike(w2, en) {
      for (const L of lines) {
        hitLine(w2, en, L.x0, L.y0, L.x0 + Math.cos(L.a) * L.len, L.y0 + Math.sin(L.a) * L.len, S.width, en.dmg(S.dmg), { team: 'enemy', exclude: hitSet, knockback: 180, slow: S.slow });
        crystalSpikes(w2, L.x0, L.y0, L.a, L.len, S.width);
      }
      impactFx(w2, en.x, en.y, 140, '#e0c8ff', 10);
      sfx(w2, 'ice', en.x, { vol: 0.9, pitch: 0.45 });
    } });
}
function stabAt(w, e, x, y, S) {
  const q = inBounds(w, x, y, 50), sx = q.x, sy = q.y;
  e.trackTel(w.fx.telegraphCircle(sx, sy, S.r, S.time, { onDone: (w2) => {
    if (e._killed) return;
    hitCircle(w2, e, sx, sy, S.r, e.dmg(S.dmg), { team: 'enemy', knockback: 120 });
    crystalBurst(w2, sx, sy - 10, 8, S.r * 0.4);
    w2.fx.ring(sx, sy, 10, S.r, '#e0c8ff', 0.25, 8);
    w2.fx.decal(sx, sy, S.r * 0.4, 'rgba(30,14,46,0.4)', 3);
    w2.shake(4, 0.12);
    sfx(w2, 'hit_heavy', sx, { vol: 0.55, pitch: 1.3 });
  } }));
}
function qaStab(w, e, t) {
  const S = e.def.attacks.stab, n = S.n + (e.phase === 2 ? 2 : 0);
  e.faceTo(t);
  let T = 0, i = 0;
  const tick = (w2, en, dt) => {
    T += dt;
    while (i < n && T >= i * S.gap) {
      const ps = aliveTargets(w2, t), p = ps[i % ps.length] || live(en, t);
      stabAt(w2, en, p.x + rng.range(-30, 30), p.y + rng.range(-20, 20), S);
      i++;
    }
  };
  tick(w, e, 0);
  e.startAction({ windup: 0.45, pose: 2, active: S.gap * (n - 1) + S.time - 0.35, recover: 0.5,
    windupTick(w2, en, dt) { tick(w2, en, dt); },
    during(w2, en, dt) { tick(w2, en, dt); } });
}
function qaBrood(w, e, t) {
  const H = e.def.attacks.brood;
  e.mem.broodCd = 16;
  e.faceTo(t);
  e.startAction({ windup: 0.7, pose: 2, active: 0.6, recover: 0.4,
    windupTick(w2, en, dt) { if (Math.random() < dt * 16) w2.particles.emit('magic', en.x + rng.range(-en.r * 1.5, en.r * 1.5), en.y - 10, { n: 1, colors: CRYSTAL }); },
    strike(w2, en) { summon(w2, en, H, 'BROOD!', '#e0c8ff'); w2.shake(5, 0.4); sfx(w2, 'boss_roar', en.x, { vol: 0.7, pitch: 1.9 }); } });
}
function qaShardRain(w, e) {
  const S = e.def.attacks.shards, n = rng.int(S.count[0], S.count[1]);
  if (!w.alivePlayers().length) return;
  const spots = spotsAround(w, e.target, n, 120, 420);
  spots.forEach((q, i) => lobShot(w, e, q.x, q.y, { style: 'shard', sky: true, fall: 0.5, r: S.r, time: S.time + i * 0.1, dmg: S.dmg, kind: 'phys', knockback: 120, size: 1.4 }));
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'SHARD STORM!', '#e0c8ff');
  sfx(w, 'ice', e.x, { vol: 0.6, pitch: 0.4 });
}

// =================================================================== kits
export const KITS_V3 = {
  toad_king: {
    aura: 'mote',
    attacks: [
      { id: 'tongue', weight: (w, e, d) => (d > 180 && d < 760 ? 3.5 : 0.6), start: tkTongue },
      { id: 'flop', weight: (w, e, d) => (e.mem.flopCd <= 0 ? (d > 260 ? 3 : 1.6) : 0), start: tkFlop },
      { id: 'spit', weight: () => 2.5, start: tkSpit },
      { id: 'croak', weight: (w, e) => (e.mem.croakCd <= 0 && w.enemyCount() < e.def.attacks.croak.max - 2 ? 2.5 : 0), start: tkCroak },
    ],
    update(w, e, dt) {
      const m = e.mem;
      if (m.croakCd == null) { m.croakCd = 7; m.flopCd = 2; m.gasT = 14; }
      m.croakCd -= dt; m.flopCd -= dt;
      if (!m.gas || e._killed || !e.introDone) return;
      m.gasT -= dt;
      if (m.gasT <= 0) {                                                  // more gas bubbles up from the bog
        m.gasT = 14;
        m.clouds = (m.clouds || []).filter((c) => !c.dead);
        if (m.clouds.length < 4) { const b = w.arena.bounds; tkGasAt(w, e, b.x + rng.range(0.15, 0.85) * b.w, b.y + rng.range(0.2, 0.8) * b.h); }
      }
    },
    /** Phase 2: SWAMP GAS — drifting poison clouds roam the marsh until Grogg falls. */
    phase2(w, e) {
      const G = e.def.attacks.gas, b = w.arena.bounds;
      e.mem.gas = true; e.mem.gasT = 14;
      for (let i = 0; i < G.n; i++) {
        const u = (i + 0.5) / G.n, q = inBounds(w, b.x + b.w * (0.15 + 0.7 * u), b.y + b.h * (i % 2 ? 0.3 : 0.7), 120);
        tkGasAt(w, e, q.x, q.y);
      }
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'SWAMP GAS!', '#c8f070');   // V9: phase2Sticker (Explore story bosses)
      w.fx.flashScreen('#9be04a', 0.4, 0.3);
      const p = w.alivePlayers()[0];
      if (p && p.say) p.say('Ugh, that smell! Stay out of the green clouds!', 2.6);
      sfx(w, 'curse', e.x, { vol: 0.9, pitch: 0.4 });
    },
    death(w, e) { e.mem.gas = false; mudBurst(w, e.x, e.y - 40, 24, e.r); },
  },
  storm_griffin: {
    aura: 'spark',
    attacks: [
      { id: 'dive', weight: (w, e, d) => (d > 220 ? 3.5 : 1.2), start: gzDive },
      { id: 'gust', weight: (w, e) => (w.playersInRadius(e.x, e.y, 320).length ? 3.2 : 0), start: gzGust },
      { id: 'lightning', weight: () => 2.6, start: gzLightning },
      { id: 'feathers', weight: (w, e, d) => (d > 200 ? 3 : 1.5), start: gzFeathers },
      { id: 'flyoff', weight: (w, e) => (e.phase === 2 && e.mem.flyCd <= 0 ? 4.5 : 0), start: gzFlyoff },
    ],
    update(w, e, dt) {
      const m = e.mem;
      if (m.flyCd == null) m.flyCd = 0;
      m.flyCd -= dt;
    },
    /** Phase 2: STORM — a roaming tornado + she takes to the sky for strafing passes. */
    phase2(w, e) {
      const T = e.def.attacks.tornado, b = w.arena.bounds;
      e.mem.flyCd = 2.5;
      for (let i = 0; i < T.n; i++) {
        const q = inBounds(w, b.x + b.w * (i % 2 ? 0.78 : 0.22), b.y + b.h * rng.range(0.3, 0.7), 120);
        tornado(w, e, q.x, q.y, Object.assign({ pal: WIND_TWISTER }, T));
      }
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'THE STORM BREAKS!', '#bfe8ff');
      w.fx.flashScreen('#dff4ff', 0.5, 0.4);
      sfx(w, 'thunder', e.x, { vol: 1, pitch: 0.6 });
    },
    death(w, e) { featherPuff(w, e.x, e.y - e.drawH * 0.5, 30); },
    ground(ctx, w, e) {
      if (!(e.mem.hidden && e.z > 0) || e._killed) return;
      const k = clamp(1 - e.z / 1200, 0, 1), R = 60 + 90 * k;
      drawShadow(ctx, e.x, e.y, R * 1.3, R * 0.5, 0.2 + 0.35 * k);
    },
  },
  crystal_spider: {
    aura: 'magic',
    attacks: [
      { id: 'web', weight: (w, e, d) => (d > 260 ? 3 : 2), start: qaWeb },
      { id: 'spikes', weight: (w, e, d) => (d < 820 ? 3 : 1.5), start: qaSpikes },
      { id: 'stab', weight: (w, e, d) => (d < 600 ? 3.2 : 1.6), start: qaStab },
      { id: 'brood', weight: (w, e) => (e.mem.broodCd <= 0 && w.enemyCount() < e.def.attacks.brood.max - 2 ? 2.5 : 0), start: qaBrood },
    ],
    update(w, e, dt) {
      const m = e.mem;
      if (m.broodCd == null) { m.broodCd = 8; m.shardT = 4; }
      m.broodCd -= dt;
      if (e.phase !== 2 || e._killed || !e.introDone) return;
      m.shardT -= dt;
      if (m.shardT <= 0) { m.shardT = e.def.attacks.shards.every || 7; qaShardRain(w, e); }
    },
    /** Phase 2: SHARD STORM — crystal shards rain on red circles, and permanent web zones cover the cave floor. */
    phase2(w, e) {
      const Z = e.def.attacks.webzone, b = w.arena.bounds, m = e.mem;
      m.shardT = 2; m.zones = [];
      for (let i = 0; i < Z.n; i++) {
        const a = (i / Z.n) * TAU + rng.range(-0.4, 0.4);
        const q = inBounds(w, b.x + b.w / 2 + Math.cos(a) * b.w * 0.3, b.y + b.h / 2 + Math.sin(a) * b.h * 0.3, 140);
        const z = groundHazard(w, e, q.x, q.y, { kind: 'web', r: Z.r, life: 9999, slow: Z.slow });
        if (z) m.zones.push(z);
      }
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'SHARD STORM!', '#e0c8ff');
      w.fx.flashScreen('#c070ff', 0.4, 0.35);
      sfx(w, 'ice', e.x, { vol: 1, pitch: 0.4 });
    },
    death(w, e) {
      for (const z of e.mem.zones || []) if (!z.dead) z.life = Math.min(z.life, z.t + 0.6);
      crystalBurst(w, e.x, e.y - e.drawH * 0.4, 30, e.r);
    },
  },
};
