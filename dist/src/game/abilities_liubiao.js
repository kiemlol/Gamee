// LIU BIAO (C107, class mage, staff or fan; MyTeamWarlords 2026-10-27). Art = c107_liubiao #4 (assets/src/c107_liubiao/install_lbi_hero.py).
// User kit: "สกิล ปล่อยลูกบอลสายฟ้าพุ่งใส่ศัตรู เมื่อโดนจะระเบิดออกโดนหลายตัว ติดชา / อัลติ ปล่อยก้อนเมฆสายฟ้าช็อตศัตรู อยู่ 5 วิ มันจะลอยไปหา
// ศัตรูแล้วช็อตไฟลงมา ทำสวยๆเรืองแสง".
//   basic          magefire_basic, his own basic stats
//   liubiao_skill  Thunder Orb   a crackling lightning ball flies along the aim (`speed`, up to `range`): on the first foe it touches it BURSTS -
//                                every foe within `r` takes dmg x intBoost and is PARALYSED (effects.js 'paralysis', `para` stacks)
//   liubiao_ult    Storm Cloud   a dark glowing thunder cloud appears over the aim (<= reach) for `dur` (5) s: it DRIFTS toward the nearest foe
//                                (`drift` px/s) and every `tick` s strikes the foe under it (and anyone within `r`) with a lightning bolt from
//                                above: dmg x intBoost + 1 paralysis stack
// Looks (stats.skill.style / stats.ult.style, 3 each): a Azure (blue + white)   b Violet (violet + pink)   c Gold (gold + white)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#4ab8ff', c2: '#e8f8ff', d: '#14284a' },
  b: { c: '#b05aff', c2: '#ffd0ff', d: '#2a103a' },
  c: { c: '#ffd23a', c2: '#fffbe0', d: '#3a2a10' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
/** A jagged lightning bolt from (x0, y0) to (x1, y1): a wide glow stroke + a thin white core, re-rolled each frame by `seed`. */
export function bolt(ctx, x0, y0, x1, y1, L, k, seed, w = 6) {
  const n = 9, pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  for (let i = 1; i < n; i++) { const q = i / n, j = (Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453 % 1) - 0.5; pts.push([x0 + dx * q + nx * j * len * 0.18, y0 + dy * q + ny * j * len * 0.18]); }
  pts.push([x1, y1]);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
  for (const [lw, c, a] of [[w * 2.4, L.c, 0.45], [w, L.c2, 0.9], [w * 0.35, WHITE, 1]]) {
    ctx.strokeStyle = rgba(c, a * k); ctx.lineWidth = lw; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  }
  ctx.restore();
}

// ================================================================================================== skill: Thunder Orb
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang), X0 = p.x + ux * 40, Y0 = p.y, Z = 56;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'THUNDER ORB', L.c2); shout(p, 'orb', 0.8, 1.4);
  sfx(world, 'thunder', X0, { pitch: 1.6, vol: 0.5 });
  const run = { hits: 0, para: 0, burst: null };
  const life = b.range / b.speed;
  spawnEffect(world, { x: X0, y: Y0, life: life + 0.7, topLayer: true, data: { x: X0, y: Y0 }, update(e, w) {
    if (run.burst) return;
    const d = Math.min(b.range, e.t * b.speed); e.data.x = X0 + ux * d; e.data.y = Y0 + uy * d * SQ;
    let hit = null;
    for (const t of targetsFor(w, p.team || 'player')) { if (!live(t)) continue; if (Math.hypot(t.x - e.data.x, (t.y - e.data.y) / SQ) < (t.r || 22) + 26) { hit = t; break; } }
    if (!hit && e.t < life) return;
    const bx = hit ? hit.x : e.data.x, by = hit ? hit.y : e.data.y; run.burst = { x: bx, y: by, t: e.t };
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - bx, (t.y - by) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'thunder', dmgType: 'magic', isSkill: true, knockback: 20, flash: 0.15, color: L.c2, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { for (let i = 0; i < b.para; i++) addEffect(t, 'paralysis', p); run.para++; }
      impactFx(w, t.x, hy(t), L.c, 1);
    }
    w.shake && w.shake(6, 0.2); w.fx.ring(bx, by, 10, b.r, L.c2, 0.4, 10); w.particles.burst('spark', bx, by - Z, 40, { colors: [WHITE, L.c2, L.c], speed: 3.4 });
    sfx(w, 'thunder', bx, { pitch: 1.1, vol: 0.7 });
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (!run.burst) {   // the orb: a glowing core, crackling arcs round it and a spark trail
      const x = e.data.x, y = e.data.y - Z;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 1; i <= 8; i++) glow(ctx, x - ux * i * 14, y - uy * i * 7, 18 - i * 1.6, L.c, 0.4 * (1 - i / 9));
      glow(ctx, x, y, 46, L.c, 0.7); glow(ctx, x, y, 18, WHITE, 1);
      ctx.restore();
      for (let i = 0; i < 4; i++) { const a = T * 7 + i * TAU / 4, r = 26 + 6 * Math.sin(T * 30 + i); bolt(ctx, x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, L, 0.9, Math.floor(T * 30) + i, 2.5); }
      return;
    }
    const B = run.burst, u = Math.min(1, (e.t - B.t) / 0.6), a = 1 - u;   // the burst: a flash and bolts arcing out to every hit foe
    if (a <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, B.x, B.y - Z, b.r * (0.6 + u), L.c, 0.6 * a); glow(ctx, B.x, B.y - Z, 40, WHITE, a); ctx.restore();
    for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + T, r = b.r * (0.4 + 0.6 * u); bolt(ctx, B.x, B.y - Z, B.x + Math.cos(q) * r, B.y - Z + Math.sin(q) * r * 0.6, L, a, Math.floor(T * 25) + i, 4); }
  }, lights(e, Lt) { const x = run.burst ? run.burst.x : e.data.x, y = run.burst ? run.burst.y : e.data.y; Lt.add(x, y - Z, run.burst ? b.r * 1.8 : 160, { color: L.c, intensity: 0.9, glow: 0.6 }); } });
  return run;
}

// ================================================================================================== ult: Storm Cloud
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let X = aim && aim.x != null ? aim.x : p.x + (p.facing || 1) * 300, Y = aim && aim.y != null ? aim.y : p.y;
  { const dx = X - p.x, dy = Y - p.y, d = Math.hypot(dx, dy); if (d > b.reach) { X = p.x + dx / d * b.reach; Y = p.y + dy / d * b.reach; } }
  if (Math.abs(X - p.x) > 4) p.facing = X > p.x ? 1 : -1;
  p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'STORM CLOUD', L.c2); shout(p, 'storm', 1, 1.6, true);
  sfx(world, 'thunder', X, { pitch: 0.6, vol: 0.7 });
  const run = { strikes: 0, hits: 0, path: 0, last: null };
  const H = b.height, puffs = Array.from({ length: 12 }, (_, i) => ({ a: i * TAU / 12, q: 0.4 + 0.6 * ((i * 0.618) % 1), s: 0.7 + (i % 3) * 0.2 }));
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.6, topLayer: true, data: { tick: 0.3, fl: 0 }, update(e, w, dt) {
    if (e.t > b.dur) return;
    let best = null, bd = Infinity;   // drift toward the nearest foe
    for (const t of targetsFor(w, p.team || 'player')) { if (!live(t)) continue; const d = Math.hypot(t.x - e.x, t.y - e.y); if (d < bd) { bd = d; best = t; } }
    if (best && bd > 6) { const v = Math.min(bd, b.drift * dt); e.x += (best.x - e.x) / bd * v; e.y += (best.y - e.y) / bd * v; run.path += v; }
    e.data.fl = Math.max(0, e.data.fl - dt);
    e.data.tick -= dt; if (e.data.tick > 0) return; e.data.tick += b.tick;
    const hits = targetsFor(w, p.team || 'player').filter((t) => liveA(t) && Math.hypot(t.x - e.x, (t.y - e.y) / SQ) <= b.r);
    if (!hits.length) return;
    run.strikes++; e.data.fl = 0.22; e.data.bx = hits[0].x; e.data.by = hits[0].y; run.last = hits[0];
    for (const t of hits) {
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'thunder', dmgType: 'magic', isUlt: true, knockback: 0, flash: 0.12, color: L.c2, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) addEffect(t, 'paralysis', p);
      impactFx(w, t.x, hy(t), L.c, 1); w.particles.burst('spark', t.x, t.y - 10, 14, { colors: [WHITE, L.c2, L.c], speed: 2.6 });
    }
    w.shake && w.shake(5, 0.12); w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.08, 0.1); sfx(w, 'thunder', e.x, { pitch: 1 + Math.random() * 0.3, vol: 0.6 });
  }, ground(e, ctx, w) {   // the cloud's dark shadow + a glowing ring marking its strike area
    const k = Math.min(1, e.t * 4) * Math.max(0, Math.min(1, (b.dur + 0.6 - e.t) / 0.6)), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, SQ);
    ctx.fillStyle = `rgba(0,0,0,${0.25 * k})`; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.6 * k); ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.rotate(T * 0.6); ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
    ctx.restore();
  }, top(e, ctx, w) {   // the cloud: dark puffs lit from inside by flickering lightning, rain of sparks, the bolt when it strikes
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 4) * Math.max(0, Math.min(1, (b.dur + 0.6 - e.t) / 0.6)), cx = e.x, cy = e.y - H;
    const inner = 0.4 + 0.3 * Math.max(0, Math.sin(T * 17) * Math.sin(T * 7.3)) + (e.data.fl > 0 ? 0.6 : 0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy, b.r * 1.1, L.c, inner * 0.6 * k); ctx.restore();
    for (const f of puffs) {
      const x = cx + Math.cos(f.a + T * 0.3) * b.r * 0.55 * f.q, y = cy + Math.sin(f.a + T * 0.3) * 24 * f.q, s = 64 * f.s;
      ctx.save(); const g = ctx.createRadialGradient(x, y - s * 0.3, 4, x, y, s); g.addColorStop(0, rgba('#6a7090', 0.98 * k)); g.addColorStop(0.7, rgba('#3a3e54', 0.9 * k)); g.addColorStop(1, rgba(L.d, 0.2 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, cx, cy + 10, b.r * 0.6, L.c2, inner * 0.5 * k);
    for (let i = 0; i < 3; i++) { const a = T * 2 + i * 2.1; bolt(ctx, cx + Math.cos(a) * 30, cy, cx + Math.cos(a + 1) * 60, cy + 14, L, inner * k, Math.floor(T * 20) + i, 2); }
    for (let i = 0; i < 10; i++) { const q = (T * 1.6 + i / 10) % 1, x = cx + ((i * 0.618) % 1 - 0.5) * b.r; glow(ctx, x, cy + 20 + q * (H - 20), 3, L.c2, 0.6 * k * (1 - q)); }
    ctx.restore();
    if (e.data.fl > 0) { const a = e.data.fl / 0.22; bolt(ctx, cx, cy + 20, e.data.bx, e.data.by - 20, L, a, Math.floor(T * 40), 9); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.data.bx, e.data.by - 20, 70, L.c2, a); ctx.restore(); }
  }, lights(e, Lt) { Lt.add(e.x, e.y - H * 0.6, b.r * 1.5, { color: L.c, intensity: e.data.fl > 0 ? 1 : 0.4, glow: 0.6 }); } });
  return run;
}

export const ABILITIES_LIUBIAO = {
  liubiao_skill: { cast: skill },
  liubiao_ult: { cast: ult },
};
