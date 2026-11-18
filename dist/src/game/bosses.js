// Boss framework (GDD §4.6). A boss is an Enemy (enemy.js) whose AI is delegated here: setupBoss() once from the
// constructor, updateBoss() every step. Attack patterns live in bosses_kits.js, shared effects in bosses_fx.js.
// Flow: intro ('bossIntro' {boss, name, subtitle} -> World letterbox + camera focus + HUD name card) ->
// phase 1 -> at <= 50% HP: roar (invulnerable, 'bossPhase' {boss, phase: 2}) + kit.phase2 -> phase 2 -> death.
// This module must NOT import enemy.js (enemy.js imports it).
import { rng } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { assets } from '../core/assets.js';
import { Q } from '../core/quality.js';
import { renderRig, setMeshCells } from '../core/bossrig.js';
import { BOSS_RIG, BOSS_RIGS } from '../data/bossrigs.js';
import { sfx } from './enemy_ai.js';
import { KITS } from './bosses_kits.js';
import { KITS_V2 } from './bosses_v2.js';
import { KITS_V3 } from './bosses_v3.js';
import { KITS_V4 } from './bosses_v4.js';
import { KITS_V5 } from './bosses_v5.js';
import { addSignatures } from './boss_signatures.js';
import { bossRage } from './boss_rage.js';
import { addCh1Kits } from './bosses_ch1.js';   // Chapter 1 bosses: the three Zhang brothers (data/enemies_ch1.js)

// V2: yeti_king, scorpion_queen, cinder_drake; V3: toad_king, storm_griffin, crystal_spider;
// V4: jade_dragon, white_tiger, black_tortoise, vermilion_phoenix, thunder_qilin, panda_sage, lotus_koi;
// V5: dream_baku, lion_dog, scarab_pharaoh, cloud_whale, star_jelly
Object.assign(KITS, KITS_V2, KITS_V3, KITS_V4, KITS_V5);
addCh1Kits(KITS);
addSignatures(KITS);   // every beast boss: its own hard-to-dodge move (game/boss_signatures.js)

const TAU = Math.PI * 2;
const ROAR = 1.3;

/** Called from the Enemy constructor for boss defs. Sets world.boss. */
export function setupBoss(world, e) {
  const def = e.def;
  e.phase = 1;
  e.kit = KITS[def.id] || KITS[def.kitOf] || KITS.goblin_king;   // kitOf: borrow another boss's attack kit (Explore dungeon bosses, data/enemies_exd.js)
  e.state = 'chase'; e.stateT = 0; e.invulnerable = false;
  e.atkCd = 1.0; e.lastAtk = null; e.prevAtk = null;
  e.introDone = false; e.roarT = 0;
  e.hornCd = 7; e.raiseCd = 9; e.crystalCd = 8;
  e.mass = def.mass || 60; e.knockResist = 1;
  e.stepT = 0; e.spinDir = 1; e.boomT = 0; e.finalBoom = false;
  e.auraColor = def.aura || '#ff5a2a';
  e.lightColor = null;
  // a helper boss arriving later never takes the big bar from a living boss (user 2026-11-01: the bar jumped to the LAST helper, and when that
  // one died first the other bars vanished) - it gets its own small bar (hud_banners.js drawHelperBars)
  if (!world.boss || world.boss === e || world.boss.dead || world.boss._killed || !(world.boss.hp > 0)) world.boss = e;
  world.events.on('bossIntro', (d) => { if (d && d.boss === e) e.introDone = true; });
  applyWorldBoss(world, e);
  if (e.kit.setup) e.kit.setup(world, e);           // V4: per-kit one-time setup (e.g. Solara's rebirth hook)
}

/**
 * World Boss hook (prep, OFF unless the room sets world.worldBoss = {on: true, players?, ...overrides}). Merges the
 * def's `worldBoss` tunables (data/enemies.js WORLD_BOSS_DEFAULTS) with the room's overrides and scales the boss.
 */
export function applyWorldBoss(world, e) {
  const room = world.worldBoss;
  if (!room || !room.on) return null;
  const WB = Object.assign({}, e.def.worldBoss || null, room);
  const nP = Math.max(1, room.players || world.players.length || 1);
  const mul = (WB.hpScale || 1) * (1 + (WB.perPlayerHp || 0) * (nP - 1));
  e.maxHp = e.hp = Math.max(1, Math.round(e.maxHp * mul));
  e._lastHp = e.hp;
  e.dmgMul *= WB.dmgScale || 1;
  e.mem.wb = WB;
  if (WB.noDeath) {                                   // the shared HP pool lives on the server: never die in one attempt
    const prev = e.cheatDeath;
    e.cheatDeath = (w, src) => (prev && prev(w, src)) || (e.hp = 1, true);
  }
  return WB;
}
/** World Boss enrage timer (no-op unless applyWorldBoss set e.mem.wb.enrageAt). */
function worldBossTick(world, e) {
  const WB = e.mem.wb;
  if (!WB || !(WB.enrageAt > 0) || e.mem.enraged || e.age < WB.enrageAt) return;
  e.mem.enraged = true;
  bossRage(e);
  e.atkSpeed *= WB.enrageSpeed || 1.3;
  world.fx.sticker(e.x, e.y - e.drawH - 60, 'ENRAGE!', '#ff4d4d');
  world.fx.flashScreen('#ff2030', 0.5, 0.4);
  sfx(world, 'boss_roar', e.x, { vol: 1, pitch: 0.7 });
}

/** Per-step boss AI (never interrupted by stuns; stun/freeze only pause it between attacks). */
export function updateBoss(world, e, dt, sm) {
  const def = e.def, kit = e.kit;
  if (!e.introDone) {
    e.introDone = true;
    world.events.emit('bossIntro', { boss: e, name: e.name, subtitle: def.subtitle });
    return;
  }
  e.hornCd -= dt; e.raiseCd -= dt; e.crystalCd -= dt;
  if (e.mem.wb) worldBossTick(world, e);
  if (kit.update) kit.update(world, e, dt);
  if (e.phase === 2 && Math.random() < dt * 14) {
    world.particles.emit(kit.aura || 'ember', e.x + rng.range(-e.r, e.r), e.y - rng.range(0.1, 0.9) * e.drawH, { n: 1 });
  }
  // ---- phase change
  if (e.phase === 1 && e.hp <= e.maxHp * ((def.phase2 && def.phase2.at) || 0.5)) { enterPhase2(world, e); return; }
  if (e.roarT > 0) {
    e.roarT -= dt;
    e.chargeK = 1;
    if (Math.random() < dt * 30) world.particles.emit('dust', e.x + rng.range(-e.r * 1.5, e.r * 1.5), e.y, { n: 1 });
    if (e.roarT <= 0) {
      e.invulnerable = false; e.state = 'chase'; e.chargeK = 0;
      if (kit.phase2) kit.phase2(world, e);
    }
    return;
  }
  // ---- running attack
  if (e.action) { e.runAction(dt, world, sm); return; }
  const t = e.target;
  if (!t) { e.wander(world, dt, sm); return; }
  if (e.stunned) return;
  e.atkCd -= dt * e.atkSpeed;
  const d = e.distTo(t);
  if (e.atkCd <= 0 && chooseAttack(world, e, t, d)) return;
  // ---- movement (approach to preferred distance, footsteps)
  if (kit.move) kit.move(world, e, dt, t, sm);
  else {
    e.steerTo(world, t.x, t.y, e.speed * sm, dt, def.keepDist || 200);
    e.faceTo(t);
  }
  if (e.moving) {
    e.stepT -= dt;
    if (e.stepT <= 0) {
      e.stepT = 0.25;
      world.particles.burst('dust', e.x + rng.range(-e.r * 0.6, e.r * 0.6), e.y, 3, { r: 14 });
      if (!def.hover && !e.mem.hidden) { world.shake(def.id === 'eclipse_colossus' ? 2.5 : 1.5, 0.08); sfx(world, 'step', e.x, { vol: 0.35, pitch: 0.45 }); }
    }
  }
}

function chooseAttack(world, e, t, d) {
  const list = e.kit.attacks;
  const W = e._w || (e._w = new Array(list.length).fill(0));
  let total = 0;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    let w = Math.max(0, a.weight(world, e, d, t) || 0);
    if (a.id === e.lastAtk) w *= a.id === e.prevAtk ? 0 : 0.3;     // never the same attack 3x in a row
    W[i] = w; total += w;
  }
  if (total <= 0) return false;
  let r = rng.next() * total, pick = list[list.length - 1];
  for (let i = 0; i < list.length; i++) { r -= W[i]; if (r <= 0) { pick = list[i]; break; } }
  e.prevAtk = e.lastAtk; e.lastAtk = pick.id;
  const def = e.def, gap = def.gap || [1.6, 2.6];
  e.atkCd = rng.range(gap[0], gap[1]) * (e.phase === 2 ? ((def.phase2 && def.phase2.gapMul) || 0.8) : 1);
  e.faceTo(t);
  pick.start(world, e, t, d);
  return true;
}

function enterPhase2(world, e) {
  const def = e.def, P = def.phase2 || {};
  e.phase = 2;
  bossRage(e);
  e.interrupt(world);
  e.cancelTels();
  e.speed = e.baseSpeed * (P.speedMul || 1.1);
  e.roarT = ROAR; e.invulnerable = true; e.state = 'roar'; e.chargeK = 1;
  e.atkCd = 0.7;
  world.events.emit('bossPhase', { boss: e, phase: 2 });
  world.fx.sticker(e.x, e.y - e.drawH - 40, 'ENRAGED!', '#ff4d4d');
  world.fx.flashScreen('#ff2030', 0.4, 0.35);
  world.fx.ring(e.x, e.y, 40, 700, '#ff5a4a', 0.7, 14);
  world.shake(16, 1.0);
  world.slowT = Math.max(world.slowT, 0.5);
  sfx(world, 'boss_roar', e.x, { vol: 1, pitch: 0.85 });
  for (const p of world.players) {                 // the roar shoves nearby heroes back
    if (p.downed || p.dead) continue;
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d < 340 && p.applyKnockback) p.applyKnockback(p.x - e.x, p.y - e.y, 280 * (1 - d / 400));
  }
}

/** Sprite pose override: roar (phase change / intro) -> 3. null = default state-based pose. */
const CHARGE_MOVES = /zigzag|charge|dive|rush|ram/, CAST_MOVES = /horn|orbs|lightning|embers|snowballs|breath|meteors|halo/;
export function bossPose(e) {
  if (e._killed) return 3;
  // 6-pose bosses (the baby qilin: enemies/<id>_4 roar / cast, _5 special charge; user 2026-10-29 "ทำเฟรมตัวบอสให้เยอะขึ้น มีท่าเยอะขึ้น")
  if (e.frames && e.frames.length > 5) {
    if (e.state === 'roar') return 4;
    if (e.state === 'windup' && e.lastAtk) { if (CHARGE_MOVES.test(e.lastAtk)) return 5; if (CAST_MOVES.test(e.lastAtk)) return 4; }
  }
  if (e.state === 'roar') return 3;
  const w = e.world;
  if (w && w.cinematicT > 0) return w.cinematicT > 1.9 ? 0 : w.cinematicT > 1.25 ? 2 : 3;
  return null;
}
/** True while the boss should tremble (roar / intro roar / death throes). */
export function bossRoaring(e) {
  const w = e.world;
  return e.state === 'roar' || (w && w.cinematicT > 0 && w.cinematicT < 1.25) || (e._killed && e.dying > 0.5);
}

// =================================================================== auto-rig (src/core/bossrig.js)
const XFADE = 0.08;   // s crossfade when the base frame changes
/** True when bosses are drawn through the mesh rig (master switch + Options > Graphics > Boss Animation). */
export function bossRigOn(e) { return BOSS_RIG && Q.bossRig !== false && !!e.frames && assets.has(e.frames[0]); }
/** Boss state -> rig drive (see poseTargets in bossrig.js). */
export function bossRigDrive(e, w) {
  const cin = w && w.cinematicT > 0 ? w.cinematicT : 0;
  let windup = e.state === 'windup' ? e.chargeK : -1, strikeT = -1, recover = -1, roar = e.state === 'roar' ? 1 : 0;
  if (e.state === 'strike') strikeT = Math.max(0, (e.strikeDur || 0.15) - e.stateT);
  else if (e.state === 'recover') recover = Math.max(0, Math.min(1, 1 - e.stateT / Math.max(0.01, e.recoverDur)));
  if (cin > 0) {                                   // intro: idle -> wind-up (frame 2) -> roar (frame 3), see bossPose
    if (cin <= 1.9 && cin > 1.25) windup = (1.9 - cin) / 0.65;
    else if (cin <= 1.25) { roar = 1; windup = -1; }
  }
  return {
    t: e.age, tw: w ? w.time : e.age, wx: e.x, wy: e.y - e.z,
    move: (e.moving || e.wasMoving) && !e.flying && !e.def.static && !(e.z > 4) ? 1 : 0, phase: e.anim * 4 * Math.PI,
    windup, strikeT, recover, roar, hitAt: e.flashAt,
    dead: e._killed ? Math.max(0, Math.min(1, 1 - e.dying / (e.dieDur || 2.4))) : -1,
    air: e.z > 4, rage: e.phase === 2,
  };
}
/**
 * Draw the boss through the auto-rig. o: {x, y, h, sx, sy, alpha, flip, flash, tint, tintAlpha, debug}.
 * Returns false (caller uses drawSprite) when the art isn't loaded / readable.
 */
export function renderBossRig(ctx, w, e, fi, o) {
  const id = e.frames[fi];
  if (!assets.has(id)) return false;
  const bag = e._rig || (e._rig = { fi: -1 });
  if (fi !== bag.fi) {
    if (bag.fi >= 0) { bag.prevFi = bag.fi; bag.fadeAt = e.age; }
    bag.fi = fi;
  }
  setMeshCells(Q.lod >= 2 ? 50 : 80);              // Low / Potato: coarser mesh (~90 triangles)
  const img = assets.img(id), b = assets.bounds(id), rb = assets.bounds(e.frames[0]);
  let prev = null, fade = 1;
  if (bag.prevFi != null && e.age - bag.fadeAt < XFADE && assets.has(e.frames[bag.prevFi])) {
    const pid = e.frames[bag.prevFi], pb = assets.bounds(pid);
    prev = { img: assets.img(pid), frame: bag.prevFi, ax: pb.footX, ay: pb.y + pb.h };
    fade = (e.age - bag.fadeAt) / XFADE;
  }
  return renderRig(ctx, bag, {
    img, frame: fi, tpl: BOSS_RIGS[e.def.id] || null, key: e.def.id, drive: bossRigDrive(e, w),
    x: o.x, y: o.y, scale: o.h / Math.max(1, rb.h), ax: b.footX, ay: b.y + b.h, sx: o.sx, sy: o.sy, flip: o.flip,
    alpha: o.alpha, flash: o.flash, tint: o.tint, tintAlpha: o.tintAlpha, worldH: e.drawH, prev, fade, debug: o.debug,
  });
}

// =================================================================== death
export function bossDie(world, e) {
  if (e.def.clone) {   // a panda copy just pops (game/enemy_panda.js): no slow motion, no flash, no explosions
    e.dieDur = e.dying = 0.45; e.boomT = 99; e.finalBoom = true; e.chargeK = 0;
    world.fx.burst(e.x, e.y - e.drawH * 0.4, 120, e.auraColor);
    world.particles.burst('dust', e.x, e.y - 40, 16, { r: 80 });
    sfx(world, 'portal', e.x, { vol: 0.5, pitch: 1.5 });
    return;
  }
  e.dieDur = e.dying = 2.4; e.boomT = 0.1; e.finalBoom = false; e.chargeK = 0;
  world.slowT = Math.max(world.slowT, 1.4);
  world.shake(18, 1.0);
  world.fx.flashScreen('#ffffff', 0.5, 0.75);
  world.hitstop(0.12);
  sfx(world, 'boss_roar', e.x, { vol: 1, pitch: 0.6 });
  for (const en of world.enemies) if (en !== e && !en._killed && en.def && en.def.static) { en.hp = 0; en._killed = true; en.die(world, null); }
  if (e.kit.death) e.kit.death(world, e);
}
export function bossDeathTick(world, e, dt) {
  const def = e.def;
  e.boomT -= dt;
  if (e.boomT <= 0 && e.dying > 0.5) {
    e.boomT = 0.17;
    const x = e.x + rng.range(-e.r, e.r), y = e.y - rng.range(0.15, 0.9) * e.drawH;
    world.fx.burst(x, y, rng.range(50, 95), e.auraColor);
    world.particles.burst('blood_goo', x, y, 6, { color: def.blood || '#6aa832' });
    world.shake(5, 0.15);
    sfx(world, 'explosion', x, { vol: 0.4, pitch: rng.range(0.7, 1.2) });
  }
  if (!e.finalBoom && e.dying <= 0.5) {
    e.finalBoom = true;
    world.fx.burst(e.x, e.y - e.drawH * 0.4, 320, e.auraColor);
    world.fx.ring(e.x, e.y, 40, 900, '#fff3c0', 0.8, 18);
    world.particles.burst('debris', e.x, e.y - e.drawH * 0.3, 40, { r: e.r });
    world.particles.burst('holy', e.x, e.y - e.drawH * 0.4, 30, { r: e.r });
    world.particles.burst('blood_goo', e.x, e.y - e.drawH * 0.4, 24, { color: def.blood || '#6aa832' });
    world.fx.flashScreen('#fff6e0', 0.45, 0.7);
    world.shake(22, 0.6);
    sfx(world, 'explosion', e.x, { vol: 1, pitch: 0.55 });
  }
  if (e.kit.deathTick) e.kit.deathTick(world, e, dt);
}

// =================================================================== rendering hooks (called by Enemy)
export function renderBossGround(ctx, world, e) {
  if (e.kit.ground) e.kit.ground(ctx, world, e);
  if ((e._killed && e.dying < 0.5) || e.mem.hidden) return;
  const p2 = e.phase === 2, pul = 0.5 + 0.5 * Math.sin(world.time * (p2 ? 7 : 3));
  const c = p2 ? '#ff2a2a' : e.auraColor;
  ctx.save();
  ctx.fillStyle = rgba(c, (p2 ? 0.16 : 0.08) + 0.06 * pul);
  ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r * 2.2, e.r * 0.9, 0, 0, TAU); ctx.fill();
  if (p2 || e.state === 'roar') {
    ctx.lineWidth = 4; ctx.strokeStyle = rgba(c, 0.45 + 0.35 * pul);
    ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r * 2.2 + pul * 10, e.r * 0.9 + pul * 4, 0, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}
export function renderBossTop(ctx, world, e) {
  if (e.kit.top) e.kit.top(ctx, world, e);
  if (e._killed || e.mem.hidden) return;
  if (e.charge && e.state === 'windup' && e.chargeK > 0) {
    const k = e.chargeK;
    glow(ctx, e.x + e.facing * e.drawH * 0.05, e.y - e.drawH * 0.52, 40 + 90 * k, e.charge, 0.35 + 0.5 * k);
  }
  if (e.state === 'roar') glow(ctx, e.x, e.y - e.drawH * 0.6, 180, '#ff3a2a', 0.25 + 0.15 * Math.sin(world.time * 20));
  const A = e.action;
  if (A && A.top) A.top(ctx, world, e);
}
export function bossLights(L, world, e) {
  if (e.kit.lights) e.kit.lights(L, world, e);
  if ((e._killed && e.dying < 0.3) || e.mem.hidden) return;
  const p2 = e.phase === 2;
  L.add(e.x, e.y - e.drawH * 0.45, 440, { color: e.auraColor, intensity: 0.5, glow: 0.3, cut: 0.75 });
  if (p2) L.add(e.x, e.y - e.drawH * 0.3, 300, { color: '#ff3020', intensity: 0.35 + 0.15 * Math.sin(world.time * 7), glow: 0.5, cut: 0.4 });
  if (e.charge && e.state === 'windup') L.add(e.x, e.y - e.drawH * 0.5, 160 + 200 * e.chargeK, { color: e.charge, intensity: 0.5 + 0.5 * e.chargeK, glow: 0.8 });
}
