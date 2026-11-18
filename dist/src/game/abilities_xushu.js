// XU SHU (C051, class mage, code AD; MyTeam Warlords 2026-10-26). Art = c051_xushu #9 (assets/src/c051_xushu/install_xs_hero.py).
// User kit: "สกิล ปล่อยพิษเป็นหมู่ ลงพื้น ให้มีหัวกระโหลกเรืองแสงม่วงเขียวลอยขึ้นมา พิษจะอยู่ที่พื้น 8 วิ ใครเหยียบหรือโดนจะติดพิษรัวๆ
// อัลติ สภาพอากาศมีหัวกระโหลกม่วงเขียวลอยๆทั่วหน้าจอ ... ความแรง INT/2 สามารถทับกันได้เหมือนของขงเบ้ง บังทอง".
// Skulls -> glowing green / purple MOTES (user 2026-10-28; the skull art skills/xushu_skull_1..5 is no longer drawn).
//   basic        magefire_basic (a bolt from his fan), his own basic stats
//   xushu_skill  Poison Mist   a glowing purple-green poison pool at the aim (<= reach) for `dur` (8) s; every `tick` s every foe in it
//                              takes dmg x intBoost and +1 POISON level (stacks, game/effects.js); glowing green / purple motes rise out of it. Pools of
//                              several casts can lie on top of each other and all of them hit.
//   xushu_ult    Skull Mist    WEATHER: a purple-green toxic fog with glowing green / purple motes drifting over the whole view for `dur` s; every `tick` s
//                              EVERY foe takes dmg x intBoost (x (1 + INT/2 %)) and +1 POISON level (stacks). One team storm at a time
//                              (ends a running east wind / Ember Storm / Yellow Sky / Eternal Winter / Heaven's Rain), recast refreshes.
// Looks (stats.skill.style / stats.ult.style, 3 each): a Toxic (purple + green)   b Ghost Lime   c Night Violet
import { spawnEffect } from './entity.js';
import { dealDamage, targetsFor, weatherDmg, areaFoe } from './combat.js';
import { glow, rgba, dot, bakedShape } from '../core/render.js';
import { Q } from '../core/quality.js';
import { sfx, floatLabel } from './abilities_fx.js';
import { cutStorms, cutRivalStorms } from './abilities_v10.js';
import { intBoost } from './abilities_guojia.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const MOTE = ['#a64dff', '#5dff6a'];   // the motes are always glowing PURPLE + GREEN (user 2026-10-28), whatever the look
const LOOK = {
  a: { c: '#b05aff', c2: '#8aff5a', d: '#2a0a4a' },
  b: { c: '#5aff7a', c2: '#e0ffa8', d: '#0a3a1a' },
  c: { c: '#8a3aff', c2: '#d0a8ff', d: '#1a0a3a' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function foesOf(world, p) { return targetsFor(world, p.team || 'player').filter(live); }
function areaFoesOf(world, p) { return targetsFor(world, p.team || 'player').filter(liveA); }   // area hits: also vanish-hidden heroes

/** One glowing poison MOTE (user 2026-10-28: "เอาหัวกระโหลกม่วงๆเขียวๆออก ให้ใส่เป็นละออง สีเขียว สีม่วงเรืองแสงแทน"): a soft halo + a
 *  bright twinkling core. r = core radius px, k = alpha, col = green or purple. */
function mote(ctx, x, y, r, k, col, tw = 1) {
  if (k <= 0.01) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y, r * 5, col, 0.55 * k);
  dot(ctx, x, y, r * 1.1, col, k * tw);   // (stamped discs, 2026-11-10 renderer step 3: was a circle path each)
  dot(ctx, x, y, r * 0.3, WHITE, 0.35 * k * tw);   // a small white heart, the colour stays
  ctx.restore();
}

// ================================================================================================== skill: Poison Mist
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  let dx = aim.x - p.x, dy = aim.y - p.y; const dl = Math.hypot(dx, dy) || 1;
  if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
  const X = p.x + dx, Y = p.y + dy, R = b.r;
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.4; p.casting = Math.max(p.casting || 0, 0.25);
  floatLabel(world, p, 'POISON MIST', L.c2); shout(p, 'mist', 0.8, 1.4);
  world.fx.ring(X, Y, 20, R, L.c, 0.5, 6); world.particles.burst('spark', X, Y - 20, 22, { colors: [L.c2, L.c, WHITE], speed: 1.6 });
  sfx(world, 'poison', X, { pitch: 0.7, vol: 0.55 }); sfx(world, 'holy', X, { pitch: 0.6, vol: 0.3 });
  const run = { x: X, y: Y, ticks: 0, hits: 0 }, sk = [];
  spawnEffect(world, { x: X, y: Y, life: b.dur + 0.6, data: { tick: 0 }, update(e, w, dt) {
    const d = e.data;
    for (const s of sk) s.t += dt;
    while (sk.length && sk[0].t > sk[0].life) sk.shift();
    if (e.t < b.dur) for (let n = 0; n < 2; n++) if (Math.random() < dt * 14) { const a = Math.random() * TAU, q = Math.sqrt(Math.random()); sk.push({ x: X + Math.cos(a) * R * 0.85 * q, y: Y + Math.sin(a) * R * 0.85 * q * SQ, t: 0, life: 1.4 + Math.random() * 1, c: MOTE[Math.random() < 0.5 ? 0 : 1], s: 4 + Math.random() * 6, rise: 90 + Math.random() * 120, ph: Math.random() * TAU }); }
    if (e.t >= b.dur) return;
    d.tick -= dt; if (d.tick > 0) return;
    d.tick += b.tick; run.ticks++;
    for (const t of areaFoesOf(w, p)) {   // AREA poison zone
      const ex = (t.x - X) / R, ey = (t.y - Y) / (R * SQ);
      if (ex * ex + ey * ey > 1) continue;
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'poison', dmgType: 'magic', isSkill: true, crit: false, aoe: true, color: L.c2, flash: 0.05, poison: true });
      if (dd > 0) run.hits++;
      if (Math.random() < 0.5) w.particles.emit('spark', t.x, t.y - (t.height || 80) * 0.5, { n: 2, colors: [L.c2, L.c], speed: 0.6 });
    }
    if (run.ticks % 3 === 1) sfx(w, 'poison', X, { pitch: 1.2 + Math.random() * 0.3, vol: 0.2 });
  }, ground(e, ctx, w) {   // the glowing toxic pool: a bubbling purple-green ellipse with a bright rim and swirling wisps
    const k = Math.min(1, e.t * 4) * Math.max(0, Math.min(1, (b.dur + 0.6 - e.t) / 0.6)), T = (w && w.time) || e.t;
    if (k <= 0.01) return;
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ);
    // the pool baked once per look + size (2026-11-10 renderer step 3: 3 full gradient circles every frame): the dark floor, then the glow
    const ga = ctx.globalAlpha, PS = Math.min(1, 256 / R), D = Math.ceil(R * 2 * PS);
    const floor = bakedShape(`xsF|${L.d}|${D}`, D, D, (q) => { q.fillStyle = rgba(L.d, 0.35); q.beginPath(); q.arc(D / 2, D / 2, D / 2 * 0.95, 0, TAU); q.fill(); });
    const lightP = bakedShape(`xsL|${L.c}|${L.c2}|${D}`, D, D, (q) => { const g = q.createRadialGradient(D / 2, D / 2, D / 2 * 0.1, D / 2, D / 2, D / 2); g.addColorStop(0, rgba(L.c2, 0.45)); g.addColorStop(0.6, rgba(L.c, 0.32)); g.addColorStop(1, rgba(L.c, 0));
      q.globalCompositeOperation = 'lighter'; q.fillStyle = g; q.beginPath(); q.arc(D / 2, D / 2, D / 2, 0, TAU); q.fill(); q.beginPath(); q.arc(D / 2, D / 2, D / 2 * 0.9, 0, TAU); q.fill(); });
    ctx.globalAlpha = ga * k; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(floor, -R, -R, R * 2, R * 2);
    ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(lightP, -R, -R, R * 2, R * 2); ctx.globalAlpha = ga;
    ctx.shadowColor = L.c; ctx.shadowBlur = 18; ctx.strokeStyle = rgba(L.c, 0.85 * k); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R * (0.96 + 0.03 * Math.sin(T * 5)), 0, TAU); ctx.stroke();
    for (let i = 0; i < 3; i++) { const a0 = T * (0.8 + i * 0.3) + i * 2.1; ctx.strokeStyle = rgba(i % 2 ? L.c2 : L.c, 0.6 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R * (0.35 + i * 0.2), a0, a0 + 1.8); ctx.stroke(); }
    for (let i = 0; i < 10; i++) { const q = (T * 0.7 + i * 0.13) % 1, a = i * 2.39; dot(ctx, Math.cos(a) * R * 0.7 * ((i % 4) / 4 + 0.2), Math.sin(a) * R * 0.7 * ((i % 3) / 3 + 0.2), 4 + 6 * q, L.c2, 0.7 * k * Math.sin(q * Math.PI)); }   // popping bubbles
    ctx.restore();
  }, top(e, ctx, w) {   // glowing green / purple motes rising out of the pool, swaying, twinkling, fading
    const T = (w && w.time) || e.t;
    for (let j = 0, st = Q.fxStep || 1; j < sk.length; j += st) { const s = sk[j], u = s.t / s.life, k = Math.min(1, u * 5) * (1 - u); mote(ctx, s.x + Math.sin(T * 3 + s.ph) * 12, s.y - u * s.rise, s.s * (1 - u * 0.4), k, s.c, 0.7 + 0.3 * Math.sin(T * 9 + s.ph)); }
  }, lights(e, Lt) { if (e.t < b.dur) Lt.add(X, Y - 20, R * 1.2, { color: L.c, intensity: 0.5, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Skull Mist (weather)
function ult(world, p) {
  const b = S(p).ult, look = LOOK[b.style] ? b.style : 'a', L = LOOK[look], key = p.team || 'player';
  const reg = world._skullMist || (world._skullMist = {});
  p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 2; p.poseT = 0.6;
  floatLabel(world, p, 'SKULL MIST', L.c2); shout(p, 'skulls', 1, 2.2, true);
  cutRivalStorms(world, p);   world.fx.flashScreen && world.fx.flashScreen(L.c, 0.25, 0.35);
  world.fx.ring(p.x, p.y, 20, 340, L.c, 0.6, 8); world.particles.burst('spark', p.x, p.y - 60, 24, { colors: [L.c2, L.c, WHITE], speed: 1.8 });
  sfx(world, 'poison', p.x, { pitch: 0.5, vol: 0.6 }); sfx(world, 'holy', p.x, { pitch: 0.5, vol: 0.4 });
  const cur = reg[key];
  if (cur && !cur.dead && cur.data.left > 0) { const d = cur.data; d.src = p; d.b = b; d.left = b.dur; d.look = look; return cur; }
  const sk = Array.from({ length: 110 }, (_, i) => ({ u: (i * 0.5698 + 0.13) % 1, v: (i * 0.7549 + 0.37) % 1,   /* 2-D low-discrepancy spread (no diagonal lines) */ g: i % 2, s: 3 + (i % 5) * 2, sp: 0.015 + (i % 5) * 0.007, ph: i * 1.7 }));
  reg[key] = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: { src: p, b, look, left: b.dur, tick: 0.5, ticks: 0, hits: 0, fade: 0, foes: [] }, update(e, w, dt) {
    const d = e.data, B = d.b, src = d.src;
    d.left -= dt; d.tick -= dt;
    const on = d.left > 0;
    d.fade = Math.max(0, Math.min(1, d.fade + (on ? dt / 0.6 : -dt / 1.5)));
    if (!on) { d.foes = []; if (d.fade <= 0) { e.t = e.life; if (reg[key] === e) reg[key] = null; } return; }
    if (d.tick > 0) return;
    d.tick += B.tick; d.ticks++;
    const list = areaFoesOf(w, src); d.foes = list;   // map-wide weather = AREA
    for (const t of list) {
      const dd = dealDamage(w, t, weatherDmg(src), { source: src, kind: 'poison', dmgType: 'magic', isUlt: true, crit: false, weather: true, aoe: true, color: LOOK[d.look].c2, flash: 0.06, poison: true });
      if (dd > 0) d.hits++;
    }
    sfx(w, 'poison', src.x, { vol: 0.25, pitch: 1.2 + Math.random() * 0.3 });
  }, ground(e, ctx, w) {   // a toxic glow pool under every poisoned foe
    const d = e.data; if (!(d.fade > 0.01)) return; const LL = LOOK[d.look], T = (w && w.time) || e.t;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const t of d.foes) { if (!live(t)) continue; const u = (T * 1.1 + t.x * 0.003) % 1; ctx.strokeStyle = rgba(LL.c2, 0.8 * d.fade * (1 - u)); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(t.x, t.y, 16 + 36 * u, (16 + 36 * u) * SQ, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }, top(e, ctx, w) {   // the toxic sky: a purple-green fog tint, glowing mist bands and green / purple motes drifting over the whole view
    const d = e.data; if (!(d.fade > 0.01)) return; const LL = LOOK[d.look], T = (w && w.time) || e.t, V = w.camera.viewRect(60);
    ctx.save(); ctx.fillStyle = rgba(LL.d, 0.32 * d.fade); ctx.fillRect(V.x, V.y, V.w, V.h);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) { const y = V.y + V.h * (0.15 + i * 0.18) + Math.sin(T * 0.6 + i) * 20; glow(ctx, V.x + ((i * 0.37 + T * 0.03) % 1) * V.w, y, V.w * 0.35, i % 2 ? LL.c2 : LL.c, 0.2 * d.fade); }
    ctx.restore();
    for (let j = 0, st = Q.fxStep || 1; j < sk.length; j += st) { const s = sk[j];   // fewer motes on low graphics / big fights
      const x = V.x + ((s.u + T * s.sp) % 1) * V.w, y = V.y + V.h * (0.05 + s.v * 0.9) + Math.sin(T * 1.5 + s.ph) * 22;
      mote(ctx, x, y, s.s, 0.85 * d.fade, MOTE[s.g], 0.6 + 0.4 * Math.sin(T * 4 + s.ph));
    }
    for (const t of d.foes) { if (!live(t)) continue; const th = (t.height || 80) * (t.scaleK || 1); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, t.x, t.y - th * 0.5, th * 0.7, LL.c2, 0.28 * d.fade); ctx.restore(); }
  } });
  return reg[key];
}

export const ABILITIES_XUSHU = {
  xushu_skill: { cast: skill },
  xushu_ult: { cast: ult },
};
