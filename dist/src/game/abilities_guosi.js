// GUO SI (C087, class gunner, matchlock long gun; MyTeamWarlords 2026-10-27). Art = c087_guosi #1 (assets/src/c087_guosi/install_guosi_hero.py).
// User kit: "สกิล เมื่อบัฟ จะยิงเป็นกระสุนไฟ ศัตรูติดไฟ 100% เพิ่มความแรงในการโจมตี 15% / อัลติ ปล่อยป้อมปืนสั้น ที่ยิงได้ไกล เลือดเยอะยิงแรงแต่ยิงช้า
// 1 ป้อม วาดป้อมมาให้เลือก 3 แบบ". Long gun trait = +10% Crit (memory feedback-gunner-kit-rule).
//   guosi_basic  Fire Shot      gunner_basic (one musket ball); while Fire Rounds is on, the ball is a glowing FIRE bullet: every hit BURNS
//                               (+1 stack, 100%)
//   guosi_skill  Fire Rounds    buff for `dur` s: fire bullets (above) and +`atk` (15%) attack damage (_gsiAtk, combat.js)
//   guosi_ult    Iron Bastion   he plants ONE short cannon (props/guosi_cannon_1..3 = stats.ult.style a..c, 3 designs) at the aim (<= reach): a REAL
//                               unit in world.allies with `hp` x his max HP that foes can attack; for `dur` s it fires a heavy glowing cannonball
//                               at the foe nearest it (<= `range`, far) every `rate` s (slow): dmg, splash `splash` px (x splashMul)
//                               and a BURN stack. One cannon at a time: a recast replaces it.
// Looks (stats.skill.style, 3: the bullets / aura): a Ember Orange   b Crimson   c Azure
import { Entity, spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba, drawShadow, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { drawStyledBar, unitBarState, hpStyle } from './hud_hpbar.js';
import { sfx, floatLabel, impactFx, HeroProjectile, muzzleFx } from './abilities_fx.js';
import { ABILITIES_GUNNER_JOB } from './abilities_gunner_job.js';
import { elementShot, gunAura } from './abilities_lijue.js';

const TAU = Math.PI * 2;
const FIRE = {
  a: { c: '#ff8a2a', c2: '#ffe08a', d: '#5a1a00' },
  b: { c: '#ff3a3a', c2: '#ffb070', d: '#4a0008' },
  c: { c: '#3aa0ff', c2: '#b0e8ff', d: '#0a1a4a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
const DROP = 0.45;   // the cannon drops in from above

/** Guo Si's cannon: a real (targetable) unit in world.allies; damage goes through modifyIncoming into its own HP (like Tobin's turret). */
export class CannonUnit extends Entity {
  constructor(world, p, x, y, b) {
    super({ kind: 'ally', x, y, r: 34, team: p.team || 'player', mass: 1e6, height: 96 });
    this.owner = p; this.b = b; this.isTurret = true;
    this.maxHp = this.hp = Math.max(80, Math.round((p.maxHp || 100) * b.hp));
    this.t = 0; this.endAt = DROP + b.dur; this.dieT = 0; this.landed = false; this.cd = 0.6; this.flip = p.facing < 0;
    this.shots = 0; this.recoil = 0; this.flashT = 0; this.hitT = 0; this.lost = false; this.target = null;
    this.energy = 0; this.skillCd = 0;   // inert hero-like fields (code that walks world.allies reads them)
  }
  L() { return FIRE[S(this.owner).skill.style] || FIRE.a; }
  active() { return !this.dead && !this.dieT && this.t >= DROP; }
  chestY() { return this.y - 44; }
  get drawH() { return 96; }
  modifyIncoming(dmg, opts, world) {
    if (this.dieT || this.t < DROP || !(dmg > 0)) return 0;
    this.hp -= dmg; this.flash = 0.12; this.hitT = 0.2;
    if (world && world.fx) world.fx.number(this.x + (Math.random() - 0.5) * 20, this.y - 90, Math.round(dmg), { color: '#ff6a5a', small: true });
    if (this.hp <= 0) { this.hp = 0; this.lost = true; floatLabel(world, this, 'BROKEN', '#ffb04a'); world.particles.burst('debris', this.x, this.y - 30, 12, { r: 30 }); sfx(world, 'explosion', this.x, { pitch: 1.4, vol: 0.4 }); this.fold(world); }
    return 0;
  }
  fold(world) { if (this.dieT) return; this.dieT = this.t; world.particles.burst('smoke', this.x, this.y - 30, 6, { r: 22 }); }
  muzzle() { return { x: this.x + (this.flip ? -1 : 1) * 64, y: this.y - 62 }; }
  fire(world, t) {
    const p = this.owner, b = this.b, L = this.L(), m = this.muzzle(), a = Math.atan2(t.y - this.y, t.x - this.x);
    this.flip = t.x < this.x; this.shots++; this.recoil = 1; this.flashT = 0.12;
    const run = p._gsiRun;
    world.add(new HeroProjectile({ x: m.x, y: this.y, z: 40, angle: a, team: p.team || 'player', source: p, style: 'cannonball',
      speed: b.speed, dmg: b.dmg, color: L.c, core: L.c2, glow: 160, life: (b.range + 120) / b.speed, radius: 18, kind: 'phys', knockback: 60, size: 1.6,
      hitOpts: { isUlt: true },
      onHit(w, h, q) {
        if (run) run.hits++;
        addEffect(h, 'burn', p);
        for (const f of targetsFor(w, p.team || 'player')) {   // the splash
          if (f === h || !liveA(f) || Math.hypot(f.x - q.x, (f.y - q.y) * 2) > b.splash) continue;
          dealDamage(w, f, b.dmg * b.splashMul, { source: p, kind: 'phys', isUlt: true, proc: true, color: L.c2, aoe: true });
          if (run) run.splash++;
        }
        impactFx(w, q.x, q.y - q.z, L.c, 1.6); w.fx.ring(q.x, q.y, 10, b.splash, L.c2, 0.35, 10);
        w.particles.burst('spark', q.x, q.y - q.z, 24, { colors: [L.c2, L.c, '#ffffff'], speed: 3 }); w.particles.burst('smoke', q.x, q.y - 10, 6, { r: 26 });
        w.shake && w.shake(5, 0.15); sfx(w, 'explosion', q.x, { pitch: 1, vol: 0.5 });
      } }));
    muzzleFx(world, m.x, m.y, a, L.c, 1.6); world.particles.burst('smoke', m.x, m.y, 8, { r: 20 });
    world.shake && world.shake(3, 0.1); sfx(world, 'explosion', this.x, { pitch: 0.6, vol: 0.55 });
  }
  update(dt, world) {
    const p = this.owner, b = this.b;
    this.t += dt; this.recoil = Math.max(0, this.recoil - dt * 4); this.flashT = Math.max(0, this.flashT - dt); this.hitT = Math.max(0, this.hitT - dt);
    if (this.dieT) { if (this.t - this.dieT >= 0.4) { this.dead = true; if (p && p._gsiCannon === this) p._gsiCannon = null; } return; }
    if (this.t < DROP) return;
    if (!this.landed) { this.landed = true; world.particles.burst('dust', this.x, this.y, 14, { r: 34 }); world.fx.ring(this.x, this.y, 30, b.range, this.L().c, 0.6, 3); world.shake && world.shake(6, 0.2); sfx(world, 'hit_heavy', this.x, { pitch: 0.8, vol: 0.6 }); }
    if (!p || p.out || (p.dead && !p.downed) || this.t >= this.endAt || world.over) { this.fold(world); return; }
    const R2 = b.range * b.range;
    if (!(live(this.target) && (this.target.x - this.x) ** 2 + (this.target.y - this.y) ** 2 <= R2)) {
      let best = null, bd = R2;
      for (const e of targetsFor(world, p.team || 'player')) { if (!live(e)) continue; const d = (e.x - this.x) ** 2 + (e.y - this.y) ** 2; if (d < bd) { bd = d; best = e; } }
      this.target = best;
    }
    if (this.target) this.flip = this.target.x < this.x;
    this.cd -= dt;
    if (this.cd <= 0 && this.target) { this.cd = b.rate; this.fire(world, this.target); }
  }
  render(ctx, world) {
    const b = this.b, L = this.L(), T = (world && world.time) || this.t;
    const drop = Math.min(1, this.t / DROP), z = (1 - drop * drop) * 420, shut = this.dieT ? Math.min(1, (this.t - this.dieT) / 0.4) : 0, alpha = 1 - shut;
    drawShadow(ctx, this.x, this.y, 46 * (0.4 + 0.6 * drop), 14 * (0.4 + 0.6 * drop), 0.4 * alpha);
    const id = `props/guosi_cannon_${b.cannon || 'abc'.indexOf(b.style) + 1 || 1}`, img = assets.img(id), back = this.recoil * 10 * (this.flip ? 1 : -1);
    const tint = this.hitT > 0 ? { tint: '#ffffff', tintAlpha: 0.5 } : {};
    if (img && img.width) drawSprite(ctx, id, this.x + back, this.y - z, Object.assign({ raw: true, scale: 150 / img.height, ax: 0.5, ay: 0.95, flip: this.flip, alpha }, tint));
    else { ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#5a3a1a'; ctx.fillRect(this.x - 34, this.y - 30 - z, 68, 26); ctx.fillStyle = '#3a3a44'; ctx.fillRect(this.x + (this.flip ? -56 : -10), this.y - 54 - z, 66, 24); ctx.restore(); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const m = this.muzzle(); glow(ctx, m.x + back, m.y - z, 14 + 4 * Math.sin(T * 6), L.c, 0.35 * alpha);   // the hot muzzle
    if (this.flashT > 0) { glow(ctx, m.x, m.y, 60, L.c2, this.flashT / 0.12); glow(ctx, m.x, m.y, 24, '#ffffff', this.flashT / 0.12); }
    ctx.restore();
  }
  renderGround(ctx) {
    if (!this.landed || this.dieT) return;
    const b = this.b, L = this.L(), left = Math.max(0, Math.min(1, (this.endAt - this.t) / b.dur));
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(20,12,6,0.45)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(this.x, this.y, 50, 17, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(left < 0.2 ? L.c2 : L.c, 0.85); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(this.x, this.y, 50, 17, 0, -Math.PI / 2, -Math.PI / 2 + TAU * left); ctx.stroke();
    ctx.restore();
  }
  renderOverhead(ctx, world) {
    if (!this.landed || this.dieT) return;
    const f = Math.max(0, this.hp / this.maxHp), T = world ? world.time : this.t, st = unitBarState(this, f, T);
    drawStyledBar(ctx, hpStyle(world, true), { x: this.x - 34, y: this.y - 120, w: 68, h: 8, col: '#3ad6c8', f, ghost: st.ghost, hold: st.hold, heal: st.heal, flash: st.flash, T, small: true, noCaps: true });
  }
  addLights(Lt) { const m = this.muzzle(); Lt.add(m.x, m.y, this.flashT > 0 ? 220 : 90, { color: this.L().c, intensity: this.flashT > 0 ? 0.9 : 0.3, glow: 0.4 }); }
}

export const ABILITIES_GUOSI = {
  guosi_basic: { cast(world, p, aim) {
    if (p._gsiUntil > world.time) return elementShot(world, p, aim, FIRE[S(p).skill.style] || FIRE.a, 'burn');
    return ABILITIES_GUNNER_JOB.gunner_basic.cast(world, p, aim);
  } },

  guosi_skill: { cast(world, p) {
    const b = S(p).skill, L = FIRE[b.style] || FIRE.a;
    p._gsiUntil = world.time + b.dur; p._gsiAtk = b.atk;
    floatLabel(world, p, `FIRE ROUNDS  ATK +${Math.round(b.atk * 100)}%`, L.c2); shout(p, 'fire', 0.8, 1.4);
    world.fx.ring(p.x, p.y, 10, 110, L.c, 0.35, 8); world.particles.burst('spark', p.x, p.y - 50, 18, { colors: [L.c2, L.c], speed: 1.8 });
    sfx(world, 'fire', p.x, { pitch: 1.2, vol: 0.5 }); sfx(world, 'buff', p.x, { pitch: 1.1, vol: 0.4 });
    if (p._gsiFx && !p._gsiFx.dead) p._gsiFx.t = p._gsiFx.life;
    p._gsiFx = gunAura(world, p, '_gsiUntil', L, 'ember');
    return { until: p._gsiUntil };
  } },

  guosi_ult: { cast(world, p, aim) {
    const b = S(p).ult;
    let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 120, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
    if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
    let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
    if (p._gsiCannon && !p._gsiCannon.dead) p._gsiCannon.fold(world);   // one cannon at a time
    p.poseF = 3; p.poseT = 0.5; p.facing = dx >= 0 ? 1 : -1;
    floatLabel(world, p, 'IRON BASTION', '#ffd27a'); shout(p, 'cannon', 1, 1.6, true);
    sfx(world, 'whoosh', X, { pitch: 0.5, vol: 0.5 });
    const run = p._gsiRun = { hits: 0, splash: 0 };
    const cu = p._gsiCannon = new CannonUnit(world, p, X, Y, b);
    world.allies.push(cu);
    run.cannon = cu;
    return run;
  } },
};
