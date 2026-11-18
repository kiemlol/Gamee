// YUAN XI (C116, class shieldman, code SH; MyTeam Warlords 2026-10-24). Art = sword + shield soldier sh_soldier_m2 #8 (install_yx_hero.py),
// his hedgehog = pets/yx_hedgehog_0..4 (assets/src/pets_tiger/yx_hedgehog.txt). User kit: "สกิลเพิ่มความเร็วในการโจมตี 20% เพิ่มเลือด 1%
// ทุกๆ 2 วิ นาน 10 วิ อัลติ เพิ่มพลังโจมตี 15% เพิ่ม Critical+10 block+10 สัตว์เลี้ยงเม่น คอยช่วยโจมตีป้องกัน".
//   trait hedgehog   Bristle, his hedgehog (PupCompanion rules like Snowy): follows him, rolls into foes near him, takes `share` of his
//                    damage, every rollCd s ROLLS into the nearest foe within rollR: a rollStun s stun
//   basic            shield_basic (Sword Cut)
//   yuanxi_skill     River Tempo    for `dur` s: basic attacks `aspd` faster (player.js _yxAspdUntil) and heals `regen` of max HP every `every` s
//   yuanxi_ult       Wu Marine Fury for `dur` s: +atk PHYSICAL damage (combat.js _yxAtkUntil), +crit Critical % (combat.js crit roll) and
//                    +block % chance to block a hit completely (combat.js _yxBlock)
// Looks (stats.skill.style, 3 to pick from, all glowing):
//   skill  a  Tide Rush      teal water rings + spray around his sword arm
//          b  Wave Drum      red-orange drum-beat shock rings
//          c  Coral Spark    pink-gold sparkles + bubbles
import { spawnEffect } from './entity.js';
import { heal } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const TEMPO = {
  a: { main: '#3ad8d0', core: '#f0ffff', alt: '#a8f4ff' },
  b: { main: '#ff6a3a', core: '#fff0e0', alt: '#ffb060' },
  c: { main: '#ff8ac0', core: '#fff8f0', alt: '#ffd860' },
};
const FURY = { main: '#ff3a3a', core: '#fff0d0', alt: '#ffd040', steel: '#c8e0ff' };

class HedgehogCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'yx_hedgehog'; this.companionId = 'hedgehog'; this.yipText = 'ROLL!'; this.yipCd = 3;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.rollCd; d.yipR = d.rollR; d.yipStun = d.rollStun;
    super.update(dt, world);
  }
}
COMPANION_KINDS.hedgehog = (owner, def) => new HedgehogCompanion(owner, def);

export const ABILITIES_YUANXI = {
  yuanxi_skill: { cast(world, p) {
    const b = S(p).skill, style = b.style || 'a', F = TEMPO[style] || TEMPO.a, h = p.height || 100;
    p._yxAspd = b.aspd; p._yxAspdUntil = world.time + b.dur;
    p.poseF = 2; p.poseT = 0.4;
    floatLabel(world, p, 'RIVER TEMPO', F.alt); shout(p, 'tempo', 0.8, 1.4, true);
    world.fx.ring(p.x, p.y, 20, 200, F.main, 0.5, 10);
    world.particles.burst('spark', p.x, p.y - h * 0.6, 20, { colors: [F.core, F.main, F.alt], speed: 1.4 });
    sfx(world, 'buff', p.x, { vol: 0.7, pitch: 1.2 });
    const run = { healed: 0 };
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { acc: 0 }, update(e, w, dt) {
      if (gone(p) || !(p._yxAspdUntil > w.time)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y; e.data.acc += dt;
      while (e.data.acc >= b.every) { e.data.acc -= b.every; run.healed += heal(w, p, p.maxHp * b.regen, p) || 0; }
      if (Math.random() < dt * 14) w.particles.emit('spark', p.x + (Math.random() - 0.5) * h * 0.6, p.y - Math.random() * h, { n: 1, colors: [F.core, F.main, F.alt] });
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 100, F.main, 0.6 * k);
      ctx.strokeStyle = rgba(F.alt, 0.9 * k); ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) { const r = ((t * (style === 'b' ? 1.6 : 0.9) + i / 3) % 1) * 80 + 20; ctx.globalAlpha = Math.max(0, 1 - r / 100); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }   // ripples / drum beats
      ctx.restore();
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y - h * 0.5, h, F.main, (0.45 + 0.15 * Math.sin(t * 12)) * k);
      // fast spinning arcs around the sword arm (attack speed)
      const ax = p.x + (p.facing || 1) * h * 0.25, ay = p.y - h * 0.45;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const a0 = t * 14 + i * TAU / 3; ctx.strokeStyle = rgba(i ? F.alt : F.core, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ax, ay, 26, a0, a0 + 1.2); ctx.stroke(); }
      glow(ctx, ax, ay, 30, F.main, 0.6 * k);
      for (let i = 0; i < 8; i++) {   // rising spray / sparks / bubbles
        const q = (t * 1.2 + i / 8) % 1, x = p.x + Math.sin(i * 2.3 + t * 3) * h * 0.4, y = p.y - q * h * 1.2;
        if (style === 'c') { ctx.strokeStyle = rgba(F.core, Math.sin(q * Math.PI) * k); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 5 * (1 - q) + 2, 0, TAU); ctx.stroke(); }
        glow(ctx, x, y, 7 * (1 - q) + 3, i % 2 ? F.alt : F.main, Math.sin(q * Math.PI) * k);
      }
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, 220, { color: F.main, intensity: 0.45, glow: 0.3 }); } });
    return run;
  } },

  yuanxi_ult: { cast(world, p) {
    const b = S(p).ult, h = p.height || 100, F = FURY;
    p._yxAtk = b.atk; p._yxAtkUntil = world.time + b.dur; p._yxCrit = b.crit; p._yxBlock = b.block; p._yxBlockUntil = world.time + b.dur;
    p.poseF = 3; p.poseT = 0.5;
    floatLabel(world, p, 'WU MARINE FURY', F.alt); shout(p, 'fury', 1, 1.6, true);
    world.fx.ring(p.x, p.y, 20, 260, F.main, 0.55, 12); world.fx.flashScreen('#ff8a6a', 0.15, 0.2); world.shake(5, 0.2);
    world.particles.burst('spark', p.x, p.y - h * 0.6, 30, { colors: [F.core, F.main, F.alt], speed: 1.8 });
    sfx(world, 'buff', p.x, { vol: 0.8, pitch: 0.7 }); sfx(world, 'shield', p.x, { vol: 0.6, pitch: 1.2 });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e, w, dt) {
      if (gone(p) || !(p._yxAtkUntil > w.time)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (Math.random() < dt * 16) w.particles.emit('ember', p.x + (Math.random() - 0.5) * h * 0.6, p.y - Math.random() * h, { n: 1 });
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 120, F.main, 0.65 * k);
      ctx.strokeStyle = rgba(F.alt, 0.9 * k); ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) { const a0 = t * 2 + i * TAU / 6; ctx.beginPath(); ctx.arc(0, 0, 60, a0, a0 + 0.7); ctx.stroke(); }
      ctx.restore();
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y - h * 0.5, h * 1.15, F.main, (0.5 + 0.15 * Math.sin(t * 10)) * k);
      for (let i = 0; i < 3; i++) { const q = (t * 2.2 + i / 3) % 1, x = p.x + Math.sin(t * 6 + i * 2.1) * h * 0.25;
        glow(ctx, x, p.y - h * (0.2 + q * 0.95), h * 0.33 * (1 - q * 0.6), i % 2 ? F.alt : F.main, 0.55 * Math.sin(q * Math.PI) * k); }   // battle flames
      // a glowing steel shield sigil in front (block) and a crit star over his head
      const sx = p.x + (p.facing || 1) * h * 0.45, sy = p.y - h * 0.5;
      ctx.strokeStyle = rgba(F.steel, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(sx, sy, 14, 24, 0, 0, TAU); ctx.stroke();
      glow(ctx, sx, sy, 34, F.steel, 0.5 * k);
      const cy = p.y - h * 1.2 + Math.sin(t * 4) * 3;
      ctx.fillStyle = rgba(F.alt, 0.95 * k); ctx.beginPath();
      for (let i = 0; i < 10; i++) { const q = i * TAU / 10 - Math.PI / 2 + t, r = i % 2 ? 6 : 15; ctx[i ? 'lineTo' : 'moveTo'](p.x + Math.cos(q) * r, cy + Math.sin(q) * r); }
      ctx.closePath(); ctx.fill(); glow(ctx, p.x, cy, 30, F.alt, 0.7 * k);
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, 260, { color: F.main, intensity: 0.55, glow: 0.35, flicker: 0.2 }); } });
  } },
};
