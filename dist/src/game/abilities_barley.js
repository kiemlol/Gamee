// V10 Barley (Merchant, "Harvest Peddler"; art = assets/src/merchants_v1 design 04, installed by install_04.py) and his
// shiba inu KURI. Same contract as abilities_brynn.js ({ cast(world, player, aim) } on the strike frame), merged into
// ABILITIES in abilities.js. Numbers live in HEROES.barley.stats / .companion (data/heroes.js); damage + heals go through
// combat.js (ATK / level / gear / skStats upgrades). Foes come from hitArc / hitCircle / targetsFor, allies from
// alliesOf (world.players + allies), so Bot Battle's runAs works for the red side too.
//   barley_basic  Mace Swing     a heavy mace swing in front (hitArc arc / range, knockback), alternating sides.
//   barley_skill  Mace Smash     lunge `dist` px in `dur` s (brief invuln, strike pose) and slam at the landing point:
//                                hitCircle r, dmg, STUN `stun` s (applyStatus: ccResist shortens it), knockback, dust ring.
//   barley_ult    Harvest Feast  tosses his basket: `fruits` glowing fruits / vegetables arc out (`flight` s) and scatter
//                                over a circle (r) at the aim point (<= reach). For `dur` s the ground there glows and every
//                                ally inside (him too) heals hpsPct x max HP per second (ticks every `tick` s); each fruit is
//                                also a PICKUP: the first ally (not at full HP) that steps on it eats it for pickHeal x max HP.
//   Trait Loyal Kuri (companion {type: 'shiba'}): KuriCompanion follows Barley everywhere (adventure rooms through the
//   companion system, the Training Arena / Bot Battle on his first cast). Kuri BITES the foes near Barley (dmg every
//   `rate` s, source = Barley) and GUARDS him: owner._guard takes `share` of every hit Barley would take into Kuri's own HP
//   (maxHp = hpMul x Barley's max HP). At 0 HP Kuri is knocked out (dizzy, no guard / bites) and gets back up after
//   `respawn` s with full HP; out of combat (no hit for 3 s) he regenerates `regen` x max HP per second.
//   Art pets/kuri_0..4 = idle, run A, run B, bite, knocked out (placeholder drawing when missing).
import { Entity, spawnEffect } from './entity.js';
import { hitArc, hitCircle, heal, applyStatus, dealDamage } from './combat.js';
import { rng, easeOutCubic } from '../core/math.js';
import { assets } from '../core/assets.js';
import { glow, rgba, drawSprite, drawShadow } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel } from './abilities_fx.js';
import { TN } from './kit_tune.js';
import { alliesOf } from './abilities_v51.js';
import { COMPANION_KINDS } from './companion.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const liveFoe = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && e.hp > 0;
const hy = (t) => t.y - (t.height || 80) * 0.5;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}

// ================================================================== Kuri the shiba
const KURI_ART_K = 1;   // pets/kuri_*: uniform 248x200 canvases (tools/chroma.py sheet --uniform), the idle content fills the height
/** Draw Kuri (sprite frame, or a little orange placeholder dog). Faces right; flip mirrors. */
export function drawKuri(ctx, x, y, h, frame = 0, flip = false, alpha = 1, opts = {}) {
  const id = `pets/kuri_${frame}`;
  if (assets.has(id)) { drawSprite(ctx, id, x, y, Object.assign({ h: h * KURI_ART_K, flip, alpha }, opts)); return; }
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#3a2210';
  const ko = frame === 4;
  ctx.fillStyle = '#e8873a';
  ctx.beginPath(); ctx.ellipse(-4, ko ? -h * 0.18 : -h * 0.38, h * 0.42, h * (ko ? 0.17 : 0.22), 0, 0, TAU); ctx.fill(); ctx.stroke();   // body
  ctx.beginPath(); ctx.arc(h * 0.34, ko ? -h * 0.22 : -h * 0.62, h * 0.24, 0, TAU); ctx.fill(); ctx.stroke();   // head
  ctx.fillStyle = '#fff1dc'; ctx.beginPath(); ctx.arc(h * 0.42, ko ? -h * 0.18 : -h * 0.55, h * 0.11, 0, TAU); ctx.fill();   // cheek
  ctx.restore();
}

export class KuriCompanion extends Entity {
  constructor(owner, def) {
    const f = owner.facing || 1;
    super({ kind: 'effect', x: owner.x - f * 70, y: owner.y + 18, r: 18 });
    this.owner = owner; this.def = def;
    this.solid = false; this.untargetable = true; this.ignoreCount = true; this.isCompanion = true; this.companionId = 'shiba';
    this.height = def.h || 52; this.facing = f; this.t = Math.random() * 3; this.vx = 0; this.vy = 0; this.moving = false; this.walkT = 0;
    this.state = 'idle'; this.stateT = 0; this.cd = this.kt().startCd; this.target = null; this.retarget = 0; this.leaving = 0;
    this.maxHp = Math.max(this.kt().minHp, Math.round((owner.maxHp || 100) * (def.hpMul || 0.5)));
    this.hp = this.maxHp; this.koT = 0; this.lastHit = -9; this.hurtT = 0; this.bites = 0; this.guarded = 0;
    owner._kuri = this;
    owner._guard = (world, dmg) => this.guard(world, dmg);
  }
  /** Pet AI tunables (data/kit_tuning barley.companion; TofuCompanion overrides with nils.companion). */
  kt() { return { startCd: TN('barley', 'companion', 'startCd'), minHp: TN('barley', 'companion', 'minHp'), calmTime: TN('barley', 'companion', 'calmTime'), leash: TN('barley', 'companion', 'leash'), retarget: TN('barley', 'companion', 'retarget'), chaseExtra: TN('barley', 'companion', 'chaseExtra'), threatMul: TN('barley', 'companion', 'threatMul'), chaseSpeedMul: TN('barley', 'companion', 'chaseSpeedMul'), biteLock: TN('barley', 'companion', 'biteLock'), biteKnock: TN('barley', 'companion', 'biteKnock') }; }
  /** Take `share` of a hit Barley would take. Returns what is left for Barley. */
  guard(world, dmg) {
    if (this.dead || this.leaving > 0 || this.state === 'ko' || !(dmg > 0)) return dmg;
    const take = Math.min(this.hp, dmg * (this.def.share || 0.25));
    if (!(take > 0)) return dmg;
    this.hp -= take; this.guarded += take; this.lastHit = world.time; this.hurtT = 0.2;
    if (world.fx && take >= 1) world.fx.number(this.x, this.y - this.height - 10, Math.round(take), { color: '#ffb46a', small: true });
    if (this.hp <= 0.5) this.knockOut(world);
    return dmg - take;
  }
  knockOut(world) {
    this.hp = 0; this.state = 'ko'; this.koT = this.def.respawn || 10; this.target = null; this.vx = this.vy = 0; this.moving = false;
    floatLabel(world, this, 'KURI DOWN', '#ffb46a');
    world.particles.burst('dust', this.x, this.y, 8, { r: 20 });
    sfx(world, 'hit', this.x, { pitch: 1.8, vol: 0.4 });
  }
  revive(world) {
    this.state = 'idle'; this.hp = this.maxHp; this.koT = 0;
    floatLabel(world, this, 'WOOF!', '#ffd27a');
    world.particles.burst('confetti', this.x, this.y - 30, 10, { colors: ['#ffd27a', '#ff9a4a', '#ffffff'], r: 22 });
    world.fx.ring(this.x, this.y, 6, 50, '#ffd27a', 0.3, 4);
  }
  update(dt, world) {
    const o = this.owner, d = this.def, K = this.kt();
    this.t += dt; this.hurtT = Math.max(0, this.hurtT - dt);
    if (this.leaving > 0 || !o || o.out || (o.dead && !o.downed && !o.keep)) {
      this.leaving += dt;
      if (o && o._kuri === this) { o._kuri = null; o._guard = null; }
      if (this.leaving > 0.6) this.dead = true;
      return;
    }
    this.maxHp = Math.max(K.minHp, Math.round((o.maxHp || 100) * (d.hpMul || 0.5)));
    if (this.state === 'ko') { this.koT -= dt; if (this.koT <= 0) this.revive(world); return; }
    if (world.time - this.lastHit > K.calmTime && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * (d.regen || 0.04) * dt);
    this.cd -= dt;
    if (this.state === 'bite') { this.stateT -= dt; this.vx *= 0.8; this.vy *= 0.8; if (this.stateT <= 0) this.state = 'idle'; return; }
    const od = Math.hypot(o.x - this.x, o.y - this.y);
    if (od > K.leash) { this.x = o.x - (o.facing || 1) * 70; this.y = o.y + 18; this.vx = this.vy = 0; return; }
    this.retarget -= dt;
    if (this.retarget <= 0 || !liveFoe(this.target) || Math.hypot(this.target.x - o.x, this.target.y - o.y) > (d.guardR || 260) + K.chaseExtra) {
      this.retarget = K.retarget; this.target = null;
      if (!world.over && !o.downed) {
        let best = null, bs = Infinity;
        for (const e of world.enemies) {
          if (!liveFoe(e)) continue;
          const dd = Math.hypot(e.x - o.x, e.y - o.y);
          if (dd > (d.guardR || 260)) continue;
          const s = dd * (e.target === o ? K.threatMul : 1);
          if (s < bs) { bs = s; best = e; }
        }
        this.target = best;
      }
    }
    const t = this.target;
    let gx, gy, fast = false;
    if (t) {
      const reach = (d.range || 60) + (t.r || 20), dx = t.x - this.x, dy = t.y - this.y, dist = Math.hypot(dx, dy) || 1;
      if (dist <= reach) { this.facing = dx >= 0 ? 1 : -1; if (this.cd <= 0) { this.bite(world, t); return; } gx = null; }
      else { gx = t.x - (dx / dist) * reach * 0.8; gy = t.y - (dy / dist) * reach * 0.4 + (d.laneY || 0); fast = true; }   // laneY: two summons side by side
    } else { gx = o.x - (o.facing || 1) * (70 + (d.laneX || 0)); gy = o.y + 18 + (d.laneY || 0); fast = od > 220; }
    if (gx == null) { this.vx *= 0.7; this.vy *= 0.7; this.moving = false; return; }
    const dx = gx - this.x, dy = gy - this.y, dist = Math.hypot(dx, dy);
    if (dist < 14) { this.vx *= 0.7; this.vy *= 0.7; this.moving = Math.hypot(this.vx, this.vy) > 25; this.x += this.vx * dt; this.y += this.vy * dt; return; }
    const sp = Math.min((d.speed || 330) * (fast ? K.chaseSpeedMul : 1), dist / Math.max(dt, 1e-3)), k = Math.min(1, dt * 9);
    this.vx += ((dx / dist) * sp - this.vx) * k; this.vy += ((dy / dist) * sp - this.vy) * k;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (world.clampToArena) world.clampToArena(this);
    if (Math.abs(this.vx) > 20) this.facing = this.vx > 0 ? 1 : -1;
    this.moving = true; this.walkT += dt * Math.max(0.8, sp / (d.speed || 330));
  }
  bite(world, t) {
    const o = this.owner, d = this.def, K = this.kt();
    this.state = 'bite'; this.stateT = K.biteLock; this.cd = d.rate || 1; this.bites++;
    this.x += this.facing * 8;
    dealDamage(world, t, d.dmg || 8, { source: o, kind: 'phys', knockback: K.biteKnock, kx: this.facing, ky: 0, proc: true, pet: true, color: '#ffd27a' });
    impactFx(world, t.x, hy(t), '#ffd27a', 0.6);
    sfx(world, 'hit', this.x, { pitch: 1.9 + Math.random() * 0.2, vol: 0.35 });
  }
  frame() {
    if (this.state === 'ko') return 4;
    if (this.state === 'bite') return 3;
    if (this.moving) return 1 + (Math.floor(this.walkT * 9) % 2);
    return 0;
  }
  render(ctx) {
    let alpha = this.leaving > 0 ? Math.max(0, 1 - this.leaving / 0.6) : 1;
    const h = this.height, fr = this.frame();
    drawShadow(ctx, this.x, this.y, h * 0.5, h * 0.16, 0.3 * alpha);
    const bob = this.moving ? Math.abs(Math.sin(this.walkT * Math.PI * 9)) * 3 : 0;
    const flash = this.hurtT > 0 ? { tint: '#ffffff', tintAlpha: 0.6 } : {};
    drawKuri(ctx, this.x, this.y - bob, h, fr, this.facing < 0, alpha, flash);
    if (this.state === 'ko') {
      // dizzy stars + respawn ring
      for (let i = 0; i < 3; i++) { const a = this.t * 4 + i * TAU / 3; glow(ctx, this.x + Math.cos(a) * 16, this.y - h * 0.5 + Math.sin(a) * 5, 6, '#ffe46a', 0.9 * alpha); }
    }
    // little HP bar (no end caps, like the summon bars) while hurt or knocked out
    if (this.hp < this.maxHp - 0.5 || this.state === 'ko') {
      const w = 46, bx = this.x - w / 2, by = this.y - h * 1.05 - 10, k = this.state === 'ko' ? 1 - this.koT / (this.def.respawn || 10) : this.hp / this.maxHp;
      ctx.save(); ctx.globalAlpha *= alpha;
      ctx.fillStyle = 'rgba(20,14,10,0.75)'; ctx.fillRect(bx - 1, by - 1, w + 2, 7);
      ctx.fillStyle = this.state === 'ko' ? '#8a8a8a' : '#ffb04a'; ctx.fillRect(bx, by, w * Math.max(0, Math.min(1, k)), 5);
      ctx.restore();
    }
  }
}
COMPANION_KINDS.shiba = (owner, def) => new KuriCompanion(owner, def);
/** Kuri of this Barley in the room, or null. */
export function kuriOf(world, p) {
  for (const e of world.effects || []) if (e.isCompanion && e.companionId === 'shiba' && e.owner === p && !e.dead && !(e.leaving > 0)) return e;
  return null;
}
/** Make sure Kuri is there (Training Arena / Bot Battle skip the companion system). */
function ensureKuri(world, p) {
  if (!p.hero.companion || kuriOf(world, p)) return;
  world.add(new KuriCompanion(p, p.hero.companion));
}

// ================================================================== fruit drawing
const FRUITS = ['apple', 'carrot', 'pear', 'grapes', 'apple', 'carrot', 'tomato', 'pear'];
function drawFruit(ctx, kind, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.lineWidth = 2; ctx.strokeStyle = '#3a2210';
  if (kind === 'carrot') {
    ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.quadraticCurveTo(0, -7, 12, 0); ctx.quadraticCurveTo(0, 7, -10, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5ac83a'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-17, -6); ctx.lineTo(-15, 0); ctx.lineTo(-17, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (kind === 'grapes') {
    ctx.fillStyle = '#9a5ad8';
    for (const [gx, gy] of [[-5, -4], [3, -4], [-1, 2], [-6, 4], [5, 3], [0, 8]]) { ctx.beginPath(); ctx.arc(gx, gy, 4.2, 0, TAU); ctx.fill(); ctx.stroke(); }
  } else {
    ctx.fillStyle = kind === 'pear' ? '#c8d84a' : kind === 'tomato' ? '#ff4a3a' : '#e8303a';
    ctx.beginPath();
    if (kind === 'pear') { ctx.ellipse(0, 3, 8, 8, 0, 0, TAU); ctx.moveTo(5, -4); ctx.ellipse(0, -5, 5, 6, 0, 0, TAU); }
    else ctx.ellipse(0, 0, 9, 8.5, 0, 0, TAU);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(-3, -3, 2.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5a3a1e'; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(1, -12); ctx.stroke();
    ctx.fillStyle = '#5ac83a'; ctx.beginPath(); ctx.ellipse(4, -11, 4, 2, -0.5, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

export const ABILITIES_BARLEY = {
  barley_basic: { cast(world, p, aim) {
    ensureKuri(world, p);
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const j = p._blSide = p._blSide ? 0 : 1;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, F.alt, '#ffffff',
      { flip: j === 1, dur: 0.18, width: 0.3, edge: F.dark, sparks: false });
    if (hs.length) { world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(4, hs.length)); for (const t of hs) impactFx(world, t.x, hy(t), F.alt, 0.9); }
    sfx(world, 'hit_heavy', p.x, { pitch: 1.3 + Math.random() * 0.15, vol: hs.length ? 0.4 : 0.2 }); sfx(world, 'slash', p.x, { pitch: 0.8, vol: 0.4 });
  } },
  barley_skill: { cast(world, p, aim) {
    ensureKuri(world, p);
    const b = S(p).skill, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a), sp = b.dist / b.dur;
    p.casting = b.dur + TN('barley', 'skill', 'castExtra'); p.invuln = Math.max(p.invuln, b.dur + TN('barley', 'skill', 'invulnExtra')); p.bashing = b.dur;
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    p.aimAngle = a; p.poseF = 2; p.poseT = b.dur;
    world.particles.burst('dust', p.x, p.y, 6, { r: 14 });
    sfx(world, 'dash', p.x, { pitch: 0.9 });
    shout(p, 'smash', 0.45, 1.3);
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e, w, dt) {
      if (gone(p)) { e.t = e.life; return; }
      p.x += ca * sp * dt; p.y += sa * sp * dt; w.clampToArena(p);
      if (Math.random() < 0.6) w.particles.emit('dust', p.x - ca * 16, p.y, { n: 1 });
    }, end(e, w) {
      p.bashing = 0;
      if (gone(p)) return;
      p.poseF = 3; p.poseT = 0.28;
      const x = p.x + ca * TN('barley', 'skill', 'slamFwd'), y = p.y + sa * TN('barley', 'skill', 'slamFwdY');
      const hs = hitCircle(w, p, x, y, b.r, b.dmg, { knockback: b.knockback, kind: 'phys', isSkill: true, heavy: true, color: F.main, from: { x: p.x, y: p.y } });
      for (const t of hs) {
        applyStatus(t, { stun: b.stun });
        if (t.status && t.status.stun > 0) { if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(w); floatLabel(w, t, 'STUN', '#ffe46a'); }
        impactFx(w, t.x, hy(t), F.alt, 1.2);
      }
      w.fx.ring(x, y, 10, b.r, '#e8d2a8', 0.3, 8);
      w.fx.ring(x, y, 6, b.r * 0.7, F.alt, 0.24, 4);
      w.fx.decal(x, y, b.r * 0.45, 'rgba(60,40,20,0.3)', 1.5);
      w.particles.burst('dust', x, y, 12, { r: b.r * 0.5 });
      w.particles.burst('debris', x, y, 6, { r: 30 });
      w.shake(6 + Math.min(4, hs.length), 0.2); w.camera.kick(ca, sa, 6);
      if (hs.length) w.hitstop(0.04);
      sfx(w, 'hit_heavy', x, { pitch: 0.7, vol: 0.7 });
    } });
  } },
  barley_ult: { cast(world, p, aim) {
    ensureKuri(world, p);
    const b = S(p).ult, F = p.hero.fx;
    let cx = aim.x != null ? aim.x : p.x + Math.cos(aim.angle) * TN('barley', 'ult', 'castDist'), cy = aim.y != null ? aim.y : p.y + Math.sin(aim.angle) * TN('barley', 'ult', 'castDist');
    const dx = cx - p.x, dy = cy - p.y, dl = Math.hypot(dx, dy);
    if (dl > b.reach) { cx = p.x + dx / dl * b.reach; cy = p.y + dy / dl * b.reach; }
    p.casting = Math.max(p.casting || 0, TN('barley', 'ult', 'castLock')); p.poseF = 3; p.poseT = 0.45;
    shout(p, 'feast', 1, 1.8, true);
    sfx(world, 'holy', p.x, { pitch: 1.4, vol: 0.45 });
    // fruit landing spots: evenly around the circle + the centre (seeded jitter)
    const fr = [];
    for (let i = 0; i < b.fruits; i++) {
      const q = (i / b.fruits) * TAU + rng.next() * TN('barley', 'ult', 'fruitJitter'), rr = i === 0 ? 0 : b.r * (TN('barley', 'ult', 'fruitInner') + rng.next() * TN('barley', 'ult', 'fruitSpread'));
      fr.push({ kind: FRUITS[i % FRUITS.length], x: cx + Math.cos(q) * rr, y: cy + Math.sin(q) * rr * SQ, sx: p.x, sy: chestY(p), rot: rng.next() * TAU, delay: i * TN('barley', 'ult', 'fruitStagger'), eaten: false, eatT: 0, ph: rng.next() * TAU });
    }
    const T0 = b.flight + (b.fruits - 1) * TN('barley', 'ult', 'fruitStagger'), life = T0 + b.dur + 0.4;
    return spawnEffect(world, { x: cx, y: cy, life, data: { tick: T0, heals: 0, picks: 0, fr }, update(e, w, dt) {
      const d = e.data;
      if (e.t < T0 || e.t > T0 + b.dur) return;
      if (!d.landed) { d.landed = true; w.particles.burst('confetti', cx, cy - 20, 18, { colors: ['#ffd27a', '#ff6a5a', '#9be84a', '#c890ff', '#ffffff'], r: b.r * 0.5 }); w.fx.ring(cx, cy, 10, b.r, F.glow, 0.4, 6); sfx(w, 'holy', cx, { pitch: 1.8, vol: 0.4 }); }
      const friends = alliesOf(w);
      // heal-over-time zone
      if (e.t >= d.tick) {
        d.tick += b.tick;
        for (const a of friends) {
          const ex = (a.x - cx) / b.r, ey = (a.y - cy) / (b.r * SQ);
          if (ex * ex + ey * ey > 1 || gone(a)) continue;
          d.heals += heal(w, a, a.maxHp * b.hpsPct * b.tick, p);
        }
      }
      // pickups
      for (const f of d.fr) {
        if (f.eaten) { f.eatT += dt; continue; }
        for (const a of friends) {
          if (gone(a) || a.hp >= a.maxHp) continue;
          if (Math.hypot(a.x - f.x, (a.y - f.y) * 1.6) > (b.pickR || 46)) continue;
          f.eaten = true; d.picks++;
          d.heals += heal(w, a, a.maxHp * b.pickHeal, p);
          w.particles.burst('confetti', f.x, f.y - 14, 8, { colors: ['#ffffff', F.glow, '#9be84a'], r: 14 });
          sfx(w, 'pickup', f.x, { pitch: 1.3, vol: 0.4 });
          break;
        }
      }
      if (Math.random() < dt * 10) {
        const q = rng.next() * TAU, rr = Math.sqrt(rng.next()) * b.r * 0.9;
        w.particles.emit('mote', cx + Math.cos(q) * rr, cy + Math.sin(q) * rr * SQ - 10, { n: 1, colors: ['#fff6c0', '#ffd27a', '#c8ffb0', '#ffc8f0'] });
      }
    }, ground(e, ctx) {
      const t = e.t;
      if (t < T0) return;
      const k = t - T0 < 0.3 ? (t - T0) / 0.3 : t > T0 + b.dur ? Math.max(0, 1 - (t - T0 - b.dur) / 0.4) : 1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(cx, cy); ctx.scale(1, SQ);
      const g = ctx.createRadialGradient(0, 0, b.r * 0.1, 0, 0, b.r);
      const gp = 0.85 + 0.15 * Math.sin(t * 2.4);
      g.addColorStop(0, rgba('#ffe7a0', 0.3 * k * gp)); g.addColorStop(0.45, rgba('#ffc860', 0.26 * k * gp)); g.addColorStop(0.8, rgba(F.glow, 0.2 * k)); g.addColorStop(1, rgba(F.glow, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#ffe8a0', 0.7 * k); ctx.lineWidth = 4; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -t * 20;
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.98, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }, render(e, ctx) {
      const t = e.t;
      for (const f of e.data.fr) {
        const u = Math.min(1, Math.max(0, (t - f.delay) / b.flight));
        if (t < f.delay) continue;
        let x, y, s = 1, alpha = 1;
        if (u < 1) { const z = 4 * 120 * u * (1 - u); x = f.sx + (f.x - f.sx) * u; y = f.sy + (f.y - f.sy) * u - z; }
        else { x = f.x; y = f.y - 6 + Math.sin(t * 3 + f.ph) * 2; }
        if (f.eaten) { s = 1 + f.eatT * 3; alpha = Math.max(0, 1 - f.eatT * 4); if (alpha <= 0) continue; }
        const end = t > T0 + b.dur ? Math.max(0, 1 - (t - T0 - b.dur) / 0.4) : 1;
        alpha *= end; if (alpha <= 0) continue;
        const hue = ['#ffd27a', '#ffb0c8', '#b0ffc8', '#c8d8ff'][Math.floor(f.ph * 2) % 4];
        if (u < 1) glow(ctx, x, y, 34, '#ffe08a', 0.5 * alpha);   // warm trail glow in flight
        else {   // big soft golden halo + rainbow tint, gentle pulse, warm core, a few rising sparkles
          const pulse = 0.5 + 0.5 * Math.sin(t * 3.2 + f.ph), land = Math.min(1, (t - f.delay - b.flight) / 0.25);
          const A = alpha * land;
          glow(ctx, x, y + 4, 80 + pulse * 12, '#ffa830', (0.16 + 0.07 * pulse) * A);
          glow(ctx, x, y, 46 + pulse * 6, hue, (0.36 + 0.12 * pulse) * A);
          glow(ctx, x, y - 2, 20, '#ffe8b0', (0.3 + 0.15 * pulse) * A, 0.3);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 3; i++) {   // rising sparkles (deterministic: phase from time + fruit)
            const q = (t * 0.7 + f.ph * 0.37 + i / 3) % 1, sx = x + Math.sin(f.ph * 5 + i * 2.1 + q * 4) * 16, sy = y - 10 - q * 62;
            const sa = Math.sin(q * Math.PI) * A, sr = 3.5 + 2 * Math.sin(q * Math.PI);
            glow(ctx, sx, sy, 12, i === 1 ? hue : '#ffe8a0', 0.8 * sa);
            ctx.fillStyle = rgba('#ffffff', 0.95 * sa); ctx.beginPath();
            ctx.moveTo(sx, sy - sr * 1.8); ctx.lineTo(sx + sr * 0.45, sy); ctx.lineTo(sx, sy + sr * 1.8); ctx.lineTo(sx - sr * 0.45, sy); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(sx - sr * 1.8, sy); ctx.lineTo(sx, sy + sr * 0.45); ctx.lineTo(sx + sr * 1.8, sy); ctx.lineTo(sx, sy - sr * 0.45); ctx.closePath(); ctx.fill();
          }
          if (Math.sin(t * 4 + f.ph * 3) > 0.9) glow(ctx, x + 7, y - 9, 13, '#ffffff', 0.95 * A, 0.6);
          ctx.restore();
        }
        ctx.save(); ctx.globalAlpha *= alpha; drawFruit(ctx, f.kind, x, y, s * 1.9, u < 1 ? f.rot + t * 8 : f.rot * 0.2); ctx.restore();
      }
    }, lights(e, L) {
      if (e.t >= T0 && e.t <= T0 + b.dur) {
        L.add(cx, cy - 20, b.r * 1.5, { color: F.glow, intensity: 0.55, glow: 0.3 });
        for (const f of e.data.fr) if (!f.eaten && e.t >= f.delay + b.flight) L.add(f.x, f.y - 8, 90, { color: '#ffc860', intensity: 0.25, glow: 0.15 });
      }
    } });
  } },
};
