// V10 Nils (Merchant, "Snowfield Peddler"; art = assets/src/merchants_v1 design 05, installed by install_05.py) and his
// polar-bear cub TOFU. Same contract as abilities_barley.js ({ cast(world, player, aim) } on the strike frame), merged into
// ABILITIES in abilities.js. Numbers live in HEROES.nils.stats / .companion (data/heroes.js); damage + heals go through
// combat.js. Foes come from hitArc / targetsFor, allies from alliesOf (world.players + allies), so Bot Battle's runAs and
// the deterministic PvP arena (pvp.js: seeded Math.random) work for both sides.
//   nils_basic  Abacus Club      a heavy abacus-club swing in front (hitArc arc / range, knockback), alternating sides.
//   nils_skill  Home-Run Swing   a big horizontal baseball swing in front (hitArc arc / range): dmg + a FAR knockback
//                                (knockback, foes slide with a dust trail); the MAIN target (the hit foe nearest the aim
//                                line) is ALWAYS stunned `stun` s, every other foe hit rolls stunChance (applyStatus:
//                                ccResist shortens it). "HOME RUN!" star sparkle + crack sound on the main target.
//   nils_ult    Cosy Campfire    a small campfire on the ground in front of him for `dur` s (also a light source):
//                                allies inside r heal hpsPct x max HP per second (ticks every `tick` s) and get +defBuff
//                                DEF and M.DEF (combat.js campfireDef) while inside and for `linger` s after leaving.
//   Trait Little Tofu (companion {type: 'polarcub'}): TofuCompanion = Barley's KuriCompanion rules (follows, bites foes
//   near Nils, takes `share` of his damage into its own HP, knocked out -> back after `respawn` s) + GUARD: when Nils
//   drops below guardBelow of max HP or takes a big hit (>= bigHit of max HP) the cub stands up in front of him for
//   `guardDur` s (guard pose) and takes guardShare of his damage instead (cooldown guardCd s).
//   Art pets/tofu_0..5 = idle, run A, run B, swipe, guard, knocked out.
import { spawnEffect } from './entity.js';
import { hitArc, heal, applyStatus } from './combat.js';
import { rng } from '../core/math.js';
import { assets } from '../core/assets.js';
import { glow, rgba, drawSprite, drawShadow } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel } from './abilities_fx.js';
import { TN } from './kit_tune.js';
import { alliesOf } from './abilities_v51.js';
import { COMPANION_KINDS } from './companion.js';
import { KuriCompanion } from './abilities_barley.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const hy = (t) => t.y - (t.height || 80) * 0.5;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}

// ================================================================== Tofu the polar-bear cub
const TOFU_FRAME = { idle: 0, runA: 1, runB: 2, swipe: 3, guard: 4, ko: 5 };
/** Draw Tofu (sprite frame, or a small white placeholder cub). Faces right; flip mirrors. */
export function drawTofu(ctx, x, y, h, frame = 0, flip = false, alpha = 1, opts = {}) {
  const id = `pets/tofu_${frame}`;
  if (assets.has(id)) { drawSprite(ctx, id, x, y, Object.assign({ h, flip, alpha }, opts)); return; }
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#3a2a20'; ctx.fillStyle = '#f4f6fa';
  ctx.beginPath(); ctx.ellipse(-2, -h * 0.36, h * 0.4, h * 0.24, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(h * 0.3, -h * 0.6, h * 0.24, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export class TofuCompanion extends KuriCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.companionId = 'polarcub';
    this.guardT = 0; this.guardCd = 0; this.guards = 0;
  }
  kt() { return { startCd: TN('nils', 'companion', 'startCd'), minHp: TN('nils', 'companion', 'minHp'), calmTime: TN('nils', 'companion', 'calmTime'), leash: TN('nils', 'companion', 'leash'), retarget: TN('nils', 'companion', 'retarget'), chaseExtra: TN('nils', 'companion', 'chaseExtra'), threatMul: TN('nils', 'companion', 'threatMul'), chaseSpeedMul: TN('nils', 'companion', 'chaseSpeedMul'), biteLock: TN('nils', 'companion', 'biteLock'), biteKnock: TN('nils', 'companion', 'biteKnock') }; }
  guard(world, dmg) {
    const o = this.owner, d = this.def;
    if (this.dead || this.leaving > 0 || this.state === 'ko' || !(dmg > 0)) return dmg;
    // danger: low HP or a big hit -> stand up and guard
    if (this.guardT <= 0 && this.guardCd <= 0 && o && (o.hp - dmg < o.maxHp * (d.guardBelow || 0.4) || dmg >= o.maxHp * (d.bigHit || 0.15))) this.startGuard(world);
    const share = this.guardT > 0 ? d.guardShare || 0.5 : d.share || 0.2;
    const take = Math.min(this.hp, dmg * share);
    if (!(take > 0)) return dmg;
    this.hp -= take; this.guarded += take; this.lastHit = world.time; this.hurtT = 0.2;
    if (world.fx && take >= 1) world.fx.number(this.x, this.y - this.height - 10, Math.round(take), { color: '#9fd8ff', small: true });
    if (this.hp <= 0.5) { this.guardT = 0; this.knockOut(world); }
    return dmg - take;
  }
  startGuard(world) {
    const d = this.def;
    this.guardT = d.guardDur || 3; this.guardCd = d.guardCd || 10; this.guards++;
    this.state = 'idle'; this.target = null;
    floatLabel(world, this, 'GUARD!', '#9fd8ff');
    world.fx.ring(this.x, this.y, 6, 60, '#cfeaff', 0.3, 4);
    sfx(world, 'shield', this.x, { pitch: 1.6, vol: 0.4 });
  }
  knockOut(world) {
    this.hp = 0; this.state = 'ko'; this.koT = this.def.respawn || 10; this.target = null; this.vx = this.vy = 0; this.moving = false; this.guardT = 0;
    floatLabel(world, this, 'TOFU DOWN', '#9fd8ff');
    world.particles.burst('dust', this.x, this.y, 8, { r: 20 });
    sfx(world, 'hit', this.x, { pitch: 1.8, vol: 0.4 });
  }
  revive(world) {
    this.state = 'idle'; this.hp = this.maxHp; this.koT = 0;
    floatLabel(world, this, 'GRR!', '#cfeaff');
    world.particles.burst('confetti', this.x, this.y - 30, 10, { colors: ['#ffffff', '#cfeaff', '#ff5a4a'], r: 22 });
    world.fx.ring(this.x, this.y, 6, 50, '#cfeaff', 0.3, 4);
  }
  update(dt, world) {
    if (this.guardCd > 0) this.guardCd -= dt;
    if (this.guardT > 0 && this.state !== 'ko' && !(this.leaving > 0)) {
      this.guardT -= dt; this.t += dt; this.hurtT = Math.max(0, this.hurtT - dt);
      const o = this.owner;
      if (!o || o.out) { super.update(dt, world); return; }
      // stand in front of Nils, toward the nearest foe
      const near = world.nearestEnemy ? world.nearestEnemy(o.x, o.y, TN('nils', 'companion', 'guardScan')) : null;
      const sx = near ? Math.sign(near.x - o.x) || o.facing || 1 : o.facing || 1;
      const gx = o.x + sx * TN('nils', 'companion', 'guardOffset'), gy = o.y + 6, dx = gx - this.x, dy = gy - this.y, dist = Math.hypot(dx, dy);
      if (dist > 4) { const sp = Math.min(TN('nils', 'companion', 'guardMoveSpeed'), dist / Math.max(dt, 1e-3)); this.x += (dx / dist) * sp * dt; this.y += (dy / dist) * sp * dt; }
      this.facing = sx; this.moving = false; this.vx = this.vy = 0;
      return;
    }
    super.update(dt, world);
  }
  bite(world, t) {
    super.bite(world, t);
    sfx(world, 'slash', this.x, { pitch: 1.9, vol: 0.3 });
  }
  frame() {
    if (this.state === 'ko') return TOFU_FRAME.ko;
    if (this.guardT > 0) return TOFU_FRAME.guard;
    if (this.state === 'bite') return TOFU_FRAME.swipe;
    if (this.moving) return Math.floor(this.walkT * 9) % 2 ? TOFU_FRAME.runB : TOFU_FRAME.runA;
    return TOFU_FRAME.idle;
  }
  render(ctx) {
    const alpha = this.leaving > 0 ? Math.max(0, 1 - this.leaving / 0.6) : 1;
    const h = this.height, fr = this.frame();
    drawShadow(ctx, this.x, this.y, h * 0.5, h * 0.16, 0.3 * alpha);
    if (this.guardT > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, this.x, this.y - h * 0.6, h * 0.8, '#cfeaff', 0.35 * alpha); ctx.restore(); }
    const bob = this.moving ? Math.abs(Math.sin(this.walkT * Math.PI * 9)) * 3 : 0;
    drawTofu(ctx, this.x, this.y - bob, h, fr, this.facing < 0, alpha, this.hurtT > 0 ? { tint: '#ffffff', tintAlpha: 0.6 } : {});
    if (this.state === 'ko') for (let i = 0; i < 3; i++) { const a = this.t * 4 + i * TAU / 3; glow(ctx, this.x + Math.cos(a) * 16, this.y - h * 0.5 + Math.sin(a) * 5, 6, '#ffe46a', 0.9 * alpha); }
    if (this.hp < this.maxHp - 0.5 || this.state === 'ko') {
      const w = 46, bx = this.x - w / 2, by = this.y - h * 1.1 - 10, k = this.state === 'ko' ? 1 - this.koT / (this.def.respawn || 10) : this.hp / this.maxHp;
      ctx.save(); ctx.globalAlpha *= alpha;
      ctx.fillStyle = 'rgba(20,14,10,0.75)'; ctx.fillRect(bx - 1, by - 1, w + 2, 7);
      ctx.fillStyle = this.state === 'ko' ? '#8a8a8a' : '#9fd8ff'; ctx.fillRect(bx, by, w * Math.max(0, Math.min(1, k)), 5);
      ctx.restore();
    }
  }
}
COMPANION_KINDS.polarcub = (owner, def) => new TofuCompanion(owner, def);
/** Tofu of this Nils in the room, or null. */
export function tofuOf(world, p) {
  for (const e of world.effects || []) if (e.isCompanion && e.companionId === 'polarcub' && e.owner === p && !e.dead && !(e.leaving > 0)) return e;
  return null;
}
function ensureTofu(world, p) {
  if (!p.hero.companion || tofuOf(world, p)) return;
  world.add(new TofuCompanion(p, p.hero.companion));
}

// ================================================================== campfire drawing
function drawCampfire(ctx, x, y, t, k) {
  // stone ring + crossed logs + flickering flames (modest size)
  ctx.save(); ctx.globalAlpha *= k;
  ctx.fillStyle = '#6a6a72'; ctx.strokeStyle = '#2a2224'; ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 24, y + Math.sin(a) * 10, 7, 5, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.strokeStyle = '#5a3418'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 16, y + 4); ctx.lineTo(x + 14, y - 6); ctx.moveTo(x + 16, y + 4); ctx.lineTo(x - 14, y - 6); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const f = Math.sin(t * (9 + i * 3) + i) * 0.15 + 1, hh = (34 - i * 8) * f, ww = 14 - i * 3;
    const g = ctx.createLinearGradient(x, y - hh, x, y);
    g.addColorStop(0, rgba('#fff2a8', 0)); g.addColorStop(0.4, rgba(i ? '#ffd040' : '#ff8a2a', 0.85)); g.addColorStop(1, rgba('#ff5a1a', 0.9));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - ww, y - 2); ctx.quadraticCurveTo(x - ww * 0.6, y - hh * 0.6, x + Math.sin(t * 7 + i) * 4, y - hh); ctx.quadraticCurveTo(x + ww * 0.6, y - hh * 0.6, x + ww, y - 2); ctx.closePath(); ctx.fill();
  }
  glow(ctx, x, y - 14, 46, '#ffb050', 0.55 + 0.1 * Math.sin(t * 11));
  ctx.restore();
}

export const ABILITIES_NILS = {
  nils_basic: { cast(world, p, aim) {
    ensureTofu(world, p);
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const j = p._nsSide = p._nsSide ? 0 : 1;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, F.alt, '#ffffff', { flip: j === 1, dur: 0.18, width: 0.3, edge: F.dark, sparks: false });
    if (hs.length) { world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(4, hs.length)); for (const t of hs) impactFx(world, t.x, hy(t), F.alt, 0.9); }
    sfx(world, 'hit_heavy', p.x, { pitch: 1.4 + Math.random() * 0.15, vol: hs.length ? 0.35 : 0.18 }); sfx(world, 'slash', p.x, { pitch: 0.85, vol: 0.4 });
  } },
  nils_skill: { cast(world, p, aim) {
    ensureTofu(world, p);
    const b = S(p).skill, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
    const arc = b.arc * DEG, range = b.range;
    p.casting = Math.max(p.casting || 0, TN('nils', 'skill', 'castLock')); p.poseF = 3; p.poseT = 0.35;
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    shout(p, 'homerun', 0.45, 1.3);
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kx: ca, ky: sa, kind: 'phys', isSkill: true, heavy: true, color: F.main });
    // main target = the hit foe closest to the aim line
    let main = null, best = Infinity;
    for (const t of hs) { const d = Math.abs(Math.sin(Math.atan2(t.y - p.y, t.x - p.x) - a)) * Math.hypot(t.x - p.x, t.y - p.y); if (d < best) { best = d; main = t; } }
    let stuns = 0;
    for (const t of hs) {
      if (t === main || rng.chance(b.stunChance)) {
        applyStatus(t, { stun: b.stun });
        if (t.status && t.status.stun > 0) { stuns++; if (typeof t.interrupt === 'function' && t.kind !== 'player') t.interrupt(world); floatLabel(world, t, 'STUN', '#ffe46a'); }
      }
      impactFx(world, t.x, hy(t), F.main, 1.3);
      // fly / slide with a dust trail
      spawnEffect(world, { x: t.x, y: t.y, life: 0.55, update(e, w) { if (!t.dead && Math.random() < 0.7) w.particles.emit('dust', t.x, t.y, { n: 1 }); } });
    }
    if (main) {
      const sx = main.x, sy = hy(main) - 30;
      spawnEffect(world, { x: sx, y: sy + 300, life: 0.7, topLayer: true, render(e, ctx) {
        const k = e.t / 0.7, s = 1 + 0.4 * Math.sin(Math.min(1, k * 3) * Math.PI), a2 = 1 - Math.max(0, k - 0.5) * 2;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, main.x, hy(main) - 40 - k * 30, 26 * s, '#fff6c0', 0.9 * a2);
        for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU + k * 3; glow(ctx, main.x + Math.cos(q) * 22 * s, hy(main) - 40 - k * 30 + Math.sin(q) * 22 * s, 7, '#ffd040', 0.9 * a2); }
        ctx.restore();
      } });
      floatLabel(world, main, 'HOME RUN!', '#ffd040');
    }
    // the swing: a big horizontal arc of white light
    slashFx(world, p.x + ca * 10, chestY(p) + sa * 6, a, range, arc, '#ffffff', F.main, { dur: 0.26, width: 0.42, edge: F.alt, sparks: true });
    world.particles.burst('dust', p.x + ca * 60, p.y, 10, { r: 40 });
    if (hs.length) { world.shake(6 + Math.min(4, hs.length), 0.2); world.hitstop(0.06); world.camera.kick(ca, sa, 7); }
    sfx(world, 'hit_heavy', p.x, { pitch: 1.9, vol: 0.7 }); sfx(world, 'crit', p.x, { pitch: 1.5, vol: 0.4 }); sfx(world, 'slash', p.x, { pitch: 0.6, vol: 0.6 });
    return { hits: hs, main, stuns };
  } },
  nils_ult: { cast(world, p, aim) {
    ensureTofu(world, p);
    const b = S(p).ult, F = p.hero.fx;
    const cx = p.x + (p.facing || 1) * TN('nils', 'ult', 'fireOffset'), cy = p.y + TN('nils', 'ult', 'fireOffsetY');
    p.casting = Math.max(p.casting || 0, TN('nils', 'ult', 'castLock')); p.poseF = 3; p.poseT = 0.4;
    shout(p, 'campfire', 1, 1.8, true);
    sfx(world, 'fire', cx, { pitch: 0.8, vol: 0.5 });
    const src = world.addLightSource ? world.addLightSource({ x: cx, y: cy, r: b.r * 1.4, life: b.dur + 0.4, visual: false, color: '#ffb050' }) : null;
    return spawnEffect(world, { x: cx, y: cy, life: b.dur + 0.5, data: { tick: TN('nils', 'ult', 'firstTick'), heals: 0, buffed: new Set(), src }, update(e, w, dt) {
      const d = e.data;
      if (e.t > b.dur) return;
      if (Math.random() < dt * 14) w.particles.emit('fire', cx + (Math.random() - 0.5) * 20, cy - 20 - Math.random() * 20, { n: 1, size: 0.6 });
      if (Math.random() < dt * 6) w.particles.emit('mote', cx + (Math.random() - 0.5) * 40, cy - 40 - Math.random() * 40, { n: 1, colors: ['#ffd27a', '#ffb050', '#fff2a8'] });
      const inside = (a) => !gone(a) && ((a.x - cx) / b.r) ** 2 + ((a.y - cy) / (b.r * SQ)) ** 2 <= 1;
      for (const a of alliesOf(w)) {
        if (!inside(a)) continue;
        a._cfUntil = w.time + b.linger; a._cfAmt = b.defBuff;
        if (!d.buffed.has(a)) { d.buffed.add(a); floatLabel(w, a, 'COSY', '#ffb050'); }
      }
      if (e.t >= d.tick) {
        d.tick += b.tick;
        for (const a of alliesOf(w)) if (inside(a)) d.heals += heal(w, a, a.maxHp * b.hpsPct * b.tick, p);
      }
      if (Math.random() < dt * 4) sfx(w, 'fire', cx, { pitch: 1.2 + Math.random() * 0.3, vol: 0.08 });
    }, ground(e, ctx) {
      const k = e.t < 0.3 ? e.t / 0.3 : e.t > b.dur ? Math.max(0, 1 - (e.t - b.dur) / 0.5) : 1;
      if (k <= 0) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(cx, cy); ctx.scale(1, SQ);
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r);
      g.addColorStop(0, rgba('#ffcf7a', 0.32 * k)); g.addColorStop(0.7, rgba('#ff9a3a', 0.14 * k)); g.addColorStop(1, rgba('#ff9a3a', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#ffd27a', 0.35 * k); ctx.lineWidth = 2.5; ctx.setLineDash([8, 10]); ctx.lineDashOffset = -e.t * 12;
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.98, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }, render(e, ctx) {
      const k = e.t < 0.25 ? e.t / 0.25 : e.t > b.dur ? Math.max(0, 1 - (e.t - b.dur) / 0.5) : 1;
      if (k > 0) drawCampfire(ctx, cx, cy, e.t, k);
    }, lights(e, L) {
      if (e.t > b.dur) return;
      L.add(cx, cy - 24, b.r * 1.7, { color: '#ffb050', intensity: 0.75 + 0.1 * Math.sin(e.t * 13), glow: 0.5 });
    } });
  } },
};
