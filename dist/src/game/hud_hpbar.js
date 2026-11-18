// HP bar looks (HUD agent, V5.2). Style 0 = Classic (the slanted arrow-tip bar drawn by hud_panels.js itself);
// styles 1-4 are drawn here and share one pipeline so every look shows the same information:
//   halo (team-coloured glow; pulses red at low HP, green on a heal) -> frame -> dark back -> damage trail (white while
//   held, red while it drains) -> HP fill -> shield band -> low-HP pulse -> heal / hit flash -> per-style accents.
//   1 Glow      the classic slanted bar + soft outer glow + a shine that sweeps over the fill every few seconds
//   2 Glass     rounded glass tube: inner gradient liquid, specular highlight, bright meniscus, pulsing glow when low
//   3 Gem       ornate gold frame with gem end caps, glowing liquid with drifting bubbles and a wavy surface line
//   4 Crystal   segmented crystal bar (faceted shards) with a neon edge glow
//   5 Vial      (user pick, DEFAULT for heroes) the Glass tube (frame, top highlight, glass rim) filled with the Gem
//               liquid (glowing gradient, ripple line, drifting bubbles)
// Heroes and summons / spirits have FIXED looks (heroes 5 Vial, summons 3 Gem without the end caps); players cannot
// choose a style any more (the Options rows were removed). Only the dev/tool URL params ?hpstyle=0..5 /
// ?summonstyle=0..5 (game.params; tools/hud_layout_test.mjs, tools/shot.mjs) can preview the other looks.
// PERF: every gradient / halo is baked once into an offscreen canvas per (style, colour, size) and drawn with
// drawImage; per frame a bar costs a few paths, clips and drawImages (no shadowBlur / gradients on the live context).
import { createCanvas } from '../core/env.js';
import { rgba } from '../core/render.js';
import { clamp01, mix, tone } from './hud_util.js';

export const HP_STYLE_NAMES = ['Classic', 'Glow', 'Glass', 'Gem', 'Crystal', 'Vial'];
export const HP_STYLE_MAX = HP_STYLE_NAMES.length - 1;
/** Default looks (user pick): heroes = 5 Vial (glass tube + gem liquid), summons / spirits = 3 Gem. */
export const HP_STYLE_DEFAULT = 5;
export const SUMMON_STYLE_DEFAULT = 3;

/** Active HP bar style 0..5 for a world's hero bars, or (summon = true) its summon / spirit bars: the fixed default,
 *  or a dev/tool ?hpstyle= / ?summonstyle= preview param. Saved settings are ignored (no player option). */
export function hpStyle(world, summon = false) {
  const g = world && world.game, def = summon ? SUMMON_STYLE_DEFAULT : HP_STYLE_DEFAULT;
  const pv = g && g.params ? (summon ? g.params.summonstyle : g.params.hpstyle) : null;
  const n = pv != null ? parseInt(pv, 10) : NaN;
  return n >= 0 && n <= HP_STYLE_MAX ? n : def;
}

// ------------------------------------------------------------------ bake cache (own map: never evicted mid-fight)
const BAKE = new Map();
function bake(key, w, h, draw) {
  let c = BAKE.get(key);
  if (c !== undefined) return c;
  c = null;
  try {
    c = createCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
    const g = c && c.getContext ? c.getContext('2d') : null;
    if (g) draw(g, c.width, c.height); else c = null;
  } catch (e) { c = null; }
  if (BAKE.size > 600) BAKE.delete(BAKE.keys().next().value);
  BAKE.set(key, c);
  return c;
}

// ------------------------------------------------------------------ shapes (all in bar-local coords)
const OUT = '#120a12';
function slantPath(g, x, y, w, h) {   // the classic arrow-tip bar
  const k = h * 0.42, tip = h * 0.62;
  g.beginPath();
  g.moveTo(x + k, y); g.lineTo(x + w - tip, y); g.lineTo(x + w - k * 0.5, y + h / 2); g.lineTo(x + w - tip - k, y + h); g.lineTo(x, y + h);
  g.closePath();
}
function capsulePath(g, x, y, w, h) {
  const r = Math.min(h / 2, w / 2);
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x + r, y + h);
  g.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); g.closePath();
}
function framePath(g, x, y, w, h) {   // gem frame: rounded rect with notched (bevelled) corners
  const c = Math.min(h * 0.32, 6);
  g.beginPath();
  g.moveTo(x + c, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h);
  g.lineTo(x + c, y + h); g.lineTo(x, y + h - c); g.lineTo(x, y + c); g.closePath();
}
function crystalPath(g, x, y, w, h) {   // crystal: long hexagon (pointed ends)
  const k = h * 0.5;
  g.beginPath();
  g.moveTo(x + k, y); g.lineTo(x + w - k, y); g.lineTo(x + w, y + h / 2); g.lineTo(x + w - k, y + h); g.lineTo(x + k, y + h); g.lineTo(x, y + h / 2);
  g.closePath();
}
const SHAPE = [slantPath, slantPath, capsulePath, framePath, crystalPath];

/** Soft team-coloured halo around the bar outline (baked with shadowBlur once). Returns {c, pad}. */
function halo(style, col, w, h) {
  const pad = Math.round(Math.max(10, h * 0.9));
  const c = bake(`halo|${style}|${col}|${w | 0}|${h | 0}`, w + pad * 2, h + pad * 2, (g) => {
    g.shadowColor = col; g.shadowBlur = pad * 0.9;
    g.fillStyle = col;
    SHAPE[style](g, pad, pad, w, h);
    for (let i = 0; i < 3; i++) g.fill();
    g.shadowBlur = 0;
    g.globalCompositeOperation = 'destination-out';   // hollow: the bar itself covers the middle anyway
    SHAPE[style](g, pad + 2, pad + 2, w - 4, h - 4); g.fill();
  });
  return { c, pad };
}
function drawHalo(ctx, style, col, x, y, w, h, a) {
  if (a <= 0.01) return;
  const H = halo(style, col, w, h);
  if (!H.c) return;
  const op = ctx.globalCompositeOperation, a0 = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = a0 * Math.min(1, a);
  ctx.drawImage(H.c, x - H.pad, y - H.pad);
  ctx.globalAlpha = a0; ctx.globalCompositeOperation = op;
}

/** Vertical liquid gradient strip for a colour (glossy; per style). */
function fillStrip(style, col, w, h) {
  return bake(`fill|${style}|${col}|${w | 0}|${h | 0}`, w, h, (g, W, Hh) => {
    const grd = g.createLinearGradient(0, 0, 0, Hh);
    if (style === 2) {        // glass liquid: bright core, deep bottom
      grd.addColorStop(0, tone(col, 0.55)); grd.addColorStop(0.28, tone(col, 0.15)); grd.addColorStop(0.62, col); grd.addColorStop(1, tone(col, -0.45));
    } else if (style === 3) { // gem liquid: glowing, slightly darker top (liquid surface)
      grd.addColorStop(0, tone(col, -0.15)); grd.addColorStop(0.22, tone(col, 0.35)); grd.addColorStop(0.55, col); grd.addColorStop(1, tone(col, -0.5));
    } else if (style === 4) { // crystal shard
      grd.addColorStop(0, tone(col, 0.65)); grd.addColorStop(0.45, tone(col, 0.1)); grd.addColorStop(0.5, tone(col, -0.12)); grd.addColorStop(1, tone(col, -0.38));
    } else {                  // glow: the classic gloss
      grd.addColorStop(0, tone(col, 0.45)); grd.addColorStop(0.35, col); grd.addColorStop(1, tone(col, -0.3));
    }
    g.fillStyle = grd; g.fillRect(0, 0, W, Hh);
    if (style === 1) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 2, W, Math.max(2, Hh * 0.16)); }
  });
}
/** Dark back of the bar (tinted by the team colour). */
function backStrip(style, col, w, h) {
  return bake(`back|${style}|${col}|${w | 0}|${h | 0}`, w, h, (g, W, Hh) => {
    const grd = g.createLinearGradient(0, 0, 0, Hh);
    const d = tone(col, -0.78);
    if (style === 2) { grd.addColorStop(0, tone(col, -0.86)); grd.addColorStop(0.5, d); grd.addColorStop(1, tone(col, -0.62)); }
    else if (style === 3) { grd.addColorStop(0, '#0c0610'); grd.addColorStop(1, mix('#1a0e18', d, 0.6)); }
    else { grd.addColorStop(0, tone(col, -0.84)); grd.addColorStop(1, tone(col, -0.7)); }
    g.fillStyle = grd; g.fillRect(0, 0, W, Hh);
  });
}
/** Diagonal white shine band (style 1 sweep). */
function shineBand(h) {
  return bake(`shine|${h | 0}`, 64, h, (g, W, Hh) => {
    const grd = g.createLinearGradient(0, 0, W, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.75)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(Hh * 0.6 + 8, 0); g.lineTo(W - 8 + Hh * 0.0, 0); g.lineTo(W - 8 - Hh * 0.6, Hh); g.lineTo(8 - Hh * 0.0, Hh); g.closePath(); g.fill();
  });
}
/** Glass specular: soft white lozenge along the top + faint bottom reflection. */
function glassSpec(w, h) {
  return bake(`spec|${w | 0}|${h | 0}`, w, h, (g, W, Hh) => {
    const r = Hh / 2;
    let grd = g.createLinearGradient(0, Hh * 0.08, 0, Hh * 0.46);
    grd.addColorStop(0, 'rgba(255,255,255,0.85)'); grd.addColorStop(1, 'rgba(255,255,255,0.05)');
    g.fillStyle = grd;
    capsulePath(g, r * 0.55, Hh * 0.1, W - r * 1.1, Hh * 0.34); g.fill();
    grd = g.createLinearGradient(0, Hh * 0.7, 0, Hh);
    grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(255,255,255,0.22)');
    g.fillStyle = grd; g.fillRect(r, Hh * 0.7, W - r * 2, Hh * 0.3);
  });
}
/** Gold gradient for the gem frame. */
function goldStrip(w, h) {
  return bake(`gold|${w | 0}|${h | 0}`, w, h, (g, W, Hh) => {
    const grd = g.createLinearGradient(0, 0, 0, Hh);
    grd.addColorStop(0, '#fff2b0'); grd.addColorStop(0.35, '#e8b84a'); grd.addColorStop(0.7, '#a8701e'); grd.addColorStop(1, '#f0c860');
    g.fillStyle = grd; g.fillRect(0, 0, W, Hh);
  });
}

// ------------------------------------------------------------------ per-bar animation state for bars without one
// (summon / spirit bars: the player panels pass their own HUD state). Keyed by the unit object.
const UNIT = new WeakMap();
/** Damage trail / heal / hit state for a unit, advanced by game time T. -> {ghost, hold, flash, heal} */
export function unitBarState(u, f, T) {
  let s = UNIT.get(u);
  if (!s) { s = { prev: f, ghost: f, hold: 0, flash: 0, heal: 0, t: T }; UNIT.set(u, s); return s; }
  const dt = Math.max(0, Math.min(0.25, T - s.t)); s.t = T;
  if (f < s.prev - 0.001) { s.flash = 1; s.hold = 0.4; }
  else if (f > s.prev + 0.004) s.heal = 1;
  s.prev = f;
  if (s.ghost < f) s.ghost = f; else if (s.hold > 0) s.hold -= dt; else s.ghost = Math.max(f, s.ghost - dt * 0.9);
  s.flash = Math.max(0, s.flash - dt * 5); s.heal = Math.max(0, s.heal - dt * 2.5);
  return s;
}

// ------------------------------------------------------------------ the bar
/**
 * Draw a styled HP bar (style 1..4) in the current transform.
 * b: {x, y, w, h, col, f (hp 0..1), ghost (0..1), hold (>0 = trail held), heal (0..1), flash (0..1), shield (0..1 of max),
 *     down (bool), T (seconds), seed (phase offset), small (bool: thin ally bars, fewer accents)}
 */
export function drawStyledBar(ctx, look, b) {
  // frame look (shape, halo, back, rims) vs liquid look (fill gradient, bubbles): 5 Vial = Glass frame + Gem liquid
  const style = look === 5 ? 2 : look, liq = look === 5 ? 3 : look;
  const { x, y, w, h, T = 0 } = b;
  const down = !!b.down, small = !!b.small || h < 12;
  const col = down ? '#8a8590' : b.col || '#e0e0e0';
  const f = down ? 0 : clamp01(b.f), ghost = down ? 0 : clamp01(b.ghost != null ? b.ghost : f);
  const low = !down && f > 0 && f < 0.3;
  const pulse = low ? 0.5 + 0.5 * Math.sin(T * 9 + (b.seed || 0)) : 0;
  const shape = SHAPE[style] || slantPath;
  // 1) halo
  if (!down) {
    const base = style === 1 ? 0.95 : style === 4 ? 1 : style === 2 ? (look === 5 ? 0.8 : 0.6) : 0.7;
    drawHalo(ctx, style, low ? mix(col, '#ff2a3a', 0.65) : col, x, y, w, h, base * (small ? 0.6 : 1) + (low ? 0.55 * pulse : 0));
    if (b.heal > 0) drawHalo(ctx, style, '#7dff8a', x, y, w, h, b.heal * 0.9);
  }
  // 2) frame / outline
  ctx.lineJoin = 'round';
  if (style === 3) {
    shape(ctx, x - 3, y - 3, w + 6, h + 6);
    ctx.lineWidth = small ? 4 : 6; ctx.strokeStyle = OUT; ctx.stroke();
    const gs = goldStrip(w + 6, h + 6);
    ctx.save(); ctx.clip(); if (gs) ctx.drawImage(gs, x - 3, y - 3); ctx.restore();
  } else {
    shape(ctx, x, y, w, h);
    ctx.lineWidth = small ? 4 : style === 2 ? 6 : 7; ctx.strokeStyle = OUT; ctx.stroke();
    if (style === 1) { ctx.fillStyle = col; ctx.fill(); }
    if (style === 4) { ctx.fillStyle = down ? '#4a4652' : tone(col, 0.25); ctx.fill(); }
  }
  // inner box
  const inset = style === 1 ? (small ? 2 : 3.5) : style === 3 ? 0 : style === 4 ? (small ? 1.5 : 2.5) : (small ? 1 : 2);
  const ix = x + inset, iy = y + inset, iw = Math.max(1, w - inset * 2), ih = Math.max(1, h - inset * 2);
  ctx.save();
  shape(ctx, ix, iy, iw, ih);
  ctx.clip();
  const back = backStrip(style, col, iw, ih);
  if (back) ctx.drawImage(back, ix, iy); else { ctx.fillStyle = tone(col, -0.75); ctx.fillRect(ix, iy, iw, ih); }
  if (style === 4) drawCrystal(ctx, b, col, f, ghost, ix, iy, iw, ih, T, low, pulse, small);
  else {
    // 3) damage trail: white while held, red while it drains
    if (ghost > f + 0.002) {
      ctx.fillStyle = b.hold > 0 ? '#fff8ee' : '#ff4a3a';
      ctx.fillRect(ix, iy, iw * ghost, ih);
    }
    // 4) fill
    if (f > 0) {
      const fw = iw * f;
      const strip = fillStrip(liq, col, iw, ih);
      ctx.save();
      ctx.beginPath(); ctx.rect(ix - 2, iy - 2, fw + 2, ih + 4); ctx.clip();
      if (strip) ctx.drawImage(strip, ix, iy); else { ctx.fillStyle = col; ctx.fillRect(ix, iy, iw, ih); }
      if (style === 1 && !small) {   // shine sweep (every ~2.8 s)
        const ph = ((T + (b.seed || 0) * 0.37) % 2.8) / 1.1;
        if (ph < 1) { const sb = shineBand(ih); if (sb) ctx.drawImage(sb, ix - 64 + ph * (fw + 64), iy, 64, ih); }
      }
      if (liq === 3) gemLiquid(ctx, col, ix, iy, fw, ih, T, b.seed || 0, small);
      if (low) { ctx.fillStyle = rgba('#ffffff', 0.12 + 0.22 * pulse); ctx.fillRect(ix, iy, fw, ih); }
      ctx.restore();
      // meniscus / leading edge
      if (f < 0.995 && !small) {
        ctx.fillStyle = rgba(liq === 3 && style !== 2 ? '#fff2c0' : '#ffffff', style === 2 ? 0.85 : 0.6);
        ctx.fillRect(ix + fw - 1.5, iy + 1, 2, ih - 2);
      }
    }
    // 5) shield band (absorbs damage before HP)
    shieldBand(ctx, b, f, ix, iy, iw, ih, T);
  }
  // 6) heal / hit flashes
  if (b.heal > 0) { ctx.fillStyle = rgba('#b8ffc0', b.heal * 0.5); ctx.fillRect(ix, iy, iw, ih); }
  if (b.flash > 0) { ctx.fillStyle = rgba('#ffffff', b.flash * 0.7); ctx.fillRect(ix, iy, iw, ih); }
  // 7) per-style top accents (inside the clip)
  if (style === 2) { const sp = glassSpec(iw, ih); if (sp) ctx.drawImage(sp, ix, iy); }
  ctx.restore();
  // 8) rims / caps over everything
  if (style === 2) {
    shape(ctx, x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.lineWidth = small ? 1 : 1.6; ctx.strokeStyle = rgba('#ffffff', low ? 0.4 + 0.4 * pulse : 0.42); ctx.stroke();
  } else if (style === 3) {
    shape(ctx, x, y, w, h); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(60,30,6,0.9)'; ctx.stroke();
    if (!small && !b.noCaps) { gemCap(ctx, x - 2, y + h / 2, h * 0.62, col, down, T, low, pulse); gemCap(ctx, x + w + 2, y + h / 2, h * 0.62, col, down, T, low, pulse); }
  } else if (style === 4) {
    shape(ctx, x - 0.5, y - 0.5, w + 1, h + 1);
    ctx.lineWidth = small ? 1.2 : 2; ctx.strokeStyle = down ? '#77727c' : mix(col, '#ffffff', 0.35 + 0.3 * pulse); ctx.stroke();
  }
}

function shieldBand(ctx, b, f, ix, iy, iw, ih, T) {
  const sh = clamp01(b.shield || 0);
  if (sh <= 0.002) return;
  const s0 = Math.min(f, 1 - sh), s1 = Math.min(1, s0 + sh);   // past full HP the shield covers the top end of the bar
  const x0 = ix + iw * s0, ww = iw * (s1 - s0);
  ctx.fillStyle = 'rgba(214,240,255,0.78)'; ctx.fillRect(x0, iy, ww, ih);
  ctx.fillStyle = rgba('#ffffff', 0.35 + 0.2 * Math.sin(T * 4)); ctx.fillRect(x0, iy, ww, Math.max(1, ih * 0.25));
  ctx.strokeStyle = 'rgba(120,190,255,0.9)'; ctx.lineWidth = 1.5; ctx.strokeRect(x0 + 0.75, iy + 0.75, Math.max(0, ww - 1.5), ih - 1.5);
}

/** Gem liquid: wavy bright surface line + drifting bubbles (clipped to the fill already). */
function gemLiquid(ctx, col, x, y, fw, h, T, seed, small) {
  if (fw < 4) return;
  // glowing core line
  ctx.fillStyle = rgba(tone(col, 0.7), 0.35); ctx.fillRect(x, y + h * 0.42, fw, Math.max(1, h * 0.12));
  // surface ripple
  ctx.beginPath();
  const amp = Math.max(0.8, h * 0.06);
  for (let px = 0; px <= fw; px += 6) ctx.lineTo(x + px, y + h * 0.18 + Math.sin(T * 3 + px * 0.12 + seed) * amp);
  ctx.lineWidth = Math.max(1, h * 0.08); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
  if (small) return;
  const n = Math.max(2, Math.round(fw / 26));
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < n; i++) {
    const r = 1.2 + ((i * 37) % 5) * 0.35;
    const sp = 14 + ((i * 53) % 7) * 3;
    const bx = x + ((i * 61.7 + T * sp + seed * 13) % Math.max(8, fw));
    const by = y + h * 0.35 + ((Math.sin(T * 2.2 + i * 1.9) + 1) / 2) * h * 0.45;
    ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
  }
}
function gemCap(ctx, cx, cy, s, col, down, T, low, pulse) {
  ctx.beginPath(); ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s * 0.75, cy); ctx.lineTo(cx, cy + s); ctx.lineTo(cx - s * 0.75, cy); ctx.closePath();
  ctx.lineWidth = 5; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.fillStyle = '#e8b84a'; ctx.fill();
  const g = s * 0.62;
  ctx.beginPath(); ctx.moveTo(cx, cy - g); ctx.lineTo(cx + g * 0.75, cy); ctx.lineTo(cx, cy + g); ctx.lineTo(cx - g * 0.75, cy); ctx.closePath();
  ctx.fillStyle = down ? '#5a5560' : low ? mix(col, '#ff4050', pulse) : col; ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx, cy - g); ctx.lineTo(cx + g * 0.75, cy); ctx.lineTo(cx, cy); ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
  ctx.fillStyle = rgba('#ffffff', 0.5 + 0.4 * Math.sin(T * 2.5 + cx)); ctx.fillRect(cx - g * 0.3, cy - g * 0.55, 1.6, 1.6);
}

/** Crystal: faceted segments (filled / trail / empty), partial last shard, shield shards. */
function drawCrystal(ctx, b, col, f, ghost, x, y, w, h, T, low, pulse, small) {
  const n = small ? Math.max(4, Math.round(w / 22)) : Math.max(5, Math.round(w / 19));
  const gap = small ? 1.5 : 2.5, k = h * 0.32;
  const sw = (w + k - gap * (n - 1)) / n;   // segment width (parallelograms overlap the slant)
  const strip = fillStrip(4, col, Math.ceil(sw + k), h);
  const sh = clamp01(b.shield || 0), s0 = Math.min(f, 1 - sh), s1 = sh > 0.002 ? Math.min(1, s0 + sh) : -1;
  for (let i = 0; i < n; i++) {
    const a0 = i / n, a1 = (i + 1) / n;
    const sx = x - k + i * (sw + gap);
    const seg = () => { ctx.beginPath(); ctx.moveTo(sx + k, y); ctx.lineTo(sx + sw + k, y); ctx.lineTo(sx + sw, y + h); ctx.lineTo(sx, y + h); ctx.closePath(); };
    // empty shard
    seg(); ctx.fillStyle = rgba(tone(col, -0.55), 0.55); ctx.fill();
    const part = (lo, hi) => clamp01((hi - a0) / (a1 - a0)) - clamp01((lo - a0) / (a1 - a0));
    const fill = part(0, f), trail = ghost > f + 0.002 ? part(f, ghost) : 0, shd = s1 > 0 ? part(s0, s1) : 0;
    if (fill <= 0 && trail <= 0 && shd <= 0) continue;
    ctx.save(); seg(); ctx.clip();
    if (fill > 0) {
      const fx = sx + (sw + k) * fill;
      ctx.save(); ctx.beginPath(); ctx.rect(sx - 1, y - 1, fx - sx + 1, h + 2); ctx.clip();
      if (strip) ctx.drawImage(strip, sx, y); else { ctx.fillStyle = col; ctx.fillRect(sx, y, sw + k, h); }
      // facet: lighter upper-left triangle
      ctx.beginPath(); ctx.moveTo(sx + k, y); ctx.lineTo(sx + k + sw * 0.55, y); ctx.lineTo(sx + k * 0.3, y + h * 0.7); ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
      if (low) { ctx.fillStyle = rgba('#ffffff', 0.1 + 0.25 * pulse); ctx.fillRect(sx, y, sw + k, h); }
      ctx.restore();
    }
    if (trail > 0) {
      const t0 = sx + (sw + k) * clamp01((f - a0) / (a1 - a0));
      ctx.fillStyle = b.hold > 0 ? '#fff8ee' : '#ff4a3a'; ctx.fillRect(t0, y, (sw + k) * trail + 1, h);
    }
    if (shd > 0) {
      const t0 = sx + (sw + k) * clamp01((s0 - a0) / (a1 - a0));
      ctx.fillStyle = 'rgba(214,240,255,0.8)'; ctx.fillRect(t0, y, (sw + k) * shd + 1, h);
    }
    ctx.restore();
    // shard edge glint
    if (fill >= 1 && !small) { ctx.beginPath(); ctx.moveTo(sx + k + 1, y + 1); ctx.lineTo(sx + sw + k - 1, y + 1); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.stroke(); }
  }
  // travelling sparkle over the filled shards
  if (f > 0.05 && !small) {
    const px = x + ((T * 0.45 + (b.seed || 0) * 0.21) % 1) * w * f;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.moveTo(px, y + h * 0.15); ctx.lineTo(px + 2, y + h * 0.45); ctx.lineTo(px, y + h * 0.75); ctx.lineTo(px - 2, y + h * 0.45); ctx.closePath(); ctx.fill();
  }
}
