// XIAO QIAO เสียวเกี้ยว (C047, class mage = AD, short gold sceptre with a pink crystal; MyTeam Warlords 2026-10-31). Art = design
// c047_xiaoqiao #2 (+ costume heartcrystal = design #7). User kit: "สกิล ปล่อยพายุทอร์นาโดไฟ 3 ลูก พุ่งไปข้างหน้า ใครโดนติดเผาไหม้และชา เลเวล 3 /
// อัลติ ยิงลำแสงสายฟ้า+ไฟ ดุดันเรืองแสง ออร่าสวยๆ ใส่เป้าหมาย แรงมาก / ทำสกิล 3 แบบ + icon 3 แบบ".
//   xiaoqiao_basic  Spark Petal     a small glowing fire-spark orb from the sceptre (HeroProjectile 'orb'), `dmg` magic
//   xiaoqiao_skill  Fire Tornado    THREE spinning fire tornadoes (`lane` px apart in depth, fanning `spread` rad, centre on the aim) travel FORWARD
//                                   (`speed` px/s, `len` px) along the ground; each tornado hits every foe it touches ONCE (ellipse `hitR`):
//                                   `dmg` magic + BURN and SHOCK brought up to level `lv` (3). Statuses = the existing ones, mapped exactly like
//                                   Huang Yueying's ult (abilities_hyy.js hyyElement): fire -> applyStatus burn, lightning -> applyStatus
//                                   paralysis + slow. Levels: effects.js stacks +1 per application (data/config.js effects, max 100), so "Lv3"
//                                   = applied until the foe is AT LEAST Lv3 (a higher level is kept, only its timer refreshed) - the Zhen Ji
//                                   "WET Lv5" rule; a foe touched by 2-3 tornadoes is still Lv3, not 6-9.
//   xiaoqiao_ult    Heaven Fire Beam  a short charge (`charge` s, glowing aura round her), then a fierce LIGHTNING + FIRE BEAM from the sceptre
//                                   to the target (the foe nearest the aim, `reach`) for `dur` s; every `tick` s the target takes `tickDmg` magic,
//                                   and foes standing ON the beam line (within `lineW` px of it, between her and the target) take `lineMul` of
//                                   each hit (combat.js opts.outMul: a share of the whole formula, M.Dmg included);
//                                   at the end a blast on the target: `blast` magic. She stands still while firing (casting lock). The beam follows
//                                   the target; if it dies it jumps to the next foe nearest it (within reach), else it stops early.
//   Trait Little Spark              her basic / skill hits deal +`sparkBonus` (15%) to BURNING or SHOCKED foes (KIT_HOOKS.outgoing.xiaoqiao)
// SKILL looks (stats.skill.style): a Crimson Blaze (default)  b Violet Storm  c Golden Sun  (XQ_LOOK, recolours of the tornadoes)
// ULT designs (stats.ult.style, independent of the skill look): a Twin Serpent  b Phoenix Lance  c Thunder Rail  (XQ_ULT + BEAM: three
// different beam drawings, identical mechanics)
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { KIT_HOOKS, dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { effectLvl } from './effects.js';
import { MTW_FORMULA as MF } from '../data/config.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { hyyTarget } from './abilities_hyy.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
//   fire: c outer flame, f mid flame, h white-hot core, solid = the dark under-layer; zap: lightning colour; aura: petals / ring colour
export const XQ_LOOK = {
  a: { name: 'Crimson Blaze', c: '#ff5a1e', f: '#ffa030', h: '#fff2b0', solid: '#7a1004', zap: '#ffe84a', zap2: '#fffbe0', aura: '#ff6a9a', d: '#2a0604' },
  b: { name: 'Violet Storm', c: '#ff3a8a', f: '#ff8ad0', h: '#fff0fa', solid: '#5a0a4a', zap: '#b88aff', zap2: '#efe4ff', aura: '#d07aff', d: '#22062a' },
  c: { name: 'Golden Sun', c: '#ffb020', f: '#ffe060', h: '#ffffff', solid: '#7a4a00', zap: '#7ae8ff', zap2: '#e8fcff', aura: '#ffd870', d: '#2a1a00' },
};
// ULT designs (stats.ult.style, chosen independently of the skill look): same mechanics, three DIFFERENT beam drawings
//   a Twin Serpent  - a white-hot core band with two fire / lightning ribbons twisting round it, lightning wrapped along (crimson-gold)
//   b Phoenix Lance - a flaming spear of a beam: flame chevrons racing to the target, feathers flaring off its sides, burning phoenix
//                     wings spread behind her, a feather-flower burst on the target (gold-rose)
//   c Thunder Rail  - a braid of three thick lightning bolts as the core, glowing energy rings shooting down the rail with fire orbs,
//                     a turning hex rune at the sceptre and on the target, lightning striking the target from the sky (storm blue + orange fire)
export const XQ_ULT = {
  a: Object.assign({}, XQ_LOOK.a, { name: 'Twin Serpent', kind: 'serpent' }),
  b: { name: 'Phoenix Lance', kind: 'phoenix', c: '#ff6a1a', f: '#ffc040', h: '#fff6d0', solid: '#7a2000', zap: '#ff5aa8', zap2: '#ffe4f2', aura: '#ffb040', d: '#2a0a00' },
  c: { name: 'Thunder Rail', kind: 'rail', c: '#4a8aff', f: '#ff8a2a', h: '#eef6ff', solid: '#0e1a5a', zap: '#9ae4ff', zap2: '#ffffff', aura: '#8a7aff', d: '#060a2a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * (t.scaleK || 1) * 0.5;
const lookOf = (style) => XQ_LOOK[style] || XQ_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
function areaFoesOf(world, p) { return targetsFor(world, p.team || 'player').filter(liveA); }   // area hits: also vanish-hidden heroes

// trait Little Spark: +sparkBonus on her own basic / skill hits against BURNING or SHOCKED foes (never the ult, never DoT ticks)
KIT_HOOKS.outgoing.xiaoqiao = (world, src, target, dmg, opts) => {
  const T = src && src.hero && src.hero.trait;
  if (!T || !T.sparkBonus || opts.isUlt || opts.isDot || opts.weather || !(effectLvl(target, 'burn') > 0 || effectLvl(target, 'paralysis') > 0)) return dmg;
  return dmg * (1 + T.sparkBonus);
};

/** Bring t's BURN and SHOCK (paralysis) up to at least level lv (the HYY mapping: applyStatus burn / paralysis + slow). A level already
 *  >= lv is kept and its timer refreshed. -> [burnLv, shockLv] */
export function scorch(t, src, lv, slow = 0.25, slowDur = 3) {
  if (!t || !t.status) return [0, 0];
  for (const id of ['burn', 'paralysis']) {
    let n = 0;
    while (effectLvl(t, id) < lv && n++ < lv) applyStatus(t, { [id]: true, source: src });
    const f = t.effects && t.effects[id];
    if (f && f.lvl >= lv) f.t = Math.max(f.t, MF.effects.dur);   // refresh, never a shorter timer
  }
  applyStatus(t, { slow: { amt: slow, dur: slowDur }, source: src });
  if (t.status.burn && t.effects && t.effects.burn) t.status.burn.t = t.effects.burn.t;   // the burn tint / flames
  return [effectLvl(t, 'burn'), effectLvl(t, 'paralysis')];
}

/** A jagged lightning polyline from (x0,y0) to (x1,y1): solid under-stroke, glowing colour, white core. */
function bolt(ctx, x0, y0, x1, y1, col, col2, solid, a, jag, seg, w = 1) {
  const pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 1; i < seg; i++) { const u = i / seg, o = (Math.random() - 0.5) * 2 * jag; pts.push([x0 + dx * u + nx * o, y0 + dy * u + ny * o]); }
  pts.push([x1, y1]);
  const line = (lw, c, al) => { ctx.strokeStyle = rgba(c, al); ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); };
  ctx.globalCompositeOperation = 'source-over'; line(5 * w, solid, 0.6 * a);
  ctx.globalCompositeOperation = 'lighter'; line(9 * w, col, 0.35 * a); line(3.5 * w, col, 0.95 * a); line(1.4 * w, col2, a);
}

// ================================================================================================== basic: Spark Petal
function basic(world, p, aim) {
  const b = S(p).basic, L = lookOf((S(p).skill || {}).style), m = handPos(p, aim.angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'orb', speed: b.speed, dmg: b.dmg,
    color: L.c, core: L.h, streak: L.solid, glow: 90, kind: 'fire', life: b.range / b.speed, radius: 14, size: 0.8,
    onHit(w, t, q) { w.particles.burst('spark', q.x, q.y - q.z, 8, { colors: [WHITE, L.f, L.zap], speed: 1 }); } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.5);
  sfx(world, 'fire', p.x, { vol: 0.22, pitch: 1.7 + Math.random() * 0.2 });
}

// ================================================================================================== skill: Fire Tornado
/** Draw one fire tornado standing at ground (x, y): a scorched ground ring, a SOLID dark funnel (source-over, reads on snow), a glowing
 *  core column, 7 twisting flame streams spiralling up (back half dim, front half bright, white-hot streaks), embers, lightning arcs.
 *  h = height, s = size, a = alpha, seed = its own phase. */
function tornado(ctx, x, y, h, s, a, T, L, seed) {
  const R0 = 10 * s, R1 = 62 * s, N = 22, rad = (u) => R0 + (R1 - R0) * Math.pow(u, 1.6), sway = (u) => Math.sin(T * 3.2 + u * 4 + seed) * 12 * s * u;
  ctx.save(); ctx.lineCap = 'round';
  // ground: a solid dark scorch + glowing ring
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.4 * a); ctx.beginPath(); ctx.ellipse(x, y, R1 * 0.95, R1 * 0.95 * SQ, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, R1 * 1.5, L.c, 0.45 * a);
  ctx.strokeStyle = rgba(L.f, 0.8 * a); ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.ellipse(x, y, R1 * 0.8, R1 * 0.8 * SQ, 0, T * 6 % TAU, T * 6 % TAU + 4); ctx.stroke();
  // the solid funnel silhouette
  const sg = ctx.createLinearGradient(x, y, x, y - h);
  sg.addColorStop(0, rgba(L.solid, 0.8 * a)); sg.addColorStop(0.65, rgba(L.solid, 0.6 * a)); sg.addColorStop(1, rgba(L.solid, 0));
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = sg; ctx.beginPath();
  for (let i = 0; i <= N; i++) { const u = i / N; ctx.lineTo(x + sway(u) - rad(u), y - h * u); }
  for (let i = N; i >= 0; i--) { const u = i / N; ctx.lineTo(x + sway(u) + rad(u), y - h * u); }
  ctx.closePath(); ctx.fill();
  // glowing core column
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) { const u = 0.1 + i * 0.2; glow(ctx, x + sway(u), y - h * u, rad(u) * 1.3 + 10 * s, i < 2 ? L.f : L.c, 0.4 * a); }
  glow(ctx, x + sway(0.3), y - h * 0.3, 26 * s, L.h, 0.7 * a);
  // the twisting flame streams: each segment drawn front (bright) or back (dim) by the sine of its turn angle
  // (2026-11-10, Galaxy Tab A11 at 4 FPS: switching solid / glowing line on every segment ended the GPU batch ~330 times per tornado.
  //  The segments are now collected first and drawn in 4 runs: back solids, front solids, glowing lines, then the glow dots.)
  const STR = 5, backS = [], frontS = [], lit = [], dots = [];
  for (let k = 0; k < STR; k++) {
    const hot = k === 0, col = hot ? L.f : k % 2 ? L.c : L.f;
    let px = 0, py = 0;
    for (let i = 0; i <= N; i++) {
      const u = i / N, th = T * 11 + seed + k * TAU / STR - u * 6.5, r = rad(u), qx = x + sway(u) + Math.cos(th) * r, qy = y - h * u + Math.sin(th) * r * 0.28;
      if (i) {
        const front = Math.sin(th) > 0, wdt = 9 * s * (1.25 - u * 0.6), k0 = a * Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 + 0.2 : 1);
        if (front) {   // a SOLID saturated flame stroke (reads on snow), then a bright hot line inside it
          frontS.push([px, py, qx, qy, rgba(L.solid, 0.7 * k0), wdt + 4 * s], [px, py, qx, qy, rgba(col, 0.95 * k0), wdt]);
          lit.push([px, py, qx, qy, rgba(hot ? L.h : L.f, 0.8 * k0), wdt * 0.4]);
          if (i % 3 === 0) dots.push([qx, qy, col, 0.45 * k0]);
        } else {
          backS.push([px, py, qx, qy, rgba(L.solid, 0.55 * k0), wdt * 0.8]);
          lit.push([px, py, qx, qy, rgba(col, 0.35 * k0), wdt * 0.5]);
        }
      }
      px = qx; py = qy;
    }
  }
  const seg = (L0) => { for (const q of L0) { ctx.strokeStyle = q[4]; ctx.lineWidth = q[5]; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[2], q[3]); ctx.stroke(); } };
  ctx.globalCompositeOperation = 'source-over'; seg(backS); seg(frontS);
  ctx.globalCompositeOperation = 'lighter'; seg(lit);
  for (const d of dots) glow(ctx, d[0], d[1], 12 * s, d[2], d[3]);
  // embers flung off the funnel
  for (let i = 0; i < 9; i++) { const q = T * 6 + i * 0.7 + seed, u = (T * 0.9 + i * 0.111) % 1, rr = rad(u) * 1.25 + 6; glow(ctx, x + sway(u) + Math.cos(q) * rr, y - h * u + Math.sin(q) * rr * 0.3, 7 * s, i % 2 ? L.f : L.h, 0.9 * a); }
  // lightning crackling round it (re-rolled every frame = a flicker)
  for (let i = 0; i < 2; i++) {
    const u0 = 0.1 + Math.random() * 0.45, u1 = Math.min(1, u0 + 0.25 + Math.random() * 0.3), sd = Math.random() < 0.5 ? -1 : 1;
    bolt(ctx, x + sway(u0) + sd * rad(u0) * 1.05, y - h * u0, x + sway(u1) + sd * rad(u1) * 1.2, y - h * u1, L.zap, L.zap2, L.solid, a, 9 * s, 5, s);
  }
  ctx.restore();
}

function skill(world, p, aim) {
  const b = S(p).skill, L = lookOf(b.style);
  const ang0 = aim && aim.angle != null ? aim.angle : ((p.facing || 1) > 0 ? 0 : Math.PI);
  p.facing = Math.cos(ang0) >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'FIRE TORNADO', L.h); shout(p, 'tornado', 0.8, 1.4);
  sfx(world, 'fire', p.x, { pitch: 0.7, vol: 0.55 }); sfx(world, 'thunder', p.x, { pitch: 1.6, vol: 0.3 }); sfx(world, 'whoosh', p.x, { pitch: 0.8, vol: 0.4 });
  world.fx.ring(p.x, p.y, 10, 120, L.solid, 0.35, 7); world.fx.ring(p.x, p.y, 10, 110, L.c, 0.35, 5);
  const run = { tornadoes: [], hits: 0, lv: {} };
  for (let k = 0; k < b.count; k++) {
    const a = ang0 + (k - (b.count - 1) / 2) * b.spread, dx = Math.cos(a), dy = Math.sin(a) * SQ;   // ground plane: depth squashed
    const off = (k - (b.count - 1) / 2) * b.lane, lead = [-110, 30, -50][k % 3];   // side by side in depth, staggered so all 3 read
    const tn = { x: p.x + dx * (40 + lead), y: p.y + dy * 40 + off, dx, dy, dist: 0, hit: new Set(), seed: k * 2.1 + Math.random(), done: false };
    run.tornadoes.push(tn);
    spawnEffect(world, { x: tn.x, y: tn.y, life: b.len / b.speed + 0.5, topLayer: true, update(e, w, dt) {
      if (tn.done) return;
      const st = b.speed * dt; tn.x += tn.dx * st; tn.y += tn.dy * st; tn.dist += st; e.x = tn.x; e.y = tn.y;
      for (const f of areaFoesOf(w, p)) {   // AREA: the tornado sweeps a lane
        if (tn.hit.has(f)) continue;
        const ex = (f.x - tn.x) / b.hitR, ey = (f.y - tn.y) / (b.hitR * SQ);
        if (ex * ex + ey * ey > 1) continue;
        tn.hit.add(f);
        dealDamage(w, f, b.dmg, { source: p, kind: 'fire', dmgType: 'magic', isSkill: true, aoe: true, crit: false, color: L.c, flash: 0.1 });
        const [bl, sl] = scorch(f, p, b.lv, b.slow, b.slowDur); run.hits++; run.lv[f.id || f.x] = [bl, sl];
        floatLabel(w, f, `BURN Lv${bl} + SHOCK Lv${sl}`, L.zap2);
        w.particles.burst('spark', f.x, hy(f), 12, { colors: [WHITE, L.zap, L.f], speed: 1.3 });
        sfx(w, 'fire', f.x, { pitch: 1.3, vol: 0.3 });
      }
      if (Math.random() < 0.5) w.particles.emit('fire', tn.x + (Math.random() - 0.5) * 50, tn.y - Math.random() * 90, { n: 1, size: 0.8 });
      if (tn.dist >= b.len) { tn.done = true; tn.endT = e.t; }
    }, top(e, ctx, w) {
      const T = (w && w.time) || e.t, grow = Math.min(1, e.t / 0.18), fade = tn.done ? Math.max(0, 1 - (e.t - tn.endT) / 0.4) : 1;
      if (fade <= 0) return;
      tornado(ctx, tn.x, tn.y, 170 * b.size * (0.5 + 0.5 * grow), b.size * (0.6 + 0.4 * grow), fade, T, L, tn.seed);
    }, lights(e, Lt) { if (!tn.done) Lt.add(tn.x, tn.y - 70, 170, { color: L.c, intensity: 0.75, glow: 0.45 }); } });
  }
  return run;
}

// ================================================================================================== ult beam designs
function beamFrame(x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1; return { dx, dy, len, nx: -dy / len, ny: dx / len, ang: Math.atan2(dy, dx) }; }
function bandFn(ctx, x0, y0, x1, y1) { return (lw, c, a) => { ctx.strokeStyle = rgba(c, a); ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }; }
/** A hex rune: solid under-stroke + glowing turning hexagon, inner ring and glowing corners. */
function hexRune(ctx, x, y, r, rot, L, a) {
  const pts = []; for (let i = 0; i < 6; i++) { const q = rot + i * TAU / 6; pts.push([x + Math.cos(q) * r, y + Math.sin(q) * r]); }
  const poly = () => { ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); };
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.7 * a); ctx.lineWidth = 8; poly(); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.zap, a); ctx.lineWidth = 3; poly(); ctx.stroke();
  ctx.strokeStyle = rgba(L.f, 0.8 * a); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, TAU); ctx.stroke();
  for (const [px, py] of pts) glow(ctx, px, py, 10, L.zap2, 0.9 * a);
}
/** Phoenix Lance: two burning feather wings spread behind her while she charges / fires. */
function wings(ctx, p, h, L, T, ch, a) {
  const f = p.facing || 1, bx = p.x - f * 8, by = p.y - h * 0.62, span = h * (0.65 + 0.5 * ch), flap = Math.sin(T * 7) * 0.08, A = a * (0.4 + 0.6 * ch);
  const back = f > 0 ? Math.PI : 0;   // the wings open behind her
  ctx.save(); ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const q = back + side * f * (0.3 + k * 0.17 + flap) * -1, len = span * (1 - Math.abs(k - 3) * 0.07);
      const ex = bx + Math.cos(q) * len, ey = by + Math.sin(q) * len * 0.85, mx = (bx + ex) / 2 - Math.sin(q) * 12 * side, my = (by + ey) / 2 + Math.cos(q) * 12 * side;
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.85 * A); ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(k % 2 ? L.c : L.zap, 0.8 * A); ctx.lineWidth = 7; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(k % 2 ? L.f : L.c, 0.9 * A); ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = rgba(L.h, 0.7 * A); ctx.lineWidth = 2; ctx.stroke();
      glow(ctx, ex, ey, 16, k % 3 ? L.f : L.zap, 0.8 * A);
    }
  }
  ctx.restore();
}
const BEAM = {
  // a: Twin Serpent - core band + two twisting fire / lightning ribbons + lightning wrapped along
  serpent(ctx, x0, y0, x1, y1, W, L, T, a) {
    const F = beamFrame(x0, y0, x1, y1), band = bandFn(ctx, x0, y0, x1, y1);
    ctx.save(); ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'source-over'; band(W * 1.7, L.solid, 0.7 * a); band(W * 1.1, L.c, 0.55 * a);
    ctx.globalCompositeOperation = 'lighter'; band(W * 2.4, L.c, 0.16 * a); band(W * 1.2, L.c, 0.45 * a); band(W * 0.7, L.f, 0.85 * a); band(W * 0.32, L.h, a); band(W * 0.12, WHITE, a);
    for (let r = 0; r < 2; r++) {
      ctx.strokeStyle = rgba(r ? L.f : L.zap, 0.9 * a); ctx.lineWidth = 5; ctx.beginPath();
      for (let i = 0; i <= 24; i++) { const u = i / 24, off = Math.sin(u * 18 - T * 26 + r * Math.PI) * W * 0.55; const x = x0 + F.dx * u + F.nx * off, y = y0 + F.dy * u + F.ny * off; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) bolt(ctx, x0, y0, x1 + (Math.random() - 0.5) * 20, y1 + (Math.random() - 0.5) * 20, L.zap, L.zap2, L.solid, a, W * 0.7, Math.max(6, Math.round(F.len / 40)), 1);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.45 * a); ctx.beginPath(); ctx.arc(x1, y1, W * 1.3, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x1, y1, W * 3.2, L.c, 0.9 * a); glow(ctx, x1, y1, W * 1.4, L.h, a);
    for (let i = 0; i < 5; i++) { const q = Math.random() * TAU, rr = W * (1.2 + Math.random() * 1.6); bolt(ctx, x1, y1, x1 + Math.cos(q) * rr, y1 + Math.sin(q) * rr, L.zap, L.zap2, L.solid, a, 6, 4, 0.8); }
    ctx.restore();
  },
  // b: Phoenix Lance - a flaming spear: tapered body, racing flame chevrons, side feathers, a feather-flower burst on the target
  phoenix(ctx, x0, y0, x1, y1, W, L, T, a) {
    const F = beamFrame(x0, y0, x1, y1), N = 16;
    const wd = (u, ph) => W * (0.35 + 0.75 * Math.pow(u, 0.8)) * (1 + 0.08 * Math.sin(u * 20 - T * 30 + ph));
    const body = (k, col, al, mode) => {   // tapered lance: thin at her, widest at the target, a point past it
      ctx.globalCompositeOperation = mode; ctx.fillStyle = rgba(col, al); ctx.beginPath();
      for (let i = 0; i <= N; i++) { const u = i / N, d = wd(u, 0) * k; ctx.lineTo(x0 + F.dx * u + F.nx * d, y0 + F.dy * u + F.ny * d); }
      ctx.lineTo(x1 + F.dx / F.len * W * k * 1.4, y1 + F.dy / F.len * W * k * 1.4);
      for (let i = N; i >= 0; i--) { const u = i / N, d = wd(u, 1) * k; ctx.lineTo(x0 + F.dx * u - F.nx * d, y0 + F.dy * u - F.ny * d); }
      ctx.closePath(); ctx.fill();
    };
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    body(0.95, L.solid, 0.7 * a, 'source-over'); body(0.7, L.c, 0.55 * a, 'source-over');
    body(1.3, L.c, 0.22 * a, 'lighter'); body(0.7, L.f, 0.75 * a, 'lighter'); body(0.32, L.h, a, 'lighter'); body(0.12, WHITE, a, 'lighter');
    for (let k = 0; k < 9; k++) {   // flame chevrons racing to the target
      const u = (T * 2.2 + k / 9) % 1, cx = x0 + F.dx * u, cy = y0 + F.dy * u, d = wd(u, 0) * 0.9, bk = W * 0.7;
      const px = cx - F.dx / F.len * bk, py = cy - F.dy / F.len * bk;
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.5 * a); ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(px + F.nx * d, py + F.ny * d); ctx.lineTo(cx, cy); ctx.lineTo(px - F.nx * d, py - F.ny * d); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(k % 2 ? L.h : L.f, 0.95 * a); ctx.lineWidth = 3.5; ctx.stroke();
    }
    for (let k = 0; k < 14; k++) {   // feathers flaring off the sides, swept back
      const u = (k / 14 + T * 0.6) % 1, sd = k % 2 ? 1 : -1, d = wd(u, 0), bx = x0 + F.dx * u + F.nx * d * sd, by = y0 + F.dy * u + F.ny * d * sd;
      const q = F.ang + Math.PI - sd * 0.7, ln = W * 0.9 * (1 - u * 0.3), ex = bx + Math.cos(q) * ln, ey = by + Math.sin(q) * ln;
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.45 * a); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(k % 3 ? L.f : L.zap, 0.9 * a); ctx.lineWidth = 4; ctx.stroke();
      glow(ctx, ex, ey, 9, L.f, 0.7 * a);
    }
    bolt(ctx, x0, y0, x1, y1, L.zap, L.zap2, L.solid, a, W * 0.35, Math.max(6, Math.round(F.len / 45)), 0.8);   // a pink lightning thread
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.5 * a); ctx.beginPath(); ctx.arc(x1, y1, W * 1.4, 0, TAU); ctx.fill();
    for (let k = 0; k < 10; k++) {   // feather-flower burst on the target
      const q = T * 2 + k * TAU / 10, r = W * (1.6 + 0.25 * Math.sin(T * 12 + k)), fx = x1 + Math.cos(q) * r * 0.6, fy = y1 + Math.sin(q) * r * 0.6;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.45 * a); ctx.beginPath(); ctx.ellipse(fx, fy, r * 0.55, r * 0.2, q, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(k % 2 ? L.f : L.c, 0.85 * a); ctx.beginPath(); ctx.ellipse(fx, fy, r * 0.48, r * 0.15, q, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x1, y1, W * 3, L.c, 0.8 * a); glow(ctx, x1, y1, W * 1.3, L.h, a);
    ctx.restore();
  },
  // c: Thunder Rail - a braid of 3 thick lightning bolts, energy rings + fire orbs shooting down it, hex runes, sky strikes on the target
  rail(ctx, x0, y0, x1, y1, W, L, T, a) {
    const F = beamFrame(x0, y0, x1, y1), band = bandFn(ctx, x0, y0, x1, y1);
    ctx.save(); ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'source-over'; band(W * 1.6, L.solid, 0.85 * a); band(W * 0.9, L.c, 0.6 * a);
    ctx.globalCompositeOperation = 'lighter'; band(W * 2.2, L.c, 0.16 * a); band(W * 0.9, L.c, 0.4 * a);
    for (let i = 0; i < 3; i++) bolt(ctx, x0, y0, x1, y1, i === 1 ? L.zap2 : L.zap, L.zap2, L.solid, a, W * 0.45, Math.max(8, Math.round(F.len / 28)), 1.8);
    band(W * 0.18, WHITE, a);
    for (let k = 0; k < 7; k++) {   // energy rings across the rail + fire orbs between them, all racing to the target
      const u = (T * 3 + k / 7) % 1, cx = x0 + F.dx * u, cy = y0 + F.dy * u, rr = W * (0.9 + 0.3 * Math.sin(u * Math.PI));
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.6 * a); ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(cx, cy, rr * 0.32, rr, F.ang, 0, TAU); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.zap, a); ctx.lineWidth = 3.5; ctx.stroke();
      const u2 = (u + 0.5 / 7) % 1, ox = x0 + F.dx * u2, oy = y0 + F.dy * u2;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.6 * a); ctx.beginPath(); ctx.arc(ox, oy, W * 0.42, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, ox, oy, W * 0.9, L.f, 0.95 * a); glow(ctx, ox, oy, W * 0.35, L.h, a);
    }
    hexRune(ctx, x0, y0, W * 1.1, T * 4, L, a);
    hexRune(ctx, x1, y1, W * 1.6, -T * 3, L, a);
    for (let i = 0; i < 2; i++) { const sx = x1 + (Math.random() - 0.5) * 60; bolt(ctx, sx, y1 - 420, x1 + (Math.random() - 0.5) * 16, y1, L.zap, L.zap2, L.solid, a * (Math.random() < 0.6 ? 1 : 0.4), 26, 9, 1.4); }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x1, y1, W * 3, L.c, 0.85 * a); glow(ctx, x1, y1, W * 1.6, L.f, 0.8 * a); glow(ctx, x1, y1, W * 0.8, L.h, a);
    ctx.restore();
  },
};

// ================================================================================================== ult: Heaven Fire Beam
function ult(world, p, aim) {
  const b = S(p).ult, L = XQ_ULT[b.style] || XQ_ULT.a, h = (p.height || 108) * (p.scaleK || 1);
  let tgt = hyyTarget(world, p, aim, b.reach);
  const run = { tgt, ticks: 0, dmg: 0, line: 0, lineHit: new Set(), blast: 0, done: false, design: L.kind };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); run.done = true; return run; }
  p.facing = tgt.x >= p.x ? 1 : -1;
  p.casting = Math.max(p.casting || 0, b.charge + b.dur + 0.15); p.poseF = 2; p.poseT = b.charge;
  floatLabel(world, p, 'HEAVEN FIRE BEAM', L.h); shout(p, 'beam', 1, 2.2, true);
  world.fx.flashScreen && world.fx.flashScreen(L.f, 0.18, 0.3);
  sfx(world, 'magic', p.x, { pitch: 0.6, vol: 0.55 }); sfx(world, 'thunder', p.x, { pitch: 1.2, vol: 0.35 });
  const PET = []; for (let i = 0; i < 14; i++) PET.push([Math.random() * TAU, 0.6 + Math.random() * 0.8, 0.6 + Math.random(), i % 3]);
  const o = { t: 0, tick: b.tick * 0.5, firing: false, end: false, tx: tgt.x, ty: hy(tgt) };
  spawnEffect(world, { x: p.x, y: p.y, life: b.charge + b.dur + 0.9, topLayer: true, update(e, w, dt) {
    if (run.done) return;
    o.t += dt;
    if (gone(p)) { run.done = true; o.end = true; o.endT = e.t; return; }
    if (!live(tgt)) {   // the target fell: jump to the next foe nearest it, else stop
      let nb = null, bd = Infinity;
      for (const f of foesOf(w, p)) { if (Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - o.tx, f.y - o.ty); if (d < bd) { bd = d; nb = f; } }
      if (nb) tgt = run.tgt = nb; else { run.done = true; o.end = true; o.endT = e.t; return; }
    }
    o.tx = tgt.x; o.ty = hy(tgt); p.facing = tgt.x >= p.x ? 1 : -1;
    const m = handPos(p, Math.atan2(o.ty - (p.y - h * 0.6), tgt.x - p.x)); o.mx = m.x; o.my = m.y - (m.z || 0);
    if (o.t < b.charge) { if (Math.random() < 0.6) w.particles.emit('spark', p.x + (Math.random() - 0.5) * 90, p.y - Math.random() * h, { n: 1, colors: [WHITE, L.zap, L.aura], speed: 0.4 }); return; }
    if (!o.firing) { o.firing = true; w.shake(4, 0.2); sfx(w, 'laser', p.x, { pitch: 0.7, vol: 0.6 }); sfx(w, 'fire', p.x, { pitch: 0.6, vol: 0.5 }); }
    p.poseF = 3; p.poseT = 0.2;
    o.tick -= dt;
    if (o.tick <= 0) {
      o.tick += b.tick; run.ticks++;
      run.dmg += dealDamage(w, tgt, b.tickDmg, { source: p, kind: 'fire', dmgType: 'magic', isUlt: true, crit: false, color: L.c, flash: 0.08 }) || 0;
      // foes standing ON the beam line (between her and the target) are scorched too
      const ax = p.x, ay = p.y, bx = tgt.x, by = tgt.y, vx = bx - ax, vy = by - ay, vv = vx * vx + vy * vy || 1;
      for (const f of areaFoesOf(w, p)) {   // AREA: the beam line
        if (f === tgt) continue;
        const u = ((f.x - ax) * vx + (f.y - ay) * vy) / vv; if (u < 0 || u > 1) continue;
        if (Math.hypot(ax + vx * u - f.x, (ay + vy * u - f.y) / SQ) > b.lineW) continue;
        if (dealDamage(w, f, b.tickDmg, { source: p, kind: 'fire', dmgType: 'magic', isUlt: true, crit: false, aoe: true, outMul: b.lineMul, color: L.c, flash: 0.05 }) > 0) { run.line++; run.lineHit.add(f); }
      }
      w.particles.burst('spark', tgt.x, o.ty, 6, { colors: [WHITE, L.zap, L.f], speed: 1.2 });
      if (run.ticks % 4 === 1) sfx(w, 'thunder', tgt.x, { pitch: 1.4 + Math.random() * 0.3, vol: 0.25 });
    }
    if (o.t >= b.charge + b.dur) {   // the closing blast on the target
      run.blast = dealDamage(w, tgt, b.blast, { source: p, kind: 'fire', dmgType: 'magic', isUlt: true, crit: false, color: L.h, flash: 0.2 }) || 0;
      run.dmg += run.blast; run.done = true; o.end = true; o.endT = e.t;
      w.fx.ring(tgt.x, tgt.y, 10, 170, L.solid, 0.45, 9); w.fx.ring(tgt.x, tgt.y, 10, 160, L.c, 0.45, 6); w.fx.ring(tgt.x, tgt.y, 10, 120, L.zap, 0.35, 4);
      w.particles.burst('spark', tgt.x, o.ty, 30, { colors: [WHITE, L.h, L.zap, L.f, L.c], speed: 2.2 });
      w.particles.burst('fire', tgt.x, o.ty, 16, { speed: 1.6 });
      w.shake(7, 0.3); sfx(w, 'explosion', tgt.x, { pitch: 0.9, vol: 0.6 }); sfx(w, 'thunder', tgt.x, { pitch: 0.8, vol: 0.45 });
    }
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t, fadeOut = o.end ? Math.max(0, 1 - (e.t - o.endT) / 0.45) : 1;
    if (fadeOut <= 0 || o.mx == null) return;
    const ch = Math.min(1, o.t / Math.max(0.01, b.charge)), cx = p.x, cy = p.y - h * 0.5;
    ctx.save();
    // ---- her aura: a solid ring under, a glowing turning rune ring, rising glowing petals + sparks
    const R = 70 + 20 * ch;
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.25 * fadeOut); ctx.beginPath(); ctx.ellipse(p.x, p.y, R, R * SQ, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.solid, 0.7 * fadeOut); ctx.lineWidth = 8; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, cx, cy, h * 1.1, L.aura, 0.45 * fadeOut * (0.5 + 0.5 * ch));
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.5 * fadeOut); ctx.lineWidth = 9;
    for (let i = 0; i < 3; i++) { const a0 = T * 2.5 + i * TAU / 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, R, R * SQ, 0, a0, a0 + 1.4); ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.aura, 1 * fadeOut); ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) { const a0 = T * 2.5 + i * TAU / 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, R, R * SQ, 0, a0, a0 + 1.4); ctx.stroke(); }
    ctx.strokeStyle = rgba(L.zap, 0.8 * fadeOut); ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const a0 = -T * 3.5 + i * TAU / 4; ctx.beginPath(); ctx.ellipse(p.x, p.y, R * 0.7, R * 0.7 * SQ, 0, a0, a0 + 0.8); ctx.stroke(); }
    for (const [q0, rr, sp, ci] of PET) {
      const u = (T * 0.5 * sp + q0) % 1, q = q0 + T * sp * 2, x = p.x + Math.cos(q) * R * rr, y = p.y - u * h * 1.3 + Math.sin(q) * R * rr * SQ * 0.5;
      const c = ci === 0 ? L.aura : ci === 1 ? L.f : L.zap, k = Math.sin(u * Math.PI) * fadeOut;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.5 * k); ctx.beginPath(); ctx.ellipse(x, y, 6, 3.5, q, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(c, 0.95 * k); ctx.beginPath(); ctx.ellipse(x, y, 5, 2.6, q, 0, TAU); ctx.fill(); glow(ctx, x, y, 13, c, 0.6 * k);
    }
    // ---- charge: a growing orb on the sceptre
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.6 * fadeOut); ctx.beginPath(); ctx.arc(o.mx, o.my, 10 + 16 * ch, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, o.mx, o.my, 30 + 50 * ch, L.c, 0.85 * fadeOut); glow(ctx, o.mx, o.my, 12 + 16 * ch, L.h, fadeOut);
    if (L.kind === 'phoenix') wings(ctx, p, h, L, T, ch, fadeOut);
    if (o.firing || o.end) BEAM[L.kind](ctx, o.mx, o.my, o.tx, o.ty, b.width * (1 + 0.12 * Math.sin(T * 30)) * fadeOut, L, T, fadeOut);
    ctx.restore();
  }, lights(e, Lt) {
    if (o.mx == null || o.end) return;
    Lt.add(p.x, p.y - h * 0.5, 200, { color: L.aura, intensity: 0.6, glow: 0.4 });
    if (o.firing) { Lt.add(o.tx, o.ty, 260, { color: L.c, intensity: 0.9, glow: 0.6 }); Lt.add((o.mx + o.tx) / 2, (o.my + o.ty) / 2, 240, { color: L.f, intensity: 0.7, glow: 0.4 }); }
  } });
  return run;
}

export const ABILITIES_XIAOQIAO = {
  xiaoqiao_basic: { cast: basic },
  xiaoqiao_skill: { cast: skill },
  xiaoqiao_ult: { cast: ult },
};
