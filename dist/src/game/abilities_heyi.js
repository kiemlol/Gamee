// HE YI (C140, class shieldman, code SH; MyTeam Warlords 2026-10-24). Art = sword + shield soldier sh_soldier_m2 #3 (install_hy_hero.py),
// his boar = pets/heyi_boar_0..4 (assets/src/pets_tiger/heyi_boar.txt). User kit: "สกิลปาโล่ทะลวงพุ่งใส่หลายตัว มีโอกาส stun ให้เป็นเรืองแสงสีเหลือง
// อัลติบัฟเพิ่มความเร็ว/เพิ่มพลังป้องกันกายภาพ 15% เพิ่มเลือด 1% ทุกๆ 2 วิ ระยะเวลาสกิล 10 วิ สัตว์เลี้ยงหมูป่า คอยช่วยโจมตีและป้องกัน".
//   trait wild_boar  Tusker, his wild boar (PupCompanion rules like Snowy): follows him, gores foes near him, takes `share` of his damage,
//                    every chargeCd s CHARGES the nearest foe within chargeR: a chargeStun s stun.
//   basic            shield_basic (Sword Cut)
//   heyi_skill       Piercing Shield  he hurls his shield straight along the aim (range, speed): it passes THROUGH every foe on the line
//                    (once each): base + perDef x DEF (flatPower) and a `stun` chance of a stunDur s stun - a glowing YELLOW comet
//   heyi_ult         Rebel Rally      every ally for `dur` s: move speed +spd, physical DEF +def (combat.js _hyDefUntil / _hyDef,
//                    player.js _hySpdUntil / _hySpd) and heals `regen` of max HP every `every` s
// Looks (stats.skill.style, 3 to pick from, all glowing yellow):
//   skill  a  Sun Comet      gold-yellow comet with a sun sigil on the shield
//          b  Thunder Disc   yellow with crackling lightning arcs along the trail
//          c  Amber Blaze    yellow-orange flame trail with embers
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, heal, areaFoe } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';
import { defOf } from './abilities_shield_job.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const COMET = {
  a: { main: '#ffd23a', core: '#fffbe0', alt: '#ffe98a' },
  b: { main: '#ffe23a', core: '#ffffff', alt: '#fff6a0' },
  c: { main: '#ffb020', core: '#fff4d0', alt: '#ff8a2a' },
};
const RALLY = { main: '#ffd23a', core: '#ffffff', alt: '#fff0a0' };
/** Piercing Shield damage before crits: base + perDef x his DEF. */
export function pierceDamage(p) { const b = S(p).skill; return b.base + b.perDef * defOf(p); }

// ---------------------------------------------------------------- Tusker, the wild boar (trait wild_boar)
class BoarCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'heyi_boar'; this.companionId = 'boar'; this.yipText = 'CHARGE!'; this.yipCd = 3;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.chargeCd; d.yipR = d.chargeR; d.yipStun = d.chargeStun;
    super.update(dt, world);
  }
}
COMPANION_KINDS.boar = (owner, def) => new BoarCompanion(owner, def);

export const ABILITIES_HEYI = {
  heyi_skill: { cast(world, p, aim) {
    const b = S(p).skill, style = b.style || 'a', F = COMET[style] || COMET.a;
    const a = aim.angle != null ? aim.angle : (p.facing > 0 ? 0 : Math.PI), ca = Math.cos(a), sa = Math.sin(a);
    if (Math.abs(ca) > 0.15) p.facing = ca > 0 ? 1 : -1;
    p.casting = Math.max(p.casting || 0, 0.2); p.poseF = 3; p.poseT = 0.35;
    floatLabel(world, p, 'PIERCING SHIELD', F.alt); shout(p, 'pierce', 0.8, 1.4, true);
    const m = handPos(p, a), x0 = m.x, y0 = m.y, life = b.range / b.speed;
    sfx(world, 'dash', p.x, { pitch: 1.1 }); sfx(world, 'slash', p.x, { pitch: 0.7, vol: 0.7 });
    const run = { hits: 0, stunned: 0, dmg: pierceDamage(p) }, hit = new Set();
    return spawnEffect(world, { x: x0, y: y0, life: life + 0.35, topLayer: true, run, data: { d: 0, trail: [] }, update(e, w, dt) {
      const D = e.data;
      if (e.t > life) return;
      D.d = Math.min(b.range, D.d + b.speed * dt);
      const x = x0 + ca * D.d, y = y0 + sa * D.d;
      e.x = x; e.y = y; D.trail.push([x, y]); if (D.trail.length > 16) D.trail.shift();
      for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {
        if (hit.has(t) || Math.hypot(t.x - x, t.y - y) > b.hitR + (t.r || 0)) continue;
        hit.add(t); run.hits++;
        dealDamage(w, t, run.dmg, { source: p, kind: 'phys', isSkill: true, flatPower: true, knockback: b.knockback, kx: ca, ky: sa, color: F.main, aoe: true });
        if (rng.chance(b.stun)) { applyStatus(t, { stun: b.stunDur, source: p }); run.stunned++; floatLabel(w, t, 'STUN', F.alt); }
        impactFx(w, t.x, hy(t), F.main, 1);
        w.particles.burst('spark', t.x, hy(t), 10, { colors: [F.core, F.main, F.alt], speed: 1.4 });
        w.shake(3, 0.08); sfx(w, 'hit_heavy', t.x, { vol: 0.45, pitch: 1.2 });
      }
      if (style === 'c' && Math.random() < dt * 40) w.particles.emit('ember', x, y - 30, { n: 1 });
      if (Math.random() < dt * 30) w.particles.emit('spark', x, y - 30, { n: 1, colors: [F.core, F.main] });
    }, top(e, ctx) {
      const D = e.data, k = e.t <= life ? 1 : Math.max(0, 1 - (e.t - life) / 0.35);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      // the glowing comet trail
      for (let i = 1; i < D.trail.length; i++) {
        const [ax, ay] = D.trail[i - 1], [bx, by] = D.trail[i], u = i / D.trail.length;
        ctx.strokeStyle = rgba(F.main, 0.55 * u * k); ctx.lineWidth = 34 * u; ctx.beginPath(); ctx.moveTo(ax, ay - 30); ctx.lineTo(bx, by - 30); ctx.stroke();
        ctx.strokeStyle = rgba(F.core, 0.9 * u * k); ctx.lineWidth = 8 * u; ctx.beginPath(); ctx.moveTo(ax, ay - 30); ctx.lineTo(bx, by - 30); ctx.stroke();
      }
      const [x, y] = D.trail.length ? D.trail[D.trail.length - 1] : [x0, y0];
      if (style === 'b') {   // crackling lightning along the trail
        ctx.strokeStyle = rgba(F.core, 0.95 * k); ctx.lineWidth = 2.5;
        for (let j = 0; j < 3; j++) { let px = x, py = y - 30; ctx.beginPath(); ctx.moveTo(px, py);
          for (let s = 0; s < 5; s++) { px -= ca * 22 + Math.sin(e.t * 60 + j * 3 + s) * 6; py -= sa * 22 + Math.cos(e.t * 50 + j * 5 + s * 2) * 12; ctx.lineTo(px, py); } ctx.stroke(); }
      }
      glow(ctx, x, y - 30, 80, F.main, 0.85 * k); glow(ctx, x, y - 30, 34, F.core, 0.95 * k);
      ctx.restore();
      // the spinning shield (octagon with the eye sigil)
      ctx.save(); ctx.translate(x, y - 30); ctx.rotate(e.t * 22); ctx.globalAlpha = k;
      ctx.fillStyle = '#3a2a14'; ctx.strokeStyle = F.main; ctx.lineWidth = 4;
      ctx.beginPath(); for (let i = 0; i <= 8; i++) { const q = i * TAU / 8 + TAU / 16; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(q) * 22, Math.sin(q) * 22); } ctx.fill(); ctx.stroke();
      ctx.fillStyle = F.main; ctx.beginPath(); ctx.ellipse(0, 0, 12, 6, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3a2a14'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, TAU); ctx.fill();
      ctx.restore();
    }, lights(e, L) { const D = e.data; if (e.t <= life && D.trail.length) { const [x, y] = D.trail[D.trail.length - 1]; L.add(x, y - 30, 220, { color: F.main, intensity: 0.7, glow: 0.4 }); } } });
  } },

  heyi_ult: { cast(world, p) {
    const b = S(p).ult;
    p.poseF = 2; p.poseT = 0.5;
    floatLabel(world, p, 'REBEL RALLY', RALLY.alt); shout(p, 'rally', 1, 1.8, true);
    world.fx.ring(p.x, p.y, 20, 360, RALLY.main, 0.6, 10); world.fx.flashScreen('#fff2a0', 0.15, 0.2);
    sfx(world, 'buff', p.x, { vol: 0.8, pitch: 1 });
    const run = { allies: 0, healed: 0 };
    for (const a of alliesOf(world)) {
      run.allies++;
      a._hySpd = b.spd; a._hySpdUntil = world.time + b.dur; a._hyDef = b.def; a._hyDefUntil = world.time + b.dur;
      spawnEffect(world, { x: a.x, y: a.y, life: b.dur, data: { acc: 0 }, update(e, w, dt) {
        if (gone(a) || !(a._hyDefUntil > w.time)) { e.t = e.life; return; }
        e.x = a.x; e.y = a.y; e.data.acc += dt;
        while (e.data.acc >= b.every) { e.data.acc -= b.every; run.healed += heal(w, a, a.maxHp * b.regen, p) || 0; }
        if (a.moving && Math.random() < dt * 18) w.particles.emit('spark', a.x - (a.facing || 1) * 20, a.y - 20 - Math.random() * 40, { n: 1, colors: [RALLY.core, RALLY.main] });   // speed streaks
      }, ground(e, ctx) {
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(a.x, a.y + 2); ctx.scale(1, SQ);
        glow(ctx, 0, 0, 80, RALLY.main, 0.5 * k);
        ctx.strokeStyle = rgba(RALLY.alt, 0.9 * k); ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) { const a0 = e.t * 4 + i * TAU / 3; ctx.beginPath(); ctx.arc(0, 0, 46, a0, a0 + 1.2); ctx.stroke(); }   // spinning speed arcs
        ctx.restore();
      }, top(e, ctx) {
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), h = a.height || 100;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, a.x, a.y - h * 0.5, h * 0.7, RALLY.main, 0.3 * k);
        const y = a.y - h * 1.15 + Math.sin(e.t * 3) * 3;   // a yellow headband ribbon sigil over each ally
        ctx.strokeStyle = rgba(RALLY.main, 0.9 * k); ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x - 16, y); ctx.lineTo(a.x + 16, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(a.x - 16, y); ctx.quadraticCurveTo(a.x - 26, y + 8 + Math.sin(e.t * 8) * 4, a.x - 30, y + 16); ctx.stroke();
        glow(ctx, a.x, y, 22, RALLY.core, 0.7 * k);
        ctx.restore();
      } });
    }
    return run;
  } },
};
