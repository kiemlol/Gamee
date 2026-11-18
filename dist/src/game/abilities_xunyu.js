// XUN YU (C068, class mage, staff; MyTeam Warlords 2026-10-27). Art = c068_xunyu #10 (assets/src/c068_xunyu/install_xy_hero.py).
// User kit: "สกิล ปล่อยคลื่นน้ำพุ่งหน้ากระดานไปข้างหน้า ติดเปียกแล้วกระเด็นถอยหลัง ทำน้ำเรืองแสงสวยๆ / อัลติ ปล่อยน้ำแข็งลงที่พื้น แช่แข็งศัตรู 3 วิ
// น้ำแข็งที่อยู่ที่พื้นใครเดินผ่านจะช้าลง 50% ให้ทำเรืองแสงสวยๆ มีผลึกน้ำแข็ง วาดใหม่".
//   basic        magefire_basic (a small magic bolt from the staff), his own basic stats
//   xunyu_skill  Tidal Wall      a WIDE glowing wall of water (`width` px) rolls `len` px forward: every foe it reaches takes dmg x intBoost,
//                                gets WET and is KNOCKED BACK along the wave (`push` px)
//   xunyu_ult    Frozen Field    ice bursts over the ground at the aim (<= reach): every foe within `r` takes dmg x intBoost and is FROZEN
//                                `freeze` (3) s (bosses `bossFreeze`); glowing ice crystals (skills/xunyu_ice_1..3, cut from codex xy_ice by
//                                assets/src/c068_xunyu/cut_ice.py) stay on a frozen patch for `field` s - any foe walking on it is SLOWED
//                                `slow` (50%)
// Looks (stats.skill.style / stats.ult.style, 3 each): a Azure (aqua + white)   b Moon (silver-blue + violet)   c Jade (teal + white)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor, areaFoe } from './combat.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#3ac8ff', c2: '#e8fbff', d: '#0a2a4a', tint: null },
  b: { c: '#8a9aff', c2: '#e8e0ff', d: '#14143a', tint: '#a8a0ff' },
  c: { c: '#3affd0', c2: '#e8fff8', d: '#003a30', tint: '#7affe0' },
};
const S = (p) => p.skStats || p.hero.stats;
const gone = (p) => !p || p.dead || p.downed || p.out;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }

/** One ice sprite (foot at (x, y), height h, alpha k) + glow; a drawn crystal when the sprite is missing. */
function crystal(ctx, n, x, y, h, k, L, flip) {
  if (k <= 0.01 || h <= 1) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - h * 0.45, h * 0.5, L.c, 0.3 * k); ctx.restore();
  const id = `skills/xunyu_ice_${n}`, img = assets.img(id);
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  if (img && img.width) {
    const o = { raw: true, scale: h / img.height, ax: 0.5, ay: 1 };
    drawSprite(ctx, id, 0, 0, Object.assign({ alpha: 0.9 * k }, o, L.tint ? { tint: L.tint, tintAlpha: 0.35 } : {}));
    ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, id, 0, 0, Object.assign({ alpha: 0.12 * k, tint: L.c2, tintAlpha: 0.5 }, o));
  } else {
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rgba(L.c, 0.75 * k);
    ctx.beginPath(); ctx.moveTo(-h * 0.14, 0); ctx.lineTo(0, -h); ctx.lineTo(h * 0.14, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ================================================================================================== skill: Tidal Wall
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a;
  const ang = aim && Number.isFinite(aim.angle) ? aim.angle : aim && aim.x != null ? Math.atan2(aim.y - p.y, aim.x - p.x) : (p.facing || 1) > 0 ? 0 : Math.PI;
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, X0 = p.x, Y0 = p.y;
  p.facing = ux >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'TIDAL WALL', L.c2); shout(p, 'tide', 0.8, 1.4);
  sfx(world, 'water', X0, { pitch: 0.8, vol: 0.7 }); sfx(world, 'whoosh', X0, { pitch: 0.7, vol: 0.5 });
  const run = { hits: 0, wet: 0, pushed: [], hit: new Set() };
  const spd = b.len / b.travel;
  spawnEffect(world, { x: X0, y: Y0, life: b.travel + 0.6, topLayer: true, update(e, w) {
    for (const P2 of run.pushed) {   // knocked-back foes ride the wave for a moment
      const u = (w.time - P2.t0) / b.pushT; if (u > 1 || !live(P2.f)) continue;
      const q = 1 - (1 - u) * (1 - u); let x = P2.x + ux * b.push * q, y = P2.y + uy * b.push * q * SQ;
      if (w.clampPoint) { const c = w.clampPoint(x, y); if (c) { x = c.x; y = c.y; } } P2.f.x = x; P2.f.y = y;
    }
    if (e.t > b.travel) return;
    const d = e.t * spd;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || run.hit.has(t)) continue;
      const rx = t.x - X0, ry = (t.y - Y0) / SQ, along = rx * ux + ry * uy, side = Math.abs(rx * nx + ry * ny);
      if (along < -20 || along > d || side > b.width / 2) continue;
      run.hit.add(t);
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'water', dmgType: 'magic', isSkill: true, aoe: true, color: L.c2, flash: 0.12, knockback: 0, wet: true });
      if (dd > 0) run.hits++;
      if (live(t)) { applyStatus(t, { wet: true, source: p }); run.wet++; if (!t.boss) run.pushed.push({ f: t, x: t.x, y: t.y, t0: w.time }); }
      impactFx(w, t.x, hy(t), L.c, 1); w.particles.burst('spark', t.x, hy(t), 10, { colors: [WHITE, L.c2, L.c], speed: 2 });
    }
  }, ground(e, ctx, w) {   // the wet glowing track behind the wave
    const d = Math.min(b.len, e.t * spd), k = e.t <= b.travel ? 1 : Math.max(0, 1 - (e.t - b.travel) / 0.6);
    ctx.save(); ctx.translate(X0, Y0); ctx.scale(1, SQ); ctx.rotate(Math.atan2(uy, ux)); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, d, 0); g.addColorStop(0, rgba(L.c, 0)); g.addColorStop(0.8, rgba(L.c, 0.32 * k)); g.addColorStop(1, rgba(L.c2, 0.5 * k));
    ctx.fillStyle = g; ctx.fillRect(0, -b.width / 2, d, b.width);
    ctx.restore();
  }, top(e, ctx, w) {   // the wall of water: a tall glowing curling crest across the whole width, foam and droplets on top
    if (e.t > b.travel + 0.3) return;
    const T = (w && w.time) || e.t, d = Math.min(b.len, e.t * spd), k = Math.min(1, e.t * 8) * (e.t > b.travel ? 1 - (e.t - b.travel) / 0.3 : 1);
    const N = 16, D = b.depth || 120, pt = (s, a, up) => [X0 + ux * (d + a) + nx * s, Y0 + (uy * (d + a) + ny * s) * SQ - up];
    const crest = [], back = [];
    for (let i = 0; i <= N; i++) {
      const s = (i / N - 0.5) * b.width, edge = Math.sin(Math.PI * i / N), h = b.height * (0.45 + 0.55 * edge) * (0.85 + 0.15 * Math.sin(i * 1.3 + T * 9));
      crest.push({ p: pt(s, 6, h), q: pt(s, -10, h * 0.82), h }); back.push(pt(s, -D, 0));
    }
    ctx.save();
    // the body: a slope of deep glowing water from the back (ground) up to the curling crest
    const fy = Y0 + uy * d * SQ, g = ctx.createLinearGradient(0, fy, 0, fy - b.height);
    g.addColorStop(0, rgba(L.d, 0.55 * k)); g.addColorStop(0.45, rgba(L.c, 0.6 * k)); g.addColorStop(1, rgba(L.c2, 0.85 * k));
    ctx.fillStyle = g; ctx.beginPath(); back.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = N; i >= 0; i--) ctx.lineTo(crest[i].q[0], crest[i].q[1]);
    ctx.closePath(); ctx.fill();
    // the front face: the curl falling forward from the crest to the ground, brighter
    ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 20;
    const g2 = ctx.createLinearGradient(0, fy, 0, fy - b.height); g2.addColorStop(0, rgba(L.c, 0.1 * k)); g2.addColorStop(1, rgba(L.c2, 0.6 * k));
    ctx.fillStyle = g2; ctx.beginPath(); crest.forEach((c, i) => (i ? ctx.lineTo(c.p[0], c.p[1]) : ctx.moveTo(c.p[0], c.p[1])));
    for (let i = N; i >= 0; i--) { const [x, y] = pt((i / N - 0.5) * b.width, 24, 0); ctx.lineTo(x, y); }
    ctx.closePath(); ctx.fill();
    // the white foam line along the crest + inner light streaks
    ctx.strokeStyle = rgba(WHITE, 0.9 * k); ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); crest.forEach((c, i) => (i ? ctx.lineTo(c.p[0], c.p[1]) : ctx.moveTo(c.p[0], c.p[1]))); ctx.stroke();
    ctx.strokeStyle = rgba(L.c2, 0.5 * k); ctx.lineWidth = 2;
    for (let j = 1; j <= 3; j++) { ctx.beginPath(); crest.forEach((c, i) => { const [x, y] = pt((i / N - 0.5) * b.width, -D * j / 4 + 6 * Math.sin(T * 6 + i + j), c.h * (1 - j / 4) * 0.8); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }
    for (let i = 0; i <= N; i += 2) glow(ctx, crest[i].p[0], crest[i].p[1], 14, WHITE, 0.55 * k);
    for (let i = 0; i < 18; i++) { const s = ((i * 0.618) % 1 - 0.5) * b.width, q = (T * 3 + i * 0.13) % 1; glow(ctx, X0 + ux * (d - q * 40) + nx * s, Y0 + uy * d * SQ + ny * s * SQ - b.height * (1 + q * 0.3), 5, L.c2, (1 - q) * k); }
    ctx.restore();
  }, lights(e, Lt) { const d = Math.min(b.len, e.t * spd); Lt.add(X0 + ux * d, Y0 + uy * d * SQ - 40, b.width, { color: L.c, intensity: 0.7, glow: 0.5 }); } });
  return run;
}

// ================================================================================================== ult: Frozen Field
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a;
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 300, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  if (dl > b.reach) { dx *= b.reach / dl; dy *= b.reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  p.facing = dx >= 0 ? 1 : -1; p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'FROZEN FIELD', L.c2); shout(p, 'freeze', 1, 1.6, true);
  sfx(world, 'ice', X, { pitch: 0.6, vol: 0.7 });
  const run = { hits: 0, frozen: 0, slowed: new Set(), done: false };
  const ice = Array.from({ length: 9 }, (_, i) => { const a = i * TAU / 9 + 0.2, q = i === 0 ? 0 : 0.55 + 0.4 * ((i * 0.618) % 1); return { x: X + Math.cos(a) * b.r * q, y: Y + Math.sin(a) * b.r * q * SQ, n: 1 + (i % 3), h: i === 0 ? 120 : 50 + (i % 4) * 16, d: (i % 4) * 0.04, fl: Math.cos(a) < 0 }; });
  const inField = (t) => Math.hypot(t.x - X, (t.y - Y) / SQ) <= b.r;
  spawnEffect(world, { x: X, y: Y, life: b.delay + b.field, topLayer: true, data: { tick: 0 }, update(e, w, dt) {
    if (e.t < b.delay) return;
    if (!run.done) {
      run.done = true;
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || !inField(t)) continue;
        const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'ice', dmgType: 'magic', isUlt: true, aoe: true, color: L.c2, flash: 0.15, knockback: 0 });
        if (dd > 0) run.hits++;
        if (live(t)) { applyStatus(t, { freeze: t.boss ? b.bossFreeze : b.freeze, source: p }); if (t.status) t.status.freeze = Math.max(t.status.freeze || 0, t.boss ? b.bossFreeze : b.freeze); run.frozen++; }
        impactFx(w, t.x, hy(t), L.c, 1.2);
      }
      w.shake && w.shake(10, 0.35); w.fx.flashScreen && w.fx.flashScreen(L.c2, 0.15, 0.2); w.fx.ring(X, Y, 10, b.r, L.c2, 0.5, 12);
      w.particles.burst('ice', X, Y - 20, 30, { r: b.r * 0.5 }); w.particles.burst('spark', X, Y - 30, 36, { colors: [WHITE, L.c2, L.c], speed: 3 });
      sfx(w, 'ice', X, { pitch: 0.4, vol: 0.8 }); sfx(w, 'explosion', X, { pitch: 1.4, vol: 0.4 });
    }
    const d = e.data; d.tick -= dt; if (d.tick > 0) return; d.tick = 0.2;   // the frozen ground: anyone walking on it is slowed
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!live(t) || !inField(t)) continue;
      applyStatus(t, { slow: { amt: b.slow, dur: 0.35 }, source: p }); run.slowed.add(t);
    }
  }, ground(e, ctx, w) {   // a glowing frozen patch with frost cracks + a slow-turning snowflake rune
    const T = (w && w.time) || e.t, pre = e.t < b.delay, k = pre ? Math.min(1, e.t / b.delay) * 0.6 : Math.max(0, Math.min(1, (e.life - e.t) / 0.8));
    const sheet = assets.img('skills/xunyu_ice_4');   // the cracked ice sheet (cut_ice.py), already drawn at the ground angle
    if (sheet && sheet.width && !pre) drawSprite(ctx, 'skills/xunyu_ice_4', X, Y, Object.assign({ raw: true, scale: b.r * 2.1 / sheet.width, ax: 0.5, ay: 0.5, alpha: 0.85 * k }, L.tint ? { tint: L.tint, tintAlpha: 0.35 } : {}));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 16;
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.c2, 0.38 * k)); g.addColorStop(0.7, rgba(L.c, 0.26 * k)); g.addColorStop(1, rgba(L.c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, b.r * (pre ? 0.5 + 0.5 * e.t / b.delay : 1), 0, TAU); ctx.stroke();
    ctx.rotate(T * 0.3); ctx.strokeStyle = rgba(L.c, 0.8 * k); ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6, R = b.r * 0.82; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      for (const q of [0.45, 0.7]) { const px = Math.cos(a) * R * q, py = Math.sin(a) * R * q, l = R * 0.16; ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a + 0.7) * l, py + Math.sin(a + 0.7) * l); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a - 0.7) * l, py + Math.sin(a - 0.7) * l); } }
    ctx.stroke();
    ctx.restore();
  }, top(e, ctx) {   // glowing ice crystals burst up and stay on the field, then melt away
    const t2 = e.t - b.delay; if (t2 < 0) return;
    ctx.save(); if (t2 < 0.25) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 40, b.r * 0.8, L.c2, 0.45 * (1 - t2 / 0.25)); } ctx.restore();
    const fade = Math.max(0, Math.min(1, (e.life - e.t) / 0.8));
    for (const s of ice.slice().sort((a, c) => a.y - c.y)) {
      const q = t2 - s.d; if (q < 0) continue;
      const rise = Math.min(1, q / 0.15); crystal(ctx, s.n, s.x, s.y + 4, s.h * rise * (0.6 + 0.4 * fade), fade, L, s.fl);
    }
  }, lights(e, Lt) { Lt.add(X, Y - 40, b.r * 1.5, { color: L.c, intensity: e.t >= b.delay ? 0.8 : 0.3, glow: 0.5 }); } });
  return run;
}

export const ABILITIES_XUNYU = {
  xunyu_skill: { cast: skill },
  xunyu_ult: { cast: ult },
};
