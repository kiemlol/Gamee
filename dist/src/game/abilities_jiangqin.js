// JIANG QIN (C073, class shieldman, code SH; MyTeam Warlords 2026-10-24). Art = sword + shield soldier sh_soldier_m #8 (install_jq_hero.py),
// his tiger cub = pets/tiger_cub_0..3 (assets/src/pets_tiger). User kit: "สกิลบัฟเพิ่มพลังโจมตีกายภาพและป้องกันกายภาพ 15% อัลติโจมตีพร้อมกับ
// สัตว์เลี้ยงด้วยการฟาดกัน สัตว์เลี้ยงเป็นเสือตัวเล็ก".
//   basic          shield_basic (Sword Cut), his own basic stats
//   jiangqin_skill Tiger's Resolve  for `dur` s: +atk PHYSICAL damage dealt (combat.js _jqAtkUntil / _jqAtk) and +def PHYSICAL DEF
//                                   (combat.js _jqDefUntil / _jqDef: monster physical hits meet more DEF)
//   jiangqin_ult   Twin Fang Assault  (ultTarget) he dashes to the foe nearest the aim point and his TIGER CUB leaps out beside him:
//                                   `hits` blows alternate - his sabre cut, the cub's claw swipe - each base + perDef x DEF (flatPower,
//                                   like every shieldman kit) to the target and foes within r of it, the last one x finalMul with a knockback
// Looks (stats.skill.style, 3 to pick from; the ult keeps the tiger):
//   skill  a  Tiger Flame    orange flame aura with black tiger stripes, a tiger head sigil
//          b  River Guard    Wu-blue water rings + white foam sparks
//          c  Crimson Oath   red banner ribbons + gold sparks
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { impactFx, sfx, floatLabel, slashFx } from './abilities_fx.js';
import { defOf } from './abilities_shield_job.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

// ---------------------------------------------------------------- Tiger, his tiger cub (trait tiger_cub, user 2026-10-24: "อย่าลืมสัตว์เลี้ยงของ เจียวขิมและตั้งห้องด้วย";
// the pet replaces one passive). PupCompanion rules like Snowy: follows him, attacks foes near him, takes `share` of his damage and every
// pounceCd s POUNCES on the nearest foe within pounceR: a pounceStun s stun. Art = pets/jq_tiger_0..4 (assets/src/pets_tiger).
class TigerCubCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'jq_tiger'; this.companionId = 'tigercub'; this.yipText = 'RAWR!'; this.yipCd = 3;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.pounceCd; d.yipR = d.pounceR; d.yipStun = d.pounceStun;
    super.update(dt, world);
  }
}
COMPANION_KINDS.tigercub = (owner, def) => new TigerCubCompanion(owner, def);


const TAU = Math.PI * 2, SQ = 0.5;
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important); }
const RESOLVE = {
  a: { main: '#ff8a1a', core: '#fff0c0', alt: '#ffc040', stripe: '#2a1606' },
  b: { main: '#3aa8ff', core: '#ffffff', alt: '#a8e0ff', stripe: '#0a2a4a' },
  c: { main: '#ff3a3a', core: '#fff0d0', alt: '#ffd040', stripe: '#4a0a0a' },
};
const FANG = { main: '#ff9a2a', core: '#ffffff', alt: '#ffe070' };

/** One Twin Fang blow before crits: base + perDef x his DEF. */
export function fangDamage(p) { const u = S(p).ult; return u.base + u.perDef * defOf(p); }

export const ABILITIES_JIANGQIN = {
  jiangqin_skill: { cast(world, p) {
    const b = S(p).skill, style = b.style || 'a', F = RESOLVE[style] || RESOLVE.a, h = p.height || 100;
    p._jqAtk = b.atk; p._jqAtkUntil = world.time + b.dur;
    p._jqDef = b.def; p._jqDefUntil = world.time + b.dur;
    p.poseF = 2; p.poseT = 0.4;
    floatLabel(world, p, 'TIGER’S RESOLVE', F.alt); shout(p, 'resolve', 0.8, 1.4, true);
    world.fx.ring(p.x, p.y, 20, 200, F.main, 0.5, 10);
    world.particles.burst('spark', p.x, p.y - h * 0.6, 20, { colors: [F.core, F.main, F.alt], speed: 1.4 });
    sfx(world, 'buff', p.x, { vol: 0.7, pitch: 0.85 });
    spawnEffect(world, { x: p.x, y: p.y, life: b.dur, update(e, w, dt) {
      if (gone(p) || !(p._jqAtkUntil > w.time)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      if (Math.random() < dt * 12) w.particles.emit('spark', p.x + (Math.random() - 0.5) * h * 0.6, p.y - Math.random() * h, { n: 1, colors: [F.core, F.main, F.alt] });
    }, ground(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ);
      glow(ctx, 0, 0, 105, F.main, 0.6 * k);
      ctx.strokeStyle = rgba(F.alt, 0.9 * k); ctx.lineWidth = 4;
      if (style === 'b') for (let i = 0; i < 3; i++) { const r = ((t * 0.8 + i / 3) % 1) * 90 + 20; ctx.globalAlpha = 1 - r / 110; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(0, 0, 54, 0, TAU); ctx.stroke(); for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + t; ctx.beginPath(); ctx.moveTo(Math.cos(q) * 60, Math.sin(q) * 60); ctx.lineTo(Math.cos(q) * 78, Math.sin(q) * 78); ctx.stroke(); } }
      ctx.restore();
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 5) * Math.min(1, (e.life - e.t) * 2), t = e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, p.x, p.y - h * 0.5, h * 1.05, F.main, (0.5 + 0.12 * Math.sin(t * 8)) * k);
      for (let i = 0; i < 3; i++) { const q = (t * 2 + i / 3) % 1, x = p.x + Math.sin(t * 5 + i * 2.1) * h * 0.25; glow(ctx, x, p.y - h * (0.2 + q * 0.9), h * 0.3 * (1 - q * 0.6), i % 2 ? F.alt : F.main, 0.5 * Math.sin(q * Math.PI) * k); }
      if (style === 'c') {   // red banner ribbons streaming up
        for (let i = 0; i < 2; i++) { ctx.strokeStyle = rgba(i ? F.alt : F.main, 0.85 * k); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath();
          for (let s = 0; s <= 12; s++) { const u = s / 12, q = t * 3 + i * Math.PI + u * 4, x = p.x + Math.cos(q) * h * 0.4, y = p.y - u * h * 1.2; ctx[s ? 'lineTo' : 'moveTo'](x, y); } ctx.stroke(); }
      }
      ctx.globalCompositeOperation = 'source-over';
      if (style === 'a') {   // black tiger stripes flickering in the flame
        ctx.strokeStyle = rgba(F.stripe, 0.55 * k); ctx.lineWidth = 5; ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) { const y = p.y - h * (0.3 + i * 0.18), x = p.x + (i % 2 ? 1 : -1) * h * 0.38; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + (i % 2 ? -14 : 14), y - 8, x + (i % 2 ? -26 : 26), y + 2); ctx.stroke(); }
      }
      ctx.restore();
    }, lights(e, L) { L.add(p.x, p.y - 50, 230, { color: F.main, intensity: 0.45, glow: 0.3 }); } });
  } },

  jiangqin_ult: { cast(world, p, aim) {
    const b = S(p).ult, h = p.height || 100;
    const cand = targetsFor(world, p.team || 'player').filter((e) => live(e) && Math.hypot(e.x - p.x, e.y - p.y) <= b.reach);
    let tgt = null, bd = Infinity;
    for (const e of cand) { const d = Math.hypot(e.x - aim.x, e.y - aim.y); if (d < bd) { bd = d; tgt = e; } }
    floatLabel(world, p, 'TWIN FANG ASSAULT', FANG.alt); shout(p, 'fang', 1, 1.6, true);
    const run = { target: tgt, hits: 0, blows: 0 };
    if (!tgt) return run;
    const side = p.x <= tgt.x ? -1 : 1;   // he and the cub attack from his side of the foe
    p.facing = -side; p.x = tgt.x + side * ((tgt.r || 30) + 40); p.y = tgt.y + 6;   // dash in
    world.particles.burst('dust', p.x, p.y, 12, { r: 40 }); sfx(world, 'dash', p.x, { pitch: 0.9 });
    const total = b.hits * b.gap + 0.5;
    p.casting = Math.max(p.casting || 0, total); p.poseF = 3; p.poseT = total;
    const cub = { x: tgt.x + side * 140, y: tgt.y - 30, f: 1 };
    spawnEffect(world, { x: tgt.x, y: tgt.y, life: total + 0.4, topLayer: true, run, data: { tick: 0.15 }, update(e, w, dt) {
      const d = e.data;
      if (gone(p)) { e.t = e.life; return; }
      // the cub runs / leaps around the target
      const ph = e.t * 5, tx = tgt.x + side * (60 + 30 * Math.sin(ph)), ty = tgt.y + 20 * Math.cos(ph);
      cub.x += (tx - cub.x) * Math.min(1, dt * 10); cub.y += (ty - cub.y) * Math.min(1, dt * 10);
      if (run.blows >= b.hits) return;
      d.tick -= dt;
      if (d.tick > 0) return;
      d.tick += b.gap; run.blows++;
      const last = run.blows === b.hits, mine = run.blows % 2 === 1 || last, mul = last ? b.finalMul : 1;
      const cx = live(tgt) ? tgt.x : e.x, cy = live(tgt) ? tgt.y : e.y;
      for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {
        if (Math.hypot(t.x - cx, (t.y - cy) / SQ) > b.r + (t.r || 0)) continue;
        run.hits++;
        dealDamage(w, t, fangDamage(p) * mul, { source: p, kind: 'phys', isUlt: true, flatPower: true, knockback: last ? b.knockback : 10, kx: -side, ky: 0, from: { x: p.x, y: p.y }, color: FANG.main, noNumber: !last && run.blows > 1, aoe: true });
        impactFx(w, t.x, hy(t), FANG.main, last ? 1.4 : 0.8);
      }
      if (mine) { slashFx(w, cx, hy(tgt), side > 0 ? Math.PI : 0, 120, 1.6, FANG.alt, FANG.core, { dur: 0.14, width: 0.4, flip: run.blows % 4 === 1 }); p.poseF = 3; sfx(w, 'slash', cx, { vol: 0.6, pitch: 1 + run.blows * 0.04 }); }
      if (!mine || last) {   // the cub's claw swipe: three glowing claw lines
        cub.f = 3;
        for (let i = 0; i < 3; i++) w.fx.slash(cx + (i - 1) * 12, hy(tgt) - 10, side > 0 ? Math.PI + 0.9 : -0.9, 70, 0.5, '#ffd040', 0.16, { width: 0.18 });
        sfx(w, 'hit_heavy', cx, { vol: 0.45, pitch: 1.4 });
      } else cub.f = 2;
      if (last) { w.shake(9, 0.25); w.hitstop(0.07); w.fx.ring(cx, cy, 10, b.r * 1.3, FANG.main, 0.4, 8); floatLabel(w, tgt, 'TWIN FANG!', FANG.alt); }
    }, top(e, ctx) {
      const k = Math.min(1, e.t * 8) * Math.min(1, (e.life - e.t) * 4);
      // a faint, GLOWING spirit tiger (user 2026-10-28: "jiang qin อัลติให้เสือมันจางลงมากๆแล้วตัวเรืองแสง"): the cub at 30 % + additive light passes
      const T = e.t, o = { h: h * 0.5, flip: side > 0 }, id = `pets/tiger_cub_${cub.f}`, sh = 0.75 + 0.25 * Math.sin(T * 10);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cub.x, cub.y - 25, 75, FANG.main, 0.55 * k); glow(ctx, cub.x, cub.y - 30, 40, FANG.alt, 0.4 * k * sh); ctx.restore();
      drawSprite(ctx, id, cub.x, cub.y, Object.assign({ alpha: 0.3 * k }, o));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      drawSprite(ctx, id, cub.x, cub.y, Object.assign({ alpha: 0.6 * k * sh, tint: FANG.main, tintAlpha: 0.75 }, o));
      drawSprite(ctx, id, cub.x, cub.y, Object.assign({ alpha: 0.2 * k, tint: FANG.alt, tintAlpha: 0.7 }, o));
      for (let i = 0; i < 6; i++) { const q = (T * 1.4 + i / 6) % 1; glow(ctx, cub.x + Math.sin(i * 2.3 + T * 3) * 22, cub.y - q * h * 0.6, 4, i % 2 ? FANG.alt : FANG.main, 0.8 * k * Math.sin(q * Math.PI)); }
      ctx.restore();
    } });
    return run;
  } },
};
