// TAISHI CI (C024, class swordman, code SW, twin batons; MyTeam Warlords 2026-10-25). Art = c024_taishici #1 (assets/src/c024_taishici/install_tsc_hero.py).
// User kit: "สกิลบัฟเพิ่มความเร็วในการโจมตี 50% Critical+10 อัลติ กระโดดโจมตีศัตรู สุ่ม 3-8 ครั้ง เพิ่มความแรงด้วยค่า AGI
//            *ถ้าศัตรูอยู่ตัวเดียวจะโดนเต็มๆแต่ถ้าอยู่หลายคนมีโอกาสย้ายไปฟันตัวอื่น ตรงนี้ไม่ต้องอธิบายให้ผู้เล่น ตอนฟันขอเรืองแสงสลับน้ำเงินแดง".
//   basic           swordman_basic (his batons), his own basic stats
//   taishici_skill  Twin Baton Frenzy  for `dur` s: +`aspd` (50%) attack speed (buffs.aspd) and +`crit` (10) Critical (combat.js _tscCrit)
//   taishici_ult    Storming Leap      (ultTarget) a random `min`..`max` (3-8) leaps: each leap lands on a foe and smashes it with a
//                                      baton, the blows alternating RED and BLUE glow. Each blow = dmg x (1 + perAgi x AGI) (his AGI:
//                                      cs.sheet.AGI or cs.agi). HIDDEN RULE (not in the player text): a lone foe takes every blow; with
//                                      other foes within `hopR` of the last target each next leap has `hop` chance to jump to another foe
// Looks (stats.skill.style / stats.ult.style, 5 each; the ult always alternates red / blue)
//   skill  a  Twin Whirl     a red ring and a blue ring spinning opposite ways at his feet
//          b  Speed Lines    red and blue speed streaks rushing past him
//          c  Crossed Batons a glowing red-blue X over his head and gold sparks
//          d  Twin Comets    a red and a blue light ball orbiting him with tails
//          e  Storm Aura     a red-blue flame aura rising round him
//   ult    a  Arc Leap       a clean glowing leap arc (red / blue) and a starburst on each blow
//          b  Thunder Smash  a lightning crack and a shockwave ring on each blow
//          c  Comet Drop     he falls like a comet: a long glowing tail and a crater ring
//          d  Twin Dragons   a red and a blue ribbon spiral round the leap path
//          e  Afterimages    three fading afterimages along the leap, an X-flash on the blow
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, slashFx } from './abilities_fx.js';
import { rng } from '../core/math.js';

const TAU = Math.PI * 2, SQ = 0.5;
const RED = '#ff3a3a', BLUE = '#3a8aff', GOLD = '#ffd25a', WHITE = '#ffffff';
const RB = [RED, BLUE];
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
/** His AGI (DB sheet first, then the build). */
export const agiOf = (p) => (p.cs && ((p.cs.sheet && p.cs.sheet.AGI) || p.cs.agi)) || 0;

// ---------------------------------------------------------------- skill looks (k = fade, T = time)
const FRENZY = {
  a(ctx, p, k, T) { ctx.save(); ctx.translate(p.x, p.y + 2); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) { neon(ctx, RB[i]); ctx.strokeStyle = rgba(RB[i], 0.9 * k); ctx.lineWidth = 8; const q = T * (i ? -4 : 4); glow(ctx, 0, 0, 70, RB[i], 0.25 * k); ctx.beginPath(); ctx.arc(0, 0, 52 + i * 16, q, q + 4.2); ctx.stroke(); }
    ctx.restore(); },
  b(ctx, p, k, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) { const u = (T * 2.2 + i / 8) % 1, y = p.y - 10 - i * 11, x = p.x - (p.facing || 1) * (20 + u * 70); neon(ctx, RB[i % 2]); ctx.strokeStyle = rgba(RB[i % 2], k * (1 - u)); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (p.facing || 1) * 50, y); ctx.stroke(); }
    ctx.restore(); },
  c(ctx, p, k, T) { const x = p.x, y = p.y - p.height - 30 + Math.sin(T * 3) * 3; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) { neon(ctx, RB[i]); ctx.strokeStyle = rgba(RB[i], k); ctx.lineWidth = 11; const s = i ? 1 : -1; glow(ctx, x, y, 40, RB[i], 0.4 * k); ctx.beginPath(); ctx.moveTo(x - 28 * s, y - 28); ctx.lineTo(x + 28 * s, y + 28); ctx.stroke(); }
    glow(ctx, x, y, 22, GOLD, 0.7 * k); ctx.restore(); },
  d(ctx, p, k, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) { const q = T * 4 + i * Math.PI; for (let j = 0; j < 6; j++) { const qq = q - j * 0.16, x = p.x + Math.cos(qq) * 56, y = p.y - p.height * 0.5 + Math.sin(qq) * 24; glow(ctx, x, y, 24 - j * 3, RB[i], k * (1 - j / 6)); if (!j) glow(ctx, x, y, 8, WHITE, k); } }
    ctx.restore(); },
  e(ctx, p, k, T) { ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) { const u = (T * 1.4 + i / 10) % 1; glow(ctx, p.x + Math.sin(i * 2.1 + T * 3) * 30, p.y - u * p.height * 1.2, 24 * (1 - u) + 6, RB[i % 2], 0.95 * k * (1 - u)); }
    ctx.restore(); },
};
// ---------------------------------------------------------------- ult looks: the leap (x0,y0 -> x1,y1, u = 0..1) and the blow
const LEAP = {
  a: { trail: 1, blow(w, x, y, c) { w.particles.burst('spark', x, y, 18, { colors: [WHITE, c, GOLD], speed: 2 }); } },
  b: { trail: 1, blow(w, x, y, c, ty) { w.fx.ring(x, ty, 10, 110, c, 0.35, 7); spawnEffect(w, { x, y, life: 0.3, top(e, ctx) { const a = 1 - e.t / 0.3; ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, c); ctx.strokeStyle = rgba(WHITE, a); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y - 140); ctx.lineTo(x - 14, y - 90); ctx.lineTo(x + 10, y - 60); ctx.lineTo(x - 6, y); ctx.stroke(); ctx.restore(); } }); } },
  c: { trail: 2, blow(w, x, y, c, ty) { w.fx.ring(x, ty, 20, 90, c, 0.4, 9); w.particles.burst('dust', x, ty, 10, { r: 30 }); } },
  d: { trail: 1, ribbons: true, blow(w, x, y, c) { w.particles.burst('magic', x, y, 14, { colors: [RED, BLUE, WHITE], r: 24 }); } },
  e: { trail: 1, ghosts: true, blow(w, x, y, c) { spawnEffect(w, { x, y, life: 0.3, top(e, ctx) { const a = 1 - e.t / 0.3; ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) { neon(ctx, RB[i]); ctx.strokeStyle = rgba(RB[i], a); ctx.lineWidth = 7; const s = i ? 1 : -1; ctx.beginPath(); ctx.moveTo(x - 40 * s, y - 40); ctx.lineTo(x + 40 * s, y + 40); ctx.stroke(); } ctx.restore(); } }); } },
};

export const ABILITIES_TAISHICI = {
  taishici_skill: { cast(world, p) {
    const b = S(p).skill, look = FRENZY[b.style] ? b.style : 'a';
    const B = p.buffs && p.buffs.aspd; if (B) { B.v = Math.max(B.t > 0 ? B.v : 0, b.aspd); B.t = Math.max(B.t, b.dur); }
    p._tscCrit = b.crit; p._tscCritUntil = world.time + b.dur;
    floatLabel(world, p, `TWIN BATON FRENZY  ASPD +${Math.round(b.aspd * 100)}%`, GOLD); shout(p, 'frenzy', 0.7, 1.4);
    p.poseF = 3; p.poseT = 0.35;
    world.fx.ring(p.x, p.y, 10, 120, RED, 0.35, 6); world.fx.ring(p.x, p.y, 10, 90, BLUE, 0.35, 6);
    world.particles.burst('spark', p.x, p.y - 50, 18, { colors: [RED, BLUE, WHITE, GOLD], speed: 1.4 });
    sfx(world, 'slash', p.x, { vol: 0.5, pitch: 1.3 }); sfx(world, 'blessing', p.x, { vol: 0.3, pitch: 1.4 });
    return spawnEffect(world, { x: p.x, y: p.y, life: b.dur, topLayer: true, update(e) { if (gone(p) || !(p._tscCritUntil > world.time)) e.t = e.life; e.x = p.x; e.y = p.y; },
      top(e, ctx, w) { FRENZY[look](ctx, p, Math.min(1, e.t * 5, (p._tscCritUntil - w.time) * 3), (w && w.time) || e.t); } });
  } },

  taishici_ult: { cast(world, p, aim) {
    const b = S(p).ult, L = LEAP[b.style] || LEAP.a, team = p.team || 'player';
    const n = b.min + Math.floor(rng.next() * (b.max - b.min + 1));
    const per = b.dmg * (1 + b.perAgi * agiOf(p));
    const foes = () => targetsFor(world, team).filter(live);
    // first target: the foe nearest the aim point within reach
    let ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 200, ay = aim && aim.y != null ? aim.y : p.y;
    let tgt = null, best = Infinity;
    for (const f of foes()) { const dp = Math.hypot(f.x - p.x, f.y - p.y); if (dp > b.reach) continue; const d = Math.hypot(f.x - ax, f.y - ay); if (d < best) { best = d; tgt = f; } }
    const run = { leaps: n, blows: 0, per, targets: new Map(), hopped: 0 };
    if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
    floatLabel(world, p, 'STORMING LEAP', GOLD); shout(p, 'leap', 1, 1.6, true);
    p.casting = Math.max(p.casting || 0, n * b.gap + 0.2); p.invuln = Math.max(p.invuln || 0, n * b.gap + 0.1);
    let i = 0, x0 = p.x, y0 = p.y, cur = tgt;
    const one = () => {
      if (gone(p) || i >= n) return;
      if (!live(cur)) { const near = foes().filter((f) => Math.hypot(f.x - x0, f.y - y0) <= b.hopR); if (!near.length) { i = n; return; } cur = near[0]; }
      else if (i > 0) {   // hidden rule: with other foes around, each leap may hop to another one
        const others = foes().filter((f) => f !== cur && Math.hypot(f.x - cur.x, f.y - cur.y) <= b.hopR);
        if (others.length && rng.next() < b.hop) { cur = others[Math.floor(rng.next() * others.length)]; run.hopped++; }
      }
      const t = cur, c = RB[i % 2], sx = p.x, sy = p.y, ex = t.x - (t.x >= sx ? 1 : -1) * 40, ey = t.y, k = i;
      i++;
      p.facing = t.x >= sx ? 1 : -1; p.poseF = 2; p.poseT = b.gap;
      p.hopDur = p.hopT = b.gap * 0.7; p.hopH = 90;   // player.js hopOffset: his body really jumps
      spawnEffect(world, { x: sx, y: sy, life: b.gap * 0.7, topLayer: true, update(e, w) {
        const u = Math.min(1, e.t / (b.gap * 0.7)); p.x = sx + (ex - sx) * u; p.y = sy + (ey - sy) * u;
        e.x = p.x; e.y = p.y;
      }, end(e, w) {
        p.x = ex; p.y = ey; p.poseF = 3; p.poseT = 0.15;
        if (live(t)) {
          dealDamage(w, t, per, { source: p, kind: 'phys', isUlt: true, knockback: 20, color: c, flash: 0.08 });
          run.blows++; run.targets.set(t, (run.targets.get(t) || 0) + 1);
          const hy = t.y - (t.height || 80) * 0.5;
          impactFx(w, t.x, hy, c, 1.3); slashFx(w, t.x, hy, (k % 2 ? 0.8 : -0.8) + (p.facing < 0 ? Math.PI : 0), 110, 1.8, c, WHITE, { dur: 0.2, width: 0.35, edge: c, sparks: false });
          L.blow(w, t.x, hy, c, t.y); w.fx.light(t.x, hy, 220, c, 0.6, 0.4); w.shake(4, 0.12); w.hitstop(0.03);
          sfx(w, 'hit_heavy', t.x, { vol: 0.45, pitch: 0.9 + k * 0.05 });
        }
        x0 = ex; y0 = ey;
        one();
      }, top(e, ctx) {   // the glowing leap trail in this blow's colour
        const u = Math.min(1, e.t / (b.gap * 0.7));
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, c);
        const pts = []; for (let j = 0; j <= 12; j++) { const v = u * j / 12; pts.push([sx + (ex - sx) * v, sy + (ey - sy) * v - Math.sin(v * Math.PI) * 90 - 40]); }
        ctx.strokeStyle = rgba(c, 0.85); ctx.lineWidth = 8 * L.trail; ctx.beginPath(); pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
        ctx.strokeStyle = rgba(WHITE, 0.9); ctx.lineWidth = 2.5; ctx.stroke();
        if (L.ribbons) for (let r = 0; r < 2; r++) { ctx.strokeStyle = rgba(RB[r], 0.8); ctx.lineWidth = 3; ctx.beginPath(); pts.forEach(([x, y], j) => { const yy = y + Math.sin(j * 1.3 + r * Math.PI + e.t * 20) * 14; j ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }); ctx.stroke(); }
        if (L.ghosts) for (let g = 1; g <= 3; g++) { const [gx, gy] = pts[Math.max(0, pts.length - 1 - g * 3)]; glow(ctx, gx, gy, 26, c, 0.3 / g); }
        const [hx, hy] = pts[pts.length - 1]; glow(ctx, hx, hy, 34, c, 0.8); glow(ctx, hx, hy, 12, WHITE, 0.9);
        ctx.restore();
      } });
    };
    one();
    return run;
  } },
};
