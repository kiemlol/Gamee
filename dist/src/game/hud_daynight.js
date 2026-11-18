// Day / night HUD pieces (HUD agent, V2 — GDD_V2 §2–§3): the top-left SUN/MOON DIAL in ui/emblem_frame (sky disc
// of the current phase with hills, a ring of the Day→Dusk→Night→Dawn cycle, rotating hand, phase icon), phase name +
// countdown pill, flag pips (captured/total) and EXP tag under it; the bottom-left "time until next phase" bar; the
// phase-change banners ("NIGHT FALLS", "BLOOD MOON RISES!"...); FLAG CAPTURED / FLAG LOST fallback stickers.
// world.daynight is read defensively: without it the HUD shows a calm 'day' look and no countdown.
import { W } from '../core/engine.js';
import { text, glow, roundRect, rgba, measure, diamond } from '../core/render.js';
import { assets } from '../core/assets.js';
import { partyColor, bannerText } from '../core/ui.js';
import { easeOutBack, easeOutCubic } from '../core/math.js';
import { TAU, clamp01, cached, mix, drawIcon, vStrip } from './hud_util.js';

const OUT = '#120a12';
export const CYCLE = ['day', 'dusk', 'night', 'dawn'];
export const PHASE_DUR = { day: 50, dusk: 40, night: 60, dawn: 6 };
const CYCLE_T = 156;
const CYCLE_OFF = { day: 0, dusk: 50, night: 90, dawn: 150 };

/** Visual style per phase. */
export const PHASES = {
  day: { name: 'DAY', icon: 'time_day', col: '#ffd84a', ring: ['#ffd23f', '#f2b52c'], sky: ['#3f9be6', '#9fdcff', '#fff1c0'],
    hills: ['#6fb86a', '#3a8a48'], bar: [[0, '#fff7c0'], [0.45, '#ffd23f'], [1, '#ff9a2a']], text: ['#ffffff', '#ffd84a'], aura: '#ffe08a', stars: 0 },
  dusk: { name: 'DUSK', icon: 'time_dusk', col: '#ff9a5c', ring: ['#ff8a4a', '#e8683a'], sky: ['#4a2a72', '#d0567a', '#ffb060'],
    hills: ['#8a3f5e', '#4a1f3a'], bar: [[0, '#ffe0b0'], [0.45, '#ff8a4a'], [1, '#c0406a']], text: ['#fff2d8', '#ff8a4a'], aura: '#ff8a4a', stars: 5 },
  night: { name: 'NIGHT', icon: 'time_night', col: '#8eaaff', ring: ['#5a74d8', '#4a62c0'], sky: ['#080e2c', '#1c2866', '#3a4a9a'],
    hills: ['#1e2a5e', '#0c1234'], bar: [[0, '#d8e2ff'], [0.45, '#6a84ea'], [1, '#2a3480']], text: ['#f2f6ff', '#80a0ff'], aura: '#5a7aff', stars: 22 },
  dawn: { name: 'DAWN', icon: 'time_dawn', col: '#ffb4c4', ring: ['#ffb0b8', '#ee8ea6'], sky: ['#5a6ac8', '#ffa8b8', '#ffe8a0'],
    hills: ['#8a6aa0', '#4a3a6a'], bar: [[0, '#fff4c8'], [0.45, '#ffb0b8'], [1, '#d87098']], text: ['#fffbe8', '#ffaac4'], aura: '#ffc0a0', stars: 3 },
  bloodmoon: { name: 'BLOOD MOON', icon: 'time_bloodmoon', col: '#ff4a4a', ring: ['#c4182c', '#9a1222'], sky: ['#140104', '#4a0812', '#a01c2c'],
    hills: ['#4a0810', '#200308'], bar: [[0, '#ffc0b0'], [0.45, '#e8283a'], [1, '#6a0814']], text: ['#ffe4d8', '#ff3040'], aura: '#ff2030', stars: 12 },
  eclipse: { name: 'ECLIPSE', icon: 'time_eclipse', col: '#b48aff', ring: ['#5a2f9a', '#45227c'], sky: ['#06020f', '#24104a', '#5a2f9a'],
    hills: ['#2a1450', '#120826'], bar: [[0, '#eadcff'], [0.45, '#9a5aff'], [1, '#3a1f6a']], text: ['#f6ecff', '#a878ff'], aura: '#8a4aff', stars: 16 },
};
const BANNER = {
  dusk: ['THE SUN SETS', 'Monsters grow restless'],
  night: ['NIGHT FALLS', 'Stay near your flags  -  Courage drains in the dark'],
  dawn: ['DAWN BREAKS', 'Heroes heal 10%  -  Courage restored'],
  day: ['A NEW DAY', 'Sunlit: heroes move 5% faster'],
  bloodmoon: ['BLOOD MOON RISES!', 'Monsters empowered  -  EXP & Silver Tokens x2'],
  eclipse: ['THE ECLIPSE', 'The sky goes dark for good'],
};
const TEXT_PHASE = { 'THE SUN SETS': 'dusk', 'NIGHT FALLS': 'night', 'NIGHT TIME': 'night', 'DAWN BREAKS': 'dawn', 'A NEW DAY': 'day',
  'BLOOD MOON RISES!': 'bloodmoon', 'BLOOD MOON': 'bloodmoon', 'THE ECLIPSE': 'eclipse' };
/**
 * If an objective announcement is a day/night banner (daynight.js announces through objective.say()), return the
 * 'phase' banner data {phase, sub} so the HUD draws it as a sky ribbon instead of a plain wave banner.
 */
export function phaseBannerFor(world, str) {
  const t = String(str || '').trim().toUpperCase();
  let phase = TEXT_PHASE[t] || null;
  const dn = world && world.daynight;
  if (!phase && dn && dn.def && typeof dn.def.banner === 'string' && dn.def.banner.toUpperCase() === t) phase = normPhase(dn.phase);
  if (!phase) return null;
  const MARCH_SUB = { night: 'โจรซุ่มโจมตีในความมืด  -  โจรตีแรงขึ้น 15%', dusk: 'โจรเคลื่อนไหวเร็วขึ้น', dawn: 'ทัพเราฟื้นเลือด 10%', day: 'ทัพเราเดินเร็วขึ้น' };
  if (world && world.march) return { phase, sub: MARCH_SUB[phase] || '' };   // MARCH battles: no Courage / flags (game/march.js MARCH_TIME)
  const sub = t === 'NIGHT TIME' ? 'Courage drains in the dark  -  stay near your flags' : (BANNER[phase] || [])[1] || '';
  return { phase, sub };
}
/** True when world.daynight announces its own banners (the real DayNight does, via objective.say). */
function selfAnnounces(dn) { return !!(dn && (dn.def || typeof dn.force === 'function')); }

const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
function normPhase(ph) {
  if (typeof ph !== 'string') return 'day';
  const s = ph.toLowerCase();
  if (PHASES[s]) return s;
  if (s.indexOf('blood') >= 0) return 'bloodmoon';
  if (s.indexOf('eclipse') >= 0) return 'eclipse';
  return 'day';
}
export function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

/**
 * Normalized day/night info: {present, phase, next, left (s|null), dur, frac (remaining 0..1), pos (cycle 0..1),
 * fixed (never changes), night (Courage drains), exp (EXP multiplier)}.
 */
export function readDayNight(world, evPhase) {
  const dn = world && world.daynight;
  const present = !!(dn && typeof dn === 'object' && dn.phase);
  let phase = present ? normPhase(dn.phase) : evPhase ? normPhase(evPhase) : 'day';
  const dur = present ? num(dn.dur) : null;
  const t = present ? num(dn.t) : null;
  // 'left' may be a getter (Infinity for permanent phases or a frozen cycle)
  const lv = !present ? null : typeof dn.left === 'number' ? dn.left : typeof dn.remaining === 'number' ? dn.remaining : null;
  let left = lv != null ? (isFinite(lv) ? lv : null) : dur != null && t != null ? dur - t : null;
  const fixed = !present || phase === 'bloodmoon' || phase === 'eclipse' || !(dur > 0) || left == null;
  if (fixed) left = null;
  else left = Math.max(0, Math.min(dur, left));
  let next = present && typeof dn.next === 'string' ? normPhase(dn.next) : null;
  if (!next && !fixed) next = CYCLE[(CYCLE.indexOf(phase) + 1) % 4];
  const frac = fixed ? 1 : clamp01(left / dur);
  let pos = (CYCLE_OFF.day + 25) / CYCLE_T;
  if (CYCLE_OFF[phase] != null) pos = (CYCLE_OFF[phase] + PHASE_DUR[phase] * (fixed ? 0.5 : 1 - frac)) / CYCLE_T;
  let night = phase === 'night' || phase === 'bloodmoon' || phase === 'eclipse';
  if (present && typeof dn.isNight === 'function') { try { night = !!dn.isNight(); } catch (e) { /* keep */ } }
  let exp = phase === 'bloodmoon' ? 2 : phase === 'night' || phase === 'eclipse' ? 1.25 : 1;
  if (present && typeof dn.expMul === 'function') { try { const m = dn.expMul(); if (num(m) != null) exp = m; } catch (e) { /* keep */ } }
  const spin = phase === 'bloodmoon' || phase === 'eclipse';
  return { present, phase, next, left, dur: dur || PHASE_DUR[phase] || 0, frac, pos, fixed, spin, night, exp, self: selfAnnounces(dn) };
}

// ------------------------------------------------------------------ per-frame state (called from hud.js step)
export function stepDayNight(world, st, dt, enqueue) {
  const info = readDayNight(world, st.dnEvent && st.dnEvent.to);
  st.dnInfo = info;
  let d = st.dn;
  if (!d) {
    d = st.dn = { phase: info.phase, prev: info.phase, blend: 1, pop: 0.8, bar: info.frac, prevBar: info.frac, startDone: false, flash: 0, flagPop: 0, flagLost: 0 };
  }
  if (info.phase !== d.phase) {
    const from = d.phase;
    d.prev = from; d.phase = info.phase; d.blend = 0; d.pop = 1; d.flash = 1;
    if (!world.over && !info.self) {
      const skip = info.phase === 'day' && from === 'dawn';
      const b = BANNER[info.phase];
      if (b && !skip) enqueue('phase', b[0], { phase: info.phase, sub: b[1] });
    }
  }
  d.blend = Math.min(1, d.blend + dt / 1.6);
  d.pop = Math.max(0, d.pop - dt * 1.6);
  d.flash = Math.max(0, d.flash - dt * 1.2);
  const target = info.frac;
  d.bar += (target - d.bar) * Math.min(1, dt * (target > d.bar + 0.02 ? 3.5 : 14));
  if (Math.abs(target - d.bar) < 0.001) d.bar = target;
  if (!d.startDone && st.questStartDone) {
    d.startDone = true;
    if (info.phase === 'bloodmoon' && !world.over && !info.self) { const b = BANNER.bloodmoon; enqueue('phase', b[0], { phase: 'bloodmoon', sub: b[1] }); }
  }
  // flags: captured / fallen transitions -> pip pop + fallback sticker (only when the flag didn't pop one itself)
  const seen = st.flagsSeen || (st.flagsSeen = new Map());
  for (const a of world.altars || []) {
    if (!a) continue;
    const lit = !!a.lit;
    const prev = seen.get(a);
    seen.set(a, lit);
    if (prev === undefined || prev === lit) continue;
    d.flagPop = 1;
    if (!lit) d.flagLost = 1;
    if (!world.over) fallbackSticker(world, a, lit ? 'FLAG CAPTURED!' : 'FLAG LOST!', lit ? '#ffd23f' : '#ff5a5a');
  }
  d.flagPop = Math.max(0, d.flagPop - dt * 2.2);
  d.flagLost = Math.max(0, d.flagLost - dt * 0.8);
}

const STICKER_RE = /FLAG|LIT|CAPTUR|LOST|FALL|TORN|DOWN/i;
function fallbackSticker(world, a, str, color) {
  const fx = world.fx;
  if (!fx || typeof fx.sticker !== 'function') return;
  for (const it of fx.texts || []) {
    if (it && it.k === 'sticker' && (it.t || 0) < 0.9 && STICKER_RE.test(it.str || '') &&
      Math.abs((it.x || 0) - a.x) < 420 && Math.abs((it.y || 0) - a.y) < 520) return;
  }
  try { fx.sticker(a.x, a.y - 170, str, color); } catch (e) { /* visual only */ }
}

/** Flag owner colour (player colour of the capturer) — defensive over the Rules engineer's field names. */
export function flagColor(a) {
  if (!a) return '#b8b2a8';
  if (!a.lit) return a.typeDef ? a.typeDef.dark : '#b8b2a8';   // V2.1: neutral pips show the flag type, dimmed
  if (a.typeColor) return a.typeColor;
  const c = a.flagColor || a.ownerColor || (a.owner && a.owner.color) || (a.capturer && a.capturer.color);
  if (typeof c === 'string') return c;
  const idx = a.ownerSlot != null ? a.ownerSlot : a.colorIdx != null ? a.colorIdx : a.owner && a.owner.slot != null ? a.owner.slot : null;
  if (idx != null) return partyColor(idx);
  return '#ffd23f';
}
/** Hold (0..1) of a captured flag, or null when the flag has no Hold value. */
export function flagHold(a) {
  if (!a || !a.lit) return null;
  const h = num(a.hold);
  return h == null ? null : clamp01(h / 100);
}

// ------------------------------------------------------------------ dial pieces (cached canvases)
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function skyDisc(phase, r) {
  const P = PHASES[phase] || PHASES.day;
  const D = Math.ceil(r * 2);
  return cached('dialsky|' + phase + '|' + r, D, D, (g) => {
    g.translate(r, r);
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip();
    const grd = g.createLinearGradient(0, -r, 0, r * 0.55);
    grd.addColorStop(0, P.sky[0]); grd.addColorStop(0.6, P.sky[1]); grd.addColorStop(1, P.sky[2]);
    g.fillStyle = grd; g.fillRect(-r, -r, r * 2, r * 2);
    // horizon glow
    const hg = g.createRadialGradient(0, r * 0.5, 2, 0, r * 0.5, r * 0.95);
    hg.addColorStop(0, rgba(P.sky[2], 0.85)); hg.addColorStop(1, rgba(P.sky[2], 0));
    g.fillStyle = hg; g.fillRect(-r, -r, r * 2, r * 2);
    const rand = rng(phase.length * 977 + r);
    for (let i = 0; i < P.stars; i++) {
      const x = (rand() * 2 - 1) * r * 0.9, y = -r + rand() * r * 1.15, s = 0.8 + rand() * 1.6;
      g.fillStyle = `rgba(255,255,255,${(0.45 + rand() * 0.55).toFixed(2)})`;
      g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
    }
    if (phase === 'day') {
      g.fillStyle = 'rgba(255,255,255,0.7)';
      for (const [x, y, k] of [[-0.55, -0.42, 1], [0.5, -0.2, 0.8]]) {
        g.beginPath(); g.ellipse(x * r, y * r, r * 0.2 * k, r * 0.07 * k, 0, 0, TAU); g.ellipse((x + 0.12) * r, (y - 0.05) * r, r * 0.12 * k, r * 0.08 * k, 0, 0, TAU); g.fill();
      }
    }
    // rolling hills + little pines (camp-in-the-woods silhouette)
    g.fillStyle = P.hills[0];
    g.beginPath(); g.moveTo(-r, r * 0.4);
    g.bezierCurveTo(-r * 0.5, r * 0.18, -r * 0.1, r * 0.5, r * 0.3, r * 0.3);
    g.bezierCurveTo(r * 0.6, r * 0.16, r * 0.85, r * 0.3, r, r * 0.34);
    g.lineTo(r, r); g.lineTo(-r, r); g.closePath(); g.fill();
    g.fillStyle = P.hills[1];
    g.beginPath(); g.moveTo(-r, r * 0.62);
    g.bezierCurveTo(-r * 0.4, r * 0.44, r * 0.2, r * 0.7, r, r * 0.52);
    g.lineTo(r, r); g.lineTo(-r, r); g.closePath(); g.fill();
    for (const [x, h] of [[-0.62, 0.3], [-0.46, 0.22], [0.58, 0.28], [0.72, 0.2]]) {
      const by = x < 0 ? r * 0.58 : r * 0.6;
      g.beginPath(); g.moveTo(x * r, by - h * r); g.lineTo(x * r + r * 0.08, by + 2); g.lineTo(x * r - r * 0.08, by + 2); g.closePath(); g.fill();
    }
  });
}
function dialRing(r, fixedPhase) {
  const D = Math.ceil(r * 2);
  return cached('dialring|' + r + '|' + (fixedPhase || 'cycle'), D, D, (g) => {
    g.translate(r, r);
    const ri = r * 0.8, top = -Math.PI / 2;
    const seg = (a0, a1, col) => { g.beginPath(); g.arc(0, 0, r, a0, a1); g.arc(0, 0, ri, a1, a0, true); g.closePath(); g.fillStyle = col; g.fill(); };
    const bounds = [];
    if (fixedPhase) {
      const P = PHASES[fixedPhase];
      for (let i = 0; i < 16; i++) seg(top + (i / 16) * TAU, top + ((i + 1) / 16) * TAU, P.ring[i % 2]);
    } else {
      for (const ph of CYCLE) {
        const P = PHASES[ph];
        const a0 = top + (CYCLE_OFF[ph] / CYCLE_T) * TAU, a1 = top + ((CYCLE_OFF[ph] + PHASE_DUR[ph]) / CYCLE_T) * TAU;
        const n = Math.max(1, Math.round((a1 - a0) / (TAU / 24)));
        for (let j = 0; j < n; j++) seg(a0 + ((a1 - a0) * j) / n, a0 + ((a1 - a0) * (j + 1)) / n, P.ring[j % 2]);
        bounds.push(a0);
      }
    }
    // gloss + inner edge
    g.beginPath(); g.arc(0, 0, (r + ri) / 2, Math.PI * 1.05, Math.PI * 1.55); g.lineWidth = (r - ri) * 0.35; g.strokeStyle = 'rgba(255,255,255,0.22)'; g.stroke();
    g.strokeStyle = OUT; g.lineWidth = 2.5;
    g.beginPath(); g.arc(0, 0, ri, 0, TAU); g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    for (const a of bounds) { g.moveTo(Math.cos(a) * ri, Math.sin(a) * ri); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.stroke();
  });
}
function discShade(r) {
  const D = Math.ceil(r * 2);
  return cached('dialshade|' + r, D, D, (g) => {
    const grd = g.createRadialGradient(r * 0.75, r * 0.65, r * 0.1, r, r, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.14)'); grd.addColorStop(0.6, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(0,0,0,0.42)');
    g.fillStyle = grd; g.beginPath(); g.arc(r, r, r, 0, TAU); g.fill();
  });
}
function sunRays(color) {
  return cached('dialrays|' + color, 384, 384, (g) => {
    g.translate(192, 192);
    for (let i = 0; i < 14; i++) {
      g.rotate(TAU / 14);
      const grd = g.createLinearGradient(0, 0, 190, 0);
      grd.addColorStop(0, rgba(color, 0.0)); grd.addColorStop(0.3, rgba(color, 0.55)); grd.addColorStop(1, rgba(color, 0));
      g.fillStyle = grd;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(192, -20); g.lineTo(192, 20); g.closePath(); g.fill();
    }
  });
}
function flames(ctx, x, y, T, base, hi, a) {
  glow(ctx, x - 8, y - 18, 150, base, 0.3 * a);
  for (let i = 0; i < 7; i++) {
    const an = Math.PI * (0.62 + i * 0.16);
    const r = 78 + (i % 2) * 8;
    const fx = x + Math.cos(an) * r, fy = y + Math.sin(an) * r * 0.95;
    const len = 30 + 14 * Math.sin(T * 3.1 + i * 1.7) + (i % 3) * 8;
    const sway = Math.sin(T * 4.3 + i) * 6, wdt = 13 + (i % 2) * 4;
    ctx.beginPath();
    ctx.moveTo(fx - wdt, fy + 6);
    ctx.quadraticCurveTo(fx - wdt * 0.6 + sway * 0.4, fy - len * 0.5, fx + sway, fy - len);
    ctx.quadraticCurveTo(fx + wdt * 0.7 + sway * 0.4, fy - len * 0.45, fx + wdt, fy + 6);
    ctx.closePath(); ctx.fillStyle = rgba(base, 0.55 * a); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx - wdt * 0.45, fy + 4); ctx.quadraticCurveTo(fx + sway * 0.5, fy - len * 0.6, fx + wdt * 0.45, fy + 4);
    ctx.closePath(); ctx.fillStyle = rgba(hi, 0.4 * a); ctx.fill();
  }
}
function aura(ctx, phase, x, y, T, a) {
  if (a <= 0) return;
  const P = PHASES[phase];
  if (phase === 'day' || phase === 'dawn' || phase === 'dusk') {
    const rays = sunRays(phase === 'day' ? '#ffe08a' : phase === 'dawn' ? '#ffc8b0' : '#ff9a5c');
    if (rays) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(T * 0.12);
      ctx.globalAlpha *= (phase === 'day' ? 0.55 : 0.4) * a;
      ctx.drawImage(rays, -165, -165, 330, 330);
      ctx.restore();
    }
    glow(ctx, x, y, 130, P.aura, 0.22 * a);
  } else if (phase === 'night') {
    glow(ctx, x, y, 150, P.aura, 0.28 * a);
    for (let i = 0; i < 6; i++) {
      const an = i * 1.9 + 0.4, rr = 92 + (i % 3) * 14;
      const s = Math.max(0, Math.sin(T * 2.2 + i * 1.7)) * 16;
      if (s > 2) drawIcon(ctx, 'sparkle', x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.9, s, a);
    }
  } else if (phase === 'bloodmoon') {
    flames(ctx, x, y, T, '#ff2a3a', '#ffb0a0', a * (0.85 + 0.15 * Math.sin(T * 6)));
  } else {
    flames(ctx, x, y, T, '#8a3cff', '#d8b0ff', a);
  }
}
function hand(ctx, ang, r, col) {
  const c = Math.cos(ang), s = Math.sin(ang);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-c * r * 0.2, -s * r * 0.2); ctx.lineTo(c * r * 0.93, s * r * 0.93);
  ctx.lineWidth = 8; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffeab0'; ctx.stroke();
  ctx.lineCap = 'butt';
  diamond(ctx, c * r * 0.9, s * r * 0.9, 8, col, OUT, 3);
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fillStyle = OUT; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fillStyle = '#ffeab0'; ctx.fill();
}

// ------------------------------------------------------------------ the dial
export const EM = { cx: 110, cy: 150, fh: 212 };
export function drawDial(ctx, world, st, T) {
  const info = st.dnInfo || readDayNight(world);
  const d = st.dn || { phase: info.phase, prev: info.phase, blend: 1, pop: 0, flash: 0, flagPop: 0, flagLost: 0 };
  const P = PHASES[info.phase] || PHASES.day;
  const { cx, cy } = EM;
  const soon = !info.fixed && info.left != null && info.left <= 5;
  if (d.blend < 1 && d.prev !== info.phase) aura(ctx, d.prev, cx, cy, T, 1 - d.blend);
  aura(ctx, info.phase, cx, cy, T, d.blend);
  const pulse = 1 + 0.1 * Math.sin(Math.PI * clamp01(d.pop)) + (soon ? 0.025 * Math.sin(T * 10) ** 2 : 0);
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(pulse, pulse);
  let R = 58;
  if (assets.has('ui/emblem_frame')) {
    const img = assets.img('ui/emblem_frame');
    const k = EM.fh / img.height, fw = img.width * k;
    R = img.width * k * 0.352;
    ctx.drawImage(img, -img.width * k * 0.4976, -img.height * k * 0.6077, fw, EM.fh);
  } else {
    const oct = (rr) => { ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = i * TAU / 8 + TAU / 16; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } ctx.closePath(); };
    oct(R + 20); ctx.fillStyle = OUT; ctx.fill();
    oct(R + 15); ctx.fillStyle = '#d9c7a0'; ctx.fill();
    oct(R + 4); ctx.fillStyle = '#2a1a1a'; ctx.fill();
  }
  const r = Math.round(R);
  const ri = R * 0.8;
  // sky (cross-fades between phases)
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, ri, 0, TAU); ctx.clip();
  const prevSky = d.blend < 1 && d.prev !== info.phase ? skyDisc(d.prev, r) : null;
  const sky = skyDisc(info.phase, r);
  if (prevSky) ctx.drawImage(prevSky, -R, -R, R * 2, R * 2);
  if (sky) { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * (prevSky ? d.blend : 1); ctx.drawImage(sky, -R, -R, R * 2, R * 2); ctx.globalAlpha = a0; }
  if (P.stars > 8) {
    for (let i = 0; i < 4; i++) {
      const s = Math.max(0, Math.sin(T * 1.7 + i * 2.1)) * 9;
      if (s > 1.5) drawIcon(ctx, 'sparkle', Math.cos(i * 2.3 + 0.6) * ri * 0.62, -ri * 0.2 - (i % 2) * ri * 0.35, s, 0.9);
    }
  }
  ctx.restore();
  // cycle ring (or the fixed phase's blood/violet ring)
  const ring = dialRing(r, info.spin || !info.present ? info.phase : null);
  if (ring) ctx.drawImage(ring, -R, -R, R * 2, R * 2);
  if (soon && info.next) {
    ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, TAU);
    ctx.lineWidth = R * 0.2; ctx.strokeStyle = rgba(PHASES[info.next].col, 0.25 + 0.3 * Math.sin(T * 10) ** 2); ctx.stroke();
  }
  if (d.flash > 0) {
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = rgba('#ffffff', d.flash * 0.35); ctx.fill();
  }
  // hand: cycle position (clockwise from 12 o'clock = sunrise); fixed phases creep ominously
  const ang = info.spin && info.present ? T * 0.35 - Math.PI / 2 : info.pos * TAU - Math.PI / 2;
  hand(ctx, ang, R, P.col);
  // phase medallion
  const ik = 1 + 0.25 * Math.sin(Math.PI * clamp01(d.pop));
  glow(ctx, 0, -2, R * 0.75, P.aura, 0.35 + (info.phase === 'bloodmoon' ? 0.15 * Math.sin(T * 5) : 0));
  if (d.blend < 1 && d.prev !== info.phase) drawIcon(ctx, (PHASES[d.prev] || P).icon, 0, -2, R * 0.92, 1 - d.blend);
  drawIcon(ctx, P.icon, 0, -2, R * 0.92 * ik, d.blend < 1 ? d.blend : 1);
  const sh = discShade(r);
  if (sh) ctx.drawImage(sh, -R, -R, R * 2, R * 2);
  ctx.restore();
  drawDialInfo(ctx, world, st, info, d, T, EM.cx, 258, 1);
}

/** V4.2: the phase pill (name + countdown) with the flag pips / EXP tag, anywhere (HUD: bottom-right over the feathers;
 *  dir -1 stacks the pips and the EXP tag upward). Returns the topmost y used. */
export function drawPhasePill(ctx, world, st, T, cx, y, dir = -1) {
  const info = st.dnInfo || readDayNight(world);
  const d = st.dn || { phase: info.phase, prev: info.phase, blend: 1, pop: 0, flash: 0, flagPop: 0, flagLost: 0 };
  return drawDialInfo(ctx, world, st, info, d, T, cx, y, dir);
}

function flagPip(ctx, x, y, s, col, T, i, alpha) {
  const a0 = ctx.globalAlpha;
  if (alpha < 1) ctx.globalAlpha = a0 * alpha;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // pole
  ctx.beginPath(); ctx.moveTo(x - s * 0.3, y + s * 0.5); ctx.lineTo(x - s * 0.3, y - s * 0.5);
  ctx.lineWidth = s * 0.2; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.lineWidth = s * 0.08; ctx.strokeStyle = '#d9c7a0'; ctx.stroke();
  // waving cloth
  const w = Math.sin(T * 5 + i * 1.3) * s * 0.06;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.28, y - s * 0.46);
  ctx.quadraticCurveTo(x + s * 0.05, y - s * 0.56 + w, x + s * 0.42, y - s * 0.36 + w);
  ctx.lineTo(x + s * 0.2, y - s * 0.2 + w * 0.5);
  ctx.lineTo(x + s * 0.4, y - s * 0.02 - w);
  ctx.quadraticCurveTo(x + s * 0.05, y - s * 0.12 - w, x - s * 0.28, y - s * 0.02);
  ctx.closePath();
  ctx.lineWidth = s * 0.11; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = col; ctx.fill();
  ctx.lineCap = 'butt';
  ctx.globalAlpha = a0;
}

function drawDialInfo(ctx, world, st, info, d, T, cx = EM.cx, y = 258, dir = 1) {
  const P = PHASES[info.phase] || PHASES.day;
  // phase name + countdown pill
  const name = P.name;
  const cd = info.fixed ? null : fmtClock(info.left);
  const ns = name.length > 7 ? 22 : 26;
  const nw = measure(ctx, name, ns);
  const cw = cd ? measure(ctx, cd, 22) + 16 : 0;
  const w = Math.max(118, Math.min(210, nw + cw + 30));
  if (dir < 0) cx = Math.min(cx, W - 14 - w / 2);   // right-anchored: never past the screen edge
  const pk = 1 + 0.12 * Math.sin(Math.PI * clamp01(d.pop));
  ctx.save(); ctx.translate(cx, y); ctx.scale(pk, pk);
  roundRect(ctx, -w / 2 - 3, -21, w + 6, 42, 21); ctx.fillStyle = OUT; ctx.fill();
  roundRect(ctx, -w / 2, -18, w, 36, 18); ctx.fillStyle = 'rgba(16,10,26,0.92)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = rgba(P.col, 0.75); ctx.stroke();
  const tx = -w / 2 + 15;
  const fitW = w - 30 - cw;
  text(ctx, name, tx, 1, { size: ns, gradient: P.text, sw: 5, align: 'left', maxWidth: Math.max(40, fitW) });
  if (cd) {
    const soon = info.left <= 5;
    const col = soon ? mix('#ffffff', PHASES[info.next || 'night'].col, 0.5 + 0.5 * Math.sin(T * 10)) : '#f4ecdc';
    text(ctx, cd, w / 2 - 14, 1, { size: 22, color: col, sw: 5, align: 'right' });
  }
  ctx.restore();
  // flag pips (captured / total)
  let yy = y + 42 * dir, top = y - 21;
  const al = (world.altars || []).filter((a) => a && !a.dead);
  if (al.length) {
    const n = Math.min(al.length, 6);
    const sp = 30, x0 = cx - ((n - 1) * sp) / 2;
    const pp = 1 + 0.3 * d.flagPop;
    roundRect(ctx, x0 - 24, yy - 19, (n - 1) * sp + 48, 38, 12); ctx.fillStyle = 'rgba(10,6,14,0.55)'; ctx.fill();
    for (let i = 0; i < n; i++) {
      const a = al[i];
      const hold = flagHold(a);
      const danger = hold != null && hold < 0.35;
      const col = danger && Math.sin(T * 12) > 0 ? '#ff4a4a' : flagColor(a);
      const s = (a.lit ? 28 : 24) * (a.lit ? pp : 1);
      if (a.lit) glow(ctx, x0 + i * sp, yy - 4, 22, col, 0.35 + 0.25 * d.flagPop);
      flagPip(ctx, x0 + i * sp, yy, s, col, T, i, a.lit ? 1 : 0.8);
    }
    if (d.flagLost > 0) glow(ctx, cx, yy, 90, '#ff3040', d.flagLost * 0.5);
    top = Math.min(top, yy - 19);
    yy += 36 * dir;
  }
  // EXP bonus tag at night / blood moon
  if (info.exp > 1) {
    const str = 'EXP x' + (Math.round(info.exp * 100) / 100);
    const tw = measure(ctx, str, 20);
    const bx = cx - (tw + 30) / 2;
    const glowA = info.phase === 'bloodmoon' ? 0.25 + 0.15 * Math.sin(T * 5) : 0.15;
    glow(ctx, cx, yy, 60, P.col, glowA);
    drawIcon(ctx, 'exp_star', bx + 10, yy, 24);
    text(ctx, str, bx + 26, yy + 1, { size: 20, gradient: ['#fff6c8', '#ffc23a'], sw: 5, align: 'left' });
    top = Math.min(top, yy - 14);
  }
  return top;
}

// ------------------------------------------------------------------ left "time until next phase" bar
const LB = { x: 60, y: 760, w: 30, h: 270, k: 10 };
function colPath(ctx, x, y, w, h, k) {
  ctx.beginPath();
  ctx.moveTo(x, y + k); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - k); ctx.lineTo(x, y + h); ctx.closePath();
}
export function drawPhaseBar(ctx, world, st, T) {
  const info = st.dnInfo || readDayNight(world);
  const d = st.dn || { bar: info.frac, blend: 1, prev: info.phase, pop: 0 };
  const P = PHASES[info.phase] || PHASES.day;
  const frac = clamp01(d.bar);
  const { x, y, w, h, k } = LB;
  const soon = !info.fixed && info.left != null && info.left <= 5;
  const nextCol = info.next ? PHASES[info.next].col : P.col;
  if (soon) glow(ctx, x + w / 2, y + h * 0.75, 120, nextCol, 0.15 + 0.15 * Math.sin(T * 9) ** 2);
  if (info.phase === 'bloodmoon') glow(ctx, x + w / 2, y + h * 0.5, 130, '#ff2030', 0.12 + 0.08 * Math.sin(T * 4));
  colPath(ctx, x, y, w, h, k);
  ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = 'rgba(16,10,24,0.85)'; ctx.fill();
  const fh = (h - k) * frac;
  ctx.save();
  colPath(ctx, x, y, w, h, k); ctx.clip();
  if (fh > 0) {
    ctx.beginPath();
    ctx.moveTo(x, y + h - fh); ctx.lineTo(x + w, y + h - fh - k); ctx.lineTo(x + w, y + h + 2); ctx.lineTo(x, y + h + 2); ctx.closePath();
    ctx.save(); ctx.clip();
    const cur = vStrip('phasebar|' + info.phase, w, h, P.bar);
    const prev = d.blend < 1 && d.prev !== info.phase ? vStrip('phasebar|' + d.prev, w, h, (PHASES[d.prev] || P).bar) : null;
    if (prev) ctx.drawImage(prev, x, y);
    if (cur) { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * (prev ? d.blend : 1); ctx.drawImage(cur, x, y); ctx.globalAlpha = a0; }
    ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(x + 3, y, 4, h);
    // drifting shimmer (falls as time runs out; rises on fixed phases)
    const sy = info.fixed ? y + h - ((T * 70) % (h + 60)) + 30 : y + ((T * 70) % (h + 60)) - 30;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.moveTo(x, sy + 14); ctx.lineTo(x + w, sy); ctx.lineTo(x + w, sy - 12); ctx.lineTo(x, sy + 2); ctx.closePath(); ctx.fill();
    if (soon) { ctx.fillStyle = rgba(nextCol, 0.2 + 0.25 * Math.sin(T * 9) ** 2); ctx.fillRect(x, y, w, h); }
    ctx.restore();
  }
  ctx.strokeStyle = OUT; ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 1; i < 5; i++) { const yy = y + h - (h - k) * i / 5; ctx.moveTo(x - 2, yy + 1); ctx.lineTo(x + w + 2, yy - k - 1); }
  ctx.stroke();
  ctx.restore();
  if (fh > 0) glow(ctx, x + w / 2, y + h - fh - k / 2, 34 + d.pop * 40, P.aura, 0.3 + d.pop * 0.5);
  // next phase + countdown above the bar
  if (!info.fixed && info.next) {
    const NP = PHASES[info.next];
    const bob = soon ? Math.sin(T * 10) * 2 : 0;
    drawIcon(ctx, NP.icon, x + w / 2, y - 30 + bob, soon ? 36 : 30, soon ? 1 : 0.85);
    text(ctx, fmtClock(info.left), x + w / 2 + 24, y - 28, { size: 24, color: soon ? mix('#ffffff', NP.col, 0.5 + 0.5 * Math.sin(T * 10)) : '#f4ecdc', sw: 5, align: 'left' });
  }
  // phase label (icon + name)
  const sc = 1 + d.pop * 0.18;
  drawIcon(ctx, P.icon, 111, 1008, 40 * sc);
  ctx.save(); ctx.translate(134, 1012); ctx.scale(sc, sc);
  const crowd = ((world.run && world.run.players) || world.players || []).length >= 4;   // 4 panels: P1's portrait starts at ~x 295
  text(ctx, P.name, 0, 0, { size: P.name.length > 7 ? (crowd ? 28 : 32) : 40, gradient: P.text, sw: 7, align: 'left', italic: true, maxWidth: crowd ? 136 : 156 });
  ctx.restore();
}

// ------------------------------------------------------------------ phase-change banner
function bannerBand(phase) {
  const P = PHASES[phase] || PHASES.night;
  return cached('phaseband|' + phase, 1100, 170, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, rgba(P.sky[1], 0)); grd.addColorStop(0.22, rgba(P.sky[0], 0.82));
    grd.addColorStop(0.78, rgba(P.sky[0], 0.82)); grd.addColorStop(1, rgba(P.sky[1], 0));
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const vg = g.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.2, 'rgba(0,0,0,1)'); vg.addColorStop(0.8, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    const lg = g.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, rgba(P.col, 0)); lg.addColorStop(0.5, rgba(P.col, 0.95)); lg.addColorStop(1, rgba(P.col, 0));
    g.fillStyle = lg; g.fillRect(0, 22, w, 3); g.fillRect(0, h - 25, w, 3);
  });
}
export function drawPhaseBanner(ctx, an) {
  const phase = (an.data && an.data.phase) || 'night';
  const P = PHASES[phase] || PHASES.night;
  const t = an.t, dur = an.dur;
  const out = clamp01((dur - t) / 0.45);
  const open = easeOutCubic(clamp01(t / 0.4));
  const y = 300;
  ctx.save();
  ctx.globalAlpha *= out;
  const band = bannerBand(phase);
  if (band) ctx.drawImage(band, W / 2 - 550 * open, y - 85, 1100 * open, 170);
  glow(ctx, W / 2, y, 300, P.aura, 0.22 * open);
  const size = an.text.length > 13 ? 76 : 86;
  const tw = measure(ctx, an.text, size);
  const k = easeOutBack(clamp01((t - 0.08) / 0.35));
  ctx.save(); ctx.translate(W / 2 + 34, y - 10); ctx.scale(k, k);
  bannerText(ctx, an.text, 0, 0, size, { gradient: P.text });
  ctx.restore();
  // phase icon pops in on the left of the title, then sways
  const ik = easeOutBack(clamp01(t / 0.45));
  const ix = W / 2 + 34 - tw / 2 - 70;
  ctx.save(); ctx.translate(ix, y - 10); ctx.rotate(Math.sin(t * 2.4) * 0.08); ctx.scale(ik, ik);
  glow(ctx, 0, 0, 90, P.aura, 0.5);
  drawIcon(ctx, P.icon, 0, 0, 104);
  ctx.restore();
  const sub = an.data && an.data.sub;
  if (sub) text(ctx, sub, W / 2, y + 56, { size: 26, font: 'body', weight: 800, italic: true, color: '#f6ecd8', sw: 5, alpha: clamp01((t - 0.35) / 0.3) });
  // drifting motes: stars at night, embers for the blood moon, petals of light at dawn
  for (let i = 0; i < 8; i++) {
    const ph = t * 1.4 + i * 0.77;
    const s = Math.max(0, Math.sin(ph * 2.1 + i)) * (10 + (i % 3) * 6);
    if (s < 2) continue;
    const px = W / 2 + Math.cos(i * 2.4) * (300 + (i % 2) * 140);
    const py = y + Math.sin(i * 1.7) * 60 + (phase === 'bloodmoon' ? (t * 60 + i * 20) % 120 - 60 : -t * 12);
    if (phase === 'bloodmoon') glow(ctx, px, py, s * 1.6, '#ff3a2a', 0.7);
    else drawIcon(ctx, 'sparkle', px, py, s * 1.8, 0.9);
  }
  ctx.restore();
}
