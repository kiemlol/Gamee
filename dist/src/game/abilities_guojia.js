// GUO JIA (C019, class mage/strategist, code AD; MyTeam Warlords 2026-10-25). Art = c019_guojia #4 (assets/src/c019_guojia/install_gj_hero.py).
// User kit: "สกิลปล่อย บอลหิมะ กลิ้งไปด้านหน้าจากก้อนเล็กไปก้อนใหญ่แล้วระเบิด คนโดนมีโอกาสแช่แข็ง 50% อัลติปล่อยสภาพอากาศหิมะตก แบบ ขงเบ้ง บังทอง
// เตียวก๊ก ให้ตัวละครที่โดนช้าลงและมีโอกาสแข็ง 20%".
//   basic         magefire_basic-style orb (his own basic stats)
//   guojia_skill  Avalanche Snowball   a snowball rolls `len` px along the aim, growing from r0 to r1: foes it rolls over take rollDmg once;
//                                      at the end it EXPLODES (blastR): every foe there takes dmg (x the hero page M.Dmg like a basic hit)
//                                      and has `chance` (50%) to be FROZEN `freeze` s (only a landed hit)
//   guojia_ult    Eternal Winter       like Zhuge Liang / Pang Tong / Zhang Jiao: the WEATHER turns to heavy snow over the room for `dur` s
//                                      (weather.js eternalWinter); every `tick` s every foe in the room takes dmg, is SLOWED (slow, slowDur)
//                                      and has `chance` (20%) to be FROZEN `freeze` s; one team storm at a time (ends a running east wind /
//                                      Ember Storm / Yellow Sky), recast refreshes
// Looks (user: "ทำสกิลมาให้เลือก 5 แบบ"): stats.skill.style / stats.ult.style
//   skill  a  Frost Orb        a white snowball with a frost ring and a snow trail; a round ice burst
//          b  Crystal Boulder  a faceted cyan ice crystal ball; ice spikes burst up
//          c  Snow Vortex      a swirling white-blue vortex ball; a ring of whirling snow
//          d  Starlight Snow   a sparkling snowball with star glints; a star-shaped flash of snowflakes
//          e  Aurora Ball      a cyan-violet glowing ball; an aurora ring burst
// User picks (2026-10-25): skill look a, ult look b; icons skill = option 2, ult = option 1 (spares in assets/NPCSK).
//   ult    a  Snowfall         soft heavy snow over the room, a cold blue tint
//          b  Ice Crown        a giant glowing snowflake sigil turning over the battlefield
//          c  Frost Ground     the ground freezes: an ice sheet with cracks under every foe
//          d  Aurora Night     aurora ribbons wave across the sky while it snows
//          e  Blizzard Wind    hard slanted wind streaks with the snow
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, weatherDmg, areaFoe } from './combat.js';
/** User 2026-10-26: "เพิ่มความแรงด้วยค่า INT/2" - the ult grows +INT/2 % (INT 40 = +20%). Shared with Zhou Yu (abilities_zhouyu.js). */
export const intOf = (p) => (p.cs && ((p.cs.sheet && p.cs.sheet.INT) || p.cs.int)) || 0;
export const intBoost = (p) => 1 + intOf(p) / 2 / 100;
import { glow, rgba } from '../core/render.js';
import { impactFx, sfx, floatLabel, handPos, muzzleFx } from './abilities_fx.js';
import { rng } from '../core/math.js';
import { eternalWinter } from './weather.js';
import { cutStorms, cutRivalStorms } from './abilities_v10.js';

const TAU = Math.PI * 2, SQ = 0.5;
const SNOW = '#ffffff', ICE = '#9fe8ff', CYAN = '#3ad0ff', DEEP = '#2a6ad0', VIOLET = '#b48aff', PALE = '#e4f8ff';
const S = (p) => p.skStats || p.hero.stats;
const gone = (a) => !a || a.dead || a.downed || a.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function neon(ctx, c = CYAN) { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; }
function shout(p, key, chance, dur = 1.5, important = false) {
  const v = p.hero.voice;
  if (v && v[key] && Math.random() < chance) p.say(v[key], dur, important);
}
function foesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(live); }
function areaFoesOf(world, p) { return (p.team && p.team !== 'player' ? world.players.filter((q) => q.team !== p.team) : world.enemies).filter(liveA); }
function flake(ctx, x, y, r, rot = 0) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = rot + i * TAU / 6; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); } ctx.stroke(); }
function freeze(w, t, src, s) { applyStatus(t, { freeze: s, source: src }); if (t.status && t.status.freeze > 0) { floatLabel(w, t, 'FROZEN', PALE); return true; } return false; }

// ---------------------------------------------------------------- the snowball looks (x, y = centre, r = radius, rot = roll angle)
const BALL = {
  a: (ctx, x, y, r, rot) => {   // Frost Orb
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 2.2, ICE, 0.45); ctx.restore();
    ctx.save(); neon(ctx, ICE); ctx.fillStyle = SNOW; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba('#c8e8ff', 0.9); ctx.beginPath(); ctx.arc(x + r * 0.2, y + r * 0.25, r * 0.7, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(CYAN, 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.12, rot, rot + 4.4); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; flake(ctx, x - r * 0.2, y - r * 0.2, r * 0.4, rot); ctx.restore();
  },
  b: (ctx, x, y, r, rot) => {   // Crystal Boulder
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 2, CYAN, 0.5); ctx.restore();
    ctx.save(); neon(ctx, CYAN); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = ICE; ctx.beginPath(); for (let i = 0; i < 8; i++) { const q = i * TAU / 8; const rr = r * (i % 2 ? 0.85 : 1.08); i ? ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr) : ctx.moveTo(rr, 0); } ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { const q = i * TAU / 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r); ctx.stroke(); }
    ctx.restore();
  },
  c: (ctx, x, y, r, rot) => {   // Snow Vortex
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, ICE); glow(ctx, x, y, r * 2, ICE, 0.4);
    for (let j = 0; j < 4; j++) { ctx.strokeStyle = rgba(j % 2 ? ICE : SNOW, 0.9); ctx.lineWidth = 4 - j * 0.5; ctx.beginPath(); for (let i = 0; i <= 24; i++) { const u = i / 24, q = rot * 2 + j * TAU / 4 + u * 4, rr = r * (1 - u * 0.85); i ? ctx.lineTo(x + Math.cos(q) * rr, y + Math.sin(q) * rr) : ctx.moveTo(x + Math.cos(q) * rr, y + Math.sin(q) * rr); } ctx.stroke(); }
    glow(ctx, x, y, r * 0.5, '#ffffff', 0.9); ctx.restore();
  },
  d: (ctx, x, y, r, rot) => {   // Starlight Snow
    BALL.a(ctx, x, y, r, rot);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) { const q = rot * 1.5 + i * TAU / 5, gx = x + Math.cos(q) * r * 1.4, gy = y + Math.sin(q) * r * 1.4; ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx - 7, gy); ctx.lineTo(gx + 7, gy); ctx.moveTo(gx, gy - 7); ctx.lineTo(gx, gy + 7); ctx.stroke(); glow(ctx, gx, gy, 8, '#fff6c0', 0.9); }
    ctx.restore();
  },
  e: (ctx, x, y, r, rot) => {   // Aurora Ball
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, VIOLET);
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r * 1.2); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, rgba(CYAN, 0.9)); g.addColorStop(1, rgba(VIOLET, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(VIOLET, 0.85); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, r * 1.35, r * 0.5, rot, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(CYAN, 0.85); ctx.beginPath(); ctx.ellipse(x, y, r * 1.35, r * 0.5, -rot, 0, TAU); ctx.stroke();
    ctx.restore();
  },
};
/** The explosion of each look. */
function burst(w, x, y, R, look) {
  w.fx.ring(x, y, 10, R * 1.1, look === 'e' ? VIOLET : CYAN, 0.45, 9);
  w.fx.ring(x, y, 6, R * 0.7, SNOW, 0.35, 6);
  w.fx.light(x, y - 30, R * 3, look === 'e' ? VIOLET : CYAN, 0.5, 0.9);
  w.particles.burst('spark', x, y - 30, 26, { colors: ['#ffffff', ICE, look === 'e' ? VIOLET : CYAN], speed: 2.2 });
  w.particles.burst('holy', x, y - 30, 12, { r: R * 0.4, colors: ['#ffffff', PALE, ICE] });
  if (look === 'b') spawnEffect(w, { x, y, life: 0.8, render(e, ctx) {   // ice spikes
    const k = Math.min(1, e.t / 0.12), al = 1 - Math.max(0, (e.t - 0.4) / 0.4);
    ctx.save(); neon(ctx, CYAN);
    for (let i = 0; i < 12; i++) { const q = i * TAU / 12, bx = x + Math.cos(q) * R * 0.6, by = y + Math.sin(q) * R * 0.3, hh = (40 + (i * 13) % 30) * k; ctx.fillStyle = rgba(i % 2 ? PALE : ICE, 0.9 * al); ctx.beginPath(); ctx.moveTo(bx - 10, by); ctx.lineTo(bx, by - hh); ctx.lineTo(bx + 10, by); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  } });
  if (look === 'd') spawnEffect(w, { x, y, life: 0.6, topLayer: true, render(e, ctx) {   // a star flash
    const k = e.t / 0.6, al = 1 - k; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba('#fffbe0', al); ctx.lineWidth = 6;
    for (let i = 0; i < 4; i++) { const q = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x - Math.cos(q) * R * k, y - 40 - Math.sin(q) * R * k); ctx.lineTo(x + Math.cos(q) * R * k, y - 40 + Math.sin(q) * R * k); ctx.stroke(); }
    ctx.restore();
  } });
  if (look === 'c') spawnEffect(w, { x, y, life: 0.8, render(e, ctx) {   // whirling snow ring
    const al = 1 - e.t / 0.8; ctx.save(); ctx.translate(x, y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; neon(ctx, ICE);
    for (let j = 0; j < 3; j++) { ctx.strokeStyle = rgba(SNOW, 0.8 * al); ctx.lineWidth = 6; const q = e.t * 10 + j * 2.1; ctx.beginPath(); ctx.arc(0, 0, R * (0.5 + j * 0.2), q, q + 2); ctx.stroke(); }
    ctx.restore();
  } });
}

// ---------------------------------------------------------------- Eternal Winter looks (drawn over the arena while it lasts; a = fade 0..1)
function arena(w) { const b = w.arena && w.arena.bounds; return b || { x: 0, y: 0, w: 1920, h: 1080 }; }
const WINTER = {
  a: { top(ctx, w, a, T) {   // Snowfall: soft cold tint + big slow flakes
    const B = arena(w); ctx.save(); ctx.fillStyle = rgba('#bfe4ff', 0.12 * a); ctx.fillRect(B.x - 200, B.y - 400, B.w + 400, B.h + 600);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) { const fx = B.x + ((i * 173.3 + T * (20 + i % 7 * 6)) % B.w), fy = B.y - 200 + ((i * 97.1 + T * (60 + i % 5 * 18)) % (B.h + 300)); glow(ctx, fx, fy, 5 + i % 4, SNOW, 0.8 * a); }
    ctx.restore(); } },
  b: { top(ctx, w, a, T) {   // Ice Crown: a giant snowflake sigil over the battlefield
    WINTER.a.top(ctx, w, a * 0.7, T); const B = arena(w), cx = B.x + B.w / 2, cy = B.y + B.h * 0.35, R = Math.min(B.w, B.h) * 0.42;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; neon(ctx, ICE); ctx.translate(cx, cy); ctx.scale(1, SQ); ctx.rotate(T * 0.15);
    ctx.strokeStyle = rgba(ICE, 0.35 * a); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(SNOW, 0.4 * a); ctx.lineWidth = 8; flake(ctx, 0, 0, R * 0.9, 0);
    for (let i = 0; i < 6; i++) { const q = i * TAU / 6; ctx.lineWidth = 4; flake(ctx, Math.cos(q) * R * 0.55, Math.sin(q) * R * 0.55, R * 0.15, q); }
    ctx.restore(); } },
  c: { ground(ctx, w, a, T, foes) {   // Frost Ground: an ice sheet with cracks + ice under every foe
    const B = arena(w); ctx.save(); ctx.fillStyle = rgba('#cfefff', 0.18 * a); ctx.fillRect(B.x, B.y, B.w, B.h);
    ctx.strokeStyle = rgba('#ffffff', 0.35 * a); ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) { let x = B.x + (i * 211.7) % B.w, y = B.y + (i * 131.3) % B.h; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k++) { x += ((i * 7 + k * 13) % 60) - 25; y += ((i * 11 + k * 5) % 40) - 15; ctx.lineTo(x, y); } ctx.stroke(); }
    for (const t of foes) { ctx.save(); ctx.translate(t.x, t.y); ctx.scale(1, SQ); glow(ctx, 0, 0, 60, ICE, 0.35 * a); ctx.restore(); }
    ctx.restore(); },
    top(ctx, w, a, T) { WINTER.a.top(ctx, w, a * 0.8, T); } },
  d: { top(ctx, w, a, T) {   // Aurora Night: aurora ribbons across the sky
    const B = arena(w); WINTER.a.top(ctx, w, a * 0.8, T);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 3; j++) { const col = [CYAN, VIOLET, '#7affc8'][j]; ctx.strokeStyle = rgba(col, 0.28 * a); ctx.lineWidth = 46 - j * 10; ctx.beginPath();
      for (let i = 0; i <= 30; i++) { const x = B.x - 100 + (B.w + 200) * i / 30, y = B.y - 160 + j * 50 + Math.sin(i * 0.5 + T * (0.8 + j * 0.3)) * 40; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    ctx.restore(); } },
  e: { top(ctx, w, a, T) {   // Blizzard Wind: hard slanted streaks
    const B = arena(w); ctx.save(); ctx.fillStyle = rgba('#d8eeff', 0.14 * a); ctx.fillRect(B.x - 200, B.y - 400, B.w + 400, B.h + 600);
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < 90; i++) { const sx = B.x - 300 + ((i * 151.7 + T * 700) % (B.w + 600)), sy = B.y - 300 + ((i * 89.3 + T * 380) % (B.h + 500)); ctx.strokeStyle = rgba(SNOW, (0.35 + (i % 3) * 0.2) * a); ctx.lineWidth = 1.5 + i % 3; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 46, sy - 24); ctx.stroke(); }
    ctx.restore(); } },
};

export const ABILITIES_GUOJIA = {
  guojia_skill: { cast(world, p, aim) {
    const b = S(p).skill, look = BALL[b.style] ? b.style : 'a', ux = Math.cos(aim.angle), uy = Math.sin(aim.angle);
    const x0 = p.x + ux * 40, y0 = p.y + uy * 20, run = { rolled: new Set(), blast: 0, frozen: 0 };
    floatLabel(world, p, 'AVALANCHE', ICE); shout(p, 'snowball', 0.7, 1.4);
    p.casting = Math.max(p.casting || 0, 0.3); p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.35;
    const m = handPos(p, aim.angle); muzzleFx(world, m.x, m.y - m.z, aim.angle, ICE, 1);
    sfx(world, 'ice', p.x, { pitch: 1.2, vol: 0.5 });
    const T = b.len / b.speed;
    return spawnEffect(world, { x: x0, y: y0, life: T + 0.05, topLayer: true, data: run, update(e, w) {
      const k = Math.min(1, e.t / T), x = x0 + ux * b.len * k, y = y0 + uy * b.len * k * SQ, r = b.r0 + (b.r1 - b.r0) * k;
      e.data.x = x; e.data.y = y; e.data.r = r;
      for (const f of areaFoesOf(w, p)) {
        if (run.rolled.has(f) || Math.hypot(f.x - x, (f.y - y) / SQ) > r + (f.r || 0)) continue;
        run.rolled.add(f); dealDamage(w, f, b.rollDmg, { source: p, kind: 'ice', isSkill: true, knockback: 30, kx: ux, ky: uy, color: ICE, aoe: true });
      }
      if (Math.random() < 0.6) w.particles.emit('magic', x - ux * r, y - r * 0.4, { n: 1, colors: [SNOW, ICE, PALE], size: 1 });
    }, end(e, w) {
      const d = e.data, x = d.x, y = d.y;
      if (x == null) return;
      burst(w, x, y, b.blastR, look); w.shake(6, 0.2); sfx(w, 'ice', x, { pitch: 0.7, vol: 0.8 }); sfx(w, 'explosion', x, { pitch: 1.4, vol: 0.4 });
      for (const f of areaFoesOf(w, p)) {
        if (Math.hypot(f.x - x, (f.y - y) / SQ) > b.blastR + (f.r || 0)) continue;
        const dd = dealDamage(w, f, b.dmg, { source: p, kind: 'ice', isSkill: true, knockback: 60, from: { x, y }, color: ICE, aoe: true });
        run.blast++;
        if (dd > 0 && rng.next() < b.chance && freeze(w, f, p, b.freeze)) run.frozen++;
      }
    }, render(e, ctx) {
      const d = e.data; if (d.x == null) return;
      ctx.save(); ctx.globalAlpha *= 0.35; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 0.35, 0, 0, TAU); ctx.fill(); ctx.restore();
      BALL[look](ctx, d.x, d.y - d.r, d.r, e.t * 9);
    }, lights(e, L) { const d = e.data; if (d.x != null) L.add(d.x, d.y - d.r, d.r * 4, { color: ICE, intensity: 0.5, glow: 0.3 }); } });
  } },

  guojia_ult: { cast(world, p) {
    const b = S(p).ult, look = WINTER[b.style] ? b.style : 'a', key = p.team || 'player';
    const reg = world._winter || (world._winter = {});
    p.casting = Math.max(p.casting || 0, 0.4); p.poseF = 2; p.poseT = 0.6;
    floatLabel(world, p, 'ETERNAL WINTER', ICE); shout(p, 'winter', 1, 2.2, true);
    cutRivalStorms(world, p);   eternalWinter(world, b.dur);
    world.fx.flashScreen && world.fx.flashScreen('#dff4ff', 0.3, 0.4);
    world.fx.ring(p.x, p.y, 20, 340, ICE, 0.6, 8); world.particles.burst('holy', p.x, p.y - 60, 20, { r: 40, colors: ['#ffffff', PALE, ICE] });
    sfx(world, 'ice', p.x, { pitch: 0.6, vol: 0.8 }); sfx(world, 'portal', p.x, { pitch: 1.3, vol: 0.4 });
    const cur = reg[key];
    if (cur && !cur.dead && cur.data.left > 0) { const d = cur.data; d.src = p; d.b = b; d.left = b.dur; d.look = look; return cur; }
    reg[key] = spawnEffect(world, { x: p.x, y: p.y, life: 1e9, topLayer: true, data: { src: p, b, look, left: b.dur, tick: 0.5, ticks: 0, hits: 0, frozen: 0, fade: 0, foes: [] }, update(e, w, dt) {
      const d = e.data, B = d.b, src = d.src;
      d.left -= dt; d.tick -= dt;
      const on = d.left > 0;
      d.fade = Math.max(0, Math.min(1, d.fade + (on ? dt / 0.6 : -dt / 1.5)));
      if (!on) { d.foes = []; if (d.fade <= 0) { e.t = e.life; if (reg[key] === e) reg[key] = null; } return; }
      if (d.tick > 0) return;
      d.tick += B.tick; d.ticks++;
      const list = areaFoesOf(w, src); d.foes = list;
      for (const t of list) {
        const dd = dealDamage(w, t, weatherDmg(src), { source: src, kind: 'ice', isUlt: true, crit: false, weather: true, color: ICE, flash: 0.08, slow: { amt: B.slow, dur: B.tick + 0.3 }, aoe: true });
        if (dd > 0) { d.hits++; if (rng.next() < B.chance && freeze(w, t, src, B.freeze)) d.frozen++; }
        w.particles.burst('spark', t.x, hy(t), 4, { colors: ['#ffffff', ICE], speed: 0.8 });
      }
      sfx(w, 'ice', src.x, { vol: 0.35, pitch: 1.1 + Math.random() * 0.3 });
    }, ground(e, ctx, w) { const d = e.data; if (d.fade > 0.01 && WINTER[d.look].ground) WINTER[d.look].ground(ctx, w, d.fade, (w && w.time) || e.t, d.foes); },
    top(e, ctx, w) { const d = e.data; if (d.fade > 0.01 && WINTER[d.look].top) WINTER[d.look].top(ctx, w, d.fade, (w && w.time) || e.t); } });
    return reg[key];
  } },
};
