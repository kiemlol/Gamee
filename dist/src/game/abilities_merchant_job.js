// MAIN JOB #6 MERCHANT (class merchant; art = assets/JOB/merchant 2 flat-cap bargainer = base look, 15 tassel-hood traveller =
// look 'f', installed by assets/src/merchants_v1/install_merchant_job.py; the look is chosen per profile, game/looks.js).
//   merchant_basic  Hammer Swing   a hammer / hatchet swing in front (hitArc arc / range, knockback).
//   merchant_skill  Snack Break    eats a chicken drumstick (little drumstick prop + crumbs): heals snackHeal x max HP at once
//                                  and +speed move speed for `dur` s.
//   merchant_ult    Coin Crash     leaps (`air` s, untouchable) to the aimed spot within `range` and slams down: every foe
//                                  within r takes base + perStr x STR (his current STR, flatPower) and rolls dazeChance
//                                  for a `daze` s stun ("DAZED"); a burst of glowing gold coins scatters from the landing.
//   Trait Pocket Pup: the chihuahua companion - LUCKY (brown, base look) or COLA (black-and-white, look 'f'): follows,
//   nips foes near the owner (dmg), takes `share` of the owner's damage (knocked out at 0 HP -> back after `respawn` s,
//   Barley's Kuri rules) and every yipCd s YIPS at the nearest foe within yipR: a short `yipStun` s distraction.
import { spawnEffect } from './entity.js';
import { hitArc, hitCircle, heal, applyStatus } from './combat.js';
import { rng } from '../core/math.js';
import { assets } from '../core/assets.js';
import { SKINS } from '../data/skins.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { slashFx, impactFx, sfx, floatLabel } from './abilities_fx.js';
import { COMPANION_KINDS } from './companion.js';
import { KuriCompanion } from './abilities_barley.js';
import { TN } from './kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;
const hy = (t) => t.y - (t.height || 80) * 0.5;
const liveFoe = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && e.hp > 0;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** Coin Crash damage before crits: base + perStr x his current STR. */
export function crashDamage(p) { const u = S(p).ult; return u.base + u.perStr * ((p.cs && p.cs.str) || 0); }
/** The chihuahua of a look: 'lucky' (brown, base look) or 'cola' (black-and-white, look 'f'). */
export function pupFor(heroId) {
  const sk = assets.skinMap && assets.skinMap[heroId];   // a per-look costume (SKINS look: 'f') keeps its look's pup
  return sk === 'f' || (sk && (SKINS[heroId] || []).some((s) => s.id === sk && s.look === 'f')) ? 'cola' : 'lucky';
}
export const PUP_NAMES = { lucky: 'Lucky', cola: 'Cola' };

/** Draw a chihuahua (pets/<pup>_0..4 = idle, run A, run B, nip, knocked out; placeholder dot when missing). */
export function drawPup(ctx, pup, x, y, h, frame = 0, flip = false, alpha = 1, opts = {}) {
  const id = `pets/${pup}_${frame}`;
  if (assets.has(id)) { drawSprite(ctx, id, x, y, Object.assign({ h, flip, alpha }, opts)); return; }
  ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = pup === 'cola' ? '#202024' : '#c8884a';
  ctx.beginPath(); ctx.ellipse(x, y - h * 0.4, h * 0.35, h * 0.25, 0, 0, TAU); ctx.fill(); ctx.restore();
}

export class PupCompanion extends KuriCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = pupFor(owner.hero && owner.hero.id);
    this.companionId = 'chihuahua'; this.yipCd = TN('merchant', 'companion', 'yipFirst'); this.yips = 0;
  }
  update(dt, world) {
    super.update(dt, world);
    const o = this.owner, d = this.def;
    if (this.state === 'ko' || this.leaving > 0 || !o || gone(o) || world.over) return;
    this.yipCd -= dt;
    if (this.yipCd > 0) return;
    let best = null, bd = (d.yipR || 200) ** 2;
    for (const e of world.enemies) { if (!liveFoe(e)) continue; const dd = (e.x - this.x) ** 2 + (e.y - this.y) ** 2; if (dd < bd) { bd = dd; best = e; } }
    if (!best) { this.yipCd = TN('merchant', 'companion', 'yipRetry'); return; }
    this.yipCd = d.yipCd || 8; this.yips++;
    this.state = 'bite'; this.stateT = 0.3; this.facing = best.x >= this.x ? 1 : -1;
    applyStatus(best, { stun: d.yipStun || 0.6 });
    floatLabel(world, this, this.yipText || 'YIP!', '#ffe08a');   // each pet its own cry (yipText)
    world.fx.ring(this.x, this.y - this.height * 0.5, 4, 60, '#ffe08a', 0.25, 3);
    sfx(world, 'hit', this.x, { pitch: 2.6, vol: 0.3 });
  }
  render(ctx) {
    const alpha = this.leaving > 0 ? Math.max(0, 1 - this.leaving / 0.6) : 1, h = this.height, fr = this.frame();
    const bob = this.moving ? Math.abs(Math.sin(this.walkT * Math.PI * 9)) * 2 : 0;
    drawPup(ctx, this.pup, this.x, this.y - bob, h, fr, this.facing < 0, alpha, this.hurtT > 0 ? { tint: '#ffffff', tintAlpha: 0.6 } : {});
    if (this.state === 'ko') for (let i = 0; i < 3; i++) { const a = this.t * 4 + i * TAU / 3; glow(ctx, this.x + Math.cos(a) * 12, this.y - h * 0.5 + Math.sin(a) * 4, 5, '#ffe46a', 0.9 * alpha); }
    if (this.hp < this.maxHp - 0.5 || this.state === 'ko') {
      const w = 36, bx = this.x - w / 2, by = this.y - h * 1.05 - 8, k = this.state === 'ko' ? 1 - this.koT / (this.def.respawn || 10) : this.hp / this.maxHp;
      ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle = 'rgba(20,14,10,0.75)'; ctx.fillRect(bx - 1, by - 1, w + 2, 6);
      ctx.fillStyle = this.state === 'ko' ? '#8a8a8a' : '#ffb04a'; ctx.fillRect(bx, by, w * Math.max(0, Math.min(1, k)), 4); ctx.restore();
    }
  }
}
COMPANION_KINDS.chihuahua = (owner, def) => new PupCompanion(owner, def);
/** The chihuahua of this merchant in the room, or null. */
export function pupOf(world, p) {
  for (const e of world.effects || []) if (e.isCompanion && e.companionId === 'chihuahua' && e.owner === p && !e.dead && !(e.leaving > 0)) return e;
  return null;
}

// a drumstick prop drawn at the hand while eating
function drawDrumstick(ctx, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#3a2210';
  ctx.fillStyle = '#f4ead8'; ctx.beginPath(); ctx.rect(-14, -3, 12, 6); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(-16, -4, 4, 0, TAU); ctx.arc(-16, 4, 4, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c8742a'; ctx.beginPath(); ctx.ellipse(6, 0, 12, 9, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,230,180,0.7)'; ctx.beginPath(); ctx.ellipse(3, -3, 5, 3, -0.4, 0, TAU); ctx.fill();
  ctx.restore();
}

export const ABILITIES_MERCHANT_JOB = {
  merchant_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1, arc = b.arc * DEG * k, range = b.range * k, a = aim.angle;
    const j = p._mjSide = p._mjSide ? 0 : 1;
    const hs = hitArc(world, p, p.x, p.y, a, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    slashFx(world, p.x + Math.cos(a) * 8, chestY(p) + Math.sin(a) * 8, a, range * 0.9, arc, F.alt, '#ffffff', { flip: j === 1, dur: 0.18, width: 0.3, edge: F.dark, sparks: false });
    for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.8);
    if (hs.length) world.camera.kick(Math.cos(a), Math.sin(a), 2 + Math.min(3, hs.length));
    sfx(world, 'hit_heavy', p.x, { pitch: 1.2 + Math.random() * 0.15, vol: hs.length ? 0.35 : 0.18 });
  } },

  merchant_skill: { cast(world, p) {
    const b = S(p).skill;
    const got = heal(world, p, p.maxHp * b.snackHeal, p);
    const B = p.buffs && p.buffs.speed;
    if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.speed); B.t = Math.max(B.t, b.dur); }
    p._mjSnack = { healed: got, t: world.time }; p._mjSnacks = (p._mjSnacks || 0) + 1;
    p.poseF = 0; p.poseT = 0.6;
    floatLabel(world, p, 'YUM!', '#ffcf8a');
    sfx(world, 'pickup', p.x, { pitch: 0.8, vol: 0.5 });
    shout(p, 'snack', 0.7, 1.3);
    const life = 0.9;
    spawnEffect(world, { x: p.x, y: p.y, life, topLayer: true, data: { crumbs: 0 }, update(e, w) {
      if (gone(p)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (e.t > e.data.crumbs * 0.18 && e.data.crumbs < 5) { e.data.crumbs++; w.particles.burst('debris', p.x + p.facing * 18, p.y - p.height * 0.55, 3, { colors: ['#e8b070', '#c8742a', '#fff2c8'], r: 6 }); }
    }, top(e, ctx) {
      if (gone(p)) return;
      const k = 1 - Math.max(0, e.t - life + 0.2) / 0.2, chomp = Math.sin(e.t * 22) * 0.12;
      const hx = p.x + p.facing * p.height * 0.18, hyy = p.y - p.height * 0.62;
      ctx.save(); ctx.globalAlpha *= k;
      drawDrumstick(ctx, hx, hyy, 1 - e.t * 0.25, (p.facing < 0 ? Math.PI : 0) - 0.5 * p.facing + chomp);
      ctx.restore();
    } });
  } },

  merchant_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx;
    const ax = aim && aim.x != null ? aim.x : p.x + Math.cos(aim.angle || 0) * b.range, ay = aim && aim.y != null ? aim.y : p.y + Math.sin(aim.angle || 0) * b.range;
    const dx = ax - p.x, dy = ay - p.y, d = Math.min(b.range, Math.hypot(dx, dy)), ang = Math.atan2(dy, dx);
    const sx = p.x, sy = p.y;
    let tx = p.x + Math.cos(ang) * d, ty = p.y + Math.sin(ang) * d;
    if (world.arena && world.arena.bounds) { const B = world.arena.bounds; tx = Math.max(B.x + 40, Math.min(B.x + B.w - 40, tx)); ty = Math.max(B.y + 30, Math.min(B.y + B.h - 30, ty)); }
    p.casting = Math.max(p.casting || 0, b.air + TN('merchant', 'ult', 'castPad'));
    if (p.act) p.act.on = false;
    p.poseF = 2; p.poseT = b.air; p.hopT = b.air; p.hopDur = b.air; p.hopH = 140;
    p.invuln = Math.max(p.invuln || 0, b.air);
    if (Math.abs(dx) > 4) p.facing = dx > 0 ? 1 : -1;
    world.particles.burst('dust', p.x, p.y, 10, { r: 26 });
    sfx(world, 'dash', p.x, { pitch: 0.75, vol: 0.6 });
    shout(p, 'crash', 0.9, 1.4, true);
    const dmg = crashDamage(p);
    const coins = [];
    for (let i = 0; i < b.coins; i++) { const q = rng.next() * TAU, sp = 120 + rng.next() * 200; coins.push({ vx: Math.cos(q) * sp, vy: Math.sin(q) * sp * SQ, vz: 260 + rng.next() * 220, spin: rng.next() * 6 }); }
    spawnEffect(world, { x: tx, y: ty, life: b.air + 1.1, data: { landed: false, dazed: 0 }, update(e, w) {
      if (!e.data.landed) {
        if (gone(p)) { e.t = e.life; return; }
        const u = Math.min(1, e.t / b.air);
        p.x = sx + (tx - sx) * u; p.y = sy + (ty - sy) * u; p.vx = 0; p.vy = 0;
        if (u >= 1) {
          e.data.landed = true; e.data.t0 = e.t;
          p.poseF = 3; p.poseT = 0.3;
          const hs = hitCircle(w, p, tx, ty, b.r, dmg, { kind: 'phys', isUlt: true, flatPower: true, knockback: b.knockback, heavy: true, color: F.main, from: { x: tx, y: ty } });
          for (const t of hs) {
            if (rng.chance(b.dazeChance)) { applyStatus(t, { stun: b.daze }); e.data.dazed++; floatLabel(w, t, 'DAZED', '#ffe08a'); }
            impactFx(w, t.x, hy(t), '#ffd24a', 1.1);
          }
          p._mjCrash = { hit: hs.length, dazed: e.data.dazed, dmg };
          w.fx.ring(tx, ty, 20, b.r, '#ffd24a', 0.5, 12);
          w.fx.light(tx, ty - 30, b.r * 2.2, '#ffd24a', 0.55, 0.6);
          w.particles.burst('dust', tx, ty, 16, { r: b.r * 0.5 });
          w.particles.burst('spark', tx, ty - 20, 16, { colors: ['#fff2b0', '#ffd24a', '#ffffff'], speed: 1.4 });
          w.shake(8, 0.24); w.hitstop(0.05);
          sfx(w, 'hit_heavy', tx, { pitch: 0.75, vol: 0.8 }); sfx(w, 'pickup', tx, { pitch: 1.4, vol: 0.5 });
        }
      }
    }, ground(e, ctx) {
      if (e.data.landed) return;
      const u = Math.min(1, e.t / b.air);
      ctx.save(); ctx.translate(tx, ty); ctx.scale(1, SQ);
      ctx.strokeStyle = rgba('#ffd24a', 0.5 + 0.3 * u); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, b.r * (1.15 - 0.15 * u), 0, TAU); ctx.stroke();
      ctx.fillStyle = rgba('#ffd24a', 0.08 + 0.12 * u); ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.restore();
    }, top(e, ctx) {
      // the coin burst: glowing gold coins arc out of the landing and twinkle away
      if (!e.data.landed) return;
      const tt = e.t - e.data.t0, k = Math.max(0, 1 - tt / 1.0);
      if (k <= 0) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const c of coins) {
        const x = tx + c.vx * tt, z = Math.max(0, c.vz * tt - 520 * tt * tt), y = ty + c.vy * tt - z;
        glow(ctx, x, y, 16, '#ffd24a', 0.6 * k);
        ctx.fillStyle = rgba('#ffe68a', k); ctx.strokeStyle = rgba('#8a5a10', k); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(x, y, 6, 6 * Math.abs(Math.cos(tt * 9 + c.spin)) + 1, 0, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    } });
  } },
};
