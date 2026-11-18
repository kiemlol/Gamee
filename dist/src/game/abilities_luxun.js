// LU XUN (C030, class archer, code AC; MyTeam Warlords 2026-10-26). Art = c030_luxun #3 (assets/src/c030_luxun/install_lx_hero.py).
// User kit: "สกิลยิงสายฟ้า ช๊อดแล้วชิ่งไปตัวใกล้เคียงอีก 3 แล้วช๊อดต่อ ถ้าอยู่ใกล้กันขอสายฟ้าสวยๆสีน้ำเงิน อัลติยิง สายลูกธนูสายฟ้า ไปด้านหน้า 5 ดอก
//            ยิงติดกัน 3 ครั้ง โดนแล้วติดชา เลเวล 1".
//   basic        archer_basic (Arrow Shot), his own basic stats
//   luxun_skill  Chain Lightning Shot  a lightning arrow flies to the foe nearest the aim (<= range): dmg, then the bolt JUMPS `jumps` (3)
//                                      times to the nearest foe not hit yet within `jumpR`, each jump x `falloff` damage; blue arcs link them
//   luxun_ult    Thunder Volley        `volleys` (3) volleys `gap` s apart, each = `arrows` (5) lightning arrows fanned over `spread` deg along
//                                      the aim (range, pierce 0): dmg + PARALYSIS level 1 on each foe hit
// Looks (stats.skill.style / stats.ult.style, 5 each = the lightning colour + arc shape)
//   a  Azure Bolt    blue-white jagged bolts       b  Storm Violet   violet bolts with white cores
//   c  Ice Spark     cyan zigzags + ice sparkles   d  Golden Storm   gold lightning with white flashes
//   e  Twin Arc      two thin intertwined blue arcs
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, HeroProjectile, handPos } from './abilities_fx.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3a8aff', c2: '#c8e8ff' },
  b: { c: '#9a5aff', c2: '#ecdcff' },
  c: { c: '#3ae0ff', c2: '#e0fbff', sparkle: true },
  d: { c: '#ffc82a', c2: '#fff6c0' },
  e: { c: '#4a9aff', c2: '#ffffff', twin: true },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** A jagged lightning arc from (x1,y1) to (x2,y2), seed = zigzag pattern, a = alpha. */
function arc(ctx, x1, y1, x2, y2, L, a, seed, wd = 6) {
  const d = Math.hypot(x2 - x1, y2 - y1), n = Math.max(4, Math.round(d / 22)), nx = -(y2 - y1) / (d || 1), ny = (x2 - x1) / (d || 1);
  const draw = (sd, w2, c, al) => {
    ctx.strokeStyle = rgba(c, al * a); ctx.lineWidth = w2; ctx.beginPath();
    for (let i = 0; i <= n; i++) { const u = i / n, j = i && i < n ? Math.sin(sd + i * 2.7) * 16 : 0; const x = x1 + (x2 - x1) * u + nx * j, y = y1 + (y2 - y1) * u + ny * j; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  };
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
  draw(seed, wd * 2.6, L.c, 0.45); draw(seed, wd, L.c2, 0.9); draw(seed, wd * 0.35, WHITE, 1);
  if (L.twin) draw(seed + 3.3, wd * 0.6, L.c2, 0.8);
  ctx.restore();
}
class BoltArrow extends HeroProjectile {
  render(ctx) {
    if (this.delay > 0) return;
    const L = this.look, x = this.x, y = this.y - this.z, a = Math.atan2(this.vy, this.vx), ca = Math.cos(a), sa = Math.sin(a);
    this._trail((tx, ty, k) => { glow(ctx, tx, ty - this.z, 10 * k + 3, L.c, 0.4 * k); });
    arc(ctx, x - ca * 46, y - sa * 46, x, y, L, 1, this.age * 40, 3);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 22, L.c, 0.8); glow(ctx, x, y, 8, WHITE, 1); ctx.restore();
  }
}
function para(t, src) { if (effectLvl(t, 'paralysis') < 1) addEffect(t, 'paralysis', src); }

export const ABILITIES_LUXUN = {
  luxun_skill: { cast(world, p, aim) {
    const b = S(p).skill, L = LOOK[b.style] || LOOK.a, team = p.team || 'player';
    const foes = targetsFor(world, team).filter(live), foesA = targetsFor(world, team).filter(liveA);   // jumps = AREA (stealth rule)
    let ax = aim.x, ay = aim.y, first = null, best = Infinity;
    for (const f of foes) { if (Math.hypot(f.x - p.x, f.y - p.y) > b.range) continue; const d = Math.hypot(f.x - ax, f.y - ay); if (d < best) { best = d; first = f; } }
    const run = { hits: 0, chain: [] };
    p.poseF = 3; p.poseT = 0.3;
    floatLabel(world, p, 'CHAIN LIGHTNING', L.c); shout(p, 'chain', 0.6, 1.4);
    sfx(world, 'thunder', p.x, { vol: 0.45, pitch: 1.4 });
    if (!first) return run;
    p.facing = first.x >= p.x ? 1 : -1;
    // the chain: first target, then the nearest not-yet-hit foe within jumpR, `jumps` times
    const chain = [first];
    while (chain.length <= b.jumps) {
      const last = chain[chain.length - 1]; let nx = null, nd = Infinity;
      for (const f of foesA) { if (chain.includes(f)) continue; const d = Math.hypot(f.x - last.x, f.y - last.y); if (d <= b.jumpR && d < nd) { nd = d; nx = f; } }
      if (!nx) break; chain.push(nx);
    }
    run.chain = chain;
    const m = handPos(p, Math.atan2(first.y - p.y, first.x - p.x)), pts = [[m.x, m.y - m.z]];
    chain.forEach((t, i) => {
      spawnEffect(world, { x: t.x, y: t.y, life: b.hop * i + 0.01, end(e, w) {
        if (!(i ? liveA(t) : live(t))) return;   // the first bolt is single-target; the jumps are area
        dealDamage(w, t, b.dmg * Math.pow(b.falloff, i), { source: p, kind: 'lightning', isSkill: true, color: L.c, flash: 0.08, aoe: i > 0 });
        run.hits++; impactFx(w, t.x, hy(t), L.c, 1.1);
        w.particles.burst('spark', t.x, hy(t), L.sparkle ? 18 : 10, { colors: [WHITE, L.c, L.c2], speed: 1.8 });
        sfx(w, 'thunder', t.x, { vol: 0.3, pitch: 1.6 + i * 0.1 });
      } });
      pts.push([t.x, hy(t)]);
    });
    const seed = Math.random() * 10;
    spawnEffect(world, { x: p.x, y: p.y, life: b.hop * chain.length + 0.35, topLayer: true, top(e, ctx) {
      for (let i = 0; i < pts.length - 1; i++) {
        const t0 = b.hop * Math.max(0, i - 0) , age = e.t - t0; if (age < 0) continue;
        const a = Math.max(0, 1 - Math.max(0, age - 0.15) / 0.3); if (a <= 0) continue;
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
        arc(ctx, x1, y1, x2, y2, L, a, seed + i * 1.7 + Math.floor(e.t * 30) * 0.9);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x2, y2, 34, L.c, 0.7 * a); glow(ctx, x2, y2, 12, WHITE, a); ctx.restore();
      }
    }, lights(e, Lt) { const [x, y] = pts[Math.min(pts.length - 1, 1 + Math.floor(e.t / b.hop))]; Lt.add(x, y, 220, { color: L.c, intensity: 0.7, glow: 0.4 }); } });
    return run;
  } },

  luxun_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = LOOK[b.style] || LOOK.a, a0 = aim.angle;
    p.facing = Math.cos(a0) >= 0 ? 1 : -1;
    p.casting = Math.max(p.casting || 0, b.volleys * b.gap + 0.15);
    floatLabel(world, p, 'THUNDER VOLLEY', L.c); shout(p, 'volley', 1, 1.6, true);
    const run = { arrows: 0, hits: 0, para: new Set() };
    for (let v = 0; v < b.volleys; v++) {
      spawnEffect(world, { x: p.x, y: p.y, life: v * b.gap + 0.01, end(e, w) {
        if (!live(p)) return;
        p.poseF = 3; p.poseT = Math.min(0.25, b.gap); const m = handPos(p, a0);
        for (let i = 0; i < b.arrows; i++) {
          const a = a0 + (i - (b.arrows - 1) / 2) * (b.spread * DEG / Math.max(1, b.arrows - 1));
          const pr = new BoltArrow({ x: m.x, y: m.y, z: m.z, angle: a, team: p.team || 'player', source: p, style: 'arrow', speed: b.speed, dmg: b.dmg, pierce: 0,
            kind: 'lightning', knockback: 20, life: b.range / b.speed, radius: 16, glow: 70, color: L.c, hitOpts: { isUlt: true },
            onHit(w2, t, q) { run.hits++; para(t, p); if (effectLvl(t, 'paralysis') >= 1) run.para.add(t); impactFx(w2, q.x, q.y - q.z, L.c, 0.9); w2.particles.burst('spark', q.x, q.y - q.z, 8, { colors: [WHITE, L.c], speed: 1.5 }); } });
          pr.look = L; w.add(pr); run.arrows++;
        }
        w.fx.light(m.x, m.y - m.z, 260, L.c, 0.6, 0.35); w.shake(3, 0.1);
        sfx(w, 'thunder', p.x, { vol: 0.4, pitch: 1.3 + v * 0.1 }); sfx(w, 'slash', p.x, { vol: 0.35, pitch: 1.5 });
      } });
    }
    // storm aura on him while he fires
    spawnEffect(world, { x: p.x, y: p.y, life: b.volleys * b.gap + 0.4, topLayer: true, update(e) { e.x = p.x; e.y = p.y; }, top(e, ctx) {
      const a = Math.min(1, e.t * 6, (e.life - e.t) * 3);
      for (let i = 0; i < 3; i++) { const q = e.t * 8 + i * TAU / 3, x = p.x + Math.cos(q) * 40, y = p.y - p.height * 0.5 + Math.sin(q) * 30; arc(ctx, p.x, p.y - p.height * 0.5, x, y, L, 0.7 * a, e.t * 50 + i, 3); }
    } });
    return run;
  } },
};
