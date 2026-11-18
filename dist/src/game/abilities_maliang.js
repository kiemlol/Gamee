// MA LIANG (C053, class mage, code AD; MyTeam Warlords 2026-10-26). Art = c053_maliang #8 (assets/src/c053_maliang/install_ml_hero.py), "White Brows".
// User kit: "สกิล ปล่อยมือปีศาจมืดที่พื้น โจมตีเป็นกลุ่ม ติดสถานะหวาดกลัว 5 วิ อัลติ ปล่อยลูกกลมดูดศัตรูรอบๆให้เข้าไปหาเหมือนหลุมดำ
// แบล็คโฮล 5 วินาที ทำเรืองแสงสวยๆสีม่วงๆ ชมพูๆ มีพลังปีศาจ".
//   basic          magefire_basic (a bolt from his fan), his own basic stats
//   maliang_skill  Demon Hands   dark demon hands burst out of the ground in a circle at the aim (<= reach, radius r): after `delay` s every
//                                foe in it takes dmg x intBoost, gets +1 FEAR level and is TERRIFIED (runs away, abilities_v10.js terrify)
//                                `terror` (5) s - bosses are staggered `bossStagger` s instead
//   maliang_ult    Demon Star    a glowing purple-pink BLACK HOLE orb at the aim for `dur` (5) s: every foe within `r` is PULLED toward the
//                                centre (`pull` px/s, bosses x bossPull) and every `tick` s takes dmg x intBoost (x (1 + INT/2 %)); a last burst
// Looks (stats.skill.style / stats.ult.style, 3 each): a Demon Violet (purple + pink)   b Abyss Rose (pink + dark)   c Night Orchid (violet + white)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';
import { addEffect } from './effects.js';
import { terrify } from './abilities_v10.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff', VOID = '#0a0412';
const LOOK = {
  a: { c: '#b04aff', c2: '#ff6ad8', d: '#2a0a3a' },
  b: { c: '#ff4aa8', c2: '#ffb8e8', d: '#3a0a24' },
  c: { c: '#8a5aff', c2: '#f0d8ff', d: '#1a0a3a' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
function aimAt(p, aim, reach) {
  let dx = (aim ? aim.x : p.x) - p.x, dy = (aim ? aim.y : p.y) - p.y; const dl = Math.hypot(dx, dy) || 1;
  if (dl > reach) { dx *= reach / dl; dy *= reach / dl; }
  return { x: p.x + dx, y: p.y + dy, dx };
}

/** One demon hand reaching up out of the ground, GLOWING (user 2026-10-28: "อยากให้สกิลมัน เรืองแสง และมือที่ตั้งขึ้นมา ... โยกไปมาเหมือนตะปบ
 *  ศัตรู"): a luminous purple-pink clawed hand that sways side to side and snaps its claws shut like a swipe. u 0..1 = rise, k = alpha,
 *  T = time, ph = this hand's phase. */
export function demonHand(ctx, x, y, s, u, k, L, flip, T = 0, ph = 0) {
  if (k <= 0.01) return;
  const h = s * Math.min(1, u * 1.6), up = Math.min(1, u * 1.6);
  const swing = Math.sin(T * 8 + ph);                                   // sway left / right
  const snap = Math.pow(Math.max(0, Math.sin(T * 8 + ph + 1.2)), 3);     // the claws close at the end of each swing (a swipe)
  const sw = (swing * 0.38 + Math.sin(u * 9) * 0.1) * up, c = snap * up;
  const tip = (yy) => yy * (1 - 0.22 * c), tx = (xx) => xx * (1 - 0.35 * c);   // curled claws: tips pulled down and in
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -1 : 1, 1); ctx.rotate(sw);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, 0, -h * 0.65, s * 0.75, L.c, 0.55 * k); glow(ctx, 0, -h * 0.85, s * 0.4, L.c2, (0.35 + 0.4 * c) * k);
  const path = () => {   // arm + palm + 4 hooked claws + a thumb
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, 0); ctx.lineTo(-s * 0.14, -h * 0.55); ctx.lineTo(-s * 0.26, -h * 0.72);
    ctx.quadraticCurveTo(tx(-s * 0.36), tip(-h * 0.98), tx(-s * 0.18), tip(-h * 0.9)); ctx.lineTo(-s * 0.12, -h * 0.78);
    ctx.quadraticCurveTo(tx(-s * 0.14), tip(-h * 1.12), tx(-s * 0.02), tip(-h * 1.0)); ctx.lineTo(0, -h * 0.8);
    ctx.quadraticCurveTo(tx(s * 0.06), tip(-h * 1.16), tx(s * 0.14), tip(-h * 0.98)); ctx.lineTo(s * 0.12, -h * 0.78);
    ctx.quadraticCurveTo(tx(s * 0.26), tip(-h * 1.06), tx(s * 0.3), tip(-h * 0.88)); ctx.lineTo(s * 0.2, -h * 0.68);
    ctx.quadraticCurveTo(s * 0.38, -h * 0.66, s * 0.3, -h * 0.52); ctx.lineTo(s * 0.14, -h * 0.5); ctx.lineTo(s * 0.12, 0);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, 0, 0, -h * 1.1); g.addColorStop(0, rgba(L.d, 0.2 * k)); g.addColorStop(0.45, rgba(L.c, 0.75 * k)); g.addColorStop(1, rgba(L.c2, 0.95 * k));
  ctx.shadowColor = L.c2; ctx.shadowBlur = 26; ctx.fillStyle = g; path(); ctx.fill();          // the glowing body of the hand
  ctx.shadowBlur = 12; ctx.strokeStyle = rgba(WHITE, 0.85 * k); ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();   // a hot white rim
  ctx.shadowBlur = 0;
  for (const [cx, cy] of [[-0.18, -0.9], [-0.02, -1.0], [0.14, -0.98], [0.3, -0.88]]) glow(ctx, tx(s * cx), tip(h * cy), 5 + 5 * c, WHITE, (0.5 + 0.5 * c) * k);   // glinting claw tips
  glow(ctx, 0, -h * 0.6, s * 0.12, L.c2, 0.9 * k); ctx.fillStyle = rgba(WHITE, 0.95 * k); ctx.beginPath(); ctx.arc(0, -h * 0.6, s * 0.04, 0, TAU); ctx.fill();   // a glowing eye in the palm
  ctx.restore();
  if (u > 0.4 && c > 0.6) for (let i = 0; i < 3; i++) { const q = (T * 2 + i / 3 + ph) % 1; glow(ctx, x + Math.sin(ph + i) * s * 0.3, y - h * (0.9 + q * 0.5), 3.5, i % 2 ? L.c2 : L.c, k * (1 - q)); }   // sparks shaken off the swipe
}

// ================================================================================================== skill: Demon Hands
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, A = aimAt(p, aim, b.reach), X = A.x, Y = A.y, R = b.r;
  p.facing = A.dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'DEMON HANDS', L.c2); shout(p, 'hands', 0.8, 1.4);
  sfx(world, 'curse', X, { pitch: 0.6, vol: 0.6 });
  const run = { hits: 0, feared: 0, done: false };
  const hands = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, q = i ? 0.35 + 0.6 * ((i * 0.618) % 1) : 0; return { x: X + Math.cos(a) * R * q, y: Y + Math.sin(a) * R * q * SQ, s: 60 + (i % 3) * 18, d: (i % 4) * 0.05, f: i % 2 === 1, ph: i * 1.7 }; });
  spawnEffect(world, { x: X, y: Y, life: b.delay + 1.3, update(e, w) {
    if (run.done || e.t < b.delay) return;
    run.done = true;
    for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {
      const ex = (t.x - X) / R, ey = (t.y - Y) / (R * SQ);
      if (ex * ex + ey * ey > 1) continue;
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'magic', dmgType: 'magic', isSkill: true, crit: false, color: L.c2, flash: 0.15, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { addEffect(t, 'fear', p); if (terrify(w, t, { terror: b.terror, bossStagger: b.bossStagger }, { x: X, y: Y })) run.feared++; }
    }
    w.fx.ring(X, Y, 10, R, L.c2, 0.45, 8); w.particles.burst('shadow', X, Y - 30, 26, { r: R * 0.6 }); w.particles.burst('spark', X, Y - 40, 24, { colors: [L.c2, L.c, WHITE], speed: 2 });
    w.shake && w.shake(5, 0.25); sfx(w, 'explosion', X, { pitch: 0.6, vol: 0.45 }); sfx(w, 'curse', X, { pitch: 1.2, vol: 0.4 });
  }, ground(e, ctx, w) {   // a dark demonic rift: a void ellipse with a glowing pink-purple rim and a rune ring
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 5) * Math.max(0, Math.min(1, (e.life - e.t) / 0.5));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    const g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R); g.addColorStop(0, rgba(VOID, 0.85 * k)); g.addColorStop(0.75, rgba(L.d, 0.6 * k)); g.addColorStop(1, rgba(L.d, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 20;
    ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R * 0.95, 0, TAU); ctx.stroke();
    ctx.rotate(-T * 0.8); ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.lineWidth = 3; ctx.setLineDash([R * 0.12, R * 0.07]); ctx.beginPath(); ctx.arc(0, 0, R * 0.75, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }, top(e, ctx, w) {   // the hands claw up, sway and swipe, sink back
    const T = (w && w.time) || e.t;
    for (const hd of hands) {
      const t0 = e.t - hd.d; if (t0 <= 0) continue;
      const u = Math.min(1, t0 / (b.delay + 0.15)), k = Math.min(1, t0 * 6) * Math.max(0, Math.min(1, (e.life - e.t) / 0.5)), sink = Math.max(0, e.t - (e.life - 0.5)) * 80;
      demonHand(ctx, hd.x, hd.y + sink, hd.s, u, k, L, hd.f, T, hd.ph);
    }
  }, lights(e, Lt) { Lt.add(X, Y - 30, R * 1.3, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Demon Star (black hole)
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, A = aimAt(p, aim, b.reach), X = A.x, Y = A.y, R = b.r;
  p.facing = A.dx >= 0 ? 1 : -1; p.poseF = 2; p.poseT = 0.6; p.casting = Math.max(p.casting || 0, 0.4);
  floatLabel(world, p, 'DEMON STAR', L.c2); shout(p, 'hole', 1, 2.2, true);
  world.fx.flashScreen && world.fx.flashScreen(L.c, 0.25, 0.35);
  sfx(world, 'curse', X, { pitch: 0.4, vol: 0.7 }); sfx(world, 'portal', X, { pitch: 0.5, vol: 0.5 });
  const run = { ticks: 0, hits: 0, pulled: new Set(), burst: false };
  const H = 70;   // the orb floats this high above the ground
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.7, topLayer: true, data: { tick: b.tick * 0.5 }, update(e, w, dt) {
    const d = e.data;
    if (e.t < b.dur) {
      for (const t of foesOf(w, p)) {   // the PULL: every foe within r slides toward the centre
        const dx = X - t.x, dy = Y - t.y, dl = Math.hypot(dx, dy);
        if (dl > R || dl < 6) continue;
        const sp = b.pull * (t.boss ? b.bossPull : 1) * (0.6 + 0.4 * (1 - dl / R)) * dt, m = Math.min(sp, dl - 4);
        t.x += dx / dl * m; t.y += dy / dl * m; run.pulled.add(t);
        if (Math.random() < dt * 6) w.particles.emit('spark', t.x, t.y - (t.height || 80) * 0.5, { n: 1, colors: [L.c2, L.c], speed: 0.5 });
      }
      d.tick -= dt;
      if (d.tick <= 0) {
        d.tick += b.tick; run.ticks++;
        for (const t of targetsFor(w, p.team || 'player').filter(liveA)) { if (Math.hypot(t.x - X, t.y - Y) > R) continue; const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'magic', dmgType: 'magic', isUlt: true, crit: false, color: L.c2, flash: 0.08, aoe: true }); if (dd > 0) run.hits++; }
        sfx(w, 'curse', X, { pitch: 1.4, vol: 0.2 });
      }
    } else if (!run.burst) {   // collapse: a last burst
      run.burst = true;
      for (const t of targetsFor(w, p.team || 'player').filter(liveA)) { if (Math.hypot(t.x - X, t.y - Y) > R * 0.6) continue; const dd = dealDamage(w, t, b.burst * intBoost(p), { source: p, kind: 'magic', dmgType: 'magic', isUlt: true, crit: false, color: WHITE, flash: 0.2, aoe: true }); if (dd > 0) run.hits++; }
      w.fx.ring(X, Y, 10, R * 0.8, L.c2, 0.5, 10); w.particles.burst('spark', X, Y - H, 40, { colors: [WHITE, L.c2, L.c], speed: 3 }); w.shake && w.shake(8, 0.3);
      sfx(w, 'explosion', X, { pitch: 0.5, vol: 0.6 });
    }
  }, ground(e, ctx, w) {   // the swirling accretion disc on the ground
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 3) * (e.t < b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / 0.7));
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, R * 0.05, 0, 0, R); g.addColorStop(0, rgba(L.c2, 0.4 * k)); g.addColorStop(0.5, rgba(L.c, 0.22 * k)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.shadowColor = L.c; ctx.shadowBlur = 16; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const r0 = R * (0.25 + i * 0.13), a0 = T * (3.2 - i * 0.4) + i * 1.3; ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.75 * k); ctx.lineWidth = 4 - i * 0.4; ctx.beginPath(); ctx.arc(0, 0, r0, a0, a0 + 2.2); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // the orb: a black core, a glowing pink-purple ring of fire, spiral wisps falling in, demon eyes flickering
    const T = (w && w.time) || e.t, grow = Math.min(1, e.t / 0.4), end = e.t < b.dur ? 1 : Math.max(0, 1 - (e.t - b.dur) / 0.7), k = grow * end, cy = Y - H;
    if (k <= 0.01) return;
    const r = 44 * grow * (e.t < b.dur ? 1 + 0.06 * Math.sin(T * 8) : 1 + (e.t - b.dur) * 2.5);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, X, cy, r * 3.2, L.c, 0.5 * k); glow(ctx, X, cy, r * 1.9, L.c2, 0.55 * k);
    for (let i = 0; i < 14; i++) {   // wisps spiralling into the hole
      const q = (T * 0.7 + i / 14) % 1, a = i * 2.4 + q * 5, rr = R * 0.9 * (1 - q);
      const x = X + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.45 + (1 - q) * H * 0.6;
      ctx.fillStyle = rgba(i % 2 ? L.c2 : L.c, 0.85 * k * Math.sin(q * Math.PI)); ctx.beginPath(); ctx.arc(x, y, 3 + 5 * (1 - q), 0, TAU); ctx.fill();
    }
    ctx.shadowColor = L.c2; ctx.shadowBlur = 26; ctx.strokeStyle = rgba(L.c2, 0.95 * k); ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(X, cy, r * 1.55, r * 0.5, -0.25, 0, TAU); ctx.stroke();   // the bright accretion ring
    ctx.restore();
    ctx.save(); ctx.globalAlpha = k;
    const g = ctx.createRadialGradient(X, cy, r * 0.2, X, cy, r); g.addColorStop(0, VOID); g.addColorStop(0.8, VOID); g.addColorStop(1, rgba(L.c, 0.9));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, cy, r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; const blink = Math.sin(T * 3) > -0.8 ? 1 : 0.1;
    ctx.fillStyle = rgba(L.c2, 0.95 * blink); for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(X + s * r * 0.3, cy - r * 0.05, r * 0.14, r * 0.06, s * 0.3, 0, TAU); ctx.fill(); }   // demon eyes
    ctx.strokeStyle = rgba(L.c, 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(X, cy, r * 1.55, r * 0.5, -0.25, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();   // the ring passes in front
    ctx.restore();
  }, lights(e, Lt) { if (e.t < b.dur + 0.4) Lt.add(X, Y - H, R * 1.4, { color: L.c, intensity: 0.8, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_MALIANG = {
  maliang_skill: { cast: skill },
  maliang_ult: { cast: ult },
};
