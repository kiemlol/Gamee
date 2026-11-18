// JIA XU (C064, class mage, code AD; MyTeam Warlords 2026-10-26). Art = c064_jiaxu #6 (assets/src/c064_jiaxu/install_jx_hero.py), a skull staff.
// User kit: "สกิลปล่อยลำแสงพิษ พุ่งออกไปด้านหน้า คนโดนติดพิษ อัลติ ปล่อยพิษหมู่ ทุกคนที่โดนครบ 10 วิ จะระเบิดพิษออกมาติดคนข้างๆด้วย
// ทำสกิลพิษเรืองแสงสวยๆ พิษสีเขียวม่วงๆ".
//   basic        magefire_basic (a bolt from his staff), his own basic stats
//   jiaxu_skill  Venom Ray       a glowing green-purple poison BEAM from his staff along the aim (`len` x `width`): every foe in it takes
//                                dmg x intBoost and `poison` POISON levels (game/effects.js)
//   jiaxu_ult    Plague Seed     a toxic burst at the aim (<= reach, radius r): every foe inside takes dmg x intBoost, +`poison` POISON levels
//                                and carries a glowing PLAGUE SEED for `dur` (10) s; when it ends (or the foe dies) the seed BURSTS: every
//                                OTHER foe within `spread` takes burstDmg x intBoost and +`spreadPoison` POISON levels
// Looks (stats.skill.style / stats.ult.style, 3 each): a Toxic (green + purple)   b Nightshade (purple + pink)   c Acid (lime + teal)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx, handPos } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';
import { addEffect } from './effects.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', VOID = '#140a1e';
const LOOK = {
  a: { c: '#7aff3a', c2: '#b05aff', d: '#1a0a2a' },
  b: { c: '#b05aff', c2: '#ff6ad8', d: '#2a0a2a' },
  c: { c: '#c8ff3a', c2: '#3affc8', d: '#0a2a1a' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
function areaFoesOf(world, p) { return targetsFor(world, p.team || 'player').filter(liveA); }
function poisonN(t, src, n) { for (let i = 0; i < n; i++) if (!addEffect(t, 'poison', src)) break; }
const muzzle = (p, a) => { try { const m = handPos(p, a); return { x: m.x, y: m.y - (m.z || 0) }; } catch (e) { return { x: p.x + Math.cos(a) * 30, y: p.y - 60 }; } };

/** A cute glowing toxic skull (no sprite needed): round head, two eye holes, a grin; size s, alpha k. */
function toxSkull(ctx, x, y, s, L, k) {
  ctx.save(); ctx.globalAlpha = k; ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, s * 1.6, L.c, 0.55); ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(L.c, 0.95); ctx.strokeStyle = rgba(L.d, 1); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, s * 0.55, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillRect(x - s * 0.28, y + s * 0.3, s * 0.56, s * 0.28); ctx.strokeRect(x - s * 0.28, y + s * 0.3, s * 0.56, s * 0.28);
  ctx.fillStyle = VOID; ctx.beginPath(); ctx.arc(x - s * 0.2, y, s * 0.15, 0, TAU); ctx.arc(x + s * 0.2, y, s * 0.15, 0, TAU); ctx.fill();
  ctx.fillStyle = rgba(L.c2, 1); ctx.beginPath(); ctx.arc(x - s * 0.2, y, s * 0.06, 0, TAU); ctx.arc(x + s * 0.2, y, s * 0.06, 0, TAU); ctx.fill();   // glowing pupils
  ctx.restore();
}

// ================================================================================================== skill: Venom Ray
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const ang = Math.atan2(aim.y - p.y, aim.x - p.x), ca = Math.cos(ang), sa = Math.sin(ang), m = muzzle(p, ang);
  const x1 = m.x, y1 = m.y, x2 = x1 + ca * b.len, y2 = y1 + sa * b.len;
  p.facing = ca >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.35);
  floatLabel(world, p, 'VENOM RAY', L.c); shout(p, 'ray', 0.8, 1.4);
  sfx(world, 'curse', p.x, { pitch: 0.7, vol: 0.55 }); sfx(world, 'holy', p.x, { pitch: 0.5, vol: 0.35 });
  const run = { hits: 0 };
  const vx = x2 - x1, vy = y2 - y1, len2 = vx * vx + vy * vy;
  for (const t of areaFoesOf(world, p)) {
    const ty = hy(t), u = Math.max(0, Math.min(1, ((t.x - x1) * vx + (ty - y1) * vy) / len2));
    if (Math.hypot(t.x - (x1 + vx * u), ty - (y1 + vy * u)) > b.width / 2 + (t.r || 20)) continue;
    const dd = dealDamage(world, t, b.dmg * intBoost(p), { source: p, kind: 'poison', dmgType: 'magic', isSkill: true, crit: false, color: L.c, flash: 0.12, aoe: true });
    if (dd > 0) run.hits++;
    if (liveA(t)) poisonN(t, p, b.poison);
    impactFx(world, t.x, hy(t), L.c, 0.9);
  }
  const life = 0.8;
  spawnEffect(world, { x: x1, y: y1, life, topLayer: true, top(e, ctx, w) {   // a thick glowing beam: dark core, green-purple twin spirals, bubbles, skulls riding it
    const u = e.t / life, grow = Math.min(1, e.t / 0.15), k = u < 0.6 ? 1 : (1 - u) / 0.4, ex = x1 + vx * grow, ey = y1 + vy * grow, W0 = b.width * (0.8 + 0.2 * Math.sin(e.t * 30)), T = (w && w.time) || e.t;
    ctx.save(); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = L.c; ctx.shadowBlur = 30; ctx.strokeStyle = rgba(L.c, 0.32 * k); ctx.lineWidth = W0 * 1.1; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.55 * k); ctx.lineWidth = W0 * 0.6; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex, ey); ctx.stroke(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.45 * k); ctx.lineWidth = W0 * 0.45; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = rgba(WHITE, 0.45 * k); ctx.lineWidth = W0 * 0.08; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex, ey); ctx.stroke();
    for (const [sgn, col] of [[1, L.c], [-1, L.c2]]) {   // two twisting spirals
      ctx.strokeStyle = rgba(col, 0.95 * k); ctx.lineWidth = 4; ctx.beginPath();
      for (let i = 0; i <= 40; i++) { const q = i / 40, off = Math.sin(q * 22 - T * 18) * W0 * 0.55 * sgn; ctx.lineTo(x1 + vx * grow * q - sa * off, y1 + vy * grow * q + ca * off); }
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) { const q = (i * 0.083 + e.t * 1.6) % 1; glow(ctx, x1 + vx * grow * q + Math.sin(i * 7) * 10, y1 + vy * grow * q + Math.cos(i * 5) * W0 * 0.4, 8 + (i % 3) * 4, i % 2 ? L.c : L.c2, 0.7 * k); }   // bubbles
    glow(ctx, ex, ey, W0 * 1.2, L.c, 0.8 * k); glow(ctx, x1, y1, W0 * 0.9, L.c2, 0.8 * k);
    ctx.restore();
    for (let i = 0; i < 3; i++) { const q = (i / 3 + e.t * 1.2) % 1; toxSkull(ctx, x1 + vx * grow * q, y1 + vy * grow * q, 22, L, k * Math.sin(q * Math.PI)); }   // skulls riding the beam
  }, lights(e, Lt) { Lt.add(x1 + vx * 0.5, y1 + vy * 0.5, b.len * 0.6, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  world.particles.burst('spark', x2, y2, 16, { colors: [L.c, L.c2, WHITE], speed: 1.6 });
  return run;
}

// ================================================================================================== ult: Plague Seed
/** A glowing GREEN poison aura shooting up from a burst (user 2026-10-28: "jia xu อัลติ ให้มีแสงออร่า พิษ สีเขียวๆ พุ่งขึ้นมาด้วย
 *  เวลาระเบิดออกแล้ว"): a rising light column + a spray of toxic motes racing upward, fading over `life` s. */
const TOX = '#6aff4a', TOX2 = '#c8ff8a';
function toxPlume(w, x, y, size, life = 1.3) {
  const n = 22, motes = Array.from({ length: n }, (_, i) => ({ dx: (Math.random() - 0.5) * size * 1.1, v: 260 + Math.random() * 320, d: Math.random() * 0.35, r: 4 + Math.random() * 6, s: Math.random() * TAU }));
  spawnEffect(w, { x, y, life, topLayer: true, top(e, ctx) {
    const u = e.t / life, k = Math.max(0, 1 - u), rise = Math.min(1, e.t * 5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const H = size * (2.2 + 1.2 * rise), wd = size * 0.55 * (1 - u * 0.5);   // the aura column
    const g = ctx.createLinearGradient(0, y, 0, y - H); g.addColorStop(0, rgba(TOX, 0.55 * k)); g.addColorStop(0.5, rgba(TOX, 0.3 * k)); g.addColorStop(1, rgba(TOX2, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - H * 0.5, wd, H * 0.5, 0, 0, TAU); ctx.fill();
    glow(ctx, x, y - size * 0.3, size * 0.9, TOX, 0.5 * k);
    for (const m of motes) {   // poison motes racing up and swaying
      const tt = e.t - m.d; if (tt <= 0) continue;
      const q = Math.min(1, tt / (life - m.d)), mx = x + m.dx * (1 + q * 0.4) + Math.sin(m.s + tt * 7) * 8, my = y - tt * m.v;
      const f = k * Math.sin(Math.min(1, q * 1.2) * Math.PI) + 0.15 * k;
      glow(ctx, mx, my, m.r * 2.2, TOX, 0.75 * f); glow(ctx, mx, my, m.r * 0.6, TOX2, f);
    }
    ctx.restore();
  } });
}

function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let dx = aim.x - p.x, dy = aim.y - p.y; const dl = Math.hypot(dx, dy) || 1;
  if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
  const X = p.x + dx, Y = p.y + dy, R = b.r;
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 2; p.poseT = 0.7; p.casting = Math.max(p.casting || 0, 0.45);
  floatLabel(world, p, 'PLAGUE SEED', L.c); shout(p, 'plague', 1, 2.2, true);
  world.fx.flashScreen && world.fx.flashScreen(L.c, 0.2, 0.3); world.shake && world.shake(6, 0.3);
  sfx(world, 'curse', X, { pitch: 0.5, vol: 0.7 }); sfx(world, 'explosion', X, { pitch: 0.6, vol: 0.4 });
  const run = { hits: 0, seeded: [], bursts: 0, spreadHits: 0 };
  for (const t of areaFoesOf(world, p)) {
    const ex = (t.x - X) / R, ey = (t.y - Y) / (R * SQ); if (ex * ex + ey * ey > 1) continue;
    const dd = dealDamage(world, t, b.dmg * intBoost(p), { source: p, kind: 'poison', dmgType: 'magic', isUlt: true, crit: false, color: L.c, flash: 0.15, aoe: true });
    if (dd > 0) run.hits++;
    if (liveA(t)) { poisonN(t, p, b.poison); run.seeded.push(t); }
  }
  world.fx.ring(X, Y, 10, R, L.c, 0.5, 12); world.particles.burst('spark', X, Y - 40, 40, { colors: [L.c, L.c2, WHITE], speed: 2.4 });
  toxPlume(world, X, Y, R * 0.6, 1.5);   // green poison aura shooting up from the cast blast
  const burst = (w, t) => {   // the seed bursts: a toxic explosion that poisons every OTHER foe nearby
    run.bursts++;
    for (const o of areaFoesOf(w, p)) {
      if (o === t || Math.hypot(o.x - t.x, o.y - t.y) > b.spread) continue;
      const dd = dealDamage(w, o, b.burstDmg * intBoost(p), { source: p, kind: 'poison', dmgType: 'magic', isUlt: true, crit: false, color: L.c2, flash: 0.12, aoe: true });
      if (dd > 0) run.spreadHits++;
      if (liveA(o)) poisonN(o, p, b.spreadPoison);
    }
    const x = t.x, y = t.y, h = (t.height || 80) * (t.scaleK || 1);
    w.fx.ring(x, y, 10, b.spread, L.c2, 0.45, 10); w.particles.burst('spark', x, y - h * 0.5, 30, { colors: [L.c, L.c2, WHITE], speed: 2.4 });
    sfx(w, 'explosion', x, { pitch: 0.8, vol: 0.45 }); sfx(w, 'curse', x, { pitch: 1.3, vol: 0.3 });
    toxPlume(w, x, y, Math.max(70, h * 0.9));   // green poison aura shooting up from each seed burst
    spawnEffect(w, { x, y, life: 0.8, topLayer: true, top(e, ctx) {   // a green-purple toxic cloud bursting with a big skull
      const u = e.t / 0.8, k = 1 - u;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + u; glow(ctx, x + Math.cos(a) * b.spread * 0.6 * u, y - h * 0.5 + Math.sin(a) * b.spread * 0.3 * u, 40 + 30 * u, i % 2 ? L.c : L.c2, 0.5 * k); }
      ctx.restore();
      toxSkull(ctx, x, y - h * 0.6 - u * 40, 46 + u * 20, L, k);
    } });
  };
  const seeds = run.seeded.map((t) => ({ t, done: false }));
  spawnEffect(world, { x: X, y: Y, life: b.dur + 1, topLayer: true, update(e, w) {
    for (const s of seeds) {
      if (s.done) continue;
      if (!live(s.t) || e.t >= b.dur) { s.done = true; burst(w, s.t); }
    }
  }, ground(e, ctx, w) {   // the toxic pool left at the cast point (fades in 1.5 s)
    if (e.t > 1.5) return;
    const k = Math.max(0, 1 - e.t / 1.5), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R); g.addColorStop(0, rgba(L.c, 0.5 * k)); g.addColorStop(0.7, rgba(L.c2, 0.3 * k)); g.addColorStop(1, rgba(L.c2, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.shadowColor = L.c; ctx.shadowBlur = 18; ctx.strokeStyle = rgba(L.c, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R * (0.9 + 0.1 * Math.sin(T * 8)), 0, TAU); ctx.stroke();
    ctx.restore();
  }, top(e, ctx, w) {   // on every seeded foe: a pulsing toxic aura and a little skull counting down (it swells as the 10 s run out)
    const T = (w && w.time) || e.t;
    for (const s of seeds) {
      if (s.done || !live(s.t)) continue;
      const t = s.t, h = (t.height || 80) * (t.scaleK || 1), q = Math.min(1, e.t / b.dur), pulse = 0.5 + 0.5 * Math.sin(T * (4 + q * 14));
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, t.x, t.y - h * 0.5, h * (0.7 + 0.3 * q), L.c, (0.35 + 0.3 * pulse) * Math.min(1, e.t * 4)); glow(ctx, t.x, t.y - h * 0.5, h * 0.45, L.c2, (0.25 + 0.2 * pulse) * Math.min(1, e.t * 4)); for (let i = 0; i < 5; i++) { const qq = (T * 0.7 + i / 5) % 1; glow(ctx, t.x + Math.sin(i * 2.3 + T) * 22, t.y - qq * h * 1.2, 8, i % 2 ? L.c : L.c2, 0.8 * Math.sin(qq * Math.PI)); }   // rising toxic bubbles
      ctx.strokeStyle = rgba(L.c2, 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(t.x, t.y, 28 + q * 12, 10 + q * 4, 0, T * 2, T * 2 + TAU * (1 - q)); ctx.stroke();   // the timer ring shrinks
      ctx.restore();
      toxSkull(ctx, t.x, t.y - h - 22 + Math.sin(T * 4) * 3, 18 + q * 10, L, 0.9);
    }
  }, lights(e, Lt) { if (e.t < 1.5) Lt.add(X, Y - 30, R * 1.3, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_JIAXU = {
  jiaxu_skill: { cast: skill },
  jiaxu_ult: { cast: ult },
};
