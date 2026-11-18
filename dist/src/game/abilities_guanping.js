// GUAN PING (C055, class spearman, code SP / guandao; MyTeam Warlords 2026-10-26). Art = c055_guanping #8 (assets/src/c055_guanping/install_gp_hero.py).
// User kit: "สกิล ปล่อยหมอกควันสีเขียวรอบๆตัว เป็นพื้นที่กว้าง ศัตรูที่โดนจะใบ้ตลอดเวลา 10 วิ อัลติ โจมตีรอบๆตัว 8 วินาที ศัตรูมีโอกาสเลือดไหล".
//   basic           spear_basic, his own basic stats
//   guanping_skill  Silent Mist     a wide glowing GREEN SMOKE cloud (`r`) around him for `dur` (10) s that moves with him: every foe inside is
//                                   SILENCED (ใบ้, abilities_zhangliang.js silence) for as long as it stays in (refreshed every `tick` s)
//   guanping_ult    Dragon Cyclone  for `dur` (8) s he whirls his glaive (he can still walk): every `tick` s every foe within `r` takes `dmg`
//                                   PHYSICAL damage and has a `bleed` (30%) chance of +1 BLEED level (game/effects.js)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Jade (green + gold)   b Emerald Night (deep green + white)   c Spring (lime + yellow)
import { spawnEffect } from './entity.js';
import { dealDamage } from './combat.js';
import { glow, rgba } from '../core/render.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { foesNear, foesNearA } from './abilities_bomber_job.js';
import { silence } from './abilities_zhangliang.js';
import { addEffect } from './effects.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3ad86a', c2: '#ffe27a', d: '#0a3a1a' },
  b: { c: '#1aa86a', c2: '#e8fff0', d: '#05200f' },
  c: { c: '#9aff3a', c2: '#fff27a', d: '#1a3a0a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

// ================================================================================================== skill: Silent Mist
function skill(world, p) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, R = b.r;
  p.poseF = 3; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.2);
  floatLabel(world, p, 'SILENT MIST', L.c2); shout(p, 'mist', 0.8, 1.4);
  world.fx.ring(p.x, p.y, 20, R, L.c, 0.5, 8); world.particles.burst('dust', p.x, p.y, 30, { r: R * 0.6 });
  sfx(world, 'curse', p.x, { pitch: 1.1, vol: 0.5 }); sfx(world, 'dash', p.x, { pitch: 0.6, vol: 0.4 });
  const run = { silenced: new Set(), ticks: 0 };
  const puffs = Array.from({ length: 28 }, (_, i) => ({ a: i * TAU / 28 + (i % 3) * 0.4, q: 0.3 + 0.65 * ((i * 0.7549 + 0.2) % 1), s: 0.5 + (i % 4) * 0.18, ph: i * 1.3 }));   // even spread all round him
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.8, data: { tick: 0 }, update(e, w, dt) {
    if (!gone(p)) { e.x = p.x; e.y = p.y; }
    if (e.t >= b.dur) return;
    const d = e.data; d.tick -= dt; if (d.tick > 0) return;
    d.tick += b.tick; run.ticks++;
    for (const t of foesNear(w, p, e.x, e.y, R)) { if (!live(t)) continue; silence(w, t, b.tick + 0.35); run.silenced.add(t); if (Math.random() < 0.3) w.particles.emit('spark', t.x, t.y - (t.height || 80) * 0.6, { n: 1, colors: [L.c2, L.c], speed: 0.4 }); }
  }, ground(e, ctx, w) {   // a glowing green ring on the ground
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 3) * Math.max(0, Math.min(1, (b.dur + 0.8 - e.t) / 0.8));
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R); g.addColorStop(0, rgba(L.c, 0.28 * k)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.shadowColor = L.c; ctx.shadowBlur = 16; ctx.strokeStyle = rgba(L.c, 0.7 * k); ctx.lineWidth = 3; ctx.setLineDash([R * 0.1, R * 0.06]); ctx.rotate(T * 0.3); ctx.beginPath(); ctx.arc(0, 0, R * 0.97, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }, top(e, ctx, w) {   // the smoke: soft glowing green puffs drifting and swirling round him, a few bright motes
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 3) * Math.max(0, Math.min(1, (b.dur + 0.8 - e.t) / 0.8));
    if (k <= 0.01) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const f of puffs) {
      const a = f.a + T * 0.35 * (f.q > 0.6 ? 1 : -1), rr = R * f.q, x = e.x + Math.cos(a) * rr, y = e.y + Math.sin(a) * rr * SQ - 30 - Math.sin(T * 1.3 + f.ph) * 10, s = 70 * f.s * (1 + 0.1 * Math.sin(T * 2 + f.ph));
      const g = ctx.createRadialGradient(x, y, 2, x, y, s); g.addColorStop(0, rgba(L.c, 0.3 * k)); g.addColorStop(0.6, rgba(L.c, 0.12 * k)); g.addColorStop(1, rgba(L.c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) { const q = (T * 0.4 + i / 12) % 1, a = i * 2.1; glow(ctx, e.x + Math.cos(a) * R * 0.8 * q, e.y + Math.sin(a) * R * 0.8 * q * SQ - 20 - q * 60, 10, L.c2, 0.6 * k * Math.sin(q * Math.PI)); }
    ctx.restore();
  }, lights(e, Lt) { if (e.t < b.dur) Lt.add(e.x, e.y - 30, R * 1.1, { color: L.c, intensity: 0.4, glow: 0.3 }); } });
  return run;
}

// ================================================================================================== ult: Dragon Cyclone
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  floatLabel(world, p, 'DRAGON CYCLONE', L.c2); shout(p, 'cyclone', 1, 1.8, true);
  world.fx.ring(p.x, p.y, 10, b.r, L.c, 0.45, 10); world.fx.flashScreen && world.fx.flashScreen(L.c, 0.15, 0.2);
  sfx(world, 'dash', p.x, { pitch: 0.6, vol: 0.6 }); sfx(world, 'slash', p.x, { pitch: 0.7, vol: 0.6 });
  const run = { ticks: 0, hits: 0, bleeds: 0, spinning: true };
  p._gpSpinUntil = world.time + b.dur;
  spawnEffect(world, { x: p.x, y: p.y, life: b.dur + 0.5, topLayer: true, data: { tick: 0 }, update(e, w, dt) {
    if (gone(p)) { e.t = e.life; run.spinning = false; return; }
    e.x = p.x; e.y = p.y;
    if (e.t >= b.dur) { if (run.spinning) { run.spinning = false; w.fx.ring(p.x, p.y, 10, b.r, L.c2, 0.35, 8); } return; }
    p.poseF = Math.floor(e.t * 10) % 2 ? 3 : 2; p.poseT = 0.1; p.facing = Math.floor(e.t * 5) % 2 ? 1 : -1;
    const d = e.data; d.tick -= dt; if (d.tick > 0) return;
    d.tick += b.tick; run.ticks++;
    for (const t of foesNearA(w, p, p.x, p.y, b.r)) {
      const dd = dealDamage(w, t, b.dmg, { source: p, kind: 'phys', isUlt: true, color: L.c2, flash: 0.05, knockback: 10, aoe: true });
      if (dd > 0) run.hits++;
      if (live(t) && Math.random() < b.bleed) { addEffect(t, 'bleed', p); run.bleeds++; }
    }
    sfx(w, 'slash', p.x, { pitch: 0.9 + (run.ticks % 3) * 0.12, vol: 0.35 });
  }, ground(e, ctx, w) {   // a glowing ring of blade light on the ground
    if (!run.spinning) return;
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6);
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 18;
    ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
    ctx.rotate(T * 9); ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.8 * k); ctx.lineWidth = 8 - i * 2; ctx.beginPath(); ctx.arc(0, 0, b.r * (0.55 + i * 0.15), i * TAU / 3, i * TAU / 3 + 1.6); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // the cyclone: crescent blade arcs whirling round him at chest height + a soft green-gold column
    if (!run.spinning) return;
    const T = (w && w.time) || e.t, k = Math.min(1, e.t * 6), h = (p.height || 110) * (p.scaleK || 1), cy = e.y - h * 0.45;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, e.x, cy, b.r * 0.9, L.c, 0.25 * k);
    ctx.shadowColor = L.c; ctx.shadowBlur = 22; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a0 = T * 11 + i * TAU / 4, rr = b.r * (0.62 + 0.08 * (i % 2)), yo = cy + (i - 1.5) * 10;
      ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.9 * k); ctx.lineWidth = 7;
      ctx.beginPath(); ctx.ellipse(e.x, yo, rr, rr * 0.38, 0, a0, a0 + 1.3); ctx.stroke();
      ctx.strokeStyle = rgba(WHITE, 0.8 * k); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(e.x, yo, rr, rr * 0.38, 0, a0 + 0.9, a0 + 1.3); ctx.stroke();   // the bright blade tip
    }
    ctx.restore();
  }, lights(e, Lt) { if (run.spinning) Lt.add(e.x, e.y - 40, b.r * 1.3, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

export const ABILITIES_GUANPING = {
  guanping_skill: { cast: skill },
  guanping_ult: { cast: ult },
};
