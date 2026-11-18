// CHEN GONG (C039, class mage, code AD; MyTeam Warlords 2026-10-26). Art = c039_chengong #6 (assets/src/c039_chengong/install_cg_hero.py).
// User kit: "สกิล คุกน้ำจับ ศัตรู 1 เป้าหมาย 3 วินาที น้ำเรืองแสงสวยๆ อัลติ เรียกฝน สภาพอากาศ ฝนตก ศัตรูติดเปียก และเดินช้าลง10% สร้างความเสียหาย
// INT/2 เหมือนกับขงเบ้ง บังทอง".
//   basic          magefire_basic (a bolt from his staff), his own basic stats
//   chengong_skill Water Prison   a glowing sphere of water traps the foe nearest the aim (<= reach) for `hold` s: dmg x intBoost, it cannot
//                                 move or act (a stun that ignores ccResist; bosses bossHold) and is pinned inside the bubble
//   chengong_ult   Heaven's Rain  like Zhuge Liang / Pang Tong / Guo Jia: the WEATHER turns to heavy rain over the room for `dur` s
//                                 (weather.js heavenRain); every `tick` s every foe takes dmg x intBoost (x (1 + INT/2 %)), gets WET (+1 level)
//                                 and is SLOWED `slow` (10%); one team storm at a time (ends a running east wind / Ember Storm / Yellow Sky /
//                                 Eternal Winter), recast refreshes
// Looks (stats.skill.style / stats.ult.style, 5 each): a Aqua   b Deep Sea   c Jade Spring   d Moon Water   e Violet Tide
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, applyStatus, weatherDmg, areaFoe } from './combat.js';
import { glow, rgba, starPath } from '../core/render.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { heavenRain } from './weather.js';
import { cutStorms, cutRivalStorms } from './abilities_v10.js';
import { intBoost } from './abilities_guojia.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3ac8ff', c2: '#c8f4ff', d: '#0a4a7a' }, b: { c: '#2a6aff', c2: '#a8d8ff', d: '#0a1a5a' }, c: { c: '#2ad8a8', c2: '#d8fff0', d: '#0a4a3a' },
  d: { c: '#a8c8ff', c2: '#ffffff', d: '#2a3a6a' }, e: { c: '#8a5aff', c2: '#c8f0ff', d: '#2a0a5a' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function areaFoesOf(world, p) { return targetsFor(world, p.team || 'player').filter(liveA); }

// ================================================================================================== skill: Water Prison
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let tgt = null, best = Infinity;
  for (const f of foesOf(world, p)) { if (Math.hypot(f.x - p.x, f.y - p.y) > b.reach) continue; const d = Math.hypot(f.x - aim.x, f.y - aim.y); if (d < best) { best = d; tgt = f; } }
  const run = { tgt, held: false };
  if (!tgt) { floatLabel(world, p, 'NO TARGET', '#aaaaaa'); return run; }
  p.facing = tgt.x >= p.x ? 1 : -1; p.poseF = 3; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'WATER PRISON', L.c2); shout(p, 'prison', 0.8, 1.4);
  const hold = tgt.boss ? b.bossHold : b.hold, X = tgt.x, Y = tgt.y;
  dealDamage(world, tgt, b.dmg * intBoost(p), { source: p, kind: 'ice', dmgType: 'magic', isSkill: true, crit: false, color: L.c, flash: 0.1 });
  if (live(tgt) && tgt.status) { tgt.status.stun = Math.max(tgt.status.stun || 0, hold); if (typeof tgt.interrupt === 'function' && tgt.kind !== 'player') tgt.interrupt(world); applyStatus(tgt, { wet: true, source: p }); run.held = true; floatLabel(world, tgt, `TRAPPED ${hold}s`, L.c2); }
  impactFx(world, X, hy(tgt), L.c, 1.2); world.particles.burst('spark', X, hy(tgt), 18, { colors: [WHITE, L.c2, L.c], speed: 1.6 });
  sfx(world, 'ice', X, { pitch: 0.7, vol: 0.55 }); sfx(world, 'holy', X, { pitch: 1.6, vol: 0.35 });
  const h = (tgt.height || 80) * (tgt.scaleK || 1);
  spawnEffect(world, { x: X, y: Y, life: hold + 0.4, topLayer: true, update(e, w) {
    if (!live(tgt)) { e.t = Math.max(e.t, hold); return; }
    if (e.t < hold) { tgt.x = X; tgt.y = Y; tgt.vx = tgt.vy = 0; }   // pinned inside the bubble
    if (Math.random() < 0.5) w.particles.emit('spark', X + (Math.random() - 0.5) * h * 0.8, Y - Math.random() * h, { n: 1, colors: [WHITE, L.c2], speed: 0.3 });
    if (e.t >= hold && !e.burst) { e.burst = true; w.particles.burst('spark', X, Y - h * 0.5, 20, { colors: [WHITE, L.c2, L.c], speed: 1.8 }); sfx(w, 'ice', X, { pitch: 1.4, vol: 0.4 }); }
  }, ground(e, ctx, w) {
    const k = Math.min(1, e.t * 5, Math.max(0, hold - e.t) * 3 + 0.01), T = (w && w.time) || e.t;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    ctx.strokeStyle = rgba(L.c2, 0.8 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, h * 0.75, 0, TAU); ctx.stroke();
    ctx.rotate(T * 1.2); ctx.fillStyle = rgba(L.c, 0.35 * k); starPath(ctx, 0, 0, h * 0.6, 0.5, 6, 0); ctx.fill();
    ctx.restore();
  }, top(e, ctx, w) {   // the bubble: a glowing translucent water sphere with a bright rim, a wobble and rising bubbles
    const u = e.t >= hold ? (e.t - hold) / 0.4 : 0, k = Math.min(1, e.t * 6) * (1 - u), T = (w && w.time) || e.t, R = h * 0.68 * (1 + u * 0.6), cx = X, cy = Y - h * 0.5;
    if (k <= 0.01) return;
    const wob = 1 + 0.04 * Math.sin(T * 7);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, L.c);
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
    g.addColorStop(0, rgba(L.c2, 0.35 * k)); g.addColorStop(0.7, rgba(L.c, 0.22 * k)); g.addColorStop(1, rgba(L.c, 0.5 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, R * wob, R / wob, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.9 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(cx, cy, R * wob, R / wob, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = rgba(WHITE, 0.7 * k); ctx.beginPath(); ctx.ellipse(cx - R * 0.35, cy - R * 0.45, R * 0.22, R * 0.1, -0.6, 0, TAU); ctx.fill();   // highlight
    for (let i = 0; i < 7; i++) { const q = (T * 0.9 + i / 7) % 1; ctx.strokeStyle = rgba(L.c2, 0.8 * k * Math.sin(q * Math.PI)); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx + Math.sin(i * 2.3) * R * 0.5, cy + R * 0.6 - q * R * 1.2, 3 + (i % 3) * 2, 0, TAU); ctx.stroke(); }
    for (let i = 0; i < 3; i++) { const a0 = T * 2 + i * TAU / 3; ctx.strokeStyle = rgba(L.c, 0.7 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.08, R * 0.35, a0 * 0.2, a0, a0 + 1.4); ctx.stroke(); }   // water ribbons
    ctx.restore();
  }, lights(e, Lt) { Lt.add(X, Y - h * 0.5, 180, { color: L.c, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Heaven's Rain
function ult(world, p) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, look = LOOK[b.style] ? b.style : 'a', key = p.team || 'player';
  const reg = world._heavenRain || (world._heavenRain = {});
  p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 2; p.poseT = 0.6;
  floatLabel(world, p, "HEAVEN'S RAIN", L.c2); shout(p, 'rain', 1, 2.2, true);
  cutRivalStorms(world, p);   heavenRain(world, b.dur);
  world.fx.flashScreen && world.fx.flashScreen('#a8d8ff', 0.25, 0.35);
  world.fx.ring(p.x, p.y, 20, 340, L.c, 0.6, 8); world.particles.burst('spark', p.x, p.y - 60, 20, { colors: [WHITE, L.c2, L.c], speed: 1.8 });
  sfx(world, 'ice', p.x, { pitch: 0.5, vol: 0.6 }); sfx(world, 'thunder', p.x, { pitch: 0.7, vol: 0.4 });
  const cur = reg[key];
  if (cur && !cur.dead && cur.data.left > 0) { const d = cur.data; d.src = p; d.b = b; d.left = b.dur; d.look = look; return cur; }
  reg[key] = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: { src: p, b, look, left: b.dur, tick: 0.5, ticks: 0, hits: 0, fade: 0, foes: [] }, update(e, w, dt) {
    const d = e.data, B = d.b, src = d.src;
    d.left -= dt; d.tick -= dt;
    const on = d.left > 0;
    d.fade = Math.max(0, Math.min(1, d.fade + (on ? dt / 0.6 : -dt / 1.5)));
    if (!on) { d.foes = []; if (d.fade <= 0) { e.t = e.life; if (reg[key] === e) reg[key] = null; } return; }
    if (d.tick > 0) return;
    d.tick += B.tick; d.ticks++;
    const list = areaFoesOf(w, src); d.foes = list;   // map-wide weather tick = AREA
    for (const t of list) {
      const dd = dealDamage(w, t, weatherDmg(src), { source: src, kind: 'ice', dmgType: 'magic', isUlt: true, crit: false, weather: true, aoe: true, color: LOOK[d.look].c, flash: 0.06, wet: true, slow: { amt: B.slow, dur: B.tick + 0.3 } });
      if (dd > 0) d.hits++;
    }
    sfx(w, 'ice', src.x, { vol: 0.25, pitch: 1.4 + Math.random() * 0.3 });
  }, ground(e, ctx, w) {   // glowing puddle ripples under every soaked foe
    const d = e.data; if (!(d.fade > 0.01)) return; const LL = LOOK[d.look], T = (w && w.time) || e.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const t of d.foes) { if (!live(t)) continue; for (let i = 0; i < 2; i++) { const u = (T * 1.2 + i * 0.5 + t.x * 0.003) % 1; ctx.strokeStyle = rgba(LL.c, 0.9 * d.fade * (1 - u)); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(t.x, t.y, 14 + 40 * u, (14 + 40 * u) * SQ, 0, 0, TAU); ctx.stroke(); } }
    ctx.restore();
  }, top(e, ctx, w) {   // a glowing coloured rain sheet over the whole view + bright drops and a glow on every soaked foe
    const d = e.data; if (!(d.fade > 0.01)) return; const LL = LOOK[d.look], T = (w && w.time) || e.t, R = w.camera.viewRect(40);
    ctx.save(); ctx.fillStyle = rgba(LL.d, 0.18 * d.fade); ctx.fillRect(R.x, R.y, R.w, R.h);   // tinted rain sky
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 90; i++) {   // big glowing streaks in the look's colour
      const u = (T * 1.6 + i * 0.137) % 1, x = R.x + ((i * 0.618 + T * 0.05) % 1) * R.w, y = R.y + u * R.h;
      ctx.strokeStyle = rgba(i % 3 ? LL.c : LL.c2, 0.55 * d.fade); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x - 6, y); ctx.stroke();
    }
    for (const t of d.foes) {
      if (!live(t)) continue; const th = (t.height || 80) * (t.scaleK || 1);
      for (let i = 0; i < 6; i++) { const u = (T * 2.4 + i * 0.17 + t.x * 0.01) % 1, x = t.x + (i - 2.5) * 10, y = t.y - th - 40 + u * (th + 40); ctx.strokeStyle = rgba(LL.c2, 0.95 * d.fade); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x - 3, y); ctx.stroke(); }
      glow(ctx, t.x, t.y - th * 0.5, th * 0.7, LL.c, 0.32 * d.fade);
    }
    ctx.restore();
  } });
  return reg[key];
}

export const ABILITIES_CHENGONG = {
  chengong_skill: { cast: skill },
  chengong_ult: { cast: ult },
};
