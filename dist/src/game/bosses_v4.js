// V4 boss kits: the seven guardian-beast bosses (alternate biome bosses, see BOSS_ROTATION in data/enemies.js).
// Same contract as bosses_kits.js / bosses_v2.js / bosses_v3.js ({attacks:[{id, weight, start}], phase2, update, death,
// aura, ground/top/lights}); merged into KITS by bosses.js. Every hit is announced by a red fill-up telegraph
// (>= 0.35 s); wind-ups glow (rune disc under the boss + converging sparkles + boss-coloured charge light).
//   Jadeon    pearl beam (sweeping jade beam), whirlpools (pull heroes in), rain-cloud lightning. P2 CLOUD DIVE: he
//             vanishes into the clouds and strafes the arena in telegraphed passes, then lands.
//   Baihu     triple claw-dash combo, 180° blade sweep, steel-wind crescent waves. P2 WAR ROAR: summons tiger cubs,
//             the combo gains a 4th dash.
//   Shellmund shell-spin roll, ground-pound + tidal shockwave ring, snake venom pools. P2 SHELL GUARD: he hides in
//             his shell (takes 75% less damage) while water geysers erupt under the heroes.
//   Solara    fire-feather fan, flaming dive (burning trail), ember meteors. REBIRTH: the first time she would die she
//             becomes a burning egg - break it within 8 s or she hatches again at 30% HP with a fire nova.
//   Lumikai   lightning-hoof stomp (stun), zig-zag thunder charge, chain-lightning orbs. P2 STORM HALO: lightning
//             marks keep hunting the farthest hero.
//   Bamboro   bamboo-staff spin (2 hits), rolling belly charge, bamboo spike lines. P2 INNER PEACE: he sits down to
//             meditate and heals 15% unless the heroes break his focus (damage or a stun) - then he is dazed.
//   Rinnari   bubble barrage (slow), water-jet beam, splash dive (burst out under a hero). P2 KOI DRAGON: wider,
//             longer beams and more bubbles.
// Must NOT import enemy.js.
import { rng, clamp } from '../core/math.js';
import { hitCircle, hitArc, hitLine, heal } from './combat.js';
import { drawShadow, glow, rgba } from '../core/render.js';
import { sfx, impactFx, inBounds, rayToBounds, setLine, charge as chargeLine, TAU } from './enemy_ai.js';
import { dashAttack } from './enemy_ai_v2.js';
import { landed, groundHazard, lobShot, lightningStrike, iceSpikes, fireTrail, applyPoison } from './enemy_v2_fx.js';
import { bambooLine } from './bamboo_fx.js';
import { aliveTargets, live, spotsAround, summon, hide } from './bosses_v2.js';
import { shockwave } from './bosses_fx.js';
import { bossRage } from './boss_rage.js';
import { runeDisc, glowPath, sparkle, chargeAura, bloom, glowOrb, drawGlowFeather, drawCrescent, glowBeam, whirlpool, geyser, chainZap } from './bosses_v4_fx.js';

const DEG = Math.PI / 180;
const JADE = '#7dffb0', TIGER = '#bfe6ff', TIDE = '#5ff0e0', FLAME = '#ff8a2a', THUNDER = '#ffe45a', BAMBOO = '#a8f070', KOI = '#7fd8ff';
const BAMBOO_PAL = { fill: '#b8e878', stroke: '#2a4a12', shade: 'rgba(70,140,40,0.75)', light: '#c8ff90', crack: '#1a2a0a', part: 'ice', colors: ['#b8e878', '#7ab848', '#e8f8b8'] };

/** Common wind-up flourish: rune disc under the boss while it charges (kit.ground). */
function windupDisc(ctx, w, e, color) {
  if (e._killed || e.mem.hidden || e.mem.egg) return;
  if (e.state === 'windup' && e.charge) runeDisc(ctx, e.x, e.y, e.r * 1.9, w.time * 2, e.charge || color, 0.35 + 0.65 * e.chargeK);
  else if (e.phase === 2) runeDisc(ctx, e.x, e.y, e.r * 1.7, w.time, color, 0.18, 8);
}
/** Glowing sky shadow while a boss is up in the air. */
function airShadow(ctx, e, top) {
  if (!(e.mem.hidden && e.z > 0) || e._killed) return;
  const k = clamp(1 - e.z / top, 0, 1), R = 60 + 90 * k;
  drawShadow(ctx, e.x, e.y, R * 1.3, R * 0.5, 0.2 + 0.35 * k);
}
/** Telegraphed line strafing passes from the sky (dragon cloud dive). */
function skyPasses(w, e, t, F, color, onPass) {
  const m = e.mem, LD = F.land;
  let ph = 'rise', T = 0, pass = 0, P = null, ghost = 0, land = null;
  const newPass = (w2, en) => {
    const tg = live(en, t), dir = rng.chance(0.5) ? 0 : Math.PI, ang = dir + rng.range(-0.35, 0.35);
    const back = rayToBounds(w2, tg.x, tg.y, ang + Math.PI, 0), fwd = rayToBounds(w2, tg.x, tg.y, ang, 0);
    const x1 = tg.x - Math.cos(ang) * back, y1 = tg.y - Math.sin(ang) * back;
    en.trackTel(w2.fx.telegraphLine(x1, y1, tg.x + Math.cos(ang) * fwd, tg.y + Math.sin(ang) * fwd, F.width, F.time));
    P = { ang, len: back + fwd, trav: 0, hit: new Set() };
    en.x = x1; en.y = y1; en.faceAngle(ang);
    sfx(w2, 'thunder', x1, { vol: 0.35, pitch: 1.4 });
  };
  e.startAction({ windup: F.rise, pose: 2, light: color, active: 30, recover: 0.9,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.15 * k; chargeAura(w2, en, dt, k, color); },
    strike(w2, en) {
      en.syMul = 1; hide(en, true);
      bloom(w2, en.x, en.y, 320, color, 18);
      w2.particles.burst('smoke', en.x, en.y - 40, 14, { colors: ['#ffffff', '#e8fff2', '#c8eadc'], r: en.r });
      sfx(w2, 'dash', en.x, { vol: 1, pitch: 0.35 });
    },
    during(w2, en, dt) {
      T += dt;
      if (ph === 'rise' || ph === 'rise2') {
        en.z = Math.min(1200, en.z + dt * 2600);
        if (T > (ph === 'rise' ? 0.5 : 0.3)) { ph = 'tel'; T = 0; newPass(w2, en); }
        return false;
      }
      if (ph === 'tel') { en.z = 1200; if (T >= F.time) { ph = 'swoop'; T = 0; en.z = 70; sfx(w2, 'dash', en.x, { vol: 0.9, pitch: 0.5 }); } return false; }
      if (ph === 'swoop') {
        const step = Math.min(F.speed * dt, P.len - P.trav);
        P.trav += step;
        en.x += Math.cos(P.ang) * step; en.y += Math.sin(P.ang) * step; en.moving = true;
        hitCircle(w2, en, en.x, en.y, F.width * 0.5, en.dmg(F.dmg), { team: 'enemy', exclude: P.hit, knockback: 260, heavy: true, kind: 'lightning' });
        ghost -= dt;
        if (ghost <= 0) {
          ghost = 0.04;
          w2.fx.afterimage(en.frames[3], en.x, en.y - en.z, { h: en.drawH, flip: en.facing < 0, color, dur: 0.26, alpha: 0.5 });
          w2.particles.emit('spark', en.x, en.y - 40, { n: 2, colors: [color, '#ffffff'] });
        }
        if (onPass && Math.random() < dt * 4) onPass(w2, en);
        if (P.trav < P.len - 0.5) return false;
        pass++;
        ph = pass < F.passes ? 'rise2' : 'land'; T = 0;
        return false;
      }
      if (ph === 'land') {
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
        impactFx(w2, land.x, land.y, LD.r, color, 18);
        bloom(w2, land.x, land.y, LD.r * 1.6, color, 20);
        return true;
      }
      return true;
    },
    cancel(w2, en) { hide(en, false); en.z = 0; } });
}

// =================================================================== Jadeon the Jade Sky Dragon (sky)
function jdBeam(w, e, t) {
  const B = e.def.attacks.beam, p2 = e.phase === 2;
  const a0 = e.angleTo(t), dir = rng.chance(0.5) ? 1 : -1, sweep = B.sweep * dir * (p2 ? 1.25 : 1), start = a0 - sweep * 0.35;
  const len = Math.min(B.len, rayToBounds(w, e.x, e.y, start, 0));
  const tels = [w.fx.telegraphLine(e.x, e.y, e.x + Math.cos(start) * len, e.y + Math.sin(start) * len, B.width + 24, B.time),
    w.fx.telegraphCone(e.x, e.y, start + sweep / 2, Math.abs(sweep), Math.min(1000, len), B.time, { alpha: 0.3, light: false })];
  e.faceTo(t);
  sfx(w, 'laser', e.x, { vol: 0.4, pitch: 0.8 });
  e.startAction({ windup: B.time, tels, pose: 2, light: JADE, active: B.dur, recover: 0.7,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, JADE, 'holy'); },
    strike(w2, en) {
      glowBeam(w2, en, { angle: start, sweep, dur: B.dur, dmg: B.dmg, width: B.width, len: B.len, color: JADE, core: '#f4fff8', kind: 'magic', mouth: 0.42 });
      w2.shake(6, 0.4);
      sfx(w2, 'laser', en.x, { vol: 1, pitch: 0.75 });
    },
    during(w2, en, dt) { if (Math.random() < dt * 6) w2.shake(2, 0.1); } });
}
function jdWhirl(w, e, t) {
  const W = e.def.attacks.whirl, n = W.n + (e.phase === 2 ? 1 : 0);
  e.mem.whirlCd = W.cd || 9;
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 160, 320, 140);
  const tels = spots.map((q) => w.fx.telegraphCircle(q.x, q.y, W.r, W.time));
  sfx(w, 'ice', e.x, { vol: 0.6, pitch: 0.5 });
  e.startAction({ windup: W.time, tels, pose: 2, light: TIDE, active: 0.4, recover: 0.5,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, TIDE, 'frost'); for (const q of spots) if (Math.random() < dt * 16) w2.particles.emit('frost', q.x + rng.range(-W.r, W.r) * 0.7, q.y + rng.range(-20, 20), { n: 1, colors: [TIDE, '#ffffff'] }); },
    strike(w2, en) {
      for (const q of spots) {
        hitCircle(w2, en, q.x, q.y, W.r, en.dmg(W.dmg), { team: 'enemy', knockback: 0, kind: 'ice' });
        whirlpool(w2, en, q.x, q.y, { r: W.r, life: W.life, dmg: W.dps * 0.5, tick: 0.5, pull: W.pull, color: TIDE, deep: '#063a36', kind: 'ice' });
        bloom(w2, q.x, q.y, W.r, TIDE, 8);
      }
      sfx(w2, 'ice', en.x, { vol: 0.8, pitch: 0.7 });
    } });
}
function jdBolts(w, e, t) {
  const L = e.def.attacks.bolts, p2 = e.phase === 2, n = rng.int(L.count[0], L.count[1]) + (p2 ? 2 : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 120, 360);
  sfx(w, 'thunder', e.x, { vol: 0.5, pitch: 0.8 });
  e.startAction({ windup: 0.6, pose: 2, light: JADE, active: 0.4, recover: 0.5,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, JADE, 'spark'); },
    strike(w2, en) {
      spots.forEach((q, i) => lightningStrike(w2, en, q.x, q.y, { r: L.r, time: L.time + i * 0.1, dmg: L.dmg, stun: L.stun, color: JADE }));
      w2.fx.lightning(en.x, en.y - en.drawH * 0.7, en.x + rng.range(-60, 60), en.y - en.drawH - 320, '#ffffff', 0.25);
      w2.fx.flashScreen('#dfffe8', 0.15, 0.2);
    } });
}
function jdDive(w, e, t) {
  const F = e.def.attacks.dive;
  e.mem.diveCd = F.cd || 15;
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'INTO THE CLOUDS!', '#c8ffe0');
  sfx(w, 'boss_roar', e.x, { vol: 0.8, pitch: 1.0 });
  skyPasses(w, e, t, F, JADE, (w2, en) => {                          // the storm cloud drops a bolt as he passes
    const L = en.def.attacks.bolts, ps = aliveTargets(w2, t);
    if (!ps.length) return;
    const p = rng.pick(ps), q = inBounds(w2, p.x + rng.range(-80, 80), p.y + rng.range(-60, 60), 60);
    lightningStrike(w2, en, q.x, q.y, { r: L.r, time: L.time, dmg: L.dmg, stun: L.stun, color: JADE });
  });
}

// =================================================================== Baihu the White Tiger Warlord (castle)
function tgClaws(w, e, t, i = 0, n = 0) {
  const C = e.def.attacks.claws;
  if (!n) n = C.n + (e.phase === 2 ? 1 : 0);
  const tg = live(e, t);
  dashAttack(w, e, tg, { dist: C.dist, speed: C.speed, time: i ? C.time * 0.75 : C.time, width: C.width, dmg: C.dmg, kb: 200, toTarget: true, overshoot: 90,
    color: TIGER, recover: i + 1 < n ? 0.05 : 0.7, pitch: 1.4, dashPitch: 0.8, hit: { heavy: true },
    trail: (w2, en, dt) => { if (Math.random() < dt * 30) w2.particles.emit('spark', en.x, en.y - 40, { n: 1, colors: [TIGER, '#ffffff'] }); },
    end: (w2, en) => {
      const a = en.aimAngle;
      w2.fx.slash(en.x, en.y - en.drawH * 0.35, a, 170, 2.4, TIGER, 0.22);
      w2.fx.slash(en.x, en.y - en.drawH * 0.35, a + 0.3, 140, 2.0, '#ffffff', 0.18, { flip: true, width: 0.25 });
      w2.particles.burst('spark', en.x + Math.cos(a) * 60, en.y - 40, 10, { colors: [TIGER, '#ffffff'] });
      sfx(w2, 'slash', en.x, { vol: 0.8, pitch: 0.7 + i * 0.12 });
      if (i + 1 < n && !en._killed && w2.alivePlayers().length) tgClaws(w2, en, t, i + 1, n);
    } });
}
function tgSweep(w, e, t) {
  const S = e.def.attacks.sweep, a = e.angleTo(t), arc = S.arc * DEG;
  const tel = w.fx.telegraphCone(e.x, e.y, a, arc, S.r, S.time, { follow: e });
  e.aimAngle = a; e.faceAngle(a);
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 1.2 });
  e.startAction({ windup: S.time, tel, pose: 2, light: TIGER, active: 0.25, recover: 0.6,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, TIGER); },
    strike(w2, en) {
      hitArc(w2, en, en.x, en.y, a, arc, S.r, en.dmg(S.dmg), { team: 'enemy', knockback: 260, heavy: true });
      w2.fx.slash(en.x, en.y - en.drawH * 0.3, a, S.r * 0.95, arc + 0.35, TIGER, 0.28);
      w2.fx.slash(en.x, en.y - en.drawH * 0.3, a, S.r * 0.75, arc, '#ffffff', 0.22, { flip: true, width: 0.2 });
      bloom(w2, en.x + Math.cos(a) * S.r * 0.55, en.y + Math.sin(a) * S.r * 0.4, 120, TIGER, 10);
      w2.shake(9, 0.22);
      sfx(w2, 'slash', en.x, { vol: 1, pitch: 0.5 });
    } });
}
function tgWaves(w, e, t) {
  const V = e.def.attacks.waves, n = V.n + (e.phase === 2 ? 2 : 0);
  e.aimAngle = e.angleTo(t); e.faceAngle(e.aimAngle);
  const ang = (i) => e.aimAngle + (n > 1 ? (i / (n - 1) - 0.5) * V.spread : 0);
  const lenAt = (a) => Math.min(V.len, rayToBounds(w, e.x, e.y, a, 0) + 40);
  const tels = [];
  for (let i = 0; i < n; i++) { const tel = w.fx.telegraphLine(e.x, e.y, e.x, e.y, 70, V.time, { alpha: 0.85 }); setLine(tel, e.x, e.y, ang(i), lenAt(ang(i))); tels.push(tel); }
  sfx(w, 'slash', e.x, { vol: 0.4, pitch: 1.6 });
  e.startAction({ windup: V.time, tels, pose: 2, light: TIGER, active: 0.2, recover: 0.5,
    windupTick(w2, en, dt, k) {
      chargeAura(w2, en, dt, k, TIGER);
      if (k < 0.5 && en.target) { en.aimAngle = en.angleTo(en.target); en.faceAngle(en.aimAngle); }
      for (let i = 0; i < n; i++) setLine(tels[i], en.x, en.y, ang(i), lenAt(ang(i)));
    },
    strike(w2, en) {
      for (let i = 0; i < n; i++) {
        const a = ang(i);
        const p = w2.spawnProjectile({ x: en.x + Math.cos(a) * 50, y: en.y + Math.sin(a) * 20, angle: a, speed: V.speed, dmg: en.dmg(V.dmg), team: 'enemy', source: en,
          draw: 'wave', color: TIGER, glow: 0, radius: 34, pierce: 9, life: lenAt(a) / V.speed, z: en.drawH * 0.35, knockback: 140, kind: 'phys', size: 1.3 });
        if (p) p.render = drawCrescent;
      }
      w2.fx.slash(en.x, en.y - en.drawH * 0.35, en.aimAngle, 200, 2.6, TIGER, 0.24);
      sfx(w2, 'slash', en.x, { vol: 1, pitch: 0.6 });
      w2.shake(6, 0.2);
    } });
}
function tgRoar(w, e, t) {
  const H = e.def.attacks.roar;
  e.mem.roarCd = H.cd || 16;
  e.faceTo(t);
  let ringT = 0;
  e.startAction({ windup: 0.7, pose: 2, light: TIGER, active: 1.0, recover: 0.4,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, TIGER); },
    strike(w2, en) { summon(w2, en, H, 'WAR ROAR!', '#dff2ff'); w2.shake(8, 0.6); sfx(w2, 'boss_roar', en.x, { vol: 1, pitch: 1.1 }); },
    during(w2, en, dt) { ringT -= dt; if (ringT <= 0) { ringT = 0.2; w2.fx.ring(en.x + en.facing * 40, en.y - en.drawH * 0.7, 20, 300, TIGER, 0.5, 7); } } });
}

// =================================================================== Old Shellmund the Black Tortoise (crystal)
function btRoll(w, e, t, second = false) {
  const R = e.def.attacks.roll;
  let trailT = 0;
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 0.7 });
  dashAttack(w, e, live(e, t), { dist: R.dist, speed: R.speed * (e.phase === 2 ? 1.12 : 1), time: second ? R.time * 0.7 : R.time, width: R.width, dmg: R.dmg, kb: 300,
    color: TIDE, recover: 0.9, pitch: 0.7, dashPitch: 0.5, hit: { heavy: true },
    trail: (w2, en, dt) => {
      en.sxMul = 1 + 0.06 * Math.sin(w2.time * 40); en.syMul = 0.86;
      trailT -= dt;
      if (trailT <= 0) { trailT = 0.05; w2.particles.emit('frost', en.x, en.y - 10, { n: 1, colors: [TIDE, '#ffffff'] }); w2.particles.emit('dust', en.x, en.y, { n: 1 }); }
    },
    end: (w2, en) => {
      en.sxMul = en.syMul = 1;
      impactFx(w2, en.x, en.y, 170, TIDE, 10);
      if (!second && en.phase === 2 && !en._killed && w2.alivePlayers().length) btRoll(w2, en, t, true);   // P2: bounces into a second roll
    },
    cancel: (w2, en) => { en.sxMul = en.syMul = 1; } });
}
function btPound(w, e, t) {
  const P = e.def.attacks.pound, p2 = e.phase === 2, wu = p2 ? P.time * 0.85 : P.time;
  const tel = w.fx.telegraphCircle(e.x, e.y, P.r, wu, { follow: e });
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 0.6 });
  e.startAction({ windup: wu, tel, pose: 2, light: TIDE, active: p2 ? 0.8 : 0.3, recover: 0.8,
    windupTick(w2, en, dt, k) { en.syMul = 1 + 0.07 * k; chargeAura(w2, en, dt, k, TIDE, 'frost'); },
    strike(w2, en) {
      en.syMul = 1;
      hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 280, heavy: true });
      impactFx(w2, en.x, en.y, P.r, TIDE, 16);
      bloom(w2, en.x, en.y, P.r, TIDE, 16);
      shockwave(w2, en, en.x, en.y, { r0: P.r, r1: P.wave.r1, speed: P.wave.speed, width: P.wave.width, dmg: P.wave.dmg, color: TIDE, delay: 0.3, kind: 'ice' });
      if (p2) en.mem.wave2 = 0.6;
    },
    during(w2, en, dt) {
      const m = en.mem;
      if (!(m.wave2 > 0)) return;
      m.wave2 -= dt;
      if (m.wave2 <= 0) shockwave(w2, en, en.x, en.y, { r0: P.r, r1: P.wave.r1, speed: P.wave.speed * 1.1, width: P.wave.width, dmg: P.wave.dmg, color: '#9ffcff', delay: 0.25, kind: 'ice' });
    } });
}
function btSpit(w, e, t) {
  const S = e.def.attacks.spit, n = S.count + (e.phase === 2 ? 1 : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 140, 320);
  spots.forEach((q, i) => lobShot(w, e, q.x, q.y, { style: 'venom', r: S.r, time: S.time + i * 0.12, throwAt: 0.3 + i * 0.12, dmg: S.dmg, kind: 'poison',
    poison: S.poison, knockback: 60, size: 1.6, fromX: e.x + e.facing * 30, fromY: e.y, fromZ: e.drawH * 0.95,
    hazard: { kind: 'poison', r: S.r, life: S.life, dps: S.dps } }));
  e.startAction({ windup: 0.45, pose: 2, light: '#9be04a', active: 0.3 + n * 0.12, recover: 0.45,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, '#b8ff6a', 'magic'); },
    strike(w2, en) { sfx(w2, 'hit', en.x, { vol: 0.6, pitch: 0.6 }); } });
}
function btShell(w, e, t) {
  const S = e.def.attacks.shell, G = e.def.attacks.geyser, m = e.mem;
  m.shellCd = S.cd || 14;
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'SHELL GUARD!', '#a8fff4');
  sfx(w, 'ice', e.x, { vol: 0.9, pitch: 0.4 });
  let gT = 0.3;
  e.startAction({ windup: 0.5, pose: 0, strikePose: 0, light: TIDE, active: S.dur, recover: 0.5,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.18 * k; en.sxMul = 1 + 0.06 * k; },
    strike(w2, en) { m.shell = true; en.dmgShield = S.dr; bloom(w2, en.x, en.y - en.drawH * 0.4, 260, TIDE, 18); },
    during(w2, en, dt) {
      en.syMul = 0.82; en.sxMul = 1.06;
      gT -= dt;
      if (gT <= 0) {
        gT = G.every;
        const ps = aliveTargets(w2, t);
        for (const p of ps) { const q = inBounds(w2, p.x + rng.range(-40, 40), p.y + rng.range(-30, 30), 60); geyser(w2, en, q.x, q.y, { r: G.r, time: G.time, dmg: G.dmg, color: '#8ff0ff' }); }
      }
      return false;
    },
    end(w2, en) { m.shell = false; en.dmgShield = null; en.syMul = en.sxMul = 1; },
    cancel(w2, en) { m.shell = false; en.dmgShield = null; } });
}
function drawShellDome(ctx, w, e) {
  const t = w.time, R = e.r * 1.5, cy = e.y - e.drawH * 0.32;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(e.x, cy, R * 0.2, e.x, cy, R * 1.25);
  g.addColorStop(0, rgba(TIDE, 0.04)); g.addColorStop(0.75, rgba(TIDE, 0.16)); g.addColorStop(1, rgba(TIDE, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(e.x, cy, R * 1.25, R * 1.05, 0, 0, TAU); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = rgba(TIDE, 0.55 + 0.25 * Math.sin(t * 6));
  ctx.beginPath(); ctx.ellipse(e.x, cy, R * 1.15, R * 0.98, 0, 0, TAU); ctx.stroke();
  for (let i = 0; i < 6; i++) {                                       // hexagon rune plates orbiting the dome
    const a = t * 0.8 + (i * TAU) / 6, px = e.x + Math.cos(a) * R * 1.1, py = cy + Math.sin(a) * R * 0.5, s = 14;
    ctx.strokeStyle = rgba('#ffffff', 0.7); ctx.lineWidth = 2;
    ctx.beginPath();
    for (let j = 0; j < 6; j++) { const b = (j * TAU) / 6; const hx = px + Math.cos(b) * s, hy = py + Math.sin(b) * s * 0.8; if (j) ctx.lineTo(hx, hy); else ctx.moveTo(hx, hy); }
    ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
}

// =================================================================== Solara the Vermilion Phoenix (desert)
function phFeathers(w, e, t) {
  const F = e.def.attacks.feathers, n = F.n + (e.phase === 2 ? 2 : 0), spread = F.spread;
  e.aimAngle = e.angleTo(t); e.faceAngle(e.aimAngle);
  const ang = (i, base) => base + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
  const lenAt = (x, y, a) => Math.min(F.len, rayToBounds(w, x, y, a, 0) + 40);
  const tels = [];
  for (let i = 0; i < n; i++) { const a = ang(i, e.aimAngle), tel = w.fx.telegraphLine(e.x, e.y, e.x, e.y, 22, F.time, { alpha: 0.85 }); setLine(tel, e.x, e.y, a, lenAt(e.x, e.y, a)); tels.push(tel); }
  sfx(w, 'fire', e.x, { vol: 0.5, pitch: 1.3 });
  e.startAction({ windup: F.time, tels, pose: 2, light: FLAME, active: 0.2, recover: 0.5,
    windupTick(w2, en, dt, k) {
      chargeAura(w2, en, dt, k, FLAME, 'ember');
      if (k < 0.5 && en.target) { en.aimAngle = en.angleTo(en.target); en.faceAngle(en.aimAngle); }
      for (let i = 0; i < n; i++) { const a = ang(i, en.aimAngle); setLine(tels[i], en.x, en.y, a, lenAt(en.x, en.y, a)); }
    },
    strike(w2, en) {
      for (let i = 0; i < n; i++) {
        const a = ang(i, en.aimAngle);
        const p = w2.spawnProjectile({ x: en.x + Math.cos(a) * 40, y: en.y + Math.sin(a) * 16, angle: a, speed: F.speed, dmg: en.dmg(F.dmg), team: 'enemy', source: en,
          draw: 'arrow', color: '#ff6a1a', glow: 0, radius: 12, life: lenAt(en.x, en.y, a) / F.speed, z: en.drawH * 0.45, knockback: 50, kind: 'fire', hitOpts: { burn: F.burn } });
        if (p) p.render = drawGlowFeather;
      }
      w2.particles.burst('fire', en.x, en.chestY(), 12, { r: 40 });
      w2.particles.burst('ember', en.x, en.chestY(), 14, { r: 60 });
      sfx(w2, 'arrow', en.x, { vol: 0.8, pitch: 0.7 });
    } });
}
function phDive(w, e, t) {
  const D = e.def.attacks.dive;
  const trail = fireTrail(w, e, { dps: D.trailDps, life: D.trailLife, r: 34 });
  let tT = 0;
  sfx(w, 'fire', e.x, { vol: 0.6, pitch: 0.7 });
  dashAttack(w, e, live(e, t), { dist: D.dist, speed: D.speed, time: D.time, width: D.width, dmg: D.dmg, kb: 240, arcZ: 70, color: FLAME, recover: 0.8, pitch: 1.3, dashPitch: 0.7,
    kind: 'fire', hit: { heavy: true, burn: D.burn },
    trail: (w2, en, dt) => {
      tT -= dt;
      if (tT <= 0) { tT = 0.05; trail.add(en.x, en.y); }
      if (Math.random() < dt * 40) w2.particles.emit('fire', en.x, en.chestY(), { n: 1 });
    },
    end: (w2, en) => { trail.close(); bloom(w2, en.x, en.y, 200, FLAME, 12); w2.shake(5, 0.2); },
    cancel: () => trail.close() });
}
function phEmbers(w, e, t) {
  const M = e.def.attacks.embers, p2 = e.phase === 2, n = rng.int(M.count[0], M.count[1]) + (p2 ? 2 : 0);
  e.faceTo(t);
  const spots = spotsAround(w, t, n, 120, 380);
  spots.forEach((q, i) => lobShot(w, e, q.x, q.y, { style: 'meteor', sky: true, fall: 0.55, r: M.r, time: M.time + i * 0.09, dmg: M.dmg, kind: 'fire', burn: M.burn, knockback: 140, size: 1.0 }));
  sfx(w, 'boss_roar', e.x, { vol: 0.6, pitch: 1.4 });
  e.startAction({ windup: 0.65, pose: 2, light: FLAME, active: 0.4, recover: 0.5,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, FLAME, 'fire'); },
    strike(w2, en) { bloom(w2, en.x, en.y - en.drawH * 0.8, 260, '#ffd060', 14); w2.shake(5, 0.3); } });
}
/** combat.js cheatDeath hook: the first lethal blow turns Solara into a burning egg instead. */
function phCheatDeath(w, e) {
  const m = e.mem, R = e.def.attacks.rebirth;
  if (m.reborn || !R) return false;                                    // the egg broke (or she already hatched once)
  m.reborn = true;
  if (e.phase === 1) { e.phase = 2; bossRage(e); e.speed = e.baseSpeed * ((e.def.phase2 && e.def.phase2.speedMul) || 1.1); }
  e.interrupt(w); e.cancelTels();
  e.hp = Math.max(1, Math.round(e.maxHp * R.eggPct));
  e.invulnerable = false; e.untargetable = false;
  m.egg = { t: R.time, max: R.time, hp0: e.hp };
  w.fx.sticker(e.x, e.y - 220, 'REBIRTH EGG!', '#ffd060');
  w.fx.flashScreen('#ffb040', 0.4, 0.35);
  bloom(w, e.x, e.y - 60, 300, FLAME, 24);
  w.particles.burst('fire', e.x, e.y - 80, 24, { r: 60 });
  sfx(w, 'fire', e.x, { vol: 1, pitch: 0.6 });
  const p = w.alivePlayers()[0];
  if (p && p.say) p.say('Break the egg before it hatches!', 2.6);
  e.startAction({ windup: 0.05, pose: 0, active: R.time, recover: 0.05,
    windupTick(w2, en) { en.alpha = 0; },
    during(w2, en, dt) {
      const egg = m.egg;
      en.alpha = 0; en.moving = false;
      if (!egg) return true;
      egg.t -= dt;
      if (Math.random() < dt * 30) w2.particles.emit('ember', en.x + rng.range(-50, 50), en.y - rng.range(20, 160), { n: 1 });
      return egg.t <= 0;
    },
    end(w2, en) { phHatch(w2, en); },
    cancel(w2, en) { en.alpha = 1; } });
  return true;
}
function phHatch(w, e) {
  const m = e.mem, R = e.def.attacks.rebirth;
  m.egg = null; e.alpha = 1;
  e.hp = Math.max(e.hp, Math.round(e.maxHp * R.revivePct));
  w.fx.sticker(e.x, e.y - e.drawH - 60, 'REBORN!', '#ffd060');
  w.fx.flashScreen('#ffd090', 0.5, 0.45);
  bloom(w, e.x, e.y - e.drawH * 0.4, 360, '#ffd060', 30);
  w.particles.burst('fire', e.x, e.y - e.drawH * 0.4, 30, { r: 90 });
  w.particles.burst('confetti', e.x, e.y - e.drawH * 0.5, 16, { colors: ['#ff6a1a', '#ffd25a', '#fff0c0'], speed: 0.8 });
  sfx(w, 'boss_roar', e.x, { vol: 1, pitch: 1.3 });
  const N = R.nova, tel = w.fx.telegraphCircle(e.x, e.y, N.r, N.time, { follow: e });
  e.startAction({ windup: N.time, tel, pose: 2, light: FLAME, active: 0.3, recover: 0.6,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, FLAME, 'fire'); },
    strike(w2, en) {
      hitCircle(w2, en, en.x, en.y, N.r, en.dmg(N.dmg), { team: 'enemy', knockback: 320, heavy: true, kind: 'fire', burn: { dps: 5, dur: 2.5 } });
      impactFx(w2, en.x, en.y, N.r, FLAME, 18);
      bloom(w2, en.x, en.y, N.r * 1.3, '#ffd060', 22);
      w2.fx.ring(en.x, en.y, 40, N.r * 1.6, '#ff6a1a', 0.5, 22);
      groundHazard(w2, en, en.x, en.y, { kind: 'fire', r: N.r * 0.5, life: 4, dps: 6, burn: { dps: 3, dur: 1.5 } });
      sfx(w2, 'explosion', en.x, { vol: 1, pitch: 0.7 });
    } });
}
function drawEgg(ctx, w, e) {
  const egg = e.mem.egg, t = w.time;
  if (!egg) return;
  const k = 1 - egg.t / egg.max, dmg = clamp(1 - e.hp / Math.max(1, egg.hp0), 0, 1);
  const H = 150, W = 112, x = e.x, y = e.y - 6, wob = Math.sin(t * (6 + 22 * k)) * (0.04 + 0.1 * k);
  glow(ctx, x, y - H * 0.5, 190 + 40 * Math.sin(t * 8), FLAME, 0.55 + 0.35 * k);
  drawShadow(ctx, x, y, W * 0.6, W * 0.2, 0.45);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(wob);
  const g = ctx.createRadialGradient(-W * 0.18, -H * 0.62, 8, 0, -H * 0.45, H * 0.75);
  g.addColorStop(0, '#fff6c8'); g.addColorStop(0.35, '#ffc04a'); g.addColorStop(0.75, '#ff5a1a'); g.addColorStop(1, '#a8200c');
  ctx.fillStyle = g; ctx.strokeStyle = '#4a0c04'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(0, -H * 0.48, W * 0.5, H * 0.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,200,0.5)';                           // flame swirl markings
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-W * 0.1 + i * 18 - 18, -H * (0.3 + i * 0.18), 9, 20, 0.5, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#3a0a04'; ctx.lineWidth = 4;                     // cracks grow with the damage taken
  const cr = Math.round(1 + dmg * 6);
  ctx.beginPath();
  for (let i = 0; i < cr; i++) {
    const sx = Math.sin(i * 2.3) * W * 0.32, sy = -H * (0.2 + ((i * 0.37) % 0.6));
    ctx.moveTo(sx, sy); ctx.lineTo(sx + 12, sy - 14); ctx.lineTo(sx - 4, sy - 26); ctx.lineTo(sx + 8, sy - 40);
  }
  ctx.stroke();
  ctx.restore();
  ctx.save();                                                       // hatch countdown ring
  ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(40,10,4,0.55)'; ctx.beginPath(); ctx.arc(x, y - H - 34, 22, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#ffd060'; ctx.beginPath(); ctx.arc(x, y - H - 34, 22, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k)); ctx.stroke();
  ctx.restore();
  sparkle(ctx, x - W * 0.2, y - H * 0.75, 18 + 8 * Math.sin(t * 12), '#ffffff', 0.7);
}

// =================================================================== Lumikai the Thunder Qilin (snow)
function qlStomp(w, e, t) {
  const S = e.def.attacks.stomp, wu = e.phase === 2 ? S.time * 0.85 : S.time;
  const tel = w.fx.telegraphCircle(e.x, e.y, S.r, wu, { follow: e });
  e.faceTo(t);
  sfx(w, 'thunder', e.x, { vol: 0.4, pitch: 1.4 });
  e.startAction({ windup: wu, tel, pose: 2, light: THUNDER, active: 0.3, recover: 0.7,
    windupTick(w2, en, dt, k) { en.syMul = 1 + 0.06 * k; chargeAura(w2, en, dt, k, THUNDER); },
    strike(w2, en) {
      en.syMul = 1;
      hitCircle(w2, en, en.x, en.y, S.r, en.dmg(S.dmg), { team: 'enemy', knockback: 240, heavy: true, kind: 'lightning', stun: S.stun });
      impactFx(w2, en.x, en.y, S.r, THUNDER, 14);
      bloom(w2, en.x, en.y, S.r * 1.2, THUNDER, 18);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + rng.range(-0.2, 0.2); w2.fx.lightning(en.x, en.y - 20, en.x + Math.cos(a) * S.r, en.y + Math.sin(a) * S.r * 0.6, i % 2 ? '#ffffff' : THUNDER, 0.25); }
      sfx(w2, 'thunder', en.x, { vol: 0.9, pitch: 1.1 });
    } });
}
function qlZigzag(w, e, t, i = 0) {
  const Z = e.def.attacks.zigzag, n = Z.legs + (e.phase === 2 ? 1 : 0);
  const tg = live(e, t), a = e.angleTo(tg) + (i % 2 ? -1 : 1) * Z.angle * DEG * (i + 1 < n ? 1 : 0);
  const pt = { x: e.x + Math.cos(a) * Z.leg, y: e.y + Math.sin(a) * Z.leg };
  dashAttack(w, e, pt, { dist: Z.leg, speed: Z.speed, time: i ? Z.time * 0.7 : Z.time, width: Z.width, dmg: Z.dmg, kb: 180, color: THUNDER, recover: i + 1 < n ? 0.05 : 0.7,
    pitch: 1.6, dashPitch: 1.1, kind: 'lightning', hit: { stun: 0.2 },
    trail: (w2, en, dt) => { if (Math.random() < dt * 40) w2.particles.emit('spark', en.x, en.y - 30, { n: 2, colors: [THUNDER, '#ffffff'] }); },
    end: (w2, en) => {
      w2.fx.lightning(en.x, en.y - 900, en.x, en.y - 20, THUNDER, 0.22);
      bloom(w2, en.x, en.y, 140, THUNDER, 8);
      sfx(w2, 'thunder', en.x, { vol: 0.5, pitch: 1.5 });
      if (i + 1 < n && !en._killed && w2.alivePlayers().length) qlZigzag(w2, en, t, i + 1);
    } });
}
function qlOrbs(w, e, t) {
  const O = e.def.attacks.orbs, n = O.n + (e.phase === 2 ? 1 : 0);
  e.faceTo(t);
  sfx(w, 'thunder', e.x, { vol: 0.45, pitch: 1.6 });
  e.startAction({ windup: 0.7, pose: 2, light: THUNDER, active: 0.3, recover: 0.5,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, THUNDER); },
    strike(w2, en) {
      const ps = aliveTargets(w2, t);
      for (let i = 0; i < n; i++) {
        const p = ps[i % ps.length] || t, a = Math.atan2(p.y - en.y, p.x - en.x) + (i - (n - 1) / 2) * 0.5;
        glowOrb(w2, en, { x: en.x + Math.cos(a) * 50, y: en.y + Math.sin(a) * 30, angle: a, speed: O.speed, dmg: O.dmg, color: THUNDER, core: '#fffbe0', life: O.life,
          radius: 16, size: 1.3, kind: 'lightning', homing: O.homing, z: en.drawH * 0.5, hitOpts: { stun: 0.25 },
          onHit: (w3, target) => { if (target && target.kind === 'player') chainZap(w3, en, target, O.chain, O.chainR, O.chainDmg, THUNDER); } });
      }
      bloom(w2, en.x, en.chestY(), 160, THUNDER, 12);
      sfx(w2, 'portal', en.x, { vol: 0.6, pitch: 1.6 });
    } });
}
/** Phase 2 STORM HALO: a lightning mark on the hero farthest from Lumikai. */
function qlHalo(w, e) {
  const H = e.def.attacks.halo, ps = w.alivePlayers();
  if (!ps.length) return;
  let best = ps[0], bd = -1;
  for (const p of ps) { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d > bd) { bd = d; best = p; } }
  lightningStrike(w, e, best.x, best.y, { r: H.r, time: H.time, dmg: H.dmg, stun: 0.3, color: THUNDER });
}

// =================================================================== Bamboro the Panda Sage (forest)
function pdSpin(w, e, t) {
  const S = e.def.attacks.spin, wu = e.phase === 2 ? S.time * 0.85 : S.time;
  const tel = w.fx.telegraphCircle(e.x, e.y, S.r, wu, { follow: e });
  e.faceTo(t);
  sfx(w, 'dash', e.x, { vol: 0.5, pitch: 1.4 });
  let hits = 0, hT = 0, spinA = 0;
  e.startAction({ windup: wu, tel, pose: 2, light: BAMBOO, active: 0.25 + (S.hits - 1) * S.gap, recover: 0.6,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, BAMBOO, 'heal'); },
    strike(w2, en) { hT = 0; },
    during(w2, en, dt) {
      hT -= dt; spinA += dt * 18;
      en.facing = Math.cos(spinA) > 0 ? 1 : -1;
      if (hT <= 0 && hits < S.hits) {
        hT = S.gap; hits++;
        hitCircle(w2, en, en.x, en.y, S.r, en.dmg(S.dmg), { team: 'enemy', knockback: 200, heavy: hits === S.hits });
        w2.fx.slash(en.x, en.y - en.drawH * 0.3, spinA, S.r * 0.95, TAU * 0.9, BAMBOO, 0.22);
        w2.fx.slash(en.x, en.y - en.drawH * 0.3, spinA + Math.PI, S.r * 0.8, TAU * 0.7, '#ffffff', 0.18, { flip: true, width: 0.2 });
        bloom(w2, en.x, en.y, S.r, BAMBOO, 10);
        w2.particles.burst('dust', en.x, en.y, 12, { r: S.r * 0.6 });
        sfx(w2, 'slash', en.x, { vol: 0.9, pitch: 0.8 + hits * 0.15 });
        w2.shake(6, 0.18);
      }
      return false;
    } });
}
function pdRoll(w, e, t) {
  const R = e.def.attacks.roll;
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 1.1 });
  chargeLine(w, e, t, { dmg: R.dmg, speed: R.speed * (e.phase === 2 ? 1.1 : 1), dist: 2600, time: R.time, width: R.width, recover: 1.0, kb: 300, color: BAMBOO });
}
function pdSpikes(w, e, t) {
  const S = e.def.attacks.spikes, n = S.n + (e.phase === 2 ? 1 : 0);
  const angs = [];
  for (const p of aliveTargets(w, t)) if (angs.length < n) angs.push(e.angleTo(p));
  const a0 = e.angleTo(t);
  for (let k = 1; angs.length < n; k++) angs.push(a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.55);
  const lines = angs.map((a) => {
    const x0 = e.x + Math.cos(a) * e.r * 0.7, y0 = e.y + Math.sin(a) * e.r * 0.5;
    const len = Math.max(150, Math.min(S.len, rayToBounds(w, x0, y0, a, 20)));
    return { a, x0, y0, len, tel: w.fx.telegraphLine(x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len, S.width, S.time) };
  });
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 1.3 });
  const hitSet = new Set();
  e.startAction({ windup: S.time, tels: lines.map((L) => L.tel), pose: 2, light: BAMBOO, active: 0.3, recover: 0.7,
    windupTick(w2, en, dt, k) {
      chargeAura(w2, en, dt, k, BAMBOO, 'heal');
      for (const L of lines) if (Math.random() < dt * 10) { const u = Math.random(); w2.particles.emit('dust', L.x0 + Math.cos(L.a) * L.len * u, L.y0 + Math.sin(L.a) * L.len * u, { n: 1, colors: ['#7ab848', '#5a3a1e'] }); }
    },
    strike(w2, en) {
      for (const L of lines) {
        hitLine(w2, en, L.x0, L.y0, L.x0 + Math.cos(L.a) * L.len, L.y0 + Math.sin(L.a) * L.len, S.width, en.dmg(S.dmg), { team: 'enemy', exclude: hitSet, knockback: 180, root: S.root });
        bambooLine(w2, L.x0, L.y0, L.a, L.len, S.width);
      }
      bloom(w2, en.x, en.y, 160, BAMBOO, 10);
      sfx(w2, 'hit_heavy', en.x, { vol: 0.9, pitch: 0.7 });
    } });
}
/** Phase 2: INNER PEACE - a long heal channel that breaks if he takes enough damage or gets stunned. */
function pdMeditate(w, e, t) {
  const M = e.def.attacks.meditate, m = e.mem;
  m.medCd = M.cd || 16;
  m.med = { k: 0, dmg: 0, last: e.hp };
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'INNER PEACE...', '#c8ffa0');
  sfx(w, 'heal', e.x, { vol: 0.8, pitch: 0.6 });
  const p = w.alivePlayers()[0];
  if (p && p.say) p.say('He is healing! Hit him hard to break his focus!', 2.6);
  e.startAction({ windup: 0.3, pose: 0, strikePose: 0, light: BAMBOO, active: M.time, recover: 0.4,
    strike(w2, en) { bloom(w2, en.x, en.y - en.drawH * 0.4, 220, BAMBOO, 14); },
    during(w2, en, dt, k) {
      const md = m.med;
      if (!md) return true;
      md.k = k;
      md.dmg += Math.max(0, md.last - en.hp); md.last = en.hp;
      en.syMul = 0.94 + 0.02 * Math.sin(w2.time * 3);
      if (Math.random() < dt * 24) { const a = Math.random() * TAU, r = 200; w2.particles.emit('heal', en.x + Math.cos(a) * r, en.y - 40 + Math.sin(a) * r * 0.4, { n: 1, colors: [BAMBOO, '#ffffff'] }); }
      if (md.dmg >= M.breakPct * en.maxHp || en.stunned) { md.broken = true; return true; }
      return k >= 1;
    },
    end(w2, en) {
      const md = m.med; m.med = null; en.syMul = 1;
      if (md && md.broken) { pdDazed(w2, en); return; }
      heal(w2, en, Math.round(en.maxHp * M.healPct), en);
      w2.fx.sticker(en.x, en.y - en.drawH - 60, 'HEALED!', '#a8ff80');
      bloom(w2, en.x, en.y - en.drawH * 0.4, 300, BAMBOO, 24);
      w2.particles.burst('heal', en.x, en.y - en.drawH * 0.5, 24, { colors: [BAMBOO, '#ffffff'], r: 80 });
      sfx(w2, 'heal', en.x, { vol: 1, pitch: 0.8 });
    },
    cancel(w2, en) { m.med = null; en.syMul = 1; } });
}
function pdDazed(w, e) {
  const M = e.def.attacks.meditate, m = e.mem;
  m.dazed = true;
  e.dmgShield = M.dazedTaken || 1.25;
  w.fx.sticker(e.x, e.y - e.drawH - 60, 'FOCUS BROKEN!', '#ffe070');
  w.fx.flashScreen('#fff4c0', 0.25, 0.3);
  sfx(w, 'hit_heavy', e.x, { vol: 1, pitch: 0.6 });
  e.startAction({ windup: 0.05, pose: 3, active: M.stagger, recover: 0.4,
    during(w2, en) { en.sxMul = 1 + 0.05 * Math.sin(w2.time * 14); return false; },
    end(w2, en) { m.dazed = false; en.dmgShield = null; en.sxMul = 1; },
    cancel(w2, en) { m.dazed = false; en.dmgShield = null; },
    top(ctx, w2, en) {                                                 // dizzy stars
      for (let i = 0; i < 4; i++) { const a = w2.time * 4 + (i * TAU) / 4; sparkle(ctx, en.x + Math.cos(a) * 60, en.y - en.drawH * 1.02 + Math.sin(a) * 16, 14, '#ffe070', 0.95); }
    } });
}
function drawMeditate(ctx, w, e) {
  const md = e.mem.med;
  if (!md) return;
  const x = e.x, y = e.y - e.drawH - 46, k = md.k || 0, M = e.def.attacks.meditate, brk = clamp(md.dmg / (M.breakPct * e.maxHp), 0, 1);
  glow(ctx, x, y, 80, BAMBOO, 0.5);
  ctx.save();
  ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(20,40,10,0.6)'; ctx.beginPath(); ctx.arc(x, y, 30, 0, TAU); ctx.stroke();
  ctx.strokeStyle = BAMBOO; ctx.beginPath(); ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  ctx.lineWidth = 6; ctx.strokeStyle = '#ff4a3a';                     // focus break meter
  ctx.beginPath(); ctx.arc(x, y, 44, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * brk); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#1a2a0a'; ctx.lineWidth = 5; ctx.strokeText('+', x, y + 1); ctx.fillText('+', x, y + 1);
  ctx.restore();
  runeDisc(ctx, e.x, e.y, e.r * 2.2, w.time * 1.5, BAMBOO, 0.9, 10);
}

// =================================================================== Rinnari the Lotus Koi Empress (mire)
function lkBubbles(w, e, t) {
  const B = e.def.attacks.bubbles, n = B.n + (e.mem.dragon ? 4 : 0);
  e.faceTo(t);
  sfx(w, 'ice', e.x, { vol: 0.5, pitch: 1.6 });
  e.startAction({ windup: 0.6, pose: 2, light: KOI, active: 0.3, recover: 0.5,
    windupTick(w2, en, dt, k) { chargeAura(w2, en, dt, k, KOI, 'frost'); },
    strike(w2, en) {
      const a0 = en.angleTo(live(en, t)), off = rng.range(0, 0.3);
      for (let i = 0; i < n; i++) {
        const a = a0 + ((i + off) / n) * TAU;
        glowOrb(w2, en, { x: en.x + Math.cos(a) * 40, y: en.y + Math.sin(a) * 24, angle: a, speed: B.speed * rng.range(0.85, 1.15), dmg: B.dmg, color: KOI, core: '#f0ffff',
          life: B.life, radius: 15, size: 1.25, kind: 'ice', z: en.drawH * 0.4, hitOpts: { slow: { amt: B.slow, dur: 1.4 } } });
      }
      bloom(w2, en.x, en.chestY(), 180, KOI, 14);
      sfx(w2, 'portal', en.x, { vol: 0.5, pitch: 1.8 });
    } });
}
function lkJet(w, e, t) {
  const J = e.def.attacks.jet, dr = e.mem.dragon;
  const a0 = e.angleTo(t), dir = rng.chance(0.5) ? 1 : -1, sweep = J.sweep * dir * (dr ? 1.5 : 1), start = a0 - sweep * 0.4;
  const width = J.width * (dr ? 1.6 : 1), len = Math.min(J.len * (dr ? 1.2 : 1), rayToBounds(w, e.x, e.y, start, 0));
  const tels = [w.fx.telegraphLine(e.x, e.y, e.x + Math.cos(start) * len, e.y + Math.sin(start) * len, width + 24, J.time),
    w.fx.telegraphCone(e.x, e.y, start + sweep / 2, Math.abs(sweep), Math.min(1000, len), J.time, { alpha: 0.3, light: false })];
  e.faceTo(t);
  sfx(w, 'ice', e.x, { vol: 0.5, pitch: 0.6 });
  e.startAction({ windup: J.time, tels, pose: 2, light: KOI, active: J.dur, recover: 0.6,
    windupTick(w2, en, dt, k) { en.sxMul = 1 + 0.08 * k; chargeAura(w2, en, dt, k, KOI, 'frost'); },
    strike(w2, en) {
      en.sxMul = 1;
      glowBeam(w2, en, { angle: start, sweep, dur: J.dur, dmg: J.dmg, width, len: J.len * (dr ? 1.2 : 1), color: dr ? '#ffd27a' : KOI, core: '#ffffff', kind: 'ice', part: 'frost', mouth: 0.5,
        hit: { slow: { amt: 0.3, dur: 0.8 } } });
      w2.shake(5, 0.35);
      sfx(w2, 'laser', en.x, { vol: 0.8, pitch: 1.2 });
    } });
}
function lkSplash(w, e, t) {
  const S = e.def.attacks.splash, m = e.mem;
  m.splashCd = S.cd || 9;
  e.faceTo(t);
  sfx(w, 'ice', e.x, { vol: 0.6, pitch: 0.5 });
  let ph = 0, T = 0, tx = 0, ty = 0, rip = 0;
  e.startAction({ windup: S.dig, pose: 2, light: KOI, active: S.maxT + S.time + 0.6, recover: 0.9,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.7 * k; en.alpha = 1 - 0.85 * k; chargeAura(w2, en, dt, k, KOI, 'frost'); },
    strike(w2, en) {
      hide(en, true); en.alpha = 0;
      bloom(w2, en.x, en.y, 200, KOI, 12);
      w2.particles.burst('ice', en.x, en.y - 20, 18, { colors: [KOI, '#ffffff'], r: en.r });
      sfx(w2, 'ice', en.x, { vol: 0.8, pitch: 0.4 });
    },
    during(w2, en, dt) {
      T += dt;
      rip -= dt;
      if (rip <= 0) { rip = 0.12; w2.fx.ring(en.x, en.y, 10, 90, KOI, 0.5, 4); }
      if (ph === 0) {
        const tg = live(en, t);
        const d = en.steerTo(w2, tg.x, tg.y, S.speed, dt, 0);
        if (d < 30 || T > S.maxT) { ph = 1; T = 0; tx = tg.x; ty = tg.y; en.trackTel(w2.fx.telegraphCircle(tx, ty, S.r, S.time)); }
        return false;
      }
      if (ph === 1) {
        const f = Math.min(1, dt * 8);
        en.x += (tx - en.x) * f; en.y += (ty - en.y) * f;
        if (Math.random() < dt * 40) { const a = Math.random() * TAU, d = Math.random() * S.r; w2.particles.emit('frost', tx + Math.cos(a) * d, ty + Math.sin(a) * d * 0.6, { n: 1, colors: [KOI, '#ffffff'] }); }
        if (T < S.time) return false;
        en.x = tx; en.y = ty;
        hide(en, false);
        w2.clampToArena(en);
        en.syMul = 1.15;
        hitCircle(w2, en, tx, ty, S.r, en.dmg(S.dmg), { team: 'enemy', knockback: 300, heavy: true, kind: 'ice', stun: 0.35 });
        impactFx(w2, tx, ty, S.r, KOI, 16);
        bloom(w2, tx, ty, S.r * 1.3, KOI, 18);
        geyser(w2, en, tx, ty, { r: S.r * 0.5, time: 0.05, dmg: 1, color: '#bff4ff', stun: 0 });
        sfx(w2, 'boss_roar', tx, { vol: 0.8, pitch: 1.2 });
        ph = 2;
        return true;
      }
      return true;
    },
    cancel(w2, en) { hide(en, false); } });
}

// =================================================================== kits
const dmgOK = (w, e, r) => w.playersInRadius(e.x, e.y, r).length > 0;
export const KITS_V4 = {
  jade_dragon: {
    aura: 'spark',
    attacks: [
      { id: 'beam', weight: () => 3, start: jdBeam },
      { id: 'whirl', weight: (w, e) => (e.mem.whirlCd <= 0 ? 2.8 : 0), start: jdWhirl },
      { id: 'bolts', weight: () => 2.8, start: jdBolts },
      { id: 'dive', weight: (w, e) => (e.phase === 2 && e.mem.diveCd <= 0 ? 4.5 : 0), start: jdDive },
    ],
    update(w, e, dt) { const m = e.mem; if (m.whirlCd == null) { m.whirlCd = 3; m.diveCd = 0; } m.whirlCd -= dt; m.diveCd -= dt; },
    /** Phase 2: CLOUD DIVE - he takes to the clouds for strafing passes (lightning falls as he passes). */
    phase2(w, e) {
      e.mem.diveCd = 1.5;
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'STORM OF JADE!', '#c8ffe0');
      w.fx.flashScreen('#9fffc8', 0.45, 0.4);
      sfx(w, 'thunder', e.x, { vol: 1, pitch: 0.7 });
    },
    death(w, e) { bloom(w, e.x, e.y - e.drawH * 0.4, 360, JADE, 30); },
    ground(ctx, w, e) { windupDisc(ctx, w, e, JADE); airShadow(ctx, e, 1200); },
  },
  white_tiger: {
    aura: 'spark',
    attacks: [
      { id: 'claws', weight: (w, e, d) => (d > 200 ? 3.4 : 1.4), start: (w, e, t) => tgClaws(w, e, t) },
      { id: 'sweep', weight: (w, e, d) => (d < 340 ? 4 : 0.4), start: tgSweep },
      { id: 'waves', weight: (w, e, d) => (d > 260 ? 3 : 1.6), start: tgWaves },
      { id: 'roar', weight: (w, e) => (e.phase === 2 && e.mem.roarCd <= 0 && w.enemyCount() < e.def.attacks.roar.max - 2 ? 3 : 0), start: tgRoar },
    ],
    update(w, e, dt) { const m = e.mem; if (m.roarCd == null) m.roarCd = 0; m.roarCd -= dt; },
    /** Phase 2: WAR ROAR - tiger cubs join the fight, the claw combo gains a 4th dash. */
    phase2(w, e) {
      e.mem.roarCd = 1;
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'WAR ROAR!', '#dff2ff');
      w.fx.flashScreen('#e8f6ff', 0.4, 0.35);
      sfx(w, 'boss_roar', e.x, { vol: 1, pitch: 0.9 });
    },
    death(w, e) { bloom(w, e.x, e.y - e.drawH * 0.4, 320, TIGER, 26); },
    ground(ctx, w, e) { windupDisc(ctx, w, e, TIGER); },
  },
  black_tortoise: {
    aura: 'frost',
    attacks: [
      { id: 'roll', weight: (w, e, d) => (d > 240 ? 3.2 : 1.2), start: (w, e, t) => btRoll(w, e, t) },
      { id: 'pound', weight: (w, e, d) => (d < 340 ? 4 : 1), start: btPound },
      { id: 'spit', weight: () => 2.6, start: btSpit },
      { id: 'shell', weight: (w, e) => (e.phase === 2 && e.mem.shellCd <= 0 ? 4 : 0), start: btShell },
    ],
    update(w, e, dt) { const m = e.mem; if (m.shellCd == null) m.shellCd = 0; m.shellCd -= dt; },
    /** Phase 2: SHELL GUARD - he hides in his shell (75% less damage) while geysers erupt under the heroes. */
    phase2(w, e) {
      e.mem.shellCd = 1.2;
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'TIDES RISE!', '#a8fff4');
      w.fx.flashScreen('#7ff0e0', 0.4, 0.35);
      sfx(w, 'ice', e.x, { vol: 1, pitch: 0.4 });
    },
    death(w, e) { e.dmgShield = null; e.mem.shell = false; bloom(w, e.x, e.y - e.drawH * 0.4, 340, TIDE, 26); },
    ground(ctx, w, e) { windupDisc(ctx, w, e, TIDE); },
    top(ctx, w, e) { if (e.mem.shell && !e._killed) drawShellDome(ctx, w, e); },
    lights(L, w, e) { if (e.mem.shell && !e._killed) L.add(e.x, e.y - e.drawH * 0.4, 380, { color: TIDE, intensity: 0.6, glow: 0.6 }); },
  },
  vermilion_phoenix: {
    aura: 'ember',
    attacks: [
      { id: 'feathers', weight: (w, e, d) => (d > 200 ? 3.2 : 1.6), start: phFeathers },
      { id: 'dive', weight: (w, e, d) => (e.mem.diveCd <= 0 ? (d > 240 ? 3.4 : 1.6) : 0), start: (w, e, t) => { e.mem.diveCd = e.def.attacks.dive.cd || 6; phDive(w, e, t); } },
      { id: 'embers', weight: () => 2.8, start: phEmbers },
    ],
    /** The first lethal blow becomes the rebirth egg (combat.js cheatDeath hook; chains a World Boss noDeath hook). */
    setup(w, e) { const prev = e.cheatDeath; e.cheatDeath = (w2, src) => phCheatDeath(w2, e) || (prev ? prev(w2, src) : false); },
    update(w, e, dt) {
      const m = e.mem;
      if (m.diveCd == null) m.diveCd = 2;
      m.diveCd -= dt;
    },
    /** Phase 2: BLAZING WINGS - wider feather fans, more embers (the rebirth egg waits at 0 HP). */
    phase2(w, e) {
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'BLAZING WINGS!', '#ffd060');
      w.fx.flashScreen('#ff8a2a', 0.4, 0.35);
      sfx(w, 'fire', e.x, { vol: 1, pitch: 0.6 });
    },
    death(w, e) {
      e.mem.egg = null;
      bloom(w, e.x, e.y - 80, 360, FLAME, 30);
      w.particles.burst('confetti', e.x, e.y - 100, 20, { colors: ['#ff6a1a', '#ffd25a', '#fff0c0', '#a8200c'], speed: 0.9 });
    },
    ground(ctx, w, e) { windupDisc(ctx, w, e, FLAME); if (e.mem.egg && !e._killed) runeDisc(ctx, e.x, e.y, 150, w.time * 3, FLAME, 0.9, 10); },
    top(ctx, w, e) { if (e.mem.egg && !e._killed) drawEgg(ctx, w, e); },
    lights(L, w, e) { if (e.mem.egg && !e._killed) L.add(e.x, e.y - 80, 420, { color: FLAME, intensity: 0.8, glow: 0.7 }); },
  },
  thunder_qilin: {
    aura: 'spark',
    attacks: [
      { id: 'stomp', weight: (w, e, d) => (d < 320 ? 4 : 0.8), start: qlStomp },
      { id: 'zigzag', weight: (w, e, d) => (d > 220 ? 3.4 : 1.2), start: (w, e, t) => qlZigzag(w, e, t, 0) },
      { id: 'orbs', weight: () => 2.8, start: qlOrbs },
    ],
    update(w, e, dt) {
      const m = e.mem;
      if (m.haloT == null) m.haloT = 3;
      if (e.phase !== 2 || e._killed || !e.introDone) return;
      m.haloT -= dt;
      if (m.haloT <= 0) { m.haloT = e.def.attacks.halo.every || 2.6; qlHalo(w, e); }
    },
    /** Phase 2: STORM HALO - lightning keeps hunting the hero farthest away. */
    phase2(w, e) {
      e.mem.haloT = 1.2;
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'STORM HALO!', '#fff0a0');
      w.fx.flashScreen('#fff4b0', 0.45, 0.4);
      sfx(w, 'thunder', e.x, { vol: 1, pitch: 0.8 });
    },
    death(w, e) { bloom(w, e.x, e.y - e.drawH * 0.4, 320, THUNDER, 26); },
    ground(ctx, w, e) { windupDisc(ctx, w, e, THUNDER); },
    top(ctx, w, e) {
      if (e.phase !== 2 || e._killed) return;                          // halo of crackling sparks over the horn
      const y = e.y - e.drawH * 0.98;
      for (let i = 0; i < 5; i++) { const a = w.time * 3 + (i * TAU) / 5; sparkle(ctx, e.x + Math.cos(a) * 54, y + Math.sin(a) * 14, 12 + 4 * Math.sin(w.time * 20 + i), THUNDER, 0.9); }
    },
  },
  panda_sage: {
    aura: 'heal',
    attacks: [
      { id: 'spin', weight: (w, e, d) => (d < 300 ? 4 : 0.6), start: pdSpin },
      { id: 'roll', weight: (w, e, d) => (d > 260 ? 3 : 0.8), start: pdRoll },
      { id: 'spikes', weight: (w, e, d) => (d < 880 ? 3 : 1.5), start: pdSpikes },
      { id: 'meditate', weight: (w, e) => (e.phase === 2 && e.mem.medCd <= 0 && e.hp < e.maxHp * 0.9 ? 4 : 0), start: pdMeditate },
    ],
    update(w, e, dt) { const m = e.mem; if (m.medCd == null) m.medCd = 0; m.medCd -= dt; },
    /** Phase 2: INNER PEACE - every so often he meditates to heal; damage or a stun breaks it and dazes him. */
    phase2(w, e) {
      e.mem.medCd = 2;
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'BAMBOO FURY!', '#c8ffa0');
      w.fx.flashScreen('#b8ff90', 0.4, 0.35);
      sfx(w, 'boss_roar', e.x, { vol: 1, pitch: 0.75 });
    },
    death(w, e) { e.dmgShield = null; e.mem.med = null; bloom(w, e.x, e.y - e.drawH * 0.4, 320, BAMBOO, 26); w.particles.burst('confetti', e.x, e.y - 120, 16, { colors: ['#b8e878', '#7ab848', '#ffffff'], speed: 0.7 }); },
    ground(ctx, w, e) { windupDisc(ctx, w, e, BAMBOO); },
    top(ctx, w, e) { if (!e._killed) drawMeditate(ctx, w, e); },
    lights(L, w, e) { if (e.mem.med && !e._killed) L.add(e.x, e.y - e.drawH * 0.4, 400, { color: BAMBOO, intensity: 0.7, glow: 0.6 }); },
  },
  lotus_koi: {
    aura: 'frost',
    attacks: [
      { id: 'bubbles', weight: () => 3, start: lkBubbles },
      { id: 'jet', weight: (w, e, d) => (d < 900 ? 3.2 : 1.5), start: lkJet },
      { id: 'splash', weight: (w, e, d) => (e.mem.splashCd <= 0 ? (d > 300 ? 3.4 : 1.5) : 0), start: lkSplash },
    ],
    update(w, e, dt) { const m = e.mem; if (m.splashCd == null) m.splashCd = 4; m.splashCd -= dt; },
    /** Phase 2: KOI DRAGON - golden scales, wider + longer water beams, more bubbles. */
    phase2(w, e) {
      e.mem.dragon = true;
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'KOI DRAGON!', '#ffe08a');
      w.fx.flashScreen('#ffe8a0', 0.45, 0.4);
      bloom(w, e.x, e.y - e.drawH * 0.5, 380, '#ffd27a', 30);
      sfx(w, 'boss_roar', e.x, { vol: 1, pitch: 1.4 });
    },
    death(w, e) { bloom(w, e.x, e.y - e.drawH * 0.4, 340, KOI, 26); w.particles.burst('ice', e.x, e.y - e.drawH * 0.4, 24, { colors: [KOI, '#ffffff', '#ffb0c8'], r: e.r }); },
    ground(ctx, w, e) {
      windupDisc(ctx, w, e, e.mem.dragon ? '#ffd27a' : KOI);
      if (e.mem.hidden && !e._killed) {                               // ripples where she swims under the floor
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) { const k = (w.time * 1.4 + i / 3) % 1; ctx.strokeStyle = rgba(KOI, 0.7 * (1 - k)); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(e.x, e.y, 30 + 110 * k, (30 + 110 * k) * 0.42, 0, 0, TAU); ctx.stroke(); }
        ctx.restore();
      }
    },
    top(ctx, w, e) {
      if (!e.mem.dragon || e._killed || e.mem.hidden) return;          // golden dragon aura
      glow(ctx, e.x, e.y - e.drawH * 0.55, e.drawH * 0.8, '#ffd27a', 0.28 + 0.08 * Math.sin(w.time * 5));
      for (let i = 0; i < 3; i++) { const a = w.time * 2 + (i * TAU) / 3; sparkle(ctx, e.x + Math.cos(a) * e.r * 1.3, e.y - e.drawH * 0.5 + Math.sin(a) * 40, 14, '#fff0b0', 0.85); }
    },
  },
};

export { applyPoison, landed };
