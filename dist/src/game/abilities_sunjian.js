// SUN JIAN (C027, class swordman, code SW; MyTeam Warlords 2026-10-26). Art = c027_sunjian #6 (assets/src/c027_sunjian/install_sj_hero.py),
// big war tiger = pets/sj_tiger_0..4 (assets/src/c027_sunjian/tiger/cut_sj.py).
// User kit: "สกิล เสือคำราม มีออร่าเสือเรืองแสง เมื่อกดใช้จะดึงทุกตัวไม่ให้เดินออกไปได้ 3 วิ อัลติ ฟาดฟัดด้วยความแรง ดาบเรืองแสงฟันรอบๆตัว
//            มีสัตว์เลี้ยงเป็นเสือตัวใหญ่ คอยช่วยโจมตี".
//   basic         swordman_basic, his own basic stats
//   sunjian_skill Tiger's Roar      a glowing tiger aura bursts out: every foe within r is PULLED toward him (`pull` px over 0.25 s) and
//                                   ROOTED for `root` (3) s (cannot walk away; still attacks), dmg each
//   sunjian_ult   Tiger Whirlwind   `spins` spinning sabre slashes around him, `gap` s apart, radius r: dmg x each spin to every foe inside
//                                   (the last spin x finalMul + knockback); a blazing glowing circle of sabre light
//   pet           Jiangdong Tiger   (bigtiger) a BIG war tiger fights at his side (kit passive): claws foes near him, takes `share` of his
//                                   damage and pounces on the nearest foe every pounceCd s (pounceStun s)
// Looks (stats.skill.style / stats.ult.style, 5 each)
//   a  Golden Tiger   b  Crimson Blaze   c  White Thunder   d  Jade River   e  Shadow Tiger
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx, slashFx } from './abilities_fx.js';
import { foesNearA } from './abilities_bomber_job.js';
import { COMPANION_KINDS } from './companion.js';
import { PupCompanion } from './abilities_merchant_job.js';

// ---------------------------------------------------------------- his big war tiger (the kit passive)
class BigTigerCompanion extends PupCompanion {
  constructor(owner, def) {
    super(owner, def);
    this.pup = 'sj_tiger'; this.companionId = 'bigtiger'; this.yipText = 'ROAR!'; this.yipCd = 3;
  }
  update(dt, world) {
    const d = this.def; d.yipCd = d.pounceCd; d.yipR = d.pounceR; d.yipStun = d.pounceStun;
    super.update(dt, world);
  }
}
COMPANION_KINDS.bigtiger = (owner, def) => new BigTigerCompanion(owner, def);

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#ffb02a', c2: '#ffe68a', dark: '#5a2a00' },
  b: { c: '#ff3a2a', c2: '#ffb05a', dark: '#4a0a0a' },
  c: { c: '#9ad8ff', c2: '#ffffff', dark: '#1a2a4a', bolt: true },
  d: { c: '#2ad8a0', c2: '#d0fff0', dark: '#0a3a2a' },
  e: { c: '#a05aff', c2: '#e8d8ff', dark: '#1a0a2a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 22; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** A glowing tiger face (front) drawn with shapes: x, y = centre, s = size, a = alpha. */
function tigerFace(ctx, x, y, s, L, a) {
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
  glow(ctx, 0, 0, s * 1.2, L.c, 0.45 * a);
  ctx.strokeStyle = rgba(L.c2, 0.9 * a); ctx.lineWidth = s * 0.06;
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.7, s * 0.6, 0, 0, TAU); ctx.stroke();   // head
  for (const sd of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sd * s * 0.45, -s * 0.45); ctx.lineTo(sd * s * 0.62, -s * 0.85); ctx.lineTo(sd * s * 0.2, -s * 0.58); ctx.stroke();   // ears
    ctx.beginPath(); ctx.moveTo(sd * s * 0.15, -s * 0.12); ctx.lineTo(sd * s * 0.4, -s * 0.2); ctx.stroke();   // eyes
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(sd * s * 0.7, -s * 0.2 + i * s * 0.18); ctx.lineTo(sd * s * 0.42, -s * 0.12 + i * s * 0.16); ctx.stroke(); }   // stripes
  }
  ctx.beginPath(); ctx.moveTo(-s * 0.1, s * 0.12); ctx.lineTo(0, s * 0.2); ctx.lineTo(s * 0.1, s * 0.12); ctx.stroke();   // nose
  ctx.beginPath(); ctx.arc(0, s * 0.3, s * 0.25, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();   // roaring mouth
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.15, -s * 0.5 + i * s * 0.1); ctx.lineTo(s * 0.15, -s * 0.5 + i * s * 0.1); ctx.stroke(); }   // forehead 王 stripes
  ctx.restore();
}

export const ABILITIES_SUNJIAN = {
  sunjian_skill: { cast(world, p) {
    const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
    floatLabel(world, p, "TIGER'S ROAR", L.c); shout(p, 'roar', 1, 1.5, true);
    p.poseF = 3; p.poseT = 0.45;
    const run = { pulled: 0, rooted: new Set() };
    const foes = foesNearA(world, p, p.x, p.y, b.r);   // stealth rule: AREA roar also hits + reveals vanish-hidden heroes
    for (const f of foes) {
      dealDamage(world, f, b.dmg, { source: p, kind: 'phys', isSkill: true, aoe: true, color: L.c });
      if (!live(f)) continue;
      const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy), k = d > 60 ? Math.min(b.pull, d - 60) / d : 0;
      const sx = f.x, sy = f.y, tx = f.x + dx * k, ty = f.y + dy * k;
      run.pulled++;
      spawnEffect(world, { x: sx, y: sy, life: 0.25, update(e) { if (!live(f) || f.boss) return; const u = Math.min(1, e.t / 0.25); f.x = sx + (tx - sx) * u; f.y = sy + (ty - sy) * u; }, end() {
        if (!live(f)) return;
        applyStatus(f, { root: b.root, source: p });
        if (f.status && f.status.root > 0) run.rooted.add(f);
      } });
      // a glowing claw line dragging each foe in
      spawnEffect(world, { x: f.x, y: f.y, life: 0.35, topLayer: true, top(e, ctx) { const a = 1 - e.t / 0.35; ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c); ctx.strokeStyle = rgba(L.c2, 0.85 * a); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(p.x, p.y - 40); ctx.lineTo(f.x, f.y - 40); ctx.stroke(); ctx.restore(); } });
    }
    world.fx.ring(p.x, p.y, 20, b.r, L.c, 0.55, 10); world.fx.ring(p.x, p.y, 10, b.r * 0.6, L.c2, 0.45, 6);
    world.fx.light(p.x, p.y - 60, b.r * 2.5, L.c, 0.7, 0.8); world.shake(8, 0.3);
    if (world.fx.flashScreen) world.fx.flashScreen(L.c, 0.15, 0.2);
    sfx(world, 'boss_roar', p.x, { pitch: 1.0, vol: 0.9 });
    // the tiger aura: a big glowing tiger face over him + roar rings, then stripe rings round each rooted foe
    spawnEffect(world, { x: p.x, y: p.y, life: 1.4, topLayer: true, update(e) { e.x = p.x; e.y = p.y; }, top(e, ctx) {
      const u = e.t / 1.4, a = u < 0.6 ? 1 : (1 - u) / 0.4, s = 60 + Math.min(1, u * 3) * 70;
      const id = `skills/sunce_head_${'abcde'.indexOf(b.style) + 1 || 1}`, img = assets.img(id);   // the painted glowing tiger head (shared with Sun Ce's art)
      if (img && img.width) {
        const hh = s * 1.8, y = p.y - p.height - 30 - Math.min(1, u * 3) * 30;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, p.x, y, hh * 0.7, L.c, 0.5 * a); ctx.restore();
        drawSprite(ctx, id, p.x, y, { raw: true, scale: hh / img.height, ax: 0.5, ay: 0.5, alpha: a });
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, id, p.x, y, { raw: true, scale: hh / img.height, ax: 0.5, ay: 0.5, alpha: 0.3 * a }); ctx.restore();
      } else tigerFace(ctx, p.x, p.y - p.height - 40, s, L, a);
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      for (let i = 0; i < 3; i++) { const v = (u * 1.6 + i / 3) % 1; ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.7 * a * (1 - v)); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, b.r * v, 0, TAU); ctx.stroke(); }
      ctx.restore();
    } });
    spawnEffect(world, { x: p.x, y: p.y, life: b.root + 0.3, topLayer: true, top(e, ctx, w) {
      const T = (w && w.time) || e.t;
      for (const f of run.rooted) {
        if (!live(f) || !(f.status && f.status.root > 0)) continue;
        ctx.save(); ctx.translate(f.x, f.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
        for (let i = 0; i < 4; i++) { const q = T * 2 + i * TAU / 4; ctx.strokeStyle = rgba(i % 2 ? L.dark : L.c, 0.9); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 38, q, q + 0.9); ctx.stroke(); }
        ctx.restore();
      }
    } });
    return run;
  } },

  sunjian_ult: { cast(world, p) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
    floatLabel(world, p, 'TIGER WHIRLWIND', L.c); shout(p, 'whirl', 1, 1.6, true);
    p.casting = Math.max(p.casting || 0, b.spins * b.gap + 0.2); p.invuln = Math.max(p.invuln || 0, b.spins * b.gap);
    const run = { spins: 0, hits: 0 };
    let next = 0;
    return spawnEffect(world, { x: p.x, y: p.y, life: b.spins * b.gap + 0.5, topLayer: true, data: run, update(e, w) {
      if (gone(p)) { e.t = e.life; return; }
      e.x = p.x; e.y = p.y;
      while (run.spins < b.spins && e.t >= next) {
        next += b.gap; run.spins++;
        const last = run.spins === b.spins, a0 = run.spins * 2.1;
        p.poseF = run.spins % 2 ? 3 : 2; p.poseT = b.gap; p.facing = -(p.facing || 1);
        for (const f of foesNearA(w, p, p.x, p.y, b.r)) {   // AREA whirlwind
          dealDamage(w, f, b.dmg * (last ? b.finalMul : 1), { source: p, kind: 'phys', isUlt: true, aoe: true, knockback: last ? b.knockback : 0, color: L.c, flash: 0.06 });
          run.hits++; impactFx(w, f.x, f.y - (f.height || 80) * 0.5, L.c, last ? 1.5 : 0.9);
        }
        slashFx(w, p.x, p.y - p.height * 0.45, a0, b.r, TAU * 0.95, L.c, WHITE, { dur: 0.22, width: 0.5, edge: L.c2 });
        w.particles.burst('spark', p.x, p.y - 40, last ? 30 : 12, { colors: [WHITE, L.c, L.c2], speed: 2, r: b.r * 0.4 });
        if (last) { w.shake(9, 0.3); w.fx.ring(p.x, p.y, 20, b.r * 1.3, L.c, 0.5, 10); sfx(w, 'boss_roar', p.x, { pitch: 1.2, vol: 0.6 }); }
        sfx(w, 'slash', p.x, { pitch: 0.8 + run.spins * 0.06, vol: 0.6 });
      }
    }, ground(e, ctx, w) {
      const a = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      glow(ctx, 0, 0, b.r * 1.1, L.c, 0.35 * a);
      for (let i = 0; i < 3; i++) { const q = T * 14 + i * TAU / 3; ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.9 * a); ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.9, q, q + 1.4); ctx.stroke(); }
      ctx.restore();
    }, top(e, ctx, w) {
      const a = Math.min(1, e.t * 5, (e.life - e.t) * 3), T = (w && w.time) || e.t;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
      for (let i = 0; i < 2; i++) {   // the sabre's blazing circle at chest height
        const q = T * 14 + i * Math.PI, x = p.x + Math.cos(q) * b.r * 0.75, y = p.y - p.height * 0.45 + Math.sin(q) * b.r * 0.3;
        glow(ctx, x, y, 30, L.c2, 0.8 * a);
        ctx.strokeStyle = rgba(L.c, 0.7 * a); ctx.lineWidth = 14; ctx.beginPath(); ctx.ellipse(p.x, p.y - p.height * 0.45, b.r * 0.75, b.r * 0.3, 0, q - 1.2, q); ctx.stroke();
      }
      if (L.bolt && Math.random() < 0.3) { const q = Math.random() * TAU; ctx.strokeStyle = rgba(WHITE, a); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x, p.y - 50); ctx.lineTo(p.x + Math.cos(q) * b.r * 0.5, p.y - 50 + Math.sin(q) * 30); ctx.lineTo(p.x + Math.cos(q) * b.r * 0.9, p.y - 30 + Math.sin(q) * 40); ctx.stroke(); }
      ctx.restore();
    }, lights(e, Lt) { Lt.add(p.x, p.y - 50, b.r * 2, { color: L.c, intensity: 0.7, glow: 0.4 }); } });
  } },
};
