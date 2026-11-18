// LU LINGQI ลิหลิงฉี (C049, class archer = AC, ornate bow with silver wing-blade limbs; MyTeam Warlords 2026-10-31). Art = design c049_lulingqi #10
// (assets/src/c049_lulingqi/install_llq_hero.py). User kit: "สกิล ยิงไปที่เป้าหมาย ติดมึนงง 3 วิ / อัลติ ยิงรอบตัว 3 ครั้ง ศัตรูที่โดนติดมึนงง 2 วิ / ทำสกิล 3 แบบ".
//   basic            archer_basic (one arrow), her own basic stats
//   lulingqi_skill   Stunning Arrow   ONE glowing silver-winged arrow (homing, `speed`) at the foe nearest the aim (<= `range`); it flies PAST
//                                     other foes to its target (Huang Yueying's locked bullet). On hit `dmg` phys + STUN `stun` (3) s
//                                     (combat.js applyStatus: the shared stun, ccResist shortens it - a 0.75 boss gets 0.75 s)
//   lulingqi_ult     Flying General's Storm   `waves` (3) rings of `arrows` glowing feather arrows fly out round her, `gap` s apart; the ring
//                                     front reaches `r`; every foe it passes takes `dmg` phys per wave. STUN `stun` (2) s: each foe is stunned
//                                     ONCE per cast (by the first wave that hits it) - waves 2 / 3 only deal damage, so the ult never chains
//                                     2 + 2 + 2 s of stun (no stunlock on bosses: 2 s x ccResist).
// Skill looks (stats.skill.style, LLQ_LOOK): a Silver Wing (silver-blue + red feathers)  b Crimson Pheasant (red-gold)  c Imperial Gold (gold +
// violet gem feathers). Ult designs (stats.ult.style, LLQ_ULT, chosen independently): a Silver Wing Ring  b Crimson Feather Spiral  c Golden Halberd Star. Every glow has a SOLID coloured layer under it (source-over) so it reads on bright / snowy maps.
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';
import { hyyTarget } from './abilities_hyy.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const LLQ_LOOK = {
  a: { name: 'Silver Wing', c: '#5ab4ff', c2: '#e8f6ff', fe: '#ff3a2a', solid: '#1a3c8a', d: '#08122e' },
  b: { name: 'Crimson Pheasant', c: '#ff6a3a', c2: '#ffe08a', fe: '#ff2a1a', solid: '#a01e08', d: '#360600' },
  c: { name: 'Imperial Gold', c: '#ffb81a', c2: '#fff0b0', fe: '#b04aff', solid: '#7a4a00', d: '#2a1400' },
};
/** The 3 ULT designs (stats.ult.style, chosen apart from the skill look): same mechanics, different shapes + colours.
 *  a Silver Wing Ring - interleaved rings of winged arrows; b Crimson Feather Spiral - the arrows swirl out on curved paths with feather
 *  ribbons and a feather-petal rosette seal; c Golden Halberd Star - 8 spokes of light beams with arrows riding them, an 8-point star seal. */
export const LLQ_ULT = {
  a: Object.assign({}, LLQ_LOOK.a, { name: 'Silver Wing Ring', design: 'ring' }),
  b: Object.assign({}, LLQ_LOOK.b, { name: 'Crimson Feather Spiral', design: 'spiral' }),
  c: Object.assign({}, LLQ_LOOK.c, { name: 'Golden Halberd Star', design: 'star' }),
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
const H = (p) => (p.height || 100) * (p.scaleK || 1);
const look = (st) => LLQ_LOOK[st && st.style] || LLQ_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** A small feather (leaf shape) centred at (x, y), angle a, length l: solid rim, colour body, white quill. */
function feather(ctx, x, y, a, l, col, solid, k) {
  if (k <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(solid, 0.8 * k);
  ctx.beginPath(); ctx.moveTo(-l * 0.55, 0); ctx.quadraticCurveTo(0, -l * 0.32, l * 0.55, 0); ctx.quadraticCurveTo(0, l * 0.32, -l * 0.55, 0); ctx.fill();
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(col, 0.95 * k);
  ctx.beginPath(); ctx.moveTo(-l * 0.45, 0); ctx.quadraticCurveTo(0, -l * 0.21, l * 0.45, 0); ctx.quadraticCurveTo(0, l * 0.21, -l * 0.45, 0); ctx.fill();
  ctx.strokeStyle = rgba(WHITE, 0.75 * k); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-l * 0.5, 0); ctx.lineTo(l * 0.45, 0); ctx.stroke();
  ctx.restore();
}

/** Her glowing arrow, tip at (x, y) pointing along a, length len: solid shaft under a glow streak, a white-hot diamond head, two small
 *  silver wing blades behind the head (her bow's wings) and two red pheasant fletches at the tail. */
export function llqArrow(ctx, x, y, a, len, L, k, s = 1) {
  if (k <= 0.01) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const tail = -len;
  const wing = (sg, grow) => { ctx.beginPath(); ctx.moveTo(-13 * s, 0); ctx.quadraticCurveTo(-19 * s, sg * (15 + grow) * s, -35 * s - grow * s, sg * (15 + grow) * s); ctx.quadraticCurveTo(-27 * s, sg * 6 * s, -25 * s, 0); ctx.closePath(); };
  const head = () => { ctx.beginPath(); ctx.moveTo(5 * s, 0); ctx.lineTo(-11 * s, -7 * s); ctx.lineTo(-7 * s, 0); ctx.lineTo(-11 * s, 7 * s); ctx.closePath(); };
  // 1) the soft colour halo (additive), 2) a DARK solid outline of every part, 3) the opaque coloured body, 4) white-hot cores
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(L.c, 0.35 * k); ctx.lineWidth = 16 * s; ctx.beginPath(); ctx.moveTo(tail, 0); ctx.lineTo(0, 0); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = rgba(L.d, 0.9 * k); ctx.lineWidth = 8 * s; ctx.beginPath(); ctx.moveTo(tail, 0); ctx.lineTo(-6 * s, 0); ctx.stroke();
  ctx.fillStyle = rgba(L.d, 0.9 * k); ctx.strokeStyle = rgba(L.d, 0.9 * k); ctx.lineWidth = 3.5 * s;
  for (const sg of [-1, 1]) { wing(sg, 1.5); ctx.fill(); ctx.stroke(); }
  head(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = rgba(L.solid, k); ctx.lineWidth = 4.5 * s; ctx.beginPath(); ctx.moveTo(tail, 0); ctx.lineTo(-6 * s, 0); ctx.stroke();
  ctx.strokeStyle = rgba(L.c, k); ctx.lineWidth = 2.2 * s; ctx.beginPath(); ctx.moveTo(tail * 0.9, 0); ctx.lineTo(-6 * s, 0); ctx.stroke();
  for (const sg of [-1, 1]) {
    ctx.fillStyle = rgba(L.c, k); wing(sg, 0); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 1.4 * s; ctx.beginPath(); ctx.moveTo(-16 * s, sg * 2 * s); ctx.quadraticCurveTo(-21 * s, sg * 10 * s, -31 * s, sg * 12 * s); ctx.stroke();
  }
  ctx.fillStyle = rgba(L.c2, k); head(); ctx.fill();
  ctx.restore();
  // red pheasant fletches at the tail
  const tx = x + Math.cos(a) * tail, ty = y + Math.sin(a) * tail;
  feather(ctx, tx + Math.cos(a - 0.5) * 6 * s, ty + Math.sin(a - 0.5) * 6 * s, a - 0.35, 20 * s, L.fe, L.d, k);
  feather(ctx, tx + Math.cos(a + 0.5) * 6 * s, ty + Math.sin(a + 0.5) * 6 * s, a + 0.35, 20 * s, L.fe, L.d, k);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 30 * s, L.c, 0.95 * k); glow(ctx, x, y, 8 * s, WHITE, k); ctx.restore();
}

/** The skill arrow: a locked homing arrow (flies past other foes to its target) drawn with llqArrow + a trail of light feathers. */
class LlqArrow extends HeroProjectile {
  constructor(o) { super(Object.assign({ style: 'arrow' }, o)); this.L = o.look; this.lock = o.lock || null; this.big = o.big || 1; }
  _homeTarget(world) { return this.lock && live(this.lock) ? this.lock : (this.lock ? null : super._homeTarget(world)); }
  hitTarget(world, t) { if (this.lock && live(this.lock) && t !== this.lock) return; super.hitTarget(world, t); }
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, s = this.big, L = this.L, a = Math.atan2(this.vy, this.vx);
    ctx.save(); ctx.lineCap = 'round';
    const pts = [[x, y]]; this._trail((tx, ty) => pts.push([tx, ty]));
    if (pts.length > 1) {
      const line = (w, col, al) => { ctx.strokeStyle = rgba(col, al); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); };
      ctx.globalCompositeOperation = 'source-over'; line(9 * s, L.d, 0.55); line(5 * s, L.c, 0.85);
      ctx.globalCompositeOperation = 'lighter'; line(18 * s, L.c, 0.22); line(2 * s, WHITE, 0.7);
      for (let i = 2; i < pts.length; i += 2) {
        const k = 1 - i / pts.length, j = Math.sin(i * 1.9 + this.age * 18) * 9 * s;
        if (i % 4 === 0) feather(ctx, pts[i][0], pts[i][1] + j, a + Math.sin(i + this.age * 10) * 0.8, 15 * s, i % 8 ? L.fe : L.c2, L.solid, 0.85 * k);
        else { ctx.globalCompositeOperation = 'lighter'; glow(ctx, pts[i][0], pts[i][1] - j, 8 * s, L.c, 0.8 * k); }
      }
    }
    ctx.restore();
    llqArrow(ctx, x + Math.cos(a) * 14 * s, y + Math.sin(a) * 14 * s, a, 62 * s, L, 1, s);
  }
}

function impact(world, t, L, size = 1) {
  if (!t) return;
  world.fx.ring(t.x, t.y, 8, 90 * size, L.c, 0.32, 7);
  world.particles.burst('spark', t.x, hy(t), Math.round(14 * size), { colors: [WHITE, L.c2, L.c, L.fe], speed: 2.2 * size });
  spawnEffect(world, { x: t.x, y: t.y + 200, life: 0.32, topLayer: true, top(e, ctx) {
    const k = e.t / 0.32, X = t.x, Y = hy(t);
    ctx.save(); ctx.fillStyle = rgba(L.solid, 0.45 * (1 - k)); ctx.beginPath(); ctx.arc(X, Y, 26 * size * (0.6 + k), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y, 75 * size * (0.6 + k * 0.6), L.c, 0.95 * (1 - k)); glow(ctx, X, Y, 26 * size, WHITE, 1 - k);
    ctx.restore();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + k * 2, r = 20 + 60 * k * size; feather(ctx, X + Math.cos(a) * r, Y + Math.sin(a) * r * 0.7, a, 16 * size, i % 2 ? L.fe : L.c2, L.solid, 1 - k); }
  } });
}

/** The stun seal over a stunned foe's head while it stays stunned: a solid halo ring, two red feathers + 3 gold stars circling, glow. */
export function stunSeal(world, t, L) {
  if (t._llqSeal && !t._llqSeal.dead) t._llqSeal.t = t._llqSeal.life;
  t._llqSeal = spawnEffect(world, { x: t.x, y: t.y, life: 30, topLayer: true, update(se) { if (!live(t) || !(t.status && t.status.stun > 0)) se.t = Math.max(se.t, se.life - 0.2); else { se.x = t.x; se.y = t.y; } }, top(se, ctx, w) {
    const k = Math.min(1, se.t * 6) * Math.min(1, (se.life - se.t) * 5), h = (t.height || 80) * (t.scaleK || 1), T = (w && w.time) || se.t;
    const X = t.x, Y = t.y - h - 14, R = Math.max(26, (t.r || 24) * 0.9);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = rgba(L.d, 0.9 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(X, Y, R, R * 0.36, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c, k); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(X, Y, R, R * 0.36, 0, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, X, Y, R * 1.6, L.c, 0.4 * k * (0.85 + 0.15 * Math.sin(T * 6)));
    ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(X, Y, R, R * 0.36, 0, 0, TAU); ctx.stroke();
    ctx.restore();
    for (let i = 0; i < 5; i++) {
      const a = T * 4 + i * TAU / 5, x = X + Math.cos(a) * R, y = Y + Math.sin(a) * R * 0.36;
      if (i < 2) feather(ctx, x, y, a + Math.PI / 2, 20, L.fe, L.d, k);
      else {
        ctx.save(); ctx.globalCompositeOperation = 'source-over';
        const st5 = (r0, r1) => { ctx.beginPath(); for (let j = 0; j < 10; j++) { const b2 = T * 3 + j * Math.PI / 5, r = j % 2 ? r0 : r1; ctx.lineTo(x + Math.cos(b2) * r, y + Math.sin(b2) * r); } ctx.closePath(); };
        ctx.fillStyle = rgba(L.d, 0.9 * k); st5(5, 11); ctx.fill(); ctx.fillStyle = rgba('#ffd23a', k); st5(3, 8); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 18, '#ffe07a', k); glow(ctx, x, y, 6, WHITE, k); ctx.restore();
      }
    }
  } });
  return t._llqSeal;
}

/** Stun t for `sec` s (the shared stun, ccResist shortens it). -> the seconds it got. */
function stun(world, p, t, sec, L) {
  if (!live(t) || !t.status) return 0;
  applyStatus(t, { stun: sec, source: p });
  const got = t.status.stun || 0;
  if (t.effects && t.effects.stun) t.effects.stun.t = Math.max(got, 0.01);
  if (typeof t.interrupt === 'function' && t.kind !== 'player' && got > 0) t.interrupt(world);
  if (got > 0) { stunSeal(world, t, L); floatLabel(world, t, 'STUN', L.c2); }
  return got;
}

// ================================================================================================== skill: Stunning Arrow
function skill(world, p, aim) {
  const b = S(p).skill, L = look(b), t = hyyTarget(world, p, aim, b.range);
  const ang = t ? Math.atan2(t.y - p.y, t.x - p.x) : aim.angle;
  if (t) p.facing = t.x >= p.x ? 1 : -1;
  p.poseF = 3; p.poseT = 0.35; p.casting = Math.max(p.casting || 0, 0.2);
  const m = handPos(p, ang), run = { target: t, hit: null, stun: 0 };
  floatLabel(world, p, 'STUNNING ARROW!', L.c2); shout(p, 'stunArrow', 0.8, 1.3);
  sfx(world, 'arrow', p.x, { pitch: 0.75, vol: 0.6 }); sfx(world, 'whoosh', p.x, { pitch: 1.5, vol: 0.35 });
  world.add(new LlqArrow({ x: m.x, y: m.y, z: m.z, angle: ang, team: 'player', source: p, speed: b.speed, dmg: b.dmg, look: L, color: L.c,
    lock: t, homing: t ? 14 : 0, glow: 90, life: b.range / b.speed + 0.5, radius: 12, kind: 'phys', knockback: 10, big: 1.25, hitOpts: { isSkill: true },
    onHit(w, q) {
      run.hit = q; run.stun = stun(w, p, q, b.stun, L);
      impact(w, q, L, 1.25);
      sfx(w, 'hit', q.x, { pitch: 1.3, vol: 0.5 });
    } }));
  muzzleFx(world, m.x, m.y - m.z, ang, L.c, 1);
  return run;
}

// ================================================================================================== ult: Flying General's Storm
function ult(world, p) {
  const b = S(p).ult, L = LLQ_ULT[b.style] || LLQ_ULT.a, D = L.design;
  p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, "FLYING GENERAL'S STORM!", L.c2); shout(p, 'storm', 1, 1.6, true);
  sfx(world, 'whoosh', p.x, { pitch: 0.8, vol: 0.6 });
  const OUT = b.out, run = { waves: 0, hits: 0, stunned: 0, perWave: [], stunnedFoes: new Set(), waveSets: [] };
  const end = b.delay + (b.waves - 1) * b.gap + OUT + 0.4;
  const e0 = spawnEffect(world, { x: p.x, y: p.y, life: end, topLayer: true, data: run, update(e, w) {
    if (!gone(p)) { e.x = p.x; e.y = p.y; }
    while (run.waves < b.waves && e.t >= b.delay + run.waves * b.gap) {   // a new wave leaves her bow
      if (gone(p)) { run.waves = b.waves; break; }
      const n = run.waves++; run.waveSets.push(new Set()); run.perWave.push(0);
      w.particles.burst('spark', e.x, e.y - H(p) * 0.5, 22, { colors: [WHITE, L.c2, L.c, L.fe], speed: 2.6 });
      w.shake && w.shake(2.5, 0.1); sfx(w, 'arrow', e.x, { pitch: 0.9 + n * 0.12, vol: 0.6 }); sfx(w, 'whoosh', e.x, { pitch: 1.4, vol: 0.35 });
      if (p.poseF != null) { p.poseF = 3; p.poseT = 0.22; p.facing = n % 2 ? -(p.facing || 1) : (p.facing || 1); }
    }
    // each live wave: its ring front sweeps out to r; every foe it reaches is hit once by that wave
    for (let n = 0; n < run.waves; n++) {
      const u = (e.t - b.delay - n * b.gap) / OUT; if (u < 0 || u > 1.05) continue;
      const R = 20 + (b.r - 20) * Math.min(1, 1 - (1 - Math.min(1, u)) * (1 - Math.min(1, u))), hit = run.waveSets[n];
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || hit.has(t)) continue;   // ring wave = AREA (stealth rule)
        const d = Math.hypot(t.x - e.x, (t.y - e.y) / SQ);
        if (d > b.r + (t.r || 20) * 0.5 || d > R + (t.r || 20)) continue;
        hit.add(t);
        const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c, flash: 0.08, knockback: 10, aoe: true });
        if (dd > 0) { run.hits++; run.perWave[n]++; }
        if (liveA(t) && !run.stunnedFoes.has(t)) { run.stunnedFoes.add(t); if (stun(w, p, t, b.stun, L) > 0) run.stunned++; }   // once per cast
        w.particles.burst('spark', t.x, hy(t), 6, { colors: [WHITE, L.c2, L.fe], speed: 1.6 });
      }
    }
  }, ground(e, ctx, w) {   // the seal under her feet (per design), solid first then the glow
    const k = Math.min(1, e.t * 5, (end - e.t) * 3), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, SQ);
    ctx.fillStyle = rgba(L.d, 0.3 * k); ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
    if (D === 'spiral') {   // a turning rosette of pheasant-feather petals
      for (let i = 0; i < 10; i++) {
        const a = T * 1.4 + i * TAU / 10; ctx.save(); ctx.rotate(a);
        ctx.fillStyle = rgba(L.solid, 0.55 * k); ctx.beginPath(); ctx.moveTo(30, 0); ctx.quadraticCurveTo(b.r * 0.5, -b.r * 0.16, b.r * 0.86, 0); ctx.quadraticCurveTo(b.r * 0.5, b.r * 0.05, 30, 0); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(i % 2 ? L.fe : L.c2, 0.75 * k); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(30, 0); ctx.quadraticCurveTo(b.r * 0.5, -b.r * 0.14, b.r * 0.84, 0); ctx.stroke();
        ctx.restore(); ctx.globalCompositeOperation = 'source-over';
      }
    } else if (D === 'star') {   // an 8-point star seal (Lu Bu's halberd star) turning slowly + a rune ring
      const star = (r0, r1) => { ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = T * 0.6 + i * TAU / 16, r = i % 2 ? r0 : r1; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); };
      ctx.strokeStyle = rgba(L.solid, 0.85 * k); ctx.lineWidth = 7; star(b.r * 0.42, b.r * 0.92); ctx.stroke();
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 2.5; star(b.r * 0.42, b.r * 0.92); ctx.stroke();
      ctx.strokeStyle = rgba(L.fe, 0.7 * k); ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) { const a = -T * 1.5 + i * TAU / 12; ctx.beginPath(); ctx.arc(0, 0, b.r * 0.3, a, a + 0.3); ctx.stroke(); }
    } else {
      for (let i = 0; i < 8; i++) { const a = -T * 2 + i * TAU / 8;
        ctx.strokeStyle = rgba(L.d, 0.7 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, b.r - 14, a, a + 0.45); ctx.stroke();
        ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r - 14, a, a + 0.45); ctx.stroke(); }
    }
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.25 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.restore();
  }, top(e, ctx) {   // every wave flies out from her body: a = interleaved RING of winged arrows, b = SPIRAL of feather arrows, c = STAR of light spokes
    const cy = e.y - H(p) * 0.45;
    for (let n = 0; n < run.waves; n++) {
      const u = (e.t - b.delay - n * b.gap) / OUT; if (u < 0 || u > 1.25) continue;
      const q = Math.min(1, u), k = Math.min(1, (1.25 - u) * 4), ease = 1 - (1 - q) * (1 - q), R = 30 + (b.r - 30) * ease;
      if (u < 0.3) {   // the burst of this wave
        const f = 1 - u / 0.3, rr = 30 + R * 0.9;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.solid, 0.7 * f); ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(e.x, cy, rr, rr * SQ, 0, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x, cy, 130 * (0.5 + u), L.c, 0.8 * f); glow(ctx, e.x, cy, 46, WHITE, 0.9 * f);
        ctx.strokeStyle = rgba(L.c2, 0.9 * f); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(e.x, cy, rr, rr * SQ, 0, 0, TAU); ctx.stroke();
        ctx.restore();
        if (D === 'spiral') for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + u * 6, r = 20 + rr * 0.8; feather(ctx, e.x + Math.cos(a) * r, cy + Math.sin(a) * r * SQ, a + 1.2, 26, i % 2 ? L.fe : L.c2, L.solid, f); }
      }
      if (D === 'spiral') {   // the arrows swirl out on a curved path, each with a feather ribbon behind
        const SW = 1.5, off = n * TAU / 3 / b.arrows * 2;
        for (let i = 0; i < b.arrows; i++) {
          const a0 = i * TAU / b.arrows + off, pos = (ee) => { const r = 30 + (b.r - 30) * ee, a = a0 + ee * SW; return [e.x + Math.cos(a) * r, cy + Math.sin(a) * r * SQ]; };
          const [x, y] = pos(ease), [xb, yb] = pos(Math.max(0, ease - 0.04)), dir = Math.atan2(y - yb, x - xb);
          if (u < 1) {
            ctx.save(); ctx.lineCap = 'round';
            const path = () => { ctx.beginPath(); for (let j = 0; j <= 8; j++) { const [px, py] = pos(Math.max(0, ease - 0.32 * j / 8)); if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); } };
            ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.6 * k); ctx.lineWidth = 9; path(); ctx.stroke();
            ctx.strokeStyle = rgba(i % 2 ? L.fe : L.c, 0.85 * k); ctx.lineWidth = 3.5; path(); ctx.stroke();
            ctx.restore();
            const [fx, fy] = pos(Math.max(0, ease - 0.2)); feather(ctx, fx, fy, dir + Math.sin(e.t * 20 + i) * 0.6, 20, L.fe, L.d, k * 0.9);
          }
          llqArrow(ctx, x, y, dir, 40 + 14 * (1 - q), L, k, 0.75);
        }
      } else if (D === 'star') {   // 8 spokes: a light beam from her body + the arrows riding it in a short file
        const SP = 8, per = Math.max(1, Math.round(b.arrows / SP)), off = n * (Math.PI / SP);
        for (let i = 0; i < SP; i++) {
          const a = i * TAU / SP + off, ca = Math.cos(a), sa = Math.sin(a), dir = Math.atan2(sa * SQ, ca);
          if (u < 1) {
            const r0 = Math.max(20, R * 0.15), x0 = e.x + ca * r0, y0 = cy + sa * r0 * SQ, x1 = e.x + ca * R, y1 = cy + sa * R * SQ;
            ctx.save(); ctx.lineCap = 'round';
            ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.65 * k); ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.strokeStyle = rgba(L.c, 0.75 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c, 0.35 * k); ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            ctx.restore();
          }
          for (let j = 0; j < per; j++) { const rr = Math.max(24, R - j * 46); llqArrow(ctx, e.x + ca * rr, cy + sa * rr * SQ, dir, 48 + 14 * (1 - q), L, k, 0.85); }
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, e.x + ca * (R + 14), cy + sa * (R + 14) * SQ, 22, L.fe, 0.9 * k); ctx.restore();   // a violet-gem spark at each spoke tip
        }
      } else {
        const off = n * (Math.PI / b.arrows);   // each wave is turned half a slot: the 3 rings interleave
        for (let i = 0; i < b.arrows; i++) {
          const a = i * TAU / b.arrows + off, ca = Math.cos(a), sa = Math.sin(a);
          const x = e.x + ca * R, y = cy + sa * R * SQ, dir = Math.atan2(sa * SQ, ca), len = 44 + 16 * (1 - q);
          if (u < 1) {   // a short streak behind each arrow (solid first)
            const x0 = e.x + ca * Math.max(20, R - 70), y0 = cy + sa * Math.max(20, R - 70) * SQ;
            ctx.save(); ctx.lineCap = 'round';
            ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.6 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
            ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
            ctx.restore();
          }
          llqArrow(ctx, x, y, dir, len, L, k, 0.8);
        }
      }
    }
  }, lights(e, Lt) { Lt.add(e.x, e.y - 50, b.r * 1.6, { color: L.c, intensity: 0.6, glow: 0.45 }); } });
  run.effect = e0;
  return run;
}

export const ABILITIES_LULINGQI = {
  lulingqi_skill: { cast: skill },
  lulingqi_ult: { cast: ult },
};
