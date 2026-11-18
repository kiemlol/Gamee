// STORY MODE monsters - Chapter 1 "The Monkeys Behind the Hill" (docs/design/story_territory_worldboss.md §3.6).
// Ordinary animals only (no magic, no glow). Same pattern as game/explore_monsters.js: each def CLONES an existing
// monster (its AI + attack numbers) and overrides look / name / stats, registered at run time into data/enemies.js
// ALL_ENEMIES only (never ENEMIES), so biome pools, the Codex lists and the roguelite never spawn them.
// New AIs (added to the shared AI table): 'sling' (kites, lobs a stone at a ground circle), 'coconut' (big lob that
// lands on a red circle), 'snatcher' (runs to a fruit basket / flees with the fruit: driven by story_room.js), 'bellthief'
// (runs a checkpoint route, pants every few seconds: driven by story_room.js), 'cage' (a static prop target).
// Boss kit 'blackback_ape' (KITS): Chest Beat (stun roar), Ground Pound (2 shockwaves), Boulder Toss, Knuckle Rush
// (wall = dizzy), phase 2 (<= 60 %): Call the Troop (every 25 s), Log Sweep, Rush x3; phase 3 (< 30 %): Rage (+20 %
// speed), Tree Climb (coconut rain + leap slam, then pants 3 s taking x1.5 damage). At 1 HP he does not die: he retreats
// (story_room.js turns that into the win).
// Art: enemies/<id>_0..3 (idle, walk, wind-up, attack; Codex sheets, prompts assets/src/story_ch1/en_*.txt) and
// bosses/blackback_ape_0..3. Variants reuse an approved design: monkey_snatcher = the Coconut Thrower art (fruit basket on
// its back) drawn smaller, monkey_bellthief = the Sling Monkey art, tusker_boar = the Wild Boar art drawn bigger.
import { ALL_ENEMIES } from '../data/enemies.js';
import { assets } from '../core/assets.js';
import { rng } from '../core/math.js';
import { AI, approach, kite, sfx, inBounds, rayToBounds, impactFx, charge, TAU } from './enemy_ai.js';
import { lobShot } from './enemy_v2_fx.js';
import { hitCircle, hitArc } from './combat.js';
import { KITS } from './bosses_kits.js';
import { shockwave } from './bosses_fx.js';
import { bossRage } from './boss_rage.js';
import { CH23_MONSTERS, CH23_AI, CH23_KITS } from './story_monsters_ch23.js';   // Chapters 2-3 (white / red troops, Frostmane, Red Colossus)

const DEG = Math.PI / 180;
const BLOOD = '#8a5a3a';
/** id -> {base, kind 'enemies'|'bosses'|'minions', sprite? (art of another def), over}. */
export const STORY_MONSTERS = {
  monkey_club: { base: 'goblin_grunt', kind: 'enemies',
    over: { name: 'Club Monkey', hp: 28, dmg: 8, speed: 150, windup: 0.45, height: 96, r: 21, blood: BLOOD, death: 'mud' } },
  monkey_sling: { base: 'goblin_archer', kind: 'enemies',
    over: { name: 'Sling Monkey', hp: 20, dmg: 7, speed: 135, ai: 'sling', keepDist: 380, aimTime: 0.6, cooldown: 2.3, lobR: 58, lobTime: 0.8, height: 94, r: 20, blood: BLOOD, death: 'mud' } },
  monkey_spear: { base: 'cursed_knight', kind: 'enemies',
    over: { name: 'Bamboo Spear Monkey', hp: 40, dmg: 9, dashDmg: 12, speed: 135, comboHits: 1, range: 104, arc: 50, windup: 0.5, dashTime: 0.5, dashDist: 300, dashSpeed: 900, dashEvery: 5,
      cooldown: 1.6, height: 98, r: 22, mass: 1, knockResist: 0, ccResist: 0, elite: false, glow: null, glowR: 0, blood: BLOOD, death: 'mud' } },
  monkey_coconut: { base: 'goblin_archer', kind: 'enemies',
    over: { name: 'Coconut Thrower', hp: 26, dmg: 10, speed: 115, ai: 'coconut', keepDist: 430, castTime: 0.8, cooldown: 2.8, lobR: 88, lobTime: 1.0, height: 100, r: 22, blood: BLOOD, death: 'mud' } },
  monkey_shield: { base: 'obsidian_beetle', kind: 'enemies',
    over: { name: 'Barrel-Lid Guard', hp: 50, dmg: 9, swingDmg: 7, speed: 115, armor: 0.3, chargeEvery: 999, range: 74, height: 100, r: 24, mass: 3, blood: BLOOD, death: 'mud' } },
  brute_ape: { base: 'goblin_brute', kind: 'enemies',
    over: { name: 'Brute Ape', subtitle: 'Bully of the Bridge', hp: 260, dmg: 20, swingDmg: 13, chargeDmg: 16, height: 176, blood: BLOOD, death: 'mud', elite: true } },
  wild_boar: { base: 'obsidian_beetle', kind: 'enemies',
    over: { name: 'Wild Boar', hp: 70, dmg: 13, swingDmg: 8, speed: 125, armor: 1, chargeTime: 0.7, chargeDist: 520, chargeSpeed: 950, chargeEvery: 4, height: 92, r: 32, blood: BLOOD, death: 'mud' } },
  boar_rider: { base: 'obsidian_beetle', kind: 'enemies',
    over: { name: 'Boar Rider', hp: 118, dmg: 14, swingDmg: 9, speed: 130, armor: 1, chargeTime: 0.7, chargeDist: 560, chargeSpeed: 980, chargeEvery: 3.6, height: 124, r: 34, blood: BLOOD, death: 'mud' } },
  // variants of the approved designs (docs: 11 enemy types, 9 drawn)
  monkey_snatcher: { base: 'goblin_grunt', kind: 'enemies', sprite: 'enemies/monkey_coconut',
    over: { name: 'Fruit Snatcher', hp: 22, dmg: 4, speed: 175, ai: 'snatcher', height: 86, r: 19, blood: BLOOD, death: 'mud' } },
  monkey_bellthief: { base: 'goblin_grunt', kind: 'enemies', sprite: 'enemies/monkey_sling',
    over: { name: 'Bell Thief', hp: 120, dmg: 6, speed: 205, ai: 'bellthief', height: 100, r: 21, mass: 4, knockResist: 0.8, ccResist: 0.3, blood: BLOOD, death: 'mud' } },
  tusker_boar: { base: 'obsidian_beetle', kind: 'enemies', sprite: 'enemies/wild_boar',
    over: { name: 'Tusker Boar', subtitle: 'Old Tusks of the Ridge', hp: 300, dmg: 18, swingDmg: 11, speed: 120, armor: 0.6, chargeTime: 0.75, chargeDist: 600, chargeSpeed: 1000, chargeEvery: 3.2,
      height: 136, r: 44, mass: 6, knockResist: 0.7, ccResist: 0.4, elite: true, blood: BLOOD, death: 'mud' } },
  vine_cage: { base: 'void_crystal', kind: 'minions', sprite: 'props/story_cage',
    over: { name: 'Bamboo Cage', hp: 160, ai: 'cage', drainR: 0, drainRate: 0, glow: null, glowR: 0, height: 150, r: 46, blood: '#7aa04a', death: 'shards' } },
  blackback_ape: { base: 'goblin_king', kind: 'bosses', kit: 'blackback_ape',
    over: { name: 'Old Blackback', subtitle: 'Leader of the Troop', hp: 1800, dmg: 24, speed: 125, height: 330, r: 82, aura: '#a0a0a8', blood: BLOOD, keepDist: 180,
      phase2: { at: 0.6, speedMul: 1.1, gapMul: 0.8 }, gap: [1.4, 2.3] },
    attacks: { horn: { summon: [4, 6], pool: ['monkey_club', 'monkey_club', 'monkey_club', 'monkey_club', 'monkey_sling', 'monkey_sling'], max: 9 },
      chest: { r: 330, time: 1.0, dmg: 10, stun: 1.0 }, pound: { r: 210, time: 1.0, dmg: 26, wave: { r1: 560, speed: 440, width: 54, dmg: 13 } },
      boulder: { r: 120, time: 0.95, dmg: 20 }, rush: { time: 0.7, speed: 980, dmg: 22, width: 150 }, sweep: { arc: 180, r: 300, time: 0.8, dmg: 24 },
      rain: { n: 8, r: 95, dmg: 16, slam: 260, slamDmg: 30, pant: 3, vuln: 1.5 } } },
};
export const STORY_MONSTER_IDS = Object.keys(STORY_MONSTERS);   // Chapter 1 only (tools/story_test.mjs checks their art)
// Chapters 2-3 merged in after the ch1 ids (they clone the ch1 defs, so those register first)
Object.assign(STORY_MONSTERS, CH23_MONSTERS);
/** Every story monster id (Chapters 1-3). */
export const STORY_ALL_IDS = Object.keys(STORY_MONSTERS);
const clone = (o) => JSON.parse(JSON.stringify(o));
const hasArt = (s, stat) => !!s && assets.has(stat ? s : s + '_0');

// ------------------------------------------------------------------ custom AIs
function lobAt(w, e, t, big) {
  const def = e.def, wu = Math.max(0.35, (big ? def.castTime : def.aimTime) || 0.6);
  e.cd = (def.cooldown || 2.4) + wu;
  e.faceTo(t);
  e.startAction({ windup: wu, pose: 2, active: 0.15, recover: 0.45,
    strike(w2, en) {
      const tg = en.target && !en.target.dead ? en.target : t;
      const q = inBounds(w2, tg.x + rng.range(-20, 20), tg.y + rng.range(-14, 14), 50);
      lobShot(w2, en, q.x, q.y, { style: 'mud', r: def.lobR || 60, time: def.lobTime || 0.8, dmg: def.dmg, kind: 'phys', knockback: big ? 140 : 70, size: big ? 1.5 : 0.8,
        fromX: en.x + en.facing * 24, fromY: en.y, fromZ: en.drawH * 0.75 });
      sfx(w2, 'dash', en.x, { vol: 0.3, pitch: big ? 1.1 : 1.6 });
    } });
}
const NEW_AI = {
  sling: { think(w, e, dt, t, sm) { const keep = e.def.keepDist || 380, d = e.distTo(t); if (e.cd <= 0 && d < keep + 260 && d > 60) { lobAt(w, e, t, false); return; } kite(w, e, t, dt, sm, keep); } },
  coconut: { think(w, e, dt, t, sm) { const keep = e.def.keepDist || 430, d = e.distTo(t); if (e.cd <= 0 && d < keep + 300 && d > 60) { lobAt(w, e, t, true); return; } kite(w, e, t, dt, sm, keep); } },
  /** e.mem.goal {x, y} (a basket) / e.mem.exit {x, y} (fleeing with fruit): set by story_room.js. No attacks. */
  snatcher: {
    think(w, e, dt, t, sm) { snatchMove(w, e, dt, sm); },
    idle(w, e, dt, sm) { snatchMove(w, e, dt, sm); },
  },
  /** e.mem.route [{x, y}], e.mem.idx, e.mem.pant (s left), e.mem.runT: set / read by story_room.js. */
  bellthief: {
    think(w, e, dt, t, sm) { thiefMove(w, e, dt, sm); },
    idle(w, e, dt, sm) { thiefMove(w, e, dt, sm); },
    incoming(e, dmg) { return dmg * (e.mem.pant > 0 ? 1.5 : 0.6); },
  },
  cage: { think() {}, idle() {} },
};
function snatchMove(w, e, dt, sm) {
  const m = e.mem, g = m.carry ? m.exit : m.goal;
  if (!g) { e.wander(w, dt, sm); return; }
  e.steerTo(w, g.x, g.y, e.speed * sm * (m.carry ? 0.85 : 1), dt);
  e.faceTo(g);
}
function thiefMove(w, e, dt, sm) {
  const m = e.mem;
  if (m.pant > 0) { m.pant -= dt; e.moving = false; return; }
  const r = m.route && m.route[m.idx || 0];
  if (!r) { e.moving = false; return; }
  e.steerTo(w, r.x, r.y, e.speed * sm, dt);
  e.faceTo(r);
}

// ------------------------------------------------------------------ boss kit: Old Blackback
const A = (e) => e.def.attacks;
const hpK = (e) => e.hp / Math.max(1, e.maxHp);
function farthest(w, e, t) {
  let best = t, bd = -1;
  for (const p of w.alivePlayers ? w.alivePlayers() : []) { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d > bd) { bd = d; best = p; } }
  return best;
}
function bbChest(w, e, t) {
  const C = A(e).chest;
  e.faceTo(t);
  const tel = w.fx.telegraphCircle(e.x, e.y, C.r, C.time, { follow: e });
  sfx(w, 'boss_roar', e.x, { vol: 0.5, pitch: 0.9 });
  let beat = 0;
  e.startAction({ windup: C.time, tel, pose: 2, active: 0.3, recover: 1.2,
    windupTick(w2, en, dt, k) { if (k > beat / 3 + 0.12 && beat < 3) { beat++; w2.shake(4, 0.12); sfx(w2, 'hit_heavy', en.x, { vol: 0.4, pitch: 0.55 }); w2.fx.ring(en.x, en.y - en.drawH * 0.55, 10, 90, '#e8dcc8', 0.25, 6); } },
    strike(w2, en) {
      hitCircle(w2, en, en.x, en.y, C.r, en.dmg(C.dmg), { team: 'enemy', stun: C.stun, knockback: 120 });
      w2.fx.ring(en.x, en.y, 40, C.r * 1.1, '#f2ead8', 0.5, 14);
      w2.particles.burst('dust', en.x, en.y, 16, { r: C.r * 0.5 });
      w2.fx.sticker(en.x, en.y - en.drawH - 40, 'ROAR!', '#e8dcc8');
      w2.shake(10, 0.4);
    } });
}
function bbPound(w, e, t) {
  const P = A(e).pound;
  e.faceTo(t);
  const tel = w.fx.telegraphCircle(e.x, e.y, P.r, P.time, { follow: e });
  sfx(w, 'boss_roar', e.x, { vol: 0.4, pitch: 1.2 });
  e.startAction({ windup: P.time, tel, pose: 2, active: 0.3, recover: 0.8,
    strike(w2, en) {
      hitCircle(w2, en, en.x, en.y, P.r, en.dmg(P.dmg), { team: 'enemy', knockback: 260, heavy: true });
      impactFx(w2, en.x + en.facing * 50, en.y, P.r, '#d8b888', 16);
      shockwave(w2, en, en.x, en.y, { r0: P.r, r1: P.wave.r1, speed: P.wave.speed, width: P.wave.width, dmg: P.wave.dmg, color: '#c89a60', delay: 0.25 });
      shockwave(w2, en, en.x, en.y, { r0: P.r * 0.6, r1: P.wave.r1 * 0.7, speed: P.wave.speed * 0.8, width: P.wave.width, dmg: P.wave.dmg, color: '#a87a4a', delay: 0.75 });
    } });
}
function bbBoulder(w, e, t) {
  const B = A(e).boulder, tg = farthest(w, e, t);
  e.faceTo(tg);
  const q = inBounds(w, tg.x, tg.y, 60);
  lobShot(w, e, q.x, q.y, { style: 'mud', r: B.r, time: B.time + 0.45, throwAt: 0.45, dmg: B.dmg, kind: 'phys', knockback: 200, size: 2.2,
    fromX: e.x + e.facing * 70, fromY: e.y, fromZ: e.drawH * 0.8 });
  e.startAction({ windup: 0.5, pose: 2, active: 0.4, recover: 0.6, strike(w2, en) { sfx(w2, 'dash', en.x, { vol: 0.5, pitch: 0.5 }); } });
}
function bbRush(w, e, t, n = 1) {
  const R = A(e).rush, a = e.angleTo(t), len = rayToBounds(w, e.x, e.y, a, e.r + 8), wall = len < 1600;
  const last = n <= 1;
  charge(w, e, t, { dmg: R.dmg, speed: R.speed * (hpK(e) < 0.3 ? 1.15 : 1), dist: 1600, time: n > 1 || e.mem.chain ? R.time * 0.7 : R.time, width: R.width,
    recover: last && wall ? 2.0 : 0.25, kb: 280, color: '#c8a070' });
  const act = e.action;
  if (act) {
    const end0 = act.end;
    act.end = (w2, en) => {
      if (end0) end0(w2, en);
      if (last && wall) { w2.fx.sticker(en.x, en.y - en.drawH - 40, 'DIZZY!', '#ffe08a'); en.mem.dizzy = 2; }
      if (!last) { const tg = en.target || t; en.mem.chain = true; en.action = null; bbRush(w2, en, tg, n - 1); en.mem.chain = false; }
    };
  }
}
function bbSweep(w, e, t) {
  const S = A(e).sweep, ang = e.angleTo(t), arc = S.arc * DEG;
  e.faceAngle(ang); e.aimAngle = ang;
  const tel = w.fx.telegraphCone(e.x, e.y, ang, arc, S.r, S.time, { follow: e });
  e.startAction({ windup: S.time, tel, pose: 2, active: 0.2, recover: 0.7,
    strike(w2, en) {
      hitArc(w2, en, en.x, en.y, ang, arc, S.r, en.dmg(S.dmg), { team: 'enemy', knockback: 240, heavy: true });
      w2.fx.slash(en.x, en.y - en.drawH * 0.3, ang, S.r * 0.9, arc, '#c8a070', 0.25);
      w2.particles.burst('debris', en.x + Math.cos(ang) * S.r * 0.5, en.y + Math.sin(ang) * S.r * 0.4, 14, { r: 60 });
      sfx(w2, 'hit_heavy', en.x, { vol: 0.7, pitch: 0.6 });
    } });
}
function bbTroop(w, e, t) {
  const H = A(e).horn;
  e.hornCd = 25;
  e.faceTo(t);
  e.startAction({ windup: 0.9, pose: 2, active: 1.2, recover: 0.4,
    strike(w2, en) {
      const n = rng.int(H.summon[0], H.summon[1]) + Math.max(0, (w2.players.length || 1) - 3);
      for (let i = 0; i < n; i++) { const sp = w2.spawnPoint(300); w2.spawnEnemy(i < 4 ? 'monkey_club' : 'monkey_sling', sp.x + rng.range(-40, 40), sp.y + rng.range(-30, 30), { delay: 0.6 + i * 0.12 }); }
      w2.fx.sticker(en.x, en.y - en.drawH - 40, 'CALL THE TROOP!', '#ffd23f');
      w2.shake(6, 0.6); sfx(w2, 'boss_roar', en.x, { vol: 0.9, pitch: 1.2 });
    } });
}
function bbClimb(w, e, t) {
  const R = A(e).rain;
  e.mem.climbCd = 16;
  e.faceTo(t);
  e.untargetable = true;
  sfx(w, 'boss_roar', e.x, { vol: 0.7, pitch: 1.0 });
  w.fx.sticker(e.x, e.y - e.drawH - 40, 'TREE CLIMB!', '#ffd23f');
  const ps = (w.alivePlayers ? w.alivePlayers() : []);
  for (let i = 0; i < R.n; i++) {
    const p = ps.length ? ps[i % ps.length] : t;
    const a = rng.range(0, TAU), rr = i < ps.length ? 0 : rng.range(80, 300);
    const q = inBounds(w, p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr * 0.75, 60);
    lobShot(w, e, q.x, q.y, { style: 'mud', sky: true, fall: 0.5, r: R.r, time: 1.0 + i * 0.22, dmg: R.dmg, kind: 'phys', knockback: 100, size: 1.3 });
  }
  const land = farthest(w, e, t);
  e.startAction({ windup: 1.0 + R.n * 0.22, pose: 2, active: 0.3, recover: R.pant,
    windupTick(w2, en, dt, k) { en.z = Math.min(1, k * 3) * 160; en.alpha = 1 - Math.min(0.6, k * 2); },
    strike(w2, en) {
      const q = inBounds(w2, land.x, land.y, 80);
      en.x = q.x; en.y = q.y; en.z = 0; en.alpha = 1; en.untargetable = false;
      hitCircle(w2, en, en.x, en.y, R.slam, en.dmg(R.slamDmg), { team: 'enemy', knockback: 300, heavy: true });
      impactFx(w2, en.x, en.y, R.slam, '#d8b888', 18);
      en.dmgShield = R.vuln; en.mem.pantT = R.pant;
      w2.fx.sticker(en.x, en.y - en.drawH - 40, 'PANTING!', '#7fe0ff');
    },
    end(w2, en) { en.z = 0; en.alpha = 1; en.untargetable = false; },
    cancel(w2, en) { en.z = 0; en.alpha = 1; en.untargetable = false; } });
}
export const BLACKBACK_KIT = {
  aura: 'dust',
  attacks: [
    { id: 'chest', weight: (w, e, d) => (d < 360 ? (hpK(e) < 0.3 ? 3.5 : 2) : 0.4), start: bbChest },
    { id: 'pound', weight: (w, e, d) => (d < 300 ? 3 : 0.5), start: bbPound },
    { id: 'boulder', weight: (w, e, d) => (d > 280 ? 2.5 : 0.8), start: bbBoulder },
    { id: 'rush', weight: (w, e, d) => (d > 240 ? 2.5 : 0.6), start: (w, e, t) => bbRush(w, e, t, hpK(e) <= 0.6 && rng.chance(0.45) ? 3 : 1) },
    { id: 'troop', weight: (w, e) => (hpK(e) <= 0.6 && e.hornCd <= 0 && w.enemyCount() < A(e).horn.max ? 4 : 0), start: bbTroop },
    { id: 'sweep', weight: (w, e, d) => (hpK(e) <= 0.6 && d < 340 ? 3 : 0), start: bbSweep },
    { id: 'climb', weight: (w, e) => (hpK(e) < 0.3 && !(e.mem.climbCd > 0) ? 5 : 0), start: bbClimb },
  ],
  update(w, e, dt) {
    const m = e.mem;
    if (m.climbCd > 0) m.climbCd -= dt;
    if (m.pantT > 0) { m.pantT -= dt; if (m.pantT <= 0) e.dmgShield = null; }
    if (m.dizzy > 0) { m.dizzy -= dt; e.atkCd = Math.max(e.atkCd, 0.3); }
    if (!m.rage && hpK(e) < 0.3) {   // phase 3: Rage (just angry, not magic)
      m.rage = true; bossRage(e); e.speed = e.baseSpeed * 1.3; e.atkSpeed = (e.atkSpeed || 1) * 1.2;
      w.fx.sticker(e.x, e.y - e.drawH - 80, 'RAGE!', '#ff6a4a'); w.shake(12, 0.6); sfx(w, 'boss_roar', e.x, { vol: 1, pitch: 0.75 });
    }
  },
  phase2(w, e) { w.fx.sticker(e.x, e.y - e.drawH - 80, 'CALL THE TROOP!', '#ffd23f'); e.hornCd = 0; },
};

let done = false;
/** Register the defs (with art fallbacks), the new AIs and the boss kit. Cheap and idempotent. */
export function registerStoryMonsters(force = false) {
  if (done && !force && !STORY_ALL_IDS.some((id) => { const d = ALL_ENEMIES[id], m = STORY_MONSTERS[id]; return d && d.standIn && hasArt(m.sprite || m.kind + '/' + id, d.static); })) return;
  for (const k in NEW_AI) if (!AI[k]) AI[k] = NEW_AI[k];
  for (const k in CH23_AI) if (!AI[k]) AI[k] = CH23_AI[k];
  if (KITS && !KITS.blackback_ape) KITS.blackback_ape = BLACKBACK_KIT;
  if (KITS) for (const k in CH23_KITS) if (!KITS[k]) KITS[k] = CH23_KITS[k];
  for (const id in STORY_MONSTERS) {
    const m = STORY_MONSTERS[id], base = ALL_ENEMIES[m.base];
    if (!base) continue;
    const d = Object.assign({}, base, m.over, { id, biome: 'story', story: true });
    if (base.attacks) d.attacks = clone(base.attacks);
    if (m.attacks) d.attacks = Object.assign(d.attacks || {}, clone(m.attacks));
    const own = m.sprite || (m.kind === 'minions' ? 'enemies/' + id : m.kind + '/' + id);
    const ownArt = m.sprite || (m.kind + '/' + id);
    if (hasArt(ownArt, d.static)) { d.sprite = ownArt; delete d.standIn; }
    else { d.sprite = own === ownArt && base.sprite ? base.sprite : base.sprite; d.standIn = true; }
    d.boss = m.kind === 'bosses'; d.elite = !d.boss && !!d.elite;
    if (m.kind === 'minions') d.minion = true;
    ALL_ENEMIES[id] = d;
    if (d.boss && KITS) KITS[id] = KITS[m.kit] || KITS[m.base];
  }
  done = true;
}
/** Display info for the UI: {id, name, sprite (frame 0), boss, elite}. */
export function storyMonsterInfo(id) {
  registerStoryMonsters();
  const d = ALL_ENEMIES[id];
  if (!d) return null;
  return { id, name: d.name, sprite: d.static ? d.sprite : d.sprite + '_0', boss: !!d.boss, elite: !!d.elite, height: d.height };
}
