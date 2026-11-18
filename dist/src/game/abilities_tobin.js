// V10 Tobin (Archer, "Brass Bolt Tinker"; art = assets/src/archers_v1 design 09, installed by install_09.py).
// Same contract as abilities_ayame.js ({ cast(world, player, aim) } on the strike frame), merged into ABILITIES in
// abilities.js. Numbers live in HEROES.tobin.stats (data/heroes.js); damage goes through combat.js (ATK / level / gear /
// skStats upgrades). Foes come from targetsFor(world, team) / hitLine, so Bot Battle's runAs works.
//   tobin_basic  Crossbow Bolt   a fast straight bolt (BrassBolt, `pierce` extra foes): the first foe takes dmg, every
//                                pierced one dmg x pierceMul. Trait Tinker's Aim: every trait.every-th bolt (p._tbN) is a
//                                CHARGED bolt: dmg x chargeMul + knockback, bigger orange streak, "CHARGED" pop.
//   tobin_skill  Clockwork Owl   tosses a clockwork-owl crossbow turret (TURRET_SKINS[skin], art props/tobin_owl_*) to the
//                                aim point (<= reach): it spins through the air (`toss` s), lands with dust + a range ring
//                                and squash-unfolds, then for `dur` s its owl head turns toward its target (Tobin's last
//                                hit target if alive + in `range`, else the foe nearest to it) and fires every `rate` s an
//                                owl bolt (dmg, isSkill): the head swaps loaded -> fired (recoil + small flash), then a
//                                click-whirr reload with gear sparks. A ground timer ring shows its time; it folds up and
//                                fades at the end. It is a REAL unit (TurretUnit in world.allies, kind 'ally'): HP =
//                                turretHp x Tobin's max HP, monsters target / hit it (draws some aggro), a no-caps summon
//                                HP bar (style 3) above it; destroyed -> Tobin's skill cooldown drops to cd x lostCd.
//                                ONE turret per Tobin: re-casting while it stands = OVERCHARGE (fires ocRate x faster for
//                                ocDur s, its next bolt pierces, timer refreshed); a re-cast far from it (> 900 px)
//                                packs it up and throws a new one.
//                                Synergy (Tinker's Aim): when one of Tobin's CHARGED bolts hits, the owl fires a charged
//                                bolt (x trait.chargeMul) at that same target.
//   tobin_ult    Ballista Bolt   (hero.ultLine = the wind-up telegraph) a huge bolt flies `len` px along the aim at `speed`
//                                px/s; every foe it passes (hitLine, `width`) takes dmg (isUlt) ONCE + big knockback.
import { Entity, spawnEffect } from './entity.js';
import { hitLine, dealDamage, targetsFor } from './combat.js';
import { glow, rgba, drawShadow, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { drawStyledBar, unitBarState, hpStyle } from './hud_hpbar.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos, muzzleFx, zoneDisc } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const TAU = Math.PI * 2;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
const foes = (w, p) => targetsFor(w, p.team || 'player').filter(live);

function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}

/** Crossbow bolt: steel tip, brass collar, orange fletching; charged bolts glow orange. */
class BrassBolt extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, F = this.fxp, a = Math.atan2(this.vy, this.vx), big = this.charged ? 1.35 : 1;
    if (this.sprite && assets.has(this.sprite)) {   // owl turret bolt: sprite art + a soft trail
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      this._trail((tx, ty, k) => { ctx.fillStyle = rgba(this.charged ? F.main : F.alt, 0.3 * k); ctx.beginPath(); ctx.arc(tx, ty, 3 * k + 1, 0, TAU); ctx.fill(); });
      if (this.charged) glow(ctx, x, y, 40, F.main, 0.55);
      ctx.restore();
      drawSprite(ctx, this.sprite, x, y + 4, { h: 9 * big, rot: a, ax: 0.75, ay: 0.5 });
      return;
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    this._trail((tx, ty, k) => { ctx.fillStyle = rgba(this.charged ? F.main : F.alt, (this.charged ? 0.45 : 0.25) * k); ctx.beginPath(); ctx.arc(tx, ty, (this.charged ? 5 : 3) * k + 1, 0, TAU); ctx.fill(); });
    if (this.charged) glow(ctx, x, y, 44, F.main, 0.55);
    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(x, y); ctx.rotate(a); ctx.scale(big, big);
    ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(8, 0); ctx.stroke();   // shaft
    ctx.fillStyle = '#dfe4ea'; ctx.strokeStyle = '#1e2430'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(7, -3.5); ctx.lineTo(7, 3.5); ctx.closePath(); ctx.fill(); ctx.stroke();   // tip
    ctx.fillStyle = F.alt; ctx.fillRect(4, -2, 3, 4);                                                                   // brass collar
    ctx.fillStyle = F.main; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-19, -4); ctx.lineTo(-11, 0); ctx.lineTo(-19, 4); ctx.closePath(); ctx.fill();   // fletching
    ctx.restore();
  }
}
/** Fire one bolt from (x, y, z) along angle a. o: {dmg, pierce, pierceMul, charged, knock, isSkill, life}. */
function shoot(world, p, x, y, z, a, speed, range, o) {
  const F = p.hero.fx;
  const pr = new BrassBolt({ x, y, z, angle: a, team: 'player', source: p, speed, dmg: 0, pierce: o.pierce || 0,
    life: range / speed, radius: o.radius, glow: o.charged ? 80 : 50, color: F.main,
    onHit(w, t, q) {
      q._n = (q._n || 0) + 1;
      const m = q._n === 1 ? 1 : (o.pierceMul || 0.6);
      dealDamage(w, t, o.dmg * m, { source: p, kind: 'phys', color: o.charged ? F.main : null, knockback: o.knock != null ? o.knock : 12, kx: q.vx, ky: q.vy, isSkill: !!o.isSkill, heavy: !!o.charged && q._n === 1 });
      impactFx(w, q.x, q.y - q.z, o.charged ? F.main : F.alt, o.charged ? 1.1 : 0.6);
      if (o.charged && q._n === 1) { floatLabel(w, t, 'CHARGED', F.main); w.particles.burst('spark', q.x, q.y - q.z, 8, { colors: ['#ffffff', F.main, F.alt], speed: 1.1 }); }
      if (!o.isSkill && q._n === 1 && live(t)) {
        p._tbLast = t;   // the owl prefers what Tobin last hit
        const tu = p._tbTurret;
        if (o.charged && tu && tu.active()) tu.fireAt(w, t, true);   // Tinker's Aim synergy: the owl answers a charged bolt
      }
    } });
  pr.fxp = F; pr.charged = !!o.charged; pr.sprite = o.sprite || null;
  world.add(pr);
  return pr;
}

// ================================================================== Clockwork Owl turret
/** Turret art sets (user 2026-10-19: owl = option 3; the other designs are kept in assets/JOB/summon_build/turrets as
 *  future "summon builds"). parts: base / head (loaded) / headFired / bolt sprites; baseH / headH = in-game content
 *  heights; tip = bolt tip of the loaded head from its pivot (bottom-centre), in head-height units. Selectable later by
 *  hero.turretSkin (no UI yet). */
export const TURRET_SKINS = {
  owl: { base: 'props/tobin_owl_base', head: 'props/tobin_owl_head', headFired: 'props/tobin_owl_head_fired', bolt: 'props/tobin_owl_bolt',
    baseH: 46, headH: 46, overlap: 0.06, tip: { x: 0.682, y: -0.45 } },
};
const TOSS = () => TN('tobin', 'companion', 'tossTime'), UNFOLD = () => TN('tobin', 'companion', 'unfoldTime'), FOLD = 0.4, FIRED_T = 0.16;

/** Tobin's turret: a real (targetable) unit in world.allies. Damage goes through modifyIncoming into its own HP. */
export class TurretUnit extends Entity {
  constructor(world, p, x, y, b) {
    super({ kind: 'ally', x, y, r: TN('tobin', 'companion', 'unitRadius'), team: p.team || 'player', mass: 1e6, height: 92 });
    this.owner = p; this.b = b; this.isTurret = true; this.skin = TURRET_SKINS[p.hero.turretSkin] || TURRET_SKINS.owl;
    this.maxHp = this.hp = Math.max(TN('tobin', 'companion', 'minHp'), Math.round((p.maxHp || 100) * (b.turretHp || 0.3)));
    const a0 = Math.atan2(y - p.y, x - p.x), m = handPos(p, a0);
    this.x0 = m.x; this.y0 = m.y; this.z0 = m.z;
    this.t = 0; this.endAt = TOSS() + UNFOLD() + b.dur; this.dieT = 0; this.landed = false;
    this.cd = TN('tobin', 'companion', 'firstShotDelay'); this.aim = p.facing < 0 ? Math.PI : 0; this.flip = p.facing < 0; this.target = null;
    this.firedT = 0; this.recoil = 0; this.flashT = 0; this.shots = 0; this.ocT = 0; this.pierceNext = false; this.overcharges = 0;
    this.lost = false; this.hitT = 0; this.reloadT = 0;
    this.energy = 0; this.skillCd = 0;   // inert hero-like fields (tools / HUD code that walks world.allies reads them)
  }
  F() { return this.owner.hero.fx; }
  active() { return !this.dead && !this.dieT && this.t >= TOSS() + UNFOLD(); }
  chestY() { return this.y - 46; }
  get drawH() { return 92; }
  /** Damage on the turret: its own HP (never the hero pipeline: no downed / kill events). */
  modifyIncoming(dmg, opts, world) {
    if (this.dieT || this.t < TOSS() || !(dmg > 0)) return 0;
    this.hp -= dmg; this.flash = 0.12; this.hitT = 0.2;
    if (world && world.fx) world.fx.number(this.x + (Math.random() - 0.5) * 20, this.y - 80, Math.round(dmg), { color: '#ff6a5a', small: true });
    if (this.hp <= 0) this.destroy(world);
    return 0;
  }
  destroy(world) {
    this.hp = 0; this.lost = true;
    const o = this.owner, b = this.b;
    if (o && o.skillCd > b.cd * (b.lostCd || 0.5)) o.skillCd = b.cd * (b.lostCd || 0.5);   // destroyed -> shorter cooldown
    world.particles.burst('debris', this.x, this.y - 30, 10, { r: 26 });
    world.particles.burst('spark', this.x, this.y - 40, 10, { colors: ['#ffd27a', '#ffffff', this.F().alt], speed: 1.2 });
    floatLabel(world, this, 'BROKEN', '#ffb04a');
    sfx(world, 'hit_heavy', this.x, { pitch: 1.6, vol: 0.5 });
    this.fold(world);
  }
  fold(world) {
    if (this.dieT) return;
    this.dieT = this.t;
    world.particles.burst('smoke', this.x, this.y - 30, 4, { r: 18 });
    sfx(world, 'shield', this.x, { pitch: 1.2, vol: 0.3 });
  }
  overcharge(world) {
    const b = this.b, F = this.F();
    this.ocT = b.ocDur || 3; this.pierceNext = true; this.overcharges++;
    this.endAt = this.t + b.dur;   // timer refreshed
    this.cd = Math.min(this.cd, TN('tobin', 'companion', 'ocShotDelay'));
    floatLabel(world, this, 'OVERCHARGE', F.main);
    world.fx.ring(this.x, this.y, 10, 70, F.main, 0.35, 5);
    world.particles.burst('spark', this.x, this.y - 50, 12, { colors: ['#ffffff', F.main, F.alt], speed: 1.3 });
    sfx(world, 'im_tick', this.x, { pitch: 1.4, vol: 0.5 }); sfx(world, 'laser', this.x, { pitch: 2.4, vol: 0.2 });
  }
  pivot() { const s = this.skin; return { x: this.x, y: this.y - s.baseH * (1 - s.overlap) }; }
  tip() {
    const s = this.skin, pv = this.pivot(), rot = this.flip ? wrapA(this.aim - Math.PI) : this.aim;
    const lx = s.tip.x * s.headH * (this.flip ? -1 : 1), ly = s.tip.y * s.headH;
    return { x: pv.x + lx * Math.cos(rot) - ly * Math.sin(rot), y: pv.y + lx * Math.sin(rot) + ly * Math.cos(rot) };
  }
  /** Fire one owl bolt at t (charged: x trait.chargeMul + knockback). */
  fireAt(world, t, charged = false) {
    const p = this.owner, b = this.b, T = p.hero.trait || {}, F = this.F();
    if (!live(t)) return;
    this.flip = t.x < this.x;
    this.aim = Math.atan2(hy(t) - this.pivot().y, t.x - this.x);
    const tp = this.tip(), ga = Math.atan2(t.y - this.y, t.x - this.x), z = this.y - tp.y;
    const pierce = this.pierceNext ? TN('tobin', 'companion', 'ocPierce') : 0; this.pierceNext = false;
    shoot(world, p, tp.x, this.y + 2, z, ga, b.speed, b.range + TN('tobin', 'companion', 'rangeBonus'), { dmg: b.dmg * (charged ? T.chargeMul || 1.8 : 1), isSkill: true, knock: charged ? TN('tobin', 'companion', 'chargedKnock') : TN('tobin', 'companion', 'knockback'), charged, radius: charged ? TN('tobin', 'companion', 'chargedRadius') : TN('tobin', 'companion', 'boltRadius'), pierce, pierceMul: 1, sprite: this.skin.bolt });
    this.shots++; this.firedT = FIRED_T; this.recoil = 1; this.flashT = 0.07; this.reloadT = FIRED_T + 0.02;
    world.fx.light(tp.x, tp.y, 100, F.main, 0.08, 0.7);
    world.particles.burst('spark', tp.x, tp.y, 3, { colors: [F.main, '#ffffff'], angle: this.aim, spread: 0.5, speed: 0.8 });
    sfx(world, 'arrow', this.x, { pitch: charged ? 0.9 : 1.5 + Math.random() * 0.1, vol: charged ? 0.45 : 0.28 });
  }
  update(dt, world) {
    const p = this.owner, b = this.b, F = this.F();
    this.t += dt;
    this.firedT = Math.max(0, this.firedT - dt); this.recoil = Math.max(0, this.recoil - dt * 7); this.flashT = Math.max(0, this.flashT - dt);
    this.hitT = Math.max(0, this.hitT - dt); this.ocT = Math.max(0, this.ocT - dt);
    if (this.dieT) { if (this.t - this.dieT >= FOLD) { this.dead = true; if (p && p._tbTurret === this) p._tbTurret = null; } return; }
    if (this.t < TOSS()) return;
    if (!this.landed) {
      this.landed = true;
      world.particles.burst('dust', this.x, this.y, 8, { r: 26 });
      world.fx.ring(this.x, this.y, 30, b.range, F.main, 0.7, 3);
      world.shake(3, 0.1);
      sfx(world, 'hit_heavy', this.x, { pitch: 1.5, vol: 0.45 }); sfx(world, 'im_click', this.x, { pitch: 1.2, vol: 0.5 });
    }
    if (!p || p.out || (p.dead && !p.downed) || this.t >= this.endAt || world.over) { this.fold(world); return; }   // room won / lost: pack up
    if (this.t < TOSS() + UNFOLD()) return;
    // reload click-whirr + gear sparks right after each shot
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        sfx(world, 'im_tick', this.x, { pitch: 1.8 + Math.random() * 0.2, vol: 0.22 });
        world.particles.burst('spark', this.x + (this.flip ? 10 : -10), this.pivot().y - 20, 3, { colors: [F.alt, '#ffe08a'], speed: 0.6 });
      }
    }
    // target: Tobin's last hit (alive, in range), else keep / pick the nearest
    const R2 = b.range * b.range, inR = (e) => live(e) && (e.x - this.x) ** 2 + (e.y - this.y) ** 2 <= R2;
    if (inR(p._tbLast)) this.target = p._tbLast;
    else if (!inR(this.target)) {
      let best = null, bd = R2;
      for (const e of foes(world, p)) { const d = (e.x - this.x) ** 2 + (e.y - this.y) ** 2; if (d < bd) { bd = d; best = e; } }
      this.target = best;
    }
    const t = this.target;
    if (t) {
      this.flip = t.x < this.x;
      let want = Math.atan2(hy(t) - this.pivot().y, t.x - this.x);
      const base = this.flip ? Math.PI : 0, rel = Math.max(-0.7, Math.min(0.7, wrapA(want - base)));
      want = base + rel;
      this.aim = wrapA(this.aim + Math.max(-12 * dt, Math.min(12 * dt, wrapA(want - this.aim))));
    }
    this.cd -= dt * (this.ocT > 0 ? b.ocRate || 2 : 1) * (1 + ((p.buffs && p.buffs.aspd && p.buffs.aspd.v) || 0));
    if (this.cd <= 0 && t) { this.cd = b.rate; this.fireAt(world, t, false); }
    if (this.ocT > 0 && Math.random() < dt * 12) world.particles.emit('spark', this.x + (Math.random() - 0.5) * 30, this.y - 30 - Math.random() * 40, { n: 1, colors: [F.main, '#ffe08a'] });
  }
  drawBody(ctx, x, y, unfold, alpha) {
    const s = this.skin, sy = 0.55 + 0.45 * unfold, F = this.F();
    const rot = this.flip ? wrapA(this.aim - Math.PI) : this.aim, back = this.recoil * 5;
    const tint = this.flash > 0 || this.hitT > 0 ? { tint: '#ffffff', tintAlpha: 0.55 } : {};
    if (assets.has(s.base)) drawSprite(ctx, s.base, x, y, Object.assign({ h: s.baseH, sy, alpha }, tint));
    const pvY = y - s.baseH * (1 - s.overlap) * sy;
    const hx = x - Math.cos(this.aim) * back, hyy = pvY - Math.sin(this.aim) * back;
    const head = this.firedT > 0 && assets.has(s.headFired) ? s.headFired : s.head;
    if (this.ocT > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, hx, hyy - s.headH * 0.5, s.headH * 0.9, F.main, (0.35 + 0.15 * Math.sin(this.t * 20)) * alpha); ctx.restore(); }
    if (assets.has(head)) drawSprite(ctx, head, hx, hyy, Object.assign({ h: s.headH * (0.7 + 0.3 * unfold), ax: 0.5, ay: 1, rot, flip: this.flip, alpha }, tint));
  }
  render(ctx) {
    const t = this.t;
    if (t < TOSS()) {   // spinning through the air
      const k = t / TOSS(), kk = easeOut(k), tx = this.x0 + (this.x - this.x0) * kk, ty = this.y0 + (this.y - this.y0) * kk, tz = this.z0 * (1 - k) + 4 * 90 * k * (1 - k);
      drawShadow(ctx, tx, ty, 20, 7, 0.3);
      ctx.save(); ctx.translate(tx, ty - tz - 30); ctx.rotate(t * 14 * (this.owner.facing || 1)); ctx.translate(-tx, -(ty - tz - 30));
      this.drawBody(ctx, tx, ty - tz, 0, 1); ctx.restore();
      return;
    }
    const unfold = easeOutBack(Math.min(1, (t - TOSS()) / UNFOLD())), shut = this.dieT ? Math.min(1, (t - this.dieT) / FOLD) : 0;
    drawShadow(ctx, this.x, this.y, 32, 10, 0.36 * (1 - shut));
    this.drawBody(ctx, this.x, this.y, unfold * (1 - shut * 0.6), 1 - shut);
    if (this.flashT > 0) { const tp = this.tip(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, tp.x, tp.y, 22, this.F().main, this.flashT / 0.07); ctx.restore(); }
  }
  renderGround(ctx) {
    if (!this.landed) return;
    const b = this.b, F = this.F(), t = this.t - TOSS();
    if (t < 1.4) zoneDisc(ctx, this.x, this.y, b.range, F.main, 0.5 * Math.min(1, t * 6) * Math.min(1, (1.4 - t) * 1.6), 3);
    if (!this.dieT && this.t >= TOSS() + UNFOLD()) {   // timer ring
      const left = Math.max(0, Math.min(1, (this.endAt - this.t) / b.dur));
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(20,12,6,0.45)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(this.x, this.y, 30, 11, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(this.ocT > 0 ? '#ffffff' : left < 0.2 ? F.alt : F.main, 0.85); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(this.x, this.y, 30, 11, 0, -Math.PI / 2, -Math.PI / 2 + TAU * left); ctx.stroke();
      ctx.restore();
    }
  }
  renderOverhead(ctx, world) {   // no-caps summon HP bar (summon style, default 3 Gem)
    if (this.t < TOSS() + UNFOLD() || this.dieT) return;
    const f = Math.max(0, this.hp / this.maxHp), T = world ? world.time : this.t, st = unitBarState(this, f, T);
    drawStyledBar(ctx, hpStyle(world, true), { x: this.x - 28, y: this.y - 104, w: 56, h: 8, col: '#3ad6c8', f, ghost: st.ghost, hold: st.hold, heal: st.heal, flash: st.flash, T, small: true, noCaps: true });
  }
  addLights(L) { if (this.flashT > 0 || this.ocT > 0) { const tp = this.tip(); L.add(tp.x, tp.y, 120, { color: this.F().main, intensity: 0.5, glow: 0.3 }); } }
}
const wrapA = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
const easeOut = (k) => 1 - (1 - k) * (1 - k) * (1 - k);
const easeOutBack = (k) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };

export const ABILITIES_TOBIN = {
  tobin_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, T = p.hero.trait || {}, n = p.stats.projectiles || 1, fan = (n - 1) * TN('tobin', 'basic', 'fanDeg') * Math.PI / 180;
    const k = p._tbN = (p._tbN || 0) + 1, charged = T.every > 0 && k % T.every === 0;
    for (let i = 0; i < n; i++) {
      const a = aim.angle + (n > 1 ? (i / (n - 1) - 0.5) * fan : 0), m = handPos(p, a);
      shoot(world, p, m.x, m.y, m.z, a, b.speed, b.range, { dmg: b.dmg * (charged ? T.chargeMul || 1.8 : 1), pierce: b.pierce, pierceMul: b.pierceMul, charged, knock: charged ? T.knockback || 90 : TN('tobin', 'basic', 'knockback'), radius: charged ? TN('tobin', 'basic', 'chargedRadius') : TN('tobin', 'basic', 'boltRadius') });
    }
    const m = handPos(p, aim.angle);
    muzzleFx(world, m.x, m.y - m.z, aim.angle, charged ? F.main : F.alt, charged ? 0.9 : 0.5);
    sfx(world, 'arrow', p.x, { pitch: charged ? 0.8 : 1.15 + Math.random() * 0.1, vol: charged ? 0.6 : 0.45 });
  } },
  tobin_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    let x = aim.x != null ? aim.x : p.x + Math.cos(aim.angle) * TN('tobin', 'skill', 'castDist'), y = aim.y != null ? aim.y : p.y + Math.sin(aim.angle) * TN('tobin', 'skill', 'castDist');
    const dx = x - p.x, dy = y - p.y, dl = Math.hypot(dx, dy);
    if (dl > b.reach) { x = p.x + dx / dl * b.reach; y = p.y + dy / dl * b.reach; }
    p.casting = Math.max(p.casting || 0, TN('tobin', 'skill', 'castLock'));
    p.poseF = 3; p.poseT = 0.3;
    const old = p._tbTurret;
    if (old && old.active() && Math.hypot(old.x - p.x, old.y - p.y) < TN('tobin', 'skill', 'recastRange')) { old.overcharge(world); return old; }   // re-cast = OVERCHARGE
    if (old && !old.dead) old.fold(world);   // far away (or still unfolding): pack it up, throw a new one
    shout(p, 'turret', 0.5, 1.4);
    sfx(world, 'dash', p.x, { pitch: 1.6, vol: 0.3 });
    const tu = p._tbTurret = new TurretUnit(world, p, x, y, b);
    world.allies.push(tu);
    return tu;
  } },
  tobin_ult: { cast(world, p, aim) {
    const b = S(p).ult, F = p.hero.fx, a = aim.angle, ca = Math.cos(a), sa = Math.sin(a);
    const x0 = p.x + ca * TN('tobin', 'ult', 'startOffset'), y0 = p.y + sa * TN('tobin', 'ult', 'startOffset');
    p.casting = Math.max(p.casting || 0, TN('tobin', 'ult', 'castLock'));
    p.poseF = 3; p.poseT = 0.5;
    shout(p, 'ballista', 1, 1.8, true);
    world.camera.kick(-ca, -sa, 8); world.shake(5, 0.18);
    muzzleFx(world, x0, y0 - 40, a, F.main, 1.4);
    sfx(world, 'explosion', p.x, { vol: 0.3, pitch: 1.5 }); sfx(world, 'arrow', p.x, { vol: 0.7, pitch: 0.55 });
    const hit = new Set(), travel = b.len / b.speed, linger = 0.35;
    return spawnEffect(world, { x: x0, y: y0, life: travel + linger, topLayer: true, data: { d: 0, hits: 0 }, update(e, w, dt) {
      const D = e.data;
      if (e.t > travel) return;
      const d0 = D.d; D.d = Math.min(b.len, D.d + b.speed * dt);
      const hs = hitLine(w, p, x0 + ca * d0, y0 + sa * d0, x0 + ca * D.d, y0 + sa * D.d, b.width, b.dmg, { exclude: hit, knockback: b.knockback, kx: ca, ky: sa, kind: 'phys', isUlt: true, heavy: true, color: F.main });
      D.hits += hs.length;
      for (const t of hs) { impactFx(w, t.x, hy(t), F.main, 1.3); w.particles.burst('spark', t.x, hy(t), 8, { colors: ['#ffffff', F.main, F.alt], speed: 1.2 }); }
      if (hs.length) w.hitstop(0.02);
    }, render(e, ctx) {
      const D = e.data, fade = e.t <= travel ? 1 : 1 - (e.t - travel) / linger;
      const hx = x0 + ca * D.d, hyy = y0 + sa * D.d - 40, tail = Math.max(0, D.d - 520);
      const tx = x0 + ca * tail, ty = y0 + sa * tail - 40;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (const [wd, col, al] of [[34, F.alt, 0.16], [16, F.main, 0.4], [5, '#fff3d0', 0.85]]) {
        ctx.strokeStyle = rgba(col, al * fade); ctx.lineWidth = wd * fade;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hyy); ctx.stroke();
      }
      ctx.restore();
      if (e.t > travel) return;
      // the bolt itself
      ctx.save(); ctx.translate(hx, hyy); ctx.rotate(a);
      ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(18, 0); ctx.stroke();
      ctx.fillStyle = '#e8ecf0'; ctx.strokeStyle = '#1e2430'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(36, 0); ctx.lineTo(14, -10); ctx.lineTo(14, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = F.alt; ctx.fillRect(8, -5, 8, 10);
      ctx.fillStyle = F.main; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(-74, -11); ctx.lineTo(-50, 0); ctx.lineTo(-74, 11); ctx.closePath(); ctx.fill();
      ctx.restore();
    }, lights(e, L) {
      if (e.t <= travel) L.add(x0 + ca * e.data.d, y0 + sa * e.data.d - 40, 220, { color: F.main, intensity: 0.7, glow: 0.4 });
    } });
  } },
};
