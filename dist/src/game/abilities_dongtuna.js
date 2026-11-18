// DONG TUNA (สุนา, C106, class swordman, battle axe; MyTeamWarlords 2026-10-27). Art = c106_dongtuna #1 (assets/src/c106_dongtuna/install_dtn_hero.py).
// User kit: "สกิล summon สัตว์เป็นหมูป่าและหมาป่า สีน้ำตาลทั้งคู่ สัตว์จะอยู่ได้ 15 วิ คอยช่วยสู้ / อัลติ ปล่อยคลื่นเสียงคำรามพุ่งไปหน้ากระดาน
// stun 3 วินาที / มีสัตว์เลี้ยงเป็นนกอินทรี". Pet = the kit passive (memory feedback-pet-replaces-trait).
//   trait tribe_eagle  Skyclaw, his eagle (companion 'tribeeagle', pets/dtn_eagle_0..4): flies at his shoulder and shoots a glowing golden
//                      feather at the nearest foe within `range` every `rate` s (like Yuan Shao's crow)
//   basic              swordman_basic (a heavy axe cleave)
//   dongtuna_skill     Call of the Wild   a glowing summoning circle: a brown WILD BOAR (pets/dtn_boar_N) and a brown WOLF (pets/dtn_wolf_N)
//                      come out and fight beside him for `dur` (15) s (PupCompanion AI: they chase and bite foes near him; untargetable),
//                      then fade away. A recast replaces the pair.
//   dongtuna_ult       Beast Hide         (2026-10-28, was Beast King's Roar - backup/abilities_dongtuna_roar.js.bak) for `dur` s his DEF and
//                      M.DEF +`def` (30%) (combat.js _dtnDef) but he walks `slow` (15%) slower (entity.js speedMul _dtnSlow); a glowing hide shell
// Looks (stats.skill.style / stats.ult.style, 3 each): a Forest (green + gold)   b Earth (amber + red)   c Moon (cyan + white)
import { Entity, spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', GOLD = '#ffd25a';
const LOOK = {
  a: { c: '#6aff5a', c2: '#f0ffd0' },
  b: { c: '#ffa03a', c2: '#ffe0a0' },
  c: { c: '#5ae0ff', c2: '#e8fbff' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// ---------------------------------------------------------------- the eagle pet (trait tribe_eagle)
class EagleCompanion extends Entity {
  constructor(owner, def) {
    super({ kind: 'effect', x: owner.x - 40, y: owner.y, r: 4 });
    this.owner = owner; this.def = def;
    this.solid = false; this.untargetable = true; this.ignoreCount = true; this.isCompanion = true; this.companionId = 'tribeeagle';
    this.topLayer = true; this.t = Math.random() * 3; this.cd = 1; this.shootT = 0; this.facing = 1; this.leaving = 0; this.shots = 0;
  }
  update(dt, world) {
    const o = this.owner, d = this.def;
    this.t += dt; this.shootT = Math.max(0, this.shootT - dt);
    if (this.leaving > 0 || !o || o.out || (o.dead && !o.downed)) { this.leaving += dt; if (this.leaving > 0.8) this.dead = true; return; }
    const tx = o.x - (o.facing || 1) * 46, ty = o.y + 2, k = Math.min(1, dt * 6);   // hover behind his shoulder
    this.x += (tx - this.x) * k; this.y += (ty - this.y) * k;
    if (o.downed) return;
    this.cd -= dt;
    let best = null, bd = d.range;
    for (const f of targetsFor(world, o.team || 'player')) { if (!live(f)) continue; const dd = Math.hypot(f.x - this.x, f.y - this.y); if (dd < bd) { bd = dd; best = f; } }
    this.facing = best ? (best.x >= this.x ? 1 : -1) : (o.facing || 1);
    if (!best || this.cd > 0) return;
    this.cd = d.rate; this.shootT = 0.25; this.shots++;
    const f = best, x0 = this.x + this.facing * 20, y0 = this.y - this.lift(), fly = Math.max(0.12, bd / d.speed), tr = [];
    spawnEffect(world, { x: x0, y: y0, life: fly, topLayer: true, data: { x: x0, y: y0 }, update(e) {
      const u = Math.min(1, e.t / fly), hx = f.x, hy2 = f.y - (f.height || 80) * 0.55;
      e.data.x = x0 + (hx - x0) * u; e.data.y = y0 + (hy2 - y0) * u - Math.sin(u * Math.PI) * 30; tr.push([e.data.x, e.data.y]); if (tr.length > 7) tr.shift();
    }, top(e, ctx) {   // a golden feather with a glowing trail
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      tr.forEach(([x, y], j) => glow(ctx, x, y, 6 + 10 * j / tr.length, GOLD, 0.4 * (j + 1) / tr.length));
      glow(ctx, e.data.x, e.data.y, 20, GOLD, 0.7); ctx.restore();
      ctx.fillStyle = '#8a5a2a'; ctx.beginPath(); ctx.ellipse(e.data.x, e.data.y, 9, 3.5, 0.3, 0, TAU); ctx.fill();
    }, end(e, w) {
      if (!live(f) || gone(o)) return;
      dealDamage(w, f, d.dmg, { source: o, kind: 'phys', proc: true, pet: true, color: '#ffe08a' });
      w.particles.burst('spark', f.x, f.y - (f.height || 80) * 0.55, 8, { colors: ['#ffffff', GOLD], speed: 1.1 });
    } });
  }
  lift() { return (this.owner && this.owner.height || 100) * 0.72 + Math.sin(this.t * 4) * 6; }
  render(ctx) {
    const alpha = this.leaving > 0 ? Math.max(0, 1 - this.leaving / 0.8) : 1;
    const o = this.owner, fr = o && o.downed ? 4 : this.shootT > 0 ? 3 : 1 + (Math.floor(this.t * 8) % 2);
    const y = o && o.downed ? this.y : this.y - this.lift();
    glow(ctx, this.x, y - 20, 30, GOLD, 0.18 * alpha);
    drawSprite(ctx, `pets/dtn_eagle_${fr}`, this.x, y, { h: this.def.h || 46, flip: this.facing < 0, alpha });
  }
}
COMPANION_KINDS.tribeeagle = (owner, def) => new EagleCompanion(owner, def);

// ---------------------------------------------------------------- the summoned beasts (skill): timed pet-AI fighters
class SummonBeast extends PupCompanion {
  constructor(owner, def, pup, cry, life, L) {
    const keepKuri = owner._kuri, keepGuard = owner._guard;   // a summon must not take over his real pet's links
    super(owner, def);
    owner._kuri = keepKuri; owner._guard = keepGuard;
    this.pup = pup; this.companionId = 'dtn_summon'; this.isCompanion = false; this.isSummon = true;   // not a pet: never blocks the eagle
    this.yipText = cry; this.yipCd = 1e9; this.life = life; this.L = L; this.age = 0;
  }
  guard(world, dmg) { return dmg; }   // takes no share of his damage
  update(dt, world) {
    this.age += dt;
    if (this.age >= this.life && !(this.leaving > 0)) { this.leaving = 0.0001; world.particles.burst('spark', this.x, this.y - 20, 10, { colors: [this.L.c, this.L.c2], speed: 1.2 }); }
    super.update(dt, world);
  }
  render(ctx, world) {
    const k = Math.min(1, this.age * 3) * (this.leaving > 0 ? Math.max(0, 1 - this.leaving / 0.6) : 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, this.x, this.y - this.height * 0.4, this.height * 0.8, this.L.c, 0.22 * k);   // a faint spirit glow
    ctx.translate(this.x, this.y); ctx.scale(1, SQ); ctx.strokeStyle = rgba(this.L.c, 0.6 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, this.height * 0.55, 0, TAU); ctx.stroke(); ctx.restore();
    super.render(ctx, world);
  }
}

// ================================================================================================== skill: Call of the Wild
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  for (const s of p._dtnBeasts || []) if (!s.dead) s.leaving = Math.max(s.leaving || 0, 0.0001);   // a recast replaces the pair
  p.poseF = 3; p.poseT = 0.45;
  floatLabel(world, p, 'CALL OF THE WILD', L.c2); shout(p, 'call', 0.9, 1.5, true);
  sfx(world, 'portal', p.x, { pitch: 0.8, vol: 0.6 }); sfx(world, 'curse', p.x, { pitch: 0.6, vol: 0.4 });
  // fix 2026-10-28 (user: "มันเรียกออกมาแค่หมูป่าต้องเรียกหมาออกมาด้วย พร้อมๆกัน"): both always came, but the wolf stood on the boar's spot and ran
  // to the same place, hidden behind it - now they appear apart and keep their own lane (laneX / laneY, game/abilities_barley.js)
  const f = p.facing || 1, spots = [[f * 80, -48], [f * 150, 44]];
  const defs = [['dtn_boar', 'SNORT!', Object.assign({ laneY: -42 }, b.boar)], ['dtn_wolf', 'AWOO!', Object.assign({ laneY: 42, laneX: 60 }, b.wolf)]];
  const beasts = p._dtnBeasts = defs.map(([pup, cry, d], i) => {
    const s = new SummonBeast(p, Object.assign({ guardR: b.guardR, share: 0, respawn: 999, regen: 0 }, d), pup, cry, b.dur, L);
    s.x = p.x + spots[i][0]; s.y = p.y + spots[i][1]; s.facing = f;
    return world.add(s);
  });
  for (const s of beasts) {   // a glowing summoning circle under each beast
    const sx = s.x, sy = s.y;
    spawnEffect(world, { x: sx, y: sy, life: 1.1, ground(e, ctx, w) {
      const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6) * Math.max(0, 1 - e.t / 1.1), R = 56;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
      ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, R * 0.7, 0, TAU); ctx.stroke();
      ctx.rotate(T * 2); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.fillStyle = rgba(L.c2, 0.9 * k); ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.85, Math.sin(a) * R * 0.85, 4, 0, TAU); ctx.fill(); }
      ctx.restore();
    }, top(e, ctx) { const k = Math.max(0, 1 - e.t / 0.7); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, sx, sy - 40, 80, L.c, 0.6 * k); glow(ctx, sx, sy - 30, 26, WHITE, 0.8 * k); ctx.restore(); } });
    world.particles.burst('spark', sx, sy - 30, 16, { colors: [L.c, L.c2, WHITE], speed: 1.8 }); world.particles.burst('dust', sx, sy, 10, { r: 26 });
  }
  return { beasts };
}

// ================================================================================================== ult: Beast Hide
function ult(world, p) {   // Beast Hide (user 2026-10-28: "สุนา ให้แก้ไขอัลติใหม่ ให้เป็นบัฟเพิ่มพลังป้องกันเวทและกายภาพ 30% แต่จะเดินช้าลง 15%")
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, until = world.time + b.dur;
  p._dtnDefUntil = until; p._dtnDef = b.def; p._dtnSlow = b.slow;   // combat.js _dtnDef (DEF and M.DEF), entity.js speedMul _dtnSlow
  p.poseF = 3; p.poseT = 0.6; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, `BEAST HIDE  DEF +${Math.round(b.def * 100)}%  SPEED -${Math.round(b.slow * 100)}%`, L.c2); shout(p, 'roar', 1, 1.6, true);
  world.fx.ring(p.x, p.y, 10, 150, L.c, 0.5, 12); world.particles.burst('spark', p.x, p.y - 60, 30, { colors: [WHITE, L.c2, L.c], speed: 2.2 });
  world.shake && world.shake(6, 0.3); sfx(world, 'shield', p.x, { pitch: 0.6, vol: 0.6 }); sfx(world, 'thunder', p.x, { pitch: 0.5, vol: 0.4 });
  if (p._dtnFx && !p._dtnFx.dead) p._dtnFx.t = p._dtnFx.life;
  const end = () => { if (p._dtnFx === fx || !p._dtnFx) { p._dtnDefUntil = 0; p._dtnSlow = 0; } };
  const fx = p._dtnFx = spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) {
    if (gone(p) || p._dtnFx !== e) { if (p._dtnFx === e) { p._dtnDefUntil = 0; p._dtnSlow = 0; } e.t = e.life; return; }
    e.x = p.x; e.y = p.y;
  }, end() { end(); }, ground(e, ctx, w) {   // a glowing beast-claw seal under his feet
    if (p._dtnFx !== e) return; const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 2);
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.stroke();
    ctx.rotate(T * 0.6); ctx.strokeStyle = rgba(L.c2, 0.6 * k); ctx.lineWidth = 3; ctx.setLineDash([16, 10]); ctx.beginPath(); ctx.arc(0, 0, 56, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3; ctx.fillStyle = rgba(L.c2, 0.7 * k); ctx.beginPath(); ctx.ellipse(Math.cos(a) * 70, Math.sin(a) * 70, 9, 4, a, 0, TAU); ctx.fill(); }   // claw marks
    ctx.restore();
  }, top(e, ctx, w) {   // a glowing stone-hide shell round him + rising motes
    if (p._dtnFx !== e) return; const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * Math.min(1, (b.dur - e.t) * 2), h = (p.height || 108) * (p.scaleK || 1);
    const cx = p.x, cy = p.y - h * 0.5, pulse = 0.85 + 0.15 * Math.sin(T * 5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, cx, cy, h * 0.85, L.c, 0.3 * k * pulse);
    ctx.shadowColor = L.c; ctx.shadowBlur = 14; ctx.strokeStyle = rgba(L.c2, 0.55 * k); ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {   // hexagon armour plates round him
      const a = i * TAU / 6 + T * 0.4, px = cx + Math.cos(a) * h * 0.5, py = cy + Math.sin(a) * h * 0.55, s = 14;
      ctx.beginPath(); for (let j = 0; j < 6; j++) { const q = j * TAU / 6; ctx[j ? 'lineTo' : 'moveTo'](px + Math.cos(q) * s, py + Math.sin(q) * s); } ctx.closePath(); ctx.stroke();
    }
    for (let i = 0; i < 10; i++) { const q = (T * 0.6 + i / 10) % 1; glow(ctx, cx + Math.sin(i * 2.3 + T) * h * 0.4, p.y - q * h * 1.2, 5, i % 2 ? L.c2 : L.c, 0.8 * k * Math.sin(q * Math.PI)); }
    ctx.restore();
  }, lights(e, Lt) { if (p._dtnFx === e) Lt.add(p.x, p.y - 50, 200, { color: L.c, intensity: 0.5, glow: 0.4 }); } });
  return { until };
}

export const ABILITIES_DONGTUNA = {
  dongtuna_skill: { cast: skill },
  dongtuna_ult: { cast: ult },
};
