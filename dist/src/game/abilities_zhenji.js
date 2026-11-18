// ZHEN JI เอียนสี (C044, class mage = AD, ornate staff; MyTeam Warlords 2026-10-31). Art = design c044_zhenji #1 (+ costumes #6 / #9,
// assets/src/c044_zhenji/install_zj_hero.py / install_zj_skins.py). User kit: "สกิล ปล่อยลูกแก้วพลัง กลมๆเรืองแสงฟองๆสวยๆ พุ่งใส่ศัตรู ติดเปียก
// เลเวล5 / อัลติ สภาพอากาศ ปล่อยฟอง ลอยขึ้นทั่ว map vfx มีฟองอยู่ทำฟองหลากสี ติดเปียกและโดนดาเมจแบบเดิม int/2 แบบขงเบ้ง บังทอง ทำสกิล 3 แบบ".
//   zhenji_basic  Bubble Shot   a small glowing bubble orb from the staff (HeroProjectile 'orb'), `dmg` magic
//   zhenji_skill  Bubble Orb    ONE big round glowing bubbly orb (a translucent sphere with little bubbles swirling inside, a soft
//                               iridescent rim light) flies (`speed`) at the foe nearest the aim (<= reach) and homes in; on impact `dmg`
//                               magic + WET up to level `wetLv` (5; effects.js 'wet' - the shared status, +1 level per addEffect),
//                               a pop burst of bubbles: foes within `popR` around it take `popMul` x dmg
//   zhenji_ult    Bubble Rain   WEATHER like Zhuge Liang's East Wind / Pang Tong's Ember Storm (abilities_v10.js): for `dur` s
//                               glowing MULTI-COLOURED bubbles rise over the whole view; every `tick` s EVERY foe on the map takes
//                               weatherDmg (= INT/2, combat.js; ignoreDef + flatPower exactly like theirs) and +1 WET level.
//                               One team storm at a time (ends a running East Wind / Ember Storm / Yellow Sky / Heaven's Rain /
//                               Eternal Winter / Skull Mist), recast refreshes (timer, numbers), never stacks.
//   Trait Lady of the Luo        her basic / skill hits deal +`wetBonus` (15%) to WET foes (KIT_HOOKS.outgoing.zhenji; never the
//                               weather ticks, so the ult stays exactly INT/2)
// Looks (stats.skill.style / stats.ult.style): a Rainbow Pastel (default)  b Violet Rose  c Aqua Pearl  (ZJ_LOOK)
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright maps (Mary / Emma / Rurik rule).
import { spawnEffect } from './entity.js';
import { KIT_HOOKS, dealDamage, targetsFor, weatherDmg, areaFoe } from './combat.js';
import { addEffect, effectLvl } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { cutStorms, cutRivalStorms } from './abilities_v10.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const ZJ_LOOK = {
  a: { name: 'Rainbow Pastel', c: '#ff9ad8', c2: '#ffffff', solid: '#8a4ac0', d: '#2a1a4a', cols: ['#ff7ac8', '#ffc83a', '#4ad8ff', '#a07aff', '#ff9a5a', '#5af0b0'] },
  b: { name: 'Violet Rose', c: '#c06aff', c2: '#ffd0f0', solid: '#5a1a8a', d: '#2a0a3a', cols: ['#c06aff', '#ff6ab0', '#ff4a7a', '#e0a0ff', '#ffc0e0', '#9a5aff'] },
  c: { name: 'Aqua Pearl', c: '#5ae0ff', c2: '#f0ffff', solid: '#1a6a8a', d: '#0a2a3a', cols: ['#5ae0ff', '#c8f8ff', '#8ab8ff', '#ffffff', '#7af0e0', '#b8d0ff'] },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * (t.scaleK || 1) * 0.5;
const lookOf = (style) => ZJ_LOOK[style] || ZJ_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
function areaFoesOf(world, p) { return targetsFor(world, p.team || 'player').filter(liveA); }

/** Soak t up to WET level lv (effects.js: +1 level per addEffect). -> the level now. */
export function soak(t, src, lv) {
  let n = 0;
  while (effectLvl(t, 'wet') < lv && n++ < lv) if (!addEffect(t, 'wet', src)) break;
  return effectLvl(t, 'wet');
}

// trait Lady of the Luo: +wetBonus on her own basic / skill hits against WET foes (weather ticks and DoTs untouched)
KIT_HOOKS.outgoing.zhenji = (world, src, target, dmg, opts) => {
  const T = src && src.hero && src.hero.trait;
  if (!T || !T.wetBonus || opts.weather || opts.isDot || !(effectLvl(target, 'wet') > 0)) return dmg;
  return dmg * (1 + T.wetBonus);
};

/** One glowing bubble: solid under-layer (source-over), then the glow, the iridescent rim and a white highlight. */
function bubble(ctx, x, y, r, col, a, solid) {
  if (r < 1 || a <= 0.01) return;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(solid || col, 0.45 * a); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(solid || col, 0.95 * a); ctx.lineWidth = Math.max(2, r * 0.2); ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, rgba(WHITE, 0.5 * a)); g.addColorStop(0.55, rgba(col, 0.35 * a)); g.addColorStop(1, rgba(col, 0.85 * a));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = rgba(col, 1 * a); ctx.lineWidth = Math.max(1.5, r * 0.12); ctx.beginPath(); ctx.arc(x, y, r * 0.94, 0, TAU); ctx.stroke();
  ctx.fillStyle = rgba(WHITE, 0.85 * a); ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.26, r * 0.12, -0.6, 0, TAU); ctx.fill();
}

/** A pop: a ring of little bubbles + sparkles flying out (particles) and a short bright ring effect. */
function pop(world, x, y, L, size = 1) {
  world.particles.burst('spark', x, y, Math.round(16 * size), { colors: [WHITE, L.c2, ...L.cols], speed: 1.6 * size });
  world.fx.ring(x, y, 8, 90 * size, L.solid, 0.35, 7); world.fx.ring(x, y, 8, 80 * size, L.c, 0.35, 5);
  const B = [];
  for (let i = 0; i < Math.round(16 * size); i++) { const q = i / (16 * size) * TAU + Math.random() * 0.4, v = (70 + Math.random() * 110) * size; B.push([Math.cos(q) * v, Math.sin(q) * v * 0.7 - 30 * size, 6 + Math.random() * 10 * size, L.cols[i % L.cols.length]]); }
  spawnEffect(world, { x, y, life: 0.7, topLayer: true, top(e, ctx) {
    const u = e.t / 0.7, k = 1 - u;
    ctx.save();
    for (const [vx, vy, r, c] of B) bubble(ctx, x + vx * u, y + vy * u - 20 * u * u, r * (1 + u * 0.3), c, k);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 90 * size * (0.6 + u), L.c, 0.7 * k);
    ctx.restore();
  } });
}

// ================================================================================================== basic: Bubble Shot
function basic(world, p, aim) {
  const b = S(p).basic, L = lookOf((S(p).skill || {}).style), m = handPos(p, aim.angle);
  world.add(new HeroProjectile({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: p.team || 'player', source: p, style: 'orb', speed: b.speed, dmg: b.dmg,
    color: L.c, core: WHITE, streak: L.solid, glow: 90, kind: 'ice', life: b.range / b.speed, radius: 14, size: 0.8,
    onHit(w, t, q) { pop(w, q.x, q.y - q.z, L, 0.35); } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, L.c, 0.5);
  sfx(world, 'ice', p.x, { vol: 0.22, pitch: 1.9 + Math.random() * 0.2 });
}

// ================================================================================================== skill: Bubble Orb
function skill(world, p, aim) {
  const b = S(p).skill, L = lookOf(b.style);
  let tgt = null, best = Infinity;
  for (const f of foesOf(world, p)) { if (Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < best) { best = d; tgt = f; } }
  const run = { tgt, hit: false, wetLv: 0, splash: 0 };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  p.facing = tgt.x >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'BUBBLE ORB', L.c2); shout(p, 'orb', 0.8, 1.4);
  const ph = (p.height || 108) * (p.scaleK || 1), m = handPos(p, Math.atan2(hy(tgt) - (p.y - ph * 0.6), tgt.x - p.x));
  const o = { x: m.x, y: m.y - (m.z || 0), done: false };
  sfx(world, 'ice', p.x, { pitch: 0.8, vol: 0.5 }); sfx(world, 'holy', p.x, { pitch: 1.8, vol: 0.3 });
  const SW = []; for (let i = 0; i < 9; i++) SW.push([Math.random() * TAU, 0.25 + Math.random() * 0.55, 0.12 + Math.random() * 0.14, L.cols[i % L.cols.length], 1.5 + Math.random() * 2]);
  spawnEffect(world, { x: o.x, y: o.y, life: 4, topLayer: true, update(e, w, dt) {
    if (o.done) return;
    const tx = live(tgt) ? tgt.x : o.tx, ty = live(tgt) ? hy(tgt) : o.ty; o.tx = tx; o.ty = ty;
    const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy), step = b.speed * dt;
    if (d <= step + b.r * 0.5 || e.t > 3.5) {   // impact
      o.done = true; o.x = tx; o.y = ty; e.t = Math.max(e.t, e.life - 0.01);
      if (live(tgt)) {
        const dd = dealDamage(w, tgt, b.dmg, { source: p, kind: 'ice', dmgType: 'magic', isSkill: true, crit: false, color: L.c, flash: 0.12 });
        run.hit = dd > 0 || run.hit; run.wetLv = soak(tgt, p, b.wetLv);
        floatLabel(w, tgt, `WET Lv${run.wetLv}`, L.c2);
      }
      for (const f of areaFoesOf(w, p)) if (f !== tgt && Math.hypot(f.x - tx, hy(f) - ty) <= b.popR) { if (dealDamage(w, f, b.dmg * b.popMul, { source: p, kind: 'ice', dmgType: 'magic', isSkill: true, crit: false, color: L.c, flash: 0.06, aoe: true }) > 0) run.splash++; }
      pop(w, tx, ty, L, 1.3); w.shake(3, 0.12);
      sfx(w, 'ice', tx, { pitch: 1.5, vol: 0.55 }); sfx(w, 'holy', tx, { pitch: 2, vol: 0.3 });
      return;
    }
    o.x += dx / d * step; o.y += dy / d * step + Math.sin(e.t * 9) * 0.6;
    if (Math.random() < 0.6) w.particles.emit('spark', o.x + (Math.random() - 0.5) * b.r, o.y + (Math.random() - 0.5) * b.r, { n: 1, colors: [WHITE, ...L.cols], speed: 0.3 });
  }, top(e, ctx, w) {
    if (o.done) return;
    const T = (w && w.time) || e.t, R = b.r * 1.5 * (1 + 0.05 * Math.sin(T * 8)) * Math.min(1, e.t * 6 + 0.3);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over'; glow(ctx, o.x, o.y, R * 1.9, L.solid, 0.35);   // solid halo under the glow (bright maps)
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, o.x, o.y, R * 2.8, L.c, 0.75);
    bubble(ctx, o.x, o.y, R, L.c, 1, L.solid);
    ctx.globalCompositeOperation = 'lighter';
    for (const [q0, rr, sp, c, s] of SW) {   // little bubbles swirling inside
      const q = q0 + T * sp * 20; ctx.strokeStyle = rgba(c, 1); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(o.x + Math.cos(q) * R * rr, o.y + Math.sin(q) * R * rr * 0.8, s + R * 0.05, 0, TAU); ctx.stroke();
    }
    for (let i = 0; i < 3; i++) { const a0 = T * 3 + i * TAU / 3; ctx.strokeStyle = rgba(L.cols[i], 0.75); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(o.x, o.y, R * 1.12, a0, a0 + 1.1); ctx.stroke(); }   // iridescent rim light
    ctx.restore();
  }, lights(e, Lt) { if (!o.done) Lt.add(o.x, o.y, 160, { color: L.c, intensity: 0.7, glow: 0.45 }); } });
  return run;
}

// ================================================================================================== ult: Bubble Rain (weather)
function ult(world, p) {
  const b = S(p).ult, look = ZJ_LOOK[b.style] ? b.style : 'a', L = ZJ_LOOK[look], key = p.team || 'player', h = p.height || 108;
  const reg = world._bubbleRain || (world._bubbleRain = {});
  p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 2; p.poseT = 0.6;
  floatLabel(world, p, 'BUBBLE RAIN', L.c2); shout(p, 'bubbles', 1, 2.2, true);
  cutRivalStorms(world, p);   world.fx.flashScreen && world.fx.flashScreen('#ffe8fa', 0.22, 0.35);
  world.fx.ring(p.x, p.y, 20, 340, L.c, 0.6, 8);
  world.particles.burst('spark', p.x, p.y - h * 0.6, 22, { colors: [WHITE, L.c2, ...L.cols], speed: 1.8 });
  sfx(world, 'ice', p.x, { pitch: 0.55, vol: 0.6 }); sfx(world, 'holy', p.x, { pitch: 1.3, vol: 0.45 });
  const cur = reg[key];
  if (cur && !cur.dead && cur.data.left > 0) {   // recast: refresh the weather (timer + numbers), never a second one
    const d = cur.data; d.src = p; d.b = b; d.left = b.dur; d.tick = b.tick; d.look = look; d.refreshed = (d.refreshed || 0) + 1;
    return cur;
  }
  // the rising bubbles over the view: fixed seeds, positions from the time (no per-frame allocation)
  const N = 170, SEED = []; for (let i = 0; i < N; i++) SEED.push([Math.random(), Math.random(), 0.35 + Math.random() * 0.5, 8 + Math.random() * 26, i % 6, Math.random() * TAU]);
  reg[key] = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: { src: p, b, look, left: b.dur, tick: b.tick, ticks: 0, hits: 0, wets: 0, fade: 0, foes: [] }, update(e, w, dt) {
    const d = e.data, B = d.b, src = d.src;
    d.left -= dt; d.tick -= dt;
    const on = d.left > -dt * 0.5;
    d.fade = Math.max(0, Math.min(1, d.fade + (on ? dt / 0.6 : -dt / (d.cut ? 0.3 : 1.5))));
    if (!on) { d.foes.length = 0; if (d.fade <= 0) { e.t = e.life; if (reg[key] === e) reg[key] = null; } return; }
    const foes = d.foes; foes.length = 0;
    for (const t of areaFoesOf(w, src)) foes.push(t);   // weather = map-wide area: hidden heroes too
    if (d.tick <= dt * 0.5) {   // the Zhuge Liang / Pang Tong tick: every B.tick s, INT/2 on every foe, pierces armour
      d.tick += B.tick; d.ticks++;
      const dmg = weatherDmg(src), LL = ZJ_LOOK[d.look]; d.want = dmg; d.lastTick = [];   // lastTick: what each foe took this tick (tests)
      for (const t of foes) {
        if (!liveA(t)) continue;
        const got = dealDamage(w, t, dmg, { source: src, kind: 'ice', dmgType: 'magic', isUlt: true, ignoreDef: true, flatPower: true, crit: false, weather: true, color: LL.c, flash: 0.08, aoe: true }) || 0;
        d.lastTick.push([t, got]); if (got > 0) d.hits++;
        if (addEffect(t, 'wet', src)) d.wets++;
        if (Math.random() < 0.6) pop(w, t.x + (Math.random() - 0.5) * 30, hy(t) - Math.random() * 30, LL, 0.4);
      }
      sfx(w, 'ice', src.x, { vol: 0.3, pitch: 1.6 + Math.random() * 0.4 });
    }
  }, ground(e, ctx, w) {   // a glowing wet puddle shimmer under every soaked foe
    const d = e.data; if (!(d.fade > 0.01)) return; const LL = ZJ_LOOK[d.look], T = (w && w.time) || e.t;
    ctx.save();
    for (const t of d.foes) {
      if (!live(t)) continue;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(LL.solid, 0.25 * d.fade); ctx.beginPath(); ctx.ellipse(t.x, t.y, 34, 34 * SQ, 0, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) { const u = (T * 1.1 + i * 0.5 + t.x * 0.003) % 1; ctx.strokeStyle = rgba(LL.cols[i], 0.8 * d.fade * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(t.x, t.y, 12 + 36 * u, (12 + 36 * u) * SQ, 0, 0, TAU); ctx.stroke(); }
    }
    ctx.restore();
  }, top(e, ctx, w) {   // the weather: a soft tint + MANY multi-coloured glowing bubbles rising over the whole view, popping at the top
    const d = e.data; if (!(d.fade > 0.01)) return; const LL = ZJ_LOOK[d.look], T = (w && w.time) || e.t, R = w.camera.viewRect(60), a = d.fade;
    ctx.save();
    ctx.fillStyle = rgba(LL.d, 0.24 * a); ctx.fillRect(R.x, R.y, R.w, R.h);
    ctx.globalCompositeOperation = 'lighter';
    const sh = ctx.createLinearGradient(R.x, R.y, R.x + R.w, R.y + R.h);   // iridescent sheen across the sky
    sh.addColorStop(0, rgba(LL.cols[0], 0.14 * a)); sh.addColorStop(0.5, rgba(LL.cols[2], 0.1 * a)); sh.addColorStop(1, rgba(LL.cols[3], 0.14 * a));
    ctx.fillStyle = sh; ctx.fillRect(R.x, R.y, R.w, R.h);
    for (const [sx, sy, sp, r, ci, ph] of SEED) {
      const u = (sy + T * sp * 0.22) % 1, x = R.x + ((sx + Math.sin(T * 0.8 + ph) * 0.015) % 1) * R.w, y = R.y + R.h * (1.05 - u * 1.15);
      const k = Math.min(1, u * 6) * (u > 0.9 ? (1 - u) * 10 : 1);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 2.2, LL.cols[ci], 0.35 * a * k);
      bubble(ctx, x, y, r * (0.8 + u * 0.4), LL.cols[ci], a * k);   // its own colour as the solid layer: a real rainbow
      if (u > 0.93) { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(WHITE, a * (1 - u) * 12); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r * (1.2 + (u - 0.93) * 20), 0, TAU); ctx.stroke(); }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const t of d.foes) {   // bubbles clinging around every soaked foe + a soft glow
      if (!live(t)) continue; const th = (t.height || 80) * (t.scaleK || 1);
      glow(ctx, t.x, t.y - th * 0.5, th * 0.75, LL.c, 0.45 * a);
      for (let i = 0; i < 4; i++) { const u = (T * 0.7 + i * 0.25 + t.x * 0.002) % 1; bubble(ctx, t.x + Math.sin(T * 2 + i * 1.7) * th * 0.35, t.y - u * th * 1.2, 7 + (i % 3) * 4, LL.cols[(i + 1) % 6], a * Math.sin(u * Math.PI), LL.solid); }
    }
    ctx.restore();
  } });
  return reg[key];
}

export const ABILITIES_ZHENJI = {
  zhenji_basic: { cast: basic },
  zhenji_skill: { cast: skill },
  zhenji_ult: { cast: ult },
};
