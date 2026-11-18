// SHA MOKE (C056, class bomber, code BM / dynamite; MyTeam Warlords 2026-10-26). Art = c056_shamoke #2 (assets/src/c056_shamoke/install_smk_hero.py).
// User kit: "สกิล วางกับดัก วางกับดักระเบิดที่รุนแรงมากที่พื้น โดนติดไฟไหม้ อัลติ โยนระเบิดไดนาไมต์เรืองแสงหลายๆสีใส่ลงพื้น สกิลหมู่ สวยงาม ติดไฟไหม้".
//   basic          bomber_basic (Bomb Toss), his own basic stats
//   passive        Black Bear      Kuma, a black bear cub companion (below; was a big war bear until 2026-10-28: "เปลี่ยนสัตว์เลี้ยงใหม่เป็นลูกหมีดำ", art cut_cub.py)
//   shamoke_skill  Dynamite Trap   a TRAP like Gan Ning's mine: he buries a bundle of dynamite `place` px in front of him (toward the aim);
//                                  it arms after `arm` s, the first foe within `trig` sets it off: a HUGE blast (r) - dmg to every foe
//                                  inside + `burn` BURN levels; up to `max` traps (one more removes the oldest, no blast), `life` s each
//   shamoke_ult    Rainbow Barrage  he hurls `n` glowing dynamite sticks of different colours at random points around the aim (<= reach,
//                                  spread `spread`): each blast = dmg to every foe within r + `burn` BURN levels, in its own colour
// Looks (stats.skill.style / stats.ult.style, 3 each): a Rainbow   b Inferno (red / orange / gold)   c Neon (pink / cyan / lime)
import { spawnEffect } from './entity.js';
import { dealDamage, areaFoe, targetsFor } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { lob, foesNear } from './abilities_bomber_job.js';
import { rng } from '../core/math.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

// ---------------------------------------------------------------- Kuma, his big black war bear (kit passive black_bear, user 2026-10-26:
// "สะโมโขมีสกิลติดตัวใหม่ มีหมีดำตัวใหญ่คอยช่วยโจมตีป้องกัน"). PupCompanion rules like Cao Ren's white bear: follows him, mauls foes near him,
// takes `share` of his damage and every roarCd s ROARS at the nearest foe within roarR for a roarStun s stun.
// Art = pets/smk_bear_0..4 (0 idle, 1-2 walk, 3 maul / guard, 4 KO; assets/src/c056_shamoke/black_bear.txt, cut_bear.py).
class BlackBearCompanion extends PupCompanion {
  constructor(owner, def) { super(owner, def); this.pup = 'smk_bear'; this.companionId = 'blackbear'; this.yipText = 'ROAR!'; this.yipCd = 3; }
  update(dt, world) { const d = this.def; d.yipCd = d.roarCd; d.yipR = d.roarR; d.yipStun = d.roarStun; super.update(dt, world); }
  frame() {
    if (this.state === 'ko') return 4;
    if (this.state === 'bite') return 3;
    if (this.moving) return 1 + (Math.floor(this.walkT * 8) % 2);
    return 0;
  }
}
COMPANION_KINDS.blackbear = (owner, def) => new BlackBearCompanion(owner, def);

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: ['#ff3a3a', '#ff9a2a', '#ffe23a', '#3aff6a', '#3ab8ff', '#b05aff'],
  b: ['#ff2a1a', '#ff6a1a', '#ffa21a', '#ffd23a', '#ff4a2a', '#fff0a0'],
  c: ['#ff3ac8', '#3affea', '#a8ff3a', '#ff6ae8', '#5ae0ff', '#e0ff5a'],
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const areaNear = (w, p, x, y, r) => targetsFor(w, p.team || 'player').filter((o) => liveA(o) && Math.hypot(o.x - x, (o.y - y) * 1.25) <= r);   // foesNear for AREA damage (bomber_job dist)
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function burnAdd(t, src, n) { for (let i = 0; i < n; i++) if (!addEffect(t, 'burn', src)) break; }

/** A red dynamite stick (tilted by rot) with a gold band and a sparking fuse; c = its glow colour. */
function stick(ctx, x, y, s, rot, c, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, s * 2.2, c, 0.55); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#c81e1e'; ctx.strokeStyle = '#3a0a0a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(-s * 0.32, -s, s * 0.64, s * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd23a'; ctx.fillRect(-s * 0.32, -s * 0.15, s * 0.64, s * 0.3);
  ctx.strokeStyle = '#ddd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.3, -s * 1.3, s * 0.15, -s * 1.55); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, s * 0.15, -s * 1.55, 6 + 3 * Math.sin(t * 40), '#fff0a0', 0.95);
  ctx.restore();
}
/** A glowing multicolour blast: shock ring, flame burst, star rays and confetti sparks (x, y ground, R radius, u 0..1, cs colours). */
function blastDraw(ctx, x, y, R, u, cs) {
  const a = 1 - u, rr = R * (0.3 + 0.8 * Math.min(1, u * 2.5)), H = R * 1.2 * Math.min(1, u * 3) * (1 - u * 0.4);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = cs[0]; ctx.shadowBlur = 22; ctx.lineCap = 'round';
  ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ);
  for (let i = 0; i < 3; i++) { ctx.strokeStyle = rgba(cs[i % cs.length], 0.9 * a); ctx.lineWidth = 7 * a + 1; ctx.beginPath(); ctx.arc(0, 0, rr * (1 - i * 0.18), 0, TAU); ctx.stroke(); }
  ctx.restore();
  for (let i = 0; i < 7; i++) { const q = i / 6 - 0.5, fx = x + q * R * 0.9 * Math.min(1, u * 3), fh = H * (1 - Math.abs(q) * 1.1); glow(ctx, fx, y - fh * 0.5, R * 0.3, cs[i % cs.length], 0.45 * a); }
  glow(ctx, x, y - H * 0.45, R * 0.35, cs[2 % cs.length], 0.55 * a); glow(ctx, x, y - H * 0.45, R * 0.12, WHITE, 0.7 * a);
  for (let i = 0; i < 10; i++) { const q = i * TAU / 10 + u * 0.8, l = R * (0.25 + 1.05 * Math.min(1, u * 2)); ctx.strokeStyle = rgba(cs[i % cs.length], 0.85 * a); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + Math.cos(q) * R * 0.2, y - H * 0.45 + Math.sin(q) * R * 0.2 * 0.7); ctx.lineTo(x + Math.cos(q) * l, y - H * 0.45 + Math.sin(q) * l * 0.7); ctx.stroke(); }
  ctx.restore();
}
function blast(w, p, x, y, r, dmg, burn, cs, run, isUlt) {
  for (const f of areaNear(w, p, x, y, r)) {
    dealDamage(w, f, dmg, { source: p, kind: 'fire', isSkill: !isUlt, isUlt: !!isUlt, knockback: 40, color: cs[1], aoe: true });
    if (liveA(f)) { burnAdd(f, p, burn); run.burned.add(f); }
    run.hits++;
  }
  spawnEffect(w, { x, y, life: 0.8, topLayer: true, top(e, ctx) { blastDraw(ctx, x, y, r, e.t / 0.8, cs); } });
  w.particles.burst('spark', x, y - 30, 30, { colors: [WHITE, ...cs], speed: 2.4, r: 30 }); w.particles.burst('ember', x, y - 20, 12, { colors: cs, speed: 1.6 });
  w.fx.light(x, y - 30, r * 3, cs[0], 0.7, 0.6); impactFx(w, x, y - 20, cs[1], 1.2); w.shake(7, 0.25);
  sfx(w, 'explosion', x, { vol: 0.55, pitch: 0.75 + rng.next() * 0.25 }); sfx(w, 'fire', x, { vol: 0.35 });
}

export const ABILITIES_SHAMOKE = {
  shamoke_skill: { cast(world, p, aim) {
    const b = S(p).skill, cs = LOOK[b.style] || LOOK.a;
    const a = aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : ((p.facing || 1) > 0 ? 0 : Math.PI);
    let ax = p.x + Math.cos(a) * b.place, ay = p.y + Math.sin(a) * b.place * 0.7;
    if (world.clampPoint) { const c = world.clampPoint(ax, ay); if (c) { ax = c.x; ay = c.y; } }
    if (Math.abs(Math.cos(a)) > 0.15) p.facing = Math.cos(a) > 0 ? 1 : -1;
    p.poseF = 0; p.poseT = 0.3; p.casting = Math.max(p.casting || 0, 0.25);
    floatLabel(world, p, 'DYNAMITE TRAP', cs[2]); shout(p, 'trap', 0.6, 1.4);
    const traps = p._smkTraps || (p._smkTraps = []);
    while (traps.filter((m) => !m.gone).length >= b.max) { const old = traps.find((m) => !m.gone); old.gone = true; world.particles.burst('smoke', old.run.x, old.run.y - 6, 5, { r: 12 }); }
    const run = { armed: false, fired: false, hits: 0, burned: new Set(), x: ax, y: ay };
    const trap = { gone: false, run }; traps.push(trap);
    world.particles.burst('dust', ax, ay, 8, { r: 16 }); sfx(world, 'slash', ax, { vol: 0.25, pitch: 0.6 });
    spawnEffect(world, { x: ax, y: ay, life: b.life + b.arm + 0.4, data: run, update(e, w) {
      if (trap.gone && !run.fired) { e.t = e.life; return; }
      if (!run.armed) { if (e.t >= b.arm) { run.armed = true; sfx(w, 'blessing', ax, { vol: 0.15, pitch: 2.2 }); } else return; }
      if (run.fired) return;
      const hit = e.t > b.life + b.arm ? null : foesNear(w, p, ax, ay, b.trig)[0];
      if (hit) {
        run.fired = true; trap.gone = true;
        blast(w, p, ax, ay, b.r, b.dmg, b.burn, cs, run, false);
        w.hitstop && w.hitstop(0.06); w.fx.flashScreen && w.fx.flashScreen(cs[1], 0.15, 0.2);
        e.t = Math.max(e.t, e.life - 0.01);
      } else if (e.t > b.life + b.arm) { trap.gone = true; w.particles.burst('smoke', ax, ay - 6, 5, { r: 12 }); }
    }, ground(e, ctx, w) {   // a dirt mound with three dynamite tops and a blinking fuse (faint until armed)
      if (run.fired || trap.gone) return;
      const T = (w && w.time) || e.t, k = run.armed ? 1 : 0.45 + 0.4 * Math.min(1, e.t / b.arm), bl = 0.35 + 0.45 * Math.max(0, Math.sin(T * (run.armed ? 5 : 12)));
      ctx.save();
      ctx.fillStyle = rgba('#3a2a1e', 0.55 * k); ctx.beginPath(); ctx.ellipse(ax, ay, 26, 10, 0, 0, TAU); ctx.fill();
      for (let i = -1; i <= 1; i++) { ctx.fillStyle = rgba('#c81e1e', 0.95 * k); ctx.fillRect(ax + i * 8 - 3, ay - 12, 6, 10); ctx.fillStyle = rgba('#ffd23a', 0.9 * k); ctx.fillRect(ax + i * 8 - 3, ay - 8, 6, 2); }
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, ax + 4, ay - 16, 10, cs[1], bl * k); glow(ctx, ax, ay - 4, 30, cs[0], 0.2 * k);
      ctx.restore();
    } });
    return run;
  } },

  shamoke_ult: { cast(world, p, aim) {
    const b = S(p).ult, cs = LOOK[b.style] || LOOK.a;
    let ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * b.reach * 0.7, ay = aim && aim.y != null ? aim.y : p.y;
    { const d = Math.hypot(ax - p.x, ay - p.y); if (d > b.reach) { ax = p.x + (ax - p.x) * b.reach / d; ay = p.y + (ay - p.y) * b.reach / d; } }
    const near = foesNear(world, p, ax, ay, b.spread * 1.3);
    if (near.length) { ax = near.reduce((s, o) => s + o.x, 0) / near.length; ay = near.reduce((s, o) => s + o.y, 0) / near.length; }
    if (Math.abs(ax - p.x) > 4) p.facing = ax > p.x ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.5); p.poseF = 3; p.poseT = 0.5;
    floatLabel(world, p, 'RAINBOW BARRAGE', cs[2]); shout(p, 'barrage', 1, 1.8, true);
    const run = { sticks: b.n, landed: 0, hits: 0, burned: new Set() };
    for (let i = 0; i < b.n; i++) {
      const q = i * TAU / b.n + rng.next() * 0.6, d = i === 0 ? 0 : b.spread * (0.45 + 0.55 * rng.next()), tx = ax + Math.cos(q) * d, ty = ay + Math.sin(q) * d * 0.7, c = cs[i % cs.length];
      const look = [c, cs[(i + 1) % cs.length], cs[(i + 2) % cs.length]];
      spawnEffect(world, { x: p.x, y: p.y, life: i * b.gap + 0.01, end(e, w) {
        sfx(w, 'slash', p.x, { vol: 0.3, pitch: 1.2 });
        lob(w, p, tx, ty, b.flight, (w2) => { run.landed++; blast(w2, p, tx, ty, b.r, b.dmg, b.burn, look, run, true); }, 11, (ctx, x, y, s, t) => stick(ctx, x, y, s, t * 14, c, t));
      } });
    }
    return run;
  } },
};
