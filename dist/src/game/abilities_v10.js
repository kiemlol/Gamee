// V10 hero abilities: Zhao Yun (Spearman, "Dragon of Changshan"). Same contract as abilities_v7.js
// ({ cast(world, player, aim) } on the strike frame), merged into ABILITIES in abilities.js. Numbers live in
// HEROES.zhaoyun.stats (data/heroes.js); damage goes through combat.js (ATK / level / gear / skStats upgrades).
//   zhaoyun_basic  Dragon Spear              quick long thrust (hitArc arc / range) with a white tapered thrust streak.
//   zhaoyun_skill  White Dragon Charge       dash `dist` px in `dur` s (p.bashing: strike pose, brief invuln) leaving a
//                                            blinding white light trail; every foe touched (hitCircle hitR, each once)
//                                            takes dmg, then a thrust ahead (thrustArc / thrustR, thrustDmg). Each foe
//                                            hit rolls stunChance once -> stun s (applyStatus: ccResist applies, so bosses
//                                            with ccResist get a shorter stun - the same rule as every other stun).
//   zhaoyun_ult    Break Through the Ranks   (ultTarget) picks the foe nearest the aim point within `range` (else the
//                                            nearest to him), vanishes in white light (vanishT / untargetable / invuln
//                                            for `warp` s), reappears `behind` px on the FAR side of it (the side
//                                            facing away from where he stood), then a `hits`-hit spear flurry
//                                            (hitCircle r, dmg every gap s) and a final sweep (finalR, finalDmg,
//                                            knockback). Each foe hit rolls stunChance once -> stun s.
//   Trait Lone Rider lives in combat.js (taken damage) + player.js (move speed): no ally within trait.r.
// V10 Zhuge Liang (Mage, "Sleeping Dragon"):
//   zhugeliang_basic  Feather Gust          jade wind blade from the crane-feather fan (FeatherBlade projectile, pierce).
//   zhugeliang_skill  White Dragon Flock    `dragons` glowing white serpent dragons rise from him and dive (staggered by
//                                           `stagger`, `flight` s each) onto the monsters around the aim point (<= reach,
//                                           search r), a different foe each while there are enough (extra dragons take
//                                           the toughest ones again); each impact = hitCircle hitR, dmg, white-jade burst.
//   zhugeliang_ult    Call the East Wind    weather.js ultStorm: a violent storm over the room for `dur` s (dark blue-grey
//                                           grade, rain, wind streaks, lightning). Every `tick` s lightning hits EVERY foe
//                                           in world.enemies for matkDmg x his M.ATK (cs.matk; opts.ignoreDef + flatPower:
//                                           no DEF / M.DEF, no second power curve). Foes are slowed by `slow` and blinded
//                                           (_blindUntil / _blindChance = `miss`, read by combat.js blindMiss: "Miss" pop
//                                           over the target). One storm per side (world._eastWind[side]); recasting
//                                           refreshes it (timer, numbers), never stacks.
//   Trait Grand Strategist (skill cooldown x cdMul) lives in player.js recalcStats.
// V10 Ma Chao (Spearman, "Splendid Lion of Xiliang"):
//   machao_basic   Lion Spear               heavy thrust (hitArc arc / range); while riding (p._mcRide) a wide sweep
//                                           (sweepArc / sweepRange, dmg x sweepMul).
//   machao_skill   Stampede of Light        `horses` glowing rainbow spirit horses (props/machao_horse_N tinted, additive)
//                                           launched `stagger` s apart, galloping `len` px along the aim at `gallop` px/s.
//                                           Each horse sweeps hitLine(prev head -> head, `width`) with its OWN exclude
//                                           set: every foe in the lane is hit once per horse (dmg, small knockback along
//                                           the lane); foes outside the lane are never touched.
//   machao_ult     Iron Cavalry of Xiliang  rides the golden lion-maned war horse (props/machao_horse_N, an effect drawn
//                                           just behind him; p.rideLift lifts his sprite in player.js) for `dur` s:
//                                           speed buff +`speed`, slows / chill cleared every frame, trample = hitCircle
//                                           (trampleR) while moving, each foe once per trampleCd. Ends after `dur` s or
//                                           on an ult re-press (p.onUltRepress, player.js): the horse rears and roars
//                                           (hitCircle roarR, roarDmg). Foes hit: terrified `terror` s x (1 - ccResist)
//                                           (enemy.js _terrorUntil: flee, no attacks; enemy heroes in Bot Battle cannot
//                                           attack, player.js); BOSSES only get a `bossStagger` s stun via applyStatus
//                                           (ccResist applies); all deal `dmgDown` less damage for `weakDur` s
//                                           (_weakUntil / _weakAmt, combat.js weakMul).
//   Trait Xiliang Blood lives in combat.js (xiliangMul / xiliangMark).
// V10 Pang Tong (Mage, "Young Phoenix"):
//   pangtong_basic    Phoenix Ember         glowing ember orb from the phoenix staff (EmberOrb projectile); on impact it
//                                           bursts for dmg x splash on the other foes within splashR.
//   pangtong_skill    Chain-Link Stratagem  a glowing rune circle opens at the aim point (<= reach); after `delay` s
//                                           luminous chains shoot from its rim and wrap EVERY foe inside (hitCircle r):
//                                           dmg + ROOT `root` s (applyStatus root: ccResist applies -> bosses shorter;
//                                           entity.speedMul 0, knockback cleared, and the chain effect pins each rooted
//                                           foe where it was caught). The chains stay, linking each rooted foe to the
//                                           circle, and break with a spark burst when the root ends.
//   pangtong_ult      Ember Storm           weather.js emberStorm: embers + ash over the room for `dur` s (warm grade,
//                                           heat shimmer). Every `tick` s embers burn EVERY foe for matkDmg x his M.ATK
//                                           (ignoreDef + flatPower, no crit; same rule as Call the East Wind). One storm
//                                           per side (world._emberStorm[side]); recasting refreshes it. ONE TEAM STORM
//                                           AT A TIME: casting it ends every running east wind (cutStorms) and Zhuge
//                                           Liang's Call the East Wind ends every running Ember Storm.
//   Trait Phoenix Rebirth lives in combat.js (phoenixRebirth, from handleZeroHp).
// V10 Huang Zhong (Archer, "Veteran Bow of Shu"):
//   huangzhong_basic  Golden Arrow          one strong arrow (GoldArrow projectile, no pierce) with a golden light streak.
//   huangzhong_skill  Crane-Feather Seeker  a big glowing golden arrow (SeekerArrow) LOCKED onto the foe nearest the aim
//                                           point (<= reach from him; else the nearest foe to him in reach). It launches
//                                           a little off-line and steers after the target (turn + turnUp x age rad/s, so
//                                           it always catches up), collides ONLY with its locked target (flies through
//                                           every other foe): dmg (isSkill) + slow `slow` for slowDur s. If the target
//                                           dies first it re-locks onto the foe nearest the arrow; none -> flies on, fades.
//   huangzhong_ult    Rain of Mount Dingjun (ultTarget) a glowing target circle (r) opens at the aim point (<= reach);
//                                           after `delay` s `count` glowing arrows fall into it over `dur` s (landing
//                                           spots spread over the circle, every 4th aimed at a live foe inside it), each
//                                           taking `fall` s to drop; impact = hitCircle hitR, dmg (isUlt) on foes whose
//                                           centre is INSIDE the circle only (filter), sparkle burst + light flash.
//   Trait Never Too Old lives in combat.js (neverTooOldMul): +buff damage while below `below` of max HP.
// Written from the party's point of view (world.enemies / nearestEnemy), so Bot Battle's runAs makes it work for
// red-team heroes too.
import { drawBeast, beastReady } from './beast_sprites.js';   // painted 5-colour dragons (Zhuge Liang skill, 2026-10-25)
import { spawnEffect } from './entity.js';
import { hitArc, hitCircle, hitLine, applyStatus, dealDamage, targetsFor, weatherDmg, areaFoe } from './combat.js';
import { rng, easeOutCubic, angleDiff } from '../core/math.js';
import { glow, rgba, drawSprite, drawShadow } from '../core/render.js';
import { Q } from '../core/quality.js';
import { slashFx, impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { ultStorm, emberStorm } from './weather.js';
import { TN } from './kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const hy = (t) => t.y - (t.height || 80) * 0.5;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Roll the stun chance once per target (rolled = Set of targets that already rolled). Returns true when stunned. */
export function stunRoll(world, t, chance, dur, rolled) {
  if (rolled) { if (rolled.has(t)) return false; rolled.add(t); }
  if (gone(t) || t.invulnerable || !(dur > 0) || !rng.chance(chance)) return false;   // emerging / immune foes: no roll
  applyStatus(t, { stun: dur });
  if (t.status && t.status.stun > 0) {
    if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(world);
    floatLabel(world, t, 'STUN', '#bfe0ff');
    world.particles.burst('spark', t.x, t.y - (t.height || 80) * 0.9, 5, { colors: ['#ffffff', '#cfe6ff', '#7ab8ff'], speed: 0.6 });
    return true;
  }
  return false;
}

// ================================================================== fx
/** White tapered spear-thrust streak from the hero's chest along angle a (len px). */
function thrustFx(world, p, a, len, F, o = {}) {
  const life = o.life || 0.2, w = o.w || 1, x0 = p.x + Math.cos(a) * 20, y0 = chestY(p) + Math.sin(a) * 14;
  const ca = Math.cos(a), sa = Math.sin(a) * 0.78;
  world.fx.light(x0 + ca * len * 0.6, y0 + sa * len * 0.6, len * 0.9, F.main, life + 0.1, 0.8);
  return spawnEffect(world, { x: p.x, y: p.y + 4, life, topLayer: true, render(e, ctx) {
    const k = e.t / life, reach = easeOutCubic(Math.min(1, k * 2.4)), fade = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6;
    const tx = x0 + ca * len * reach, ty = y0 + sa * len * reach, nx = -sa, ny = ca;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [ww, col, al] of [[26, F.alt, 0.22], [13, F.main, 0.55], [5, F.core, 0.95]]) {
      const hw = ww * w * (0.6 + 0.4 * fade);
      ctx.fillStyle = rgba(col, al * fade);
      ctx.beginPath(); ctx.moveTo(x0 + nx * hw * 0.5, y0 + ny * hw * 0.5); ctx.lineTo(tx, ty); ctx.lineTo(x0 - nx * hw * 0.5, y0 - ny * hw * 0.5); ctx.closePath(); ctx.fill();
    }
    glow(ctx, tx, ty, 34 * w, F.core, 0.9 * fade);
    glow(ctx, tx, ty, 70 * w, F.alt, 0.35 * fade);
    ctx.restore();
  } });
}
/** Blinding white light trail of the charge (follows him while dashing, then fades) + glow sprites. */
function lightTrail(world, p, x0, y0, dur, F) {
  const linger = 0.45, life = dur + linger;
  return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { x1: p.x, y1: p.y }, update(e) {
    if (e.t <= dur && !gone(p)) { e.data.x1 = p.x; e.data.y1 = p.y; }
  }, render(e, ctx) {
    const d = e.data, fade = e.t <= dur ? 1 : 1 - (e.t - dur) / linger, h = p.height || 110;
    const ya = y0 - h * 0.42, yb = d.y1 - h * 0.42;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const [w, col, al] of [[86, F.alt, 0.13], [52, F.main, 0.28], [24, F.core, 0.6], [8, F.core, 0.95]]) {
      ctx.strokeStyle = rgba(col, al * fade); ctx.lineWidth = w * (0.55 + 0.45 * fade);
      ctx.beginPath(); ctx.moveTo(x0, ya); ctx.lineTo(d.x1, yb); ctx.stroke();
    }
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = x0 + (d.x1 - x0) * u, y = ya + (yb - ya) * u;
      glow(ctx, x, y, 46 * (0.6 + 0.4 * fade), F.core, 0.35 * fade);
    }
    ctx.restore();
  }, lights(e, L) {
    const fade = e.t <= dur ? 1 : 1 - (e.t - dur) / linger;
    L.add(e.data.x1, e.data.y1 - 50, 300, { color: F.main, intensity: 0.8 * fade, glow: 0.4 });
  } });
}
/** White light column + shards where he vanishes / reappears. */
function warpFlash(world, x, y, h, F, big = 1) {
  world.fx.ring(x, y, 10, 150 * big, F.core, 0.32, 8);
  world.fx.ring(x, y, 6, 95 * big, F.alt, 0.26, 5);
  world.fx.light(x, y - h * 0.5, 320 * big, F.main, 0.4, 1);
  world.particles.burst('holy', x, y - h * 0.5, 12, { r: 26, colors: ['#ffffff', '#dcecff', '#9fcaff'] });
  world.particles.burst('spark', x, y - h * 0.5, 10, { colors: ['#ffffff', F.main, F.alt], speed: 1.3 });
  return spawnEffect(world, { x, y: y + 2, life: 0.36, topLayer: true, render(e, ctx) {
    const k = e.t / 0.36, a = 1 - k, w = 46 * big * (1 - k * 0.6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(x, y - h * 1.6, x, y);
    g.addColorStop(0, rgba(F.core, 0)); g.addColorStop(0.5, rgba(F.core, 0.75 * a)); g.addColorStop(1, rgba(F.main, 0.5 * a));
    ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - h * 1.6, w, h * 1.6);
    glow(ctx, x, y - h * 0.5, h * 0.9 * big, F.core, 0.7 * a);
    ctx.restore();
  } });
}

// ================================================================== abilities
export const ABILITIES_V10 = {
  zhaoyun_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const j = p._zySide = p._zySide ? 0 : 1;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    thrustFx(world, p, a, range, F);
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.85, arc, F.main, F.core,
      { flip: j === 1, dur: 0.16, width: 0.2, edge: F.alt, sparks: false });
    if (hs.length) {
      world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(4, hs.length));
      for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.8);
    }
    sfx(world, 'slash', p.x, { pitch: 1.0 + Math.random() * 0.12, vol: 0.55 });
  } },
  zhaoyun_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a), sp = b.dist / b.dur;
    const hit = new Set(), rolled = new Set();
    p.casting = b.dur + TN('zhaoyun', 'skill', 'castPad'); p.invuln = Math.max(p.invuln, b.dur + TN('zhaoyun', 'skill', 'invulnPad')); p.bashing = b.dur;
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    p.aimAngle = a;
    p.poseF = 3; p.poseT = b.dur + 0.24;
    world.particles.burst('dust', p.x, p.y, 8, { r: 16 });
    world.particles.burst('holy', p.x, chestY(p), 8, { r: 20, colors: ['#ffffff', '#dcecff'] });
    world.fx.ring(p.x, p.y, 8, 90, F.core, 0.25, 6);
    world.camera.kick(ca, sa, 5);
    sfx(world, 'dash', p.x, { pitch: 1.15 }); sfx(world, 'holy', p.x, { pitch: 1.5, vol: 0.45 }); sfx(world, 'slash', p.x, { pitch: 0.85, vol: 0.6 });
    shout(p, 'charge', 0.4);
    lightTrail(world, p, p.x, p.y, b.dur, F);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { after: 0 }, update(e, w, dt) {
      if (gone(p)) { e.t = e.life; return; }
      p.x += ca * sp * dt; p.y += sa * sp * dt; w.clampToArena(p);
      const hs = hitCircle(w, p, p.x + ca * 34, p.y + sa * 22, b.hitR, b.dmg, { exclude: hit, kx: ca, ky: sa, knockback: b.knockback, isSkill: true, kind: 'phys', color: F.main, flash: 0.06 });
      for (const t of hs) {
        impactFx(w, t.x, hy(t), F.core, 1.15);
        w.particles.burst('spark', t.x, hy(t), 6, { colors: ['#ffffff', F.main, F.alt] });
        stunRoll(w, t, b.stunChance, b.stun, rolled);
      }
      if (hs.length) w.hitstop(0.02);
      e.data.after -= dt;
      if (e.data.after <= 0) { e.data.after = 0.07; w.fx.afterimage(`${p.hero.sprite}_3`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: '#bcd8ff', dur: 0.22, alpha: 0.25 }); }
      if (Math.random() < 0.8) w.particles.emit('holy', p.x - ca * 20, chestY(p) + (Math.random() - 0.5) * 40, { n: 1 });
      if (Math.random() < 0.5) w.particles.emit('dust', p.x - ca * 18, p.y, { n: 1 });
    }, end(e, w) {
      p.bashing = 0;
      if (gone(p)) return;
      // finishing thrust straight ahead
      const arc = b.thrustArc * DEG, ex = new Set();
      const hs = hitArc(w, p, p.x, p.y, a, arc, b.thrustR, b.thrustDmg, { exclude: ex, knockback: b.knockback * TN('zhaoyun', 'skill', 'thrustKbMul'), kind: 'phys', isSkill: true, heavy: true, color: F.core });
      thrustFx(w, p, a, b.thrustR + 30, F, { life: 0.3, w: 1.7 });
      slashFx(w, p.x + ca * 10, chestY(p) + sa * 10, a, b.thrustR, arc, F.main, F.core, { dur: 0.22, width: 0.3, edge: F.alt, sparks: false });
      w.fx.flashScreen('#ffffff', 0.12, 0.18);
      for (const t of hs) {
        impactFx(w, t.x, hy(t), F.core, 1.4);
        w.particles.burst('spark', t.x, hy(t), 8, { colors: ['#ffffff', F.main, F.alt], speed: 1.3 });
        stunRoll(w, t, b.stunChance, b.stun, rolled);
      }
      w.shake(5 + Math.min(4, hs.length), 0.16);
      w.camera.kick(ca, sa, 6);
      sfx(w, 'hit_heavy', p.x, { pitch: 1.3, vol: 0.5 }); sfx(w, 'slash', p.x, { pitch: 0.7, vol: 0.7 });
    } });
  } },
  zhaoyun_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, h = p.height || 110;
    const ok = (e) => !e.dead && !e._killed && !e.untargetable && !e.downed && Math.hypot(e.x - p.x, e.y - p.y) <= b.range;
    let tgt = world.nearestEnemy(aim.x, aim.y, TN('zhaoyun', 'ult', 'aimSearchR'), ok) || world.nearestEnemy(p.x, p.y, b.range, ok);
    const sx = p.x, sy = p.y;
    let dx, dy;
    if (tgt) {
      // behind = the far side of the target, seen from where he stood
      let ux = tgt.x - sx, uy = tgt.y - sy;
      const l = Math.hypot(ux, uy);
      if (l < 1) { ux = p.facing || 1; uy = 0; } else { ux /= l; uy /= l; }
      const off = b.behind + (tgt.r || 20);
      dx = tgt.x + ux * off; dy = tgt.y + uy * off * 0.8;
    } else {
      const ax = aim.x - sx, ay = aim.y - sy, l = Math.hypot(ax, ay) || 1, m = Math.min(l, b.range * TN('zhaoyun', 'ult', 'noTargetDistMul'));
      dx = sx + (ax / l) * m; dy = sy + (ay / l) * m;
    }
    const total = b.warp + b.hits * b.gap + TN('zhaoyun', 'ult', 'finalDelay');
    p.casting = Math.max(p.casting || 0, total + TN('zhaoyun', 'ult', 'castPad'));
    p.invuln = Math.max(p.invuln, total + TN('zhaoyun', 'ult', 'invulnPad'));
    p.vanishT = b.warp; p.untargetable = true;
    p.vx = 0; p.vy = 0;
    p.poseF = 2; p.poseT = b.warp;
    shout(p, 'ranks', 1, 1.8, true);
    world.fx.afterimage(`${p.hero.sprite}_2`, sx, sy, { h, flip: p.facing < 0, color: '#ffffff', dur: 0.4, alpha: 0.85 });
    warpFlash(world, sx, sy, h, F, 1);
    world.fx.flashScreen('#ffffff', 0.18, 0.28);
    sfx(world, 'portal', sx, { pitch: 1.7, vol: 0.5 }); sfx(world, 'holy', sx, { pitch: 1.2, vol: 0.5 });
    const rolled = new Set();
    spawnEffect(world, { x: sx, y: sy, life: total, data: { phase: 0, n: 0, tick: 0, cx: tgt ? tgt.x : dx, cy: tgt ? tgt.y : dy }, update(e, w, dt) {
      const d = e.data;
      if (gone(p)) { e.t = e.life; return; }
      if (tgt && !gone(tgt) && !tgt._killed) { d.cx = tgt.x; d.cy = tgt.y; }
      if (d.phase === 0) {
        if (e.t < b.warp) {
          if (Math.random() < 0.7) w.particles.emit('holy', sx + (dx - sx) * (e.t / b.warp), sy + (dy - sy) * (e.t / b.warp) - h * 0.5, { n: 1 });
          return;
        }
        // reappear behind the target
        d.phase = 1;
        p.x = dx; p.y = dy; w.clampToArena(p);
        p.vanishT = 0; p.untargetable = false;
        if (Math.abs(d.cx - p.x) > 4) p.facing = d.cx >= p.x ? 1 : -1;
        p.aimAngle = Math.atan2(d.cy - p.y, d.cx - p.x);
        warpFlash(w, p.x, p.y, h, F, 1.15);
        w.shake(6, 0.18);
        sfx(w, 'portal', p.x, { pitch: 2.0, vol: 0.45 });
        d.tick = 0;
      }
      d.tick -= dt;
      if (d.phase === 1 && d.tick <= 0 && d.n < b.hits) {
        d.tick += b.gap;
        const i = d.n++, a = Math.atan2(d.cy - p.y, d.cx - p.x) + (rng.next() - 0.5) * 0.6;
        p.aimAngle = a; p.poseF = i % 2 ? 2 : 3; p.poseT = b.gap + 0.05;
        const hs = hitCircle(w, p, d.cx, d.cy, b.r, b.dmg, { knockback: TN('zhaoyun', 'ult', 'hitKnockback'), kind: 'phys', isUlt: true, color: F.main, kx: Math.cos(a), ky: Math.sin(a), flash: 0.04 });
        thrustFx(w, p, a, Math.max(120, Math.hypot(d.cx - p.x, d.cy - p.y) + 70), F, { life: 0.16, w: 1.1 });
        slashFx(w, d.cx, d.cy - 50, a + (i % 2 ? 1.1 : -1.1), b.r * 0.85, 120 * DEG, F.main, F.core, { flip: i % 2 === 1, dur: 0.16, width: 0.24, edge: F.alt, sparks: false });
        for (const t of hs) {
          impactFx(w, t.x, hy(t), F.alt, 0.7);
          w.particles.burst('spark', t.x, hy(t), 4, { colors: ['#ffffff', F.main, F.alt] });
          stunRoll(w, t, b.stunChance, b.stun, rolled);
        }
        if (hs.length) w.hitstop(0.015);
        w.camera.kick(Math.cos(a), Math.sin(a), 3);
        sfx(w, 'slash', p.x, { pitch: 1.1 + i * 0.06, vol: 0.5 });
      }
    }, end(e, w) {
      p.vanishT = 0; p.untargetable = false;
      if (gone(p)) return;
      // final sweep around him
      const a = p.aimAngle || 0;
      const hs = hitCircle(w, p, p.x, p.y, b.finalR, b.finalDmg, { knockback: b.knockback, kind: 'phys', isUlt: true, heavy: true, color: F.core });
      slashFx(w, p.x, chestY(p), a, b.finalR, 300 * DEG, F.main, F.core, { dur: 0.3, width: 0.42, edge: F.alt, solid: 'rgba(16,40,90,0.35)' });
      slashFx(w, p.x, chestY(p), a + Math.PI, b.finalR * 0.85, 240 * DEG, F.core, F.core, { flip: true, dur: 0.26, width: 0.3, sparks: false });
      w.fx.ring(p.x, p.y, 20, b.finalR * 1.2, F.core, 0.4, 10);
      w.fx.ring(p.x, p.y, 10, b.finalR * 0.9, F.alt, 0.32, 6);
      w.fx.light(p.x, p.y - 50, b.finalR * 2.6, F.main, 0.5, 1);
      w.fx.flashScreen('#ffffff', 0.16, 0.22);
      w.particles.burst('holy', p.x, p.y - 50, 16, { r: 40 });
      for (const t of hs) {
        impactFx(w, t.x, hy(t), F.core, 1.5);
        stunRoll(w, t, b.stunChance, b.stun, rolled);
      }
      p.poseF = 3; p.poseT = 0.3;
      w.shake(9, 0.28);
      w.hitstop(0.05);
      sfx(w, 'hit_heavy', p.x, { pitch: 1.0, vol: 0.6 }); sfx(w, 'slash', p.x, { pitch: 0.6, vol: 0.8 });
    } });
  } },
};

// ================================================================== V10 Zhuge Liang
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out));
const liveA = areaFoe((e) => live(e) && !e.untargetable);   // stealth rule: area hits (weather ticks) also land on + reveal vanish-hidden heroes
const sideKey = (p) => (p._side === 'red' || p.team === 'red' ? 'red' : 'blue');

/** Jade wind blade of the crane-feather fan: a white feather-shaped crescent with a mint wind trail. */
class FeatherBlade extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), F = this.fxp, T = this.age * 18 + this.seed;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    let px = x, py = y;
    this._trail((tx, ty, k, i) => {
      const w = 10 * k + 1, j = Math.sin(T + i * 0.9) * 4 * k;
      ctx.strokeStyle = rgba(i < 4 ? F.alt : F.main, 0.5 * k); ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx + j, ty - j * 0.4); ctx.stroke();
      px = tx + j; py = ty - j * 0.4;
    });
    glow(ctx, x, y, 46, F.main, 0.55);
    ctx.translate(x, y); ctx.rotate(a);
    // two curved wind crescents around a feather
    for (const [sx, al, col] of [[1, 0.85, F.core], [0.7, 0.55, F.main]]) {
      ctx.strokeStyle = rgba(col, al); ctx.lineWidth = 4 * sx;
      ctx.beginPath(); ctx.arc(-8, 0, 22 * sx, -1.1, 1.1); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(40,90,70,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.quadraticCurveTo(0, -9, -18, -3); ctx.lineTo(-14, 0); ctx.lineTo(-18, 3); ctx.quadraticCurveTo(0, 9, 16, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,200,160,0.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-16, 0); ctx.stroke();
    ctx.restore();
  }
}

/** Point on a cubic Bezier (P = [x0,y0,x1,y1,x2,y2,x3,y3]). */
function bez(P, u) {
  const v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
  return [a * P[0] + b * P[2] + c * P[4] + d * P[6], a * P[1] + b * P[3] + c * P[5] + d * P[7]];
}
/** Draw one white serpent dragon along its path, head at u (0..1). */
function drawDragon(ctx, D, u, F, fade) {
  const N = 20, seg = 0.028, pts = [];
  for (let i = 0; i <= N; i++) {
    const q = Math.max(0, u - i * seg * (0.5 + 0.5 * Math.min(1, u * 3)));
    const [x, y] = bez(D.P, q);
    const wob = Math.sin(D.ph + q * 26 - i * 0.55) * 7 * (i / N);   // serpentine sway along the body
    pts.push([x + wob * D.nx, y + wob * D.ny]);
  }
  const W = (i) => (15 - 11 * (i / N)) * D.s;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // jade glow (additive)
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < N; i++) {
    ctx.strokeStyle = rgba(i % 3 ? F.main : F.jade, 0.22 * fade); ctx.lineWidth = W(i) * 2.6;
    ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
  }
  glow(ctx, pts[0][0], pts[0][1], 70 * D.s, F.main, 0.55 * fade);
  // white body with a pale mint belly line and a thin dark rim
  ctx.globalCompositeOperation = 'source-over';
  for (const [k, col, al] of [[1.18, '#1e5040', 0.55], [1, '#ffffff', 1], [0.42, F.alt, 0.9]]) {
    ctx.strokeStyle = rgba(col, al * fade);
    for (let i = 0; i < N; i++) {
      ctx.lineWidth = W(i) * k;
      ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); ctx.stroke();
    }
  }
  // mane: little jade fins along the back
  ctx.fillStyle = rgba(F.jade, 0.9 * fade);
  for (let i = 2; i < N - 2; i += 3) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = W(i) * 0.75;
    ctx.beginPath(); ctx.moveTo(x0 + nx * w * 0.4, y0 + ny * w * 0.4); ctx.lineTo(x0 + nx * w * 1.25 + dx / l * 5, y0 + ny * w * 1.25 + dy / l * 5); ctx.lineTo(x1 + nx * w * 0.4, y1 + ny * w * 0.4); ctx.fill();
  }
  ctx.globalCompositeOperation = 'lighter';
  const tl = pts[N];
  glow(ctx, tl[0], tl[1], 20 * D.s, F.main, 0.5 * fade);   // tail wisp
  // head: oriented along the path
  const [hx, hy] = pts[0], [bx, by] = pts[2], a = Math.atan2(hy - by, hx - bx), s = D.s;
  ctx.globalCompositeOperation = 'source-over';
  ctx.translate(hx, hy); ctx.rotate(a);
  ctx.strokeStyle = rgba('#e8c86a', 0.95 * fade); ctx.lineWidth = 3 * s;   // antlers
  ctx.beginPath(); ctx.moveTo(-4 * s, -7 * s); ctx.quadraticCurveTo(-16 * s, -20 * s, -24 * s, -18 * s); ctx.moveTo(-10 * s, -14 * s); ctx.lineTo(-12 * s, -22 * s); ctx.stroke();
  ctx.strokeStyle = rgba(F.jade, 0.9 * fade); ctx.lineWidth = 2 * s;   // whiskers
  const wv = Math.sin(D.ph * 3 + u * 20) * 4;
  ctx.beginPath(); ctx.moveTo(14 * s, 3 * s); ctx.quadraticCurveTo(0, (14 + wv) * s, -26 * s, (10 + wv) * s); ctx.moveTo(14 * s, -2 * s); ctx.quadraticCurveTo(2 * s, (-12 - wv) * s, -22 * s, (-4 - wv) * s); ctx.stroke();
  ctx.fillStyle = rgba('#ffffff', fade); ctx.strokeStyle = rgba('#1e5040', 0.8 * fade); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(22 * s, 0); ctx.quadraticCurveTo(14 * s, -10 * s, -8 * s, -9 * s); ctx.quadraticCurveTo(-14 * s, 0, -8 * s, 9 * s); ctx.quadraticCurveTo(14 * s, 10 * s, 22 * s, 0); ctx.fill(); ctx.stroke();
  ctx.fillStyle = rgba('#1a3a30', fade); ctx.beginPath(); ctx.arc(6 * s, -4 * s, 2.4 * s, 0, TAU); ctx.fill();   // eye
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 6 * s, -4 * s, 9 * s, F.jade, 0.9 * fade);
  ctx.restore();
}
/** White-jade impact of a diving dragon. */
function dragonImpact(w, x, y, F, r) {
  w.fx.ring(x, y, 12, r * 1.25, F.core, 0.3, 7);
  w.fx.ring(x, y, 8, r * 0.95, F.jade, 0.36, 5);
  w.fx.light(x, y - 40, r * 3, F.main, 0.35, 1);
  w.particles.burst('holy', x, y - 30, 10, { r: 26, colors: ['#ffffff', F.alt, F.main] });
  w.particles.burst('spark', x, y - 30, 10, { colors: ['#ffffff', F.main, F.jade], speed: 1.2 });
  spawnEffect(w, { x, y: y + 2, life: 0.4, topLayer: true, render(e, ctx) {
    const k = e.t / 0.4, al = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y - 20, r * (0.7 + 0.6 * k), F.main, 0.7 * al);
    glow(ctx, x, y - 20, r * 0.45, F.core, 0.9 * al);
    ctx.strokeStyle = rgba(F.alt, 0.7 * al); ctx.lineWidth = 6 * al + 1;
    ctx.beginPath(); ctx.ellipse(x, y, r * (0.4 + 0.8 * k), r * (0.15 + 0.3 * k), 0, 0, TAU); ctx.stroke();
    ctx.restore();
  } });
}
/** Lightning bolt from the storm clouds onto (x, y). */
function stormBolt(w, x, y, h) {
  const pts = [], top = y - 760, segs = 9;
  let bx = x + (Math.random() - 0.5) * 160;
  for (let i = 0; i <= segs; i++) {
    const k = i / segs;
    bx += (Math.random() - 0.5) * 70;
    pts.push(bx + (x - bx) * k * k, top + (y - h * 0.4 - top) * k);
  }
  pts[pts.length - 2] = x; pts[pts.length - 1] = y - h * 0.4;
  w.fx.light(x, y - h * 0.5, 260, '#cfe0ff', 0.25, 1.2);
  w.particles.burst('spark', x, y - h * 0.4, 6, { colors: ['#ffffff', '#cfe0ff', '#9fb8ff'], speed: 1.1 });
  spawnEffect(w, { x, y: y + 1, life: 0.26, topLayer: true, render(e, ctx) {
    const a = 1 - e.t / 0.26;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [lw, col, al] of [[16, '#8fa8ff', 0.3], [7, '#d8e4ff', 0.7], [2.5, '#ffffff', 1]]) {
      ctx.strokeStyle = rgba(col, al * a); ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.stroke();
    }
    glow(ctx, x, y - h * 0.4, 60, '#e8f0ff', 0.8 * a);
    ctx.restore();
  } });
}

Object.assign(ABILITIES_V10, {
  zhugeliang_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1, fan = (n - 1) * TN('zhugeliang', 'basic', 'fanDeg') * DEG;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
      const pr = new FeatherBlade({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: b.pierce || 0,
        kind: 'wind', life: b.range / b.speed, radius: TN('zhugeliang', 'basic', 'projR'), glow: 100, color: F.main,
        onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, F.main, 0.7); w.particles.burst('spark', q.x, q.y - q.z, 4, { colors: ['#ffffff', F.main, F.jade], speed: 0.8 }); } });
      pr.fxp = F;
      world.add(pr);
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.7);
    world.particles.burst('spark', m.x, m.y - m.z, 3, { colors: ['#ffffff', F.main], speed: 0.6 });
    sfx(world, 'dash', p.x, { vol: 0.28, pitch: 1.6 + Math.random() * 0.2 });
  } },
  zhugeliang_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, h = p.height || 108;
    // aim point (clamped to reach), then the foes around it: nearest first, each dragon takes a different one
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const foes = world.enemies.filter((e) => live(e) && !e.untargetable && Math.hypot(e.x - ax, e.y - ay) <= b.r + (e.r || 0));
    foes.sort((A, B) => Math.hypot(A.x - ax, A.y - ay) - Math.hypot(B.x - ax, B.y - ay));
    const wgt = (e) => (e.boss ? 3 : e.elite ? 2 : 1) * Math.max(1, e.hp);
    const tough = foes.slice().sort((A, B) => wgt(B) - wgt(A));
    const D = [];
    for (let i = 0; i < b.dragons; i++) {
      const tgt = foes[i] || (tough.length ? tough[(i - foes.length) % tough.length] : null);
      const side = i % 2 ? 1 : -1, sx = p.x + side * (20 + 14 * i), sy = p.y - h * 0.6;
      const ang = (i / b.dragons) * TAU;
      const tx = tgt ? tgt.x : ax + Math.cos(ang) * b.r * 0.55, ty = tgt ? tgt.y : ay + Math.sin(ang) * b.r * 0.35;
      D.push({ tgt, tx, ty, sx, sy, side, n: (i % 5) + 1, delay: i * b.stagger, done: false, s: 1.5 + 0.12 * (i % 3), ph: rng.next() * TAU, P: null, nx: 0, ny: 1, u: 0 });
    }
    const total = (b.dragons - 1) * b.stagger + b.flight + 0.3;
    p.casting = Math.max(p.casting || 0, TN('zhugeliang', 'skill', 'castLock'));
    p.poseF = 3; p.poseT = 0.45;
    shout(p, 'dragons', 0.55, 1.6);
    world.fx.ring(p.x, p.y, 10, 120, F.main, 0.4, 6);
    world.particles.burst('holy', p.x, p.y - h * 0.6, 14, { r: 30, colors: ['#ffffff', F.alt, F.main] });
    sfx(world, 'holy', p.x, { pitch: 0.8, vol: 0.5 }); sfx(world, 'portal', p.x, { pitch: 1.4, vol: 0.35 });
    spawnEffect(world, { x: ax, y: ay, life: total, topLayer: true, data: { D }, update(e, w) {
      for (const d of D) {
        if (d.done) continue;
        if (d.tgt && live(d.tgt)) { d.tx = d.tgt.x; d.ty = d.tgt.y; }
        const k = (e.t - d.delay) / b.flight;
        if (k < 0) continue;
        // path: rise from beside him high into the sky, curl over, dive steeply onto the target
        const hi = 430 + 60 * d.side;
        d.P = [d.sx, d.sy, d.sx + d.side * 170, d.sy - hi, d.tx - d.side * 140, d.ty - hi - 120, d.tx, d.ty - 18];
        const dx = d.tx - d.sx, dy = d.ty - d.sy, l = Math.hypot(dx, dy) || 1; d.nx = -dy / l; d.ny = dx / l;
        d.u = Math.min(1, Math.pow(Math.max(0, k), 1.35));
        if (Math.random() < 0.7) { const [x, y] = bez(d.P, d.u); w.particles.emit('holy', x, y, { n: 1, colors: ['#ffffff', F.alt, F.main] }); }
        if (k >= 1) {
          d.done = true;
          const hs = hitCircle(w, p, d.tx, d.ty, b.hitR, b.dmg, { knockback: b.knockback, isSkill: true, kind: 'holy', color: F.main, flash: 0.08 });
          dragonImpact(w, d.tx, d.ty, F, b.hitR);
          for (const t of hs) impactFx(w, t.x, hy(t), F.core, 1.0);
          if (hs.length) w.hitstop(0.02);
          w.shake(4, 0.12);
          sfx(w, 'hit_heavy', d.tx, { pitch: 1.4 + rng.next() * 0.2, vol: 0.35 }); sfx(w, 'holy', d.tx, { pitch: 1.5, vol: 0.3 });
        }
      }
    }, render(e, ctx) {
      for (const d of D) {
        if (d.done || !d.P) continue;
        const al = Math.min(1, (e.t - d.delay) / 0.12);
        if (!beastReady('zl_dragon', d.n)) { drawDragon(ctx, d, d.u, F, al); continue; }
        // painted dragon in its own colour (1 cyan .. 5 green), turned along its flight path, + 2 fading afterimages
        for (let j = 2; j >= 0; j--) {
          const u = Math.max(0, d.u - j * 0.05), [x, y] = bez(d.P, u), [x2, y2] = bez(d.P, Math.min(1, u + 0.02));
          drawBeast(ctx, 'zl_dragon', d.n, x, y, Math.atan2(y2 - y, x2 - x), Math.PI / 4, 120 * (1 - j * 0.08), { alpha: al * (j ? 0.3 / j : 1), glowA: j ? 0 : 0.5 });
        }
      }
    }, lights(e, L) {
      for (const d of D) if (!d.done && d.P) { const [x, y] = bez(d.P, d.u); L.add(x, y, 220, { color: F.main, intensity: 0.7, glow: 0.4 }); }
    } });
  } },
  zhugeliang_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx, h = p.height || 108, key = sideKey(p);
    const reg = world._eastWind || (world._eastWind = {});
    p.casting = Math.max(p.casting || 0, TN('zhugeliang', 'ult', 'castLock'));
    p.poseF = 2; p.poseT = 0.5;
    shout(p, 'wind', 1, 2.2, true);
    cutRivalStorms(world, p);   // V10: one team storm at a time - the east wind ends any Ember Storm / Yellow Sky
    ultStorm(world, b.dur);
    world.fx.flashScreen('#cfe0ff', 0.25, 0.35);
    world.fx.ring(p.x, p.y, 20, 320, F.alt, 0.6, 8);
    world.particles.burst('holy', p.x, p.y - h * 0.6, 18, { r: 40, colors: ['#ffffff', '#cfe0ff', F.main] });
    world.shake(6, 0.3);
    sfx(world, 'portal', p.x, { pitch: 0.6, vol: 0.6 }); sfx(world, 'thunder', p.x, { vol: 0.6, pitch: 0.9 });
    const cur = reg[key];
    if (cur && !cur.dead && cur.data.left > 0) {   // recast: refresh the storm (timer + numbers), never a second one
      const d = cur.data; d.src = p; d.b = b; d.left = b.dur; d.tick = b.tick; d.refreshed = (d.refreshed || 0) + 1;
      return;
    }
    reg[key] = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: { src: p, b, left: b.dur, tick: b.tick, ticks: 0, hits: 0, fade: 0, foes: [] }, update(e, w, dt) {
      const d = e.data, B = d.b, src = d.src;
      d.left -= dt; d.tick -= dt;
      const on = d.left > -dt * 0.5;
      d.fade = Math.max(0, Math.min(1, d.fade + (on ? dt / 0.6 : -dt / 1.5)));
      if (!on) { d.foes.length = 0; if (d.fade <= 0) { e.t = e.life; if (reg[key] === e) reg[key] = null; } return; }
      const foes = d.foes; foes.length = 0;
      for (const t of targetsFor(w, src.team || 'player')) {   // the caster's foes (an enemy-team Zhuge Liang storms OUR heroes; stealth rule: hidden heroes too)
        if (!live(t)) continue;
        foes.push(t);
        // slowed + blinded while the storm lasts (refreshed every frame, so it ends with the storm)
        if (!(t.vanishT > 0 && t.kind === 'player') && t.status) {
          const sl = t.status.slow;
          sl.amt = Math.max(sl.t > 0 ? sl.amt : 0, B.slow); sl.t = Math.max(sl.t, 0.2);
        }
        t._blindUntil = w.time + 0.2; t._blindChance = B.miss;
      }
      if (d.tick <= dt * 0.5) {
        d.tick += B.tick; d.ticks++;
        const dmg = weatherDmg(src);   // weather: INT/2, pierces armour
        for (const t of foes) {
          if (!liveA(t)) continue;
          stormBolt(w, t.x, t.y, t.height || 80);
          if (dealDamage(w, t, dmg, { source: src, kind: 'lightning', dmgType: 'magic', isUlt: true, ignoreDef: true, flatPower: true, crit: false, weather: true, aoe: true, color: '#dfe8ff', flash: 0.14 }) > 0) d.hits++;
        }
        if (w.wx && w.wx.strike) w.wx.strike();
        sfx(w, 'thunder', src.x, { vol: 0.55, pitch: 0.85 + Math.random() * 0.3 });
        w.shake(3, 0.15);
      }
    }, render(e, ctx, w) {
      // a small dark storm cloud with drizzle over every slowed / blinded foe
      const d = e.data, a = d.fade;
      if (!(a > 0.02)) return;
      const T = w.time;
      ctx.save();
      for (const t of d.foes) {
        if (!live(t)) continue;
        const x = t.x, y = t.y - (t.height || 80) * (t.scaleK || 1) - 16 + Math.sin(T * 3 + t.x) * 2;
        ctx.fillStyle = rgba('#3a4660', 0.78 * a);
        for (const [ox, oy, r] of [[-12, 0, 11], [0, -5, 13], [13, 0, 10], [3, 3, 11]]) { ctx.beginPath(); ctx.arc(x + ox, y + oy, r, 0, TAU); ctx.fill(); }
        ctx.strokeStyle = rgba('#b8c8e8', 0.6 * a); ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) { const k = ((T * 2.4 + i * 0.25) % 1), rx = x - 12 + i * 8; ctx.moveTo(rx - 2 * k, y + 10 + k * 18); ctx.lineTo(rx - 2 * k - 3, y + 16 + k * 18); }
        ctx.stroke();
      }
      ctx.restore();
    } });
  } },
});

// ================================================================== V10 Ma Chao
const HUES = ['#ff4a4a', '#ffc83a', '#5aff7a', '#4af0ff', '#4a8aff', '#c06aff'];
const HORSE = (i) => `props/machao_horse_${((i % 4) + 4) % 4}`;
const riding = (p) => !!(p && p._mcRide && !p._mcRide.dead && p._mcRide.data && !p._mcRide.data.over);

/** One glowing spirit horse of light (tinted horse sprite, additive) with a light mane trail and hoof sparkles. */
function drawSpiritHorse(ctx, x, y, h, col, flip, t, fade, ca, sa) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // light trail streaks behind (mane / tail of light)
  ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const off = (k - 1) * h * 0.18, len = h * (1.5 + 0.4 * k);
    const g = ctx.createLinearGradient(x, y - h * 0.55 + off, x - ca * len, y - h * 0.55 + off - sa * len * 0.5);
    g.addColorStop(0, rgba(col, 0.55 * fade)); g.addColorStop(1, rgba(col, 0));
    ctx.strokeStyle = g; ctx.lineWidth = h * (0.22 - 0.05 * k);
    ctx.beginPath(); ctx.moveTo(x - ca * h * 0.2, y - h * 0.55 + off); ctx.lineTo(x - ca * len, y - h * 0.55 + off - sa * len * 0.5); ctx.stroke();
  }
  glow(ctx, x, y - h * 0.5, h * 1.05, col, 0.55 * fade);
  ctx.globalCompositeOperation = 'source-over';
  const fr = HORSE(Math.floor(t * 14));
  drawSprite(ctx, fr, x, y, { h, flip, alpha: 0.88 * fade, tint: col, tintAlpha: 0.72 });   // a horse of coloured light
  ctx.globalCompositeOperation = 'lighter';
  drawSprite(ctx, fr, x, y, { h, flip, alpha: 0.3 * fade, tint: col, tintAlpha: 1 });       // its glow
  glow(ctx, x + (flip ? -1 : 1) * h * 0.3, y - h * 0.75, h * 0.3, '#ffffff', 0.35 * fade);
  ctx.restore();
}

/** The ridden war horse as shimmering multi-coloured light (user 2026-10-18: like the Stampede horses): the sprite tinted
 *  with a hue that flows through HUES, an additive glow copy, and twinkling sparkles. clipTop = only below that y. */
function drawRideHorse(ctx, x, y, hh, flip, fr, k, t, sparkle) {
  const n = HUES.length, ph = (t * 1.6) % n, i0 = Math.floor(ph), f = ph - i0;
  const col = mixHex(HUES[i0], HUES[(i0 + 1) % n], f), col2 = HUES[(i0 + 3) % n];
  drawSprite(ctx, HORSE(fr), x, y, { h: hh, flip, alpha: k, tint: col, tintAlpha: 0.66 });
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  drawSprite(ctx, HORSE(fr), x, y, { h: hh, flip, alpha: 0.18 * k * (0.7 + 0.3 * Math.sin(t * 9)), tint: col2, tintAlpha: 1 });
  if (sparkle) {
    for (let j = 0; j < 9; j++) {
      const a = t * 2.3 + j * 0.7, sx = x + Math.sin(a * 1.7 + j) * hh * 0.55, sy = y - hh * (0.25 + 0.5 * ((j * 0.37 + t * 0.6) % 1));
      const tw = Math.max(0, Math.sin(t * 11 + j * 2.1)), r = 2 + 3 * tw;
      ctx.fillStyle = rgba(HUES[j % n], 0.85 * k * tw);
      ctx.beginPath(); ctx.moveTo(sx, sy - r * 2); ctx.lineTo(sx + r * 0.5, sy); ctx.lineTo(sx, sy + r * 2); ctx.lineTo(sx - r * 0.5, sy); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx - r * 2, sy); ctx.lineTo(sx, sy + r * 0.5); ctx.lineTo(sx + r * 2, sy); ctx.lineTo(sx, sy - r * 0.5); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}
export function rideHues(t) {   // the ride's flowing colours (horse + Ma Chao's own glow, player.js)
  const n = HUES.length, ph = (t * 1.6) % n, i0 = Math.floor(ph);
  return [mixHex(HUES[i0], HUES[(i0 + 1) % n], ph - i0), HUES[(i0 + 3) % n]];
}
function mixHex(a, b, f) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * f).toString(16).padStart(2, '0')).join('');
}

/** Terrify one foe (non-boss): flee + no attacks for terror x (1 - ccResist). Bosses: a short stun via applyStatus. */
export function terrify(world, t, b, from) {
  if (gone(t) || t.invulnerable) return false;
  if (t.boss) {
    applyStatus(t, { stun: b.bossStagger });
    if (t.status && t.status.stun > 0 && typeof t.interrupt === 'function') t.interrupt(world);
    floatLabel(world, t, 'STAGGER', '#ffd27a');
    return true;
  }
  const res = 1 - Math.min(0.9, t.ccResist || 0);
  t._terrorUntil = Math.max(t._terrorUntil || 0, world.time + b.terror * res);
  t._terrorFrom = { x: from.x, y: from.y };
  if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(world);
  floatLabel(world, t, 'TERRIFIED', '#ffb84a');
  return true;
}

/** The roar's marks over every foe it hit: shaking "!!" + sweat drops while terrified, a red down arrow while weakened. */
function roarMarks(world, foes, dur) {
  return spawnEffect(world, { x: 0, y: 0, life: dur, topLayer: true, render(e, ctx, w) {
    const T = w.time;
    ctx.save();
    for (const t of foes) {
      if (gone(t) || t._killed) continue;
      const top = t.y - (t.height || 80) * (t.scaleK || 1) - 22;
      if (t._terrorUntil > T) {
        const j = Math.sin(T * 40 + t.x) * 2;
        ctx.fillStyle = 'rgba(255,190,70,0.95)'; ctx.strokeStyle = 'rgba(70,20,0,0.9)'; ctx.lineWidth = 3;
        ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
        ctx.strokeText('!!', t.x + j, top - 4); ctx.fillText('!!', t.x + j, top - 4);
        ctx.fillStyle = 'rgba(160,220,255,0.85)';
        for (let i = 0; i < 2; i++) { const k = (T * 2 + i * 0.5) % 1; ctx.beginPath(); ctx.ellipse(t.x + (i ? 16 : -16), top + 10 + k * 14, 3, 5, 0, 0, TAU); ctx.fill(); }
      }
      if (t._weakUntil > T) {
        const x = t.x + 26, y = top + 6, a = Math.min(1, (t._weakUntil - T) * 2);
        ctx.fillStyle = rgba('#ff3a3a', 0.9 * a); ctx.strokeStyle = rgba('#3a0000', 0.9 * a); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 7, y - 6); ctx.lineTo(x + 7, y - 6); ctx.lineTo(x + 7, y); ctx.lineTo(x + 12, y); ctx.lineTo(x, y + 12); ctx.lineTo(x - 12, y); ctx.lineTo(x - 7, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
  } });
}

/** End of the ride: the war horse rears and lets out a lion roar shockwave. Returns the foes hit. */
function lionRoar(world, p, b, F) {
  const h = p.height || 120;
  const hs = hitCircle(world, p, p.x, p.y, b.roarR, b.roarDmg, { knockback: TN('machao', 'ult', 'roarKnockback'), kind: 'phys', isUlt: true, heavy: true, color: F.main, flash: 0.14 });
  for (const t of hs) {
    terrify(world, t, b, p);
    t._weakUntil = world.time + b.weakDur; t._weakAmt = b.dmgDown;
    impactFx(world, t.x, hy(t), F.main, 1.3);
  }
  if (hs.length) roarMarks(world, hs, b.weakDur);
  world.fx.ring(p.x, p.y, 20, b.roarR * 1.15, F.core, 0.5, 14);
  world.fx.ring(p.x, p.y, 10, b.roarR, F.main, 0.42, 8);
  world.fx.ring(p.x, p.y, 6, b.roarR * 0.7, F.alt, 0.34, 6);
  world.fx.light(p.x, p.y - 60, b.roarR * 2.8, F.main, 0.6, 1.2);
  world.fx.flashScreen('#ffe8a0', 0.2, 0.3);
  world.particles.burst('spark', p.x, p.y - h * 0.6, 22, { colors: ['#ffffff', F.main, F.alt], speed: 2.2 });
  world.particles.burst('dust', p.x, p.y, 14, { r: 50 });
  world.shake(12, 0.4); world.hitstop(0.06);
  world.camera.kick(0, -1, 6);
  sfx(world, 'boss_roar', p.x, { pitch: 1.25, vol: 0.75, duck: 0.7 }); sfx(world, 'hit_heavy', p.x, { pitch: 0.7, vol: 0.6 });
  shout(p, 'roar', 1, 1.6, true);
  floatLabel(world, p, 'ROAR!', F.main);
  // the horse rears up and fades (the ride effect is over) + roar shock-wave arcs
  const x0 = p.x, y0 = p.y, flip = p.facing < 0, hh = b.horseH || 118, s = flip ? -1 : 1;
  spawnEffect(world, { x: x0, y: y0, life: 0.8, sortBias: -3, render(e, ctx) {
    const k = e.t / 0.8, a = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4, hx = b.horseX || 0, rear = Math.sin(Math.min(1, k * 2.4) * Math.PI * 0.5) * 0.5;
    drawShadow(ctx, x0, y0 + 2, 66, 18, 0.3 * a);
    ctx.save(); ctx.translate(x0 - s * 40, y0); ctx.rotate(-s * rear);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, s * (40 + hx), -hh * 0.55, hh * 1.1, F.main, 0.5 * a); ctx.globalCompositeOperation = 'source-over';
    drawSprite(ctx, HORSE(2), s * (40 + hx), 0, { h: hh, flip, alpha: a });
    ctx.restore();
  }, top(e, ctx) {
    const k = e.t / 0.8, a = 1 - k;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const r = b.roarR * (0.3 + k * 0.85 + i * 0.12);
      ctx.strokeStyle = rgba(i ? F.main : F.core, 0.75 * a); ctx.lineWidth = 10 * a + 2;
      ctx.beginPath(); ctx.ellipse(x0 + s * 30, y0 - 60, r * 0.6, r * 0.5, 0, s > 0 ? -0.9 : Math.PI - 0.9, s > 0 ? 0.9 : Math.PI + 0.9); ctx.stroke();
    }
    ctx.restore();
  } });
  return hs;
}
/** Speed buff on the hero's buffs.speed slot (same rule as abilities.js buff()). */
function buffSpeed(p, v, t) {
  const B = p.buffs && p.buffs.speed;
  if (!B) return;
  B.v = Math.max(B.t > 0 ? B.v : 0, v); B.t = Math.max(B.t, t);
}

Object.assign(ABILITIES_V10, {
  machao_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1, a = aim.angle, ride = riding(p);
    const arc = (ride ? b.sweepArc : b.arc) * DEG * k, range = (ride ? b.sweepRange : b.range) * k, dmg = b.dmg * (ride ? b.sweepMul : 1);
    const j = p._mcSide = p._mcSide ? 0 : 1;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, dmg, { knockback: b.knockback * (ride ? TN('machao', 'basic', 'rideKbMul') : 1), kind: 'phys', color: F.main });
    if (ride) {
      slashFx(world, p.x, chestY(p) - (p.rideLift || 0) * 0.5, a, range, arc, F.main, F.core, { flip: j === 1, dur: 0.26, width: 0.4, edge: F.alt, solid: 'rgba(90,20,8,0.4)' });
      world.fx.ring(p.x, p.y, 20, range * 0.9, F.main, 0.2, 4);
    } else {
      thrustFx(world, p, a, range, F);
      slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, F.main, F.core, { flip: j === 1, dur: 0.2, width: 0.26, edge: F.alt, sparks: false });
    }
    if (hs.length) {
      world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(4, hs.length));
      for (const t of hs) impactFx(world, t.x, hy(t), F.main, ride ? 1 : 0.85);
    }
    sfx(world, 'slash', p.x, { pitch: (ride ? 0.75 : 0.9) + Math.random() * 0.1, vol: 0.6 });
  } },
  machao_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
    const x0 = p.x - ca * TN('machao', 'skill', 'laneBack'), y0 = p.y - sa * TN('machao', 'skill', 'laneBack');
    const H = [];
    for (let i = 0; i < b.horses; i++) {
      const lat = (i % 2 ? 1 : -1) * (i % 3) * (b.width * 0.16);   // a loose column inside the lane
      H.push({ i, col: HUES[i % HUES.length], delay: i * b.stagger, s: 0, prev: 0, lat, hit: new Set(), ph: rng.next() * 4, done: false });
    }
    const travel = b.len / b.gallop, total = (b.horses - 1) * b.stagger + travel + 0.35;
    p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.3);
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    shout(p, 'horses', 0.5, 1.5);
    thrustFx(world, p, a, 160, F, { life: 0.25, w: 1.3 });
    world.fx.ring(p.x, p.y, 10, 130, F.main, 0.35, 6);
    world.fx.flashScreen('#fff2c8', 0.1, 0.12);
    world.shake(4, 0.2);
    sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.5 }); sfx(world, 'dash', p.x, { pitch: 0.7, vol: 0.6 }); sfx(world, 'boss_roar', p.x, { pitch: 2.4, vol: 0.25 });
    return spawnEffect(world, { x: x0 + ca * b.len * 0.5, y: y0 + sa * b.len * 0.5, life: total, topLayer: true, data: { H, lane: { x0, y0, ca, sa, len: b.len, w: b.width } }, update(e, w) {
      for (const d of H) {
        if (d.done) continue;
        const k = e.t - d.delay;
        if (k < 0) continue;
        d.prev = d.s; d.s = Math.min(b.len, k * b.gallop);
        const hs = hitLine(w, p, x0 + ca * d.prev, y0 + sa * d.prev, x0 + ca * d.s, y0 + sa * d.s, b.width, b.dmg,
          { exclude: d.hit, kx: ca, ky: sa, knockback: b.knockback, isSkill: true, kind: 'phys', color: d.col, flash: 0.05 });
        for (const t of hs) {
          impactFx(w, t.x, hy(t), d.col, 0.8);
          w.particles.burst('spark', t.x, hy(t), 4, { colors: ['#ffffff', d.col], speed: 0.9 });
        }
        if (hs.length && d.i === 0) w.hitstop(0.015);
        const hx = x0 + nx * d.lat + ca * d.s, hyy = y0 + ny * d.lat + sa * d.s;
        if (Math.random() < 0.9) w.particles.emit('spark', hx - ca * 20, hyy + 14, { n: 1, colors: ['#ffffff', d.col], speed: 0.5 });
        if (Math.random() < 0.4) w.particles.emit('holy', hx - ca * 40, hyy - 40, { n: 1, colors: ['#ffffff', d.col] });
        if (d.s >= b.len) d.done = true;
      }
    }, render(e, ctx) {
      // the lane: a faint golden road of light under the herd
      const L = Math.min(1, e.t / 0.12) * Math.min(1, (e.life - e.t) / 0.3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(x0, y0, x0 + ca * b.len, y0 + sa * b.len);
      g.addColorStop(0, rgba(F.main, 0.2 * L)); g.addColorStop(1, rgba(F.main, 0));
      ctx.strokeStyle = g; ctx.lineWidth = b.width * 0.75; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0 + 10); ctx.lineTo(x0 + ca * b.len, y0 + sa * b.len + 10); ctx.stroke();
      ctx.restore();
      const order = H.filter((d) => !d.done && e.t >= d.delay).sort((A, B) => (ny * A.lat + sa * A.s) - (ny * B.lat + sa * B.s));
      for (const d of order) {
        const k = e.t - d.delay, fade = Math.min(1, k / 0.1) * (d.s > b.len - 90 ? Math.max(0, (b.len - d.s) / 90) : 1);
        const x = x0 + nx * d.lat + ca * d.s, y = y0 + ny * d.lat + sa * d.s + 18;
        drawSpiritHorse(ctx, x, y, 108, d.col, ca < 0, k + d.ph, fade, ca, sa);
      }
    }, lights(e, L) {
      for (const d of H) if (!d.done && e.t >= d.delay) L.add(x0 + ca * d.s, y0 + sa * d.s - 40, 200, { color: d.col, intensity: 0.6, glow: 0.4 });
    } });
  } },
  machao_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx, h = p.height || 120;
    if (riding(p)) { p._mcRide.data.end = true; return null; }
    p.casting = Math.max(p.casting || 0, TN('machao', 'ult', 'castLock'));
    p.poseF = 2; p.poseT = 0.3;
    shout(p, 'ride', 1, 1.8, true);
    world.fx.flashScreen('#ffe8a0', 0.22, 0.3);
    world.fx.ring(p.x, p.y, 20, 240, F.main, 0.5, 10);
    world.fx.light(p.x, p.y - 50, 420, F.main, 0.5, 1);
    world.particles.burst('holy', p.x, p.y - h * 0.5, 18, { r: 46, colors: ['#ffffff', F.core, F.main] });
    world.particles.burst('dust', p.x, p.y, 10, { r: 30 });
    world.shake(6, 0.25);
    sfx(world, 'portal', p.x, { pitch: 1.1, vol: 0.5 }); sfx(world, 'boss_roar', p.x, { pitch: 1.6, vol: 0.4 });
    floatLabel(world, p, 'MOUNTED', F.main);
    buffSpeed(p, b.speed, b.dur);
    p.rideLift = b.lift;
    if (p._mcMass == null) p._mcMass = p.mass;
    p.mass = Math.max(p.mass || 1, TN('machao', 'ult', 'rideMass'));   // a war horse is not shoved around: he plows through the crowd
    const hit = new Map();
    let ride = null;
    const cleanup = () => {
      p.rideLift = 0; p._rideGlow = null; p.onUltRepress = null; if (p._mcRide === ride) p._mcRide = null;
      if (p._mcMass != null) { p.mass = p._mcMass; p._mcMass = null; }
      if (p.buffs && p.buffs.speed && Math.abs(p.buffs.speed.v - b.speed) < 1e-6) p.buffs.speed.t = 0;
    };
    ride = spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.5, sortBias: -3, data: { t: 0, end: false, over: false, tramples: 0, roar: null, gal: 0 }, update(e, w, dt) {
      const d = e.data;
      if (d.over) return;
      if (gone(p)) { d.over = true; cleanup(); e.t = e.life; return; }
      e.x = p.x; e.y = p.y; d.t += dt;
      if (d.t >= b.dur || d.end) {
        d.over = true; cleanup();
        d.roar = lionRoar(w, p, b, F);
        e.t = e.life; return;
      }
      p.rideLift = b.lift;
      p._rideGlow = { t: d.t, k: Math.min(1, d.t * 5) };   // user: Ma Chao glows in the same flowing colours as the horse
      // immune to slows while riding
      if (p.status) { p.status.slow.t = 0; p.status.slow.amt = 0; p.status.chill = 0; }
      if (p.buffs && p.buffs.speed && p.buffs.speed.t < 0.1) buffSpeed(p, b.speed, b.dur - d.t);
      d.gal += Math.hypot(p.vx, p.vy) * dt;
      // trample: every foe he runs through, each at most once per trampleCd
      if (p.moving) {
        const now = w.time, mv = Math.hypot(p.vx, p.vy) || 1;
        const fx = p.vx / mv, fy = p.vy / mv;
        const hs = hitCircle(w, p, p.x + fx * 16, p.y + fy * 10, b.trampleR, b.trampleDmg,
          { filter: (t) => !(hit.get(t) > now - b.trampleCd), isUlt: true, kind: 'phys', color: F.main, flash: 0.06 });
        for (const t of hs) {
          hit.set(t, now); d.tramples++;
          // thrown aside (and a little ahead) so he gallops THROUGH the pack instead of pushing it along
          const side = (t.x - p.x) * -fy + (t.y - p.y) * fx >= 0 ? 1 : -1;
          if (!t.dead && typeof t.applyKnockback === 'function') t.applyKnockback(-fy * side * 0.85 + fx * 0.45, fx * side * 0.85 + fy * 0.45, b.trampleKnock);
          impactFx(w, t.x, hy(t), F.main, 0.9); w.particles.burst('dust', t.x, t.y, 4, { r: 14 });
        }
        if (hs.length) { w.hitstop(0.012); w.shake(3, 0.08); sfx(w, 'hit_heavy', p.x, { pitch: 1.4, vol: 0.35 }); }
        if (Math.random() < dt * 22) w.particles.emit('dust', p.x - (p.facing || 1) * 30, p.y, { n: 1, size: 0.9 });
        if (Math.random() < dt * 16) w.particles.emit('spark', p.x + (Math.random() - 0.5) * 70, p.y - 4, { n: 1, colors: ['#ffffff', F.main], speed: 0.4 });
      }
      if (Math.random() < dt * 10) w.particles.emit('holy', p.x + (Math.random() - 0.5) * 90, p.y - 40 - Math.random() * 60, { n: 1, colors: ['#ffffff', F.core, F.main] });
    }, ground(e, ctx) {
      if (e.data.over || gone(p)) return;
      const k = Math.min(1, e.data.t * 4), pu = 0.75 + 0.25 * Math.sin(e.data.t * 8);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 120);
      g.addColorStop(0, rgba(F.core, 0.35 * k * pu)); g.addColorStop(0.6, rgba(F.main, 0.18 * k * pu)); g.addColorStop(1, rgba(F.main, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, 120, 44, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }, render(e, ctx) {
      const d = e.data;
      if (d.over || gone(p)) return;
      const flip = p.facing < 0, hh = b.horseH || 118, k = Math.min(1, d.t * 5);
      const bob = p.moving ? Math.abs(Math.sin(d.gal * 0.035)) * 4 : Math.sin(d.t * 3) * 1.2;
      const x = p.x + (flip ? -1 : 1) * (b.horseX || 0), y = p.y + 4;
      drawShadow(ctx, x, y, 66, 18, 0.35);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y - hh * 0.5, hh * 1.1, HUES[Math.floor(d.t * 1.6) % HUES.length], 0.4 * k);
      ctx.restore();
      const fr = p.moving ? Math.floor(d.gal / 38) : 1;
      drawRideHorse(ctx, x, y - bob, hh, flip, fr, k, d.t, true);
    }, lights(e, L) {
      if (e.data.over || gone(p)) return;
      L.add(p.x, p.y - 60, 300, { color: F.main, intensity: 0.75, glow: 0.4 });
    } });
    p._mcRide = ride;
    p.onUltRepress = () => { if (riding(p) && ride.data.t > TN('machao', 'ult', 'repressMinT')) { ride.data.end = true; return true; } return false; };
    return ride;
  } },
});

// ================================================================== V10 Pang Tong
// WEATHER RULE (user 2026-11-06: "ปรับกฏใหม่ของสกิล ขงเบ้งบังทองที่เรียกสภาพอากาศ ทั้งจอ ถ้าทีมเดียวกันให้สามารถใช้งานร่วมกันได้ไม่ทับกัน
// โดยให้แสดงค่าพลังหรือดาเมจใส่ศัตรูตามเวลา แต่ vfx สภาพอากาศจะเป็นของตัวล่าสุดที่ใช้ ยกเว้นทีมศัตรู ถ้าใช้สภาพอากาศจะแก้ทางทีมเราทันที"):
//   - the SAME team: every map-wide weather keeps ticking its own damage / slows on the foes, side by side; only the sky picture
//     (weather.js, cutOther) is the newest caster's;
//   - the OTHER team casts a weather: every weather of ours ends at once (it counters ours), whatever kind it is.
const teamOf = (p) => (p && (p._side === 'red' || p.team === 'red') ? 'red' : p && p.team === 'enemy' ? 'enemy' : 'blue');
export const sameTeam = (a, b) => teamOf(a) === teamOf(b);
const STORM_REGS = ['_eastWind', '_emberStorm', '_yellowSky', '_heavenRain', '_winter', '_skullMist', '_redCliffs', '_bubbleRain'];
/** A map-wide weather is cast by p: the enemy team's running weathers end now; p's own team keeps all of theirs. */
export function cutRivalStorms(world, p) {
  let n = 0;
  for (const r of STORM_REGS) n += cutStorms(world, world[r], p);
  return n;
}
/** End every running storm effect of a registry (world._eastWind / world._emberStorm / world._yellowSky, all sides) at once: its ticks,
 *  slows / blinds and per-foe visuals stop now and the effect fades out in a moment. One team storm at a time. */
export function cutStorms(world, reg, caster = null) {
  if (!reg) return 0;
  let n = 0;
  for (const k in reg) {
    const e = reg[k];
    if (!e || e.dead || !e.data || !(e.data.left > 0)) continue;
    if (caster && e.data.src && sameTeam(e.data.src, caster)) continue;   // the caster's own team: both storms keep working
    const d = e.data, B = d.b || {};
    d.left = -1; d.cut = true; d.fade = Math.min(d.fade, 0.2);
    for (const t of d.foes || []) {
      if (t._blindUntil > world.time) t._blindUntil = 0;
      const sl = t.status && t.status.slow;
      if (sl && B.slow && Math.abs(sl.amt - B.slow) < 1e-6 && sl.t <= 0.21) { sl.t = 0; sl.amt = 0; }
    }
    if (d.foes) d.foes.length = 0;
    n++;
  }
  return n;
}

/** Phoenix Ember: a glowing ember orb with a flickering flame tail and orbiting sparks. */
class EmberOrb extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp, T = this.age * 22 + this.seed;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k, i) => {
      const r = 11 * k + 2, j = Math.sin(T + i * 1.3) * 3 * k;
      ctx.fillStyle = rgba(i < 3 ? F.alt : i < 7 ? F.main : F.ember, 0.5 * k);
      ctx.beginPath(); ctx.arc(tx + j, ty - j * 0.6 - (1 - k) * 6, r, 0, TAU); ctx.fill();
    });
    glow(ctx, x, y, 56, F.main, 0.7);
    glow(ctx, x, y, 24, F.alt, 0.9);
    for (let i = 0; i < 3; i++) {   // little sparks circling the orb
      const a = T * 0.5 + i * TAU / 3;
      ctx.fillStyle = rgba(F.core, 0.9);
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 15, y + Math.sin(a) * 9, 2.2, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(F.ember, 0.95); ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba(F.alt, 1); ctx.beginPath(); ctx.arc(x - 1, y - 1, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.arc(x - 2, y - 2, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

/** Glowing rune circle on the ground (perspective ellipse): rings, rotating rune ticks, two triangles, a soft glow. */
function drawRuneCircle(ctx, x, y, r, F, a, T) {
  const ry = r * 0.46;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  try {
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, rgba(F.main, 0.18 * a)); g.addColorStop(0.75, rgba(F.main, 0.1 * a)); g.addColorStop(1, rgba(F.main, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, TAU); ctx.fill();
  } catch (e) { /* stub canvas */ }
  for (const [k, lw, col, al] of [[1, 6, F.main, 0.55], [1, 2.4, F.core, 0.95], [0.78, 2, F.alt, 0.8], [0.34, 2, F.alt, 0.7]]) {
    ctx.strokeStyle = rgba(col, al * a); ctx.lineWidth = lw;
    ctx.beginPath(); ctx.ellipse(x, y, r * k, ry * k, 0, 0, TAU); ctx.stroke();
  }
  ctx.strokeStyle = rgba(F.chain, 0.85 * a); ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const q = T * 0.6 + i * TAU / 24, c = Math.cos(q), sn = Math.sin(q), l = i % 3 ? 0.06 : 0.12;
    ctx.moveTo(x + c * r * 0.82, y + sn * ry * 0.82); ctx.lineTo(x + c * r * (0.82 + l), y + sn * ry * (0.82 + l));
  }
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i <= 3; i++) {
      const q = -T * 0.4 + j * Math.PI / 3 + i * TAU / 3, px = x + Math.cos(q) * r * 0.74, py = y + Math.sin(q) * ry * 0.74;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
  ctx.restore();
}
/** One luminous chain from (x0, y0) toward (x1, y1), drawn up to fraction u, links alternating flat / edge-on. */
function drawChain(ctx, x0, y0, x1, y1, u, F, a, T) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) * u;
  if (L < 2) return;
  const ang = Math.atan2(dy, dx), ex = x0 + Math.cos(ang) * L, ey = y0 + Math.sin(ang) * L;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(F.main, 0.35 * a); ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.translate(x0, y0); ctx.rotate(ang);
  const step = 13, n = Math.floor(L / step), pulse = 0.8 + 0.2 * Math.sin(T * 8);
  for (let i = 0; i < n; i++) {
    const cx = i * step + step / 2;
    ctx.strokeStyle = rgba(i % 2 ? F.chain : F.core, 0.95 * a * pulse); ctx.lineWidth = i % 2 ? 2.6 : 3;
    ctx.beginPath();
    if (i % 2) { ctx.moveTo(cx - 7, 0); ctx.lineTo(cx + 7, 0); } else ctx.ellipse(cx, 0, 8, 4.2, 0, 0, TAU);
    ctx.stroke();
  }
  glow(ctx, L, 0, 22, F.core, 0.8 * a);
  ctx.restore();
}
/** Chains wrapped around a rooted foe's body (two tilted loops of links) + a soft glow. */
function drawWrap(ctx, t, F, a, T) {
  const h = (t.height || 80) * (t.scaleK || 1), w = Math.max(18, (t.r || 22) * 1.15);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glow(ctx, t.x, t.y - h * 0.45, h * 0.55, F.main, 0.3 * a);
  for (const [fy, tilt] of [[0.32, 0.12], [0.58, -0.14]]) {
    const cy = t.y - h * fy;
    ctx.strokeStyle = rgba(F.main, 0.4 * a); ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(t.x, cy, w, w * 0.32, tilt, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(F.chain, 0.95 * a); ctx.lineWidth = 2.6;
    if (ctx.setLineDash) { ctx.setLineDash([9, 5]); ctx.lineDashOffset = -T * 30; }
    ctx.beginPath(); ctx.ellipse(t.x, cy, w, w * 0.32, tilt, 0, TAU); ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);
  }
  ctx.restore();
}
/** A falling ember streak + fire burst on (x, y) (Ember Storm tick). */
function emberStrike(w, x, y, h, F) {
  const sx = x + (Math.random() - 0.5) * 220, top = y - 520, ty = y - h * 0.4;
  w.fx.light(x, ty, 220, F.main, 0.25, 1);
  w.particles.burst('fire', x, y - h * 0.35, 6, { r: 18 });
  w.particles.burst('spark', x, ty, 6, { colors: ['#ffffff', F.alt, F.ember], speed: 1.0 });
  spawnEffect(w, { x, y: y + 1, life: 0.32, topLayer: true, render(e, ctx) {
    const k = e.t / 0.32, u = Math.min(1, k / 0.4), fade = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6, u0 = Math.max(0, u - 0.35);
    const hx = sx + (x - sx) * u, hy2 = top + (ty - top) * u, bx = sx + (x - sx) * u0, by = top + (ty - top) * u0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(F.alt, 0.8 * fade); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(hx, hy2); ctx.stroke();
    ctx.strokeStyle = rgba(F.ember, 0.4 * fade); ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(hx, hy2); ctx.stroke();
    glow(ctx, hx, hy2, 26, F.main, 0.9 * fade);
    if (u >= 1) glow(ctx, x, ty, 60 * (0.6 + k), F.ember, 0.7 * fade);
    ctx.restore();
  } });
}

Object.assign(ABILITIES_V10, {
  pangtong_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1, fan = (n - 1) * TN('pangtong', 'basic', 'fanDeg') * DEG;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
      const pr = new EmberOrb({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
        kind: 'fire', life: b.range / b.speed, radius: TN('pangtong', 'basic', 'projR'), glow: 110, color: F.main,
        onHit(w, t, q) {
          impactFx(w, q.x, q.y - q.z, F.main, 0.85);
          w.particles.burst('fire', q.x, q.y - q.z, 5, { r: 12 });
          w.particles.burst('spark', q.x, q.y - q.z, 5, { colors: ['#ffffff', F.alt, F.ember], speed: 0.9 });
          if (b.splashR > 0 && b.splash > 0 && t) {
            hitCircle(w, p, t.x, t.y, b.splashR, b.dmg * b.splash, { exclude: new Set([t]), kind: 'fire', color: F.main, flash: 0.06 });
            w.fx.ring(t.x, t.y, 6, b.splashR, F.main, 0.22, 4);
          }
        } });
      pr.fxp = F;
      world.add(pr);
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.75);
    world.particles.burst('spark', m.x, m.y - m.z, 3, { colors: ['#ffffff', F.alt], speed: 0.6 });
    sfx(world, 'fire', p.x, { vol: 0.3, pitch: 1.4 + Math.random() * 0.2 });
  } },
  pangtong_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, h = p.height || 108;
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const shoot = 0.14, life = b.delay + shoot + b.root + 0.7;
    p.casting = Math.max(p.casting || 0, TN('pangtong', 'skill', 'castLock'));
    p.poseF = 3; p.poseT = 0.45;
    shout(p, 'chains', 0.55, 1.5);
    world.fx.ring(p.x, p.y, 10, 110, F.main, 0.35, 6);
    world.particles.burst('spark', p.x, p.y - h * 0.8, 8, { colors: ['#ffffff', F.alt, F.main], speed: 0.9 });
    sfx(world, 'curse', ax, { pitch: 1.5, vol: 0.4 }); sfx(world, 'holy', ax, { pitch: 0.9, vol: 0.35 });
    return spawnEffect(world, { x: ax, y: ay, life, topLayer: true, data: { C: [], fired: false, caught: 0, endT: -1, cx: ax, cy: ay, r: b.r }, update(e, w) {
      const d = e.data;
      if (!d.fired && e.t >= b.delay) {
        d.fired = true;
        // every foe INSIDE the circle (hitCircle: centre distance <= r + its radius): damage, then root
        const hs = hitCircle(w, p, ax, ay, b.r, b.dmg, { isSkill: true, kind: 'holy', color: F.main, flash: 0.1 });
        hs.forEach((t, i) => {
          if (gone(t) || t._killed) return;
          applyStatus(t, { root: b.root });
          if (!(t.status && t.status.root > 0)) return;
          const dx = t.x - ax, dy = t.y - ay, dd = Math.hypot(dx, dy);
          const q = dd > 20 ? Math.atan2(dy / 0.46, dx) : i * 2.4;
          d.C.push({ t, px: t.x, py: t.y, ang: q, born: e.t, broke: -1 });
          floatLabel(w, t, 'ROOTED', F.alt);
        });
        d.caught = d.C.length;
        w.fx.ring(ax, ay, 16, b.r * 1.1, F.core, 0.3, 8);
        w.fx.light(ax, ay - 30, b.r * 2.6, F.main, 0.45, 1);
        w.particles.burst('spark', ax, ay - 20, 16, { colors: ['#ffffff', F.chain, F.main], speed: 1.4 });
        if (hs.length) { w.hitstop(0.03); w.shake(4 + Math.min(4, hs.length), 0.16); }
        sfx(w, 'shield', ax, { pitch: 0.7, vol: 0.55 }); sfx(w, 'hit_heavy', ax, { pitch: 1.5, vol: 0.35 });
      }
      let held = 0;
      for (const c of d.C) {
        if (c.broke >= 0) continue;
        const t = c.t;
        if (gone(t) || t._killed || !(t.status && t.status.root > 0)) {
          c.broke = e.t;
          if (!gone(t)) w.particles.burst('spark', t.x, t.y - (t.height || 80) * 0.45, 8, { colors: ['#ffffff', F.chain, F.main], speed: 1.2 });
          continue;
        }
        held++;
        // pinned where the chains caught it (dashes, shoves and knockback cannot drag it out)
        t.x = c.px; t.y = c.py;
        if (t.vx != null) { t.vx = 0; t.vy = 0; }
      }
      if (d.fired && !held && d.endT < 0) { d.endT = e.t; e.life = Math.min(e.life, e.t + 0.45); }
    }, ground(e, ctx, w) {
      const d = e.data, k = e.t / Math.max(0.01, b.delay), open = easeOutCubic(Math.min(1, k));
      const a = Math.min(1, k * 1.5) * (d.endT >= 0 ? Math.max(0, 1 - (e.t - d.endT) / 0.4) : 1);
      if (a > 0.01) drawRuneCircle(ctx, ax, ay, b.r * (0.6 + 0.4 * open), F, a, (w && w.time) || e.t);
    }, render(e, ctx, w) {
      const d = e.data, T = (w && w.time) || e.t;
      for (const c of d.C) {
        const t = c.t;
        const fade = c.broke < 0 ? 1 : Math.max(0, 1 - (e.t - c.broke) / 0.3);
        if (fade <= 0.01 || gone(t)) continue;
        const u = Math.min(1, (e.t - c.born) / shoot);
        const th = (t.height || 80) * (t.scaleK || 1);
        const x0 = ax + Math.cos(c.ang) * b.r * 0.9, y0 = ay + Math.sin(c.ang) * b.r * 0.46 * 0.9;
        drawChain(ctx, x0, y0, t.x, t.y - th * 0.42, u, F, fade, T);
        // a second chain from another point of the circle for a proper bind
        const x2 = ax + Math.cos(c.ang + 2.2) * b.r * 0.9, y2 = ay + Math.sin(c.ang + 2.2) * b.r * 0.46 * 0.9;
        drawChain(ctx, x2, y2, t.x, t.y - th * 0.3, u, F, 0.7 * fade, T + 1);
        if (u >= 1) drawWrap(ctx, t, F, fade, T);
      }
    }, lights(e, L) {
      L.add(ax, ay - 20, b.r * 1.6, { color: F.main, intensity: 0.6, glow: 0.35 });
      for (const c of e.data.C) if (c.broke < 0 && !gone(c.t)) L.add(c.t.x, c.t.y - 40, 120, { color: F.alt, intensity: 0.5, glow: 0.3 });
    } });
  } },
  pangtong_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx, h = p.height || 108, key = sideKey(p);
    const reg = world._emberStorm || (world._emberStorm = {});
    p.casting = Math.max(p.casting || 0, TN('pangtong', 'ult', 'castLock'));
    p.poseF = 2; p.poseT = 0.5;
    shout(p, 'embers', 1, 2.2, true);
    cutRivalStorms(world, p);   // one team storm at a time: the embers end any east wind / Yellow Sky
    emberStorm(world, b.dur);
    world.fx.flashScreen('#ffb060', 0.25, 0.35);
    world.fx.ring(p.x, p.y, 20, 320, F.main, 0.6, 8);
    world.fx.light(p.x, p.y - h * 0.6, 520, F.main, 0.5, 1.2);
    world.particles.burst('fire', p.x, p.y - h * 0.5, 16, { r: 40 });
    world.particles.burst('spark', p.x, p.y - h * 0.8, 18, { colors: ['#ffffff', F.alt, F.main, F.ember], speed: 1.8 });
    world.shake(6, 0.3);
    sfx(world, 'fire', p.x, { pitch: 0.6, vol: 0.7 }); sfx(world, 'explosion', p.x, { vol: 0.4, pitch: 0.7 });
    const cur = reg[key];
    if (cur && !cur.dead && cur.data.left > 0) {   // recast: refresh the storm (timer + numbers), never a second one
      const d = cur.data; d.src = p; d.b = b; d.left = b.dur; d.tick = b.tick; d.refreshed = (d.refreshed || 0) + 1;
      return cur;
    }
    reg[key] = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: { src: p, b, left: b.dur, tick: b.tick, ticks: 0, hits: 0, fade: 0, foes: [], kind: 'ember' }, update(e, w, dt) {
      const d = e.data, B = d.b, src = d.src;
      d.left -= dt; d.tick -= dt;
      const on = d.left > -dt * 0.5;
      d.fade = Math.max(0, Math.min(1, d.fade + (on ? dt / 0.6 : -dt / (d.cut ? 0.3 : 1.5))));
      if (!on) { d.foes.length = 0; if (d.fade <= 0) { e.t = e.life; if (reg[key] === e) reg[key] = null; } return; }
      const foes = d.foes; foes.length = 0;
      for (const t of targetsFor(w, (src && src.team) || 'player')) if (live(t)) foes.push(t);
      if (d.tick <= dt * 0.5) {
        d.tick += B.tick; d.ticks++;
        const dmg = weatherDmg(src);   // weather: INT/2, pierces armour
        for (const t of foes) {
          if (!liveA(t)) continue;
          emberStrike(w, t.x, t.y, t.height || 80, F);
          if (dealDamage(w, t, dmg, { source: src, kind: 'fire', dmgType: 'magic', isUlt: true, ignoreDef: true, flatPower: true, crit: false, weather: true, aoe: true, color: '#ffb04a', flash: 0.12 }) > 0) d.hits++;
        }
        sfx(w, 'fire', src.x, { vol: 0.45, pitch: 0.8 + Math.random() * 0.3 });
        w.shake(2, 0.12);
      }
    }, render(e, ctx, w) {
      // smouldering embers rising around every foe while the storm lasts
      const d = e.data, a = d.fade;
      if (!(a > 0.02)) return;
      const T = w.time;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const t of d.foes) {
        if (!live(t)) continue;
        const th = (t.height || 80) * (t.scaleK || 1);
        for (let i = 0; i < 4; i++) {
          const q = T * 2.2 + i * TAU / 4 + t.x * 0.01, k = (T * 0.9 + i * 0.25) % 1;
          const x = t.x + Math.cos(q) * (t.r || 22) * 0.9, y = t.y - th * (0.15 + 0.7 * k);
          ctx.fillStyle = rgba(i % 2 ? F.alt : F.ember, 0.8 * a * (1 - k));
          ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
        }
        glow(ctx, t.x, t.y - 4, (t.r || 22) * 1.4, F.ember, 0.18 * a);
      }
      ctx.restore();
    } });
    return reg[key];
  } },
});

// ================================================================== V10 Huang Zhong
/** A glowing golden arrow at (x, y) pointing along a: light glow, shaft, white-gold head, teal-and-white crane fletching. */
function drawGoldArrow(ctx, x, y, a, s, F, gl = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x + Math.cos(a) * 10 * s, y + Math.sin(a) * 10 * s, 34 * s, F.main, 0.75 * gl);
  glow(ctx, x + Math.cos(a) * 16 * s, y + Math.sin(a) * 16 * s, 14 * s, F.core, 0.9 * gl);
  ctx.translate(x, y); ctx.rotate(a);
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6a4a14'; ctx.lineWidth = 4.2 * s;
  ctx.beginPath(); ctx.moveTo(-26 * s, 0); ctx.lineTo(12 * s, 0); ctx.stroke();
  ctx.strokeStyle = '#ffe58a'; ctx.lineWidth = 2.2 * s;
  ctx.beginPath(); ctx.moveTo(-26 * s, 0); ctx.lineTo(12 * s, 0); ctx.stroke();
  // fletching: two crane feathers (white with teal tips)
  for (const sd of [-1, 1]) {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(30,80,72,0.9)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-14 * s, 0); ctx.quadraticCurveTo(-22 * s, sd * 8 * s, -31 * s, sd * 8.5 * s); ctx.lineTo(-27 * s, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = F.teal || '#5ad8c8';
    ctx.beginPath(); ctx.moveTo(-27 * s, sd * 4.5 * s); ctx.lineTo(-31 * s, sd * 8.5 * s); ctx.lineTo(-27.5 * s, sd * 1.5 * s); ctx.closePath(); ctx.fill();
  }
  // head
  ctx.fillStyle = '#fff6c8'; ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(24 * s, 0); ctx.lineTo(10 * s, -6 * s); ctx.lineTo(13 * s, 0); ctx.lineTo(10 * s, 6 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 18 * s, 0, 12 * s, F.core, 0.95 * gl);
  ctx.restore();
}

/** Golden Arrow (basic): a strong single arrow with a golden light streak. */
class GoldArrow extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), F = this.fxp;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    let px = x, py = y;
    this._trail((tx, ty, k, i) => {
      ctx.strokeStyle = rgba(i < 3 ? F.core : F.main, 0.75 * k); ctx.lineWidth = 7 * k + 1;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
      px = tx; py = ty;
    });
    ctx.restore();
    drawGoldArrow(ctx, x, y, a, 1, F, 0.8);
  }
}

/** Crane-Feather Seeker: a big golden arrow locked onto ONE foe, steering after it until it hits (only that foe). */
class SeekerArrow extends HeroProjectile {
  constructor(o) {
    super(o);
    this.tgt = o.tgt || null; this.turn = o.turn || 4; this.turnUp = o.turnUp || 8;
    this.path = [];   // long light trail (ground x, screen y)
    this.locks = this.tgt ? 1 : 0;
  }
  retarget(world) {
    const rr = TN('huangzhong', 'skill', 'retargetR');
    let best = null, bd = rr * rr;
    for (const t of targetsFor(world, this.team)) {
      if (!live(t) || t.untargetable || this.hits.has(t)) continue;
      const d = (t.x - this.x) ** 2 + (t.y - this.y) ** 2;
      if (d < bd) { bd = d; best = t; }
    }
    if (best) this.locks++;
    return best;
  }
  update(dt, world) {
    if (this.delay > 0) { this.delay -= dt; return; }
    this.age += dt; this.life -= dt;
    let t = this.tgt;
    if (t && (!live(t) || t.untargetable)) t = this.tgt = this.retarget(world);
    if (t) {
      const tr = t.r || 16, want = Math.atan2((t.y - tr * 0.3) - this.y, t.x - this.x);
      const mt = (this.turn + this.turnUp * this.age) * dt, d = angleDiff(this.angle, want);
      this.angle += Math.max(-mt, Math.min(mt, d));
      this.vx = Math.cos(this.angle) * this.speed; this.vy = Math.sin(this.angle) * this.speed;
    }
    this.tx[this.ti] = this.x; this.ty[this.ti] = this.y - this.z;
    this.ti = (this.ti + 1) % this.tx.length; if (this.tn < this.tx.length) this.tn++;
    this.path.push(this.x, this.y - this.z); if (this.path.length > 52) this.path.splice(0, 2);
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (Math.random() < 0.6 && world.particles) world.particles.emit('holy', this.x, this.y - this.z, { n: 1, colors: ['#ffffff', this.fxp.alt, this.fxp.main], size: 0.5, speed: 0.15 });
    if (this.life <= 0) { this.expire(world); return; }
    if (!t || this.hits.has(t)) return;
    // collides with its locked target ONLY (ground-plane ellipse test, as Projectile)
    const tr = t.r || 16, dx = t.x - this.x, dy = (t.y - tr * 0.3) - this.y, rx = this.r + tr + TN('huangzhong', 'skill', 'hitPad'), ry = rx * 1.35;
    if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1) return;
    this.hits.add(t);
    this.hitTarget(world, t);
  }
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), F = this.fxp, P = this.path, n = P.length / 2;
    const fade = Math.min(1, this.life / 0.25);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [w, col, al] of [[22, F.main, 0.16], [11, F.alt, 0.4], [4, F.core, 0.9]]) {
      const st = Q.fxStep || 1;   // big fights / low graphics: longer, fewer trail pieces
      for (let i = st; i < n; i += st) {
        const k = i / n, i0 = i - st;
        ctx.strokeStyle = rgba(col, al * k * fade); ctx.lineWidth = w * (0.3 + 0.7 * k);
        ctx.beginPath(); ctx.moveTo(P[i0 * 2], P[i0 * 2 + 1]); ctx.lineTo(i + st >= n ? x : P[i * 2], i + st >= n ? y : P[i * 2 + 1]); ctx.stroke();
      }
    }
    // sparkles strewn along the curve
    for (let i = 2; i < n; i += 4) {
      const k = i / n, tw = 0.5 + 0.5 * Math.sin(this.age * 30 + i);
      glow(ctx, P[i * 2], P[i * 2 + 1], 9 * k + 3, F.core, 0.8 * k * tw * fade);
    }
    glow(ctx, x, y, 90, F.main, 0.4 * fade);
    ctx.restore();
    drawGoldArrow(ctx, x, y, a, 2.1, F, fade);
  }
}

/** Golden target circle of the arrow rain (perspective ellipse): rings, ticks, cross-hair, soft fill. */
function drawTargetCircle(ctx, x, y, r, F, a, T) {
  const ry = r * 0.46;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  try {
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, rgba(F.main, 0.22 * a)); g.addColorStop(0.7, rgba(F.main, 0.08 * a)); g.addColorStop(1, rgba(F.main, 0.18 * a));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, TAU); ctx.fill();
  } catch (e) { /* stub canvas */ }
  const pulse = 0.85 + 0.15 * Math.sin(T * 6);
  for (const [k, lw, col, al] of [[1, 7, F.main, 0.5], [1, 2.6, F.core, 0.95], [0.66, 2.2, F.alt, 0.8], [0.33, 2, F.main, 0.8], [0.08, 3, F.core, 0.9]]) {
    ctx.strokeStyle = rgba(col, al * a * pulse); ctx.lineWidth = lw;
    ctx.beginPath(); ctx.ellipse(x, y, r * k, ry * k, 0, 0, TAU); ctx.stroke();
  }
  ctx.strokeStyle = rgba(F.core, 0.7 * a); ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {   // cross-hair
    const q = i * Math.PI / 2 + T * 0.25, c = Math.cos(q), sn = Math.sin(q);
    ctx.moveTo(x + c * r * 0.4, y + sn * ry * 0.4); ctx.lineTo(x + c * r * 0.92, y + sn * ry * 0.92);
  }
  for (let i = 0; i < 32; i++) {   // rotating rim ticks
    const q = -T * 0.5 + i * TAU / 32, c = Math.cos(q), sn = Math.sin(q), l = i % 4 ? 0.05 : 0.1;
    ctx.moveTo(x + c * r * 1.02, y + sn * ry * 1.02); ctx.lineTo(x + c * r * (1.02 + l), y + sn * ry * (1.02 + l));
  }
  ctx.stroke();
  ctx.restore();
}
/** Sparkling impact of one rain arrow. */
function arrowImpact(w, x, y, F, r) {
  w.fx.ring(x, y, 6, r * 1.1, F.core, 0.26, 5);
  w.fx.light(x, y - 20, r * 3.2, F.main, 0.22, 1);
  w.particles.burst('spark', x, y - 10, 7, { colors: ['#ffffff', F.alt, F.main], speed: 1.1 });
  if (Math.random() < 0.5) w.particles.burst('holy', x, y - 16, 3, { r: 14, colors: ['#ffffff', F.alt, F.teal] });
}

Object.assign(ABILITIES_V10, {
  huangzhong_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, n = p.stats.projectiles || 1, fan = (n - 1) * TN('huangzhong', 'basic', 'fanDeg') * DEG;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
      const pr = new GoldArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
        kind: 'phys', knockback: b.knockback, life: b.range / b.speed, radius: TN('huangzhong', 'basic', 'projR'), glow: 90, color: F.main,
        onHit(w, t, q) { impactFx(w, q.x, q.y - q.z, F.main, 0.75); w.particles.burst('spark', q.x, q.y - q.z, 4, { colors: ['#ffffff', F.alt, F.main], speed: 0.9 }); } });
      pr.fxp = F;
      world.add(pr);
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, F.main, 0.7);
    sfx(world, 'arrow', p.x, { vol: 0.6, pitch: 0.85 + Math.random() * 0.1 });
  } },
  huangzhong_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx, h = p.height || 108;
    // lock: the foe nearest the aim point among those within reach of him; else the nearest foe to him in reach
    const cand = world.enemies.filter((e) => live(e) && !e.untargetable && Math.hypot(e.x - p.x, e.y - p.y) <= b.reach);
    let tgt = null, bd = Infinity;
    for (const e of cand) { const d = Math.hypot(e.x - aim.x, e.y - aim.y); if (d < bd) { bd = d; tgt = e; } }
    let a = aim.angle;
    if (tgt) {
      const at = Math.atan2(tgt.y - p.y, tgt.x - p.x), side = angleDiff(at, aim.angle) >= 0 ? 1 : -1;
      a = at + side * TN('huangzhong', 'skill', 'launchOff');   // launch a little off-line so the homing curve shows
    }
    const m = handPos(p, a);
    const pr = new SeekerArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: 'player', source: p, speed: b.speed, dmg: b.dmg, pierce: 0,
      kind: 'phys', knockback: TN('huangzhong', 'skill', 'knockback'), life: b.life, radius: TN('huangzhong', 'skill', 'projR'), glow: 150, color: F.main, tgt, turn: b.turn, turnUp: b.turnUp,
      hitOpts: { isSkill: true, flash: 0.12 },
      onHit(w, t, q) {
        applyStatus(t, { slow: { amt: b.slow, dur: b.slowDur } });
        impactFx(w, q.x, q.y - q.z, F.core, 1.3);
        w.fx.ring(t.x, t.y, 10, 120, F.main, 0.35, 7);
        w.fx.light(t.x, hy(t), 300, F.main, 0.35, 1.1);
        w.particles.burst('spark', q.x, q.y - q.z, 14, { colors: ['#ffffff', F.alt, F.main], speed: 1.5 });
        w.particles.burst('holy', q.x, q.y - q.z, 8, { r: 22, colors: ['#ffffff', F.alt, F.teal] });
        w.hitstop(0.04); w.shake(5, 0.15);
        sfx(w, 'hit_heavy', q.x, { pitch: 1.2, vol: 0.55 }); sfx(w, 'holy', q.x, { pitch: 1.6, vol: 0.3 });
      } });
    pr.fxp = F;
    world.add(pr);
    p.casting = Math.max(p.casting || 0, TN('huangzhong', 'skill', 'castLock'));
    p.poseF = 3; p.poseT = 0.4;
    shout(p, 'seeker', 0.5, 1.5);
    muzzleFx(world, m.x, m.y - m.z, a, F.main, 1.3);
    world.fx.light(p.x, p.y - h * 0.6, 260, F.main, 0.3, 0.9);
    world.particles.burst('holy', m.x, m.y - m.z, 10, { r: 22, colors: ['#ffffff', F.alt, F.main] });
    world.camera.kick(-Math.cos(a), -Math.sin(a), 5);
    sfx(world, 'arrow', p.x, { pitch: 0.7, vol: 0.8 }); sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.35 });
    return pr;
  } },
  huangzhong_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, h = p.height || 108;
    let ax = aim.x, ay = aim.y;
    { const dx = ax - p.x, dy = ay - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { ax = p.x + dx / d * b.reach; ay = p.y + dy / d * b.reach; } }
    const R = b.r, inside = (t) => Math.hypot(t.x - ax, (t.y - ay)) <= R;
    // landing spots: a sunflower spread over the circle (even coverage), shuffled
    const spots = [];
    for (let i = 0; i < b.count; i++) { const rr = Math.sqrt((i + 0.5) / b.count) * R * TN('huangzhong', 'ult', 'spreadFrac'), q = i * 2.39996; spots.push([ax + Math.cos(q) * rr, ay + Math.sin(q) * rr]); }
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const gap = b.dur / Math.max(1, b.count - 1), life = b.delay + b.dur + b.fall + 0.9;
    p.casting = Math.max(p.casting || 0, TN('huangzhong', 'ult', 'castLock'));
    p.poseF = 3; p.poseT = 0.5;
    shout(p, 'rain', 1, 2.2, true);
    // he looses a volley high into the sky
    const m = handPos(p, -Math.PI / 2);
    world.fx.light(p.x, p.y - h * 0.6, 360, F.main, 0.5, 1);
    world.particles.burst('holy', m.x, m.y - m.z, 14, { r: 30, colors: ['#ffffff', F.alt, F.main] });
    sfx(world, 'arrow', p.x, { pitch: 0.6, vol: 0.9 }); sfx(world, 'holy', ax, { pitch: 0.7, vol: 0.5 });
    spawnEffect(world, { x: m.x, y: m.y, life: 0.4, topLayer: true, render(e, ctx) {
      const k = e.t / 0.4, al = 1 - k;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const x = m.x + i * 10, y0 = m.y - m.z - k * 950;
        ctx.strokeStyle = rgba(i ? F.main : F.core, 0.8 * al); ctx.lineWidth = i ? 3 : 5;
        ctx.beginPath(); ctx.moveTo(x + i * k * 40, y0 + 150); ctx.lineTo(x + i * k * 60, y0); ctx.stroke();
      }
      glow(ctx, m.x, m.y - m.z - k * 950, 60, F.core, 0.9 * al);
      ctx.restore();
    } });
    return spawnEffect(world, { x: ax, y: ay, life, topLayer: true, data: { A: [], n: 0, next: b.delay, hits: 0, foesHit: new Set(), outside: 0 }, update(e, w, dt) {
      const d = e.data;
      while (d.n < b.count && e.t >= d.next) {
        let [x, y] = spots[d.n];
        if (d.n % TN('huangzhong', 'ult', 'aimEvery') === TN('huangzhong', 'ult', 'aimEvery') - 1) {   // every 4th arrow aims at a live foe inside the circle
          const L = w.enemies.filter((t) => live(t) && !t.untargetable && inside(t));
          if (L.length) {
            const t = L[Math.floor(rng.next() * L.length)];
            x = t.x + rng.range(-18, 18); y = t.y + rng.range(-12, 12);
            const dx = x - ax, dy = y - ay, dd = Math.hypot(dx, dy);
            const sf = TN('huangzhong', 'ult', 'spreadFrac');
            if (dd > R * sf) { x = ax + dx / dd * R * sf; y = ay + dy / dd * R * sf; }
          }
        }
        d.A.push({ x, y, t: 0, hit: false, sx: -150 - rng.next() * 60, lean: rng.range(-0.08, 0.08), s: 1.15 + rng.next() * 0.35 });
        d.n++; d.next += gap;
      }
      for (const ar of d.A) {
        ar.t += dt;
        if (!ar.hit && ar.t >= b.fall) {
          ar.hit = true;
          const hs = hitCircle(w, p, ar.x, ar.y, b.hitR, b.dmg, { isUlt: true, knockback: TN('huangzhong', 'ult', 'hitKnockback'), kind: 'phys', color: F.main, flash: 0.06, filter: inside });
          for (const t of hs) { d.foesHit.add(t); impactFx(w, t.x, hy(t), F.core, 0.7); }
          d.hits += hs.length;
          arrowImpact(w, ar.x, ar.y, F, b.hitR);
          if (hs.length) w.shake(2.5, 0.08);
          if ((d.n & 1) || hs.length) sfx(w, 'arrow', ar.x, { pitch: 1.3 + rng.next() * 0.3, vol: 0.28 });
        }
      }
      if (d.n >= b.count && e.t >= b.delay + b.dur + b.fall && !d.finale) {
        d.finale = true;
        w.fx.ring(ax, ay, 20, R * 1.15, F.core, 0.45, 9);
        w.fx.light(ax, ay - 40, R * 3, F.main, 0.45, 1.2);
        w.particles.burst('holy', ax, ay - 30, 18, { r: R * 0.5, colors: ['#ffffff', F.alt, F.main] });
        w.shake(5, 0.2);
      }
    }, ground(e, ctx, w) {
      const k = Math.min(1, e.t / Math.max(0.01, b.delay)), open = easeOutCubic(k), T = (w && w.time) || e.t;
      const endT = b.delay + b.dur + b.fall + 0.3, a = Math.min(1, k * 1.6) * (e.t > endT ? Math.max(0, 1 - (e.t - endT) / 0.6) : 1);
      if (a > 0.01) drawTargetCircle(ctx, ax, ay, R * (0.5 + 0.5 * open), F, a, T);
      // landed arrows stay stuck in the ground, glowing, then fade
      for (const ar of e.data.A) {
        if (!ar.hit) continue;
        const age = ar.t - b.fall, f = Math.max(0, 1 - age / 0.9);
        if (f <= 0) continue;
        ctx.save(); ctx.globalAlpha *= f;
        drawGoldArrow(ctx, ar.x - 6, ar.y - 14 * ar.s, Math.PI / 2 + 0.35 + ar.lean, 0.8 * ar.s, F, 0.6);
        ctx.restore();
      }
    }, render(e, ctx) {
      // falling arrows: bright streaks from the sky
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const ar of e.data.A) {
        if (ar.hit) {
          const age = ar.t - b.fall;
          if (age < 0.25) { const f = 1 - age / 0.25; glow(ctx, ar.x, ar.y - 10, 60 * (1 + age * 2), F.core, 0.8 * f); glow(ctx, ar.x, ar.y - 10, 110, F.main, 0.35 * f); }
          continue;
        }
        const k = ar.t / b.fall, u = k * k, h0 = 820;
        const x = ar.x + ar.sx * (1 - u), y = ar.y - h0 * (1 - u), x1 = ar.x + ar.sx * (1 - Math.max(0, u - 0.28)), y1 = ar.y - h0 * (1 - Math.max(0, u - 0.28));
        for (const [w, col, al] of [[16, F.main, 0.22], [7, F.alt, 0.55], [2.5, F.core, 1]]) {
          ctx.strokeStyle = rgba(col, al); ctx.lineWidth = w * ar.s;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x, y); ctx.stroke();
        }
        glow(ctx, x, y, 26 * ar.s, F.core, 0.9);
        // target spark on the ground where it will land
        glow(ctx, ar.x, ar.y, 18 + 26 * k, F.main, 0.35 * k);
      }
      ctx.restore();
      for (const ar of e.data.A) {
        if (ar.hit) continue;
        const k = ar.t / b.fall, u = k * k, h0 = 820;
        drawGoldArrow(ctx, ar.x + ar.sx * (1 - u), ar.y - h0 * (1 - u), Math.atan2(h0, -ar.sx), 1.0 * ar.s, F, 1);
      }
    }, lights(e, L) {
      const k = Math.min(1, e.t / Math.max(0.01, b.delay));
      L.add(ax, ay - 20, R * 1.7, { color: F.main, intensity: 0.5 * k, glow: 0.3 });
      for (const ar of e.data.A) if (!ar.hit || ar.t - b.fall < 0.2) L.add(ar.x, ar.y - 30, 150, { color: F.main, intensity: 0.6, glow: 0.35 });
    } });
  } },
});
export { GoldArrow, SeekerArrow };   // reused by C143 Deng Mao's fire arrows (abilities_dengmao.js)
