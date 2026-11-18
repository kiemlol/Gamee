// V5.1 hero abilities: Liu Bei (Swordman, Battle Pass hero). Same contract as abilities.js (merged into ABILITIES
// there): { cast(world, player, aim) } called on the strike frame. Numbers live in HEROES.liubei.stats (data/heroes.js);
// damage goes through combat.js, so ATK / level / gear scale everything; heals are % of the ally's max HP.
//   liubei_basic  Twin Swords          fast single slashes that alternate red sword / blue sword (p._lbSide).
//   liubei_skill  Twin Dragon Slash    two slashes `gap` s apart (red, then blue); each launches a glowing crescent
//                                      wave (speed, range, width) that pierces every monster once (hitLine + exclude
//                                      set per wave), with a dragon-ribbon trail, ghost crescents and sparkles.
//   liubei_ult    Oath of Benevolence  a glowing painted banner (skills/liubei_banner_<style>, assets/src/liubei_banner) rises where
//                                      Liu Bei stands: aura r for `dur` s (counts as light via world.addLightSource). Every ally that
//                                      steps inside (party + CPU + summons + spirits) once: heal healNow (3%) x max HP at once, then
//                                      regen (1%) x max HP every `every` (2) s for regenDur (10) s wherever they go, +aspd (35%) for
//                                      buffDur (10) s and a red-blue shimmer (user 2026-10-25).
//   Trait Benevolent Lord: updateHeroAuras(world, dt) (called once per frame from world.update) - allies within
//   trait.r (Liu Bei included) attack trait.aspd (15%) faster (a._lbAspd / _lbAspdUntil, player.js basic-attack cooldown).
//   (Was a quiet 1% max HP/s regen until 2026-10-30.)
import { spawnEffect } from './entity.js';
import { hitArc, hitLine, heal } from './combat.js';
import { easeOutBack } from '../core/math.js';
import { glow, rgba, starPath, drawSprite } from '../core/render.js';
import { assets } from '../core/assets.js';
import { slashFx, impactFx, zoneDisc, sfx, floatLabel } from './abilities_fx.js';
import { TN } from './kit_tune.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, SQ = 0.78;
const S = (p) => p.skStats || p.hero.stats;   // skStats: skill-upgraded numbers (data/skills.js), null = base
const chestY = (p) => p.y - p.height * 0.42;
const gone = (a) => !a || a.dead || a.downed || a.out;

/** Every friendly hero body in the room: party (humans + CPU allies) and spirits / summons. */
export function alliesOf(world) {
  const out = [];
  for (const a of world.players) if (!gone(a)) out.push(a);
  for (const a of world.allies || []) if (!gone(a)) out.push(a);
  return out;
}
function buff(world, a, key, v, t, label, color) {
  const b = a.buffs && a.buffs[key];
  if (!b) return false;
  const fresh = !(b.t > 0 && b.v >= v);
  b.v = Math.max(b.t > 0 ? b.v : 0, v); b.t = Math.max(b.t, t);
  if (label && fresh) floatLabel(world, a, label, color);
  return true;
}
/** 5-petal peach blossom (the Peach Garden Oath) centred at (x, y). */
function blossom(ctx, x, y, r, rot, petal, core) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5;
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.5, r * 0.34, a, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, 0, r * 0.26, 0, TAU); ctx.fill();
  ctx.restore();
}

// ================================================================== slashes
/** One sword slash: coloured crescent + white core + sparkles. j = 0 red sword, 1 blue sword. */
function swordSlash(world, p, a, range, arc, F, j, big) {
  const col = j ? F.alt : F.main, flip = j === 1;
  const ca = Math.cos(a), sa = Math.sin(a);
  slashFx(world, p.x + ca * 8, chestY(p) + sa * 8, a + (flip ? -0.2 : 0.2), range * (big ? 1.12 : 1.02), arc, col, F.core,
    { flip, dur: big ? 0.26 : 0.17, width: big ? 0.42 : 0.3, edge: big ? F.gold : col, solid: big ? (j ? 'rgba(6,20,60,0.4)' : 'rgba(60,6,14,0.4)') : null });
  const ex = p.x + ca * range * 0.8, ey = chestY(p) + sa * range * 0.5;
  world.particles.burst('spark', ex, ey, big ? 7 : 3, { colors: [col, '#ffffff', F.gold], speed: big ? 1.1 : 0.7 });
}

// ================================================================== Twin Dragon Slash wave
function dragonWave(world, p, a, j, b, F) {
  const col = j ? F.alt : F.main, deep = j ? '#1446c8' : '#b0102a';
  const ca = Math.cos(a), sa = Math.sin(a);
  const x0 = p.x + ca * TN('liubei', 'skill', 'waveOffX'), y0 = p.y + sa * TN('liubei', 'skill', 'waveOffY');
  const life = b.range / b.speed, Z = 46, half = b.width / 2;
  const hits = new Set();
  const trail = [];
  world.fx.light(x0, y0 - Z, 220, col, 0.25, 0.9);
  return spawnEffect(world, { x: x0, y: y0, life, topLayer: true, data: { px: x0, py: y0, sp: 0 }, update(e, w, dt) {
    const d = e.data;
    const k = Math.min(1, e.t / life), nx = x0 + ca * b.range * k, ny = y0 + sa * b.range * k * 0.92;
    const hs = hitLine(w, p, d.px, d.py, nx, ny, b.width, b.dmg, { exclude: hits, kind: 'phys', knockback: b.knockback, isSkill: true, color: col });
    for (const t of hs) {
      impactFx(w, t.x, t.y - (t.height || 80) * 0.5, col, 1.1);
      w.particles.burst('hit', t.x, t.y - (t.height || 80) * 0.5, 6, { colors: [col, '#ffffff', F.gold], speed: 1.1 });
    }
    if (hs.length) { w.hitstop(0.02); w.camera.kick(ca, sa, 3); }
    d.px = nx; d.py = ny; e.x = nx; e.y = ny;
    trail.push({ x: nx, y: ny, t: e.t });
    while (trail.length && e.t - trail[0].t > 0.16) trail.shift();
    d.sp -= dt;
    if (d.sp <= 0) {
      d.sp = 0.02;
      const off = (Math.random() - 0.5) * b.width;
      w.particles.emit(Math.random() < 0.5 ? 'holy' : 'magic', nx - sa * off * 0.8, ny - Z + ca * off * 0.5, { n: 1, colors: [col, '#ffffff', F.gold], size: 0.8 });
    }
  }, render(e, ctx) {
    const k = e.t / life, fade = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
    const x = e.data.px, y = e.data.py;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // ground glow under the wave
    ctx.fillStyle = rgba(col, 0.18 * fade);
    ctx.beginPath(); ctx.ellipse(x, y, half * 0.9, half * 0.32, 0, 0, TAU); ctx.fill();
    // dragon ribbon: a wavy tail from the crescent back toward the caster
    const tl = Math.min(b.range * k, 260);
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = rgba(pass ? '#ffffff' : col, (pass ? 0.55 : 0.5) * fade);
      ctx.lineWidth = pass ? 3 : 12;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const u = i / 16, dd = u * tl, wv = Math.sin(e.t * 26 - u * 9 + j * 2) * 18 * (1 - u * 0.6);
        const px = x - ca * dd - sa * wv, py = y - Z - sa * dd * 0.92 + ca * wv * 0.6;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    // ghost crescents along the recent path
    for (let i = 0; i < trail.length; i += 2) {
      const q = trail[i], a2 = (1 - (e.t - q.t) / 0.16) * 0.35 * fade;
      if (a2 > 0) crescentWave(ctx, q.x, q.y - Z, a, half * 0.95, col, deep, a2, false);
    }
    glow(ctx, x, y - Z, half * 1.25, col, 0.75 * fade);
    crescentWave(ctx, x, y - Z, a, half, col, deep, fade, true);
    ctx.restore();
  }, lights(e, L) {
    L.add(e.data.px, e.data.py - 30, 260, { color: col, intensity: 0.75, glow: 0.35 });
  }, end(e, w) {
    w.particles.burst('spark', e.data.px, e.data.py - Z, 8, { colors: [col, '#ffffff'], speed: 0.9 });
    w.fx.ring(e.data.px, e.data.py, 10, 70, col, 0.22, 4);
  } });
}
/** A glowing crescent facing ground angle a (3/4 view), its belly toward the front. */
function crescentWave(ctx, x, y, a, R, col, deep, alpha, full) {
  const pa = Math.atan2(Math.sin(a) * SQ, Math.cos(a));
  ctx.save(); ctx.translate(x, y); ctx.rotate(pa);
  const arc = 1.15, back = R * 0.55;
  const path = (r, th) => {
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) { const u = -arc + (2 * arc * i) / 18; ctx.lineTo(Math.cos(u) * r - back, Math.sin(u) * r); }
    for (let i = 18; i >= 0; i--) {
      const u = -arc + (2 * arc * i) / 18, taper = Math.cos((u / arc) * Math.PI * 0.5);
      ctx.lineTo(Math.cos(u) * (r - th * taper) - back, Math.sin(u) * (r - th * taper));
    }
    ctx.closePath();
  };
  // solid colour body (source-over, so the red / blue stays saturated on bright ground), additive white core
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = rgba(deep, 0.55 * alpha); path(R * 1.1, R * 0.52); ctx.fill();
  ctx.fillStyle = rgba(col, 0.9 * alpha); path(R, R * 0.38); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(col, 0.35 * alpha); path(R * 1.04, R * 0.3); ctx.fill();
  if (full) { ctx.fillStyle = rgba('#ffffff', 0.85 * alpha); path(R * 0.97, R * 0.09); ctx.fill(); }
  ctx.restore();
}

// ================================================================== Oath of Benevolence
/** Red-blue shimmer on an ally: two little sword-spirits orbit them while the attack-speed buff lasts. */
function shimmer(world, a, dur, F) {
  const cur = a._lbShimmer;
  if (cur && !cur.dead) { cur.life = Math.max(cur.life, cur.t + dur); return cur; }
  const fx = spawnEffect(world, { x: a.x, y: a.y, life: dur, topLayer: true, update(e) {
    if (gone(a)) { e.t = e.life; return; }
    e.x = a.x; e.y = a.y;
  }, render(e, ctx) {
    if (gone(a)) return;
    const k = Math.min(1, e.t * 4) * Math.min(1, (e.life - e.t) * 2), h = a.height || 100, cy = a.y - h * 0.5;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) {
      const col = i ? F.alt : F.main, ph = e.t * 3.2 + i * Math.PI;
      for (let s = 0; s < 5; s++) {
        const q = ph - s * 0.14, ox = a.x + Math.cos(q) * 40, oy = cy + Math.sin(q) * 14 + Math.sin(q * 2) * 10;
        ctx.fillStyle = rgba(s ? col : '#ffffff', (s ? 0.45 - s * 0.08 : 0.95) * k);
        ctx.beginPath(); ctx.arc(ox, oy, s ? 6 - s : 4.5, 0, TAU); ctx.fill();
      }
      glow(ctx, a.x + Math.cos(ph) * 40, cy + Math.sin(ph) * 14 + Math.sin(ph * 2) * 10, 22, col, 0.6 * k);
    }
    // soft two-tone outline pulse
    const pu = 0.5 + 0.5 * Math.sin(e.t * 5);
    ctx.strokeStyle = rgba(pu > 0.5 ? F.main : F.alt, 0.16 * k); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(a.x, cy, 34, h * 0.56, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  } });
  a._lbShimmer = fx;
  return fx;
}
/** Banner cloth (left half red, right half blue, gold trim + peach blossom), waving. */
function drawBanner(ctx, x, y, H, t, F, alpha) {
  if (H < 4) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  // pole
  ctx.fillStyle = '#4a2a14'; ctx.fillRect(x - 4, y - H, 8, H);
  ctx.fillStyle = '#7a4a24'; ctx.fillRect(x - 1.5, y - H, 3, H);
  // spearhead finial + tassel
  ctx.fillStyle = F.gold; ctx.strokeStyle = '#6a4a08'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - H - 34); ctx.lineTo(x + 8, y - H - 6); ctx.lineTo(x, y - H); ctx.lineTo(x - 8, y - H - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = F.main; ctx.beginPath(); ctx.ellipse(x - 9, y - H + 8 + Math.sin(t * 5) * 2, 4, 9, 0.2, 0, TAU); ctx.fill();
  // crossbar
  const top = y - H + 10, cw = 120, ch = Math.min(H * 0.55, 150);
  ctx.fillStyle = '#5a3418'; ctx.fillRect(x - 6, top - 3, cw + 12, 6);
  // cloth as a waving grid: columns u 0..1 from the pole
  const N = 12, pts = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, wv = Math.sin(t * 4.2 - u * 4) * 7 * u;
    pts.push({ x: x + u * cw, y0: top + wv * 0.4, y1: top + ch + wv - u * 6 + Math.sin(t * 3 + u * 6) * 3 * u });
  }
  const half = (from, to, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = from; i <= to; i++) ctx.lineTo(pts[i].x, pts[i].y0);
    for (let i = to; i >= from; i--) ctx.lineTo(pts[i].x, pts[i].y1);
    ctx.closePath(); ctx.fill();
  };
  half(0, N / 2, '#c81f32'); half(N / 2, N, '#1f62d0');
  // lighter inner panels
  ctx.globalAlpha *= 0.35; half(1, N / 2 - 1, F.main); half(N / 2 + 1, N - 1, F.alt); ctx.globalAlpha /= 0.35;
  // gold trim + swallowtail notches at the bottom edge
  ctx.strokeStyle = F.gold; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) ctx.lineTo(pts[i].x, pts[i].y0);
  for (let i = N; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y1 - (i % 4 === 2 ? 14 : 0));
  ctx.closePath(); ctx.stroke();
  // emblem: gold ring + peach blossom
  const m = pts[N / 2], ex = m.x, ey = (m.y0 + m.y1) / 2;
  ctx.fillStyle = '#fff4d0'; ctx.beginPath(); ctx.arc(ex, ey, 27, 0, TAU); ctx.fill();
  ctx.strokeStyle = F.gold; ctx.lineWidth = 4; ctx.stroke();
  blossom(ctx, ex, ey, 21, t * 0.6, F.peach, F.gold);
  ctx.restore();
  return { ex, ey };
}
/** Oath regen: regen x max HP every `every` s for regenDur s, following the ally after it leaves the banner (a re-bless refreshes it). */
function oathRegen(world, a, p, b) {
  const st = a._lbRegen;
  if (st && st.until > world.time) { st.until = world.time + b.regenDur; return; }   // refresh, never stack
  const R = a._lbRegen = { until: world.time + b.regenDur, next: world.time + b.every };
  spawnEffect(world, { x: a.x, y: a.y, life: 999, update(e, w) {
    if (gone(a) || a._lbRegen !== R || w.time > R.until + 1e-6) { e.t = e.life; return; }
    e.x = a.x; e.y = a.y;
    if (w.time < R.next) return;
    R.next += b.every;
    heal(w, a, a.maxHp * b.regen, p);
    w.particles.emit('heal', a.x + (Math.random() - 0.5) * 30, a.y - (a.height || 100) * 0.5, { n: 2 });
  } });
}
function oathBanner(world, p, b, F) {
  const x = p.x - (p.facing || 1) * TN('liubei', 'ult', 'bannerOff'), y = p.y - 4, R = b.r, life = b.dur + 0.5;
  const src = world.addLightSource ? world.addLightSource({ x, y, r: R, life: b.dur, visual: false, color: F.gold }) : null;
  const ticks = Math.max(1, Math.round(b.dur / b.tick));
  const touched = new Set();
  const petals = [];
  for (let i = 0; i < 26; i++) petals.push({ a: Math.random() * TAU, d: Math.sqrt(Math.random()) * R * 0.95, h: Math.random() * 220, sp: 30 + Math.random() * 50, rot: Math.random() * TAU, s: 0.6 + Math.random() * 0.6 });
  const bless = (w, a, first) => {
    if (first) {
      heal(w, a, a.maxHp * b.healNow, p);
      buff(w, a, 'aspd', b.aspd, b.buffDur, 'ASPD', F.gold);
      shimmer(w, a, b.buffDur, F);
      oathRegen(w, a, p, b);
      w.particles.burst('heal', a.x, a.y - (a.height || 100) * 0.6, 8, { r: 24 });
      w.particles.burst('holy', a.x, a.y - (a.height || 100) * 0.6, 6, { colors: [F.main, F.alt, F.gold], r: 20 });
    }
  };
  // instant blessing for everyone already inside
  for (const a of alliesOf(world)) if (Math.hypot(a.x - x, a.y - y) <= R) { touched.add(a); bless(world, a, true); }
  world.fx.flashScreen('#fff0d0', 0.22, 0.22);
  world.fx.ring(x, y, 20, R, F.main, 0.5, 12);
  world.fx.ring(x, y, 10, R * 0.8, F.alt, 0.6, 8);
  world.fx.light(x, y - 60, R * 2.2, F.gold, 0.6, 1);
  world.particles.burst('holy', x, y - 120, 22, { colors: [F.gold, '#ffffff', F.peach], r: 60 });
  world.particles.burst('confetti', x, y - 140, 14, { colors: [F.main, F.alt, F.gold, F.peach], r: 50 });
  sfx(world, 'blessing', x, { pitch: 1.05, vol: 0.8 }); sfx(world, 'holy', x, { pitch: 0.85, vol: 0.6 }); sfx(world, 'heal', x, { vol: 0.6 });
  return spawnEffect(world, { x, y, life, sortBias: -2, data: { tick: b.tick, n: 0, pulse: 0 }, update(e, w, dt) {
    const d = e.data;
    if (e.t > b.dur) return;
    d.tick -= dt;
    if (d.tick <= 0 && d.n < ticks) {
      d.tick += b.tick; d.n++;
      for (const a of alliesOf(w)) {
        if (Math.hypot(a.x - x, a.y - y) > R) continue;
        const first = !touched.has(a);
        if (first) { touched.add(a); bless(w, a, true); }
      }
    }
    d.pulse -= dt;
    if (d.pulse <= 0) { d.pulse = 0.8; w.fx.ring(x, y, 30, R, (e.t * 1.25 | 0) % 2 ? F.alt : F.main, 0.7, 6); }
    if (Math.random() < dt * 16) { const a = Math.random() * TAU, dd = Math.sqrt(Math.random()) * R; w.particles.emit('mote', x + Math.cos(a) * dd, y + Math.sin(a) * dd * 0.9 - 10, { n: 1, colors: [F.gold, F.peach, '#ffffff'] }); }
  }, ground(e, ctx) {
    const k = Math.min(1, e.t * 4) * Math.min(1, (life - e.t) * 2.2);
    if (k <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 10, x, y, R);
    g.addColorStop(0, rgba(F.gold, 0.32 * k)); g.addColorStop(0.55, rgba(F.peach, 0.12 * k)); g.addColorStop(1, rgba(F.gold, 0.05 * k));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, R, R * 0.9, 0, 0, TAU); ctx.fill();
    // twin rotating rings: red arcs one way, blue arcs the other
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const col = i ? F.alt : F.main, rr = R * (i ? 0.86 : 0.97), rot = e.t * (i ? -0.9 : 0.7);
      ctx.strokeStyle = rgba(col, 0.7 * k); ctx.lineWidth = i ? 5 : 7;
      for (let s = 0; s < 6; s++) { const a0 = rot + (s * TAU) / 6; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.9, 0, a0, a0 + 0.62); ctx.stroke(); }
    }
    // gold blossoms on the rim
    for (let s = 0; s < 8; s++) {
      const a = e.t * 0.4 + (s * TAU) / 8;
      blossom(ctx, x + Math.cos(a) * R * 0.915, y + Math.sin(a) * R * 0.915 * 0.9, 11, e.t + s, rgba(F.peach, 0.8 * k), rgba(F.gold, 0.9 * k));
    }
    ctx.restore();
    zoneDisc(ctx, x, y, R, F.gold, 0.6 * k, 4);
  }, render(e, ctx) {
    const rise = easeOutBack(Math.min(1, e.t / b.rise));
    const k = Math.min(1, (life - e.t) * 2.2);
    const img = `skills/liubei_banner_${b.style || 1}`;
    if (assets.img(img)) {   // the painted glowing banner (user 2026-10-25: "ขอเป็นธงใหม่เรืองแสงสวยๆ")
      const H = 290 * rise, sc = H / Math.max(1, assets.img(img).height), sway = Math.sin(e.t * 2.2) * 0.03;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - H * 0.6, H * 0.55, F.gold, 0.45 * k * (0.8 + 0.2 * Math.sin(e.t * 5))); ctx.restore();
      drawSprite(ctx, img, x, y, { raw: true, scale: sc, ax: 0.5, ay: 1, rot: sway, alpha: k });
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; drawSprite(ctx, img, x, y, { raw: true, scale: sc, ax: 0.5, ay: 1, rot: sway, alpha: 0.28 * k * (0.6 + 0.4 * Math.sin(e.t * 4)) }); ctx.restore();
    } else drawBanner(ctx, x, y, 250 * rise, e.t, F, k);
  }, top(e, ctx) {
    const k = Math.min(1, e.t * 3) * Math.min(1, (life - e.t) * 2.2);
    if (k <= 0) return;
    const rise = easeOutBack(Math.min(1, e.t / b.rise)), H = 250 * rise;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // light pillar from the banner
    // soft light column (an elliptical radial gradient, no hard edges)
    const cx = x + 60, top = y - H - 240, ch = (y - top) / 2;
    ctx.save(); ctx.translate(cx, top + ch); ctx.scale(0.22, 1);
    const pg = ctx.createRadialGradient(0, 0, 0, 0, 0, ch);
    pg.addColorStop(0, rgba('#fff6d8', 0.3 * k)); pg.addColorStop(0.45, rgba(F.gold, 0.16 * k)); pg.addColorStop(1, rgba(F.gold, 0));
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(0, 0, ch, 0, TAU); ctx.fill();
    ctx.restore();
    glow(ctx, x, y - H - 22, 40, '#ffffff', 0.6 * k);
    // drifting peach petals
    for (const q of petals) {
      const hh = (q.h + e.t * q.sp) % 240, px = x + Math.cos(q.a + e.t * 0.3) * q.d, py = y + Math.sin(q.a + e.t * 0.3) * q.d * 0.9 - hh;
      const fa = Math.sin((hh / 240) * Math.PI) * k;
      ctx.fillStyle = rgba(F.peach, 0.75 * fa);
      ctx.beginPath(); ctx.ellipse(px, py, 6 * q.s, 3.5 * q.s, q.rot + e.t * 2, 0, TAU); ctx.fill();
    }
    for (let i = 0; i < 6; i++) {
      const ph = e.t * 1.6 + i * 1.05, px = x + 60 + Math.cos(ph) * 90, py = y - H * 0.6 + Math.sin(ph * 1.3) * 60;
      ctx.fillStyle = rgba(i % 2 ? F.alt : F.main, 0.6 * k);
      starPath(ctx, px, py, 6, 0.35, 4, ph); ctx.fill();
    }
    ctx.restore();
  }, lights(e, L) {
    const k = Math.min(1, (life - e.t) * 2.2);
    L.add(x, y - 80, R * 1.35, { color: F.gold, intensity: 0.85 * k, glow: 0.4 });
  }, end(e, w) {
    if (src && w.removeLightSource) w.removeLightSource(src);
    w.particles.burst('holy', x, y - 140, 10, { colors: [F.gold, F.peach], r: 50 });
  } });
}

// ================================================================== trait: Benevolent Lord
/** Called once per frame by world.update: every living Liu Bei speeds up the attacks of the allies around him. */
export function updateHeroAuras(world, dt) {
  let lords = null;
  for (const a of world.players) if (a.hero && a.hero.id === 'liubei' && !gone(a)) (lords || (lords = [])).push(a);
  for (const a of world.allies || []) if (a.hero && a.hero.id === 'liubei' && !gone(a)) (lords || (lords = [])).push(a);
  if (!lords) return;
  for (const L of lords) {
    L._regenT = (L._regenT || 0) - dt;
    if (L._regenT > 0) continue;
    L._regenT += TN('liubei', 'trait', 'regenTick');
    const T = L.hero.trait || {}, r = T.r || 260, until = world.time + TN('liubei', 'trait', 'regenTick') + 0.25;
    let any = false;
    for (const a of alliesOf(world)) {
      if (Math.hypot(a.x - L.x, a.y - L.y) > r) continue;
      a._lbAspd = T.aspd != null ? T.aspd : 0.15; a._lbAspdUntil = until; any = true;   // +attack speed while near him
    }
    if (any && Math.random() < 0.5) world.particles.emit('mote', L.x + (Math.random() - 0.5) * 60, L.y - 20, { n: 1, colors: [L.hero.fx.peach || '#ffb3c8', '#c8ffc0'] });
  }
}

// ================================================================== abilities
export const ABILITIES_V51 = {
  liubei_basic: { cast(world, p, aim) {
    const b = S(p).basic, F = p.hero.fx, k = p.stats.arc || 1;
    const j = p._lbSide = p._lbSide ? 0 : 1;
    const arc = b.arc * DEG * k, range = b.range * k, col = j ? F.alt : F.main;
    const hs = hitArc(world, p, p.x, p.y, aim.angle, arc, range, b.dmg, { knockback: b.knockback, kind: 'phys', color: col });
    swordSlash(world, p, aim.angle, range, arc, F, j, false);
    if (hs.length) {
      world.camera.kick(Math.cos(aim.angle), Math.sin(aim.angle), 2 + Math.min(3, hs.length));
      for (const t of hs) impactFx(world, t.x, t.y - t.height * 0.45, col, 0.7);
    }
    sfx(world, 'slash', p.x, { pitch: (j ? 1.3 : 1.15) + Math.random() * 0.15, vol: 0.55 });
  } },
  liubei_skill: { cast(world, p, aim) {
    const b = S(p).skill, F = p.hero.fx;
    const go = (w, a, j) => {
      p.poseF = 3; p.poseT = Math.max(p.poseT || 0, 0.16);
      swordSlash(w, p, a, 135, 150 * DEG, F, j, true);
      dragonWave(w, p, a, j, b, F);
      w.shake(4 + j * 2, 0.14);
      sfx(w, 'slash', p.x, { pitch: 0.95 + j * 0.2, vol: 0.8 }); sfx(w, 'holy', p.x, { pitch: 1.5 + j * 0.25, vol: 0.4 });
    };
    go(world, aim.angle, 0);
    p.casting = Math.max(p.casting || 0, b.gap * (b.waves - 1) + TN('liubei', 'skill', 'castPad'));
    for (let j = 1; j < (b.waves || 2); j++) {
      spawnEffect(world, { x: p.x, y: p.y, life: b.gap * j, end(e, w) {
        if (p.downed || p.dead || p.out) return;
        go(w, p.aimAngle != null ? p.aimAngle : aim.angle, j % 2);
      } });
    }
    const v = p.hero.voice;
    if (v && v.twin && Math.random() < 0.3) p.say(v.twin, 1.4);
  } },
  liubei_ult: { cast(world, p) {
    const b = S(p).ult, F = p.hero.fx;
    p.poseF = 3; p.poseT = 0.35;
    const v = p.hero.voice;
    if (v && v.oath) p.say(v.oath, 1.8, true);
    oathBanner(world, p, b, F);
    world.shake(5, 0.2);
  } },
};
