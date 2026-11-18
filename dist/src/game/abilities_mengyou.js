// MENG YOU (C127, class shieldman, code SH; MyTeam Warlords 2026-10-24). Art = sword + shield soldier sh_soldier_m2 #9 (install_mengyou_hero.py),
// his red panda = pets/yx_redpanda_0..4 (assets/src/pets_tiger/yx_redpanda.txt). User kit: "สกิล บัฟเพิ่มพลังโจมตีเวทและป้องกันเวท 20%
// เพิ่มเลือด 1% ทุกๆ 2 วิ นาน 10 วิ อัลติ กระโดดโจมตีลงพื้น และหมุนโล่ฟาด มีโอกาส stun 20% สัตว์เลี้ยงเป็นแพนด้าแดงช่วยสู้".
//   trait red_panda  Ember, his red panda (PupCompanion rules like Snowy): follows him, claws foes near him, takes `share` of his
//                    damage, every hissCd s HISSES at the nearest foe within hissR: a hissStun s stun
//   basic            shield_basic (Sword Cut)
//   mengyou_skill     Spirit Totem   for `dur` s: +matk MAGIC damage dealt (combat.js _yxMatkUntil) and +mdef M.DEF (combat.js _yxMdefUntil),
//                    heals `regen` of max HP every `every` s
//   mengyou_ult       Elephant Stomp  he LEAPS to the aim point (<= reach, `leap` s in the air), slams the ground (slamDmg + perDef x DEF
//                    to every foe within slamR), then SPINS his shield `spins` times (spinDmg + perDef x DEF each, r spinR); every foe hit
//                    has a `stun` chance of a stunDur s stun (rolled once per foe per cast)
// Looks (stats.skill.style, 3 to pick from, all glowing):
//   skill  a  Spirit Flame   tribal orange-red flame totem with glowing face-paint stripes
//          b  Jungle Moon    jade-green leaves + a pale moon halo
//          c  Sky Feather    gold-white feathers spiralling up
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, heal, areaFoe } from './combat.js';
import { rng } from '../core/math.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel } from './abilities_fx.js';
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
const TOTEM = {
  a: { main: '#ff7a2a', core: '#fff0d0', alt: '#ffc040' },
  b: { main: '#3ad88a', core: '#f0fff8', alt: '#d8f0ff' },
  c: { main: '#ffd860', core: '#ffffff', alt: '#fff4c0' },
};
const STOMP = { main: '#ff9a3a', core: '#fff4e0', alt: '#ffd060' };

class RedPandaCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'yx_redpanda'; this.companionId = 'redpanda'; this.yipText = 'HISS!'; this.yipCd = 3;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.hissCd; d.yipR = d.hissR; d.yipStun = d.hissStun;
    super.update(dt, world);
  }
}
COMPANION_KINDS.redpanda = (owner, def) => new RedPandaCompanion(owner, def);

export const ABILITIES_MENGYOU = {
  mengyou_skill: { cast(world, p) {
    const b = S(p).skill, style = b.style || 'a', F = TOTEM[style] || TOTEM.a, h = p.height || 100;
    p._yxMatk = b.matk; p._yxMatkUntil = world.time + b.dur; p._yxMdef = b.mdef; p._yxMdefUntil = world.time + b.dur;
    p.poseF = 2; p.poseT = 0.4;
    floatLabel(world, p, 'SPIRIT TOTEM', F.alt); shout(p, 'totem', 0.8, 1.4, true);
    world.fx.ring(p.x, p.y, 20, 200, F.main, 0.5, 10);
    world.particles.burst('spark', p.x, p.y - h * 0.6, 20, { colors: [F.core, F.main, F.alt], speed: 1.3 });
    sfx(world, 'buff', p.x, { vol: 0.7, pitch: 0.75 });
    const run = { healed: 0 };
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, data: { acc: 0 }, update(e, w, dt) {
      if (gone(p) || !(p._yxMatkUntil > w.time)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y; e.data.acc += dt;
      while (e.data.acc >= b.every) { e.data.acc -= b.every; run.healed += heal(w, p, p.maxHp * b.regen, p) || 0; }
      if (Math.random() < dt * 12) w.particles.emit(style === 'a' ? 'ember' : 'spark', p.x + (Math.random() - 0.5) * h * 0.6, p.y - Math.random() * h, { n: 1, colors: [F.core, F.main, F.alt] });
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 105, F.main, 0.6 * k);
      ctx.strokeStyle = rgba(F.alt, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 54, 0, TAU); ctx.stroke();
      for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + t * 0.6; ctx.beginPath(); ctx.moveTo(Math.cos(q) * 58, Math.sin(q) * 58); ctx.lineTo(Math.cos(q + 0.2) * 74, Math.sin(q + 0.2) * 74); ctx.stroke(); }   // tribal rays
      ctx.restore();
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y - h * 0.5, h * 1.05, F.main, (0.48 + 0.12 * Math.sin(t * 7)) * k);
      // a glowing spirit totem mask floating above him
      const y = p.y - h * 1.2 + Math.sin(t * 2.5) * 4;
      glow(ctx, p.x, y, 40, F.main, 0.8 * k); glow(ctx, p.x, y, 16, F.core, 0.9 * k);
      ctx.strokeStyle = rgba(F.core, 0.95 * k); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, y, 16, 20, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x - 9, y - 5); ctx.lineTo(p.x - 3, y - 5); ctx.moveTo(p.x + 3, y - 5); ctx.lineTo(p.x + 9, y - 5); ctx.moveTo(p.x - 6, y + 7); ctx.lineTo(p.x + 6, y + 7); ctx.stroke();
      for (let i = 0; i < 10; i++) {   // rising motes: flames / leaves / feathers
        const q = (t * 0.9 + i / 10) % 1, x = p.x + Math.sin(i * 2.1 + t * 2) * h * 0.45, yy = p.y - q * h * 1.25;
        if (style === 'c') { ctx.strokeStyle = rgba(F.alt, Math.sin(q * Math.PI) * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + 6, yy - 12); ctx.stroke(); }
        else if (style === 'b') { ctx.fillStyle = rgba(F.main, 0.9 * Math.sin(q * Math.PI) * k); ctx.beginPath(); ctx.ellipse(x, yy, 6, 3, t * 2 + i, 0, TAU); ctx.fill(); }
        glow(ctx, x, yy, 8 * (1 - q) + 3, i % 2 ? F.alt : F.main, Math.sin(q * Math.PI) * k);
      }
      if (style === 'b') { ctx.strokeStyle = rgba(F.alt, 0.85 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, y, 28, 0.5, Math.PI * 1.5); ctx.stroke(); }   // moon halo
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, 230, { color: F.main, intensity: 0.45, glow: 0.3 }); } });
    return run;
  } },

  mengyou_ult: { cast(world, p, aim) {
    const b = S(p).ult, h = p.height || 100, F = STOMP;
    let tx = aim.x != null ? aim.x : p.x + p.facing * 250, ty = aim.y != null ? aim.y : p.y;
    const dx = tx - p.x, dy = ty - p.y, dl = Math.hypot(dx, dy);
    if (dl > b.reach) { tx = p.x + dx / dl * b.reach; ty = p.y + dy / dl * b.reach; }
    if (world.clampPoint) { const c = world.clampPoint(tx, ty); if (c) { tx = c.x; ty = c.y; } }
    if (Math.abs(dx) > 10) p.facing = dx > 0 ? 1 : -1;
    floatLabel(world, p, 'ELEPHANT STOMP', F.alt); shout(p, 'stomp', 1, 1.6, true);
    const x0 = p.x, y0 = p.y, total = b.leap + b.spins * b.spinGap + 0.2;
    p.casting = Math.max(p.casting || 0, total); p.poseF = 3; p.poseT = total; p.invuln = Math.max(p.invuln || 0, b.leap);
    sfx(world, 'dash', p.x, { pitch: 0.7 });
    const run = { slamHits: 0, spinHits: 0, stunned: 0 }, rolled = new Set();
    const hitAll = (w, r, base, label) => {
      const dmg = base + b.perDef * defOf(p);
      for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {
        if (Math.hypot(t.x - p.x, (t.y - p.y) / SQ) > r + (t.r || 0)) continue;
        dealDamage(w, t, dmg, { source: p, kind: 'phys', isUlt: true, flatPower: true, knockback: label === 'slam' ? 60 : 25, from: { x: p.x, y: p.y }, color: F.main, aoe: true });
        if (label === 'slam') run.slamHits++; else run.spinHits++;
        if (!rolled.has(t)) { rolled.add(t); if (rng.chance(b.stun)) { applyStatus(t, { stun: b.stunDur, source: p }); run.stunned++; floatLabel(w, t, 'STUN', F.alt); } }
        impactFx(w, t.x, hy(t), F.main, label === 'slam' ? 1.2 : 0.7);
      }
    };
    return spawnEffect(world, { x: tx, y: ty, life: total + 0.6, topLayer: true, run, data: { phase: 'leap', spin: 0, next: b.leap + b.spinGap, ang: 0 }, update(e, w, dt) {
      const D = e.data;
      if (gone(p)) { e.t = e.life; return; }
      if (D.phase === 'leap') {
        const u = Math.min(1, e.t / b.leap);
        p.x = x0 + (tx - x0) * u; p.y = y0 + (ty - y0) * u; p.z = Math.sin(u * Math.PI) * b.height;
        if (u >= 1) {
          p.z = 0; D.phase = 'spin';
          hitAll(w, b.slamR, b.slamDmg, 'slam');
          w.fx.ring(tx, ty, 10, b.slamR * 1.2, F.main, 0.45, 12); w.fx.ring(tx, ty, 10, b.slamR * 0.7, F.core, 0.3, 6);
          w.particles.burst('dust', tx, ty, 20, { r: b.slamR * 0.6 }); w.particles.burst('spark', tx, ty - 20, 24, { colors: [F.core, F.main, F.alt], speed: 1.8 });
          w.shake(12, 0.3); w.hitstop(0.07); sfx(w, 'hit_heavy', tx, { vol: 1, pitch: 0.5 }); sfx(w, 'explosion', tx, { vol: 0.5, pitch: 1.1 });
        }
        return;
      }
      D.ang += dt * 22;
      if (D.spin < b.spins && e.t >= D.next) {
        D.spin++; D.next += b.spinGap;
        hitAll(w, b.spinR, b.spinDmg, 'spin');
        sfx(w, 'slash', p.x, { vol: 0.55, pitch: 0.8 + D.spin * 0.08 }); w.shake(3, 0.08);
      }
    }, ground(e, ctx) {
      const D = e.data; if (D.phase === 'leap') {   // landing marker while he is in the air
        const k = Math.min(1, e.t / b.leap);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(tx, ty); ctx.scale(1, SQ);
        ctx.strokeStyle = rgba(F.main, 0.8 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, b.slamR * (1.2 - 0.4 * k), 0, TAU); ctx.stroke(); ctx.restore();
        return;
      }
      const u = e.t - b.leap, k = Math.max(0, 1 - u / (total - b.leap + 0.6));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(tx, ty); ctx.scale(1, SQ);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, b.slamR * 1.1);
      g.addColorStop(0, rgba(F.core, 0.6 * k)); g.addColorStop(0.4, rgba(F.main, 0.45 * k)); g.addColorStop(1, rgba(F.main, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.slamR * 1.1, 0, TAU); ctx.fill();
      ctx.lineCap = 'round';
      for (const [lw, col] of [[12, F.main], [3, F.core]]) {   // glowing cracks
        ctx.strokeStyle = rgba(col, 0.9 * k); ctx.lineWidth = lw;
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.4; ctx.beginPath(); ctx.moveTo(0, 0);
          for (let s2 = 1; s2 <= 3; s2++) { const r = b.slamR * s2 / 3, q = a + Math.sin(i * 5 + s2) * 0.3; ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r); } ctx.stroke(); }
      }
      ctx.restore();
    }, top(e, ctx) {
      const D = e.data; if (D.phase === 'leap') { glow(ctx, p.x, p.y - p.z - h * 0.5, h * 0.8, F.main, 0.5); return; }
      if (D.spin >= b.spins && e.t > D.next) return;
      // the shield spin: two bright crescents sweeping round him
      const cy = p.y - h * 0.35, rx = b.spinR * 0.9, ry = rx * 0.42;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(F.main, 0.25); ctx.lineWidth = 30; ctx.beginPath(); ctx.ellipse(p.x, cy, rx, ry, 0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 2; i++) { const a0 = D.ang + i * Math.PI;
        ctx.strokeStyle = rgba(F.alt, 0.9); ctx.lineWidth = 10; ctx.beginPath(); ctx.ellipse(p.x, cy, rx, ry, 0, a0, a0 + 1.4); ctx.stroke();
        ctx.strokeStyle = rgba(F.core, 1); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, cy, rx, ry, 0, a0 + 0.8, a0 + 1.4); ctx.stroke();
        glow(ctx, p.x + Math.cos(a0 + 1.4) * rx, cy + Math.sin(a0 + 1.4) * ry, 30, F.core, 0.8); }
      ctx.restore();
    }, lights(e, L) { L.add(tx, ty - 40, b.slamR * 2, { color: F.main, intensity: 0.6, glow: 0.4 }); } });
  } },
};
