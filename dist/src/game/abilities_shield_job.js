// MAIN JOB SWORD + SHIELD (class shieldman, code SH; MyTeam Warlords 2026-10-23, user: "SH10 เอาไปแทนอาชีพหลัก ดาบโล่ SH",
// SH = a new job, the Merchant moved to code MC). Art = male design #10 Snow Sentinel (assets/src/men4/install_men4_jobs.py).
// User kit (2026-10-23): skill = +20% physical and magic defense and a heal from his own DEF (once); ult = throw a glowing
// power shield straight ahead, damage grows with his DEF; a white dog companion that helps attack and guard.
//   trait snow_dog   Snow Dog: SNOWY, a white dog companion (COMPANION_KINDS.whitedog, Kuri / chihuahua rules): follows,
//                    bites foes near him, takes `share` of his damage (knocked out at 0 HP -> back after `respawn` s) and
//                    every barkCd s BARKS at the nearest foe within barkR: a `barkStun` s stun.
//   shield_basic     Sword Cut: a sword slash in front (hitArc arc / range).
//   shield_skill     Iron Guard: DEF and M.DEF x (1 + defUp) for `dur` s (p.def / p.mdef raised, restored at the end)
//                    and ONE heal of healBase + healPerDef x his DEF.
//   shield_ult       Shield Comet: a spinning glowing shield flies `range` px along the aim at `speed` px/s; every foe it
//                    passes (once) takes base + perDef x his DEF (flatPower) and is knocked back.
import { spawnEffect } from './entity.js';
import { hitArc, hitCircle, heal, applyStatus } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, slashFx } from './abilities_fx.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const TAU = Math.PI * 2, DEG = Math.PI / 180;
const chestY = (p) => p.y - p.height * (p.scaleK || 1) * 0.42;
const hy = (t) => t.y - (t.height || 60) * 0.5;
const liveFoe = (e) => e && !e.dead && !e._killed && !e.untargetable && e.hp > 0;

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** His DEF right now (the Iron Guard bonus included). */
export const defOf = (p) => Math.max(0, p.def || (p.cs && p.cs.def) || 0);
/** Shield Comet damage before crits: base + perDef x DEF. */
export function cometDamage(p) { const u = S(p).ult; return u.base + u.perDef * defOf(p); }

/** Draw the round snowflake shield (glowing rim) at (x, y), radius r, spin angle a. */
function drawShield(ctx, x, y, r, a, F, k = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(Math.cos(a) * 0.35 + 0.65, 1);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, r * 2.2, F.main, 0.8 * k); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#e8f2ff'; ctx.strokeStyle = '#8ab0d8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#4a88d0'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) { const b = i * Math.PI / 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(b) * r * 0.7, Math.sin(b) * r * 0.7); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, r * 0.6, F.core, 0.7 * k);
  ctx.restore();
}

// ---------------------------------------------------------------- Snowy, the white dog (trait snow_dog)
class SnowDogCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'snowy'; this.companionId = 'whitedog'; this.yipText = 'WOOF!'; this.yipCd = 3;
  }
  update(dt, world) {
    // PupCompanion's yip = Snowy's bark (barkCd / barkR / barkStun mapped onto the yip numbers)
    const d = this.def; d.yipCd = d.barkCd; d.yipR = d.barkR; d.yipStun = d.barkStun;
    super.update(dt, world);
  }
}
COMPANION_KINDS.whitedog = (owner, def) => new SnowDogCompanion(owner, def);
/** Snowy of this guardian in the room, or null. */
export function dogOf(world, p) {
  for (const e of world.effects || []) if (e.isCompanion && e.companionId === 'whitedog' && e.owner === p && !e.dead && !(e.leaving > 0)) return e;
  return null;
}

export const ABILITIES_SHIELD_JOB = {
  shield_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, a = aim.angle || 0;
    if (Math.abs(Math.cos(a)) > 0.15) p.facing = Math.cos(a) > 0 ? 1 : -1;
    const hs = hitArc(world, p, p.x, p.y, a, b.arc * DEG, b.range, b.dmg, { knockback: b.knockback, kind: 'phys', color: F.main });
    slashFx(world, p.x + Math.cos(a) * 10, chestY(p) + Math.sin(a) * 6, a, b.range * 0.85, b.arc * DEG * 0.6, F.alt, F.core, { dur: 0.1, width: 0.22, edge: F.dark, sparks: false });
    for (const t of hs) impactFx(world, t.x, hy(t), F.main, 0.6);
    sfx(world, 'slash', p.x, { pitch: 1.3 + Math.random() * 0.2, vol: hs.length ? 0.32 : 0.18 });
    return hs;
  } },

  shield_skill: { cast(world, p) {
    const b = S(p).skill, F = p.hero.fx;
    // DEF / M.DEF up (a recast refreshes the timer; the base is taken only when no Iron Guard is on)
    if (!(p._guardUntil > world.time)) p._guardBase = { def: p.def || 0, mdef: p.mdef || 0 };
    const base = p._guardBase;
    p.def = base.def * (1 + b.defUp); p.mdef = base.mdef * (1 + b.defUp);
    p._guardUntil = world.time + b.dur;
    // one heal from his DEF
    const amt = Math.round(b.healBase + b.healPerDef * base.def * (1 + b.defUp));
    heal(world, p, amt, p);
    floatLabel(world, p, 'IRON GUARD', F.main); shout(p, 'guard', 0.7);
    world.fx.ring(p.x, p.y, 10, 90, F.main, 0.3, 6);
    world.particles.burst('holy', p.x, chestY(p), 10, { r: 26, colors: ['#ffffff', F.main] });
    sfx(world, 'holy', p.x, { pitch: 1.1, vol: 0.5 });
    if (p._guardFx && !p._guardFx.dead) p._guardFx.t = p._guardFx.life;
    const run = { heal: amt, def: p.def, mdef: p.mdef };
    p._guardFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e, w) {
      if (gone(p) || !(p._guardUntil > w.time)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
    }, end(e, w) {
      if (p._guardUntil > w.time + 0.05) return;   // refreshed by a later cast
      // restore only what Iron Guard raised (a level-up / gear change in between already set new values)
      if (Math.abs((p.def || 0) - base.def * (1 + b.defUp)) < 0.01) p.def = base.def;
      if (Math.abs((p.mdef || 0) - base.mdef * (1 + b.defUp)) < 0.01) p.mdef = base.mdef;
      p._guardUntil = 0;
    }, top(e, ctx) {
      // a soft blue-white shield aura with slowly turning hex lines
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 3), cy = p.y - p.height * 0.45, R = p.height * 0.62;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(p.x, cy, R * 0.5, p.x, cy, R);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.85, rgba(F.main, 0.18 * k)); g.addColorStop(1, rgba(F.core, 0.32 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, cy, R * 0.8, R, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(F.alt, 0.4 * k); ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const aa = e.t * 0.8 + i * Math.PI / 3;
        ctx.beginPath(); ctx.moveTo(p.x + Math.cos(aa) * R * 0.8, cy + Math.sin(aa) * R); ctx.lineTo(p.x + Math.cos(aa + Math.PI / 3) * R * 0.8, cy + Math.sin(aa + Math.PI / 3) * R); ctx.stroke();
      }
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 40, 180, { color: F.main, intensity: 0.3, glow: 0.25 }); } });
    return run;
  } },

  shield_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, a = aim.angle || 0, ca = Math.cos(a), sa = Math.sin(a);
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.25); p.poseF = 3; p.poseT = 0.35;
    const dmg = cometDamage(p), hit = new Set(), run = { dmg: Math.round(dmg), hits: 0, flew: 0 };
    floatLabel(world, p, 'SHIELD COMET', F.core); shout(p, 'comet', 0.9, 1.5, true);
    sfx(world, 'dash', p.x, { pitch: 0.8, vol: 0.6 }); sfx(world, 'holy', p.x, { pitch: 0.9, vol: 0.5 });
    world.fx.flashScreen && world.fx.flashScreen(F.main, 0.08, 0.15);
    const x0 = p.x + ca * 30, y0 = chestY(p) + sa * 10, life = b.range / b.speed, trail = [];
    p._shUlt = run;
    spawnEffect(world, { x: x0, y: p.y, life, topLayer: true, data: { x: x0, y: y0, gy: p.y }, update(e, w, dt) {
      const st = dt || 1 / 60, D = e.data;
      D.x += ca * b.speed * st; D.y += sa * b.speed * st * 0.8; D.gy += sa * b.speed * st * 0.8; e.x = D.x; e.y = D.gy;
      run.flew = Math.hypot(D.x - x0, D.gy - p.y);
      trail.push({ x: D.x, y: D.y }); if (trail.length > 10) trail.shift();
      const hs = hitCircle(w, p, D.x, D.gy, b.hitR, dmg, { exclude: hit, kx: ca, ky: sa, knockback: b.knockback, kind: 'phys', isUlt: true, heavy: true, flatPower: true, color: F.main });
      for (const t of hs) { run.hits++; impactFx(w, t.x, hy(t), F.core, 1.3); w.particles.burst('spark', t.x, hy(t), 10, { colors: ['#ffffff', F.main, F.alt], speed: 1.3 }); }
      if (hs.length) w.shake(4, 0.12);
      if (Math.random() < 0.7) w.particles.emit('holy', D.x - ca * 14, D.y + (Math.random() - 0.5) * 20, { n: 1 });
    }, top(e, ctx) {
      const D = e.data, k = Math.min(1, (e.life - e.t) * 6);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) {
        const q = i / trail.length;
        ctx.strokeStyle = rgba(F.main, 0.4 * q * k); ctx.lineWidth = 26 * q;
        ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
      }
      ctx.restore();
      drawShield(ctx, D.x, D.y, b.size, e.t * 18, F, k);
    }, lights(e, L) { L.add(e.data.x, e.data.y, 200, { color: F.main, intensity: 0.5, glow: 0.4 }); } });
    return run;
  } },
};
