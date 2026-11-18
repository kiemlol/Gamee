// DONG MIN (C108, class shieldman, code SH; MyTeam Warlords 2026-10-24). Art = sword + shield soldier sh_soldier_m #6 (install_dm_hero.py).
// User kit: "สกิลบัฟ เพิ่มพลังป้องกันกายภาพ 35% แต่ตัวที่ได้บัฟจะ speed-80% อัลติ ปักธงสู้เพิ่มเลือด 1% ทุกๆ 2 วิ สกิลอยู่นาน 10 วิ
// สะท้อนความเสียหายกายภาพ 25% เพิ่มพลังป้องกัน Armor+30% M.Def+30%".
//   basic          shield_basic (Sword Cut), his own basic stats
//   dongmin_skill  Tortoise Formation  every ally within r (him included) for `dur` s: +def PHYSICAL DEF (combat.js _dmDefUntil /
//                                     _dmDef) but moves at speedMul of their speed (player.js _dmSlowUntil / _dmSpeedMul)
//   dongmin_ult    War Banner of Wei  he plants a war banner at his feet for `dur` s; allies inside r (refreshed every frame):
//                                     Armor +armor and M.Def +mdef (combat.js _dmFlagUntil), REFLECT `reflect` of the physical damage
//                                     they take back to the attacker, and heal `regen` of max HP every `every` s
// Looks (stats.skill.style, 3 to pick from; the ult keeps the blue Wei banner):
//   skill  a  Iron Tortoise   a steel-blue hexagon shell over each ally
//          b  Jade Wall       jade-green shield wall rings
//          c  Bronze Bastion  a gold-bronze dome with rivets of light
import { spawnEffect } from './entity.js';
import { assets } from '../core/assets.js';
import { heal } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

// ---------------------------------------------------------------- Ironshell, his armoured tortoise (trait iron_tortoise, user 2026-10-24: "อย่าลืมสัตว์เลี้ยงของ เจียวขิมและตั้งห้องด้วย";
// the pet replaces one passive). PupCompanion rules like Snowy: follows him, attacks foes near him, takes `share` of his damage and every
// snapCd s SNAPS at the nearest foe within snapR: a snapStun s stun. Art = pets/dm_tortoise_0..4 (assets/src/pets_tiger).
class TortoiseCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'dm_tortoise'; this.companionId = 'tortoise'; this.yipText = 'SNAP!'; this.yipCd = 3;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.snapCd; d.yipR = d.snapR; d.yipStun = d.snapStun;
    super.update(dt, world);
  }
}
COMPANION_KINDS.tortoise = (owner, def) => new TortoiseCompanion(owner, def);


const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const SHELL = {
  a: { main: '#6aa8ff', core: '#ffffff', alt: '#c8e0ff' },
  b: { main: '#3ad88a', core: '#f0fff8', alt: '#a8ffd8' },
  c: { main: '#ffb030', core: '#fff8d8', alt: '#ffe080' },
};
const FLAG = { main: '#3a6ad8', core: '#ffffff', alt: '#ffd23a', cloth: '#1e3a8a' };

export const ABILITIES_DONGMIN = {
  dongmin_skill: { cast(world, p) {
    const b = S(p).skill, style = b.style || 'a', F = SHELL[style] || SHELL.a;
    p.poseF = 2; p.poseT = 0.4;
    floatLabel(world, p, 'TORTOISE FORMATION', F.alt); shout(p, 'tortoise', 0.8, 1.4, true);
    world.fx.ring(p.x, p.y, 20, b.r, F.main, 0.5, 10);
    sfx(world, 'shield', p.x, { vol: 0.7, pitch: 0.7 });
    const run = { allies: 0 };
    for (const a of alliesOf(world)) {
      if (Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      run.allies++;
      a._dmDef = b.def; a._dmDefUntil = world.time + b.dur;
      a._dmSpeedMul = b.speedMul; a._dmSlowUntil = world.time + b.dur;
      spawnEffect(world, { x: a.x, y: a.y, life: b.dur, update(e, w) { if (gone(a) || !(a._dmDefUntil > w.time)) { e.t = e.life; return; } e.x = a.x; e.y = a.y; },
        top(e, ctx) {
          const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), h = a.height || 100, cy = a.y - h * 0.5, t = e.t;
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          glow(ctx, a.x, cy, h * 0.8, F.main, 0.35 * k);
          ctx.strokeStyle = rgba(F.alt, 0.85 * k); ctx.lineWidth = 3;
          if (style === 'a') {   // hexagon shell plates
            for (let i = 0; i < 7; i++) {
              const q = i === 0 ? null : (i - 1) * TAU / 6, x = a.x + (q == null ? 0 : Math.cos(q) * h * 0.36), y = cy + (q == null ? 0 : Math.sin(q) * h * 0.42);
              ctx.beginPath(); for (let j = 0; j <= 6; j++) { const r = j * TAU / 6, px = x + Math.cos(r) * h * 0.18, py = y + Math.sin(r) * h * 0.18; ctx[j ? 'lineTo' : 'moveTo'](px, py); } ctx.stroke();
            }
          } else if (style === 'b') {   // jade wall rings
            for (let i = 0; i < 3; i++) { const r = h * (0.45 + 0.12 * Math.sin(t * 3 + i)); ctx.beginPath(); ctx.ellipse(a.x, cy, r, r * 1.2, 0, 0, TAU); ctx.stroke(); }
          } else {   // bronze dome with rivets of light
            ctx.beginPath(); ctx.ellipse(a.x, cy, h * 0.55, h * 0.7, 0, Math.PI, 0); ctx.stroke();
            for (let i = 0; i < 7; i++) { const q = Math.PI + i * Math.PI / 6; glow(ctx, a.x + Math.cos(q) * h * 0.55, cy + Math.sin(q) * h * 0.7, 8, F.core, 0.9 * k); }
          }
          ctx.restore();
        } });
    }
    return run;
  } },

  dongmin_ult: { cast(world, p) {
    const b = S(p).ult, fx = p.x - (p.facing || 1) * 55, fy = p.y - 6;   // planted just behind him
    p.casting = Math.max(p.casting || 0, 0.35); p.poseF = 3; p.poseT = 0.5;
    floatLabel(world, p, 'WAR BANNER OF WEI', FLAG.alt); shout(p, 'banner', 1, 1.8, true);
    world.fx.ring(fx, fy, 20, b.r, FLAG.alt, 0.6, 10); world.shake(6, 0.2);
    world.particles.burst('dust', fx, fy, 16, { r: 40 });
    sfx(world, 'hit_heavy', fx, { vol: 0.8, pitch: 0.6 }); sfx(world, 'buff', fx, { vol: 0.6, pitch: 0.8 });
    const run = { healed: 0, inside: 0 };
    return spawnEffect(world, { x: fx, y: fy, life: b.dur + 0.6, run, data: { acc: 0 }, update(e, w, dt) {
      if (e.t > b.dur) return;
      const inside = alliesOf(w).filter((a) => Math.hypot(a.x - fx, (a.y - fy) / SQ) <= b.r);
      run.inside = inside.length;
      for (const a of inside) { a._dmFlagUntil = w.time + 0.2; a._dmArmor = b.armor; a._dmMdef = b.mdef; a._dmReflect = b.reflect; }
      e.data.acc += dt;
      while (e.data.acc >= b.every) {
        e.data.acc -= b.every;
        for (const a of inside) { run.healed += heal(w, a, a.maxHp * b.regen, p) || 0; w.particles.burst('holy', a.x, a.y - (a.height || 100) * 0.6, 5, { r: 18, colors: ['#ffffff', '#9aff9a', FLAG.alt] }); }
      }
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur + 0.6 - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(fx, fy); ctx.scale(1, SQ);
      const g = ctx.createRadialGradient(0, 0, b.r * 0.2, 0, 0, b.r);
      g.addColorStop(0, rgba(FLAG.main, 0.28 * k)); g.addColorStop(1, rgba(FLAG.main, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba(FLAG.alt, 0.85 * k); ctx.lineWidth = 4; ctx.setLineDash([24, 14]); ctx.lineDashOffset = -t * 40;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }, render(e, ctx) {
      // the banner (user 2026-10-28 picked design 2: a navy Wei battle flag with a silver tortoise-shell shield and a gold tiger-head
      // pole, skills/dongmin_banner cut from assets/src/c108_dongmin_flags/dm_flag_2.png): it rises out of the ground, then sways in the wind
      const k = Math.min(1, e.t * 4) * Math.min(1, (b.dur + 0.6 - e.t) * 2), t = e.t, up = Math.min(1, e.t / 0.25), H = 240;
      const img = assets.img('skills/dongmin_banner');
      ctx.save(); ctx.globalAlpha = k; ctx.translate(fx, fy);
      ctx.transform(1, 0, Math.sin(t * 2.2) * 0.035, 1, 0, 0);   // a gentle sway from the base
      ctx.scale(1, up);
      if (img && img.width) {
        drawSprite(ctx, 'skills/dongmin_banner', 0, 0, { raw: true, scale: H / img.height, ax: 0.094, ay: 1 });
        if (up >= 1) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, H * 0.25, -H * 0.62, 46, FLAG.main, (0.35 + 0.15 * Math.sin(t * 4)) * k); }
      } else { ctx.strokeStyle = '#4a3014'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -H); ctx.stroke(); }
      ctx.restore();
    }, lights(e, L) { if (e.t < b.dur) L.add(fx, fy - 120, b.r * 1.2, { color: FLAG.main, intensity: 0.4, glow: 0.3 }); } });
  } },
};
