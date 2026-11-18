// LU SU (C071, class mage, fan; MyTeamWarlords 2026-10-27). Art = c071_lusu #1 (assets/src/c071_lusu/install_lsu_hero.py).
// User kit: "สกิลใยแมงมุมล็อกขาที่พื้น วาดใยขึ้นมา เรืองแสงสวยงาม เดินไม่ได้ 3 วิ / อัลติ ปล่อยระเบิดควันพิษ เมื่อโดนจะติดพิษและใบ้
// ระยะเวลาสกิล 5 วิ ถ้าเดินออกมาก็จะหายใบ้".
//   basic       magefire_basic, his own basic stats
//   lusu_skill  Spider Snare   a glowing spider web spreads on the ground at the aim (<= reach, radius `r`): every foe on it takes
//                              dmg x intBoost and is ROOTED (cannot walk) `root` (3) s (bosses `bossRoot`); web strands rise and wrap
//                              their legs (skills/lusu_web_1..3, cut from codex lsu_fx by assets/src/c071_lusu/cut_fx.py)
//   lusu_ult    Poison Smoke   he throws a smoke bomb (skills/lusu_bomb) at the aim (<= reach): it bursts - every foe within `r` takes
//                              dmg x intBoost and is POISONED (`poison` stacks); a glowing toxic cloud stays `dur` (5) s: every foe inside
//                              is SILENCED (ใบ้, refreshed every `tick` s - walking out of the cloud ends it) and gains +1 poison each s
// Looks (stats.skill.style / stats.ult.style, 3 each): a Moonsilk (cyan silk, green poison)   b Violet (violet silk, purple poison)
//   c Gold (golden silk, yellow-green poison)
import { spawnEffect } from './entity.js';
import { dealDamage, applyStatus, targetsFor, areaFoe } from './combat.js';
import { addEffect } from './effects.js';
import { glow, rgba, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { sfx, floatLabel, impactFx } from './abilities_fx.js';
import { intBoost } from './abilities_guojia.js';
import { silence } from './abilities_zhangliang.js';

const TAU = Math.PI * 2, SQ = 0.5, WHITE = '#ffffff';
const LOOK = {
  a: { c: '#5ae8ff', c2: '#e8fdff', tint: null, p: '#6aff4a', p2: '#c8ff9a', pd: '#1a4a10' },
  b: { c: '#b07aff', c2: '#f0e4ff', tint: '#c8a0ff', p: '#c05aff', p2: '#f0b0ff', pd: '#2a0a4a' },
  c: { c: '#ffd04a', c2: '#fff4c8', tint: '#ffe08a', p: '#c8ff2a', p2: '#f4ffa0', pd: '#3a4a00' },
};
const S = (p) => p.skStats || p.hero.stats;
const live = (e) => e && !e.dead && !e._killed && !(e.kind === 'player' && (e.downed || e.out)) && !e.untargetable;
const liveA = areaFoe(live);   // stealth rule: area hits also land on + reveal vanish-hidden heroes
const hy = (t) => t.y - (t.height || 80) * 0.5;
function shout(p, key, chance, dur = 1.5, important = false) { const v = p.hero.voice; if (v && v[key] && Math.random() < chance && p.say) p.say(v[key], dur, important); }
function aimAt(world, p, aim, reach) {
  let dx = aim && aim.x != null ? aim.x - p.x : (p.facing || 1) * 300, dy = aim && aim.y != null ? aim.y - p.y : 0; const dl = Math.hypot(dx, dy) || 1;
  if (dl > reach) { dx *= reach / dl; dy *= reach / dl; }
  let X = p.x + dx, Y = p.y + dy; if (world.clampPoint) { const c = world.clampPoint(X, Y); if (c) { X = c.x; Y = c.y; } }
  p.facing = dx >= 0 ? 1 : -1; return [X, Y];
}
function sprite(ctx, id, x, y, o, L, k) {
  const img = assets.img(id); if (!img || !img.width) return false;
  drawSprite(ctx, id, x, y, Object.assign({ raw: true, alpha: k }, o, L.tint ? { tint: L.tint, tintAlpha: 0.4 } : {}));
  return true;
}

// ================================================================================================== skill: Spider Snare
function skill(world, p, aim) {
  const b = S(p).skill, L = LOOK[b.style] || LOOK.a, [X, Y] = aimAt(world, p, aim, b.reach);
  p.poseF = 3; p.poseT = 0.45; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'SPIDER SNARE', L.c2); shout(p, 'web', 0.8, 1.4);
  sfx(world, 'curse', X, { pitch: 1.3, vol: 0.5 }); sfx(world, 'whoosh', X, { pitch: 1.4, vol: 0.4 });
  const run = { hits: 0, rooted: [], done: false };
  const life = b.delay + Math.max(b.root, 1) + 0.6;
  spawnEffect(world, { x: X, y: Y, life, update(e, w) {
    for (const R of run.rooted) if (live(R.f) && R.f.status && R.f.status.root > 0) { R.f.x = R.x; R.f.y = R.y; }   // the silk pins them in place
    if (run.done || e.t < b.delay) return;
    run.done = true;
    for (const t of targetsFor(w, p.team || 'player')) {
      if (!liveA(t) || Math.hypot(t.x - X, (t.y - Y) / SQ) > b.r) continue;
      const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'magic', dmgType: 'magic', isSkill: true, color: L.c2, flash: 0.1, knockback: 0, aoe: true });
      if (dd > 0) run.hits++;
      if (!liveA(t)) continue;
      const dur = t.boss ? b.bossRoot : b.root;
      applyStatus(t, { root: dur, source: p }); if (t.status) t.status.root = Math.max(t.status.root || 0, dur);
      run.rooted.push({ f: t, x: t.x, y: t.y, until: w.time + dur, seed: run.rooted.length });
      w.fx.number(t.x, t.y - (t.height || 80) - 10, 0, { text: 'ROOTED', color: L.c2 });
      w.particles.burst('spark', t.x, t.y - 10, 10, { colors: [WHITE, L.c2, L.c], speed: 1.4 });
    }
    w.fx.ring(X, Y, 10, b.r, L.c2, 0.45, 10); sfx(w, 'hit', X, { pitch: 1.6, vol: 0.4 });
  }, ground(e, ctx, w) {   // the web spreading out from the centre, glowing threads, then fading
    const T = (w && w.time) || e.t, grow = Math.min(1, e.t / b.delay), k = Math.min(1, e.t * 6) * Math.max(0, Math.min(1, (life - e.t) / 0.6));
    const R = b.r * (0.2 + 0.8 * grow);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(X, Y, 4, X, Y, R); g.addColorStop(0, rgba(L.c, 0.3 * k)); g.addColorStop(1, rgba(L.c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X, Y, R, R * SQ, 0, 0, TAU); ctx.fill();
    ctx.restore();
    const img = assets.img('skills/lusu_web_1');
    if (img && img.width) { ctx.save(); sprite(ctx, 'skills/lusu_web_1', X, Y, { scale: R * 2.15 / img.width, ax: 0.5, ay: 0.5 }, L, 0.9 * k); ctx.globalCompositeOperation = 'lighter'; sprite(ctx, 'skills/lusu_web_1', X, Y, { scale: R * 2.15 / img.width, ax: 0.5, ay: 0.5 }, L, 0.2 * k); ctx.restore(); }
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = L.c; ctx.shadowBlur = 12;   // drawn threads on top (and the fallback web)
    ctx.strokeStyle = rgba(L.c2, 0.75 * k); ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + 0.1; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke(); }
    for (let j = 1; j <= 4; j++) { const rr = R * j / 4.3; ctx.beginPath(); for (let i = 0; i <= 12; i++) { const a = i * TAU / 12 + 0.1, sag = i % 1 ? 1 : 0.92; const x = Math.cos(a) * rr * sag, y = Math.sin(a) * rr * sag; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    for (let i = 0; i < 10; i++) { const a = i * 2.39 + T * 0.2, rr = R * (0.2 + 0.75 * ((i * 0.37) % 1)); glow(ctx, Math.cos(a) * rr, Math.sin(a) * rr, 5, WHITE, (0.5 + 0.5 * Math.sin(T * 4 + i)) * k); }
    ctx.restore();
  }, top(e, ctx, w) {   // silk strands rise from the web and wrap the legs of every rooted foe (pinned in place)
    const T = (w && w.time) || e.t;
    for (const R of run.rooted) {
      const f = R.f, left = R.until - w.time; if (!live(f) || left <= 0) continue;
      const k = Math.min(1, (e.t - b.delay) * 5) * Math.min(1, left * 2.5), h = (f.height || 80) * 0.5, wv = (f.r || 22) + 16;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, f.x, f.y - h * 0.4, wv * 1.4, L.c, 0.3 * k); ctx.globalCompositeOperation = 'source-over';
      const id = `skills/lusu_web_${R.seed % 2 ? 3 : 2}`, img = assets.img(id);
      if (!(img && img.width && sprite(ctx, id, f.x, f.y + 6, { scale: h * 1.25 / img.height, ax: 0.5, ay: 1 }, L, 0.85 * k))) {
        ctx.strokeStyle = rgba(L.c2, 0.85 * k); ctx.lineWidth = 2; ctx.shadowColor = L.c; ctx.shadowBlur = 10;
        for (let i = 0; i < 9; i++) { const sx = f.x + (i / 8 - 0.5) * wv * 2; ctx.beginPath(); ctx.moveTo(sx, f.y + 4); ctx.quadraticCurveTo(f.x + Math.sin(T * 3 + i) * 6, f.y - h * 0.5, f.x + (4 - i) * 2, f.y - h); ctx.stroke(); }
      }
      ctx.strokeStyle = rgba(WHITE, 0.6 * k); ctx.lineWidth = 1.5;   // wrapping rings round the legs
      for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.ellipse(f.x, f.y - h * (0.15 + j * 0.28), wv * (0.85 - j * 0.15), 6, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
  }, lights(e, Lt) { Lt.add(X, Y - 20, b.r * 1.3, { color: L.c, intensity: 0.5, glow: 0.4 }); } });
  return run;
}

// ================================================================================================== ult: Poison Smoke
function ult(world, p, aim) {
  const b = S(p).ult, L = LOOK[b.style] || LOOK.a, [X, Y] = aimAt(world, p, aim, b.reach);
  const X0 = p.x + (p.facing || 1) * 20, Y0 = p.y - 60;
  p.poseF = 3; p.poseT = 0.5; p.casting = Math.max(p.casting || 0, 0.3);
  floatLabel(world, p, 'POISON SMOKE', L.p2); shout(p, 'smoke', 1, 1.6, true);
  sfx(world, 'whoosh', p.x, { pitch: 0.9, vol: 0.5 });
  const run = { hits: 0, poisoned: 0, silenced: new Set(), done: false };
  const inCloud = (t) => Math.hypot(t.x - X, (t.y - Y) / SQ) <= b.r;
  const puffs = Array.from({ length: 22 }, (_, i) => ({ a: i * 2.39996, q: Math.sqrt((i + 0.5) / 22) * 0.9, s: 0.6 + (i % 4) * 0.15, ph: i * 1.7 }));
  spawnEffect(world, { x: X, y: Y, life: b.fly + b.dur + 0.8, topLayer: true, data: { tick: 0, sec: 0 }, update(e, w, dt) {
    if (e.t < b.fly) return;
    if (!run.done) {   // the bomb bursts
      run.done = true;
      for (const t of targetsFor(w, p.team || 'player')) {
        if (!liveA(t) || !inCloud(t)) continue;
        const dd = dealDamage(w, t, b.dmg * intBoost(p), { source: p, kind: 'poison', dmgType: 'magic', isUlt: true, color: L.p2, flash: 0.12, knockback: 0, aoe: true });
        if (dd > 0) run.hits++;
        if (liveA(t)) { for (let i = 0; i < b.poison; i++) addEffect(t, 'poison', p); run.poisoned++; }
        impactFx(w, t.x, hy(t), L.p, 1.1);
      }
      w.shake && w.shake(8, 0.3); w.fx.ring(X, Y, 10, b.r, L.p2, 0.45, 12);
      w.particles.burst('spark', X, Y - 30, 36, { colors: [L.p2, L.p, WHITE], speed: 3 }); w.particles.burst('dust', X, Y, 30, { r: b.r * 0.5 });
      sfx(w, 'explosion', X, { pitch: 1.2, vol: 0.6 }); sfx(w, 'curse', X, { pitch: 0.8, vol: 0.5 });
    }
    if (e.t >= b.fly + b.dur) return;
    const d = e.data; d.tick -= dt; d.sec -= dt; const perSec = d.sec <= 0; if (perSec) d.sec += 1;
    if (d.tick > 0 && !perSec) return; if (d.tick <= 0) d.tick += b.tick;
    for (const t of targetsFor(w, p.team || 'player')) {   // inside the cloud: SILENCED (short, refreshed - walking out ends it) + poison each second
      if (!live(t) || !inCloud(t)) continue;
      silence(w, t, b.tick + 0.15); run.silenced.add(t);
      if (perSec && e.t > b.fly + 0.5) addEffect(t, 'poison', p);
    }
  }, top(e, ctx, w) {
    const T = (w && w.time) || e.t;
    if (e.t < b.fly) {   // the bomb in flight: an arc, spinning, a sparking fuse
      const u = e.t / b.fly, x = X0 + (X - X0) * u, y = Y0 + (Y - Y0) * u - Math.sin(u * Math.PI) * 140;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 22, L.p, 0.6); glow(ctx, x + 8, y - 14, 7, '#ffd070', 0.9); ctx.restore();
      const img = assets.img('skills/lusu_bomb');
      if (img && img.width) drawSprite(ctx, 'skills/lusu_bomb', x, y, { raw: true, scale: 44 / img.height, ax: 0.5, ay: 0.5, rot: u * 9 });
      else { ctx.fillStyle = '#1a1a22'; ctx.beginPath(); ctx.arc(x, y, 14, 0, TAU); ctx.fill(); }
      return;
    }
    const t2 = e.t - b.fly, k = Math.min(1, t2 * 4) * Math.max(0, Math.min(1, (b.dur + 0.8 - t2) / 0.8));
    if (k <= 0.01) return;
    ctx.save(); if (t2 < 0.3) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, X, Y - 30, b.r, L.p2, 0.7 * (1 - t2 / 0.3)); }
    const img = assets.img('skills/lusu_cloud');
    for (const f of puffs) {   // rolling toxic smoke puffs (the cloud sprite when cut, soft gradients otherwise)
      const a = f.a + T * 0.25 * (f.q > 0.5 ? 1 : -1), rr = b.r * f.q, x = X + Math.cos(a) * rr, y = Y + Math.sin(a) * rr * SQ - 26 - Math.sin(T * 1.2 + f.ph) * 8;
      const s = 54 * f.s * (1 + 0.1 * Math.sin(T * 2 + f.ph)) * Math.min(1, 0.4 + t2 * 3);
      if (img && img.width) { ctx.globalCompositeOperation = 'source-over'; drawSprite(ctx, 'skills/lusu_cloud', x, y, Object.assign({ raw: true, scale: s * 2 / img.width, ax: 0.5, ay: 0.5, alpha: 0.3 * k }, b.style !== 'a' ? { tint: L.p, tintAlpha: 0.45 } : {})); }
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 2, x, y, s); g.addColorStop(0, rgba(L.p, 0.28 * k)); g.addColorStop(0.6, rgba(L.p, 0.1 * k)); g.addColorStop(1, rgba(L.p, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
    }
    for (let i = 0; i < 14; i++) { const q = (T * 0.5 + i / 14) % 1, a = i * 2.1; glow(ctx, X + Math.cos(a) * b.r * 0.8 * ((i * 0.37) % 1), Y + Math.sin(a) * b.r * 0.4 * ((i * 0.37) % 1) - 20 - q * 90, 6, L.p2, 0.7 * k * Math.sin(q * Math.PI)); }
    ctx.restore();
  }, ground(e, ctx, w) {   // a glowing toxic stain + a slow dashed ring marking the cloud's edge
    if (e.t < b.fly) return;
    const T = (w && w.time) || e.t, t2 = e.t - b.fly, k = Math.min(1, t2 * 4) * Math.max(0, Math.min(1, (b.dur + 0.8 - t2) / 0.8));
    ctx.save(); ctx.translate(X, Y); ctx.scale(1, SQ); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, b.r); g.addColorStop(0, rgba(L.p, 0.35 * k)); g.addColorStop(1, rgba(L.p, 0.04 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
    ctx.shadowColor = L.p; ctx.shadowBlur = 14; ctx.strokeStyle = rgba(L.p2, 0.75 * k); ctx.lineWidth = 3; ctx.setLineDash([b.r * 0.12, b.r * 0.06]); ctx.rotate(T * 0.25); ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.stroke();
    ctx.restore();
  }, lights(e, Lt) { if (e.t >= b.fly && e.t < b.fly + b.dur) Lt.add(X, Y - 30, b.r * 1.4, { color: L.p, intensity: 0.6, glow: 0.4 }); } });
  return run;
}

export const ABILITIES_LUSU = {
  lusu_skill: { cast: skill },
  lusu_ult: { cast: ult },
};
