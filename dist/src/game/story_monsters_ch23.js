// STORY MODE monsters - Chapter 2 "The White Troop" + Chapter 3 "The Red Giants" (docs/design/story_ch2_ch3.md §2.1,
// §2.5, §5.1, §5.4; approved looks / behaviours: docs/story_ch2_ch3/designs.json `beh_en`).
// Same pattern as story_monsters.js (which merges these in): every def CLONES the chapter-1 monster of the same role, so
// the base numbers (HP / damage) are literally the chapter-1 ones and the stage multipliers (x5 / x20) are applied by the
// room (story_room.js world.mods.enemyStat). Registered at run time into ALL_ENEMIES only.
// Ordinary animals only: no magic glow. Frost = plain white snow puffs; rocks = grey stone + dust.
//   White troop (wm_*): club (hop-in 3-hit combo + frost slow), spear (long pass-through lunge + 2nd jab), net (vine net
//     = root 1.5 s), shield (front armor + stops hero projectiles in front of it), drum (monkeys in r350 attack +25 %
//     faster), ambush (hides in the canopy, shadow circle -> pounce stun), brute (elite: log sweep -> jump slam + frost
//     patch), wolf rider (circles, bites in passing; dismounts in ch23OnKill), wolf, thief (chase stage).
//   Red troop (rm_*): rope (drops in on a rope, whirls a stone flail), roller (boulder rolls down a lane, bounces once),
//     raider (dash-slash, bleed), hurler (heavy rock -> rubble pile that blocks projectiles), slab (70 % front armor,
//     shove, the slab breaks), drum (red apes in r350 take -25 % damage), berserker (elite: moving whirlwind, faster as
//     it bleeds), bull rider / bull (horn charge across the arena), thief / snatcher (story stages), rubble (prop target).
//   Bosses: Frostmane (kit 'frostmane_ape') and The Red Colossus (kit 'red_colossus'); arena gimmicks (ballista,
//     standing stones): story_arena_ch23.js. Shared lingering things (frost patches, rubble piles, bleeds, nets, drum
//     buffs, projectile blocking) live in one per-world field effect (ch23Field).
// Art: enemies/<id>_0..3 and bosses/<id>_0..3 (idle, walk, wind-up, attack); until installed the ch1 monster art of the
// same role stands in (registerStoryMonsters).
import { rng, clamp } from '../core/math.js';
import { assets } from '../core/assets.js';
import { drawSprite, drawShadow, rgba } from '../core/render.js';
import { AI, approach, kite, sfx, inBounds, rayToBounds, impactFx, meleeSwing, charge, TAU } from './enemy_ai.js';
import { dashAttack } from './enemy_ai_v2.js';
import { hitCircle, hitArc, hitLine, dealDamage, applyStatus } from './combat.js';
import { shockwave } from './bosses_fx.js';
import { bossRage } from './boss_rage.js';
import { spawnEffect } from './entity.js';

const DEG = Math.PI / 180;
const BLOOD = '#8a5a3a', BLOOD_W = '#9a7a68', BLOOD_R = '#7a3a2a';
const SNOW = ['#ffffff', '#eef3f8', '#dde6ee'];
const STONE = ['#8a8078', '#a89e94', '#6a625a'];
const W_ = (o) => Object.assign({ blood: BLOOD_W, death: 'mud' }, o);
const R_ = (o) => Object.assign({ blood: BLOOD_R, death: 'mud' }, o);

/** id -> {base (a chapter-1 story monster), kind, sprite?, over}. Base numbers come from the clone (never overridden). */
export const CH23_MONSTERS = {
  // ---------------------------------------------------------------- white troop (chapter 2)
  wm_club: { base: 'monkey_club', kind: 'enemies', over: W_({ name: 'Snow Club Monkey', ai: 'wm_club', speed: 178, height: 98, r: 21, windup: 0.4, range: 76, arc: 100, cooldown: 2.4, frost: { amt: 0.15, dur: 1 } }) },
  wm_spear: { base: 'monkey_spear', kind: 'enemies', over: W_({ name: 'Bone-Spear Monkey', ai: 'wm_spear', height: 100, r: 22, dashDist: 440, dashSpeed: 950, dashTime: 0.6, dashEvery: 4.6, jab: 0.4 }) },
  wm_net: { base: 'monkey_sling', kind: 'enemies', over: W_({ name: 'Vine-Net Thrower', ai: 'wm_net', height: 96, r: 20, keepDist: 400, aimTime: 0.45, cooldown: 3.4, netR: 70, netTime: 0.85, root: 1.5 }) },
  wm_shield: { base: 'monkey_shield', kind: 'enemies', over: W_({ name: 'Bark-Shield Guard', ai: 'wm_shield', height: 100, r: 24, guardR: 70 }) },
  wm_drum: { base: 'monkey_shield', kind: 'enemies', over: W_({ name: 'Log-Drum Elder', ai: 'wm_drum', hp: 50, dmg: 5, armor: 0, speed: 105, height: 98, r: 23, mass: 2, keepDist: 420, drumR: 350, atkBuff: 0.25 }) },
  wm_ambush: { base: 'monkey_coconut', kind: 'enemies', over: W_({ name: 'Canopy Ambusher', ai: 'wm_ambush', speed: 150, height: 98, r: 21, range: 74, arc: 100, windup: 0.42, cooldown: 1.3, pounceR: 90, pounceStun: 0.6, fightTime: 6 }) },
  wm_brute: { base: 'brute_ape', kind: 'enemies', over: W_({ name: 'Snow Brute', subtitle: 'Log-Swinger of the Falls', ai: 'wm_brute', height: 190, r: 46, sweepR: 230, sweepArc: 160, slamR: 170, frostR: 150 }) },
  wm_wolfrider: { base: 'boar_rider', kind: 'enemies', over: W_({ name: 'Grey-Wolf Rider', ai: 'wm_rider', speed: 185, height: 126, r: 34, chargeEvery: 3.0, chargeTime: 0.5, chargeDist: 560, chargeSpeed: 1050, orbit: 230 }) },
  wm_wolf: { base: 'wild_boar', kind: 'enemies', over: W_({ name: 'Grey Wolf', ai: 'wm_wolf', speed: 195, armor: 1, height: 92, r: 30, range: 70, arc: 100, windup: 0.4, cooldown: 1.3, chargeEvery: 2.6, chargeTime: 0.45, chargeDist: 400, chargeSpeed: 1000 }) },
  wm_thief: { base: 'monkey_bellthief', kind: 'enemies', sprite: 'enemies/wm_net', over: W_({ name: 'Pouch Thief', height: 90, r: 20 }) },
  frostmane_ape: { base: 'blackback_ape', kind: 'bosses', kit: 'frostmane_ape',
    over: W_({ name: 'Frostmane', subtitle: 'Elder of the White Troop', height: 380, r: 92, speed: 125, knockResist: 1, ccResist: 0.75, aura: '#e8eef4', keepDist: 190,
      phase2: { at: 0.6, speedMul: 1.1, gapMul: 0.8 }, gap: [1.4, 2.3] }),
    attacks: { roar: { r: 330, time: 1.0, dmg: 10, stun: 0.8, frost: { r: 330, amt: 0.25, life: 3 } },
      snowball: { r: 110, time: 1.35, dmg: 20, roll: 400, rollR: 46, rollSpeed: 520, rollDmg: 16 },
      slide: { time: 0.7, time2: 0.5, speed: 1050, dist: 900, dmg: 22, width: 160, dizzy: 2 },
      swipe: { arc: 150, r: 300, time: 0.7, dmg: 24 },
      smash: { r: 125, step: 95, time: 0.8, gap: 0.35, dmg: 18 },
      troop: { pool: ['wm_club', 'wm_club', 'wm_club', 'wm_net', 'wm_net', 'wm_drum'], every: 25, max: 12 },
      blizzard: { n: 10, r: 90, dmg: 14, time: 0.9, gap: 0.18 },
      leap: { climb: 3.0, n: 8, r: 95, dmg: 16, slam: 260, slamDmg: 30, pant: 3, vuln: 1.5, every: 16 } } },
  // ---------------------------------------------------------------- red troop (chapter 3): 1.3-1.5x bigger, same stats
  rm_rope: { base: 'monkey_club', kind: 'enemies', over: R_({ name: 'Cliff Rope-Swinger', ai: 'rm_rope', speed: 140, height: 134, r: 29, mass: 2, range: 90, cooldown: 1.4, dropR: 120, dropTime: 1.0, flailR: 200, flailTime: 0.9, flailEvery: 4.5 }) },
  rm_roller: { base: 'monkey_sling', kind: 'enemies', over: R_({ name: 'Boulder Roller', ai: 'rm_roller', speed: 120, height: 132, r: 28, mass: 2, keepDist: 420, aimTime: 0.9, cooldown: 3.8, rollR: 40, rollSpeed: 540, rollDist: 1300 }) },
  rm_raider: { base: 'monkey_spear', kind: 'enemies', over: R_({ name: 'Ruin Raider', ai: 'rm_raider', height: 138, r: 30, mass: 2, range: 110, arc: 90, dashDist: 340, dashEvery: 4.2, bleed: { k: 0.2, dur: 3 } }) },
  rm_hurler: { base: 'monkey_coconut', kind: 'enemies', over: R_({ name: 'Red Rock Hurler', ai: 'rm_hurler', height: 140, r: 30, mass: 2, lobR: 110, lobTime: 1.0, rubbleLife: 6 }) },
  rm_slab: { base: 'monkey_shield', kind: 'enemies', over: R_({ name: 'Stone-Slab Guard', ai: 'rm_slab', height: 140, r: 34, mass: 5, armor: 0.3, range: 96, slabK: 1.2, bashEvery: 6, bashDist: 200, guardR: 80 }) },
  rm_drum: { base: 'monkey_shield', kind: 'enemies', over: R_({ name: 'Red War-Drummer', ai: 'rm_drum', hp: 50, dmg: 5, armor: 0, speed: 100, height: 136, r: 30, mass: 3, keepDist: 420, drumR: 350, dmgCut: 0.25 }) },
  rm_berserk: { base: 'brute_ape', kind: 'enemies', over: R_({ name: 'Twin-Club Berserker', subtitle: 'Whirlwind of the Ruins', ai: 'rm_berserk', height: 200, r: 50, spinR: 150, spinTime: 2.0, spinEvery: 6 }) },
  rm_bullrider: { base: 'boar_rider', kind: 'enemies', over: R_({ name: 'Wild-Bull Rider', ai: 'rm_bull', height: 172, r: 46, mass: 6, chargeTime: 1.0, chargeSpeed: 1000, chargeEvery: 4.2 }) },
  rm_bull: { base: 'wild_boar', kind: 'enemies', over: R_({ name: 'Wild Bull', ai: 'rm_bull', height: 130, r: 42, mass: 5, chargeTime: 0.85, chargeSpeed: 1000, chargeEvery: 3.4 }) },
  rm_thief: { base: 'monkey_bellthief', kind: 'enemies', sprite: 'enemies/rm_raider', over: R_({ name: 'Young Red', height: 118, r: 26 }) },
  rm_snatcher: { base: 'monkey_snatcher', kind: 'enemies', sprite: 'enemies/rm_raider', over: R_({ name: 'Young Red Crate-Raider', height: 117, r: 25 }) },
  rm_rubble: { base: 'vine_cage', kind: 'minions', sprite: 'props/story_rubble', over: { name: 'Rock Pile', hp: 160, ai: 'cage', blood: '#8a8078', death: 'stone', height: 130, r: 50 } },
  red_colossus: { base: 'blackback_ape', kind: 'bosses', kit: 'red_colossus',
    over: R_({ name: 'The Red Colossus', subtitle: 'Lord of the Ruins', height: 460, r: 112, speed: 112, knockResist: 1, ccResist: 0.75, aura: '#c8603a', keepDist: 210,
      phase2: { at: 0.65, speedMul: 1.05, gapMul: 0.8 }, gap: [1.5, 2.4] }),
    attacks: { fist: { r: 220, r2: 340, time: 1.1, gap: 0.4, dmg: 26, dmg2: 18, wave: { r1: 620, speed: 440, width: 54, dmg: 13 } },
      hurl: { r: 130, time: 1.0, dmg: 22, rubble: 8 },
      charge: { time: 0.8, speed: 950, dist: 1800, dmg: 24, width: 180, dizzy: 3, vuln: 1.5 },
      roar: { r: 400, time: 1.2, dmg: 10, stun: 1.0 },
      giants: { pool: ['rm_drum', 'rm_rope', 'rm_rope', 'rm_roller', 'rm_roller'], every: 25, max: 12 },
      fissure: { n: 3, len: 200, width: 110, time: 0.8, gap: 0.35, dmg: 20 },
      juggle: { n: 3, r: 110, time: 1.0, gap: 0.3, dmg: 18 },
      sweep: { arc: 270, r: 360, time: 1.0, dmg: 28 },
      camp: { time: 1.2, speed: 720, width: 200, dmg: 30, down: 3, pant: 4, vuln: 1.5, every: 18 } } },
};
export const CH23_MONSTER_IDS = Object.keys(CH23_MONSTERS);
/** Chapter-1 role of each new monster (tests: base numbers must match). */
export const CH23_ROLE = Object.fromEntries(CH23_MONSTER_IDS.map((id) => [id, CH23_MONSTERS[id].base]));

// ==================================================================== small helpers
const alive = (e) => e && !e.dead && !e._killed;
const standing = (p) => p && !p.dead && !p.downed && !p.out;
const hpK = (e) => e.hp / Math.max(1, e.maxHp);
const isWhite = (e) => e.type && (e.type.startsWith('wm_') || e.type === 'frostmane_ape');
const isRed = (e) => e.type && (e.type.startsWith('rm_') || e.type === 'red_colossus');
const pt = (w, x, y, m = 50) => { const q = inBounds(w, x, y, m); return { x: q.x, y: q.y }; };
function heroes(w) { return w.alivePlayers ? w.alivePlayers() : []; }
function farthestN(w, e, n) {
  const ps = heroes(w).slice().sort((a, b) => Math.hypot(b.x - e.x, b.y - e.y) - Math.hypot(a.x - e.x, a.y - e.y));
  return ps.slice(0, n);
}
function farthest(w, e, t) { return farthestN(w, e, 1)[0] || t; }
function snowPuff(w, x, y, n = 6, r = 30) { w.particles.burst('smoke', x, y - 10, n, { colors: SNOW, r }); }
function stoneDust(w, x, y, n = 8, r = 40) { w.particles.burst('debris', x, y - 8, n, { colors: STONE, r: r * 0.5 }); w.particles.burst('dust', x, y, n, { r }); }
/** Drop a monster in from the trees / cliffs (no purple portal): a short emerge with dust. */
function dropIn(w, id, x, y, delay = 0) {
  const q = pt(w, x, y, 40);
  const e = w.spawnEnemy(id, q.x, q.y, delay > 0 ? { delay, portal: true } : { portal: false });
  if (!e) return null;
  e.noSpawnFx = true; e.spawnTint = '#f4efe6';
  w.particles.burst('dust', q.x, q.y, 8, { r: 30 });
  return e;
}

// ==================================================================== the per-world field (patches, rubble, bleeds...)
/** The shared field of a world (created on first use). */
export function ch23Field(w) {
  const f = w._ch23f;
  if (f && !f.dead && f.world === w) return f.data;
  const F = { patches: [], rubble: [], bleeds: [], nets: [], walls: [], blocks: 0, drumOn: 0 };
  w._ch23f = spawnEffect(w, { x: 0, y: 0, life: 1e9, data: F,
    update(e, w2, dt) { fieldUpdate(w2, F, dt); },
    ground(e, ctx, w2) { fieldGround(ctx, w2, F); },
    top(e, ctx, w2) { fieldTop(ctx, w2, F); } });
  return F;
}
/** Lingering snow patch: heroes inside are slowed (amt) while standing in it. */
export function frostPatch(w, x, y, r, amt, life) {
  const F = ch23Field(w);
  const p = { x, y, r, amt, life, t: 0, seed: Math.random() * 100 };
  F.patches.push(p);
  snowPuff(w, x, y, Math.round(6 + r / 25), r * 0.6);
  return p;
}
/** Rubble pile (blocks projectiles of both teams + boulders, small obstacle) for `life` s. */
export function addRubble(w, x, y, r = 55, life = 6) {
  const F = ch23Field(w);
  const ob = { x, y, r: r * 0.75, ch23: 'rubble' };
  w.arena.obstacles.push(ob);
  const p = { x, y, r, life, t: 0, ob, seed: Math.random() * 100 };
  F.rubble.push(p);
  stoneDust(w, x, y, 10, r);
  return p;
}
function dropObstacle(w, ob) { const L = w.arena.obstacles, i = L.indexOf(ob); if (i >= 0) L.splice(i, 1); }
/** Bleed (damage over time, visible red drip): dps for dur s, refreshed by new hits. */
export function applyBleed(w, target, dps, dur, source) {
  if (!target || target.dead || target.downed || !(dps > 0)) return;
  if (target.vanishT > 0) return;
  const F = ch23Field(w);
  let b = F.bleeds.find((x) => x.p === target);
  if (!b) { b = { p: target, t: 0, dps: 0, acc: 0, tick: 0, src: source }; F.bleeds.push(b); }
  b.t = Math.max(b.t, dur); b.dps = Math.max(b.dps, dps); b.src = source;
  w.particles.burst('blood_goo', target.x, target.y - (target.height || 100) * 0.5, 4, { color: '#b0202a' });
}
function fieldUpdate(w, F, dt) {
  // snow patches
  for (let i = F.patches.length - 1; i >= 0; i--) {
    const p = F.patches[i];
    p.t += dt;
    if (p.t >= p.life || w.over) { F.patches.splice(i, 1); continue; }
    for (const h of heroesAndAllies(w)) if (Math.hypot(h.x - p.x, (h.y - p.y) * 1.2) < p.r + h.r * 0.5) applyStatus(h, { slow: { amt: p.amt, dur: 0.25 } });
    if (Math.random() < dt * p.r * 0.02) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * p.r; snowPuff(w, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.6, 1, 6); }
  }
  // rubble
  for (let i = F.rubble.length - 1; i >= 0; i--) {
    const p = F.rubble[i];
    p.t += dt;
    if (p.t >= p.life) { F.rubble.splice(i, 1); dropObstacle(w, p.ob); stoneDust(w, p.x, p.y, 6, p.r); }
  }
  // bleeds
  for (let i = F.bleeds.length - 1; i >= 0; i--) {
    const b = F.bleeds[i], p = b.p;
    b.t -= dt;
    if (b.t <= 0 || p.dead || p.downed || w.over) { F.bleeds.splice(i, 1); continue; }
    b.acc += b.dps * dt; b.tick += dt;
    if (b.tick >= 0.5) {
      b.tick -= 0.5;
      const d = Math.floor(b.acc);
      if (d > 0) { b.acc -= d; dealDamage(w, p, d, { source: b.src && !b.src._killed ? b.src : null, kind: 'phys', crit: false, proc: true, isDot: true, color: '#ff5a5a', noFx: true, silent: true, flash: 0.05 }); }
    }
  }
  // nets (visual only: the root itself is p.status.root)
  for (let i = F.nets.length - 1; i >= 0; i--) { const n = F.nets[i]; if (!(n.p.status && n.p.status.root > 0) || n.p.dead) F.nets.splice(i, 1); }
  // drums: white = +25 % attack speed for white monkeys, red = -25 % damage taken for red apes (incl. the bosses)
  const wd = [], rd = [];
  for (const e of w.enemies) {
    if (!alive(e) || e.state === 'spawn') continue;
    if (e.def.ai === 'wm_drum') wd.push(e); else if (e.def.ai === 'rm_drum') rd.push(e);
  }
  F.drumOn = 0;
  for (const e of w.enemies) {
    if (e.dead) continue;
    const ok = alive(e) && e.state !== 'spawn';
    const near = (L) => L.some((d) => d !== e && Math.hypot(d.x - e.x, d.y - e.y) <= (d.def.drumR || 350));
    const wOn = ok && isWhite(e) && e.def.ai !== 'wm_drum' && near(wd);
    if (wOn && !e._wmDrum) { e._wmDrum = 1 + (wd[0].def.atkBuff || 0.25); e.atkSpeed *= e._wmDrum; }
    else if (!wOn && e._wmDrum) { e.atkSpeed /= e._wmDrum; e._wmDrum = 0; }
    const rOn = ok && isRed(e) && e.def.ai !== 'rm_drum' && near(rd);
    const cut = rOn ? 1 - (rd[0].def.dmgCut || 0.25) : 1;
    if (rOn && !e._rmDrum) { e._rmDrum = cut; e.takenMul = cut; }
    else if (!rOn && e._rmDrum) { if (e.takenMul === e._rmDrum) e.takenMul = null; e._rmDrum = 0; }
    if (wOn || rOn) F.drumOn++;
  }
  // projectile blocking: bark / stone shields stop hero shots in front of them; walls + rubble stop monster shots
  const shields = [];
  for (const e of w.enemies) {
    if (!alive(e) || e.state === 'spawn' || e.stunned) continue;
    if (e.def.ai === 'wm_shield' || (e.def.ai === 'rm_slab' && !e.mem.broken)) shields.push(e);
  }
  if (!shields.length && !F.rubble.length && !F.walls.length) return;
  for (const pr of w.projectiles) {
    if (pr.dead || pr.gravityArc || pr.delay > 0) continue;
    let hit = null;
    if (pr.team === 'player') {
      for (const g of shields) {
        if ((pr.vx || 0) * g.facing > 0) continue;                            // flying away from its front: not blocked
        const fx = g.x + g.facing * (g.r + 22), R = g.def.guardR || 70;
        if (Math.hypot(pr.x - fx, (pr.y - (g.y - 6)) * 0.9) < R && (pr.x - g.x) * g.facing > -4) { hit = g; break; }
      }
    }
    if (!hit) for (const p of F.rubble) if (Math.hypot(pr.x - p.x, pr.y - p.y) < p.r) { hit = p; break; }
    if (!hit && pr.team === 'enemy') for (const s of F.walls) if (s.alive() && Math.hypot(pr.x - s.x, pr.y - s.y) < s.r + 6) { hit = s; break; }
    if (!hit) continue;
    pr.expire(w);
    F.blocks++;
    if (hit.chip) hit.chip(w, 6);
    if (w.time - (F.lastBlockFx || -9) > 0.25) {
      F.lastBlockFx = w.time;
      w.particles.burst('debris', pr.x, pr.y - 30, 5, { colors: hit.def ? ['#c8a878', '#8a6a48'] : STONE, r: 10 });
      w.fx.number(pr.x, pr.y - 80, 0, { text: 'BLOCK', color: '#e8dcc8' });
      sfx(w, 'shield', pr.x, { vol: 0.3, pitch: 0.7 });
    }
  }
}
function heroesAndAllies(w) {
  const out = [];
  for (const p of w.players) if (standing(p)) out.push(p);
  for (const p of w.allies || []) if (!p.dead && !p.downed) out.push(p);
  return out;
}
function blob(ctx, x, y, r, seed, sq = 0.6) {
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * TAU, k = 1 + 0.09 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 5 + seed * 2);
    const px = x + Math.cos(a) * r * k, py = y + Math.sin(a) * r * k * sq;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}
function fieldGround(ctx, w, F) {
  for (const p of F.patches) {
    const f = Math.min(1, p.t / 0.2) * clamp((p.life - p.t) / 0.5, 0, 1);
    ctx.save(); ctx.globalAlpha *= f;
    ctx.fillStyle = 'rgba(232,240,246,0.55)'; blob(ctx, p.x, p.y, p.r, p.seed); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; blob(ctx, p.x - p.r * 0.1, p.y - p.r * 0.04, p.r * 0.62, p.seed + 1); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(150,170,190,0.55)'; blob(ctx, p.x, p.y, p.r, p.seed); ctx.stroke();
    ctx.restore();
  }
  for (const p of F.rubble) drawRubble(ctx, w, p.x, p.y, p.r, p.seed, Math.min(1, p.t / 0.15) * clamp((p.life - p.t) / 0.4, 0, 1));
}
/** A low pile of broken stone (art props/story_rubble when present). */
export function drawRubble(ctx, w, x, y, r, seed = 1, alpha = 1) {
  if (alpha <= 0) return;
  drawShadow(ctx, x, y, r * 1.05, r * 0.35, 0.4 * alpha);
  if (assets.has('props/story_rubble')) { drawSprite(ctx, 'props/story_rubble', x, y + 4, { h: r * 1.25, alpha, zoom: w && w.camera ? w.camera.zoom : 1 }); return; }
  ctx.save(); ctx.globalAlpha *= alpha; ctx.lineWidth = 3; ctx.strokeStyle = '#2a2420';
  for (let i = 0; i < 6; i++) {
    const a = seed + i * 2.1, d = (i === 0 ? 0 : 0.45 + ((i * 37) % 10) / 22) * r * 0.75;
    const cx = x + Math.cos(a) * d, cy = y - 8 + Math.sin(a) * d * 0.4 - (i === 0 ? r * 0.25 : 0), s = (i === 0 ? 0.55 : 0.3) * r;
    ctx.fillStyle = i % 2 ? '#9a9088' : '#b0a69a';
    ctx.beginPath(); ctx.moveTo(cx - s, cy + s * 0.4); ctx.lineTo(cx - s * 0.6, cy - s * 0.5); ctx.lineTo(cx + s * 0.4, cy - s * 0.6); ctx.lineTo(cx + s, cy + s * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
function fieldTop(ctx, w, F) {
  const T = w.time;
  // drum buff icons (a little drum bobbing over buffed monkeys)
  if (F.drumOn) for (const e of w.enemies) {
    if (!alive(e) || !(e._wmDrum || e._rmDrum)) continue;
    const x = e.x + 22, y = e.y - e.drawH - 18 + Math.sin(T * 9 + e.id) * 3, red = !!e._rmDrum;
    ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = '#2a1a10';
    ctx.fillStyle = red ? '#b8482a' : '#c89a5a'; ctx.fillRect(x - 9, y - 7, 18, 14); ctx.strokeRect(x - 9, y - 7, 18, 14);
    ctx.fillStyle = '#f2e6cc'; ctx.beginPath(); ctx.ellipse(x, y - 7, 9, 3.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = red ? '#ffb0a0' : '#fff2c0'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(red ? '-25%' : '+25%', x + 12, y + 5);
    ctx.restore();
  }
  // bleed drips
  for (const b of F.bleeds) {
    const p = b.p, top = p.y - (p.height || 100) * 0.55;
    ctx.save(); ctx.fillStyle = '#c0202a'; ctx.strokeStyle = '#4a0a0a'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const k = (T * 1.6 + i / 3 + (p.id || 0) * 0.13) % 1, dx = (i - 1) * 12;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.ellipse(p.x + dx, top + k * 40, 3.5, 5, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  // vine nets on rooted heroes
  for (const n of F.nets) {
    const p = n.p, h = (p.height || 100), cx = p.x, cy = p.y - h * 0.45, rx = 34, ry = h * 0.5;
    ctx.save(); ctx.lineCap = 'round';
    for (const [wd, col] of [[6, '#2a3a14'], [3, '#7aa04a']]) {
      ctx.lineWidth = wd; ctx.strokeStyle = col;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(cx - rx + (i + 2) * rx * 0.2, cy - ry); ctx.quadraticCurveTo(cx + i * 8, cy, cx + rx - (2 - i) * rx * 0.2, cy + ry); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - rx, cy + i * ry * 0.38); ctx.quadraticCurveTo(cx, cy + i * ry * 0.38 + 8, cx + rx, cy + i * ry * 0.38); ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// ==================================================================== thrown rocks / snowballs / nets
/** Draw a thrown thing (style 'snow' | 'rock' | 'brick' | 'net'), s = scale, rot = rotation. */
export function drawThrown(ctx, style, x, y, s, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.lineWidth = 3; ctx.strokeStyle = style === 'snow' ? '#5a6a7a' : '#2a2018';
  const R = 15 * s;
  if (style === 'snow') {
    ctx.fillStyle = '#f6f9fc'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d6e0ea'; ctx.beginPath(); ctx.arc(R * 0.25, R * 0.3, R * 0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-R * 0.35, -R * 0.35, R * 0.28, 0, TAU); ctx.fill();
  } else if (style === 'net') {
    ctx.fillStyle = '#6a8a3a'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#2a3a14'; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-R, i * R * 0.5); ctx.lineTo(R, i * R * 0.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i * R * 0.5, -R); ctx.lineTo(i * R * 0.5, R); ctx.stroke(); }
  } else {
    ctx.fillStyle = style === 'brick' ? '#b0786a' : '#9a9088';
    ctx.beginPath(); ctx.moveTo(-R, R * 0.2); ctx.lineTo(-R * 0.6, -R * 0.8); ctx.lineTo(R * 0.5, -R * 0.9); ctx.lineTo(R, -R * 0.1); ctx.lineTo(R * 0.6, R * 0.8); ctx.lineTo(-R * 0.5, R * 0.85); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-R * 0.25, -R * 0.35, R * 0.35, R * 0.2, -0.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,20,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-R * 0.2, -R * 0.2); ctx.lineTo(R * 0.3, R * 0.3); ctx.stroke();
  }
  ctx.restore();
}
/**
 * Throw something onto a red ground circle (lands when it fills). o {r, time, dmg, style, size, kb, stun, root, slow,
 * sky (falls from above), throwAt, fromZ, onLand(w, x, y, hit)}. Returns the telegraph.
 */
export function throwRock(w, e, tx, ty, o) {
  const tel = e.trackTel(w.fx.telegraphCircle(tx, ty, o.r, o.time, { onDone: (w2) => {
    if (e._killed) return;
    const ho = { team: 'enemy', knockback: o.kb != null ? o.kb : 120, kind: 'phys' };
    if (o.stun) ho.stun = o.stun;
    if (o.root) ho.root = o.root;
    if (o.slow) ho.slow = o.slow;
    const hit = o.dmg > 0 ? hitCircle(w2, e, tx, ty, o.r, e.dmg(o.dmg), ho) : [];
    if (o.style === 'snow') { snowPuff(w2, tx, ty, 10, o.r * 0.6); w2.fx.ring(tx, ty, 16, o.r, '#f4f8fc', 0.3, 8); w2.shake(3, 0.12); sfx(w2, 'hit', tx, { vol: 0.4, pitch: 0.7 }); }
    else if (o.style === 'net') { w2.particles.burst('debris', tx, ty - 10, 8, { colors: ['#7aa04a', '#4a6a2a'], r: o.r * 0.5 }); sfx(w2, 'hit', tx, { vol: 0.35, pitch: 1.3 }); }
    else { impactFx(w2, tx, ty, o.r, '#c8b8a0', o.size > 1.6 ? 9 : 5); stoneDust(w2, tx, ty, 8, o.r); }
    if (o.onLand) o.onLand(w2, tx, ty, hit);
  } }));
  const sky = !!o.sky, s = o.size || 1;
  const fx0 = e.x + e.facing * e.r * 0.6, fy0 = e.y, fz0 = o.fromZ != null ? o.fromZ : e.drawH * 0.75;
  const t0 = sky ? Math.max(0, o.time - (o.fall || 0.55)) : clamp(o.throwAt || 0, 0, Math.max(0, o.time - 0.3));
  const peak = Math.min(420, 160 + Math.hypot(tx - fx0, ty - fy0) * 0.35);
  const st = { on: false, x: tx, y: ty, h: 0 };
  spawnEffect(w, { x: tx, y: ty, life: o.time,
    update(ef) {
      if (tel.cancelled) { ef.dead = true; return; }
      const k = (ef.t - t0) / Math.max(0.05, o.time - t0);
      st.on = k >= 0;
      if (!st.on) return;
      if (sky) { st.x = tx; st.y = ty; st.h = 900 * (1 - k * k); }
      else { st.x = fx0 + (tx - fx0) * k; st.y = fy0 + (ty - fy0) * k; st.h = Math.sin(k * Math.PI) * peak + (1 - k) * fz0; }
    },
    ground(ef, ctx) { if (st.on) { const q = clamp(1 - st.h / 800, 0.25, 1); drawShadow(ctx, st.x, st.y, 22 * s * q, 8 * s * q, 0.45 * q); } },
    top(ef, ctx) { if (st.on) drawThrown(ctx, o.style || 'rock', st.x, st.y - st.h, s, ef.t * 8); },
  });
  return tel;
}

// ==================================================================== rolling boulders
/**
 * A boulder that rolls in a straight line (o {a, dist, speed, r, dmg, bounces, style 'rock'|'snow', kb}); it hits each
 * hero once, bounces off the arena walls `bounces` times, and crumbles on obstacles / standing stones / rubble.
 */
export function rollBoulder(w, e, x, y, o) {
  const F = ch23Field(w), b = w.arena.bounds;
  const st = { x, y, vx: Math.cos(o.a), vy: Math.sin(o.a), left: o.dist, bounces: o.bounces || 0, rot: 0, hit: new Set(), done: false };
  const sp = o.speed || 520, r = o.r || 40;
  const ef = spawnEffect(w, { x, y, life: o.dist / sp + 3, data: st,
    update(E, w2, dt) {
      if (st.done) { E.dead = true; return; }
      if (e._killed && !o.keep) { crumble(); return; }
      const step = Math.min(sp * dt, st.left);
      st.x += st.vx * step; st.y += st.vy * step; st.left -= step; st.rot += step / r;
      E.x = st.x; E.y = st.y;
      // walls
      let bounced = false;
      if (st.x < b.x + r) { st.x = b.x + r; st.vx = Math.abs(st.vx); bounced = true; }
      else if (st.x > b.x + b.w - r) { st.x = b.x + b.w - r; st.vx = -Math.abs(st.vx); bounced = true; }
      if (st.y < b.y + r * 0.5) { st.y = b.y + r * 0.5; st.vy = Math.abs(st.vy); bounced = true; }
      else if (st.y > b.y + b.h - r * 0.5) { st.y = b.y + b.h - r * 0.5; st.vy = -Math.abs(st.vy); bounced = true; }
      if (bounced) {
        if (st.bounces <= 0) { crumble(); return; }
        st.bounces--; st.bouncedN = (st.bouncedN || 0) + 1; st.hit.clear();
        w2.shake(4, 0.15); stoneDust(w2, st.x, st.y, 6, r); sfx(w2, 'hit_heavy', st.x, { vol: 0.4, pitch: 0.8 });
      }
      // stones / rubble / obstacles
      for (const s of F.walls) if (s.alive() && Math.hypot(st.x - s.x, st.y - s.y) < s.r + r * 0.6) { if (s.chip) s.chip(w2, 34); F.blocks++; crumble(); return; }
      for (const p of F.rubble) if (Math.hypot(st.x - p.x, st.y - p.y) < p.r * 0.7 + r * 0.6) { F.blocks++; crumble(); return; }
      for (const ob of w2.arena.obstacles) if (!ob.ch23 && !ob.stone && Math.hypot(st.x - ob.x, st.y - ob.y) < ob.r + r * 0.5) { crumble(); return; }
      if (!e._killed || o.keep) hitCircle(w2, e, st.x, st.y, r, e.dmg(o.dmg), { team: 'enemy', exclude: st.hit, knockback: o.kb || 180, heavy: true, kx: st.vx, ky: st.vy });
      if (Math.random() < dt * 20) { if (o.style === 'snow') snowPuff(w2, st.x - st.vx * r, st.y, 1, 8); else w2.particles.emit('dust', st.x - st.vx * r, st.y, { n: 1 }); }
      if (st.left <= 0) crumble();
    },
    ground(E, ctx, w2) {
      if (st.done) return;
      const L = Math.min(260, st.left);
      ctx.save(); ctx.globalAlpha *= 0.35 + 0.15 * Math.sin(w2.time * 14);
      ctx.strokeStyle = '#ff2e3c'; ctx.lineWidth = r * 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(st.x + st.vx * L, st.y + st.vy * L); ctx.stroke();
      ctx.restore();
      drawShadow(ctx, st.x, st.y, r * 1.05, r * 0.38, 0.45);
    },
    render(E, ctx) {
      if (st.done) return;
      const y = st.y - r * 0.95;
      ctx.save(); ctx.translate(st.x, y); ctx.rotate(st.rot * (st.vx >= 0 ? 1 : -1));
      ctx.lineWidth = 4; ctx.strokeStyle = o.style === 'snow' ? '#5a6a7a' : '#2a2018';
      ctx.fillStyle = o.style === 'snow' ? '#f4f8fc' : '#8e857c';
      ctx.beginPath();
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, k = o.style === 'snow' ? 1 : 0.9 + 0.1 * Math.sin(i * 2.7); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * k, Math.sin(a) * r * k); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = o.style === 'snow' ? '#d8e2ec' : '#6e665e';
      ctx.beginPath(); ctx.arc(r * 0.3, r * 0.25, r * 0.4, 0, TAU); ctx.fill();
      ctx.strokeStyle = o.style === 'snow' ? 'rgba(90,106,122,0.6)' : 'rgba(30,20,14,0.6)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.2); ctx.lineTo(r * 0.1, r * 0.1); ctx.lineTo(r * 0.2, r * 0.6); ctx.stroke();
      ctx.restore();
    },
  });
  ef.boulder = st;
  function crumble() {
    if (st.done) return;
    st.done = true;
    if (o.style === 'snow') { snowPuff(w, st.x, st.y, 12, r); w.fx.ring(st.x, st.y, 10, r * 1.6, '#f4f8fc', 0.3, 8); }
    else stoneDust(w, st.x, st.y, 12, r * 1.2);
    sfx(w, 'hit_heavy', st.x, { vol: 0.5, pitch: 0.7 });
  }
  return ef;
}
/** The two straight segments of a lane from (x, y) along a for `dist` px with `bounces` wall bounces (telegraphs). */
function laneSegments(w, x, y, a, dist, bounces, r) {
  const b = w.arena.bounds, segs = [];
  let px = x, py = y, vx = Math.cos(a), vy = Math.sin(a), left = dist;
  for (let i = 0; i <= bounces && left > 1; i++) {
    let t = left;
    if (vx > 1e-6) t = Math.min(t, (b.x + b.w - r - px) / vx); else if (vx < -1e-6) t = Math.min(t, (b.x + r - px) / vx);
    if (vy > 1e-6) t = Math.min(t, (b.y + b.h - r * 0.5 - py) / vy); else if (vy < -1e-6) t = Math.min(t, (b.y + r * 0.5 - py) / vy);
    t = Math.max(0, t);
    const qx = px + vx * t, qy = py + vy * t;
    segs.push([px, py, qx, qy]);
    left -= t;
    if (Math.abs(qx - (b.x + r)) < 1 || Math.abs(qx - (b.x + b.w - r)) < 1) vx = -vx;
    if (Math.abs(qy - (b.y + r * 0.5)) < 1 || Math.abs(qy - (b.y + b.h - r * 0.5)) < 1) vy = -vy;
    px = qx; py = qy;
  }
  return segs;
}

// ==================================================================== monster AIs
function hopBack(w, e, t, dist = 170) {
  const a = Math.atan2(e.y - t.y, e.x - t.x), len = Math.min(dist, rayToBounds(w, e.x, e.y, a, e.r + 8));
  let trav = 0;
  e.startAction({ windup: 0.08, pose: 0, active: 0.32, recover: 0.15,
    during(w2, en, dt) {
      const step = Math.min(len / 0.3 * dt, len - trav);
      trav += step; en.x += Math.cos(a) * step; en.y += Math.sin(a) * step;
      en.z = Math.sin(clamp(trav / Math.max(1, len), 0, 1) * Math.PI) * 34;
      return trav >= len - 0.5;
    },
    end(w2, en) { en.z = 0; w2.particles.burst('dust', en.x, en.y, 4, { r: 14 }); },
    cancel(w2, en) { en.z = 0; } });
}
function clubCombo(w, e, t, i) {
  const def = e.def, last = i === 2;
  meleeSwing(w, e, t, { windup: i === 0 ? def.windup || 0.4 : 0.24, kb: last ? 120 : 40, step: 18, flip: i % 2 === 1, color: '#f0f4f8', sfx: last ? 'hit_heavy' : 'slash',
    pitch: 1.0 + i * 0.1, vol: 0.35, recover: last ? 0.2 : 0.04, cooldown: def.cooldown || 2.4,
    onHit(w2, en, hit) { for (const p of hit) { applyStatus(p, { slow: def.frost || { amt: 0.15, dur: 1 } }); snowPuff(w2, p.x, p.y - 40, 3, 14); } },
    end: (w2, en) => {
      const tg = en.target;
      if (!last && tg && !tg.downed && en.distTo(tg) < (def.range || 76) * 2) clubCombo(w2, en, tg, i + 1);
      else if (tg) { hopBack(w2, en, tg); en.cd = def.cooldown || 2.4; }
    } });
}
function spearJab(w, e, a) {
  const def = e.def, len = 150;
  const tel = w.fx.telegraphLine(e.x, e.y, e.x + Math.cos(a) * len, e.y + Math.sin(a) * len, 56, def.jab || 0.4);
  e.aimAngle = a; e.faceAngle(a);
  e.startAction({ windup: def.jab || 0.4, tel, pose: 2, active: 0.12, recover: 0.5,
    strike(w2, en) {
      hitLine(w2, en, en.x, en.y, en.x + Math.cos(a) * len, en.y + Math.sin(a) * len, 56, en.dmg(def.dmg), { team: 'enemy', knockback: 90 });
      w2.fx.slash(en.x + Math.cos(a) * 50, en.y - en.drawH * 0.4, a, 120, 0.5, '#efe8d8', 0.15);
      sfx(w2, 'slash', en.x, { vol: 0.35, pitch: 1.2 });
    } });
}
function netThrow(w, e, t) {
  const def = e.def, wu = Math.max(0.35, def.aimTime || 0.45);
  e.cd = (def.cooldown || 3.4) + wu;
  e.faceTo(t);
  e.startAction({ windup: wu, pose: 2, active: 0.15, recover: 0.45,
    strike(w2, en) {
      const tg = en.target && !en.target.dead ? en.target : t;
      const q = pt(w2, tg.x, tg.y);
      throwRock(w2, en, q.x, q.y, { style: 'net', r: def.netR || 70, time: def.netTime || 0.85, dmg: def.dmg, kb: 0, root: def.root || 1.5, size: 1.1,
        onLand(w3, x, y, hit) { const F = ch23Field(w3); for (const p of hit) if (p.status && p.status.root > 0 && !F.nets.some((n) => n.p === p)) { F.nets.push({ p }); w3.fx.number(p.x, p.y - (p.height || 100) - 20, 0, { text: 'NETTED!', color: '#a8d070' }); } } });
      sfx(w2, 'dash', en.x, { vol: 0.3, pitch: 1.5 });
    } });
}
function drumThink(w, e, dt, t, sm) {
  const def = e.def, m = e.mem;
  // keep away from the heroes, near the troop
  let cx = 0, cy = 0, n = 0;
  const red = def.ai === 'rm_drum';
  for (const o of w.enemies) if (alive(o) && o !== e && (red ? isRed(o) : isWhite(o)) && o.def.ai !== def.ai) { cx += o.x; cy += o.y; n++; }
  const d = e.distTo(t);
  if (d < (def.keepDist || 420) - 60 || !n) kite(w, e, t, dt, sm * 0.9, def.keepDist || 420);
  else {
    cx /= n; cy /= n;
    const a = Math.atan2(cy - t.y, cx - t.x), q = pt(w, cx + Math.cos(a) * 120, cy + Math.sin(a) * 90);
    e.steerTo(w, q.x, q.y, e.speed * sm * 0.8, dt, 40);
    e.faceTo(t);
  }
  drumBeat(w, e, dt);
}
function drumBeat(w, e, dt) {
  const m = e.mem;
  m.beat = (m.beat || 0) + dt * 1.7;
  if (m.beat >= 1) {
    m.beat -= 1; m.beats = (m.beats || 0) + 1;
    if (m.beats % 2 === 0) sfx(w, 'hit', e.x, { vol: 0.22, pitch: e.def.ai === 'rm_drum' ? 0.35 : 0.5 });
    if (m.beats % 2 === 0) w.fx.ring(e.x, e.y, 30, e.def.drumR || 350, e.def.ai === 'rm_drum' ? '#e8a080' : '#f0e2c0', 0.7, 4);
  }
}
function drumGround(ctx, w, e) {
  const R = e.def.drumR || 350, red = e.def.ai === 'rm_drum';
  const k = (e.mem.beat || 0) % 1;
  ctx.save();
  ctx.setLineDash([16, 14]); ctx.lineDashOffset = -w.time * 30;
  ctx.lineWidth = 3; ctx.strokeStyle = rgba(red ? '#e88a6a' : '#e8d8b0', 0.35);
  ctx.beginPath(); ctx.ellipse(e.x, e.y, R, R * 0.62, 0, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 5; ctx.strokeStyle = rgba(red ? '#ff9a7a' : '#fff0c8', 0.4 * (1 - k));
  ctx.beginPath(); ctx.ellipse(e.x, e.y, R * k, R * k * 0.62, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}
const drumPose = (e) => (e.action ? null : Math.floor((e.mem.beat || 0) * 2) % 2 ? 3 : 2);
function frontHit(e, opts, source) {
  let dx, dy;
  if (opts.kx != null && !opts.from && Math.hypot(opts.kx, opts.ky) > 60) { dx = -opts.kx; dy = -opts.ky; }
  else { const f = opts.from || source; if (!f) return false; dx = f.x - e.x; dy = f.y - e.y; }
  const l = Math.hypot(dx, dy);
  return l >= 1 && (dx / l) * e.facing >= 0.25;
}
/** Guard an ally: stand between the target and the nearest ranged / support monkey within 450 px. */
function guardSpot(w, e, t) {
  let best = null, bd = 450;
  for (const o of w.enemies) {
    if (!alive(o) || o === e || o.state === 'spawn') continue;
    if (!['wm_net', 'wm_drum', 'rm_roller', 'rm_hurler', 'rm_drum', 'monkey_sling', 'monkey_coconut'].includes(o.def.ai === 'sling' ? 'monkey_sling' : o.def.ai)) continue;
    const d = Math.hypot(o.x - e.x, o.y - e.y);
    if (d < bd) { bd = d; best = o; }
  }
  if (!best) return null;
  const a = Math.atan2(t.y - best.y, t.x - best.x);
  return pt(w, best.x + Math.cos(a) * 120, best.y + Math.sin(a) * 90);
}
function shieldThink(w, e, dt, t, sm, def) {
  const d = e.distTo(t), f0 = e.facing, m = e.mem;
  if (e.cd <= 0 && d < (def.range || 80) + t.r && (t.x - e.x) * e.facing > -10) {
    meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 140, step: 12, color: '#e0c8a0', sfx: 'hit_heavy', pitch: 0.9, vol: 0.4, recover: 0.5 });
    return;
  }
  const g = d > 220 ? guardSpot(w, e, t) : null;
  if (g) { e.steerTo(w, g.x, g.y, e.speed * sm, dt, 20); e.faceTo(t); }
  else approach(w, e, t, dt, sm, (def.range || 80) * 0.7);
  if (e.facing !== f0) { m.turn = (m.turn || 0) + dt; if (m.turn < 0.6) e.facing = f0; else m.turn = 0; } else m.turn = 0;
}
function armorFx(w, e, label) {
  if (w && w.time - (e.mem.armorFx || -9) > 0.4) {
    e.mem.armorFx = w.time;
    w.particles.burst('debris', e.x + e.facing * e.r, e.chestY(), 5, { colors: label === 'SLAB' ? STONE : ['#c8a878', '#8a6a48'], r: 10 });
    w.fx.number(e.x + e.facing * 26, e.y - e.drawH - 10, 0, { text: 'ARMOR', color: '#e8dcc8' });
    sfx(w, 'shield', e.x, { vol: 0.35, pitch: 0.6 });
  }
}
// ---------------------------------------------------------------- ambusher
function ambushHide(w, e) { e.alpha = 0.1; e.untargetable = true; e.mem.mode = 'hide'; }
function ambushPounce(w, e, t) {
  const def = e.def, m = e.mem, q = pt(w, t.x, t.y), R = def.pounceR || 90;
  const tel = w.fx.telegraphCircle(q.x, q.y, R, 1.0, { color: '#2a1a2a' });
  m.shadow = { x: q.x, y: q.y, r: R };
  sfx(w, 'step', q.x, { vol: 0.4, pitch: 0.6 });
  e.startAction({ windup: 1.0, tel, pose: 2, active: 0.15, recover: 0.5,
    windupTick(w2, en, dt, k) {
      if (k < 0.7) { en.alpha = 0.1; en.untargetable = true; if (Math.random() < dt * 10) w2.particles.burst('confetti', q.x + rng.range(-40, 40), q.y - 260, 1, { colors: ['#5a8a3a', '#3a6a2a'], rain: true, size: 0.7 }); return; }
      en.x = q.x; en.y = q.y; en.alpha = 1; en.untargetable = true;
      en.z = 420 * (1 - (k - 0.7) / 0.3);
    },
    strike(w2, en) {
      en.z = 0; en.alpha = 1; en.untargetable = false; m.shadow = null;
      hitCircle(w2, en, q.x, q.y, R, en.dmg(def.dmg), { team: 'enemy', knockback: 90, stun: def.pounceStun || 0.6, heavy: true });
      w2.particles.burst('dust', q.x, q.y, 10, { r: R * 0.6 });
      w2.particles.burst('confetti', q.x, q.y - 40, 6, { colors: ['#5a8a3a', '#3a6a2a'], rain: true, size: 0.7 });
      w2.shake(5, 0.15); sfx(w2, 'hit_heavy', q.x, { vol: 0.5, pitch: 1.1 });
      m.mode = 'fight'; m.fightUntil = w2.time + (def.fightTime || 6);
    },
    end(w2, en) { en.z = 0; },
    cancel(w2, en) { en.z = 0; m.shadow = null; m.mode = 'fight'; m.fightUntil = w2.time + 3; en.alpha = 1; en.untargetable = false; } });
}
function ambushClimb(w, e) {
  const m = e.mem;
  e.startAction({ windup: 0.4, pose: 2, active: 0.5, recover: 0.05,
    strike(w2, en) { w2.particles.burst('dust', en.x, en.y, 6, { r: 20 }); sfx(w2, 'dash', en.x, { vol: 0.3, pitch: 1.4 }); },
    during(w2, en, dt, k) { en.z = k * 320; en.alpha = 1 - 0.9 * k; en.untargetable = k > 0.4; return false; },
    end(w2, en) { m.hideT = rng.range(2.5, 4); ambushHide(w2, en); },
    cancel(w2, en) { en.z = 0; } });
}
// ---------------------------------------------------------------- rope swinger
function ropeDrop(w, e, t) {
  const def = e.def, m = e.mem, R = def.dropR || 120, a = rng.range(0, TAU);
  const q = pt(w, t.x + Math.cos(a) * 40, t.y + Math.sin(a) * 30);
  e.x = q.x; e.y = q.y; e.z = 600; e.alpha = 1; e.untargetable = true; m.rope = true;
  const tel = w.fx.telegraphCircle(q.x, q.y, R, def.dropTime || 1.0);
  e.startAction({ windup: def.dropTime || 1.0, tel, pose: 2, active: 0.15, recover: 0.5,
    windupTick(w2, en, dt, k) { en.x = q.x; en.y = q.y; en.z = 600 * (1 - k) * (1 - k); en.untargetable = true; },
    strike(w2, en) {
      en.z = 0; en.untargetable = false; m.rope = false;
      hitCircle(w2, en, q.x, q.y, R, en.dmg(def.dmg), { team: 'enemy', knockback: 160, heavy: true });
      stoneDust(w2, q.x, q.y, 8, R); w2.shake(5, 0.15); sfx(w2, 'hit_heavy', q.x, { vol: 0.5, pitch: 0.9 });
    },
    end(w2, en) { en.z = 0; m.rope = false; },
    cancel(w2, en) { en.z = 0; m.rope = false; en.untargetable = false; } });
}
function ropeFlail(w, e) {
  const def = e.def, m = e.mem, R = def.flailR || 200, hit = new Set();
  const tel = w.fx.telegraphCircle(e.x, e.y, R, def.flailTime || 0.9, { follow: e });
  e.cd2 = def.flailEvery || 4.5;
  m.flail = 0;
  e.startAction({ windup: def.flailTime || 0.9, tel, pose: 2, active: 0.7, recover: 0.6,
    windupTick(w2, en, dt, k) { m.flail = k * 0.5; },
    strike(w2, en) { sfx(w2, 'slash', en.x, { vol: 0.5, pitch: 0.6 }); },
    during(w2, en, dt, k) {
      m.flail = 0.5 + k * 2;
      hitCircle(w2, en, en.x, en.y, R, en.dmg(def.dmg), { team: 'enemy', exclude: hit, knockback: 150, heavy: true });
      return false;
    },
    end(w2, en) { m.flail = 0; },
    cancel(w2, en) { m.flail = 0; } });
}
function ropeTop(ctx, w, e) {
  const m = e.mem;
  if (m.rope && e.z > 1) {
    const y0 = e.y - e.z - e.drawH * 0.9;
    ctx.save(); ctx.lineWidth = 7; ctx.strokeStyle = '#3a2a18'; ctx.beginPath(); ctx.moveTo(e.x, y0); ctx.lineTo(e.x, y0 - 1600); ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = '#b08a5a'; ctx.beginPath(); ctx.moveTo(e.x, y0); ctx.lineTo(e.x, y0 - 1600); ctx.stroke(); ctx.restore();
  }
  if (m.flail > 0) {
    const a = w.time * (m.flail > 0.5 ? 14 : 5) * e.facing, R = (e.def.flailR || 200) * (m.flail > 0.5 ? 0.85 : 0.35);
    const hx = e.x + e.facing * 10, hy = e.y - e.drawH * 0.6, sx = e.x + Math.cos(a) * R, sy = e.y - e.drawH * 0.35 + Math.sin(a) * R * 0.45;
    ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = '#6a4a2a'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(sx, sy); ctx.stroke(); ctx.restore();
    drawThrown(ctx, 'rock', sx, sy, 1.3, a);
  }
}
// ---------------------------------------------------------------- roller / hurler / raider / slab / berserker
function rollerShot(w, e, t) {
  const def = e.def, wu = Math.max(0.6, def.aimTime || 0.9), R = def.rollR || 40;
  const a = e.angleTo(t), sx = e.x + Math.cos(a) * (e.r + R), sy = e.y + Math.sin(a) * (e.r + R) * 0.8;
  const segs = laneSegments(w, sx, sy, a, def.rollDist || 1300, 1, R);
  const tels = segs.map((s, i) => w.fx.telegraphLine(s[0], s[1], s[2], s[3], R * 2, wu + i * 0.25, { alpha: i ? 0.6 : 0.95 }));
  e.cd = (def.cooldown || 3.8) + wu;
  e.aimAngle = a; e.faceAngle(a);
  sfx(w, 'step', e.x, { vol: 0.4, pitch: 0.5 });
  e.startAction({ windup: wu, tels, pose: 2, active: 0.2, recover: 0.6,
    strike(w2, en) { rollBoulder(w2, en, sx, sy, { a, dist: def.rollDist || 1300, speed: def.rollSpeed || 540, r: R, dmg: def.dmg, bounces: 1, style: 'rock', keep: true }); sfx(w2, 'hit_heavy', en.x, { vol: 0.4, pitch: 0.6 }); } });
}
function hurlRock(w, e, t) {
  const def = e.def, wu = Math.max(0.5, def.castTime || 0.8);
  e.cd = (def.cooldown || 2.8) + wu;
  e.faceTo(t);
  e.startAction({ windup: wu, pose: 2, active: 0.15, recover: 0.5,
    strike(w2, en) {
      const tg = en.target && !en.target.dead ? en.target : t, q = pt(w2, tg.x + rng.range(-20, 20), tg.y + rng.range(-14, 14), 60);
      throwRock(w2, en, q.x, q.y, { style: 'rock', r: def.lobR || 110, time: def.lobTime || 1.0, dmg: def.dmg, kb: 150, size: 1.8,
        onLand(w3, x, y) { addRubble(w3, x, y, 55, def.rubbleLife || 6); } });
      sfx(w2, 'dash', en.x, { vol: 0.35, pitch: 0.7 });
    } });
}
const bleedOf = (en) => { const B = en.def.bleed || { k: 0.2, dur: 3 }; return [en.dmg(en.def.dmg) * B.k, B.dur]; };
function raiderSlash(w, e, t, wu) {
  meleeSwing(w, e, t, { windup: wu, kb: 70, step: 24, color: '#e8c8b0', sfx: 'slash', pitch: 0.8, vol: 0.4, recover: 0.4,
    onHit(w2, en, hit) { const [dps, dur] = bleedOf(en); for (const p of hit) applyBleed(w2, p, dps, dur, en); } });
}
function slabBreak(w, e) {
  const m = e.mem;
  if (m.broken) return;
  m.broken = true;
  w.particles.burst('debris', e.x + e.facing * e.r, e.chestY(), 18, { colors: STONE, r: 30 });
  w.particles.burst('dust', e.x + e.facing * e.r, e.y, 10, { r: 40 });
  w.fx.sticker(e.x, e.y - e.drawH - 30, 'SLAB BROKEN!', '#ffe08a');
  w.shake(6, 0.25); sfx(w, 'hit_heavy', e.x, { vol: 0.7, pitch: 0.5 });
  e.speed = e.baseSpeed * 1.15;
}
function berserkSpin(w, e, t) {
  const def = e.def, R = def.spinR || 150, k = 1 - hpK(e);
  const tel = w.fx.telegraphCircle(e.x, e.y, R, 0.8, { follow: e });
  e.cd2 = (def.spinEvery || 6) * (1 - 0.45 * k);
  let tick = 0, hit = new Set();
  e.mem.spin = 0;
  sfx(w, 'boss_roar', e.x, { vol: 0.3, pitch: 1.4 });
  e.startAction({ windup: 0.8, tel, pose: 2, active: (def.spinTime || 2.0) * (1 + 0.3 * k), recover: 0.9 - 0.4 * k,
    strike(w2, en) { en.mem.spin = 1; },
    during(w2, en, dt) {
      tick -= dt;
      if (tick <= 0) { tick = 0.35; hit = new Set(); w2.fx.slash(en.x, en.y - en.drawH * 0.35, w2.time * 9, R * 0.95, 5.6, '#e8c8a8', 0.2); sfx(w2, 'slash', en.x, { vol: 0.35, pitch: 0.7 }); }
      hitCircle(w2, en, en.x, en.y, R, en.dmg(def.swingDmg || def.dmg), { team: 'enemy', exclude: hit, knockback: 130 });
      const tg = en.target;
      if (tg) { const sp = en.speed * 0.9 * (1 + 0.5 * k); const a = en.angleTo(tg); en.x += Math.cos(a) * sp * dt; en.y += Math.sin(a) * sp * dt; en.moving = true; }
      en.facing = Math.sin(w2.time * 18) > 0 ? 1 : -1;
      if (Math.random() < dt * 14) w2.particles.emit('dust', en.x + rng.range(-R, R) * 0.6, en.y, { n: 1 });
      return false;
    },
    end(w2, en) { en.mem.spin = 0; },
    cancel(w2, en) { en.mem.spin = 0; } });
}

export const CH23_AI = {
  wm_club: { think(w, e, dt, t, sm) {
    const def = e.def, d = e.distTo(t);
    if (e.cd <= 0 && d < (def.range || 76) + t.r) { clubCombo(w, e, t, 0); return; }
    if (e.cd <= 0 && d < 300 && d > 110) {
      dashAttack(w, e, t, { toTarget: true, overshoot: -50, dist: 280, speed: 900, time: 0.38, width: e.r * 2, dmg: 0, arcZ: 40, ghost: false, recover: 0.02, pitch: 2.2,
        hit: { filter: () => false }, end: (w2, en) => { const tg = en.target; if (tg && !tg.downed) clubCombo(w2, en, tg, 0); } });
      return;
    }
    approach(w, e, t, dt, sm, (def.range || 76) * 0.75);
  } },
  wm_spear: { think(w, e, dt, t, sm) {
    const def = e.def, d = e.distTo(t);
    if (e.cd3 <= 0 && d > 150 && d < (def.dashDist || 440) + 40) {
      e.cd3 = def.dashEvery || 4.6;
      const a = e.angleTo(t);
      dashAttack(w, e, t, { toTarget: true, overshoot: 170, dist: def.dashDist || 440, speed: def.dashSpeed || 950, time: def.dashTime || 0.6, width: 70, dmg: def.dashDmg || 12,
        kb: 90, color: '#efe8d8', recover: 0.05, pitch: 1.6, end: (w2, en) => spearJab(w2, en, a) });
      return;
    }
    if (e.cd <= 0 && d < (def.range || 104) + t.r) { meleeSwing(w, e, t, { color: '#efe8d8', step: 20, kb: 80 }); return; }
    approach(w, e, t, dt, sm, (def.range || 104) * 0.7);
  } },
  wm_net: { think(w, e, dt, t, sm) {
    const keep = e.def.keepDist || 400, d = e.distTo(t);
    if (e.cd <= 0 && d < keep + 260 && d > 60 && !(t.status && t.status.root > 0)) { netThrow(w, e, t); return; }
    kite(w, e, t, dt, sm, keep);
  } },
  wm_shield: {
    incoming(e, dmg, opts, w, source) {
      if (opts.isDot || e.stunned || !frontHit(e, opts, source)) return dmg;
      armorFx(w, e, 'BARK');
      return dmg * (e.def.armor != null ? e.def.armor : 0.3);
    },
    think(w, e, dt, t, sm) { shieldThink(w, e, dt, t, sm, e.def); },
  },
  wm_drum: { think: drumThink, idle(w, e, dt, sm) { e.wander(w, dt, sm); drumBeat(w, e, dt); }, ground: drumGround, pose: drumPose },
  wm_ambush: {
    setup(w, e) { e.noSpawnFx = true; e.mem.hideT = rng.range(1.2, 2.4); ambushHide(w, e); },
    think(w, e, dt, t, sm) {
      const def = e.def, m = e.mem;
      if (m.mode === 'hide') {
        ambushHide(w, e);
        m.hideT -= dt;
        e.steerTo(w, t.x + Math.cos(e.wob) * 170, t.y + Math.sin(e.wob) * 110, e.speed * 1.2 * sm, dt, 10);
        if (Math.random() < dt * 3) w.particles.burst('confetti', e.x + rng.range(-20, 20), e.y - 240, 1, { colors: ['#5a8a3a', '#3a6a2a'], rain: true, size: 0.6 });
        if (m.hideT <= 0 && !t.downed) ambushPounce(w, e, t);
        return;
      }
      if (!(m.fightUntil > w.time)) { ambushClimb(w, e); return; }
      const d = e.distTo(t);
      if (e.cd <= 0 && d < (def.range || 74) + t.r) { meleeSwing(w, e, t, { color: '#f0f4f8', step: 14 }); return; }
      approach(w, e, t, dt, sm, (def.range || 74) * 0.75);
    },
    idle(w, e, dt, sm) { if (e.mem.mode === 'hide') ambushHide(w, e); e.wander(w, dt, sm); },
    ground(ctx, w, e) {
      const s = e.mem.shadow;
      if (s) { ctx.save(); ctx.fillStyle = 'rgba(10,6,10,0.35)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 0.7, s.r * 0.28, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    },
    pose: (e) => (e.mem.mode === 'hide' && !e.action ? 0 : null),
  },
  wm_brute: { think(w, e, dt, t, sm) {
    const def = e.def, d = e.distTo(t);
    if (e.cd2 <= 0 && d < (def.sweepR || 230) + t.r) {
      e.cd2 = 7;
      meleeSwing(w, e, t, { reach: def.sweepR || 230, arc: def.sweepArc || 160, windup: 0.8, dmg: def.swingDmg, kb: 200, heavy: true, step: 16, color: '#e8dcc8', sfx: 'hit_heavy', pitch: 0.6, vol: 0.6, recover: 0.12,
        end: (w2, en) => { const tg = en.target; if (tg && !tg.downed) bruteJumpSlam(w2, en, tg); } });
      return;
    }
    if (e.cd <= 0 && d < (def.range || 120) + t.r) { meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 150, step: 18, sfx: 'hit_heavy', vol: 0.4, pitch: 0.7, color: '#e8dcc8', recover: 0.5 }); return; }
    approach(w, e, t, dt, sm, (def.range || 120) * 0.7);
  } },
  wm_rider: { think(w, e, dt, t, sm) {
    const def = e.def, d = e.distTo(t), m = e.mem;
    if (m.od == null) m.od = e.strafeDir;
    if (e.cd3 <= 0 && d < (def.chargeDist || 560) - 40 && d > 120) {
      e.cd3 = (def.chargeEvery || 3) + rng.range(0, 0.8);
      dashAttack(w, e, t, { toTarget: true, overshoot: 200, dist: def.chargeDist || 560, speed: def.chargeSpeed || 1050, time: def.chargeTime || 0.5, width: e.r * 2 + 10, dmg: def.dmg,
        kb: 120, color: '#c8ccd4', recover: 0.25, pitch: 1.3 });
      m.od = -m.od;
      return;
    }
    const a = Math.atan2(e.y - t.y, e.x - t.x) + m.od * 0.75, R = def.orbit || 230;
    e.steerTo(w, t.x + Math.cos(a) * R, t.y + Math.sin(a) * R * 0.75, e.speed * sm, dt);
  } },
  wm_wolf: { think(w, e, dt, t, sm) {
    const def = e.def, d = e.distTo(t);
    if (e.cd3 <= 0 && d > 140 && d < (def.chargeDist || 400)) {
      e.cd3 = (def.chargeEvery || 2.6) + rng.range(0, 1);
      dashAttack(w, e, t, { toTarget: true, overshoot: 60, dist: def.chargeDist || 400, speed: def.chargeSpeed || 1000, time: def.chargeTime || 0.45, width: e.r * 2 + 10, dmg: def.dmg, kb: 110, arcZ: 30, color: '#c8ccd4', recover: 0.45, pitch: 1.6 });
      return;
    }
    if (e.cd <= 0 && d < (def.range || 70) + t.r) { meleeSwing(w, e, t, { dmg: def.swingDmg || def.dmg, step: 16, color: '#e8e8f0', sfx: 'hit', pitch: 1.3 }); return; }
    if (e.cd3 > 0.6 && d < 430) { const a = Math.atan2(e.y - t.y, e.x - t.x) + e.strafeDir * 0.5; e.steerTo(w, t.x + Math.cos(a) * 260, t.y + Math.sin(a) * 200, e.speed * 0.75 * sm, dt); e.faceTo(t); }
    else approach(w, e, t, dt, sm, (def.range || 70) * 0.7);
  } },
  rm_rope: {
    setup(w, e) { e.mem.drop = true; e.noSpawnFx = true; e.alpha = 0; },
    think(w, e, dt, t, sm) {
      const def = e.def, m = e.mem, d = e.distTo(t);
      if (m.drop) { m.drop = false; if (!m.noDrop) { ropeDrop(w, e, t); return; } e.alpha = 1; }
      if (e.cd2 <= 0 && d < (def.flailR || 200) * 0.9 + t.r) { ropeFlail(w, e); return; }
      if (e.cd <= 0 && d < (def.range || 90) + t.r) { meleeSwing(w, e, t, { color: '#e8c8b0', step: 16, kb: 120, sfx: 'hit_heavy', pitch: 0.9, vol: 0.35 }); return; }
      approach(w, e, t, dt, sm, (def.range || 90) * 0.75);
    },
    idle(w, e, dt, sm) { if (e.mem.drop) { e.mem.drop = false; e.alpha = 1; } e.wander(w, dt, sm); },
    top: ropeTop,
  },
  rm_roller: { think(w, e, dt, t, sm) {
    const keep = e.def.keepDist || 420, d = e.distTo(t);
    if (e.cd <= 0 && d < keep + 360 && d > 80) { rollerShot(w, e, t); return; }
    kite(w, e, t, dt, sm, keep);
  } },
  rm_raider: { think(w, e, dt, t, sm) {
    const def = e.def, d = e.distTo(t);
    if (e.cd3 <= 0 && d > 140 && d < (def.dashDist || 340) + 40) {
      e.cd3 = def.dashEvery || 4.2;
      dashAttack(w, e, t, { toTarget: true, overshoot: 30, dist: def.dashDist || 340, speed: 950, time: 0.5, width: e.r * 2 + 20, dmg: def.dashDmg || 12, kb: 80, color: '#e8b8a0', recover: 0.05, pitch: 1.2,
        onHit(w2, en, hit) { const [dps, dur] = bleedOf(en); for (const p of hit) applyBleed(w2, p, dps, dur, en); },
        end: (w2, en) => { const tg = en.target; if (tg && !tg.downed && en.distTo(tg) < (def.range || 110) * 1.6) raiderSlash(w2, en, tg, 0.35); } });
      return;
    }
    if (e.cd <= 0 && d < (def.range || 110) + t.r) { raiderSlash(w, e, t, def.windup || 0.5); return; }
    approach(w, e, t, dt, sm, (def.range || 110) * 0.7);
  } },
  rm_hurler: { think(w, e, dt, t, sm) {
    const keep = e.def.keepDist || 430, d = e.distTo(t);
    if (e.cd <= 0 && d < keep + 300 && d > 60) { hurlRock(w, e, t); return; }
    kite(w, e, t, dt, sm, keep);
  } },
  rm_slab: {
    incoming(e, dmg, opts, w, source) {
      const m = e.mem;
      if (opts.isDot || e.stunned || m.broken || !frontHit(e, opts, source)) return dmg;
      m.slabDmg = (m.slabDmg || 0) + dmg;
      if (m.slabDmg >= e.maxHp * (e.def.slabK || 1.2)) { slabBreak(w || e.world, e); return dmg; }
      armorFx(w, e, 'SLAB');
      return dmg * (e.def.armor != null ? e.def.armor : 0.3);
    },
    think(w, e, dt, t, sm) {
      const def = e.def, d = e.distTo(t);
      if (e.cd2 <= 0 && d < (def.bashDist || 200) + 120 && (t.x - e.x) * e.facing > -10) {
        e.cd2 = def.bashEvery || 6;
        dashAttack(w, e, t, { dist: def.bashDist || 200, speed: 420, time: 0.9, width: e.r * 2 + 50, dmg: def.swingDmg || def.dmg, kb: 200, color: '#c8b8a8', recover: 0.8, pitch: 0.6, hit: { heavy: true } });
        return;
      }
      shieldThink(w, e, dt, t, sm, def);
    },
    top(ctx, w, e) {
      if (!e.mem.broken || e._killed) return;
      ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,30,20,0.8)';
      const x = e.x + e.facing * e.r * 0.8, y = e.y - e.drawH * 0.45;
      ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.lineTo(x + 8 * e.facing, y - 8); ctx.lineTo(x - 6 * e.facing, y + 8); ctx.lineTo(x + 4 * e.facing, y + 30); ctx.stroke(); ctx.restore();
    },
  },
  rm_drum: { think: drumThink, idle(w, e, dt, sm) { e.wander(w, dt, sm); drumBeat(w, e, dt); }, ground: drumGround, pose: drumPose },
  rm_berserk: { think(w, e, dt, t, sm) {
    const def = e.def, d = e.distTo(t), k = 1 - hpK(e);
    e.speed = e.baseSpeed * (1 + 0.6 * k);
    if (e.cd2 <= 0 && d < 420) { berserkSpin(w, e, t); return; }
    if (e.cd <= 0 && d < (def.range || 120) + t.r) { meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 150, step: 18, sfx: 'hit_heavy', vol: 0.4, pitch: 0.75, color: '#e8c8a8', recover: 0.5 - 0.25 * k, cooldown: (def.cooldown || 1.6) * (1 - 0.4 * k) }); return; }
    approach(w, e, t, dt, sm, (def.range || 120) * 0.7);
  } },
  rm_bull: { think(w, e, dt, t, sm) {
    const def = e.def, d = e.distTo(t);
    if (e.cd3 <= 0 && d > 150) {
      e.cd3 = (def.chargeEvery || 3.6) + rng.range(0, 0.8);
      charge(w, e, t, { dmg: def.dmg, speed: def.chargeSpeed || 1000, dist: 2400, time: def.chargeTime || 0.9, width: e.r * 2 + 24, recover: 0.8, kb: 240, color: '#d8a080' });
      return;
    }
    if (e.cd <= 0 && d < (def.range || 80) + t.r) { meleeSwing(w, e, t, { dmg: def.swingDmg, kb: 160, step: 14, sfx: 'hit_heavy', pitch: 0.7, vol: 0.4, color: '#e8c8a8', recover: 0.5 }); return; }
    approach(w, e, t, dt, sm, (def.range || 80) * 0.7);
  } },
};
function bruteJumpSlam(w, e, t) {
  const def = e.def, R = def.slamR || 170, x0 = e.x, y0 = e.y;
  const q = pt(w, t.x, t.y);
  const tel = w.fx.telegraphCircle(q.x, q.y, R, 0.9);
  e.faceTo(q);
  e.startAction({ windup: 0.9, tel, pose: 2, active: 0.2, recover: 0.9,
    windupTick(w2, en, dt, k) { const j = clamp((k - 0.2) / 0.8, 0, 1); en.x = x0 + (q.x - x0) * j; en.y = y0 + (q.y - y0) * j; en.z = Math.sin(j * Math.PI) * 140; },
    strike(w2, en) {
      en.x = q.x; en.y = q.y; en.z = 0;
      hitCircle(w2, en, q.x, q.y, R, en.dmg(def.dmg), { team: 'enemy', knockback: 220, heavy: true });
      impactFx(w2, q.x, q.y, R, '#e8eef4', 10);
      frostPatch(w2, q.x, q.y, def.frostR || 150, 0.3, 3);
    },
    end(w2, en) { en.z = 0; },
    cancel(w2, en) { en.z = 0; } });
}

// ==================================================================== bosses: shared helpers
const A = (e) => e.def.attacks || {};
/** Boss stagger: no attacks / no movement for `sec` (status stun set directly: boss CC resist ignored on purpose). */
export function bossDizzy(w, e, sec, vuln, label = 'DIZZY!') {
  if (!alive(e)) return;
  e.status.stun = Math.max(e.status.stun, sec);
  if (vuln) { e.dmgShield = vuln; e.mem.vulnT = Math.max(e.mem.vulnT || 0, sec); }
  e.mem.dizzyT = Math.max(e.mem.dizzyT || 0, sec);
  e.mem.dizzyN = (e.mem.dizzyN || 0) + 1;
  w.fx.sticker(e.x, e.y - e.drawH - 40, label, '#ffe08a');
}
function bossTick(w, e, dt) {
  const m = e.mem;
  if (m.vulnT > 0) { m.vulnT -= dt; if (m.vulnT <= 0 && e.dmgShield) e.dmgShield = null; }
  if (m.dizzyT > 0) m.dizzyT -= dt;
  if (m.leapCd > 0) m.leapCd -= dt;
  if (m.campCd > 0) m.campCd -= dt;
}
function dizzyStars(ctx, w, e) {
  if (!(e.mem.dizzyT > 0) || e._killed) return;
  const y = e.y - e.drawH * 0.95 - e.z;
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const a = w.time * 4 + i * (TAU / 4), x = e.x + Math.cos(a) * e.r * 0.8, yy = y + Math.sin(a) * 12;
    ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = '#3a2a06'; ctx.lineWidth = 2;
    ctx.beginPath(); for (let j = 0; j < 10; j++) { const r = j % 2 ? 5 : 12, b = (j / 10) * TAU - Math.PI / 2; ctx[j ? 'lineTo' : 'moveTo'](x + Math.cos(b) * r, yy + Math.sin(b) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
/** Where a straight dash from e along a (len px) first meets an obstacle circle -> {u, ob} or null. */
function dashBlock(w, e, a, len) {
  const c = Math.cos(a), s = Math.sin(a);
  let best = null;
  for (const ob of w.arena.obstacles) {
    if (ob.ch23 === 'rubble') continue;
    const ox = ob.x - e.x, oy = ob.y - e.y, u = ox * c + oy * s;
    if (u <= e.r * 0.2 || u > len + ob.r) continue;
    const perp = Math.abs(ox * s - oy * c), R = ob.r + e.r * 0.5;
    if (perp >= R) continue;
    const hitU = u - Math.sqrt(R * R - perp * perp);
    if (hitU < len && (!best || hitU < best.u)) best = { u: Math.max(0, hitU), ob };
  }
  return best;
}
/**
 * Boss line dash with a telegraph that stops at the first obstacle. o {time, speed, dist, width, dmg, kb, color, angle,
 * recover, then(w, e, info{edge, ob}) at the end, camp (flag)}.
 */
function bossDash(w, e, t, o) {
  const a = o.angle != null ? o.angle : e.angleTo(t);
  let len = Math.min(o.dist, rayToBounds(w, e.x, e.y, a, e.r + 8));
  const edge = len < o.dist - 4;
  const blk = dashBlock(w, e, a, len);
  if (blk) len = blk.u;
  len = Math.max(40, len);
  const tel = w.fx.telegraphLine(e.x, e.y, e.x + Math.cos(a) * len, e.y + Math.sin(a) * len, o.width, o.time);
  e.aimAngle = a; e.faceAngle(a);
  const hit = new Set();
  let trav = 0, ghost = 0;
  return e.startAction({ windup: o.time, tel, pose: 2, active: len / o.speed + 0.3, recover: o.recover != null ? o.recover : 0.5,
    windupTick(w2, en, dt, k) { en.syMul = 1 - 0.06 * k; en.sxMul = 1 + 0.04 * k; if (Math.random() < dt * 16) (o.snow ? snowPuff(w2, en.x - Math.cos(a) * en.r, en.y, 1, 10) : w2.particles.emit('dust', en.x - Math.cos(a) * en.r, en.y, { n: 1 })); },
    strike(w2, en) { en.sxMul = en.syMul = 1; if (o.camp) en.mem.campRun = true; sfx(w2, 'dash', en.x, { pitch: 0.55, vol: 0.6 }); },
    during(w2, en, dt) {
      const step = Math.min(o.speed * dt, len - trav);
      trav += step; en.x += Math.cos(a) * step; en.y += Math.sin(a) * step; en.moving = true;
      hitCircle(w2, en, en.x, en.y, o.width * 0.5, en.dmg(o.dmg), { team: 'enemy', exclude: hit, knockback: o.kb || 260, heavy: true });
      ghost -= dt;
      if (ghost <= 0) { ghost = 0.05; if (o.snow) snowPuff(w2, en.x, en.y, 2, 20); else w2.particles.emit('dust', en.x, en.y, { n: 2 }); }
      return trav >= len - 0.5;
    },
    end(w2, en) {
      en.mem.campRun = false;
      if (blk || edge) impactFx(w2, en.x + Math.cos(a) * en.r, en.y + Math.sin(a) * en.r, 150, o.snow ? '#e8eef4' : '#d8b888', 14);
      if (o.then) o.then(w2, en, { edge, ob: blk ? blk.ob : null });
    },
    cancel(w2, en) { en.mem.campRun = false; en.sxMul = en.syMul = 1; } });
}
function chestRoar(w, e, t, C, after) {
  e.faceTo(t);
  const tel = w.fx.telegraphCircle(e.x, e.y, C.r, C.time, { follow: e });
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 0.85 });
  let beat = 0;
  e.startAction({ windup: C.time, tel, pose: 2, active: 0.3, recover: 1.2,
    windupTick(w2, en, dt, k) { if (k > beat / 3 + 0.12 && beat < 3) { beat++; w2.shake(4, 0.12); sfx(w2, 'hit_heavy', en.x, { vol: 0.4, pitch: 0.55 }); w2.fx.ring(en.x, en.y - en.drawH * 0.55, 10, 90, '#f2ead8', 0.25, 6); } },
    strike(w2, en) {
      hitCircle(w2, en, en.x, en.y, C.r, en.dmg(C.dmg), { team: 'enemy', stun: C.stun, knockback: 120 });
      w2.fx.ring(en.x, en.y, 40, C.r * 1.1, '#f6f2ea', 0.5, 14);
      w2.particles.burst('dust', en.x, en.y, 16, { r: C.r * 0.5 });
      w2.fx.sticker(en.x, en.y - en.drawH - 40, 'ROAR!', '#f2ead8');
      w2.shake(10, 0.4);
      if (after) after(w2, en);
    } });
}
function callTroop(w, e, t, P, sticker) {
  e.hornCd = P.every || 25;
  e.faceTo(t);
  e.startAction({ windup: 0.9, pose: 2, active: 1.0, recover: 0.4,
    strike(w2, en) {
      const pool = P.pool.slice();
      const extra = Math.max(0, (w2.players.length || 1) - 3);
      for (let i = 0; i < extra; i++) pool.push(pool[0]);
      pool.forEach((id, i) => { const sp = w2.spawnPoint(300); dropIn(w2, id, sp.x + rng.range(-50, 50), sp.y + rng.range(-30, 30), 0.3 + i * 0.12); });
      w2.fx.sticker(en.x, en.y - en.drawH - 40, sticker, '#ffd23f');
      w2.shake(6, 0.6); sfx(w2, 'boss_roar', en.x, { vol: 0.9, pitch: 1.15 });
    } });
}

// ==================================================================== boss kit: Frostmane (Chapter 2)
function fmRoar(w, e, t) {
  const C = A(e).roar || {};
  chestRoar(w, e, t, C, (w2, en) => { const F = C.frost || {}; frostPatch(w2, en.x, en.y, F.r || 330, F.amt || 0.25, F.life || 3); });
}
function fmSnowball(w, e, t) {
  const S = A(e).snowball || {}, tg = farthest(w, e, t);
  e.faceTo(tg);
  const q = pt(w, tg.x, tg.y, 70), a = Math.atan2(q.y - e.y, q.x - e.x);
  const end = pt(w, q.x + Math.cos(a) * (S.roll || 400), q.y + Math.sin(a) * (S.roll || 400), 40);
  const lane = e.trackTel(w.fx.telegraphLine(q.x, q.y, end.x, end.y, (S.rollR || 46) * 2, S.time || 1.35, { alpha: 0.75 }));
  throwRock(w, e, q.x, q.y, { style: 'snow', r: S.r || 110, time: S.time || 1.35, throwAt: 0.45, dmg: S.dmg || 20, kb: 180, size: 2.4, fromZ: e.drawH * 0.85,
    onLand(w2, x, y) { if (!lane.cancelled) rollBoulder(w2, e, x, y, { a, dist: S.roll || 400, speed: S.rollSpeed || 520, r: S.rollR || 46, dmg: S.rollDmg || 16, bounces: 0, style: 'snow' }); } });
  e.startAction({ windup: 0.5, pose: 2, active: 0.4, recover: 0.6, strike(w2, en) { sfx(w2, 'dash', en.x, { vol: 0.5, pitch: 0.5 }); } });
}
function fmSlide(w, e, t, n = 1, second = false) {
  const S = A(e).slide || {};
  bossDash(w, e, t, { time: second ? S.time2 || 0.5 : S.time || 0.7, speed: S.speed || 1050, dist: S.dist || 900, width: S.width || 160, dmg: S.dmg || 22, kb: 260, snow: true, recover: 0.25,
    then(w2, en, info) {
      if (info.ob || info.edge) { en.action = null; en.state = 'chase'; bossDizzy(w2, en, S.dizzy || 2, null, 'DIZZY!'); return; }
      if (n > 1) { const tg = en.target || t; en.action = null; fmSlide(w2, en, tg, n - 1, true); }
    } });
  if (!second) w.fx.sticker(e.x, e.y - e.drawH - 40, 'ICE SLIDE!', '#e8f4ff');
}
function fmSwipe(w, e, t) {
  const S = A(e).swipe || {}, ang = e.angleTo(t), arc = (S.arc || 150) * DEG, R = S.r || 300;
  e.faceAngle(ang); e.aimAngle = ang;
  const tel = w.fx.telegraphCone(e.x, e.y, ang, arc, R, S.time || 0.7, { follow: e });
  e.startAction({ windup: S.time || 0.7, tel, pose: 2, active: 0.2, recover: 0.7,
    windupTick(w2, en, dt, k) { en.sxMul = 1 - 0.05 * k; },
    strike(w2, en) {
      en.sxMul = 1;
      hitArc(w2, en, en.x, en.y, ang, arc, R, en.dmg(S.dmg || 24), { team: 'enemy', knockback: 230, heavy: true });
      w2.fx.slash(en.x, en.y - en.drawH * 0.3, ang, R * 0.9, arc, '#f2f6fa', 0.25);
      snowPuff(w2, en.x + Math.cos(ang) * R * 0.5, en.y + Math.sin(ang) * R * 0.4, 10, 60);
      sfx(w2, 'hit_heavy', en.x, { vol: 0.7, pitch: 0.6 });
    } });
}
/** designs.json flavour: bone-club triple smash - three slams stepping toward the target. */
function fmSmash(w, e, t) {
  const S = A(e).smash || {}, a = e.angleTo(t), R = S.r || 125, st = S.step || 95;
  e.faceAngle(a); e.aimAngle = a;
  for (let i = 0; i < 3; i++) {
    const q = pt(w, e.x + Math.cos(a) * (e.r * 0.6 + st * (i + 1)), e.y + Math.sin(a) * (e.r * 0.6 + st * (i + 1)) * 0.8, 40);
    e.trackTel(w.fx.telegraphCircle(q.x, q.y, R, (S.time || 0.8) + i * (S.gap || 0.35), { onDone: (w2) => {
      if (e._killed) return;
      hitCircle(w2, e, q.x, q.y, R, e.dmg(S.dmg || 18), { team: 'enemy', knockback: 160, heavy: i === 2 });
      impactFx(w2, q.x, q.y, R, '#e8eef4', 6 + i * 2); snowPuff(w2, q.x, q.y, 6, R * 0.5);
    } }));
  }
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'BONE CLUB!', '#f2ead8');
  e.startAction({ windup: S.time || 0.8, pose: 2, active: (S.gap || 0.35) * 2 + 0.2, recover: 0.7, strike(w2, en) { sfx(w2, 'hit_heavy', en.x, { vol: 0.6, pitch: 0.7 }); } });
}
function fmBlizzard(w, e, t) {
  const B = A(e).blizzard || {}, n = B.n || 10;
  e.faceTo(t);
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'BLIZZARD SHAKE!', '#e8f4ff');
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 1.3 });
  const ps = heroes(w);
  for (let i = 0; i < n; i++) {
    const p = ps.length ? ps[i % ps.length] : t, ang = rng.range(0, TAU), rr = i < ps.length ? 0 : rng.range(60, 320);
    const q = pt(w, p.x + Math.cos(ang) * rr, p.y + Math.sin(ang) * rr * 0.75, 50);
    throwRock(w, e, q.x, q.y, { style: 'snow', sky: true, fall: 0.5, r: B.r || 90, time: (B.time || 0.9) + i * (B.gap || 0.18), dmg: B.dmg || 14, kb: 90, size: 1.6 });
  }
  e.startAction({ windup: 0.6, pose: 2, active: 0.8, recover: 0.5,
    during(w2, en, dt) { if (Math.random() < dt * 8) w2.shake(3, 0.1); if (Math.random() < dt * 30) snowPuff(w2, en.x + rng.range(-300, 300), en.y - rng.range(200, 420), 1, 10); return false; } });
}
function fmLeap(w, e, t) {
  const L = A(e).leap || {}, climb = L.climb || 3.0;
  e.mem.leapCd = L.every || 16;
  e.faceTo(t);
  sfx(w, 'boss_roar', e.x, { vol: 0.7, pitch: 1.0 });
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'AVALANCHE!', '#e8f4ff');
  const b = w.arena.bounds, x0 = e.x, y0 = e.y, top = { x: clamp(e.x, b.x + 200, b.x + b.w - 200), y: b.y + 40 };
  const ps = heroes(w), n = L.n || 8;
  for (let i = 0; i < n; i++) {
    const p = ps.length ? ps[i % ps.length] : t, ang = rng.range(0, TAU), rr = i < ps.length ? 0 : rng.range(80, 300);
    const q = pt(w, p.x + Math.cos(ang) * rr, p.y + Math.sin(ang) * rr * 0.75, 60);
    throwRock(w, e, q.x, q.y, { style: 'snow', sky: true, fall: 0.5, r: L.r || 95, time: 0.9 + i * ((climb - 1.4) / n), dmg: L.dmg || 16, kb: 100, size: 1.7 });
  }
  const st = { picked: false, x: 0, y: 0, tel: null };
  const pickAt = Math.max(0.3, 1 - 1.4 / climb);
  e.untargetable = true;
  e.startAction({ windup: climb, pose: 2, active: 0.3, recover: L.pant || 3,
    windupTick(w2, en, dt, k) {
      en.untargetable = true;
      const c = clamp(k / 0.35, 0, 1);
      en.x = x0 + (top.x - x0) * c; en.y = y0 + (top.y - y0) * c; en.z = c * 260; en.alpha = 1 - 0.6 * c;
      if (Math.random() < dt * 12) snowPuff(w2, en.x + rng.range(-60, 60), en.y - en.z, 1, 12);
      if (!st.picked && k >= pickAt) {
        st.picked = true;
        let target = farthest(w2, en, en.target || t);
        // injury beat hook (story_room / StoryObjective): may swap the landing target
        const o = w2.objective; const ov = o && o.onBossLeap ? o.onBossLeap(en, target) : null; if (ov && ov.target) target = ov.target;
        const q = pt(w2, target.x, target.y, 80);
        st.x = q.x; st.y = q.y;
        st.tel = en.trackTel(w2.fx.telegraphCircle(q.x, q.y, L.slam || 260, climb * (1 - k), { color: '#ff1a2a' }));
        en.mem.leapTarget = { x: q.x, y: q.y };
      }
    },
    strike(w2, en) {
      if (!st.picked) { const q = pt(w2, (en.target || t).x, (en.target || t).y, 80); st.x = q.x; st.y = q.y; }
      en.x = st.x; en.y = st.y; en.z = 0; en.alpha = 1; en.untargetable = false;
      const R = L.slam || 260;
      const o = w2.objective; o && o.onBossLand && o.onBossLand(en, { x: st.x, y: st.y, r: R });
      hitCircle(w2, en, st.x, st.y, R, en.dmg(L.slamDmg || 30), { team: 'enemy', knockback: 300, heavy: true });
      impactFx(w2, st.x, st.y, R, '#eef4fa', 18); snowPuff(w2, st.x, st.y, 18, R * 0.7);
      frostPatch(w2, st.x, st.y, R * 0.8, 0.25, 3);
      en.dmgShield = L.vuln || 1.5; en.mem.vulnT = L.pant || 3; en.mem.pantT = L.pant || 3; en.mem.leaps = (en.mem.leaps || 0) + 1;
      w2.fx.sticker(en.x, en.y - en.drawH - 40, 'PANTING!', '#7fe0ff');
    },
    end(w2, en) { en.z = 0; en.alpha = 1; en.untargetable = false; },
    cancel(w2, en) { en.z = 0; en.alpha = 1; en.untargetable = false; } });
}
export const FROSTMANE_KIT = {
  aura: 'dust',
  attacks: [
    { id: 'roar', weight: (w, e, d) => (d < 360 ? 2 : 0.4), start: fmRoar },
    { id: 'smash', weight: (w, e, d) => (d < 320 ? 2.2 : 0.3), start: fmSmash },
    { id: 'snowball', weight: (w, e, d) => (d > 260 ? 2.5 : 0.8), start: fmSnowball },
    { id: 'slide', weight: (w, e, d) => (d > 220 ? 2.3 : 0.6), start: (w, e, t) => fmSlide(w, e, t, hpK(e) <= 0.6 && rng.chance(0.5) ? 2 : 1) },
    { id: 'swipe', weight: (w, e, d) => (d < 340 ? 2.4 : 0), start: fmSwipe },
    { id: 'troop', weight: (w, e) => (hpK(e) <= 0.6 && e.hornCd <= 0 && w.enemyCount() < ((A(e).troop || {}).max || 12) ? 4 : 0), start: (w, e, t) => callTroop(w, e, t, A(e).troop, 'CALL THE TROOP!') },
    { id: 'blizzard', weight: (w, e) => (hpK(e) <= 0.6 ? 2 : 0), start: fmBlizzard },
    { id: 'leap', weight: (w, e) => (hpK(e) < 0.3 && !(e.mem.leapCd > 0) ? 5 : 0), start: fmLeap },
  ],
  update(w, e, dt) {
    bossTick(w, e, dt);
    const m = e.mem;
    if (m.pantT > 0) m.pantT -= dt;
    if (!m.rage && hpK(e) < 0.3) {   // phase 3: the mane stands up (angry, not magic)
      m.rage = true; bossRage(e); e.speed = e.baseSpeed * 1.1 * 1.2; e.atkSpeed = (e.atkSpeed || 1) * 1.15;
      w.fx.sticker(e.x, e.y - e.drawH - 80, 'MANE UP!', '#ff6a4a'); w.shake(12, 0.6); sfx(w, 'boss_roar', e.x, { vol: 1, pitch: 0.75 });
    }
  },
  phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, 'CALL OF THE WHITE TROOP!', '#ffd23f'); e.hornCd = 0; },
  top(ctx, w, e) { dizzyStars(ctx, w, e); },
};

// ==================================================================== boss kit: The Red Colossus (Chapter 3)
function rcFist(w, e, t) {
  const P = A(e).fist || {}, wv = P.wave || {};
  e.faceTo(t);
  const tel = w.fx.telegraphCircle(e.x, e.y, P.r || 220, P.time || 1.1, { follow: e });
  e.trackTel(w.fx.telegraphCircle(e.x, e.y, P.r2 || 340, (P.time || 1.1) + (P.gap || 0.4), { alpha: 0.6 }));
  sfx(w, 'boss_roar', e.x, { vol: 0.45, pitch: 1.1 });
  let second = false, el = 0;
  e.startAction({ windup: P.time || 1.1, tel, pose: 2, active: (P.gap || 0.4) + 0.2, recover: 0.8,
    strike(w2, en) {
      hitCircle(w2, en, en.x, en.y, P.r || 220, en.dmg(P.dmg || 26), { team: 'enemy', knockback: 260, heavy: true });
      impactFx(w2, en.x + en.facing * 60, en.y, P.r || 220, '#d8b888', 16);
      shockwave(w2, en, en.x, en.y, { r0: P.r || 220, r1: wv.r1 || 620, speed: wv.speed || 440, width: wv.width || 54, dmg: wv.dmg || 13, color: '#c88a60', delay: 0.2 });
    },
    during(w2, en, dt) {
      el += dt;
      if (!second && el >= (P.gap || 0.4)) {
        second = true;
        hitCircle(w2, en, en.x, en.y, P.r2 || 340, en.dmg(P.dmg2 || 18), { team: 'enemy', knockback: 200, heavy: true });
        impactFx(w2, en.x - en.facing * 60, en.y, P.r2 || 340, '#c8a070', 14);
        shockwave(w2, en, en.x, en.y, { r0: (P.r2 || 340) * 0.7, r1: (wv.r1 || 620) * 0.85, speed: (wv.speed || 440) * 0.85, width: wv.width || 54, dmg: wv.dmg || 13, color: '#a86a40', delay: 0.35 });
      }
      return false;
    } });
}
function rcHurl(w, e, t) {
  const H = A(e).hurl || {}, tg = farthest(w, e, t);
  e.faceTo(tg);
  const q = pt(w, tg.x, tg.y, 70);
  throwRock(w, e, q.x, q.y, { style: 'brick', r: H.r || 130, time: (H.time || 1.0) + 0.45, throwAt: 0.45, dmg: H.dmg || 22, kb: 200, size: 2.8, fromZ: e.drawH * 0.85,
    onLand(w2, x, y) { addRubble(w2, x, y, 70, H.rubble || 8); } });
  e.startAction({ windup: 0.5, pose: 2, active: 0.4, recover: 0.6, strike(w2, en) { sfx(w2, 'dash', en.x, { vol: 0.5, pitch: 0.45 }); } });
}
function arenaOf(w) { const a = w._ch23Arena; return a && a.world === w ? a : null; }
function rcCharge(w, e, t) {
  const C = A(e).charge || {};
  bossDash(w, e, t, { time: C.time || 0.8, speed: C.speed || 950, dist: C.dist || 1800, width: C.width || 180, dmg: C.dmg || 24, kb: 300, recover: 0.6,
    then(w2, en, info) {
      const stone = info.ob && info.ob.stone;
      if (stone && stone.intact()) { stone.smash(w2, en); en.action = null; en.state = 'chase'; bossDizzy(w2, en, C.dizzy || 3, C.vuln || 1.5, 'DIZZY!'); return; }
      if (info.ob) { en.action = null; en.state = 'chase'; bossDizzy(w2, en, 1.2, null, 'OOF!'); }
    } });
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'COLOSSUS CHARGE!', '#ffb08a');
}
function rcRoar(w, e, t) { chestRoar(w, e, t, A(e).roar || { r: 400, time: 1.2, dmg: 10, stun: 1 }); }
function rcFissure(w, e, t) {
  const F = A(e).fissure || {}, a = e.angleTo(t), L = F.len || 200, n = F.n || 3;
  e.faceAngle(a); e.aimAngle = a;
  for (let i = 0; i < n; i++) {
    const x1 = e.x + Math.cos(a) * (e.r * 0.5 + L * i), y1 = e.y + Math.sin(a) * (e.r * 0.5 + L * i);
    const x2 = x1 + Math.cos(a) * L, y2 = y1 + Math.sin(a) * L;
    e.trackTel(w.fx.telegraphLine(x1, y1, x2, y2, F.width || 110, (F.time || 0.8) + i * (F.gap || 0.35), { onDone: (w2) => {
      if (e._killed) return;
      hitLine(w2, e, x1, y1, x2, y2, F.width || 110, e.dmg(F.dmg || 20), { team: 'enemy', knockback: 180, heavy: true });
      for (let j = 0; j <= 3; j++) stoneDust(w2, x1 + (x2 - x1) * j / 3, y1 + (y2 - y1) * j / 3, 5, 40);
      w2.fx.decal((x1 + x2) / 2, (y1 + y2) / 2, L * 0.45, 'rgba(30,18,12,0.45)', 4);
      w2.shake(6, 0.2); sfx(w2, 'hit_heavy', x2, { vol: 0.6, pitch: 0.6 });
    } }));
  }
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'FISSURE STOMP!', '#ffb08a');
  e.startAction({ windup: F.time || 0.8, pose: 2, active: 0.3 + (F.gap || 0.35) * (n - 1), recover: 0.6, strike(w2, en) { w2.shake(8, 0.3); sfx(w2, 'hit_heavy', en.x, { vol: 0.8, pitch: 0.5 }); } });
}
function rcJuggle(w, e, t) {
  const J = A(e).juggle || {}, n = J.n || 3;
  const ps = farthestN(w, e, n);
  for (let i = 0; i < n; i++) {
    const p = ps[i] || ps[0] || t, rr = ps[i] ? 0 : rng.range(120, 260), ang = rng.range(0, TAU);
    const q = pt(w, p.x + Math.cos(ang) * rr, p.y + Math.sin(ang) * rr * 0.75, 60);
    throwRock(w, e, q.x, q.y, { style: 'rock', r: J.r || 110, time: (J.time || 1.0) + 0.4 + i * (J.gap || 0.3), throwAt: 0.4 + i * (J.gap || 0.3), dmg: J.dmg || 18, kb: 180, size: 2.0, fromZ: e.drawH * 0.85 });
  }
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'BOULDER JUGGLE!', '#ffb08a');
  e.startAction({ windup: 0.45, pose: 2, active: 0.3 + n * (J.gap || 0.3), recover: 0.5,
    during(w2, en, dt, k) { en.facing = Math.sin(w2.time * 8) > 0 ? 1 : -1; return false; } });
}
function rcSweep(w, e, t) {
  const S = A(e).sweep || {}, ang = e.angleTo(t), arc = (S.arc || 270) * DEG, R = S.r || 360;
  e.faceAngle(ang); e.aimAngle = ang;
  const tel = w.fx.telegraphCone(e.x, e.y, ang, arc, R, S.time || 1.0, { follow: e });
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'PILLAR SWEEP!', '#ff8a6a');
  e.startAction({ windup: S.time || 1.0, tel, pose: 2, active: 0.25, recover: 0.8,
    windupTick(w2, en, dt, k) { en.sxMul = 1 - 0.06 * k; },
    strike(w2, en) {
      en.sxMul = 1;
      hitArc(w2, en, en.x, en.y, ang, arc, R, en.dmg(S.dmg || 28), { team: 'enemy', knockback: 280, heavy: true });
      w2.fx.slash(en.x, en.y - en.drawH * 0.3, ang, R * 0.9, Math.min(arc, 5.2), '#d8b898', 0.3);
      w2.particles.burst('debris', en.x + Math.cos(ang) * R * 0.5, en.y + Math.sin(ang) * R * 0.4, 16, { colors: STONE, r: 80 });
      w2.shake(10, 0.35); sfx(w2, 'hit_heavy', en.x, { vol: 0.8, pitch: 0.5 });
    } });
}
/** Phase 3: Charge the Camp - a long run toward the camp side; a ballista hit mid-run knocks him down. */
function rcCamp(w, e, t) {
  const C = A(e).camp || {}, ar = arenaOf(w), b = w.arena.bounds;
  e.mem.campCd = C.every || 18;
  const camp = ar && ar.camp ? ar.camp : { x: b.x + b.w / 2, y: b.y + b.h - 40 };
  const a = Math.atan2(camp.y - e.y, camp.x - e.x);
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'THE CAMP!', '#ff5a4a');
  sfx(w, 'boss_roar', e.x, { vol: 1, pitch: 0.7 });
  e.mem.camps = (e.mem.camps || 0) + 1;
  bossDash(w, e, t, { angle: a, time: C.time || 1.2, speed: C.speed || 720, dist: 2600, width: C.width || 200, dmg: C.dmg || 30, kb: 320, recover: 0.2, camp: true,
    then(w2, en, info) {
      const stone = info.ob && info.ob.stone;
      en.action = null; en.state = 'chase';
      if (stone && stone.intact()) { stone.smash(w2, en); bossDizzy(w2, en, (A(en).charge || {}).dizzy || 3, C.vuln || 1.5, 'DIZZY!'); return; }
      bossDizzy(w2, en, C.pant || 4, C.vuln || 1.5, 'PANTING!');
    } });
}
/** Called by the camp ballista (story_arena_ch23.js) when the harpoon lands. -> 'down' | 'stun'. */
export function colossusHarpooned(w, e, stun = 2) {
  const C = A(e).camp || {};
  const run = !!e.mem.campRun;
  e.interrupt(w);
  e.mem.campRun = false;
  if (run) { bossDizzy(w, e, C.down || 3, C.vuln || 1.5, 'KNOCKED DOWN!'); e.mem.downs = (e.mem.downs || 0) + 1; return 'down'; }
  bossDizzy(w, e, stun, null, 'HARPOONED!');
  return 'stun';
}
export const COLOSSUS_KIT = {
  aura: 'dust',
  attacks: [
    { id: 'fist', weight: (w, e, d) => (d < 400 ? 2.5 : 0.5), start: rcFist },
    { id: 'hurl', weight: (w, e, d) => (d > 280 ? 2.5 : 0.8), start: rcHurl },
    { id: 'charge', weight: (w, e, d) => (d > 240 ? 2.4 : 0.6), start: rcCharge },
    { id: 'roar', weight: (w, e, d) => (d < 430 ? (hpK(e) < 0.35 ? 2.5 : 1.6) : 0.3), start: rcRoar },
    { id: 'giants', weight: (w, e) => (hpK(e) <= 0.65 && e.hornCd <= 0 && w.enemyCount() < ((A(e).giants || {}).max || 12) ? 4 : 0), start: (w, e, t) => callTroop(w, e, t, A(e).giants, 'CALL THE GIANTS!') },
    { id: 'fissure', weight: (w, e, d) => (hpK(e) <= 0.65 && d > 140 ? 2.2 : 0), start: rcFissure },
    { id: 'juggle', weight: (w, e, d) => (hpK(e) <= 0.65 && d > 200 ? 2 : 0), start: rcJuggle },
    { id: 'sweep', weight: (w, e, d) => (hpK(e) < 0.35 && d < 420 ? 3 : 0), start: rcSweep },
    { id: 'camp', weight: (w, e) => (hpK(e) < 0.35 && !(e.mem.campCd > 0) ? 4.5 : 0), start: rcCamp },
  ],
  update(w, e, dt) {
    bossTick(w, e, dt);
    const m = e.mem;
    if (!m.rage && hpK(e) < 0.35) {   // phase 3: he tears a pillar out of the ruins
      m.rage = true; bossRage(e); e.speed = e.baseSpeed * 1.05 * 1.25; e.atkSpeed = (e.atkSpeed || 1) * 1.15; m.campCd = 2;
      w.fx.sticker(e.x, e.y - e.drawH - 80, 'COLOSSUS RAGE!', '#ff6a4a'); w.shake(14, 0.7); sfx(w, 'boss_roar', e.x, { vol: 1, pitch: 0.6 });
    }
  },
  phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, 'WAR DRUMS!', '#ffd23f'); e.hornCd = 0; },
  top(ctx, w, e) { dizzyStars(ctx, w, e); },
};
export const CH23_KITS = { frostmane_ape: FROSTMANE_KIT, red_colossus: COLOSSUS_KIT };

// ==================================================================== kills: rider dismounts
const DISMOUNT = { wm_wolfrider: ['wm_club', 'wm_wolf'], rm_bullrider: ['rm_rope', 'rm_bull'] };
/** StoryObjective.onKill hook: riders jump off (monkey + the mount keeps fighting). -> spawned enemies. */
export function ch23OnKill(obj, e) {
  const w = obj && obj.world;
  if (!w || !e || w.over) return [];
  const pair = DISMOUNT[e.type];
  if (!pair) return [];
  if (obj.m) obj.m.riders = (obj.m.riders || 0) + 1;
  const out = [];
  pair.forEach((id, i) => {
    const q = pt(w, e.x + (i ? -30 : 34), e.y + (i ? -6 : 12), 24);
    const n = w.spawnEnemy(id, q.x, q.y, { portal: false });
    if (!n) return;
    n.noSpawnFx = true; n.mem.noDrop = true; n.alpha = 1;
    if (i === 1) { n.cd3 = 0.8; n.target = e.target || null; }   // the mount keeps hunting / charging right away
    out.push(n);
    if (obj.spawner && obj.spawner.spawned) obj.spawner.spawned.push(n);
  });
  w.particles.burst('dust', e.x, e.y, 12, { r: 40 });
  w.fx.number(e.x, e.y - (e.drawH || 120) - 10, 0, { text: 'JUMPS OFF!', color: '#ffe08a' });
  return out;
}
