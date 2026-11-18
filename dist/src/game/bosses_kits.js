// Boss attack kits (GDD §4.6). Each kit: { attacks: [{id, weight(w,e,d,t), start(w,e,t,d)}], phase2(w,e),
// update?(w,e,dt), death?(w,e), deathTick?(w,e,dt), aura (phase-2 particle preset) }.
// Every attack is announced by a red fill-up telegraph and a wind-up pose (2) before it can hurt.
import { rng, lerp, approach as approachNum } from '../core/math.js';
import { hitCircle, hitArc } from './combat.js';
import { sfx, rayToBounds, impactFx, inBounds, countType, charge, TAU } from './enemy_ai.js';
import { shockwave, fallingRock, lobBomb, soulRing, laserSweep } from './bosses_fx.js';

const DEG = Math.PI / 180;

function aliveTargets(w, t) { const ps = w.alivePlayers(); return ps.length ? ps : (t ? [t] : []); }
function converge(w, e, dt, k, preset, color, rate = 30) {
  if (Math.random() < dt * rate) {
    const a = rng.range(0, TAU), r = 220 * (1 - k) + 40;
    w.particles.emit(preset, e.x + Math.cos(a) * r, e.chestY() + Math.sin(a) * r * 0.6, { n: 1, color });
  }
}

// =================================================================== Grubnak the Goblin King (forest)
function gkSlam(w, e, t) {
  const S = e.def.attacks.slam, p2 = e.phase === 2, wu = p2 ? 0.85 : S.time;
  const tel = w.fx.telegraphCircle(e.x, e.y, S.r, wu, { follow: e });
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 1.25 });
  e.startAction({ windup: wu, tel, pose: 2, active: 0.3, recover: 0.8,
    windupTick(w2, en, dt, k) { en.syMul = 1 + 0.06 * k; },
    strike(w2, en) {
      en.syMul = 1;
      hitCircle(w2, en, en.x, en.y, S.r, en.dmg(S.dmg), { team: 'enemy', knockback: 260, heavy: true });
      impactFx(w2, en.x + en.facing * 60, en.y, S.r, '#ffcf8a', 16);
      if (p2) shockwave(w2, en, en.x, en.y, { r0: S.r, r1: S.wave.r1, speed: S.wave.speed, width: S.wave.width, dmg: S.wave.dmg, color: '#ff7a3a', delay: 0.35 });
    } });
}
function gkCharge(w, e, t) {
  const C = e.def.attacks.charge;
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.0 });
  charge(w, e, t, { dmg: C.dmg, speed: C.speed * (e.phase === 2 ? 1.12 : 1), dist: 2600, time: C.time, width: C.width, recover: 1.1, kb: 300, color: '#ffb060' });
}
function gkBombs(w, e, t) {
  const B = e.def.attacks.bombs, p2 = e.phase === 2;
  const n = rng.int(B.count[0], B.count[1]) * (p2 ? 2 : 1);
  const ps = aliveTargets(w, t);
  e.faceTo(t);
  for (let i = 0; i < n; i++) {
    const p = ps[i % ps.length];
    let x = p.x, y = p.y;
    if (i >= ps.length) { const a = rng.range(0, TAU), r = rng.range(100, 280); x += Math.cos(a) * r; y += Math.sin(a) * r * 0.75; }
    const q = inBounds(w, x, y, 60);
    lobBomb(w, e, q.x, q.y, { r: B.r, time: B.time + i * 0.07, dmg: B.dmg, throwAt: 0.45, fromX: e.x + e.facing * 70, fromY: e.y, fromZ: e.drawH * 0.75 });
  }
  e.startAction({ windup: 0.45, pose: 2, active: 0.45, recover: 0.4,
    strike(w2, en) { sfx(w2, 'dash', en.x, { vol: 0.5, pitch: 0.5 }); } });
}
function gkHorn(w, e, t) {
  const H = e.def.attacks.horn;
  e.hornCd = 16;
  e.faceTo(t);
  let ringT = 0;
  e.startAction({ windup: 0.7, pose: 2, active: 1.0, recover: 0.4,
    strike(w2, en) {
      const n = rng.int(H.summon[0], H.summon[1]);
      for (let i = 0; i < n; i++) {
        const sp = w2.spawnPoint(300);
        w2.spawnEnemy(rng.pick(H.pool), sp.x + rng.range(-40, 40), sp.y + rng.range(-30, 30), { delay: 0.6 + i * 0.12 });
      }
      w2.fx.sticker(en.x, en.y - en.drawH - 40, 'RALLY!', '#ffd23f');
      w2.shake(6, 0.6);
      sfx(w2, 'boss_roar', en.x, { vol: 0.9, pitch: 1.45 });
    },
    during(w2, en, dt) {
      ringT -= dt;
      if (ringT <= 0) { ringT = 0.22; w2.fx.ring(en.x + en.facing * 50, en.y - en.drawH * 0.7, 20, 280, '#ffd27a', 0.5, 7); }
    } });
}

// =================================================================== Duke Rattlebones (castle)
function dkSweep(w, e, t, wu) {
  const S = e.def.attacks.sweep, a = e.angleTo(t);
  const tel = w.fx.telegraphCone(e.x, e.y, a, S.arc * DEG, S.r, wu, { follow: e });
  e.aimAngle = a; e.faceAngle(a);
  e.startAction({ windup: wu, tel, pose: 2, active: 0.25, recover: 0.6,
    strike(w2, en) {
      const aa = en.aimAngle;
      hitArc(w2, en, en.x, en.y, aa, S.arc * DEG, S.r, en.dmg(S.dmg), { team: 'enemy', knockback: 230, heavy: true, kind: 'dark' });
      w2.fx.slash(en.x, en.y - en.drawH * 0.28, aa, S.r * 0.92, S.arc * DEG + 0.35, '#c9a0ff', 0.26);
      w2.fx.slash(en.x, en.y - en.drawH * 0.28, aa, S.r * 0.7, S.arc * DEG, '#ffffff', 0.2, { flip: true, width: 0.2 });
      w2.particles.burst('shadow', en.x + Math.cos(aa) * S.r * 0.6, en.y + Math.sin(aa) * S.r * 0.4, 10, { r: 60 });
      w2.shake(9, 0.22);
      sfx(w2, 'slash', en.x, { vol: 0.9, pitch: 0.5 });
    } });
}
function dkSouls(w, e) {
  const S = e.def.attacks.souls, p2 = e.phase === 2;
  const n = rng.int(S.count[0], S.count[1]);
  let second = null;
  e.startAction({ windup: 0.75, pose: 2, light: '#a070ff', active: p2 ? 0.8 : 0.3, recover: 0.5,
    windupTick(w2, en, dt, k) { converge(w2, en, dt, k, 'magic', '#b07aff'); },
    strike(w2, en) {
      const off = rng.range(0, TAU);
      en.spinDir = -(en.spinDir || 1);
      const spin = p2 ? S.spin * en.spinDir : 0;
      soulRing(w2, en, { n, speed: S.speed, dmg: S.dmg, spin, offset: off, x: en.x, y: en.y + 4, color: '#a070ff' });
      if (p2) second = { t: 0.45, off: off + Math.PI / n, spin: -spin };
      w2.fx.ring(en.x, en.y, 30, 200, '#a070ff', 0.4, 8);
      sfx(w2, 'portal', en.x, { vol: 0.7, pitch: 0.7 });
    },
    during(w2, en, dt) {
      if (!second) return;
      second.t -= dt;
      if (second.t > 0) return;
      soulRing(w2, en, { n, speed: S.speed, dmg: S.dmg, spin: second.spin, offset: second.off, x: en.x, y: en.y + 4, color: '#ff70d0' });
      w2.fx.ring(en.x, en.y, 30, 200, '#ff70d0', 0.4, 8);
      sfx(w2, 'portal', en.x, { vol: 0.6, pitch: 0.9 });
      second = null;
    } });
}
function dkRaise(w, e) {
  const R = e.def.attacks.raise;
  e.raiseCd = 15;
  const spots = [];
  for (let i = 0; i < R.summon; i++) {
    const a = (i / R.summon) * TAU + rng.range(-0.4, 0.4), q = inBounds(w, e.x + Math.cos(a) * rng.range(190, 280), e.y + Math.sin(a) * rng.range(140, 200), 60);
    spots.push({ x: q.x, y: q.y });
    w.spawnEnemy(rng.pick(R.pool), q.x, q.y, { delay: 1.0 + i * 0.08 });
  }
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'RISE!', '#c9a0ff');
  e.startAction({ windup: 1.0, pose: 2, light: '#a050ff', active: 0.4, recover: 0.4,
    windupTick(w2, en, dt) { for (const s of spots) if (Math.random() < dt * 10) w2.particles.emit('magic', s.x + rng.range(-24, 24), s.y - 10, { n: 1, color: '#b07aff' }); },
    strike(w2, en) { for (const s of spots) w2.fx.ring(s.x, s.y, 10, 110, '#b07aff', 0.4, 6); sfx(w2, 'curse', en.x, { vol: 0.5, pitch: 1.1 }); } });
}
function dkStep(w, e, t) {
  const ST = e.def.attacks.step, a = e.angleTo(t);
  const q = inBounds(w, t.x + Math.cos(a) * ST.dist, t.y + Math.sin(a) * ST.dist * 0.8, 100);
  const dx = q.x, dy = q.y, wu = ST.fade + ST.mark;
  w.fx.portal(dx, dy, wu + 0.35, { size: 1.6, color: '#a050ff' });
  sfx(w, 'portal', e.x, { vol: 0.7, pitch: 0.7 });
  e.startAction({ windup: wu, pose: 2, active: 0.05, recover: 0,
    windupTick(w2, en, dt, k) {
      en.alpha = Math.max(0.04, 1 - k * 2.2);
      en.untargetable = en.alpha < 0.4;
      if (Math.random() < dt * 30) w2.particles.emit('shadow', en.x + rng.range(-40, 40), en.y - rng.range(20, en.drawH * 0.8), { n: 1 });
    },
    strike(w2, en) {
      w2.particles.burst('shadow', en.x, en.chestY(), 16, { r: 50 });
      en.x = dx; en.y = dy; w2.clampToArena(en);
      en.alpha = 1; en.untargetable = false;
      w2.particles.burst('shadow', en.x, en.chestY(), 18, { r: 50 });
      w2.particles.burst('magic', en.x, en.chestY(), 10, { color: '#c9a0ff' });
      if (en.target) en.faceTo(en.target);
    },
    end(w2, en) { const tg = en.target || t; if (tg && !tg.downed) dkSweep(w2, en, tg, 0.6); },
    cancel(w2, en) { en.alpha = 1; en.untargetable = false; } });
}

// =================================================================== The Eclipse Colossus (rift)
function csLaser(w, e, t) {
  const L = e.def.attacks.laser, p2 = e.phase === 2;
  const a0 = e.angleTo(t), dir = rng.chance(0.5) ? 1 : -1;
  const sweep = L.sweep * dir, start = a0 - sweep * 0.3;
  const beams = p2 ? [start, start + Math.PI] : [start];
  const tels = [];
  for (const b of beams) {
    const len = Math.min(L.len, rayToBounds(w, e.x, e.y, b, 0));
    tels.push(w.fx.telegraphLine(e.x, e.y, e.x + Math.cos(b) * len, e.y + Math.sin(b) * len, L.width + 24, L.time));
    tels.push(w.fx.telegraphCone(e.x, e.y, b + sweep / 2, Math.abs(sweep), Math.min(1000, len), L.time, { alpha: 0.32, light: false }));
  }
  e.faceTo(t);
  sfx(w, 'laser', e.x, { vol: 0.4, pitch: 0.5 });
  e.startAction({ windup: L.time, tels, pose: 2, light: '#ff3050', active: L.dur, recover: 0.7,
    windupTick(w2, en, dt, k) { converge(w2, en, dt, k, 'fire', '#ff5070', 40); },
    strike(w2, en) {
      for (const b of beams) laserSweep(w2, en, { angle: b, sweep, dur: L.dur, dmg: L.dmg, width: L.width, len: L.len, color: '#ff3050' });
      w2.shake(7, 0.4);
      sfx(w2, 'laser', en.x, { vol: 1, pitch: 0.55 });
    },
    during(w2, en, dt) { if (Math.random() < dt * 8) w2.shake(2.5, 0.1); } });
}
function csRockfall(w, e, t) {
  const R = e.def.attacks.rockfall, p2 = e.phase === 2;
  const n = rng.int(R.count[0], R.count[1]) + (p2 ? 2 : 0), time = p2 ? 0.8 : R.time;
  const ps = aliveTargets(w, t), b = w.arena.bounds;
  for (let i = 0; i < n; i++) {
    let x, y;
    if (i < ps.length) { x = ps[i].x; y = ps[i].y; }
    else if (i < ps.length * 3) { const p = ps[i % ps.length], a = rng.range(0, TAU), r = rng.range(130, 380); x = p.x + Math.cos(a) * r; y = p.y + Math.sin(a) * r * 0.75; }
    else { x = b.x + rng.range(0.1, 0.9) * b.w; y = b.y + rng.range(0.1, 0.9) * b.h; }
    const q = inBounds(w, x, y, 60);
    fallingRock(w, e, q.x, q.y, { r: R.r, time: time + i * 0.1, dmg: R.dmg, sprite: 'props/floating_rock', color: '#b08aff', h: 90 });
  }
  e.faceTo(t);
  e.startAction({ windup: 0.6, pose: 2, active: 0.4, recover: 0.5,
    strike(w2, en) { impactFx(w2, en.x + en.facing * 60, en.y, 140, '#9a7aff', 9); } });
}
function csShockwave(w, e) {
  const S = e.def.attacks.shockwave, p2 = e.phase === 2, R0 = 190;
  const tel = w.fx.telegraphCircle(e.x, e.y, R0, S.time, { follow: e });
  let wave2 = 0;
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 0.6 });
  e.startAction({ windup: S.time, tel, pose: 2, light: '#6aa8ff', active: p2 ? 0.7 : 0.3, recover: 0.6,
    windupTick(w2, en, dt, k) { converge(w2, en, dt, k, 'magic', '#8ab8ff', 30); },
    strike(w2, en) {
      hitCircle(w2, en, en.x, en.y, R0, en.dmg(S.dmg), { team: 'enemy', knockback: 260, heavy: true });
      impactFx(w2, en.x, en.y, R0, '#8ab8ff', 15);
      shockwave(w2, en, en.x, en.y, { r0: R0, r1: S.r1, speed: S.speed, width: S.width, dmg: S.dmg, color: '#7ab0ff', delay: 0.35 });
      if (p2) wave2 = 0.7;
    },
    during(w2, en, dt) {
      if (wave2 <= 0) return;
      wave2 -= dt;
      if (wave2 <= 0) { shockwave(w2, en, en.x, en.y, { r0: R0, r1: S.r1, speed: S.speed * 1.1, width: S.width, dmg: S.dmg, color: '#c080ff', delay: 0.3 }); w2.shake(8, 0.2); }
    } });
}
/** V9: the crystal minion id (Explore story bosses swap it: def.minions.void_crystal, e.g. Quillan's 'ink_pot'). */
const crystalId = (e) => (e.def.minions && e.def.minions.void_crystal) || 'void_crystal';
function csCrystals(w, e) {
  const C = e.def.attacks.crystals, cid = crystalId(e);
  e.crystalCd = 18;
  const lit = w.altars.filter((a) => a.lit);
  const n = Math.min(C.count, C.max - countType(w, cid));
  const spots = [];
  for (let i = 0; i < n; i++) {
    let x, y;
    if (lit.length) { const a = lit[i % lit.length], ang = rng.range(0, TAU), r = rng.range(140, 240); x = a.x + Math.cos(ang) * r; y = a.y + Math.sin(ang) * r * 0.75; }
    else { const sp = w.spawnPoint(260); x = sp.x; y = sp.y; }
    const q = inBounds(w, x, y, 80);
    spots.push({ x: q.x, y: q.y });
    w.spawnEnemy(cid, q.x, q.y, { delay: 0.9 });
  }
  e.startAction({ windup: 0.9, pose: 2, light: '#a070ff', active: 0.3, recover: 0.4,
    windupTick(w2, en, dt) { for (const s of spots) if (Math.random() < dt * 10) w2.particles.emit('magic', s.x + rng.range(-30, 30), s.y - 20, { n: 1, color: '#c8a0ff' }); },
    strike(w2, en) { w2.shake(6, 0.3); sfx(w2, 'ice', en.x, { vol: 0.7, pitch: 0.5 }); } });
}

// =================================================================== kits
export const KITS = {
  goblin_king: {
    aura: 'fire',
    attacks: [
      { id: 'slam', weight: (w, e, d) => (d < 320 ? 4 : d < 460 ? 1 : 0), start: gkSlam },
      { id: 'charge', weight: (w, e, d) => (d > 260 ? 3 : 0.8), start: gkCharge },
      { id: 'bombs', weight: () => 3, start: gkBombs },
      { id: 'horn', weight: (w, e) => (e.hornCd <= 0 && w.enemyCount() < e.def.attacks.horn.max - 3 ? 2.5 : 0), start: gkHorn },
    ],
    phase2(w, e) {
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'GRUBNAK SMASH!', '#ff8a3a');   // V9: phase2Sticker (Explore story bosses)
    },
  },
  // MARCH boss (Xu Zhu 6, the Yellow Turban chief): Grubnak's brawler kit without the bombs - smash, charge, rally the bandits
  yt_xuzhu: {
    aura: 'fire',
    attacks: [
      { id: 'slam', weight: (w, e, d) => (d < 320 ? 4 : d < 460 ? 1.2 : 0), start: gkSlam },
      { id: 'charge', weight: (w, e, d) => (d > 240 ? 3.5 : 1), start: gkCharge },
      { id: 'horn', weight: (w, e) => (e.hornCd <= 0 && w.enemyCount() < e.def.attacks.horn.max - 3 ? 2.5 : 0), start: gkHorn },
    ],
    phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker, '#ffcc33'); },
  },
  bone_duke: {
    aura: 'shadow',
    attacks: [
      { id: 'sweep', weight: (w, e, d) => (d < 340 ? 4 : 0.4), start: (w, e, t) => dkSweep(w, e, t, e.def.attacks.sweep.time) },
      { id: 'souls', weight: () => 3, start: dkSouls },
      { id: 'raise', weight: (w, e) => (e.raiseCd <= 0 && w.enemyCount() < e.def.attacks.raise.max - 3 ? 2.5 : 0), start: dkRaise },
      { id: 'step', weight: (w, e, d) => (d > 300 ? 3 : 1.2), start: dkStep },
    ],
    /** Phase 2: EXTINGUISH — every altar goes dark; heroes must re-light them by praying while he attacks. */
    phase2(w, e) {
      for (const a of w.altars) {
        if (a.extinguish) a.extinguish(); else { a.lit = false; a.light = 0; }
        w.fx.ring(a.x, a.y, 420, 30, '#8a3aff', 0.8, 14);
        w.particles.burst('shadow', a.x, a.y - 150, 22, { r: 40 });
      }
      w.fx.flashScreen('#12001e', 0.8, 0.55);
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'EXTINGUISH!', '#b07aff');
      const p = w.alivePlayers()[0];
      if (p && p.say) p.say('The lights went out!', 2.6);
      sfx(w, 'curse', e.x, { vol: 0.9, pitch: 0.6 });
    },
  },
  eclipse_colossus: {
    aura: 'magic',
    attacks: [
      { id: 'laser', weight: () => 3.5, start: csLaser },
      { id: 'rockfall', weight: () => 3, start: csRockfall },
      { id: 'shockwave', weight: (w, e, d) => (d < 380 ? 4 : 1), start: csShockwave },
      { id: 'crystals', weight: (w, e) => (e.crystalCd <= 0 && countType(w, crystalId(e)) < 2 ? 2.5 : 0), start: csCrystals },
    ],
    /** Phase 2: the eclipse deepens — forces the Eclipse phase (V2 day/night; V1: darker ambient), flag light -30%. */
    phase2(w, e) {
      const P = e.def.phase2, dn = w.daynight;
      if (dn && typeof dn.force === 'function') dn.force('eclipse', { announce: false });
      else e.mem.eclipse = { from: w.ambient, to: Math.max(w.ambient, P.ambient || 0.94), t: 0 };
      for (const a of w.altars) a.radiusMul = (a.radiusMul || 1) * (P.altarMul || 0.7);
      w.fx.flashScreen('#05020c', 1.0, 0.6);
      w.fx.sticker(e.x, e.y - e.drawH - 80, e.def.phase2Sticker || 'THE ECLIPSE DEEPENS', '#9a7aff');
      sfx(w, 'thunder', e.x, { vol: 0.9, pitch: 0.5 });
    },
    update(w, e, dt) {
      const ec = e.mem.eclipse;
      if (ec && ec.t < 1) { ec.t = Math.min(1, ec.t + dt / 2); w.ambient = lerp(ec.from, ec.to, ec.t); }
    },
    death(w, e) { e.mem.dawn = true; },
    /** The eclipse breaks: light floods back in. */
    deathTick(w, e, dt) {
      if (!e.mem.dawn) return;
      if (!w.daynight) w.ambient = approachNum(w.ambient, 0.42, dt * 0.35);
      for (const a of w.altars) a.radiusMul = approachNum(a.radiusMul || 1, 1, dt * 0.5);
    },
  },
};
