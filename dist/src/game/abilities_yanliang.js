// YAN LIANG (C036, class thief, code AS, twin katars; MyTeam Warlords 2026-10-26). Art = c036_yanliang #6 (assets/src/c036_yanliang/install_yl_hero.py).
// User kit: "สกิล แยกร่างได้ 1 ร่าง ร่างปลอมจะเดินไปโจมตีอัตโนมัติ อยู่ได้ 10วิ อัลติ หายตัว critical+50 12วิ".
//   basic           thief_basic (two fast katar stabs), his own basic stats
//   yanliang_skill  Shadow Twin      a glowing phantom copy of him (his own sprite, see-through, tinted) splits off for `dur` (10) s: it runs to
//                                    the nearest foe (within `seek`) and stabs it every `rate` s for dmg (a proc hit in his name). It never takes
//                                    hits (untargetable). One twin at a time (a recast refreshes it)
//   yanliang_ult    Vanishing Fang   for `dur` (12) s: +`crit` (50) Critical (combat.js _ylCrit) and he VANISHES - the shared stealth flags
//                                    (_wyHide / vanishT / untargetable / _wyReveal; memory feedback-stealth-rule): targeted hits and spells
//                                    pass, ground AoE magic still lands and REVEALS him; the Critical bonus stays after a reveal
// Looks (stats.skill.style, 3): a Jade Phantom   b Crimson Phantom   c Golden Phantom
import { Entity, spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { sfx, floatLabel, impactFx, slashFx } from './abilities_fx.js';

const WHITE = '#ffffff';
const LOOK = { a: { c: '#2ad88a', c2: '#c8ffe0' }, b: { c: '#ff3a3a', c2: '#ffc8a0' }, c: { c: '#ffc23a', c2: '#fff4c0' } };
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// ================================================================================================== the phantom twin
export class ShadowTwin extends Entity {
  constructor(owner, b, L) {
    super({ kind: 'effect', x: owner.x - (owner.facing || 1) * 40, y: owner.y + 20, r: 4 });
    this.owner = owner; this.b = b; this.L = L; this.life = b.dur; this.t = 0; this.cd = 0.3; this.facing = owner.facing || 1;
    this.solid = false; this.untargetable = true; this.ignoreCount = true; this.isTwin = true; this.stabs = 0; this.hits = 0; this.walk = 0; this.atkT = 0;
  }
  update(dt, world) {
    const o = this.owner, b = this.b; this.t += dt; this.atkT = Math.max(0, this.atkT - dt);
    if (this.t >= this.life || gone(o)) { if (!this.dead) world.particles.burst('smoke', this.x, this.y - 40, 8, { r: 24 }); this.dead = true; return; }
    let tgt = null, bd = b.seek;
    for (const f of targetsFor(world, o.team || 'player')) { if (!live(f)) continue; const d = Math.hypot(f.x - this.x, f.y - this.y); if (d < bd) { bd = d; tgt = f; } }
    if (!tgt) {   // no foe near: follow him
      const tx = o.x - (o.facing || 1) * 60, ty = o.y + 20, d = Math.hypot(tx - this.x, ty - this.y);
      if (d > 20) { const k = Math.min(1, b.speed * dt / d); this.x += (tx - this.x) * k; this.y += (ty - this.y) * k; this.walk += b.speed * dt; this.facing = tx >= this.x ? 1 : -1; }
      return;
    }
    this.facing = tgt.x >= this.x ? 1 : -1;
    const sx = tgt.x - this.facing * b.reach * 0.7, sy = tgt.y, d = Math.hypot(sx - this.x, sy - this.y);
    if (d > 12) { const k = Math.min(1, b.speed * dt / d); this.x += (sx - this.x) * k; this.y += (sy - this.y) * k; this.walk += b.speed * dt; }
    this.cd -= dt;
    if (this.cd <= 0 && Math.hypot(tgt.x - this.x, tgt.y - this.y) <= b.reach) {
      this.cd = b.rate; this.atkT = 0.18; this.stabs++;
      const got = dealDamage(world, tgt, b.dmg, { source: o, kind: 'phys', color: this.L.c, flash: 0.05, isSkill: true, outMul: b.outMul || 0.25 });   // (no proc flag: a proc hit skipped the sheet formula and dealt 12 x ENEMY_SCALE) 1/4 damage (user 2026-10-28: "ดาเมจต้องเหลือ 1 ใน 4")   // isSkill (fix 2026-10-28, user: "แยกร่างเงา ตีแรงมาก 750"): the twin's stab is a SKILL hit = Damage + 12, not the basic-attack Damage x 12/8
      if (got > 0) this.hits++;
      impactFx(world, tgt.x, hy(tgt), this.L.c, 0.8);
      slashFx(world, this.x + this.facing * 20, this.y - 50, this.facing > 0 ? 0 : Math.PI, 90, 0.9, this.L.c, this.L.c2, { dur: 0.16, width: 0.25, edge: this.L.c2, sparks: false });
      sfx(world, 'slash', this.x, { pitch: 1.4, vol: 0.3 });
    }
  }
  render(ctx) {
    const o = this.owner; if (!o) return;
    const k = Math.min(1, this.t * 5, (this.life - this.t) * 3), id = o.hero.id, h = o.height || 104;
    const fr = this.atkT > 0 ? `${o.hero.sprite}_3` : `anim/${id}/walk_${Math.floor(this.walk / 26) % 7}`;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, this.x, this.y - h * 0.5, h * 0.8, this.L.c, 0.35 * k); ctx.restore();
    drawSprite(ctx, fr, this.x, this.y, { h, flip: this.facing < 0, alpha: 0.62 * k, tint: this.L.c, tintAlpha: 0.45 });
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    drawSprite(ctx, fr, this.x, this.y, { h, flip: this.facing < 0, alpha: 0.22 * k, tint: this.L.c2, tintAlpha: 1 });
    for (let i = 0; i < 4; i++) { const q = (this.t * 0.8 + i / 4) % 1; glow(ctx, this.x + Math.sin(i * 2.2 + this.t * 3) * 22, this.y - 10 - q * h, 6, this.L.c2, 0.8 * k * Math.sin(q * Math.PI)); }
    ctx.restore();
  }
}
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  if (p._ylTwin && !p._ylTwin.dead) p._ylTwin.dead = true;
  const tw = new ShadowTwin(p, b, L); world.add(tw); p._ylTwin = tw;
  floatLabel(world, p, 'SHADOW TWIN', L.c2); shout(p, 'twin', 0.7, 1.4);
  world.particles.burst('spark', p.x, p.y - 50, 16, { colors: [WHITE, L.c2, L.c], speed: 1.4 }); world.fx.ring(p.x, p.y, 10, 110, L.c, 0.35, 6);
  sfx(world, 'portal', p.x, { pitch: 1.6, vol: 0.4 });
  return tw;
}

// ================================================================================================== ult: Vanishing Fang
function reveal(world, p, quiet) {
  if (!p._wyHide) return;
  p._wyHide = false; p.vanishT = 0; p.untargetable = false;
  if (!quiet) { floatLabel(world, p, 'REVEALED!', '#ff8a6a'); world.particles.burst('smoke', p.x, p.y - 40, 8, { r: 30 }); }
}
function ult(world, p) {
  const b = S(p).ult;
  p._ylCrit = b.crit; p._ylCritUntil = world.time + b.dur;
  p._wyHide = true; p.vanishT = b.dur; p.untargetable = true; p._wyReveal = (w) => reveal(w, p);
  for (const e of world.enemies) if (e.target === p) { e.target = null; e.retarget = 0; }
  floatLabel(world, p, `VANISHING FANG  CRIT +${b.crit}`, '#ff6a5a'); shout(p, 'vanish', 0.9, 1.5, true);
  world.particles.burst('smoke', p.x, p.y - 30, 14, { r: 36 }); world.fx.ring(p.x, p.y, 10, 130, '#ff3a3a', 0.3, 6);
  sfx(world, 'dash', p.x, { vol: 0.6, pitch: 0.6 });
  return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e, w, dt) {
    if (gone(p)) { reveal(w, p, true); e.t = e.life; return; }
    e.x = p.x; e.y = p.y;
    if (p._wyHide) { p.vanishT = Math.max(0.0001, b.dur - e.t); p.untargetable = true; }
    e.after = (e.after || 0) - dt;
    if (p._wyHide && p.moving && !(e.after > 0)) { e.after = 0.1; w.fx.afterimage(`${p.hero.sprite}_1`, p.x, p.y, { h: p.height, flip: p.facing < 0, color: '#ff3a3a', dur: 0.3, alpha: 0.14 }); }
  }, end(e, w) { reveal(w, p, true); }, top(e, ctx) {   // red-hot katar glints (stealthed or not, the Critical stays)
    const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 3), f = p.facing || 1, y = p.y - p.height * 0.42;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const dx of [26, -10]) glow(ctx, p.x + f * dx, y, 14 + 4 * Math.sin(e.t * 9), '#ff3a2a', (p._wyHide ? 0.5 : 0.8) * k);
    if (p._wyHide) for (let i = 0; i < 6; i++) { const q = (e.t * 0.7 + i / 6) % 1; ctx.fillStyle = rgba('#1a0a10', 0.45 * k * Math.sin(q * Math.PI)); ctx.beginPath(); ctx.ellipse(p.x + Math.sin(i * 2.3 + e.t * 2) * 24, y + 40 - q * 80, 10, 6, 0.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  } });
}

export const ABILITIES_YANLIANG = {
  yanliang_skill: { cast: skill },
  yanliang_ult: { cast: ult },
};

