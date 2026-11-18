// LADY BIAN เปียนซี (C094, class mage = AD, ONE open blue silk folding fan with silver tassels; MyTeam Warlords 2026-10-31). Art = design
// c094_bianshi #3 (assets/src/c094_bianshi/install_bsi_hero.py). User kit: "สกิล ดึงศัตรูเข้าหาตัว ศัตรูที่โดนดึงขยับ/ทำอะไรไม่ได้ 3 วิ /
// อัลติ ปล่อยลูกบอลน้ำโจมตีศัตรู เด้งไปมาได้ 6 ครั้ง ถ้ามีศัตรูตัวเดียวโดนแค่ครั้งเดียว ถ้าอยู่ใกล้กันหลายตัวเด้งไปมาทำดาเมจ ทุกครั้งที่โดน
// slow 25% สวยๆเรืองแสง / skill 3 แบบ ult 3 แบบ (ult คนละดีไซน์)".
//   bianshi_basic  Water Silk Note  a small glowing water orb from the fan (HeroProjectile 'orb'), `dmg` magic
//   bianshi_skill  Silk Tide        glowing water-silk RIBBONS flow out of her fan to every foe within `r` of HER: each takes `dmg` magic;
//                                   every GROUND foe is DRAGGED toward her over `pullT` s, ending `near` px from her (bosses only x bossPull
//                                   of the way, knockResist trims normal foes up to half; FLYING foes are not pulled and not stunned - they
//                                   only take the damage), and is STUNNED `stun` (3) s (combat.js applyStatus, the shared stun: ccResist
//                                   shortens it on bosses). One stun per foe per cast (no stunlock: the next cast needs the cooldown).
//   bianshi_ult    Leaping Water Orb  a glowing WATER ORB flies from her fan to the foe nearest the aim (<= `reach`) and BOUNCES: each hit
//                                   = `dmg` magic + SLOW `slow` (25%) for `slowDur` s (the shared slow). After a hit it jumps to a live foe
//                                   within `bounceR` of the foe it just hit - the one it has hit the FEWEST times this cast, the nearest on a
//                                   tie - never the same foe twice in a row (it comes back to a foe after another one). At most `hits` (6) hits per cast. No other foe in range -> the orb fades: with a
//                                   lone foe it hits exactly ONCE.
//   Trait Flowing Grace             her Water Silk Notes deal +`bonus` (20%) to SLOWED or STUNNED foes (KIT_HOOKS.outgoing.bianshi)
// Skill looks (stats.skill.style, colour themes of the same silk tide): a Azure Ribbon (default)  b Silver Moon  c Twilight Indigo (BSI_LOOK)
// Ult DESIGNS (stats.ult.style, independent of the skill look; different designs, not recolours) (BSI_ULT):
//   a Moon Pearl     a glowing silver-white water PEARL that leaves a trail of silver ripple rings; each hit = a ring splash + moon glint
//   b Koi Spirit     a translucent water KOI fish that leaps in arcs from foe to foe, tail fluttering, bubbles behind; each hit = a tall splash
//   c Lotus Droplet  a LOTUS-shaped water bubble (petals of water round a glowing droplet) that spins; each hit = splash + pale petals bursting
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { KIT_HOOKS, dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const BSI_LOOK = {
  a: { name: 'Azure Ribbon', c: '#5ad8ff', c2: '#e8fbff', silk: '#9ad0ff', silk2: '#ffffff', solid: '#14468a', d: '#081a3a' },
  b: { name: 'Silver Moon', c: '#b8d8ff', c2: '#ffffff', silk: '#e4ecff', silk2: '#c8b8ff', solid: '#3a4a7a', d: '#141a34' },
  c: { name: 'Twilight Indigo', c: '#7a8cff', c2: '#f0eeff', silk: '#ff9ad8', silk2: '#ffe0f4', solid: '#2a1c78', d: '#100a30' },
};
export const BSI_ULT = {
  a: { name: 'Moon Pearl', kind: 'pearl', L: { c: '#3ac0ff', c2: '#f4fdff', c3: '#a8ecff', solid: '#123f8a', d: '#061436' } },
  b: { name: 'Koi Spirit', kind: 'koi', L: { c: '#4ac0ff', c2: '#e8f8ff', c3: '#ffb070', solid: '#0e3a7a', d: '#061430' } },
  c: { name: 'Lotus Droplet', kind: 'lotus', L: { c: '#6ae0f0', c2: '#f4ffff', c3: '#ffb0dc', solid: '#155a7a', d: '#08202e' } },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const hgt = (t) => (t.height || 80) * (t.scaleK || 1);
const hy = (t) => t.y - hgt(t) * 0.5;
const lookOf = (style) => BSI_LOOK[style] || BSI_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function areaFoesOf(world, p) { return targetsFor(world, p.team || 'player').filter(liveA); }

// trait Flowing Grace: +bonus on her basic hits against slowed or stunned foes
KIT_HOOKS.outgoing.bianshi = (world, src, target, dmg, opts) => {
  const T = src && src.hero && src.hero.trait, s = target && target.status;
  if (!T || !T.bonus || opts.isSkill || opts.isUlt || opts.isDot || !s || !(s.stun > 0 || (s.slow && s.slow.t > 0 && s.slow.amt > 0))) return dmg;
  return dmg * (1 + T.bonus);
};

/** Stun t for `sec` s with the shared stun (ccResist shortens it). -> the seconds it got. */
function stunFoe(world, p, t, sec) {
  if (!live(t) || !t.status) return 0;
  applyStatus(t, { stun: sec, source: p });
  const got = t.status.stun || 0;
  if (t.effects && t.effects.stun) t.effects.stun.t = Math.max(got, 0.01);
  if (typeof t.interrupt === 'function' && t.kind !== 'player' && got > 0) t.interrupt(world);
  return got;
}

/** A SOLID colour halo (source-over radial fade) - the under-layer that keeps a glow visible on white snow, where 'lighter' vanishes. */
function halo(ctx, x, y, R, col, a) {
  if (a <= 0.01 || R <= 1) return;
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.55, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); ctx.restore();
}
/** A water droplet: solid under-layer, a glow and a white glint. */
function drop(ctx, x, y, r, L, a) {
  if (r < 0.8 || a <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.85 * a); ctx.beginPath(); ctx.arc(x, y, r * 1.2, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(L.c, 0.95 * a); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(WHITE, 0.9 * a); ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.38, 0, TAU); ctx.fill();
  ctx.restore();
}
/** A pale petal (solid rim under the colour). */
function petal(ctx, x, y, r, rot, col, solid, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(solid, 0.85 * a); ctx.beginPath(); ctx.ellipse(0, 0, r + 2, r * 0.55 + 2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(col, a); ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.55, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(WHITE, 0.5 * a); ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 0.12, r * 0.4, r * 0.18, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

// ================================================================================================== basic: Water Silk Note
function basic(world, p, aim) {
  const b = S(p).basic, L = lookOf((S(p).skill || {}).style), m = handPos(p, aim.angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'orb', speed: b.speed, dmg: b.dmg,
    color: L.c, core: WHITE, streak: L.solid, glow: 90, kind: 'ice', life: b.range / b.speed, radius: 14, size: 0.8,
    onHit(w, t, q) { w.particles.burst('spark', q.x, q.y - q.z, 8, { colors: [WHITE, L.c2, L.c], speed: 0.9 }); } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.5);
  sfx(world, 'ice', p.x, { vol: 0.22, pitch: 1.8 + Math.random() * 0.2 });
}

// ================================================================================================== skill: Silk Tide
/** One flowing water-silk ribbon from (x0, y0) to (x1, y1): a wavy band with a solid dark under-stroke, a water body, a twisting silk
 *  ribbon wound round it and a white glint core. ph = phase (time), k = alpha. */
function ribbon(ctx, x0, y0, x1, y1, L, k, ph, wid = 1.5) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, N = 22;
  if (k <= 0.01 || len < 6) return;
  const amp = Math.min(26, len * 0.12);
  const pt = (u, off, s) => { const w = Math.sin(u * Math.PI) * (amp * Math.sin(u * 7 - ph * 9 + s) + off); return [x0 + dx * u + nx * w, y0 + dy * u + ny * w]; };
  const line = (off, s) => { ctx.beginPath(); for (let i = 0; i <= N; i++) { const [x, y] = pt(i / N, off, s); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(L.d, 0.75 * k); ctx.lineWidth = 17 * wid; line(0, 0); ctx.stroke();
  ctx.strokeStyle = rgba(L.solid, 0.95 * k); ctx.lineWidth = 13 * wid; line(0, 0); ctx.stroke();
  ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 8 * wid; line(0, 0); ctx.stroke();
  // the silk: a thinner ribbon twisting round the water stream (its width pulses = the twist)
  for (let i = 0; i < N; i++) {
    const u = i / N, u2 = (i + 1) / N, tw = Math.abs(Math.sin(u * 9 - ph * 6));
    const [ax, ay] = pt(u, 9 * Math.sin(u * 12 - ph * 7), 1.4), [bx, by] = pt(u2, 9 * Math.sin(u2 * 12 - ph * 7), 1.4);
    ctx.strokeStyle = rgba(tw > 0.5 ? L.silk2 : L.silk, 0.95 * k); ctx.lineWidth = (2 + 5 * tw) * wid; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(WHITE, 0.75 * k); ctx.lineWidth = 3 * wid; line(0, 0); ctx.stroke();
  for (let i = 0; i < 3; i++) { const u = (ph * 1.6 + i / 3) % 1, [x, y] = pt(u, 0, 0); glow(ctx, x, y, 22 * wid, L.c, 0.7 * k); }
  ctx.restore();
}
/** A loop of silk wound round a stunned foe's waist (back half + front half + a fluttering tail). */
function silkBind(ctx, t, L, k, T) {
  const h = hgt(t), w = Math.max(26, Math.min(70, (t.r || 22) * 1.5)), y = t.y - h * 0.42;
  ctx.save(); ctx.lineCap = 'round';
  for (const [a0, a1, al] of [[Math.PI, TAU, 0.6], [0, Math.PI, 1]]) {
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.9 * k * al); ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(t.x, y, w, w * 0.32, 0, a0, a1); ctx.stroke();
    ctx.strokeStyle = rgba(L.silk, 0.95 * k * al); ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(t.x, y + Math.sin(T * 5) * 2, w, w * 0.32, 0, a0, a1); ctx.stroke();
  }
  const tx = t.x + w * 0.9, ty = y + 4; ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(L.solid, 0.9 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + 18, ty + 10 + Math.sin(T * 7) * 6, tx + 30, ty + 24 + Math.sin(T * 6) * 8); ctx.stroke();
  ctx.strokeStyle = rgba(L.silk2, 0.95 * k); ctx.lineWidth = 3.5; ctx.stroke();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, t.x, y, w * 1.1, L.c, 0.3 * k);
  for (let i = 0; i < 3; i++) { const a = T * 4 + i * TAU / 3; drop(ctx, t.x + Math.cos(a) * 20, t.y - h - 12 + Math.sin(a) * 6, 4, L, k); }
  ctx.restore();
}

function skill(world, p, aim) {
  const b = S(p).skill, L = lookOf(b.style), X = p.x, Y = p.y, R = b.r;
  const tx = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 100;
  p.facing = tx >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.55; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'SILK TIDE', L.c2); shout(p, 'silk', 0.8, 1.4);
  sfx(world, 'portal', X, { pitch: 1.5, vol: 0.4 }); sfx(world, 'ice', X, { pitch: 0.8, vol: 0.35 });
  world.fx.ring(X, Y, 10, R, L.solid, 0.4, 9); world.fx.ring(X, Y, 10, R * 0.96, L.c, 0.4, 5);
  const run = { x: X, y: Y, caught: [], pulled: new Set(), stunned: new Map(), flyers: new Set(), hits: 0 };
  for (const t of areaFoesOf(world, p)) {   // AREA: the tide ring
    const dx = t.x - X, dy = t.y - Y, d = Math.hypot(dx, dy);
    if (d > R) continue;
    if (dealDamage(world, t, b.dmg, { source: p, kind: 'ice', dmgType: 'magic', isSkill: true, crit: false, color: L.c2, flash: 0.1, knockback: 0, aoe: true }) > 0) run.hits++;
    if (!live(t)) continue;
    if (t.flying) { run.flyers.add(t); run.caught.push({ t, sx: t.x, sy: t.y, ex: t.x, ey: t.y, fly: true }); continue; }   // flyers drift above the water
    let ex = t.x, ey = t.y;
    if (d > b.near) {
      const frac = t.boss ? b.bossPull : 1 - Math.min(0.5, t.knockResist || 0), fx = X + dx / (d || 1) * b.near, fy = Y + dy / (d || 1) * b.near;
      ex = t.x + (fx - t.x) * frac; ey = t.y + (fy - t.y) * frac;
      if (world.clampPoint) { const c = world.clampPoint(ex, ey); if (c) { ex = c.x; ey = c.y; } }
      run.pulled.add(t);
    }
    run.caught.push({ t, sx: t.x, sy: t.y, ex, ey });
    run.stunned.set(t, stunFoe(world, p, t, b.stun));
    floatLabel(world, t, 'STUN', L.c2);
  }
  const FOAM = []; for (let i = 0; i < 18; i++) FOAM.push([Math.random() * TAU, 0.3 + Math.random() * 0.7, Math.random()]);
  const life = b.pullT + 0.5;
  spawnEffect(world, { x: X, y: Y, life, topLayer: true, update(e) {   // the drag: eased slide from where they stood to `near` px from her
    if (e.t > b.pullT + 0.02) return;
    const u = Math.min(1, e.t / b.pullT), ez = 1 - Math.pow(1 - u, 3);
    for (const c of run.caught) {
      if (c.fly || !live(c.t) || !run.pulled.has(c.t)) continue;
      c.t.x = c.sx + (c.ex - c.sx) * ez; c.t.y = c.sy + (c.ey - c.sy) * ez;
      if (c.t.status && c.t.status.knock) { c.t.status.knock.x = 0; c.t.status.knock.y = 0; }
    }
  }, ground(e, ctx, w) {   // a ring of water rippling out round her over the pull area
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6) * Math.max(0, 1 - e.t / life);
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R); g.addColorStop(0, rgba(L.d, 0.7 * k)); g.addColorStop(0.5, rgba(L.solid, 0.62 * k)); g.addColorStop(0.92, rgba(L.solid, 0.5 * k)); g.addColorStop(1, rgba(L.solid, 0.15 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.solid, 0.9 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    for (let i = 0; i < 3; i++) { const v = (e.t * 1.8 + i / 3) % 1, rr = R * (1 - v), a0 = T * 2 + i; ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.c, 0.85 * k * Math.sin(v * Math.PI)); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, rr, a0, a0 + 4.4); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(i === 1 ? L.silk : L.c2, 0.8 * k * Math.sin(v * Math.PI)); ctx.lineWidth = 2.5; ctx.stroke(); }   // ripples closing IN (the pull)
    ctx.fillStyle = rgba(WHITE, 0.8 * k);
    for (const [a0, r0, ph] of FOAM) { const v = (ph + e.t * 1.5) % 1, rr = R * r0 * (1 - v * 0.8), a = a0 + v * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 3, 0, TAU); ctx.fill(); }
    glow(ctx, 0, 0, R * 0.45, L.c, 0.35 * k);
    ctx.restore();
  }, top(e, ctx, w) {   // the ribbons from her fan to every foe caught (flowing in, then fading as they arrive)
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 8) * (e.t < b.pullT ? 1 : Math.max(0, 1 - (e.t - b.pullT) / 0.5));
    if (k <= 0.01) return;
    const m = handPos(p, 0), hx = m.x, hy0 = m.y - m.z;
    halo(ctx, hx, hy0, 46, L.c, 0.45 * k);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, hx, hy0, 60, L.c, 0.7 * k); glow(ctx, hx, hy0, 24, WHITE, 0.8 * k); ctx.restore();
    const grow = Math.min(1, e.t / 0.12);
    for (const c of run.caught) {
      const t = c.t; if (!live(t)) continue;
      const ty = hy(t), ex = hx + (t.x - hx) * grow, ey = hy0 + (ty - hy0) * grow;
      ribbon(ctx, hx, hy0, ex, ey, L, k * (c.fly ? 0.6 : 1), T + c.sx * 0.01, c.fly ? 0.7 : 1);
      if (grow >= 1) { halo(ctx, t.x, ty, 34, L.c, 0.4 * k); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, t.x, ty, 44, L.c2, 0.6 * k); ctx.restore(); }
      if (Math.random() < 0.3) w.particles.emit('spark', t.x, ty, { n: 1, colors: [WHITE, L.c2, L.c], speed: 0.6 });
    }
  }, lights(e, Lt) { Lt.add(X, Y - 40, R, { color: L.c, intensity: 0.45 * Math.max(0, 1 - e.t / life), glow: 0.35 }); } });
  // the silk binding on every stunned foe while its stun lasts
  for (const [t] of run.stunned) {
    spawnEffect(world, { x: t.x, y: t.y, life: b.stun + 0.3, topLayer: true, update(e) { if (!live(t) || !(t.status && t.status.stun > 0)) e.life = Math.min(e.life, e.t + 0.01); else { e.x = t.x; e.y = t.y; } },
      top(e, ctx, w) { if (!live(t)) return; const k = Math.min(1, Math.max(0, e.t - b.pullT * 0.6) * 5); silkBind(ctx, t, L, k, (w && w.time) || e.t); } });
  }
  return run;
}

// ================================================================================================== ult: Leaping Water Orb (3 DESIGNS)
/** design a: a silver-white water pearl (solid rim, pearly gradient, moon glint, ripple halo). */
function drawPearl(ctx, x, y, vx, vy, L, T, k, s = 1) {
  const r = 17 * s;
  halo(ctx, x, y, r * 3.2, L.c, 0.5 * k);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 4, L.c, 0.7 * k); glow(ctx, x, y, r * 2, L.c2, 0.6 * k); ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.d, k); ctx.beginPath(); ctx.arc(x, y, r + 3, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r); g.addColorStop(0, rgba(WHITE, k)); g.addColorStop(0.45, rgba(L.c3, k)); g.addColorStop(0.85, rgba(L.c, k)); g.addColorStop(1, rgba(L.solid, k));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.9 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r * 0.72, T * 3, T * 3 + 2.2); ctx.stroke();   // swirling water inside
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(WHITE, k); ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.16, -0.6, 0, TAU); ctx.fill();
  for (let i = 0; i < 2; i++) { const a = T * 5 + i * Math.PI; ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * 0.5, a * 0.3 + i, 0, TAU); ctx.stroke(); }   // two silver orbit rings
  ctx.restore();
}
/** design b: a translucent water koi swimming along (vx, vy), tail fluttering. */
function drawKoi(ctx, x, y, vx, vy, L, T, k, s = 1) {
  const a = Math.atan2(vy, vx || 0.0001), z = 26 * s;
  halo(ctx, x, y, z * 2.6, L.c, 0.45 * k);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, z * 3.2, L.c, 0.65 * k); ctx.restore();
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (Math.cos(a) < 0) ctx.scale(1, -1);
  const wig = Math.sin(T * 18) * 0.35;
  const body = (m) => { ctx.beginPath(); ctx.moveTo(z * 1.0 * m, 0); ctx.bezierCurveTo(z * 0.8 * m, -z * 0.55 * m, -z * 0.5 * m, -z * 0.5 * m, -z * 0.9 * m, Math.sin(wig) * 4); ctx.bezierCurveTo(-z * 0.5 * m, z * 0.5 * m, z * 0.8 * m, z * 0.55 * m, z * 1.0 * m, 0); ctx.closePath(); };
  const tail = (m) => { ctx.save(); ctx.translate(-z * 0.85, 0); ctx.rotate(wig); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-z * 0.5, -z * 0.9 * m, -z * 0.95, -z * 0.7 * m); ctx.quadraticCurveTo(-z * 0.6, 0, -z * 0.95, z * 0.7 * m); ctx.quadraticCurveTo(-z * 0.5, z * 0.9 * m, 0, 0); ctx.closePath(); ctx.restore(); };
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.d, 0.95 * k); tail(1.15); ctx.fill(); body(1.12); ctx.fill();
  for (const sd of [-1, 1]) { ctx.fillStyle = rgba(L.solid, 0.95 * k); ctx.beginPath(); ctx.ellipse(z * 0.15, sd * z * 0.45, z * 0.32, z * 0.12, sd * 0.7 + wig * 0.5, 0, TAU); ctx.fill(); }   // side fins
  const g = ctx.createLinearGradient(0, -z * 0.5, 0, z * 0.5); g.addColorStop(0, rgba(L.c2, 0.95 * k)); g.addColorStop(0.5, rgba(L.c, 0.95 * k)); g.addColorStop(1, rgba(L.solid, 0.95 * k));
  ctx.fillStyle = g; tail(1); ctx.fill(); body(1); ctx.fill();
  ctx.fillStyle = rgba(L.c3, 0.9 * k); ctx.beginPath(); ctx.ellipse(z * 0.2, -z * 0.12, z * 0.28, z * 0.16, 0.3, 0, TAU); ctx.fill();   // koi patches
  ctx.beginPath(); ctx.ellipse(-z * 0.35, z * 0.1, z * 0.2, z * 0.12, -0.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.85 * k); ctx.lineWidth = 2; body(1); ctx.stroke();
  ctx.fillStyle = rgba(L.d, k); ctx.beginPath(); ctx.arc(z * 0.68, -z * 0.14, z * 0.08, 0, TAU); ctx.fill();   // eye
  ctx.strokeStyle = rgba(L.c3, 0.9 * k); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(z * 0.95, z * 0.05); ctx.quadraticCurveTo(z * 1.2, z * 0.25, z * 1.3, z * 0.15 + Math.sin(T * 9) * 3); ctx.stroke();   // whisker
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(WHITE, 0.6 * k); ctx.beginPath(); ctx.ellipse(z * 0.3, -z * 0.28, z * 0.35, z * 0.08, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
/** design c: a lotus-shaped water bubble: water petals round a glowing droplet, slowly spinning. */
function drawLotus(ctx, x, y, vx, vy, L, T, k, s = 1) {
  const r = 18 * s;
  halo(ctx, x, y, r * 3, L.c, 0.45 * k);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3.6, L.c, 0.65 * k); glow(ctx, x, y, r * 1.8, L.c3, 0.35 * k); ctx.restore();
  ctx.save(); ctx.translate(x, y); ctx.rotate(T * 2);
  ctx.globalCompositeOperation = 'source-over';
  for (let ring = 0; ring < 2; ring++) {
    const n = 8, len = r * (ring ? 1.0 : 1.5), wd = r * (ring ? 0.4 : 0.48), off = ring ? Math.PI / 8 : 0;
    for (let i = 0; i < n; i++) {
      const q = i * TAU / n + off;
      ctx.save(); ctx.rotate(q);
      const shape = (m) => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(wd * m, len * 0.45, 0, len * m); ctx.quadraticCurveTo(-wd * m, len * 0.45, 0, 0); ctx.closePath(); };
      ctx.fillStyle = rgba(L.solid, 0.95 * k); shape(1.12); ctx.fill();
      const g = ctx.createLinearGradient(0, 0, 0, len); g.addColorStop(0, rgba(L.c, 0.95 * k)); g.addColorStop(1, rgba(ring ? L.c2 : L.c3, 0.95 * k));
      ctx.fillStyle = g; shape(1); ctx.fill();
      ctx.restore();
    }
  }
  ctx.fillStyle = rgba(L.d, k); ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, TAU); ctx.fill();
  const g2 = ctx.createRadialGradient(-r * 0.15, -r * 0.15, 1, 0, 0, r * 0.48); g2.addColorStop(0, rgba(WHITE, k)); g2.addColorStop(1, rgba(L.c, k));
  ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, r * 0.48, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, r * 0.9, WHITE, 0.7 * k);
  ctx.restore();
}
const ORB = { pearl: drawPearl, koi: drawKoi, lotus: drawLotus }, ORB_K = 1.6, TRAIL_K = 1.7;   // the orb + trail drawn big so they read in a crowd

/** The trail behind the orb (own per design): a silver ripple chain (pearl), bubbles (koi), drifting petals + droplets (lotus). */
function drawTrail(ctx, run, kind, L, T, k) {
  const tr = run.trail, n = tr.length;
  if (n < 2) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // a solid water stream under everything
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 1; i < n; i++) { const q = i / n; ctx.strokeStyle = rgba(L.solid, 0.8 * q * k); ctx.lineWidth = 16 * q * TRAIL_K; ctx.beginPath(); ctx.moveTo(tr[i - 1][0], tr[i - 1][1]); ctx.lineTo(tr[i][0], tr[i][1]); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i < n; i++) { const q = i / n; ctx.strokeStyle = rgba(L.c, 0.9 * q * k); ctx.lineWidth = 8 * q * TRAIL_K; ctx.beginPath(); ctx.moveTo(tr[i - 1][0], tr[i - 1][1]); ctx.lineTo(tr[i][0], tr[i][1]); ctx.stroke(); }
  ctx.restore();
  for (let i = 0; i < n; i += 3) {
    const q = i / n, [x, y] = tr[i];
    if (kind === 'pearl') { ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.7 * q * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y, 14 * (1.6 - q), 6 * (1.6 - q), 0, 0, TAU); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.85 * q * k); ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
    else if (kind === 'koi') drop(ctx, x + Math.sin(i * 1.7 + T * 4) * 8, y + Math.cos(i * 1.3) * 6, 2.5 + 3 * q, L, q * k);
    else if (i % 6 === 0) petal(ctx, x + Math.sin(i + T * 3) * 9, y + Math.cos(i * 1.7) * 7, 6, i + T * 4, L.c3, L.solid, q * k); else drop(ctx, x, y, 2.5 * q + 1, L, q * k);
  }
}

/** One hit splash (own per design) at foe t: a ring splash + moon glint (pearl), a tall splash column + jumping drops (koi),
 *  a splash + pale water petals bursting (lotus). Every one starts with a solid disc under the glow. */
function hitSplash(world, t, kind, L) {
  const X = t.x, Y = t.y, H = hgt(t), cy = Y - H * 0.5;
  world.particles.burst('spark', X, cy, 14, { colors: [WHITE, L.c2, L.c, L.c3], speed: 1.8 });
  const D = []; for (let i = 0; i < 14; i++) { const a = Math.random() * TAU; D.push([Math.cos(a) * (30 + Math.random() * 50), -(60 + Math.random() * 110), 3 + Math.random() * 3, Math.random() * TAU]); }
  spawnEffect(world, { x: X, y: Y, life: 0.75, topLayer: true, ground(e, ctx) {
    const u = e.t / 0.75, k = 1 - u;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.85 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 30 + 70 * u, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 30 + 70 * u, 0, TAU); ctx.stroke();
    if (kind === 'pearl') { ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.beginPath(); ctx.arc(0, 0, 15 + 45 * u, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx) {
    const u = e.t / 0.75, k = 1 - u;
    halo(ctx, X, cy, 50 + 30 * u, L.c, 0.5 * k);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, cy, 70 + 40 * u, L.c, 0.8 * k); glow(ctx, X, cy, 28, WHITE, k); ctx.restore();
    if (kind === 'pearl') {   // a burst of silver rings + a four-point moon glint
      ctx.save(); for (let i = 0; i < 3; i++) { const rr = 18 + (40 + i * 18) * u; ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.7 * k); ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(X, cy, rr, rr * 0.6, 0, 0, TAU); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(i ? L.c3 : L.c2, 0.9 * k); ctx.lineWidth = 2.5; ctx.stroke(); }
      const s = 46 * (1 - Math.abs(u * 2 - 0.6)); ctx.fillStyle = rgba(WHITE, k); ctx.beginPath(); ctx.moveTo(X, cy - s); ctx.lineTo(X + 5, cy); ctx.lineTo(X, cy + s); ctx.lineTo(X - 5, cy); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(X - s, cy); ctx.lineTo(X, cy - 5); ctx.lineTo(X + s, cy); ctx.lineTo(X, cy + 5); ctx.closePath(); ctx.fill(); ctx.restore();
    } else if (kind === 'koi') {   // a tall splash column of water + drops jumping out
      const h = 95 * Math.sin(Math.min(1, u * 1.6) * Math.PI) + 10, w = 10 + 18 * u;
      ctx.save(); ctx.globalCompositeOperation = 'source-over';
      const g = ctx.createLinearGradient(X, Y, X, Y - h); g.addColorStop(0, rgba(L.solid, 0.45 * k)); g.addColorStop(0.45, rgba(L.c, 0.35 * k)); g.addColorStop(1, rgba(L.c2, 0.6 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X - w, Y); ctx.quadraticCurveTo(X - w * 0.3, Y - h * 0.6, X - w * 0.9, Y - h); ctx.quadraticCurveTo(X, Y - h * 1.15, X + w * 0.9, Y - h); ctx.quadraticCurveTo(X + w * 0.3, Y - h * 0.6, X + w, Y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(WHITE, 0.9 * k); ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    } else {   // pale water petals bursting outward
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + 0.3, rr = 20 + 70 * u; petal(ctx, X + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6 + 30 * u * u, 10, a + u * 4, i % 2 ? L.c3 : L.c2, L.solid, k); }
    }
    for (const [dx, up, r, ph] of D) drop(ctx, X + dx * u, cy + up * Math.sin(u * Math.PI) * (kind === 'koi' ? 1.3 : 0.7) + 30 * u, r, L, k);
  } });
}

function ult(world, p, aim) {
  const b = S(p).ult, key = BSI_ULT[b.style] ? b.style : 'a', UD = BSI_ULT[key], L = UD.L, kind = UD.kind;
  const ax = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, ay = aim && aim.y != null ? aim.y : p.y;
  let first = null, best = Infinity;
  for (const f of foesOf(world, p)) { if (Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - ax, f.y - ay); if (d < best) { best = d; first = f; } }
  p.facing = (first ? first.x : ax) >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'LEAPING WATER ORB', L.c2); shout(p, 'orb', 1, 2, true);
  world.fx.flashScreen && world.fx.flashScreen(L.c2, 0.12, 0.25);
  sfx(world, 'portal', p.x, { pitch: 1.6, vol: 0.4 }); sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.3 });
  const m = handPos(p, Math.atan2((first ? first.y : ay) - p.y, (first ? first.x : ax) - p.x));
  const run = { design: key, kind, hits: 0, log: [], slowed: new Set(), target: first, last: null, done: false, x: m.x, y: m.y, z: m.z, sx: m.x, sy: m.y, sz: m.z, hop0: 0, trail: [], vx: p.facing, vy: 0 };
  if (!first) { run.tx = p.x + (ax - p.x > 0 ? 1 : -1) * Math.min(b.reach, Math.abs(ax - p.x) || 300); run.ty = ay; }
  run.hop0 = first ? Math.hypot(first.x - run.x, first.y - run.y) : Math.hypot(run.tx - run.x, run.ty - run.y);
  const finish = (e) => { if (run.done) return; run.done = true; e.life = Math.min(e.life, e.t + 0.45); };
  spawnEffect(world, { x: run.x, y: run.y, life: 12, topLayer: true, update(e, w, dt) {
    if (run.done) return;
    let t = run.target;
    if (t && !(run.hits ? liveA(t) : live(t))) {   // it fell mid-flight: the nearest other foe within bounceR of the orb, else fade (bounces = chain AREA: hidden heroes count)
      let nb = null, nd = b.bounceR; for (const o of (run.hits ? areaFoesOf(w, p) : foesOf(w, p))) { if (o === run.last) continue; const d = Math.hypot(o.x - run.x, o.y - run.y); if (d < nd) { nd = d; nb = o; } }
      run.target = t = nb; if (!t) { finish(e); return; }
      run.sx = run.x; run.sy = run.y; run.sz = run.z; run.hop0 = Math.hypot(t.x - run.x, t.y - run.y);
    }
    const gx = t ? t.x : run.tx, gy = t ? t.y : run.ty, gz = t ? hgt(t) * 0.6 : 30;
    const dx = gx - run.x, dy = gy - run.y, d = Math.hypot(dx, dy), mv = b.speed * dt;
    if (d > mv) { run.x += dx / d * mv; run.y += dy / d * mv; } else { run.x = gx; run.y = gy; }
    const prog = run.hop0 > 1 ? Math.min(1, 1 - Math.min(d, run.hop0) / run.hop0) : 1;
    run.z = run.sz + (gz - run.sz) * prog + Math.sin(prog * Math.PI) * Math.min(90, 30 + run.hop0 * 0.25);   // an arc between foes
    const py = run.y - run.z; if (run.trail.length) { const l = run.trail[run.trail.length - 1]; run.vx = run.x - l[0]; run.vy = py - l[1]; }
    run.trail.push([run.x, py]); if (run.trail.length > 26) run.trail.shift();
    e.x = run.x; e.y = run.y;
    if (Math.random() < 0.5) w.particles.emit('spark', run.x, py, { n: 1, colors: [WHITE, L.c2, L.c], speed: 0.5 });
    if (d > mv + 2) return;
    if (!t) { finish(e); return; }   // no foe: it fades at the aim point
    // HIT
    const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'ice', dmgType: 'magic', isUlt: true, crit: false, color: L.c2, flash: 0.15, knockback: 0, aoe: run.hits > 0 }) || 0;   // bounce hops = chain AREA
    run.hits++; run.log.push(t);
    if (live(t)) { applyStatus(t, { slow: { amt: b.slow, dur: b.slowDur }, source: p }); run.slowed.add(t); floatLabel(w, t, 'SLOW', L.c2); }
    hitSplash(w, t, kind, L);
    sfx(w, 'ice', t.x, { pitch: 1.1 + run.hits * 0.08, vol: 0.4 }); w.shake && w.shake(2, 0.08);
    run.last = t; run.target = null;
    if (run.hits >= b.hits) { finish(e); return; }
    let nb = null, nk = Infinity;   // the foe within bounceR hit the FEWEST times by this orb (ties: the nearest) - it spreads over the pack
    for (const o of areaFoesOf(w, p)) { if (o === t) continue; const q = Math.hypot(o.x - t.x, o.y - t.y); if (q > b.bounceR) continue; const kk = run.log.filter((x) => x === o).length * 1e4 + q; if (kk < nk) { nk = kk; nb = o; } }
    if (!nb) { finish(e); return; }   // nobody else close: a lone foe is hit only once
    run.target = nb; run.sx = run.x; run.sy = run.y; run.sz = hgt(t) * 0.6; run.z = run.sz; run.hop0 = Math.hypot(nb.x - run.x, nb.y - run.y);
  }, ground(e, ctx) {   // the orb's shadow-glow on the ground
    const k = run.done ? Math.max(0, (e.life - e.t) / 0.45) : Math.min(1, e.t * 8);
    ctx.save(); ctx.translate(run.x, run.y); ctx.scale(1, SQ);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(L.solid, 0.4 * k); ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 50, L.c, 0.4 * k);
    ctx.restore();
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t, k = run.done ? Math.max(0, (e.life - e.t) / 0.45) : Math.min(1, e.t * 8);
    if (k <= 0.01) return;
    drawTrail(ctx, run, kind, L, T, k);
    const s = run.done ? 1 + (1 - k) * 0.6 : 1;   // fading: it swells and dissolves
    ORB[kind](ctx, run.x, run.y - run.z, run.vx || 1, run.vy || 0, L, T, k, s * ORB_K);
  }, lights(e, Lt) { Lt.add(run.x, run.y - run.z, 160, { color: L.c, intensity: 0.6, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_BIANSHI = {
  bianshi_basic: { cast: basic },
  bianshi_skill: { cast: skill },
  bianshi_ult: { cast: ult },
};
