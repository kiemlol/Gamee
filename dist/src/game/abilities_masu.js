// MA SU (C052, class mage, code AD; MyTeam Warlords 2026-10-26). Art = c052_masu #1 (assets/src/c052_masu/install_ms_hero.py), a GIANT BRUSH.
// User kit: "สกิล ลำแสงพู่กัน หยินหยาง เรืองแสงสีม่วงดำสวยๆ ใส่ศัตรู โดนสายสีใส่ ใบ้เป้าหมายหมู่ 5 วิ อัลติ เขียนคำสาปลงที่พื้น ใครโดนจะสร้าง
// ความเสียหายเป็น% ทุกๆ 2 วิ รวม 20% และใบ้ศัตรู 3 วิ".
//   basic        magefire_basic (an ink bolt from the brush), his own basic stats
//   masu_skill   Yin-Yang Brush   a glowing purple-black INK BEAM with a rolling yin-yang swept from the brush along the aim (`len` x `width`):
//                                 every foe in it takes dmg x intBoost and is SILENCED (ใบ้, abilities_zhangliang.js silence) `silence` (5) s
//   masu_ult     Ink Curse        he writes a glowing curse seal on the ground at the aim (`r`) for `dur` s; every `tick` (2) s each foe on it
//                                 loses `pct` (4 %) of its MAX HP (5 ticks = 20 %, a real number: no armour, no scaling) and is SILENCED `silence` (3) s
// Looks (stats.skill.style / stats.ult.style, 3 each): a Violet Ink (purple + white)   b Royal Ink (purple + gold)   c Blood Ink (purple + crimson)
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, areaFoe } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';
import { silence } from './abilities_zhangliang.js';

const TAU = Math.PI * 2, SQ = 0.5, INK = '#0e0614';
const LOOK = {
  a: { c: '#a05aff', c2: '#f0e0ff', d: '#2a0a4a' },
  b: { c: '#8a3aff', c2: '#ffd86a', d: '#1a0a3a' },
  c: { c: '#9a3aff', c2: '#ff5a7a', d: '#2a0a2a' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }

/** A glowing yin-yang (one half ink-black, one half the look's light colour) of radius r, turned rot. */
function yinYang(ctx, x, y, r, rot, a, L) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a;
  ctx.shadowColor = L.c; ctx.shadowBlur = 24;
  ctx.fillStyle = L.c2; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); ctx.arc(0, r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true); ctx.arc(0, -r / 2, r / 2, Math.PI / 2, -Math.PI / 2); ctx.fill();
  ctx.fillStyle = L.c2; ctx.beginPath(); ctx.arc(0, r / 2, r * 0.14, 0, TAU); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, -r / 2, r * 0.14, 0, TAU); ctx.fill();
  ctx.strokeStyle = L.c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  ctx.restore();
}

// ================================================================================================== skill: Yin-Yang Brush
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const ang = Math.atan2(aim.y - p.y, aim.x - p.x), ca = Math.cos(ang), sa = Math.sin(ang);
  const x1 = p.x + ca * 30, y1 = p.y - 40 + sa * 30, x2 = x1 + ca * b.len, y2 = y1 + sa * b.len * 1;
  p.facing = ca >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'YIN-YANG BRUSH', L.c2); shout(p, 'brush', 0.8, 1.4);
  sfx(world, 'curse', p.x, { pitch: 0.8, vol: 0.55 }); sfx(world, 'holy', p.x, { pitch: 0.7, vol: 0.35 });
  const run = { hits: 0, silenced: 0 };
  const vx = x2 - x1, vy = y2 - y1, len2 = vx * vx + vy * vy;
  for (const t of targetsFor(world, p.team || 'player').filter(liveA)) {   // the brush line = AREA (stealth rule)
    const ty = t.y - 40, u = Math.max(0, Math.min(1, ((t.x - x1) * vx + (ty - y1) * vy) / len2));
    if (Math.hypot(t.x - (x1 + vx * u), ty - (y1 + vy * u)) > b.width / 2 + (t.r || 20)) continue;
    const dd = dealDamage(world, t, b.dmg * intBoost(p), { source: p, kind: 'magic', dmgType: 'magic', isSkill: true, crit: false, color: L.c, flash: 0.1, aoe: true });
    if (dd > 0) run.hits++;
    if (liveA(t)) { silence(world, t, b.silence); run.silenced++; }
    impactFx(world, t.x, t.y - (t.height || 80) * 0.5, L.c, 0.9);
  }
  const life = 0.75;
  spawnEffect(world, { x: x1, y: y1, life, topLayer: true, top(e, ctx, w) {   // the ink beam: a black core with a glowing purple rim, ink splashes and a yin-yang rolling to the end
    const u = e.t / life, grow = Math.min(1, e.t / 0.18), k = u < 0.6 ? 1 : (1 - u) / 0.4, ex = x1 + vx * grow, ey = y1 + vy * grow, W0 = b.width * (0.7 + 0.3 * Math.sin(Math.min(1, u * 3) * Math.PI / 2));
    ctx.save(); ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(L.c, 0.55 * k); ctx.lineWidth = W0 * 1.25; ctx.shadowColor = L.c; ctx.shadowBlur = 30; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
    ctx.strokeStyle = rgba(INK, 0.85 * k); ctx.lineWidth = W0 * 0.7; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3; for (const s of [-1, 1]) { ctx.beginPath(); for (let i = 0; i <= 24; i++) { const q = i / 24, w2 = Math.sin(q * 12 + e.t * 20) * W0 * 0.3; ctx.lineTo(x1 + vx * grow * q - sa * (s * W0 * 0.32 + w2 * 0.3), y1 + vy * grow * q + ca * (s * W0 * 0.32 + w2 * 0.3)); } ctx.stroke(); }
    for (let i = 0; i < 9; i++) { const q = (i * 0.13 + e.t * 1.5) % 1; glow(ctx, x1 + vx * grow * q, y1 + vy * grow * q + Math.sin(i * 3) * W0 * 0.4, 16, L.c2, 0.5 * k); }
    ctx.restore();
    yinYang(ctx, ex, ey, W0 * 0.55, e.t * 14, k, L);
    yinYang(ctx, x1 + vx * grow * 0.5, y1 + vy * grow * 0.5, W0 * 0.3, -e.t * 10, 0.7 * k, L);
  }, lights(e, Lt) { Lt.add(x1 + vx * 0.5, y1 + vy * 0.5, b.len * 0.6, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  world.particles.burst('spark', x2, y2, 16, { colors: [L.c2, L.c], speed: 1.6 });
  return run;
}

// ================================================================================================== ult: Ink Curse
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let dx = (aim ? aim.x : p.x) - p.x, dy = (aim ? aim.y : p.y) - p.y; const dl = Math.hypot(dx, dy) || 1;
  if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
  const X = p.x + dx, Y = p.y + dy, R = b.r;
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 2; p.poseT = 0.6; p.casting = Math.max(p.casting || 0, 0.4);
  floatLabel(world, p, 'INK CURSE', L.c2); shout(p, 'curse', 1, 2.2, true);
  world.fx.flashScreen && world.fx.flashScreen(L.c, 0.2, 0.3);
  sfx(world, 'curse', X, { pitch: 0.5, vol: 0.65 }); sfx(world, 'thunder', X, { pitch: 0.6, vol: 0.3 });
  const run = { x: X, y: Y, ticks: 0, hits: 0, silenced: 0 };
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.8, data: { tick: b.tick }, update(e, w, dt) {
    if (e.t >= b.dur + 0.1 || run.ticks >= Math.round(b.dur / b.tick)) return;   // the last (5th) tick lands right at dur
    const d = e.data; d.tick -= dt; if (d.tick > 0) return;
    d.tick += b.tick; run.ticks++;
    for (const t of targetsFor(w, p.team || 'player').filter(liveA)) {
      const ex = (t.x - X) / R, ey = (t.y - Y) / (R * SQ);
      if (ex * ex + ey * ey > 1) continue;
      const dd = dealDamage(w, t, Math.max(1, (t.maxHp || 0) * b.pct / 100), { source: p, kind: 'magic', dmgType: 'magic', isUlt: true, crit: false, effectTick: true, color: L.c2, flash: 0.12, aoe: true });
      if (dd > 0) run.hits++;
      if (liveA(t)) { silence(w, t, b.silence); run.silenced++; }
      w.particles.burst('spark', t.x, t.y - (t.height || 80) * 0.5, 8, { colors: [L.c2, L.c], speed: 1.2 });
    }
    w.fx.ring(X, Y, R * 0.3, R, L.c, 0.4, 5); sfx(w, 'curse', X, { pitch: 1.1, vol: 0.35 });
  }, ground(e, ctx, w) {   // the curse seal: the ring is WRITTEN in (brush stroke grows round), glowing beads, an inner yin-yang, pulse each tick
    const T = (w && w.time) || e.t, write = Math.min(1, e.t / 0.6), k = Math.min(1, e.t * 4) * Math.max(0, Math.min(1, (b.dur + 0.8 - e.t) / 0.8)), pulse = 1 + 0.08 * Math.max(0, 1 - (e.t % b.tick) * 3);
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    ctx.fillStyle = rgba(INK, 0.3 * k); ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU * write); ctx.lineTo(0, 0); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    { const g = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, R); g.addColorStop(0, rgba(L.c, 0.35 * k * pulse)); g.addColorStop(0.75, rgba(L.c, 0.12 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU * write); ctx.lineTo(0, 0); ctx.fill(); } ctx.shadowColor = L.c; ctx.shadowBlur = 22; ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(L.c, 0.95 * k); ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, R * pulse, -Math.PI / 2, -Math.PI / 2 + TAU * write); ctx.stroke();
    ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * 0.78 * pulse, Math.PI / 2, Math.PI / 2 + TAU * write); ctx.stroke();
    ctx.rotate(T * 0.4); ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 4; ctx.beginPath();
    for (let i = 0; i <= 8; i++) { const a = i * TAU * 3 / 8; const q = Math.min(1, write * 1.2); ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R * 0.76 * q, Math.sin(a) * R * 0.76 * q); } ctx.stroke();   // an 8-point star
    for (let i = 0; i < 12; i++) { if (i / 12 > write) break; const a = i * TAU / 12 + T * 0.3; glow(ctx, Math.cos(a) * R * 0.89, Math.sin(a) * R * 0.89, 9 + 3 * Math.sin(T * 4 + i), i % 2 ? L.c2 : L.c, 0.8 * k); }   // small glowing beads round the seal (no letters; user 2026-10-28 "เอาภาษาออก ใช้เป็นแสงออร่า")
    ctx.restore();
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, R * 0.45, L.c, 0.5 * k * write); ctx.globalCompositeOperation = 'source-over'; yinYang(ctx, 0, 0, R * 0.22, -T * 1.2, 0.75 * k * write, L); ctx.restore();
  }, top(e, ctx, w) {   // small aura motes drifting up from the seal
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 3) * Math.max(0, Math.min(1, (b.dur - e.t) / 0.6));
    if (k <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {   // small aura motes rising from the seal (user: "ใช้เป็นแสงออร่า เล็กๆลอยขึ้นมา")
      const q = (T * (0.35 + (i % 5) * 0.06) + i * 0.137) % 1, a = i * 2.39996, rr = R * (0.15 + 0.8 * ((i * 0.618) % 1));
      const x = X + Math.cos(a) * rr + Math.sin(T * 2 + i) * 6, y = Y + Math.sin(a) * rr * SQ - q * 150, f = 0.85 * k * Math.sin(q * Math.PI);
      glow(ctx, x, y, 5 + (i % 3) * 2, i % 3 ? L.c : L.c2, f); glow(ctx, x, y, 1.6, '#ffffff', f);
    }
    ctx.restore();
  }, lights(e, Lt) { if (e.t < b.dur) Lt.add(X, Y, R * 1.3, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

export const ABILITIES_MASU = {
  masu_skill: { cast: skill },
  masu_ult: { cast: ult },
};
