// HUANG YUEYING หวงเย่อิง (C042, class gunner = GU, ONE ornate pistol; MyTeam Warlords 2026-10-31). Art = design c042_huangyueying #1
// (+ costume d04 = design #4). User kit: "สกิล ยิงกระสุนน้ำแข็งไปที่เป้าหมาย แช่แข็ง 3 วิ / อัลติ ช๊าด 3 วิ ยิงกระสุนธาตุ 6 นัด หลายสีเรืองแสงไปที่เป้าหมาย
// เป้าหมายติด ไฟไหม้ ชา พิษ มึนงง เปียก หวาดกลัว / สกิลติดตัว การยิงปกติ จะยิง สุ่มสถานะและสีของลูกกระสุนด้วย / ทำสกิล 3 แบบ".
//   huangyueying_basic  Elemental Shot (TRAIT Inventor's Rounds)  every basic shot is ONE bullet of a RANDOM element of the 6 (colour + trail
//                       of that element); on hit a WEAK short version of its status (BASIC_FX: 1.5 s, never adds a level to a status that is
//                       already on, stun only 0.6 s). Anti-chain: the same foe can be stunned / feared by her basics at most once per
//                       `lockS` (4) s (t._hyyLock) - so basics can never chain-lock a foe or a boss.
//   huangyueying_skill  Frost Round      ONE glowing ICE bullet (homing on the foe nearest the aim) - `dmg` + FREEZE `freeze` (3) s
//                                        (combat.js applyStatus freeze: the status Xue Ming uses, ccResist shortens it); an ice shell on the foe
//   huangyueying_ult    Elemental Barrage CHARGES `charge` (3) s in place (a turning gear-and-rune circle round the pistol; it can NOT be
//                                        cancelled - she is locked in it, only going down ends it), then fires 6 ELEMENT bullets `gap` s
//                                        apart at the target: fire -> burn, lightning -> paralysis + slow, poison -> poison, stun -> stun
//                                        `stun` s, water -> wet, fear -> fear (all existing statuses: effects.js / combat.js applyStatus);
//                                        each `dmg`, the stacking statuses run `ultFxS` (3) s
// Looks (stats.skill.style / stats.ult.style): a Crystal violet tech  b Frost blue  c Golden brass (HYY_LOOK) - the ice bullet, the freeze
// shell and the ult charge circle take the look's colours; the 6 element colours (HYY_ELEM) are the same in every look.
// Every glow has a SOLID coloured layer under it (source-over) so it reads on bright maps.
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, HeroProjectile, handPos, muzzleFx } from './abilities_fx.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
export const HYY_LOOK = {
  a: { name: 'Crystal Violet', c: '#b48aff', c2: '#efe6ff', ice: '#b8eaff', solid: '#5a2aa0', d: '#1e0a40' },
  b: { name: 'Frost Blue', c: '#5ac8ff', c2: '#eafaff', ice: '#d0f6ff', solid: '#1a6aa8', d: '#062a4a' },
  c: { name: 'Golden Brass', c: '#ffc84a', c2: '#fff4cc', ice: '#c4f0ff', solid: '#a0700e', d: '#3a2600' },
};
/** The 6 elements (basic shots + ult bullets): colour, solid under-layer colour, status, label. */
export const HYY_ELEM = [
  { id: 'fire', c: '#ff6a2a', s: '#9a2400', st: 'burn', lab: 'BURN' },
  { id: 'lightning', c: '#ffe83a', s: '#8a7400', st: 'paralysis', lab: 'SHOCK' },
  { id: 'poison', c: '#a8e03a', s: '#3a5a10', st: 'poison', lab: 'POISON' },
  { id: 'stun', c: '#fff0b8', s: '#a07a18', st: 'stun', lab: 'STUN' },
  { id: 'water', c: '#3ab0ff', s: '#0a4a9a', st: 'wet', lab: 'WET' },
  { id: 'fear', c: '#c05aff', s: '#3a0a6a', st: 'fear', lab: 'FEAR' },
];
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable && !(e.hp <= 0);
const hy = (t) => t.y - (t.height || 80) * 0.5;
const look = (st) => HYY_LOOK[st && st.style] || HYY_LOOK.a;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** The foe to shoot: the live foe nearest the aim point (within 240 px of it), else the nearest foe in front within range. */
export function hyyTarget(world, p, aim, range) {
  const foes = targetsFor(world, p.team || 'player').filter((t) => live(t) && Math.hypot(t.x - p.x, t.y - p.y) <= range);
  if (!foes.length) return null;
  if (aim && aim.x != null) {
    let best = null, bd = 240;
    for (const t of foes) { const d = Math.hypot(t.x - aim.x, t.y - aim.y); if (d < bd) { bd = d; best = t; } }
    if (best) return best;
  }
  const ang = aim && aim.angle != null ? aim.angle : ((p.facing || 1) > 0 ? 0 : Math.PI);
  let best = null, bd = Infinity;
  for (const t of foes) {
    const dx = t.x - p.x, dy = t.y - p.y, off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - ang), Math.cos(Math.atan2(dy, dx) - ang)));
    const d = Math.hypot(dx, dy) * (1 + off);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

/** Set a stacking effect's timer to `sec` without ever shortening a longer one that was already running. */
function effectTime(t, id, sec, prevT) { const f = t.effects && t.effects[id]; if (f) f.t = Math.max(prevT || 0, sec); }

/** Apply element `el` to t. mode 'ult' = the full status (+1 level, `ultFxS` s, stun `stun` s), 'basic' = the weak trait version. */
export function hyyElement(world, p, t, el, mode) {
  if (!live(t) || !t.status) return false;
  const u = S(p).ult, bs = S(p).basic, ult = mode === 'ult';
  const sec = ult ? u.ultFxS : bs.fxS;
  if (!ult) {   // anti-chain: stun / fear from her basics at most once per lockS on the same foe
    if (el.st === 'stun' || el.st === 'fear') {
      const L = t._hyyLock || (t._hyyLock = {});
      if (L[el.st] > world.time) return false;
      L[el.st] = world.time + bs.lockS;
    }
    // weak: never adds a level to a status that is already on (it only refreshes a short timer if it ran out)
    const cur = t.effects && t.effects[el.st];
    if (cur && cur.t > 0 && el.st !== 'stun') return false;
  }
  const prev = t.effects && t.effects[el.st] ? t.effects[el.st].t : 0;
  if (el.st === 'stun') {
    const s0 = ult ? u.stun : bs.stun;
    applyStatus(t, { stun: s0, source: p }); effectTime(t, 'stun', s0, ult ? prev : 0);
  } else if (el.st === 'paralysis') {
    applyStatus(t, { paralysis: true, slow: { amt: ult ? 0.4 : 0.2, dur: sec }, source: p }); effectTime(t, 'paralysis', sec, ult ? prev : 0);
  } else {
    if (el.st === 'burn') applyStatus(t, { burn: true, source: p }); else addEffect(t, el.st, p);
    effectTime(t, el.st, sec, ult ? prev : 0);
    if (el.st === 'burn' && t.status.burn) t.status.burn.t = t.effects.burn.t;
  }
  return true;
}

/** Her bullet: a streak in the element / look colour - a SOLID dark streak under an additive glow, a white-hot core, a glowing head
 *  (ice = a turning hex crystal). Optional `lock` target: homes on that foe only. */
class HyyBullet extends HeroProjectile {
  constructor(o) { super(Object.assign({ style: 'bullet' }, o)); this.solidCol = o.solidCol || '#202020'; this.ice = !!o.ice; this.lock = o.lock || null; this.big = o.big || 1; }
  _homeTarget(world) { return this.lock && live(this.lock) ? this.lock : (this.lock ? null : super._homeTarget(world)); }
  // a locked bullet (skill / ult) flies past other foes to ITS target ("fires at the target"); once the target is gone it hits anything
  hitTarget(world, t) { if (this.lock && live(this.lock) && t !== this.lock) return; super.hitTarget(world, t); }
  render(ctx) {
    if (this.delay > 0) return;
    const x = this.x, y = this.y - this.z, s = this.big, c = this.color;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const pts = [[x, y]]; this._trail((tx, ty) => pts.push([tx, ty]));
    const line = (w, col, a) => { if (pts.length < 2) return; ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); };
    ctx.globalCompositeOperation = 'source-over'; line(9 * s, this.solidCol, 0.55);
    ctx.globalCompositeOperation = 'lighter'; line(14 * s, c, 0.22); line(6 * s, c, 0.75); line(2.2 * s, WHITE, 0.9);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(this.solidCol, 0.9); ctx.beginPath(); ctx.arc(x, y, 7.5 * s, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 34 * s, c, 0.95); glow(ctx, x, y, 12 * s, WHITE, 0.95);
    if (this.ice) {   // a turning hex ice crystal on the head + frost flakes along the trail
      ctx.save(); ctx.translate(x, y); ctx.rotate(this.age * 9); ctx.strokeStyle = rgba(WHITE, 0.95); ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 13 * s, Math.sin(a) * 13 * s); ctx.stroke(); }
      ctx.restore();
      for (let i = 2; i < pts.length; i += 2) glow(ctx, pts[i][0] + Math.sin(i + this.age * 20) * 6, pts[i][1] + Math.cos(i * 1.7) * 6, 7, i % 4 ? c : WHITE, 0.8 * (1 - i / pts.length));
    } else {
      for (let i = 3; i < pts.length; i += 3) glow(ctx, pts[i][0], pts[i][1] + Math.sin(i + this.age * 30) * 5, 6 * s, c, 0.7 * (1 - i / pts.length));
    }
    ctx.restore();
  }
}

function impact(world, t, col, solid, size = 1) {
  if (!t) return;
  world.fx.ring(t.x, t.y, 6, 70 * size, col, 0.3, 6);
  world.particles.burst('spark', t.x, hy(t), Math.round(12 * size), { colors: [WHITE, col, col], speed: 2 * size });
  spawnEffect(world, { x: t.x, y: t.y + 200, life: 0.3, topLayer: true, top(e, ctx) {
    const k = e.t / 0.3, X = t.x, Y = hy(t);
    ctx.save(); ctx.fillStyle = rgba(solid, 0.45 * (1 - k)); ctx.beginPath(); ctx.arc(X, Y, 26 * size * (0.6 + k), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y, 70 * size * (0.6 + k * 0.6), col, 0.95 * (1 - k)); glow(ctx, X, Y, 26 * size, WHITE, 1 - k);
    ctx.restore();
  } });
}

// ================================================================================================== basic: Elemental Shot (trait)
function basic(world, p, aim) {
  const b = S(p).basic, el = HYY_ELEM[Math.floor(Math.random() * HYY_ELEM.length)], R = b.range;
  const m = handPos(p, aim.angle);
  p._hyyLastEl = el.id;
  world.add(new HyyBullet({ x: m.x, y: m.y, z: m.z, angle: aim.angle, team: 'player', source: p, speed: b.speed, dmg: b.dmg, color: el.c, solidCol: el.s,
    core: WHITE, glow: 70, life: R / b.speed, radius: 8, kind: 'phys', knockback: 8, big: 0.9,
    onHit(w, t) { const ok = hyyElement(w, p, t, el, 'basic'); impact(w, t, el.c, el.s, 0.6); if (ok) { p._hyyProcs = p._hyyProcs || {}; p._hyyProcs[el.id] = (p._hyyProcs[el.id] || 0) + 1; } } }));
  muzzleFx(world, m.x, m.y - m.z, aim.angle, el.c, 0.6);
  sfx(world, 'thunder', p.x, { pitch: 2.4 + Math.random() * 0.2, vol: 0.22, duck: false });
  return { el: el.id };
}

// ================================================================================================== skill: Frost Round
/** A glowing ice shell round a frozen foe (solid under-layer + glow + crystal facets), while it stays frozen. */
function iceShell(world, t, L, dur) {
  spawnEffect(world, { x: t.x, y: t.y, life: dur + 0.2, topLayer: true, update(se) { if (!live(t) || !(t.status && t.status.freeze > 0)) se.t = Math.max(se.t, se.life - 0.2); else { se.x = t.x; se.y = t.y; } }, top(se, ctx, w) {
    const k = Math.min(1, se.t * 6) * Math.min(1, (se.life - se.t) * 5), h = t.height || 80, R = Math.max(30, (t.r || 24) * 1.35), T = (w && w.time) || se.t;
    const X = t.x, Y = t.y;
    const shape = () => { ctx.beginPath(); ctx.moveTo(X, Y - h * 1.08); ctx.lineTo(X + R, Y - h * 0.66); ctx.lineTo(X + R * 0.85, Y + 2); ctx.lineTo(X - R * 0.85, Y + 2); ctx.lineTo(X - R, Y - h * 0.66); ctx.closePath(); };
    ctx.save();
    ctx.fillStyle = rgba(L.solid, 0.28 * k); shape(); ctx.fill();
    ctx.strokeStyle = rgba(L.d, 0.75 * k); ctx.lineWidth = 4; shape(); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, X, Y - h * 0.5, h * 0.75, L.ice, 0.45 * k * (0.85 + 0.15 * Math.sin(T * 5)));
    ctx.fillStyle = rgba(L.ice, 0.2 * k); shape(); ctx.fill();
    ctx.strokeStyle = rgba(WHITE, 0.9 * k); ctx.lineWidth = 2; shape(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X, Y - h * 1.08); ctx.lineTo(X + R * 0.2, Y + 2); ctx.moveTo(X - R, Y - h * 0.66); ctx.lineTo(X + R * 0.3, Y - h * 0.4); ctx.stroke();
    for (let i = 0; i < 4; i++) { const a = T * 2 + i * TAU / 4; glow(ctx, X + Math.cos(a) * R * 0.8, Y - h * (0.5 + 0.35 * Math.sin(a * 1.3)), 9, i % 2 ? WHITE : L.c, 0.85 * k); }
    ctx.restore();
  } });
}

function skill(world, p, aim) {
  const b = S(p).skill, L = look(b), t = hyyTarget(world, p, aim, b.range);
  const ang = t ? Math.atan2(t.y - p.y, t.x - p.x) : aim.angle;
  if (t) p.facing = t.x >= p.x ? 1 : -1;
  p.poseF = 3; p.poseT = 0.35; p.casting = Math.max(p.casting || 0, 0.2);
  const m = handPos(p, ang), run = { target: t, frozen: false, fired: true };
  floatLabel(world, p, 'FROST ROUND!', L.ice); shout(p, 'frost', 0.8, 1.3);
  sfx(world, 'thunder', p.x, { pitch: 1.8, vol: 0.35, duck: false }); sfx(world, 'whoosh', p.x, { pitch: 1.6, vol: 0.3 });
  world.add(new HyyBullet({ x: m.x, y: m.y, z: m.z, angle: ang, team: 'player', source: p, speed: b.speed, dmg: b.dmg, color: L.ice, solidCol: L.solid, ice: true,
    lock: t, homing: t ? 14 : 0, glow: 90, life: b.range / b.speed + 0.5, radius: 11, kind: 'magic', knockback: 4, big: 1.35,
    onHit(w, q) {
      applyStatus(q, { freeze: b.freeze, source: p });
      if (q.effects && q.effects.freeze) q.effects.freeze.t = Math.max(q.status.freeze, 0.01);
      run.frozen = !!(q.status && q.status.freeze > 0); run.hit = q;
      impact(w, q, L.ice, L.solid, 1.2);
      w.particles.burst('ice', q.x, hy(q), 18, { speed: 2.2 });
      w.particles.burst('spark', q.x, hy(q), 14, { colors: [WHITE, L.ice, L.c], speed: 2.6 });
      w.fx.ring(q.x, q.y, 10, 110, L.ice, 0.35, 8);
      sfx(w, 'hit', q.x, { pitch: 1.5, vol: 0.45 });
      if (run.frozen) iceShell(w, q, L, q.status.freeze);
    } }));
  muzzleFx(world, m.x, m.y - m.z, ang, L.ice, 1);
  world.particles.burst('ice', m.x, m.y - m.z, 10, { speed: 1.4 });
  return run;
}

// ================================================================================================== ult: Elemental Barrage
function ult(world, p, aim) {
  const b = S(p).ult, L = look(b);
  let t = hyyTarget(world, p, aim, b.range);
  if (t) p.facing = t.x >= p.x ? 1 : -1;
  const fireT = b.charge, end = b.charge + (HYY_ELEM.length - 1) * b.gap + 0.5;
  p.casting = Math.max(p.casting || 0, b.charge + (HYY_ELEM.length - 1) * b.gap + 0.15);   // locked in place: NOT cancellable
  p.poseF = 2; p.poseT = b.charge;
  shout(p, 'barrage', 1, 1.6, true); floatLabel(world, p, 'CHARGING...', L.c2);
  sfx(world, 'buff', p.x, { pitch: 0.6, vol: 0.5 });
  const run = { charged: false, fired: 0, hits: 0, applied: {}, target: t, cancelled: false, x: aim.x, y: aim.y };
  p._hyyUlt = run;
  spawnEffect(world, { x: p.x, y: p.y, life: end, topLayer: true, data: { next: 0 }, update(e, w) {
    e.x = p.x; e.y = p.y;
    if (gone(p)) { run.cancelled = true; e.t = e.life; return; }
    if (e.t < fireT) { if (Math.random() < 0.3) w.particles.burst('spark', p.x + (p.facing || 1) * 30, p.y - 60, 1, { colors: [L.c2, HYY_ELEM[Math.floor(e.t * 6) % 6].c], speed: 0.8 }); return; }
    if (!run.charged) { run.charged = true; floatLabel(w, p, 'ELEMENTAL BARRAGE!', L.c2); w.shake && w.shake(3, 0.15); sfx(w, 'blessing', p.x, { pitch: 1.4, vol: 0.5 }); }
    const d = e.data;
    while (d.next < HYY_ELEM.length && e.t >= fireT + d.next * b.gap) {
      const el = HYY_ELEM[d.next];
      if (!live(t)) t = hyyTarget(w, p, { x: run.x, y: run.y, angle: (p.facing || 1) > 0 ? 0 : Math.PI }, b.range);
      const ang = t ? Math.atan2(t.y - p.y, t.x - p.x) : ((p.facing || 1) > 0 ? 0 : Math.PI);
      if (t) p.facing = t.x >= p.x ? 1 : -1;
      p.poseF = 3; p.poseT = b.gap + 0.1;
      const m = handPos(p, ang);
      w.add(new HyyBullet({ x: m.x, y: m.y, z: m.z, angle: ang, team: 'player', source: p, speed: b.speed, dmg: b.dmg, color: el.c, solidCol: el.s,
        lock: t, homing: t ? 16 : 0, glow: 100, life: b.range / b.speed + 0.6, radius: 10, kind: 'magic', knockback: 6, big: 1.25, hitOpts: { isUlt: true },
        onHit(w2, q) {
          run.hits++;
          if (hyyElement(w2, p, q, el, 'ult')) run.applied[el.st] = (run.applied[el.st] || 0) + 1;
          impact(w2, q, el.c, el.s, 1);
          floatLabel(w2, q, el.lab, el.c);
          if (el.id === 'water') w2.particles.burst('spark', q.x, hy(q), 10, { colors: ['#bfe8ff', el.c, WHITE], speed: 2 });
        } }));
      muzzleFx(w, m.x, m.y - m.z, ang, el.c, 1);
      sfx(w, 'thunder', p.x, { pitch: 2 + d.next * 0.12, vol: 0.3, duck: false });
      d.next++; run.fired = d.next;
    }
  }, top(e, ctx, w) {
    // the charge: a turning gear ring + rune ring round the pistol hand, the 6 element motes spiralling in, the glow growing for `charge` s
    if (gone(p)) return;
    const T = (w && w.time) || e.t, u = Math.min(1, e.t / fireT), out = e.t < fireT ? 1 : Math.max(0, 1 - (e.t - fireT) / 0.35);
    if (out <= 0) return;
    const m = handPos(p, (p.facing || 1) > 0 ? 0 : Math.PI), X = m.x, Y = m.y - m.z, R = 34 + 30 * u, k = Math.min(1, e.t * 4) * out;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba(L.d, 0.35 * k); ctx.beginPath(); ctx.arc(X, Y, R + 10, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.solid, 0.85 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(X, Y, R + 6, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, X, Y, R * 2.2, L.c, (0.3 + 0.5 * u) * k); glow(ctx, X, Y, 18 + 26 * u, WHITE, (0.4 + 0.6 * u) * k);
    ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X, Y, R + 6, 0, TAU); ctx.stroke();
    // gear teeth (turning one way) + a broken rune ring (the other way)
    ctx.save(); ctx.translate(X, Y); ctx.rotate(T * 2.2); ctx.fillStyle = rgba(L.c, 0.95 * k);
    for (let i = 0; i < 12; i++) { ctx.save(); ctx.rotate(i * TAU / 12); ctx.fillRect(R + 4, -4, 9, 8); ctx.restore(); }
    ctx.restore();
    ctx.save(); ctx.translate(X, Y); ctx.rotate(-T * 3); ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.beginPath(); ctx.arc(0, 0, R * 0.62, a, a + 0.7); ctx.stroke(); }
    ctx.restore();
    // the 6 element motes: they spiral in as the charge fills, each its own colour (solid dot under its glow)
    for (let i = 0; i < 6; i++) {
      const el = HYY_ELEM[i], a = T * 2.6 + i * TAU / 6, r = (R + 34) * (1 - 0.75 * u) + 8, x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r * 0.8;
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = rgba(el.s, 0.9 * k); ctx.beginPath(); ctx.arc(x, y, 6.5, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 22, el.c, k); glow(ctx, x, y, 7, WHITE, k);
    }
    // a charge bar arc over her head
    const h = (p.height || 108) * (p.scaleK || 1), bx = p.x, by = p.y - h - 22;
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = rgba(L.d, 0.85 * k); ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(bx, by, 16, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba(L.c2, k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by, 16, -Math.PI / 2, -Math.PI / 2 + TAU * u); ctx.stroke();
    ctx.restore();
  }, lights(e, Lt) { if (!gone(p)) Lt.add(p.x, p.y - 60, 160 + 120 * Math.min(1, e.t / fireT), { color: L.c, intensity: 0.6, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_HYY = {
  huangyueying_basic: { cast: basic },
  huangyueying_skill: { cast: skill },
  huangyueying_ult: { cast: ult },
};
