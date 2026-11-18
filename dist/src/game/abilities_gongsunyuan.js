// GONGSUN YUAN (C123, class shieldman, code SH; MyTeam Warlords 2026-10-24). Art = sword + shield soldier sh_soldier_m2 #10
// (install_gy_hero.py), his panda = pets/gy_panda_0..4 (assets/src/pets_tiger/gy_panda.txt). User kit: "สกิลบัฟเพิ่มพลังโจมตีกายและความเร็ว
// เคลื่อนที่ 15% อัลติ เพิ่มความเร็ว 10% สะท้อนการโจมตีกายภาพ 50% เพิ่มเลือด 1% ทุกๆ 2 วิ นาน 10 วิ สัตว์เลี้ยงเป็นหมีแพนด้า คอยช่วยโจมตีป้องกัน".
//   trait panda_guard  Bamboo, his giant panda (PupCompanion rules like Snowy): follows him, swipes foes near him, takes `share` of his
//                      damage, every swipeCd s a heavy SWIPE on the nearest foe within swipeR: a swipeStun s stun
//   basic              shield_basic (Sword Cut)
//   gongsunyuan_skill  White Horse Charge  for `dur` s: +atk PHYSICAL damage (combat.js _gyAtkUntil) and move speed +spd (player.js _gySpdUntil)
//   gongsunyuan_ult    Mirror Shield of Liaodong  every ally within r (him included) for `dur` s: move speed +spd, REFLECT `reflect` of the
//                      physical damage taken back to the attacker (combat.js _gyReflectUntil), heals `regen` of max HP every `every` s
// Looks (stats.skill.style, 3 to pick from, all glowing):
//   skill  a  Silver Steed    silver-white horse-spirit glow running beside him + white speed streaks
//          b  Frost Gale      icy blue wind spirals + snowflake motes
//          c  Golden Gallop   gold aura + gold hoof-print sparks
import { spawnEffect } from './entity.js';
import { heal } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { alliesOf } from './abilities_v51.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const STEED = {
  a: { main: '#e8f0ff', core: '#ffffff', alt: '#a8c8ff' },
  b: { main: '#6ad8ff', core: '#ffffff', alt: '#c8f4ff' },
  c: { main: '#ffc030', core: '#fff8d8', alt: '#ffe080' },
};
const MIRROR = { main: '#c8e0ff', core: '#ffffff', alt: '#8ab0ff' };

class PandaCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'gy_panda'; this.companionId = 'panda'; this.yipText = 'SWIPE!'; this.yipCd = 3;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.swipeCd; d.yipR = d.swipeR; d.yipStun = d.swipeStun;
    super.update(dt, world);
  }
}
COMPANION_KINDS.panda = (owner, def) => new PandaCompanion(owner, def);

export const ABILITIES_GONGSUNYUAN = {
  gongsunyuan_skill: { cast(world, p) {
    const b = S(p).skill, style = b.style || 'a', F = STEED[style] || STEED.a, h = p.height || 100;
    p._gyAtk = b.atk; p._gyAtkUntil = world.time + b.dur; p._gySpd = b.spd; p._gySpdUntil = world.time + b.dur;
    p.poseF = 2; p.poseT = 0.4;
    floatLabel(world, p, 'WHITE HORSE CHARGE', F.alt); shout(p, 'charge', 0.8, 1.4, true);
    world.fx.ring(p.x, p.y, 20, 200, F.main, 0.5, 10);
    world.particles.burst('spark', p.x, p.y - h * 0.6, 20, { colors: [F.core, F.main, F.alt], speed: 1.4 });
    sfx(world, 'buff', p.x, { vol: 0.7, pitch: 1.15 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e, w, dt) {
      if (gone(p) || !(p._gyAtkUntil > w.time)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (Math.random() < dt * (p.moving ? 30 : 10)) w.particles.emit('spark', p.x - (p.facing || 1) * 24, p.y - 10 - Math.random() * h * 0.8, { n: 1, colors: [F.core, F.main, F.alt] });
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 100, F.main, 0.6 * k);
      ctx.strokeStyle = rgba(F.alt, 0.9 * k); ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) { const a0 = t * 5 + i * TAU / 3; ctx.beginPath(); ctx.arc(0, 0, 50, a0, a0 + 1.1); ctx.stroke(); }
      if (style === 'c') for (let i = 0; i < 4; i++) { const q = ((t * 2 + i / 4) % 1); ctx.fillStyle = rgba(F.alt, (1 - q) * 0.9 * k); ctx.beginPath(); ctx.ellipse(-(p.facing || 1) * (30 + q * 70), (i % 2 ? 12 : -12), 9, 6, 0, 0, TAU); ctx.fill(); }   // hoof prints
      ctx.restore();
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y - h * 0.5, h, F.main, (0.45 + 0.12 * Math.sin(t * 9)) * k);
      // speed streaks trailing behind him
      ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) { const y = p.y - h * (0.2 + i * 0.17), q = (t * 3 + i * 0.37) % 1, x = p.x - (p.facing || 1) * (h * 0.4 + q * 60);
        ctx.strokeStyle = rgba(F.core, (1 - q) * 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (p.facing || 1) * 34, y); ctx.stroke(); }
      if (style === 'a') {   // a white horse-spirit head glowing over his shoulder
        const x = p.x - (p.facing || 1) * h * 0.3, y = p.y - h * 1.05;
        glow(ctx, x, y, 44, F.main, 0.7 * k);
        ctx.strokeStyle = rgba(F.core, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 14, y + 18); ctx.quadraticCurveTo(x - 6, y - 16, x + 16, y - 8); ctx.lineTo(x + 20, y + 2); ctx.stroke();
      } else if (style === 'b') {   // icy wind spirals
        for (let i = 0; i < 2; i++) { ctx.strokeStyle = rgba(i ? F.alt : F.main, 0.85 * k); ctx.lineWidth = 4; ctx.beginPath();
          for (let s2 = 0; s2 <= 14; s2++) { const u = s2 / 14, q = t * 4 + i * Math.PI + u * 5, x = p.x + Math.cos(q) * h * 0.42, y = p.y - u * h * 1.2; ctx[s2 ? 'lineTo' : 'moveTo'](x, y); } ctx.stroke(); }
      }
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, 220, { color: F.main, intensity: 0.45, glow: 0.3 }); } });
  } },

  gongsunyuan_ult: { cast(world, p) {
    const b = S(p).ult;
    p.poseF = 2; p.poseT = 0.5;
    floatLabel(world, p, 'MIRROR SHIELD OF LIAODONG', MIRROR.alt); shout(p, 'mirror', 1, 1.8, true);
    world.fx.ring(p.x, p.y, 20, b.r, MIRROR.main, 0.6, 10); world.fx.flashScreen('#e8f0ff', 0.15, 0.2);
    sfx(world, 'shield', p.x, { vol: 0.8, pitch: 1.1 }); sfx(world, 'buff', p.x, { vol: 0.6, pitch: 1 });
    const run = { allies: 0, healed: 0, reflected: 0 };
    for (const a of alliesOf(world)) {
      if (Math.hypot(a.x - p.x, a.y - p.y) > b.r) continue;
      run.allies++;
      a._gySpd2 = b.spd; a._gySpd2Until = world.time + b.dur; a._gyReflect = b.reflect; a._gyReflectUntil = world.time + b.dur; a._gyRun = run;
      spawnEffect(world, { x: a.x, y: a.y, life: b.dur, data: { acc: 0 }, update(e, w, dt) {
        if (gone(a) || !(a._gyReflectUntil > w.time)) { e.t = e.life; return; }
        e.x = a.x; e.y = a.y; e.data.acc += dt;
        while (e.data.acc >= b.every) { e.data.acc -= b.every; run.healed += heal(w, a, a.maxHp * b.regen, p) || 0; }
      }, top(e, ctx) {
        // a turning ring of mirror shards around each ally, flashing
        const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), ah = a.height || 100, cy = a.y - ah * 0.5, t = e.t;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(ctx, a.x, cy, ah * 0.75, MIRROR.main, 0.3 * k);
        for (let i = 0; i < 6; i++) {
          const q = t * 1.6 + i * TAU / 6, x = a.x + Math.cos(q) * ah * 0.55, y = cy + Math.sin(q) * ah * 0.3, front = Math.sin(q) > 0;
          ctx.fillStyle = rgba(front ? MIRROR.core : MIRROR.alt, (front ? 0.85 : 0.45) * k);
          ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 12); ctx.lineTo(x - 7, y); ctx.closePath(); ctx.fill();
          glow(ctx, x, y, 14, MIRROR.main, 0.6 * k * (0.6 + 0.4 * Math.sin(t * 12 + i)));
        }
        ctx.restore();
      }, lights(e, L) { L.add(a.x, a.y - 50, 170, { color: MIRROR.main, intensity: 0.4, glow: 0.3 }); } });
    }
    return run;
  } },
};
